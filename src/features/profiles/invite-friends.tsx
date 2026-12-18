"use client";

import { useEffect, useState } from "react";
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
    copied: "Текст скопирован, вставьте его в сообщение",
    manual: "Скопируйте текст: ",
  },
  he: {
    title: "לספר לחברים",
    hint: "שלחו לחברים את הדף שלכם והזמנה ל-Mesto. ההודעה כבר מוכנה.",
    hintNoPage: "שלחו לחברים בעלי מקצוע הזמנה ל-Mesto. ההודעה כבר מוכנה.",
    share: "שיתוף",
    copied: "ההודעה הועתקה, הדביקו אותה בצ׳אט",
    manual: "העתיקו את ההודעה: ",
  },
};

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
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 2600);
    return () => window.clearTimeout(timer);
  }, [status]);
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
        <button
          type="button"
          className="invite-friends-share"
          onClick={async () => {
            const result = await shareInvite(text, navigator);
            if (result === "copied") setStatus(t.copied);
            else if (result === "manual") setStatus(t.manual + text);
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
          </svg>
          {t.share}
        </button>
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
      </div>
      <p role="status" aria-live="polite" className="profile-toast">
        {status}
      </p>
    </section>
  );
}
