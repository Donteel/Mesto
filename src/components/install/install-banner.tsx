"use client";

import { useId, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/config";
import {
  dismissInstallBanner,
  getInstallSnapshot,
  getServerInstallSnapshot,
  requestInstall,
  subscribeToInstall,
} from "./store";
import styles from "./install-banner.module.css";

const copy = {
  ru: {
    title: "Место — всегда под рукой",
    description: "Добавьте на главный экран, чтобы открывать одним касанием.",
    add: "Добавить",
    close: "Закрыть баннер",
    how: "Как добавить",
    ios: [
      "Откройте Место в Safari и нажмите «Поделиться» в меню браузера.",
      "Выберите «На экран „Домой“», затем «Добавить».",
    ],
    android: [
      "Откройте меню браузера ⋮.",
      "Выберите «Установить приложение» или «Добавить на главный экран» и подтвердите.",
    ],
    hint: "Если вы открыли сайт внутри другого приложения, сначала откройте его в браузере.",
  },
  he: {
    title: "מקום — תמיד בהישג יד",
    description: "הוסיפו למסך הבית ופתחו בנגיעה אחת.",
    add: "הוספה",
    close: "סגירת הבאנר",
    how: "איך מוסיפים",
    ios: [
      "פתחו את מקום ב־Safari ובחרו בשיתוף בתפריט הדפדפן.",
      "בחרו בהוספה למסך הבית ולאחר מכן בהוספה.",
    ],
    android: [
      "פתחו את תפריט הדפדפן ⋮.",
      "בחרו בהתקנת אפליקציה או בהוספה למסך הבית ואשרו.",
    ],
    hint: "אם האתר נפתח בתוך אפליקציה אחרת, פתחו אותו תחילה בדפדפן.",
  },
};

const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

export function InstallBanner({ locale }: { locale: Locale }) {
  const platform = useSyncExternalStore(
    subscribeToInstall,
    getInstallSnapshot,
    getServerInstallSnapshot,
  );
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    clientHydrated,
    serverHydrated,
  );
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const id = useId();
  const t = copy[locale];
  if (hydrated && !platform) return null;

  return (
    <section
      className={styles.banner}
      aria-labelledby={`${id}-title`}
      data-install-banner
      data-nosnippet=""
    >
      <div className={styles.summary}>
        <span className={styles.icon} aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <rect x="6" y="2" width="12" height="20" rx="3" />
            <path d="M10 18h4M12 6v7m-3-3 3 3 3-3" />
          </svg>
        </span>
        <div className={styles.copy}>
          <h2 id={`${id}-title`}>{t.title}</h2>
          <p>{t.description}</p>
        </div>
        <button
          className={styles.close}
          type="button"
          aria-label={t.close}
          onClick={dismissInstallBanner}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
        <button
          className={styles.add}
          type="button"
          disabled={pending}
          aria-expanded={expanded}
          aria-controls={`${id}-steps`}
          onClick={async () => {
            if (expanded) {
              setExpanded(false);
              return;
            }
            setPending(true);
            const accepted = platform === "android" && (await requestInstall());
            if (!accepted) setExpanded(true);
            setPending(false);
          }}
        >
          {t.add}
        </button>
      </div>
      <div
        id={`${id}-steps`}
        hidden={!expanded}
        className={styles.instructions}
      >
        <h3>{t.how}</h3>
        <ol>
          {t[platform ?? "ios"].map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p>{t.hint}</p>
      </div>
    </section>
  );
}
