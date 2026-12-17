-- Text search also looks at the category name, word by word: «ремонт
-- компьютеров» finds a master in «Ремонт компьютеров и ноутбуков» even when
-- the description never says so. Russian endings are trimmed so «ремонт
-- компьютера» and «стрижки» match too.

-- Public snapshot text plus category names, kept in sync by triggers.
alter table public.published_profiles add column search_document text not null default '';

create function private.profile_search_document(display_name text, description text, category text)
returns text language sql stable security definer set search_path='' as $$
  select display_name||' '||description||' '||coalesce(
    (select c.name_ru||' '||c.name_he||' '||c.code from public.categories c where c.code=category),'');
$$;
revoke all on function private.profile_search_document(text,text,text) from public,anon,authenticated;

create function private.set_profile_search_document() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  new.search_document := private.profile_search_document(new.display_name,new.description,new.category_code);
  return new;
end; $$;
revoke all on function private.set_profile_search_document() from public,anon,authenticated;
create trigger set_search_document before insert or update of display_name,description,category_code
  on public.published_profiles for each row execute function private.set_profile_search_document();

create function private.refresh_category_search_documents() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update public.published_profiles p
    set search_document=private.profile_search_document(p.display_name,p.description,p.category_code)
    where p.category_code=new.code;
  return null;
end; $$;
revoke all on function private.refresh_category_search_documents() from public,anon,authenticated;
create trigger refresh_search_documents after update of name_ru,name_he on public.categories
  for each row execute function private.refresh_category_search_documents();

update public.published_profiles p
  set search_document=private.profile_search_document(p.display_name,p.description,p.category_code);

create index published_profiles_document_idx on public.published_profiles
  using gin (search_document extensions.gin_trgm_ops);

-- One literal ILIKE pattern per typed word (%, _ and \ escaped).
create function public.catalog_search_patterns(search_text text) returns text[]
language sql immutable set search_path='' as $$
  select coalesce(array_agg('%'||replace(replace(replace(
    case when w ~* '^[а-яё]{5,}$'
      then regexp_replace(w,'(ами|ями|ов|ев|ей|ам|ям|ах|ях|ой|ом|ые|ых|ая|ую|ий|а|я|ы|и|у|ю|е|о|ь)$','','i')
      else w end,
    '\','\\'),'%','\%'),'_','\_')||'%'),'{}')
  from regexp_split_to_table(btrim(search_text),'\s+') w where w<>'';
$$;
revoke all on function public.catalog_search_patterns(text) from public;
grant execute on function public.catalog_search_patterns(text) to anon,authenticated;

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
    -- The first word alone lets the trigram index narrow the rows.
    and (search_text='' or (p.search_document ilike coalesce((public.catalog_search_patterns(search_text))[1],'%')
      and p.search_document ilike all (public.catalog_search_patterns(search_text))))
  order by p.published_at desc,p.slug;
$$;
revoke all on function public.search_catalog(text,text,text) from public;
grant execute on function public.search_catalog(text,text,text) to anon,authenticated;
