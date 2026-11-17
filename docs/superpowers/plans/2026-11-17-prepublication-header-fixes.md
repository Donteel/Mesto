# Header verification before publishing

User requested resolving the four failed header checks before publishing. No deployment is authorized by this task.

## Findings

- `.env.local` points to the local Supabase API at `127.0.0.1:54321`. It was not running; Docker Desktop's installation contained only `tmp-delete`. The catalog consequently rendered its unavailable state and its filters were absent. The application's health endpoint only tests liveness, as documented in `docs/deployment.md`.
- Without valid reference data, `VisitorCityHeader` falls back to `hasPreference=false`. `VisitorCityControl.close` then invoked `save(DEFAULT_VISITOR_CITY)`. A failed save reopened/retained the dialog with an error, making dismissal depend on backend availability.
- Chromium was installed during the logo task. The previous EPERM was a browser-process launch failure in the Windows execution environment. Browser checks are now launched with the required process permission, serially and without retries.

## Changes and verification

- [x] Add a regression test for a new visitor dismissing the city picker via both Escape and its close button, restoring focus, with failed Server Actions and no preference save. Observe it fail before changing production code.
- [x] Make dismissal a local state change; explicit confirmation retains the existing save flow. Automatic geolocation fallback remains unchanged.
- [x] Recover catalog verification through a temporary loopback-only proxy using the existing public production API key. Only GET cities/categories/published_profiles and the read-only search_catalog RPC are allowed; all other requests are blocked. No database mutations, server configuration changes, or deployment.
- [x] Verify actual cities/categories and catalog RPC responses (206/206/200).
- [x] Run all unit tests: 31 files, 149 tests passed. TypeScript and scoped ESLint passed.
- [x] Complete desktop/mobile header, appearance, shell, and install e2e verification. The first remote-backed run passed four header tests; the ten-navigation responsive test exceeded its default 30-second budget. Repeat with a 90-second budget, no retries: all 40 passed in 4.1 minutes, with no EPERM.
- [x] Run full ESLint, production build, and final diff review. All passed; changed files also pass Prettier.
- [x] Smoke-test the compiled production server at 127.0.0.1:3108: actual catalog filters render, city dialog closes on Escape and returns focus, all 12 mode/palette combinations retain neutral branding, manual toggle and Hebrew navigation/reload preserve favicon mode, 320/390px RTL fits, icon endpoints respond, no page errors.

## Final result

The application defect was fixed and protected by a regression test observed failing before the fix and passing afterward in both browser projects. Catalog failures were caused by the absent local backend, not by branding changes; real API reads and rendered catalog now pass with an available backend. EPERM did not recur across the final serial browser run with process permissions. Production build, 149 unit tests, full ESLint and 40 selected e2e tests passed. Full mutation-based integration suites were not run. Changes remain local and uncommitted; nothing published to the server.

Local development still requires a running backend: restore Docker/Supabase per README for tests that create accounts or fixtures. The temporary read-only connection intentionally cannot run those mutation suites. It is only a verification aid and is not part of the application or a deployment artifact.

## Publication follow-up

User subsequently authorized deployment. Release bc37e24 is live; see `docs/deployment.md`. Both candidate and public HTTPS passed the complete 34-case Linux release suite and branding verification. Windows launch instability was isolated from the final verification path. Temporary Linux verification resources were removed; previous release f2a8cc6 remains stopped and available for rollback. Header test cookies now use the configured baseURL so deployment checks cover the actual target host.
