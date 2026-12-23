"use strict";

/**
 * Running the user's own commands: a `_Verify:_` command
 * (`done --run`) or a project check of roadmap.json meta.checks (`finish --run`), only on that explicit flag — the same trust as an
 * npm script; a shell is the point, each is a shell command line. The CLI is the only surface that runs them (MCP records a run
 * reported to it); the engine judges the output (summarizeRunOutput, couldNotRunOutput…) and records the evidence.
 * A project check ADDED, or a `_Verify:_` added or edited (spec_init {checks}, spec_append_tasks, an edit of tasks.md), is no
 * guard-down; changing or removing a project check is one. `--run` runs what roadmap.json / tasks.md hold at that moment, and prints
 * each command (`$ <command>`) before it runs it.
 *
 *   execCommand(command, sh, opts)   → Promise<{ status, signal, error, heldOpen, stdout, stderr }> — the run itself
 *   runVerdict(run, sh, why, timeoutS) → { code, output, summary, cantRun, crashed? } — what the run proves
 *   runCommand(command, sh, M, opts) → Promise<the verdict + heldOpen, stdout, stderr> — both, as done --run / finish --run use them
 *   runChecks(feature, deps)         → Promise<{ ok, evidence } | a refusal> — finish --run's loop over meta.checks
 *   preRunRefusal(checks, sh, M)     → a refusal | null — a project check the shell would misread (finish --run, done --run's fast check)
 *   runSummaries(parts)              → the evidence summary of several passing commands
 *   shellName(sh)                    → the shell a run uses, as a message names it
 *   posixParseFailure(cmd, sh, opts) → Promise<{ text } | null> — a POSIX shell's own verdict that ONE line does not parse (done --run's
 *                                      `_Expect: fail_` red run: no red test if nothing on the line ran)
 *
 * cli/tests/09-evidence-run-module.js tests them alone (a real child, its tree killed at --timeout, the output cap, a run held
 * open by a background process, every verdict).
 */

const path = require("path");
const { spawn, spawnSync } = require("child_process");

const facade = () => require(path.join(__dirname, "..", "mcp", "lib", "spec.js")); // the engine, read on use (never at load)

// after the command EXITS, how long its output may still drain before the pipes are dropped (a background process it
// started can hold them open for good).
const RUN_DRAIN_MS = 2000;
// spawnSync's maxBuffer before 1.23, kept: a run printing more is output-too-large, recorded as nothing.
const MAX_OUTPUT = 64 * 1024 * 1024;
// A shell that execs its last command reports a crash of that command as the signal.
const CRASH_SIGNALS = ["SIGSEGV", "SIGABRT", "SIGBUS", "SIGFPE", "SIGILL"];
// done --run with several _Verify:_ commands, all passing: the record keeps one summary per command, each
// re-summarized shorter when together they'd pass the record's 2,000 characters (normalizeEvidence cuts there).
const EVIDENCE_SUMMARY_MAX = 2000;

// The shell a run uses, as a message names it (the platform default spelled out). `env`: where ComSpec is read (the process's).
function shellName(sh, env) {
  const e = env || process.env;
  return sh.shell === true ? (process.platform === "win32" ? e.ComSpec || "cmd.exe" : "/bin/sh") : String(sh.shell);
}

// Runs ONE command line → a Promise of the raw run: { status, signal, error, heldOpen, stdout, stderr, ms }. Asynchronous with a timer
// of its own, so `timeoutS` kills the whole PROCESS TREE — `taskkill /T /F` on Windows, the process group (a
// detached child: its own group) elsewhere; spawnSync's timeout killed the shell alone, the check it started ran on (and held the
// output pipes). A PowerShell shell (sh.args — resolveRunShell) runs `<shell> -NoProfile -NonInteractive -Command <cmd>`,
// the command one argument; any other shell: Node runs `<shell> -c "<cmd>"` (cmd.exe: /d /s /c).
// opts: cwd · timeoutS (seconds, none = no limit) · onSignal(sig) — given, a SIGINT / SIGTERM to this process kills the tree
// first, then calls it (the CLI exits 130 / 143: a detached group no longer gets the terminal's Ctrl+C) · drainMs · maxOutput ·
// env (the command's whole environment — default: this process's; finish --run: dev-guardian's diff base, 1.33).
// ms (1.41, the friction budget's measure): the monotonic time from the spawn to the command's EXIT — never the pipes' drain after it
// (a background process holding them would add up to drainMs); null when it never exited (a spawn error, a run that never ended).
function execCommand(command, sh, opts) {
  const o = opts || {};
  const timeoutS = o.timeoutS;
  const drainMs = o.drainMs === undefined ? RUN_DRAIN_MS : o.drainMs;
  const maxOutput = o.maxOutput === undefined ? MAX_OUTPUT : o.maxOutput;
  const win = process.platform === "win32";
  return new Promise((resolve) => {
    const chunks = [[], []];
    let size = 0, error = null, settled = false, timer = null, grace = null, child = null;
    let exited = null, drain = null, heldOpen = false; // the command's exit, the drain after it, pipes still held then
    let t0 = null, ms = null; // the monotonic clock at the spawn, the run's time at the exit (1.41)
    const killTree = () => {
      if (child && child.pid != null) {
        if (win) {
          try { require("./git.js").fromPathOnly(() => spawnSync("taskkill", ["/T", "/F", "/PID", String(child.pid)], { windowsHide: true, stdio: "ignore", timeout: 15000 })); } catch { /* gone */ }
        } else {
          try { process.kill(-child.pid, "SIGKILL"); } catch { try { child.kill("SIGKILL"); } catch { /* gone */ } }
        }
      }
      // A process that left the tree (or a pipe someone else holds) must not keep the CLI waiting: 3 s for 'close', then settle.
      if (!grace) grace = setTimeout(() => settle(null, "SIGKILL"), 3000);
    };
    const onSignal = (sig) => { killTree(); o.onSignal(sig); };
    const settle = (status, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(grace);
      clearTimeout(drain);
      if (o.onSignal) {
        process.removeListener("SIGINT", onSignal);
        process.removeListener("SIGTERM", onSignal);
      }
      if (child) { try { child.stdout.destroy(); child.stderr.destroy(); child.unref(); } catch { /* already closed */ } }
      resolve({ status, signal, error, heldOpen, stdout: Buffer.concat(chunks[0]).toString("utf8"), stderr: Buffer.concat(chunks[1]).toString("utf8"), ms });
    };
    try {
      const sopts = { cwd: o.cwd, windowsHide: true, detached: !win, ...(o.env ? { env: o.env } : {}) };
      t0 = process.hrtime.bigint();
      // nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true, javascript.lang.security.detect-child-process.detect-child-process -- runs the _Verify:_ / check command the user asked for with --run
      child = Array.isArray(sh.args) ? spawn(String(sh.shell), [...sh.args, command], sopts) : spawn(command, { shell: sh.shell, ...sopts });
    } catch (e) { error = e; return settle(null, null); }
    if (o.onSignal) {
      process.on("SIGINT", onSignal);
      process.on("SIGTERM", onSignal);
    }
    child.on("error", (e) => { if (!error) error = e; settle(null, null); }); // the shell never started (ENOENT, EACCES…)
    const take = (k) => (c) => {
      if (error) return;
      size += c.length;
      if (size > maxOutput) { error = Object.assign(new Error("output maxBuffer length exceeded"), { code: "ENOBUFS" }); killTree(); return; }
      chunks[k].push(c);
    };
    child.stdout.on("data", take(0));
    child.stderr.on("data", take(1));
    try { child.stdin.end(); } catch { /* no stdin */ }
    // the run is over when the COMMAND exits, not when its pipes close: a background process it started (a dev
    // server, a watcher) inherits them and kept the CLI waiting for that process — and --timeout refused a run that had exited 0.
    // At the exit the --timeout timer stops; what is still in the pipes drains until 'close', drainMs at most, then the pipes are
    // dropped and the exit status settles the run (heldOpen: the caller prints a note).
    child.on("exit", (code, signal) => {
      exited = { code, signal };
      ms = Number((process.hrtime.bigint() - t0) / 1000000n);
      if (!error) clearTimeout(timer);
      drain = setTimeout(() => { heldOpen = true; settle(code, signal); }, drainMs);
    });
    child.on("close", (code, signal) => settle(exited ? exited.code : code, exited ? exited.signal : signal));
    if (timeoutS) timer = setTimeout(() => { error = Object.assign(new Error("spawn " + shellName(sh) + " ETIMEDOUT"), { code: "ETIMEDOUT" }); killTree(); }, timeoutS * 1000);
  });
}

// A finished run → { code, output, summary, cantRun: null | { code, why }, crashed? } — cantRun (stable
// codes): the run never exercised the check, so nothing may be recorded for it: shell-not-started (spawn error: a missing or
// unusable shell) · timeout · output-too-large · signal (killed) · run-error (any other spawn error) · wsl (WSL's launcher
// answered). `why`: the localized reasons (msg(lang).runGate.why).
function runVerdict(run, sh, why, timeoutS) {
  const spec = facade();
  const output = (run.stdout || "") + (run.stderr || "") + (run.error ? "\n" + run.error.message : "");
  const summary = spec.summarizeRunOutput(output);
  const W = why;
  let cantRun = null;
  if (run.error) {
    const ec = String(run.error.code || "");
    cantRun = ec === "ETIMEDOUT" ? { code: "timeout", why: W.timeout(timeoutS) }
      : ec === "ENOBUFS" ? { code: "output-too-large", why: W.buffer }
      : ["ENOENT", "EACCES", "ENOEXEC", "EPERM", "EISDIR", "ENOTDIR", "UNKNOWN"].includes(ec) ? { code: "shell-not-started", why: W.spawn(shellName(sh), ec) }
      : { code: "run-error", why: W.error(ec || String(run.error.message || "?").slice(0, 120)) };
  } else if (run.status == null) {
    // The check itself CRASHED (a shell that execs its last command reports the crash as the signal): it ran and failed — a
    // failed run (128 + the signal number, the shells' convention), never "could not run", or a crashing re-check would leave a
    // ticked task verified. Its caller refuses it as a red test. Any other signal: killed.
    const signo = CRASH_SIGNALS.includes(run.signal) ? (require("os").constants.signals || {})[run.signal] : null;
    if (signo) return { code: 128 + signo, output, summary, cantRun: null, crashed: run.signal };
    cantRun = { code: "signal", why: W.signal(run.signal || "?") };
  } else if (run.status !== 0) {
    const o = spec.couldNotRunOutput(output);
    if (o && o.kind === "wsl") cantRun = { code: "wsl", why: W.wsl(o.text) }; // WSL's relay answered: no command of this machine ran
  }
  return { code: run.status, output, summary, cantRun };
}

// ONE command, run and judged → the verdict + heldOpen (a background process still held the output pipes when the
// run settled at the command's exit) + its stdout and stderr apart (finish --run: dev-guardian's JSON report is its stdout) + ms
// (spawn → exit — the friction budget's timings line, 1.41; never stored in .state.json).
// M: the feature language's messages. opts: execCommand's.
async function runCommand(command, sh, M, opts) {
  const run = await execCommand(command, sh, opts);
  const r = runVerdict(run, sh, M.runGate.why, (opts || {}).timeoutS);
  r.heldOpen = !!run.heldOpen;
  r.stdout = run.stdout || "";
  r.stderr = run.stderr || "";
  r.ms = run.ms;
  return r;
}

// 1.45 (GLEFT B1): a POSIX shell's own verdict on ONE line without running it — never a second reader of shell syntax. A
// `_Verify: node <the test file>_` under bash / dash is the shell's own parse error (exit 2): nothing on the line ran, so it is no red
// test. `-n` (noexec) makes the shell parse the whole line and run none of it — measured on bash, dash, ash, zsh, mksh, fish (a
// refusal there means nothing ran; their parse-error exits are 2, 1 or 127, so "nonzero", never one code). A CONTROL comes first:
// `<sh> -n -c "exit 3"` must exit 0 — that proves `-n` is noexec there (a shell that ignores it runs `exit 3` → 3, and the user's
// command never runs twice) and that the shell's own startup parses under noexec (a BASH_ENV that needs `shopt -s extglob` to
// parse makes every `bash -n -c` exit 2); otherwise no verdict. Then `<sh> -n -c <cmd>`, through execCommand's `args` path (the
// command one argument: no shell string, the process tree, a 10 s timeout).
// → { text } (the shell's first output line, ≤ 200 characters) when the line alone does not parse; null when it parses, when the
// shell is not POSIX (cmd.exe and PowerShell have their own twins; WSL's relay is skipped) or when the check gave no verdict (a
// spawn error, a signal, its timeout): the run is then recorded as shipped — fail-open, never quieter than 1.44 (it can only
// refuse a run 1.44 recorded; an evidence check, no security property). Cost: two spawns (26–44 ms each), on a FAILING
// `_Expect: fail_` run only.
async function posixParseFailure(command, sh, opts) {
  if (!sh || !sh.posix || sh.wsl) return null;
  const parse = (c) => execCommand(c, { shell: shellName(sh), args: ["-n", "-c"] }, { cwd: opts && opts.cwd, timeoutS: 10 });
  const parsed = (x) => !x.error && !x.signal && x.status === 0;
  if (!parsed(await parse("exit 3"))) return null;
  const x = await parse(command);
  if (x.error || x.signal || x.status == null || x.status === 0) return null;
  const line = (x.stderr + "\n" + x.stdout).split(/\r?\n/).find((l) => l.trim());
  return { text: (line || "exit " + x.status).trim().slice(0, 200) };
}

// done --run with several passing _Verify:_ commands: "$ <command>" and its summary per command, each re-summarized shorter when
// together they'd pass EVIDENCE_SUMMARY_MAX. One command: its summary, as ever.
function runSummaries(parts) {
  if (parts.length === 1) return parts[0].summary;
  const budget = Math.floor(EVIDENCE_SUMMARY_MAX / parts.length);
  return parts.map((p) => {
    const head = "$ " + (p.cmd.length > 120 ? p.cmd.slice(0, 119) + "…" : p.cmd);
    const room = budget - head.length - 1;
    const body = room < 20 ? "" : p.summary && p.summary.length <= room ? p.summary : facade().summarizeRunOutput(p.output, room);
    return body ? head + "\n" + body : head;
  }).join("\n").slice(0, EVIDENCE_SUMMARY_MAX);
}

// Project checks ([{name, command}]) a shell would misread, refused before anything runs → { ok: false, error } | null: POSIX syntax
// under the default cmd.exe (single quotes, $VAR — `node -e 'process.exit(1)'` exits 0 there), a pwsh script's `$…` / backticks
// under a POSIX shell (expanded first: `exit $LASTEXITCODE` → `exit` → 0). ONE rule for finish --run's checks and done --run's
// fast check (1.36). env: where ComSpec is read for the shell's name (the process's by default).
function preRunRefusal(checks, sh, M, env) {
  const spec = facade();
  if (process.platform === "win32" && sh.shell === true) {
    const posix = checks.map((c) => [c, spec.posixShellSyntax(c.command)]).find(([, k]) => k.length);
    if (posix) return { ok: false, error: M.projectChecks.posixOnWindows(posix[0].name, posix[0].command, posix[1]) };
  }
  if (sh.posix) { // a POSIX shell would expand the pwsh script's `$…` first (done --run's rule)
    const pw = checks.map((c) => [c, spec.posixPwshScript(c.command)]).find(([, k]) => k.length);
    if (pw) return { ok: false, error: M.projectChecks.pwshInPosix(pw[0].name, pw[0].command, pw[1], shellName(sh, env)) };
  }
  return null;
}

// finish --run: every project check (meta.checks), in order, from the project root — the same shell rules as done --run (--shell /
// DEV_SPEC_SHELL, POSIX syntax refused under cmd.exe, a pwsh script under a POSIX shell, the pipe hint). Every run is recorded, a
// failure too; a check that could not run refuses the whole run (all-or-nothing, like spec_finish {evidence}). dev-guardian's gate
// (spec.isGuardianCheck) prints its verdict instead of the output's last lines, and its evidence carries the JSON report (stdout)
// as `report` and stderr's last lines as the summary — what an agent reports over MCP.
// deps: projectDir · resolveShell() (the CLI's: --shell / DEV_SPEC_SHELL, --timeout checked first) · say(line) (stdout, or stderr
// under --json) · warn(line) (stderr) · gitState() · execOpts() (runCommand's opts — read once the shell is resolved) · diffBaseFacts()
// (cli/git.js — 1.33: the feature's base dev-guardian's test-integrity check diffs against; absent: none) · baseCompare(facts, ref)
// (cli/git.js — 1.45: how HEAD stands against the branch the feature merges into, engine featureBase's; absent: not measured).
async function runChecks(feature, deps) {
  const spec = facade();
  const { projectDir } = deps;
  const fx = spec.existingFeature(projectDir, feature);
  if (!fx.ok) return fx;
  const M = spec.msg(spec.featureLang(projectDir, fx.slug));
  const { checks, unsafe } = spec.projectChecks(projectDir);
  // a stored check holding a control character — nothing runs while one is there (spec_init refuses one)
  if (unsafe && unsafe.length) return { ok: false, code: "control-chars", error: M.verifyControl.checks(unsafe.join(", ")) };
  if (!checks.length) return { ok: false, error: M.projectChecks.noneToRun };
  const sh = deps.resolveShell();
  if (sh.error) return { ok: false, couldNotRun: sh.error, error: sh.error === "wsl-exe" ? M.runGate.wslExe(sh.path) : M.runGate.noGitBash };
  if (sh.wsl) deps.say(M.runGate.wslBash(sh.shell)); // an explicit WSL launcher is used as given
  const refused = preRunRefusal(checks, sh, M);
  if (refused) return refused;
  checks.map((c) => c.command).filter(spec.verifyPipeMasked).forEach((c) => deps.say(M.verifyPipe.runHint(c)));
  const lang = spec.featureLang(projectDir, fx.slug);
  // dev-guardian's gate (1.30): its launcher must be the one dev-spec writes — an earlier version's is replaced first, a missing or
  // changed one refuses the run before anything runs (nothing recorded)
  const pre = spec.guardianPreRun(projectDir, checks, lang);
  if (!pre.ok) return { ok: false, code: pre.code, error: pre.error };
  if (pre.note) deps.say("  " + pre.note);
  const git = deps.gitState();
  // the repository's facts, read ONCE for the run (1.45: on every run, no longer only with a guardian check) — and, before the first
  // check runs (at gitState's moment: a check that moves the base reads `moved` later), how HEAD stands against the branch the feature
  // merges into (featureBase → baseCompare): every evidence item carries it as `onBase` (the engine keeps it from a CLI run only)
  const state = spec.readState(projectDir, fx.slug);
  const facts = deps.diffBaseFacts ? deps.diffBaseFacts() : null;
  const fb = facts ? spec.featureBase(state, facts) : null;
  const cmp = fb && deps.baseCompare ? deps.baseCompare(facts, fb.ref) : null;
  const onBase = cmp ? { onBase: { ref: fb.ref, ...cmp } } : {};
  const exec = deps.execOpts();
  // dev-guardian's test-integrity check (1.33): the feature's base, in DEV_SPEC_DIFF_BASE for the launcher — which appends --diff-base
  // <ref> only for a dev-guardian 3.8.0 or later. None decided: the variable is cleared for the run (finish --run alone sets it).
  const KEY = spec.GUARDIAN_DIFF_BASE_ENV;
  const base = checks.some((c) => spec.isGuardianCheck(c.name, c.command)) && facts ? spec.guardianDiffBase(state, facts) : null;
  const guardianEnv = () => { const e = { ...process.env }; delete e[KEY]; if (base) e[KEY] = base.ref; return e; };
  // a base that still contains HEAD: dev-guardian reads only the uncommitted work — the verdict says so, never "the change since main"
  const uncommitted = !!(base && base.uncommitted);
  // (1.45 review 1, FIN-1) HEAD is on the base and its start commit went because the base holds HEAD (guardianDiffBase's `merged`) —
  // the range may hold the base's other merges: the record blocks only on a deferral marker in the feature's own files
  const merged = !!(base && base.merged);
  const evidence = [];
  let cmdFailed = false;
  for (const c of checks) {
    deps.say("$ " + c.command + "   (" + c.name + ")");
    const guardian = spec.isGuardianCheck(c.name, c.command);
    const x = await runCommand(c.command, sh, M, guardian ? { ...exec, env: guardianEnv() } : exec);
    const summary = guardian ? spec.summarizeRunOutput(x.stderr) : x.summary;
    if (guardian && !x.cantRun) spec.guardianLines(spec.guardianRecord(projectDir, fx.dir, c.command, x.code, x.stdout, x.stderr, uncommitted), lang).forEach((l) => deps.say("  " + l));
    else if (x.summary) deps.say(x.summary.replace(/^/gm, "  "));
    if (x.heldOpen && !x.cantRun) deps.say("  " + M.cliOutput.runHeldOpen(x.code)); // settled at its exit
    // a check that could not run is refused and NOTHING is recorded (all-or-nothing, like
    // spec_finish {evidence}) — it used to be recorded as a failed run (exit 1).
    if (x.cantRun) return { ok: false, couldNotRun: x.cantRun.code, check: c.name, error: M.runGate.checkRefused(c.name, c.command, x.cantRun.why) };
    // 1.41 the friction budget: the check's measured run → its timings line (git-ignored; never an observed line — finish --run's runs
    // are stamped observed "cli" on the record, and an MCP-only client's fast check must keep reading unknown)
    spec.recordTiming(projectDir, { check: c.name, command: c.command, exitCode: x.code, ms: x.ms, by: "cli" });
    if (x.code !== 0 && sh.cmd && spec.windowsShellFailure(x.output, x.code)) cmdFailed = true;
    // a guardian check: its JSON report (stdout) and its raw stderr (its own message, node's — the summary keeps only the last lines);
    // any other: its whole output as [stdout, stderr] (1.41 — the engine reads a passing run's METRIC lines from it, stderr's line of a
    // name winning; two texts, never joined end to end — 1.41.0 review 1; never stored)
    evidence.push({ name: c.name, command: c.command, exitCode: x.code, summary,
      ...(guardian ? { report: x.stdout, stderr: x.stderr, ...(uncommitted ? { diffBaseUncommitted: true } : {}), ...(merged ? { diffBaseMerged: true } : {}) } : { output: [x.stdout, x.stderr] }), ...git, ...onBase });
  }
  if (cmdFailed) deps.warn(M.taskDone.shellHint);
  return { ok: true, evidence };
}

module.exports = { execCommand, runVerdict, runCommand, runChecks, preRunRefusal, runSummaries, shellName, posixParseFailure, RUN_DRAIN_MS, MAX_OUTPUT, EVIDENCE_SUMMARY_MAX, CRASH_SIGNALS };
