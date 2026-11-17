# Stage 2: registration and profile onboarding

**Goal:** Preserve entered data and shorten the existing path to a published specialist profile, in Russian and Hebrew/RTL.

**Architecture:** Keep Supabase Auth, server drafts, optimistic revisions and explicit publication. Add per-account recovery in sessionStorage for unsaved editor text; passwords remain in memory only. No database migration or production writes.

## Audit

- Specialist signup already carries the editor destination through email confirmation and cross-browser password login. Keep it.
- Draft saving already permits incomplete details, but requires a manually chosen slug. Generate an editable address when it is omitted.
- Main fields survive validation errors through controlled state, but are lost on reload. Auth inputs are uncontrolled and can reset after an action.
- Publishing requires name (two characters), description, category and service area. Optional images, contacts, hours and products must not count as requirements.

## Tasks

- [x] Test and implement a bounded, versioned, per-account tab recovery store. Preserve malformed/incomplete user input, handle corrupt/blocked storage and require an explicit recovery choice when the saved baseline changed.
- [x] Integrate recovery into the existing profile editor, work captions and product text. Preserve manual server saving and explicit publication; keep file objects out of storage.
- [x] Generate a slug only when omitted, return it on successful draft save, and retain existing slug validation/locking.
- [x] Show compact readiness based on actual publication requirements; improve field and connection errors in RU/HE.
- [x] Keep auth inputs controlled through errors, recover email across reload and preserve existing callback destinations. Never persist passwords.
- [x] Run unit tests, typecheck, lint/format/build and desktop/mobile/RTL browser scenarios. Use only disposable local fixtures; document unavailable real Auth/DB tests.

## Verification focus

Account isolation; reload before first save; edits during failed requests; stale drafts after another tab saves; storage quota/denial; successful-save cleanup; captions/product text; no secret or file persistence; unchanged slug locks and callback allowlist.

## Result and limits

Implemented in the existing components. The working email callback/allowlist is unchanged. Server saves now return canonical values, preventing false recovery conflicts after phone normalization. Locked published slugs remain authoritative; deleted product text can recover as a new product.

Browser QA used an isolated in-memory HTTP provider on 127.0.0.1:54331 with the real Next app on 127.0.0.1:3011. Covered reload, validation and transport/provider failures, account isolation, password non-persistence, callback routing, stale baselines, captions/product text, deleted products, locked slugs, denied storage, and RU/HE at 1440/390/320 px. This is UI/action verification with provider fixtures, not a real Supabase/Auth/SMTP integration run. Local Supabase was unavailable; no production data or migrations were touched.

Recovery lasts within the current tab; use the existing Save button to retain drafts in the account across sessions/devices. Passwords and File objects are not persisted. After reload a selected but unsent file must be chosen again; product forms explain this.

## Changed files

- src/app/[locale]/(account)/dashboard/profile/page.tsx
- src/app/interface.css
- src/components/forms/use-tab-draft.ts
- src/components/forms/recovery-notice.tsx
- src/lib/form-recovery.ts
- src/features/auth/form.tsx
- src/features/profiles/actions.ts
- src/features/profiles/editor.tsx
- src/features/profiles/messages.ts
- src/features/profiles/schema.ts
- src/features/profiles/onboarding.ts
- src/features/profiles/recovery-schema.ts
- src/features/works/editor.tsx
- src/features/products/editor.tsx
- tests/unit/form-recovery.test.ts
- tests/unit/onboarding.test.ts
- tests/e2e/auth.spec.ts
- tests/e2e/profiles.spec.ts
- docs/superpowers/plans/2026-11-17-profile-onboarding.md

## Final checks

- 108 unit tests passed with `node node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1`. Windows fork startup intermittently crashed with 0xC0000005; the thread-based run completed without errors.
- Next production build, TypeScript, ESLint, whole-project Prettier check and git diff whitespace check passed. A build-worker startup crash was resolved by stopping the temporary browser/provider fixture and rerunning the build.
- Independent read-only review findings were fixed and validated; browser regressions covered canonical baselines, locked slugs and deleted products.
- The regular real Supabase/Auth E2E suites were not run because local Supabase was unavailable. Existing E2E files gained regression checks for the next real local integration run.
- Test provider and browser were stopped after QA. No deployment was performed.
