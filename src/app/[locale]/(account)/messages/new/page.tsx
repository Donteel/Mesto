import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { requireChatUser } from "@/features/messages/server";
import { contactSlug } from "@/features/messages/schema";
import { NewMessage } from "@/features/messages/client";
import { chatMessages } from "@/features/messages/messages";
import { AccountShell } from "@/components/layout/account-shell";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Contact({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ profile?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const slug = contactSlug.safeParse((await searchParams).profile);
  if (!slug.success) notFound();
  const { client, user } = await requireChatUser(
    locale,
    `/${locale}/messages/new?profile=${slug.data}`,
  );
  const existing = await client
    .from("chat_threads")
    .select("id")
    .eq("customer_id", user.id)
    .eq("profile_slug", slug.data)
    .maybeSingle();
  if (existing.error) throw new Error("Chat unavailable");
  if (existing.data) redirect(`/${locale}/messages/${existing.data.id}`);
  const own = await client
    .from("profiles")
    .select("id")
    .eq("owner_id", user.id)
    .eq("slug", slug.data)
    .maybeSingle();
  if (own.error) throw new Error("Chat unavailable");
  const t = chatMessages[locale];
  if (own.data)
    return (
      <AccountShell locale={locale} user={user}>
        <section className="mx-auto w-full max-w-2xl">
          <h1 className="text-2xl font-semibold">{t.title}</h1>
          <p className="my-5">{t.self}</p>
          <Link href={`/${locale}/messages`} className="underline">
            {t.back}
          </Link>
        </section>
      </AccountShell>
    );
  const profile = await publicClient()
    .from("published_profiles")
    .select("slug,display_name")
    .eq("slug", slug.data)
    .maybeSingle();
  if (profile.error) throw new Error("Profile unavailable");
  if (!profile.data) notFound();
  return (
    <AccountShell locale={locale} user={user}>
      <section className="mx-auto w-full max-w-2xl">
        <Link href={`/${locale}/p/${slug.data}`} className="text-sm underline">
          {t.profile}
        </Link>
        <h1 className="mt-5 text-3xl font-semibold">{t.new}</h1>
        <p dir="auto" className="mt-3 break-words text-lg text-foreground/70">
          {profile.data.display_name}
        </p>
        <NewMessage locale={locale} slug={slug.data} nonce={randomUUID()} />
      </section>
    </AccountShell>
  );
}
