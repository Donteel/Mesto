import type { Locale } from "@/i18n/config";
import { cardSummary } from "@/features/catalog/presentation";

// Search snippets must be in the page's language. A master writes one free
// text, often in one language or mixing both, so the description keeps only
// the parts written in the page's script and otherwise builds a sentence
// from the profile's own facts (category, area, services, prices).

const HEBREW = /\p{Script=Hebrew}/gu;
const CYRILLIC = /\p{Script=Cyrillic}/gu;

const count = (text: string, pattern: RegExp) =>
  text.match(pattern)?.length ?? 0;

/** True when the text has letters of the locale's script and few of the other. */
export function writtenIn(text: string, locale: Locale) {
  const own = count(text, locale === "he" ? HEBREW : CYRILLIC);
  const other = count(text, locale === "he" ? CYRILLIC : HEBREW);
  return own > 0 && other <= own * 0.25;
}

/** True when the text has no letters of the other locale's script (Latin is neutral). */
export function neutralFor(text: string, locale: Locale) {
  return count(text, locale === "he" ? CYRILLIC : HEBREW) === 0;
}

/** Sentences and lines of the text that are written in the locale's language. */
export function localeSegments(text: string, locale: Locale) {
  return text
    .split(/(?<=[.!?…])\s+|\n+|\s[•|/]\s|\s[-–—]\s/u)
    .map((part) => part.trim())
    .filter((part) => part && writtenIn(part, locale))
    .join(" ");
}

/** At most `limit` characters, cut at a word boundary. */
export function clip(text: string, limit = 160) {
  const chars = [...text.replace(/\s+/g, " ").trim()];
  if (chars.length <= limit) return chars.join("");
  const cut = chars.slice(0, limit - 1).join("");
  const space = cut.lastIndexOf(" ");
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:—–-]+$/u, "")}…`;
}

const lowerFirst = (text: string, locale: Locale) =>
  locale === "ru"
    ? text.charAt(0).toLocaleLowerCase("ru") + text.slice(1)
    : text;

export type ProfileFacts = {
  name: string;
  description: string;
  category: string | null;
  /** Service area names in the locale, as shown on the page. */
  areas: string[];
  /** Services in the owner's order; price in shekels or null. */
  services: { name: string; price: number | null }[];
};

const priceText = (value: number, locale: Locale) =>
  new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);

/** One sentence from the profile's facts, in the locale's language only. */
export function factsSentence(facts: ProfileFacts, locale: Locale) {
  const services = facts.services
    .map((service) => cardSummary(service.name, 60).replace(/[.;:]+$/u, ""))
    .filter(
      (name) => name && neutralFor(name, locale) && writtenIn(name, locale),
    )
    .slice(0, 3);
  const prices = facts.services
    .map((service) => service.price)
    .filter((price): price is number => price !== null && price > 0);
  const lowest = prices.length ? Math.min(...prices) : null;
  const area = facts.areas.slice(0, 2).join(", ");
  if (locale === "he") {
    // The name tells apart masters with the same category and place.
    const name = neutralFor(facts.name, locale) ? facts.name : "";
    const about = [facts.category, area].filter(Boolean).join(", ");
    const parts = [
      [name, about].filter(Boolean).join(": "),
      services.length ? `שירותים: ${services.join(", ")}` : "",
      lowest !== null ? `מחירים החל מ־${priceText(lowest, locale)}` : "",
    ].filter(Boolean);
    return `${parts.join(". ")}${parts.length ? ". " : ""}תמונות של עבודות, מחירים ופרטי קשר ב־Mesto. פונים ישירות, בלי מתווכים.`;
  }
  const head = [facts.category ? lowerFirst(facts.category, locale) : "", area]
    .filter(Boolean)
    .join(", ");
  const parts = [
    head ? `${facts.name}: ${head}` : facts.name,
    services.length
      ? `Услуги: ${services.map((s) => lowerFirst(s, locale)).join(", ")}`
      : "",
    lowest !== null ? `Цены от ${priceText(lowest, locale)}` : "",
  ].filter(Boolean);
  return `${parts.join(". ")}. Фото работ, цены и контакты на Mesto. Пишите напрямую, без посредников.`;
}

/**
 * Meta description, 160 characters at most, strictly in the locale's
 * language: the master's own words in that language, otherwise a sentence
 * built from the category, area and services.
 */
export function profileDescription(facts: ProfileFacts, locale: Locale) {
  const own = cardSummary(localeSegments(facts.description, locale), 400);
  if ([...own].length >= 70) return clip(own);
  const built = factsSentence(facts, locale);
  return clip(own ? `${own.replace(/[.!?…]*$/u, ".")} ${built}` : built);
}

/** Area for the title: one place, else the whole country. */
export function titleArea(areas: string[], country: boolean, locale: Locale) {
  if (country || areas.length === 0)
    return country ? (locale === "he" ? "ישראל" : "Израиль") : null;
  if (areas.length === 1) return areas[0];
  return locale === "he" ? "ישראל" : "Израиль";
}
