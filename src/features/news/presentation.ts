import type { Locale } from "@/i18n/config";
export function localizeNews<
  T extends { title: string; body: string; title_he: string; body_he: string },
>(post: T, locale: Locale) {
  const { title_he, body_he, ...row } = post;
  return {
    ...row,
    title: locale === "he" && title_he.trim() ? title_he : row.title,
    body: locale === "he" && body_he.trim() ? body_he : row.body,
  };
}
