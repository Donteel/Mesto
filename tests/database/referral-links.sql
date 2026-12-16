begin;
create function pg_temp.check_ref(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
-- Supabase Auth fills created_at itself (the column has no default there).
insert into auth.users(id,email,created_at) values
 ('ab000000-0000-4000-8000-000000000001','ref-admin@mesto.test',now()),
 ('ab000000-0000-4000-8000-000000000002','ref-plain@mesto.test',now()),
 ('ab000000-0000-4000-8000-000000000003','old-account@mesto.test',now());
update auth.users set created_at=now()-interval '3 days' where id='ab000000-0000-4000-8000-000000000003';
insert into public.account_roles(user_id,role) values('ab000000-0000-4000-8000-000000000001','admin');

-- Only an admin manages links; codes are lower-cased and unique.
set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.admin_save_referral_link('Anna','','anna7',true); raise exception 'Non-admin created a link';
 exception when insufficient_privilege then null; end;
 begin perform 1 from public.referral_links; raise exception 'Links table readable';
 exception when insufficient_privilege then null; end;
end $$;
select pg_temp.check_ref(not exists(select 1 from public.admin_referral_links()),'Non-admin must not list links');
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000001',true);
create temp table anna as select public.admin_save_referral_link(' Anna ','Facebook groups','ANNA7',true) as id;
create temp table boris as select public.admin_save_referral_link('Boris','','boris',false) as id;
grant select on anna, boris to authenticated;
select pg_temp.check_ref((select code='anna7' and name='Anna' from public.admin_referral_links() where link_id=(select id from anna)),'Code must be stored lower-case');
do $$ begin
 begin perform public.admin_save_referral_link('Copy','','anna7',true); raise exception 'Duplicate code accepted';
 exception when unique_violation then null; end;
 begin perform public.admin_save_referral_link('Bad','','a b',true); raise exception 'Bad code accepted';
 exception when check_violation then null; end;
end $$;
reset role;

-- Link visits: service role only, one per browser.
select pg_temp.check_ref(public.record_referral_click('anna7','visitor-aaaaaaaaaaaa1'),'Click must be recorded');
select pg_temp.check_ref(public.record_referral_click('anna7','visitor-aaaaaaaaaaaa1'),'Repeat click accepted');
select pg_temp.check_ref(not public.record_referral_click('boris','visitor-aaaaaaaaaaaa1'),'Inactive link click ignored');
select pg_temp.check_ref((select count(*)=1 from public.referral_clicks),'Repeat visit must count once');
set local role anon;
do $$ begin
 begin perform public.record_referral_click('anna7','visitor-bbbbbbbbbbbb2'); raise exception 'Anon recorded a click';
 exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Email sign-up with a code in metadata links the account; unknown/inactive codes do not.
insert into auth.users(id,email,raw_user_meta_data,created_at) values
 ('ab000000-0000-4000-8000-000000000011','by-link@mesto.test','{"referral_code":"anna7"}',now()),
 ('ab000000-0000-4000-8000-000000000012','by-code@mesto.test','{"referral_code":"ANNA7"}',now()),
 ('ab000000-0000-4000-8000-000000000013','by-off@mesto.test','{"referral_code":"boris"}',now()),
 ('ab000000-0000-4000-8000-000000000014','by-google@mesto.test','{}',now());
select pg_temp.check_ref((select source='link' from public.referral_attributions where user_id='ab000000-0000-4000-8000-000000000011'),'Link sign-up must be linked');
select pg_temp.check_ref((select source='link' from public.referral_attributions where user_id='ab000000-0000-4000-8000-000000000012'),'Code sign-up must be linked');
select pg_temp.check_ref(not exists(select 1 from public.referral_attributions where user_id='ab000000-0000-4000-8000-000000000013'),'Inactive link must not get accounts');

-- Google: a new account claims once; an old account cannot be claimed.
set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000014',true);
select pg_temp.check_ref(public.claim_referral('anna7'),'New Google account must be linked');
select pg_temp.check_ref(not public.claim_referral('Anna7'),'Second claim must do nothing');
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000003',true);
select pg_temp.check_ref(not public.claim_referral('anna7'),'Old account must not be claimed');

-- Page activity of a linked account appears in the feed.
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000011',true);
insert into public.profiles(slug,display_name,description,category_code,service_country)
 values('ref-master','Ref master','Repairs','beauty',true);
update public.profiles set phone='+972501112244' where slug='ref-master';
select public.publish_profile((select revision from public.profiles where slug='ref-master'));
select public.unpublish_profile();
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000001',true);
select pg_temp.check_ref((select array_agg(kind order by kind)=array['hidden','page_created','published','registered']
  from public.admin_referral_activity((select id from anna)) where user_id='ab000000-0000-4000-8000-000000000011'),'Feed must show page actions');
select pg_temp.check_ref((select accounts=3 and with_page=1 and published_now=0 and ever_published=1 and clicks=1
  from public.admin_referral_links() where link_id=(select id from anna)),'Link counts wrong');
select pg_temp.check_ref((select accounts=0 from public.admin_referral_links(now()+interval '1 day',null) where link_id=(select id from anna)),'Period filter must apply');
select pg_temp.check_ref((select count(*)=3 from public.admin_referral_accounts((select id from anna))),'Account list wrong');

-- Manual linking moves an account; unlinking removes it.
select public.admin_assign_referral('OLD-account@mesto.test',(select id from boris));
select pg_temp.check_ref((select source='admin' from public.admin_referral_accounts((select id from boris)) where user_id='ab000000-0000-4000-8000-000000000003'),'Manual link missing');
select public.admin_assign_referral('by-link@mesto.test',(select id from boris));
select pg_temp.check_ref((select count(*)=2 from public.admin_referral_accounts((select id from anna))),'Moved account must leave old link');
select public.admin_unassign_referral('ab000000-0000-4000-8000-000000000003');
select pg_temp.check_ref((select count(*)=1 from public.admin_referral_accounts((select id from boris))),'Unlinked account must leave the list');
do $$ begin
 begin perform public.admin_assign_referral('nobody@mesto.test',(select id from anna)); raise exception 'Unknown email accepted';
 exception when no_data_found then null; end;
end $$;
reset role;

-- Account deletion removes the link and its events.
delete from auth.users where id='ab000000-0000-4000-8000-000000000011';
select pg_temp.check_ref(not exists(select 1 from public.referral_events where user_id='ab000000-0000-4000-8000-000000000011'),'Events survive deletion');
rollback;
