import "server-only";
import { createHash } from "node:crypto";
import type { Locale } from "@/i18n/config";
import { serviceAreaNames } from "@/features/locations/summary";
import type { readPublishedProfile } from "@/features/profiles/public-data";
import { titleArea } from "./profile-text";
import { searchTitle } from "./title";

type Profile = NonNullable<Awaited<ReturnType<typeof readPublishedProfile>>>;

// What a shared profile link shows: the text of the generated card and a
// version that changes with it, so messengers fetch a fresh image.
export async function profilePreview(profile: Profile, locale: Locale) {
  const category =
    (locale === "he"
      ? profile.categories?.name_he
      : profile.categories?.name_ru) ?? null;
  const areas = await serviceAreaNames({
    locale,
    country: profile.service_country,
    cities: profile.service_city_codes,
    regions: profile.service_region_codes,
  });
  const area =
    areas.length > 2
      ? `${areas.slice(0, 2).join(", ")} +${areas.length - 2}`
      : areas.join(", ") || null;
  const version = createHash("sha256")
    .update(
      JSON.stringify([
        profile.display_name,
        category,
        area,
        profile.cover_asset_id,
        profile.avatar_asset_id,
      ]),
    )
    .digest("hex")
    .slice(0, 12);
  // The title names one place, or the whole country for wider areas; the full
  // list stays on the card.
  return {
    category,
    area,
    areas,
    titleArea: titleArea(areas, profile.service_country, locale),
    version,
  };
}

export function profilePreviewImagePath(
  slug: string,
  locale: Locale,
  version: string,
) {
  return `/api/og/profile/${slug}?locale=${locale}&v=${version}`;
}

/**
 * The same facts for a search result, short enough not to be cut: first the
 * site name goes, then "Israel", then the category (long names state it).
 */
export function profileSearchTitle(
  name: string,
  category: string | null,
  area: string | null,
  country: boolean,
  locale: Locale,
) {
  const bare = (title: string) => title.replace(/ \| Mesto$/u, "");
  const full = profilePreviewTitle(name, category, area, locale);
  const wide = profilePreviewTitle(name, category, null, locale);
  return searchTitle(
    full,
    bare(full),
    ...(country ? [wide, bare(wide)] : []),
    profilePreviewTitle(name, null, area, locale),
    `${name} | Mesto`,
    name,
  );
}

// "Анна — маникюр, Хайфа | Mesto"; falls back to "Анна | Mesto".
export function profilePreviewTitle(
  name: string,
  category: string | null,
  area: string | null,
  locale: Locale,
) {
  const what =
    category && locale === "ru"
      ? category.charAt(0).toLocaleLowerCase("ru") + category.slice(1)
      : category;
  const details = [what, area].filter(Boolean).join(", ");
  return details ? `${name} — ${details} | Mesto` : `${name} | Mesto`;
}
