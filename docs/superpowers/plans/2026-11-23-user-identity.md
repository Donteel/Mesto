# User identity implementation plan

> Execute task by task using executing-plans and test-driven-development.

**Goal:** Allow every registered user to save a name and avatar without a professional profile.
**Architecture:** Private account_identities and account_avatar_assets, with owner-only mutations and participant-only chat presentation. Reuse image processing and crop UI. Personal data has its own cabinet page and appears directly in an ordinary user's dashboard.
**Tech Stack:** Next.js 16.4, React 19, Supabase/Postgres, sharp, Vitest, Playwright.
**Spec:** ../specs/2026-11-23-user-identity-design.md

## Global constraints

Keep professional drafts and published snapshots independent. Russian and Hebrew, mobile and RTL. No mandatory registration step, reviews or likes. Preserve unrelated working changes. Execute inline in the existing feature branch; no push or publication.

## Review focus

Cross-account asset attachment, stale tabs, photo-only first save, clearing personal data, and existing specialist identity in chats must behave safely.

### Task 1: Persistence and security

Files: new migration `supabase/migrations/20261123000100_account_identity.sql`, `tests/database/account-identity.sql`, `scripts/test-database.mjs`, `src/types/database.ts`.
Interfaces: `save_account_identity(expected_revision, new_display_name?, target_avatar?, change_avatar?) -> bigint`; `chat_peer_identities(target_threads) -> {thread_id,label,avatar_url}[]`.

- [x] Add database assertions for independent creation, name limits, revision conflict, ownership, avatar attachment, participant-only reads and profile independence; run to observe missing feature.
- [x] Implement tables, private bucket policies, atomic RPC and chat identity RPC; run database suite to green.
- [x] Add matching database types.

### Task 2: Cabinet form and upload

Files: `src/features/account/*`, `/api/account/identity`, `/api/account/avatar`, `/api/account/avatar/[id]`, `/[locale]/(account)/dashboard/personal/page.tsx`, dashboard and account navigation.
Interfaces: AccountIdentity `{displayName,avatarUrl,revision}`; route replies return the updated identity, with 409 for conflicts.

- [x] Add unit validation tests and browser tests for a profile-free user, reload, crop/upload, replacement/removal, invalid upload and RTL; observe failures.
- [x] Implement authenticated reads, strict name and multipart validation, bounded image processing, ownership-controlled storage, unused-asset cleanup, and localized accessible form.
- [x] Add personal-data navigation for everyone; show the form directly on a dashboard with no professional profile and retain the specialist entry.

### Task 3: Chat integration and verification

Files: messages server/list API/schema/avatar components/new-message page; account docs and tests.

- [x] Assert saved identity appears for chat peers, unauthorized peers cannot read avatars, and specialist presentation stays intact.
- [x] Consume chat_peer_identities for list and room; prefill sender name from personal data.
- [x] Run unit and database suites, typecheck, lint, production build and targeted browser scenarios. Inspect rendered desktop and mobile Hebrew forms.
- [x] Record actual verification and any environment limitation in the final response.

## Execution record

- Full PGlite database suite passes. Watched the missing RPC fail before implementation; confirmed the review finding with a failing regression before fixing customer/business avatar separation.
- 253 unit tests in 52 files pass using thread workers. Both Playwright identity scenarios pass against the actual Next.js pages and handlers with the isolated HTTP fixture. Desktop and mobile Hebrew screenshots inspected.
- TypeScript and ESLint pass. Production build passes with two worker threads in isolated output `generated/identity-production`; original configuration files restored. Default output encountered Windows/OneDrive file locks and default forked workers crashed in this runtime.
- Independent review completed; its one P2 finding was corrected and verified by the database suite.
- Local Supabase cannot start because Docker is unavailable. No production migration or deployment performed. Apply `20261123000100_account_identity.sql` to the target database when deploying.
- Existing unrelated changes preserved; changes remain uncommitted.
