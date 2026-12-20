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
}: {
  locale: Locale;
  posts: FeedPost[];
  signedIn: boolean;
  fold?: boolean;
  ownSlug?: string | null;
}) {
  const t = feedMessages[locale];
  const groups = fold
    ? foldByMaster(posts)
    : posts.map((first) => ({ first, rest: [] as FeedPost[] }));
  return (
    <div className="feed-list">
      {groups.map(({ first, rest }) => (
        <div key={first.id} className="feed-list">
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
      ))}
    </div>
  );
}
