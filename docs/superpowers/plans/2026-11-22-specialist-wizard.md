# Specialist wizard implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace new specialist setup with the approved six-step wizard on the current test preview.
**Architecture:** Persist onboarding position alongside the existing optimistic draft. Reuse image uploads, working hours, tab recovery and explicit publication. Add a separate completeness card to the dashboard.
**Tech Stack:** Next.js 16.4.5, React 19, Supabase/Postgres, Vitest, Playwright.
**Spec:** docs/superpowers/specs/2026-11-22-specialist-wizard-design.md

## Global constraints

- Exactly six screens in approved order; only name mandatory.
- RU/HE and RTL; current profiles retain the full editor.
- Preserve current preview news/menu changes and existing accounts/data.
- Registration completion does not publish a profile.

## Review focus

- Legacy profiles must not be forced into the wizard (database default test).
- Failed saves/uploads must retain the current step and input (browser scenario).
- Refresh between first save and final completion must resume setup (browser scenario).
- Optional fields must not block skip; malformed contacts cannot silently save (browser scenario).
- Stale revisions must not overwrite another tab (existing conflict checks plus browser scenario).

### Task 1: persistence and completion

Files: profiles/onboarding.ts, profiles/actions.ts, profiles/schema.ts, profiles/data.ts, types/database.ts; new migration and unit/database tests.

- [x] Add failing unit cases for wizard eligibility, step validation and completeness independent of publication.
- [x] Run targeted Vitest and confirm failure, implement helpers, rerun.
- [x] Add migration test for legacy/default and explicit new wizard positions; implement onboarding_step default 6, check 0..6.
- [x] Save validated step atomically with profile values; require a valid name for wizard writes; expose step to authenticated page.

### Task 2: wizard and dashboard

Files: new profiles/setup-wizard.tsx, setup-messages.ts, completion-card.tsx; account profile page and profiles/home.tsx.

- [x] Capture failing browser scenario against existing editor (new specialist must see name only).
- [x] Implement controlled six-screen wizard with existing draft action/recovery, uploads and HoursEditor; server-persist forward/back transitions, validate before progressing, skip restores saved optional fields.
- [x] Route new/incomplete profiles into wizard; dashboard offers continue and completion card. Existing profiles retain editor.
- [x] Verify step order, skipped steps, saved data, reload, images, graph, phone validation and RU/HE mobile rendering.

### Task 3: verify and update preview

- [x] Run unit suite, database checks, TypeScript, scoped lint/format, production build and fresh read-only review.
- [x] Apply additive migration to isolated preview only and rebuild/restart existing preview, preserving tunnel and test accounts.
- [x] Verify current HTTPS preview, existing news/menu, wizard and dashboard; document results and limitations.

Execution decision: work in the existing checkout to preserve the exact user-requested preview composition; no new worktree or unrelated commits. Browser plugin not available; use repository Playwright for rendered validation.

## Results

- 233 unit tests in 48 files passed; TypeScript, scoped ESLint, Prettier and whitespace checks passed. Production build on the preview completed successfully, including `/api/profile-images/[id]`.
- Full PGlite database suite passed, including new defaults/progress/revision/ownership/visibility checks and existing news, chat, products, portfolio, working-hours and security suites.
- Browser RED/GREEN: old editor failed the new first-screen assertion; implemented wizard passed. Invalid phone blocked Back before the fix; after the fix Back/Next retains unfinished input. Old loopback media URL failed the same-origin assertion; private owner proxy passed.
- Isolated browser scenarios passed: empty-name validation, reload recovery before first save, saved position after reload, all optional skips, palette preview and saved Back/Next, malformed image rejection, actual avatar/cover uploads, schedule, normalized phone, completion percentages, legacy editor, RU/HE at 320px and no page errors. Owner image request returned 200 with private/no-store; guest and unrelated UUID returned 404.
- New local-Supabase E2E spec/config added for future integration runs. The live Supabase Auth/Storage suite was not run; browser verification used real application actions, SQL/RLS and image processing against the isolated provider fixture.
- Fresh read-only review found the invalid-input Back issue, now fixed and verified. Media-proxy delta review found no Critical or Important issues. Image completeness now derives from current asset presence, avoiding temporary signed-URL failures.
- Existing HTTPS preview rebuilt with the additive migration and preserved news/menu/account data, credentials and tunnel. Final read-only HTTPS checks passed: health, specialist login redirect, first setup screen only, desktop, mobile Hebrew RTL, menu and existing bilingual news editor, no page errors. Preview account profile/news were not modified by final verification.
- Temporary QA app stopped. Working preview remains running. No production deployment, Git commit, push or merge performed.

Implementation decision: private avatar/cover previews use an authenticated same-origin image route rather than expiring signed URLs. This is required for the test stand's loopback-backed storage to work from other devices; owner and Storage RLS checks remain enforced.
