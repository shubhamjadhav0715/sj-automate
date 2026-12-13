# SJ Automate | Interview field guide

**[Open the deployed studio](https://sj-automate-studio.sincerenorth256.chatgpt.site/?demo)**. Explain which edition you are showing. The public Worker runs a shared DAG engine during the request, persists snapshots in D1 and has no persistent scheduling or messaging. Queue recovery and cron are local Node features. The hosted monitor uses controlled status fixtures.

## Five-minute live demo

| Time | Explain and demonstrate |
|---|---|
| 0:00–0:30 | A small business receives enquiries. Someone checks the fields, copies the details and decides whether to notify a colleague. Each handoff can lose data. |
| 0:30–1:00 | Open Try Live Demo. Explain that each visitor has a temporary session and the same Node.js runner as a local account. |
| 1:00–2:00 | Open New. Click Manual and Math. Select Manual, Connect, then Math. Name the graph Double quantity. Set by to 2 and input to {"value":12}. |
| 2:00–3:00 | Save, run and expand Math. Show 24. Change the multiplier to 3 and run again. Ask the interviewer to choose a third input. |
| 3:00–4:00 | Inspect both runs and durations. Export JSON. Open Conditional decision to show true and skipped paths. |
| 4:00–5:00 | Explain the ready layers, SQLite queue and session-scoped queries. Show what happens on restart. Describe the limits of one writer and why a multi-host version would need durable leases. |

## Longer demo

Allow four minutes per exercise. Rehearse locally with the network disconnected for the first and third exercises. Do not show the vault or a real customer record.

1. Select Lead management · sandbox. Run with an invalid email. Expand Validate and confirm no Store executed. Submit a synthetic valid enquiry, then find its job ID in Overview. Explain how the registered webhook uses a separate secret. Sheets and SMTP need authorized tests.
2. Select Live crypto alert · inbox. Show the Coinbase URL and threshold. If connected, inspect the HTTP source, timestamp and amount. Set the threshold above and below the returned amount and rerun. Explain cooldown. If unavailable show the failed HTTP attempt and the controlled mapping test in system.test.js. Never call the fixture a live quote.
3. Select Website uptime monitor. Run healthy, failing, then timeout. Inspect status 200, 503 and null respectively, attempt count and measured time. Compare Overview with the execution outcome. A successful alert workflow can report an unhealthy endpoint.

## Source walkthrough

Read catalog.js first. A workflow is an object containing a name, sample input, nodes and edges. An edge like ["2","3","true"] connects node 2 to node 3 if the parent emits true. Follow act in ui.js from Run to api. In server.js queue validates the graph and inserts a job. The timer chooses work for an idle owner. Follow worker into execute in engine.js. Read layers with a pencil and cross off nodes whose parents have finished. Follow the action switch for Math. Look at store.js for SQLite access and network.js for the external boundary. Finally read browser.py and repeat the same actions yourself.

**Practice** Add a divide-by-zero assertion to core.test.js. Change one threshold and predict the skipped branch. Add a lowercase name template using Text and check the export. Create a merge after both outcomes and verify that its input contains only one item. Add a new pure node first in defaults, then in action, then in a test. Restart during Delay using a disposable database and explain the state change.

## Forty technical questions and answers

1. **What problem does this solve?** It turns repeated data handling into a graph users can edit and inspect.
2. **Why a graph?** A list cannot express forks and joins directly.
3. **What is a DAG?** A directed graph with no path back to the same node.
4. **Why reject cycles?** Repeated traversal could keep executing actions indefinitely.
5. **What is a topological order?** Every dependency appears before its consumer.
6. **How are ready nodes found?** Filter the remaining IDs for nodes with no remaining predecessor.
7. **What is the cost?** Repeated scans cost up to O(V²E + V²) here. An adjacency list and indegree queue could achieve O(V+E).
8. **How is a cycle detected?** Nodes remain but the ready set is empty.
9. **Why one trigger?** A single source makes input ownership and the start event unambiguous.
10. **How does If work?** It records a string branch label. Only matching outgoing edges carry data.
11. **What about a skipped branch?** It contributes no input. A node without a live parent is skipped unless it is the trigger.
12. **How does Merge behave?** It waits for the entire upstream layer and collects live parents in edge order.
13. **Where is concurrency limited?** Four siblings per batch, three active jobs globally and one running job per owner.
14. **Why allSettled?** It lets started siblings finish before a layer failure ends the workflow.
15. **Is the graph transactional?** No. A stored record can survive a later notification failure.
16. **How does cancellation work?** Abort signals interrupt supported operations. A sent message cannot be recalled.
17. **What gets retried?** GET and controlled monitor checks, with at most two retries.
18. **What is backoff?** The first delay is 150 ms and the second 300 ms to reduce repeated pressure.
19. **How does a job survive restart?** The queued graph and state are SQLite rows.
20. **Why mark running work interrupted?** The process might have died just after sending something. Blind replay could duplicate it.
21. **What prevents duplicate submissions?** The owner and idempotency key are unique while the job is retained.
22. **Can this promise exactly-once delivery?** No. A provider receipt or provider-supported idempotency would be needed.
23. **How is time handled?** Epoch timestamps for storage and Asia/Kolkata for cron and displayed history.
24. **What happens after sleep?** One overdue job is queued. Missed intervals are coalesced.
25. **How are passwords stored?** Scrypt derives a digest using a random per-account ID as the salt.
26. **Why hash session tokens?** A database reader cannot directly replay the stored digest as a cookie.
27. **How is access checked?** The server looks up the session and binds queries to that owner.
28. **What is a guest?** A temporary user whose rows expire and who cannot activate jobs or send private messages.
29. **How are credentials protected?** AES-256-GCM encrypts values with a random IV and binds owner and alias as authenticated data.
30. **Where is the key?** The process environment, usually loaded from a private .env file.
31. **How does webhook authentication differ?** A per-activation secret routes an event without a browser cookie.
32. **What blocks arbitrary destinations?** Exact URL rules, public IPv4 checks, address pinning and refusal to follow redirects.
33. **Can users run code?** Mapping reads own properties. There is no user script evaluator.
34. **Why SQLite WAL?** One machine can keep persistent jobs without installing a database daemon.
35. **Which indexes matter?** State and creation time select work. Owner and time select history.
36. **How do live logs work?** The worker updates a JSON log. The browser polls during a run every 250 ms.
37. **What is the success rate?** Successful runs divided by retained runs with recorded duration. Endpoint uptime has a separate denominator.
38. **How did you test external failures?** Controlled endpoints return a real HTTP error or delay. The price test injects a known response.
39. **What limits scaling?** A single process owns concurrency and a SQLite writer. Multiple servers would need atomic claims, leases and shared storage.
40. **What would you improve first?** Add provider-level delivery receipts, stronger secret scoping and a verified hosted deployment before opening registration.

## ATS resume copy

**SJ Automate — Visual Workflow Automation Platform** | JavaScript, Node.js, SQLite, REST, SVG, Playwright, GitHub Actions  
https://github.com/shubhamjadhav0715/sj-automate

- Built a drag-and-drop workflow editor with branch routing, version snapshots and JSON import/export.
- Implemented a backend DAG executor with bounded parallelism, timeouts, cancellation and exponential retry delays.
- Persisted jobs, execution traces and scheduled triggers in SQLite with owner-scoped access and duplicate event handling.
- Protected local credentials with AES-256-GCM and restricted guest sessions to approved actions.
- Tested branching, restart recovery, webhook authentication and browser workflows using Node’s test runner and Playwright.

Pair with **SJ InvestPro — Personal financial research dashboard**. Describe the locally verified Upstox sync and historical backfill separately. Keep private data, broker tokens and investment performance claims out of the resume.

**Portfolio card**  
SJ Automate lets you build an automation visually, run it on a real Node.js worker and inspect each step. Try a customer enquiry, conditional calculation or controlled outage. [View source and local demo instructions](https://github.com/shubhamjadhav0715/sj-automate). [Live demo](https://sj-automate-studio.sincerenorth256.chatgpt.site/?demo)
