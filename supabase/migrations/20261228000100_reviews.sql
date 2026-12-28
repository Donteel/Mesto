-- Reviews and ratings of masters (2026-12-28).
--   * One account writes at most one review about one master (unique key); it
--     can be edited and deleted. A review is 1-5 stars and an optional text.
--   * Reviews are public at once. Staff hide, restore or delete them; a report
--     never hides a review by itself. Only published reviews count.
--   * The master answers once under each review and can report it, nothing more.
--   * Everything is off until an administrator switches it on in the admin
--     panel (review_settings.enabled); staff see it before that.
--   * Tables have no client grants: every read and write goes through the
--     functions below, which check who is asking.
-- Additive only: no existing column, row or function signature changes.

-- ---------------------------------------------------------------------------
-- Settings (one row)
-- ---------------------------------------------------------------------------
create table public.review_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  -- m of the Bayesian estimate: how many "average" votes every master starts with.
  min_votes integer not null default 5 check (min_votes between 1 and 100),
  -- C while the site has fewer than mean_min_reviews reviews. Never shown.
  neutral_mean numeric(2,1) not null default 4.0 check (neutral_mean between 1 and 5),
  mean_min_reviews integer not null default 20 check (mean_min_reviews >= 1),
  -- The most a reputation can move a master in the catalog, in days of recency.
  reputation_days integer not null default 30 check (reputation_days between 0 and 365),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.review_settings default values;
alter table public.review_settings enable row level security;
revoke all on public.review_settings from public, anon, authenticated;
grant all on public.review_settings to service_role;

-- ---------------------------------------------------------------------------
-- Reviews and reports
-- ---------------------------------------------------------------------------
create table public.profile_reviews (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  -- With the account its reviews go too, so a new account cannot vote twice.
  author_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text not null default '' check (body = '' or char_length(body) between 10 and 2000),
  service_date date,
  status text not null default 'published' check (status in ('published','hidden','deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  -- Set while the staff's decision stands: the author cannot bring it back.
  moderated_at timestamptz,
  moderated_by uuid references auth.users(id) on delete set null,
  moderation_reason text check (char_length(moderation_reason) <= 300),
  reply text check (char_length(reply) between 1 and 1000),
  reply_at timestamptz,
  reply_edited_at timestamptz,
  -- Last time the master was told about this review in the team chat.
  announced_at timestamptz,
  -- For later confirmed orders. Nothing sets it and nothing shows it yet.
  verified_at timestamptz,
  unique (profile_id, author_id),
  check ((status = 'deleted') = (deleted_at is not null)),
  check ((reply is null) = (reply_at is null))
);
create index profile_reviews_public on public.profile_reviews(profile_id, created_at desc, id desc)
  where status = 'published';
create index profile_reviews_author on public.profile_reviews(author_id, created_at desc);
create index profile_reviews_recent on public.profile_reviews(created_at desc, id desc);
create index profile_reviews_moderator on public.profile_reviews(moderated_by) where moderated_by is not null;
alter table public.profile_reviews enable row level security;
revoke all on public.profile_reviews from public, anon, authenticated;
grant all on public.profile_reviews to service_role;

create table public.review_reports (
  id bigint generated always as identity primary key,
  review_id uuid not null references public.profile_reviews(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('abuse','spam','false','manipulation','personal','other')),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (review_id, reporter_id)
);
create index review_reports_open on public.review_reports(review_id) where resolved_at is null;
create index review_reports_reporter on public.review_reports(reporter_id, created_at desc);
alter table public.review_reports enable row level security;
revoke all on public.review_reports from public, anon, authenticated;
grant all on public.review_reports to service_role;

-- One Telegram message or email per event: a new review for the master, the
-- first reply for the client.
create table public.review_notices (
  id bigint generated always as identity primary key,
  review_id uuid not null references public.profile_reviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('new_review','reply')),
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease_until timestamptz,
  sent_at timestamptz,
  unique (review_id, kind)
);
create index review_notices_due on public.review_notices(id) where sent_at is null;
create index review_notices_user on public.review_notices(user_id);
alter table public.review_notices enable row level security;
revoke all on public.review_notices from public, anon, authenticated;
grant all on public.review_notices to service_role;

-- ---------------------------------------------------------------------------
-- The rating next to the card: kept on the public snapshot, so lists get it
-- with the row itself and never ask per card.
-- ---------------------------------------------------------------------------
alter table public.published_profiles
  add column rating_count integer not null default 0 check (rating_count >= 0),
  add column rating_sum integer not null default 0 check (rating_sum >= 0);
create index published_profiles_rated on public.published_profiles(rating_count) where rating_count > 0;

-- Reviews of one master are counted one at a time, so two at once cannot
-- overwrite each other's total.
create function private.lock_reviews(target_profile uuid) returns void
language sql volatile security definer set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('reviews:' || target_profile::text, 0));
$$;
revoke all on function private.lock_reviews(uuid) from public, anon, authenticated;

create function private.recount_reviews() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target uuid := coalesce(new.profile_id, old.profile_id);
begin
  perform private.lock_reviews(target);
  update public.published_profiles p set rating_count = t.votes, rating_sum = t.total
  from public.profile_publications v,
    (select count(*)::integer as votes, coalesce(sum(r.rating), 0)::integer as total
      from public.profile_reviews r where r.profile_id = target and r.status = 'published') t
  where v.profile_id = target and p.slug = v.published_slug
    and (p.rating_count, p.rating_sum) is distinct from (t.votes, t.total);
  return null;
end $$;
revoke all on function private.recount_reviews() from public, anon, authenticated;
create trigger recount_reviews after insert or delete or update of status, rating on public.profile_reviews
  for each row execute function private.recount_reviews();

-- A page that becomes visible again gets its rating back.
create function private.snapshot_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  select p.id into target from public.profiles p where p.slug = new.slug;
  if target is not null then perform private.lock_reviews(target); end if;
  select count(*)::integer, coalesce(sum(r.rating), 0)::integer into new.rating_count, new.rating_sum
    from public.profile_reviews r where r.profile_id = target and r.status = 'published';
  return new;
end $$;
revoke all on function private.snapshot_rating() from public, anon, authenticated;
create trigger snapshot_rating before insert on public.published_profiles
  for each row execute function private.snapshot_rating();

-- ---------------------------------------------------------------------------
-- Rating formula and the catalog order
-- ---------------------------------------------------------------------------
-- (v/(v+m))*R + (m/(v+m))*C with R = total/votes.
create function public.weighted_rating(votes integer, total integer, m integer, c numeric)
returns numeric language sql immutable set search_path = '' as $$
  select (total + m * c) / (votes + m);
$$;
revoke all on function public.weighted_rating(integer, integer, integer, numeric) from public;
grant execute on function public.weighted_rating(integer, integer, integer, numeric) to anon, authenticated;

-- What public pages may know: is it on, does anybody have a rating, and the
-- numbers the order uses.
create function public.review_config()
returns table(enabled boolean, rated boolean, min_votes integer, mean numeric, reputation_days integer)
language sql stable security definer set search_path = '' as $$
  select s.enabled, t.votes > 0, s.min_votes,
    case when t.votes >= s.mean_min_reviews then t.total::numeric / t.votes else s.neutral_mean end,
    s.reputation_days
  from public.review_settings s,
    (select coalesce(sum(p.rating_count), 0) as votes, coalesce(sum(p.rating_sum), 0) as total
      from public.published_profiles p where p.rating_count > 0) t;
$$;
revoke all on function public.review_config() from public;
grant execute on function public.review_config() to anon, authenticated;

-- How many days of recency a page's own merits are worth. The catalog stays
-- "newest first"; this only nudges it.
--   match:      the asked city by name +5, the asked category as the main one +5
--   page:       photo 2, text from 150 characters 2, hours 1, prices 2, 3+ works 3
--   reputation: from -reputation_days to +reputation_days, 0 without reviews;
--               1-2 reviews hardly count, from 5 on they count in full
create function public.catalog_boost_days(p public.published_profiles, city text, category text,
  min_votes integer, mean numeric, reputation_days integer)
returns numeric language sql stable security invoker set search_path = '' as $$
  select (case when city is not null and p.service_city_codes @> array[city] then 5 else 0 end
    + case when category is not null and p.category_code = category then 5 else 0 end
    + case when p.avatar_asset_id is not null then 2 else 0 end
    + case when char_length(p.description) >= 150 then 2 else 0 end
    + case when p.working_hours is not null or p.by_appointment then 1 else 0 end
    + case when exists(select 1 from public.published_products g where g.profile_slug = p.slug) then 2 else 0 end
    + case when (select count(*) from (select 1 from public.published_works w
        where w.profile_slug = p.slug limit 3) three) = 3 then 3 else 0 end)::numeric
    + case when p.rating_count = 0 then 0 else
        reputation_days
        * case p.rating_count when 1 then 0.1 when 2 then 0.2 when 3 then 0.5 when 4 then 0.75 else 1 end
        * (select case when d.gap >= 0 then least(d.gap / greatest(5 - mean, 0.1), 1)
                  else greatest(d.gap / greatest(mean - 1, 0.1), -1) end
           from (select public.weighted_rating(p.rating_count, p.rating_sum, min_votes, mean) - mean as gap) d)
      end;
$$;
revoke all on function public.catalog_boost_days(public.published_profiles, text, text, integer, numeric, integer) from public;
grant execute on function public.catalog_boost_days(public.published_profiles, text, text, integer, numeric, integer) to anon, authenticated;

-- The same rows as search_catalog in a fairer order. While reviews are off
-- the order is exactly the old one. order_by = 'rating': averages from 4 up
-- first, then masters without reviews, then lower averages.
create function public.search_catalog_ranked(search_text text default '', city text default null,
  category text default null, order_by text default null)
returns setof public.published_profiles
language sql stable security invoker set search_path = '' as $$
  select p.* from public.search_catalog(search_text, city, category) p
    cross join public.review_config() s
  order by
    case when s.enabled and order_by = 'rating' then case
      when p.rating_count = 0 then 1
      when p.rating_sum >= 4 * p.rating_count then 0
      else 2 end end,
    case when s.enabled and order_by = 'rating' and p.rating_count > 0
      then public.weighted_rating(p.rating_count, p.rating_sum, s.min_votes, s.mean) end desc nulls last,
    case when s.enabled then p.published_at + make_interval(secs => 86400 *
        public.catalog_boost_days(p, city, category, s.min_votes, s.mean, s.reputation_days)::double precision)
      else p.published_at end desc,
    p.published_at desc, p.slug;
$$;
revoke all on function public.search_catalog_ranked(text, text, text, text) from public;
grant execute on function public.search_catalog_ranked(text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Staff permission: reviews.moderate for every staff role
-- ---------------------------------------------------------------------------
create or replace function private.staff_can(permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
      when r.role = 'admin' then true
      when r.role = 'editor' then permission in (
        'profiles.view', 'profiles.moderate', 'profiles.edit', 'news.edit', 'news.moderate',
        'questions.edit', 'questions.moderate', 'feed.moderate', 'reviews.moderate')
      when r.role = 'moderator' then permission in (
        'profiles.view', 'profiles.moderate', 'news.moderate', 'questions.moderate', 'feed.moderate',
        'reviews.moderate')
      else false
    end
    from public.account_roles r where r.user_id = auth.uid()
  ), false);
$$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function private.reviews_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select enabled from public.review_settings), false) or private.staff_can('reviews.moderate');
$$;
revoke all on function private.reviews_open() from public, anon, authenticated;

create function private.signed_in_person() returns uuid
language sql stable security definer set search_path = '' as $$
  select case when coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'is_anonymous')::boolean, false)
    then null else auth.uid() end;
$$;
revoke all on function private.signed_in_person() from public, anon, authenticated;

create function private.account_locale(target uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end
  from auth.users u where u.id = target;
$$;
revoke all on function private.account_locale(uuid) from public, anon, authenticated;

-- One review as pages show it. The author's account id never leaves the database.
create function private.review_json(r public.profile_reviews) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id, 'rating', r.rating, 'body', r.body, 'service_date', r.service_date,
    'created_at', r.created_at, 'edited_at', r.edited_at, 'status', r.status,
    'author', (select nullif(btrim(i.display_name), '') from public.account_identities i where i.user_id = r.author_id),
    'mine', r.author_id is not distinct from auth.uid(),
    'reply', r.reply, 'reply_at', r.reply_at, 'reply_edited_at', r.reply_edited_at);
$$;
revoke all on function private.review_json(public.profile_reviews) from public, anon, authenticated;

create function private.visible_review_profile(target_slug text) returns public.profiles
language sql stable security definer set search_path = '' as $$
  select p.* from public.profile_publications v join public.profiles p on p.id = v.profile_id
  where v.published_slug = target_slug and not v.moderation_blocked;
$$;
revoke all on function private.visible_review_profile(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------
-- Newest first; before_* is the last review already shown.
create function public.profile_review_list(target_slug text, before_at timestamptz default null,
  before_id uuid default null, page_size integer default 10)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare target public.profiles := private.visible_review_profile(target_slug);
begin
  if (before_at is null) <> (before_id is null) then
    raise exception 'Invalid request' using errcode = '22023';
  end if;
  if target.id is null or not private.reviews_open() then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(private.review_json(x) order by x.created_at desc, x.id desc) from (
    select r.* from public.profile_reviews r
    where r.profile_id = target.id and r.status = 'published'
      and (before_at is null or (r.created_at, r.id) < (before_at, before_id))
    order by r.created_at desc, r.id desc
    limit least(greatest(coalesce(page_size, 10), 1), 30)) x), '[]'::jsonb);
end $$;
revoke all on function public.profile_review_list(text, timestamptz, uuid, integer) from public;
grant execute on function public.profile_review_list(text, timestamptz, uuid, integer) to anon, authenticated;

-- Everything the reviews block of one page needs, in one read. Null while
-- reviews are off or the page is not visible.
create function public.profile_review_page(target_slug text, page_size integer default 5)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  target public.profiles := private.visible_review_profile(target_slug);
  person uuid := private.signed_in_person();
  own public.profile_reviews;
  stars integer[];
begin
  if target.id is null or not private.reviews_open() then return null; end if;
  select array_agg((select count(*)::integer from public.profile_reviews r
      where r.profile_id = target.id and r.status = 'published' and r.rating = n) order by n)
    into stars from generate_series(1, 5) n;
  if person is not null then
    select * into own from public.profile_reviews r
      where r.profile_id = target.id and r.author_id = person
        and (r.status <> 'deleted' or r.moderated_at is not null);
  end if;
  return jsonb_build_object(
    'open', (select s.enabled from public.review_settings s),
    'stars', to_jsonb(stars),
    'viewer', case when person is null then 'guest' when person = target.owner_id then 'owner' else 'client' end,
    'name', (select nullif(btrim(i.display_name), '') from public.account_identities i where i.user_id = person),
    'own', case when own.id is not null then private.review_json(own) end,
    'reviews', public.profile_review_list(target_slug, null, null, page_size));
end $$;
revoke all on function public.profile_review_page(text, integer) from public;
grant execute on function public.profile_review_page(text, integer) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Telling people
-- ---------------------------------------------------------------------------
-- The master hears in the «Команда Mesto» chat; at most once a day per review.
-- A failure here must never undo the review itself.
create function private.announce_review(target_review uuid, event text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.profile_reviews; p public.profiles; he boolean; message text;
begin
  if not (select s.enabled from public.review_settings s) then return; end if;
  select * into r from public.profile_reviews where id = target_review;
  select * into p from public.profiles where id = r.profile_id;
  he := private.account_locale(p.owner_id) = 'he';
  if event <> 'hidden' and r.announced_at > now() - interval '1 day' then return; end if;
  message := case event
    when 'new' then case when he then 'ביקורת חדשה בדף שלך: %s מתוך 5.' else 'Новый отзыв на вашей странице: %s из 5.' end
    when 'edited' then case when he then 'לקוח עדכן את הביקורת בדף שלך: %s מתוך 5.' else 'Клиент изменил отзыв на вашей странице: %s из 5.' end
    else case when he then 'הביקורת בדף שלך (%s מתוך 5) הוסתרה על ידי המנהלים.' else 'Отзыв на вашей странице (%s из 5) скрыт администрацией.' end
  end;
  message := format(message, r.rating)
    || case when r.body <> '' and event <> 'hidden' then E'\n«' || left(r.body, 300) || case when char_length(r.body) > 300 then '…' else '' end || '»' else '' end;
  perform private.team_post(p.id, message, jsonb_build_object('kind', 'review', 'event', event, 'review', r.id));
  update public.profile_reviews set announced_at = now() where id = r.id;
  if event = 'new' then
    insert into public.review_notices(review_id, user_id, kind) values (r.id, p.owner_id, 'new_review')
      on conflict (review_id, kind) do nothing;
  end if;
exception when others then
  raise warning 'Review announcement unavailable';
end $$;
revoke all on function private.announce_review(uuid, text) from public, anon, authenticated;

alter table public.owner_alerts drop constraint owner_alerts_kind_check;
alter table public.owner_alerts add constraint owner_alerts_kind_check
  check (kind in ('registration','profile_published','chat_started','question_submitted',
    'answer_submitted','team_message','post_published','post_reported','telegram_connected',
    'review_published','review_reported'));

create function private.review_owner_alert(alert text, r public.profile_reviews, reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select s.enabled from public.review_settings s) then return; end if;
  perform private.queue_owner_alert(alert, (select jsonb_build_object(
      'name', left(coalesce(nullif(btrim(p.display_name), ''), p.slug), 80), 'slug', p.slug,
      'rating', r.rating, 'body', left(r.body, 300), 'reason', reason)
    from public.profiles p where p.id = r.profile_id));
exception when others then
  raise warning 'Owner alert unavailable';
end $$;
revoke all on function private.review_owner_alert(text, public.profile_reviews, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The client's review
-- ---------------------------------------------------------------------------
create function public.save_review(target_slug text, stars integer, review_body text, served_on date default null)
returns jsonb language plpgsql security definer set search_path = '' set lock_timeout = '3s' as $$
declare
  person uuid := private.signed_in_person();
  target public.profiles;
  r public.profile_reviews;
  clean text := btrim(coalesce(review_body, ''), E' \t\n\r');
  today date := (now() at time zone 'Asia/Jerusalem')::date;
  event text;
begin
  if person is null then raise exception 'Sign in required' using errcode = '28000'; end if;
  target := private.visible_review_profile(target_slug);
  if target.id is null or not private.reviews_open() then
    raise exception 'Page not found' using errcode = 'P0002';
  end if;
  if target.owner_id = person then raise exception 'Own page' using errcode = '42501'; end if;
  if stars is null or stars not between 1 and 5
    or (clean <> '' and char_length(clean) not between 10 and 2000)
    or (served_on is not null and served_on not between today - 1830 and today) then
    raise exception 'Invalid review' using errcode = '22023';
  end if;
  if private.qa_has_link(clean) then raise exception 'Links are not allowed' using errcode = '22P02'; end if;
  -- One account at a time: the daily limit and "one review" cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended('review-author:' || person::text, 0));
  select * into r from public.profile_reviews
    where profile_id = target.id and author_id = person for update;
  if r.id is not null and r.moderated_at is not null then
    raise exception 'Removed by the staff' using errcode = '55000';
  end if;
  if r.id is null or r.status = 'deleted' then
    if (select count(*) from public.profile_reviews
        where author_id = person and created_at > now() - interval '1 day') >= 5
      or (select count(*) from public.profile_reviews
        where author_id = person and created_at > now() - interval '30 days') >= 30 then
      raise exception 'Too many reviews' using errcode = '54000';
    end if;
    insert into public.profile_reviews(profile_id, author_id, rating, body, service_date)
      values (target.id, person, stars, clean, served_on)
      on conflict (profile_id, author_id) do update set rating = excluded.rating, body = excluded.body,
        service_date = excluded.service_date, status = 'published', created_at = now(), updated_at = now(),
        edited_at = null, deleted_at = null, reply = null, reply_at = null, reply_edited_at = null
      returning * into r;
    event := 'new';
  elsif (r.rating, r.body, r.service_date) is distinct from (stars::smallint, clean, served_on) then
    if r.rating <> stars or r.body <> clean then event := 'edited'; end if;
    update public.profile_reviews set rating = stars, body = clean, service_date = served_on,
      updated_at = now(), edited_at = now() where id = r.id returning * into r;
  end if;
  if event is not null then perform private.announce_review(r.id, event); end if;
  if event = 'new' then perform private.review_owner_alert('review_published', r, null); end if;
  return private.review_json(r);
end $$;
revoke all on function public.save_review(text, integer, text, date) from public, anon;
grant execute on function public.save_review(text, integer, text, date) to authenticated;

-- The author takes the review back; its text goes at once. A review hidden by the staff stays theirs
-- to decide about.
create function public.delete_review(target_review uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profile_reviews set status = 'deleted', deleted_at = now(), updated_at = now(),
    body = '', service_date = null, reply = null, reply_at = null, reply_edited_at = null
    where id = target_review and author_id = private.signed_in_person() and status = 'published';
  if not found then raise exception 'Review not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.delete_review(uuid) from public, anon;
grant execute on function public.delete_review(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The master's answer
-- ---------------------------------------------------------------------------
create function public.save_review_reply(target_review uuid, reply_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r public.profile_reviews;
  clean text := btrim(coalesce(reply_body, ''), E' \t\n\r');
begin
  select x.* into r from public.profile_reviews x join public.profiles p on p.id = x.profile_id
    where x.id = target_review and x.status = 'published' and p.owner_id = private.signed_in_person()
    for update of x;
  if r.id is null or not private.reviews_open() then
    raise exception 'Review not found' using errcode = 'P0002';
  end if;
  if char_length(clean) not between 1 and 1000 then
    raise exception 'Invalid reply' using errcode = '22023';
  end if;
  if private.qa_has_link(clean) then raise exception 'Links are not allowed' using errcode = '22P02'; end if;
  if r.reply is not distinct from clean then return private.review_json(r); end if;
  update public.profile_reviews set reply = clean, updated_at = now(),
    reply_at = coalesce(reply_at, now()),
    reply_edited_at = case when r.reply is null then null else now() end
    where id = r.id;
  if r.reply is null and (select s.enabled from public.review_settings s) then
    insert into public.review_notices(review_id, user_id, kind) values (r.id, r.author_id, 'reply')
      on conflict (review_id, kind) do nothing;
  end if;
  select * into r from public.profile_reviews where id = r.id;
  return private.review_json(r);
end $$;
revoke all on function public.save_review_reply(uuid, text) from public, anon;
grant execute on function public.save_review_reply(uuid, text) to authenticated;

create function public.delete_review_reply(target_review uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profile_reviews r set reply = null, reply_at = null, reply_edited_at = null, updated_at = now()
    from public.profiles p
    where r.id = target_review and p.id = r.profile_id and p.owner_id = private.signed_in_person()
      and r.status = 'published' and r.reply is not null;
  if not found then raise exception 'Reply not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.delete_review_reply(uuid) from public, anon;
grant execute on function public.delete_review_reply(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Reports: anyone signed in, the master included. Never hides by itself.
-- ---------------------------------------------------------------------------
create function public.report_review(target_review uuid, report_reason text, report_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  person uuid := private.signed_in_person();
  r public.profile_reviews;
  first_open boolean;
  added integer;
begin
  if person is null then raise exception 'Sign in required' using errcode = '28000'; end if;
  if report_reason is null or report_reason not in ('abuse','spam','false','manipulation','personal','other')
    or char_length(coalesce(report_note, '')) > 500 then
    raise exception 'Invalid report' using errcode = '22023';
  end if;
  select * into r from public.profile_reviews where id = target_review and status = 'published' for update;
  if r.id is null or not private.reviews_open() then
    raise exception 'Review not found' using errcode = 'P0002';
  end if;
  if r.author_id = person then raise exception 'Own review' using errcode = '42501'; end if;
  if (select count(*) from public.review_reports
      where reporter_id = person and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports' using errcode = '54000';
  end if;
  first_open := not exists(select 1 from public.review_reports where review_id = r.id and resolved_at is null);
  insert into public.review_reports(review_id, reporter_id, reason, note)
    values (r.id, person, report_reason, btrim(coalesce(report_note, '')))
    on conflict (review_id, reporter_id) do nothing;
  get diagnostics added = row_count;
  if added > 0 and first_open then perform private.review_owner_alert('review_reported', r, report_reason); end if;
end $$;
revoke all on function public.report_review(uuid, text, text) from public, anon;
grant execute on function public.report_review(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Moderation
-- ---------------------------------------------------------------------------
create function public.admin_reviews(filter text default 'all', stars integer default null, page_number integer default 1)
returns table(id uuid, rating integer, body text, service_date date, status text, moderated boolean,
  moderation_reason text, created_at timestamptz, edited_at timestamptz, reply text,
  author_name text, author_email text, profile_slug text, display_name text, page_visible boolean, reports jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.staff_can('reviews.moderate') then
    raise exception 'Staff required' using errcode = '42501';
  end if;
  if filter is null or filter not in ('all','published','reported','hidden','deleted')
    or (stars is not null and stars not between 1 and 5)
    or page_number is null or page_number not between 1 and 1000 then
    raise exception 'Invalid request' using errcode = '22023';
  end if;
  return query select r.id, r.rating::integer, r.body, r.service_date, r.status, r.moderated_at is not null,
    r.moderation_reason, r.created_at, r.edited_at, r.reply,
    nullif(btrim(i.display_name), ''), u.email::text, p.slug, p.display_name,
    coalesce(v.published_slug is not null and not v.moderation_blocked, false),
    coalesce((select jsonb_agg(jsonb_build_object('reason', c.reason, 'note', c.note, 'at', c.created_at,
        'master', c.reporter_id = p.owner_id) order by c.id desc)
      from public.review_reports c where c.review_id = r.id and c.resolved_at is null), '[]'::jsonb)
  from public.profile_reviews r
    join public.profiles p on p.id = r.profile_id
    join auth.users u on u.id = r.author_id
    left join public.profile_publications v on v.profile_id = p.id
    left join public.account_identities i on i.user_id = r.author_id
  where (stars is null or r.rating = stars)
    and case filter
      when 'all' then r.status <> 'deleted'
      when 'reported' then r.status <> 'deleted' and exists(select 1 from public.review_reports c
        where c.review_id = r.id and c.resolved_at is null)
      else r.status = filter end
  order by r.created_at desc, r.id desc
  limit 51 offset ((page_number - 1) * 50);
end $$;
revoke all on function public.admin_reviews(text, integer, integer) from public, anon;
grant execute on function public.admin_reviews(text, integer, integer) to authenticated;

-- decision: hide (with a reason), restore, delete, dismiss (the reports).
create function public.admin_moderate_review(target_review uuid, decision text, reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.profile_reviews; clean text := nullif(btrim(coalesce(reason, '')), '');
begin
  if not private.staff_can('reviews.moderate') then
    raise exception 'Staff required' using errcode = '42501';
  end if;
  if decision is null or decision not in ('hide','restore','delete','dismiss') or char_length(clean) > 300 then
    raise exception 'Invalid request' using errcode = '22023';
  end if;
  select * into r from public.profile_reviews where id = target_review for update;
  if r.id is null
    or (decision = 'hide' and r.status <> 'published')
    or (decision = 'delete' and r.status = 'deleted')
    -- A review its author took back is not the staff's to bring back.
    or (decision = 'restore' and (r.status = 'published' or r.moderated_at is null)) then
    raise exception 'Review not found' using errcode = 'P0002';
  end if;
  update public.review_reports set resolved_at = now() where review_id = r.id and resolved_at is null;
  if decision = 'dismiss' then return; end if;
  update public.profile_reviews set updated_at = now(),
    status = case decision when 'hide' then 'hidden' when 'delete' then 'deleted' else 'published' end,
    deleted_at = case when decision = 'delete' then now() end,
    moderated_at = case when decision <> 'restore' then now() end,
    moderated_by = case when decision <> 'restore' then auth.uid() end,
    moderation_reason = case when decision <> 'restore' then coalesce(clean, moderation_reason) end
    where id = r.id;
  if decision = 'hide' then perform private.announce_review(r.id, 'hidden'); end if;
end $$;
revoke all on function public.admin_moderate_review(uuid, text, text) from public, anon;
grant execute on function public.admin_moderate_review(uuid, text, text) to authenticated;

-- The switch. Nothing is deleted when it goes off.
create function public.admin_set_reviews_enabled(turn_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  update public.review_settings set enabled = coalesce(turn_on, false), updated_at = now(), updated_by = auth.uid()
    where id;
end $$;
revoke all on function public.admin_set_reviews_enabled(boolean) from public, anon;
grant execute on function public.admin_set_reviews_enabled(boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Delivery (called by the site's internal jobs)
-- ---------------------------------------------------------------------------
-- by_telegram: people who connected the bot; otherwise everyone else by email.
create function public.claim_review_notices(by_telegram boolean)
returns table(id bigint, kind text, chat_id bigint, recipient_email text, locale text,
  slug text, master_name text, author_name text, rating integer, body text)
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.review_notices n using public.profile_reviews r
    where n.sent_at is null and r.id = n.review_id
      and (n.created_at < now() - interval '2 days' or n.attempts >= 10 or r.status <> 'published'
        or (n.kind = 'reply' and r.reply is null));
  return query
  with due as (
    select n.id from public.review_notices n join auth.users u on u.id = n.user_id
    where n.sent_at is null and n.created_at <= now() - interval '1 minute'
      and (n.lease_until is null or n.lease_until < now())
      and (exists(select 1 from public.telegram_links k where k.user_id = n.user_id) = by_telegram)
      and (by_telegram or (u.email_confirmed_at is not null and nullif(u.email, '') is not null
        and u.deleted_at is null))
      and exists(select 1 from public.profile_reviews r join public.profile_publications v on v.profile_id = r.profile_id
        where r.id = n.review_id and v.published_slug is not null and not v.moderation_blocked)
    order by n.id limit 20
    for update of n skip locked
  ), leased as (
    update public.review_notices n set lease_until = now() + interval '5 minutes', attempts = n.attempts + 1
    from due where n.id = due.id
    returning n.id, n.review_id, n.user_id, n.kind
  )
  select l.id, l.kind, k.chat_id, u.email::text, private.account_locale(l.user_id), p.slug,
    left(coalesce(nullif(btrim(p.display_name), ''), p.slug), 80),
    (select nullif(btrim(i.display_name), '') from public.account_identities i where i.user_id = r.author_id),
    r.rating::integer, left(case when l.kind = 'reply' then r.reply else r.body end, 300)
  from leased l
    join public.profile_reviews r on r.id = l.review_id
    join public.profiles p on p.id = r.profile_id
    join auth.users u on u.id = l.user_id
    left join public.telegram_links k on k.user_id = l.user_id;
end $$;
revoke all on function public.claim_review_notices(boolean) from public, anon, authenticated;
grant execute on function public.claim_review_notices(boolean) to service_role;

create function public.finish_review_notice(notice_id bigint) returns void
language sql security definer set search_path = '' as $$
  update public.review_notices set sent_at = now(), lease_until = null where id = notice_id;
$$;
revoke all on function public.finish_review_notice(bigint) from public, anon, authenticated;
grant execute on function public.finish_review_notice(bigint) to service_role;
