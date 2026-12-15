import {
  analyticsEvents,
  summarizeAnalytics,
  type AggregateRow,
  type AnalyticsEvent,
} from "./schema";

export type DailyRow = AggregateRow & { day: string };
export const trendMetrics = {
  views: ["profile_viewed"],
  contacts: ["whatsapp_clicked", "phone_clicked"],
  registrations: ["registration_completed"],
  published: ["profile_published"],
  searches: ["catalog_searched"],
} as const satisfies Record<string, readonly AnalyticsEvent[]>;
export type TrendMetric = keyof typeof trendMetrics;

function shift(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** First day of the 60-day window that holds this period and the one before. */
export const trendWindowStart = (today: string) => shift(today, -59);

/**
 * Splits 60 days of daily totals into the last 30 days (with one value per
 * day for the chart) and the 30 days before them, for the comparison.
 */
export function summarizeTrends(rows: DailyRow[], today: string) {
  const start = shift(today, -29);
  const days = Array.from({ length: 30 }, (_, i) => shift(start, i));
  const index = new Map(days.map((day, i) => [day, i]));
  const current = rows.filter((row) => row.day >= start && row.day <= today);
  const previous = rows.filter(
    (row) => row.day >= trendWindowStart(today) && row.day < start,
  );
  const daily = Object.fromEntries(
    analyticsEvents.map((event) => [event, days.map(() => 0)]),
  ) as Record<AnalyticsEvent, number[]>;
  for (const row of current) {
    const at = index.get(row.day);
    const series = daily[row.event as AnalyticsEvent];
    if (at === undefined || !series) continue;
    if (row.locale !== "ru" && row.locale !== "he") continue;
    series[at] += row.count;
  }
  const now = summarizeAnalytics(current);
  const before = summarizeAnalytics(previous);
  const metrics = Object.fromEntries(
    Object.entries(trendMetrics).map(([metric, events]) => [
      metric,
      {
        total: events.reduce((sum, e) => sum + now.events[e].total, 0),
        previous: events.reduce((sum, e) => sum + before.events[e].total, 0),
        daily: days.map((_, i) =>
          events.reduce((sum, e) => sum + daily[e][i], 0),
        ),
      },
    ]),
  ) as Record<
    TrendMetric,
    { total: number; previous: number; daily: number[] }
  >;
  return { days, now, before, metrics };
}

/** Whole-percent change, or null when there is nothing to compare with. */
export function percentChange(total: number, previous: number) {
  if (!previous) return null;
  return Math.round(((total - previous) / previous) * 100);
}
