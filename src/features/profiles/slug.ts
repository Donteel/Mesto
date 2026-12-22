/** Address of a specialist's page: /p/<slug>. The database checks the same. */
export const slugPattern = /^[a-z0-9]+([_-][a-z0-9]+)*$/;

const reservedSlugs = new Set([
  "admin",
  "api",
  "auth",
  "dashboard",
  "login",
  "register",
  "settings",
  "support",
  "mesto",
  "www",
]);

export const normalizeSlug = (value: string) => value.trim().toLowerCase();

export type SlugProblem =
  "empty" | "link" | "characters" | "separators" | "short" | "reserved";

/** The one thing to fix first, or null when the address can be used. */
export function slugProblem(value: string): SlugProblem | null {
  const slug = normalizeSlug(value);
  if (!slug) return "empty";
  if (/[/:]|^www\./.test(slug)) return "link";
  if (/[^a-z0-9_-]/.test(slug)) return "characters";
  if (!slugPattern.test(slug)) return "separators";
  if (slug.length < 3) return "short";
  if (reservedSlugs.has(slug)) return "reserved";
  return null;
}

/** Characters the address cannot contain, each once. */
export const slugBadCharacters = (value: string) => [
  ...new Set([...normalizeSlug(value)].filter((c) => !/[a-z0-9_-]/.test(c))),
];
