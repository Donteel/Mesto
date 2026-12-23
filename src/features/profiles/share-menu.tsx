"use client";

import { useEffect, useId, useState } from "react";
import type { Locale } from "@/i18n/config";
import { useMenu } from "@/components/ui/use-menu";
import {
  shareMessage,
  telegramMessageUrl,
  whatsappMessageUrl,
} from "./share-message";

const messages = {
  ru: {
    share: "Поделиться",
    copy: "Скопировать ссылку",
    more: "Ещё",
    copied: "Ссылка скопирована",
  },
  he: {
    share: "שיתוף",
    copy: "העתקת הקישור",
    more: "עוד",
    copied: "הקישור הועתק",
  },
};

/** "Share" on the specialist's own page: one button, the ways are in a menu. */
export function ShareMenu({
  locale,
  pageUrl,
}: {
  locale: Locale;
  pageUrl: string;
}) {
  const t = messages[locale];
  const { open, setOpen, root, button, onKeyDown } = useMenu();
  const listId = useId();
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 2600);
    return () => window.clearTimeout(timer);
  }, [status]);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div className="share-menu" ref={root} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        className="share-menu-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen(!open)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
        {t.share}
      </button>
      {open && (
        <div
          className="share-menu-list"
          role="menu"
          id={listId}
          aria-label={t.share}
        >
          <a
            role="menuitem"
            href={whatsappMessageUrl(locale, pageUrl)}
            target="_blank"
            rel="noopener noreferrer"
            data-network="whatsapp"
            onClick={close}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8Z" />
              <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.3-1.8-1-1 .8a4 4 0 0 1-2.2-2.2l.8-1-1-1.8Z" />
            </svg>
            WhatsApp
          </a>
          <a
            role="menuitem"
            href={telegramMessageUrl(locale, pageUrl)}
            target="_blank"
            rel="noopener noreferrer"
            data-network="telegram"
            onClick={close}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M21 4 3 11l6 2 2 6 3-4 5 4Z" />
              <path d="m9 13 8-6" />
            </svg>
            Telegram
          </a>
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              close();
              try {
                await navigator.clipboard.writeText(pageUrl);
                setStatus(t.copied);
              } catch {
                setStatus(pageUrl);
              }
            }}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
            </svg>
            {t.copy}
          </button>
          {typeof navigator.share === "function" && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                // Closing the system sheet rejects; nothing to report then.
                navigator
                  .share({
                    title: "Mesto",
                    text: shareMessage(locale, pageUrl),
                  })
                  .catch(() => {});
              }}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <circle cx="5" cy="12" r="1" />
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
              </svg>
              {t.more}
            </button>
          )}
        </div>
      )}
      <p role="status" aria-live="polite" className="profile-toast">
        {status}
      </p>
    </div>
  );
}
