import { defaults } from "./catalog.js";
import { setTimeout as sleep } from "node:timers/promises";
import http from "node:http";
import { readFileSync } from "node:fs";
import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { CronExpressionParser } from "cron-parser";
import { run, all, one, id, put, read, vault, hash } from "./store.js";
import { check, layers, execute } from "./engine.js";
import { external } from "./network.js";
const env = process.env,
  prod = env.NODE_ENV === "production",
  port = Number(env.PORT || 8766),
  now = Date.now;
const active = new Map(),
  rates = new Map();
function limit(key, n) {
  let cnt = (rates.get(key) || 0) + 1;
  rates.set(key, cnt);
  check(cnt <= n, "Rate limit exceeded");
}
function clean() {
  run("DELETE FROM sessions WHERE until<?", now());
  run("DELETE FROM users WHERE expires<?", now());
  run(
    "DELETE FROM jobs WHERE at<? AND state NOT IN ('queued','running')",
    now() - 30 * 86400000,
  );
}
clean();
setInterval(() => {
  rates.clear();
  clean();
}, 60000);
run("UPDATE jobs SET state='interrupted' WHERE state='running'");
function queue(u, f, key, guest) {
  layers(f, guest);
  check(
    f.deadline === undefined || Number.isFinite(f.deadline),
    "Invalid deadline",
  );
  check(typeof f.name === "string" && f.name.length <= 70, "Invalid name");
  check(JSON.stringify(f).length <= 32000, "Flow too large");
  let prior = one("SELECT id FROM jobs WHERE u=? AND key=?", u, key);
  if (prior) return prior.id;
  check(
    one(
      "SELECT count(*) n FROM jobs WHERE u=? AND state IN ('queued','running')",
      u,
    ).n < 3,
    "Queue busy",
  );
  let i = id();
  run(
    "INSERT INTO jobs VALUES(?,?,?,?,'queued',?,'[]',null)",
    i,
    u,
    key,
    now(),
    JSON.stringify(f),
  );
  run(
    "DELETE FROM jobs WHERE id IN (SELECT id FROM jobs WHERE u=? AND state NOT IN ('queued','running') ORDER BY at DESC LIMIT -1 OFFSET 100)",
    u,
  );
  return i;
}
async function worker({ u, id: i, f, expires }) {
  let t = now(),
    ctrl = new AbortController(),
    guest = !!expires;
  active.set(i, { u, ctrl });
  run("UPDATE jobs SET state='running' WHERE id=?", i);
  f = JSON.parse(f);
  let signal = AbortSignal.any([
    ctrl.signal,
    AbortSignal.timeout(
      Math.max(
        300,
        Math.min(guest ? 10000 : 30000, parseInt(f.deadline) || 10000),
      ),
    ),
  ]);
  let state = "success";
  try {
    await execute(
      f,
      async (type, c, d, s) => {
        s.throwIfAborted();
        if (type === "Report")
          return {
            asOf: new Date().toISOString(),
            pastDay: all(
              "SELECT state,count(*) count FROM jobs WHERE u=? AND at>=? AND ms IS NOT NULL GROUP BY state",
              u,
              now() - 86400000,
            ),
            retainedRecords: one(
              "SELECT count(*) n FROM docs WHERE k='Store' AND u=?",
              u,
            ).n,
          };
        if (["Inbox", "Telegram"].includes(type) && Number(c.cooldown) > 0) {
          let key = hash(JSON.stringify([f.name, type, c.credential]));
          if (now() - (read(u, "cool", key) || 0) < c.cooldown * 1000)
            return { suppressed: true };
          put(u, "cool", key, now());
        }
        if (["Store", "Inbox"].includes(type)) {
          put(u, type, id(), { job: i, data: d });
          return d;
        }
        return external(type, c, d, s, guest, (k) => vault(u, k));
      },
      (logs) =>
        run(
          "UPDATE jobs SET logs=? WHERE id=?",
          JSON.stringify(logs, (k, v) =>
            /password|authorization|secret|token|api.?key|cookie/i.test(k)
              ? "••••"
              : v,
          ),
          i,
        ),
      signal,
      guest,
    );
  } catch {
    state = ctrl.signal.aborted
      ? "cancelled"
      : signal.aborted
        ? "timeout"
        : "failed";
  } finally {
    run("UPDATE jobs SET state=?,ms=? WHERE id=?", state, now() - t, i);
    active.delete(i);
    console.log(JSON.stringify({ job: i, state, ms: now() - t }));
  }
}
setInterval(() => {
  if (active.size >= 3) return;
  let j = all(
    "SELECT jobs.*,expires FROM jobs JOIN users USING(u) WHERE state='queued' ORDER BY at LIMIT 30",
  ).find((j) => ![...active.values()].some((a) => a.u === j.u));
  if (j) worker(j);
}, 80);
function next(f) {
  let { type, c } = layers(f)[0][0];
  if (type === "Interval") {
    check(
      Number.isInteger(c.minutes) && c.minutes >= 1 && c.minutes <= 43200,
      "Use 1–43200 minutes",
    );
    return now() + 60000 * c.minutes;
  }
  if (type === "Schedule") {
    check(
      typeof c.cron === "string" && c.cron.trim().split(/\s+/).length === 5,
      "Use five cron fields",
    );
    return CronExpressionParser.parse(c.cron, { tz: "Asia/Kolkata" })
      .next()
      .getTime();
  }
  check(type === "Webhook", "Select Schedule, Interval or Webhook");
  return null;
}
if (!prod)
  setInterval(() => {
    for (let { u, id: i, v } of all(
      "SELECT * FROM docs WHERE k='live' AND json_extract(v,'$.next')<=?",
      now(),
    )) {
      let { f, next: due } = JSON.parse(v);
      try {
        queue(u, f, i + due, false);
        put(u, "live", i, { f, next: next(f) });
      } catch {}
    }
  }, 1000);
function guard(x, depth = 0) {
  check(depth < 18);
  if (x && typeof x === "object")
    for (let [k, v] of Object.entries(x)) {
      check(!["__proto__", "prototype", "constructor"].includes(k));
      guard(v, depth + 1);
    }
}
const server = http.createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
  );
  function send(v, status = 200) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(v));
  }
  try {
    let path = req.url.split("?")[0],
      ip = req.socket.remoteAddress;
    if (prod && path === "/")
      return res
        .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
        .end(
          readFileSync("index.html", "utf8").replace(
            "<body>",
            '<body data-public="yes">',
          ),
        );
    if (!prod)
      check(
        ["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host),
      );
    if (
      ["/", "/ui.js", "/style.css", "/catalog.js", "/README.md"].includes(path)
    ) {
      res.setHeader(
        "Content-Type",
        (path === "/"
          ? "text/html"
          : path.endsWith("css")
            ? "text/css"
            : path.endsWith("md")
              ? "text/plain"
              : "text/javascript") + "; charset=utf-8",
      );
      return res.end(readFileSync(path === "/" ? "index.html" : path.slice(1)));
    }
    if (
      ["/control/healthy", "/control/failing", "/control/timeout"].includes(
        path,
      )
    )
      return setTimeout(
        () => send({}, path.endsWith("failing") ? 503 : 200),
        path.endsWith("timeout") ? 1800 : 5,
      );
    check(
      req.method === "POST" &&
        req.headers["content-type"] === "application/json" &&
        path.startsWith("/api/v1/"),
    );
    limit(ip, 600);
    let raw = "";
    req.setEncoding("utf8");
    for await (let part of req) {
      raw += part;
      check(raw.length < 40000);
    }
    let b = JSON.parse(raw);
    guard(b);
    let { name, password, f, key, job } = b,
      op = path.slice(8);
    if (op === "hook" && !prod) {
      limit(ip + "hooks", 30);
      let row = one(
        "SELECT * FROM docs WHERE k='live' AND id=?",
        hash(String(req.headers["x-hook"])),
      );
      check(
        row && typeof key === "string" && key.length >= 12,
        "Invalid webhook or event ID",
      );
      let live = JSON.parse(row.v);
      check(live.next === null);
      let jid = queue(
        row.u,
        { ...live.f, input: b.input },
        row.id + key,
        false,
      );
      if (b.wait === true) {
        for (let j = 0; j < 50; j++) {
          await sleep(100);
          let row = one("SELECT logs,state FROM jobs WHERE id=?", jid);
          if (!row || ["running", "queued"].includes(row.state)) continue;
          let response = JSON.parse(row.logs).find(
            (l) => l.type === "Respond" && l.status === "done",
          );
          return send({ job: jid, state: row.state, output: response?.output });
        }
      }
      return send({ job: jid }, 202);
    }
    check(req.headers["x-sj"] === "1");
    let token = hash(
      req.headers.cookie?.match(/(?:^|; )sj=([a-f0-9]{48})/)?.[1] || "",
    );
    let user = one(
      "SELECT users.* FROM sessions JOIN users USING(u) WHERE token=? AND until>?",
      token,
      now(),
    );
    if (["guest", "register", "login"].includes(op)) {
      limit(ip + "auth", 15);
      let u = id(),
        guest = op === "guest";
      if (guest)
        run(
          "INSERT INTO users VALUES(?,?,?,?)",
          u,
          "Guest-" + u,
          null,
          now() + 3600000,
        );
      else {
        check(
          !prod &&
            typeof name === "string" &&
            /^[\w.-]{3,40}$/.test(name) &&
            typeof password === "string" &&
            password.length >= 10 &&
            password.length <= 128,
          "Use a local username and 10+ character password",
        );
        let row = one("SELECT * FROM users WHERE name=?", name);
        let digest = await promisify(scrypt)(password, row?.u || u, 64);
        if (op === "register")
          run("INSERT INTO users VALUES(?,?,?,null)", u, name, digest);
        else {
          check(row?.hash && timingSafeEqual(row.hash, digest), "Login failed");
          u = row.u;
        }
      }
      let sid = id();
      run("DELETE FROM sessions WHERE token=?", token);
      run("INSERT INTO sessions VALUES(?,?,?)", hash(sid), u, now() + 3600000);
      res.setHeader(
        "Set-Cookie",
        "sj=" +
          sid +
          "; HttpOnly; SameSite=Strict; Path=/" +
          (prod ? "; Secure" : ""),
      );
      return send({ guest });
    }
    if (!user || (user.expires && user.expires <= now()))
      return send({ error: "Please sign in" }, 401);
    let { u, expires } = user,
      guest = !!expires;
    if (!guest)
      run("UPDATE sessions SET until=? WHERE token=?", now() + 3600000, token);
    check(!prod || guest);
    if (op === "logout") {
      run("DELETE FROM sessions WHERE token=?", token);
      if (guest) run("DELETE FROM users WHERE u=?", u);
      return send({});
    }
    if (op === "state") {
      let docs = all(
        "SELECT k,id,at,CASE WHEN k='secret' THEN null ELSE v END v FROM docs WHERE u=? AND k IN ('flow','live','secret','Inbox','Store','profile') ORDER BY at DESC",
        u,
      ).map((r) => ({ ...r, v: JSON.parse(r.v) }));
      let jobs = all(
        "SELECT id,at,state,ms,json_extract(f,'$.name') name FROM jobs WHERE u=? ORDER BY at DESC LIMIT 100",
        u,
      );
      let usage = all(
        "SELECT json_extract(l.value,'$.type') node,count(*) n FROM jobs j,json_each(j.logs) l WHERE j.u=? AND json_extract(l.value,'$.status')='done' GROUP BY node ORDER BY n DESC LIMIT 5",
        u,
      );
      let uptime = all(
        "SELECT json_extract(l.value,'$.output.target') target, count(*) n,sum(json_extract(l.value,'$.output.ok')) ok FROM jobs j,json_each(j.logs) l WHERE j.u=? AND json_extract(l.value,'$.type')='Monitor' AND json_extract(l.value,'$.status')='done' GROUP BY target",
        u,
      );
      return send({
        usage,
        uptime,
        name: guest ? "Guest" : user.name,
        guest,
        docs,
        jobs,
      });
    }
    if (op === "inspect" || op === "cancel") {
      let j = one("SELECT * FROM jobs WHERE u=? AND id=?", u, job);
      check(j, "Run unavailable");
      if (op === "cancel") {
        active.get(job)?.ctrl.abort();
        run(
          "UPDATE jobs SET state='cancelled' WHERE id=? AND state='queued'",
          job,
        );
      }
      return send({ state: j.state, ms: j.ms, logs: JSON.parse(j.logs) });
    }
    if (op === "snapshot") {
      let row = one("SELECT f FROM jobs WHERE id=? AND u=?", job, u);
      check(row);
      return send(JSON.parse(row.f));
    }
    if (op === "run" || op === "enquiry") {
      if (op === "enquiry") check(layers(f, guest)[0][0].type === "Webhook");
      limit(u, guest ? 15 : 60);
      check(typeof key === "string" && key.length <= 100);
      return send({ job: queue(u, f, key, guest) });
    }
    if (op === "validate") {
      layers(f, guest);
      return send({ ok: true });
    }
    if (op === "save" || op === "activate") {
      check(
        typeof f.name === "string" &&
          f.name.length > 0 &&
          f.name.length <= 70 &&
          Array.isArray(f.nodes) &&
          f.nodes.length <= 32 &&
          Array.isArray(f.edges) &&
          f.edges.length <= 64,
      );
      check(
        f.nodes.every(
          (n) =>
            typeof n.id === "string" &&
            /^\d{1,5}$/.test(n.id) &&
            Number.isFinite(n.x) &&
            Number.isFinite(n.y) &&
            Object.hasOwn(defaults, n.type) &&
            n.c &&
            typeof n.c === "object",
        ),
      );
      check(
        f.edges.every(
          (e) =>
            Array.isArray(e) &&
            e.length === 3 &&
            e.slice(0, 2).every((id) => f.nodes.some((n) => n.id === id)),
        ),
      );
      if (op === "activate")
        check(f.deadline === undefined || Number.isFinite(f.deadline));
      if (op === "save") {
        put(u, "flow", f.name, f);
        if (!b.auto) put(u, "version", id(), f);
        return send({});
      }
      check(!guest && !prod);
      let hook = id(),
        due = next(f);
      run(
        "DELETE FROM docs WHERE u=? AND k='live' AND json_extract(v,'$.f.name')=?",
        u,
        f.name,
      );
      put(u, "live", hash(hook), { f, next: due });
      return send({ hook: due === null ? hook : null });
    }
    if (op === "versions")
      return send(
        all(
          "SELECT at,v FROM docs WHERE u=? AND k='version' AND json_extract(v,'$.name')=? ORDER BY at DESC",
          u,
          name,
        ),
      );
    check(!guest && !prod);
    if (op === "profile") {
      check(typeof name === "string" && name.length <= 40);
      put(u, "profile", "display", name);
    } else if (op === "secret") {
      check(
        /^[\w-]{1,32}$/.test(name) &&
          typeof b.value === "string" &&
          b.value.length > 0,
      );
      vault(u, name, b.value);
    } else if (op === "delete") {
      check(["secret", "live", "flow"].includes(b.kind));
      run("DELETE FROM docs WHERE u=? AND k=? AND id=?", u, b.kind, name);
    } else throw Error("Unknown operation");
    put(u, "audit", id(), { op });
    send({});
  } catch (e) {
    let msg =
      e.constructor === Error && !e.code
        ? e.message
        : "Invalid request or duplicate account";
    send({ error: msg }, msg.startsWith("Rate") ? 429 : 400);
  }
});
server.listen(port, "127.0.0.1", () =>
  console.log("SJ Automate at http://127.0.0.1:" + port),
);
