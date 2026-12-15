begin;
insert into auth.users(id,email) values
 ('a6000000-0000-4000-8000-000000000001','identity-one@mesto.test'),
 ('a6000000-0000-4000-8000-000000000002','identity-two@mesto.test'),
 ('a6000000-0000-4000-8000-000000000003','identity-three@mesto.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000001',true);
select public.save_account_identity(0,'  Анна Леви  ');
do $$begin
 if not exists(select 1 from public.account_identities where display_name='Анна Леви' and revision=1) then raise exception 'Name not saved';end if;
 if exists(select 1 from public.profiles) then raise exception 'Identity must not require a professional profile';end if;
 begin perform public.save_account_identity(0,'Stale');raise exception 'Stale save accepted';exception when sqlstate 'PT409' then null;end;
 begin perform public.save_account_identity(1,repeat('a',81));raise exception 'Long name accepted';exception when check_violation then null;end;
 begin perform public.save_account_identity(1,E'A\nB');raise exception 'Control character accepted';exception when check_violation then null;end;
end$$;
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select 1 from public.account_identities) then raise exception 'Foreign identity visible';end if;
 begin update public.account_identities set display_name='Hacked';raise exception 'Direct mutation accepted';exception when insufficient_privilege then null;end;
end$$;
reset role;
insert into public.account_avatar_assets(id,owner_id,byte_size,width,height) values
 ('a6100000-0000-4000-8000-000000000001','a6000000-0000-4000-8000-000000000001',100,512,512),
 ('a6100000-0000-4000-8000-000000000002','a6000000-0000-4000-8000-000000000002',100,512,512);
insert into storage.objects(bucket_id,name) values
 ('account-avatars','a6100000-0000-4000-8000-000000000001.webp');
set local role authenticated;
select public.save_account_identity(0,null,'a6100000-0000-4000-8000-000000000002',true);
do $$begin
 if not exists(select 1 from public.account_identities where display_name='' and avatar_asset_id is not null) then raise exception 'Photo-only identity failed';end if;
 begin perform public.save_account_identity(1,null,'a6100000-0000-4000-8000-000000000001',true);raise exception 'Foreign avatar attached';exception when check_violation then null;end;
 if exists(select 1 from storage.objects where bucket_id='account-avatars') then raise exception 'Foreign image visible without chat';end if;
end$$;
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000001',true);
select public.save_account_identity(1,null,'a6100000-0000-4000-8000-000000000001',true);
do $$begin
 if not exists(select 1 from storage.objects where bucket_id='account-avatars') then raise exception 'Own image inaccessible';end if;
end$$;
reset role;
do $$begin
 begin delete from public.account_avatar_assets where id='a6100000-0000-4000-8000-000000000001';raise exception 'Referenced image deleted';exception when foreign_key_violation then null;end;
end$$;
insert into public.profiles(id,owner_id,slug,display_name) values
 ('a6200000-0000-4000-8000-000000000001','a6000000-0000-4000-8000-000000000002','identity-specialist','Business name');
insert into public.chat_threads(id,profile_id,profile_slug,customer_id,professional_id,customer_name,professional_name) values
 ('a6300000-0000-4000-8000-000000000001','a6200000-0000-4000-8000-000000000001','identity-specialist','a6000000-0000-4000-8000-000000000001','a6000000-0000-4000-8000-000000000002','Old name','Business name');
set local role authenticated;
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000002',true);
do $$begin
 if not exists(select 1 from public.chat_peer_identities(array['a6300000-0000-4000-8000-000000000001'::uuid]) where label='Анна Леви' and avatar_url='/api/account/avatar/a6100000-0000-4000-8000-000000000001') then raise exception 'Customer identity missing in chat';end if;
 if not exists(select 1 from storage.objects where bucket_id='account-avatars') then raise exception 'Chat peer avatar inaccessible';end if;
end$$;
select public.save_account_identity(1,'Personal specialist name');
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000001',true);
do $$begin
 if not exists(select 1 from public.chat_peer_identities(array['a6300000-0000-4000-8000-000000000001'::uuid]) where label='Business name') then raise exception 'Professional identity changed';end if;
end$$;
select public.save_account_identity(2,'');
select public.save_account_identity(3,null,null,true);
do $$begin
 if not exists(select 1 from public.account_identities where display_name='' and avatar_asset_id is null and revision=4) then raise exception 'Clearing identity failed';end if;
end$$;
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000003',true);
do $$begin
 if exists(select 1 from public.chat_peer_identities(array['a6300000-0000-4000-8000-000000000001'::uuid])) then raise exception 'Nonparticipant identity leaked';end if;
 if exists(select 1 from storage.objects where bucket_id='account-avatars') then raise exception 'Nonparticipant avatar leaked';end if;
end$$;
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select 1 from storage.objects where bucket_id='account-avatars') then raise exception 'Removed customer avatar remains readable by chat peer';end if;
end$$;
reset role;
insert into public.profiles(id,owner_id,slug,display_name,description,category_code,service_country) values
 ('a6200000-0000-4000-8000-000000000002','a6000000-0000-4000-8000-000000000001','identity-customer-business','Customer business','Services','beauty',true);
insert into public.profile_assets(id,profile_id,kind,object_path,byte_size,width,height) values
 ('a6400000-0000-4000-8000-000000000001','a6200000-0000-4000-8000-000000000002','avatar','a6400000-0000-4000-8000-000000000001.webp',100,512,512);
update public.profiles set avatar_asset_id='a6400000-0000-4000-8000-000000000001' where slug='identity-customer-business';
set local role authenticated;
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000001',true);
select public.publish_profile((select revision from public.profiles where slug='identity-customer-business'));
select set_config('request.jwt.claim.sub','a6000000-0000-4000-8000-000000000002',true);
do $$begin
 -- A customer who is a specialist appears with their public profile name and photo.
 if not exists(select 1 from public.chat_peer_identities(array['a6300000-0000-4000-8000-000000000001'::uuid]) where label='Customer business' and avatar_url='/api/public-images/a6400000-0000-4000-8000-000000000001') then raise exception 'Specialist customer must appear with profile identity';end if;
end$$;
reset role;
delete from public.account_avatar_assets where id='a6100000-0000-4000-8000-000000000001';
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 begin perform public.save_account_identity(0,'Guest');raise exception 'Guest mutation accepted';exception when insufficient_privilege then null;end;
end$$;
rollback;
