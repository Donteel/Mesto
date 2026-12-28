begin;
create function pg_temp.ok(value boolean, message text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'Reviews: %', message; end if; end $$;
create function pg_temp.fails(statement text, code text, message text) returns void language plpgsql as $$
begin
  begin execute statement; exception when others then
    if sqlstate = code then return; end if;
    raise exception 'Reviews: % (got % %)', message, sqlstate, sqlerrm;
  end;
  raise exception 'Reviews: % (nothing failed)', message;
end $$;
create function pg_temp.who(n integer) returns void language sql as $$
  select set_config('request.jwt.claim.sub', case when n is null then '' else format('e1000000-0000-4000-8000-%s', lpad(n::text, 12, '0')) end, true);
$$;
create function pg_temp.uid(n integer) returns uuid language sql as $$
  select format('e1000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid;
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- 1 admin, 2 moderator, 3-6 masters, 10-39 clients.
insert into auth.users(id, email, email_confirmed_at) select pg_temp.uid(n), format('review-%s@mesto.test', n), now()
  from generate_series(1, 39) n where n <= 6 or n >= 10;
update auth.users set raw_user_meta_data = '{"locale":"he"}' where id = pg_temp.uid(11);
insert into public.account_roles(user_id, role) values (pg_temp.uid(1), 'admin'), (pg_temp.uid(2), 'moderator');
insert into public.account_identities(user_id, display_name) values (pg_temp.uid(10), 'Анна');
insert into public.profiles(id, owner_id, slug, display_name, description, category_code, service_country)
  select format('e2000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid, pg_temp.uid(n), 'review-master-' || n,
    'Мастер ' || n, 'Описание', 'beauty', true from generate_series(3, 6) n;
insert into public.published_profiles(slug, display_name, description, category_code, service_country, theme_color, published_at)
  select 'review-master-' || n, 'Мастер ' || n, 'Описание', 'beauty', true, '#245C46', now() - make_interval(days => n)
  from generate_series(3, 6) n;
insert into public.profile_publications(profile_id, published_slug)
  select p.id, p.slug from public.profiles p where p.slug like 'review-master-%'
  on conflict (profile_id) do update set published_slug = excluded.published_slug;

-- Off by default: visitors and clients get nothing, staff see the block.
set local role anon;
select pg_temp.who(null);
select pg_temp.ok((select not enabled and not rated and mean = 4.0 and min_votes = 5 from public.review_config()), 'Off by default');
select pg_temp.ok(public.profile_review_page('review-master-3') is null, 'Hidden while off');
set local role authenticated;
select pg_temp.who(10);
select pg_temp.fails($q$select public.save_review('review-master-3', 5, '')$q$, 'P0002', 'No writing while off');
select pg_temp.fails($q$select public.admin_set_reviews_enabled(true)$q$, '42501', 'Only an administrator switches it on');
select pg_temp.who(2);
select pg_temp.ok(public.profile_review_page('review-master-3')->>'open' = 'false', 'Staff preview');
select pg_temp.fails($q$select public.admin_set_reviews_enabled(true)$q$, '42501', 'A moderator does not switch it on');
select pg_temp.ok((select array_agg(slug) = array['review-master-3','review-master-4','review-master-5','review-master-6']
  from public.search_catalog_ranked('', null, 'beauty') where slug like 'review-master-%'), 'Old order while off');
select pg_temp.who(1);
select public.admin_set_reviews_enabled(true);

-- No direct access to the tables.
select pg_temp.who(10);
select pg_temp.fails('select * from public.profile_reviews', '42501', 'No direct reads');
select pg_temp.fails($q$insert into public.profile_reviews(profile_id, author_id, rating) values ('e2000000-0000-4000-8000-000000000003', 'e1000000-0000-4000-8000-000000000010', 5)$q$, '42501', 'No direct writes');
select pg_temp.fails($q$update public.published_profiles set rating_sum = 5, rating_count = 1$q$, '42501', 'Nobody sets a rating');
select pg_temp.fails($q$select public.claim_review_notices(false)$q$, '42501', 'Notices are for the server');

-- A master without reviews: zero votes, never a zero rating.
select pg_temp.ok(public.profile_review_page('review-master-3')->'stars' = '[0,0,0,0,0]'::jsonb, 'No reviews yet');
select pg_temp.ok(public.profile_review_page('review-master-3')->>'viewer' = 'client', 'A client may write');

-- Writing.
set local role anon;
select pg_temp.who(null);
select pg_temp.ok(public.profile_review_page('review-master-3')->>'viewer' = 'guest', 'Guest');
select pg_temp.fails($q$select public.save_review('review-master-3', 5, '')$q$, '42501', 'Guests cannot write');
set local role authenticated;
select pg_temp.who(3);
select pg_temp.ok(public.profile_review_page('review-master-3')->>'viewer' = 'owner', 'Owner');
select pg_temp.fails($q$select public.save_review('review-master-3', 5, '')$q$, '42501', 'No review about oneself');
select pg_temp.who(10);
select pg_temp.fails($q$select public.save_review('review-master-3', 0, '')$q$, '22023', 'No zero stars');
select pg_temp.fails($q$select public.save_review('review-master-3', 6, '')$q$, '22023', 'No six stars');
select pg_temp.fails($q$select public.save_review('review-master-3', null, '')$q$, '22023', 'Stars required');
select pg_temp.fails($q$select public.save_review('review-master-3', 5, 'Коротко')$q$, '22023', 'Text from 10 characters');
select pg_temp.fails($q$select public.save_review('review-master-3', 5, repeat('я', 2001))$q$, '22023', 'Text up to 2000');
select pg_temp.fails($q$select public.save_review('review-master-3', 5, '', current_date + 2)$q$, '22023', 'No service in the future');
select pg_temp.fails($q$select public.save_review('review-master-3', 5, 'Смотрите https://spam.example')$q$, '22P02', 'No links');
select pg_temp.fails($q$select public.save_review('no-such-page', 5, '')$q$, 'P0002', 'Unknown page');
select public.save_review('review-master-3', 5, '  Отличная работа, спасибо!  ', current_date - 3);
select pg_temp.ok((select rating_count = 1 and rating_sum = 5 from public.published_profiles where slug = 'review-master-3'), 'Counted at once');
select pg_temp.ok((select p->'reviews'->0->>'body' = 'Отличная работа, спасибо!' and p->'reviews'->0->>'author' = 'Анна'
  and (p->'own'->>'mine')::boolean and not (p->'reviews'->0) ? 'author_id'
  from (select public.profile_review_page('review-master-3') p) x), 'Shown with a name, without the account id');

-- The same account again: an edit, not a second vote.
select public.save_review('review-master-3', 3, '');
select pg_temp.ok((select rating_count = 1 and rating_sum = 3 from public.published_profiles where slug = 'review-master-3'), 'Edited, still one vote');
select pg_temp.ok(jsonb_array_length(public.profile_review_list('review-master-3')) = 1, 'One review');
select pg_temp.ok(public.profile_review_list('review-master-3')->0->>'edited_at' is not null, 'Marked as edited');

-- Delete and write again.
select public.delete_review((public.profile_review_list('review-master-3')->0->>'id')::uuid);
select pg_temp.ok((select rating_count = 0 and rating_sum = 0 from public.published_profiles where slug = 'review-master-3'), 'Deleted does not count');
select pg_temp.ok(public.profile_review_page('review-master-3')->'own' = 'null'::jsonb, 'Form is empty again');
select public.save_review('review-master-3', 4, 'Хорошо, рекомендую мастера');
select pg_temp.who(11);
select public.save_review('review-master-3', 5, '');
select pg_temp.ok((select rating_count = 2 and rating_sum = 9 from public.published_profiles where slug = 'review-master-3'), 'Two votes');
select pg_temp.fails(format('select public.delete_review(%L)', x->>'id'), 'P0002', 'Only the author deletes')
  from jsonb_array_elements(public.profile_review_list('review-master-3')) x where not (x->>'mine')::boolean;

-- The daily limit of one account.
reset role;
insert into public.profile_reviews(profile_id, author_id, rating, body, created_at)
  select p.id, pg_temp.uid(12), 5, '', now() from public.profiles p where p.slug in ('review-master-4','review-master-5','review-master-6');
delete from public.profile_reviews where author_id = pg_temp.uid(12);
create temporary table many as select n from generate_series(1, 6) n;
insert into auth.users(id) select ('e3000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid from many;
insert into public.profiles(owner_id, slug) select ('e3000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'review-extra-' || n from many;
insert into public.profile_reviews(profile_id, author_id, rating)
  select p.id, pg_temp.uid(12), 5 from public.profiles p where p.slug in ('review-extra-1','review-extra-2','review-extra-3','review-extra-4','review-extra-5');
set local role authenticated;
select pg_temp.who(12);
select pg_temp.fails($q$select public.save_review('review-master-3', 1, '')$q$, '54000', 'Five new reviews a day');

-- The master answers once, edits and deletes the answer; others cannot.
select pg_temp.who(4);
select pg_temp.fails(format('select public.save_review_reply(%L, %L)', public.profile_review_list('review-master-3')->0->>'id', 'Спасибо'), 'P0002', 'Another master cannot answer');
select pg_temp.who(3);
select pg_temp.fails(format('select public.save_review_reply(%L, %L)', public.profile_review_list('review-master-3')->1->>'id', repeat('я', 1001)), '22023', 'Answer up to 1000');
select public.save_review_reply(id, 'Спасибо!') from (select (x->>'id')::uuid id from jsonb_array_elements(public.profile_review_list('review-master-3')) x where x->>'author' = 'Анна') r;
select public.save_review_reply(id, 'Спасибо за отзыв!') from (select (x->>'id')::uuid id from jsonb_array_elements(public.profile_review_list('review-master-3')) x where x->>'author' = 'Анна') r;
select pg_temp.ok((select x->>'reply' = 'Спасибо за отзыв!' and x->>'reply_edited_at' is not null
  from jsonb_array_elements(public.profile_review_list('review-master-3')) x where x->>'author' = 'Анна'), 'Answer edited');
select pg_temp.ok((select rating_count = 2 and rating_sum = 9 from public.published_profiles where slug = 'review-master-3'), 'An answer is not a vote');
select pg_temp.fails(format('select public.delete_review(%L)', public.profile_review_list('review-master-3')->0->>'id'), 'P0002', 'The master cannot delete a review');
select pg_temp.fails(format('select public.admin_moderate_review(%L, %L)', public.profile_review_list('review-master-3')->0->>'id', 'hide'), '42501', 'The master cannot hide a review');

-- Reports: the master may, the author may not; nothing hides by itself.
select public.report_review(id, 'false', 'Не мой клиент') from (select (x->>'id')::uuid id from jsonb_array_elements(public.profile_review_list('review-master-3')) x where x->>'author' = 'Анна') r;
select pg_temp.fails(format('select public.report_review(%L, %L)', public.profile_review_list('review-master-3')->0->>'id', 'boring'), '22023', 'Known reasons only');
select pg_temp.who(10);
select pg_temp.fails(format('select public.report_review(%L, %L)', public.profile_review_page('review-master-3')->'own'->>'id', 'spam'), '42501', 'No report about own review');
select pg_temp.who(13);
select public.report_review((x->>'id')::uuid, 'abuse') from jsonb_array_elements(public.profile_review_list('review-master-3')) x where x->>'author' = 'Анна';
select pg_temp.who(14);
select public.report_review((x->>'id')::uuid, 'abuse') from jsonb_array_elements(public.profile_review_list('review-master-3')) x where x->>'author' = 'Анна';
select pg_temp.ok(jsonb_array_length(public.profile_review_list('review-master-3')) = 2, 'Reports do not hide');
select pg_temp.fails($q$select * from public.admin_reviews()$q$, '42501', 'The list is for staff');

-- Moderation by a moderator.
select pg_temp.who(2);
select pg_temp.ok((select count(*) = 1 and max(jsonb_array_length(reports)) = 3 and bool_or(reports::text like '%"master": true%')
  from public.admin_reviews('reported')), 'Reports reach the staff');
select pg_temp.ok((select count(*) = 1 from public.admin_reviews('all', 5) where profile_slug = 'review-master-3'), 'Filter by stars');
create temporary table anna as select id from public.admin_reviews('reported');
grant select on anna to authenticated;
select public.admin_moderate_review((select id from anna), 'hide', 'Проверяем');
select pg_temp.ok((select rating_count = 1 and rating_sum = 5 from public.published_profiles where slug = 'review-master-3'), 'Hidden does not count');
select pg_temp.ok((select count(*) = 0 from public.admin_reviews('reported')), 'Reports closed');
select pg_temp.who(10);
select pg_temp.ok(public.profile_review_page('review-master-3')->'own'->>'status' = 'hidden', 'The author sees it is hidden');
select pg_temp.fails($q$select public.save_review('review-master-3', 5, '')$q$, '55000', 'A hidden review cannot be rewritten');
select pg_temp.fails(format('select public.delete_review(%L)', (select id from anna)), 'P0002', 'A hidden review cannot be reset');
select pg_temp.who(2);
select public.admin_moderate_review((select id from anna), 'restore');
select pg_temp.ok((select rating_count = 2 and rating_sum = 9 from public.published_profiles where slug = 'review-master-3'), 'Restored counts again');
select public.admin_moderate_review((select id from anna), 'delete');
select pg_temp.ok((select rating_count = 1 from public.published_profiles where slug = 'review-master-3'), 'Deleted by staff does not count');
select pg_temp.who(10);
select pg_temp.fails($q$select public.save_review('review-master-3', 5, '')$q$, '55000', 'Deleted by staff stays deleted');

-- Leaving and returning to the site keeps the rating.
reset role;
delete from public.published_profiles where slug = 'review-master-3';
select pg_temp.ok(public.profile_review_page('review-master-3') is null, 'Hidden page has no reviews block');
insert into public.published_profiles(slug, display_name, description, category_code, service_country, theme_color, published_at)
  values ('review-master-3', 'Мастер 3', 'Описание', 'beauty', true, '#245C46', now() - interval '3 days');
update public.profile_publications set published_slug = 'review-master-3' where profile_id = 'e2000000-0000-4000-8000-000000000003';
select pg_temp.ok((select rating_count = 1 and rating_sum = 5 from public.published_profiles where slug = 'review-master-3'), 'Rating returns with the page');
update public.profiles set slug = 'review-renamed' where slug = 'review-master-3';
select pg_temp.ok((select rating_count = 1 and rating_sum = 5 from public.published_profiles where slug = 'review-renamed'), 'Rating moves with the address');
update public.profiles set slug = 'review-master-3' where slug = 'review-renamed';

-- Order. 3: no reviews; 4: one 5.0; 5: twenty reviews 4.9; 6: ten reviews 2.0.
delete from public.profile_reviews;
select pg_temp.ok((select bool_and(rating_count = 0) from public.published_profiles), 'Removing rows recounts');
insert into public.profile_reviews(profile_id, author_id, rating) select 'e2000000-0000-4000-8000-000000000004', pg_temp.uid(10), 5;
insert into public.profile_reviews(profile_id, author_id, rating) select 'e2000000-0000-4000-8000-000000000005', pg_temp.uid(n), case when n < 12 then 4 else 5 end from generate_series(10, 29) n;
insert into public.profile_reviews(profile_id, author_id, rating) select 'e2000000-0000-4000-8000-000000000006', pg_temp.uid(n), 2 from generate_series(10, 19) n;
select pg_temp.ok(round(public.weighted_rating(1, 5, 5, 4.0), 4) = 4.1667 and round(public.weighted_rating(20, 98, 5, 4.0), 4) = 4.72, 'Bayesian estimate');
select pg_temp.ok((select rated and round(mean, 4) = round(123 / 31.0, 4) from public.review_config()), 'Real mean from 20 reviews on');
select pg_temp.ok((select array_agg(slug) = array['review-master-5','review-master-3','review-master-4','review-master-6']
  from public.search_catalog_ranked('', null, 'beauty') where slug like 'review-master-%'),
  'Default order: strong reputation up, one 5.0 hardly matters, low rating down');
select pg_temp.ok((select array_agg(slug) = array['review-master-5','review-master-4','review-master-3','review-master-6']
  from public.search_catalog_ranked('', null, 'beauty', 'rating') where slug like 'review-master-%'),
  'By rating: many 4.9 above one 5.0, no reviews above a low rating');
-- A newer page without reviews stays above an older one with a top rating.
update public.published_profiles set published_at = now() - interval '60 days' where slug = 'review-master-5';
select pg_temp.ok((select array_agg(slug) = array['review-master-3','review-master-4','review-master-6','review-master-5']
  or array_agg(slug) = array['review-master-3','review-master-4','review-master-5','review-master-6']
  from public.search_catalog_ranked('', null, 'beauty') where slug like 'review-master-%'), 'Reputation is limited');
select pg_temp.ok((select public.catalog_boost_days(p, null, null, 5, 4.0, 30) = 0 from public.published_profiles p where slug = 'review-master-3'), 'No reviews, no penalty');

-- Notices: one per event, after a minute, by the right channel.
update public.review_notices set sent_at = now();
delete from public.profile_reviews;
set local role authenticated;
select pg_temp.who(11);
select public.save_review('review-master-4', 5, 'Спасибо большое мастеру');
select public.save_review('review-master-4', 4, 'Спасибо большое мастеру');
select public.save_review('review-master-4', 5, 'Спасибо большое мастеру');
select pg_temp.who(4);
select public.save_review_reply((public.profile_review_list('review-master-4')->0->>'id')::uuid, 'И вам спасибо');
select public.save_review_reply((public.profile_review_list('review-master-4')->0->>'id')::uuid, 'И вам большое спасибо');
reset role;
select pg_temp.ok((select count(*) = 1 from public.chat_messages m join public.chat_threads t on t.id = m.thread_id
  where t.profile_id = 'e2000000-0000-4000-8000-000000000004' and t.team and m.card->>'kind' = 'review'
    and m.card->>'event' in ('new','edited')) , 'One chat message, no flood on edits');
select pg_temp.ok((select count(*) = 2 from public.review_notices where sent_at is null), 'One notice for each side');
select pg_temp.ok((select count(*) = 0 from public.claim_review_notices(false)), 'Not in the first minute');
update public.review_notices set created_at = now() - interval '2 minutes';
insert into public.telegram_links(user_id, chat_id) values (pg_temp.uid(4), 7700001);
select pg_temp.ok((select count(*) = 1 and bool_and(kind = 'new_review' and chat_id = 7700001 and rating = 5 and locale = 'ru')
  from public.claim_review_notices(true)), 'The master connected Telegram');
select pg_temp.ok((select count(*) = 1 and bool_and(kind = 'reply' and recipient_email = 'review-11@mesto.test' and locale = 'he' and body = 'И вам большое спасибо')
  from public.claim_review_notices(false)), 'The client gets one email');
select pg_temp.ok((select count(*) = 0 from public.claim_review_notices(false)), 'Leased, not sent twice');
select pg_temp.ok((select count(*) >= 1 from public.owner_alerts where kind = 'review_published'), 'The site owner hears about reviews');

-- Deleting an account takes its reviews and recounts.
delete from auth.users where id = pg_temp.uid(11);
select pg_temp.ok((select rating_count = 0 from public.published_profiles where slug = 'review-master-4'), 'Account deletion recounts');
rollback;
