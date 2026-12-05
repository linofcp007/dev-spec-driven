"use strict";
// The test runner both suites share (scripts/test-runner.js), on a small fake suite: late assertions, --only's usage error, the times file, stderr after the total.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = ({ ok, skip, all, fsCalls, tmp, __dirname }) => {
  const js = JSON.stringify;
  // A path by its REAL spelling — the runner's samePath norm (realpath, lower-cased on win32) — and a folder gone (a chain's, removed
  // when it exits) by its nearest existing parent's: on POSIX a chain's process.cwd() is the PHYSICAL folder while a path built from
  // os.tmpdir() may be an alias of it (test-docker's --alias-tmp); on win32 an 8.3 spelling is expanded on both sides alike, so a
  // startsWith negative stays a real check (a plain fallback left a gone folder 8.3 against its expanded parent). 1.42 review 1, R10 Step 0
  const realFold = (p) => {
    const r = path.resolve(String(p));
    let x;
    try { x = fs.realpathSync.native(r); } catch { const d = path.dirname(r); x = d === r ? r : path.join(realFold(d), path.basename(r)); }
    return process.platform === "win32" ? x.toLowerCase() : x;
  };
  const RUNNER = path.join(__dirname, "..", "scripts", "test-runner.js");
  // A fake suite built under tmp: its entry, a harness shaped like the real ones (ok, counts, fail, end → the total line and
  // an exit once stdout has flushed) and its files. Its own temp dir (TMPDIR / TEMP / TMP) holds the times file and nothing else.
  const root = path.join(tmp, "runner-fake");
  const own = path.join(tmp, "runner-fake-tmpdir"); // beside the suite, never in it: the hermetic block gives the suite a decoy .specs/ (1.30: a temp base in a project is moved)
  const w = (rel, text) => { const p = path.join(root, ...rel.split("/")); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
  fs.mkdirSync(own, { recursive: true });
  w("suite.js", `"use strict";
const path = require("path");
require(${js(RUNNER)}).main({ suite: "fake", key: "fake", root: __dirname, dir: path.join(__dirname, "tests"), entry: __filename,
  tmpPrefix: "fake-runner-", setup: () => require("./harness.js").setup() });
`);
  w("harness.js", `"use strict";
const { exitFlushed, isolate } = require(${js(RUNNER)});
isolate("fake-runner-"); // as the real harnesses do, first thing
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ok   - " + m); } else { fail++; console.log("  FAIL - " + m); } };
const end = () => { console.log("\\n" + pass + " passed, " + fail + " failed"); exitFlushed(fail ? 1 : 0); };
exports.setup = () => ({ ctx: { ok }, counts: () => ({ pass, fail }), fail: (label) => ok(false, label), end });
`);
  w("tests/01-clean.js", `// clean
exports.run = async ({ ok }) => { ok(typeof exports === "object", "clean one"); };
`);
  // A forgotten await in the LAST file of its chain: its assertion fires 50 ms after run() resolved (the CLI harness exited first).
  w("tests/02-late.js", `// a late assertion that ends its chain
exports.run = async ({ ok }) => { ok(typeof exports === "object", "on time"); setTimeout(() => ok(typeof exports === "object", "fired by a timer after run() resolved"), 50); };
`);
  // …and one that fires while the NEXT file of its chain runs (it counted as that file's pass).
  w("tests/03-pair-a.js", `// a late assertion that fires during the next file
exports.run = async ({ ok }) => { ok(typeof exports === "object", "a on time"); setTimeout(() => ok(typeof exports === "object", "a's late one"), 30); };
`);
  w("tests/04-pair-b.js", `// needs 03-pair-a
exports.deps = ["03-pair-a"];
exports.run = async ({ ok }) => { await new Promise((r) => setTimeout(r, 400)); ok(typeof exports === "object", "b on time"); };
`);
  // A Node warning, and a line written to stderr at exit — after the total line.
  w("tests/05-stderr.js", `// stderr after the total
exports.run = async ({ ok }) => { ok(typeof exports === "object", "w on time"); process.emitWarning("a warning"); process.on("exit", () => process.stderr.write("STDERR-AFTER-TOTAL\\n")); };
`);
  const env = { ...process.env, TMPDIR: own, TEMP: own, TMP: own };
  delete env.DEV_SPEC_TEST_CHAIN; // this process is itself a chain of the CLI suite: the fake one starts as a parent
  delete env.DEV_SPEC_TEST_CWD; // …in a working folder of its own
  const fake = (...args) => { const r = spawnSync(process.execPath, [path.join(root, "suite.js"), ...args], { encoding: "utf8", env, timeout: 60000 }); return { out: (r.stdout || "") + (r.stderr || ""), stdout: r.stdout || "", code: r.status }; };
  const lastLine = (s) => s.trimEnd().split(/\r?\n/).pop();

  const whole = fake();
  ok(whole.code === 1 && lastLine(whole.stdout) === "5 passed, 2 failed" &&
    /FAIL - late assertion from 02-late — it ran after the file's run\(\) had resolved \(a missing await\?\): fired by a timer after run\(\) resolved/.test(whole.out) &&
    /FAIL - late assertion from 03-pair-a — [^\n]*: a's late one/.test(whole.out) && !/ok {3}- (?:fired by a timer|a's late one)/.test(whole.out) &&
    !/without a clean total/.test(whole.out) && /STDERR-AFTER-TOTAL/.test(whole.out),
    "1.20 review: the runner fails a late assertion — an ok() a file makes after its run() resolved (a forgotten await), whether it fires during the next file of its chain or after the last one — labelled with its file, counted before the total; stderr written after a chain's total line (a Node warning, an exit handler) is shown and never voids its count (got " +
    js([whole.code, lastLine(whole.stdout), whole.out.split(/\r?\n/).filter((l) => /FAIL|clean total/.test(l))]) + ")");
  const st = fake("--only", "05");
  ok(st.code === 0 && lastLine(st.stdout) === "1 passed, 0 failed" && /STDERR-AFTER-TOTAL/.test(st.out) && /a warning/.test(st.out),
    "1.20 review: a chain whose stderr carries a Node warning and a line written after its total line still counts (got " + js([st.code, lastLine(st.stdout)]) + ")");

  // --only with no token (`--only ,`, `--only=,`) is a usage error — it ran the whole suite.
  const only = [fake("--only", ","), fake("--only=, ,")];
  ok(only.every((r) => r.code === 2 && /--only needs a file, an area or NN/.test(r.out) && !/passed, \d+ failed/.test(r.out)),
    "1.20 review: --only with an empty token list is a usage error (exit 2), never the whole suite (got " + js(only.map((r) => [r.code, r.out.split(/\r?\n/)[0]])) + ")");

  // The times file can't be replaced (a folder of that name — as a held file refuses a rename on Windows): no .tmp is left.
  const R = require(RUNNER);
  const timesName = (suiteRoot) => path.basename(R.timesFile("fake", suiteRoot)); // <tmp>/dev-spec-test-times-fake-<the checkout's id>.json
  fs.rmSync(own, { recursive: true, force: true });
  fs.mkdirSync(path.join(own, timesName(root)), { recursive: true });
  const held = fake("--only", "01");
  const left = fs.readdirSync(own).filter((f) => /\.tmp$/.test(f));
  ok(held.code === 0 && lastLine(held.stdout) === "1 passed, 0 failed" && left.length === 0,
    "1.20 review: a times file the runner can't replace leaves no dev-spec-test-times-<key>-<checkout>.json.<pid>.tmp behind (got " + js([held.code, left]) + ")");

  // 1.30 review 8 (ds-maint 14): the times file is the CHECKOUT's — keyed by its root (two worktrees never share one; it was
  // <tmp>/dev-spec-test-times-<key>.json, which every worktree merged into) — and each write keeps only the suite's current files:
  // an entry of a renamed or deleted file goes with the next run, --only's too (it kept 29 entries of files renamed in 1.27).
  {
    fs.rmSync(own, { recursive: true, force: true });
    fs.mkdirSync(own, { recursive: true });
    const twin = path.join(tmp, "runner-fake-twin"); // the same suite in another checkout
    fs.mkdirSync(path.join(twin, "tests"), { recursive: true });
    for (const f of ["suite.js", "harness.js", "tests/01-clean.js"]) fs.copyFileSync(path.join(root, ...f.split("/")), path.join(twin, ...f.split("/")));
    const mine = path.join(own, timesName(root)), theirs = path.join(own, timesName(twin));
    fs.writeFileSync(mine, js({ "01-clean": 987654321, "99-gone": 7, "05-stderr": 9 }));
    const a = fake("--only", "01");
    const b = spawnSync(process.execPath, [path.join(twin, "suite.js"), "--only", "01"], { encoding: "utf8", env, timeout: 60000 });
    const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
    const t1 = read(mine), t2 = read(theirs);
    all("1.30 review 8 (ds-maint 14): each checkout has its own times file (keyed by its root), and a run drops the entries of files the suite no longer has — --only keeps the others' (got " +
      js([a.code, b.status, timesName(root), timesName(twin), t1, t2]) + ")", {
      bothRan: () => a.code === 0 && b.status === 0,
      perCheckout: () => mine !== theirs && /^dev-spec-test-times-fake-[0-9a-f]{10}\.json$/.test(timesName(root)),
      noShared: () => !fs.existsSync(path.join(own, "dev-spec-test-times-fake.json")),
      pruned: () => !!t1 && !("99-gone" in t1) && typeof t1["01-clean"] === "number" && t1["01-clean"] !== 987654321 && t1["05-stderr"] === 9,
      twinsOwn: () => !!t2 && js(Object.keys(t2)) === js(["01-clean"]),
    });
  }

  // 1.42 (perf-4): DEV_SPEC_TEST_TIMES_ROOT — the parent's own knob — keys the times file in place of the checkout's root: the local
  // pre-push hook sets it to the pushing checkout, so its fresh temp worktree orders its run by that checkout's times. Two checkouts
  // run with it write ONE file (the named folder's) and none of their own; a blank value is no value; no chain sees it, in any case
  // spelling — started by the runner or by hand (a fake suite run from a chain, as this file's, keeps its per-checkout rows).
  {
    fs.rmSync(own, { recursive: true, force: true });
    fs.mkdirSync(own, { recursive: true });
    const twin = path.join(tmp, "runner-fake-twin"); // (the 1.30 block's copy of the suite)
    const third = path.join(tmp, "runner-fake-third");
    fs.mkdirSync(third, { recursive: true });
    w("tests/17-times-env.js", `// what a chain sees of the parent's times knob (any spelling)
exports.run = async ({ ok }) => {
  console.log("TIMESENV " + JSON.stringify(Object.keys(process.env).filter((k) => /^dev_spec_test_times_root$/i.test(k))));
  ok(typeof exports === "object", "times env seen");
};
`);
    fs.copyFileSync(path.join(root, "tests", "17-times-env.js"), path.join(twin, "tests", "17-times-env.js"));
    const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
    const suite = (at, extra, args) => spawnSync(process.execPath, [path.join(at, "suite.js"), ...(args || ["--only", "01,17"])], { encoding: "utf8", env: { ...env, ...extra }, timeout: 60000 });
    const seenBy = (r) => { const l = String(r.stdout || "").split(/\r?\n/).find((x) => x.startsWith("TIMESENV ")); try { return JSON.parse(l.slice(9)); } catch { return null; } };
    const KNOB = "DEV_SPEC_TEST_TIMES_ROOT"; // (the name itself is the contract: the hook exports it)
    const shared = { [KNOB]: third };
    const a = suite(root, shared), b = suite(twin, shared);
    const named = read(path.join(own, timesName(third))), ownFiles = [timesName(root), timesName(twin)].filter((n) => fs.existsSync(path.join(own, n)));
    fs.rmSync(own, { recursive: true, force: true });
    fs.mkdirSync(own, { recursive: true });
    const blank = suite(root, { [KNOB]: "  " });
    const blankOwn = read(path.join(own, timesName(root)));
    const lower = suite(root, { [KNOB.toLowerCase()]: third });
    const byHand = suite(root, { ...shared, DEV_SPEC_TEST_CHAIN: "17-times-env" }, []);
    all("1.42 (perf-4): DEV_SPEC_TEST_TIMES_ROOT keys the times file in place of the checkout's root — two checkouts run with it write the named folder's one file and none of their own; a blank value is none; no chain sees it in any spelling, by hand neither (got " +
      js({ codes: [a.status, b.status, blank.status, lower.status, byHand.status], named, ownFiles, blankOwn, seen: [a, b, lower, byHand].map(seenBy) }) + ")", {
      ran: () => [a, b, blank, lower].every((r) => r.status === 0 && lastLine(r.stdout || "") === "2 passed, 0 failed") && byHand.status === 0,
      oneFile: () => !!named && js(Object.keys(named).sort()) === js(["01-clean", "17-times-env"]) && timesName(third) !== timesName(root),
      noneOwn: () => ownFiles.length === 0,
      blankIgnored: () => !!blankOwn && "01-clean" in blankOwn,
      chainsBlind: () => [a, b, lower, byHand].every((r) => js(seenBy(r)) === "[]"),
      knob: () => R.TIMES_ROOT_ENV === KNOB && !R.RE_HOST_ENV.test(KNOB),
      // (the chain's env drops it too — the first of two drops, as for every host variable: the child's isolate() is the second)
      chainEnv: () => js(R.hermeticEnv({ [KNOB]: "x", [KNOB.toLowerCase()]: "y", FAKE_KEEP: "z" })) === js({ FAKE_KEEP: "z" }),
    });
  }

  // 1.26 — the assertion helpers every file receives beside ok: all(label, conds) and eq(actual, expected, label), one assertion
  // each (the totals stay comparable), built on the file's own ok (a late one is a late assertion). A FAIL says WHAT failed: the
  // names of the false conditions (an object's keys, a thunk's source; a throw or a promise is false, with why) — every condition
  // evaluated, no short circuit — and eq's first difference (its path, what was found, what was expected).
  {
    w("tests/08-helpers.js", `// all() and eq(): one assertion each, a FAIL that says what failed
exports.run = async ({ all, eq }) => {
  const r = { ok: true, items: [1, 2, 3] }, none = undefined;
  all("all passes", [() => r.ok, () => r.items.length === 3]);
  all("all fails", { "r is ok": r.ok, "three items": r.items.length === 4, "none has a name": () => none.name === "x", "a promise": () => Promise.resolve(true) });
  all("thunks fail", [() => r.items.includes(9), () => true, () => r.items.length > 5]);
  eq({ a: [1, { b: "x" }] }, { a: [1, { b: "x" }] }, "eq passes");
  eq({ a: [1, { b: "xyz" }] }, { a: [1, { b: "xYz" }] }, "eq string");
  eq([1, 2], [1, 2, 3], "eq length");
  eq({ a: 1, b: 2 }, { b: 2, a: 1 }, "eq order");
  setTimeout(() => all("late all", [() => true]), 30);
};
`);
    const h = fake("--only", "08");
    const block = (label) => { const at = h.out.indexOf("  FAIL - " + label + "\n"); return at < 0 ? null : h.out.slice(at).split(/\r?\n/).slice(1).filter((l, i, xs) => xs.slice(0, i + 1).every((x) => /^ {6}\S/.test(x))); };
    const want = {
      allPasses: /\n {2}ok {3}- all passes\r?\n/.test(h.out) && /\n {2}ok {3}- eq passes\r?\n/.test(h.out),
      allFails: ((b) => !!b && b.length === 3 && b[0] === "      false: three items" && /^ {6}false: none has a name \(threw: .+\)$/.test(b[1]) &&
        b[2] === "      false: a promise (a promise — await it first)")(block("all fails")),
      thunks: js(block("thunks fail")) === js(["      false: r.items.includes(9)", "      false: r.items.length > 5"]),
      eqString: js(block("eq string")) === js(["      at $.a[1].b (character 1): got \"xyz\" — expected \"xYz\""]),
      eqLength: js(block("eq length")) === js(["      at $[2]: missing (got 2 item(s), expected 3) — expected 3"]),
      eqOrder: js(block("eq order")) === js(["      at $: the same keys in another order — got [\"a\",\"b\"], expected [\"b\",\"a\"]"]),
      late: /FAIL - late assertion from 08-helpers — [^\n]*: late all/.test(h.out),
      total: h.code === 1 && lastLine(h.stdout) === "2 passed, 6 failed",
    };
    ok(Object.values(want).every(Boolean),
      "1.26: all() and eq() are one assertion each, on the file's own ok (a late one is a late assertion) — a FAIL lists every false condition by name (an object's key, a thunk's source; a throw or a promise counts as false, saying so) and eq's first difference with its path (got " +
      js({ want, out: h.out.split(/\r?\n/).filter((l) => /FAIL|^ {6}|passed/.test(l)) }) + ")");
  }

  // 1.26 — a loaded machine: remeasure() (a timing-bound check's sample, measured once more on a miss — no assertion of its own)
  // returns a passing retry or the last miss, with how many samples it took; a chain still running after the chain timeout
  // (DEV_SPEC_TEST_CHAIN_TIMEOUT_S; 30 min by default) is killed and fails the suite — it never hangs it.
  {
    w("tests/09-remeasure.js", `// remeasure(): once more on a miss
exports.run = async ({ ok, remeasure }) => {
  let n = 0, m = 0, k = 0;
  const pass2 = remeasure(() => ({ v: ++n }), (s) => s.v >= 2);
  const never = remeasure(() => ({ v: ++m }), () => false);
  const first = remeasure(() => ({ v: ++k }), () => true);
  console.log("REMEASURE " + JSON.stringify([pass2.v, pass2.tries, n, never.v, never.tries, m, first.v, first.tries, k, Object.keys(pass2)]));
  ok(typeof exports === "object", "remeasured");
};
`);
    w("tests/10-hang.js", `// a chain that never finishes
exports.run = () => new Promise(() => { setInterval(() => {}, 1000); });
`);
    const rm = fake("--only", "09");
    const line = (rm.stdout.split(/\r?\n/).find((l) => l.startsWith("REMEASURE ")) || "").slice(10);
    const hang = (() => { const r = spawnSync(process.execPath, [path.join(root, "suite.js"), "--only", "10"], { encoding: "utf8", env: { ...env, DEV_SPEC_TEST_CHAIN_TIMEOUT_S: "3" }, timeout: 60000 });
      return { code: r.status, stdout: r.stdout || "", out: (r.stdout || "") + (r.stderr || "") }; })();
    ok(rm.code === 0 && line === js([2, 2, 2, 2, 2, 2, 1, 1, 1, ["v"]]) &&
      hang.code === 1 && lastLine(hang.stdout) === "0 passed, 1 failed" && /# 10-hang: still running after 3\.0 s — killed with its child processes/.test(hang.out) &&
      /FAIL - 10-hang exited with code \S+ without a clean total/.test(hang.out),
      "1.26: remeasure() measures once more on a miss (a passing retry, or the last miss; .tries says how many — non-enumerable), never on a pass; a chain still running after DEV_SPEC_TEST_CHAIN_TIMEOUT_S is killed and fails the suite (got " +
      js([rm.code, line, hang.code, lastLine(hang.stdout), hang.out.split(/\r?\n/).filter((l) => /still running|FAIL/.test(l))]) + ")");
  }

  // 1.26 — hermetic chains: a suite started from a folder holding a .specs/ (the maintainer's dogfood one at the repo root: lang
  // pt) with SPEC_PROJECT_DIR, CLAUDE_PROJECT_DIR, DEV_SPEC_DEFAULT_LANG… exported runs every chain in a fresh, empty temp folder
  // of its own (removed afterwards) with none of those variables — the suites' own DEV_SPEC_TEST_* and any other variable kept.
  // The same when a chain is started by hand (DEV_SPEC_TEST_CHAIN set, no parent): the child isolates itself.
  {
    fs.rmSync(own, { recursive: true, force: true });
    fs.mkdirSync(own, { recursive: true });
    const KEYS = ["SPEC_PROJECT_DIR", "CLAUDE_PROJECT_DIR", "CLAUDE_PLUGIN_ROOT", "DEV_SPEC_DEFAULT_LANG", "DEV_SPEC_BUNDLE", "SPEC_MCP_PROMPTS", "COLUMNS",
      "DEV_GUARDIAN_CLI", "DEV_SPEC_TEST_BASH", "FAKE_KEEP", "CLAUDE_CONFIG_DIR"];
    const envFile = `// what a chain sees: its working folder, what it holds, the host's variables
exports.run = async ({ ok }) => {
  const fs = require("fs");
  const env = Object.fromEntries(${js(KEYS)}.map((k) => [k, process.env[k] === undefined ? null : process.env[k]]));
  console.log("ENV " + JSON.stringify({ cwd: process.cwd(), files: fs.readdirSync(process.cwd()), env }));
  ok(typeof exports === "object", "env seen");
};
`;
    w("tests/06-env.js", envFile);
    w("tests/07-env.js", envFile);
    w(".specs/roadmap.json", js({ features: {}, meta: { lang: "pt" } }));
    w(".specs/decoy/requirements.md", "# Requisitos\n");
    const host = { ...env, SPEC_PROJECT_DIR: root, CLAUDE_PROJECT_DIR: root, CLAUDE_PLUGIN_ROOT: root, DEV_SPEC_DEFAULT_LANG: "es", DEV_SPEC_BUNDLE: "1",
      SPEC_MCP_PROMPTS: "off", COLUMNS: "20", DEV_SPEC_TEST_BASH: "keep-me", FAKE_KEEP: "kept", DEV_GUARDIAN_CLI: root, CLAUDE_CONFIG_DIR: root };
    const seen = (out) => out.split(/\r?\n/).filter((l) => l.startsWith("ENV ")).map((l) => { try { return JSON.parse(l.slice(4)); } catch { return null; } });
    const fold = realFold; // (a chain's cwd is the physical folder, own and its CLAUDE_CONFIG_DIR by hand the spelling given — realFold)
    const shape = (s) => !!s && /^fake-runner-[A-Za-z0-9]{6}$/.test(path.basename(s.cwd)) && fold(path.dirname(s.cwd)) === fold(own) &&
      s.files.length === 0 && !fs.existsSync(s.cwd);
    // 1.29: no DEV_GUARDIAN_CLI, and Claude Code's config folder an absent one in the chain's own folder (no installed plugin is seen)
    const clean = (s) => !!s && KEYS.slice(0, 8).every((k) => s.env[k] === null) && s.env.DEV_SPEC_TEST_BASH === "keep-me" && s.env.FAKE_KEEP === "kept" &&
      typeof s.env.CLAUDE_CONFIG_DIR === "string" && fold(path.dirname(s.env.CLAUDE_CONFIG_DIR)) === fold(s.cwd);
    const r = spawnSync(process.execPath, [path.join(root, "suite.js"), "--only", "06,07"], { cwd: root, encoding: "utf8", env: host, timeout: 60000 });
    const two = seen(r.stdout || "");
    ok(r.status === 0 && lastLine(r.stdout || "") === "2 passed, 0 failed" && two.length === 2 && two.every(shape) && two.every(clean) && two[0].cwd !== two[1].cwd,
      "1.26: every chain runs hermetic — a fresh, empty temp folder of its own as its working folder (never the folder the suite was started from, with its .specs/; removed afterwards) and none of SPEC_PROJECT_DIR, CLAUDE_PROJECT_DIR, CLAUDE_PLUGIN_*, SPEC_MCP_*, DEV_SPEC_* (but DEV_SPEC_TEST_*), COLUMNS, DEV_GUARDIAN_CLI — CLAUDE_CONFIG_DIR an absent folder of its own (1.29) (got " +
      js([r.status, lastLine(r.stdout || ""), two]) + ")");
    const byHand = spawnSync(process.execPath, [path.join(root, "suite.js")], { cwd: root, encoding: "utf8", env: { ...host, DEV_SPEC_TEST_CHAIN: "06-env" }, timeout: 60000 });
    const one = seen(byHand.stdout || "");
    const harnesses = ["mcp", "cli"].map((s) => fs.readFileSync(path.join(__dirname, "..", s, "tests", "harness.js"), "utf8"));
    const first = (src, call) => { const at = src.indexOf(call); return at > 0 && [/\nconst S = require\(/, /\nconst tmp = /].every((re) => { const m = src.match(re); return !m || at < m.index; }); };
    ok(byHand.status === 0 && lastLine(byHand.stdout || "") === "1 passed, 0 failed" && one.length === 1 && shape(one[0]) && clean(one[0]) &&
      first(harnesses[0], "isolate(\"spec-test-\")") && first(harnesses[1], "isolate(\"cli-test-\")"),
      "1.26: a chain started by hand (DEV_SPEC_TEST_CHAIN set, no runner parent) isolates itself the same way; mcp/tests/harness.js and cli/tests/harness.js call isolate() before the engine loads and their temp dir is made (got " +
      js([byHand.status, lastLine(byHand.stdout || ""), one]) + ")");
  }

  // 1.30 review 8 (ds-maint 6): nor Node's own steering variables — a NODE_OPTIONS=--require <file> exported in the shell (a VS Code
  // JavaScript Debug Terminal's bootloader is one) reached every chain, server, hook and CLI process; NODE_COMPILE_CACHE /
  // NODE_DISABLE_COMPILE_CACHE moved or turned off the facade's compile cache. The runner's parent still runs with them (the shell's
  // own process); its chains, and what a chain starts, never see them — a chain started by hand drops them for what it starts.
  // DEV_SPEC_TEST_KEEP_NODE_ENV=1 keeps them (a coverage run's NODE_V8_COVERAGE).
  {
    const NODE_KEYS = ["NODE_OPTIONS", "NODE_COMPILE_CACHE", "NODE_DISABLE_COMPILE_CACHE", "NODE_DEBUG", "NODE_V8_COVERAGE", "NODE_PATH"];
    const pre = path.join(root, "host preload.js"); // a space in its path: NODE_OPTIONS quotes it
    fs.writeFileSync(pre, "globalThis.__hostPreload = true; process.stderr.write('HOST-PRELOAD' + String.fromCharCode(10));\n");
    w("tests/11-node-env.js", `// what a chain sees of Node's own variables, and whether the host's preload reached it or what it starts
exports.run = async ({ ok }) => {
  const env = Object.fromEntries(${js(NODE_KEYS)}.map((k) => [k, process.env[k] === undefined ? null : process.env[k]]));
  const kid = require("child_process").spawnSync(process.execPath, ["-e", "process.stdout.write(String(!!globalThis.__hostPreload))"], { encoding: "utf8" }).stdout;
  console.log("NODEENV " + JSON.stringify({ preloaded: !!globalThis.__hostPreload, kid, env }));
  ok(typeof exports === "object", "node env seen");
};
`);
    const host = { ...env, NODE_OPTIONS: "--require " + js(pre), NODE_COMPILE_CACHE: path.join(own, "cc"), NODE_DISABLE_COMPILE_CACHE: "1",
      NODE_DEBUG: "dev-spec-none", NODE_V8_COVERAGE: path.join(own, "cov"), NODE_PATH: own };
    const view = (r) => { const l = String(r.stdout || "").split(/\r?\n/).find((x) => x.startsWith("NODEENV ")); try { return JSON.parse(l.slice(8)); } catch { return null; } };
    const none = (v) => !!v && NODE_KEYS.every((k) => v.env[k] === null);
    const viaRunner = spawnSync(process.execPath, [path.join(root, "suite.js"), "--only", "11"], { encoding: "utf8", env: host, timeout: 60000 });
    const byHand = spawnSync(process.execPath, [path.join(root, "suite.js")], { encoding: "utf8", env: { ...host, DEV_SPEC_TEST_CHAIN: "11-node-env" }, timeout: 60000 });
    const kept = spawnSync(process.execPath, [path.join(root, "suite.js"), "--only", "11"], { encoding: "utf8", env: { ...host, DEV_SPEC_TEST_KEEP_NODE_ENV: "1" }, timeout: 60000 });
    const [a, b, c] = [viaRunner, byHand, kept].map(view);
    all("1.30 review 8 (ds-maint 6): a NODE_OPTIONS preload, NODE_COMPILE_CACHE / NODE_DISABLE_COMPILE_CACHE and Node's other steering variables exported in the shell reach no chain nor what a chain starts (a chain started by hand drops them for its children); DEV_SPEC_TEST_KEEP_NODE_ENV=1 keeps them (got " +
      js([[viaRunner.status, lastLine(viaRunner.stdout || ""), a], [byHand.status, b], [kept.status, c]]) + ")", {
      parentPreloaded: () => /HOST-PRELOAD/.test(viaRunner.stderr) && viaRunner.status === 0 && lastLine(viaRunner.stdout) === "1 passed, 0 failed",
      chainClean: () => none(a) && a.preloaded === false && a.kid === "false" && !/HOST-PRELOAD/.test(viaRunner.stdout),
      byHandChildrenClean: () => none(b) && b.preloaded === true && b.kid === "false",
      optIn: () => !!c && c.preloaded === true && c.kid === "true" && c.env.NODE_OPTIONS === host.NODE_OPTIONS && c.env.NODE_V8_COVERAGE === host.NODE_V8_COVERAGE,
      regex: () => NODE_KEYS.every((k) => R.RE_NODE_ENV.test(k)) && !R.RE_NODE_ENV.test("NODE_ENV") && !R.RE_NODE_ENV.test("NODE_EXTRA_CA_CERTS"),
    });
  }

  // 1.30 (review 9): no test depends on WHERE the temp folder is. A shell TMP whose path says "dev-spec" made the approval hook's
  // partial-payload test "name dev-spec"; a 160-character one (Windows) left git unable to reach a test repository's files (the
  // pre-commit, worktree and eval-fixture tests). The runner gives every chain a neutral temp base — the shell's, else the user's
  // default one — as its folder's parent AND its TMP / TEMP / TMPDIR, and says so; a chain started by hand does the same.
  {
    w("tests/12-tmp.js", `// where a chain's temp folder is
exports.run = async ({ ok }) => {
  console.log("TMPSEEN " + JSON.stringify({ cwd: process.cwd(), tmpdir: require("os").tmpdir(), TMP: process.env.TMP || null, TEMP: process.env.TEMP || null, TMPDIR: process.env.TMPDIR || null }));
  ok(typeof exports === "object", "tmp seen");
};
`);
    const named = path.join(own, "dev-spec-tmp"), long = path.join(own, "l".repeat(Math.max(1, 110 - own.length)), "tmp");
    for (const d of [named, long]) fs.mkdirSync(d, { recursive: true });
    const viaTmp = (dir, extra) => spawnSync(process.execPath, [path.join(root, "suite.js"), ...(extra || ["--only", "12"])], { encoding: "utf8", timeout: 60000,
      env: { ...env, TMP: dir, TEMP: dir, TMPDIR: dir, ...(extra ? { DEV_SPEC_TEST_CHAIN: "12-tmp" } : {}) } });
    const view = (r) => { const l = String(r.stdout || "").split(/\r?\n/).find((x) => x.startsWith("TMPSEEN ")); try { return JSON.parse(l.slice(8)); } catch { return null; } };
    const fold = realFold; // (its equalities AND its startsWith negatives: both sides real, a gone chain folder by its parent — realFold)
    const plainR = viaTmp(own), namedR = viaTmp(named), handR = viaTmp(named, []), longR = viaTmp(long);
    const [pl, nm, hd, lg] = [plainR, namedR, handR, longR].map(view);
    const neutral = (v) => !!v && !/dev-?spec/i.test(v.cwd) && fold(v.tmpdir) === fold(path.dirname(v.cwd)) && [v.TMP, v.TEMP, v.TMPDIR].every((x) => fold(x) === fold(v.tmpdir));
    all("1.30 (review 9): every chain's temp folder lies on a neutral base, which is its TMP / TEMP / TMPDIR — the shell's temp folder when it is fine, another one when its path names dev-spec (by hand too) or, on Windows, is long; the run says so (got " +
      js({ pl, nm, hd, lg, notes: [namedR, longR].map((r) => String(r.stdout || "").split(/\r?\n/).filter((l) => l.startsWith("# temp:"))) }) + ")", {
      plain: () => neutral(pl) && fold(pl.tmpdir) === fold(own) && !/^# temp:/m.test(plainR.stdout),
      named: () => neutral(nm) && !fold(nm.cwd).startsWith(fold(named)) && /^# temp: the shell's .*dev-spec-tmp names dev-spec — the chains' temp folder is /m.test(namedR.stdout),
      byHand: () => neutral(hd) && !fold(hd.cwd).startsWith(fold(named)),
      long: () => (process.platform === "win32" ? neutral(lg) && !fold(lg.cwd).startsWith(fold(long)) && /characters long/.test(longR.stdout) : neutral(lg)),
      problems: () => /dev-spec/.test(R.tmpBaseProblem(named)) && R.tmpBaseProblem(own) === null && /shell reads/.test(R.tmpBaseProblem(path.join(own, "a$b")) || "") &&
        /\.specs/.test(R.tmpBaseProblem(path.join(root, "x")) || ""),
    });
  }

  // 1.32.1: nor git's repository variables — git exports GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE… to its hooks (a pre-push hook
  // running the suites) and `git rebase --exec` to its command, and a chain's `git init` / `git commit` in a temp repo of its
  // own then acted on the repository the suite was started from. Every name `git rev-parse --local-env-vars` prints is dropped.
  if (spawnSync("git", ["--version"], { encoding: "utf8" }).status !== 0) skip("1.32.1: git's repository variables reach no chain", "no git");
  else {
    const GIT_KEYS = ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR", "GIT_OBJECT_DIRECTORY"];
    const id = ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false"];
    const outer = path.join(own, "outer");
    fs.mkdirSync(outer, { recursive: true });
    const g = (cwd, args) => spawnSync("git", args, { cwd, encoding: "utf8", env });
    g(outer, ["init", "-q"]);
    fs.writeFileSync(path.join(outer, "a.txt"), "a\n");
    g(outer, ["add", "a.txt"]);
    g(outer, [...id, "commit", "-q", "-m", "outer"]);
    const outerState = () => [g(outer, ["log", "--all", "--format=%s"]).stdout.trim(), g(outer, ["status", "--porcelain"]).stdout.trim()];
    const before = outerState();
    w("tests/13-git-env.js", `// what a chain sees of git's repository variables, and where its own git init / commit land
exports.run = async ({ ok }) => {
  const { spawnSync } = require("child_process");
  const env = Object.fromEntries(${js(GIT_KEYS)}.map((k) => [k, process.env[k] === undefined ? null : process.env[k]]));
  const g = (args) => spawnSync("git", args, { encoding: "utf8" });
  g(["init", "-q"]);
  require("fs").writeFileSync("b.txt", "b");
  g(["add", "b.txt"]);
  g(${js(id)}.concat(["commit", "-q", "-m", "chain"]));
  console.log("GITENV " + JSON.stringify({ env, log: g(["log", "--format=%s"]).stdout.trim() }));
  ok(typeof exports === "object", "git env seen");
};
`);
    const gd = path.join(outer, ".git");
    const host = { ...env, GIT_DIR: gd, GIT_WORK_TREE: outer, GIT_INDEX_FILE: path.join(gd, "index"), GIT_COMMON_DIR: gd, GIT_OBJECT_DIRECTORY: path.join(gd, "objects") };
    const view = (r) => { const l = String(r.stdout || "").split(/\r?\n/).find((x) => x.startsWith("GITENV ")); try { return JSON.parse(l.slice(7)); } catch { return null; } };
    const viaRunner = spawnSync(process.execPath, [path.join(root, "suite.js"), "--only", "13"], { encoding: "utf8", env: host, timeout: 60000 });
    const byHand = spawnSync(process.execPath, [path.join(root, "suite.js")], { encoding: "utf8", env: { ...host, DEV_SPEC_TEST_CHAIN: "13-git-env" }, timeout: 60000 });
    const [a, b] = [viaRunner, byHand].map(view);
    const own13 = (v) => !!v && GIT_KEYS.every((k) => v.env[k] === null) && v.log === "chain";
    const listed = String(g(own, ["rev-parse", "--local-env-vars"]).stdout || "").split(/\r?\n/).filter(Boolean);
    all("1.32.1: GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE… exported in the shell (a git hook's environment) reach no chain — its git init / commit land in its own temp repo, never in the repository named (by hand too); the runner drops every name git rev-parse --local-env-vars lists, and no other GIT_ variable (got " +
      js({ via: [viaRunner.status, lastLine(viaRunner.stdout || ""), a], hand: [byHand.status, b], before, after: outerState(), listed }) + ")", {
      viaRunner: () => viaRunner.status === 0 && lastLine(viaRunner.stdout) === "1 passed, 0 failed" && own13(a),
      byHand: () => byHand.status === 0 && own13(b),
      outerUntouched: () => before[0] === "outer" && js(outerState()) === js(before),
      regex: () => listed.length >= 10 && listed.every((k) => R.RE_GIT_ENV.test(k)) &&
        ["GIT_CONFIG_GLOBAL", "GIT_CONFIG_NOSYSTEM", "GIT_AUTHOR_NAME", "GIT_TERMINAL_PROMPT", "GIT_DIRX"].every((k) => !R.RE_GIT_ENV.test(k)),
    });
  }

  // 1.40 — fsCalls(under, fn): a count-bound check's counts — the fs.*Sync calls (and fs.realpathSync.native, which the engine
  // calls) a SYNCHRONOUS fn makes on a string path under a folder; the read-ahead pool off while it runs; everything restored
  // after, a throw included; a fn that returns a promise throws (it would count nothing).
  {
    const base = path.join(tmp, "fscalls") + path.sep, file = path.join(base, "a.txt"), outside = path.join(tmp, "fscalls-out.txt");
    fs.mkdirSync(path.join(base, "d"), { recursive: true });
    fs.writeFileSync(file, "a");
    fs.writeFileSync(outside, "o");
    const orig = { stat: fs.statSync, real: fs.realpathSync, native: fs.realpathSync.native }, aheadBefore = process.env.DEV_SPEC_TEST_AHEAD;
    const seen = {};
    const c = fsCalls(base, () => {
      fs.statSync(file);
      fs.statSync(outside);
      fs.readdirSync(path.join(base, "d"));
      seen.native = fs.realpathSync.native(file);
      fs.realpathSync(file);
      fs.readFileSync(Buffer.from(file));
      seen.ahead = process.env.DEV_SPEC_TEST_AHEAD;
    });
    const restored = () => fs.statSync === orig.stat && fs.realpathSync === orig.real && fs.realpathSync.native === orig.native && process.env.DEV_SPEC_TEST_AHEAD === aheadBefore;
    const after = restored();
    let threw = null, thrown = null, asyncErr = null, asyncRestored = null;
    try { fsCalls(base, () => { fs.statSync(file); throw new Error("boom"); }); } catch (e) { threw = e.message; thrown = restored(); }
    try { fsCalls(base, async () => { fs.statSync(file); }); } catch (e) { asyncErr = e.message; asyncRestored = restored(); }
    all("1.40: fsCalls(under, fn) counts the fs.*Sync calls a synchronous fn makes on a string path under a folder — fs.realpathSync.native as its own name, never a path outside it or a Buffer one —, runs fn with the read-ahead pool off, restores every function and the variable after (a throw too) and throws on a fn that returns a promise (got " +
      js({ c, seen, after, threw, thrown, asyncErr, asyncRestored }) + ")", {
      counted: () => c.statSync === 1 && c.readdirSync === 1 && c["realpathSync.native"] === 1 && c.realpathSync >= 1,
      notCounted: () => !("readFileSync" in c) && !("openSync" in c),
      nativeWorks: () => typeof seen.native === "string" && seen.native.length > 0,
      aheadOff: () => seen.ahead === "off",
      restored: () => after,
      onThrow: () => threw === "boom" && thrown === true,
      onPromise: () => /must be synchronous/.test(asyncErr || "") && asyncRestored === true,
    });
  }

  // 1.42 (R7) — skip(label, why), the runner's own (every file receives it beside ok; no harness change): a check that cannot run
  // here is neither a pass nor a fail. Its line — `skip - <label> (<why>)`, indented as an ok line (test-docker.js counts those) —, the file's count on its
  // #file line (stripped from the output like the rest of it) and the suite's sum in ONE `# K skipped in F file(s): <file> <n>, …`
  // line, in file order, after the `# N file(s)` line and before the total — the LAST line stays `N passed, M failed` (RE_TOTAL:
  // release-counts.js, the pre-push hook). A skip after run() resolved is a late assertion; a suite with no skip prints no line.
  // Two processes (the parent sums them); 15 needs 16, so its chain runs 16 first — the line still lists the files in name order.
  {
    w("tests/14-skips.js", `// skips beside a pass, and one after run() resolved
exports.run = async ({ ok, skip }) => { skip("a", "why a"); ok(typeof exports === "object", "a real one"); skip("b"); setTimeout(() => skip("late"), 30); };
`);
    w("tests/15-skip-one.js", `// a file that only skips — after the file it needs
exports.deps = ["16-skip-dep"];
exports.run = async ({ skip }) => { skip("c", "why c"); };
`);
    w("tests/16-skip-dep.js", `// needed by 15-skip-one
exports.run = async ({ skip }) => { skip("d", "why d"); };
`);
    const sk = fake("--only", "14,15");
    const ls = sk.stdout.trimEnd().split(/\r?\n/);
    const at = (re) => ls.findIndex((l) => re.test(l));
    const filesAt = at(/^# 3 file\(s\) in 2 process\(es\), /), skipAt = at(/^# \d+ skipped in /);
    const shownSkips = ls.filter((l) => /^ {2}skip - /.test(l)).map((l) => l.replace(/^ {2}skip - /, ""));
    const dockerSrc = fs.readFileSync(path.join(__dirname, "..", "scripts", "test-docker.js"), "utf8");
    all("1.42 (R7): skip(label, why) is neither a pass nor a fail — a `skip - ` line each, the files' counts summed in one `# K skipped in F file(s): …` line (file order) between the `# N file(s)` line and the total, which stays the last line; a late skip is a late assertion; no skip, no line (got " +
      js({ code: sk.code, tail: ls.slice(-4), shownSkips, fails: ls.filter((l) => /FAIL/.test(l)) }) + ")", {
      total: () => sk.code === 1 && lastLine(sk.stdout) === "1 passed, 1 failed" && js((sk.stdout.match(R.RE_TOTAL) || []).slice(1)) === js(["1", "1"]),
      skipLine: () => ls[skipAt] === "# 4 skipped in 3 file(s): 14-skips 2, 15-skip-one 1, 16-skip-dep 1",
      beforeTotal: () => filesAt >= 0 && filesAt < skipAt && skipAt === ls.length - 3 && ls[ls.length - 2] === "",
      shown: () => js(shownSkips) === js(["a (why a)", "b", "d (why d)", "c (why c)"]),
      dockerCount: () => dockerSrc.includes("(out.match(/^ {2}skip - /gm) || []).length") && (sk.out.match(/^ {2}skip - /gm) || []).length === 4,
      notAPass: () => /\n {2}ok {3}- a real one\r?\n/.test(sk.out) && !/ok {3}- (?:a|b|c|d|late)\r?\n/.test(sk.out),
      late: () => /FAIL - late assertion from 14-skips — it ran after the file's run\(\) had resolved \(a missing await\?\): late \(a skip\)/.test(sk.out),
      fileLinesStripped: () => !/^#file /m.test(sk.out),
      noSkipNoLine: () => !/skipped in/.test(whole.out) && !/skipped in/.test(st.out),
    });
  }

  // 1.44: the start-of-run sweep also removes the status-line cache entries the suites' CLI leaves in the chains' temp base —
  // 7,454 of the 7,471 in this machine's %TEMP% were the two suites' (0 a real project's): a regular file of statusCacheFile's
  // name or its render's .<pid>.tmp twin, untouched for 2 h. A COUNT: exactly the two stale regular files go; a fresh entry, a
  // near-miss name, a folder and a link of the name stay
  {
    const sw = path.join(tmp, "runner-sweep-statusline");
    fs.mkdirSync(sw, { recursive: true });
    const hex = "0123456789abcdef", old = Date.now() / 1000 - 3 * 3600;
    const at = (n) => path.join(sw, n);
    const stale = (n) => { fs.writeFileSync(at(n), "{}"); fs.utimesSync(at(n), old, old); return n; };
    const gone = [stale("dev-spec-statusline-" + hex + ".json"), stale("dev-spec-statusline-" + hex + ".json.4242.tmp")];
    fs.writeFileSync(at("dev-spec-statusline-fedcba9876543210.json"), "{}"); // fresh: a live entry
    const kept = ["dev-spec-statusline-fedcba9876543210.json", stale("dev-spec-statusline-" + hex.slice(1) + ".json")]; // + 15 hex
    // 1.44 fix round 1, R1-DSDX-03: an entry 1 h 59 min old stays — the 2 h cutoff itself (a cutoff of 1 s passed the 3 h / 0 s pair)
    const young = "dev-spec-statusline-3333333333333333.json", youngAt = Date.now() / 1000 - (2 * 3600 - 60);
    fs.writeFileSync(at(young), "{}");
    fs.utimesSync(at(young), youngAt, youngAt);
    kept.push(young);
    const dirName = "dev-spec-statusline-1111111111111111.json";
    fs.mkdirSync(at(dirName));
    fs.utimesSync(at(dirName), old, old);
    kept.push(dirName);
    const linkName = "dev-spec-statusline-2222222222222222.json";
    fs.writeFileSync(at("link-target.txt"), "x");
    fs.utimesSync(at("link-target.txt"), old, old);
    kept.push("link-target.txt");
    let linked = false; // a STALE link of the name (its own mtime 3 h back): only then is "never a link" a real check
    try { fs.symlinkSync(at("link-target.txt"), at(linkName), "file"); } catch {}
    if (fs.lstatSync(at(linkName), { throwIfNoEntry: false })) { kept.push(linkName); try { fs.lutimesSync(at(linkName), old, old); linked = true; } catch {} }
    if (!linked) skip("1.44: the status-line sweep keeps a link of the entry's name", "no stale file link could be made here");
    R.sweepStaleTmp("cli-test-", sw);
    const left = fs.readdirSync(sw).sort();
    all("1.44: the runner's start-of-run sweep removes the status-line cache entries untouched for 2 h — exactly the stale regular files of statusCacheFile's name and its .<pid>.tmp twin; a fresh entry, one of 1 h 59 min, a near-miss name, a folder and a link of the name stay (got " + js(left) + ")", {
      removed: () => gone.every((n) => !left.includes(n)),
      kept: () => js(left) === js(kept.slice().sort()),
    });
    // the sweep's name is a second reader of statusCacheFile's: held against the product's own output (a rename there re-opens the
    // leak) — the entry's AND its twin's (1.44 fix round 1, R1-DSDX-04: the twin's name is statusCacheTmpFile's, the one
    // statusCacheWrite writes, never rebuilt here)
    const C = require(path.join(__dirname, "completion.js"));
    const files = [["a"], { cols: 80 }, ["dev-spec", "C:\\x", 120]].map((k) => C.statusCacheFile(k));
    const names = files.map((f) => path.basename(f));
    const twins = files.map((f) => (typeof C.statusCacheTmpFile === "function" ? path.basename(C.statusCacheTmpFile(f)) : "(no statusCacheTmpFile)")); // 1.44.0's first cut: none
    // …and statusCacheWrite writes THAT twin (fix round 2, R2-DSD-03: a write building its own temp name passed `twin` — the sweep then
    // missed what a crashed render leaves): a regular file planted at statusCacheTmpFile's name refuses the write ("wx"), no entry kept
    const kw = ["fx2-writer-" + process.pid], fileW = C.statusCacheFile(kw);
    const tmpW = typeof C.statusCacheTmpFile === "function" ? C.statusCacheTmpFile(fileW) : fileW + "." + process.pid + ".tmp";
    fs.rmSync(fileW, { force: true });
    fs.writeFileSync(tmpW, "planted");
    C.statusCacheWrite(kw, sw, "sig", { found: true, line: "x" });
    const keptW = fs.existsSync(fileW);
    fs.rmSync(fileW, { force: true });
    fs.rmSync(tmpW, { force: true });
    all("1.44: the sweep's entry name is statusCacheFile's — every key's file and its render's .<pid>.tmp twin, statusCacheTmpFile's, the one statusCacheWrite writes (got " + js(names.concat(twins, [keptW])) + ")", {
      entry: () => names.every((n) => R.RE_STATUS_CACHE_LEFTOVER.test(n)),
      twin: () => twins.every((n, i) => n !== names[i] && R.RE_STATUS_CACHE_LEFTOVER.test(n)),
      writer: () => keptW === false,
    });
  }

  // 1.45: the sweep also removes the autopilot's session grants a killed run's hook rows leave (hooks/autopilot-hook.js): a regular
  // file of sessionFlagFile("autopilot", …)'s name or its write's .<pid>.tmp twin (grantTmpFile — the one the hook writes), untouched
  // for 7 h (2 h until 1.47); a fresh grant, a near-miss name and a folder of the name stay. The names held against the hook's own output.
  {
    const sw = path.join(tmp, "runner-sweep-autopilot");
    fs.mkdirSync(sw, { recursive: true });
    const old = Date.now() / 1000 - 8 * 3600; // past the autopilot's 7 h (1.47 review 1, R1-RUN-07)
    const at = (n) => path.join(sw, n);
    const stale = (n) => { fs.writeFileSync(at(n), "{}"); fs.utimesSync(at(n), old, old); return n; };
    const HU = require(path.join(__dirname, "..", "hooks", "hook-utils.js")), AP = require(path.join(__dirname, "..", "hooks", "autopilot-hook.js"));
    const file = path.basename(HU.sessionFlagFile("autopilot", "sweep-session")), twin = path.basename(typeof AP.grantTmpFile === "function" ? AP.grantTmpFile(HU.sessionFlagFile("autopilot", "sweep-session")) : HU.sessionFlagFile("autopilot", "sweep-session") + ".4242.tmp"); // (no grantTmpFile: a tree without the autopilot fails by label)
    // 1.47: the end notice (sessionFlagFile("autopilot-end", …)) and its twin, by the same rule
    const notice = path.basename(HU.sessionFlagFile("autopilot-end", "sweep-session")), noticeTwin = path.basename(HU.sessionFlagFile("autopilot-end", "sweep-session") + ".4242.tmp");
    const gone = [stale(file), stale(twin), stale(notice), stale(noticeTwin)];
    const fresh = path.basename(HU.sessionFlagFile("autopilot", "sweep-fresh")), freshNotice = path.basename(HU.sessionFlagFile("autopilot-end", "sweep-fresh"));
    fs.writeFileSync(at(fresh), "{}"); fs.writeFileSync(at(freshNotice), "done");
    const nearEnd = stale("dev-spec-autopilot-ended-0123456789abcdef.flag"); // another word in the place of end
    const near = stale("dev-spec-autopilot-0123456789abcde.flag"); // 15 hex
    const dirName = path.basename(HU.sessionFlagFile("autopilot", "sweep-folder"));
    fs.mkdirSync(at(dirName));
    fs.utimesSync(at(dirName), old, old);
    R.sweepStaleTmp("cli-test-", sw);
    const left = fs.readdirSync(sw).sort();
    all("1.45: the runner's start-of-run sweep removes the autopilot's grants untouched for 7 h (2 h until 1.47) — exactly the stale regular files of sessionFlagFile(\"autopilot\")'s name and the hook's .<pid>.tmp twin (1.47: and of the end notice's, sessionFlagFile(\"autopilot-end\")); a fresh grant or notice, a near-miss name and a folder stay (got " + js({ left, file, twin, notice }) + ")", {
      names: () => typeof R.RE_AUTOPILOT_LEFTOVER === "object" && [file, twin, notice, noticeTwin].every((n) => R.RE_AUTOPILOT_LEFTOVER.test(n)) && file !== twin && notice !== file,
      removed: () => gone.every((n) => !left.includes(n)),
      kept: () => js(left) === js([fresh, freshNotice, near, nearEnd, dirName].sort()),
    });
  }

  // 1.47 review 1, R1-RUN-07: a run's grant may wait untouched through a usage limit — the retry watchdog's 6 h — so an autopilot grant
  // or notice untouched 6 h 05 min stays, while a status-cache entry untouched 3 h still goes (its own 2 h rule unchanged)
  {
    const sw = path.join(tmp, "runner-sweep-watchdog");
    fs.mkdirSync(sw, { recursive: true });
    const HU = require(path.join(__dirname, "..", "hooks", "hook-utils.js"));
    const aged = (n, hours) => { const t = Date.now() / 1000 - hours * 3600; fs.writeFileSync(path.join(sw, n), "{}"); fs.utimesSync(path.join(sw, n), t, t); return n; };
    const waiting = aged(path.basename(HU.sessionFlagFile("autopilot", "sweep-waiting")), 6 + 5 / 60);
    const waitingNotice = aged(path.basename(HU.sessionFlagFile("autopilot-end", "sweep-waiting")), 6 + 5 / 60);
    const cache = aged("dev-spec-statusline-4444444444444444.json", 3);
    R.sweepStaleTmp("cli-test-", sw);
    const left = fs.readdirSync(sw).sort();
    all("1.47 review 1 (R1-RUN-07): the sweep keeps an autopilot grant or end notice untouched for the retry watchdog's whole 6 h wait (6 h 05 here) — a run waiting on a usage limit is never ended by a test run; a status-cache entry untouched 3 h still goes (got " + js(left) + ")", {
      "the waiting grant and its notice stay": () => left.includes(waiting) && left.includes(waitingNotice),
      "the status-cache entry goes": () => !left.includes(cache),
    });
  }
};
