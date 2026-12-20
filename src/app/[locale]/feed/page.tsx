import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { feedEnabled, feedViewer, readFeedPage } from "@/features/feed/data";
import { feedMessages } from "@/features/feed/messages";
import { PostList } from "@/features/feed/post-list";
import { PostImpressions } from "@/features/feed/trackers";
import {
  decodeCursor,
  encodeCursor,
  type FeedPost,
  type PostKind,
} from "@/features/feed/schema";
import { readVisitorCity } from "@/features/locations/public-data";
import "@/features/feed/feed.css";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};
const PAGE = 10;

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
  const before = decodeCursor(query.before);
  const otherPart = query.part === "other";
  const visitor = await readVisitorCity(locale);
  const cityName = (() => {
    const city = visitor.cities.find((item) => item.code === visitor.code);
    return city ? (locale === "he" ? city.name_he : city.name_ru) : "";
  })();
  const read = (local: boolean, cursor: typeof before) =>
    readFeedPage(viewer.client, {
      place: visitor.code,
      kind,
      local,
      before: cursor,
      size: PAGE,
    });
  let local: FeedPost[] = [];
  let others: FeedPost[] = [];
  if (otherPart) others = await read(false, before);
  else {
    local = await read(true, before);
    if (local.length < PAGE) others = await read(false, null);
  }
  const next: Record<string, string> | null =
    !otherPart && local.length === PAGE
      ? { before: encodeCursor(local[local.length - 1]) }
      : others.length === PAGE
        ? { part: "other", before: encodeCursor(others[others.length - 1]) }
        : null;
  const signedIn = Boolean(viewer.user);
  return (
    <main className="feed-page" data-feed-page="">
      <PostImpressions />
      {viewer.admin && !feedEnabled() ? (
        <p className="feed-flag-note">{t.feedOff}</p>
      ) : null}
      <h1>{t.feedTitle}</h1>
      <p className="feed-lead">{t.feedLead(cityName)}</p>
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
      {!otherPart &&
        (local.length > 0 ? (
          <PostList
            locale={locale}
            posts={local}
            signedIn={signedIn}
            ownSlug={viewer.ownSlug}
          />
        ) : (
          !before && (
            <p className="feed-empty">
              {others.length ? t.emptyLocal : t.empty}
            </p>
          )
        ))}
      {others.length > 0 && (
        <>
          {!otherPart && <p className="feed-separator">{t.otherCities}</p>}
          <PostList
            locale={locale}
            posts={others}
            signedIn={signedIn}
            ownSlug={viewer.ownSlug}
          />
        </>
      )}
      {next && (
        <div className="feed-more">
          <Link href={href(locale, kind, next)} rel="nofollow">
            {t.more}
          </Link>
        </div>
      )}
    </main>
  );
}
