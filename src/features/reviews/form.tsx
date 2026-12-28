"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { ReviewDialog } from "./dialog";
import { reviewMessages, type ReviewError } from "./messages";
import {
  draftKey,
  REVIEW_MAX,
  REVIEW_MIN,
  reviewPageSchema,
  type ReviewDraft,
  type ReviewPage,
} from "./schema";
import { StarIcon } from "./stars";

const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(
    new Date(),
  );

/** Five big stars; under the hood ordinary radio buttons. */
function StarPicker({
  locale,
  value,
  onChange,
}: {
  locale: Locale;
  value: number;
  onChange: (value: number) => void;
}) {
  const t = reviewMessages[locale];
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset className="star-picker">
      <legend className="sr-only">{t.stars}</legend>
      <div onPointerLeave={() => setHover(0)}>
        {t.starNames.map((name, index) => {
          const n = index + 1;
          return (
            <label
              key={n}
              data-on={n <= shown || undefined}
              data-chosen={n === value || undefined}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setHover(n);
              }}
            >
              <input
                type="radio"
                name="stars"
                value={n}
                checked={n === value}
                onChange={() => onChange(n)}
              />
              <StarIcon />
              <span className="sr-only">
                {n} · {name}
              </span>
            </label>
          );
        })}
      </div>
      <p aria-hidden="true">{shown ? t.starNames[shown - 1] : "\u00a0"}</p>
    </fieldset>
  );
}

export function ReviewForm({
  locale,
  slug,
  viewer,
  name,
  editing,
  draft,
  onDraft,
  onClose,
  onSaved,
}: {
  locale: Locale;
  slug: string;
  viewer: ReviewPage["viewer"];
  /** The signed-in author's name as readers will see it. */
  name: string | null;
  editing: boolean;
  draft: ReviewDraft;
  onDraft: (draft: ReviewDraft) => void;
  onClose: (discard: boolean) => void;
  onSaved: (page: ReviewPage) => void;
}) {
  const t = reviewMessages[locale];
  const titleId = useId();
  const errorId = useId();
  const [state, setState] = useState<"idle" | "sending" | "signIn">(
    viewer === "guest" ? "signIn" : "idle",
  );
  const [error, setError] = useState<ReviewError | null>(null);
  const problem = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) problem.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  function change(next: Partial<ReviewDraft>) {
    setError(null);
    onDraft({ ...draft, ...next });
  }

  // The session ended while the review was being written: the draft waits in
  // this browser until its author signs in again.
  function askToSignIn() {
    try {
      window.localStorage.setItem(
        draftKey(slug),
        JSON.stringify({ ...draft, at: Date.now() }),
      );
    } catch {
      /* Private mode: signing in still works, the text has to be retyped. */
    }
    setState("signIn");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (state === "sending") return;
    const body = draft.body.trim();
    if (!draft.stars) return setError("stars");
    if (body && body.length < REVIEW_MIN) return setError("short");
    setError(null);
    setState("sending");
    const response = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        stars: draft.stars,
        body,
        date: draft.date || null,
      }),
    }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (response?.status === 401) return askToSignIn();
    const page = reviewPageSchema.safeParse(data?.page);
    if (response?.ok && page.success) return onSaved(page.data);
    setState("idle");
    setError(
      typeof data?.error === "string" && Object.hasOwn(t.errors, data.error)
        ? (data.error as ReviewError)
        : "unavailable",
    );
  }

  const next = encodeURIComponent(`/${locale}/p/${slug}?tab=reviews&write=1`);
  return (
    <ReviewDialog
      titleId={titleId}
      title={
        state === "signIn"
          ? t.signInTitle
          : editing
            ? t.editTitle
            : t.writeTitle
      }
      closeLabel={t.close}
      onClose={() => onClose(false)}
    >
      {state === "signIn" ? (
        <div className="review-sign-in">
          {/* Full page loads: the session cookie changes on the way back. */}
          <a className="feed-submit" href={`/${locale}/login?next=${next}`}>
            {t.signIn}
          </a>
          <a
            className="review-secondary"
            href={`/${locale}/register?next=${next}`}
          >
            {t.signUp}
          </a>
          {viewer !== "guest" && (
            <button
              type="button"
              className="review-link"
              onClick={() => setState("idle")}
            >
              {t.back}
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          {viewer === "client" && (
            <p className="review-form-author">
              <bdi>{name ?? t.anonymous}</bdi>
            </p>
          )}
          <StarPicker
            locale={locale}
            value={draft.stars}
            onChange={(stars) => change({ stars })}
          />
          <label className="feed-field">
            <span>{t.text}</span>
            <textarea
              dir="auto"
              maxLength={REVIEW_MAX}
              value={draft.body}
              aria-invalid={error === "short" || undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => change({ body: event.target.value })}
            />
            {draft.body.length > REVIEW_MAX - 300 && (
              <span className="feed-counter">
                <bdi dir="ltr">
                  {draft.body.length} / {REVIEW_MAX}
                </bdi>
              </span>
            )}
          </label>
          <label className="feed-field">
            <span>{t.date}</span>
            <input
              type="date"
              max={today()}
              value={draft.date}
              onChange={(event) => change({ date: event.target.value })}
            />
          </label>
          {error && (
            <p ref={problem} id={errorId} className="feed-error" role="alert">
              {t.errors[error]}
            </p>
          )}
          <div className="review-form-actions">
            <button
              type="button"
              className="review-secondary"
              onClick={() => onClose(true)}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="feed-submit"
              disabled={state === "sending"}
            >
              {state === "sending"
                ? t.publishing
                : editing
                  ? t.save
                  : t.publish}
            </button>
          </div>
        </form>
      )}
    </ReviewDialog>
  );
}
