import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import {
  readMarketingConsent,
  requireConsent,
} from "@/features/consent/server";
import { NewsletterSetting } from "@/features/consent/newsletter";
import { AccountShell } from "@/components/layout/account-shell";
import { readAccountIdentity } from "@/features/account/data";
import { AccountIdentityForm } from "@/features/account/form";
import { accountMessages } from "@/features/account/messages";
import { AccountDeletion } from "@/features/account/deletion";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function PersonalData({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client, user } = await requireUser(locale);
  await requireConsent(client, user.id, locale, `/${locale}/dashboard`);
  const [identity, subscribed, profile] = await Promise.all([
    readAccountIdentity(client, user.id),
    readMarketingConsent(client, user.id),
    client.from("profiles").select("id").eq("owner_id", user.id).maybeSingle(),
  ]);
  if (profile.error) throw new Error("Unable to load profile");
  // A specialist has one name and photo: the profile's. The separate account
  // name and photo are for people who only write to specialists.
  const specialist = Boolean(profile.data);
  const t = accountMessages[locale];
  return (
    <AccountShell locale={locale} user={user}>
      <Link
        href={`/${locale}/dashboard`}
        className="mb-5 inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4"
      >
        {t.back}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {t.settingsTitle}
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground/70">
        {t.settingsHint}
      </p>
      {user.email && (
        <p className="mt-6 max-w-2xl text-sm">
          {t.signedInAs}{" "}
          <bdi dir="ltr" className="font-semibold">
            {user.email}
          </bdi>
        </p>
      )}
      {specialist ? (
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-foreground/70">
          {t.profileIdentity}{" "}
          <Link
            href={`/${locale}/dashboard`}
            className="font-medium text-primary underline underline-offset-4"
          >
            {t.openProfile}
          </Link>
        </p>
      ) : (
        <div className="mt-8">
          <AccountIdentityForm
            key={user.id}
            locale={locale}
            initial={identity}
            level={2}
          />
        </div>
      )}
      <NewsletterSetting locale={locale} subscribed={subscribed} />
      <AccountDeletion locale={locale} />
    </AccountShell>
  );
}
