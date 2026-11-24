# Test isolation

The user requested prevention of test registrations contaminating production analytics.
Use isolated local integration tests and read-only production smoke checks. Excluding
accounts by email alone would still permit production mutations and miss browser events.

All standard Playwright suites must reject remote database/site URLs before running.
They build and start a dedicated local application with the same validated environment,
without reusing an existing server or production build. Missing configuration uses
nonfunctional local placeholders for anonymous UI tests; authenticated tests require
local Supabase credentials. Production smoke checks use GET requests without JavaScript,
cookies or an Auth service key. No production data, historical counters or schema changes.
Future release instructions prohibit disposable accounts and mutating QA on production.

Implementation choices are the agent's, within the user's requested isolation scope.
