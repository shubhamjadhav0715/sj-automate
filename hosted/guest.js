const uid = () => crypto.randomUUID();
function sleep(ms, value, { signal }) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const t = setTimeout(() => resolve(value), ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(Error("Deadline exceeded"));
      },
      { once: true },
    );
  });
}
const headers = {
  "Cache-Control": "no-store",
  "Content-Security-Policy":
    "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
};
function reply(data, status = 200, more = {}) {
  return Response.json(data, { status, headers: { ...headers, ...more } });
}
async function remote(type, c, signal) {
  const start = Date.now();
  if (type === "Monitor") {
    check(["healthy", "failing", "timeout"].includes(c.target));
    const delay = c.target === "timeout" ? 1800 : 10;
    let timeout = Math.min(4000, Math.max(50, Number(c.timeout) || 450));
    await sleep(Math.min(delay, timeout), null, { signal });
    const status = delay >= timeout ? null : c.target === "healthy" ? 200 : 503;
    return {
      target: c.target,
      status,
      ok: status === 200,
      ms: Date.now() - start,
      mode: "Controlled Worker delay and status fixture, no external request",
    };
  }
  let url;
  if (type === "HTTP") {
    check(c.url === defaults.HTTP.url && c.method === "GET");
    url = defaults.HTTP.url;
  } else {
    check(type === "GitHub" && c.repo === defaults.GitHub.repo);
    url =
      "https://api.github.com/repos/shubhamjadhav0715/sj-automate/commits?per_page=1";
  }
  let response = await fetch(url, {
    headers: { "User-Agent": "SJ-Automate" },
    signal,
    redirect: "manual",
  });
  let atom = false;
  if (type === "GitHub" && [403, 429].includes(response.status)) {
    await response.body?.cancel();
    url = "https://github.com/shubhamjadhav0715/sj-automate/commits/main.atom";
    response = await fetch(url, {
      headers: { Accept: "application/atom+xml", "User-Agent": "SJ-Automate" },
      redirect: "manual",
      signal,
    });
    atom = true;
  }
  check(response.ok, "Public API status " + response.status);
  let reader = response.body.getReader(),
    text = "",
    size = 0,
    decoder = new TextDecoder();
  for (;;) {
    let { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > (atom ? 65536 : 24576)) {
      await reader.cancel();
      throw Error("Response too large");
    }
    text += decoder.decode(value, { stream: true });
    if (atom && text.includes("</entry>")) {
      await reader.cancel();
      break;
    }
  }
  if (atom) {
    const entry = text.split("<entry>")[1]?.split("</entry>")[0] || "";
    const sha = entry.match(/commit\/([0-9a-f]{40})/)?.[1];
    check(sha, "No readable commit in public feed");
    return {
      source: url,
      status: response.status,
      at: new Date().toISOString(),
      body: {
        sha,
        link: "https://github.com/shubhamjadhav0715/sj-automate/commit/" + sha,
        updated: entry.match(/<updated>([^<]+)/)?.[1],
      },
    };
  }
  return {
    at: new Date().toISOString(),
    body: JSON.parse(text + decoder.decode()),
    source: url,
    status: response.status,
  };
}
async function serve(req, env) {
  const path = new URL(req.url).pathname;
  if (Object.hasOwn(assets, path))
    return new Response(assets[path], {
      headers: {
        ...headers,
        "Content-Type":
          (path === "/"
            ? "text/html"
            : path.endsWith(".js")
              ? "text/javascript"
              : path.endsWith(".css")
                ? "text/css"
                : "text/plain") + "; charset=utf-8",
      },
    });
  if (
    !path.startsWith("/api/v1/") ||
    req.method !== "POST" ||
    req.headers.get("X-SJ") !== "1"
  )
    return reply({ error: "Unknown route" }, 404);
  const op = path.slice(8),
    now = Date.now(),
    db = env.DB;
  const sql = (q, ...a) => db.prepare(q).bind(...a);
  check(Number(req.headers.get("content-length") || 0) <= 40000);
  if (["guest", "register", "login"].includes(op))
    return authenticate(op, req, sql, now);
  const token = req.headers
    .get("Cookie")
    ?.match(/(?:^|; )__Host-sj=([a-f0-9-]{36})/)?.[1];
  if (!token) return reply({ error: "Session required" }, 401);
  const hashed = await sha(token);
  const member = await sql(
    "SELECT owner FROM members WHERE token=? AND until_ms>?",
    hashed,
    now,
  ).first();
  const sid = member?.owner || hashed;
  const row = await sql(
    "SELECT data,busy FROM studio_guest WHERE sid=? AND (expires>? OR expires=0)",
    sid,
    now,
  ).first();
  if (!row) return reply({ error: "Session expired" }, 401);
  if (op === "logout") {
    if (member)
      await sql("UPDATE members SET token=null WHERE token=?", hashed).run();
    else await sql("DELETE FROM studio_guest WHERE sid=?", sid).run();
    return reply({});
  }
  let state = JSON.parse(row.data);
  if (op === "state")
    return reply({
      ...state,
      jobs: state.jobs.map(({ logs, f, key, ...info }) => info),
      versions: undefined,
    });
  check(Number(req.headers.get("Content-Length") || 0) <= 40000);
  let raw = await req.text();
  check(raw.length <= 40000);
  const { key, f, job, auto, name } = JSON.parse(raw);
  const existing = state.jobs.find((x) => x.id === job);
  if (op === "inspect" || op === "snapshot") {
    check(existing, "Run unavailable");
    return reply(op === "snapshot" ? existing.f : existing);
  }
  if (op === "versions")
    return reply((state.versions || []).filter((x) => x.name === name));
  if (op === "validate") {
    layers(f, true);
    return reply({ ok: true });
  }
  check(["run", "save", "enquiry"].includes(op), "Guest session only");
  check(
    typeof f.name === "string" &&
      f.name.length <= 70 &&
      Array.isArray(f.nodes) &&
      f.nodes.length <= 12 &&
      Array.isArray(f.edges) &&
      f.edges.length <= 40 &&
      JSON.stringify(f).length <= 16000,
    "Use up to twelve nodes and 16 KB",
  );
  check(
    f.nodes.every(
      (n) =>
        typeof n.id === "string" &&
        /^\d{1,5}$/.test(n.id) &&
        Number.isFinite(n.x) &&
        Number.isFinite(n.y) &&
        Object.hasOwn(defaults, n.type) &&
        typeof n.type === "string" &&
        n.c &&
        typeof n.c === "object",
    ),
  );
  check(
    f.edges.every(
      (e) =>
        Array.isArray(e) &&
        e.length === 3 &&
        e.slice(0, 2).every((k) => f.nodes.some((n) => n.id === k)),
    ),
  );
  if (op !== "save") {
    layers(f, true);
    check(typeof key === "string" && key.length <= 100);
    const prior = state.jobs.find((j) => j.key === key);
    if (prior) return reply({ job: prior.id });
    state.times = state.times.filter((t) => t > now - 60000);
    if (state.times.length >= 12)
      return reply({ error: "12 demo runs per minute" }, 429);
  }
  const lock = now + 16000;
  let result = await sql(
    "UPDATE studio_guest SET busy=? WHERE sid=? AND busy<? AND data=?",
    lock,
    sid,
    now,
    row.data,
  ).run();
  check(result.meta.changes, "Workspace busy. Retry after this run.");
  try {
    let out = {};
    if (op === "save") {
      state.docs = [
        { id: f.name, k: "flow", at: now, v: f },
        ...state.docs.filter((x) => x.id !== f.name),
      ].slice(0, 12);
      if (!auto)
        state.versions = [
          { name: f.name, at: now, v: JSON.stringify(f) },
          ...(state.versions || []),
        ].slice(0, 5);
    } else {
      state.times.push(now);
      let entry = {
        id: uid(),
        key,
        f,
        name: f.name,
        at: now,
        state: "success",
        logs: [],
      };
      let ctrl = new AbortController(),
        timer = setTimeout(() => ctrl.abort(), 9000);
      try {
        await execute(
          f,
          async (type, c, d, signal) => {
            if (type === "Report")
              return {
                completed: state.jobs.length,
                records: state.docs.filter((x) => x.k === "Store").length,
              };
            if (["Store", "Inbox"].includes(type)) {
              if (type === "Inbox" && Number(c.cooldown) > 0) {
                let k = "flow-" + f.name;
                if (now - (state.cool[k] || 0) < Number(c.cooldown) * 1000)
                  return { suppressed: true };
                state.cool[k] = now;
              }
              state.docs.unshift({
                id: uid(),
                at: now,
                k: type,
                v: { job: entry.id, data: d },
              });
              state.docs.length = Math.min(12, state.docs.length);
              return d;
            }
            return remote(type, c, signal);
          },
          (logs) => (entry.logs = logs),
          ctrl.signal,
          true,
        );
      } catch {
        entry.state = ctrl.signal.aborted ? "timeout" : "failed";
      } finally {
        clearTimeout(timer);
      }
      entry.logs = JSON.parse(
        JSON.stringify(entry.logs, (k, v) =>
          /password|token|secret|authorization|cookie|api.?key/i.test(k)
            ? "••••"
            : v,
        ),
      );
      entry.ms = Date.now() - now;
      state.jobs = [entry, ...state.jobs].slice(0, 12);
      const counts = new Map(),
        targets = new Map();
      for (let l of state.jobs
        .flatMap((j) => j.logs)
        .filter((l) => l.status === "done")) {
        counts.set(l.type, (counts.get(l.type) || 0) + 1);
        if (l.type === "Monitor") {
          let target = l.output.target,
            v = targets.get(target) || { target, n: 0, ok: 0 };
          v.n++;
          v.ok += Number(l.output.ok);
          targets.set(target, v);
        }
      }
      state.usage = [...counts].map(([node, n]) => ({ node, n }));
      state.uptime = [...targets.values()];
      out = { job: entry.id };
    }
    let bytes = () => new TextEncoder().encode(JSON.stringify(state)).length;
    while (bytes() > 650000 && state.jobs.length > 1) state.jobs.pop();
    while (bytes() > 750000 && state.docs.length > 1) state.docs.pop();
    check(bytes() < 1000000, "Session limit. Reset demo.");
    let saved = await sql(
      "UPDATE studio_guest SET data=?,busy=0 WHERE sid=? AND busy=?",
      JSON.stringify(state),
      sid,
      lock,
    ).run();
    check(saved.meta.changes, "Session expired");
    return reply(out);
  } catch (e) {
    await sql(
      "UPDATE studio_guest SET busy=0 WHERE sid=? AND busy=?",
      sid,
      lock,
    ).run();
    throw e;
  }
}
export default {
  async fetch(request, env) {
    try {
      return await serve(request, env);
    } catch (e) {
      return reply(
        {
          error: e.message.startsWith("D1")
            ? "Temporary storage error"
            : e.message.slice(0, 130),
        },
        400,
      );
    }
  },
};
