import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { serviceMessages } from "@/features/services/messages";
import { readServiceGroup } from "@/features/services/data";
import { findServiceGroup } from "@/features/services/groups";
import { ServiceGroupView } from "@/features/services/view";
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
  try {
    data = await readServiceGroup(group.slug, locale);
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
  return (
    <ServiceGroupView
      locale={locale}
      slug={group.slug}
      name={group[locale]}
      data={data}
      localLinks={localLinks}
      masterBand={(await viewerKind()) !== "specialist"}
    />
  );
}
