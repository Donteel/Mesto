"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { feedMessages, type FeedMessages } from "./messages";
import {
  MAX_OFFER_DAYS,
  MAX_POST_BODY,
  MIN_TEXT_POST_BODY,
  POST_KINDS,
  addDays,
  israelToday,
  maxPhotos,
  postMediaPath,
  type OwnPost,
  type PostKind,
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
function readDraft(): { kind: PostKind; body: string } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
    if (!saved || typeof saved.body !== "string") return null;
    return {
      kind: POST_KINDS.includes(saved.kind) ? saved.kind : "work",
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
  const [kind, setKind] = useState<PostKind>(
    post && post.kind !== "joined" ? post.kind : (draft?.kind ?? "work"),
  );
  const [body, setBody] = useState(post?.body ?? draft?.body ?? "");
  const [lang, setLang] = useState<"ru" | "he">(post?.lang ?? locale);
  const [until, setUntil] = useState(post?.offerUntil ?? addDays(today, 14));
  const [price, setPrice] = useState(
    post?.offerPrice != null ? String(post.offerPrice / 100) : "",
  );
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<ErrorName | null>(null);
  const [sending, setSending] = useState(false);
  const nonce = useRef<string>("");

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      nonce.current = crypto.randomUUID();
      element.showModal();
    }
    if (!open && element.open) element.close();
  }, [open]);

  // Unfinished text survives an accidental close or reload.
  useEffect(() => {
    if (post || !open) return;
    try {
      if (body.trim())
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ kind, body }));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* storage unavailable */
    }
  }, [body, kind, open, post]);

  const limit = maxPhotos(kind);
  const uploading = photos.some((photo) => photo.busy);
  const ready = photos.filter((photo) => photo.id);
  const trimmed = body.trim();
  const valid =
    trimmed.length <= MAX_POST_BODY &&
    (post
      ? post.kind === "work" || trimmed.length >= MIN_TEXT_POST_BODY
      : kind === "work"
        ? ready.length >= 1 && ready.length <= limit
        : trimmed.length >= MIN_TEXT_POST_BODY && ready.length <= limit) &&
    (kind !== "offer" ||
      (until >= today && until <= addDays(today, MAX_OFFER_DAYS)));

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
      const form = new FormData();
      form.append("file", item.file);
      let id: string | null = null;
      let problem: ErrorName | null = null;
      try {
        const response = await fetch(`/api/feed/media${ownerQuery}`, {
          method: "POST",
          body: form,
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok && typeof data.id === "string") id = data.id;
        else
          problem =
            data.error === "invalidFile" ? "invalid" : errorName(data.error);
      } catch {
        problem = "unavailable";
      }
      if (problem) {
        setError(problem === "invalid" ? "invalid" : problem);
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
    const offer = (post ? post.kind : kind) === "offer";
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
                kind,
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

  const currentKind = post && post.kind !== "joined" ? post.kind : kind;
  return (
    <dialog
      ref={dialog}
      className="feed-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={onClose}
    >
      <form onSubmit={submit} noValidate>
        <div className="feed-dialog-head">
          <h2 id={titleId}>{post ? t.editTitle : t.composerTitle}</h2>
          <button
            type="button"
            className="feed-dialog-close"
            aria-label={t.close}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        {!post && (
          <div
            className="feed-tabs"
            role="radiogroup"
            aria-label={t.composerTitle}
          >
            {POST_KINDS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={kind === option}
                onClick={() => {
                  setKind(option);
                  setError(null);
                }}
              >
                {t.kindTabs[option]}
              </button>
            ))}
          </div>
        )}
        <label className="feed-field">
          <span className="sr-only">{t.composerTitle}</span>
          <textarea
            name="body"
            dir="auto"
            lang={lang}
            value={body}
            maxLength={MAX_POST_BODY}
            placeholder={t.placeholder[currentKind]}
            onChange={(event) => setBody(event.target.value)}
          />
          <span className="feed-counter" dir="ltr">
            {trimmed.length} / {MAX_POST_BODY}
          </span>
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
                      accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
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
              <span className="feed-hint">
                {uploading ? t.uploading : t.photoHint(limit)}
              </span>
            </>
          )}
        </div>
        {currentKind === "offer" && (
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
        {!post && (
          <label className="feed-field">
            <span>{t.langLabelField}</span>
            <select
              name="lang"
              value={lang}
              onChange={(event) =>
                setLang(event.target.value === "he" ? "he" : "ru")
              }
            >
              <option value="ru">{t.langNames.ru}</option>
              <option value="he">{t.langNames.he}</option>
            </select>
          </label>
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
        <p className="feed-hint">{t.rules}</p>
      </form>
    </dialog>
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
