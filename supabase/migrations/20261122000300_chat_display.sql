-- Expose published peer pictures only to participants in the requested chats.
create function public.chat_peer_avatars(target_threads uuid[])
returns table(thread_id uuid,asset_id uuid)
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Not permitted' using errcode='42501'; end if;
  if target_threads is null or cardinality(target_threads)>21 then
    raise exception 'Invalid threads' using errcode='23514';
  end if;
  return query select t.id,pp.avatar_asset_id
    from public.chat_threads t
    left join public.profiles p on p.owner_id=case when auth.uid()=t.customer_id then t.professional_id else t.customer_id end
    left join public.profile_publications l on l.profile_id=p.id and not l.moderation_blocked
    left join public.published_profiles pp on pp.slug=l.published_slug
    where t.id=any(target_threads) and auth.uid() in(t.customer_id,t.professional_id);
end $$;
revoke all on function public.chat_peer_avatars(uuid[]) from public,anon,authenticated;
grant execute on function public.chat_peer_avatars(uuid[]) to authenticated;

-- Extend new snapshots without rewriting historical messages or send/start RPCs.
create function private.snapshot_chat_product_description() returns trigger
language plpgsql security definer set search_path='' as $$
declare description text;
begin
  if new.product is not null then
    select p.description into description from public.published_products p
      where p.id::text=new.product->>'id' and p.profile_slug=new.product->>'profile_slug';
    new.product:=new.product || jsonb_build_object('description',coalesce(description,''));
  end if;
  return new;
end $$;
revoke all on function private.snapshot_chat_product_description() from public,anon,authenticated;
create trigger snapshot_chat_product_description before insert on public.chat_messages
  for each row execute function private.snapshot_chat_product_description();
