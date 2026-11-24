# Avatar crop implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this change.

**Goal:** Add the requested avatar positioning, manual crop and photo replacement to the approved specialist setup on the existing preview.
**Architecture:** Shared avatar picker opens a circular crop dialog before upload. Original file plus bounded normalized square coordinates are processed by Sharp after orientation. Reuse existing authenticated upload/revision/privacy handling; no database migration or dependency install.
**Tech Stack:** React, native modal dialog, pointer/touch gestures and keyboard controls, Zod, Sharp, Vitest, Playwright.
**Spec:** User amendment to the approved specialist wizard: move/crop avatar freely and choose a different photo before saving. Implement in both setup and existing editor. Choosing/cancelling must not replace the saved avatar; failed upload retains the selected photo and crop.

## Global constraints

- Keep existing file/dimension/byte limits and server validation.
- Mouse drag/wheel, one-finger pan, two-finger pinch and keyboard; RU/HE, RTL, mobile. No sliders.
- Rule-of-thirds grid. Visible 44px cross in a separate row outside the circle, with a 20px gap, clears only the pending photo selection.
- iPhone protection: fixed background, contained modal overscroll, non-passive photo touchmove and native gesture cancellation; restore exact scroll/focus without jumping on close.
- Original file is not uploaded until explicit save; discard object URLs after closing/replacement.
- Existing cover uploads and profile data stay intact.

## Review focus

Orientation consistency between browser and server; crop bounds and square validation; failed replacement must retain previous crop; cancelling cannot mutate the avatar; modal focus and disabled state must work inside profile forms.

### Tasks

- [x] RED/GREEN geometry and pixel-content processing tests, including invalid crop, portrait/landscape and EXIF orientation.
- [x] Shared avatar picker/dialog with pan, pinch zoom, keyboard, grid, safe cross, cancel and explicit save; connect both profile screens.
- [x] Validate optional crop metadata in image endpoint; preserve backwards compatibility for existing API callers.
- [x] Browser verification of crop/replace/cancel/failure, wizard/editor, mobile/RU/HE; independent review and unit/type/lint/build checks.
- [x] Rebuild existing HTTPS preview without changing its address or data and verify the resulting UI.

## Verification record

- 240 unit tests in 49 files passed. TypeScript, scoped ESLint and formatting passed. Browser verification uses the real app/actions/image processing and SQL provider fixture; real Supabase integration specs are added but were not run against a live Supabase instance.
- Browser: wizard/editor, exact selected pixel content, drag, actual two-touch pinch/pan via Chromium input, keyboard, grid/no sliders, cross dimensions/gap, reselect, cancel/Escape and focus, upload error/retry, private media, mobile Hebrew RTL and no page errors passed.
- Before the scroll fix, cancelable photo touchmove and native gesturechange events were not canceled. Afterward both are canceled; actual touch pan/pinch leave document scroll, visual viewport scale/offset and modal position unchanged.
- At 390×500, swiping modal padding reaches Save while the background stays fixed. The test first exposed a 44px focus-induced jump after close; focus with preventScroll now restores the original scroll exactly.
- Read-only reviews of crop processing, gesture geometry, safe cross and scroll lock found no Important issues. No dependency install or database migration is needed.
- Physical iPhone browser chrome/rubber-banding cannot be reproduced by desktop Chromium. Device-specific confirmation remains a manual check; the native iOS gesture event handlers are tested with cancelable events. Reference for scroll chaining/backdrop behavior: [Chrome modal scroll guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/prevent-page-scroll-under-modal-dialog); [MDN touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action).
- Current HTTPS preview rebuilt successfully and verified: actual crop dialog, grid/no sliders, visible 20px icon in a 44px cross outside the circle with a safe gap, fixed background/native touch cancellation, two-finger pinch, Hebrew mobile RTL, cancel preserving existing avatar/name, existing news editor and no page errors. Verification saved no photos or profile changes. Existing preview account has now completed setup, so the verification uses its normal editor instead of assuming an empty account.
- Windows Node startup crashes interrupted preview rebuild attempts; a successful fresh production build and subsequent HTTPS browser verification confirmed recovery. The earlier sandboxed worker test could not reach its loopback HTTP server; rerunning the complete suite outside that network restriction passed all 240 tests.
- No database migration, production deployment, commit, push or merge. Temporary QA app stopped after verification; existing HTTPS preview remains running.
