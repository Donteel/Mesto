-- A stale settings form is a permanent HTTP conflict, not a transaction retry.
-- Keep the existing implementation private and translate its business conflict
-- at the PostgREST boundary, as with save_account_identity.
alter function public.save_profile_section(bigint,text,jsonb) set schema private;
revoke all on function private.save_profile_section(bigint,text,jsonb) from public,anon,authenticated;

create function public.save_profile_section(expected_revision bigint, section text, changes jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
begin
 return private.save_profile_section(expected_revision,section,changes);
exception when serialization_failure then
 raise exception 'Profile changed in another session' using errcode='PT409';
end $$;
revoke all on function public.save_profile_section(bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_profile_section(bigint,text,jsonb) to authenticated;
