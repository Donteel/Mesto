import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { createClient } from "@/lib/supabase/server";
import { initials } from "@/features/catalog/presentation";
import { chatMessages } from "@/features/messages/messages";
import { ChatAvatar } from "@/features/messages/messenger-ui";
import { chatDay, chatTime } from "@/features/messages/presentation";
import { profileMessages } from "@/features/profiles/messages";
import { settingsHref } from "@/features/settings/navigation";
import { accountMessages } from "./messages";
import type { AccountIdentity } from "./schema";
import { SpecialistOffer } from "./specialist-offer";
import styles from "./client-home.module.css";

type Client = Awaited<ReturnType<typeof createClient>>;
const CHAT_PREVIEW = 3;
const dayMonth = {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Jerusalem",
} as const;
const shortDay = {
  ru: new Intl.DateTimeFormat("ru-RU", dayMonth),
  he: new Intl.DateTimeFormat("he-IL", dayMonth),
};

/** Latest conversations, or null when they cannot be read right now. */
async function readRecentChats(client: Client) {
  const list = await client.rpc("list_chat_threads", { page_number: 1 });
  if (list.error) return null;
  const items = list.data.slice(0, CHAT_PREVIEW);
  if (!items.length) return [];
  const peers = await client.rpc("chat_peer_identities", {
    target_threads: items.map((item) => item.id),
  });
  const byThread = new Map(peers.data?.map((peer) => [peer.thread_id, peer]));
  return items.map((item) => ({
    ...item,
    label: byThread.get(item.id)?.label ?? item.label,
    avatarUrl: byThread.get(item.id)?.avatar_url ?? null,
  }));
}

/**
 * The cabinet of a person without a specialist page: their own page to look
 * at, not a form. Name and photo are edited in the settings.
 */
export async function ClientHome({
  client,
  locale,
  identity,
  email,
}: {
  client: Client;
  locale: Locale;
  identity: AccountIdentity;
  email: string;
}) {
  const t = accountMessages[locale];
  const c = chatMessages[locale];
  const chats = await readRecentChats(client);
  const today = chatDay(new Date().toISOString());
  const name = identity.displayName || email;
  return (
    <article
      aria-labelledby="client-name"
      className="public-profile profile-page"
    >
      <div className={`profile-cover profile-hero ${styles.cover}`} />
      <div className="profile-inner">
        <header className="profile-identity">
          <div className="profile-avatar">
            {identity.avatarUrl ? (
              <Image
                src={identity.avatarUrl}
                alt={profileMessages[locale].avatar}
                fill
                loading="eager"
                unoptimized
                sizes="140px"
                className="object-cover"
              />
            ) : (
              <span aria-hidden="true">{initials(name || "M")}</span>
            )}
          </div>
          <div className="profile-identity-text">
            <h1 id="client-name" dir="auto">
              {name}
            </h1>
          </div>
        </header>
        <div className="profile-actions-anchor">
          <div className="profile-actions">
            <Link
              href={`${settingsHref(locale, `/${locale}/dashboard`)}#profile`}
              className="profile-primary-action"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M4 20h4L19 9l-4-4L4 16Z" />
                <path d="m13 7 4 4" />
              </svg>
              {profileMessages[locale].edit}
            </Link>
          </div>
        </div>
        <div className={styles.body}>
          {chats && (
            <section aria-labelledby="client-chats" className={styles.section}>
              <div className="profile-section-head">
                <h2 id="client-chats">{c.title}</h2>
                {chats.length > 0 && (
                  <Link href={`/${locale}/messages`} className={styles.all}>
                    {t.allChats}
                  </Link>
                )}
              </div>
              {chats.length > 0 ? (
                <ul className={styles.chats}>
                  {chats.map((chat) => (
                    <li key={chat.id}>
                      <Link
                        href={`/${locale}/messages/${chat.id}`}
                        className={styles.chat}
                      >
                        <ChatAvatar label={chat.label} src={chat.avatarUrl} />
                        <span className={styles.copy}>
                          <span dir="auto" className={styles.name}>
                            {chat.label}
                          </span>
                          <span dir="auto" className={styles.last}>
                            {chat.blocked_by_me || chat.blocked_by_other
                              ? c.chatBlocked
                              : chat.last_body || c.productMessage}
                          </span>
                        </span>
                        <span className={styles.meta}>
                          <time dateTime={chat.updated_at}>
                            {chatDay(chat.updated_at) === today
                              ? chatTime(chat.updated_at, locale)
                              : shortDay[locale].format(
                                  new Date(chat.updated_at),
                                )}
                          </time>
                          {chat.unread_count > 0 && (
                            <span
                              className={styles.unread}
                              aria-label={`${c.unread}: ${chat.unread_count}`}
                            >
                              {chat.unread_count > 99
                                ? "99+"
                                : chat.unread_count}
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className={styles.empty}>
                  <p>{c.empty}</p>
                  <Link
                    href={`/${locale}?view=catalog#catalog`}
                    className={styles.all}
                  >
                    {t.findSpecialist}
                  </Link>
                </div>
              )}
            </section>
          )}
          <SpecialistOffer locale={locale} />
        </div>
      </div>
    </article>
  );
}
