import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/news.spec.ts", "**/news-editor.spec.ts"],
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  projects: [{ name: "news-chromium", use: { ...devices["Desktop Chrome"] } }],
});
