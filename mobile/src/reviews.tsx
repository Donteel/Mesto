import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Platform, StyleSheet, View } from "react-native";
import { initials } from "@/features/catalog/presentation";
import { reviewMessages } from "@/features/reviews/messages";
import {
  averageOf,
  averageText,
  ratingFromStars,
} from "@/features/reviews/rating";
import {
  REVIEW_PAGE,
  reviewListSchema,
  type Review,
  type ReviewPage,
} from "@/features/reviews/schema";
import { useApp, useSite } from "./app-state";
import type { Master } from "./data";
import { shortDate } from "./dates";
import { shareLink } from "./links";
import { LongText } from "./long-text";
import { RatingBadge, useStarColor } from "./master-card";
import { SectionTitle, TextLink } from "./parts";
import { SITE } from "./site";
import { mix, useTheme } from "./theme";
import { toast } from "./toast";
import { Button, Card, Icon, Text } from "./ui";

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const { locale } = useApp();
  const { colors } = useTheme();
  const star = useStarColor();
  const empty = mix(colors.foreground, colors.surface, 0.18);
  const row = (color: string) =>
    [1, 2, 3, 4, 5].map((n) => (
      <Icon key={n} name="star" size={size} color={color} fill={color} />
    ));
  return (
    <View
      accessible
      accessibilityLabel={reviewMessages[locale].starsLabel(value)}
      style={{ alignSelf: "flex-start" }}
    >
      <View style={styles.stars}>{row(empty)}</View>
      <View
        style={[
          styles.stars,
          styles.filled,
          { width: `${(value / 5) * 100}%` },
        ]}
      >
        {row(star)}
      </View>
    </View>
  );
}

/** Asks before something that cannot be taken back. */
export function confirmed(
  title: string,
  yes: string,
  no: string,
  run: () => void,
) {
  if (Platform.OS === "web") {
    if (window.confirm(title)) run();
    return;
  }
  Alert.alert(title, undefined, [
    { text: no, style: "cancel" },
    { text: yes, style: "destructive", onPress: run },
  ]);
}

/** Every review of a master, with what this person may do about each. */
export function ReviewsBlock({
  master,
  page,
}: {
  master: Master;
  page: ReviewPage;
}) {
  const queries = useQueryClient();
  const router = useRouter();
  const { client } = useSite();
  const { locale, session } = useApp();
  const { colors } = useTheme();
  const star = useStarColor();
  const t = reviewMessages[locale];
  const [older, setOlder] = useState<Review[]>([]);
  const [busy, setBusy] = useState(false);
  const rating = ratingFromStars(page.stars);
  const { own, viewer } = page;
  const known = new Set(page.reviews.map((review) => review.id));
  const loaded = [
    ...page.reviews,
    ...older.filter((review) => !known.has(review.id)),
  ];
  const listed = loaded.filter((review) => review.id !== own?.id);

  const refresh = () => {
    setOlder([]);
    return queries.invalidateQueries({ queryKey: ["master"] });
  };
  const write = () =>
    router.push(
      session
        ? { pathname: "/review", params: { slug: master.slug } }
        : { pathname: "/login" },
    );

  async function more() {
    const last = loaded[loaded.length - 1];
    if (!last) return;
    setBusy(true);
    const result = await client.rpc("profile_review_list", {
      target_slug: master.slug,
      before_at: last.created_at,
      before_id: last.id,
      page_size: REVIEW_PAGE,
    });
    const next = reviewListSchema.safeParse(result.data);
    if (result.error || !next.success) toast(t.errors.unavailable, true);
    else setOlder((current) => [...current, ...next.data]);
    setBusy(false);
  }
  async function remove(review: Review) {
    const result = await client.rpc("delete_review", {
      target_review: review.id,
    });
    if (result.error) return toast(t.errors.unavailable, true);
    await refresh();
    toast(t.removed);
  }
  async function removeReply(review: Review) {
    const result = await client.rpc("delete_review_reply", {
      target_review: review.id,
    });
    if (result.error) return toast(t.errors.unavailable, true);
    await refresh();
  }

  const card = (review: Review) => (
    <Card
      key={review.id}
      style={[
        { gap: 10 },
        review.mine && {
          borderColor: mix(colors.primary, colors.border, 0.45),
        },
      ]}
    >
      <View style={styles.head}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: mix(colors.primary, colors.surface, 0.14) },
          ]}
        >
          <Text size={14} weight="semibold">
            {initials(review.author ?? t.anonymous)}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text weight="semibold">{review.author ?? t.anonymous}</Text>
          <Text size={13} tone="soft">
            {shortDate(review.created_at)}
            {review.edited_at ? ` · ${t.edited}` : ""}
            {review.service_date
              ? ` · ${t.served(shortDate(review.service_date))}`
              : ""}
          </Text>
        </View>
        <Stars value={review.rating} />
      </View>
      {review.status !== "published" && (
        <Text size={14} tone="danger">
          {review.status === "hidden" ? t.hiddenOwn : t.deletedOwn}
        </Text>
      )}
      {review.body !== "" && (
        <LongText more={t.readMore} limit={420}>
          {review.body}
        </LongText>
      )}
      {review.reply && (
        <View
          style={[
            styles.reply,
            {
              backgroundColor: mix(colors.primary, colors.surface, 0.08),
              borderColor: colors.primary,
            },
          ]}
        >
          <Text size={14} weight="semibold">
            {t.replyTitle}
          </Text>
          <Text style={{ textAlign: "auto" }}>{review.reply}</Text>
        </View>
      )}
      <View style={styles.tools}>
        {review.mine && review.status === "published" && (
          <>
            <TextLink title={t.edit} onPress={write} />
            <TextLink
              title={t.remove}
              onPress={() =>
                confirmed(
                  t.removeConfirm,
                  t.remove,
                  t.cancel,
                  () => void remove(review),
                )
              }
            />
          </>
        )}
        {viewer === "owner" && (
          <TextLink
            title={review.reply ? t.editReply : t.reply}
            onPress={() =>
              router.push({
                pathname: "/reply",
                params: { id: review.id, text: review.reply ?? "" },
              })
            }
          />
        )}
        {viewer === "owner" && review.reply && (
          <TextLink
            title={t.removeReply}
            onPress={() =>
              confirmed(
                t.removeReplyConfirm,
                t.remove,
                t.cancel,
                () => void removeReply(review),
              )
            }
          />
        )}
        {!review.mine && (
          <TextLink
            title={t.report}
            onPress={() =>
              router.push(
                session
                  ? { pathname: "/report", params: { id: review.id } }
                  : "/login",
              )
            }
          />
        )}
      </View>
    </Card>
  );

  return (
    <View style={{ gap: 14 }}>
      <SectionTitle
        title={t.title}
        action={
          viewer === "owner" ? (
            <Button
              title={t.ask}
              onPress={() =>
                shareLink(
                  `${SITE}/${locale}/p/${master.slug}?tab=reviews&write=1`,
                )
              }
              style={styles.write}
            />
          ) : own ? undefined : (
            <Button
              title={t.write}
              onPress={write}
              testID="write-review"
              style={styles.write}
            />
          )
        }
      />
      {rating.count > 0 ? (
        <Card style={styles.summary}>
          <View style={{ gap: 4 }}>
            <Text size={40} weight="semibold" style={{ lineHeight: 46 }}>
              {averageText(rating, locale)}
            </Text>
            <Stars value={averageOf(rating) ?? 0} />
            <Text size={14} tone="soft">
              {t.count(rating.count)}
            </Text>
            <RatingBadge rating={rating} />
          </View>
          <View style={{ flex: 1, gap: 5, justifyContent: "center" }}>
            {[5, 4, 3, 2, 1].map((n) => (
              <View key={n} style={styles.bar}>
                <Text size={13} tone="soft" style={{ width: 10 }}>
                  {String(n)}
                </Text>
                <View style={[styles.track, { backgroundColor: colors.muted }]}>
                  <View
                    style={{
                      backgroundColor: star,
                      borderRadius: 4,
                      height: 8,
                      width: `${(page.stars[n - 1] / rating.count) * 100}%`,
                    }}
                  />
                </View>
                <Text size={13} tone="soft" style={{ minWidth: 14 }}>
                  {String(page.stars[n - 1])}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : (
        <Text tone="soft">{t.none}</Text>
      )}
      {own && (
        <View style={{ gap: 6 }}>
          <Text size={14} weight="semibold">
            {t.your}
          </Text>
          {card(own)}
        </View>
      )}
      {listed.map(card)}
      {loaded.length < rating.count && (
        <Button
          kind="outline"
          title={t.more}
          busy={busy}
          onPress={() => void more()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  bar: { alignItems: "center", flexDirection: "row", gap: 8 },
  filled: { overflow: "hidden", position: "absolute", start: 0 },
  head: { alignItems: "center", flexDirection: "row", gap: 12 },
  reply: {
    borderRadius: 12,
    borderStartWidth: 3,
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  stars: { flexDirection: "row" },
  summary: { flexDirection: "row", gap: 20 },
  tools: { columnGap: 18, flexDirection: "row", flexWrap: "wrap" },
  track: { borderRadius: 4, flex: 1, height: 8, overflow: "hidden" },
  write: { borderRadius: 999, minHeight: 44, paddingHorizontal: 18 },
});
