import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { analyticsEvents } from "@/features/analytics/schema";
import { analyticsMessages } from "@/features/analytics/messages";
import {
  DailyChart,
  EventsTable,
  TrendTiles,
  type EventRow,
} from "@/features/analytics/dashboard";
import {
  percentChange,
  summarizeTrends,
  trendWindowStart,
  type DailyRow,
} from "@/features/analytics/trends";

type AdminClient = Awaited<ReturnType<typeof requireAdmin>>["client"];

/** Reads 60 days page by page: the API caps how many rows one request returns. */
async function readDailyRows(client: AdminClient, today: string) {
  const rows: DailyRow[] = [];
  for (let page = 0; page < 40; page++) {
    const { data, error } = await client
      .from("analytics_daily")
      .select("day,event,locale,count,has_query,has_city,has_category")
      .gte("day", trendWindowStart(today))
      .lte("day", today)
      .order("day")
      .order("event")
      .order("locale")
      .order("has_query")
      .order("has_city")
      .order("has_category")
      .range(rows.length, rows.length + 999);
    if (error) return { rows, error };
    if (!data?.length) break;
    rows.push(...(data as DailyRow[]));
  }
  return { rows, error: null };
}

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
  const { rows, error } = await readDailyRows(client, today);
  const trends = summarizeTrends(rows, today);
  const stats = trends.now;
  const eventRows: EventRow[] = analyticsEvents.map((event) => ({
    id: event,
    label: t.events[event],
    ru: stats.events[event].ru,
    he: stats.events[event].he,
    total: stats.events[event].total,
    previous: trends.before.events[event].total,
    change: percentChange(
      stats.events[event].total,
      trends.before.events[event].total,
    ),
  }));
  const number = new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU");
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
      <p className="max-w-3xl text-foreground/70">{t.intro}</p>
      {error ? (
        <p role="status">{t.unavailable}</p>
      ) : (
        <>
          {!rows.length && <p>{t.empty}</p>}
          <TrendTiles locale={locale} metrics={trends.metrics} />
          <DailyChart
            locale={locale}
            days={trends.days}
            metrics={trends.metrics}
          />
          <EventsTable locale={locale} rows={eventRows} />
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
