"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { connectTelegram, disconnectTelegram } from "./actions";

const messages = {
  ru: {
    title: "Уведомления в Telegram",
    connect: "Подключить Telegram",
    connected: "Подключено. Новые сообщения приходят в Telegram.",
    waiting: "Нажмите «Start» в Telegram, затем обновите страницу.",
    disconnect: "Отключить",
    failed: "Не получилось. Попробуйте ещё раз.",
  },
  he: {
    title: "התראות ב־Telegram",
    connect: "חיבור Telegram",
    connected: "מחובר. הודעות חדשות מגיעות ל־Telegram.",
    waiting: "לחצו על Start ב־Telegram ואז רעננו את הדף.",
    disconnect: "ניתוק",
    failed: "לא הצליח. נסו שוב.",
  },
};

/** Settings: connect the site's bot to get new-message notices. */
export function TelegramSetting({
  locale,
  linked,
  className,
}: {
  locale: Locale;
  linked: boolean;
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
      <p aria-live="polite" role="status" className="mt-3 text-sm">
        {state === "waiting" && !linked && t.waiting}
        {state === "failed" && <span className="text-danger">{t.failed}</span>}
      </p>
    </section>
  );
}
