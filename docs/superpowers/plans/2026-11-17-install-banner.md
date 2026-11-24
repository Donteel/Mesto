# Mobile Installation Banner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Let smartphone users add Mesto to their home screen from a compact localized banner.

**Architecture:** Client banner below the shared header, using browser events and persisted dismissal. A root Next.js manifest and static brand icons provide installation metadata.

**Tech Stack:** Next.js 16.4, React 19, CSS modules, Vitest, Playwright; no dependencies added.

**Spec:** docs/superpowers/specs/2026-11-17-install-banner-design.md

## Global Constraints

- Hide for 30 days after dismissal; support Russian, Hebrew/RTL and existing themes.
- No offline caching, push notifications or deployment.
- Follow installed Next.js manifest and icon documentation.

## Review Focus

- Storage unavailable or corrupt: closing still works.
- Already standalone: no banner; install event hides it immediately.
- Missing or failed native prompt: show actionable manual steps.
- Mobile RTL and narrow screens: no overflow, touch controls at least 44px.
- Desktop and locale navigation: no unwanted banner or loss of dismissal.

### Task 1: Installation metadata and mobile banner

**Files:** src/app/manifest.ts; public/icons/_; scripts/generate-app-icons.mjs; src/components/install/_; src/app/[locale]/layout.tsx; tests/unit/install-banner.test.ts; tests/e2e/install-banner.spec.ts.

**Interfaces:** InstallBanner({ locale: Locale }); installation policy takes browser platform, width, standalone and dismissal expiry. Manifest available at /manifest.webmanifest.

- [x] Add failing tests for dismissal expiry, invalid storage and platform visibility; run Vitest to verify missing behavior.
- [x] Implement policy, event-driven banner and inline instructions, locale copy, CSS, manifest and brand icons; insert below header.
- [x] Verify unit suite, lint and typecheck.
- [x] Add and run Playwright coverage for iPhone instructions, native Android accepted/dismissed/error events, storage failure, standalone, expiry, Hebrew, desktop and icon metadata.
- [x] Inspect screenshots in light/dark, Hebrew and narrow mobile layouts. Review whole diff and record evidence.

## Execution ledger

Ruling: execute inline in the current clean codex/news checkout; the user delegated routine decisions and approved proceeding, so no further workflow confirmations or worktree setup.

Browser plugin/skill is unavailable in this session; use the repository Playwright tools for browser verification.

Task 1: complete in the working tree; no commit, push or deployment performed.

Verification, 2026-11-17:

- RED: both policy tests failed on absent behavior; iPhone Playwright scenario failed because the banner did not exist.
- GREEN: `node node_modules/vitest/vitest.mjs run` — 26 files, 120 tests passed.
- `node node_modules/eslint/bin/eslint.js . --max-warnings=0` — passed.
- `next typegen` and `tsc --noEmit` — passed.
- Eight installation Playwright scenarios passed in installed Microsoft Edge. The bundled Playwright Chromium and Chrome were unavailable, so a temporary config outside the repository selected Edge. Manual screenshots inspected: Russian light/390px, Hebrew dark/320px, expanded instructions; no horizontal overflow.
- Shared regression check: all four shell tests passed. Both existing interface tests failed because the catalog returned “Каталог временно недоступен”, so `#catalog-city` / `.catalog-empty` were absent. The failure snapshots show the catalog error state; catalog code was not changed.
- Production build passed with `$env:CIRCLE_NODE_TOTAL='3'; node node_modules/next/dist/bin/next build`. The default 15-worker build crashed in native Windows code; two workers completed. Next.js emitted a security upgrade warning about the installed version. Dependency upgrade is outside this feature.
- Fresh independent code review: no concrete correctness, accessibility or installability findings. Real-device native installation remains unverified; browser tests simulate installation events.
- `git diff --check` — passed.

Ruling: leave changes reviewable in the current checkout, following the user's preference for autonomous routine decisions; do not publish or change unrelated dependencies/catalog behavior.

## Production release

The user subsequently confirmed that the banner works and explicitly authorized production deployment on 2026-11-17. Deploy the committed feature as a new isolated container on port 3117, verify it before switching Caddy, and retain ec970db on port 3116 for rollback. No database migration is required. Record the final release and verification in docs/administration.md after successful public verification.

Completed: release 8482f1f deployed to https://mesto-dev.com, healthy/unless-stopped on port 3117. Linux build and all 14 candidate scenarios passed (one browser crash retried successfully); all 12 public install/shell scenarios passed. Existing ec970db container stopped and retained with proxy backup Caddyfile.before-8482f1f. Private deployment state updated; final rollout and rollback recorded in docs/administration.md. No database changes.
