import { serviceGroups } from "@/features/services/groups";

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
