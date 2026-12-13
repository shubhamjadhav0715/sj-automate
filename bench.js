import { templates } from "./catalog.js";
import { execute } from "./engine.js";
let signal = new AbortController().signal;
const start = performance.now();
for (let i = 0; i < 10000; i++)
  await execute(templates[0], null, () => {}, signal, true);
console.log(
  process.platform,
  process.version,
  "10000 four-node decisions in",
  Math.round(performance.now() - start),
  "ms. Process max RSS KiB",
  process.resourceUsage().maxRSS,
);
