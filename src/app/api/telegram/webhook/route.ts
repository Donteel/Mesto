import { timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/lib/env";
import {
  replyToUpdate,
  telegramConfig,
  webhookSecret,
} from "@/features/owner-alerts/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const empty = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

// Telegram webhook: answers the owner's commands inline in the response.
// Messages from any other chat are ignored.
export async function POST(request: Request) {
  let config;
  try {
    config = telegramConfig(process.env);
  } catch {
    return empty(503);
  }
  if (!config) return empty(404);
  const received = Buffer.from(
    request.headers.get("x-telegram-bot-api-secret-token") ?? "",
  );
  const expected = Buffer.from(await webhookSecret(config.token));
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  )
    return empty(401);
  if (Number(request.headers.get("content-length") ?? 0) > 65536)
    return empty(413);
  let update: unknown;
  try {
    update = await request.json();
  } catch {
    return empty(200);
  }
  const origin = getServerEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const reply = replyToUpdate(update, config, origin);
  return reply
    ? Response.json(reply, { headers: { "Cache-Control": "no-store" } })
    : empty(200);
}
