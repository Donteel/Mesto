-- Each participant picks their own background for a conversation. The choice
-- is stored per side so one person's background never changes the other's.
alter table public.chat_threads
  add column customer_background text not null default 'none'
    check (customer_background in ('none','gradient','dots','lines','grid','waves')),
  add column professional_background text not null default 'none'
    check (professional_background in ('none','gradient','dots','lines','grid','waves'));

create function public.set_chat_background(target_thread uuid, background text) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
  if actor is null then raise exception 'Not permitted' using errcode='42501'; end if;
  if background is null or background not in ('none','gradient','dots','lines','grid','waves') then
    raise exception 'Invalid background' using errcode='23514'; end if;
  update public.chat_threads set
    customer_background=case when actor=customer_id then background else customer_background end,
    professional_background=case when actor=professional_id then background else professional_background end
    where id=target_thread and actor in(customer_id,professional_id);
  if not found then raise exception 'Not permitted' using errcode='42501'; end if;
end $$;

revoke all on function public.set_chat_background(uuid,text) from public,anon,authenticated;
grant execute on function public.set_chat_background(uuid,text) to authenticated;
