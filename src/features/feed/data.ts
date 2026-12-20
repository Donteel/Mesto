import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { hasStaffPermission } from "@/features/admin/access";
import {
  encodeFeedCursor,
  parseMedia,
  type FeedCursor,
  postCodeSchema,
  type FeedPost,
  type OwnPost,
  type PostKind,
} from "./schema";

type Client = Awaited<ReturnType<typeof createClient>>;
type Row = {
  id: string;
  short_id: string;
  kind: string;
  lang: string;
  body: string;
  offer_until: string | null;
  offer_price_agorot: number | null;
  published_at: string;
  edited_at: string | null;
  profile_slug: string;
  display_name: string;
  avatar_asset_id: string | null;
  theme_color: string;
  liked: boolean;
  like_count: number | null;
  media: unknown;
};

/** Off until FEED_ENABLED=true; administrators always see the feed. */
export const feedEnabled = () => process.env.FEED_ENABLED === "true";

export const feedViewer = cache(async (locale: Locale) => {
  const client = await createClient(locale);
  const {
    data: { user },
  } = await client.auth.getUser();
  const admin = user
    ? await hasStaffPermission(client, user.id, "feed.moderate").catch(
        () => false,
      )
    : false;
  const visible = feedEnabled() || admin;
  return {
    client,
    user,
    admin,
    visible,
    // The viewer's own public address: their posts lead to their own page
    // (the cabinet), not to the visitor view of it.
    ownSlug: user && visible ? await readOwnSlug(client, user.id) : null,
  };
});

async function readOwnSlug(client: Client, userId: string) {
  try {
    const own = await client
      .from("profiles")
      .select("id")
      .eq("owner_id", userId)
      .maybeSingle();
    if (!own.data) return null;
    const publication = await client
      .from("profile_publications")
      .select("published_slug")
      .eq("profile_id", own.data.id)
      .maybeSingle();
    return publication.data?.published_slug ?? null;
  } catch {
    return null;
  }
}

function toPost(row: Row): FeedPost {
  return {
    id: row.id,
    code: row.short_id,
    kind: row.kind as FeedPost["kind"],
    lang: row.lang === "he" ? "he" : "ru",
    body: row.body,
    offerUntil: row.offer_until,
    offerPrice: row.offer_price_agorot,
    publishedAt: row.published_at,
    editedAt: row.edited_at,
    profileSlug: row.profile_slug,
    displayName: row.display_name,
    avatarAssetId: row.avatar_asset_id,
    themeColor: row.theme_color,
    liked: row.liked,
    likeCount: row.like_count,
    media: parseMedia(row.media),
  };
}

/** The common feed, nearest first: the visitor's city, its zone, the rest. */
export async function readFeedNearby(
  client: Client,
  options: {
    place: string;
    kind: PostKind | null;
    after: FeedCursor | null;
    size?: number;
  },
) {
  const result = await client.rpc("feed_nearby", {
    place: options.place,
    kind_filter: options.kind as string, // null = every kind
    after_tier: options.after?.tier,
    before_at: options.after?.at,
    before_id: options.after?.id,
    page_size: options.size ?? 10,
  });
  if (result.error) throw new Error("Unable to load the feed");
  const rows = result.data as (Row & { tier: number })[];
  const last = rows[rows.length - 1];
  return {
    posts: rows.map(toPost),
    next: last
      ? encodeFeedCursor({
          tier: last.tier,
          at: last.published_at,
          id: last.id,
        })
      : null,
  };
}

export async function readProfilePosts(
  client: Client,
  slug: string,
  before: { at: string; id: string } | null = null,
  size = 10,
) {
  const result = await client.rpc("feed_profile_posts", {
    target_slug: slug,
    before_at: before?.at,
    before_id: before?.id,
    page_size: size,
  });
  if (result.error) throw new Error("Unable to load posts");
  return (result.data as Row[]).map(toPost);
}

export async function readPost(client: Client, slug: string, code: string) {
  if (!postCodeSchema.safeParse(code).success) return null;
  const result = await client.rpc("feed_post", {
    target_slug: slug,
    post_code: code,
  });
  if (result.error) throw new Error("Unable to load the post");
  const row = (result.data as Row[])[0];
  return row ? toPost(row) : null;
}

export async function readOwnPosts(client: Client): Promise<OwnPost[]> {
  const result = await client.rpc("own_feed_posts", { page_size: 20 });
  if (result.error) throw new Error("Unable to load own posts");
  return result.data.map((row) => ({
    id: row.id,
    code: row.short_id,
    kind: row.kind as OwnPost["kind"],
    lang: row.lang === "he" ? "he" : "ru",
    body: row.body,
    offerUntil: row.offer_until,
    offerPrice: row.offer_price_agorot,
    publishedAt: row.published_at,
    editedAt: row.edited_at,
    status: row.status === "hidden" ? "hidden" : "published",
    hiddenReason: row.hidden_reason,
    likeCount: row.like_count,
    shown: Number(row.shown),
    opened: Number(row.opened),
    media: parseMedia(row.media),
  }));
}
