-- The short profile address (slug) can now be changed after the profile was
-- first made visible, by the owner and by an administrator acting for them.
-- Every earlier address of a profile stays reserved for that profile and the
-- public page redirects it to the current one, so shared links keep working.

create table public.profile_slug_redirects (
  old_slug text primary key check (
    length(old_slug) between 3 and 60 and old_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  ),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index profile_slug_redirects_profile_idx on public.profile_slug_redirects(profile_id);
alter table public.profile_slug_redirects enable row level security;
revoke all on public.profile_slug_redirects from public, anon, authenticated;
grant all on public.profile_slug_redirects to service_role;

-- Same body as before without the "published slug is immutable" rule, plus:
-- an address that another profile used earlier stays taken.
create or replace function private.validate_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.owner_id <> old.owner_id or new.id <> old.id then
      raise exception 'Profile identity is immutable' using errcode = '23514';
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
  if (tg_op = 'INSERT' or new.slug <> old.slug) and exists (
    select 1 from public.profile_slug_redirects r where r.old_slug = new.slug and r.profile_id <> new.id
  ) then
    raise exception 'Slug is reserved' using errcode = '23505';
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

create function private.move_profile_slug() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  publication public.profile_publications;
begin
  if new.slug = old.slug then return new; end if;
  -- A profile that was never visible has no shared links to keep.
  if old.first_published_at is not null then
    insert into public.profile_slug_redirects(old_slug, profile_id) values (old.slug, new.id)
      on conflict (old_slug) do nothing;
  end if;
  delete from public.profile_slug_redirects where old_slug = new.slug and profile_id = new.id;
  -- Move the visible snapshot and its rows to the new address.
  select * into publication from public.profile_publications where profile_id = new.id for update;
  if publication.published_slug is not null then
    insert into public.published_profiles
      select (jsonb_populate_record(null::public.published_profiles,
        to_jsonb(s) || jsonb_build_object('slug', new.slug))).*
      from public.published_profiles s where s.slug = publication.published_slug;
    update public.published_works set profile_slug = new.slug where profile_slug = publication.published_slug;
    update public.published_products set profile_slug = new.slug where profile_slug = publication.published_slug;
    update public.profile_publications set published_slug = new.slug where profile_id = new.id;
    delete from public.published_profiles where slug = publication.published_slug;
  end if;
  update public.chat_threads set profile_slug = new.slug where profile_id = new.id;
  insert into public.analytics_profile_views(day, profile_slug, count)
    select day, new.slug, count from public.analytics_profile_views where profile_slug = old.slug
    on conflict (day, profile_slug) do update
      set count = public.analytics_profile_views.count + excluded.count;
  delete from public.analytics_profile_views where profile_slug = old.slug;
  return new;
end;
$$;
revoke all on function private.move_profile_slug() from public, anon, authenticated;
-- Triggers fire in name order. This name sorts before the internal
-- "RI_ConstraintTrigger_..." checks, so the snapshot has moved before the
-- published_profiles.slug -> profiles.slug key is checked.
create trigger "Move profile slug" after update of slug on public.profiles
  for each row execute function private.move_profile_slug();

-- Current public address for an earlier one; null when the profile is hidden.
create function public.resolve_profile_slug(old_slug text) returns text
language sql stable security definer set search_path = '' as $$
  select v.published_slug from public.profile_slug_redirects r
    join public.profile_publications v on v.profile_id = r.profile_id
  where r.old_slug = resolve_profile_slug.old_slug
    and v.published_slug is not null and not v.moderation_blocked;
$$;
revoke all on function public.resolve_profile_slug(text) from public;
grant execute on function public.resolve_profile_slug(text) to anon, authenticated;

-- Same body as in 20261128000100, re-reading the publication after a rename so
-- the visible snapshot is updated under its new address.
CREATE OR REPLACE FUNCTION private.save_profile_section(expected_revision bigint, section text, changes jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 p public.profiles;
 candidate public.profiles;
 publication public.profile_publications;
 allowed text[];
begin
 if private.editor_owner() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 allowed := case section
  when 'appearance' then array['slug','display_name','description','theme_color']
  when 'contacts' then array['phone','whatsapp','service_country','service_city_codes','service_region_codes']
  when 'hours' then array['working_hours']
  when 'catalog' then array['category_code'] end;
 if allowed is null or changes is null or jsonb_typeof(changes)<>'object' then
  raise exception 'Invalid section' using errcode='22023';
 end if;
 if exists(select 1 from jsonb_object_keys(changes) as k where not (k=any(allowed))) then
  raise exception 'Field outside section' using errcode='22023';
 end if;
 select * into p from public.profiles where owner_id=private.editor_owner() for update;
 if not found then raise exception 'Profile not found' using errcode='P0002'; end if;
 if expected_revision is null or p.revision<>expected_revision then
  raise exception 'Profile changed' using errcode='40001';
 end if;
 select * into publication from public.profile_publications where profile_id=p.id for update;
 if not found then raise exception 'Publication not found' using errcode='P0002'; end if;
 candidate := jsonb_populate_record(p,changes);
 update public.profiles set
  slug=candidate.slug, display_name=candidate.display_name,
  description=candidate.description, theme_color=candidate.theme_color,
  phone=candidate.phone, whatsapp=candidate.whatsapp,
  service_country=candidate.service_country, service_city_codes=candidate.service_city_codes,
  service_region_codes=candidate.service_region_codes, working_hours=candidate.working_hours,
  category_code=candidate.category_code
 where id=p.id returning * into p;
 -- A new slug moved the visible snapshot ("Move profile slug"); re-read it.
 select * into publication from public.profile_publications where profile_id=p.id;
 if publication.published_slug is not null and not publication.moderation_blocked then
  if section='appearance' then
   update public.published_profiles set display_name=p.display_name, description=p.description,
    theme_color=p.theme_color, avatar_asset_id=p.avatar_asset_id, cover_asset_id=p.cover_asset_id
   where slug=publication.published_slug;
  elsif section='contacts' then
   if not (p.service_country or cardinality(p.service_city_codes)>0 or cardinality(p.service_region_codes)>0) then
    raise exception 'Service area is required for a visible profile' using errcode='23514';
   end if;
   update public.published_profiles set phone=p.phone, whatsapp=p.whatsapp,
    service_country=p.service_country, service_city_codes=p.service_city_codes,
    service_region_codes=p.service_region_codes where slug=publication.published_slug;
  elsif section='hours' then
   update public.published_profiles set working_hours=p.working_hours where slug=publication.published_slug;
  elsif section='catalog' then
   if not exists(select 1 from public.categories where code=p.category_code and active) then
    raise exception 'Active category is required' using errcode='23514';
   end if;
   update public.published_profiles set category_code=p.category_code where slug=publication.published_slug;
   delete from public.published_works where profile_slug=publication.published_slug;
   insert into public.published_works(profile_slug,asset_id,caption,position,kind,width,height,duration_seconds)
    select publication.published_slug,w.asset_id,w.caption,w.position,a.kind,a.width,a.height,a.duration_seconds
    from public.profile_works w join public.work_assets a on a.id=w.asset_id and a.profile_id=p.id
    where w.profile_id=p.id;
   delete from public.published_products where profile_slug=publication.published_slug;
   insert into public.published_products(id,profile_slug,asset_id,name,description,price_agorot,position)
    select id,publication.published_slug,asset_id,name,description,price_agorot,position
    from public.profile_products where profile_id=p.id;
  end if;
  if cardinality(public.profile_pending_sections())=0 then
   update public.profile_publications set published_revision=p.revision where profile_id=p.id;
  end if;
 end if;
 return p.revision;
end $function$;
