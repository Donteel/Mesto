import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { ProductItem } from "./schema";
export async function readOwnProducts(
  client: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
): Promise<ProductItem[]> {
  const result = await client
    .from("profile_products")
    .select("id,asset_id,name,description,price_agorot,position")
    .eq("profile_id", profileId)
    .order("position")
    .order("id");
  if (result.error) throw new Error("Unable to load products");
  return result.data;
}
