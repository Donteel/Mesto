"use client";

import { photoErrorCodes } from "@/features/uploads/messages";
import { preparePhoto } from "@/features/uploads/shrink-image";
import { initials } from "@/features/catalog/presentation";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { useReturnFocus } from "@/components/ui/use-return-focus";
import { feedMessages, type FeedMessages } from "./messages";
import {
  MAX_OFFER_DAYS,
  MAX_POST_BODY,
  MIN_POST_TEXT,
  MAX_PHOTOS,
  addDays,
  israelToday,
  postMediaPath,
  type OwnPost,
} from "./schema";

type Photo = {
  key: string;
  id: string | null;
  preview: string;
  busy: boolean;
};
type ErrorName = keyof FeedMessages["errors"];
const DRAFT_KEY = "mesto-feed-draft";

const errorName = (value: unknown): ErrorName => {
  const known: ErrorName[] = [
    ...photoErrorCodes,
    "invalid",
    "links",
    "busy",
    "duplicate",
    "visible",
    "quota",
    "tooLarge",
    "signIn",
  ];
  return known.includes(value as ErrorName)
    ? (value as ErrorName)
    : "unavailable";
};

/**
 * "Write to the feed" dialog. Without `post` it publishes a new post; with
 * `post` it edits the text, end date and price of an existing one.
 */
/** "he" when the text has more Hebrew than Cyrillic letters. */
export function textLanguage(text: string, fallback: "ru" | "he") {
  const hebrew = text.match(/[\u0590-\u05FF]/g)?.length ?? 0;
  const cyrillic = text.match(/[\u0400-\u04FF]/g)?.length ?? 0;
  if (!hebrew && !cyrillic) return fallback;
  return hebrew > cyrillic ? "he" : "ru";
}

function readDraft(): { offer: boolean; body: string } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
    if (!saved || typeof saved.body !== "string") return null;
    return {
      offer: saved.offer === true,
      body: saved.body.slice(0, MAX_POST_BODY),
    };
  } catch {
    return null;
  }
}

export function PostComposer({
  locale,
  open,
  onClose,
  post,
  ownerQuery = "",
}: {
  locale: Locale;
  open: boolean;
  onClose: () => void;
  post?: OwnPost;
  ownerQuery?: string;
}) {
  const t = feedMessages[locale];
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const today = israelToday();
  // Mounted only while open, so the saved draft can be read on first render.
  const [draft] = useState(() => (post ? null : readDraft()));
  // One kind of post; "this is an offer" adds an end date and a price.
  const [offer, setOffer] = useState(
    post ? post.kind === "offer" : (draft?.offer ?? false),
  );
  const [body, setBody] = useState(post?.body ?? draft?.body ?? "");
  // The language is read from the text itself: Hebrew letters make it "he".
  const lang = post?.lang ?? textLanguage(body, locale);
  const [until, setUntil] = useState(post?.offerUntil ?? addDays(today, 14));
  const [price, setPrice] = useState(
    post?.offerPrice != null ? String(post.offerPrice / 100) : "",
  );
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<ErrorName | null>(null);
  const [sending, setSending] = useState(false);
  const nonce = useRef<string>("");
  useReturnFocus(open);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      nonce.current = crypto.randomUUID();
      element.showModal();
    }
    if (!open && element.open) element.close();
  }, [open]);

  // Keep the page behind the dialog still (iOS scrolls it otherwise).
  useEffect(() => {
    if (!open) return;
    const { body: page, documentElement: root } = document;
    const top = window.scrollY;
    const saved = [page.style.position, page.style.top, page.style.width];
    const savedOverflow = root.style.overflow;
    page.style.position = "fixed";
    page.style.top = `-${top}px`;
    page.style.width = "100%";
    root.style.overflow = "hidden";
    return () => {
      [page.style.position, page.style.top, page.style.width] = saved;
      root.style.overflow = savedOverflow;
      window.scrollTo(0, top);
    };
  }, [open]);

  // Unfinished text survives an accidental close or reload.
  useEffect(() => {
    if (post || !open) return;
    try {
      if (body.trim())
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ offer, body }));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* storage unavailable */
    }
  }, [body, offer, open, post]);

  const limit = MAX_PHOTOS;
  const uploading = photos.some((photo) => photo.busy);
  const ready = photos.filter((photo) => photo.id);
  const trimmed = body.trim();
  const photoCount = post ? post.media.length : ready.length;
  const valid =
    trimmed.length <= MAX_POST_BODY &&
    (trimmed.length >= MIN_POST_TEXT || photoCount > 0) &&
    photoCount <= limit &&
    (!offer || (until >= today && until <= addDays(today, MAX_OFFER_DAYS)));

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const room = limit - photos.length;
    const chosen = [...files].slice(0, Math.max(room, 0));
    const fresh = chosen.map((file) => ({
      key: crypto.randomUUID(),
      id: null,
      preview: URL.createObjectURL(file),
      busy: true,
      file,
    }));
    setPhotos((current) => [
      ...current,
      ...fresh.map(({ key, id, preview, busy }) => ({
        key,
        id,
        preview,
        busy,
      })),
    ]);
    for (const item of fresh) {
      let id: string | null = null;
      let problem: ErrorName | null = null;
      try {
        const prepared = await preparePhoto(item.file, { raw: true });
        if (!prepared.file) problem = errorName(prepared.error);
        else {
          const form = new FormData();
          form.append("file", prepared.file);
          const response = await fetch(`/api/feed/media${ownerQuery}`, {
            method: "POST",
            body: form,
          });
          const data = await response.json().catch(() => ({}));
          if (response.ok && typeof data.id === "string") id = data.id;
          // "busy" of a post means the daily limit; here the server is busy.
          else
            problem = data.error === "busy" ? "photo" : errorName(data.error);
        }
      } catch {
        problem = "unavailable";
      }
      if (problem) {
        setError(problem);
        URL.revokeObjectURL(item.preview);
        setPhotos((current) => current.filter((p) => p.key !== item.key));
      } else
        setPhotos((current) =>
          current.map((p) =>
            p.key === item.key ? { ...p, id, busy: false } : p,
          ),
        );
    }
  }

  // The text of a new post is kept as a draft; photos and edits are not.
  function requestClose() {
    if (sending) return;
    const question = post
      ? body !== post.body ||
        offer !== (post.kind === "offer") ||
        (offer &&
          (until !== (post.offerUntil ?? until) ||
            price !==
              (post.offerPrice != null ? String(post.offerPrice / 100) : "")))
        ? t.closeEditConfirm
        : null
      : photos.length
        ? t.closePhotosConfirm
        : null;
    if (!question || window.confirm(question)) onClose();
  }

  function removePhoto(key: string) {
    setPhotos((current) => {
      const photo = current.find((p) => p.key === key);
      if (photo) URL.revokeObjectURL(photo.preview);
      return current.filter((p) => p.key !== key);
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid || sending || uploading) return;
    setSending(true);
    setError(null);
    const priceValue = price.trim()
      ? Math.round(Number(price.replace(",", ".")) * 100)
      : null;
    if (
      priceValue !== null &&
      (!Number.isFinite(priceValue) || priceValue < 0)
    ) {
      setError("invalid");
      setSending(false);
      return;
    }
    try {
      const response = await fetch(`/api/feed/posts${ownerQuery}`, {
        method: post ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          post
            ? {
                id: post.id,
                body: trimmed,
                until: offer ? until : null,
                price: offer ? priceValue : null,
              }
            : {
                kind: offer ? "offer" : "news",
                lang,
                body: trimmed,
                media: ready.map((photo) => photo.id),
                until: offer ? until : null,
                price: offer ? priceValue : null,
                nonce: nonce.current,
              },
        ),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(errorName(data.error));
        return;
      }
      if (!post) {
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {
          /* storage unavailable */
        }
        photos.forEach((photo) => URL.revokeObjectURL(photo.preview));
        setPhotos([]);
        setBody("");
        setPrice("");
      }
      onClose();
      router.refresh();
    } catch {
      setError("unavailable");
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="feed-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        // The file picker inside sends its own "cancel", which bubbles here.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        requestClose();
      }}
    >
      <form onSubmit={submit} noValidate>
        <div className="feed-dialog-head">
          <h2 id={titleId}>{post ? t.editTitle : t.composerTitle}</h2>
          <button
            type="button"
            className="feed-dialog-close"
            aria-label={t.close}
            disabled={sending}
            onClick={requestClose}
          >
            ✕
          </button>
        </div>
        <label className="feed-field">
          <span className="sr-only">{t.composerTitle}</span>
          <textarea
            name="body"
            dir="auto"
            lang={lang}
            value={body}
            maxLength={MAX_POST_BODY}
            placeholder={t.placeholder}
            onChange={(event) => setBody(event.target.value)}
          />
          {/* Shown only near the limit. */}
          {trimmed.length > MAX_POST_BODY - 200 && (
            <span className="feed-counter" dir="ltr">
              {trimmed.length} / {MAX_POST_BODY}
            </span>
          )}
        </label>
        <div className="feed-field">
          <span>{t.photos}</span>
          {post ? (
            <>
              {post.media.length > 0 && (
                <div className="feed-uploads">
                  {post.media.map((photo) => (
                    <span key={photo.id} className="feed-upload">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={postMediaPath(photo.id, 480)} alt="" />
                    </span>
                  ))}
                </div>
              )}
              <span className="feed-hint">{t.photosFixed}</span>
            </>
          ) : (
            <>
              <div className="feed-uploads">
                {photos.map((photo, index) => (
                  <span
                    key={photo.key}
                    className="feed-upload"
                    data-busy={photo.busy ? "" : undefined}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.preview} alt={`${t.photos} ${index + 1}`} />
                    {!photo.busy && (
                      <button
                        type="button"
                        aria-label={t.removePhoto}
                        onClick={() => removePhoto(photo.key)}
                      >
                        ✕
                      </button>
                    )}
                  </span>
                ))}
                {photos.length < limit && (
                  <label className="feed-add-photo" aria-label={t.addPhoto}>
                    +
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.heic,.heif"
                      multiple
                      className="sr-only"
                      onChange={(event) => {
                        void addFiles(event.target.files);
                        event.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
              {uploading && <span className="feed-hint">{t.uploading}</span>}
            </>
          )}
        </div>
        <label className="feed-check">
          <input
            type="checkbox"
            name="offer"
            checked={offer}
            onChange={(event) => {
              setOffer(event.target.checked);
              setError(null);
            }}
          />
          <span>{t.offerToggle}</span>
        </label>
        {offer && (
          <div className="feed-row">
            <label className="feed-field">
              <span>{t.untilLabel}</span>
              <input
                type="date"
                name="until"
                required
                value={until}
                min={today}
                max={addDays(today, MAX_OFFER_DAYS)}
                onChange={(event) => setUntil(event.target.value)}
              />
            </label>
            <label className="feed-field">
              <span>{t.priceLabel}</span>
              <input
                type="text"
                name="price"
                inputMode="decimal"
                dir="ltr"
                value={price}
                onChange={(event) =>
                  setPrice(
                    event.target.value.replace(/[^\d.,]/g, "").slice(0, 9),
                  )
                }
              />
            </label>
          </div>
        )}
        {error && (
          <p className="feed-error" role="alert">
            {t.errors[error]}
          </p>
        )}
        <button
          type="submit"
          className="feed-submit"
          disabled={!valid || sending || uploading}
        >
          {sending ? t.publishing : post ? t.save : t.publish}
        </button>
      </form>
    </dialog>
  );
}

/**
 * The top of the master's wall, like a social network: their avatar and a
 * "What's new?" field that opens the composer; the camera starts a work post.
 */
export function WallComposer({
  locale,
  name,
  avatarUrl,
  ownerQuery = "",
}: {
  locale: Locale;
  name: string;
  avatarUrl: string | null;
  ownerQuery?: string;
}) {
  const t = feedMessages[locale];
  const [open, setOpen] = useState(false);
  return (
    <div className="feed-card feed-wall-composer">
      <span className="feed-avatar" aria-hidden="true">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" />
        ) : (
          initials(name || "M")
        )}
      </span>
      <button
        type="button"
        className="feed-wall-prompt"
        data-feed-write=""
        onClick={() => setOpen(true)}
      >
        {t.wallPrompt}
      </button>
      <button
        type="button"
        className="feed-wall-photo"
        aria-label={t.wallPhoto}
        title={t.wallPhoto}
        onClick={() => setOpen(true)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      </button>
      {open && (
        <PostComposer
          locale={locale}
          open
          onClose={() => setOpen(false)}
          ownerQuery={ownerQuery}
        />
      )}
    </div>
  );
}

/** The button on the master's own page that opens the composer. */
export function WriteToFeedButton({
  locale,
  ownerQuery = "",
}: {
  locale: Locale;
  ownerQuery?: string;
}) {
  const t = feedMessages[locale];
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="feed-write"
        data-feed-write=""
        onClick={() => setOpen(true)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" />
        </svg>
        {t.write}
      </button>
      {open && (
        <PostComposer
          locale={locale}
          open
          onClose={() => setOpen(false)}
          ownerQuery={ownerQuery}
        />
      )}
    </>
  );
}
