export const locales = ["ru", "he"] as const;
export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export function direction(locale: Locale) {
  return locale === "he" ? "rtl" : "ltr";
}
