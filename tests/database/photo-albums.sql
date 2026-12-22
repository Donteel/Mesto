begin;
create function pg_temp.photo_check(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
create function pg_temp.photo_expect(statement text, expected text, message text) returns void language plpgsql as $$
begin
  begin execute statement; exception when others then
    if sqlstate = expected then return; end if;
    raise exception '% (expected %, got % %)', message, expected, sqlstate, sqlerrm;
  end;
  raise exception '% (unexpected success)', message;
end $$;
insert into auth.users(id,email) values
 ('b7000000-0000-4000-8000-000000000001','photo-master@mesto.test'),
 ('b7000000-0000-4000-8000-000000000002','photo-other@mesto.test');
insert into public.profiles(id,owner_id,slug,display_name,description,category_code,service_city_codes) values
 ('b7100000-0000-4000-8000-000000000001','b7000000-0000-4000-8000-000000000001','photo-master','Photo Master','Photos','other',array['haifa']),
 ('b7100000-0000-4000-8000-000000000002','b7000000-0000-4000-8000-000000000002','photo-other','Photo Other','Photos','other',array['haifa']);
insert into public.work_assets(id,profile_id,kind,object_path,byte_size,width,height)
  select ('b7200000-0000-4000-8000-00000000000' || n)::uuid,
    ('b7100000-0000-4000-8000-00000000000' || case when n = 4 then 2 else 1 end)::uuid,
    'image', 'b7200000-0000-4000-8000-00000000000' || n || '.webp', 100, 640, 480
  from generate_series(1,4) n;
insert into public.feed_post_media(id,profile_id,object_path,byte_size,width,height)
  select ('b7300000-0000-4000-8000-00000000000' || n)::uuid, 'b7100000-0000-4000-8000-000000000001',
    'b7300000-0000-4000-8000-00000000000' || n || '.webp', 100, 800, 600
  from generate_series(1,3) n;

set local role authenticated;
select set_config('request.jwt.claim.sub','b7000000-0000-4000-8000-000000000001',true);
select pg_temp.photo_expect('select 1 from public.photo_albums','42501','Album table must not be readable directly');
select pg_temp.photo_expect($q$update public.work_assets set album_id=null$q$,'42501','Direct album change denied');
select pg_temp.photo_expect($q$select public.save_photo_album('   ')$q$,'22023','Empty title rejected');
select pg_temp.photo_expect($q$select public.save_photo_album(repeat('a',61))$q$,'22023','Long title rejected');
select set_config('test.album', public.save_photo_album('  Свадебные   торты ')::text, true);
-- PGlite's clock ticks in milliseconds: keep the two albums in creation order.
select pg_sleep(0.005);
select set_config('test.empty', public.save_photo_album('Пустой')::text, true);

-- A photo arrives with its caption and album; the old two-argument call works.
select public.attach_profile_work('b7200000-0000-4000-8000-000000000001',1,' Торт на годовщину ',current_setting('test.album')::uuid);
select public.attach_profile_work('b7200000-0000-4000-8000-000000000002',2);
select pg_temp.photo_expect($q$select public.attach_profile_work('b7200000-0000-4000-8000-000000000003',3,repeat('a',201))$q$,'22023','Long caption rejected');
select pg_temp.photo_check((select caption='Торт на годовщину' from public.profile_works where asset_id='b7200000-0000-4000-8000-000000000001'),'Caption saved with the upload');
select pg_temp.photo_check(public.own_photos()#>>'{albums,0,title}'='Свадебные торты','Title spaces cleaned');
select pg_temp.photo_check(public.own_photos()#>'{albums,0,photos}'='["b7200000-0000-4000-8000-000000000001"]'::jsonb,'Photo is in its album');
select pg_temp.photo_check(jsonb_array_length(public.own_photos()->'albums')=2,'Owner sees the empty album');
select pg_temp.photo_check(public.profile_photos('photo-master') is null,'Hidden page shows no photos');
select public.publish_profile(3);
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.photo_check(jsonb_array_length(public.profile_photos('photo-master')->'albums')=1,'Visitors do not see empty albums');
select pg_temp.photo_expect('select public.own_photos()','42501','Guests have no own photos');
select pg_temp.photo_expect($q$select public.save_photo_album('Guest')$q$,'42501','Guests cannot create albums');
reset role;

-- Moving a photo is live at once and does not change the profile revision.
set local role authenticated;
select set_config('request.jwt.claim.sub','b7000000-0000-4000-8000-000000000001',true);
select public.move_photo('b7200000-0000-4000-8000-000000000002',current_setting('test.album')::uuid);
select pg_temp.photo_check(jsonb_array_length(public.profile_photos('photo-master')#>'{albums,0,photos}')=2,'Moved photo is public at once');
select pg_temp.photo_check((select revision=3 from public.profiles where slug='photo-master'),'Albums leave the revision alone');
select pg_temp.photo_expect($q$select public.move_photo('b7200000-0000-4000-8000-000000000004',null)$q$,'P0002','Cannot move the photo of another page');
select pg_temp.photo_expect($q$select public.move_photo('b7200000-0000-4000-8000-000000000001',gen_random_uuid())$q$,'P0002','Unknown album rejected');

-- Wall: photos of published posts, newest post first.
select set_config('test.post', public.create_feed_post('news','ru','',array['b7300000-0000-4000-8000-000000000001','b7300000-0000-4000-8000-000000000002']::uuid[],null,null,gen_random_uuid()),true);
select set_config('test.text', public.create_feed_post('news','ru','Новая работа',array['b7300000-0000-4000-8000-000000000003']::uuid[],null,null,gen_random_uuid()),true);
select public.change_wall_photo('b7300000-0000-4000-8000-000000000001',' Подпись ');
select pg_temp.photo_check(jsonb_array_length(public.profile_photos('photo-master')->'wall')=3,'Post photos are on the wall');
select pg_temp.photo_check(exists(select 1 from jsonb_array_elements(public.profile_photos('photo-master')->'wall') x where x->>'caption'='Подпись'),'Wall caption saved');
select public.change_wall_photo('b7300000-0000-4000-8000-000000000003','',true);
reset role;
select pg_temp.photo_check((select status='published' from public.feed_posts where short_id=current_setting('test.text')),'Post with text stays without its photo');
set local role authenticated;
select public.change_wall_photo('b7300000-0000-4000-8000-000000000001','',true);
reset role;
select pg_temp.photo_check((select status='published' from public.feed_posts where short_id=current_setting('test.post')),'Post keeps its other photo');
set local role authenticated;

-- Another master cannot touch any of it.
select set_config('request.jwt.claim.sub','b7000000-0000-4000-8000-000000000002',true);
select pg_temp.photo_expect($q$select public.save_photo_album('Mine',current_setting('test.album')::uuid)$q$,'P0002','Foreign rename denied');
select pg_temp.photo_expect($q$select public.delete_photo_album(current_setting('test.album')::uuid)$q$,'P0002','Foreign delete denied');
select pg_temp.photo_expect($q$select public.change_wall_photo('b7300000-0000-4000-8000-000000000002','',true)$q$,'P0002','Foreign wall photo denied');
select public.attach_profile_work('b7200000-0000-4000-8000-000000000004',1,'',current_setting('test.album')::uuid);
select pg_temp.photo_check((select album_id is null from public.work_assets where id='b7200000-0000-4000-8000-000000000004'),'Foreign album ignored on upload');

select set_config('request.jwt.claim.sub','b7000000-0000-4000-8000-000000000001',true);
select public.change_wall_photo('b7300000-0000-4000-8000-000000000002','',true);
reset role;
select pg_temp.photo_check((select status='deleted' from public.feed_posts where short_id=current_setting('test.post')),'Post with nothing left is removed');
set local role authenticated;

-- Deleting an album keeps its photos.
select public.delete_photo_album(current_setting('test.album')::uuid);
select pg_temp.photo_check((select count(*)=2 from public.profile_works where profile_id='b7100000-0000-4000-8000-000000000001'),'Photos stay after the album is deleted');
select pg_temp.photo_check(public.profile_photos('photo-master')->'albums'='[]'::jsonb,'Deleted album is gone for visitors');
reset role;
rollback;
