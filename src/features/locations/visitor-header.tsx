import type { Locale } from "@/i18n/config";
import { readVisitorCity } from "./public-data";
import { DEFAULT_VISITOR_CITY } from "./visitor";
import { VisitorCityControl } from "./visitor-control";
import type { LocationOption } from "./schema";

export async function VisitorCityHeader({ locale }: { locale: Locale }) {
  let code = DEFAULT_VISITOR_CITY;
  let hasPreference = false;
  let options: LocationOption[] = [
    { code, label: locale === "ru" ? "Тель-Авив — Яффо" : "תל אביב - יפו" },
  ];
  try {
    const result = await readVisitorCity(locale);
    code = result.code;
    hasPreference = result.hasPreference;
    // Only the chosen city: the picker fetches the full list itself.
    options = result.cities
      .filter((city) => city.code === code)
      .map((city) => ({
        code: city.code,
        label: locale === "ru" ? city.name_ru : city.name_he,
        search: `${city.name_ru} ${city.name_he} ${city.name_en ?? ""}`,
      }));
  } catch {
    // Keep the default city visible while reference data is unavailable.
  }
  return (
    <VisitorCityControl
      hasPreference={hasPreference}
      locale={locale}
      code={code}
      options={options}
    />
  );
}
