"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { shareProfile } from "./sharing";

export function ProfileShare({
  locale,
  url,
  name,
}: {
  locale: Locale;
  url: string | null;
  name: string;
}) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const t =
    locale === "ru"
      ? {
          title: "Поделиться профилем",
          hint: "Отправьте ссылку клиентам — они увидят ваш профиль без регистрации.",
          link: "Ссылка на ваш профиль",
          copy: "Скопировать ссылку",
          share: "Поделиться",
          copied: "Ссылка скопирована",
          shared: "Ссылка передана в меню «Поделиться».",
          manual:
            "Не удалось скопировать автоматически. Выделите и скопируйте ссылку вручную.",
          hidden:
            "Ссылка станет доступна, когда ваш профиль будет виден клиентам.",
          visibility: "Настроить видимость",
        }
      : {
          title: "שיתוף הפרופיל",
          hint: "שלחו את הקישור ללקוחות — הם יוכלו לראות את הפרופיל ללא הרשמה.",
          link: "הקישור לפרופיל שלכם",
          copy: "העתקת קישור",
          share: "שיתוף",
          copied: "הקישור הועתק",
          shared: "הקישור הועבר לתפריט השיתוף.",
          manual: "לא ניתן להעתיק אוטומטית. סמנו והעתיקו את הקישור ידנית.",
          hidden: "הקישור יהיה זמין כשהפרופיל יהיה גלוי ללקוחות.",
          visibility: "הגדרות נראות",
        };

  async function send(copyOnly: boolean) {
    if (!url || busy) return;
    setBusy(true);
    setStatus("");
    try {
      const result = await shareProfile(
        url,
        name,
        copyOnly ? { clipboard: navigator.clipboard } : navigator,
      );
      setStatus(result === "cancelled" ? "" : t[result]);
      if (result === "manual") {
        input.current?.focus();
        input.current?.select();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label={t.title}
      className="surface-card mb-6 rounded-2xl border border-border bg-surface p-5 sm:p-6"
    >
      <h2 className="text-lg font-semibold">{t.title}</h2>
      <p className="mt-2 text-sm text-foreground/70">
        {url ? t.hint : t.hidden}
      </p>
      {url ? (
        <>
          <label htmlFor="profile-share-url" className="sr-only">
            {t.link}
          </label>
          <input
            ref={input}
            id="profile-share-url"
            dir="ltr"
            type="text"
            readOnly
            value={url}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-4 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={busy}
              onClick={() => void send(false)}
            >
              {t.share}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void send(true)}
            >
              {t.copy}
            </Button>
          </div>
          <p
            role="status"
            aria-live="polite"
            className="mt-2 text-sm text-foreground/70"
          >
            {status}
          </p>
        </>
      ) : (
        <Link
          href={`/${locale}/dashboard/profile#profile-visibility`}
          className="mt-3 inline-block text-sm font-medium text-primary underline underline-offset-4"
        >
          {t.visibility}
        </Link>
      )}
    </section>
  );
}
