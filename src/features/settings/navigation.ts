import type { Locale } from "@/i18n/config";

export function settingsReturnHref(locale: Locale, next?: string | null) {
  const fallback = `/${locale}`;
  if (!next || !/^\/(ru|he)(?=[/?#]|$)/.test(next)) return fallback;
  try {
    const decoded = decodeURIComponent(next);
    if (
      /[\\\u0000-\u001f\u007f]/.test(decoded) ||
      /\/(\.|\.\.)(\/|[?#]|$)/.test(decoded)
    )
      return fallback;
    const url = new URL(next, "https://mesto.invalid");
    if (/^\/(ru|he)\/settings(\/|$)/.test(url.pathname)) return fallback;
    const nested = url.searchParams.get("next");
    if (nested && /^\/(ru|he)(?=[/?#]|$)/.test(nested)) {
      url.searchParams.set(
        "next",
        nested.replace(/^\/(ru|he)(?=[/?#]|$)/, `/${locale}`),
      );
      return (
        url.pathname.replace(/^\/(ru|he)(?=\/|$)/, `/${locale}`) +
        url.search +
        url.hash
      );
    }
    return next.replace(/^\/(ru|he)(?=[/?#]|$)/, `/${locale}`);
  } catch {
    return fallback;
  }
}

export function settingsHref(locale: Locale, pathname: string, search = "") {
  const href = `/${locale}/settings`;
  if (pathname === href || pathname.startsWith(href + "/")) return href;
  const next = pathname + (search ? `?${search}` : "");
  return `${href}?${new URLSearchParams({ next })}`;
}
