# Product contact implementation plan

> **For agentic workers:** Use superpowers:executing-plans; implement in this session.

**Goal:** Compact product cards, purchase contact dialog and product attachments in Mesto messages.
**Architecture:** Client product dialog; optional product query parameter carried through authentication and existing thread redirects. Optional product ID in message RPCs creates a trusted immutable JSON snapshot.
**Tech Stack:** Next.js 16.4.5, React 19, PostgreSQL/Supabase, Base UI, Vitest, Playwright.
**Spec:** docs/superpowers/specs/2026-11-22-product-contact-design.md

## Global constraints

Existing RU/HE and RTL, no new dependencies, no automatic send, preserve unrelated page.tsx changes. Read installed Next.js documentation.

## Review focus

Foreign or unpublished products; nonce reuse with different attachment; existing chats and auth redirects; keyboard dismissal/focus; attachment after product deletion or price change.

### Task 1: Persistent trusted attachment

Files: new migration, tests/database/chat-products.sql, scripts/test-database.mjs, src/types/database.ts; messages schema/API.
Interface: productId?: UUID request; product JSON snapshot {id,asset_id,name,price_agorot,profile_slug} response.

- [x] Add failing SQL tests: first message snapshot, existing message attachment, no spoofed foreign products, retry unchanged after edit/deletion, nonce with another product rejected, blocked/outsider denied. Run pnpm test:db, observe failure.
- [x] Add nullable product JSONB; optional target_product UUID to both existing RPCs, preserving old calls. Snapshot inside mutation, membership and published catalog checked; same nonce checks original product ID. Add DTO parser and update API/types.
- [x] Run SQL and message unit tests.

### Task 2: Cards and compose flow

Files: products/gallery.tsx, products/messages.ts, new products/attachment.tsx, messages/client.tsx, both message pages, tests/unit/product-gallery.test.ts, tests/e2e/products.spec.ts.
Interfaces: product query UUID; product attachment type from Task 1.

- [x] Add failing card and schema tests, browser assertions for mobile description hidden, desktop three lines, dialog write/call and Escape; run tests to see failure.
- [x] Implement dialog, query propagation, verified product loader, compose attachment and immutable history rendering.
- [x] Run pnpm test, pnpm typecheck, pnpm lint, pnpm test:db and focused Playwright with desktop/mobile/RTL and sending in new/existing chat where local services are available.
- [x] Review diff, update docs and report any remaining limitations.

## Verification record

- Production build and scoped source/test ESLint passed.
- All database suites passed in PGlite, including 14 new attachment assertions.
- Full unit run: 182 passed, 2 existing failures in home-session.test.ts (ru/he), expecting the catalog link removed in the pre-existing user edit to src/app/[locale]/page.tsx. That edit was preserved.
- Full lint has two existing errors in generated/deploy-94c5b9e/*.cjs; scoped lint passed.
- Browser plugin not available. Playwright Chromium tested actual components/styles on an isolated Vite fixture with stub Next navigation and messaging API: 1280×900 and 390×844, RU/HE RTL, clamp/hidden descriptions, dialog links, Escape/focus, first and existing conversation sends, attachment removal and draft preservation, no console errors.
- Local Supabase and Docker are unavailable; real-service browser e2e was not run. Updated products.spec.ts covers dialog/mobile checks for the local integration environment.
- Independent review found authDestination dropping product-bearing return URLs and router navigation resetting drafts on removal. Both fixed and verified by RED→GREEN checks. Popup background regression without a palette was also reproduced and fixed.
- Deployment requires applying 20261122000100_chat_product_attachments.sql; no remote migration or deployment performed.

## Production release

User authorized server deployment and old-container cleanup. Release 0aaf727 published to https://mesto-dev.com after backup, atomic migration and actual candidate/live browser verification. Full suite now 184/184: outdated home-session assertion updated for the pre-existing intentional removal of the redundant catalog button. Temporary production fixtures cleaned; original data counts unchanged. Supersedes the earlier local-service limitations above for the tested product flow. Rollback release 94c5b9e retained; older bc37e24 container/image/network removed. See docs/deployment.md for evidence and rollback.
