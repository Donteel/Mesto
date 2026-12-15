-- One-time email reminder for accounts that started their specialist page but
-- never made it visible. Each account gets at most one reminder, ever: the
-- row below is the guard, and it is kept after delivery (the account deletion
-- cascade removes it with the account).
--
-- Who is reminded (see private.profile_reminder_candidates):
--   * the page was created by the owner (pages an administrator set up for an
--     account through admin_create_profile are filled by the admin, skipped);
--   * the page was never published and is not blocked by moderation;
--   * the page is at least min_age old and was not edited in the last day
--     (the person is not in the middle of filling it in);
--   * the account is not deleted and its email is confirmed;
--   * the person did not switch emails off in their settings (latest
--     newsletter choice made on the settings page is "no").
-- Sending is switched on by the app (PROFILE_REMINDERS_ENABLED) and limited
-- per day, so applying this migration alone sends nothing.

create table public.profile_reminders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  email text not null,
  locale text not null check (locale in ('ru','he')),
  name text not null default '',
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  lease_token uuid,
  lease_until timestamptz,
  provider_payload jsonb,
  delivered_at timestamptz,
  closed_at timestamptz
);
create index profile_reminders_open on public.profile_reminders(last_attempt_at)
  where delivered_at is null and closed_at is null;
alter table public.profile_reminders enable row level security;
revoke all on public.profile_reminders from public, anon, authenticated;
grant all on public.profile_reminders to service_role;

create function private.profile_reminder_candidates(min_age interval)
returns table (user_id uuid, profile_id uuid, email text, locale text, name text)
language sql stable security definer set search_path = '' as $$
  select u.id, p.id, u.email::text,
    case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end,
    left(btrim(coalesce(nullif(btrim(p.display_name), ''), i.display_name, '')), 100)
  from public.profiles p
  join auth.users u on u.id = p.owner_id
  left join public.profile_publications pub on pub.profile_id = p.id
  left join public.account_identities i on i.user_id = u.id
  where p.first_published_at is null
    and pub.published_slug is null
    and not coalesce(pub.moderation_blocked, false)
    and p.slug !~ '^profile-[0-9a-f]{16}$'
    and p.created_at <= now() - min_age
    and p.updated_at <= now() - interval '1 day'
    and u.deleted_at is null
    and u.email_confirmed_at is not null
    and nullif(u.email, '') is not null
    and not exists (select 1 from public.profile_reminders r where r.user_id = u.id)
    and not exists (
      select 1 from (
        select c.granted, c.source from public.user_consents c
        where c.user_id = u.id and c.kind = 'marketing'
        order by c.id desc limit 1
      ) last_choice
      where not last_choice.granted and last_choice.source = 'settings'
    )
  order by p.created_at, p.id;
$$;
revoke all on function private.profile_reminder_candidates(interval) from public, anon, authenticated;

-- How many accounts would be reminded now (for the owner's preview).
create function public.profile_reminder_count(min_age_days integer default 2)
returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from private.profile_reminder_candidates(make_interval(days => greatest(min_age_days, 0)));
$$;
revoke all on function public.profile_reminder_count(integer) from public, anon, authenticated;
grant execute on function public.profile_reminder_count(integer) to service_role;

-- Still worth sending? The page may have been published or the account
-- deleted/changed since the reminder was queued.
create function private.profile_reminder_still_due(r public.profile_reminders)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    join auth.users u on u.id = p.owner_id
    left join public.profile_publications pub on pub.profile_id = p.id
    where p.id = r.profile_id and u.id = r.user_id
      and p.first_published_at is null and pub.published_slug is null
      and not coalesce(pub.moderation_blocked, false)
      and u.deleted_at is null and u.email_confirmed_at is not null
      and u.email = r.email
  );
$$;
revoke all on function private.profile_reminder_still_due(public.profile_reminders) from public, anon, authenticated;

-- Claims one reminder: a retry of an earlier failed attempt first, otherwise
-- the oldest new candidate. daily_limit counts attempts in the last 24 hours.
create function public.claim_profile_reminder(min_age_days integer default 2, daily_limit integer default 50)
returns table (job_id uuid, claim_token uuid, recipient_email text, locale text, name text, provider_payload jsonb)
language plpgsql security definer set search_path = '' as $$
declare job public.profile_reminders; target uuid;
begin
  -- One claimer at a time keeps the daily limit exact.
  perform pg_advisory_xact_lock(hashtextextended('claim_profile_reminder', 0));
  if (select count(*) from public.profile_reminders where last_attempt_at > now() - interval '24 hours')
      >= greatest(daily_limit, 0) then
    return;
  end if;
  -- Retries: failed attempts back off; give up after 5 tries or 3 days.
  for job in
    select * from public.profile_reminders r
    where r.delivered_at is null and r.closed_at is null
      and (r.lease_until is null or r.lease_until < now())
    order by r.last_attempt_at nulls first, r.user_id
    for update skip locked
  loop
    if not private.profile_reminder_still_due(job)
        or job.attempts >= 5
        or job.created_at < now() - interval '3 days' then
      update public.profile_reminders set closed_at = now(), lease_token = null, lease_until = null
        where user_id = job.user_id;
      continue;
    end if;
    if job.last_attempt_at is not null
        and job.last_attempt_at > now() - least(60, power(2, least(job.attempts, 6))) * interval '1 minute' then
      continue;
    end if;
    target := job.user_id;
    exit;
  end loop;
  if target is null then
    insert into public.profile_reminders (user_id, profile_id, email, locale, name)
      select c.user_id, c.profile_id, c.email, c.locale, c.name
      from private.profile_reminder_candidates(make_interval(days => greatest(min_age_days, 0))) c
      limit 1
      on conflict (user_id) do nothing
      returning user_id into target;
  end if;
  if target is null then return; end if;
  update public.profile_reminders r set
    lease_token = gen_random_uuid(), lease_until = now() + interval '5 minutes',
    last_attempt_at = now(), attempts = r.attempts + 1
    where r.user_id = target returning * into job;
  return query select job.user_id, job.lease_token, job.email, job.locale, job.name, job.provider_payload;
end $$;
revoke all on function public.claim_profile_reminder(integer, integer) from public, anon, authenticated;
grant execute on function public.claim_profile_reminder(integer, integer) to service_role;

-- Freeze the exact provider body before dispatch so a retry sends the same
-- letter with the same idempotency key.
create function public.prepare_profile_reminder(job_id uuid, claim_token uuid, frozen_payload jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  update public.profile_reminders r set provider_payload = coalesce(r.provider_payload, frozen_payload)
    where r.user_id = job_id and r.lease_token = claim_token and r.lease_until > now()
      and r.delivered_at is null and r.closed_at is null
      and private.profile_reminder_still_due(r)
    returning r.provider_payload into result;
  return result;
end $$;
revoke all on function public.prepare_profile_reminder(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.prepare_profile_reminder(uuid, uuid, jsonb) to service_role;

create function public.finish_profile_reminder(job_id uuid, claim_token uuid, delivered boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profile_reminders r set
    delivered_at = case when delivered then now() else r.delivered_at end,
    lease_token = null, lease_until = null
    where r.user_id = job_id and r.lease_token = claim_token and claim_token is not null;
end $$;
revoke all on function public.finish_profile_reminder(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.finish_profile_reminder(uuid, uuid, boolean) to service_role;
