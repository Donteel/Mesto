import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { feedEnabled, feedViewer, readFeed } from "@/features/feed/data";
import { feedMessages } from "@/features/feed/messages";
import { PostList } from "@/features/feed/post-list";
import { PostImpressions } from "@/features/feed/trackers";
import {
  decodeFeedCursor,
  foldByMaster,
  type PostKind,
} from "@/features/feed/schema";
import { NewsCard } from "@/features/feed/news-card";
import { QuestionCard } from "@/features/feed/question-card";
import { readFeedNews } from "@/features/news/data";
import { placeNews } from "@/features/news/feed";
import { readFeedQuestions } from "@/features/questions/data";
import { cardOffset, questionSlots } from "@/features/questions/selection";
import { FeedPageBanner } from "@/features/banners/view";
import "@/features/feed/feed.css";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};
const PAGE = 10;
/** The banner of the site comes after this many post cards. */
const BANNER_AFTER = 2;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = feedMessages[locale];
  // The feed changes all the time and repeats posts that have their own pages.
  return {
    title: `${t.feedTitle} · Mesto`,
    robots: { index: false, follow: true },
  };
}

function href(
  locale: Locale,
  kind: PostKind | null,
  extra: Record<string, string> = {},
) {
  const query = new URLSearchParams(extra);
  if (kind) query.set("kind", kind);
  return `/${locale}/feed${query.size ? `?${query}` : ""}`;
}

export default async function FeedPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const viewer = await feedViewer(locale);
  if (!viewer.visible) notFound();
  const t = feedMessages[locale];
  const query = await searchParams;
  // Everything, or offers only.
  const kind: PostKind | null = query.kind === "offer" ? "offer" : null;
  const after = decodeFeedCursor(query.after);
  const { posts, next } = await readFeed(viewer.client, {
    kind,
    after,
    size: PAGE,
  });
  const signedIn = Boolean(viewer.user);
  const hasMore = Boolean(next) && posts.length === PAGE;
  // Site news and "Вопросы и ответы" between posts; offers stay on their own.
  const offset = cardOffset(query.q);
  const cards = foldByMaster(posts).map(({ first }) => first);
  const slots = kind ? [] : questionSlots(cards.length, !hasMore);
  const [questions, latestNews] = await Promise.all([
    readFeedQuestions(locale, offset, slots.length),
    kind
      ? []
      : readFeedNews(locale, {
          before: after?.at,
          since: hasMore ? decodeFeedCursor(next)?.at : undefined,
        }),
  ]);
  const news = placeNews(latestNews, cards, !after);
  const inserts = [
    ...news.map(({ after: place, item }) => ({
      after: place,
      key: item.id,
      card: <NewsCard locale={locale} news={item} />,
    })),
    ...(kind || after
      ? []
      : [
          {
            after: Math.min(BANNER_AFTER, cards.length),
            key: "banner",
            card: <FeedPageBanner locale={locale} />,
          },
        ]),
    ...questions.map((question, index) => ({
      after: slots[index],
      key: question.slug,
      card: <QuestionCard locale={locale} question={question} />,
    })),
  ];
  return (
    <main className="feed-page" data-feed-page="">
      <PostImpressions />
      {viewer.admin && !feedEnabled() ? (
        <p className="feed-flag-note">{t.feedOff}</p>
      ) : null}
      <h1>{t.feedTitle}</h1>
      <nav className="feed-filters" aria-label={t.feedTitle}>
        <Link
          href={href(locale, null)}
          aria-current={kind ? undefined : "page"}
        >
          {t.all}
        </Link>
        <Link
          href={href(locale, "offer")}
          aria-current={kind === "offer" ? "page" : undefined}
        >
          {t.offers}
        </Link>
      </nav>
      <PostList
        locale={locale}
        posts={posts}
        signedIn={signedIn}
        ownSlug={viewer.ownSlug}
        inserts={inserts}
      />
      {!after && !posts.length && !news.length && !questions.length && (
        <p className="feed-empty">{t.empty}</p>
      )}
      {next && hasMore && (
        <div className="feed-more">
          <Link
            href={href(locale, kind, {
              after: next,
              ...(offset + questions.length
                ? { q: String(offset + questions.length) }
                : {}),
            })}
            rel="nofollow"
          >
            {t.more}
          </Link>
        </div>
      )}
    </main>
  );
}
