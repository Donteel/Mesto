-- Private drafts and explicitly published snapshots. No account data is public.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create table public.account_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role = 'admin')
);

create table public.cities (
  code text primary key check (code ~ '^[a-z][a-z0-9-]{1,59}$'),
  name_ru text not null, name_he text not null,
  active boolean not null default true
);
create table public.categories (like public.cities including all);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  slug text not null unique check (
    length(slug) between 3 and 60
    and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and slug not in ('admin','api','auth','dashboard','login','register','settings','support','mesto','www')
  ),
  display_name text not null default '' check (length(display_name) <= 100),
  description text not null default '' check (length(description) <= 3000),
  category_code text references public.categories(code),
  city_code text references public.cities(code),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp text check (whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  avatar_asset_id uuid,
  cover_asset_id uuid,
  theme_color text not null default '#245C46' check (theme_color ~ '^#[0-9A-Fa-f]{6}$'),
  revision bigint not null default 1,
  first_published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_assets (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('avatar','cover')),
  object_path text not null unique,
  mime_type text not null default 'image/webp' check (mime_type = 'image/webp'),
  byte_size integer not null check (byte_size between 1 and 5242880),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  created_at timestamptz not null default now(),
  check (object_path = id::text || '.webp'),
  check ((kind = 'avatar' and width <= 512 and height <= 512)
    or (kind = 'cover' and width <= 1600 and height <= 900))
);
create index profile_assets_profile_id_idx on public.profile_assets(profile_id);
alter table public.profiles
  add foreign key (avatar_asset_id) references public.profile_assets(id),
  add foreign key (cover_asset_id) references public.profile_assets(id);

create table public.published_profiles (
  slug text primary key references public.profiles(slug) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 2 and 100),
  description text not null check (length(btrim(description)) between 1 and 3000),
  category_code text not null references public.categories(code),
  city_code text not null references public.cities(code),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp text check (whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  avatar_asset_id uuid references public.profile_assets(id),
  cover_asset_id uuid references public.profile_assets(id),
  theme_color text not null check (theme_color ~ '^#[0-9A-Fa-f]{6}$'),
  published_at timestamptz not null default now()
);

create table public.profile_publications (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  published_slug text unique references public.published_profiles(slug) on delete set null,
  published_revision bigint,
  moderation_blocked boolean not null default false,
  moderated_at timestamptz
);
create index published_profiles_city_category_idx on public.published_profiles(city_code, category_code);
create index published_profiles_category_idx on public.published_profiles(category_code);
create index published_profiles_order_idx on public.published_profiles(published_at desc, slug);
create index published_profiles_search_idx on public.published_profiles
  using gin ((display_name || ' ' || description) extensions.gin_trgm_ops);

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.account_roles where user_id = auth.uid() and role = 'admin');
$$;

create function private.initialize_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profile_publications(profile_id) values (new.id);
  return new;
end;
$$;
create trigger initialize_profile after insert on public.profiles
  for each row execute function private.initialize_profile();

create function private.validate_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.owner_id <> old.owner_id or new.id <> old.id then
      raise exception 'Profile identity is immutable' using errcode = '23514';
    end if;
    if old.first_published_at is not null and new.slug <> old.slug then
      raise exception 'Published slug is immutable' using errcode = '23514';
    end if;
    new.created_at := old.created_at;
    -- Publication changes only first_published_at; do not invent a draft revision.
    if (to_jsonb(new) - array['revision','updated_at','first_published_at'])
      is distinct from (to_jsonb(old) - array['revision','updated_at','first_published_at']) then
      new.revision := old.revision + 1;
      new.updated_at := now();
    else
      new.revision := old.revision;
      new.updated_at := old.updated_at;
    end if;
  end if;
  if new.avatar_asset_id is not null and not exists (
    select 1 from public.profile_assets a where a.id = new.avatar_asset_id
      and a.profile_id = new.id and a.kind = 'avatar'
  ) then raise exception 'Invalid avatar' using errcode = '23514'; end if;
  if new.cover_asset_id is not null and not exists (
    select 1 from public.profile_assets a where a.id = new.cover_asset_id
      and a.profile_id = new.id and a.kind = 'cover'
  ) then raise exception 'Invalid cover' using errcode = '23514'; end if;
  return new;
end;
$$;
create trigger validate_profile before insert or update on public.profiles
  for each row execute function private.validate_profile_update();

alter table public.account_roles enable row level security;
alter table public.cities enable row level security;
alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_assets enable row level security;
alter table public.published_profiles enable row level security;
alter table public.profile_publications enable row level security;

revoke all on public.account_roles, public.cities, public.categories, public.profiles,
  public.profile_assets, public.published_profiles, public.profile_publications from public, anon, authenticated;
grant select on public.cities, public.categories, public.published_profiles to anon, authenticated;
grant select on public.account_roles, public.profiles, public.profile_assets, public.profile_publications to authenticated;
grant insert (owner_id, slug, display_name, description, category_code, city_code, phone, whatsapp, theme_color)
  on public.profiles to authenticated;
grant update (slug, display_name, description, category_code, city_code, phone, whatsapp, avatar_asset_id, cover_asset_id, theme_color)
  on public.profiles to authenticated;
grant all on public.account_roles, public.cities, public.categories, public.profiles,
  public.profile_assets, public.published_profiles, public.profile_publications to service_role;

create policy own_role on public.account_roles for select to authenticated using (user_id = (select auth.uid()));
create policy readable_cities on public.cities for select to anon, authenticated using (active or (select private.is_admin()));
create policy readable_categories on public.categories for select to anon, authenticated using (active or (select private.is_admin()));
create policy own_profile_read on public.profiles for select to authenticated using (owner_id = (select auth.uid()) or (select private.is_admin()));
create policy own_profile_insert on public.profiles for insert to authenticated with check (owner_id = (select auth.uid()));
create policy own_profile_update on public.profiles for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_asset_read on public.profile_assets for select to authenticated using (
  exists (select 1 from public.profiles p where p.id = profile_id and (p.owner_id = (select auth.uid()) or (select private.is_admin())))
);
create policy own_publication_read on public.profile_publications for select to authenticated using (
  exists (select 1 from public.profiles p where p.id = profile_id and (p.owner_id = (select auth.uid()) or (select private.is_admin())))
);
create policy public_snapshot_read on public.published_profiles for select to anon, authenticated using (true);

revoke all on function private.is_admin(), private.initialize_profile(), private.validate_profile_update() from public, anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;
