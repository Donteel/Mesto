import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { requireConsent } from "@/features/consent/server";
import { readEditor } from "@/features/profiles/data";
import { ProfileEditor } from "@/features/profiles/editor";
import { AccountShell } from "@/components/layout/account-shell";
import { needsProfileSetup } from "@/features/profiles/onboarding";
import { ProfileSetupWizard } from "@/features/profiles/setup-wizard";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function EditorPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client, user } = await requireUser(locale);
  await requireConsent(client, user.id, locale, `/${locale}/dashboard/profile`);
  const data = await readEditor(client, user.id, locale);
  return (
    <AccountShell locale={locale} user={user}>
      {needsProfileSetup(data.draft) ? (
        <ProfileSetupWizard
          key={user.id}
          ownerId={user.id}
          locale={locale}
          draft={data.draft}
          categories={data.categories}
          cities={data.cities}
        />
      ) : (
        <ProfileEditor
          key={user.id}
          ownerId={user.id}
          locale={locale}
          {...data}
        />
      )}
    </AccountShell>
  );
}
