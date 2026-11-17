import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { readAdminCategory } from "@/features/admin/categories/data";
import { CategoryForm } from "@/features/admin/categories/form";
import { categoryMessages } from "@/features/admin/categories/messages";

export default async function EditCategory({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; code: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { locale, code } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireAdmin(locale);
  const category = await readAdminCategory(client, code);
  if (!category) notFound();
  const t = categoryMessages[locale];
  return (
    <section className="space-y-6 py-8">
      <Link href={`/${locale}/admin/categories`} className="text-sm underline">
        {t.back}
      </Link>
      <h1 className="text-3xl font-semibold">{t.edit}</h1>
      <CategoryForm
        key={`${category.code}-${category.revision}`}
        locale={locale}
        category={category}
        saved={(await searchParams).saved === "1"}
      />
    </section>
  );
}
