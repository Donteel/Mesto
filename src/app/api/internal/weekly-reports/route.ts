import { timingSafeEqual } from "node:crypto";
import { runWeeklyReports } from "@/features/weekly-reports/run.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
// Polled by the private worker with the same secret as chat email.
// Sends nothing unless WEEKLY_REPORTS_ENABLED=true.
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
  try {
    const result = await runWeeklyReports();
    if (result.failed)
      console.error("Weekly report delivery requires retry", {
        count: result.failed,
      });
    return json(result);
  } catch {
    console.error("Weekly reports unavailable");
    return json({ error: "unavailable" }, 503);
  }
}
