# News Editor Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement task by task. Steps use checkbox syntax for tracking.

**Goal:** Publish bilingual illustrated articles with a Telegraph-like editor.
**Architecture:** Tiptap edits a versioned, validated JSON document rendered through an allowlisted React renderer. Supabase stores separate draft/published documents and asset references; private Storage files are served through a no-store route using caller RLS.
**Tech Stack:** Existing Next.js 16.4.5, React 19.3.1, Supabase/Postgres, Sharp, Tiptap 3.
**Spec:** docs/superpowers/specs/2026-11-22-news-editor-design.md

## Global Constraints

- Preserve bilingual publication, snapshot isolation, revision locking, admin authorization and legacy plain-text news.
- Titles: 180 characters; text: 20,000 visible characters per version; images: 20 per version; captions/alt: 500 characters.
- JPEG/PNG/WebP input up to 10 MiB; output WebP up to 1600px longest side without cropping.
- No production DB changes or deployment in this task.

## Review Focus

- A stale tab must not overwrite or attach another news item's files.
- Removing a draft image must preserve the published image; unpublishing denies new image requests.
- Malformed/deep documents, unsafe links and HTML pasted from elsewhere must not execute.
- Upload failures, language switching and preview must preserve unsaved content.
- Pending uploads, deleted articles and concurrent cleanup must not leak unbounded storage or delete attachable files.

## Task 1: Document model and renderer

Files: create `src/features/news/document.ts`, `article.tsx`, `tests/unit/news-document.test.ts`; modify `presentation.ts` and public detail page.
Interfaces: `parseNewsDocument(unknown): NewsDocument`, `legacyNewsDocument(string): NewsDocument`, `newsDocumentText(NewsDocument): string`, `newsDocumentAssetIds(NewsDocument): string[]`; `NewsArticle({document,body})` renders safe elements and same-origin media URLs.

- [ ] Write tests for legacy paragraphs, formatting, image placement, invalid URLs, depth/size/count limits, script text and localization.
- [ ] Run focused Vitest; observe missing document API failures.
- [ ] Implement strict version 1 document, canonicalization of editor JSON, allowlisted renderer, localized document selection.
- [ ] Run focused tests, expect PASS.

## Task 2: Database and private images

Files: create `supabase/migrations/20261122000400_news_editor.sql`, `tests/database/news-editor.sql`; modify DB runner and `src/types/database.ts`.
Interfaces: `admin_save_news_document(id,revision,title_ru,document_ru,title_he,document_he,publish_now): integer`; `admin_begin_news_upload(id,revision,asset_id): integer`; `admin_finish_news_upload(asset_id,width,height,byte_size): void`; service-only cleanup claim RPC. `news_assets` has news ownership, immutable path, status, dimensions; `news_asset_refs` protects draft and snapshot references.

- [ ] Write SQL tests for publication snapshots, stale revisions, foreign assets, legacy RPC rejection for rich news, anonymous/private access, revocation, upload quotas, cleanup and deletion.
- [ ] Run DB tests and observe missing-function failure.
- [ ] Implement bounded SQL document validation and text extraction, additive document fields, technical draft support for first upload, asset lifecycle and RLS. Save locks article then asset rows; cleanup only claims expired unreferenced assets and blocks reattachment. Legacy APIs reject editing structured articles.
- [ ] Run all SQL tests, expect PASS; update matching generated-style database types.

## Task 3: Upload and media routes

Files: create `src/features/news/images.server.ts`, `src/app/api/news/images/route.ts`, `src/app/api/news/images/[id]/route.ts`; modify image processing utility and route headers.
Interfaces: POST multipart `file,newsId,revision` returns `{assetId,revision,width,height}`; GET asset UUID returns WebP only if caller can read ready asset under RLS. POST reserves metadata before upload, finishes with rechecked admin and cleans failed uploads. Cleanup retries deleting metadata only after storage deletion.

- [ ] Write image processing and request-validation regressions; observe failures.
- [ ] Implement 10MiB bounded request reading, true image decode/type checks, 1600px no-crop WebP, origin/admin validation, ready-state asset completion and no-store serving.
- [ ] Run focused tests, expect PASS.

## Task 4: Authoring interface and actions

Files: replace `src/features/news/editor.tsx`; create `rich-editor.tsx`, `image-node.tsx`, `editor-messages.ts`, `news-editor.css`; modify actions/data/admin page wiring.
Interfaces: editor form sends serialized `documentRu/documentHe`; actions derive bodies server-side and invoke document RPC. `RichNewsEditor` wraps Tiptap with callback, accessible toolbar, file insertion and reusable assets; custom `newsImage` node holds assetId, width/height, alt and caption.

- [ ] Extend browser scenarios first for rich editor roles, inline image insertion, language tabs, preview, snapshots, reopen, mobile RTL and upload errors.
- [ ] Implement editor with SSR-safe initialization, constrained StarterKit, image node view with move/delete buttons, captions and upload feedback; preserve selection for insertion and provide repeatable failure recovery.
- [ ] Preserve existing management actions and bound revision, guard unsaved navigation, update bilingual labels and integration tests.
- [ ] Run unit tests, typecheck, lint and production build; expect PASS.

## Task 5: Browser validation, review and documentation

- [ ] Run rendered desktop/mobile flow with screenshots outside repo; Browser plugin absent, use project Playwright. Use disposable local Supabase when available; otherwise explicitly label fixture validation and retain real integration scenario for follow-up.
- [ ] Update docs/news.md with migration, image limits, maintenance, editor behavior and actual verification evidence.
- [ ] Request fresh whole-change review per executing-plans; fix important findings with failing regressions first.
- [ ] Run final relevant checks and diff check; report result and any unverified real services. Leave changes reviewable in working tree; no automatic deployment.

## Execution ledger

- Authorization: design approved; user requested immediate implementation. Execute inline without another plan approval round.
- Workspace: existing feature branch `codex/messenger-interface`, clean tracked baseline. Work in place; no branch/worktree changes required.
- Baseline: default Vitest ran 209 passing tests but a Windows worker crashed (3221225477); retry with one thread worker.
- Dependency choice: Tiptap's official Next.js integration specifies `immediatelyRender: false`.
- Storage rule: assets remain private; media route reuses Storage RLS and never emits signed URLs. Cleanup claims only files older than 24h; pending+ready quota 60 per news limits abandoned uploads.
- Task 1: complete — document model/renderer and legacy/localization tests RED → GREEN.
- Task 2: complete — 31 new SQL assertions plus existing suites PASS on PGlite; types updated manually because local Supabase is unavailable.
- Task 3: complete — image processing and cleanup regressions PASS; private serving exercised through real routes and RLS fixture.
- Task 4: complete — desktop/mobile illustrated lifecycle and formatting/error/stale-tab browser scenarios PASS; 229 unit tests PASS; lint PASS.
- Review: fresh news_editor_review found ordered-list defaults, long legacy articles and a finish-response cleanup race. All reproduced by failing regressions and corrected. Additional root-version validation regression corrected. No deferred review findings.
- Ruling: migration suffix is 00400 because three migrations already exist for this date. No existing migration was changed.
- Ruling: deeply fragmented legacy text uses one pre-wrapped text node to stay within the new node limit without losing paragraph characters.
- Ruling: work in the existing feature checkout and leave changes uncommitted for review. No deployment. Windows process crashes require single-thread Vitest and CIRCLE_NODE_TOTAL=2 for build.
- Task 5: browser QA complete using Playwright (Browser plugin unavailable). Real Next pages/actions and SQL/RLS in ephemeral PGlite; loopback Auth/Storage substitutes. Real Supabase and cross-connection concurrency remain unverified. Final checks follow final polish.
- Final verification: 48 test files / 229 unit tests PASS, 31 news-editor SQL assertions and all existing SQL suites PASS, full lint PASS, production build including TypeScript PASS with CIRCLE_NODE_TOTAL=2. Desktop/mobile and error/conflict browser flows PASS with no application errors. Loopback fixture stopped; QA-only tsconfig additions restored. Changes retained in the feature checkout for review.
