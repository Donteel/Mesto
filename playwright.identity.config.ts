import { defineConfig } from "@playwright/test";
import base from "./playwright.messenger-ui.config";
const server = base.webServer;
if (!server || Array.isArray(server))
  throw new Error("Expected one fixture web server");

export default defineConfig({
  ...base,
  testMatch: "account-identity.spec.ts",
  webServer: {
    ...server,
    env: {
      ...server.env,
      SUPABASE_SECRET_KEY: "sb_secret_isolated_identity_fixture",
    },
  },
});
