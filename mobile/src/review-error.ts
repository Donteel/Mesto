import type { ReviewError } from "@/features/reviews/messages";

/** The database's refusal as the reviews call it. */
export const reviewError = (code: string): ReviewError =>
  (
    ({
      "28000": "signIn",
      "54000": "busy",
      "22P02": "links",
      "22023": "invalid",
      "42501": "forbidden",
      "55000": "removed",
      P0002: "notFound",
    }) as Record<string, ReviewError>
  )[code] ?? "unavailable";
