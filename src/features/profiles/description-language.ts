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
 * The "about" text for a page in this language: the master's second text
 * when it is written in the page's language and the main one is not.
 */
export function descriptionFor(
  locale: Locale,
  main: string,
  extra: string | null | undefined,
) {
  const second = (extra ?? "").trim();
  if (!second || scriptOf(main) === locale) return main;
  return scriptOf(second) === locale ? second : main;
}
