"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { ThreadSummary } from "./schema";
import { chatMessages } from "./messages";
import { chatDate, chatDay, chatTime } from "./presentation";
import { ChatAvatar, ChatIcon } from "./messenger-ui";
import { jsonFetch } from "./transport";
import styles from "./messenger.module.css";
import { teamAvatar, teamCardPreview, teamMessages } from "./team";
import { TeamBadge } from "./team-card";

export function ThreadList({ locale }: { locale: Locale }) {
  const t = chatMessages[locale];
  const path = usePathname();
  const [items, setItems] = useState<ThreadSummary[] | null>(null);
  const [pages, setPages] = useState(1);
  const [query, setQuery] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    let running = false,
      queued = false;
    const load = async (): Promise<void> => {
      if (document.hidden || controller.signal.aborted) return;
      if (running) {
        queued = true;
        return;
      }
      running = true;
      setPending(true);
      try {
        const results: { threads: ThreadSummary[]; hasMore: boolean }[] =
          await Promise.all(
            Array.from({ length: pages }, (_, index) =>
              jsonFetch(
                `/api/messages?page=${index + 1}`,
                undefined,
                controller.signal,
              ),
            ),
          );
        if (controller.signal.aborted) return;
        setItems(
          Array.from(
            new Map(
              results
                .flatMap((result) => result.threads)
                .map((item) => [
                  item.id,
                  item.team
                    ? { ...item, label: teamMessages[locale].name }
                    : item,
                ]),
            ).values(),
          ).sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
        );
        setHasMore(results.at(-1)?.hasMore ?? false);
        setError(false);
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        running = false;
        if (!controller.signal.aborted) {
          setPending(false);
          if (queued) {
            queued = false;
            void load();
          }
        }
      }
    };
    void load();
    const timer = setInterval(() => void load(), 10_000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("mesto-chat-change", load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("mesto-chat-change", load);
    };
  }, [pages, reload, locale]);

  const normalized = query
    .trim()
    .toLocaleLowerCase(locale === "he" ? "he-IL" : "ru-RU");
  const filtered = items?.filter((item) =>
    `${item.label} ${lastText(item, locale) ?? ""}`
      .toLocaleLowerCase(locale === "he" ? "he-IL" : "ru-RU")
      .includes(normalized),
  );
  return (
    <>
      <div className={styles.search}>
        <ChatIcon name="search" />
        <label className="sr-only" htmlFor="chat-search">
          {t.search}
        </label>
        <input
          id="chat-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t.search}
        />
      </div>
      <div className={styles.threadScroll} ref={list}>
        {error && (
          <p className={styles.listNotice} role="alert">
            {t.unavailable}{" "}
            <button onClick={() => setReload((n) => n + 1)}>{t.refresh}</button>
          </p>
        )}
        {!items && !error && (
          <p role="status" className={styles.listNotice}>
            {t.loading}
          </p>
        )}
        {items?.length === 0 && (
          <div className={styles.listEmpty}>
            <ChatIcon name="chat" />
            <h2>{t.empty}</h2>
            <p>{t.emptyHint}</p>
            <Link href={`/${locale}?view=catalog#catalog`}>{t.catalog}</Link>
          </div>
        )}
        {normalized && items && (
          <p className={styles.searchHint}>
            {hasMore ? t.searchLoaded : t.searchResults}
          </p>
        )}
        {items && items.length > 0 && filtered?.length === 0 && (
          <p className={styles.listNotice}>{t.noChats}</p>
        )}
        <ul className={styles.threadList}>
          {filtered?.map((item) => (
            <li key={item.id}>
              <Link
                className={styles.threadRow}
                href={`/${locale}/messages/${item.id}`}
                aria-current={
                  path === `/${locale}/messages/${item.id}` ? "page" : undefined
                }
              >
                <ChatAvatar
                  label={item.label}
                  assetId={item.team ? null : item.avatar_asset_id}
                  src={item.team ? teamAvatar : item.avatar_url}
                />
                <div className={styles.threadCopy}>
                  <div className={styles.threadTop}>
                    <h2 dir="auto">
                      {item.label}
                      {item.team && <TeamBadge locale={locale} />}
                    </h2>
                    <time
                      dateTime={item.updated_at}
                      title={chatDate(item.updated_at, locale)}
                    >
                      {chatDay(item.updated_at) ===
                      chatDay(new Date().toISOString())
                        ? chatTime(item.updated_at, locale)
                        : new Intl.DateTimeFormat(
                            locale === "he" ? "he-IL" : "ru-RU",
                            {
                              day: "numeric",
                              month: "short",
                              timeZone: "Asia/Jerusalem",
                            },
                          ).format(new Date(item.updated_at))}
                    </time>
                  </div>
                  <div className={styles.threadBottom}>
                    <p dir="auto">
                      {item.peer_deleted
                        ? t.accountDeleted
                        : item.blocked_by_me || item.blocked_by_other
                          ? t.chatBlocked
                          : lastText(item, locale) || t.productMessage}
                    </p>
                    {item.unread_count > 0 && (
                      <span
                        className={styles.unread}
                        aria-label={`${t.unread}: ${item.unread_count}`}
                      >
                        {item.unread_count > 99 ? "99+" : item.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        {hasMore && pages < 1000 && (
          <button
            className={styles.loadMore}
            disabled={pending}
            onClick={() => setPages((n) => n + 1)}
          >
            {pending ? t.loading : t.moreChats}
          </button>
        )}
      </div>
      <div className={styles.inboxFooter}>{t.privacy}</div>
    </>
  );
}

function lastText(item: ThreadSummary, locale: Locale) {
  return item.team_card
    ? teamCardPreview(item.team_card, locale)
    : item.last_body;
}
