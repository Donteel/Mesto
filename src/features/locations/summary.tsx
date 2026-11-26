import "server-only";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { locationMessages } from "./messages";
import { regionCodes } from "./schema";

type ServiceArea = {
  locale: Locale;
  country: boolean;
  cities: string[];
  regions: string[];
};

/** Served regions first, then cities outside them, in the visitor's language. */
export async function serviceAreaNames({
  locale,
  country,
  cities,
  regions,
}: ServiceArea) {
  const t = locationMessages[locale];
  const names: string[] = [];
  if (country) names.push(t.country);
  else {
    for (const code of regionCodes)
      if (regions.includes(code)) names.push(t[code]);
    const extra = cities;
    if (extra.length) {
      const client = publicClient();
      for (let i = 0; i < extra.length; i += 80) {
        const { data, error } = await client
          .from("cities")
          .select("code,name_ru,name_he,region_code")
          .in("code", extra.slice(i, i + 80));
        if (error) throw new Error("Unable to load service area labels");
        names.push(
          ...data
            .filter((c) => !regions.includes(c.region_code ?? ""))
            .map((c) => (locale === "ru" ? c.name_ru : c.name_he)),
        );
      }
    }
  }
  return names;
}

export async function ServiceAreaSummary(props: ServiceArea) {
  const t = locationMessages[props.locale];
  const names = await serviceAreaNames(props);
  if (!names.length) return null;
  return (
    <section className="mt-6 rounded-xl border border-border bg-background/70 p-4">
      <h2 className="text-sm font-medium text-foreground/70">{t.areas}</h2>
      <p className="mt-2 text-sm leading-relaxed">{names.join(" · ")}</p>
    </section>
  );
}
