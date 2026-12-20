-- New-message notifications in Telegram for anyone who connects the bot.
-- Settings give a one-time link to the bot; the bot's /start <token> links
-- the chat. A new message queues one notice per conversation, at most one
-- every 10 minutes, and only while it is still unread.

create table public.telegram_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  chat_id bigint not null unique,
  linked_at timestamptz not null default now()
);
alter table public.telegram_links enable row level security;

create table public.telegram_link_tokens (
  token text primary key check (token ~ '^[0-9a-f]{32}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);
create index telegram_link_tokens_user on public.telegram_link_tokens(user_id);
alter table public.telegram_link_tokens enable row level security;

create table public.telegram_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  created_at timestamptz not null default now(),
  lease_until timestamptz,
  attempts integer not null default 0,
  sent_at timestamptz
);
create unique index telegram_notifications_open
  on public.telegram_notifications(thread_id, user_id) where sent_at is null;
create index telegram_notifications_recent
  on public.telegram_notifications(thread_id, user_id, sent_at desc);
alter table public.telegram_notifications enable row level security;

revoke all on public.telegram_links, public.telegram_link_tokens, public.telegram_notifications
  from public, anon, authenticated;

-- The signed-in person's own state and controls.
create function public.telegram_link_status() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.telegram_links where user_id = auth.uid());
$$;
revoke all on function public.telegram_link_status() from public, anon;
grant execute on function public.telegram_link_status() to authenticated;

create function public.create_telegram_link_token() returns text
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); fresh text := replace(gen_random_uuid()::text, '-', '');
begin
  if actor is null then raise exception 'Not permitted' using errcode = '42501'; end if;
  delete from public.telegram_link_tokens where user_id = actor or expires_at < now();
  insert into public.telegram_link_tokens(token, user_id, expires_at)
    values (fresh, actor, now() + interval '30 minutes');
  return fresh;
end $$;
revoke all on function public.create_telegram_link_token() from public, anon;
grant execute on function public.create_telegram_link_token() to authenticated;

create function public.unlink_telegram() returns void
language sql security definer set search_path = '' as $$
  delete from public.telegram_links where user_id = auth.uid();
$$;
revoke all on function public.unlink_telegram() from public, anon;
grant execute on function public.unlink_telegram() to authenticated;

-- Called by the bot webhook (service role).
create function public.telegram_link_chat(link_token text, chat bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if link_token is null or link_token !~ '^[0-9a-f]{32}$' or chat is null then return false; end if;
  delete from public.telegram_link_tokens where token = link_token and expires_at > now()
    returning user_id into owner;
  if owner is null then return false; end if;
  delete from public.telegram_links where chat_id = chat and user_id <> owner;
  insert into public.telegram_links(user_id, chat_id) values (owner, chat)
    on conflict (user_id) do update set chat_id = excluded.chat_id, linked_at = now();
  return true;
end $$;
revoke all on function public.telegram_link_chat(text, bigint) from public, anon, authenticated;
grant execute on function public.telegram_link_chat(text, bigint) to service_role;

create function public.telegram_unlink_chat(chat bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.telegram_links where chat_id = chat;
  return found;
end $$;
revoke all on function public.telegram_unlink_chat(bigint) from public, anon, authenticated;
grant execute on function public.telegram_unlink_chat(bigint) to service_role;

-- A message to a linked person queues a notice for that conversation.
create function private.queue_telegram_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare t public.chat_threads; recipient uuid;
begin
  select * into t from public.chat_threads where id = new.thread_id;
  if not found or t.team then return new; end if;
  recipient := case
    when new.sender_id is not distinct from t.customer_id then t.professional_id
    when new.sender_id is not distinct from t.professional_id then t.customer_id
  end;
  if recipient is null or new.sender_id is null
    or not exists(select 1 from public.telegram_links where user_id = recipient) then
    return new;
  end if;
  if exists(select 1 from public.telegram_notifications
      where thread_id = t.id and user_id = recipient and sent_at > now() - interval '10 minutes') then
    return new;
  end if;
  insert into public.telegram_notifications(user_id, thread_id) values (recipient, t.id)
    on conflict (thread_id, user_id) where sent_at is null do nothing;
  return new;
end $$;
revoke all on function private.queue_telegram_notification() from public, anon, authenticated;
create trigger queue_telegram_notification after insert on public.chat_messages
  for each row execute function private.queue_telegram_notification();

-- The worker claims due notices. Read or blocked conversations are closed
-- without sending.
create function public.claim_telegram_notifications()
returns table(id bigint, chat_id bigint, thread_id uuid, sender_name text, body text, locale text)
language plpgsql security definer set search_path = '' as $$
begin
  update public.telegram_notifications n set sent_at = now()
  from public.chat_threads t
  where n.sent_at is null and t.id = n.thread_id
    and (t.customer_blocked or t.professional_blocked
      or t.last_message_id <= case when n.user_id = t.professional_id then t.professional_read_id
        else t.customer_read_id end
      or n.created_at < now() - interval '1 day');
  return query
  with due as (
    select n.id from public.telegram_notifications n
    where n.sent_at is null and (n.lease_until is null or n.lease_until < now())
      and n.created_at <= now() - interval '1 minute'
    order by n.id limit 20
    for update skip locked
  ), leased as (
    update public.telegram_notifications n
      set lease_until = now() + interval '5 minutes', attempts = n.attempts + 1
    from due where n.id = due.id
    returning n.id, n.user_id, n.thread_id
  )
  select l.id, k.chat_id, l.thread_id,
    case when l.user_id = t.professional_id then t.customer_name else t.professional_name end,
    (select left(m.body, 160) from public.chat_messages m
      where m.thread_id = t.id and m.sender_id is distinct from l.user_id order by m.id desc limit 1),
    case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end
  from leased l
  join public.telegram_links k on k.user_id = l.user_id
  join public.chat_threads t on t.id = l.thread_id
  join auth.users u on u.id = l.user_id;
end $$;
revoke all on function public.claim_telegram_notifications() from public, anon, authenticated;
grant execute on function public.claim_telegram_notifications() to service_role;

create function public.finish_telegram_notification(notification_id bigint) returns void
language sql security definer set search_path = '' as $$
  update public.telegram_notifications set sent_at = now(), lease_until = null where id = notification_id;
$$;
revoke all on function public.finish_telegram_notification(bigint) from public, anon, authenticated;
grant execute on function public.finish_telegram_notification(bigint) to service_role;
