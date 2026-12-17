-- A specialist who writes to another specialist as a client appears with
-- their own public profile name and photo (visible pages only). The separate account name and photo
-- remain only for people without a specialist page (and as a fallback).
create or replace function public.chat_peer_identities(target_threads uuid[])
returns table(thread_id uuid,label text,avatar_url text)
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Not permitted' using errcode='42501';end if;
  if target_threads is null or cardinality(target_threads)>21 then
    raise exception 'Invalid threads' using errcode='23514';end if;
  return query select t.id,
    case when auth.uid()=t.professional_id then coalesce(
        nullif(btrim(pp.display_name),''),
        nullif(i.display_name,''),
        t.customer_name)
      else t.professional_name end,
    case when auth.uid()=t.professional_id and pp.avatar_asset_id is not null
        then '/api/public-images/' || pp.avatar_asset_id::text
      when auth.uid()=t.professional_id and i.avatar_asset_id is not null
        then '/api/account/avatar/' || i.avatar_asset_id::text
      when auth.uid()=t.customer_id and pp.avatar_asset_id is not null
        then '/api/public-images/' || pp.avatar_asset_id::text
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
