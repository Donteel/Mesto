import type { CSSProperties } from "react";
import { descriptionFor } from "@/features/profiles/description-language";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { placeIndex, type CityRow } from "@/features/local-pages/places";
import { publicImagePath } from "@/features/profiles/public-data";
import { areaLabel, cardSummary, initials, openStatus } from "./presentation";
import { readCatalog } from "./data";
import { catalogMessages } from "./messages";
import { LocationSelect } from "@/features/locations/select";
import { locationMessages } from "@/features/locations/messages";
import { regionCodes } from "@/features/locations/schema";
import { CategorySelect } from "@/features/categories/select";
import {
  readPublicCities,
  readVisitorCity,
} from "@/features/locations/public-data";
import { placeFromQuery } from "@/features/locations/query-place";
import { DEFAULT_VISITOR_CITY } from "@/features/locations/visitor";
import { CatalogFilterForm } from "./filter-form";
import {
  catalogSchema,
  catalogHref,
  PAGE_SIZE,
  type SearchParams,
} from "./schema";
import { avatarAlt } from "@/features/seo/image-alt";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { readProfileExtras, type ProfileExtras } from "./extras";
import { SpecialistRow } from "./row";
import { reviewMessages } from "@/features/reviews/messages";
import { ratingOf } from "@/features/reviews/rating";
import { CardRating } from "@/features/reviews/stars";

export async function Catalog({
  locale,
  searchParams,
  compact = false,
  rows = false,
}: {
  locale: Locale;
  searchParams: SearchParams;
  /** The page already shows the main search field above the catalog. */
  compact?: boolean;
  /** Wide rows with works and prices instead of the compact card grid. */
  rows?: boolean;
}) {
  const t = catalogMessages[locale];
  const parsed = catalogSchema.safeParse(searchParams);
  const baseFilters = parsed.success
    ? parsed.data
    : { q: "", city: "", category: "", sort: "" as const, page: 1 };
  let near: string | undefined;
  let preferredCity = DEFAULT_VISITOR_CITY;
  try {
    const visitor = await readVisitorCity(locale);
    preferredCity = visitor.code;
    if (visitor.hasPreference) near = visitor.code;
  } catch {
    /* Public shell handles unavailable reference data below. */
  }
  let filters = {
    ...baseFilters,
    // A text search without a city covers the whole country; just looking at
    // the catalog starts from the visitor's city.
    city:
      Object.hasOwn(searchParams, "city") || baseFilters.q
        ? baseFilters.city
        : preferredCity,
  };
  // Readable addresses from landing pages: ?city=afula, ?city=region-north.
  if (filters.city && !filters.city.startsWith("zone-"))
    try {
      const cityRows = await readPublicCities(locale);
      if (!cityRows.some((row) => row.code === filters.city)) {
        const place = placeIndex(cityRows as CityRow[]).bySlug.get(
          filters.city,
        );
        if (place)
          filters = {
            ...filters,
            city: place.kind === "city" ? place.code : `zone-${place.code}`,
          };
      }
    } catch {
      /* Unknown codes are reported as invalid below. */
    }
  // «электрик Афула»: a typed city or zone filters by service area (a master
  // working in the whole North is found from Afula) instead of being looked
  // for in names and descriptions.
  if (filters.q)
    try {
      const typed = placeFromQuery(filters.q, await readPublicCities(locale));
      if (typed) filters = { ...filters, q: typed.rest, city: typed.place };
    } catch {
      /* Without the city list the text is searched as typed. */
    }
  let result: Awaited<ReturnType<typeof readCatalog>>;
  try {
    result = await readCatalog(filters, locale, filters.q ? near : undefined);
  } catch {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-border bg-surface p-8"
      >
        <p>{t.unavailable}</p>
        <Link
          href={catalogHref(locale, filters)}
          className="mt-3 inline-block underline"
        >
          {t.retry}
        </Link>
      </div>
    );
  }
  const {
    profiles,
    count,
    countryCount,
    correctedQuery,
    cities,
    categories,
    categoryLabels,
    recommendations,
    ratings,
  } = result;
  const invalid =
    !parsed.success ||
    Boolean(
      filters.city &&
      !cities.some((c) => c.code === filters.city) &&
      !regionCodes.some((code) => `zone-${code}` === filters.city),
    ) ||
    Boolean(
      filters.category && !categories.some((c) => c.code === filters.category),
    );
  const name = (row: { name_ru: string; name_he: string }) =>
    locale === "ru" ? row.name_ru : row.name_he;
  const selectedCity = cities.find((row) => row.code === filters.city);
  const now = new Date();
  const displayedProfiles = profiles.length
    ? profiles
    : (recommendations?.profiles ?? []);
  let extras = new Map<string, ProfileExtras>();
  if (rows)
    try {
      extras = await readProfileExtras(
        displayedProfiles.map((profile) => profile.slug),
      );
    } catch {
      /* Rows still show name, area and description without works/prices. */
    }
  const inputClass =
    "mt-2 w-full min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-base";
  const selectedCategory = categories.find(
    (row) => row.code === filters.category,
  );
  const zone = regionCodes.find((code) => `zone-${code}` === filters.city);
  const filterSummary = [
    filters.q && `«${filters.q}»`,
    selectedCity
      ? name(selectedCity)
      : zone
        ? locationMessages[locale][zone]
        : t.allCities,
    selectedCategory ? name(selectedCategory) : t.allCategories,
  ]
    .filter(Boolean)
    .join(" · ");
  // Hidden when the whole country has nobody else to offer.
  const wholeCountry = filters.city &&
    (countryCount === null ? count === 0 : countryCount > count) && (
      <Button asChild>
        <Link
          href={`${catalogHref(locale, { ...filters, city: "", page: 1 })}#catalog`}
        >
          {countryCount === null
            ? t.wholeCountry
            : `${t.wholeCountry} (${countryCount})`}
        </Link>
      </Button>
    );
  const filterForm = (
    <CatalogFilterForm
      locale={locale}
      className={`catalog-filter grid items-end gap-4 rounded-[1.5rem] bg-surface p-5 sm:grid-cols-2 sm:p-6 ${compact ? "lg:grid-cols-[1fr_1fr_auto]" : "lg:grid-cols-[1.25fr_1fr_1fr_auto]"}`}
    >
      <input type="hidden" name="view" value="catalog" />
      {filters.sort && <input type="hidden" name="sort" value={filters.sort} />}
      {compact ? (
        <input type="hidden" name="q" value={filters.q} />
      ) : (
        <label
          className="catalog-query min-w-0 text-sm font-medium"
          htmlFor="catalog-q"
        >
          {t.search}
          <input
            id="catalog-q"
            name="q"
            type="search"
            dir="auto"
            maxLength={120}
            defaultValue={filters.q}
            className={inputClass}
          />
        </label>
      )}
      <div className="min-w-0 text-sm font-medium">
        <label htmlFor="catalog-city">
          {locationMessages[locale].cityOrRegion}
        </label>
        <LocationSelect
          key={`${locale}-${filters.city}`}
          locale={locale}
          id="catalog-city"
          name="city"
          defaultValue={filters.city}
          includeRegions
          emptyLabel={locationMessages[locale].all}
          options={cities
            .filter((row) => row.code === filters.city)
            .map((row) => ({
              code: row.code,
              label: name(row),
              search: `${row.name_ru} ${row.name_he} ${row.name_en ?? ""}`,
              region: row.region_code ?? undefined,
            }))}
        />
      </div>
      <div className="min-w-0 text-sm font-medium">
        <label htmlFor="catalog-category">{t.category}</label>
        <CategorySelect
          key={`${locale}-${filters.category}`}
          locale={locale}
          id="catalog-category"
          name="category"
          defaultValue={filters.category}
          emptyLabel={t.allCategories}
          options={categories.map((row) => ({
            code: row.code,
            label: name(row),
            search: `${row.name_ru} ${row.name_he}`,
          }))}
        />
      </div>
      <Button type="submit" className="h-12">
        {t.apply}
      </Button>
      <a
        href={`/${locale}?view=catalog#catalog`}
        className="text-sm underline underline-offset-4"
      >
        {t.reset}
      </a>
    </CatalogFilterForm>
  );
  return (
    <div className="space-y-7">
      {invalid && (
        <p
          role="alert"
          className="rounded-lg border border-danger/30 p-4 text-sm text-danger"
        >
          {t.invalid}
        </p>
      )}
      {compact ? (
        <details className="catalog-filter-toggle" open={invalid}>
          <summary>
            <span className="catalog-filter-summary">{filterSummary}</span>
            <span className="catalog-filter-button">{t.filters}</span>
          </summary>
          {filterForm}
        </details>
      ) : (
        filterForm
      )}
      {!invalid && (
        <>
          <div className="catalog-toolbar">
            <p
              role="status"
              className="catalog-status text-sm text-foreground/70"
            >
              {t.count}: {count}
              {correctedQuery && (
                <span className="block">
                  {t.corrected.replace("{q}", correctedQuery)}
                </span>
              )}
            </p>
            {ratings.rated && displayedProfiles.length > 1 && (
              <nav
                className="catalog-sort"
                aria-label={reviewMessages[locale].sort}
              >
                {(
                  [
                    ["", reviewMessages[locale].sortDefault],
                    ["rating", reviewMessages[locale].sortRating],
                  ] as const
                ).map(([sort, label]) => (
                  <Link
                    key={sort}
                    href={`${catalogHref(locale, { ...filters, sort, page: 1 })}#catalog`}
                    rel="nofollow"
                    scroll={false}
                    aria-current={sort === filters.sort ? "true" : undefined}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            )}
          </div>
          {!profiles.length && (
            <div className="catalog-empty">
              <h3 className="text-xl font-semibold">
                {count === 0 && selectedCity
                  ? t.cityEmpty.replace("{city}", name(selectedCity))
                  : t.empty}
              </h3>
              {(filters.city || filters.q) && (
                <div className="mt-4 flex flex-wrap gap-3">
                  {count === 0 && wholeCountry}
                  {filters.q && (
                    <Button
                      asChild
                      variant="outline"
                      className="h-auto min-h-10 max-w-full whitespace-normal [overflow-wrap:anywhere]"
                    >
                      <Link
                        href={`${catalogHref(locale, { ...filters, q: "", page: 1 })}#catalog`}
                      >
                        {t.clearQuery.replace("{q}", filters.q)}
                      </Link>
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
          {recommendations && (
            <div className="space-y-3 border-t border-border pt-6">
              <h3
                id="catalog-recommendations-title"
                className="text-xl font-semibold"
              >
                {t.recommendations.replace(
                  "{region}",
                  locationMessages[locale][recommendations.region],
                )}
              </h3>
              <p className="max-w-2xl text-sm text-foreground/80">
                {recommendations.unavailable
                  ? t.recommendationsUnavailable
                  : t.recommendationsHint}
              </p>
              {!recommendations.unavailable && (
                <p className="text-sm text-foreground/70">
                  {t.count}: {recommendations.count}
                </p>
              )}
              <Link
                href={catalogHref(locale, {
                  ...filters,
                  city: `zone-${recommendations.region}`,
                  page: 1,
                })}
                className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
              >
                {t.allRegional}
              </Link>
            </div>
          )}
          {displayedProfiles.length > 0 && (
            <div
              aria-labelledby={
                recommendations ? "catalog-recommendations-title" : undefined
              }
              className={
                rows
                  ? "specialist-rows"
                  : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              }
            >
              {displayedProfiles.map((profile) => {
                const category = categoryLabels.find(
                  (row) => row.code === profile.category_code,
                );
                const area = areaLabel(
                  profile,
                  (code) => {
                    const city = cities.find((row) => row.code === code);
                    return city ? name(city) : undefined;
                  },
                  (code) =>
                    regionCodes.includes(code as (typeof regionCodes)[number])
                      ? locationMessages[locale][
                          code as (typeof regionCodes)[number]
                        ]
                      : undefined,
                  locationMessages[locale].country,
                );
                const status = openStatus(
                  profile.working_hours,
                  now,
                  profile.by_appointment,
                );
                const description = cardSummary(
                  descriptionFor(
                    locale,
                    profile.description,
                    profile.description_extra,
                  ),
                );
                if (rows)
                  return (
                    <SpecialistRow
                      key={profile.slug}
                      locale={locale}
                      profile={profile}
                      category={category ? name(category) : ""}
                      area={area}
                      status={status}
                      description={cardSummary(
                        descriptionFor(
                          locale,
                          profile.description,
                          profile.description_extra,
                        ),
                        240,
                      )}
                      extras={extras.get(profile.slug)}
                      rating={ratings.enabled ? ratingOf(profile) : undefined}
                    />
                  );
                return (
                  <article
                    key={profile.slug}
                    className="catalog-card group relative flex min-w-0 flex-col overflow-hidden border border-border bg-surface p-3.5 sm:p-4"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <div
                          className="catalog-avatar relative flex size-13 shrink-0 items-center justify-center overflow-hidden text-lg font-semibold"
                          aria-hidden="true"
                          style={
                            { "--tone": profile.theme_color } as CSSProperties
                          }
                        >
                          {profile.avatar_asset_id ? (
                            <Image
                              src={withThumbWidth(
                                publicImagePath(profile.avatar_asset_id),
                                192,
                              )}
                              alt={avatarAlt(locale, profile.display_name)}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            initials(profile.display_name)
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate font-semibold">
                            <Link
                              href={`/${locale}/p/${profile.slug}`}
                              prefetch={false}
                              aria-label={`${t.open}: ${profile.display_name}`}
                              title={profile.display_name}
                              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                            >
                              <bdi>{profile.display_name}</bdi>
                            </Link>
                          </h3>
                          <div
                            className="catalog-category mt-0.5 truncate text-[13px] leading-5 font-medium text-primary"
                            title={category ? name(category) : undefined}
                          >
                            {category ? name(category) : ""}
                          </div>
                          {ratings.enabled && (
                            <CardRating
                              rating={ratingOf(profile)}
                              locale={locale}
                            />
                          )}
                        </div>
                      </div>
                      {description && (
                        <p
                          dir="auto"
                          className="mt-2.5 line-clamp-2 break-words"
                        >
                          {description}
                        </p>
                      )}
                    </div>
                    <div className="catalog-meta flex min-h-8 items-center gap-3 pt-3 text-xs">
                      {area && (
                        <span className="flex min-w-0 flex-1 items-center gap-1">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            className="size-3.5 shrink-0"
                          >
                            <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
                            <circle cx="12" cy="9.5" r="2.5" />
                          </svg>
                          <span className="truncate" title={area}>
                            {area}
                          </span>
                        </span>
                      )}
                      {status && (
                        <span
                          className={`catalog-hours shrink-0 whitespace-nowrap${area ? "" : " flex-1"}`}
                          data-state={status.state}
                        >
                          {status.state === "open"
                            ? t.openUntil.replace("{time}", status.until)
                            : status.state === "later"
                              ? t.opensAt.replace("{time}", status.from)
                              : t.closedNow}
                        </span>
                      )}
                      <span
                        aria-hidden="true"
                        className="catalog-go ms-auto flex size-8 shrink-0 items-center justify-center rounded-full text-primary rtl:-scale-x-100"
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          className="size-4"
                        >
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {count > 0 && filters.page * PAGE_SIZE >= count && wholeCountry && (
            <div className="flex justify-center">{wholeCountry}</div>
          )}
          {(count > PAGE_SIZE || filters.page > 1) && (
            <nav
              aria-label={t.pagination}
              className="flex flex-wrap items-center justify-center gap-5 text-sm"
            >
              {filters.page > 1 && (
                <Link
                  href={catalogHref(locale, filters, filters.page - 1)}
                  className="underline"
                >
                  {t.previous}
                </Link>
              )}
              <span>
                {t.page} {filters.page} /{" "}
                {Math.max(1, Math.ceil(count / PAGE_SIZE))}
              </span>
              {filters.page * PAGE_SIZE < count && filters.page < 10000 && (
                <Link
                  href={catalogHref(locale, filters, filters.page + 1)}
                  className="underline"
                >
                  {t.next}
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
