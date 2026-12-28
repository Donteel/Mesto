import "server-only";
import { hasCategory, profileCategories } from "@/features/local-pages/places";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { readPublicReferences } from "@/features/references/data";
import { readPublicCities } from "@/features/locations/public-data";
import { readProfileExtras } from "@/features/catalog/extras";
import { readReviewConfig } from "@/features/reviews/data";
import { lowestPrice, type ProfileExtras } from "@/features/catalog/price";
import {
  OTHER_GROUP,
  categoryRank,
  groupOfCategory,
  serviceGroups,
  type ServiceGroupSlug,
} from "./groups";

export type DirectoryGroup = {
  slug: ServiceGroupSlug;
  icon: string;
  name: string;
  categories: { code: string; name: string }[];
};

const MAX_PROFILES = 500;

const readCategories = cache((locale: Locale) =>
  readPublicReferences("categories", locale),
);

/** Categories that have at least one published specialist. */
const readUsedCategories = cache(async () => {
  const { data, error } = await publicClient()
    .rpc("search_catalog", { search_text: "" })
    .select("category_code,extra_category_codes")
    .range(0, MAX_PROFILES - 1);
  if (error) throw new Error("Unable to load used categories");
  return new Set((data ?? []).flatMap((row) => profileCategories(row)));
});

/**
 * Active categories by section, popular ones first; empty sections are left
 * out. With `used`, only categories that have a published specialist, so a
 * visitor never lands on an empty list.
 */
export async function readServiceDirectory(
  locale: Locale,
  { used = false }: { used?: boolean } = {},
): Promise<DirectoryGroup[]> {
  const [all, usedCodes] = await Promise.all([
    readCategories(locale),
    used ? readUsedCategories() : null,
  ]);
  const categories = usedCodes
    ? all.filter((row) => usedCodes.has(row.code))
    : all;
  return [...serviceGroups, OTHER_GROUP]
    .map((group) => ({
      slug: group.slug,
      icon: group.icon,
      name: group[locale],
      categories: categories
        .filter((row) => groupOfCategory(row.code) === group.slug)
        .sort((a, b) => categoryRank(a.code) - categoryRank(b.code))
        .map((row) => ({
          code: row.code,
          name: locale === "ru" ? row.name_ru : row.name_he,
        })),
    }))
    .filter((group) => group.categories.length > 0);
}

const profileColumns =
  "slug,display_name,description,theme_color,avatar_asset_id,category_code,city_code,service_country,service_city_codes,service_region_codes,working_hours,by_appointment,extra_category_codes,description_extra,rating_count,rating_sum";

/**
 * One section page: its categories with how many specialists and the lowest
 * listed price each, and every published specialist in the section.
 */
export async function readServiceGroup(slug: ServiceGroupSlug, locale: Locale) {
  const client = publicClient();
  const [directory, profiles, cities, ratings] = await Promise.all([
    readServiceDirectory(locale),
    client
      .rpc("search_catalog_ranked", { search_text: "" })
      .select(profileColumns)
      .range(0, MAX_PROFILES - 1),
    readPublicCities(locale),
    readReviewConfig(),
  ]);
  if (profiles.error) throw new Error("Unable to load section specialists");
  const group = directory.find((row) => row.slug === slug);
  const inGroup = (profiles.data ?? []).filter((profile) =>
    profileCategories(profile).some((code) => groupOfCategory(code) === slug),
  );
  let extras = new Map<string, ProfileExtras>();
  try {
    extras = await readProfileExtras(inGroup.map((profile) => profile.slug));
  } catch {
    /* The page still lists specialists without works and prices. */
  }
  const categories = (group?.categories ?? []).map((category) => {
    const members = inGroup.filter((profile) =>
      hasCategory(profile, category.code),
    );
    return {
      ...category,
      count: members.length,
      priceFrom: lowestPrice(
        members.map((profile) => extras.get(profile.slug)),
      ),
    };
  });
  return {
    categories,
    profiles: inGroup,
    extras,
    cities,
    directory,
    rated: ratings.enabled,
  };
}
