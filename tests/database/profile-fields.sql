begin;
create function pg_temp.check_fields(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email) values
 ('a7000000-0000-4000-8000-000000000001','fields@mesto.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000001',true);
insert into public.profiles(slug,display_name,description,category_code,service_country,phone,extra_category_codes)
 values('fields-owner','Fields owner','Описание','beauty',true,'+972501234567',array['beauty','manicure','manicure']);
select pg_temp.check_fields((select extra_category_codes=array['manicure'] from public.profiles),
  'Extra categories drop the main one and duplicates');
do $$ begin
  begin
    update public.profiles set extra_category_codes=array['no-such-category'];
    raise exception 'Unknown extra category accepted';
  exception when sqlstate '23503' then null; end;
end $$;
select public.publish_profile((select revision from public.profiles));
select pg_temp.check_fields((select extra_category_codes=array['manicure'] from public.published_profiles where slug='fields-owner'),
  'Publishing copies extra categories');
select pg_temp.check_fields(exists(select 1 from public.search_catalog('', null, 'manicure') where slug='fields-owner'),
  'Catalog finds a master by an extra category');
select public.save_profile_section((select revision from public.profiles),'hours','{"working_hours":null,"by_appointment":true}');
select pg_temp.check_fields((select by_appointment from public.published_profiles where slug='fields-owner'),
  'Hours save publishes "by appointment"');
select public.save_profile_section((select revision from public.profiles),'appearance',
  '{"display_name":"Fields owner","description":"Описание","description_extra":"תיאור בעברית","slug":"fields-owner","theme_color":"#245C46"}');
select pg_temp.check_fields((select description_extra='תיאור בעברית' from public.published_profiles where slug='fields-owner'),
  'Appearance save publishes the second-language about');
select pg_temp.check_fields(exists(select 1 from public.search_catalog('בעברית') where slug='fields-owner'),
  'Second-language about is searchable');
select public.save_profile_section((select revision from public.profiles),'catalog','{"category_code":"beauty","extra_category_codes":[]}');
select pg_temp.check_fields((select extra_category_codes='{}' from public.published_profiles where slug='fields-owner'),
  'Catalog save publishes extra categories');
select pg_temp.check_fields(public.profile_pending_sections()='{}'::text[], 'Nothing stays pending');
rollback;
