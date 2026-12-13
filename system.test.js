import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as sleep } from "node:timers/promises";
import { flow, templates } from "./catalog.js";
import { allowed } from "./network.js";
import { execute } from "./engine.js";
let proc, dir, db, guest, owner;
let key = randomBytes(32).toString("hex");
async function start() {
  proc = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: "8877",
      DB: db,
      ALLOW_SEND: "no",
      NODE_ENV: "test",
      VAULT_KEY: key,
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await once(proc.stdout, "data");
}
async function stop() {
  proc.kill();
  await once(proc, "exit");
}
function client() {
  let cookie = "";
  return async (op, b = {}, expected = 200, extra = {}) => {
    let res = await fetch("http://127.0.0.1:8877/api/v1/" + op, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-sj": "1",
        cookie,
        ...extra,
      },
      body: JSON.stringify(b),
    });
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    let data = await res.json();
    assert.equal(res.status, expected, op + JSON.stringify(data).slice(0, 100));
    return data;
  };
}
async function wait(c, job) {
  for (let i = 0; i < 120; i++) {
    let r = await c("inspect", { job });
    if (!["queued", "running"].includes(r.state)) return r;
    await sleep(45);
  }
  throw Error("run stalled");
}
async function run(f, c = owner) {
  return wait(c, (await c("run", { key: randomUUID(), f })).job);
}
test.before(async () => {
  dir = mkdtempSync(join(tmpdir(), "sj-"));
  db = join(dir, "test.db");
  await start();
  guest = client();
  owner = client();
  await guest("guest");
  await owner("register", { name: "Tester", password: randomUUID() });
});
test.after(async () => {
  await stop();
  rmSync(dir, { recursive: true });
});
test("deny unauthenticated and guest writes", async () => {
  await client()("state", {}, 401);
  await guest("activate", { f: templates[4] }, 400);
  await guest("secret", { name: "foo", value: "x" }, 400);
  await guest("run", { key: "x", f: templates[12] }, 400);
});
test("session ownership, idempotency, log masking", async () => {
  let b = {
      key: randomUUID(),
      f: flow("sample", ["Manual", "Log"], { password: "example" }),
    },
    j = await guest("run", b);
  assert.deepEqual(j, await guest("run", b));
  await owner("inspect", j, 400);
  assert.equal((await wait(guest, j.job)).logs[0].output.password, "••••");
});
test("encrypted storage and alias isolation", async () => {
  let value = randomUUID();
  await owner("secret", { name: "demo", value });
  assert(!JSON.stringify(await owner("state")).includes(value));
  assert(!JSON.stringify(await guest("state")).includes("demo"));
  let store = new DatabaseSync(db);
  assert(
    !store
      .prepare("select v from docs where k='secret'")
      .get()
      .v.includes(value),
  );
  store.close();
});
test("destination policy", () => {
  for (let url of [
    "http://localhost",
    "https://127.0.0.1",
    "https://example.org",
  ])
    assert.throws(() => allowed(url, true));
});
for (let i of [0, 1, 2, 4, 5, 8, 9, 10, 11].slice(0, -1))
  test(templates[i].name, async () =>
    assert.equal((await run(templates[i])).state, "success"),
  );
test("alternate branch", async () =>
  assert.equal(
    (await run({ ...templates[0], input: { value: 0 } })).logs[2].status,
    "skipped",
  ));
test("invalid lead", async () =>
  assert.equal((await run({ ...templates[5], input: {} })).state, "failed"));
test("controlled fail and timeout", async () => {
  for (let target of ["failing", "timeout"]) {
    let f = structuredClone(templates[4]);
    f.nodes[1].c.target = target;
    let { logs } = await run(f);
    assert.equal(logs[1].attempts, 2);
    assert.equal(logs[1].output.status, target === "failing" ? 503 : null);
    assert.equal(logs.at(-1).status, "done");
  }
});
test("aggregate array", async () =>
  assert.equal(
    (
      await run(
        flow("sum", ["Manual", "Split", "Aggregate"], { items: [2, 3] }),
      )
    ).logs.at(-1).output.total,
    5,
  ));
test("webhook authorization and replay", async () => {
  let { hook } = await owner("activate", { f: templates[5] }),
    b = { key: randomUUID(), input: templates[5].input };
  let c = client();
  await c("hook", b, 400);
  let j = await c("hook", b, 202, { "x-hook": hook });
  assert.deepEqual(await c("hook", b, 202, { "x-hook": hook }), j);
  assert.equal((await wait(owner, j.job)).state, "success");
});
test("cancel running step", async () => {
  let j = await owner("run", {
    key: randomUUID(),
    f: flow("stop", ["Manual", ["Delay", { ms: 3000 }]]),
  });
  await sleep(180);
  await owner("cancel", j);
  assert.equal((await wait(owner, j.job)).state, "cancelled");
});
test("queue and due schedule survive restart, uncertain jobs stop", async () => {
  await owner("activate", { f: templates[4] });
  let a = await owner("run", {
    key: randomUUID(),
    f: flow("stop", ["Manual", ["Delay", { ms: 3000 }]]),
  });
  let b = await owner("run", { key: randomUUID(), f: templates[1] });
  await sleep(250);
  await stop();
  let con = new DatabaseSync(db);
  con.exec(
    "update docs set v=json_set(v,'$.next',1) where k='live' and json_extract(v,'$.next') is not null",
  );
  con.close();
  await start();
  assert.equal((await wait(owner, a.job)).state, "interrupted");
  assert.equal((await wait(owner, b.job)).state, "success");
  await sleep(1400);
  let state = await owner("state");
  assert.equal(state.jobs[0].name, templates[4].name);
  assert.equal(state.jobs[0].state, "success");
});
test("guest rate cap", async () => {
  let c = client();
  await c("guest");
  for (let i = 0; i < 15; i++) await c("run", {}, 400);
  await c("run", {}, 429);
});
test("controlled price mapping, condition and inbox", async () => {
  let messages = 0;
  let logs = await execute(
    templates[6],
    (type) => {
      if (type === "HTTP") return { body: { data: { amount: "50100" } } };
      if (type === "Inbox") messages++;
      return {};
    },
    () => {},
    new AbortController().signal,
    true,
  );
  assert.equal(messages, 1);
  assert.equal(logs[3].branch, "true");
});
