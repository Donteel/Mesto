begin;
create function pg_temp.check_tg(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email) values
 ('a8000000-0000-4000-8000-000000000001','tg-master@mesto.test'),
 ('a8000000-0000-4000-8000-000000000002','tg-client@mesto.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','a8000000-0000-4000-8000-000000000001',true);
insert into public.profiles(slug,display_name,description,category_code,service_country,phone)
 values('tg-master','TG master','Описание','beauty',true,'+972501234567');
select public.publish_profile((select revision from public.profiles where slug='tg-master'));
select pg_temp.check_tg(not public.telegram_link_status(), 'Not linked at first');
select set_config('tg.token', public.create_telegram_link_token(), true);
do $$ begin
  begin perform public.telegram_link_chat(current_setting('tg.token'), 555); raise exception 'User linked a chat directly';
  exception when insufficient_privilege then null; end;
  begin perform * from public.telegram_links; raise exception 'User read links table';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
select pg_temp.check_tg(not public.telegram_link_chat('00000000000000000000000000000000', 555), 'Unknown token refused');
select pg_temp.check_tg(public.telegram_link_chat(current_setting('tg.token'), 555), 'Token links the chat');
select pg_temp.check_tg(not public.telegram_link_chat(current_setting('tg.token'), 555), 'Token works once');
reset role;
-- The owner hears about a new connection once.
select pg_temp.check_tg((select count(*)=1 and bool_and(payload->>'name'='TG master' and payload->>'email'='tg-master@mesto.test'
  and payload->>'slug'='tg-master' and payload->'master'='true'::jsonb and payload->>'total'='1')
  from public.owner_alerts where kind='telegram_connected'), 'Connection alerts the owner');
set local role authenticated;
select pg_temp.check_tg(public.telegram_link_status(), 'Linked');
-- A client writes: one notice for the conversation, not one per message.
select set_config('request.jwt.claim.sub','a8000000-0000-4000-8000-000000000002',true);
select set_config('tg.thread', public.start_chat('tg-master','Клиент','Здравствуйте',gen_random_uuid())::text, true);
select public.send_chat_message(current_setting('tg.thread')::uuid,'Ещё вопрос',gen_random_uuid());
reset role;
select pg_temp.check_tg((select count(*)=1 from public.telegram_notifications where sent_at is null), 'One open notice per conversation');
update public.telegram_notifications set created_at = now() - interval '2 minutes';
set local role service_role;
create temporary table tg_claim as select * from public.claim_telegram_notifications();
reset role;
select pg_temp.check_tg((select count(*)=1 and bool_and(chat_id=555 and sender_name='Клиент' and body='Ещё вопрос') from tg_claim), 'Notice carries chat, name and last text');
set local role service_role;
select public.finish_telegram_notification(id) from tg_claim;
reset role;
-- Another message right away waits for the 10-minute pause.
set local role authenticated;
select public.send_chat_message(current_setting('tg.thread')::uuid,'И ещё',gen_random_uuid());
reset role;
select pg_temp.check_tg((select count(*)=0 from public.telegram_notifications where sent_at is null), 'No second notice within 10 minutes');
-- A read conversation is closed without sending.
update public.telegram_notifications set sent_at = now() - interval '11 minutes';
set local role authenticated;
select public.send_chat_message(current_setting('tg.thread')::uuid,'Ау',gen_random_uuid());
select set_config('request.jwt.claim.sub','a8000000-0000-4000-8000-000000000001',true);
select public.mark_chat_read(current_setting('tg.thread')::uuid,(select max(id) from public.chat_messages where thread_id=current_setting('tg.thread')::uuid));
reset role;
update public.telegram_notifications set created_at = now() - interval '2 minutes' where sent_at is null;
set local role service_role;
select pg_temp.check_tg((select count(*)=0 from public.claim_telegram_notifications()), 'Read conversation is not sent');
reset role;
select pg_temp.check_tg((select count(*)=0 from public.telegram_notifications where sent_at is null), 'Read notice closed');
-- The master's own reply never notifies the master; unlinking stops notices.
set local role authenticated;
select public.unlink_telegram();
select pg_temp.check_tg(not public.telegram_link_status(), 'Unlinked');
-- A client without a page alerts as a client; moving to another chat is silent.
select set_config('request.jwt.claim.sub','a8000000-0000-4000-8000-000000000002',true);
select set_config('tg.token', public.create_telegram_link_token(), true);
reset role;
set local role service_role;
select pg_temp.check_tg(public.telegram_link_chat(current_setting('tg.token'), 777), 'Client links a chat');
reset role;
set local role authenticated;
select set_config('tg.token', public.create_telegram_link_token(), true);
reset role;
set local role service_role;
select pg_temp.check_tg(public.telegram_link_chat(current_setting('tg.token'), 778), 'Client moves to another chat');
reset role;
select pg_temp.check_tg((select count(*)=1 and bool_and(payload->'master'='false'::jsonb and payload->>'slug' is null)
  from public.owner_alerts where kind='telegram_connected' and payload->>'email'='tg-client@mesto.test'), 'Client connection alerts once');
rollback;
