import "server-only";
import { publicClient } from "@/lib/supabase/public";
import type { ProfileExtras } from "./price";

export type { ProfileExtras };

const WORKS_SHOWN = 4;

// Works and prices for specialist rows (catalog and section pages). Both tables
// are public copies of published profiles, so nothing private is read here.
export async function readProfileExtras(slugs: string[]) {
  const extras = new Map<string, ProfileExtras>();
  if (!slugs.length) return extras;
  for (const slug of slugs)
    extras.set(slug, { works: [], workCount: 0, products: [] });
  const client = publicClient();
  const [works, products] = await Promise.all([
    client
      .from("published_works")
      .select("profile_slug,asset_id,kind,position")
      .in("profile_slug", slugs)
      .order("position")
      .order("asset_id")
      .range(0, 999),
    client
      .from("published_products")
      .select("profile_slug,name,price_agorot,position")
      .in("profile_slug", slugs)
      .order("position")
      .order("id")
      .range(0, 999),
  ]);
  if (works.error || products.error)
    throw new Error("Unable to load specialist works and prices");
  for (const row of works.data ?? []) {
    const entry = extras.get(row.profile_slug);
    if (!entry) continue;
    entry.workCount += 1;
    if (entry.works.length < WORKS_SHOWN)
      entry.works.push({
        assetId: row.asset_id,
        kind: row.kind === "video" ? "video" : "image",
      });
  }
  for (const row of products.data ?? []) {
    const entry = extras.get(row.profile_slug);
    if (entry && row.price_agorot > 0)
      entry.products.push({ name: row.name, price: row.price_agorot / 100 });
  }
  return extras;
}
