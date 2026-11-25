-- Site owner notifications (Telegram). Private outbox filled by triggers,
-- per-profile daily view totals and a once-a-day digest. Nothing here is
-- readable by browser roles; only the server (service_role) drains it.

create table public.owner_alerts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('registration','profile_published','chat_started')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease_until timestamptz,
  sent_at timestamptz
);
create index owner_alerts_pending on public.owner_alerts(id) where sent_at is null;
alter table public.owner_alerts enable row level security;
revoke all on public.owner_alerts from public, anon, authenticated;
grant all on public.owner_alerts to service_role;

-- Daily totals per published profile. No visitor identifiers.
create table public.analytics_profile_views (
  day date not null default (now() at time zone 'Asia/Jerusalem')::date,
  profile_slug text not null check (length(profile_slug) between 3 and 60),
  count bigint not null check (count > 0),
  primary key (day, profile_slug)
);
alter table public.analytics_profile_views enable row level security;
revoke all on public.analytics_profile_views from public, anon, authenticated;
grant select on public.analytics_profile_views to authenticated;
grant all on public.analytics_profile_views to service_role;
create policy analytics_profile_views_admin_read on public.analytics_profile_views
  for select to authenticated using ((select private.is_admin()));

create table public.owner_digest_log (
  day date primary key,
  claimed_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.owner_digest_log enable row level security;
revoke all on public.owner_digest_log from public, anon, authenticated;
grant all on public.owner_digest_log to service_role;

-- Triggers never fail the user's action.
create function private.queue_owner_alert(alert_kind text, alert_payload jsonb) returns void
language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
begin
  insert into public.owner_alerts(kind, payload) values (alert_kind, alert_payload);
exception when others then
  raise warning 'Owner alert unavailable';
end;
$$;
revoke all on function private.queue_owner_alert(text, jsonb) from public, anon, authenticated;

create function private.owner_alert_registration() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.queue_owner_alert('registration', jsonb_build_object(
    'email', new.email,
    'locale', case when new.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end));
  return new;
end;
$$;
revoke all on function private.owner_alert_registration() from public, anon, authenticated;
create trigger owner_alert_registration after insert on auth.users
  for each row execute function private.owner_alert_registration();

create function private.owner_alert_first_publication() returns trigger
language plpgsql security definer set search_path = '' as $$
declare category text;
begin
  select c.name_ru into category from public.categories c where c.code = new.category_code;
  perform private.queue_owner_alert('profile_published', jsonb_build_object(
    'slug', new.slug, 'name', new.display_name, 'category', category));
  return new;
exception when others then
  raise warning 'Owner alert unavailable';
  return new;
end;
$$;
revoke all on function private.owner_alert_first_publication() from public, anon, authenticated;
create trigger owner_alert_first_publication after update of first_published_at on public.profiles
  for each row when (old.first_published_at is null and new.first_published_at is not null)
  execute function private.owner_alert_first_publication();

create function private.owner_alert_chat_started() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.queue_owner_alert('chat_started', jsonb_build_object(
    'customer', new.customer_name, 'professional', new.professional_name, 'slug', new.profile_slug));
  return new;
end;
$$;
revoke all on function private.owner_alert_chat_started() from public, anon, authenticated;
create trigger owner_alert_chat_started after insert on public.chat_threads
  for each row execute function private.owner_alert_chat_started();

-- A profile view counts in both the site total and the per-profile total.
-- Unknown or unpublished slugs are ignored, so the endpoint cannot be used to plant rows.
create function public.record_profile_view(target_slug text, language text)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
begin
  if language is null or language not in ('ru','he') then
    raise exception 'Invalid analytics language' using errcode = '22023';
  end if;
  if not exists (select 1 from public.published_profiles p where p.slug = target_slug) then
    return;
  end if;
  perform private.increment_analytics('profile_viewed', language);
  insert into public.analytics_profile_views(profile_slug, count) values (target_slug, 1)
    on conflict (day, profile_slug) do update set count = public.analytics_profile_views.count + 1;
end;
$$;
revoke all on function public.record_profile_view(text, text) from public, anon, authenticated;
grant execute on function public.record_profile_view(text, text) to service_role;

create function public.claim_owner_alerts()
returns table(id bigint, kind text, payload jsonb, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.owner_alerts a where a.created_at < now() - interval '30 days';
  return query
    update public.owner_alerts a set attempts = a.attempts + 1, lease_until = now() + interval '2 minutes'
    where a.id in (
      select q.id from public.owner_alerts q
      where q.sent_at is null and q.attempts < 5 and (q.lease_until is null or q.lease_until < now())
      order by q.id limit 20 for update skip locked)
    returning a.id, a.kind, a.payload, a.created_at;
end;
$$;
revoke all on function public.claim_owner_alerts() from public, anon, authenticated;
grant execute on function public.claim_owner_alerts() to service_role;

create function public.finish_owner_alert(alert_id bigint) returns void
language sql security definer set search_path = '' as $$
  update public.owner_alerts set sent_at = now(), lease_until = null where id = alert_id and sent_at is null;
$$;
revoke all on function public.finish_owner_alert(bigint) from public, anon, authenticated;
grant execute on function public.finish_owner_alert(bigint) to service_role;

-- Returns yesterday (Jerusalem) once its digest is due at 09:00 and not yet sent.
-- An unfinished claim becomes available again after ten minutes.
create function public.claim_owner_digest(send_hour integer default 9) returns date
language plpgsql security definer set search_path = '' as $$
declare local_now timestamp := now() at time zone 'Asia/Jerusalem'; target date;
begin
  if extract(hour from local_now) < send_hour then return null; end if;
  target := local_now::date - 1;
  insert into public.owner_digest_log(day) values (target)
    on conflict (day) do update set claimed_at = now()
    where public.owner_digest_log.sent_at is null and public.owner_digest_log.claimed_at < now() - interval '10 minutes';
  if not found then return null; end if;
  return target;
end;
$$;
revoke all on function public.claim_owner_digest(integer) from public, anon, authenticated;
grant execute on function public.claim_owner_digest(integer) to service_role;

create function public.finish_owner_digest(digest_day date, delivered boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if delivered then
    update public.owner_digest_log set sent_at = now() where day = digest_day;
  else
    -- Let the next poll retry at once instead of waiting for the claim to expire.
    update public.owner_digest_log set claimed_at = now() - interval '1 hour' where day = digest_day and sent_at is null;
  end if;
end;
$$;
revoke all on function public.finish_owner_digest(date, boolean) from public, anon, authenticated;
grant execute on function public.finish_owner_digest(date, boolean) to service_role;

create function public.owner_digest(digest_day date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'day', digest_day,
    'events', coalesce((select jsonb_object_agg(e.event, e.total) from (
      select a.event, sum(a.count) as total from public.analytics_daily a where a.day = digest_day group by a.event) e), '{}'::jsonb),
    'top_profiles', coalesce((select jsonb_agg(jsonb_build_object('slug', t.profile_slug, 'name', t.name, 'views', t.count) order by t.count desc, t.profile_slug) from (
      select v.profile_slug, coalesce(p.display_name, v.profile_slug) as name, v.count
      from public.analytics_profile_views v left join public.published_profiles p on p.slug = v.profile_slug
      where v.day = digest_day order by v.count desc, v.profile_slug limit 5) t), '[]'::jsonb),
    'new_chats', (select count(*) from public.chat_threads c where (c.created_at at time zone 'Asia/Jerusalem')::date = digest_day),
    'messages', (select count(*) from public.chat_messages m where (m.created_at at time zone 'Asia/Jerusalem')::date = digest_day),
    'published_profiles', (select count(*) from public.published_profiles)
  );
$$;
revoke all on function public.owner_digest(date) from public, anon, authenticated;
grant execute on function public.owner_digest(date) to service_role;
