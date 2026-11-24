# Admin Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Общая панель администратора и управление категориями.
**Architecture:** Server-rendered hub and shared navigation; category forms use Server Actions and protected RPC with revision checks.
**Tech Stack:** Existing Next.js 16, React 19, Supabase, Zod, Vitest, Playwright, PGlite.
**Spec:** `docs/superpowers/specs/2026-11-17-admin-center-design.md`

## Global Constraints

Ru/he, RTL, existing design tokens. Stable category codes. No hard deletion.
Check current admin role at page, action and database boundaries. No service key in actions.

## Review Focus

- Revoked role must stop writes from an open tab.
- Duplicate code must not overwrite an existing category.
- Stale forms must retain text and report conflict.
- Inactive existing categories must retain profile relationships and public labels.
- Lists must include categories beyond the Data API 100-row limit.

### Task 1: Category data boundary

Files: new category schema, SQL migration and SQL/unit tests; database types and test runner.
Interface: `admin_save_category(target_code, expected_revision, category_name_ru, category_name_he, category_active) -> integer`.

- [x] Write and run failing validation and SQL lifecycle/security tests.
- [x] Implement schema, revisioned RPC and read policy for existing category references.
- [x] Run unit and database tests; update types.

### Task 2: Admin pages and forms

Files: admin shared navigation/layout, hub, profiles page, category list/new/edit pages,
category actions/data/form/messages, account shell and admin browser tests.
Interface: category form consumes code, names, active and revision; action returns localized error key or redirects after save.

- [x] Add browser scenarios for hub navigation, category lifecycle, access, conflicts and mobile Hebrew.
- [x] Implement hub and shared navigation, move moderation and update existing test URLs.
- [x] Implement category management and preserve inactive current selections in profile editor.
- [x] Run types, lint, unit/database tests, build and browser checks.

### Task 3: Review and documentation

- [x] Review access boundaries, revision conflicts, pagination and profile reference behavior.
- [x] Update administration/category docs and record verification and limitations.

## Execution record

Implemented inline in the existing clean feature checkout (codex/news).
User approved the design and requested execution; no additional approval round.
All tasks complete. Verification and limitations: docs/administration.md.
Independent review found two issues; both fixed and checked in the browser.
Production build passed after clearing a generated validator for the moved route
in the isolated candidate. Project configuration was restored before the successful build.
Initial implementation did not deploy. The user subsequently authorized release cf91116; see docs/administration.md for production checks and rollback. Only disposable test roles were assigned; no real user content changed.
