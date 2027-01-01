import { useRouter } from "expo-router";
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { catalogMessages } from "@/features/catalog/messages";
import {
  areaLabel,
  cardSummary,
  openStatus,
} from "@/features/catalog/presentation";
import { formatPrice, lowestPrice } from "@/features/catalog/price";
import { regionCodes } from "@/features/locations/schema";
import { locationMessages } from "@/features/locations/messages";
import { descriptionFor } from "@/features/profiles/description-language";
import { reviewMessages } from "@/features/reviews/messages";
import {
  averageText,
  badgeOf,
  ratingOf,
  type Rating,
} from "@/features/reviews/rating";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { workMediaPath } from "@/features/works/schema";
import { useApp } from "./app-state";
import { nameOf, usePlaceName, useReferences, type CatalogEntry } from "./data";
import { shareMaster } from "./links";
import { Tag } from "./parts";
import { mix, useTheme } from "./theme";
import { Avatar, Button, Icon, SiteImage, Tap, Text, ltr } from "./ui";

export const publicImagePath = (id: string) => `/api/public-images/${id}`;

export const MasterCard = memo(function MasterCard({
  master,
  rated,
}: {
  master: CatalogEntry;
  rated: boolean;
}) {
  const router = useRouter();
  const { locale } = useApp();
  const { colors } = useTheme();
  const t = catalogMessages[locale];
  const placeName = usePlaceName();
  const category = useReferences("categories").data?.find(
    (row) => row.code === master.category_code,
  );
  const status = openStatus(
    master.working_hours,
    new Date(),
    master.by_appointment,
  );
  const area = areaLabel(
    master,
    (code) => placeName(code) || undefined,
    (code) =>
      regionCodes.some((region) => region === code)
        ? placeName(`zone-${code}`)
        : undefined,
    locationMessages[locale].country,
  );
  const about = cardSummary(
    descriptionFor(locale, master.description, master.description_extra),
  );
  const price = lowestPrice([master.extras]);
  const { works, workCount, products } = master.extras;
  const soft = (share: number) => ({
    color: mix(colors.foreground, colors.surface, share),
  });
  // With more to see the last place tells how many are left.
  const shown = workCount > works.length ? works.slice(0, 3) : works;
  const more = workCount - shown.length;
  return (
    <Tap
      onPress={() => router.push(`/p/${master.slug}`)}
      accessibilityLabel={`${t.open}: ${master.display_name}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: mix(colors.border, colors.surface, 0.8),
        },
      ]}
      testID={`master-${master.slug}`}
    >
      <View style={styles.top}>
        <View
          style={[
            styles.ring,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Avatar
            name={master.display_name}
            path={
              master.avatar_asset_id &&
              withThumbWidth(publicImagePath(master.avatar_asset_id), 192)
            }
            size={56}
          />
          {status?.state === "open" && (
            <View style={[styles.dot, { borderColor: colors.surface }]} />
          )}
        </View>
        <View style={{ flex: 1, gap: 12 }}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              {category && (
                <Text size={13} style={[soft(0.64), { marginBottom: 2 }]}>
                  {nameOf(category, locale)}
                </Text>
              )}
              <Text size={17} weight="semibold" style={styles.name}>
                {`\u2068${master.display_name}\u2069`}
              </Text>
              {rated && <CardRating rating={ratingOf(master)} />}
            </View>
            {price !== null && (
              <View style={{ alignItems: "flex-end" }}>
                <Text size={12} style={[soft(0.6), styles.tight]}>
                  {t.priceFrom.replace("{price}", "").trim()}
                </Text>
                <Text size={17} weight="semibold" style={styles.name}>
                  {formatPrice(price, locale)}
                </Text>
              </View>
            )}
          </View>
          {(area || status || workCount > 0) && (
            <View style={styles.tags}>
              {area && <Tag icon="pin" title={area} />}
              {status && (
                <Tag
                  open={status.state === "open"}
                  title={
                    status.state === "open"
                      ? t.openUntil.replace("{time}", status.until)
                      : status.state === "later"
                        ? t.opensAt.replace("{time}", status.from)
                        : t.closedNow
                  }
                />
              )}
              {workCount > 0 && (
                <Tag
                  icon="photo"
                  title={t.works.replace("{count}", String(workCount))}
                />
              )}
            </View>
          )}
        </View>
      </View>
      {about !== "" && (
        <Text
          size={15}
          numberOfLines={2}
          style={[soft(0.8), { lineHeight: 23, textAlign: "auto" }]}
        >
          {about}
        </Text>
      )}
      {shown.length > 0 && (
        <View style={styles.works}>
          {shown.map((work) => (
            <View
              key={work.assetId}
              style={[styles.work, { backgroundColor: colors.muted }]}
            >
              <SiteImage
                path={withThumbWidth(
                  workMediaPath(work.assetId, work.kind === "video"),
                  192,
                )}
                style={StyleSheet.absoluteFill}
              />
            </View>
          ))}
          {more > 0 && (
            <View
              style={[
                styles.work,
                styles.more,
                { backgroundColor: mix(colors.primary, colors.surface, 0.1) },
              ]}
            >
              <Text size={15} weight="semibold" tone="primary">
                {ltr(`+${more}`)}
              </Text>
            </View>
          )}
          {/* One or two photos keep the size they have in a full row. */}
          {Array.from({
            length: Math.max(0, 4 - shown.length - +(more > 0)),
          }).map((_, index) => (
            <View key={index} style={{ flex: 1 }} />
          ))}
        </View>
      )}
      <View
        style={[
          styles.foot,
          { borderTopColor: mix(colors.border, colors.surface, 0.7) },
        ]}
      >
        {products.slice(0, 2).map((product) => (
          <View
            key={product.name}
            style={[styles.price, { borderColor: colors.border }]}
          >
            <Text size={13} numberOfLines={1} style={{ flex: 1 }}>
              {product.name}
            </Text>
            <Text size={13} weight="semibold">
              {formatPrice(product.price, locale)}
            </Text>
          </View>
        ))}
        <View style={styles.actions}>
          <Button
            small
            kind="outline"
            title={t.share}
            icon={<Icon name="share" size={16} />}
            onPress={() => shareMaster(master.slug, master.display_name)}
            style={{ flex: 1 }}
          />
          {/* The whole card opens the page: this only shows it. */}
          <View
            accessible={false}
            style={[styles.open, { backgroundColor: colors.primary }]}
          >
            <Text size={14} weight="semibold" tone="onPrimary">
              {t.profile}
            </Text>
            <Icon name="arrow" size={16} color={colors.primaryForeground} />
          </View>
        </View>
      </View>
    </Tap>
  );
});

export const useStarColor = () => (useTheme().dark ? "#f3b94a" : "#e09a12");

/** «★ 4,8 (12 отзывов)», or that nobody has written yet. */
export function CardRating({
  rating,
  size = 13,
}: {
  rating: Rating;
  size?: number;
}) {
  const { locale } = useApp();
  const { colors } = useTheme();
  const star = useStarColor();
  const t = reviewMessages[locale];
  const color = mix(colors.foreground, colors.surface, 0.72);
  if (!rating.count)
    return (
      <Text size={size} style={{ color, marginTop: 2 }}>
        {t.none}
      </Text>
    );
  return (
    <View
      accessible
      accessibilityLabel={`${t.outOfFive(averageText(rating, locale))}, ${t.count(rating.count)}`}
      style={styles.rating}
    >
      <Icon name="star" size={size + 2} color={star} fill={star} />
      <Text size={size} weight="semibold">
        {averageText(rating, locale)}
      </Text>
      <Text size={size} style={{ color }}>
        {`(${t.count(rating.count)})`}
      </Text>
      <RatingBadge rating={rating} />
    </View>
  );
}

export function RatingBadge({ rating }: { rating: Rating }) {
  const { locale } = useApp();
  const { colors, dark } = useTheme();
  const star = useStarColor();
  const badge = badgeOf(rating);
  if (!badge) return null;
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: mix(star, colors.surface, 0.18) },
      ]}
    >
      <Text
        size={12}
        weight="semibold"
        style={{ color: dark ? "#ffdd9b" : "#7a4d00" }}
      >
        {reviewMessages[locale].badges[badge]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 8, marginTop: 6 },
  badge: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 8 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  dot: {
    backgroundColor: "#16a34a",
    borderRadius: 8,
    borderWidth: 3,
    bottom: 3,
    end: 3,
    height: 15,
    position: "absolute",
    width: 15,
  },
  foot: { borderTopWidth: 1, gap: 6, paddingTop: 14 },
  head: { alignItems: "flex-start", flexDirection: "row", gap: 12 },
  more: { alignItems: "center", justifyContent: "center" },
  name: { lineHeight: 22 },
  open: {
    alignItems: "center",
    borderRadius: 12,
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minHeight: 40,
  },
  price: {
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rating: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 2,
  },
  // The photo is 56 wide, as on the site; the ring lies outside of it.
  ring: {
    alignSelf: "flex-start",
    borderRadius: 32,
    borderWidth: 1,
    margin: -4,
    padding: 3,
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tight: { lineHeight: 15 },
  top: { flexDirection: "row", gap: 14 },
  work: {
    aspectRatio: 4 / 3,
    borderRadius: 12,
    flex: 1,
    overflow: "hidden",
  },
  works: { flexDirection: "row", gap: 8 },
});
