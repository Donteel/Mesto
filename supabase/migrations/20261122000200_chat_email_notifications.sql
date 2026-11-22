-- Durable, private outbox. One open episode per conversation, retained until read.
create table public.chat_email_notifications (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  first_message_id bigint not null,
  last_message_id bigint not null,
  due_at timestamptz not null,
  delivered_at timestamptz,
  closed_at timestamptz,
  first_attempt_at timestamptz,
  last_attempt_at timestamptz,
  attempts integer not null default 0,
  lease_token uuid,
  lease_until timestamptz,
  payload jsonb,
  provider_payload jsonb
);
create unique index chat_email_open_thread on public.chat_email_notifications(thread_id) where closed_at is null;
create index chat_email_due on public.chat_email_notifications(due_at) where closed_at is null and delivered_at is null;
-- Covers acknowledged and uncertain attempts when looking up a thread's cooldown.
create index chat_email_history on public.chat_email_notifications(thread_id);
alter table public.chat_email_notifications enable row level security;
revoke all on public.chat_email_notifications from public,anon,authenticated;

create function private.queue_chat_email() returns trigger
language plpgsql security definer set search_path='' as $$
declare t public.chat_threads; previous_delivery timestamptz;
begin
  select * into t from public.chat_threads where id=new.thread_id;
  if new.sender_id<>t.customer_id then return new; end if;
  -- Until acknowledged, reserve the full lease as a possible dispatch window.
  -- This survives read cancellation, lost acknowledgements and process exits.
  select max(coalesce(delivered_at,last_attempt_at+interval '5 minutes')) into previous_delivery
    from public.chat_email_notifications where thread_id=t.id;
  insert into public.chat_email_notifications(thread_id,first_message_id,last_message_id,due_at)
    values(t.id,new.id,new.id,greatest(now()+interval '2 minutes',previous_delivery+interval '30 minutes'))
    on conflict(thread_id) where closed_at is null do update set last_message_id=new.id;
  return new;
end $$;
revoke all on function private.queue_chat_email() from public,anon,authenticated;
create trigger queue_chat_email after insert on public.chat_messages for each row execute function private.queue_chat_email();

create function private.close_read_chat_email() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update public.chat_email_notifications set closed_at=now()
    where thread_id=new.id and closed_at is null and last_message_id<=new.professional_read_id;
  return new;
end $$;
revoke all on function private.close_read_chat_email() from public,anon,authenticated;
create trigger close_read_chat_email after update of professional_read_id on public.chat_threads
  for each row when(old.professional_read_id is distinct from new.professional_read_id)
  execute function private.close_read_chat_email();

create function public.claim_chat_email()
returns table(job_id uuid,claim_token uuid,thread_id uuid,recipient_email text,locale text,customer_name text,provider_payload jsonb)
language plpgsql security definer set search_path='' as $$
declare target uuid; job public.chat_email_notifications; recipient auth.users; t public.chat_threads;
begin
  -- Always acquire the thread before its outbox row, like send/read RPCs.
  select ct.id into target from public.chat_threads ct
    join public.chat_email_notifications q on q.thread_id=ct.id
    join auth.users u on u.id=ct.professional_id
    where q.closed_at is null and q.delivered_at is null and q.due_at<=now()
      and (q.lease_until is null or q.lease_until<now())
      and (q.first_attempt_at is null or q.first_attempt_at>now()-interval '23 hours')
      and q.last_message_id>ct.professional_read_id
      and not ct.customer_blocked and not ct.professional_blocked
      and u.email_confirmed_at is not null and nullif(u.email,'') is not null
      and (q.payload is null or q.payload->>'email'=u.email)
    order by q.due_at,q.id limit 1 for update of ct skip locked;
  if target is null then return; end if;
  select * into t from public.chat_threads where id=target;
  select * into job from public.chat_email_notifications q where q.thread_id=target and q.closed_at is null for update;
  select * into recipient from auth.users where id=t.professional_id;
  update public.chat_email_notifications q set
    lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',
    first_attempt_at=coalesce(q.first_attempt_at,now()),last_attempt_at=now(),attempts=q.attempts+1,
    payload=coalesce(q.payload,jsonb_build_object('email',recipient.email,
      'locale',case when recipient.raw_user_meta_data->>'locale'='he' then 'he' else 'ru' end,
      'name',t.customer_name))
    where q.id=job.id returning * into job;
  return query select job.id,job.lease_token,target,job.payload->>'email',job.payload->>'locale',job.payload->>'name',job.provider_payload;
end $$;

create function public.chat_email_is_current(job_id uuid,claim_token uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.chat_email_notifications q
    join public.chat_threads t on t.id=q.thread_id join auth.users u on u.id=t.professional_id
    where q.id=job_id and q.lease_token=claim_token and q.lease_until>now()
      and q.closed_at is null and q.delivered_at is null and q.last_message_id>t.professional_read_id
      and not t.customer_blocked and not t.professional_blocked
      and u.email_confirmed_at is not null and q.payload->>'email'=u.email);
$$;

create function public.finish_chat_email(job_id uuid,claim_token uuid,delivered boolean) returns void
language plpgsql security definer set search_path='' as $$
declare target uuid; job public.chat_email_notifications;
begin
  select q.thread_id into target from public.chat_email_notifications q where q.id=job_id;
  perform 1 from public.chat_threads where id=target for update;
  select * into job from public.chat_email_notifications q where q.id=job_id for update;
  if job.lease_token is distinct from claim_token or claim_token is null then return; end if;
  update public.chat_email_notifications q set
    delivered_at=case when delivered then now() else q.delivered_at end,
    due_at=case when delivered then q.due_at else now()+least(60,power(2,least(q.attempts,6))) * interval '1 minute' end,
    lease_token=null,lease_until=null where q.id=job_id;
  if delivered then
    -- A read/new message may occur while the provider request is in flight.
    update public.chat_email_notifications q set due_at=greatest(q.due_at,now()+interval '30 minutes')
      where q.thread_id=target and q.id<>job_id and q.closed_at is null and q.delivered_at is null;
  end if;
end $$;

-- Persist the exact provider body before dispatch, including sender, URL and
-- template. Retries across deployments must reuse the same JSON and key.
create function public.prepare_chat_email(job_id uuid,claim_token uuid,frozen_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  if not public.chat_email_is_current(job_id,claim_token) then return null; end if;
  update public.chat_email_notifications q set provider_payload=coalesce(q.provider_payload,frozen_payload)
    where q.id=job_id and q.lease_token=claim_token returning q.provider_payload into result;
  return result;
end $$;

revoke all on function public.claim_chat_email(),public.chat_email_is_current(uuid,uuid),public.finish_chat_email(uuid,uuid,boolean),public.prepare_chat_email(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.claim_chat_email(),public.chat_email_is_current(uuid,uuid),public.finish_chat_email(uuid,uuid,boolean),public.prepare_chat_email(uuid,uuid,jsonb) to service_role;
-- Existing conversations are deliberately not backfilled: only new incoming messages enqueue work.
