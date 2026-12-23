"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { MAX_VIDEOS, MAX_WORKS } from "@/features/works/schema";
import { workFileType } from "@/features/works/photo-limits";
import { SaveToast } from "@/components/ui/save-toast";
import { photoMessages } from "./messages";
import { UploadDialog } from "./upload-dialog";
import type { PhotoOwner } from "./use-photo-changes";
import "./photos.css";

/** "+" tile: choose photos or videos, describe each one, upload them. */
export function AddPhotos({
  locale,
  owner,
  palette,
  album,
}: {
  locale: Locale;
  owner: PhotoOwner;
  palette: string;
  /** Album that receives the photos; chosen in the dialog when left out. */
  album?: string;
}) {
  const t = photoMessages[locale];
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState(0);

  function pick(chosen: File[]) {
    if (!chosen.length) return;
    const videos = chosen.filter((file) =>
      workFileType(file).startsWith("video/"),
    ).length;
    if (
      owner.works + chosen.length > MAX_WORKS ||
      owner.videos + videos > MAX_VIDEOS
    )
      return setNotice(t.limit);
    setNotice(null);
    setFiles(chosen);
  }

  return (
    <div className="owner-add-work">
      <button
        type="button"
        aria-label={t.addLabel}
        disabled={owner.revision < 1 || owner.works >= MAX_WORKS}
        onClick={() => input.current?.click()}
      >
        <span aria-hidden="true" className="owner-add-plus">
          +
        </span>
        <span>{t.add}</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.heic,.heif,video/mp4,video/quicktime,video/webm"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => {
          pick([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <span role="status" aria-live="polite" className="owner-notice">
        {notice}
      </span>
      {files && (
        <UploadDialog
          locale={locale}
          owner={owner}
          palette={palette}
          files={files}
          album={album}
          onClose={(result) => {
            setFiles(null);
            if (result === "saved") setSavedCount((count) => count + 1);
            else if (result === "notPublic") setNotice(t.notPublic);
          }}
        />
      )}
      <SaveToast
        message={savedCount ? t.uploaded : null}
        trigger={savedCount}
      />
    </div>
  );
}
