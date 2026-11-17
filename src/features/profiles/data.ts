import "server-only";
import type { Locale } from "@/i18n/config";
import type { createClient } from "@/lib/supabase/server";
import type { Draft, ReferenceOption } from "./schema";
import { readReferences } from "@/features/references/data";
import { readOwnWorks } from "@/features/works/data";
import type { WorkItem } from "@/features/works/schema";
import { workingHoursSchema } from "@/features/hours/schema";
import { readOwnProducts } from "@/features/products/data";
import type { ProductItem } from "@/features/products/schema";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function readOwnProfile(
  client: Client,
  ownerId: string,
): Promise<{
  draft: Draft | null;
  works: WorkItem[];
  products: ProductItem[];
  category: { name_ru: string; name_he: string } | null;
}> {
  const profile = await client
    .from("profiles")
    .select(
      "id,slug,display_name,description,category_code,phone,whatsapp,theme_color,revision,first_published_at,avatar_asset_id,cover_asset_id,working_hours,service_country,service_city_codes,service_region_codes,categories(name_ru,name_he)",
    )
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (profile.error) throw new Error("Unable to load profile editor");
  const p = profile.data;
  const [works, products] = p
    ? await Promise.all([
        readOwnWorks(client, p.id),
        readOwnProducts(client, p.id),
      ])
    : [[], []];
  let avatarUrl: string | null = null;
  let coverUrl: string | null = null;
  let publication: {
    published_slug: string | null;
    published_revision: number | null;
    moderation_blocked: boolean;
  } | null = null;
  if (p) {
    const result = await client
      .from("profile_publications")
      .select("published_slug,published_revision,moderation_blocked")
      .eq("profile_id", p.id)
      .single();
    if (result.error) throw new Error("Unable to load publication status");
    publication = result.data;
    const ids = [p.avatar_asset_id, p.cover_asset_id].filter(
      (id): id is string => Boolean(id),
    );
    if (ids.length) {
      const { data: assets } = await client
        .from("profile_assets")
        .select("id,object_path")
        .in("id", ids);
      if (assets?.length) {
        const { data: urls } = await client.storage
          .from("profile-images")
          .createSignedUrls(
            assets.map((asset) => asset.object_path),
            300,
          );
        const urlFor = (id: string | null) =>
          urls?.find(
            (url) =>
              url.path === assets.find((asset) => asset.id === id)?.object_path,
          )?.signedUrl ?? null;
        avatarUrl = urlFor(p.avatar_asset_id);
        coverUrl = urlFor(p.cover_asset_id);
      }
    }
  }
  return {
    category: p?.categories ?? null,
    works,
    products,
    draft: p
      ? {
          slug: p.slug,
          workingHours: workingHoursSchema.parse(p.working_hours),
          serviceCountry: p.service_country,
          serviceCities: p.service_city_codes,
          serviceRegions: p.service_region_codes as Draft["serviceRegions"],
          displayName: p.display_name,
          description: p.description,
          categoryCode: p.category_code ?? "",
          phone: p.phone ?? "",
          whatsapp: p.whatsapp ?? "",
          themeColor: p.theme_color,
          revision: p.revision,
          slugLocked: Boolean(p.first_published_at),
          avatarUrl,
          coverUrl,
          publishedSlug: publication?.published_slug ?? null,
          publishedRevision: publication?.published_revision ?? null,
          moderationBlocked: publication?.moderation_blocked ?? false,
        }
      : null,
  };
}

export async function readEditor(
  client: Client,
  ownerId: string,
  locale: Locale,
): Promise<{
  draft: Draft | null;
  cities: ReferenceOption[];
  categories: ReferenceOption[];
  works: WorkItem[];
  products: ProductItem[];
}> {
  const [own, cities, categories] = await Promise.all([
    readOwnProfile(client, ownerId),
    readReferences(client, "cities", locale),
    readReferences(client, "categories", locale),
  ]);
  const options = (rows: typeof cities) =>
    rows.map((row) => ({
      code: row.code,
      label: locale === "ru" ? row.name_ru : row.name_he,
      search: `${row.name_ru} ${row.name_he} ${"name_en" in row ? row.name_en : ""}`,
      region: "region_code" in row ? (row.region_code ?? undefined) : undefined,
    }));
  // Keep an existing inactive selection visible without offering it to other owners.
  if (
    own.draft?.categoryCode &&
    own.category &&
    !categories.some((row) => row.code === own.draft!.categoryCode)
  ) {
    const suffix =
      locale === "ru"
        ? " (отключена; для публикации выберите активную)"
        : " (מושבת; לפרסום יש לבחור תחום פעיל)";
    categories.push({
      code: own.draft.categoryCode,
      name_ru: own.category.name_ru + suffix,
      name_he: own.category.name_he + suffix,
    });
  }
  return {
    draft: own.draft,
    works: own.works,
    products: own.products,
    cities: options(cities),
    categories: options(categories),
  };
}
