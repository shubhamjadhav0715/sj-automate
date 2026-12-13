import { mkdirSync, readFileSync, writeFileSync, cpSync } from "node:fs";
const read = (p) => readFileSync(p, "utf8");
let assets = {
  "/": read("index.html"),
  "/ui.js": read("ui.js")
    .replace("Run on your machine", "Run on the server")
    .replace("SQLite keeps", "Cloudflare D1 keeps")
    .replace('btn("cancel", "Cancel run")', '"Executing…"'),
  "/catalog.js": read("catalog.js"),
  "/style.css": read("style.css"),
  "/README.md": read("README.md"),
};
mkdirSync("dist/server", { recursive: true });
cpSync("drizzle", "dist/drizzle", { recursive: true });
if(process.env.SITES_BUILD==="1") cpSync(".openai/hosting.json", "dist/.openai/hosting.json");
writeFileSync(
  "dist/server/index.js",
  "const assets=" +
    JSON.stringify(assets) +
    ";\n" +
    read("catalog.js") +
    "\n" +
    read("engine.js").replace(/^import .*$/gm, "") +
    "\n" +
    read("auth.js") +
    "\n" +
    read("guest.js"),
);
