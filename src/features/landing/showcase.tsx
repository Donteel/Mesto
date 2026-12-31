import "server-only";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { readPublicReferences } from "@/features/references/data";
import { readProfileExtras } from "@/features/catalog/extras";
import { formatPrice, type ProfileExtras } from "@/features/catalog/price";
import { initials } from "@/features/catalog/presentation";
import { publicImagePath } from "@/features/profiles/public-data";
import { workMediaPath } from "@/features/works/schema";
import { avatarAlt, workPreviewAlt } from "@/features/seo/image-alt";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { landingMessages } from "./messages";
import { readReviewConfig } from "@/features/reviews/data";
import { ratingOf } from "@/features/reviews/rating";
import { CardRating } from "@/features/reviews/stars";
import "@/features/reviews/reviews.css";

type Showcase = {
  slug: string;
  display_name: string;
  avatar_asset_id: string | null;
  theme_color: string | null;
  category_code: string | null;
  rating_count: number;
  rating_sum: number;
  extras: ProfileExtras;
};

const CANDIDATES = 40;
const MIN_PHOTOS = 3;
const TTL_MS = 10 * 60 * 1000;
let memory: { expires: number; rows: Promise<Showcase[]> } | null = null;

// Published profiles with a photo and at least three photo works. They are
// public copies, so nothing private is read. Shared between requests for ten
// minutes so the home page does not pay for it on every visit.
function readCandidates(): Promise<Showcase[]> {
  const now = Date.now();
  if (memory && memory.expires > now) return memory.rows;
  const rows = (async () => {
    const { data, error } = await publicClient()
      .from("published_profiles")
      .select(
        "slug,display_name,avatar_asset_id,theme_color,category_code,rating_count,rating_sum",
      )
      .not("avatar_asset_id", "is", null)
      .order("slug")
      .limit(CANDIDATES);
    if (error || !data?.length) return [];
    const extras = await readProfileExtras(data.map((row) => row.slug));
    return data.flatMap((row) => {
      const entry = extras.get(row.slug);
      const photos = entry?.works.filter((work) => work.kind === "image") ?? [];
      return entry && row.avatar_asset_id && photos.length >= MIN_PHOTOS
        ? [{ ...row, extras: { ...entry, works: photos } }]
        : [];
    });
  })();
  const entry = { expires: now + TTL_MS, rows };
  memory = entry;
  rows.catch(() => {
    if (memory === entry) memory = null;
  });
  return rows;
}

/** One candidate per day, in turn. */
function ofTheDay<T>(rows: T[]) {
  return rows[Math.floor(Date.now() / 86_400_000) % rows.length];
}

/**
 * One real published page, shown as a compact card: what a client finds on
 * Mesto and what a specialist gets. The master changes once a day so every
 * page with good photos gets its turn. Renders nothing when no page fits.
 */
export async function ProfileShowcase({
  locale,
  caption,
}: {
  locale: Locale;
  caption: string;
}) {
  let candidates: Showcase[];
  let categories: Awaited<ReturnType<typeof readPublicReferences>>;
  let rated: boolean;
  try {
    [candidates, categories, { enabled: rated }] = await Promise.all([
      readCandidates(),
      readPublicReferences("categories", locale),
      readReviewConfig(),
    ]);
  } catch {
    return null;
  }
  if (!candidates.length) return null;
  const profile = ofTheDay(candidates);
  const category = categories.find((row) => row.code === profile.category_code);
  const categoryName = category
    ? locale === "he"
      ? category.name_he
      : category.name_ru
    : "";
  const price = profile.extras.products[0];
  const t = landingMessages[locale].client;
  return (
    <figure className="showcase">
      <figcaption className="showcase-caption">{caption}</figcaption>
      <Link
        href={`/${locale}/p/${profile.slug}`}
        prefetch={false}
        className="showcase-card"
        style={{ "--tone": profile.theme_color } as CSSProperties}
      >
        <span className="showcase-works" aria-hidden="true">
          {profile.extras.works.slice(0, MIN_PHOTOS).map((work, index) => (
            <span key={work.assetId}>
              <Image
                src={withThumbWidth(workMediaPath(work.assetId, false), 480)}
                alt={workPreviewAlt(
                  locale,
                  work.kind,
                  index + 1,
                  profile.display_name,
                )}
                fill
                unoptimized
                className="object-cover"
              />
            </span>
          ))}
        </span>
        <span className="showcase-identity">
          <span className="showcase-avatar catalog-avatar" aria-hidden="true">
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
          </span>
          <span className="showcase-name">
            <bdi>{profile.display_name}</bdi>
            {categoryName && <small>{categoryName}</small>}
            {rated && <CardRating rating={ratingOf(profile)} locale={locale} />}
          </span>
        </span>
        {price && (
          <span className="showcase-price">
            <bdi dir="auto">{price.name}</bdi>
            <b>
              <bdi>{formatPrice(price.price, locale)}</bdi>
            </b>
          </span>
        )}
        <span className="showcase-action" aria-hidden="true">
          {t.showcaseAction}
        </span>
      </Link>
    </figure>
  );
}
