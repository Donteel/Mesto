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
      // The «Команда Mesto» system account is created by a migration.
      "select exists(select 1 from public.profiles) or exists(select 1 from auth.users where id <> '00000000-0000-4000-a000-00000000e570') as occupied",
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
      } else if (name === "20261117000300_bilingual_news.sql") {
        await db.exec(`insert into public.news_posts(id,title,body) values('d2000000-0000-4000-8000-000000000001','Legacy draft','Private legacy text');
        insert into public.published_news(id,title,body) values('d2000000-0000-4000-8000-000000000001','Legacy snapshot','Published legacy text');
        create temporary table legacy_news_before as select to_jsonb(p) as row from public.published_news p;`);
        await apply();
        await db.exec(`do $$begin
          if not exists(select 1 from public.published_news p join legacy_news_before b on (to_jsonb(p)-'title_he'-'body_he')=b.row where p.title_he='' and p.body_he='') then raise exception 'Legacy snapshot changed during bilingual migration';end if;
          if not exists(select 1 from public.news_posts where title='Legacy draft' and body='Private legacy text' and title_he='' and body_he='') then raise exception 'Legacy draft lost';end if;
        end$$;
        delete from public.news_posts where id='d2000000-0000-4000-8000-000000000001';
        drop table legacy_news_before;`);
        console.log(
          "Bilingual migration preserves independent legacy snapshots: PASS",
        );
      } else await apply();
      console.log(`Applied ${name}`);
    }
    await db.exec(await read("supabase/seed.sql"));
    await db.exec(await read("supabase/seed.sql"));
    console.log("Reference seed replay: PASS");
  }

  await db[integration ? "query" : "exec"](
    await read("tests/database/profile-sections.sql"),
  );
  console.log("Independent profile section saves and public snapshots: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/profile-fields.sql"),
  );
  console.log(
    "Profile fields: extra categories, by appointment, second about: PASS",
  );
  await db[integration ? "query" : "exec"](
    await read("tests/database/telegram-notifications.sql"),
  );
  console.log(
    "Telegram notices: linking, one per conversation, unread only: PASS",
  );
  await db[integration ? "query" : "exec"](
    await read("tests/database/admin-profile-editing.sql"),
  );
  console.log("Admin editing of any profile, scoped to administrators: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/admin-create-profile.sql"),
  );
  console.log("Admin creates a page for a registered account: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/admin-users.sql"),
  );
  console.log("Admin users list: one row per account, statuses, counts: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/staff-roles.sql"),
  );
  console.log("Staff roles: admin grants, editor and moderator scopes: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/questions.sql"),
  );
  console.log("Questions and answers: review, masters, privacy: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/question-notices.sql"),
  );
  console.log("Question notices: categories, daily limit, opt-out: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/master-feed.sql"),
  );
  console.log(
    "Masters' feed: limits, visibility, likes, reports, moderation: PASS",
  );
  await db[integration ? "query" : "exec"](
    await read("tests/database/photo-albums.sql"),
  );
  console.log("Photo albums, captions on upload and the wall album: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/question-emails.sql"),
  );
  console.log(
    "Question emails: published, each answer, confirmed asker only: PASS",
  );
  await db[integration ? "query" : "exec"](
    await read("tests/database/account-identity.sql"),
  );
  console.log(
    "Account identity ownership, revisions, avatars and chat privacy: PASS",
  );
  await db[integration ? "query" : "exec"](
    await read("tests/database/user-consents.sql"),
  );
  console.log("Sign-up consent log, newsletter opt-in and unsubscribe: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/profile-reminders.sql"),
  );
  console.log("One-time reminder for unpublished pages: PASS");
  await db[integration ? "query" : "exec"](
    await read("tests/database/referral-links.sql"),
  );
  console.log(
    "Referral links: visits, sign-ups, activity, admin-only access: PASS",
  );
  await db[integration ? "query" : "exec"](
    await read("tests/database/site-banners.sql"),
  );
  console.log("Site banners: admin-only, live dates, links, counters: PASS");
  const deletionSql = await read("tests/database/account-deletion.sql");
  const deletionResults = integration
    ? await db.query(deletionSql)
    : await db.exec(deletionSql);
  const deletionSummary = deletionResults.find(
    (r) => r.rows?.[0]?.deletion_passed !== undefined,
  );
  if (!deletionSummary || deletionSummary.rows[0].deletion_passed < 20)
    throw new Error("Account deletion checks incomplete");
  console.log(
    `${deletionSummary.rows[0].deletion_passed} account deletion cascade assertions: PASS`,
  );
  await db[integration ? "query" : "exec"](
    await read("tests/database/profile-setup.sql"),
  );
  console.log(
    "Profile setup defaults, progress, revisions, ownership and visibility: PASS",
  );
  const emailResults = await db[integration ? "query" : "exec"](
    await read("tests/database/chat-email.sql"),
  );
  const emailSummary = emailResults.find(
    (r) => r.rows?.[0]?.email_passed !== undefined,
  );
  if (!emailSummary || emailSummary.rows[0].email_passed < 30)
    throw new Error("Chat email checks incomplete");
  console.log(
    `${emailSummary.rows[0].email_passed} chat email assertions: PASS`,
  );
  const attachmentSql = await read("tests/database/chat-products.sql");
  const attachmentResults = integration
    ? await db.query(attachmentSql)
    : await db.exec(attachmentSql);
  const attachmentSummary = attachmentResults.find(
    (r) => r.rows?.[0]?.attachments_passed !== undefined,
  );
  if (!attachmentSummary || attachmentSummary.rows[0].attachments_passed < 14)
    throw new Error("Attachment checks incomplete");
  console.log(
    `${attachmentSummary.rows[0].attachments_passed} product attachment assertions: PASS`,
  );
  const categorySql = await read("tests/database/categories-security.sql");
  const categoryResults = integration
    ? await db.query(categorySql)
    : await db.exec(categorySql);
  const categorySummary = categoryResults.find(
    (result) => result.rows?.[0]?.categories_passed !== undefined,
  );
  if (!categorySummary || categorySummary.rows[0].categories_passed < 20)
    throw new Error("Category security checks incomplete");
  console.log(
    `${categorySummary.rows[0].categories_passed} category security assertions: PASS`,
  );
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
  if (!newsSummary || newsSummary.rows[0].news_passed < 44)
    throw new Error("News security checks incomplete");
  console.log(
    `${newsSummary.rows[0].news_passed} news security assertions: PASS`,
  );
  const editorResults = await db[integration ? "query" : "exec"](
    await read("tests/database/news-editor.sql"),
  );
  const editorSummary = editorResults.find(
    (r) => r.rows?.[0]?.news_editor_passed !== undefined,
  );
  if (!editorSummary || editorSummary.rows[0].news_editor_passed < 25)
    throw new Error("News editor checks incomplete");
  console.log(
    `${editorSummary.rows[0].news_editor_passed} news editor assertions: PASS`,
  );
  const teamNewsResults = await db[integration ? "query" : "exec"](
    await read("tests/database/team-news.sql"),
  );
  const teamNewsSummary = teamNewsResults.find(
    (r) => r.rows?.[0]?.team_news_passed !== undefined,
  );
  if (!teamNewsSummary || teamNewsSummary.rows[0].team_news_passed < 12)
    throw new Error("Team news checks incomplete");
  console.log(
    `${teamNewsSummary.rows[0].team_news_passed} team news assertions: PASS`,
  );
  const analyticsSql = await read("tests/database/analytics-security.sql");
  const analyticsResults = integration
    ? await db.query(analyticsSql)
    : await db.exec(analyticsSql);
  const analyticsSummary = analyticsResults.find(
    (result) => result.rows?.[0]?.analytics_passed !== undefined,
  );
  if (!analyticsSummary || analyticsSummary.rows[0].analytics_passed < 24)
    throw new Error("Analytics security checks incomplete");
  console.log(
    `${analyticsSummary.rows[0].analytics_passed} analytics assertions: PASS`,
  );
  const teamSql = await read("tests/database/team-chat.sql");
  const teamResults = integration
    ? await db.query(teamSql)
    : await db.exec(teamSql);
  const teamSummary = teamResults.find(
    (result) => result.rows?.[0]?.team_passed !== undefined,
  );
  if (!teamSummary || teamSummary.rows[0].team_passed < 44)
    throw new Error(
      `Team chat and weekly report checks incomplete: ${teamSummary?.rows[0].team_passed}`,
    );
  console.log(
    `${teamSummary.rows[0].team_passed} team chat and weekly report assertions: PASS`,
  );
  const ownerSql = await read("tests/database/owner-alerts.sql");
  const ownerResults = integration
    ? await db.query(ownerSql)
    : await db.exec(ownerSql);
  const ownerSummary = ownerResults.find(
    (result) => result.rows?.[0]?.owner_passed !== undefined,
  );
  if (!ownerSummary || ownerSummary.rows[0].owner_passed < 25)
    throw new Error("Owner alert checks incomplete");
  console.log(
    `${ownerSummary.rows[0].owner_passed} owner alert assertions: PASS`,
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
