"use client";

import Link from "next/link";
import { locales, localeNames, type Locale } from "@/i18n/config";
import { rememberLocale, useLocaleHref } from "./locale-href";

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const href = useLocaleHref(locale);
  return (
    <div
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-surface p-1"
      role="group"
      aria-label={locale === "ru" ? "Язык сайта" : "שפת האתר"}
    >
      {locales.map((language) => (
        <Link
          key={language}
          href={href(language)}
          lang={language}
          onClick={() => rememberLocale(language)}
          aria-current={locale === language ? "page" : undefined}
          className="inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-2.5 py-2 transition-colors hover:bg-primary/5 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
        >
          {localeNames[language].name}
        </Link>
      ))}
    </div>
  );
}
