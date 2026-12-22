-- Masters hear about new visitor questions in their categories: in the
-- cabinet and, when they connected the bot, in Telegram (at most one message
-- a day). Existing questions and answers are not touched.

-- The ask form may name a category. The old five-argument calls keep working.
drop function public.submit_question(text, text, text, text, text);
create function public.submit_question(question_locale text, question_title text, question_body text, question_section text, proposed_slug text, question_category text default null)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET lock_timeout TO '1s'
AS $function$
declare
  final_slug text := proposed_slug;
  clean_title text := btrim(question_title);
  clean_body text := btrim(coalesce(question_body, ''));
  category text := nullif(question_category, '');
  team boolean := auth.uid() is not null and private.staff_can('questions.edit');
  existing text;
begin
  if question_locale is null or question_locale not in ('ru','he')
    or question_section is null or question_section not in ('beauty','home','health','kids','events','pets','pros','other')
    or clean_title is null or char_length(clean_title) not between 10 and 200
    or question_body is null or char_length(question_body) > 3000
    or final_slug is null or final_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(final_slug) not between 3 and 100
    or (category is not null and not exists(select 1 from public.categories c where c.code = category and c.active)) then
    raise exception 'Invalid question' using errcode = '22023';
  end if;
  if not team and (private.qa_has_link(clean_title) or private.qa_has_link(clean_body)) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  -- The same question sent again within a day opens the one already there.
  select q.slug into existing from public.qa_questions q
    where q.status <> 'rejected' and q.created_at > now() - interval '1 day'
      and lower(btrim(q.title)) = lower(clean_title)
    order by q.created_at desc limit 1;
  if existing is not null then return existing; end if;
  if not team and (
    -- Guests are not told apart, so they share one site-wide limit.
    (auth.uid() is null and (select count(*) from public.qa_questions
      where author_id is null and not asked_by_team and created_at > now() - interval '1 hour') >= 20)
    or (auth.uid() is not null and (
      (select count(*) from public.qa_questions
        where author_id = auth.uid() and created_at > now() - interval '1 hour') >= 5
      or (select count(*) from public.qa_questions
        where author_id = auth.uid() and created_at > now() - interval '1 day') >= 15))) then
    raise exception 'Too many questions' using errcode = '54000';
  end if;
  if exists(select 1 from public.qa_questions where slug = final_slug) then
    final_slug := final_slug || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  end if;
  insert into public.qa_questions(slug, locale, section, title, body, status, author_id, asked_by_team, category_code)
    values (final_slug, question_locale, question_section, clean_title, clean_body, 'published', auth.uid(), team, category);
  return final_slug;
end;
$function$;
revoke all on function public.submit_question(text, text, text, text, text, text) from public;
grant execute on function public.submit_question(text, text, text, text, text, text) to anon, authenticated;

-- Question notices can be switched off without disconnecting the bot.
alter table public.telegram_links add column questions boolean not null default true;

create function public.telegram_question_notices() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select questions from public.telegram_links where user_id = auth.uid()), false);
$$;
revoke all on function public.telegram_question_notices() from public, anon;
grant execute on function public.telegram_question_notices() to authenticated;

create function public.set_telegram_question_notices(enabled boolean) returns void
language sql security definer set search_path = '' as $$
  update public.telegram_links set questions = coalesce(enabled, false) where user_id = auth.uid();
$$;
revoke all on function public.set_telegram_question_notices(boolean) from public, anon;
grant execute on function public.set_telegram_question_notices(boolean) to authenticated;

create table public.question_notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.qa_questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease_until timestamptz,
  sent_at timestamptz,
  unique (user_id, question_id)
);
create index question_notices_due on public.question_notices(user_id, created_at) where sent_at is null;
create index question_notices_sent on public.question_notices(user_id, sent_at desc) where sent_at is not null;
create index question_notices_question on public.question_notices(question_id);
alter table public.question_notices enable row level security;
revoke all on public.question_notices from public, anon, authenticated;

-- A visitor's question became public with a category, or an administrator
-- gave a fresh unanswered one its category. The team's own questions and old
-- ones never notify. A failure must not stop the question itself.
create function private.queue_question_notices() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'published' or new.category_code is null or new.asked_by_team then return new; end if;
  if tg_op = 'INSERT' then
    if auth.uid() is not null and private.staff_can('questions.edit') then return new; end if;
  elsif new.answer_count > 0 or new.created_at < now() - interval '3 days'
    or (old.status = 'published' and old.category_code is not distinct from new.category_code) then
    return new;
  end if;
  insert into public.question_notices(user_id, question_id)
  select p.owner_id, new.id
  from public.telegram_links k
    join auth.users u on u.id = k.user_id
    join public.profiles p on p.owner_id = k.user_id
    join public.profile_publications v on v.profile_id = p.id and not v.moderation_blocked
    join public.published_profiles pp on pp.slug = v.published_slug
  where k.questions and p.owner_id is distinct from new.author_id
    and (pp.category_code = new.category_code or new.category_code = any(pp.extra_category_codes))
    and (case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end) = new.locale
  on conflict do nothing;
  return new;
exception when others then
  raise warning 'Question notices unavailable';
  return new;
end $$;
revoke all on function private.queue_question_notices() from public, anon, authenticated;
create trigger queue_question_notices after insert or update of status, category_code on public.qa_questions
  for each row execute function private.queue_question_notices();

-- The worker claims one message per master with every question that waits.
-- Ten minutes give the team time to hide spam; at most one message in 24 hours.
create function public.claim_question_notices()
returns table(notice_ids bigint[], chat_id bigint, locale text, questions jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('question_notices', 0));
  delete from public.question_notices n using public.qa_questions q
  where q.id = n.question_id and (
    (n.sent_at is null and (
      q.status <> 'published' or n.created_at < now() - interval '3 days' or n.attempts >= 20
      or not exists(select 1 from public.telegram_links k where k.user_id = n.user_id and k.questions)
      or exists(select 1 from public.qa_answers a where a.question_id = q.id and a.author_id = n.user_id)))
    or n.sent_at < now() - interval '30 days');
  return query
  with due as (
    select n.user_id from public.question_notices n
    where n.sent_at is null and n.created_at <= now() - interval '10 minutes'
      and (n.lease_until is null or n.lease_until < now())
      and not exists(select 1 from public.question_notices s
        where s.user_id = n.user_id and s.sent_at > now() - interval '24 hours')
    group by n.user_id order by min(n.id) limit 20
  ), leased as (
    update public.question_notices n
      set lease_until = now() + interval '5 minutes', attempts = n.attempts + 1
    from due where n.user_id = due.user_id and n.sent_at is null
      and n.created_at <= now() - interval '10 minutes'
    returning n.id, n.user_id, n.question_id
  )
  select array_agg(l.id), k.chat_id,
    case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end,
    jsonb_agg(jsonb_build_object('slug', q.slug, 'title', q.title) order by q.published_at desc, q.id)
  from leased l
    join public.telegram_links k on k.user_id = l.user_id
    join auth.users u on u.id = l.user_id
    join public.qa_questions q on q.id = l.question_id
  group by k.chat_id, u.id;
end $$;
revoke all on function public.claim_question_notices() from public, anon, authenticated;
grant execute on function public.claim_question_notices() to service_role;

create function public.finish_question_notices(notice_ids bigint[]) returns void
language sql security definer set search_path = '' as $$
  update public.question_notices set sent_at = now(), lease_until = null where id = any(notice_ids);
$$;
revoke all on function public.finish_question_notices(bigint[]) from public, anon, authenticated;
grant execute on function public.finish_question_notices(bigint[]) to service_role;

-- The cabinet: visitors' questions of the last 14 days in the caller's
-- categories that the caller has not answered yet.
create function public.own_category_questions(question_locale text)
returns table(slug text, title text, answer_count integer, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select q.slug, q.title, q.answer_count, q.published_at
  from public.profiles p
    join public.profile_publications v on v.profile_id = p.id and not v.moderation_blocked
    join public.published_profiles pp on pp.slug = v.published_slug
    join public.qa_questions q on q.category_code = pp.category_code or q.category_code = any(pp.extra_category_codes)
  where p.owner_id = auth.uid() and q.status = 'published' and not q.asked_by_team
    and q.locale = question_locale and q.published_at > now() - interval '14 days'
    and q.author_id is distinct from p.owner_id
    and not exists(select 1 from public.qa_answers a where a.question_id = q.id
      and a.author_id = p.owner_id and a.status <> 'rejected')
  order by q.published_at desc, q.id limit 3;
$$;
revoke all on function public.own_category_questions(text) from public, anon;
grant execute on function public.own_category_questions(text) to authenticated;
