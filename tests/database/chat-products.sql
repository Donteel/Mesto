begin;
create temporary table attachment_results(label text);
grant all on attachment_results to authenticated;
create function pg_temp.attachment_assert(ok boolean,label text) returns void language plpgsql as $$begin
 if ok is distinct from true then raise exception 'FAIL: %',label;end if;
 insert into attachment_results values(label);
end$$;
create function pg_temp.attachment_expect(statement text,expected text,label text) returns void language plpgsql as $$begin
 begin execute statement;exception when others then
 if sqlstate=expected then insert into attachment_results values(label);return;end if;
 raise exception 'FAIL: % (expected %, got %)',label,expected,sqlstate;end;
 raise exception 'FAIL: % (unexpected success)',label;
end$$;
insert into auth.users(id,email) values
 ('b0000000-0000-4000-8000-000000000001','attachment-owner@mesto.test'),
 ('b0000000-0000-4000-8000-000000000002','attachment-buyer@mesto.test'),
 ('b0000000-0000-4000-8000-000000000003','attachment-other@mesto.test');
insert into public.profiles(id,owner_id,slug,display_name,description,category_code,service_country) values
 ('b1000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','attachment-seller','Seller','Products','beauty',true),
 ('b1000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000003','attachment-other','Other','Products','beauty',true);
insert into public.product_assets(id,profile_id,object_path,byte_size,width,height) values
 ('b2000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001.webp',100,640,480),
 ('b2000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002.webp',100,640,480);
insert into public.profile_products(id,profile_id,asset_id,name,description,price_agorot,position) values
 ('b3000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Original item','Description',12345,0),
 ('b3000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','Foreign item','',9900,0);
set local role authenticated;
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000001',true);
select public.publish_profile(1);
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000003',true);
select public.publish_profile(1);
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000002',true);
select pg_temp.attachment_expect($q$select public.start_chat('attachment-seller','Buyer','Buy',gen_random_uuid(),'b3000000-0000-4000-8000-000000000002')$q$,'23514','foreign product rejected');
select pg_temp.attachment_assert((select count(*)=0 from public.chat_threads),'invalid attachment rolls back thread');
select set_config('attachment.thread',public.start_chat('attachment-seller','Buyer','Buy','b4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001')::text,true);
select pg_temp.attachment_assert((select product->>'name'='Original item' and (product->>'price_agorot')::int=12345 and product->>'profile_slug'='attachment-seller' and product->>'asset_id'='b2000000-0000-4000-8000-000000000001' from public.chat_messages limit 1),'trusted product snapshot');
select public.send_chat_message(current_setting('attachment.thread')::uuid,'Second','b4000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000001');
select pg_temp.attachment_assert((select count(*)=2 from public.chat_messages where product is not null),'existing thread attachment');
select pg_temp.attachment_expect($q$select public.send_chat_message(current_setting('attachment.thread')::uuid,'Second','b4000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000002')$q$,'23505','nonce rejects different product');
select public.send_chat_message(current_setting('attachment.thread')::uuid,'Plain',gen_random_uuid());
select pg_temp.attachment_assert((select count(*)=1 from public.chat_messages where product is null),'plain messages preserved');
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000003',true);
select pg_temp.attachment_assert((select count(*)=0 from public.chat_messages),'outsider cannot read attachments');
select pg_temp.attachment_expect($q$select public.send_chat_message(current_setting('attachment.thread')::uuid,'Attack',gen_random_uuid(),'b3000000-0000-4000-8000-000000000001')$q$,'42501','outsider cannot send attachment');
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000001',true);
select public.set_chat_blocked(current_setting('attachment.thread')::uuid,true);
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000002',true);
select pg_temp.attachment_expect($q$select public.send_chat_message(current_setting('attachment.thread')::uuid,'Blocked',gen_random_uuid(),'b3000000-0000-4000-8000-000000000001')$q$,'42501','blocking applies to product messages');
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000001',true);
select public.set_chat_blocked(current_setting('attachment.thread')::uuid,false);
reset role;
update public.published_products set name='New name',price_agorot=99999 where id='b3000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000002',true);
select pg_temp.attachment_assert((select bool_and(product->>'name'='Original item') from public.chat_messages where product is not null),'snapshot survives edits');
select public.start_chat('attachment-seller','Buyer','Buy','b4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001');
select public.send_chat_message(current_setting('attachment.thread')::uuid,'Second','b4000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000001');
select pg_temp.attachment_assert((select count(*)=3 from public.chat_messages),'retry after edit is idempotent');
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000001',true);
select public.unpublish_profile();
select set_config('request.jwt.claim.sub','b0000000-0000-4000-8000-000000000002',true);
select public.send_chat_message(current_setting('attachment.thread')::uuid,'Second','b4000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000001');
select pg_temp.attachment_assert((select count(*)=3 from public.chat_messages),'retry survives product removal');
select pg_temp.attachment_expect($q$select public.send_chat_message(current_setting('attachment.thread')::uuid,'Hidden',gen_random_uuid(),'b3000000-0000-4000-8000-000000000001')$q$,'23514','hidden product rejected');
select pg_temp.attachment_assert((select count(*)=2 from public.chat_messages where product is not null),'history retains snapshots after hiding');
select count(*) attachments_passed from attachment_results;
rollback;
