import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

// The app under test runs with the feed switched on (Playwright passes
// process.env on to the web server).
process.env.FEED_ENABLED = "true";

export default defineConfig({
  ...base,
  testMatch: "**/feed.spec.ts",
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  projects: [{ name: "feed-chromium", use: { ...devices["Desktop Chrome"] } }],
});
