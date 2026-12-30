import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

afterEach(() => vi.unstubAllEnvs());

function site(values: Record<string, string>) {
  const env = {
    NEXT_PUBLIC_SITE_URL: "https://mesto.co.il",
    NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key_value",
    SUPABASE_SECRET_KEY: "sb_secret_test",
    FEED_ENABLED: "",
    AUTH_GOOGLE_ENABLED: "",
    AUTH_GOOGLE_CLIENT_ID: "",
    ...values,
  };
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
}

it("tells the phone app only public settings", async () => {
  site({ FEED_ENABLED: "true", AUTH_GOOGLE_ENABLED: "true" });
  const { GET } = await import("@/app/api/app/config/route");
  const text = await GET().text();
  expect(text).not.toContain("sb_secret");
  expect(JSON.parse(text)).toEqual({
    supabaseUrl: "https://project.supabase.co",
    supabaseKey: "sb_publishable_test_key_value",
    feed: true,
    googleClientId: expect.stringMatching(/\.apps\.googleusercontent\.com$/),
    consentVersion: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
  });
});

it("keeps switched off parts off in the app", async () => {
  site({});
  const { GET } = await import("@/app/api/app/config/route");
  expect(await GET().json()).toMatchObject({
    feed: false,
    googleClientId: null,
  });
});
