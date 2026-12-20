"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import type { Locale } from "@/i18n/config";
import { workMediaPath, type WorkItem } from "./schema";
import styles from "./gallery.module.css";
import { withThumbWidth } from "@/features/uploads/thumb-width";

// Phones show two rows of three tiles, wider screens two rows of four.
const COVER_LIMIT = 8;
const COVER_LIMIT_PHONE = 6;
// The public profile strip scrolls sideways, so it can show more at once.
const STRIP_LIMIT = 12;

// The viewer (Astryx Lightbox) loads on the first tap on a work, or when the
// pointer rests on one, so profiles without a tap never download it.
const loadLightbox = () => import("./lightbox");
const WorksLightbox = dynamic(loadLightbox, { ssr: false });

function Icon({
  kind,
}: {
  kind: "close" | "previous" | "next" | "play" | "image";
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === "image" ? (
        <>
          {" "}
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="m3 16 5-5 5 5 3-3 5 5M8 7h.01" />
        </>
      ) : kind === "close" ? (
        <path d="m6 6 12 12M18 6 6 18" />
      ) : kind === "play" ? (
        <path d="m9 5 11 7-11 7Z" />
      ) : (
        <path d={kind === "previous" ? "m14 5-7 7 7 7" : "m10 5 7 7-7 7"} />
      )}
    </svg>
  );
}

function Preview({
  item,
  locale,
  compact = false,
  large = false,
  eager = false,
}: {
  item: WorkItem;
  locale: Locale;
  compact?: boolean;
  large?: boolean;
  /** First tiles of a tab: load before the tab opens, no grey squares. */
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const unavailable =
    locale === "ru" ? "Превью недоступно" : "התצוגה המקדימה לא זמינה";
  return (
    <>
      {failed ? (
        <span
          className={styles.placeholder}
          role="img"
          aria-label={unavailable}
          data-preview-failed=""
        >
          <Icon kind="image" />
          {!compact && <span>{unavailable}</span>}
        </span>
      ) : (
        <Image
          src={withThumbWidth(
            workMediaPath(item.assetId, item.kind === "video"),
            compact ? 192 : large ? 960 : 480,
          )}
          alt=""
          fill
          sizes={
            compact
              ? "64px"
              : large
                ? "(max-width: 640px) 33vw, 340px"
                : "(max-width: 640px) 34vw, 200px"
          }
          unoptimized
          loading={eager ? "eager" : undefined}
          onError={() => setFailed(true)}
        />
      )}
      {!failed && item.kind === "video" && (
        <span className={styles.play}>
          <Icon kind="play" />
        </span>
      )}
    </>
  );
}

export function WorkGallery({
  items,
  locale,
  action,
  leading,
  palette,
  layout = "grid",
}: {
  items: WorkItem[];
  locale: Locale;
  action?: ReactNode;
  /** First tile of the strip, e.g. the owner's "add work" button. */
  leading?: ReactNode;
  palette?: string;
  /** "wall" lays every work out as large tiles, for the profile's works tab. */
  layout?: "grid" | "strip" | "wall";
}) {
  // The album dialog shows every work as large tiles; one work at a time
  // opens in the full-screen viewer.
  const [albumOpen, setAlbumOpen] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  // A work opened from the album returns to the album when the viewer closes.
  const fromAlbum = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const reopenedAt = useRef<number | null>(null);
  useEffect(() => {
    if (!albumOpen || reopenedAt.current === null) return;
    const i = reopenedAt.current;
    reopenedAt.current = null;
    const frame = requestAnimationFrame(() =>
      gridRef.current
        ?.querySelector<HTMLElement>(`[data-index="${i}"]`)
        ?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [albumOpen]);
  const rtl = locale === "he";
  const t =
    locale === "ru"
      ? {
          title: "Мои работы",
          open: "Открыть альбом",
          album: "Альбом",
          all: "Все",
          close: "Закрыть альбом",
          work: "Работа",
          photos: "фото",
          videos: "видео",
          hint: "Фото и видео специалиста",
          grid: "Все работы",
        }
      : {
          title: "העבודות שלי",
          open: "פתיחת האלבום",
          album: "אלבום",
          all: "הכול",
          close: "סגירת האלבום",
          work: "עבודה",
          photos: "תמונות",
          videos: "סרטונים",
          hint: "תמונות וסרטונים של איש המקצוע",
          grid: "כל העבודות",
        };
  if (!items.length) {
    if (!leading || layout === "grid") return null;
    if (layout === "wall")
      return (
        <section
          className={styles.album}
          data-layout={layout}
          aria-label={t.title}
        >
          <div className={styles.grid}>{leading}</div>
        </section>
      );
    return (
      <section
        className={styles.album}
        data-layout={layout}
        aria-label={t.title}
      >
        <div className={styles.stripHeading}>
          <h2>{t.title}</h2>
          {action && <div className={styles.actions}>{action}</div>}
        </div>
        <div className={styles.strip}>{leading}</div>
      </section>
    );
  }
  const videos = items.filter((item) => item.kind === "video").length;
  const counts = [
    items.length > videos ? `${items.length - videos} ${t.photos}` : null,
    videos ? `${videos} ${t.videos}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const label = (item: WorkItem, i: number) =>
    `${t.work} ${i + 1}${item.caption ? `: ${item.caption}` : ""}`;
  const openWork = (i: number, target: HTMLElement, album = false) => {
    fromAlbum.current = album;
    if (!album) opener.current = target;
    setAlbumOpen(false);
    setViewing(i);
  };
  // The album button opens the large grid; a single work has nothing to pick.
  const openAlbum = (target: HTMLElement) => {
    if (items.length > 1) setAlbumOpen(true);
    else openWork(0, target);
  };
  const closeViewer = () => {
    const last = viewing ?? 0;
    setViewing(null);
    if (fromAlbum.current) {
      reopenedAt.current = last;
      setAlbumOpen(true);
    } else opener.current?.focus();
  };
  const tileProps = (i: number) => ({
    type: "button" as const,
    "aria-label": `${t.open}: ${label(items[i], i)}`,
    onPointerEnter: () => void loadLightbox(),
    onClick: (event: React.MouseEvent<HTMLButtonElement>) =>
      openWork(i, event.currentTarget),
  });
  const albumButton = (
    <button
      type="button"
      className={styles.open}
      aria-label={t.open}
      onPointerEnter={() => void loadLightbox()}
      onClick={(event) => openAlbum(event.currentTarget)}
    >
      {layout === "strip" ? `${t.all} · ${items.length}` : t.album}
      <Icon kind={rtl ? "previous" : "next"} />
    </button>
  );
  return (
    <section className={styles.album} data-layout={layout} aria-label={t.title}>
      {layout === "wall" ? (
        <div className={styles.grid}>
          {leading}
          {items.map((item, i) => (
            <button
              key={item.assetId}
              className={styles.gridTile}
              {...tileProps(i)}
            >
              <Preview item={item} locale={locale} large eager={i < 6} />
            </button>
          ))}
        </div>
      ) : layout === "strip" ? (
        <>
          <div className={styles.stripHeading}>
            <h2>{t.title}</h2>
            <div className={styles.actions}>
              {action}
              {albumButton}
            </div>
          </div>
          <div className={styles.strip}>
            {leading}
            {items.slice(0, STRIP_LIMIT).map((item, i) => (
              <button
                key={item.assetId}
                className={styles.stripTile}
                {...tileProps(i)}
              >
                <Preview item={item} locale={locale} />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className={styles.heading}>
            <div>
              <h2>{t.title}</h2>
              <p>{counts}</p>
            </div>
            <div className={styles.actions}>
              {action}
              {albumButton}
            </div>
          </div>
          <div className={styles.cover}>
            {items.slice(0, COVER_LIMIT).map((item, i) => (
              <button
                key={item.assetId}
                className={styles.tile}
                data-wide-only={i >= COVER_LIMIT_PHONE ? "" : undefined}
                {...tileProps(i)}
              >
                <Preview item={item} locale={locale} />
                {[COVER_LIMIT_PHONE, COVER_LIMIT].map(
                  (limit) =>
                    i === limit - 1 &&
                    items.length > limit && (
                      <span
                        key={limit}
                        className={styles.more}
                        data-limit={limit === COVER_LIMIT ? "wide" : "phone"}
                        aria-hidden="true"
                      >
                        +{items.length - limit}
                      </span>
                    ),
                )}
              </button>
            ))}
          </div>
        </>
      )}
      <Dialog.Root open={albumOpen} onOpenChange={setAlbumOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className={styles.backdrop} />
          <Dialog.Viewport className={styles.viewport}>
            <Dialog.Popup
              data-palette={palette}
              className={`${styles.popup} profile-skin`}
              data-view="grid"
              dir={rtl ? "rtl" : "ltr"}
            >
              <div className={styles.toolbar}>
                <Dialog.Title>{t.title}</Dialog.Title>
                <span data-counts="">{counts}</span>
                <Dialog.Close
                  className={styles.iconButton}
                  aria-label={t.close}
                >
                  <Icon kind="close" />
                </Dialog.Close>
              </div>
              <Dialog.Description className="sr-only">
                {t.hint}
              </Dialog.Description>
              <div ref={gridRef} className={styles.grid} aria-label={t.grid}>
                {items.map((item, i) => (
                  <button
                    key={item.assetId}
                    type="button"
                    data-index={i}
                    className={styles.gridTile}
                    aria-label={label(item, i)}
                    onPointerEnter={() => void loadLightbox()}
                    onClick={(event) => openWork(i, event.currentTarget, true)}
                  >
                    <Preview item={item} locale={locale} large />
                  </button>
                ))}
              </div>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
      {viewing !== null && (
        <WorksLightbox
          items={items}
          locale={locale}
          index={viewing}
          onIndexChange={setViewing}
          onClose={closeViewer}
        />
      )}
    </section>
  );
}
