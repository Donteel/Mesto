-- The site owner hears in Telegram when someone connects the bot for message
-- notices. Only a new link alerts: moving an existing link to another chat is
-- an update and stays silent.
alter table public.owner_alerts drop constraint owner_alerts_kind_check;
alter table public.owner_alerts add constraint owner_alerts_kind_check
  check (kind in ('registration','profile_published','chat_started','question_submitted',
    'answer_submitted','team_message','post_published','post_reported','telegram_connected'));

create function private.owner_alert_telegram_connected() returns trigger
language plpgsql security definer set search_path = '' as $$
declare account_email text; account_name text; page public.profiles;
begin
  select u.email into account_email from auth.users u where u.id = new.user_id;
  select i.display_name into account_name from public.account_identities i where i.user_id = new.user_id;
  select * into page from public.profiles p where p.owner_id = new.user_id limit 1;
  perform private.queue_owner_alert('telegram_connected', jsonb_build_object(
    'name', coalesce(nullif(page.display_name, ''), nullif(account_name, '')),
    'email', account_email,
    'master', page.id is not null,
    'slug', (select s.slug from public.published_profiles s where s.slug = page.slug),
    'total', (select count(*) from public.telegram_links)));
  return new;
exception when others then
  -- Never fail the person's connection.
  raise warning 'Owner alert unavailable';
  return new;
end;
$$;
revoke all on function private.owner_alert_telegram_connected() from public, anon, authenticated;
create trigger owner_alert_telegram_connected after insert on public.telegram_links
  for each row execute function private.owner_alert_telegram_connected();
