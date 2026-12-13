import { defaults, triggers } from "./catalog.js";
import { setTimeout as sleep } from "node:timers/promises";
export function check(ok, msg = "Invalid configuration") {
  if (!ok) throw new Error(msg);
}
export function layers({ nodes, edges }, guest = false) {
  check(
    Array.isArray(nodes) &&
      nodes.length <= (guest ? 12 : 32) &&
      Array.isArray(edges) &&
      edges.length <= 64,
  );
  const ids = new Set(nodes.map((n) => n.id));
  check(
    ids.size === nodes.length &&
      nodes.filter((n) => triggers.includes(n.type)).length === 1,
    "Use exactly one trigger and unique IDs",
  );
  for (let { id, type, c, x, y } of nodes) {
    check(
      typeof id === "string" &&
        /^\d{1,5}$/.test(id) &&
        typeof type === "string" &&
        Object.hasOwn(defaults, type) &&
        c &&
        typeof c === "object" &&
        Number.isFinite(x) &&
        Number.isFinite(y),
    );
    if (guest)
      check(
        !["Email", "Telegram", "Sheets"].includes(type) && !c.credential,
        "Requires a private account",
      );
    check(
      triggers.includes(type) !== edges.some((e) => e[1] === id),
      "Connect every action and keep the trigger first",
    );
  }
  for (let [a, b, label] of edges) {
    check(
      ids.has(a) && ids.has(b) && typeof label === "string",
      "Invalid edge",
    );
    let t = nodes.find((n) => n.id === a).type;
    check(
      t === "If"
        ? ["true", "false"].includes(label)
        : t === "Switch"
          ? !!label
          : !label,
      "Set branch labels on If or Switch only",
    );
  }
  let groups = [];
  while (ids.size) {
    let ready = nodes.filter(
      (n) => ids.has(n.id) && !edges.some(([a, b]) => b === n.id && ids.has(a)),
    );
    check(ready.length, "Cycle detected");
    groups.push(ready);
    ready.forEach((n) => ids.delete(n.id));
  }
  return groups;
}
const get = (x, path) =>
  String(path)
    .split(".")
    .reduce((v, k) => (v != null && Object.hasOwn(v, k) ? v[k] : undefined), x);
function action(type, c, d, io, signal) {
  const v = get(d, c.field),
    resolve = (a) =>
      typeof a === "string" && a.startsWith("$") ? get(d, a.slice(1)) : a;
  switch (type) {
    case "Map":
      check(Object.keys(c.fields).length <= 24, "Limit mapping to 24 fields");
      return Object.fromEntries(
        Object.entries(c.fields).map(([k, a]) => [k, resolve(a)]),
      );
    case "Set":
      return { ...d, [c.key]: resolve(c.value) };
    case "Math": {
      let a = Number(v),
        b = Number(c.by),
        value = { "+": a + b, "-": a - b, "*": a * b, "/": a / b }[c.op];
      check(Number.isFinite(value), "Check numeric fields and divisor");
      return { ...d, value };
    }
    case "Text":
      check(typeof v === "string", "Expected text");
      return {
        ...d,
        text:
          c.mode === "upper"
            ? v.toUpperCase()
            : c.mode === "lower"
              ? v.toLowerCase()
              : v.trim(),
      };
    case "Date":
      return {
        ...d,
        time: new Date().toLocaleString("en-IN", { timeZone: c.zone }),
      };
    case "Split":
      check(Array.isArray(v), "Expected an array");
      return v;
    case "Aggregate":
      check(Array.isArray(d), "Use Split or Merge first");
      return {
        count: d.length,
        total: d.reduce((a, b) => a + Number(get(b, c.field) ?? b), 0),
      };
    case "Validate":
      for (let k of c.required.split(",").map((k) => k.trim()))
        check(
          String(get(d, k) ?? "").trim() &&
            (k !== "email" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)),
          "Missing or invalid required field",
        );
      return d;
    case "Delay":
      return sleep(Math.min(5000, Math.max(0, Number(c.ms))), d, { signal });
    case "HTTP":
    case "GitHub":
    case "Monitor":
    case "Inbox":
    case "Report":
    case "Store":
    case "Email":
    case "Telegram":
    case "Sheets":
      return io(type, c, d, signal);
    default:
      return d;
  }
}
export async function execute(f, io, update, signal, guest = false) {
  let logs = [],
    bytes = 0;
  for (let group of layers(f, guest)) {
    for (let j = 0; j < group.length; j += 4) {
      let results = await Promise.allSettled(
        group.slice(j, j + 4).map(async ({ id, type, c }) => {
          signal.throwIfAborted();
          let parents = f.edges
            .filter((e) => e[1] === id)
            .map(([a, , label]) =>
              logs.find(
                (l) =>
                  l.id === a &&
                  l.status === "done" &&
                  (!label || label === l.branch) &&
                  l.pass !== false,
              ),
            )
            .filter(Boolean);
          let log = {
            id,
            type,
            start: Date.now(),
            status: "running",
            label: String(c.label ?? "").slice(0, 80),
          };
          logs.push(log);
          if (!parents.length && !triggers.includes(type)) {
            log.status = "skipped";
            update(logs);
            return;
          }
          let d =
            type === "Merge" || parents.length > 1
              ? parents.map((p) => p.output)
              : parents.length
                ? parents[0].output
                : f.input;
          check(JSON.stringify(d ?? null).length <= 64000, "Input too large");
          log.input = d;
          update(logs);
          try {
            let retry =
              type === "Monitor" || (type === "HTTP" && c.method === "GET")
                ? Math.min(2, Number(c.retries) || 0)
                : 0;
            for (let i = 0; ; i++) {
              log.attempts = i + 1;
              try {
                log.output = await action(type, c, d, io, signal);
                signal.throwIfAborted();
                if (type === "Monitor" && !log.output.ok && i < retry)
                  throw Error("Unhealthy");
                break;
              } catch (e) {
                if (i >= retry || signal.aborted) throw e;
                await sleep(150 * 2 ** i, null, { signal });
              }
            }
            if (["If", "Filter", "Switch"].includes(type)) {
              let v = get(d, c.field);
              check(v !== undefined, "Field missing in input");
              let yes =
                c.op === ">"
                  ? Number(v) > Number(c.value)
                  : c.op === "<"
                    ? Number(v) < Number(c.value)
                    : String(v) === String(c.value);
              if (type === "Filter") log.pass = yes;
              else log.branch = String(type === "Switch" ? v : yes);
            }
            bytes += JSON.stringify(log).length;
            check(bytes < 120000, "Output limit exceeded");
            log.status = "done";
          } catch (e) {
            log.status = "failed";
            log.error = signal.aborted ? "Stopped or timed out" : e.message;
            delete log.output;
            throw e;
          } finally {
            log.ms = Date.now() - log.start;
            update(logs);
          }
        }),
      );
      let bad = results.find((r) => r.status === "rejected");
      if (bad) throw bad.reason;
    }
  }
  return logs;
}
