-- "Вопросы и ответы" without pre-moderation (2026-12-15).
--   * Questions and masters' answers are public right away. Administrators can
--     still hide (status 'rejected'), edit or delete them afterwards.
--   * An administrator who asks or answers through the public forms writes as
--     the site: "Команда Mesto" with the Mesto logo and team badge.
--   * Spam limits replace review: per-account hourly and daily caps, a
--     site-wide cap for guests, no links in visitors' and masters' texts.
--   * The owner still gets a Telegram alert for every new visitor question and
--     master answer. Items already waiting for review stay pending until an
--     administrator decides.

alter table public.qa_questions add column asked_by_team boolean not null default false;
grant select (asked_by_team) on public.qa_questions to anon, authenticated;

-- Links are not allowed in visitors' and masters' texts (see the section rules).
create function private.qa_has_link(content text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(content, '') ~* '(https?://|www\.|t\.me/|wa\.me/|\m[a-z0-9-]+\.(com|ru|net|org|info|biz|io|me|co|il|xyz|top|site|online|shop|link|click)\M)';
$$;
revoke all on function private.qa_has_link(text) from public, anon, authenticated;

-- The return type changes (void -> slug), so the function is recreated.
drop function public.submit_question(text, text, text, text, text);
-- A visitor (signed in or not) asks a question. It is published at once and
-- the final address is returned. An administrator asks as the Mesto team.
create function public.submit_question(question_locale text, question_title text,
  question_body text, question_section text, proposed_slug text)
returns text language plpgsql security definer set search_path = '' set lock_timeout = '1s' as $$
declare
  final_slug text := proposed_slug;
  clean_title text := btrim(question_title);
  clean_body text := btrim(coalesce(question_body, ''));
  team boolean := auth.uid() is not null and private.is_admin();
  existing text;
begin
  if question_locale is null or question_locale not in ('ru','he')
    or question_section is null or question_section not in ('beauty','home','health','kids','events','pets','pros','other')
    or clean_title is null or char_length(clean_title) not between 10 and 200
    or question_body is null or char_length(question_body) > 3000
    or final_slug is null or final_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(final_slug) not between 3 and 100 then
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
  insert into public.qa_questions(slug, locale, section, title, body, status, author_id, asked_by_team)
    values (final_slug, question_locale, question_section, clean_title, clean_body, 'published', auth.uid(), team);
  return final_slug;
end;
$$;
revoke all on function public.submit_question(text, text, text, text, text) from public;
grant execute on function public.submit_question(text, text, text, text, text) to anon, authenticated;

-- A master with a visible page answers a published question; it is public at
-- once. An administrator answers as the Mesto team (no master page needed).
create or replace function public.submit_answer(target_question uuid, answer_body text)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '1s' as $$
declare master uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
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
  select p.id into master from public.profiles p
    join public.profile_publications v on v.profile_id = p.id
    where p.owner_id = auth.uid() and v.published_slug is not null and not v.moderation_blocked;
  if master is null then raise exception 'Visible page required' using errcode = '42501'; end if;
  if private.qa_has_link(answer_body) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  if exists(select 1 from public.qa_answers where question_id = target_question and profile_id = master and status <> 'rejected') then
    raise exception 'Already answered' using errcode = '23505';
  end if;
  if (select count(*) from public.qa_answers where author_id = auth.uid() and created_at > now() - interval '1 hour') >= 10
    or (select count(*) from public.qa_answers where author_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many answers' using errcode = '54000';
  end if;
  insert into public.qa_answers(question_id, author_kind, profile_id, author_id, body, status)
    values (target_question, 'master', master, auth.uid(), btrim(answer_body), 'published');
end;
$$;

-- Owner alerts: every new visitor question and master answer, published or not.
-- The team's own posts are not reported back to the team.
create or replace function private.owner_alert_question() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not new.asked_by_team and not coalesce(private.is_admin(), false) then
    perform private.queue_owner_alert('question_submitted', jsonb_build_object(
      'id', new.id, 'title', new.title, 'locale', new.locale, 'slug', new.slug, 'status', new.status));
  end if;
  return new;
exception when others then
  raise warning 'Owner alert unavailable';
  return new;
end;
$$;

create or replace function private.owner_alert_answer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.author_kind = 'master' then
    perform private.queue_owner_alert('answer_submitted', jsonb_build_object(
      'question_id', new.question_id,
      'title', (select q.title from public.qa_questions q where q.id = new.question_id),
      'name', (select p.display_name from public.profiles p where p.id = new.profile_id),
      'status', new.status));
  end if;
  return new;
exception when others then
  raise warning 'Owner alert unavailable';
  return new;
end;
$$;

-- Asker emails: questions are no longer "approved", so the
-- "your question passed review" email is only for questions that were still
-- waiting for review before this release. Answer emails are unchanged: an
-- answer published at once (master or team) emails the asker once.
drop trigger qa_questions_email on public.qa_questions;
create trigger qa_questions_email after update of status on public.qa_questions
  for each row when (new.status = 'published' and old.status = 'pending')
  execute function private.qa_email_question_published();
