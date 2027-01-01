import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { memo, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  feedMessages,
  formatDay,
  formatShekels,
} from "@/features/feed/messages";
import {
  offerEnded,
  postMediaPath,
  type FeedPost,
} from "@/features/feed/schema";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { useApp, useSite } from "./app-state";
import { age } from "./dates";
import { LongText } from "./long-text";
import { publicImagePath } from "./master-card";
import { mix, useTheme } from "./theme";
import { Avatar, Card, Chip, Icon, SiteImage, Tap, Text, ltr } from "./ui";
import { openShots } from "./viewer";

const SHOWN = 3;

export const PostCard = memo(function PostCard({ post }: { post: FeedPost }) {
  const router = useRouter();
  const { locale } = useApp();
  const { colors, dark } = useTheme();
  const t = feedMessages[locale];
  const ended = offerEnded(post.offerUntil);
  const shown = post.media.slice(0, SHOWN);
  const photo = (index: number, style: object) => {
    const item = shown[index];
    const hidden = index === SHOWN - 1 ? post.media.length - SHOWN : 0;
    return (
      <Tap
        key={item.id}
        accessibilityLabel={t.photo(index + 1, post.media.length)}
        onPress={() =>
          openShots(
            post.media.map((media) => ({ path: postMediaPath(media.id, 960) })),
            index,
          )
        }
        style={[{ backgroundColor: colors.muted }, style]}
      >
        <SiteImage
          path={postMediaPath(item.id, index === 0 ? 960 : 480)}
          style={StyleSheet.absoluteFill}
        />
        {hidden > 0 && (
          <View style={styles.more}>
            <Text size={20} weight="semibold" style={{ color: "#ffffff" }}>
              {ltr(`+${hidden}`)}
            </Text>
          </View>
        )}
      </Tap>
    );
  };
  return (
    <Card style={[styles.card, ended && { opacity: 0.68 }]}>
      <Tap
        onPress={() => router.push(`/p/${post.profileSlug}`)}
        accessibilityLabel={post.displayName}
        style={styles.author}
      >
        <Avatar
          name={post.displayName}
          path={
            post.avatarAssetId &&
            withThumbWidth(publicImagePath(post.avatarAssetId), 192)
          }
          size={44}
        />
        <View style={{ flex: 1 }}>
          <Text weight="semibold" numberOfLines={1}>
            {post.displayName}
          </Text>
          <Text size={13} tone="soft">
            {age(post.publishedAt, locale)}
            {post.editedAt ? ` · ${t.edited}` : ""}
          </Text>
        </View>
        {post.kind === "offer" && (
          <View
            style={[
              styles.offer,
              { backgroundColor: mix("#c8693f", colors.surface, 0.16) },
            ]}
          >
            <Text
              size={12}
              weight="semibold"
              style={{ color: dark ? "#f0a77f" : "#a9512b" }}
            >
              {ended ? t.ended : t.kinds.offer}
            </Text>
          </View>
        )}
      </Tap>
      {post.body !== "" && (
        <LongText more={t.readMore} limit={360}>
          {post.body}
        </LongText>
      )}
      {post.kind === "offer" && post.offerUntil && !ended && (
        <View style={styles.chips}>
          <Chip
            framed
            icon="clock"
            title={t.until(formatDay(post.offerUntil, locale))}
          />
          {post.offerPrice !== null && (
            <Chip
              framed
              title={t.priceFrom(formatShekels(post.offerPrice, locale))}
            />
          )}
        </View>
      )}
      {shown.length > 0 && (
        <View
          style={[
            styles.photos,
            shown.length === 2 && { aspectRatio: 2 / 1.1 },
            shown.length === 3 && { aspectRatio: 3 / 2 },
          ]}
        >
          {photo(
            0,
            shown.length === 1
              ? {
                  aspectRatio: Math.min(
                    1.9,
                    Math.max(0.72, shown[0].width / shown[0].height || 1),
                  ),
                  flex: 1,
                }
              : { flex: shown.length === 2 ? 1 : 2 },
          )}
          {shown.length > 1 && (
            <View style={styles.column}>
              {shown.slice(1).map((_, index) => photo(index + 1, { flex: 1 }))}
            </View>
          )}
        </View>
      )}
      <LikeButton post={post} />
    </Card>
  );
});

function LikeButton({ post }: { post: FeedPost }) {
  const router = useRouter();
  const queries = useQueryClient();
  const { client } = useSite();
  const { locale, session } = useApp();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const t = feedMessages[locale];

  const put = (liked: boolean, count: number | null) =>
    queries.setQueriesData<InfiniteData<FeedPost[]>>(
      { queryKey: ["feed"] },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) =>
            page.map((item) =>
              item.id === post.id ? { ...item, liked, likeCount: count } : item,
            ),
          ),
        },
    );
  async function toggle() {
    if (!session) return router.push("/login");
    if (busy) return;
    setBusy(true);
    const liked = !post.liked;
    put(
      liked,
      post.likeCount === null
        ? null
        : Math.max(0, post.likeCount + (liked ? 1 : -1)),
    );
    const { data, error } = await client.rpc("toggle_feed_like", {
      target_post: post.id,
    });
    if (error) put(post.liked, post.likeCount);
    else if (typeof data === "boolean" && data !== liked)
      put(data, post.likeCount);
    setBusy(false);
  }
  return (
    <Tap
      onPress={() => void toggle()}
      accessibilityLabel={post.liked ? t.unlike : t.like}
      accessibilityState={{ selected: post.liked }}
      hitSlop={6}
      style={styles.like}
    >
      <Icon
        name="heart"
        color={post.liked ? "#d64566" : undefined}
        fill={post.liked ? "#d64566" : "none"}
      />
      {Boolean(post.likeCount) && (
        <Text weight="medium">{String(post.likeCount)}</Text>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  author: { alignItems: "center", flexDirection: "row", gap: 12 },
  card: { gap: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  like: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: 999,
    flexDirection: "row",
    gap: 6,
    minHeight: 36,
    paddingEnd: 8,
  },
  more: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.38)",
    justifyContent: "center",
  },
  offer: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  photos: {
    borderRadius: 14,
    flexDirection: "row",
    gap: 4,
    overflow: "hidden",
  },
  column: { flex: 1, gap: 4 },
});
