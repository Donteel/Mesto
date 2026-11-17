-- Daily action totals only. No visitor, account, profile or contact identifiers.
create table public.analytics_daily (
  day date not null default (now() at time zone 'Asia/Jerusalem')::date,
  event text not null check (event in ('registration_started','registration_completed','email_confirmed','profile_created','profile_published','profile_viewed','whatsapp_clicked','phone_clicked','catalog_searched')),
  locale text not null check (locale in ('ru','he')),
  has_query boolean not null default false,
  has_city boolean not null default false,
  has_category boolean not null default false,
  count bigint not null check (count > 0),
  primary key (day,event,locale,has_query,has_city,has_category),
  check (event = 'catalog_searched' or not (has_query or has_city or has_category))
);
alter table public.analytics_daily enable row level security;
revoke all on public.analytics_daily from public, anon, authenticated;
grant select on public.analytics_daily to authenticated;
grant all on public.analytics_daily to service_role;
create policy analytics_admin_read on public.analytics_daily for select to authenticated using ((select private.is_admin()));

create function private.increment_analytics(action text, language text, query_used boolean default false, city_used boolean default false, category_used boolean default false)
returns void language sql security definer set search_path = '' set lock_timeout = '250ms' as $$
  insert into public.analytics_daily(event,locale,has_query,has_city,has_category,count)
    values(action,language,query_used,city_used,category_used,1)
    on conflict(day,event,locale,has_query,has_city,has_category)
    do update set count=public.analytics_daily.count+1;
$$;
revoke all on function private.increment_analytics(text,text,boolean,boolean,boolean) from public, anon, authenticated;

-- Browser events enter through a bounded same-origin API, never directly via anon RPC.
create function public.record_browser_event(action text, language text, query_used boolean default false, city_used boolean default false, category_used boolean default false)
returns void language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
begin
  if action is null or action not in ('registration_started','profile_viewed','whatsapp_clicked','phone_clicked','catalog_searched') then
    raise exception 'Invalid analytics action' using errcode='22023';
  end if;
  perform private.increment_analytics(action,language,query_used,city_used,category_used);
end;
$$;
revoke all on function public.record_browser_event(text,text,boolean,boolean,boolean) from public, anon, authenticated;
grant execute on function public.record_browser_event(text,text,boolean,boolean,boolean) to service_role;

-- Auth transitions are counted at their source, including confirmation on another device.
create function private.analytics_auth_transition() returns trigger language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
declare language text;
begin
  language := case when new.raw_user_meta_data->>'locale'='he' then 'he' else 'ru' end;
  if tg_op='INSERT' then
    perform private.increment_analytics('registration_completed',language);
    if new.email_confirmed_at is not null then perform private.increment_analytics('email_confirmed',language); end if;
  elsif old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform private.increment_analytics('email_confirmed',language);
  end if;
  return new;
exception when others then
  -- Instrumentation must never fail registration or confirmation; no row data in logs.
  raise warning 'Analytics auth counter unavailable';
  return new;
end;
$$;
revoke all on function private.analytics_auth_transition() from public, anon, authenticated;
create trigger analytics_auth_insert after insert on auth.users for each row execute function private.analytics_auth_transition();
create trigger analytics_auth_confirm after update of email_confirmed_at on auth.users for each row execute function private.analytics_auth_transition();

create function private.analytics_profile_transition() returns trigger language plpgsql security definer set search_path = '' set lock_timeout = '250ms' as $$
declare language text; owner_locale text;
begin
  if tg_table_name='profile_publications' then
    if old.published_slug is not null or new.published_slug is null then return new; end if;
  end if;
  language := nullif(current_setting('request.headers',true),'')::jsonb->>'x-mesto-locale';
  if language is null or language not in ('ru','he') then
    if tg_table_name='profiles' then
      select u.raw_user_meta_data->>'locale' into owner_locale from auth.users u where u.id=new.owner_id;
    else
      select u.raw_user_meta_data->>'locale' into owner_locale from public.profiles p join auth.users u on u.id=p.owner_id where p.id=new.profile_id;
    end if;
    language := case when owner_locale='he' then 'he' else 'ru' end;
  end if;
  perform private.increment_analytics(case when tg_table_name='profiles' then 'profile_created' else 'profile_published' end,language);
  return new;
exception when others then
  raise warning 'Analytics profile counter unavailable';
  return new;
end;
$$;
revoke all on function private.analytics_profile_transition() from public, anon, authenticated;
create trigger analytics_profile_insert after insert on public.profiles for each row execute function private.analytics_profile_transition();
create trigger analytics_profile_publish after update of published_slug on public.profile_publications for each row execute function private.analytics_profile_transition();
