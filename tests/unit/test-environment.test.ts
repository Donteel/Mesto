import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { isolatedTestEnvironment } from "../../scripts/test-environment";

describe("isolated test environment", () => {
  it("uses local nonfunctional defaults when no database is configured", () => {
    const env = isolatedTestEnvironment({});
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:54321");
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("http://127.0.0.1:3000");
    expect(env.SUPABASE_SECRET_KEY).toBe("");
    expect(env.MESTO_E2E_TEST).toBe("1");
  });

  it.each([
    "https://production.supabase.co",
    "http://127.0.0.1.evil.test:54321",
    "http://127.0.0.1:54321@evil.test",
    "http://127.0.0.1:54322",
    "http://user:secret@127.0.0.1:54321",
    "http://127.0.0.1:54321/rest/v1",
    "http://127.0.0.1:54321?remote=1",
    "file:///private",
    "not-a-url",
    "",
  ])(
    "rejects unsafe database target %s without exposing credentials",
    (url) => {
      expect(() =>
        isolatedTestEnvironment({ NEXT_PUBLIC_SUPABASE_URL: url }),
      ).toThrow(/^E2E requires disposable local Supabase at port 54321$/);
    },
  );

  it.each(["http://127.0.0.1:54321", "http://localhost:54321/"])(
    "preserves credentials only with an explicit local database: %s",
    (url) => {
      const env = isolatedTestEnvironment({
        NEXT_PUBLIC_SUPABASE_URL: url,
        SUPABASE_SECRET_KEY: "local-test-secret",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local_test",
      });
      expect(env.SUPABASE_SECRET_KEY).toBe("local-test-secret");
      expect(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toBe(
        "sb_publishable_local_test",
      );
    },
  );

  it("does not reuse credentials without an explicit database target", () => {
    const env = isolatedTestEnvironment({
      SUPABASE_SECRET_KEY: "production-secret",
    });
    expect(env.SUPABASE_SECRET_KEY).toBe("");
  });

  it.each(["https://mesto-dev.com", "http://127.0.0.1:3127", "invalid"])(
    "rejects a non-test app target: %s",
    (url) => {
      expect(() =>
        isolatedTestEnvironment({ NEXT_PUBLIC_SITE_URL: url }),
      ).toThrow(/^E2E requires a local application at port 3000$/);
    },
  );

  it("removes outgoing email credentials even when inherited", () => {
    const env = isolatedTestEnvironment({
      RESEND_API_KEY: "production-secret",
      CHAT_EMAIL_FROM: "production-sender",
      CHAT_EMAIL_CRON_SECRET: "production-worker",
    });
    expect(env.RESEND_API_KEY).toBe("");
    expect(env.CHAT_EMAIL_FROM).toBe("");
    expect(env.CHAT_EMAIL_CRON_SECRET).toBe("");
  });

  it("refuses remote configuration before Playwright can collect or execute tests", () => {
    const result = spawnSync(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        "--config",
        "playwright.auth.config.ts",
        "--list",
      ],
      {
        encoding: "utf8",
        timeout: 15_000,
        env: {
          ...process.env,
          NEXT_PUBLIC_SUPABASE_URL: "https://production.supabase.co",
        },
      },
    );
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stdout).not.toContain("Total:");
    expect(result.stderr).toContain(
      "E2E requires disposable local Supabase at port 54321",
    );
  });
});
