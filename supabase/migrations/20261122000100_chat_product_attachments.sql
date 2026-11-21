-- Product snapshots belong to the message and survive catalog edits/removal.
alter table public.chat_messages add column product jsonb;
drop function public.start_chat(text,text,text,uuid);
drop function public.send_chat_message(uuid,text,uuid);

create function public.send_chat_message(target_thread uuid, message_body text, request_nonce uuid, target_product uuid default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t public.chat_threads; old public.chat_messages; message_id bigint; snapshot jsonb;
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
    if old.thread_id<>target_thread or old.body<>message_body or (old.product->>'id') is distinct from target_product::text then raise exception 'Request reused' using errcode='23505'; end if;
    return old.id;
  end if;
  if t.customer_blocked or t.professional_blocked then raise exception 'Conversation blocked' using errcode='42501'; end if;
  if target_product is not null then
    select jsonb_build_object('id',p.id,'asset_id',p.asset_id,'name',p.name,'price_agorot',p.price_agorot,'profile_slug',p.profile_slug)
      into snapshot from public.published_products p where p.id=target_product and p.profile_slug=t.profile_slug for share;
    if not found then raise exception 'Product unavailable' using errcode='23514'; end if;
  end if;
  perform private.chat_rate_limit(actor,false);
  insert into public.chat_messages(thread_id,sender_id,nonce,body,product) values(target_thread,actor,request_nonce,message_body,snapshot) returning id into message_id;
  update public.chat_threads set last_message_id=message_id, updated_at=now(),
    customer_read_id=case when actor=customer_id then message_id else customer_read_id end,
    professional_read_id=case when actor=professional_id then message_id else professional_read_id end where id=target_thread;
  return message_id;
end $$;

create function public.start_chat(profile_slug text, customer_name text, message_body text, request_nonce uuid, target_product uuid default null) returns uuid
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
    if target is null or old.body<>btrim(message_body,E' \t\n\r') or (old.product->>'id') is distinct from target_product::text then raise exception 'Request reused' using errcode='23505'; end if;
    return target;
  end if;
  select id into target from public.chat_threads where profile_id=profile and customer_id=actor;
  if target is null then
    perform private.chat_rate_limit(actor,true);
    insert into public.chat_threads(profile_id,profile_slug,customer_id,professional_id,customer_name,professional_name)
      values(profile,start_chat.profile_slug,actor,owner,start_chat.customer_name,professional_name) returning id into target;
  end if;
  perform public.send_chat_message(target,message_body,request_nonce,target_product);
  return target;
end $$;


revoke all on function public.send_chat_message(uuid,text,uuid,uuid),public.start_chat(text,text,text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.send_chat_message(uuid,text,uuid,uuid),public.start_chat(text,text,text,uuid,uuid) to authenticated;
