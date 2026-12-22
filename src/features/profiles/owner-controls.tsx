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
    failed: "Не удалось загрузить. Попробуйте ещё раз.",
    conflict: "Профиль изменился в другой вкладке. Обновите страницу.",
    notPublic:
      "Сохранено, но не попало на публичную страницу. Откройте настройки профиля и сохраните раздел.",
  },
  he: {
    changeCover: "שינוי תמונת נושא",
    addCover: "הוספת תמונת נושא",
    changePhoto: "שינוי תמונת הפרופיל",
    failed: "ההעלאה נכשלה. נסו שוב.",
    conflict: "הפרופיל השתנה בלשונית אחרת. רעננו את הדף.",
    notPublic:
      "נשמר, אך לא עודכן בדף הציבורי. פתחו את הגדרות הפרופיל ושמרו את האזור.",
  },
} as const;

/** Returns the profile revision after the copy, or null when it failed. */
export async function syncPublicRevision(
  locale: Locale,
  owner: OwnerSnapshot,
  section: "appearance" | "catalog",
  revision: number,
): Promise<number | null> {
  if (!owner.published) return revision;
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
    return result.status === "saved" ? (result.revision ?? null) : null;
  } catch {
    return null;
  }
}

export async function syncPublic(
  ...args: Parameters<typeof syncPublicRevision>
) {
  return (await syncPublicRevision(...args)) !== null;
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
