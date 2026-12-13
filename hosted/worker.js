const assets={"/":"<!doctype html>\n<html lang=\"en\">\n  <meta charset=\"utf-8\" /><meta\n    name=\"viewport\"\n    content=\"width=device-width, initial-scale=1\"\n  /><title>SJ Automate • Visual workflows</title\n  ><link rel=\"stylesheet\" href=\"/style.css\" />\n  <body>\n    <main>Connecting to SJ Automate…</main>\n    <dialog></dialog>\n    <output role=\"status\"></output>\n    <script type=\"module\" src=\"/ui.js\"></script>\n  </body>\n</html>\n","/ui.js":"import { templates, defaults, triggers, flow } from \"./catalog.js\";\nconst $ = (q) => document.querySelector(q),\n  main = $(\"main\"),\n  dialog = $(\"dialog\"),\n  copy = structuredClone,\n  json = (x) => JSON.stringify(x, null, 2),\n  esc = (x) =>\n    String(x ?? \"\")\n      .replaceAll(\"&\", \"&amp;\")\n      .replaceAll(\"<\", \"&lt;\")\n      .replaceAll('\"', \"&quot;\"),\n  btn = (a, t = a, c = \"\") =>\n    `<button class=\"${c}\" data-a=\"${esc(a)}\">${esc(t)}</button>`,\n  logo = \"<strong><i>SJ</i>Automate</strong>\",\n  space = '<div class=\"space\"></div>';\nlet f,\n  user,\n  sel,\n  undo = [],\n  redo = [],\n  clip,\n  link,\n  zoom = 1,\n  logs = [],\n  timer,\n  auto,\n  watch,\n  guide = -1,\n  job;\ndocument.body.className = localStorage.theme || \"\";\nfunction toast(t) {\n  let el = $(\"output\");\n  el.textContent = t;\n  el.style.display = \"block\";\n  clearTimeout(timer);\n  timer = setTimeout(() => (el.style.display = \"none\"), 3400);\n}\nwindow.onunhandledrejection = (e) => {\n  if (dialog.open) {\n    $(\"#error\").textContent = e.reason.message;\n  } else toast(e.reason.message);\n};\nasync function api(op, data = {}) {\n  let res = await fetch(\"/api/v1/\" + op, {\n      method: \"POST\",\n      headers: { \"Content-Type\": \"application/json\", \"X-SJ\": \"1\" },\n      body: JSON.stringify(data),\n    }),\n    r = await res.json();\n  if (!res.ok) throw Error(r.error);\n  return r;\n}\nfunction modal(title, html) {\n  dialog.innerHTML = `<div class=\"row\"><h2>${esc(title)}</h2>${space}${btn(\"close\", \"×\")}</div><p id=\"error\"></p>${html}`;\n  dialog.showModal();\n}\nfunction landing() {\n  main.innerHTML = `<header>${logo}${space}<a href=\"/README.md\">Docs</a> <a href=\"https://github.com/shubhamjadhav0715/sj-automate\">GitHub</a>${btn(\"theme\", \"◐\")}${document.body.dataset.public ? \"\" : btn(\"login\", \"Log in\") + btn(\"register\", \"Register\")}</header>\n<div class=\"hero\"><div class=\"tag\">✦ &nbsp; VISUAL WORKFLOW STUDIO</div><h1>Automate anything.<br><em>Build without limits.</em></h1><p>Turn a customer enquiry into a saved lead, check a website or route a price alert. Connect the steps and inspect every result.</p>${btn(\"guest\", \"Try Live Demo\", \"primary\")}<p><small>No sign-up · Isolated one-hour workspace · Use sample data</small></p></div>\n<section><div class=\"box preview\">${[\"01  Webhook\", \"02  Validate\", \"03  Store\", \"04  Respond\"].map((s, i) => btn(\"peek:\" + i, s)).join(\" → \")}</div><p id=\"hint\">Select a step to explore the enquiry workflow.</p>\n<div class=\"grid\">${[\n    [\"Build visually\", \"Drag nodes, define branches and export JSON.\"],\n    [\n      \"Run on the server\",\n      \"The browser sends your graph to a Node.js queue. Cloudflare D1 keeps the history.\",\n    ],\n    [\n      \"Inspect the result\",\n      \"Review input, output and elapsed time for each action.\",\n    ],\n  ]\n    .map(([a, b]) => `<div class=\"box\"><h3>${a}</h3>${b}</div>`)\n    .join(\n      \"\",\n    )}</div><p>Built by Shubham Jadhav · JavaScript, SVG, Node.js and SQLite · Hosted runs are on demand. Use synthetic data only.</p></section>`;\n}\nconst header = () =>\n  `<header>${logo}${space}${btn(\"dashboard\", \"Overview\")}${btn(\"templates\", \"Templates\")}${btn(\"new\", \"+ New\")}${btn(\"search\", \"Search ⌘ K\")}${btn(\"history\", \"Runs\")}${btn(\"account\", user.guest ? \"Sandbox\" : user.name)}${btn(\"theme\", \"◐\")}</header>`;\nconst docs = (k) => user.docs.filter((x) => x.k === k);\nfunction cards(list, prefix) {\n  return list\n    .map(\n      (x, i) =>\n        `<button class=\"box\" data-a=\"${prefix}:${i}\"><small>${esc(x.nodes[0]?.type)} · ${x.nodes.length} steps</small><h3>${esc(x.name)}</h3><b>${x.nodes.some((n) => [\"Email\", \"Telegram\", \"Sheets\"].includes(n.type)) ? \"Local only · credentials unverified\" : x.nodes.some((n) => [\"HTTP\", \"GitHub\"].includes(n.type)) ? \"Public API\" : \"No external account\"} →</b></button>`,\n    )\n    .join(\"\");\n}\nasync function home(page = \"templates\") {\n  clearTimeout(watch);\n  user = await api(\"state\");\n  let j = user.jobs,\n    ok = j.filter((x) => x.state === \"success\").length,\n    finished = j.filter((x) => x.ms != null),\n    a = docs(\"live\");\n  main.innerHTML =\n    header() +\n    `<section><div class=\"tag\">● &nbsp; ${user.guest ? \"GUEST SESSION · SYNTHETIC INPUT ONLY\" : \"HOSTED WORKSPACE · IST\"}</div><h2>${page === \"templates\" ? \"Start with a workflow\" : \"Workspace overview\"}</h2>${\n      page === \"templates\"\n        ? `<p>Pick a template, change its input and run it. Hosted runs are on demand. Email, Telegram and Sheets require a local setup and remain unverified.</p><div class=\"grid\">${cards(templates, \"load\")}</div>`\n        : `<div class=\"grid\">${[\n            [\"Workflows\", docs(\"flow\").length],\n            [\"Active\", a.length],\n            [\"Successful\", ok],\n            [\n              \"Failed\",\n              j.filter((x) =>\n                [\"failed\", \"timeout\", \"interrupted\"].includes(x.state),\n              ).length,\n            ],\n            [\n              \"Success / finished\",\n              finished.length\n                ? Math.round((ok / finished.length) * 100) + \"%\"\n                : \"—\",\n            ],\n            [\n              \"Mean duration\",\n              finished.length\n                ? Math.round(\n                    finished.reduce((s, x) => s + x.ms, 0) / finished.length,\n                  ) + \" ms\"\n                : \"—\",\n            ],\n          ]\n            .map(([k, v]) => `<div class=\"box\">${k}<h2>${v}</h2></div>`)\n            .join(\n              \"\",\n            )}</div><p>Latest 100 runs · Server connected</p><h3>Completed nodes</h3><p>${user.usage.map((x) => esc(x.node) + \" × \" + x.n).join(\" · \") || \"No activity\"}</p><h3>Run trend · newest first</h3><p>${\n            j\n              .slice(0, 30)\n              .map((x) =>\n                x.state === \"success\" ? \"✓\" : x.ms == null ? \"○\" : \"×\",\n              )\n              .join(\" \") || \"No runs\"\n          }</p><h3>Controlled endpoint uptime</h3><p>${user.uptime.map((x) => esc(x.target) + \" \" + x.ok + \"/\" + x.n + \" (\" + Math.round((100 * x.ok) / x.n) + \"%)\").join(\" · \") || \"Run the uptime monitor to collect samples.\"}</p>${a.map((x, i) => `<p>${esc(x.v.f.name)} · ${x.v.next ? date(x.v.next) : \"Webhook\"} ${btn(\"off:\" + i, \"Deactivate\")}</p>`).join(\"\")}<h2>Saved workflows</h2><div class=\"grid\">${\n            cards(\n              docs(\"flow\").map((x) => x.v),\n              \"saved\",\n            ) || \"Save your first workflow from the editor.\"\n          }</div><h2>Recent runs</h2>${runs(j.slice(0, 6))}<h2>Internal inbox and stored records</h2>${[...docs(\"Inbox\"), ...docs(\"Store\")].map((x) => `<details><summary>${x.k} · ${date(x.at)}</summary><pre>${esc(json(x.v))}</pre></details>`).join(\"\") || \"No records yet.\"}`\n    }</section>`;\n}\nconst date = (t) =>\n  new Date(t).toLocaleString(\"en-IN\", { timeZone: \"Asia/Kolkata\" }) + \" IST\";\nfunction runs(js) {\n  return (\n    js\n      .map((j) =>\n        btn(\"inspect:\" + j.id, `${j.name} · ${j.state} · ${date(j.at)}`),\n      )\n      .join(\" \") || \"No runs yet.\"\n  );\n}\nfunction edit(t) {\n  clearTimeout(watch);\n  f = copy(t);\n  sel = f.nodes[0]?.id;\n  link = null;\n  logs = [];\n  undo = [];\n  redo = [];\n  zoom = innerWidth < 700 ? 0.68 : 1;\n  main.innerHTML =\n    header() +\n    `<div class=\"row toolbar\"><input id=\"title\" aria-label=\"Workflow name\">${btn(\"fold\", \"☰\")}${btn(\"undo\", \"↶\")}${btn(\"redo\", \"↷\")}${btn(\"minus\", \"−\")}${btn(\"plus\", \"+\")}${btn(\"layout\", \"Arrange\")}${btn(\"more\", \"Tools\")}${btn(\"guide\", \"Guide\")}${space}${btn(\"save\", \"Save\")}${btn(\"run\", \"▶ Run workflow\", \"primary\")}</div><div id=\"tour\"></div><div class=\"studio\"><aside id=\"lib\"><h3>Node library</h3><input id=\"filter\" placeholder=\"Find a node…\"><div id=\"types\"></div></aside><div class=\"canvas\"><div id=\"plane\"></div></div><aside id=\"config\"></aside></div><div class=\"log\" id=\"log\">Run the workflow to see step inputs and outputs.</div>`;\n  $(\"#title\").value = f.name;\n  $(\"#title\").onchange = (e) => change(() => (f.name = e.target.value));\n  $(\"#filter\").oninput = library;\n  library();\n  draw();\n  panel();\n  dragSetup();\n  tour();\n}\nfunction library() {\n  let html = \"\";\n  Object.keys(defaults).forEach((k, i) => {\n    if (!k.toLowerCase().includes($(\"#filter\").value.toLowerCase())) return;\n    if ([0, 4, 6, 18].includes(i))\n      html += `<small>${{ 0: \"TRIGGERS\", 4: \"NETWORK\", 6: \"DATA & LOGIC\", 18: \"OUTPUTS\" }[i]}</small>`;\n    html += btn(\"add:\" + k, \"＋ \" + k).replace(\n      \"<button\",\n      '<button draggable=\"true\"',\n    );\n  });\n  $(\"#types\").innerHTML = html;\n}\nconst node = (id) => f?.nodes.find((n) => n.id === id);\nfunction draw() {\n  let p = $(\"#plane\");\n  if (!p) return;\n  p.style.transform = \"scale(\" + zoom + \")\";\n  p.innerHTML =\n    `<svg width=\"7000\" height=\"4000\">${f.edges\n      .map(([a, b, l]) => {\n        let x = node(a).x + 158,\n          y = node(a).y + 42,\n          X = node(b).x,\n          Y = node(b).y + 42;\n        return `<path d=\"M${x} ${y} C${x + 44} ${y} ${X - 44} ${Y} ${X} ${Y}\" stroke=\"#9972ed\" fill=\"none\" stroke-width=\"2\"/><text x=\"${X - 36}\" y=\"${Y - 10}\" fill=\"#ab87fc\" font-size=\"12\">${esc(l)}</text>`;\n      })\n      .join(\"\")}</svg>` +\n    f.nodes\n      .map((n) => {\n        let l = logs.find((x) => x.id === n.id);\n        return `<button class=\"node ${sel === n.id ? \"chosen\" : \"\"} ${l?.status || \"\"}\" style=\"left:${n.x}px;top:${n.y}px\" data-id=\"${n.id}\"><span>${n.id.padStart(2, \"0\")} · ${l?.status || (triggers.includes(n.type) ? \"Trigger\" : \"Action\")}</span><b>◇</b>${esc(n.type)}</button>`;\n      })\n      .join(\"\");\n  $(\".mini\")?.remove();\n  p.insertAdjacentHTML(\n    \"afterend\",\n    `<svg class=\"mini\" width=\"122\" height=\"62\" viewBox=\"0 0 1600 950\">${f.nodes.map((n) => `<rect x=\"${n.x}\" y=\"${n.y}\" width=\"158\" height=\"84\" fill=\"#a477ff\"/>`).join(\"\")}</svg>`,\n  );\n  $(\".mini\").onclick = (e) =>\n    $(\".canvas\").scrollTo(\n      e.offsetX * 13 * zoom - 150,\n      e.offsetY * 15 * zoom - 100,\n    );\n}\nfunction panel() {\n  let n = node(sel),\n    el = $(\"#config\");\n  if (!n) {\n    el.innerHTML = \"Click or drag a node to start.\";\n    return;\n  }\n  let trigger = triggers.includes(n.type);\n  el.innerHTML = `<h3>${esc(n.type)} · ${n.id}</h3><p>${link ? \"Select the destination node\" : trigger ? \"Sample input · JSON\" : \"Edit settings below\"}</p>${trigger ? `<textarea id=\"input\">${esc(json(f.input))}</textarea>` : \"\"}${Object.entries(\n    n.c,\n  )\n    .map(\n      ([k, v]) =>\n        `<label>${esc(k)}${typeof v === \"object\" ? `<textarea data-k=\"${esc(k)}\">${esc(json(v))}</textarea>` : `<input data-k=\"${esc(k)}\" value=\"${esc(v)}\">`}</label>`,\n    )\n    .join(\"\")}\n<p>${esc({ Monitor: \"Controlled fixtures — healthy, failing, timeout\", If: \"Operators >, < or =\", Map: \"Use $field.path to read incoming data\", Text: \"upper, lower or trim\", Schedule: \"Five fields · Asia/Kolkata\", HTTP: \"Public BTC or an operator-approved API_URL\" }[n.type])}</p>\n<div class=\"row\">${btn(\"link\", link ? \"Cancel link\" : \"Connect →\", \"primary\")}${btn(\"duplicate\", \"Duplicate\")}${btn(\"remove\", \"Remove\")}${!trigger && ![\"Email\", \"Sheets\", \"Store\", \"Inbox\", \"Telegram\", \"HTTP\", \"GitHub\"].includes(n.type) ? btn(\"test\", \"Test with sample\") : \"\"}</div><br>${f.edges.map(([a, b, l], i) => (a === sel || b === sel ? btn(\"cut:\" + i, `${a} → ${b} ${l} ×`) : \"\")).join(\"\")}<p>Drag to move. Choose Connect, then click a target. Click a connection above to remove it.</p>`;\n  if (trigger)\n    $(\"#input\").onchange = (e) =>\n      change(() => (f.input = JSON.parse(e.target.value)));\n  el.querySelectorAll(\"[data-k]\").forEach(\n    (x) =>\n      (x.onchange = () =>\n        change(() => {\n          let k = x.dataset.k;\n          n.c[k] = typeof n.c[k] === \"string\" ? x.value : JSON.parse(x.value);\n        })),\n  );\n}\nfunction change(fn) {\n  let prev = copy(f);\n  try {\n    fn();\n  } catch {\n    toast(\"Invalid JSON. Previous value retained.\");\n    panel();\n    return;\n  }\n  undo.push(prev);\n  if (undo.length > 60) undo.shift();\n  redo = [];\n  refresh();\n}\nfunction refresh() {\n  logs = [];\n  $(\"#title\").value = f.name;\n  draw();\n  panel();\n  clearTimeout(auto);\n  let snapshot = copy(f);\n  auto = setTimeout(\n    () =>\n      api(\"save\", { f: snapshot, auto: true }).catch((e) => toast(e.message)),\n    800,\n  );\n}\nfunction add(type, x, y, c = defaults[type]) {\n  change(() => {\n    sel = String(1 + Math.max(0, ...f.nodes.map((n) => +n.id)));\n    f.nodes.push({\n      id: sel,\n      type,\n      c: copy(c),\n      x: x ?? 45 + (f.nodes.length % 5) * 192,\n      y: y ?? 330 + Math.floor(f.nodes.length / 5) * 108,\n    });\n  });\n}\nfunction select(id) {\n  if (link && link !== id) {\n    let t = node(link).type,\n      l = [\"If\", \"Switch\"].includes(t)\n        ? prompt(t === \"If\" ? \"true or false\" : \"Matching value\", \"true\")\n        : \"\";\n    if (l !== null) change(() => f.edges.push([link, id, l]));\n  }\n  sel = id;\n  link = null;\n  panel();\n  draw();\n}\nfunction dragSetup() {\n  let canvas = $(\".canvas\");\n  $(\"#types\").ondragstart = (e) =>\n    e.dataTransfer.setData(\"text/plain\", e.target.dataset.a.split(\":\")[1]);\n  canvas.ondragover = (e) => e.preventDefault();\n  canvas.ondrop = (e) => {\n    e.preventDefault();\n    let r = $(\"#plane\").getBoundingClientRect(),\n      t = e.dataTransfer.getData(\"text/plain\");\n    if (Object.hasOwn(defaults, t))\n      add(t, (e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom);\n  };\n  canvas.onpointerdown = (e) => {\n    let n = node(e.target.closest(\".node\")?.dataset.id),\n      x = e.clientX,\n      y = e.clientY,\n      X = n?.x ?? canvas.scrollLeft,\n      Y = n?.y ?? canvas.scrollTop,\n      moved = false,\n      prev = copy(f);\n    if (!n && e.pointerType === \"touch\") return;\n    document.onpointermove = (v) => {\n      let dx = v.clientX - x,\n        dy = v.clientY - y;\n      if (Math.abs(dx) + Math.abs(dy) < 5) return;\n      moved = true;\n      if (n) {\n        n.x = Math.max(8, X + dx / zoom);\n        n.y = Math.max(8, Y + dy / zoom);\n        draw();\n      } else canvas.scrollTo(X - dx, Y - dy);\n    };\n    document.onpointerup = () => {\n      document.onpointermove = document.onpointerup = null;\n      if (n) {\n        if (moved) {\n          undo.push(prev);\n          redo = [];\n          refresh();\n        } else select(n.id);\n      }\n    };\n  };\n}\nfunction download(x) {\n  let a = document.createElement(\"a\");\n  a.href = URL.createObjectURL(\n    new Blob([json(x)], { type: \"application/json\" }),\n  );\n  a.download = \"sj-automate.json\";\n  a.click();\n  setTimeout(() => URL.revokeObjectURL(a.href), 1000);\n}\nconst report = (r) =>\n  `<h3>Execution · ${esc(r.state)} ${r.ms == null ? \"\" : r.ms + \" ms\"}</h3>${r.logs.map((l) => `<details><summary>${esc(l.type)} · ${esc(l.status)} ${esc(l.error)} ${esc(l.branch)}</summary><pre>${esc(json(l))}</pre></details>`).join(\"\")}`;\nasync function poll(i) {\n  let r = await api(\"inspect\", { job: i });\n  if (i !== job || !$(\"#log\")) return;\n  logs = r.logs;\n  draw();\n  let busy = [\"queued\", \"running\"].includes(r.state);\n  $(\"#log\").innerHTML =\n    report(r) +\n    (busy ? \"Executing…\" : btn(\"logs\", \"Download logs\"));\n  if (busy) watch = setTimeout(() => poll(i), 250);\n}\nlet tips = [\n  \"Open Templates and choose Conditional decision.\",\n  \"Select Manual and inspect the sample input.\",\n  \"Add a Log from the library.\",\n  \"Select Math, choose Connect and click the new Log.\",\n  \"Select If and set its value to 8.\",\n  \"Click Run workflow.\",\n  \"Watch step statuses on the canvas.\",\n  \"Expand Math in the execution log to see the output.\",\n  \"Open Runs to review history.\",\n  \"Open Tools and export JSON.\",\n];\nfunction tour() {\n  $(\"#tour\").innerHTML =\n    guide < 0\n      ? \"\"\n      : `<div class=\"box\">${guide + 1}/10 · ${tips[guide]} ${btn(\"next\", \"Next\")} ${btn(\"skip\", \"Skip\")}</div>`;\n}\nasync function act(a) {\n  let [op, i] = a.split(\":\"),\n    n = node(sel);\n  switch (op) {\n    case \"close\":\n      dialog.close();\n      break;\n    case \"theme\":\n      document.body.classList.toggle(\"light\");\n      localStorage.theme = document.body.className;\n      break;\n    case \"peek\":\n      $(\"#hint\").textContent = [\n        \"Receive an enquiry as JSON.\",\n        \"Require a name and valid email format.\",\n        \"Write the lead to SQLite.\",\n        \"Inspect the response in the log.\",\n      ][i];\n      break;\n    case \"login\":\n    case \"register\":\n      modal(\n        a,\n        `<input id=\"username\" placeholder=\"Username\"><input id=\"password\" type=\"password\" placeholder=\"Password · 10+ characters\">${btn(\"auth:\" + a, \"Continue\", \"primary\")}`,\n      );\n      break;\n    case \"auth\":\n    case \"guest\":\n      await api(i || a, {\n        name: $(\"#username\")?.value,\n        password: $(\"#password\")?.value,\n      });\n      dialog.close();\n      await home();\n      break;\n    case \"templates\":\n    case \"dashboard\":\n      await home(a);\n      break;\n    case \"load\":\n    case \"saved\":\n      if (\n        op === \"load\" &&\n        templates[i].nodes.some((n) =>\n          [\"Email\", \"Sheets\", \"Telegram\"].includes(n.type),\n        )\n      ) {\n        toast(\n          \"Local-only integration. Choose a local execution or public API template.\",\n        );\n        break;\n      }\n      edit(op === \"load\" ? templates[i] : docs(\"flow\")[i].v);\n      break;\n    case \"new\":\n      edit(flow(\"Untitled \" + Date.now().toString().slice(-5), []));\n      break;\n    case \"account\":\n      user = await api(\"state\");\n      modal(\n        user.name,\n        (user.guest\n          ? \"<p>Use synthetic inputs only. Data expires one hour after session creation.</p>\" +\n            btn(\"reset\", \"Reset demo\")\n          : \"<p>Private demo workspace. Use synthetic data only. Sessions expire after one hour. External messaging and scheduling are disabled.</p>\") +\n          btn(\"logout\", \"Log out\"),\n      );\n      break;\n    case \"profile\":\n      await api(\"profile\", { name: $(\"#display\").value });\n      dialog.close();\n      break;\n    case \"vault\":\n      await api(\"secret\", {\n        name: $(\"#alias\").value,\n        value: $(\"#secret\").value,\n      });\n      await act(\"account\");\n      break;\n    case \"off\":\n    case \"forget\":\n      if (confirm(\"Remove this item?\")) {\n        let kind = op === \"off\" ? \"live\" : \"secret\";\n        await api(\"delete\", { name: docs(kind)[i].id, kind });\n        dialog.close();\n        await home(\"dashboard\");\n      }\n      break;\n    case \"logout\":\n    case \"reset\":\n      clearTimeout(auto);\n      await api(\"logout\");\n      location.href = op === \"reset\" ? \"/?demo\" : \"/\";\n      break;\n    case \"add\":\n      add(i);\n      break;\n    case \"link\":\n      link = link ? null : sel;\n      panel();\n      break;\n    case \"cut\":\n      change(() => f.edges.splice(i, 1));\n      break;\n    case \"remove\":\n      change(() => {\n        f.nodes = f.nodes.filter((x) => x !== n);\n        f.edges = f.edges.filter(([a, b]) => a !== sel && b !== sel);\n        sel = null;\n        link = null;\n      });\n      break;\n    case \"duplicate\":\n      add(n.type, n.x + 20, n.y + 100, n.c);\n      break;\n    case \"fold\":\n      $(\".studio\").classList.toggle(\"fold\");\n      break;\n    case \"plus\":\n    case \"minus\":\n      zoom = Math.min(2, Math.max(0.3, zoom + (a === \"plus\" ? 0.1 : -0.1)));\n      draw();\n      break;\n    case \"undo\":\n    case \"redo\": {\n      let [src, dest] = a === \"undo\" ? [undo, redo] : [redo, undo];\n      if (src.length) {\n        dest.push(copy(f));\n        f = src.pop();\n        link = null;\n        refresh();\n      }\n      break;\n    }\n    case \"layout\":\n      change(() => {\n        let levels = {},\n          count = {};\n        for (let j = 0; j < f.nodes.length; j++)\n          for (let [a, b] of f.edges)\n            levels[b] = Math.max(levels[b] || 0, (levels[a] || 0) + 1);\n        for (let n of f.nodes) {\n          let l = levels[n.id] || 0;\n          n.x = 30 + l * 208;\n          n.y = 90 + 120 * (count[l] || 0);\n          count[l] = (count[l] || 0) + 1;\n        }\n      });\n      break;\n    case \"test\": {\n      let sample = prompt(\"Input JSON for an isolated test\", json(f.input));\n      if (!sample) break;\n      let t = flow(\n        \"Step test \" + n.type,\n        [\"Manual\", [n.type, n.c]],\n        JSON.parse(sample),\n      );\n      let result = await api(\"run\", { f: t, key: crypto.randomUUID() });\n      let row;\n      do {\n        await new Promise((r) => setTimeout(r, 300));\n        row = await api(\"inspect\", result);\n      } while ([\"queued\", \"running\"].includes(row.state));\n      modal(\"Step test\", report(row));\n      break;\n    }\n    case \"save\":\n      clearTimeout(auto);\n      await api(\"save\", { f });\n      toast(\"Saved a version\");\n      break;\n    case \"run\":\n      if (f.nodes.some((x) => x.type === \"Webhook\")) {\n        modal(\n          \"Customer enquiry\",\n          `<p>Use synthetic information. Sandbox submissions use a session-authenticated trigger.</p><input id=\"customer\" value=\"${esc(f.input?.name)}\"><input id=\"email\" value=\"${esc(f.input?.email)}\">${btn(\"submit\", \"Submit enquiry\")}`,\n        );\n        break;\n      }\n    case \"submit\": {\n      let request = copy(f);\n      if (op === \"submit\") {\n        request.input = {\n          ...f.input,\n          name: $(\"#customer\").value,\n          email: $(\"#email\").value,\n        };\n        dialog.close();\n      }\n      if (\n        f.nodes.some(\n          (n) =>\n            [\"Email\", \"Telegram\", \"Sheets\"].includes(n.type) ||\n            (n.type === \"HTTP\" && n.c.method !== \"GET\"),\n        ) &&\n        !confirm(\"Authorize this run and configured external actions?\")\n      )\n        return;\n      clearTimeout(watch);\n      $(\"#log\").textContent = \"Executing on the server…\";\n      job = (\n        await api(op === \"submit\" ? \"enquiry\" : \"run\", {\n          f: request,\n          key: crypto.randomUUID(),\n        })\n      ).job;\n      await poll(job);\n      break;\n    }\n    case \"cancel\":\n      await api(\"cancel\", { job });\n      break;\n    case \"logs\":\n      download(logs);\n      break;\n    case \"history\":\n      user = await api(\"state\");\n      modal(\n        \"Execution history\",\n        '<input id=\"q\" placeholder=\"Filter by name or outcome\"><div id=\"matches\"></div>',\n      );\n      $(\"#q\").oninput = () =>\n        ($(\"#matches\").innerHTML = runs(\n          user.jobs.filter((x) =>\n            String(x.name + \" \" + x.state)\n              .toLowerCase()\n              .includes($(\"#q\").value.toLowerCase()),\n          ),\n        ));\n      $(\"#q\").oninput();\n      break;\n    case \"inspect\":\n      modal(\n        \"Run details\",\n        report(await api(\"inspect\", { job: i })) +\n          btn(\"reopen:\" + i, \"Open snapshot for review or retry\"),\n      );\n      break;\n    case \"reopen\":\n      dialog.close();\n      edit(await api(\"snapshot\", { job: i }));\n      toast(\"Review completed steps before re-running.\");\n      break;\n    case \"search\":\n      user = await api(\"state\");\n      modal(\n        \"Command palette\",\n        '<input id=\"q\" placeholder=\"Search workflows or actions\"><div id=\"matches\"></div>',\n      );\n      $(\"#q\").oninput = () =>\n        ($(\"#matches\").innerHTML = [\n          ...[\"dashboard\", \"templates\", \"history\", \"new\"].map((x) => [x, x]),\n          ...templates.map((x, i) => [\"load:\" + i, x.name]),\n          ...docs(\"flow\").map((x, i) => [\"saved:\" + i, x.id]),\n        ]\n          .filter((x) =>\n            x[1].toLowerCase().includes($(\"#q\").value.toLowerCase()),\n          )\n          .map((x) => btn(\"go:\" + x[0].replace(\":\", \"/\"), x[1]))\n          .join(\" \"));\n      $(\"#q\").oninput();\n      $(\"#q\").focus();\n      break;\n    case \"go\":\n      dialog.close();\n      return act(i.replace(\"/\", \":\"));\n    case \"guide\":\n      guide = 0;\n      tour();\n      break;\n    case \"skip\":\n    case \"next\":\n      guide = a === \"skip\" || guide === 9 ? -1 : guide + 1;\n      tour();\n      break;\n    case \"more\":\n      modal(\n        \"Workflow tools\",\n        `<div class=\"row\">${btn(\"validate\", \"Validate\")}${btn(\"export\", \"Export JSON\")}${btn(\"versions\", \"Versions\")}${\"\"}</div><label>Import a workflow JSON file<input type=\"file\" id=\"file\" accept=\".json\"></label><label>Rule assistant<input id=\"request\" placeholder=\"Check an API hourly and email on error\"></label>${btn(\"generate\", \"Generate draft\")}<p>Review before running. Supports lead, price, email, website and math keywords.</p><pre>${esc(\n          f.nodes\n            .map(\n              (n) =>\n                n.id +\n                \" \" +\n                n.type +\n                \" → \" +\n                f.edges\n                  .filter((e) => e[0] === n.id)\n                  .map((e) => e[1])\n                  .join(\",\"),\n            )\n            .join(\"\\n\"),\n        )}</pre>`,\n      );\n      $(\"#file\").onchange = async (e) => {\n        let x = JSON.parse(await e.target.files[0].text());\n        await api(\"validate\", { f: x });\n        dialog.close();\n        edit(x);\n      };\n      break;\n    case \"generate\": {\n      let s = $(\"#request\").value.toLowerCase(),\n        t = s.includes(\"email\")\n          ? flow(\"Hourly failure email\", [\n              \"Schedule\",\n              \"Monitor\",\n              [\"If\", { field: \"ok\", op: \"=\", value: true }],\n              ...splitEmail(),\n            ])\n          : templates[\n              s.includes(\"lead\")\n                ? 5\n                : s.includes(\"price\")\n                  ? 6\n                  : s.includes(\"math\")\n                    ? 2\n                    : 4\n            ];\n      dialog.close();\n      edit(t);\n      toast(\"Draft only. Review target and settings.\");\n      break;\n    }\n    case \"versions\": {\n      let rows = await api(\"versions\", { name: f.name });\n      modal(\n        \"Restore version\",\n        rows.map((x, i) => btn(\"restore:\" + i, date(x.at))).join(\"\") ||\n          \"Save a version first.\",\n      );\n      dialog.rows = rows;\n      break;\n    }\n    case \"restore\":\n      dialog.close();\n      edit(JSON.parse(dialog.rows[i].v));\n      break;\n    case \"validate\":\n      await api(\"validate\", { f });\n      dialog.close();\n      toast(\"Valid graph\");\n      break;\n    case \"export\":\n      download(f);\n      dialog.close();\n      break;\n    case \"activate\":\n      if (\n        confirm(\n          \"Enable this snapshot including any configured external actions?\",\n        )\n      ) {\n        let r = await api(\"activate\", { f });\n        if (r.hook)\n          modal(\"Copy the webhook secret once\", `<pre>${esc(r.hook)}</pre>`);\n        else {\n          dialog.close();\n          toast(\"Schedule enabled\");\n        }\n      }\n      break;\n  }\n}\nfunction splitEmail() {\n  return [\n    [\"Log\", {}, 3, \"true\"],\n    [\"Email\", {}, 3, \"false\"],\n  ];\n}\ndocument.onclick = (e) => {\n  let a = e.target.closest(\"[data-a]\")?.dataset.a;\n  if (a) act(a);\n};\ndocument.onkeydown = (e) => {\n  if (!user || dialog.open || !(e.ctrlKey || e.metaKey)) return;\n  if (e.key === \"k\") {\n    e.preventDefault();\n    act(\"search\");\n    return;\n  }\n  if (!$(\"#plane\") || e.target.matches(\"textarea,input\")) return;\n  let op = { s: \"save\", z: \"undo\", y: \"redo\" }[e.key];\n  if (op) {\n    e.preventDefault();\n    act(op);\n  }\n  if (e.key === \"c\" && node(sel)) clip = copy(node(sel));\n  if (e.key === \"v\" && clip) add(clip.type, clip.x + 25, clip.y + 110, clip.c);\n};\nif (location.search === \"?demo\") {\n  history.replaceState({}, \"\", \"/\");\n  act(\"guest\");\n} else\n  api(\"state\")\n    .then(() => home(\"dashboard\"))\n    .catch(landing);\n","/catalog.js":"export const defaults = {\n  Manual: {},\n  Webhook: {},\n  Schedule: { cron: \"0 * * * *\" },\n  Interval: { minutes: 5 },\n  HTTP: {\n    url: \"https://api.coinbase.com/v2/prices/BTC-USD/spot\",\n    method: \"GET\",\n    headers: {},\n    query: {},\n    body: {},\n    timeout: 4000,\n    retries: 1,\n    credential: \"\",\n    auth: \"Bearer\",\n  },\n  Monitor: { target: \"healthy\", timeout: 450, retries: 1 },\n  Map: { fields: { value: \"$value\" } },\n  Set: { key: \"value\", value: 10 },\n  If: { field: \"value\", op: \">\", value: 5 },\n  Switch: { field: \"value\" },\n  Delay: { ms: 500 },\n  Filter: { field: \"value\", op: \">\", value: 0 },\n  Merge: {},\n  Split: { field: \"items\" },\n  Aggregate: { field: \"value\" },\n  Date: { zone: \"Asia/Kolkata\" },\n  Text: { field: \"name\", mode: \"upper\" },\n  Math: { field: \"value\", op: \"*\", by: 2 },\n  Validate: { required: \"name,email\" },\n  Respond: {},\n  Log: { label: \"Result\" },\n  Store: {},\n  Report: {},\n  Inbox: { cooldown: 0 },\n  Email: { credential: \"smtp\", subject: \"Enquiry received\" },\n  Sheets: { credential: \"google\" },\n  Telegram: { credential: \"bot\", cooldown: 3600 },\n  GitHub: { repo: \"shubhamjadhav0715/sj-automate\" },\n};\nexport const triggers = Object.keys(defaults).slice(0, 4);\nexport function flow(\n  name,\n  steps,\n  input = { value: 12, name: \"Asha\", email: \"demo@example.invalid\" },\n) {\n  let nodes = steps.map((step, i) => {\n    let [type, c = {}, parent = i, branch = \"\"] =\n      typeof step === \"string\" ? [step] : step;\n    return {\n      id: String(i + 1),\n      type,\n      c: { ...defaults[type], ...c },\n      x: 40 + parent * 205,\n      y: branch === \"false\" ? 260 : 108,\n      parent,\n      branch,\n    };\n  });\n  return {\n    name,\n    input,\n    nodes,\n    edges: nodes.slice(1).map((n) => [String(n.parent), n.id, n.branch]),\n  };\n}\nconst split = (a, b, p = 2) => [\n  [a, {}, p, \"true\"],\n  [b, {}, p, \"false\"],\n];\nconst lead = [\"Webhook\", \"Validate\", \"Store\"],\n  price = [\n    \"Schedule\",\n    \"HTTP\",\n    [\n      \"Map\",\n      { fields: { price: \"$body.data.amount\", source: \"$source\", at: \"$at\" } },\n    ],\n    [\"If\", { field: \"price\", value: 50000 }],\n  ];\nexport const templates = [\n  flow(\"Conditional decision\", [\"Manual\", \"If\", ...split(\"Math\", \"Log\")]),\n  flow(\"JSON transformation\", [\n    \"Manual\",\n    \"Text\",\n    [\"Map\", { fields: { customer: \"$text\" } }],\n  ]),\n  flow(\"Mathematical calculation\", [\"Manual\", \"Math\", \"Log\"]),\n  flow(\"Public BTC price\", [\"Manual\", \"HTTP\"]),\n  flow(\"Website uptime monitor\", [\n    \"Interval\",\n    \"Monitor\",\n    [\"If\", { field: \"ok\", op: \"=\", value: true }],\n    ...split(\"Log\", \"Inbox\", 3),\n  ]),\n  flow(\"Lead management · sandbox\", [...lead, \"Respond\"]),\n  flow(\"Live crypto alert · inbox\", [\n    ...price,\n    [\"Inbox\", { cooldown: 3600 }, 4, \"true\"],\n    [\"Log\", {}, 4, \"false\"],\n  ]),\n  flow(\"Scheduled API fetcher\", [\"Schedule\", \"HTTP\", \"Store\"]),\n  flow(\"Daily business report\", [\n    [\"Schedule\", { cron: \"0 9 * * *\" }],\n    \"Report\",\n    \"Inbox\",\n  ]),\n  flow(\"Webhook processing\", [\"Webhook\", \"Text\", \"Respond\"]),\n  flow(\"Conditional alert\", [\"Manual\", \"If\", ...split(\"Inbox\", \"Log\")]),\n  flow(\"GitHub activity\", [\"Manual\", \"GitHub\", \"Inbox\"]),\n  flow(\"Email notification\", [\"Manual\", \"Email\"]),\n  flow(\"Sheets automation\", [\"Manual\", \"Sheets\"]),\n  flow(\"Telegram notification\", [\"Manual\", \"Telegram\"]),\n  flow(\"Automatic lead management\", [...lead, \"Sheets\", \"Email\"]),\n  flow(\"Crypto alert · Telegram\", [...price, [\"Telegram\", {}, 4, \"true\"]]),\n];\n","/style.css":"* {\n  box-sizing: border-box;\n}\nbody {\n  --bg: #0c0b14;\n  --card: #151421;\n  --line: #302e43;\n  --text: #f5f3ff;\n  --dim: #aaa8c3;\n  --pop: #bc9aff;\n  --green: #5ce1bd;\n  color-scheme: dark;\n  margin: 0;\n  background: var(--bg);\n  color: var(--text);\n  font:\n    14px/1.55 system-ui,\n    sans-serif;\n}\nbody.light {\n  color-scheme: light;\n  --bg: #f6f5fb;\n  --card: white;\n  --line: #dbd9e7;\n  --text: #211937;\n  --dim: #655e79;\n  --pop: #7040b9;\n  --green: #057763;\n}\nbutton,\ninput,\nselect,\ntextarea,\n.box,\ndialog,\noutput {\n  font: inherit;\n  color: inherit;\n  background: var(--card);\n  border: 1px solid var(--line);\n  border-radius: 10px;\n  padding: 8px 12px;\n}\nbutton,\na {\n  cursor: pointer;\n  transition: 0.16s;\n}\nbutton:hover,\na:hover,\n.chosen {\n  border-color: var(--pop);\n  color: var(--pop);\n}\n.primary,\ni {\n  background: linear-gradient(125deg, #9559fc, #6834dc);\n  color: white;\n  font-weight: 650;\n  border-color: #ab81ff77;\n  box-shadow: 0 4px 24px #8240f526;\n}\n.primary:hover {\n  color: white;\n  filter: brightness(1.14);\n}\ni {\n  display: inline-grid;\n  place-content: center;\n  width: 36px;\n  height: 36px;\n  border-radius: 12px 4px;\n  font-size: 17px;\n  letter-spacing: -2px;\n  margin-right: 9px;\n}\nstrong {\n  font-size: 18px;\n  letter-spacing: -0.7px;\n  white-space: nowrap;\n}\nb,\nem,\na {\n  color: var(--pop);\n  font-style: normal;\n}\nsmall,\np,\nlabel {\n  color: var(--dim);\n}\nsmall {\n  font-size: 12px;\n}\nheader,\n.row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex-wrap: wrap;\n}\nheader {\n  padding: 15px 3%;\n  border-bottom: 1px solid var(--line);\n}\n.space {\n  flex: 1;\n}\nsection {\n  width: min(1120px, 94%);\n  margin: 24px auto;\n}\nh1,\nh2,\nh3,\np {\n  margin: 0 0 14px;\n}\nh1 {\n  font-size: clamp(42px, 6.4vw, 86px);\n  line-height: 1.01;\n  letter-spacing: -0.065em;\n}\nh2 {\n  letter-spacing: -1px;\n}\nh3 {\n  font-size: 16px;\n}\n.hero {\n  text-align: center;\n  padding: 7vh 3% 4vh;\n  background: radial-gradient(ellipse closest-side, #8945ff26, transparent);\n}\n.hero p {\n  font-size: 17px;\n  max-width: 540px;\n  margin: 20px auto;\n}\n.hero button {\n  padding: 13px 22px;\n}\n.tag {\n  font: 600 11px monospace;\n  letter-spacing: 2px;\n  color: var(--green);\n  margin: 12px 0 20px;\n}\n.grid {\n  display: grid;\n  gap: 14px;\n  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));\n}\n.box {\n  padding: 18px;\n  text-align: left;\n}\n.box:hover {\n  border-color: var(--pop);\n}\n.studio {\n  display: grid;\n  grid-template-columns: 195px minmax(0, 1fr) 278px;\n  border-block: 1px solid var(--line);\n}\naside {\n  padding: 14px;\n  background: var(--card);\n  max-height: 65vh;\n  overflow: auto;\n}\naside button {\n  display: block;\n  text-align: left;\n  width: 100%;\n  margin-bottom: 5px;\n}\ninput,\ntextarea,\nselect {\n  width: 100%;\n  min-width: 0;\n  color: var(--text);\n  margin: 4px 0 10px;\n  background: var(--bg);\n}\ntextarea,\npre {\n  font: 13px/1.6 monospace;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\ntextarea {\n  height: 120px;\n}\n#title {\n  width: min(295px, 100%);\n  font-weight: 650;\n  margin: 0;\n}\n.toolbar {\n  padding: 12px 2%;\n}\n.canvas {\n  position: relative;\n  overflow: auto;\n  height: 65vh;\n  min-height: 350px;\n  background:\n    radial-gradient(var(--line) 1px, transparent 1px) 0 0/19px 19px,\n    radial-gradient(ellipse at center, #6136bd14, transparent);\n}\n#plane {\n  width: 1600px;\n  height: 950px;\n  transform-origin: 0 0;\n  position: absolute;\n}\n.node {\n  position: absolute;\n  width: 158px;\n  height: 84px;\n  text-align: left;\n  box-shadow: 0 7px 18px #0002;\n  touch-action: none;\n  user-select: none;\n  border-radius: 15px;\n  padding: 12px;\n  cursor: grab;\n}\n.node span {\n  color: var(--pop);\n  font: 12px monospace;\n  display: block;\n  margin-bottom: 6px;\n}\n.node b {\n  float: right;\n  color: var(--green);\n}\n.node:after,\n.node:before {\n  content: \"\";\n  position: absolute;\n  background: #a579ff;\n  width: 9px;\n  height: 9px;\n  border-radius: 50%;\n  top: 37px;\n  right: -5px;\n}\n.node:before {\n  left: -5px;\n}\n.done {\n  border-color: var(--green);\n}\n.failed {\n  border-color: #fa7388;\n}\n.skipped {\n  opacity: 0.57;\n}\n.running {\n  box-shadow: 0 0 24px #9660ff77;\n}\nsvg {\n  position: absolute;\n  pointer-events: none;\n}\n.mini {\n  position: sticky;\n  left: 10px;\n  top: 10px;\n  background: var(--card);\n  border: 1px solid var(--line);\n  border-radius: 8px;\n  pointer-events: auto;\n  cursor: pointer;\n}\n.log {\n  padding: 16px 3%;\n}\ndetails {\n  border-bottom: 1px solid var(--line);\n  padding: 10px;\n  overflow-wrap: anywhere;\n}\nsummary {\n  cursor: pointer;\n}\ndialog {\n  width: min(530px, 94vw);\n  max-height: 88vh;\n  padding: 22px;\n}\ndialog::backdrop {\n  background: #050410bd;\n  backdrop-filter: blur(4px);\n}\noutput {\n  display: none;\n  position: fixed;\n  bottom: 20px;\n  right: 4%;\n  max-width: 90%;\n  z-index: 4;\n  border-color: var(--pop);\n}\n.preview {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  gap: 12px;\n  padding: 35px 8px;\n  background:\n    radial-gradient(var(--line) 1px, transparent 1px) 0 0/17px 17px,\n    var(--card);\n  flex-wrap: wrap;\n}\n.preview button {\n  padding: 16px;\n}\n.fold {\n  grid-template-columns: minmax(0, 1fr) 278px;\n}\n.fold #lib {\n  display: none;\n}\n@media (max-width: 920px) {\n  .studio,\n  .fold {\n    grid-template-columns: 1fr;\n  }\n  .canvas {\n    height: 44vh;\n  }\n  #lib {\n    max-height: 134px;\n  }\n  #lib button {\n    width: auto;\n    display: inline-block;\n    margin: 2px;\n  }\n  aside {\n    max-height: none;\n  }\n  .mini {\n    display: none;\n  }\n  header button,\n  .toolbar button {\n    padding: 7px 9px;\n    font-size: 13px;\n  }\n  .hero {\n    padding-top: 40px;\n  }\n  .preview {\n    gap: 5px;\n  }\n  .preview button {\n    padding: 9px;\n  }\n}\n","/README.md":"# SJ Automate\n\n**Automate Anything. Build Without Limits.**  \nShubham Jadhav · [Source](https://github.com/shubhamjadhav0715/sj-automate) · [Interview & resume](INTERVIEW.md) · [Release audit](STATUS.md) · [API](openapi.json)\n\nA visual workflow builder for routing enquiries, transforming JSON and testing incident alerts. The browser draws the graph. A Node.js worker executes each step and saves results in SQLite. Hosted sandbox with on-demand runs. Private integrations are available only in the local edition and remain unverified.\n\n![Studio showing a completed branch](desktop.png)\n\n[Landing](landing.png) · [Tablet](tablet.png) · [Mobile](mobile.png)\n\n## Run in five minutes\n\n1. Install Node.js 24 with npm. Extract the complete release into a writable folder. Windows users can double-click **Start-SJ-Automate.cmd**. First install needs internet for npm. The launcher generates a local vault key only when .env is absent.\n2. On other systems use the commands below from the project root. The app works without a vault key except for credentials. Use a private .env and back it up separately from any shared files.\n3. Open http://127.0.0.1:8766/ and click **Try Live Demo**. Choose Conditional decision, change the input value to 20 and run. Expand Math to see 40. Try 2 and inspect the skipped Math branch. Tools exports JSON.\n4. For a persistent account, log out and register locally with a username and a password of at least ten characters. Choose Website uptime monitor, set the target to failing and run. Save creates a version. Tools → Activate snapshot starts polling every five minutes. Overview deactivates the saved schedule. Editing a draft does not change the active snapshot until activated again.\n\n```sh\nnpm ci --ignore-scripts\nnpm test\nnpm start\n```\n\nFor updates, stop Node, back up the entire data directory and .env, and replace only application files. Keep the same working directory. Never start two workers against this database. The laptop must remain awake. If a port is busy, close the other instance. For an alternate PORT open the corresponding address manually.\n\n## Building a flow\n\nUse New. Add exactly one trigger. Click or drag an action into the dotted canvas. Select its parent, click Connect and then the child. If expects true or false, Switch expects the matching string. Select an edge label in the right panel to disconnect. Pan on blank space. Arrange places downstream steps in columns. Ctrl/Cmd with S saves, K searches, C and V copy a selected node, Z and Y undo and redo. Drafts autosave by name after 800 ms. Give copies unique names. Import validated graphs through Tools. See the numbered [examples](examples) in template order.\n\n- Set and Map accept literal values and dollar-prefixed own-property paths like $body.data.amount. Math accepts +, -, * and /. If and Filter accept >, < or =. Switch uses exact string matches. Filter drops a whole item. Split extracts an array, Aggregate sums its numeric field. There is no automatic loop over items.\n- Monitor targets healthy, failing and timeout call local controlled HTTP endpoints. Default timeout is 450 ms. Failure branches can complete successfully. Monitor uptime counts final sampled outcomes for each controlled target, not the availability of an outside service.\n- Clock schedules use five-field cron in Asia/Kolkata. Intervals use whole minutes from activation. One overdue run is queued on wake, then next due time is calculated from now. Guest schedules execute on demand only.\n- Registered users can activate a Webhook graph. Copy its one-time secret, then POST JSON to /api/v1/hook with X-Hook set to that value, a unique key of at least 12 characters and input. Set wait to true for up to five seconds to get a completed Respond output. Otherwise expect HTTP 202. Deactivating revokes the key. Duplicate event keys return the same job while retained. The sandbox form posts directly to /api/v1/enquiry with the session cookie.\n- Runs shows logged steps. Open a snapshot to review before replay. Check external receipts first. A repeated run can repeat completed side effects.\n\n## Architecture\n\n```mermaid\nflowchart TD\n  A[Browser editor] --> B[HTTP session API]\n  C[Authenticated webhook] --> B\n  B --> D[(SQLite jobs)]\n  E[IST scheduler] --> D\n  D --> F[Single worker pool]\n  F --> G[DAG executor]\n  G --> H[Approved adapters]\n  G --> I[Step logs]\n  I --> A\n```\n\n```mermaid\nerDiagram\n USERS ||--o{ SESSIONS : authenticates\n USERS ||--o{ DOCS : owns\n USERS ||--o{ JOBS : queues\n USERS { string u PK\n string name UK\n blob hash\n int expires }\n SESSIONS { string token PK\n string u FK\n int until }\n DOCS { string u FK\n string k\n string id\n int at\n json v }\n JOBS { string id PK\n string u FK\n string key\n json f\n json logs\n string state\n int ms }\n```\n\nNode 24 provides SQLite, crypto and HTTP. Native browser modules and SVG keep installation small and avoid a frontend build service. SQLite WAL replaces separate MongoDB and Redis processes for one laptop. This choice limits horizontal scaling. The docs key is (owner, kind, id). Kinds include flow, version, live, cool, secret, profile, Store, Inbox and audit. Each graph embeds nodes, edges and sample input. Jobs snapshot the graph and step logs together. Templates are versioned in catalog.js. The queue index orders by state and time. A unique owner and event key prevents duplicate inserts. Account rows have no expiry. Guests expire after an hour with minute cleanup. Up to 100 recent documents per kind per owner are retained. Jobs expire after 30 days or approximately 100 finished runs. Deletion cascades to dependent rows.\n\n## Integration setup\n\nAll private actions require a trusted local operator. No service credentials are bundled. Never put secrets in sample data, request bodies, headers, query strings or a workflow file. Keep defaults disabled until you own the accounts, control the recipient and have reviewed every enabled graph.\n\n1. For manual setup copy .env.example to .env. Generate a key locally with the command below and put the result in VAULT_KEY. Restart, sign in and open the username menu. Store aliases there. Losing the key makes the vault unreadable.\n2. Gmail SMTP uses implicit TLS on port 465. Set SMTP_USER, set TEST_TO to your approved test mailbox and store a compatible app password under smtp. Email sends JSON to that fixed address. It does not email submitted customers.\n3. Google Sheets requires a Sheets write-scoped OAuth access token under google and SHEET_ID of an authorized test sheet. Rows append a timestamp and JSON as RAW. Replace expired tokens manually.\n4. Telegram uses a bot token under bot and an approved CHAT_ID. Enable ALLOW_SEND=yes only after checking all recipient settings. Restart. Each send is a real action. Cooldown is scoped to workflow name, channel and credential. Failed attempts also consume the cooldown.\n5. Public HTTP uses the Coinbase BTC-USD spot endpoint. The GitHub node reads the latest public commit. Guests can only read this project. An operator may set API_URL to one exact trusted HTTPS endpoint. Private HTTP supports GET, POST, PUT, PATCH, DELETE, query fields, a static JSON body, Accept, X-Client and X-Request-ID. Reference a vault alias starting with api- and choose Bearer or key for X-API-Key. Authenticated response bodies are intentionally omitted. No redirects or arbitrary destinations.\n6. Start with the internal inbox template. Confirm source, time and price in the HTTP log before considering Telegram. Never treat a failed fetch as a price. No trading functions exist.\n\n```sh\nnode -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"\n```\n\n## Deployment and testing\n\nRun npm test from a clean install. Run node bench.js for CPU-only timing. Browser tests require Python Playwright and a Chromium executable. Set CHROMIUM to its path and run python browser.py. The test creates a temporary DB and rewrites the four screenshot files.\n\nFor a hosted guest-only install use a free, already authorized VM with a persistent volume. Verify account quotas first. Install Node 24, run npm ci --ignore-scripts --omit=dev, set NODE_ENV=production and start npm start under a single supervised unprivileged process with a persistent working directory. Keep port 8766 loopback-only. Proxy an HTTPS hostname to 127.0.0.1:8766 using Caddy or another TLS reverse proxy. Limit requests at the proxy, cap disk space, omit all private keys and use a fresh database. Check HTTPS, cookies, guest expiry, server restart, rate limits and a real workflow before sharing. Production mode disables registration, sign-in, activation and external hooks. Existing local databases must never be published. The root page is the guest entry point. The hosted edition uses a separate Worker and D1 adapter.\n\n[Render free restrictions](https://render.com/docs/free) exclude persistent disks. [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) requires account eligibility and capacity and idle instances can be reclaimed. No VM or billing account was provisioned. Static hosting alone cannot run this worker.\n"};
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

const enc = new TextEncoder();
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
const sha = async (value) =>
  hex(await crypto.subtle.digest("SHA-256", enc.encode(value)));
async function derive(password, salt) {
  const raw = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: enc.encode(salt),
        iterations: 100000,
      },
      raw,
      256,
    ),
  );
}
function session(token, guest) {
  return reply({ guest }, 200, {
    "Set-Cookie":
      "__Host-sj=" +
      token +
      "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600",
  });
}
async function authenticate(op, req, sql, now) {
  let bucket = await sha(
    (req.headers.get("cf-connecting-ip") || "shared") + Math.floor(now / 60000),
  );
  await sql("DELETE FROM throttle WHERE until_ms<?", now).run();
  let count = await sql(
    "INSERT INTO throttle VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n",
    bucket,
    now + 60000,
  ).first();
  if (count.n > 15) return reply({ error: "Please wait a minute" }, 429);
  await sql(
    "DELETE FROM studio_guest WHERE expires<? AND expires>0",
    now,
  ).run();
  let token = uid(),
    sid = await sha(token);
  let state = {
    name: "Guest",
    guest: true,
    docs: [],
    jobs: [],
    usage: [],
    uptime: [],
    cool: {},
    times: [],
  };
  if (op === "guest") {
    let result = await sql(
      "INSERT INTO studio_guest SELECT ?,?,0,? WHERE (SELECT COUNT(*) FROM studio_guest WHERE expires>0)<250",
      sid,
      now + 3600000,
      JSON.stringify(state),
    ).run();
    check(result.meta.changes, "Sandbox capacity reached");
    return session(token, true);
  }
  const { name, password } = await req.json();
  check(
    typeof name === "string" &&
      /^[A-Za-z0-9_-]{3,32}$/.test(name) &&
      typeof password === "string" &&
      password.length >= 10 &&
      password.length <= 128,
    "Use a 3–32 character username and 10–128 character password",
  );
  const account = await sql("SELECT * FROM members WHERE name=?", name).first();
  const salt = account?.salt || uid(),
    digest = await derive(password, salt);
  if (op === "register") {
    check(!account, "Choose another username");
    const owner = "account-" + uid();
    let added = await sql(
      "INSERT INTO members SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM members)<500",
      name,
      salt,
      digest,
      owner,
      sid,
      now + 3600000,
    ).run();
    check(added.meta.changes, "Account capacity reached");
    await sql(
      "INSERT INTO studio_guest VALUES(?,0,0,?)",
      owner,
      JSON.stringify({ ...state, name, guest: false }),
    ).run();
  } else {
    check(account && account.digest === digest, "Login failed");
    await sql(
      "UPDATE members SET token=?,until_ms=? WHERE name=?",
      sid,
      now + 3600000,
      name,
    ).run();
  }
  return session(token, false);
}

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
