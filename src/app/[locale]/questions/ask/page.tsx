import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { questionMessages } from "@/features/questions/messages";
import { readPublicReferences } from "@/features/references/data";
import { AskForm } from "@/features/questions/forms";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return {
    title: `${questionMessages[locale].askTitle} · Mesto`,
    robots: { index: false, follow: true },
  };
}

export default async function AskPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = questionMessages[locale];
  // The question can still be asked when the list is unavailable.
  const categories = await readPublicReferences("categories", locale).catch(
    () => [],
  );
  return (
    <section className="mx-auto max-w-2xl space-y-6 py-10 sm:py-14">
      <Link
        href={`/${locale}/questions`}
        className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4"
      >
        {t.backToList}
      </Link>
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {t.askTitle}
        </h1>
        <p className="text-foreground/70">{t.askIntro}</p>
      </header>
      <AskForm
        locale={locale}
        categories={categories.map((row) => ({
          code: row.code,
          label: locale === "he" ? row.name_he : row.name_ru,
          search: `${row.name_ru} ${row.name_he}`,
        }))}
      />
    </section>
  );
}
