import { paletteForColor } from "@/features/appearance/palettes";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { CoverPattern } from "./cover-pattern";
import { profileMessages } from "./messages";
import { descriptionFor } from "./description-language";
import type { Draft } from "./schema";
import { WorkGallery } from "@/features/works/gallery";
import { AddPhotos } from "@/features/photos/add-photos";
import { PhotoSection } from "@/features/photos/section";
import type { PhotoCollections } from "@/features/photos/schema";
import type { WorkItem } from "@/features/works/schema";
import { serviceAreaNames } from "@/features/locations/summary";
import { locationMessages } from "@/features/locations/messages";
import { PublicHoursCard } from "@/features/hours/public-card";
import { workingHoursSchema } from "@/features/hours/schema";
import {
  initials,
  israelClock,
  openStatus,
} from "@/features/catalog/presentation";
import { ClampedText } from "./public-actions";
import { ShareMenu } from "./share-menu";
import { OwnerImageButton, type OwnerSnapshot } from "./owner-controls";
import { OwnerAddProduct } from "./owner-add-product";
import { siteOrigin } from "@/lib/site";
import { ProductGallery } from "@/features/products/gallery";
import type { ProductItem } from "@/features/products/schema";
import { ProfileCompletionCard } from "./completion-card";
import { needsProfileSetup } from "./onboarding";
import { setupMessages } from "./setup-messages";
import { feedViewer, readOwnPosts } from "@/features/feed/data";
import { feedMessages } from "@/features/feed/messages";
import { OwnPostCard } from "@/features/feed/post-card";
import { WallComposer } from "@/features/feed/composer";
import { readCategoryQuestions } from "@/features/questions/data";
import { questionMessages } from "@/features/questions/messages";
import "@/features/feed/feed.css";
import { readReviewPage } from "@/features/reviews/data";
import { HeaderRating } from "@/features/reviews/header-rating";
import { ReviewSection } from "@/features/reviews/section";
import "@/features/reviews/reviews.css";
import { ProfileTabLink, ProfileTabs } from "./profile-tabs";
import type { ProfileTab } from "./profile-tab-ids";

export async function ProfileHome({
  locale,
  profile,
  works,
  photos,
  products,
  category,
}: {
  locale: Locale;
  profile: Draft;
  works: WorkItem[];
  photos: PhotoCollections;
  products: ProductItem[];
  category: string;
}) {
  const p = profileMessages[locale];
  const t =
    locale === "ru"
      ? {
          cover: "Обложка профиля",
          blocked: "Видимость ограничена модератором",
          visibleNow: "Виден клиентам",
          hiddenNow: "Скрыт от клиентов",
          makeVisible: "Сделать видимым",
          account: "Настройки аккаунта",
          about: "О себе",
          products: "Товары и услуги",
          allProducts: "Все услуги",
          allPosts: "Все записи",
          openUntil: "Открыто · до {time}",
          opensAt: "Откроется в {time}",
          closedNow: "Сейчас закрыто",
        }
      : {
          cover: "תמונת הנושא של הפרופיל",
          blocked: "נראות הפרופיל הוגבלה על ידי מנהל",
          visibleNow: "גלוי ללקוחות",
          hiddenNow: "מוסתר מלקוחות",
          makeVisible: "להפוך לגלוי",
          account: "הגדרות החשבון",
          about: "אודות",
          products: "מוצרים ושירותים",
          allProducts: "כל השירותים",
          allPosts: "כל הפוסטים",
          openUntil: "פתוח עכשיו · עד {time}",
          opensAt: "ייפתח ב־{time}",
          closedNow: "סגור עכשיו",
        };
  const edit = `/${locale}/dashboard/profile`;
  const palette = paletteForColor(profile.themeColor).id;
  const now = new Date();
  const status = openStatus(profile.workingHours, now, profile.byAppointment);
  const hours = workingHoursSchema.safeParse(profile.workingHours);
  const areas = await serviceAreaNames({
    locale,
    country: profile.serviceCountry,
    cities: profile.serviceCities,
    regions: profile.serviceRegions,
  });
  const areaShort =
    areas.length > 2
      ? `${areas.slice(0, 2).join(", ")} +${areas.length - 2}`
      : areas.join(", ");
  const visible = Boolean(profile.publishedSlug) && !profile.moderationBlocked;
  const owner: OwnerSnapshot = {
    published: visible,
    revision: profile.revision,
    slug: profile.slug,
    displayName: profile.displayName,
    description: profile.description,
    themeColor: profile.themeColor,
    categoryCode: profile.categoryCode,
  };
  const publicUrl = visible
    ? `${siteOrigin()}/p/${profile.publishedSlug}`
    : null;
  const description = descriptionFor(
    locale,
    profile.description,
    profile.descriptionExtra,
  ).trim();
  // The feed block shows once the feed is open (or to administrators); a
  // hidden page keeps its old posts listed but cannot write new ones.
  const feed = await feedViewer(locale);
  const ownPosts = feed.visible
    ? await readOwnPosts(feed.client).catch(() => [])
    : [];
  // Visitors' fresh questions this master can answer.
  const questions = visible
    ? await readCategoryQuestions(feed.client, locale).catch(() => [])
    : [];
  const reviews =
    visible && profile.publishedSlug
      ? await readReviewPage(feed.client, profile.publishedSlug)
      : null;
  const q = questionMessages[locale];
  const f = feedMessages[locale];
  // The owner always sees every tab, so empty ones still offer "add".
  const showFeed = feed.visible && (visible || ownPosts.length > 0);
  const tabs: ProfileTab[] = [
    "main",
    ...(showFeed ? (["feed"] as const) : []),
    "works",
    "catalog",
    ...(reviews ? (["reviews"] as const) : []),
  ];
  const PRODUCT_PREVIEW = 3;
  const POST_PREVIEW = 3;
  const addProduct = (
    <OwnerAddProduct
      locale={locale}
      owner={owner}
      palette={palette}
      products={products.length}
    />
  );
  const photoOwner = {
    ...owner,
    works: works.length,
    videos: works.filter((w) => w.kind === "video").length,
    albums: photos.albums,
  };
  const addWorks = (
    <AddPhotos locale={locale} owner={photoOwner} palette={palette} />
  );
  const postCard = (post: (typeof ownPosts)[number]) => (
    <OwnPostCard
      key={post.id}
      locale={locale}
      post={post}
      slug={profile.publishedSlug}
      ownerQuery=""
      author={{
        name: profile.displayName,
        avatarUrl: profile.avatarUrl,
      }}
    />
  );
  const composer = visible && (
    <WallComposer
      locale={locale}
      name={profile.displayName}
      avatarUrl={profile.avatarUrl}
    />
  );
  return (
    <article
      data-palette={palette}
      aria-labelledby="profile-name"
      className="public-profile profile-page profile-owner-view"
      data-tab="main"
    >
      {needsProfileSetup(profile) || !profile.publishedSlug ? (
        <div className="owner-completion">
          <ProfileCompletionCard locale={locale} profile={profile} />
        </div>
      ) : null}
      <div className="profile-cover profile-hero">
        {profile.coverUrl ? (
          <Image
            src={profile.coverUrl}
            alt={t.cover}
            fill
            loading="eager"
            unoptimized
            sizes="100vw"
            className="object-cover"
          />
        ) : (
          <CoverPattern category={profile.categoryCode} />
        )}
        <OwnerImageButton
          kind="cover"
          locale={locale}
          owner={owner}
          hasImage={Boolean(profile.coverUrl)}
        />
      </div>
      <div className="profile-inner">
        <header className="profile-identity">
          <div className="owner-avatar">
            <div className="profile-avatar">
              {profile.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt={p.avatar}
                  fill
                  loading="eager"
                  unoptimized
                  sizes="140px"
                  className="object-cover"
                />
              ) : (
                <span aria-hidden="true">
                  {initials(profile.displayName || "M")}
                </span>
              )}
            </div>
            <OwnerImageButton
              kind="avatar"
              locale={locale}
              owner={owner}
              hasImage={Boolean(profile.avatarUrl)}
            />
          </div>
          <div className="profile-identity-text">
            <h1 id="profile-name" dir="auto">
              {profile.displayName || p.placeholderName}
            </h1>
            {category && <p className="profile-category">{category}</p>}
            {reviews && <HeaderRating locale={locale} page={reviews} />}
            {(status || areaShort) && (
              <ul className="profile-chips">
                {status && (
                  <li className="profile-chip" data-state={status.state}>
                    <span className="profile-dot" aria-hidden="true" />
                    {status.state === "open"
                      ? t.openUntil.replace("{time}", status.until)
                      : status.state === "later"
                        ? t.opensAt.replace("{time}", status.from)
                        : t.closedNow}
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
            <p className="owner-status">
              <span
                data-state={
                  profile.moderationBlocked
                    ? "blocked"
                    : visible
                      ? "visible"
                      : "hidden"
                }
              >
                {profile.moderationBlocked
                  ? t.blocked
                  : visible
                    ? t.visibleNow
                    : t.hiddenNow}
              </span>
              {!visible && !profile.moderationBlocked && (
                <Link href={`${edit}#profile-visibility`}>{t.makeVisible}</Link>
              )}
            </p>
          </div>
        </header>
        <div className="profile-actions-anchor">
          <div className="profile-actions">
            <Link href={edit} className="profile-primary-action">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M4 20h4L19 9l-4-4L4 16Z" />
                <path d="m13 7 4 4" />
              </svg>
              {needsProfileSetup(profile)
                ? setupMessages[locale].continue
                : p.edit}
            </Link>
            <Link
              href={`/${locale}/settings?next=${encodeURIComponent(`/${locale}/dashboard`)}#account`}
              className="profile-icon-action"
              aria-label={t.account}
              title={t.account}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
              </svg>
            </Link>
          </div>
          {publicUrl && <ShareMenu locale={locale} pageUrl={publicUrl} />}
        </div>
        <ProfileTabs locale={locale} tabs={tabs} initial="main" />
        <div className="profile-columns">
          <div className="profile-column" data-column="main">
            {questions.length > 0 && (
              <section
                className="profile-section"
                data-slot="questions"
                data-tabs="main"
                aria-labelledby="owner-questions-title"
              >
                <h2
                  id="owner-questions-title"
                  className="profile-section-title"
                >
                  {q.newForMaster}
                </h2>
                <ul className="owner-questions">
                  {questions.map((question) => (
                    <li key={question.slug}>
                      <Link
                        href={`/${locale}/questions/${question.slug}#your-answer`}
                      >
                        <span dir="auto">{question.title}</span>
                        <small>
                          {question.answer_count
                            ? q.answers(question.answer_count)
                            : q.noAnswers}
                        </small>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section
              className="profile-section"
              data-slot="about"
              data-tabs="main"
              aria-labelledby="profile-about-title"
            >
              <h2 id="profile-about-title" className="profile-section-title">
                {t.about}
              </h2>
              {description ? (
                <ClampedText locale={locale}>{description}</ClampedText>
              ) : (
                <Link href={`${edit}#appearance`} className="owner-empty">
                  {p.placeholderDescription}
                </Link>
              )}
            </section>
            <div data-slot="works" data-tabs="main">
              <WorkGallery
                items={works}
                locale={locale}
                leading={addWorks}
                owner={photoOwner}
                pageUrl={publicUrl}
              />
            </div>
            <div data-slot="products" data-tabs="main">
              <ProductGallery
                items={products.slice(0, PRODUCT_PREVIEW)}
                locale={locale}
                palette={palette}
                layout="list"
                title={t.products}
                anchors={false}
                footer={
                  products.length > PRODUCT_PREVIEW ? (
                    <ProfileTabLink tab="catalog" className="profile-more-row">
                      {t.allProducts} · {products.length}
                    </ProfileTabLink>
                  ) : (
                    addProduct
                  )
                }
              />
            </div>
            {showFeed && (
              <section
                className="profile-section"
                data-slot="posts"
                data-tabs="main"
                aria-labelledby="owner-posts-title"
              >
                <h2 id="owner-posts-title" className="profile-section-title">
                  {f.wall}
                </h2>
                <div className="feed-list">
                  {composer}
                  {ownPosts.slice(0, POST_PREVIEW).map(postCard)}
                </div>
                {ownPosts.length > POST_PREVIEW && (
                  <p className="feed-more">
                    <ProfileTabLink tab="feed">{t.allPosts}</ProfileTabLink>
                  </p>
                )}
              </section>
            )}
            {showFeed && (
              <section
                className="profile-section"
                data-slot="feed"
                data-tabs="feed"
                aria-labelledby="owner-feed-title"
              >
                <h2 id="owner-feed-title" className="sr-only">
                  {f.wall}
                </h2>
                <div className="feed-list">
                  {composer}
                  {ownPosts.map(postCard)}
                </div>
              </section>
            )}
            <div data-slot="works-all" data-tabs="works">
              <PhotoSection
                locale={locale}
                palette={palette}
                works={works}
                collections={{
                  albums: photos.albums,
                  wall: feed.visible ? photos.wall : [],
                }}
                owner={photoOwner}
                pageUrl={publicUrl}
              />
            </div>
            <div data-slot="catalog" data-tabs="catalog">
              <ProductGallery
                items={products}
                locale={locale}
                palette={palette}
                layout="list"
                title={t.products}
                heading={false}
                footer={addProduct}
              />
            </div>
            {reviews && profile.publishedSlug && (
              <section
                className="profile-section"
                data-slot="reviews"
                data-tabs="main reviews"
                aria-labelledby="profile-reviews-title"
              >
                <ReviewSection
                  locale={locale}
                  slug={profile.publishedSlug}
                  initial={reviews}
                  askUrl={`${publicUrl}?tab=reviews`}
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
                aria-labelledby="owner-area-title"
              >
                <h2 id="owner-area-title" className="profile-section-title">
                  {locationMessages[locale].areas}
                </h2>
                <p className="profile-areas">{areas.join(" · ")}</p>
              </section>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
