# Chat avatar and product display fixes

**Approved behavior:** Show the published avatar of the conversation peer. Clicking an attached product opens an in-place dialog with its photo, name, description and price, with only a close cross. No navigation to the seller. Keep the prepared settings changes for the combined release; publication is paused until verification.

**Architecture:** Participant-scoped RPC returns public peer avatar asset IDs, preserving private draft access rules. A before-insert trigger adds product descriptions to new message snapshots. Legacy attachments may use currently published description without modifying historical messages. The existing Base UI dialog handles focus, Escape, scroll locking and focus restoration.

- [x] Regression tests: image output instead of unconditional initials, product dialog trigger instead of seller link, description schema and immutable SQL snapshot, avatar access rules.
- [x] Implement RPC/trigger migration, server DTOs and client display. Preserve existing messaging authorization, retries and email queue.
- [x] Verify desktop/mobile, ru/he, click/close/reopen, Escape, scroll unlock, avatar failure fallback and message composer after close, settings navigation, unit/SQL/type/lint/build.
- [x] Review changes; resume combined deployment only after checks pass. Include migrations in backup/release workflow and preserve email worker configuration.

## Verification and release record

Observed regression failures before implementation: avatar rendered only initials,
product trigger rendered a seller link, attachment schema stripped description,
SQL snapshot omitted description. Focused tests passed after implementation.
Final Linux runs: 212 unit tests, 23 product/avatar SQL assertions in the complete
migration/security suite, TypeScript, full ESLint, production build and 14 browser
scenarios. Browser plugin was absent; used the repository Playwright workflow.
The first browser run exposed an overly strict relative-src test selector;
network and DOM trace confirmed a correct absolute image URL. Corrected the
selector, then reran the full suite successfully. Independent read-only review
found no important or critical issues. Desktop and Hebrew mobile dialog
screenshots were inspected; product-image failure was deliberately simulated.

Combined release `chat-fixes-20261122` published with source commit
`5f5406af332b8049d9b63c363d44182790c4ee3b`. The prepared settings section is included.
Migration `20261122000300` applied after a verified full database backup; the three
existing messages retained identical count/fingerprint. Read-only production
checks verified six participant directions and four publicly accessible photos.
ru/he settings routes and other smoke routes return 200; email worker endpoint
returns 401 without its secret and succeeds with the private token. Previous
email release and its worker are stopped and retained for rollback.
