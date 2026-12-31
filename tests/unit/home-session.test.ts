import { beforeEach, expect, it, vi } from "vitest";
import { createElement, Suspense } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("@/features/locations/public-data", () => ({
  readVisitorCity: async () => ({ hasPreference: false }),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser } }),
}));
vi.mock("@/features/catalog/view", () => ({
  Catalog: () => createElement("div", { id: "catalog-fixture" }),
}));
vi.mock("@/features/landing/categories", () => ({
  readPopularCategories: async () => [],
}));
vi.mock("@/features/catalog/row", () => ({ SpecialistRow: () => null }));
vi.mock("@/features/landing/showcase", () => ({ ProfileShowcase: () => null }));
vi.mock("@/features/local-pages/data", () => ({
  popularLocalLinks: async () => [],
}));
vi.mock("@/features/seo/catalog-date", () => ({
  latestCatalogUpdate: async () => null,
}));
vi.mock("@/features/services/data", () => ({
  readServiceDirectory: async () => [],
}));
import { Streamed } from "../../src/features/seo/streamed";
import Home from "../../src/app/[locale]/page";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
});

it.each(["ru", "he"])(
  "shows the catalog without the intro panel for signed-in visitors (%s)",
  async (locale) => {
    getUser.mockResolvedValue({
      data: { user: { id: "existing-user", is_anonymous: false } },
    });
    const html = renderToStaticMarkup(
      await Home({
        params: Promise.resolve({ locale }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(html).not.toContain("home-intro");
    expect(html).not.toContain(`href="/${locale}/dashboard"`);
    expect(html).not.toContain(`href="/${locale}/register`);
    expect(html).not.toContain(`href="/${locale}/login"`);
    expect(html).not.toContain("intro-search");
    expect(html).not.toContain(`href="/${locale}/masters"`);
    expect(html).not.toContain("service-benefits");
    expect(html).toContain('id="catalog"');
  },
);

it.each([
  ["ru", null],
  ["he", null],
  ["ru", { id: "anonymous-user", is_anonymous: true }],
  ["he", { id: "anonymous-user", is_anonymous: true }],
])(
  "shows the client search introduction before the catalog for guests (%s, %j)",
  async (locale, user) => {
    getUser.mockResolvedValue({ data: { user } });
    const html = renderToStaticMarkup(
      await Home({
        params: Promise.resolve({ locale }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(html).toContain(`action="/${locale}#catalog"`);
    expect(html).toContain('name="q"');
    expect(html).toContain("service-benefits");
    expect(html).not.toContain("how-steps");
    expect(html).toContain(`href="/${locale}/masters"`);
    expect(html).not.toContain("/register");
    expect(html).toContain("home-intro");
    expect(html).toContain('<h2 id="catalog-title">');
    expect(html.indexOf('class="hero-panel home-intro"')).toBeLessThan(
      html.indexOf('id="catalog"'),
    );
    expect(html).toContain('id="catalog-fixture"');
    expect(html.indexOf('id="catalog"')).toBeLessThan(
      html.indexOf(`href="/${locale}/masters"`),
    );
  },
);

it("streams slow sections to visitors and sends them in place to robots", () => {
  const child = createElement("p", null, "x");
  expect(Streamed({ whole: true, children: child })).toBe(child);
  expect(Streamed({ whole: false, children: child })).toMatchObject({
    type: Suspense,
  });
});
