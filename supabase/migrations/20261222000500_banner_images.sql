-- Pictures (also moving ones) in site banners, one per language; a language
-- without its own picture uses the other one. Files are made by the server:
-- WebP, 6:5 (the common 300x250 banner format). '-a' marks an animation,
-- which also has a still copy '<name>-still.webp'.
alter table public.site_banners
  add column image_ru text not null default ''
    check (image_ru ~ '^([0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-a)?)?$'),
  add column image_he text not null default ''
    check (image_he ~ '^([0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-a)?)?$');

-- With a picture the text may be empty; the title always stays.
alter table public.site_banners
  drop constraint site_banners_body_ru_check,
  drop constraint site_banners_body_he_check,
  add constraint site_banners_body_check check (
    length(btrim(body_ru)) <= 200 and length(btrim(body_he)) <= 200
    and (image_ru <> '' or image_he <> '' or (btrim(body_ru) <> '' and btrim(body_he) <> '')));

drop function public.active_banners();
create function public.active_banners()
returns table(code text, title_ru text, title_he text, body_ru text, body_he text,
  url text, button_ru text, button_he text, icon text, image_ru text, image_he text,
  show_sides boolean, show_feed boolean, shown_since timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.code, b.title_ru, b.title_he, b.body_ru, b.body_he, b.url, b.button_ru, b.button_he,
    b.icon, b.image_ru, b.image_he, b.show_sides, b.show_feed,
    greatest(b.created_at, (b.starts_on::timestamp at time zone 'Asia/Jerusalem'))
  from public.site_banners b
  where b.active
    and (b.starts_on is null or b.starts_on <= (now() at time zone 'Asia/Jerusalem')::date)
    and (b.ends_on is null or b.ends_on >= (now() at time zone 'Asia/Jerusalem')::date)
  order by b.created_at desc, b.id
  limit 20;
$$;
revoke all on function public.active_banners() from public;
grant execute on function public.active_banners() to anon, authenticated, service_role;

-- Public: banners are shown to everybody. Only the server (service key) can
-- write, because storage has no policy for this bucket.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('banner-images', 'banner-images', true, 5242880, array['image/webp'])
  on conflict (id) do nothing;
