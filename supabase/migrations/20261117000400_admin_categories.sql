alter table public.categories add column revision integer not null default 1 check (revision > 0);

-- Anon cannot SELECT private profiles, including from inside a policy subquery.
-- This helper only exposes whether a category is already used by this owner/publicly.
create function private.category_in_use(target_code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.published_profiles p where p.category_code=target_code)
    or exists (select 1 from public.profiles p where p.category_code=target_code and p.owner_id=(select auth.uid()));
$$;
revoke all on function private.category_in_use(text) from public,anon,authenticated;
grant execute on function private.category_in_use(text) to anon,authenticated;
-- Inactive labels remain readable where already used; choice loaders filter active=true.
alter policy readable_categories on public.categories using (
  active or (select private.is_admin())
  or private.category_in_use(code)
);

create function public.admin_save_category(target_code text, expected_revision integer,
  category_name_ru text, category_name_he text, category_active boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare current_revision integer;
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  if target_code is null or target_code !~ '^[a-z][a-z0-9-]{1,59}$'
    or expected_revision is null or expected_revision < 0 or expected_revision >= 2147483647
    or category_active is null or category_name_ru is null or category_name_he is null
    or char_length(btrim(category_name_ru)) not between 1 and 120
    or char_length(btrim(category_name_he)) not between 1 and 120 then
    raise exception 'Invalid category input' using errcode='22023';
  end if;
  if expected_revision=0 then
    insert into public.categories(code,name_ru,name_he,active)
      values(target_code,btrim(category_name_ru),btrim(category_name_he),category_active)
      returning revision into current_revision;
  else
    select revision into current_revision from public.categories where code=target_code for update;
    if not found then raise exception 'Category not found' using errcode='P0002'; end if;
    if current_revision<>expected_revision then raise exception 'Category has changed' using errcode='P0001'; end if;
    update public.categories set name_ru=btrim(category_name_ru),name_he=btrim(category_name_he),
      active=category_active,revision=revision+1 where code=target_code returning revision into current_revision;
  end if;
  return current_revision;
end;
$$;
revoke all on function public.admin_save_category(text,integer,text,text,boolean) from public,anon,authenticated;
grant execute on function public.admin_save_category(text,integer,text,text,boolean) to authenticated;
