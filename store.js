import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHash,
} from "node:crypto";
import { check } from "./engine.js";
mkdirSync("data", { recursive: true });
export const db = new DatabaseSync(process.env.DB || "data/studio.db");
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(u TEXT PRIMARY KEY, name TEXT UNIQUE, hash TEXT, expires INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,u TEXT REFERENCES users ON DELETE CASCADE,until INTEGER);
CREATE TABLE IF NOT EXISTS docs(u TEXT REFERENCES users ON DELETE CASCADE,k TEXT,id TEXT,at INTEGER,v TEXT CHECK(json_valid(v)),PRIMARY KEY(u,k,id));
CREATE INDEX IF NOT EXISTS recent ON docs(u,k,at DESC);
CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,u TEXT REFERENCES users ON DELETE CASCADE,key TEXT,at INTEGER,state TEXT,f TEXT,logs TEXT,ms INTEGER,UNIQUE(u,key));
CREATE INDEX IF NOT EXISTS history ON jobs(u,at DESC);
CREATE INDEX IF NOT EXISTS pending ON jobs(state,at);`);
export const run = (sql, ...a) => db.prepare(sql).run(...a),
  one = (sql, ...a) => db.prepare(sql).get(...a),
  all = (sql, ...a) => db.prepare(sql).all(...a),
  id = () => randomBytes(24).toString("hex"),
  hash = (x) => createHash("sha256").update(x).digest("hex");
export function put(u, k, i, v) {
  run(
    "INSERT OR REPLACE INTO docs VALUES(?,?,?,?,?)",
    u,
    k,
    i,
    Date.now(),
    JSON.stringify(v),
  );
  run(
    "DELETE FROM docs WHERE u=? AND k=? AND id IN (SELECT id FROM docs WHERE u=? AND k=? ORDER BY at DESC,rowid DESC LIMIT -1 OFFSET 100)",
    u,
    k,
    u,
    k,
  );
}
export function read(u, k, i) {
  return JSON.parse(
    one("SELECT v FROM docs WHERE u=? AND k=? AND id=?", u, k, i)?.v || "null",
  );
}
export function vault(u, i, value) {
  let key = Buffer.from(process.env.VAULT_KEY || "", "hex");
  check(key.length === 32, "Set VAULT_KEY in .env");
  let aad = Buffer.from(u + ":" + i);
  if (value) {
    let iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(aad);
    let data = Buffer.concat([cipher.update(value), cipher.final()]);
    put(
      u,
      "secret",
      i,
      Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64"),
    );
    return;
  }
  let b = Buffer.from(read(u, "secret", i) || "", "base64");
  let cipher = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
  cipher.setAAD(aad);
  cipher.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([
    cipher.update(b.subarray(28)),
    cipher.final(),
  ]).toString();
}
