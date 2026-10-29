create function public.publish_profile(expected_revision bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.profiles;
  publication public.profile_publications;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into p from public.profiles where owner_id = auth.uid() for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  select * into publication from public.profile_publications where profile_id = p.id for update;
  if not found or publication.moderation_blocked then
    raise exception 'Publication is blocked' using errcode = '42501';
  end if;
  if expected_revision is null or p.revision <> expected_revision then
    raise exception 'Draft has changed' using errcode = '40001';
  end if;
  if length(btrim(p.display_name)) < 2 or length(btrim(p.description)) < 1
    or not exists (select 1 from public.cities where code = p.city_code and active)
    or not exists (select 1 from public.categories where code = p.category_code and active) then
    raise exception 'Profile is incomplete' using errcode = '23514';
  end if;
  -- Validate ownership again at the trust boundary, independently of draft triggers.
  if p.avatar_asset_id is not null and not exists (
    select 1 from public.profile_assets where id = p.avatar_asset_id and profile_id = p.id and kind = 'avatar'
  ) then raise exception 'Invalid avatar' using errcode = '23514'; end if;
  if p.cover_asset_id is not null and not exists (
    select 1 from public.profile_assets where id = p.cover_asset_id and profile_id = p.id and kind = 'cover'
  ) then raise exception 'Invalid cover' using errcode = '23514'; end if;

  insert into public.published_profiles (slug, display_name, description, category_code, city_code,
    phone, whatsapp, avatar_asset_id, cover_asset_id, theme_color, published_at)
  values (p.slug, p.display_name, p.description, p.category_code, p.city_code,
    p.phone, p.whatsapp, p.avatar_asset_id, p.cover_asset_id, p.theme_color, now())
  on conflict (slug) do update set
    display_name = excluded.display_name, description = excluded.description,
    category_code = excluded.category_code, city_code = excluded.city_code,
    phone = excluded.phone, whatsapp = excluded.whatsapp,
    avatar_asset_id = excluded.avatar_asset_id, cover_asset_id = excluded.cover_asset_id,
    theme_color = excluded.theme_color, published_at = excluded.published_at;
  update public.profiles set first_published_at = coalesce(first_published_at, now()) where id = p.id;
  update public.profile_publications set published_slug = p.slug, published_revision = p.revision where profile_id = p.id;
end;
$$;

create function public.unpublish_profile() returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into p from public.profiles where owner_id = auth.uid() for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  perform 1 from public.profile_publications where profile_id = p.id for update;
  update public.profile_publications set published_slug = null, published_revision = null where profile_id = p.id;
  delete from public.published_profiles where slug = p.slug;
end;
$$;

create function public.admin_unpublish_profile(target_profile_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  select * into p from public.profiles where id = target_profile_id for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  update public.profile_publications set published_slug = null, published_revision = null,
    moderation_blocked = true, moderated_at = now() where profile_id = p.id;
  delete from public.published_profiles where slug = p.slug;
end;
$$;

create function public.admin_allow_publication(target_profile_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = target_profile_id for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  update public.profile_publications set moderation_blocked = false, moderated_at = now()
    where profile_id = target_profile_id;
end;
$$;

revoke all on function public.publish_profile(bigint), public.unpublish_profile(),
  public.admin_unpublish_profile(uuid), public.admin_allow_publication(uuid) from public, anon, authenticated;
grant execute on function public.publish_profile(bigint), public.unpublish_profile(),
  public.admin_unpublish_profile(uuid), public.admin_allow_publication(uuid) to authenticated;

-- This helper reveals only whether this exact object is readable, never its owner.
create function private.can_read_profile_image(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profile_assets a
    where a.object_path = object_name and (
      exists (select 1 from public.published_profiles p where a.id in (p.avatar_asset_id, p.cover_asset_id))
      or exists (select 1 from public.profiles p where p.id = a.profile_id and p.owner_id = auth.uid())
      or private.is_admin()
    )
  );
$$;
revoke all on function private.can_read_profile_image(text) from public, anon, authenticated;
grant execute on function private.can_read_profile_image(text) to anon, authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('profile-images', 'profile-images', false, 5242880, array['image/webp']);
create policy readable_profile_images on storage.objects for select to anon, authenticated
  using (bucket_id = 'profile-images' and private.can_read_profile_image(name));
-- No client INSERT/UPDATE/DELETE policies: only the validated server upload pipeline
-- may write with its server-only Storage credentials in a later implementation stage.
