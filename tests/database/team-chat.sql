begin;
create temporary table team_results(label text);
grant all on team_results to anon,authenticated;
create function pg_temp.team_assert(ok boolean,label text) returns void language plpgsql as $$begin
  if ok is distinct from true then raise exception 'FAIL: %',label; end if;
  insert into team_results values(label);
end$$;
create function pg_temp.team_expect(statement text,expected text,label text) returns void language plpgsql as $$begin
  begin execute statement; exception when others then
    if sqlstate=expected then insert into team_results values(label);return;end if;
    raise exception 'FAIL: % (expected %, got %)',label,expected,sqlstate;
  end; raise exception 'FAIL: % (unexpected success)',label;
end$$;
delete from public.owner_alerts;
delete from public.analytics_daily;

-- The system account exists, cannot be listed and caused no sign-up side effects.
select pg_temp.team_assert((select count(*)=1 and bool_and(deleted_at is not null) from auth.users where id=private.team_user_id()),'team account exists and is marked deleted');
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('e0000000-0000-4000-8000-000000000001','team-master@mesto.test',now(),'{"locale":"he"}'),
 ('e0000000-0000-4000-8000-000000000002','team-client@mesto.test',now(),'{}'),
 ('e0000000-0000-4000-8000-000000000003','team-admin@mesto.test',now(),'{}'),
 ('e0000000-0000-4000-8000-000000000004','team-quiet@mesto.test',now(),'{}');
insert into public.account_roles(user_id,role) values('e0000000-0000-4000-8000-000000000003','admin');
delete from public.owner_alerts;
insert into public.profiles(id,owner_id,slug,display_name,description,city_code,category_code) values
 ('e1000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000001','team-master','Team Master','Services','haifa','beauty'),
 ('e1000000-0000-4000-8000-000000000004','e0000000-0000-4000-8000-000000000004','team-quiet','Quiet Master','Services','haifa','beauty');

-- Welcome after the first publication, in the owner's language, no email.
set local role authenticated;
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000001',true);
select public.publish_profile(1);
select pg_temp.team_assert((select count(*)=1 and bool_and(team and customer_name='Команда Mesto') from public.chat_threads),'publication opens one team conversation');
select pg_temp.team_assert((select count(*)=1 and bool_and(card->>'kind'='welcome' and card->>'slug'='team-master' and body like 'שלום%') from public.chat_messages),'welcome message in owner language with card');
select pg_temp.team_assert(public.chat_unread_count()=1,'welcome is unread for the master');
select public.unpublish_profile();
select public.publish_profile((select revision from public.profiles where id='e1000000-0000-4000-8000-000000000001'));
select pg_temp.team_assert((select count(*)=1 from public.chat_messages),'republishing does not greet again');
reset role;
select pg_temp.team_assert(not exists(select 1 from public.chat_email_notifications),'automated team messages queue no email');
select pg_temp.team_assert(not exists(select 1 from public.owner_alerts where kind='chat_started'),'team conversation is not a new client chat');
select pg_temp.team_assert(not exists(select 1 from public.analytics_daily where event='registration_completed' and count>4),'team account not counted as registration');

-- The master answers; the owner hears about it; clients and outsiders see nothing.
set local role authenticated;
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000001',true);
select set_config('team.thread',(select id::text from public.chat_threads where team),true);
select public.send_chat_message(current_setting('team.thread')::uuid,'Как добавить районы?',gen_random_uuid());
reset role;
select pg_temp.team_assert((select count(*)=1 and bool_and(payload->>'body'='Как добавить районы?' and payload->>'slug'='team-master') from public.owner_alerts where kind='team_message'),'master message to team alerts the owner');
set local role authenticated;
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000002',true);
select pg_temp.team_assert(not exists(select 1 from public.chat_threads) and not exists(select 1 from public.chat_messages),'client cannot read team conversations');
select pg_temp.team_expect($q$select public.admin_team_reply(current_setting('team.thread')::uuid,'Hi',gen_random_uuid())$q$,'42501','non-admin cannot answer as the team');
select pg_temp.team_expect($q$select * from public.admin_team_threads()$q$,'42501','non-admin cannot list team conversations');

-- An administrator reads and answers as the team; the master gets an email.
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000003',true);
select pg_temp.team_assert((select count(*)=1 and bool_and(unread_count=1 and master_name='Team Master') from public.admin_team_threads()),'admin inbox shows unread master message');
select pg_temp.team_assert((select count(*)=2 from public.chat_messages),'admin reads team messages');
select set_config('team.reply',public.admin_team_reply(current_setting('team.thread')::uuid,' Откройте «Районы работы». ','e3000000-0000-4000-8000-000000000001')::text,true);
select pg_temp.team_assert(public.admin_team_reply(current_setting('team.thread')::uuid,'Откройте «Районы работы».','e3000000-0000-4000-8000-000000000001')=current_setting('team.reply')::bigint,'admin reply idempotent');
select pg_temp.team_expect($q$select public.admin_team_reply(current_setting('team.thread')::uuid,'Other','e3000000-0000-4000-8000-000000000001')$q$,'23505','reply nonce cannot change text');
select pg_temp.team_assert((select count(*)=1 and bool_and(unread_count=0) from public.admin_team_threads()),'answering marks the conversation read for the team');
reset role;
select pg_temp.team_assert((select sender_id=private.team_user_id() and sent_by='e0000000-0000-4000-8000-000000000003' from public.chat_messages where id=current_setting('team.reply')::bigint),'reply sent as team, admin recorded');
select pg_temp.team_assert((select count(*)=1 from public.chat_email_notifications),'admin reply queues the usual chat email');

-- Counters: contacts, impressions, category demand.
delete from public.analytics_daily;
select public.record_profile_contact('team-master','whatsapp_clicked','ru');
select public.record_profile_contact('team-master','phone_clicked','he');
select public.record_profile_contact('missing-page','phone_clicked','ru');
select pg_temp.team_assert((select sum(count)=3 from public.analytics_daily where event in ('whatsapp_clicked','phone_clicked')),'contacts still counted in site totals');
select pg_temp.team_assert((select count(*)=2 and sum(count)=2 from public.analytics_profile_events where profile_id='e1000000-0000-4000-8000-000000000001'),'contacts counted per page, unknown pages ignored');
select public.record_catalog_impressions(array['team-master','team-master','missing-page']);
select public.record_catalog_impressions(array['team-master']);
select pg_temp.team_assert((select count=2 from public.analytics_profile_events where event='catalog_shown'),'impressions count once per call for visible pages only');
select public.record_catalog_search('ru',false,true,true,'beauty','haifa');
select public.record_catalog_search('ru',false,false,true,'beauty',null);
select public.record_catalog_search('ru',false,true,true,'beauty','not-a-city');
select public.record_catalog_search('ru',true,false,false,null,null);
select pg_temp.team_assert((select sum(count)=4 from public.analytics_daily where event='catalog_searched'),'searches still counted in site totals');
select pg_temp.team_assert((select count(*)=2 and sum(count)=3 from public.analytics_category_searches),'category demand kept per place, unknown place as any place');
select pg_temp.team_assert(not has_function_privilege('anon','public.record_catalog_impressions(text[])','execute') and not has_function_privilege('authenticated','public.record_profile_contact(text,text,text)','execute') and not has_function_privilege('anon','public.record_catalog_search(text,boolean,boolean,boolean,text,text)','execute'),'counters only through the server');
select pg_temp.team_assert(not has_table_privilege('anon','public.analytics_profile_events','select') and not has_table_privilege('anon','public.weekly_reports','select') and not has_table_privilege('authenticated','public.weekly_reports','select'),'report data hidden from browser roles');

-- Weekly report: last Sunday..Saturday; queued once; weak weeks skipped.
set local role authenticated;
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000004',true);
select public.publish_profile(1);
reset role;
create temporary table team_week as select ((now() at time zone 'Asia/Jerusalem')::date - extract(dow from now() at time zone 'Asia/Jerusalem')::integer - 7) as start;
update public.analytics_profile_events set day=(select start+2 from team_week);
update public.analytics_category_searches set day=(select start+3 from team_week);
insert into public.analytics_profile_views(day,profile_slug,count) values
 ((select start+1 from team_week),'team-master',5),((select start-3 from team_week),'team-master',2),
 ((select start+1 from team_week),'team-quiet',2);
select pg_temp.team_assert(public.queue_weekly_reports(9,(select (start+7+time '08:59') at time zone 'Asia/Jerusalem' from team_week))=0,'nothing before Sunday 09:00');
select pg_temp.team_assert(public.queue_weekly_reports(9,(select (start+8+time '12:00') at time zone 'Asia/Jerusalem' from team_week))=0,'nothing after Monday noon');
select pg_temp.team_assert(public.queue_weekly_reports(9,(select (start+7+time '09:00') at time zone 'Asia/Jerusalem' from team_week))=1,'one report queued: active master only');
select pg_temp.team_assert(public.queue_weekly_reports(9,(select (start+7+time '10:00') at time zone 'Asia/Jerusalem' from team_week))=0,'a week is queued only once');
select pg_temp.team_assert((select count(*)=1 and bool_and(stats->>'views'='5' and stats->>'prev_views'='2' and stats->>'catalog'='2' and stats->>'whatsapp'='1' and stats->>'phone'='1' and stats->>'demand'='3' and email='team-master@mesto.test' and locale='he') from public.weekly_reports),'report holds the real counts');
select pg_temp.team_assert(not exists(select 1 from public.weekly_reports where profile_id='e1000000-0000-4000-8000-000000000004'),'weak week (2 views, no clicks) not sent');
select pg_temp.team_assert((select count(*)=1 and bool_and(m.card->>'kind'='weekly' and m.card->>'views'='5' and m.body like 'השבוע%') from public.chat_messages m join public.weekly_reports r on r.message_id=m.id),'report posted to team chat');
select pg_temp.team_assert((select count(*)=1 from public.chat_email_notifications),'report in chat queues no chat email');
create temporary table team_claim as select * from public.claim_weekly_report();
select pg_temp.team_assert((select count(*)=1 and bool_and(recipient_email='team-master@mesto.test' and stats->>'views'='5') from team_claim),'email claimed with stats');
select pg_temp.team_assert((select count(*)=0 from public.claim_weekly_report()),'leased email not claimed twice');
select pg_temp.team_assert((select public.prepare_weekly_report(job_id,claim_token,'{"x":1}')='{"x":1}'::jsonb from team_claim),'payload frozen');
select public.finish_weekly_report(job_id,claim_token,true) from team_claim;
select pg_temp.team_assert((select delivered_at is not null from public.weekly_reports),'delivery recorded');
select pg_temp.team_assert((select count(*)=0 from public.claim_weekly_report()),'delivered email not sent again');
select pg_temp.team_assert(not has_function_privilege('authenticated','public.queue_weekly_reports(integer,timestamptz)','execute') and not has_function_privilege('anon','public.claim_weekly_report()','execute'),'report queue only through the server');

-- Settings opt-out: report stays in chat, no email.
delete from public.weekly_reports; delete from public.weekly_report_runs;
insert into public.user_consents(user_id,kind,granted,policy_version,source,locale) values('e0000000-0000-4000-8000-000000000001','marketing',false,'2026-12-07','settings','he');
select public.queue_weekly_reports(9,(select (start+7+time '09:00') at time zone 'Asia/Jerusalem' from team_week));
select pg_temp.team_assert((select count(*)=1 and bool_and(email is null and closed_at is not null and message_id is not null) from public.weekly_reports),'opted-out master gets chat report only');

-- Blocking the team stops automated posts.
update public.chat_threads set professional_blocked=true where team and professional_id='e0000000-0000-4000-8000-000000000001';
select pg_temp.team_assert(private.team_post('e1000000-0000-4000-8000-000000000001','x','{}') is null,'blocked team conversation receives nothing');

-- Admin preview sends nothing.
set local role authenticated;
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000003',true);
select pg_temp.team_assert((select (r->>'views')='5' and (r->>'would_send')::boolean from public.admin_weekly_report_preview('team-master') r),'admin preview shows last week');
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000002',true);
select pg_temp.team_expect($q$select public.admin_weekly_report_preview('team-master')$q$,'42501','preview is admin only');
reset role;
select count(*) team_passed from team_results;
rollback;
