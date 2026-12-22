begin;
create temporary table portfolio_results(label text);
grant all on portfolio_results to anon,authenticated;
create function pg_temp.work_assert(ok boolean,label text) returns void language plpgsql as $$begin
  if ok is distinct from true then raise exception 'FAIL: %',label; end if;
  insert into portfolio_results values(label);
end$$;
create function pg_temp.work_expect(statement text,expected text,label text) returns void language plpgsql as $$begin
  begin execute statement; exception when others then
    if sqlstate=expected then insert into portfolio_results values(label);return;end if;
    raise exception 'FAIL: % (expected %, got %)',label,expected,sqlstate;
  end;
  raise exception 'FAIL: % (unexpected success)',label;
end$$;
insert into auth.users(id,email,raw_user_meta_data) values
 ('90000000-0000-4000-8000-000000000001','work-security-a@mesto.test','{}'),
 ('90000000-0000-4000-8000-000000000002','work-security-b@mesto.test','{}');
insert into public.profiles(id,owner_id,slug,display_name,description,city_code,category_code) values
 ('91000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','work-security-a','Work A','Work fixture','tel-aviv','beauty'),
 ('91000000-0000-4000-8000-000000000002','90000000-0000-4000-8000-000000000002','work-security-b','Work B','Work fixture','tel-aviv','beauty');
insert into public.work_assets(id,profile_id,kind,object_path,byte_size,width,height) values
 ('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001','image','92000000-0000-4000-8000-000000000001.webp',100,640,480),
 ('92000000-0000-4000-8000-000000000002','91000000-0000-4000-8000-000000000002','image','92000000-0000-4000-8000-000000000002.webp',100,640,480);
set local role authenticated;
select set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select pg_temp.work_expect($q$select public.attach_profile_work('92000000-0000-4000-8000-000000000002',1)$q$,'42501','cannot attach another owners media');
select public.attach_profile_work('92000000-0000-4000-8000-000000000001',1);
select pg_temp.work_assert((select revision=2 from public.profiles where slug='work-security-a'),'attach increments shared profile revision');
select pg_temp.work_expect($q$select public.change_profile_work('92000000-0000-4000-8000-000000000001',1,'stale')$q$,'40001','caption revision conflict');
select pg_temp.work_expect($q$update public.profiles set works_revision=999$q$,'42501','works counter is server controlled');
select pg_temp.work_expect($q$insert into public.profile_works(profile_id,asset_id,position) values('91000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000002',1)$q$,'42501','direct draft insertion denied');
select pg_temp.work_assert((select count(*)=1 from public.work_assets),'only own asset metadata readable');
select pg_temp.work_expect($q$select private.publish_profile(2)$q$,'42501','internal publication implementation not callable');
select public.change_profile_work('92000000-0000-4000-8000-000000000001',2,'Published caption');
select public.publish_profile(3);
select public.change_profile_work('92000000-0000-4000-8000-000000000001',3,'Draft caption');
select pg_temp.work_assert((select caption='Published caption' from public.published_works where profile_slug='work-security-a'),'caption draft does not change snapshot');
select public.change_profile_work('92000000-0000-4000-8000-000000000001',4,'',true);
select pg_temp.work_assert((select count(*)=0 from public.profile_works),'remove only affects draft');
reset role;
select pg_temp.work_expect($q$delete from public.work_assets where id='92000000-0000-4000-8000-000000000001'$q$,'23503','published reference protects stored media');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{"role":"anon"}',true);
select pg_temp.work_assert((select count(*)=1 from public.published_works where profile_slug='work-security-a'),'anon reads published works');
select pg_temp.work_assert(private.can_read_work_file('92000000-0000-4000-8000-000000000001.webp'),'published file readable');
select pg_temp.work_expect($q$select * from public.work_assets$q$,'42501','anonymous private metadata denied');
select pg_temp.work_expect($q$select public.attach_profile_work('92000000-0000-4000-8000-000000000001',5)$q$,'42501','anonymous mutation denied');
select pg_temp.work_expect($q$select profile_id from public.published_works$q$,'42703','snapshot has no private profile id');
set local role authenticated;
select set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select pg_temp.work_expect($q$select public.change_profile_work('92000000-0000-4000-8000-000000000001',1,'intruder')$q$,'42501','another owner cannot edit caption');
select set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select public.publish_profile(5);
select pg_temp.work_assert((select count(*)=0 from public.published_works where profile_slug='work-security-a'),'republish removes deleted work snapshot');
reset role;
delete from public.work_assets where id='92000000-0000-4000-8000-000000000001';
insert into public.work_assets(id,profile_id,kind,object_path,byte_size,width,height,duration_seconds)
 select md5('work-video-'||n)::uuid,'91000000-0000-4000-8000-000000000001','video',md5('work-video-'||n)::uuid::text||'.mp4',100,640,480,1 from generate_series(1,4)n;
insert into public.work_assets(id,profile_id,kind,object_path,byte_size,width,height)
 select md5('work-image-'||n)::uuid,'91000000-0000-4000-8000-000000000001','image',md5('work-image-'||n)::uuid::text||'.webp',100,640,480 from generate_series(1,98)n;
set local role authenticated;
do $$declare i integer;r bigint;begin
  for i in 1..3 loop select revision into r from public.profiles where slug='work-security-a';perform public.attach_profile_work(md5('work-video-'||i)::uuid,r);end loop;
end$$;
select pg_temp.work_expect($q$select public.attach_profile_work(md5('work-video-4')::uuid,(select revision from public.profiles where slug='work-security-a'))$q$,'23514','fourth video rejected');
do $$declare i integer;r bigint;begin
  for i in 1..97 loop select revision into r from public.profiles where slug='work-security-a';perform public.attach_profile_work(md5('work-image-'||i)::uuid,r);end loop;
end$$;
select pg_temp.work_expect($q$select public.attach_profile_work(md5('work-image-98')::uuid,(select revision from public.profiles where slug='work-security-a'))$q$,'23514','hundred-and-first work rejected');
select public.publish_profile((select revision from public.profiles where slug='work-security-a'));
select pg_temp.work_assert((select count(*)=100 from public.published_works where profile_slug='work-security-a'),'whole work gallery published atomically');
select public.unpublish_profile();
select pg_temp.work_assert((select count(*)=0 from public.published_works where profile_slug='work-security-a'),'unpublish cascades portfolio snapshot');
select pg_temp.work_assert((select count(*)=100 from public.profile_works),'unpublish retains draft gallery');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{"role":"anon"}',true);
select pg_temp.work_assert(not private.can_read_work_file(md5('work-video-1')::uuid::text||'.mp4'),'unpublished video inaccessible');
select pg_temp.work_assert(not private.can_read_work_file(md5('work-video-1')::uuid::text||'-poster.webp'),'unpublished poster inaccessible');
set local role authenticated;
select set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
create temporary table work_order as select array_agg(asset_id order by position desc, asset_id desc) ids from public.profile_works;
grant all on work_order to authenticated;
select pg_temp.work_expect($q$select public.reorder_profile_works((select ids[1:99] from work_order),(select revision from public.profiles where slug='work-security-a'))$q$,'23514','reorder must name every work');
select pg_temp.work_expect($q$select public.reorder_profile_works((select ids[1:99]||ids[1] from work_order),(select revision from public.profiles where slug='work-security-a'))$q$,'23514','reorder rejects duplicates');
select pg_temp.work_expect($q$select public.reorder_profile_works((select ids from work_order),1)$q$,'40001','reorder revision conflict');
select public.reorder_profile_works((select ids from work_order),(select revision from public.profiles where slug='work-security-a'));
select pg_temp.work_assert((select array_agg(asset_id order by position)=(select ids from work_order) from public.profile_works),'reorder saves the new order');
select set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"90000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select pg_temp.work_expect($q$select public.reorder_profile_works((select ids from work_order),(select revision from public.profiles where slug='work-security-b'))$q$,'23514','another owner cannot reorder');
reset role;
select pg_temp.work_assert(not (select public from storage.buckets where id='profile-works'),'work bucket private');
select pg_temp.work_assert((select bool_and(relrowsecurity) from pg_class where oid in('public.work_assets'::regclass,'public.profile_works'::regclass,'public.published_works'::regclass)),'portfolio RLS enabled');
select count(*)::int as portfolio_passed from portfolio_results;
rollback;
