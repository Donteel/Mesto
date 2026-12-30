-- A category switched off after a master chose it as an extra one used to
-- block every later save of the page (any section, by the owner or an admin),
-- because the trigger checked the kept codes again. Only codes being added
-- must be active now; kept ones stay until someone takes them off.
create or replace function private.clean_extra_categories() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  kept text[] := '{}';
begin
  if tg_op = 'UPDATE' then
    kept := old.extra_category_codes;
  end if;
  new.extra_category_codes := coalesce((
    select array_agg(d.extra order by d.first)
    from (select t.extra, min(t.ord) as first
          from unnest(new.extra_category_codes) with ordinality as t(extra, ord)
          where t.extra is distinct from new.category_code
          group by t.extra) d), '{}');
  if exists (select 1 from unnest(new.extra_category_codes) as x(extra)
             where x.extra is null or (x.extra <> all(kept)
               and not exists (select 1 from public.categories c where c.code = x.extra and c.active))) then
    raise exception 'Unknown category' using errcode = '23503';
  end if;
  if cardinality(new.extra_category_codes) > 2 then
    raise exception 'At most two extra categories' using errcode = '23514';
  end if;
  return new;
end $$;

-- The name of a switched-off category stays readable where it is an extra
-- one too, so the editor and the public page can show it.
create or replace function private.category_in_use(target_code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.published_profiles p
      where p.category_code = target_code or p.extra_category_codes @> array[target_code])
    or exists (select 1 from public.profiles p
      where p.owner_id = (select auth.uid())
        and (p.category_code = target_code or p.extra_category_codes @> array[target_code]));
$$;
