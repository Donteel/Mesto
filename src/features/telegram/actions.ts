"use server";

import { revalidatePath } from "next/cache";
import { isLocale, type Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { botUsername } from "./notices";

/** A one-time link that opens the bot and connects this account's chat. */
export async function connectTelegram(locale: Locale) {
  if (!isLocale(locale)) return null;
  try {
    const client = await createClient(locale);
    const result = await client.rpc("create_telegram_link_token");
    if (result.error || !result.data) return null;
    return `https://t.me/${botUsername(process.env)}?start=${result.data}`;
  } catch {
    return null;
  }
}

export async function setQuestionNotices(locale: Locale, enabled: boolean) {
  if (!isLocale(locale) || typeof enabled !== "boolean") return false;
  try {
    const client = await createClient(locale);
    const result = await client.rpc("set_telegram_question_notices", {
      enabled,
    });
    if (result.error) return false;
    revalidatePath(`/${locale}/settings`);
    return true;
  } catch {
    return false;
  }
}

export async function disconnectTelegram(locale: Locale) {
  if (!isLocale(locale)) return false;
  try {
    const client = await createClient(locale);
    const result = await client.rpc("unlink_telegram");
    if (result.error) return false;
    revalidatePath(`/${locale}/settings`);
    return true;
  } catch {
    return false;
  }
}
