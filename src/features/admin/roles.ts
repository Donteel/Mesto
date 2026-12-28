/**
 * Staff roles. Mirrors private.staff_can() in the database
 * (last in migration 20261228000100_reviews.sql); the database is what enforces
 * it, this copy only decides which sections and buttons to show.
 */
export const staffRoles = ["admin", "editor", "moderator"] as const;
export type StaffRole = (typeof staffRoles)[number];

const shared = [
  "profiles.view",
  "profiles.moderate",
  "news.moderate",
  "questions.moderate",
  "feed.moderate",
  "reviews.moderate",
] as const;
const editorOnly = ["profiles.edit", "news.edit", "questions.edit"] as const;

/** Everything not in these lists belongs to the full administrator only. */
export type StaffPermission =
  | (typeof shared)[number]
  | (typeof editorOnly)[number]
  | "accounts.ban"
  | "roles"
  | "team"
  | "categories"
  | "analytics"
  | "links"
  | "banners"
  | "themes";

const granted: Record<Exclude<StaffRole, "admin">, readonly string[]> = {
  editor: [...shared, ...editorOnly],
  moderator: shared,
};

export function isStaffRole(value: unknown): value is StaffRole {
  return staffRoles.includes(value as StaffRole);
}

export function staffCan(
  role: StaffRole | null | undefined,
  permission: StaffPermission,
) {
  if (!role) return false;
  return role === "admin" || granted[role].includes(permission);
}

/** Admin sections in menu order, with the permission that opens each. */
export const adminSections = [
  ["profiles", "profiles.view"],
  ["news", "news.moderate"],
  ["questions", "questions.moderate"],
  ["feed", "feed.moderate"],
  ["reviews", "reviews.moderate"],
  ["team", "team"],
  ["categories", "categories"],
  ["analytics", "analytics"],
  ["links", "links"],
  ["banners", "banners"],
  ["themes", "themes"],
] as const satisfies readonly (readonly [string, StaffPermission])[];

/** Section path to its label key: «profiles» is shown as «Пользователи». */
export const sectionLabel = {
  profiles: "users",
  news: "news",
  questions: "questions",
  feed: "feed",
  reviews: "reviews",
  team: "team",
  categories: "categories",
  analytics: "analytics",
  links: "links",
  banners: "banners",
  themes: "themes",
} as const;
