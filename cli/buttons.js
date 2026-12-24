"use strict";

/**
 * `dev-spec buttons <url>` (1.64): presses every button and link of a running screen, ONE at a time, each on a freshly loaded page, and
 * says what each did — the button that does nothing because a later line undoes it, the link to a page that isn't there. The e2e pass
 * walks the criteria; this walks the screen, so a control nobody wrote a criterion for is found too. It needs no spec and no model: the
 * agent judges the short list it returns (does what happened match what the label promises?), and reads the code of the suspects only
 * (skills/dev-spec-driven/references/button-walk.md).
 *
 * NOTHING IS SENT. Every walked page reaches the network through one gate of its own, a small proxy in this process (cli/fence.js). From
 * the moment a control is pressed, a request that is not GET / HEAD / OPTIONS is recorded and goes no further — an order, a deletion, a
 * message can't happen, whatever the control is called (a property of the request, not a list of names) and whatever sends it: a worker,
 * a tab it opened, a beacon as the page leaves —, and so is a message on a live connection (WebSocket). The gate is shut BEFORE the page
 * closes, so nothing left in the browser's hands goes out then. The rules in the browser (inPage, holdRule) are the first to see a
 * request and say which control it is of; the gate is the one that holds, and the only one to see where a redirect leads. To the page the
 * server is just slow, so no made-up "could not save" lands in the report. A page whose requests do not come through its gate is not
 * walked (no-fence). A page of another site, and a GET whose address names an action (RE_RISKY_GET — `?action=delete`, `/logout`), is
 * recorded and not opened.
 * confirm() is answered no. --allow-writes lifts the first rule, for an app whose data is disposable. What was there BEFORE the press
 * (the page's own loading, --steps' login) is not held.
 *
 * A result's `status` (stable codes; the words are i18n's `buttons`):
 *   nothing   pressed, and nothing a person could notice happened (or only the control's own look changed)
 *   undone    something changed and went back to what it was: one action cancels another
 *   error     the page threw, or the app answered 4xx / 5xx
 *   covered   something else on the page is over it: a person can't press it
 *   lost      it was not there on the next load (a random or one-time control)
 *   works     something happened: `effects` says what
 *   disabled · outside (mail, phone, another site) · not-reached (--timeout)
 * The first five are the suspects, listed first. Exit 0 whenever the walk ran: a review, never a gate.
 *
 * It can't see: a change inside a <canvas> or a frame, a sound no media element makes, that something stopped, a control that appears only
 * after another is pressed (--steps opens it first), a text field or a list of choices (they are not pressed).
 */

const fs = require("fs");
const path = require("path");
const B = require(path.join(__dirname, "browser.js"));
const { openFence, SAFE_METHODS } = require(path.join(__dirname, "fence.js"));
const PROBE = require(path.join(__dirname, "..", "mcp", "lib", "probe.js"));

const MAX_DEFAULT = 80, MAX_CONTROLS = 300;
const AT_ONCE = 4; // pages open at a time, in one browser
const TIMEOUT_DEFAULT_S = 600;
const IDLE_MS = 400, SETTLE_MIN_MS = 500, SETTLE_QUIET_MS = 300, SETTLE_MAX_MS = 5000;
const LATE_MS = 2500; // nothing seen yet: the answer of a slow handler is waited for this long
const LOOKS = 7, LOOK_MS = 1000; // the first page is watched with nobody touching it: a clock, a carousel
// a link to "#" that says so, on the folded name: "Back to top", "Voltar ao início", "Subir" — not "Home", "Início" or "Top sellers"
const RE_TOP = /^\W*(?:(?:(?:back|go|return|scroll|jump|up) )?(?:to )?(?:the )?top(?: of (?:the )?page)?|up|(?:(?:voltar|volver|ir|regressar|regresar) )(?:.* )?(?:topo|cima|inicio|arriba|principio)(?: d[ae] (?:la )?pagina)?|topo|subir|arriba|(?:para )?cima)\W*$|[\u2191\u21e7\u2b06\u25b2]/;
const isTop = (name) => RE_TOP.test(String(name).normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase());
const LAUNCH = { proxy: { server: "http://per-context" }, args: ["--force-webrtc-ip-handling-policy=disable_non_proxied_udp"] }; // no way out but the fence
const RE_FILE = /\.(?:svg|png|jpe?g|gif|webp|avif|ico|bmp|css|m?js|woff2?|ttf|otf|map)$/i; // read to draw the page, whatever it is called (delete.svg)
const VIEWPORT = { width: 1280, height: 800 };
const SUSPECT = ["error", "undone", "nothing", "covered", "lost"];
// A GET that changes something breaks HTTP's own rule, but some systems do it (WordPress' trash links, a /logout page).
const RE_RISKY_GET = /(?:^|[/?&=._-])(?:log-?out|sign-?out|sair|terminar-?sess[aã]o|cerrar-?sesi[oó]n|delete|remove|destroy|trash|untrash|apagar|eliminar|excluir|remover|borrar|unsubscribe|deactivate|_wpnonce|nonce)(?:$|[/?&=._-])/i;

// ---- in the page ---------------------------------------------------------------------------------------------------------------
// Runs in every page before its own scripts. One object, window.__devSpecWalk: list() · find(sig, nth) · idle / arm / after.
/* c8 ignore start — runs in the browser */
function inPage(risky) {
  if (window.__devSpecWalk) return;
  const CONTROLS = "a[href],area[href],button,summary,input[type=button],input[type=submit],input[type=reset],input[type=image],input[type=checkbox],input[type=radio]," +
    "[role=button],[role=link],[role=tab],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio],[role=switch],[role=checkbox],[role=radio],[onclick]";
  const HEAD = "head,script,style,template,noscript";
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "LINK", "META", "HEAD", "TITLE"]);
  const STATE = ["aria-expanded", "aria-selected", "aria-checked", "aria-pressed", "aria-hidden", "aria-current", "aria-busy", "aria-invalid", "hidden", "open", "disabled", "src", "href", "data-state", "role", "type", "title", "alt", "placeholder", "aria-label"];
  const LOOK = ["color", "backgroundColor", "backgroundImage", "borderTopColor", "boxShadow", "filter", "fontWeight", "textDecorationLine", "left", "top", "transform", "opacity"];
  const TOLD = new Set([...STATE, "class", "style"]); // the others (data-*) are seen by what they change on the screen
  const flat = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  const cut = (s, n) => { const t = flat(s); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
  const kids = (el) => (el.shadowRoot ? [...el.shadowRoot.children, ...el.children] : [...el.children]);
  const shown = (el) => { const c = getComputedStyle(el); return c.display !== "none" && c.visibility !== "hidden" && c.visibility !== "collapse" && Number(c.opacity) > 0.01; };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    for (let e = el; e; e = e.parentElement || (e.getRootNode() instanceof ShadowRoot ? e.getRootNode().host : null)) if (!shown(e)) return false;
    return true;
  };
  const parentOf = (e) => e.parentElement || (e.getRootNode() instanceof ShadowRoot ? e.getRootNode().host : null);
  const inside = (box, el) => { for (let e = el; e; e = parentOf(e)) if (e === box) return true; return false; };
  const nameOf = (el) => {
    const by = el.getAttribute("aria-labelledby");
    const ref = by ? by.split(/\s+/).map((id) => { const n = el.getRootNode().getElementById ? el.getRootNode().getElementById(id) : null; return n ? n.textContent : ""; }).join(" ") : "";
    const label = el.labels && el.labels.length ? el.labels[0].innerText : "";
    const img = el.querySelector ? el.querySelector("img[alt],svg title") : null;
    const button = el.tagName === "INPUT" && /^(?:button|submit|reset)$/.test(el.type) ? el.value || el.type : "";
    return cut(flat(ref) || flat(el.getAttribute("aria-label")) || flat(label) || button || flat(el.innerText) || flat(el.getAttribute("title")) || flat(el.getAttribute("alt")) ||
      (img ? flat(img.getAttribute("alt") || img.textContent) : "") || flat(el.id) || flat(el.getAttribute("name")), 80);
  };
  const whereOf = (el) => {
    let e = parentOf(el);
    for (let i = 0; e && i < 12; e = parentOf(e), i++) {
      const own = flat(e.getAttribute && e.getAttribute("aria-label"));
      if (own) return cut(own, 60);
      const h = e.querySelector && e.querySelector("h1,h2,h3,h4,h5,h6,legend");
      if (h && flat(h.textContent)) return cut(h.textContent, 60);
    }
    return "";
  };
  const everyElement = () => { const out = []; const walk = (el) => { if (SKIP.has(el.tagName)) return; out.push(el); for (const k of kids(el)) walk(k); }; if (document.body) walk(document.body); return out; };
  // [element to press, the control]: a checkbox drawn by its label is pressed through the label
  const pressable = (el) => { if (visible(el)) return el; const l = el.labels && el.labels[0]; return l && visible(l) ? l : null; };
  const controls = () => {
    const all = everyElement();
    const real = new Set(all.filter((el) => el.matches(CONTROLS) && pressable(el)));
    // a control inside another (an icon with its own role in a button) is the outer one's
    const top = [...real].filter((el) => { for (let e = parentOf(el); e; e = parentOf(e)) if (real.has(e) && e.matches("a[href],button,summary,[role=button],[role=link]")) return false; return true; });
    // what only LOOKS like a control: the hand cursor, on something that holds and sits in no real one
    const looks = all.filter((el) => !real.has(el) && getComputedStyle(el).cursor === "pointer" && el.tagName !== "LABEL" && el.tagName !== "SELECT" && el.tagName !== "OPTION" && visible(el) && flat(el.innerText || el.getAttribute("aria-label") || el.getAttribute("title")) &&
      !(parentOf(el) && getComputedStyle(parentOf(el)).cursor === "pointer") && !top.some((t) => inside(t, el) || inside(el, t)) && !(el.closest && el.closest("label")) && !el.querySelector("input,select,textarea"));
    const set = new Set([...top, ...looks]);
    return all.filter((el) => set.has(el)).map((el) => {
      const tag = el.tagName.toLowerCase(), type = el.getAttribute("type") || "", role = el.getAttribute("role") || "";
      const href = tag === "a" || tag === "area" ? el.getAttribute("href") || "" : "";
      const name = nameOf(el);
      return { el, sig: [tag, type, role, name, href].join("|"), name, kind: looks.includes(el) ? "looks" : href ? "link" : /^(?:checkbox|radio)$/.test(type) || /checkbox|radio|switch/.test(role) ? "choice" : "button",
        href, abs: href ? el.href : "", tab: el.getAttribute("target") === "_blank", where: whereOf(el), disabled: el.disabled === true || el.getAttribute("aria-disabled") === "true" || !!(el.matches(":disabled")) };
    });
  };
  const numbered = () => { const seen = new Map(); return controls().map((c) => { const n = seen.get(c.sig) || 0; seen.set(c.sig, n + 1); return { ...c, nth: n }; }); };

  // the state of the page a person could notice, element by element: { v: visible, t: own text, s: state, c: look, n: children }
  const snap = () => {
    const m = new Map();
    const walk = (el, key, vis) => {
      if (SKIP.has(el.tagName) || m.size > 30000) return;
      const v = vis && shown(el);
      let t = "";
      for (const n of el.childNodes) if (n.nodeType === 3) t += n.data;
      let s = STATE.map((a) => (el.hasAttribute(a) ? a + "=" + el.getAttribute(a) : "")).join(";");
      const css = v ? getComputedStyle(el) : null;
      if ("value" in el && typeof el.value === "string") s += "|" + el.value;
      if ("checked" in el) s += "|" + el.checked;
      const k = kids(el);
      m.set(key, { el, v, t: flat(t), s, c: (typeof el.className === "string" ? el.className : "") + "|" + (el.getAttribute("style") || "") + "|" + (css ? LOOK.map((k) => css[k]).join(";") : ""), n: k.length, z: v ? el.offsetWidth + "x" + el.offsetHeight : "" });
      k.forEach((e, i) => walk(e, key + "/" + i, v));
    };
    walk(document.documentElement, "", true);
    return m;
  };
  const differs = (a, b) => !a || !b || a.v !== b.v || a.t !== b.t || a.s !== b.s || a.c !== b.c || a.n !== b.n;
  const W = { control: null, before: null, armed: false, writes: false, moved: false, flashes: [], sent: [], last: 0, copied: 0, printed: 0, invalid: [], full: 0, leaves: null, media: 0, talked: 0, asked: [], own: new Set(),
    // what changes by itself, by its place in the page: an element's own text or state · how many it holds · only its size or style · touched at all
    self: new Set(), grows: new Set(), sizes: new Set(), touched: new Map(), learning: false,
    // the press itself: nothing else runs while the page answers the event, so what changes then is the press's doing, a clock's place included
    pressing: false, pressedAt: -1e9, byPress: new Set(), filled: new Set() };
  const parentKey = (key) => key.slice(0, key.lastIndexOf("/"));
  const under = (set, key) => { for (let k = parentKey(key); k; k = parentKey(k)) if (set.has(k)) return true; return false; };
  const keyOf = (el) => (W.keys && W.keys.get(el) !== undefined ? W.keys.get(el) : null);
  const number = (m) => { W.keys = new WeakMap([...m].map(([k, x]) => [x.el, k])); };
  // every element there both times that is not what it was → note(kind, key). A new or a gone one shows in what holds it
  const changes = (was, now, note) => {
    for (const [k, b] of now) {
      const a = was.get(k);
      if (!a) continue;
      if (a.v !== b.v || a.t !== b.t || a.s !== b.s) note("self", k);
      if (a.n !== b.n && k !== "" && k !== "/0" && k !== "/1") note("grows", k);
      if (a.c !== b.c || a.z !== b.z) note("sizes", k);
    }
  };
  const byPress = (key) => W.byPress.has(key) || W.filled.has(parentKey(key));
  const learnt = (key) => (W.self.has(key) || under(W.grows, key)) && !byPress(key);
  const read = (list) => {
    if (!W.armed && !W.learning) return;
    for (const m of list) {
      const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      if (!el || (W.control && inside(W.control, el)) || (el.closest && el.closest(HEAD))) continue;
      if (m.type === "attributes" && (m.oldValue === el.getAttribute(m.attributeName) || !TOLD.has(m.attributeName))) continue;
      let key = keyOf(el);
      const mine = key !== null;
      for (let e = parentOf(el); key === null && e; e = parentOf(e)) key = keyOf(e); // a new one: what holds it
      if (!W.armed) { if (mine) W.touched.set(key, (W.touched.get(key) || 0) + 1); continue; }
      if (W.pressing) { if (key !== null) { (mine ? W.byPress : W.filled).add(key); if (m.type === "childList") W.filled.add(key); } }
      else if (key !== null && (W.touched.has(key) || (mine && W.self.has(key)) || W.grows.has(key) || under(W.grows, key))) continue;
      W.moved = true;
      W.last = performance.now();
      const seenNow = m.type === "attributes" && visible(el) ? cut(el.innerText, 80) : "";
      if (seenNow && W.flashes.length < 3 && !W.flashes.includes(seenNow)) W.flashes.push(seenNow);
      for (const n of m.addedNodes || []) { const t = n.nodeType === 1 && !SKIP.has(n.tagName) ? cut(n.innerText || n.textContent, 80) : n.nodeType === 3 ? cut(n.data, 80) : ""; if (t && W.flashes.length < 3 && !W.flashes.includes(t)) W.flashes.push(t); }
    }
  };
  const watch = new MutationObserver(read);
  const start = () => watch.observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true });
  start();
  const turn = new MessageChannel();
  turn.port1.onmessage = () => { read(watch.takeRecords()); W.pressing = false; };
  for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) window.addEventListener(t, (e) => {
    if (!W.armed || !e.isTrusted) return; // a carousel that presses its own button is no press
    if (!W.pressing) read(watch.takeRecords());
    W.pressing = true; W.pressedAt = performance.now();
    turn.port2.postMessage(0); // the first turn after everything the event set off
  }, true);
  // what can still come in between: a frame or a timer the page had asked for before the press. What it changes is the page's own
  for (const name of ["requestAnimationFrame", "setTimeout", "setInterval"]) {
    const real = window[name];
    window[name] = function (cb, ...more) {
      if (typeof cb !== "function") return real.call(window, cb, ...more);
      const mine = W.armed && W.pressing;
      return real.call(window, function (...args) {
        if (!W.pressing || mine) return cb.apply(this, args);
        read(watch.takeRecords()); W.pressing = false;
        try { return cb.apply(this, args); } finally { read(watch.takeRecords()); W.pressing = true; }
      }, ...more);
    };
  }
  const soon = () => W.pressing || performance.now() - W.pressedAt < 60; // a library can put its request off by a turn or two
  for (const t of ["play", "pause", "volumechange", "ratechange"]) document.addEventListener(t, () => { if (W.armed && soon()) W.media++; }, true);
  const play = window.HTMLMediaElement && HTMLMediaElement.prototype.play;
  if (play) HTMLMediaElement.prototype.play = function () { if (W.armed && soon()) W.media++; return play.apply(this, arguments); }; // one that is in no page
  const talk = window.WebSocket && WebSocket.prototype.send;
  if (talk) WebSocket.prototype.send = function () { if (W.armed && soon()) W.talked++; return talk.apply(this, arguments); };
  document.addEventListener("invalid", (e) => { if (W.armed && W.invalid.length < 6) W.invalid.push(nameOf(e.target)); }, true);
  window.print = () => { W.printed++; };
  const full = Element.prototype.requestFullscreen;
  if (full) Element.prototype.requestFullscreen = function () { if (W.armed) W.full++; return full.apply(this, arguments); };
  if (window.navigation) window.navigation.addEventListener("navigate", (e) => { if (W.armed && !/^(?:https?|about|blob|data|javascript):/i.test(e.destination.url)) W.leaves = cut(e.destination.url, 100); });
  const SAFE = /^(?:get|head|options)$/i;
  const RISKY = new RegExp(risky, "i");
  const acts = (url) => { try { const u = new URL(url, document.baseURI); return RISKY.test(u.pathname + u.search); } catch { return false; } };
  const stops = (method, url) => W.armed && !W.writes && (!SAFE.test(method || "GET") || acts(url));
  // what the page sends by itself (W.own) is no answer to the press, unless the press is what sent it this time
  const ask = (list, method, url, own) => { try { const u = new URL(url, document.baseURI), m = String(method || "GET").toUpperCase(); if (W.own.has(m + " " + u.origin + u.pathname) ? soon() : !own) list.push([m, u.href]); } catch { /* no address */ } };
  const sent = (method, url) => ask(W.sent, method, url, false);
  const goes = (method, url) => { if (W.armed) ask(W.asked, method, url, true); };
  const realFetch = window.fetch;
  if (realFetch) window.fetch = function (input, init) {
    const method = (init && init.method) || (input && typeof input === "object" && input.method) || "GET";
    const url = input && typeof input === "object" && input.url ? input.url : String(input);
    if (!stops(method, url)) { goes(method, url); return realFetch.apply(this, arguments); }
    sent(method, url);
    return new Promise(() => {});
  };
  const X = window.XMLHttpRequest && window.XMLHttpRequest.prototype;
  if (X) {
    const open = X.open, send = X.send, asked = new WeakMap();
    X.open = function (method, url) { asked.set(this, [method, String(url)]); return open.apply(this, arguments); };
    X.send = function () { const a = asked.get(this); if (a && stops(a[0], a[1])) { sent(a[0], a[1]); return undefined; } if (a) goes(a[0], a[1]); return send.apply(this, arguments); };
  }
  const beacon = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
  if (beacon) navigator.sendBeacon = function (url) { if (!stops("POST", String(url))) { goes("POST", String(url)); return beacon.apply(null, arguments); } sent("POST", String(url)); return true; };
  try {
    const clip = navigator.clipboard;
    if (clip) for (const k of ["writeText", "write"]) Object.defineProperty(clip, k, { configurable: true, value: () => { W.copied++; return Promise.resolve(); } });
    const exec = document.execCommand.bind(document);
    document.execCommand = (cmd, ...a) => { if (/^(?:copy|cut)$/i.test(cmd)) { W.copied++; return true; } return exec(cmd, ...a); };
  } catch { /* the page keeps its own */ }

  // the cursor put somewhere else (the pressed control itself takes it: no effect)
  const refocused = () => { const f = document.activeElement; return f && f !== W.focus && f !== document.body && !(W.control && (inside(W.control, f) || inside(f, W.control))) ? f : null; };

  const api = {
    list: () => numbered().map(({ el, ...c }) => c),
    frames: () => document.querySelectorAll("iframe,frame").length,
    find: (sig, nth) => { const c = numbered().find((x) => x.sig === sig && x.nth === nth); return c ? pressable(c.el) : null; },
    title: () => document.title,
    idleStart: () => { W.before = snap(); number(W.before); W.learning = true; },
    // what changed with nobody pressing anything (a clock, a carousel) is never an effect. It is left out by itself and by kind, never with
    // all it holds: a page that marks its whole content busy, or hidden behind a banner, once, would leave every control without an answer.
    // known: what the first page was seen to change by itself
    idleEnd: (known) => {
      const now = snap();
      if (known) { for (const kind of ["self", "grows", "sizes"]) for (const k of known[kind]) W[kind].add(k); for (const k of known.touched) W.touched.set(k, 1); }
      changes(W.before, now, (kind, k) => W[kind].add(k));
      read(watch.takeRecords());
      W.before = now;
      number(now);
    },
    // looks at an idle page, a second apart → what changes by itself: seen twice, or once when the page had long finished loading
    look: () => {
      const now = snap(), at = W.looks || (W.looks = { n: 0, last: null, self: new Map(), grows: new Map(), sizes: new Map() });
      if (at.last) changes(at.last, now, (kind, k) => { const x = at[kind].get(k) || [0, 0]; at[kind].set(k, [x[0] + 1, at.n]); });
      at.last = now; at.n++;
      number(now);
      W.learning = true;
    },
    selfMoving: () => {
      const pick = (m, once) => [...m].filter(([, [times, when]]) => times > 1 || (once && when > 2)).map(([k]) => k);
      return { self: pick(W.looks.self, true), grows: pick(W.looks.grows, false), sizes: pick(W.looks.sizes, true), touched: [...W.touched].filter(([, n]) => n > 1).map(([k]) => k) };
    },
    arm: (el, writes, own) => { read(watch.takeRecords()); W.own = new Set(own); W.asked = []; W.media = 0; W.talked = 0; W.control = el; W.writes = writes === true; W.sent = []; W.focus = document.activeElement; W.scroll = [scrollX, scrollY]; W.hash = location.hash; W.url = location.href; W.moved = false; W.flashes = []; W.invalid = []; W.copied = 0; W.printed = 0; W.full = 0; W.leaves = null; W.armed = true; W.last = performance.now(); },
    quiet: () => ({ ms: performance.now() - W.last, seen: W.moved || W.sent.length + W.copied + W.printed + W.full + W.media + W.talked + W.invalid.length > 0 || W.leaves !== null || refocused() !== null || location.href !== W.url || Math.abs(scrollY - W.scroll[1]) > 50 }),
    after: () => {
      const now = snap();
      const texts = (m) => { const out = new Map(); for (const [k, x] of m) if (x.v && x.t && !learnt(k)) out.set(x.t, (out.get(x.t) || 0) + 1); return out; };
      let page = false, look = false, own = false, ownLook = false, resized = false, stirred = false;
      for (const k of new Set([...W.before.keys(), ...now.keys()])) {
        const a = W.before.get(k), b = now.get(k);
        if (!differs(a, b)) { if (a.z !== b.z && !W.sizes.has(k)) resized = true; continue; }
        const mine = byPress(k), both = a && b;
        const self = both && (a.v !== b.v || a.t !== b.t || a.s !== b.s) && (mine || !W.self.has(k)), held = both && a.n !== b.n && (mine || !W.grows.has(k));
        if (both ? !self && !held && (a.c === b.c || (!mine && W.sizes.has(k))) : !mine && under(W.grows, k)) { stirred = true; continue; }
        const el = (b || a).el;
        const seen = both ? self || held : (a || b).v;
        if (W.control && inside(W.control, el)) { if (a && b && (a.t !== b.t || a.s !== b.s)) own = true; else ownLook = true; } else if (seen) page = true; else if (!a || !b || a.c !== b.c) look = true;
      }
      if (resized && !stirred) look = true; // a clock's new text can resize what is around it
      const t0 = texts(W.before), t1 = texts(now);
      const f = refocused();
      const mark = (() => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return location.hash.slice(1); } })();
      const jump = location.hash !== W.hash && mark && document.getElementById(mark) ? location.hash : null;
      return {
        page, look, own, ownLook, moved: W.moved, flashes: W.flashes, invalid: W.invalid, sent: W.sent, asked: W.asked, talked: W.talked, media: W.media, stirred, copied: W.copied, printed: W.printed, full: W.full, leaves: W.leaves, jump,
        shows: [...t1.keys()].filter((t) => !t0.has(t)).slice(0, 3).map((t) => cut(t, 80)), hides: [...t0.keys()].filter((t) => !t1.has(t)).slice(0, 3).map((t) => cut(t, 80)),
        focus: f ? nameOf(f) || f.tagName.toLowerCase() : null,
        scrolled: Math.abs(scrollY - W.scroll[1]) > 50 || Math.abs(scrollX - W.scroll[0]) > 50,
        moved_to: location.href !== W.url && location.href.replace(/#.*$/, "") !== W.url.replace(/#.*$/, "") ? location.href : null,
      };
    },
  };
  Object.defineProperty(window, "__devSpecWalk", { value: api });
}
/* c8 ignore stop */

// ---- the requests -----------------------------------------------------------------------------------------------------------------
// What happens to a request made after the press → "go" · "cut" (recorded, never sent; a page: not opened).
// r: { method, url (URL), nav (it opens a page), part (a script, a style, an image, a font: read to draw the page) }, o: { origin, allowWrites }
function holdRule(r, o) {
  if (r.nav && r.url.origin !== o.origin) return "cut"; // a page of another site: never, whatever is allowed here
  if (!SAFE_METHODS.has(r.method)) return o.allowWrites ? "go" : "cut";
  if (!o.allowWrites && !r.part && RE_RISKY_GET.test(r.url.pathname + r.url.search)) return "cut";
  return "go";
}
const site = (h) => h.split(".").slice(-2).join(".");
// A request to somebody else (visit counters, maps): never by itself a sign that the control works.
const isOutside = (u, base) => (PROBE.isLoopbackUrl(base) ? !PROBE.isLoopbackUrl(u) : site(u.hostname) !== site(base.hostname));
const shortUrl = (u, base) => { const s = u.origin === base.origin ? u.pathname + u.search + u.hash : u.href; return s.length > 100 ? s.slice(0, 99) + "…" : s; };

// ---- one page ---------------------------------------------------------------------------------------------------------------------
async function openPage(W) {
  const gate = await W.fence.gate();
  const context = await W.browser.newContext({ viewport: VIEWPORT, serviceWorkers: "block", acceptDownloads: false, proxy: { server: gate.server }, ignoreHTTPSErrors: true, ...(W.storage ? { storageState: W.storage } : {}) });
  const S = { armed: false, idle: null, open: 0, reqs: [], own: [], navs: [], errors: [], logs: [], dialogs: [], downloads: 0, status: new Map(), sockets: 0, tabs: [] };
  const base = W.url;
  await context.addInitScript(inPage, RE_RISKY_GET.source);
  let page = null;
  await context.route("**/*", async (route) => {
    const q = route.request();
    let u, nav = false, popup = false;
    try { u = new URL(q.url()); } catch { return route.continue().catch(() => {}); }
    try { nav = q.isNavigationRequest() && q.frame().parentFrame() === null; popup = nav && page !== null && q.frame().page() !== page; } catch { nav = q.isNavigationRequest(); popup = nav; }
    const key = q.method() + " " + u.origin + u.pathname;
    if (!S.armed) { if (S.idle) S.idle.add(key); return route.continue().catch(() => {}); }
    const type = q.resourceType(), part = /^(?:font|stylesheet|script|media)$/.test(type) || (type === "image" && RE_FILE.test(u.pathname));
    const what = holdRule({ method: q.method(), url: u, nav, part }, { origin: base.origin, allowWrites: W.allowWrites });
    const rec = { method: q.method(), url: shortUrl(u, base), outside: isOutside(u, base), held: what !== "go", href: u.href, key };
    if (nav) S.navs.push({ ...rec, popup });
    else if (!part) (S.idle && S.idle.has(key) ? S.own : S.reqs).push(rec); // own: what the page sends by itself too
    if (what === "go") return route.continue().catch(() => {});
    if (nav) return route.abort("aborted").catch(() => {});
    S.open = Math.max(0, S.open - 1); // left waiting, as with a slow server (an error the page would report is not the page's); the gate is shut before it can go on
  });
  page = await context.newPage();
  page.on("popup", (p) => S.tabs.push(p));
  page.on("pageerror", (e) => { if (S.armed && S.errors.length < 3) S.errors.push(B.errorLine(e)); });
  page.on("console", (m) => { if (S.armed && m.type() === "error" && S.logs.length < 3 && !/ERR_ABORTED|Failed to load resource/.test(m.text())) S.logs.push(m.text().split("\n")[0].slice(0, 160)); });
  page.on("dialog", (d) => { if (S.armed) S.dialogs.push({ type: d.type(), text: d.message().replace(/\s+/g, " ").slice(0, 160) }); d.dismiss().catch(() => {}); });
  page.on("download", () => { S.downloads++; });
  const count = (d) => (q) => { if (!q.isNavigationRequest()) S.open = Math.max(0, S.open + d); };
  page.on("request", count(1));
  page.on("requestfinished", count(-1));
  page.on("requestfailed", count(-1));
  page.on("response", (r) => { if (S.armed) S.status.set(r.url(), r.status()); });
  // from the press on, what the rules above did not see is stopped at the fence
  const cut = (method, href, opens) => {
    if (method === "WS") { S.sockets++; return; }
    const u = new URL(href), rec = { method, url: shortUrl(u, base), outside: isOutside(u, base), held: true, href };
    if (opens) S.navs.push({ ...rec, popup: false }); else if (!(S.idle && S.idle.has(method + " " + u.origin + u.pathname))) S.reqs.push(rec);
  };
  // a redirect is seen only at the fence: to a page of another site it is not followed, no more than a link is
  const acts = (u, dest) => (dest === "document" && u.origin !== base.origin) ||
    (!W.allowWrites && (/^(?:document|i?frame|empty)$/.test(dest) || (/^(?:image)?$/.test(dest) && !RE_FILE.test(u.pathname))) && RE_RISKY_GET.test(u.pathname + u.search));
  const hold = () => { S.armed = true; gate.hold(cut, { acts, writes: W.allowWrites }); };
  // the gate first: a page sends things as it closes, and a request left waiting would go on
  const close = async () => { if (!W.allowWrites || !S.armed) gate.shut(); try { await context.close(); } catch { /* closed */ } gate.shut(); };
  return { context, page, S, gate, hold, close };
}
// the server's own error (ECONNREFUSED…), never the browser's words for the gate's empty answer
async function opened(page, gate, url) {
  let r;
  try { r = await page.goto(url.href, { waitUntil: "load", timeout: 30000 }); } catch (e) { throw gate.failed ? new Error(gate.failed) : e; }
  if (r && r.status() === 502 && gate.failed) throw new Error(gate.failed);
  return r;
}
async function loaded(W, { page, gate }) {
  const r = await opened(page, gate, W.url);
  if (!gate.seen) throw Object.assign(new Error("the page did not come through dev-spec's own proxy"), { code: "no-fence" }); // then nothing could be promised
  await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {}); // a page that never goes quiet is walked as it is
  for (const s of W.before) await B.runStep(page, s, { base: W.url.href, env: W.env });
  if (W.before.length) await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
  return r;
}
const inWalk = (page, name, ...a) => page.evaluate(([n, args]) => window.__devSpecWalk[n](...args), [name, a]);

// ---- one control ------------------------------------------------------------------------------------------------------------------
async function pressOne(W, c) {
  const P = await openPage(W);
  const { page, S, gate } = P;
  const res = { status: "works", effects: [] };
  const add = (code, ...args) => res.effects.push({ code, args });
  try {
    await loaded(W, P);
    const handle = (await page.evaluateHandle(([s, n]) => window.__devSpecWalk.find(s, n), [c.sig, c.nth])).asElement();
    if (!handle) return { status: "lost", effects: [] };
    await handle.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    const box = await handle.boundingBox().catch(() => null);
    if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); // what the pointer alone changes is no answer to the press
    S.idle = new Set(W.asks);
    const from = Date.now();
    await inWalk(page, "idleStart");
    await page.waitForTimeout(IDLE_MS);
    await inWalk(page, "idleEnd", W.moving);
    if (gate.talks >= from) S.idle.add("ws");
    await page.evaluate(([el, writes, own]) => window.__devSpecWalk.arm(el, writes, own), [handle, W.allowWrites, [...S.idle]]);
    P.hold();
    try { await handle.click({ timeout: 3000, noWaitAfter: true }); } catch (e) {
      const m = String(e && e.message);
      if (/intercepts pointer events/.test(m)) { const by = /<([^>]{1,80})>[^\n]*intercepts pointer events/.exec(m); return { status: "covered", effects: by ? [{ code: "coveredBy", args: [by[1]] }] : [] }; }
      if (!/navigat|destroyed|closed/i.test(m)) return { status: "covered", effects: [{ code: "cantPress", args: [B.errorLine(e).slice(0, 120)] }] };
    }
    const t0 = Date.now();
    for (;;) {
      await page.waitForTimeout(100);
      const ms = Date.now() - t0;
      if (ms >= SETTLE_MAX_MS) break;
      const now = await inWalk(page, "quiet").catch(() => ({ ms: 0, seen: true }));
      const seen = now.seen || S.navs.length + S.reqs.length + S.dialogs.length + S.downloads + S.tabs.length + (S.idle.has("ws") ? 0 : S.sockets) + S.errors.length > 0;
      if (ms >= (seen ? SETTLE_MIN_MS : LATE_MS) && now.ms >= SETTLE_QUIET_MS && S.open === 0) break;
    }
    const nav = S.navs.find((n) => !n.popup && n.held) || S.navs.find((n) => !n.popup), tab = S.navs.find((n) => n.popup);
    const went = nav && !nav.held;
    if (went) await page.waitForLoadState("domcontentloaded", { timeout: 10000 }).catch(() => {});
    const failed = [...S.status].filter(([u, s]) => s >= 400 && [...S.navs, ...S.reqs].some((r) => r.href === u && !r.outside));
    if (went && !failed.some(([u]) => u === nav.href)) add("goes", nav.url, await page.title().catch(() => ""));
    else if (went) { /* the page it opens is the failure below */ }
    else if (nav) {
      const safe = SAFE_METHODS.has(nav.method), off = nav.outside || new URL(nav.href).origin !== W.url.origin;
      if (off && (safe || W.allowWrites)) add("leaves", nav.url); else if (safe) add("notOpened", nav.url); else add("sends", nav.method, nav.url, W.allowWrites);
    }
    if (tab && !SAFE_METHODS.has(tab.method)) add("sends", tab.method, tab.url, W.allowWrites);
    if (tab) add("tab", tab.url);
    else if (S.tabs.length) add("tab", S.tabs[0].url().replace(/^(blob|data):.*$/s, "$1:"));
    let toTop = false;
    const d = went ? null : await inWalk(page, "after").catch(() => null);
    if (d) {
      for (const [method, href] of d.sent) { const u = new URL(href); S.reqs.push({ method, url: shortUrl(u, W.url), outside: isOutside(u, W.url), held: true, href }); }
      for (const [method, href] of d.asked) { const u = new URL(href), r = S.own.find((x) => x.key === method + " " + u.origin + u.pathname); if (r) S.reqs.push(r); }
      if (d.moved_to) add("goes", shortUrl(new URL(d.moved_to), W.url), await page.title().catch(() => ""));
      if (d.shows.length) add("shows", d.shows);
      if (d.hides.length && !d.shows.length) add("hides", d.hides);
      if (d.page && !d.shows.length && !d.hides.length) add("changes");
      if (d.look && !d.page) add("look");
      if (d.own && !d.page) add("own");
      if (d.invalid.length) add("needs", d.invalid.filter(Boolean));
      if (d.copied) add("copies");
      if (d.printed) add("prints");
      if (d.full) add("full");
      if (d.media) add("plays");
      if (d.leaves) add("leaves", d.leaves);
      if (d.focus && !d.invalid.length) add("focus", d.focus);
      if (d.jump) add("jumps", d.jump);
      else if (/^#(?:top)?$/.test(c.href || "") && (d.scrolled || isTop(c.name))) toTop = true;
      else if (d.scrolled) add("scrolls");
    }
    for (const x of S.dialogs) add(x.type === "confirm" ? "asks" : "says", x.text);
    if (S.downloads) add("downloads");
    for (const r of dedupe(S.reqs.filter((x) => !x.outside && !SAFE_METHODS.has(x.method)))) add("sends", r.method, r.url, W.allowWrites);
    const kept = dedupe(S.reqs.filter((x) => !x.outside && x.held && SAFE_METHODS.has(x.method)));
    if (kept.length) add("notOpened", kept[0].url);
    if ((d && d.talked) || (S.sockets && !S.idle.has("ws"))) add("live");
    if (toTop && !res.effects.length) { add("toTop"); if (!isTop(c.name)) return { ...res, status: "nothing" }; }
    const noticed = res.effects.length > 0;
    // read, but nothing on the screen: said, never counted as an effect
    const reads = dedupe(S.reqs.filter((x) => !x.outside && SAFE_METHODS.has(x.method)));
    if (!noticed && reads.length) add("reads", reads[0].url, !!(d && d.stirred));
    if (!noticed && S.reqs.some((x) => x.outside)) add("counts", new URL(S.reqs.find((x) => x.outside).href).host);
    if (S.logs.length) add("log", S.logs[0]);
    if (S.errors.length) { res.status = "error"; res.effects.unshift({ code: "throws", args: [S.errors[0]] }); }
    else if (failed.length) { const u = new URL(failed[0][0]); res.status = "error"; res.effects.unshift({ code: "answers", args: [shortUrl(u, W.url), failed[0][1]] }); }
    else if (!noticed) {
      res.status = d && d.moved ? "undone" : "nothing";
      if (d && d.moved && d.flashes.length) res.effects.unshift({ code: "flashed", args: [d.flashes] });
      if (d && !d.moved && d.ownLook) add("ownLook");
      if (d && d.stirred && !res.effects.some((x) => x.code === "flashed" || x.code === "ownLook")) add("stirs"); // the reader knows where to look: a carousel, a status line
    }
    if (W.out && SUSPECT.includes(res.status) && !(await B.shownOn(page, W.sec.hidden))) {
      const file = path.join(W.out, "button-" + String(c.n).padStart(3, "0") + ".png");
      try { await page.screenshot({ path: file, timeout: 5000 }); res.shot = file; } catch { /* the page is gone */ }
    }
    return res;
  } finally { await P.close(); }
}
const dedupe = (list) => { const seen = new Set(); return list.filter((r) => { const k = r.method + " " + r.url; return !seen.has(k) && seen.add(k); }); };

// ---- the walk ---------------------------------------------------------------------------------------------------------------------
// o: { chromium, url (URL), login, before (steps), env, out (an existing folder | null), max, timeoutS, allowWrites, show, onResult }
// → { ok, url, title, browser, controls, results: [{ n, name, kind, where, href?, times?, status, effects, shot? }], counts, suspects, frames, truncated }
async function walkButtons(o) {
  const { browser, channel } = await B.launch(o.chromium, { show: o.show, more: LAUNCH });
  const fence = openFence();
  const until = Date.now() + (o.timeoutS || TIMEOUT_DEFAULT_S) * 1000;
  const sec = B.secretsOf([...(o.login || []), ...(o.before || [])], o.env || {});
  const W = { browser, fence, sec, moving: null, asks: new Set(), url: o.url, before: o.before || [], env: o.env || {}, allowWrites: o.allowWrites === true, out: o.out || null, storage: null };
  try {
    if (o.login && o.login.length) {
      const gate = await fence.gate();
      const context = await browser.newContext({ viewport: VIEWPORT, proxy: { server: gate.server }, ignoreHTTPSErrors: true });
      const page = await context.newPage();
      await opened(page, gate, W.url);
      for (let i = 0; i < o.login.length; i++) try { await B.runStep(page, o.login[i], { base: W.url.href, env: W.env }); } catch (e) { throw Object.assign(new Error(B.mask(B.errorLine(e), sec.values)), { code: "step-failed", step: i + 1, part: "login" }); }
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      W.storage = await context.storageState();
      await context.close();
    }
    const first = await openPage(W);
    let list, title, frames, status;
    try {
      const r = await loaded(W, first).catch((e) => { if (e.code === "no-fence") throw e; throw Object.assign(new Error(B.mask(B.errorLine(e), sec.values)), { code: W.before.length && !/net::|^E[A-Z]+$|Timeout.*goto|page\.goto/.test(String(e.message)) ? "step-failed" : "no-answer", part: "before" }); });
      status = r ? r.status() : null;
      if (status !== null && status >= 400) throw Object.assign(new Error("HTTP " + status), { code: "no-answer" });
      list = await inWalk(first.page, "list");
      title = await inWalk(first.page, "title");
      frames = await inWalk(first.page, "frames");
      first.S.idle = W.asks; // and what it sends with nobody touching it: a ping, a poll
      const from = Date.now();
      for (let i = 0; i < LOOKS; i++) { if (i) await first.page.waitForTimeout(LOOK_MS); await inWalk(first.page, "look"); }
      W.moving = await inWalk(first.page, "selfMoving");
      if (first.gate.talks >= from) W.asks.add("ws");
    } finally { await first.close(); }
    // the same link twice (a menu at the top and at the bottom) is pressed once
    const seen = new Map(), todo = [];
    for (const c of list) {
      const k = c.kind === "link" ? "link|" + c.abs + "|" + c.name : null;
      if (k && seen.has(k)) { seen.get(k).times = (seen.get(k).times || 1) + 1; continue; }
      const item = { ...c, n: todo.length + 1 };
      if (k) seen.set(k, item);
      todo.push(item);
    }
    const max = o.max || MAX_DEFAULT;
    const walked = todo.slice(0, max);
    const results = new Array(walked.length);
    let next = 0;
    const worker = async () => {
      while (next < walked.length) {
        const i = next++, c = walked[i];
        let r;
        if (c.disabled) r = { status: "disabled", effects: [] };
        else if (c.kind === "link" && !/^(?:https?:|javascript:)/i.test(c.abs)) r = { status: "outside", effects: [{ code: "leaves", args: [c.href.slice(0, 100)] }] };
        else if (c.kind === "link" && /^https?:/i.test(c.abs) && new URL(c.abs).origin !== W.url.origin) r = { status: "outside", effects: [{ code: "leaves", args: [c.abs.slice(0, 100)] }] };
        else if (Date.now() > until) r = { status: "not-reached", effects: [] };
        else r = await pressOne(W, c).catch((e) => ({ status: "error", effects: [{ code: "cantPress", args: [B.errorLine(e).slice(0, 160)] }] }));
        results[i] = B.mask({ n: c.n, name: c.name, kind: c.kind, where: c.where, ...(c.href ? { href: c.href } : {}), ...(c.times ? { times: c.times } : {}), ...r }, sec.values);
        if (o.onResult) o.onResult(results[i], walked.length);
      }
    };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, walked.length || 1) }, worker));
    const counts = {};
    for (const r of results) counts[r.status] = (counts[r.status] || 0) + 1;
    return { ok: true, url: W.url.href, title: B.mask(title, sec.values), browser: channel, controls: todo.length, results, counts, suspects: results.filter((r) => SUSPECT.includes(r.status)).length,
      frames, allowWrites: W.allowWrites, ...(todo.length > walked.length ? { truncated: todo.length - walked.length } : {}) };
  } finally { await browser.close().catch(() => {}); fence.close(); }
}

// A folder for the pictures: made here (never through a link), git-ignored when it is under an .execution/ folder of .specs/.
function outFolder(dir) {
  const abs = path.resolve(dir);
  fs.mkdirSync(abs, { recursive: true });
  if (!fs.lstatSync(abs).isDirectory()) throw Object.assign(new Error(abs), { code: "bad-out" });
  const i = abs.split(path.sep).lastIndexOf(".execution");
  if (i > 0) { const ig = path.join(abs.split(path.sep).slice(0, i + 1).join(path.sep), ".gitignore"); if (!fs.existsSync(ig)) fs.writeFileSync(ig, "*\n"); }
  return abs;
}

module.exports = { walkButtons, holdRule, isOutside, inPage, outFolder, SUSPECT, RE_RISKY_GET, MAX_DEFAULT, MAX_CONTROLS, TIMEOUT_DEFAULT_S };
