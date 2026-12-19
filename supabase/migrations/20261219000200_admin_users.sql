-- One admin section for people and their pages.
-- Before this, "Аккаунты" (sign-ups) and "Профили" (pages) were two lists
-- read by two functions. admin_search_users returns one row per account with
-- its page (if any), its status and the total match count, already cut to the
-- requested page, so the admin list costs a single round trip.
-- admin_user_counts returns the number of accounts in each status for the tabs.
-- The older functions stay for the previous release, which still calls them.

create function private.admin_user_status(has_profile boolean, published boolean, blocked boolean)
returns text language sql immutable set search_path = '' as $$
  select case
    when not has_profile then 'without_profile'
    when blocked then 'blocked'
    when published then 'published'
    else 'draft'
  end;
$$;

create function public.admin_search_users(
  search_text text default '',
  list_status text default 'all',
  page_limit integer default 20,
  page_offset integer default 0
)
returns table (
  user_id uuid,
  email text,
  account_name text,
  registered_at timestamptz,
  last_sign_in_at timestamptz,
  profile_id uuid,
  slug text,
  profile_name text,
  status text,
  profile_updated_at timestamptz,
  total_count bigint
)
language sql stable security definer set search_path = '' as $$
  with matches as (
    select
      u.id as user_id,
      u.email::text as email,
      coalesce(i.display_name, '') as account_name,
      u.created_at as registered_at,
      u.last_sign_in_at,
      p.id as profile_id,
      p.slug,
      coalesce(s.display_name, p.display_name) as profile_name,
      private.admin_user_status(p.id is not null, m.published_slug is not null, coalesce(m.moderation_blocked, false)) as status,
      p.updated_at as profile_updated_at
    from auth.users u
    left join public.profiles p on p.owner_id = u.id
    left join public.profile_publications m on m.profile_id = p.id
    left join public.published_profiles s on s.slug = m.published_slug
    left join public.account_identities i on i.user_id = u.id
    where private.is_admin()
      and length(search_text) <= 120
      and page_limit between 1 and 100
      and page_offset between 0 and 200000
      and (u.deleted_at is null or p.id is not null)
      and (search_text = '' or (
        coalesce(u.email, '') || ' ' || coalesce(i.display_name, '') || ' ' ||
        coalesce(p.slug, '') || ' ' || coalesce(s.display_name, p.display_name, '')
      ) ilike ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  )
  select matches.*, count(*) over () as total_count
  from matches
  where list_status = 'all' or matches.status = list_status
  order by matches.registered_at desc, matches.user_id
  limit page_limit offset page_offset;
$$;
revoke all on function public.admin_search_users(text, text, integer, integer) from public, anon;
grant execute on function public.admin_search_users(text, text, integer, integer) to authenticated;

create function public.admin_user_counts(search_text text default '')
returns table (status text, total bigint)
language sql stable security definer set search_path = '' as $$
  select
    private.admin_user_status(p.id is not null, m.published_slug is not null, coalesce(m.moderation_blocked, false)),
    count(*)
  from auth.users u
  left join public.profiles p on p.owner_id = u.id
  left join public.profile_publications m on m.profile_id = p.id
  left join public.published_profiles s on s.slug = m.published_slug
  left join public.account_identities i on i.user_id = u.id
  where private.is_admin()
    and length(search_text) <= 120
    and (u.deleted_at is null or p.id is not null)
    and (search_text = '' or (
      coalesce(u.email, '') || ' ' || coalesce(i.display_name, '') || ' ' ||
      coalesce(p.slug, '') || ' ' || coalesce(s.display_name, p.display_name, '')
    ) ilike ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  group by 1;
$$;
revoke all on function public.admin_user_counts(text) from public, anon;
grant execute on function public.admin_user_counts(text) to authenticated;
