import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { SectionList, View } from "react-native";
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
import { OptionRow } from "~/option-row";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Field, Loading, Notice, Offline, Text } from "~/ui";

export default function Services() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { locale } = useApp();
  const { group } = useLocalSearchParams<{ group?: string }>();
  const categories = useReferences("categories");
  const [query, setQuery] = useState("");
  const sections = useMemo(() => {
    const words = query.trim();
    return [...serviceGroups, OTHER_GROUP]
      .filter((item) => words || !group || item.slug === group)
      .map((item) => ({
        key: item.slug,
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
  }, [categories.data, query, group, locale]);
  if (categories.isPending) return <Loading />;
  if (categories.isError)
    return <Offline onRetry={() => void categories.refetch()} />;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16 }}>
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder={strings[locale].search}
          accessibilityLabel={strings[locale].search}
          autoCorrect={false}
        />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(row) => row.code}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom }}
        renderSectionHeader={({ section }) => (
          <Text
            weight="semibold"
            size={14}
            tone="primary"
            accessibilityRole="header"
            style={{
              backgroundColor: colors.background,
              paddingBottom: 6,
              paddingHorizontal: 20,
              paddingTop: 16,
            }}
          >
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <OptionRow
            title={nameOf(item, locale)}
            onPress={() =>
              router.dismissTo({
                pathname: "/",
                params: { category: item.code },
              })
            }
          />
        )}
        ListEmptyComponent={<Notice title={locationMessages[locale].empty} />}
      />
    </View>
  );
}
