import { useMemo, useState } from "react";
import { matchesCategory } from "@/features/categories/search";
import { locationMessages } from "@/features/locations/messages";
import { useApp } from "./app-state";
import { nameOf, useReferences } from "./data";
import { OptionRow } from "./option-row";
import { ListCard } from "./parts";
import { strings } from "./strings";
import { Field, Text } from "./ui";

/** Categories by name; tapping a chosen one again takes it off. */
export function CategoryList({
  chosen,
  onPress,
}: {
  chosen: readonly string[];
  onPress: (code: string) => void;
}) {
  const { locale } = useApp();
  const rows = useReferences("categories").data;
  const [query, setQuery] = useState("");
  const options = useMemo(() => {
    const collator = new Intl.Collator(locale);
    return (rows ?? [])
      .map((row) => ({
        code: row.code,
        label: nameOf(row, locale),
        search: `${row.name_ru} ${row.name_he}`,
      }))
      .sort((a, b) => collator.compare(a.label, b.label));
  }, [rows, locale]);
  const found = query.trim()
    ? options.filter((option) => matchesCategory(option, query))
    : options;
  return (
    <>
      <Field
        value={query}
        onChangeText={setQuery}
        placeholder={strings[locale].search}
        accessibilityLabel={strings[locale].search}
        autoCorrect={false}
        testID="category-search"
      />
      {found.length ? (
        <ListCard>
          {found.map((option) => (
            <OptionRow
              key={option.code}
              title={option.label}
              selected={chosen.includes(option.code)}
              onPress={() => onPress(option.code)}
            />
          ))}
        </ListCard>
      ) : (
        <Text tone="soft">{locationMessages[locale].empty}</Text>
      )}
    </>
  );
}

export function useCategoryName() {
  const { locale } = useApp();
  const rows = useReferences("categories").data;
  return (code: string) => {
    const row = rows?.find((item) => item.code === code);
    return row ? nameOf(row, locale) : "";
  };
}
