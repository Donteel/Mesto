begin;
create temporary table product_results(label text);
grant all on product_results to anon,authenticated;
create function pg_temp.product_assert(ok boolean,label text) returns void language plpgsql as $$begin
 if ok is distinct from true then raise exception 'FAIL: %',label; end if;
 insert into product_results values(label);
end$$;
create function pg_temp.product_expect(statement text,expected text,label text) returns void language plpgsql as $$begin
 begin execute statement; exception when others then
  if sqlstate=expected then insert into product_results values(label);return;end if;
  raise exception 'FAIL: % (expected %, got %)',label,expected,sqlstate;
 end;
 raise exception 'FAIL: % (unexpected success)',label;
end$$;
insert into auth.users(id,email) values
 ('a0000000-0000-4000-8000-000000000001','product-a@mesto.test'),
 ('a0000000-0000-4000-8000-000000000002','product-b@mesto.test');
insert into public.profiles(id,owner_id,slug,display_name,description,category_code,service_country) values
 ('a1000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','product-test-a','AA','Products','beauty',true),
 ('a1000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000002','product-test-b','BB','Products','beauty',true);
insert into public.product_assets(id,profile_id,object_path,byte_size,width,height) values
 ('a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001.webp',100,640,480),
 ('a2000000-0000-4000-8000-000000000002','a1000000-0000-4000-8000-000000000002','a2000000-0000-4000-8000-000000000002.webp',100,640,480);
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
select pg_temp.product_assert((select count(*)=1 from public.product_assets),'only own assets');
select pg_temp.product_expect($q$select public.save_product(null,1,'Item','Description',12345,'a2000000-0000-4000-8000-000000000002')$q$,'42501','foreign image rejected');
select public.save_product(null,1,'Item','Description',12345,'a2000000-0000-4000-8000-000000000001');
select pg_temp.product_assert((select revision=2 from public.profiles where slug='product-test-a'),'product changes revision');
select pg_temp.product_expect($q$select public.save_product(null,1,'Item','Description',12345,'a2000000-0000-4000-8000-000000000001')$q$,'40001','stale product revision rejected');
select pg_temp.product_expect($q$select public.save_product(null,2,' ','Description',12345,'a2000000-0000-4000-8000-000000000001')$q$,'23514','empty name rejected');
select pg_temp.product_expect($q$select public.save_product(null,2,'Item','Description',-1,'a2000000-0000-4000-8000-000000000001')$q$,'23514','negative price rejected');
select pg_temp.product_expect($q$insert into public.profile_products(id,profile_id,asset_id,name,description,price_agorot,position) values(gen_random_uuid(),'a1000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','x','',0,1)$q$,'42501','direct write denied');
select pg_temp.product_assert(not private.can_read_product_file('a2000000-0000-4000-8000-000000000002.webp'),'foreign file denied');
select public.publish_profile(2);
select pg_temp.product_assert((select price_agorot=12345 from public.published_products where profile_slug='product-test-a'),'exact published price');
select public.save_product((select id from public.profile_products limit 1),2,'Changed','New',999,'a2000000-0000-4000-8000-000000000001');
select pg_temp.product_assert((select name='Item' from public.published_products where profile_slug='product-test-a'),'pending edits do not leak');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.product_assert((select count(*)=1 from public.published_products where profile_slug='product-test-a'),'anonymous public catalog readable');
select pg_temp.product_assert(private.can_read_product_file('a2000000-0000-4000-8000-000000000001.webp'),'published photo readable');
select pg_temp.product_expect($q$select * from public.profile_products$q$,'42501','anonymous draft denied');
select pg_temp.product_expect($q$select * from public.product_assets$q$,'42501','anonymous asset metadata denied');
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',true);
select pg_temp.product_assert((select count(*)=0 from public.profile_products),'foreign draft invisible');
select pg_temp.product_expect($q$select public.remove_product((select id from public.published_products where profile_slug='product-test-a'),1)$q$,'42501','foreign delete denied');
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
select public.remove_product((select id from public.profile_products limit 1),3);
select pg_temp.product_assert((select count(*)=0 from public.profile_products),'remove draft product');
reset role;
select pg_temp.product_expect($q$delete from public.product_assets where id='a2000000-0000-4000-8000-000000000001'$q$,'23503','published photo retained');
set local role authenticated;
select public.publish_profile(4);
select pg_temp.product_assert((select count(*)=0 from public.published_products where profile_slug='product-test-a'),'empty catalog published');
select public.save_product(null,4,'Again','',0,'a2000000-0000-4000-8000-000000000001');
select public.publish_profile(5);
select pg_temp.product_expect($q$select public.publish_profile(4)$q$,'40001','stale publication rejected');
select pg_temp.product_assert((select count(*)=1 from public.published_products where profile_slug='product-test-a'),'failed publication retains catalog');
do $$declare i integer;r bigint;begin
 for i in 1..49 loop
  select revision into r from public.profiles where slug='product-test-a';
  perform public.save_product(null,r,'Limit item','',100,'a2000000-0000-4000-8000-000000000001');
 end loop;
end$$;
select pg_temp.product_expect($q$select public.save_product(null,(select revision from public.profiles where slug='product-test-a'),'Too many','',100,'a2000000-0000-4000-8000-000000000001')$q$,'23514','fifty first product rejected');
select public.unpublish_profile();
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.product_assert((select count(*)=0 from public.published_products where profile_slug='product-test-a'),'hiding removes catalog');
select pg_temp.product_assert(not private.can_read_product_file('a2000000-0000-4000-8000-000000000001.webp'),'hidden photo denied');
reset role;
insert into public.account_roles(user_id,role) values('a0000000-0000-4000-8000-000000000002','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
select public.publish_profile((select revision from public.profiles where slug='product-test-a'));
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',true);
select public.admin_unpublish_profile('a1000000-0000-4000-8000-000000000001');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.product_assert((select count(*)=0 from public.published_products where profile_slug='product-test-a'),'moderation removes products');
select pg_temp.product_assert(not private.can_read_product_file('a2000000-0000-4000-8000-000000000001.webp'),'moderated photo denied');
reset role;
select pg_temp.product_assert(not (select public from storage.buckets where id='profile-products'),'bucket private');
select count(*)::int as products_passed from product_results;
rollback;
