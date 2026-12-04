"use strict";

/**
 * The CLI suite's harness. cli/test-cli.js (the runner — scripts/test-runner.js) starts one child process per test file
 * (a chain, when a file needs another); the child requires this module and hands every file the same context:
 *
 *   ok(cond, label)   one assertion — "  ok   - <label>" / "  FAIL - <label>"
 *   all(label, conds) · eq(actual, expected, label)   one assertion each: all() over many conditions ({ name: cond } or
 *                     [() => cond, …] — a FAIL names the false ones), eq() a JSON deep equality (a FAIL shows the first
 *                     difference) — scripts/test-runner.js assertHelpers; prefer all() beyond ~4 conditions ·
 *                     remeasure(measure, holds): a timing-bound check's sample, measured once more on a miss ·
 *                     fsCalls(under, fn): the fs calls a synchronous fn makes under a folder, counted
 *   run(args)         one `node cli/dev-spec.js <args>` → { out: stdout + stderr, code } — its default project is `tmp`
 *                     (SPEC_PROJECT_DIR); a file makes its own projects under it (--project path.join(tmp, "…"))
 *   runIn(args, o)    the same call IN THIS PROCESS (1.27: cli/main.js main, no process start — ~100× cheaper), the same
 *                     { out, code }; o: env (added to run's), cwd, input (stdin, a string / Buffer — none: an empty one)
 *   spawnIn(args, o)  in-process with spawnSync's shape → { stdout, stderr, status }; o: env (the WHOLE environment, as
 *                     spawnSync's — default this process's), cwd, input — for a test that called spawnSync(node, [CLI, …])
 *                     Both are synchronous: a command that waits (done / finish --run running commands, stdin from a stream)
 *                     throws — use runAsync / spawnAsync there (1.30) —, and keep run() wherever the test needs a real process
 *                     (exit on a signal, EPIPE, a TTY, DEV_SPEC_BUNDLE — the facade picks the bundle at load —, a preload, the
 *                     process's own timing).
 *   runAsync(args, o) · spawnAsync(args, o)   the same in-process call for a command that WAITS — a promise of runIn's shape
 *                     (+ stdout alone) / spawnIn's; await each (in-process calls run one at a time)
 *   approvalHook(payload, env)   hooks/approval-hook.js as a process → { r: spawnSync's result, j: its JSON answer ({} if none) },
 *                     with .tries — only the hook's deadline answer is measured again (1.46, below); env: added to the hook's
 *   runUserLine(line, cwd)   the `! node …` line a hook's answer hands the user, run as the user would — no line: nothing spawned,
 *                     { status: null, … } (the row fails by its label; the file's later rows still run)
 *   tmp · CLI         this process's temp dir · cli/dev-spec.js
 *   require · __dirname · __filename   cli/test-cli.js's, so the test code reads paths from cli/ —
 *                     path.join(__dirname, "..", "mcp", "lib", "spec.js") — whichever file of cli/tests/ it lives in
 *
 * A spawned assertion costs a CLI process (~0.15 s): most files call runIn, and the files run in parallel. The temp dir is
 * removed at the end, and the process exits only once stdout has flushed.
 */

const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createRequire } = require("module");
const { exitFlushed, rmTmpDir, isolate, assertHelpers, remeasure } = require("../../scripts/test-runner.js");

// Hermetic (1.26): no SPEC_PROJECT_DIR / CLAUDE_PROJECT_DIR / DEV_SPEC_* … of the shell, and a fresh empty temp folder as the
// working folder — what the runner already gave this chain (then a no-op), and the same when this harness is loaded any other
// way. The suite runs the CLI on the engine's MODULES (1.20): a DEV_SPEC_BUNDLE the user set goes with them — the bundle's own
// file (16-conventions-bundle) sets it for the runs it compares.
isolate("cli-test-");
const CLI_DIR = path.join(__dirname, ".."); // cli/ — where cli/test-cli.js lives: the tests' __dirname
const CLI_TEST = path.join(CLI_DIR, "test-cli.js");
const CLI = path.join(CLI_DIR, "dev-spec.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cli-test-"));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ok   - " + m); } else { fail++; console.log("  FAIL - " + m); } };

function run(args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", env: { ...process.env, SPEC_PROJECT_DIR: tmp } });
  return { out: (r.stdout || "") + (r.stderr || ""), code: r.status };
}

// In-process calls (1.27). cli/main.js main(argv, io) runs one call with captured streams and the given environment / working folder
// (it applies them to this process for the call and restores them) and settles synchronously unless the command waits.
let MAIN = null;
const sink = (to) => ({ write: (chunk) => { to.push(typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8")); return true; } });
// one in-process call: its captured streams and main()'s promise of the exit code (`done` reports it at once for a call that doesn't wait)
function callIn(args, opts, done) {
  MAIN = MAIN || require(path.join(CLI_DIR, "main.js"));
  const out = [], err = [];
  const settled = MAIN.main(args.map(String), { stdout: sink(out), stderr: sink(err), stdin: opts.input == null ? "" : opts.input,
    env: opts.env || process.env, cwd: opts.cwd || process.cwd(), done });
  return { out, err, settled };
}
function spawnIn(args, o) {
  let status;
  const { out, err } = callIn(args, o || {}, (code) => { status = code; });
  if (status === undefined) throw new Error("runIn / spawnIn: `" + args.join(" ") + "` waits (a run, a stream) — call it with runAsync() / spawnAsync()");
  return { stdout: out.join(""), stderr: err.join(""), status };
}
function runIn(args, o) {
  const opts = o || {};
  const r = spawnIn(args, { env: { ...process.env, SPEC_PROJECT_DIR: tmp, ...(opts.env || {}) }, cwd: opts.cwd, input: opts.input });
  return { out: r.stdout + r.stderr, code: r.status };
}
// The same for a call that WAITS (1.30, review 8 — ds-maint 2): `done --run` / `finish --run` running their commands — a promise of
// spawnIn's / runIn's shape (+ runAsync's `stdout` alone, for a --json document). The commands still run as processes (the run
// module's own); only the CLI's own process start and engine load (~0.3 s a call) are saved. In-process calls run one at a time
// (cli/main.js queues a call started while another waits), so await each. Keep a real process for what is about one: a signal
// (SIGINT during a run), the exit once stdout flushed, EPIPE, DEV_SPEC_BUNDLE, a preload.
async function spawnAsync(args, o) {
  const { out, err, settled } = callIn(args, o || {});
  const status = await settled;
  return { stdout: out.join(""), stderr: err.join(""), status };
}
async function runAsync(args, o) {
  const opts = o || {};
  const r = await spawnAsync(args, { env: { ...process.env, SPEC_PROJECT_DIR: tmp, ...(opts.env || {}) }, cwd: opts.cwd, input: opts.input });
  return { out: r.stdout + r.stderr, stdout: r.stdout, code: r.status };
}

// The approval hook as a process (1.46, Verify 2). Past its deadline (1.41.1: no decision within the hook's DEADLINE_MS — a machine
// under load) the hook gives its fail-closed ask, with no line for the user: that answer says nothing of the rule a row checks, so it
// alone is measured again — up to 3 samples (the runner's default is 2, but a 6 s bound under the user's parallel sessions can miss
// twice; under load ≤ 2 × 11 calls × 6 s in 10-guards-approval-guard, inside CHAIN_TIMEOUT_MS) —; any other answer (a deny, a real
// ask, a silence, a crash) is the sample. The key is the hook's own deadline text — the approval guard's `unreadable` action, why
// "timeout" — computed from THIS call's environment (a row lowers the deadline for its own call), in English: every project these
// rows spawn the hook on is `en` (a `pt` one would never match: louder — no retry). Stated: a hook late 1 time in 3 passes these rows
// (its time is guarded by mcp/tests/10-guards-hooks-cost.js, not here); the MCP suite's two rows that spawn the hook as a process
// (09-evidence-guardian's `spawned`, 10-guards-guard-downs) fail by their labels under load and never throw.
const APPROVAL_HOOK = path.join(CLI_DIR, "..", "hooks", "approval-hook.js");
function approvalHook(payload, env) {
  const e = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "", ...(env || {}) };
  const { msg } = require(path.join(CLI_DIR, "..", "mcp", "lib", "i18n.js"));
  const late = msg("en").approvalGuard.action({ kind: "unreadable", why: "timeout", seconds: Math.ceil(require(APPROVAL_HOOK).deadlineMs(e) / 1000) });
  return remeasure(() => {
    const r = spawnSync(process.execPath, [APPROVAL_HOOK], { encoding: "utf8", input: JSON.stringify(payload), env: e });
    let j = {};
    try { const v = JSON.parse(r.stdout); if (v && typeof v === "object") j = v; } catch { /* no JSON answer: the row reads r */ }
    return { r, j };
  }, (s) => !String((s.j.hookSpecificOutput || {}).permissionDecisionReason || "").includes(late), 3);
}
// The line a hook's answer hands the user (`! node <clone>/cli/dev-spec.js …`), run as the user would: shell: true, in cwd. No line
// — a deadline ask, a silence, a deny that lost it — spawns nothing: spawnSync("", {shell: true}) threw (ERR_INVALID_ARG_VALUE) and
// took the file's later rows with it; now the row fails by its own label.
function runUserLine(line, cwd) {
  if (!line) return { status: null, stdout: "", stderr: "(the hook's answer held no line to run)" };
  return spawnSync(line.replace(/^! node /, JSON.stringify(process.execPath) + " "), { shell: true, encoding: "utf8", cwd,
    env: { ...process.env, SPEC_PROJECT_DIR: cwd, CLAUDE_PROJECT_DIR: "" } });
}

// The end of a run: print the total, clean up, exit once stdout has flushed.
function end() {
  console.log(`\n${pass} passed, ${fail} failed`);
  rmTmpDir(tmp);
  exitFlushed(fail ? 1 : 0);
}

// One chain (scripts/test-runner.js): the context every file of it receives.
function setup() {
  const ctx = { ok, ...assertHelpers(ok), run, runIn, spawnIn, runAsync, spawnAsync, approvalHook, runUserLine, tmp, CLI, require: createRequire(CLI_TEST), __dirname: CLI_DIR, __filename: CLI_TEST };
  return { ctx, counts: () => ({ pass, fail }), fail: (label) => ok(false, label), end };
}

module.exports = { setup };
