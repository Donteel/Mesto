-- Daily posts of «Команда Mesto» are published by a GitHub workflow through
-- /api/internal/news, not by a signed-in editor. The route uploads the pictures
-- first; this function then stores the article, its pictures and the public
-- snapshot in one transaction. Only the server key may call it.
-- Returns false when the article already exists, so a repeated call is safe and
-- never overwrites edits made in the admin panel.
create function public.publish_team_news(target_news_id uuid, news_title_ru text, news_document_ru jsonb, news_title_he text, news_document_he jsonb, images jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare plain_ru text; plain_he text; used uuid[]; given uuid[];
begin
 if target_news_id is null or jsonb_typeof(images) is distinct from 'array' then raise exception 'Invalid input' using errcode='22023';end if;
 -- One publication at a time, so the daily limit cannot be raced.
 perform pg_advisory_xact_lock(hashtextextended('publish_team_news',0));
 if exists(select 1 from public.news_posts where id=target_news_id) then return false;end if;
 if (select count(*) from public.published_news where published_at>now()-interval '24 hours')>=3 then raise exception 'Daily news limit reached' using errcode='PT429';end if;
 plain_ru:=private.news_document_text(news_document_ru);plain_he:=private.news_document_text(news_document_he);
 news_title_ru:=btrim(news_title_ru);news_title_he:=btrim(news_title_he);
 if coalesce(news_title_ru,'')='' or coalesce(news_title_he,'')='' or char_length(news_title_ru)>180 or char_length(news_title_he)>180 or plain_ru='' or plain_he='' then raise exception 'Both versions required' using errcode='23514';end if;
 insert into public.news_posts(id,title,body,title_he,body_he,document_ru,document_he) values(target_news_id,news_title_ru,plain_ru,news_title_he,plain_he,news_document_ru,news_document_he);
 insert into public.news_assets(id,news_id,object_path,status,width,height,byte_size)
  select i.id,target_news_id,target_news_id::text||'/'||i.id::text||'.webp','ready',i.width,i.height,i.bytes from jsonb_to_recordset(images) as i(id uuid,width integer,height integer,bytes integer);
 -- Every picture in the text must be one of the uploaded ones, and vice versa.
 select coalesce(array_agg(distinct (n.value->'attrs'->>'assetId')::uuid order by (n.value->'attrs'->>'assetId')::uuid),'{}') into used
  from jsonb_array_elements((news_document_ru->'content')||(news_document_he->'content')) n
  join public.news_assets a on a.id=(n.value->'attrs'->>'assetId')::uuid and a.news_id=target_news_id and a.width=(n.value->'attrs'->>'width')::integer and a.height=(n.value->'attrs'->>'height')::integer
  where n.value->>'type'='newsImage';
 select coalesce(array_agg(a.id order by a.id),'{}') into given from public.news_assets a where a.news_id=target_news_id;
 if used<>given or exists(select 1 from jsonb_array_elements((news_document_ru->'content')||(news_document_he->'content')) n where n.value->>'type'='newsImage' and not((n.value->'attrs'->>'assetId')::uuid=any(given))) then raise exception 'Invalid image reference' using errcode='23514';end if;
 insert into public.published_news(id,title,body,title_he,body_he,document_ru,document_he) select id,title,body,title_he,body_he,document_ru,document_he from public.news_posts where id=target_news_id;
 insert into public.news_asset_refs(news_id,asset_id,snapshot) select target_news_id,asset,snapshot from unnest(given) asset cross join (values(false),(true)) kind(snapshot);
 return true;
end$$;
revoke all on function public.publish_team_news(uuid,text,jsonb,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.publish_team_news(uuid,text,jsonb,text,jsonb,jsonb) to service_role;
