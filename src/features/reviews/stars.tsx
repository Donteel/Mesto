import type { CSSProperties } from "react";
import type { Locale } from "@/i18n/config";
import { reviewMessages } from "./messages";
import { averageText, badgeOf, type Rating } from "./rating";

const STAR =
  "M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.45 6.2 20.5l1.1-6.45-4.7-4.6 6.5-.95Z";

export function StarIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
      <path d={STAR} />
    </svg>
  );
}

/** Five stars filled up to `value` (4.6 fills the last one partly). */
export function Stars({ value }: { value: number }) {
  const row = [1, 2, 3, 4, 5].map((n) => <StarIcon key={n} />);
  return (
    <span
      aria-hidden="true"
      className="rating-stars"
      style={{ "--filled": `${(value / 5) * 100}%` } as CSSProperties}
    >
      <span>{row}</span>
      <span className="rating-stars-on">{row}</span>
    </span>
  );
}

export function RatingBadge({
  rating,
  locale,
}: {
  rating: Rating;
  locale: Locale;
}) {
  const badge = badgeOf(rating);
  if (!badge) return null;
  return (
    <span className="rating-badge" data-badge={badge}>
      {reviewMessages[locale].badges[badge]}
    </span>
  );
}

/** One line for a card: «★ 4,8 (12 отзывов)» or «Пока нет отзывов». */
export function CardRating({
  rating,
  locale,
}: {
  rating: Rating;
  locale: Locale;
}) {
  const t = reviewMessages[locale];
  if (!rating.count)
    return (
      <span className="card-rating" data-empty="">
        {t.none}
      </span>
    );
  const average = averageText(rating, locale);
  return (
    <span className="card-rating">
      <StarIcon className="rating-star" />
      <span className="sr-only">{t.outOfFive(average)}</span>
      <b aria-hidden="true">{average}</b>
      <span>({t.count(rating.count)})</span>
      <RatingBadge rating={rating} locale={locale} />
    </span>
  );
}
