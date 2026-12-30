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
import { averageText, ratingOf } from "@/features/reviews/rating";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { workMediaPath } from "@/features/works/schema";
import { useApp } from "./app-state";
import { nameOf, usePlaceName, useReferences, type CatalogEntry } from "./data";
import { useTheme } from "./theme";
import { Avatar, Card, Icon, SiteImage, Tap, Text, ltr } from "./ui";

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
  const { works, workCount } = master.extras;
  return (
    <Card style={{ padding: 0 }}>
      <Tap
        onPress={() => router.push(`/p/${master.slug}`)}
        accessibilityLabel={`${t.open}: ${master.display_name}`}
        style={styles.card}
        testID={`master-${master.slug}`}
      >
        <View style={styles.head}>
          <View>
            <Avatar
              name={master.display_name}
              path={
                master.avatar_asset_id &&
                withThumbWidth(publicImagePath(master.avatar_asset_id), 192)
              }
              size={60}
            />
            {status?.state === "open" && (
              <View style={[styles.dot, { borderColor: colors.surface }]} />
            )}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text size={17} weight="semibold" numberOfLines={2}>
              {master.display_name}
            </Text>
            {category && (
              <Text size={14} tone="soft" numberOfLines={1}>
                {nameOf(category, locale)}
              </Text>
            )}
            {rated && master.rating_count > 0 && (
              <Rating rating={ratingOf(master)} />
            )}
          </View>
          {price !== null && (
            <Text size={15} weight="medium">
              {t.priceFrom.replace("{price}", formatPrice(price, locale))}
            </Text>
          )}
        </View>
        {(area || status) && (
          <View style={styles.meta}>
            {area && (
              <>
                <Icon name="pin" size={15} color={colors.primary} />
                <Text
                  size={13}
                  tone="soft"
                  numberOfLines={1}
                  style={styles.fit}
                >
                  {area}
                </Text>
              </>
            )}
            {status && (
              <Text size={13} tone="soft" numberOfLines={1}>
                {area ? "· " : ""}
                {status.state === "open"
                  ? t.openUntil.replace("{time}", status.until)
                  : status.state === "later"
                    ? t.opensAt.replace("{time}", status.from)
                    : t.closedNow}
              </Text>
            )}
          </View>
        )}
        {about !== "" && (
          <Text size={14} numberOfLines={2} style={{ textAlign: "auto" }}>
            {about}
          </Text>
        )}
        {works.length > 0 && (
          <View style={styles.works}>
            {works.map((work, index) => (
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
                {index === works.length - 1 && workCount > works.length && (
                  <View style={styles.more}>
                    <Text size={16} weight="semibold" style={styles.onPhoto}>
                      {ltr(`+${workCount - works.length}`)}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </Tap>
    </Card>
  );
});

export function Rating({
  rating,
  size = 14,
}: {
  rating: { count: number; sum: number };
  size?: number;
}) {
  const { locale } = useApp();
  return (
    <View style={styles.rating}>
      <Icon name="star" size={size + 2} color="#d99a1c" fill="#d99a1c" />
      <Text size={size} weight="medium">
        {averageText(rating, locale)}
      </Text>
      <Text size={size} tone="soft">
        {ltr(`(${rating.count})`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, gap: 12, padding: 16 },
  dot: {
    backgroundColor: "#2f9e5b",
    borderRadius: 8,
    borderWidth: 2,
    bottom: 1,
    end: 1,
    height: 16,
    position: "absolute",
    width: 16,
  },
  fit: { flexShrink: 1 },
  head: { alignItems: "center", flexDirection: "row", gap: 12 },
  meta: { alignItems: "center", flexDirection: "row", gap: 5 },
  more: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
  },
  onPhoto: { color: "#ffffff" },
  rating: { alignItems: "center", flexDirection: "row", gap: 4 },
  work: { aspectRatio: 1, borderRadius: 12, flex: 1, overflow: "hidden" },
  works: { flexDirection: "row", gap: 8 },
});
