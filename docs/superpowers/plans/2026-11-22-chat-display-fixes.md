# Chat avatar and product display fixes

**Approved behavior:** Show the published avatar of the conversation peer. Clicking an attached product opens an in-place dialog with its photo, name, description and price, with only a close cross. No navigation to the seller. Keep the prepared settings changes for the combined release; publication is paused until verification.

**Architecture:** Participant-scoped RPC returns public peer avatar asset IDs, preserving private draft access rules. A before-insert trigger adds product descriptions to new message snapshots. Legacy attachments may use currently published description without modifying historical messages. The existing Base UI dialog handles focus, Escape, scroll locking and focus restoration.

- [ ] Regression tests: image output instead of unconditional initials, product dialog trigger instead of seller link, description schema and immutable SQL snapshot, avatar access rules.
- [ ] Implement RPC/trigger migration, server DTOs and client display. Preserve existing messaging authorization, retries and email queue.
- [ ] Verify desktop/mobile, ru/he, click/close/reopen, Escape, scroll unlock, avatar failure fallback and message composer after close, settings navigation, unit/SQL/type/lint/build.
- [ ] Review changes; resume combined deployment only after checks pass. Include migrations in backup/release workflow and preserve email worker configuration.
