-- Private text conversations. All mutations derive identity from auth.uid().
create table public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  profile_slug text not null,
  customer_id uuid not null references auth.users(id) on delete cascade,
  professional_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null check(char_length(customer_name) between 2 and 80),
  professional_name text not null,
  customer_blocked boolean not null default false,
  professional_blocked boolean not null default false,
  customer_read_id bigint not null default 0,
  professional_read_id bigint not null default 0,
  last_message_id bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(profile_id, customer_id),
  check(customer_id <> professional_id)
);
create table public.chat_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  nonce uuid not null,
  body text not null check(char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  unique(sender_id,nonce)
);
create index chat_threads_customer on public.chat_threads(customer_id,updated_at desc,id);
create index chat_threads_professional on public.chat_threads(professional_id,updated_at desc,id);
create index chat_messages_thread on public.chat_messages(thread_id,id desc);
create index chat_messages_rate on public.chat_messages(sender_id,created_at desc);
create index chat_threads_rate on public.chat_threads(customer_id,created_at desc);
alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.chat_threads,public.chat_messages from public,anon,authenticated;
grant select on public.chat_threads,public.chat_messages to authenticated;
revoke all on sequence public.chat_messages_id_seq from public,anon,authenticated;
create policy chat_threads_participants on public.chat_threads for select to authenticated
  using ((select auth.uid()) in (customer_id,professional_id));
create policy chat_messages_participants on public.chat_messages for select to authenticated
  using(exists(select 1 from public.chat_threads t where t.id=thread_id and (select auth.uid()) in(t.customer_id,t.professional_id)));

create function private.chat_rate_limit(actor uuid, starting boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  -- One lock order across all sends/starts prevents concurrent rate-limit bypass.
  perform pg_advisory_xact_lock(hashtextextended(actor::text,719));
  if (select count(*) from public.chat_messages where sender_id=actor and created_at > now()-interval '1 minute') >= 10
    or (select count(*) from public.chat_messages where sender_id=actor and created_at > now()-interval '1 hour') >= 100
    or (starting and (select count(*) from public.chat_threads where customer_id=actor and created_at > now()-interval '1 day') >= 10)
  then raise exception 'Chat rate limit' using errcode='P0001'; end if;
end $$;
revoke all on function private.chat_rate_limit(uuid,boolean) from public,anon,authenticated;

create function public.send_chat_message(target_thread uuid, message_body text, request_nonce uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t public.chat_threads; old public.chat_messages; message_id bigint;
begin
  if actor is null then raise exception 'Not permitted' using errcode='42501'; end if;
  message_body:=btrim(message_body,E' \t\n\r');
  if request_nonce is null or message_body is null or char_length(message_body) not between 1 and 2000
    then raise exception 'Invalid message' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,719));
  select * into t from public.chat_threads where id=target_thread for update;
  if not found or actor not in(t.customer_id,t.professional_id) then raise exception 'Not permitted' using errcode='42501'; end if;
  select * into old from public.chat_messages where sender_id=actor and nonce=request_nonce;
  if found then
    if old.thread_id<>target_thread or old.body<>message_body then raise exception 'Request reused' using errcode='23505'; end if;
    return old.id;
  end if;
  if t.customer_blocked or t.professional_blocked then raise exception 'Conversation blocked' using errcode='42501'; end if;
  perform private.chat_rate_limit(actor,false);
  insert into public.chat_messages(thread_id,sender_id,nonce,body) values(target_thread,actor,request_nonce,message_body) returning id into message_id;
  update public.chat_threads set last_message_id=message_id, updated_at=now(),
    customer_read_id=case when actor=customer_id then message_id else customer_read_id end,
    professional_read_id=case when actor=professional_id then message_id else professional_read_id end where id=target_thread;
  return message_id;
end $$;

create function public.start_chat(profile_slug text, customer_name text, message_body text, request_nonce uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); owner uuid; profile uuid; professional_name text; target uuid; old public.chat_messages;
begin
  if actor is null then raise exception 'Not permitted' using errcode='42501'; end if;
  customer_name:=btrim(customer_name,E' \t\n\r');
  message_body:=btrim(message_body,E' \t\n\r');
  if request_nonce is null or message_body is null or char_length(message_body) not between 1 and 2000
    then raise exception 'Invalid message' using errcode='23514'; end if;
  if customer_name is null or char_length(customer_name) not between 2 and 80 or customer_name ~ '[[:cntrl:]]'
    then raise exception 'Invalid name' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,719));
  select p.id,p.owner_id,pp.display_name into profile,owner,professional_name
    from public.profiles p join public.profile_publications l on l.profile_id=p.id
    join public.published_profiles pp on pp.slug=l.published_slug
    where pp.slug=start_chat.profile_slug and not l.moderation_blocked for share of p;
  if not found then raise exception 'Profile unavailable' using errcode='P0002'; end if;
  if owner=actor then raise exception 'Cannot contact yourself' using errcode='23514'; end if;
  select * into old from public.chat_messages where sender_id=actor and nonce=request_nonce;
  if found then
    select id into target from public.chat_threads where id=old.thread_id and profile_id=profile and customer_id=actor;
    if target is null or old.body<>btrim(message_body,E' \t\n\r') then raise exception 'Request reused' using errcode='23505'; end if;
    return target;
  end if;
  select id into target from public.chat_threads where profile_id=profile and customer_id=actor;
  if target is null then
    perform private.chat_rate_limit(actor,true);
    insert into public.chat_threads(profile_id,profile_slug,customer_id,professional_id,customer_name,professional_name)
      values(profile,start_chat.profile_slug,actor,owner,start_chat.customer_name,professional_name) returning id into target;
  end if;
  perform public.send_chat_message(target,message_body,request_nonce);
  return target;
end $$;

create function public.mark_chat_read(target_thread uuid, message_id bigint) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t public.chat_threads;
begin
  select * into t from public.chat_threads where id=target_thread for update;
  if actor is null or not found or actor not in(t.customer_id,t.professional_id) then raise exception 'Not permitted' using errcode='42501'; end if;
  if message_id is null or not exists(select 1 from public.chat_messages m where m.id=message_id and m.thread_id=target_thread)
    then raise exception 'Invalid read marker' using errcode='23514'; end if;
  update public.chat_threads set
    customer_read_id=case when actor=customer_id then greatest(customer_read_id,message_id) else customer_read_id end,
    professional_read_id=case when actor=professional_id then greatest(professional_read_id,message_id) else professional_read_id end where id=target_thread;
end $$;

create function public.set_chat_blocked(target_thread uuid, blocked boolean) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
  if actor is null or blocked is null then raise exception 'Not permitted' using errcode='42501'; end if;
  update public.chat_threads set customer_blocked=case when actor=customer_id then blocked else customer_blocked end,
    professional_blocked=case when actor=professional_id then blocked else professional_blocked end
    where id=target_thread and actor in(customer_id,professional_id);
  if not found then raise exception 'Not permitted' using errcode='42501'; end if;
end $$;

create function public.chat_unread_count() returns bigint language sql stable security definer set search_path='' as $$
  select count(*) from public.chat_threads t join public.chat_messages m on m.thread_id=t.id
  where auth.uid() in(t.customer_id,t.professional_id) and m.sender_id<>auth.uid()
  and m.id > case when auth.uid()=t.customer_id then t.customer_read_id else t.professional_read_id end;
$$;

create function public.list_chat_threads(page_number integer default 1)
returns table(id uuid,label text,is_professional boolean,blocked_by_me boolean,blocked_by_other boolean,last_body text,updated_at timestamptz,unread_count bigint)
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Not permitted' using errcode='42501'; end if;
  if page_number is null or page_number not between 1 and 1000 then raise exception 'Invalid page' using errcode='23514'; end if;
  return query select t.id,case when auth.uid()=t.professional_id then t.customer_name else t.professional_name end,
    auth.uid()=t.professional_id,
    case when auth.uid()=t.customer_id then t.customer_blocked else t.professional_blocked end,
    case when auth.uid()=t.customer_id then t.professional_blocked else t.customer_blocked end,
    (select left(m.body,120) from public.chat_messages m where m.thread_id=t.id order by m.id desc limit 1),t.updated_at,
    (select count(*) from public.chat_messages m where m.thread_id=t.id and m.sender_id<>auth.uid()
      and m.id > case when auth.uid()=t.customer_id then t.customer_read_id else t.professional_read_id end)
    from public.chat_threads t where auth.uid() in(t.customer_id,t.professional_id)
    order by t.updated_at desc,t.id limit 21 offset ((page_number-1)*20);
end $$;

revoke all on function public.send_chat_message(uuid,text,uuid),public.start_chat(text,text,text,uuid),
  public.mark_chat_read(uuid,bigint),public.set_chat_blocked(uuid,boolean),public.chat_unread_count(),public.list_chat_threads(integer) from public,anon,authenticated;
grant execute on function public.send_chat_message(uuid,text,uuid),public.start_chat(text,text,text,uuid),
  public.mark_chat_read(uuid,bigint),public.set_chat_blocked(uuid,boolean),public.chat_unread_count(),public.list_chat_threads(integer) to authenticated;
