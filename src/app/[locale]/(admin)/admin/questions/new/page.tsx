import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { readQuestionLabels } from "@/features/questions/data";
import { QuestionEditor } from "@/features/questions/admin-forms";
import { adminQuestionMessages as t } from "@/features/questions/messages";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function NewQuestionPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireStaff(locale, "questions.edit");
  const labels = await readQuestionLabels("ru");
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <Link href={`/${locale}/admin/questions`} className="text-sm underline">
        {t.back}
      </Link>
      <h1 className="text-3xl font-semibold">{t.newQuestion}</h1>
      <QuestionEditor
        locale={locale}
        question={null}
        categories={labels.categories}
        cities={labels.cities}
      />
    </section>
  );
}
