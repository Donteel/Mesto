import type { Locale } from "@/i18n/config";

/** Published reviews of one master: how many, and the sum of their stars. */
export type Rating = { count: number; sum: number };

export function ratingOf(row: {
  rating_count: number;
  rating_sum: number;
}): Rating {
  return { count: row.rating_count, sum: row.rating_sum };
}

/** Totals from the number of reviews with 1, 2, 3, 4 and 5 stars. */
export function ratingFromStars(stars: readonly number[]): Rating {
  return {
    count: stars.reduce((total, n) => total + n, 0),
    sum: stars.reduce((total, n, index) => total + n * (index + 1), 0),
  };
}

/**
 * The average as shown: one digit after the point, ordinary rounding.
 * Counted in whole tenths, so 4.85 does not turn into 4.8 by accident.
 */
export function averageOf({ count, sum }: Rating) {
  return count > 0 ? Math.round((sum * 10) / count) / 10 : null;
}

export function averageText(rating: Rating, locale: Locale) {
  const average = averageOf(rating);
  if (average === null) return "";
  return average.toFixed(1).replace(".", locale === "ru" ? "," : ".");
}

/**
 * Marks a master earns from the rating alone, best first. A new status is one
 * more line here plus its name in messages.ts.
 */
export const ratingBadges = [
  {
    id: "high",
    // Not the rounded number: 4.75 is shown as 4.8 but is not 4.8 yet.
    earned: ({ count, sum }: Rating) => count >= 5 && sum * 10 >= count * 48,
  },
] as const;
export type RatingBadgeId = (typeof ratingBadges)[number]["id"];

export function badgeOf(rating: Rating): RatingBadgeId | null {
  return ratingBadges.find((badge) => badge.earned(rating))?.id ?? null;
}
