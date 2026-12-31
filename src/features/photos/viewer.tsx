"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { shareProfile } from "@/features/profiles/sharing";
import type { WorkItem } from "@/features/works/schema";
import { DotsMenu, type DotsMenuItem } from "./dots-menu";
import { photoMessages } from "./messages";
import { MAX_CAPTION, WALL_ALBUM, photoShareUrl } from "./schema";
import { usePhotoChanges, type PhotoOwner } from "./use-photo-changes";
import "./photos.css";

// The viewer (Astryx Lightbox) loads on the first tap on a photo, or when the
// pointer rests on one, so pages without a tap never download it.
export const loadLightbox = () => import("@/features/works/lightbox");
const WorksLightbox = dynamic(loadLightbox, { ssr: false });

/** Full-screen photo viewer with a "⋯" menu for the photo on screen. */
export function PhotoViewer({
  items,
  locale,
  index,
  owner,
  pageUrl,
  onIndexChange,
  onClose,
  onRemoved = onClose,
}: {
  items: WorkItem[];
  locale: Locale;
  index: number;
  owner?: PhotoOwner;
  pageUrl: string | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onRemoved?: () => void;
}) {
  const item = items[index];
  return (
    <WorksLightbox
      items={items}
      locale={locale}
      index={index}
      onIndexChange={onIndexChange}
      onClose={onClose}
    >
      {(owner || pageUrl) && (
        <PhotoActions
          key={item.assetId}
          item={item}
          locale={locale}
          owner={owner}
          pageUrl={pageUrl}
          onRemoved={onRemoved}
        />
      )}
    </WorksLightbox>
  );
}

function PhotoActions({
  item,
  locale,
  owner,
  pageUrl,
  onRemoved,
}: {
  item: WorkItem;
  locale: Locale;
  owner?: PhotoOwner;
  pageUrl: string | null;
  onRemoved: () => void;
}) {
  const t = photoMessages[locale];
  const changes = usePhotoChanges(locale, owner);
  const [panel, setPanel] = useState<"caption" | "album" | null>(null);
  const [caption, setCaption] = useState(item.caption);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const wall = item.source === WALL_ALBUM;
  const album =
    owner?.albums.find((entry) => entry.photos.includes(item.assetId))?.id ??
    null;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function run(action: () => Promise<string | null>, done: () => void) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const error = await action();
    setBusy(false);
    if (error) setNotice(error);
    else done();
  }

  const menu: DotsMenuItem[] = [];
  if (pageUrl)
    menu.push({
      label: t.share,
      onSelect: async () => {
        const url = photoShareUrl(pageUrl, item);
        const result = await shareProfile(url, item.caption || t.photo, {
          share: navigator.share?.bind(navigator),
          clipboard: navigator.clipboard,
        });
        if (result === "copied") setNotice(t.copied);
        else if (result === "manual") setNotice(url);
      },
    });
  if (owner) {
    menu.push({
      label: t.editCaption,
      onSelect: () => {
        setCaption(item.caption);
        setPanel("caption");
      },
    });
    if (!wall && owner.albums.length)
      menu.push({ label: t.toAlbum, onSelect: () => setPanel("album") });
    menu.push({
      label: t.remove,
      danger: true,
      onSelect: () => {
        const question = wall
          ? t.removeWall
          : item.kind === "video"
            ? t.removeVideo
            : t.removePhoto;
        if (window.confirm(question))
          void run(() => changes.remove(item), onRemoved);
      },
    });
  }

  return (
    <div
      className="photo-actions"
      aria-busy={busy}
      onKeyDown={(event) => {
        if (!panel || event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        setPanel(null);
      }}
    >
      <DotsMenu label={t.actions} items={menu} />
      {panel && (
        <div
          className="photo-panel"
          role="group"
          aria-label={panel === "caption" ? t.editCaption : t.toAlbum}
        >
          {panel === "caption" ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void run(
                  () => changes.saveCaption(item, caption),
                  // The page may show the new text before this is done, and
                  // the owner may already have opened the album list.
                  () => setPanel((open) => (open === "caption" ? null : open)),
                );
              }}
            >
              <label>
                {t.caption}
                <textarea
                  autoFocus
                  rows={3}
                  dir="auto"
                  maxLength={MAX_CAPTION}
                  value={caption}
                  disabled={busy}
                  onChange={(event) => setCaption(event.target.value)}
                />
              </label>
              <div className="photo-panel-buttons">
                <Button type="submit" disabled={busy}>
                  {busy ? t.saving : t.save}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setPanel(null)}
                >
                  {t.cancel}
                </Button>
              </div>
            </form>
          ) : (
            <>
              <div className="photo-panel-heading">
                <strong>{t.toAlbum}</strong>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPanel(null)}
                >
                  {t.cancel}
                </Button>
              </div>
              <ul>
                {[{ id: null, title: t.noAlbum }, ...(owner?.albums ?? [])].map(
                  (entry) => (
                    <li key={entry.id ?? "none"}>
                      <button
                        type="button"
                        aria-pressed={entry.id === album}
                        disabled={busy}
                        onClick={() =>
                          void run(
                            () => changes.move(item, entry.id),
                            () =>
                              setPanel((open) =>
                                open === "album" ? null : open,
                              ),
                          )
                        }
                      >
                        <bdi>{entry.title}</bdi>
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </>
          )}
        </div>
      )}
      <p role="status" aria-live="polite" className="photo-notice">
        {notice}
      </p>
    </div>
  );
}
