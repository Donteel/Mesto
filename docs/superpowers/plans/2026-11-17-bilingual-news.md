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
