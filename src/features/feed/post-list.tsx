import { Fragment, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { feedMessages } from "./messages";
import { PostCard } from "./post-card";
import { foldByMaster, type FeedPost } from "./schema";

/** Posts in a column; one master's posts in a row fold under the first. */
export function PostList({
  locale,
  posts,
  signedIn,
  fold = true,
  ownSlug = null,
  inserts = [],
}: {
  locale: Locale;
  posts: FeedPost[];
  signedIn: boolean;
  fold?: boolean;
  ownSlug?: string | null;
  /** Other cards, each shown after that many post cards. */
  inserts?: { after: number; key: string; card: ReactNode }[];
}) {
  const t = feedMessages[locale];
  const groups = fold
    ? foldByMaster(posts)
    : posts.map((first) => ({ first, rest: [] as FeedPost[] }));
  const insertsAt = (after: number) =>
    inserts
      .filter((insert) => insert.after === after)
      .map((insert) => <Fragment key={insert.key}>{insert.card}</Fragment>);
  return (
    <div className="feed-list">
      {insertsAt(0)}
      {groups.map(({ first, rest }, index) => (
        <Fragment key={first.id}>
          <div className="feed-list">
            <PostCard
              locale={locale}
              post={first}
              signedIn={signedIn}
              ownSlug={ownSlug}
            />
            {rest.length > 0 && (
              <details className="feed-fold">
                <summary>{t.foldMore(rest.length, first.displayName)}</summary>
                <div className="feed-list">
                  {rest.map((post) => (
                    <PostCard
                      key={post.id}
                      locale={locale}
                      post={post}
                      signedIn={signedIn}
                      ownSlug={ownSlug}
                    />
                  ))}
                </div>
              </details>
            )}
          </div>
          {insertsAt(index + 1)}
        </Fragment>
      ))}
    </div>
  );
}
