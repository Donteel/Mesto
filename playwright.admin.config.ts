import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/admin.spec.ts", "**/admin-categories.spec.ts"],
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  projects: [{ name: "admin-chromium", use: { ...devices["Desktop Chrome"] } }],
});
