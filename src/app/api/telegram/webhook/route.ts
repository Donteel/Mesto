import { timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/lib/env";
import {
  isOwnerLinksCommand,
  replyToUpdate,
  telegramConfig,
  webhookSecret,
} from "@/features/owner-alerts/telegram";
import { linkCommand, linkReplies } from "@/features/telegram/notices";
import { handleLinkCommand } from "@/features/telegram/run.server";
import { readActiveReferralLinks } from "@/features/owner-alerts/run.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const empty = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

// Telegram webhook: links people's chats for message notices and answers
// the owner's commands inline in the response.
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
  // Anyone may link their own chat for message notices with /start <token>
  // (the link from the site's settings) and unlink it with /stop.
  const message = (
    update as { message?: { chat?: { id?: unknown }; text?: unknown } } | null
  )?.message;
  const chatId = message?.chat?.id;
  const command =
    typeof message?.text === "string" ? linkCommand(message.text) : null;
  if (command && typeof chatId === "number" && Number.isSafeInteger(chatId)) {
    try {
      const outcome = await handleLinkCommand(command, chatId);
      return Response.json(
        { method: "sendMessage", chat_id: chatId, text: linkReplies[outcome] },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch {
      return empty(200);
    }
  }
  const origin = getServerEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  // Referral links are admin-only: read only for the owner's own chat.
  const referrals = isOwnerLinksCommand(update, config)
    ? await readActiveReferralLinks().catch(() => [])
    : [];
  const reply = replyToUpdate(update, config, origin, referrals);
  return reply
    ? Response.json(reply, { headers: { "Cache-Control": "no-store" } })
    : empty(200);
}
