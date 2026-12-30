import type { NextConfig } from "next";
import { isolatedTestEnvironment } from "./scripts/test-environment";

if (process.env.MESTO_E2E_TEST === "1") {
  Object.assign(process.env, isolatedTestEnvironment(process.env));
}

// Fail before Next.js can inline a mistakenly configured secret into a browser bundle.
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (publishableKey && !publishableKey.trim().startsWith("sb_publishable_")) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be a publishable key",
  );
}

const nextConfig: NextConfig = {
  distDir:
    process.env.MESTO_E2E_TEST === "1"
      ? ".next/e2e"
      : process.env.MESTO_UI_TEST === "1"
        ? ".next/messenger-ui"
        : ".next",
  // Docker uses Next's self-contained server; local next start stays unchanged.
  output: process.env.MESTO_STANDALONE === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      ...["ru", "he"].flatMap((locale) =>
        [
          "dashboard",
          "messages",
          "settings",
          "admin",
          "login",
          "register",
          "forgot-password",
          "reset-password",
        ].map((path) => ({
          source: `/${locale}/${path}/:path*`,
          headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
        })),
      ),
      ...[
        "/auth/:path*",
        "/api/health",
        "/api/analytics",
        "/api/app/:path*",
        "/api/images",
        "/api/news/images",
        "/api/messages/:path*",
        "/api/products",
        "/api/banner-images",
        "/api/works",
        "/api/visitor-city/:path*",
      ].map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
  // Resolve profile metadata before streaming, including notFound(), so missing
  // and unpublished profiles return a real 404 for browsers as well as crawlers.
  htmlLimitedBots: /.*/,
  experimental: {
    globalNotFound: true,
    ...(process.env.MESTO_UI_TEST === "1"
      ? { cpus: 2, workerThreads: true }
      : {}),
  },
  outputFileTracingIncludes: {
    "/api/images/convert": [
      "./scripts/process-heic.mjs",
      "./node_modules/libheif-js/**/*",
    ],
    "/api/feed/media": [
      "./scripts/process-heic.mjs",
      "./node_modules/libheif-js/**/*",
    ],
    "/api/products": [
      "./scripts/process-heic.mjs",
      "./node_modules/libheif-js/**/*",
    ],
    "/api/works": [
      "./scripts/process-heic.mjs",
      "./node_modules/libheif-js/**/*",
    ],
  },
};

export default nextConfig;
