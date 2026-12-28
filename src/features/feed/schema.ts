import { z } from "zod";

export const POST_KINDS = ["work", "offer", "news"] as const;
export type PostKind = (typeof POST_KINDS)[number];
export const MAX_POST_BODY = 2000;
/** Shortest text of a post without photos. */
export const MIN_POST_TEXT = 3;
export const MAX_PHOTOS = 10;
export const MAX_OFFER_DAYS = 60;
/** Files of feed posts a page may keep at once (bytes). */
export const FEED_STORAGE_QUOTA = 300 * 1024 * 1024;
export const REPORT_REASONS = [
  "spam",
  "abuse",
  "stolen",
  "fraud",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const postCodeSchema = z.string().regex(/^[a-z0-9]{8}$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const createPostSchema = z
  .object({
    kind: z.enum(POST_KINDS),
    lang: z.enum(["ru", "he"]),
    body: z.string().max(MAX_POST_BODY * 2),
    media: z.array(z.uuid()).max(MAX_PHOTOS),
    until: isoDate.nullable(),
    price: z.number().int().min(0).max(99999999).nullable(),
    nonce: z.uuid(),
  })
  .strict();
export const updatePostSchema = z
  .object({
    id: z.uuid(),
    body: z.string().max(MAX_POST_BODY * 2),
    until: isoDate.nullable(),
    price: z.number().int().min(0).max(99999999).nullable(),
  })
  .strict();
export const postIdSchema = z.object({ id: z.uuid() }).strict();
export const reportSchema = z
  .object({
    id: z.uuid(),
    reason: z.enum(REPORT_REASONS),
    note: z.string().max(500).default(""),
  })
  .strict();

export type PostMedia = {
  id: string;
  kind: "image" | "video";
  width: number;
  height: number;
};
export type FeedPost = {
  id: string;
  code: string;
  kind: PostKind | "joined";
  lang: "ru" | "he";
  body: string;
  offerUntil: string | null;
  offerPrice: number | null;
  publishedAt: string;
  editedAt: string | null;
  profileSlug: string;
  displayName: string;
  avatarAssetId: string | null;
  themeColor: string;
  liked: boolean;
  likeCount: number | null;
  media: PostMedia[];
};
export type OwnPost = Omit<
  FeedPost,
  | "profileSlug"
  | "displayName"
  | "avatarAssetId"
  | "themeColor"
  | "liked"
  | "likeCount"
> & {
  status: "published" | "hidden";
  hiddenReason: string | null;
  likeCount: number;
  shown: number;
  opened: number;
};

const mediaSchema = z.array(
  z.object({
    id: z.uuid(),
    kind: z.enum(["image", "video"]),
    width: z.number(),
    height: z.number(),
  }),
);
export function parseMedia(value: unknown): PostMedia[] {
  const parsed = mediaSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

export const postMediaPath = (id: string, width?: 480 | 960) =>
  `/api/post-media/${id}${width ? `?w=${width}` : ""}`;
export const postPath = (locale: string, slug: string, code: string) =>
  `/${locale}/p/${slug}/posts/${code}`;

/** Today's date in Israel as YYYY-MM-DD. */
export function israelToday(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function addDays(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export const offerEnded = (until: string | null, today = israelToday()) =>
  until !== null && until < today;

/** Short posts and finished offers stay out of search results. */
export const indexablePost = (
  post: Pick<FeedPost, "body" | "media" | "offerUntil">,
) =>
  !offerEnded(post.offerUntil) &&
  (post.body.length >= 140 ||
    (post.media.length > 0 && post.body.length >= 40));

/** Cursor for "show more": published time + id of the last post shown. */
export function encodeCursor(post: Pick<FeedPost, "publishedAt" | "id">) {
  return `${new Date(post.publishedAt).getTime()}_${post.id}`;
}
export function decodeCursor(value: unknown) {
  if (typeof value !== "string") return null;
  const match = /^(\d{10,16})_([0-9a-f-]{36})$/.exec(value);
  if (!match || !z.uuid().safeParse(match[2]).success) return null;
  const at = new Date(Number(match[1]));
  if (Number.isNaN(at.getTime())) return null;
  return { at: at.toISOString(), id: match[2] };
}

/**
 * Posts of one master that follow each other in a list are folded under the
 * first one ("2 more posts from Anna"), so one master does not fill the feed.
 */
export function foldByMaster<T extends { profileSlug: string }>(posts: T[]) {
  const groups: { first: T; rest: T[] }[] = [];
  for (const post of posts) {
    const last = groups.at(-1);
    if (last && last.first.profileSlug === post.profileSlug)
      last.rest.push(post);
    else groups.push({ first: post, rest: [] });
  }
  return groups;
}

/** Cursor of the common feed: distance step (0-2), time and id of the last row. */
export type FeedCursor = { tier: number; at: string; id: string };
export function encodeFeedCursor(cursor: FeedCursor) {
  return `${cursor.tier}_${new Date(cursor.at).getTime()}_${cursor.id}`;
}
export function decodeFeedCursor(value: unknown): FeedCursor | null {
  if (typeof value !== "string") return null;
  const match = /^([0-2])_(\d{10,16})_([0-9a-f-]{36})$/.exec(value);
  if (!match || !z.uuid().safeParse(match[3]).success) return null;
  const at = new Date(Number(match[2]));
  if (Number.isNaN(at.getTime())) return null;
  return { tier: Number(match[1]), at: at.toISOString(), id: match[3] };
}
