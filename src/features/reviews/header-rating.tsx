import type { Locale } from "@/i18n/config";
import { ProfileTabLink } from "@/features/profiles/profile-tabs";
import { reviewMessages } from "./messages";
import { averageOf, averageText, ratingFromStars } from "./rating";
import type { ReviewPage } from "./schema";
import { RatingBadge, Stars } from "./stars";

/** Rating under the master's name; a tap opens the reviews. */
export function HeaderRating({
  locale,
  page,
}: {
  locale: Locale;
  page: ReviewPage;
}) {
  const t = reviewMessages[locale];
  const rating = ratingFromStars(page.stars);
  const average = averageText(rating, locale);
  return (
    <div className="profile-rating">
      <ProfileTabLink tab="reviews" className="profile-rating-link" reveal>
        {rating.count > 0 ? (
          <>
            <Stars value={averageOf(rating) ?? 0} />
            <span className="sr-only">{t.outOfFive(average)}</span>
            <b aria-hidden="true">{average}</b>
            <span>({t.count(rating.count)})</span>
          </>
        ) : (
          t.none
        )}
      </ProfileTabLink>
      <RatingBadge rating={rating} locale={locale} />
    </div>
  );
}
