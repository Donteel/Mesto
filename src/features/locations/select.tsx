"use client";
import { useMemo } from "react";
import { SearchSelect } from "@/components/astryx/search-select";
import type { Locale } from "@/i18n/config";
import { locationMessages } from "./messages";
import { regionCodes, type LocationOption } from "./schema";
import { locationOptions, matchesLocation } from "./search";
import { useLocationOptions } from "./use-location-options";

// One search field for a city (and, in the catalog, a region). Choosing a
// suggestion changes the value; the native select is the no-JS fallback.
export function LocationSelect({
  locale,
  options,
  id,
  name,
  value,
  defaultValue,
  onChange,
  includeRegions = false,
  emptyLabel,
  invalid = false,
  label,
}: {
  locale: Locale;
  options: LocationOption[];
  id: string;
  name: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  includeRegions?: boolean;
  emptyLabel: string;
  invalid?: boolean;
  /** Accessible name of the search field; the select uses its own label. */
  label?: string;
}) {
  const t = locationMessages[locale];
  // Pages send only the chosen place; the full list arrives when idle.
  const all = useLocationOptions(locale, options, true);
  const ordered = useMemo(
    () => locationOptions(all, locale, includeRegions),
    [all, locale, includeRegions],
  );
  const search = useMemo(
    () => new Map(ordered.map((option) => [option.code, option])),
    [ordered],
  );
  const matches = useMemo(
    () => (item: { code: string }, query: string) =>
      matchesLocation(search.get(item.code)!, query),
    [search],
  );
  const placeholder = includeRegions ? t.cityOrRegion : t.search;
  return (
    <SearchSelect
      locale={locale}
      id={id}
      name={name}
      label={label ?? placeholder}
      placeholder={placeholder}
      emptyText={t.empty}
      items={ordered}
      matches={matches}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      invalid={invalid}
      emptyLabel={emptyLabel}
      nativeOptions={
        <>
          {includeRegions && (
            <optgroup label={t.regionGroup}>
              {regionCodes.map((code) => (
                <option key={code} value={`zone-${code}`}>
                  {t[code]}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label={t.cityGroup}>
            {ordered
              .filter((o) => !o.code.startsWith("zone-"))
              .map((o) => (
                <option key={o.code} value={o.code}>
                  {o.label}
                </option>
              ))}
          </optgroup>
        </>
      }
    />
  );
}
