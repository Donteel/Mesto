import type { Locale } from "@/i18n/config";

const zone = "Asia/Jerusalem";
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFormats = {
  ru: new Intl.DateTimeFormat("ru-RU", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }),
  he: new Intl.DateTimeFormat("he-IL", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }),
};
const dateFormats = {
  ru: new Intl.DateTimeFormat("ru-RU", {
    timeZone: zone,
    day: "numeric",
    month: "long",
    year: "numeric",
  }),
  he: new Intl.DateTimeFormat("he-IL", {
    timeZone: zone,
    day: "numeric",
    month: "long",
    year: "numeric",
  }),
};
export function chatDay(value: string) {
  return dayFormat.format(new Date(value));
}
export function chatTime(value: string, locale: Locale) {
  return timeFormats[locale].format(new Date(value));
}
export function chatDate(value: string, locale: Locale) {
  return dateFormats[locale].format(new Date(value));
}
export function chatInitials(label: string) {
  return (
    label
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => Array.from(word)[0])
      .join("")
      .toLocaleUpperCase() || "?"
  );
}
