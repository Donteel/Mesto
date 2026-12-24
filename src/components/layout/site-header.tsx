"use client";

import { Suspense, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import type { Locale } from "@/i18n/config";
import { ThemeSync } from "./theme-toggle";
import { PaletteSync } from "./palette-select";
import { BackButton } from "./back-button";
import { HeaderLanguage, MenuLanguage } from "./header-language";
import { usePagePopup } from "./use-page-popup";
import styles from "./site-header.module.css";

const labels = {
  ru: {
    menu: "Меню",
    close: "Закрыть меню",
    services: "Все услуги",
    nav: "Основная навигация",
    catalog: "Каталог специалистов",
    news: "Новости",
    questions: "Вопросы и ответы",
  },
  he: {
    menu: "תפריט",
    close: "סגירת התפריט",
    services: "כל השירותים",
    nav: "ניווט ראשי",
    catalog: "אנשי מקצוע",
    news: "חדשות",
    questions: "שאלות ותשובות",
  },
};

export function SiteHeader({
  locale,
  city,
  account,
  accountMenu,
  feedLink,
  themeItem,
}: {
  locale: Locale;
  city: ReactNode;
  account: ReactNode;
  accountMenu: ReactNode;
  feedLink?: ReactNode;
  themeItem?: ReactNode;
}) {
  const t = labels[locale];
  const [open, setOpen] = usePagePopup();
  const [instant, setInstant] = useState(false);
  const popup = useRef<HTMLDivElement>(null);
  return (
    <>
      <ThemeSync />
      <PaletteSync />
      <header className={"site-header " + styles.header}>
        <div className={styles.start}>
          <Suspense>
            <BackButton locale={locale} />
          </Suspense>
          <Link href={`/${locale}`} aria-label="Mesto" className={styles.brand}>
            <span aria-hidden="true" className={styles.mark} />
            <span dir="ltr" className={styles.wordmark}>
              mesto.
            </span>
          </Link>
        </div>
        <div className={styles.city}>{city}</div>
        <nav aria-label={t.nav} className={styles.actions}>
          <Suspense>
            <HeaderLanguage locale={locale} />
          </Suspense>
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
                      event.target.closest("a, [data-menu-row]")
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
                    <Link
                      href={`/${locale}/services`}
                      className={styles.catalogLink}
                    >
                      <span>{t.services}</span>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                      >
                        <path d="M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z" />
                      </svg>
                    </Link>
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
                    {feedLink}
                    <Link
                      href={`/${locale}/questions`}
                      className={styles.catalogLink}
                    >
                      <span>{t.questions}</span>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                      >
                        <path d="M3 4h12v9H8l-5 4zM18 9h3v11l-4-3h-7v-1M7 8.5h4" />
                      </svg>
                    </Link>
                    {themeItem}
                    {accountMenu}
                    <Suspense>
                      <MenuLanguage locale={locale} />
                    </Suspense>
                  </nav>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </nav>
      </header>
    </>
  );
}
