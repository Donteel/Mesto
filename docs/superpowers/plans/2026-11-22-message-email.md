# Message email implementation plan

> **For agentic workers:** Use executing-plans to implement task by task.

**Goal:** Notify professionals about unread customer conversations without sending an email per message.
**Architecture:** Transactional database outbox groups messages into unread episodes. A protected Next.js POST endpoint claims work and sends through Resend; a Compose worker invokes it every 30 seconds, independently of browser activity.
**Tech Stack:** PostgreSQL/Supabase, Next.js 16, native fetch, Vitest/PGlite.
**Spec:** docs/superpowers/specs/2026-11-22-message-email-design.md

## Global constraints

- Two minute delay, cancel on read, one email until fully read, 30 minute per-thread cooldown.
- Confirmed recipient email only, ru/he, no message body in email or API.
- Preserve unrelated working changes; no production deployment or real emails in development.
- Service-only RPCs, bounded claims, leased work and stable provider idempotency keys.
- Resend keys expire after 24 hours: retry uncertain sends only within 23 hours of first attempt, then require manual review.

## Review focus

- Concurrent workers and stale lease completion must not duplicate sends.
- Reading while an email is in flight must preserve cooldown for the next episode.
- Later messages must not postpone a pending notification or change retry payload.
- Missing/unconfirmed email and blocked threads must never receive notifications.
- Missing worker configuration must fail closed without affecting chats.

### Task 1: Durable unread episodes

**Files:** migration 20261122000200_chat_email_notifications.sql; tests/database/chat-email.sql; scripts/test-database.mjs; src/types/database.ts.
**Interfaces:** claim_chat_email() returns a single leased job with frozen recipient/name/locale; finish_chat_email(job_id,claim_token,delivered) conditionally acknowledges or retries; chat_email_is_current(job_id,claim_token) checks unread state immediately before sending.

- [x] Write SQL assertions for delay, grouping, nonce retries, read cancellation, cooldown, replies, role isolation, leases, stale acknowledgement, blocked threads, verified addresses and retry expiry.
- [x] Run `node scripts/test-database.mjs`, observe missing feature failure.
- [x] Implement triggers, outbox and service-only functions, update generated-compatible types.
- [x] Repeat database suite; expect all assertions passing.

### Task 2: Sender and unattended processing

**Files:** src/features/messages/email.ts, email.server.ts; src/app/api/internal/chat-email/route.ts; scripts/chat-email-worker.mjs; Dockerfile; compose.production.yml; environment examples; tests/unit/chat-email.test.ts, chat-email-route.test.ts.
**Interfaces:** processChatEmails(dependencies) claims bounded jobs, validates current state, sends frozen payload with stable Idempotency-Key and acknowledges outcome. Protected POST accepts only a matching server token.

- [x] Write failing tests for ru/he, safe links and escaped names, stable retry payload, failures, read cancellation, endpoint authorization and missing configuration.
- [x] Run focused Vitest tests and observe failure.
- [x] Implement sender using native fetch with timeout, protected endpoint and Compose worker profile with no browser dependency.
- [x] Run focused tests, full unit suite, database suite, TypeScript and scoped lint.
- [x] Document migration, worker activation, configuration, retry limits and observed checks in docs/messaging.md; review diff and report deployment status.

## Execution notes

Implementation proceeds inline in the existing feature checkout to preserve the user's active uncommitted interface work. No automatic commits, branch switching or production mutations.

## Verification record, 22 November 2026

- Initial baseline: 193 unit tests passed. Missing queue and sender tests failed before implementation.
- Final full Vitest suite: 208 tests passed across 43 files, including a real child-process worker and local HTTP endpoint. This requires execution outside the Windows sandbox; sandboxed child-to-loopback traffic fails.
- Full PGlite migration/security suite passed, including 30 new email assertions. Real PostgreSQL multi-worker test added to the existing local-only concurrency runner; not executed here because local Docker/PostgreSQL is unavailable.
- TypeScript, scoped ESLint and production Next.js build passed. Build required execution outside the Windows sandbox and used the isolated `.next/messenger-ui` directory. Reverted build-generated tsconfig formatting/include changes.
- Independent read-only review found two important cases (lost ACK cooldown and changed retry template); regression tests failed first, fixes then passed, and reviewer confirmed no remaining important/critical findings.
- Ruling: uncertain sends reserve the five-minute lease before the next 30-minute cooldown; this may conservatively delay a later episode up to 35 minutes from the attempt start.
- Ruling: persist the entire provider JSON through prepare_chat_email before dispatch so configuration/template changes preserve idempotency.
- Production migration, provider credentials, worker activation and actual deliverability are not performed by this implementation task.
