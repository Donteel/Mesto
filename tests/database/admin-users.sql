begin;
create function pg_temp.check_users(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email,created_at) values
 ('a9000000-0000-4000-8000-000000000001','users-nopage@mesto.test', now() - interval '3 days'),
 ('a9000000-0000-4000-8000-000000000002','users-draft@mesto.test', now() - interval '2 days'),
 ('a9000000-0000-4000-8000-000000000003','users-admin@mesto.test', now() - interval '1 day'),
 ('a9000000-0000-4000-8000-000000000004','users-blocked@mesto.test', now());
insert into public.account_roles(user_id,role) values('a9000000-0000-4000-8000-000000000003','admin');
insert into public.profiles(owner_id,slug,display_name) values
 ('a9000000-0000-4000-8000-000000000002','users-draft-page','Черновик Тест'),
 ('a9000000-0000-4000-8000-000000000004','users-blocked-page','Блок Тест');
update public.profile_publications set moderation_blocked = true
 where profile_id = (select id from public.profiles where slug = 'users-blocked-page');
set local role authenticated;
-- Non-admins see nothing.
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000002',true);
select pg_temp.check_users(not exists(select 1 from public.admin_search_users('users-')),'Non-admin must not list users');
select pg_temp.check_users(not exists(select 1 from public.admin_user_counts('users-')),'Non-admin must not count users');
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000003',true);
-- One row per account, newest first, with status and total.
select pg_temp.check_users((select count(*) = 4 and min(total_count) = 4 from public.admin_search_users('users-')),'All four accounts must be listed with total');
select pg_temp.check_users((select email from public.admin_search_users('users-') limit 1) = 'users-blocked@mesto.test','Newest account must come first');
select pg_temp.check_users((select status from public.admin_search_users('users-nopage')) = 'without_profile','Account without page');
select pg_temp.check_users((select status from public.admin_search_users('users-draft')) = 'draft','Unpublished page is a draft');
select pg_temp.check_users((select status from public.admin_search_users('users-blocked')) = 'blocked','Blocked page');
-- Search covers page address and page name, filters by status, pages with total kept.
select pg_temp.check_users((select email from public.admin_search_users('Черновик')) = 'users-draft@mesto.test','Search by page name');
select pg_temp.check_users((select email from public.admin_search_users('blocked-page')) = 'users-blocked@mesto.test','Search by page address');
select pg_temp.check_users((select count(*) = 1 from public.admin_search_users('users-','draft')),'Status filter');
select pg_temp.check_users((select count(*) = 1 and min(total_count) = 4 from public.admin_search_users('users-','all',1,2)),'Page keeps full total');
select pg_temp.check_users(not exists(select 1 from public.admin_search_users('users-','all',500,0)),'Oversized page refused');
select pg_temp.check_users(not exists(select 1 from public.admin_search_users('users\_%')),'Wildcards are literal');
select pg_temp.check_users((select total from public.admin_user_counts('users-') where status = 'without_profile') = 2,'Two accounts without page (incl. admin)');
select pg_temp.check_users((select sum(total) from public.admin_user_counts('users-') where status <> 'staff') = 4,'Counts add up');
reset role;
rollback;
