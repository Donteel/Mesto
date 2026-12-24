"use client";
import { LazyPartFallback, useLazyPart } from "@/components/ui/use-lazy-part";
import type { Locale } from "@/i18n/config";
import { locationMessages } from "./messages";
import { regionCodes, type LocationOption, type ServiceArea } from "./schema";

export const loadCityField = () => import("./city-field");

export function ServiceAreaEditor({
  locale,
  cities,
  area,
  onChange,
  invalid,
  active = true,
}: {
  locale: Locale;
  cities: LocationOption[];
  area: ServiceArea;
  onChange: (area: ServiceArea) => void;
  invalid: boolean;
  /** False while the section is out of sight: its field waits to download. */
  active?: boolean;
}) {
  const t = locationMessages[locale];
  const { Part, failed, retry } = useLazyPart(
    loadCityField,
    active && !area.serviceCountry,
  );
  const toggle = (key: "serviceCities" | "serviceRegions", code: string) =>
    onChange({
      ...area,
      [key]: area[key].includes(code as never)
        ? area[key].filter((c) => c !== code)
        : [...area[key], code],
    });
  return (
    <section
      id="service-areas"
      aria-labelledby="service-areas-title"
      className="space-y-4 rounded-2xl border border-border bg-background/60 p-4"
    >
      <h2 id="service-areas-title" className="text-lg font-semibold">
        {t.title}
      </h2>
      <p className="text-sm leading-relaxed text-foreground/70">{t.hint}</p>
      <input
        type="hidden"
        name="serviceCountry"
        value={String(area.serviceCountry)}
      />
      {area.serviceCities.map((c) => (
        <input key={c} type="hidden" name="serviceCities" value={c} />
      ))}
      {area.serviceRegions.map((c) => (
        <input key={c} type="hidden" name="serviceRegions" value={c} />
      ))}
      <label className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 font-medium">
        <input
          type="checkbox"
          checked={area.serviceCountry}
          onChange={(e) =>
            onChange({ ...area, serviceCountry: e.target.checked })
          }
          className="size-4 accent-primary"
        />
        {t.country}
      </label>
      {area.serviceCountry ? (
        <p className="text-sm text-primary">{t.countryHint}</p>
      ) : (
        <>
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">{t.regions}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {regionCodes.map((code) => (
                <label
                  key={code}
                  className="flex items-center gap-2 rounded-lg bg-surface p-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={area.serviceRegions.includes(code)}
                    onChange={() => toggle("serviceRegions", code)}
                    className="size-4 accent-primary"
                  />
                  {t[code]}
                </label>
              ))}
            </div>
          </fieldset>
          <div id="service-cities">
            {Part ? (
              <Part
                locale={locale}
                cities={cities}
                area={area}
                onChange={onChange}
              />
            ) : (
              <LazyPartFallback
                locale={locale}
                failed={failed}
                retry={retry}
                className="min-h-[6.5rem]"
              />
            )}
          </div>
        </>
      )}
      {invalid && (
        <p role="alert" className="text-sm text-danger">
          {t.choose}
        </p>
      )}
    </section>
  );
}
