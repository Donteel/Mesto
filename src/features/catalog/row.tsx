import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { publicImagePath } from "@/features/profiles/public-data";
import { workMediaPath } from "@/features/works/schema";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { catalogMessages } from "./messages";
import { initials, type OpenStatus } from "./presentation";
import { formatPrice, type ProfileExtras } from "./price";

/**
 * One specialist as a wide row: photo, category, name, area and hours, a short
 * description, a few prices and a strip of works. The whole row opens the
 * profile; the "Profile" button is only a visual cue for the same link.
 */
export function SpecialistRow({
  locale,
  profile,
  category,
  area,
  status,
  description,
  extras,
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
  headingLevel?: "h2" | "h3";
}) {
  const t = catalogMessages[locale];
  const Heading = headingLevel;
  const prices = extras?.products.slice(0, 2) ?? [];
  return (
    <article className="specialist-row catalog-card group relative">
      <div
        className="specialist-row-photo catalog-avatar"
        aria-hidden="true"
        style={{ "--tone": profile.theme_color } as CSSProperties}
      >
        {profile.avatar_asset_id ? (
          <Image
            src={withThumbWidth(publicImagePath(profile.avatar_asset_id), 192)}
            alt=""
            fill
            unoptimized
            className="object-cover"
          />
        ) : (
          initials(profile.display_name)
        )}
      </div>
      <div className="specialist-row-body">
        {category && <p className="specialist-row-category">{category}</p>}
        <Heading className="specialist-row-name">
          <Link
            href={`/${locale}/p/${profile.slug}`}
            prefetch={false}
            aria-label={`${t.open}: ${profile.display_name}`}
            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
          >
            <bdi>{profile.display_name}</bdi>
          </Link>
        </Heading>
        <div className="specialist-row-meta">
          {area && (
            <span className="specialist-row-area">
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
            <span className="catalog-hours" data-state={status.state}>
              {status.state === "open"
                ? t.openUntil.replace("{time}", status.until)
                : status.state === "later"
                  ? t.opensAt.replace("{time}", status.from)
                  : t.closedNow}
            </span>
          )}
          {extras && extras.workCount > 0 && (
            <span className="specialist-row-badge">
              {t.works.replace("{count}", String(extras.workCount))}
            </span>
          )}
        </div>
        {description && (
          <p dir="auto" className="specialist-row-text">
            {description}
          </p>
        )}
        {prices.length > 0 && (
          <ul className="specialist-row-prices">
            {prices.map((product) => (
              <li key={product.name}>
                <bdi dir="auto">{product.name}</bdi>
                <b>
                  <bdi>{formatPrice(product.price, locale)}</bdi>
                </b>
              </li>
            ))}
          </ul>
        )}
        {extras && extras.works.length > 0 && (
          <div className="specialist-row-works" aria-hidden="true">
            {extras.works.map((work) => (
              <span key={work.assetId}>
                <Image
                  src={withThumbWidth(
                    workMediaPath(work.assetId, work.kind === "video"),
                    192,
                  )}
                  alt=""
                  fill
                  unoptimized
                  loading="lazy"
                  className="object-cover"
                />
              </span>
            ))}
          </div>
        )}
      </div>
      <span aria-hidden="true" className="specialist-row-action">
        {t.profile}
      </span>
    </article>
  );
}
