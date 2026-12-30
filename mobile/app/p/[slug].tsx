import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { paletteForColor } from "@/features/appearance/palettes";
import { israelClock, openStatus } from "@/features/catalog/presentation";
import { formatPrice } from "@/features/catalog/price";
import { feedMessages } from "@/features/feed/messages";
import { hoursMessages } from "@/features/hours/messages";
import { workingHoursSchema } from "@/features/hours/schema";
import { locationMessages } from "@/features/locations/messages";
import { chatMessages } from "@/features/messages/messages";
import { productImagePath, type ProductItem } from "@/features/products/schema";
import { productMessages } from "@/features/products/messages";
import { descriptionFor } from "@/features/profiles/description-language";
import { whatsappContactUrl } from "@/features/profiles/whatsapp-contact";
import { reviewMessages } from "@/features/reviews/messages";
import { ratingFromStars } from "@/features/reviews/rating";
import type { Review } from "@/features/reviews/schema";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { workMediaPath, type WorkItem } from "@/features/works/schema";
import { useApp } from "~/app-state";
import { useFeed, useMaster, usePlaceName, type Master } from "~/data";
import { shortDate } from "~/dates";
import { openLink, shareMaster } from "~/links";
import { LongText } from "~/long-text";
import { publicImagePath, Rating } from "~/master-card";
import { PaletteScope } from "~/palette-scope";
import { PostCard } from "~/post-card";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import {
  Avatar,
  Button,
  Card,
  Chip,
  Icon,
  Loading,
  Notice,
  Offline,
  SiteImage,
  Tap,
  Text,
} from "~/ui";
import { openShots } from "~/viewer";

export default function MasterScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { locale } = useApp();
  const master = useMaster(slug);
  if (master.isPending) return <Loading />;
  if (master.data)
    return (
      <PaletteScope palette={paletteForColor(master.data.theme_color).id}>
        <MasterPage master={master.data} />
      </PaletteScope>
    );
  if (master.isError) return <Offline onRetry={() => void master.refetch()} />;
  return <Notice title={strings[locale].notFound} />;
}

function MasterPage({ master }: { master: Master }) {
  const { colors } = useTheme();
  const { locale, session } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const t = strings[locale];
  const [product, setProduct] = useState<ProductItem | null>(null);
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

  const write = (item?: ProductItem) => {
    setProduct(null);
    router.push({
      pathname: session ? "/messages/new" : "/login",
      params: { to: master.slug, ...(item ? { product: item.id } : {}) },
    });
  };
  return (
    <View style={{ backgroundColor: colors.background, flex: 1 }}>
      <Stack.Screen
        options={{
          headerStyle: { backgroundColor: colors.background },
          title: master.display_name,
          headerRight: () => (
            <Tap
              onPress={() => shareMaster(master.slug, master.display_name)}
              accessibilityLabel={t.share}
              style={styles.round}
            >
              <Icon name="share" />
            </Tap>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        {cover ? (
          <Tap
            accessibilityLabel={t.works}
            onPress={() => openShots([{ path: cover }], 0)}
            style={{ aspectRatio: 16 / 9, backgroundColor: colors.muted }}
          >
            <SiteImage
              path={withThumbWidth(cover, 960)}
              style={StyleSheet.absoluteFill}
            />
          </Tap>
        ) : (
          <View style={{ backgroundColor: colors.muted, height: 72 }} />
        )}
        <View style={styles.body}>
          <View style={styles.identity}>
            <Pressable
              accessibilityRole="imagebutton"
              accessibilityLabel={master.display_name}
              disabled={!avatar}
              onPress={() => avatar && openShots([{ path: avatar }], 0)}
              style={[
                styles.avatar,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.background,
                },
              ]}
            >
              <Avatar
                name={master.display_name}
                path={avatar && withThumbWidth(avatar, 480)}
                size={92}
              />
            </Pressable>
            <Text size={24} weight="semibold" accessibilityRole="header">
              {master.display_name}
            </Text>
            {master.category && (
              <Text size={16} tone="soft">
                {locale === "he"
                  ? master.category.name_he
                  : master.category.name_ru}
              </Text>
            )}
            {rating && rating.count > 0 && <Rating rating={rating} size={16} />}
            <View style={styles.chips}>
              {status && (
                <Chip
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
            </View>
          </View>
          {about !== "" && (
            <Section title={t.about}>
              <LongText
                links
                more={feedMessages[locale].readMore}
                less={t.collapse}
              >
                {about}
              </LongText>
            </Section>
          )}
          <Works works={master.works} />
          <Services products={master.products} onOpen={setProduct} />
          <Areas master={master} />
          <Hours master={master} />
          <Reviews reviews={master.reviews?.reviews ?? []} />
          <Posts slug={master.slug} />
        </View>
      </ScrollView>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: insets.bottom + 10,
          },
        ]}
      >
        <Button
          title={chatMessages[locale].write}
          icon={<Icon name="chat" color={colors.primaryForeground} />}
          onPress={() => write()}
          testID="write"
          style={{ flex: 1 }}
        />
        <Contacts master={master} />
      </View>
      <ProductSheet
        product={product}
        master={master}
        onClose={() => setProduct(null)}
        onWrite={write}
      />
    </View>
  );
}

function Contacts({ master }: { master: Master }) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const box = [styles.contact, { borderColor: colors.border }];
  return (
    <>
      {master.whatsapp && (
        <Tap
          accessibilityLabel="WhatsApp"
          onPress={() => openLink(whatsappContactUrl(master.whatsapp!, locale))}
          style={box}
        >
          <Icon name="whatsapp" color="#1f9d55" size={26} />
        </Tap>
      )}
      {master.phone && (
        <Tap
          accessibilityLabel={strings[locale].call}
          onPress={() => openLink(`tel:${master.phone}`)}
          style={box}
        >
          <Icon name="phone" color={colors.primary} size={24} />
        </Tap>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <Text size={19} weight="semibold" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function ShowAll({ onPress }: { onPress: () => void }) {
  const t = strings[useApp().locale];
  return <Button kind="outline" title={t.showAll} onPress={onPress} />;
}

const WORKS = 9;
function Works({ works }: { works: WorkItem[] }) {
  const { colors } = useTheme();
  const t = strings[useApp().locale];
  const [all, setAll] = useState(false);
  if (!works.length) return null;
  const shown = all ? works : works.slice(0, WORKS);
  const shots = works.map((work) => ({
    path: workMediaPath(work.assetId, work.kind === "video"),
    video: work.kind === "video" ? workMediaPath(work.assetId) : undefined,
    caption: work.caption,
  }));
  return (
    <Section title={t.works}>
      <View style={styles.grid}>
        {shown.map((work, index) => (
          <Tap
            key={work.assetId}
            accessibilityLabel={work.caption || `${t.works} ${index + 1}`}
            onPress={() => openShots(shots, index)}
            style={[styles.work, { backgroundColor: colors.muted }]}
          >
            <SiteImage
              path={withThumbWidth(shots[index].path, 480)}
              style={StyleSheet.absoluteFill}
            />
            {work.kind === "video" && (
              <View style={styles.play}>
                <Icon name="play" color="#ffffff" fill="#ffffff" size={18} />
              </View>
            )}
          </Tap>
        ))}
      </View>
      {shown.length < works.length && <ShowAll onPress={() => setAll(true)} />}
    </Section>
  );
}

const SERVICES = 5;
function Services({
  products,
  onOpen,
}: {
  products: ProductItem[];
  onOpen: (product: ProductItem) => void;
}) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const t = strings[locale];
  const [all, setAll] = useState(false);
  if (!products.length) return null;
  const shown = all ? products : products.slice(0, SERVICES);
  return (
    <Section title={t.services}>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {shown.map((item, index) => (
          <Tap
            key={item.id}
            accessibilityLabel={item.name}
            onPress={() => onOpen(item)}
            style={[
              styles.service,
              index > 0 && {
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <SiteImage
              path={withThumbWidth(productImagePath(item.asset_id), 192)}
              style={[styles.thumb, { backgroundColor: colors.muted }]}
            />
            <View style={{ flex: 1 }}>
              <Text weight="medium" numberOfLines={2}>
                {item.name}
              </Text>
              {item.description.trim() !== "" && (
                <Text size={13} tone="soft" numberOfLines={1}>
                  {item.description.trim().split("\n")[0]}
                </Text>
              )}
            </View>
            <Text size={16} weight="semibold" tone="primary">
              {formatPrice(item.price_agorot / 100, locale)}
            </Text>
          </Tap>
        ))}
      </Card>
      {shown.length < products.length && (
        <ShowAll onPress={() => setAll(true)} />
      )}
    </Section>
  );
}

function ProductSheet({
  product,
  master,
  onClose,
  onWrite,
}: {
  product: ProductItem | null;
  master: Master;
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
              style={[styles.product, { backgroundColor: colors.muted }]}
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
          <View style={styles.sheetBar}>
            <Button
              title={t.contact}
              onPress={() => onWrite(product)}
              style={{ flex: 1 }}
            />
            <Contacts master={master} />
          </View>
        </View>
      )}
    </Modal>
  );
}

function Areas({ master }: { master: Master }) {
  const { locale } = useApp();
  const placeName = usePlaceName();
  const names = master.service_country
    ? [locationMessages[locale].country]
    : [
        ...master.service_region_codes.map((code) => placeName(`zone-${code}`)),
        ...master.service_city_codes.map(placeName),
      ].filter(Boolean);
  if (!names.length) return null;
  return (
    <Section title={strings[locale].areas}>
      <View style={styles.chips}>
        {[...new Set(names)].map((name) => (
          <Chip key={name} title={name} />
        ))}
      </View>
    </Section>
  );
}

function Hours({ master }: { master: Master }) {
  const { locale } = useApp();
  const t = hoursMessages[locale];
  const parsed = workingHoursSchema.safeParse(master.working_hours);
  if (!parsed.success || !parsed.data) return null;
  const today = israelClock().day;
  return (
    <Section title={t.title}>
      <Card style={{ gap: 10 }}>
        {parsed.data.map((day, index) => {
          const weight = index === today ? "semibold" : "regular";
          return (
            <View key={index} style={styles.day}>
              <Text weight={weight}>{t.days[index]}</Text>
              <Text weight={weight} tone={day ? "foreground" : "soft"}>
                {day ? `\u2066${day.open}–${day.close}\u2069` : t.closed}
              </Text>
            </View>
          );
        })}
      </Card>
    </Section>
  );
}

function Reviews({ reviews }: { reviews: Review[] }) {
  const { locale } = useApp();
  const t = reviewMessages[locale];
  const shown = reviews.filter((review) => review.status === "published");
  if (!shown.length) return null;
  return (
    <Section title={t.title}>
      {shown.map((review) => (
        <Card key={review.id} style={{ gap: 8 }}>
          <View style={styles.day}>
            <Text weight="semibold" style={{ flexShrink: 1 }}>
              {review.author ?? t.anonymous}
            </Text>
            <View
              accessible
              accessibilityLabel={t.starsLabel(review.rating)}
              style={{ flexDirection: "row" }}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <Icon
                  key={star}
                  name="star"
                  size={16}
                  color="#d99a1c"
                  fill={star <= review.rating ? "#d99a1c" : "none"}
                />
              ))}
            </View>
          </View>
          <Text size={13} tone="soft">
            {shortDate(review.created_at)}
          </Text>
          {review.body !== "" && (
            <LongText more={t.readMore} limit={420}>
              {review.body}
            </LongText>
          )}
          {review.reply && (
            <View style={{ gap: 4, paddingStart: 12 }}>
              <Text size={14} weight="medium">
                {t.replyTitle}
              </Text>
              <Text>{review.reply}</Text>
            </View>
          )}
        </Card>
      ))}
    </Section>
  );
}

const POSTS = 3;
function Posts({ slug }: { slug: string }) {
  const { locale } = useApp();
  const feed = useFeed(slug);
  const [all, setAll] = useState(false);
  const posts = feed.data?.pages.flat() ?? [];
  if (!posts.length) return null;
  const more = !all ? posts.length > POSTS : feed.hasNextPage;
  return (
    <Section title={strings[locale].posts}>
      {(all ? posts : posts.slice(0, POSTS)).map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
      {more && (
        <Button
          kind="outline"
          title={feedMessages[locale].more}
          busy={feed.isFetchingNextPage}
          onPress={() => (all ? void feed.fetchNextPage() : setAll(true))}
        />
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignSelf: "flex-start",
    borderRadius: 50,
    borderWidth: 4,
    marginStart: -4,
    marginTop: -54,
  },
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  body: { gap: 28, paddingHorizontal: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  contact: {
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    height: 50,
    justifyContent: "center",
    width: 54,
  },
  day: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  identity: { gap: 6 },
  play: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    margin: "auto",
    width: 36,
  },
  product: { aspectRatio: 4 / 3, borderRadius: 16 },
  round: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  service: { alignItems: "center", flexDirection: "row", gap: 12, padding: 12 },
  sheet: {
    borderTopEndRadius: 24,
    borderTopStartRadius: 24,
    maxHeight: "85%",
    padding: 16,
  },
  sheetBar: { flexDirection: "row", gap: 10, paddingTop: 14 },
  thumb: { borderRadius: 12, height: 60, width: 60 },
  work: { aspectRatio: 1, borderRadius: 12, width: "32%" },
});
