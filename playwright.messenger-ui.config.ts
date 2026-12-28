import { defineConfig, devices } from "@playwright/test";

// An isolated HTTP fixture replaces Supabase for presentation/interaction tests.
// It binds only to loopback and does not read or modify a real database.
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "messenger-ui.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  use: {
    baseURL: "http://127.0.0.1:3105",
    trace: "retain-on-failure",
    // The cookie notice is already answered; cookies.spec.ts tests the notice.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:3105",
          localStorage: [{ name: "mesto-cookie-choice", value: "necessary:0" }],
        },
      ],
    },
  },
  projects: [{ name: "messenger-ui", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "node scripts/messenger-ui-server.mjs",
    url: "http://127.0.0.1:3105/ru/login",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3105",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54329",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        "sb_publishable_isolated_messenger_fixture",
      MESTO_UI_TEST: "1",
    },
  },
});
