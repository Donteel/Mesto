"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { chatMessages } from "./messages";

import { jsonFetch } from "./transport";
export { ThreadList } from "./thread-list";
export { ChatRoom } from "./chat-room";

export function MessagesLink({
  locale,
  variant = "header",
}: {
  locale: Locale;
  variant?: "header" | "account";
}) {
  const [count, setCount] = useState(0);
  const path = usePathname();
  const t = chatMessages[locale];
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    let queued = false;
    const load = async (): Promise<void> => {
      if (document.hidden || controller.signal.aborted) return;
      if (running) {
        queued = true;
        return;
      }
      running = true;
      try {
        const data = await jsonFetch(
          "/api/messages/unread",
          undefined,
          controller.signal,
        );
        if (!controller.signal.aborted) setCount(data.count);
      } catch {
        if (!controller.signal.aborted) setCount(0);
      } finally {
        running = false;
        if (queued && !controller.signal.aborted) {
          queued = false;
          void load();
        }
      }
    };
    void load();
    const timer = setInterval(() => void load(), 20_000);
    window.addEventListener("mesto-chat-change", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("mesto-chat-change", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [path]);
  return (
    <Link
      href={`/${locale}/messages`}
      aria-current={
        variant === "account" && path.startsWith(`/${locale}/messages`)
          ? "page"
          : undefined
      }
      className={
        variant === "account"
          ? "flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-transparent px-4 py-3 text-sm font-medium text-foreground/75 transition-colors hover:bg-primary/5 aria-[current=page]:border-primary/10 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary"
          : "inline-flex items-center gap-1 rounded-full border border-border bg-surface px-3 py-2.5 font-medium hover:bg-primary/5"
      }
    >
      {variant === "account" && (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          className="size-5 shrink-0"
        >
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-1 2V11.5a9 9 0 0 1 18 0Z" />
          <path d="M7 11h10M7 15h6" />
        </svg>
      )}
      {t.title}
      {count > 0 && (
        <span
          aria-label={`${t.unread}: ${count}`}
          className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

export { NewMessage } from "./new-room";
