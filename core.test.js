import test from "node:test";
import assert from "node:assert/strict";
import { flow, templates } from "./catalog.js";
import { layers, execute } from "./engine.js";
const run = (f, io, signal = new AbortController().signal) =>
  execute(f, io, () => {}, signal);
test("catalog", () => templates.forEach((t) => layers(t)));
test("cycle", () => {
  let t = structuredClone(templates[2]);
  t.edges.push(["3", "2", ""]);
  assert.throws(() => layers(t), /Cycle/);
});
test("merge skips inactive parents", async () => {
  let t = flow("test", [
    "Manual",
    "If",
    ["Log", {}, 2, "true"],
    ["Log", {}, 2, "false"],
    ["Merge", {}, 3],
  ]);
  t.edges.push(["4", "5", ""]);
  assert.deepEqual((await run(t)).at(-1).output, [t.input]);
});
test("parallel siblings", async () => {
  let count = 0;
  await run(flow("pair", ["Manual", "HTTP", ["HTTP", {}, 1]]), async () => {
    count++;
    await Promise.resolve();
    assert.equal(count, 2);
    return {};
  });
});
test("GET retries", async () => {
  let i = 0;
  await run(templates[3], () => {
    if (!i++) throw Error();
    return {};
  });
  assert.equal(i, 2);
});
test("email never retried", async () => {
  let i = 0;
  await assert.rejects(
    run(templates[12], () => {
      i++;
      throw Error();
    }),
  );
  assert.equal(i, 1);
});
test("deadline", () =>
  assert.rejects(
    run(flow("slow", ["Manual", "Delay"]), null, AbortSignal.timeout(20)),
  ));
