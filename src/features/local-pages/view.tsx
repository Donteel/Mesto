import Link from "next/link";
import { descriptionFor } from "@/features/profiles/description-language";
import type { Locale } from "@/i18n/config";
import {
  areaLabel,
  cardSummary,
  openStatus,
} from "@/features/catalog/presentation";
import { SpecialistRow } from "@/features/catalog/row";
import { ratingOf } from "@/features/reviews/rating";
import { locationMessages } from "@/features/locations/messages";
import { regionCodes } from "@/features/locations/schema";
import { findServiceGroup } from "@/features/services/groups";
import { serviceMessages, specialistCount } from "@/features/services/messages";
import { groupHref, MasterBand } from "@/features/services/view";
import type { LocalLink, readLocalPage } from "./data";
import { localMessages } from "./messages";

type Page = NonNullable<Awaited<ReturnType<typeof readLocalPage>>>;

/** Chips of links, styled like "more services" on section pages. */
export function LocalLinks({
  title,
  links,
  id,
}: {
  title: string;
  links: LocalLink[];
  id: string;
}) {
  if (!links.length) return null;
  return (
    <section aria-labelledby={id} className="service-more">
      <h2 id={id}>{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href}>{link.label}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Landing page "category + place" (or the category in all Israel). Same
// building blocks as the section pages: crumbs, heading, specialist rows,
// chips of related pages, the side list and the band for masters.
export function LocalPageView({
  locale,
  page,
  masterBand = true,
}: {
  locale: Locale;
  page: Page;
  /** False for a specialist who already has a page. */
  masterBand?: boolean;
}) {
  const t = localMessages[locale];
  const s = serviceMessages[locale];
  const group = findServiceGroup(page.group);
  const placeName = page.place?.name ?? null;
  const cityName = (code: string) => {
    const city = page.cities.find((row) => row.code === code);
    return city ? (locale === "ru" ? city.name_ru : city.name_he) : undefined;
  };
  const regionName = (code: string) =>
    regionCodes.includes(code as (typeof regionCodes)[number])
      ? locationMessages[locale][code as (typeof regionCodes)[number]]
      : undefined;
  const now = new Date();
  return (
    <div className="service-page">
      <nav aria-label={t.breadcrumbs} className="service-crumbs">
        <Link href={`/${locale}/services`}>{t.allServices}</Link>
        {group && (
          <>
            <span aria-hidden="true">›</span>
            <Link href={groupHref(locale, group.slug)}>{group[locale]}</Link>
          </>
        )}
        <span aria-hidden="true">›</span>
        {page.countryHref ? (
          <>
            <Link href={page.countryHref}>{page.category.name}</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{placeName}</span>
          </>
        ) : (
          <span aria-current="page">{page.category.name}</span>
        )}
      </nav>
      <header className="service-head">
        <h1>{t.heading(page.category.name, placeName)}</h1>
        <p>{t.intro(page.category.name, placeName, page.place?.zone)}</p>
      </header>
      <div className="service-layout">
        <div className="service-main">
          <section
            aria-labelledby="local-specialists"
            className="service-specialists"
          >
            <h2 id="local-specialists">
              {t.specialists}
              <span>{specialistCount(locale, page.profiles.length)}</span>
            </h2>
            <div className="specialist-rows">
              {page.profiles.map((profile) => (
                <SpecialistRow
                  key={profile.slug}
                  locale={locale}
                  profile={profile}
                  category={page.category.name}
                  area={areaLabel(
                    profile,
                    cityName,
                    regionName,
                    locationMessages[locale].country,
                  )}
                  status={openStatus(
                    profile.working_hours,
                    now,
                    profile.by_appointment,
                  )}
                  description={cardSummary(
                    descriptionFor(
                      locale,
                      profile.description,
                      profile.description_extra,
                    ),
                    240,
                  )}
                  extras={page.extras.get(profile.slug)}
                  rating={page.rated ? ratingOf(profile) : undefined}
                />
              ))}
            </div>
          </section>
          <LocalLinks
            id="local-places"
            title={page.place ? t.otherPlaces(page.category.name) : t.places}
            links={page.otherPlaces}
          />
          <LocalLinks
            id="local-categories"
            title={
              page.place
                ? t.otherCategories(page.place.name)
                : t.sameSection(group?.[locale] ?? s.otherSections)
            }
            links={page.otherCategories}
          />
        </div>
        <aside className="service-side">
          <p className="service-side-title">{s.otherSections}</p>
          <ul>
            {page.countryHref && (
              <li>
                <Link href={page.countryHref}>{page.countryLabel}</Link>
              </li>
            )}
            {group && (
              <li>
                <Link href={groupHref(locale, group.slug)}>
                  {group[locale]}
                </Link>
              </li>
            )}
            <li>
              <Link href={`/${locale}/services`}>{t.allServices}</Link>
            </li>
          </ul>
        </aside>
      </div>
      {masterBand && <MasterBand locale={locale} />}
    </div>
  );
}
