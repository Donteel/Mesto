import "server-only";
import { cookies } from "next/headers";
import type { Locale } from "@/i18n/config";
import { formatPostDate } from "@/features/feed/messages";
import { CLOSED_COOKIE } from "./closed";
import { bannerView, readActiveBanners } from "./data";
import { LiveFeedBanner } from "./live-feed";
import { SideBanners } from "./live-sides";
import { placeBanners } from "./presentation";

/** Cards beside the page on wide screens; which pages show them is decided
 * in the browser, because the layout stays while pages change. */
export async function PageSideBanners({ locale }: { locale: Locale }) {
  const closed = (await cookies()).get(CLOSED_COOKIE)?.value ?? "";
  const { sides, feed } = placeBanners(await readActiveBanners());
  if (!sides.length) return null;
  return (
    <SideBanners
      locale={locale}
      closed={closed}
      banners={sides.map((row) => ({
        view: bannerView(row, locale),
        inFeed: feed.includes(row),
      }))}
    />
  );
}

/** The banner that opens the feed, as a post of «Команда Mesto». */
export async function FeedTopBanner({ locale }: { locale: Locale }) {
  const closed = (await cookies()).get(CLOSED_COOKIE)?.value ?? "";
  const [row] = placeBanners(await readActiveBanners()).feed;
  if (!row) return null;
  return (
    <LiveFeedBanner
      locale={locale}
      closed={closed}
      banner={bannerView(row, locale)}
      date={formatPostDate(row.shown_since, locale)}
    />
  );
}
