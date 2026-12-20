import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { NewsEditor } from "@/features/news/editor";
import { newsMessages } from "@/features/news/messages";
export const metadata: Metadata = {
  title: "Mesto · Create News",
  robots: { index: false, follow: false },
};
export default async function CreateNews({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireStaff(locale, "news.edit");
  const t = newsMessages[locale];
  return (
    <section className="mx-auto max-w-3xl space-y-6 py-10 sm:py-16">
      <Link href={`/${locale}/admin/news`} className="text-sm underline">
        {t.manage}
      </Link>
      <h1 className="text-3xl font-semibold">{t.create}</h1>
      <NewsEditor locale={locale} id={randomUUID()} />
    </section>
  );
}
