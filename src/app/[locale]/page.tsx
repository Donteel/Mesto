import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { dictionaries } from "@/i18n/dictionaries";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Catalog } from "@/features/catalog/view";
import { catalogSchema, type SearchParams } from "@/features/catalog/schema";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { websiteStructuredData } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { landingMessages } from "@/features/landing/messages";
import { ClientIntro, MasterInvite } from "@/features/landing/view";
import { authenticated } from "@/features/auth/authenticated";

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
      filters.data.page > 1,
    );
  return {
    ...publicMetadata(
      siteOrigin(),
      locale,
      "",
      landingMessages[locale].client.metaTitle,
      landingMessages[locale].client.metaDescription,
    ),
    robots: { index: !filtered, follow: true },
  };
}

export default async function Home({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionaries[locale];
  const query = await searchParams;
  const filters = catalogSchema.safeParse(query);
  const signedIn = await authenticated();
  const CatalogHeading = signedIn ? "h1" : "h2";
  return (
    <>
      <JsonLd
        data={websiteStructuredData(
          siteOrigin(),
          locale,
          t.catalog,
          landingMessages[locale].client.metaDescription,
        )}
      />
      {!signedIn && (
        <ClientIntro
          locale={locale}
          query={filters.success ? filters.data.q : ""}
          city={
            filters.success && Object.hasOwn(query, "city")
              ? filters.data.city
              : undefined
          }
        />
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
              ? "Знакомьтесь. Выбирайте. Связывайтесь."
              : "מכירים. בוחרים. יוצרים קשר."}
          </p>
        </div>
        <Suspense
          key={JSON.stringify(query)}
          fallback={
            <p role="status" className="py-12">
              {t.loading}
            </p>
          }
        >
          <Catalog locale={locale} searchParams={query} compact={!signedIn} />
        </Suspense>
      </section>
      {!signedIn && <MasterInvite locale={locale} />}
    </>
  );
}
