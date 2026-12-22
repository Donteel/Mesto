"use client";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { SideBanner } from "./card";
import { bannerActions, Seen, useClosed } from "./live";
import { sidePage, type BannerView } from "./presentation";
import styles from "./banners.module.css";

export function SideBanners({
  locale,
  banners,
  closed,
}: {
  locale: Locale;
  /** In places order; `inFeed` ones already open the feed page. */
  banners: { view: BannerView; inFeed: boolean }[];
  closed: string;
}) {
  const page = sidePage(usePathname());
  const hidden = useClosed(closed);
  if (!page) return null;
  return (
    <div className={styles.rails}>
      {banners.map(({ view, inFeed }, index) =>
        hidden.includes(view.code) || (page === "feed" && inFeed) ? null : (
          <Seen
            key={view.code}
            code={view.code}
            className={styles.rail}
            side={index ? "start" : "end"}
            label={view.title}
          >
            <SideBanner
              locale={locale}
              banner={view}
              {...bannerActions(view.code)}
            />
          </Seen>
        ),
      )}
    </div>
  );
}
