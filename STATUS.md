# Original local release checkpoint · 13 December 2026

**Historical local audit. See [production results](PRODUCTION.md) for the newer hosted release and Windows verification.** See [verified CI](https://github.com/shubhamjadhav0715/sj-automate/actions/runs/49128594329) for the first complete application build. Check the latest commit’s workflow separately. Source of truth for resuming is main, including its lockfile. Use a fresh test directory. Do not import personal data or enable delivery for development.

## Acceptance audit

| Area | Status | Evidence or gap |
|---|---|---|
| Public repository and CI | Implemented and Verified | GitHub main and initial Linux CI pass |
| Registration, login, logout | Implemented and Verified | Playwright registers, signs out and signs back in |
| Authorization and guest isolation | Implemented and Verified | Ownership, denied actions and rate caps in system.test.js |
| Profile and settings | Partially Implemented | Display name stored and theme local. No password reset or full preferences |
| Landing, light theme, palette, guide | Implemented but Not Fully Verified | Landing and guest entry exercised. Ten tips with manual progression |
| Visual creation and configuration | Implemented and Verified | Browser adds and connects Interval and Math, changes multiplier and reads result |
| Drag, pan, zoom, minimap, layout, clipboard | Implemented but Not Fully Verified | Manual UI paths, no comprehensive touch testing |
| Save and export | Implemented and Verified | Browser download and persisted local save |
| Undo, redo, import, versions, autosave, step test | Implemented but Not Fully Verified | Sample testing limited to non-delivery nodes |
| Trigger and graph validation | Implemented and Verified | Cycle detection, parent order and trigger checks |
| Backend branches, parallel batches and merge | Implemented and Verified | Unit tests and recorded alternate path |
| Math, Map, Text, Validate, Store, Log, Split, Aggregate | Implemented and Verified | End-to-end local graphs, array summing and invalid leads |
| Date, Set, Switch, Filter and Respond | Implemented but Not Fully Verified | Additional edge cases and waiting webhook response tests needed |
| Queue, cancellation, recovery and deadlines | Implemented and Verified | Queued jobs resume. Uncertain work marked interrupted. Cooperative timeout |
| Schedule activation and overdue interval | Implemented and Verified | Browser activation and forced past-due DB time across restart |
| Calendar cron | Implemented but Not Fully Verified | Parser integrated. No multi-day observation |
| Webhook | Implemented and Verified | Local secret, invalid request and duplicate event checks |
| History and live logs | Implemented and Verified | Polling, step details and persisted history |
| Dashboard | Implemented but Not Fully Verified | Real aggregates and recent trend. No long-range analysis |
| Vault and redaction | Implemented but Not Fully Verified | Ciphertext and owner separation tested. Provider round-trip outstanding |
| Credential connection tester | Not Implemented | No dedicated verify button |
| HTTP and GitHub | Partially Implemented | Allowlist, DNS checks and limits. Live outbound calls failed here. Fixed targets and limited headers |
| Templates | Partially Implemented | 17 definitions validated, 17 JSON examples. External cases pending |
| Lead management | Partially Implemented | Browser form, local webhook and record verified. Sheets and SMTP pending |
| Price alert | Partially Implemented | Fixture verified mapping, threshold and inbox dispatch. Coinbase and Telegram unverified |
| Uptime | Implemented and Verified | Local controlled endpoints, timeouts and retry counts. Internal failure inbox only |
| SMTP, Telegram and Sheets | Implemented but Not Fully Verified | Disabled by default. No credentials, delivery, or receipt verification |
| Guest sandbox on local server | Implemented and Verified | Browser guest journey uses the real worker |
| Public HTTPS sandbox | Blocked | No authorized, persistent, zero-cost host verified |
| Rule assistant | Partially Implemented | Keyword presets and graph outline. No AI or comprehensive diagnosis |
| Database and versioned JSON API | Partially Implemented | Owner isolation, indexes, caps and OpenAPI route outline. No paginated API or complete audit trail |
| Responsive layouts | Implemented and Verified | Chromium screenshots and width checks at 1440, 820 and 390 px. No physical iPhone test |
| Security review | Partially Implemented | Focused local code review and automated policy tests. No production certification |
| Windows launcher | Implemented but Not Fully Verified | Script provided. No Windows execution environment |
| Performance | Partially Implemented | Engine-only Linux benchmark. No i3 measurements |
| Documentation and interview kit | Implemented and Verified | README, API, examples, 40 questions, scripts and resume copy included |

## Security review

The application is intended for a trusted local operator. Use a separate clean guest-only instance for any public evaluation. Keep owner mode on loopback. The API uses parameterized SQLite statements, an HttpOnly SameSite cookie, a required custom header for browser changes, no cross-origin permission, CSP and a static file allowlist. Guest access expires after an hour. Public mode sets Secure cookies. Fixed-window counters reset on restart and share a proxy address. Limit traffic and body sizes at the reverse proxy too. Do not expose a development instance.

Untrusted graphs have node, edge, payload and execution limits. Guest caps are 12 nodes, 15 run requests per minute, one executing per owner and 10 seconds requested runtime. Abort handling is cooperative. DNS resolution and SMTP may outlive a deadline. A completed external side effect cannot be undone. Inspect receipts before replay. Public API reads are limited to exact targets. Use only operator-controlled API_URL destinations. Authorized integrations share the operator’s configured recipient or sheet. Never open private registration to third parties.

Vault secrets use AES-GCM. Alias names are visible. Only credentials stored in the vault receive this protection. Graphs, exports, input snapshots and records are plaintext. Key-name masking in logs is best effort. Treat all database backups as sensitive. Webhook event deduplication expires with job retention. Activation secrets are bearer secrets. No signed timestamps. Do not use real personal data for demos. No unrestricted expressions or user scripts.

## Test and performance report

See tests.txt for the 28 local checks. The Chromium script separately passed guest execution and export, lead submission and record inspection, login and schedule creation, and viewport width assertions. It ran with an isolated SQLite file and a headless browser. No live email, message or Sheets write was attempted. Coinbase and GitHub reads returned adapter errors. The price fixture only tests application logic.

See benchmark.txt for measured wall time and peak process RSS over 10,000 four-node decisions. This is a Linux container microbenchmark with no SQLite writes, networking, browser, competing users or queue polling. It cannot establish hosted throughput or Windows latency.

## Next checkpoint

Verify the launcher on Windows. Test approved provider credentials with private test recipients, confirm Coinbase availability and add provider-specific receipts and credential checks. Expand UI, cron, redaction and resource-limit coverage. Before any public release, verify hosting persistence, abuse controls, browser isolation, HTTPS and guest expiry on the deployed URL. Never repurpose a real local workspace for public access.
