-- Consent log: acceptance of the terms + privacy policy, and the separate,
-- optional newsletter opt-in. Rows are append-only evidence (who, what,
-- which version, when, where it was given); the latest row of each kind wins.
-- Times always come from the database clock, never from the browser.
create table public.user_consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('terms','marketing')),
  granted boolean not null,
  policy_version text not null check (policy_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  source text not null check (source in ('signup','google','consent_page','settings')),
  locale text not null check (locale in ('ru','he')),
  created_at timestamptz not null default now(),
  check (kind = 'marketing' or granted)
);
create index user_consents_user_kind on public.user_consents(user_id, kind, id desc);
alter table public.user_consents enable row level security;
revoke all on public.user_consents from public, anon, authenticated;
grant select on public.user_consents to authenticated;
grant all on public.user_consents to service_role;
create policy own_consents_read on public.user_consents for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- Email sign-up: the server action puts the ticked boxes into the new
-- account's metadata; record them as soon as the account row exists.
-- A missing or malformed value records nothing (the app then asks again).
create function private.record_signup_consent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  version text := new.raw_user_meta_data->>'consent_version';
  lang text := case when new.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end;
begin
  if version is null or version !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return new; end if;
  insert into public.user_consents(user_id, kind, granted, policy_version, source, locale)
    values (new.id, 'terms', true, version, 'signup', lang);
  if new.raw_user_meta_data->>'marketing_opt_in' = 'true' then
    insert into public.user_consents(user_id, kind, granted, policy_version, source, locale)
      values (new.id, 'marketing', true, version, 'signup', lang);
  end if;
  return new;
exception when others then
  -- Never block a sign-up; the account will see the consent page instead.
  raise warning 'Sign-up consent not recorded';
  return new;
end;
$$;
revoke all on function private.record_signup_consent() from public, anon, authenticated;
create trigger record_signup_consent after insert on auth.users
  for each row execute function private.record_signup_consent();

-- Signed-in acceptance (Google sign-up, consent page). Marketing is only
-- written when the person made a choice (true/false), null leaves it as is.
create function public.accept_terms(
  version text, marketing boolean, origin text, lang text
) returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Not permitted' using errcode = '42501'; end if;
  if origin not in ('google','consent_page') then
    raise exception 'Invalid source' using errcode = '23514';
  end if;
  insert into public.user_consents(user_id, kind, granted, policy_version, source, locale)
    values (actor, 'terms', true, version, origin, lang);
  if marketing is not null then
    insert into public.user_consents(user_id, kind, granted, policy_version, source, locale)
      values (actor, 'marketing', marketing, version, origin, lang);
  end if;
end;
$$;
revoke all on function public.accept_terms(text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.accept_terms(text, boolean, text, text) to authenticated;

-- Newsletter switch in the personal data page (also the unsubscribe target).
create function public.set_marketing_consent(
  granted boolean, version text, lang text
) returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Not permitted' using errcode = '42501'; end if;
  if granted is null then raise exception 'Invalid choice' using errcode = '23514'; end if;
  insert into public.user_consents(user_id, kind, granted, policy_version, source, locale)
    values (actor, 'marketing', granted, version, 'settings', lang);
end;
$$;
revoke all on function public.set_marketing_consent(boolean, text, text) from public, anon, authenticated;
grant execute on function public.set_marketing_consent(boolean, text, text) to authenticated;

-- For a future newsletter sender (service_role only): who agreed, latest choice.
create view private.newsletter_recipients with (security_invoker = true) as
  select l.user_id, u.email, l.locale, l.created_at as opted_in_at
  from (
    select distinct on (c.user_id) c.user_id, c.granted, c.locale, c.created_at
    from public.user_consents c
    where c.kind = 'marketing'
    order by c.user_id, c.id desc
  ) l join auth.users u on u.id = l.user_id
  where l.granted;
revoke all on private.newsletter_recipients from public, anon, authenticated;
grant select on private.newsletter_recipients to service_role;
