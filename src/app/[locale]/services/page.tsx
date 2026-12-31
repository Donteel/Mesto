import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { listStructuredData } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { serviceMessages } from "@/features/services/messages";
import { readServiceDirectory } from "@/features/services/data";
import {
  groupHref,
  MasterBand,
  ServicesDirectory,
} from "@/features/services/view";
import { readVisitorCity } from "@/features/locations/public-data";
import { viewerKind } from "@/features/auth/viewer";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serviceMessages[locale];
  return publicMetadata(
    siteOrigin(),
    locale,
    "/services",
    t.indexMetaTitle,
    t.indexLead,
  );
}

// Every service, grouped by section, like a directory.
export default async function ServicesPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serviceMessages[locale];
  let groups: Awaited<ReturnType<typeof readServiceDirectory>> | null = null;
  let cityChosen = false;
  try {
    [groups, { hasPreference: cityChosen }] = await Promise.all([
      readServiceDirectory(locale, { used: true }),
      readVisitorCity(locale),
    ]);
  } catch {
    groups = null;
  }
  return (
    <div className="service-page">
      <JsonLd
        data={listStructuredData(siteOrigin(), locale, {
          path: "/services",
          name: t.indexTitle,
          description: t.indexLead,
          items: (groups ?? []).map((group) => ({
            name: group.name,
            path: groupHref(locale, group.slug),
          })),
        })}
      />
      <header className="service-head">
        <h1>{t.indexTitle}</h1>
        <p>{t.indexLead}</p>
      </header>
      {groups ? (
        <ServicesDirectory
          locale={locale}
          groups={groups}
          headingLevel="h2"
          cityChosen={cityChosen}
        />
      ) : (
        <p role="alert" className="catalog-empty">
          {t.unavailable}
        </p>
      )}
      {(await viewerKind()) !== "specialist" && <MasterBand locale={locale} />}
    </div>
  );
}
