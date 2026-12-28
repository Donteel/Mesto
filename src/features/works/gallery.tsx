"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { photoMessages } from "@/features/photos/messages";
import { photoPath } from "@/features/photos/schema";
import { PhotoViewer, loadLightbox } from "@/features/photos/viewer";
import type { PhotoOwner } from "@/features/photos/use-photo-changes";
import { ProfileTabLink } from "@/features/profiles/profile-tabs";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import type { WorkItem } from "./schema";
import styles from "./gallery.module.css";

// The strip scrolls sideways, so it can show more than fits at once.
const STRIP_LIMIT = 12;

function Icon({ kind }: { kind: "play" | "image" | "next" }) {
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
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="m3 16 5-5 5 5 3-3 5 5M8 7h.01" />
        </>
      ) : kind === "play" ? (
        <path d="m9 5 11 7-11 7Z" />
      ) : (
        <path d="m10 5 7 7-7 7" />
      )}
    </svg>
  );
}

export function PhotoPreview({
  item,
  locale,
  large = false,
  eager = false,
  alt = "",
}: {
  item: WorkItem;
  locale: Locale;
  alt?: string;
  large?: boolean;
  /** First tiles of a tab: load before the tab opens, no grey squares. */
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const t = photoMessages[locale];
  return (
    <>
      {failed ? (
        <span
          className={styles.placeholder}
          role="img"
          aria-label={t.unavailable}
          data-preview-failed=""
        >
          <Icon kind="image" />
          <span>{t.unavailable}</span>
        </span>
      ) : (
        <Image
          src={withThumbWidth(
            photoPath(item, item.kind === "video"),
            large ? 960 : 480,
          )}
          alt={alt}
          fill
          sizes={
            large
              ? "(max-width: 640px) 33vw, 340px"
              : "(max-width: 640px) 34vw, 200px"
          }
          unoptimized
          loading={eager ? "eager" : undefined}
          // Ready before its tab opens, but never ahead of the page's cover.
          fetchPriority={eager ? "low" : undefined}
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

/** One photo or video as a tile that opens the viewer. */
export function PhotoTile({
  item,
  index,
  locale,
  large = false,
  eager = false,
  subject,
  onOpen,
}: {
  item: WorkItem;
  index: number;
  locale: Locale;
  large?: boolean;
  eager?: boolean;
  /** Whose photo it is, for image search: name and category. */
  subject?: string;
  onOpen: (target: HTMLButtonElement) => void;
}) {
  const t = photoMessages[locale];
  const kind = item.kind === "video" ? t.video : t.photo;
  const label = `${kind} ${index + 1}${item.caption ? `: ${item.caption}` : ""}`;
  return (
    <button
      type="button"
      className={large ? styles.gridTile : styles.stripTile}
      data-photo={item.assetId}
      aria-label={label}
      onPointerEnter={() => void loadLightbox()}
      onClick={(event) => onOpen(event.currentTarget)}
    >
      <PhotoPreview
        item={item}
        locale={locale}
        large={large}
        eager={eager}
        alt={subject ? `${label} — ${subject}` : label}
      />
    </button>
  );
}

/** Photos on the first tab of a master's page: one sideways-scrolling row. */
export function WorkGallery({
  items,
  locale,
  leading,
  owner,
  pageUrl,
  subject,
}: {
  items: WorkItem[];
  locale: Locale;
  /** First tile of the strip, e.g. the owner's "add" button. */
  leading?: ReactNode;
  owner?: PhotoOwner;
  /** Public address of the page, for sharing one photo; null while hidden. */
  pageUrl: string | null;
  subject?: string;
}) {
  const t = photoMessages[locale];
  const [viewing, setViewing] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  if (!items.length && !leading) return null;
  return (
    <section className={styles.album} data-layout="strip" aria-label={t.title}>
      <div className={styles.stripHeading}>
        <h2>{t.title}</h2>
        {items.length > 0 && (
          <ProfileTabLink tab="works" className={styles.open}>
            {`${t.all} · ${items.length}`}
            <Icon kind="next" />
          </ProfileTabLink>
        )}
      </div>
      <div className={styles.strip}>
        {leading}
        {items.slice(0, STRIP_LIMIT).map((item, i) => (
          <PhotoTile
            key={item.assetId}
            item={item}
            index={i}
            locale={locale}
            subject={subject}
            onOpen={(target) => {
              opener.current = target;
              setViewing(i);
            }}
          />
        ))}
      </div>
      {viewing !== null && items.length > 0 && (
        <PhotoViewer
          items={items}
          locale={locale}
          index={Math.min(viewing, items.length - 1)}
          owner={owner}
          pageUrl={pageUrl}
          onIndexChange={setViewing}
          onClose={() => {
            setViewing(null);
            opener.current?.focus();
          }}
        />
      )}
    </section>
  );
}
