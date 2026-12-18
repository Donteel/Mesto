import { paletteForColor } from "@/features/appearance/palettes";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { profileMessages } from "./messages";
import type { Draft } from "./schema";
import { WorkGallery } from "@/features/works/gallery";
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
import { ClampedText, ShareProfileButton } from "./public-actions";
import { InviteFriendsCard } from "./invite-friends";
import { mastersInviteUrl } from "./invite";
import {
  OwnerAddWorks,
  OwnerImageButton,
  type OwnerSnapshot,
} from "./owner-controls";
import { siteOrigin } from "@/lib/site";
import { ProductGallery } from "@/features/products/gallery";
import type { ProductItem } from "@/features/products/schema";
import { ProfileCompletionCard } from "./completion-card";
import { needsProfileSetup } from "./onboarding";
import { setupMessages } from "./setup-messages";

export async function ProfileHome({
  locale,
  profile,
  works,
  products,
  category,
}: {
  locale: Locale;
  profile: Draft | null;
  works: WorkItem[];
  products: ProductItem[];
  category: string;
}) {
  const p = profileMessages[locale];
  const t =
    locale === "ru"
      ? {
          cover: "Обложка профиля",
          public: "Как видят клиенты",
          blocked: "Видимость ограничена модератором",
          visibleNow: "Виден клиентам",
          hiddenNow: "Скрыт от клиентов",
          makeVisible: "Сделать видимым",
          account: "Настройки аккаунта",
          addProduct: "Добавить услугу",
          emptyTitle: "Ваш профиль начинается здесь",
          emptyHint:
            "Расскажите об услугах, добавьте фото и контакты. После этого вы сможете сделать профиль видимым для клиентов.",
          about: "О себе",
          products: "Товары и услуги",
          openUntil: "Открыто · до {time}",
          opensAt: "Откроется в {time}",
          closedNow: "Сейчас закрыто",
        }
      : {
          cover: "תמונת הנושא של הפרופיל",
          public: "איך הלקוחות רואים",
          blocked: "נראות הפרופיל הוגבלה על ידי מנהל",
          visibleNow: "גלוי ללקוחות",
          hiddenNow: "מוסתר מלקוחות",
          makeVisible: "להפוך לגלוי",
          account: "הגדרות החשבון",
          addProduct: "הוספת שירות",
          emptyTitle: "הפרופיל שלכם מתחיל כאן",
          emptyHint:
            "ספרו על השירותים שלכם והוסיפו תמונות ופרטי קשר. לאחר מכן תוכלו להפוך את הפרופיל לגלוי ללקוחות.",
          about: "אודות",
          products: "מוצרים ושירותים",
          openUntil: "פתוח עכשיו · עד {time}",
          opensAt: "ייפתח ב־{time}",
          closedNow: "סגור עכשיו",
        };
  const edit = `/${locale}/dashboard/profile`;
  if (!profile)
    return (
      <section>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {locale === "ru" ? "Профиль специалиста" : "פרופיל מקצועי"}
        </h2>
        <div className="surface-card mt-6 overflow-hidden rounded-[1.75rem] border border-border bg-surface">
          <div aria-hidden="true" className="profile-cover h-24 sm:h-32" />
          <div className="px-6 pb-9 sm:px-9">
            <div
              aria-hidden="true"
              className="-mt-10 mb-6 grid size-20 place-items-center rounded-full border-4 border-surface bg-primary text-3xl font-semibold text-primary-foreground"
            >
              m.
            </div>
            <h2 className="text-2xl font-semibold">{t.emptyTitle}</h2>
            <p className="mt-3 max-w-xl leading-relaxed text-foreground/70">
              {t.emptyHint}
            </p>
            <Button asChild className="mt-6">
              <Link href={edit}>{p.create}</Link>
            </Button>
          </div>
        </div>
      </section>
    );
  const palette = paletteForColor(profile.themeColor).id;
  const now = new Date();
  const status = openStatus(profile.workingHours, now);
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
  const description = profile.description.trim();
  return (
    <article
      data-palette={palette}
      aria-labelledby="profile-name"
      className="public-profile profile-page profile-owner-view"
    >
      {needsProfileSetup(profile) || !profile.publishedSlug ? (
        <div className="owner-completion">
          <ProfileCompletionCard locale={locale} profile={profile} />
        </div>
      ) : null}
      <div className="profile-cover profile-hero">
        {profile.coverUrl && (
          <Image
            src={profile.coverUrl}
            alt={t.cover}
            fill
            loading="eager"
            unoptimized
            sizes="100vw"
            className="object-cover"
          />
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
            {visible && (
              <Link
                href={`/${locale}/p/${profile.publishedSlug}?preview=1`}
                prefetch={false}
                className="profile-icon-action"
                aria-label={t.public}
                title={t.public}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </Link>
            )}
            {publicUrl && (
              <ShareProfileButton
                locale={locale}
                url={publicUrl}
                name={profile.displayName}
              />
            )}
            <Link
              href={`/${locale}/dashboard/personal`}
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
        </div>
        <div className="profile-columns">
          <div className="profile-column" data-column="main">
            <section
              className="profile-section"
              data-slot="about"
              aria-labelledby="profile-about-title"
            >
              <h2 id="profile-about-title" className="profile-section-title">
                {t.about}
              </h2>
              {description ? (
                <ClampedText locale={locale}>{profile.description}</ClampedText>
              ) : (
                <Link href={`${edit}#appearance`} className="owner-empty">
                  {p.placeholderDescription}
                </Link>
              )}
            </section>
            <div data-slot="works">
              <WorkGallery
                items={works}
                palette={palette}
                locale={locale}
                layout="strip"
                leading={
                  <OwnerAddWorks
                    locale={locale}
                    owner={owner}
                    works={works.length}
                    videos={works.filter((w) => w.kind === "video").length}
                  />
                }
              />
            </div>
            <div data-slot="products">
              <ProductGallery
                items={products}
                locale={locale}
                palette={palette}
                layout="list"
                title={t.products}
                footer={
                  <Link
                    href={`${edit}#profile-products`}
                    className="owner-add-row"
                  >
                    <span aria-hidden="true">+</span>
                    {t.addProduct}
                  </Link>
                }
              />
            </div>
          </div>
          <div className="profile-column" data-column="side">
            {hours.success && hours.data && (
              <div data-slot="hours">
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
                aria-labelledby="owner-area-title"
              >
                <h2 id="owner-area-title" className="profile-section-title">
                  {locationMessages[locale].areas}
                </h2>
                <p className="profile-areas">{areas.join(" · ")}</p>
              </section>
            )}
            <InviteFriendsCard
              locale={locale}
              mastersUrl={mastersInviteUrl(siteOrigin())}
              pageUrl={publicUrl}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
