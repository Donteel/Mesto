-- Any signed-in account can answer a question (2026-12-20). A master with a
-- visible page still answers as the master (linked to the page), an
-- administrator as the Mesto team, everyone else as a user signed with the
-- account name, without a link.

alter table public.qa_answers drop constraint qa_answers_author_kind_check;
alter table public.qa_answers add constraint qa_answers_author_kind_check
  check (author_kind in ('team','master','user'));
create index qa_answers_author on public.qa_answers(author_id, created_at desc);

create or replace function public.submit_answer(target_question uuid, answer_body text)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '1s' as $$
declare
  master uuid;
  blocked boolean;
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
begin
  if auth.uid() is null or coalesce((claims->>'is_anonymous')::boolean, false) then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if answer_body is null or char_length(btrim(answer_body)) not between 20 and 5000 then
    raise exception 'Invalid answer' using errcode = '22023';
  end if;
  if not exists(select 1 from public.qa_questions where id = target_question and status = 'published') then
    raise exception 'Question not found' using errcode = 'P0002';
  end if;
  if private.is_admin() then
    -- qa_team_author records the administrator as author_id.
    insert into public.qa_answers(question_id, author_kind, body, status)
      values (target_question, 'team', btrim(answer_body), 'published');
    return;
  end if;
  select p.id, coalesce(v.moderation_blocked, false) into master, blocked
    from public.profiles p
    left join public.profile_publications v on v.profile_id = p.id
    where p.owner_id = auth.uid();
  -- A page hidden by moderation must not keep answering under another name.
  if blocked then raise exception 'Page blocked' using errcode = '42501'; end if;
  if master is not null and not exists(select 1 from public.profile_publications v
      where v.profile_id = master and v.published_slug is not null) then
    master := null;
  end if;
  if private.qa_has_link(answer_body) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  if exists(select 1 from public.qa_answers a where a.question_id = target_question
      and a.status <> 'rejected'
      and (a.author_id = auth.uid() or (master is not null and a.profile_id = master))) then
    raise exception 'Already answered' using errcode = '23505';
  end if;
  if (select count(*) from public.qa_answers where author_id = auth.uid() and created_at > now() - interval '1 hour') >= 10
    or (select count(*) from public.qa_answers where author_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many answers' using errcode = '54000';
  end if;
  insert into public.qa_answers(question_id, author_kind, profile_id, author_id, body, status)
    values (target_question, case when master is null then 'user' else 'master' end,
      master, auth.uid(), btrim(answer_body), 'published');
end;
$$;

-- Public answers now also carry the account name of a user answer.
drop function public.qa_public_answers(uuid);
create function public.qa_public_answers(target_question uuid)
returns table(id uuid, author_kind text, body text, published_at timestamptz,
  master_slug text, master_name text, master_avatar uuid, master_tone text, master_category text, master_city text,
  user_name text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.author_kind, a.body, a.published_at,
    pp.slug, pp.display_name, pp.avatar_asset_id, pp.theme_color, pp.category_code, pp.city_code,
    case when a.author_kind = 'user' then nullif(btrim(ai.display_name), '') end
  from public.qa_answers a
  join public.qa_questions q on q.id = a.question_id and q.status = 'published'
  left join public.profile_publications v on v.profile_id = a.profile_id and not v.moderation_blocked
  left join public.published_profiles pp on pp.slug = v.published_slug
  left join public.account_identities ai on ai.user_id = a.author_id and a.author_kind = 'user'
  where a.question_id = target_question and a.status = 'published'
    and (a.author_kind in ('team','user') or pp.slug is not null)
  order by (a.author_kind = 'team') desc, a.published_at, a.id;
$$;
revoke all on function public.qa_public_answers(uuid) from public;
grant execute on function public.qa_public_answers(uuid) to anon, authenticated;

-- Admin list: the account name of a user answer (account names are otherwise
-- readable only by their owner).
create function public.qa_answer_user_names(answer_ids uuid[])
returns table(id uuid, user_name text)
language sql stable security definer set search_path = '' as $$
  select a.id, nullif(btrim(ai.display_name), '')
  from public.qa_answers a
  left join public.account_identities ai on ai.user_id = a.author_id
  where a.id = any(answer_ids) and a.author_kind = 'user' and private.is_admin();
$$;
revoke all on function public.qa_answer_user_names(uuid[]) from public, anon;
grant execute on function public.qa_answer_user_names(uuid[]) to authenticated;

-- Owner alert for every master or user answer (the team's own are not reported).
create or replace function private.owner_alert_answer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.author_kind in ('master','user') then
    perform private.queue_owner_alert('answer_submitted', jsonb_build_object(
      'question_id', new.question_id,
      'title', (select q.title from public.qa_questions q where q.id = new.question_id),
      'slug', (select q.slug from public.qa_questions q where q.id = new.question_id),
      'locale', (select q.locale from public.qa_questions q where q.id = new.question_id),
      'author', new.author_kind,
      'name', case when new.author_kind = 'master'
        then (select p.display_name from public.profiles p where p.id = new.profile_id)
        else (select ai.display_name from public.account_identities ai where ai.user_id = new.author_id) end,
      'status', new.status));
  end if;
  return new;
exception when others then
  raise warning 'Owner alert unavailable';
  return new;
end;
$$;
