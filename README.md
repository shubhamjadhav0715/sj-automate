# SJ Automate

**Automate Anything. Build Without Limits.**  
Shubham Jadhav · [Source](https://github.com/shubhamjadhav0715/sj-automate) · [Interview & resume](INTERVIEW.md) · [Release audit](STATUS.md) · [API](openapi.json)

A visual workflow builder for routing enquiries, transforming JSON and testing incident alerts. The browser draws the graph. A Node.js worker executes each step and saves results in SQLite. [Public website](https://sj-automate-studio.sincerenorth256.chatgpt.site/) · [Open a guest workspace](https://sj-automate-studio.sincerenorth256.chatgpt.site/?demo) · [Production checks](PRODUCTION.md)

The public edition runs on Cloudflare Workers and D1. No installation required. Runs are on demand and outbound messages are disabled. Register with a demo-only username and unique password to reopen a saved workflow after signing out. Use synthetic data only.

![Studio showing a completed branch](desktop.png)

[Landing](landing.png) · [Tablet](tablet.png) · [Mobile](mobile.png)

## Optional local edition

1. Install Node.js 24 with npm. Extract the complete release into a writable folder. Windows users can double-click **Start-SJ-Automate.cmd**. First install needs internet for npm. The launcher generates a local vault key only when .env is absent.
2. On other systems use the commands below from the project root. The app works without a vault key except for credentials. Use a private .env and back it up separately from any shared files.
3. Open http://127.0.0.1:8766/ and click **Try Live Demo**. Choose Conditional decision, change the input value to 20 and run. Expand Math to see 40. Try 2 and inspect the skipped Math branch. Tools exports JSON.
4. For a persistent account, log out and register locally with a username and a password of at least ten characters. Choose Website uptime monitor, set the target to failing and run. Save creates a version. Tools → Activate snapshot starts polling every five minutes. Overview deactivates the saved schedule. Editing a draft does not change the active snapshot until activated again.

```sh
npm ci --ignore-scripts
npm test
npm start
```

For updates, stop Node, back up the entire data directory and .env, and replace only application files. Keep the same working directory. Never start two workers against this database. The laptop must remain awake. If a port is busy, close the other instance. For an alternate PORT open the corresponding address manually.

## Building a flow

Use New. Add exactly one trigger. Click or drag an action into the dotted canvas. Select its parent, click Connect and then the child. If expects true or false, Switch expects the matching string. Select an edge label in the right panel to disconnect. Pan on blank space. Arrange places downstream steps in columns. Ctrl/Cmd with S saves, K searches, C and V copy a selected node, Z and Y undo and redo. Drafts autosave by name after 800 ms. Give copies unique names. Import validated graphs through Tools. See the numbered [examples](examples) in template order.

- Set and Map accept literal values and dollar-prefixed own-property paths like $body.data.amount. Math accepts +, -, * and /. If and Filter accept >, < or =. Switch uses exact string matches. Filter drops a whole item. Split extracts an array, Aggregate sums its numeric field. There is no automatic loop over items.
- Monitor targets healthy, failing and timeout call local controlled HTTP endpoints. Default timeout is 450 ms. Failure branches can complete successfully. Monitor uptime counts final sampled outcomes for each controlled target, not the availability of an outside service.
- Clock schedules use five-field cron in Asia/Kolkata. Intervals use whole minutes from activation. One overdue run is queued on wake, then next due time is calculated from now. Guest schedules execute on demand only.
- Registered users can activate a Webhook graph. Copy its one-time secret, then POST JSON to /api/v1/hook with X-Hook set to that value, a unique key of at least 12 characters and input. Set wait to true for up to five seconds to get a completed Respond output. Otherwise expect HTTP 202. Deactivating revokes the key. Duplicate event keys return the same job while retained. The sandbox form posts directly to /api/v1/enquiry with the session cookie.
- Runs shows logged steps. Open a snapshot to review before replay. Check external receipts first. A repeated run can repeat completed side effects.

## Architecture

```mermaid
flowchart TD
  A[Browser editor] --> B[HTTP session API]
  C[Authenticated webhook] --> B
  B --> D[(SQLite jobs)]
  E[IST scheduler] --> D
  D --> F[Single worker pool]
  F --> G[DAG executor]
  G --> H[Approved adapters]
  G --> I[Step logs]
  I --> A
```

```mermaid
erDiagram
 USERS ||--o{ SESSIONS : authenticates
 USERS ||--o{ DOCS : owns
 USERS ||--o{ JOBS : queues
 USERS { string u PK
 string name UK
 blob hash
 int expires }
 SESSIONS { string token PK
 string u FK
 int until }
 DOCS { string u FK
 string k
 string id
 int at
 json v }
 JOBS { string id PK
 string u FK
 string key
 json f
 json logs
 string state
 int ms }
```

Node 24 provides SQLite, crypto and HTTP. Native browser modules and SVG keep installation small and avoid a frontend build service. SQLite WAL replaces separate MongoDB and Redis processes for one laptop. This choice limits horizontal scaling. The docs key is (owner, kind, id). Kinds include flow, version, live, cool, secret, profile, Store, Inbox and audit. Each graph embeds nodes, edges and sample input. Jobs snapshot the graph and step logs together. Templates are versioned in catalog.js. The queue index orders by state and time. A unique owner and event key prevents duplicate inserts. Account rows have no expiry. Guests expire after an hour with minute cleanup. Up to 100 recent documents per kind per owner are retained. Jobs expire after 30 days or approximately 100 finished runs. Deletion cascades to dependent rows.

## Integration setup

All private actions require a trusted local operator. No service credentials are bundled. Never put secrets in sample data, request bodies, headers, query strings or a workflow file. Keep defaults disabled until you own the accounts, control the recipient and have reviewed every enabled graph.

1. For manual setup copy .env.example to .env. Generate a key locally with the command below and put the result in VAULT_KEY. Restart, sign in and open the username menu. Store aliases there. Losing the key makes the vault unreadable.
2. Gmail SMTP uses implicit TLS on port 465. Set SMTP_USER, set TEST_TO to your approved test mailbox and store a compatible app password under smtp. Email sends JSON to that fixed address. It does not email submitted customers.
3. Google Sheets requires a Sheets write-scoped OAuth access token under google and SHEET_ID of an authorized test sheet. Rows append a timestamp and JSON as RAW. Replace expired tokens manually.
4. Telegram uses a bot token under bot and an approved CHAT_ID. Enable ALLOW_SEND=yes only after checking all recipient settings. Restart. Each send is a real action. Cooldown is scoped to workflow name, channel and credential. Failed attempts also consume the cooldown.
5. Public HTTP uses the Coinbase BTC-USD spot endpoint. The GitHub node reads the latest public commit. Guests can only read this project. An operator may set API_URL to one exact trusted HTTPS endpoint. Private HTTP supports GET, POST, PUT, PATCH, DELETE, query fields, a static JSON body, Accept, X-Client and X-Request-ID. Reference a vault alias starting with api- and choose Bearer or key for X-API-Key. Authenticated response bodies are intentionally omitted. No redirects or arbitrary destinations.
6. Start with the internal inbox template. Confirm source, time and price in the HTTP log before considering Telegram. Never treat a failed fetch as a price. No trading functions exist.

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Local server testing and alternative hosting

Run npm test from a clean install. Run node bench.js for CPU-only timing. Browser tests require Python Playwright and a Chromium executable. Set CHROMIUM to its path and run python browser.py. The test creates a temporary DB and rewrites the four screenshot files.

For a hosted guest-only install use a free, already authorized VM with a persistent volume. Verify account quotas first. Install Node 24, run npm ci --ignore-scripts --omit=dev, set NODE_ENV=production and start npm start under a single supervised unprivileged process with a persistent working directory. Keep port 8766 loopback-only. Proxy an HTTPS hostname to 127.0.0.1:8766 using Caddy or another TLS reverse proxy. Limit requests at the proxy, cap disk space, omit all private keys and use a fresh database. Check HTTPS, cookies, guest expiry, server restart, rate limits and a real workflow before sharing. Production mode disables registration, sign-in, activation and external hooks. Existing local databases must never be published. The root page is the guest entry point. The separate hosted adapter in hosted/ supports registration and does not require this VM configuration.

[Render free restrictions](https://render.com/docs/free) exclude persistent disks. [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) requires account eligibility and capacity and idle instances can be reclaimed. No VM or billing account was provisioned. Static hosting alone cannot run this worker.
