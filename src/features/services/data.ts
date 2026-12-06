import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { readReferences } from "@/features/references/data";
import { readPublicCities } from "@/features/locations/public-data";
import { readProfileExtras } from "@/features/catalog/extras";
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

const readCategories = cache((locale: Locale) =>
  readReferences(publicClient(), "categories", locale),
);

/** Active categories by section, popular ones first; empty sections are left out. */
export async function readServiceDirectory(
  locale: Locale,
): Promise<DirectoryGroup[]> {
  const categories = await readCategories(locale);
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
  "slug,display_name,description,theme_color,avatar_asset_id,category_code,city_code,service_country,service_city_codes,service_region_codes,working_hours";
const MAX_PROFILES = 500;

/**
 * One section page: its categories with how many specialists and the lowest
 * listed price each, and every published specialist in the section.
 */
export async function readServiceGroup(slug: ServiceGroupSlug, locale: Locale) {
  const client = publicClient();
  const [directory, profiles, cities] = await Promise.all([
    readServiceDirectory(locale),
    client
      .rpc("search_catalog", { search_text: "" })
      .select(profileColumns)
      .range(0, MAX_PROFILES - 1),
    readPublicCities(locale),
  ]);
  if (profiles.error) throw new Error("Unable to load section specialists");
  const group = directory.find((row) => row.slug === slug);
  const inGroup = (profiles.data ?? []).filter(
    (profile) =>
      profile.category_code && groupOfCategory(profile.category_code) === slug,
  );
  let extras = new Map<string, ProfileExtras>();
  try {
    extras = await readProfileExtras(inGroup.map((profile) => profile.slug));
  } catch {
    /* The page still lists specialists without works and prices. */
  }
  const categories = (group?.categories ?? []).map((category) => {
    const members = inGroup.filter(
      (profile) => profile.category_code === category.code,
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
  };
}
