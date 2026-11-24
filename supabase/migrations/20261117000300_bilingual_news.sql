-- Whitespace set matches ECMAScript String.trim(), including NBSP and BOM.
-- Preserve existing Russian content and published snapshots. Empty HE fields mark
-- pre-translation snapshots only; every subsequent publication requires both.
alter table public.news_posts add column title_he text not null default '', add column body_he text not null default '';
alter table public.published_news add column title_he text not null default '', add column body_he text not null default '';
alter table public.news_posts drop constraint news_posts_title_check, drop constraint news_posts_body_check;
alter table public.news_posts
 add constraint news_posts_title_check check(char_length(title)<=180),
 add constraint news_posts_body_check check(char_length(body)<=20000),
 add constraint news_posts_title_he_check check(char_length(title_he)<=180),
 add constraint news_posts_body_he_check check(char_length(body_he)<=20000),
 add constraint news_posts_content_check check(char_length(btrim(title||body||title_he||body_he,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'))>0);
alter table public.published_news
 add constraint published_news_title_he_check check(char_length(title_he)<=180),
 add constraint published_news_body_he_check check(char_length(body_he)<=20000),
 add constraint published_news_he_pair_check check((title_he='' and body_he='') or (char_length(btrim(title_he,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'))>0 and char_length(btrim(body_he,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'))>0));

create function public.admin_save_news_bilingual(target_news_id uuid, expected_revision integer, news_title_ru text, news_body_ru text, news_title_he text, news_body_he text, publish_now boolean default false)
returns integer language plpgsql security definer set search_path = '' as $$
declare current_revision integer;
begin
 if not private.is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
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
$$;
revoke all on function public.admin_save_news_bilingual(uuid,integer,text,text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.admin_save_news_bilingual(uuid,integer,text,text,text,text,boolean) to authenticated;

-- Old open editors may still save Russian drafts. They preserve the existing HE
-- draft under the same lock, and cannot bypass the publication completeness gate.
create or replace function public.admin_save_news(target_news_id uuid, expected_revision integer, news_title text, news_body text, publish_now boolean default false)
returns integer language plpgsql security definer set search_path = '' as $$
declare he_title text; he_body text;
begin
 if not private.is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 select title_he,body_he into he_title,he_body from public.news_posts where id=target_news_id for update;
 return public.admin_save_news_bilingual(target_news_id,expected_revision,news_title,news_body,coalesce(he_title,''),coalesce(he_body,''),publish_now);
end;
$$;
revoke all on function public.admin_save_news(uuid,integer,text,text,boolean) from public, anon, authenticated;
grant execute on function public.admin_save_news(uuid,integer,text,text,boolean) to authenticated;
