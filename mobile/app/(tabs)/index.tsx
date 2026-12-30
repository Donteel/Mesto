import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { catalogMessages } from "@/features/catalog/messages";
import { groupOfCategory, serviceGroups } from "@/features/services/groups";
import { useApp } from "~/app-state";
import {
  nameOf,
  useCatalog,
  usePlaceName,
  useReferences,
  useReviewsShown,
} from "~/data";
import { MasterCard } from "~/master-card";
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
  const rated = useReviewsShown();

  useEffect(() => {
    const timer = setTimeout(
      () => setQ(text.trim().replace(/\s+/g, " ")),
      text.trim() ? 400 : 0,
    );
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [q, city, category]);

  const catalog = useCatalog({ q, city, category });
  const masters = catalog.data?.pages.flatMap((page) => page.entries) ?? [];
  const first = catalog.data?.pages[0];
  const searching = q !== "" || category !== "";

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
          <Icon name="pin" size={18} color={colors.primary} />
          <Text weight="medium" numberOfLines={1} style={{ flexShrink: 1 }}>
            {placeName(city)}
          </Text>
        </Tap>
      </View>
      <View
        style={[
          styles.search,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Icon name="search" color={alpha(colors.foreground, 0.6)} />
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => setQ(text.trim())}
          placeholder={t.searchPlaceholder}
          accessibilityLabel={t.searchPlaceholder}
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
            hitSlop={12}
          >
            <Icon name="close" size={20} />
          </Tap>
        )}
      </View>
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
        >
          {selected ? (
            <Chip
              title={nameOf(selected, locale)}
              icon="close"
              selected
              onPress={() => router.setParams({ category: "" })}
            />
          ) : (
            <>
              <Chip
                title={t.allServices}
                onPress={() => router.push("/services")}
              />
              {serviceGroups
                .filter((group) =>
                  categories?.some(
                    (row) => groupOfCategory(row.code) === group.slug,
                  ),
                )
                .map((group) => (
                  <Chip
                    key={group.slug}
                    title={group[locale]}
                    onPress={() =>
                      router.push({
                        pathname: "/services",
                        params: { group: group.slug },
                      })
                    }
                  />
                ))}
            </>
          )}
        </ScrollView>
      </View>
      {catalog.isPending ? (
        <Loading />
      ) : catalog.isError && !masters.length ? (
        <Offline onRetry={() => void catalog.refetch()} />
      ) : (
        <FlatList
          ref={list}
          data={masters}
          keyExtractor={(item) => item.slug}
          renderItem={({ item }) => <MasterCard master={item} rated={rated} />}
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
            searching && first && first.count > 0 ? (
              <View>
                <Text size={14} tone="soft">
                  {`${words.count}: ${first.count}`}
                </Text>
                {first.corrected && (
                  <Text size={14} tone="soft">
                    {words.corrected.replace("{q}", first.corrected)}
                  </Text>
                )}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <View>
              <Notice title={words.empty} />
              {city !== "" && (
                <Button
                  kind="outline"
                  title={words.wholeCountry}
                  onPress={() => change({ city: "" })}
                />
              )}
            </View>
          }
          ListFooterComponent={
            catalog.isFetchingNextPage ? (
              <ActivityIndicator color={colors.primary} />
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  city: {
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    flexShrink: 1,
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 8,
  },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    height: 50,
    padding: 0,
  },
  list: { flexGrow: 1, gap: 12, padding: 16, paddingTop: 4 },
  search: {
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    marginHorizontal: 16,
    paddingHorizontal: 14,
  },
  top: {
    alignItems: "center",
    flexDirection: "row",
    gap: 16,
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
