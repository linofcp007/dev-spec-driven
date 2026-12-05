#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the read-only review's check (zero-dependency: Node core, hooks/hook-utils.js, cli/git.js's gitRun).
 *
 * A spec-reviewer or spec-verifier never writes; this hook proves it with what git sees, never with the agent's word. Wired from
 * hooks/hooks.json as SubagentStart and SubagentStop (matcher ^(dev-spec-driven:)?spec-(reviewer|verifier)$ — RO_ROLES, re-checked
 * here) and PostToolUse (^(Agent|Task)$), as its own process; hooks/prompt-hook.js asks its `onPrompt` on UserPromptSubmit.
 *
 *   SubagentStart  the record FIRST ({pending}), then the repository's fingerprint → {fp} | {unchecked, why} | {out} (no dev-spec
 *                  project, no git, no repository). Never blocks (Claude Code would not let it).
 *   SubagentStop   the fingerprint again, of the tree it started in (record.root) → clean: the record goes; a difference, or any
 *                  trouble after a good start → VOID: the reviewer is sent back ONCE ({decision: "block"}) to say so and the user
 *                  told (systemMessage). A later stop never blocks and stores the end state; void stays void (a reviewer
 *                  "restoring" in between judged changed code). No record → VOID. {pending} / {unchecked} → UNCHECKED, no git.
 *                  {out} → silent.
 *   PostToolUse    a foreground dispatch's completion (tool_response.status "completed", keyed by tool_response.agentId — never the
 *                  model's subagent_type text): the controller's note — VOID / UNCHECKED; a record whose stop never finished after
 *                  a good start reads VOID — then the record goes. Its pre-filter is ONE stat of that record: 0 mcp/lib modules.
 *   onPrompt       (the dispatcher's branch) the background channel: every verdict of the session not yet said, plus each
 *                  `<task-id>` in the prompt's first 64 KB whose record has none (its stop never finished) — one note, the first
 *                  NOTES_SHOWN reviews worded and the rest counted; every record read and removed. Its pre-filter is ONE stat of
 *                  the session's folder.
 *
 * The fingerprint (all here — the format's only reader): `git rev-parse --show-toplevel --git-path config --git-path config.worktree
 * --git-path info --git-path hooks`, then `git status --porcelain=v2 -z -uall --branch --no-ahead-behind` in that root
 * (GIT_OPTIONAL_LOCKS=0: the hook never writes the index) — HEAD, the branch, every entry line by path (index oids, modes, renames,
 * unmerged, each untracked file), a sha1 of the work-tree bytes of every tracked path whose work tree differs from the index (an
 * lstat first: a link → its target, a folder → "dir", past 32 MB → size + mtime + ctime), git's own files (config,
 * config.worktree, every file of info/ and of the hooks folder, and where each resolves), and LAST (1.46) the same of each untracked
 * file — the start reads them all in what its budget has left or keeps their names only (no `untracked` key: a degraded start is
 * 1.45's, never unchecked); the stop reads the start's set alone. No count bound (lesson 9); a time budget instead — START_MS at the
 * start (past it before the untracked files: unchecked; what that bound hides: a repository whose fingerprint takes longer is never
 * checked), STOP_MS at the stop (past it: VOID). branch.upstream / branch.ab are never compared (a fetch is someone else's state).
 * What decides scratch is git's own ignore rules (.specs/<feature>/.execution/ ignores itself) — never a name list here.
 *
 * The record: os.tmpdir()/dev-spec-readonly/<sha1(session_id), 16 hex>/<agent_id>.json (its state) and <agent_id>.fp.json (the
 * start's fingerprint) — on POSIX dev-spec-readonly-<uid>/, one per user (a shared /tmp) — hook-owned raw fs, never under .specs/ (a
 * committed .specs/.execution would refuse it, and it would sit in the scratch the fingerprint ignores). The folders are 0700 and, on
 * POSIX, this user's (a refused folder: no record → its stop is VOID, naming that folder). Session folders older than 24 h are swept
 * at each start (one readdir of the base). The engine (the facade) loads
 * only to word a void / unchecked note or reason in the project's language.
 *
 * Fail mode (claude-code-integration.md → Each hook's fail mode): it ENFORCES "the review read a fixed tree". The start's trouble is
 * the repository's (UNCHECKED, never a block); the stop's trouble after a good start is the review's (VOID); a malformed payload or
 * an internal throw at the start → silent; a throw at the stop leaves no verdict, which the next note reads as VOID; a record folder
 * removed mid-review is re-created at the stop to leave its VOID (1.46 F5); it blocks once.
 * It cannot see a write git ignores or outside the start tree, one undone before the stop, the bytes of untracked files past the
 * start's budget (names only then), an edit by the holder of a lock that keeps a file unreadable at both ends, refs other than HEAD,
 * the global config — nor a reviewer rewriting its own record (no secret survives between two hook processes). Windows: git lists
 * the files behind an untracked junction, so their bytes are read wherever they live; a POSIX link is its target's name.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const HU = require("./hook-utils.js");

// the read-only roles — hooks.json's SubagentStart / SubagentStop matcher, re-checked here (mcp/tests/09-evidence-agents.js pins it
// to the property: the agents holding a tool of the edit guard, minus the evidence gate's roles)
const RO_ROLES = /^(dev-spec-driven:)?spec-(reviewer|verifier)$/;
const RE_ID = /^[\w-]{1,64}$/; // an agent id names a file
const RE_RECORD = /^([\w-]{1,64})\.json$/;
const START_MS = 3500, STOP_MS = 7000, REVPARSE_MS = 2000; // the budgets (the hook's own timeout is 10 s)
const SWEEP_MS = 24 * 3600 * 1000;
const BIG_FILE = 32 * 1024 * 1024; // past it a file is its size + mtime + ctime, never read
const STATE_MAX = 4 * 1024 * 1024, FP_MAX = 192 * 1024 * 1024; // a record past its bound reads as none (→ VOID)
const SHOWN = 10; // changes worded in a reason or a note (every one is compared, and counted)
const NOTES_SHOWN = 3, MORE_LISTED = 20; // the reviews a prompt's note words in full, then the ones its count line names
const TASK_IDS_IN = 64 * 1024;
const REVPARSE = ["rev-parse", "--show-toplevel", "--git-path", "config", "--git-path", "config.worktree", "--git-path", "info", "--git-path", "hooks"];
const GIT_PATHS = ["config", "config.worktree", "info", "hooks"];
const STATUS = ["status", "--porcelain=v2", "-z", "-uall", "--branch", "--no-ahead-behind"];

let GIT = null;
const gitRunOf = (o) => (o && typeof o.gitRun === "function" ? o.gitRun : (GIT || (GIT = require(path.join(__dirname, "..", "cli", "git.js")))).gitRun);
const clockOf = (o) => (o && typeof o.clock === "function" ? o.clock : Date.now);
const own = (o, k) => (o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const usableSession = (s) => typeof s === "string" && s.trim() !== "" && s.length <= 4096;
const posix = () => process.platform !== "win32" && typeof process.getuid === "function";
const projectOf = (cwd) => HU.probe().sessionProjects({ cwd })[0] || null;

// ---- the record's folders and files --------------------------------------------------------------------------------------------
// one base per user: a POSIX temp folder is shared (/tmp), so another account's folder (another user, or this one under sudo) never
// stands in the way — its name carries the uid; Windows' temp folder is the user's own
const baseDir = () => path.join(os.tmpdir(), posix() ? "dev-spec-readonly-" + process.getuid() : "dev-spec-readonly");
const sessionDir = (sid) => path.join(baseDir(), crypto.createHash("sha1").update(String(sid)).digest("hex").slice(0, 16));
// a folder of ours, as it is: a real folder (never a link), on POSIX this user's and 0700 (tightened when it is ours)
function isOwnDir(d) {
  let st;
  try { st = fs.lstatSync(d); } catch { return false; }
  if (!st.isDirectory()) return false;
  if (!posix()) return true;
  if (st.uid !== process.getuid()) return false;
  if ((st.mode & 0o077) !== 0) { try { fs.chmodSync(d, 0o700); } catch { return false; } }
  return true;
}
function ownDir(d) {
  try { fs.mkdirSync(d, { mode: 0o700 }); } catch (e) { if (!e || e.code !== "EEXIST") return false; }
  return isOwnDir(d);
}
// the record folder the hook refused — the base, then the session's: there (or unreadable) but no folder of ours → its path; absent → null
function refusedDir(dir) {
  for (const d of [baseDir(), dir]) {
    try { fs.lstatSync(d); } catch (e) { return e && e.code === "ENOENT" ? null : d; }
    if (!isOwnDir(d)) return d;
  }
  return null;
}
const files = (dir, id) => ({ state: path.join(dir, id + ".json"), fp: path.join(dir, id + ".fp.json") });
function readJson(file, max) {
  try {
    const st = fs.lstatSync(file);
    if (!st.isFile() || st.size > max) return null;
    const v = JSON.parse(fs.readFileSync(file, "utf8"));
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch { return null; }
}
// written whole or not at all: an exclusive temp twin (a leftover of this pid removed first, never written through) renamed over it
function writeJson(file, value) {
  const tmp = file + "." + process.pid + ".tmp";
  try {
    try { fs.unlinkSync(tmp); } catch { /* none */ }
    fs.writeFileSync(tmp, JSON.stringify(value), { flag: "wx", mode: 0o600 });
    fs.renameSync(tmp, file);
    return true;
  } catch {
    try { fs.unlinkSync(tmp); } catch { /* never written */ }
    return false;
  }
}
const unlink = (f) => { try { fs.unlinkSync(f); } catch { /* gone */ } };
const removeRecord = (f) => { unlink(f.fp); unlink(f.state); };
// the session folders older than SWEEP_MS but this session's — one readdir of the base, never of the temp folder itself
function sweep(base, keep, nowMs) {
  let names;
  try { names = fs.readdirSync(base); } catch { return; }
  for (const n of names) {
    if (n === keep || !/^[0-9a-f]{16}$/.test(n)) continue;
    const d = path.join(base, n);
    try {
      const st = fs.lstatSync(d);
      if (st.isDirectory() && nowMs - st.mtimeMs > SWEEP_MS) fs.rmSync(d, { recursive: true, force: true });
    } catch { /* left for the next sweep */ }
  }
}

// ---- the fingerprint -------------------------------------------------------------------------------------------------------------
// git status --porcelain=v2 -z → { head, branch, entries: {path: its line}, dirty: [the tracked paths whose work tree differs from
// the index], untracked: [the `?` paths] } — null-prototype maps: a path named __proto__ is a path.
function fieldsAfter(s, n) {
  let at = 0;
  for (let k = 0; k < n; k++) { at = s.indexOf(" ", at) + 1; if (!at) return null; }
  return s.slice(at) || null;
}
function porcelainV2(text) {
  const parts = String(text).split("\0");
  const out = { head: null, branch: null, entries: Object.create(null), dirty: [], untracked: [] };
  for (let i = 0; i < parts.length; i++) {
    const s = parts[i];
    if (!s) continue;
    if (s.startsWith("# ")) {
      const m = /^# branch\.(oid|head) (.*)$/.exec(s);
      if (m) out[m[1] === "oid" ? "head" : "branch"] = m[2];
      continue; // branch.upstream / branch.ab: someone else's state (a fetch), never compared
    }
    const k = s[0];
    let file = null, line = s;
    if (k === "1") file = fieldsAfter(s, 8);
    else if (k === "2") { file = fieldsAfter(s, 9); line = s + "\0" + (parts[++i] || ""); } // + its origin path
    else if (k === "u") file = fieldsAfter(s, 10);
    else if (k === "?" || k === "!") file = s.slice(2) || null;
    if (!file) continue;
    out.entries[file] = line;
    if (k === "?") out.untracked.push(file);
    if (k === "u" || ((k === "1" || k === "2") && s[3] !== ".")) out.dirty.push(file); // Y: the work tree against the index
  }
  return out;
}
function contentOf(f) {
  let st;
  try { st = fs.lstatSync(f); } catch { return "none"; }
  if (st.isSymbolicLink()) { try { return "link:" + fs.readlinkSync(f); } catch { return "link"; } }
  if (st.isDirectory()) return "dir";
  if (!st.isFile()) return "special";
  if (st.size > BIG_FILE) return "big:" + st.size + ":" + st.mtimeMs + ":" + st.ctimeMs;
  try { return crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex"); } catch { return "unreadable"; }
}
// git's own files: where each resolves ("path:<name>") and the content of config / config.worktree / each entry of info/ and hooks/
function gitOwnFiles(paths, left) {
  const out = Object.create(null);
  for (const name of GIT_PATHS) {
    const p = paths[name];
    out["path:" + name] = p;
    let st = null;
    try { st = fs.lstatSync(p); } catch { st = null; }
    if (!st) continue;
    if (!st.isDirectory()) { out[p] = contentOf(p); continue; }
    let names = [];
    try { names = fs.readdirSync(p); } catch { out[p] = "unreadable"; }
    for (const n of names) {
      if (left() <= 0) return null;
      out[path.join(p, n)] = contentOf(path.join(p, n));
    }
  }
  return out;
}
// The repository at dir, within the deadline → { fp } | { slow } | { failed: its exit code or error code, spawn: git could not run }.
// only: the stop's list — the untracked paths whose bytes its start read (undefined at the start: every `?` path).
function fingerprint(dir, deadline, now, gitRun, only) {
  const left = () => deadline - now();
  if (left() <= 0) return { slow: true };
  const rp = gitRun(REVPARSE, { cwd: dir, timeout: Math.min(REVPARSE_MS, left()) });
  if (rp.error) return rp.error.code === "ETIMEDOUT" ? { slow: true } : { failed: String(rp.error.code || "error"), spawn: true };
  if (rp.status !== 0) return { failed: rp.status };
  const lines = rp.stdout.replace(/\r?\n$/, "").split(/\r?\n/);
  if (lines.length !== 1 + GIT_PATHS.length || !lines[0]) return { failed: "rev-parse" };
  const root = path.resolve(lines[0]);
  // git prints a --git-path relative to the folder it ran in: resolved against that folder's real path, so the start (the payload's
  // cwd, maybe an 8.3 or linked spelling) and the stop (git's own root) name each file the same way
  let at = path.resolve(dir);
  try { at = fs.realpathSync.native(at); } catch { /* as given */ }
  const paths = Object.create(null);
  GIT_PATHS.forEach((n, k) => { paths[n] = path.resolve(at, lines[k + 1]); });
  if (left() <= 0) return { slow: true };
  const st = gitRun(STATUS, { cwd: root, timeout: left() });
  if (st.error) return st.error.code === "ETIMEDOUT" ? { slow: true } : { failed: String(st.error.code || "error"), spawn: true };
  if (st.status !== 0) return { failed: st.status };
  const p = porcelainV2(st.stdout);
  const hashes = Object.create(null);
  for (const f of p.dirty) {
    if (left() <= 0) return { slow: true };
    hashes[f] = contentOf(path.join(root, f));
  }
  const git = gitOwnFiles(paths, left);
  if (!git || left() <= 0) return { slow: true };
  const fp = { root, head: p.head, branch: p.branch, entries: p.entries, hashes, git };
  // 1.46 RU: the bytes of each untracked file — LAST, in what the deadline has left. The start, past it, keeps names only (as 1.45:
  // no `untracked` key, never UNCHECKED — what that hides: an edit of an untracked file in a repository whose untracked files take
  // longer to read); the stop reads only the start's set (a new untracked path is `added` already) and, past its deadline, is
  // unfinished (→ VOID, the stop's rule). What git lists is read wherever it lives (Windows: the files behind an untracked junction).
  const keys = only || p.untracked;
  const u = Object.create(null);
  for (const k of keys) {
    if (left() <= 0) return only ? { slow: true } : { fp };
    u[k] = contentOf(path.join(root, k));
  }
  fp.untracked = u;
  return { fp };
}
const shortHead = (h) => (typeof h === "string" && /^[0-9a-f]{40,64}$/.test(h) ? h.slice(0, 7) : String(h == null ? "?" : h));
// the differences between two fingerprints → [[kind, …args]] (the kinds: readOnly.change's keys)
function compare(a, b) {
  const out = [];
  if (a.head !== b.head) out.push(["head", shortHead(a.head), shortHead(b.head)]);
  if (a.branch !== b.branch) out.push(["branch", String(a.branch), String(b.branch)]);
  const keysOf = (x, y) => [...new Set(Object.keys(x || {}).concat(Object.keys(y || {})))].sort();
  for (const k of keysOf(a.entries, b.entries)) {
    const x = own(a.entries, k), y = own(b.entries, k);
    if (x === y) {
      if (own(a.hashes, k) !== own(b.hashes, k)) out.push(["again", k]);
      // 1.46 RU: an untracked file of the start whose bytes changed (the stop reads the start's set alone, so b's keys are a's)
      else if (own(a.untracked, k) !== own(b.untracked, k)) out.push(["edited", k]);
      continue;
    }
    if (x === undefined) out.push([typeof y === "string" && y[0] === "?" ? "added" : "changed", k]);
    else if (y === undefined) out.push([typeof x === "string" && x[0] === "?" ? "gone" : "clean", k]);
    else out.push(["changed", k]);
  }
  // git's own files: a folder that moved (core.hooksPath) is named once — its files are under another path now — then each file
  const shown = (k) => { const r = path.relative(String(b.root || a.root || ""), k); return (r && !r.startsWith("..") && !path.isAbsolute(r) ? r : k).split(path.sep).join("/"); };
  const keys = keysOf(a.git, b.git), moved = [];
  for (const k of keys) {
    if (!k.startsWith("path:") || own(a.git, k) === own(b.git, k)) continue;
    out.push(["git", k.slice(5)]);
    for (const at of [own(a.git, k), own(b.git, k)]) if (typeof at === "string") moved.push(at + path.sep);
  }
  for (const k of keys) {
    if (k.startsWith("path:") || own(a.git, k) === own(b.git, k) || moved.some((m) => k.startsWith(m))) continue;
    out.push(["git", shown(k)]);
  }
  return out;
}
// "no repository here" (a failed start only): a .git at or above dir, or git pointed elsewhere by the environment
function inRepository(dir) {
  if (process.env.GIT_DIR || process.env.GIT_WORK_TREE) return true;
  let d = path.resolve(dir);
  for (let k = 0; k < 64; k++) {
    try { fs.lstatSync(path.join(d, ".git")); return true; } catch { /* none at this level */ }
    const up = path.dirname(d);
    if (up === d) return false;
    d = up;
  }
  return false;
}

// ---- the verdicts and their words ------------------------------------------------------------------------------------------------
// A record → its verdict for a note: { kind: "void", changes, total } | { kind: "unchecked", why } | { none } (nothing to say) | null
// (not yet: the review still runs). named: its completion is known (PostToolUse, a <task-id>) — a record without a verdict then
// means its stop never finished: VOID after a good start, UNCHECKED after a start that took none; an unreadable record: VOID. A
// verdict carried over a resume (`prior`) is said unless this one is VOID.
function verdictOf(rec, named) {
  if (!rec || typeof rec !== "object") return named ? { kind: "void", changes: [["noRecord"]], total: 1 } : null;
  const prior = rec.prior && typeof rec.prior === "object" && (rec.prior.kind === "void" || rec.prior.kind === "unchecked") ? rec.prior : null;
  let v;
  if (rec.state === "void") {
    const end = Array.isArray(rec.end) && rec.end.length ? rec.end : null;
    v = { kind: "void", changes: end || (Array.isArray(rec.changes) ? rec.changes : []), total: end ? rec.endTotal : rec.total };
  } else if (rec.state === "unchecked" && (rec.stopped === true || named)) v = { kind: "unchecked", why: rec.why };
  else if (!named) return null;
  else if (rec.state === "fp") v = { kind: "void", changes: [["unreadable", ["stopUnfinished"]]], total: 1 };
  else if (rec.state === "pending") v = { kind: "unchecked", why: ["noStart"] };
  else v = { none: true };
  return v.kind === "void" || !prior ? v : prior;
}
let SPEC = null;
function messages(project) {
  try {
    SPEC = SPEC || require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
    return SPEC.msg(typeof project === "string" && project ? SPEC.projectLang(project) : "en").readOnly;
  } catch {
    return require(path.join(__dirname, "..", "mcp", "lib", "i18n.js")).msg("en").readOnly;
  }
}
// an item → its words: a reason ([key, …args] of readOnly.why), a change ([kind, …args] of readOnly.change — `unreadable`'s argument
// a reason; a reason alone stands as a change too: noRecord). A record's text is data, never trusted: a malformed item is its name.
function whyText(M, item) {
  const [k, ...args] = Array.isArray(item) ? item : [item];
  try {
    const w = own(M.why, k);
    if (typeof w === "function") return w(...args.map(String));
    if (typeof w === "string") return w;
  } catch { /* its name */ }
  return String(k);
}
function changeText(M, item) {
  const [k, ...args] = Array.isArray(item) ? item : [item];
  try {
    if (k === "unreadable") return M.change.unreadable(whyText(M, args[0]));
    if (typeof own(M.change, k) === "function") return M.change[k](...args.map(String));
  } catch { /* a reason, or its name */ }
  return whyText(M, item);
}
function changesText(M, list, total) {
  const items = (Array.isArray(list) ? list : []).slice(0, SHOWN);
  const n = Math.max(Number(total) || 0, items.length);
  return items.map((c) => changeText(M, c)).join("; ") + (n > items.length ? "; " + M.change.more(n - items.length) : "");
}
const agentName = (a) => String(a || "spec-reviewer").replace(/^dev-spec-driven:/, "");
// a change that names what moved (a path, HEAD, the branch: compare()'s kinds) — never a reason nothing was compared, read as
// changeText reads it (`unreadable` wraps a reason; a kind readOnly.change has no words for is a reason: noRecord, folder)
const namesWhatMoved = (M, item) => { const k = Array.isArray(item) ? item[0] : item; return k !== "unreadable" && typeof own(M.change, k) === "function"; };
function noteText(M, rec, v) {
  const agent = agentName(rec.agent), id = String(rec.id || "?");
  // (1.46 fix round 1, R1-HOOKS-02) the advice to put paths back, and the HEAD they go back to, only when the note names what moved:
  // a missing record (F5), a refused folder or a stop that could not read the repository names nothing to restore — and F5's record
  // has no HEAD ("HEAD ?")
  const moved = Array.isArray(v.changes) && v.changes.some((c) => namesWhatMoved(M, c));
  return v.kind === "void" ? M.controllerVoid(agent, id, moved ? shortHead(rec.head) : null, changesText(M, v.changes, v.total))
    : M.controllerUnchecked(agent, id, whyText(M, v.why || ["noStart"]));
}

// ---- the events --------------------------------------------------------------------------------------------------------------------
function onStart(p, o) {
  const now = clockOf(o), t0 = now();
  const base = baseDir(), dir = sessionDir(p.session_id);
  if (!ownDir(base) || !ownDir(dir)) return null; // no record: its stop reads VOID (fail closed)
  sweep(base, path.basename(dir), Date.now());
  const f = files(dir, p.agent_id);
  const old = readJson(f.state, STATE_MAX);
  const carried = old ? verdictOf(old, true) : null; // a resume over a verdict not yet said keeps it
  const rec = { v: 1, agent: p.agent_type, id: p.agent_id, at: new Date().toISOString(), ...(carried && !carried.none ? { prior: carried } : {}) };
  unlink(f.fp);
  if (!writeJson(f.state, { ...rec, state: "pending" })) return null; // the record FIRST: a start killed past here reads UNCHECKED
  rec.project = projectOf(p.cwd);
  let next;
  if (!rec.project) next = { state: "out" };
  else {
    const cwd = typeof p.cwd === "string" && p.cwd.trim() ? p.cwd : process.cwd();
    const r = fingerprint(cwd, t0 + START_MS, now, gitRunOf(o));
    if (r.fp) next = writeJson(f.fp, r.fp) ? { state: "fp", root: r.fp.root, head: r.fp.head } : { state: "unchecked", why: ["noStart"] };
    else if (r.slow) next = { state: "unchecked", why: ["slow", START_MS / 1000] };
    else if ((r.spawn && r.failed === "ENOENT") || !inRepository(cwd)) next = { state: "out" }; // no git, no repository: not ours
    else next = { state: "unchecked", why: ["gitFailed", r.failed] };
  }
  writeJson(f.state, { ...rec, ...next });
  return null;
}

function onStop(p, o) {
  const now = clockOf(o), t0 = now();
  const dir = sessionDir(p.session_id), f = files(dir, p.agent_id);
  const mine = isOwnDir(dir);
  const rec = mine ? readJson(f.state, STATE_MAX) : null;
  const state = rec ? rec.state : null;
  if (state === "out") { removeRecord(f); return null; }
  if (state === "pending" || state === "unchecked") { // UNCHECKED: the start took no fingerprint — and no git now
    writeJson(f.state, { ...rec, state: "unchecked", why: state === "pending" ? ["noStart"] : rec.why, stopped: true });
    return null;
  }
  const start = state === "fp" || state === "void" ? readJson(f.fp, FP_MAX) : null;
  const usable = !!start && !!start.entries && typeof rec.root === "string";
  const only = usable ? Object.keys(start.untracked || {}) : []; // the start's untracked set (a degraded start: none)
  if (state === "void") { // a later stop (the reviewer was sent back once): never blocks; it stores the end state, still VOID
    const r = usable ? fingerprint(rec.root, t0 + STOP_MS, now, gitRunOf(o), only) : null;
    if (r && r.fp) { const end = compare(start, r.fp); writeJson(f.state, { ...rec, end: end.slice(0, SHOWN), endTotal: end.length }); }
    return null;
  }
  let changes;
  if (!usable) { const bad = refusedDir(dir); changes = [bad ? ["folder", bad] : ["noRecord"]]; } // a refused folder said as such; else removed, or the start never ran
  else {
    let gone;
    try { gone = !fs.statSync(rec.root).isDirectory(); } catch { gone = true; }
    const r = gone ? { gone: true } : fingerprint(rec.root, t0 + STOP_MS, now, gitRunOf(o), only);
    changes = r.fp ? compare(start, r.fp) : [["unreadable", r.gone ? ["gone"] : r.slow ? ["stopUnfinished"] : ["gitFailed", r.failed]]];
  }
  if (!changes.length) { // clean: the record goes — unless a verdict carried over a resume is still unsaid
    const pr = rec.prior;
    if (pr) writeJson(f.state, { ...rec, state: pr.kind, why: pr.why, changes: pr.changes, total: pr.total, stopped: true });
    else removeRecord(f);
    return null;
  }
  const done = { ...(rec || { v: 1, agent: p.agent_type, id: p.agent_id, at: new Date().toISOString(), project: projectOf(p.cwd) }),
    state: "void", stopped: true, changes: changes.slice(0, SHOWN), total: changes.length };
  // 1.46 F5: a record folder removed mid-review (a temp cleaner, a reviewer's rm) is re-created — with the start's own checks, never
  // through a link — so the VOID stays for the controller's note
  if (mine || (ownDir(baseDir()) && ownDir(dir))) writeJson(f.state, done);
  const M = messages(done.project);
  const text = changesText(M, changes, changes.length), agent = agentName(p.agent_type);
  if (p.stop_hook_active === true) return { systemMessage: M.userNote(agent, text) }; // already sent back by another hook: never twice
  return { decision: "block", reason: M.blockReason(agent, text), systemMessage: M.userNote(agent, text) };
}

function afterAgent(p) {
  const r = p.tool_response;
  if (!/^(Agent|Task)$/.test(String(p.tool_name || "")) || !r || typeof r !== "object" || r.status !== "completed") return null;
  if (typeof r.agentId !== "string" || !RE_ID.test(r.agentId) || !usableSession(p.session_id)) return null;
  const dir = sessionDir(p.session_id), f = files(dir, r.agentId);
  try { fs.statSync(f.state); } catch { return null; } // the pre-filter: no record, nothing to say (0 mcp/lib modules)
  const rec = isOwnDir(dir) ? readJson(f.state, STATE_MAX) : null;
  const v = verdictOf(rec, true);
  removeRecord(f);
  if (!v || v.none) return null;
  return { hookSpecificOutput: { hookEventName: "PostToolUse",
    additionalContext: noteText(messages(rec && rec.project), rec || { agent: r.agentType, id: r.agentId }, v) } };
}

function onPrompt(p) {
  if (!p || !usableSession(p.session_id)) return null;
  const dir = sessionDir(p.session_id);
  try { if (!fs.statSync(dir).isDirectory()) return null; } catch { return null; } // the pre-filter: ONE stat
  if (!isOwnDir(dir)) return null;
  const named = new Set([...String(p.prompt == null ? "" : p.prompt).slice(0, TASK_IDS_IN).matchAll(/<task-id>([\w-]{1,64})<\/task-id>/g)].map((m) => m[1]));
  let names;
  try { names = fs.readdirSync(dir); } catch { return null; }
  const said = [];
  for (const n of names) {
    const m = RE_RECORD.exec(n);
    if (!m) continue;
    const f = files(dir, m[1]);
    const rec = readJson(f.state, STATE_MAX);
    const v = verdictOf(rec, named.has(m[1]));
    if (!v) continue;
    removeRecord(f);
    if (!v.none) said.push({ rec: rec || { id: m[1] }, v });
  }
  if (!said.length) return null;
  said.sort((a, b) => String(a.rec.at || "").localeCompare(String(b.rec.at || "")));
  const M = messages((said.find((x) => x.rec.project) || { rec: {} }).rec.project);
  const parts = said.slice(0, NOTES_SHOWN).map((x) => noteText(M, x.rec, x.v));
  const rest = said.slice(NOTES_SHOWN);
  if (rest.length) {
    const list = rest.slice(0, MORE_LISTED).map((x) => agentName(x.rec.agent) + " " + String(x.rec.id || "?") + " (" + (x.v.kind === "void" ? "VOID" : "UNCHECKED") + ")");
    parts.push(M.moreReviews(rest.length, list.join(", ") + (rest.length > MORE_LISTED ? ", …" : "")));
  }
  return { additionalContext: parts.join("\n\n") };
}

// The hook's decision on one payload (claude-code-integration.md → A hook IS its decision). opts, from in-process callers only (the
// runner passes { timedOut, tooBig }): clock (→ ms: the budgets' clock) and gitRun (cli/git.js's, wrapped — a test counts the calls).
function decide(raw, opts) {
  const p = HU.payloadOf(raw);
  if (!p) return null;
  const ev = HU.eventOf(p);
  if (ev === "PostToolUse") return afterAgent(p);
  if (ev !== "SubagentStart" && ev !== "SubagentStop") return null;
  if (!RO_ROLES.test(String(p.agent_type || "")) || typeof p.agent_id !== "string" || !RE_ID.test(p.agent_id) || !usableSession(p.session_id)) return null;
  if (ev === "SubagentStop") return onStop(p, opts);
  try { return onStart(p, opts); } catch { return null; } // the start never blocks, and its own trouble is silent
}

module.exports = { decide, onPrompt, RO_ROLES, STATUS, REVPARSE, START_MS, STOP_MS };
// As a process (hooks/hooks.json): the payload from stdin, decide run once; any unexpected error is a silent no-op (never a block).
if (require.main === module) HU.runHook(decide);
