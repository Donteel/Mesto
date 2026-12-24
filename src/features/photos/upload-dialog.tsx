"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { syncPublicRevision } from "@/features/profiles/owner-controls";
import {
  MAX_WORK_PHOTO_BYTES,
  workFileType,
} from "@/features/works/photo-limits";
import { preparePhoto } from "@/features/uploads/shrink-image";
import { MAX_VIDEO_BYTES } from "@/features/works/schema";
import { sendWorkForm } from "@/features/works/upload";
import { photoError, photoMessages } from "./messages";
import { MAX_CAPTION } from "./schema";
import type { PhotoOwner } from "./use-photo-changes";

type Row = {
  id: string;
  file: File;
  preview: string;
  video: boolean;
  caption: string;
  broken?: boolean;
  error?: string;
};

// The server prepares one file at a time; somebody else's upload may be in
// progress, so a busy answer is worth a short wait.
const BUSY_RETRIES = 5;
const BUSY_WAIT_MS = 2000;

/**
 * Photos and videos chosen on the owner's page, each with its own description,
 * before they go up. Files that fail stay in the list with the reason.
 */
export function UploadDialog({
  locale,
  owner,
  palette,
  files,
  album,
  onClose,
}: {
  locale: Locale;
  owner: PhotoOwner;
  palette: string;
  files: File[];
  album?: string;
  onClose: (result: "saved" | "notPublic" | "cancelled") => void;
}) {
  const t = photoMessages[locale];
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [target, setTarget] = useState(album ?? "");
  const [progress, setProgress] = useState<{
    current: number;
    total: number;
    share: number;
  } | null>(null);
  const revision = useRef(owner.revision);
  const busy = progress !== null;

  useEffect(() => {
    const next = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      preview: URL.createObjectURL(file),
      video: workFileType(file).startsWith("video/"),
      caption: "",
    }));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URLs must be made and revoked together
    setRows(next);
    return () => {
      for (const row of next) URL.revokeObjectURL(row.preview);
    };
  }, [files]);

  const patch = (id: string, change: Partial<Row>) =>
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...change } : row)),
    );

  function drop(id: string) {
    if (rows.length === 1) onClose("cancelled");
    else setRows((current) => current.filter((row) => row.id !== id));
  }

  async function send(
    row: Row,
    file: File,
    onProgress: (share: number) => void,
  ) {
    for (let attempt = 0; ; attempt++) {
      const form = new FormData();
      form.set("revision", String(revision.current));
      form.set("caption", row.caption);
      if (target) form.set("albumId", target);
      form.set("file", file);
      const reply = await sendWorkForm("/api/works", "POST", form, onProgress);
      if (reply.data.error !== "busy" || attempt >= BUSY_RETRIES) return reply;
      await new Promise((resolve) => setTimeout(resolve, BUSY_WAIT_MS));
    }
  }

  async function upload() {
    if (busy || !rows.length) return;
    const total = rows.length;
    let added = 0;
    let failed = 0;
    let stopped = false;
    for (const [index, row] of rows.entries()) {
      setProgress({ current: index + 1, total, share: 0 });
      // Phone photos are made smaller here, which also makes HEIC readable.
      const ready = row.video
        ? { file: row.file }
        : await preparePhoto(row.file, { raw: true });
      const limit = row.video ? MAX_VIDEO_BYTES : MAX_WORK_PHOTO_BYTES;
      let error: string | null = null;
      if (!ready.file) error = photoError(t, ready.error);
      else if (ready.file.size > limit)
        error = photoError(t, "tooLarge", row.video);
      else
        try {
          const { status, data } = await send(row, ready.file, (share) =>
            setProgress({ current: index + 1, total, share }),
          );
          if (status >= 200 && status <= 299 && data.revision) {
            revision.current = data.revision;
            added++;
            setRows((current) =>
              current.filter((entry) => entry.id !== row.id),
            );
          } else {
            error = photoError(t, data.error, row.video);
            // The next file would fail the same way.
            stopped = [401, 403, 409, 429, 503].includes(status);
          }
        } catch {
          error = t.failed;
          stopped = true;
        }
      if (error) {
        failed++;
        patch(row.id, { error });
      }
      if (stopped) break;
    }
    let live = true;
    if (added) {
      const synced = await syncPublicRevision(
        locale,
        owner,
        "catalog",
        revision.current,
      );
      if (synced === null) live = false;
      else revision.current = synced;
    }
    setProgress(null);
    if (added) router.refresh();
    if (!failed) onClose(live ? "saved" : "notPublic");
  }

  const percent = progress
    ? Math.round(
        ((progress.current - 1 + progress.share) / progress.total) * 100,
      )
    : 0;
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (open || busy) return;
        const typed = rows.some((row) => row.caption.trim());
        if (!typed || window.confirm(t.closeConfirm)) onClose("cancelled");
      }}
      disablePointerDismissal
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <Dialog.Popup
            data-palette={palette}
            dir={locale === "he" ? "rtl" : "ltr"}
            className="photo-upload rounded-3xl border border-border bg-surface text-foreground shadow-xl"
          >
            <div className="photo-upload-head">
              <Dialog.Title className="text-xl font-semibold">
                {t.newPhotos}
              </Dialog.Title>
              <Dialog.Close
                aria-label={t.close}
                disabled={busy}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border hover:bg-primary/5 disabled:opacity-40"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </Dialog.Close>
            </div>
            <ul className="photo-upload-list">
              {rows.map((row) => (
                <li key={row.id}>
                  <span className="photo-upload-thumb">
                    {row.video || row.broken ? (
                      <span>{row.video ? t.video : row.file.name}</span>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={row.preview}
                        alt=""
                        onError={() => patch(row.id, { broken: true })}
                      />
                    )}
                  </span>
                  <div>
                    <textarea
                      rows={3}
                      dir="auto"
                      maxLength={MAX_CAPTION}
                      placeholder={t.caption}
                      aria-label={`${t.caption}: ${row.file.name}`}
                      value={row.caption}
                      disabled={busy}
                      onChange={(event) =>
                        patch(row.id, { caption: event.target.value })
                      }
                    />
                    {row.error && (
                      <p role="alert" className="text-sm text-danger">
                        {row.error}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="photo-upload-drop"
                    aria-label={`${t.drop}: ${row.file.name}`}
                    title={t.drop}
                    disabled={busy}
                    onClick={() => drop(row.id)}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
            <div className="photo-upload-foot">
              {!album && owner.albums.length > 0 && (
                <label>
                  <span>{t.album}</span>
                  <select
                    value={target}
                    disabled={busy}
                    onChange={(event) => setTarget(event.target.value)}
                  >
                    <option value="">{t.noAlbum}</option>
                    {owner.albums.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {progress && (
                <div
                  className="photo-upload-progress"
                  role="progressbar"
                  aria-label={t.uploading}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                >
                  <span style={{ width: `${percent}%` }} />
                </div>
              )}
              <Button
                type="button"
                size="lg"
                className="w-full"
                disabled={busy}
                onClick={() => void upload()}
              >
                {progress
                  ? progress.share >= 1
                    ? `${t.processing} ${progress.current}/${progress.total}`
                    : `${t.uploading} ${progress.current}/${progress.total}`
                  : `${t.upload} (${rows.length})`}
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
