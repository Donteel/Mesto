import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testMatch: "**/profiles.spec.ts",
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  projects: [
    { name: "profiles-chromium", use: { ...devices["Desktop Chrome"] } },
  ],
});
