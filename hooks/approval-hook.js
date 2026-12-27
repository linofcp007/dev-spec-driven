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
 * deadline, and no answer by it asks (hook-utils.js runByDeadline), a worker held in a native call that never returns included (1.50). It FAILS CLOSED on a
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
const { probe } = HU;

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
// A Write / Edit target that can't be one — hook-utils.js RE_EDIT_MAYBE (1.55: endAsked reads it too, one predicate).
const RE_EDIT_MAYBE = HU.RE_EDIT_MAYBE;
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
    reason = A.ask(A.action({ kind: "unreadable", why, seconds }), false, meta && meta.approvalGuard, meta && meta.unread === true ? A.folderUnread : null); // at deny it says so (it asks, never refuses)
  } catch {
    reason = undefined;
  }
  const out = { hookEventName: "PreToolUse", permissionDecision: "ask" };
  if (typeof reason === "string") out.permissionDecisionReason = reason;
  return { hookSpecificOutput: out };
}

// The pre-check — what the payload's text alone says, nothing read from disk: null (it can't be an approval — silent) or the call's parts
// { ti, command, fp, mcpFile, tool, older, whole }. decide's first step, and the main thread's whole share of the hook as a process (needsDecision).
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
  // (1.52) older: every reading the guard had before; whole: may the command take a folder whole (hook-utils.js wholeCandidate) — a command
  // that only the second takes is judged by that reading alone
  const older = command ? candidate(command) : approvalTool || !!fp || mcpFile, whole = !!command && HU.wholeCandidate(command);
  if (!older && !whole) return null;
  return { ti, command, fp, mcpFile, tool, older, whole };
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
  const { ti, command, fp, mcpFile, tool, older, whole } = pre;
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
  const cands = HU.approvalProjects({ cwd, env: sessionEnv(), named, command: command || "", ps: tool === "PowerShell" });
  const levels = levelsOf(cands);
  const s = strictest(levels), readLevel = s.level;
  // (FX1) a folder the call names past the candidates' bounds was not read (hook-utils approvalProjects' truncated): it may be a
  // project at deny — ask, whatever the read ones answer; (FX2, R2G-7) a folder git runs in that the reader cannot place (unplaced):
  // the engine judges the call at ask at least (it reads that folder as uncertain) — never a return before it
  // — (1.65.1) unread: no project read has the guard on, and the ask says so, never `meta.approvalGuard: ask`
  if (older && (unreadableProject || cands.truncated || cands.unplaced) && s.level < 1) s.level = 1;
  if (s.level > readLevel) s.unread = true;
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
  let stands = null; // (1.57: an answer that stands unless the same decision comes to its end with a proof — settle, below)
  const tell = (l) => { if (typeof opts.onLevel === "function") opts.onLevel(stands ? { ...l, stands } : l); };
  tell(s);
  // (1.52) the folders the command takes whole: judged for each guarded project of the call and, with none, for those a folder it names may hold
  let known = s; // (the strictest project judged so far: no guarded one in the call, the first such folder's)
  const near = (d) => { const l = levelsOf([d])[0]; if (l.level > 0) known = l; return l.level > 0; };
  const guarded = levels.filter((l) => l.level > 0), takes = !!command && (guarded.length > 0 || (whole && !!cwd && HU.nearGuarded(cwd, command, near))); // (1.53: and the files and folders a word names through its values)
  if (!(older && s.level) && !takes) return null;
  if (known !== s) { raise([known]); tell(known); }

  // (1.57) One clean-up has an accept: what the disk proves a plain folder (the engine's opts.proof). The whole decision is taken without it first, as it always
  // was; where the answer hangs on that proof alone (open), it is the answer — and the deadline's, and a failure's (onLevel: stands) — until the same decision,
  // the proof asked for, comes to its end with nothing left to say. The one place an answer is taken back.
  const first = settle(false), held = first.out;
  // (1.58) …and one that stands unless the same command, without the tests that only leave items out of what it does (the engine's withoutLeftOut), is let through: that one does more
  if (held && !first.failed && opts.less !== true && command) {
    const less = (() => { try { return require(path.join(__dirname, "..", "mcp", "lib", "spec.js")).withoutLeftOut(command, tool === "PowerShell" ? "ps" : "bash"); } catch { return null; } })();
    if (less !== null) {
      stands = held;
      tell(known);
      const bare = { ...payload, tool_input: { ...ti, command: less } }, again = preCheck(bare);
      delete bare.toolInput;
      if (!again || !judge(bare, again, { less: true })) return null;
    }
  }
  if (first.asked && typeof opts.onAsked === "function") opts.onAsked(first.asked); // (an ask: what it is about)
  if (!first.open || first.failed || !held) return held;
  stands = held;
  tell(known);
  // (a proof takes the whole answer back, or none of it: one not given, a failure, a folder the call names past those read, what asks beside the clean-up — each
  // of them an answer of its own there — leave the refusal its text had)
  return settle(true).out ? held : null;

  // Past the pre-check: an engine failure asks (failClosed), it never allows silently. → { out, open, asked (the projects an ask is about), failed }
  function settle(proof) {
    let open = false;
    try {
      const spec = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
      // Each candidate project with the guard on judges the call with ITS level and meta (its checks — dev-guardian's gate guards its
      // files only where a check runs it), the strictest project's first; the strictest answer wins (a later one only when stricter).
      // review 9: one meta (the strictest level's) judged every project's files — sub/.guardian/baseline.json of a nested project whose
      // check runs, from a stricter outer one without it, went through.
      const rank = (d) => Math.max(0, LEVELS.indexOf(d));
      const memos = new Map(), judgedDirs = new Set(); // (1.54) the projects judged: what an ask is about, for the after-check (opts.onAsked)
      // (1.49) the file system last, after EVERY project's reading of the text: a folder that never answers must not hold up another project's
      // refusal (opts.later — shell-folders.js, the folders of a recursive delete), so those are asked in a second round, where nothing stopped the call
      const ask = (j, later, more) => {
        const dir = j.dir || cwd || process.cwd();
        judgedDirs.add(dir);
        // resolveFeature (as the MCP server): the prompt and the command name the feature the engine will act on
        // in that project — its slug — never the raw argument (slugify drops text in other scripts, which must not reach the prompt).
        const resolveFeature = (n) => { const f = spec.existingFeature(dir, n); return f.ok ? f.slug : null; };
        // project (1.45): the folder this answer guards — where a git pathspec resolves to, the one .specs/ an exclude may remove
        if (!memos.has(dir)) memos.set(dir, {});
        const one = spec.approvalGuardDecision(payload, LEVELS[j.level], { lang: spec.projectLang(dir), meta: j.meta, resolveFeature,
          uriPath: HU.fileUriToPath, projectUnreadable: unreadableProject, project: dir, held: j.held, unread: j.unread === true, away: j.away === true, later, memo: memos.get(dir), whole: false, proof, ...more });
        open = open || one.open === true;
        return one;
      };
      // (1.50, review 3: R3-GUARD-03) 1.49's folders in the second ("first"), the folders 1.50's added readings ask about in a third,
      // after every project's second: one of theirs that never answers must not hold up a refusal 1.49 gave
      let r = null, round = older && s.level ? [s, ...levels.filter((l) => l.level > 0 && l.dir !== s.dir)] : [];
      for (const later of round.length ? [false, "first", true] : []) {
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
      // (1.52) last, where none of that refused the call: the folders it takes whole — the text read once (removedFolders); for the projects of the
      // call by their text, then by the disk, then for the projects on the disk in those folders, each by its own level
      const W = takes && !(r && r.decision === "deny") ? spec.removedFolders(command, tool === "PowerShell" ? "ps" : "bash", cwd) : null;
      const judged = (js, later, sub, part) => js.some((j) => { const one = ask(j, later, { whole: W, sub, part }); if (!r || rank(one.decision) > rank(r.decision)) r = one; return r.decision === "deny"; });
      // (1.57) "older", then "more": every project by the readings of 1.53 before any by the one 1.57 adds, which takes nothing from them — no project, no time, no
      // budget: where it runs out of those, what they said stands
      const seen = new Set(levels.map((l) => path.resolve(l.dir).toLowerCase()));
      const below = (part) => {
        const subs = levelsOf(spec.wholeProjects(W, part).filter((d) => !seen.has(d.toLowerCase()))).filter((l) => l.level > 0);
        raise(subs);
        for (const l of subs) if (l.level > known.level) known = l;
        if (known !== s) tell(known);
        return subs;
      };
      if (W && !judged(guarded, false, false, "older") && !judged(guarded, true, false, "older")) {
        const subs = below("older");
        if (!judged(subs, true, true, "older") && !judged(guarded, false, false, "more") && !judged(guarded, true, false, "more") && !judged(subs, true, true, "more")) judged(below("more"), true, true, "more");
      }
      const done = (out) => ({ out, open });
      if (!r) return done(null);
      if (r.decision !== "ask" && r.decision !== "deny") return done(older && cands.truncated ? failClosed(wordsOf(s), "projects") : null);
      const out = { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: r.decision, permissionDecisionReason: r.reason } };
      if (r.userNote) out.systemMessage = r.userNote; // deny: the reason goes to the agent — the user sees the command to run
      return { ...done(out), asked: r.decision === "ask" ? [...judgedDirs] : null };
    } catch {
      return { out: known.level ? failClosed(wordsOf(known)) : null, open, failed: true };
    }
  }
}

// ---- as a process (hooks/hooks.json): a decision by the deadline (1.41.1, review 1 of the glob fix) --------------------------------
// hook-utils.js runByDeadline: the main thread reads stdin (≤ MAX_PAYLOAD characters) and runs the pre-check alone (needsDecision: a call
// that can't be an approval exits here, silent — no worker, nothing read from disk; a payload past MAX_INPUT is never parsed on the main
// thread: it goes to the worker whole). EVERYTHING else — the candidate projects, their roadmap.json, the engine, the decision — runs in
// its worker. No answer from it: ASK (failClosed: why "timeout" / "error", in the project's language once the worker named it — the
// worker tells the candidate projects' strictest level before it loads the engine; silent when it told level 0: no project the call may
// act on has the guard on). A payload past MAX_PAYLOAD — more than the hook holds — asks whatever the level (why "partial"). The readers
// before the engine still open no file that is not a regular one (probe.js openRegular), and the engine's read gate reads none below
// .specs/ (files.js).
const MAX_INPUT = 16 * 1024 * 1024; // past this many characters the main thread parses nothing: the worker gets the payload whole
const MAX_PAYLOAD = 64 * 1024 * 1024; // past this many, the hook does not hold the payload (runHook drains the rest): ask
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
// What the worker tells the main thread once the strictest level is known (s = decide's): the level (0: silent on a failure) and the
// meta the deadline's ask is worded from — at ask when the user's away grant raised it (s.away, 1.46: the ask never says deny).
const knownOf = (s) => ({ level: s.level, meta: { lang: s.meta && typeof s.meta.lang === "string" ? s.meta.lang : undefined, approvalGuard: s.away === true ? "ask" : LEVELS[s.level], ...(s.unread ? { unread: true } : {}) }, ...(s.stands ? { stands: s.stands } : {}) });
// …and what an engine failure's ask is worded from: the project's own meta, but for a level only an unread folder gave (1.65.1)
const wordsOf = (s) => (s.unread ? knownOf(s).meta : s.meta);

module.exports = { decide, candidate, needsDecision, rawLevel, deadlineMs: HU.deadlineMs, knownOf, DEADLINE_MS: HU.DEADLINE_MS, STUCK_MS: HU.STUCK_MS, MAX_INPUT, MAX_PAYLOAD, WORKER_LIMITS: HU.WORKER_LIMITS };
HU.runByDeadline({
  file: __filename,
  mark: "approvalHook",
  needs: needsDecision,
  decide: (raw, opts) => decide(raw, { timedOut: opts.timedOut, onLevel: (s) => opts.onLevel(knownOf(s)), onAsked: opts.onAsked }),
  // (1.54) an ask — the worker's, the deadline's, an engine failure's — is marked for the after-check (hooks/after-hook.js): the user
  // approves what the call then changes in the projects it was about (asked: the worker's; none said → every project)
  // (the payload parsed again only on an ask, and never past MAX_INPUT on this thread: its ids are then read from its text)
  settled: (out, raw, asked) => {
    if (!out || !out.hookSpecificOutput || out.hookSpecificOutput.permissionDecision !== "ask") return;
    const text = String(raw || "");
    HU.markAsked(text.length <= MAX_INPUT ? HU.payloadOf(text) : null, text, out, asked);
  },
  // silent once the worker said no project has the guard on (level 0), the answer it already held (stands, 1.57), else ask
  failed: (why, seconds, known) => (known && known.level === 0 ? null : (known && known.stands) || failClosed(known && known.meta, why, seconds)),
  maxInput: MAX_PAYLOAD,
  tooBig: () => failClosed(undefined, "partial"), // past MAX_PAYLOAD: not held, so not read — ask, whatever the level
}, require.main === module);
