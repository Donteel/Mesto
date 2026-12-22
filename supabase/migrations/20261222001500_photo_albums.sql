-- «Фото» on a master's page: albums, captions on upload and the automatic
-- "wall" album (photos of the master's posts).
--   * An album belongs to a page; a photo (work asset) is in one album or none.
--     Albums sit beside the draft/published snapshot of works, so grouping
--     photos needs no publication step: visitors see an album as soon as it
--     holds a published photo.
--   * Deleting an album keeps its photos.
--   * The wall album is not stored: it is read from published posts.
--   * A page now holds up to 100 photos and videos (was 12), 3 of them videos.

create table public.photo_albums (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (title = btrim(title) and char_length(title) between 1 and 60),
  created_at timestamptz not null default clock_timestamp()
);
create index photo_albums_profile on public.photo_albums(profile_id, created_at, id);
alter table public.photo_albums enable row level security;
revoke all on public.photo_albums from public, anon, authenticated;
grant all on public.photo_albums to service_role;

alter table public.work_assets
  add column album_id uuid references public.photo_albums(id) on delete set null;
create index work_assets_album on public.work_assets(album_id) where album_id is not null;

alter table public.feed_post_media
  add column caption text not null default '' check (char_length(caption) <= 200);

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------
create function private.photo_wall_json(target_profile uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'caption', x.caption,
      'width', x.width, 'height', x.height) order by x.published_at desc, x.post_id desc, x.position), '[]'::jsonb)
  from (select m.id, m.caption, m.width, m.height, m.position, f.published_at, f.id as post_id
    from public.feed_post_media m join public.feed_posts f on f.id = m.post_id
    where f.profile_id = target_profile and f.status = 'published' and m.kind = 'image'
    order by f.published_at desc, f.id desc, m.position limit 300) x;
$$;
revoke all on function private.photo_wall_json(uuid) from public, anon, authenticated;

-- What visitors see: albums with at least one published photo, and the wall.
create function public.profile_photos(target_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'albums', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'photos', a.photos)
        order by a.created_at, a.id), '[]'::jsonb)
      from (select al.id, al.title, al.created_at,
          jsonb_agg(w.asset_id order by w.position, w.asset_id) as photos
        from public.photo_albums al
          join public.work_assets x on x.album_id = al.id
          join public.published_works w on w.asset_id = x.id
        where al.profile_id = v.profile_id group by al.id) a),
    'wall', private.photo_wall_json(v.profile_id))
  from public.profile_publications v
  where v.published_slug = target_slug and not v.moderation_blocked;
$$;
revoke all on function public.profile_photos(text) from public;
grant execute on function public.profile_photos(text) to anon, authenticated;

-- What the owner sees: every album, empty ones too, with draft photos.
create function public.own_photos() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'albums', (select coalesce(jsonb_agg(jsonb_build_object('id', al.id, 'title', al.title, 'photos',
          (select coalesce(jsonb_agg(w.asset_id order by w.position, w.asset_id), '[]'::jsonb)
            from public.profile_works w join public.work_assets x on x.id = w.asset_id
            where x.album_id = al.id and w.profile_id = p.id))
        order by al.created_at, al.id), '[]'::jsonb)
      from public.photo_albums al where al.profile_id = p.id),
    'wall', private.photo_wall_json(p.id))
  from public.profiles p where p.owner_id = private.editor_owner();
$$;
revoke all on function public.own_photos() from public, anon;
grant execute on function public.own_photos() to authenticated;

-- ---------------------------------------------------------------------------
-- Writing
-- ---------------------------------------------------------------------------
-- Without target_album a new album is created; with it the album is renamed.
create function public.save_photo_album(album_title text, target_album uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  page uuid;
  clean_title text := btrim(regexp_replace(coalesce(album_title, ''), '\s+', ' ', 'g'));
  result uuid;
begin
  select id into page from public.profiles where owner_id = private.editor_owner() for update;
  if not found then raise exception 'Profile required' using errcode = '42501'; end if;
  if char_length(clean_title) not between 1 and 60 then
    raise exception 'Invalid title' using errcode = '22023';
  end if;
  if target_album is null then
    if (select count(*) from public.photo_albums where profile_id = page) >= 30 then
      raise exception 'Album limit reached' using errcode = '23514';
    end if;
    insert into public.photo_albums(profile_id, title) values (page, clean_title) returning id into result;
  else
    update public.photo_albums set title = clean_title
      where id = target_album and profile_id = page returning id into result;
    if result is null then raise exception 'Album not found' using errcode = 'P0002'; end if;
  end if;
  return result;
end $$;
revoke all on function public.save_photo_album(text, uuid) from public, anon;
grant execute on function public.save_photo_album(text, uuid) to authenticated;

create function public.delete_photo_album(target_album uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.photo_albums a using public.profiles p
    where a.id = target_album and p.id = a.profile_id and p.owner_id = private.editor_owner();
  if not found then raise exception 'Album not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.delete_photo_album(uuid) from public, anon;
grant execute on function public.delete_photo_album(uuid) to authenticated;

-- Puts a photo into an album, or takes it out when no album is given.
create function public.move_photo(target_asset uuid, target_album uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare page uuid;
begin
  select id into page from public.profiles where owner_id = private.editor_owner() for update;
  if not found then raise exception 'Profile required' using errcode = '42501'; end if;
  if target_album is not null
    and not exists(select 1 from public.photo_albums where id = target_album and profile_id = page) then
    raise exception 'Album not found' using errcode = 'P0002';
  end if;
  update public.work_assets set album_id = target_album where id = target_asset and profile_id = page;
  if not found then raise exception 'Photo not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.move_photo(uuid, uuid) from public, anon;
grant execute on function public.move_photo(uuid, uuid) to authenticated;

-- A photo of the owner's post: new caption, or removal from the post. A post
-- left without photos and without text has nothing to show and goes too.
create function public.change_wall_photo(target_media uuid, new_caption text default '', remove_photo boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.feed_posts;
begin
  select x.* into f from public.feed_posts x join public.feed_post_media m on m.post_id = x.id
    join public.profiles p on p.id = x.profile_id
    where m.id = target_media and p.owner_id = private.editor_owner() and x.status <> 'deleted'
    for update of x;
  if not found then raise exception 'Photo not found' using errcode = 'P0002'; end if;
  if remove_photo then
    update public.feed_post_media set post_id = null where id = target_media;
    if char_length(f.body) < 3
      and not exists(select 1 from public.feed_post_media where post_id = f.id) then
      perform public.delete_feed_post(f.id);
    end if;
  else
    if new_caption is null or char_length(btrim(new_caption)) > 200 then
      raise exception 'Invalid caption' using errcode = '22023';
    end if;
    update public.feed_post_media set caption = btrim(new_caption) where id = target_media;
  end if;
end $$;
revoke all on function public.change_wall_photo(uuid, text, boolean) from public, anon;
grant execute on function public.change_wall_photo(uuid, text, boolean) to authenticated;

-- A new photo arrives with its caption and album. Calls without them (the
-- previous release) keep working through the defaults.
drop function public.attach_profile_work(uuid, bigint);
create function public.attach_profile_work(target_asset_id uuid, expected_revision bigint,
  new_caption text default '', target_album uuid default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare p public.profiles; a public.work_assets;
begin
  select * into p from public.profiles where owner_id = private.editor_owner() for update;
  if not found then raise exception 'Profile required' using errcode = '42501'; end if;
  if expected_revision is null or p.revision <> expected_revision then raise exception 'Draft changed' using errcode = '40001'; end if;
  select * into a from public.work_assets where id = target_asset_id and profile_id = p.id;
  if not found then raise exception 'Invalid work asset' using errcode = '42501'; end if;
  if new_caption is null or char_length(btrim(new_caption)) > 200 then
    raise exception 'Invalid caption' using errcode = '22023';
  end if;
  if (select count(*) from public.profile_works where profile_id = p.id) >= 100
    or (a.kind = 'video' and (select count(*) from public.profile_works w join public.work_assets x on x.id = w.asset_id where w.profile_id = p.id and x.kind = 'video') >= 3)
    then raise exception 'Work limit reached' using errcode = '23514'; end if;
  -- An album deleted in another tab does not lose the photo.
  update public.work_assets set album_id = (select id from public.photo_albums where id = target_album and profile_id = p.id)
    where id = a.id;
  insert into public.profile_works(profile_id, asset_id, caption, position)
    values (p.id, a.id, btrim(new_caption), coalesce((select max(position) + 1 from public.profile_works where profile_id = p.id), 0));
  update public.profiles set works_revision = works_revision + 1 where id = p.id returning revision into p.revision;
  return p.revision;
end $$;
revoke all on function public.attach_profile_work(uuid, bigint, text, uuid) from public, anon;
grant execute on function public.attach_profile_work(uuid, bigint, text, uuid) to authenticated;
