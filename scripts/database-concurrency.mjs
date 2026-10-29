import { randomUUID } from "node:crypto";
import pg from "pg";

// Only called by the loopback-only runner, on disposable Supabase.
export async function testConcurrentProfileCreation(db, connectionString) {
  const userId = randomUUID();
  const slug = `race-${randomUUID()}`;
  await db.query("insert into auth.users(id, email) values ($1, $2)", [
    userId,
    `${userId}@mesto.test`,
  ]);
  try {
    const create = async (suffix) => {
      const client = new pg.Client({ connectionString });
      try {
        await client.connect();
        await client.query("begin");
        await client.query("set local lock_timeout = '5s'");
        await client.query("set local statement_timeout = '10s'");
        await client.query("set local role authenticated");
        await client.query(
          "select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)",
          [userId, JSON.stringify({ sub: userId, role: "authenticated" })],
        );
        await client.query("insert into public.profiles(slug) values ($1)", [
          `${slug}-${suffix}`,
        ]);
        await client.query("commit");
        return "created";
      } catch (error) {
        await client.query("rollback").catch(() => {});
        return error.code;
      } finally {
        await client.end();
      }
    };
    const results = await Promise.all([create("a"), create("b")]);
    const { rows } = await db.query(
      "select count(*)::int as count from public.profiles where owner_id = $1",
      [userId],
    );
    if (
      results.filter((value) => value === "created").length !== 1 ||
      results.filter((value) => value === "23505").length !== 1 ||
      rows[0].count !== 1
    ) {
      throw new Error("Concurrent profile creation test failed");
    }
    console.log("Two-connection profile creation race: PASS");
  } finally {
    await db.query("delete from auth.users where id = $1", [userId]);
  }
}
