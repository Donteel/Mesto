-- Named referral links (/r/<code>) the admin hands out, for example to
-- advertising managers. New accounts that arrive through a link are tied to
-- it, and the admin panel shows what those accounts did
-- (registered, confirmed email, created a page, published, hid it).
-- The system only shows actions; it does not decide anything about payments.
-- Only administrators can read any of this (all access goes through functions);
-- the specialist sees nothing of it.

create table public.referral_links (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 100),
  note text not null default '' check (length(note) <= 500),
  code text not null unique check (code ~ '^[a-z0-9]{3,24}$'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- One row per link and browser (a random id kept in a cookie), so repeat
-- visits from the same browser count once.
create table public.referral_clicks (
  link_id uuid not null references public.referral_links(id) on delete cascade,
  visitor text not null check (visitor ~ '^[A-Za-z0-9_-]{16,64}$'),
  created_at timestamptz not null default now(),
  primary key (link_id, visitor)
);
create index referral_clicks_time on public.referral_clicks(link_id, created_at);

-- Which link brought an account. One link per account.
create table public.referral_attributions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  link_id uuid not null references public.referral_links(id),
  source text not null check (source in ('link','admin')),
  created_at timestamptz not null default now()
);
create index referral_attributions_link on public.referral_attributions(link_id, created_at desc);

-- Page visibility changes of linked accounts (other actions are read from
-- the account and page rows themselves).
create table public.referral_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('published','hidden','blocked')),
  created_at timestamptz not null default now()
);
create index referral_events_user on public.referral_events(user_id, id desc);

alter table public.referral_links enable row level security;
alter table public.referral_clicks enable row level security;
alter table public.referral_attributions enable row level security;
alter table public.referral_events enable row level security;
revoke all on public.referral_links, public.referral_clicks,
  public.referral_attributions, public.referral_events
  from public, anon, authenticated;
grant all on public.referral_links, public.referral_clicks,
  public.referral_attributions, public.referral_events to service_role;

-- Codes are compared in lower case; only active links accept new people.
create function private.active_referral_link(raw text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.referral_links
  where active and code = lower(btrim(coalesce(raw, ''))) and length(raw) <= 40;
$$;
revoke all on function private.active_referral_link(text) from public, anon, authenticated;

-- Email sign-up: the server action puts the code from the link cookie into
-- the new account's metadata. Never blocks a sign-up.
create function private.record_signup_referral() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  found_link uuid := private.active_referral_link(new.raw_user_meta_data->>'referral_code');
begin
  if found_link is not null then
    insert into public.referral_attributions(user_id, link_id, source)
      values (new.id, found_link, 'link') on conflict (user_id) do nothing;
  end if;
  return new;
exception when others then
  raise warning 'Sign-up referral not recorded';
  return new;
end;
$$;
revoke all on function private.record_signup_referral() from public, anon, authenticated;
create trigger record_signup_referral after insert on auth.users
  for each row execute function private.record_signup_referral();

-- Google sign-up: the callback calls this for the signed-in account. Only a
-- brand-new account (created in the last hour) without a link is linked,
-- so an existing account cannot be claimed by opening someone's link.
create function public.claim_referral(referral_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  found_link uuid := private.active_referral_link(referral_code);
begin
  if actor is null then raise exception 'Not permitted' using errcode = '42501'; end if;
  if found_link is null or not exists (
    select 1 from auth.users where id = actor and created_at > now() - interval '1 hour'
  ) then return false; end if;
  insert into public.referral_attributions(user_id, link_id, source)
    values (actor, found_link, 'link') on conflict (user_id) do nothing;
  return found;
end;
$$;
revoke all on function public.claim_referral(text) from public, anon, authenticated;
grant execute on function public.claim_referral(text) to authenticated;

-- Link visits are recorded by the server (service role) only.
create function public.record_referral_click(referral_code text, visitor_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare found_link uuid := private.active_referral_link(referral_code);
begin
  if found_link is null or visitor_id !~ '^[A-Za-z0-9_-]{16,64}$' then return false; end if;
  insert into public.referral_clicks(link_id, visitor) values (found_link, visitor_id)
    on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.record_referral_click(text, text) from public, anon, authenticated;
grant execute on function public.record_referral_click(text, text) to service_role;

-- Publication changes of linked accounts.
create function private.record_referral_publication() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if (old.published_slug is null) = (new.published_slug is null) then return new; end if;
  select owner_id into owner from public.profiles where id = new.profile_id;
  if owner is null or not exists (select 1 from public.referral_attributions where user_id = owner) then
    return new;
  end if;
  insert into public.referral_events(user_id, kind) values (
    owner,
    case when new.published_slug is not null then 'published'
      when new.moderation_blocked then 'blocked' else 'hidden' end
  );
  return new;
exception when others then
  raise warning 'Referral event not recorded';
  return new;
end;
$$;
revoke all on function private.record_referral_publication() from public, anon, authenticated;
create trigger record_referral_publication after update of published_slug on public.profile_publications
  for each row execute function private.record_referral_publication();

-- Admin: links with counts for an optional period (by sign-up date).
create function public.admin_referral_links(period_start timestamptz default null, period_end timestamptz default null)
returns table (
  link_id uuid, name text, note text, code text, active boolean, created_at timestamptz,
  clicks bigint, accounts bigint, confirmed bigint, with_page bigint, published_now bigint, ever_published bigint
)
language sql stable security definer set search_path = '' as $$
  select m.id, m.name, m.note, m.code, m.active, m.created_at,
    (select count(*) from public.referral_clicks c where c.link_id = m.id
      and (period_start is null or c.created_at >= period_start)
      and (period_end is null or c.created_at < period_end)),
    count(u.id),
    count(u.email_confirmed_at),
    count(p.id),
    count(v.published_slug),
    count(p.first_published_at)
  from public.referral_links m
  left join public.referral_attributions a on a.link_id = m.id
  left join auth.users u on u.id = a.user_id
    and (period_start is null or u.created_at >= period_start)
    and (period_end is null or u.created_at < period_end)
  left join public.profiles p on p.owner_id = u.id
  left join public.profile_publications v on v.profile_id = p.id
  where private.is_admin()
  group by m.id
  order by m.active desc, m.created_at desc;
$$;
revoke all on function public.admin_referral_links(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_referral_links(timestamptz, timestamptz) to authenticated;

-- Admin: accounts one link brought, newest first.
create function public.admin_referral_accounts(target_link uuid)
returns table (
  user_id uuid, email text, display_name text, registered_at timestamptz,
  email_confirmed_at timestamptz, source text, linked_at timestamptz,
  profile_id uuid, profile_slug text, profile_name text, phone text,
  page_created_at timestamptz, first_published_at timestamptz,
  published boolean, blocked boolean
)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text, coalesce(i.display_name, ''), u.created_at,
    u.email_confirmed_at, a.source, a.created_at,
    p.id, p.slug, p.display_name, p.phone,
    p.created_at, p.first_published_at,
    coalesce(v.published_slug is not null, false), coalesce(v.moderation_blocked, false)
  from public.referral_attributions a
  join auth.users u on u.id = a.user_id
  left join public.account_identities i on i.user_id = u.id
  left join public.profiles p on p.owner_id = u.id
  left join public.profile_publications v on v.profile_id = p.id
  where private.is_admin() and a.link_id = target_link
  order by u.created_at desc, u.id
  limit 1000;
$$;
revoke all on function public.admin_referral_accounts(uuid) from public, anon;
grant execute on function public.admin_referral_accounts(uuid) to authenticated;

-- Admin: one feed of what the link's accounts did, newest first.
create function public.admin_referral_activity(target_link uuid, max_rows integer default 200)
returns table (happened_at timestamptz, kind text, user_id uuid, email text, profile_slug text)
language sql stable security definer set search_path = '' as $$
  with linked as (
    select u.id, u.email::text as email, u.created_at, u.email_confirmed_at,
      p.slug, p.created_at as page_created_at, p.first_published_at
    from public.referral_attributions a
    join auth.users u on u.id = a.user_id
    left join public.profiles p on p.owner_id = u.id
    where private.is_admin() and a.link_id = target_link
  )
  select * from (
    select created_at, 'registered', id, email, slug from linked
    union all
    select email_confirmed_at, 'confirmed', id, email, slug from linked where email_confirmed_at is not null
    union all
    select page_created_at, 'page_created', id, email, slug from linked where page_created_at is not null
    union all
    -- Publications before the account was linked (or before this feature)
    -- have no event row; the first publication date stands in for them.
    select l.first_published_at, 'published', l.id, l.email, l.slug from linked l
    where l.first_published_at is not null
      and not exists (select 1 from public.referral_events e where e.user_id = l.id and e.kind = 'published')
    union all
    select e.created_at, e.kind, l.id, l.email, l.slug
    from public.referral_events e join linked l on l.id = e.user_id
  ) feed (happened_at, kind, user_id, email, profile_slug)
  order by happened_at desc
  limit least(greatest(coalesce(max_rows, 200), 1), 1000);
$$;
revoke all on function public.admin_referral_activity(uuid, integer) from public, anon;
grant execute on function public.admin_referral_activity(uuid, integer) to authenticated;

-- Admin: add or change a link. Codes stay unique; links are never
-- deleted (switch them off instead) so the history stays readable.
create function public.admin_save_referral_link(
  link_name text, link_note text, link_code text, is_active boolean, target_link uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare saved uuid;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  if target_link is null then
    insert into public.referral_links(name, note, code, active)
      values (btrim(link_name), btrim(coalesce(link_note, '')), lower(btrim(link_code)), coalesce(is_active, true))
      returning id into saved;
  else
    update public.referral_links set name = btrim(link_name),
      note = btrim(coalesce(link_note, '')), code = lower(btrim(link_code)),
      active = coalesce(is_active, active)
    where id = target_link returning id into saved;
    if saved is null then raise exception 'Link not found' using errcode = 'P0002'; end if;
  end if;
  return saved;
end;
$$;
revoke all on function public.admin_save_referral_link(text, text, text, boolean, uuid) from public, anon;
grant execute on function public.admin_save_referral_link(text, text, text, boolean, uuid) to authenticated;

-- Admin: link an account (found by email) to a link by hand, or move it.
create function public.admin_assign_referral(account_email text, target_link uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  if not exists (select 1 from public.referral_links where id = target_link) then
    raise exception 'Link not found' using errcode = 'P0002';
  end if;
  select id into target from auth.users
    where lower(email) = lower(btrim(account_email)) and deleted_at is null;
  if target is null then raise exception 'Account not found' using errcode = 'P0002'; end if;
  insert into public.referral_attributions(user_id, link_id, source)
    values (target, target_link, 'admin')
    on conflict (user_id) do update set link_id = excluded.link_id, source = 'admin', created_at = now();
  return target;
end;
$$;
revoke all on function public.admin_assign_referral(text, uuid) from public, anon;
grant execute on function public.admin_assign_referral(text, uuid) to authenticated;

create function public.admin_unassign_referral(target_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  delete from public.referral_attributions where user_id = target_user;
  delete from public.referral_events where user_id = target_user;
end;
$$;
revoke all on function public.admin_unassign_referral(uuid) from public, anon;
grant execute on function public.admin_unassign_referral(uuid) to authenticated;
