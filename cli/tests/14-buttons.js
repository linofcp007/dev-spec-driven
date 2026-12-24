"use strict";
// The browser commands (1.64): dev-spec buttons (cli/buttons.js) and dev-spec demo (cli/demo.js) over cli/browser.js. The refusals and the
// rules run everywhere; the rows that drive a browser need Playwright — DEV_SPEC_TEST_PLAYWRIGHT=<folder with playwright-core>, or the user's
// own ~/.dev-spec/browser — and are skipped without it.

const fs = require("fs");
const http = require("http");
const { spawn } = require("child_process");
const os = require("os");
const path = require("path");

exports.run = async ({ skip, all, spawnIn, tmp, CLI, require, __dirname }) => {
  const js = JSON.stringify;
  const BR = require(path.join(__dirname, "browser.js")), W = require(path.join(__dirname, "buttons.js")), D = require(path.join(__dirname, "demo.js"));
  const p = path.join(tmp, "walk");
  fs.mkdirSync(p, { recursive: true });
  const none = path.join(tmp, "no-playwright");
  fs.mkdirSync(none, { recursive: true });
  const run = (...a) => spawnIn([...a, "--project", p, "--playwright", none], { cwd: p });
  const code = (r) => { try { return JSON.parse(r.stdout).code; } catch { return null; } };

  { // which address, whose Playwright
    const rule = (u, remote) => { const r = BR.originRule(u, remote); return r.ok ? "ok" : r.code; };
    const mine = path.join(tmp, "mine"), theirs = path.join(tmp, "theirs");
    for (const [dir, v] of [[mine, "1.0.0"], [theirs, "2.0.0"]]) {
      const m = path.join(dir, "node_modules", "playwright-core");
      fs.mkdirSync(m, { recursive: true });
      fs.writeFileSync(path.join(m, "package.json"), js({ name: "playwright-core", version: v, main: "index.js" }));
      fs.writeFileSync(path.join(m, "index.js"), "module.exports = { chromium: {} };\n");
    }
    const found = (o) => BR.findPlaywright({ env: {}, cwd: p, userFolder: none, ...o });
    all("1.64 browser: this machine's addresses unless --remote, never credentials in one; the user's own Playwright before the project's, a named folder alone", {
      local: () => ["http://localhost:3000/", "http://127.0.0.1:1/x", "http://[::1]:8080/", "https://localhost/"].every((u) => rule(u) === "ok"),
      remote: () => ["https://example.com/", "http://localhost.evil.example/", "http://192.168.1.4/"].every((u) => rule(u) === "not-local" && rule(u, true) === "ok"),
      bad: () => ["file:///etc/passwd", "javascript:alert(1)", "localhost:3000", "", "ftp://localhost/"].every((u) => rule(u, true) === "bad-url") && rule("http://a:b@localhost/") === "url-credentials",
      order: () => found({ userFolder: mine, projectDir: theirs }).version === "1.0.0" && found({ projectDir: theirs }).version === "2.0.0",
      named: () => found({ named: mine, projectDir: theirs }).version === "1.0.0" && found({ named: none, userFolder: mine, projectDir: theirs }).ok === false && found({ env: { DEV_SPEC_PLAYWRIGHT: none }, projectDir: theirs }).code === "no-playwright",
    });
  }

  { // the steps: data, checked whole before a browser starts
    const T = { role: "button", name: "Buy" };
    const bad = [[], "x", [{}], [{ click: T, hover: T }], [{ click: "button" }], [{ click: { role: "button", css: ".x" } }], [{ click: { ...T, script: "x" } }], [{ click: { css: "" } }], [{ click: { ...T, nth: 0 } }], [{ fill: T }],
      [{ fill: T, with: "a", withEnv: "B" }], [{ goto: 5 }], [{ pause: 31 }], [{ pause: "1" }], [{ press: "Enter", on: "x" }], [{ eval: "x" }], [{ click: T, say: "x" }], [{ constructor: T }], Array(201).fill({ pause: 1 })];
    const good = [{ goto: "/a" }, { click: T }, { fill: { label: "E-mail" }, with: "" }, { fill: { css: "#p" }, withEnv: "PASS" }, { choose: { label: "Size" }, with: "M" }, { press: "Enter" }, { press: "Tab", on: { text: "x" } }, { hover: { ...T, nth: 2 } },
      { show: { testid: "a" } }, { expect: { placeholder: "a" } }, { pause: 0.5 }];
    const demo = { title: "T", url: "http://localhost/", steps: [{ say: "Look", click: T }] };
    const dbad = [null, [], { ...demo, title: "" }, { ...demo, titel: "x" }, { ...demo, size: [1281, 720] }, { ...demo, size: [10, 10] }, { ...demo, steps: [] }, { ...demo, steps: [{ say: "", click: T }] }, { ...demo, steps: [{ say: "x".repeat(201), click: T }] },
      { ...demo, login: [{ click: T, say: "x" }] }, { ...demo, intro: 5 }];
    all("1.64 steps: one action each, a target named one way, no code; a demo's file is checked the same way (got " + js(bad.map((s) => (BR.checkSteps(s) || {}).code || null)) + ")", {
      bad: () => bad.every((s) => BR.checkSteps(s) !== null), good: () => BR.checkSteps(good) === null, demo: () => D.checkDemo(demo) === null, demoBad: () => dbad.every((d) => D.checkDemo(d) !== null),
      env: () => js(BR.missingEnv(good, {})) === js(["PASS"]) && BR.missingEnv(good, { PASS: "x" }).length === 0 && js(BR.missingEnv([{ fill: T, withEnv: "toString" }], {})) === js(["toString"]),
      read: () => js(D.readingMs("one")) === "1600" && D.readingMs("w ".repeat(100)) === 9000,
    });
  }

  { // what may leave the page after a press: a property of the request, never the button's name
    const h = (method, url, o) => W.holdRule({ method, url: new URL(url), nav: !!(o && o.nav) }, { origin: "http://localhost:3000", allowWrites: !!(o && o.writes) });
    all("1.64 buttons: nothing that writes may leave — any method but GET / HEAD / OPTIONS is cut, wherever it goes; an address that names an action and another site's page are not opened", {
      cut: () => ["POST", "PUT", "PATCH", "DELETE", "PURGE", "post"].every((m) => h(m, "http://localhost:3000/a") === "cut" && h(m, "https://stats.example/") === "cut"),
      go: () => ["GET", "HEAD", "OPTIONS"].every((m) => h(m, "http://localhost:3000/list?page=2") === "go"),
      risky: () => ["/logout", "/item/3?action=delete"].every((u) => h("GET", "http://localhost:3000" + u) === "cut"),
      outside: () => h("GET", "https://example.com/", { nav: true }) === "cut" && h("GET", "https://cdn.example.com/a.js") === "go",
      writes: () => h("POST", "http://localhost:3000/a", { nav: true, writes: true }) === "go" && h("GET", "https://example.com/", { nav: true, writes: true }) === "cut",
    });
  }

  { // refused before a browser starts, with the words and the code
    const file = (name, v) => { const f = path.join(p, name); fs.writeFileSync(f, typeof v === "string" ? v : js(v)); return f; };
    const url = "http://localhost:3000/", steps = [{ say: "a", click: { text: "b" } }];
    const got = {
      noPlaywright: code(run("buttons", url, "--json")), notLocal: code(run("buttons", "https://example.com/", "--json")), badUrl: code(run("buttons", "nope", "--json")),
      noFile: code(run("buttons", url, "--steps", "nowhere.json", "--json")), badJson: code(run("buttons", url, "--steps", file("j.json", "{"), "--json")), stray: code(run("buttons", url, "--steps", file("k.json", { steps: [] }), "--json")),
      step: code(run("buttons", url, "--steps", file("s.json", { login: [{ click: "x" }] }), "--json")), env: code(run("buttons", url, "--steps", file("e.json", { login: [{ fill: { label: "P" }, withEnv: "NOT_SET_1_64" }] }), "--json")),
      demoLocal: code(run("demo", file("d1.json", { title: "t", url: "https://example.com/", steps }), "--json")), demoStep: code(run("demo", file("d2.json", { title: "t", url, steps: [{ run: "x" }] }), "--json")), demo: code(run("demo", file("d3.json", { title: "t", url, steps }), "--json")),
    };
    const words = run("buttons", url), usage = [run("buttons"), run("demo"), run("demo", "a.json", "--out", "x", "--release", "1.0.0")].map((r) => r.status);
    all("1.64: dev-spec buttons / demo refuse before a browser starts — each with its code; without Playwright the answer is the one line to run (got " + js(got) + ")", {
      codes: () => js(got) === js({ noPlaywright: "no-playwright", notLocal: "not-local", badUrl: "bad-url", noFile: "no-file", badJson: "bad-json", stray: "bad-key", step: "bad-step", env: "missing-env", demoLocal: "not-local", demoStep: "bad-step", demo: "no-playwright" }),
      line: () => words.status === 1 && /npm install --prefix "[^"~]+\/\.dev-spec\/browser" playwright-core/.test(words.stderr), usage: () => usage.every((c) => c > 0),
    });
  }

  // ---- with a real browser ----
  const folder = process.env.DEV_SPEC_TEST_PLAYWRIGHT || path.join(os.homedir(), ".dev-spec", "browser");
  const pw = BR.findPlaywright({ named: folder, env: {} });
  let usable = pw.ok;
  if (usable) try { await (await BR.launch(pw.chromium)).browser.close(); } catch { usable = false; }
  if (!usable) {
    for (const what of ["1.64 buttons: a real page walked, its server's own log", "1.64 demo: a recording"]) skip(what, "no Playwright here (DEV_SPEC_TEST_PLAYWRIGHT=<folder>) or no browser for it");
    return;
  }
  const got = [];
  const PAGE = `<!doctype html><meta charset="utf-8"><title>Shop</title><style>.m{display:none}.m.on{display:block}</style>
<a href="/missing">Help</a> <a href="/logout">Sign out</a>
<button id="inert">New mail</button><button id="open">Open</button><div class="m" id="modal">The window is open</div>
<button id="del">Delete account</button><button id="thr">Save</button><form action="/send" method="post"><button>Order</button></form><button id="bea">See plan</button><button id="later">Slow delete</button>
<label>Name <input id="name"></label> <label>Password <input id="pass" type="password"></label><p id="out"></p>
<script>const on=(i,f)=>document.getElementById(i).addEventListener("click",f);
on("inert",()=>{modal.classList.add("on");modal.classList.remove("on")});on("open",()=>modal.classList.add("on"));on("del",()=>fetch("/api/a",{method:"DELETE"}));on("thr",()=>{missingThing.x()});
on("bea",()=>navigator.sendBeacon("/stats","1"));on("later",()=>setTimeout(()=>{const x=new XMLHttpRequest();x.open("POST","/api/later");x.send("1")},50));</script>`;
  const server = http.createServer((q, r) => {
    if (q.method !== "GET" || q.url === "/logout") got.push(q.method + " " + q.url);
    r.statusCode = q.url === "/" ? 200 : 404;
    r.setHeader("content-type", "text/html; charset=utf-8");
    r.end(q.url === "/" ? PAGE : "no");
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const url = `http://127.0.0.1:${server.address().port}/`;
  try {
    const real = (...a) => new Promise((done) => { // processes, so that the walk and the recordings run side by side
      const c = spawn(process.execPath, [CLI, ...a, "--project", p, "--playwright", folder, "--json"], { cwd: p, env: { ...process.env, SHOP_PASS: "s3cret-1.64" }, stdio: ["ignore", "pipe", "ignore"] });
      let stdout = ""; c.stdout.setEncoding("utf8"); c.stdout.on("data", (d) => { stdout += d; }); c.on("close", (code) => done({ code, stdout }));
    });
    const file = path.join(p, "tour.json"), out = path.join(p, "tour"), pictures = path.join(p, ".specs", "shop", ".execution", "walk");
    const write = (steps) => fs.writeFileSync(file, js({ title: "Shop tour", url, steps, outro: "Done" }));
    write([{ say: "Open the window", click: { role: "button", name: "Open" } }, { fill: { label: "Password" }, withEnv: "SHOP_PASS" }]);
    fs.writeFileSync(path.join(p, "leak.json"), js({ title: "x", url, steps: [{ say: "Name", fill: { label: "Name" }, withEnv: "SHOP_PASS" }] }));
    const [r, one, leaked] = await Promise.all([real("buttons", url, "--out", pictures), real("demo", "tour.json"), real("demo", "leak.json")]);
    const walk = JSON.parse(r.stdout), by = (n) => (walk.results.find((x) => x.name === n) || {}).status;
    await new Promise((done) => setTimeout(done, 500)); // a request held anywhere would go out now
    const seen = Object.fromEntries(walk.results.map((x) => [x.name, x.status]));
    all("1.64 buttons: a real page walked — the button that undoes itself, the missing page and the error are the suspects, and the server's own log holds no write (got " + js([seen, got]) + ")", {
      ran: () => r.code === 0 && walk.ok !== false && walk.results.length === 9,
      sent: () => got.length === 0,
      suspects: () => [by("New mail"), by("Help"), by("Save")].every((s) => W.SUSPECT.includes(s)),
      fine: () => [by("Open"), by("Delete account"), by("Order"), by("Slow delete")].every((s) => s && !W.SUSPECT.includes(s)),
      ignored: () => fs.readFileSync(path.join(p, ".specs", "shop", ".execution", ".gitignore"), "utf8") === "*\n" && fs.readdirSync(pictures).length > 0,
    });

    const rec = JSON.parse(one.stdout), leak = JSON.parse(leaked.stdout);
    const page = fs.existsSync(path.join(out, "demo.html")) ? fs.readFileSync(path.join(out, "demo.html"), "utf8") : "", manifest = fs.readFileSync(path.join(out, "demo.json"), "utf8");
    write([{ say: "Open the window", click: { role: "button", name: "Opne" } }]);
    const two = JSON.parse((await real("demo", "tour.json")).stdout);
    all("1.64 demo: a video, a picture per caption and one page to send; a step that finds nothing names the step and what the screen shows and keeps the last good recording; a password is never typed where the video shows it (got " + js([rec.ok, rec.seconds, two.code, two.step, leak.code]) + ")", {
      one: () => one.code === 0 && rec.ok === true && rec.steps.length === 1 && rec.seconds > 3 && fs.statSync(rec.video).size > 1000 && fs.existsSync(path.join(out, "demo-01.png")),
      page: () => /data:video\/(?:mp4|webm);base64,/.test(page) && page.includes("Open the window") && !page.includes("s3cret-1.64") && !manifest.includes("s3cret-1.64"),
      two: () => two.ok === false && two.code === "step-failed" && two.step === 1 && two.names.includes("Open") && fs.existsSync(two.shot), kept: () => fs.readFileSync(path.join(out, "demo.json"), "utf8") === manifest,
      leak: () => leak.ok === false && leak.code === "secret-visible" && !js(leak).includes("s3cret-1.64"),
    });
  } finally { server.closeAllConnections(); server.close(); }
};
