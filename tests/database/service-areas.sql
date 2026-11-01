begin;
create temporary table area_results(label text);
grant all on area_results to anon,authenticated;
create function pg_temp.area_assert(ok boolean,label text) returns void language plpgsql as $$begin
  if ok is distinct from true then raise exception 'FAIL: %',label; end if;
  insert into area_results values(label);
end$$;
create function pg_temp.area_expect(statement text,expected text,label text) returns void language plpgsql as $$begin
  begin execute statement; exception when others then
    if sqlstate=expected then insert into area_results values(label);return;end if;
    raise exception 'FAIL: % (expected %, got %)',label,expected,sqlstate;
  end; raise exception 'FAIL: % (unexpected success)',label;
end$$;
select pg_temp.area_assert((select count(*)>=1249 from public.cities),'full locality list');
select pg_temp.area_assert((select count(*)=7 from public.service_regions),'seven regions');
select pg_temp.area_assert((select region_code='haifa' from public.cities where code='haifa'),'legacy city code retained');
select pg_temp.area_assert(not exists(select 1 from public.cities where region_code is null),'all localities assigned');
insert into auth.users(id,email) values
 ('b0000000-0000-4000-8000-000000000001','area-owner@mesto.test'),
 ('b0000000-0000-4000-8000-000000000002','area-other@mesto.test');
insert into public.profiles(owner_id,slug,display_name,description,city_code,category_code)
 values('b0000000-0000-4000-8000-000000000001','area-owner','Area test','Services','haifa','beauty');
set local role authenticated;
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000001',true);
select public.publish_profile(1);
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('Area test','haifa',null)),'legacy city is normalized into initial service area');
select pg_temp.area_assert((select count(*)=0 from public.search_catalog('Area test','il-7600',null)),'no implicit nearby coverage');
update public.profiles set service_city_codes=array['il-7600','il-9100'],service_region_codes=array['south'];
select pg_temp.area_assert((select revision=2 from public.profiles),'areas increment revision');
select pg_temp.area_assert((select count(*)=0 from public.search_catalog('Area test','il-7600',null)),'draft changes stay private');
select pg_temp.area_expect($q$select public.publish_profile(1)$q$,'40001','stale publication rejected');
select public.publish_profile(2);
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('Area test','il-7600',null)),'explicit city covered');
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('Area test','il-9100',null)),'multiple cities covered');
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('Area test','beer-sheva',null)),'whole region covers city');
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('Area test','zone-north',null)),'zone finds explicit cities');
select pg_temp.area_assert((select count(*)=0 from public.search_catalog('Area test','zone-haifa',null)),'removed legacy city no longer affects search');
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('Area test','zone-south',null)),'zone finds region coverage');
select pg_temp.area_assert((select count(*)=0 from public.search_catalog('Area test','jerusalem',null)),'unselected city excluded');
select pg_temp.area_expect($q$update public.profiles set service_city_codes=array['missing']$q$,'23514','invalid city rejected at DB boundary');
select pg_temp.area_expect($q$update public.profiles set service_region_codes=array['missing']$q$,'23514','invalid zone rejected');
select pg_temp.area_expect($q$update public.profiles set service_city_codes=array['haifa','haifa']$q$,'23514','duplicate cities rejected');
select pg_temp.area_expect($q$update public.profiles set service_city_codes=array[null]::text[]$q$,'23514','null city rejected');
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000002',true);
update public.profiles set service_country=true where slug='area-owner';
select pg_temp.area_assert((select count(*)=0 from public.profiles),'other owner cannot access draft');
select pg_temp.area_expect($q$update public.published_profiles set service_country=true$q$,'42501','direct public coverage edit denied');
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000001',true);
update public.profiles set service_country=true;
select public.publish_profile(3);
set local role anon;
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('Area test','jerusalem',null)),'country covers distant city');
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('Area test','zone-jerusalem',null)),'country covers zone');
select pg_temp.area_assert((select count(*)=0 from public.search_catalog('Area test','missing',null)),'unknown city excluded even with country');
select pg_temp.area_assert((select count(*)=0 from public.search_catalog('Area test','haifa','cleaning')),'category combined with area');
select pg_temp.area_expect($q$select * from public.profiles$q$,'42501','anonymous cannot read private areas');
set local role authenticated;
select public.unpublish_profile();
select pg_temp.area_assert((select count(*)=0 from public.search_catalog('Area test','haifa',null)),'hide removes area search result');
reset role;
-- New profiles need only a service territory, including region/country-only work.
insert into public.profiles(owner_id,slug,display_name,description,category_code,service_region_codes)
 values('b0000000-0000-4000-8000-000000000002','area-no-city','No city','Services','beauty',array['north']);
set local role authenticated;
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000002',true);
select public.publish_profile(1);
select pg_temp.area_assert((select city_code is null from public.published_profiles where slug='area-no-city'),'publish with no standalone city');
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('No city','il-7600',null)),'region-only profile found in city');
update public.profiles set service_region_codes='{}', service_country=true where slug='area-no-city';
select public.publish_profile(2);
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('No city','jerusalem',null)),'country-only profile found');
update public.profiles set service_country=false,service_city_codes=array['il-2600'] where slug='area-no-city';
select public.publish_profile(3);
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('No city','il-2600',null)),'city territory without standalone city');
update public.profiles set service_city_codes='{}' where slug='area-no-city';
select pg_temp.area_expect($q$select public.publish_profile(4)$q$,'23514','empty service territory cannot publish');
select pg_temp.area_assert((select count(*)=1 from public.search_catalog('No city','il-2600',null)),'rejected empty draft keeps previous public territory');
reset role;
select count(*)::int as areas_passed from area_results;
rollback;
