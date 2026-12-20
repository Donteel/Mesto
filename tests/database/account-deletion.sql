-- Deleting an auth user (what the "delete my account" button does through the
-- Auth admin API) must remove everything that belongs to that user and must not
-- be blocked by any foreign key, while other accounts stay intact.
begin;
create temporary table deletion_results(label text);
create function pg_temp.deletion_assert(ok boolean,label text) returns void language plpgsql as $$begin
 if ok is distinct from true then raise exception 'FAIL: %',label;end if;
 insert into deletion_results values(label);
end$$;
insert into auth.users(id,email) values
 ('c0000000-0000-4000-8000-000000000001','deletion-seller@mesto.test'),
 ('c0000000-0000-4000-8000-000000000002','deletion-buyer@mesto.test'),
 ('c0000000-0000-4000-8000-000000000003','deletion-other@mesto.test');
insert into public.profiles(id,owner_id,slug,display_name,description,category_code,service_country) values
 ('c1000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','deletion-seller','Seller','Products','beauty',true),
 ('c1000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000003','deletion-other','Other','Products','beauty',true);
insert into public.profile_assets(id,profile_id,kind,object_path,byte_size,width,height) values
 ('c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','avatar','c2000000-0000-4000-8000-000000000001.webp',100,128,128),
 ('c2000000-0000-4000-8000-000000000002','c1000000-0000-4000-8000-000000000001','cover','c2000000-0000-4000-8000-000000000002.webp',100,1600,900);
update public.profiles set avatar_asset_id='c2000000-0000-4000-8000-000000000001',cover_asset_id='c2000000-0000-4000-8000-000000000002'
 where id='c1000000-0000-4000-8000-000000000001';
insert into public.product_assets(id,profile_id,object_path,byte_size,width,height) values
 ('c3000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000001.webp',100,640,480);
insert into public.profile_products(id,profile_id,asset_id,name,description,price_agorot,position) values
 ('c4000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000001','Item','Description',12345,0);
insert into public.account_avatar_assets(id,owner_id,byte_size,width,height) values
 ('c5000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000002',100,512,512),
 ('c5000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000001',100,512,512);
set local role authenticated;
select set_config('request.jwt.claim.sub','c0000000-0000-4000-8000-000000000001',true);
select public.save_account_identity(0,'Seller person','c5000000-0000-4000-8000-000000000002',true);
select public.publish_profile((select revision from public.profiles where slug='deletion-seller'));
select set_config('request.jwt.claim.sub','c0000000-0000-4000-8000-000000000003',true);
select public.publish_profile(1);
select set_config('request.jwt.claim.sub','c0000000-0000-4000-8000-000000000002',true);
select public.save_account_identity(0,'Buyer','c5000000-0000-4000-8000-000000000001',true);
select set_config('deletion.thread',public.start_chat('deletion-seller','Buyer','Hello','c6000000-0000-4000-8000-000000000001','c4000000-0000-4000-8000-000000000001')::text,true);
select public.start_chat('deletion-other','Buyer','Hi other','c6000000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub','c0000000-0000-4000-8000-000000000001',true);
select public.send_chat_message(current_setting('deletion.thread')::uuid,'Reply','c6000000-0000-4000-8000-000000000003');
reset role;
select pg_temp.deletion_assert((select count(*)=1 from public.published_profiles where slug='deletion-seller'),'seller published before deletion');
select pg_temp.deletion_assert((select count(*)=2 from public.chat_messages where thread_id=current_setting('deletion.thread')::uuid),'chat exists before deletion');

select private.team_post('c1000000-0000-4000-8000-000000000001','Welcome',null);
select public.prepare_account_deletion('c0000000-0000-4000-8000-000000000001');
delete from auth.users where id='c0000000-0000-4000-8000-000000000001';
select pg_temp.deletion_assert((select count(*)=0 from public.profiles where owner_id='c0000000-0000-4000-8000-000000000001'),'seller profile removed');
select pg_temp.deletion_assert((select count(*)=0 from public.published_profiles where slug='deletion-seller'),'seller public page removed');
select pg_temp.deletion_assert((select count(*)=0 from public.profile_assets where profile_id='c1000000-0000-4000-8000-000000000001'),'seller profile images removed');
select pg_temp.deletion_assert((select count(*)=0 from public.product_assets where profile_id='c1000000-0000-4000-8000-000000000001'),'seller product images removed');
select pg_temp.deletion_assert((select count(*)=0 from public.published_products where profile_slug='deletion-seller'),'seller public products removed');
select pg_temp.deletion_assert((select count(*)=0 from public.account_identities where user_id='c0000000-0000-4000-8000-000000000001'),'seller identity removed');
select pg_temp.deletion_assert((select count(*)=0 from public.account_avatar_assets where owner_id='c0000000-0000-4000-8000-000000000001'),'seller account photo removed');
select pg_temp.deletion_assert((select professional_id is null and profile_id is null and customer_id='c0000000-0000-4000-8000-000000000002'
  from public.chat_threads where id=current_setting('deletion.thread')::uuid),'buyer keeps the chat with the deleted seller');
select pg_temp.deletion_assert((select count(*)=2 and count(*) filter (where sender_id is null)=1 from public.chat_messages
  where thread_id=current_setting('deletion.thread')::uuid),'chat history stays, seller side anonymous');
select pg_temp.deletion_assert((select count(*)=0 from public.chat_threads where team and professional_id is null),'seller team chat removed');
set local role authenticated;
select set_config('request.jwt.claim.sub','c0000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.send_chat_message(current_setting('deletion.thread')::uuid,'Anyone?','c6000000-0000-4000-8000-000000000009');
   raise exception 'FAIL: wrote to a deleted account';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','c0000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.send_chat_message(current_setting('deletion.thread')::uuid,'Stranger','c6000000-0000-4000-8000-000000000010');
   raise exception 'FAIL: stranger wrote into a half-empty chat';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.deletion_assert(true,'nobody can write into a chat with a deleted account');
select pg_temp.deletion_assert((select count(*)=1 from public.published_profiles where slug='deletion-other'),'other specialist untouched');
select pg_temp.deletion_assert((select count(*)=1 from public.chat_threads where profile_slug='deletion-other' and not team),'buyer chat with other specialist untouched');
select pg_temp.deletion_assert((select count(*)=1 from public.account_identities where user_id='c0000000-0000-4000-8000-000000000002'),'buyer identity untouched');

select public.prepare_account_deletion('c0000000-0000-4000-8000-000000000002');
delete from auth.users where id='c0000000-0000-4000-8000-000000000002';
select pg_temp.deletion_assert((select count(*)=0 from public.chat_threads where id=current_setting('deletion.thread')::uuid),'chat with both sides gone removed');
select pg_temp.deletion_assert((select customer_id is null and professional_id='c0000000-0000-4000-8000-000000000003'
  from public.chat_threads where profile_slug='deletion-other' and not team),'other specialist keeps the chat with the deleted buyer');
select pg_temp.deletion_assert((select count(*)=0 from public.account_avatar_assets where owner_id='c0000000-0000-4000-8000-000000000002'),'buyer account photo removed');
select pg_temp.deletion_assert((select count(*)=1 from public.profiles where owner_id='c0000000-0000-4000-8000-000000000003'),'other profile still present');
select count(*)::int as deletion_passed from deletion_results;
rollback;
