-- Invoker rights preserve snapshot RLS. Literal substring search uses the existing
-- concatenated trigram index; user text is never interpreted as SQL or a wildcard.
create or replace function public.search_catalog(search_text text default '', city text default null, category text default null)
returns setof public.published_profiles
language sql stable security invoker as $$
  select p.* from public.published_profiles p
  where length(search_text) <= 120
    and (city is null or p.city_code = city)
    and (category is null or p.category_code = category)
    and (search_text = '' or (p.display_name || ' ' || p.description) ilike
      ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  order by p.published_at desc, p.slug;
$$;
revoke all on function public.search_catalog(text,text,text) from public;
grant execute on function public.search_catalog(text,text,text) to anon, authenticated;
