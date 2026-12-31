import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { publicImagePath } from "@/features/profiles/public-data";
import { avatarAlt } from "@/features/seo/image-alt";
import { initials } from "@/features/catalog/presentation";
import {
  feedMessages,
  formatDay,
  formatPostDate,
  formatShekels,
} from "./messages";
import {
  offerEnded,
  postMediaPath,
  postPath,
  type FeedPost,
  type OwnPost,
} from "./schema";
import { LikeButton, PostMenu } from "./post-actions";
import { ExpandableBody } from "./expandable-body";
import "./feed.css";

const LIST_TEXT = 360;

function shortText(text: string) {
  if (text.length <= LIST_TEXT) return { text, cut: false };
  const slice = text.slice(0, LIST_TEXT);
  const space = slice.lastIndexOf(" ");
  return {
    text: `${slice.slice(0, space > 200 ? space : LIST_TEXT)}…`,
    cut: true,
  };
}

type Props = {
  locale: Locale;
  post: FeedPost;
  /** "list" cards link to the post page; "full" shows the whole post. */
  mode?: "list" | "full";
  signedIn: boolean;
  categoryName?: string | null;
  /** The viewer's own public slug: their own posts lead to the cabinet. */
  ownSlug?: string | null;
};

/** One post as everybody sees it: author, text, photos and a like. */
export function PostCard({
  locale,
  post,
  mode = "list",
  signedIn,
  categoryName,
  ownSlug = null,
}: Props) {
  const t = feedMessages[locale];
  const href = postPath(locale, post.profileSlug, post.code);
  const ended = offerEnded(post.offerUntil);
  const body =
    mode === "list" ? shortText(post.body) : { text: post.body, cut: false };
  const visibleCount = post.likeCount !== null;
  return (
    <article
      className="feed-card"
      data-post={post.code}
      data-impression-post={mode === "list" ? post.code : undefined}
      data-ended={ended ? "" : undefined}
      aria-label={post.displayName}
    >
      <header className="feed-card-head">
        <Link
          href={
            post.profileSlug === ownSlug
              ? `/${locale}/dashboard`
              : `/${locale}/p/${post.profileSlug}`
          }
          className="feed-author"
        >
          <span className="feed-avatar" aria-hidden="true">
            {post.avatarAssetId ? (
              <Image
                src={publicImagePath(post.avatarAssetId)}
                alt={avatarAlt(locale, post.displayName)}
                fill
                unoptimized
                sizes="44px"
              />
            ) : (
              initials(post.displayName)
            )}
          </span>
          <span className="min-w-0">
            <span className="feed-author-name" dir="auto">
              {post.displayName}
            </span>
            <span className="feed-meta">
              {categoryName ? `${categoryName} · ` : ""}
              <time dateTime={post.publishedAt}>
                {formatPostDate(post.publishedAt, locale)}
              </time>
              {post.editedAt ? ` · ${t.edited}` : ""}
            </span>
          </span>
        </Link>
        {post.kind === "offer" && (
          <span className="feed-kind" data-kind={post.kind}>
            {ended ? t.ended : t.kinds.offer}
          </span>
        )}
      </header>
      {body.text && (
        <p className="feed-body" dir="auto" lang={post.lang}>
          {body.text}
        </p>
      )}
      {body.cut && (
        <Link href={href} className="feed-read-more">
          {t.readMore}
        </Link>
      )}
      {post.kind === "offer" && post.offerUntil && !ended && (
        <div className="feed-chips">
          <span className="feed-chip">
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 7.5V12l3 2" />
            </svg>
            {t.until(formatDay(post.offerUntil, locale))}
          </span>
          {post.offerPrice !== null && (
            <span className="feed-chip">
              {t.priceFrom(formatShekels(post.offerPrice, locale))}
            </span>
          )}
        </div>
      )}
      {post.media.length > 0 &&
        (mode === "full" ? (
          <div className="feed-photo-stack">
            {post.media.map((photo, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.id}
                src={postMediaPath(photo.id, 960)}
                width={photo.width}
                height={photo.height}
                alt={t.photo(index + 1, post.media.length)}
                loading={index ? "lazy" : "eager"}
              />
            ))}
          </div>
        ) : (
          <div
            className="feed-photos"
            data-count={Math.min(post.media.length, 3)}
          >
            {post.media.slice(0, 3).map((photo, index) => (
              <Link
                key={photo.id}
                href={href}
                className="feed-photo"
                aria-label={t.photo(index + 1, post.media.length)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={postMediaPath(
                    photo.id,
                    post.media.length === 1 || index === 0 ? 960 : 480,
                  )}
                  width={photo.width}
                  height={photo.height}
                  alt={t.photo(index + 1, post.media.length)}
                  loading="lazy"
                />
                {index === 2 && post.media.length > 3 && (
                  <span className="feed-photo-more">
                    +{post.media.length - 3}
                  </span>
                )}
              </Link>
            ))}
          </div>
        ))}
      <footer className="feed-foot">
        <LikeButton
          locale={locale}
          postId={post.id}
          liked={post.liked}
          count={post.likeCount}
          signedIn={signedIn}
        />
        {!visibleCount && <PostMenu locale={locale} postId={post.id} />}
      </footer>
    </article>
  );
}

/** The owner's own post with its state and real numbers. */
export function OwnPostCard({
  locale,
  post,
  slug,
  ownerQuery,
  author,
}: {
  locale: Locale;
  post: OwnPost;
  slug: string | null;
  ownerQuery: string;
  author: { name: string; avatarUrl: string | null };
}) {
  const t = feedMessages[locale];
  const ended = offerEnded(post.offerUntil);
  const body = shortText(post.body);
  return (
    <article
      className="feed-card"
      data-own-post={post.code}
      data-ended={ended ? "" : undefined}
      data-hidden={post.status === "hidden" ? "" : undefined}
    >
      <header className="feed-card-head">
        <span className="feed-author">
          <span className="feed-avatar" aria-hidden="true">
            {author.avatarUrl ? (
              <Image
                src={author.avatarUrl}
                alt={avatarAlt(locale, author.name || "Mesto")}
                fill
                unoptimized
                sizes="44px"
              />
            ) : (
              initials(author.name || "M")
            )}
          </span>
          <span className="min-w-0">
            <span className="feed-author-name" dir="auto">
              {author.name}
            </span>
            <span className="feed-meta">
              {slug && post.status === "published" ? (
                <Link href={postPath(locale, slug, post.code)}>
                  <time dateTime={post.publishedAt}>
                    {formatPostDate(post.publishedAt, locale)}
                  </time>
                </Link>
              ) : (
                <time dateTime={post.publishedAt}>
                  {formatPostDate(post.publishedAt, locale)}
                </time>
              )}
              {post.editedAt ? ` · ${t.edited}` : ""}
            </span>
          </span>
        </span>
        {post.kind === "offer" && (
          <span className="feed-kind" data-kind={post.kind}>
            {ended ? t.ended : t.kinds.offer}
          </span>
        )}
      </header>
      {post.status === "hidden" && (
        <p className="feed-hidden-note">
          {t.hidden}
          {post.hiddenReason && !post.hiddenReason.startsWith("auto:")
            ? `: ${post.hiddenReason}`
            : ""}
        </p>
      )}
      {body.cut ? (
        <ExpandableBody
          short={body.text}
          full={post.body}
          lang={post.lang}
          label={t.readMore}
        />
      ) : (
        body.text && (
          <p className="feed-body" dir="auto" lang={post.lang}>
            {body.text}
          </p>
        )
      )}
      {post.kind === "offer" && post.offerUntil && !ended && (
        <div className="feed-chips">
          <span className="feed-chip">
            {t.until(formatDay(post.offerUntil, locale))}
          </span>
          {post.offerPrice !== null && (
            <span className="feed-chip">
              {t.priceFrom(formatShekels(post.offerPrice, locale))}
            </span>
          )}
        </div>
      )}
      {post.media.length > 0 && (
        <div
          className="feed-photos"
          data-count={Math.min(post.media.length, 3)}
        >
          {post.media.slice(0, 3).map((photo, index) => (
            <span key={photo.id} className="feed-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={postMediaPath(photo.id, 480)}
                width={photo.width}
                height={photo.height}
                alt={t.photo(index + 1, post.media.length)}
                loading="lazy"
              />
              {index === 2 && post.media.length > 3 && (
                <span className="feed-photo-more">
                  +{post.media.length - 3}
                </span>
              )}
            </span>
          ))}
        </div>
      )}
      <footer className="feed-foot">
        <span className="feed-stat" title={t.likes(post.likeCount)}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
          </svg>
          <span className="sr-only">{t.likes(post.likeCount)}</span>
          <span aria-hidden="true">{post.likeCount}</span>
        </span>
        <span
          className="feed-stat"
          title={`${t.shown(post.shown)} · ${t.openedCount(post.opened)}`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
            <circle cx="12" cy="12" r="2.8" />
          </svg>
          <span className="sr-only">
            {t.shown(post.shown)}, {t.openedCount(post.opened)}
          </span>
          <span aria-hidden="true">{post.shown}</span>
        </span>
        <PostMenu
          locale={locale}
          postId={post.id}
          own={post}
          ownerQuery={ownerQuery}
        />
      </footer>
    </article>
  );
}
