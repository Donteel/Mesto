"use client";

import { useRef, useState, type ReactNode, Suspense } from "react";
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import type { Locale } from "@/i18n/config";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle, ThemeSync } from "./theme-toggle";
import { PaletteSelect, PaletteSync } from "./palette-select";
import styles from "./site-header.module.css";

const labels = {
  ru: {
    menu: "Меню",
    close: "Закрыть меню",
    nav: "Основная навигация",
    catalog: "Каталог специалистов",
    news: "Новости",
    language: "Язык сайта",
    appearance: "Оформление",
    theme: "Светлая / тёмная тема",
    palette: "Палитра сайта",
  },
  he: {
    menu: "תפריט",
    close: "סגירת התפריט",
    nav: "ניווט ראשי",
    catalog: "אנשי מקצוע",
    news: "חדשות",
    language: "שפת האתר",
    appearance: "מראה האתר",
    theme: "מצב בהיר / כהה",
    palette: "צבעי האתר",
  },
};

export function SiteHeader({
  locale,
  city,
  account,
  messages,
}: {
  locale: Locale;
  city: ReactNode;
  account: ReactNode;
  messages: ReactNode;
}) {
  const t = labels[locale];
  const [open, setOpen] = useState(false);
  const [instant, setInstant] = useState(false);
  const popup = useRef<HTMLDivElement>(null);
  return (
    <>
      <ThemeSync />
      <PaletteSync />
      <header className={"site-header " + styles.header}>
        <Link href={`/${locale}`} aria-label="Mesto" className={styles.brand}>
          <span aria-hidden="true" className={styles.mark}>
            <span />
            <span />
            <span />
            <span />
          </span>
          <span dir="ltr" className={styles.wordmark}>
            mesto<span className="text-primary">.</span>
          </span>
        </Link>
        <div className={styles.city}>{city}</div>
        <nav aria-label={t.nav} className={styles.actions}>
          {account}
          <Popover.Root
            open={open}
            onOpenChange={(value, event) => {
              setInstant(
                event.event.type.startsWith("key") ||
                  (event.event.type === "click" &&
                    "detail" in event.event &&
                    event.event.detail === 0),
              );
              setOpen(value);
            }}
          >
            <Popover.Trigger
              aria-label={t.menu}
              className={styles.menuTrigger}
              data-header-menu-trigger
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
              >
                <path d="M4 8h16M4 16h16" />
              </svg>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner
                side="bottom"
                align="end"
                sideOffset={12}
                collisionPadding={16}
                className={styles.positioner}
              >
                <Popover.Popup
                  ref={popup}
                  initialFocus={popup}
                  dir={locale === "he" ? "rtl" : "ltr"}
                  data-keyboard={instant || undefined}
                  className={styles.popup}
                  onClickCapture={(event) => {
                    if (
                      event.target instanceof Element &&
                      event.target.closest("a")
                    )
                      setOpen(false);
                  }}
                >
                  <div className={styles.menuHeading}>
                    <Popover.Title className="text-xl font-semibold tracking-tight">
                      {t.menu}
                    </Popover.Title>
                    <Popover.Close
                      aria-label={t.close}
                      className={styles.menuTrigger}
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                      >
                        <path d="m6 6 12 12M6 18 18 6" />
                      </svg>
                    </Popover.Close>
                  </div>
                  <nav aria-label={t.nav} className={styles.menuNavigation}>
                    <a
                      href={`/${locale}?view=catalog#catalog`}
                      className={styles.catalogLink}
                    >
                      <span>{t.catalog}</span>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                      >
                        <circle cx="10" cy="10" r="6" />
                        <path d="m15 15 6 6" />
                      </svg>
                    </a>
                    <Link
                      href={`/${locale}/news`}
                      className={styles.catalogLink}
                    >
                      <span>{t.news}</span>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                      >
                        <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" />
                      </svg>
                    </Link>
                    {messages}
                  </nav>
                  <div className={styles.settingsGroup}>
                    <p className={styles.settingLabel}>{t.language}</p>
                    <div className={styles.language}>
                      <Suspense>
                        <LanguageSwitcher locale={locale} />
                      </Suspense>
                    </div>
                  </div>
                  <div className={styles.settingsGroup}>
                    <div className={styles.preferenceRow}>
                      <p className={styles.settingLabel}>{t.theme}</p>
                      <ThemeToggle locale={locale} />
                    </div>
                    <p className={styles.settingLabel + " mb-3"}>{t.palette}</p>
                    <PaletteSelect locale={locale} inline />
                  </div>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </nav>
      </header>
    </>
  );
}
