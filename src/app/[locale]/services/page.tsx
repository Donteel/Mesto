import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { serviceMessages } from "@/features/services/messages";
import { readServiceDirectory } from "@/features/services/data";
import { MasterBand, ServicesDirectory } from "@/features/services/view";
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
  try {
    groups = await readServiceDirectory(locale, { used: true });
  } catch {
    groups = null;
  }
  return (
    <div className="service-page">
      <header className="service-head">
        <h1>{t.indexTitle}</h1>
        <p>{t.indexLead}</p>
      </header>
      {groups ? (
        <ServicesDirectory locale={locale} groups={groups} />
      ) : (
        <p role="alert" className="catalog-empty">
          {t.unavailable}
        </p>
      )}
      {(await viewerKind()) !== "specialist" && <MasterBand locale={locale} />}
    </div>
  );
}
