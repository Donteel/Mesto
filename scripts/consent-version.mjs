import { readFileSync } from "node:fs";

/** CONSENT_VERSION from the app, so script fixtures skip the consent page. */
export const CONSENT_VERSION = readFileSync(
  new URL("../src/features/consent/version.ts", import.meta.url),
  "utf8",
).match(/CONSENT_VERSION = "(\d{4}-\d{2}-\d{2})"/)[1];
