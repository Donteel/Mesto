import { defineConfig } from "@playwright/test";
import base from "./playwright.account.config";
export default defineConfig({
  ...base,
  testMatch: "**/working-hours.spec.ts",
  timeout: 120000,
});
