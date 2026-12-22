import { z } from "zod";
import { slugPattern } from "@/features/profiles/slug";

export const analyticsEvents = [
  "registration_started",
  "registration_completed",
  "email_confirmed",
  "profile_created",
  "profile_published",
  "profile_viewed",
  "whatsapp_clicked",
  "phone_clicked",
  "catalog_searched",
] as const;
export type AnalyticsEvent = (typeof analyticsEvents)[number];
const locale = z.enum(["ru", "he"]);
const slug = z.string().min(3).max(60).regex(slugPattern);
// Category codes and city/zone codes as used in catalog links.
const code = z
  .string()
  .max(70)
  .regex(/^[a-z0-9][a-z0-9-]*$/);
const postCode = z.string().regex(/^[a-z0-9]{8}$/);
export const browserEventSchema = z.discriminatedUnion("event", [
  z
    .object({
      event: z.literal("registration_started"),
      locale,
    })
    .strict(),
  z
    .object({
      event: z.enum(["whatsapp_clicked", "phone_clicked"]),
      locale,
      // The page's public slug: counts the click for that master too.
      profile: slug.optional(),
    })
    .strict(),
  z
    .object({
      event: z.literal("profile_viewed"),
      locale,
      profile: slug.optional(),
    })
    .strict(),
  z
    .object({
      event: z.literal("catalog_searched"),
      locale,
      has_query: z.boolean(),
      has_city: z.boolean(),
      has_category: z.boolean(),
      // Chosen category and place: demand in a master's category and areas.
      category: code.optional(),
      city: code.optional(),
    })
    .strict(),
  z
    .object({
      // Master cards that were actually on screen in a catalog list.
      event: z.literal("catalog_shown"),
      profiles: z.array(slug).min(1).max(60),
    })
    .strict(),
  z
    .object({
      // Feed posts that were actually on screen (short post codes).
      event: z.literal("post_shown"),
      posts: z.array(postCode).min(1).max(30),
    })
    .strict(),
  z
    .object({
      // A post's own page was opened.
      event: z.literal("post_opened"),
      post: postCode,
    })
    .strict(),
  z
    .object({
      // A site banner (short code) was on screen, followed or closed.
      event: z.enum(["banner_shown", "banner_clicked", "banner_closed"]),
      banner: z.string().regex(/^[a-f0-9]{8}$/),
    })
    .strict(),
]);
export type BrowserEvent = z.infer<typeof browserEventSchema>;
export type AggregateRow = {
  event: string;
  locale: string;
  count: number;
  has_query: boolean;
  has_city: boolean;
  has_category: boolean;
};
export function summarizeAnalytics(rows: AggregateRow[]) {
  const events = Object.fromEntries(
    analyticsEvents.map((event) => [event, { ru: 0, he: 0, total: 0 }]),
  ) as Record<AnalyticsEvent, { ru: number; he: number; total: number }>;
  const search = { query: 0, city: 0, category: 0, combined: 0 };
  for (const row of rows) {
    if (
      !analyticsEvents.includes(row.event as AnalyticsEvent) ||
      (row.locale !== "ru" && row.locale !== "he")
    )
      continue;
    const event = events[row.event as AnalyticsEvent];
    event[row.locale] += row.count;
    event.total += row.count;
    if (row.event === "catalog_searched") {
      if (row.has_query) search.query += row.count;
      if (row.has_city) search.city += row.count;
      if (row.has_category) search.category += row.count;
      if (
        Number(row.has_query) +
          Number(row.has_city) +
          Number(row.has_category) >
        1
      )
        search.combined += row.count;
    }
  }
  return { events, search };
}
