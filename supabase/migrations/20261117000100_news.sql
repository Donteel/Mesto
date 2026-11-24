-- Private drafts and public snapshots deliberately have separate read paths.
create table public.news_posts (
  id uuid primary key,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  body text not null check (char_length(btrim(body)) between 1 and 20000),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.published_news (
  id uuid primary key references public.news_posts(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  body text not null check (char_length(btrim(body)) between 1 and 20000),
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index news_posts_updated on public.news_posts(updated_at desc, id);
create index published_news_date on public.published_news(published_at desc, id);
alter table public.news_posts enable row level security;
alter table public.published_news enable row level security;
revoke all on public.news_posts, public.published_news from public, anon, authenticated;
-- SELECT is granted so RLS yields no draft rows rather than exposing content.
grant select on public.news_posts, public.published_news to anon, authenticated;
grant all on public.news_posts, public.published_news to service_role;
create policy news_admin_read on public.news_posts for select to authenticated using ((select private.is_admin()));
create policy news_public_read on public.published_news for select to anon, authenticated using (true);

create function public.admin_save_news(target_news_id uuid, expected_revision integer, news_title text, news_body text, publish_now boolean default false)
returns integer language plpgsql security definer set search_path = '' as $$
declare current_revision integer;
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  if target_news_id is null or expected_revision is null or expected_revision < 0 or expected_revision >= 2147483647 or publish_now is null then
    raise exception 'Invalid news input' using errcode='22023';
  end if;
  if news_title is null or news_body is null or char_length(btrim(news_title)) not between 1 and 180 or char_length(btrim(news_body)) not between 1 and 20000 then
    raise exception 'Invalid news content' using errcode='23514';
  end if;
  if expected_revision = 0 then
    insert into public.news_posts(id,title,body) values(target_news_id,btrim(news_title),btrim(news_body))
      on conflict (id) do nothing returning revision into current_revision;
    if not found then raise exception 'News has changed' using errcode='40001'; end if;
  else
    select revision into current_revision from public.news_posts where id=target_news_id for update;
    if not found then raise exception 'News not found' using errcode='P0002'; end if;
    if current_revision <> expected_revision then raise exception 'News has changed' using errcode='40001'; end if;
    update public.news_posts set title=btrim(news_title),body=btrim(news_body),revision=revision+1,updated_at=now()
      where id=target_news_id returning revision into current_revision;
  end if;
  if publish_now then
    insert into public.published_news(id,title,body)
      select id,title,body from public.news_posts where id=target_news_id
      on conflict(id) do update set title=excluded.title,body=excluded.body,updated_at=now();
  end if;
  return current_revision;
end;
$$;

create function public.admin_manage_news(target_news_id uuid, expected_revision integer, operation text)
returns void language plpgsql security definer set search_path = '' as $$
declare current_revision integer;
begin
  if not private.is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  if operation is null or operation not in ('unpublish','delete') or expected_revision is null or expected_revision < 1 then
    raise exception 'Invalid operation' using errcode='22023';
  end if;
  select revision into current_revision from public.news_posts where id=target_news_id for update;
  if not found then raise exception 'News not found' using errcode='P0002'; end if;
  if current_revision <> expected_revision then raise exception 'News has changed' using errcode='40001'; end if;
  if operation='delete' then
    delete from public.news_posts where id=target_news_id;
  else
    delete from public.published_news where id=target_news_id;
    update public.news_posts set revision=revision+1,updated_at=now() where id=target_news_id;
  end if;
end;
$$;
revoke all on function public.admin_save_news(uuid,integer,text,text,boolean), public.admin_manage_news(uuid,integer,text) from public, anon, authenticated;
grant execute on function public.admin_save_news(uuid,integer,text,text,boolean), public.admin_manage_news(uuid,integer,text) to authenticated;
