<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Test and release isolation

- Never create disposable accounts, profiles, messages, publications or media in
  the production Supabase project, including when the app runs locally or through
  a candidate-release tunnel. Deleting QA data afterwards does not undo analytics.
- Run mutating Auth/Storage/browser checks only against disposable local Supabase
  (`http://127.0.0.1:54321`) or the repository's isolated HTTP fixtures. Do not use
  `.env.production`, `.env.deploy`, production service keys or deployment-cache
  credentials for tests. Do not bypass `scripts/test-environment.ts`.
- Standard Playwright commands build a dedicated `.next/e2e` app with validated
  local environment and refuse an existing server. Never point tests at an old
  production build: `NEXT_PUBLIC_*` values are frozen during compilation.
- Production/candidate verification is read-only: use
  `pnpm test:production:read-only` and inspect health/container status. For browser
  inspection, block POST `/api/analytics` before navigation and do not submit forms,
  change settings, register/login QA accounts or mutate data. Do not invoke cached
  historical deployment/verification scripts that create production fixtures.
- A future genuine need for mutating production QA requires a separately designed
  isolated staging environment; release approval alone does not authorize test data
  in the working database. Never reset historical analytics to hide test activity.
