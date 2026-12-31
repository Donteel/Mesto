import { newsImageAlt } from "@/features/seo/image-alt";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { newsImageUrl } from "@/features/news/article";
import type { FeedNews } from "@/features/news/feed";
import { TeamAvatar } from "@/features/questions/team-avatar";
import { teamName } from "@/features/seo/structured-data";
import { feedMessages, formatPostDate } from "./messages";
import "./feed.css";

/** Site news as a post of «Команда Mesto»; the whole card opens the article. */
export function NewsCard({ locale, news }: { locale: Locale; news: FeedNews }) {
  // The site's own text: a Hebrew line may well start with "Mesto".
  const dir = locale === "he" ? "rtl" : "ltr";
  return (
    <article className="feed-card feed-linked" data-news={news.id}>
      <header className="feed-card-head">
        <span className="feed-author">
          <TeamAvatar />
          <span className="min-w-0">
            <span className="feed-author-name">{teamName[locale]}</span>
            <span className="feed-meta">
              <time dateTime={news.publishedAt}>
                {formatPostDate(news.publishedAt, locale)}
              </time>
            </span>
          </span>
        </span>
        <span className="feed-kind" data-kind="site-news">
          {feedMessages[locale].siteNews}
        </span>
      </header>
      <h2 className="feed-linked-title" dir={dir}>
        <Link href={`/${locale}/news/${news.id}`}>{news.title}</Link>
      </h2>
      {news.text && (
        <p className="feed-linked-text" dir={dir}>
          {news.text}
        </p>
      )}
      {news.image && (
        <div className="feed-photos" data-count="1">
          <span className="feed-photo">
            {/* Already WebP up to 1600 px; the route checks publication. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={newsImageUrl(news.image.id)}
              alt={news.image.alt.trim() || newsImageAlt(locale, news.title)}
              width={news.image.width}
              height={news.image.height}
              loading="lazy"
            />
          </span>
        </div>
      )}
    </article>
  );
}
