-- Only published or blocked profiles belong in the moderation list.
-- Invoker rights and the explicit protected role check both restrict the read.
create function public.admin_search_profiles(search_text text default '', list_status text default 'published')
returns table (profile_id uuid, slug text, display_name text, blocked boolean, published boolean)
language sql stable security invoker as $$
  select p.id, p.slug, coalesce(s.display_name, p.display_name), m.moderation_blocked, m.published_slug is not null
  from public.profiles p
  join public.profile_publications m on m.profile_id = p.id
  left join public.published_profiles s on s.slug = m.published_slug
  where private.is_admin()
    and length(search_text) <= 120
    and ((list_status = 'published' and m.published_slug is not null)
      or (list_status = 'blocked' and m.moderation_blocked))
    and (search_text = '' or (p.slug || ' ' || coalesce(s.display_name, p.display_name)) ilike
      ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  order by p.slug;
$$;
revoke all on function public.admin_search_profiles(text,text) from public, anon;
grant execute on function public.admin_search_profiles(text,text) to authenticated;
