# Bilingual news implementation plan

> REQUIRED SUB-SKILL: executing-plans. Execute inline with a fresh final review.

Goal: bilingual news creation with locale-specific public content, then deploy.
Spec: docs/superpowers/specs/2026-11-17-bilingual-news-design.md

1. Add failing unit tests for partial drafts, both required on publication, limits, and locale mapping. Add SQL assertions for bilingual draft/publication and legacy RPC enforcement.
2. Add migration 20261117000300_bilingual_news.sql: HE fields, flexible private draft constraints, bilingual save RPC, compatible old RPC; public snapshots/revision/role checks unchanged. Update database types.
3. Update editor, action inputs, localized validation copy, admin titles, public data and metadata. Request only the reader's title/body columns; legacy HE fallback to original text.
4. Update browser lifecycle test with two translations and language switching, keep admin isolation/revocation tests. Run unit/SQL/types/lint/build; independent review.
5. Back up existing news snapshots, apply additive migration, build new candidate, run real backend lifecycle checks and public HTTPS smoke, activate with rollback, clean own fixtures and record release.

Review focus: old API cannot bypass bilingual publish gate; editing draft cannot change either public translation; no empty/oversized fields get published; locale switch keeps id and uses matching metadata; old snapshots survive migration; admin-only UI remains isolated.

Implementation verification: 96 unit tests, 253 SQL assertions including 45 news checks and legacy snapshot migration preservation, TypeScript and lint pass. Independent reviewer identified Unicode-whitespace mismatch; added failing RPC tests, aligned SQL trim characters to ECMAScript, all SQL tests pass. Local build compiles but native worker spawn EPERM prevented its final TypeScript subprocess; standalone tsc passes and Linux release build will verify the deployable artifact.

## Bilingual news production release — 2026-11-17

- Released image/commit ce2f073 on 155.212.210.218. Current /opt/mesto/releases/ce2f073; container ce2f073-app-1; loopback 3109. Server build/typecheck passed, container running/healthy with unless-stopped.
- Applied migration 20261117000300_bilingual_news transactionally with migration history. Existing news data saved privately outside Git first; original RU content/snapshots preserved.
- 96 unit tests, TypeScript, lint, 253 SQL assertions (45 news) pass, including both-version publication gate, legacy RPC enforcement, Unicode whitespace and migration preservation. Fresh review found the whitespace gap; failing SQL regression added, trim aligned with ECMAScript, suite green.
- Real Supabase candidate browser lifecycle passed in 49.5s: partial Russian draft, blocked incomplete publication with retained text, RU/HE publication, language switch keeping id, Hebrew feed/detail and metadata, private draft edits, stale revision conflict, unpublish/delete and mobile HE/RTL. Revoked-role scenario passed separately on retry. Some Windows Chromium starts crashed before the scenario; no failing assertions were disabled.
- Activated Caddy to 3109; external /api/health, /ru/news, /he/news, /ru, /he return200; anonymous admin route redirects307 to login. Own temporary accounts and news removed: 11 users,7 profiles,0 news; existing one admin unchanged.
- Previous release7695318 retained and container stopped. Rollback: start7695318-app-1, restore /opt/mesto/proxy/Caddyfile.before-ce2f073, reload Caddy and restore current symlink to /opt/mesto/releases/7695318. Additive migration can remain; old RPC is compatible and enforces complete translations for publication.
- Production env mode600 records MESTO_IMAGE_TAG=ce2f073 and MESTO_PORT=3109. Source changes committed locally; no GitHub push/CI was requested.
