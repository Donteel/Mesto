-- Explicit array casts in local variable initialisers (supabase db lint 42804).
-- Bodies are otherwise identical to 20261122000400_news_editor.sql; grants are preserved.

create or replace function private.news_node_text(node jsonb, allowed text[], depth integer) returns text language plpgsql immutable set search_path='' as $$
declare kind text; attrs jsonb; child jsonb; mark jsonb; result text:=''; part text; accepted text[]; separator text; seen text[]:='{}'::text[]; href text;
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

create or replace function public.admin_save_news_document(target_news_id uuid, expected_revision integer, news_title_ru text, news_document_ru jsonb, news_title_he text, news_document_he jsonb, publish_now boolean default false)
returns integer language plpgsql security definer set search_path='' as $$
declare current_revision integer; plain_ru text; plain_he text; img jsonb; asset public.news_assets%rowtype; refs uuid[]:='{}'::uuid[];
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
