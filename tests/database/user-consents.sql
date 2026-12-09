begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('a7000000-0000-4000-8000-000000000001','consent-one@mesto.test','{"locale":"he","consent_version":"2026-12-07","marketing_opt_in":true}'),
 ('a7000000-0000-4000-8000-000000000002','consent-two@mesto.test','{"locale":"ru","consent_version":"2026-12-07"}'),
 ('a7000000-0000-4000-8000-000000000003','consent-three@mesto.test','{"consent_version":"bad"}');
do $$begin
 if (select count(*) from public.user_consents where user_id='a7000000-0000-4000-8000-000000000001')<>2 then raise exception 'Sign-up consents missing';end if;
 if not exists(select 1 from public.user_consents where user_id='a7000000-0000-4000-8000-000000000001' and kind='marketing' and granted and locale='he' and source='signup') then raise exception 'Newsletter opt-in missing';end if;
 if exists(select 1 from public.user_consents where user_id='a7000000-0000-4000-8000-000000000002' and kind='marketing') then raise exception 'Newsletter assumed without opt-in';end if;
 if exists(select 1 from public.user_consents where user_id='a7000000-0000-4000-8000-000000000003') then raise exception 'Malformed version recorded';end if;
 if (select count(*) from private.newsletter_recipients)<>1 then raise exception 'Recipients view wrong';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000003',true);
select public.accept_terms('2026-12-07',null,'consent_page','ru');
do $$begin
 if (select count(*) from public.user_consents)<>1 then raise exception 'Foreign consents visible or accept failed';end if;
 begin perform public.accept_terms('2026-12-07',true,'signup','ru');raise exception 'Forged source accepted';exception when check_violation then null;end;
 begin insert into public.user_consents(user_id,kind,granted,policy_version,source,locale) values('a7000000-0000-4000-8000-000000000003','terms',true,'2026-12-07','signup','ru');raise exception 'Direct insert accepted';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000001',true);
select public.set_marketing_consent(false,'2026-12-07','he');
reset role;
do $$begin
 if exists(select 1 from private.newsletter_recipients) then raise exception 'Unsubscribe ignored';end if;
end$$;
delete from auth.users where id='a7000000-0000-4000-8000-000000000001';
do $$begin
 if exists(select 1 from public.user_consents where user_id='a7000000-0000-4000-8000-000000000001') then raise exception 'Consents survive account deletion';end if;
end$$;
rollback;
