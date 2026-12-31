import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { listStructuredData } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { serviceMessages } from "@/features/services/messages";
import { readServiceGroup } from "@/features/services/data";
import { findServiceGroup } from "@/features/services/groups";
import { groupHref, ServiceGroupView } from "@/features/services/view";
import { readVisitorCity } from "@/features/locations/public-data";
import { viewerKind } from "@/features/auth/viewer";
import { popularLocalLinks } from "@/features/local-pages/data";

type Props = { params: Promise<{ locale: string; group: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, group: slug } = await params;
  if (!isLocale(locale)) notFound();
  const group = findServiceGroup(slug);
  if (!group) notFound();
  const t = serviceMessages[locale];
  return publicMetadata(
    siteOrigin(),
    locale,
    `/services/${group.slug}`,
    t.groupMetaTitle.replace("{group}", group[locale]),
    t.groupMetaDescription.replace("{group}", group[locale]),
  );
}

// Section page: services with "from" prices and every specialist in the section.
export default async function ServiceGroupPage({ params }: Props) {
  const { locale, group: slug } = await params;
  if (!isLocale(locale)) notFound();
  const group = findServiceGroup(slug);
  if (!group) notFound();
  let data: Awaited<ReturnType<typeof readServiceGroup>>;
  let cityChosen: boolean;
  try {
    [data, { hasPreference: cityChosen }] = await Promise.all([
      readServiceGroup(group.slug, locale),
      readVisitorCity(locale),
    ]);
  } catch {
    return (
      <div className="service-page">
        <p role="alert" className="catalog-empty">
          {serviceMessages[locale].unavailable}
        </p>
      </div>
    );
  }
  const localLinks = await popularLocalLinks(locale, 30, group.slug).catch(
    () => [],
  );
  const t = serviceMessages[locale];
  return (
    <>
      <JsonLd
        data={listStructuredData(siteOrigin(), locale, {
          path: `/services/${group.slug}`,
          name: t.groupTitle.replace("{group}", group[locale]),
          description: t.groupMetaDescription.replace("{group}", group[locale]),
          items: data.profiles.map((profile) => ({
            name: profile.display_name,
            path: `/${locale}/p/${profile.slug}`,
          })),
          crumbs: [
            { name: t.allServices, path: `/${locale}/services` },
            { name: group[locale], path: groupHref(locale, group.slug) },
          ],
        })}
      />
      <ServiceGroupView
        locale={locale}
        slug={group.slug}
        name={group[locale]}
        data={data}
        localLinks={localLinks}
        cityChosen={cityChosen}
        masterBand={(await viewerKind()) !== "specialist"}
      />
    </>
  );
}
