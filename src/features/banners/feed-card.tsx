import type { Locale } from "@/i18n/config";
import { TeamAvatar } from "@/features/questions/team-avatar";
import { teamName } from "@/features/seo/structured-data";
import { BannerLink, CloseButton, type Handlers } from "./card";
import { BannerPicture } from "./picture";
import type { BannerView } from "./presentation";
import "@/features/feed/feed.css";
import styles from "./banners.module.css";

/** The same banner as a post of «Команда Mesto» in the feed. */
export function FeedBanner({
  locale,
  banner,
  date,
  onClose,
  onFollow,
}: { locale: Locale; banner: BannerView; date: string } & Handlers) {
  return (
    <article
      className="feed-card"
      aria-label={teamName[locale]}
      data-banner={banner.code}
      data-nosnippet=""
    >
      <header className="feed-card-head">
        <span className="feed-author">
          <TeamAvatar />
          <span className="min-w-0">
            <span className="feed-author-name">{teamName[locale]}</span>
            <span className="feed-meta">
              <time dateTime={banner.since}>{date}</time>
            </span>
          </span>
        </span>
        <CloseButton locale={locale} onClose={onClose} />
      </header>
      <p className={styles.postTitle} dir="auto">
        {banner.title}
      </p>
      {banner.body && (
        <p className={`feed-body ${styles.postBody}`} dir="auto">
          {banner.body}
        </p>
      )}
      {banner.image && (
        <div className={styles.postPicture}>
          <BannerPicture image={banner.image} />
        </div>
      )}
      {banner.link && <BannerLink link={banner.link} onFollow={onFollow} />}
    </article>
  );
}
