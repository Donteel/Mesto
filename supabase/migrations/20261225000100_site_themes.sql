-- Festive looks of the site («Темы и события»). The looks themselves live in
-- the application (src/features/site-themes/registry.ts); a row here holds
-- only what the owner chose for one of them. No row means switched off.
-- Adds new objects only. To undo: docs/site-themes.md.

create table public.site_themes (
  theme text primary key check (theme ~ '^[a-z][a-z0-9-]{0,31}$'),
  -- off; on (by hand, whatever the dates); auto (between the dates).
  mode text not null default 'off' check (mode in ('off', 'on', 'auto')),
  -- Calendar days in Israel, both included.
  starts_on date,
  ends_on date,
  -- Checked and completed with defaults by the application when read.
  settings jsonb not null default '{}'::jsonb
    check (jsonb_typeof(settings) = 'object' and length(settings::text) <= 4000),
  updated_at timestamptz not null default now(),
  constraint site_themes_dates_check check (starts_on is null or ends_on is null or ends_on >= starts_on),
  constraint site_themes_auto_check check (mode <> 'auto' or (starts_on is not null and ends_on is not null))
);
-- One theme at a time is switched on by hand.
create unique index site_themes_one_on on public.site_themes(mode) where mode = 'on';

alter table public.site_themes enable row level security;
revoke all on public.site_themes from public, anon, authenticated;
grant select, insert, update, delete on public.site_themes to authenticated;
grant all on public.site_themes to service_role;
create policy "Administrators manage themes" on public.site_themes
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Switching one theme on switches the previous one off.
create function private.site_theme_saved()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.mode = 'on' then
    update public.site_themes set mode = 'off' where mode = 'on' and theme <> new.theme;
  end if;
  return new;
end $$;
revoke all on function private.site_theme_saved() from public, anon, authenticated;
create trigger site_theme_saved before insert or update on public.site_themes
  for each row execute function private.site_theme_saved();

-- The one theme to show now: by hand first, then the latest started by date.
-- currentTheme() in the application follows the same order.
create function public.active_site_theme()
returns table(theme text, settings jsonb)
language sql stable security definer set search_path = '' as $$
  select t.theme, t.settings
  from public.site_themes t
  where t.mode = 'on'
    or (t.mode = 'auto'
      and (now() at time zone 'Asia/Jerusalem')::date between t.starts_on and t.ends_on)
  order by (t.mode = 'on') desc, t.starts_on desc, t.theme
  limit 1;
$$;
revoke all on function public.active_site_theme() from public;
grant execute on function public.active_site_theme() to anon, authenticated, service_role;
