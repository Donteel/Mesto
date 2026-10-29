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
    title:
      locale === "ru"
        ? "Mesto — специалисты и услуги в Израиле"
        : "Mesto — אנשי מקצוע ושירותים בישראל",
    description: dictionaries[locale].description,
    alternates: {
      canonical: `${siteOrigin()}/${locale}`,
      languages: { ru: `${siteOrigin()}/ru`, he: `${siteOrigin()}/he` },
    },
    robots: { index: !filtered, follow: true },
  };
}

export default async function Home({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionaries[locale];
  const query = await searchParams;
  return (
    <>
      <section className="hero-panel relative my-6 grid items-center gap-5 overflow-hidden rounded-[2rem] px-6 py-10 sm:my-8 sm:px-10 sm:py-14 lg:grid-cols-[1.15fr_0.85fr] lg:px-14 lg:py-16">
        <div className="relative z-10">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-surface/65 px-3 py-2 text-xs font-semibold text-primary">
            <span
              className="size-1.5 rounded-full bg-primary"
              aria-hidden="true"
            />
            {t.eyebrow}
          </p>
          <h1 className="max-w-2xl text-[2.65rem] leading-[1.08] font-semibold tracking-[-0.045em] sm:text-6xl xl:text-7xl">
            {t.title}
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-foreground/70 sm:text-lg">
            {t.description}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link href={`/${locale}/register?intent=specialist`}>
                {t.createProfile}
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary/20 bg-surface/70"
            >
              <a href="#catalog">{t.findSpecialist}</a>
            </Button>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-foreground/70">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="text-primary">
                ✦
              </span>
              {t.free}
            </span>
            <Link
              href={`/${locale}/login`}
              className="decoration-primary/30 underline underline-offset-4 hover:text-primary"
            >
              {locale === "ru"
                ? "Уже есть аккаунт? Войти"
                : "כבר יש חשבון? התחברו"}
            </Link>
          </div>
        </div>
        <div className="hero-art relative mx-auto hidden w-full max-w-sm sm:block lg:max-w-none">
          <NeighborhoodArt />
          <div className="absolute start-0 top-[40%] rounded-2xl border border-surface/80 bg-surface/90 px-4 py-3 shadow-[0_12px_40px_-14px_#34544355]">
            <span className="block text-xs text-foreground/70">
              {locale === "ru"
                ? "Услуги и примеры работ"
                : "שירותים ודוגמאות לעבודות"}
            </span>
            <span className="mt-1 block text-sm font-semibold">
              {locale === "ru" ? "Знакомьтесь и выбирайте" : "מכירים ובוחרים"}{" "}
              <span aria-hidden="true">↗</span>
            </span>
          </div>
          <div className="absolute end-0 bottom-[15%] flex items-center gap-3 rounded-2xl border border-surface/80 bg-surface/90 px-4 py-3 shadow-[0_12px_40px_-14px_#34544355]">
            <span
              aria-hidden="true"
              className="flex size-9 items-center justify-center rounded-full bg-muted text-primary"
            >
              ⌁
            </span>
            <span className="text-xs font-medium">
              {locale === "ru"
                ? "Прямая связь со специалистом"
                : "קשר ישיר עם אנשי מקצוע"}
            </span>
          </div>
        </div>
      </section>
      <section
        id="catalog"
        aria-labelledby="catalog-title"
        className="scroll-mt-8 pt-8 pb-20 sm:pt-10"
      >
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-primary uppercase">
              {locale === "ru" ? "Ищете специалиста?" : "מחפשים איש מקצוע?"}
            </p>
            <h2
              id="catalog-title"
              className="text-3xl font-semibold tracking-tight sm:text-4xl"
            >
              {t.catalog}
            </h2>
          </div>
          <span className="text-sm text-foreground/70">
            {locale === "ru"
              ? "Знакомьтесь. Выбирайте. Связывайтесь."
              : "מכירים. בוחרים. יוצרים קשר."}
          </span>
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
