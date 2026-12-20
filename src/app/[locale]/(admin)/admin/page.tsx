import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { centerMessages } from "@/features/admin/center-messages";

export const metadata: Metadata = { title: "Mesto · Admin" };
export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdmin(locale);
  const t = centerMessages[locale];
  return (
    <section className="space-y-7 py-8 sm:py-12">
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {(
          [
            ["profiles", t.users],
            ["news", t.news],
            ["questions", t.questions],
            ["feed", t.feed],
            ["team", t.team],
            ["categories", t.categories],
            ["analytics", t.analytics],
            ["links", t.links],
          ] as const
        ).map(([path, title]) => (
          <Link
            key={path}
            href={`/${locale}/admin/${path}`}
            className="rounded-2xl border border-border bg-surface p-6 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          >
            <h2 className="text-xl font-semibold">{title}</h2>
          </Link>
        ))}
      </div>
    </section>
  );
}
