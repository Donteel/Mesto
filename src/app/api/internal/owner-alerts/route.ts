import { timingSafeEqual } from "node:crypto";
import { runOwnerAlerts } from "@/features/owner-alerts/run.server";
import { runFeedCleanup } from "@/features/feed/cleanup.server";
import {
  runQuestionNotices,
  runReviewNotices,
  runTelegramNotices,
} from "@/features/telegram/run.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
// Polled by the private worker with the same secret as chat email; also
// runs the feed photo cleanup.
export async function POST(request: Request) {
  const secret = process.env.CHAT_EMAIL_CRON_SECRET;
  if (!secret || secret.length < 32) return json({ error: "unavailable" }, 503);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  )
    return json({ error: "unauthorized" }, 401);
  // Feed photo cleanup shares this poll; its failure must not block alerts.
  await runFeedCleanup().catch(() =>
    console.error("Feed media cleanup requires retry"),
  );
  // People's own "new message" notices share this poll too.
  await runTelegramNotices().catch(() =>
    console.error("Telegram message notices require retry"),
  );
  await runQuestionNotices().catch(() =>
    console.error("Telegram question notices require retry"),
  );
  await runReviewNotices().catch(() =>
    console.error("Telegram review notices require retry"),
  );
  try {
    const result = await runOwnerAlerts();
    if (result.failed)
      console.error("Owner alert delivery requires retry", {
        count: result.failed,
      });
    return json(result);
  } catch {
    console.error("Owner alerts unavailable");
    return json({ error: "unavailable" }, 503);
  }
}
