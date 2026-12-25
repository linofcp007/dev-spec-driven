"use strict";

/**
 * Loaded in every Node process of a run of the test review's copy (NODE_OPTIONS --require), never in the user's own project.
 *
 * The question a marked place asks: `__dsp(id, its global)` → true when that place is broken for the test that is running
 * (DEV_SPEC_PROBE_PLAN). Without a plan (the recording run) it writes which test runs which place, once per pair, and is always
 * false. Outside a test nothing is ever broken.
 *
 * The fence: a broken safeguard must not do for real what it exists to stop. From the first place a test asks for until the process
 * ends — what a test left behind goes on after it —, a write or a removal outside the review's own folder (DEV_SPEC_PROBE_ROOT; the
 * temporary and the home folder are inside it), a program or a worker started and a connection to another machine are refused, and the
 * test is written down (`fence`): the review never judges it. Between two tests it is the file that is written down, with no name.
 */

const fs = require("fs");
const path = require("path");

const OUT = process.env.DEV_SPEC_PROBE_OUT, ROOT = process.env.DEV_SPEC_PROBE_ROOT;
const ALL = 4294967295; // in a plan: every place at once
const LIMIT_MS = 20000; // a broken place can make a loop endless: the test ends with an error (sooner where DEV_SPEC_PROBE_WAITS says so)

if (OUT && ROOT && !process.__dsp) {
  const WIN = process.platform === "win32";
  const plain = (p) => { const s = path.resolve(p).split(path.sep).join("/"); return WIN ? s.toLowerCase() : s; };
  const testPath = (p) => plain(/^file:/.test(p) ? require("url").fileURLToPath(p) : p);
  let plan = null, waits = {}; // waits: a test file → how long one test of it may wait, in ms
  try { plan = JSON.parse(fs.readFileSync(process.env.DEV_SPEC_PROBE_PLAN, "utf8")); } catch { /* the recording run */ }
  try { waits = JSON.parse(fs.readFileSync(process.env.DEV_SPEC_PROBE_WAITS, "utf8")); } catch { /* none said */ }

  // ---- what is written: `=<n>\t<file>\t<name>` names a test, `<n>:<code>,<code>…` what it ran (four times the place's id, +1: a condition
  // or an answer was yes, +2: no, +3: it ran more than once), `!<n>\t<what>` the fence. At the end of every synchronous step: a runner
  // kills its workers without an exit event
  const file = path.join(OUT, "hits-" + process.pid + "-" + Date.now().toString(36) + ".txt");
  const append = fs.appendFileSync, numbers = new Map(), seen = [], fresh = new Map();
  let head = "", waiting = false;
  const flush = () => {
    waiting = false;
    let t = head;
    head = "";
    for (const [n, ids] of fresh) t += n + ":" + ids.join(",") + "\n";
    fresh.clear();
    if (t) try { append(file, t); } catch { /* the folder is gone */ }
  };
  const later = () => { if (!waiting) { waiting = true; queueMicrotask(flush); } };
  process.on("exit", flush);
  const numberOf = (f, name) => {
    const k = f + "\t" + name.replace(/[\r\n]+/g, " ");
    let n = numbers.get(k);
    if (n === undefined) { n = numbers.size; numbers.set(k, n); seen[n] = new Map(); head += "=" + n + "\t" + k + "\n"; }
    return n;
  };

  // ---- the test that is running → [its file as the runner names it, its full name | ""], or null: no runner in this process
  let jestGlobal = null; // the global of the test file a Jest worker runs now (it runs one at a time)
  // A file that starts a program before any code of the project runs has given no mark yet: its world is known when Jest makes it. Until its
  // `expect` is there, no file is named — never the one before.
  const vm = require("vm"), newContext = vm.createContext;
  vm.createContext = function (...a) {
    const context = newContext.apply(this, a), depth = Error.stackTraceLimit;
    Error.stackTraceLimit = 60;
    const jests = /jest-environment/.test(new Error().stack);
    Error.stackTraceLimit = depth;
    if (jests) jestGlobal = vm.runInContext("this", context);
    return context;
  };
  // Between two tests (a beforeAll, an afterAll) Jest's expect still says the name of the last one: whether one runs, its own state knows.
  let stateOf = null, stateKey;
  const jestName = (s) => {
    if (stateOf !== jestGlobal || !stateKey) { stateOf = jestGlobal; stateKey = Object.getOwnPropertySymbols(jestGlobal).find((k) => k.description === "JEST_STATE_SYMBOL"); }
    const state = stateKey && jestGlobal[stateKey];
    return state && !state.currentlyRunningTest ? "" : s.currentTestName || "";
  };
  // No test left in the file: what an afterAll runs prepares none (one that closes a connection would make 360 files of 518 "set up").
  const left = (b) => (b.children || []).some((c) => (c.type === "test" ? !c.startedAt : left(c)));
  let gap = null, over = false; // the same answer until another test has run: the global, the last test's name
  const finished = () => {
    const state = stateOf && stateOf === jestGlobal && stateKey && jestGlobal[stateKey], last = state && jestGlobal.expect.getState().currentTestName;
    if (!last) return false;
    if (!gap || gap[0] !== jestGlobal || gap[1] !== last) { gap = [jestGlobal, last]; over = !!state.rootDescribeBlock && !left(state.rootDescribeBlock); }
    return over;
  };
  const vitestName = (task) => {
    const names = [];
    for (let t = task; t; t = t.suite) if (t.name && t.type !== "file" && !(t.filepath && !t.suite)) names.unshift(t.name);
    return names.join(" ");
  };
  const current = () => {
    const w = globalThis.__vitest_worker__ || (jestGlobal && jestGlobal.__vitest_worker__);
    if (w) return [w.filepath || (w.current && w.current.file && w.current.file.filepath) || "", w.current && w.current.type !== "suite" ? vitestName(w.current) : ""]; // (a group's beforeAll says the group)
    const e = jestGlobal && jestGlobal.expect, s = e && e.getState && e.getState();
    return s && s.testPath ? [s.testPath, jestName(s)] : null;
  };
  // Vitest's tests that run at the same time: whose place was asked for can't be told, so each is written down as not judged.
  const mixed = new WeakSet();
  const together = (t, f) => {
    if (!t || !t.concurrent || !t.file || mixed.has(t.file)) return;
    mixed.add(t.file);
    const each = (l) => { for (const x of l || []) if (x.tasks) each(x.tasks); else if (x.concurrent) { const n = numberOf(f, vitestName(x)); head += "!" + n + "\tconcurrent\n"; } }; // (numberOf writes to `head` first)
    each(t.file.tasks);
    later();
  };
  const files = new Map();
  const now = () => {
    let c = null;
    try { c = current(); } catch { /* the runner is between two files */ }
    if (!c) return ["?", ""];
    let f = files.get(c[0]);
    if (f === undefined) { f = c[0] ? testPath(c[0]) : "?"; files.set(c[0], f); }
    return [f, c[1]];
  };

  // A place can be asked for in a loop over every pixel of a photo: what is known of the running test is kept until another one runs
  // (Vitest: its task object; Jest: its file and name). Outside a test nothing is kept: the same objects serve the next file.
  let task = null, path1 = "", number = 0, places = null, broken = 0, since = 0, calls = 0, limit = LIMIT_MS, begun = false;
  const same = () => {
    const w = globalThis.__vitest_worker__ || (jestGlobal && jestGlobal.__vitest_worker__);
    let t = null, p = "";
    if (w) t = w.current || null;
    else { const e = jestGlobal && jestGlobal.expect, s = e && e.getState && e.getState(); if (s) { t = jestName(s) || null; p = s.testPath; } }
    if (t !== null && t === task && p === path1) return true;
    task = t; path1 = p;
    return false;
  };
  const note = (id, kind) => {
    if (!places) return;
    const had = places.get(id) || 0, bit = 1 << kind;
    if (had & bit) return;
    places.set(id, had | bit);
    if (!fresh.has(number)) fresh.set(number, []);
    fresh.get(number).push(id * 4 + kind);
    later();
  };
  const ask = process.__dsp = globalThis.__dsp = (id, g) => {
    if (g && g !== globalThis) jestGlobal = g;
    let known = false;
    try { known = same(); } catch { task = null; /* the runner is between two files */ }
    if (!known) {
      const [f, name] = now();
      begun = begun || !!name;
      if (!plan) { if (!name && finished()) places = null; else { number = numberOf(f, name); places = seen[number]; together(task, f); } } else { broken = (name && plan[f] && plan[f][name.replace(/[\r\n]+/g, " ")]) || 0; since = Date.now(); calls = 0; limit = Math.min(LIMIT_MS, waits[f] || LIMIT_MS); }
    }
    if (!plan) {
      note(id, places && places.has(id) ? 3 : 0);
      return false;
    }
    if (broken === 0) return false;
    if ((++calls & 1023) === 0 && Date.now() - since > limit) throw new Error("dev-spec: the test did not end with this place broken");
    return broken === id || broken === ALL;
  };
  process.__dspIf = globalThis.__dspIf = (id, v, g) => {
    const broken = ask(id, g);
    if (!plan) note(id, v ? 1 : 2);
    return broken ? !v : v;
  };
  process.__dspOut = globalThis.__dspOut = (id, v, g) => {
    const broken = ask(id, g);
    if (!plan) note(id, Array.isArray(v) ? (v.length ? 1 : 2) : v ? 1 : 2);
    return broken ? other(v) : v;
  };
  // What a function answers when its answer is changed: of the same kind, or `true` where there was none.
  const other = (v) => {
    if (v === undefined || v === null) return true;
    if (Array.isArray(v)) return v.length ? v.slice(0, -1) : [true];
    if (typeof v === "object") return typeof v.then === "function" ? v.then(other) : v;
    return typeof v === "boolean" ? !v : typeof v === "number" ? (v === v ? v + 1 : 0) : typeof v === "string" ? v + "~" : v;
  };

  // A test that waits for what a broken place never answers waits until its own time is over: a minute or two, where the project says so for
  // that test. A longer wait than the whole file ever took is cut (Vitest: only a test's own time, its calls between processes wait that way too).
  if (plan) for (const o of [globalThis, require("timers")]) {
    const was = o.setTimeout;
    const own = () => (globalThis.__vitest_worker__ ? /withTimeout/i.test(new Error().stack) : jestGlobal);
    const mine = Object.assign(function setTimeout(fn, ms, ...a) { const most = ms > 1000 ? waits[now()[0]] : 0; return was.call(this, fn, most && ms > most && own() ? most : ms, ...a); }, was);
    if (was[require("util").promisify.custom]) Object.defineProperty(mine, require("util").promisify.custom, { value: was[require("util").promisify.custom] });
    try { o.setTimeout = mine; } catch { /* read-only */ }
  }

  // ---- the fence
  const refuse = (what, code) => {
    const [f, name] = now();
    if (!name && !begun) return null; // the runner's own work, the first setup: nothing was broken yet
    const n = numberOf(f, name); // (it adds the test's own line to `head`)
    head += "!" + n + "\t" + String(what).replace(/\s+/g, " ").slice(0, 200) + "\n";
    later();
    return Object.assign(new Error("dev-spec: refused while the tests are reviewed: " + what), { code });
  };
  const real = fs.realpathSync.native || fs.realpathSync;
  const under = plain(real(ROOT)) + "/";
  // Where a path really is: its nearest folder that exists, links followed.
  const whereIs = (p) => {
    const rest = [];
    for (let d = path.resolve(p); ;) {
      try { return plain(path.join(real(d), ...rest)); } catch { /* not there: its parent */ }
      const up = path.dirname(d);
      if (up === d) return plain(p);
      rest.unshift(path.basename(d));
      d = up;
    }
  };
  const asPath = (p) => (p instanceof Uint8Array ? Buffer.from(p).toString() : p && p.protocol === "file:" && p.href ? require("url").fileURLToPath(String(p.href)) : p); // (jsdom has a URL of its own)
  const outside = (p, op) => {
    const s = asPath(p);
    if (typeof s !== "string") return null; // an open file, a wrong argument: Node's own answer
    if (/^(?:[\\/]{2}[.?][\\/](?:pipe|nul)\b|\/dev\/(?:null|stdout|stderr|tty)$)/i.test(s)) return null;
    return (whereIs(s) + "/").startsWith(under) ? null : refuse(op + " " + s, "EPERM");
  };
  const writes = (flags) => (typeof flags === "number" ? (flags & 3) !== 0 : typeof flags === "string" && /[wa+]/.test(flags));
  const CHANGES = { // the arguments that name what is changed
    writeFile: [0], appendFile: [0], rm: [0], rmdir: [0], unlink: [0], truncate: [0], mkdir: [0], mkdtemp: [0], chmod: [0], lchmod: [0], chown: [0], lchown: [0],
    utimes: [0], lutimes: [0], rename: [0, 1], copyFile: [1], cp: [1], symlink: [1], link: [0, 1], createWriteStream: [0], open: "flags",
  };
  const PROMISED = require("util").promisify.custom; // promisify(exec) answers {stdout, stderr} through it
  const wrap = (o, name, make) => {
    const was = o[name];
    if (typeof was !== "function") return;
    const mine = Object.assign(make(was), was);
    if (was[PROMISED]) Object.defineProperty(mine, PROMISED, { value: make(was[PROMISED]), enumerable: false });
    try { o[name] = mine; } catch { /* read-only */ }
  };
  const checked = (op, args) => {
    const at = CHANGES[op];
    if (at === "flags") return writes(args[1]) ? outside(args[0], op) : null;
    for (const i of at) { const e = outside(args[i], op); if (e) return e; }
    return null;
  };
  for (const op of Object.keys(CHANGES)) {
    for (const name of [op, op + "Sync"]) wrap(fs, name, (was) => function (...a) { const e = checked(op, a); if (e) throw e; return was.apply(this, a); });
    wrap(fs.promises, op, (was) => function (...a) { const e = checked(op, a); return e ? Promise.reject(e) : was.apply(this, a); });
  }
  const cp = require("child_process");
  for (const name of ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"]) {
    wrap(cp, name, (was) => function (...a) { const e = refuse("start " + a[0], "EPERM"); if (e) throw e; return was.apply(this, a); });
  }
  wrap(process, "kill", (was) => function (pid, sig) { const e = sig === 0 ? null : refuse("kill " + pid, "EPERM"); if (e) throw e; return was.call(this, pid, sig); });
  const workers = require("worker_threads"), Thread = workers.Worker;
  workers.Worker = class Worker extends Thread { constructor(...a) { const e = refuse("start a worker", "EPERM"); if (e) throw e; super(...a); } }; // (no test runs in it: its fence would be open)
  const LOOPBACK = /^(?:localhost|127(?:\.\d{1,3}){3}|::1|\[::1\]|::ffff:127(?:\.\d{1,3}){3}|0\.0\.0\.0|::)$/i;
  wrap(require("net").Socket.prototype, "connect", (was) => function (...a) {
    const o = Array.isArray(a[0]) ? a[0][0] : a[0];
    const host = o && typeof o === "object" ? (o.path ? "" : o.host) : typeof a[1] === "string" && !isNaN(o) ? a[1] : "";
    const e = host && !LOOPBACK.test(host) ? refuse("connect to " + host, "ECONNREFUSED") : null;
    if (!e) return was.apply(this, a);
    process.nextTick(() => this.destroy(e));
    return this;
  });
  const udp = require("dgram").Socket.prototype;
  for (const name of ["send", "connect"]) wrap(udp, name, (was) => function (...a) {
    const host = a.slice(1).find((x) => typeof x === "string"), e = host && !LOOPBACK.test(host) ? refuse("send to " + host, "ECONNREFUSED") : null;
    if (e) throw e;
    return was.apply(this, a);
  });
  try { require("module").syncBuiltinESMExports(); } catch { /* an older Node: `import { rm } from "fs"` keeps the real one */ }
}
