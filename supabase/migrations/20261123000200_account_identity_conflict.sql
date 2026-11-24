-- A stale form is a permanent business conflict. SQLSTATE 40001 triggers
-- automatic transaction retries in PostgREST 14; PT409 returns HTTP 409.
create or replace function public.save_account_identity(
  expected_revision bigint, new_display_name text default null,
  target_avatar uuid default null, change_avatar boolean default false
) returns bigint language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); current_identity public.account_identities; next_revision bigint;
begin
  if actor is null then raise exception 'Not permitted' using errcode='42501';end if;
  if expected_revision is null or expected_revision<0 or change_avatar is null then
    raise exception 'Invalid revision' using errcode='23514';
  end if;
  if new_display_name is not null then
    new_display_name:=btrim(new_display_name);
    if char_length(new_display_name)>80 or new_display_name ~ '[[:cntrl:]]' then
      raise exception 'Invalid name' using errcode='23514';
    end if;
  end if;
  insert into public.account_identities(user_id) values(actor) on conflict(user_id) do nothing;
  select * into current_identity from public.account_identities where user_id=actor for update;
  if current_identity.revision<>expected_revision then
    raise exception 'Identity changed in another session' using errcode='PT409';
  end if;
  if change_avatar and target_avatar is not null then
    perform 1 from public.account_avatar_assets where id=target_avatar and owner_id=actor for key share;
    if not found then raise exception 'Invalid avatar' using errcode='23514';end if;
  end if;
  update public.account_identities set
    display_name=coalesce(new_display_name,current_identity.display_name),
    avatar_asset_id=case when change_avatar then target_avatar else current_identity.avatar_asset_id end,
    revision=revision+1
    where user_id=actor returning revision into next_revision;
  return next_revision;
end$$;
