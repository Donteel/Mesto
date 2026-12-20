begin;
create function pg_temp.check_staff(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
create function pg_temp.denied(statement text, message text) returns void language plpgsql as $$
begin
  begin execute statement; exception when insufficient_privilege then return; end;
  raise exception '%', message;
end $$;
insert into auth.users(id,email) values
 ('b1000000-0000-4000-8000-000000000001','staff-admin@mesto.test'),
 ('b1000000-0000-4000-8000-000000000002','staff-editor@mesto.test'),
 ('b1000000-0000-4000-8000-000000000003','staff-moderator@mesto.test'),
 ('b1000000-0000-4000-8000-000000000004','staff-master@mesto.test');
insert into public.account_roles(user_id,role) values('b1000000-0000-4000-8000-000000000001','admin');
insert into public.profiles(owner_id,slug,display_name) values
 ('b1000000-0000-4000-8000-000000000004','staff-master-page','Мастер Роли');
set local role authenticated;

-- Only a full administrator grants roles, and never to themselves.
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',true);
select public.admin_set_staff_role('b1000000-0000-4000-8000-000000000002','editor');
select public.admin_set_staff_role('b1000000-0000-4000-8000-000000000003','editor');
select public.admin_set_staff_role('b1000000-0000-4000-8000-000000000003','moderator');
select pg_temp.check_staff((select s.role='moderator' from public.admin_staff_roles(array['b1000000-0000-4000-8000-000000000003'::uuid]) s),'Role changed');
select pg_temp.denied($q$select public.admin_set_staff_role('b1000000-0000-4000-8000-000000000001',null)$q$,'Admin must not change own role');
do $$ begin
  perform public.admin_set_staff_role('b1000000-0000-4000-8000-000000000004','owner');
  raise exception 'Unknown role accepted';
exception when invalid_parameter_value then null; end $$;
select pg_temp.check_staff((select total=3 from public.admin_user_counts('staff-') where status='staff'),'Staff tab counts three');
select pg_temp.check_staff((select count(*)=3 from public.admin_search_users('staff-','staff')),'Staff tab lists three');

-- Editor: edits any page, writes news, moderates; no roles, no analytics, no categories.
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',true);
select pg_temp.check_staff(private.staff_role()='editor' and not private.is_admin(),'Editor is not a full admin');
select pg_temp.check_staff((select count(*)=4 from public.admin_search_users('staff-')),'Editor sees users');
select pg_temp.check_staff(exists(select 1 from public.profiles where slug='staff-master-page'),'Editor reads draft pages');
select set_config('request.headers','{"x-mesto-edit-owner":"b1000000-0000-4000-8000-000000000004"}',true);
select pg_temp.check_staff(private.editor_owner()='b1000000-0000-4000-8000-000000000004','Editor acts for page owner');
select set_config('request.headers','{}',true);
select pg_temp.check_staff(private.staff_can('news.edit') and private.staff_can('feed.moderate') and private.staff_can('questions.edit'),'Editor permissions');
select pg_temp.check_staff(not private.staff_can('analytics') and not private.staff_can('roles'),'Editor has no admin-only permissions');
select pg_temp.denied($q$select public.admin_set_staff_role('b1000000-0000-4000-8000-000000000004','moderator')$q$,'Editor must not grant roles');
select pg_temp.denied($q$select public.admin_save_category('staff-test',null,'Тест','בדיקה',true)$q$,'Editor must not edit categories');
select pg_temp.denied($q$insert into public.account_roles(user_id,role) values('b1000000-0000-4000-8000-000000000004','admin')$q$,'Editor must not insert roles');

-- Moderator: hides pages, sees the list; cannot edit pages or write news.
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000003',true);
select pg_temp.check_staff((select count(*)=4 from public.admin_search_users('staff-')),'Moderator sees users');
select public.admin_unpublish_profile((select id from public.profiles where slug='staff-master-page'));
select pg_temp.check_staff((select moderation_blocked from public.profile_publications where profile_id=(select id from public.profiles where slug='staff-master-page')),'Moderator hides a page');
select public.admin_allow_publication((select id from public.profiles where slug='staff-master-page'));
select set_config('request.headers','{"x-mesto-edit-owner":"b1000000-0000-4000-8000-000000000004"}',true);
select pg_temp.check_staff(private.editor_owner()='b1000000-0000-4000-8000-000000000003','Moderator cannot act for page owner');
select set_config('request.headers','{}',true);
select pg_temp.denied($q$select public.admin_create_profile('b1000000-0000-4000-8000-000000000001')$q$,'Moderator must not create pages');
select pg_temp.denied($q$select public.admin_save_news_document(null,null,'Новость','{"type":"doc","content":[]}'::jsonb,'','{"type":"doc","content":[]}'::jsonb,false)$q$,'Moderator must not write news');
select pg_temp.check_staff(private.staff_can('news.moderate') and private.staff_can('questions.moderate') and not private.staff_can('questions.edit'),'Moderator permissions');

-- A plain master sees nothing.
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000004',true);
select pg_temp.check_staff(private.staff_role() is null and not private.staff_can('profiles.view'),'Master has no role');
select pg_temp.check_staff(not exists(select 1 from public.admin_staff_roles(array['b1000000-0000-4000-8000-000000000002'::uuid])),'Master cannot read roles');
select pg_temp.check_staff(not exists(select 1 from public.admin_search_users('staff-')),'Master cannot list users');

-- Taking a role away.
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',true);
select public.admin_set_staff_role('b1000000-0000-4000-8000-000000000002','none');
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',true);
select pg_temp.check_staff(not private.staff_can('profiles.view'),'Removed editor loses access');
rollback;
