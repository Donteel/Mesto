# Messenger Interface Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Удобная переписка в привычной компоновке мессенджера.
**Architecture:** Persistent Next.js messages layout содержит клиентскую оболочку и список; страницы сохраняют серверную авторизацию и предоставляют содержимое правой панели. ChatRoom сохраняет действующие API и добавляет адаптивное представление и ввод.
**Tech Stack:** Next.js 16.4.5, React 19, CSS Modules, existing Supabase API, Vitest, Playwright.
**Spec:** docs/superpowers/specs/2026-11-22-messenger-design.md

## Global Constraints

- Сохранить ru/he, RTL, темы, авторизацию, nonce и товарные вложения.
- Не менять схему БД и не публиковать приложение.
- Прочитать локальные Next.js guides до изменения кода.

## Review Focus

- Повторный nonce после ошибки и сохранение текста/вложения.
- Черновики не смешиваются между пользователями и диалогами.
- Старые сообщения подгружаются без потери места прокрутки.
- Мобильная клавиатура, RTL и длинный текст не скрывают отправку.
- Ошибки опроса не стирают уже показанную историю.

### Task 1: Presentation and workspace

**Files:** features/messages/presentation.ts, messenger.tsx, messenger.module.css, thread-list.tsx; messages/layout.tsx and page.tsx.
**Interfaces:** Messenger({locale,children}); ThreadList({locale}); presentation helpers take timestamps/labels and return deterministic display values.

- [x] Test date boundaries and initials with literal fixtures; run Vitest RED.
- [x] Implement helpers and persistent responsive workspace, list/search/load-more.
- [x] Verify unit tests GREEN.

### Task 2: Conversation and first contact

**Files:** features/messages/chat-room.tsx, client.tsx, messages.ts, schema.ts, server.ts; messages/[id]/page.tsx and new/page.tsx.
**Interfaces:** ChatRoom retains initial thread/nonce/product, adds account-scoped draft key; server supplies otherReadId without identities.

- [x] Add browser scenarios for layout, composer Enter/Shift+Enter, error/retry, draft switching and RTL.
- [x] Implement compact conversation, menu, date groups, read states, scrolling and composer; retain API behavior.
- [x] Adapt new-contact page into the same workspace.
- [x] Verify real pages/API using the isolated loopback Supabase fixture; no temporary routes.

### Task 3: Verification and review

- [x] Run pnpm test, pnpm typecheck, pnpm lint, pnpm build.
- [x] Inspect desktop/mobile/RTL/dark screenshots outside repository.
- [x] Independent review of final diff; resolve material findings and record verification.
- [x] Update docs/messaging.md and deliver concise result with any remaining limitations.

## Execution notes

User explicitly requested immediate execution; proceeding inline on codex/messenger-interface in the existing checkout. Browser plugin absent: use Playwright. No installation or publishing needed.

## Review and execution record

- Independent review identified stale send navigation, persisted retry identity, history/poll contention, block/poll races, formatter allocation and missing fixture key. Fixed each; regression coverage is in messenger-ui.spec.ts and chat-attempt.test.ts.
- Ruling: retained polling rather than Realtime because the approved scope is interface usability; arrivals retain the existing 8-second maximum polling delay.
- Ruling: use in-place feature branch rather than creating another checkout; no merge/push/publish was performed.
- Browser plugin absent: Playwright Chromium fallback; screenshot evidence in the system temporary folder. Local database unavailable, so real two-account/RLS integration was not rerun.
- The initial native Windows worker and occasional empty Chromium target crashed before application code. Reruns distinguish environment failures from functional assertions.
- Full lint encounters pre-existing errors in ignored generated/deploy-94c5b9e/*.cjs; tracked source lint uses --ignore-pattern generated/**.

## Verification

- Vitest: 38 files, 189 tests passed (--pool=threads --maxWorkers=1).
- Playwright: 10 scenarios passed on 1440px desktop and 390px/320px mobile, touch Enter, shortened viewport, Hebrew RTL and dark theme. Final run needed no retries.
- Normal production build and its TypeScript check passed.
- Source ESLint passed with generated/** excluded; global lint has 2 pre-existing no-require-imports findings in generated/deploy-94c5b9e.
- Screenshot inspection: two-panel desktop, fixed mobile composer, bottom-aligned short history, inherited palette/type, date separators, readable bubbles and RTL direction. Approved concept was the in-chat layout proposal.
- Review findings resolved in one fix pass with persisted attempt tests and browser cases for late send, stale block poll and queued history. No deferred review findings.
