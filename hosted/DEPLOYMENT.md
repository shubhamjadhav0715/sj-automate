# Hosted adapter

The live deployment uses Cloudflare Workers and a D1 database named DB. The hosting service owns the project identity and migration lifecycle. Its private deployment metadata is excluded. The hosted build in this repository copies the hosting manifest only when SITES_BUILD=1 and .openai/hosting.json is provided. The published checkout copied it unconditionally. No secrets are required for demo operations.

Run the adapter checks with the following commands in this folder.

~~~sh
node build.mjs
node test.mjs
~~~

The test uses in-memory SQLite with a minimal D1 adapter, exercises eight workflows, verifies isolation, and saves and retrieves an account workflow. The hosted build embeds its browser assets and the same DAG executor as the local application. Keep engine.js and catalog.js synchronized with the root copies. The Worker supplies its own cancellable sleep implementation. Private network and messaging adapters are excluded. Authenticated users retain data across logins and use the same restricted execution policy as guests. The D1 schema is in drizzle. Anonymous work expires after an hour, with stale rows removed on the next authentication. Runs finish in the HTTP request and only completed snapshots are persisted. If a request fails mid-run the workspace lock expires after 16 seconds. The Worker never replays external actions.

Account credentials use salted PBKDF2-SHA256. Sessions have a secure HttpOnly SameSite cookie with a one-hour lifetime. Only hashes of random session identifiers are stored. A new login invalidates the prior account session. Use a unique demo password and synthetic data. There is no email verification or password recovery. Login attempts are throttled per address bucket, with a shared fallback if the address is unavailable. Guest and account capacity are capped, as are payloads, graph sizes, concurrent requests and history. A workspace retains at most 12 jobs, 12 documents and five versions. Large snapshots may evict older entries sooner. API requests are restricted to fixed HTTPS destinations, with manual redirects rejected and bounded responses.

Run production.py and production/template_checks.py from the root with Python Playwright and CHROMIUM set to a Chromium executable. The browser journey creates one synthetic QA account. Use sparingly. The template checks create guest sessions only.
