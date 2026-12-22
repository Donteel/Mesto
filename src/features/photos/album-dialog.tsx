"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { saveAlbum } from "./actions";
import { photoMessages } from "./messages";
import { MAX_ALBUM_TITLE } from "./schema";

/** Name of a new album, or a new name for the given one. */
export function AlbumDialog({
  locale,
  palette,
  album,
  onClose,
}: {
  locale: Locale;
  palette: string;
  album?: { id: string; title: string };
  /** Gets the id of a newly created album. */
  onClose: (created?: string) => void;
}) {
  const t = photoMessages[locale];
  const router = useRouter();
  const [title, setTitle] = useState(album?.title ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy || !title.trim()) return;
    setBusy(true);
    setError(null);
    const result = await saveAlbum(locale, title, album?.id).catch(() => null);
    setBusy(false);
    if (!result?.ok)
      return setError(result?.error === "limit" ? t.albumLimit : t.failed);
    router.refresh();
    onClose(album ? undefined : result.id);
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-3">
          <Dialog.Popup
            data-palette={palette}
            dir={locale === "he" ? "rtl" : "ltr"}
            className="w-full max-w-md rounded-3xl border border-border bg-surface p-5 text-foreground shadow-xl sm:p-7"
          >
            <Dialog.Title className="text-xl font-semibold">
              {album ? t.renameAlbum : t.createAlbum}
            </Dialog.Title>
            <form
              className="mt-4 grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <label>
                {t.albumName}
                <input
                  autoFocus
                  dir="auto"
                  maxLength={MAX_ALBUM_TITLE}
                  value={title}
                  disabled={busy}
                  onChange={(event) => setTitle(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-primary"
                />
              </label>
              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}
              <div className="flex gap-2">
                <Button type="submit" disabled={busy || !title.trim()}>
                  {busy ? t.saving : t.save}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => onClose()}
                >
                  {t.cancel}
                </Button>
              </div>
            </form>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
