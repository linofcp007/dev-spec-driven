#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — human approval guard (opt-in, zero-dependency).
 *
 * Wired from hooks/hooks.json as PreToolUse, matcher
 * ^(Bash|PowerShell|Monitor|Write|Edit|NotebookEdit|(mcp__.+__)?(spec_approve|spec_feature|spec_init|spec_add_track)|mcp__(?!plugin_dev-spec-driven_spec-driven__).+)$
 * (NotebookEdit, and — 1.46 X-1 — every MCP tool of a server but dev-spec's own: a path argument of any key, at any depth).
 * An approval is the human's act, but an agent can call spec_approve (force: true included) or run `dev-spec approve` itself.
 * This hook does NOTHING unless the project opted in (`.specs/roadmap.json` meta.approvalGuard "ask" | "deny" —
 * spec_init {approvalGuard} / `dev-spec init --approval-guard ask|deny`). Then an agent's approval — spec_approve under any MCP
 * server prefix, spec_feature {action: "remove", confirm: true}, `dev-spec approve …` / `dev-spec feature remove … --yes`
 * through the Bash / PowerShell / Monitor tool (read in that shell's own syntax: escapes, line continuations, $'…', $( ),
 * heredocs, PowerShell's --%), or a guard-down action — lowering this guard (spec_init {approvalGuard} / `init --approval-guard`),
 * weakening what it stands for (evidence observed → reported, clearing / dropping approval roles, removing / changing a project
 * check, the stop gate or the edit guard turned down, +tdd / +ai turned off), a shell command writing .specs/roadmap.json,
 * a .state.json or a harness-observed log (a redirection, a writer, `dev-spec merge-state`, git's in-place restores; 
 * through a glob, a brace expansion, a variable, a whole folder, an extractor, a link to .specs/, text fed to a shell), or a
 * Write / Edit / NotebookEdit (or another MCP server's file tool) of .specs/roadmap.json, of a feature's .state.json or
 * of an .execution/observed.jsonl — also through a folder linked to .specs/ (its real path) — gets:
 *   ask  → permissionDecision "ask": the user confirms or declines (the reason names the feature, phase(s), role and, loudly,
 *          --force). Claude Code shows it in auto mode too; only bypass-permissions mode may skip it (dontAsk refuses it);
 *   deny → permissionDecision "deny" (auto mode included): the reason tells the agent approvals are the
 *          human's — the user runs it in their own terminal or with Claude Code's `!` prefix, and the agent stops and asks.
 * spec.approvalGuardDecision decides (pure; the engine is loaded only once some candidate project has the guard on). A guardrail
 * against accidents and casual workarounds, not a sandbox: an inline or written script is not read.
 *
 * It NEVER blocks on its own trouble BEFORE the pre-check passes: a malformed payload or any error there exits 0 silently — past it
 * (a guarded project, a call that may be an approval) an engine failure ASKS. As a process (1.41.1) it decides in a worker under a
 * deadline, and no answer by it asks (runAsProcess, below), a worker held in a native call that never returns included (1.50). It FAILS CLOSED on a
 * roadmap.json that exists and doesn't parse: the strictest "approvalGuard": "ask" | "deny" its raw text names still holds
 * (appending a byte to the file must not switch the guard off; a BOM-less UTF-16 file is read through its NULs), on a missing one
 * while the .specs/ holds features (ask), on a projectDir that is no local path (a bad file:// URI — ask), and
 * on a payload that arrived only in part (the 2 s stdin safety net) naming dev-spec / .specs / dev-guardian / an approval tool: ask. It
 * is cheap: a tool call that can't be an approval (a Bash command naming neither dev-spec nor .specs, a Write / Edit of a file whose path
 * names no .specs/) exits before any file read; otherwise one raw read of roadmap.json (UTF-8 or UTF-16 — hook-utils.js) per
 * candidate project (hook-utils.js approvalProjects: the session's cwd and the nearest .specs/ above it, CLAUDE_PROJECT_DIR,
 * SPEC_PROJECT_DIR, the project the call names — MCP projectDir, CLI --project, the edited file's — and a command's cd /
 * Set-Location / pushd targets, SPEC_PROJECT_DIR= assignments and the folders holding a .specs/ / .guardian/ it names; each one with
 * the guard on judges the call with its own level and meta, the strictest answer wins; a network path only when it is the
 * session's own or on its share).
 */

const path = require("path");
// The hooks' runner (stdin, the safety net, the one flushed exit) and what the hooks share before the engine loads (hooks/hook-utils.js:
// the probe's readers, editTargets, approvalProjects, parseProjectDir — each loading the probe on first use, past the cheap pre-check).
const HU = require("./hook-utils.js");
const { runHook, probe } = HU;

const LEVELS = ["off", "ask", "deny"];
// The tools that run a shell command — Monitor too (it runs its command in the Bash tool's shell).
const SHELLS = new Set(["Bash", "PowerShell", "Monitor"]);
// the file-editing tools, on .specs/roadmap.json, a feature's .state.json or a harness-observed log only.
// NotebookEdit (its notebook_path): 1.25.1.
const EDITS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
// (dev-spec's approval-shaped tools under any prefix — probe.js RE_APPROVAL_MCP; every other MCP server's tool by the strings of its
// input — probe.js mcpPathArgs, hooks.json's matcher approvalHookMatcher; the guarded files by path — probe.js guardedFileOf, the
// engine's approvalGuardedFile. The probe loads only once the call may be one of them.)
// A path under .specs/ or .guardian/ — where the guarded files live (.guardian/baseline.json and .specs/guardian.cjs: dev-guardian's
// gate, 1.30 — the engine counts them only while a check runs it).
const RE_GUARDED_DIR = /(?:^|[\\/])\.(?:specs|guardian)(?:[\\/]|$)/i;
// A Write / Edit target that can't be one: its text names no .specs, no 8.3 short name (`SPECS~1`, `ROADMA~1.JSO`) and none of
// the guarded file names (a trailing dot or space too: Win32 drops it) — through a folder linked to .specs/ (`sx/roadmap.json`) only its
// real path names .specs.
const RE_EDIT_MAYBE = /\.specs|\.guardian|~\d|(?:^|[\\/])(?:roadmap\.json|\.state\.json|observed\.jsonl|guardian\.cjs|baseline\.json)[\s.]*$/i;
// The hook's pre-check — hook-utils.js candidate, ONE predicate: approvalProjects reads the unread tail past 64 KB with it too (1.45
// review 3, R3G-4).
const candidate = HU.candidate;
// An MCP file tool's input may touch a guarded file only if its text names .specs (also %-encoded), a guarded name or a short name —
// or (FX1-X1, review 1 R1-MCPX1-02) it holds a file: URL whose path, as either reader decodes it (probe.js mcpPathArgs, in the worker:
// the hook's fileUriToPath and Node's fileURLToPath), may name one. RE_FILE_URL_TEXT finds a file: scheme in the input's JSON text (its
// tabs and line breaks — which the URL parser drops anywhere — written \t \n \r there); then fileUrlText reads the whole text as the
// readers decode a path: those escapes dropped — an escaped backslash `\\` kept whole, as JSON reads it (fix round 2, R2-GUARD-01: a
// backslash before an r-initial name lost its `r`, `sx\roadmap.json` read as `sx\oadmap.json`) — then every %-escape decoded
// (unescape: %XX of any byte and %uXXXX — more than the readers decode, never less: the guarded names are ASCII; the readers change a
// path's characters in no other way a name could come from) — a superset of their names, two native passes, no JS call per character,
// no throw (R2-GUARD-05: a callback per %-escape kept the main thread ~2 s on a 16 M-character payload). The main thread never parses a
// URL: 1,000,000 strings `file:a` cost Node's reader ~12 s of throws — past Claude Code's 10 s timeout, which lets the call through
// (10-guards-hooks-cost.js pins the main thread's cost on such payloads as counts: no parse, no callback).
const RE_MCP_MAYBE = /\.specs|%2especs|\.guardian|%2eguardian|roadmap\.json|\.state\.json|observed\.jsonl|guardian\.cjs|~\d/i;
const RE_FILE_URL_TEXT = /f(?:\\[tnr])*i(?:\\[tnr])*l(?:\\[tnr])*e(?:\\[tnr])*:/i;
const fileUrlText = (text) => unescape(text.replace(/(\\\\)|\\[tnr]/g, "$1"));
// A roadmap.json that doesn't parse: the strictest level its raw text names (fail closed) — the engine's rawApprovalGuard.
const RE_RAW_GUARD = /"approvalGuard"\s*:\s*"\s*(ask|deny)\s*"/gi;
// a payload cut short — what it may be about (dev-spec, .specs/, an approval-shaped MCP tool, dev-guardian's gate: `dev-guardian
// baseline update`, .guardian/baseline.json — 1.30, review 9; the probe's pre-filter word, APPROVAL_CANDIDATE_TESTS, is the same).
const RE_PARTIAL = /dev-?spec|\.specs|guardian|spec_(?:approve|feature|init|add_track)/i;

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// (1.46 X-1, tests only) DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT=1 takes decide's early exit for a non-verb MCP tool out, so a test compares
// the answers with and without it (the equivalence row). Off, the call only goes on to the engine, which answers the same: never looser.
const earlyExitOff = () => process.env.DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT === "1";

// meta.approvalGuard, read raw (the engine is loaded only for a guarded project) → { level: 0 off · 1 ask · 2 deny, meta, held? }:
// 1.46 the stricter of the tracked level (trackedLevel) and the guards' floor — the repository's record, every repository the folder
// lies in (probe.js ratchetFloorRaw; a record that can't be read: ask at least) —, the meta's guard settings lifted the same way
// (ratchetMeta, against the EFFECTIVE tracked guard: what a spec_init / `init` change is compared with). held: { level, tracked } when the
// record is what raised the level (the reason says so). The engine's approvalGuardLevel / ratchetedMeta read the same.
function rawLevel(dir) {
  const t = trackedLevel(dir);
  const P = probe();
  const f = P.ratchetFloorRaw(dir);
  if (!f) return t;
  const fr = Math.max(0, P.ladderRank("approvalGuard", f.approvalGuard));
  const out = { level: Math.max(t.level, fr) };
  if ("meta" in t) out.meta = P.ratchetMeta(t.meta, f, P.userGuardDefault());
  if (fr > t.level) out.held = { level: LEVELS[fr], tracked: LEVELS[t.level] };
  return out;
}
// the tracked level and meta: this checkout's .specs/roadmap.json → { level, meta } (meta = the parsed roadmap.json meta, undefined when
// the file is broken). UTF-8 or UTF-16 with a BOM (Windows PowerShell 5.1's Out-File: read as UTF-8 it was "off").
function trackedLevel(dir) {
  const file = path.join(dir, ".specs", "roadmap.json");
  // (1.41.1) a roadmap.json that is a LINK reads as gone — the engine's read gate never reads through it (approvalRoadmapGone): fail
  // closed at ask while the .specs/ holds features, as for a deleted one (its target's meta is never read). So does anything else that
  // is no regular file (review 2, R2H-F1): a FIFO, a device, a socket, a folder — never opened by its lstat, and opened without
  // waiting and judged by its fd after (probe.js readRegularText: a swap after the lstat): a FIFO's read never returns. Opened ONLY
  // when the lstat says a regular file (review 3, R3H-F3): an lstat that throws reads as gone too — through \\wsl.localhost\ a Linux
  // FIFO's lstat throws EISDIR, and win32 has no O_NONBLOCK, so its open waited for a writer. Missing (ENOENT) is the same answer.
  const st = lstatOf(file);
  if (!st || !st.isFile()) return { level: roadmapGone(dir) ? 1 : 0 };
  let text;
  try {
    text = probe().readRegularText(file);
  } catch (e) {
    // missing while the .specs/ holds features (a feature folder's .state.json) — deleted: fail closed at ask, as
    // the engine's approvalGuardLevel (meta unknown). Missing in a .specs/ without features, or unreadable: out of the way.
    return { level: e && e.code === "ENOENT" && roadmapGone(dir) ? 1 : 0 };
  }
  if (text === null) return { level: roadmapGone(dir) ? 1 : 0 };
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    let level = 0; // broken → fail closed: the strictest level its text still names — NULs taken out (a BOM-less UTF-16 file)
    for (const m of text.replace(/\0/g, "").matchAll(RE_RAW_GUARD)) level = Math.max(level, LEVELS.indexOf(m[1].toLowerCase()));
    return { level };
  }
  const meta = isObj(j) && isObj(j.meta) ? j.meta : undefined;
  const v = meta ? meta.approvalGuard : undefined;
  return { level: Math.max(0, LEVELS.indexOf(typeof v === "string" ? v.trim().toLowerCase() : "")), meta: meta || {} };
}
// The candidate folders' levels ([{ dir, level, meta }] — rawLevel each) → the first of the strictest: { level, dir, meta }.
const levelsOf = (dirs) => dirs.map((d) => Object.assign({ dir: d }, rawLevel(d)));
function strictest(levels) {
  let level = 0, dir = null, meta, held;
  for (const l of levels) if (l.level > level) ({ level, dir, meta, held } = l);
  return { level, dir, meta, held };
}
const sessionEnv = () => ({ CLAUDE_PROJECT_DIR: process.env.CLAUDE_PROJECT_DIR, SPEC_PROJECT_DIR: process.env.SPEC_PROJECT_DIR });

// A partial payload's text names what partial() reads: dev-spec, .specs/, dev-guardian, an approval tool (an 8.3 alias of a guarded name
// too, on win32 — SPECS~1, GUARDI~1: the pre-filter's own test, probe.js mayShortName).
const partialNames = (text) => RE_PARTIAL.test(text) || (process.platform === "win32" && probe().mayShortName(text));
// stdin never ended within the safety net's 2 s — the payload is partial (it doesn't parse) — or (1.41.1) it was past the hook's read
// limit (MAX_INPUT: its head alone was kept). When its text names dev-spec, .specs/, dev-guardian or an approval tool and a project the
// session may be in has the guard on: ask (it used to exit 0 — allowed). opts.onLevel: decide's.
function partial(raw, opts = {}) {
  const text = String(raw || "");
  if (!partialNames(text)) return null;
  let cwd = null;
  const m = /"cwd"\s*:\s*"((?:[^"\\]|\\.){1,4096})"/.exec(text);
  if (m) try { cwd = JSON.parse('"' + m[1] + '"'); } catch { cwd = null; }
  const s = strictest(levelsOf(HU.approvalProjects({ cwd: cwd || process.cwd(), env: sessionEnv() })));
  if (typeof opts.onLevel === "function") opts.onLevel(s);
  if (!s.level) return null;
  try {
    const spec = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
    const r = spec.approvalGuardDecision({ hook_event_name: "PreToolUse" }, LEVELS[s.level], { lang: spec.projectLang(s.dir), meta: s.meta, partial: true });
    if (r.decision !== "ask") return null;
    return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: r.reason } };
  } catch {
    return failClosed(s.meta);
  }
}
// a .specs/ without roadmap.json that holds features (a feature folder's .state.json) — rawLevel fails closed on it. A folder that
// is a link (its Dirent: no folder) or a .state.json that is one holds no feature — the engine's read gate reads them as absent (1.41.1).
function roadmapGone(dir) {
  const fs = require("fs");
  const root = path.join(dir, ".specs");
  try {
    return fs.readdirSync(root, { withFileTypes: true }).some((d) => {
      if (!d.isDirectory() || d.name.startsWith(".")) return false;
      const st = lstatOf(path.join(root, d.name, ".state.json"));
      return !!st && !st.isSymbolicLink();
    });
  } catch {
    return false;
  }
}
// lstat, never followed → the Stats or null.
function lstatOf(p) {
  try { return require("fs").lstatSync(p); } catch { return null; }
}
// past the pre-check — a project the call may act on has the guard on and the call may be an approval —
// the engine failed (a broken install, an exception): ASK, never a silent allow. The reason comes from the i18n tables when they load
// (the project's language as its raw meta names it), else the prompt goes without one. why (1.41.1): "error", or "timeout" — no
// decision by the deadline (seconds: the deadline, shown).
function failClosed(meta, why = "error", seconds) {
  let reason;
  try {
    const i18n = require(path.join(__dirname, "..", "mcp", "lib", "i18n.js"));
    const A = i18n.msg(i18n.normalizeLang(meta && typeof meta.lang === "string" ? meta.lang : "en")).approvalGuard;
    reason = A.ask(A.action({ kind: "unreadable", why, seconds }), false, meta && meta.approvalGuard); // at deny it says so (it asks, never refuses)
  } catch {
    reason = undefined;
  }
  const out = { hookEventName: "PreToolUse", permissionDecision: "ask" };
  if (typeof reason === "string") out.permissionDecisionReason = reason;
  return { hookSpecificOutput: out };
}

// The pre-check — what the payload's text alone says, nothing read from disk: null (it can't be an approval — silent) or the call's parts
// { ti, command, fp, mcpFile }. decide's first step, and the main thread's whole share of the hook as a process (needsDecision).
function preCheck(payload) {
  if (!isObj(payload)) return null;
  const event = payload.hook_event_name || payload.hookEventName || "";
  if (event && event !== "PreToolUse") return null;
  const tool = typeof payload.tool_name === "string" ? payload.tool_name : typeof payload.toolName === "string" ? payload.toolName : "";
  const ti = isObj(payload.tool_input) ? payload.tool_input : isObj(payload.toolInput) ? payload.toolInput : {};
  const command = SHELLS.has(tool) && typeof ti.command === "string" ? ti.command : null;
  const fpRaw = EDITS.has(tool) ? (typeof ti.file_path === "string" ? ti.file_path : typeof ti.notebook_path === "string" ? ti.notebook_path : null) : null;
  const fp = fpRaw && RE_EDIT_MAYBE.test(fpRaw) ? fpRaw.trim() : null;
  // the shell and edit tools are known by name; any other tool here is an MCP one — dev-spec's approval-shaped tool, or (1.46 X-1) ANY
  // other server's tool whose input names .specs or a guarded file at all, whatever the tool's name says (no engine load else). Its
  // text: JSON.stringify of the input — one that throws (nested past this Node's stack) goes on to the worker, never silent.
  const other = command === null && !EDITS.has(tool) && !SHELLS.has(tool);
  const approvalTool = other && probe().RE_APPROVAL_MCP.test(tool);
  let mcpFile = false;
  if (other && !approvalTool) {
    try {
      const text = JSON.stringify(ti);
      mcpFile = RE_MCP_MAYBE.test(text) || (RE_FILE_URL_TEXT.test(text) && RE_MCP_MAYBE.test(fileUrlText(text)));
    } catch { mcpFile = true; }
  }
  if (!approvalTool && !(command && candidate(command)) && !fp && !mcpFile) return null;
  return { ti, command, fp, mcpFile, tool };
}
// The hook's decision on one payload → the object it prints (ask / deny) or null (silent). opts.timedOut: the stdin safety net fired —
// a payload that doesn't parse is a partial one. opts.onLevel(s) (the process's worker, 1.41.1): called once the candidate projects'
// strictest level is known — s = { level, dir, meta } (level 0: no project the call may act on has the guard on).
function decide(raw, opts = {}) {
  let payload;
  try {
    payload = JSON.parse(raw || "{}");
  } catch {
    return opts.timedOut ? partial(raw, opts) : null;
  }
  const pre = preCheck(payload);
  if (!pre) return null;
  // (FX1-X1, review 1 R1-MCPX1-01) an MCP call's strings — every one, no bound — are read inside ONE file-system memo (probe.js
  // withFsMemo): the hook's walk and the engine's share it, an identical string is read once, a folder's realpath and listing once.
  return pre.mcpFile ? probe().withFsMemo(() => judge(payload, pre, opts)) : judge(payload, pre, opts);
}
// decide past the pre-check: the edited paths, the candidate projects and their levels, the engine.
function judge(payload, pre, opts) {
  const { ti, command, fp, mcpFile, tool } = pre;
  const cwd = typeof payload.cwd === "string" && payload.cwd.trim() ? payload.cwd.trim() : null;
  // the edited path as the file system reads it — `./`, `..`, an NTFS stream, an 8.3 short name and a folder linked
  // to .specs/ (hook-utils editTargets, the engine's approvalEditTargets); an MCP call's strings once each.
  const paths = fp ? [fp] : mcpFile ? [...new Set(probe().mcpPathArgs(ti, HU.fileUriToPath))] : [];
  const touched = paths.flatMap((p) => HU.editTargets(p, cwd)).filter((t) => RE_GUARDED_DIR.test(t));
  const edited = touched.find((t) => probe().guardedFileOf(t)) || null;
  if (fp && !edited) return null;
  if (mcpFile && !touched.length) return null;
  // (1.46 X-1) an MCP tool without a file verb names no guarded FILE: the engine reads such a tool's arguments as guarded files only
  // (approvalGuardDecision's covering split, probe.js isMcpFileTool), so its answer is null at every level — return before the
  // candidates' levels and the engine (an e2e walk's screenshot per criterion into .specs/<F>/.execution/e2e/ would load the engine
  // each time, and under load meet the deadline's ask). What the exit skips beside the engine (FX1-X1, review 1 R1-MCPX1-04): FX1's
  // ask when the call names more project folders than approvalProjects reads (12 — `truncated`, below) and none read is guarded — such
  // a call naming no guarded file is silent with the exit, asked without it. mcp/tests/10-guards-mcp-args.js pins both (this exit on
  // and off: the same answers, but that ask).
  if (mcpFile && !edited && !probe().isMcpFileTool(tool) && !earlyExitOff()) return null;

  // The projects this call may act on: the one it names (MCP projectDir, CLI --project, the edited file's, a cd target, a
  // SPEC_PROJECT_DIR= assignment), then the session's (its cwd and the nearest .specs/ above it, the exported anchors).
  // an MCP projectDir read as the MCP server reads it (hook-utils parseProjectDir — a file:// URI is its
  // path; a relative one from the server's folder: Claude Code starts it in CLAUDE_PROJECT_DIR — and from the session's, a superset).
  // A file:// URI that is no local path can't be placed: the call is asked, whatever the level. ('..' and a network path — which the
  // server refuses — go to approvalProjects as before: a '..' path is read, a network one only on the session's share.)
  let named = [];
  let unreadableProject = false;
  if (touched.length) named = [...new Set(touched.map((t) => probe().specsParentOf(t)))];
  else if (!command) {
    const bases = [process.env.CLAUDE_PROJECT_DIR, process.env.SPEC_PROJECT_DIR, cwd].filter((b) => typeof b === "string" && b.trim() && !HU.unexpandedVar(b));
    for (const b of bases.length ? bases : [process.cwd()]) {
      const pd = HU.parseProjectDir(ti.projectDir, b);
      if (pd.code === "project-uri") unreadableProject = true;
      else if (pd.code) named.push(ti.projectDir);
      else if (pd.dir) named.push(pd.dir);
    }
  }
  const cands = HU.approvalProjects({ cwd, env: sessionEnv(), named, command: command || "" });
  const levels = levelsOf(cands);
  const s = strictest(levels);
  // (FX1) a folder the call names past the candidates' bounds was not read (hook-utils approvalProjects' truncated): it may be a
  // project at deny — ask, whatever the read ones answer; (FX2, R2G-7) a folder git runs in that the reader cannot place (unplaced):
  // the engine judges the call at ask at least (it reads that folder as uncertain) — never a return before it
  if ((unreadableProject || cands.truncated || cands.unplaced) && s.level < 1) s.level = 1;
  // (1.46 AUTO) the user's `--autopilot away` grant raises every ask to deny: nobody is there to answer it, and an ask can be answered
  // by a PermissionRequest hook, --permission-prompt-tool or an SDK host's callback. hooks/autopilot-hook.js awayRaise — the SESSION's
  // grant, never removed here (not grantOf: its prompt_id compare removes a grant, and this hook enforces). Stricter only: an off stays
  // off, a deny stays deny; read only while some level is ask (no lstat otherwise); any throw → no raise. The floor (rawLevel) and FX1 /
  // FX2's ask are already in: both are raised. In memory, for this call — nothing is written. Each level raised is marked (`away`): the
  // engine's reason says ask, raised while away — never "meta.approvalGuard: deny" — and so does the deadline's ask (knownOf).
  let away = null; // (read once, the first time some level is ask)
  const raise = (ls) => {
    if (!ls.some((l) => l.level === 1)) return;
    if (away === null) try { away = require("./autopilot-hook.js").awayRaise(payload) === true; } catch { away = false; }
    if (away) for (const l of ls) if (l.level === 1) { l.level = 2; l.away = true; }
  };
  raise([s, ...levels]);
  if (typeof opts.onLevel === "function") opts.onLevel(s);
  // (1.52) the projects in a folder the command removes, moves or mirrors over whole (the engine's reading of it: folders; the disk's:
  // hook-utils approvalProjects' within), each with its own level — asked last, where nothing refused the call; with a folder unread
  // (truncated), the ask stands
  const folders = new Set(), guarded = s.level > 0;
  const within = () => {
    const more = cands.truncated ? [] : levelsOf(cands.within(folders)).filter((l) => l.level > 0);
    raise(more);
    if (more.length && typeof opts.onLevel === "function") opts.onLevel([s, ...more].reduce((a, b) => (b.level > a.level ? b : a)));
    return more;
  };
  if (!guarded && !(cwd && cands.near())) return null;

  // Past the pre-check: an engine failure asks (failClosed), it never allows silently.
  try {
    const spec = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
    if (!guarded) spec.approvalGuardDecision(payload, "deny", { project: cwd, later: false, folders }); // (its folders alone)
    // Each candidate project with the guard on judges the call with ITS level and meta (its checks — dev-guardian's gate guards its
    // files only where a check runs it), the strictest project's first; the strictest answer wins (a later one only when stricter).
    // review 9: one meta (the strictest level's) judged every project's files — sub/.guardian/baseline.json of a nested project whose
    // check runs, from a stricter outer one without it, went through.
    const rank = (d) => Math.max(0, LEVELS.indexOf(d));
    // (1.49) the file system last, after EVERY project's reading of the text: a folder that never answers must not hold up another project's
    // refusal (opts.later — guards.js, the folders of a recursive delete), so those are asked in a second round, where nothing stopped the call
    const ask = (j, later) => {
      const dir = j.dir || cwd || process.cwd();
      // resolveFeature (as the MCP server): the prompt and the command name the feature the engine will act on
      // in that project — its slug — never the raw argument (slugify drops text in other scripts, which must not reach the prompt).
      const resolveFeature = (n) => { const f = spec.existingFeature(dir, n); return f.ok ? f.slug : null; };
      // project (1.45): the folder this answer guards — where a git pathspec resolves to, the one .specs/ an exclude may remove
      return spec.approvalGuardDecision(payload, LEVELS[j.level], { lang: spec.projectLang(dir), meta: j.meta, resolveFeature,
        uriPath: HU.fileUriToPath, projectUnreadable: unreadableProject, project: dir, held: j.held, away: j.away === true, later, folders, memo: j.memo || (j.memo = {}) });
    };
    // (1.50, review 3: R3-GUARD-03) 1.49's folders in the second ("first"), the folders 1.50's added readings ask about in a third,
    // after every project's second: one of theirs that never answers must not hold up a refusal 1.49 gave
    let r = null;
    const rounds = (round) => {
      for (const later of [false, "first", true]) {
        const left = [];
        for (const j of round) {
          const one = ask(j, later);
          if (one.later) left.push(j);
          if (!r || rank(one.decision) > rank(r.decision)) r = one;
          if (r.decision === "deny") break;
        }
        // (1.50, review 2: R2-GUARD-01) an ask with folders left to ask about goes on to them: a refusal they give is the answer
        if (r.decision === "deny" || cands.truncated || !left.length) break;
        round = left;
      }
    };
    if (guarded) rounds([s, ...levels.filter((l) => l.level > 0 && l.dir !== s.dir)]);
    const sub = r && r.decision === "deny" ? [] : within();
    if (sub.length) rounds(sub);
    if (!r) return null;
    if (r.decision !== "ask" && r.decision !== "deny") return cands.truncated ? failClosed(s.meta, "projects") : null;
    const out = { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: r.decision, permissionDecisionReason: r.reason } };
    if (r.userNote) out.systemMessage = r.userNote; // deny: the reason goes to the agent — the user sees the command to run
    return out;
  } catch {
    return guarded ? failClosed(s.meta) : null;
  }
}

// ---- as a process (hooks/hooks.json): a decision by the deadline (1.41.1, review 1 of the glob fix) --------------------------------
// A PreToolUse hook past Claude Code's timeout lets the call through (code.claude.com/docs/en/hooks), so a reader that takes long — a
// super-linear shape, a huge payload, a slow disk — was a way past the guard (R1, S1-F1 / F2 / F3). The main thread arms the deadline at
// the process's start (DEADLINE_MS from it, process.uptime), reads stdin (≤ MAX_PAYLOAD characters) and runs the pre-check alone
// (needsDecision: a call that can't be an approval exits here, silent — no worker, nothing read from disk; a payload past MAX_INPUT is
// never parsed on the main thread: it goes to the worker whole). EVERYTHING else — the candidate projects, their roadmap.json, the
// engine, the decision — runs in a worker_threads worker with a heap limit (WORKER_LIMITS), this same file. No answer by the deadline,
// a worker error, its exit without an answer, an out-of-memory, a worker that could not start: ASK (failClosed: why "timeout" /
// "error", in the project's language once the worker named it — the worker tells the candidate projects' strictest level before it
// loads the engine; silent when it told level 0: no project the call may act on has the guard on). A payload past MAX_PAYLOAD — more
// than the hook holds — asks whatever the level (why "partial"). hooks.json's timeout (10 s) minus DEADLINE_MS is the margin for the
// process's start and the answer's write (measured: claude-code-integration.md → Human approval guard). Node ends a
// process only once its workers have: one held in a native call that never returns (a dead network share, a device made where no reader
// looks) kept it past Claude Code's timeout — since 1.50 the process ends itself, its answer written. The readers before the engine
// still open no file that is not a regular one (probe.js openRegular), and the engine's read gate reads none below .specs/ (files.js).
// DEV_SPEC_TEST_APPROVAL_DEADLINE_MS lowers the deadline (tests only: the hermetic chains keep DEV_SPEC_TEST_*; it never raises it).
const DEADLINE_MS = 6000;
const STUCK_MS = 500; // past the deadline: how long the worker has to end before the hook answers without it
const MAX_INPUT = 16 * 1024 * 1024; // past this many characters the main thread parses nothing: the worker gets the payload whole
const MAX_PAYLOAD = 64 * 1024 * 1024; // past this many, the hook does not hold the payload (runHook drains the rest): ask
const WORKER_LIMITS = { maxOldGenerationSizeMb: 512, maxYoungGenerationSizeMb: 64, stackSizeMb: 8 };
function deadlineMs(env = process.env) {
  const v = Number(env.DEV_SPEC_TEST_APPROVAL_DEADLINE_MS);
  return env.DEV_SPEC_TEST_APPROVAL_DEADLINE_MS !== undefined && env.DEV_SPEC_TEST_APPROVAL_DEADLINE_MS !== "" && Number.isFinite(v) && v >= 0 ? Math.min(v, DEADLINE_MS) : DEADLINE_MS;
}
// The main thread's share of decide: may the payload need a decision? Its pre-check passes; a payload past MAX_INPUT (never parsed here:
// the worker decides on it whole); or a payload that doesn't parse, cut short by the safety net, that names what partial() reads.
// false: silent, no worker.
function needsDecision(raw, opts = {}) {
  const text = String(raw || "");
  if (text.length > MAX_INPUT) return true;
  let payload;
  try {
    payload = JSON.parse(text || "{}");
  } catch {
    return !!opts.timedOut && partialNames(text);
  }
  return preCheck(payload) !== null;
}
function runAsProcess() {
  const { Worker } = require("worker_threads");
  const deadline = deadlineMs();
  let late = false, settle = null, known = null; // known: the worker's strictest level once it read the projects ({ level, meta })
  // the answer without the worker's: silent once it said no project has the guard on (level 0), else ask — in the project's language
  // once the worker named it
  const failed = (why) => (known && known.level === 0 ? null : failClosed(known && known.meta, why, Math.ceil(deadline / 1000)));
  // Past the deadline the worker is ended first, then the answer is written. (1.50) One held in a native call does not end (STUCK_MS), and
  // Node joins its workers at exit — past Claude Code's timeout, which lets the call through: this process then ends itself the hard way,
  // the answer already flushed (runHook). Its exit code is not 0; Claude Code reads the answer all the same.
  let worker = null;
  setTimeout(() => {
    late = true;
    if (worker) worker.terminate();
    if (settle) setTimeout(() => { if (settle) settle(failed("timeout")); }, worker ? STUCK_MS : 0);
  }, Math.max(0, deadline - process.uptime() * 1000));
  process.on("exit", () => { if (late && worker) process.kill(process.pid, "SIGKILL"); });
  runHook((raw, opts) => {
    if (opts.tooBig) return failClosed(undefined, "partial"); // past MAX_PAYLOAD: not held, so not read — ask, whatever the level
    const timedOut = !!opts.timedOut;
    if (!needsDecision(raw, { timedOut })) return null;
    if (late) return failed("timeout");
    return new Promise((resolve) => {
      settle = (out) => { settle = null; resolve(out); };
      let w;
      try {
        w = new Worker(__filename, { workerData: { approvalHook: true, raw, timedOut }, resourceLimits: WORKER_LIMITS, stdout: true });
      } catch {
        return settle(failed("error"));
      }
      worker = w;
      w.on("message", (m) => {
        if (isObj(m) && isObj(m.known)) known = m.known;
        else if (isObj(m) && "out" in m && settle) settle(m.out);
      });
      w.on("error", () => { if (settle) settle(failed("error")); });
      w.on("exit", () => { worker = null; if (settle) settle(failed(late ? "timeout" : "error")); });
    });
  }, { maxInput: MAX_PAYLOAD });
}
// What the worker tells the main thread once the strictest level is known (s = decide's): the level (0: silent on a failure) and the
// meta the deadline's ask is worded from — at ask when the user's away grant raised it (s.away, 1.46: the ask never says deny).
const knownOf = (s) => ({ level: s.level, meta: { lang: s.meta && typeof s.meta.lang === "string" ? s.meta.lang : undefined, approvalGuard: s.away === true ? "ask" : LEVELS[s.level] } });
// The worker: decide on the payload the main thread handed it (whole — parsed here when it was past MAX_INPUT), the strictest level
// told as soon as it is known.
function runAsWorker() {
  const { parentPort, workerData } = require("worker_threads");
  const onLevel = (s) => parentPort.postMessage({ known: knownOf(s) });
  parentPort.postMessage({ out: decide(workerData.raw, { timedOut: workerData.timedOut, onLevel }) });
}

module.exports = { decide, candidate, needsDecision, deadlineMs, knownOf, DEADLINE_MS, STUCK_MS, MAX_INPUT, MAX_PAYLOAD, WORKER_LIMITS };
// As a process: the main thread (runAsProcess), or the worker it starts (the same file, its workerData marked — whatever require.main
// says there).
{
  const wt = require("worker_threads");
  if (!wt.isMainThread && isObj(wt.workerData) && wt.workerData.approvalHook === true) runAsWorker();
  else if (wt.isMainThread && require.main === module) runAsProcess();
}
