import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { dictionaries } from "@/i18n/dictionaries";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Catalog } from "@/features/catalog/view";
import { catalogSchema, type SearchParams } from "@/features/catalog/schema";
import { siteOrigin } from "@/lib/site";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { NeighborhoodArt } from "@/components/layout/neighborhood-art";
import { authenticated } from "@/features/auth/authenticated";
import { authMessages } from "@/features/auth/messages";
import { publicMetadata } from "@/features/seo/metadata";
import { websiteStructuredData } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";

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
      locale === "ru"
        ? "Mesto — специалисты и услуги в Израиле"
        : "Mesto — אנשי מקצוע ושירותים בישראל",
      dictionaries[locale].description,
    ),
    robots: { index: !filtered, follow: true },
  };
}

export default async function Home({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionaries[locale];
  const query = await searchParams;
  const signedIn = await authenticated();
  return (
    <>
      <JsonLd
        data={websiteStructuredData(
          siteOrigin(),
          locale,
          t.catalog,
          t.description,
        )}
      />
      <section className="hero-panel home-intro">
        <div className="intro-copy">
          <h1 className="intro-title">{signedIn ? t.accountTitle : t.title}</h1>
          <p className="intro-description">
            {signedIn ? t.accountDescription : t.description}
          </p>
          {!signedIn && (
            <ol className="intro-steps" aria-label={t.profileStepsLabel}>
              {t.profileSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
          <div className="intro-actions">
            <Button asChild size="lg">
              <Link
                href={
                  signedIn
                    ? `/${locale}/dashboard`
                    : `/${locale}/register?intent=specialist`
                }
              >
                {signedIn ? authMessages[locale].dashboard : t.createProfile}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#catalog">{t.findSpecialist}</a>
            </Button>
          </div>
          <div className="intro-meta">
            <span>{t.eyebrow}</span>
            {!signedIn && (
              <Link href={`/${locale}/login`}>
                {locale === "ru"
                  ? "Уже есть аккаунт? Войти"
                  : "כבר יש חשבון? התחברו"}
              </Link>
            )}
          </div>
        </div>
        <div aria-hidden="true" className="hero-art intro-art">
          <NeighborhoodArt />
        </div>
      </section>
      <section
        id="catalog"
        aria-labelledby="catalog-title"
        className="catalog-section scroll-mt-8"
      >
        <div className="catalog-heading">
          <h2 id="catalog-title">{t.catalog}</h2>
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
          <Catalog locale={locale} searchParams={query} />
        </Suspense>
      </section>
    </>
  );
}
