"use strict";
// The browser commands (1.64): dev-spec buttons (cli/buttons.js) and dev-spec demo (cli/demo.js) over cli/browser.js. The refusals and the
// rules run everywhere; the rows that drive a browser need Playwright — DEV_SPEC_TEST_PLAYWRIGHT=<folder with playwright-core>, or the user's
// own ~/.dev-spec/browser — and are skipped without it.

const fs = require("fs");
const http = require("http");
const https = require("https");
const tls = require("tls");
const crypto = require("crypto");
const { spawn } = require("child_process");
const os = require("os");
const path = require("path");

exports.run = async ({ skip, all, spawnIn, tmp, CLI, require, __dirname }) => {
  const js = JSON.stringify;
  const BR = require(path.join(__dirname, "browser.js")), W = require(path.join(__dirname, "buttons.js")), D = require(path.join(__dirname, "demo.js")), F = require(path.join(__dirname, "fence.js"));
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

  { // the fence itself, without a browser: every request of a page goes through it (cli/fence.js)
    const got = [], cert = F.makeCert(), x = new crypto.X509Certificate(cert.cert);
    const app = (q, r) => { got.push(q.method + " " + q.url); if (q.url === "/go") { r.writeHead(302, { location: "/logout" }); return r.end(); } r.writeHead(q.url === "/none" ? 404 : 200, { "set-cookie": ["a=1", "b=2"] }); r.end("ok " + q.method); };
    const up = (q, s) => { s.on("error", () => {}); s.on("end", () => s.destroy()); s.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\nhello"); s.on("data", (d) => got.push("WS " + d)); };
    const plain = http.createServer(app).on("upgrade", up), secure = https.createServer(cert, app).on("upgrade", up);
    for (const s of [plain, secure]) await new Promise((done) => s.listen(0, "127.0.0.1", done));
    const fence = F.openFence(), wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const base = "http://127.0.0.1:" + plain.address().port, name = "127.0.0.1:" + secure.address().port;
    const ask = (g, method, url, headers) => new Promise((done) => { // as a browser asks a proxy for an http address
      const r = http.request({ host: "127.0.0.1", port: new URL(g.server).port, method, path: url, agent: false, headers: { host: new URL(url).host, ...headers } }, (a) => { a.resume(); a.on("end", () => done(a.statusCode)); a.on("error", () => done("cut")); });
      r.on("error", () => done("cut")); r.setTimeout(400, () => { done("waits"); }); r.end();
    });
    const tunnel = (g, to, safe) => new Promise((done) => { // and how it opens https and every WebSocket
      const r = http.request({ host: "127.0.0.1", port: new URL(g.server).port, method: "CONNECT", path: to, agent: false });
      r.on("connect", (_, s) => { s.on("error", () => {}); if (!safe) return done(s); const t = tls.connect({ socket: s, rejectUnauthorized: false }, () => done(t)); t.on("error", () => {}); });
      r.on("error", () => done(null)); r.end();
    });
    const said = (s) => { const o = { text: "" }; s.on("data", (d) => { o.text += d; }); return o; };
    const g = await fence.gate(), other = await fence.gate(), cuts = [];
    const before = [await ask(g, "GET", base + "/a"), await ask(g, "POST", base + "/load"), await ask(g, "GET", base + "/none")];
    const s1 = await tunnel(g, name, true), o1 = said(s1), ws = await tunnel(g, base.slice(7)), ow = said(ws);
    s1.write("POST /tls-load HTTP/1.1\r\nhost: " + name + "\r\ncontent-length: 1\r\n\r\nx");
    ws.write("GET /ws HTTP/1.1\r\nhost: x\r\nupgrade: websocket\r\nconnection: Upgrade\r\n\r\n");
    await wait(150); ws.write("one"); await wait(100);
    const loading = got.splice(0);
    g.hold((method, url, page) => cuts.push([method, url.replace(/:\d+/, ""), page]), { acts: (u, dest) => dest !== "image" && W.RE_RISKY_GET.test(u.pathname + u.search) });
    const nav = { "sec-fetch-dest": "document" };
    const held = [await ask(g, "GET", base + "/a"), await ask(g, "POST", base + "/pay"), await ask(g, "DELETE", base + "/pay", nav), await ask(g, "GET", base + "/logout", nav), await ask(g, "GET", base + "/x?action=delete"), await ask(g, "GET", base + "/x?action=delete", { "sec-fetch-dest": "image" })];
    s1.write("PUT /tls-pay HTTP/1.1\r\nhost: " + name + "\r\ncontent-length: 1\r\n\r\nx");
    const s2 = await tunnel(g, name, true); s2.write("PATCH /tls-new HTTP/1.1\r\nhost: " + name + "\r\ncontent-length: 0\r\n\r\n");
    ws.write("two"); await wait(200);
    const afterHold = got.splice(0);
    g.shut();
    const shut = [await ask(g, "GET", base + "/late"), await ask(g, "POST", base + "/late"), await ask(other, "GET", base + "/other")];
    await wait(100);
    const late = got.splice(0);
    // with --allow-writes only another site's page is stopped
    const free = await fence.gate(), offs = [];
    free.hold((m, u) => offs.push(m), { writes: true, acts: (u, dest) => dest === "document" && u.pathname === "/off" });
    const allowed = [await ask(free, "POST", base + "/pay"), await ask(free, "GET", base + "/off", nav), await ask(free, "POST", base + "/off", nav)], freed = got.splice(0);
    const dead = await fence.gate(), port = plain.address().port;
    plain.closeAllConnections(); await new Promise((done) => plain.close(done));
    const gone = await ask(dead, "GET", "http://127.0.0.1:" + port + "/");
    fence.close(); secure.closeAllConnections(); secure.close();
    const afterClose = await ask(other, "GET", base + "/x");
    all("1.64 buttons: the fence — everything passes while a page loads; from the press on no write and no live message gets through, over http, https or a WebSocket, and once shut nothing does (got " + js([before, loading, held, cuts, afterHold, shut, late, gone, dead.failed, afterClose, allowed, freed, offs]) + ")", {
      cert: () => x.verify(x.publicKey) && Date.parse(x.validTo) - Date.now() < 3 * 864e5 && F.makeCert().cert !== cert.cert,
      loads: () => js(before) === js([200, 200, 404]) && js(loading) === js(["GET /a", "POST /load", "GET /none", "POST /tls-load", "WS one"]) && /ok POST/.test(o1.text) && (o1.text.match(/set-cookie/gi) || []).length === 2 && /hello$/.test(ow.text),
      held: () => js(held) === js([200, "waits", "waits", 204, "waits", 200]) && js(afterHold) === js(["GET /a", "GET /x?action=delete"]),
      told: () => js(cuts.map((c) => c[0]).sort()) === js(["DELETE", "GET", "GET", "PATCH", "POST", "PUT", "WS"]) && cuts.some((c) => c[1] === "https://127.0.0.1/tls-pay") && cuts.find((c) => c[1].endsWith("/logout"))[2] === true,
      shut: () => js(shut) === js(["cut", "cut", 200]) && js(late) === js(["GET /other"]) && afterClose === "cut", gone: () => gone === 502 && dead.failed === "ECONNREFUSED",
      free: () => js(allowed) === js([200, 204, 204]) && js(freed) === js(["POST /pay"]) && js(offs) === js(["GET", "POST"]),
    });
  }

  { // what a recording may replace, and what is never repeated from `withEnv`
    const dir = path.join(p, "rec"), doc = { steps: [{ say: "a" }, { pause: 1 }, { say: "b" }] }, at = (n) => path.join(dir, n);
    fs.mkdirSync(dir, { recursive: true });
    const put = (o) => { for (const n of fs.readdirSync(dir)) fs.rmSync(at(n), { recursive: true }); for (const n of Object.keys(o)) fs.writeFileSync(at(n), o[n]); return D.folderProblem(dir, doc); };
    const ours = js({ schema: "dev-spec.demo", version: 1, video: "demo.mp4", steps: [{ shot: "demo-01.png" }, { shot: "../../x.png" }] });
    const taken = [{ "demo.json": js({ title: "my steps" }) }, { "demo-02.png": "mine" }, { "demo.html": "mine" }, { "demo.json": ours, "demo.webm": "mine" }].map((o) => { const r = put(o); return r && [r.code, path.basename(r.file)]; });
    const fine = [put({}), put({ "demo-failed.png": "x", "demo-03.png": "x", "notes.md": "x" }), put({ "demo.json": ours, "demo.mp4": "old", "demo-01.png": "old", "demo.html": "old" })];
    const fresh = () => { const d = fs.mkdtempSync(at(".new-")); return ["demo.json", "demo.mp4"].map((n) => { fs.writeFileSync(path.join(d, n), "new"); return [n, path.join(d, n)]; }); };
    const swapped = D.swapIn(dir, fresh()), after = fs.readdirSync(dir).filter((n) => !n.startsWith(".new-")).sort();
    put({ "demo.json": ours, "demo.mp4": "old", "demo-01.png": "old" });
    const list = fresh(); fs.rmSync(list[1][1]); // the second one can't be put in place
    const undone = D.swapIn(dir, list), back = ["demo.json", "demo.mp4", "demo-01.png"].map((n) => fs.readFileSync(at(n), "utf8"));
    const steps = [{ fill: { label: "x" }, withEnv: "DB_PASSWORD" }, { fill: { label: "y" }, withEnv: "USER_MAIL" }, { fill: { label: "z" }, withEnv: "constructor" }], sec = BR.secretsOf(steps, { DB_PASSWORD: "a b/c", USER_MAIL: "ana@x.test", OTHER: "o" });
    all("1.64 demo: it replaces its own last recording and nothing else — all of it or none; a value of withEnv is in no answer (got " + js([taken, swapped, after, undone && undone.code]) + ")", {
      taken: () => js(taken) === js([["out-taken", "demo.json"], ["out-taken", "demo-02.png"], ["out-taken", "demo.html"], ["out-taken", "demo.webm"]]), fine: () => fine.every((r) => r === null),
      swapped: () => swapped === null && js(after) === js(["demo.json", "demo.mp4"]), undone: () => undone.code === "busy" && js(back) === js([ours, "old", "old"]),
      secrets: () => js([...sec.hidden]) === js(["a b/c"]) && js(BR.mask({ a: ["see a b/c", "?p=a%20b%2Fc"], n: 3, u: "to ana@x.test" }, sec.values)) === js({ a: ["see •••", "?p=•••"], n: 3, u: "to •••" }) && BR.mask("a ab b", ["ab"]) === "a ab b" && BR.mask("ab", ["ab"]) === "•••",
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
  const PAGE = `<!doctype html><meta charset="utf-8"><title>Shop</title><style>.m{display:none}.m.on{display:block}[data-t]{background:#000;color:#fff}body{min-height:3000px}</style>
<a href="/missing">Help</a> <a href="/logout">Sign out</a>
<button id="inert">New mail</button><button id="open">Open</button><div class="m" id="modal">The window is open</div>
<button id="del">Delete account</button><button id="thr">Save</button><form action="/send" method="post"><button>Order</button></form><button id="bea">See plan</button><button id="later">Slow delete</button>
<button id="shw">Shared</button><button id="tab">Tab</button><button id="ws">Chat</button><button id="slow">Slow answer</button><button id="red">Leave</button><button id="thm">Dark</button><button id="dead">Dead</button><button id="eye">Show password</button><a href="#">Terms</a><p id="clock"></p>
<label>Name <input id="name"></label> <label>Password <input id="pass" type="password"></label><p id="out"></p>
<script>const on=(i,f)=>document.getElementById(i).addEventListener("click",f);
on("inert",()=>{modal.classList.add("on");modal.classList.remove("on")});on("open",()=>modal.classList.add("on"));on("del",()=>fetch("/api/a",{method:"DELETE"}));on("thr",()=>{missingThing.x()});
on("bea",()=>navigator.sendBeacon("/stats","1"));on("later",()=>setTimeout(()=>{const x=new XMLHttpRequest();x.open("POST","/api/later");x.send("1")},50));
on("shw",()=>new SharedWorker("/w.js"));on("tab",()=>window.open("/bye"));on("slow",()=>setTimeout(()=>{out.textContent="Saved"},900));on("red",()=>{location.href="/go"});on("eye",()=>{pass.type="text"});on("thm",()=>{document.documentElement.dataset.t="1"});
const ws=new WebSocket(location.origin.replace("http","ws")+"/ws");on("ws",()=>ws.send("hi"));setInterval(()=>{clock.textContent=Date.now()},700);</script>`;
  // one that moves and talks by itself: a banner that marks the whole page once, a carousel that presses its own button, a strip moved frame by frame, a status line, a ping, a poll by POST
  const ALIVE = `<!doctype html><meta charset="utf-8"><title>Alive</title><style>.s{display:none}.s.on{display:block}</style><div id="root"><p id="o">-</p><button onclick="o.textContent='Saved'">Late save</button><button onclick="root.append(Object.assign(document.createElement('p'),{textContent:'Row'}))">Add row</button>
<div class="s on">One</div><div class="s">Two</div><div class="s">Three</div><button id="nx" onclick="turn()">Next slide</button><p id="f"></p><div id="strip">Strip</div><p id="st"></p><button onclick="st.textContent='Kept!'">Keep</button><button onclick="post()">Sync now</button><button onclick="ws.send('1')">Say hi</button>
<button onclick="const e=new EventSource('/feed');e.onopen=()=>{o.textContent='Connected'}">Connect</button><button onclick="fetch('/big').then((r)=>r.text()).then((t)=>{o.textContent=t})">Big headers</button><button onclick="location.href='/away'">Pay outside</button><button onclick="new Audio('/a.mp3').play().catch(()=>{})">Listen</button>
<button>Still dead</button><button>Dead too</button><a href="#">Top sellers</a> <a href="#50%-off">Offers</a></div><a href="#">Voltar ao início</a><div style="height:3000px"></div>
<script>let i=0;const sl=document.querySelectorAll('.s'),turn=()=>{sl[i].classList.remove('on');i=(i+1)%3;sl[i].classList.add('on')},post=()=>fetch('/poll',{method:'POST',body:'1'}).catch(()=>{}),ws=new WebSocket(location.origin.replace('http','ws')+'/ping');
setInterval(()=>nx.click(),2000);const fr=(t)=>{f.textContent=Math.round(t);strip.style.transform='translateX('+(t%300)+'px)';requestAnimationFrame(fr)};requestAnimationFrame(fr);setInterval(post,1500);setInterval(()=>ws.send('p'),1500);setInterval(()=>{st.textContent=st.textContent?'':'Synced'},2500);setTimeout(()=>root.setAttribute('aria-hidden','true'),3500);</script>`;
  const outside = [], other = http.createServer((q, r) => { outside.push(q.url); r.end("other"); });
  const MORE = { "/w.js": "fetch('/shared',{method:'POST'})", "/bye": "<title>Bye</title><script>addEventListener('pagehide',()=>{navigator.sendBeacon('/bye-beacon','1');fetch('/bye-keep',{method:'POST',keepalive:true})})</script>" };
  const server = http.createServer((q, r) => {
    if (q.method !== "GET" || q.url === "/logout") got.push(q.method + " " + q.url);
    if (q.url === "/go") { r.writeHead(302, { location: "/logout" }); return r.end(); }
    if (q.url === "/away") { r.writeHead(302, { location: `http://localhost:${other.address().port}/pay` }); return r.end(); }
    if (q.url === "/feed") { r.writeHead(200, { "content-type": "text/event-stream" }); return r.flushHeaders(); } // there, and nothing said yet
    if (q.url === "/big") { r.writeHead(200, { "x-debug": "d".repeat(20000) }); return r.end("All of it"); }
    const body = q.url === "/" ? PAGE : q.url === "/alive" ? ALIVE : MORE[q.url];
    r.statusCode = body ? 200 : 404;
    r.setHeader("content-type", (q.url === "/w.js" ? "text/javascript" : "text/html") + "; charset=utf-8");
    r.end(body || "no");
  });
  server.on("upgrade", (q, s) => {
    s.on("error", () => {}); s.on("end", () => s.destroy()); s.on("data", (d) => { if ((d[0] & 15) !== 8) got.push("WS " + q.url); });
    s.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + crypto.createHash("sha1").update(q.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64") + "\r\n\r\n");
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done)); await new Promise((done) => other.listen(0, "127.0.0.1", done));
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
    fs.writeFileSync(path.join(p, "eye.json"), js({ title: "x", url, steps: [{ fill: { label: "Password" }, withEnv: "SHOP_PASS" }, { say: "Look", click: { role: "button", name: "Show password" } }] }));
    const [alive, r, one, leaked, seenOnce] = await Promise.all([real("buttons", url + "alive"), real("buttons", url, "--out", pictures), real("demo", "tour.json"), real("demo", "leak.json"), real("demo", "eye.json")]);
    const walk = JSON.parse(r.stdout), by = (n) => (walk.results.find((x) => x.name === n) || {}).status;
    await new Promise((done) => setTimeout(done, 500)); // a request held anywhere would go out now
    const lives = JSON.parse(alive.stdout), of = (n) => lives.results.find((x) => x.name === n) || { effects: [] }, own = (x) => x === "POST /poll" || x === "WS /ping", sentAlive = got.filter(own).length; // the page's own, while it was watched
    got.splice(0, got.length, ...got.filter((x) => !own(x)));
    all("1.64 buttons (review): a page that moves and talks by itself — what the press did is told from what the page does anyway (got " + js(lives.results.map((x) => [x.name, x.status, ...x.effects.map((y) => y.code)])) + js(outside) + ")", {
      works: () => ["Late save", "Add row", "Next slide", "Keep", "Connect", "Big headers", "Pay outside", "Listen", "Sync now", "Say hi", "Voltar ao início"].every((n) => of(n).status === "works"), dead: () => ["Still dead", "Dead too", "Top sellers"].every((n) => of(n).status === "nothing"),
      says: () => of("Sync now").effects.some((x) => x.code === "sends") && of("Say hi").effects.some((x) => x.code === "live") && of("Listen").effects.some((x) => x.code === "plays") && of("Still dead").effects.some((x) => x.code === "stirs") && js(of("Connect").effects).includes("Connected") && js(of("Big headers").effects).includes("All of it"),
      away: () => outside.length === 0 && of("Pay outside").effects[0].code === "leaves", watched: () => sentAlive > 0,
    });
    const seen = Object.fromEntries(walk.results.map((x) => [x.name, x.status]));
    all("1.64 buttons: a real page walked — the button that undoes itself, the missing page and the error are the suspects, and the server's own log holds no write (got " + js([seen, got]) + ")", {
      ran: () => r.code === 0 && walk.ok !== false && walk.results.length === 18,
      sent: () => got.length === 0,
      suspects: () => ["New mail", "Help", "Save", "Dead", "Terms"].every((n) => W.SUSPECT.includes(by(n))), // the dead one beside a clock, the link that only goes to the top
      fine: () => ["Open", "Delete account", "Order", "Slow delete", "Shared", "Tab", "Chat", "Slow answer", "Leave", "Dark", "Show password"].every((n) => by(n) && !W.SUSPECT.includes(by(n))),
      ignored: () => fs.readFileSync(path.join(p, ".specs", "shop", ".execution", ".gitignore"), "utf8") === "*\n" && fs.readdirSync(pictures).length > 0,
    });

    const rec = JSON.parse(one.stdout), leak = JSON.parse(leaked.stdout), eye = JSON.parse(seenOnce.stdout);
    const page = fs.existsSync(path.join(out, "demo.html")) ? fs.readFileSync(path.join(out, "demo.html"), "utf8") : "", manifest = fs.readFileSync(path.join(out, "demo.json"), "utf8");
    write([{ say: "Open the window", click: { role: "button", name: "Opne" } }]);
    const two = JSON.parse((await real("demo", "tour.json")).stdout);
    all("1.64 demo: a video, a picture per caption and one page to send; a step that finds nothing names the step and what the screen shows and keeps the last good recording; a password is never typed where the video shows it (got " + js([rec.ok, rec.seconds, two.code, two.step, leak.code]) + ")", {
      one: () => one.code === 0 && rec.ok === true && rec.steps.length === 1 && rec.seconds > 3 && fs.statSync(rec.video).size > 1000 && fs.existsSync(path.join(out, "demo-01.png")),
      page: () => /data:video\/(?:mp4|webm);base64,/.test(page) && page.includes("Open the window") && !page.includes("s3cret-1.64") && !manifest.includes("s3cret-1.64"),
      two: () => two.ok === false && two.code === "step-failed" && two.step === 1 && two.names.includes("Open") && fs.existsSync(two.shot), kept: () => fs.readFileSync(path.join(out, "demo.json"), "utf8") === manifest,
      leak: () => leak.ok === false && leak.code === "secret-visible" && !js(leak).includes("s3cret-1.64"),
      shown: () => eye.code === "secret-visible" && eye.step === 2 && !js(eye).includes("s3cret-1.64") && !fs.existsSync(path.join(p, "eye", "demo.json")), // typed as dots, then shown
      picture: () => !two.shot.startsWith(out),
    });
  } finally { server.closeAllConnections(); server.close(); other.closeAllConnections(); other.close(); }
};
