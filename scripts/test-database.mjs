import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import pg from "pg";
import { testServiceAreaMigration } from "./service-area-migration-test.mjs";
import { testConcurrentProfileCreation } from "./database-concurrency.mjs";
import { testConcurrentChat } from "./chat-concurrency.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const integration = process.argv.includes("--supabase");
let db;

try {
  if (integration) {
    const connectionString = process.env.TEST_DATABASE_URL;
    if (!connectionString)
      throw new Error(
        "TEST_DATABASE_URL is required for the disposable local Supabase test database",
      );
    const url = new URL(connectionString);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      throw new Error(
        "Database tests only accept a disposable loopback database",
      );
    }
    db = new pg.Client({ connectionString });
    await db.connect();
    const existing = await db.query(
      "select exists(select 1 from public.profiles) or exists(select 1 from auth.users) as occupied",
    );
    if (existing.rows[0].occupied)
      throw new Error(
        "SQL integration tests require an empty disposable database. Existing accounts or profiles detected; no test SQL was run.",
      );
  } else {
    db = new PGlite({ extensions: { pg_trgm } });
    await db.exec(await read("tests/database/bootstrap.sql"));
    const migrations = (await readdir(new URL("supabase/migrations/", root)))
      .filter((name) => name.endsWith(".sql"))
      .sort();
    for (const name of migrations) {
      const apply = async () =>
        db.exec(await read(`supabase/migrations/${name}`));
      if (name === "20261101000100_service_area_only.sql") {
        await db.exec(await read("supabase/seed.sql"));
        await testServiceAreaMigration(db, apply);
      } else await apply();
      console.log(`Applied ${name}`);
    }
    await db.exec(await read("supabase/seed.sql"));
    await db.exec(await read("supabase/seed.sql"));
    console.log("Reference seed replay: PASS");
  }

  const sql = await read("tests/database/security.sql");
  const productResults = integration
    ? await db.query(await read("tests/database/products-security.sql"))
    : await db.exec(await read("tests/database/products-security.sql"));
  const productSummary = productResults.find(
    (result) => result.rows?.[0]?.products_passed !== undefined,
  );
  if (!productSummary || productSummary.rows[0].products_passed < 20)
    throw new Error("Product security checks incomplete");
  console.log(
    `${productSummary.rows[0].products_passed} product security assertions: PASS`,
  );
  const results = integration ? await db.query(sql) : await db.exec(sql);
  const summary = results.find(
    (result) => result.rows?.[0]?.passed !== undefined,
  );
  if (!summary || summary.rows[0].passed < 50)
    throw new Error("Security test summary is missing or incomplete");
  console.log(
    `${summary.rows[0].passed} SQL security assertions: PASS (${integration ? "local Supabase" : "PGlite with Auth/Storage fixtures"})`,
  );
  const worksSql = await read("tests/database/works-security.sql");
  const worksResults = integration
    ? await db.query(worksSql)
    : await db.exec(worksSql);
  const worksSummary = worksResults.find(
    (result) => result.rows?.[0]?.portfolio_passed !== undefined,
  );
  if (!worksSummary || worksSummary.rows[0].portfolio_passed < 20)
    throw new Error("Portfolio security checks incomplete");
  console.log(
    `${worksSummary.rows[0].portfolio_passed} portfolio security assertions: PASS`,
  );
  const chatSql = await read("tests/database/chat-security.sql");
  const chatResults = integration
    ? await db.query(chatSql)
    : await db.exec(chatSql);
  const chatSummary = chatResults.find(
    (result) => result.rows?.[0]?.chat_passed !== undefined,
  );
  if (!chatSummary || chatSummary.rows[0].chat_passed < 30)
    throw new Error("Chat security checks incomplete");
  console.log(
    `${chatSummary.rows[0].chat_passed} chat security assertions: PASS`,
  );
  const areaSql = await read("tests/database/service-areas.sql");
  const areaResults = integration
    ? await db.query(areaSql)
    : await db.exec(areaSql);
  const areaSummary = areaResults.find(
    (result) => result.rows?.[0]?.areas_passed !== undefined,
  );
  if (!areaSummary || areaSummary.rows[0].areas_passed < 25)
    throw new Error("Service area checks incomplete");
  console.log(
    `${areaSummary.rows[0].areas_passed} service area assertions: PASS`,
  );
  const hoursSql = await read("tests/database/working-hours.sql");
  const hoursResults = integration
    ? await db.query(hoursSql)
    : await db.exec(hoursSql);
  const hoursSummary = hoursResults.find(
    (result) => result.rows?.[0]?.hours_passed !== undefined,
  );
  if (!hoursSummary || hoursSummary.rows[0].hours_passed < 15)
    throw new Error("Working hours checks incomplete");
  console.log(
    `${hoursSummary.rows[0].hours_passed} working hours assertions: PASS`,
  );
  const newsSql = await read("tests/database/news-security.sql");
  const newsResults = integration
    ? await db.query(newsSql)
    : await db.exec(newsSql);
  const newsSummary = newsResults.find(
    (result) => result.rows?.[0]?.news_passed !== undefined,
  );
  if (!newsSummary || newsSummary.rows[0].news_passed < 30)
    throw new Error("News security checks incomplete");
  console.log(
    `${newsSummary.rows[0].news_passed} news security assertions: PASS`,
  );
  if (integration)
    await testConcurrentProfileCreation(db, process.env.TEST_DATABASE_URL);
  if (integration) await testConcurrentChat(process.env.TEST_DATABASE_URL);
} catch (error) {
  // Do not print connection strings or SQL fixture data.
  console.error(
    error instanceof Error ? error.message : "Database tests failed",
  );
  process.exitCode = 1;
} finally {
  if (db) {
    if (integration) await db.end();
    else await db.close();
  }
}
