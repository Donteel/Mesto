import { notFound, permanentRedirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";

/** "Аккаунты" is now part of the merged list in /admin/profiles. */
export default async function AdminAccountsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireStaff(locale, "profiles.view");
  permanentRedirect(`/${locale}/admin/profiles?status=without_profile`);
}
