import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";
import type { Database } from "@/types/database";
import {
  botToken,
  renderMessageNotice,
  renderQuestionNotice,
  renderReviewNotice,
  type MessageNotice,
  type QuestionNotice,
  type ReviewNotice,
} from "./notices";

function serviceClient() {
  const env = getServerEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret?.startsWith("sb_secret_"))
    throw new Error("Telegram notices database is not configured");
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (url, init) =>
        fetch(url, { ...init, signal: AbortSignal.timeout(10_000) }),
    },
  });
}

async function send(token: string, chatId: number, text: string) {
  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(10_000),
      redirect: "error",
    },
  );
  await response.body?.cancel();
  // Never log the URL: it contains the bot token. A person who blocked the
  // bot answers 403; the notice is closed rather than retried forever.
  if (response.status === 403) return "blocked";
  if (!response.ok) throw new Error("Telegram rejected the message");
  return "sent";
}

/** Sends due "new message" notices to people who connected Telegram. */
export async function runTelegramNotices() {
  const token = botToken(process.env);
  if (!token) return { sent: 0, failed: 0 };
  const client = serviceClient();
  const origin = getServerEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const claimed = await client.rpc("claim_telegram_notifications");
  if (claimed.error) throw new Error("Telegram notice claim unavailable");
  let sent = 0;
  let failed = 0;
  for (const notice of (claimed.data ?? []) as MessageNotice[]) {
    try {
      const result = await send(
        token,
        notice.chat_id,
        renderMessageNotice(notice, origin),
      );
      if (result === "blocked")
        await client.rpc("telegram_unlink_chat", { chat: notice.chat_id });
    } catch {
      failed++;
      continue;
    }
    sent++;
    await client.rpc("finish_telegram_notification", {
      notification_id: notice.id,
    });
  }
  return { sent, failed };
}

/** Tells masters about new questions in their categories, once a day at most. */
export async function runQuestionNotices() {
  const token = botToken(process.env);
  if (!token) return { sent: 0, failed: 0 };
  const client = serviceClient();
  const origin = getServerEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const claimed = await client.rpc("claim_question_notices");
  if (claimed.error) throw new Error("Question notice claim unavailable");
  let sent = 0;
  let failed = 0;
  for (const notice of (claimed.data ?? []) as QuestionNotice[]) {
    try {
      const text = renderQuestionNotice(notice, origin);
      if (text && (await send(token, notice.chat_id, text)) === "blocked")
        await client.rpc("telegram_unlink_chat", { chat: notice.chat_id });
    } catch {
      failed++;
      continue;
    }
    sent++;
    await client.rpc("finish_question_notices", {
      notice_ids: notice.notice_ids,
    });
  }
  return { sent, failed };
}

/** New reviews for masters and replies for the people who wrote them. */
export async function runReviewNotices() {
  const token = botToken(process.env);
  if (!token) return { sent: 0, failed: 0 };
  const client = serviceClient();
  const origin = getServerEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const claimed = await client.rpc("claim_review_notices", {
    by_telegram: true,
  });
  if (claimed.error) throw new Error("Review notice claim unavailable");
  let sent = 0;
  let failed = 0;
  for (const notice of (claimed.data ?? []) as ReviewNotice[]) {
    try {
      const text = renderReviewNotice(notice, origin);
      if ((await send(token, notice.chat_id, text)) === "blocked") {
        // Not finished: without a linked chat the email job takes it over.
        await client.rpc("telegram_unlink_chat", { chat: notice.chat_id });
        continue;
      }
    } catch {
      failed++;
      continue;
    }
    sent++;
    await client.rpc("finish_review_notice", { notice_id: notice.id });
  }
  return { sent, failed };
}

/** Links or unlinks a chat from the bot webhook. */
export async function handleLinkCommand(
  command: { kind: "start"; token: string } | { kind: "stop" },
  chatId: number,
) {
  const client = serviceClient();
  if (command.kind === "stop") {
    const result = await client.rpc("telegram_unlink_chat", { chat: chatId });
    if (result.error) throw new Error("Telegram unlink unavailable");
    return "stopped" as const;
  }
  const result = await client.rpc("telegram_link_chat", {
    link_token: command.token,
    chat: chatId,
  });
  if (result.error) throw new Error("Telegram link unavailable");
  return result.data ? ("linked" as const) : ("invalid" as const);
}
