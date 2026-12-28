"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { PhotoTile } from "@/features/works/gallery";
import type { WorkItem } from "@/features/works/schema";
import { deleteAlbum } from "./actions";
import { AddPhotos } from "./add-photos";
import { AlbumDialog } from "./album-dialog";
import { DotsMenu } from "./dots-menu";
import { photoMessages } from "./messages";
import {
  MAX_ALBUMS,
  WALL_ALBUM,
  albumItems,
  photoPath,
  type PhotoCollections,
} from "./schema";
import type { PhotoOwner } from "./use-photo-changes";
import { goToPhotoPlace, usePhotoPlace } from "./use-photo-place";
import { PhotoViewer } from "./viewer";
import "./photos.css";

/** The «Мои работы» tab of a master's page: albums, then every photo. */
export function PhotoSection({
  locale,
  palette,
  works,
  collections,
  owner,
  pageUrl,
  subject,
}: {
  locale: Locale;
  palette: string;
  works: WorkItem[];
  collections: PhotoCollections;
  owner?: PhotoOwner;
  pageUrl: string | null;
  /** Name and category, for the photos' alternative text. */
  subject?: string;
}) {
  const t = photoMessages[locale];
  const router = useRouter();
  const place = usePhotoPlace();
  const root = useRef<HTMLElement>(null);
  // Opened with a tap here: closing goes back to the tab's own address.
  const pushed = useRef(false);
  const [dialog, setDialog] = useState<"create" | "rename" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const wall = {
    id: WALL_ALBUM,
    title: t.wall,
    items: collections.wall,
  };
  const albums = [
    ...collections.albums.map((album) => ({
      id: album.id,
      title: album.title,
      items: albumItems(album, works),
    })),
    ...(wall.items.length ? [wall] : []),
  ];
  const album = albums.find((entry) => entry.id === place.album) ?? null;
  const items = album ? album.items : works;
  const viewing = place.photo
    ? items.findIndex((item) => item.assetId === place.photo)
    : -1;
  const editable = owner && album && album.id !== WALL_ALBUM;

  function closePhoto() {
    const last = place.photo;
    if (pushed.current) window.history.back();
    else goToPhotoPlace({ album: place.album }, "replace");
    pushed.current = false;
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(`[data-photo="${last}"]`)
        ?.focus(),
    );
  }

  async function removeAlbum(id: string) {
    if (!window.confirm(t.deleteAlbumConfirm)) return;
    setError(null);
    const result = await deleteAlbum(locale, id).catch(() => null);
    if (!result?.ok) return setError(t.failed);
    goToPhotoPlace({ album: null }, "replace");
    router.refresh();
  }

  return (
    <section ref={root} className="photo-section" aria-label={t.title}>
      {album ? (
        <div className="photo-heading">
          <button
            type="button"
            className="photo-back"
            aria-label={t.back}
            title={t.back}
            onClick={() => goToPhotoPlace({ album: null })}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m14 5-7 7 7 7" />
            </svg>
          </button>
          <h2>
            <bdi>{album.title}</bdi> <span>{album.items.length}</span>
          </h2>
          {editable && (
            <DotsMenu
              label={t.albumActions}
              items={[
                { label: t.renameAlbum, onSelect: () => setDialog("rename") },
                {
                  label: t.deleteAlbum,
                  danger: true,
                  onSelect: () => void removeAlbum(album.id),
                },
              ]}
            />
          )}
        </div>
      ) : (
        <>
          {(owner || albums.length > 0) && (
            <div className="photo-heading">
              <h2>{t.albums}</h2>
              {owner && (
                <button
                  type="button"
                  className="photo-create"
                  disabled={
                    owner.revision < 1 ||
                    collections.albums.length >= MAX_ALBUMS
                  }
                  onClick={() => setDialog("create")}
                >
                  <span aria-hidden="true">+</span> {t.createAlbum}
                </button>
              )}
            </div>
          )}
          {albums.length > 0 && (
            <ul className="photo-albums">
              {albums.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    data-album={entry.id}
                    onClick={() => goToPhotoPlace({ album: entry.id })}
                  >
                    <span className="photo-album-cover">
                      {entry.items[0] ? (
                        <Image
                          src={withThumbWidth(
                            photoPath(
                              entry.items[0],
                              entry.items[0].kind === "video",
                            ),
                            480,
                          )}
                          alt=""
                          fill
                          sizes="(max-width: 640px) 50vw, 240px"
                          unoptimized
                        />
                      ) : (
                        <svg aria-hidden="true" viewBox="0 0 24 24">
                          <rect x="3" y="3" width="18" height="18" rx="3" />
                          <path d="m3 16 5-5 5 5 3-3 5 5M8 7h.01" />
                        </svg>
                      )}
                    </span>
                    <span className="photo-album-title">
                      <bdi>{entry.title}</bdi>
                    </span>
                    <span className="photo-album-count">
                      {entry.items.length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {(owner || works.length > 0) && (
            <div className="photo-heading">
              <h2>
                {t.allPhotos} <span>{works.length}</span>
              </h2>
            </div>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="photo-grid" data-layout="wall">
        {owner && album?.id !== WALL_ALBUM && (
          <AddPhotos
            key={album?.id ?? "all"}
            locale={locale}
            owner={owner}
            palette={palette}
            album={album?.id}
          />
        )}
        {items.map((item, i) => (
          <PhotoTile
            key={item.assetId}
            item={item}
            index={i}
            locale={locale}
            large
            eager={i < 6}
            subject={subject}
            onOpen={() => {
              pushed.current = true;
              goToPhotoPlace({ album: place.album, photo: item.assetId });
            }}
          />
        ))}
      </div>
      {viewing >= 0 && (
        <PhotoViewer
          items={items}
          locale={locale}
          index={viewing}
          owner={owner}
          pageUrl={pageUrl}
          onIndexChange={(next) =>
            goToPhotoPlace(
              { album: place.album, photo: items[next].assetId },
              "replace",
            )
          }
          onClose={closePhoto}
          onRemoved={() => {
            pushed.current = false;
            goToPhotoPlace({ album: place.album }, "replace");
          }}
        />
      )}
      {dialog && (
        <AlbumDialog
          locale={locale}
          palette={palette}
          album={dialog === "rename" && album ? album : undefined}
          onClose={(created) => {
            setDialog(null);
            if (created) goToPhotoPlace({ album: created });
          }}
        />
      )}
    </section>
  );
}
