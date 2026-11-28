-- Administrators edit any specialist profile with the owner's own editor.
-- The app sends x-mesto-edit-owner only from admin editing pages. The header is
-- honoured only for a verified administrator (account_roles checked through the
-- caller's own JWT), so for everyone else every editor function and policy keeps
-- resolving to auth.uid() exactly as before.
create function private.editor_owner() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  requested text;
begin
  begin
    requested := nullif(current_setting('request.headers', true), '')::jsonb->>'x-mesto-edit-owner';
  exception when others then
    requested := null;
  end;
  if requested is null or requested = '' or auth.uid() is null or not private.is_admin() then
    return auth.uid();
  end if;
  if requested !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'Invalid profile owner' using errcode = '22023';
  end if;
  return requested::uuid;
end $$;
revoke all on function private.editor_owner() from public, anon;
grant execute on function private.editor_owner() to authenticated;

-- Admins may update a profile only while acting for its owner; inserts stay owner-only.
drop policy own_profile_update on public.profiles;
create policy own_profile_update on public.profiles for update to authenticated
  using (owner_id = (select private.editor_owner()))
  with check (owner_id = (select private.editor_owner()));

-- Same bodies as before with auth.uid() replaced by private.editor_owner().
-- private.publish_profile
CREATE OR REPLACE FUNCTION private.publish_profile(expected_revision bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  p public.profiles;
  publication public.profile_publications;
begin
  if private.editor_owner() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into p from public.profiles where owner_id = private.editor_owner() for update;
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
$function$;

-- private.publish_profile_with_works
CREATE OR REPLACE FUNCTION private.publish_profile_with_works(expected_revision bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.profiles;
begin
  perform private.publish_profile(expected_revision);
  select * into p from public.profiles where owner_id=private.editor_owner();
  delete from public.published_works where profile_slug=p.slug;
  insert into public.published_works(profile_slug,asset_id,caption,position,kind,width,height,duration_seconds)
    select p.slug,w.asset_id,w.caption,w.position,a.kind,a.width,a.height,a.duration_seconds
    from public.profile_works w join public.work_assets a on a.id=w.asset_id and a.profile_id=p.id where w.profile_id=p.id;
end;
$function$;

-- private.publish_profile_with_areas
CREATE OR REPLACE FUNCTION private.publish_profile_with_areas(expected_revision bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform private.publish_profile_with_works(expected_revision);
  update public.published_profiles s set service_country=p.service_country,
    service_city_codes=p.service_city_codes,service_region_codes=p.service_region_codes
    from public.profiles p where p.owner_id=private.editor_owner() and s.slug=p.slug;
end; $function$;

-- private.publish_profile_with_hours
CREATE OR REPLACE FUNCTION private.publish_profile_with_hours(expected_revision bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform private.publish_profile_with_areas(expected_revision);
  update public.published_profiles s set working_hours=p.working_hours
    from public.profiles p where p.owner_id=private.editor_owner() and s.slug=p.slug;
end; $function$;

-- public.publish_profile
CREATE OR REPLACE FUNCTION public.publish_profile(expected_revision bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.profiles;
begin
 perform private.publish_profile_with_hours(expected_revision);
 select * into p from public.profiles where owner_id=private.editor_owner();
 delete from public.published_products where profile_slug=p.slug;
 insert into public.published_products(id,profile_slug,asset_id,name,description,price_agorot,position)
  select id,p.slug,asset_id,name,description,price_agorot,position from public.profile_products where profile_id=p.id;
end$function$;

-- public.unpublish_profile
CREATE OR REPLACE FUNCTION public.unpublish_profile()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.profiles;
begin
  if private.editor_owner() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into p from public.profiles where owner_id = private.editor_owner() for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  perform 1 from public.profile_publications where profile_id = p.id for update;
  update public.profile_publications set published_slug = null, published_revision = null where profile_id = p.id;
  delete from public.published_profiles where slug = p.slug;
end;
$function$;

-- private.save_profile_section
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

-- public.profile_pending_sections
CREATE OR REPLACE FUNCTION public.profile_pending_sections()
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(array_remove(array[
  case when row(p.display_name,p.description,p.theme_color,p.avatar_asset_id,p.cover_asset_id)
    is distinct from row(s.display_name,s.description,s.theme_color,s.avatar_asset_id,s.cover_asset_id)
    then 'appearance' end,
  case when row(p.phone,p.whatsapp,p.service_country,p.service_city_codes,p.service_region_codes)
    is distinct from row(s.phone,s.whatsapp,s.service_country,s.service_city_codes,s.service_region_codes)
    then 'contacts' end,
  case when p.working_hours is distinct from s.working_hours then 'hours' end,
  case when p.category_code is distinct from s.category_code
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

-- public.attach_profile_work
CREATE OR REPLACE FUNCTION public.attach_profile_work(target_asset_id uuid, expected_revision bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.profiles; a public.work_assets;
begin
  select * into p from public.profiles where owner_id=private.editor_owner() for update;
  if not found then raise exception 'Profile required' using errcode='42501'; end if;
  if expected_revision is null or p.revision <> expected_revision then raise exception 'Draft changed' using errcode='40001'; end if;
  select * into a from public.work_assets where id=target_asset_id and profile_id=p.id;
  if not found then raise exception 'Invalid work asset' using errcode='42501'; end if;
  if (select count(*) from public.profile_works where profile_id=p.id) >= 12
    or (a.kind='video' and (select count(*) from public.profile_works w join public.work_assets x on x.id=w.asset_id where w.profile_id=p.id and x.kind='video') >= 3)
    then raise exception 'Work limit reached' using errcode='23514'; end if;
  insert into public.profile_works(profile_id,asset_id,position)
    values(p.id,a.id,coalesce((select max(position)+1 from public.profile_works where profile_id=p.id),0));
  update public.profiles set works_revision=works_revision+1 where id=p.id returning revision into p.revision;
  return p.revision;
end;
$function$;

-- public.change_profile_work
CREATE OR REPLACE FUNCTION public.change_profile_work(target_asset_id uuid, expected_revision bigint, new_caption text DEFAULT ''::text, remove_work boolean DEFAULT false)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.profiles;
begin
  select * into p from public.profiles where owner_id=private.editor_owner() for update;
  if not found then raise exception 'Profile required' using errcode='42501'; end if;
  if expected_revision is null or p.revision <> expected_revision then raise exception 'Draft changed' using errcode='40001'; end if;
  if not exists(select 1 from public.profile_works where profile_id=p.id and asset_id=target_asset_id) then raise exception 'Work not found' using errcode='42501'; end if;
  if new_caption is null or length(new_caption)>200 then raise exception 'Invalid caption' using errcode='23514'; end if;
  if remove_work then delete from public.profile_works where profile_id=p.id and asset_id=target_asset_id;
  else update public.profile_works set caption=btrim(new_caption) where profile_id=p.id and asset_id=target_asset_id; end if;
  update public.profiles set works_revision=works_revision+1 where id=p.id returning revision into p.revision;
  return p.revision;
end;
$function$;

-- public.save_product
CREATE OR REPLACE FUNCTION public.save_product(target_product_id uuid, expected_revision bigint, product_name text, product_description text, product_price integer, target_asset_id uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.profiles;
begin
 select * into p from public.profiles where owner_id=private.editor_owner() for update;
 if not found then raise exception 'Profile required' using errcode='42501';end if;
 if expected_revision is null or p.revision<>expected_revision then raise exception 'Draft changed' using errcode='40001';end if;
 if product_name is null or length(btrim(product_name)) not between 1 and 120
  or product_description is null or length(product_description)>2000
  or product_price is null or product_price not between 0 and 99999999
  then raise exception 'Invalid product' using errcode='23514';end if;
 if not exists(select 1 from public.product_assets where id=target_asset_id and profile_id=p.id)
  then raise exception 'Invalid asset' using errcode='42501';end if;
 if target_product_id is null or not exists(select 1 from public.profile_products where id=target_product_id) then
  if (select count(*) from public.profile_products where profile_id=p.id)>=50
   then raise exception 'Product limit reached' using errcode='23514';end if;
  insert into public.profile_products(id,profile_id,asset_id,name,description,price_agorot,position)
   values(coalesce(target_product_id,gen_random_uuid()),p.id,target_asset_id,btrim(product_name),btrim(product_description),product_price,
    coalesce((select max(position)+1 from public.profile_products where profile_id=p.id),0));
 else
  update public.profile_products set asset_id=target_asset_id,name=btrim(product_name),
   description=btrim(product_description),price_agorot=product_price where id=target_product_id and profile_id=p.id;
  if not found then raise exception 'Product not found' using errcode='42501';end if;
 end if;
 update public.profiles set products_revision=products_revision+1 where id=p.id returning revision into p.revision;
 return p.revision;
end$function$;

-- public.remove_product
CREATE OR REPLACE FUNCTION public.remove_product(target_product_id uuid, expected_revision bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.profiles;
begin
 select * into p from public.profiles where owner_id=private.editor_owner() for update;
 if not found then raise exception 'Profile required' using errcode='42501';end if;
 if expected_revision is null or p.revision<>expected_revision then raise exception 'Draft changed' using errcode='40001';end if;
 delete from public.profile_products where id=target_product_id and profile_id=p.id;
 if not found then raise exception 'Product not found' using errcode='42501';end if;
 update public.profiles set products_revision=products_revision+1 where id=p.id returning revision into p.revision;
 return p.revision;
end$function$;

-- The admin list can also show every profile, including never-published drafts.
create or replace function public.admin_search_profiles(search_text text default '', list_status text default 'published')
returns table (profile_id uuid, slug text, display_name text, blocked boolean, published boolean)
language sql stable security invoker as $$
  select p.id, p.slug, coalesce(s.display_name, p.display_name), m.moderation_blocked, m.published_slug is not null
  from public.profiles p
  join public.profile_publications m on m.profile_id = p.id
  left join public.published_profiles s on s.slug = m.published_slug
  where private.is_admin()
    and length(search_text) <= 120
    and (list_status = 'all'
      or (list_status = 'published' and m.published_slug is not null)
      or (list_status = 'blocked' and m.moderation_blocked))
    and (search_text = '' or (p.slug || ' ' || coalesce(s.display_name, p.display_name)) ilike
      ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  order by p.slug;
$$;
