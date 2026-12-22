"use client";
import { imageAccept, shrinkImage } from "@/features/uploads/shrink-image";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { saveProfileSection } from "./section-actions";
import { AvatarCropDialog } from "./avatar-crop-dialog";
import type { AvatarCrop } from "./avatar-crop";
import { profileMessages } from "./messages";
import {
  MAX_WORK_PHOTO_BYTES,
  isWorkPhoto,
  workFileType,
} from "@/features/works/photo-limits";
import {
  MAX_VIDEO_BYTES,
  MAX_VIDEOS,
  MAX_WORKS,
} from "@/features/works/schema";

/**
 * Saved values the owner's page already shows. Uploads change the draft only;
 * a visible profile copies them to the public page through the same section
 * Save the settings use, with these unchanged values.
 */
export type OwnerSnapshot = {
  published: boolean;
  revision: number;
  slug: string;
  displayName: string;
  description: string;
  themeColor: string;
  categoryCode: string;
};

const text = {
  ru: {
    changeCover: "Изменить обложку",
    addCover: "Добавить обложку",
    changePhoto: "Изменить фото профиля",
    addWork: "Добавить",
    addWorkLabel: "Добавить фото или видео работы",
    uploading: "Загружаем…",
    limit: "Можно до 12 работ, из них до 3 видео.",
    tooLarge: "Файл слишком большой.",
    failed: "Не удалось загрузить. Попробуйте ещё раз.",
    conflict: "Профиль изменился в другой вкладке. Обновите страницу.",
    notPublic:
      "Сохранено, но не попало на публичную страницу. Откройте настройки профиля и сохраните раздел.",
  },
  he: {
    changeCover: "שינוי תמונת נושא",
    addCover: "הוספת תמונת נושא",
    changePhoto: "שינוי תמונת הפרופיל",
    addWork: "הוספה",
    addWorkLabel: "הוספת תמונה או סרטון של עבודה",
    uploading: "מעלים…",
    limit: "אפשר עד 12 עבודות, מתוכן עד 3 סרטונים.",
    tooLarge: "הקובץ גדול מדי.",
    failed: "ההעלאה נכשלה. נסו שוב.",
    conflict: "הפרופיל השתנה בלשונית אחרת. רעננו את הדף.",
    notPublic:
      "נשמר, אך לא עודכן בדף הציבורי. פתחו את הגדרות הפרופיל ושמרו את האזור.",
  },
} as const;

export async function syncPublic(
  locale: Locale,
  owner: OwnerSnapshot,
  section: "appearance" | "catalog",
  revision: number,
) {
  if (!owner.published) return true;
  const form = new FormData();
  form.set("section", section);
  form.set("revision", String(revision));
  if (section === "appearance") {
    form.set("slug", owner.slug);
    form.set("displayName", owner.displayName);
    form.set("description", owner.description);
    form.set("themeColor", owner.themeColor);
  } else form.set("categoryCode", owner.categoryCode);
  try {
    const result = await saveProfileSection(locale, { status: "idle" }, form);
    return result.status === "saved";
  } catch {
    return false;
  }
}

function Notice({ message }: { message: string | null }) {
  return (
    <span role="status" aria-live="polite" className="owner-notice">
      {message}
    </span>
  );
}

const camera = (
  <svg aria-hidden="true" viewBox="0 0 24 24">
    <path d="M4 7h3l2-3h6l2 3h3v12H4Z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);

/** Camera button on the cover or avatar: pick, crop, save, done. */
export function OwnerImageButton({
  kind,
  locale,
  owner,
  hasImage,
}: {
  kind: "avatar" | "cover";
  locale: Locale;
  owner: OwnerSnapshot;
  hasImage: boolean;
}) {
  const t = text[locale];
  const p = profileMessages[locale];
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<{ file: File; url: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const label =
    kind === "avatar" ? t.changePhoto : hasImage ? t.changeCover : t.addCover;

  async function pick(original?: File) {
    if (!original) return;
    setNotice(null);
    const file = await shrinkImage(original);
    if (!file)
      return setNotice(
        original.size > 5 * 1024 * 1024 ? p.tooLarge : p.invalidFile,
      );
    setError(null);
    setSelected({ file, url: URL.createObjectURL(file) });
  }
  function close() {
    if (selected) URL.revokeObjectURL(selected.url);
    setSelected(null);
    setError(null);
  }
  async function save(crop: AvatarCrop) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("file", selected.file);
      body.set("kind", kind);
      body.set("revision", String(owner.revision));
      body.set("crop", JSON.stringify(crop));
      const response = await fetch("/api/images", { method: "POST", body });
      const data: { error?: string; revision?: number } = await response
        .json()
        .catch(() => ({}));
      if (!response.ok || !data.revision) {
        const code = data.error as keyof typeof p | undefined;
        setError(
          code === "conflict"
            ? t.conflict
            : code && code in p && typeof p[code] === "string"
              ? (p[code] as string)
              : t.failed,
        );
        return;
      }
      const synced = await syncPublic(
        locale,
        owner,
        "appearance",
        data.revision,
      );
      close();
      if (!synced) setNotice(t.notPublic);
      router.refresh();
    } catch {
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={
          kind === "avatar" ? "owner-avatar-button" : "owner-cover-button"
        }
        aria-label={label}
        title={label}
        disabled={busy || owner.revision < 1}
        onClick={() => input.current?.click()}
      >
        {camera}
        {kind === "cover" && <span>{label}</span>}
      </button>
      <input
        ref={input}
        type="file"
        accept={imageAccept}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <Notice message={notice} />
      {selected &&
        createPortal(
          <AvatarCropDialog
            kind={kind}
            locale={locale}
            url={selected.url}
            busy={busy}
            error={error}
            onClose={close}
            onSave={save}
          />,
          document.body,
        )}
    </>
  );
}

/** First tile of "My works": choose photos or videos, they appear at once. */
export function OwnerAddWorks({
  locale,
  owner,
  works,
  videos,
}: {
  locale: Locale;
  owner: OwnerSnapshot;
  works: number;
  videos: number;
}) {
  const t = text[locale];
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function upload(files: File[]) {
    if (!files.length || busy) return;
    const newVideos = files.filter((file) =>
      workFileType(file).startsWith("video/"),
    ).length;
    if (works + files.length > MAX_WORKS || videos + newVideos > MAX_VIDEOS)
      return setNotice(t.limit);
    setBusy(true);
    setNotice(t.uploading);
    let revision = owner.revision;
    let added = 0;
    let failure: string | null = null;
    try {
      for (const file of files) {
        const mime = workFileType(file);
        if (
          file.size >
          (isWorkPhoto(mime) ? MAX_WORK_PHOTO_BYTES : MAX_VIDEO_BYTES)
        ) {
          failure = t.tooLarge;
          continue;
        }
        const form = new FormData();
        form.set("revision", String(revision));
        form.set("file", file);
        const response = await fetch("/api/works", {
          method: "POST",
          body: form,
        });
        const data: { error?: string; revision?: number } = await response
          .json()
          .catch(() => ({}));
        if (!response.ok || !data.revision) {
          failure =
            data.error === "conflict"
              ? t.conflict
              : data.error === "tooLarge"
                ? t.tooLarge
                : data.error === "limit"
                  ? t.limit
                  : t.failed;
          if ([401, 403, 409, 429, 503].includes(response.status)) break;
          continue;
        }
        revision = data.revision;
        added++;
      }
      if (added && !(await syncPublic(locale, owner, "catalog", revision)))
        failure = t.notPublic;
      setNotice(failure);
      if (added) router.refresh();
    } catch {
      setNotice(t.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="owner-add-work">
      <button
        type="button"
        aria-label={t.addWorkLabel}
        disabled={busy || owner.revision < 1 || works >= MAX_WORKS}
        onClick={() => input.current?.click()}
      >
        <span aria-hidden="true" className="owner-add-plus">
          +
        </span>
        <span>{busy ? t.uploading : t.addWork}</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,video/mp4,video/quicktime,video/webm"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => {
          upload([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <Notice message={busy ? null : notice} />
    </div>
  );
}
