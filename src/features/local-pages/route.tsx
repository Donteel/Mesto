import "server-only";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { hiddenFromSearch, publicMetadata } from "@/features/seo/metadata";
import { searchTitle } from "@/features/seo/title";
import { breadcrumbList } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { specialistCount } from "@/features/services/messages";
import { localHref, localPath, readLocalPage, widerLocalHref } from "./data";
import { localMessages } from "./messages";
import { placeIndexed } from "./places";
import { LocalPageView } from "./view";
import { viewerKind } from "@/features/auth/viewer";

// Shared by /c/<category> and /c/<category>/<place>.
const CODE = /^[a-z0-9][a-z0-9-]{1,59}$/;

async function load(locale: string, category: string, place?: string) {
  if (!isLocale(locale) || !CODE.test(category)) notFound();
  if (place !== undefined && !CODE.test(place)) notFound();
  const page = await readLocalPage(locale, category, place);
  if (!page) {
    // A city inside a zone that has its own page: masters of the zone serve
    // this city too, so send visitors (and search engines) there, not to 404.
    const wider = place && (await widerLocalHref(locale, category, place));
    if (wider) permanentRedirect(wider);
    notFound();
  }
  return { locale, page };
}

export async function localPageMetadata(
  locale: string,
  category: string,
  place?: string,
): Promise<Metadata> {
  const { locale: lang, page } = await load(locale, category, place);
  const t = localMessages[lang];
  const placeName = page.place?.name ?? null;
  const heading = t.heading(page.category.name, placeName);
  const metadata = {
    ...publicMetadata(
      siteOrigin(),
      lang,
      localPath(category, page.place?.slug),
      t.metaTitle(page.category.name, placeName),
      t.metaDescription(
        page.category.name,
        placeName,
        specialistCount(lang, page.profiles.length),
      ),
    ),
    title: searchTitle(
      t.metaTitle(page.category.name, placeName),
      t.shortTitle(page.category.name, placeName),
      `${heading} | Mesto`,
      heading,
    ),
    robots: { index: true, follow: true },
  };
  return placeIndexed(Boolean(page.place), page.profiles.length)
    ? metadata
    : hiddenFromSearch(metadata);
}

function structuredData(
  locale: Locale,
  page: NonNullable<Awaited<ReturnType<typeof readLocalPage>>>,
) {
  const origin = siteOrigin();
  const t = localMessages[locale];
  const url = `${origin}${localHref(locale, page.category.code, page.place?.slug)}`;
  const path = localHref(locale, page.category.code, page.place?.slug);
  const crumbs = [
    { name: t.allServices, path: `/${locale}/services` },
    {
      name: page.category.name,
      path: localHref(locale, page.category.code),
    },
    ...(page.place ? [{ name: page.place.name, path }] : []),
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#webpage`,
        url,
        name: t.heading(page.category.name, page.place?.name ?? null),
        inLanguage: locale,
        isPartOf: { "@id": `${origin}/#website` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: page.profiles.length,
          itemListElement: page.profiles.map((profile, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: `${origin}/${locale}/p/${profile.slug}`,
            name: profile.display_name,
          })),
        },
      },
      breadcrumbList(origin, crumbs),
    ],
  };
}

export async function LocalPage({
  locale,
  category,
  place,
}: {
  locale: string;
  category: string;
  place?: string;
}) {
  const { locale: lang, page } = await load(locale, category, place);
  return (
    <>
      <JsonLd data={structuredData(lang, page)} />
      <LocalPageView
        locale={lang}
        page={page}
        masterBand={(await viewerKind()) !== "specialist"}
      />
    </>
  );
}
