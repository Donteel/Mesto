import { timingSafeEqual } from "node:crypto";
import { runChatEmails } from "@/features/messages/email.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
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
    const result = await runChatEmails();
    if (result.failed)
      console.error("Chat email delivery requires retry", {
        count: result.failed,
      });
    return json(result);
  } catch {
    console.error("Chat email worker unavailable");
    return json({ error: "unavailable" }, 503);
  }
}
