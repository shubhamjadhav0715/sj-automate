# SJ Automate · Public deployment verification

13 December 2026 · [Website](https://sj-automate-studio.sincerenorth256.chatgpt.site/) · [Recruiter sandbox](https://sj-automate-studio.sincerenorth256.chatgpt.site/?demo)

Cloudflare Workers serves the frontend and executes graphs with the same engine as the local edition. Cloudflare D1 stores account and guest data independently of the laptop. The published release is on demand. A first request can take longer. A server-side execution lock expires after 16 seconds. Check Runs before resubmitting. No paid infrastructure, custom domain or background scheduler was activated.

## Checks against the public HTTPS origin

- A fresh Chromium session reached the landing page and direct demo with no account or local app. The branch workflow converted 20 to 40 and skipped the other path. History reopened the completed run.
- A synthetic account registered, created a Manual to Math graph in the editor, changed the multiplier to three, saved and ran it. The output was 36. After logout and a fresh login, the saved graph opened and ran again.
- Desktop 1440 × 950, tablet 820 × 1180 and mobile 390 × 844 passed document-width checks. These are browser viewports, not physical devices.
- A fresh 390 px direct demo session transformed a name to uppercase, downloaded workflow JSON, reset the workspace and verified an empty run history.
- The Worker read the Coinbase BTC-USD spot endpoint and mapped the source, response amount and retrieval timestamp. The screenshot records the response at 2026-12-13T15:49:18.137Z. A separate threshold of zero exercised the internal alert inbox.
- All 12 credential-free templates completed on the deployed server. The controlled uptime example uses a timed status fixture. The local edition also has HTTP test endpoints. GitHub activity supports the project's public Atom feed when the REST service rejects or throttles reads.
- The thirteenth run inside a minute returned HTTP 429. A different guest could not inspect the first guest's run. Attempting an email action was rejected before delivery.
- The deployed browser tests are in production.py and production/template_checks.py. Screenshots were taken from the live origin before the final GitHub feed fallback change. Template tests were repeated after the change.
- [Windows and Linux verification](https://github.com/shubhamjadhav0715/sj-automate/actions/runs/49129329976) also covered the local launcher, guest entry and backend tests.

## Evidence

[Landing page](production/landing.png) · [Templates](production/templates.png) · [Account overview](production/overview.png) · [Desktop](production/desktop.png) · [Tablet](production/tablet.png) · [Mobile](production/mobile.png) · [Price response](production/crypto.png)

## Limits

The hosted sandbox supports a maximum of 12 nodes per workflow. Guest sessions expire after an hour. Use synthetic inputs. Only registered workspaces persist across sign-ins within the retention caps. The session cookie is Secure, HttpOnly and SameSite Strict. The hosted environment restricts external requests to approved public reads. Google Sheets, SMTP and Telegram delivery remain unverified and disabled here. Timed triggers execute on demand. No always-on scheduling, delivery guarantee, physical mobile certification, uptime guarantee or independent security certification is claimed. Free service quotas and third-party availability apply. See [implementation notes](hosted/DEPLOYMENT.md).
