import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { readOwnProfile } from "@/features/profiles/data";
import { ProfileHome } from "@/features/profiles/home";
import { AccountShell } from "@/components/layout/account-shell";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Dashboard({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { user, client } = await requireUser(locale);
  const { draft, works, city, category } = await readOwnProfile(
    client,
    user.id,
  );
  return (
    <AccountShell locale={locale} user={user}>
      <ProfileHome
        locale={locale}
        profile={draft}
        works={works}
        city={(locale === "ru" ? city?.name_ru : city?.name_he) ?? ""}
        category={
          (locale === "ru" ? category?.name_ru : category?.name_he) ?? ""
        }
      />
    </AccountShell>
  );
}
