import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { requireChatUser } from "@/features/messages/server";
import { ThreadList } from "@/features/messages/client";
import { chatMessages } from "@/features/messages/messages";
import { AccountShell } from "@/components/layout/account-shell";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Messages({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { user } = await requireChatUser(locale, `/${locale}/messages`);
  const t = chatMessages[locale];
  return (
    <AccountShell locale={locale} user={user}>
      <section className="mx-auto w-full max-w-3xl">
        <Link href={`/${locale}/dashboard`} className="text-sm underline">
          {locale === "ru" ? "В кабинет" : "לאזור האישי"}
        </Link>
        <h1 className="mt-5 text-3xl font-semibold">{t.title}</h1>
        <ThreadList locale={locale} />
      </section>
    </AccountShell>
  );
}
