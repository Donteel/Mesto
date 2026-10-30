import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { publicImagePath } from "@/features/profiles/public-data";
import { summary } from "@/features/profiles/presentation";
import { readCatalog } from "./data";
import { catalogMessages } from "./messages";
import { LocationSelect } from "@/features/locations/select";
import { locationMessages } from "@/features/locations/messages";
import { regionCodes } from "@/features/locations/schema";
import { CategorySelect } from "@/features/categories/select";
import {
  catalogSchema,
  catalogHref,
  PAGE_SIZE,
  type SearchParams,
} from "./schema";

export async function Catalog({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: SearchParams;
}) {
  const t = catalogMessages[locale];
  const parsed = catalogSchema.safeParse(searchParams);
  const filters = parsed.success
    ? parsed.data
    : { q: "", city: "", category: "", page: 1 };
  let result: Awaited<ReturnType<typeof readCatalog>>;
  try {
    result = await readCatalog(filters, locale);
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
  const { profiles, count, cities, categories } = result;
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
  const inputClass =
    "mt-2 w-full min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-base";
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
      <form
        action={`/${locale}`}
        method="get"
        className="catalog-filter grid items-end gap-4 rounded-[1.5rem] bg-surface p-5 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr_auto] sm:p-6"
      >
        <input type="hidden" name="view" value="catalog" />
        <label className="min-w-0 text-sm font-medium" htmlFor="catalog-q">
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
            options={cities.map((row) => ({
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
        <Link
          href={`/${locale}?view=catalog#catalog`}
          className="text-sm underline underline-offset-4"
        >
          {t.reset}
        </Link>
      </form>
      {!invalid && (
        <>
          <p role="status" className="text-sm text-foreground/70">
            {t.count}: {count}
          </p>
          {profiles.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {profiles.map((profile) => (
                <article
                  key={profile.slug}
                  className="catalog-card relative min-w-0 overflow-hidden rounded-[1.5rem] border border-border bg-surface"
                >
                  <div
                    className="h-20 opacity-15"
                    style={{ backgroundColor: profile.theme_color }}
                  />
                  <div className="relative -mt-9 p-6 pt-0">
                    <div
                      className="relative mb-4 flex size-18 items-center justify-center overflow-hidden rounded-2xl border-4 border-surface bg-muted text-2xl font-semibold shadow-sm"
                      aria-hidden="true"
                    >
                      {profile.avatar_asset_id ? (
                        <Image
                          src={publicImagePath(profile.avatar_asset_id)}
                          alt=""
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        [...profile.display_name][0]
                      )}
                    </div>
                    <h3
                      dir="auto"
                      className="text-xl font-semibold break-words"
                    >
                      <Link
                        href={`/${locale}/p/${profile.slug}`}
                        prefetch={false}
                        className="underline-offset-4 hover:underline"
                      >
                        {profile.display_name}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm text-foreground/70">
                      {[
                        cities.find((c) => c.code === profile.city_code),
                        categories.find(
                          (c) => c.code === profile.category_code,
                        ),
                      ]
                        .filter((r): r is NonNullable<typeof r> => Boolean(r))
                        .map(name)
                        .join(" · ")}
                    </p>
                    <p
                      dir="auto"
                      className="mt-4 line-clamp-3 min-h-16 break-words text-sm leading-relaxed text-foreground/70"
                    >
                      {summary(profile.description)}
                    </p>
                    <Link
                      href={`/${locale}/p/${profile.slug}`}
                      prefetch={false}
                      aria-label={`${t.open}: ${profile.display_name}`}
                      className="mt-5 flex items-center justify-between border-t border-border pt-4 text-primary"
                    >
                      <span className="text-xs">{t.open}</span>
                      <span
                        aria-hidden="true"
                        className="flex size-7 items-center justify-center rounded-full bg-primary/5 rtl:-scale-x-100"
                      >
                        ↗
                      </span>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-[1.5rem] border border-dashed border-border bg-muted/60 p-10 text-center sm:p-14">
              <div
                aria-hidden="true"
                className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl border border-border bg-surface text-3xl text-primary"
              >
                ⌕
              </div>
              <h3 className="text-xl font-semibold">{t.empty}</h3>
              <p className="mx-auto mt-3 max-w-xl text-foreground/70">
                {t.emptyHint}
              </p>
            </div>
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
