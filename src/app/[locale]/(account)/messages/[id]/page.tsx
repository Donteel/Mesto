import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { z } from "zod";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireChatUser, readThread } from "@/features/messages/server";
import { ChatRoom } from "@/features/messages/client";
import { readContactProduct } from "@/features/products/data";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Conversation({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ product?: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !z.uuid().safeParse(id).success) notFound();
  const query = await searchParams;
  if (query.product !== undefined && !z.uuid().safeParse(query.product).success)
    notFound();
  const { client, user } = await requireChatUser(
    locale,
    `/${locale}/messages/${id}${query.product ? `?product=${query.product}` : ""}`,
  );
  const thread = await readThread(client, id, user.id);
  if (!thread) notFound();
  const product = await readContactProduct(thread.profileSlug, query.product);
  return (
    <ChatRoom
      key={`${id}:${product?.id ?? "plain"}`}
      locale={locale}
      initial={thread}
      nonce={randomUUID()}
      product={product}
      userId={user.id}
    />
  );
}
