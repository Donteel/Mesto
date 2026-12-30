import { chatMessages } from "@/features/messages/messages";
import type { Locale } from "@/i18n/config";

/** The database's refusal in words of the chat. */
export function chatError(code: string | undefined, locale: Locale) {
  const t = chatMessages[locale];
  switch (code) {
    case "P0001":
      return t.rate;
    case "P0002":
      return t.missing;
    case "42501":
      return t.otherBlocked;
    case "22P02":
    case "23505":
    case "23514":
      return t.invalid;
    default:
      return t.unavailable;
  }
}
