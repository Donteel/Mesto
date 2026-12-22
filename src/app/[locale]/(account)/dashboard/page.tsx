import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { requireConsent } from "@/features/consent/server";
import { readOwnProfile } from "@/features/profiles/data";
import { isProfileCreated } from "@/features/profiles/onboarding";
import { ProfileHome } from "@/features/profiles/home";
import { AccountShell } from "@/components/layout/account-shell";
import { readAccountIdentity } from "@/features/account/data";
import { AccountIdentityForm } from "@/features/account/form";
import { SpecialistOffer } from "@/features/account/specialist-offer";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Dashboard({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { user, client } = await requireUser(locale);
  await requireConsent(client, user.id, locale, `/${locale}/dashboard`);
  const { draft, works, products, category } = await readOwnProfile(
    client,
    user.id,
  );
  // People without a specialist page are clients: their cabinet is their
  // name and photo, with only an offer to open a page of their own.
  // A page still without category or area is not created yet either.
  if (!draft || !isProfileCreated(draft)) {
    const identity = await readAccountIdentity(client, user.id);
    return (
      <AccountShell locale={locale} user={user}>
        <AccountIdentityForm key={user.id} locale={locale} initial={identity} />
        <SpecialistOffer locale={locale} />
      </AccountShell>
    );
  }
  return (
    <AccountShell locale={locale} user={user}>
      <ProfileHome
        locale={locale}
        profile={draft}
        works={works}
        products={products}
        category={
          (locale === "ru" ? category?.name_ru : category?.name_he) ?? ""
        }
      />
    </AccountShell>
  );
}
