import Link from "next/link";
import type { MouseEventHandler, ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { BannerPicture } from "./picture";
import type { BannerIcon, BannerView } from "./presentation";
import styles from "./banners.module.css";

const closeLabel = { ru: "Закрыть", he: "סגירה" } as const;

const paths: Record<BannerIcon, ReactNode> = {
  news: (
    <path d="M4 5h13v14H6a2 2 0 0 1-2-2V5ZM17 9h3v8a2 2 0 0 1-2 2M7.5 9h6M7.5 12.5h6M7.5 16h4" />
  ),
  heart: (
    <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8v.01" />
    </>
  ),
};

export type Handlers = { onClose?: () => void; onFollow?: () => void };

export function CloseButton({
  locale,
  onClose,
}: {
  locale: Locale;
  onClose?: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.close}
      aria-label={closeLabel[locale]}
      onClick={onClose}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d="m6 6 12 12M18 6 6 18" />
      </svg>
    </button>
  );
}

export function BannerLink({
  link,
  onFollow,
}: {
  link: NonNullable<BannerView["link"]>;
  onFollow?: () => void;
}) {
  const follow: MouseEventHandler = () => onFollow?.();
  return link.external ? (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.button}
      onClick={follow}
    >
      {link.label}
    </a>
  ) : (
    <Link
      href={link.href}
      prefetch={false}
      className={styles.button}
      onClick={follow}
    >
      {link.label}
    </Link>
  );
}

/** The narrow card beside the page. */
export function SideBanner({
  locale,
  banner,
  onClose,
  onFollow,
}: { locale: Locale; banner: BannerView } & Handlers) {
  return (
    <div className={styles.side} data-picture={banner.image ? "" : undefined}>
      <CloseButton locale={locale} onClose={onClose} />
      {banner.image ? (
        <BannerPicture image={banner.image} />
      ) : (
        <span className={styles.icon} aria-hidden="true">
          <svg viewBox="0 0 24 24">{paths[banner.icon]}</svg>
        </span>
      )}
      <p className={styles.title} dir="auto">
        {banner.title}
      </p>
      {banner.body && (
        <p className={styles.body} dir="auto">
          {banner.body}
        </p>
      )}
      {banner.link && <BannerLink link={banner.link} onFollow={onFollow} />}
    </div>
  );
}
