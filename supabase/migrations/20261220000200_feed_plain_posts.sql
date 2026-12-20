-- Masters' feed: one kind of post. A post is text and/or up to 10 photos;
-- the master can mark it as an offer with an end date (and a price), and
-- take the mark off later. 'work' posts written before stay as they are.

create or replace function public.create_feed_post(post_kind text, post_lang text, post_body text,
  media_ids uuid[], until_date date, price_agorot integer, request_nonce uuid)
returns text language plpgsql security definer set search_path = '' set lock_timeout = '2s' as $$
declare
  target uuid := private.feed_writer_profile();
  acting_admin boolean := private.is_admin();
  clean_body text := btrim(coalesce(post_body, ''), E' \t\n\r');
  existing text;
  media_count integer := coalesce(cardinality(media_ids), 0);
  code text;
  new_id uuid;
  category text;
  page_name text;
  page_slug text;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if target is null then raise exception 'Visible page required' using errcode = '42501'; end if;
  if request_nonce is null then raise exception 'Invalid post' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('feed:' || target::text, 0));
  select f.short_id into existing from public.feed_posts f where f.profile_id = target and f.nonce = request_nonce;
  if existing is not null then return existing; end if;

  -- 'work' is still accepted from older pages and stored as a plain post.
  if post_kind = 'work' then post_kind := 'news'; end if;
  if post_kind is null or post_kind not in ('offer','news')
    or post_lang is null or post_lang not in ('ru','he')
    or char_length(clean_body) > 2000
    or (media_count = 0 and char_length(clean_body) < 3)
    or media_count > 10
    or (media_ids is not null and array_ndims(media_ids) > 1)
    or (media_count > 0 and (select count(distinct x) from unnest(media_ids) x where x is not null) <> media_count)
    or ((post_kind = 'offer') <> (until_date is not null))
    or (post_kind <> 'offer' and price_agorot is not null)
    or (price_agorot is not null and price_agorot not between 0 and 99999999)
    or (until_date is not null and until_date not between private.feed_israel_today() and private.feed_israel_today() + 60)
  then
    raise exception 'Invalid post' using errcode = '22023';
  end if;
  if not acting_admin and private.qa_has_link(clean_body) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  if not acting_admin and (
    (select count(*) from public.feed_posts where profile_id = target and published_at > now() - interval '1 day') >= 3
    or (select count(*) from public.feed_posts where profile_id = target and published_at > now() - interval '7 days') >= 10) then
    raise exception 'Too many posts' using errcode = '54000';
  end if;
  if char_length(clean_body) > 0 and exists(select 1 from public.feed_posts
      where profile_id = target and status <> 'deleted' and published_at > now() - interval '30 days'
        and lower(body) = lower(clean_body)) then
    raise exception 'Duplicate post' using errcode = '23505';
  end if;
  if media_count > 0 and (select count(*) from public.feed_post_media m
      where m.id = any(media_ids) and m.profile_id = target and m.post_id is null and m.kind = 'image') <> media_count then
    raise exception 'Unknown photos' using errcode = '22023';
  end if;

  select p.category_code, left(coalesce(nullif(btrim(p.display_name), ''), p.slug), 80), p.slug
    into category, page_name, page_slug from public.profiles p where p.id = target;
  loop
    code := substr(md5(gen_random_uuid()::text), 1, 8);
    exit when not exists(select 1 from public.feed_posts where short_id = code);
  end loop;
  insert into public.feed_posts(short_id, profile_id, author_id, kind, lang, body, category_code,
      offer_until, offer_price_agorot, nonce)
    values (code, target, auth.uid(), post_kind, post_lang, clean_body, category,
      until_date, price_agorot, request_nonce)
    returning id into new_id;
  if media_count > 0 then
    update public.feed_post_media m set post_id = new_id, position = x.ord - 1
      from unnest(media_ids) with ordinality as x(id, ord) where m.id = x.id;
  end if;
  if not acting_admin then
    perform private.queue_owner_alert('post_published', jsonb_build_object(
      'name', page_name, 'slug', page_slug, 'code', code, 'kind', post_kind, 'lang', post_lang,
      'body', left(clean_body, 300), 'photos', media_count));
  end if;
  return code;
end $$;

create or replace function public.update_feed_post(target_post uuid, post_body text, until_date date, price_agorot integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  f public.feed_posts;
  photos integer;
  new_kind text;
  clean_body text := btrim(coalesce(post_body, ''), E' \t\n\r');
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into f from public.feed_posts where id = target_post and status <> 'deleted' for update;
  if not found or not exists(select 1 from public.profiles p where p.id = f.profile_id and p.owner_id = private.editor_owner()) then
    raise exception 'Post not found' using errcode = 'P0002';
  end if;
  select count(*) into photos from public.feed_post_media where post_id = f.id;
  -- Marking a post as an offer (or taking the mark off) changes its kind.
  new_kind := case when until_date is not null then 'offer'
    when f.kind = 'offer' then 'news' else f.kind end;
  if char_length(clean_body) > 2000 or (photos = 0 and char_length(clean_body) < 3)
    or (new_kind <> 'offer' and price_agorot is not null)
    or (price_agorot is not null and price_agorot not between 0 and 99999999)
    or (until_date is not null and until_date is distinct from f.offer_until
        and until_date not between private.feed_israel_today() and private.feed_israel_today() + 60) then
    raise exception 'Invalid post' using errcode = '22023';
  end if;
  if not private.is_admin() and private.qa_has_link(clean_body) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  if clean_body = f.body and until_date is not distinct from f.offer_until
    and price_agorot is not distinct from f.offer_price_agorot then return; end if;
  update public.feed_posts set kind = new_kind, body = clean_body, offer_until = until_date,
    offer_price_agorot = price_agorot, edited_at = now() where id = f.id;
end $$;
