import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { BannerForm } from "@/features/banners/form";
import { bannerMessages } from "@/features/banners/messages";
import { formatPostDate } from "@/features/feed/messages";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function EditBannerPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !z.uuid().safeParse(id).success) notFound();
  const { client } = await requireStaff(locale, "banners");
  const result = await client
    .from("site_banners")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw new Error("Unable to load the banner");
  if (!result.data) notFound();
  const t = bannerMessages[locale];
  const now = new Date();
  const iso = result.data.created_at;
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <Link
        href={`/${locale}/admin/banners`}
        className="block w-fit text-sm underline"
      >
        {t.back}
      </Link>
      <h1 className="text-3xl font-semibold">{t.edit}</h1>
      <BannerForm
        locale={locale}
        banner={result.data}
        today={{
          iso,
          ru: formatPostDate(iso, "ru", now),
          he: formatPostDate(iso, "he", now),
        }}
      />
    </section>
  );
}
