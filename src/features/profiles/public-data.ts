import "server-only";
import { cache } from "react";
import { publicClient } from "@/lib/supabase/public";
import { draftSchema } from "./schema";

// React cache deduplicates metadata/page reads within this request only.
export const readPublishedProfile = cache(async (slug: string) => {
  if (!draftSchema.shape.slug.safeParse(slug).success) return null;
  const { data, error } = await publicClient()
    .from("published_profiles")
    .select(
      "slug,display_name,description,phone,whatsapp,theme_color,avatar_asset_id,cover_asset_id,working_hours,service_country,service_city_codes,service_region_codes,categories(name_ru,name_he),published_works(asset_id,caption,position,kind,width,height,duration_seconds)",
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error("Unable to load published profile");
  if (!data) return null;
  const products = await publicClient()
    .from("published_products")
    .select("id,asset_id,name,description,price_agorot,position")
    .eq("profile_slug", slug)
    .order("position")
    .order("id");
  if (products.error) throw new Error("Unable to load product catalog");
  const { published_works, ...profile } = data;
  return {
    ...profile,
    products: products.data,
    works: published_works
      .sort(
        (a, b) =>
          a.position - b.position || a.asset_id.localeCompare(b.asset_id),
      )
      .map((row) => ({
        assetId: row.asset_id,
        caption: row.caption,
        kind: row.kind as "image" | "video",
        width: row.width,
        height: row.height,
        duration: row.duration_seconds,
      })),
  };
});

export const publicImagePath = (id: string) => `/api/public-images/${id}`;
