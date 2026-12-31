import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isCrawler } from "@/features/seo/crawlers";
import { isLocale } from "@/i18n/config";
import { dictionaries } from "@/i18n/dictionaries";
import type { Metadata } from "next";
import { Catalog } from "@/features/catalog/view";
import { catalogSchema, type SearchParams } from "@/features/catalog/schema";
import { siteOrigin } from "@/lib/site";
import { hiddenFromSearch, publicMetadata } from "@/features/seo/metadata";
import { websiteStructuredData } from "@/features/seo/structured-data";
import { latestCatalogUpdate } from "@/features/seo/catalog-date";
import { JsonLd } from "@/components/seo/json-ld";
import { Streamed } from "@/features/seo/streamed";
import { landingMessages } from "@/features/landing/messages";
import { ClientIntro } from "@/features/landing/view";
import { readServiceDirectory } from "@/features/services/data";
import { serviceMessages } from "@/features/services/messages";
import {
  MasterBand,
  ServiceBenefits,
  ServicesDirectory,
} from "@/features/services/view";
import type { Locale } from "@/i18n/config";
import Link from "next/link";
import { authenticated } from "@/features/auth/authenticated";
import { readVisitorCity } from "@/features/locations/public-data";
import { popularLocalLinks } from "@/features/local-pages/data";
import { localMessages } from "@/features/local-pages/messages";
import { LocalLinks } from "@/features/local-pages/view";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
};
export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const filters = catalogSchema.safeParse(await searchParams);
  const filtered =
    !filters.success ||
    Boolean(
      filters.data.q ||
      filters.data.city ||
      filters.data.category ||
      filters.data.sort ||
      filters.data.page > 1,
    );
  const base = publicMetadata(
    siteOrigin(),
    locale,
    "",
    landingMessages[locale].client.metaTitle,
    landingMessages[locale].client.metaDescription,
  );
  return filtered
    ? hiddenFromSearch(base)
    : { ...base, robots: { index: true, follow: true } };
}

export default async function Home({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionaries[locale];
  const query = await searchParams;
  const filters = catalogSchema.safeParse(query);
  const signedIn = await authenticated();
  const whole = isCrawler((await headers()).get("user-agent"));
  const CatalogHeading = signedIn ? "h1" : "h2";
  return (
    <>
      <JsonLd
        data={websiteStructuredData(
          siteOrigin(),
          locale,
          t.catalog,
          landingMessages[locale].client.metaDescription,
          await latestCatalogUpdate(),
        )}
      />
      {!signedIn && (
        <>
          <ClientIntro
            locale={locale}
            whole={whole}
            query={filters.success ? filters.data.q : ""}
            city={
              filters.success && Object.hasOwn(query, "city")
                ? filters.data.city
                : undefined
            }
          />
          <ServiceBenefits locale={locale} />
          <Streamed whole={whole}>
            <HomeDirectory locale={locale} />
          </Streamed>
          <Streamed whole={whole}>
            <HomeLocalLinks locale={locale} />
          </Streamed>
        </>
      )}
      <section
        id="catalog"
        aria-labelledby="catalog-title"
        className="catalog-section scroll-mt-8"
      >
        <div className="catalog-heading">
          <CatalogHeading id="catalog-title">{t.catalog}</CatalogHeading>
          <p>
            {locale === "ru"
              ? "Профили мастеров с работами и ценами"
              : "פרופילים של בעלי מקצוע עם עבודות ומחירים"}
          </p>
        </div>
        <Streamed
          whole={whole}
          key={JSON.stringify(query)}
          fallback={
            <p role="status" className="py-12">
              {t.loading}
            </p>
          }
        >
          <Catalog
            locale={locale}
            searchParams={query}
            compact={!signedIn}
            rows
          />
        </Streamed>
      </section>
      {!signedIn && <MasterBand locale={locale} />}
    </>
  );
}

// Sections with their first services, like a directory; hidden if unavailable.
async function HomeDirectory({ locale }: { locale: Locale }) {
  const t = serviceMessages[locale];
  let groups: Awaited<ReturnType<typeof readServiceDirectory>>;
  let cityChosen: boolean;
  try {
    [groups, { hasPreference: cityChosen }] = await Promise.all([
      readServiceDirectory(locale, { used: true }),
      readVisitorCity(locale),
    ]);
  } catch {
    return null;
  }
  if (!groups.length) return null;
  return (
    <section aria-labelledby="services-title" className="home-block">
      <div className="catalog-heading">
        <h2 id="services-title" className="home-block-title">
          {t.allServices}
        </h2>
        <Link href={`/${locale}/services`} className="home-block-link">
          {t.allServicesHint}
        </Link>
      </div>
      <ServicesDirectory
        locale={locale}
        groups={groups}
        limit={5}
        cityChosen={cityChosen}
      />
    </section>
  );
}

// Landing pages "category + place" with the most masters; hidden if unavailable.
async function HomeLocalLinks({ locale }: { locale: Locale }) {
  let links: Awaited<ReturnType<typeof popularLocalLinks>>;
  try {
    links = await popularLocalLinks(locale, 18);
  } catch {
    return null;
  }
  if (!links.length) return null;
  return (
    <div className="home-block">
      <LocalLinks
        id="local-popular"
        title={localMessages[locale].popular}
        links={links}
      />
    </div>
  );
}
