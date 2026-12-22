-- The short profile address may also use single underscores between letters and
-- digits (anna_haifa), like hyphens. Existing addresses all stay valid.
alter table public.profiles drop constraint profiles_slug_check;
alter table public.profiles add constraint profiles_slug_check check (
  length(slug) between 3 and 60
  and slug ~ '^[a-z0-9]+([_-][a-z0-9]+)*$'
  and slug not in ('admin','api','auth','dashboard','login','register','settings','support','mesto','www')
);
alter table public.profile_slug_redirects drop constraint profile_slug_redirects_old_slug_check;
alter table public.profile_slug_redirects add constraint profile_slug_redirects_old_slug_check check (
  length(old_slug) between 3 and 60 and old_slug ~ '^[a-z0-9]+([_-][a-z0-9]+)*$'
);
