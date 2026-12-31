import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { israelClock } from "@/features/catalog/presentation";
import { formatPrice } from "@/features/catalog/price";
import { feedMessages } from "@/features/feed/messages";
import { hoursMessages } from "@/features/hours/messages";
import { workingHoursSchema } from "@/features/hours/schema";
import { chatMessages } from "@/features/messages/messages";
import { photoMessages } from "@/features/photos/messages";
import {
  albumItems,
  parseCollections,
  photoPath,
  WALL_ALBUM,
} from "@/features/photos/schema";
import { productMessages } from "@/features/products/messages";
import { productImagePath, type ProductItem } from "@/features/products/schema";
import { whatsappContactUrl } from "@/features/profiles/whatsapp-contact";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import type { WorkItem } from "@/features/works/schema";
import { useApp, useSite } from "./app-state";
import { useFeed, type Master } from "./data";
import { openLink, shareMaster } from "./links";
import { ListCard, SectionTitle, shade, TextLink } from "./parts";
import { PostCard } from "./post-card";
import { SideScroll } from "./side-scroll";
import { strings } from "./strings";
import { EDGE, mix, useTheme } from "./theme";
import { Button, Icon, SiteImage, Tap, Text } from "./ui";
import { openShots } from "./viewer";

/* Ways to reach the master */

/** The main way first, as large as it can be; the others as pictures. */
export function Contacts({
  master,
  onWrite,
  share = true,
}: {
  master: Master;
  onWrite: () => void;
  share?: boolean;
}) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const t = strings[locale];
  const ways = [
    master.whatsapp && {
      id: "whatsapp",
      icon: "whatsapp" as const,
      title: "WhatsApp",
      run: () => openLink(whatsappContactUrl(master.whatsapp!, locale)),
    },
    master.phone && {
      id: "call",
      icon: "phone" as const,
      title: t.call,
      run: () => openLink(`tel:${master.phone}`),
    },
    {
      id: "write",
      icon: "chat" as const,
      title: chatMessages[locale].write,
      run: onWrite,
    },
    share && {
      id: "share",
      icon: "share" as const,
      title: t.share,
      run: () => shareMaster(master.slug, master.display_name),
    },
  ].filter((way) => way !== null && typeof way === "object");
  const [main, ...rest] = ways;
  return (
    <View style={styles.contacts}>
      <Button
        title={main.title}
        icon={
          <Icon name={main.icon} size={20} color={colors.primaryForeground} />
        }
        onPress={main.run}
        testID={main.id}
        style={{ flex: 1 }}
      />
      {rest.map((way) => (
        <IconAction
          key={way.id}
          icon={way.icon}
          title={way.title}
          testID={way.id}
          onPress={way.run}
        />
      ))}
    </View>
  );
}

export function IconAction({
  icon,
  title,
  onPress,
  testID,
}: {
  icon: "phone" | "chat" | "share" | "whatsapp";
  title: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Tap
      accessibilityLabel={title}
      onPress={onPress}
      testID={testID}
      style={[
        styles.action,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Icon name={icon} size={20} />
    </Tap>
  );
}

/* Photos and videos */

const openWorks = (items: WorkItem[], index: number) =>
  openShots(
    items.map((item) => ({
      path: photoPath(item, item.kind === "video"),
      video: item.kind === "video" ? photoPath(item) : undefined,
      caption: item.caption,
    })),
    index,
  );

function Photo({ item, width }: { item: WorkItem; width: 480 | 960 }) {
  return (
    <>
      <SiteImage
        path={withThumbWidth(photoPath(item, item.kind === "video"), width)}
        style={StyleSheet.absoluteFill}
      />
      {item.kind === "video" && (
        <View style={[styles.play, { backgroundColor: shade }]}>
          <Icon name="play" size={18} color="#ffffff" fill="#ffffff" />
        </View>
      )}
    </>
  );
}

const STRIP = 12;
export function WorksStrip({
  works,
  onAll,
}: {
  works: WorkItem[];
  onAll: () => void;
}) {
  const { colors } = useTheme();
  const t = photoMessages[useApp().locale];
  if (!works.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <SectionTitle
        title={t.title}
        action={
          <TextLink
            arrow
            title={`${t.all} · ${works.length}`}
            onPress={onAll}
            testID="all-works"
          />
        }
      />
      <SideScroll
        testID="works-strip"
        style={{ marginHorizontal: -EDGE }}
        contentContainerStyle={{ gap: 10, paddingHorizontal: EDGE }}
      >
        {works.slice(0, STRIP).map((item, index) => (
          <Tap
            key={item.assetId}
            accessibilityLabel={`${item.kind === "video" ? t.video : t.photo} ${index + 1}`}
            onPress={() => openWorks(works, index)}
            style={[styles.stripTile, { backgroundColor: colors.muted }]}
          >
            <Photo item={item} width={480} />
          </Tap>
        ))}
      </SideScroll>
    </View>
  );
}

export function PhotoGrid({ items }: { items: WorkItem[] }) {
  const { colors } = useTheme();
  const t = photoMessages[useApp().locale];
  const { width } = useWindowDimensions();
  const columns = width >= 700 ? 5 : 3;
  const side = Math.floor((width - 2 * EDGE - 4 * (columns - 1)) / columns);
  return (
    <View style={styles.grid}>
      {items.map((item, index) => (
        <Tap
          key={item.assetId}
          accessibilityLabel={`${item.kind === "video" ? t.video : t.photo} ${index + 1}`}
          onPress={() => openWorks(items, index)}
          style={[
            styles.gridTile,
            { backgroundColor: colors.muted, height: side, width: side },
          ]}
        >
          <Photo item={item} width={480} />
        </Tap>
      ))}
    </View>
  );
}

/** Albums first, then every photo. */
export function PhotosTab({
  slug,
  works,
}: {
  slug: string;
  works: WorkItem[];
}) {
  const { colors } = useTheme();
  const { client } = useSite();
  const t = photoMessages[useApp().locale];
  const [chosen, setChosen] = useState<string | null>(null);
  const collections = useQuery({
    queryKey: ["master", slug, "photos"],
    queryFn: async () => {
      const result = await client.rpc("profile_photos", { target_slug: slug });
      if (result.error) throw new Error(result.error.code);
      return parseCollections(result.data);
    },
  }).data;
  const albums = [
    ...(collections?.albums ?? []).map((album) => ({
      id: album.id,
      title: album.title,
      items: albumItems(album, works),
    })),
    ...(collections?.wall.length
      ? [{ id: WALL_ALBUM, title: t.wall, items: collections.wall }]
      : []),
  ].filter((album) => album.items.length > 0);
  const album = albums.find((item) => item.id === chosen);
  if (album)
    return (
      <View style={{ gap: 12 }}>
        <View style={styles.albumHead}>
          <Tap
            accessibilityLabel={t.back}
            onPress={() => setChosen(null)}
            style={styles.albumBack}
          >
            <Icon name="back" />
          </Tap>
          <View style={{ flex: 1 }}>
            <SectionTitle title={album.title} count={album.items.length} />
          </View>
        </View>
        <PhotoGrid items={album.items} />
      </View>
    );
  return (
    <View style={{ gap: 12 }}>
      {albums.length > 0 && (
        <>
          <SectionTitle title={t.albums} />
          <View style={styles.albums}>
            {albums.map((item) => (
              <Tap
                key={item.id}
                onPress={() => setChosen(item.id)}
                style={styles.album}
              >
                <View
                  style={[styles.albumCover, { backgroundColor: colors.muted }]}
                >
                  <SiteImage
                    path={withThumbWidth(
                      photoPath(item.items[0], item.items[0].kind === "video"),
                      480,
                    )}
                    style={StyleSheet.absoluteFill}
                  />
                </View>
                <View style={styles.albumName}>
                  <Text weight="semibold" numberOfLines={1} style={{ flex: 1 }}>
                    {item.title}
                  </Text>
                  <Text tone="soft">{String(item.items.length)}</Text>
                </View>
              </Tap>
            ))}
          </View>
        </>
      )}
      <SectionTitle title={t.allPhotos} count={works.length} />
      <PhotoGrid items={works} />
    </View>
  );
}

/* Goods and services */

export function ProductList({
  products,
  onOpen,
  footer,
}: {
  products: ProductItem[];
  onOpen: (product: ProductItem) => void;
  /** «Все услуги · 13» under the first ones. */
  footer?: { title: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  const { locale } = useApp();
  return (
    <ListCard>
      {[
        ...products.map((item) => (
          <Tap
            key={item.id}
            accessibilityLabel={`${productMessages[locale].open}: ${item.name}`}
            onPress={() => onOpen(item)}
            style={styles.product}
          >
            <SiteImage
              path={withThumbWidth(productImagePath(item.asset_id), 192)}
              style={[styles.thumb, { backgroundColor: colors.muted }]}
            />
            <View style={{ flex: 1 }}>
              <Text
                weight="semibold"
                numberOfLines={2}
                style={{ lineHeight: 20, textAlign: "auto" }}
              >
                {item.name}
              </Text>
              {item.description.trim() !== "" && (
                <Text
                  size={13}
                  tone="soft"
                  numberOfLines={1}
                  style={{ textAlign: "auto" }}
                >
                  {item.description.trim().split("\n")[0]}
                </Text>
              )}
            </View>
            <Text size={16} weight="semibold" tone="primary">
              {formatPrice(item.price_agorot / 100, locale)}
            </Text>
          </Tap>
        )),
        footer && (
          <Tap key="all" onPress={footer.onPress} style={styles.more}>
            <Text weight="semibold" tone="primary">
              {footer.title}
            </Text>
          </Tap>
        ),
      ]}
    </ListCard>
  );
}

export function ProductSheet({
  product,
  own,
  onClose,
  onWrite,
}: {
  product: ProductItem | null;
  own: boolean;
  onClose: () => void;
  onWrite: (product: ProductItem) => void;
}) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const insets = useSafeAreaInsets();
  const t = productMessages[locale];
  return (
    <Modal
      visible={product !== null}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel={strings[locale].close}
        onPress={onClose}
        style={{ backgroundColor: "rgba(0,0,0,0.45)", flex: 1 }}
      />
      {product && (
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              paddingBottom: insets.bottom + 16,
            },
          ]}
        >
          <ScrollView contentContainerStyle={{ gap: 12 }}>
            <SiteImage
              path={withThumbWidth(productImagePath(product.asset_id), 960)}
              contentFit="contain"
              style={[styles.photo, { backgroundColor: colors.muted }]}
            />
            <Text size={20} weight="semibold">
              {product.name}
            </Text>
            <Text size={19} weight="semibold" tone="primary">
              {formatPrice(product.price_agorot / 100, locale)}
            </Text>
            {product.description.trim() !== "" && (
              <Text>{product.description.trim()}</Text>
            )}
          </ScrollView>
          {!own && (
            <View style={styles.sheetBar}>
              <Button
                title={t.contact}
                onPress={() => onWrite(product)}
                testID="ask-product"
              />
            </View>
          )}
        </View>
      )}
    </Modal>
  );
}

/* When and where */

export function Hours({ hours }: { hours: unknown }) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const t = hoursMessages[locale];
  const own = strings[locale];
  const [open, setOpen] = useState(false);
  const parsed = workingHoursSchema.safeParse(hours);
  if (!parsed.success || !parsed.data) return null;
  const today = israelClock().day;
  const days = parsed.data
    .map((day, index) => ({ day, index }))
    .filter(({ index }) => open || index === today);
  return (
    <View style={{ gap: 6 }}>
      <SectionTitle
        title={t.title}
        action={
          <TextLink
            title={open ? own.collapse : own.week}
            onPress={() => setOpen(!open)}
          />
        }
      />
      <View
        style={[
          styles.hours,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {open && (
          <Text size={12} tone="soft" style={{ paddingTop: 6 }}>
            {own.israelTime}
          </Text>
        )}
        {days.map(({ day, index }, row) => {
          const now = index === today;
          const look = {
            size: 15,
            tone: now ? ("primary" as const) : ("foreground" as const),
            weight: now ? ("semibold" as const) : ("regular" as const),
          };
          return (
            <View
              key={index}
              style={[
                styles.day,
                row > 0 && {
                  borderTopColor: colors.border,
                  borderTopWidth: StyleSheet.hairlineWidth,
                },
              ]}
            >
              <Text {...look}>
                {now && !open ? `${own.today}, ` : ""}
                {now && !open ? t.days[index].toLowerCase() : t.days[index]}
              </Text>
              <Text {...look}>
                {day ? `\u2066${day.open}–${day.close}\u2069` : t.closed}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* Posts */

const POSTS = 3;
export function Posts({ slug, onAll }: { slug: string; onAll?: () => void }) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const feed = useFeed(slug);
  const posts = feed.data?.pages.flat() ?? [];
  if (!posts.length) return null;
  const shown = onAll ? posts.slice(0, POSTS) : posts;
  return (
    <View style={{ gap: 12 }}>
      {onAll && (
        <SectionTitle
          title={feedMessages[locale].wall}
          action={
            posts.length > POSTS && (
              <TextLink arrow title={strings[locale].showAll} onPress={onAll} />
            )
          }
        />
      )}
      {shown.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
      {!onAll && feed.hasNextPage && (
        <Button
          kind="outline"
          title={feedMessages[locale].more}
          busy={feed.isFetchingNextPage}
          onPress={() => void feed.fetchNextPage()}
          style={{ borderColor: mix(colors.primary, colors.border, 0.3) }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  album: {
    borderRadius: 14,
    flexBasis: "47%",
    flexGrow: 1,
    gap: 8,
    maxWidth: "49%",
  },
  albumBack: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    marginStart: -12,
    width: 44,
  },
  albumCover: { aspectRatio: 4 / 3, borderRadius: 14, overflow: "hidden" },
  albumHead: { alignItems: "center", flexDirection: "row" },
  albumName: { flexDirection: "row", gap: 8 },
  albums: {
    columnGap: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 12,
    rowGap: 16,
  },
  contacts: { flexDirection: "row", gap: 8 },
  day: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    paddingVertical: 9,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  gridTile: { borderRadius: 12 },
  hours: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 4,
  },
  more: { alignItems: "center", paddingHorizontal: 18, paddingVertical: 14 },
  play: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    margin: "auto",
    width: 36,
  },
  photo: { aspectRatio: 4 / 3, borderRadius: 16 },
  product: { alignItems: "center", flexDirection: "row", gap: 14, padding: 12 },
  sheet: {
    borderTopEndRadius: 24,
    borderTopStartRadius: 24,
    maxHeight: "85%",
    padding: 16,
  },
  sheetBar: { paddingTop: 14 },
  stripTile: { aspectRatio: 3 / 4, borderRadius: 16, width: 148 },
  thumb: { borderRadius: 12, height: 64, width: 64 },
});
