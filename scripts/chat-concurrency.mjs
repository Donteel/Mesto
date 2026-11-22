import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import pg from "pg";

export async function testConcurrentChat(connectionString) {
  const url = new URL(connectionString);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    throw new Error("Chat concurrency tests require local PostgreSQL");
  const admin = new pg.Client({ connectionString });
  const clients = [];
  const owner = randomUUID(),
    customer = randomUUID(),
    profile = randomUUID(),
    nonce = randomUUID(),
    slug = "chat-race-" + randomUUID().slice(0, 8);
  async function actorQuery(client, actor, sql, args) {
    await client.query("begin");
    try {
      await client.query("set local role authenticated");
      await client.query("select set_config('request.jwt.claim.sub',$1,true)", [
        actor,
      ]);
      const result = await client.query(sql, args);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  }
  try {
    await admin.connect();
    await admin.query(
      "insert into auth.users(id,email) values($1,$2),($3,$4)",
      [
        owner,
        slug + "-owner@mesto.test",
        customer,
        slug + "-client@mesto.test",
      ],
    );
    await admin.query(
      "insert into public.profiles(id,owner_id,slug,display_name,description,city_code,category_code) values($1,$2,$3,'Concurrency fixture','Temporary test','haifa','beauty')",
      [profile, owner, slug],
    );
    await actorQuery(admin, owner, "select public.publish_profile(1)", []);
    const thread = (
      await actorQuery(
        admin,
        customer,
        "select public.start_chat($1,'Client','Initial',$2) as id",
        [slug, nonce],
      )
    ).rows[0].id;
    for (let i = 0; i < 12; i++) {
      const client = new pg.Client({ connectionString });
      clients.push(client);
      await client.connect();
    }
    const retries = await Promise.all(
      clients
        .slice(0, 2)
        .map((client) =>
          actorQuery(
            client,
            customer,
            "select public.start_chat($1,'Client','Initial',$2) as id",
            [slug, nonce],
          ),
        ),
    );
    for (const result of retries) assert.equal(result.rows[0].id, thread);
    assert.equal(
      Number(
        (
          await admin.query(
            "select count(*) from public.chat_messages where thread_id=$1",
            [thread],
          )
        ).rows[0].count,
      ),
      1,
    );
    const results = await Promise.all(
      clients.map(async (client) => {
        try {
          await actorQuery(
            client,
            customer,
            "select public.send_chat_message($1,'Concurrent message',$2)",
            [thread, randomUUID()],
          );
          return "ok";
        } catch (error) {
          return error.code;
        }
      }),
    );
    assert.equal(results.filter((value) => value === "ok").length, 9);
    assert.equal(results.filter((value) => value === "P0001").length, 3);
    assert.equal(
      Number(
        (
          await admin.query(
            "select count(*) from public.chat_messages where thread_id=$1",
            [thread],
          )
        ).rows[0].count,
      ),
      10,
    );
    console.log("Concurrent chat retries and per-user send limits: PASS");
    await admin.query(
      "update auth.users set email_confirmed_at=now() where id=$1",
      [owner],
    );
    await admin.query(
      "update public.chat_email_notifications set due_at=now()-interval '1 second' where thread_id=$1",
      [thread],
    );
    const claims = await Promise.all(
      clients.map(async (client) => {
        await client.query("begin");
        try {
          await client.query("set local role service_role");
          const claimed = await client.query(
            "select * from public.claim_chat_email()",
          );
          await client.query("commit");
          return claimed.rows;
        } catch (error) {
          await client.query("rollback");
          throw error;
        }
      }),
    );
    const jobs = claims.flat();
    assert.equal(
      jobs.length,
      1,
      "only one concurrent worker may claim the unread episode",
    );
    assert.equal(jobs[0].thread_id, thread);
    assert.equal(jobs[0].recipient_email, slug + "-owner@mesto.test");
    console.log("Concurrent chat email claims across 12 workers: PASS");
  } finally {
    await Promise.allSettled(clients.map((client) => client.end()));
    try {
      await admin.query("delete from auth.users where id=any($1::uuid[])", [
        [owner, customer],
      ]);
    } finally {
      await admin.end();
    }
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    await testConcurrentChat(
      process.env.TEST_DATABASE_URL ||
        "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    );
  } catch {
    console.error("Chat concurrency test failed");
    process.exitCode = 1;
  }
}
