"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";
import { localeCookie } from "@/i18n/preference";
import styles from "./site-header.module.css";

function useLocaleHref(locale: Locale) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const suffix = pathname.replace(/^\/(ru|he)(?=\/|$)/, "");
  return (language: Locale) => {
    const query = new URLSearchParams(search);
    query.delete("langv");
    const next = query.get("next");
    const own = new RegExp(`^/${locale}(?=[/?#]|$)`);
    if (next && own.test(next)) query.set("next", next.replace(own, `/${language}`));
    const parameters = query.toString();
    return `/${language}${suffix}${parameters ? `?${parameters}` : ""}`;
  };
}

function remember(language: Locale) {
  document.cookie = `${localeCookie}=${language}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
}

const short = { ru: "RU", he: "עב" } as const;
const full = { ru: "Русский", he: "עברית" } as const;

export function HeaderLanguage({ locale }: { locale: Locale }) {
  const href = useLocaleHref(locale);
  const variant = useSearchParams().get("langv") === "b" ? "b" : "a";
  if (variant === "a")
    return (
      <div
        role="group"
        aria-label={locale === "ru" ? "Язык сайта" : "שפת האתר"}
        className={styles.languageGroup}
      >
        {locales.map((language) => (
          <Link
            key={language}
            href={href(language)}
            lang={language}
            hrefLang={language}
            onClick={() => remember(language)}
            aria-current={locale === language ? "true" : undefined}
            className={styles.languageOption}
          >
            {short[language]}
          </Link>
        ))}
      </div>
    );
  const other: Locale = locale === "ru" ? "he" : "ru";
  return (
    <Link
      href={href(other)}
      lang={other}
      hrefLang={other}
      onClick={() => remember(other)}
      aria-label={other === "he" ? "עברית — החלפת שפה" : "Русский — сменить язык"}
      className={styles.languageButton}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.6 3.75 5.6 3.75 9S14.5 18.4 12 21M12 3C9.5 5.6 8.25 8.6 8.25 12S9.5 18.4 12 21" />
      </svg>
      <span className={styles.languageShort}>{short[other]}</span>
      <span className={styles.languageFull}>{full[other]}</span>
    </Link>
  );
}
