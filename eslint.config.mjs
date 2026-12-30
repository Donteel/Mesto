import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([
    ".next/**",
    "generated/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    ".claude/**",
    // The phone app has its own dependencies and type check.
    "mobile/**",
    // Vendored Hairline kernel and figure (built by the hairline-create skill).
    "public/hairline/**",
    "docs/hairline/**",
  ]),
]);
