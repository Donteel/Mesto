import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { catalogMessages } from "@/features/catalog/messages";
import { landingMessages } from "@/features/landing/messages";
import { reviewMessages } from "@/features/reviews/messages";
import { useApp } from "~/app-state";
import {
  nameOf,
  useCatalog,
  usePlaceName,
  usePopularCategories,
  useReferences,
  useReviewsShown,
  type Sort,
} from "~/data";
import { MasterCard } from "~/master-card";
import { SectionTitle } from "~/parts";
import { strings } from "~/strings";
import { alpha, useTheme } from "~/theme";
import {
  Button,
  Chip,
  fonts,
  Icon,
  isRTL,
  Loading,
  Logo,
  Notice,
  Offline,
  Tap,
  Text,
} from "~/ui";

export default function Search() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { locale, city, change } = useApp();
  const t = strings[locale];
  const words = catalogMessages[locale];
  const { category = "" } = useLocalSearchParams<{ category?: string }>();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const list = useRef<FlatList>(null);
  const placeName = usePlaceName();
  const categories = useReferences("categories").data;
  const selected = categories?.find((row) => row.code === category);
  const reviews = useReviewsShown();
  const popular = usePopularCategories().data;
  const client = landingMessages[locale].client;
  const [sort, setSort] = useState<Sort>("");
  const [heroEnd, setHeroEnd] = useState(0);
  const choose = (code: string) => router.setParams({ category: code });

  useEffect(() => {
    const timer = setTimeout(
      () => setQ(text.trim().replace(/\s+/g, " ")),
      text.trim() ? 400 : 0,
    );
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [q, city, category, sort]);

  const catalog = useCatalog({ q, city, category, sort });
  const masters = catalog.data?.pages.flatMap((page) => page.entries) ?? [];
  const first = catalog.data?.pages[0];
  const searching = q !== "" || category !== "";

  const start = !searching;
  const search = (
    <View
      style={[
        styles.search,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <TextInput
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => setQ(text.trim())}
        placeholder={client.searchPlaceholder}
        accessibilityLabel={client.searchLabel}
        placeholderTextColor={alpha(colors.foreground, 0.6)}
        cursorColor={colors.primary}
        returnKeyType="search"
        maxLength={120}
        autoCorrect={false}
        testID="search"
        style={[
          styles.input,
          { color: colors.foreground, textAlign: isRTL() ? "right" : "left" },
        ]}
      />
      {text !== "" && (
        <Tap
          onPress={() => setText("")}
          accessibilityLabel={words.reset}
          style={styles.clear}
        >
          <Icon name="close" size={20} />
        </Tap>
      )}
      <Button
        title={client.search}
        onPress={() => {
          Keyboard.dismiss();
          setQ(text.trim().replace(/\s+/g, " "));
          // Without words the button simply leads to everybody.
          if (!text.trim())
            list.current?.scrollToOffset({ offset: heroEnd, animated: true });
        }}
        style={styles.find}
      />
    </View>
  );
  const chosen = (popular ?? [])
    .map((code) => categories?.find((row) => row.code === code))
    .filter((row) => row !== undefined)
    .slice(0, 6);
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={styles.top}>
        <Logo />
        <Tap
          onPress={() => router.push("/city")}
          accessibilityLabel={`${words.city}: ${placeName(city)}`}
          style={styles.city}
          testID="city"
        >
          <Text
            size={14}
            weight="medium"
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            {placeName(city)}
          </Text>
          <Icon name="down" size={16} />
        </Tap>
      </View>
      <FlatList
        ref={list}
        data={masters}
        keyExtractor={(item) => item.slug}
        renderItem={({ item }) => (
          <MasterCard master={item} rated={reviews.enabled} />
        )}
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (catalog.hasNextPage && !catalog.isFetchingNextPage)
            void catalog.fetchNextPage();
        }}
        refreshControl={
          <RefreshControl
            refreshing={catalog.isRefetching && !catalog.isFetchingNextPage}
            onRefresh={() => void catalog.refetch()}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 16 }}>
            {/* One field in one place: it keeps the text and the keyboard. */}
            <View
              onLayout={({ nativeEvent }) =>
                setHeroEnd(nativeEvent.layout.y + nativeEvent.layout.height)
              }
              style={
                start && [styles.hero, { backgroundColor: colors.heroStart }]
              }
            >
              {start && (
                <Text
                  size={34}
                  weight="semibold"
                  accessibilityRole="header"
                  style={styles.title}
                >
                  {client.title}
                </Text>
              )}
              {search}
              {start && (
                <View style={styles.chips}>
                  {chosen.map((row) => (
                    <Choice
                      key={row.code}
                      title={nameOf(row, locale)}
                      onPress={() => choose(row.code)}
                    />
                  ))}
                  <Choice
                    title={t.allServices}
                    icon="arrow"
                    onPress={() => router.push("/services")}
                  />
                </View>
              )}
            </View>
            {selected && (
              <View style={styles.chips}>
                <Chip
                  title={nameOf(selected, locale)}
                  icon="close"
                  selected
                  onPress={() => choose("")}
                />
              </View>
            )}
            {start ? (
              <SectionTitle title={t.specialists} />
            ) : (
              first &&
              first.count > 0 && (
                <View>
                  <Text size={14} weight="medium">
                    {`${words.count}: ${first.count}`}
                  </Text>
                  {first.corrected && (
                    <Text size={14} tone="soft">
                      {words.corrected.replace("{q}", first.corrected)}
                    </Text>
                  )}
                </View>
              )
            )}
            {reviews.rated && masters.length > 1 && (
              <View style={[styles.sort, { borderBottomColor: colors.border }]}>
                {(
                  [
                    ["", reviewMessages[locale].sortDefault],
                    ["rating", reviewMessages[locale].sortRating],
                  ] as const
                ).map(([id, title]) => (
                  <Tap
                    key={id}
                    accessibilityState={{ selected: id === sort }}
                    onPress={() => setSort(id)}
                    style={styles.sortItem}
                  >
                    <Text
                      size={14}
                      weight={id === sort ? "semibold" : "regular"}
                      tone={id === sort ? "primary" : "soft"}
                    >
                      {title}
                    </Text>
                  </Tap>
                ))}
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          catalog.isPending ? (
            <Loading />
          ) : catalog.isError ? (
            <Offline onRetry={() => void catalog.refetch()} />
          ) : (
            <View>
              <Notice
                title={
                  city
                    ? words.cityEmpty.replace("{city}", placeName(city))
                    : words.empty
                }
              />
              {city !== "" && (
                <Button
                  kind="outline"
                  title={words.wholeCountry}
                  onPress={() => change({ city: "" })}
                />
              )}
            </View>
          )
        }
        ListFooterComponent={
          catalog.isFetchingNextPage ? (
            <ActivityIndicator color={colors.primary} />
          ) : undefined
        }
      />
    </View>
  );
}

/** A white pill on the colored panel. */
function Choice({
  title,
  icon,
  onPress,
}: {
  title: string;
  icon?: "arrow";
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Tap
      onPress={onPress}
      hitSlop={3}
      style={[
        styles.choice,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text
        size={14}
        weight={icon ? "semibold" : "regular"}
        tone={icon ? "primary" : "foreground"}
      >
        {title}
      </Text>
      {icon && <Icon name={icon} size={16} color={colors.primary} />}
    </Tap>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
  },
  city: {
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    flexShrink: 1,
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 8,
  },
  clear: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 40,
  },
  find: { borderRadius: 11, minHeight: 46 },
  hero: { borderRadius: 24, gap: 16, padding: 20, paddingVertical: 24 },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    height: 46,
    minWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 0,
  },
  list: { flexGrow: 1, gap: 16, padding: 16, paddingTop: 4 },
  search: {
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    padding: 6,
  },
  sort: { borderBottomWidth: 1, flexDirection: "row", gap: 24 },
  sortItem: { justifyContent: "center", minHeight: 44 },
  title: { letterSpacing: -1.1, lineHeight: 39 },
  top: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
});
