begin;
create temporary table analytics_results(label text);
grant all on analytics_results to anon,authenticated,service_role;
create function pg_temp.analytics_assert(ok boolean,label text) returns void language plpgsql as $$begin
  if ok is distinct from true then raise exception 'FAIL: %',label; end if;
  insert into analytics_results values(label);
end$$;
create function pg_temp.analytics_expect(statement text,expected text,label text) returns void language plpgsql as $$begin
  begin execute statement; exception when others then
    if sqlstate=expected then insert into analytics_results values(label);return;end if;
    raise exception 'FAIL: % (expected %, got %)',label,expected,sqlstate;
  end; raise exception 'FAIL: % (unexpected success)',label;
end$$;
delete from public.analytics_daily;
insert into auth.users(id,email,raw_user_meta_data) values
 ('e0000000-0000-4000-8000-000000000001','analytics-owner@mesto.test','{"locale":"he"}'),
 ('e0000000-0000-4000-8000-000000000002','analytics-admin@mesto.test','{}');
insert into public.account_roles values('e0000000-0000-4000-8000-000000000002','admin');
select pg_temp.analytics_assert((select count=1 from public.analytics_daily where event='registration_completed' and locale='he'),'new registration counted in HE');
select pg_temp.analytics_assert((select count=1 from public.analytics_daily where event='registration_completed' and locale='ru'),'missing locale falls back to RU');
select pg_temp.analytics_assert(not exists(select 1 from public.analytics_daily where event='email_confirmed'),'unconfirmed registration not counted as confirmed');
update auth.users set email_confirmed_at=now() where id='e0000000-0000-4000-8000-000000000001';
update auth.users set email_confirmed_at=now() where id='e0000000-0000-4000-8000-000000000001';
select pg_temp.analytics_assert((select count=1 from public.analytics_daily where event='email_confirmed'),'confirmation transition counted once');
select set_config('request.headers','{"x-mesto-locale":"ru"}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000001',true);
insert into public.profiles(slug,display_name,description,city_code,category_code)
 values('analytics-test','Analytics test','Services','haifa','beauty');
select public.publish_profile(1);
select public.publish_profile(1);
select pg_temp.analytics_assert((select count(*)=0 from public.analytics_daily),'ordinary user cannot read aggregates');
select pg_temp.analytics_expect($q$insert into public.analytics_daily(event,locale,count) values('phone_clicked','ru',1)$q$,'42501','ordinary user cannot write totals');
select pg_temp.analytics_expect($q$select public.record_browser_event('phone_clicked','ru')$q$,'42501','ordinary user cannot call service RPC');
select pg_temp.analytics_expect($q$select private.increment_analytics('profile_created','ru')$q$,'42501','ordinary user cannot call private counter');
reset role;
select pg_temp.analytics_assert((select count=1 from public.analytics_daily where event='profile_created' and locale='ru'),'profile created with current UI language');
select pg_temp.analytics_assert((select count=1 from public.analytics_daily where event='profile_published' and locale='ru'),'repeat publish does not duplicate transition');
select pg_temp.analytics_assert((select day=(now() at time zone 'Asia/Jerusalem')::date from public.analytics_daily limit 1),'daily buckets use Israel timezone');
set local role anon;
select pg_temp.analytics_expect($q$select count(*) from public.analytics_daily$q$,'42501','anonymous cannot read totals');
select pg_temp.analytics_expect($q$select public.record_browser_event('phone_clicked','ru')$q$,'42501','anonymous cannot write through RPC');
set local role service_role;
select public.record_browser_event('profile_viewed','he');
select public.record_browser_event('profile_viewed','he');
select public.record_browser_event('catalog_searched','ru',true,true,false);
select pg_temp.analytics_assert((select count=2 from public.analytics_daily where event='profile_viewed'),'RPC aggregates repeated actions');
select pg_temp.analytics_assert((select count=1 and has_query and has_city and not has_category from public.analytics_daily where event='catalog_searched'),'search stores boolean combination only');
select pg_temp.analytics_expect($q$select public.record_browser_event('email_confirmed','ru')$q$,'22023','browser cannot forge lifecycle event');
select pg_temp.analytics_expect($q$select public.record_browser_event('unknown','ru')$q$,'22023','unknown event rejected');
select pg_temp.analytics_expect($q$select public.record_browser_event('phone_clicked','en')$q$,'23514','unknown locale rejected');
select pg_temp.analytics_expect($q$select public.record_browser_event('phone_clicked','ru',true,false,false)$q$,'23514','search flags rejected for contact event');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000002',true);
select pg_temp.analytics_assert((select count(*)=7 from public.analytics_daily),'admin can read aggregates');
select pg_temp.analytics_expect($q$delete from public.analytics_daily$q$,'42501','admin cannot delete totals through public client');
reset role;
delete from public.account_roles where user_id='e0000000-0000-4000-8000-000000000002';
set local role authenticated;
select pg_temp.analytics_assert((select count(*)=0 from public.analytics_daily),'revoked admin loses access');
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000001',true);
select public.unpublish_profile();
select public.publish_profile(1);
reset role;
select pg_temp.analytics_assert((select count=2 from public.analytics_daily where event='profile_published'),'republish after unpublish is a new transition');
update public.profiles set display_name='Updated analytics name' where slug='analytics-test';
select pg_temp.analytics_assert((select count=1 from public.analytics_daily where event='profile_created'),'editing existing draft does not count creation again');
-- Counter failure must not abort an otherwise valid business operation.
alter table public.analytics_daily rename to analytics_unavailable;
insert into auth.users(id,email) values('e0000000-0000-4000-8000-000000000003','analytics-failure@mesto.test');
update auth.users set email_confirmed_at=now() where id='e0000000-0000-4000-8000-000000000003';
insert into public.profiles(owner_id,slug,display_name,description,city_code,category_code)
 values('e0000000-0000-4000-8000-000000000003','analytics-failure','Failure test','Services','haifa','beauty');
set local role authenticated;
select set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000003',true);
select public.publish_profile(1);
reset role;
select pg_temp.analytics_assert(exists(select 1 from auth.users where id='e0000000-0000-4000-8000-000000000003' and email_confirmed_at is not null),'analytics failure preserves signup and confirmation');
select pg_temp.analytics_assert(exists(select 1 from public.published_profiles where slug='analytics-failure'),'analytics failure preserves profile creation and publication');
alter table public.analytics_unavailable rename to analytics_daily;
select count(*) as analytics_passed from analytics_results;
rollback;
