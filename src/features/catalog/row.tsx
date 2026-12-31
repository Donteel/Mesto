import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { publicImagePath } from "@/features/profiles/public-data";
import { workMediaPath } from "@/features/works/schema";
import { avatarAlt, workPreviewAlt } from "@/features/seo/image-alt";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { catalogMessages } from "./messages";
import { initials, type OpenStatus } from "./presentation";
import { formatPrice, lowestPrice, type ProfileExtras } from "./price";
import { CardShareButton } from "./share-button";
import { CardRating } from "@/features/reviews/stars";
import type { Rating } from "@/features/reviews/rating";
import "@/features/reviews/reviews.css";

/**
 * One specialist as a card: round photo (green dot while open), category,
 * name, rating, the lowest price, tags for area/hours/works, a short description, a
 * strip of works with "+N", a few prices, "Share" and "Open profile". The
 * whole card opens the profile; "Open profile" is only a visual cue for the
 * same link, while "Share" sits above the link overlay.
 */
export function SpecialistRow({
  locale,
  profile,
  category,
  area,
  status,
  description,
  extras,
  rating,
  headingLevel = "h3",
}: {
  locale: Locale;
  profile: {
    slug: string;
    display_name: string;
    theme_color: string | null;
    avatar_asset_id: string | null;
  };
  category: string;
  area: string | null;
  status: OpenStatus | null;
  description: string;
  extras?: ProfileExtras;
  /** Left out while reviews are switched off. */
  rating?: Rating;
  headingLevel?: "h2" | "h3";
}) {
  const t = catalogMessages[locale];
  const Heading = headingLevel;
  const prices = extras?.products.slice(0, 2) ?? [];
  const lowest = lowestPrice([extras]);
  const works = extras?.works ?? [];
  const moreWorks = (extras?.workCount ?? 0) - works.length;
  return (
    <article
      className="specialist-row catalog-card group relative"
      data-impression={profile.slug}
    >
      <div className="specialist-row-photo-wrap">
        <div
          className="specialist-row-photo catalog-avatar"
          aria-hidden="true"
          style={{ "--tone": profile.theme_color } as CSSProperties}
        >
          {profile.avatar_asset_id ? (
            <Image
              src={withThumbWidth(
                publicImagePath(profile.avatar_asset_id),
                192,
              )}
              alt={avatarAlt(locale, profile.display_name)}
              fill
              unoptimized
              className="object-cover"
            />
          ) : (
            initials(profile.display_name)
          )}
        </div>
        {status?.state === "open" && (
          <span aria-hidden="true" className="specialist-row-dot" />
        )}
      </div>
      <div className="specialist-row-head">
        <div className="specialist-row-title">
          {category && <p className="specialist-row-category">{category}</p>}
          <Heading className="specialist-row-name">
            <Link
              href={`/${locale}/p/${profile.slug}`}
              prefetch={false}
              aria-label={`${t.open}: ${profile.display_name}`}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-[20px] focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
            >
              <bdi>{profile.display_name}</bdi>
            </Link>
          </Heading>
          {rating && <CardRating rating={rating} locale={locale} />}
        </div>
        {lowest !== null && (
          <p className="specialist-row-from">
            <span>{t.priceFrom.replace("{price}", "").trim()}</span>
            <b>
              <bdi>{formatPrice(lowest, locale)}</bdi>
            </b>
          </p>
        )}
      </div>
      <div className="specialist-row-meta">
        {area && (
          <span className="specialist-row-tag">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
              <circle cx="12" cy="9.5" r="2.5" />
            </svg>
            <span>{area}</span>
          </span>
        )}
        {status && (
          <span
            className="specialist-row-tag catalog-hours"
            data-state={status.state}
          >
            {status.state === "open"
              ? t.openUntil.replace("{time}", status.until)
              : status.state === "later"
                ? t.opensAt.replace("{time}", status.from)
                : t.closedNow}
          </span>
        )}
        {extras && extras.workCount > 0 && (
          <span className="specialist-row-tag">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="9" cy="10" r="2" />
              <path d="m21 16-5-5-9 9" />
            </svg>
            {t.works.replace("{count}", String(extras.workCount))}
          </span>
        )}
      </div>
      {description && (
        <p dir="auto" className="specialist-row-text">
          {description}
        </p>
      )}
      {works.length > 0 && (
        <div className="specialist-row-works" aria-hidden="true">
          {works.map((work, index) => (
            <span key={work.assetId}>
              <Image
                src={withThumbWidth(
                  workMediaPath(work.assetId, work.kind === "video"),
                  192,
                )}
                alt={workPreviewAlt(
                  locale,
                  work.kind,
                  index + 1,
                  profile.display_name,
                )}
                fill
                unoptimized
                loading="lazy"
                className="object-cover"
              />
            </span>
          ))}
          {moreWorks > 0 && (
            <span
              className="specialist-row-more"
              title={t.moreWorks.replace("{count}", String(moreWorks))}
            >
              <bdi dir="ltr" className="specialist-row-more-wide">
                +{moreWorks}
              </bdi>
              <bdi dir="ltr" className="specialist-row-more-narrow">
                +{moreWorks + 1}
              </bdi>
            </span>
          )}
        </div>
      )}
      <div className="specialist-row-foot">
        {prices.length > 0 ? (
          <ul className="specialist-row-prices">
            {prices.map((product) => (
              <li key={product.name}>
                <span dir="auto">{product.name}</span>
                <b>
                  <bdi>{formatPrice(product.price, locale)}</bdi>
                </b>
              </li>
            ))}
          </ul>
        ) : (
          <span />
        )}
        <div className="specialist-row-actions">
          <CardShareButton
            locale={locale}
            slug={profile.slug}
            name={profile.display_name}
          />
          <span aria-hidden="true" className="specialist-row-action">
            <span className="specialist-row-action-long">{t.openProfile}</span>
            <span className="specialist-row-action-short">{t.profile}</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </span>
        </div>
      </div>
    </article>
  );
}
