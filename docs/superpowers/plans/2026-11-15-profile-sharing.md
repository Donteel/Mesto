# Profile sharing implementation plan

Goal: let specialists send clients their public profile directly from the dashboard.

Architecture: reuse the existing anonymous public profile route and configured site
origin. Pass only the published URL and display name to a small client component.
No new database fields, access rules, dependencies, or changes to visibility.

Shared URLs use `/p/:slug` without the specialist's language. Proxy redirects with
307 to the recipient's saved `mesto-locale` cookie or supported Accept-Language
preference (quality weights and regional tags supported; Russian fallback).
Language switcher clicks save the choice for one year. Negotiated redirects are
private/no-store and vary on Cookie and Accept-Language. Explicit `/ru/p/:slug`
and `/he/p/:slug` links retain their existing behaviour.

Approach: a visible link with Copy and native Share actions. Native sharing falls
back to clipboard; denied clipboard access falls back to manual selection.
Hidden and blocked profiles show visibility guidance, without a shareable URL.
Pending edits keep sharing the existing public snapshot. Both locales supported.

- [x] Inspect dashboard, public route, visibility state and Next client boundary docs.
- [x] Add failing tests for public URLs, blocked/hidden state, sharing and fallbacks.
- [x] Add the sharing component and dashboard integration; verify unit tests.
- [x] Check formatting, lint, TypeScript and production build.
- [x] Deploy a candidate while retaining the running release; check health.
- [x] Check sharing from an authenticated dashboard and opening its URL anonymously.

Review focus: no dashboard URLs, no draft exposure, no success on clipboard denial,
no fallback after user cancellation, long links usable on mobile and RTL.

Validation: TypeScript and ESLint pass; 82 unit tests pass; production Docker build
exits 0. Candidate and live containers healthy. Live dashboard Copy reports success;
mobile Russian/Hebrew layouts checked, console has no warnings/errors. Anonymous
HTTP requests to both shared profile URLs return 200 with the specialist profile.

Deployed release: fa1780a on 155.212.210.218; previous release retained for rollback.

Language-neutral update deployed as 567f80c. 85 unit tests, TypeScript, ESLint
and production build pass. Candidate and external HTTPS requests verify Hebrew
and Russian browser preferences, saved-language priority, Russian fallback, and
private/no-store redirects. Browser language-switcher selection followed by the
neutral URL opens the Hebrew profile; Russian restored and neutral URL copied.
