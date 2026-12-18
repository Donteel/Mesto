import type { Locale } from "@/i18n/config";

/** Language-neutral landing for specialists; the proxy picks ru or he. */
export function mastersInviteUrl(origin: string) {
  return `${new URL(origin).origin}/masters`;
}

/**
 * The ready message a specialist sends to friends: their own page (when it is
 * visible) and an invitation to open a free page on Mesto.
 */
export function inviteMessage(
  locale: Locale,
  mastersUrl: string,
  pageUrl: string | null,
) {
  if (locale === "he")
    return pageUrl
      ? `היי! עכשיו אני ב-Mesto, זה הדף שלי: ${pageUrl}\nגם אתם נותנים שירותים? אפשר לפתוח דף ב-Mesto בחינם: ${mastersUrl}`
      : `היי! מכירים את Mesto? דפים בחינם לבעלי מקצוע בישראל, עם תמונות עבודות, מחירים ו-WhatsApp. אפשר לפתוח דף כאן: ${mastersUrl}`;
  return pageUrl
    ? `Привет! Теперь я на Mesto, вот моя страница: ${pageUrl}\nЕсли ты тоже мастер, сделай свою страницу бесплатно: ${mastersUrl}`
    : `Привет! Знаешь про Mesto? Бесплатные страницы для мастеров в Израиле: фото работ, цены, кнопка WhatsApp. Сделать свою можно тут: ${mastersUrl}`;
}

export function whatsappInviteUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Telegram puts the link above the text, so the link goes separately. */
export function telegramInviteUrl(url: string, text: string) {
  const rest = text.replace(url, "").replace(/[:\s]+$/, "");
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(rest)}`;
}

type InviteBrowser = {
  share?: (data: ShareData) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};

export async function shareInvite(
  text: string,
  browser: InviteBrowser,
  preferCopy = false,
): Promise<"shared" | "copied" | "cancelled" | "manual"> {
  if (browser.share && !preferCopy) {
    try {
      await browser.share({ title: "Mesto", text });
      return "shared";
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "name" in error &&
        error.name === "AbortError"
      )
        return "cancelled";
    }
  }
  try {
    if (!browser.clipboard) return "manual";
    await browser.clipboard.writeText(text);
    return "copied";
  } catch {
    return "manual";
  }
}
