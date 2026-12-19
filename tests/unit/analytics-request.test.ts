import { describe, expect, it } from "vitest";
import {
  createAnalyticsLimiter,
  readAnalyticsRequest,
} from "../../src/features/analytics/request";

const origin = "https://mesto.test";
function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request(`${origin}/api/analytics`, {
    method: "POST",
    headers: { origin, "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}
const event = { event: "phone_clicked", locale: "ru" };
describe("analytics boundary", () => {
  it("accepts the exact anonymous payload", async () =>
    expect(await readAnalyticsRequest(request(event), origin)).toEqual(event));
  it("rejects another site and non-JSON requests", async () => {
    expect(
      await readAnalyticsRequest(
        request(event, { origin: "https://other.test" }),
        origin,
      ),
    ).toBeNull();
    expect(
      await readAnalyticsRequest(
        request(event, { "sec-fetch-site": "cross-site" }),
        origin,
      ),
    ).toBeNull();
    expect(
      await readAnalyticsRequest(
        request(event, { "content-type": "text/plain" }),
        origin,
      ),
    ).toBeNull();
  });
  it("rejects bots, oversized bodies, malformed JSON and unapproved fields", async () => {
    expect(
      await readAnalyticsRequest(
        request(event, { "user-agent": "Googlebot" }),
        origin,
      ),
    ).toBeNull();
    expect(
      await readAnalyticsRequest(request({ text: "x".repeat(5000) }), origin),
    ).toBeNull();
    expect(
      await readAnalyticsRequest(
        request({ ...event, email: "secret" }),
        origin,
      ),
    ).toBeNull();
    const broken = new Request(`${origin}/api/analytics`, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: "{",
    });
    expect(await readAnalyticsRequest(broken, origin)).toBeNull();
  });
  it("accepts per-page contacts, catalog impressions and search demand", async () => {
    for (const body of [
      { event: "whatsapp_clicked", locale: "he", profile: "anna-levi" },
      { event: "catalog_shown", profiles: ["anna-levi", "david-cohen"] },
      {
        event: "catalog_searched",
        locale: "ru",
        has_query: false,
        has_city: true,
        has_category: true,
        category: "beauty",
        city: "zone-north",
      },
    ])
      expect(await readAnalyticsRequest(request(body), origin)).toEqual(body);
    for (const body of [
      { event: "catalog_shown", profiles: [] },
      { event: "catalog_shown", profiles: Array(61).fill("anna-levi") },
      { event: "catalog_shown", profiles: ["Not A Slug"] },
      { event: "catalog_shown", profiles: ["anna-levi"], locale: "ru" },
      { event: "phone_clicked", locale: "ru", profile: "../x" },
      {
        event: "catalog_searched",
        locale: "ru",
        has_query: false,
        has_city: false,
        has_category: true,
        category: "<script>",
      },
    ])
      expect(await readAnalyticsRequest(request(body), origin)).toBeNull();
  });
  it("throttles repeated actions, expires keys and bounds memory", () => {
    const allow = createAnalyticsLimiter();
    for (let i = 0; i < 120; i++) expect(allow("one", 0)).toBe(true);
    expect(allow("one", 0)).toBe(false);
    expect(allow("one", 60000)).toBe(true);
    for (let i = 0; i < 9999; i++) expect(allow(String(i), 60000)).toBe(true);
    expect(allow("overflow", 60000)).toBe(false);
    expect(allow("overflow", 120000)).toBe(true);
  });
});
