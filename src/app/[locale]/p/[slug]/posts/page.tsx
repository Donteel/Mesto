import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import {
  readPublishedProfile,
  redirectOrNotFound,
} from "@/features/profiles/public-data";
import { viewerManagesProfile } from "@/features/analytics/viewer.server";
import { feedViewer, readProfilePosts } from "@/features/feed/data";
import { feedMessages } from "@/features/feed/messages";
import { PostList } from "@/features/feed/post-list";
import { PostImpressions } from "@/features/feed/trackers";
import { decodeCursor, encodeCursor } from "@/features/feed/schema";
import "@/features/feed/feed.css";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};
const PAGE = 10;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const profile = await readPublishedProfile(slug);
  if (!profile) return redirectOrNotFound(locale, `${slug}`);
  return {
    title: `${feedMessages[locale].newsOf(profile.display_name)} · Mesto`,
    robots: { index: false, follow: true },
  };
}

export default async function ProfilePostsPage({
  params,
  searchParams,
}: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const viewer = await feedViewer(locale);
  if (!viewer.visible) notFound();
  const profile = await readPublishedProfile(slug);
  if (!profile) return redirectOrNotFound(locale, slug);
  const t = feedMessages[locale];
  const before = decodeCursor((await searchParams).before);
  const posts = await readProfilePosts(
    viewer.client,
    profile.slug,
    before,
    PAGE,
  );
  if (!posts.length && !before) notFound();
  const counted = !(await viewerManagesProfile(profile.slug));
  return (
    <main className="feed-page">
      <PostImpressions enabled={counted} />
      <p className="mb-4">
        <Link href={`/${locale}/p/${profile.slug}`} className="feed-read-more">
          ← {t.backToProfile}
        </Link>
      </p>
      <h1 dir="auto">{t.newsOf(profile.display_name)}</h1>
      <div className="mt-5">
        <PostList
          locale={locale}
          posts={posts}
          signedIn={Boolean(viewer.user)}
          fold={false}
        />
      </div>
      {posts.length === PAGE && (
        <div className="feed-more">
          <Link
            href={`/${locale}/p/${profile.slug}/posts?before=${encodeURIComponent(encodeCursor(posts[posts.length - 1]))}`}
            rel="nofollow"
          >
            {t.more}
          </Link>
        </div>
      )}
    </main>
  );
}
