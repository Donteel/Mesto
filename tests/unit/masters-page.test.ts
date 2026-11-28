import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser } }),
}));
import MastersPage, {
  generateMetadata,
} from "../../src/app/[locale]/masters/page";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://mesto.test");
});

it.each(["ru", "he"] as const)(
  "invites guests to register as specialists (%s)",
  async (locale) => {
    getUser.mockResolvedValue({ data: { user: null } });
    const html = renderToStaticMarkup(
      await MastersPage({ params: Promise.resolve({ locale }) }),
    );
    expect(html).toContain(`href="/${locale}/register?intent=specialist"`);
    expect(html).toContain(`href="/${locale}/login"`);
    // The share image is only for link previews, not shown on the page.
    expect(html).not.toContain(`/og/join-${locale}.jpg`);
    expect(html.match(/<h1/g)).toHaveLength(1);
  },
);

it("sends signed-in visitors to their dashboard", async () => {
  getUser.mockResolvedValue({
    data: { user: { id: "u", is_anonymous: false } },
  });
  const html = renderToStaticMarkup(
    await MastersPage({ params: Promise.resolve({ locale: "ru" }) }),
  );
  expect(html).toContain('href="/ru/dashboard"');
  expect(html).not.toContain("/register");
  expect(html).not.toContain('href="/ru/login"');
});

it("shares the specialist invite preview", async () => {
  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "he" }),
  });
  expect(metadata.alternates?.canonical).toMatch(/\/he\/masters$/);
  expect(JSON.stringify(metadata.openGraph)).toContain("/og/join-he.jpg");
  expect(JSON.stringify(metadata.twitter)).toContain("/og/join-he.jpg");
});
