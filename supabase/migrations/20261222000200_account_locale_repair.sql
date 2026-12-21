-- Google accounts could keep Google's own "locale" (such as "en" or "iw")
-- instead of the site language, and every message, email and alert then
-- went out in Russian. Repair them from the language of the page where
-- they accepted the terms at sign-up (recorded for every new account).
update auth.users u
set raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb)
  || jsonb_build_object('locale', c.locale)
from (
  select distinct on (user_id) user_id, locale
  from public.user_consents
  where kind = 'terms'
  order by user_id, id
) c
where c.user_id = u.id
  and coalesce(u.raw_user_meta_data->>'locale', '') not in ('ru', 'he');
