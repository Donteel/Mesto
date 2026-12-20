"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { useTabDraft } from "@/components/forms/use-tab-draft";
import { AttachedProduct } from "@/features/products/attachment";
import type { ProductAttachment } from "@/features/products/schema";
import { productMessages } from "@/features/products/messages";
import { chatMessages } from "./messages";
import type { ChatBackground, ChatMessage, ChatThread } from "./schema";
import { ChatSettings } from "./chat-settings";
import { announce, jsonFetch } from "./transport";
import { chatDate, chatDay, chatTime } from "./presentation";
import { ChatAvatar, ChatIcon } from "./messenger-ui";
import styles from "./messenger.module.css";
import { teamAvatar, teamMessages } from "./team";
import { TeamBadge, TeamCardView } from "./team-card";

import { chatAttemptSchema, prepareChatAttempt } from "./attempt";

const draftSchema = z.object({
  text: z.string().max(2000),
  attempt: chatAttemptSchema.nullable(),
});
const emptyDraft = { text: "", attempt: null };

export function ChatRoom({
  locale,
  initial,
  nonce: initialNonce,
  product,
  userId,
}: {
  locale: Locale;
  initial: ChatThread;
  nonce: string;
  product?: ProductAttachment | null;
  userId: string;
}) {
  const t = chatMessages[locale];
  const draft = useTabDraft(
    `chat-draft:${userId}:${initial.id}`,
    emptyDraft,
    draftSchema,
    "chat-message-v1",
  );
  const text = draft.value.text;
  const [attachment, setAttachment] = useState(product ?? null);
  const [thread, setThread] = useState(initial);
  const label = thread.team ? teamMessages[locale].name : thread.label;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasOlder, setHasOlder] = useState(false);
  const [pending, setPending] = useState(false);
  const nextNonce = useRef(initialNonce);
  const [error, setError] = useState("");
  const [readingOlder, setReadingOlder] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savingBackground, setSavingBackground] = useState(false);
  const [backgroundError, setBackgroundError] = useState("");
  const latest = useRef(0),
    read = useRef(0);
  const inFlight = useRef<{ signal?: AbortSignal; done: Promise<void> } | null>(
    null,
  );
  const active = useRef(true);
  const revision = useRef(0);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const sending = useRef(false),
    stick = useRef(true);
  const log = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const prepend = useRef<{ height: number; top: number } | null>(null);

  const errorText = useCallback(
    (error: unknown) => {
      const code = error instanceof Error ? error.message : "unavailable";
      return code in t ? t[code as keyof typeof t] : t.unavailable;
    },
    [t],
  );

  const markRead = useCallback(async () => {
    if (
      !active.current ||
      window.location.pathname !== `/${locale}/messages/${initial.id}` ||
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
      /* Retry when the visible conversation next refreshes. */
    }
  }, [initial.id, locale]);

  const load = useCallback(
    async function fetchMessages(
      before?: number,
      signal?: AbortSignal,
    ): Promise<void> {
      if (inFlight.current && !inFlight.current.signal?.aborted) {
        if (before) {
          await inFlight.current.done;
          if (!active.current || signal?.aborted) return;
          return fetchMessages(before, signal);
        }
        return;
      }
      if (!active.current) return;
      let finish!: () => void;
      const flight = {
        signal,
        done: new Promise<void>((resolve) => {
          finish = resolve;
        }),
      };
      const requestRevision = revision.current;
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
        if (
          signal?.aborted ||
          !active.current ||
          requestRevision !== revision.current
        )
          return;
        setThread(data.thread);
        if (before || !latest.current) setHasOlder(data.hasOlder);
        latest.current = Math.max(
          latest.current,
          ...data.messages.map((m) => m.id),
        );
        if (before && log.current)
          prepend.current = {
            height: log.current.scrollHeight,
            top: log.current.scrollTop,
          };
        setMessages((old) =>
          Array.from(
            new Map([...old, ...data.messages].map((m) => [m.id, m])).values(),
          ).sort((a, b) => a.id - b.id),
        );
        setLoading(false);
        if (!before) void markRead();
      } catch (e) {
        if (!signal?.aborted && active.current) {
          setError(errorText(e));
          setLoading(false);
        }
      } finally {
        if (inFlight.current === flight) inFlight.current = null;
        finish();
      }
    },
    [initial.id, errorText, markRead],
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

  useLayoutEffect(() => {
    if (!log.current) return;
    if (prepend.current) {
      log.current.scrollTop =
        prepend.current.top + log.current.scrollHeight - prepend.current.height;
      prepend.current = null;
    } else if (stick.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);

  useLayoutEffect(() => {
    if (!textarea.current) return;
    textarea.current.style.height = "auto";
    textarea.current.style.height = `${Math.min(textarea.current.scrollHeight, 144)}px`;
  }, [text]);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node))
        menu.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const blocked =
    thread.blockedByMe || thread.blockedByOther || !!thread.peerDeleted;
  const background = thread.background ?? "none";
  const changeBackground = async (next: ChatBackground) => {
    if (next === background) return;
    const previous = background;
    setBackgroundError("");
    setSavingBackground(true);
    // The choice shows at once; a poll that started earlier must not undo it.
    revision.current++;
    setThread((old) => ({ ...old, background: next }));
    try {
      await jsonFetch(`/api/messages/${thread.id}`, {
        intent: "background",
        background: next,
      });
    } catch (e) {
      if (!active.current) return;
      setThread((old) => ({ ...old, background: previous }));
      setBackgroundError(
        e instanceof Error && e.message === "unauthorized"
          ? t.unauthorized
          : t.backgroundFailed,
      );
    } finally {
      revision.current++;
      if (active.current) setSavingBackground(false);
    }
  };
  const send = async () => {
    if (sending.current || blocked || !text.trim()) return;
    sending.current = true;
    setPending(true);
    setError("");
    try {
      const body = text;
      const attempt = prepareChatAttempt(
        draft.value.attempt,
        { text: body, productId: attachment?.id },
        draft.value.attempt ? crypto.randomUUID() : nextNonce.current,
      );
      draft.setValue({ text: body, attempt });
      const data = await jsonFetch(`/api/messages/${thread.id}`, {
        intent: "send",
        text: body,
        nonce: attempt.nonce,
        ...(attachment ? { productId: attachment.id } : {}),
      });
      announce();
      if (!active.current) return;
      draft.clear();
      setAttachment(null);
      if (attachment)
        window.history.replaceState(
          null,
          "",
          `/${locale}/messages/${thread.id}`,
        );
      nextNonce.current = crypto.randomUUID();
      stick.current = true;
      setAtBottom(true);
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
      await load();
      announce();
    } catch (e) {
      if (active.current) setError(errorText(e));
    } finally {
      sending.current = false;
      if (active.current) setPending(false);
      requestAnimationFrame(
        () =>
          active.current && textarea.current?.focus({ preventScroll: true }),
      );
    }
  };

  return (
    <div className={styles.room} data-palette={thread.palette ?? undefined}>
      <header className={styles.roomHeader}>
        <Link
          className={`${styles.iconButton} ${styles.mobileBack}`}
          href={`/${locale}/messages`}
          aria-label={t.back}
        >
          <ChatIcon name="back" />
        </Link>
        <ChatAvatar
          label={label}
          assetId={thread.team ? null : thread.avatarAssetId}
          src={thread.team ? teamAvatar : thread.avatarUrl}
        />
        <div className={styles.roomIdentity}>
          <h1 dir="auto">
            {label}
            {thread.team && <TeamBadge locale={locale} />}
          </h1>
          <p>
            {blocked
              ? t.chatBlocked
              : thread.team
                ? teamMessages[locale].subtitle
                : thread.isProfessional
                  ? t.client
                  : t.professional}
          </p>
        </div>
        <details
          className={styles.actions}
          ref={menu}
          onKeyDown={(event) => {
            if (event.key === "Escape" && menu.current) {
              menu.current.open = false;
              menu.current.querySelector("summary")?.focus();
            }
          }}
        >
          <summary
            className={styles.iconButton}
            aria-label={t.chatActions}
            title={t.chatActions}
          >
            <ChatIcon name="more" />
          </summary>
          <div className={styles.actionPanel}>
            <button
              type="button"
              className={styles.neutralAction}
              onClick={() => {
                if (menu.current) menu.current.open = false;
                setBackgroundError("");
                setSettingsOpen(true);
              }}
            >
              <ChatIcon name="settings" />
              {t.dialogSettings}
            </button>
            {!thread.team && !thread.peerDeleted && (
              <Link
                href={`/${locale}/p/${thread.profileSlug}`}
                onClick={() => {
                  if (menu.current) menu.current.open = false;
                }}
              >
                {t.profile}
              </Link>
            )}
            {!thread.peerDeleted && (
              <button
                disabled={pending}
                onClick={async () => {
                  if (sending.current) return;
                  sending.current = true;
                  setPending(true);
                  setError("");
                  try {
                    const targetBlocked = !thread.blockedByMe;
                    revision.current++;
                    await jsonFetch(`/api/messages/${thread.id}`, {
                      intent: "block",
                      blocked: targetBlocked,
                    });
                    revision.current++;
                    if (!active.current) return;
                    setThread((old) => ({
                      ...old,
                      blockedByMe: targetBlocked,
                    }));
                    announce();
                    if (menu.current) menu.current.open = false;
                  } catch (e) {
                    setError(errorText(e));
                  } finally {
                    sending.current = false;
                    setPending(false);
                  }
                }}
              >
                {thread.blockedByMe ? t.unblock : t.block}
              </button>
            )}
          </div>
        </details>
      </header>
      <ChatSettings
        locale={locale}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        palette={thread.palette ?? null}
        background={background}
        onBackground={(next) => void changeBackground(next)}
        pending={savingBackground}
        error={backgroundError}
      />
      {error && (
        <div role="alert" className={styles.error}>
          {error}
          <button
            type="button"
            onClick={() => {
              setError("");
              void load();
            }}
          >
            {t.refresh}
          </button>
        </div>
      )}
      <div className={styles.history} data-background={background}>
        <div
          ref={log}
          role="log"
          aria-label={t.conversation}
          aria-live="polite"
          aria-relevant="additions text"
          className={styles.log}
          onScroll={() => {
            if (!log.current) return;
            stick.current =
              log.current.scrollHeight -
                log.current.scrollTop -
                log.current.clientHeight <
              80;
            setAtBottom(stick.current);
            if (stick.current) void markRead();
          }}
        >
          {hasOlder && (
            <button
              className={styles.older}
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
              {readingOlder ? t.loading : t.older}
            </button>
          )}
          {loading && (
            <p role="status" className={styles.historyNotice}>
              {t.loading}
            </p>
          )}
          {!loading && messages.length === 0 && (
            <p className={styles.historyNotice}>{t.startConversation}</p>
          )}
          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const newDay =
              !previous ||
              chatDay(previous.createdAt) !== chatDay(message.createdAt);
            const grouped = !newDay && previous.mine === message.mine;
            return (
              <Fragment key={message.id}>
                {newDay && (
                  <div className={styles.dateDivider}>
                    <time dateTime={chatDay(message.createdAt)}>
                      {chatDate(message.createdAt, locale)}
                    </time>
                  </div>
                )}
                <div
                  className={styles.bubble}
                  data-mine={message.mine}
                  data-grouped={grouped}
                  data-team-card={Boolean(message.card) || undefined}
                >
                  <span className="sr-only">
                    {message.mine ? t.you : label}:{" "}
                  </span>
                  {thread.team && !message.mine && !grouped && (
                    <p className={styles.teamFrom} aria-hidden="true">
                      {label}
                      <TeamBadge locale={locale} />
                    </p>
                  )}
                  {message.card ? (
                    <TeamCardView card={message.card} locale={locale} />
                  ) : (
                    <p dir="auto" className={styles.messageText}>
                      {message.text}
                    </p>
                  )}
                  {message.product && (
                    <div className={styles.messageProduct}>
                      <AttachedProduct
                        product={message.product}
                        locale={locale}
                      />
                    </div>
                  )}
                  <div className={styles.messageMeta}>
                    <time
                      dateTime={message.createdAt}
                      title={chatDate(message.createdAt, locale)}
                    >
                      {chatTime(message.createdAt, locale)}
                    </time>
                    {message.mine && (
                      <span
                        className={styles.receipt}
                        aria-label={
                          message.id <= (thread.otherReadId ?? 0)
                            ? t.read
                            : t.sent
                        }
                        title={
                          message.id <= (thread.otherReadId ?? 0)
                            ? t.read
                            : t.sent
                        }
                      >
                        <ChatIcon
                          name={
                            message.id <= (thread.otherReadId ?? 0)
                              ? "read"
                              : "check"
                          }
                        />
                      </span>
                    )}
                  </div>
                </div>
              </Fragment>
            );
          })}
        </div>
        {!atBottom && (
          <button
            className={styles.jump}
            aria-label={t.latest}
            title={t.latest}
            onClick={() => {
              stick.current = true;
              setAtBottom(true);
              if (log.current) log.current.scrollTop = log.current.scrollHeight;
              void markRead();
            }}
          >
            <ChatIcon name="down" />
          </button>
        )}
      </div>
      {blocked ? (
        <p role="status" className={styles.blocked}>
          {thread.peerDeleted
            ? t.deletedClosed
            : `${thread.blockedByMe ? t.ownBlocked : t.otherBlocked} ${t.blocked}`}
        </p>
      ) : (
        <form
          className={styles.composer}
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          {attachment && (
            <div className={styles.attachment}>
              <AttachedProduct product={attachment} locale={locale} />
              <button
                type="button"
                className={styles.iconButton}
                aria-label={productMessages[locale].removeAttachment}
                disabled={pending}
                onClick={() => {
                  setAttachment(null);
                  window.history.replaceState(
                    null,
                    "",
                    `/${locale}/messages/${thread.id}`,
                  );
                }}
              >
                <ChatIcon name="close" />
              </button>
            </div>
          )}
          <div className={styles.composerRow}>
            <label htmlFor="chat-message" className="sr-only">
              {t.text}
            </label>
            <textarea
              ref={textarea}
              id="chat-message"
              name="message"
              dir="auto"
              required
              maxLength={2000}
              rows={1}
              value={text}
              onChange={(event) =>
                draft.setValue({ ...draft.value, text: event.target.value })
              }
              disabled={pending}
              placeholder={t.placeholder}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing &&
                  event.keyCode !== 229 &&
                  window.matchMedia("(pointer: fine)").matches
                ) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <button
              className={styles.send}
              disabled={pending || !text.trim()}
              aria-label={pending ? t.sending : t.send}
              title={t.send}
            >
              <ChatIcon name="send" />
            </button>
          </div>
          <div className={styles.composerHint}>
            <span>{draft.unavailable ? t.draftUnavailable : t.enterHint}</span>
            {text.length > 1800 && <span>{text.length}/2000</span>}
          </div>
        </form>
      )}
    </div>
  );
}
