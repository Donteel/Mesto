import type { Locale } from "@/i18n/config";
import { settingsReturnHref } from "@/features/settings/navigation";

const profileSections = /^[a-z-]{1,40}$/;

/**
 * The logical parent of a page, like the "up" button of a mobile app.
 * Returns null on the home page, where there is nowhere further up to go.
 * Pages without their own rule go one path segment up, so new sections
 * get a sensible parent without being listed here.
 */
export function parentHref(
  locale: Locale,
  pathname: string,
  search = "",
): string | null {
  const home = `/${locale}`;
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== locale) return null;
  const path = segments.slice(1);
  if (path.length === 0) return null;
  const query = new URLSearchParams(search);
  const [section, second] = path;
  const catalog = `${home}?view=catalog#catalog`;

  switch (section) {
    case "dashboard":
      return path.length === 1 ? home : `${home}/dashboard`;
    case "messages":
      return path.length === 1 ? `${home}/dashboard` : `${home}/messages`;
    case "settings":
      return settingsReturnHref(locale, query.get("next"));
    case "p": {
      if (query.get("preview") !== "1") return catalog;
      const part = query.get("section");
      return `${home}/dashboard/profile${part && profileSections.test(part) ? `#${part}` : ""}`;
    }
    case "masters":
      return catalog;
    case "c":
      return path.length > 2 ? `${home}/c/${second}` : `${home}/services`;
    case "forgot-password":
    case "reset-password":
      return `${home}/login`;
    case "login":
    case "register":
      return home;
    case "admin":
      if (path.length === 1) return `${home}/dashboard`;
      // /admin/<list>/<id>/edit and /admin/<list>/new return to the list.
      if (path.length > 2) return `${home}/admin/${second}`;
      return `${home}/admin`;
  }
  return "/" + segments.slice(0, -1).join("/");
}

/** Only the path matters when comparing pages; hashes and filters do not. */
export function samePage(a: string, b: string) {
  const path = (href: string) =>
    new URL(href, "https://mesto.invalid").pathname.replace(/\/$/, "");
  return path(a) === path(b);
}
