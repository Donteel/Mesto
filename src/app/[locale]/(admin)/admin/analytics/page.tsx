import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import {
  analyticsEvents,
  summarizeAnalytics,
} from "@/features/analytics/schema";
import { analyticsMessages } from "@/features/analytics/messages";

export default async function AnalyticsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireAdmin(locale);
  const t = analyticsMessages[locale];
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const start = new Date(`${today}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  const { data, error } = await client
    .from("analytics_daily")
    .select("event,locale,count,has_query,has_city,has_category")
    .gte("day", start.toISOString().slice(0, 10))
    .lte("day", today)
    .limit(1000);
  const stats = summarizeAnalytics(data ?? []);
  const number = new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU");
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
      <p className="max-w-3xl text-foreground/70">{t.intro}</p>
      {error ? (
        <p role="status">{t.unavailable}</p>
      ) : (
        <>
          {!data?.length && <p>{t.empty}</p>}
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-start text-sm">
              <thead className="bg-surface">
                <tr>
                  {[t.action, t.ru, t.he, t.total].map((label) => (
                    <th
                      key={label}
                      scope="col"
                      className="p-3 text-start font-medium"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {analyticsEvents.map((event) => (
                  <tr key={event} className="border-t border-border">
                    <th scope="row" className="p-3 text-start font-normal">
                      {t.events[event]}
                    </th>
                    {(["ru", "he", "total"] as const).map((key) => (
                      <td key={key} className="p-3 tabular-nums">
                        {number.format(stats.events[event][key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-3">
            <h2 className="text-xl font-semibold">{t.search}</h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              {(["query", "city", "category", "combined"] as const).map(
                (key) => (
                  <div
                    key={key}
                    className="flex justify-between gap-4 rounded-xl border border-border p-3"
                  >
                    <dt>{t[key]}</dt>
                    <dd className="tabular-nums">
                      {number.format(stats.search[key])}
                    </dd>
                  </div>
                ),
              )}
            </dl>
          </div>
        </>
      )}
      <p className="max-w-3xl text-sm text-foreground/70">{t.note}</p>
    </section>
  );
}
