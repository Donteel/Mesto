-- Additive rich news documents. Files stay in private Storage; published refs
-- authorize reads independently of the mutable draft.
alter table public.news_posts add column document_ru jsonb, add column document_he jsonb, add column is_placeholder boolean not null default false;
alter table public.published_news add column document_ru jsonb, add column document_he jsonb;
alter table public.news_posts drop constraint news_posts_content_check;
alter table public.news_posts add constraint news_posts_content_check check(is_placeholder or char_length(btrim(title||body||title_he||body_he,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'))>0);

create table public.news_assets (
 id uuid primary key,
 news_id uuid references public.news_posts(id) on delete set null,
 object_path text not null unique,
 status text not null default 'pending' check(status in ('pending','ready','deleting')),
 width integer check(width between 1 and 1600), height integer check(height between 1 and 1600),
 byte_size integer check(byte_size between 1 and 10485760),
 created_at timestamptz not null default now(),
 check(status<>'ready' or (width is not null and height is not null and byte_size is not null))
);
create index news_assets_news on public.news_assets(news_id);
create index news_assets_cleanup on public.news_assets(created_at);
create table public.news_asset_refs (
 news_id uuid not null references public.news_posts(id) on delete cascade,
 asset_id uuid not null references public.news_assets(id) on delete restrict,
 snapshot boolean not null,
 primary key(news_id,asset_id,snapshot)
);
create index news_asset_refs_asset on public.news_asset_refs(asset_id,snapshot);
alter table public.news_assets enable row level security;
alter table public.news_asset_refs enable row level security;
revoke all on public.news_assets,public.news_asset_refs from public,anon,authenticated;
grant select on public.news_assets,public.news_asset_refs to anon,authenticated;
grant all on public.news_assets,public.news_asset_refs to service_role;
create policy news_refs_read on public.news_asset_refs for select to anon,authenticated using ((select private.is_admin()) or (snapshot and exists(select 1 from public.published_news p where p.id=news_id)));
create policy news_assets_read on public.news_assets for select to anon,authenticated using (status='ready' and ((select private.is_admin()) or exists(select 1 from public.news_asset_refs r join public.published_news p on p.id=r.news_id where r.asset_id=news_assets.id and r.snapshot)));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('news-images','news-images',false,10485760,array['image/webp']);
create policy news_images_read on storage.objects for select to anon,authenticated using (bucket_id='news-images' and exists(select 1 from public.news_assets a where a.object_path=name and a.status='ready'));

create function private.news_node_text(node jsonb, allowed text[], depth integer) returns text language plpgsql immutable set search_path='' as $$
declare kind text; attrs jsonb; child jsonb; mark jsonb; result text:=''; part text; accepted text[]; separator text; seen text[]:='{}'; href text;
begin
 kind:=node->>'type';
 if depth>8 or jsonb_typeof(node)<>'object' or kind is null or not(kind=any(allowed)) or node-array['type','content','text','marks','attrs']<>'{}'::jsonb then raise exception 'Invalid document node' using errcode='23514';end if;
 if kind='text' then
  if jsonb_typeof(node->'text') is distinct from 'string' or node->>'text'='' or node ? 'content' or node ? 'attrs' then raise exception 'Invalid text' using errcode='23514';end if;
  if node ? 'marks' then
   if jsonb_typeof(node->'marks')<>'array' or jsonb_array_length(node->'marks')>3 then raise exception 'Invalid marks' using errcode='23514';end if;
   for mark in select value from jsonb_array_elements(node->'marks') loop
    if jsonb_typeof(mark)<>'object' or mark-array['type','attrs']<>'{}'::jsonb or coalesce(mark->>'type','') not in ('bold','italic','link') or (mark->>'type')=any(seen) then raise exception 'Invalid mark' using errcode='23514';end if;
    seen:=array_append(seen,mark->>'type');
    if mark->>'type'='link' then
     href:=mark->'attrs'->>'href';
     if jsonb_typeof(mark->'attrs') is distinct from 'object' or (mark->'attrs')-'href'<>'{}'::jsonb or jsonb_typeof(mark->'attrs'->'href') is distinct from 'string' or char_length(href)>2048 or href ~ '[[:space:][:cntrl:]]' or not(href ~* '^https?://[^/@:?#]+(:[0-9]+)?([/?#].*)?$' or href ~* '^mailto:[^@]+@[^@]+$') then raise exception 'Invalid link' using errcode='23514';end if;
    elsif mark ? 'attrs' then raise exception 'Invalid mark attrs' using errcode='23514';end if;
   end loop;
  end if;
  return node->>'text';
 end if;
 if node ? 'text' or node ? 'marks' then raise exception 'Invalid node fields' using errcode='23514';end if;
 attrs:=node->'attrs';
 if kind='newsImage' then
  if depth<>1 or node ? 'content' or jsonb_typeof(attrs) is distinct from 'object' or attrs-array['assetId','width','height','caption','alt']<>'{}'::jsonb or jsonb_typeof(attrs->'assetId') is distinct from 'string' or coalesce(attrs->>'assetId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' or jsonb_typeof(attrs->'width') is distinct from 'number' or jsonb_typeof(attrs->'height') is distinct from 'number' or (attrs->>'width') !~ '^[0-9]+$' or (attrs->>'height') !~ '^[0-9]+$' or (attrs->>'width')::integer not between 1 and 1600 or (attrs->>'height')::integer not between 1 and 1600 or jsonb_typeof(attrs->'caption') is distinct from 'string' or jsonb_typeof(attrs->'alt') is distinct from 'string' or char_length(attrs->>'caption')>500 or char_length(attrs->>'alt')>500 then raise exception 'Invalid image' using errcode='23514';end if;
  return '';
 end if;
 if kind='hardBreak' then
  if node ? 'attrs' or node ? 'content' then raise exception 'Invalid break' using errcode='23514';end if;
  return E'\n';
 end if;
 if kind='heading' then
  if jsonb_typeof(attrs) is distinct from 'object' or attrs-'level'<>'{}'::jsonb or jsonb_typeof(attrs->'level') is distinct from 'number' or coalesce(attrs->>'level','') not in ('2','3') then raise exception 'Invalid heading' using errcode='23514';end if;
 elsif kind='orderedList' and node ? 'attrs' then
  if jsonb_typeof(attrs) is distinct from 'object' or attrs-'start'<>'{}'::jsonb or jsonb_typeof(attrs->'start') is distinct from 'number' or coalesce(attrs->>'start','') !~ '^[0-9]+$' or (attrs->>'start')::integer not between 1 and 1000 then raise exception 'Invalid list' using errcode='23514';end if;
 elsif node ? 'attrs' then raise exception 'Invalid attrs' using errcode='23514';end if;
 if node ? 'content' and jsonb_typeof(node->'content')<>'array' then raise exception 'Invalid children' using errcode='23514';end if;
 if kind not in ('paragraph','heading') and jsonb_array_length(coalesce(node->'content','[]'))=0 then raise exception 'Empty container' using errcode='23514';end if;
 if kind='listItem' and coalesce(node->'content'->0->>'type','')<>'paragraph' then raise exception 'Invalid item' using errcode='23514';end if;
 accepted:=case when kind in ('paragraph','heading') then array['text','hardBreak'] when kind in ('bulletList','orderedList') then array['listItem'] else array['paragraph','heading','blockquote','bulletList','orderedList'] end;
 separator:=case when kind in ('paragraph','heading') then '' else E'\n\n' end;
 for child in select value from jsonb_array_elements(coalesce(node->'content','[]')) loop
  part:=private.news_node_text(child,accepted,depth+1);
  if part<>'' then result:=result||case when result<>'' then separator else '' end||part;end if;
 end loop;
 return result;
end$$;

create function private.news_document_text(document jsonb) returns text language plpgsql immutable set search_path='' as $$
declare node jsonb; body text:=''; part text; node_count integer; image_count integer;
begin
 if document is null or octet_length(document::text)>250000 or jsonb_typeof(document)<>'object' or document-array['version','type','content']<>'{}'::jsonb or document->'version' is distinct from '1'::jsonb or coalesce(document->>'type','')<>'doc' or jsonb_typeof(document->'content') is distinct from 'array' or jsonb_array_length(document->'content')=0 then raise exception 'Invalid document' using errcode='23514';end if;
 for node in select value from jsonb_array_elements(document->'content') loop
  part:=private.news_node_text(node,array['paragraph','heading','blockquote','bulletList','orderedList','newsImage'],1);
  if node->>'type'<>'newsImage' then body:=body||case when body<>'' then E'\n\n' else '' end||part;end if;
 end loop;
 with recursive nodes(value) as (select value from jsonb_array_elements(document->'content') union all select child.value from nodes n cross join lateral jsonb_array_elements(coalesce(n.value->'content','[]'::jsonb)) child)
 select count(*),count(*) filter(where value->>'type'='newsImage') into node_count,image_count from nodes;
 body:=btrim(body,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
 if node_count>500 or image_count>20 or char_length(body)>20000 then raise exception 'Document limit exceeded' using errcode='23514';end if;
 return body;
exception when data_exception then raise exception 'Invalid document' using errcode='23514';
end$$;

-- Block older editors from overwriting documents or publishing mismatched text.
alter function public.admin_save_news_bilingual(uuid,integer,text,text,text,text,boolean) set schema private;
alter function private.admin_save_news_bilingual(uuid,integer,text,text,text,text,boolean) rename to save_news_legacy;
revoke all on function private.save_news_legacy(uuid,integer,text,text,text,text,boolean) from public,anon,authenticated;
create function public.admin_save_news_bilingual(target_news_id uuid, expected_revision integer, news_title_ru text, news_body_ru text, news_title_he text, news_body_he text, publish_now boolean default false)
returns integer language plpgsql security definer set search_path='' as $$
declare rich boolean;
begin
 if not private.is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 select document_ru is not null or document_he is not null into rich from public.news_posts where id=target_news_id for update;
 if rich then raise exception 'Reload the editor' using errcode='22023';end if;
 return private.save_news_legacy(target_news_id,expected_revision,news_title_ru,news_body_ru,news_title_he,news_body_he,publish_now);
end$$;

create function public.admin_save_news_document(target_news_id uuid, expected_revision integer, news_title_ru text, news_document_ru jsonb, news_title_he text, news_document_he jsonb, publish_now boolean default false)
returns integer language plpgsql security definer set search_path='' as $$
declare current_revision integer; plain_ru text; plain_he text; img jsonb; asset public.news_assets%rowtype; refs uuid[]:='{}';
begin
 if not private.is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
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
end$$;
-- Unpublishing automatically removes publication refs. Draft refs remain intact.
create function private.news_remove_snapshot_refs() returns trigger language plpgsql security definer set search_path='' as $$begin delete from public.news_asset_refs where news_id=old.id and snapshot;return old;end$$;
create trigger news_snapshot_removed after delete on public.published_news for each row execute function private.news_remove_snapshot_refs();

create function public.admin_begin_news_upload(target_news_id uuid, expected_revision integer, asset_id uuid) returns integer language plpgsql security definer set search_path='' as $$
declare current_revision integer;
begin
 if not private.is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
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
end$$;
create function public.admin_finish_news_upload(asset_id uuid, image_width integer, image_height integer, image_bytes integer) returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 update public.news_assets set status='ready',width=image_width,height=image_height,byte_size=image_bytes where id=asset_id and status='pending' and news_id is not null and created_at>now()-interval '24 hours';
 if not found then raise exception 'Upload expired' using errcode='PT409';end if;
end$$;
create function public.claim_news_asset_cleanup() returns setof public.news_assets language plpgsql security definer set search_path='' as $$
begin
 return query with candidates as (
  select a.id from public.news_assets a where a.status='deleting' or (a.created_at<now()-interval '24 hours' and not exists(select 1 from public.news_asset_refs r where r.asset_id=a.id)) order by a.id limit 30 for update of a skip locked
 ) update public.news_assets a set status='deleting' from candidates c where a.id=c.id and not exists(select 1 from public.news_asset_refs r where r.asset_id=a.id) returning a.*;
end$$;
revoke all on function private.news_node_text(jsonb,text[],integer),private.news_document_text(jsonb),private.news_remove_snapshot_refs() from public,anon,authenticated;
revoke all on function public.admin_save_news_document(uuid,integer,text,jsonb,text,jsonb,boolean),public.admin_begin_news_upload(uuid,integer,uuid),public.admin_finish_news_upload(uuid,integer,integer,integer),public.admin_save_news_bilingual(uuid,integer,text,text,text,text,boolean),public.claim_news_asset_cleanup() from public,anon,authenticated;
grant execute on function public.admin_save_news_document(uuid,integer,text,jsonb,text,jsonb,boolean),public.admin_begin_news_upload(uuid,integer,uuid),public.admin_finish_news_upload(uuid,integer,integer,integer),public.admin_save_news_bilingual(uuid,integer,text,text,text,text,boolean) to authenticated;
grant execute on function public.claim_news_asset_cleanup() to service_role;
