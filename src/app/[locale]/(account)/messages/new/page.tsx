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
import { readContactProduct } from "@/features/products/data";
import { z } from "zod";
import { paletteForColor } from "@/features/appearance/palettes";
import {
  readAccountIdentity,
  readOwnPageName,
  providerName,
} from "@/features/account/data";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Contact({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ profile?: string; product?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams;
  const slug = contactSlug.safeParse(query.profile);
  if (!slug.success) notFound();
  if (query.product !== undefined && !z.uuid().safeParse(query.product).success)
    notFound();
  const productQuery = query.product ? `&product=${query.product}` : "";
  const { client, user } = await requireChatUser(
    locale,
    `/${locale}/messages/new?profile=${slug.data}${productQuery}`,
  );
  const existing = await client
    .from("chat_threads")
    .select("id")
    .eq("customer_id", user.id)
    .eq("profile_slug", slug.data)
    .maybeSingle();
  if (existing.error) throw new Error("Chat unavailable");
  if (existing.data)
    redirect(
      `/${locale}/messages/${existing.data.id}${query.product ? `?product=${query.product}` : ""}`,
    );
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
      <div className="flex h-full items-center justify-center p-6">
        <section className="mx-auto w-full max-w-2xl">
          <h1 className="text-2xl font-semibold">{t.title}</h1>
          <p className="my-5">{t.self}</p>
          <Link href={`/${locale}/messages`} className="underline">
            {t.back}
          </Link>
        </section>
      </div>
    );
  const profile = await publicClient()
    .from("published_profiles")
    .select("slug,display_name,avatar_asset_id,theme_color")
    .eq("slug", slug.data)
    .maybeSingle();
  if (profile.error) throw new Error("Profile unavailable");
  if (!profile.data) notFound();
  const product = await readContactProduct(slug.data, query.product);
  const identity = await readAccountIdentity(client, user.id);
  // What the master will see: the sender's own visible master page name wins,
  // then the account name. Google sign-in name is only a suggestion.
  const pageName = await readOwnPageName(client, user.id);
  return (
    <NewMessage
      key={product?.id ?? "plain"}
      locale={locale}
      slug={slug.data}
      label={profile.data.display_name}
      avatarAssetId={profile.data.avatar_asset_id}
      palette={
        profile.data.theme_color
          ? paletteForColor(profile.data.theme_color).id
          : null
      }
      nonce={randomUUID()}
      product={product}
      userId={user.id}
      knownName={pageName || identity.displayName}
      nameFromPage={!!pageName}
      suggestedName={providerName(user.user_metadata)}
    />
  );
}
