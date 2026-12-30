import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { locationMessages } from "@/features/locations/messages";
import { locationOptions, matchesLocation } from "@/features/locations/search";
import { useApp } from "~/app-state";
import { nameOf, useReferences } from "~/data";
import { OptionRow } from "~/option-row";
import { Field, Loading, Notice, Offline } from "~/ui";

export default function City() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, city, change } = useApp();
  const t = locationMessages[locale];
  const cities = useReferences("cities");
  const [query, setQuery] = useState("");
  const options = useMemo(
    () => [
      { code: "", label: t.all },
      ...locationOptions(
        (cities.data ?? []).map((row) => ({
          code: row.code,
          label: nameOf(row, locale),
          search: `${row.name_ru} ${row.name_he} ${row.name_en ?? ""}`,
        })),
        locale,
        true,
      ),
    ],
    [cities.data, locale, t],
  );
  const found = query.trim()
    ? options.filter((option) => matchesLocation(option, query))
    : options;
  if (cities.isPending) return <Loading />;
  if (cities.isError) return <Offline onRetry={() => void cities.refetch()} />;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16 }}>
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder={t.search}
          accessibilityLabel={t.search}
          autoCorrect={false}
          testID="city-search"
        />
      </View>
      <FlatList
        data={found}
        keyExtractor={(option) => option.code}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom }}
        renderItem={({ item }) => (
          <OptionRow
            title={item.label}
            selected={item.code === city}
            onPress={() => {
              change({ city: item.code });
              router.back();
            }}
          />
        )}
        ListEmptyComponent={<Notice title={t.empty} />}
      />
    </View>
  );
}
