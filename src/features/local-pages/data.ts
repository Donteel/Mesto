import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { readReviewConfig } from "@/features/reviews/data";
import { publicClient } from "@/lib/supabase/public";
import { readPublicReferences } from "@/features/references/data";
import { readPublicCities } from "@/features/locations/public-data";
import { locationMessages } from "@/features/locations/messages";
import {
  readProfileExtras,
  type ProfileExtras,
} from "@/features/catalog/extras";
import {
  groupOfCategory,
  type ServiceGroupSlug,
} from "@/features/services/groups";
import {
  hasCategory,
  landingPages,
  localRank,
  placeIndexed,
  namedPlaces,
  placeIndex,
  type CityRow,
  type Place,
} from "./places";
import { localMessages } from "./messages";

const profileColumns =
  "slug,display_name,description,theme_color,avatar_asset_id,category_code,city_code,service_country,service_city_codes,service_region_codes,working_hours,by_appointment,extra_category_codes,description_extra,rating_count,rating_sum";
const MAX_PROFILES = 500;

export const localPath = (category: string, place?: string) =>
  `/c/${category}${place ? `/${place}` : ""}`;
export const localHref = (locale: Locale, category: string, place?: string) =>
  `/${locale}${localPath(category, place)}`;

/** All published masters and the landing pages they create, for this request. */
export const readLocalIndex = cache(async (locale: Locale) => {
  const client = publicClient();
  const [profiles, cities, categories] = await Promise.all([
    client
      .rpc("search_catalog_ranked", { search_text: "" })
      .select(profileColumns)
      .range(0, MAX_PROFILES - 1),
    readPublicCities(locale),
    readPublicReferences("categories", locale),
  ]);
  if (profiles.error) throw new Error("Unable to load landing pages");
  const rows = profiles.data ?? [];
  const { bySlug, byCity } = placeIndex(cities as CityRow[]);
  const pages = landingPages(
    rows,
    byCity,
    new Set(categories.map((row) => row.code)),
  );
  const cityByCode = new Map(cities.map((city) => [city.code, city]));
  const categoryName = (code: string) => {
    const row = categories.find((category) => category.code === code);
    return row ? (locale === "ru" ? row.name_ru : row.name_he) : null;
  };
  const placeName = (place: Place) => {
    if (place.kind === "region") return locationMessages[locale][place.code];
    const city = cityByCode.get(place.code);
    return city ? (locale === "ru" ? city.name_ru : city.name_he) : place.code;
  };
  const regionOf = (code: string) => cityByCode.get(code)?.region_code;
  return {
    profiles: rows,
    cities,
    categories,
    bySlug,
    byCity,
    pages,
    categoryName,
    placeName,
    regionOf,
  };
});

type Index = Awaited<ReturnType<typeof readLocalIndex>>;
type Row = Index["profiles"][number];

/** Same matching rules as the catalog search (search_catalog). */
function servesPlace(profile: Row, place: Place, index: Index) {
  if (profile.service_country) return true;
  if (place.kind === "city")
    return (
      profile.service_city_codes.includes(place.code) ||
      (place.region !== null &&
        profile.service_region_codes.includes(place.region))
    );
  return (
    profile.service_region_codes.includes(place.code) ||
    profile.service_city_codes.some(
      (code) => index.regionOf(code) === place.code,
    )
  );
}

/** Whether the page of a category in this place is offered to search engines. */
const indexedPlace = (index: Index, category: string, place: Place) =>
  placeIndexed(
    true,
    index.profiles.filter(
      (profile) =>
        hasCategory(profile, category) && servesPlace(profile, place, index),
    ).length,
  );

/**
 * For a city without its own page: the page of its zone, or of the category
 * in the whole country when some master serves the whole country. Null when
 * nobody serves the city.
 */
export async function widerLocalHref(
  locale: Locale,
  category: string,
  placeSlug: string,
) {
  const index = await readLocalIndex(locale);
  const places = index.pages.get(category);
  const place = index.bySlug.get(placeSlug);
  if (!places || !place || place.kind !== "city") return null;
  const serving = index.profiles.filter(
    (profile) =>
      hasCategory(profile, category) && servesPlace(profile, place, index),
  );
  if (!serving.length) return null;
  const zone = place.region ? `region-${place.region}` : null;
  if (zone && places.has(zone)) return localHref(locale, category, zone);
  return localHref(locale, category);
}

export type LocalLink = { href: string; label: string; count?: number };

/**
 * One landing page: the category in the whole country (no place) or in one
 * city/zone. Null when the page must not exist (no master named the place,
 * unknown or inactive category).
 */
export async function readLocalPage(
  locale: Locale,
  category: string,
  placeSlug?: string,
) {
  const index = await readLocalIndex(locale);
  const t = localMessages[locale];
  const categoryLabel = index.categoryName(category);
  const places = index.pages.get(category);
  if (!categoryLabel || !places) return null;
  const place = placeSlug ? index.bySlug.get(placeSlug) : undefined;
  if (placeSlug && (!place || !places.has(place.slug))) return null;
  const profiles = index.profiles
    .filter(
      (profile) =>
        hasCategory(profile, category) &&
        (!place || servesPlace(profile, place, index)),
    )
    .map((profile, order) => ({
      profile,
      order,
      rank: place ? localRank(profile, place, index.regionOf) : 0,
    }))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((entry) => entry.profile);
  if (!profiles.length) return null;
  let extras = new Map<string, ProfileExtras>();
  // Never fails: without an answer the cards just show no rating.
  const ratings = readReviewConfig();
  try {
    extras = await readProfileExtras(profiles.map((profile) => profile.slug));
  } catch {
    /* The page still lists masters without works and prices. */
  }
  const placeLabel = place ? index.placeName(place) : null;
  const regionOfPlace = place
    ? place.kind === "city"
      ? place.region
      : place.code
    : null;
  // Same category elsewhere: the same zone first, then cities, then zones.
  const otherPlaces: LocalLink[] = [...places.values()]
    .filter((other) => other.slug !== place?.slug)
    .sort((a, b) => {
      const near = (p: Place) =>
        (p.kind === "city" ? p.region : p.code) === regionOfPlace ? 0 : 1;
      return (
        near(a) - near(b) ||
        (a.kind === "city" ? 0 : 1) - (b.kind === "city" ? 0 : 1) ||
        index.placeName(a).localeCompare(index.placeName(b), locale)
      );
    })
    .map((other) => ({
      href: localHref(locale, category, other.slug),
      label: index.placeName(other),
    }));
  // Other categories in the same place; on a whole-country page, the other
  // categories of the same section that have a page of their own.
  const group = groupOfCategory(category);
  const otherCategories: LocalLink[] = (
    place
      ? [...index.pages.entries()]
          .filter(([code, set]) => code !== category && set.has(place.slug))
          .map(([code]) => ({
            href: localHref(locale, code, place.slug),
            label: index.categoryName(code) ?? code,
          }))
      : [...index.pages.keys()]
          .filter(
            (code) => code !== category && groupOfCategory(code) === group,
          )
          .map((code) => ({
            href: localHref(locale, code),
            label: index.categoryName(code) ?? code,
          }))
  ).sort((a, b) => a.label.localeCompare(b.label, locale));
  return {
    category: { code: category, name: categoryLabel },
    group: group as ServiceGroupSlug,
    place: place
      ? { slug: place.slug, name: placeLabel!, zone: place.kind === "region" }
      : null,
    profiles,
    extras,
    rated: (await ratings).enabled,
    cities: index.cities,
    otherPlaces,
    otherCategories,
    countryHref: place ? localHref(locale, category) : null,
    countryLabel: t.allIsrael(categoryLabel),
  };
}

/** Landing pages for a profile: its named places, then the whole country. */
export async function profileLocalLinks(
  locale: Locale,
  profile: {
    category_code: string | null;
    service_country: boolean;
    service_city_codes: string[];
    service_region_codes: string[];
  },
): Promise<LocalLink[]> {
  const category = profile.category_code;
  if (!category) return [];
  const index = await readLocalIndex(locale);
  const name = index.categoryName(category);
  const places = index.pages.get(category);
  if (!name || !places) return [];
  const t = localMessages[locale];
  return [
    ...namedPlaces(profile, index.byCity)
      .filter((place) => places.has(place.slug))
      .slice(0, 4)
      .map((place) => ({
        href: localHref(locale, category, place.slug),
        label: t.heading(name, index.placeName(place)),
      })),
    { href: localHref(locale, category), label: t.heading(name, null) },
  ];
}

/**
 * Most filled landing pages (category + place), for links from the home page
 * and section pages. `group` limits them to one section, `indexed` to pages
 * that search engines may show.
 */
export async function popularLocalLinks(
  locale: Locale,
  limit: number,
  group?: ServiceGroupSlug,
  { indexed = false }: { indexed?: boolean } = {},
): Promise<LocalLink[]> {
  const index = await readLocalIndex(locale);
  const t = localMessages[locale];
  const links: LocalLink[] = [];
  for (const [category, places] of index.pages) {
    if (group && groupOfCategory(category) !== group) continue;
    const name = index.categoryName(category);
    if (!name) continue;
    links.push({
      href: localHref(locale, category),
      label: t.heading(name, null),
      count: index.profiles.filter((profile) => hasCategory(profile, category))
        .length,
    });
    for (const place of places.values()) {
      if (indexed && !indexedPlace(index, category, place)) continue;
      links.push({
        href: localHref(locale, category, place.slug),
        label: t.heading(name, index.placeName(place)),
        count: index.profiles.filter(
          (profile) =>
            hasCategory(profile, category) &&
            servesPlace(profile, place, index),
        ).length,
      });
    }
  }
  return links
    .sort(
      (a, b) =>
        (b.count ?? 0) - (a.count ?? 0) ||
        a.label.localeCompare(b.label, locale),
    )
    .slice(0, limit);
}

/** Landing page paths (without locale) for the sitemap: only indexed ones. */
export async function localPagePaths() {
  const index = await readLocalIndex("ru");
  const paths: string[] = [];
  for (const [category, places] of index.pages) {
    paths.push(localPath(category));
    for (const place of places.values())
      if (indexedPlace(index, category, place))
        paths.push(localPath(category, place.slug));
  }
  return paths.sort();
}
