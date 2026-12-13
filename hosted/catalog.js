export const defaults = {
  Manual: {},
  Webhook: {},
  Schedule: { cron: "0 * * * *" },
  Interval: { minutes: 5 },
  HTTP: {
    url: "https://api.coinbase.com/v2/prices/BTC-USD/spot",
    method: "GET",
    headers: {},
    query: {},
    body: {},
    timeout: 4000,
    retries: 1,
    credential: "",
    auth: "Bearer",
  },
  Monitor: { target: "healthy", timeout: 450, retries: 1 },
  Map: { fields: { value: "$value" } },
  Set: { key: "value", value: 10 },
  If: { field: "value", op: ">", value: 5 },
  Switch: { field: "value" },
  Delay: { ms: 500 },
  Filter: { field: "value", op: ">", value: 0 },
  Merge: {},
  Split: { field: "items" },
  Aggregate: { field: "value" },
  Date: { zone: "Asia/Kolkata" },
  Text: { field: "name", mode: "upper" },
  Math: { field: "value", op: "*", by: 2 },
  Validate: { required: "name,email" },
  Respond: {},
  Log: { label: "Result" },
  Store: {},
  Report: {},
  Inbox: { cooldown: 0 },
  Email: { credential: "smtp", subject: "Enquiry received" },
  Sheets: { credential: "google" },
  Telegram: { credential: "bot", cooldown: 3600 },
  GitHub: { repo: "shubhamjadhav0715/sj-automate" },
};
export const triggers = Object.keys(defaults).slice(0, 4);
export function flow(
  name,
  steps,
  input = { value: 12, name: "Asha", email: "demo@example.invalid" },
) {
  let nodes = steps.map((step, i) => {
    let [type, c = {}, parent = i, branch = ""] =
      typeof step === "string" ? [step] : step;
    return {
      id: String(i + 1),
      type,
      c: { ...defaults[type], ...c },
      x: 40 + parent * 205,
      y: branch === "false" ? 260 : 108,
      parent,
      branch,
    };
  });
  return {
    name,
    input,
    nodes,
    edges: nodes.slice(1).map((n) => [String(n.parent), n.id, n.branch]),
  };
}
const split = (a, b, p = 2) => [
  [a, {}, p, "true"],
  [b, {}, p, "false"],
];
const lead = ["Webhook", "Validate", "Store"],
  price = [
    "Schedule",
    "HTTP",
    [
      "Map",
      { fields: { price: "$body.data.amount", source: "$source", at: "$at" } },
    ],
    ["If", { field: "price", value: 50000 }],
  ];
export const templates = [
  flow("Conditional decision", ["Manual", "If", ...split("Math", "Log")]),
  flow("JSON transformation", [
    "Manual",
    "Text",
    ["Map", { fields: { customer: "$text" } }],
  ]),
  flow("Mathematical calculation", ["Manual", "Math", "Log"]),
  flow("Public BTC price", ["Manual", "HTTP"]),
  flow("Website uptime monitor", [
    "Interval",
    "Monitor",
    ["If", { field: "ok", op: "=", value: true }],
    ...split("Log", "Inbox", 3),
  ]),
  flow("Lead management · sandbox", [...lead, "Respond"]),
  flow("Live crypto alert · inbox", [
    ...price,
    ["Inbox", { cooldown: 3600 }, 4, "true"],
    ["Log", {}, 4, "false"],
  ]),
  flow("Scheduled API fetcher", ["Schedule", "HTTP", "Store"]),
  flow("Daily business report", [
    ["Schedule", { cron: "0 9 * * *" }],
    "Report",
    "Inbox",
  ]),
  flow("Webhook processing", ["Webhook", "Text", "Respond"]),
  flow("Conditional alert", ["Manual", "If", ...split("Inbox", "Log")]),
  flow("GitHub activity", ["Manual", "GitHub", "Inbox"]),
  flow("Email notification", ["Manual", "Email"]),
  flow("Sheets automation", ["Manual", "Sheets"]),
  flow("Telegram notification", ["Manual", "Telegram"]),
  flow("Automatic lead management", [...lead, "Sheets", "Email"]),
  flow("Crypto alert · Telegram", [...price, ["Telegram", {}, 4, "true"]]),
];
