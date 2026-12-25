"use strict";

/**
 * The test runners the review drives, in its copy: Jest and Vitest (a .js / .ts / .svelte / .vue project), PHPUnit 10 or later,
 * cargo test. Each: which files hold code, how they are marked, one run of the suite and what it said.
 *
 *   suitesOf(src, files)  → [{ folder, runner }] — the suites whose runner is installed there
 *   runnerOf(ctx)         → { reads, code, mark, run, lanes } — reads(): its code can be parsed here · ctx: { src (the project), dir (the copy), pkg (its folder), work, jobs,
 *                           jobsGiven, args, env, real, notes, say } — notes: what a run learnt and the next ones need
 *   testKey(file, name)   · splitKey(key) — a test's name everywhere: "<file>\t<name>"
 *   readHits(out, on)     → what the probes wrote: on.place(key, id) · on.fence(key, what)
 *   reviewEnv(env, work)  → the environment of every run: no secret, its home and temporary folders inside the review's own, no way out
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { createRequire } = require("module");
const { pathToFileURL } = require("url");
const { spawn, spawnSync } = require("child_process");
const { fromPathOnly } = require("../git.js");
const { slash, isTestFile } = require("./copy.js");
const { markJs } = require("./mark-js.js");
const { markRust, maskRust } = require("./mark-rust.js");
const { worldOf } = require("./rust-ways.js");
const { ALL } = require("./plan.js");

const WIN = process.platform === "win32";
const FILE_MAX = 600000;   // a bigger source is generated, or data
const LINE_MAX = 24000;    // Windows cuts a command line at 32,767 characters
const STUCK_MAX = 8;      // Rust: a program with a test that never ends runs again without it
const DEATHS_MAX = 40;     // PHP: a fatal error ends the process; the rest run again without the test that hit it
const WAIT_ALL_MS = 1500, WAIT_ONE_MS = 5000; // a test with something broken may wait for ever: how long it gets, or twice what it takes
const SMALL_LANES = 4;   // runs of a few files at the same time
const LOOKED = "look outside the review's folder"; // probe-phpunit.php writes it
const testKey = (file, name) => file + "\t" + String(name).replace(/[\r\n]+/g, " ");
const splitKey = (t) => { const i = t.indexOf("\t"); return [t.slice(0, i), t.slice(i + 1)]; };
const plain = (p) => { const s = slash(path.resolve(p)); return WIN ? s.toLowerCase() : s; }; // probe.cjs writes the same
const linesOf = (p) => { try { return fs.readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return null; } };

// ---- a run ---------------------------------------------------------------------------------------------------------------------
const running = new Set();
function killTree(c) {
  if (WIN) { try { fromPathOnly(() => spawnSync("taskkill", ["/T", "/F", "/PID", String(c.pid)], { windowsHide: true, stdio: "ignore", timeout: 15000 })); } catch { /* gone */ } } else { try { process.kill(-c.pid, "SIGKILL"); } catch { /* gone */ } }
}
const stopAll = () => { for (const c of running) killTree(c); };
// → { code, late, cut }: what it printed goes to the log, its whole tree ends at the limit — or when the review's own time is over (until,
// → cut: what it had answered counts, the rest was not asked).
function exec(cmd, args, { cwd, env, log, limitS, until }) {
  return new Promise((done) => {
    const fd = fs.openSync(log, "w");
    const c = fromPathOnly(() => spawn(cmd, args, { cwd, env, stdio: ["ignore", fd, fd], windowsHide: true, detached: !WIN }));
    running.add(c);
    let late = false, over = false;
    const left = until ? Math.max(1000, until - Date.now()) : Infinity, cut = () => late && left < limitS * 1000;
    const timer = setTimeout(() => { late = true; killTree(c); }, Math.min(left, limitS * 1000));
    const end = (code) => { if (over) return; over = true; running.delete(c); clearTimeout(timer); fs.closeSync(fd); done({ code, late, cut: cut() }); };
    c.on("error", (e) => { fs.writeSync(fd, String(e)); end(null); });
    c.on("close", end);
    if (c.pid) try { os.setPriority(c.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* not allowed here */ }
  });
}

// A variable that names a secret, or holds an address with a password in it, stays out — but one that says it is the tests' own.
const RE_SECRET = /(?:^|_)(?:PASS|KEY|PAT|AUTH|DSN)(?:$|_)|PWD$|TOKEN|SECRET|PASSW|APIKEY|CREDENTIAL|WEBHOOK/i;
const RE_TESTS_OWN = /(?:^|_)TEST(?:S|ING)?(?:_|$)/i;
const RE_ADDRESS = /:\/\/[^/\s:@]*:[^@/\s]+@|(?:key|password|pwd|secret|token)=[^;&\s]/i;
const secret = (k, v) => !/^(?:OLD)?PWD$/.test(k) && !RE_TESTS_OWN.test(k) && (RE_SECRET.test(k) || RE_ADDRESS.test(v || ""));
function reviewEnv(env, work) {
  const e = {};
  for (const k of Object.keys(env)) if (!secret(k, env[k]) && !/^(?:https?|ftp|all|no)_proxy$/i.test(k)) e[k] = env[k];
  const home = path.join(work, "home"), tmp = path.join(work, "tmp"), was = os.homedir();
  for (const d of [tmp, path.join(home, "AppData", "Roaming"), path.join(home, "AppData", "Local")]) fs.mkdirSync(d, { recursive: true });
  Object.assign(e, { CARGO_HOME: env.CARGO_HOME || path.join(was, ".cargo"), RUSTUP_HOME: env.RUSTUP_HOME || path.join(was, ".rustup"), HOME: home, TMPDIR: tmp, TMP: tmp, TEMP: tmp });
  if (WIN) Object.assign(e, { USERPROFILE: home, APPDATA: path.join(home, "AppData", "Roaming"), LOCALAPPDATA: path.join(home, "AppData", "Local") });
  const nowhere = "http://127.0.0.1:9"; // a closed port: what reads the proxy's address (curl, PHP, Rust) reaches no other machine
  for (const k of ["http_proxy", "https_proxy", "all_proxy"]) { e[k] = nowhere; if (!WIN) e[k.toUpperCase()] = nowhere; }
  e.no_proxy = "localhost,127.0.0.1,::1";
  if (!WIN) e.NO_PROXY = e.no_proxy;
  return Object.assign(e, { CI: "1", NO_COLOR: "1", FORCE_COLOR: "0" });
}

function readHits(out, on) {
  for (const f of fs.readdirSync(out)) {
    if (!f.startsWith("hits-")) continue;
    const names = [], lines = fs.readFileSync(path.join(out, f), "utf8").split("\n");
    if (f.endsWith(".tsv")) { // Rust: [!]<program> \t <test> \t <id | what>
      for (const l of lines) {
        const p = l.split("\t");
        if (p.length === 3) { if (l[0] === "!") on.fence(testKey(p[0].slice(1), p[1]), p[2]); else on.place(testKey(p[0], p[1]), Number(p[2])); }
      }
      continue;
    }
    for (const l of lines) { // =<n> \t <file> \t <name> · <n>:<code>,<code>… (probe.cjs) · !<n> \t <what>
      if (l[0] === "=") { const i = l.indexOf("\t"); names[Number(l.slice(1, i))] = l.slice(i + 1); continue; }
      const what = /^!(\d+)\t(.*)$/.exec(l), ids = /^(\d+):([\d,]+)$/.exec(l);
      if (what && names[what[1]] !== undefined) on.fence(names[what[1]], what[2]);
      if (ids && names[ids[1]] !== undefined) for (const c of ids[2].split(",").map(Number)) { if (c % 4) on.way(names[ids[1]], c); else on.place(names[ids[1]], c / 4); }
    }
  }
}

// ---- which suites a project has ---------------------------------------------------------------------------------------------------
// The nearest folder at or above d, up to the project's own, that holds rel → its path | null.
function above(root, d, rel) {
  for (let at = path.resolve(root, d); ; at = path.dirname(at)) {
    if (fs.existsSync(path.join(at, rel))) return path.join(at, rel);
    if (at === path.resolve(root) || at === path.dirname(at)) return null;
  }
}
function suitesOf(src, files) {
  const out = [], folders = (name) => files.filter((f) => path.posix.basename(f) === name && !isTestFile(f)).map((f) => path.posix.dirname(f));
  for (const d of folders("package.json")) {
    const p = readJson(path.join(src, d, "package.json"));
    if (!p) continue;
    const uses = (m) => [p.dependencies, p.devDependencies].some((o) => o && o[m]) || new RegExp("(^|[\\s/])" + m + "\\b").test(Object.values(p.scripts || {}).join("\n"));
    for (const m of ["vitest", "jest"]) if (uses(m) && above(src, d, `node_modules/${m}/package.json`)) out.push({ folder: d, runner: m });
  }
  for (const d of folders("composer.json")) if (fs.existsSync(path.join(src, d, "vendor/phpunit/phpunit/phpunit"))) out.push({ folder: d, runner: "phpunit" });
  const crates = folders("Cargo.toml");
  for (const d of crates) if (!crates.some((c) => c !== d && (c === "." || d.startsWith(c + "/")))) out.push({ folder: d, runner: "cargo" });
  return out;
}

// ---- Jest, Vitest --------------------------------------------------------------------------------------------------------------------
const RE_JS = /\.(?:[cm]?[jt]sx?|svelte|vue)$/;
const RE_JS_NOT = /\.d\.[cm]?ts$|\.min\.|(?:^|\/)(?:dist|build|vendor|coverage|node_modules)\/|\.config\.[cm]?[jt]s$|(?:^|\/)jest\.[\w-]+\.[cm]?[jt]s$|\.config\.\w+$/;
// What the project's own test script says: the variables it sets (TZ=…), and whether it already decides how many run at once.
function ownScript(at, runner) {
  const scripts = Object.entries((readJson(path.join(at, "package.json")) || {}).scripts || {}).filter(([k, v]) => /^test\b/.test(k) && new RegExp("(^|[\\s/])" + runner + "\\b").test(v) && !/watch|coverage|--ui\b/.test(k + v));
  const first = scripts.length ? scripts[0][1] : "", vars = {};
  for (const m of first.slice(0, first.search(new RegExp("\\b" + runner + "\\b"))).matchAll(/(?:^|\s)([A-Za-z_]\w*)=("[^"]*"|'[^']*'|[^\s"']+)/g)) vars[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  const configs = fs.readdirSync(at).filter((f) => /^(?:jest|vitest|vite)\.[\w.-]*[cm]?[jt]s(?:on)?$/.test(f)).map((f) => fs.readFileSync(path.join(at, f), "utf8")).join("\n");
  return { vars, workers: /maxWorkers|runInBand|\s-i\b|fileParallelism|poolOptions|singleFork|singleThread/.test(first + "\n" + configs) };
}
function jsRunner(ctx, runner) {
  const { dir, pkg, work, jobs, args, env, real, say } = ctx, at = path.join(dir, pkg);
  const own = ownScript(at, runner), workers = own.workers && !ctx.jobsGiven ? [] : ["--maxWorkers=" + jobs];
  const chunks = (files) => {
    const out = [[]];
    let len = 0;
    for (const f of files) {
      const p = real.get(f) || f;
      if (len + p.length > LINE_MAX) { out.push([]); len = 0; }
      out[out.length - 1].push(p);
      len += p.length + 3;
    }
    return out;
  };
  // Vitest: the project's own config with one change — its packages may live outside the folder it serves (they are links).
  const vite = () => { // where Vitest itself finds it: a strict node_modules (pnpm's) shows the project only what it asked for
    const home = path.dirname(createRequire(path.join(fs.realpathSync(above(dir, pkg, "node_modules/vitest")), "package.json")).resolve("vite/package.json"));
    const x = ((readJson(path.join(home, "package.json")) || {}).exports || {})["."], find = (v) => (typeof v === "string" ? v : v && (find(v.import) || find(v.default))), entry = find(x);
    return pathToFileURL(path.join(home, entry || "dist/node/index.js")).href;
  };
  const config = () => {
    const mine = ["vitest.config", "vite.config"].flatMap((n) => [".ts", ".mts", ".js", ".mjs", ".cts", ".cjs"].map((e) => n + e)).find((f) => fs.existsSync(path.join(at, f)));
    const file = path.join(at, "vitest.dev-spec.mjs");
    if (!fs.existsSync(file)) fs.writeFileSync(file, `import { appendFileSync } from "node:fs";
import { loadConfigFromFile, mergeConfig } from ${JSON.stringify(vite())};
export default async (env) => {
  const own = ${JSON.stringify(mine || "")};
  const r = own ? await loadConfigFromFile(env, own, ${JSON.stringify(slash(at))}) : null;
  const c = mergeConfig(r ? r.config : {}, { server: { fs: { strict: false } } });
  return { ...c, test: { ...c.test, reporters: ["json", lines] } };
};
// the results of each file as it ends (Vitest 3 on): a run that is ended at its limit keeps them
const lines = { onTestModuleEnd(m) {
  const all = [...m.children.allTests()].map((t) => { const up = []; for (let p = t.parent; p && p.type === "suite"; p = p.parent) up.unshift(p.name); return { ancestorTitles: up, title: t.name, status: t.result().state }; });
  appendFileSync(process.env.DEV_SPEC_PROBE_LINES, JSON.stringify({ name: m.moduleId, assertionResults: all }) + "\\n");
} };
`);
    return "vitest.dev-spec.mjs";
  };
  // How long each file's tests may wait in this run: { file: ms }, from what the marked suite took with nothing broken.
  const waitsOf = (plan) => {
    const took = ctx.notes.took || {}, files = new Set([...plan.keys()].map((t) => splitKey(t)[0])), all = [...plan.values()].every((id) => id === ALL);
    return Object.fromEntries([...files].map((f) => { const [whole, usual] = took[f] || [0, 0]; return [f, all ? Math.max(WAIT_ALL_MS, 4 * usual) : Math.max(WAIT_ONE_MS, 2 * whole)]; }));
  };
  const typescript = () => above(dir, pkg, "node_modules/typescript") || above(dir, ".", "node_modules/typescript");
  return {
    reads: () => !!typescript(),
    lanes: (n) => (n && n <= jobs / 2 ? Math.min(SMALL_LANES, Math.floor(jobs / n)) : 1), // it runs in parallel by itself: only runs of a few files go together
    code: (f) => RE_JS.test(f) && !RE_JS_NOT.test(f),
    mark(files, next, bad) {
      const ts = require(fs.realpathSync(typescript())), places = [];
      for (const f of files) {
        const p = path.join(dir, f), t = fs.readFileSync(p, "utf8");
        if (t.length > FILE_MAX) { bad.push(f); continue; }
        const r = markJs(ts, f, t, next);
        if (!r) { bad.push(f); continue; }
        if (r.places.length) fs.writeFileSync(p, r.text);
        for (const x of r.places) places.push({ ...x, file: f });
      }
      return places;
    },
    async run({ files, plan, out, probed, limitS, until }) {
      const e = { ...own.vars, ...env, ...(own.vars.TZ ? { TZ: own.vars.TZ } : {}) }, res = new Map();
      if (probed) Object.assign(e, { DEV_SPEC_PROBE_OUT: out, DEV_SPEC_PROBE_ROOT: work, NODE_OPTIONS: `--require "${slash(path.join(__dirname, "probe.cjs"))}"` });
      if (plan) {
        e.DEV_SPEC_PROBE_WAITS = path.join(out, "waits.json");
        fs.writeFileSync(e.DEV_SPEC_PROBE_WAITS, JSON.stringify(waitsOf(plan)));
        const o = {};
        for (const [t, id] of plan) { const [f, n] = splitKey(t); (o[f] = o[f] || {})[n] = id; }
        e.DEV_SPEC_PROBE_PLAN = path.join(out, "plan.json");
        fs.writeFileSync(e.DEV_SPEC_PROBE_PLAN, JSON.stringify(o));
      }
      const bin = above(dir, pkg, runner === "jest" ? "node_modules/jest/bin/jest.js" : "node_modules/vitest/vitest.mjs");
      for (const [i, some] of chunks(files || []).entries()) {
        const json = path.join(out, `results-${i}.json`), lines = path.join(out, `results-${i}.jsonl`), log = path.join(out, `log-${i}.txt`);
        const a = runner === "jest"
          ? ["--ci", "--json", "--outputFile=" + json, ...workers, "--cacheDirectory=" + path.join(work, "jest-cache"), "--reporters=default", "--reporters=" + path.join(__dirname, "results-jest.cjs"), ...args, ...(some.length ? ["--runTestsByPath", ...some] : [])]
          : ["run", "--config=" + config(), "--outputFile=" + json, ...workers, ...args, ...some];
        const r = await exec(process.execPath, [bin, ...a], { cwd: at, env: { ...e, DEV_SPEC_PROBE_LINES: lines }, log, limitS, until }), j = readJson(json) || { testResults: linesOf(lines) };
        if (!j.testResults.length) { if (!r.cut) say({ code: "no-result", exit: r.code, late: r.late, log }); continue; }
        for (const f of j.testResults) {
          const n = plain(f.name);
          if (probed && !plan && f.endTime) (ctx.notes.took = ctx.notes.took || {})[n] = [Math.round(f.endTime - f.startTime), Math.round(f.assertionResults.map((t) => t.duration || 0).sort((a, b) => a - b)[f.assertionResults.length >> 1] || 0)];
          real.set(n, slash(path.relative(at, f.name)));
          for (const t of f.assertionResults) {
            const k = testKey(n, [...(t.ancestorTitles || []), t.title].filter(Boolean).join(" "));
            res.set(k, res.has(k) && res.get(k) !== t.status ? "mixed" : t.status); // two tests of one name
          }
        }
      }
      return res;
    },
  };
}

// ---- PHPUnit -------------------------------------------------------------------------------------------------------------------------
// What starts a program or reaches another machine is off in a probed run, and probe.php's own functions of those names refuse it and
// say so.
const PHP_OFF = "exec,shell_exec,system,passthru,popen,proc_open,proc_close,pcntl_exec,mail,mb_send_mail,fsockopen,pfsockopen,stream_socket_client,stream_socket_sendto,"
  + "socket_connect,socket_sendto,socket_sendmsg,curl_exec,curl_multi_exec,ftp_connect,ftp_ssl_connect,imap_open,imap_mail,ldap_connect,ssh2_connect,syslog,posix_kill,dl,"
  + "snmpget,snmpgetnext,snmpwalk,snmprealwalk,snmpwalkoid,snmpset,snmp2_get,snmp2_getnext,snmp2_walk,snmp2_real_walk,snmp2_set,snmp3_get,snmp3_getnext,snmp3_walk,snmp3_real_walk,snmp3_set";
// The program behind `php` (on Windows often a .bat, which no process can be started from) and the ini it reads.
let php = null;
function phpProgram(env) {
  if (php) return php;
  const r = fromPathOnly(() => spawnSync(WIN ? "php -r \"echo PHP_BINARY,chr(10),php_ini_loaded_file();\"" : "php", WIN ? [] : ["-r", "echo PHP_BINARY,chr(10),php_ini_loaded_file();"], { env, encoding: "utf8", shell: WIN, windowsHide: true, timeout: 30000 }));
  const [bin, ini] = String(r.stdout || "").trim().split(/\r?\n/);
  return (php = { bin: bin || "php", ini: ini ? ["-c", ini.trim()] : [] });
}
function phpRunner(ctx) {
  const { dir, pkg, work, jobs, args, env, real, notes, say } = ctx, at = path.join(dir, pkg);
  // several paths on one command line: PHPUnit 11 and later
  let several = false;
  try { several = /function cliArguments\b/.test(fs.readFileSync(path.join(at, "vendor/phpunit/phpunit/src/TextUI/Configuration/Configuration.php"), "utf8")); } catch { /* another layout */ }
  const lanes = () => (notes.database ? 1 : jobs); // one process each; two at once on one database wait for each other's locks — whatever --jobs says
  const dirUrl = (p) => slash(p).replace(/\/?$/, "/");
  const once = async ({ files, plan, out, probed, limitS, until }, dead, res, n) => {
    const results = path.join(out, `results-${n}.txt`), log = path.join(out, `log-${n}.txt`), e = { ...env, DEV_SPEC_PROBE_RESULTS: results }, P = phpProgram(env);
    const ini = ["-d", "memory_limit=2G", "-d", "auto_prepend_file=" + path.join(__dirname, "probe.php")];
    if (probed) {
      Object.assign(e, { DEV_SPEC_PROBE_OUT: out, DEV_SPEC_PROBE_ROOTS: [work, __dirname].map(dirUrl).join("\n"), DEV_SPEC_PROBE_MINE: [os.homedir(), ctx.src].map(dirUrl).join("\n"), WP_TESTS_SKIP_INSTALL: "1" }); // (installed by the clean run: that starts a program)
      ini.push("-d", "disable_functions=" + PHP_OFF, "-d", "disable_classes=COM,DOTNET,SoapClient,SNMP", "-d", "ffi.enable=0"); // (Windows' own programs, any library)
      // error_log() sends mail too, and so would a stream_wrapper_restore("http") connect: these two only the start of PHP can say
      const mailed = path.join(out, `mailed-${n}.txt`);
      e.DEV_SPEC_PROBE_MAILED = mailed;
      ini.push("-d", mailed.includes("'") ? "sendmail_path=exit 1" : `sendmail_path='echo mail >> "${mailed}"'`, "-d", "allow_url_fopen=0");
    }
    if (plan) {
      const o = {};
      for (const [t, id] of plan) if (!dead.has(t)) o[splitKey(t)[1]] = id;
      e.DEV_SPEC_PROBE_PLAN = path.join(out, `plan-${n}.json`);
      fs.writeFileSync(e.DEV_SPEC_PROBE_PLAN, JSON.stringify(o));
    }
    const some = (files || []).map((f) => real.get(f) || f);
    const r = await exec(P.bin, [...P.ini, ...ini, "vendor/phpunit/phpunit/phpunit", "--extension", "DevSpecProbeExtension", "--order-by", "default", "--no-progress", "--no-results", "--do-not-cache-result", ...args, ...(some.length && (several || some.length === 1) && some.join(" ").length < LINE_MAX ? some : [])], { cwd: at, env: e, log, limitS, until });
    let open = null;
    for (const l of fs.existsSync(results) ? fs.readFileSync(results, "utf8").split("\n") : []) {
      if (!l) continue;
      const [f, name, s] = JSON.parse(l);
      if (s === "database") { notes.database = true; continue; }
      const k = testKey(f ? plain(f) : "?", name);
      if (f) real.set(plain(f), slash(path.relative(at, f)));
      if (s === "started") open = k;
      else { if (open === k) open = null; if (!(res.get(k) === "failed" && s === "passed")) res.set(k, s); }
    }
    if (r.cut) return null;
    const died = r.late || !/^[012]$/.test(String(r.code)) || open !== null;
    if (died && !(open && plan)) say({ code: "no-result", exit: r.code, late: r.late, log });
    return died && plan ? open : null;
  };
  return {
    lanes,
    code: (f) => /\.php$/.test(f) && !/(?:^|\/)(?:vendor|node_modules|languages)\//.test(f),
    mark(files, next, bad) {
      const first = next(), list = path.join(work, "to-mark.json"), P = phpProgram(env);
      fs.writeFileSync(list, JSON.stringify({ root: slash(dir), files, first }));
      const r = spawnSync(P.bin, [...P.ini, "-d", "memory_limit=2G", path.join(__dirname, "mark.php"), list], { env, encoding: "utf8", maxBuffer: 1 << 29, windowsHide: true });
      let j = null;
      try { j = JSON.parse(r.stdout); } catch { return null; }
      bad.push(...j.bad);
      return j.places;
    },
    async run(o) {
      const res = new Map(), dead = new Set(), known = [...real.keys()].sort();
      if (o.probed && !o.plan && !o.files && several && lanes() > 1 && known.length > lanes()) { // the recording run, in parts
        const parts = Array.from({ length: lanes() }, (_, i) => known.filter((f, k) => k % lanes() === i));
        await Promise.all(parts.map((files, i) => once({ ...o, files }, dead, res, i)));
        return res;
      }
      for (let n = 0; n < DEATHS_MAX; n++) {
        const hit = await once(o, dead, res, n);
        if (!hit) break;
        dead.add(hit);
      }
      for (const t of dead) res.set(t, "failed");
      return res;
    },
  };
}

// ---- cargo test ------------------------------------------------------------------------------------------------------------------------
const RE_CRATE_ROOT = /(?:^|\/)src\/(?:lib|main)\.rs$|(?:^|\/)src\/bin\/(?:[^/]+\.rs|[^/]+\/main\.rs)$/;
function rustRunner(ctx) {
  const { dir, pkg, work, jobs, args, env, real, say } = ctx, at = path.join(dir, pkg);
  const stem = (program) => program.replace(/-[0-9a-f]{8,}$/, "");
  const crates = new Map(); // a folder → the name in its Cargo.toml, as a program is named
  const crateOf = (d) => {
    if (!crates.has(d)) { let s = ""; try { s = fs.readFileSync(path.join(at, d, "Cargo.toml"), "utf8"); } catch { /* none */ } crates.set(d, ((/^\s*name\s*=\s*"([^"]+)"/m.exec(s) || [])[1] || "").replace(/-/g, "_")); }
    return crates.get(d);
  };
  return {
    old: (log) => /\berror\[E0658\]|\bunstable library feature\b/.test(log), // probe.rs asks for Rust 1.79 (std::path::absolute): an older one names it so
    lanes: () => 1,
    // cargo names a program and the root it is built from; the test's modules say which file it is in.
    fileOf(t, files) {
      const [program, name] = splitKey(t), rel = real.get(program) || "src/lib.rs", roots = files.filter((f) => f === rel || f.endsWith("/" + rel));
      const root = roots.find((f) => crateOf(path.posix.dirname(path.posix.dirname(f))) === stem(program)) || roots[0] || rel;
      const mods = name.split("::").slice(0, -1), base = path.posix.dirname(root);
      for (let k = mods.length; k; k--) {
        const p = path.posix.join(base, ...mods.slice(0, k)), hit = [p + ".rs", p + "/mod.rs"].find((f) => files.includes(f));
        if (hit) return hit;
      }
      return root;
    },
    code: (f) => /(?:^|\/)src\/.*\.rs$/.test(f),
    mark(files, next) {
      const probe = fs.readFileSync(path.join(__dirname, "probe.rs"), "utf8"), places = [];
      const texts = files.map((f) => fs.readFileSync(path.join(dir, f), "utf8")), world = worldOf(texts.map(maskRust)); // a name one file gives is used in another
      for (const [i, f] of files.entries()) {
        const p = path.join(dir, f), root = RE_CRATE_ROOT.test(f), r = markRust(texts[i], next, world);
        if (r.places.length || root) fs.writeFileSync(p, r.text + (root ? probe : ""));
        for (const x of r.places) places.push({ ...x, file: f });
      }
      return places;
    },
    async run({ plan, out, probed, limitS, until }) {
      const e = { ...env, CARGO_TARGET_DIR: path.join(work, "target"), CARGO_TERM_COLOR: "never", RUST_BACKTRACE: "0", CARGO_PROFILE_DEV_DEBUG: "0", CARGO_PROFILE_TEST_DEBUG: "0" };
      if (probed) Object.assign(e, { DEV_SPEC_PROBE_OUT: slash(out), DEV_SPEC_PROBE_ROOT: work });
      const res = new Map(), took = ctx.notes.took = ctx.notes.took || {}, dead = new Set();
      let which = ["--lib", "--bins", "--tests"];
      for (let n = 0; n < STUCK_MAX; n++) {
        if (plan) {
          e.DEV_SPEC_PROBE_PLAN = path.join(out, "plan.txt");
          e.DEV_SPEC_PROBE_WAITS = path.join(out, "waits.txt");
          fs.writeFileSync(e.DEV_SPEC_PROBE_PLAN, [...plan].filter(([t]) => !dead.has(t)).map(([t, id]) => t + "\t" + id).join("\n") + "\n");
          fs.writeFileSync(e.DEV_SPEC_PROBE_WAITS, Object.entries(took).map(([bin, ms]) => bin + "\t" + Math.max(2 * WAIT_ONE_MS, 2 * ms)).join("\n") + "\n");
        }
        const log = path.join(out, `log-${n}.txt`), r = await exec("cargo", ["test", "--offline", "--no-fail-fast", ...which, "--jobs", String(jobs), ...args], { cwd: at, env: e, log, limitS, until });
        let bin = "";
        for (const l of fs.readFileSync(log, "utf8").split(/\r?\n/)) {
          const b = /^\s*Running (.+?) \((.+?)\)$/.exec(l), t = /^test (\S+)(?: - should panic)? \.\.\. (ok|FAILED|ignored)/.exec(l), s = /^test result: .* finished in ([\d.]+)s/.exec(l);
          if (b) { bin = path.basename(b[2]).replace(/\.exe$/, ""); real.set(bin, b[1].replace(/^unittests /, "").split("\\").join("/")); }
          if (t) res.set(testKey(bin, t[1]), { ok: "passed", ignored: "skipped" }[t[2]] || "failed");
          if (s && probed && !plan) took[bin] = Math.round(Number(s[1]) * 1000);
        }
        if (!res.size && !r.cut) say({ code: "no-result", exit: r.code, late: r.late, log });
        // the tests that never ended took the rest of their program with them: it runs again without them
        const stuck = fs.readdirSync(out).filter((f) => /^hits-.*\.tsv$/.test(f)).flatMap((f) => fs.readFileSync(path.join(out, f), "utf8").split("\n")).filter((l) => l[0] === "?").map((l) => l.slice(1).split("\t").slice(0, 2).join("\t")).filter((t) => !dead.has(t));
        for (const t of stuck) dead.add(t);
        which = [...new Set(stuck.map((t) => real.get(splitKey(t)[0]) || ""))].flatMap((f) => (/^src\/lib\.rs$/.test(f) ? ["--lib"] : /^src\//.test(f) ? ["--bins"] : ["--test", path.posix.basename(f, ".rs")]));
        if (!stuck.length || r.late) break;
      }
      for (const t of dead) res.set(t, "failed");
      return res;
    },
    // A marked crate is another program (its name ends in a hash of its text) → the clean run's results under the marked names.
    rename(clean, marked, was) {
      const names = new Map([...clean].map(([t, s]) => { const [f, n] = splitKey(t); return [stem(f) + "|" + was.get(f) + "|" + n, s]; }));
      return new Map([...marked.keys()].map((t) => { const [f, n] = splitKey(t); return [t, names.get(stem(f) + "|" + real.get(f) + "|" + n)]; }).filter(([, s]) => s));
    },
  };
}

const RUNNERS = { jest: (c) => jsRunner(c, "jest"), vitest: (c) => jsRunner(c, "vitest"), phpunit: phpRunner, cargo: rustRunner };
const runnerOf = (runner, ctx) => RUNNERS[runner](ctx);

module.exports = { LOOKED, suitesOf, runnerOf, RUNNERS, reviewEnv, readHits, testKey, splitKey, stopAll, killTree, plain };
