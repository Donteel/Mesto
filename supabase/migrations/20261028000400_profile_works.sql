alter table public.profiles add column works_revision bigint not null default 0;

create table public.work_assets (
  id uuid primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('image','video')),
  object_path text not null unique,
  byte_size integer not null check (byte_size > 0),
  width integer not null check (width between 1 and 1600),
  height integer not null check (height between 1 and 1600),
  duration_seconds numeric(7,3),
  created_at timestamptz not null default now(),
  check ((kind = 'image' and object_path = id::text || '.webp' and byte_size <= 5242880 and duration_seconds is null)
    or (kind = 'video' and object_path = id::text || '.mp4' and byte_size <= 26214400 and width <= 1280 and height <= 1280 and duration_seconds is not null and duration_seconds between 0.1 and 60.5))
);
create index work_assets_profile_id_idx on public.work_assets(profile_id);
create table public.profile_works (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  asset_id uuid primary key references public.work_assets(id),
  caption text not null default '' check (length(caption) <= 200),
  position integer not null check (position >= 0)
);
create index profile_works_order_idx on public.profile_works(profile_id,position,asset_id);
create table public.published_works (
  profile_slug text not null references public.published_profiles(slug) on delete cascade,
  asset_id uuid primary key references public.work_assets(id),
  caption text not null check (length(caption) <= 200),
  position integer not null check (position >= 0),
  kind text not null check (kind in ('image','video')),
  width integer not null,
  height integer not null,
  duration_seconds numeric(7,3)
);
create index published_works_order_idx on public.published_works(profile_slug,position,asset_id);
alter table public.work_assets enable row level security;
alter table public.profile_works enable row level security;
alter table public.published_works enable row level security;
revoke all on public.work_assets,public.profile_works,public.published_works from public,anon,authenticated;
grant select on public.work_assets,public.profile_works to authenticated;
grant select on public.published_works to anon,authenticated;
grant all on public.work_assets,public.profile_works,public.published_works to service_role;
create policy own_work_assets on public.work_assets for select to authenticated using (
  exists(select 1 from public.profiles p where p.id=profile_id and (p.owner_id=(select auth.uid()) or (select private.is_admin())))
);
create policy own_work_draft on public.profile_works for select to authenticated using (
  exists(select 1 from public.profiles p where p.id=profile_id and (p.owner_id=(select auth.uid()) or (select private.is_admin())))
);
create policy public_works_read on public.published_works for select to anon,authenticated using (true);

create function public.attach_profile_work(target_asset_id uuid, expected_revision bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare p public.profiles; a public.work_assets;
begin
  select * into p from public.profiles where owner_id=auth.uid() for update;
  if not found then raise exception 'Profile required' using errcode='42501'; end if;
  if expected_revision is null or p.revision <> expected_revision then raise exception 'Draft changed' using errcode='40001'; end if;
  select * into a from public.work_assets where id=target_asset_id and profile_id=p.id;
  if not found then raise exception 'Invalid work asset' using errcode='42501'; end if;
  if (select count(*) from public.profile_works where profile_id=p.id) >= 12
    or (a.kind='video' and (select count(*) from public.profile_works w join public.work_assets x on x.id=w.asset_id where w.profile_id=p.id and x.kind='video') >= 3)
    then raise exception 'Work limit reached' using errcode='23514'; end if;
  insert into public.profile_works(profile_id,asset_id,position)
    values(p.id,a.id,coalesce((select max(position)+1 from public.profile_works where profile_id=p.id),0));
  update public.profiles set works_revision=works_revision+1 where id=p.id returning revision into p.revision;
  return p.revision;
end;
$$;
create function public.change_profile_work(target_asset_id uuid, expected_revision bigint, new_caption text default '', remove_work boolean default false) returns bigint
language plpgsql security definer set search_path='' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where owner_id=auth.uid() for update;
  if not found then raise exception 'Profile required' using errcode='42501'; end if;
  if expected_revision is null or p.revision <> expected_revision then raise exception 'Draft changed' using errcode='40001'; end if;
  if not exists(select 1 from public.profile_works where profile_id=p.id and asset_id=target_asset_id) then raise exception 'Work not found' using errcode='42501'; end if;
  if new_caption is null or length(new_caption)>200 then raise exception 'Invalid caption' using errcode='23514'; end if;
  if remove_work then delete from public.profile_works where profile_id=p.id and asset_id=target_asset_id;
  else update public.profile_works set caption=btrim(new_caption) where profile_id=p.id and asset_id=target_asset_id; end if;
  update public.profiles set works_revision=works_revision+1 where id=p.id returning revision into p.revision;
  return p.revision;
end;
$$;
revoke all on function public.attach_profile_work(uuid,bigint),public.change_profile_work(uuid,bigint,text,boolean) from public,anon,authenticated;
grant execute on function public.attach_profile_work(uuid,bigint),public.change_profile_work(uuid,bigint,text,boolean) to authenticated;

-- Keep the validated profile publication implementation internal, then extend its
-- transaction with the portfolio snapshot. The original profile lock remains held.
alter function public.publish_profile(bigint) set schema private;
revoke all on function private.publish_profile(bigint) from public,anon,authenticated;
create function public.publish_profile(expected_revision bigint) returns void
language plpgsql security definer set search_path='' as $$
declare p public.profiles;
begin
  perform private.publish_profile(expected_revision);
  select * into p from public.profiles where owner_id=auth.uid();
  delete from public.published_works where profile_slug=p.slug;
  insert into public.published_works(profile_slug,asset_id,caption,position,kind,width,height,duration_seconds)
    select p.slug,w.asset_id,w.caption,w.position,a.kind,a.width,a.height,a.duration_seconds
    from public.profile_works w join public.work_assets a on a.id=w.asset_id and a.profile_id=p.id where w.profile_id=p.id;
end;
$$;
revoke all on function public.publish_profile(bigint) from public,anon,authenticated;
grant execute on function public.publish_profile(bigint) to authenticated;

create function private.can_read_work_file(object_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.work_assets a where
    (a.object_path=object_name or (a.kind='video' and a.id::text || '-poster.webp'=object_name))
    and (exists(select 1 from public.published_works w where w.asset_id=a.id)
      or exists(select 1 from public.profiles p where p.id=a.profile_id and p.owner_id=auth.uid())
      or private.is_admin()));
$$;
revoke all on function private.can_read_work_file(text) from public,anon,authenticated;
grant execute on function private.can_read_work_file(text) to anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('profile-works','profile-works',false,26214400,array['image/webp','video/mp4']);
create policy readable_work_files on storage.objects for select to anon,authenticated
  using(bucket_id='profile-works' and private.can_read_work_file(name));
