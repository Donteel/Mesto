import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { MessengerEmpty } from "@/features/messages/messenger";
import { requireChatUser } from "@/features/messages/server";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Messages({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireChatUser(locale, `/${locale}/messages`);
  return <MessengerEmpty locale={locale} />;
}
