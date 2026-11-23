-- Personal identity is independent of professional drafts and publications.
create table public.account_avatar_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  byte_size integer not null check(byte_size between 1 and 5242880),
  width integer not null check(width between 1 and 512),
  height integer not null check(height between 1 and 512),
  created_at timestamptz not null default now()
);
create index account_avatar_assets_owner_idx on public.account_avatar_assets(owner_id);
create table public.account_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check(char_length(display_name)<=80 and display_name !~ '[[:cntrl:]]'),
  avatar_asset_id uuid references public.account_avatar_assets(id),
  revision bigint not null default 0 check(revision>=0)
);
alter table public.account_identities enable row level security;
alter table public.account_avatar_assets enable row level security;
revoke all on public.account_identities, public.account_avatar_assets from public,anon,authenticated;
grant select on public.account_identities, public.account_avatar_assets to authenticated;
grant all on public.account_identities, public.account_avatar_assets to service_role;
create policy own_account_identity on public.account_identities for select to authenticated
  using(user_id=(select auth.uid()));
create policy own_account_avatar on public.account_avatar_assets for select to authenticated
  using(owner_id=(select auth.uid()));

create function public.save_account_identity(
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
    raise exception 'Identity changed in another session' using errcode='40001';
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
revoke all on function public.save_account_identity(bigint,text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.save_account_identity(bigint,text,uuid,boolean) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('account-avatars','account-avatars',false,5242880,array['image/webp']);

-- This helper exposes only a boolean; identities themselves remain owner-only.
create function private.can_read_account_avatar(asset uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.account_avatar_assets a where a.id=asset and
   (a.owner_id=auth.uid() or exists(
     select 1 from public.account_identities i join public.chat_threads t on t.customer_id=i.user_id
     where i.avatar_asset_id=a.id and t.professional_id=auth.uid()
   )));
$$;
revoke all on function private.can_read_account_avatar(uuid) from public,anon,authenticated;
grant execute on function private.can_read_account_avatar(uuid) to authenticated;
-- Storage policy must not inherit owner-only asset RLS for chat peers.
create function private.can_read_account_avatar_path(object_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.account_avatar_assets a
   where a.id::text || '.webp'=object_name and private.can_read_account_avatar(a.id));
$$;
revoke all on function private.can_read_account_avatar_path(text) from public,anon,authenticated;
grant execute on function private.can_read_account_avatar_path(text) to authenticated;
create policy readable_account_avatar on storage.objects for select to authenticated using(
  bucket_id='account-avatars' and private.can_read_account_avatar_path(name)
);

create function public.chat_peer_identities(target_threads uuid[])
returns table(thread_id uuid,label text,avatar_url text)
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Not permitted' using errcode='42501';end if;
  if target_threads is null or cardinality(target_threads)>21 then
    raise exception 'Invalid threads' using errcode='23514';end if;
  return query select t.id,
    case when auth.uid()=t.professional_id then coalesce(nullif(i.display_name,''),t.customer_name) else t.professional_name end,
    case when auth.uid()=t.professional_id and i.avatar_asset_id is not null
      then '/api/account/avatar/' || i.avatar_asset_id::text
      when auth.uid()=t.customer_id and pp.avatar_asset_id is not null then '/api/public-images/' || pp.avatar_asset_id::text
      else null end
    from public.chat_threads t
    left join public.account_identities i on i.user_id=t.customer_id
    left join public.profiles p on p.owner_id=case when auth.uid()=t.customer_id then t.professional_id else t.customer_id end
    left join public.profile_publications l on l.profile_id=p.id and not l.moderation_blocked
    left join public.published_profiles pp on pp.slug=l.published_slug
    where t.id=any(target_threads) and auth.uid() in(t.customer_id,t.professional_id);
end$$;
revoke all on function public.chat_peer_identities(uuid[]) from public,anon,authenticated;
grant execute on function public.chat_peer_identities(uuid[]) to authenticated;
