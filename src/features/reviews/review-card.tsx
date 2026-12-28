"use client";

import { useId, useState } from "react";
import type { Locale } from "@/i18n/config";
import { initials } from "@/features/catalog/presentation";
import { ExpandableBody } from "@/features/feed/expandable-body";
import { reviewMessages, type ReviewError } from "./messages";
import {
  REPLY_MAX,
  reviewListSchema,
  type Review,
  type ReviewPage,
} from "./schema";
import { ReviewReportDialog } from "./report-dialog";
import { Stars } from "./stars";

const PREVIEW = 420;

/** 28.12.2026 in Israel, the same on the server and in the browser. */
function shortDate(value: string) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jerusalem",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(value));
  return day.split("-").reverse().join(".");
}

export function ReviewCard({
  locale,
  review,
  viewer,
  loginHref,
  onEdit,
  onDelete,
  onChange,
}: {
  locale: Locale;
  review: Review;
  viewer: ReviewPage["viewer"];
  loginHref: string;
  onEdit?: () => void;
  onDelete?: () => void;
  onChange: (review: Review) => void;
}) {
  const t = reviewMessages[locale];
  const [replying, setReplying] = useState(false);
  const [reporting, setReporting] = useState(false);
  const name = review.author ?? t.anonymous;
  const lang = /[\u0590-\u05ff]/.test(review.body) ? "he" : "ru";

  async function removeReply() {
    if (!window.confirm(t.removeReplyConfirm)) return;
    const response = await fetch("/api/reviews/reply", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: review.id }),
    }).catch(() => null);
    if (response?.ok)
      onChange({
        ...review,
        reply: null,
        reply_at: null,
        reply_edited_at: null,
      });
    else window.alert(t.errors.unavailable);
  }

  return (
    <article className="review-card" data-review={review.id}>
      <header>
        <span className="review-avatar" aria-hidden="true">
          {initials(name)}
        </span>
        <div>
          <p className="review-author">
            <bdi>{name}</bdi>
          </p>
          <p className="review-date">
            <time dateTime={review.created_at}>
              {shortDate(review.created_at)}
            </time>
            {review.edited_at && ` · ${t.edited}`}
            {review.service_date &&
              ` · ${t.served(shortDate(review.service_date))}`}
          </p>
        </div>
        <span className="sr-only">{t.starsLabel(review.rating)}</span>
        <Stars value={review.rating} />
      </header>
      {review.status !== "published" && (
        <p className="review-note">
          {review.status === "hidden" ? t.hiddenOwn : t.deletedOwn}
        </p>
      )}
      {review.body.length > PREVIEW ? (
        <ExpandableBody
          key={review.body}
          short={`${review.body.slice(0, PREVIEW).replace(/\s+\S*$/, "")}…`}
          full={review.body}
          lang={lang}
          label={t.readMore}
        />
      ) : (
        review.body && (
          <p className="feed-body" dir="auto" lang={lang}>
            {review.body}
          </p>
        )
      )}
      {review.reply && !replying && (
        <div className="review-reply">
          <p className="review-reply-title">{t.replyTitle}</p>
          <p dir="auto" className="feed-body">
            {review.reply}
          </p>
          {viewer === "owner" && (
            <p className="review-tools">
              <button type="button" onClick={() => setReplying(true)}>
                {t.editReply}
              </button>
              <button type="button" onClick={removeReply}>
                {t.removeReply}
              </button>
            </p>
          )}
        </div>
      )}
      {replying && (
        <ReplyForm
          locale={locale}
          review={review}
          onCancel={() => setReplying(false)}
          onSaved={(next) => {
            setReplying(false);
            onChange(next);
          }}
        />
      )}
      <p className="review-tools">
        {onEdit && (
          <button type="button" onClick={onEdit}>
            {t.edit}
          </button>
        )}
        {onDelete && (
          <button type="button" onClick={onDelete}>
            {t.remove}
          </button>
        )}
        {viewer === "owner" && !review.reply && !replying && (
          <button type="button" onClick={() => setReplying(true)}>
            {t.reply}
          </button>
        )}
        {!review.mine && (
          <button type="button" onClick={() => setReporting(true)}>
            {t.report}
          </button>
        )}
      </p>
      {reporting && (
        <ReviewReportDialog
          locale={locale}
          reviewId={review.id}
          loginHref={loginHref}
          onClose={() => setReporting(false)}
        />
      )}
    </article>
  );
}

function ReplyForm({
  locale,
  review,
  onCancel,
  onSaved,
}: {
  locale: Locale;
  review: Review;
  onCancel: () => void;
  onSaved: (review: Review) => void;
}) {
  const t = reviewMessages[locale];
  const id = useId();
  const [text, setText] = useState(review.reply ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReviewError | null>(null);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true);
    setError(null);
    const response = await fetch("/api/reviews/reply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: review.id, body: text.trim() }),
    }).catch(() => null);
    const data = await response?.json().catch(() => null);
    const saved = reviewListSchema.safeParse([data?.review]);
    if (response?.ok && saved.success) return onSaved(saved.data[0]);
    setBusy(false);
    setError(
      data?.error === "links" || data?.error === "notFound"
        ? data.error
        : "unavailable",
    );
  }
  return (
    <form className="review-reply" onSubmit={send}>
      <label className="feed-field" htmlFor={id}>
        <span>{t.replyText}</span>
        <textarea
          id={id}
          dir="auto"
          autoFocus
          maxLength={REPLY_MAX}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      {error && (
        <p className="feed-error" role="alert">
          {t.errors[error]}
        </p>
      )}
      <div className="review-form-actions">
        <button type="button" className="review-secondary" onClick={onCancel}>
          {t.cancel}
        </button>
        <button
          type="submit"
          className="feed-submit"
          disabled={busy || !text.trim()}
        >
          {t.publish}
        </button>
      </div>
    </form>
  );
}
