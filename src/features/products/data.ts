import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { productAttachmentSchema, type ProductItem } from "./schema";
import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { notFound } from "next/navigation";

export async function readContactProduct(slug: string, id: string | undefined) {
  if (id === undefined) return null;
  if (!z.uuid().safeParse(id).success) notFound();
  const result = await publicClient()
    .from("published_products")
    .select("id,asset_id,name,description,price_agorot,profile_slug")
    .eq("profile_slug", slug)
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw new Error("Product unavailable");
  if (!result.data) notFound();
  return productAttachmentSchema.parse(result.data);
}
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
