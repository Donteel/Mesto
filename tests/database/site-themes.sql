begin;
create function pg_temp.check_theme(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email,created_at) values
 ('7e000000-0000-4000-8000-000000000001','theme-admin@mesto.test',now()),
 ('7e000000-0000-4000-8000-000000000002','theme-editor@mesto.test',now());
insert into public.account_roles(user_id,role) values
 ('7e000000-0000-4000-8000-000000000001','admin'),
 ('7e000000-0000-4000-8000-000000000002','editor');

set local role authenticated;
select set_config('request.jwt.claim.sub','7e000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin insert into public.site_themes(theme,mode) values('winter','on');
  raise exception 'Editor switched a theme on';
 exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','7e000000-0000-4000-8000-000000000001',true);
select pg_temp.check_theme(not exists(select 1 from public.active_site_theme()),'No theme by default');
do $$ begin
 begin insert into public.site_themes(theme,mode) values('winter','auto');
  raise exception 'Automatic mode without dates accepted';
 exception when check_violation then null; end;
 begin insert into public.site_themes(theme,starts_on,ends_on) values('winter','2026-02-02','2026-02-01');
  raise exception 'Reversed dates accepted';
 exception when check_violation then null; end;
 begin insert into public.site_themes(theme,settings) values('winter','[]');
  raise exception 'Settings list accepted';
 exception when check_violation then null; end;
 begin insert into public.site_themes(theme) values('../x');
  raise exception 'Bad theme name accepted';
 exception when check_violation then null; end;
end $$;

-- By date: before, first day, last day, after.
insert into public.site_themes(theme,mode,starts_on,ends_on,settings) values
 ('winter','auto',(now() at time zone 'Asia/Jerusalem')::date+1,(now() at time zone 'Asia/Jerusalem')::date+9,'{"snow":false}');
select pg_temp.check_theme(not exists(select 1 from public.active_site_theme()),'Shown too early');
update public.site_themes set starts_on=(now() at time zone 'Asia/Jerusalem')::date;
select pg_temp.check_theme((select theme='winter' and settings->>'snow'='false' from public.active_site_theme()),'First day missing');
update public.site_themes set starts_on=starts_on-5, ends_on=(now() at time zone 'Asia/Jerusalem')::date;
select pg_temp.check_theme(exists(select 1 from public.active_site_theme()),'Last day missing');
update public.site_themes set ends_on=(now() at time zone 'Asia/Jerusalem')::date-1;
select pg_temp.check_theme(not exists(select 1 from public.active_site_theme()),'Shown too late');

-- By hand beats dates, and only one is on.
update public.site_themes set ends_on=(now() at time zone 'Asia/Jerusalem')::date;
insert into public.site_themes(theme,mode) values('spring','on');
select pg_temp.check_theme((select theme='spring' from public.active_site_theme()),'By hand must win');
update public.site_themes set mode='on' where theme='winter';
select pg_temp.check_theme((select count(*)=1 from public.site_themes where mode='on'),'Two themes on');
select pg_temp.check_theme((select theme='winter' from public.active_site_theme()),'Wrong theme on');

select set_config('request.jwt.claim.sub','7e000000-0000-4000-8000-000000000002',true);
select pg_temp.check_theme(not exists(select 1 from public.site_themes),'Editor must not list themes');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.check_theme((select theme='winter' from public.active_site_theme()),'Visitors must see the theme');
do $$ begin
 begin perform 1 from public.site_themes; raise exception 'Theme table readable';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
