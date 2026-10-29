import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { z } from "zod";
import { notFound } from "next/navigation";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { requireChatUser, readThread } from "@/features/messages/server";
import { ChatRoom } from "@/features/messages/client";
import { chatMessages } from "@/features/messages/messages";
import { AccountShell } from "@/components/layout/account-shell";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Conversation({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !z.uuid().safeParse(id).success) notFound();
  const { client, user } = await requireChatUser(
    locale,
    `/${locale}/messages/${id}`,
  );
  const thread = await readThread(client, id, user.id);
  if (!thread) notFound();
  const t = chatMessages[locale];
  return (
    <AccountShell locale={locale} user={user}>
      <section className="mx-auto w-full max-w-3xl">
        <Link href={`/${locale}/messages`} className="text-sm underline">
          {t.back}
        </Link>
        <p className="mt-5 text-xs text-foreground/70">
          {thread.isProfessional ? t.client : t.professional}
        </p>
        <h1 dir="auto" className="mt-2 break-words text-3xl font-semibold">
          {thread.label}
        </h1>
        <ChatRoom
          key={id}
          locale={locale}
          initial={thread}
          nonce={randomUUID()}
        />
      </section>
    </AccountShell>
  );
}
