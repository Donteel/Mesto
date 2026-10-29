import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { Locale } from "@/i18n/config";

type ReferenceRow = {
  code: string;
  name_ru: string;
  name_he: string;
  name_en?: string;
  region_code?: string | null;
};
const BATCH_SIZE = 100;

// The Data API caps responses at 100 rows. Load the whole reference list with
// deterministic ordering, rather than silently truncating dropdown options.
export async function readReferences(
  client: SupabaseClient<Database>,
  table: "cities" | "categories",
  locale: Locale,
): Promise<ReferenceRow[]> {
  const rows: ReferenceRow[] = [];
  for (let offset = 0; ; offset += BATCH_SIZE) {
    const { data, error, count } = await client
      .from(table)
      .select(
        table === "cities"
          ? "code,name_ru,name_he,name_en,region_code"
          : "code,name_ru,name_he",
        { count: "exact" },
      )
      .eq("active", true)
      .order(locale === "ru" ? "name_ru" : "name_he")
      .order("code")
      .range(offset, offset + BATCH_SIZE - 1);
    if (error || count === null)
      throw new Error("Unable to load service reference data");
    rows.push(...((data ?? []) as unknown as ReferenceRow[]));
    if (!data?.length || rows.length >= count) return rows;
  }
}
