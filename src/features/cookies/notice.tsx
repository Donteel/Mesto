"use client";

import type { Locale } from "@/i18n/config";
import { cookieMessages } from "./messages";
import { chooseCookies, useCookieState } from "./store";
import styles from "./notice.module.css";

/** Asked once per browser; not a dialog, so the page stays usable. */
export function CookieNotice({ locale }: { locale: Locale }) {
  const state = useCookieState();
  if (state !== null) return null;
  const t = cookieMessages[locale];
  return (
    <section
      aria-label={t.title}
      className={styles.notice}
      data-cookie-notice-bar
      data-nosnippet=""
    >
      <p>
        {t.use} <a href={`/${locale}/privacy`}>{t.cookies}</a>. {t.keep}{" "}
        <button
          type="button"
          className={styles.necessary}
          onClick={() => chooseCookies("necessary")}
        >
          {t.necessary}
        </button>
        .
      </p>
      <button
        type="button"
        className={styles.accept}
        onClick={() => chooseCookies("all")}
      >
        {t.accept}
      </button>
    </section>
  );
}
