import { regionCodes } from "@/features/locations/schema";

// Landing pages "category + place": /<locale>/c/<category>/<place>.
// A place is a city (slug from its English name, e.g. "nahariyya") or a
// service zone ("region-north"). Pages exist only where a published master
// named that city or zone in their service area; masters who serve the whole
// country appear in the lists but do not create pages on their own, so the
// site never publishes hundreds of near-empty pages.

export type Region = (typeof regionCodes)[number];
export type CityRow = {
  code: string;
  name_ru: string;
  name_he: string;
  name_en?: string;
  region_code?: string | null;
};
export type Place =
  | { kind: "city"; slug: string; code: string; region: string | null }
  | { kind: "region"; slug: string; code: Region };

const REGION_PREFIX = "region-";

export function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Big cities already have readable codes ("haifa", "beer-sheva"); the other
// localities use CBS codes ("il-9100"), so their address comes from the
// English name ("nahariyya"), or stays the code when two names collide.
const NUMERIC_CODE = /^il-\d+$/;
const readableSlug = (city: CityRow) =>
  NUMERIC_CODE.test(city.code) ? slugify(city.name_en ?? "") : city.code;

/** Readable, unique address for every city; the code when names collide. */
export function citySlugs(cities: CityRow[]) {
  const uses = new Map<string, number>();
  for (const city of cities) {
    const slug = readableSlug(city);
    uses.set(slug, (uses.get(slug) ?? 0) + 1);
  }
  const slugs = new Map<string, string>();
  for (const city of cities) {
    const slug = readableSlug(city);
    slugs.set(
      city.code,
      slug && uses.get(slug) === 1 && !slug.startsWith(REGION_PREFIX)
        ? slug
        : city.code,
    );
  }
  return slugs;
}

export const regionSlug = (code: Region) => `${REGION_PREFIX}${code}`;

export function placeIndex(cities: CityRow[]) {
  const slugs = citySlugs(cities);
  const bySlug = new Map<string, Place>();
  const byCity = new Map<string, Place>();
  for (const city of cities) {
    const place: Place = {
      kind: "city",
      slug: slugs.get(city.code)!,
      code: city.code,
      region: city.region_code ?? null,
    };
    bySlug.set(place.slug, place);
    byCity.set(city.code, place);
  }
  for (const code of regionCodes)
    bySlug.set(regionSlug(code), {
      kind: "region",
      slug: regionSlug(code),
      code,
    });
  return { bySlug, byCity };
}

type AreaProfile = {
  category_code: string | null;
  extra_category_codes?: string[] | null;
  service_country: boolean;
  service_city_codes: string[];
  service_region_codes: string[];
};

/** The main category and up to two extra ones. */
export const profileCategories = (profile: {
  category_code: string | null;
  extra_category_codes?: string[] | null;
}) =>
  [profile.category_code, ...(profile.extra_category_codes ?? [])].filter(
    (code): code is string => Boolean(code),
  );

export const hasCategory = (
  profile: {
    category_code: string | null;
    extra_category_codes?: string[] | null;
  },
  code: string,
) => profileCategories(profile).includes(code);

/** Places a master named explicitly (cities, then zones). */
export function namedPlaces(
  profile: AreaProfile,
  byCity: Map<string, Place>,
): Place[] {
  const places: Place[] = [];
  for (const code of profile.service_city_codes) {
    const place = byCity.get(code);
    if (place) places.push(place);
  }
  for (const code of regionCodes)
    if (profile.service_region_codes.includes(code))
      places.push({ kind: "region", slug: regionSlug(code), code });
  return places;
}

/** Category -> place slugs that have at least one master who named them. */
export function landingPages(
  profiles: AreaProfile[],
  byCity: Map<string, Place>,
  activeCategories: Set<string>,
) {
  const pages = new Map<string, Map<string, Place>>();
  for (const profile of profiles)
    for (const category of profileCategories(profile)) {
      if (!activeCategories.has(category)) continue;
      const places = pages.get(category) ?? new Map<string, Place>();
      for (const place of namedPlaces(profile, byCity))
        places.set(place.slug, place);
      pages.set(category, places);
    }
  return pages;
}

/**
 * Search engines get a city or zone page once it lists at least two masters.
 * With one it repeats that master's page and the pages of the nearby cities;
 * visitors still open it by links. The page of the whole country always counts.
 */
export const MIN_INDEXED_MASTERS = 2;
export const placeIndexed = (hasPlace: boolean, masters: number) =>
  !hasPlace || masters >= MIN_INDEXED_MASTERS;

/** The catalog search filter for a place (same rules as the catalog). */
export const catalogCity = (place: Place) =>
  place.kind === "city" ? place.code : `zone-${place.code}`;

/** Masters who named this exact place come first, then zone, then country. */
export function localRank(
  profile: AreaProfile,
  place: Place,
  regionOf: (city: string) => string | null | undefined,
) {
  if (place.kind === "city") {
    if (profile.service_city_codes.includes(place.code)) return 0;
    if (place.region && profile.service_region_codes.includes(place.region))
      return 1;
    return 2;
  }
  if (profile.service_region_codes.includes(place.code)) return 0;
  if (profile.service_city_codes.some((code) => regionOf(code) === place.code))
    return 0;
  return 2;
}
