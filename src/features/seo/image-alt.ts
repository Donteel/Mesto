import type { Locale } from "../../i18n/config";

// Text alternatives for pictures of masters shown outside their own page. They
// say what the picture is and whose, in the page's language.

/** A master's profile photo on a card, in a post or next to an answer. */
export const avatarAlt = (locale: Locale, name: string) =>
  `${locale === "he" ? "תמונת פרופיל" : "Аватар"}: ${name}`;

/** One of the first works in the strip on a master's card. */
export const workPreviewAlt = (
  locale: Locale,
  kind: "image" | "video",
  number: number,
  name: string,
) => {
  const label =
    locale === "he"
      ? kind === "video"
        ? "סרטון עבודה"
        : "תמונת עבודה"
      : kind === "video"
        ? "Видео работы"
        : "Фото работы";
  return `${label} ${number} — ${name}`;
};

/** A picture inside a news post whose author left its description empty. */
export const newsImageAlt = (locale: Locale, title: string) =>
  locale === "he" ? `תמונה לכתבה: ${title}` : `Иллюстрация к новости: ${title}`;
