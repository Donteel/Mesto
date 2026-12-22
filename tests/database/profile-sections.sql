begin;
create function pg_temp.check_section(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email) values
 ('a6000000-0000-4000-8000-000000000001','sections@mesto.test'),
 ('a6000000-0000-4000-8000-000000000002','other-sections@mesto.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000001',true);
insert into public.profiles(slug,display_name,description,category_code,service_country)
 values('section-owner','Original name','Original description','beauty',true);
select public.publish_profile(1);
-- Pending edits in another section must never hitchhike on Save.
update public.profiles set description='Pending appearance';
select public.save_profile_section((select revision from public.profiles),'contacts','{"phone":"+972501234567","whatsapp":null,"service_country":true,"service_city_codes":[],"service_region_codes":[]}');
select pg_temp.check_section((select phone='+972501234567' and description='Original description' from public.published_profiles where slug='section-owner'),'Contacts must synchronize without publishing appearance');
select public.save_profile_section((select revision from public.profiles),'appearance','{"display_name":"New name","description":"Saved description","slug":"section-owner","theme_color":"#245C46"}');
select pg_temp.check_section((select display_name='New name' and description='Saved description' and phone='+972501234567' from public.published_profiles where slug='section-owner'),'Appearance must synchronize and preserve contacts');
select public.save_profile_section((select revision from public.profiles),'hours','{"working_hours":[{"open":"09:00","close":"17:00"},null,null,null,null,null,null]}');
select pg_temp.check_section((select working_hours->0->>'open'='09:00' from public.published_profiles where slug='section-owner'),'Hours must immediately synchronize');
select public.save_profile_section((select revision from public.profiles),'catalog','{"category_code":"beauty"}');
reset role;
insert into public.profile_assets(id,profile_id,kind,object_path,byte_size,width,height)
 select 'a6100000-0000-4000-8000-000000000001',id,'avatar','a6100000-0000-4000-8000-000000000001.webp',100,512,512
 from public.profiles where slug='section-owner';
set local role authenticated;
update public.profiles set avatar_asset_id='a6100000-0000-4000-8000-000000000001';
select public.save_profile_section((select revision from public.profiles),'catalog','{"category_code":"beauty"}');
select pg_temp.check_section(public.profile_pending_sections()=array['appearance'],'An unrelated Save must preserve staged appearance after reload');
select pg_temp.check_section((select published_revision<>(select revision from public.profiles) from public.profile_publications),'A partial snapshot must not claim the entire revision is public');
select pg_temp.check_section((select avatar_asset_id is null from public.published_profiles where slug='section-owner'),'Catalog Save must not publish staged avatar');
select public.save_profile_section((select revision from public.profiles),'appearance','{}');
select pg_temp.check_section((select avatar_asset_id='a6100000-0000-4000-8000-000000000001' from public.published_profiles where slug='section-owner'),'Appearance Save must commit staged avatar');
select pg_temp.check_section(public.profile_pending_sections()='{}'::text[],'All sections should be synchronized');
do $$ begin
 begin
  perform public.save_profile_section(0,'contacts','{"phone":null}');
  raise exception 'Stale revision accepted';
 exception when sqlstate 'PT409' then null; end;
 begin
  perform public.save_profile_section((select revision from public.profiles),'contacts','{"description":"Injected"}');
  raise exception 'Cross-section field accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform public.save_profile_section((select revision from public.profiles),'appearance','{"display_name":"","description":""}');
  raise exception 'Invalid public appearance accepted';
 exception when check_violation then null; end;
 perform pg_temp.check_section((select display_name='New name' and description='Saved description' from public.profiles),'Public failure must roll back private save');
 begin
  perform public.save_profile_section((select revision from public.profiles),'contacts','{"service_country":false,"service_city_codes":[],"service_region_codes":[]}');
  raise exception 'Empty public service area accepted';
 exception when check_violation then null; end;
end $$;
select public.save_profile_section((select revision from public.profiles),'appearance','{"slug":"section_owner-2"}');
select pg_temp.check_section(exists(select 1 from public.published_profiles where slug='section_owner-2'),'An address may use an underscore');
select public.save_profile_section((select revision from public.profiles),'appearance','{"slug":"section_owner"}');
select pg_temp.check_section(public.resolve_profile_slug('section_owner-2')='section_owner','An earlier address with an underscore must redirect');
do $$ declare bad text; begin
 foreach bad in array array['_anna','anna_','anna__b','Anna_b'] loop
  begin
   perform public.save_profile_section((select revision from public.profiles),'appearance',jsonb_build_object('slug',bad));
   raise exception 'Bad address accepted: %',bad;
  exception when check_violation then null; end;
 end loop;
end $$;
select public.save_profile_section((select revision from public.profiles),'appearance','{"slug":"section-owner"}');
select public.unpublish_profile();
select public.save_profile_section((select revision from public.profiles),'appearance','{"display_name":"Hidden changes"}');
select pg_temp.check_section(not exists(select 1 from public.published_profiles where slug='section-owner'),'Hidden save must stay hidden');
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin
  perform public.save_profile_section(1,'appearance','{"display_name":"Other owner"}');
  raise exception 'Ownerless save accepted';
 exception when no_data_found then null; end;
end $$;
reset role;
select pg_temp.check_section((select display_name='Hidden changes' from public.profiles where slug='section-owner'),'Another owner changed profile');
set local role anon;
do $$ begin
 begin
  perform public.save_profile_section(1,'appearance','{}');
  raise exception 'Anonymous save accepted';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
