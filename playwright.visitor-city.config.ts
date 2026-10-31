import { defineConfig } from "@playwright/test";
import base from "./playwright.account.config";
export default defineConfig({ ...base, testMatch: "**/visitor-city.spec.ts" });
