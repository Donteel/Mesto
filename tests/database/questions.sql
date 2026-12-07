begin;
create function pg_temp.qa_check(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email) values
 ('a9000000-0000-4000-8000-000000000001','qa-master@mesto.test'),
 ('a9000000-0000-4000-8000-000000000002','qa-admin@mesto.test'),
 ('a9000000-0000-4000-8000-000000000003','qa-visitor@mesto.test'),
 ('a9000000-0000-4000-8000-000000000004','qa-hidden@mesto.test');
insert into public.account_roles(user_id,role) values('a9000000-0000-4000-8000-000000000002','admin');
insert into public.profiles(id,owner_id,slug,display_name,description,category_code,service_country) values
 ('a9100000-0000-4000-8000-000000000001','a9000000-0000-4000-8000-000000000001','qa-master','QA Master','Manicure at home','manicure',true),
 ('a9100000-0000-4000-8000-000000000004','a9000000-0000-4000-8000-000000000004','qa-hidden','QA Hidden','Draft page','manicure',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000001',true);
select public.publish_profile(1);
reset role;
delete from public.owner_alerts;

-- An anonymous visitor asks; the question waits for review and is not public.
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select public.submit_question('ru','Сколько стоит маникюр в Хайфе?','Подробности','beauty','skolko-stoit-manikyur');
select public.submit_question('ru','Сколько стоит маникюр в Хайфе?','Повтор','beauty','skolko-stoit-manikyur');
select pg_temp.qa_check(not exists(select 1 from public.qa_questions),'Pending question must not be public');
do $$ begin
 begin perform public.submit_question('ru','short','','beauty','short-slug'); raise exception 'Short title accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.submit_question('ru','Valid enough title?','','nonsense','valid-slug'); raise exception 'Unknown section accepted';
 exception when invalid_parameter_value then null; end;
 begin insert into public.qa_questions(slug,locale,title) values('direct-insert','ru','Direct insert question'); raise exception 'Anon inserted directly';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.qa_check((select count(*)=1 and bool_and(status='pending' and author_id is null) from public.qa_questions),'Duplicate submit stored once, without author');
select pg_temp.qa_check((select count(*)=1 from public.owner_alerts where kind='question_submitted'),'New question alerts the owner');

-- A regular user cannot read pending questions or publish them.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000003',true);
select public.submit_question('ru','Как найти электрика с лицензией?','','home','kak-nayti-elektrika');
select pg_temp.qa_check(not exists(select 1 from public.qa_questions),'Visitor must not see pending questions');
update public.qa_questions set status='published';
reset role;
select pg_temp.qa_check(not exists(select 1 from public.qa_questions where status='published'),'Visitor must not publish');
select pg_temp.qa_check((select author_id='a9000000-0000-4000-8000-000000000003' from public.qa_questions where slug='kak-nayti-elektrika'),'Signed-in author is kept privately');

-- The admin publishes and answers as the team.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000002',true);
select pg_temp.qa_check((select count(*)=2 from public.qa_questions),'Admin sees pending questions');
update public.qa_questions set status='published' where slug='skolko-stoit-manikyur';
insert into public.qa_answers(question_id,author_kind,body,status)
  select id,'team','Ответ команды Mesto: цена зависит от района и опыта.','published' from public.qa_questions where slug='skolko-stoit-manikyur';
do $$ begin
 begin insert into public.qa_answers(question_id,author_kind,body,status)
  select id,'master','Admin pretending to be a master answer','published' from public.qa_questions where slug='skolko-stoit-manikyur';
  raise exception 'Admin inserted a master answer';
 exception when insufficient_privilege or check_violation then null; end;
end $$;
reset role;
select pg_temp.qa_check((select published_at is not null and answer_count=1 and has_team_answer from public.qa_questions where slug='skolko-stoit-manikyur'),'Publishing stamps date and counts the team answer');
select pg_temp.qa_check((select author_id='a9000000-0000-4000-8000-000000000002' from public.qa_answers where author_kind='team'),'Team answer records the admin');

-- Anonymous readers see the published question and its answers, never who asked.
set local role anon;
select pg_temp.qa_check((select count(*)=1 from public.qa_questions),'Anon sees only published questions');
do $$ begin
 begin perform author_id from public.qa_questions; raise exception 'Anon read author_id';
 exception when insufficient_privilege then null; end;
 begin perform 1 from public.qa_answers; raise exception 'Anon read answers table';
 exception when insufficient_privilege then null; end;
end $$;
select pg_temp.qa_check((select count(*)=1 and bool_and(author_kind='team') from public.qa_public_answers((select id from public.qa_questions where slug='skolko-stoit-manikyur'))),'Anon reads the team answer');
do $$ begin
 begin perform public.submit_answer((select id from public.qa_questions limit 1),'Anonymous answer should be refused'); raise exception 'Anon answered';
 exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Only a master with a visible page can answer; once per question.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000004',true);
do $$ begin
 begin perform public.submit_answer((select id from public.qa_questions where slug='skolko-stoit-manikyur'),'Hidden page master answer text'); raise exception 'Hidden page answered';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000001',true);
select public.submit_answer((select id from public.qa_questions where slug='skolko-stoit-manikyur'),'Гель-лак у меня 150 шекелей, снятие бесплатно.');
do $$ begin
 begin perform public.submit_answer((select id from public.qa_questions where slug='skolko-stoit-manikyur'),'Second answer from the same master'); raise exception 'Second answer accepted';
 exception when unique_violation then null; end;
 begin perform public.submit_answer((select id from public.qa_questions where slug='kak-nayti-elektrika'),'Answer to unpublished question'); raise exception 'Answered pending question';
 exception when no_data_found then null; end;
 begin update public.qa_answers set status='published'; exception when insufficient_privilege then null; end;
end $$;
select pg_temp.qa_check((select count(*)=1 and bool_and(status='pending') from public.qa_answers),'Master sees only own pending answer');
reset role;
select pg_temp.qa_check((select status='pending' from public.qa_answers where author_kind='master'),'Master cannot publish own answer');
select pg_temp.qa_check((select count(*)=1 and bool_and(payload->>'name'='QA Master') from public.owner_alerts where kind='answer_submitted'),'Master answer alerts the owner');
select pg_temp.qa_check((select answer_count=1 from public.qa_questions where slug='skolko-stoit-manikyur'),'Pending answer is not counted');

-- After review the master answer is public with the current page address.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000002',true);
update public.qa_answers set status='published' where author_kind='master';
reset role;
set local role anon;
select pg_temp.qa_check((select count(*)=2 from public.qa_public_answers((select id from public.qa_questions where slug='skolko-stoit-manikyur'))),'Both answers are public');
select pg_temp.qa_check((select master_slug='qa-master' and master_name='QA Master' from public.qa_public_answers((select id from public.qa_questions where slug='skolko-stoit-manikyur')) where author_kind='master'),'Master answer links the page');
reset role;
select pg_temp.qa_check((select answer_count=2 from public.qa_questions where slug='skolko-stoit-manikyur'),'Published master answer is counted');
-- A hidden page hides its answers.
update public.profile_publications set moderation_blocked=true where profile_id='a9100000-0000-4000-8000-000000000001';
set local role anon;
select pg_temp.qa_check((select count(*)=1 from public.qa_public_answers((select id from public.qa_questions where slug='skolko-stoit-manikyur'))),'Blocked master answer is hidden');
reset role;
-- Deleting the question removes its answers.
delete from public.qa_questions where slug='skolko-stoit-manikyur';
select pg_temp.qa_check(not exists(select 1 from public.qa_answers),'Answers go with the question');
rollback;
