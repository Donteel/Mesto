import "server-only";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";
import { draftSchema } from "./schema";

// React cache deduplicates metadata/page reads within this request only.
export const readPublishedProfile = cache(async (slug: string) => {
  if (!draftSchema.shape.slug.safeParse(slug).success) return null;
  const client = publicClient();
  // Both are found by the address, so neither waits for the other.
  const [{ data, error }, products] = await Promise.all([
    client
      .from("published_profiles")
      .select(
        "slug,display_name,description,description_extra,category_code,extra_category_codes,by_appointment,phone,whatsapp,theme_color,avatar_asset_id,cover_asset_id,working_hours,service_country,service_city_codes,service_region_codes,categories(name_ru,name_he),published_works(asset_id,caption,position,kind,width,height,duration_seconds)",
      )
      .eq("slug", slug)
      .maybeSingle(),
    client
      .from("published_products")
      .select("id,asset_id,name,description,price_agorot,position")
      .eq("profile_slug", slug)
      .order("position")
      .order("id"),
  ]);
  if (error) throw new Error("Unable to load published profile");
  if (!data) return null;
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

// Earlier address of a renamed visible profile -> its current address.
export const currentProfileSlug = cache(async (slug: string) => {
  const parsed = draftSchema.shape.slug.safeParse(slug);
  if (!parsed.success) return null;
  // /p/Anna typed by hand opens /p/anna.
  if (parsed.data !== slug && (await readPublishedProfile(parsed.data)))
    return parsed.data;
  const { data, error } = await publicClient().rpc("resolve_profile_slug", {
    old_slug: parsed.data,
  });
  if (error) throw new Error("Unable to resolve profile address");
  return data && data !== slug ? data : null;
});

// Not found: follow a renamed profile to its new address, else 404.
export async function redirectOrNotFound(
  locale: string,
  slug: string,
): Promise<never> {
  const current = await currentProfileSlug(slug);
  if (current) permanentRedirect(`/${locale}/p/${current}`);
  notFound();
}

export const publicImagePath = (id: string) => `/api/public-images/${id}`;
