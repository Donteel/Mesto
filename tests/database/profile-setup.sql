begin;
insert into auth.users(id,email) values
 ('a5000000-0000-4000-8000-000000000001','setup-one@mesto.test'),
 ('a5000000-0000-4000-8000-000000000002','setup-two@mesto.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000001',true);
insert into public.profiles(slug,display_name) values('setup-legacy','Legacy');
do $$ begin
 if not exists(select 1 from public.profiles where slug='setup-legacy' and onboarding_step=6) then raise exception 'Legacy default must bypass setup';end if;
end $$;
reset role;
delete from public.profiles where slug='setup-legacy';
set local role authenticated;
insert into public.profiles(slug,display_name,onboarding_step) values('setup-new','New',1);
do $$ begin
 if not exists(select 1 from public.profiles where slug='setup-new' and onboarding_step=1) then raise exception 'New setup step was not saved';end if;
 if exists(select 1 from public.published_profiles where slug='setup-new') then raise exception 'Setup must not publish';end if;
 begin update public.profiles set onboarding_step=7;raise exception 'Out of range position accepted';exception when check_violation then null;end;
end $$;
update public.profiles set onboarding_step=5;
do $$ begin
 if not exists(select 1 from public.profiles where onboarding_step=5 and revision=2) then raise exception 'Setup must participate in revisions';end if;
end $$;
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000002',true);
update public.profiles set onboarding_step=6 where slug='setup-new';
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000001',true);
do $$ begin
 if not exists(select 1 from public.profiles where onboarding_step=5) then raise exception 'Another owner changed setup';end if;
end $$;
update public.profiles set onboarding_step=6;
do $$ begin
 if exists(select 1 from public.published_profiles where slug='setup-new') then raise exception 'Completed setup must remain private';end if;
end $$;
rollback;
