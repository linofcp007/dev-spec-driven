"use strict";

/**
 * `dev-spec test-review` (1.65): which tests give a signal when the code breaks. In a copy of the project, never in it:
 *   1. the tests as they are; one that is not green there is not judged
 *   2. every function and condition marked (test-review/mark-*), and a run that writes which test runs which of them
 *   3. rounds, until nothing is left to ask or the time is over: each test with ONE place broken for it alone (a function that
 *      answers nothing or something else, a condition turned round) — does it go red? (test-review/plan.js)
 *   4. one verdict per test, and the lists: what may go, what may be merged, what must be strengthened, and what a person has to
 *      read because no code of the project runs in it (test-review/lists.js)
 * A test that never failed is no useless test: the question is whether it would. Nothing is deleted here, or proposed without the
 * reason; a test that starts programs, needs the network or writes elsewhere is "not judged" (the fence — probe.cjs), and said so.
 *
 *   findSuites(src)              → { ok, files, suites: [{ name, folder, runner }] } | { ok: false, code }
 *   reviewTests({ src, suite, files, env, minutes, jobs, args, only, extra, trustCrates, say }) → Promise<result>
 *     { ok: true, suite, tests, places, rounds, probes, done, seconds, remove, merge, near, strengthen, functions, look, unknown } | { ok: false, code, … }
 *   reportFile(src, suite)       → where the report goes: ~/.dev-spec/test-review/, never in the project
 *   dropWork(work) · clearCopies(src) · stopAll()
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { Review } = require("./test-review/plan.js");
const { makeCopy, keeper, removeTree, projectFiles, isTestFile } = require("./test-review/copy.js");
const { suitesOf, runnerOf, reviewEnv, readHits, splitKey, stopAll, plain, LOOKED } = require("./test-review/runners.js");
const { listsOf } = require("./test-review/lists.js");

const COMMON = 0.9, COMMON_FILES = 5; // leaveOutCommon
const MINUTES = 20;       // of rounds, unless --minutes says
const JOBS_MAX = 8;
const WANT = 4;           // the places each test is tried with
const CLEAN_LIMIT_S = 3600;
const ROUND_MIN_S = 180;  // a round gets three times what the recording run took, never less than this
const REACHED_MIN = 0.1;  // fewer tests than this reaching a mark: the suite runs the code where the marks are not
const FORMAT = 1;         // of the files a review leaves in its work folder

const read = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return null; } };
const write = (p, v) => fs.writeFileSync(p, JSON.stringify(v));

// What the review is about: the same → a review that was stopped goes on where it was.
function stampOf(src, files, facts) {
  const h = crypto.createHash("sha256").update(JSON.stringify([FORMAT, facts]));
  for (const f of files) { let s = null; try { s = fs.statSync(path.join(src, f)); } catch { /* deleted */ } h.update(f + "|" + (s ? s.size + "|" + s.mtimeMs : "") + "\n"); }
  return h.digest("hex");
}

const memo = (fn) => { const m = new Map(); return (k) => { if (!m.has(k)) m.set(k, fn(k)); return m.get(k); }; };

// One review at a time in a work folder.
function holdWork(work) {
  const file = path.join(work, "running.json"), other = read(file);
  if (other && other.pid !== process.pid) { try { process.kill(other.pid, 0); return false; } catch { /* it is over */ } }
  fs.mkdirSync(work, { recursive: true });
  write(file, { pid: process.pid });
  return true;
}

// The project's own names: a folder a person can recognise, and what tells two of one name apart.
const nameFor = (src) => path.basename(src).replace(/[^\w.-]+/g, "-").slice(0, 40) + "-" + crypto.createHash("sha256").update(process.platform === "win32" ? src.toLowerCase() : src).digest("hex").slice(0, 8);
const fileName = (s) => s.name.replace(/[^\w.-]+/g, "-");
const workRoot = (src) => path.join(fs.realpathSync.native(os.tmpdir()), "dev-spec-test-review", nameFor(src));
const reportFile = (src, suite) => path.join(os.homedir(), ".dev-spec", "test-review", nameFor(src), fileName(suite) + ".md");

function findSuites(src) {
  const files = projectFiles(src);
  if (!files) return { ok: false, code: "no-git" };
  const suites = suitesOf(src, files).map((s) => ({ name: s.folder === "." ? s.runner : s.folder + ":" + s.runner, ...s }));
  return suites.length ? { ok: true, files, suites } : { ok: false, code: "no-suite" };
}

// What --with names: a file inside the project, or every file of a folder (what a build left there). null: neither.
function withFiles(src, name) {
  const f = path.relative(src, path.resolve(src, name)).split(path.sep).join("/"), at = path.join(src, f);
  if (!f || /^\.\.(?:\/|$)/.test(f) || path.isAbsolute(f) || !fs.existsSync(at)) return null;
  if (!fs.statSync(at).isDirectory()) return [f];
  return fs.readdirSync(at, { withFileTypes: true }).flatMap((e) => (e.isFile() ? [f + "/" + e.name] : e.isDirectory() && !/^(?:node_modules|\.git)$/.test(e.name) ? withFiles(src, f + "/" + e.name) : []));
}

// What (nearly) every test of a suite of several files runs, and what runs before each file: the set-up they share, not what one of them
// is about. It leaves their reach: broken, it would say the same of all, and a test that runs nothing else would be tried for nothing.
function leaveOutCommon(tests, covers, setup) {
  const files = new Set(tests.map((t) => splitKey(t)[0])), out = { setup: new Set(), tests: new Set() };
  if (files.size < COMMON_FILES) return out;
  const often = (lists, most) => {
    const n = new Map();
    for (const l of lists) for (const id of l) n.set(id, (n.get(id) || 0) + 1);
    return new Set([...n].filter(([, k]) => k >= most * COMMON).map(([id]) => id));
  };
  out.setup = often(Object.values(setup), files.size);
  const ran = often(tests.map((t) => covers.get(t)), tests.length);
  for (const t of tests) for (const id of ran) if (covers.get(t).delete(id)) out.tests.add(t);
  return out;
}

async function reviewTests(o) {
  const { src, suite, say } = o, only = o.only && o.only.length ? o.only : null, withs = (o.extra || []).map((f) => withFiles(src, f)), extra = [...new Set(withs.flat())], files = [...new Set([...o.files, ...extra])];
  if (withs.includes(null)) return { ok: false, code: "bad-with", file: o.extra[withs.indexOf(null)] };
  if (suite.runner === "cargo" && !o.trustCrates) return { ok: false, code: "rust-risk" }; // what a crate does by itself no text of the project says
  const folder = o.work || path.join(workRoot(src), fileName(suite)), want = o.want || WANT, limit = o.minutes || MINUTES;
  const jobs = o.jobs || Math.max(1, Math.min(JOBS_MAX, Math.floor(os.cpus().length / 2)));
  if (!holdWork(folder)) return { ok: false, code: "busy", work: folder };
  const work = fs.realpathSync.native(folder); // as the runners name a test's file: no 8.3 name, no link
  const at = (f) => path.join(work, f);
  const stamp = stampOf(src, files, { suite, args: o.args, only, extra });
  let s = read(at("review.json"));
  if (s && s.stamp !== stamp) { for (const e of fs.readdirSync(work)) if (e !== "running.json") removeTree(at(e)); s = null; }
  s = s || { stamp, real: [], notes: {} };
  const save = () => { s.real = [...real]; write(at("review.json"), s); };
  const real = new Map(s.real); // a test file as the runner names it → its path in the package

  if (!s.copy) {
    removeTree(at("copy"));
    removeTree(at("site"));
    say({ code: "copying" });
    const c = makeCopy({ src, work, extra, php: suite.runner === "phpunit" });
    s.copy = { dir: c.dir, files: c.files };
  }
  const { dir } = s.copy;
  const env = reviewEnv(o.env, work);
  const R = runnerOf(suite.runner, { src, dir, pkg: suite.folder, work, jobs, jobsGiven: !!o.jobs, args: o.args || [], env, real, notes: s.notes, say });
  const run = async (label, given) => {
    const out = at("run-" + label), t0 = Date.now();
    removeTree(out);
    fs.mkdirSync(out, { recursive: true });
    return { res: await R.run({ limitS: CLEAN_LIMIT_S, files: only, ...given, out }), out, seconds: (Date.now() - t0) / 1000 };
  };
  const passed = (m) => [...m].filter(([, v]) => v === "passed").map(([t]) => t);

  // 1. as they are
  if (R.reads && !R.reads()) return { ok: false, code: "no-parser", work };
  if (!s.clean) {
    say({ code: "clean" });
    const r = await run("clean", {});
    if (!r.res.size) return { ok: false, code: "no-tests", log: path.join(r.out, "log-0.txt"), work };
    if (!passed(r.res).length) return { ok: false, code: "all-red", tests: r.res.size, log: path.join(r.out, "log-0.txt"), work };
    Object.assign(s, { clean: [...r.res], cleanSeconds: r.seconds });
    save();
  }
  let clean = new Map(s.clean);
  say({ code: "cleaned", tests: clean.size, passed: passed(clean).length, seconds: Math.round(s.cleanSeconds) });

  // 2. the marks, and which test runs which
  if (!s.places) {
    let id = 0;
    const inside = suite.folder === "." ? "" : suite.folder + "/", bad = [];
    const code = s.copy.files.filter((f) => f.startsWith(inside) && R.code(f) && !isTestFile(f));
    const places = R.mark(code, () => ++id, bad);
    if (!places || !places.length) return { ok: false, code: places ? "no-code" : "no-parser", work };
    Object.assign(s, { places, unread: bad, code: code.length });
    s.record = null;
    save();
  }
  const places = new Map(s.places.map((p) => [p.id, p]));
  const kept = keeper(dir, s.copy.files, at("spare"));
  if (!s.record) {
    say({ code: "marked", files: s.code - s.unread.length, places: places.size, unread: s.unread });
    const was = new Map(real), r = await run("record", { probed: true });
    const log = path.join(r.out, "log-0.txt");
    if (!r.res.size) return { ok: false, code: R.old && R.old(fs.readFileSync(log, "utf8")) ? "old-rust" : "marks-broke-it", log, work };
    if (R.rename) clean = R.rename(clean, r.res, was);
    const index = new Map([...r.res.keys()].map((t, i) => [t, i])), named = new Map([...r.res.keys()].map((t) => [splitKey(t)[1], t]));
    const covers = [], ways = [], fenced = [], setup = {}, looks = [], shut = new Map(); // shut: a file → what was refused between its tests
    const keyOf = (k) => { const [f, n] = splitKey(k); return f === "?" && n ? named.get(n) || k : k; }; // PHPUnit's probe knows the name alone
    readHits(r.out, {
      place(k, p) {
        const i = index.get(keyOf(k));
        if (i !== undefined) return (covers[i] = covers[i] || []).push(p);
        const [f, n] = splitKey(k);
        if (!n && places.get(p) && places.get(p).kind !== "file") { const its = f === "?" ? f : plain(f); (setup[its] = setup[its] || new Set()).add(p); } // a setup, a module's own first lines
      },
      way(k, c) { const i = index.get(keyOf(k)); if (i !== undefined) (ways[i] = ways[i] || []).push(c); },
      fence(k, what) { const i = index.get(keyOf(k)); if (i === undefined) shut.set(splitKey(k)[0], what); else if (what === LOOKED) looks.push(i); else fenced[i] = fenced[i] || what; }, // (a thread with a name of its own is no test either)
    });
    if (shut.size) [...r.res.keys()].forEach((t, i) => { const what = shut.get(splitKey(t)[0]); if (what && !fenced[i]) fenced[i] = what; });
    const red = [...r.res].filter(([t, v]) => v !== "passed" && clean.get(t) === "passed").map(([t]) => t);
    let again = new Map();
    if (red.length) again = (await run("again", { probed: true, files: [...new Set(red.map((t) => splitKey(t)[0]))] })).res; // red twice, or by chance
    s.record = { tests: [...r.res.keys()], results: [...r.res.values()], covers, ways, fenced, looks, setup: Object.fromEntries(Object.entries(setup).map(([f, ids]) => [f, [...ids]])), again: red.map((t) => [t, again.get(t) || "none"]), seconds: r.seconds };
    s.clean = [...clean];
    s.tried = [];
    save();
  }
  const rec = s.record, status = new Map(rec.tests.map((t, i) => [t, rec.results[i]])), fenced = new Map(), covers = new Map(), ways = new Map();
  rec.tests.forEach((t, i) => { ways.set(t, new Set(rec.ways[i] || [])); if (rec.fenced[i]) fenced.set(t, rec.fenced[i]); covers.set(t, new Set(rec.covers[i] || [])); });
  const green = passed(clean), judged = green.filter((t) => status.get(t) === "passed" && !fenced.has(t));
  const reached = judged.filter((t) => [...covers.get(t)].some((id) => places.get(id).kind !== "file")).length;
  const common = leaveOutCommon(judged, covers, rec.setup), setup = new Set(Object.keys(rec.setup).filter((f) => rec.setup[f].some((id) => !common.setup.has(id))));
  if (judged.length && !Object.keys(rec.setup).length && reached < judged.length * REACHED_MIN) return { ok: false, code: "not-reached", tests: judged.length, reached, work };

  // 3. the rounds
  const review = new Review(judged, covers, places, { want, ways });
  for (const [t, id, red] of s.tried) if (review.red.has(t)) review.answer(t, id, red === 1);
  say({ code: "recorded", judged: judged.length, reached, seconds: Math.round(rec.seconds) });
  // The tests of a run that the fence stopped: green or not, what they would have done is not known. PHP's folder limit is met by code that
  // only asks whether a file is there: it counts where the test did not meet it with nothing broken.
  const named = new Map(rec.tests.map((t) => [splitKey(t)[1], t])), looked = new Set((rec.looks || []).map((i) => rec.tests[i]));
  const stoppedIn = (out, plan) => {
    const them = new Set(), files = new Set();
    readHits(out, { place() {}, way() {}, fence(k, what) { const [f, n] = splitKey(k), t = f === "?" ? named.get(n) : k; if (!t || !status.has(t)) files.add(f); else if (what !== LOOKED || !looked.has(t)) them.add(t); } });
    return new Set([...plan.keys()].filter((t) => them.has(t) || files.has(splitKey(t)[0])));
  };
  const limitS = Math.max(ROUND_MIN_S, rec.seconds * 3), all = new Set(judged.map((t) => splitKey(t)[0])).size;
  const t0 = Date.now(), minutes = () => (Date.now() - t0) / 60000;
  let rounds = 0, last = 0, done = false;
  while (minutes() + last < limit) {
    const plans = [], taken = new Map();
    for (let k = 0, lanes = 1; k < lanes; k++) {
      const p = review.next(k ? taken : null);
      if (!p.size) break;
      if (!k) lanes = R.lanes(new Set([...p.keys()].map((t) => splitKey(t)[0])).size); // the files this round is about
      for (const [t, id] of p) { if (!taken.has(t)) taken.set(t, new Set()); taken.get(t).add(id); }
      plans.push(p);
    }
    if (!plans.length) { done = true; break; }
    const began = minutes();
    let asked = 0, noticed = 0;
    await Promise.all(plans.map(async (plan, k) => {
      const some = [...new Set([...plan.keys()].map((t) => splitKey(t)[0]))];
      const { res, out } = await run("round-" + k, { probed: true, plan, limitS, until: t0 + limit * 60000, files: some.length > all / 2 ? only : some, known: rec.tests });
      const stopped = stoppedIn(out, plan), got = new Map([...plan.keys()].filter((t) => res.has(t) && !stopped.has(t)).map((t) => [t, res.get(t) !== "passed"]));
      review.record(plan, got, stopped);
      for (const [t, red] of got) { asked++; if (red) noticed++; s.tried.push([t, plan.get(t), red ? 1 : 0]); }
    }));
    rounds += plans.length;
    last = minutes() - began;
    const changed = kept.restore();
    if (changed.length) say({ code: "restored", count: changed.length });
    say({ code: "round", n: rounds, asked, noticed, seconds: Math.round(last * 60) });
    save();
  }

  // 4. the lists
  const tests = { all: clean.size, green: green.length, judged: judged.length, red: clean.size - green.length };
  const under = suite.folder === "." ? "" : suite.folder + "/", inPackage = s.copy.files.filter((f) => f.startsWith(under)).map((f) => f.slice(under.length));
  const facts = { src, folder: suite.folder, status, fenced, covers, places, unread: s.unread, setup, common: common.tests, again: new Map(rec.again), review, green,
    fileOf: R.fileOf ? memo((t) => R.fileOf(t, inPackage)) : (t) => real.get(splitKey(t)[0]) || splitKey(t)[0] };
  return { ok: true, suite, work, tests, places: places.size, files: s.code, unread: s.unread, rounds, done, probes: s.tried.length, seconds: Math.round((Date.now() - t0) / 1000), ...listsOf(facts) };
}

// The copy goes when the review is done; one that ran out of time keeps it, and the same command goes on.
function dropWork(work) {
  removeTree(work);
  for (let d = path.dirname(work); path.basename(d) !== path.basename(os.tmpdir()); d = path.dirname(d)) { try { fs.rmdirSync(d); } catch { return; } } // empty ones only
}
function clearCopies(src) {
  const root = workRoot(src), removed = [];
  for (const e of fs.existsSync(root) ? fs.readdirSync(root) : []) {
    if (!holdWork(path.join(root, e))) continue; // one that is running
    dropWork(path.join(root, e));
    removed.push(e);
  }
  return removed;
}

module.exports = { findSuites, reviewTests, reportFile, dropWork, clearCopies, stopAll, MINUTES, withFiles, leaveOutCommon };
