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

-- An anonymous visitor asks; the question is public at once and its address is returned.
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.qa_check(public.submit_question('ru','Сколько стоит маникюр в Хайфе?','Подробности','beauty','skolko-stoit-manikyur')='skolko-stoit-manikyur','Address returned');
select pg_temp.qa_check(public.submit_question('ru','Сколько стоит маникюр в Хайфе?','Повтор','beauty','skolko-stoit-manikyur')='skolko-stoit-manikyur','Repeat opens the same question');
select pg_temp.qa_check((select count(*)=1 from public.qa_questions where status='published' and not asked_by_team),'Visitor question is public at once');
do $$ begin
 begin perform public.submit_question('ru','short','','beauty','short-slug'); raise exception 'Short title accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.submit_question('ru','Valid enough title?','','nonsense','valid-slug'); raise exception 'Unknown section accepted';
 exception when invalid_parameter_value then null; end;
 begin insert into public.qa_questions(slug,locale,title) values('direct-insert','ru','Direct insert question'); raise exception 'Anon inserted directly';
 exception when insufficient_privilege then null; end;
 begin perform public.submit_question('ru','Лучший мастер тут: www.spam-site.com','','beauty','spam-link'); raise exception 'Link accepted';
 exception when invalid_text_representation then null; end;
 begin perform public.submit_question('ru','Где сделать ресницы недорого?','пишите https://t.me/spam','beauty','spam-link2'); raise exception 'Link in body accepted';
 exception when invalid_text_representation then null; end;
end $$;
reset role;
select pg_temp.qa_check((select count(*)=1 and bool_and(status='published' and published_at is not null and author_id is null) from public.qa_questions),'Duplicate submit stored once, without author');
select pg_temp.qa_check((select count(*)=1 from public.owner_alerts where kind='question_submitted'),'New question alerts the owner');

-- A regular user asks (published at once) but cannot hide or change questions.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000003',true);
select public.submit_question('ru','Как найти электрика с лицензией?','','home','kak-nayti-elektrika');
select pg_temp.qa_check((select count(*)=2 from public.qa_questions),'Visitor sees both published questions');
update public.qa_questions set status='rejected';
reset role;
select pg_temp.qa_check(not exists(select 1 from public.qa_questions where status<>'published'),'Visitor must not hide questions');
select pg_temp.qa_check((select author_id='a9000000-0000-4000-8000-000000000003' from public.qa_questions where slug='kak-nayti-elektrika'),'Signed-in author is kept privately');
select pg_temp.qa_check((select count(*)=2 from public.owner_alerts where kind='question_submitted'),'Every visitor question alerts the owner');
-- Per-account limit: 5 questions an hour.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000003',true);
select public.submit_question('ru','Лимит вопрос номер '||n||' для проверки','','other','limit-'||n) from generate_series(2,5) n;
do $$ begin
 begin perform public.submit_question('ru','Шестой вопрос за час не пройдёт','','other','limit-6'); raise exception 'Hourly limit ignored';
 exception when program_limit_exceeded then null; end;
end $$;
reset role;
delete from public.qa_questions where slug like 'limit-%';

-- An admin asking through the public form writes as the team, without an owner alert.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000002',true);
select public.submit_question('ru','Как выбрать мастера на Mesto: www.mesto.co.il','','pros','kak-vybrat-mastera');
reset role;
select pg_temp.qa_check((select asked_by_team and status='published' from public.qa_questions where slug='kak-vybrat-mastera'),'Admin question is a team question');
select pg_temp.qa_check(not exists(select 1 from public.owner_alerts where kind='question_submitted' and payload->>'title' like 'Как выбрать мастера%'),'Team question does not alert');
delete from public.qa_questions where slug='kak-vybrat-mastera';

-- The admin answers as the team, directly and through the public form.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000002',true);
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
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000002',true);
select public.submit_answer((select id from public.qa_questions where slug='kak-nayti-elektrika'),'Ищите электрика с лицензией, спросите номер и проверьте его.');
reset role;
select pg_temp.qa_check((select a.author_kind='team' and a.status='published' and a.author_id='a9000000-0000-4000-8000-000000000002' from public.qa_answers a join public.qa_questions q on q.id=a.question_id where q.slug='kak-nayti-elektrika'),'Admin answer from the public form is a published team answer');
select pg_temp.qa_check((select has_team_answer from public.qa_questions where slug='kak-nayti-elektrika'),'Team answer is counted');
select pg_temp.qa_check(not exists(select 1 from public.owner_alerts where kind='answer_submitted'),'Team answers do not alert');
delete from public.qa_answers a using public.qa_questions q where q.id=a.question_id and q.slug='kak-nayti-elektrika';

-- Anonymous readers see the published question and its answers, never who asked.
update public.qa_questions set status='rejected' where slug='kak-nayti-elektrika';
set local role anon;
select pg_temp.qa_check((select count(*)=1 from public.qa_questions),'Anon sees only published questions');
reset role;
update public.qa_questions set status='published' where slug='kak-nayti-elektrika';
set local role anon;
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

-- Any signed-in account answers once per question, published at once: an
-- account without a visible page answers as a user, signed with its account name.
insert into public.account_identities(user_id,display_name) values('a9000000-0000-4000-8000-000000000003','Анна');
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000003',true);
select public.submit_answer((select id from public.qa_questions where slug='kak-nayti-elektrika'),'Я искала через знакомых, проверяйте лицензию.');
do $$ begin
 begin perform public.submit_answer((select id from public.qa_questions where slug='kak-nayti-elektrika'),'Second answer from the same user'); raise exception 'Second user answer accepted';
 exception when unique_violation then null; end;
 begin perform public.submit_answer((select id from public.qa_questions where slug='skolko-stoit-manikyur'),'Пишите мне на www.user-spam.ru'); raise exception 'Link in user answer accepted';
 exception when invalid_text_representation then null; end;
end $$;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000004',true);
select public.submit_answer((select id from public.qa_questions where slug='kak-nayti-elektrika'),'Hidden page master answers as a plain user.');
reset role;
select pg_temp.qa_check((select count(*)=2 and bool_and(a.author_kind='user' and a.profile_id is null and a.status='published') from public.qa_answers a join public.qa_questions q on q.id=a.question_id where q.slug='kak-nayti-elektrika' and a.author_kind<>'team'),'Accounts without a visible page answer as users');
select pg_temp.qa_check((select count(*)=1 and bool_and(payload->>'author'='user' and payload->>'name'='Анна' and payload->>'slug'='kak-nayti-elektrika') from public.owner_alerts where kind='answer_submitted' and payload->>'name'='Анна'),'User answer alerts the owner');
set local role anon;
select pg_temp.qa_check((select count(*)=2 from public.qa_public_answers((select id from public.qa_questions where slug='kak-nayti-elektrika'))),'User answers are public');
select pg_temp.qa_check((select count(*)=1 from public.qa_public_answers((select id from public.qa_questions where slug='kak-nayti-elektrika')) where author_kind='user' and user_name='Анна' and master_slug is null),'User answer carries the account name, no page');
select pg_temp.qa_check((select count(*)=1 from public.qa_public_answers((select id from public.qa_questions where slug='kak-nayti-elektrika')) where author_kind='user' and user_name is null),'Account without a name has no name');
do $$ begin
 begin perform * from public.qa_answer_user_names(array[gen_random_uuid()]); raise exception 'Anon read user names';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000003',true);
select pg_temp.qa_check(not exists(select 1 from public.qa_answer_user_names(array(select id from public.qa_answers))),'Only admins read user names');
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000002',true);
select pg_temp.qa_check((select count(*)=2 and count(*) filter (where user_name='Анна')=1 from public.qa_answer_user_names(array(select id from public.qa_answers))),'Admin reads user names');
reset role;
delete from public.qa_answers where author_kind='user';
delete from public.owner_alerts where kind='answer_submitted';

set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000001',true);
select public.submit_answer((select id from public.qa_questions where slug='skolko-stoit-manikyur'),'Гель-лак у меня 150 шекелей, снятие бесплатно.');
do $$ begin
 begin perform public.submit_answer((select id from public.qa_questions where slug='skolko-stoit-manikyur'),'Second answer from the same master'); raise exception 'Second answer accepted';
 exception when unique_violation then null; end;
 begin perform public.submit_answer((select id from public.qa_questions where slug='kak-nayti-elektrika'),'Звоните мне, все подробности на www.my-site.ru'); raise exception 'Link in answer accepted';
 exception when invalid_text_representation then null; end;
 begin update public.qa_answers set status='rejected'; exception when insufficient_privilege then null; end;
end $$;
select pg_temp.qa_check((select count(*)=1 and bool_and(status='published') from public.qa_answers),'Master sees own published answer');
reset role;
select pg_temp.qa_check((select status='published' from public.qa_answers where author_kind='master'),'Master answer is public at once and the master cannot hide it via update');
select pg_temp.qa_check((select count(*)=1 and bool_and(payload->>'name'='QA Master') from public.owner_alerts where kind='answer_submitted'),'Master answer alerts the owner');
set local role anon;
select pg_temp.qa_check((select count(*)=2 from public.qa_public_answers((select id from public.qa_questions where slug='skolko-stoit-manikyur'))),'Both answers are public');
select pg_temp.qa_check((select master_slug='qa-master' and master_name='QA Master' from public.qa_public_answers((select id from public.qa_questions where slug='skolko-stoit-manikyur')) where author_kind='master'),'Master answer links the page');
reset role;
select pg_temp.qa_check((select answer_count=2 from public.qa_questions where slug='skolko-stoit-manikyur'),'Published master answer is counted');
-- The admin hides an answer afterwards and shows it again.
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000002',true);
update public.qa_answers set status='rejected' where author_kind='master';
reset role;
select pg_temp.qa_check((select answer_count=1 from public.qa_questions where slug='skolko-stoit-manikyur'),'Hidden answer is not counted');
update public.qa_answers set status='published' where author_kind='master';
-- A hidden page hides its answers.
update public.profile_publications set moderation_blocked=true where profile_id='a9100000-0000-4000-8000-000000000001';
set local role anon;
select pg_temp.qa_check((select count(*)=1 from public.qa_public_answers((select id from public.qa_questions where slug='skolko-stoit-manikyur'))),'Blocked master answer is hidden');
reset role;
select pg_temp.qa_check((select answer_count=1 from public.qa_questions where slug='skolko-stoit-manikyur'),'Blocked master answer is not counted');
set local role authenticated;
select set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.submit_answer((select id from public.qa_questions where slug='kak-nayti-elektrika'),'Blocked master tries to answer as a user.'); raise exception 'Blocked page answered';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Deleting the question removes its answers.
delete from public.qa_questions where slug='skolko-stoit-manikyur';
select pg_temp.qa_check(not exists(select 1 from public.qa_answers),'Answers go with the question');
rollback;
