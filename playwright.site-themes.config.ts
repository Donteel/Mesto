import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testMatch: "**/site-themes.spec.ts",
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  projects: [
    { name: "site-themes-chromium", use: { ...devices["Desktop Chrome"] } },
  ],
});
