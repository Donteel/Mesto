import { defineConfig } from "@playwright/test";
import base from "./playwright.account.config";
export default defineConfig({
  ...base,
  testMatch: "**/service-areas.spec.ts",
  timeout: 120_000,
});
