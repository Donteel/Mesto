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
import { privateProfileImagePath } from "./image-path";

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
      "id,slug,display_name,description,description_extra,category_code,extra_category_codes,by_appointment,phone,whatsapp,theme_color,revision,avatar_asset_id,cover_asset_id,working_hours,service_country,service_city_codes,service_region_codes,onboarding_step,categories(name_ru,name_he)",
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
  let pendingSections: string[] = [];
  if (p) {
    const result = await client
      .from("profile_publications")
      .select("published_slug,published_revision,moderation_blocked")
      .eq("profile_id", p.id)
      .single();
    if (result.error) throw new Error("Unable to load publication status");
    publication = result.data;
    if (publication.published_slug) {
      const pending = await client.rpc("profile_pending_sections");
      if (pending.error)
        throw new Error("Unable to load pending profile sections");
      pendingSections = pending.data ?? [];
    }
    avatarUrl = p.avatar_asset_id
      ? privateProfileImagePath(p.avatar_asset_id)
      : null;
    coverUrl = p.cover_asset_id
      ? privateProfileImagePath(p.cover_asset_id)
      : null;
  }
  return {
    category: p?.categories ?? null,
    works,
    products,
    draft: p
      ? {
          slug: p.slug,
          pendingSections,
          onboardingStep: p.onboarding_step,
          workingHours: workingHoursSchema.parse(p.working_hours),
          serviceCountry: p.service_country,
          serviceCities: p.service_city_codes,
          serviceRegions: p.service_region_codes as Draft["serviceRegions"],
          displayName: p.display_name,
          description: p.description,
          descriptionExtra: p.description_extra,
          extraCategories: p.extra_category_codes,
          byAppointment: p.by_appointment,
          categoryCode: p.category_code ?? "",
          phone: p.phone ?? "",
          whatsapp: p.whatsapp ?? "",
          themeColor: p.theme_color,
          revision: p.revision,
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
  // Keep existing inactive selections visible without offering them to other owners.
  const chosen = own.draft
    ? [own.draft.categoryCode, ...own.draft.extraCategories].filter(Boolean)
    : [];
  const inactive = chosen.filter(
    (code) => !categories.some((row) => row.code === code),
  );
  if (inactive.length) {
    const names = await client
      .from("categories")
      .select("code,name_ru,name_he")
      .in("code", inactive);
    if (names.error) throw new Error("Unable to load chosen categories");
    for (const row of names.data) {
      const main = row.code === own.draft?.categoryCode;
      const suffix =
        locale === "ru"
          ? main
            ? " (отключена; для публикации выберите активную)"
            : " (отключена)"
          : main
            ? " (מושבת; לפרסום יש לבחור תחום פעיל)"
            : " (מושבת)";
      categories.push({
        code: row.code,
        name_ru: row.name_ru + suffix,
        name_he: row.name_he + suffix,
      });
    }
  }
  return {
    draft: own.draft,
    works: own.works,
    products: own.products,
    cities: options(cities),
    categories: options(categories),
  };
}
