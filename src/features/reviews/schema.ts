import { z } from "zod";
import { slugPattern } from "@/features/profiles/slug";

export const REVIEW_MIN = 10;
export const REVIEW_MAX = 2000;
export const REPLY_MAX = 1000;
export const REVIEW_PREVIEW = 5;
export const REVIEW_PAGE = 10;

export const REVIEW_REASONS = [
  "abuse",
  "spam",
  "false",
  "manipulation",
  "personal",
  "other",
] as const;
export type ReviewReason = (typeof REVIEW_REASONS)[number];

const slug = z.string().max(60).regex(slugPattern);
const moment = z.string().min(10).max(40);

const reviewSchema = z.object({
  id: z.uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string(),
  service_date: z.string().nullable(),
  created_at: moment,
  edited_at: moment.nullable(),
  status: z.enum(["published", "hidden", "deleted"]),
  author: z.string().nullable(),
  mine: z.boolean(),
  reply: z.string().nullable(),
  reply_at: moment.nullable(),
  reply_edited_at: moment.nullable(),
});
export type Review = z.infer<typeof reviewSchema>;
export const reviewListSchema = z.array(reviewSchema);

/** Everything the review section of one master shows at first. */
export const reviewPageSchema = z.object({
  /** False while only the staff sees reviews. */
  open: z.boolean(),
  /** How many published reviews have 1, 2, 3, 4 and 5 stars. */
  stars: z.array(z.number().int().min(0)).length(5),
  viewer: z.enum(["guest", "owner", "client"]),
  name: z.string().nullable(),
  own: reviewSchema.nullable(),
  reviews: reviewListSchema,
});
export type ReviewPage = z.infer<typeof reviewPageSchema>;

const dateOnly = z.iso.date().nullable();
const reviewText = z
  .string()
  .trim()
  .max(REVIEW_MAX)
  .refine((text) => text === "" || text.length >= REVIEW_MIN);

export const saveReviewSchema = z.object({
  slug,
  stars: z.number().int().min(1).max(5),
  body: reviewText,
  date: dateOnly,
});
export const deleteReviewSchema = z.object({ slug, id: z.uuid() });
export const moreReviewsSchema = z.object({ slug, at: moment, id: z.uuid() });
export const replySchema = z.object({
  id: z.uuid(),
  body: z.string().trim().min(1).max(REPLY_MAX),
});
export const reviewIdSchema = z.object({ id: z.uuid() });
export const reportReviewSchema = z.object({
  id: z.uuid(),
  reason: z.enum(REVIEW_REASONS),
  note: z.string().trim().max(500),
});

/** A review typed by a guest, kept in the browser until they sign in. */
export const draftSchema = z.object({
  stars: z.number().int().min(0).max(5),
  body: z.string().max(REVIEW_MAX),
  date: z.string().max(10),
  at: z.number(),
});
export type ReviewDraft = z.infer<typeof draftSchema>;
export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
export const draftKey = (slug: string) => `mesto:review:${slug}`;
