begin;
create temporary table team_news_results(label text);
grant all on team_news_results to authenticated, anon, service_role;
create function pg_temp.tn_assert(ok boolean, label text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL: %',label;end if;insert into team_news_results values(label);end$$;
create function pg_temp.tn_expect(statement text, expected text, label text) returns void language plpgsql as $$begin begin execute statement;exception when others then if sqlstate=expected then insert into team_news_results values(label);return;end if;raise exception 'FAIL: % (got %: %)',label,sqlstate,sqlerrm;end;raise exception 'FAIL: %',label;end$$;
create function pg_temp.tn_doc(body text, asset text) returns jsonb language sql as $$select jsonb_build_object('version',1,'type','doc','content',jsonb_build_array(jsonb_build_object('type','newsImage','attrs',jsonb_build_object('assetId',asset,'width',1600,'height',900,'caption','','alt','Picture')),jsonb_build_object('type','paragraph','content',jsonb_build_array(jsonb_build_object('type','text','text',body)))))$$;
create function pg_temp.tn_publish(suffix text, body_he text default 'עברית', images jsonb default null) returns boolean language sql as $$
 select public.publish_team_news(('f1000000-0000-4000-8000-00000000000'||suffix)::uuid,'Новость',pg_temp.tn_doc('Текст','f2000000-0000-4000-8000-00000000000'||suffix),'חדשות',pg_temp.tn_doc(body_he,'f3000000-0000-4000-8000-00000000000'||suffix),
  coalesce(images,jsonb_build_array(jsonb_build_object('id','f2000000-0000-4000-8000-00000000000'||suffix,'width',1600,'height',900,'bytes',1000),jsonb_build_object('id','f3000000-0000-4000-8000-00000000000'||suffix,'width',1600,'height',900,'bytes',1000))))$$;

set local role authenticated;
select pg_temp.tn_expect($q$select pg_temp.tn_publish('1')$q$,'42501','signed-in visitor cannot publish');
set local role anon;
select pg_temp.tn_expect($q$select pg_temp.tn_publish('1')$q$,'42501','guest cannot publish');
set local role service_role;
select pg_temp.tn_expect($q$select pg_temp.tn_publish('1','')$q$,'23514','text node must not be empty');
select pg_temp.tn_expect($q$select pg_temp.tn_publish('1','עברית','[]')$q$,'23514','picture that was not uploaded rejected');
select pg_temp.tn_expect($q$select pg_temp.tn_publish('1','עברית','[{"id":"f2000000-0000-4000-8000-000000000001","width":1600,"height":900,"bytes":1},{"id":"f3000000-0000-4000-8000-000000000001","width":800,"height":900,"bytes":1}]')$q$,'23514','picture size must match');
select pg_temp.tn_assert((select count(*)=0 from public.news_posts where id='f1000000-0000-4000-8000-000000000001'),'a refused post leaves nothing behind');
select pg_temp.tn_assert(pg_temp.tn_publish('1'),'server publishes a post');
select pg_temp.tn_assert(not pg_temp.tn_publish('1'),'repeated call changes nothing');
set local role anon;
select pg_temp.tn_assert((select title='Новость' and title_he='חדשות' and body='Текст' and body_he='עברית' from public.published_news where id='f1000000-0000-4000-8000-000000000001'),'guest reads both languages');
select pg_temp.tn_assert((select count(*)=2 from public.news_assets where news_id='f1000000-0000-4000-8000-000000000001'),'guest reads both pictures');
set local role service_role;
select pg_temp.tn_publish('2');
select pg_temp.tn_publish('3');
select pg_temp.tn_expect($q$select pg_temp.tn_publish('4')$q$,'PT429','no more than three posts a day');
reset role;
-- An administrator edits the post like any other article.
insert into auth.users(id,email) values('f0000000-0000-4000-8000-000000000001','team-news-admin@mesto.test');
insert into public.account_roles values('f0000000-0000-4000-8000-000000000001','admin');
set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000001',true);
select pg_temp.tn_assert(public.admin_save_news_document('f1000000-0000-4000-8000-000000000001',1,'Правка',pg_temp.tn_doc('Текст','f2000000-0000-4000-8000-000000000001'),'חדשות',pg_temp.tn_doc('עברית','f3000000-0000-4000-8000-000000000001'),true)=2,'administrator can edit the post');
reset role;
select count(*)::int as team_news_passed from team_news_results;
rollback;
