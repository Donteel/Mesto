-- Site banners: the owner's own news, notices and requests for support.
-- A banner can stand beside the page on wide screens (show_sides) and as a
-- post of «Команда Mesto» in the feed (show_feed). Only a full administrator
-- manages banners; visitors get the live ones through active_banners().

create table public.site_banners (
  id uuid primary key default gen_random_uuid(),
  -- Short public code: the "closed" cookie and the counters use it.
  code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)
    check (code ~ '^[a-f0-9]{8}$'),
  title_ru text not null check (length(btrim(title_ru)) between 1 and 60),
  title_he text not null check (length(btrim(title_he)) between 1 and 60),
  body_ru text not null check (length(btrim(body_ru)) between 1 and 200),
  body_he text not null check (length(btrim(body_he)) between 1 and 200),
  -- '' for no button, a page of this site ('/news') or an https address.
  url text not null default '' check (
    length(url) <= 500 and (url = '' or url ~ '^/([^/\\[:space:]][^\\[:space:]]*)?$' or url ~ '^https://[^/\\[:space:]][^\\[:space:]]*$')),
  button_ru text not null default '' check (length(button_ru) <= 24),
  button_he text not null default '' check (length(button_he) <= 24),
  icon text not null default 'news' check (icon in ('news', 'heart', 'info')),
  show_sides boolean not null default true,
  show_feed boolean not null default true,
  active boolean not null default true,
  -- Calendar days in Israel, both included; empty means no limit.
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now(),
  constraint site_banners_place_check check (show_sides or show_feed),
  constraint site_banners_dates_check check (starts_on is null or ends_on is null or ends_on >= starts_on),
  constraint site_banners_button_check check (
    (url = '') = (btrim(button_ru) = '') and (url = '') = (btrim(button_he) = ''))
);
create index site_banners_order on public.site_banners(created_at desc, id);

alter table public.site_banners enable row level security;
revoke all on public.site_banners from public, anon, authenticated;
grant select, insert, update, delete on public.site_banners to authenticated;
grant all on public.site_banners to service_role;
create policy "Administrators manage banners" on public.site_banners
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Banners to show today (Israel time), newest first.
create function public.active_banners()
returns table(code text, title_ru text, title_he text, body_ru text, body_he text,
  url text, button_ru text, button_he text, icon text,
  show_sides boolean, show_feed boolean, shown_since timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.code, b.title_ru, b.title_he, b.body_ru, b.body_he, b.url, b.button_ru, b.button_he,
    b.icon, b.show_sides, b.show_feed,
    greatest(b.created_at, (b.starts_on::timestamp at time zone 'Asia/Jerusalem'))
  from public.site_banners b
  where b.active
    and (b.starts_on is null or b.starts_on <= (now() at time zone 'Asia/Jerusalem')::date)
    and (b.ends_on is null or b.ends_on >= (now() at time zone 'Asia/Jerusalem')::date)
  order by b.created_at desc, b.id
  limit 20;
$$;
revoke all on function public.active_banners() from public;
grant execute on function public.active_banners() to anon, authenticated, service_role;

-- Counters without anything about the visitor, like the other analytics.
create table public.analytics_banner_events (
  day date not null default ((now() at time zone 'Asia/Jerusalem')::date),
  banner_id uuid not null references public.site_banners(id) on delete cascade,
  event text not null check (event in ('shown', 'clicked', 'closed')),
  count bigint not null default 0 check (count >= 0),
  primary key (day, banner_id, event)
);
create index analytics_banner_events_banner on public.analytics_banner_events(banner_id);
alter table public.analytics_banner_events enable row level security;
revoke all on public.analytics_banner_events from public, anon, authenticated;
grant all on public.analytics_banner_events to service_role;

create function public.record_banner_event(banner_code text, action text)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
begin
  if action is null or action not in ('shown', 'clicked', 'closed')
    or banner_code is null or banner_code !~ '^[a-f0-9]{8}$' then
    raise exception 'Invalid analytics event' using errcode = '22023';
  end if;
  insert into public.analytics_banner_events(banner_id, event, count)
    select b.id, action, 1 from public.site_banners b where b.code = banner_code and b.active
    on conflict (day, banner_id, event)
      do update set count = public.analytics_banner_events.count + 1;
end $$;
revoke all on function public.record_banner_event(text, text) from public, anon, authenticated;
grant execute on function public.record_banner_event(text, text) to service_role;

create function public.admin_banner_stats()
returns table(banner_id uuid, shown bigint, clicked bigint, closed bigint)
language sql stable security definer set search_path = '' as $$
  select e.banner_id,
    coalesce(sum(e.count) filter (where e.event = 'shown'), 0)::bigint,
    coalesce(sum(e.count) filter (where e.event = 'clicked'), 0)::bigint,
    coalesce(sum(e.count) filter (where e.event = 'closed'), 0)::bigint
  from public.analytics_banner_events e
  where private.is_admin()
  group by e.banner_id;
$$;
revoke all on function public.admin_banner_stats() from public, anon, authenticated;
grant execute on function public.admin_banner_stats() to authenticated;
