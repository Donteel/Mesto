import type { Locale } from "@/i18n/config";

const greeting: Record<Locale, string> = {
  ru: "Привет! Теперь я на Mesto, вот моя страница",
  he: "היי! עכשיו אני ב-Mesto, זה הדף שלי",
};

/** The ready message a specialist sends: a greeting and only their own page. */
export function shareMessage(locale: Locale, pageUrl: string) {
  return `${greeting[locale]}: ${pageUrl}`;
}

export function whatsappMessageUrl(locale: Locale, pageUrl: string) {
  return `https://wa.me/?text=${encodeURIComponent(shareMessage(locale, pageUrl))}`;
}

/** Telegram adds the link itself, so the text goes without it. */
export function telegramMessageUrl(locale: Locale, pageUrl: string) {
  return `https://t.me/share/url?url=${encodeURIComponent(pageUrl)}&text=${encodeURIComponent(greeting[locale])}`;
}
