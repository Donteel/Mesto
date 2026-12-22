"use client";

import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import { direction, locales, localeNames, type Locale } from "@/i18n/config";
import { rememberLocale, useLocaleHref } from "./locale-href";
import { usePagePopup } from "./use-page-popup";
import styles from "./site-header.module.css";

const labels = {
  ru: { title: "Язык сайта", open: "Сменить язык, сейчас: Русский" },
  he: { title: "שפת האתר", open: "החלפת שפה, כעת: עברית" },
} satisfies Record<Locale, { title: string; open: string }>;

/** Globe button with a list of every site language; grows with `locales`. */
export function HeaderLanguage({ locale }: { locale: Locale }) {
  const [open, setOpen] = usePagePopup();
  const t = labels[locale];
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={t.open} className={styles.languageButton}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.6 3.75 5.6 3.75 9S14.5 18.4 12 21M12 3C9.5 5.6 8.25 8.6 8.25 12S9.5 18.4 12 21" />
        </svg>
        <span className={styles.languageShort}>
          {localeNames[locale].short}
        </span>
        <span className={styles.languageFull}>{localeNames[locale].name}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={styles.languageChevron}
        >
          <path d="m7 10 5 5 5-5" />
        </svg>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className={styles.positioner}
        >
          <Popover.Popup
            dir={direction(locale)}
            className={styles.languagePopup}
          >
            <Popover.Title className={styles.languageTitle}>
              {t.title}
            </Popover.Title>
            <LanguageList locale={locale} onPick={() => setOpen(false)} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function LanguageList({
  locale,
  onPick,
}: {
  locale: Locale;
  onPick?: () => void;
}) {
  const href = useLocaleHref(locale);
  return (
    <ul className={styles.languageList}>
      {locales.map((language) => (
        <li key={language}>
          <Link
            href={href(language)}
            lang={language}
            hrefLang={language}
            aria-current={locale === language ? "true" : undefined}
            onClick={() => {
              rememberLocale(language);
              onPick?.();
            }}
            className={styles.languageOption}
          >
            <span>{localeNames[language].name}</span>
            <span className={styles.languageCode}>
              {localeNames[language].short}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** On the narrowest phones the header has no room, so the menu lists languages. */
export function MenuLanguage({ locale }: { locale: Locale }) {
  return (
    <div className={styles.menuLanguage}>
      <p className={styles.languageTitle}>{labels[locale].title}</p>
      <LanguageList locale={locale} />
    </div>
  );
}
