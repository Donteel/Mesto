import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { matchesCategory } from "@/features/categories/search";
import { locationMessages } from "@/features/locations/messages";
import {
  categoryRank,
  groupOfCategory,
  OTHER_GROUP,
  serviceGroups,
} from "@/features/services/groups";
import { useApp } from "~/app-state";
import { nameOf, useReferences } from "~/data";
import { ServiceIcon } from "~/service-icon";
import { strings } from "~/strings";
import { mix, radius, useTheme } from "~/theme";
import { Field, Loading, Notice, Offline, Tap, Text } from "~/ui";

export default function Services() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { locale } = useApp();
  const categories = useReferences("categories");
  const [query, setQuery] = useState("");
  const sections = useMemo(() => {
    const words = query.trim();
    return [...serviceGroups, OTHER_GROUP]
      .map((item) => ({
        key: item.slug,
        icon: item.icon,
        title: item[locale],
        data: (categories.data ?? [])
          .filter(
            (row) =>
              groupOfCategory(row.code) === item.slug &&
              (!words ||
                matchesCategory(
                  {
                    code: row.code,
                    label: nameOf(row, locale),
                    search: `${row.name_ru} ${row.name_he}`,
                  },
                  words,
                )),
          )
          .sort((a, b) => categoryRank(a.code) - categoryRank(b.code)),
      }))
      .filter((section) => section.data.length > 0);
  }, [categories.data, query, locale]);
  if (categories.isPending) return <Loading />;
  if (categories.isError)
    return <Offline onRetry={() => void categories.refetch()} />;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{
        flexGrow: 1,
        gap: 16,
        padding: 16,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <Field
        value={query}
        onChangeText={setQuery}
        placeholder={strings[locale].search}
        accessibilityLabel={strings[locale].search}
        autoCorrect={false}
        testID="service-search"
      />
      {sections.length === 0 && (
        <Notice title={locationMessages[locale].empty} />
      )}
      {sections.length > 0 && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {sections.map((section, index) => (
            <View
              key={section.key}
              style={[
                styles.group,
                index > 0 && {
                  borderTopColor: colors.border,
                  borderTopWidth: 1,
                },
              ]}
            >
              <View style={styles.head}>
                <ServiceIcon name={section.icon} />
                <Text
                  size={16}
                  weight="semibold"
                  accessibilityRole="header"
                  style={{ flex: 1 }}
                >
                  {section.title}
                </Text>
              </View>
              <View style={styles.items}>
                {section.data.map((item) => (
                  <Tap
                    key={item.code}
                    onPress={() =>
                      router.dismissTo({
                        pathname: "/",
                        params: { category: item.code },
                      })
                    }
                    style={styles.item}
                  >
                    <Text
                      style={{
                        color: mix(colors.foreground, colors.surface, 0.86),
                      }}
                    >
                      {nameOf(item, locale)}
                    </Text>
                  </Tap>
                ))}
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: 1, paddingHorizontal: 16 },
  group: { gap: 4, paddingVertical: 14 },
  head: { alignItems: "center", flexDirection: "row", gap: 10 },
  // Tall enough for a finger, close enough to read as one list.
  item: { borderRadius: 8, justifyContent: "center", minHeight: 40 },
  items: {
    columnGap: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    paddingStart: 40,
  },
});
