-- Prevent two concurrent workers from claiming the same unread-chat email.
-- Body otherwise identical to 20261122000200_chat_email_notifications.sql; grants are preserved.
create or replace function public.claim_chat_email()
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
  -- The skip-locked scan may have read a stale outbox row: another worker can
  -- commit its lease after this statement's snapshot. Re-check the row now
  -- that it is locked and holds the latest committed version.
  if job.id is null or job.delivered_at is not null or job.due_at>now()
    or (job.lease_until is not null and job.lease_until>=now()) then return; end if;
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
