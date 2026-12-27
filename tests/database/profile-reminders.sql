begin;
create function pg_temp.check_reminder(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('a9000000-0000-4000-8000-000000000001','draft-ru@mesto.test',now(),'{"locale":"ru"}'),
 ('a9000000-0000-4000-8000-000000000002','draft-he@mesto.test',now(),'{"locale":"he"}'),
 ('a9000000-0000-4000-8000-000000000003','published@mesto.test',now(),'{}'),
 ('a9000000-0000-4000-8000-000000000004','fresh@mesto.test',now(),'{}'),
 ('a9000000-0000-4000-8000-000000000005','unconfirmed@mesto.test',null,'{}'),
 ('a9000000-0000-4000-8000-000000000006','opted-out@mesto.test',now(),'{}'),
 ('a9000000-0000-4000-8000-000000000007','admin-made@mesto.test',now(),'{}'),
 ('a9000000-0000-4000-8000-000000000008','no-page@mesto.test',now(),'{}');
insert into public.profiles(id,owner_id,slug,display_name) values
 ('b9000000-0000-4000-8000-000000000001','a9000000-0000-4000-8000-000000000001','draft-ru','Анна'),
 ('b9000000-0000-4000-8000-000000000002','a9000000-0000-4000-8000-000000000002','draft-he',''),
 ('b9000000-0000-4000-8000-000000000003','a9000000-0000-4000-8000-000000000003','was-published','Pub'),
 ('b9000000-0000-4000-8000-000000000004','a9000000-0000-4000-8000-000000000004','fresh-draft','Fresh'),
 ('b9000000-0000-4000-8000-000000000005','a9000000-0000-4000-8000-000000000005','unconfirmed','U'),
 ('b9000000-0000-4000-8000-000000000006','a9000000-0000-4000-8000-000000000006','opted-out','O'),
 ('b9000000-0000-4000-8000-000000000007','a9000000-0000-4000-8000-000000000007','profile-0123456789abcdef','');
-- Age every page except the fresh one; one page was published once.
alter table public.profiles disable trigger user;
update public.profiles set created_at=now()-interval '5 days', updated_at=now()-interval '4 days'
  where id<>'b9000000-0000-4000-8000-000000000004';
-- The automatic address marks an admin-made page only before 2026-12-21, so this date is fixed.
update public.profiles set created_at='2026-12-10' where id='b9000000-0000-4000-8000-000000000007';
update public.profiles set first_published_at=now()-interval '3 days' where id='b9000000-0000-4000-8000-000000000003';
alter table public.profiles enable trigger user;
insert into public.user_consents(user_id,kind,granted,policy_version,source,locale) values
 ('a9000000-0000-4000-8000-000000000006','marketing',true,'2026-12-07','signup','ru'),
 ('a9000000-0000-4000-8000-000000000006','marketing',false,'2026-12-07','settings','ru');

-- Only the two unfinished, confirmed, aged, self-made drafts qualify.
select pg_temp.check_reminder(public.profile_reminder_count(2)=2,'Exactly two accounts must qualify');
select pg_temp.check_reminder(
  (select array_agg(email order by email) from private.profile_reminder_candidates(interval '2 days'))
  = array['draft-he@mesto.test','draft-ru@mesto.test'],'Wrong reminder candidates');
select pg_temp.check_reminder(
  (select locale='he' and name='' from private.profile_reminder_candidates(interval '2 days') where email='draft-he@mesto.test'),
  'Hebrew account must get a Hebrew reminder');

-- Ordinary signed-in users cannot reach the queue or the count.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.claim_profile_reminder(2,50); raise exception 'User claimed a reminder';
 exception when insufficient_privilege then null; end;
 begin perform public.profile_reminder_count(2); raise exception 'User read the reminder count';
 exception when insufficient_privilege then null; end;
 begin perform 1 from public.profile_reminders; raise exception 'User read reminders';
 exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Daily limit 1: one claim, then nothing.
create temp table first_job as select * from public.claim_profile_reminder(2,1);
select pg_temp.check_reminder((select count(*)=1 from first_job),'First claim must return a job');
select pg_temp.check_reminder(not exists(select 1 from public.claim_profile_reminder(2,1)),'Daily limit must stop a second claim');
select pg_temp.check_reminder(
  public.prepare_profile_reminder((select job_id from first_job),(select claim_token from first_job),'{"subject":"x"}'::jsonb)='{"subject":"x"}'::jsonb,
  'Prepare must freeze the payload');
select pg_temp.check_reminder(
  public.prepare_profile_reminder((select job_id from first_job),(select claim_token from first_job),'{"subject":"y"}'::jsonb)='{"subject":"x"}'::jsonb,
  'Prepare must keep the first frozen payload');
select public.finish_profile_reminder((select job_id from first_job),(select claim_token from first_job),true);
select pg_temp.check_reminder((select delivered_at is not null and lease_token is null from public.profile_reminders where user_id=(select job_id from first_job)),'Delivery must be recorded');
select pg_temp.check_reminder(public.profile_reminder_count(2)=1,'Reminded account must never qualify again');

-- Second account: delivery fails, then the page is published -> closed, never sent.
create temp table second_job as select * from public.claim_profile_reminder(2,50);
select pg_temp.check_reminder((select count(*)=1 from second_job),'Second claim must return a job');
select public.finish_profile_reminder((select job_id from second_job),(select claim_token from second_job),false);
select pg_temp.check_reminder(public.profile_reminder_count(2)=0,'Queued account must not be counted twice');
alter table public.profiles disable trigger user;
update public.profiles set first_published_at=now() where owner_id=(select job_id from second_job);
alter table public.profiles enable trigger user;
update public.profile_reminders set last_attempt_at=now()-interval '2 hours' where user_id=(select job_id from second_job);
select pg_temp.check_reminder(not exists(select 1 from public.claim_profile_reminder(2,50)),'Published page must not be retried');
select pg_temp.check_reminder((select closed_at is not null and delivered_at is null from public.profile_reminders where user_id=(select job_id from second_job)),'Published page reminder must be closed');

-- A stale token cannot acknowledge.
select public.finish_profile_reminder((select job_id from first_job),gen_random_uuid(),false);
select pg_temp.check_reminder((select delivered_at is not null from public.profile_reminders where user_id=(select job_id from first_job)),'Stale token must not change a reminder');
rollback;
