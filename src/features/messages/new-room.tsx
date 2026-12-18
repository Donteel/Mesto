"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startNavigationProgress } from "@/components/layout/navigation-progress";
import { z } from "zod";
import { useTabDraft } from "@/components/forms/use-tab-draft";
import type { Locale } from "@/i18n/config";
import type { ProductAttachment } from "@/features/products/schema";
import { AttachedProduct } from "@/features/products/attachment";
import { productMessages } from "@/features/products/messages";
import type { PaletteId } from "@/features/appearance/palettes";
import { ChatAvatar, ChatIcon } from "./messenger-ui";
import { announce, jsonFetch } from "./transport";
import { chatMessages } from "./messages";
import styles from "./messenger.module.css";

import { chatAttemptSchema, prepareChatAttempt } from "./attempt";
const schema = z.object({
  attempt: chatAttemptSchema.nullable(),
  name: z.string().max(80),
  text: z.string().max(2000),
});
const empty = { name: "", text: "", attempt: null };

export function NewMessage({
  locale,
  slug,
  label,
  nonce,
  product,
  userId,
  avatarAssetId,
  palette = null,
  knownName = "",
  nameFromPage = false,
  suggestedName = "",
}: {
  locale: Locale;
  slug: string;
  label: string;
  nonce: string;
  product?: ProductAttachment | null;
  userId: string;
  avatarAssetId?: string | null;
  /** Colors of the master's page; the conversation wears them. */
  palette?: PaletteId | null;
  /** Name the master will see now (own master page or account settings). */
  knownName?: string;
  /** knownName comes from the sender's own master page and is edited there. */
  nameFromPage?: boolean;
  /** Prefill for an empty account name, e.g. the Google sign-in name. */
  suggestedName?: string;
}) {
  const t = chatMessages[locale];
  const router = useRouter();
  const draft = useTabDraft(
    `chat-new:${userId}:${slug}`,
    { ...empty, name: knownName || suggestedName },
    schema,
    "chat-new-v1",
  );
  const [editingName, setEditingName] = useState(!knownName);
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editingName && knownName) nameInput.current?.focus();
  }, [editingName, knownName]);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const { text } = draft.value;
  // A known name is always used as is unless the person chose to change it.
  const name = editingName || nameFromPage ? draft.value.name : knownName;
  const sentName = nameFromPage ? knownName : name;
  const [attachment, setAttachment] = useState(product ?? null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (!textarea.current) return;
    textarea.current.style.height = "auto";
    textarea.current.style.height = `${Math.min(textarea.current.scrollHeight, 144)}px`;
  }, [text]);
  return (
    <div className={styles.room} data-palette={palette ?? undefined}>
      <header className={styles.roomHeader}>
        <Link
          href={`/${locale}/messages`}
          aria-label={t.back}
          className={`${styles.iconButton} ${styles.mobileBack}`}
        >
          <ChatIcon name="back" />
        </Link>
        <ChatAvatar label={label} assetId={avatarAssetId} />
        <div className={styles.roomIdentity}>
          <h1 dir="auto">{label}</h1>
          <p>{t.new}</p>
        </div>
        <details
          className={styles.actions}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }}
        >
          <summary className={styles.iconButton} aria-label={t.chatActions}>
            <ChatIcon name="more" />
          </summary>
          <div className={styles.actionPanel}>
            <Link href={`/${locale}/p/${slug}`}>{t.profile}</Link>
          </div>
        </details>
      </header>
      <form
        className={styles.newForm}
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy.current) return;
          busy.current = true;
          setPending(true);
          setError("");
          try {
            const attempt = prepareChatAttempt(
              draft.value.attempt,
              { name: sentName, text, productId: attachment?.id },
              draft.value.attempt ? crypto.randomUUID() : nonce,
            );
            draft.setValue({ name, text, attempt });
            const data = await jsonFetch("/api/messages", {
              profile: slug,
              name: sentName,
              text,
              nonce: attempt.nonce,
              ...(attachment ? { productId: attachment.id } : {}),
            });
            announce();
            if (!active.current) return;
            draft.clear();
            startNavigationProgress();
            router.push(`/${locale}/messages/${data.id}`);
          } catch (e) {
            if (!active.current) return;
            const code = e instanceof Error ? e.message : "unavailable";
            setError(code in t ? t[code as keyof typeof t] : t.unavailable);
            busy.current = false;
            setPending(false);
          }
        }}
      >
        <div className={styles.newChatBody}>
          <p className={styles.newChatIntro}>
            {t.startConversation}
            <br />
            {t.privacy}
          </p>
          {editingName && !nameFromPage ? (
            <div className={styles.nameField}>
              <label htmlFor="chat-name">{t.name}</label>
              <input
                ref={nameInput}
                id="chat-name"
                name="name"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                dir="auto"
                value={name}
                onChange={(event) =>
                  draft.setValue({
                    ...draft.value,
                    name: event.target.value,
                    text,
                  })
                }
                disabled={pending}
              />
              <p>{t.nameSaveHint}</p>
            </div>
          ) : (
            <div className={styles.nameKnown}>
              <p>
                {t.nameKnown} <strong dir="auto">{sentName}</strong>
              </p>
              {nameFromPage ? (
                <p className={styles.nameKnownHint}>{t.nameFromPage}</p>
              ) : (
                <button
                  type="button"
                  className={styles.nameChange}
                  disabled={pending}
                  onClick={() => {
                    draft.setValue({ ...draft.value, name: knownName, text });
                    setEditingName(true);
                  }}
                >
                  {t.nameChange}
                </button>
              )}
            </div>
          )}
        </div>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <div className={styles.composer}>
          {attachment && (
            <div className={styles.attachment}>
              <AttachedProduct product={attachment} locale={locale} />
              <button
                className={styles.iconButton}
                type="button"
                disabled={pending}
                aria-label={productMessages[locale].removeAttachment}
                onClick={() => setAttachment(null)}
              >
                <ChatIcon name="close" />
              </button>
            </div>
          )}
          <div className={styles.composerRow}>
            <label htmlFor="chat-new-message" className="sr-only">
              {t.text}
            </label>
            <textarea
              ref={textarea}
              id="chat-new-message"
              name="message"
              required
              maxLength={2000}
              rows={1}
              dir="auto"
              value={text}
              onChange={(event) =>
                draft.setValue({
                  ...draft.value,
                  name,
                  text: event.target.value,
                })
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
              disabled={pending || sentName.trim().length < 2 || !text.trim()}
              aria-label={pending ? t.sending : t.send}
              title={t.send}
            >
              <ChatIcon name="send" />
            </button>
          </div>
          <div className={styles.composerHint}>
            <span>{t.enterHint}</span>
            {text.length > 1800 && <span>{text.length}/2000</span>}
          </div>
        </div>
      </form>
    </div>
  );
}
