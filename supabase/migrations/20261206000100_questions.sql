-- "Вопросы и ответы": questions from visitors or the Mesto team, answered by
-- the Mesto team or by masters with a visible page. Nothing becomes public
-- before an administrator publishes it. Visitors are never shown by name.

create table public.qa_questions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 120),
  locale text not null check (locale in ('ru','he')),
  -- The same topic in the other language (used for language switching and hreflang).
  topic text check (topic ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(topic) <= 80),
  section text not null default 'other'
    check (section in ('beauty','home','health','kids','events','pets','pros','other')),
  title text not null check (char_length(btrim(title)) between 10 and 200),
  body text not null default '' check (char_length(body) <= 3000),
  category_code text references public.categories(code) on delete set null,
  city_code text references public.cities(code) on delete set null,
  status text not null default 'pending' check (status in ('pending','published','rejected')),
  author_id uuid references auth.users(id) on delete set null,
  answer_count integer not null default 0,
  has_team_answer boolean not null default false,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (topic, locale)
);
create index qa_questions_public on public.qa_questions(locale, published_at desc, id) where status = 'published';
create index qa_questions_moderation on public.qa_questions(status, created_at desc);

create table public.qa_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.qa_questions(id) on delete cascade,
  author_kind text not null check (author_kind in ('team','master')),
  profile_id uuid references public.profiles(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 20 and 5000),
  status text not null default 'pending' check (status in ('pending','published','rejected')),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  check ((author_kind = 'master') = (profile_id is not null))
);
create index qa_answers_question on public.qa_answers(question_id, status);
create index qa_answers_moderation on public.qa_answers(status, created_at desc);

alter table public.qa_questions enable row level security;
alter table public.qa_answers enable row level security;
revoke all on public.qa_questions, public.qa_answers from public, anon, authenticated;
-- Who asked is never readable outside the database.
grant select (id, slug, locale, topic, section, title, body, category_code, city_code, status,
  answer_count, has_team_answer, created_at, published_at, updated_at)
  on public.qa_questions to anon, authenticated;
grant insert (slug, locale, topic, section, title, body, category_code, city_code, status),
  update (slug, locale, topic, section, title, body, category_code, city_code, status),
  delete on public.qa_questions to authenticated;
grant select, delete on public.qa_answers to authenticated;
grant insert (question_id, author_kind, body, status), update (body, status)
  on public.qa_answers to authenticated;
grant all on public.qa_questions, public.qa_answers to service_role;

create policy qa_questions_public_read on public.qa_questions for select to anon
  using (status = 'published');
create policy qa_questions_member_read on public.qa_questions for select to authenticated
  using (status = 'published' or (select private.is_admin()));
create policy qa_questions_admin_insert on public.qa_questions for insert to authenticated
  with check ((select private.is_admin()));
create policy qa_questions_admin_update on public.qa_questions for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy qa_questions_admin_delete on public.qa_questions for delete to authenticated
  using ((select private.is_admin()));
-- Masters see their own answers (to show "on review"); admins see everything.
create policy qa_answers_read on public.qa_answers for select to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()));
-- Direct inserts are the team's answers only; masters go through submit_answer.
create policy qa_answers_admin_insert on public.qa_answers for insert to authenticated
  with check ((select private.is_admin()) and author_kind = 'team');
create policy qa_answers_admin_update on public.qa_answers for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy qa_answers_admin_delete on public.qa_answers for delete to authenticated
  using ((select private.is_admin()));

-- Timestamps and team authorship are set by the database, not by the caller.
create function private.qa_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status = 'published' and new.published_at is null then new.published_at := now(); end if;
  return new;
end;
$$;
revoke all on function private.qa_stamp() from public, anon, authenticated;
create function private.qa_team_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.author_kind = 'team' then new.author_id := auth.uid(); end if;
  return new;
end;
$$;
revoke all on function private.qa_team_author() from public, anon, authenticated;
create trigger qa_answers_team_author before insert on public.qa_answers
  for each row execute function private.qa_team_author();
create trigger qa_questions_stamp before insert or update on public.qa_questions
  for each row execute function private.qa_stamp();
create trigger qa_answers_stamp before insert or update on public.qa_answers
  for each row execute function private.qa_stamp();

create function private.qa_recount() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target uuid := coalesce(new.question_id, old.question_id);
begin
  update public.qa_questions q set
    answer_count = (select count(*) from public.qa_answers a where a.question_id = target and a.status = 'published'),
    has_team_answer = exists(select 1 from public.qa_answers a where a.question_id = target and a.status = 'published' and a.author_kind = 'team')
  where q.id = target;
  if tg_op = 'UPDATE' and old.question_id <> new.question_id then
    update public.qa_questions q set
      answer_count = (select count(*) from public.qa_answers a where a.question_id = old.question_id and a.status = 'published'),
      has_team_answer = exists(select 1 from public.qa_answers a where a.question_id = old.question_id and a.status = 'published' and a.author_kind = 'team')
    where q.id = old.question_id;
  end if;
  return null;
end;
$$;
revoke all on function private.qa_recount() from public, anon, authenticated;
create trigger qa_answers_recount after insert or update or delete on public.qa_answers
  for each row execute function private.qa_recount();

-- Published answers of a published question with the master's current visible page.
-- An answer from a master whose page is hidden is not shown.
create function public.qa_public_answers(target_question uuid)
returns table(id uuid, author_kind text, body text, published_at timestamptz,
  master_slug text, master_name text, master_avatar uuid, master_tone text, master_category text, master_city text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.author_kind, a.body, a.published_at,
    pp.slug, pp.display_name, pp.avatar_asset_id, pp.theme_color, pp.category_code, pp.city_code
  from public.qa_answers a
  join public.qa_questions q on q.id = a.question_id and q.status = 'published'
  left join public.profile_publications v on v.profile_id = a.profile_id and not v.moderation_blocked
  left join public.published_profiles pp on pp.slug = v.published_slug
  where a.question_id = target_question and a.status = 'published'
    and (a.author_kind = 'team' or pp.slug is not null)
  order by (a.author_kind = 'team') desc, a.published_at, a.id;
$$;
revoke all on function public.qa_public_answers(uuid) from public;
grant execute on function public.qa_public_answers(uuid) to anon, authenticated;

-- A visitor (signed in or not) asks a question. It waits for review.
create function public.submit_question(question_locale text, question_title text,
  question_body text, question_section text, proposed_slug text)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '1s' as $$
declare final_slug text := proposed_slug; clean_title text := btrim(question_title);
begin
  if question_locale is null or question_locale not in ('ru','he')
    or question_section is null or question_section not in ('beauty','home','health','kids','events','pets','pros','other')
    or clean_title is null or char_length(clean_title) not between 10 and 200
    or question_body is null or char_length(question_body) > 3000
    or final_slug is null or final_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(final_slug) not between 3 and 100 then
    raise exception 'Invalid question' using errcode = '22023';
  end if;
  -- A repeated submission of the same pending question is accepted silently.
  if exists(select 1 from public.qa_questions where status = 'pending' and lower(btrim(title)) = lower(clean_title)) then
    return;
  end if;
  if (select count(*) from public.qa_questions where status = 'pending') >= 300
    or (auth.uid() is not null and (select count(*) from public.qa_questions
      where author_id = auth.uid() and created_at > now() - interval '1 hour') >= 5) then
    raise exception 'Too many questions' using errcode = '54000';
  end if;
  if exists(select 1 from public.qa_questions where slug = final_slug) then
    final_slug := final_slug || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  end if;
  insert into public.qa_questions(slug, locale, section, title, body, status, author_id)
    values (final_slug, question_locale, question_section, clean_title, btrim(question_body), 'pending', auth.uid());
end;
$$;
revoke all on function public.submit_question(text, text, text, text, text) from public;
grant execute on function public.submit_question(text, text, text, text, text) to anon, authenticated;

-- A master with a visible page answers a published question. It waits for review.
create function public.submit_answer(target_question uuid, answer_body text)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '1s' as $$
declare master uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if answer_body is null or char_length(btrim(answer_body)) not between 20 and 5000 then
    raise exception 'Invalid answer' using errcode = '22023';
  end if;
  select p.id into master from public.profiles p
    join public.profile_publications v on v.profile_id = p.id
    where p.owner_id = auth.uid() and v.published_slug is not null and not v.moderation_blocked;
  if master is null then raise exception 'Visible page required' using errcode = '42501'; end if;
  if not exists(select 1 from public.qa_questions where id = target_question and status = 'published') then
    raise exception 'Question not found' using errcode = 'P0002';
  end if;
  if exists(select 1 from public.qa_answers where question_id = target_question and profile_id = master and status <> 'rejected') then
    raise exception 'Already answered' using errcode = '23505';
  end if;
  if (select count(*) from public.qa_answers where author_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many answers' using errcode = '54000';
  end if;
  insert into public.qa_answers(question_id, author_kind, profile_id, author_id, body, status)
    values (target_question, 'master', master, auth.uid(), btrim(answer_body), 'pending');
end;
$$;
revoke all on function public.submit_answer(uuid, text) from public;
grant execute on function public.submit_answer(uuid, text) to authenticated;

-- Telegram alerts for the site owner about new items to review.
alter table public.owner_alerts drop constraint owner_alerts_kind_check;
alter table public.owner_alerts add constraint owner_alerts_kind_check
  check (kind in ('registration','profile_published','chat_started','question_submitted','answer_submitted'));

create function private.owner_alert_question() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' then
    perform private.queue_owner_alert('question_submitted', jsonb_build_object(
      'id', new.id, 'title', new.title, 'locale', new.locale));
  end if;
  return new;
end;
$$;
revoke all on function private.owner_alert_question() from public, anon, authenticated;
create trigger owner_alert_question after insert on public.qa_questions
  for each row execute function private.owner_alert_question();

create function private.owner_alert_answer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' then
    perform private.queue_owner_alert('answer_submitted', jsonb_build_object(
      'question_id', new.question_id,
      'title', (select q.title from public.qa_questions q where q.id = new.question_id),
      'name', (select p.display_name from public.profiles p where p.id = new.profile_id)));
  end if;
  return new;
exception when others then
  raise warning 'Owner alert unavailable';
  return new;
end;
$$;
revoke all on function private.owner_alert_answer() from public, anon, authenticated;
create trigger owner_alert_answer after insert on public.qa_answers
  for each row execute function private.owner_alert_answer();
