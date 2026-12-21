"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";
import { localeCookie } from "@/i18n/preference";

const prefix = new RegExp(`^/(${locales.join("|")})(?=/|$)`);

/** Same page in another language, keeping the query and a localized ?next. */
export function useLocaleHref(locale: Locale) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const suffix = pathname.replace(prefix, "");
  return (language: Locale) => {
    const query = new URLSearchParams(search);
    const next = query.get("next");
    const own = new RegExp(`^/${locale}(?=[/?#]|$)`);
    if (next && own.test(next))
      query.set("next", next.replace(own, `/${language}`));
    const parameters = query.toString();
    return `/${language}${suffix}${parameters ? `?${parameters}` : ""}`;
  };
}

export function rememberLocale(language: Locale) {
  document.cookie = `${localeCookie}=${language}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
  // A signed-in account keeps this language for messages and emails; the
  // request outlives the page change, and guests are simply ignored.
  void fetch("/api/account/language", {
    method: "POST",
    keepalive: true,
  }).catch(() => undefined);
}
