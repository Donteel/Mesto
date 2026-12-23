"use client";
import type { Locale } from "@/i18n/config";
import { FeedBanner } from "./feed-card";
import { bannerActions, Seen, useClosed } from "./live";
import type { BannerView } from "./presentation";

export function LiveFeedBanner({
  locale,
  banner,
  date,
  closed,
}: {
  locale: Locale;
  banner: BannerView;
  date: string;
  closed: string;
}) {
  if (useClosed(closed).includes(banner.code)) return null;
  return (
    <Seen code={banner.code}>
      <FeedBanner
        locale={locale}
        banner={banner}
        date={date}
        {...bannerActions(banner.code)}
      />
    </Seen>
  );
}
