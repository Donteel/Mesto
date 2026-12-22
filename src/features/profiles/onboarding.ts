import type { ServiceArea } from "../locations/schema";
import { z } from "zod";

export const setupStepSchema = z
  .string()
  .regex(/^[0-6]$/)
  .transform(Number);

export function needsProfileSetup(profile: { onboardingStep?: number } | null) {
  return profile === null || (profile.onboardingStep ?? 6) < 6;
}

// Setup screens in order. Whatever is stored as the current step is one of
// these; SETUP_STEPS itself means setup is finished.
export const SETUP_NAME = 0;
export const SETUP_PHOTO = 1;
export const SETUP_CATEGORY = 2;
export const SETUP_AREA = 3;
export const SETUP_ABOUT = 4;
export const SETUP_CONTACTS = 5;
export const SETUP_STEPS = 6;

/**
 * The first required screen (category, then service area) that is still empty
 * although `step` lies beyond it, or null when `step` may be opened.
 */
export function setupBlockedAt(
  step: number,
  profile: ServiceArea & { categoryCode: string },
) {
  if (step > SETUP_CATEGORY && !profile.categoryCode) return SETUP_CATEGORY;
  if (step > SETUP_AREA && !hasServiceArea(profile)) return SETUP_AREA;
  return null;
}

/** A page exists for its owner only once category and area are chosen. */
export function isProfileCreated(
  profile: ServiceArea & { onboardingStep?: number; categoryCode: string },
) {
  return (
    !needsProfileSetup(profile) || setupBlockedAt(SETUP_STEPS, profile) === null
  );
}

export const hasServiceArea = (value: ServiceArea) =>
  value.serviceCountry ||
  value.serviceCities.length > 0 ||
  value.serviceRegions.length > 0;

export function profileCompleteness(
  profile: ServiceArea & {
    displayName: string;
    description: string;
    categoryCode: string;
    avatarUrl: string | null;
    coverUrl: string | null;
    phone: string;
    whatsapp: string;
  },
) {
  const requirements = profileCompletion(profile);
  const sections = {
    displayName: requirements[0],
    avatar: Boolean(profile.avatarUrl),
    cover: Boolean(profile.coverUrl),
    description: requirements[1],
    categoryCode: requirements[2],
    serviceArea: requirements[3],
    contacts: Boolean(profile.phone || profile.whatsapp),
  };
  const keys = Object.keys(sections) as (keyof typeof sections)[];
  const missing = keys.filter((key) => !sections[key]);
  return {
    percent: Math.round(((keys.length - missing.length) / keys.length) * 100),
    missing,
  };
}

export const randomSlug = (uuid = () => crypto.randomUUID()) =>
  `profile-${uuid().replaceAll("-", "").slice(0, 16)}`;
export const RANDOM_SLUG = /^profile-[0-9a-f]{16}$/;

export function draftSlug(value: unknown, uuid = () => crypto.randomUUID()) {
  return typeof value === "string" && !value.trim() ? randomSlug(uuid) : value;
}

const cyrillic: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  і: "i",
  ї: "i",
  є: "e",
  ґ: "g",
};
const hebrew: Record<string, string> = {
  א: "a",
  ב: "b",
  ג: "g",
  ד: "d",
  ה: "h",
  ו: "v",
  ז: "z",
  ח: "h",
  ט: "t",
  י: "y",
  כ: "k",
  ך: "k",
  ל: "l",
  מ: "m",
  ם: "m",
  נ: "n",
  ן: "n",
  ס: "s",
  ע: "a",
  פ: "p",
  ף: "f",
  צ: "ts",
  ץ: "ts",
  ק: "k",
  ר: "r",
  ש: "sh",
  ת: "t",
};

/**
 * Readable address from the name: "Анна Маникюр" -> "anna-manikyur",
 * "Lova dance studio" -> "lova-dance-studio". Null when too short to use.
 */
export function slugFromName(name: string) {
  const latin = [...name.toLowerCase().normalize("NFC")]
    .map((char) => cyrillic[char] ?? hebrew[char] ?? char)
    .join("")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/g, "");
  return latin.length >= 3 && !RANDOM_SLUG.test(latin) ? latin : null;
}

export function profileCompletion(
  value: ServiceArea & {
    displayName: string;
    description: string;
    categoryCode: string;
  },
) {
  return [
    [...value.displayName.trim()].length >= 2,
    Boolean(value.description.trim()),
    Boolean(value.categoryCode),
    hasServiceArea(value),
  ];
}
