# Profile settings implementation plan

> **For agentic workers:** Use executing-plans or subagent-driven-development, with tests and a final review.

**Goal:** Four independently saved settings sections; no second public update action; run on an isolated preview.
**Architecture:** Preserve private media staging. A section-aware save writes its fields and synchronizes only its public snapshot in one SQL transaction. Existing visibility remains explicit. UI navigation preserves unsaved sections.
**Tech Stack:** Next.js 16.4.5, React 19, TypeScript, Supabase/PostgreSQL, existing components.
**Spec:** docs/superpowers/specs/2026-11-23-profile-settings-design.md

## Execution result

All three tasks completed. SQL suite, 307 unit tests, typecheck and lint pass.
Fresh isolated build and external HTTPS Playwright checks pass on RU desktop
and HE mobile. Independent review found and resolved a pending-media revision
issue; browser QA found and resolved active-section reset after server actions.
Stand details are recorded in docs/temporary-preview.md. No commits, production
deployments or production database mutations were performed.

## Constraints and rulings

- Work in the current feature branch with the user's existing uncommitted fixes; do not discard or commit unrelated work.
- User requested launch on the stand: proceed with the proposed structure; retain visibility controls as announced.
- Existing design system is retained; this is an information architecture change, with no new illustrations or concept assets needed.
- Test only local Supabase or isolated fixtures; no production mutations or cached verification scripts.
- Preserve legacy API behavior for compatibility; the new section save owns immediate public synchronization.
- Media can be staged privately; the section Save commits its public snapshot. Catalog's existing item editors remain item-level preparation controls, followed by the section Save.

## Review focus

Unsaved other sections must not publish; stale tabs must conflict; blocked and hidden profiles must stay hidden; failed public synchronization must roll back; media drafts must survive navigation.

### Task 1: Transactional section save

- [ ] Add failing SQL tests on PGlite for appearance/contacts/hours/catalog isolation, immediate public snapshots, hidden/blocked behavior and revision conflicts.
- [ ] Implement public.save_profile_section(expected_revision bigint, section text, changes jsonb) returning bigint. It authenticates/locks the owner profile and publication, accepts only fields for that section, updates profiles and the matching published columns/children atomically. Never publishes a hidden profile.
- [ ] Add a server action saveProfileSection(locale, previous, form) using existing draft validation merged with stored values, then RPC; return the saved ProfileValues and revision. Add generated-compatible RPC types manually if necessary.
- [ ] Run the SQL and unit tests.

### Task 2: Sectioned editor

- [ ] Add tests for the four navigation items, one visible section, independent payload selection, no Update action, preview return.
- [ ] Refactor ProfileEditor into four panels, using saveProfileSection. Preserve local unsaved values in other sections after save. Keep prepared media private until the section Save.
- [ ] Simplify PublicationPanel to visibility only. Remove pending-publication prompts in home and localized messages. Preserve all limits, recovery and validation.
- [ ] Run unit tests, typecheck and lint.

### Task 3: Stand and verification

- [ ] Locate and verify the existing isolated PGlite provider before using it; never run historical mutating verification scripts.
- [ ] Apply the migration to a copied isolated fixture and extend its RPC adapter. Build fresh with local fixture URLs; run the app on loopback and expose through a preview tunnel if available.
- [ ] Verify desktop/mobile RU/HE navigation, independent save and public updates; inspect screenshots and console. Run full unit suite, SQL tests, typecheck and lint.
- [ ] Obtain independent code review, fix important findings, and provide the running stand URL and remaining limitations.
