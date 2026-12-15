export const locales = ["ru", "he"] as const;
export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export function direction(locale: Locale) {
  return locale === "he" ? "rtl" : "ltr";
}

/** How each language names itself in the language menu. Add a line per new locale. */
export const localeNames: Record<Locale, { name: string; short: string }> = {
  ru: { name: "Русский", short: "RU" },
  he: { name: "עברית", short: "HE" },
};
