import Link from "next/link";
import type { MouseEventHandler } from "react";
import type { Locale } from "@/i18n/config";
import { TeamAvatar } from "@/features/questions/team-avatar";
import { BannerPicture } from "./picture";
import type { BannerView } from "./presentation";
import styles from "./banners.module.css";

const closeLabel = { ru: "Закрыть", he: "סגירה" } as const;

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
        <div className={styles.sender}>
          <TeamAvatar />
        </div>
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
