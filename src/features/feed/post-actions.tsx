"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { feedMessages } from "./messages";
import { REPORT_REASONS, type OwnPost, type ReportReason } from "./schema";
import { PostComposer } from "./composer";

/** Heart for signed-in people; guests get a hint with a sign-in link. */
export function LikeButton({
  locale,
  postId,
  liked,
  count,
  signedIn,
}: {
  locale: Locale;
  postId: string;
  liked: boolean;
  count: number | null;
  signedIn: boolean;
}) {
  const t = feedMessages[locale];
  const [on, setOn] = useState(liked);
  const [total, setTotal] = useState(count);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(false), 4000);
    return () => window.clearTimeout(timer);
  }, [hint]);

  async function toggle() {
    if (!signedIn) {
      setHint(true);
      return;
    }
    if (busy) return;
    setBusy(true);
    const next = !on;
    setOn(next);
    if (total !== null) setTotal(Math.max(0, total + (next ? 1 : -1)));
    try {
      const response = await fetch("/api/feed/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: postId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.liked !== "boolean") throw new Error();
      setOn(data.liked);
    } catch {
      setOn(!next);
      setTotal(count);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="feed-like"
        aria-pressed={on}
        aria-label={on ? t.unlike : t.like}
        title={total !== null ? t.likes(total) : undefined}
        onClick={toggle}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M12 20s-7.5-4.6-9.2-9.3C1.6 7.3 3.8 4 7.2 4c2 0 3.4 1.1 4.8 2.9C13.4 5.1 14.8 4 16.8 4c3.4 0 5.6 3.3 4.4 6.7C19.5 15.4 12 20 12 20Z" />
        </svg>
        {total !== null && <span aria-hidden="true">{total}</span>}
      </button>
      {hint && (
        <span className="feed-like-hint" role="status">
          <Link href={`/${locale}/login`}>{t.likeSignIn}</Link>
        </span>
      )}
    </>
  );
}

/**
 * "…" menu: report for visitors; edit and delete for the page owner (own).
 */
export function PostMenu({
  locale,
  postId,
  own,
  ownerQuery = "",
}: {
  locale: Locale;
  postId: string;
  own?: OwnPost;
  ownerQuery?: string;
}) {
  const t = feedMessages[locale];
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [editing, setEditing] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const listId = useId();
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (
        event instanceof MouseEvent &&
        menu.current?.contains(event.target as Node)
      )
        return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function remove() {
    setOpen(false);
    if (!window.confirm(t.removeConfirm)) return;
    const response = await fetch(`/api/feed/posts${ownerQuery}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: postId }),
    }).catch(() => null);
    if (response?.ok) router.refresh();
    else window.alert(t.errors.unavailable);
  }

  return (
    <div className="feed-menu" ref={menu}>
      <button
        type="button"
        className="feed-menu-button"
        aria-label={t.actions}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && (
        <div className="feed-menu-list" role="menu" id={listId}>
          {own ? (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  setEditing(true);
                }}
              >
                {t.edit}
              </button>
              <button
                type="button"
                role="menuitem"
                data-danger=""
                onClick={remove}
              >
                {t.remove}
              </button>
            </>
          ) : (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setReporting(true);
              }}
            >
              {t.report}
            </button>
          )}
        </div>
      )}
      {own && editing && (
        <PostComposer
          locale={locale}
          open={editing}
          onClose={() => setEditing(false)}
          post={own}
          ownerQuery={ownerQuery}
        />
      )}
      {!own && (
        <ReportDialog
          locale={locale}
          postId={postId}
          open={reporting}
          onClose={() => setReporting(false)}
        />
      )}
    </div>
  );
}

function ReportDialog({
  locale,
  postId,
  open,
  onClose,
}: {
  locale: Locale;
  postId: string;
  open: boolean;
  onClose: () => void;
}) {
  const t = feedMessages[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">(
    "idle",
  );
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      setState("idle");
      element.showModal();
    }
    if (!open && element.open) element.close();
  }, [open]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!reason || state === "sending") return;
    setState("sending");
    const response = await fetch("/api/feed/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: postId, reason, note: note.trim() }),
    }).catch(() => null);
    setState(response?.ok ? "done" : "error");
  }
  return (
    <dialog
      ref={dialog}
      className="feed-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={onClose}
    >
      <form onSubmit={send}>
        <div className="feed-dialog-head">
          <h2 id={titleId}>{t.reportTitle}</h2>
          <button
            type="button"
            className="feed-dialog-close"
            aria-label={t.close}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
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
          <>
            <fieldset className="feed-reasons">
              <legend className="sr-only">{t.reportTitle}</legend>
              {REPORT_REASONS.map((option) => (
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
            {state === "error" && (
              <p className="feed-error" role="alert">
                {t.errors.unavailable}
              </p>
            )}
            <button
              type="submit"
              className="feed-submit"
              disabled={!reason || state === "sending"}
            >
              {t.reportSend}
            </button>
          </>
        )}
      </form>
    </dialog>
  );
}
