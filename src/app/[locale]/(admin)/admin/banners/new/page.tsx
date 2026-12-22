import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { BannerForm } from "@/features/banners/form";
import { bannerMessages } from "@/features/banners/messages";
import { formatPostDate } from "@/features/feed/messages";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function NewBannerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireStaff(locale, "banners");
  const t = bannerMessages[locale];
  const now = new Date();
  const iso = now.toISOString();
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <Link
        href={`/${locale}/admin/banners`}
        className="block w-fit text-sm underline"
      >
        {t.back}
      </Link>
      <h1 className="text-3xl font-semibold">{t.create}</h1>
      <BannerForm
        locale={locale}
        today={{
          iso,
          ru: formatPostDate(iso, "ru", now),
          he: formatPostDate(iso, "he", now),
        }}
      />
    </section>
  );
}
