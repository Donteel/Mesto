import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { AdminNavigation } from "@/features/admin/navigation";
import { centerMessages } from "@/features/admin/center-messages";
import { AdminAstryx } from "@/features/admin/astryx/provider";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { role } = await requireStaff(locale);
  const t = centerMessages[locale];
  return (
    <div className="min-w-0 py-6 sm:py-9">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-semibold">{t.title}</p>
        <Link
          href={`/${locale}/dashboard`}
          className="text-sm underline underline-offset-4"
        >
          {t.dashboard}
        </Link>
      </div>
      <AdminNavigation locale={locale} role={role} />
      <div className="min-w-0">
        <AdminAstryx locale={locale}>{children}</AdminAstryx>
      </div>
    </div>
  );
}
