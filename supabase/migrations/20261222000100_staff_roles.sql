-- Staff roles: besides the full administrator ('admin') an account can be an
-- editor or a moderator. private.is_admin() keeps meaning "full administrator",
-- so everything not listed below (analytics, account bans, categories,
-- referral links, «Команда Mesto» chat, granting roles) stays admin-only.
--
--   permission           admin  editor  moderator
--   profiles.view          x      x        x     list of users, draft pages
--   profiles.moderate      x      x        x     hide / allow a page
--   profiles.edit          x      x              edit any page, create a page
--   news.edit              x      x              write and publish news
--   news.moderate          x      x        x     unpublish / delete news
--   questions.edit         x      x              Q&A as «Команда Mesto»
--   questions.moderate     x      x        x     hide / show / delete Q&A
--   feed.moderate          x      x        x     feed reports, hide posts

alter table public.account_roles drop constraint if exists account_roles_role_check;
alter table public.account_roles
  add constraint account_roles_role_check check (role in ('admin', 'editor', 'moderator'));
alter table public.account_roles
  add column if not exists granted_by uuid references auth.users(id) on delete set null,
  add column if not exists granted_at timestamptz not null default now();

create function private.staff_role() returns text
language sql stable security definer set search_path = '' as $$
  select r.role from public.account_roles r where r.user_id = auth.uid();
$$;

create function private.staff_can(permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
      when r.role = 'admin' then true
      when r.role = 'editor' then permission in (
        'profiles.view', 'profiles.moderate', 'profiles.edit', 'news.edit', 'news.moderate',
        'questions.edit', 'questions.moderate', 'feed.moderate')
      when r.role = 'moderator' then permission in (
        'profiles.view', 'profiles.moderate', 'news.moderate', 'questions.moderate', 'feed.moderate')
      else false
    end
    from public.account_roles r where r.user_id = auth.uid()
  ), false);
$$;

revoke all on function private.staff_role(), private.staff_can(text) from public, anon, authenticated;
grant execute on function private.staff_role(), private.staff_can(text) to anon, authenticated;

-- Grant, change or take away a staff role. Only a full administrator, never
-- on their own account (so the last administrator cannot lock everyone out).
create function public.admin_set_staff_role(target_user uuid, new_role text)
returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  -- 'none' (or null) takes the role away.
  if new_role = 'none' then new_role := null; end if;
  if target_user is null or (new_role is not null and new_role not in ('admin', 'editor', 'moderator')) then
    raise exception 'Invalid role' using errcode = '22023';
  end if;
  if target_user = auth.uid() then
    raise exception 'Own role cannot be changed' using errcode = '42501';
  end if;
  if not exists(select 1 from auth.users u where u.id = target_user and u.deleted_at is null) then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  if new_role is null then
    delete from public.account_roles where user_id = target_user;
  else
    insert into public.account_roles(user_id, role, granted_by, granted_at)
      values (target_user, new_role, auth.uid(), now())
      on conflict (user_id) do update
        set role = excluded.role, granted_by = excluded.granted_by, granted_at = excluded.granted_at
        where public.account_roles.role is distinct from excluded.role;
  end if;
  return new_role;
end;
$$;

-- Roles of the accounts on one page of the users list.
create function public.admin_staff_roles(target_users uuid[])
returns table(user_id uuid, role text)
language sql stable security definer set search_path = '' as $$
  select r.user_id, r.role from public.account_roles r
  where private.staff_can('profiles.view') and cardinality(target_users) <= 100
    and r.user_id = any(target_users);
$$;

revoke all on function public.admin_set_staff_role(uuid, text), public.admin_staff_roles(uuid[]) from public, anon;
grant execute on function public.admin_set_staff_role(uuid, text), public.admin_staff_roles(uuid[]) to authenticated;

-- Everything below re-creates the existing admin functions and policies with
-- private.is_admin() swapped for the matching permission; bodies are unchanged.

-- private.can_read_product_file(object_name text): profiles.view
CREATE OR REPLACE FUNCTION private.can_read_product_file(object_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.product_assets a where a.object_path=object_name and (
  exists(select 1 from public.published_products s where s.asset_id=a.id)
  or exists(select 1 from public.profiles p where p.id=a.profile_id and p.owner_id=auth.uid())
  or private.staff_can('profiles.view')));
$function$;

-- private.can_read_profile_image(object_name text): profiles.view
CREATE OR REPLACE FUNCTION private.can_read_profile_image(object_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.profile_assets a
    where a.object_path = object_name and (
      exists (select 1 from public.published_profiles p where a.id in (p.avatar_asset_id, p.cover_asset_id))
      or exists (select 1 from public.profiles p where p.id = a.profile_id and p.owner_id = auth.uid())
      or private.staff_can('profiles.view')
    )
  );
$function$;

-- private.can_read_work_file(object_name text): profiles.view
CREATE OR REPLACE FUNCTION private.can_read_work_file(object_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists(select 1 from public.work_assets a where
    (a.object_path=object_name or (a.kind='video' and a.id::text || '-poster.webp'=object_name))
    and (exists(select 1 from public.published_works w where w.asset_id=a.id)
      or exists(select 1 from public.profiles p where p.id=a.profile_id and p.owner_id=auth.uid())
      or private.staff_can('profiles.view')));
$function$;

-- private.editor_owner(): profiles.edit
CREATE OR REPLACE FUNCTION private.editor_owner()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  requested text;
begin
  begin
    requested := nullif(current_setting('request.headers', true), '')::jsonb->>'x-mesto-edit-owner';
  exception when others then
    requested := null;
  end;
  if requested is null or requested = '' or auth.uid() is null or not private.staff_can('profiles.edit') then
    return auth.uid();
  end if;
  if requested !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'Invalid profile owner' using errcode = '22023';
  end if;
  return requested::uuid;
end $function$;

-- private.feed_sees_counts(target_profile uuid): feed.moderate
CREATE OR REPLACE FUNCTION private.feed_sees_counts(target_profile uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select auth.uid() is not null and (private.staff_can('feed.moderate')
    or exists(select 1 from public.profiles p where p.id = target_profile and p.owner_id = auth.uid()));
$function$;

-- private.owner_alert_question(): questions.edit
CREATE OR REPLACE FUNCTION private.owner_alert_question()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not new.asked_by_team and not coalesce(private.staff_can('questions.edit'), false) then
    perform private.queue_owner_alert('question_submitted', jsonb_build_object(
      'id', new.id, 'title', new.title, 'locale', new.locale, 'slug', new.slug, 'status', new.status));
  end if;
  return new;
exception when others then
  raise warning 'Owner alert unavailable';
  return new;
end;
$function$;

-- private.save_news_legacy(target_news_id uuid, expected_revision integer, news_title_ru text, news_body_ru text, news_title_he text, news_body_he text, publish_now boolean): news.edit
CREATE OR REPLACE FUNCTION private.save_news_legacy(target_news_id uuid, expected_revision integer, news_title_ru text, news_body_ru text, news_title_he text, news_body_he text, publish_now boolean DEFAULT false)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_revision integer;
begin
 if not private.staff_can('news.edit') then raise exception 'Administrator required' using errcode='42501'; end if;
 if target_news_id is null or expected_revision is null or expected_revision<0 or expected_revision>=2147483647 or publish_now is null then raise exception 'Invalid news input' using errcode='22023'; end if;
 if news_title_ru is null or news_body_ru is null or news_title_he is null or news_body_he is null then raise exception 'Invalid news content' using errcode='23514'; end if;
 news_title_ru:=btrim(news_title_ru,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');news_body_ru:=btrim(news_body_ru,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
 news_title_he:=btrim(news_title_he,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');news_body_he:=btrim(news_body_he,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
 if char_length(news_title_ru)>180 or char_length(news_title_he)>180 or char_length(news_body_ru)>20000 or char_length(news_body_he)>20000 or char_length(news_title_ru||news_body_ru||news_title_he||news_body_he)=0 then raise exception 'Invalid news content' using errcode='23514'; end if;
 if publish_now and (news_title_ru='' or news_body_ru='' or news_title_he='' or news_body_he='') then raise exception 'Both language versions are required' using errcode='23514'; end if;
 if expected_revision=0 then
  insert into public.news_posts(id,title,body,title_he,body_he) values(target_news_id,news_title_ru,news_body_ru,news_title_he,news_body_he) on conflict(id) do nothing returning revision into current_revision;
  if not found then raise exception 'News has changed' using errcode='PT409'; end if;
 else
  select revision into current_revision from public.news_posts where id=target_news_id for update;
  if not found then raise exception 'News not found' using errcode='P0002'; end if;
  if current_revision<>expected_revision then raise exception 'News has changed' using errcode='PT409'; end if;
  update public.news_posts set title=news_title_ru,body=news_body_ru,title_he=news_title_he,body_he=news_body_he,revision=revision+1,updated_at=now() where id=target_news_id returning revision into current_revision;
 end if;
 if publish_now then
  insert into public.published_news(id,title,body,title_he,body_he) select id,title,body,title_he,body_he from public.news_posts where id=target_news_id
  on conflict(id) do update set title=excluded.title,body=excluded.body,title_he=excluded.title_he,body_he=excluded.body_he,updated_at=now();
 end if;
 return current_revision;
end;
$function$;

-- public.admin_allow_publication(target_profile_id uuid): profiles.moderate
CREATE OR REPLACE FUNCTION public.admin_allow_publication(target_profile_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.staff_can('profiles.moderate') then raise exception 'Administrator required' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = target_profile_id for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  update public.profile_publications set moderation_blocked = false, moderated_at = now()
    where profile_id = target_profile_id;
end;
$function$;

-- public.admin_banned_users(target_users uuid[]): profiles.view
CREATE OR REPLACE FUNCTION public.admin_banned_users(target_users uuid[])
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select u.id from auth.users u
  where private.staff_can('profiles.view') and cardinality(target_users) <= 100
    and u.id = any(target_users) and u.banned_until > now();
$function$;

-- public.admin_begin_news_upload(target_news_id uuid, expected_revision integer, asset_id uuid): news.edit
CREATE OR REPLACE FUNCTION public.admin_begin_news_upload(target_news_id uuid, expected_revision integer, asset_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_revision integer;
begin
 if not private.staff_can('news.edit') then raise exception 'Administrator required' using errcode='42501';end if;
 if target_news_id is null or asset_id is null or expected_revision is null or expected_revision<0 or expected_revision>=2147483647 then raise exception 'Invalid input' using errcode='22023';end if;
 if expected_revision=0 then
  insert into public.news_posts(id,title,body,is_placeholder) values(target_news_id,'','',true) on conflict(id) do nothing returning revision into current_revision;
  if not found then raise exception 'News changed' using errcode='PT409';end if;
 else
  select revision into current_revision from public.news_posts where id=target_news_id for update;
  if not found then raise exception 'News missing' using errcode='P0002';end if;
  if current_revision<>expected_revision then raise exception 'News changed' using errcode='PT409';end if;
 end if;
 if (select count(*) from public.news_assets where news_id=target_news_id)>=60 then raise exception 'Image storage quota reached' using errcode='PT429';end if;
 insert into public.news_assets(id,news_id,object_path) values(asset_id,target_news_id,target_news_id::text||'/'||asset_id::text||'.webp');
 return current_revision;
end$function$;

-- public.admin_create_profile(target_owner uuid): profiles.edit
CREATE OR REPLACE FUNCTION public.admin_create_profile(target_owner uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  existing uuid;
  created uuid;
  name text;
begin
  if auth.uid() is null or not private.staff_can('profiles.edit') then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  if target_owner is null or not exists (
    select 1 from auth.users where id = target_owner and deleted_at is null
  ) then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('admin_create_profile:' || target_owner::text, 0));
  select id into existing from public.profiles where owner_id = target_owner;
  if found then return existing; end if;
  select left(btrim(display_name), 100) into name from public.account_identities where user_id = target_owner;
  insert into public.profiles (owner_id, slug, display_name, onboarding_step, created_by_admin)
  values (
    target_owner,
    'profile-' || left(replace(gen_random_uuid()::text, '-', ''), 16),
    coalesce(name, ''),
    6,
    true
  )
  returning id into created;
  return created;
end $function$;

-- public.admin_dismiss_feed_reports(target_post uuid): feed.moderate
CREATE OR REPLACE FUNCTION public.admin_dismiss_feed_reports(target_post uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.staff_can('feed.moderate') then raise exception 'Administrator required' using errcode = '42501'; end if;
  update public.feed_post_reports set resolved_at = now() where post_id = target_post and resolved_at is null;
end $function$;

-- public.admin_feed_posts(filter text, page_number integer): feed.moderate
CREATE OR REPLACE FUNCTION public.admin_feed_posts(filter text DEFAULT 'all'::text, page_number integer DEFAULT 1)
 RETURNS TABLE(id uuid, short_id text, kind text, lang text, body text, status text, hidden_reason text, report_count integer, open_reports bigint, last_reason text, like_count integer, published_at timestamp with time zone, profile_slug text, display_name text, owner_id uuid, media jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.staff_can('feed.moderate') then raise exception 'Administrator required' using errcode = '42501'; end if;
  if filter is null or filter not in ('all','reported','hidden','deleted')
    or page_number is null or page_number not between 1 and 1000 then
    raise exception 'Invalid request' using errcode = '22023';
  end if;
  return query select f.id, f.short_id, f.kind, f.lang, f.body, f.status, f.hidden_reason,
    f.report_count,
    (select count(*) from public.feed_post_reports r where r.post_id = f.id and r.resolved_at is null),
    (select r.reason from public.feed_post_reports r where r.post_id = f.id order by r.id desc limit 1),
    f.like_count, f.published_at, p.slug, p.display_name, p.owner_id, private.feed_media_json(f.id)
  from public.feed_posts f join public.profiles p on p.id = f.profile_id
  where case filter
      when 'all' then f.status <> 'deleted'
      when 'reported' then f.status <> 'deleted' and exists(select 1 from public.feed_post_reports r
        where r.post_id = f.id and r.resolved_at is null)
      when 'hidden' then f.status = 'hidden'
      else f.status = 'deleted' end
  order by f.published_at desc, f.id desc
  limit 51 offset ((page_number - 1) * 50);
end $function$;

-- public.admin_finish_news_upload(asset_id uuid, image_width integer, image_height integer, image_bytes integer): news.edit
CREATE OR REPLACE FUNCTION public.admin_finish_news_upload(asset_id uuid, image_width integer, image_height integer, image_bytes integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not private.staff_can('news.edit') then raise exception 'Administrator required' using errcode='42501';end if;
 update public.news_assets set status='ready',width=image_width,height=image_height,byte_size=image_bytes where id=asset_id and status='pending' and news_id is not null and created_at>now()-interval '24 hours';
 if not found then raise exception 'Upload expired' using errcode='PT409';end if;
end$function$;

-- public.admin_hide_feed_post(target_post uuid, reason text): feed.moderate
CREATE OR REPLACE FUNCTION public.admin_hide_feed_post(target_post uuid, reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare f public.feed_posts; owner_locale text; clean text := btrim(coalesce(reason, ''));
begin
  if not private.staff_can('feed.moderate') then raise exception 'Administrator required' using errcode = '42501'; end if;
  if char_length(clean) not between 3 and 300 then raise exception 'Invalid reason' using errcode = '22023'; end if;
  select * into f from public.feed_posts where id = target_post and status <> 'deleted' for update;
  if not found then raise exception 'Post not found' using errcode = 'P0002'; end if;
  update public.feed_posts set status = 'hidden', hidden_reason = clean, hidden_by = auth.uid(), hidden_at = now()
    where id = f.id;
  update public.feed_post_reports set resolved_at = now() where post_id = f.id and resolved_at is null;
  select case when u.raw_user_meta_data->>'locale' = 'he' then 'he' else 'ru' end into owner_locale
    from public.profiles p join auth.users u on u.id = p.owner_id where p.id = f.profile_id;
  perform private.team_post(f.profile_id,
    case when owner_locale = 'he'
      then format('הפוסט שלך בפיד הוסתר על ידי המנהלים. הסיבה: %s. אפשר לענות כאן אם יש שאלות.', clean)
      else format('Ваш пост в ленте скрыт администрацией. Причина: %s. Если есть вопросы, ответьте здесь.', clean)
    end,
    jsonb_build_object('kind', 'post_hidden', 'code', f.short_id));
end $function$;

-- public.admin_manage_news(target_news_id uuid, expected_revision integer, operation text): news.moderate
CREATE OR REPLACE FUNCTION public.admin_manage_news(target_news_id uuid, expected_revision integer, operation text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_revision integer;
begin
  if not private.staff_can('news.moderate') then raise exception 'Administrator required' using errcode='42501'; end if;
  if operation is null or operation not in ('unpublish','delete') or expected_revision is null or expected_revision < 1 then
    raise exception 'Invalid operation' using errcode='22023';
  end if;
  select revision into current_revision from public.news_posts where id=target_news_id for update;
  if not found then raise exception 'News not found' using errcode='P0002'; end if;
  if current_revision <> expected_revision then raise exception 'News has changed' using errcode='PT409'; end if;
  if operation='delete' then
    delete from public.news_posts where id=target_news_id;
  else
    delete from public.published_news where id=target_news_id;
    update public.news_posts set revision=revision+1,updated_at=now() where id=target_news_id;
  end if;
end;
$function$;

-- public.admin_restore_feed_post(target_post uuid): feed.moderate
CREATE OR REPLACE FUNCTION public.admin_restore_feed_post(target_post uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.staff_can('feed.moderate') then raise exception 'Administrator required' using errcode = '42501'; end if;
  update public.feed_posts set status = 'published', hidden_reason = null, hidden_by = null, hidden_at = null
    where id = target_post and status = 'hidden';
  if not found then raise exception 'Post not found' using errcode = 'P0002'; end if;
  update public.feed_post_reports set resolved_at = now() where post_id = target_post and resolved_at is null;
end $function$;

-- public.admin_save_news_bilingual(target_news_id uuid, expected_revision integer, news_title_ru text, news_body_ru text, news_title_he text, news_body_he text, publish_now boolean): news.edit
CREATE OR REPLACE FUNCTION public.admin_save_news_bilingual(target_news_id uuid, expected_revision integer, news_title_ru text, news_body_ru text, news_title_he text, news_body_he text, publish_now boolean DEFAULT false)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare rich boolean;
begin
 if not private.staff_can('news.edit') then raise exception 'Administrator required' using errcode='42501';end if;
 select document_ru is not null or document_he is not null into rich from public.news_posts where id=target_news_id for update;
 if rich then raise exception 'Reload the editor' using errcode='22023';end if;
 return private.save_news_legacy(target_news_id,expected_revision,news_title_ru,news_body_ru,news_title_he,news_body_he,publish_now);
end$function$;

-- public.admin_save_news_document(target_news_id uuid, expected_revision integer, news_title_ru text, news_document_ru jsonb, news_title_he text, news_document_he jsonb, publish_now boolean): news.edit
CREATE OR REPLACE FUNCTION public.admin_save_news_document(target_news_id uuid, expected_revision integer, news_title_ru text, news_document_ru jsonb, news_title_he text, news_document_he jsonb, publish_now boolean DEFAULT false)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_revision integer; plain_ru text; plain_he text; img jsonb; asset public.news_assets%rowtype; refs uuid[]:='{}'::uuid[];
begin
 if not private.staff_can('news.edit') then raise exception 'Administrator required' using errcode='42501';end if;
 if target_news_id is null or expected_revision is null or expected_revision<0 or expected_revision>=2147483647 or publish_now is null then raise exception 'Invalid input' using errcode='22023';end if;
 plain_ru:=private.news_document_text(news_document_ru);plain_he:=private.news_document_text(news_document_he);
 news_title_ru:=btrim(news_title_ru,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
 news_title_he:=btrim(news_title_he,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
 if news_title_ru is null or news_title_he is null or char_length(news_title_ru)>180 or char_length(news_title_he)>180 or char_length(news_title_ru||news_title_he||plain_ru||plain_he)=0 then raise exception 'Invalid content' using errcode='23514';end if;
 if publish_now and (news_title_ru='' or news_title_he='' or plain_ru='' or plain_he='') then raise exception 'Both versions required' using errcode='23514';end if;
 if expected_revision=0 then
  insert into public.news_posts(id,title,body,title_he,body_he,document_ru,document_he) values(target_news_id,news_title_ru,plain_ru,news_title_he,plain_he,news_document_ru,news_document_he) on conflict(id) do nothing returning revision into current_revision;
  if not found then raise exception 'News has changed' using errcode='PT409';end if;
 else
  select revision into current_revision from public.news_posts where id=target_news_id for update;
  if not found then raise exception 'News missing' using errcode='P0002';end if;
  if current_revision<>expected_revision then raise exception 'News has changed' using errcode='PT409';end if;
  update public.news_posts set title=news_title_ru,body=plain_ru,title_he=news_title_he,body_he=plain_he,document_ru=news_document_ru,document_he=news_document_he,is_placeholder=false,revision=revision+1,updated_at=now() where id=target_news_id returning revision into current_revision;
 end if;
 -- A stable lock order prevents cleanup/attachment races and competing editors.
 for asset in select a.* from public.news_assets a where a.id in (select (n.value->'attrs'->>'assetId')::uuid from jsonb_array_elements((news_document_ru->'content')||(news_document_he->'content')) n where n.value->>'type'='newsImage') order by a.id for share loop
  if asset.news_id is distinct from target_news_id or asset.status<>'ready' then raise exception 'Invalid image ownership/state' using errcode='23514';end if;
  refs:=array_append(refs,asset.id);
 end loop;
 for img in select value from jsonb_array_elements((news_document_ru->'content')||(news_document_he->'content')) where value->>'type'='newsImage' loop
  if not((img->'attrs'->>'assetId')::uuid=any(refs)) or not exists(select 1 from public.news_assets a where a.id=(img->'attrs'->>'assetId')::uuid and a.width=(img->'attrs'->>'width')::integer and a.height=(img->'attrs'->>'height')::integer) then raise exception 'Invalid image reference' using errcode='23514';end if;
 end loop;
 delete from public.news_asset_refs where news_id=target_news_id and not snapshot;
 insert into public.news_asset_refs select target_news_id,unnest(refs),false;
 if publish_now then
  insert into public.published_news(id,title,body,title_he,body_he,document_ru,document_he) select id,title,body,title_he,body_he,document_ru,document_he from public.news_posts where id=target_news_id
  on conflict(id) do update set title=excluded.title,body=excluded.body,title_he=excluded.title_he,body_he=excluded.body_he,document_ru=excluded.document_ru,document_he=excluded.document_he,updated_at=now();
  delete from public.news_asset_refs where news_id=target_news_id and snapshot;
  insert into public.news_asset_refs select target_news_id,unnest(refs),true;
 end if;
 return current_revision;
end$function$;

-- public.admin_search_accounts(search_text text, list_status text): profiles.view
CREATE OR REPLACE FUNCTION public.admin_search_accounts(search_text text DEFAULT ''::text, list_status text DEFAULT 'without_profile'::text)
 RETURNS TABLE(user_id uuid, email text, display_name text, registered_at timestamp with time zone, profile_id uuid, profile_slug text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select u.id, u.email::text, coalesce(i.display_name, ''), u.created_at, p.id, p.slug
  from auth.users u
  left join public.profiles p on p.owner_id = u.id
  left join public.account_identities i on i.user_id = u.id
  where private.staff_can('profiles.view')
    and length(search_text) <= 120
    and list_status in ('without_profile', 'all')
    and (list_status = 'all' or p.id is null)
    and u.deleted_at is null
    and (search_text = '' or (coalesce(u.email, '') || ' ' || coalesce(i.display_name, '')) ilike
      ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  order by u.created_at desc, u.id;
$function$;

-- public.admin_search_profiles(search_text text, list_status text): profiles.view
CREATE OR REPLACE FUNCTION public.admin_search_profiles(search_text text DEFAULT ''::text, list_status text DEFAULT 'published'::text)
 RETURNS TABLE(profile_id uuid, slug text, display_name text, blocked boolean, published boolean)
 LANGUAGE sql
 STABLE
AS $function$
  select p.id, p.slug, coalesce(s.display_name, p.display_name), m.moderation_blocked, m.published_slug is not null
  from public.profiles p
  join public.profile_publications m on m.profile_id = p.id
  left join public.published_profiles s on s.slug = m.published_slug
  where private.staff_can('profiles.view')
    and length(search_text) <= 120
    and (list_status = 'all'
      or (list_status = 'published' and m.published_slug is not null)
      or (list_status = 'blocked' and m.moderation_blocked))
    and (search_text = '' or (p.slug || ' ' || coalesce(s.display_name, p.display_name)) ilike
      ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  order by p.slug;
$function$;

-- public.admin_search_users(search_text text, list_status text, page_limit integer, page_offset integer): profiles.view
CREATE OR REPLACE FUNCTION public.admin_search_users(search_text text DEFAULT ''::text, list_status text DEFAULT 'all'::text, page_limit integer DEFAULT 20, page_offset integer DEFAULT 0)
 RETURNS TABLE(user_id uuid, email text, account_name text, registered_at timestamp with time zone, last_sign_in_at timestamp with time zone, profile_id uuid, slug text, profile_name text, status text, profile_updated_at timestamp with time zone, total_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with matches as (
    select
      u.id as user_id,
      u.email::text as email,
      coalesce(i.display_name, '') as account_name,
      u.created_at as registered_at,
      u.last_sign_in_at,
      p.id as profile_id,
      p.slug,
      coalesce(s.display_name, p.display_name) as profile_name,
      private.admin_user_status(p.id is not null, m.published_slug is not null, coalesce(m.moderation_blocked, false)) as status,
      p.updated_at as profile_updated_at
    from auth.users u
    left join public.profiles p on p.owner_id = u.id
    left join public.profile_publications m on m.profile_id = p.id
    left join public.published_profiles s on s.slug = m.published_slug
    left join public.account_identities i on i.user_id = u.id
    where private.staff_can('profiles.view')
      and length(search_text) <= 120
      and page_limit between 1 and 100
      and page_offset between 0 and 200000
      and (u.deleted_at is null or p.id is not null)
      and (search_text = '' or (
        coalesce(u.email, '') || ' ' || coalesce(i.display_name, '') || ' ' ||
        coalesce(p.slug, '') || ' ' || coalesce(s.display_name, p.display_name, '')
      ) ilike ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  )
  select matches.*, count(*) over () as total_count
  from matches
  where list_status = 'all' or matches.status = list_status
    or (list_status = 'staff' and exists(select 1 from public.account_roles r where r.user_id = matches.user_id))
  order by matches.registered_at desc, matches.user_id
  limit page_limit offset page_offset;
$function$;

-- public.admin_unpublish_profile(target_profile_id uuid): profiles.moderate
CREATE OR REPLACE FUNCTION public.admin_unpublish_profile(target_profile_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.profiles;
begin
  if not private.staff_can('profiles.moderate') then raise exception 'Administrator required' using errcode = '42501'; end if;
  select * into p from public.profiles where id = target_profile_id for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  update public.profile_publications set published_slug = null, published_revision = null,
    moderation_blocked = true, moderated_at = now() where profile_id = p.id;
  delete from public.published_profiles where slug = p.slug;
end;
$function$;

-- public.admin_user_counts(search_text text): profiles.view
CREATE OR REPLACE FUNCTION public.admin_user_counts(search_text text DEFAULT ''::text)
 RETURNS TABLE(status text, total bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with visible as (
  select
    u.id as user_id,
    private.admin_user_status(p.id is not null, m.published_slug is not null, coalesce(m.moderation_blocked, false))
      as status
  from auth.users u
  left join public.profiles p on p.owner_id = u.id
  left join public.profile_publications m on m.profile_id = p.id
  left join public.published_profiles s on s.slug = m.published_slug
  left join public.account_identities i on i.user_id = u.id
  where private.staff_can('profiles.view')
    and length(search_text) <= 120
    and (u.deleted_at is null or p.id is not null)
    and (search_text = '' or (
      coalesce(u.email, '') || ' ' || coalesce(i.display_name, '') || ' ' ||
      coalesce(p.slug, '') || ' ' || coalesce(s.display_name, p.display_name, '')
    ) ilike ('%' || replace(replace(replace(search_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  )
  select v.status, count(*) from visible v group by 1
  union all
  select 'staff', count(*) from visible v join public.account_roles r on r.user_id = v.user_id
  having private.staff_can('profiles.view');
$function$;

-- public.create_feed_post(post_kind text, post_lang text, post_body text, media_ids uuid[], until_date date, price_agorot integer, request_nonce uuid): profiles.edit
CREATE OR REPLACE FUNCTION public.create_feed_post(post_kind text, post_lang text, post_body text, media_ids uuid[], until_date date, price_agorot integer, request_nonce uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET lock_timeout TO '2s'
AS $function$
declare
  target uuid := private.feed_writer_profile();
  acting_admin boolean := private.staff_can('profiles.edit');
  clean_body text := btrim(coalesce(post_body, ''), E' \t\n\r');
  existing text;
  media_count integer := coalesce(cardinality(media_ids), 0);
  code text;
  new_id uuid;
  category text;
  page_name text;
  page_slug text;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if target is null then raise exception 'Visible page required' using errcode = '42501'; end if;
  if request_nonce is null then raise exception 'Invalid post' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('feed:' || target::text, 0));
  select f.short_id into existing from public.feed_posts f where f.profile_id = target and f.nonce = request_nonce;
  if existing is not null then return existing; end if;

  -- 'work' is still accepted from older pages and stored as a plain post.
  if post_kind = 'work' then post_kind := 'news'; end if;
  if post_kind is null or post_kind not in ('offer','news')
    or post_lang is null or post_lang not in ('ru','he')
    or char_length(clean_body) > 2000
    or (media_count = 0 and char_length(clean_body) < 3)
    or media_count > 10
    or (media_ids is not null and array_ndims(media_ids) > 1)
    or (media_count > 0 and (select count(distinct x) from unnest(media_ids) x where x is not null) <> media_count)
    or ((post_kind = 'offer') <> (until_date is not null))
    or (post_kind <> 'offer' and price_agorot is not null)
    or (price_agorot is not null and price_agorot not between 0 and 99999999)
    or (until_date is not null and until_date not between private.feed_israel_today() and private.feed_israel_today() + 60)
  then
    raise exception 'Invalid post' using errcode = '22023';
  end if;
  if not acting_admin and private.qa_has_link(clean_body) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  if not acting_admin and (
    (select count(*) from public.feed_posts where profile_id = target and published_at > now() - interval '1 day') >= 3
    or (select count(*) from public.feed_posts where profile_id = target and published_at > now() - interval '7 days') >= 10) then
    raise exception 'Too many posts' using errcode = '54000';
  end if;
  if char_length(clean_body) > 0 and exists(select 1 from public.feed_posts
      where profile_id = target and status <> 'deleted' and published_at > now() - interval '30 days'
        and lower(body) = lower(clean_body)) then
    raise exception 'Duplicate post' using errcode = '23505';
  end if;
  if media_count > 0 and (select count(*) from public.feed_post_media m
      where m.id = any(media_ids) and m.profile_id = target and m.post_id is null and m.kind = 'image') <> media_count then
    raise exception 'Unknown photos' using errcode = '22023';
  end if;

  select p.category_code, left(coalesce(nullif(btrim(p.display_name), ''), p.slug), 80), p.slug
    into category, page_name, page_slug from public.profiles p where p.id = target;
  loop
    code := substr(md5(gen_random_uuid()::text), 1, 8);
    exit when not exists(select 1 from public.feed_posts where short_id = code);
  end loop;
  insert into public.feed_posts(short_id, profile_id, author_id, kind, lang, body, category_code,
      offer_until, offer_price_agorot, nonce)
    values (code, target, auth.uid(), post_kind, post_lang, clean_body, category,
      until_date, price_agorot, request_nonce)
    returning id into new_id;
  if media_count > 0 then
    update public.feed_post_media m set post_id = new_id, position = x.ord - 1
      from unnest(media_ids) with ordinality as x(id, ord) where m.id = x.id;
  end if;
  if not acting_admin then
    perform private.queue_owner_alert('post_published', jsonb_build_object(
      'name', page_name, 'slug', page_slug, 'code', code, 'kind', post_kind, 'lang', post_lang,
      'body', left(clean_body, 300), 'photos', media_count));
  end if;
  return code;
end $function$;

-- public.delete_feed_post(target_post uuid): feed.moderate
CREATE OR REPLACE FUNCTION public.delete_feed_post(target_post uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare f public.feed_posts;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into f from public.feed_posts where id = target_post for update;
  if not found or (not private.staff_can('feed.moderate')
      and not exists(select 1 from public.profiles p where p.id = f.profile_id and p.owner_id = private.editor_owner())) then
    raise exception 'Post not found' using errcode = 'P0002';
  end if;
  if f.status = 'deleted' then return; end if;
  update public.feed_posts set status = 'deleted', deleted_at = now() where id = f.id;
  update public.feed_post_media set post_id = null where post_id = f.id;
  delete from public.feed_post_likes where post_id = f.id;
end $function$;

-- public.feed_media_access(target_media uuid): feed.moderate
CREATE OR REPLACE FUNCTION public.feed_media_access(target_media uuid)
 RETURNS TABLE(object_path text, kind text, public_file boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.object_path, m.kind,
    coalesce(f.status = 'published' and private.feed_profile_visible(f.profile_id), false)
  from public.feed_post_media m left join public.feed_posts f on f.id = m.post_id
  where m.id = target_media and (
    (f.status = 'published' and private.feed_profile_visible(f.profile_id))
    or (auth.uid() is not null and (private.staff_can('feed.moderate')
      or exists(select 1 from public.profiles p where p.id = m.profile_id and p.owner_id = auth.uid()))));
$function$;

-- public.qa_answer_user_names(answer_ids uuid[]): questions.moderate
CREATE OR REPLACE FUNCTION public.qa_answer_user_names(answer_ids uuid[])
 RETURNS TABLE(id uuid, user_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select a.id, nullif(btrim(ai.display_name), '')
  from public.qa_answers a
  left join public.account_identities ai on ai.user_id = a.author_id
  where a.id = any(answer_ids) and a.author_kind = 'user' and private.staff_can('questions.moderate');
$function$;

-- public.submit_answer(target_question uuid, answer_body text): questions.edit
CREATE OR REPLACE FUNCTION public.submit_answer(target_question uuid, answer_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET lock_timeout TO '1s'
AS $function$
declare
  master uuid;
  blocked boolean;
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
begin
  if auth.uid() is null or coalesce((claims->>'is_anonymous')::boolean, false) then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if answer_body is null or char_length(btrim(answer_body)) not between 20 and 5000 then
    raise exception 'Invalid answer' using errcode = '22023';
  end if;
  if not exists(select 1 from public.qa_questions where id = target_question and status = 'published') then
    raise exception 'Question not found' using errcode = 'P0002';
  end if;
  if private.staff_can('questions.edit') then
    -- qa_team_author records the administrator as author_id.
    insert into public.qa_answers(question_id, author_kind, body, status)
      values (target_question, 'team', btrim(answer_body), 'published');
    return;
  end if;
  select p.id, coalesce(v.moderation_blocked, false) into master, blocked
    from public.profiles p
    left join public.profile_publications v on v.profile_id = p.id
    where p.owner_id = auth.uid();
  -- A page hidden by moderation must not keep answering under another name.
  if blocked then raise exception 'Page blocked' using errcode = '42501'; end if;
  if master is not null and not exists(select 1 from public.profile_publications v
      where v.profile_id = master and v.published_slug is not null) then
    master := null;
  end if;
  if private.qa_has_link(answer_body) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  if exists(select 1 from public.qa_answers a where a.question_id = target_question
      and a.status <> 'rejected'
      and (a.author_id = auth.uid() or (master is not null and a.profile_id = master))) then
    raise exception 'Already answered' using errcode = '23505';
  end if;
  if (select count(*) from public.qa_answers where author_id = auth.uid() and created_at > now() - interval '1 hour') >= 10
    or (select count(*) from public.qa_answers where author_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many answers' using errcode = '54000';
  end if;
  insert into public.qa_answers(question_id, author_kind, profile_id, author_id, body, status)
    values (target_question, case when master is null then 'user' else 'master' end,
      master, auth.uid(), btrim(answer_body), 'published');
end;
$function$;

-- public.submit_question(question_locale text, question_title text, question_body text, question_section text, proposed_slug text): questions.edit
CREATE OR REPLACE FUNCTION public.submit_question(question_locale text, question_title text, question_body text, question_section text, proposed_slug text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET lock_timeout TO '1s'
AS $function$
declare
  final_slug text := proposed_slug;
  clean_title text := btrim(question_title);
  clean_body text := btrim(coalesce(question_body, ''));
  team boolean := auth.uid() is not null and private.staff_can('questions.edit');
  existing text;
begin
  if question_locale is null or question_locale not in ('ru','he')
    or question_section is null or question_section not in ('beauty','home','health','kids','events','pets','pros','other')
    or clean_title is null or char_length(clean_title) not between 10 and 200
    or question_body is null or char_length(question_body) > 3000
    or final_slug is null or final_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(final_slug) not between 3 and 100 then
    raise exception 'Invalid question' using errcode = '22023';
  end if;
  if not team and (private.qa_has_link(clean_title) or private.qa_has_link(clean_body)) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  -- The same question sent again within a day opens the one already there.
  select q.slug into existing from public.qa_questions q
    where q.status <> 'rejected' and q.created_at > now() - interval '1 day'
      and lower(btrim(q.title)) = lower(clean_title)
    order by q.created_at desc limit 1;
  if existing is not null then return existing; end if;
  if not team and (
    -- Guests are not told apart, so they share one site-wide limit.
    (auth.uid() is null and (select count(*) from public.qa_questions
      where author_id is null and not asked_by_team and created_at > now() - interval '1 hour') >= 20)
    or (auth.uid() is not null and (
      (select count(*) from public.qa_questions
        where author_id = auth.uid() and created_at > now() - interval '1 hour') >= 5
      or (select count(*) from public.qa_questions
        where author_id = auth.uid() and created_at > now() - interval '1 day') >= 15))) then
    raise exception 'Too many questions' using errcode = '54000';
  end if;
  if exists(select 1 from public.qa_questions where slug = final_slug) then
    final_slug := final_slug || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  end if;
  insert into public.qa_questions(slug, locale, section, title, body, status, author_id, asked_by_team)
    values (final_slug, question_locale, question_section, clean_title, clean_body, 'published', auth.uid(), team);
  return final_slug;
end;
$function$;

-- public.update_feed_post(target_post uuid, post_body text, until_date date, price_agorot integer): profiles.edit
CREATE OR REPLACE FUNCTION public.update_feed_post(target_post uuid, post_body text, until_date date, price_agorot integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  f public.feed_posts;
  photos integer;
  new_kind text;
  clean_body text := btrim(coalesce(post_body, ''), E' \t\n\r');
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into f from public.feed_posts where id = target_post and status <> 'deleted' for update;
  if not found or not exists(select 1 from public.profiles p where p.id = f.profile_id and p.owner_id = private.editor_owner()) then
    raise exception 'Post not found' using errcode = 'P0002';
  end if;
  select count(*) into photos from public.feed_post_media where post_id = f.id;
  -- Marking a post as an offer (or taking the mark off) changes its kind.
  new_kind := case when until_date is not null then 'offer'
    when f.kind = 'offer' then 'news' else f.kind end;
  if char_length(clean_body) > 2000 or (photos = 0 and char_length(clean_body) < 3)
    or (new_kind <> 'offer' and price_agorot is not null)
    or (price_agorot is not null and price_agorot not between 0 and 99999999)
    or (until_date is not null and until_date is distinct from f.offer_until
        and until_date not between private.feed_israel_today() and private.feed_israel_today() + 60) then
    raise exception 'Invalid post' using errcode = '22023';
  end if;
  if not private.staff_can('profiles.edit') and private.qa_has_link(clean_body) then
    raise exception 'Links are not allowed' using errcode = '22P02';
  end if;
  if clean_body = f.body and until_date is not distinct from f.offer_until
    and price_agorot is not distinct from f.offer_price_agorot then return; end if;
  update public.feed_posts set kind = new_kind, body = clean_body, offer_until = until_date,
    offer_price_agorot = price_agorot, edited_at = now() where id = f.id;
end $function$;

-- profiles.view
alter policy readable_categories on public.categories
  using ((active OR ( SELECT private.staff_can('profiles.view'::text)) OR private.category_in_use(code)));

-- profiles.view
alter policy readable_cities on public.cities
  using ((active OR ( SELECT private.staff_can('profiles.view'::text))));

-- news.moderate
alter policy news_refs_read on public.news_asset_refs
  using ((( SELECT private.staff_can('news.moderate'::text)) OR (snapshot AND (EXISTS ( SELECT 1
   FROM published_news p
  WHERE (p.id = news_asset_refs.news_id))))));

-- news.moderate
alter policy news_assets_read on public.news_assets
  using (((status = 'ready'::text) AND (( SELECT private.staff_can('news.moderate'::text)) OR (EXISTS ( SELECT 1
   FROM (news_asset_refs r
     JOIN published_news p ON ((p.id = r.news_id)))
  WHERE ((r.asset_id = news_assets.id) AND r.snapshot))))));

-- news.moderate
alter policy news_admin_read on public.news_posts
  using (( SELECT private.staff_can('news.moderate'::text)));

-- profiles.view
alter policy own_product_assets on public.product_assets
  using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = product_assets.profile_id) AND ((p.owner_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.staff_can('profiles.view'::text)))))));

-- profiles.view
alter policy own_asset_read on public.profile_assets
  using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = profile_assets.profile_id) AND ((p.owner_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.staff_can('profiles.view'::text)))))));

-- profiles.view
alter policy own_products on public.profile_products
  using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = profile_products.profile_id) AND ((p.owner_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.staff_can('profiles.view'::text)))))));

-- profiles.view
alter policy own_publication_read on public.profile_publications
  using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = profile_publications.profile_id) AND ((p.owner_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.staff_can('profiles.view'::text)))))));

-- profiles.view
alter policy own_work_draft on public.profile_works
  using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = profile_works.profile_id) AND ((p.owner_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.staff_can('profiles.view'::text)))))));

-- profiles.view
alter policy own_profile_read on public.profiles
  using (((owner_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.staff_can('profiles.view'::text))));

-- questions.moderate
alter policy qa_answers_admin_delete on public.qa_answers
  using (( SELECT private.staff_can('questions.moderate'::text)));

-- questions.edit
alter policy qa_answers_admin_insert on public.qa_answers
  with check ((( SELECT private.staff_can('questions.edit'::text)) AND (author_kind = 'team'::text)));

-- questions.moderate
alter policy qa_answers_admin_update on public.qa_answers
  using (( SELECT private.staff_can('questions.moderate'::text)))
  with check (( SELECT private.staff_can('questions.moderate'::text)));

-- questions.moderate
alter policy qa_answers_read on public.qa_answers
  using (((author_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.staff_can('questions.moderate'::text))));

-- questions.moderate
alter policy qa_questions_admin_delete on public.qa_questions
  using (( SELECT private.staff_can('questions.moderate'::text)));

-- questions.edit
alter policy qa_questions_admin_insert on public.qa_questions
  with check (( SELECT private.staff_can('questions.edit'::text)));

-- questions.moderate
alter policy qa_questions_admin_update on public.qa_questions
  using (( SELECT private.staff_can('questions.moderate'::text)))
  with check (( SELECT private.staff_can('questions.moderate'::text)));

-- questions.moderate
alter policy qa_questions_member_read on public.qa_questions
  using (((status = 'published'::text) OR ( SELECT private.staff_can('questions.moderate'::text))));

-- profiles.view
alter policy own_work_assets on public.work_assets
  using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = work_assets.profile_id) AND ((p.owner_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.staff_can('profiles.view'::text)))))));

