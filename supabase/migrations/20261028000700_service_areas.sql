-- Draft and public service areas share the existing revision and publication
-- transaction. Empty arrays preserve the previous main-city-only behavior.
alter table public.profiles
  add column service_country boolean not null default false,
  add column service_city_codes text[] not null default '{}',
  add column service_region_codes text[] not null default '{}';
alter table public.published_profiles
  add column service_country boolean not null default false,
  add column service_city_codes text[] not null default '{}',
  add column service_region_codes text[] not null default '{}';
grant insert(service_country,service_city_codes,service_region_codes),
  update(service_country,service_city_codes,service_region_codes) on public.profiles to authenticated;

create function private.validate_service_areas() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if cardinality(new.service_city_codes)>1300 or cardinality(new.service_region_codes)>7
    or array_ndims(new.service_city_codes)>1 or array_ndims(new.service_region_codes)>1
    or exists(select 1 from unnest(new.service_city_codes) x where x is null or not exists(select 1 from public.cities c where c.code=x and c.active))
    or exists(select 1 from unnest(new.service_region_codes) x where x is null or not exists(select 1 from public.service_regions r where r.code=x))
    or cardinality(new.service_city_codes)<>(select count(distinct x) from unnest(new.service_city_codes) x)
    or cardinality(new.service_region_codes)<>(select count(distinct x) from unnest(new.service_region_codes) x)
    then raise exception 'Invalid service area' using errcode='23514'; end if;
  return new;
end; $$;
revoke all on function private.validate_service_areas() from public,anon,authenticated;
-- Before validate_profile, so the existing revision trigger sees all changes.
create trigger validate_area before insert or update on public.profiles
  for each row execute function private.validate_service_areas();

-- Extend the portfolio wrapper without changing its lock, ownership and snapshot
-- checks. Existing snapshots receive defaults until their owner updates them.
alter function public.publish_profile(bigint) rename to publish_profile_with_works;
alter function public.publish_profile_with_works(bigint) set schema private;
revoke all on function private.publish_profile_with_works(bigint) from public,anon,authenticated;
create function public.publish_profile(expected_revision bigint) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.publish_profile_with_works(expected_revision);
  update public.published_profiles s set service_country=p.service_country,
    service_city_codes=p.service_city_codes,service_region_codes=p.service_region_codes
    from public.profiles p where p.owner_id=auth.uid() and s.slug=p.slug;
end; $$;
revoke all on function public.publish_profile(bigint) from public,anon,authenticated;
grant execute on function public.publish_profile(bigint) to authenticated;

create index published_service_cities_idx on public.published_profiles using gin(service_city_codes);
create index published_service_regions_idx on public.published_profiles using gin(service_region_codes);
create index published_service_country_idx on public.published_profiles(service_country) where service_country;

-- city accepts either a locality code or zone-<region>. Keep the three-argument
-- API compatible with existing links, consumers and SQL tests.
create or replace function public.search_catalog(search_text text default '', city text default null, category text default null)
returns setof public.published_profiles
language sql stable security invoker as $$
  select p.* from public.published_profiles p
  where length(search_text)<=120
    and (city is null or p.service_country
      or (left(city,5)='zone-' and (
        p.service_region_codes @> array[substring(city from 6)]
        or exists(select 1 from public.cities c where c.region_code=substring(city from 6)
          and (c.code=p.city_code or c.code=any(p.service_city_codes)))))
      or (left(city,5)<>'zone-' and (p.city_code=city or p.service_city_codes @> array[city]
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
