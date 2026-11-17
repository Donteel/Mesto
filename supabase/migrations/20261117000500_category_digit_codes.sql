-- Category identifiers may begin with a digit, e.g. 3d-printing. Cities are unchanged.
do $$
declare legacy_constraint text;
begin
  select conname into strict legacy_constraint from pg_constraint
    where conrelid='public.categories'::regclass and contype='c'
      and pg_get_constraintdef(oid) like '%^[a-z][a-z0-9-]{1,59}$%';
  execute format('alter table public.categories drop constraint %I',legacy_constraint);
end;
$$;
alter table public.categories add constraint categories_code_format_check
  check (code ~ '^[a-z0-9][a-z0-9-]{1,59}$');

create or replace function public.admin_save_category(target_code text, expected_revision integer,
  category_name_ru text, category_name_he text, category_active boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare current_revision integer;
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  if target_code is null or target_code !~ '^[a-z0-9][a-z0-9-]{1,59}$'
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
