import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  testDir: "./tests/e2e",
  testIgnore: [
    "**/account-identity.spec.ts",
    "**/messenger-ui.spec.ts",
    "**/auth.spec.ts",
    "**/profiles.spec.ts",
    "**/profile-setup.spec.ts",
    "**/avatar-crop.spec.ts",
    "**/publication.spec.ts",
    "**/catalog.spec.ts",
    "**/admin.spec.ts",
    "**/admin-categories.spec.ts",
    "**/news.spec.ts",
    "**/news-editor.spec.ts",
    "**/works.spec.ts",
    "**/products.spec.ts",
    "**/messages.spec.ts",
    "**/account.spec.ts",
    "**/service-areas.spec.ts",
    "**/working-hours.spec.ts",
    "**/theme.spec.ts",
    "**/visitor-city.spec.ts",
  ],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: "http://127.0.0.1:3000", trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
  webServer: {
    command: "pnpm start --hostname 127.0.0.1",
    url: "http://127.0.0.1:3000/ru",
    reuseExistingServer: !process.env.CI,
  },
});
