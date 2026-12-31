import { formatPhone } from "@/lib/utils";
import { descriptionFor } from "@/features/profiles/description-language";
import { paletteForColor } from "@/features/appearance/palettes";
import { whatsappContactUrl } from "@/features/profiles/whatsapp-contact";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import {
  publicImagePath,
  readPublishedProfile,
  redirectOrNotFound,
} from "@/features/profiles/public-data";
import { profileDescription } from "@/features/seo/profile-text";
import { localizedAlternates } from "@/features/seo/metadata";
import {
  profilePreview,
  profilePreviewImagePath,
  profilePreviewTitle,
  profileSearchTitle,
} from "@/features/seo/profile-preview";
import { WorkGallery } from "@/features/works/gallery";
import { PhotoSection } from "@/features/photos/section";
import { readProfilePhotos } from "@/features/photos/data";
import { chatMessages } from "@/features/messages/messages";
import { serviceAreaNames } from "@/features/locations/summary";
import { locationMessages } from "@/features/locations/messages";
import { PublicHoursCard } from "@/features/hours/public-card";
import { workingHoursSchema } from "@/features/hours/schema";
import { ProductGallery } from "@/features/products/gallery";
import {
  ClampedText,
  ProfileActions,
  ShareProfileButton,
} from "@/features/profiles/public-actions";
import {
  initials,
  israelClock,
  openStatus,
} from "@/features/catalog/presentation";
import {
  profileStructuredData,
  type ServedArea,
} from "@/features/seo/structured-data";
import { workMediaPath } from "@/features/works/schema";
import { profileLocalLinks } from "@/features/local-pages/data";
import { localMessages } from "@/features/local-pages/messages";
import { regionCodes } from "@/features/locations/schema";
import { JsonLd } from "@/components/seo/json-ld";
import { ProfileTracker } from "@/features/analytics/profile-tracker";
import { viewerManagesProfile } from "@/features/analytics/viewer.server";
import { feedViewer, readProfilePosts } from "@/features/feed/data";
import { feedMessages } from "@/features/feed/messages";
import { PostList } from "@/features/feed/post-list";
import { PostImpressions } from "@/features/feed/trackers";
import "@/features/feed/feed.css";
import { readReviewPage } from "@/features/reviews/data";
import { HeaderRating } from "@/features/reviews/header-rating";
import { ratingFromStars } from "@/features/reviews/rating";
import { reviewMessages } from "@/features/reviews/messages";
import { ReviewSection } from "@/features/reviews/section";
import "@/features/reviews/reviews.css";
import { ProfileTabLink, ProfileTabs } from "@/features/profiles/profile-tabs";
import {
  isProfileTab,
  type ProfileTab,
} from "@/features/profiles/profile-tab-ids";
import {
  settingsSections,
  type SettingsSection,
} from "@/features/profiles/settings-sections";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

type PublishedProfile = NonNullable<
  Awaited<ReturnType<typeof readPublishedProfile>>
>;

// Meta description strictly in the page's language (see profile-text.ts).
function searchDescription(
  profile: PublishedProfile,
  category: string | null | undefined,
  areas: string[],
  locale: Locale,
) {
  return profileDescription(
    {
      name: profile.display_name,
      description: profile.description,
      category: category?.trim() || null,
      areas,
      services: profile.products.map((product) => ({
        name: product.name,
        price: product.price_agorot / 100,
      })),
    },
    locale,
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const profile = await readPublishedProfile(slug);
  if (!profile) return redirectOrNotFound(locale, slug);
  const origin = siteOrigin();
  const url = `${origin}/${locale}/p/${profile.slug}`;
  const preview = await profilePreview(profile, locale);
  const title = profilePreviewTitle(
    profile.display_name,
    preview.category,
    preview.titleArea,
    locale,
  );
  const description = searchDescription(
    profile,
    preview.category,
    preview.areas,
    locale,
  );
  const image = `${origin}${profilePreviewImagePath(profile.slug, locale, preview.version)}`;
  return {
    title: profileSearchTitle(
      profile.display_name,
      preview.category,
      preview.titleArea,
      profile.service_country || preview.areas.length > 1,
      locale,
    ),
    description,
    // Canonical is the current address in this language; the Russian and
    // Hebrew pages of the same profile point at each other.
    alternates: localizedAlternates(origin, locale, `/p/${profile.slug}`),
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
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image, alt: title }],
    },
  };
}

// Latest posts, photo albums and reviews of the master. The posts are left out
// while the feed is off or the master has written nothing; the reviews are
// null while they are switched off.
async function readWall(locale: Locale, slug: string) {
  const feed = await feedViewer(locale);
  const [posts, photos, reviews] = await Promise.all([
    feed.visible
      ? readProfilePosts(feed.client, slug, null, 11).catch(() => [])
      : [],
    readProfilePhotos(feed.client, slug),
    readReviewPage(feed.client, slug),
  ]);
  return { feed, posts, photos, reviews };
}

export default async function PublicProfile({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const profile = await readPublishedProfile(slug);
  if (!profile) return redirectOrNotFound(locale, slug);
  const query = await searchParams;
  const preview = query.preview === "1";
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
          about: "אודות",
          contacts: "יצירת קשר",
          products: "מוצרים ושירותים",
          allProducts: "כל השירותים",
          allPosts: "כל הפוסטים",
          openUntil: "פתוח עכשיו · עד {time}",
          opensAt: "ייפתח ב־{time}",
          closedNow: "סגור עכשיו",
        }
      : {
          catalog: "В каталог",
          call: "Позвонить",
          whatsapp: "Написать в WhatsApp",
          avatar: "Аватар",
          cover: "Обложка",
          about: "О себе",
          contacts: "Связаться",
          products: "Товары и услуги",
          allProducts: "Все услуги",
          allPosts: "Все записи",
          openUntil: "Открыто · до {time}",
          opensAt: "Откроется в {time}",
          closedNow: "Сейчас закрыто",
        };
  const category =
    locale === "he" ? profile.categories?.name_he : profile.categories?.name_ru;
  const palette = paletteForColor(profile.theme_color).id;
  const now = new Date();
  const status = openStatus(profile.working_hours, now, profile.by_appointment);
  const hours = workingHoursSchema.safeParse(profile.working_hours);
  // Independent reads: each is a round trip to the database, so they go
  // together instead of one after another.
  const [managed, areas, related, { feed, posts, photos, reviews }] =
    await Promise.all([
      preview || viewerManagesProfile(profile.slug),
      serviceAreaNames({
        locale,
        country: profile.service_country,
        cities: profile.service_city_codes,
        regions: profile.service_region_codes,
      }),
      // Landing pages "other masters of this category here"; optional.
      category?.trim()
        ? profileLocalLinks(locale, profile).catch(() => [])
        : [],
      readWall(locale, profile.slug),
    ]);
  const countVisit = !managed;
  const areaShort =
    areas.length > 2
      ? `${areas.slice(0, 2).join(", ")} +${areas.length - 2}`
      : areas.join(", ");
  // Shared links carry no language: /p/<slug> opens in the visitor's language.
  const profileUrl = `${siteOrigin()}/p/${profile.slug}`;
  const about = descriptionFor(
    locale,
    profile.description,
    profile.description_extra,
  );
  const description = about.trim();
  const wall = feed.visible ? photos.wall : [];
  // Главная shows a preview of everything; the other tabs show one kind of
  // content in full. A tab with nothing in it is left out.
  const tabs: ProfileTab[] = [
    "main",
    ...(posts.length ? (["feed"] as const) : []),
    ...(profile.works.length || wall.length ? (["works"] as const) : []),
    ...(profile.products.length ? (["catalog"] as const) : []),
    ...(reviews ? (["reviews"] as const) : []),
  ];
  const tab: ProfileTab =
    isProfileTab(query.tab) && tabs.includes(query.tab) ? query.tab : "main";
  const subject = [profile.display_name, category?.trim()]
    .filter(Boolean)
    .join(", ");
  const PRODUCT_PREVIEW = 3;
  const contact = {
    slug: profile.slug,
    phone: profile.phone,
    whatsapp: profile.whatsapp,
  };

  return (
    <article
      data-palette={palette}
      className="public-profile profile-page"
      data-tab={tab}
      aria-labelledby="profile-name"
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
          description: searchDescription(profile, category, areas, locale),
          category,
          images: [
            profile.avatar_asset_id && publicImagePath(profile.avatar_asset_id),
            profile.cover_asset_id && publicImagePath(profile.cover_asset_id),
            ...profile.works
              .filter((work) => work.kind === "image")
              .slice(0, 3)
              .map((work) => workMediaPath(work.assetId)),
          ]
            .filter((path): path is string => Boolean(path))
            .map((path) => `${siteOrigin()}${path}`),
          telephone: profile.phone,
          areas: servedAreas(profile, areas, locale),
          services: profile.products.map((product) => ({
            name: product.name,
            description: product.description,
            price: product.price_agorot / 100,
          })),
          hours: hours.success ? hours.data : null,
          // Only what every visitor sees, and only real reviews.
          reviews: reviews?.open
            ? {
                ...ratingFromStars(reviews.stars),
                items: reviews.reviews.map((review) => ({
                  author: review.author ?? reviewMessages[locale].anonymous,
                  rating: review.rating,
                  body: review.body,
                  published: review.created_at,
                })),
              }
            : null,
          // The last of the related links is the category in the whole
          // country; without it the category has no page of its own.
          crumbs: related.length
            ? [
                {
                  name: localMessages[locale].allServices,
                  path: `/${locale}/services`,
                },
                {
                  name: category?.trim() || "",
                  path: related[related.length - 1].href,
                },
              ]
            : [],
        })}
      />
      <div className="profile-cover profile-hero">
        {profile.cover_asset_id && (
          <Image
            src={publicImagePath(profile.cover_asset_id)}
            alt={`${labels.cover}: ${profile.display_name}`}
            fill
            priority
            fetchPriority="high"
            unoptimized
            sizes="100vw"
            className="object-cover"
          />
        )}
        <div className="profile-hero-bar">
          <Link
            href={
              preview
                ? `/${locale}/dashboard/profile${returnSection}`
                : `/${locale}?view=catalog#catalog`
            }
            className="profile-back"
            data-catalog-back={preview ? undefined : ""}
          >
            {preview
              ? locale === "ru"
                ? "Вернуться к настройкам профиля"
                : "חזרה להגדרות הפרופיל"
              : labels.catalog}
          </Link>
        </div>
      </div>
      <div className="profile-inner">
        <header className="profile-identity">
          <div className="profile-avatar">
            {profile.avatar_asset_id ? (
              <Image
                src={publicImagePath(profile.avatar_asset_id)}
                alt={`${labels.avatar}: ${profile.display_name}`}
                fill
                unoptimized
                sizes="140px"
                className="object-cover"
              />
            ) : (
              <span aria-hidden="true">{initials(profile.display_name)}</span>
            )}
          </div>
          <div className="profile-identity-text">
            <h1 id="profile-name">
              <bdi>{profile.display_name}</bdi>
            </h1>
            {category?.trim() && <p className="profile-category">{category}</p>}
            {reviews && <HeaderRating locale={locale} page={reviews} />}
            {(status || areaShort || profile.by_appointment) && (
              <ul className="profile-chips">
                {status && (
                  <li className="profile-chip" data-state={status.state}>
                    <span className="profile-dot" aria-hidden="true" />
                    {status.state === "open"
                      ? labels.openUntil.replace("{time}", status.until)
                      : status.state === "later"
                        ? labels.opensAt.replace("{time}", status.from)
                        : labels.closedNow}
                  </li>
                )}
                {profile.by_appointment && (
                  <li className="profile-chip">
                    {locale === "ru" ? "По записи" : "בתיאום מראש"}
                  </li>
                )}
                {areaShort && (
                  <li className="profile-chip">
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                      <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z" />
                      <circle cx="12" cy="9" r="2.5" />
                    </svg>
                    {areaShort}
                  </li>
                )}
              </ul>
            )}
          </div>
        </header>
        <h2 className="sr-only">{labels.contacts}</h2>
        <ProfileActions>
          {(() => {
            // The quickest channel is the big button: WhatsApp, then a call;
            // the in-site chat (needs an account) is the big one only when
            // the master left neither.
            const chatIcon = (
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
              </svg>
            );
            const phoneIcon = (
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
              </svg>
            );
            const whatsappIcon = (
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4Z" />
                <path
                  d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.2-2.2l.8-1-1-2Z"
                  strokeWidth="1.4"
                />
              </svg>
            );
            const primary = profile.whatsapp
              ? "whatsapp"
              : profile.phone
                ? "phone"
                : "chat";
            const phoneText = profile.phone ? formatPhone(profile.phone) : "";
            const chat = (
              <Link
                key="chat"
                href={`/${locale}/messages/new?profile=${encodeURIComponent(profile.slug)}`}
                data-profile-contact=""
                className={
                  primary === "chat"
                    ? "profile-primary-action"
                    : "profile-icon-action"
                }
                aria-label={
                  primary === "chat" ? undefined : chatMessages[locale].write
                }
                title={
                  primary === "chat" ? undefined : chatMessages[locale].write
                }
              >
                {chatIcon}
                {primary === "chat" && chatMessages[locale].write}
              </Link>
            );
            const phone = profile.phone && (
              <a
                key="phone"
                href={`tel:${profile.phone}`}
                data-analytics-event="phone_clicked"
                data-profile-contact=""
                className={
                  primary === "phone"
                    ? "profile-primary-action"
                    : "profile-icon-action"
                }
                aria-label={`${labels.call} ${phoneText}`}
                title={phoneText}
              >
                {phoneIcon}
                {primary === "phone" && <bdi dir="ltr">{phoneText}</bdi>}
              </a>
            );
            const whatsapp = profile.whatsapp && (
              <a
                key="whatsapp"
                href={whatsappContactUrl(profile.whatsapp, locale)}
                data-analytics-event="whatsapp_clicked"
                target="_blank"
                rel="noopener noreferrer"
                data-profile-contact=""
                className={
                  primary === "whatsapp"
                    ? "profile-primary-action"
                    : "profile-icon-action"
                }
                data-whatsapp={primary === "whatsapp" ? undefined : ""}
                aria-label={labels.whatsapp}
                title={labels.whatsapp}
              >
                {whatsappIcon}
                {primary === "whatsapp" && "WhatsApp"}
              </a>
            );
            return primary === "whatsapp"
              ? [whatsapp, phone, chat]
              : primary === "phone"
                ? [phone, chat]
                : [chat];
          })()}
          <ShareProfileButton
            locale={locale}
            url={profileUrl}
            name={profile.display_name}
          />
        </ProfileActions>
        {tabs.length > 1 && (
          <ProfileTabs locale={locale} tabs={tabs} initial={tab} />
        )}
        <div className="profile-columns">
          <div className="profile-column" data-column="main">
            {description && (
              <section
                className="profile-section"
                data-slot="about"
                data-tabs="main"
                aria-labelledby="profile-about-title"
              >
                <h2 id="profile-about-title" className="profile-section-title">
                  {labels.about}
                </h2>
                <ClampedText locale={locale}>{about}</ClampedText>
              </section>
            )}
            <div data-slot="works" data-tabs="main">
              <WorkGallery
                items={profile.works}
                locale={locale}
                pageUrl={profileUrl}
                subject={subject}
              />
            </div>
            <div data-slot="products" data-tabs="main">
              <ProductGallery
                palette={palette}
                items={profile.products.slice(0, PRODUCT_PREVIEW)}
                locale={locale}
                layout="list"
                title={labels.products}
                anchors={false}
                contact={contact}
                footer={
                  profile.products.length > PRODUCT_PREVIEW ? (
                    <ProfileTabLink tab="catalog" className="profile-more-row">
                      {labels.allProducts} · {profile.products.length}
                    </ProfileTabLink>
                  ) : undefined
                }
              />
            </div>
            {posts.length > 0 && (
              <section
                className="profile-section"
                data-slot="posts"
                data-tabs="main"
                aria-labelledby="profile-posts-title"
              >
                <PostImpressions enabled={countVisit} />
                <h2 id="profile-posts-title" className="profile-section-title">
                  {feedMessages[locale].wall}
                </h2>
                <PostList
                  locale={locale}
                  posts={posts.slice(0, 3)}
                  signedIn={Boolean(feed.user)}
                  fold={false}
                  ownSlug={feed.ownSlug}
                />
                {posts.length > 3 && (
                  <p className="feed-more">
                    <ProfileTabLink tab="feed">
                      {labels.allPosts}
                    </ProfileTabLink>
                  </p>
                )}
              </section>
            )}
            {posts.length > 0 && (
              <section
                className="profile-section"
                data-slot="feed"
                data-tabs="feed"
                aria-labelledby="profile-feed-title"
              >
                <h2 id="profile-feed-title" className="sr-only">
                  {feedMessages[locale].wall}
                </h2>
                <PostList
                  locale={locale}
                  posts={posts.slice(0, 10)}
                  signedIn={Boolean(feed.user)}
                  fold={false}
                  ownSlug={feed.ownSlug}
                />
                {posts.length > 10 && (
                  <p className="feed-more">
                    <Link href={`/${locale}/p/${profile.slug}/posts`}>
                      {feedMessages[locale].allNews}
                    </Link>
                  </p>
                )}
              </section>
            )}
            {(profile.works.length > 0 || wall.length > 0) && (
              <div data-slot="works-all" data-tabs="works">
                <PhotoSection
                  locale={locale}
                  palette={palette}
                  works={profile.works}
                  collections={{ albums: photos.albums, wall }}
                  pageUrl={profileUrl}
                  subject={subject}
                />
              </div>
            )}
            {profile.products.length > 0 && (
              <div data-slot="catalog" data-tabs="catalog">
                <ProductGallery
                  palette={palette}
                  items={profile.products}
                  locale={locale}
                  layout="list"
                  title={labels.products}
                  heading={false}
                  contact={contact}
                />
              </div>
            )}
            {reviews && (
              <section
                className="profile-section"
                data-slot="reviews"
                data-tabs="main reviews"
                aria-labelledby="profile-reviews-title"
              >
                <ReviewSection
                  locale={locale}
                  slug={profile.slug}
                  initial={reviews}
                />
              </section>
            )}
          </div>
          <div className="profile-column" data-column="side">
            {hours.success && hours.data && (
              <div data-slot="hours" data-tabs="main">
                <PublicHoursCard
                  locale={locale}
                  days={hours.data}
                  today={israelClock(now).day}
                />
              </div>
            )}
            {areas.length > 0 && (
              <section
                className="profile-section"
                data-slot="areas"
                data-tabs="main"
                aria-labelledby="profile-area-title"
              >
                <h2 id="profile-area-title" className="profile-section-title">
                  {locationMessages[locale].areas}
                </h2>
                <p className="profile-areas">{areas.join(" · ")}</p>
              </section>
            )}
            {related.length > 0 && (
              <section
                className="profile-section"
                data-slot="related"
                data-tabs="main"
                aria-labelledby="profile-related-title"
              >
                <h2
                  id="profile-related-title"
                  className="profile-section-title"
                >
                  {localMessages[locale].related(category?.trim() || "")}
                </h2>
                <div className="service-more">
                  <ul>
                    {related.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href}>{link.label}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

// Area names as on the page, typed for structured data: the whole country,
// service zones, or single cities.
function servedAreas(
  profile: PublishedProfile,
  names: string[],
  locale: Locale,
): ServedArea[] {
  if (profile.service_country)
    return [{ type: "Country", name: locale === "he" ? "ישראל" : "Израиль" }];
  const zones = new Set<string>(
    regionCodes
      .filter((code) => profile.service_region_codes.includes(code))
      .map((code) => locationMessages[locale][code]),
  );
  return names.map((name) => ({
    type: zones.has(name) ? "AdministrativeArea" : "City",
    name,
  }));
}
