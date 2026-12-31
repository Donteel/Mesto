import Link from "next/link";
import { descriptionFor } from "@/features/profiles/description-language";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import {
  areaLabel,
  cardSummary,
  openStatus,
} from "@/features/catalog/presentation";
import { SpecialistRow } from "@/features/catalog/row";
import { ratingOf } from "@/features/reviews/rating";
import { formatPrice } from "@/features/catalog/price";
import { locationMessages } from "@/features/locations/messages";
import { regionCodes } from "@/features/locations/schema";
import { serviceMessages, specialistCount } from "./messages";
import type { DirectoryGroup, readServiceGroup } from "./data";
import type { ServiceGroupSlug } from "./groups";

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const icons: Record<string, React.ReactNode> = {
  repair: (
    <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
  ),
  cleaning: (
    <>
      <path d="M12 3v7" />
      <path d="M7.5 10h9l1.5 11h-12z" />
      <path d="M10 15v6M14 15v6" />
    </>
  ),
  moving: (
    <>
      <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
  appliances: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  beauty: (
    <>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" />
    </>
  ),
  health: (
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z" />
  ),
  education: (
    <>
      <path d="m2 9 10-5 10 5-10 5z" />
      <path d="M6 11v5c3 2 9 2 12 0v-5" />
    </>
  ),
  kids: (
    <>
      <circle cx="12" cy="7" r="3" />
      <path d="M6 21v-2a6 6 0 0 1 12 0v2" />
    </>
  ),
  sport: (
    <>
      <path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" />
    </>
  ),
  events: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <circle cx="12" cy="13.5" r="3.5" />
      <path d="M8 7l1.5-3h5L16 7" />
    </>
  ),
  design: (
    <>
      <path d="M12 22a10 10 0 1 1 10-10c0 3-3 3-5 3h-2a2 2 0 0 0-1 3.7A2 2 0 0 1 12 22z" />
      <circle cx="7.5" cy="10.5" r="1" />
      <circle cx="12" cy="7.5" r="1" />
      <circle cx="16.5" cy="10.5" r="1" />
    </>
  ),
  business: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" />
    </>
  ),
  auto: (
    <>
      <path d="M5 16V11l2-5h10l2 5v5" />
      <path d="M3 16h18v3H3z" />
      <circle cx="7.5" cy="13" r="1" />
      <circle cx="16.5" cy="13" r="1" />
    </>
  ),
  pets: (
    <>
      <circle cx="5" cy="10" r="2" />
      <circle cx="9" cy="5.5" r="2" />
      <circle cx="15" cy="5.5" r="2" />
      <circle cx="19" cy="10" r="2" />
      <path d="M8 18c0-3 2-6 4-6s4 3 4 6-2 3-4 3-4 0-4-3z" />
    </>
  ),
  other: (
    <>
      <circle cx="5" cy="12" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="19" cy="12" r="1.5" />
    </>
  ),
};

export function ServiceIcon({ name }: { name: string }) {
  return (
    <svg aria-hidden="true" {...iconProps}>
      {icons[name] ?? icons.other}
    </svg>
  );
}

// The public page of the category, which search engines may show. A visitor who
// chose a city gets the catalog instead: it lists masters of that city.
const categoryLink = (locale: Locale, code: string, cityChosen: boolean) =>
  cityChosen
    ? `/${locale}?${new URLSearchParams({ view: "catalog", category: code })}#catalog`
    : `/${locale}/c/${code}`;
export const groupHref = (locale: Locale, slug: ServiceGroupSlug) =>
  `/${locale}/services/${slug}`;

/** Sections in columns, each with its first categories and a link to the section. */
export function ServicesDirectory({
  locale,
  groups,
  limit,
  headingLevel: Heading = "h3",
  cityChosen,
}: {
  locale: Locale;
  groups: DirectoryGroup[];
  /** Categories shown per section; all when omitted. */
  limit?: number;
  headingLevel?: "h2" | "h3";
  /** The visitor chose a city in the header. */
  cityChosen: boolean;
}) {
  const t = serviceMessages[locale];
  return (
    <div
      className={`services-directory${limit !== undefined ? " services-directory-short" : ""}`}
    >
      {groups.map((group) => {
        const shown = limit
          ? group.categories.slice(0, limit)
          : group.categories;
        return (
          <section key={group.slug} className="services-group">
            <Heading>
              <Link href={groupHref(locale, group.slug)}>
                <span className="services-icon">
                  <ServiceIcon name={group.icon} />
                </span>
                <span>{group.name}</span>
              </Link>
            </Heading>
            <ul>
              {shown.map((category) => (
                <li key={category.code}>
                  <Link href={categoryLink(locale, category.code, cityChosen)}>
                    {category.name}
                  </Link>
                </li>
              ))}
              {limit !== undefined && (
                <li className="services-all">
                  <Link href={groupHref(locale, group.slug)}>
                    {t.sectionAll}
                    <span aria-hidden="true" className="services-arrow">
                      →
                    </span>
                  </Link>
                </li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

const benefitIcons = ["chat", "photo", "price", "pin"] as const;
const benefitPaths: Record<(typeof benefitIcons)[number], React.ReactNode> = {
  chat: <path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z" />,
  photo: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-5-5L5 21" />
    </>
  ),
  price: (
    <>
      <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
      <circle cx="7.5" cy="7.5" r="1.5" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
};

export function ServiceBenefits({ locale }: { locale: Locale }) {
  const t = serviceMessages[locale];
  return (
    <ul className="service-benefits" aria-label={t.benefitsLabel}>
      {t.benefits.map(([title, text], index) => (
        <li key={title}>
          <span className="service-benefit-icon">
            <svg aria-hidden="true" {...iconProps}>
              {benefitPaths[benefitIcons[index]]}
            </svg>
          </span>
          <strong>{title}</strong>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

export function MasterBand({ locale }: { locale: Locale }) {
  const t = serviceMessages[locale];
  return (
    <aside className="master-band">
      <div>
        <p className="master-band-title">{t.bandTitle}</p>
        <p className="master-band-text">{t.bandText}</p>
      </div>
      <Button asChild size="lg">
        <Link href={`/${locale}/masters`}>{t.bandAction}</Link>
      </Button>
    </aside>
  );
}

export function ServiceGroupView({
  locale,
  slug,
  name,
  data,
  localLinks = [],
  masterBand = true,
  cityChosen,
}: {
  locale: Locale;
  slug: ServiceGroupSlug;
  name: string;
  data: Awaited<ReturnType<typeof readServiceGroup>>;
  /** Landing pages "category + place" of this section. */
  localLinks?: { href: string; label: string }[];
  /** False for a specialist who already has a page. */
  masterBand?: boolean;
  /** The visitor chose a city in the header. */
  cityChosen: boolean;
}) {
  const t = serviceMessages[locale];
  const { categories, profiles, extras, cities, directory, rated } = data;
  const withSpecialists = categories.filter((category) => category.count > 0);
  const others = categories.filter((category) => category.count === 0);
  const cityName = (code: string) => {
    const city = cities.find((row) => row.code === code);
    return city ? (locale === "ru" ? city.name_ru : city.name_he) : undefined;
  };
  const regionName = (code: string) =>
    regionCodes.includes(code as (typeof regionCodes)[number])
      ? locationMessages[locale][code as (typeof regionCodes)[number]]
      : undefined;
  const categoryName = (code: string | null) =>
    categories.find((category) => category.code === code)?.name ?? "";
  const now = new Date();
  return (
    <div className="service-page">
      <nav aria-label={t.breadcrumbs} className="service-crumbs">
        <Link href={`/${locale}/services`}>{t.allServices}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{name}</span>
      </nav>
      <header className="service-head">
        <h1>{t.groupTitle.replace("{group}", name)}</h1>
        <p>{t.groupLead}</p>
      </header>
      <div className="service-layout">
        <div className="service-main">
          {withSpecialists.length > 0 && (
            <section aria-label={t.servicesLabel}>
              <ul className="service-prices">
                {withSpecialists.map((category) => (
                  <li key={category.code}>
                    <Link
                      href={categoryLink(locale, category.code, cityChosen)}
                    >
                      {category.name}
                    </Link>
                    <span>
                      {category.priceFrom !== null ? (
                        <>
                          {t.priceFrom.replace("{price}", "")}
                          <b>
                            <bdi>{formatPrice(category.priceFrom, locale)}</bdi>
                          </b>
                        </>
                      ) : (
                        specialistCount(locale, category.count)
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              {withSpecialists.some(
                (category) => category.priceFrom !== null,
              ) && <p className="service-note">{t.pricesNote}</p>}
            </section>
          )}
          <section
            aria-labelledby="service-specialists"
            className="service-specialists"
          >
            <h2 id="service-specialists">
              {t.specialists}
              {profiles.length > 0 && (
                <span>{specialistCount(locale, profiles.length)}</span>
              )}
            </h2>
            {profiles.length ? (
              <div className="specialist-rows">
                {profiles.map((profile) => (
                  <SpecialistRow
                    key={profile.slug}
                    locale={locale}
                    profile={profile}
                    category={categoryName(profile.category_code)}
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
                    extras={extras.get(profile.slug)}
                    rating={rated ? ratingOf(profile) : undefined}
                  />
                ))}
              </div>
            ) : (
              <div className="catalog-empty">
                <p className="text-xl font-semibold">{t.empty}</p>
                <p className="mt-3 max-w-xl">{t.emptyHint}</p>
              </div>
            )}
          </section>
          {localLinks.length > 0 && (
            <section aria-labelledby="service-local" className="service-more">
              <h2 id="service-local">{t.byPlace}</h2>
              <ul>
                {localLinks.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {others.length > 0 && (
            <section aria-labelledby="service-more" className="service-more">
              <h2 id="service-more">
                {withSpecialists.length ? t.moreServices : t.servicesLabel}
              </h2>
              <ul>
                {others.map((category) => (
                  <li key={category.code}>
                    <span>{category.name}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <aside className="service-side">
          <p className="service-side-title">{t.otherSections}</p>
          <ul>
            {directory
              .filter((group) => group.slug !== slug)
              .map((group) => (
                <li key={group.slug}>
                  <Link href={groupHref(locale, group.slug)}>
                    <span className="services-icon">
                      <ServiceIcon name={group.icon} />
                    </span>
                    {group.name}
                  </Link>
                </li>
              ))}
          </ul>
        </aside>
      </div>
      {masterBand && <MasterBand locale={locale} />}
    </div>
  );
}
