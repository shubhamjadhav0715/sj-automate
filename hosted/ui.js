import { templates, defaults, triggers, flow } from "./catalog.js";
const $ = (q) => document.querySelector(q),
  main = $("main"),
  dialog = $("dialog"),
  copy = structuredClone,
  json = (x) => JSON.stringify(x, null, 2),
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
  btn = (a, t = a, c = "") =>
    `<button class="${c}" data-a="${esc(a)}">${esc(t)}</button>`,
  logo = "<strong><i>SJ</i>Automate</strong>",
  space = '<div class="space"></div>';
let f,
  user,
  sel,
  undo = [],
  redo = [],
  clip,
  link,
  zoom = 1,
  logs = [],
  timer,
  auto,
  watch,
  guide = -1,
  job;
document.body.className = localStorage.theme || "";
function toast(t) {
  let el = $("output");
  el.textContent = t;
  el.style.display = "block";
  clearTimeout(timer);
  timer = setTimeout(() => (el.style.display = "none"), 3400);
}
window.onunhandledrejection = (e) => {
  if (dialog.open) {
    $("#error").textContent = e.reason.message;
  } else toast(e.reason.message);
};
async function api(op, data = {}) {
  let res = await fetch("/api/v1/" + op, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-SJ": "1" },
      body: JSON.stringify(data),
    }),
    r = await res.json();
  if (!res.ok) throw Error(r.error);
  return r;
}
function modal(title, html) {
  dialog.innerHTML = `<div class="row"><h2>${esc(title)}</h2>${space}${btn("close", "×")}</div><p id="error"></p>${html}`;
  dialog.showModal();
}
function landing() {
  main.innerHTML = `<header>${logo}${space}<a href="/README.md">Docs</a> <a href="https://github.com/shubhamjadhav0715/sj-automate">GitHub</a>${btn("theme", "◐")}${document.body.dataset.public ? "" : btn("login", "Log in") + btn("register", "Register")}</header>
<div class="hero"><div class="tag">✦ &nbsp; VISUAL WORKFLOW STUDIO</div><h1>Automate anything.<br><em>Build without limits.</em></h1><p>Turn a customer enquiry into a saved lead, check a website or route a price alert. Connect the steps and inspect every result.</p>${btn("guest", "Try Live Demo", "primary")}<p><small>No sign-up · Isolated one-hour workspace · Use sample data</small></p></div>
<section><div class="box preview">${["01  Webhook", "02  Validate", "03  Store", "04  Respond"].map((s, i) => btn("peek:" + i, s)).join(" → ")}</div><p id="hint">Select a step to explore the enquiry workflow.</p>
<div class="grid">${[
    ["Build visually", "Drag nodes, define branches and export JSON."],
    [
      "Run on the server",
      "The browser sends your graph to a Node.js queue. SQLite keeps the history.",
    ],
    [
      "Inspect the result",
      "Review input, output and elapsed time for each action.",
    ],
  ]
    .map(([a, b]) => `<div class="box"><h3>${a}</h3>${b}</div>`)
    .join(
      "",
    )}</div><p>Built by Shubham Jadhav · JavaScript, SVG, Node.js and SQLite · Hosted runs are on demand. Use synthetic data only.</p></section>`;
}
const header = () =>
  `<header>${logo}${space}${btn("dashboard", "Overview")}${btn("templates", "Templates")}${btn("new", "+ New")}${btn("search", "Search ⌘ K")}${btn("history", "Runs")}${btn("account", user.guest ? "Sandbox" : user.name)}${btn("theme", "◐")}</header>`;
const docs = (k) => user.docs.filter((x) => x.k === k);
function cards(list, prefix) {
  return list
    .map(
      (x, i) =>
        `<button class="box" data-a="${prefix}:${i}"><small>${esc(x.nodes[0]?.type)} · ${x.nodes.length} steps</small><h3>${esc(x.name)}</h3><b>${x.nodes.some((n) => ["Email", "Telegram", "Sheets"].includes(n.type)) ? "Local only · credentials unverified" : x.nodes.some((n) => ["HTTP", "GitHub"].includes(n.type)) ? "Public API" : "No external account"} →</b></button>`,
    )
    .join("");
}
async function home(page = "templates") {
  clearTimeout(watch);
  user = await api("state");
  let j = user.jobs,
    ok = j.filter((x) => x.state === "success").length,
    finished = j.filter((x) => x.ms != null),
    a = docs("live");
  main.innerHTML =
    header() +
    `<section><div class="tag">● &nbsp; ${user.guest ? "GUEST SESSION · SYNTHETIC INPUT ONLY" : "HOSTED WORKSPACE · IST"}</div><h2>${page === "templates" ? "Start with a workflow" : "Workspace overview"}</h2>${
      page === "templates"
        ? `<p>Pick a template, change its input and run it. Hosted runs are on demand. Email, Telegram and Sheets require a local setup and remain unverified.</p><div class="grid">${cards(templates, "load")}</div>`
        : `<div class="grid">${[
            ["Workflows", docs("flow").length],
            ["Active", a.length],
            ["Successful", ok],
            [
              "Failed",
              j.filter((x) =>
                ["failed", "timeout", "interrupted"].includes(x.state),
              ).length,
            ],
            [
              "Success / finished",
              finished.length
                ? Math.round((ok / finished.length) * 100) + "%"
                : "—",
            ],
            [
              "Mean duration",
              finished.length
                ? Math.round(
                    finished.reduce((s, x) => s + x.ms, 0) / finished.length,
                  ) + " ms"
                : "—",
            ],
          ]
            .map(([k, v]) => `<div class="box">${k}<h2>${v}</h2></div>`)
            .join(
              "",
            )}</div><p>Latest 100 runs · Server connected</p><h3>Completed nodes</h3><p>${user.usage.map((x) => esc(x.node) + " × " + x.n).join(" · ") || "No activity"}</p><h3>Run trend · newest first</h3><p>${
            j
              .slice(0, 30)
              .map((x) =>
                x.state === "success" ? "✓" : x.ms == null ? "○" : "×",
              )
              .join(" ") || "No runs"
          }</p><h3>Controlled endpoint uptime</h3><p>${user.uptime.map((x) => esc(x.target) + " " + x.ok + "/" + x.n + " (" + Math.round((100 * x.ok) / x.n) + "%)").join(" · ") || "Run the uptime monitor to collect samples."}</p>${a.map((x, i) => `<p>${esc(x.v.f.name)} · ${x.v.next ? date(x.v.next) : "Webhook"} ${btn("off:" + i, "Deactivate")}</p>`).join("")}<h2>Saved workflows</h2><div class="grid">${
            cards(
              docs("flow").map((x) => x.v),
              "saved",
            ) || "Save your first workflow from the editor."
          }</div><h2>Recent runs</h2>${runs(j.slice(0, 6))}<h2>Internal inbox and stored records</h2>${[...docs("Inbox"), ...docs("Store")].map((x) => `<details><summary>${x.k} · ${date(x.at)}</summary><pre>${esc(json(x.v))}</pre></details>`).join("") || "No records yet."}`
    }</section>`;
}
const date = (t) =>
  new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST";
function runs(js) {
  return (
    js
      .map((j) =>
        btn("inspect:" + j.id, `${j.name} · ${j.state} · ${date(j.at)}`),
      )
      .join(" ") || "No runs yet."
  );
}
function edit(t) {
  clearTimeout(watch);
  f = copy(t);
  sel = f.nodes[0]?.id;
  link = null;
  logs = [];
  undo = [];
  redo = [];
  zoom = innerWidth < 700 ? 0.68 : 1;
  main.innerHTML =
    header() +
    `<div class="row toolbar"><input id="title" aria-label="Workflow name">${btn("fold", "☰")}${btn("undo", "↶")}${btn("redo", "↷")}${btn("minus", "−")}${btn("plus", "+")}${btn("layout", "Arrange")}${btn("more", "Tools")}${btn("guide", "Guide")}${space}${btn("save", "Save")}${btn("run", "▶ Run workflow", "primary")}</div><div id="tour"></div><div class="studio"><aside id="lib"><h3>Node library</h3><input id="filter" placeholder="Find a node…"><div id="types"></div></aside><div class="canvas"><div id="plane"></div></div><aside id="config"></aside></div><div class="log" id="log">Run the workflow to see step inputs and outputs.</div>`;
  $("#title").value = f.name;
  $("#title").onchange = (e) => change(() => (f.name = e.target.value));
  $("#filter").oninput = library;
  library();
  draw();
  panel();
  dragSetup();
  tour();
}
function library() {
  let html = "";
  Object.keys(defaults).forEach((k, i) => {
    if (!k.toLowerCase().includes($("#filter").value.toLowerCase())) return;
    if ([0, 4, 6, 18].includes(i))
      html += `<small>${{ 0: "TRIGGERS", 4: "NETWORK", 6: "DATA & LOGIC", 18: "OUTPUTS" }[i]}</small>`;
    html += btn("add:" + k, "＋ " + k).replace(
      "<button",
      '<button draggable="true"',
    );
  });
  $("#types").innerHTML = html;
}
const node = (id) => f?.nodes.find((n) => n.id === id);
function draw() {
  let p = $("#plane");
  if (!p) return;
  p.style.transform = "scale(" + zoom + ")";
  p.innerHTML =
    `<svg width="7000" height="4000">${f.edges
      .map(([a, b, l]) => {
        let x = node(a).x + 158,
          y = node(a).y + 42,
          X = node(b).x,
          Y = node(b).y + 42;
        return `<path d="M${x} ${y} C${x + 44} ${y} ${X - 44} ${Y} ${X} ${Y}" stroke="#9972ed" fill="none" stroke-width="2"/><text x="${X - 36}" y="${Y - 10}" fill="#ab87fc" font-size="12">${esc(l)}</text>`;
      })
      .join("")}</svg>` +
    f.nodes
      .map((n) => {
        let l = logs.find((x) => x.id === n.id);
        return `<button class="node ${sel === n.id ? "chosen" : ""} ${l?.status || ""}" style="left:${n.x}px;top:${n.y}px" data-id="${n.id}"><span>${n.id.padStart(2, "0")} · ${l?.status || (triggers.includes(n.type) ? "Trigger" : "Action")}</span><b>◇</b>${esc(n.type)}</button>`;
      })
      .join("");
  $(".mini")?.remove();
  p.insertAdjacentHTML(
    "afterend",
    `<svg class="mini" width="122" height="62" viewBox="0 0 1600 950">${f.nodes.map((n) => `<rect x="${n.x}" y="${n.y}" width="158" height="84" fill="#a477ff"/>`).join("")}</svg>`,
  );
  $(".mini").onclick = (e) =>
    $(".canvas").scrollTo(
      e.offsetX * 13 * zoom - 150,
      e.offsetY * 15 * zoom - 100,
    );
}
function panel() {
  let n = node(sel),
    el = $("#config");
  if (!n) {
    el.innerHTML = "Click or drag a node to start.";
    return;
  }
  let trigger = triggers.includes(n.type);
  el.innerHTML = `<h3>${esc(n.type)} · ${n.id}</h3><p>${link ? "Select the destination node" : trigger ? "Sample input · JSON" : "Edit settings below"}</p>${trigger ? `<textarea id="input">${esc(json(f.input))}</textarea>` : ""}${Object.entries(
    n.c,
  )
    .map(
      ([k, v]) =>
        `<label>${esc(k)}${typeof v === "object" ? `<textarea data-k="${esc(k)}">${esc(json(v))}</textarea>` : `<input data-k="${esc(k)}" value="${esc(v)}">`}</label>`,
    )
    .join("")}
<p>${esc({ Monitor: "Controlled fixtures — healthy, failing, timeout", If: "Operators >, < or =", Map: "Use $field.path to read incoming data", Text: "upper, lower or trim", Schedule: "Five fields · Asia/Kolkata", HTTP: "Public BTC or an operator-approved API_URL" }[n.type])}</p>
<div class="row">${btn("link", link ? "Cancel link" : "Connect →", "primary")}${btn("duplicate", "Duplicate")}${btn("remove", "Remove")}${!trigger && !["Email", "Sheets", "Store", "Inbox", "Telegram", "HTTP", "GitHub"].includes(n.type) ? btn("test", "Test with sample") : ""}</div><br>${f.edges.map(([a, b, l], i) => (a === sel || b === sel ? btn("cut:" + i, `${a} → ${b} ${l} ×`) : "")).join("")}<p>Drag to move. Choose Connect, then click a target. Click a connection above to remove it.</p>`;
  if (trigger)
    $("#input").onchange = (e) =>
      change(() => (f.input = JSON.parse(e.target.value)));
  el.querySelectorAll("[data-k]").forEach(
    (x) =>
      (x.onchange = () =>
        change(() => {
          let k = x.dataset.k;
          n.c[k] = typeof n.c[k] === "string" ? x.value : JSON.parse(x.value);
        })),
  );
}
function change(fn) {
  let prev = copy(f);
  try {
    fn();
  } catch {
    toast("Invalid JSON. Previous value retained.");
    panel();
    return;
  }
  undo.push(prev);
  if (undo.length > 60) undo.shift();
  redo = [];
  refresh();
}
function refresh() {
  logs = [];
  $("#title").value = f.name;
  draw();
  panel();
  clearTimeout(auto);
  let snapshot = copy(f);
  auto = setTimeout(
    () =>
      api("save", { f: snapshot, auto: true }).catch((e) => toast(e.message)),
    800,
  );
}
function add(type, x, y, c = defaults[type]) {
  change(() => {
    sel = String(1 + Math.max(0, ...f.nodes.map((n) => +n.id)));
    f.nodes.push({
      id: sel,
      type,
      c: copy(c),
      x: x ?? 45 + (f.nodes.length % 5) * 192,
      y: y ?? 330 + Math.floor(f.nodes.length / 5) * 108,
    });
  });
}
function select(id) {
  if (link && link !== id) {
    let t = node(link).type,
      l = ["If", "Switch"].includes(t)
        ? prompt(t === "If" ? "true or false" : "Matching value", "true")
        : "";
    if (l !== null) change(() => f.edges.push([link, id, l]));
  }
  sel = id;
  link = null;
  panel();
  draw();
}
function dragSetup() {
  let canvas = $(".canvas");
  $("#types").ondragstart = (e) =>
    e.dataTransfer.setData("text/plain", e.target.dataset.a.split(":")[1]);
  canvas.ondragover = (e) => e.preventDefault();
  canvas.ondrop = (e) => {
    e.preventDefault();
    let r = $("#plane").getBoundingClientRect(),
      t = e.dataTransfer.getData("text/plain");
    if (Object.hasOwn(defaults, t))
      add(t, (e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom);
  };
  canvas.onpointerdown = (e) => {
    let n = node(e.target.closest(".node")?.dataset.id),
      x = e.clientX,
      y = e.clientY,
      X = n?.x ?? canvas.scrollLeft,
      Y = n?.y ?? canvas.scrollTop,
      moved = false,
      prev = copy(f);
    if (!n && e.pointerType === "touch") return;
    document.onpointermove = (v) => {
      let dx = v.clientX - x,
        dy = v.clientY - y;
      if (Math.abs(dx) + Math.abs(dy) < 5) return;
      moved = true;
      if (n) {
        n.x = Math.max(8, X + dx / zoom);
        n.y = Math.max(8, Y + dy / zoom);
        draw();
      } else canvas.scrollTo(X - dx, Y - dy);
    };
    document.onpointerup = () => {
      document.onpointermove = document.onpointerup = null;
      if (n) {
        if (moved) {
          undo.push(prev);
          redo = [];
          refresh();
        } else select(n.id);
      }
    };
  };
}
function download(x) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([json(x)], { type: "application/json" }),
  );
  a.download = "sj-automate.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const report = (r) =>
  `<h3>Execution · ${esc(r.state)} ${r.ms == null ? "" : r.ms + " ms"}</h3>${r.logs.map((l) => `<details><summary>${esc(l.type)} · ${esc(l.status)} ${esc(l.error)} ${esc(l.branch)}</summary><pre>${esc(json(l))}</pre></details>`).join("")}`;
async function poll(i) {
  let r = await api("inspect", { job: i });
  if (i !== job || !$("#log")) return;
  logs = r.logs;
  draw();
  let busy = ["queued", "running"].includes(r.state);
  $("#log").innerHTML =
    report(r) +
    (busy ? btn("cancel", "Cancel run") : btn("logs", "Download logs"));
  if (busy) watch = setTimeout(() => poll(i), 250);
}
let tips = [
  "Open Templates and choose Conditional decision.",
  "Select Manual and inspect the sample input.",
  "Add a Log from the library.",
  "Select Math, choose Connect and click the new Log.",
  "Select If and set its value to 8.",
  "Click Run workflow.",
  "Watch step statuses on the canvas.",
  "Expand Math in the execution log to see the output.",
  "Open Runs to review history.",
  "Open Tools and export JSON.",
];
function tour() {
  $("#tour").innerHTML =
    guide < 0
      ? ""
      : `<div class="box">${guide + 1}/10 · ${tips[guide]} ${btn("next", "Next")} ${btn("skip", "Skip")}</div>`;
}
async function act(a) {
  let [op, i] = a.split(":"),
    n = node(sel);
  switch (op) {
    case "close":
      dialog.close();
      break;
    case "theme":
      document.body.classList.toggle("light");
      localStorage.theme = document.body.className;
      break;
    case "peek":
      $("#hint").textContent = [
        "Receive an enquiry as JSON.",
        "Require a name and valid email format.",
        "Write the lead to SQLite.",
        "Inspect the response in the log.",
      ][i];
      break;
    case "login":
    case "register":
      modal(
        a,
        `<input id="username" placeholder="Username"><input id="password" type="password" placeholder="Password · 10+ characters">${btn("auth:" + a, "Continue", "primary")}`,
      );
      break;
    case "auth":
    case "guest":
      await api(i || a, {
        name: $("#username")?.value,
        password: $("#password")?.value,
      });
      dialog.close();
      await home();
      break;
    case "templates":
    case "dashboard":
      await home(a);
      break;
    case "load":
    case "saved":
      if (
        op === "load" &&
        templates[i].nodes.some((n) =>
          ["Email", "Sheets", "Telegram"].includes(n.type),
        )
      ) {
        toast(
          "Local-only integration. Choose a local execution or public API template.",
        );
        break;
      }
      edit(op === "load" ? templates[i] : docs("flow")[i].v);
      break;
    case "new":
      edit(flow("Untitled " + Date.now().toString().slice(-5), []));
      break;
    case "account":
      user = await api("state");
      modal(
        user.name,
        (user.guest
          ? "<p>Use synthetic inputs only. Data expires one hour after session creation.</p>" +
            btn("reset", "Reset demo")
          : "<p>Private demo workspace. Use synthetic data only. Sessions expire after one hour. External messaging and scheduling are disabled.</p>") +
          btn("logout", "Log out"),
      );
      break;
    case "profile":
      await api("profile", { name: $("#display").value });
      dialog.close();
      break;
    case "vault":
      await api("secret", {
        name: $("#alias").value,
        value: $("#secret").value,
      });
      await act("account");
      break;
    case "off":
    case "forget":
      if (confirm("Remove this item?")) {
        let kind = op === "off" ? "live" : "secret";
        await api("delete", { name: docs(kind)[i].id, kind });
        dialog.close();
        await home("dashboard");
      }
      break;
    case "logout":
    case "reset":
      clearTimeout(auto);
      await api("logout");
      location.href = op === "reset" ? "/?demo" : "/";
      break;
    case "add":
      add(i);
      break;
    case "link":
      link = link ? null : sel;
      panel();
      break;
    case "cut":
      change(() => f.edges.splice(i, 1));
      break;
    case "remove":
      change(() => {
        f.nodes = f.nodes.filter((x) => x !== n);
        f.edges = f.edges.filter(([a, b]) => a !== sel && b !== sel);
        sel = null;
        link = null;
      });
      break;
    case "duplicate":
      add(n.type, n.x + 20, n.y + 100, n.c);
      break;
    case "fold":
      $(".studio").classList.toggle("fold");
      break;
    case "plus":
    case "minus":
      zoom = Math.min(2, Math.max(0.3, zoom + (a === "plus" ? 0.1 : -0.1)));
      draw();
      break;
    case "undo":
    case "redo": {
      let [src, dest] = a === "undo" ? [undo, redo] : [redo, undo];
      if (src.length) {
        dest.push(copy(f));
        f = src.pop();
        link = null;
        refresh();
      }
      break;
    }
    case "layout":
      change(() => {
        let levels = {},
          count = {};
        for (let j = 0; j < f.nodes.length; j++)
          for (let [a, b] of f.edges)
            levels[b] = Math.max(levels[b] || 0, (levels[a] || 0) + 1);
        for (let n of f.nodes) {
          let l = levels[n.id] || 0;
          n.x = 30 + l * 208;
          n.y = 90 + 120 * (count[l] || 0);
          count[l] = (count[l] || 0) + 1;
        }
      });
      break;
    case "test": {
      let sample = prompt("Input JSON for an isolated test", json(f.input));
      if (!sample) break;
      let t = flow(
        "Step test " + n.type,
        ["Manual", [n.type, n.c]],
        JSON.parse(sample),
      );
      let result = await api("run", { f: t, key: crypto.randomUUID() });
      let row;
      do {
        await new Promise((r) => setTimeout(r, 300));
        row = await api("inspect", result);
      } while (["queued", "running"].includes(row.state));
      modal("Step test", report(row));
      break;
    }
    case "save":
      clearTimeout(auto);
      await api("save", { f });
      toast("Saved a version");
      break;
    case "run":
      if (f.nodes.some((x) => x.type === "Webhook")) {
        modal(
          "Customer enquiry",
          `<p>Use synthetic information. Sandbox submissions use a session-authenticated trigger.</p><input id="customer" value="${esc(f.input?.name)}"><input id="email" value="${esc(f.input?.email)}">${btn("submit", "Submit enquiry")}`,
        );
        break;
      }
    case "submit": {
      let request = copy(f);
      if (op === "submit") {
        request.input = {
          ...f.input,
          name: $("#customer").value,
          email: $("#email").value,
        };
        dialog.close();
      }
      if (
        f.nodes.some(
          (n) =>
            ["Email", "Telegram", "Sheets"].includes(n.type) ||
            (n.type === "HTTP" && n.c.method !== "GET"),
        ) &&
        !confirm("Authorize this run and configured external actions?")
      )
        return;
      clearTimeout(watch);
      $("#log").textContent = "Executing on the server…";
      job = (
        await api(op === "submit" ? "enquiry" : "run", {
          f: request,
          key: crypto.randomUUID(),
        })
      ).job;
      await poll(job);
      break;
    }
    case "cancel":
      await api("cancel", { job });
      break;
    case "logs":
      download(logs);
      break;
    case "history":
      user = await api("state");
      modal(
        "Execution history",
        '<input id="q" placeholder="Filter by name or outcome"><div id="matches"></div>',
      );
      $("#q").oninput = () =>
        ($("#matches").innerHTML = runs(
          user.jobs.filter((x) =>
            String(x.name + " " + x.state)
              .toLowerCase()
              .includes($("#q").value.toLowerCase()),
          ),
        ));
      $("#q").oninput();
      break;
    case "inspect":
      modal(
        "Run details",
        report(await api("inspect", { job: i })) +
          btn("reopen:" + i, "Open snapshot for review or retry"),
      );
      break;
    case "reopen":
      dialog.close();
      edit(await api("snapshot", { job: i }));
      toast("Review completed steps before re-running.");
      break;
    case "search":
      user = await api("state");
      modal(
        "Command palette",
        '<input id="q" placeholder="Search workflows or actions"><div id="matches"></div>',
      );
      $("#q").oninput = () =>
        ($("#matches").innerHTML = [
          ...["dashboard", "templates", "history", "new"].map((x) => [x, x]),
          ...templates.map((x, i) => ["load:" + i, x.name]),
          ...docs("flow").map((x, i) => ["saved:" + i, x.id]),
        ]
          .filter((x) =>
            x[1].toLowerCase().includes($("#q").value.toLowerCase()),
          )
          .map((x) => btn("go:" + x[0].replace(":", "/"), x[1]))
          .join(" "));
      $("#q").oninput();
      $("#q").focus();
      break;
    case "go":
      dialog.close();
      return act(i.replace("/", ":"));
    case "guide":
      guide = 0;
      tour();
      break;
    case "skip":
    case "next":
      guide = a === "skip" || guide === 9 ? -1 : guide + 1;
      tour();
      break;
    case "more":
      modal(
        "Workflow tools",
        `<div class="row">${btn("validate", "Validate")}${btn("export", "Export JSON")}${btn("versions", "Versions")}${""}</div><label>Import a workflow JSON file<input type="file" id="file" accept=".json"></label><label>Rule assistant<input id="request" placeholder="Check an API hourly and email on error"></label>${btn("generate", "Generate draft")}<p>Review before running. Supports lead, price, email, website and math keywords.</p><pre>${esc(
          f.nodes
            .map(
              (n) =>
                n.id +
                " " +
                n.type +
                " → " +
                f.edges
                  .filter((e) => e[0] === n.id)
                  .map((e) => e[1])
                  .join(","),
            )
            .join("\n"),
        )}</pre>`,
      );
      $("#file").onchange = async (e) => {
        let x = JSON.parse(await e.target.files[0].text());
        await api("validate", { f: x });
        dialog.close();
        edit(x);
      };
      break;
    case "generate": {
      let s = $("#request").value.toLowerCase(),
        t = s.includes("email")
          ? flow("Hourly failure email", [
              "Schedule",
              "Monitor",
              ["If", { field: "ok", op: "=", value: true }],
              ...splitEmail(),
            ])
          : templates[
              s.includes("lead")
                ? 5
                : s.includes("price")
                  ? 6
                  : s.includes("math")
                    ? 2
                    : 4
            ];
      dialog.close();
      edit(t);
      toast("Draft only. Review target and settings.");
      break;
    }
    case "versions": {
      let rows = await api("versions", { name: f.name });
      modal(
        "Restore version",
        rows.map((x, i) => btn("restore:" + i, date(x.at))).join("") ||
          "Save a version first.",
      );
      dialog.rows = rows;
      break;
    }
    case "restore":
      dialog.close();
      edit(JSON.parse(dialog.rows[i].v));
      break;
    case "validate":
      await api("validate", { f });
      dialog.close();
      toast("Valid graph");
      break;
    case "export":
      download(f);
      dialog.close();
      break;
    case "activate":
      if (
        confirm(
          "Enable this snapshot including any configured external actions?",
        )
      ) {
        let r = await api("activate", { f });
        if (r.hook)
          modal("Copy the webhook secret once", `<pre>${esc(r.hook)}</pre>`);
        else {
          dialog.close();
          toast("Schedule enabled");
        }
      }
      break;
  }
}
function splitEmail() {
  return [
    ["Log", {}, 3, "true"],
    ["Email", {}, 3, "false"],
  ];
}
document.onclick = (e) => {
  let a = e.target.closest("[data-a]")?.dataset.a;
  if (a) act(a);
};
document.onkeydown = (e) => {
  if (!user || dialog.open || !(e.ctrlKey || e.metaKey)) return;
  if (e.key === "k") {
    e.preventDefault();
    act("search");
    return;
  }
  if (!$("#plane") || e.target.matches("textarea,input")) return;
  let op = { s: "save", z: "undo", y: "redo" }[e.key];
  if (op) {
    e.preventDefault();
    act(op);
  }
  if (e.key === "c" && node(sel)) clip = copy(node(sel));
  if (e.key === "v" && clip) add(clip.type, clip.x + 25, clip.y + 110, clip.c);
};
if (location.search === "?demo") {
  history.replaceState({}, "", "/");
  act("guest");
} else
  api("state")
    .then(() => home("dashboard"))
    .catch(landing);
