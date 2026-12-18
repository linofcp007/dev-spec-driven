"use strict";

/**
 * dev-spec-driven engine — the after-check (1.54). The approval guard reads a call's TEXT before it runs; spellings it does not read
 * still reach the spec state. hooks/after-hook.js therefore snapshots the guarded files the engine reads (probe.js guardedFileOf) before
 * every Bash / PowerShell / other MCP server's call of a guarded session (meta.approvalGuard ask / deny, the floor included) and compares
 * them after it; git's own moves it settles itself (it runs git — the engine never does). What changed and git did not account for comes
 * here: afterCheck judges each change — the engine's own writes (the journal beside the files, engine/files.js journalWrite; an
 * approval-class one a CLI or a script made in the call's own Claude Code session stays the call's), an approved call's, the rest —,
 * undoes what it may under the engine's locks (the current bytes kept first) and words the report: the agent's block reason and the
 * user's note, with the command that puts each undone file back. Lazy tier: only a guarded session's call that changed a guarded file
 * loads it. The rules: docs/maintainers/claude-code-integration.md → The after-check.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const path = require("path");
const i18n = require("../i18n.js");
const { guardedFileOf, journalPathOf, fileKey, stateDigest, lineDigest, logLines, textOf, ratchetEntryOf, ladderRank, JOURNAL_OLD } = require("../probe.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let withLockFile, LOCK_FILE, ROADMAP_LOCK_FILE, writeFileAtomic, removeSpecFile, JOURNAL_WRITER, readBytes, readBytesFrom, FOLD_CASE, isObj, own; // files.js · core
let initGuardDowns, approvalRolesFrom, APPROVAL_GATED_TRACKS, userDefaults, projectLang, approvalGuardInput, timeOf; // approval.js · gates.js · shell-lex.js · doctor.js · state · guards.js · finish.js
function __link(E) { ({ withLockFile, LOCK_FILE, ROADMAP_LOCK_FILE, writeFileAtomic, removeSpecFile, JOURNAL_WRITER, readBytes, readBytesFrom, FOLD_CASE,
  isObj, own, initGuardDowns, approvalRolesFrom, APPROVAL_GATED_TRACKS, userDefaults, projectLang, approvalGuardInput, timeOf } = E); }

const AFTER_SKEW_MS = 2000; // a journal entry this much older than the snapshot still counts (two processes' clocks, a write's own span)
const AFTER_LOCK_WAIT_MS = 2000; // the restore's wait for an engine lock — well inside the hook's 10 s (busy: left in place, said)
const AFTER_LINES = 10; // files a report names, then "and N more"
const ACCEPTED_WRITERS = new Set(["mcp", "hook", "after"]); // the MCP server (its approval-shaped tools are guarded on their own), a hook, a restore
const LEVELS = ["off", "ask", "deny"];

const sameDir = (a, b) => { const k = (d) => { const r = path.resolve(String(d)); return FOLD_CASE ? r.toLowerCase() : r; }; return k(a) === k(b); };
const covers = (set, dir) => !!set && (set.all === true || (Array.isArray(set.dirs) && set.dirs.some((d) => sameDir(d, dir))));
const parseJson = (buf) => { try { return JSON.parse(textOf(buf)); } catch { return undefined; } };
const jsonEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- the journal -----------------------------------------------------------------------------------------------------------------
// The entries of the journals a file's writes go to (writes.jsonl and the rotated writes.old.jsonl beside it), from `since` on, for that
// file's key — memoized per journal for one check (memo: { all, at: the current journal's size and identity when read }). A line that
// does not parse is skipped.
const entriesOf = (buf, all) => {
  for (const line of buf.toString("utf8").split("\n")) {
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (isObj(e) && typeof e.p === "string" && typeof e.t === "number") all.push(e);
  }
  return all;
};
function journalRead(j) {
  const all = [];
  const old = readBytes(path.join(path.dirname(j), JOURNAL_OLD));
  if (old) entriesOf(old, all);
  const cur = readBytesFrom(j, 0);
  if (!cur) return { all, at: null };
  const end = cur.buf.lastIndexOf(10) + 1; // whole lines only: a line still being appended is read next time
  entriesOf(cur.buf.subarray(0, end), all);
  return { all, at: { size: end, id: cur.id } };
}
function journalFor(file, since, memo) {
  const j = journalPathOf(file);
  if (!j) return [];
  if (!memo.has(j)) memo.set(j, journalRead(j));
  const k = fileKey(file);
  return memo.get(j).all.filter((e) => e.p === k && e.t >= since);
}
// Has the engine journaled a write of the file since `since` — what was read already, then only what the journal gained since (the
// whole of both again when it was rotated or replaced meanwhile: another identity, or shorter). The memo follows what it read.
function journalSince(file, since, memo) {
  const j = journalPathOf(file);
  if (!j) return false;
  if (!memo.has(j)) memo.set(j, journalRead(j));
  const m = memo.get(j);
  const tail = m.at ? readBytesFrom(j, m.at.size) : null;
  if (tail && tail.id === m.at.id && tail.size >= m.at.size) {
    const end = tail.buf.lastIndexOf(10) + 1;
    entriesOf(tail.buf.subarray(0, end), m.all);
    m.at = { size: m.at.size + end, id: tail.id };
  } else memo.set(j, journalRead(j));
  return journalFor(file, since, memo).length > 0;
}

// ---- approval-class changes ------------------------------------------------------------------------------------------------------
// Does a change ADD an approval or take a guard down — what the approval guard asks about, the change a CLI or a script made in the
// call's own session that stays the call's even when the engine journaled it? before / after: the bytes (null: absent). Anything that
// can't be read counts (fail closed).
// record: the file is a guards' record (<common dir>/.specs/roadmap.json — the hook's walk knows which).
function approvalClass(file, before, after, record) {
  const g = guardedFileOf(file);
  const kind = g ? g.setting : null;
  if (kind === "state") return stateApprovalClass(before, after);
  if (kind === "roadmap") return record ? recordLowered(before, after) : metaLowered(before, after);
  if (kind === "guardian-launcher") return false; // the engine writes its one launcher
  return true; // dev-guardian's baseline (the engine never writes it), an observed log (only the observe hook writes one)
}
// a .state.json: an approval or a sign-off added or re-stamped, an approval-history record that is no revocation, of an approval not in
// force before, a protected test's protection lifted or its content accepted, a gated track (+tdd, +ai) dropped, the feature's state gone
function stateApprovalClass(before, after) {
  if (after === null) return true;
  const a = parseJson(after), b = before === null ? {} : parseJson(before);
  if (!isObj(a) || !isObj(b)) return true;
  const map = (s, k) => (isObj(s[k]) ? s[k] : {});
  const addedIn = (k) => Object.keys(map(a, k)).some((x) => !own(map(b, k), x) || !jsonEq(map(a, k)[x], map(b, k)[x]));
  if (addedIn("approvals") || addedIn("signoffs")) return true;
  // a new history record that is no revocation, of an approval that was not in force before (spec_upgrade's legacy records and seeded
  // snapshots document approvals in force)
  const had = new Set((Array.isArray(b.approvalHistory) ? b.approvalHistory : []).map((r) => JSON.stringify(r)));
  const inForce = (r) => isObj(r) && typeof r.phase === "string" && isObj(map(b, "approvals")[r.phase]) && map(b, "approvals")[r.phase].at === r.at;
  if ((Array.isArray(a.approvalHistory) ? a.approvalHistory : []).some((r) => !had.has(JSON.stringify(r)) && !(isObj(r) && r.revoked === true) && !inForce(r))) return true;
  if (protectionLowered(map(b, "protectedTests"), map(a, "protectedTests"), b, a)) return true;
  const tracks = (s) => new Set((Array.isArray(s.tracks) ? s.tracks : []).map((t) => String(t).replace(/^\+/, "").toLowerCase()));
  const tb = tracks(b), ta = tracks(a);
  return APPROVAL_GATED_TRACKS.some((t) => tb.has(t) && !ta.has(t));
}
// a feature's protected tests (engine/protect.js: { files: {rel: hash | null}, lifts: [records] }) lowered: a listed file dropped; a hash
// changed that no first tick explains (protectOnTick re-baselines the files a task names at its FIRST tick — a ticks key new in the
// change, never ticked or unticked before); a lift record added that is no `protect <file>` one (revoked: the guard back up) — a lift
// (`unprotect`) or an accept; a lift record gone (a dropped `protect` record revives the lift before it). Files added (a snapshot, a
// tick's, `protect`'s) are no lowering.
function protectionLowered(pb, pa, b, a) {
  const fb = isObj(pb.files) ? pb.files : {}, fa = isObj(pa.files) ? pa.files : {};
  const ticked = (s) => (isObj(s.ticks) ? Object.keys(s.ticks) : []);
  const before = new Set([...ticked(b), ...(Array.isArray(b.unticks) ? b.unticks.filter(isObj).map((u) => String(u.n)) : [])]);
  const firstTick = ticked(a).some((n) => !before.has(n));
  for (const f of Object.keys(fb)) {
    if (!own(fa, f)) return true;
    if (!jsonEq(fa[f], fb[f]) && !firstTick) return true;
  }
  const lifts = (p) => (Array.isArray(p.lifts) ? p.lifts.map((l) => JSON.stringify(l)) : []);
  const lb = lifts(pb), la = new Set(lifts(pa));
  if (lb.some((l) => !la.has(l))) return true;
  const had = new Set(lb);
  return (Array.isArray(pa.lifts) ? pa.lifts : []).some((l) => !had.has(JSON.stringify(l)) && !(isObj(l) && l.revoked === true));
}
// roadmap.json: a guard-down between the two metas, each read as the engine reads it — the approval guard's level (guards.js
// approvalGuardInput: trimmed, any case), the stop gate (a boolean, else the user's option: guards.js stopCheckEnabled), the evidence mode
// and, observed, since when (evidence.js observedProof grandfathers a red proof older than it: a later one, or one where there was none,
// lets more through) — and the rest as spec_init's would be judged (approval.js initGuardDowns: the edit guard, an approval role or a
// project check removed or changed). The level it lowers from is the meta's own before the call — never the one the guards' record holds
// above it (the record keeps that level whatever the file says, so a write that leaves the file's level as it was lowers nothing).
function metaLowered(before, after) {
  if (after === null) return true;
  const ja = parseJson(after), jb = before === null ? {} : parseJson(before);
  if (!isObj(ja) || !isObj(jb)) return true;
  const ma = isObj(ja.meta) ? ja.meta : {}, mb = isObj(jb.meta) ? jb.meta : {};
  const level = (m) => approvalGuardInput(m.approvalGuard) || "off";
  const stop = (m) => (typeof m.stopCheck === "boolean" ? m.stopCheck : userDefaults().stopCheck !== false);
  const observed = (m) => m.evidence === "observed";
  if (LEVELS.indexOf(level(ma)) < LEVELS.indexOf(level(mb))) return true;
  if (stop(mb) && !stop(ma)) return true;
  if (observed(mb) && !observed(ma)) return true;
  const sa = timeOf(ma.evidenceSince), sb = timeOf(mb.evidenceSince);
  if (observed(mb) && sa !== null && (sb === null || sa > sb)) return true;
  const checks = {};
  for (const [n, c] of Object.entries(isObj(mb.checks) ? mb.checks : {})) if (typeof c === "string") checks[n] = isObj(ma.checks) && typeof ma.checks[n] === "string" ? ma.checks[n] : "";
  const ch = { guard: own(ma, "guard") ? ma.guard : userDefaults().guard || false, roles: approvalRolesFrom(ma.approvalRoles), checks };
  return initGuardDowns(ch, level(mb), mb).length > 0;
}
// the guards' record (<common dir>/.specs/roadmap.json): an entry's setting lowered, a revocation dropped or moved earlier (state.js
// revocationCut cuts an approval older than the revocation's time: an earlier time cuts fewer)
const revokedAt = (v) => { const n = typeof v === "string" ? Date.parse(v) : NaN; return Number.isFinite(n) ? n : -Infinity; };
function recordLowered(before, after) {
  if (after === null) return true;
  const ja = parseJson(after), jb = before === null ? {} : parseJson(before);
  if (!isObj(ja) || !isObj(jb)) return true;
  const keys = isObj(jb.ratchet) && isObj(jb.ratchet.projects) ? Object.keys(jb.ratchet.projects) : [];
  const ta = textOf(after), tb = textOf(before || Buffer.from("{}"));
  return keys.some((k) => {
    const eb = ratchetEntryOf(tb, k), ea = ratchetEntryOf(ta, k);
    if (!eb) return false;
    if (!ea || ea.broken) return true;
    if (["approvalGuard", "guard", "evidence"].some((s) => own(eb, s) && ladderRank(s, ea[s]) < ladderRank(s, eb[s]))) return true;
    const rb = isObj(eb.revoked) ? eb.revoked : {}, ra = isObj(ea.revoked) ? ea.revoked : {};
    return Object.keys(rb).some((f) => !isObj(ra[f]) || Object.keys(rb[f]).some((ph) => !own(ra[f], ph) || revokedAt(ra[f][ph]) < revokedAt(rb[f][ph])));
  });
}

// ---- judging one change ----------------------------------------------------------------------------------------------------------
// Is a journaled write the engine's own business (accepted) — or the call's? The MCP server's, a hook's, a restore's: accepted; git's
// merge driver's: while git is at work there (the hook saw it move); a CLI's or a script's run by someone else (another session, a
// terminal outside Claude Code: no `c`): accepted; one made in this call's own session: accepted unless `classed(e)` — the change is one
// the approval guard asks about.
function writerOk(e, ch, ctx, classed) {
  if (ACCEPTED_WRITERS.has(e.w)) return true;
  if (e.w === "driver" && ch.git === "moved") return true;
  if (!(e.c && (e.c === ctx.session || e.c === "?"))) return true;
  return !classed(e);
}
// The journaled writes that lead from the file as the snapshot saw it (from: its digest, null absent) to the file now (to), oldest first:
// from the latest entry that wrote `to`, each one's r (what it replaced) the digest an earlier entry wrote, back to `from` — or null, a step
// no entry accounts for: an edit the journal never saw, carried or not by a later engine write that read it (files.js journalPrior).
function chainOf(entries, from, to) {
  const hs = entries.filter((x) => own(x, "h"));
  const links = [];
  let want = to, end = hs.length;
  while (links.length < hs.length) {
    let k = end - 1;
    while (k >= 0 && hs[k].h !== want) k--;
    if (k < 0) return null;
    links.unshift(hs[k]);
    if (hs[k].r === from) return links;
    if (!own(hs[k], "r") || hs[k].r === "?") return null;
    want = hs[k].r;
    end = k;
  }
  return null;
}
// → { verdict: "accepted" | "undo" | "report", why, restore?: Buffer | null (the bytes to write back; null: remove the file) }
function judge(ch, ctx) {
  const { dir } = ctx.project;
  if (covers(ctx.asked, dir)) return { verdict: "accepted", why: "asked" };
  if (ch.git === "accepted") return { verdict: "accepted", why: "git" };
  // a link now on the file's way (or the file a link): the engine reads it as absent, or its record as broken — nothing to write back
  // through a link: reported
  if (ch.linked) return { verdict: "report", why: "link" };
  const before = ch.before && ch.before.b ? ctx.blob(ch.before.b) : null;
  const beforeKnown = !ch.before || !!before; // added: nothing before; else its copy is there
  const after = ch.kind === "gone" ? null : readBytes(ch.file);
  const entries = journalFor(ch.file, ctx.t - AFTER_SKEW_MS, ctx.memo);
  const kind = (guardedFileOf(ch.file) || {}).setting;
  // an observed log is judged by its lines (the CLI's own run — done --run — is the CLI's, as a hook's and the MCP server's: a script's
  // in this session is not): the log now is the end of the old one (all of it, or what a trim kept) and then new lines; each new line
  // journaled by such a writer (an append's `a`), and old lines gone only by such a writer's whole-file write of what it is now (the trim)
  const logWriter = (e) => !ch.moved && e.w !== "cli";
  // (a log that moved with its feature folder — movePaired — is the move's: the chain below, as its state file)
  if (kind === "observed" && !ch.moved && after && (ch.kind === "added" || before)) {
    const bl = before ? logLines(textOf(before)) : [], al = logLines(textOf(after));
    const B = bl.map(lineDigest), L = al.map(lineDigest);
    let p = Math.min(B.length, L.length);
    while (p > 0 && !L.slice(0, p).every((d, i) => d === B[B.length - p + i])) p--;
    const whole = p === B.length; // the old log whole, then new lines (a log the call created: only new lines)
    const lineOk = (l) => { const d = lineDigest(l); const e = entries.filter((x) => x.a === d).pop(); return !!e && writerOk(e, ch, ctx, logWriter); };
    const fresh = al.slice(p), kept = fresh.filter(lineOk);
    const trim = whole || entries.some((x) => x.h === ch.after.d && writerOk(x, ch, ctx, logWriter));
    if (kept.length === fresh.length && trim) return { verdict: "accepted", why: "journal" };
    if (!whole) return held(ch, ctx, { restore: before });
    const rest = Buffer.concat([before || Buffer.alloc(0), Buffer.from(kept.map((l) => l.replace(/\r$/, "") + "\n").join(""), "utf8")]);
    return held(ch, ctx, { restore: ch.kind === "added" && !rest.length ? null : rest });
  }
  // any other change: a chain of journaled writes from what the snapshot saw to what the file holds now, each link a writer that may
  // (the arriving end of a move: its first link — the move — carried what the end it left held before the call, not an edit made there)
  const links = chainOf(entries, ch.before ? ch.before.d : null, ch.kind === "gone" ? null : ch.after.d);
  const carried = ch.carried === undefined || (!!links && links[0].h === ch.carried);
  const classed = kind === "observed" ? logWriter : () => !ch.moved && (!beforeKnown || approvalClass(ch.file, before, after, ch.record === true));
  if (links && carried && links.every((e) => writerOk(e, ch, ctx, classed))) return { verdict: "accepted", why: "journal" };
  return held(ch, ctx, { restore: ch.kind === "added" ? null : before, noCopy: !beforeKnown });
}
// A feature's folder (a .state.json's, a feature's observed log's), or null — a project-level file.
function featureFolderOf(file) {
  const g = guardedFileOf(file) || {};
  const abs = path.resolve(file);
  return g.setting === "state" ? path.dirname(abs) : g.setting === "observed" && g.feature ? path.dirname(path.dirname(abs)) : null;
}
const entryGone = (p) => { try { fs.lstatSync(p); return false; } catch (e) { return e.code === "ENOENT" || e.code === "ENOTDIR"; } };
// A feature folder the call moved whole (archived, restored, renamed): its state file gone from a folder that is gone (ch.folderGone) and
// one added elsewhere in the same project that adds no approval over it — the copy from before the call against what arrived (an
// observed log: the same lines). Both ends are then no approval (the approval guard asks about none of these moves; a removal, with no
// end to arrive at, stays the call's). Read before any undo: a restore removes the end it pairs with.
function movePaired(ch, changes, ctx) {
  const kind = (guardedFileOf(ch.file) || {}).setting;
  if (kind !== "state" && kind !== "observed") return false;
  const same = changes.filter((o) => o !== ch && (guardedFileOf(o.file) || {}).setting === kind);
  if (ch.kind === "gone" && ch.folderGone) return same.some((o) => o.kind === "added" && movePair(ch, o, ctx));
  if (ch.kind !== "added") return false;
  const o = same.find((x) => x.kind === "gone" && x.folderGone && movePair(x, ch, ctx));
  if (o) ch.carried = o.before.d; // what the move must have carried: the end it left, as the snapshot saw it
  return !!o;
}
function movePair(gone, added, ctx) {
  if (!gone.before || !added.after) return false;
  if ((guardedFileOf(gone.file) || {}).setting === "observed") return !!gone.before.d && gone.before.d === added.after.d;
  const was = gone.before.b ? ctx.blob(gone.before.b) : null, now = readBytes(added.file);
  return !!was && !!now && !stateApprovalClass(was, now);
}
// a change judged the call's own: undone — unless git moved where it lies or an approved call ran beside it (reported), or no copy of
// what it replaced was kept (reported)
function held(ch, ctx, r) {
  if (ch.git === "moved") return { verdict: "report", why: "git" };
  if (ctx.overlaps.some((o) => covers(o, ctx.project.dir))) return { verdict: "report", why: "overlap" };
  if (r.noCopy) return { verdict: "report", why: "noCopy" };
  return { verdict: "undo", why: "undo", restore: r.restore };
}

// ---- undoing one change ----------------------------------------------------------------------------------------------------------
// The engine lock a guarded file is written under: its feature folder's (a .state.json, a feature's observed log), else the .specs
// folder's roadmap lock (roadmap.json, the project's observed log, the launcher, the guards' record; dev-guardian's baseline: the
// project's). A folder that is gone: the .specs folder's.
function lockOf(file) {
  const g = guardedFileOf(file) || {};
  const abs = path.resolve(file);
  if (g.setting === "guardian-baseline") return path.join(path.dirname(path.dirname(abs)), ".specs", ROADMAP_LOCK_FILE);
  const folder = featureFolderOf(abs);
  const specs = specsAbove(abs);
  if (folder && readBytes(path.join(folder, ".state.json")) !== null) return path.join(folder, LOCK_FILE);
  return path.join(specs || path.dirname(abs), ROADMAP_LOCK_FILE);
}
const specsAbove = (abs) => { let d = path.dirname(abs); for (;;) { if (path.basename(d).toLowerCase() === ".specs") return d; const up = path.dirname(d); if (up === d) return null; d = up; } };
// Under the lock: the file still as the check saw it (compare-and-swap: its digest, no journal entry since the check began), its current
// bytes kept (ctx.keep), then the copy from before written back (or the added file removed) — as the after-check's own write ("after").
// The lock's wait ends at the check's deadline; a lock found busy once is busy for the rest of the check (no second wait on it).
// → "undone" | "busy" | "again" | "failed"
function undo(ch, r, ctx) {
  const lock = lockOf(ch.file);
  if (ctx.busy.has(lock)) return "busy";
  const prev = globalThis[JOURNAL_WRITER];
  globalThis[JOURNAL_WRITER] = "after";
  try {
    const waitMs = Math.max(0, Math.min(AFTER_LOCK_WAIT_MS, Math.floor(ctx.deadline - Date.now())));
    return withLockFile(lock, () => {
      const cur = readBytes(ch.file);
      const curD = cur === null ? null : stateDigest(ch.file, cur);
      if (curD !== (ch.kind === "gone" ? null : ch.after.d)) return "again";
      if (journalSince(ch.file, ctx.checkAt, ctx.memo)) return "again";
      if (cur !== null) {
        const kept = ctx.keep(ch.file, cur, ch);
        if (!kept) return "failed"; // never undone without the bytes it replaces
        ch.kept = kept;
      }
      if (r.restore === null) { if (cur !== null) removeSpecFile(ch.file); } else writeFileAtomic(ch.file, r.restore);
      return "undone";
    }, { waitMs, onBusy: () => { ctx.busy.add(lock); return "busy"; }, onRefused: () => "failed" });
  } catch {
    return "failed";
  } finally {
    globalThis[JOURNAL_WRITER] = prev;
  }
}

// ---- the check -------------------------------------------------------------------------------------------------------------------
// input (hooks/after-hook.js): { session, id, t (the snapshot's ms), projects: [{ dir, level (1 ask · 2 deny), changes: [{ file, kind
// "changed" | "added" | "gone", before: { d, b } | null, after: { d } | null, git: "accepted" | "moved" | null }] }], asked: null | {
// dirs, all }, overlaps: [{ dirs, all }], blob(b) → Buffer | null, keep(file, buf, change) → the kept copy's path | null, win, deadline
// (ms: no undo starts after it — the hook's own time limit is near; the rest is reported "late") }
// → { items: [{ file, rel, project, kind, verdict: "accepted" | "undone" | "reported", why, kept? }], block, reason, userNote }
function afterCheck(input) {
  const ctx = { session: String(input.session || ""), t: Number(input.t) || 0, checkAt: Date.now(), memo: new Map(), asked: input.asked || null,
    overlaps: Array.isArray(input.overlaps) ? input.overlaps : [], blob: input.blob, keep: input.keep, busy: new Set(),
    deadline: Number.isFinite(input.deadline) ? input.deadline : Infinity };
  const items = [];
  let lang = "en", deny = false;
  for (const project of Array.isArray(input.projects) ? input.projects : []) {
    ctx.project = project;
    // (a feature folder the call moved whole: its state files leave with it — read before any undo writes one back or removes one)
    const changes = project.changes || [];
    for (const ch of changes) { const d = ch.kind === "gone" ? featureFolderOf(ch.file) : null; ch.folderGone = !!d && entryGone(d); }
    for (const ch of changes) ch.moved = movePaired(ch, changes, ctx);
    for (const ch of project.changes || []) {
      const j = judge(ch, ctx);
      const item = { file: ch.file, rel: path.relative(project.dir, ch.file).split(path.sep).join("/"), project: project.dir, kind: ch.kind, verdict: "accepted", why: j.why };
      if (j.verdict === "report") item.verdict = "reported";
      if (j.verdict === "undo") {
        const done = Date.now() >= ctx.deadline ? "late" : undo(ch, j, ctx);
        if (done === "undone") { item.verdict = "undone"; item.kept = ch.kept || null; item.folderGone = ch.folderGone; } else { item.verdict = "reported"; item.why = done; }
      }
      items.push(item);
      if (item.verdict !== "accepted") {
        if (items.filter((x) => x.verdict !== "accepted").length === 1) lang = projectLang(project.dir);
        if (project.level >= 2) deny = true;
      }
    }
  }
  const shown = items.filter((x) => x.verdict !== "accepted");
  if (!shown.length) return { items, block: false };
  const A = i18n.msg(lang).afterCheck;
  const undoneLine = (x) => (x.kind === "added" ? A.line.removed : x.kind === "gone" ? (x.folderGone ? A.line.back : A.line.restored) : A.line.undone)(x.rel);
  const line = (x) => (x.verdict === "undone" ? undoneLine(x) : A.line[x.why] ? A.line[x.why](x.rel) : A.line.failed(x.rel));
  const list = (xs) => xs.slice(0, AFTER_LINES).map(line).join("; ") + (xs.length > AFTER_LINES ? "; " + A.more(xs.length - AFTER_LINES) : "");
  const undone = shown.filter((x) => x.verdict === "undone");
  const cmds = undone.slice(0, AFTER_LINES).flatMap((x) => restoreCommands(x, input.win === true));
  return { items, block: true, reason: A.blockReason(deny ? "deny" : "ask", list(shown), undone.length > 0), userNote: A.userNote(list(shown), cmds) };
}
// The command that puts the agent's version of one undone file back — for the user to run (with Claude Code's `!`, or in a terminal):
// the kept copy over the file, or — a file the call had deleted, now back — its removal. POSIX quoting; on Windows the PowerShell form too.
function restoreCommands(x, win) {
  const q = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'", pq = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  if (x.kind === "gone") return win ? [`rm ${q(x.file)}`, `Remove-Item -LiteralPath ${pq(x.file)}`] : [`rm ${q(x.file)}`];
  if (!x.kept) return [];
  return win ? [`cp ${q(x.kept)} ${q(x.file)}`, `Copy-Item -LiteralPath ${pq(x.kept)} -Destination ${pq(x.file)}`] : [`cp ${q(x.kept)} ${q(x.file)}`];
}

module.exports = { afterCheck, __link };
