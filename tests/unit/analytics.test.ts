import { describe, expect, it } from "vitest";
import {
  browserEventSchema,
  analyticsEvents,
  summarizeAnalytics,
} from "../../src/features/analytics/schema";

describe("anonymous analytics contract", () => {
  it("accepts only the five browser actions and boolean search criteria", () => {
    expect(
      browserEventSchema.safeParse({ event: "profile_viewed", locale: "he" })
        .success,
    ).toBe(true);
    expect(
      browserEventSchema.safeParse({
        event: "catalog_searched",
        locale: "ru",
        has_query: true,
        has_city: false,
        has_category: true,
      }).success,
    ).toBe(true);
    for (const event of [
      "registration_completed",
      "email_confirmed",
      "profile_created",
      "profile_published",
    ])
      expect(
        browserEventSchema.safeParse({ event, locale: "ru" }).success,
      ).toBe(false);
    expect(analyticsEvents).toHaveLength(9);
  });
  it.each([
    "email",
    "phone",
    "profile_id",
    "slug",
    "url",
    "query",
    "user_id",
    "referrer",
  ])("rejects personal or free-text property %s", (key) => {
    expect(
      browserEventSchema.safeParse({
        event: "profile_viewed",
        locale: "ru",
        [key]: "private",
      }).success,
    ).toBe(false);
  });
  it("does not coerce strings into search flags or accept arbitrary locale/event names", () => {
    expect(
      browserEventSchema.safeParse({
        event: "catalog_searched",
        locale: "he",
        has_query: "secret",
        has_city: false,
        has_category: false,
      }).success,
    ).toBe(false);
    expect(
      browserEventSchema.safeParse({ event: "unknown", locale: "ru" }).success,
    ).toBe(false);
    expect(
      browserEventSchema.safeParse({ event: "phone_clicked", locale: "en" })
        .success,
    ).toBe(false);
  });
  it("sums aggregate rows without requiring visitor identifiers", () => {
    const result = summarizeAnalytics([
      {
        event: "profile_viewed",
        locale: "ru",
        count: 2,
        has_query: false,
        has_city: false,
        has_category: false,
      },
      {
        event: "profile_viewed",
        locale: "ru",
        count: 3,
        has_query: false,
        has_city: false,
        has_category: false,
      },
      {
        event: "catalog_searched",
        locale: "he",
        count: 4,
        has_query: true,
        has_city: true,
        has_category: false,
      },
    ]);
    expect(result.events.profile_viewed).toEqual({ ru: 5, he: 0, total: 5 });
    expect(result.search).toEqual({
      query: 4,
      city: 4,
      category: 0,
      combined: 4,
    });
  });
});
