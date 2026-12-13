import app from "./dist/server/index.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { templates } from "./dist/server/index.js";
let db = new DatabaseSync(":memory:");
db.exec(readFileSync("drizzle/0000_guest.sql", "utf8"));
db.exec(readFileSync("drizzle/0001_accounts.sql", "utf8"));
let env = {
  DB: {
    prepare: (q) => ({
      bind: (...a) => ({
        run: () => ({ meta: db.prepare(q).run(...a) }),
        first: () => db.prepare(q).get(...a),
      }),
    }),
  },
};
let cookie = "";
async function post(op, data = {}, status = 200) {
  let r = await app.fetch(
    new Request("https://example.org/api/v1/" + op, {
      method: "POST",
      headers: { "X-SJ": "1", cookie },
      body: JSON.stringify(data),
    }),
    env,
  );
  if (r.headers.has("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  let x = await r.json();
  assert.equal(r.status, status, JSON.stringify(x).slice(0, 170));
  return x;
}
await post("guest");
let j;
for (let i of [0, 1, 2, 4, 5, 8, 9, 10]) {
  let f = templates[i];
  await post("save", { f });
  j = await post("run", { f, key: String(i) });
  assert.equal((await post("inspect", j)).state, "success");
}
assert.equal((await post("state")).jobs.length, 8);
await post("guest");
await post("inspect", j, 400);
await post("run", { f: templates[12], key: "a" }, 400);
console.log("Hosted adapter passed 8 workflows and isolation checks");
const auth = { name: "test", password: crypto.randomUUID() };
await post("register", auth);
await post("save", { f: templates[0] });
await post("logout");
await post("state", {}, 401);
await post("login", auth);
assert.equal((await post("state")).docs.length, 1);
