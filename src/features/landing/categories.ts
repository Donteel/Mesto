import "server-only";
import { publicClient } from "@/lib/supabase/public";
import { readPublicReferences } from "@/features/references/data";
import type { Locale } from "@/i18n/config";

// Categories that already have published specialists anywhere in the country,
// most populated first, so every shortcut on the home page leads to results.
export async function readPopularCategories(locale: Locale, limit = 6) {
  const client = publicClient();
  const [profiles, categories] = await Promise.all([
    client
      .rpc("search_catalog", { search_text: "" })
      .select("category_code")
      .range(0, 499),
    readPublicReferences("categories", locale),
  ]);
  if (profiles.error) throw new Error("Unable to load popular categories");
  const counts = new Map<string, number>();
  for (const row of profiles.data ?? [])
    if (row.category_code)
      counts.set(row.category_code, (counts.get(row.category_code) ?? 0) + 1);
  return categories
    .filter((row) => counts.has(row.code))
    .sort((a, b) => (counts.get(b.code) ?? 0) - (counts.get(a.code) ?? 0))
    .slice(0, limit)
    .map((row) => ({
      code: row.code,
      name: locale === "ru" ? row.name_ru : row.name_he,
    }));
}
