-- The owner (or an admin acting for them) drags works into a new order in the
-- editor. The new order is a draft like captions: visitors see it after the
-- catalog section is saved again. The list must name every draft work once.
create function public.reorder_profile_works(asset_ids uuid[], expected_revision bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where owner_id=private.editor_owner() for update;
  if not found then raise exception 'Profile required' using errcode='42501'; end if;
  if expected_revision is null or p.revision <> expected_revision then raise exception 'Draft changed' using errcode='40001'; end if;
  if asset_ids is null
    or cardinality(asset_ids) <> (select count(*) from public.profile_works where profile_id=p.id)
    or cardinality(asset_ids) <> (select count(distinct x) from unnest(asset_ids) x)
    or exists(select 1 from unnest(asset_ids) x
      where not exists(select 1 from public.profile_works w where w.profile_id=p.id and w.asset_id=x))
    then raise exception 'Invalid order' using errcode='23514'; end if;
  update public.profile_works w set position=o.n-1
    from unnest(asset_ids) with ordinality o(id,n)
    where w.profile_id=p.id and w.asset_id=o.id;
  update public.profiles set works_revision=works_revision+1 where id=p.id returning revision into p.revision;
  return p.revision;
end;
$$;
revoke all on function public.reorder_profile_works(uuid[],bigint) from public,anon,authenticated;
grant execute on function public.reorder_profile_works(uuid[],bigint) to authenticated;
