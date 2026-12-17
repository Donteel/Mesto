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
  console.log(
    "Catalog literal/multilingual search, filters, pagination and RLS: PASS (4999 snapshots)",
  );
} finally {
  await db.close();
}
