import "server-only";
import { publicClient } from "@/lib/supabase/public";
import type { Locale } from "@/i18n/config";
import { PAGE_SIZE, type CatalogFilters } from "./schema";
import { readReviewConfig } from "@/features/reviews/data";
import { readPublicReferences } from "@/features/references/data";
import { readPublicCities } from "@/features/locations/public-data";
import { regionCodes } from "@/features/locations/schema";

const profileColumns =
  "slug,display_name,description,theme_color,avatar_asset_id,category_code,city_code,service_country,service_city_codes,service_region_codes,working_hours,by_appointment,extra_category_codes,description_extra,rating_count,rating_sum";

/**
 * `near` puts masters who serve the visitor's city first in a search over the
 * whole country.
 */
export async function readCatalog(
  filters: CatalogFilters,
  locale: Locale,
  near?: string,
) {
  const result = await searchCatalog(filters, locale, near);
  if (result.count || !filters.q) return result;
  // Nobody found: maybe a word is misspelled («сантехнк»).
  const fixed = await publicClient().rpc("catalog_search_correction", {
    search_text: filters.q,
  });
  if (fixed.error || !fixed.data) return result;
  const corrected = await searchCatalog(
    { ...filters, q: fixed.data.slice(0, 120) },
    locale,
    near,
  );
  return corrected.count || corrected.countryCount || corrected.recommendations
    ? { ...corrected, correctedQuery: fixed.data }
    : result;
}

async function searchCatalog(
  filters: CatalogFilters,
  locale: Locale,
  near?: string,
) {
  const client = publicClient();
  // How many masters the same search finds in the whole country.
  const country =
    filters.city && (filters.q || filters.category)
      ? client.rpc(
          "search_catalog",
          {
            search_text: filters.q,
            category: filters.category || undefined,
          },
          { count: "exact", head: true },
        )
      : null;
  const [profiles, cities, categories, ratings, nationwide] = await Promise.all(
    [
      client
        .rpc(
          "search_catalog_ranked",
          {
            search_text: filters.q,
            city: filters.city || undefined,
            category: filters.category || undefined,
            order_by: filters.sort || undefined,
            near_city: filters.city ? undefined : near,
          },
          { count: "exact" },
        )
        .select(profileColumns)
        .range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1),
      readPublicCities(locale),
      readPublicReferences("categories", locale),
      readReviewConfig(),
      country,
    ],
  );
  // PostgREST returns 416 for an offset beyond the last row. Treat this as an
  // empty page and fetch its count so the visitor can navigate back.
  const outOfRange = profiles.error?.code === "PGRST103";
  let count = profiles.count ?? 0;
  if (outOfRange) {
    const total = await client.rpc(
      "search_catalog_ranked",
      {
        search_text: filters.q,
        city: filters.city || undefined,
        category: filters.category || undefined,
      },
      { count: "exact", head: true },
    );
    if (total.error) throw new Error("Unable to load catalog");
    count = total.count ?? 0;
  }
  if (profiles.error && !outOfRange) throw new Error("Unable to load catalog");
  const selectedCity = cities.find((row) => row.code === filters.city);
  const region = regionCodes.find((code) => code === selectedCity?.region_code);
  let recommendations: {
    region: (typeof regionCodes)[number];
    profiles: NonNullable<typeof profiles.data>;
    count: number;
    unavailable: boolean;
  } | null = null;
  if (
    count === 0 &&
    region &&
    (!filters.category ||
      categories.some((row) => row.code === filters.category))
  ) {
    const regional = await client
      .rpc(
        "search_catalog_ranked",
        {
          search_text: filters.q,
          city: `zone-${region}`,
          category: filters.category || undefined,
          order_by: filters.sort || undefined,
        },
        { count: "exact" },
      )
      .select(profileColumns)
      .range(0, PAGE_SIZE - 1);
    if (regional.error || regional.data?.length) {
      recommendations = {
        region,
        profiles: regional.data ?? [],
        count: regional.count ?? 0,
        unavailable: Boolean(regional.error),
      };
    }
  }
  const missingCodes = [
    ...new Set(
      [...(profiles.data ?? []), ...(recommendations?.profiles ?? [])].map(
        (profile) => profile.category_code,
      ),
    ),
  ].filter((code) => !categories.some((row) => row.code === code));
  const inactiveLabels = missingCodes.length
    ? await client
        .from("categories")
        .select("code,name_ru,name_he")
        .in("code", missingCodes)
    : null;
  if (inactiveLabels?.error) throw new Error("Unable to load category labels");
  return {
    profiles: profiles.data ?? [],
    count,
    /** Null when not asked or unknown. */
    countryCount: nationwide?.error ? null : (nationwide?.count ?? null),
    correctedQuery: null as string | null,
    recommendations,
    cities,
    categories,
    ratings,
    categoryLabels: [...categories, ...(inactiveLabels?.data ?? [])],
  };
}
