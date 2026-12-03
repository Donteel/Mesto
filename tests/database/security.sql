-- Runs in one rollback-only transaction, on PGlite or disposable local Supabase.
begin;
create temporary table test_results (label text not null);
grant all on test_results to anon, authenticated;
create function pg_temp.assert_true(ok boolean, label text) returns void
language plpgsql as $$ begin
  if ok is distinct from true then raise exception 'FAIL: %', label; end if;
  insert into test_results values (label);
end; $$;
create function pg_temp.assert_no_write(statement text, label text) returns void
language plpgsql as $$
declare affected bigint := 0;
begin
  begin
    execute statement;
    get diagnostics affected = row_count;
  exception when insufficient_privilege then
    -- Supabase Storage may reject SQL DELETE before row-level policies run.
    affected := 0;
  end;
  perform pg_temp.assert_true(affected = 0, label);
end; $$;
create function pg_temp.expect_state(statement text, expected text, label text) returns void
language plpgsql as $$ begin
  begin
    execute statement;
  exception when others then
    if sqlstate = expected then
      insert into test_results values (label); return;
    end if;
    raise exception 'FAIL: % (expected %, got %: %)', label, expected, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % (statement unexpectedly succeeded)', label;
end; $$;

insert into auth.users(id, email, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', 'a@mesto.test', '{}'),
  ('10000000-0000-0000-0000-000000000002', 'b@mesto.test', '{"role":"admin"}'),
  ('10000000-0000-0000-0000-000000000003', 'admin@mesto.test', '{}');
insert into public.account_roles values ('10000000-0000-0000-0000-000000000003', 'admin');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into public.profiles(slug) values ('anna-test');
select pg_temp.assert_true((select count(*) = 1 from public.profiles), 'owner reads own draft');
select pg_temp.assert_true((select count(*) = 1 from public.profile_publications), 'publication state initialized');
select pg_temp.expect_state($q$insert into public.profiles(slug) values ('anna-second')$q$, '23505', 'one profile per account');
select pg_temp.expect_state($q$select public.publish_profile(1)$q$, '23514', 'incomplete draft cannot publish');
select pg_temp.expect_state($q$insert into public.profiles(owner_id, slug) values ('10000000-0000-0000-0000-000000000002', 'impersonation')$q$, '42501', 'cannot impersonate another owner');
select pg_temp.expect_state($q$update public.profiles set owner_id = '10000000-0000-0000-0000-000000000002'$q$, '42501', 'owner column cannot change');
select pg_temp.expect_state($q$update public.profiles set revision = 99$q$, '42501', 'revision is server controlled');
select pg_temp.expect_state($q$update public.profiles set first_published_at = null$q$, '42501', 'publication lock is server controlled');
select pg_temp.expect_state($q$insert into public.account_roles values ('10000000-0000-0000-0000-000000000001', 'admin')$q$, '42501', 'self promotion denied');
select pg_temp.expect_state($q$update public.profile_publications set moderation_blocked = false$q$, '42501', 'moderation state protected');
select pg_temp.expect_state($q$delete from public.profiles$q$, '42501', 'cannot delete and recreate profile');
select pg_temp.expect_state($q$insert into storage.objects(bucket_id,name) values ('profile-images','unprocessed.webp')$q$, '42501', 'authenticated direct upload denied');
select pg_temp.expect_state($q$insert into public.profile_assets(profile_id, kind, object_path, byte_size, width, height) select id, 'avatar', 'unprocessed.webp', 1, 1, 1 from public.profiles$q$, '42501', 'client cannot forge processed image metadata');
select pg_temp.expect_state($q$update public.profiles set theme_color = 'red'$q$, '23514', 'invalid theme rejected');
select pg_temp.expect_state($q$update public.profiles set phone = '0501234567'$q$, '23514', 'phone must be normalized');
select pg_temp.expect_state($q$update public.profiles set slug = 'admin'$q$, '23514', 'reserved slug rejected');
select pg_temp.expect_state($q$update public.profiles set slug = 'BAD slug'$q$, '23514', 'invalid slug rejected');
select pg_temp.expect_state($q$update public.profiles set description = repeat('x',3001)$q$, '23514', 'description length enforced');
update public.profiles set display_name = 'Анна', description = 'Ремонт и помощь', city_code = 'haifa', category_code = 'home-repair';
select pg_temp.assert_true((select revision = 2 from public.profiles), 'draft revision increments');
select pg_temp.expect_state($q$select public.publish_profile(1)$q$, '40001', 'stale publication rejected');
select public.publish_profile(2);
select pg_temp.assert_true((select revision = 2 from public.profiles), 'publication preserves draft revision');
select pg_temp.assert_true((select published_revision = 2 from public.profile_publications), 'published revision recorded');
update public.profiles set display_name = 'Анна новая';
select pg_temp.assert_true((select display_name = 'Анна' from public.published_profiles), 'draft edits do not change snapshot');
update public.profiles set slug = 'anna-renamed';
select pg_temp.assert_true((select array_agg(slug) = array['anna-renamed'] from public.published_profiles), 'rename moves the visible snapshot');
select pg_temp.assert_true((select published_slug = 'anna-renamed' from public.profile_publications), 'rename moves the publication');
select pg_temp.assert_true(public.resolve_profile_slug('anna-test') = 'anna-renamed', 'old address resolves to the new one');
select pg_temp.expect_state($q$select * from public.profile_slug_redirects$q$, '42501', 'redirect table is private');
update public.profiles set slug = 'anna-test';
select pg_temp.assert_true(public.resolve_profile_slug('anna-renamed') = 'anna-test', 'renaming back keeps the second address');
select pg_temp.assert_true(public.resolve_profile_slug('anna-test') is null, 'current address is not a redirect');
select pg_temp.expect_state($q$update public.published_profiles set display_name = 'Bypass'$q$, '42501', 'direct snapshot mutation denied');

reset role;
-- Trusted pipeline fixture: metadata only, not an actual Storage API upload.
insert into public.profile_assets(id, profile_id, kind, object_path, byte_size, width, height)
select '20000000-0000-0000-0000-000000000001', id, 'avatar', '20000000-0000-0000-0000-000000000001.webp', 100, 512, 512
from public.profiles where slug = 'anna-test';
insert into storage.objects(bucket_id, name) values ('profile-images', '20000000-0000-0000-0000-000000000001.webp');

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select pg_temp.assert_true((select count(*) = 1 from public.published_profiles), 'anon sees published snapshot');
select pg_temp.assert_true((select count(*) >= 1249 from public.cities), 'anon sees city reference data');
select pg_temp.assert_true((select count(*) = 0 from storage.objects), 'unpublished image hidden from anon');
select pg_temp.expect_state($q$select * from public.profiles$q$, '42501', 'anon cannot read drafts');
select pg_temp.expect_state($q$select * from public.account_roles$q$, '42501', 'anon cannot read roles');
select pg_temp.expect_state($q$select public.publish_profile(3)$q$, '42501', 'anon cannot execute publication');
select pg_temp.expect_state($q$select owner_id from public.published_profiles$q$, '42703', 'snapshot has no owner id');
select pg_temp.expect_state($q$select email from public.published_profiles$q$, '42703', 'snapshot has no account email');
select pg_temp.expect_state($q$insert into storage.objects(bucket_id,name) values ('profile-images','raw.svg')$q$, '42501', 'direct storage upload denied');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select pg_temp.assert_true((select count(*) = 0 from public.profiles), 'B cannot read A draft');
select pg_temp.assert_true((select count(*) = 0 from public.profile_publications), 'B cannot read A publication state');
select pg_temp.assert_true((select count(*) = 0 from public.profile_assets), 'B cannot read A image metadata');
select pg_temp.assert_true((select count(*) = 0 from storage.objects), 'B cannot read A draft images');
select pg_temp.assert_true(not private.is_admin(), 'editable auth metadata does not grant admin');
with changed as (update public.profiles set display_name = 'Intruder' returning id)
select pg_temp.assert_true((select count(*) = 0 from changed), 'B cannot edit A draft');
select pg_temp.expect_state($q$select public.publish_profile(3)$q$, 'P0002', 'B cannot publish A draft');
select pg_temp.expect_state($q$select public.admin_allow_publication(gen_random_uuid())$q$, '42501', 'non admin RPC denied');
select pg_temp.expect_state($q$insert into public.profiles(slug) values ('anna-test')$q$, '23505', 'slug uniqueness enforced');
insert into public.profiles(slug) values ('boris-test');
select pg_temp.expect_state($q$update public.profiles set slug = 'anna-renamed'$q$, '23505', 'earlier address of another profile stays reserved');
select pg_temp.expect_state($q$update public.profiles set avatar_asset_id = '20000000-0000-0000-0000-000000000001'$q$, '23514', 'foreign avatar rejected');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select pg_temp.assert_true((select count(*) = 1 from storage.objects), 'A reads own unpublished image');
select pg_temp.expect_state($q$update public.profiles set cover_asset_id = '20000000-0000-0000-0000-000000000001'$q$, '23514', 'avatar cannot be used as cover');
update public.profiles set avatar_asset_id = '20000000-0000-0000-0000-000000000001';
select public.publish_profile(6);
select pg_temp.assert_true((select display_name = 'Анна новая' from public.published_profiles), 'republish replaces public snapshot');
select pg_temp.assert_no_write('delete from storage.objects', 'client cannot delete processed images');

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select pg_temp.assert_true((select count(*) = 1 from storage.objects), 'published image readable by anon');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select pg_temp.assert_true(private.is_admin(), 'protected role grants admin');
select pg_temp.assert_true((select count(*) = 2 from public.profiles), 'admin reads drafts for moderation');
with changed as (update public.profiles set display_name = 'Admin overwrite' where slug = 'anna-test' returning id)
select pg_temp.assert_true((select count(*) = 0 from changed), 'admin moderation does not grant draft editing');
select public.admin_unpublish_profile((select id from public.profiles where slug = 'anna-test'));
select pg_temp.assert_true((select count(*) = 0 from public.published_profiles), 'admin unpublish removes snapshot');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select pg_temp.expect_state($q$select public.publish_profile(6)$q$, '42501', 'moderated owner cannot republish');
select public.unpublish_profile();
select pg_temp.expect_state($q$select public.publish_profile(6)$q$, '42501', 'unpublish does not clear moderation block');
update public.profiles set slug = 'hidden-rename';
select pg_temp.assert_true(public.resolve_profile_slug('anna-test') is null, 'old address of a hidden profile does not redirect');
update public.profiles set slug = 'anna-test';

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select pg_temp.assert_true((select count(*) = 0 from storage.objects), 'unpublished image immediately hidden by SQL policy');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select public.admin_allow_publication((select id from public.profiles where slug = 'anna-test'));
select pg_temp.assert_true((select count(*) = 0 from public.published_profiles), 'unblocking does not automatically publish');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.publish_profile(8);
select public.unpublish_profile();
select pg_temp.assert_true((select count(*) = 0 from public.published_profiles), 'owner unpublish removes snapshot');
select pg_temp.assert_true((select published_slug is null and published_revision is null from public.profile_publications), 'unpublish clears publication revision');

reset role;
update public.cities set active = false where code = 'haifa';
set local role authenticated;
select pg_temp.expect_state($q$select public.publish_profile(8)$q$, '23514', 'inactive city cannot publish');
select pg_temp.assert_true((select count(*) = 0 from public.published_profiles), 'failed publication leaves no partial snapshot');

reset role;
select pg_temp.assert_true((select bool_and(relrowsecurity) from pg_class where oid in (
  'public.account_roles'::regclass, 'public.profiles'::regclass, 'public.profile_assets'::regclass,
  'public.profile_publications'::regclass, 'public.published_profiles'::regclass,
  'public.cities'::regclass, 'public.categories'::regclass)), 'all application tables have RLS');
select pg_temp.assert_true(not (select public from storage.buckets where id = 'profile-images'), 'image bucket is private');
select pg_temp.assert_true(not has_function_privilege('anon', 'public.publish_profile(bigint)', 'execute'), 'anonymous publication grant revoked');
select pg_temp.assert_true((select bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc
  where oid in ('public.publish_profile(bigint)'::regprocedure, 'public.unpublish_profile()'::regprocedure,
    'public.admin_unpublish_profile(uuid)'::regprocedure, 'public.admin_allow_publication(uuid)'::regprocedure)),
  'privileged functions have a fixed empty search path');
select pg_temp.expect_state($q$insert into public.profile_assets(id, profile_id, kind, object_path, byte_size, width, height, mime_type)
  select '20000000-0000-0000-0000-000000000002', id, 'avatar', '20000000-0000-0000-0000-000000000002.webp', 100, 512, 512, 'image/svg+xml'
  from public.profiles where slug = 'anna-test'$q$, '23514', 'asset MIME constrained to processed WebP');
select pg_temp.expect_state($q$insert into public.profile_assets(id, profile_id, kind, object_path, byte_size, width, height)
  select '20000000-0000-0000-0000-000000000002', id, 'avatar', '20000000-0000-0000-0000-000000000002.webp', 100, 513, 512
  from public.profiles where slug = 'anna-test'$q$, '23514', 'processed avatar dimensions constrained');
select pg_temp.expect_state($q$insert into public.profile_assets(id, profile_id, kind, object_path, byte_size, width, height)
  select '20000000-0000-0000-0000-000000000002', id, 'avatar', '../outside.webp', 100, 512, 512
  from public.profiles where slug = 'anna-test'$q$, '23514', 'asset object path is server generated');
select count(*)::int as passed from test_results;
rollback;
