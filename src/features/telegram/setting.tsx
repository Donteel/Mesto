"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import {
  connectTelegram,
  disconnectTelegram,
  setQuestionNotices,
} from "./actions";

const messages = {
  ru: {
    title: "Уведомления в Telegram",
    connect: "Подключить Telegram",
    connected: "Подключено. Новые сообщения приходят в Telegram.",
    waiting: "Нажмите «Start» в Telegram, затем обновите страницу.",
    questions: "Новые вопросы по моей теме",
    disconnect: "Отключить",
    failed: "Не получилось. Попробуйте ещё раз.",
  },
  he: {
    title: "התראות ב־Telegram",
    connect: "חיבור Telegram",
    connected: "מחובר. הודעות חדשות מגיעות ל־Telegram.",
    waiting: "לחצו על Start ב־Telegram ואז רעננו את הדף.",
    questions: "שאלות חדשות בתחום שלי",
    disconnect: "ניתוק",
    failed: "לא הצליח. נסו שוב.",
  },
};

/** Settings: connect the site's bot to get new-message notices. */
export function TelegramSetting({
  locale,
  linked,
  questions,
  className,
}: {
  locale: Locale;
  linked: boolean;
  /** Notices about new questions; null for people without a page. */
  questions: boolean | null;
  className?: string;
}) {
  const t = messages[locale];
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useState<"idle" | "waiting" | "failed">("idle");
  const connect = () => {
    // Open the tab inside the click so the browser does not block it.
    const tab = window.open("about:blank", "_blank");
    start(async () => {
      const url = await connectTelegram(locale);
      if (!url) {
        tab?.close();
        setState("failed");
        return;
      }
      if (tab) tab.location.href = url;
      else window.location.href = url;
      setState("waiting");
    });
  };
  const [asked, setAsked] = useState(questions ?? false);
  const toggleQuestions = (enabled: boolean) => {
    setAsked(enabled);
    start(async () => {
      if (await setQuestionNotices(locale, enabled)) setState("idle");
      else {
        setAsked(!enabled);
        setState("failed");
      }
    });
  };
  const disconnect = () =>
    start(async () => {
      if (await disconnectTelegram(locale)) {
        setState("idle");
        router.refresh();
      } else setState("failed");
    });
  return (
    <section aria-labelledby="telegram-title" className={className}>
      <h2 id="telegram-title" className="text-lg font-semibold tracking-tight">
        {t.title}
      </h2>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        {linked ? (
          <>
            <p className="text-sm">{t.connected}</p>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={disconnect}
            >
              {t.disconnect}
            </Button>
          </>
        ) : (
          <Button type="button" disabled={pending} onClick={connect}>
            {t.connect}
          </Button>
        )}
      </div>
      {linked && questions !== null && (
        <label className="mt-3 flex min-h-11 w-fit items-center gap-3">
          <input
            type="checkbox"
            checked={asked}
            disabled={pending}
            onChange={(event) => toggleQuestions(event.target.checked)}
            className="size-5 accent-primary"
          />
          <span>{t.questions}</span>
        </label>
      )}
      <p aria-live="polite" role="status" className="mt-3 text-sm">
        {state === "waiting" && !linked && t.waiting}
        {state === "failed" && <span className="text-danger">{t.failed}</span>}
      </p>
    </section>
  );
}
