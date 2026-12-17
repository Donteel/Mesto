import type { Locale } from "@/i18n/config";

/** Greeting a client sends from a master's page, so the master sees the visit came from Mesto. */
export const whatsappGreeting: Record<Locale, string> = {
  ru: "Здравствуйте! Нашёл вас на Mesto (mesto-dev.com). Хочу уточнить по вашим услугам.",
  he: "שלום! מצאתי אותך ב-Mesto (mesto-dev.com). אשמח לפרטים על השירותים שלך.",
};

/** wa.me chat link with the greeting in the page language. `whatsapp` is stored as +972... */
export function whatsappContactUrl(whatsapp: string, locale: Locale) {
  const number = whatsapp.replace(/\D/g, "");
  return `https://wa.me/${number}?text=${encodeURIComponent(whatsappGreeting[locale])}`;
}
