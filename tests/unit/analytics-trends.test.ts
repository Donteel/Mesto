import { describe, expect, it } from "vitest";
import {
  percentChange,
  summarizeTrends,
  trendWindowStart,
} from "../../src/features/analytics/trends";

const row = (day: string, event: string, count: number, locale = "ru") => ({
  day,
  event,
  locale,
  count,
  has_query: false,
  has_city: false,
  has_category: false,
});

describe("analytics trends", () => {
  it("splits 60 days into the last 30 and the 30 before them", () => {
    const today = "2026-12-15";
    expect(trendWindowStart(today)).toBe("2026-10-17");
    const result = summarizeTrends(
      [
        row("2026-12-15", "profile_viewed", 4),
        row("2026-12-15", "profile_viewed", 2, "he"),
        row("2026-11-16", "whatsapp_clicked", 3),
        row("2026-11-16", "phone_clicked", 1),
        row("2026-11-15", "profile_viewed", 5),
        row("2026-10-17", "phone_clicked", 2),
        row("2026-10-16", "profile_viewed", 99),
        row("2026-12-15", "unknown_event", 7),
      ],
      today,
    );
    expect(result.days).toHaveLength(30);
    expect(result.days[0]).toBe("2026-11-16");
    expect(result.days[29]).toBe(today);
    expect(result.metrics.views).toMatchObject({ total: 6, previous: 5 });
    expect(result.metrics.views.daily[29]).toBe(6);
    expect(result.metrics.contacts).toMatchObject({ total: 4, previous: 2 });
    expect(result.metrics.contacts.daily[0]).toBe(4);
    expect(result.now.events.profile_viewed).toEqual({
      ru: 4,
      he: 2,
      total: 6,
    });
  });

  it("gives no percentage when there is nothing to compare with", () => {
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(15, 10)).toBe(50);
    expect(percentChange(5, 10)).toBe(-50);
  });
});
