-- «Команда Mesto» in the site chat and an honest weekly report for masters.
--
-- 1. A system account (no email, no password, marked deleted so it can never
--    sign in and never appears in admin lists) is the "client" side of one
--    team conversation per master page. Administrators read those
--    conversations and answer as the team.
-- 2. Right after a page is published for the first time the master gets a
--    welcome message there (no email: they are on the site at that moment).
-- 3. Per-page counters that did not exist yet: appearances of the card in the
--    catalog, WhatsApp and phone clicks. Category searches are kept per city
--    so a master can see demand in their own category and areas.
-- 4. Once a week (Sunday 09:00, Israel) masters whose week had real activity
--    (at least 3 page views or at least one WhatsApp/phone click) get the
--    report in the team chat and by email. Weak weeks are not sent at all.
--    Nothing is sent unless the app sets WEEKLY_REPORTS_ENABLED=true.
-- All numbers are counted, never estimated. No visitor identifiers are stored.

-- ---------------------------------------------------------------------------
-- System team account
-- ---------------------------------------------------------------------------
create function private.team_user_id() returns uuid
language sql immutable set search_path = '' as $$
  select '00000000-0000-4000-a000-00000000e570'::uuid;
$$;
revoke all on function private.team_user_id() from public, anon, authenticated;

-- Sign-up side effects (analytics, owner alert) skip the system account.
create or replace function private.analytics_auth_transition() returns trigger language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
declare language text;
begin
  if new.id = private.team_user_id() then return new; end if;
  language := case when new.raw_user_meta_data->>'locale'='he' then 'he' else 'ru' end;
  if tg_op='INSERT' then
    perform private.increment_analytics('registration_completed',language);
    if new.email_confirmed_at is not null then perform private.increment_analytics('email_confirmed',language); end if;
  elsif old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform private.increment_analytics('email_confirmed',language);
  end if;
  return new;
exception when others then
  raise warning 'Analytics auth counter unavailable';
  return new;
end;
$$;

create or replace function private.owner_alert_registration() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.id = private.team_user_id() then return new; end if;
  perform private.queue_owner_alert('registration', jsonb_build_object(
    'email', new.email,
    'locale', case when new.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end));
  return new;
end;
$$;

insert into auth.users (id, raw_user_meta_data, created_at, deleted_at)
  values (private.team_user_id(), '{"locale":"ru"}'::jsonb, now(), now())
  on conflict (id) do nothing;
-- Real Supabase Auth expects these columns as non-null strings/values; the
-- test fixture does not have them, so fill only what exists.
do $$
declare col text; val text;
begin
  for col, val in select * from (values
      ('instance_id', '00000000-0000-0000-0000-000000000000'),
      ('aud', 'authenticated'), ('role', 'authenticated'),
      ('confirmation_token', ''), ('recovery_token', ''),
      ('email_change_token_new', ''), ('email_change', ''),
      ('email_change_token_current', ''), ('phone_change', ''),
      ('phone_change_token', ''), ('reauthentication_token', ''),
      ('banned_until', '2999-01-01 00:00:00+00'), ('updated_at', now()::text),
      ('raw_app_meta_data', '{"provider":"system","providers":[],"mesto_system":"team"}')) v(c, x)
  loop
    if exists (select 1 from information_schema.columns
               where table_schema = 'auth' and table_name = 'users' and column_name = col) then
      execute format('update auth.users set %I = %L where id = %L', col, val, private.team_user_id());
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Team conversations
-- ---------------------------------------------------------------------------
alter table public.chat_threads add column team boolean not null default false;
alter table public.chat_threads add constraint chat_threads_team_customer
  check (team = (customer_id = '00000000-0000-4000-a000-00000000e570'::uuid));
-- Rich content of team messages (welcome, weekly report) rendered by the app.
alter table public.chat_messages add column card jsonb;
-- Which administrator answered as the team (never shown to the master).
alter table public.chat_messages add column sent_by uuid references auth.users(id) on delete set null;
create index chat_threads_team on public.chat_threads(updated_at desc, id) where team;

-- Administrators may read team conversations (not ordinary client chats).
create policy chat_threads_team_admin on public.chat_threads for select to authenticated
  using (team and (select private.is_admin()));
create policy chat_messages_team_admin on public.chat_messages for select to authenticated
  using (exists (select 1 from public.chat_threads t where t.id = thread_id and t.team)
         and (select private.is_admin()));

-- Posts an automated team message to a page's owner. Never emails (the
-- weekly report has its own letter). Returns null when the master blocked
-- the team conversation.
create function private.team_post(target_profile uuid, message_body text, message_card jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare p public.profiles; t public.chat_threads; message_id bigint;
begin
  select * into p from public.profiles where id = target_profile;
  if not found then return null; end if;
  insert into public.chat_threads(profile_id, profile_slug, customer_id, professional_id, customer_name, professional_name, team)
    values (p.id, p.slug, private.team_user_id(), p.owner_id, 'Команда Mesto', left(coalesce(nullif(btrim(p.display_name), ''), p.slug), 80), true)
    on conflict (profile_id, customer_id) do nothing;
  select * into t from public.chat_threads
    where profile_id = p.id and customer_id = private.team_user_id() for update;
  if t.professional_blocked then return null; end if;
  perform set_config('mesto.chat_silent', 'on', true);
  insert into public.chat_messages(thread_id, sender_id, nonce, body, card)
    values (t.id, private.team_user_id(), gen_random_uuid(), left(message_body, 2000), message_card)
    returning id into message_id;
  perform set_config('mesto.chat_silent', 'off', true);
  update public.chat_threads set last_message_id = message_id, updated_at = now(),
    customer_read_id = message_id where id = t.id;
  return message_id;
end $$;
revoke all on function private.team_post(uuid, text, jsonb) from public, anon, authenticated;

-- Automated team posts do not queue the "you have a new message" email.
create or replace function private.queue_chat_email() returns trigger
language plpgsql security definer set search_path='' as $$
declare t public.chat_threads; previous_delivery timestamptz;
begin
  if current_setting('mesto.chat_silent', true) = 'on' then return new; end if;
  select * into t from public.chat_threads where id=new.thread_id;
  if new.sender_id<>t.customer_id then return new; end if;
  select max(coalesce(delivered_at,last_attempt_at+interval '5 minutes')) into previous_delivery
    from public.chat_email_notifications where thread_id=t.id;
  insert into public.chat_email_notifications(thread_id,first_message_id,last_message_id,due_at)
    values(t.id,new.id,new.id,greatest(now()+interval '2 minutes',previous_delivery+interval '30 minutes'))
    on conflict(thread_id) where closed_at is null do update set last_message_id=new.id;
  return new;
end $$;

-- The team conversation is not a "new chat" for the owner's Telegram.
create or replace function private.owner_alert_chat_started() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.team then return new; end if;
  perform private.queue_owner_alert('chat_started', jsonb_build_object(
    'customer', new.customer_name, 'professional', new.professional_name, 'slug', new.profile_slug));
  return new;
end;
$$;

-- A master writing to the team reaches the owner in Telegram at once.
alter table public.owner_alerts drop constraint owner_alerts_kind_check;
alter table public.owner_alerts add constraint owner_alerts_kind_check
  check (kind in ('registration','profile_published','chat_started','question_submitted','answer_submitted','team_message'));

create function private.owner_alert_team_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare t public.chat_threads;
begin
  select * into t from public.chat_threads where id = new.thread_id;
  if not t.team or new.sender_id <> t.professional_id then return new; end if;
  perform private.queue_owner_alert('team_message', jsonb_build_object(
    'thread', t.id, 'name', t.professional_name, 'slug', t.profile_slug, 'body', left(new.body, 300)));
  return new;
exception when others then
  raise warning 'Owner alert unavailable';
  return new;
end;
$$;
revoke all on function private.owner_alert_team_message() from public, anon, authenticated;
create trigger owner_alert_team_message after insert on public.chat_messages
  for each row execute function private.owner_alert_team_message();

-- Administrators answer as the team. The master gets the usual chat email.
create function public.admin_team_reply(target_thread uuid, message_body text, request_nonce uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare t public.chat_threads; old public.chat_messages; message_id bigint;
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  message_body := btrim(message_body, E' \t\n\r');
  if request_nonce is null or message_body is null or char_length(message_body) not between 1 and 2000
    then raise exception 'Invalid message' using errcode = '23514'; end if;
  select * into t from public.chat_threads where id = target_thread and team for update;
  if not found then raise exception 'Conversation unavailable' using errcode = 'P0002'; end if;
  select * into old from public.chat_messages where sender_id = private.team_user_id() and nonce = request_nonce;
  if found then
    if old.thread_id <> target_thread or old.body <> message_body then raise exception 'Request reused' using errcode = '23505'; end if;
    return old.id;
  end if;
  if t.professional_blocked then raise exception 'Conversation blocked' using errcode = '42501'; end if;
  insert into public.chat_messages(thread_id, sender_id, nonce, body, sent_by)
    values (target_thread, private.team_user_id(), request_nonce, message_body, auth.uid())
    returning id into message_id;
  update public.chat_threads set last_message_id = message_id, updated_at = now(),
    customer_read_id = message_id where id = target_thread;
  return message_id;
end $$;
revoke all on function public.admin_team_reply(uuid, text, uuid) from public, anon;
grant execute on function public.admin_team_reply(uuid, text, uuid) to authenticated;

create function public.admin_team_mark_read(target_thread uuid, message_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  update public.chat_threads set customer_read_id = greatest(customer_read_id, message_id)
    where id = target_thread and team
      and exists (select 1 from public.chat_messages m where m.id = message_id and m.thread_id = target_thread);
end $$;
revoke all on function public.admin_team_mark_read(uuid, bigint) from public, anon;
grant execute on function public.admin_team_mark_read(uuid, bigint) to authenticated;

-- Team conversations for the admin inbox, newest first, with unread counts.
create function public.admin_team_threads(page_number integer default 1)
returns table(id uuid, profile_slug text, master_name text, last_body text, updated_at timestamptz, unread_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  if page_number is null or page_number not between 1 and 1000 then raise exception 'Invalid page' using errcode = '23514'; end if;
  return query select t.id, t.profile_slug, t.professional_name,
    (select left(m.body, 120) from public.chat_messages m where m.thread_id = t.id order by m.id desc limit 1),
    t.updated_at,
    (select count(*) from public.chat_messages m where m.thread_id = t.id
      and m.sender_id = t.professional_id and m.id > t.customer_read_id)
    from public.chat_threads t where t.team
    order by (select count(*) > 0 from public.chat_messages m where m.thread_id = t.id
      and m.sender_id = t.professional_id and m.id > t.customer_read_id) desc,
      t.updated_at desc, t.id
    limit 51 offset ((page_number - 1) * 50);
end $$;
revoke all on function public.admin_team_threads(integer) from public, anon;
grant execute on function public.admin_team_threads(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Welcome message after the first publication
-- ---------------------------------------------------------------------------
create function private.team_welcome() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner_locale text; page_name text;
begin
  select case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end
    into owner_locale from auth.users u where u.id = new.owner_id;
  page_name := left(coalesce(nullif(btrim(new.display_name), ''), new.slug), 80);
  perform private.team_post(new.id,
    case when owner_locale = 'he'
      then format('שלום! כאן צוות Mesto. ראינו את הדף שלך «%s», הוא כבר בקטלוג. צריכים עזרה במילוי הדף? פשוט ענו כאן ונעזור.', page_name)
      else format('Здравствуйте! Это Команда Mesto. Мы видим вашу страницу «%s», она уже в каталоге. Нужна помощь с заполнением? Просто ответьте здесь, мы поможем.', page_name)
    end,
    jsonb_build_object('kind', 'welcome', 'name', page_name, 'slug', new.slug));
  return new;
exception when others then
  -- Never fail a publication because of the greeting.
  raise warning 'Team welcome unavailable';
  return new;
end;
$$;
revoke all on function private.team_welcome() from public, anon, authenticated;
create trigger team_welcome after update of first_published_at on public.profiles
  for each row when (old.first_published_at is null and new.first_published_at is not null)
  execute function private.team_welcome();

-- ---------------------------------------------------------------------------
-- Per-page counters
-- ---------------------------------------------------------------------------
create table public.analytics_profile_events (
  day date not null default (now() at time zone 'Asia/Jerusalem')::date,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  event text not null check (event in ('catalog_shown','whatsapp_clicked','phone_clicked')),
  count bigint not null check (count > 0),
  primary key (day, profile_id, event)
);
create index analytics_profile_events_profile on public.analytics_profile_events(profile_id, day);
alter table public.analytics_profile_events enable row level security;
revoke all on public.analytics_profile_events from public, anon, authenticated;
grant select on public.analytics_profile_events to authenticated;
grant all on public.analytics_profile_events to service_role;
create policy analytics_profile_events_admin_read on public.analytics_profile_events
  for select to authenticated using ((select private.is_admin()));

-- Catalog searches with a category, per chosen city/zone ('' = any place).
create table public.analytics_category_searches (
  day date not null default (now() at time zone 'Asia/Jerusalem')::date,
  category_code text not null references public.categories(code) on update cascade on delete cascade,
  city text not null default '' check (length(city) <= 70),
  count bigint not null check (count > 0),
  primary key (day, category_code, city)
);
alter table public.analytics_category_searches enable row level security;
revoke all on public.analytics_category_searches from public, anon, authenticated;
grant select on public.analytics_category_searches to authenticated;
grant all on public.analytics_category_searches to service_role;
create policy analytics_category_searches_admin_read on public.analytics_category_searches
  for select to authenticated using ((select private.is_admin()));

create function private.published_profile_id(target_slug text) returns uuid
language sql stable security definer set search_path = '' as $$
  select pr.id from public.published_profiles pp
    join public.profiles pr on pr.slug = pp.slug
    where pp.slug = target_slug;
$$;
revoke all on function private.published_profile_id(text) from public, anon, authenticated;

create function private.increment_profile_event(target_profile uuid, action text, amount bigint default 1)
returns void language sql security definer set search_path = '' set lock_timeout = '250ms' as $$
  insert into public.analytics_profile_events(profile_id, event, count) values (target_profile, action, amount)
    on conflict (day, profile_id, event) do update set count = public.analytics_profile_events.count + excluded.count;
$$;
revoke all on function private.increment_profile_event(uuid, text, bigint) from public, anon, authenticated;

-- WhatsApp/phone click on a page: site total as before, plus the page's own.
create function public.record_profile_contact(target_slug text, action text, language text)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
declare target uuid;
begin
  if action is null or action not in ('whatsapp_clicked','phone_clicked') then
    raise exception 'Invalid analytics action' using errcode = '22023';
  end if;
  if language is null or language not in ('ru','he') then
    raise exception 'Invalid analytics language' using errcode = '22023';
  end if;
  perform private.increment_analytics(action, language);
  target := private.published_profile_id(target_slug);
  if target is not null then perform private.increment_profile_event(target, action); end if;
end;
$$;
revoke all on function public.record_profile_contact(text, text, text) from public, anon, authenticated;
grant execute on function public.record_profile_contact(text, text, text) to service_role;

-- Cards that were actually on a visitor's screen in a catalog list.
-- Unknown/hidden slugs are ignored; each slug counts once per call.
create function public.record_catalog_impressions(target_slugs text[])
returns void language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
declare target uuid;
begin
  if target_slugs is null or cardinality(target_slugs) > 60 then
    raise exception 'Invalid impressions' using errcode = '22023';
  end if;
  for target in
    select distinct private.published_profile_id(s) from unnest(target_slugs) s
  loop
    if target is not null then perform private.increment_profile_event(target, 'catalog_shown'); end if;
  end loop;
end;
$$;
revoke all on function public.record_catalog_impressions(text[]) from public, anon, authenticated;
grant execute on function public.record_catalog_impressions(text[]) to service_role;

-- Catalog search: site total as before, plus category demand by place.
create function public.record_catalog_search(language text, query_used boolean, city_used boolean,
  category_used boolean, category text default null, city text default null)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
#variable_conflict use_column
declare place text := '';
begin
  perform public.record_browser_event('catalog_searched', language, query_used, city_used, category_used);
  if record_catalog_search.category is null or not exists (select 1 from public.categories c
      where c.code = record_catalog_search.category and c.active) then
    return;
  end if;
  if record_catalog_search.city is not null and (
      exists (select 1 from public.cities c where c.code = record_catalog_search.city and c.active)
      or exists (select 1 from public.service_regions r where 'zone-' || r.code = record_catalog_search.city)) then
    place := record_catalog_search.city;
  end if;
  insert into public.analytics_category_searches(category_code, city, count)
    values (record_catalog_search.category, place, 1)
    on conflict (day, category_code, city) do update set count = public.analytics_category_searches.count + 1;
end;
$$;
revoke all on function public.record_catalog_search(text, boolean, boolean, boolean, text, text) from public, anon, authenticated;
grant execute on function public.record_catalog_search(text, boolean, boolean, boolean, text, text) to service_role;

-- Same place rule as search_catalog: would this page be found for `city`?
create function private.profile_serves_place(p public.published_profiles, city text)
returns boolean language sql stable security definer set search_path = '' as $$
  select city = '' or p.service_country
    or (left(city,5)='zone-' and (
      p.service_region_codes @> array[substring(city from 6)]
      or exists(select 1 from public.cities c where c.region_code=substring(city from 6)
        and c.code=any(p.service_city_codes))))
    or (left(city,5)<>'zone-' and (p.service_city_codes @> array[city]
      or p.service_region_codes @> array[(select c.region_code from public.cities c where c.code=city)]));
$$;
revoke all on function private.profile_serves_place(public.published_profiles, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Weekly report
-- ---------------------------------------------------------------------------
-- Real counts for one page and one week (Sunday..Saturday, Israel time),
-- the week before for comparison, demand in its category and places, and
-- facts the app uses to pick one tip.
create function private.weekly_profile_stats(target_profile uuid, week_start date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare pp public.published_profiles; pr public.profiles; result jsonb;
  week_end date := week_start + 6; prev_start date := week_start - 7;
begin
  select * into pr from public.profiles where id = target_profile;
  select p.* into pp from public.published_profiles p
    join public.profile_publications l on l.published_slug = p.slug
    where l.profile_id = target_profile;
  if pp.slug is null then return null; end if;
  select jsonb_build_object(
    'week_start', week_start,
    'views', coalesce((select sum(v.count) from public.analytics_profile_views v
      where v.profile_slug = pp.slug and v.day between week_start and week_end), 0),
    'prev_views', coalesce((select sum(v.count) from public.analytics_profile_views v
      where v.profile_slug = pp.slug and v.day between prev_start and week_start - 1), 0),
    'catalog', coalesce((select sum(e.count) from public.analytics_profile_events e
      where e.profile_id = target_profile and e.event = 'catalog_shown' and e.day between week_start and week_end), 0),
    'prev_catalog', coalesce((select sum(e.count) from public.analytics_profile_events e
      where e.profile_id = target_profile and e.event = 'catalog_shown' and e.day between prev_start and week_start - 1), 0),
    'whatsapp', coalesce((select sum(e.count) from public.analytics_profile_events e
      where e.profile_id = target_profile and e.event = 'whatsapp_clicked' and e.day between week_start and week_end), 0),
    'phone', coalesce((select sum(e.count) from public.analytics_profile_events e
      where e.profile_id = target_profile and e.event = 'phone_clicked' and e.day between week_start and week_end), 0),
    'demand', coalesce((select sum(s.count) from public.analytics_category_searches s
      where s.category_code = pp.category_code and s.day between week_start and week_end
        and private.profile_serves_place(pp, s.city)), 0),
    'category_ru', coalesce((select c.name_ru from public.categories c where c.code = pp.category_code), ''),
    'category_he', coalesce((select c.name_he from public.categories c where c.code = pp.category_code), ''),
    'slug', pp.slug,
    'name', left(pp.display_name, 80),
    'facts', jsonb_build_object(
      'works', (select count(*) from public.published_works w where w.profile_slug = pp.slug),
      'products', (select count(*) from public.published_products x where x.profile_slug = pp.slug),
      'avatar', pp.avatar_asset_id is not null,
      'hours', pp.working_hours is not null,
      'description', char_length(btrim(pp.description)),
      'whatsapp', nullif(pp.whatsapp, '') is not null)
  ) into result;
  return result;
end;
$$;
revoke all on function private.weekly_profile_stats(uuid, date) from public, anon, authenticated;

create function private.weekly_report_worth_sending(stats jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce((stats->>'views')::bigint, 0) >= 3
    or coalesce((stats->>'whatsapp')::bigint, 0) + coalesce((stats->>'phone')::bigint, 0) >= 1;
$$;
revoke all on function private.weekly_report_worth_sending(jsonb) from public, anon, authenticated;

create table public.weekly_report_runs (
  week_start date primary key,
  queued_at timestamptz not null default now(),
  reports integer not null default 0
);
alter table public.weekly_report_runs enable row level security;
revoke all on public.weekly_report_runs from public, anon, authenticated;
grant all on public.weekly_report_runs to service_role;

create table public.weekly_reports (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  locale text not null check (locale in ('ru','he')),
  stats jsonb not null,
  message_id bigint,
  email text,
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  lease_token uuid,
  lease_until timestamptz,
  provider_payload jsonb,
  delivered_at timestamptz,
  closed_at timestamptz,
  unique (week_start, profile_id)
);
create index weekly_reports_open on public.weekly_reports(last_attempt_at)
  where delivered_at is null and closed_at is null;
alter table public.weekly_reports enable row level security;
revoke all on public.weekly_reports from public, anon, authenticated;
grant all on public.weekly_reports to service_role;

-- Queues last week's reports once, from Sunday send_hour until Monday noon
-- (Israel time). Posts each report to the team chat at once; the emails are
-- claimed one by one afterwards. Returns how many reports were queued.
create function public.queue_weekly_reports(send_hour integer default 9, at_time timestamptz default now())
returns integer language plpgsql security definer set search_path = '' as $$
declare
  local_now timestamp := at_time at time zone 'Asia/Jerusalem';
  this_sunday date := (at_time at time zone 'Asia/Jerusalem')::date - extract(dow from at_time at time zone 'Asia/Jerusalem')::integer;
  target_week date := this_sunday - 7;
  rec record; stats jsonb; message_id bigint; queued integer := 0;
begin
  if local_now < this_sunday + make_interval(hours => send_hour)
     or local_now >= this_sunday + interval '1 day 12 hours' then
    return 0;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('queue_weekly_reports', 0));
  insert into public.weekly_report_runs(week_start) values (target_week) on conflict do nothing;
  if not found then return 0; end if;
  for rec in
    select pr.id as profile_id, u.id as user_id,
      case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end as locale,
      case when u.email_confirmed_at is not null and nullif(u.email, '') is not null
        and not exists (
          select 1 from (
            select c.granted, c.source from public.user_consents c
            where c.user_id = u.id and c.kind = 'marketing' order by c.id desc limit 1
          ) last_choice where not last_choice.granted and last_choice.source = 'settings')
        then u.email::text end as email
    from public.profiles pr
    join public.profile_publications l on l.profile_id = pr.id
    join auth.users u on u.id = pr.owner_id
    where l.published_slug is not null and not l.moderation_blocked and u.deleted_at is null
    order by pr.id
  loop
    stats := private.weekly_profile_stats(rec.profile_id, target_week);
    if stats is null or not private.weekly_report_worth_sending(stats) then continue; end if;
    message_id := private.team_post(rec.profile_id,
      case when rec.locale = 'he'
        then format('השבוע שלך ב-Mesto: הופעות בקטלוג — %s, צפיות בדף — %s', stats->>'catalog', stats->>'views')
        else format('Ваша неделя на Mesto: показы в каталоге — %s, просмотры страницы — %s', stats->>'catalog', stats->>'views')
      end,
      jsonb_build_object('kind', 'weekly') || stats);
    insert into public.weekly_reports(week_start, profile_id, user_id, locale, stats, message_id, email, closed_at)
      values (target_week, rec.profile_id, rec.user_id, rec.locale, stats, message_id, rec.email,
        case when rec.email is null then now() end);
    queued := queued + 1;
  end loop;
  update public.weekly_report_runs set reports = queued where week_start = target_week;
  return queued;
end $$;
revoke all on function public.queue_weekly_reports(integer, timestamptz) from public, anon, authenticated;
grant execute on function public.queue_weekly_reports(integer, timestamptz) to service_role;

create function private.weekly_report_still_due(r public.weekly_reports) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u
    where u.id = r.user_id and u.deleted_at is null and u.email_confirmed_at is not null and u.email = r.email);
$$;
revoke all on function private.weekly_report_still_due(public.weekly_reports) from public, anon, authenticated;

-- One email at a time; failed attempts back off, give up after 5 tries or 2 days.
create function public.claim_weekly_report()
returns table (job_id uuid, claim_token uuid, recipient_email text, locale text, stats jsonb, provider_payload jsonb)
language plpgsql security definer set search_path = '' as $$
declare job public.weekly_reports; target uuid;
begin
  for job in
    select * from public.weekly_reports r
    where r.delivered_at is null and r.closed_at is null
      and (r.lease_until is null or r.lease_until < now())
    order by r.last_attempt_at nulls first, r.id
    limit 20
    for update skip locked
  loop
    if not private.weekly_report_still_due(job) or job.attempts >= 5
        or job.created_at < now() - interval '2 days' then
      update public.weekly_reports set closed_at = now(), lease_token = null, lease_until = null where id = job.id;
      continue;
    end if;
    if job.last_attempt_at is not null
        and job.last_attempt_at > now() - least(60, power(2, least(job.attempts, 6))) * interval '1 minute' then
      continue;
    end if;
    target := job.id;
    exit;
  end loop;
  if target is null then return; end if;
  update public.weekly_reports r set lease_token = gen_random_uuid(), lease_until = now() + interval '5 minutes',
    last_attempt_at = now(), attempts = r.attempts + 1
    where r.id = target returning * into job;
  return query select job.id, job.lease_token, job.email, job.locale, job.stats, job.provider_payload;
end $$;
revoke all on function public.claim_weekly_report() from public, anon, authenticated;
grant execute on function public.claim_weekly_report() to service_role;

create function public.prepare_weekly_report(job_id uuid, claim_token uuid, frozen_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  update public.weekly_reports r set provider_payload = coalesce(r.provider_payload, frozen_payload)
    where r.id = job_id and r.lease_token = claim_token and r.lease_until > now()
      and r.delivered_at is null and r.closed_at is null and private.weekly_report_still_due(r)
    returning r.provider_payload into result;
  return result;
end $$;
revoke all on function public.prepare_weekly_report(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.prepare_weekly_report(uuid, uuid, jsonb) to service_role;

create function public.finish_weekly_report(job_id uuid, claim_token uuid, delivered boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.weekly_reports r set
    delivered_at = case when delivered then now() else r.delivered_at end,
    lease_token = null, lease_until = null
    where r.id = job_id and r.lease_token = claim_token and claim_token is not null;
end $$;
revoke all on function public.finish_weekly_report(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.finish_weekly_report(uuid, uuid, boolean) to service_role;

-- What a page's report for the last full week looks like right now (admin
-- check before switching reports on; sends nothing).
create function public.admin_weekly_report_preview(target_slug text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare local_today date := (now() at time zone 'Asia/Jerusalem')::date; stats jsonb;
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  stats := private.weekly_profile_stats(private.published_profile_id(target_slug),
    local_today - extract(dow from local_today)::integer - 7);
  if stats is null then return null; end if;
  return stats || jsonb_build_object('kind', 'weekly', 'would_send', private.weekly_report_worth_sending(stats));
end $$;
revoke all on function public.admin_weekly_report_preview(text) from public, anon;
grant execute on function public.admin_weekly_report_preview(text) to authenticated;

-- The owner's daily Telegram digest counts real conversations only.
create or replace function public.owner_digest(digest_day date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'day', digest_day,
    'events', coalesce((select jsonb_object_agg(e.event, e.total) from (
      select a.event, sum(a.count) as total from public.analytics_daily a where a.day = digest_day group by a.event) e), '{}'::jsonb),
    'top_profiles', coalesce((select jsonb_agg(jsonb_build_object('slug', t.profile_slug, 'name', t.name, 'views', t.count) order by t.count desc, t.profile_slug) from (
      select v.profile_slug, coalesce(p.display_name, v.profile_slug) as name, v.count
      from public.analytics_profile_views v left join public.published_profiles p on p.slug = v.profile_slug
      where v.day = digest_day order by v.count desc, v.profile_slug limit 5) t), '[]'::jsonb),
    'new_chats', (select count(*) from public.chat_threads c where not c.team and (c.created_at at time zone 'Asia/Jerusalem')::date = digest_day),
    'messages', (select count(*) from public.chat_messages m join public.chat_threads c on c.id = m.thread_id
      where not c.team and (m.created_at at time zone 'Asia/Jerusalem')::date = digest_day),
    'published_profiles', (select count(*) from public.published_profiles)
  );
$$;
