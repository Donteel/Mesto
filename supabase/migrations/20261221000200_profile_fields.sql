-- Focus-group fixes (2026-12-21), profile fields:
-- * by_appointment: masters who work by appointment show no "open/closed now";
-- * extra_category_codes: up to two more categories besides the main one;
-- * description_extra: "about" in the second language, shown on that
--   language's pages;
-- * created_by_admin: pages an administrator set up get no reminder emails;

alter table public.profiles
  add column by_appointment boolean not null default false,
  add column extra_category_codes text[] not null default '{}'
    check (cardinality(extra_category_codes) <= 2),
  add column description_extra text not null default ''
    check (length(description_extra) <= 3000),
  add column created_by_admin boolean not null default false;
alter table public.published_profiles
  add column by_appointment boolean not null default false,
  add column extra_category_codes text[] not null default '{}',
  add column description_extra text not null default '';
grant insert (by_appointment, extra_category_codes, description_extra),
  update (by_appointment, extra_category_codes, description_extra)
  on public.profiles to authenticated;
create index published_extra_categories_idx on public.published_profiles
  using gin (extra_category_codes);

-- Extra categories: active, without duplicates or the main category.
create function private.clean_extra_categories() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.extra_category_codes := coalesce((
    select array_agg(d.extra order by d.first)
    from (select t.extra, min(t.ord) as first
          from unnest(new.extra_category_codes) with ordinality as t(extra, ord)
          where t.extra is distinct from new.category_code
          group by t.extra) d), '{}');
  if exists (select 1 from unnest(new.extra_category_codes) as x(extra)
             where not exists (select 1 from public.categories c where c.code = x.extra and c.active)) then
    raise exception 'Unknown category' using errcode = '23503';
  end if;
  if cardinality(new.extra_category_codes) > 2 then
    raise exception 'At most two extra categories' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function private.clean_extra_categories() from public, anon, authenticated;
create trigger clean_extra_categories before insert or update of extra_category_codes, category_code
  on public.profiles for each row execute function private.clean_extra_categories();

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
  when 'appearance' then array['slug','display_name','description','description_extra','theme_color']
  when 'contacts' then array['phone','whatsapp','service_country','service_city_codes','service_region_codes']
  when 'hours' then array['working_hours','by_appointment']
  when 'catalog' then array['category_code','extra_category_codes'] end;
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
  category_code=candidate.category_code,
  description_extra=candidate.description_extra, by_appointment=candidate.by_appointment,
  extra_category_codes=candidate.extra_category_codes
 where id=p.id returning * into p;
 -- A new slug moved the visible snapshot ("Move profile slug"); re-read it.
 select * into publication from public.profile_publications where profile_id=p.id;
 if publication.published_slug is not null and not publication.moderation_blocked then
  if section='appearance' then
   update public.published_profiles set display_name=p.display_name, description=p.description,
    description_extra=p.description_extra,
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
   update public.published_profiles set working_hours=p.working_hours,
    by_appointment=p.by_appointment where slug=publication.published_slug;
  elsif section='catalog' then
   if not exists(select 1 from public.categories where code=p.category_code and active) then
    raise exception 'Active category is required' using errcode='23514';
   end if;
   update public.published_profiles set category_code=p.category_code,
    extra_category_codes=p.extra_category_codes where slug=publication.published_slug;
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

CREATE OR REPLACE FUNCTION public.profile_pending_sections()
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(array_remove(array[
  case when row(p.display_name,p.description,p.description_extra,p.theme_color,p.avatar_asset_id,p.cover_asset_id)
    is distinct from row(s.display_name,s.description,s.description_extra,s.theme_color,s.avatar_asset_id,s.cover_asset_id)
    then 'appearance' end,
  case when row(p.phone,p.whatsapp,p.service_country,p.service_city_codes,p.service_region_codes)
    is distinct from row(s.phone,s.whatsapp,s.service_country,s.service_city_codes,s.service_region_codes)
    then 'contacts' end,
  case when row(p.working_hours,p.by_appointment) is distinct from row(s.working_hours,s.by_appointment) then 'hours' end,
  case when p.category_code is distinct from s.category_code
    or p.extra_category_codes is distinct from s.extra_category_codes
    or (select coalesce(jsonb_agg(jsonb_build_array(w.asset_id,w.caption,w.position) order by w.position,w.asset_id),'[]'::jsonb)
        from public.profile_works w where w.profile_id=p.id)
       is distinct from
       (select coalesce(jsonb_agg(jsonb_build_array(w.asset_id,w.caption,w.position) order by w.position,w.asset_id),'[]'::jsonb)
        from public.published_works w where w.profile_slug=s.slug)
    or (select coalesce(jsonb_agg(jsonb_build_array(c.id,c.asset_id,c.name,c.description,c.price_agorot,c.position) order by c.position,c.id),'[]'::jsonb)
        from public.profile_products c where c.profile_id=p.id)
       is distinct from
       (select coalesce(jsonb_agg(jsonb_build_array(c.id,c.asset_id,c.name,c.description,c.price_agorot,c.position) order by c.position,c.id),'[]'::jsonb)
        from public.published_products c where c.profile_slug=s.slug)
    then 'catalog' end
 ],null),'{}'::text[])
 from public.profiles p join public.profile_publications v on v.profile_id=p.id
 join public.published_profiles s on s.slug=v.published_slug
 where p.owner_id=private.editor_owner();
$function$;

-- Publishing also copies the new fields. (A phone or WhatsApp for a visible
-- page is checked by the app, so old pages without one stay visible.)
alter function public.publish_profile(bigint) rename to publish_profile_with_products;
alter function public.publish_profile_with_products(bigint) set schema private;
revoke all on function private.publish_profile_with_products(bigint) from public, anon, authenticated;
create function public.publish_profile(expected_revision bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where owner_id = private.editor_owner();
  perform private.publish_profile_with_products(expected_revision);
  update public.published_profiles s
    set by_appointment = p.by_appointment,
        extra_category_codes = p.extra_category_codes,
        description_extra = p.description_extra
    from public.profile_publications v
    where v.profile_id = p.id and s.slug = v.published_slug;
end $$;
revoke all on function public.publish_profile(bigint) from public, anon;
grant execute on function public.publish_profile(bigint) to authenticated;

-- Search: extra categories and the second "about" are searchable too.
create or replace function private.set_profile_search_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.search_document := private.profile_search_document(
      new.display_name, new.description || ' ' || new.description_extra, new.category_code)
    || coalesce(' ' || (select string_agg(c.name_ru || ' ' || c.name_he || ' ' || c.code, ' ')
                        from public.categories c where c.code = any(new.extra_category_codes)), '');
  return new;
end $$;
drop trigger set_search_document on public.published_profiles;
create trigger set_search_document before insert or update of
  display_name, description, description_extra, category_code, extra_category_codes
  on public.published_profiles for each row execute function private.set_profile_search_document();

create or replace function private.refresh_category_search_documents() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.published_profiles p set display_name = p.display_name
    where p.category_code = new.code or new.code = any(p.extra_category_codes);
  return null;
end $$;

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
    and (category is null or p.category_code=category or p.extra_category_codes @> array[category])
    and (search_text='' or (p.search_document ilike coalesce((public.catalog_search_patterns(search_text))[1],'%')
      and p.search_document ilike all (public.catalog_search_patterns(search_text))))
  order by p.published_at desc,p.slug;
$$;

-- Pages made by an administrator are marked; the reminder skips them by the
-- mark instead of guessing from the address. Older drafts keep the old rule.
create or replace function public.admin_create_profile(target_owner uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  existing uuid;
  created uuid;
  name text;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  if target_owner is null or not exists (
    select 1 from auth.users where id = target_owner and deleted_at is null
  ) then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('admin_create_profile:' || target_owner::text, 0));
  select id into existing from public.profiles where owner_id = target_owner;
  if found then return existing; end if;
  select left(btrim(display_name), 100) into name from public.account_identities where user_id = target_owner;
  insert into public.profiles (owner_id, slug, display_name, onboarding_step, created_by_admin)
  values (
    target_owner,
    'profile-' || left(replace(gen_random_uuid()::text, '-', ''), 16),
    coalesce(name, ''),
    6,
    true
  )
  returning id into created;
  return created;
end $$;

-- Reminders: skip admin-made pages by the mark, and respect a "no emails"
-- choice made anywhere (sign-up, Google, settings), not only in settings.
create or replace function private.profile_reminder_candidates(min_age interval)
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
    and not p.created_by_admin
    and not (p.slug ~ '^profile-[0-9a-f]{16}$' and p.created_at < '2026-12-21')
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
      where not last_choice.granted
    )
  order by p.created_at, p.id;
$$;
