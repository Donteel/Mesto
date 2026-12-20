import { z } from "zod";

export const publicationSchema = z.object({
  intent: z.enum(["publish", "unpublish"]),
  revision: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
});

// The settings section that holds each publication requirement.
export const publicationGapSections = {
  displayName: "appearance",
  description: "appearance",
  categoryCode: "catalog",
  serviceArea: "contacts",
  contacts: "contacts",
  media: "appearance",
} as const;
export type PublicationGap = keyof typeof publicationGapSections;

// Mirrors the checks in private.publish_profile so the owner learns exactly
// which saved field blocks publication. SQL btrim removes only spaces.
export function publicationGaps(profile: {
  display_name: string | null;
  description: string | null;
  category_code: string | null;
  categoryActive: boolean;
  service_country: boolean | null;
  service_city_codes: string[] | null;
  service_region_codes: string[] | null;
  /** A saved city or region is no longer offered. */
  staleArea?: boolean;
  phone?: string | null;
  whatsapp?: string | null;
}): PublicationGap[] {
  const spaceTrim = (value: string | null) =>
    (value ?? "").replace(/^ +| +$/g, "");
  const gaps: PublicationGap[] = [];
  if ([...spaceTrim(profile.display_name)].length < 2) gaps.push("displayName");
  if (!spaceTrim(profile.description)) gaps.push("description");
  if (!profile.category_code || !profile.categoryActive)
    gaps.push("categoryCode");
  if (
    profile.staleArea ||
    (!profile.service_country &&
      !profile.service_city_codes?.length &&
      !profile.service_region_codes?.length)
  )
    gaps.push("serviceArea");
  // Checked by the app (not the database): old pages without one stay up.
  if (!profile.phone?.trim() && !profile.whatsapp?.trim())
    gaps.push("contacts");
  return gaps;
}

export type PublicationState = {
  status: "idle" | "published" | "unpublished" | "error";
  error?:
    | "invalid"
    | "conflict"
    | "incomplete"
    | "blocked"
    | "unavailable"
    | "saveFirst";
  missing?: PublicationGap[];
  publishedSlug?: string | null;
  publishedRevision?: number | null;
};
