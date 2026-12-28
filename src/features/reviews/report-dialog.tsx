"use client";

import { useId, useState } from "react";
import type { Locale } from "@/i18n/config";
import { ReviewDialog } from "./dialog";
import { reviewMessages, type ReviewError } from "./messages";
import { REVIEW_REASONS, type ReviewReason } from "./schema";

export function ReviewReportDialog({
  locale,
  reviewId,
  loginHref,
  onClose,
}: {
  locale: Locale;
  reviewId: string;
  loginHref: string;
  onClose: () => void;
}) {
  const t = reviewMessages[locale];
  const titleId = useId();
  const [reason, setReason] = useState<ReviewReason | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | ReviewError>(
    "idle",
  );

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!reason || state === "sending") return;
    setState("sending");
    const response = await fetch("/api/reviews/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: reviewId, reason, note: note.trim() }),
    }).catch(() => null);
    if (response?.ok) return setState("done");
    const data = await response?.json().catch(() => null);
    setState(
      data?.error === "signIn" || data?.error === "notFound"
        ? data.error
        : "unavailable",
    );
  }
  const error =
    state === "idle" || state === "sending" || state === "done" ? null : state;
  return (
    <ReviewDialog
      titleId={titleId}
      title={t.reportTitle}
      closeLabel={t.close}
      onClose={onClose}
    >
      {state === "done" ? (
        <>
          <p className="feed-done" role="status">
            {t.reportDone}
          </p>
          <button type="button" className="feed-submit" onClick={onClose}>
            {t.close}
          </button>
        </>
      ) : (
        <form onSubmit={send}>
          <fieldset className="feed-reasons">
            <legend className="sr-only">{t.reportTitle}</legend>
            {REVIEW_REASONS.map((option) => (
              <label key={option}>
                <input
                  type="radio"
                  name="reason"
                  value={option}
                  checked={reason === option}
                  onChange={() => setReason(option)}
                />
                {t.reportReasons[option]}
              </label>
            ))}
          </fieldset>
          <label className="feed-field">
            <span>{t.reportNote}</span>
            <input
              type="text"
              dir="auto"
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          {error && (
            <p className="feed-error" role="alert">
              {t.errors[error]}{" "}
              {error === "signIn" && <a href={loginHref}>{t.signIn}</a>}
            </p>
          )}
          <button
            type="submit"
            className="feed-submit"
            disabled={!reason || state === "sending"}
          >
            {t.reportSend}
          </button>
        </form>
      )}
    </ReviewDialog>
  );
}
