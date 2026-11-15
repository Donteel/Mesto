import { paletteForColor } from "@/features/appearance/palettes";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { profileMessages } from "./messages";
import type { Draft } from "./schema";
import { WorkGallery } from "@/features/works/gallery";
import type { WorkItem } from "@/features/works/schema";
import { ServiceAreaSummary } from "@/features/locations/summary";
import { WorkingHoursBlock } from "@/features/hours/view";
import { siteOrigin } from "@/lib/site";
import { ProfileShare } from "./share";
import { profileShareUrl } from "./sharing";
import { ProductGallery } from "@/features/products/gallery";
import type { ProductItem } from "@/features/products/schema";

export function ProfileHome({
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
          pending:
            "Вы видите последние сохранённые изменения. Чтобы показать их клиентам, обновите профиль в редакторе.",
          addWorks: "Добавить работы",
          works: "Мои работы",
          emptyWorks:
            "Покажите примеры своей работы — добавьте фото или короткое видео.",
          emptyTitle: "Ваш профиль начинается здесь",
          emptyHint:
            "Расскажите об услугах, добавьте фото и контакты. После этого вы сможете сделать профиль видимым для клиентов.",
          contacts: "Контакты",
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
          pending:
            "אתם רואים את השינויים האחרונים שנשמרו. כדי להציג אותם ללקוחות עדכנו את הפרופיל בעורך.",
          addWorks: "הוספת עבודות",
          works: "העבודות שלי",
          emptyWorks: "הציגו דוגמאות לעבודות שלכם — הוסיפו תמונה או סרטון קצר.",
          emptyTitle: "הפרופיל שלכם מתחיל כאן",
          emptyHint:
            "ספרו על השירותים שלכם והוסיפו תמונות ופרטי קשר. לאחר מכן תוכלו להפוך את הפרופיל לגלוי ללקוחות.",
          contacts: "פרטי קשר",
        };
  const edit = `/${locale}/dashboard/profile`;
  if (!profile)
    return (
      <section>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {p.title}
        </h1>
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
  const pending = Boolean(
    profile.publishedSlug && profile.publishedRevision !== profile.revision,
  );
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
          <Link href={edit}>{p.edit}</Link>
        </Button>
      </div>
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
        data-palette={paletteForColor(profile.themeColor).id}
        className="profile-skin profile-panel surface-card overflow-hidden rounded-[1.75rem] border border-border bg-surface"
      >
        <div className="profile-cover relative h-52 sm:h-64">
          {profile.coverUrl ? (
            <Image
              src={profile.coverUrl}
              alt={t.cover}
              fill
              loading="eager"
              unoptimized
              className="object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-white/15 via-transparent to-black/10"
            />
          )}
          <div className="absolute end-4 top-4 flex flex-wrap justify-end gap-2 sm:end-5 sm:top-5">
            <Link
              href={`${edit}#themeColor`}
              className="rounded-full border border-surface/50 bg-surface/95 px-3 py-2 text-xs font-medium text-primary shadow-sm hover:bg-surface"
            >
              {t.appearance}
            </Link>
            <Link
              href={`${edit}#cover-file`}
              className="rounded-full border border-surface/50 bg-surface/95 px-3 py-2 text-xs font-medium text-primary shadow-sm hover:bg-surface"
            >
              {profile.coverUrl ? t.changeCover : t.addCover}
            </Link>
          </div>
        </div>
        <div className="px-5 pb-7 sm:px-8 sm:pb-9">
          <Link
            href={`${edit}#avatar-file`}
            aria-label={profile.avatarUrl ? t.changePhoto : t.addPhoto}
            className="relative -mt-14 mb-5 flex size-28 items-center justify-center rounded-full border-4 border-surface bg-background text-4xl font-semibold text-primary shadow-sm focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="absolute inset-0 grid place-items-center overflow-hidden rounded-full">
              {profile.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt={p.avatar}
                  fill
                  loading="eager"
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <span aria-hidden="true">
                  {[...profile.displayName.trim()][0] ?? "M"}
                </span>
              )}
            </span>
            <span
              aria-hidden="true"
              className="absolute -end-1 bottom-0 grid size-8 place-items-center rounded-full border-2 border-surface bg-primary text-primary-foreground shadow-sm"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                className="size-4"
              >
                <path d="M4 6h4l2-3h4l2 3h4v14H4Z" />
                <circle cx="12" cy="12" r="4" />
              </svg>
            </span>
          </Link>
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0">
              <h2
                dir="auto"
                className="break-words text-3xl font-semibold tracking-tight sm:text-4xl"
              >
                {profile.displayName || p.placeholderName}
              </h2>
              {category && (
                <p className="mt-3 text-sm text-foreground/70">{category}</p>
              )}
            </div>
            {profile.publishedSlug && (
              <Button asChild variant="outline">
                <Link
                  href={`/${locale}/p/${profile.publishedSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  prefetch={false}
                >
                  {t.public}
                </Link>
              </Button>
            )}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background/65 p-4">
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
            {pending && (
              <p className="w-full text-sm leading-relaxed text-foreground/70">
                {t.pending}
              </p>
            )}
          </div>
          <div className="mt-8">
            <h3 className="text-sm font-semibold text-foreground/70">
              {p.description}
            </h3>
            <p
              dir="auto"
              className="mt-3 whitespace-pre-wrap break-words text-base leading-relaxed text-foreground/85"
            >
              {profile.description || p.placeholderDescription}
            </p>
            <WorkingHoursBlock locale={locale} value={profile.workingHours} />
            <ServiceAreaSummary
              locale={locale}
              country={profile.serviceCountry}
              cities={profile.serviceCities}
              regions={profile.serviceRegions}
            />
          </div>
          {(profile.phone || profile.whatsapp) && (
            <div className="mt-7">
              <h3 className="text-sm font-semibold text-foreground/70">
                {t.contacts}
              </h3>
              <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-3 text-sm">
                {profile.phone && (
                  <div>
                    <dt className="text-xs text-foreground/70">{p.phone}</dt>
                    <dd dir="ltr" className="mt-1 font-medium">
                      {profile.phone}
                    </dd>
                  </div>
                )}
                {profile.whatsapp && (
                  <div>
                    <dt className="text-xs text-foreground/70">WhatsApp</dt>
                    <dd dir="ltr" className="mt-1 font-medium">
                      {profile.whatsapp}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
          <ProductGallery items={products} locale={locale} />
          <Button asChild variant="outline" className="mt-6">
            <Link href={`${edit}#profile-products`}>
              {locale === "ru"
                ? products.length
                  ? "Изменить каталог товаров"
                  : "Добавить товары (необязательно)"
                : products.length
                  ? "עריכת קטלוג המוצרים"
                  : "הוספת מוצרים (לא חובה)"}
            </Link>
          </Button>
          {works.length ? (
            <WorkGallery
              items={works}
              palette={paletteForColor(profile.themeColor).id}
              locale={locale}
              action={
                <Link
                  href={`${edit}#profile-works`}
                  className="text-sm font-medium text-primary underline underline-offset-4"
                >
                  {t.addWorks}
                </Link>
              }
            />
          ) : (
            <section className="mt-9 border-t border-border pt-7">
              <h2 className="text-2xl font-semibold">{t.works}</h2>
              <div className="mt-5 rounded-2xl border border-dashed border-border bg-background/40 p-6 text-center">
                <p className="text-sm leading-relaxed text-foreground/70">
                  {t.emptyWorks}
                </p>
                <Button asChild variant="outline" className="mt-4">
                  <Link href={`${edit}#profile-works`}>{t.addWorks}</Link>
                </Button>
              </div>
            </section>
          )}
        </div>
      </article>
    </section>
  );
}
