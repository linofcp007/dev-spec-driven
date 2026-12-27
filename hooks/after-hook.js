#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the after-check (1.54, zero-dependency). The approval guard (approval-hook.js) reads a call's TEXT before it runs;
 * a spelling it does not read still reaches the spec state. This hook looks at the FILES: wired from hooks/hooks.json as PreToolUse
 * (beside the approval hook — the hooks of one event run in parallel) and as a synchronous PostToolUse / PostToolUseFailure, matcher
 * ^(Bash|PowerShell|mcp__(?!plugin_dev-spec-driven_spec-driven__).+)$ — dev-spec's own MCP tools are the engine (journaled, and the
 * approval-shaped ones guarded on their own).
 *
 * Before the call (PreToolUse): the projects the call may act on (hook-utils.js approvalProjects — the approval hook's set: the session's,
 * the ones the command or the MCP input names; local folders only) whose effective guard level (approval-hook.js rawLevel: the tracked
 * level, raised by the guards' record) is ask or deny. For each: the guarded files the engine reads (probe.js guardedFileOf) —
 * .specs/roadmap.json, the project's and each feature's (active and archived) .state.json and .execution/observed.jsonl, dev-guardian's
 * launcher and baseline while a check runs its gate (probe.js guardianGuardOn) — and each repository's guards' record
 * (<common dir>/.specs/roadmap.json): its lstat signature, its digest (probe.js stateDigest: a JSON file's parsed value, a log's lines) and
 * a copy of its bytes (blobs/, one per content); and each repository's git facts, read from files (HEAD and the commit it names, the
 * operation files, the locks, the stash, a reftable repository's tables.list signatures). Written whole to <store>/<session>/<tool_use_id>.pre.json (hook-utils.js afterBase).
 * A file whose signature is the one the session's last snapshot (last.json) read is not read again: its digest and copy are reused.
 * Nothing guarded, a background call (run_in_background), no ids: nothing is written — and so nothing is checked after. A snapshot no
 * PostToolUse took within PRE_STALE_MS (the call declined, denied by a hook or a rule, cancelled) is swept by a later call's.
 *
 * After it (PostToolUse / PostToolUseFailure): the snapshot read and kept as last.json; the same walk again; a file whose signature moved is
 * compared by digest (a file the walk could not read — past READ_MAX, or locked — is `unread`: the engine reads it again, whole, up to its
 * UNREAD_MAX when it has time; still unread, it is reported and its "before" carried to the session's next call — CARRY, carryInto). Where git's facts moved and
 * HEAD names another commit, git itself says (one `cat-file --batch`) whether each changed file now holds what that commit holds (a gone
 * one: the commit before held it) — the commit older than the call, never the guards' record: git's own (accepted); otherwise git moved
 * (reported, never undone — the guards' record undone even then).
 * What is left goes to the engine (spec.js afterCheck, engine/after.js — loaded only then): the journal tells the engine's own writes,
 * an approved call's changes are the user's (the approval hook's <tool_use_id>.asked marker, approval-hook.js settled), the rest is
 * undone under the engine's locks — the agent's version kept first in <store>/<session>/kept/<tool_use_id>/ — and the agent is told
 * (decision "block" + reason; the user: systemMessage, with the command that puts the agent's version back). No undo begins later than
 * AFTER_BUDGET_MS after the hook started (its timeout is 10 s): what is left is reported, "late".
 *
 * Fail mode (claude-code-integration.md → Each hook's fail mode): it never blocks a call (it runs after it) and never fails a call on its
 * own trouble — a malformed payload, a store it cannot write, an internal throw: silent, nothing checked. Its stated limits (the CHANGELOG
 * [1.54.0] and [1.55.0], and the maintainer note): a background call, a project it does not know of, a network folder, a call that also writes the
 * engine's journal or the hook's own store, git's moves (reported only), a commit made in the same call.
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const HU = require("./hook-utils.js");
const { probe } = HU;

const SHELLS = new Set(["Bash", "PowerShell"]);
const BLOB_MAX = 8 * 1024 * 1024; // a file past this is compared by its digest, never copied (no copy: reported, never undone)
const READ_MAX = 32 * 1024 * 1024; // past this a file is its signature alone, never read
const SESSION_BLOBS_MAX = 256 * 1024 * 1024; // a session's copies; past it, no more (the changes then reported)
const SWEEP_MS = 24 * 3600 * 1000; // a session folder last written longer ago is swept
const ASKED_OPEN_MS = 11 * 60 * 1000; // an asked call with no end (declined, or still waiting) counts this long: Bash's longest run
const GIT_SKEW_MS = 2000; // a commit this much older than the snapshot is still new (two clocks)
const PRE_MAX = 64 * 1024 * 1024; // a snapshot past this reads as none
const MAX_PAYLOAD = 64 * 1024 * 1024; // the payload the hook holds (a bigger one is drained unread: nothing checked)
const PRE_STALE_MS = 60 * 60 * 1000; // a snapshot no PostToolUse took this long (the call declined, denied, cancelled) is swept
const AFTER_BUDGET_MS = 7000; // from the hook's start: no undo begins after it (the hook's timeout is 10 s — hooks.json)
const LAST = "last.json"; // the session's last snapshot: a file whose signature did not move since is not read again
// (1.55) a file a check reported unread (the walk and the re-read could not read it): what the snapshot before that call read of it — its
// digest, its copy, that snapshot's time — the next snapshot that cannot read it either takes as its "before" (a lock, a permission
// taken away in one call and given back in the next: the change judged against the content before the first)
const CARRY = "carry.json";
const KEPT_MAX = 512 * 1024 * 1024; // (1.55) a session's kept copies (the agent's versions); past it no more is kept, and so nothing undone
// an operation at work (ORIG_HEAD and AUTO_MERGE — what one leaves behind — are no sign of one: a call can write them by hand)
const GIT_FILES = ["MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "REBASE_HEAD"];
const COMMIT_ID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const sha256 = (b) => crypto.createHash("sha256").update(b).digest("hex");
const lstat = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
// (1.57, review 2) a file's or a folder's identity — device and inode of a bigint stat, read unsigned: Node gives them signed, and an inode of
// 2^63 on (an overlay with xino, an NTFS sequence number of 0x8000 on) came out negative, no identity —, or null where the file system
// gives none: an inode of 0, or all ones (ReFS: an id 64 bits do not hold)
const idOf = (st) => { const ino = BigInt.asUintN(64, st.ino); return ino === 0n || ino === 2n ** 64n - 1n ? null : BigInt.asUintN(64, st.dev) + ":" + ino; };
const readText = (p) => { try { return fs.readFileSync(p, "utf8").trim(); } catch { return null; } };
const unlink = (p) => { try { fs.unlinkSync(p); } catch { /* gone */ } };
const sessionEnv = () => ({ CLAUDE_PROJECT_DIR: process.env.CLAUDE_PROJECT_DIR, SPEC_PROJECT_DIR: process.env.SPEC_PROJECT_DIR });
const toolOf = (p) => (typeof p.tool_name === "string" ? p.tool_name : typeof p.toolName === "string" ? p.toolName : "");
const inputOf = (p) => (isObj(p.tool_input) ? p.tool_input : isObj(p.toolInput) ? p.toolInput : {});
// the approval hook's level reading (required on first use: its file runs nothing when required)
let AH = null;
const rawLevel = (d) => (AH || (AH = require("./approval-hook.js"))).rawLevel(d);

// ---- what the hook looks at ------------------------------------------------------------------------------------------------------
// The guarded files of one project the engine reads (each a path; there or not). gate: a project check runs dev-guardian's gate (its
// launcher and baseline guarded — decided once, before the call, and kept for the walk after it).
function projectFiles(dir, gate) {
  const specs = path.join(dir, ".specs");
  const out = [path.join(specs, "roadmap.json"), path.join(specs, ".execution", "observed.jsonl")];
  if (gate) out.push(path.join(specs, "guardian.cjs"), path.join(dir, ".guardian", "baseline.json"));
  for (const root of [specs, path.join(specs, "_archive")]) {
    let ents = [];
    try { ents = fs.readdirSync(root, { withFileTypes: true }); } catch { /* none */ }
    for (const d of ents) if (d.isDirectory() && !/^[._]/.test(d.name)) out.push(path.join(root, d.name, ".state.json"), path.join(root, d.name, ".execution", "observed.jsonl"));
  }
  return out;
}
// (1.58) A file whose time is a whole second: its file system may count no finer (FAT: two seconds by two), where another write of the same size
// in that tick — or one that puts the time back, with no change time to tell — leaves its signature as it was. So a snapshot's signature of
// it (`:~`) is no later one's: read again after the call, and by the next snapshot
const coarse = (st) => st.mtimeMs % 1000 === 0;
// One file as it is now → null (absent) | { s: its signature, d?: its digest, buf?: its bytes, b?: its copy's key } — a link, a folder or
// anything else that is no regular file is its kind alone (the engine's read gate reads it as absent); past READ_MAX its signature alone;
// its signature as it was before the call (was: the walk after it; never a `coarse` one) — that alone, never read; its signature in the session's last
// snapshot (last: the walk before the call), read then and copied (or too big to copy) — that entry again, never read.
function look(file, keep, was, last) {
  const st = lstat(file);
  if (!st) return null;
  if (!st.isFile()) return { s: st.isSymbolicLink() ? "link" : st.isDirectory() ? "dir" : "other" };
  const s = [st.size, st.mtimeMs, st.ctimeMs, st.ino].join(":");
  if (st.size > READ_MAX || (was !== undefined && s === was)) return { s };
  // (1.55, review 1 R2-01) an entry the last snapshot CARRIED (ct: an earlier call's reading of a file it could not read) is no reading of
  // the file as it is: read again
  if (isObj(last) && last.s === s && typeof last.d === "string" && !Number.isFinite(last.ct) && (typeof last.b === "string" ? /^[0-9a-f]{64}$/.test(last.b) : st.size > BLOB_MAX)) {
    return typeof last.b === "string" ? { s, d: last.d, b: last.b } : { s, d: last.d };
  }
  let buf;
  try { buf = fs.readFileSync(file); } catch { return { s }; }
  const out = { s: keep && coarse(st) ? s + ":~" : s, d: probe().stateDigest(file, buf) };
  if (keep) out.buf = buf;
  return out;
}
// Each repository a project lies in → its git facts, read from files: what HEAD names and the commit it resolves to, the operation files
// (a merge, a cherry-pick, a revert, a rebase at work), the locks, the stash. Two equal facts: git did not move. A reflog's growth is no
// move (a reset to the same commit is judged as the call's); a reftable repository's refs (no ref files to read) are its tables.list —
// HEAD's commit unknown there, so git's work is reported, never taken as git's own.
function refId(ref, gitDir, commonDir) {
  for (const base of [gitDir, commonDir]) { const v = readText(path.join(base, ref)); if (v) return v; }
  const packed = readText(path.join(commonDir, "packed-refs"));
  if (!packed) return null;
  const line = packed.split(/\r?\n/).find((l) => l.endsWith(" " + ref));
  return line ? line.split(" ")[0] : null;
}
function gitFacts(site) {
  const g = site.gitDir, c = site.commonDir;
  const head = readText(path.join(g, "HEAD"));
  const m = head && /^ref:\s*(\S+)$/.exec(head);
  const sig = (p) => { const st = lstat(p); return st ? st.size + ":" + st.mtimeMs : null; };
  const id = m ? refId(m[1], g, c) : head;
  return {
    head, id: id && COMMIT_ID.test(id) ? id : null,
    ops: GIT_FILES.map((f) => readText(path.join(g, f))),
    dirs: ["rebase-merge", "rebase-apply"].map((d) => !!lstat(path.join(g, d))),
    locks: ["index.lock", "HEAD.lock"].map((f) => !!lstat(path.join(g, f))),
    stash: refId("refs/stash", g, c),
    reftable: [sig(path.join(g, "reftable", "tables.list")), sig(path.join(c, "reftable", "tables.list"))],
  };
}

// ---- before the call -------------------------------------------------------------------------------------------------------------
// The projects the call may act on (local folders) with their effective level ≥ ask → [{ dir, level, meta }].
function guardedProjects(payload) {
  const P = probe();
  const tool = toolOf(payload), ti = inputOf(payload);
  const cwd = typeof payload.cwd === "string" && payload.cwd.trim() ? payload.cwd.trim() : null;
  const command = SHELLS.has(tool) && typeof ti.command === "string" ? ti.command : "";
  let named = [];
  if (!command) {
    try { named = [...new Set(P.mcpPathArgs(ti, HU.fileUriToPath).flatMap((p) => HU.editTargets(p, cwd)).filter((t) => /(?:^|[\\/])\.(?:specs|guardian)(?:[\\/]|$)/i.test(t)).map((t) => P.specsParentOf(t)))]; } catch { named = []; }
  }
  const dirs = HU.approvalProjects({ cwd, env: sessionEnv(), named, command, ps: tool === "PowerShell" }).filter((d) => !HU.isNetwork(d));
  const out = [];
  for (const d of dirs) {
    const l = rawLevel(d);
    if (l.level >= 1) out.push({ dir: path.resolve(d), level: l.level, gate: P.guardianGuardOn(l.meta) });
  }
  return out;
}
// A folder on the way from `stop` (excluded) to a file that is no folder — a link or a junction (lstat): the engine's read gate reads what
// lies below it as absent (below the project's .specs/), and its record reader reads a linked <common dir>/.specs as broken. memo: one
// lstat per folder a walk.
function linkOnWay(file, stop, memo) {
  for (let d = path.dirname(file); d !== stop && d.length > stop.length; d = path.dirname(d)) {
    if (!memo.has(d)) { const st = lstat(d); memo.set(d, !!st && !st.isDirectory()); }
    if (memo.get(d)) return true;
  }
  return false;
}
// The walk both ends share (projects: [{ dir, level, gate, files? (the walk before the call — after it, a file whose signature did not
// move is not read) }]) → { projects: [{ dir, level, gate, files: { <abs>: entry & { r?: 1 (a guards' record) } } }], git: { <gitDir>: { top,
// facts } } } — a file named by two projects (a record two projects share) is the first one's. blob(buf) → its copy's key (before only);
// last: { <abs>: entry } the session's last snapshot (before only). A file with a link on its way (linkOnWay: below the project's .specs/,
// or from <common dir>/.specs on for a record; .guardian/ for the baseline) is the link's kind, never read. recs (1.55.1): per
// project, the set of guards' record paths it looked at, there or not — the records the project reads now; sites (1.57, kept in the
// snapshot): the same as a list, nearest first, each with the folder holding the `.git` that leads to it and the project's key there ({ t, r, k };
// y: 1 — the key a folder that isn't there had by the path as given, probe.js gitSites' typed. After the call such a one counts only where it did
// before it: a project this call took away may be made again by the check, and reads its record by the other key then). One file is one entryKey (1.56, review 2: never a folded path — two folders differing in case
// alone in a case-sensitive folder are two files, and the walk dropped the second one's record).
function walk(projects, blob, last) {
  const P = probe();
  const seen = new Set(), git = {}, links = new Map(), ids = new Map();
  const out = [], recs = [], sites = [];
  for (const pr of projects) {
    const mine = new Set(), at = [];
    recs.push(mine);
    sites.push(at);
    const files = {};
    const specs = path.join(pr.dir, ".specs");
    const add = (f, record, stop) => {
      const k = entryKey(f, ids);
      if (seen.has(k)) return;
      seen.add(k);
      // (review 2) an entry carried from an earlier call (ct) is read again whatever its signature: a lock released during the call moves
      // no size, time or inode, and its carried "before" must meet what the file holds now
      const was = isObj(pr.files) && isObj(pr.files[f]) && typeof pr.files[f].s === "string" && !Number.isFinite(pr.files[f].ct) ? pr.files[f].s : undefined;
      // (a link on the way first: what lies past it is never read)
      const e = linkOnWay(f, stop, links) ? (lstat(f) ? { s: "link" } : null) : look(f, !!blob, was, last ? last.get(f) : undefined);
      if (!e) return;
      if (e.buf) { e.b = blob(e.buf); delete e.buf; }
      if (record) {
        e.r = 1;
        // (1.55.1, review 2) its git folder's identity before the call (gitFolderId): a record found after it in another folder at the
        // same path is that folder's, never this one changed; (1.56, review 1) the folder above it (gp): a record no project reads whose git
        // folder is gone is made again only where that folder is still the one before
        if (blob) { const g = gitFolderId(f), gp = gitParentId(f); if (g) e.g = g; if (gp) e.gp = gp; }
      }
      files[f] = e;
    };
    for (const f of projectFiles(pr.dir, pr.gate === true)) add(f, false, f.startsWith(specs + path.sep) ? specs : pr.dir);
    for (const site of P.gitSites(pr.dir).sites) {
      if (site.typed && !blob && !(Array.isArray(pr.sites) && pr.sites.some((s) => isObj(s) && s.y === 1))) continue;
      const rec = path.join(site.commonDir, ".specs", "roadmap.json");
      mine.add(rec);
      at.push({ t: site.top, r: rec, k: site.key, ...(site.typed ? { y: 1 } : {}) });
      add(rec, true, site.commonDir);
      if (!git[site.gitDir]) git[site.gitDir] = { top: site.top, facts: gitFacts(site) };
    }
    out.push({ dir: pr.dir, level: pr.level, gate: pr.gate === true, files });
  }
  return { projects: out, git, recs, sites };
}
// a copy of the bytes, one per content (sha256), within the session's bound → its key, or null (none kept). total: the copies' size the
// last snapshot counted (else counted on the first new copy); keeper.total() — the count so far, for the next snapshot.
function blobKeeper(sdir, total0) {
  const bdir = path.join(sdir, "blobs");
  let total = Number.isSafeInteger(total0) && total0 >= 0 ? total0 : null, own = null; // the folder checked once a walk (ownDir: a mkdir and an lstat)
  const keeper = (buf) => {
    if (buf.length > BLOB_MAX) return null;
    if (own === null) own = HU.ownDir(bdir);
    if (!own) return null;
    const key = sha256(buf), f = path.join(bdir, key);
    if (lstat(f)) return key;
    if (total === null) {
      total = 0;
      try { for (const n of fs.readdirSync(bdir)) { const st = lstat(path.join(bdir, n)); if (st) total += st.size; } } catch { /* counted as 0 */ }
    }
    if (total + buf.length > SESSION_BLOBS_MAX || !HU.writeStoreFile(f, buf)) return null;
    total += buf.length;
    return key;
  };
  keeper.total = () => total;
  return keeper;
}
// the session's last snapshot (`last.json`: the walk before the session's last checked call, kept by its PostToolUse) → Map <abs> → entry,
// or null — one taken by this plugin's own copy (root: a plugin update reads every file again), with its copies' count (bt)
function lastSnapshot(sdir) {
  const v = readPre(path.join(sdir, LAST));
  if (!v || v.root !== __dirname) return null;
  const m = new Map();
  for (const p of v.projects) if (isObj(p) && isObj(p.files)) for (const [f, e] of Object.entries(p.files)) if (!m.has(f)) m.set(f, e);
  m.bt = v.bt;
  return m;
}
// the snapshots in the session folder no PostToolUse took for PRE_STALE_MS (their calls never ended: declined, denied, cancelled)
function sweepStale(sdir, now) {
  let names = [];
  try { names = fs.readdirSync(sdir).filter((n) => n.endsWith(".pre.json")); } catch { return; }
  for (const n of names) { const st = lstat(path.join(sdir, n)); if (st && st.isFile() && now - st.mtimeMs > PRE_STALE_MS) unlink(path.join(sdir, n)); }
}
function before(payload, ids) {
  const ti = inputOf(payload);
  if (ti.run_in_background === true) return null; // it runs on after its PostToolUse: not checked (stated)
  const projects = guardedProjects(payload);
  if (!projects.length) return null;
  const base = HU.afterBase(), sdir = HU.storeSessionDir(base, ids.session);
  if (!HU.ownDir(base) || !HU.ownDir(sdir)) return null;
  HU.sweepStore(base, path.basename(sdir), Date.now(), SWEEP_MS);
  sweepStale(sdir, Date.now());
  const t = Date.now();
  const last = lastSnapshot(sdir);
  const keeper = blobKeeper(sdir, last ? last.bt : null);
  const w = walk(projects, keeper, last);
  carryInto(sdir, w.projects, t);
  // (1.56, review 2) each project's records (sites): one another project's walk held (the first naming it) is looked at again for this one
  // after the call — a linked worktree that lost the record its main worktree holds gets its note
  HU.writeStoreJson(path.join(sdir, ids.id + ".pre.json"), { v: 1, t, tool: toolOf(payload), root: __dirname, bt: keeper.total(),
    projects: w.projects.map((p, i) => ({ ...p, sites: w.sites[i] })), git: w.git });
  return null;
}
// (1.55) the carried entries (CARRY) → into a snapshot's files: one it could not read either takes the carried digest and copy (ct: when
// they were read); one it read drops its carry — and so does (review 1 R2-02) a file this snapshot does not hold (another project's call,
// the feature archived or removed: the carry never comes back to it) and one older than PRE_STALE_MS. → nothing
const unreadEntry = (e) => isObj(e) && !e.d && typeof e.s === "string" && !["link", "dir", "other"].includes(e.s);
function readCarry(sdir) {
  const f = path.join(sdir, CARRY), st = lstat(f);
  if (!st || !st.isFile() || st.size > 1024 * 1024) return {};
  try { const v = JSON.parse(probe().readRegularText(f) || ""); return isObj(v) && isObj(v.files) ? v.files : {}; } catch { return {}; }
}
function carryInto(sdir, projects, now) {
  const c = readCarry(sdir);
  if (!Object.keys(c).length) return;
  const held = new Map();
  for (const p of projects) for (const [f, e] of Object.entries(p.files)) if (!held.has(f)) held.set(f, e);
  // (1.57) a feature folder renamed by hand in letter case alone, its state unreadable: the one file held whose path differs in case
  // alone, and is the same file reached by the old spelling (where the file system folds case) — the carry goes on under its name now
  const P = probe(), id = (p) => { try { return idOf(fs.lstatSync(p, { bigint: true })); } catch { return null; } };
  for (const f of P.FOLD_CASE ? Object.keys(c).filter((x) => !held.has(x)) : []) {
    const now = [...held.keys()].filter((g) => g.toLowerCase() === f.toLowerCase());
    if (now.length === 1 && !c[now[0]] && id(f) !== null && id(f) === id(now[0])) { c[now[0]] = c[f]; delete c[f]; }
  }
  for (const [f, k] of Object.entries(c)) {
    const e = held.get(f);
    if (e && unreadEntry(e) && isObj(k) && typeof k.d === "string" && Number.isFinite(k.t) && now - k.t <= PRE_STALE_MS) Object.assign(e, { d: k.d, ...(typeof k.b === "string" ? { b: k.b } : {}), ct: k.t });
    else delete c[f];
  }
  HU.writeStoreJson(path.join(sdir, CARRY), { v: 1, files: c });
}
// (1.55) after a check: a file reported unread keeps what the snapshot read of it (or what it carried) for the next one; any other verdict
// on it ends its carry
function carryFrom(sdir, pre, items) {
  const c = readCarry(sdir);
  let moved = false;
  const entryOf = (f) => { for (const p of pre.projects) if (isObj(p.files) && isObj(p.files[f])) return p.files[f]; return null; };
  for (const x of items) {
    const e = entryOf(x.file);
    if (x.verdict === "reported" && x.why === "unread") {
      if (e && typeof e.d === "string") { c[x.file] = { d: e.d, b: typeof e.b === "string" ? e.b : null, t: Number.isFinite(e.ct) ? e.ct : pre.t }; moved = true; }
    } else if (c[x.file]) { delete c[x.file]; moved = true; }
  }
  if (moved) HU.writeStoreJson(path.join(sdir, CARRY), { v: 1, files: c });
}

// ---- after the call --------------------------------------------------------------------------------------------------------------
// (1.55, review 3) the keys gone and the keys added that are ONE file reached through another spelling → Map(gone → added). A project
// file: only where the two spellings differ in letter case alone (P.FOLD_CASE — a feature folder renamed by hand in case alone), the one
// added key so spelled, and no link where the gone spelling differs (a link at a case variant of the name, in a case-sensitive folder, is
// another place). A guards' record: with an added record in the SAME folder — the folder's own identity (device and inode, through
// links), never its path's text: the gitdir a .git file names respelled in case, through a link, an 8.3 name or an SMB path to the same
// folder (its path is git's text, no listing's) —, any one of them: a record's name is fixed, so a same-folder candidate is the same
// directory entry and its put back reaches what the guards read. A missed pair is the dangerous side for a record (the lowered one is
// kept), so no uniqueness rule a second spelling could force into none; a record of another folder — a hard link of it among them — is
// judged on its own (review 4: a decoy git folder above the project holding a hard link made identity alone ambiguous; review 5: the
// real path's text differs for an SMB spelling of the same folder). Both the same regular file now (device and inode, read exactly; no
// inode — 0 — pairs nothing). For a project file a hard link or a junction under another name pairs nothing: each name is judged on its
// own (review 2's pairing by identity alone let a hard link take the pairing and a junction at the old name hide a hand move).
// a: the walk before the call, b: after (key → entry; r: a guards' record)
function sameFiles(a, b, gone, added) {
  const pairs = new Map();
  if (!gone.length || !added.length) return pairs;
  const id = (f) => { try { const st = fs.lstatSync(f, { bigint: true }); return st.isFile() ? idOf(st) : null; } catch { return null; } };
  const dirId = (f) => { try { const st = fs.statSync(path.dirname(f), { bigint: true }); return st.isDirectory() ? idOf(st) : null; } catch { return null; } };
  const P = probe(), rec = (e) => !!(e && e.r);
  const fold = (f) => path.resolve(f).toLowerCase();
  const recById = new Map(), byFold = new Map(); // byFold null: two added keys
  for (const g of added) {
    if (rec(b[g])) { const k = id(g); if (k) { if (!recById.has(k)) recById.set(k, []); recById.get(k).push(g); } } else if (P.FOLD_CASE) { const k = fold(g); byFold.set(k, byFold.has(k) ? null : g); }
  }
  // a folder of the gone spelling's way that differs from the added one's and is no plain folder (a link, a junction): another place
  const linkWhereDiffers = (f, g) => {
    const fa = path.resolve(f).split(path.sep), ga = path.resolve(g).split(path.sep);
    for (let i = 1; i < fa.length - 1; i++) {
      if (fa[i] === ga[i]) continue;
      try { if (!fs.lstatSync(fa.slice(0, i + 1).join(path.sep)).isDirectory()) return true; } catch { return true; }
    }
    return false;
  };
  for (const f of gone) {
    const k = id(f);
    if (!k) continue;
    let g = null;
    if (rec(a[f])) { const here = dirId(f); g = here === null ? null : (recById.get(k) || []).find((x) => dirId(x) === here) || null; }
    else if (P.FOLD_CASE) { g = byFold.get(fold(f)) || null; if (g && (id(g) !== k || linkWhereDiffers(f, g))) g = null; }
    if (g) pairs.set(f, g);
  }
  return pairs;
}
// (1.55.1) a folder → its identity, or null where it is not a folder now: device and inode through links (bigints; an inode of 0 — none —
// is no identity), and (1.57) its birth time, 0 where that tells nothing. Two folders at one moment are one by the first part (hereId); a
// folder before the call and one after it by sameFolder: another inode is another folder, but the same one may be a new folder's too — it is
// given out again as soon as its folder is gone (ext4, overlayfs: 19 – 20 of 20 measured — rm -rf .git, then a copy put in its place, read
// as the folder before, and the old record written over the copy's). The birth time tells them apart only one way: the same one, the same
// folder; another one, or none, maybe (review 1: a folder of an image's lower layer keeps its inode and gets a new birth time at its first
// write; 9p, the file system of a Windows drive in WSL and Docker Desktop, gives none; BSD's utimes moves it). Windows: from 2^48 on a file
// id holds a sequence number and is the identity alone (a name made again within seconds takes the old one's birth time); below (FAT, exFAT:
// a directory slot the next folder there takes), maybe.
function folderId(dir) {
  try {
    const st = fs.statSync(dir, { bigint: true }), id = st.isDirectory() ? idOf(st) : null;
    return id && `${id}:${process.platform === "win32" ? (BigInt.asUintN(64, st.ino) >= 2n ** 48n ? 1 : 0) : st.birthtimeNs > 0n ? st.birthtimeNs : 0}`;
  } catch { return null; }
}
const FOLDER_ID = /^(\d+:\d+):(\d+)$/;
const hereId = (id) => { const m = FOLDER_ID.exec(id || ""); return m ? m[1] : null; };
// was: a snapshot's; now: folderId now → true | "maybe" | false (another folder) | null (no identity on one side)
function sameFolder(was, now) {
  const a = FOLDER_ID.exec(was || ""), b = FOLDER_ID.exec(now || "");
  if (!a || !b) return null;
  if (a[1] !== b[1]) return false;
  return a[2] !== "0" && a[2] === b[2] ? true : "maybe";
}
// gitFolderId: a guards' record's git folder (<common dir>, the folder above its .specs); (1.56) gitParentId: the folder above it
const gitFolderId = (rec) => folderId(path.dirname(path.dirname(rec)));
const gitParentId = (rec) => folderId(path.dirname(path.dirname(path.dirname(rec))));
// (1.56, review 2) a file's key — one file whatever spelling reached it: the real path of its nearest folder that is there now, as the file
// system spells it (realpath.native: links, junctions and 8.3 names resolved, each name in its own case), and the rest of its path as
// spelled. Never folded where the file system folds case (review 2: a case-sensitive folder on Windows holds `repo.git` and `REPO.git` as
// two folders — one folded key dropped a record from the walk, and made one record's change the owner of the other's); never a folder's
// identity alone (review 3: two folders may report one — ReFS / Dev Drive file ids are not unique, a cloned volume repeats them — and
// the walk would drop the second one's record with no line). Two spellings the file system resolves to two paths (an SMB path to a local
// folder) stay two keys: two lines, the safe side. memo: dir → its real path | null (not there).
function entryKey(f, memo) {
  let dir = path.dirname(path.resolve(f)), rest = path.basename(f);
  for (;;) {
    if (!memo.has(dir)) { let r = null; try { r = fs.realpathSync.native(dir); } catch { /* not there */ } memo.set(dir, r); }
    const r = memo.get(dir);
    if (r !== null) return r + "/" + rest;
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(f);
    rest = path.basename(dir) + "/" + rest;
    dir = up;
  }
}
// (1.56) the agent's copies one check kept (dir: <store>/<session>/kept/<tool_use_id>) that no item names — an undo that failed after
// keeping one (a write refused, a paired record's write-back that did not reach the spelling the guards read): the file still holds those
// bytes, so the copy is no version to put back, and it counted against KEPT_MAX — removed, and the folder with them when empty. Only in
// the hook's own folder (isOwnDir: a plain folder of this user, never through a link); an item naming a copy keeps it (after.js keptStays).
function pruneKept(dir, items) {
  if (!Array.isArray(items) || !HU.isOwnDir(dir)) return;
  const named = new Set(items.filter((x) => isObj(x) && typeof x.kept === "string").map((x) => path.resolve(x.kept)));
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return; }
  for (const n of names) { const f = path.join(dir, n); if (!named.has(path.resolve(f))) unlink(f); }
  try { fs.rmdirSync(dir); } catch { /* not empty, or gone */ }
}
function readPre(file) {
  const st = lstat(file);
  if (!st || !st.isFile() || st.size > PRE_MAX) return null;
  try { const v = JSON.parse(fs.readFileSync(file, "utf8")); return isObj(v) && v.v === 1 && Array.isArray(v.projects) ? v : null; } catch { return null; }
}
// this call's asked marker → its projects, stamped with its end (every PostToolUse with a snapshot: an unended marker counts as an overlap
// for 11 minutes) — or null
// (1.55, review 1 R2-06) a marker's JSON, read only from a regular file (probe.js openRegular: a FIFO planted as x.asked never waits) → the
// value | null
const readMarker = (f) => { try { return JSON.parse(probe().readRegularText(f) || ""); } catch { return null; } };
function askedMine(sdir, id, now) {
  const f = path.join(sdir, id + ".asked");
  if (!lstat(f)) return null;
  const m = readMarker(f);
  if (!isObj(m) || typeof m.t !== "number") return null;
  HU.writeStoreJson(f, { ...m, end: now });
  return { dirs: Array.isArray(m.dirs) ? m.dirs.filter((x) => typeof x === "string") : [], all: m.all === true };
}
// the other asked markers whose span [t, end] meets [from, now]: every session's (a change another session's user approved while this
// call ran is theirs) — but of this call's own agent (a: the subagent's id, none on the main thread) only a call the after-check looks at
// (c: its PostToolUse ends its marker; another tool's never does, and one agent's calls run one after another). A subagent's, or a
// Monitor's (bg: its command runs on after the call), counts — such an unended marker only when its ask was raised during this call
// (an approved Edit an hour, or a minute, before it is no call beside it). Read only when the call changed something.
function askedOthers(base, sdir, id, from, now, agent) {
  const others = [];
  let dirs = [];
  try { dirs = fs.readdirSync(base).filter((n) => /^[0-9a-f]{16}$/.test(n)).map((n) => path.join(base, n)); } catch { /* none */ }
  for (const d of dirs) {
    const here = d === sdir;
    if (!here && !HU.isOwnDir(d)) continue;
    let names = [];
    try { names = fs.readdirSync(d).filter((n) => n.endsWith(".asked")); } catch { continue; }
    for (const n of names) {
      const f = path.join(d, n);
      const m = readMarker(f);
      if (!isObj(m) || typeof m.t !== "number") continue;
      if (here && n === id + ".asked") continue;
      const set = { dirs: Array.isArray(m.dirs) ? m.dirs.filter((x) => typeof x === "string") : [], all: m.all === true };
      // (1.55) a Write / Edit / NotebookEdit's marker: the one file it writes (hook-utils.js markAsked's f)
      const fk = m.c === false && Array.isArray(m.f) ? m.f.filter((x) => typeof x === "string" && x) : [];
      if (fk.length) set.files = fk;
      const end = typeof m.end === "number" ? m.end : m.t + ASKED_OPEN_MS;
      if (end < now - SWEEP_MS) { if (here) unlink(f); continue; }
      if (m.c === false) {
        // a tool the after-check never sees: this agent's own calls run one after another (counts for nothing) — but a Monitor's (bg: its
        // command runs on); another's — or another session's — counts by its span when its PostToolUse ended it (1.55: spec-hook.js stamps
        // Write / Edit / NotebookEdit — hook-utils.js endAsked); with no end (declined, not run yet, a Monitor) its run follows its ask: only
        // an ask raised during this call is a call beside it
        if (here && m.bg !== true && (typeof m.a === "string" ? m.a : null) === agent) continue;
        if (typeof m.end !== "number" && m.t < from) continue;
      }
      if (m.t <= now && end >= from) others.push(set);
    }
  }
  return others;
}
// git moved where a file lies → "accepted" (git's own: HEAD moved to another commit, older than the call, and the file holds what that
// commit holds — or, gone, the commit before held it and the new one does not; never a guards' record, which no commit holds) | "moved"
// (reported). deadline: past it no git runs (reported).
function gitVerdicts(changes, siteOf, t0, deadline) {
  const byTop = new Map();
  for (const ch of changes) { const s = siteOf(ch.file); if (s) { if (!byTop.has(s.top)) byTop.set(s.top, { s, chs: [] }); byTop.get(s.top).chs.push(ch); } }
  for (const [top, { s, chs }] of byTop) {
    const was = s.was.id, now = s.now.id; // (reftable: null — never git's own)
    const headMoved = !!was && !!now && was !== now;
    const rels = chs.map((ch) => path.relative(top, realFile(ch.file)).split(path.sep).join("/"));
    const gone = chs.map((ch, i) => (ch.kind === "gone" ? i : -1)).filter((i) => i >= 0);
    const lines = ["HEAD", ...rels.map((r) => "HEAD:" + r), ...gone.map((i) => was + ":" + rels[i])].join("\n") + "\n";
    const budget = Math.min(4000, Math.floor(deadline - Date.now()));
    let objs = null;
    if (headMoved && budget >= 250 && rels.every((r) => r && !r.startsWith("..") && !/[\r\n]/.test(r))) {
      const GIT = require(path.join(__dirname, "..", "cli", "git.js"));
      const r = GIT.gitRun(["cat-file", "--batch"], { cwd: top, input: Buffer.from(lines, "utf8"), buffer: true, timeout: budget, env: GIT.LAZY_OFF() });
      if (r.ok) objs = batchObjects(r.stdout);
    }
    const commit = objs && objs[0] && objs[0].type === "commit" ? /^committer .* (\d+) [+-]\d{4}$/m.exec(objs[0].body.toString("utf8")) : null;
    const old = !!commit && Number(commit[1]) * 1000 < t0 - GIT_SKEW_MS;
    chs.forEach((ch, i) => {
      const o = objs ? objs[i + 1] : null;
      const held = ch.kind === "gone" && objs ? objs[1 + rels.length + gone.indexOf(i)] : null; // what the commit before held
      const same = !!o && (ch.kind === "gone" ? o.missing && !!held && !held.missing && held.type === "blob"
        : !o.missing && o.type === "blob" && probe().stateDigest(ch.file, o.body) === ch.after.d);
      ch.git = old && same && !ch.record ? "accepted" : "moved";
    });
  }
}
// `git cat-file --batch` output → [{ type, body } | { missing: true }], in order
function batchObjects(buf) {
  const out = [];
  let at = 0;
  while (at < buf.length) {
    const nl = buf.indexOf(10, at);
    if (nl < 0) break;
    const head = buf.subarray(at, nl).toString("utf8");
    const m = /^\S+ (\S+) (\d+)$/.exec(head);
    if (!m) { out.push({ missing: true }); at = nl + 1; continue; }
    const n = Number(m[2]);
    out.push({ type: m[1], body: buf.subarray(nl + 1, nl + 1 + n) });
    at = nl + 1 + n + 1;
  }
  return out;
}
// a file's real path: its nearest folder that is there, real (a feature folder git removed: the folder above it — an 8.3 or a junction
// spelling of the project still meets git's real top)
function realFile(f) {
  let dir = path.dirname(path.resolve(f)), rest = path.basename(f);
  for (;;) {
    try { return path.join(fs.realpathSync.native(dir), rest); } catch { /* not there: one up */ }
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(f);
    rest = path.join(path.basename(dir), rest);
    dir = up;
  }
}

function after(payload, ids, started) {
  const base = HU.afterBase(), sdir = HU.storeSessionDir(base, ids.session);
  const preFile = path.join(sdir, ids.id + ".pre.json");
  if (!lstat(preFile) || !HU.isOwnDir(sdir)) return null;
  const pre = readPre(preFile);
  if (!pre) { unlink(preFile); return null; }
  try { fs.renameSync(preFile, path.join(sdir, LAST)); } catch { unlink(preFile); } // the next call's walk reuses what it read
  const resp = isObj(payload.tool_response) ? payload.tool_response : {};
  if (resp.backgroundTaskId || resp.backgroundedByUser === true) return null; // it runs on: not checked (stated)
  const now = Date.now();
  const mine = askedMine(sdir, ids.id, now);
  const P = probe();
  // the same walk again (no copies); which git sites moved
  const nowW = walk(pre.projects.map((p) => ({ dir: String(p.dir), level: p.level, gate: p.gate === true, files: p.files, sites: p.sites })), null);
  const moved = new Map();
  for (const [g, v] of Object.entries(isObj(pre.git) ? pre.git : {})) {
    const site = P.gitSites(v.top).sites.find((s) => s.gitDir === g);
    const now2 = site ? gitFacts(site) : null;
    if (!now2 || JSON.stringify(now2) !== JSON.stringify(v.facts)) moved.set(path.resolve(v.top), { top: v.top, was: isObj(v.facts) ? v.facts : {}, now: now2 || {} });
  }
  const siteOf = (f) => { const r = realFile(f); for (const [top, s] of moved) if (r === top || r.startsWith(top + path.sep)) return s; return null; };
  const perProject = [];
  // (1.56) a file's key NOW (entryKey: its nearest folder's real path, unfolded, and the rest as spelled) — one file however the walks spelled it
  const ekMemo = new Map(), ek = (f) => entryKey(f, ekMemo);
  // (1.56) each guards' record the walk before held → the project that held it (the walk gives a file to the first project naming it), its
  // path and entry
  const held = new Map(), heldAt = new Map();
  pre.projects.forEach((p, i) => { for (const [f, e] of Object.entries(isObj(p.files) ? p.files : {})) if (isObj(e) && e.r) { const h = { i, f, e }; if (!held.has(ek(f))) held.set(ek(f), h); if (!heldAt.has(f)) heldAt.set(f, h); } });
  // …and the one at this very path (verdict pass: two records one file now — the first one's "before" was read as both's, and the line said raised
  // what another project's entry held)
  const heldOf = (f) => heldAt.get(f) || held.get(ek(f));
  // (1.55.1) a record read after the call by a set of the walk after's records (recs: one project's, or every project's) — by path, or by
  // git folder identity (device and inode, through links: the gitdir respelled in case, through a link, an 8.3 name or an SMB path is the
  // same folder; never the path's text alone — review 1)
  const idsOf = new Map();
  const readBy = (set, f) => {
    if (set.has(f)) return true;
    const k = hereId(gitFolderId(f));
    if (k === null) return false;
    if (!idsOf.has(set)) idsOf.set(set, new Set([...set].map((x) => hereId(gitFolderId(x))).filter((x) => x !== null)));
    return idsOf.get(set).has(k);
  };
  const readsAll = new Set(nowW.recs.flatMap((s) => [...s]));
  // (1.57) the record the `.git` in the folder that led to one before the call (site: { t, r, k }) leads to now: another → { into } (what the
  // one before held is raised into it — after.js carry) | {}
  const sitesOf = (p) => (Array.isArray(p.sites) ? p.sites.filter((s) => isObj(s) && typeof s.t === "string" && typeof s.r === "string" && typeof s.k === "string") : []);
  const intoNow = (i, was) => {
    const now = was ? (nowW.sites[i] || []).find((s) => s.t === was.t) : null;
    return now && now.r !== was.r ? { into: now.r } : {};
  };
  // (1.57, review 3) each place (a record and the project's key there) its guards stood at before the call and it reads no more — its
  // `.git` moved, replaced or pointed elsewhere, its folder renamed (in letter case too) or moved with a link left; a linked worktree inside
  // its main one stands at two in one record — → the engine holds the project's floor by its outcome (after.js settle), whichever changed.
  // t: the folder of the `.git` that led there. A record respelled (its `.git` naming the same folder another way) is the one it was
  const oneRecord = (f, g) => { const k = hereId(gitFolderId(f)); return f === g || (k !== null && k === hereId(gitFolderId(g))); };
  const lostBy = (i) => sitesOf(pre.projects[i]).filter((s) => !(nowW.sites[i] || []).some((n) => n.k === s.k && oneRecord(n.r, s.r)))
    .map((s) => ({ s, h: heldOf(s.r) })).filter((x) => x.h).map(({ s, h }) => ({ t: s.t, r: s.r, k: s.k, ...(s.y === 1 ? { y: 1 } : {}), before: { d: h.e.d || null, b: h.e.b || null } }));
  const siteNaming = (p, rec) => sitesOf(p).find((s) => s.r === rec);
  const SAME = new Set(), FROM_OTHER = new Set(); // (1.56) record changes: in their own git folder; added here, held by another's walk before
  pre.projects.forEach((p, i) => {
    const a = isObj(p.files) ? p.files : {}, b = nowW.projects[i] ? nowW.projects[i].files : {};
    const changes = [];
    // (1.55) a key the walk after the call lacks and one it gained that are the SAME file reached through another spelling (sameFiles: a
    // feature folder renamed by hand in case alone where the file system folds case, the guards' record through another spelling of the
    // gitdir a .git file names) are one file — never one gone and one added, whose undo would remove it
    const pairs = sameFiles(a, b, Object.keys(a).filter((f) => !b[f]), Object.keys(b).filter((g) => !a[g]));
    const paired = new Set(pairs.values());
    const links = new Map(), mineNow = nowW.recs[i] || new Set();
    for (const f of [...Object.keys(a), ...Object.keys(b).filter((g) => !a[g] && !paired.has(g))]) {
      const x = a[f] || null;
      let y = b[f] || (pairs.has(f) ? b[pairs.get(f)] : null) || null;
      // (1.55.1, review 1) a guards' record the walk after did not find at its place — this project no longer reads it (left: its git folder
      // moved, removed or replaced, or its .git names another — its note, which tells the user its guards may have fallen), or another
      // project of the call names it now (the walk gives it to that one), or it is read through another spelling: looked at again where it
      // is, by the walk's own rule (no link from its git folder on — a link there with nothing behind it is a link too: review 2, an undo
      // wrote through it; 1.56: for a record no project of the call reads, its git folder itself too — a link or a junction left at its
      // name leads wherever the agent pointed it, and an undo made a .specs/ there; a file at its name is none: nothing can be written
      // there), and judged as a change there — a record lowered in place stays in force for whoever still reads it (another worktree of that
      // repository, another project of the call). (1.56, review 1: `left` taken over every project hid the note of the one that lost it —
      // no line at all where the record was unchanged)
      const left = !y && !!x && !!x.r && !readBy(mineNow, f);
      const unreadAll = left && !readBy(readsAll, f); // (1.56) no project of the call reads it: nothing written into its place
      const gitLink = () => { const st = lstat(path.dirname(path.dirname(f))); return !!st && st.isSymbolicLink(); };
      if (!y && x && x.r) y = (unreadAll && gitLink()) || linkOnWay(f, path.dirname(path.dirname(f)), links) ? { s: "link" } : look(f, false);
      // (review 2) a carried "before" (ct) and an unchanged signature: still unreadable — nothing new; read now, its digest decides
      if (x && y && x.s === y.s && (!Number.isFinite(x.ct) || !y.d) && !left) continue;
      // (1.55) a digest that did not move: no change — but an observed log's lines may be as before because a line appended in the call was
      // taken out again: judged by its journal (same: erased or accepted, nothing written); (1.55.1) a record left as it was: said so
      if (x && y && x.d && y.d && x.d === y.d) {
        if ((P.guardedFileOf(f) || {}).setting === "observed") changes.push({ file: f, kind: "changed", before: { d: x.d, b: x.b || null }, after: { d: y.d }, git: null, record: false, same: true });
        else if (left) changes.push({ file: f, kind: "changed", before: { d: x.d, b: x.b || null }, after: { d: y.d }, git: null, record: true, left: true, ...intoNow(i, siteNaming(p, f)) });
        continue;
      }
      // a regular file the walk did not read (past READ_MAX, or it could not be opened): there, unread — a change to report, never a gone one
      const unread = (e) => !!e && !e.d && !["link", "dir", "other"].includes(e.s);
      const regular = (e) => !!e && (!!e.d || unread(e));
      const kind = !regular(y) ? "gone" : !x ? "added" : "changed";
      if (kind === "gone" && !x) continue;
      // (1.55.1, review 2; 1.56) a guards' record whose git folder is now another folder than before (a junction to another repository's,
      // another git folder moved into the name, a copy put in its place) — `g`, the snapshot's identity, against the folder at its path
      // now: where no project of the call reads it, that folder's — reported, never written into (review 2: another repository's record
      // overwritten with this one, its guards fallen; 1.56: one holding no record got this one made there). Where a project still reads
      // it, and where the file system gives no identity (an inode of 0: some SMB servers, overlay / NFS cases), the record there is merged
      // into, never written over (merge: the engine raises the entries from before into it, keeping its own — after.js recordRaised); a
      // record gone from a path the project still reads is written back as before (rm -rf .git, git init: the new folder gets it back)
      const nowG = x && x.r ? gitFolderId(pairs.has(f) ? pairs.get(f) : f) : null;
      // (1.57) the same inode with another birth time, or none, is maybe the same folder ("maybe": like): merged into as well, so a copy's own
      // entries stay — and where nothing can be merged, the record before back whole, as in the folder it was
      const stays = x && x.r ? sameFolder(x.g, nowG) : null, same = stays === true, like = stays === "maybe", other = stays === false;
      const elsewhere = other && unreadAll;
      // (1.56, review 1) a record no project reads whose git folder is gone: made again at its old place (git init there then has it) only
      // where the folder that held it is the one before (`gp`) — a junction put at it, or that folder gone, leads elsewhere (both trees made
      // <wherever it led>/<git folder>/.specs/roadmap.json)
      const parentOther = !!(x && x.r) && unreadAll && kind === "gone" && nowG === null && typeof x.gp === "string" && (gitParentId(f) === null || sameFolder(x.gp, gitParentId(f)) === false);
      const merge = !!(x && x.r) && regular(y) && !same && !elsewhere, to = left ? intoNow(i, siteNaming(p, f)) : {};
      const ch = { file: f, kind, before: x ? { d: x.d || null, b: x.b || null } : null, after: regular(y) ? { d: y.d || null } : null, git: null, record: !!(x && x.r) || !!(y && y.r),
        ...(y && y.s === "link" ? { linked: true } : {}), ...(unread(y) ? { unread: true } : {}),
        ...(y && (y.s === "dir" || y.s === "other") ? { notFile: true } : {}), // (1.55) a folder, a FIFO, a device there now: reported
        ...(x && Number.isFinite(x.ct) ? { since: x.ct } : {}), // (1.55) its "before" carried from an earlier call (CARRY)
        // (1.55.1) a guards' record the project no longer reads: the engine adds that to its line, whatever the verdict (a paired key is the
        // same record through another spelling: still read)
        ...(left ? { left: true } : {}), ...(elsewhere ? { elsewhere: true } : {}), ...(parentOther ? { parentOther: true } : {}),
        ...(merge ? { merge: true, ...(other ? { other: true } : {}), ...(like ? { like: true } : {}) } : {}),
        // (1.57) the record the project reads now through the same `.git` (into: its guards are raised into it — after.js carry); its old
        // git folder gone (gitGone): then not made again there, where the guards were carried
        ...to, ...(left && kind === "gone" && nowG === null ? { gitGone: true } : {}),
        // (1.55.1) one file through two spellings: the one the walk after read, where a record's write-back is read once more (a shadow
        // copy or a cloned volume repeating the folder's and the file's identity pairs another file — never called put back)
        ...(pairs.has(f) ? { as: pairs.get(f) } : {}) };
      changes.push(ch);
      if (same || like) SAME.add(ch);
      if (!x && y && y.r) { const h = held.get(ek(f)); if (h && h.i !== i) FROM_OTHER.add(ch); }
    }
    // (1.56, review 2) a guards' record this project looked at before that another project's walk held (the first naming it: the main
    // worktree's, its linked worktree's record), which this one no longer reads: its note here (via) — the change itself, if any, is judged
    // on the line of the project that held it (review 2: the linked worktree listed after its main worktree lost the record and its floor,
    // and no line said so)
    for (const r of new Set(sitesOf(p).map((s) => s.r))) { // (review 2: a record read by two keys got two lines)
      if (a[r]) continue;
      const h = held.get(ek(r));
      if (!h || h.i === i || readBy(mineNow, r)) continue;
      const y = linkOnWay(r, path.dirname(path.dirname(r)), links) ? null : look(r, false);
      changes.push({ file: r, kind: "changed", before: { d: h.e.d || null, b: h.e.b || null }, after: y && y.d ? { d: y.d } : null, git: null, record: true, left: true, via: true, ...intoNow(i, siteNaming(p, r)) });
    }
    const lost = lostBy(i);
    perProject.push({ dir: p.dir, level: p.level, changes, ...(lost.length ? { lost, now: nowW.sites[i] || [] } : {}) });
  });
  // (1.56, review 1) guards' record changes that are one file NOW (a junction put at a git folder, a nested project's .git linked to the
  // outer one's: two records before, one after) — judged once: an added one another project's walk held before is that project's record
  // seen from here (dropped where a line judges that record — a via note is none: review 3, the line of a project joining the repository
  // was dropped for a linked worktree's note; alone it is a record that appeared — kept, said so); of those that would write it (review 2:
  // never a change through a link, one left as it was, a note — a linked record or an untouched one made the owner, or left none, and the
  // record lowered in place stayed lowered; review 3: a file the walk could not read IS written — the engine reads it again, up to 64 MB), the one in its own git folder (SAME) is judged, the others left to its line
  // (shared: reported, never written over — review 1: I's record written over J's, one project's entry lost — but, 1.57, the guards it
  // held raised into that one file once its line is settled: into); with no such one, the first is (merged into the file there: other)
  const writes = (ch) => !!ch.before && !ch.linked && !ch.notFile && !ch.elsewhere && !ch.parentOther && !ch.via &&
    !(ch.after && ch.before.d && ch.before.d === ch.after.d);
  const groups = new Map();
  for (const pp of perProject) for (const ch of pp.changes) if (ch.record) { const k = ek(ch.file); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(ch); }
  const drop = new Set();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    let rest = g.filter((ch) => !FROM_OTHER.has(ch));
    if (!rest.some((ch) => !ch.via)) rest = [...rest, ...g.filter((ch) => FROM_OTHER.has(ch)).slice(0, 1)];
    for (const ch of g) if (!rest.includes(ch)) drop.add(ch);
    const w = rest.filter(writes);
    if (w.length < 2) continue;
    const owner = w.find((ch) => SAME.has(ch)) || w[0];
    for (const ch of w) if (ch !== owner) { ch.shared = true; if (!ch.left) ch.into = ch.file; }
  }
  // (1.57) a record that appeared for one project and IS the file another project's change is about, reached by a path the file system
  // resolves to another one (an SMB path to a local folder: two keys): that change's line judges it. One folder, one file and the same
  // times to the nanosecond — a cloned volume repeating the ids holds the record as it was before the call, not as this one left it; a hard
  // link in another git folder is another entry, judged and put back on its own
  const entryNow = (f) => {
    try {
      const st = fs.lstatSync(f, { bigint: true }), d = hereId(gitFolderId(f)), id = idOf(st);
      return d !== null && st.isFile() && id !== null ? [d, id, st.size, st.mtimeNs, st.ctimeNs].join(":") : null;
    } catch { return null; }
  };
  const records = perProject.flatMap((pp) => pp.changes.filter((ch) => ch.record && !drop.has(ch)).map((ch) => ({ ch, pp })));
  const judged = records.filter(({ ch }) => ch.before && !ch.via && !ch.linked && ch.kind === "changed");
  for (const { ch, pp } of judged.length ? records.filter((x) => !x.ch.before) : []) {
    const e = entryNow(ch.file);
    if (e !== null && judged.some((x) => x.pp !== pp && entryNow(x.ch.file) === e)) drop.add(ch);
  }
  const projects = [], all = [];
  for (const pp of perProject) {
    const changes = pp.changes.filter((ch) => !drop.has(ch));
    if (changes.length || pp.lost) { projects.push({ ...pp, changes }); all.push(...changes); }
  }
  if (!projects.length) return null;
  const others = askedOthers(base, sdir, ids.id, pre.t, now, typeof payload.agent_id === "string" && payload.agent_id ? payload.agent_id : null);
  gitVerdicts(all.filter((ch) => !ch.via && siteOf(ch.file)), siteOf, pre.t, started + AFTER_BUDGET_MS);
  const spec = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const keptDir = path.join(sdir, "kept", ids.id);
  let n = 0, keptTotal = null;
  // (1.55) the session's kept copies counted once a check, on the first one (KEPT_MAX)
  const keptSoFar = () => {
    if (keptTotal !== null) return keptTotal;
    keptTotal = 0;
    try { for (const d of fs.readdirSync(path.join(sdir, "kept"))) { const dd = path.join(sdir, "kept", d); try { for (const f of fs.readdirSync(dd)) { const st = lstat(path.join(dd, f)); if (st) keptTotal += st.size; } } catch { /* a file */ } } } catch { /* none */ }
    return keptTotal;
  };
  const r = spec.afterCheck({
    session: ids.session, id: ids.id, t: pre.t, projects, asked: mine, overlaps: others, win: process.platform === "win32",
    deadline: started + AFTER_BUDGET_MS,
    // (a copy is its key's content, or none: a file planted under that name is never written back)
    blob: (key) => { if (!/^[0-9a-f]{64}$/.test(String(key))) return null; const f = path.join(sdir, "blobs", key); const st = lstat(f); if (!st || !st.isFile()) return null; try { const b = fs.readFileSync(f); return sha256(b) === key ? b : null; } catch { return null; } },
    keep: (file, buf) => {
      if (keptSoFar() + buf.length > KEPT_MAX) return null;
      if (!HU.ownDir(path.join(sdir, "kept")) || !HU.ownDir(keptDir)) return null;
      const f = path.join(keptDir, ++n + "-" + path.basename(file));
      if (!HU.writeStoreFile(f, buf)) return null;
      keptTotal += buf.length;
      return f;
    },
  });
  if (r && Array.isArray(r.items)) { carryFrom(sdir, pre, r.items); if (n > 0) pruneKept(keptDir, r.items); }
  if (!r || !r.block) return null;
  // PostToolUse: decision "block" — the reason goes to the agent beside the tool's result and it carries on, told to run nothing more toward
  // the change and to tell the user (a live Claude Code 2.1.335 run: it did, and its turn ended there); a failed call's event
  // (PostToolUseFailure) takes only additionalContext (code.claude.com/docs/en/hooks → Decision control). systemMessage: the user's.
  const out = HU.eventOf(payload) === "PostToolUseFailure"
    ? { hookSpecificOutput: { hookEventName: "PostToolUseFailure", additionalContext: r.reason } }
    : { decision: "block", reason: r.reason };
  if (r.userNote) out.systemMessage = r.userNote;
  return out;
}

// ---- the hook --------------------------------------------------------------------------------------------------------------------
// opts.started: when the hook began (ms; its process's start when it runs alone — the timeout counts from the spawn), else now
function decide(raw, opts) {
  const started = opts && Number.isFinite(opts.started) ? opts.started : Date.now();
  const payload = HU.payloadOf(raw);
  if (!payload) return null;
  const event = HU.eventOf(payload);
  if (!HU.afterChecked(toolOf(payload))) return null;
  const ids = HU.callIds(payload, raw);
  if (!ids.session || !ids.id) return null;
  if (event === "PreToolUse") return before(payload, ids);
  if (event === "PostToolUse" || event === "PostToolUseFailure") return after(payload, ids, started);
  return null;
}

module.exports = { decide, projectFiles, gitFacts, batchObjects, pruneKept, folderId, sameFolder, BLOB_MAX, READ_MAX, SESSION_BLOBS_MAX, ASKED_OPEN_MS };
if (require.main === module) HU.runHook((raw, opts) => (opts.tooBig ? null : decide(raw, { started: Math.round(performance.timeOrigin) })), { maxInput: MAX_PAYLOAD });
