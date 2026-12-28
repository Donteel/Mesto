"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { SaveToast } from "@/components/ui/save-toast";
import { reviewMessages } from "./messages";
import { averageOf, averageText, ratingFromStars } from "./rating";
import {
  DRAFT_TTL_MS,
  draftKey,
  draftSchema,
  reviewListSchema,
  reviewPageSchema,
  type Review,
  type ReviewDraft,
  type ReviewPage,
} from "./schema";
import { ReviewCard } from "./review-card";
import { ReviewForm } from "./form";
import { RatingBadge, Stars } from "./stars";

const emptyDraft: ReviewDraft = { stars: 0, body: "", date: "", at: 0 };

function takeDraft(slug: string): ReviewDraft | null {
  try {
    const saved = window.localStorage.getItem(draftKey(slug));
    window.localStorage.removeItem(draftKey(slug));
    const draft = draftSchema.safeParse(saved ? JSON.parse(saved) : null);
    return draft.success && Date.now() - draft.data.at < DRAFT_TTL_MS
      ? draft.data
      : null;
  } catch {
    return null;
  }
}

/** Rating, breakdown, reviews and everything one can do with them. */
export function ReviewSection({
  locale,
  slug,
  initial,
  askUrl,
}: {
  locale: Locale;
  slug: string;
  initial: ReviewPage;
  /** On the master's own page: the link clients leave a review by. */
  askUrl?: string;
}) {
  const t = reviewMessages[locale];
  const router = useRouter();
  const [page, setPage] = useState(initial);
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [loading, setLoading] = useState<"idle" | "busy" | "error">("idle");
  const [toast, setToast] = useState<{ text: string; at: number } | null>(null);
  const { own, viewer } = page;
  const rating = ratingFromStars(page.stars);
  const loginHref = `/${locale}/login?next=${encodeURIComponent(`/${locale}/p/${slug}?tab=reviews`)}`;

  // Back from signing in or up: the form opens, with the text if there was any.
  useEffect(() => {
    const url = new URL(window.location.href);
    const asked = url.searchParams.has("write");
    if (asked) {
      // Reloading or sharing the page must not open the form again.
      url.searchParams.delete("write");
      window.history.replaceState(window.history.state, "", url);
    }
    if (viewer !== "client") return;
    const saved = takeDraft(slug) ?? (asked && !own ? emptyDraft : null);
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage is read once after mount
    setDraft(saved);
    if (own?.status !== "hidden" && own?.status !== "deleted") setWriting(true);
    // Only when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const say = (text: string) => setToast({ text, at: Date.now() });

  function update(next: ReviewPage, text: string) {
    setPage(next);
    setDraft(null);
    setWriting(false);
    say(text);
    // The rating under the name is drawn by the server.
    router.refresh();
  }

  function startWriting() {
    setDraft(
      (current) =>
        current ??
        (own
          ? {
              stars: own.rating,
              body: own.body,
              date: own.service_date ?? "",
              at: 0,
            }
          : emptyDraft),
    );
    setWriting(true);
  }

  async function removeOwn(review: Review) {
    if (!window.confirm(t.removeConfirm)) return;
    const response = await fetch("/api/reviews", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, id: review.id }),
    }).catch(() => null);
    const data = await response?.json().catch(() => null);
    const next = reviewPageSchema.safeParse(data?.page);
    if (response?.ok && next.success) update(next.data, t.removed);
    else window.alert(t.errors.unavailable);
  }

  async function loadMore() {
    const last = page.reviews[page.reviews.length - 1];
    if (!last || loading === "busy") return;
    setLoading("busy");
    const query = new URLSearchParams({
      slug,
      at: last.created_at,
      id: last.id,
    });
    const response = await fetch(`/api/reviews?${query}`).catch(() => null);
    const data = await response?.json().catch(() => null);
    const more = reviewListSchema.safeParse(data?.reviews);
    if (!response?.ok || !more.success) return setLoading("error");
    setLoading("idle");
    setPage((current) => {
      const known = new Set(current.reviews.map((review) => review.id));
      const added = more.data.filter((review) => !known.has(review.id));
      const reviews = [...current.reviews, ...added];
      if (added.length) return { ...current, reviews };
      // Some reviews went away meanwhile: count only what is really there.
      const stars = [0, 0, 0, 0, 0];
      for (const review of reviews) stars[review.rating - 1] += 1;
      return { ...current, stars };
    });
  }

  function replace(next: Review) {
    setPage((current) => ({
      ...current,
      own: current.own?.id === next.id ? next : current.own,
      reviews: current.reviews.map((review) =>
        review.id === next.id ? next : review,
      ),
    }));
  }

  async function ask(url: string) {
    if (navigator.share) {
      await navigator.share({ url }).catch(() => undefined);
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      say(t.copied);
    } catch {
      window.prompt(t.ask, url);
    }
  }

  const listed = page.reviews.filter((review) => review.id !== own?.id);
  const average = averageText(rating, locale);
  return (
    <>
      <div className="reviews-head">
        <h2 id="profile-reviews-title" className="profile-section-title">
          {t.title}
        </h2>
        {viewer !== "owner" && !own && (
          <button type="button" className="review-write" onClick={startWriting}>
            {t.write}
          </button>
        )}
        {viewer === "owner" && askUrl && (
          <button
            type="button"
            className="review-write"
            onClick={() => ask(askUrl)}
          >
            {t.ask}
          </button>
        )}
      </div>
      {!page.open && <p className="feed-flag-note">{t.off}</p>}
      {rating.count > 0 ? (
        <div className="reviews-summary">
          <div className="reviews-average">
            <p>
              <span className="sr-only">{t.outOfFive(average)}</span>
              <b key={average} aria-hidden="true">
                {average}
              </b>
            </p>
            <div>
              <Stars value={averageOf(rating) ?? 0} />
              <p>{t.count(rating.count)}</p>
            </div>
            <RatingBadge rating={rating} locale={locale} />
          </div>
          <ul className="reviews-bars">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = page.stars[n - 1];
              return (
                <li key={n}>
                  <span className="sr-only">
                    {t.starsLabel(n)}: {t.count(count)}
                  </span>
                  <span aria-hidden="true">{n}</span>
                  <span
                    aria-hidden="true"
                    className="reviews-bar"
                    style={
                      {
                        "--share": `${(count / rating.count) * 100}%`,
                      } as CSSProperties
                    }
                  />
                  <span aria-hidden="true">{count}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="reviews-none">{t.none}</p>
      )}
      {(own || listed.length > 0) && (
        <div className="reviews-list">
          {own && (
            <div className="review-own">
              <p className="review-own-title">{t.your}</p>
              <ReviewCard
                locale={locale}
                review={own}
                viewer={viewer}
                loginHref={loginHref}
                onEdit={own.status === "published" ? startWriting : undefined}
                onDelete={
                  own.status === "published" ? () => removeOwn(own) : undefined
                }
                onChange={replace}
              />
            </div>
          )}
          {listed.map((review) => (
            <ReviewCard
              key={review.id}
              locale={locale}
              review={review}
              viewer={viewer}
              loginHref={loginHref}
              onChange={replace}
            />
          ))}
        </div>
      )}
      {loading === "error" && (
        <p className="feed-error" role="alert">
          {t.errors.unavailable}
        </p>
      )}
      {page.reviews.length < rating.count && (
        <p className="feed-more">
          <button
            type="button"
            className="review-more"
            disabled={loading === "busy"}
            onClick={loadMore}
          >
            {loading === "busy" ? t.loading : t.more}
          </button>
        </p>
      )}
      {writing && draft && (
        <ReviewForm
          locale={locale}
          slug={slug}
          viewer={viewer}
          name={page.name}
          editing={Boolean(own)}
          draft={draft}
          onDraft={setDraft}
          onClose={(discard) => {
            setWriting(false);
            if (discard) setDraft(null);
          }}
          onSaved={(next) => update(next, own ? t.saved : t.published)}
        />
      )}
      <SaveToast message={toast?.text} trigger={toast?.at} />
    </>
  );
}
