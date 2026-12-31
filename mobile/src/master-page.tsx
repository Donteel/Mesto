import { useRouter } from "expo-router";
import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openStatus } from "@/features/catalog/presentation";
import { feedMessages } from "@/features/feed/messages";
import { locationMessages } from "@/features/locations/messages";
import type { ProductItem } from "@/features/products/schema";
import { descriptionFor } from "@/features/profiles/description-language";
import {
  profileTabIds,
  profileTabLabels,
  type ProfileTab,
} from "@/features/profiles/profile-tab-ids";
import { ratingFromStars } from "@/features/reviews/rating";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { useApp } from "./app-state";
import { useFeed, usePlaceName, type Master } from "./data";
import { shareMaster } from "./links";
import { LongText } from "./long-text";
import {
  Contacts,
  Hours,
  IconAction,
  PhotosTab,
  Posts,
  ProductList,
  ProductSheet,
  WorksStrip,
} from "./master-blocks";
import { CardRating, publicImagePath } from "./master-card";
import { SectionTitle, TabButton } from "./parts";
import { ReviewsBlock } from "./reviews";
import { SideScroll } from "./side-scroll";
import { Stack } from "./stack";
import { strings } from "./strings";
import { alpha, EDGE, mix, SECTION_GAP, useTheme } from "./theme";
import { Avatar, Button, Icon, SiteImage, Tap, Text } from "./ui";
import { openShots } from "./viewer";

/** A master's page; for its owner without the ways to write to oneself. */
export function MasterPage({
  master,
  own = false,
  top,
}: {
  master: Master;
  own?: boolean;
  /** Stands in place of the screen's header, for a tab. */
  top?: ReactNode;
}) {
  const { colors } = useTheme();
  const { locale, session } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const t = strings[locale];
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [product, setProduct] = useState<ProductItem | null>(null);
  const [tab, setTab] = useState<ProfileTab>("main");
  // Where the name and the contact row end, and where the tabs start.
  const place = useRef({ name: 0, actions: 0, tabs: 0, now: 0 });
  const [named, setNamed] = useState(false);
  const [docked, setDocked] = useState(false);
  const posts = useFeed(master.slug).data?.pages[0]?.length ?? 0;
  const placeName = usePlaceName();

  const status = openStatus(
    master.working_hours,
    new Date(),
    master.by_appointment,
  );
  const about = descriptionFor(
    locale,
    master.description,
    master.description_extra,
  ).trim();
  const rating = master.reviews && ratingFromStars(master.reviews.stars);
  const cover = master.cover_asset_id && publicImagePath(master.cover_asset_id);
  const avatar =
    master.avatar_asset_id && publicImagePath(master.avatar_asset_id);
  const areas = [
    ...new Set(
      master.service_country
        ? [locationMessages[locale].country]
        : [
            ...master.service_region_codes.map((code) =>
              placeName(`zone-${code}`),
            ),
            ...master.service_city_codes.map(placeName),
          ].filter(Boolean),
    ),
  ];
  const filled: Record<ProfileTab, boolean> = {
    main: true,
    feed: posts > 0,
    works: master.works.length > 0,
    catalog: master.products.length > 0,
    reviews: master.reviews !== null,
  };
  const tabs = profileTabIds.filter((id) => filled[id]);
  const shownTab = filled[tab] ? tab : "main";

  const open = (next: ProfileTab) => {
    setTab(next);
    // The new part starts at its beginning, right under the tabs.
    if (place.current.now > place.current.tabs)
      scroll.current?.scrollTo({ y: place.current.tabs, animated: false });
  };
  const write = (item?: ProductItem) => {
    setProduct(null);
    router.push({
      pathname: session ? "/messages/new" : "/login",
      params: { to: master.slug, ...(item ? { product: item.id } : {}) },
    });
  };
  const reviews = master.reviews && (
    <ReviewsBlock master={master} page={master.reviews} />
  );
  return (
    <View style={{ backgroundColor: colors.background, flex: 1 }}>
      {top ?? (
        <Stack.Screen
          options={{
            headerStyle: { backgroundColor: colors.background },
            title: named ? master.display_name : "",
          }}
        />
      )}
      <ScrollView
        ref={scroll}
        stickyHeaderIndices={tabs.length > 1 ? [1] : undefined}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }) => {
          const y = nativeEvent.contentOffset.y;
          place.current.now = y;
          setNamed(y > place.current.name && place.current.name > 0);
          setDocked(y > place.current.actions && place.current.actions > 0);
        }}
        contentContainerStyle={{
          paddingBottom: (own ? 24 : 100) + (top ? 0 : insets.bottom),
        }}
      >
        <View
          onLayout={({ nativeEvent }) => {
            place.current.tabs = nativeEvent.layout.height;
          }}
        >
          <Tap
            accessibilityLabel={master.display_name}
            disabled={!cover}
            dim={false}
            onPress={() => cover && openShots([{ path: cover }], 0)}
            style={[
              styles.cover,
              { backgroundColor: mix(colors.primary, colors.background, 0.16) },
            ]}
          >
            {cover && (
              <SiteImage
                path={withThumbWidth(cover, 960)}
                style={StyleSheet.absoluteFill}
              />
            )}
          </Tap>
          <View style={styles.identity}>
            <Pressable
              accessibilityRole="imagebutton"
              accessibilityLabel={master.display_name}
              disabled={!avatar}
              onPress={() => avatar && openShots([{ path: avatar }], 0)}
              style={[styles.avatar, { backgroundColor: colors.background }]}
            >
              <Avatar
                name={master.display_name}
                path={avatar && withThumbWidth(avatar, 480)}
                size={102}
              />
            </Pressable>
            <Text
              size={27}
              weight="semibold"
              accessibilityRole="header"
              onLayout={({ nativeEvent }) => {
                place.current.name =
                  COVER -
                  OVERLAP +
                  nativeEvent.layout.y +
                  nativeEvent.layout.height;
              }}
              style={styles.name}
            >
              {master.display_name}
            </Text>
            {master.category && (
              <Text
                style={[
                  styles.center,
                  {
                    color: mix(colors.foreground, colors.background, 0.84),
                    marginTop: 4,
                  },
                ]}
              >
                {locale === "he"
                  ? master.category.name_he
                  : master.category.name_ru}
              </Text>
            )}
            {rating && (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => open("reviews")}
                style={{ alignItems: "center", marginTop: 4 }}
              >
                <CardRating rating={rating} size={15} />
              </Pressable>
            )}
            <View style={styles.chips}>
              {status && (
                <Chip
                  dot={
                    status.state === "open"
                      ? "#2f9e5b"
                      : status.state === "later"
                        ? "#d08a1e"
                        : alpha(colors.foreground, 0.4)
                  }
                  title={
                    status.state === "open"
                      ? t.openNow.replace("{time}", status.until)
                      : status.state === "later"
                        ? t.opensAt.replace("{time}", status.from)
                        : t.closedNow
                  }
                />
              )}
              {master.by_appointment && <Chip title={t.byAppointment} />}
              {areas.length > 0 && (
                <Chip
                  pin
                  title={
                    areas.length > 2
                      ? `${areas.slice(0, 2).join(", ")} \u200e+${areas.length - 2}`
                      : areas.join(", ")
                  }
                />
              )}
            </View>
          </View>
          <View
            onLayout={({ nativeEvent }) => {
              place.current.actions =
                nativeEvent.layout.y + nativeEvent.layout.height;
            }}
            style={styles.actions}
          >
            {own ? (
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  title={t.editPage}
                  icon={
                    <Icon
                      name="edit"
                      size={20}
                      color={colors.primaryForeground}
                    />
                  }
                  onPress={() => router.push("/page")}
                  testID="edit-page"
                  style={{ flex: 1 }}
                />
                <IconAction
                  icon="share"
                  title={t.share}
                  onPress={() => shareMaster(master.slug, master.display_name)}
                />
              </View>
            ) : (
              <Contacts master={master} onWrite={() => write()} />
            )}
          </View>
        </View>
        {tabs.length > 1 && (
          <View
            accessibilityRole="tablist"
            style={{
              backgroundColor: colors.background,
              borderBottomColor: colors.border,
              borderBottomWidth: 1,
            }}
          >
            <SideScroll
              contentContainerStyle={{ gap: 4, paddingHorizontal: EDGE - 6 }}
            >
              {tabs.map((id) => (
                <TabButton
                  key={id}
                  title={profileTabLabels[locale][id]}
                  selected={id === shownTab}
                  onPress={() => open(id)}
                />
              ))}
            </SideScroll>
          </View>
        )}
        <View style={styles.body}>
          {shownTab === "main" && (
            <>
              <WorksStrip works={master.works} onAll={() => open("works")} />
              {master.products.length > 0 && (
                <View style={{ gap: 12 }}>
                  <SectionTitle title={t.services} />
                  <ProductList
                    products={master.products.slice(0, SERVICES)}
                    onOpen={setProduct}
                    footer={
                      master.products.length > SERVICES
                        ? {
                            title: `${t.allServices} · ${master.products.length}`,
                            onPress: () => open("catalog"),
                          }
                        : undefined
                    }
                  />
                </View>
              )}
              {about !== "" && (
                <View style={{ gap: 10 }}>
                  <SectionTitle title={t.about} />
                  <LongText
                    links
                    more={feedMessages[locale].readMore}
                    less={t.collapse}
                  >
                    {about}
                  </LongText>
                </View>
              )}
              <Hours hours={master.working_hours} />
              {areas.length > 0 && (
                <View style={{ gap: 10 }}>
                  <SectionTitle title={t.areas} />
                  <Text style={{ lineHeight: 25 }}>{areas.join(" · ")}</Text>
                </View>
              )}
              <Posts slug={master.slug} onAll={() => open("feed")} />
              {reviews}
            </>
          )}
          {shownTab === "feed" && <Posts slug={master.slug} />}
          {shownTab === "works" && (
            <PhotosTab slug={master.slug} works={master.works} />
          )}
          {shownTab === "catalog" && (
            <ProductList products={master.products} onOpen={setProduct} />
          )}
          {shownTab === "reviews" && reviews}
        </View>
      </ScrollView>
      {!own && docked && (
        <View
          style={[
            styles.dock,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: insets.bottom + 10,
            },
          ]}
        >
          <Contacts master={master} onWrite={() => write()} />
        </View>
      )}
      <ProductSheet
        product={product}
        own={own}
        onClose={() => setProduct(null)}
        onWrite={write}
      />
    </View>
  );
}

function Chip({
  title,
  dot,
  pin = false,
}: {
  title: string;
  dot?: string;
  pin?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: mix(colors.primary, colors.surface, 0.09),
          borderColor: alpha(colors.primary, 0.16),
        },
      ]}
    >
      {dot && (
        <View
          style={[
            styles.halo,
            {
              backgroundColor:
                dot.length > 7 ? "transparent" : alpha(dot, 0.22),
            },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: dot }]} />
        </View>
      )}
      {pin && <Icon name="pin" size={15} />}
      <Text size={13} numberOfLines={1} style={{ flexShrink: 1 }}>
        {title}
      </Text>
    </View>
  );
}

const COVER = 210;
const OVERLAP = 56;
const SERVICES = 3;

const styles = StyleSheet.create({
  actions: { marginTop: 20, paddingHorizontal: EDGE },
  avatar: {
    alignItems: "center",
    alignSelf: "center",
    borderRadius: 56,
    height: 112,
    justifyContent: "center",
    width: 112,
  },
  body: { gap: SECTION_GAP, paddingHorizontal: EDGE, paddingTop: 22 },
  center: { textAlign: "center" },
  chip: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    maxWidth: "100%",
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
    marginTop: 14,
  },
  cover: { height: COVER },
  dock: {
    borderTopWidth: 1,
    bottom: 0,
    end: 0,
    paddingHorizontal: EDGE,
    paddingTop: 10,
    position: "absolute",
    start: 0,
  },
  dot: { borderRadius: 4, height: 8, width: 8 },
  halo: {
    alignItems: "center",
    borderRadius: 7,
    height: 14,
    justifyContent: "center",
    marginHorizontal: -2,
    width: 14,
  },
  identity: { marginTop: -OVERLAP, paddingHorizontal: EDGE },
  name: {
    letterSpacing: -0.6,
    lineHeight: 33,
    marginTop: 12,
    textAlign: "center",
  },
});
