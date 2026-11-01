-- The service territory is the single location source. Keep the legacy column
-- for old clients and rollback compatibility; new UI and search do not read it.
alter table public.published_profiles alter column city_code drop not null;

-- Translate a legacy client's explicit city write into its service territory.
-- Do not re-add an old city when the owner later edits only the service area.
create function private.normalize_legacy_profile_city() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.city_code is not null and (tg_op='INSERT' or new.city_code is distinct from old.city_code)
    and not new.service_country and not (new.city_code=any(new.service_city_codes))
    and not exists(select 1 from public.cities c where c.code=new.city_code
      and c.region_code=any(new.service_region_codes)) then
    new.service_city_codes := array_append(new.service_city_codes,new.city_code);
  end if;
  return new;
end; $$;
revoke all on function private.normalize_legacy_profile_city() from public,anon,authenticated;
create trigger normalize_legacy_city before insert or update on public.profiles
  for each row execute function private.normalize_legacy_profile_city();

-- Migrate each draft and snapshot independently: never publish pending edits.
-- Preserve current/pending publication status despite the draft revision trigger.
create temporary table city_area_revisions on commit drop as
  select p.id,p.revision from public.profiles p;
update public.profiles p set service_city_codes=array_append(p.service_city_codes,p.city_code)
where p.city_code is not null and not p.service_country
  and not (p.city_code=any(p.service_city_codes))
  and exists(select 1 from public.cities c where c.code=p.city_code and c.active
    and not coalesce(c.region_code=any(p.service_region_codes),false));
update public.profile_publications v set published_revision=p.revision
from public.profiles p,city_area_revisions old
where v.profile_id=p.id and old.id=p.id and v.published_revision=old.revision;
update public.published_profiles p set service_city_codes=array_append(p.service_city_codes,p.city_code)
where p.city_code is not null and not p.service_country
  and not (p.city_code=any(p.service_city_codes))
  and exists(select 1 from public.cities c where c.code=p.city_code and c.active
    and not coalesce(c.region_code=any(p.service_region_codes),false));

create or replace function private.publish_profile(expected_revision bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.profiles;
  publication public.profile_publications;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into p from public.profiles where owner_id = auth.uid() for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  select * into publication from public.profile_publications where profile_id = p.id for update;
  if not found or publication.moderation_blocked then
    raise exception 'Publication is blocked' using errcode = '42501';
  end if;
  if expected_revision is null or p.revision <> expected_revision then
    raise exception 'Draft has changed' using errcode = '40001';
  end if;
  if length(btrim(p.display_name)) < 2 or length(btrim(p.description)) < 1
    or not (p.service_country or cardinality(p.service_city_codes)>0 or cardinality(p.service_region_codes)>0)
    or not exists (select 1 from public.categories where code = p.category_code and active) then
    raise exception 'Profile is incomplete' using errcode = '23514';
  end if;
  -- Validate ownership again at the trust boundary, independently of draft triggers.
  if p.avatar_asset_id is not null and not exists (
    select 1 from public.profile_assets where id = p.avatar_asset_id and profile_id = p.id and kind = 'avatar'
  ) then raise exception 'Invalid avatar' using errcode = '23514'; end if;
  if p.cover_asset_id is not null and not exists (
    select 1 from public.profile_assets where id = p.cover_asset_id and profile_id = p.id and kind = 'cover'
  ) then raise exception 'Invalid cover' using errcode = '23514'; end if;

  insert into public.published_profiles (slug, display_name, description, category_code, city_code,
    phone, whatsapp, avatar_asset_id, cover_asset_id, theme_color, published_at)
  values (p.slug, p.display_name, p.description, p.category_code, p.city_code,
    p.phone, p.whatsapp, p.avatar_asset_id, p.cover_asset_id, p.theme_color, now())
  on conflict (slug) do update set
    display_name = excluded.display_name, description = excluded.description,
    category_code = excluded.category_code, city_code = excluded.city_code,
    phone = excluded.phone, whatsapp = excluded.whatsapp,
    avatar_asset_id = excluded.avatar_asset_id, cover_asset_id = excluded.cover_asset_id,
    theme_color = excluded.theme_color, published_at = excluded.published_at;
  update public.profiles set first_published_at = coalesce(first_published_at, now()) where id = p.id;
  update public.profile_publications set published_slug = p.slug, published_revision = p.revision where profile_id = p.id;
end;
$$;


create or replace function public.search_catalog(search_text text default '', city text default null, category text default null)
returns setof public.published_profiles
language sql stable security invoker as $$
  select p.* from public.published_profiles p
  where length(search_text)<=120
    and (city is null or p.service_country
      or (left(city,5)='zone-' and (
        p.service_region_codes @> array[substring(city from 6)]
        or exists(select 1 from public.cities c where c.region_code=substring(city from 6)
          and c.code=any(p.service_city_codes))))
      or (left(city,5)<>'zone-' and (p.service_city_codes @> array[city]
        or p.service_region_codes @> array[(select c.region_code from public.cities c where c.code=city)])))
    and (city is null or exists(select 1 from public.cities c where c.code=city and c.active)
      or exists(select 1 from public.service_regions r where 'zone-'||r.code=city))
    and (category is null or p.category_code=category)
    and (search_text='' or (p.display_name||' '||p.description) ilike
      ('%'||replace(replace(replace(search_text,'\','\\'),'%','\%'),'_','\_')||'%'))
  order by p.published_at desc,p.slug;
$$;
revoke all on function public.search_catalog(text,text,text) from public;
grant execute on function public.search_catalog(text,text,text) to anon,authenticated;
