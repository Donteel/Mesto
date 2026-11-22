import type { ServiceArea } from "../locations/schema";
import { z } from "zod";

export const setupStepSchema = z
  .string()
  .regex(/^[0-6]$/)
  .transform(Number);

export function needsProfileSetup(profile: { onboardingStep?: number } | null) {
  return profile === null || (profile.onboardingStep ?? 6) < 6;
}

export function profileCompleteness(
  profile: ServiceArea & {
    displayName: string;
    description: string;
    categoryCode: string;
    avatarUrl: string | null;
    coverUrl: string | null;
    workingHours: unknown;
    phone: string;
    whatsapp: string;
  },
  productCount: number,
  workCount: number,
) {
  const requirements = profileCompletion(profile);
  const sections = {
    displayName: requirements[0],
    avatar: Boolean(profile.avatarUrl),
    cover: Boolean(profile.coverUrl),
    description: requirements[1],
    categoryCode: requirements[2],
    serviceArea: requirements[3],
    workingHours: profile.workingHours !== null,
    contacts: Boolean(profile.phone || profile.whatsapp),
    products: productCount > 0,
    works: workCount > 0,
  };
  const keys = Object.keys(sections) as (keyof typeof sections)[];
  const missing = keys.filter((key) => !sections[key]);
  return {
    percent: Math.round(((keys.length - missing.length) / keys.length) * 100),
    missing,
  };
}

export function draftSlug(value: unknown, uuid = () => crypto.randomUUID()) {
  return typeof value === "string" && !value.trim()
    ? `profile-${uuid().replaceAll("-", "").slice(0, 16)}`
    : value;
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
    value.serviceCountry ||
      value.serviceCities.length > 0 ||
      value.serviceRegions.length > 0,
  ];
}
