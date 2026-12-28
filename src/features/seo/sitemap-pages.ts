import { serviceGroups } from "@/features/services/groups";
import { ABOUT_UPDATED } from "@/features/about/content";
import { LEGAL_UPDATED } from "@/features/legal/content";

/**
 * Every public page that does not come from a database row, listed in the
 * sitemap in both languages. Add new public pages here.
 */
export const staticPaths = [
  "",
  "/masters",
  "/about",
  "/services",
  ...serviceGroups.map((group) => `/services/${group.slug}`),
  "/news",
  "/questions",
  "/questions/rules",
  "/privacy",
  "/terms",
];

/** Pages whose text carries a real date of its last change. */
export const pageUpdated: Record<string, string | undefined> = {
  "/about": ABOUT_UPDATED,
  "/privacy": LEGAL_UPDATED,
  "/terms": LEGAL_UPDATED,
};
