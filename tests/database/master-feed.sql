begin;
create function pg_temp.feed_check(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email) values
 ('af000000-0000-4000-8000-000000000001','feed-master@mesto.test'),
 ('af000000-0000-4000-8000-000000000002','feed-admin@mesto.test'),
 ('af000000-0000-4000-8000-000000000003','feed-client@mesto.test'),
 ('af000000-0000-4000-8000-000000000004','feed-draft@mesto.test'),
 ('af000000-0000-4000-8000-000000000005','feed-client2@mesto.test'),
 ('af000000-0000-4000-8000-000000000006','feed-client3@mesto.test');
insert into public.account_roles(user_id,role) values('af000000-0000-4000-8000-000000000002','admin');
insert into public.profiles(id,owner_id,slug,display_name,description,category_code,service_city_codes) values
 ('af100000-0000-4000-8000-000000000001','af000000-0000-4000-8000-000000000001','feed-master','Feed Master','Plumbing','other',array['haifa']),
 ('af100000-0000-4000-8000-000000000004','af000000-0000-4000-8000-000000000004','feed-draft','Feed Draft','Draft page','other',array['haifa']);
set local role authenticated;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000001',true);
select public.publish_profile(1);
reset role;
delete from public.owner_alerts;
insert into public.feed_post_media(id,profile_id,object_path,byte_size,width,height) values
 ('af200000-0000-4000-8000-000000000001','af100000-0000-4000-8000-000000000001','af200000-0000-4000-8000-000000000001.webp',1000,800,600),
 ('af200000-0000-4000-8000-000000000002','af100000-0000-4000-8000-000000000001','af200000-0000-4000-8000-000000000002.webp',1000,800,600),
 ('af200000-0000-4000-8000-000000000003','af100000-0000-4000-8000-000000000004','af200000-0000-4000-8000-000000000003.webp',1000,800,600);

-- Nobody reads or writes the tables directly.
set local role anon;
do $$ begin
 begin perform 1 from public.feed_posts; raise exception 'Anon read posts';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin insert into public.feed_posts(short_id,profile_id,kind,lang,nonce) values('aaaaaaaa','af100000-0000-4000-8000-000000000001','news','ru',gen_random_uuid());
  raise exception 'Direct insert accepted';
 exception when insufficient_privilege then null; end;
end $$;

-- The master writes a post with two photos (an old page may still send 'work'); a repeat with the same nonce returns the same post.
select set_config('test.code', public.create_feed_post('work','ru','Заменил бойлер на 120 литров',
  array['af200000-0000-4000-8000-000000000002','af200000-0000-4000-8000-000000000001']::uuid[],null,null,
  'af300000-0000-4000-8000-000000000001'),true);
select pg_temp.feed_check(public.create_feed_post('work','ru','Заменил бойлер на 120 литров',
  array['af200000-0000-4000-8000-000000000002','af200000-0000-4000-8000-000000000001']::uuid[],null,null,
  'af300000-0000-4000-8000-000000000001')=current_setting('test.code'),'Same nonce returns the same post');
do $$ begin
 begin perform public.create_feed_post('news','ru','',null,null,null,gen_random_uuid()); raise exception 'Empty post accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.create_feed_post('news','ru','ок',null,null,null,gen_random_uuid()); raise exception 'Two-letter post accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.create_feed_post('offer','ru','Скидка без даты окончания',null,null,null,gen_random_uuid()); raise exception 'Offer without date';
 exception when invalid_parameter_value then null; end;
 begin perform public.create_feed_post('offer','ru','Скидка на очень долгий срок',null,current_date+90,null,gen_random_uuid()); raise exception 'Offer too long';
 exception when invalid_parameter_value then null; end;
 begin perform public.create_feed_post('news','ru','Пишите мне в t.me/spammer',null,null,null,gen_random_uuid()); raise exception 'Link accepted';
 exception when invalid_text_representation then null; end;
 begin perform public.create_feed_post('work','ru','Чужое фото',array['af200000-0000-4000-8000-000000000003']::uuid[],null,null,gen_random_uuid()); raise exception 'Foreign photo accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.create_feed_post('work','ru','Фото уже в посте',array['af200000-0000-4000-8000-000000000001']::uuid[],null,null,gen_random_uuid()); raise exception 'Used photo accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.create_feed_post('joined','ru','Новый мастер на сайте',null,null,null,gen_random_uuid()); raise exception 'Joined post created by a person';
 exception when invalid_parameter_value then null; end;
end $$;
select public.create_feed_post('offer','ru','Скидка 15% на установку смесителей',null,(now() at time zone 'Asia/Jerusalem')::date+10,25000,gen_random_uuid());
do $$ begin
 begin perform public.create_feed_post('offer','ru','Скидка 15% на установку смесителей',null,(now() at time zone 'Asia/Jerusalem')::date+10,null,gen_random_uuid()); raise exception 'Duplicate accepted';
 exception when unique_violation then null; end;
end $$;
select public.create_feed_post('news','he','בחופשה מ־1 עד 7 בינואר',null,null,null,gen_random_uuid());
-- Three posts a day.
do $$ begin
 begin perform public.create_feed_post('news','ru','Четвёртый пост за день не пройдёт',null,null,null,gen_random_uuid()); raise exception 'Daily limit ignored';
 exception when program_limit_exceeded then null; end;
end $$;
reset role;
select pg_temp.feed_check((select array_agg(id order by position) = array['af200000-0000-4000-8000-000000000002','af200000-0000-4000-8000-000000000001']::uuid[]
  from public.feed_post_media where post_id=(select id from public.feed_posts where short_id=current_setting('test.code'))),'Photos keep their order');
select pg_temp.feed_check((select count(*)=3 from public.owner_alerts where kind='post_published'),'Every post alerts the owner');
select pg_temp.feed_check((select category_code='other' from public.feed_posts where short_id=current_setting('test.code')),'Category is taken from the page');

-- A page that is not published cannot write.
set local role authenticated;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000004',true);
do $$ begin
 begin perform public.create_feed_post('news','ru','Пост со скрытой страницы',null,null,null,gen_random_uuid()); raise exception 'Hidden page wrote a post';
 exception when insufficient_privilege then null; end;
end $$;

-- Guests read the feed; the city filter follows the master's areas; like counts stay private.
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.feed_check((select count(*)=3 from public.feed_nearby('', null)),'Whole-country feed shows all posts');
select pg_temp.feed_check((select count(*)=1 from public.feed_nearby('', 'offer')),'Kind filter');
select pg_temp.feed_check((select bool_and(like_count is null and not liked) from public.feed_nearby('', null)),'Guests see no like counts');
-- One list, nearest first: city, then its zone, then the whole country.
select pg_temp.feed_check((select count(*)=3 and bool_and(tier=0) from public.feed_nearby('haifa', null)),'Haifa master is first in Haifa');
select pg_temp.feed_check((select count(*)=3 and bool_and(tier=2) from public.feed_nearby('il-22', null)),'Far city sees the master last, still in the list');
select pg_temp.feed_check((select count(*)=2 from public.feed_nearby('haifa', null, 0,
  (select published_at from public.feed_nearby('haifa', null) limit 1),
  (select id from public.feed_nearby('haifa', null) limit 1))),'Nearby cursor paging');
reset role;
do $$ declare r public.published_profiles; begin
  select * into r from public.published_profiles where slug = 'feed-master';
  r.service_country := false; r.service_region_codes := '{}'; r.service_city_codes := array['il-33'];
  perform pg_temp.feed_check(private.feed_place_tier(r, 'il-33') = 0, 'Own city is tier 0');
  perform pg_temp.feed_check(private.feed_place_tier(r, 'il-53') = 1, 'Another city of the zone is tier 1');
  perform pg_temp.feed_check(private.feed_place_tier(r, 'il-22') = 2, 'Other zone is tier 2');
  perform pg_temp.feed_check(private.feed_place_tier(r, 'zone-haifa') = 0, 'Chosen zone is tier 0');
  r.service_city_codes := '{}'; r.service_region_codes := array['haifa'];
  perform pg_temp.feed_check(private.feed_place_tier(r, 'il-53') = 1, 'Zone-wide master is tier 1 in a city of the zone');
  r.service_region_codes := '{}'; r.service_country := true;
  perform pg_temp.feed_check(private.feed_place_tier(r, 'il-53') = 2, 'Whole-country master comes last');
end $$;
set local role anon;
select pg_temp.feed_check((select jsonb_array_length(media)=2 from public.feed_post('feed-master', current_setting('test.code'))),'Single post with media');
select pg_temp.feed_check((select count(*)=1 from public.feed_media_access('af200000-0000-4000-8000-000000000001') where public_file),'Photo of a visible post is public');
select pg_temp.feed_check(not exists(select 1 from public.feed_media_access('af200000-0000-4000-8000-000000000003')),'Waiting photo is not public');
do $$ begin
 begin perform public.toggle_feed_like((select id from public.feed_posts limit 1)); raise exception 'Guest liked';
 exception when insufficient_privilege then null; end;
end $$;

-- A client likes; the owner sees the count, the client only their own heart.
set local role authenticated;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000003',true);
select pg_temp.feed_check(public.toggle_feed_like((select id from public.feed_post('feed-master', current_setting('test.code')))),'Like on');
select pg_temp.feed_check((select liked and like_count is null from public.feed_post('feed-master', current_setting('test.code'))),'Client sees own like, not the count');
select pg_temp.feed_check(not public.toggle_feed_like((select id from public.feed_post('feed-master', current_setting('test.code')))),'Like off');
select public.toggle_feed_like((select id from public.feed_post('feed-master', current_setting('test.code'))));
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000001',true);
select pg_temp.feed_check((select like_count=1 from public.feed_post('feed-master', current_setting('test.code'))),'Owner sees the count');
select pg_temp.feed_check((select count(*)=3 from public.own_feed_posts()),'Owner lists own posts');
do $$ begin
 begin perform public.toggle_feed_like((select id from public.feed_post('feed-master', current_setting('test.code')))); raise exception 'Own like';
 exception when insufficient_privilege then null; end;
end $$;

-- The owner edits text; the client cannot.
select public.update_feed_post((select id from public.own_feed_posts() where short_id=current_setting('test.code')),'Заменил бойлер, работа заняла полдня',null,null);
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.update_feed_post((select id from public.feed_nearby('', 'news') limit 1),'Чужой пост меняю',null,null); raise exception 'Client edited a post';
 exception when no_data_found then null; end;
 begin perform public.delete_feed_post((select id from public.feed_nearby('', 'news') limit 1)); raise exception 'Client deleted a post';
 exception when no_data_found then null; end;
end $$;
reset role;
select pg_temp.feed_check((select body='Заменил бойлер, работа заняла полдня' and edited_at is not null and kind='news' from public.feed_posts where short_id=current_setting('test.code')),'Edit saved, old work kind stored as a plain post');
-- A post can be marked as an offer with an end date, and the mark taken off.
set local role authenticated;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000001',true);
select public.update_feed_post((select id from public.own_feed_posts() where short_id=current_setting('test.code')),'Заменил бойлер, работа заняла полдня',(now() at time zone 'Asia/Jerusalem')::date+5,9900);
reset role;
select pg_temp.feed_check((select kind='offer' and offer_price_agorot=9900 from public.feed_posts where short_id=current_setting('test.code')),'Post marked as an offer');
set local role authenticated;
select public.update_feed_post((select id from public.own_feed_posts() where short_id=current_setting('test.code')),'Заменил бойлер, работа заняла полдня',null,null);
reset role;
select pg_temp.feed_check((select kind='news' and offer_until is null from public.feed_posts where short_id=current_setting('test.code')),'Offer mark taken off');

-- Three different people report the offer: it is hidden until an admin decides.
set local role authenticated;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000003',true);
select public.report_feed_post((select id from public.feed_nearby('', 'offer')),'spam','');
select public.report_feed_post((select id from public.feed_nearby('', 'offer')),'spam','');
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000005',true);
select public.report_feed_post((select id from public.feed_nearby('', 'offer')),'fraud','');
reset role;
select pg_temp.feed_check((select report_count=2 and status='published' from public.feed_posts where kind='offer'),'Repeat report counted once');
select pg_temp.feed_check((select count(*)=1 from public.owner_alerts where kind='post_reported'),'First report alerts');
-- Guest reports reach the admin but never hide a post on their own.
select public.report_feed_post_guest((select id from public.feed_posts where kind='offer'),'abuse','','g:0123456789abcdef0123456789abcdef');
select public.report_feed_post_guest((select id from public.feed_posts where kind='offer'),'abuse','','g:fedcba9876543210fedcba9876543210');
select pg_temp.feed_check((select report_count=4 and status='published' from public.feed_posts where kind='offer'),'Guest reports do not hide');
set local role authenticated;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000006',true);
select public.report_feed_post((select id from public.feed_nearby('', 'offer')),'spam','');
reset role;
select pg_temp.feed_check((select status='hidden' and hidden_reason='auto:reports' from public.feed_posts where kind='offer'),'Third signed-in report hides');
select pg_temp.feed_check((select count(*)=2 from public.owner_alerts where kind='post_reported'),'Hiding alerts');
select pg_temp.feed_check(exists(select 1 from public.chat_messages m join public.chat_threads t on t.id=m.thread_id
  where t.team and t.profile_id='af100000-0000-4000-8000-000000000001' and m.card->>'kind'='post_hidden'),'Auto-hidden post told in team chat');
set local role anon;
select pg_temp.feed_check((select count(*)=0 from public.feed_nearby('', 'offer')),'Hidden post left the feed');
do $$ begin
 begin perform public.report_feed_post_guest((select id from public.feed_posts limit 1),'spam','','g:0123456789abcdef0123456789abcdef'); raise exception 'Anon called guest report';
 exception when insufficient_privilege then null; end;
 begin perform public.admin_feed_posts('all',1); raise exception 'Anon used moderation';
 exception when insufficient_privilege then null; end;
end $$;
reset role;

-- The admin restores it; then hides the news post with a reason sent to the master.
set local role authenticated;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.admin_feed_posts('all',1); raise exception 'Client used moderation';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000002',true);
select pg_temp.feed_check((select count(*)=1 from public.admin_feed_posts('reported',1)),'Reported filter');
select public.admin_restore_feed_post((select id from public.admin_feed_posts('hidden',1)));
select pg_temp.feed_check((select count(*)=0 from public.admin_feed_posts('reported',1)),'Restore resolves reports');
select public.admin_hide_feed_post((select id from public.admin_feed_posts('all',1) where kind='news' and lang='he'),'Реклама другого сайта');
reset role;
select pg_temp.feed_check((select status='hidden' from public.feed_posts where kind='news' and lang='he'),'Admin hid the post');
select pg_temp.feed_check((select count(*)=2 from public.chat_messages m join public.chat_threads t on t.id=m.thread_id
  where t.team and t.profile_id='af100000-0000-4000-8000-000000000001' and m.card->>'kind'='post_hidden'),'Master told in team chat');

-- Unpublishing the page hides every post; publishing again brings them back.
update public.profile_publications set moderation_blocked=true where profile_id='af100000-0000-4000-8000-000000000001';
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.feed_check((select count(*)=0 from public.feed_nearby('', null)),'Blocked page hides posts');
select pg_temp.feed_check(not exists(select 1 from public.feed_media_access('af200000-0000-4000-8000-000000000001')),'Blocked page hides photos');
reset role;
update public.profile_publications set moderation_blocked=false where profile_id='af100000-0000-4000-8000-000000000001';

-- Counters only for visible posts, through the service role.
set local role service_role;
select public.record_post_events(array[current_setting('test.code'), current_setting('test.code')],'feed_shown');
reset role;
select pg_temp.feed_check((select count=1 from public.analytics_post_events where event='feed_shown'),'Impression counted once per call');

-- Deleting a post releases its photos; cleanup queues the files.
set local role authenticated;
select set_config('request.jwt.claim.sub','af000000-0000-4000-8000-000000000001',true);
select public.delete_feed_post((select id from public.own_feed_posts() where short_id=current_setting('test.code')));
reset role;
select pg_temp.feed_check(not exists(select 1 from public.feed_post_media where post_id is not null),'Photos released');
update public.feed_post_media set created_at = now() - interval '2 days';
set local role service_role;
select pg_temp.feed_check((select count(*)=3 from public.claim_feed_media_trash()),'Loose files handed out for removal');
reset role;
select pg_temp.feed_check(not exists(select 1 from public.feed_media_trash),'Trash claimed');
rollback;
