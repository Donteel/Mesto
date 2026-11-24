-- A settings Save commits only that section, including its public snapshot.
-- Private media/catalog preparation continues through the existing RLS APIs.
create function public.save_profile_section(expected_revision bigint, section text, changes jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare
 p public.profiles;
 candidate public.profiles;
 publication public.profile_publications;
 allowed text[];
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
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
 select * into p from public.profiles where owner_id=auth.uid() for update;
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
end $$;
revoke all on function public.save_profile_section(bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_profile_section(bigint,text,jsonb) to authenticated;

-- Derive pending state from snapshots so a different section's Save cannot
-- erase prepared media/catalog changes when the owner reloads the editor.
create function public.profile_pending_sections() returns text[]
language sql stable security invoker set search_path='' as $$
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
 where p.owner_id=auth.uid();
$$;
revoke all on function public.profile_pending_sections() from public,anon,authenticated;
grant execute on function public.profile_pending_sections() to authenticated;
