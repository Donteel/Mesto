"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";
import { localeCookie } from "@/i18n/preference";

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const suffix = pathname.replace(/^\/(ru|he)(?=\/|$)/, "");
  return (
    <div
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-surface p-1"
      role="group"
      aria-label={locale === "ru" ? "Язык сайта" : "שפת האתר"}
    >
      {locales.map((language) => {
        const query = new URLSearchParams(search);
        const next = query.get("next");
        if (next && new RegExp(`^/${locale}(?=[/?#]|$)`).test(next))
          query.set(
            "next",
            next.replace(new RegExp(`^/${locale}(?=[/?#]|$)`), `/${language}`),
          );
        const parameters = query.toString();
        return (
          <Link
            key={language}
            href={`/${language}${suffix}${parameters ? `?${parameters}` : ""}`}
            lang={language}
            onClick={() => {
              document.cookie = `${localeCookie}=${language}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
            }}
            aria-current={locale === language ? "page" : undefined}
            className="inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-2.5 py-2 transition-colors hover:bg-primary/5 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {language === "ru" ? "Русский" : "עברית"}
          </Link>
        );
      })}
    </div>
  );
}
