# Test isolation implementation plan

**Goal:** Prevent automated checks from adding production registrations or analytics.
**Architecture:** Validate test environment before collection, build a separate local
app, and provide read-only HTTP production smoke checks. No database changes.
**Spec:** ../specs/2026-11-23-test-isolation-design.md

- [x] Add regression tests for remote/malformed URLs, local credentials and safe defaults.
- [x] Add common test environment validation; wire it into Playwright and test builds.
- [x] Add a read-only production smoke command and permanent QA/release instructions.
- [x] Run regression/unit tests, TypeScript, lint, config rejection and build checks.

Work proceeds inline in the user's current checkout. No branch changes, commits or deployment.

## Verification and review

Initial guard tests demonstrated 16 failures before implementation. All 23 targeted
checks pass, including real Playwright config rejection before collection and the
launcher with/without a pre-existing next-env.d.ts. Whole unit suite, TypeScript,
ESLint, dedicated Next production build and actual Playwright liveness check pass.
Six production GET smoke requests returned 200 without JavaScript or account writes.

Independent review identified Docker context omission and fresh-checkout type-file
handling; both fixed. Docker itself is unavailable locally, so the Docker image
was not built. No production migration, analytics rewrite or release is needed.
