import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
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
  const identity = await readAccountIdentity(client, user.id);
  return (
    <AccountShell locale={locale} user={user}>
      <Link
        href={`/${locale}/dashboard`}
        className="mb-5 inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4"
      >
        {accountMessages[locale].back}
      </Link>
      <AccountIdentityForm key={user.id} locale={locale} initial={identity} />
      <p className="mt-5 max-w-2xl text-sm leading-relaxed text-foreground/70">
        {accountMessages[locale].specialistHint}
      </p>
      <AccountDeletion locale={locale} />
    </AccountShell>
  );
}
