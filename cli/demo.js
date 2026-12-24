"use strict";

/**
 * `dev-spec demo <steps.json>` (1.64): records the running app doing what a steps file says — a video for the client, made again with
 * the same command after every change. The steps are data (cli/browser.js STEP_KEYS), never code: they can be read, reviewed and
 * committed.
 *
 *   { "title": "Paying by card", "intro": "…", "url": "http://localhost:3000/", "size": [1280, 720], "login": [steps, not recorded],
 *     "steps": [{ "say": "Choose the product", "click": { "role": "button", "name": "Buy" } }, …], "outro": "…" }
 *
 * What it writes in the output folder: demo.webm (Playwright's), demo.mp4 when ffmpeg is on PATH (a WebM does not play on every
 * phone), demo-NN.png per step with a `say`, demo.json (the manifest: what the release report reads) and demo.html (one file to send).
 *
 * ONE pass, no rehearsal: a second walk would order twice, or register an e-mail already taken. A step that fails ends it: nothing of
 * the new recording is kept, the last good one stays, and the answer names the step, with a picture (in the system's temporary folder)
 * and what the screen does show. In the folder it replaces only the files its own last recording made (demo.json says which): anything
 * else under one of those names is refused before a browser starts (out-taken), and so is a video still open in a player (busy).
 * A value read with `withEnv` is in no answer, and one that is a password — typed into a password field, or by its variable's name — is
 * looked for on the screen all the while: seen there, the recording is thrown away (secret-visible).
 * The overlay (the pointer, the caption, the title card) is drawn inside the page, in a closed shadow root — a step never finds it.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const B = require(path.join(__dirname, "browser.js"));

const SIZE = [1280, 720], SIZE_MIN = 320, SIZE_MAX = 1920;
const TEXT_MAX = 200;
const EMBED_MAX = 24 * 1024 * 1024; // a bigger video stays beside the page (engine/release.js DEMO_MAX)
const CARD_MS = 2600, LEAD_MS = 500, TAIL_MS = 700, READ_MIN_MS = 1600, WORD_MS = 340, READ_MAX_MS = 9000;
const DOC_KEYS = ["title", "intro", "url", "size", "login", "steps", "outro"];
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const readingMs = (t) => Math.min(READ_MAX_MS, Math.max(READ_MIN_MS, String(t).trim().split(/\s+/).length * WORD_MS));

// The steps file as a whole → null | { code, … }: refused before a browser starts.
function checkDemo(doc) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return { code: "bad-file" };
  const stray = Object.keys(doc).find((k) => !DOC_KEYS.includes(k));
  if (stray) return { code: "bad-key", what: stray };
  if (typeof doc.title !== "string" || !doc.title.trim()) return { code: "bad-key", what: "title" };
  for (const k of ["title", "intro", "outro"]) if (own(doc, k) && (typeof doc[k] !== "string" || doc[k].length > TEXT_MAX)) return { code: "bad-key", what: k };
  if (own(doc, "size") && !(Array.isArray(doc.size) && doc.size.length === 2 && doc.size.every((n) => Number.isSafeInteger(n) && n >= SIZE_MIN && n <= SIZE_MAX && n % 2 === 0))) return { code: "bad-key", what: "size" };
  if (own(doc, "login")) { const b = B.checkSteps(doc.login); if (b) return { ...b, part: "login" }; }
  const b = B.checkSteps(doc.steps, ["say"]);
  if (b) return b;
  const long = doc.steps.findIndex((s) => own(s, "say") && s.say.length > TEXT_MAX);
  return long >= 0 ? { code: "bad-step", step: long + 1, what: "say" } : null;
}

/* c8 ignore start — runs in the browser */
// The overlay: one element on <html>, every style set through the CSSOM (a strict Content-Security-Policy lets that through).
function overlay() {
  if (window.__devSpecDemo || window.top !== window) return;
  const style = (el, o) => { for (const k of Object.keys(o)) el.style[k] = o[k]; return el; };
  const div = (o) => style(document.createElement("div"), o);
  const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const host = div({ position: "fixed", inset: "0", zIndex: "2147483647", pointerEvents: "none" });
  host.setAttribute("aria-hidden", "true");
  const root = host.attachShadow({ mode: "closed" });
  const box = div({ position: "fixed", border: "3px solid #00AAFF", borderRadius: "10px", boxShadow: "0 0 0 9999px rgba(4,10,20,.35)", opacity: "0", transition: "opacity .25s" });
  const bar = div({ position: "fixed", left: "50%", bottom: "28px", transform: "translateX(-50%)", maxWidth: "80%", padding: "12px 22px", borderRadius: "14px", background: "rgba(10,14,22,.92)", color: "#fff",
    font: "600 21px/1.4 " + FONT, textAlign: "center", opacity: "0", transition: "opacity .2s", boxShadow: "0 8px 30px rgba(0,0,0,.35)" });
  const dot = div({ position: "fixed", left: "0", top: "0", width: "22px", height: "22px", margin: "-11px 0 0 -11px", borderRadius: "50%", background: "rgba(0,170,255,.55)", border: "2px solid #fff", boxShadow: "0 1px 6px rgba(0,0,0,.5)", opacity: "0" });
  const card = div({ position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "14px", background: "#0B1220", color: "#fff", textAlign: "center", padding: "8%" });
  const h = div({ font: "700 44px/1.2 " + FONT }), p = div({ font: "400 23px/1.5 " + FONT, color: "#B8C4D6", maxWidth: "820px" });
  card.append(h, p);
  root.append(box, bar, dot, card);
  const put = () => { if (document.documentElement && !host.isConnected) document.documentElement.append(host); };
  put();
  new MutationObserver(put).observe(document, { childList: true, subtree: false });
  document.addEventListener("DOMContentLoaded", put);
  addEventListener("mousemove", (e) => style(dot, { opacity: "1", left: e.clientX + "px", top: e.clientY + "px" }), true);
  addEventListener("mousedown", () => { try { dot.animate([{ transform: "scale(1)" }, { transform: "scale(2.2)", opacity: .3 }, { transform: "scale(1)" }], { duration: 420 }); } catch { /* no animation */ } }, true);
  Object.defineProperty(window, "__devSpecDemo", { value: {
    say: (t) => { put(); bar.textContent = t || ""; style(bar, { opacity: t ? "1" : "0" }); },
    card: (a, b) => { put(); h.textContent = a || ""; p.textContent = b || ""; style(card, { display: a || b ? "flex" : "none" }); },
    frame: (r) => { put(); if (r) style(box, { left: r.x - 8 + "px", top: r.y - 8 + "px", width: r.width + 16 + "px", height: r.height + 16 + "px" }); style(box, { opacity: r ? "1" : "0" }); },
  } });
}
// What a person sees that can be named, for a step that found nothing.
function namesOnScreen() {
  const flat = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 5000);
  const out = [];
  for (const el of document.querySelectorAll("button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=link],[role=tab],[role=menuitem]")) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const n = flat(el.getAttribute("aria-label") || (el.labels && el.labels[0] && el.labels[0].innerText) || el.innerText || (el.tagName === "INPUT" && /^(?:button|submit|reset)$/.test(el.type) ? el.value : "") || el.getAttribute("placeholder") || el.getAttribute("title"));
    if (n && !out.includes(n)) out.push(n);
    if (out.length >= 20) break;
  }
  return out;
}
/* c8 ignore stop */

const inDemo = (page, name, ...a) => page.evaluate(([n, args]) => { if (window.__devSpecDemo) window.__devSpecDemo[n](...args); }, [name, a]).catch(() => {});

// ffmpeg on PATH → the MP4 every phone plays; `from`: the seconds before the title card (a blank page). null: no ffmpeg, or it failed.
function toMp4(webm, mp4, from) {
  const { fromPathOnly } = require(path.join(__dirname, "git.js"));
  const r = fromPathOnly(() => spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", String(from), "-i", webm, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", mp4],
    { windowsHide: true, stdio: "ignore", timeout: 300000 }));
  return !r.error && r.status === 0 && fs.existsSync(mp4) && fs.statSync(mp4).size > 0;
}

// ---- the folder ----------------------------------------------------------------------------------------------------------------
const RE_OURS = /^demo(?:-\d{2,3}\.png|\.(?:webm|mp4))$/;
// The files of this folder that our own last recording made: what its manifest names (no manifest of ours: none)
function ownFiles(dir) {
  const file = path.join(dir, "demo.json");
  let m;
  try { if (!fs.lstatSync(file).isFile()) return []; m = JSON.parse(fs.readFileSync(file, "utf8")); } catch { return []; }
  if (!m || m.schema !== "dev-spec.demo" || !Array.isArray(m.steps)) return [];
  return ["demo.json", "demo.html", ...[m.video, ...m.steps.map((s) => s && s.shot)].filter((n) => typeof n === "string" && RE_OURS.test(n))];
}
const there = (f) => { try { fs.lstatSync(f); return true; } catch { return false; } };
// Before a browser starts: a file under one of our names that is not ours, or one of ours that can't be replaced now → { code, file }
function folderProblem(dir, doc) {
  const mine = new Set(ownFiles(dir));
  const says = doc.steps.filter((s) => s.say).length;
  const names = ["demo.json", "demo.html", "demo.webm", "demo.mp4", ...Array.from({ length: says }, (_, i) => shotName(i + 1))];
  const other = names.find((n) => !mine.has(n) && there(path.join(dir, n)));
  if (other) return { code: "out-taken", file: path.join(dir, other) };
  for (const n of mine) {
    const f = path.join(dir, n), aside = path.join(dir, ".old-" + process.pid + "-" + n);
    if (!there(f)) continue;
    try { fs.renameSync(f, aside); fs.renameSync(aside, f); } catch { return { code: "busy", file: f }; }
  }
  return null;
}
const shotName = (n) => "demo-" + String(n).padStart(2, "0") + ".png";
// The new files (name → where they are ready, in the same folder) take the old ones' place, all or none → null | { code: "busy", file }
function swapIn(dir, fresh) {
  const moved = [], put = [];
  const aside = (n) => path.join(dir, ".old-" + process.pid + "-" + n);
  let at = null;
  try {
    for (const n of ownFiles(dir)) { at = path.join(dir, n); if (there(at)) { fs.renameSync(at, aside(n)); moved.push(n); } }
    for (const [n, from] of fresh) { at = path.join(dir, n); if (there(at)) throw new Error("taken"); fs.renameSync(from, at); put.push(n); }
  } catch {
    for (const n of put) fs.rmSync(path.join(dir, n), { force: true });
    for (const n of moved) try { fs.renameSync(aside(n), path.join(dir, n)); } catch { /* it stays beside, under its .old- name */ }
    return { code: "busy", file: at };
  }
  for (const n of moved) fs.rmSync(aside(n), { force: true, maxRetries: 3 });
  return null;
}

// o: { page (manifest, src → demo.html's text), chromium, doc (checked), url (URL), out (an existing folder), env, show, mp4 (false: none), onStep }
// → { ok, dir, manifest } | { ok: false, code: "step-failed" | "secret-visible" | "no-answer" | "no-recorder" | "out-taken" | "busy", step, error, file?, names?, shot? }
async function recordDemo(o) {
  const { doc, url } = o;
  const [width, height] = doc.size || SIZE;
  const no = folderProblem(o.out, doc);
  if (no) return { ok: false, ...no };
  const sec = B.secretsOf([...(doc.login || []), ...doc.steps], o.env || {});
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dev-spec-demo-"));
  const { browser, channel } = await B.launch(o.chromium, { show: o.show });
  const viewport = { width, height };
  const step = async (page, s) => {
    if (own(s, "withEnv") && await isPassword(page, s.fill)) sec.hidden.add(String((o.env || {})[s.withEnv]));
    return B.runStep(page, s, { base: url.href, env: o.env || {} });
  };
  const isPassword = async (page, t) => (await B.locate(page, t).getAttribute("type", { timeout: 10000 })) === "password";
  const visible = (n) => Object.assign(new Error("step " + n), { code: "secret-visible" });
  let page = null, at = 0, part = "steps", watching = false, shown = false;
  try {
    let storageState;
    if (doc.login) {
      part = "login";
      const context = await browser.newContext({ viewport });
      page = await context.newPage();
      await page.goto(url.href, { waitUntil: "load", timeout: 30000 });
      for (const s of doc.login) { at++; await step(page, s); }
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      storageState = await context.storageState();
      await context.close();
      page = null; at = 0; part = "steps";
    }
    let context;
    try {
      context = await browser.newContext({ viewport, ...(storageState ? { storageState } : {}), recordVideo: { dir: tmp, size: viewport } });
      await context.addInitScript(overlay);
      page = await context.newPage();
    } catch (e) { return { ok: false, code: /ffmpeg/i.test(String(e && e.message)) ? "no-recorder" : "no-browser", error: B.errorLine(e) }; }
    const t0 = Date.now();
    watching = true;
    const eyes = page;
    (async () => { while (watching) { if (await B.shownOn(eyes, sec.hidden).catch(() => false)) shown = true; await new Promise((r) => setTimeout(r, 200)); } })();
    page.on("dialog", (d) => d.accept().catch(() => {}));
    const recording = page.video();
    const r = await page.goto(url.href, { waitUntil: "load", timeout: 30000 });
    if (r && r.status() >= 400) return { ok: false, code: "no-answer", error: "HTTP " + r.status() };
    await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
    await inDemo(page, "card", doc.title, doc.intro || "");
    const from = Math.max(0, (Date.now() - t0) / 1000 + 0.15);
    await page.waitForTimeout(CARD_MS);
    await inDemo(page, "card", "", "");
    const shots = [];
    for (const s of doc.steps) {
      at++;
      if (o.onStep) o.onStep(at, doc.steps.length, s);
      const began = Date.now();
      if (s.say) { await inDemo(page, "say", s.say); await page.waitForTimeout(LEAD_MS); }
      const t = B.targetOf(s);
      if (t) { // the pointer goes there as a hand would, before the action
        const l = B.locate(page, t);
        await l.waitFor({ state: "visible", timeout: 10000 });
        await l.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
        const b = await l.boundingBox().catch(() => null);
        if (b && !own(s, "expect")) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 24 });
        if (b && own(s, "show")) await inDemo(page, "frame", b);
      }
      if (own(s, "fill")) { // typed letter by letter, so the video shows it
        const l = B.locate(page, s.fill);
        if (own(s, "withEnv")) { if (!(await isPassword(page, s.fill))) throw visible(at); sec.hidden.add(String((o.env || {})[s.withEnv])); }
        await l.fill("", { timeout: 10000 });
        await l.pressSequentially(own(s, "withEnv") ? String((o.env || {})[s.withEnv]) : s.with, { delay: 55, timeout: 30000 });
      } else await step(page, s);
      await page.waitForLoadState("load", { timeout: 15000 }).catch(() => {});
      if (s.say) {
        await inDemo(page, "say", s.say); // again: the action may have opened another page
        await page.waitForTimeout(Math.max(TAIL_MS, readingMs(s.say) - (Date.now() - began)));
        const name = shotName(shots.length + 1);
        await page.screenshot({ path: path.join(tmp, name) });
        shots.push({ n: at, say: s.say, at: Math.max(0, Math.round(((began - t0) / 1000 - from) * 10) / 10), shot: name });
        await inDemo(page, "say", "");
      } else await page.waitForTimeout(TAIL_MS);
      if (shown || await B.shownOn(page, sec.hidden)) throw visible(at);
      await inDemo(page, "frame", null);
    }
    if (doc.outro) { await inDemo(page, "card", doc.outro, ""); await page.waitForTimeout(CARD_MS); }
    if (shown || await B.shownOn(page, sec.hidden)) throw visible(at);
    watching = false;
    const seconds = Math.round((Date.now() - t0) / 1000 - from);
    await context.close();
    page = null;
    const webm = path.join(tmp, "demo.webm");
    await recording.saveAs(webm);
    const mp4 = o.mp4 === false ? false : toMp4(webm, path.join(tmp, "demo.mp4"), from);
    const manifest = { schema: "dev-spec.demo", version: 1, title: doc.title, ...(doc.intro ? { intro: doc.intro } : {}), recordedAt: new Date().toISOString(), size: [width, height], seconds,
      video: mp4 ? "demo.mp4" : "demo.webm", steps: shots.map((s) => (mp4 ? s : { ...s, at: Math.round((s.at + from) * 10) / 10 })) };
    const video = path.join(tmp, manifest.video), names = [manifest.video, ...shots.map((s) => s.shot), "demo.json"];
    fs.writeFileSync(path.join(tmp, "demo.json"), JSON.stringify(manifest, null, 2) + "\n");
    if (o.page) { fs.writeFileSync(path.join(tmp, "demo.html"), o.page(manifest, fs.statSync(video).size <= EMBED_MAX ? `data:video/${manifest.video.slice(5)};base64,${fs.readFileSync(video).toString("base64")}` : manifest.video)); names.push("demo.html"); }
    // everything is ready, beside the old recording: then the two change places
    const ready = fs.mkdtempSync(path.join(o.out, ".new-"));
    try {
      for (const n of names) fs.copyFileSync(path.join(tmp, n), path.join(ready, n));
      const busy = swapIn(o.out, names.map((n) => [n, path.join(ready, n)]));
      if (busy) return { ok: false, ...busy };
    } finally { fs.rmSync(ready, { recursive: true, force: true, maxRetries: 3 }); }
    return { ok: true, dir: o.out, browser: channel, mp4, manifest };
  } catch (e) {
    watching = false;
    const res = { ok: false, code: e && e.code === "secret-visible" ? e.code : at ? "step-failed" : "no-answer", ...(at ? { step: at, part } : {}), error: B.mask(B.errorLine(e), sec.values) };
    if (page && at && res.code === "step-failed") {
      res.names = B.mask(await page.evaluate(namesOnScreen).catch(() => []), sec.values).map((n) => n.slice(0, 60));
      if (!shown && !(await B.shownOn(page, sec.hidden))) {
        const shot = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "dev-spec-demo-failed-")), "demo-failed.png");
        try { await page.screenshot({ path: shot, timeout: 5000 }); res.shot = shot; } catch { fs.rmSync(path.dirname(shot), { recursive: true, force: true }); /* the page is gone */ }
      }
    }
    return res;
  } finally {
    watching = false;
    await browser.close().catch(() => {});
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
  }
}

module.exports = { checkDemo, recordDemo, folderProblem, swapIn, readingMs, toMp4, SIZE, DOC_KEYS };
