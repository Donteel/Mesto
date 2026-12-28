import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

// Ratings and reviews. The switch lives in the database: the spec turns it on
// in the admin panel and back off when it ends.

export default defineConfig({
  ...base,
  testMatch: "**/reviews.spec.ts",
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  projects: [
    { name: "reviews-chromium", use: { ...devices["Desktop Chrome"] } },
  ],
});
