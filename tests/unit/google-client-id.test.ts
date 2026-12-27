import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { googleClientId } = await import("@/features/auth/providers");

const PRODUCTION =
  "509539056682-ectlaa1orid5cur8q8dj2nd2bjn1apgi.apps.googleusercontent.com";

describe("googleClientId", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(["https://mesto.co.il", "https://mesto-dev.com/"])(
    "uses the production client on %s without configuration",
    (site) => {
      vi.stubEnv("AUTH_GOOGLE_CLIENT_ID", "");
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", site);
      expect(googleClientId()).toBe(PRODUCTION);
    },
  );

  it("keeps the redirect flow on other hosts", () => {
    vi.stubEnv("AUTH_GOOGLE_CLIENT_ID", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    expect(googleClientId()).toBeUndefined();
  });

  it("prefers the configured client and accepts off", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://mesto-dev.com");
    vi.stubEnv("AUTH_GOOGLE_CLIENT_ID", "abc-1.apps.googleusercontent.com");
    expect(googleClientId()).toBe("abc-1.apps.googleusercontent.com");
    vi.stubEnv("AUTH_GOOGLE_CLIENT_ID", "off");
    expect(googleClientId()).toBeUndefined();
    vi.stubEnv("AUTH_GOOGLE_CLIENT_ID", "not a client id");
    expect(googleClientId()).toBeUndefined();
  });
});
