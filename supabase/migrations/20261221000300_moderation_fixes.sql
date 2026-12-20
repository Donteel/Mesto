-- Focus-group fixes: feed reports, answer counts, chats after account
-- deletion, and removal of functions nothing calls any more.

-- 1. Feed reports. Only reports from signed-in people count toward the
--    automatic hiding at three; guest reports still reach the administrators.
--    An automatically hidden post is explained to the master in the team chat,
--    as a hidden post by an administrator already is.
create or replace function private.feed_report(target_post uuid, report_reason text, report_note text, key text, reporter uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.feed_posts; inserted integer; page_name text; page_slug text; owner_locale text;
begin
  if report_reason is null or report_reason not in ('spam','abuse','stolen','fraud','other')
    or char_length(coalesce(report_note, '')) > 500 or key is null or length(key) not between 8 and 128 then
    raise exception 'Invalid report' using errcode = '22023';
  end if;
  select * into f from public.feed_posts where id = target_post and status = 'published' for update;
  if not found or not private.feed_profile_visible(f.profile_id) then
    raise exception 'Post not found' using errcode = 'P0002';
  end if;
  if reporter is not null and exists(select 1 from public.profiles p where p.id = f.profile_id and p.owner_id = reporter) then
    raise exception 'Own post' using errcode = '42501';
  end if;
  if (select count(*) from public.feed_post_reports where reporter_key = key and created_at > now() - interval '1 day') >= 20
    or (reporter is null and (select count(*) from public.feed_post_reports
      where reporter_id is null and created_at > now() - interval '1 hour') >= 30) then
    raise exception 'Too many reports' using errcode = '54000';
  end if;
  insert into public.feed_post_reports(post_id, reporter_id, reporter_key, reason, note)
    values (f.id, reporter, key, report_reason, btrim(coalesce(report_note, '')))
    on conflict (post_id, reporter_key) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return; end if;
  update public.feed_posts set report_count = report_count + 1 where id = f.id;
  select left(coalesce(nullif(btrim(p.display_name), ''), p.slug), 80), p.slug into page_name, page_slug
    from public.profiles p where p.id = f.profile_id;
  if reporter is not null and (select count(*) from public.feed_post_reports
      where post_id = f.id and resolved_at is null and reporter_id is not null) >= 3 then
    update public.feed_posts set status = 'hidden', hidden_reason = 'auto:reports', hidden_at = now(), hidden_by = null
      where id = f.id;
    perform private.queue_owner_alert('post_reported', jsonb_build_object(
      'name', page_name, 'slug', page_slug, 'code', f.short_id, 'reason', report_reason,
      'body', left(f.body, 200), 'hidden', true));
    select case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end into owner_locale
      from public.profiles p join auth.users u on u.id = p.owner_id where p.id = f.profile_id;
    perform private.team_post(f.profile_id,
      case when owner_locale = 'he'
        then 'הפוסט שלך בפיד הוסתר זמנית: כמה אנשים דיווחו עליו. המנהלים יבדקו אותו. אפשר לענות כאן אם יש שאלות.'
        else 'Ваш пост в ленте временно скрыт: на него пожаловались несколько человек. Администрация его проверит. Если есть вопросы, ответьте здесь.'
      end,
      jsonb_build_object('kind', 'post_hidden', 'code', f.short_id));
  elsif f.report_count = 0 then
    perform private.queue_owner_alert('post_reported', jsonb_build_object(
      'name', page_name, 'slug', page_slug, 'code', f.short_id, 'reason', report_reason,
      'body', left(f.body, 200), 'hidden', false));
  end if;
end $$;
revoke all on function private.feed_report(uuid, text, text, text, uuid) from public, anon, authenticated;

-- 2. Answer counts follow the same rule as the public answer list: a master's
--    answer counts only while the master's page is visible.
create function private.qa_recount_question(target uuid) returns void
language sql security definer set search_path = '' as $$
  update public.qa_questions q set
    answer_count = (select count(*) from public.qa_answers a
      left join public.profile_publications v on v.profile_id = a.profile_id
        and v.published_slug is not null and not v.moderation_blocked
      where a.question_id = target and a.status = 'published'
        and (a.author_kind in ('team','user') or v.profile_id is not null)),
    has_team_answer = exists(select 1 from public.qa_answers a
      where a.question_id = target and a.status = 'published' and a.author_kind = 'team')
  where q.id = target;
$$;
revoke all on function private.qa_recount_question(uuid) from public, anon, authenticated;

create or replace function private.qa_recount() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.qa_recount_question(coalesce(new.question_id, old.question_id));
  if tg_op = 'UPDATE' and old.question_id <> new.question_id then
    perform private.qa_recount_question(old.question_id);
  end if;
  return null;
end;
$$;

create function private.qa_recount_for_page() returns trigger
language plpgsql security definer set search_path = '' as $$
declare q uuid;
begin
  for q in select distinct a.question_id from public.qa_answers a
    where a.profile_id = coalesce(new.profile_id, old.profile_id) and a.status = 'published'
  loop
    perform private.qa_recount_question(q);
  end loop;
  return null;
end;
$$;
revoke all on function private.qa_recount_for_page() from public, anon, authenticated;
create trigger qa_recount_for_page
  after insert or delete or update of published_slug, moderation_blocked on public.profile_publications
  for each row execute function private.qa_recount_for_page();

do $$ declare q uuid; begin
  for q in select id from public.qa_questions loop perform private.qa_recount_question(q); end loop;
end $$;

-- 3. Chats stay for the other person when someone deletes their account.
--    The deleted side becomes empty, the history stays, and nobody can write.
alter table public.chat_threads
  alter column customer_id drop not null,
  alter column professional_id drop not null,
  alter column profile_id drop not null,
  drop constraint chat_threads_profile_id_fkey,
  add constraint chat_threads_profile_id_fkey foreign key (profile_id) references public.profiles(id) on delete set null,
  drop constraint chat_threads_customer_id_fkey,
  drop constraint chat_threads_professional_id_fkey,
  add constraint chat_threads_customer_id_fkey foreign key (customer_id) references auth.users(id) on delete set null,
  add constraint chat_threads_professional_id_fkey foreign key (professional_id) references auth.users(id) on delete set null;
alter table public.chat_messages
  alter column sender_id drop not null,
  drop constraint chat_messages_sender_id_fkey,
  add constraint chat_messages_sender_id_fkey foreign key (sender_id) references auth.users(id) on delete set null;

-- A page removed on its own (the account stays) takes its chats with it, as
-- before. When the whole account goes, the owner is already gone here and the
-- chats stay for the other person.
create function private.chat_threads_page_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from auth.users where id = old.owner_id) then
    delete from public.chat_threads where profile_id = old.id;
  end if;
  return old;
end $$;
revoke all on function private.chat_threads_page_removed() from public, anon, authenticated;
create trigger chat_threads_page_removed before delete on public.profiles
  for each row execute function private.chat_threads_page_removed();

-- Called by the account deletion route just before the account is removed.
-- Team conversations and chats whose other side is already gone have nobody
-- left to read them. A deletion without this step still succeeds and only
-- leaves such conversations behind.
create function public.prepare_account_deletion(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if target is null then raise exception 'Invalid account' using errcode = '22023'; end if;
  delete from public.chat_threads where team and professional_id = target;
  delete from public.chat_threads
    where (customer_id = target and professional_id is null)
       or (professional_id = target and customer_id is null);
end $$;
revoke all on function public.prepare_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;

create or replace function public.send_chat_message(target_thread uuid, message_body text, request_nonce uuid, target_product uuid default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t public.chat_threads; old public.chat_messages; message_id bigint; snapshot jsonb;
begin
  if actor is null then raise exception 'Not permitted' using errcode='42501'; end if;
  message_body:=btrim(message_body,E' \t\n\r');
  if request_nonce is null or message_body is null or char_length(message_body) not between 1 and 2000
    then raise exception 'Invalid message' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,719));
  select * into t from public.chat_threads where id=target_thread for update;
  if not found or actor is distinct from t.customer_id and actor is distinct from t.professional_id
    then raise exception 'Not permitted' using errcode='42501'; end if;
  select * into old from public.chat_messages where sender_id=actor and nonce=request_nonce;
  if found then
    if old.thread_id<>target_thread or old.body<>message_body or (old.product->>'id') is distinct from target_product::text then raise exception 'Request reused' using errcode='23505'; end if;
    return old.id;
  end if;
  if t.customer_blocked or t.professional_blocked or t.customer_id is null or t.professional_id is null
    then raise exception 'Conversation blocked' using errcode='42501'; end if;
  if target_product is not null then
    select jsonb_build_object('id',p.id,'asset_id',p.asset_id,'name',p.name,'price_agorot',p.price_agorot,'profile_slug',p.profile_slug)
      into snapshot from public.published_products p where p.id=target_product and p.profile_slug=t.profile_slug for share;
    if not found then raise exception 'Product unavailable' using errcode='23514'; end if;
  end if;
  perform private.chat_rate_limit(actor,false);
  insert into public.chat_messages(thread_id,sender_id,nonce,body,product) values(target_thread,actor,request_nonce,message_body,snapshot) returning id into message_id;
  update public.chat_threads set last_message_id=message_id, updated_at=now(),
    customer_read_id=case when actor=customer_id then message_id else customer_read_id end,
    professional_read_id=case when actor=professional_id then message_id else professional_read_id end where id=target_thread;
  return message_id;
end $$;

create or replace function public.mark_chat_read(target_thread uuid, message_id bigint) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t public.chat_threads;
begin
  select * into t from public.chat_threads where id=target_thread for update;
  if actor is null or not found or actor is distinct from t.customer_id and actor is distinct from t.professional_id
    then raise exception 'Not permitted' using errcode='42501'; end if;
  if message_id is null or not exists(select 1 from public.chat_messages m where m.id=message_id and m.thread_id=target_thread)
    then raise exception 'Invalid read marker' using errcode='23514'; end if;
  update public.chat_threads set
    customer_read_id=case when actor=customer_id then greatest(customer_read_id,message_id) else customer_read_id end,
    professional_read_id=case when actor=professional_id then greatest(professional_read_id,message_id) else professional_read_id end where id=target_thread;
end $$;

-- 4. Functions replaced long ago and no longer called by the site.
drop function public.feed_page(text, text, boolean, timestamptz, uuid, integer);
drop function public.admin_save_news(uuid, integer, text, text, boolean);

-- 5. Which of the listed accounts are banned from signing in (admin list).
create function public.admin_banned_users(target_users uuid[])
returns setof uuid language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u
  where private.is_admin() and cardinality(target_users) <= 100
    and u.id = any(target_users) and u.banned_until > now();
$$;
revoke all on function public.admin_banned_users(uuid[]) from public, anon;
grant execute on function public.admin_banned_users(uuid[]) to authenticated;
