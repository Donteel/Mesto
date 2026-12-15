begin;
create function pg_temp.qe_check(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email,email_confirmed_at) values
 ('ae000000-0000-4000-8000-000000000001','qe-admin@mesto.test',now()),
 ('ae000000-0000-4000-8000-000000000002','qe-asker@mesto.test',now()),
 ('ae000000-0000-4000-8000-000000000003','qe-unconfirmed@mesto.test',null);
insert into public.account_roles(user_id,role) values('ae000000-0000-4000-8000-000000000001','admin');

-- A signed-in visitor, an unconfirmed account and an anonymous visitor ask.
set local role authenticated;
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000002',true);
select public.submit_question('ru','Как оплатить работу мастера?','','pros','qe-kak-oplatit');
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000003',true);
select public.submit_question('ru','Нужен ли договор с мастером?','','pros','qe-dogovor');
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select public.submit_question('ru','Где найти няню на вечер?','','kids','qe-nyanya');
reset role;
select pg_temp.qe_check(not exists(select 1 from public.qa_question_emails),'Questions published at once send no "published" email');
-- Questions that were waiting for review before instant publishing get the email when approved.
update public.qa_questions set status='pending', published_at=null where slug like 'qe-%';
select pg_temp.qe_check(not has_table_privilege('authenticated','public.qa_question_emails','select') and not has_function_privilege('authenticated','public.claim_qa_question_emails()','execute') and not has_function_privilege('anon','public.claim_qa_question_emails()','execute') and not has_function_privilege('authenticated','public.finish_qa_question_email(bigint)','execute'),'Queue and its functions hidden from browser roles');

-- Publishing the questions: one email each for account questions only.
set local role authenticated;
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000001',true);
update public.qa_questions set status='published' where slug like 'qe-%';
update public.qa_questions set title='Как оплатить работу мастера, наличными?' where slug='qe-kak-oplatit';
reset role;
select pg_temp.qe_check((select count(*)=2 and bool_and(kind='question_published') from public.qa_question_emails),'Published account questions are queued once, anonymous ones are not');

create temporary table qe_first as select * from public.claim_qa_question_emails();
select pg_temp.qe_check((select count(*)=1 and bool_and(kind='question_published' and recipient_email='qe-asker@mesto.test' and slug='qe-kak-oplatit' and locale='ru' and not has_answers) from qe_first),'Only the confirmed asker is claimed, with the link data');
select pg_temp.qe_check(not exists(select 1 from public.qa_question_emails e join public.qa_questions q on q.id=e.question_id where q.slug='qe-dogovor'),'Unconfirmed address is dropped');
select pg_temp.qe_check((select count(*)=0 from public.claim_qa_question_emails()),'Leased email is not claimed twice');
select public.finish_qa_question_email((select id from qe_first));

-- Each published answer: one email. Pending answers wait for review.
set local role authenticated;
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000001',true);
insert into public.qa_answers(question_id,author_kind,body,status)
 select id,'team','Ответ команды Mesto, достаточно длинный.','published' from public.qa_questions where slug in ('qe-kak-oplatit','qe-nyanya');
insert into public.qa_answers(question_id,author_kind,body,status)
 select id,'team','Второй ответ, пока на проверке.','pending' from public.qa_questions where slug='qe-kak-oplatit';
reset role;
select pg_temp.qe_check((select count(*)=1 from public.qa_question_emails where kind='answer_published'),'Published answer queues one email; anonymous question and pending answer do not');
set local role authenticated;
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000001',true);
update public.qa_answers set status='published' where body like 'Второй ответ%';
update public.qa_answers set body=body||' Дополнение.' where body like 'Второй ответ%';
reset role;
select pg_temp.qe_check((select count(*)=2 from public.qa_question_emails where kind='answer_published'),'Approving an answer queues it once; editing does not');
create temporary table qe_answers as select * from public.claim_qa_question_emails();
select pg_temp.qe_check((select count(*)=2 and bool_and(kind='answer_published' and has_answers) from qe_answers),'Both answer emails are claimed');
select public.finish_qa_question_email(id) from qe_answers;

-- An answer unpublished before sending is not emailed.
set local role authenticated;
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000001',true);
insert into public.qa_answers(question_id,author_kind,body,status)
 select id,'team','Третий ответ, его снимут.','published' from public.qa_questions where slug='qe-kak-oplatit';
update public.qa_answers set status='rejected' where body like 'Третий ответ%';
reset role;
select pg_temp.qe_check((select count(*)=0 from public.claim_qa_question_emails()),'Withdrawn answer is not emailed');
select pg_temp.qe_check((select count(*)=3 and bool_and(sent_at is not null) from public.qa_question_emails),'Sent emails stay sent');

-- A legacy pending question published with an answer already in place says so.
set local role authenticated;
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000002',true);
select public.submit_question('ru','Сколько ждать мастера по ремонту?','','home','qe-skolko-zhdat');
reset role;
update public.qa_questions set status='pending', published_at=null where slug='qe-skolko-zhdat';
set local role authenticated;
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000001',true);
insert into public.qa_answers(question_id,author_kind,body,status)
 select id,'team','Обычно мастер приходит в течение дня.','published' from public.qa_questions where slug='qe-skolko-zhdat';
update public.qa_questions set status='published' where slug='qe-skolko-zhdat';
reset role;
select pg_temp.qe_check((select count(*)=1 and bool_and(kind='question_published' and has_answers) from public.claim_qa_question_emails()),'One email for a question published with its answer');

-- Hiding and showing a question again does not repeat the "published" email.
set local role authenticated;
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000001',true);
update public.qa_questions set status='rejected' where slug='qe-kak-oplatit';
update public.qa_questions set status='published' where slug='qe-kak-oplatit';
reset role;
select pg_temp.qe_check((select count(*)=0 from public.claim_qa_question_emails()),'Re-showing a hidden question sends nothing');

-- A master answer, now public at once, emails the asker once.
insert into auth.users(id,email) values ('ae000000-0000-4000-8000-000000000009','qe-master@mesto.test');
insert into public.profiles(id,owner_id,slug,display_name,description,category_code,service_country) values
 ('ae100000-0000-4000-8000-000000000009','ae000000-0000-4000-8000-000000000009','qe-master','QE Master','Repairs','manicure',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','ae000000-0000-4000-8000-000000000009',true);
select public.publish_profile(1);
select public.submit_answer((select id from public.qa_questions where slug='qe-kak-oplatit'),'Обычно оплачивают после работы, наличными или переводом.');
reset role;
select pg_temp.qe_check((select count(*)=1 and bool_and(kind='answer_published') from public.claim_qa_question_emails()),'Instant master answer emails the asker');
rollback;
