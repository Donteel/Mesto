import { afterEach, expect, it, vi } from "vitest";
import robots from "../../src/app/robots";
import nextConfig from "../../next.config";

const backend = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase/public", () => ({ publicClient: () => backend }));
vi.mock("@/features/local-pages/data", () => ({
  localPagePaths: async () => ["/c/tattoo", "/c/tattoo/nahariyya"],
}));
import sitemap from "../../src/app/sitemap";

afterEach(() => {
  vi.unstubAllEnvs();
  backend.from.mockReset();
});

it("allows crawlers to read HTML noindex and published media", () => {
  const rule = robots().rules;
  expect(rule).toMatchObject({ disallow: ["/auth/", "/api/"] });
  expect(rule).toMatchObject({
    allow: expect.arrayContaining([
      "/api/public-images/",
      "/api/product-images/",
      "/api/work-media/",
      "/api/og/",
    ]),
  });
});

it("covers private route families with noindex headers without blocking public profiles", async () => {
  const rules = await nextConfig.headers!();
  const privateRules = rules.filter((rule) =>
    rule.headers.some((header) => header.key === "X-Robots-Tag"),
  );
  for (const locale of ["ru", "he"])
    for (const path of [
      "dashboard",
      "messages",
      "settings",
      "admin",
      "login",
      "register",
      "forgot-password",
      "reset-password",
    ])
      expect(privateRules).toContainEqual({
        source: `/${locale}/${path}/:path*`,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      });
  expect(
    privateRules.some(
      (rule) =>
        rule.source.includes("/p/") || rule.source.includes("public-images"),
    ),
  ).toBe(false);
});

it("builds reciprocal sitemap entries only from published views", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://mesto-dev.com");
  backend.from.mockImplementation((table: string) => ({
    select: () => ({
      order: () => ({
        range: async () => ({
          error: null,
          data:
            table === "published_profiles"
              ? [{ slug: "anna", published_at: "2026-11-17T00:00:00Z" }]
              : table === "qa_questions"
                ? [
                    {
                      slug: "skolko-stoit",
                      locale: "ru",
                      topic: "price",
                      updated_at: "2026-12-06T00:00:00Z",
                      answer_count: 1,
                    },
                    {
                      slug: "kama-ole",
                      locale: "he",
                      topic: "price",
                      updated_at: "2026-12-06T00:00:00Z",
                      answer_count: 2,
                    },
                    {
                      slug: "bez-otveta",
                      locale: "ru",
                      topic: null,
                      updated_at: "2026-12-06T00:00:00Z",
                      answer_count: 0,
                    },
                  ]
                : [{ id: "news-id", updated_at: "2026-11-17T00:00:00Z" }],
        }),
      }),
    }),
  }));
  const entries = await sitemap();
  expect(backend.from.mock.calls.map((call) => call[0])).toEqual([
    "published_profiles",
    "published_news",
    "qa_questions",
  ]);
  // 10 pages + all services, 14 section pages, 2 landing pages, Q&A list
  // and rules, privacy/terms, about in both languages + 2 answered questions.
  expect(entries).toHaveLength(56);
  for (const path of [
    "/ru/masters",
    "/he/about",
    "/he/masters",
    "/ru/news",
    "/he",
    "/ru/c/tattoo",
    "/he/c/tattoo/nahariyya",
    "/ru/privacy",
    "/he/terms",
    "/ru/questions/rules",
    "/he/questions/kama-ole",
  ])
    expect(entries.map((entry) => entry.url)).toContain(
      `https://mesto-dev.com${path}`,
    );
  expect(entries.map((entry) => entry.url)).not.toContain(
    "https://mesto-dev.com/ru/questions/bez-otveta",
  );
  expect(entries.map((entry) => entry.url)).toContain(
    "https://mesto-dev.com/ru/services/repair",
  );
  for (const entry of entries) {
    expect(entry.alternates?.languages).toHaveProperty("ru");
    expect(entry.alternates?.languages).toHaveProperty("he");
    expect(entry.alternates?.languages).toHaveProperty("x-default");
  }
});

it("does not publish a silently incomplete sitemap on a provider error", async () => {
  backend.from.mockReturnValue({
    select: () => ({
      order: () => ({
        range: async () => ({ error: { message: "unavailable" }, data: null }),
      }),
    }),
  });
  await expect(sitemap()).rejects.toThrow("Unable to generate sitemap");
});
