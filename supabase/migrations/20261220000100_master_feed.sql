-- Masters' feed, phase 1 (2026-12-20).
--   * A post belongs to a master's page: "work" (new work, photos required),
--     "offer" (with an end date) or "news". "joined" is reserved for a later
--     automatic "new master" post and cannot be created by people.
--   * Posts are public at once (no pre-moderation), and only while the page is
--     published and not blocked by a moderator. Administrators hide, restore
--     or delete them afterwards; 3 reports from different people hide a post
--     until an administrator decides.
--   * A post is just a post: no contact buttons. Signed-in people can like it;
--     the number of likes is shown only to the page owner and administrators.
--   * Writes go only through the functions below (limits, link check,
--     duplicates); public reads go only through functions that check the page.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.feed_posts (
  id uuid primary key default gen_random_uuid(),
  short_id text not null unique check (short_id ~ '^[a-z0-9]{8}$'),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('work','offer','news','joined')),
  lang text not null check (lang in ('ru','he')),
  body text not null default '' check (char_length(body) <= 2000),
  category_code text references public.categories(code) on update cascade on delete set null,
  offer_until date,
  offer_price_agorot integer check (offer_price_agorot between 0 and 99999999),
  status text not null default 'published' check (status in ('published','hidden','deleted')),
  hidden_reason text check (char_length(hidden_reason) <= 300),
  hidden_by uuid references auth.users(id) on delete set null,
  hidden_at timestamptz,
  report_count integer not null default 0 check (report_count >= 0),
  like_count integer not null default 0 check (like_count >= 0),
  nonce uuid not null,
  published_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  unique (profile_id, nonce),
  check ((kind = 'offer') = (offer_until is not null)),
  check (kind = 'offer' or offer_price_agorot is null)
);
create index feed_posts_public on public.feed_posts(published_at desc, id desc) where status = 'published';
create index feed_posts_profile on public.feed_posts(profile_id, published_at desc, id desc);
alter table public.feed_posts enable row level security;
revoke all on public.feed_posts from public, anon, authenticated;
grant all on public.feed_posts to service_role;

-- Photos (and later videos) of a post. post_id is null while a file waits
-- for its post and after the post is deleted; such rows are cleaned up.
create table public.feed_post_media (
  id uuid primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.feed_posts(id) on delete set null,
  kind text not null default 'image' check (kind in ('image','video')),
  object_path text not null unique,
  byte_size integer not null check (byte_size between 1 and 26214400),
  width integer not null check (width between 1 and 1600),
  height integer not null check (height between 1 and 1600),
  position integer not null default 0 check (position between 0 and 9),
  created_at timestamptz not null default now(),
  check ((kind = 'image' and object_path = id::text || '.webp')
    or (kind = 'video' and object_path = id::text || '.mp4'))
);
create index feed_post_media_post on public.feed_post_media(post_id, position);
create index feed_post_media_loose on public.feed_post_media(created_at) where post_id is null;
alter table public.feed_post_media enable row level security;
revoke all on public.feed_post_media from public, anon, authenticated;
grant all on public.feed_post_media to service_role;

-- Files whose rows are gone (deleted post, deleted account) wait here until
-- the cleanup job removes them from Storage.
create table public.feed_media_trash (
  object_path text primary key,
  queued_at timestamptz not null default now()
);
alter table public.feed_media_trash enable row level security;
revoke all on public.feed_media_trash from public, anon, authenticated;
grant all on public.feed_media_trash to service_role;

create function private.feed_media_trash() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.feed_media_trash(object_path) values (old.object_path) on conflict do nothing;
  return old;
end $$;
revoke all on function private.feed_media_trash() from public, anon, authenticated;
create trigger feed_media_trash after delete on public.feed_post_media
  for each row execute function private.feed_media_trash();

create table public.feed_post_likes (
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index feed_post_likes_user on public.feed_post_likes(user_id);
alter table public.feed_post_likes enable row level security;
revoke all on public.feed_post_likes from public, anon, authenticated;
grant all on public.feed_post_likes to service_role;

create table public.feed_post_reports (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  -- 'u:<user id>' for signed-in people, a server-side hash for guests.
  reporter_key text not null check (length(reporter_key) between 8 and 128),
  reason text not null check (reason in ('spam','abuse','stolen','fraud','other')),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (post_id, reporter_key)
);
create index feed_post_reports_open on public.feed_post_reports(post_id) where resolved_at is null;
alter table public.feed_post_reports enable row level security;
revoke all on public.feed_post_reports from public, anon, authenticated;
grant all on public.feed_post_reports to service_role;

create table public.analytics_post_events (
  day date not null default (now() at time zone 'Asia/Jerusalem')::date,
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  event text not null check (event in ('feed_shown','opened')),
  count bigint not null check (count > 0),
  primary key (day, post_id, event)
);
create index analytics_post_events_post on public.analytics_post_events(post_id);
alter table public.analytics_post_events enable row level security;
revoke all on public.analytics_post_events from public, anon, authenticated;
grant all on public.analytics_post_events to service_role;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- The page that may write now: the caller's own, or the one an administrator
-- acts for. Only a published page that is not blocked.
create function private.feed_writer_profile() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p
    join public.profile_publications v on v.profile_id = p.id
    where p.owner_id = private.editor_owner()
      and v.published_slug is not null and not v.moderation_blocked;
$$;
revoke all on function private.feed_writer_profile() from public, anon, authenticated;

-- Is the page behind a post visible to everyone right now?
create function private.feed_profile_visible(target_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profile_publications v
    where v.profile_id = target_profile and v.published_slug is not null and not v.moderation_blocked);
$$;
revoke all on function private.feed_profile_visible(uuid) from public, anon, authenticated;

create function private.feed_israel_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Jerusalem')::date;
$$;
revoke all on function private.feed_israel_today() from public, anon, authenticated;

-- Can the caller see this post's like count (owner or administrator)?
create function private.feed_sees_counts(target_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (private.is_admin()
    or exists(select 1 from public.profiles p where p.id = target_profile and p.owner_id = auth.uid()));
$$;
revoke all on function private.feed_sees_counts(uuid) from public, anon, authenticated;

create function private.feed_media_json(target_post uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'width', m.width, 'height', m.height)
    order by m.position), '[]'::jsonb)
  from public.feed_post_media m where m.post_id = target_post;
$$;
revoke all on function private.feed_media_json(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Writing
-- ---------------------------------------------------------------------------
create function public.create_feed_post(post_kind text, post_lang text, post_body text,
  media_ids uuid[], until_date date, price_agorot integer, request_nonce uuid)
returns text language plpgsql security definer set search_path = '' set lock_timeout = '2s' as $$
declare
  target uuid := private.feed_writer_profile();
  acting_admin boolean := private.is_admin();
  clean_body text := btrim(coalesce(post_body, ''), E' \t\n\r');
  existing text;
  media_count integer := coalesce(cardinality(media_ids), 0);
  code text;
  new_id uuid;
  category text;
  page_name text;
  page_slug text;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if target is null then raise exception 'Visible page required' using errcode = '42501'; end if;
  if request_nonce is null then raise exception 'Invalid post' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('feed:' || target::text, 0));
  select f.short_id into existing from public.feed_posts f where f.profile_id = target and f.nonce = request_nonce;
  if existing is not null then return existing; end if;

  if post_kind is null or post_kind not in ('work','offer','news')
    or post_lang is null or post_lang not in ('ru','he')
    or char_length(clean_body) > 2000
    or (post_kind <> 'work' and char_length(clean_body) < 10)
    or (post_kind = 'work' and media_count not between 1 and 10)
    or (post_kind <> 'work' and media_count > 4)
    or (media_ids is not null and array_ndims(media_ids) > 1)
    or (media_count > 0 and (select count(distinct x) from unnest(media_ids) x where x is not null) <> media_count)
    or ((post_kind = 'offer') <> (until_date is not null))
    or (post_kind <> 'offer' and price_agorot is not null)
    or (price_agorot is not null and price_agorot not between 0 and 99999999)
    or (until_date is not null and until_date not between private.feed_israel_today() and private.feed_israel_today() + 60)
  then
    raise exception 'Invalid post' using errcode = '22023';
  end if;
  if not acting_admin and private.qa_has_link(clean_body) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  if not acting_admin and (
    (select count(*) from public.feed_posts where profile_id = target and published_at > now() - interval '1 day') >= 3
    or (select count(*) from public.feed_posts where profile_id = target and published_at > now() - interval '7 days') >= 10) then
    raise exception 'Too many posts' using errcode = '54000';
  end if;
  if char_length(clean_body) > 0 and exists(select 1 from public.feed_posts
      where profile_id = target and status <> 'deleted' and published_at > now() - interval '30 days'
        and lower(body) = lower(clean_body)) then
    raise exception 'Duplicate post' using errcode = '23505';
  end if;
  if media_count > 0 and (select count(*) from public.feed_post_media m
      where m.id = any(media_ids) and m.profile_id = target and m.post_id is null and m.kind = 'image') <> media_count then
    raise exception 'Unknown photos' using errcode = '22023';
  end if;

  select p.category_code, left(coalesce(nullif(btrim(p.display_name), ''), p.slug), 80), p.slug
    into category, page_name, page_slug from public.profiles p where p.id = target;
  loop
    code := substr(md5(gen_random_uuid()::text), 1, 8);
    exit when not exists(select 1 from public.feed_posts where short_id = code);
  end loop;
  insert into public.feed_posts(short_id, profile_id, author_id, kind, lang, body, category_code,
      offer_until, offer_price_agorot, nonce)
    values (code, target, auth.uid(), post_kind, post_lang, clean_body, category,
      until_date, price_agorot, request_nonce)
    returning id into new_id;
  if media_count > 0 then
    update public.feed_post_media m set post_id = new_id, position = x.ord - 1
      from unnest(media_ids) with ordinality as x(id, ord) where m.id = x.id;
  end if;
  if not acting_admin then
    perform private.queue_owner_alert('post_published', jsonb_build_object(
      'name', page_name, 'slug', page_slug, 'code', code, 'kind', post_kind, 'lang', post_lang,
      'body', left(clean_body, 300), 'photos', media_count));
  end if;
  return code;
end $$;
revoke all on function public.create_feed_post(text, text, text, uuid[], date, integer, uuid) from public, anon;
grant execute on function public.create_feed_post(text, text, text, uuid[], date, integer, uuid) to authenticated;

-- Text, end date and price can change; the kind and photos stay.
create function public.update_feed_post(target_post uuid, post_body text, until_date date, price_agorot integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  f public.feed_posts;
  clean_body text := btrim(coalesce(post_body, ''), E' \t\n\r');
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into f from public.feed_posts where id = target_post and status <> 'deleted' for update;
  if not found or not exists(select 1 from public.profiles p where p.id = f.profile_id and p.owner_id = private.editor_owner()) then
    raise exception 'Post not found' using errcode = 'P0002';
  end if;
  if char_length(clean_body) > 2000 or (f.kind <> 'work' and char_length(clean_body) < 10)
    or ((f.kind = 'offer') <> (until_date is not null))
    or (f.kind <> 'offer' and price_agorot is not null)
    or (price_agorot is not null and price_agorot not between 0 and 99999999)
    or (until_date is not null and until_date is distinct from f.offer_until
        and until_date not between private.feed_israel_today() and private.feed_israel_today() + 60) then
    raise exception 'Invalid post' using errcode = '22023';
  end if;
  if not private.is_admin() and private.qa_has_link(clean_body) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  if clean_body = f.body and until_date is not distinct from f.offer_until
    and price_agorot is not distinct from f.offer_price_agorot then return; end if;
  update public.feed_posts set body = clean_body, offer_until = until_date,
    offer_price_agorot = price_agorot, edited_at = now() where id = f.id;
end $$;
revoke all on function public.update_feed_post(uuid, text, date, integer) from public, anon;
grant execute on function public.update_feed_post(uuid, text, date, integer) to authenticated;

-- The owner (or an administrator) deletes a post. Its files are released for
-- cleanup at once; the row stays a while for moderation history.
create function public.delete_feed_post(target_post uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.feed_posts;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into f from public.feed_posts where id = target_post for update;
  if not found or (not private.is_admin()
      and not exists(select 1 from public.profiles p where p.id = f.profile_id and p.owner_id = private.editor_owner())) then
    raise exception 'Post not found' using errcode = 'P0002';
  end if;
  if f.status = 'deleted' then return; end if;
  update public.feed_posts set status = 'deleted', deleted_at = now() where id = f.id;
  update public.feed_post_media set post_id = null where post_id = f.id;
  delete from public.feed_post_likes where post_id = f.id;
end $$;
revoke all on function public.delete_feed_post(uuid) from public, anon;
grant execute on function public.delete_feed_post(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------
-- One row shape for every public list. like_count is null unless the caller
-- owns the page or is an administrator; liked tells whether the caller liked.
create function private.feed_rows(only_post uuid, only_profile uuid, place text, kind_filter text,
  local_only boolean, include_ended boolean, before_at timestamptz, before_id uuid, max_rows integer)
returns table(id uuid, short_id text, kind text, lang text, body text, offer_until date,
  offer_price_agorot integer, published_at timestamptz, edited_at timestamptz, profile_slug text,
  display_name text, avatar_asset_id uuid, theme_color text, category_code text,
  liked boolean, like_count integer, media jsonb)
language sql stable security definer set search_path = '' as $$
  select f.id, f.short_id, f.kind, f.lang, f.body, f.offer_until, f.offer_price_agorot,
    f.published_at, f.edited_at, pp.slug, pp.display_name, pp.avatar_asset_id, pp.theme_color,
    f.category_code,
    auth.uid() is not null and exists(select 1 from public.feed_post_likes l where l.post_id = f.id and l.user_id = auth.uid()),
    case when private.feed_sees_counts(f.profile_id) then f.like_count end,
    private.feed_media_json(f.id)
  from public.feed_posts f
    join public.profile_publications v on v.profile_id = f.profile_id
      and v.published_slug is not null and not v.moderation_blocked
    join public.published_profiles pp on pp.slug = v.published_slug
  where f.status = 'published'
    and (only_post is null or f.id = only_post)
    and (only_profile is null or f.profile_id = only_profile)
    and (include_ended or f.offer_until is null or f.offer_until >= private.feed_israel_today())
    and (kind_filter is null or f.kind = kind_filter)
    and (place is null or local_only is null or private.profile_serves_place(pp, place) = local_only)
    and (before_at is null or (f.published_at, f.id) < (before_at, before_id))
  order by f.published_at desc, f.id desc
  limit least(greatest(coalesce(max_rows, 10), 1), 30);
$$;
revoke all on function private.feed_rows(uuid, uuid, text, text, boolean, boolean, timestamptz, uuid, integer) from public, anon, authenticated;

-- The common feed. place = city code or 'zone-<code>' ('' = whole country);
-- local_only = true for masters serving that place, false for the others.
create function public.feed_page(place text, kind_filter text, local_only boolean,
  before_at timestamptz default null, before_id uuid default null, page_size integer default 10)
returns table(id uuid, short_id text, kind text, lang text, body text, offer_until date,
  offer_price_agorot integer, published_at timestamptz, edited_at timestamptz, profile_slug text,
  display_name text, avatar_asset_id uuid, theme_color text, category_code text,
  liked boolean, like_count integer, media jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (place is not null and (length(place) > 70 or place !~ '^[a-z0-9-]*$'))
    or (kind_filter is not null and kind_filter not in ('work','offer','news'))
    or ((before_at is null) <> (before_id is null)) then
    raise exception 'Invalid feed request' using errcode = '22023';
  end if;
  return query select * from private.feed_rows(null, null, coalesce(place, ''), kind_filter,
    case when coalesce(place, '') = '' then null else local_only end, false, before_at, before_id, page_size);
end $$;
revoke all on function public.feed_page(text, text, boolean, timestamptz, uuid, integer) from public;
grant execute on function public.feed_page(text, text, boolean, timestamptz, uuid, integer) to anon, authenticated;

-- A page's posts, newest first, finished offers included (shown folded).
create function public.feed_profile_posts(target_slug text,
  before_at timestamptz default null, before_id uuid default null, page_size integer default 10)
returns table(id uuid, short_id text, kind text, lang text, body text, offer_until date,
  offer_price_agorot integer, published_at timestamptz, edited_at timestamptz, profile_slug text,
  display_name text, avatar_asset_id uuid, theme_color text, category_code text,
  liked boolean, like_count integer, media jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare target uuid := private.published_profile_id(target_slug);
begin
  if (before_at is null) <> (before_id is null) then
    raise exception 'Invalid feed request' using errcode = '22023';
  end if;
  if target is null then return; end if;
  return query select * from private.feed_rows(null, target, null, null, null, true, before_at, before_id, page_size);
end $$;
revoke all on function public.feed_profile_posts(text, timestamptz, uuid, integer) from public;
grant execute on function public.feed_profile_posts(text, timestamptz, uuid, integer) to anon, authenticated;

-- One visible post by its page and code.
create function public.feed_post(target_slug text, post_code text)
returns table(id uuid, short_id text, kind text, lang text, body text, offer_until date,
  offer_price_agorot integer, published_at timestamptz, edited_at timestamptz, profile_slug text,
  display_name text, avatar_asset_id uuid, theme_color text, category_code text,
  liked boolean, like_count integer, media jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare target uuid := private.published_profile_id(target_slug); post uuid;
begin
  if post_code is null or post_code !~ '^[a-z0-9]{8}$' or target is null then return; end if;
  select f.id into post from public.feed_posts f where f.short_id = post_code and f.profile_id = target;
  if post is null then return; end if;
  return query select * from private.feed_rows(post, target, null, null, null, true, null, null, 1);
end $$;
revoke all on function public.feed_post(text, text) from public;
grant execute on function public.feed_post(text, text) to anon, authenticated;

-- The owner's own posts (hidden ones too) with real counts, for the cabinet.
create function public.own_feed_posts(page_size integer default 20)
returns table(id uuid, short_id text, kind text, lang text, body text, offer_until date,
  offer_price_agorot integer, published_at timestamptz, edited_at timestamptz, status text,
  hidden_reason text, like_count integer, shown bigint, opened bigint, media jsonb)
language sql stable security definer set search_path = '' as $$
  select f.id, f.short_id, f.kind, f.lang, f.body, f.offer_until, f.offer_price_agorot,
    f.published_at, f.edited_at, f.status, f.hidden_reason, f.like_count,
    coalesce((select sum(e.count) from public.analytics_post_events e where e.post_id = f.id and e.event = 'feed_shown'), 0)::bigint,
    coalesce((select sum(e.count) from public.analytics_post_events e where e.post_id = f.id and e.event = 'opened'), 0)::bigint,
    private.feed_media_json(f.id)
  from public.feed_posts f join public.profiles p on p.id = f.profile_id
  where p.owner_id = private.editor_owner() and f.status <> 'deleted'
  order by f.published_at desc, f.id desc
  limit least(greatest(coalesce(page_size, 20), 1), 50);
$$;
revoke all on function public.own_feed_posts(integer) from public, anon;
grant execute on function public.own_feed_posts(integer) to authenticated;

-- Can the caller read this file? Visible posts for everyone; the owner (or an
-- administrator) also sees files of hidden posts and files still waiting.
create function public.feed_media_access(target_media uuid)
returns table(object_path text, kind text, public_file boolean)
language sql stable security definer set search_path = '' as $$
  select m.object_path, m.kind,
    coalesce(f.status = 'published' and private.feed_profile_visible(f.profile_id), false)
  from public.feed_post_media m left join public.feed_posts f on f.id = m.post_id
  where m.id = target_media and (
    (f.status = 'published' and private.feed_profile_visible(f.profile_id))
    or (auth.uid() is not null and (private.is_admin()
      or exists(select 1 from public.profiles p where p.id = m.profile_id and p.owner_id = auth.uid()))));
$$;
revoke all on function public.feed_media_access(uuid) from public;
grant execute on function public.feed_media_access(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Likes and reports
-- ---------------------------------------------------------------------------
create function public.toggle_feed_like(target_post uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f public.feed_posts; removed integer;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into f from public.feed_posts where id = target_post and status = 'published' for update;
  if not found or not private.feed_profile_visible(f.profile_id) then
    raise exception 'Post not found' using errcode = 'P0002';
  end if;
  if exists(select 1 from public.profiles p where p.id = f.profile_id and p.owner_id = auth.uid()) then
    raise exception 'Own post' using errcode = '42501';
  end if;
  delete from public.feed_post_likes where post_id = f.id and user_id = auth.uid();
  get diagnostics removed = row_count;
  if removed > 0 then
    update public.feed_posts set like_count = greatest(like_count - 1, 0) where id = f.id;
    return false;
  end if;
  if (select count(*) from public.feed_post_likes where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 120 then
    raise exception 'Too many likes' using errcode = '54000';
  end if;
  insert into public.feed_post_likes(post_id, user_id) values (f.id, auth.uid());
  update public.feed_posts set like_count = like_count + 1 where id = f.id;
  return true;
end $$;
revoke all on function public.toggle_feed_like(uuid) from public, anon;
grant execute on function public.toggle_feed_like(uuid) to authenticated;

create function private.feed_report(target_post uuid, report_reason text, report_note text, key text, reporter uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.feed_posts; inserted integer; page_name text; page_slug text;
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
  if (select count(*) from public.feed_post_reports where post_id = f.id and resolved_at is null) >= 3 then
    update public.feed_posts set status = 'hidden', hidden_reason = 'auto:reports', hidden_at = now(), hidden_by = null
      where id = f.id;
    perform private.queue_owner_alert('post_reported', jsonb_build_object(
      'name', page_name, 'slug', page_slug, 'code', f.short_id, 'reason', report_reason,
      'body', left(f.body, 200), 'hidden', true));
  elsif f.report_count = 0 then
    perform private.queue_owner_alert('post_reported', jsonb_build_object(
      'name', page_name, 'slug', page_slug, 'code', f.short_id, 'reason', report_reason,
      'body', left(f.body, 200), 'hidden', false));
  end if;
end $$;
revoke all on function private.feed_report(uuid, text, text, text, uuid) from public, anon, authenticated;

create function public.report_feed_post(target_post uuid, report_reason text, report_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  perform private.feed_report(target_post, report_reason, report_note, 'u:' || auth.uid()::text, auth.uid());
end $$;
revoke all on function public.report_feed_post(uuid, text, text) from public, anon;
grant execute on function public.report_feed_post(uuid, text, text) to authenticated;

-- Guests report through the site, which passes a hash of their address.
create function public.report_feed_post_guest(target_post uuid, report_reason text, report_note text, guest_key text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if guest_key is null or guest_key !~ '^g:[0-9a-f]{32,64}$' then
    raise exception 'Invalid report' using errcode = '22023';
  end if;
  perform private.feed_report(target_post, report_reason, report_note, guest_key, null);
end $$;
revoke all on function public.report_feed_post_guest(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.report_feed_post_guest(uuid, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Moderation
-- ---------------------------------------------------------------------------
create function public.admin_feed_posts(filter text default 'all', page_number integer default 1)
returns table(id uuid, short_id text, kind text, lang text, body text, status text, hidden_reason text,
  report_count integer, open_reports bigint, last_reason text, like_count integer,
  published_at timestamptz, profile_slug text, display_name text, owner_id uuid, media jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  if filter is null or filter not in ('all','reported','hidden','deleted')
    or page_number is null or page_number not between 1 and 1000 then
    raise exception 'Invalid request' using errcode = '22023';
  end if;
  return query select f.id, f.short_id, f.kind, f.lang, f.body, f.status, f.hidden_reason,
    f.report_count,
    (select count(*) from public.feed_post_reports r where r.post_id = f.id and r.resolved_at is null),
    (select r.reason from public.feed_post_reports r where r.post_id = f.id order by r.id desc limit 1),
    f.like_count, f.published_at, p.slug, p.display_name, p.owner_id, private.feed_media_json(f.id)
  from public.feed_posts f join public.profiles p on p.id = f.profile_id
  where case filter
      when 'all' then f.status <> 'deleted'
      when 'reported' then f.status <> 'deleted' and exists(select 1 from public.feed_post_reports r
        where r.post_id = f.id and r.resolved_at is null)
      when 'hidden' then f.status = 'hidden'
      else f.status = 'deleted' end
  order by f.published_at desc, f.id desc
  limit 51 offset ((page_number - 1) * 50);
end $$;
revoke all on function public.admin_feed_posts(text, integer) from public, anon;
grant execute on function public.admin_feed_posts(text, integer) to authenticated;

-- Hiding tells the master why, in the "Команда Mesto" conversation.
create function public.admin_hide_feed_post(target_post uuid, reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.feed_posts; owner_locale text; clean text := btrim(coalesce(reason, ''));
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  if char_length(clean) not between 3 and 300 then raise exception 'Invalid reason' using errcode = '22023'; end if;
  select * into f from public.feed_posts where id = target_post and status <> 'deleted' for update;
  if not found then raise exception 'Post not found' using errcode = 'P0002'; end if;
  update public.feed_posts set status = 'hidden', hidden_reason = clean, hidden_by = auth.uid(), hidden_at = now()
    where id = f.id;
  update public.feed_post_reports set resolved_at = now() where post_id = f.id and resolved_at is null;
  select case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end into owner_locale
    from public.profiles p join auth.users u on u.id = p.owner_id where p.id = f.profile_id;
  perform private.team_post(f.profile_id,
    case when owner_locale = 'he'
      then format('הפוסט שלך בפיד הוסתר על ידי המנהלים. הסיבה: %s. אפשר לענות כאן אם יש שאלות.', clean)
      else format('Ваш пост в ленте скрыт администрацией. Причина: %s. Если есть вопросы, ответьте здесь.', clean)
    end,
    jsonb_build_object('kind', 'post_hidden', 'code', f.short_id));
end $$;
revoke all on function public.admin_hide_feed_post(uuid, text) from public, anon;
grant execute on function public.admin_hide_feed_post(uuid, text) to authenticated;

create function public.admin_restore_feed_post(target_post uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  update public.feed_posts set status = 'published', hidden_reason = null, hidden_by = null, hidden_at = null
    where id = target_post and status = 'hidden';
  if not found then raise exception 'Post not found' using errcode = 'P0002'; end if;
  update public.feed_post_reports set resolved_at = now() where post_id = target_post and resolved_at is null;
end $$;
revoke all on function public.admin_restore_feed_post(uuid) from public, anon;
grant execute on function public.admin_restore_feed_post(uuid) to authenticated;

-- Reports were checked and the post stays.
create function public.admin_dismiss_feed_reports(target_post uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  update public.feed_post_reports set resolved_at = now() where post_id = target_post and resolved_at is null;
end $$;
revoke all on function public.admin_dismiss_feed_reports(uuid) from public, anon;
grant execute on function public.admin_dismiss_feed_reports(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Counters (called by the site's analytics endpoint)
-- ---------------------------------------------------------------------------
create function public.record_post_events(post_codes text[], action text)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
begin
  if action is null or action not in ('feed_shown','opened')
    or post_codes is null or cardinality(post_codes) not between 1 and 30 then
    raise exception 'Invalid analytics event' using errcode = '22023';
  end if;
  insert into public.analytics_post_events(post_id, event, count)
    select f.id, action, 1 from public.feed_posts f
      where f.short_id in (select distinct c from unnest(post_codes) c) and f.status = 'published'
    on conflict (day, post_id, event) do update set count = public.analytics_post_events.count + 1;
end $$;
revoke all on function public.record_post_events(text[], text) from public, anon, authenticated;
grant execute on function public.record_post_events(text[], text) to service_role;

-- ---------------------------------------------------------------------------
-- Cleanup (called by the site's internal job)
-- ---------------------------------------------------------------------------
-- Drops files that never got a post (after a day) and rows of posts deleted
-- 30+ days ago, then hands out up to 200 Storage paths to remove.
create function public.claim_feed_media_trash()
returns setof text language plpgsql security definer set search_path = '' as $$
begin
  delete from public.feed_post_media where post_id is null and created_at < now() - interval '1 day';
  delete from public.feed_posts where status = 'deleted' and deleted_at < now() - interval '30 days';
  return query with taken as (
    select t.object_path from public.feed_media_trash t order by t.queued_at limit 200 for update skip locked)
  delete from public.feed_media_trash t using taken where t.object_path = taken.object_path
  returning t.object_path;
end $$;
revoke all on function public.claim_feed_media_trash() from public, anon, authenticated;
grant execute on function public.claim_feed_media_trash() to service_role;

create function public.requeue_feed_media_trash(paths text[])
returns void language sql security definer set search_path = '' as $$
  insert into public.feed_media_trash(object_path) select unnest(paths) on conflict do nothing;
$$;
revoke all on function public.requeue_feed_media_trash(text[]) from public, anon, authenticated;
grant execute on function public.requeue_feed_media_trash(text[]) to service_role;

-- ---------------------------------------------------------------------------
-- Storage and owner alerts
-- ---------------------------------------------------------------------------
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('post-media', 'post-media', false, 26214400, array['image/webp','video/mp4'])
  on conflict (id) do nothing;

alter table public.owner_alerts drop constraint owner_alerts_kind_check;
alter table public.owner_alerts add constraint owner_alerts_kind_check
  check (kind in ('registration','profile_published','chat_started','question_submitted',
    'answer_submitted','team_message','post_published','post_reported'));
