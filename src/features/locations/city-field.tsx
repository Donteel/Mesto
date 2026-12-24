"use client";
import { useMemo } from "react";
import { Tokenizer } from "@astryxdesign/core/Tokenizer";
import type { SearchSource } from "@astryxdesign/core/Typeahead";
import { MestoAstryx } from "@/components/astryx/provider";
import type { Locale } from "@/i18n/config";
import { locationMessages } from "./messages";
import type { LocationOption, ServiceArea } from "./schema";
import { matchesLocation } from "./search";
import "./editor.css";

type CityItem = { id: string; label: string };

/** The city search field; ServiceAreaEditor downloads it when shown. */
export default function CityField({
  locale,
  cities,
  area,
  onChange,
}: {
  locale: Locale;
  cities: LocationOption[];
  area: ServiceArea;
  onChange: (area: ServiceArea) => void;
}) {
  const t = locationMessages[locale];
  const byCode = useMemo(
    () => new Map(cities.map((city) => [city.code, city])),
    [cities],
  );
  const source = useMemo<SearchSource<CityItem>>(() => {
    const all = cities.map((city) => ({ id: city.code, label: city.label }));
    return {
      search: (query) =>
        all.filter((item) => matchesLocation(byCode.get(item.id)!, query)),
      bootstrap: () => all,
    };
  }, [cities, byCode]);
  const chosen = area.serviceCities.map((code) => ({
    id: code,
    label: byCode.get(code)?.label ?? code,
  }));
  return (
    <MestoAstryx locale={locale}>
      <Tokenizer<CityItem>
        label={t.cities}
        description={`${t.selected}: ${area.serviceCities.length}`}
        placeholder={t.search}
        searchSource={source}
        value={chosen}
        onChange={(items) =>
          onChange({
            ...area,
            serviceCities: items.map((item) => item.id),
          })
        }
        hasEntriesOnFocus
        maxMenuItems={50}
        emptySearchText={t.empty}
        startIcon="search"
        width="100%"
      />
    </MestoAstryx>
  );
}
