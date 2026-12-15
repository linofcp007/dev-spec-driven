#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — guard hook (opt-in, zero-dependency). Kiro's supervised mode, spec-shaped.
 *
 * Wired from hooks/hooks.json as PreToolUse (Write|Edit|NotebookEdit|Bash|PowerShell|Monitor — the shell tools since 1.25.1:
 * `sed -i src/a.ts`, `cat > src/a.ts <<EOF`, `Set-Content src\a.ts`, `cp x src/a.ts` edited code with no prompt; each file a command
 * writes — spec.shellWriteTargets, the approval guard's own reader — goes through the same check). It does NOTHING unless the
 * project turned guard mode on (`.specs/roadmap.json` meta.guard === true — spec_init {guard: true} /
 * `dev-spec init --guard on`; while meta.guard is unset, the user's DEV_SPEC_GUARD_DEFAULT decides). When on, a
 * code edit outside `.specs/` while no feature has approved, unfinished
 * tasks gets `permissionDecision: "ask"` with a localized reason — the human confirms or declines.
 * meta.guard === "scope" (spec_init {guard: "scope"} / `dev-spec init --guard scope`) also asks, once tasks are
 * approved, for a code file no open task names in `_Implements:_` (the file, a folder above it or a glob; test files excepted),
 * naming the task to add it to. meta.guard === "tests" (1.36) is scope plus PROTECTED tests: a test file on a feature's list (the
 * tests present at its tasks approval, the ones a tick recorded) asks unless a task that can start now names it exactly in
 * `_Implements:_` — and is refused (permissionDecision deny + the user's systemMessage) under meta.approvalGuard deny. At every level
 * a test file is allowed while a feature has an approved test plan and is unfinished (Phase 4), and any code file while a spike is
 * under way (its prototype) — a protected test aside — spec.guardCheck decides. Every target is checked and the STRICTEST answer
 * is printed: deny > a protected test's ask > the scope ask.
 *
 * It NEVER blocks on its own trouble before it knows the guard is on: a malformed payload, a broken roadmap.json or an error there exits 0
 * silently. Past that (1.52) it decides in a worker under a deadline, as the approval hook does, and no answer — too slow, an internal
 * error — asks. It is cheap: guard off costs one small file read (the engine is loaded only when the guard is on),
 * and the decision reads roadmap.json plus each feature's .state.json / tasks.md — never a repo walk — ONCE per project per call,
 * however many files a command writes (1.42: one read-cache scope per project around its checks).
 * The edited file's path is the agent's: a network one (\\host\share\…) is never stat'ed or realpath'ed — inside / outside
 * is decided on its text (spec.networkPathInside), so no SMB connection goes to a host the agent named.
 * The candidate project folders (the payload's cwd, CLAUDE_PROJECT_DIR, SPEC_PROJECT_DIR) are Claude Code's / the user's — and (
 * a monorepo whose packages/app/.specs has the guard on, the session at the repository's root) the nearest .specs/ above the
 * edited file's folder, never for a network path.
 */

const fs = require("fs");
const path = require("path");
// The hooks' runner (stdin, the safety net, the one flushed exit) and the project probe (mcp/lib/probe.js — the one dev-spec project
// rule, the session's candidate projects, a JSON file read as the engine reads it: UTF-8 or UTF-16 with a BOM), required on first use
// — past the pre-filter: a call that edits nothing loads nothing more.
const { runByDeadline, payloadOf, eventOf, probe, sessionFlagFile } = require("./hook-utils.js");

// the shell tools — the engine reads which files a command writes (spec.shellWriteTargets). Before it loads, a
// command must hold an output redirection or the name of a program that writes, removes, moves, copies or extracts files (the
// engine's readers — mcp/tests/10-guards-shell-writes.js checks every one it reads matches) — read-only commands, test runs and git (the
// edit guard leaves git to the user) exit here.
const SHELLS = new Set(["Bash", "PowerShell", "Monitor"]);
// Every scan here is linear in the command (a hook past its timeout lets the call through — probe.js, the guards' shared readings):
// the writers by name are fixed words, and `find … -delete / -exec` is read per simple command — the first `find` of each, then its
// action after it (the regex this replaced, find[^|;&\n]*-(?:delete|…), rescanned the rest of a command from every `find`).
const RE_SHELL_WRITE = new RegExp("[>]|(?:^|[^\\w.-])(?:tee|sed|perl|ruby|g?awk|mawk|nawk|cp|mv|install|scp|ln|dd|rm|rmdir|unlink|shred|truncate|" +
  "r?ed|ex|vi|vim|nvim|view|sponge|curl|wget|rsync|(?:bsd)?tar|unzip|7z[ar]?|zip|patch|dos2unix|unix2dos|sort|uniq|iconv|xxd|base64|" +
  "del|erase|rd|copy|move|ren|rename|robocopy|xcopy|mklink|junction|subst|fsutil|mount|set-content|add-content|out-file|clear-content|new-item|" +
  "remove-item|move-item|copy-item|rename-item|tee-object|export-csv|export-clixml|expand-archive|sc|ac|ni|ri|mi|cpi|rni|clc|epcsv)(?![\\w-])|" +
  "\\[(?:system\\.)?io\\.(?:file|directory)\\]::", "i");
const RE_FIND_WORD = /(?:^|[^\w.-])find/i;
const RE_FIND_WRITE = /-(?:delete|exec|execdir|ok|okdir|fprint0?|fprintf|fls)(?![\w-])/i;
// May this command write a file — an output redirection, a writer named, or find with a writing action?
function mayWrite(command) {
  const c = String(command);
  if (RE_SHELL_WRITE.test(c)) return true;
  for (const seg of c.split(/[|;&\n]/)) {
    const m = RE_FIND_WORD.exec(seg);
    if (m && RE_FIND_WRITE.test(seg.slice(m.index + m[0].length))) return true;
  }
  return false;
}
// A shell command's path-like words (holding a / or \), at most `max`, from its first 64 K characters — the nearest dev-spec .specs/
// above each is a candidate project (a monorepo's package). Each delimiter-free run is read once: its word is the run (a leading `=`
// taken off) — or, right after a `)`, its part after the first `=` (`$(x)a=b/c`: b/c) — as the regex this replaced read it; the run's
// other reading (the value of `--out=src/a.ts`, the whole run after a `)`) joins as one more candidate, at most `max` of them (an extra
// candidate only adds a check).
const RE_WORD_RUN = /[^\s'"<>|;&()]+/g;
const hasSlash = (w) => /[\\/]/.test(w);
function pathWords(command, max = 8) {
  const words = [], extras = [];
  const re = new RegExp(RE_WORD_RUN.source, "g");
  const c = String(command).slice(0, 64 * 1024);
  for (let m; words.length < max && (m = re.exec(c));) {
    const t = m[0];
    if (!hasSlash(t)) continue;
    const eq = t.indexOf("=");
    const value = eq >= 0 ? t.slice(eq).replace(/^=+/, "") : "";
    const afterParen = m.index > 0 && c[m.index - 1] === ")";
    const word = afterParen ? value : t.replace(/^=+/, "");
    const other = afterParen ? t : value;
    if (hasSlash(word)) words.push(word);
    if (hasSlash(other) && other !== word && extras.length < max) extras.push(other);
  }
  return [...new Set(words.concat(extras))];
}

// The user's default (the environment variable DEV_SPEC_GUARD_DEFAULT, e.g. from Claude Code's settings.json `env`):
// on / scope / tests turns the guard on for a project whose roadmap.json leaves meta.guard unset. The engine (spec.guardLevel) reads
// the same variable.
function userGuardDefault() {
  for (const n of ["DEV_SPEC_GUARD_DEFAULT"]) {
    const v = typeof process.env[n] === "string" ? process.env[n].trim() : "";
    if (v && !/^\$\{[^}]*\}$/.test(v)) return /^(?:on|true|yes|1|scope|tests)$/i.test(v);
  }
  return false;
}
// A .specs/ dev-spec owns but without a roadmap.json (a project made before it, or the file deleted) — the probe's rule, the engine's
// (spec.guardLevel: isDevSpecDir), so neither a folder without .specs/ nor another tool's .specs/ gets the user's default.
function devSpecWithoutRoadmap(dir) {
  try {
    // a REGULAR file (readable or not): its meta decides — anything else is none, as the engine's read gate reads it (1.41.1: a link;
    // 1.42: a FIFO, a device, a folder, or an lstat that throws — a FIFO's open waited for a writer past the hook's timeout)
    if (fs.lstatSync(path.join(dir, ".specs", "roadmap.json")).isFile()) return false;
  } catch { /* no file: the rule below */ }
  return probe().isDevSpecProject(dir);
}
// Guard on? Read raw — the engine (and its i18n tables) is only loaded for a guarded project. No roadmap.json in a dev-spec
// .specs/ → the user's default (spec.guardLevel's rule); an unreadable or broken one → off — valid JSON that is no object too, where
// the engine applies the user's default: a known limit, no escalation (claude-code-integration.md). One that is no regular file (a link, a
// FIFO, a folder) is no roadmap.json, as the engine reads it: the user's default above, never opened (probe.js readRegularJson).
function guardOn(dir) {
  // 1.46 the guards' floor: a guard the repository's record keeps (on / scope / tests — a valid site's, beside a broken one) is on, whatever
  // this checkout's roadmap.json says (a restore can't switch it off); no record read: the tracked reading below
  try { const f = probe().ratchetFloorRaw(dir); if (f && (f.guard === true || f.guard === "scope" || f.guard === "tests")) return true; } catch { /* the tracked reading */ }
  if (userGuardDefault() && devSpecWithoutRoadmap(dir)) return true;
  try {
    const j = probe().readRegularJson(path.join(dir, ".specs", "roadmap.json"));
    if (!j || typeof j !== "object" || Array.isArray(j)) return false;
    const meta = j.meta && typeof j.meta === "object" && !Array.isArray(j.meta) ? j.meta : {};
    return meta.guard === true || meta.guard === "scope" || meta.guard === "tests" || (meta.guard === undefined && userGuardDefault());
  } catch {
    return false; // missing (no user default), unreadable or broken → the guard stays out of the way
  }
}

// The pre-check, the payload's text alone: null (no file written), or { command, target, tool, cwd } — the shell command, or the edited file.
function preCheck(payload) {
  if (!payload) return null;
  const event = eventOf(payload);
  if (event && event !== "PreToolUse") return null;
  const ti = payload.tool_input || payload.toolInput || {};
  const tool = typeof payload.tool_name === "string" ? payload.tool_name : typeof payload.toolName === "string" ? payload.toolName : "";
  // a shell command — only one that may write a file (an output redirection, a writer by name) goes on
  const command = SHELLS.has(tool) && typeof ti.command === "string" ? ti.command : null;
  if (command !== null && !mayWrite(command)) return null;
  const target = command !== null ? null : [ti.file_path, ti.notebook_path, ti.path].find((v) => typeof v === "string" && v.trim());
  if (!target && command === null) return null;
  return { command, target, tool, cwd: typeof payload.cwd === "string" && payload.cwd.trim() ? payload.cwd : null };
}
// A project this edit may belong to whose guard is on (its folder), or null.
function guardedIn({ command, target, cwd }) {
  // The raw pre-check: is the guard on in any project this edit may belong to — the session's dev-spec projects (probe.sessionProjects:
  // the nearest at or above the session's cwd — a cd'd subfolder, a worktree —, the project dir Claude Code or the user exported) and
  // (a monorepo) the nearest one above the edited file's folder (a shell command's path-like words)? The engine
  // then picks THE project (spec.sessionProject: a worktree's copy of .specs/ maps to the checkout the MCP server writes
  // in) and spells the edited file under it.
  // The session's own come first: with the guard on there, no path the agent names is read here (the main thread runs this, before the
  // worker the deadline can end).
  const PR = probe();
  const local = (p) => isLocal(PR, p);
  const near = (p) => { try { return local(p) ? PR.nearestDevSpec(path.dirname(path.resolve(cwd && local(cwd) ? cwd : process.cwd(), p))) : null; } catch { return null; } };
  const words = target ? [target] : pathWords(command);
  return PR.sessionProjects({ cwd, anchors: PR.sessionAnchors() }).find(guardOn) || [...new Set(words.map(near).filter(Boolean))].find(guardOn) || null;
}
const isLocal = (PR, p) => typeof p === "string" && p.trim() && !PR.isNetwork(p);

// The hook's decision on one payload → the object it prints (ask, or the forced-approval note) or null (silent).
function decide(raw) {
  const payload = payloadOf(raw), pre = preCheck(payload);
  if (!pre || !guardedIn(pre)) return null;
  const { command, target, tool, cwd } = pre, PR = probe(), anchors = PR.sessionAnchors(), local = (p) => isLocal(PR, p);

  const spec = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const targets = target ? [target] : spec.shellWriteTargets(command, tool === "PowerShell" ? "ps" : "bash");
  let note = null;
  let best = null; // the strictest answer of every target (1.36): deny > a protected test's ask > any other ask — one ask on another
  const rank = (r) => (r.decision === "deny" ? 3 : r.decision === "ask" ? (r.why === "protected-test" ? 2 : 1) : 0); // file must not hide it
  const s0 = spec.sessionProject({ cwd, anchors });
  // (1.42 perf-1) Every (project, path) check first, target by target — the session's project and the nearest one above the file (a
  // monorepo's package), each guarded one decides — with every engine call but guardCheck made HERE, outside any read-cache scope.
  const checks = [];
  for (const t of targets) {
    const abs = local(t) ? spec.sessionPath(s0 || { root: cwd || process.cwd() }, t, cwd) : null;
    const own = abs ? spec.sessionProject({ cwd: path.dirname(abs), anchors }) : null;
    const seen = new Set();
    for (const s of [s0, own]) {
      if (!s || seen.has(s.project)) continue;
      seen.add(s.project);
      checks.push({ project: s.project, file: spec.sessionPath(s, t, cwd) });
    }
  }
  // …then ONE read-cache scope per PROJECT (never one over two: the gate root's base and the template scope are the call's project —
  // engine/files.js withReadCache), in the order the projects first appear: each feature's tasks.md / .state.json read once per
  // event, not once per target (a 16-file `sed -i` on 200 features: 6.4 K reads, ~7 s, past half the hook's timeout).
  const results = new Array(checks.length);
  for (const project of [...new Set(checks.map((c) => c.project))]) {
    spec.withReadCache(() => { checks.forEach((c, i) => { if (c.project === project) results[i] = spec.guardCheck(project, c.file, project); }); });
  }
  // …and folded in the checks' own order (target by target): the strictest wins, the first among equals, the first note
  for (const r of results) {
    if (rank(r) > (best ? rank(best) : 0)) best = r;
    if (r.note && !note) note = r.note;
  }
  if (best) {
    return Object.assign({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: best.decision, permissionDecisionReason: best.reason } },
      best.userNote ? { systemMessage: best.userNote } : {});
  }
  // Allowed by a FORCED approval only: say so to the user (systemMessage never changes the permission flow) — once a session (it
  // was printed on every code edit). Keyed by the payload's session_id: a marker in the OS temp folder holding the
  // note (another set of forced features shows it again); no session_id → every time, as before.
  const r = { note };
  if (r.note) {
    const sid = typeof payload.session_id === "string" && payload.session_id.trim() ? payload.session_id : null;
    if (sid) {
      const flag = sessionFlagFile("forced-note", sid);
      let seen = null;
      try { seen = fs.readFileSync(flag, "utf8"); } catch { seen = null; }
      if (seen === r.note) return null;
      try { fs.writeFileSync(flag, r.note); } catch { /* not writable: shown again next time */ }
    }
    return { systemMessage: r.note };
  }
  return null;
}

// ---- as a process (hooks/hooks.json): a decision by the deadline (1.52: hook-utils.js runByDeadline, the approval hook's) ------------
// The main thread runs the pre-check and asks whether the guard is on: an unguarded project starts no worker. With it on, a decision that
// does not come — a command that takes past the deadline to read, a slow disk, the engine failing — ASKS: past Claude Code's timeout the
// edit went through. needs → { lang } (what the ask is worded in) or null.
function needs(raw) {
  const pre = preCheck(payloadOf(raw)), dir = pre && guardedIn(pre);
  if (!dir) return null;
  let j = null;
  try { j = probe().readRegularJson(path.join(dir, ".specs", "roadmap.json")); } catch { j = null; }
  return { lang: j && j.meta && typeof j.meta.lang === "string" ? j.meta.lang : "en" };
}
function failed(why, seconds, known, needed) {
  const out = { hookEventName: "PreToolUse", permissionDecision: "ask" };
  try {
    const i18n = require(path.join(__dirname, "..", "mcp", "lib", "i18n.js"));
    out.permissionDecisionReason = i18n.msg(i18n.normalizeLang(needed && needed.lang)).guardMode.noAnswer(why === "timeout" ? seconds : null);
  } catch { /* the ask goes without a reason */ }
  return { hookSpecificOutput: out };
}

module.exports = { decide, mayWrite, pathWords, needs };
runByDeadline({ file: __filename, mark: "guardHook", needs, decide, failed }, require.main === module);
