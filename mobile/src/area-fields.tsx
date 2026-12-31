import { useMemo, useState } from "react";
import { View } from "react-native";
import { locationMessages } from "@/features/locations/messages";
import {
  regionCodes,
  type LocationOption,
  type ServiceArea,
} from "@/features/locations/schema";
import { locationOptions, matchesLocation } from "@/features/locations/search";
import { useApp } from "./app-state";
import { nameOf, useReferences } from "./data";
import { OptionRow } from "./option-row";
import { ListCard, SwitchRow } from "./parts";
import { Chip, Field, Text } from "./ui";

const FOUND = 12;

/** The whole country, zones and separate cities. */
export function AreaFields({
  value,
  onChange,
}: {
  value: ServiceArea;
  onChange: (value: ServiceArea) => void;
}) {
  const { locale } = useApp();
  const t = locationMessages[locale];
  const cities = useReferences("cities").data;
  const [query, setQuery] = useState("");
  const options = useMemo<LocationOption[]>(
    () =>
      locationOptions(
        (cities ?? []).map((row) => ({
          code: row.code,
          label: nameOf(row, locale),
          search: `${row.name_ru} ${row.name_he} ${row.name_en ?? ""}`,
        })),
        locale,
        false,
      ),
    [cities, locale],
  );
  const names = new Map(options.map((option) => [option.code, option.label]));
  const chosen = new Set(value.serviceCities);
  const found = query.trim()
    ? options
        .filter(
          (option) =>
            !chosen.has(option.code) && matchesLocation(option, query),
        )
        .slice(0, FOUND)
    : [];
  const toggle = <T,>(list: readonly T[], item: T) =>
    list.includes(item) ? list.filter((one) => one !== item) : [...list, item];
  return (
    <>
      <ListCard>
        {[
          <SwitchRow
            key="country"
            title={t.country}
            value={value.serviceCountry}
            testID="area-country"
            onChange={(serviceCountry) =>
              onChange({ ...value, serviceCountry })
            }
          />,
        ]}
      </ListCard>
      {!value.serviceCountry && (
        <>
          <View style={{ gap: 8 }}>
            <Text size={14} weight="medium">
              {t.regions}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {regionCodes.map((code) => (
                <Chip
                  key={code}
                  framed
                  title={t[code]}
                  selected={value.serviceRegions.includes(code)}
                  onPress={() =>
                    onChange({
                      ...value,
                      serviceRegions: toggle(value.serviceRegions, code),
                    })
                  }
                />
              ))}
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <Field
              label={t.cities}
              value={query}
              onChangeText={setQuery}
              placeholder={t.search}
              autoCorrect={false}
              testID="area-search"
            />
            {query.trim() !== "" &&
              (found.length ? (
                <ListCard>
                  {found.map((option) => (
                    <OptionRow
                      key={option.code}
                      title={option.label}
                      onPress={() => {
                        onChange({
                          ...value,
                          serviceCities: [...value.serviceCities, option.code],
                        });
                        setQuery("");
                      }}
                    />
                  ))}
                </ListCard>
              ) : (
                <Text tone="soft">{t.empty}</Text>
              ))}
            {value.serviceCities.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {value.serviceCities.map((code) => (
                  <Chip
                    key={code}
                    selected
                    icon="close"
                    title={names.get(code) ?? code}
                    onPress={() =>
                      onChange({
                        ...value,
                        serviceCities: toggle(value.serviceCities, code),
                      })
                    }
                  />
                ))}
              </View>
            )}
          </View>
        </>
      )}
    </>
  );
}
