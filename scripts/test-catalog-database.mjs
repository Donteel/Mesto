import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

// Disposable in-memory database: never insert performance fixtures into user data.
const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const db = new PGlite({ extensions: { pg_trgm } });
try {
  await db.exec(await read("tests/database/bootstrap.sql"));
  for (const file of (await readdir(new URL("supabase/migrations/", root)))
    .filter((f) => f.endsWith(".sql"))
    .sort())
    await db.exec(await read(`supabase/migrations/${file}`));
  await db.exec(await read("supabase/seed.sql"));
  await db.exec(`
    insert into auth.users(id) select md5('catalog-' || n)::uuid from generate_series(1,5000) n;
    insert into public.profiles(owner_id,slug) select md5('catalog-' || n)::uuid, 'catalog-' || n from generate_series(1,5000) n;
    insert into public.published_profiles(slug,display_name,description,service_city_codes,category_code,theme_color)
    select 'catalog-' || n, 'Мастер ' || n,
      case when n = 1 then 'שלום needlecatalog 100% _literal' else 'Ремонт и обслуживание' end,
      array[case when n <= 10 then 'haifa' else 'tel-aviv' end], 'beauty', '#245C46'
    from generate_series(1,4999) n;
  `);
  await db.exec("vacuum analyze public.published_profiles");
  await db.exec("set role anon");
  for (const query of [
    "NEEDLECATALOG",
    "שלום",
    "%",
    "_literal",
    "100%",
    "Мастер 1 שלום",
  ]) {
    const found = await db.query(
      "select slug from public.search_catalog($1, null, null)",
      [query],
    );
    assert.deepEqual(found.rows, [{ slug: "catalog-1" }]);
  }
  assert.equal(
    (
      await db.query(
        "select * from public.search_catalog('catalog-5000', null, null)",
      )
    ).rows.length,
    0,
  );
  assert.equal(
    (
      await db.query(
        "select * from public.search_catalog('', 'haifa', 'beauty')",
      )
    ).rows.length,
    10,
  );
  assert.equal(
    (
      await db.query(
        "select * from public.search_catalog('Ремонт', 'haifa', 'beauty')",
      )
    ).rows.length,
    9,
  );
  assert.equal(
    (
      await db.query("select * from public.search_catalog($1, null, null)", [
        "x".repeat(121),
      ])
    ).rows.length,
    0,
  );
  const page1 = (
    await db.query(
      "select slug from public.search_catalog('', null, null) limit 12",
    )
  ).rows;
  const page2 = (
    await db.query(
      "select slug from public.search_catalog('', null, null) limit 12 offset 12",
    )
  ).rows;
  assert.equal(new Set([...page1, ...page2].map((r) => r.slug)).size, 24);
  for (const [sql, expected] of [
    [
      "select slug from public.search_catalog('needlecatalog', null, null)",
      "published_profiles_document_idx",
    ],
    [
      "select slug from public.search_catalog('', 'haifa', 'beauty')",
      "published_service_cities_idx",
    ],
    [
      "select slug from public.search_catalog('', null, null) limit 12",
      "published_profiles_order_idx",
    ],
  ]) {
    const plan = await db.query(`explain (analyze, format json) ${sql}`);
    assert.ok(
      JSON.stringify(plan.rows).includes(expected),
      `Expected query plan to use ${expected}`,
    );
    console.log(`Query plan: ${expected} PASS`);
  }
  // Category names count as text: «ремонт компьютеров» finds the category
  // even when the master's own text never says so; Russian endings vary.
  await db.exec("reset role");
  await db.exec(
    "update public.published_profiles set category_code='computer-repair' where slug='catalog-2'",
  );
  await db.exec("set role anon");
  for (const query of [
    "ремонт компьютеров",
    "Ремонт компьютера",
    "компьютеры мастер 2",
    "תיקון מחשבים",
  ]) {
    const found = await db.query(
      "select slug from public.search_catalog($1, null, null)",
      [query],
    );
    assert.deepEqual(found.rows, [{ slug: "catalog-2" }], query);
  }
  await db.exec("reset role");
  await db.exec(
    "update public.categories set name_ru='Починка ПК' where code='computer-repair'",
  );
  await db.exec("set role anon");
  assert.deepEqual(
    (
      await db.query(
        "select slug from public.search_catalog('починка', null, null)",
      )
    ).rows,
    [{ slug: "catalog-2" }],
  );
  // A master whose name and category say nothing is found by the description,
  // a service, a caption, other words for a trade, and a misspelled word.
  await db.exec("reset role");
  await db.exec(`
    update public.published_profiles set description='Делаю всё сам. Сантехник, стаж 10 лет' where slug='catalog-3';
    update public.published_profiles set category_code='plumbing', service_city_codes=array['jerusalem'] where slug='catalog-4';
    update public.published_profiles set category_code='plumbing', published_at=now()-interval '9 days' where slug='catalog-5';
    insert into public.product_assets(id,profile_id,object_path,byte_size,width,height)
      select '00000000-0000-4000-8000-000000000006',id,'00000000-0000-4000-8000-000000000006.webp',1,1,1 from public.profiles where slug='catalog-6';
    insert into public.published_products(id,profile_slug,asset_id,name,description,price_agorot,position)
      values('00000000-0000-4000-8000-000000000007','catalog-6','00000000-0000-4000-8000-000000000006','Замена бойлера','Тёплая вода',100,0);
  `);
  await db.exec("set role anon");
  const slugs = async (text, city = null, near = null) =>
    (
      await db.query(
        "select slug from public.search_catalog_ranked($1,$2,null,null,$3)",
        [text, city, near],
      )
    ).rows.map((row) => row.slug);
  // Trade first (nearest city first, not newest first), mentions after.
  assert.deepEqual(await slugs("сантехник", null, "haifa"), [
    "catalog-5",
    "catalog-4",
    "catalog-3",
  ]);
  assert.deepEqual(await slugs("сантехник", null, "jerusalem"), [
    "catalog-4",
    "catalog-5",
    "catalog-3",
  ]);
  assert.deepEqual(await slugs("сантехник", "jerusalem"), ["catalog-4"]);
  for (const query of [
    "Ищу хорошего сантехника, срочно!",
    "сантехники",
    "услуги сантехника недорого",
  ])
    assert.equal((await slugs(query)).length, 3, query);
  for (const query of ["водопроводчик", "אינסטלטור", "plumber", "засор"])
    assert.equal((await slugs(query)).length, 2, query);
  for (const query of ["бойлер", "замена бойлеров", "теплая"])
    assert.deepEqual(await slugs(query), ["catalog-6"], query);
  // Short words match from the start of a word: no «тату» inside «статус».
  assert.deepEqual(await slugs("техн"), []);
  const correction = async (text) =>
    (
      await db.query("select public.catalog_search_correction($1) as fixed", [
        text,
      ])
    ).rows[0].fixed;
  assert.equal(await correction("сантехнк"), "сантехник");
  assert.equal(await correction("срочно сонтехник 100%"), "сантехник 100%");
  // Known trades and unrelated words are not replaced.
  for (const query of ["сантехник", "стоматолог", "абракадабра", "%", ""])
    assert.equal(await correction(query), null, query);
  // Photography categories are found by name and by other words, RU and HE.
  await db.exec("reset role");
  await db.exec(
    "update public.published_profiles set category_code='food-photography', extra_category_codes=array['jewelry-photography'] where slug='catalog-7'",
  );
  await db.exec("set role anon");
  for (const query of [
    "Фуд-фотография",
    "фудфотограф",
    "צילום מזון",
    "фотография ювелирных изделий",
    "צילום תכשיטים",
  ])
    assert.deepEqual(await slugs(query), ["catalog-7"], query);
  await db.exec("reset role");
  await db.exec(
    "delete from public.published_products where profile_slug='catalog-6'",
  );
  await db.exec("set role anon");
  assert.deepEqual(await slugs("бойлер"), []);
  console.log(
    "Descriptions, services, other words, order and misspellings: PASS",
  );
  console.log(
    "Catalog literal/multilingual search, filters, pagination and RLS: PASS (4999 snapshots)",
  );
} finally {
  await db.close();
}
