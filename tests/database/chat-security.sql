begin;
create temporary table chat_results(label text);
grant all on chat_results to anon,authenticated;
create function pg_temp.chat_assert(ok boolean,label text) returns void language plpgsql as $$begin
  if ok is distinct from true then raise exception 'FAIL: %',label; end if;
  insert into chat_results values(label);
end$$;
create function pg_temp.chat_expect(statement text,expected text,label text) returns void language plpgsql as $$begin
  begin execute statement; exception when others then
    if sqlstate=expected then insert into chat_results values(label);return;end if;
    raise exception 'FAIL: % (expected %, got %)',label,expected,sqlstate;
  end; raise exception 'FAIL: % (unexpected success)',label;
end$$;
insert into auth.users(id,email) values
 ('a0000000-0000-4000-8000-000000000001','chat-owner@mesto.test'),
 ('a0000000-0000-4000-8000-000000000002','chat-customer@mesto.test'),
 ('a0000000-0000-4000-8000-000000000003','chat-outsider@mesto.test');
insert into public.profiles(id,owner_id,slug,display_name,description,city_code,category_code) values
 ('a1000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','chat-owner','Chat Owner','Services','haifa','beauty');
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
select public.publish_profile(1);
select pg_temp.chat_assert((select count(*)=1 and bool_and(team) from public.chat_threads),'first publication opens the team conversation');
reset role;
-- Team conversations are covered in team-chat.sql; keep this file about client chats.
delete from public.chat_threads where team;
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
select pg_temp.chat_expect($q$select public.start_chat('chat-owner','Self','Hello','a2000000-0000-4000-8000-000000000001')$q$,'23514','self contact rejected');
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',true);
select pg_temp.chat_expect($q$select public.start_chat('missing','Client','Hello','a2000000-0000-4000-8000-000000000001')$q$,'P0002','unknown profile rejected');
select pg_temp.chat_expect($q$select public.start_chat('chat-owner','X','Hello','a2000000-0000-4000-8000-000000000001')$q$,'23514','short name rejected');
select pg_temp.chat_expect($q$select public.start_chat('chat-owner','Client','   ','a2000000-0000-4000-8000-000000000001')$q$,'23514','empty message rejected without empty thread');
select pg_temp.chat_assert((select count(*)=0 from public.chat_threads),'failed initial message rolls back thread');
select set_config('chat.test.thread',public.start_chat('chat-owner','Client','שלום <script>','a2000000-0000-4000-8000-000000000001')::text,true);
select pg_temp.chat_assert((select count(*)=1 from public.chat_threads),'customer sees own thread');
select pg_temp.chat_assert(public.start_chat('chat-owner','Client','שלום <script>','a2000000-0000-4000-8000-000000000001')=current_setting('chat.test.thread')::uuid,'initial send idempotent');
select pg_temp.chat_assert((select count(*)=1 from public.chat_messages),'retry did not duplicate message');
select pg_temp.chat_expect($q$select public.start_chat('chat-owner','Client',null,'a2000000-0000-4000-8000-000000000001')$q$,'23514','retry still validates message');
select pg_temp.chat_expect($q$select public.send_chat_message(current_setting('chat.test.thread')::uuid,'Changed','a2000000-0000-4000-8000-000000000001')$q$,'23505','nonce cannot be reused for another body');
select pg_temp.chat_expect($q$insert into public.chat_messages(thread_id,sender_id,nonce,body) values(current_setting('chat.test.thread')::uuid,'a0000000-0000-4000-8000-000000000001',gen_random_uuid(),'Spoof')$q$,'42501','direct sender spoof denied');
select pg_temp.chat_expect($q$update public.chat_threads set professional_read_id=999$q$,'42501','direct read-marker edit denied');
select pg_temp.chat_expect($q$delete from public.chat_messages$q$,'42501','direct message deletion denied');
select pg_temp.chat_assert(public.chat_unread_count()=0,'sender has no unread');
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000003',true);
select pg_temp.chat_assert((select count(*)=0 from public.chat_threads),'outsider sees no thread');
select pg_temp.chat_assert((select count(*)=0 from public.chat_messages),'outsider sees no messages');
reset role;
insert into public.account_roles(user_id,role) values('a0000000-0000-4000-8000-000000000003','admin');
set local role authenticated;
select pg_temp.chat_assert((select count(*)=0 from public.chat_messages m where not exists(select 1 from public.chat_threads t where t.id=m.thread_id and t.team)),'administrator has no blanket access to private chats');
select pg_temp.chat_assert((select count(*)=0 from public.list_chat_threads()),'list scoped to caller');
select pg_temp.chat_expect($q$select public.send_chat_message(current_setting('chat.test.thread')::uuid,'Attack',gen_random_uuid())$q$,'42501','outsider cannot send');
select pg_temp.chat_expect($q$select public.set_chat_blocked(current_setting('chat.test.thread')::uuid,true)$q$,'42501','outsider cannot block');
select pg_temp.chat_expect($q$select public.mark_chat_read(current_setting('chat.test.thread')::uuid,1)$q$,'42501','outsider cannot mark read');
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
select pg_temp.chat_assert(public.chat_unread_count()=1,'recipient unread count');
select pg_temp.chat_assert((select label='Client' and unread_count=1 and is_professional from public.list_chat_threads()),'list exposes customer name without email');
select public.mark_chat_read(current_setting('chat.test.thread')::uuid,(select max(id) from public.chat_messages));
select pg_temp.chat_assert(public.chat_unread_count()=0,'mark read clears unread');
select pg_temp.chat_expect($q$select public.mark_chat_read(current_setting('chat.test.thread')::uuid,999999)$q$,'23514','cannot mark unseen future messages');
select public.set_chat_blocked(current_setting('chat.test.thread')::uuid,true);
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',true);
select pg_temp.chat_expect($q$select public.send_chat_message(current_setting('chat.test.thread')::uuid,'Blocked',gen_random_uuid())$q$,'42501','recipient block prevents send');
select public.set_chat_blocked(current_setting('chat.test.thread')::uuid,false);
select pg_temp.chat_expect($q$select public.send_chat_message(current_setting('chat.test.thread')::uuid,'Still blocked',gen_random_uuid())$q$,'42501','cannot lift other participants block');
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
select public.set_chat_blocked(current_setting('chat.test.thread')::uuid,false);
select public.send_chat_message(current_setting('chat.test.thread')::uuid,'Ответ',gen_random_uuid());
select public.unpublish_profile();
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',true);
select public.send_chat_message(current_setting('chat.test.thread')::uuid,'Existing conversation',gen_random_uuid());
select pg_temp.chat_assert((select count(*)=3 from public.chat_messages),'existing dialogue survives hidden profile');
select pg_temp.chat_expect($q$select public.start_chat('chat-owner','Client','New',gen_random_uuid())$q$,'P0002','hidden profile cannot start contact');
select pg_temp.chat_expect($q$select public.send_chat_message(current_setting('chat.test.thread')::uuid,repeat('x',2001),gen_random_uuid())$q$,'23514','long message rejected');
reset role;
insert into public.chat_messages(thread_id,sender_id,nonce,body)
  select current_setting('chat.test.thread')::uuid,'a0000000-0000-4000-8000-000000000002',gen_random_uuid(),'Rate fixture' from generate_series(1,8);
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',true);
select pg_temp.chat_expect($q$select public.send_chat_message(current_setting('chat.test.thread')::uuid,'Rate',gen_random_uuid())$q$,'P0001','minute rate limit enforced in DB');
select pg_temp.chat_assert((select count(*)=0 from public.list_chat_threads(2)),'list pagination bounded');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.chat_expect($q$select * from public.chat_messages$q$,'42501','anonymous messages denied');
select pg_temp.chat_expect($q$select * from public.chat_threads$q$,'42501','anonymous threads denied');
select pg_temp.chat_expect($q$select public.chat_unread_count()$q$,'42501','anonymous unread RPC denied');
reset role;
select count(*)::int as chat_passed from chat_results;
rollback;
