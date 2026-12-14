import { timingSafeEqual } from "node:crypto";
import { runProfileReminders } from "@/features/profile-reminders/run.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
// Polled by the private worker with the same secret as chat email.
// Sends nothing unless PROFILE_REMINDERS_ENABLED=true.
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
    const result = await runProfileReminders();
    if (result.failed)
      console.error("Profile reminder delivery requires retry", {
        count: result.failed,
      });
    return json(result);
  } catch {
    console.error("Profile reminders unavailable");
    return json({ error: "unavailable" }, 503);
  }
}
