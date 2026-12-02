-- Administrators set up a working page for a person who only registered.
-- The admin sees registered accounts (email, sign-up date, whether a page
-- exists) and creates an empty draft page owned by that account. The page is
-- then filled in with the regular admin editor (private.editor_owner).

create function public.admin_search_accounts(search_text text default '', list_status text default 'without_profile')
returns table (user_id uuid, email text, display_name text, registered_at timestamptz, profile_id uuid, profile_slug text)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text, coalesce(i.display_name, ''), u.created_at, p.id, p.slug
  from auth.users u
  left join public.profiles p on p.owner_id = u.id
  left join public.account_identities i on i.user_id = u.id
  where private.is_admin()
    and length(search_text) <= 120
    and list_status in ('without_profile', 'all')
    and (list_status = 'all' or p.id is null)
    and u.deleted_at is null
    and (search_text = '' or (coalesce(u.email, '') || ' ' || coalesce(i.display_name, '')) ilike
      ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  order by u.created_at desc, u.id;
$$;
revoke all on function public.admin_search_accounts(text, text) from public, anon;
grant execute on function public.admin_search_accounts(text, text) to authenticated;

-- Returns the page id. Calling it again for the same account returns the
-- existing page instead of creating a second one.
create function public.admin_create_profile(target_owner uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  existing uuid;
  created uuid;
  name text;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  if target_owner is null or not exists (
    select 1 from auth.users where id = target_owner and deleted_at is null
  ) then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('admin_create_profile:' || target_owner::text, 0));
  select id into existing from public.profiles where owner_id = target_owner;
  if found then return existing; end if;
  select left(btrim(display_name), 100) into name from public.account_identities where user_id = target_owner;
  insert into public.profiles (owner_id, slug, display_name, onboarding_step)
  values (
    target_owner,
    'profile-' || left(replace(gen_random_uuid()::text, '-', ''), 16),
    coalesce(name, ''),
    6
  )
  returning id into created;
  return created;
end $$;
revoke all on function public.admin_create_profile(uuid) from public, anon;
grant execute on function public.admin_create_profile(uuid) to authenticated;
