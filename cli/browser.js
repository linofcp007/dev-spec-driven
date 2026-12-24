"use strict";

/**
 * The browser the CLI drives (1.64): what `dev-spec buttons` (cli/buttons.js) and `dev-spec demo` (cli/demo.js) share. dev-spec has no
 * dependency and installs nothing: the browser library is Playwright, the USER's — found, never fetched.
 *
 *   findPlaywright(o)        → { ok, chromium, version, from } | { ok: false, code: "no-playwright", looked } — the first place that holds
 *                              playwright-core, playwright or @playwright/test: --playwright <folder> · DEV_SPEC_PLAYWRIGHT · the user's
 *                              own folder (~/.dev-spec/browser) · the project. The project comes LAST: its node_modules is code someone
 *                              else may have prepared, run only when the user has no copy of their own. A named folder is the only one
 *                              tried (a typo must not quietly run another copy)
 *   launch(chromium, o)      → { browser, channel } — o.more: Playwright's own launch options — Playwright's own Chromium when it is there, else the machine's Chrome, else Edge
 *   originRule(url, remote)  → { ok, url } | { ok: false, code } — http(s) on this machine (probe.js isLoopbackUrl) unless --remote
 *   readSteps(file, keys)    → { ok, doc } | { ok: false, code, … } — a steps file (JSON): see STEP_KEYS
 *   checkSteps(list, at)     → null | { code, step, … } — its shape, before a browser starts
 *   runStep(page, step, o)   → one step, thrown errors as Playwright's
 *   secretsOf(steps, env)    → { values, hidden, secret(name) } — what `withEnv` reads: values, all of them (never in an answer: mask);
 *                              hidden, those no picture may show — typed into a password field (add) or whose NAME says so
 *   mask(x, values)          → the same string / object with each value replaced by •••
 *   shownOn(page, hidden)    → does the screen show one of them now? (its text, or a field that is not a password field)
 *   openUrl(url)             → the user's default browser (the comment page), never through a shell
 *
 * A step is ONE action: { "goto": "/path" } · { "click": T } · { "fill": T, "with": "text" | "withEnv": "NAME" } · { "choose": T,
 * "with": "option" } · { "press": "Enter", "on"?: T } · { "hover": T } · { "show": T } · { "expect": T } · { "pause": seconds }, plus
 * `say` (the demo's caption). T, the target, names what a person sees: { "role": "button", "name": "Pay" } · { "label": "E-mail" } ·
 * { "text": "Thank you" } · { "placeholder": "Search" } · { "testid": "pay" } · { "css": ".x" }, `nth` when several match.
 * `withEnv` reads a value from the environment, so a test password never sits in a committed file.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { createRequire } = require("module");
const { spawn } = require("child_process");

const PROBE = require(path.join(__dirname, "..", "mcp", "lib", "probe.js"));

const PACKAGES = ["playwright-core", "playwright", "@playwright/test"];
const USER_FOLDER = () => path.join(os.homedir(), ".dev-spec", "browser");
const STEPS_MAX_BYTES = 256 * 1024;
const STEPS_MAX = 200;
const PAUSE_MAX_S = 30;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function playwrightIn(dir) {
  let req;
  try { req = createRequire(path.join(path.resolve(dir), "package.json")); } catch { return null; }
  for (const name of PACKAGES) {
    let file;
    try { file = req.resolve(name); } catch { continue; }
    const mod = req(name);
    const chromium = mod.chromium || (mod.default && mod.default.chromium);
    if (!chromium) continue;
    let version = null;
    try { version = req(name + "/package.json").version; } catch { /* an exports map without package.json */ }
    return { ok: true, chromium, version, from: file };
  }
  return null;
}
function findPlaywright(o) {
  const named = o.named || (o.env && o.env.DEV_SPEC_PLAYWRIGHT) || null;
  const places = named ? [path.resolve(o.cwd || process.cwd(), named)] : [o.userFolder || USER_FOLDER(), o.projectDir].filter(Boolean);
  for (const dir of places) {
    const r = playwrightIn(dir);
    if (r) return r;
  }
  return { ok: false, code: "no-playwright", looked: places };
}

// Playwright's own browser, else an installed Chrome or Edge: a machine that has one needs no download.
async function launch(chromium, o) {
  const base = { headless: !(o && o.show), ...(o && o.more) };
  let first = null;
  for (const channel of [undefined, "chrome", "msedge"]) {
    try { return { browser: await chromium.launch(channel ? { ...base, channel } : base), channel: channel || "chromium" }; } catch (e) { first = first || e; }
  }
  throw Object.assign(new Error(String((first && first.message) || first).split("\n")[0]), { code: "no-browser" });
}

function originRule(url, remote) {
  let u;
  try { u = new URL(String(url)); } catch { return { ok: false, code: "bad-url" }; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, code: "bad-url" };
  if (u.username || u.password) return { ok: false, code: "url-credentials" };
  if (!remote && !PROBE.isLoopbackUrl(u)) return { ok: false, code: "not-local" };
  return { ok: true, url: u };
}

// ---- steps -----------------------------------------------------------------------------------------------------------------
const TARGET_KEYS = ["role", "label", "text", "placeholder", "testid", "css"];
const STEP_KEYS = {
  goto: [], click: [], fill: ["with", "withEnv"], choose: ["with"], press: ["on"], hover: [], show: [], expect: [], pause: [],
};
const NEEDS_TARGET = new Set(["click", "fill", "choose", "hover", "show", "expect"]);
const str = (v) => typeof v === "string" && v.trim() !== "";
function targetProblem(t) {
  if (!isObj(t)) return "target";
  const kinds = TARGET_KEYS.filter((k) => own(t, k));
  if (kinds.length !== 1 || !str(t[kinds[0]])) return "target";
  const more = Object.keys(t).filter((k) => k !== kinds[0] && k !== "nth" && !(k === "name" && kinds[0] === "role"));
  if (more.length || (own(t, "name") && !str(t.name)) || (own(t, "nth") && !(Number.isSafeInteger(t.nth) && t.nth >= 1))) return "target";
  return null;
}
// extra: the step's keys a command adds (demo: say, card)
function checkSteps(list, extra) {
  if (!Array.isArray(list) || !list.length) return { code: "no-steps", step: 0 };
  if (list.length > STEPS_MAX) return { code: "too-many-steps", step: STEPS_MAX };
  for (let i = 0; i < list.length; i++) {
    const s = list[i], bad = (what) => ({ code: "bad-step", step: i + 1, what });
    if (!isObj(s)) return bad("step");
    const act = Object.keys(STEP_KEYS).filter((k) => own(s, k));
    if (act.length !== 1) return bad(act.length ? act.join(" + ") : Object.keys(s).join(", ") || "{}");
    const a = act[0];
    const stray = Object.keys(s).find((k) => k !== a && !STEP_KEYS[a].includes(k) && !(extra || []).includes(k));
    if (stray) return bad(stray);
    if (NEEDS_TARGET.has(a) && targetProblem(s[a])) return bad(a);
    if (a === "goto" && !str(s.goto)) return bad("goto");
    if (a === "press" && (!str(s.press) || (own(s, "on") && targetProblem(s.on)))) return bad("press");
    if (a === "pause" && !(typeof s.pause === "number" && s.pause > 0 && s.pause <= PAUSE_MAX_S)) return bad("pause");
    if (a === "fill" && (own(s, "with") === own(s, "withEnv") || typeof (own(s, "with") ? s.with : s.withEnv) !== "string")) return bad("fill");
    if (a === "choose" && !str(s.with)) return bad("choose");
    if ((extra || []).includes("say") && own(s, "say") && !str(s.say)) return bad("say");
  }
  return null;
}
function readSteps(file) {
  let st;
  try { st = fs.lstatSync(file); } catch { return { ok: false, code: "no-file" }; }
  if (!st.isFile() || st.size > STEPS_MAX_BYTES) return { ok: false, code: "bad-file" };
  try {
    const text = fs.readFileSync(file, "utf8");
    const doc = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
    return isObj(doc) || Array.isArray(doc) ? { ok: true, doc } : { ok: false, code: "bad-file" };
  } catch (e) { return { ok: false, code: "bad-json", error: String(e.message).split("\n")[0] }; }
}
// The environment names a steps file reads that are not set: found before the browser starts.
const missingEnv = (list, env) => [...new Set((list || []).filter((s) => isObj(s) && own(s, "withEnv")).map((s) => s.withEnv))].filter((k) => !own(env, k) || env[k] === "");

function locate(page, t) {
  const exact = false;
  const l = own(t, "role") ? page.getByRole(t.role, own(t, "name") ? { name: t.name, exact } : {})
    : own(t, "label") ? page.getByLabel(t.label, { exact }) : own(t, "text") ? page.getByText(t.text, { exact })
      : own(t, "placeholder") ? page.getByPlaceholder(t.placeholder, { exact }) : own(t, "testid") ? page.getByTestId(t.testid) : page.locator(t.css);
  return own(t, "nth") ? l.nth(t.nth - 1) : l;
}
const targetOf = (s) => (isObj(s.on) ? s.on : Object.keys(STEP_KEYS).map((k) => s[k]).find(isObj) || null);
// o: { base (the start URL: a goto stays in its origin), env, timeout (ms) }
async function runStep(page, s, o) {
  const timeout = o.timeout || 10000;
  if (own(s, "goto")) {
    const u = new URL(s.goto, o.base);
    if (u.origin !== new URL(o.base).origin) throw Object.assign(new Error("goto " + u.origin), { code: "off-origin" });
    await page.goto(u.href, { waitUntil: "load", timeout: Math.max(timeout, 30000) });
    return;
  }
  if (own(s, "pause")) return page.waitForTimeout(s.pause * 1000);
  if (own(s, "press")) return own(s, "on") ? locate(page, s.on).press(s.press, { timeout }) : page.keyboard.press(s.press);
  const l = locate(page, targetOf(s));
  if (own(s, "click")) return l.click({ timeout });
  if (own(s, "fill")) return l.fill(own(s, "withEnv") ? String(o.env[s.withEnv]) : s.with, { timeout });
  if (own(s, "choose")) return void (await l.selectOption({ label: s.with }, { timeout }));
  if (own(s, "hover")) return l.hover({ timeout });
  await l.waitFor({ state: "visible", timeout }); // show · expect
  if (own(s, "show")) await l.scrollIntoViewIfNeeded({ timeout });
}
// A Playwright error's first line, without its call log or colours — one line for a person.
const RE_ANSI = new RegExp(String.fromCharCode(27) + "\\[[0-9;]*m", "g");
const errorLine = (e) => String((e && e.message) || e).replace(RE_ANSI, "").split("\n").map((l) => l.trim()).filter(Boolean)[0] || "error";

// ---- what withEnv reads never comes out ------------------------------------------------------------------------------------
const RE_SECRET_NAME = /pass|pwd|secret|senha|segredo|contrase|token|key|chave|clave|credential|pin(?:$|_)|otp|cvv|cvc/i;
function secretsOf(steps, env) {
  const names = [...new Set((steps || []).filter((s) => isObj(s) && own(s, "withEnv")).map((s) => s.withEnv))].filter((k) => own(env || {}, k) && String(env[k]) !== "");
  return { values: names.map((k) => String(env[k])).sort((a, b) => b.length - a.length), hidden: new Set(names.filter((k) => RE_SECRET_NAME.test(k)).map((k) => String(env[k]))) };
}
function mask(x, values) {
  if (!values.length || x === null || x === undefined) return x;
  if (typeof x === "string") return values.reduce((s, v) => (v.length < 3 ? (s === v ? "•••" : s) : [v, encodeURIComponent(v)].reduce((t, w) => t.split(w).join("•••"), s)), x);
  if (Array.isArray(x)) return x.map((y) => mask(y, values));
  return typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, mask(y, values)])) : x;
}
/* c8 ignore start — runs in the browser */
function showsOne(list) {
  const seen = (el) => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return r.width > 1 && r.height > 1 && c.visibility !== "hidden" && Number(c.opacity) > 0.01; };
  const has = (t) => list.some((v) => (v.length < 4 ? t.trim() === v : t.includes(v)));
  const walk = (root) => {
    for (const el of root.querySelectorAll("*")) {
      if (el.shadowRoot && walk(el.shadowRoot)) return true;
      if (/^(?:SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(el.tagName)) continue;
      if (/^(?:INPUT|TEXTAREA)$/.test(el.tagName)) { if (!/^(?:password|hidden)$/.test(el.type) && has(el.value) && seen(el)) return true; continue; }
      if ((el.childElementCount === 0 || [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) && has(el.textContent) && seen(el)) return true;
    }
    return false;
  };
  return walk(document);
}
/* c8 ignore stop */
async function shownOn(page, hidden) {
  if (!hidden.size) return false;
  const each = await Promise.all(page.frames().map((f) => f.evaluate(showsOne, [...hidden]).catch(() => false)));
  return each.includes(true);
}

// The user's default browser, by the system's own opener — an argument, never a shell line, and only a page this machine serves: the
// opener would run a file it was given. false: it could not start, it is another address, or BROWSER=none
// (many tools' own way to say "open nothing": a remote session — and the test suites, scripts/test-runner.js isolate).
function openUrl(url) {
  if (/^none$/i.test(process.env.BROWSER || "") || !/^http:\/\/127\.0\.0\.1:\d{1,5}\/[\w/-]*$/.test(url)) return false;
  const root = process.env.SystemRoot || "C:\\Windows";
  const [cmd, args] = process.platform === "win32" ? [path.join(root, "System32", "rundll32.exe"), ["url.dll,FileProtocolHandler", url]]
    : process.platform === "darwin" ? ["/usr/bin/open", [url]] : ["/usr/bin/xdg-open", [url]];
  try {
    if (!fs.existsSync(cmd)) return false;
    const child = spawn(cmd, args, { stdio: "ignore", detached: true, windowsHide: true });
    child.on("error", () => { /* the URL is printed anyway */ });
    child.unref();
    return true;
  } catch { return false; }
}

module.exports = { findPlaywright, launch, originRule, readSteps, checkSteps, missingEnv, runStep, locate, targetOf, errorLine, secretsOf, mask, shownOn, openUrl, USER_FOLDER, STEP_KEYS, TARGET_KEYS, STEPS_MAX };
