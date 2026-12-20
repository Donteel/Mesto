-- Masters' feed in one list, nearest first: masters working in the
-- visitor's city, then in the rest of its zone, then the whole country.
-- The page shows no labels for these steps.

-- 0 = serves the city itself (or the chosen zone), 1 = serves somewhere in
-- the same zone, 2 = elsewhere or the whole country.
create function private.feed_place_tier(p public.published_profiles, place text)
returns integer language sql stable security definer set search_path = '' as $$
  select case
    when place = '' then 0
    when left(place, 5) = 'zone-' then
      case when p.service_region_codes @> array[substring(place from 6)]
        or exists(select 1 from public.cities c where c.region_code = substring(place from 6)
          and c.code = any(p.service_city_codes)) then 0 else 2 end
    when p.service_city_codes @> array[place] then 0
    when (select c.region_code from public.cities c where c.code = place) is not null
      and ((select c.region_code from public.cities c where c.code = place) = any(p.service_region_codes)
        or exists(select 1 from public.cities c where c.code = any(p.service_city_codes)
          and c.region_code = (select c2.region_code from public.cities c2 where c2.code = place))) then 1
    else 2 end;
$$;
revoke all on function private.feed_place_tier(public.published_profiles, text) from public, anon, authenticated;

-- The common feed. Cursor = the last row's tier, time and id.
create function public.feed_nearby(place text, kind_filter text,
  after_tier integer default null, before_at timestamptz default null, before_id uuid default null,
  page_size integer default 10)
returns table(tier integer, id uuid, short_id text, kind text, lang text, body text, offer_until date,
  offer_price_agorot integer, published_at timestamptz, edited_at timestamptz, profile_slug text,
  display_name text, avatar_asset_id uuid, theme_color text, category_code text,
  liked boolean, like_count integer, media jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (place is not null and (length(place) > 70 or place !~ '^[a-z0-9-]*$'))
    or (kind_filter is not null and kind_filter not in ('work','offer','news'))
    or ((before_at is null) <> (before_id is null)) or ((before_at is null) <> (after_tier is null))
    or (after_tier is not null and after_tier not between 0 and 2) then
    raise exception 'Invalid feed request' using errcode = '22023';
  end if;
  return query
  select private.feed_place_tier(pp, coalesce(place, '')) as tier,
    f.id, f.short_id, f.kind, f.lang, f.body, f.offer_until, f.offer_price_agorot,
    f.published_at, f.edited_at, pp.slug, pp.display_name, pp.avatar_asset_id, pp.theme_color,
    f.category_code,
    auth.uid() is not null and exists(select 1 from public.feed_post_likes l where l.post_id = f.id and l.user_id = auth.uid()),
    case when private.feed_sees_counts(f.profile_id) then f.like_count end,
    private.feed_media_json(f.id)
  from public.feed_posts f
    join public.profile_publications v on v.profile_id = f.profile_id
      and v.published_slug is not null and not v.moderation_blocked
    join public.published_profiles pp on pp.slug = v.published_slug
  where f.status = 'published'
    and (f.offer_until is null or f.offer_until >= private.feed_israel_today())
    and (kind_filter is null or f.kind = kind_filter)
    and (after_tier is null
      or private.feed_place_tier(pp, coalesce(place, '')) > after_tier
      or (private.feed_place_tier(pp, coalesce(place, '')) = after_tier
        and (f.published_at, f.id) < (before_at, before_id)))
  order by 1, f.published_at desc, f.id desc
  limit least(greatest(coalesce(page_size, 10), 1), 30);
end $$;
revoke all on function public.feed_nearby(text, text, integer, timestamptz, uuid, integer) from public;
grant execute on function public.feed_nearby(text, text, integer, timestamptz, uuid, integer) to anon, authenticated;
