"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { chatMessages } from "./messages";
import type { ChatMessage, ChatThread, ThreadSummary } from "./schema";
import type { ProductAttachment } from "@/features/products/schema";
import { AttachedProduct } from "@/features/products/attachment";
import { productMessages } from "@/features/products/messages";

async function jsonFetch(url: string, body?: unknown, signal?: AbortSignal) {
  const response = await fetch(url, {
    cache: "no-store",
    signal,
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "unavailable");
  return data;
}
function errorText(error: unknown, locale: Locale) {
  const t = chatMessages[locale];
  const code = error instanceof Error ? error.message : "unavailable";
  return code in t ? t[code as keyof typeof t] : t.unavailable;
}
const announce = () => window.dispatchEvent(new Event("mesto-chat-change"));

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

export function NewMessage({
  locale,
  slug,
  nonce: initialNonce,
  product,
}: {
  locale: Locale;
  slug: string;
  nonce: string;
  product?: ProductAttachment | null;
}) {
  const t = chatMessages[locale];
  const router = useRouter();
  const [nonce] = useState(initialNonce);
  const [attachment, setAttachment] = useState(product ?? null);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  return (
    <form
      className="surface-card mt-6 space-y-5 rounded-3xl border border-border bg-surface p-5 sm:p-7"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy.current) return;
        busy.current = true;
        setPending(true);
        setError("");
        try {
          const data = await jsonFetch("/api/messages", {
            profile: slug,
            name,
            text,
            nonce,
            ...(attachment ? { productId: attachment.id } : {}),
          });
          announce();
          router.push(`/${locale}/messages/${data.id}`);
        } catch (e) {
          setError(errorText(e, locale));
        } finally {
          busy.current = false;
          setPending(false);
        }
      }}
    >
      <div>
        <label htmlFor="chat-name" className="block font-medium">
          {t.name}
        </label>
        <input
          id="chat-name"
          name="name"
          required
          minLength={2}
          maxLength={80}
          autoComplete="name"
          dir="auto"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={pending}
          className="mt-2 w-full rounded-xl border border-border p-3"
        />
      </div>
      <p className="text-sm text-foreground/70">{t.nameHint}</p>
      {attachment && (
        <div className="space-y-2">
          <AttachedProduct product={attachment} locale={locale} />
          <button
            type="button"
            disabled={pending}
            onClick={() => setAttachment(null)}
            className="min-h-11 text-sm text-foreground/70 underline"
          >
            {productMessages[locale].removeAttachment}
          </button>
        </div>
      )}
      <div>
        <label htmlFor="chat-new-message" className="block font-medium">
          {t.text}
        </label>
        <textarea
          id="chat-new-message"
          name="message"
          required
          maxLength={2000}
          rows={6}
          dir="auto"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={pending}
          className="mt-2 w-full rounded-xl border border-border p-3"
        />
      </div>
      <p className="text-xs text-foreground/70">{t.privacy}</p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button disabled={pending || !name.trim() || !text.trim()}>
        {pending ? t.sending : t.send}
      </Button>
    </form>
  );
}

export function ThreadList({ locale }: { locale: Locale }) {
  const t = chatMessages[locale];
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<ThreadSummary[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    const load = async () => {
      if (document.hidden || running) return;
      running = true;
      try {
        const data = await jsonFetch(
          `/api/messages?page=${page}`,
          undefined,
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setItems(data.threads);
          setHasMore(data.hasMore);
          setError("");
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(errorText(e, locale));
      } finally {
        running = false;
      }
    };
    void load();
    const timer = setInterval(() => void load(), 10_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [page, locale, reload]);
  return (
    <div className="thread-list mt-7 space-y-4">
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <Button variant="outline" onClick={() => setReload((x) => x + 1)}>
        {t.refresh}
      </Button>
      {!items && !error && <p role="status">{t.loading}</p>}
      {items?.length === 0 && (
        <div className="message-empty surface-card rounded-3xl border border-border bg-surface p-8 text-center">
          <h2 className="text-xl font-semibold">{t.empty}</h2>
          <p className="mt-3 text-foreground/70">{t.emptyHint}</p>
          <Link
            href={`/${locale}?view=catalog#catalog`}
            className="mt-4 inline-block underline"
          >
            {t.catalog}
          </Link>
        </div>
      )}
      <ul className="space-y-3">
        {items?.map((item) => (
          <li key={item.id}>
            <Link
              href={`/${locale}/messages/${item.id}`}
              className="thread-row surface-card block min-w-0 rounded-2xl border border-border bg-surface p-5 hover:border-primary/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-foreground/70">
                    {item.is_professional ? t.client : t.professional}
                  </p>
                  <h2 dir="auto" className="break-words text-lg font-semibold">
                    {item.label}
                  </h2>
                </div>
                {item.unread_count > 0 && (
                  <span
                    aria-label={`${t.unread}: ${item.unread_count}`}
                    className="rounded-full bg-primary px-2 py-1 text-xs text-primary-foreground"
                  >
                    {item.unread_count}
                  </span>
                )}
              </div>
              <p
                dir="auto"
                className="mt-2 line-clamp-2 break-words text-sm text-foreground/70"
              >
                {item.last_body}
              </p>
              {(item.blocked_by_me || item.blocked_by_other) && (
                <p className="mt-2 text-xs text-foreground/70">{t.blocked}</p>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex gap-3">
        <Button
          variant="outline"
          disabled={page === 1}
          onClick={() => {
            setPage((x) => x - 1);
            setItems(null);
          }}
        >
          {t.previous}
        </Button>
        <Button
          variant="outline"
          disabled={!hasMore}
          onClick={() => {
            setPage((x) => x + 1);
            setItems(null);
          }}
        >
          {t.next}
        </Button>
      </div>
    </div>
  );
}

export function ChatRoom({
  locale,
  initial,
  nonce: initialNonce,
  product,
}: {
  locale: Locale;
  initial: ChatThread;
  nonce: string;
  product?: ProductAttachment | null;
}) {
  const t = chatMessages[locale];
  const [attachment, setAttachment] = useState(product ?? null);
  const [thread, setThread] = useState(initial);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasOlder, setHasOlder] = useState(false);
  const [pending, setPending] = useState(false);
  const [text, setText] = useState("");
  const [nonce, setNonce] = useState(initialNonce);
  const [error, setError] = useState("");
  const [readingOlder, setReadingOlder] = useState(false);
  const latest = useRef(0),
    read = useRef(0),
    inFlight = useRef<{ signal?: AbortSignal } | null>(null),
    sending = useRef(false),
    stick = useRef(true);
  const log = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const markRead = useCallback(async () => {
    if (
      !latest.current ||
      latest.current <= read.current ||
      document.hidden ||
      !document.hasFocus() ||
      !stick.current
    )
      return;
    const id = latest.current;
    try {
      await jsonFetch(`/api/messages/${initial.id}`, {
        intent: "read",
        messageId: id,
      });
      read.current = Math.max(read.current, id);
      announce();
    } catch {
      /* Retry on the next visible refresh. */
    }
  }, [initial.id]);
  const load = useCallback(
    async (before?: number, signal?: AbortSignal) => {
      if (inFlight.current && !inFlight.current.signal?.aborted) return;
      const flight = { signal };
      inFlight.current = flight;
      try {
        const query = before
          ? `?before=${before}`
          : latest.current
            ? `?after=${latest.current}`
            : "";
        const data: {
          thread: ChatThread;
          messages: ChatMessage[];
          hasOlder: boolean;
        } = await jsonFetch(
          `/api/messages/${initial.id}${query}`,
          undefined,
          signal,
        );
        if (signal?.aborted) return;
        setThread(data.thread);
        if (before || !latest.current) setHasOlder(data.hasOlder);
        latest.current = Math.max(
          latest.current,
          ...data.messages.map((m) => m.id),
        );
        setMessages((old) =>
          Array.from(
            new Map([...old, ...data.messages].map((m) => [m.id, m])).values(),
          ).sort((a, b) => a.id - b.id),
        );
        setLoading(false);
        if (!before) void markRead();
      } catch (e) {
        if (!signal?.aborted) {
          setError(errorText(e, locale));
          setLoading(false);
        }
      } finally {
        if (inFlight.current === flight) inFlight.current = null;
      }
    },
    [initial.id, locale, markRead],
  );
  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => {
      if (!document.hidden) void load(undefined, controller.signal);
    };
    refresh();
    const timer = setInterval(refresh, 8_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [load]);
  useEffect(() => {
    if (stick.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length]);
  const blocked = thread.blockedByMe || thread.blockedByOther;
  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-foreground/70">{t.polling}</p>
        <Button
          variant="outline"
          disabled={pending}
          onClick={async () => {
            if (sending.current) return;
            sending.current = true;
            setPending(true);
            setError("");
            try {
              await jsonFetch(`/api/messages/${thread.id}`, {
                intent: "block",
                blocked: !thread.blockedByMe,
              });
              setThread((old) => ({ ...old, blockedByMe: !old.blockedByMe }));
              announce();
            } catch (e) {
              setError(errorText(e, locale));
            } finally {
              sending.current = false;
              setPending(false);
            }
          }}
        >
          {thread.blockedByMe ? t.unblock : t.block}
        </Button>
      </div>
      {error && (
        <div role="alert" className="text-sm text-danger">
          {error}
          <button
            type="button"
            className="ms-3 underline"
            onClick={() => {
              setError("");
              void load();
            }}
          >
            {t.refresh}
          </button>
        </div>
      )}
      {hasOlder && (
        <Button
          variant="outline"
          disabled={readingOlder}
          onClick={async () => {
            setReadingOlder(true);
            stick.current = false;
            try {
              await load(messages[0]?.id);
            } finally {
              setReadingOlder(false);
            }
          }}
        >
          {t.older}
        </Button>
      )}
      {loading && <p role="status">{t.loading}</p>}
      <div
        ref={log}
        onScroll={() => {
          if (log.current) {
            stick.current =
              log.current.scrollHeight -
                log.current.scrollTop -
                log.current.clientHeight <
              80;
            if (stick.current) void markRead();
          }
        }}
        role="log"
        aria-label={locale === "ru" ? "Переписка" : "השיחה"}
        aria-live="polite"
        className="chat-log max-h-[60dvh] min-h-40 space-y-3 overflow-y-auto rounded-3xl border border-border bg-surface p-4 sm:p-6"
      >
        {messages.map((message) => (
          <div
            key={message.id}
            className={`max-w-[90%] rounded-2xl p-3 sm:max-w-[80%] ${message.mine ? "ms-auto bg-primary/10" : "me-auto bg-background"}`}
          >
            <p className="mb-1 text-xs font-medium text-foreground/70">
              {message.mine ? t.you : thread.label}
            </p>
            <p
              dir="auto"
              className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
            >
              {message.text}
            </p>
            {message.product && (
              <div className="mt-3">
                <AttachedProduct product={message.product} locale={locale} />
              </div>
            )}
            <time
              dateTime={message.createdAt}
              className="mt-2 block text-xs text-foreground/70"
            >
              {new Date(message.createdAt).toLocaleString(
                locale === "he" ? "he-IL" : "ru-RU",
                {
                  timeZone: "Asia/Jerusalem",
                  dateStyle: "short",
                  timeStyle: "short",
                },
              )}
            </time>
          </div>
        ))}
        <div ref={end} />
      </div>
      {blocked ? (
        <p
          role="status"
          className="rounded-xl border border-border p-4 text-sm"
        >
          {thread.blockedByMe ? t.ownBlocked : t.otherBlocked} {t.blocked}
        </p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (sending.current || !text.trim()) return;
            sending.current = true;
            setPending(true);
            setError("");
            try {
              const body = text;
              const data = await jsonFetch(`/api/messages/${thread.id}`, {
                intent: "send",
                text: body,
                nonce,
                ...(attachment ? { productId: attachment.id } : {}),
              });
              setText("");
              setAttachment(null);
              if (attachment)
                window.history.replaceState(
                  null,
                  "",
                  `/${locale}/messages/${thread.id}`,
                );
              setNonce(crypto.randomUUID());
              if (data.id)
                setMessages((old) =>
                  old.some((m) => m.id === data.id)
                    ? old
                    : [
                        ...old,
                        {
                          id: data.id,
                          text: body.trim(),
                          mine: true,
                          createdAt: new Date().toISOString(),
                          product: attachment,
                        },
                      ].sort((a, b) => a.id - b.id),
                );
              stick.current = true;
              await load();
              announce();
            } catch (e) {
              setError(errorText(e, locale));
            } finally {
              sending.current = false;
              setPending(false);
            }
          }}
        >
          {attachment && (
            <div className="space-y-2">
              <AttachedProduct product={attachment} locale={locale} />
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setAttachment(null);
                  window.history.replaceState(
                    null,
                    "",
                    `/${locale}/messages/${thread.id}`,
                  );
                }}
                className="min-h-11 text-sm text-foreground/70 underline"
              >
                {productMessages[locale].removeAttachment}
              </button>
            </div>
          )}
          <div>
            <label htmlFor="chat-message" className="block font-medium">
              {t.text}
            </label>
            <textarea
              id="chat-message"
              name="message"
              dir="auto"
              required
              maxLength={2000}
              rows={3}
              value={text}
              onChange={(event) => setText(event.target.value)}
              disabled={pending}
              className="mt-2 w-full rounded-xl border border-border bg-surface p-3"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-foreground/70">
              {text.length}/2000
            </span>
            <Button disabled={pending || !text.trim()}>
              {pending ? t.sending : t.send}
            </Button>
          </div>
        </form>
      )}
      <p className="text-xs text-foreground/70">{t.privacy}</p>
    </div>
  );
}
