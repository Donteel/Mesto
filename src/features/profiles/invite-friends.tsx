"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/config";
import {
  inviteMessage,
  shareInvite,
  telegramInviteUrl,
  whatsappInviteUrl,
} from "./invite";

const messages = {
  ru: {
    title: "Рассказать друзьям",
    hint: "Отправьте друзьям свою страницу и приглашение на Mesto. Текст уже готов.",
    hintNoPage:
      "Отправьте друзьям-мастерам приглашение на Mesto. Текст уже готов.",
    share: "Поделиться",
    copy: "Скопировать текст",
    copied: "Текст скопирован",
    manual: "Скопируйте текст: ",
  },
  he: {
    title: "לספר לחברים",
    hint: "שלחו לחברים את הדף שלכם והזמנה ל-Mesto. ההודעה כבר מוכנה.",
    hintNoPage: "שלחו לחברים בעלי מקצוע הזמנה ל-Mesto. ההודעה כבר מוכנה.",
    share: "שיתוף",
    copy: "העתקת ההודעה",
    copied: "ההודעה הועתקה",
    manual: "העתיקו את ההודעה: ",
  },
};

const noSubscription = () => () => {};

export function InviteFriendsCard({
  locale,
  mastersUrl,
  pageUrl,
}: {
  locale: Locale;
  mastersUrl: string;
  pageUrl: string | null;
}) {
  const t = messages[locale];
  const text = inviteMessage(locale, mastersUrl, pageUrl);
  const [status, setStatus] = useState("");
  const canShare = useSyncExternalStore(
    noSubscription,
    () => typeof navigator.share === "function",
    () => false,
  );
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 2600);
    return () => window.clearTimeout(timer);
  }, [status]);
  const run = async (preferCopy: boolean) => {
    const result = await shareInvite(text, navigator, preferCopy);
    if (result === "copied") setStatus(t.copied);
    else if (result === "manual") setStatus(t.manual + text);
  };
  return (
    <section
      className="profile-section invite-friends"
      aria-labelledby="invite-friends-title"
    >
      <h2 id="invite-friends-title" className="profile-section-title">
        {t.title}
      </h2>
      <p className="invite-friends-hint">{pageUrl ? t.hint : t.hintNoPage}</p>
      <div className="invite-friends-actions">
        <a
          href={whatsappInviteUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          data-network="whatsapp"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8Z" />
            <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.3-1.8-1-1 .8a4 4 0 0 1-2.2-2.2l.8-1-1-1.8Z" />
          </svg>
          WhatsApp
        </a>
        <a
          href={telegramInviteUrl(pageUrl ?? mastersUrl, text)}
          target="_blank"
          rel="noopener noreferrer"
          data-network="telegram"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M21 4 3 11l6 2 2 6 3-4 5 4Z" />
            <path d="m9 13 8-6" />
          </svg>
          Telegram
        </a>
        <button type="button" onClick={() => run(!canShare)}>
          {canShare ? (
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
            </svg>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <rect x="8" y="8" width="12" height="12" rx="2" />
              <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
            </svg>
          )}
          {canShare ? t.share : t.copy}
        </button>
      </div>
      <p role="status" aria-live="polite" className="profile-toast">
        {status}
      </p>
    </section>
  );
}
