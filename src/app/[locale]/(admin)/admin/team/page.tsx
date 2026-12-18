import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { teamAdminMessages } from "@/features/team-chat/messages";
import { teamCardSchema } from "@/features/messages/team";
import { TeamCardView } from "@/features/messages/team-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminTeamPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; slug?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams;
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .catch(1)
    .parse(query.page ?? 1);
  const slug = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(query.slug ?? "")
    ? query.slug!
    : null;
  const { client } = await requireAdmin(locale);
  const t = teamAdminMessages[locale];
  const [threads, preview] = await Promise.all([
    client.rpc("admin_team_threads", { page_number: page }),
    slug
      ? client.rpc("admin_weekly_report_preview", { target_slug: slug })
      : Promise.resolve(null),
  ]);
  if (threads.error) throw new Error("Team conversations unavailable");
  const items = threads.data.slice(0, 50);
  const previewData = preview?.data as
    Record<string, unknown> | null | undefined;
  const card = previewData ? teamCardSchema.safeParse(previewData).data : null;
  return (
    <section className="space-y-8 py-8 sm:py-12">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">{t.title}</h1>
        <p className="max-w-2xl text-foreground/75">{t.intro}</p>
      </div>
      {items.length === 0 ? (
        <p className="text-foreground/75">{t.empty}</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/${locale}/admin/team/${item.id}`}
                className="flex items-center gap-4 px-5 py-4 hover:bg-muted/40"
              >
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="font-medium">
                    {item.master_name}
                  </p>
                  <p dir="auto" className="truncate text-sm text-foreground/70">
                    {item.last_body}
                  </p>
                </div>
                {item.unread_count > 0 && (
                  <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
                    {item.unread_count} {t.unread}
                  </span>
                )}
                <time
                  className="text-xs text-foreground/60"
                  dateTime={item.updated_at}
                >
                  {new Intl.DateTimeFormat(
                    locale === "he" ? "he-IL" : "ru-RU",
                    {
                      day: "numeric",
                      month: "short",
                      timeZone: "Asia/Jerusalem",
                    },
                  ).format(new Date(item.updated_at))}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {threads.data.length > 50 && (
        <Link
          href={`/${locale}/admin/team?page=${page + 1}`}
          className="underline"
        >
          {t.more}
        </Link>
      )}
      <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <h2 className="text-xl font-semibold">{t.previewTitle}</h2>
        <p className="text-sm text-foreground/75">{t.previewHint}</p>
        <form className="flex flex-wrap items-end gap-3" method="get">
          <label className="grid gap-1 text-sm">
            {t.previewSlug}
            <input
              name="slug"
              defaultValue={slug ?? ""}
              dir="ltr"
              className="rounded-lg border border-border bg-background px-3 py-2"
            />
          </label>
          <Button type="submit">{t.previewShow}</Button>
        </form>
        {slug && !card && <p className="text-sm">{t.previewMissing}</p>}
        {card && (
          <div className="space-y-3">
            <p className="text-sm font-medium">
              {previewData?.would_send ? t.previewWouldSend : t.previewSkip}
            </p>
            <div className="max-w-md rounded-2xl border border-border bg-background p-4">
              <TeamCardView card={card} locale={locale} />
            </div>
          </div>
        )}
      </section>
    </section>
  );
}
