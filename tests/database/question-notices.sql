begin;
create function pg_temp.qn(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;
insert into auth.users(id,email,raw_user_meta_data) values
 ('ab000000-0000-4000-8000-000000000001','qn-main@mesto.test','{}'),
 ('ab000000-0000-4000-8000-000000000002','qn-extra@mesto.test','{"locale":"ru"}'),
 ('ab000000-0000-4000-8000-000000000003','qn-he@mesto.test','{"locale":"he"}'),
 ('ab000000-0000-4000-8000-000000000004','qn-other@mesto.test','{}'),
 ('ab000000-0000-4000-8000-000000000005','qn-off@mesto.test','{}'),
 ('ab000000-0000-4000-8000-000000000006','qn-admin@mesto.test','{}');
insert into public.account_roles(user_id,role) values('ab000000-0000-4000-8000-000000000006','admin');
insert into public.profiles(owner_id,slug,display_name,description,category_code,extra_category_codes,service_country) values
 ('ab000000-0000-4000-8000-000000000001','qn-main','Main','Text','manicure','{}',true),
 ('ab000000-0000-4000-8000-000000000002','qn-extra','Extra','Text','makeup','{manicure}',true),
 ('ab000000-0000-4000-8000-000000000003','qn-he','He','Text','manicure','{}',true),
 ('ab000000-0000-4000-8000-000000000004','qn-other','Other','Text','makeup','{}',true),
 ('ab000000-0000-4000-8000-000000000005','qn-off','Off','Text','manicure','{}',true);
set local role authenticated;
do $$ declare n integer; begin
  for n in 1..5 loop
    perform set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-00000000000'||n,true);
    perform public.publish_profile((select revision from public.profiles where owner_id = auth.uid()));
  end loop;
end $$;
reset role;
insert into public.telegram_links(user_id,chat_id)
 select ('ab000000-0000-4000-8000-00000000000'||n)::uuid, 100+n from generate_series(1,5) n;
set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000005',true);
select pg_temp.qn(public.telegram_question_notices(),'On by default');
select public.set_telegram_question_notices(false);
select pg_temp.qn(not public.telegram_question_notices(),'Switched off');
do $$ begin
 begin perform * from public.question_notices; raise exception 'Queue readable'; exception when insufficient_privilege then null; end;
 begin perform public.claim_question_notices(); raise exception 'Queue claimed by a user'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- A guest asks with a category; five arguments still work and notify nobody.
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select public.submit_question('ru','Сколько держится гель-лак зимой?','','beauty','qn-one','manicure');
select public.submit_question('ru','Вопрос без категории мастера?','','beauty','qn-none');
do $$ begin
 begin perform public.submit_question('ru','Вопрос с чужой категорией?','','beauty','qn-bad','no-such'); raise exception 'Unknown category accepted';
 exception when invalid_parameter_value then null; end;
end $$;
reset role;
select pg_temp.qn((select category_code='manicure' from public.qa_questions where slug='qn-one'),'Category stored');
select pg_temp.qn((select array_agg(right(user_id::text,1) order by user_id)='{1,2}' from public.question_notices),
 'Main and extra category, same language, not switched off');

-- Nothing before ten minutes, then one message, then a day of silence.
set local role service_role;
select pg_temp.qn((select count(*)=0 from public.claim_question_notices()),'Ten minutes to hide spam');
reset role;
set local role anon;
select public.submit_question('ru','Как снять гель-лак дома самой?','','beauty','qn-two','manicure');
reset role;
update public.question_notices set created_at = now() - interval '11 minutes';
set local role service_role;
create temporary table qn_claim as select * from public.claim_question_notices();
select pg_temp.qn((select count(*)=2 and bool_and(jsonb_array_length(questions)=2 and locale='ru') from qn_claim),'One message with both questions');
select pg_temp.qn((select count(*)=0 from public.claim_question_notices()),'Leased');
select public.finish_question_notices(notice_ids) from qn_claim;
reset role;
set local role anon;
select public.submit_question('ru','Можно ли делать маникюр беременным?','','beauty','qn-three','manicure');
reset role;
update public.question_notices set created_at = now() - interval '11 minutes' where sent_at is null;
set local role service_role;
select pg_temp.qn((select count(*)=0 from public.claim_question_notices()),'At most one message a day');
reset role;
update public.question_notices set sent_at = now() - interval '25 hours' where sent_at is not null;

-- The master who answered, and hidden questions, are left out.
set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000001',true);
select pg_temp.qn((select count(*)=3 from public.own_category_questions('ru')),'Cabinet lists new questions');
select pg_temp.qn((select count(*)=0 from public.own_category_questions('he')),'Cabinet keeps to the language');
select public.submit_answer((select id from public.qa_questions where slug='qn-three'),'Да, но предупредите мастера заранее.');
select pg_temp.qn((select count(*)=2 from public.own_category_questions('ru')),'Answered question leaves the cabinet');
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000004',true);
select pg_temp.qn((select count(*)=0 from public.own_category_questions('ru')),'Other category sees nothing');
reset role;
set local role service_role;
select pg_temp.qn((select count(*)=1 and bool_and(chat_id=102) from public.claim_question_notices()),'Only the master who has not answered');
reset role;
update public.question_notices set lease_until = null where sent_at is null;
update public.qa_questions set status='rejected' where slug='qn-three';
set local role service_role;
select pg_temp.qn((select count(*)=0 from public.claim_question_notices()),'Hidden question is not sent');
reset role;

-- The team: own questions never notify; a category added to a fresh question does.
delete from public.question_notices;
set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000006',true);
select public.submit_question('ru','Вопрос редакции про маникюр?','','beauty','qn-team','manicure');
insert into public.qa_questions(slug,locale,section,title,category_code,status) values('qn-admin','ru','beauty','Вопрос из админки про ногти?','manicure','published');
reset role;
select pg_temp.qn((select count(*)=0 from public.question_notices),'Team questions are silent');
set local role authenticated;
update public.qa_questions set category_code='manicure' where slug='qn-none';
update public.qa_questions set title='Вопрос без категории мастера, правка?' where slug='qn-none';
reset role;
select pg_temp.qn((select count(*)=2 from public.question_notices),'Category from the team notifies once');
rollback;
