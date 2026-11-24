# Mesto Brand Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the existing multicolour mark with the approved rounded neutral m and matching icons.

**Architecture:** One SVG silhouette drives a CSS mask and generated SVG/PNG favicons. Existing theme synchronization updates the browser icon.

**Tech Stack:** Next.js 16, React, CSS masks, sharp, Playwright.

**Spec:** docs/superpowers/specs/2026-11-17-mesto-brand-design.md

## Global Constraints

Six palettes, both modes, Russian and Hebrew. Keep mobile header fit and icon accessibility. No new dependencies or deployment.

## Review Focus

Small-size legibility; RTL silhouette orientation; manual theme overriding system preference; locale navigation preserving favicon; maskable icon safe area.

### Task 1: Mark and icon assets

- [x] Create public/icons/mesto-mark.svg; update scripts/generate-app-icons.mjs to generate neutral light/dark SVG favicons and phone PNGs from it.
- [x] Update header mask and neutral mode tokens, keeping the existing responsive wordmark.
- [x] Update layout icon metadata and theme synchronization; version icon URLs to avoid old cached icons.
- [x] Generate icons and inspect a rendered preview.

### Task 2: Verify

- [x] Run typecheck and scoped lint.
- [x] Use temporary Playwright checks for all 12 mode/palette combinations, manual toggle, reload, locale navigation, desktop and mobile screenshots. Browser plugin not available; use installed Playwright.
- [x] Inspect final diff and record results. This is a reversible branding change; use existing checks and temporary visual verification rather than adding implementation-mirroring tests.

## Results

`tsc --noEmit`, scoped ESLint and `git diff --check` passed. Temporary Chromium verification passed all 12 palette/mode combinations, manual theme toggle, Hebrew navigation and reload, 320/390px RTL layout, icon endpoints, and no page errors. Desktop light/dark and mobile Hebrew screenshots inspected. Reference adaptation retains overlapping arches; purple is intentionally replaced by neutral ink and the mobile header retains only the mark.

Existing manifest/brand icon e2e passed. Four broader header tests failed: `mobile header keeps city and labelled account on one row even with a long city` and `menu preserves search and city across language changes and appearance remains available` could not find `#catalog-city` while the catalog displayed an alert; `keyboard menu closes with Escape and restores focus without motion` encountered browser spawn EPERM; `opening city dismisses the menu and gives the city dialog focus` left the city dialog mounted after Escape. No changes made to catalog or city-dialog behavior in this branding task. Full production build and complete suite were not run.

Changes remain local and uncommitted; no deployment performed.

The failed header checks were subsequently investigated in `2026-11-17-prepublication-header-fixes.md`: dismissal was fixed, a read-only backend restored catalog verification, and all 40 header/appearance/shell/install checks passed on desktop/mobile. Production build and production-mode smoke verification also passed.
