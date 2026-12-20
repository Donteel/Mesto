import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { imageStorageClient } from "@/features/uploads/storage.server";
import { reportSchema } from "@/features/feed/schema";
import {
  fail,
  feedError,
  reply,
  sameOrigin,
} from "@/features/feed/request.server";

export const runtime = "nodejs";
// Guests are told apart by a hash of their address with a salt; the address
// itself is never stored. Without FEED_REPORT_SALT the salt comes from the
// server's secret key, so it stays the same after a restart.
const salt =
  process.env.FEED_REPORT_SALT ||
  (process.env.SUPABASE_SECRET_KEY
    ? createHash("sha256")
        .update(`feed-report:${process.env.SUPABASE_SECRET_KEY}`)
        .digest("hex")
    : randomBytes(32).toString("hex"));

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("forbidden", 403);
  let payload: unknown = null;
  try {
    payload = JSON.parse((await request.text()).slice(0, 2000));
  } catch {
    return fail("invalid", 422);
  }
  const parsed = reportSchema.safeParse(payload);
  if (!parsed.success) return fail("invalid", 422);
  const report = parsed.data;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  const result = user
    ? await client.rpc("report_feed_post", {
        target_post: report.id,
        report_reason: report.reason,
        report_note: report.note,
      })
    : await imageStorageClient().rpc("report_feed_post_guest", {
        target_post: report.id,
        report_reason: report.reason,
        report_note: report.note,
        guest_key:
          "g:" +
          createHash("sha256")
            .update(salt)
            .update(
              (request.headers.get("x-forwarded-for") ?? "unknown")
                .split(",")[0]
                .trim(),
            )
            .digest("hex"),
      });
  if (result.error) return feedError(result.error.code);
  return reply({ ok: true });
}
