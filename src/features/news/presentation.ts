import type { Locale } from "@/i18n/config";
export function localizeNews<
  T extends {
    title: string;
    body: string;
    title_he: string;
    body_he: string;
    document_ru?: unknown;
    document_he?: unknown;
  },
>(post: T, locale: Locale) {
  const { title_he, body_he, document_ru, document_he, ...row } = post;
  return {
    ...row,
    title: locale === "he" && title_he.trim() ? title_he : row.title,
    body: locale === "he" && body_he.trim() ? body_he : row.body,
    ...("document_ru" in post
      ? {
          document:
            locale === "he" && body_he.trim() ? document_he : document_ru,
        }
      : {}),
  };
}
