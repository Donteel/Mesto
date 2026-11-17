import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser } }),
}));
vi.mock("@/features/catalog/view", () => ({
  Catalog: () => createElement("div", { id: "catalog-fixture" }),
}));
import Home from "../../src/app/[locale]/page";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
});

it.each(["ru", "he"])(
  "sends signed-in visitors to their account without signup prompts (%s)",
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
    expect(html).toContain(`href="/${locale}/dashboard"`);
    expect(html).not.toContain(`href="/${locale}/register`);
    expect(html).not.toContain(`href="/${locale}/login"`);
    expect(html).not.toContain("intro-steps");
    expect(html).toContain('href="#catalog"');
  },
);

it.each([null, { id: "anonymous-user", is_anonymous: true }])(
  "keeps signup available for guests (%j)",
  async (user) => {
    getUser.mockResolvedValue({ data: { user } });
    const html = renderToStaticMarkup(
      await Home({
        params: Promise.resolve({ locale: "ru" }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(html).toContain('href="/ru/register?intent=specialist"');
    expect(html).toContain('href="/ru/login"');
    expect(html).toContain("intro-steps");
  },
);
