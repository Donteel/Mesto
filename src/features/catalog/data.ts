import "server-only";
import { publicClient } from "@/lib/supabase/public";
import type { Locale } from "@/i18n/config";
import { PAGE_SIZE, type CatalogFilters } from "./schema";
import { readReferences } from "@/features/references/data";
import { readPublicCities } from "@/features/locations/public-data";

export async function readCatalog(filters: CatalogFilters, locale: Locale) {
  const client = publicClient();
  const [profiles, cities, categories] = await Promise.all([
    client
      .rpc(
        "search_catalog",
        {
          search_text: filters.q,
          city: filters.city || undefined,
          category: filters.category || undefined,
        },
        { count: "exact" },
      )
      .select(
        "slug,display_name,description,theme_color,avatar_asset_id,category_code",
      )
      .range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1),
    readPublicCities(locale),
    readReferences(client, "categories", locale),
  ]);
  // PostgREST returns 416 for an offset beyond the last row. Treat this as an
  // empty page and fetch its count so the visitor can navigate back.
  const outOfRange = profiles.error?.code === "PGRST103";
  let count = profiles.count ?? 0;
  if (outOfRange) {
    const total = await client.rpc(
      "search_catalog",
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
  const missingCodes = [
    ...new Set((profiles.data ?? []).map((profile) => profile.category_code)),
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
    cities,
    categories,
    categoryLabels: [...categories, ...(inactiveLabels?.data ?? [])],
  };
}
