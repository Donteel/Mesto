import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { CategoryForm } from "@/features/admin/categories/form";
import { categoryMessages } from "@/features/admin/categories/messages";

export default async function NewCategory({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdmin(locale);
  const t = categoryMessages[locale];
  return (
    <section className="space-y-6 py-8">
      <Link href={`/${locale}/admin/categories`} className="text-sm underline">
        {t.back}
      </Link>
      <h1 className="text-3xl font-semibold">{t.create}</h1>
      <CategoryForm locale={locale} />
    </section>
  );
}
