"use client";

import { SearchSelect } from "@/components/astryx/search-select";
import type { Locale } from "@/i18n/config";
import { matchesCategory, type CategoryOption } from "./search";

// One search field for a category; the native select is the no-JS fallback.
export function CategorySelect({
  locale,
  options,
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  emptyLabel,
  invalid = false,
}: {
  locale: Locale;
  options: CategoryOption[];
  id: string;
  name: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  emptyLabel: string;
  invalid?: boolean;
}) {
  const searchLabel = locale === "ru" ? "Поиск категории" : "חיפוש תחום";
  const noResults =
    locale === "ru"
      ? "Категории не найдены. Попробуйте другое название."
      : "לא נמצאו תחומים. נסו שם אחר.";
  return (
    <SearchSelect
      locale={locale}
      id={id}
      name={name}
      label={searchLabel}
      placeholder={searchLabel}
      emptyText={noResults}
      items={options}
      matches={matchesCategory}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      invalid={invalid}
      describedBy={invalid ? `${id}-error` : undefined}
      emptyLabel={emptyLabel}
      nativeOptions={options.map((option) => (
        <option key={option.code} value={option.code}>
          {option.label}
        </option>
      ))}
    />
  );
}
