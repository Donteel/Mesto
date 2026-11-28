begin;
create function pg_temp.check_admin_edit(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email) values
 ('a7000000-0000-4000-8000-000000000001','edited-owner@mesto.test'),
 ('a7000000-0000-4000-8000-000000000002','editing-admin@mesto.test'),
 ('a7000000-0000-4000-8000-000000000003','not-admin@mesto.test');
insert into public.account_roles(user_id,role) values('a7000000-0000-4000-8000-000000000002','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000001',true);
insert into public.profiles(slug,display_name,description,category_code,service_country)
 values('admin-edited','Owner name','Owner description','beauty',true);
-- Admin acting for the owner: sections, publication and catalogue functions follow the target.
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000002',true);
select set_config('request.headers','{"x-mesto-edit-owner":"a7000000-0000-4000-8000-000000000001"}',true);
select pg_temp.check_admin_edit(private.editor_owner()='a7000000-0000-4000-8000-000000000001','Admin must act for the requested owner');
select public.save_profile_section((select revision from public.profiles where slug='admin-edited'),'appearance','{"display_name":"Admin name","description":"Admin description","slug":"admin-edited","theme_color":"#245C46"}');
select pg_temp.check_admin_edit((select display_name='Admin name' from public.profiles where slug='admin-edited'),'Admin section save must change the owner profile');
update public.profiles set phone='+972501112233' where slug='admin-edited';
select pg_temp.check_admin_edit((select phone='+972501112233' from public.profiles where slug='admin-edited'),'Admin direct update must reach the owner profile');
select public.publish_profile((select revision from public.profiles where slug='admin-edited'));
select pg_temp.check_admin_edit(exists(select 1 from public.published_profiles where slug='admin-edited' and display_name='Admin name'),'Admin must publish the owner profile');
select public.unpublish_profile();
select pg_temp.check_admin_edit(not exists(select 1 from public.published_profiles where slug='admin-edited'),'Admin must hide the owner profile');
select pg_temp.check_admin_edit(not exists(select 1 from public.profiles where owner_id='a7000000-0000-4000-8000-000000000002'),'Acting must not create an admin-owned profile');
-- The same header from a non-admin is ignored: no foreign profile is reachable.
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000003',true);
select pg_temp.check_admin_edit(private.editor_owner()='a7000000-0000-4000-8000-000000000003','Non-admin header must be ignored');
update public.profiles set display_name='Hijacked' where slug='admin-edited';
do $$ begin
 begin
  perform public.save_profile_section(1,'appearance','{"display_name":"Hijacked"}');
  raise exception 'Non-admin edited a foreign profile';
 exception when no_data_found then null; end;
end $$;
-- Without the header an admin keeps editing only their own data.
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000002',true);
select set_config('request.headers','{}',true);
select pg_temp.check_admin_edit(private.editor_owner()='a7000000-0000-4000-8000-000000000002','Admin without header must stay themselves');
update public.profiles set display_name='Hijacked' where slug='admin-edited';
reset role;
select pg_temp.check_admin_edit((select display_name='Admin name' from public.profiles where slug='admin-edited'),'Foreign updates without acting must be ignored');
set local role authenticated;
select set_config('request.headers','{"x-mesto-edit-owner":"not-a-uuid"}',true);
do $$ begin
 begin
  perform private.editor_owner();
  raise exception 'Malformed owner accepted';
 exception when invalid_parameter_value then null; end;
end $$;
-- Admin list can show unpublished drafts too.
select set_config('request.headers','{}',true);
select pg_temp.check_admin_edit(exists(select 1 from public.admin_search_profiles('admin-edited','all')),'Admin list must include hidden profiles');
select pg_temp.check_admin_edit(not exists(select 1 from public.admin_search_profiles('admin-edited','published')),'Published filter must stay published-only');
reset role;
rollback;
