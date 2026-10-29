"use client";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { locationMessages } from "./messages";
import { regionCodes, type LocationOption, type ServiceArea } from "./schema";

export function ServiceAreaEditor({
  locale,
  cities,
  area,
  onChange,
  invalid,
}: {
  locale: Locale;
  cities: LocationOption[];
  area: ServiceArea;
  onChange: (area: ServiceArea) => void;
  invalid: boolean;
}) {
  const t = locationMessages[locale];
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase();
  const matches = cities
    .filter(
      (c) =>
        !needle ||
        `${c.label} ${c.search ?? ""}`.toLocaleLowerCase().includes(needle),
    )
    .slice(0, 40);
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
          <div>
            <label
              htmlFor="service-city-search"
              className="text-sm font-medium"
            >
              {t.cities}
            </label>
            <input
              id="service-city-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.search}
              dir="auto"
              className="mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2"
            />
            <p role="status" className="mt-2 text-xs text-foreground/70">
              {t.selected}: {area.serviceCities.length}
            </p>
            {area.serviceCities.length > 0 && (
              <div className="mt-2 flex max-h-36 flex-wrap gap-2 overflow-y-auto">
                {area.serviceCities.map((code) => (
                  <button
                    type="button"
                    key={code}
                    onClick={() => toggle("serviceCities", code)}
                    aria-label={`${t.remove}: ${cities.find((c) => c.code === code)?.label ?? code}`}
                    className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs"
                  >
                    {cities.find((c) => c.code === code)?.label ?? code} ×
                  </button>
                ))}
              </div>
            )}
            <div
              tabIndex={0}
              role="group"
              aria-label={t.cities}
              className="mt-3 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-border bg-surface p-2 focus-visible:outline-2 focus-visible:outline-primary"
            >
              {matches.length ? (
                matches.map((c) => (
                  <label
                    key={c.code}
                    className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-background"
                  >
                    <input
                      type="checkbox"
                      checked={area.serviceCities.includes(c.code)}
                      onChange={() => toggle("serviceCities", c.code)}
                      className="size-4 shrink-0 accent-primary"
                    />
                    {c.label}
                  </label>
                ))
              ) : (
                <p className="p-2 text-sm">{t.empty}</p>
              )}
            </div>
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
