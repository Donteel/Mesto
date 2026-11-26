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
import { ClampedText } from "./public-actions";
import { siteOrigin } from "@/lib/site";
import { ProfileShare } from "./share";
import { profileShareUrl } from "./sharing";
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
          addCover: "Добавить обложку",
          changeCover: "Изменить обложку",
          changePhoto: "Изменить фото",
          addPhoto: "Добавить фото",
          appearance: "Цвет оформления",
          public: "Как видят клиенты",
          visibility: "Настроить видимость",
          blocked: "Видимость ограничена модератором",
          addWorks: "Добавить работы",
          works: "Мои работы",
          emptyWorks:
            "Покажите примеры своей работы — добавьте фото или короткое видео.",
          emptyTitle: "Ваш профиль начинается здесь",
          emptyHint:
            "Расскажите об услугах, добавьте фото и контакты. После этого вы сможете сделать профиль видимым для клиентов.",
          contacts: "Контакты",
          about: "О себе",
          products: "Товары и услуги",
          openUntil: "Открыто · до {time}",
          opensAt: "Откроется в {time}",
          closedNow: "Сейчас закрыто",
        }
      : {
          cover: "תמונת הנושא של הפרופיל",
          addCover: "הוספת תמונת נושא",
          changeCover: "שינוי תמונת הנושא",
          changePhoto: "שינוי התמונה",
          addPhoto: "הוספת תמונה",
          appearance: "צבע הפרופיל",
          public: "איך הלקוחות רואים",
          visibility: "הגדרות נראות",
          blocked: "נראות הפרופיל הוגבלה על ידי מנהל",
          addWorks: "הוספת עבודות",
          works: "העבודות שלי",
          emptyWorks: "הציגו דוגמאות לעבודות שלכם — הוסיפו תמונה או סרטון קצר.",
          emptyTitle: "הפרופיל שלכם מתחיל כאן",
          emptyHint:
            "ספרו על השירותים שלכם והוסיפו תמונות ופרטי קשר. לאחר מכן תוכלו להפוך את הפרופיל לגלוי ללקוחות.",
          contacts: "פרטי קשר",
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
  const state = profile.moderationBlocked
    ? t.blocked
    : profile.publishedSlug
      ? p.publishedStatus
      : p.draftStatus;
  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {p.title}
        </h1>
        <Button asChild>
          <Link href={edit}>
            {needsProfileSetup(profile)
              ? setupMessages[locale].continue
              : p.edit}
          </Link>
        </Button>
      </div>
      <ProfileCompletionCard locale={locale} profile={profile} />
      <ProfileShare
        locale={locale}
        name={profile.displayName}
        url={profileShareUrl(
          siteOrigin(),
          profile.publishedSlug,
          profile.moderationBlocked,
        )}
      />
      <article
        data-palette={palette}
        aria-label={profile.displayName || p.placeholderName}
        className="profile-panel profile-owner surface-card overflow-hidden rounded-[1.75rem] border border-border bg-surface"
      >
        <div className="profile-cover profile-hero">
          {profile.coverUrl && (
            <Image
              src={profile.coverUrl}
              alt={t.cover}
              fill
              loading="eager"
              unoptimized
              sizes="(min-width: 1024px) 900px, 100vw"
              className="object-cover"
            />
          )}
          <div className="profile-owner-tools">
            <Link href={`${edit}#themeColor`}>{t.appearance}</Link>
            <Link href={`${edit}#cover-file`}>
              {profile.coverUrl ? t.changeCover : t.addCover}
            </Link>
          </div>
        </div>
        <div className="profile-owner-body">
          <header className="profile-identity">
            <Link
              href={`${edit}#avatar-file`}
              aria-label={profile.avatarUrl ? t.changePhoto : t.addPhoto}
              className="profile-avatar profile-avatar-edit"
            >
              <span className="profile-avatar-image">
                {profile.avatarUrl ? (
                  <Image
                    src={profile.avatarUrl}
                    alt={p.avatar}
                    fill
                    loading="eager"
                    unoptimized
                    sizes="144px"
                    className="object-cover"
                  />
                ) : (
                  <span aria-hidden="true">
                    {initials(profile.displayName || "M")}
                  </span>
                )}
              </span>
              <span aria-hidden="true" className="profile-avatar-badge">
                <svg viewBox="0 0 24 24">
                  <path d="M4 6h4l2-3h4l2 3h4v14H4Z" />
                  <circle cx="12" cy="12" r="4" />
                </svg>
              </span>
            </Link>
            <div className="profile-identity-text">
              <h2 dir="auto" className="profile-owner-name">
                {profile.displayName || p.placeholderName}
              </h2>
              {category && <p className="profile-category">{category}</p>}
              {(status || areaShort || profile.phone || profile.whatsapp) && (
                <ul className="profile-chips" aria-label={t.contacts}>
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
                  {profile.phone && (
                    <li className="profile-chip">
                      <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
                      </svg>
                      <span className="sr-only">{p.phone}: </span>
                      <bdi dir="ltr">{profile.phone}</bdi>
                    </li>
                  )}
                  {profile.whatsapp && (
                    <li className="profile-chip">
                      <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4Z" />
                      </svg>
                      <span className="sr-only">WhatsApp: </span>
                      <bdi dir="ltr">{profile.whatsapp}</bdi>
                    </li>
                  )}
                </ul>
              )}
            </div>
          </header>
          <div className="profile-owner-bar">
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${profile.moderationBlocked ? "bg-danger/10 text-danger" : profile.publishedSlug ? "bg-primary/10 text-primary" : "bg-surface text-foreground/70"}`}
            >
              {state}
            </span>
            <Link
              href={`${edit}#profile-visibility`}
              className="text-xs underline underline-offset-4"
            >
              {t.visibility}
            </Link>
            {profile.publishedSlug && (
              <Button asChild variant="outline" className="ms-auto">
                <Link
                  href={`/${locale}/p/${profile.publishedSlug}?preview=1`}
                  target="_blank"
                  rel="noopener noreferrer"
                  prefetch={false}
                >
                  {t.public}
                </Link>
              </Button>
            )}
          </div>
          <div className="profile-columns">
            <div className="profile-column">
              {works.length > 0 && (
                <WorkGallery
                  items={works}
                  palette={palette}
                  locale={locale}
                  layout="strip"
                  action={
                    <Link
                      href={`${edit}#catalog`}
                      className="text-sm font-medium text-primary underline underline-offset-4"
                    >
                      {t.addWorks}
                    </Link>
                  }
                />
              )}
              <ProductGallery
                items={products}
                locale={locale}
                palette={palette}
                layout="list"
                title={t.products}
              />
              {products.length > 0 && (
                <Button
                  asChild
                  variant="outline"
                  className="mt-4 justify-self-start"
                >
                  <Link href={`${edit}#catalog`}>
                    {locale === "ru"
                      ? "Изменить каталог товаров"
                      : "עריכת קטלוג המוצרים"}
                  </Link>
                </Button>
              )}
            </div>
            <div className="profile-column">
              <section
                className="profile-section"
                aria-labelledby="owner-about-title"
              >
                <h3 id="owner-about-title" className="profile-section-title">
                  {t.about}
                </h3>
                <ClampedText locale={locale}>
                  {profile.description || p.placeholderDescription}
                </ClampedText>
              </section>
              {hours.success && hours.data && (
                <PublicHoursCard
                  locale={locale}
                  days={hours.data}
                  today={israelClock(now).day}
                />
              )}
              {areas.length > 0 && (
                <section
                  className="profile-section"
                  aria-labelledby="owner-area-title"
                >
                  <h3 id="owner-area-title" className="profile-section-title">
                    {locationMessages[locale].areas}
                  </h3>
                  <p className="profile-areas">{areas.join(" · ")}</p>
                </section>
              )}
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
