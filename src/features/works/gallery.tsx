"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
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
}: {
  item: WorkItem;
  locale: Locale;
  compact?: boolean;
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
            compact ? 192 : 480,
          )}
          alt=""
          fill
          sizes={compact ? "64px" : "(max-width: 640px) 34vw, 200px"}
          unoptimized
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
  palette,
  layout = "grid",
}: {
  items: WorkItem[];
  locale: Locale;
  action?: ReactNode;
  palette?: string;
  layout?: "grid" | "strip";
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(
    null,
  );
  const rtl = locale === "he";
  const t =
    locale === "ru"
      ? {
          title: "Мои работы",
          open: "Открыть альбом",
          album: "Альбом",
          all: "Все",
          close: "Закрыть альбом",
          previous: "Предыдущая работа",
          next: "Следующая работа",
          work: "Работа",
          photo: "Фото работы",
          video: "Видео работы",
          photos: "фото",
          videos: "видео",
          failed: "Не удалось загрузить материал.",
          original: "Открыть оригинал",
          loading: "Загружаем работу…",
          hint: "Фото и видео специалиста",
        }
      : {
          title: "העבודות שלי",
          open: "פתיחת האלבום",
          album: "אלבום",
          all: "הכל",
          close: "סגירת האלבום",
          previous: "העבודה הקודמת",
          next: "העבודה הבאה",
          work: "עבודה",
          photo: "תמונת עבודה",
          video: "סרטון עבודה",
          photos: "תמונות",
          videos: "סרטונים",
          failed: "לא ניתן לטעון את החומר.",
          original: "פתיחת המקור",
          loading: "טוענים את העבודה…",
          hint: "תמונות וסרטונים של איש המקצוע",
        };
  if (!items.length) return null;
  const active = items[Math.min(index, items.length - 1)];
  const videos = items.filter((item) => item.kind === "video").length;
  const counts = [
    items.length > videos ? `${items.length - videos} ${t.photos}` : null,
    videos ? `${videos} ${t.videos}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const move = (step: number) =>
    setIndex((current) =>
      Math.max(0, Math.min(items.length - 1, current + step)),
    );
  const label = (item: WorkItem, i: number) =>
    `${t.work} ${i + 1}${item.caption ? `: ${item.caption}` : ""}`;
  return (
    <section className={styles.album} data-layout={layout} aria-label={t.title}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        {layout === "strip" ? (
          <>
            <div className={styles.stripHeading}>
              <h2>{t.title}</h2>
              <div className={styles.actions}>
                {action}
                <Dialog.Trigger
                  className={styles.open}
                  aria-label={t.open}
                  onClick={() => setIndex(0)}
                >
                  {t.all} {items.length}
                  <Icon kind={rtl ? "previous" : "next"} />
                </Dialog.Trigger>
              </div>
            </div>
            <div className={styles.strip}>
              {items.slice(0, STRIP_LIMIT).map((item, i) => (
                <Dialog.Trigger
                  key={item.assetId}
                  className={styles.stripTile}
                  aria-label={`${t.open}: ${label(item, i)}`}
                  onClick={() => setIndex(i)}
                >
                  <Preview item={item} locale={locale} />
                </Dialog.Trigger>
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
                <Dialog.Trigger
                  className={styles.open}
                  aria-label={t.open}
                  onClick={() => setIndex(0)}
                >
                  {t.album}
                  <Icon kind={rtl ? "previous" : "next"} />
                </Dialog.Trigger>
              </div>
            </div>
            <div className={styles.cover}>
              {items.slice(0, COVER_LIMIT).map((item, i) => (
                <Dialog.Trigger
                  key={item.assetId}
                  className={styles.tile}
                  data-wide-only={i >= COVER_LIMIT_PHONE ? "" : undefined}
                  aria-label={`${t.open}: ${label(item, i)}`}
                  onClick={() => setIndex(i)}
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
                </Dialog.Trigger>
              ))}
            </div>
          </>
        )}
        <Dialog.Portal>
          <Dialog.Backdrop className={styles.backdrop} />
          <Dialog.Viewport className={styles.viewport}>
            <Dialog.Popup
              data-palette={palette}
              className={`${styles.popup} profile-skin`}
              dir={rtl ? "rtl" : "ltr"}
              onKeyDown={(event) => {
                if (
                  event.target instanceof HTMLVideoElement ||
                  event.altKey ||
                  event.ctrlKey ||
                  event.metaKey
                )
                  return;
                if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                  event.preventDefault();
                  move((event.key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1));
                }
              }}
            >
              <div className={styles.toolbar}>
                <Dialog.Title>{t.title}</Dialog.Title>
                <span aria-live="polite" aria-atomic="true">
                  {Math.min(index + 1, items.length)} / {items.length}
                </span>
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
              <div
                className={styles.stage}
                onPointerDown={(event) => {
                  if (event.pointerType === "touch" && active.kind === "image")
                    setTouchStart({ x: event.clientX, y: event.clientY });
                }}
                onPointerCancel={() => setTouchStart(null)}
                onPointerUp={(event) => {
                  if (touchStart) {
                    const dx = event.clientX - touchStart.x;
                    const dy = event.clientY - touchStart.y;
                    if (Math.abs(dx) > 60 && Math.abs(dy) < 50)
                      move((dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
                    setTouchStart(null);
                  }
                }}
              >
                {failed === active.assetId ? (
                  <p className={styles.failure} role="status">
                    {t.failed}
                    <a
                      href={workMediaPath(active.assetId)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t.original}
                    </a>
                  </p>
                ) : active.kind === "video" ? (
                  <video
                    key={active.assetId}
                    controls
                    playsInline
                    preload="metadata"
                    poster={workMediaPath(active.assetId, true)}
                    src={workMediaPath(active.assetId)}
                    aria-label={active.caption || t.video}
                    onLoadedMetadata={() => setLoaded(active.assetId)}
                    onError={() => setFailed(active.assetId)}
                  />
                ) : (
                  <Image
                    key={active.assetId}
                    src={workMediaPath(active.assetId)}
                    alt={active.caption || t.photo}
                    width={active.width}
                    height={active.height}
                    unoptimized
                    onLoad={() => setLoaded(active.assetId)}
                    onError={() => setFailed(active.assetId)}
                  />
                )}
                {loaded !== active.assetId && failed !== active.assetId && (
                  <span className={styles.loading} role="status">
                    {t.loading}
                  </span>
                )}
              </div>
              <div className={styles.navigation}>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={t.previous}
                  disabled={index === 0}
                  onClick={() => move(-1)}
                >
                  <Icon kind={rtl ? "next" : "previous"} />
                </button>
                <p dir="auto">
                  {active.caption ||
                    `${active.kind === "video" ? t.video : t.photo} ${index + 1}`}
                </p>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={t.next}
                  disabled={index >= items.length - 1}
                  onClick={() => move(1)}
                >
                  <Icon kind={rtl ? "previous" : "next"} />
                </button>
              </div>
              {items.length > 1 && (
                <div className={styles.thumbnails} aria-label={t.title}>
                  {items.map((item, i) => (
                    <button
                      key={item.assetId}
                      type="button"
                      className={styles.thumbnail}
                      aria-label={label(item, i)}
                      aria-current={i === index ? "true" : undefined}
                      onClick={() => setIndex(i)}
                    >
                      <Preview item={item} locale={locale} compact />
                    </button>
                  ))}
                </div>
              )}
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
