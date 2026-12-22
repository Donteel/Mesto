import type { Locale } from "@/i18n/config";

export const bannerIcons = ["news", "heart", "info"] as const;
export type BannerIcon = (typeof bannerIcons)[number];

export const TITLE_LIMIT = 60;
export const BODY_LIMIT = 200;
export const BUTTON_LIMIT = 24;

/** A banner in one language, ready to draw. */
export type BannerView = {
  code: string;
  icon: BannerIcon;
  title: string;
  body: string;
  image: { src: string; still: string | null } | null;
  /** Null when the banner has no button. */
  link: { href: string; label: string; external: boolean } | null;
  since: string;
};

const imageName = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-a)?$/;
export function isBannerImage(name: string) {
  return imageName.test(name);
}
/** The first frame of an animation, stored next to it. */
export const stillName = (name: string) => `${name}-still`;

/** Public addresses of a stored picture; null for none. */
export function bannerImage(name: string): BannerView["image"] {
  if (!isBannerImage(name)) return null;
  const file = (item: string) =>
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/banner-images/${item}.webp`;
  return {
    src: file(name),
    still: name.endsWith("-a") ? file(stillName(name)) : null,
  };
}

export type Placed = { show_sides: boolean; show_feed: boolean };

/** How many banners fit beside the page and into the feed. */
export const SIDE_PLACES = 2;
export const FEED_PLACES = 1;

/**
 * Newest first: the first two "side" banners stand beside the page and the
 * first "feed" banner opens the feed; the others wait for a free place.
 * Places are given before closed banners are left out, so closing one never
 * brings up another in its stead.
 */
export function placeBanners<T extends Placed>(live: readonly T[]) {
  return {
    sides: live.filter((banner) => banner.show_sides).slice(0, SIDE_PLACES),
    feed: live.filter((banner) => banner.show_feed).slice(0, FEED_PLACES),
  };
}

export function bannerHref(locale: Locale, url: string) {
  if (!url.startsWith("/")) return url;
  return `/${locale}${url.replace(/^\/(?=$|[?#])/, "")}`;
}

/**
 * The address as it is stored: "" for none, "/news" for a page of this site
 * (the visitor's language is added when shown), an https address otherwise.
 * Null when the address cannot be used.
 */
export function normalizeBannerUrl(raw: string, origin: string) {
  const text = raw.trim();
  if (!text) return "";
  if (/[\s\\]/.test(text)) return null;
  const site = new URL(origin);
  let url: URL;
  try {
    if (/^\/(?!\/)/.test(text)) url = new URL(text, site);
    else if (/^https?:\/\//i.test(text)) url = new URL(text);
    else if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?([/?#]|$)/i.test(text))
      url = new URL(`https://${text}`);
    else return null;
  } catch {
    return null;
  }
  if (url.username || url.password) return null;
  const host = (value: string) => value.replace(/^www\./, "");
  let result: string;
  if (host(url.host) === host(site.host)) {
    const path = url.pathname.replace(/^\/(ru|he)(?=\/|$)/, "") || "/";
    // These addresses have no language version, so they cannot be opened.
    if (/^\/(api|auth|r)(\/|$)/.test(path) || path.startsWith("//"))
      return null;
    result = `${path}${url.search}${url.hash}`;
  } else {
    if (url.protocol !== "https:") return null;
    result = url.href;
  }
  return result.length <= 500 ? result : null;
}

const sidePages = new Set([
  "",
  "services",
  "c",
  "news",
  "questions",
  "about",
  "feed",
]);

/**
 * Side banners stand only on browsing pages: never on a specialist's page,
 * in chats, the cabinet, sign-in, settings, forms or the admin panel.
 */
export function sidePage(pathname: string): "page" | "feed" | null {
  const [, , first = "", second] = pathname.split("/");
  if (!sidePages.has(first)) return null;
  if (first === "questions" && second === "ask") return null;
  return first === "feed" ? "feed" : "page";
}

export type BannerState = "off" | "scheduled" | "ended" | "live";
export function bannerState(
  banner: { active: boolean; starts_on: string | null; ends_on: string | null },
  today: string,
): BannerState {
  if (!banner.active) return "off";
  if (banner.ends_on && banner.ends_on < today) return "ended";
  if (banner.starts_on && banner.starts_on > today) return "scheduled";
  return "live";
}

export function israelToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
  }).format(now);
}
