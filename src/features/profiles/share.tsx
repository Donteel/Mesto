"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { shareProfile, sharingBrowser, whatsappShareUrl } from "./sharing";

export function ProfileShare({
  locale,
  url,
  name,
  compact = false,
}: {
  locale: Locale;
  url: string | null;
  name: string;
  compact?: boolean;
}) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedBy, setCopiedBy] = useState<"share" | "copy" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const t =
    locale === "ru"
      ? {
          title: "Поделиться профилем",
          hint: "Отправьте ссылку клиентам — они увидят ваш профиль без регистрации.",
          link: "Ссылка на профиль",
          copy: "Скопировать ссылку",
          copyShort: "Копировать",
          whatsapp: "Отправить профиль в WhatsApp",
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
          link: "הקישור לפרופיל",
          copy: "העתקת קישור",
          copyShort: "העתקה",
          whatsapp: "שליחת הפרופיל ב־WhatsApp",
          share: "שיתוף",
          copied: "הקישור הועתק",
          shared: "הקישור הועבר לתפריט השיתוף.",
          manual: "לא ניתן להעתיק אוטומטית. סמנו והעתיקו את הקישור ידנית.",
          hidden: "הקישור יהיה זמין כשהפרופיל יהיה גלוי ללקוחות.",
          visibility: "הגדרות נראות",
        };

  useEffect(() => {
    if (status === t.manual) {
      input.current?.focus();
      input.current?.select();
    }
  }, [status, t.manual]);

  useEffect(() => {
    if (!copiedBy) return;
    const timer = window.setTimeout(() => {
      setCopiedBy(null);
      setStatus((current) => (current === t.copied ? "" : current));
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [copiedBy, t.copied]);

  async function send(copyOnly: boolean) {
    if (!url || busy) return;
    setBusy(true);
    setStatus("");
    setCopiedBy(null);
    try {
      const result = await shareProfile(url, name, sharingBrowser(copyOnly));
      setStatus(result === "cancelled" ? "" : t[result]);
      if (result === "copied") setCopiedBy(copyOnly ? "copy" : "share");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label={t.title}
      className={
        compact
          ? "mt-5"
          : "surface-card mb-6 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      }
    >
      {!compact && <h2 className="text-lg font-semibold">{t.title}</h2>}
      {!compact && (
        <p className="mt-2 text-sm text-foreground/70">
          {url ? t.hint : t.hidden}
        </p>
      )}
      {url ? (
        <>
          {(!compact || status === t.manual) && (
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
            </>
          )}
          <div
            className={
              compact
                ? "grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
                : "mt-3 flex flex-wrap gap-2"
            }
          >
            <Button
              type="button"
              variant={compact ? "outline" : "default"}
              disabled={busy}
              onClick={() => void send(false)}
              className={compact ? "col-span-2" : undefined}
            >
              {copiedBy === "share" ? (
                <Copied label={t.copied} />
              ) : compact ? (
                t.title
              ) : (
                t.share
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void send(true)}
            >
              {copiedBy === "copy" ? (
                <Copied label={t.copied} />
              ) : compact ? (
                t.copyShort
              ) : (
                t.copy
              )}
            </Button>
            <Button asChild variant="outline">
              <a
                href={whatsappShareUrl(url, name)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t.whatsapp}
              >
                WhatsApp
              </a>
            </Button>
          </div>
          <p
            role="status"
            aria-live="polite"
            className={
              status === t.copied
                ? "sr-only"
                : "mt-2 text-sm text-foreground/70"
            }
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

function Copied({ label }: { label: string }) {
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      {label}
    </>
  );
}
