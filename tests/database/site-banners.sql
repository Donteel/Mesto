begin;
create function pg_temp.check_banner(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email,created_at) values
 ('ba000000-0000-4000-8000-000000000001','banner-admin@mesto.test',now()),
 ('ba000000-0000-4000-8000-000000000002','banner-editor@mesto.test',now());
insert into public.account_roles(user_id,role) values
 ('ba000000-0000-4000-8000-000000000001','admin'),
 ('ba000000-0000-4000-8000-000000000002','editor');

-- An editor (and any other account) neither sees nor writes banners.
set local role authenticated;
select set_config('request.jwt.claim.sub','ba000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin insert into public.site_banners(title_ru,title_he,body_ru,body_he) values('a','a','a','a');
  raise exception 'Editor created a banner';
 exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','ba000000-0000-4000-8000-000000000001',true);
insert into public.site_banners(code,title_ru,title_he,body_ru,body_he,url,button_ru,button_he,starts_on,ends_on,active,created_at) values
 ('aaaaaaa1','Old','Old','t','t','','','',null,null,true,now()-interval '2 days'),
 ('aaaaaaa2','Today','Today','t','t','/news?a=1','Go','Go',(now() at time zone 'Asia/Jerusalem')::date,(now() at time zone 'Asia/Jerusalem')::date,true,now()),
 ('aaaaaaa3','Later','Later','t','t','','','',(now() at time zone 'Asia/Jerusalem')::date+1,null,true,now()),
 ('aaaaaaa4','Over','Over','t','t','','','',null,(now() at time zone 'Asia/Jerusalem')::date-1,true,now()),
 ('aaaaaaa5','Off','Off','t','t','https://example.com/x','Go','Go',null,null,false,now());
do $$
declare bad text;
begin
 foreach bad in array array['//evil.test','javascript:alert(1)','http://a.test','/\evil.test','https://','https:///x','/a b'] loop
  begin insert into public.site_banners(title_ru,title_he,body_ru,body_he,url,button_ru,button_he) values('a','a','a','a',bad,'b','b');
   raise exception 'Bad address accepted: %', bad;
  exception when check_violation then null; end;
 end loop;
 begin insert into public.site_banners(title_ru,title_he,body_ru,body_he,url) values('a','a','a','a','/news');
  raise exception 'Address without a button accepted';
 exception when check_violation then null; end;
 begin insert into public.site_banners(title_ru,title_he,body_ru,body_he,show_sides,show_feed) values('a','a','a','a',false,false);
  raise exception 'Banner without a place accepted';
 exception when check_violation then null; end;
 begin insert into public.site_banners(title_ru,title_he,body_ru,body_he,starts_on,ends_on) values('a','a','a','a','2026-02-02','2026-02-01');
  raise exception 'Reversed dates accepted';
 exception when check_violation then null; end;
end $$;
do $$ begin
 begin insert into public.site_banners(title_ru,title_he,body_ru,body_he) values('a','a','a','');
  raise exception 'Empty text without a picture accepted';
 exception when check_violation then null; end;
 begin insert into public.site_banners(title_ru,title_he,body_ru,body_he,image_ru) values('a','a','a','a','../secret');
  raise exception 'Bad picture name accepted';
 exception when check_violation then null; end;
end $$;
insert into public.site_banners(title_ru,title_he,body_ru,body_he,image_ru,active) values
 ('Pic','Pic','','','ba000000-0000-4000-8000-00000000000f-a',false);
insert into public.site_banners(title_ru,title_he,body_ru,body_he,url,button_ru,button_he,active) values('Home','Home','a','a','/','b','b',false);

select set_config('request.jwt.claim.sub','ba000000-0000-4000-8000-000000000002',true);
select pg_temp.check_banner(not exists(select 1 from public.site_banners),'Editor must not list banners');
do $$ begin
 begin perform public.record_banner_event('aaaaaaa2','shown'); raise exception 'Browser role recorded an event';
 exception when insufficient_privilege then null; end;
end $$;

-- Visitors get only the live ones, newest first, and cannot read the table.
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.check_banner((select array_agg(code) from public.active_banners())=array['aaaaaaa2','aaaaaaa1'],'Wrong live banners');
do $$ begin
 begin perform 1 from public.site_banners; raise exception 'Banner table readable';
 exception when insufficient_privilege then null; end;
 begin perform public.admin_banner_stats(); raise exception 'Stats readable by visitors';
 exception when insufficient_privilege then null; end;
end $$;

set local role service_role;
select public.record_banner_event('aaaaaaa2','shown');
select public.record_banner_event('aaaaaaa2','shown');
select public.record_banner_event('aaaaaaa2','clicked');
select public.record_banner_event('aaaaaaa5','shown');
select public.record_banner_event('ffffffff','shown');
do $$ begin
 begin perform public.record_banner_event('aaaaaaa2','bought'); raise exception 'Unknown event accepted';
 exception when invalid_parameter_value then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','ba000000-0000-4000-8000-000000000002',true);
select pg_temp.check_banner(not exists(select 1 from public.admin_banner_stats()),'Editor must not see stats');
select set_config('request.jwt.claim.sub','ba000000-0000-4000-8000-000000000001',true);
select pg_temp.check_banner((select count(*)=1 and bool_and(shown=2 and clicked=1 and closed=0) from public.admin_banner_stats()),'Banner counters wrong');
delete from public.site_banners where code='aaaaaaa2';
select pg_temp.check_banner(not exists(select 1 from public.admin_banner_stats()),'Counters must go with the banner');
rollback;
