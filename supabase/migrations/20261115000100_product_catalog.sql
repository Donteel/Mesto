alter table public.profiles add column products_revision bigint not null default 0;

create table public.product_assets (
 id uuid primary key,
 profile_id uuid not null references public.profiles(id) on delete cascade,
 object_path text not null unique check(object_path=id::text||'.webp'),
 byte_size integer not null check(byte_size between 1 and 5242880),
 width integer not null check(width between 1 and 1600),
 height integer not null check(height between 1 and 1600),
 created_at timestamptz not null default now(),
 unique(id,profile_id)
);
create index product_assets_profile_idx on public.product_assets(profile_id);
create table public.profile_products (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references public.profiles(id) on delete cascade,
 asset_id uuid not null,
 name text not null check(length(btrim(name)) between 1 and 120),
 description text not null default '' check(length(description)<=2000),
 price_agorot integer not null check(price_agorot between 0 and 99999999),
 position integer not null check(position>=0),
 foreign key(asset_id,profile_id) references public.product_assets(id,profile_id)
);
create index profile_products_order_idx on public.profile_products(profile_id,position,id);
create table public.published_products (
 id uuid primary key,
 profile_slug text not null references public.published_profiles(slug) on delete cascade,
 asset_id uuid not null references public.product_assets(id),
 name text not null check(length(btrim(name)) between 1 and 120),
 description text not null check(length(description)<=2000),
 price_agorot integer not null check(price_agorot between 0 and 99999999),
 position integer not null check(position>=0)
);
create index published_products_order_idx on public.published_products(profile_slug,position,id);
create index published_products_asset_idx on public.published_products(asset_id);
alter table public.product_assets enable row level security;
alter table public.profile_products enable row level security;
alter table public.published_products enable row level security;
revoke all on public.product_assets,public.profile_products,public.published_products from public,anon,authenticated;
grant select on public.product_assets,public.profile_products to authenticated;
grant select on public.published_products to anon,authenticated;
grant all on public.product_assets,public.profile_products,public.published_products to service_role;
create policy own_product_assets on public.product_assets for select to authenticated using(
 exists(select 1 from public.profiles p where p.id=profile_id and (p.owner_id=(select auth.uid()) or (select private.is_admin())))
);
create policy own_products on public.profile_products for select to authenticated using(
 exists(select 1 from public.profiles p where p.id=profile_id and (p.owner_id=(select auth.uid()) or (select private.is_admin())))
);
create policy public_products on public.published_products for select to anon,authenticated using(true);

create function public.save_product(target_product_id uuid,expected_revision bigint,product_name text,product_description text,product_price integer,target_asset_id uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare p public.profiles;
begin
 select * into p from public.profiles where owner_id=auth.uid() for update;
 if not found then raise exception 'Profile required' using errcode='42501';end if;
 if expected_revision is null or p.revision<>expected_revision then raise exception 'Draft changed' using errcode='40001';end if;
 if product_name is null or length(btrim(product_name)) not between 1 and 120
  or product_description is null or length(product_description)>2000
  or product_price is null or product_price not between 0 and 99999999
  then raise exception 'Invalid product' using errcode='23514';end if;
 if not exists(select 1 from public.product_assets where id=target_asset_id and profile_id=p.id)
  then raise exception 'Invalid asset' using errcode='42501';end if;
 if target_product_id is null or not exists(select 1 from public.profile_products where id=target_product_id) then
  if (select count(*) from public.profile_products where profile_id=p.id)>=50
   then raise exception 'Product limit reached' using errcode='23514';end if;
  insert into public.profile_products(id,profile_id,asset_id,name,description,price_agorot,position)
   values(coalesce(target_product_id,gen_random_uuid()),p.id,target_asset_id,btrim(product_name),btrim(product_description),product_price,
    coalesce((select max(position)+1 from public.profile_products where profile_id=p.id),0));
 else
  update public.profile_products set asset_id=target_asset_id,name=btrim(product_name),
   description=btrim(product_description),price_agorot=product_price where id=target_product_id and profile_id=p.id;
  if not found then raise exception 'Product not found' using errcode='42501';end if;
 end if;
 update public.profiles set products_revision=products_revision+1 where id=p.id returning revision into p.revision;
 return p.revision;
end$$;
create function public.remove_product(target_product_id uuid,expected_revision bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare p public.profiles;
begin
 select * into p from public.profiles where owner_id=auth.uid() for update;
 if not found then raise exception 'Profile required' using errcode='42501';end if;
 if expected_revision is null or p.revision<>expected_revision then raise exception 'Draft changed' using errcode='40001';end if;
 delete from public.profile_products where id=target_product_id and profile_id=p.id;
 if not found then raise exception 'Product not found' using errcode='42501';end if;
 update public.profiles set products_revision=products_revision+1 where id=p.id returning revision into p.revision;
 return p.revision;
end$$;
revoke all on function public.save_product(uuid,bigint,text,text,integer,uuid),public.remove_product(uuid,bigint) from public,anon,authenticated;
grant execute on function public.save_product(uuid,bigint,text,text,integer,uuid),public.remove_product(uuid,bigint) to authenticated;

-- Preserve the existing portfolio publication transaction, then extend its snapshot.
alter function public.publish_profile(bigint) rename to publish_profile_with_hours;
alter function public.publish_profile_with_hours(bigint) set schema private;
revoke all on function private.publish_profile_with_hours(bigint) from public,anon,authenticated;
create function public.publish_profile(expected_revision bigint) returns void
language plpgsql security definer set search_path='' as $$
declare p public.profiles;
begin
 perform private.publish_profile_with_hours(expected_revision);
 select * into p from public.profiles where owner_id=auth.uid();
 delete from public.published_products where profile_slug=p.slug;
 insert into public.published_products(id,profile_slug,asset_id,name,description,price_agorot,position)
  select id,p.slug,asset_id,name,description,price_agorot,position from public.profile_products where profile_id=p.id;
end$$;
revoke all on function public.publish_profile(bigint) from public,anon,authenticated;
grant execute on function public.publish_profile(bigint) to authenticated;
create function private.can_read_product_file(object_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.product_assets a where a.object_path=object_name and (
  exists(select 1 from public.published_products s where s.asset_id=a.id)
  or exists(select 1 from public.profiles p where p.id=a.profile_id and p.owner_id=auth.uid())
  or private.is_admin()));
$$;
revoke all on function private.can_read_product_file(text) from public,anon,authenticated;
grant execute on function private.can_read_product_file(text) to anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('profile-products','profile-products',false,5242880,array['image/webp']);
create policy readable_product_files on storage.objects for select to anon,authenticated
 using(bucket_id='profile-products' and private.can_read_product_file(name));
