import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { clip } from "@/features/seo/profile-text";
import { publicClient } from "@/lib/supabase/public";
import { JsonLd } from "@/components/seo/json-ld";
import { currentProfileSlug } from "@/features/profiles/public-data";
import { viewerManagesProfile } from "@/features/analytics/viewer.server";
import { feedViewer, readPost } from "@/features/feed/data";
import { feedMessages } from "@/features/feed/messages";
import { PostCard } from "@/features/feed/post-card";
import { PostOpened } from "@/features/feed/trackers";
import {
  indexablePost,
  postMediaPath,
  type FeedPost,
} from "@/features/feed/schema";
import "@/features/feed/feed.css";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ locale: string; slug: string; code: string }>;
};

function summary(post: FeedPost, locale: Locale) {
  const text = post.body.replace(/\s+/g, " ").trim();
  if (text) return text.length > 160 ? `${text.slice(0, 157)}…` : text;
  return `${feedMessages[locale].kinds[post.kind]} · ${post.displayName}`;
}

const heading = (post: FeedPost, locale: Locale) =>
  `${post.displayName}: ${clip(post.body, 60) || feedMessages[locale].kinds[post.kind]}`;

async function load(locale: Locale, slug: string, code: string) {
  const post = await readPost(publicClient(), slug, code);
  if (post) return post;
  const current = await currentProfileSlug(slug);
  if (current) permanentRedirect(`/${locale}/p/${current}/posts/${code}`);
  notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, code } = await params;
  if (!isLocale(locale)) notFound();
  const viewer = await feedViewer(locale);
  if (!viewer.visible) notFound();
  const post = await load(locale, slug, code);
  const origin = siteOrigin();
  // The start of the text tells the posts of one master apart.
  const title = `${heading(post, locale)} · Mesto`;
  const description = summary(post, locale);
  const image = post.media[0]
    ? `${origin}${postMediaPath(post.media[0].id, 960)}`
    : `${origin}/og/home-${post.lang}.jpg`;
  return {
    title,
    description,
    // A post exists in one language: both language addresses point there.
    alternates: {
      canonical: `${origin}/${post.lang}/p/${post.profileSlug}/posts/${post.code}`,
    },
    robots: { index: indexablePost(post), follow: true },
    openGraph: {
      type: "article",
      title,
      description,
      url: `${origin}/${post.lang}/p/${post.profileSlug}/posts/${post.code}`,
      siteName: "Mesto",
      locale: post.lang === "he" ? "he_IL" : "ru_RU",
      publishedTime: post.publishedAt,
      images: [{ url: image }],
    },
  };
}

export default async function PostPage({ params }: Props) {
  const { locale, slug, code } = await params;
  if (!isLocale(locale)) notFound();
  const viewer = await feedViewer(locale);
  if (!viewer.visible) notFound();
  // The visitor's own session tells whether they liked the post.
  const post =
    (await readPost(viewer.client, slug, code)) ??
    (await load(locale, slug, code));
  const t = feedMessages[locale];
  const origin = siteOrigin();
  const countOpen = !(await viewerManagesProfile(post.profileSlug));
  return (
    <div className="feed-page" data-post-page="">
      <PostOpened code={post.code} enabled={countOpen} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SocialMediaPosting",
          headline: summary(post, locale).slice(0, 110),
          articleBody: post.body || undefined,
          inLanguage: post.lang,
          datePublished: post.publishedAt,
          ...(post.editedAt ? { dateModified: post.editedAt } : {}),
          url: `${origin}/${post.lang}/p/${post.profileSlug}/posts/${post.code}`,
          author: {
            "@type": "Person",
            name: post.displayName,
            url: `${origin}/${locale}/p/${post.profileSlug}`,
          },
          image: post.media.map(
            (photo) => `${origin}${postMediaPath(photo.id, 960)}`,
          ),
          ...(post.kind === "offer" && post.offerUntil
            ? {
                about: {
                  "@type": "Offer",
                  validThrough: post.offerUntil,
                  ...(post.offerPrice !== null
                    ? { price: post.offerPrice / 100, priceCurrency: "ILS" }
                    : {}),
                },
              }
            : {}),
        }}
      />
      <h1 className="sr-only" dir="auto">
        {heading(post, locale)}
      </h1>
      <PostCard
        locale={locale}
        post={post}
        mode="full"
        signedIn={Boolean(viewer.user)}
        ownSlug={viewer.ownSlug}
      />
      <p className="mt-5">
        <Link
          href={`/${locale}/p/${post.profileSlug}/posts`}
          className="feed-read-more"
        >
          {t.allNews}
        </Link>
      </p>
    </div>
  );
}
