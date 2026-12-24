"use strict";

/**
 * The runner both test suites share — `node mcp/test.js` (the MCP server) and `node cli/test-cli.js` (the CLI). Zero
 * dependencies: Node core only, like the rest of the plugin.
 *
 * A suite is a folder of test files named NN-<area>[-<topic>].js (mcp/tests/, cli/tests/): NN numbers the AREA (the same
 * number in both suites — 06 is gates, 09 evidence…), so `--only 06` runs an area and the listing reads area by area.
 * Each file exports `run(ctx)` — `exports.run = async ({ ok, rpc, … }) => { … }`, the context its folder's harness.js
 * builds, destructured in the signature — and, optionally:
 *   deps       the files it needs to have run first IN THE SAME PROCESS — it reads a project folder they built, or a value
 *              one of them returned (run() may return an object: its keys join the context of the files that run after
 *              it). `--only` pulls them in; a file and the files it needs form a CHAIN.
 *   handshake  (MCP) this file counts the assertions of the handshake every process runs (initialize, tools/list).
 * The longest chains start first (the previous run's times, kept in the OS temp dir).
 * Every chain runs in its own child process (its own temp dir and, for the MCP suite, its own server), at most one per
 * CPU at a time — hermetic: a fresh, empty temp folder as its working folder and none of the shell's variables that steer
 * the plugin (SPEC_PROJECT_DIR, CLAUDE_PROJECT_DIR, DEV_SPEC_*… — isolate()); the output is printed file by file in file
 * order, then ONE total. The LAST line is always
 * `N passed, M failed` — scripts/test-docker.js reads it — and a chain that dies without its total fails the suite (the
 * run never drains to exit 0). An assertion a file makes after its run() resolved (a forgotten await) is a FAIL — a "late
 * assertion", labelled with its file — never a silent pass or a lost line. A check that cannot run here (no git, no pwsh, no
 * links) calls `skip(label, why)` — every file receives it beside `ok`: neither a pass nor a fail, a `  skip - <label> (<why>)`
 * line, and the suite's skips are summed in a `# K skipped in F file(s): <file> <n>, …` line before the total (1.42).
 *
 *   node <suite> [--only <file|area|NN>[,…]]... [--list] [--times] [--jobs <n>] [--help]
 */

const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const CHAIN_ENV = "DEV_SPEC_TEST_CHAIN"; // set in a child: the comma-separated file stems it runs, in order
const CWD_ENV = "DEV_SPEC_TEST_CWD"; // set in a child: its own working folder (a fresh, empty temp folder — isolate())
const RE_TEST_FILE = /^(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.js$/;
const RE_TOTAL = /\n(\d+) passed, (\d+) failed\s*$/;
const RE_FILE_STATS = /^#file (\S+) (\d+) (\d+) (\d+)(?: (\d+))?\r?\n/gm; // a child's report of one file: stem, passed, failed, ms, skipped (1.42)

// Exit only once stdout has flushed. On Linux a pipe (docker, `| tee`, `| less`, this runner's own parent) takes writes
// asynchronously once its 64 KB buffer is full, and process.exit() drops whatever is still queued — the tail of the
// output, FAIL lines and the total line included (Windows makes stdio pipes blocking, so it never showed there).
function exitFlushed(code) {
  process.stdout.write("", () => process.exit(code));
}
// Temp dirs: a crashed, killed or timed-out run — or, on Windows, a file a just-exited child or a virus scanner still
// held (rmSync threw EBUSY / EPERM; `force` only silences ENOENT) — left its temp folder behind, run after run. Every
// removal retries (maxRetries), and the parent sweeps its suite's OWN leftovers first: exactly the mkdtemp shape, a real
// directory, untouched for 2 h.
function rmTmpDir(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 15, retryDelay: 100 }); } catch {}
}
// 1.44: and the status-line cache entries the suites' CLI renders leave in the chains' temp base (cli/completion.js
// statusCacheFile — dev-spec-statusline-<16 hex>.json — and its render's temp twin, .json.<pid>.tmp): an entry is served at most
// STATUS_CACHE_TTL_MS (10 s) after its render, so one untouched for 2 h is no one's — the suites' or a real status line's. A
// regular file (lstat: never a link, never a folder), unlinked (never rm: it does not follow a link; another account's in a
// sticky /tmp is EPERM, kept). cli/tests/16-conventions-runner.js holds the name against statusCacheFile's own output.
// 1.45: and, by the same rule, the autopilot's session grants a killed run's hook rows leave (hooks/autopilot-hook.js — hook-utils
// sessionFlagFile("autopilot", …): dev-spec-autopilot-<16 hex>.flag — and its write's twin, .flag.<pid>.tmp): a live grant is rewritten
// at every stop it pushes or holds — but a run's grant may wait untouched through a usage limit: up to 6 h when the session was
// started with the launch line `run plan` prints (its cap, engine/autopilot.js WATCHDOG_WAIT_MS, 1.47), so an autopilot file goes
// only once untouched for AUTOPILOT_LEFTOVER_MS, 7 h: past that wait it ended long ago (removed, the autopilot ends silently — the
// safe side). 1.47 review 1, R1-RUN-07. A session started with CLAUDE_CODE_RETRY_WATCHDOG and no cap waits without limit: a runner
// started past 7 h into that wait removes its grant — a maintainer's own sessions only (review 2, R2-RUNFIX-04).
// 1.47: and the end notice an autopilot's end writes (sessionFlagFile("autopilot-end", …): dev-spec-autopilot-end-<16 hex>.flag, and
// its twin) — a notifier reads it at the session's turn end, and any prompt of the session removes it: one untouched for as long is
// no one's either.
const RE_STATUS_CACHE_LEFTOVER = /^dev-spec-statusline-[0-9a-f]{16}\.json(?:\.\d+\.tmp)?$/;
const RE_AUTOPILOT_LEFTOVER = /^dev-spec-autopilot(?:-end)?-[0-9a-f]{16}\.flag(?:\.\d+\.tmp)?$/;
const AUTOPILOT_LEFTOVER_MS = 7 * 3600 * 1000; // > the 6 h usage-limit wait the printed launch line caps (above)
function sweepStaleTmp(prefix, dir) {
  const base = dir || os.tmpdir();
  let names = [];
  try { names = fs.readdirSync(base); } catch { return; }
  const cutoff = Date.now() - 2 * 3600 * 1000, autopilotCutoff = Date.now() - AUTOPILOT_LEFTOVER_MS;
  const shape = new RegExp("^" + prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[A-Za-z0-9]{6}$");
  for (const n of names) {
    const p = path.join(base, n);
    const autopilot = RE_AUTOPILOT_LEFTOVER.test(n);
    if (RE_STATUS_CACHE_LEFTOVER.test(n) || autopilot) {
      try { const st = fs.lstatSync(p); if (st.isFile() && st.mtimeMs < (autopilot ? autopilotCutoff : cutoff)) fs.unlinkSync(p); } catch {}
      continue;
    }
    if (!shape.test(n)) continue;
    try { const st = fs.lstatSync(p); if (st.isDirectory() && !st.isSymbolicLink() && st.mtimeMs < cutoff) rmTmpDir(p); } catch {}
  }
}

// The temp root (1.30, review 8): a test never depends on WHERE the temp folder is. The shell's TMP / TEMP / TMPDIR may name a folder
// whose path says "dev-spec" (a partial payload's cwd then "named dev-spec" to the approval hook), lies inside a dev-spec project
// (a walk-up from a test's folder found ITS .specs/), holds a character a shell reads (a `cd "<tmp>/…"` a test writes broke on a
// `$`), or — on Windows — is so long that git, with no core.longpaths, could not reach a test repository's files (the pre-commit,
// worktree and eval-fixture tests failed under a 160-character TMP; a 99-character one passes). The runner
// takes the first base without such a problem — the shell's temp folder, else the OS user's default one (Windows: %LOCALAPPDATA%\Temp;
// elsewhere /tmp, /var/tmp) —, makes every chain's folder there and names the base its TMP / TEMP / TMPDIR (os.tmpdir() in a chain,
// and in what it starts, is the base: the harness's `tmp` and every test's temp files go there too). No deeper nesting than before:
// a temp path's length is what git's MAX_PATH tests feel. A chain started by hand (isolate()) does the same for itself.
const RE_TMP_NAMES_US = /dev-?spec|(?:^|[\\/])\.specs(?:[\\/]|$)/i;
const TMP_LONG_WIN = 100; // characters of a Windows temp base — git's paths stop at 260 without core.longpaths
function tmpBaseProblem(dir) {
  const abs = path.resolve(dir);
  if (RE_TMP_NAMES_US.test(abs)) return "names dev-spec";
  if (/[$`%!"'\s]/.test(abs.replace(/ /g, ""))) return "holds a character a shell reads ($ ` % ! a quote)"; // (a space is quoted everywhere)
  if (process.platform === "win32" && abs.length > TMP_LONG_WIN) return `is ${abs.length} characters long`;
  for (let d = abs; ; d = path.dirname(d)) {
    try { if (fs.statSync(path.join(d, ".specs")).isDirectory()) return `lies in a project with a .specs/ folder (${d})`; } catch {}
    if (path.dirname(d) === d) return null;
  }
}
// → { dir, problem (the shell's temp folder's, or null), fallback: none was free of one }
function neutralTmpBase() {
  const shell = os.tmpdir();
  const others = process.platform === "win32"
    ? [process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Temp"), path.join(os.homedir(), "AppData", "Local", "Temp")]
    : ["/tmp", "/var/tmp"];
  const problem = tmpBaseProblem(shell);
  for (const c of [shell, ...others].filter(Boolean)) {
    if (tmpBaseProblem(c)) continue;
    try { if (fs.statSync(c).isDirectory()) { fs.accessSync(c, fs.constants.W_OK); return { dir: c, problem }; } } catch {}
  }
  return { dir: shell, problem, fallback: true };
}
// A chain's environment for its temp folder: TMP / TEMP / TMPDIR (Windows reads TEMP then TMP; POSIX TMPDIR) all name it.
const tmpEnv = (dir) => ({ TMP: dir, TEMP: dir, TMPDIR: dir });
// env with tmpEnv(dir) in place of the shell's own — whatever case its names are in (Windows' are case-blind: a `Temp` left beside
// `TEMP` would give the child two values for one name)
const withTmpEnv = (env, dir) => ({ ...Object.fromEntries(Object.entries(env).filter(([k]) => !/^(?:TMP|TEMP|TMPDIR)$/i.test(k))), ...tmpEnv(dir) });

// Hermetic chains. A chain never sees the shell the suite was started from: the variables that steer the plugin — the
// project (SPEC_PROJECT_DIR, CLAUDE_PROJECT_DIR), the MCP server's switches (SPEC_MCP_*), Claude Code's plugin variables
// (CLAUDE_PLUGIN_*), the user defaults and knobs (every DEV_SPEC_* but DEV_SPEC_TEST_* — the suites' own: the chain, its folder,
// the shells to test) and the terminal width (COLUMNS) — are dropped, and its working folder is a fresh, empty temp folder. A test
// that starts the CLI, a hook or the server without naming a project finds none — never the maintainer's dogfood .specs/ at the
// repo root (git-ignored, meta.lang pt: tests that passed in a worktree failed after the merge), nor a DEV_SPEC_DEFAULT_LANG or a
// SPEC_PROJECT_DIR exported in the shell. A test that wants one of them sets it for the process it starts. 1.29: nor the
// maintainer's installed plugins — DEV_GUARDIAN_CLI is dropped and CLAUDE_CONFIG_DIR names an absent folder of the chain's own
// (isolate()): no dev-guardian plugin cache is found (init / spec_upgrade offer its gate on a machine that has one).
// 1.30 (review 8, ds-maint 6): nor Node's own steering variables — RE_NODE_ENV: NODE_OPTIONS (a `--require` / `--import` preload, a
// debugger's bootloader — a VS Code JavaScript Debug Terminal sets one —, --no-warnings, --trace-*: it reached every chain, server,
// hook and CLI process), NODE_COMPILE_CACHE / NODE_DISABLE_COMPILE_CACHE (where — whether — the facade's compile cache goes),
// NODE_DEBUG / NODE_DEBUG_NATIVE (stderr lines the stderr-empty checks would read), NODE_V8_COVERAGE, NODE_PATH,
// NODE_PRESERVE_SYMLINKS(_MAIN), NODE_NO_WARNINGS, NODE_PENDING_DEPRECATION and NODE_REDIRECT_WARNINGS — what a process loads, prints
// or writes. A test that wants one sets it for the process it starts (02-mcp-server.js's NODE_OPTIONS). DEV_SPEC_TEST_KEEP_NODE_ENV=1
// keeps them: a run that WANTS them in every chain (NODE_V8_COVERAGE for a coverage run, a profiler's preload).
// 1.32.1: nor git's repository variables — RE_GIT_ENV, the list `git rev-parse --local-env-vars` prints (GIT_DIR, GIT_WORK_TREE,
// GIT_INDEX_FILE, GIT_COMMON_DIR…; before git 2.40 also GIT_INTERNAL_SUPER_PREFIX, before 2.21 GIT_SUPER_PREFIX — Debian
// bookworm's git 2.39 in the Docker matrix). git exports them to its hooks (a pre-push hook running the suites) and `git rebase
// --exec` to its command: a test's `git init` / `git commit` in a temp repo of its own then acted on the repository the suite
// was started from. A test that wants one sets it for the process it starts.
// 1.54: nor the Claude Code session the suite runs in — CLAUDECODE and CLAUDE_CODE_SESSION_ID, which the engine's write journal
// records (engine/files.js journalWrite): a chain run from Claude Code's shell journaled that session's id, one run from a terminal
// none. A test that wants them sets them for the process it starts (10-guards-after-check.js).
const RE_HOST_ENV = /^(?:SPEC_PROJECT_DIR|SPEC_MCP_\w*|CLAUDE_PROJECT_DIR|CLAUDE_PLUGIN_\w*|CLAUDE_CONFIG_DIR|CLAUDECODE|CLAUDE_CODE_SESSION_ID|DEV_GUARDIAN_CLI|DEV_SPEC_(?!TEST_)\w*|COLUMNS)$/i;
const RE_NODE_ENV = /^NODE_(?:OPTIONS|COMPILE_CACHE|DISABLE_COMPILE_CACHE|DEBUG|DEBUG_NATIVE|V8_COVERAGE|PATH|PRESERVE_SYMLINKS(?:_MAIN)?|NO_WARNINGS|PENDING_DEPRECATION|REDIRECT_WARNINGS)$/i;
const RE_GIT_ENV = /^GIT_(?:ALTERNATE_OBJECT_DIRECTORIES|CONFIG|CONFIG_PARAMETERS|CONFIG_COUNT|OBJECT_DIRECTORY|DIR|WORK_TREE|IMPLICIT_WORK_TREE|GRAFT_FILE|INDEX_FILE|NO_REPLACE_OBJECTS|REPLACE_REF_BASE|PREFIX|SHALLOW_FILE|COMMON_DIR|(?:INTERNAL_)?SUPER_PREFIX)$/i;
const KEEP_NODE_ENV = "DEV_SPEC_TEST_KEEP_NODE_ENV";
const keepNodeEnv = () => /^(?:1|true|yes|on)$/i.test(String(process.env[KEEP_NODE_ENV] || "").trim());
const hostEnvKey = (k) => RE_HOST_ENV.test(k) || RE_GIT_ENV.test(k) || (RE_NODE_ENV.test(k) && !keepNodeEnv());
// 1.42 (perf-4): the PARENT's own knobs — read by runParent alone, never by a chain: DEV_SPEC_TEST_TIMES_ROOT, the folder that keys the
// times file in place of the checkout's root (the local pre-push hook sets it to the pushing checkout, so its fresh temp worktree
// orders its run by that checkout's times: every chain weighed Infinity there, file order). A chain never sees it — runChain's env
// and isolate() (a chain started by hand) drop it, in any case spelling —: the runner's own test runs a fake suite from inside a chain,
// and its per-checkout rows would read the hook's folder. Its own predicate: not one of the host's steering variables (hostEnvKey).
const TIMES_ROOT_ENV = "DEV_SPEC_TEST_TIMES_ROOT";
const RE_PARENT_ONLY_ENV = /^DEV_SPEC_TEST_TIMES_ROOT$/i;
const parentOnlyKey = (k) => RE_PARENT_ONLY_ENV.test(k);
const chainDropsKey = (k) => hostEnvKey(k) || parentOnlyKey(k);
// env without the host's steering variables nor the parent's own knobs (a new object; `env` untouched).
function hermeticEnv(env) {
  const out = {};
  for (const [k, v] of Object.entries(env)) if (!chainDropsKey(k)) out[k] = v;
  return out;
}
const samePath = (a, b) => {
  const norm = (p) => { let r = path.resolve(p); try { r = fs.realpathSync.native(r); } catch {} return process.platform === "win32" ? r.toLowerCase() : r; };
  return norm(a) === norm(b);
};
// This process, made hermetic: the host's steering variables leave process.env and — unless the runner already started it in
// its own folder (CWD_ENV names the working folder) — it moves into a fresh temp folder of its own (`prefix` + 6 characters,
// the shape sweepStaleTmp removes when a killed run left it), removed when it exits. Idempotent. The runner's child calls it
// before it loads a test file; the harnesses call it first thing too, so a harness loaded any other way (a chain started by
// hand: DEV_SPEC_TEST_CHAIN=<file> node mcp/test.js) is just as isolated — its folder made on a neutral temp base and named its
// TMP / TEMP / TMPDIR, as the runner does (neutralTmpBase). → the working folder.
function isolate(prefix) {
  for (const k of Object.keys(process.env)) if (chainDropsKey(k)) delete process.env[k];
  process.env.BROWSER = "none"; // 1.64: no test ever opens a page in the user's browser (cli/browser.js openUrl)
  const given = process.env[CWD_ENV];
  // Claude Code's config folder (its plugin cache): one that does not exist, inside the chain's own folder
  if (given && samePath(given, process.cwd())) { process.env.CLAUDE_CONFIG_DIR = path.join(process.cwd(), "no-claude-config"); return process.cwd(); }
  const base = neutralTmpBase().dir;
  const dir = fs.mkdtempSync(path.join(base, prefix || "test-chain-"));
  process.chdir(dir);
  Object.assign(process.env, tmpEnv(base));
  process.env[CWD_ENV] = dir;
  process.env.CLAUDE_CONFIG_DIR = path.join(dir, "no-claude-config");
  process.on("exit", () => { try { process.chdir(base); } catch {} rmTmpDir(dir); }); // a folder can't go while it is the cwd
  return dir;
}

// Start order: the longest chains first — by the files' times in the previous run (the times file; a file never timed counts as
// the longest) — so the critical path starts at once. The output still comes in file order. Best effort: an unreadable or
// unwritable times file only changes the order.
// The times file is the CHECKOUT's (1.30, review 8 — ds-maint 14): <tmp>/dev-spec-test-times-<key>-<10 hex of the root's path>.json.
// It was <tmp>/dev-spec-test-times-<key>.json, one per machine: every worktree merged its times into it (a worktree's renamed or
// split files ordered another's run), and nothing ever left it (29 entries of files 1.27 renamed). Each write keeps only the
// suite's current files — a renamed, merged or deleted file's entry goes with the next run, --only's too.
function timesFile(key, root) {
  let r = path.resolve(root || ".");
  try { r = fs.realpathSync.native(r); } catch {}
  if (process.platform === "win32" || process.platform === "darwin") r = r.toLowerCase(); // case-blind file systems: one checkout, one file
  const id = require("crypto").createHash("sha1").update(r).digest("hex").slice(0, 10);
  return path.join(os.tmpdir(), `dev-spec-test-times-${key}-${id}.json`);
}
function readTimes(file) {
  try {
    const t = JSON.parse(fs.readFileSync(file, "utf8"));
    return t && typeof t === "object" && !Array.isArray(t) ? t : {};
  } catch { return {}; }
}
// `stems`: the suite's files now — an entry of any other (renamed, merged, deleted) is dropped.
function writeTimes(file, stats, stems) {
  const f = file, part = `${f}.${process.pid}.tmp`;
  try {
    const keep = new Set(stems);
    const t = Object.fromEntries(Object.entries(readTimes(f)).filter(([stem, ms]) => keep.has(stem) && typeof ms === "number"));
    for (const s of stats) t[s.stem] = s.ms;
    fs.writeFileSync(part, JSON.stringify(t, null, 1));
    fs.renameSync(part, f);
  } catch {
    try { fs.unlinkSync(part); } catch {} // a refused rename (EPERM: the file held open, a folder of that name) leaves no .tmp
  }
}

// One test file (its name in dir) → its entry { stem, nn, name, file, deps, handshake, head }; the file is required.
function loadFile(dir, f) {
  const [, nn, name] = f.match(RE_TEST_FILE);
  const file = path.join(dir, f);
  const mod = require(file);
  if (typeof mod.run !== "function") throw new Error(`${f}: exports no run(ctx) function`);
  const deps = mod.deps == null ? [] : mod.deps;
  if (!Array.isArray(deps) || deps.some((d) => typeof d !== "string")) throw new Error(`${f}: deps must be a list of file names`);
  const head = ((fs.readFileSync(file, "utf8").match(/^\/\/ (.+)$/m) || [])[1] || "").trim();
  return { stem: f.slice(0, -3), nn, name, file, deps, handshake: mod.handshake === true, head };
}
// The suite's files, in name order (loadFile's entries). A malformed deps list, a dependency naming no file or a dependency
// cycle is an error — the suite can't be scheduled.
function loadFiles(dir) {
  const stemOrder = (a, b) => (a.slice(0, -3) < b.slice(0, -3) ? -1 : 1); // by stem: 04-tracks before 04-tracks-builtin
  const files = fs.readdirSync(dir).filter((f) => RE_TEST_FILE.test(f)).sort(stemOrder).map((f) => loadFile(dir, f));
  const byStem = new Map(files.map((f) => [f.stem, f]));
  for (const f of files) {
    for (const d of f.deps) if (!byStem.has(d)) throw new Error(`${f.stem}: needs '${d}', which is no file of ${dir}`);
  }
  const state = new Map();
  const visit = (f, trail) => {
    if (state.get(f.stem) === "done") return;
    if (state.get(f.stem) === "open") throw new Error(`dependency cycle: ${trail.concat(f.stem).join(" → ")}`);
    state.set(f.stem, "open");
    for (const d of f.deps) visit(byStem.get(d), trail.concat(f.stem));
    state.set(f.stem, "done");
  };
  files.forEach((f) => visit(f, []));
  return files;
}

// A token names: a FILE by its full stem (17-docs — that file only; with no file of that exact stem, the files it
// prefixes: 06-gates → 06-gates-approve, 06-gates-planning…), an AREA by its number (04) or by a name or name prefix
// (tracks → 04-tracks and 04-tracks-builtin; docs → 17-docs and 17-docs-evals). A path or a .js suffix is accepted.
function matchesToken(f, token, files) {
  const t = path.basename(token.trim()).replace(/\.js$/, "").toLowerCase();
  if (!t) return false;
  if (/^\d\d$/.test(t)) return f.nn === t;
  if (/^\d\d-/.test(t)) return files.some((g) => g.stem === t) ? f.stem === t : f.stem.startsWith(t + "-");
  return f.name === t || f.name.startsWith(t + "-");
}

// The files to run: the selection plus, transitively, the files each needs. → { run: [files], pulled: [{stem, by}] }
function selectFiles(files, tokens) {
  if (!tokens.length) return { run: files, pulled: [], unknown: [] };
  const byStem = new Map(files.map((f) => [f.stem, f]));
  const unknown = tokens.filter((t) => !files.some((f) => matchesToken(f, t, files)));
  const chosen = new Set(files.filter((f) => tokens.some((t) => matchesToken(f, t, files))).map((f) => f.stem));
  const pulled = [];
  const add = (f) => {
    for (const d of f.deps) {
      if (!chosen.has(d)) { chosen.add(d); pulled.push({ stem: d, by: f.stem }); }
      add(byStem.get(d));
    }
  };
  files.filter((f) => chosen.has(f.stem)).forEach(add);
  return { run: files.filter((f) => chosen.has(f.stem)), pulled, unknown };
}

// Chains: a file and every file it needs (either way) run in one process, the needed ones first (then name order).
// Chains are listed in the order of their first file.
function buildChains(files) {
  const idx = new Map(files.map((f, i) => [f.stem, i]));
  const parent = files.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  files.forEach((f, i) => f.deps.forEach((d) => { if (idx.has(d)) parent[find(i)] = find(idx.get(d)); }));
  const groups = new Map();
  files.forEach((f, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(f); });
  return [...groups.values()].map((group) => {
    const order = [];
    const seen = new Set();
    const byStem = new Map(group.map((f) => [f.stem, f]));
    const visit = (f) => { if (seen.has(f.stem)) return; seen.add(f.stem); f.deps.forEach((d) => byStem.has(d) && visit(byStem.get(d))); order.push(f); };
    group.forEach(visit);
    return order;
  }).sort((a, b) => Math.min(...a.map((f) => idx.get(f.stem))) - Math.min(...b.map((f) => idx.get(f.stem))));
}

function parseArgs(argv, usage) {
  const o = { only: [], list: false, times: false, jobs: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = a.includes("=") ? a.slice(a.indexOf("=") + 1) : argv[++i];
      if (v == null || v === "" || v.startsWith("--")) usageError(`${a.split("=")[0]} needs a value`, usage);
      return v;
    };
    if (a === "--help" || a === "-h") { console.log(usage); exitFlushed(0); return null; }
    else if (a === "--only" || a.startsWith("--only=")) {
      const v = val(), tokens = v.split(",").map((t) => t.trim()).filter(Boolean);
      if (!tokens.length) usageError(`--only needs a file, an area or NN (got '${v}')`, usage); // `--only ,` never means "all"
      o.only.push(...tokens);
    }
    else if (a === "--list") o.list = true;
    else if (a === "--times") o.times = true;
    else if (a === "--jobs" || a.startsWith("--jobs=")) {
      const n = val();
      if (!/^[1-9]\d*$/.test(n)) usageError(`--jobs needs a whole number >= 1 (got '${n}')`, usage);
      o.jobs = +n;
    } else usageError(`unknown argument '${a}'`, usage);
  }
  return o;
}
function usageError(msg, usage) {
  console.error(`${msg}\n\n${usage}`);
  process.exit(2);
}

const secs = (ms) => (ms / 1000).toFixed(1) + " s";
// The longest a chain may run: the slowest takes ~1 min idle, a few under load or on a slow mount — 30 min means hung.
// DEV_SPEC_TEST_CHAIN_TIMEOUT_S overrides it (seconds — the runner's own test uses a few).
const CHAIN_TIMEOUT_MS = (/^[1-9]\d*$/.test(String(process.env.DEV_SPEC_TEST_CHAIN_TIMEOUT_S || "")) ? +process.env.DEV_SPEC_TEST_CHAIN_TIMEOUT_S : 1800) * 1000;
// Kill a chain and what it started: on Windows a process's children outlive it (taskkill /T takes the tree); elsewhere SIGKILL.
function killTree(kid) {
  try {
    if (process.platform === "win32" && kid.pid) spawnSync("taskkill", ["/pid", String(kid.pid), "/T", "/F"], { stdio: "ignore", timeout: 30000 });
    else kid.kill("SIGKILL");
  } catch { try { kid.kill(); } catch {} }
}

// The parent: select, schedule, print. `opts`: { suite, dir, entry, tmpPrefix }.
function runParent(opts) {
  const repoPath = (p) => path.relative(opts.root, p).split(path.sep).join("/");
  const rel = repoPath(opts.entry);
  const usage = `usage: node ${rel} [--only <file|area|NN>[,…]]... [--list] [--times] [--jobs <n>]

Runs the ${opts.suite} test files (${repoPath(opts.dir)}/NN-<area>[-<topic>].js).
  --only <x>   only these files: a file by its full name (17-docs), an area by its number (06) or name (gates, tracks)
               — plus the files they need (comma-separated or repeated)
  --list       the files, their areas and what each needs; runs nothing
  --times      print every file's time and assertion count at the end
  --jobs <n>   at most n processes at once (default: one per CPU)
Exit: 0 all passed · 1 an assertion failed or a process died · 2 a usage error.`;
  const o = parseArgs(process.argv.slice(2), usage);
  if (!o) return;
  let files;
  try { files = loadFiles(opts.dir); } catch (e) { console.error(`${opts.suite} tests: ${e.message}`); process.exit(2); }

  if (o.list) {
    const w = Math.max(...files.map((f) => f.stem.length));
    console.log(`${files.length} files in ${repoPath(opts.dir)}/ (run some: node ${rel} --only <file|area|NN>):`);
    for (const f of files) {
      console.log(`  ${f.stem.padEnd(w)}  ${f.head}${f.deps.length ? `  [needs ${f.deps.join(", ")}]` : ""}${f.handshake ? "  [counts the handshake]" : ""}`);
    }
    return exitFlushed(0);
  }

  const sel = selectFiles(files, o.only);
  if (sel.unknown.length) usageError(`no test file or area matches ${sel.unknown.map((t) => `'${t}'`).join(", ")} — see --list`, usage);
  const chains = buildChains(sel.run);
  if (o.only.length) {
    console.log(`# ${sel.run.length} of ${files.length} files: ${sel.run.map((f) => f.stem).join(", ")}` +
      (sel.pulled.length ? ` (${sel.pulled.map((p) => `${p.stem}, needed by ${p.by}`).join("; ")})` : ""));
  }
  // the chains' temp base (neutralTmpBase): each chain's folder is made there, and it is the chain's TMP / TEMP / TMPDIR
  const base = neutralTmpBase();
  if (base.problem) {
    console.log(`# temp: the shell's ${os.tmpdir()} ${base.problem} — ` +
      (base.fallback ? "no neutral temp folder was found: tests that read their paths may fail" : `the chains' temp folder is ${base.dir}`));
  }
  sweepStaleTmp(opts.tmpPrefix, base.dir);

  const t0 = Date.now();
  // out: stdout and stderr as they came (what is printed) · stdout alone: where the total is read — a Node warning a chain
  // writes to stderr after its total line never voids the count.
  // Every chain is hermetic (isolate() above): the host's steering variables dropped, a fresh empty temp folder as its
  // working folder (removed once it closed).
  // A loaded machine: spawn() THROWS when the OS refuses a process (spawn UNKNOWN / EAGAIN — memory or handle pressure),
  // and that crashed the whole run, every other chain's output lost (it is printed at the end); now it is tried once more a
  // second later, then the chain fails. A chain still running after CHAIN_TIMEOUT_MS (a hung child — a CLI process that never
  // exits) is killed with its process tree and fails ("without a clean total"), so the suite never hangs.
  const runChain = (chain) => new Promise((resolve) => {
    let out = "", stdout = "", cwd = null, watchdog = null, settled = false;
    const started = Date.now();
    const name = chain.map((f) => f.stem).join(" + ");
    const done = (r) => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      if (cwd) rmTmpDir(cwd);
      resolve({ chain, ms: Date.now() - started, ...r });
    };
    const start = (attempt) => {
      let kid;
      try {
        cwd = cwd || fs.mkdtempSync(path.join(base.dir, opts.tmpPrefix || "test-chain-"));
        const env = { ...withTmpEnv(hermeticEnv(process.env), base.dir), [CHAIN_ENV]: chain.map((f) => f.stem).join(","), [CWD_ENV]: cwd };
        kid = spawn(process.execPath, [opts.entry], { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
      } catch (e) {
        if (attempt === 0) return void setTimeout(() => start(1), 1000);
        return done({ out: `# ${name}: could not start its process (twice): ${e.message}\n`, stdout: "", code: 1 });
      }
      watchdog = setTimeout(() => {
        out += `\n# ${name}: still running after ${secs(CHAIN_TIMEOUT_MS)} — killed with its child processes (a hung process?)\n`;
        killTree(kid);
      }, CHAIN_TIMEOUT_MS);
      kid.stdout.on("data", (d) => { out += d; stdout += d; });
      kid.stderr.on("data", (d) => (out += d));
      kid.on("error", (e) => done({ out: out + "\n" + e.message, stdout, code: 1 }));
      kid.on("close", (code) => done({ out, stdout, code }));
    };
    start(0);
  });
  // At most one process per CPU at a time (each MCP chain also runs its own server), the longest chains first; results
  // keep the chain order.
  const all = new Array(chains.length);
  // (1.42, perf-4: a non-blank DEV_SPEC_TEST_TIMES_ROOT keys the file in place of this checkout's root — the parent alone reads it)
  const timesRoot = String(process.env[TIMES_ROOT_ENV] || "").trim();
  const TIMES = timesFile(opts.key, timesRoot || opts.root);
  const times = readTimes(TIMES);
  const weight = (chain) => chain.reduce((s, f) => s + (typeof times[f.stem] === "number" ? times[f.stem] : Infinity), 0);
  const order = chains.map((c, i) => [weight(c), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => i);
  let nextIdx = 0;
  const jobs = o.jobs || Math.max(2, Math.min(chains.length, os.cpus().length || 2));
  const worker = () => (nextIdx >= order.length ? Promise.resolve() : ((i) => runChain(chains[i]).then((r) => { all[i] = r; return worker(); }))(order[nextIdx++]));
  Promise.all(Array.from({ length: Math.min(jobs, chains.length) }, worker)).then(() => {
    let passed = 0, failed = 0;
    const stats = [];
    for (const r of all) {
      const m = r.stdout.match(RE_TOTAL);
      for (const s of r.out.matchAll(RE_FILE_STATS)) stats.push({ stem: s[1], passed: +s[2], failed: +s[3], ms: +s[4], skipped: +(s[5] || 0) });
      let shown = r.out.replace(RE_FILE_STATS, "");
      const at = m ? shown.lastIndexOf(m[0].trimEnd()) : -1; // the chain's total line leaves (whatever stderr wrote after it stays)
      if (at >= 0) shown = shown.slice(0, at) + "\n" + shown.slice(at + m[0].trimEnd().length).replace(/^[ \t]*\r?\n/, "");
      process.stdout.write(shown);
      if (m) { passed += +m[1]; failed += +m[2]; }
      // A chain that died (or never printed its total) fails the suite — never let it drain to exit 0.
      if (!m || (r.code !== 0 && +m[2] === 0)) {
        failed++;
        console.log(`  FAIL - ${r.chain.map((f) => f.stem).join(" + ")} exited with code ${r.code} without a clean total`);
      }
    }
    const slow = all.slice().sort((a, b) => b.ms - a.ms)[0];
    console.log(`\n# ${sel.run.length} file(s) in ${chains.length} process(es), ${secs(Date.now() - t0)}` +
      (slow ? ` — slowest: ${slow.chain.map((f) => f.stem).join(" + ")} ${secs(slow.ms)}` : ""));
    // 1.42: the skips (skip() — a check that could not run here), apart from the passes: only when there are some, in file
    // order. The LAST line stays the total (RE_TOTAL, test-docker.js, release-counts.js); test-docker.js counts the `  skip - `
    // lines themselves.
    const fileAt = new Map(sel.run.map((f, i) => [f.stem, i]));
    const skips = stats.filter((s) => s.skipped > 0).sort((a, b) => fileAt.get(a.stem) - fileAt.get(b.stem));
    if (skips.length) {
      console.log(`# ${skips.reduce((n, s) => n + s.skipped, 0)} skipped in ${skips.length} file(s): ${skips.map((s) => `${s.stem} ${s.skipped}`).join(", ")}`);
    }
    if (o.times) {
      const w = Math.max(...stats.map((s) => s.stem.length), 4);
      for (const s of stats.sort((a, b) => b.ms - a.ms)) console.log(`#   ${s.stem.padEnd(w)}  ${String(s.passed).padStart(4)} passed  ${String(s.failed).padStart(3)} failed  ${secs(s.ms).padStart(7)}`);
    }
    writeTimes(TIMES, stats, files.map((f) => f.stem));
    console.log(`\n${passed} passed, ${failed} failed`);
    exitFlushed(failed ? 1 : 0);
  });
}

// Before the total: let what a forgotten await left behind run while it can still be counted — one macrotask, then, while
// a timer is pending (an MCP rpc keeps its 15 s reply timer until the reply comes; a setTimeout), up to SETTLE_MAX_MS more.
// A clean chain has none and waits for nothing. process.getActiveResourcesInfo() lists ref'd timers only (Node ≥ 17.3).
const SETTLE_MAX_MS = 3000;
async function settle() {
  const t0 = Date.now();
  await new Promise((resolve) => setImmediate(resolve));
  const pending = () => typeof process.getActiveResourcesInfo === "function" &&
    process.getActiveResourcesInfo().some((r) => r === "Timeout" || r === "Immediate");
  while (pending() && Date.now() - t0 < SETTLE_MAX_MS) await new Promise((resolve) => setTimeout(resolve, 10));
}

// The assertion helpers every file receives beside `ok`, built on ITS ok (one call = one assertion, so the totals stay
// comparable; a late one is a late assertion like any ok). A FAIL says what failed, not only that something did:
//   all(label, conds)   ONE assertion over many conditions — `{ name: condition, … }` (the names are the keys) or
//                       `[() => cond, …]` (each thunk's source is its name). A function is called (lazily, in order) and a
//                       throw counts as false with its message — so a condition guarded by an earlier one (`r && r.ok` →
//                       `() => r.ok`) never aborts the file; a promise is false (await it first). Every condition is
//                       evaluated — no short circuit — and the FAIL line is followed by one `false: <name>` line per false one.
//   eq(actual, expected, label)   deep equality through JSON (as `js(a) === js(b)` — key order counts); a FAIL is followed by
//                       the FIRST difference: its path ($.features[2].name), what was found and what was expected.
//   remeasure(measure, holds)   no assertion: a timing-bound check's sample, measured once more on a miss (below).
//   fsCalls(under, fn)  no assertion: the fs calls fn() makes under a folder, counted — for a count-bound check (below).
// Prefer all() over `ok(a && b && …)` beyond ~4 conditions (docs/maintainers/testing.md → Adding a test).
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const thunkSource = (fn) => String(fn).replace(/^\s*(?:async\s*)?\(\s*\)\s*=>\s*/, "").replace(/\s+/g, " ").trim();
const show = (v) => (v === undefined ? "undefined" : clip(JSON.stringify(v), 160));
const kindOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
// The first difference between two JSON values (already through JSON) → "at <path>: …", or null when they are the same text.
function firstDiff(a, b, at) {
  if (JSON.stringify(a) === JSON.stringify(b)) return null;
  const ka = kindOf(a), kb = kindOf(b);
  if (ka !== kb) return `at ${at}: got ${ka} ${show(a)} — expected ${kb} ${show(b)}`;
  if (ka === "array") {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (i >= a.length) return `at ${at}[${i}]: missing (got ${a.length} item(s), expected ${b.length}) — expected ${show(b[i])}`;
      if (i >= b.length) return `at ${at}[${i}]: unexpected extra item (got ${a.length}, expected ${b.length}): ${show(a[i])}`;
      const d = firstDiff(a[i], b[i], `${at}[${i}]`);
      if (d) return d;
    }
  } else if (ka === "object") {
    const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? `${at}.${k}` : `${at}[${JSON.stringify(k)}]`);
    for (const k of Object.keys(b)) if (!Object.prototype.hasOwnProperty.call(a, k)) return `at ${key(k)}: missing — expected ${show(b[k])}`;
    for (const k of Object.keys(a)) if (!Object.prototype.hasOwnProperty.call(b, k)) return `at ${key(k)}: unexpected key — got ${show(a[k])}`;
    for (const k of Object.keys(b)) { const d = firstDiff(a[k], b[k], key(k)); if (d) return d; }
    return `at ${at}: the same keys in another order — got ${show(Object.keys(a))}, expected ${show(Object.keys(b))}`;
  } else if (ka === "string") {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    const around = (s) => (i > 30 ? "…" : "") + JSON.stringify(s.slice(Math.max(0, i - 30), i + 60)) + (s.length > i + 60 ? "…" : "");
    return `at ${at} (character ${i}): got ${around(a)} — expected ${around(b)}`;
  }
  return `at ${at}: got ${show(a)} — expected ${show(b)}`;
}
function assertHelpers(ok) {
  const all = (label, conds) => {
    const entries = Array.isArray(conds) ? conds.map((c, i) => [typeof c === "function" ? thunkSource(c) : `#${i + 1}`, c])
      : conds && typeof conds === "object" ? Object.entries(conds) : [];
    if (!entries.length) { ok(false, `${label}\n      all(): no condition given`); return false; }
    const bad = [];
    for (const [name, c] of entries) {
      let v;
      try { v = typeof c === "function" ? c() : c; } catch (e) { bad.push(`${name} (threw: ${clip(String((e && e.message) || e), 160)})`); continue; }
      if (v && typeof v.then === "function") bad.push(`${name} (a promise — await it first)`);
      else if (!v) bad.push(name);
    }
    ok(!bad.length, bad.length ? `${label}\n${bad.map((n) => `      false: ${clip(n, 400)}`).join("\n")}` : label);
    return !bad.length;
  };
  const eq = (actual, expected, label) => {
    const through = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
    let d;
    try { d = firstDiff(through(actual), through(expected), "$"); } catch (e) { d = `not comparable through JSON: ${clip(String((e && e.message) || e), 160)}`; }
    ok(!d, d ? `${label}\n      ${d}` : label);
    return !d;
  };
  return { all, eq, remeasure, fsCalls };
}
// fsCalls(under, fn) — for a COUNT-bound check (1.40: the same work on both sides is a count, never a time — a ratio of two
// timings flaked under load where the count is exact): runs fn() with every fs.*Sync function and fs.realpathSync.native
// wrapped (the engine calls `.native` — a wrap without it leaves the engine none: its walk throws and counts nothing) and
// DEV_SPEC_TEST_AHEAD=off (the read-ahead pool's workers read unseen — with it on, 32 of 400 opens showed), restores all of
// them, and returns { <name>: n } — the calls whose first argument is a string path starting with `under` as the engine
// passes it (a folder with its trailing separator — a call the engine makes through the realpath of an aliased folder, Windows'
// 8.3 `FIXTUR~1`, is not under it: never pin a difference that depends on one). fn must be SYNCHRONOUS: one that returns a promise throws (restored at
// its first await, it would count nothing). In-process calls only — never the MCP server's (another process), a spawned CLI's
// or a hook's; a Buffer / URL / fd argument is not counted (readSync(fd): its openSync is). Assert equalities or differences
// with a non-zero side, never a pinned total (the totals differ by platform).
function fsCalls(under, fn) {
  const counts = {}, saved = [], ahead = process.env.DEV_SPEC_TEST_AHEAD;
  const spy = (orig, name) => function (p, ...rest) {
    if (typeof p === "string" && p.startsWith(under)) counts[name] = (counts[name] || 0) + 1;
    return orig.call(this, p, ...rest);
  };
  try {
    for (const key of Object.keys(fs)) {
      const orig = fs[key];
      if (!/Sync$/.test(key) || typeof orig !== "function") continue;
      const w = spy(orig, key);
      if (typeof orig.native === "function") w.native = spy(orig.native, key + ".native");
      saved.push([key, orig]);
      fs[key] = w;
    }
    process.env.DEV_SPEC_TEST_AHEAD = "off";
    const r = fn();
    if (r && typeof r.then === "function") throw new Error("fsCalls: fn returned a promise — it must be synchronous (an async fn counts nothing)");
    return counts;
  } finally {
    for (const [key, orig] of saved) fs[key] = orig;
    if (ahead === undefined) delete process.env.DEV_SPEC_TEST_AHEAD; else process.env.DEV_SPEC_TEST_AHEAD = ahead;
  }
}
// remeasure(measure, holds, tries = 2) — for a timing-bound check (not an assertion): measure() → a sample (the times and
// whatever the check reads), holds(sample) → whether its time bound holds. On a miss it measures again (up to `tries` samples)
// and returns the last one — a passing retry, or the last miss. A load spike on a shared machine fails one sample, not two; a
// real regression (the linear scan gone quadratic, a wait come back) fails them all. Measure the baseline INSIDE measure()
// when the bound is relative, so a retry re-measures both. sample.tries says how many it took.
function remeasure(measure, holds, tries = 2) {
  let s, n = 0;
  do { s = measure(); n++; } while (n < tries && !holds(s));
  if (s && typeof s === "object") { try { Object.defineProperty(s, "tries", { value: n, enumerable: false, configurable: true }); } catch {} }
  return s;
}

// A child: run the files of one chain, in order, in this process. `setup(files)` → { ctx, counts(), fail(label), end() } —
// the suite's harness (its server, its temp dir, its helpers); the runner reports each file, then hands over to end(),
// which prints the total line and exits.
// Each file gets its own `ok`: one it calls after its run() has resolved (a forgotten await — an rpc's .then, a timer, a
// child's callback) is a FAIL labelled with the file ("late assertion"), whenever it fires — during a later file, while the
// chain settles, or after end() printed the total (the total is printed again, so the last line stays the count). Before,
// such an assertion passed silently into another file's count, or was dropped: the CLI harness exits at once, the MCP
// harness's total stopped being the last line ("without a clean total").
// 1.42: and its own `skip(label, why)` — a check that cannot run here (no git, no pwsh, links not creatable). A skip is neither a
// pass nor a fail: a `  skip - <label> (<why>)` line, counted on the file's `#file` line (its 5th field) and summed by the parent
// apart from the total. It was `ok(true, "… skipped")`, a pass: a Linux container's total held the PowerShell and Windows-only
// checks it never ran. A skip after run() resolved is a late assertion, like a late ok.
async function runChildChain(opts) {
  isolate(opts.tmpPrefix); // before any test file or harness loads (a no-op in the folder the runner started it in)
  const stems = String(process.env[CHAIN_ENV]).split(",").filter(Boolean);
  // only the chain's own files (1.30, review 8 — ds-maint 2): requiring every file of the suite to find them cost each chain
  // ~0.25 s (MCP) / ~0.1 s (CLI); the parent has checked the deps
  const names = new Set(fs.readdirSync(opts.dir).filter((f) => RE_TEST_FILE.test(f)));
  const chain = stems.map((s) => (names.has(s + ".js") ? loadFile(opts.dir, s + ".js") : null));
  if (chain.some((f) => !f)) {
    console.log(`unknown test file in ${CHAIN_ENV}='${process.env[CHAIN_ENV]}'\n\n0 passed, 1 failed`);
    return exitFlushed(1);
  }
  const h = await opts.setup(chain);
  let ended = false;
  const late = (f, label) => {
    h.fail(`late assertion from ${f.stem} — it ran after the file's run() had resolved (a missing await?): ${label}`);
    if (ended) { const c = h.counts(); console.log(`\n${c.pass} passed, ${c.fail} failed`); }
  };
  for (const f of chain) {
    console.log(`# ${f.stem}`);
    const before = h.counts();
    const t0 = Date.now();
    let open = true, skipped = 0;
    const ok = (cond, label) => (open ? h.ctx.ok(cond, label) : late(f, label));
    const skip = (label, why) => (open ? (skipped++, console.log("  skip - " + label + (why ? " (" + why + ")" : ""))) : late(f, label + " (a skip)"));
    try {
      const left = await require(f.file).run({ ...h.ctx, ok, skip, ...assertHelpers(ok) });
      if (left && typeof left === "object") Object.assign(h.ctx, left); // values for the files that need this one
    } catch (e) {
      h.fail(`${f.stem} threw: ${(e && e.stack) || e}`);
    }
    open = false;
    const after = h.counts();
    console.log(`#file ${f.stem} ${after.pass - before.pass} ${after.fail - before.fail} ${Date.now() - t0} ${skipped}`);
  }
  await settle();
  ended = true;
  h.end();
}

// The suite entry (mcp/test.js, cli/test-cli.js) calls main(); it is the parent, or — with CHAIN_ENV set — one chain.
function main(opts) {
  if (process.env[CHAIN_ENV]) return runChildChain(opts);
  return runParent(opts);
}

module.exports = { main, exitFlushed, rmTmpDir, sweepStaleTmp, RE_STATUS_CACHE_LEFTOVER, RE_AUTOPILOT_LEFTOVER, loadFiles, selectFiles, buildChains, matchesToken, isolate, hermeticEnv,
  assertHelpers, firstDiff, remeasure, neutralTmpBase, tmpBaseProblem, CHAIN_ENV, CWD_ENV, RE_HOST_ENV, RE_NODE_ENV, RE_GIT_ENV, KEEP_NODE_ENV, RE_TEST_FILE, RE_TOTAL, CHAIN_TIMEOUT_MS,
  timesFile, TIMES_ROOT_ENV };
