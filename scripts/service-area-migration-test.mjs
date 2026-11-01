import assert from "node:assert/strict";

// Only called for the fresh, disposable PGlite database before this migration.
export async function testServiceAreaMigration(db, apply) {
  const ids = [
    "c1000000-0000-4000-8000-000000000001",
    "c1000000-0000-4000-8000-000000000002",
  ];
  for (const [i, id] of ids.entries()) {
    await db.query("insert into auth.users(id) values($1)", [id]);
    await db.query(
      "insert into public.profiles(owner_id,slug,display_name,description,city_code,category_code,service_city_codes) values($1,$2,'Migration fixture','Public description','haifa','beauty',array['il-2600'])",
      [id, `migration-area-${i}`],
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec("select public.publish_profile(1)");
  }
  await db.query(
    "update public.profiles set city_code='tel-aviv', description='Private pending description',service_city_codes=array['jerusalem'] where owner_id=$1",
    [ids[1]],
  );
  await apply();
  const { rows } = await db.query(
    `select p.slug,p.description,p.service_city_codes as draft_cities,s.description as public_description,s.service_city_codes as public_cities,p.revision=v.published_revision as current
    from public.profiles p join public.profile_publications v on v.profile_id=p.id join public.published_profiles s on s.slug=p.slug where p.owner_id=any($1::uuid[]) order by p.slug`,
    [ids],
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].current, true);
  assert.deepEqual(rows[0].draft_cities, ["il-2600", "haifa"]);
  assert.deepEqual(rows[0].public_cities, ["il-2600", "haifa"]);
  assert.equal(rows[1].current, false);
  assert.equal(rows[1].description, "Private pending description");
  assert.equal(rows[1].public_description, "Public description");
  assert.deepEqual(rows[1].draft_cities, ["jerusalem", "tel-aviv"]);
  assert.deepEqual(rows[1].public_cities, ["il-2600", "haifa"]);
  await db.query("delete from auth.users where id=any($1::uuid[])", [ids]);
  await db.exec("select set_config('request.jwt.claim.sub','',false)");
  console.log(
    "Service area migration preserves independent snapshots and publication status: PASS",
  );
}
