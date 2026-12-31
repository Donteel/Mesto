import { afterEach, expect, it, vi } from "vitest";
import robots from "../../src/app/robots";
import nextConfig from "../../next.config";
import { isCrawler } from "../../src/features/seo/crawlers";

const backend = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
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
  const rules = robots().rules as { userAgent: string | string[] }[];
  for (const rule of rules)
    expect(rule).toMatchObject({
      allow: expect.arrayContaining([
        "/",
        "/api/public-images/",
        "/api/product-images/",
        "/api/work-media/",
        "/api/post-media/",
        "/api/news/images/",
        "/api/og/",
      ]),
      disallow: ["/auth/", "/api/"],
    });
  expect(rules[0].userAgent).toBe("*");
});

it("names search and training robots in separate groups", () => {
  const rules = robots().rules as { userAgent: string | string[] }[];
  const groups = rules.map((rule) => [rule.userAgent].flat());
  for (const name of [
    "Googlebot",
    "Bingbot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "PerplexityBot",
    "Claude-SearchBot",
  ])
    expect(groups[1]).toContain(name);
  for (const name of ["GPTBot", "ClaudeBot", "Google-Extended"]) {
    expect(groups[2]).toContain(name);
    expect(groups[1]).not.toContain(name);
  }
});

it("recognizes robots only by their own names", () => {
  expect(
    isCrawler("Mozilla/5.0 (compatible; bingbot/2.0; +http://bing.com)"),
  ).toBe(true);
  expect(isCrawler("Mozilla/5.0; compatible; ChatGPT-User/1.0")).toBe(true);
  expect(
    isCrawler("Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Safari"),
  ).toBe(false);
  expect(isCrawler(null)).toBe(false);
});

it("lets published news pictures into image search", async () => {
  const rules = await nextConfig.headers!();
  const sources = rules
    .filter((rule) => rule.headers.some((h) => h.key === "X-Robots-Tag"))
    .map((rule) => rule.source);
  expect(sources).toContain("/api/news/images");
  expect(sources).not.toContain("/api/news/:path*");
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
                      section: "home",
                      updated_at: "2026-12-06T00:00:00Z",
                      answer_count: 1,
                    },
                    {
                      slug: "kama-ole",
                      locale: "he",
                      topic: "price",
                      section: "home",
                      updated_at: "2026-12-06T00:00:00Z",
                      answer_count: 2,
                    },
                    {
                      slug: "bez-otveta",
                      locale: "ru",
                      topic: null,
                      section: "pets",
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
  // and rules, privacy/terms, about in both languages + 2 answered questions
  // + their section of the questions list in both languages.
  expect(entries).toHaveLength(58);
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
  // Only sections with answers in both languages.
  expect(
    entries.map((entry) => entry.url).filter((url) => url.includes("section=")),
  ).toEqual([
    "https://mesto-dev.com/ru/questions?section=home",
    "https://mesto-dev.com/he/questions?section=home",
  ]);
  for (const entry of entries) {
    expect(entry.alternates?.languages).toHaveProperty("ru");
    expect(entry.alternates?.languages).toHaveProperty("he");
    expect(entry.alternates?.languages).toHaveProperty("x-default");
  }
});

it("lists only posts that may appear in search, in their own language", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://mesto-dev.com");
  vi.stubEnv("FEED_ENABLED", "true");
  backend.from.mockImplementation(() => ({
    select: () => ({
      order: () => ({ range: async () => ({ error: null, data: [] }) }),
    }),
  }));
  const row = {
    id: "6f1c1f0e-0000-4000-8000-000000000001",
    short_id: "abcd1234",
    kind: "work",
    lang: "he",
    body: "א".repeat(150),
    offer_until: null,
    published_at: "2026-12-20T10:00:00Z",
    edited_at: null,
    profile_slug: "anna",
    tier: 0,
    media: [],
  };
  backend.rpc.mockResolvedValue({
    error: null,
    data: [
      row,
      { ...row, short_id: "short000", body: "коротко" },
      { ...row, short_id: "ended000", offer_until: "2020-01-01" },
    ],
  });
  const posts = (await sitemap()).filter((entry) =>
    entry.url.includes("/posts/"),
  );
  expect(posts.map((entry) => entry.url)).toEqual([
    "https://mesto-dev.com/he/p/anna/posts/abcd1234",
  ]);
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
