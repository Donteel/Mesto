import type { Locale } from "@/i18n/config";

const HEBREW = /[\u0590-\u05FF]/g;
const CYRILLIC = /[\u0400-\u04FF]/g;

function scriptOf(text: string): Locale | null {
  const he = text.match(HEBREW)?.length ?? 0;
  const ru = text.match(CYRILLIC)?.length ?? 0;
  if (!he && !ru) return null;
  return he > ru ? "he" : "ru";
}

/**
 * The "about" text for a page in this language: the master's second text when
 * the main one is in the other language. A second text in neither language
 * (English, say) still stands in for the one the visitor cannot read.
 */
export function descriptionFor(
  locale: Locale,
  main: string,
  extra: string | null | undefined,
) {
  const second = (extra ?? "").trim();
  const mainScript = scriptOf(main);
  if (!second || mainScript === locale) return main;
  const script = scriptOf(second);
  return script === locale || (script === null && mainScript !== null)
    ? second
    : main;
}

type Descriptions = { description: string; descriptionExtra: string };

/**
 * Forms ask for the text in Russian (`description`) and in Hebrew
 * (`descriptionExtra`). The database keeps a main text, which a visible page
 * must have, and a second one. This turns stored texts into the form's fields.
 */
export function descriptionFields<T extends Descriptions>(stored: T): T {
  const { description: main, descriptionExtra: extra } = stored;
  const script = scriptOf(main);
  const swap = script === "he" || (script === null && scriptOf(extra) === "ru");
  return swap
    ? { ...stored, description: extra, descriptionExtra: main }
    : stored;
}

/** The form's fields as stored: a Hebrew-only text becomes the main one. */
export function storedDescriptions<T extends Descriptions>(fields: T): T {
  return fields.description.trim()
    ? fields
    : {
        ...fields,
        description: fields.descriptionExtra,
        descriptionExtra: "",
      };
}
