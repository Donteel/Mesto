import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";

export type ReferenceRow = {
  code: string;
  name_ru: string;
  name_he: string;
  name_en?: string;
  region_code?: string | null;
};
type Table = "cities" | "categories";
const BATCH_SIZE = 100;

// The Data API caps responses at 100 rows. Load the whole reference list with
// deterministic ordering, rather than silently truncating dropdown options.
// The first page tells the total; the other pages are then read at once, not
// one after another (about 1,250 cities are 13 pages).
export async function readReferences(
  client: SupabaseClient<Database>,
  table: Table,
  locale: Locale,
): Promise<ReferenceRow[]> {
  const page = (offset: number) =>
    client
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
  const first = await page(0);
  if (first.error || first.count === null)
    throw new Error("Unable to load service reference data");
  const rows = [...((first.data ?? []) as unknown as ReferenceRow[])];
  const total = first.count;
  if (!first.data?.length || rows.length >= total) return rows;
  const offsets: number[] = [];
  for (let offset = rows.length; offset < total; offset += BATCH_SIZE)
    offsets.push(offset);
  const rest = await Promise.all(offsets.map(page));
  for (const result of rest) {
    if (result.error) throw new Error("Unable to load service reference data");
    rows.push(...((result.data ?? []) as unknown as ReferenceRow[]));
  }
  // A row added between the requests could repeat at a page boundary.
  const seen = new Set<string>();
  return rows.filter((row) => !seen.has(row.code) && seen.add(row.code));
}

// Cities change only with migrations; categories when an admin saves one
// (which clears this copy at once). Every public page reads both lists, so
// they are kept in server memory instead of being read again per request.
const TTL_MS: Record<Table, number> = {
  cities: 60 * 60 * 1000,
  categories: 5 * 60 * 1000,
};
const memory = new Map<
  string,
  { expires: number; rows: Promise<ReferenceRow[]> }
>();

/** Active cities or categories as anyone sees them, shared between requests. */
export function readPublicReferences(
  table: Table,
  locale: Locale,
): Promise<ReferenceRow[]> {
  const key = `${table}:${locale}`;
  const now = Date.now();
  const hit = memory.get(key);
  // Callers get their own array, so a sort in one page cannot reach another.
  if (hit && hit.expires > now) return hit.rows.then((rows) => rows.slice());
  const rows = readReferences(publicClient(), table, locale);
  const entry = { expires: now + TTL_MS[table], rows };
  memory.set(key, entry);
  // A failed read is not kept, so the next request tries again.
  rows.catch(() => {
    if (memory.get(key) === entry) memory.delete(key);
  });
  return rows.then((list) => list.slice());
}

/** Drop the shared copy, e.g. after an admin changed a category. */
export function forgetPublicReferences(table?: Table) {
  for (const key of [...memory.keys()])
    if (!table || key.startsWith(`${table}:`)) memory.delete(key);
}
