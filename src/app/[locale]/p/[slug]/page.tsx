import { paletteForColor } from "@/features/appearance/palettes";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import {
  publicImagePath,
  readPublishedProfile,
} from "@/features/profiles/public-data";
import { summary } from "@/features/profiles/presentation";
import { WorkGallery } from "@/features/works/gallery";
import { chatMessages } from "@/features/messages/messages";
import { ServiceAreaSummary } from "@/features/locations/summary";
import { WorkingHoursBlock } from "@/features/hours/view";
import { ProductGallery } from "@/features/products/gallery";
import { ProfileShare } from "@/features/profiles/share";
import { profileStructuredData } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { ProfileTracker } from "@/features/analytics/profile-tracker";
import { viewerManagesProfile } from "@/features/analytics/viewer.server";
import {
  settingsSections,
  type SettingsSection,
} from "@/features/profiles/settings-sections";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const profile = await readPublishedProfile(slug);
  if (!profile) notFound();
  const origin = siteOrigin();
  const url = `${origin}/${locale}/p/${profile.slug}`;
  const title = `${profile.display_name} | Mesto`;
  const description = summary(profile.description);
  const image = profile.cover_asset_id
    ? `${origin}${publicImagePath(profile.cover_asset_id)}`
    : `${origin}/og-default.png`;
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: {
        ru: `${origin}/ru/p/${profile.slug}`,
        he: `${origin}/he/p/${profile.slug}`,
        "x-default": `${origin}/ru/p/${profile.slug}`,
      },
    },
    robots: { index: true, follow: true },
    openGraph: {
      type: "profile",
      title,
      description,
      url,
      siteName: "Mesto",
      locale: locale === "he" ? "he_IL" : "ru_RU",
      alternateLocale: [locale === "he" ? "ru_RU" : "he_IL"],
      images: [
        {
          url: image,
          width: profile.cover_asset_id ? 1600 : 1200,
          height: profile.cover_asset_id ? 900 : 630,
          alt: profile.display_name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function PublicProfile({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const profile = await readPublishedProfile(slug);
  if (!profile) notFound();
  const query = await searchParams;
  const preview = query.preview === "1";
  const countVisit = !preview && !(await viewerManagesProfile(profile.slug));
  const returnSection =
    typeof query.section === "string" &&
    settingsSections.includes(query.section as SettingsSection)
      ? `#${query.section}`
      : "";
  const labels =
    locale === "he"
      ? {
          catalog: "לקטלוג",
          call: "התקשרו",
          whatsapp: "כתבו ב־WhatsApp",
          avatar: "תמונת פרופיל",
          cover: "תמונת נושא",
          about: "על איש המקצוע והשירותים",
          contacts: "יצירת קשר",
        }
      : {
          catalog: "В каталог",
          call: "Позвонить",
          whatsapp: "Написать в WhatsApp",
          avatar: "Аватар",
          cover: "Обложка",
          about: "О специалисте и услугах",
          contacts: "Связаться",
        };
  const category =
    locale === "he" ? profile.categories?.name_he : profile.categories?.name_ru;

  return (
    <article
      data-palette={paletteForColor(profile.theme_color).id}
      className="public-profile profile-skin mx-auto my-8 max-w-3xl sm:my-14"
    >
      <ProfileTracker
        key={`${locale}:${profile.slug}`}
        locale={locale}
        profile={profile.slug}
        enabled={countVisit}
      />
      <JsonLd
        data={profileStructuredData(siteOrigin(), locale, {
          slug: profile.slug,
          display_name: profile.display_name,
          description: profile.description,
          category,
          serviceCountry: profile.service_country,
          image:
            profile.cover_asset_id || profile.avatar_asset_id
              ? `${siteOrigin()}${publicImagePath((profile.cover_asset_id || profile.avatar_asset_id)!)}`
              : undefined,
        })}
      />
      <Link
        href={
          preview
            ? `/${locale}/dashboard/profile${returnSection}`
            : `/${locale}?view=catalog#catalog`
        }
        className="text-sm underline underline-offset-4"
      >
        {preview
          ? locale === "ru"
            ? "Вернуться к настройкам профиля"
            : "חזרה להגדרות הפרופיל"
          : labels.catalog}
      </Link>
      <div className="public-profile-body mt-6 overflow-hidden surface-card rounded-[1.5rem] border border-border bg-surface">
        <div className="profile-cover relative h-44 sm:h-64">
          {profile.cover_asset_id && (
            <Image
              src={publicImagePath(profile.cover_asset_id)}
              alt={labels.cover}
              fill
              priority
              unoptimized
              className="object-cover"
            />
          )}
        </div>
        <div className="relative px-6 pb-9 sm:px-10">
          <div className="relative -mt-12 mb-6 flex size-24 items-center justify-center overflow-hidden rounded-full border-4 border-surface bg-background text-3xl font-semibold sm:size-28">
            {profile.avatar_asset_id ? (
              <Image
                src={publicImagePath(profile.avatar_asset_id)}
                alt={labels.avatar}
                fill
                unoptimized
                className="object-cover"
              />
            ) : (
              <span aria-hidden="true">{[...profile.display_name][0]}</span>
            )}
          </div>
          <h1 dir="auto" className="text-3xl font-bold break-words sm:text-4xl">
            {profile.display_name}
          </h1>
          {category?.trim() && (
            <p className="mt-3 text-foreground/70">{category}</p>
          )}
          {profile.description.trim() && (
            <section className="mt-7" aria-labelledby="profile-about-title">
              <h2 id="profile-about-title" className="text-lg font-semibold">
                {labels.about}
              </h2>
              <p
                dir="auto"
                className="mt-3 whitespace-pre-wrap break-words leading-relaxed"
              >
                {profile.description}
              </p>
            </section>
          )}
          <WorkingHoursBlock locale={locale} value={profile.working_hours} />
          <ServiceAreaSummary
            locale={locale}
            country={profile.service_country}
            cities={profile.service_city_codes}
            regions={profile.service_region_codes}
          />
          <section className="mt-8" aria-labelledby="profile-contacts-title">
            <h2 id="profile-contacts-title" className="text-lg font-semibold">
              {labels.contacts}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Link
                href={`/${locale}/messages/new?profile=${encodeURIComponent(profile.slug)}`}
                data-profile-contact=""
                className="rounded-lg px-5 py-3 text-center font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {chatMessages[locale].write}
              </Link>
              {profile.phone && (
                <a
                  href={`tel:${profile.phone}`}
                  data-analytics-event="phone_clicked"
                  data-profile-contact=""
                  className="rounded-lg px-5 py-3 text-center font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {labels.call}
                  <span dir="ltr" className="mt-1 block text-sm font-normal">
                    {profile.phone}
                  </span>
                </a>
              )}
              {profile.whatsapp && (
                <a
                  href={`https://wa.me/${profile.whatsapp.slice(1)}`}
                  data-analytics-event="whatsapp_clicked"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-profile-contact=""
                  className="rounded-lg px-5 py-3 text-center font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {labels.whatsapp}
                </a>
              )}
            </div>
          </section>
          <ProfileShare
            compact
            locale={locale}
            name={profile.display_name}
            url={`${siteOrigin()}/${locale}/p/${profile.slug}`}
          />
          <ProductGallery
            palette={paletteForColor(profile.theme_color).id}
            items={profile.products}
            locale={locale}
            contact={{
              slug: profile.slug,
              phone: profile.phone,
              whatsapp: profile.whatsapp,
            }}
          />
          <WorkGallery
            items={profile.works}
            locale={locale}
            palette={paletteForColor(profile.theme_color).id}
          />
        </div>
      </div>
    </article>
  );
}
