import type { Locale } from "@/i18n/config";

/** Android's engine has no RelativeTimeFormat, so short ages are ours. */
export function age(iso: string, locale: Locale, now = new Date()) {
  const date = new Date(iso);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  const ru = locale === "ru";
  if (minutes < 1) return ru ? "только что" : "עכשיו";
  if (minutes < 60) return ru ? `${minutes} мин. назад` : `לפני ${minutes} דק׳`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return ru ? `${hours} ч. назад` : `לפני ${hours} שע׳`;
  return new Intl.DateTimeFormat(ru ? "ru-RU" : "he-IL", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "long",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  }).format(date);
}

/** 28.12.2026, in Israel. */
export function shortDate(value: string) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jerusalem",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(value));
  return day.split("-").reverse().join(".");
}
