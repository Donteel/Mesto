-- "Вопросы и ответы": emails to the person who asked.
--   question_published: once, when the question passes review and is on the site.
--   answer_published:   once per answer, when an answer under it is published.
-- Only questions asked from an account can be notified (the form has no email
-- field). The address is read from the account at send time and only by the
-- server (service_role).

create table public.qa_question_emails (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('question_published','answer_published')),
  question_id uuid not null references public.qa_questions(id) on delete cascade,
  answer_id uuid references public.qa_answers(id) on delete cascade,
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease_until timestamptz,
  sent_at timestamptz,
  check ((kind = 'answer_published') = (answer_id is not null))
);
create unique index qa_question_emails_question on public.qa_question_emails(question_id)
  where kind = 'question_published';
create unique index qa_question_emails_answer on public.qa_question_emails(answer_id);
create index qa_question_emails_pending on public.qa_question_emails(id) where sent_at is null;
alter table public.qa_question_emails enable row level security;
revoke all on public.qa_question_emails from public, anon, authenticated;
grant all on public.qa_question_emails to service_role;

-- Triggers never fail the moderator's action.
create function private.qa_email_question_published() returns trigger
language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
begin
  if new.author_id is not null then
    insert into public.qa_question_emails(kind, question_id) values ('question_published', new.id)
      on conflict do nothing;
  end if;
  return null;
exception when others then
  raise warning 'Question email unavailable';
  return null;
end;
$$;
revoke all on function private.qa_email_question_published() from public, anon, authenticated;
create trigger qa_questions_email after update of status on public.qa_questions
  for each row when (new.status = 'published' and old.status is distinct from 'published')
  execute function private.qa_email_question_published();

-- An answer published while the question is still on review is covered by the
-- question_published email, which then says that an answer is already there.
-- A master answering their own question is not emailed about it.
create function private.qa_email_answer_published() returns trigger
language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
begin
  if exists(select 1 from public.qa_questions q where q.id = new.question_id
      and q.status = 'published' and q.author_id is not null
      and q.author_id is distinct from new.author_id) then
    insert into public.qa_question_emails(kind, question_id, answer_id)
      values ('answer_published', new.question_id, new.id) on conflict do nothing;
  end if;
  return null;
exception when others then
  raise warning 'Question email unavailable';
  return null;
end;
$$;
revoke all on function private.qa_email_answer_published() from public, anon, authenticated;
create trigger qa_answers_email_insert after insert on public.qa_answers
  for each row when (new.status = 'published')
  execute function private.qa_email_answer_published();
create trigger qa_answers_email_update after update of status on public.qa_answers
  for each row when (new.status = 'published' and old.status is distinct from 'published')
  execute function private.qa_email_answer_published();

-- Hands the server up to 10 due emails with a two-minute lease. A job whose
-- question (or answer) is no longer public, or whose asker has no confirmed
-- email, is dropped.
create function public.claim_qa_question_emails()
returns table(id bigint, kind text, recipient_email text, locale text, slug text, title text, has_answers boolean)
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.qa_question_emails e
  where e.sent_at is null and (
    not exists(
      select 1 from public.qa_questions q join auth.users u on u.id = q.author_id
      where q.id = e.question_id and q.status = 'published'
        and u.email is not null and u.email_confirmed_at is not null)
    or (e.answer_id is not null and not exists(
      select 1 from public.qa_answers a where a.id = e.answer_id and a.status = 'published')));
  delete from public.qa_question_emails e where e.sent_at < now() - interval '90 days';
  return query
    with due as (
      update public.qa_question_emails e set attempts = e.attempts + 1, lease_until = now() + interval '2 minutes'
      where e.id in (
        select j.id from public.qa_question_emails j
        where j.sent_at is null and j.attempts < 5 and (j.lease_until is null or j.lease_until < now())
        order by j.id limit 10 for update skip locked)
      returning e.id, e.kind, e.question_id)
    select due.id, due.kind, u.email::text, q.locale, q.slug, q.title, q.answer_count > 0
    from due join public.qa_questions q on q.id = due.question_id
    join auth.users u on u.id = q.author_id
    order by due.id;
end;
$$;
revoke all on function public.claim_qa_question_emails() from public, anon, authenticated;
grant execute on function public.claim_qa_question_emails() to service_role;

create function public.finish_qa_question_email(email_id bigint) returns void
language sql security definer set search_path = '' as $$
  update public.qa_question_emails set sent_at = now(), lease_until = null
  where id = email_id and sent_at is null;
$$;
revoke all on function public.finish_qa_question_email(bigint) from public, anon, authenticated;
grant execute on function public.finish_qa_question_email(bigint) to service_role;

-- Recent activity from before this release gets the same emails once:
-- answers published in the last 30 days, and questions published in the last
-- 30 days that have no published answer yet.
insert into public.qa_question_emails(kind, question_id, answer_id)
select 'answer_published', a.question_id, a.id
from public.qa_answers a join public.qa_questions q on q.id = a.question_id
where a.status = 'published' and a.published_at > now() - interval '30 days'
  and q.status = 'published' and q.author_id is not null
  and q.author_id is distinct from a.author_id
order by a.published_at
on conflict do nothing;
insert into public.qa_question_emails(kind, question_id)
select 'question_published', q.id from public.qa_questions q
where q.status = 'published' and q.author_id is not null and q.answer_count = 0
  and q.published_at > now() - interval '30 days'
on conflict do nothing;
