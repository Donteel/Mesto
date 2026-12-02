begin;
create function pg_temp.check_create(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email) values
 ('a8000000-0000-4000-8000-000000000001','new-master@mesto.test'),
 ('a8000000-0000-4000-8000-000000000002','page-admin@mesto.test'),
 ('a8000000-0000-4000-8000-000000000003','plain-user@mesto.test');
insert into public.account_roles(user_id,role) values('a8000000-0000-4000-8000-000000000002','admin');
set local role authenticated;
-- A non-admin sees no accounts and cannot create pages.
select set_config('request.jwt.claim.sub','a8000000-0000-4000-8000-000000000003',true);
select pg_temp.check_create(not exists(select 1 from public.admin_search_accounts('','all')),'Non-admin must not list accounts');
do $$ begin
 begin
  perform public.admin_create_profile('a8000000-0000-4000-8000-000000000001');
  raise exception 'Non-admin created a page';
 exception when insufficient_privilege then null; end;
end $$;
-- The admin finds the account without a page and creates one for it.
select set_config('request.jwt.claim.sub','a8000000-0000-4000-8000-000000000002',true);
select pg_temp.check_create(exists(select 1 from public.admin_search_accounts('new-master','without_profile')),'Admin must find accounts without a page');
create temp table created_page as select public.admin_create_profile('a8000000-0000-4000-8000-000000000001') as id;
select pg_temp.check_create((select owner_id='a8000000-0000-4000-8000-000000000001' and onboarding_step=6 and slug like 'profile-%' from public.profiles where id=(select id from created_page)),'Page must belong to the account');
select pg_temp.check_create(exists(select 1 from public.profile_publications where profile_id=(select id from created_page)),'Page must have a publication row');
select pg_temp.check_create(public.admin_create_profile('a8000000-0000-4000-8000-000000000001')=(select id from created_page),'Second create must return the same page');
select pg_temp.check_create(not exists(select 1 from public.admin_search_accounts('new-master','without_profile')),'Account with a page must leave the without-page list');
select pg_temp.check_create((select profile_id=(select id from created_page) from public.admin_search_accounts('new-master','all')),'All list must link the page');
do $$ begin
 begin
  perform public.admin_create_profile('a8000000-0000-4000-8000-0000000000ff');
  raise exception 'Unknown account accepted';
 exception when no_data_found then null; end;
end $$;
-- The owner sees the page in their own account.
select set_config('request.jwt.claim.sub','a8000000-0000-4000-8000-000000000001',true);
select pg_temp.check_create(exists(select 1 from public.profiles where owner_id='a8000000-0000-4000-8000-000000000001'),'Owner must see the created page');
reset role;
rollback;
