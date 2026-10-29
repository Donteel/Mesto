-- Sunday-first weekly schedule; SQL NULL means not configured, JSON null means
-- a closed day. No dates, appointments or visitor timezone conversions.
create function private.valid_working_hours(hours jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare day jsonb;
begin
  if hours is null then return true; end if;
  if jsonb_typeof(hours)<>'array' then return false; end if;
  if jsonb_array_length(hours)<>7 then return false; end if;
  for day in select value from jsonb_array_elements(hours) loop
    if day='null'::jsonb then continue; end if;
    if jsonb_typeof(day)<>'object' then return false; end if;
    if (select count(*) from jsonb_object_keys(day))<>2
      or not(day ? 'open' and day ? 'close')
      or jsonb_typeof(day->'open')<>'string' or jsonb_typeof(day->'close')<>'string'
      then return false; end if;
    if (day->>'open')!~'^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'
      or (day->>'close')!~'^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'
      or (day->>'open') >= (day->>'close') then return false; end if;
  end loop;
  return true;
end; $$;
revoke all on function private.valid_working_hours(jsonb) from public,anon,authenticated;
grant execute on function private.valid_working_hours(jsonb) to authenticated,service_role;
alter table public.profiles add column working_hours jsonb check(private.valid_working_hours(working_hours));
alter table public.published_profiles add column working_hours jsonb check(private.valid_working_hours(working_hours));
grant insert(working_hours),update(working_hours) on public.profiles to authenticated;
alter function public.publish_profile(bigint) rename to publish_profile_with_areas;
alter function public.publish_profile_with_areas(bigint) set schema private;
revoke all on function private.publish_profile_with_areas(bigint) from public,anon,authenticated;
create function public.publish_profile(expected_revision bigint) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.publish_profile_with_areas(expected_revision);
  update public.published_profiles s set working_hours=p.working_hours
    from public.profiles p where p.owner_id=auth.uid() and s.slug=p.slug;
end; $$;
revoke all on function public.publish_profile(bigint) from public,anon,authenticated;
grant execute on function public.publish_profile(bigint) to authenticated;
