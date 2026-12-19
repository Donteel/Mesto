import { samePage } from "./back-navigation";

/**
 * The pages visited in this app session, oldest first, as the back arrow
 * sees them. It mirrors the browser history only for pages opened inside
 * the site, so the arrow can step back to exactly the page the visitor came
 * from instead of guessing a "parent" page.
 */
export type BackTrail = readonly string[];

/** How the newest page was reached. */
export type Arrival = "push" | "replace" | "pop";

/**
 * Records a page in the trail.
 * - push: a new page was opened, so it goes on top.
 * - replace: the page replaced the top one (a redirect or our own fallback).
 * - pop: the browser went back (or forward). The trail is cut to the newest
 *   copy of that page; a page the trail never saw starts a new trail, because
 *   we no longer know what lies behind it.
 * The same page with other filters or another hash only updates the top
 * entry, since filters are not separate steps for the visitor.
 */
export function recordVisit(
  trail: BackTrail,
  href: string,
  arrival: Arrival,
): BackTrail {
  const top = trail.at(-1);
  if (top !== undefined && samePage(top, href))
    return [...trail.slice(0, -1), href];
  if (arrival === "pop") {
    for (let index = trail.length - 1; index >= 0; index -= 1)
      if (samePage(trail[index], href)) return [...trail.slice(0, index), href];
    return [href];
  }
  if (arrival === "replace" && trail.length > 0)
    return [...trail.slice(0, -1), href];
  return [...trail, href];
}

/** The page the visitor came from, or null when the trail has none. */
export function previousPage(trail: BackTrail): string | null {
  return trail.length > 1 ? trail[trail.length - 2] : null;
}
