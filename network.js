import https from "node:https";
import dns from "node:dns/promises";
import ip from "ipaddr.js";
import nodemailer from "nodemailer";
import { defaults } from "./catalog.js";
import { check } from "./engine.js";
const env = process.env;
export function allowed(url, guest) {
  check(
    url === defaults.HTTP.url || (!guest && env.API_URL && url === env.API_URL),
    "Destination not approved",
  );
  const u = new URL(url);
  check(
    u.protocol === "https:" && !u.port && !u.username && !u.password && !u.hash,
    "HTTPS required",
  );
  return u;
}
export async function request(url, method, headers, body, signal) {
  let u = new URL(url);
  let list = await dns.lookup(u.hostname, { all: true, family: 4 });
  check(
    list.length && list.every((x) => ip.parse(x.address).range() === "unicast"),
    "DNS rejected",
  );
  return new Promise((resolve, reject) => {
    let req = https.request(
      u,
      {
        agent: false,
        family: 4,
        lookup: (_, opts, cb) => cb(null, list[0].address, 4),
        method,
        signal,
        headers: {
          "User-Agent": "SJ-Automate",
          "Content-Type": "application/json",
          ...headers,
        },
      },
      (res) => {
        let chunks = [],
          size = 0;
        res.on("data", (c) => {
          size += c.length;
          if (size > 24576) res.destroy(Error("Response too large"));
          else chunks.push(c);
        });
        res.on("error", reject);
        res.on("end", () => {
          let status = res.statusCode;
          if (status < 200 || status >= 300)
            return reject(Error("HTTP " + status));
          let body = Buffer.concat(chunks).toString();
          try {
            body = JSON.parse(body);
          } catch {}
          resolve({ status, body, at: new Date().toISOString() });
        });
      },
    );
    req.on("error", reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}
export async function external(type, c, d, stop, guest, secret) {
  let signal = AbortSignal.any([
    stop,
    AbortSignal.timeout(
      Math.max(100, Math.min(8000, parseInt(c.timeout) || 5000)),
    ),
  ]);
  if (type === "Monitor") {
    check(["healthy", "failing", "timeout"].includes(c.target));
    let start = performance.now();
    let res = await fetch(
      "http://127.0.0.1:" + (env.PORT || 8766) + "/control/" + c.target,
      { signal, redirect: "error" },
    ).catch(() => null);
    await res?.text();
    return {
      target: c.target,
      status: res?.status ?? null,
      ok: !!res?.ok,
      ms: Math.round(performance.now() - start),
    };
  }
  try {
    if (type === "HTTP") {
      let url = allowed(c.url, guest);
      check(["GET", "POST", "PUT", "PATCH", "DELETE"].includes(c.method));
      let headers = {};
      if (c.url === defaults.HTTP.url)
        check(c.method === "GET" && !c.credential);
      else {
        for (let [k, v] of Object.entries(c.query)) url.searchParams.set(k, v);
        for (let [k, v] of Object.entries(c.headers)) {
          check(/^(accept|x-client|x-request-id)$/i.test(k));
          headers[k] = v;
        }
        if (c.credential)
          check(
            typeof c.credential === "string" && c.credential.startsWith("api-"),
          );
        if (c.credential)
          headers[c.auth === "key" ? "X-API-Key" : "Authorization"] =
            (c.auth === "key" ? "" : "Bearer ") + secret(c.credential);
      }
      let r = await request(
        url,
        c.method,
        headers,
        c.method === "GET" ? undefined : c.body,
        signal,
      );
      return c.credential
        ? { status: r.status, at: r.at }
        : { ...r, source: c.url };
    }
    if (type === "GitHub") {
      check(
        /^[\w-]+\/[\w-]+$/.test(c.repo) &&
          (!guest || c.repo === defaults.GitHub.repo),
      );
      return await request(
        "https://api.github.com/repos/" + c.repo + "/commits?per_page=1",
        "GET",
        {},
        undefined,
        signal,
      );
    }
    check(!guest && env.ALLOW_SEND === "yes");
    check(
      typeof c.credential === "string" &&
        c.credential === defaults[type].credential,
    );
    let key = secret(c.credential);
    if (type === "Email") {
      check(env.SMTP_USER && env.TEST_TO);
      let transport = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: env.SMTP_USER, pass: key },
        connectionTimeout: 4000,
        socketTimeout: 5000,
        disableFileAccess: true,
        disableUrlAccess: true,
      });
      signal.throwIfAborted();
      await transport.sendMail({
        from: env.SMTP_USER,
        to: env.TEST_TO,
        subject: String(c.subject),
        text: JSON.stringify(d),
      });
    } else if (type === "Telegram") {
      check(/^[\d]+:[\w-]+$/.test(key) && env.CHAT_ID);
      await request(
        "https://api.telegram.org/bot" + key + "/sendMessage",
        "POST",
        {},
        { chat_id: env.CHAT_ID, text: JSON.stringify(d).slice(0, 3800) },
        signal,
      );
    } else if (type === "Sheets") {
      check(/^[\w-]+$/.test(env.SHEET_ID || ""));
      await request(
        "https://sheets.googleapis.com/v4/spreadsheets/" +
          env.SHEET_ID +
          "/values/A1:append?valueInputOption=RAW",
        "POST",
        { Authorization: "Bearer " + key },
        { values: [[new Date().toISOString(), JSON.stringify(d)]] },
        signal,
      );
    }
    return d;
  } catch (e) {
    throw Error(
      /^HTTP \d{3}$/.test(e.message)
        ? e.message
        : "Check approved destination, network, timeout and credentials",
    );
  }
}
