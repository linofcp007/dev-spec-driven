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
const { guardedFileOf, journalPathOf, fileKey, stateDigest, lineDigest, logLines, logPrefixDigests, textOf, jsonText, ratchetReader, siteRecordRead, ladderRank, JOURNAL_OLD } = require("../probe.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let withLockFile, logLockOf, guardedLockOf, featureFolderOf, specsAbove, writeFileAtomic, removeSpecFile, removeLinkEntry, JOURNAL_WRITER, readBytes, readBytesFrom, FOLD_CASE, isObj, own; // files.js · core
let raiseRecord; // guards.js — the one door to a guards' record
let initGuardDowns, approvalRolesFrom, APPROVAL_GATED_TRACKS, userDefaults, projectLang, approvalGuardInput, timeOf; // approval.js · gates.js · shell-lex.js · doctor.js · state · guards.js · finish.js
let validCheckCmd, validCheckName, observedLineOk, savedTracks, recordedHashes, featureDirs; // evidence.js · tracks.js · protect.js · state.js
function __link(E) { ({ withLockFile, logLockOf, guardedLockOf, featureFolderOf, specsAbove, raiseRecord, writeFileAtomic, removeSpecFile, removeLinkEntry, JOURNAL_WRITER, readBytes, readBytesFrom, FOLD_CASE,
  isObj, own, initGuardDowns, approvalRolesFrom, APPROVAL_GATED_TRACKS, userDefaults, projectLang, approvalGuardInput, timeOf,
  validCheckCmd, validCheckName, observedLineOk, savedTracks, recordedHashes, featureDirs } = E); }

const AFTER_SKEW_MS = 2000; // a journal entry this much older than the snapshot still counts (two processes' clocks, a write's own span)
const AFTER_LOCK_WAIT_MS = 2000; // the restore's wait for an engine lock — well inside the hook's 10 s (busy: left in place, said)
const AFTER_LINES = 10; // files a report names, then "and N more"
const UNREAD_MAX = 64 * 1024 * 1024; // (1.55) a file the walk did not read (past its 32 MB) is read once more up to this; past it, reported
// (1.55) the time an unread file's judging may take, by its size: a digest (a parse and a hash), the approval class's parse, the undo's
// compare — dense JSON measured ~18 ms/MB a pass, the margin for a slower machine; a re-read the check's time left cannot hold: reported
const UNREAD_MS_PER_MB = 75;
// (1.56, verdict pass) the merge reads, writes and checks the records whole — some six passes over every entry (a record padded with 1.5 M
// entries, 17.5 MB, took 12 s and the hook was killed at 10 s with nothing said): it runs on at most MERGE_MAX of both records together (a
// real record is a few KB: an entry per project of the repository; 1.57: 4 MB, it was 1), with the check's time left for it by size
// (measured 0.1 – 0.45 s/MB, the margin for a slower machine); past either the one before is put back whole where the folder may be the
// same one, and a record of another folder is left in place, reported
const MERGE_MAX = 4 * 1024 * 1024;
const MERGE_MS_PER_MB = 1500;
// (1.57, review 3) the raise into another git folder's record first looks whether that folder's .specs/ is a project's, a stat or two a folder
// there: past this it is not raised, and said (100,000 folders planted there ran the hook past its 10 s)
const RAISE_SCAN_MS = 1500;
const LOCK_LEAST_MS = 50; // a lock's wait once the check's budget for busy ones is spent
const ACCEPTED_WRITERS = new Set(["mcp", "hook", "after"]); // the MCP server (its approval-shaped tools are guarded on their own), a hook, a restore
const LEVELS = ["off", "ask", "deny"];

const sameDir = (a, b) => { const k = (d) => { const r = path.resolve(String(d)); return FOLD_CASE ? r.toLowerCase() : r; }; return k(a) === k(b); };
const covers = (set, dir) => !!set && (set.all === true || (Array.isArray(set.dirs) && set.dirs.some((d) => sameDir(d, dir))));
const parseJson = (buf) => { try { return JSON.parse(textOf(buf)); } catch { return undefined; } };
const jsonEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sha256 = (b) => require("crypto").createHash("sha256").update(b).digest("hex");
// (1.55, review 3) The entries of a journal a void says were never made, wherever they sit in it — before the snapshot too (a move another
// agent's MCP server journaled within the skew and voided after it): a folder move's out and its in (journalMove writes them one after the
// other, before the rename), a removal (remove's tombstone), and the void itself. No chain counts them, no replay follows them. The
// journal's entries (the memo's array) → Set(entry), memoized on the array for the length it had.
const CANCELLED = new WeakMap();
function cancelled(all) {
  const m = CANCELLED.get(all);
  if (m && m.n === all.length) return m.set;
  const set = new Set(), lastOut = new Map(), lastIn = new Map(), lastRm = new Map();
  for (const e of all) {
    if (own(e, "v")) {
      const o = e.v === true ? lastRm.get(e.p) : typeof e.v === "string" ? lastOut.get(e.p) : undefined;
      if (!o || (e.v !== true && o.m !== e.v)) continue;
      set.add(o); set.add(e);
      (e.v === true ? lastRm : lastOut).delete(e.p);
      if (e.v === true) continue;
      const k = e.v + "\n" + e.p, n = lastIn.get(k);
      if (n && n.out === o) { set.add(n.e); lastIn.delete(k); } // the in its out wrote just before it
    } else if (typeof e.m === "string") {
      if (e.h === null) lastOut.set(e.p, e);
      else lastIn.set(e.p + "\n" + e.m, { e, out: lastOut.get(e.m) });
    } else if (e.h === null) lastRm.set(e.p, e);
  }
  CANCELLED.set(all, { n: all.length, set });
  return set;
}
// (1.55, review 1 R1-02; review 3: every void of the journal) a file's journal entries less the ones never made
const live = (es, file, ctx) => {
  const m = ctx.memo.get(journalPathOf(file));
  const gone = m ? cancelled(m.all) : null;
  return gone && gone.size ? es.filter((e) => !gone.has(e)) : es;
};
// (1.55, review 1 R1-06) an append is journaled first, then written: another hook of the same call (the observe hook's run line) can land
// between the check's read of a log and its read of the journal — a line called erased is read once more: (1.57) under the log's lock,
// which the append holds over both (evidence.js appendLog), or after this pause where the lock is busy or the line was added without it
const ERASED_SETTLE_MS = 25;
const pause = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch { /* no wait */ } };
function settled(file, ctx, again) {
  pause(ERASED_SETTLE_MS);
  let v, ran = false;
  const run = () => { ran = true; v = again(); };
  const lock = logLockOf(file);
  if (!ctx.busy.has(lock)) withLockFile(lock, run, { waitMs: Math.max(0, Math.min(AFTER_LOCK_WAIT_MS, Math.floor(ctx.deadline - Date.now()))), onBusy: () => { ctx.busy.add(lock); }, onRefused: () => undefined });
  if (!ran) run();
  return v;
}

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
  // the current journal first, then the rotated one: a rotation in between (another process's write past JOURNAL_MAX) then only repeats
  // entries — read the other way round, it would hide every entry it moved
  const cur = readBytesFrom(j, 0);
  const old = readBytes(path.join(path.dirname(j), JOURNAL_OLD));
  if (old) entriesOf(old, all);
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
// The memo brought up to date for a file's journal: what was read already, then only what the journal gained since (the whole of both
// again when it was rotated or replaced meanwhile: another identity, or shorter).
function journalTail(file, memo) {
  const j = journalPathOf(file);
  if (!j) return;
  if (!memo.has(j)) { memo.set(j, journalRead(j)); return; }
  const m = memo.get(j);
  const tail = m.at ? readBytesFrom(j, m.at.size) : null;
  if (tail && tail.id === m.at.id && tail.size >= m.at.size) {
    const end = tail.buf.lastIndexOf(10) + 1;
    entriesOf(tail.buf.subarray(0, end), m.all);
    m.at = { size: m.at.size + end, id: tail.id };
  } else memo.set(j, journalRead(j));
}
// Has the engine journaled a write of the file since `since` (the memo brought up to date first)?
function journalSince(file, since, memo) {
  journalTail(file, memo);
  return journalFor(file, since, memo).length > 0;
}

// ---- approval-class changes ------------------------------------------------------------------------------------------------------
// Does a change ADD an approval or take a guard down — what the approval guard asks about, the change a CLI or a script made in the
// call's own session that stays the call's even when the engine journaled it? before / after: the bytes (null: absent). Anything that
// can't be read counts (fail closed).
// record: the file is a guards' record (<common dir>/.specs/roadmap.json — the hook's walk knows which). others: () → the protected tests
// the project's OTHER live features recorded before the call (othersRecorded), or null — not known (a state only).
function approvalClass(file, before, after, record, others) {
  const g = guardedFileOf(file);
  const kind = g ? g.setting : null;
  if (kind === "state") return stateApprovalClass(before, after, others);
  if (kind === "roadmap") return record ? recordLowered(before, after) : metaLowered(before, after);
  if (kind === "guardian-launcher") return false; // the engine writes its one launcher
  return true; // dev-guardian's baseline (the engine never writes it), an observed log (only the observe hook writes one)
}
// a .state.json: an approval or a sign-off added or re-stamped, an approval-history record that is no revocation, of an approval not in
// force before, a protected test's protection lifted or its content accepted, a gated track (+tdd, +ai) dropped, the feature's state gone
function stateApprovalClass(before, after, others) {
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
  if (protectionLowered(map(b, "protectedTests"), map(a, "protectedTests"), b, a, others)) return true;
  // the tracks as the engine reads them (tracks.js savedTracks: a list it cannot take is none — the files decide, and may drop one)
  const tracks = (s) => new Set((savedTracks(s) || []).map((t) => String(t).replace(/^\+/, "").toLowerCase()));
  const tb = tracks(b), ta = tracks(a);
  return APPROVAL_GATED_TRACKS.some((t) => tb.has(t) && !ta.has(t));
}
// a feature's protected tests (engine/protect.js: { files: {rel: hash | null}, lifts: [records] }) lowered: a listed file dropped; a hash
// changed that no first tick explains (protectOnTick re-baselines the files a task names at its FIRST tick — a ticks key new in the
// change, never ticked or unticked before); a lift record added that is no `protect <file>` one (revoked: the guard back up) — a lift
// (`unprotect`) or an accept; a lift record gone (a dropped `protect` record revives the lift before it); (1.55, B-F6) a file added with a
// hash none of the project's other live features recorded for it, where one lists it — finish reads their union, so that hash would
// explain an edit of the test (the engine copies a hash another feature recorded: protect.js recordedHashOf; only a first tick records the
// content now — a first tick in the same write explains it, as a changed hash) — nor the feature's own list did (a case variant of a
// listed file, where the file system folds case: one file, and finish folds both keys into one). Other files added (a snapshot, a
// tick's, `protect`'s) are no lowering. others: () → Map(folded file → Set(hash)) | null (not known: an added file counts).
function protectionLowered(pb, pa, b, a, others) {
  const fb = isObj(pb.files) ? pb.files : {}, fa = isObj(pa.files) ? pa.files : {};
  const ticked = (s) => (isObj(s.ticks) ? Object.keys(s.ticks) : []);
  const before = new Set([...ticked(b), ...(Array.isArray(b.unticks) ? b.unticks.filter(isObj).map((u) => String(u.n)) : [])]);
  const firstTick = ticked(a).some((n) => !before.has(n));
  for (const f of Object.keys(fb)) {
    if (!own(fa, f)) return true;
    if (!jsonEq(fa[f], fb[f]) && !firstTick) return true;
  }
  const added = firstTick ? [] : Object.keys(fa).filter((f) => !own(fb, f));
  if (added.length) {
    const fold = (f) => (FOLD_CASE ? f.toLowerCase() : f), mine = new Map();
    for (const f of Object.keys(fb)) { if (!mine.has(fold(f))) mine.set(fold(f), new Set()); mine.get(fold(f)).add(fb[f]); }
    if (added.some((f) => { const m = mine.get(fold(f)); return !!m && !m.has(fa[f]); })) return true;
    const known = typeof others === "function" ? others() : null;
    if (!known) return true;
    if (added.some((f) => { const k = known.get(FOLD_CASE ? f.toLowerCase() : f); return !!k && !k.has(fa[f]); })) return true;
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
  // the project checks as evidence.js projectChecks reads them: one it took before and cannot take now is removed
  const checks = {}, valid = (n, c) => validCheckName(n) && validCheckCmd(c);
  for (const [n, c] of Object.entries(isObj(mb.checks) ? mb.checks : {})) if (valid(n, c)) checks[n] = isObj(ma.checks) && valid(n, ma.checks[n]) ? ma.checks[n] : "";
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
  // (1.57) its own meta.approvalGuard — what judges a command aimed at the record itself — taken down or out
  if (metaOf(ja) < metaOf(jb)) return true;
  const keys = isObj(jb.ratchet) && isObj(jb.ratchet.projects) ? Object.keys(jb.ratchet.projects) : [];
  // (1.56, review 2: one reading per text — a per-key parse was quadratic in the entries an agent adds)
  const ra = ratchetReader(textOf(after)), rb = ratchetReader(textOf(before || Buffer.from("{}")));
  return keys.some((k) => {
    const eb = rb(k), ea = ra(k);
    if (!eb) return false;
    if (!ea || ea.broken) return true;
    if (["approvalGuard", "guard", "evidence"].some((s) => own(eb, s) && ladderRank(s, ea[s]) < ladderRank(s, eb[s]))) return true;
    // (a feature's revocations that are no map revoke nothing — state.js revocationCut reads only a map; review 2: one holding null
    // threw, the judge's "unchecked" leaving the record as the agent wrote it)
    const vb = isObj(eb.revoked) ? eb.revoked : {}, va = isObj(ea.revoked) ? ea.revoked : {};
    return Object.keys(vb).filter((f) => isObj(vb[f])).some((f) => !own(va, f) || !isObj(va[f]) || Object.keys(vb[f]).some((ph) => !own(va[f], ph) || revokedAt(va[f][ph]) < revokedAt(vb[f][ph])));
  });
}
const RECORD_SETTINGS = ["approvalGuard", "guard", "evidence"];
// (1.56) Does a record (r) keep what the guards read in another (x), entry by entry? Both as probe.js ratchetReader readings — the guards'
// own reading, one parse each —, for every entry x holds: each setting at least as strict, each revocation there and no earlier; an entry
// r reads broken holds only where x's names no edit guard, evidence mode or revocation (a broken reading keeps a level alone: the whole
// text's strictest) and its level is no lower. A check of the bytes, never assumed.
function holdsAll(x, r) {
  if (!x.shaped) return false;
  return Object.keys(x.json.ratchet.projects).every((k) => {
    const ex = x(k), er = r(k);
    if (!ex || ex === er) return true;
    if (!er || ladderRank("approvalGuard", er.approvalGuard) < ladderRank("approvalGuard", ex.approvalGuard)) return false;
    if (er.broken) return !own(ex, "guard") && !own(ex, "evidence") && !own(ex, "revoked");
    if (["guard", "evidence"].some((s) => own(ex, s) && ladderRank(s, er[s]) < ladderRank(s, ex[s]))) return false;
    const vx = isObj(ex.revoked) ? ex.revoked : {}, vr = isObj(er.revoked) ? er.revoked : {};
    return Object.keys(vx).filter((f) => isObj(vx[f])).every((f) => own(vr, f) && isObj(vr[f]) && Object.keys(vx[f]).every((ph) => own(vr[f], ph) && revokedAt(vr[f][ph]) >= revokedAt(vx[f][ph])));
  });
}
// A record's own approval level as it judges a command aimed at the record itself: its meta.approvalGuard (-1: none) — or, for one of no
// record's shape, the level that reading gives every entry (probe.js ratchetReader: the strictest the text names, ask at least).
const metaOf = (j) => (isObj(j) && isObj(j.meta) && own(j.meta, "approvalGuard") ? ladderRank("approvalGuard", j.meta.approvalGuard) : -1);
const levelOf = (r) => (r.shaped ? metaOf(r.json) : ladderRank("approvalGuard", r(".").approvalGuard));
// (1.57) Text of no record's shape that holds nothing anyone would keep — an empty file, no object ([] and its like), {}, or a record's
// skeleton alone (a meta of at most the approval guard's level, a ratchet with no entry) — against one that does: a project's own
// roadmap.json, another version's record, any text that does not parse (review 1: a comma too many made another repository's record, or a
// project's roadmap.json, "nothing").
function emptyRecord(j, text) {
  const bare = (v) => !v || typeof v !== "object" || !Object.keys(v).length;
  if (j === undefined) return !text.trim();
  if (bare(j)) return true;
  if (Array.isArray(j)) return false;
  return Object.keys(j).every((k) => (k === "meta" ? bare(j.meta) || Object.keys(j.meta).every((x) => x === "approvalGuard")
    : k === "ratchet" && (bare(j.ratchet) || (isObj(j.ratchet) && Object.keys(j.ratchet).every((x) => bare(j.ratchet[x]))))));
}
// (1.56) A guards' record raised back, never lowered — for one whose git folder may not be the one before the call (hooks/after-hook.js
// merge: the file system gives no folder identity, or another folder stands at the path and a project of the call reads it — other), and
// (1.57) for the record a project reads now in place of the one it lost (carry, below: other). Both records read as the guards read them
// (probe.js ratchetReader: its parse, its BOM rule — review 2: a double BOM read "can't be read" by the engine was read lowered by the
// guards). → { buf, asWas } — asWas: the folder may be the same one (never for other: another folder's record is never written over —
// review 1) and the record now holds nothing past the one before: holdsAll from now to before, its meta no stricter — or (1.57) it is no
// record any more and holds nothing to keep (emptyRecord), naming no stricter level than the one before: the one before back byte for
// byte | { none: true } (the record now holds all of the one before and its meta: nothing to raise) | { buf } (the record now with every
// entry of the one before raised into it, as the guards read it — each setting at the stricter of the two, each revocation at the later
// time, an entry it lacks added, every other entry, field and key it holds kept; an entry either reads broken kept at least at that
// reading's level — and its meta.approvalGuard the strictest of both metas and every entry's reading: guards.js writeSite's rule, a raise
// never lowers it) | null (either is no record's shape, or the result fails the check). One parse of each text whatever its entries
// (review 2: a parse per entry, quadratic, let a padded record outrun the hook); the judge runs it in the time left for their size.
// cur: the record's bytes, or its text as the guards read it (carry: review 1, read again as bytes a BOM the guards stop at was dropped).
function recordRaised(bef, cur, other) {
  const now = typeof cur === "string" ? cur : textOf(cur), rb = ratchetReader(textOf(bef)), rc = ratchetReader(now);
  if (!other && (rc.shaped ? holdsAll(rc, rb) && levelOf(rc) <= levelOf(rb) : emptyRecord(rc.json, now) && levelOf(rc) <= Math.max(1, levelOf(rb)))) return { buf: bef, asWas: true };
  if (!rb.shaped || !rc.shaped) return null;
  const jb = rb.json, jc = rc.json;
  // (the record's own meta.approvalGuard judges a command aimed at the record itself: never lowered either — the entries' reading is not it)
  if (holdsAll(rb, rc) && metaOf(jc) >= metaOf(jb)) return { none: true };
  // (its own parse: the readings share theirs, never changed)
  const R = ratchetReader(now).json;
  // (an own key named __proto__ — JSON.parse makes one — is set as a key, never as the prototype; every key is looked up as an OWN one)
  const put = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });
  const projects = R.ratchet.projects;
  let top = Math.max(0, metaOf(jb), metaOf(jc));
  for (const k of Object.keys(jb.ratchet.projects)) {
    const eb = rb(k), cr = rc(k), raw = jb.ratchet.projects[k];
    if (!own(projects, k)) put(projects, k, isObj(raw) ? JSON.parse(jsonText(raw)) : {});
    else if (!isObj(projects[k])) put(projects, k, {});
    const e = projects[k];
    // (a level either reads broken — no object, an approvalGuard off its ladder: the whole text's strictest — is the floor of the entry)
    for (const x of [cr, eb]) if (x && x.broken && ladderRank("approvalGuard", x.approvalGuard) > ladderRank("approvalGuard", own(e, "approvalGuard") ? e.approvalGuard : undefined)) put(e, "approvalGuard", x.approvalGuard);
    for (const s of RECORD_SETTINGS) if (own(eb, s) && ladderRank(s, eb[s]) > ladderRank(s, own(e, s) ? e[s] : undefined)) put(e, s, eb[s]);
    if (eb.broken) top = Math.max(top, ladderRank("approvalGuard", eb.approvalGuard));
    const vb = isObj(eb.revoked) ? eb.revoked : {};
    for (const f of Object.keys(vb).filter((g) => isObj(vb[g]))) {
      if (!own(e, "revoked") || !isObj(e.revoked)) put(e, "revoked", {});
      if (!own(e.revoked, f) || !isObj(e.revoked[f])) put(e.revoked, f, {});
      for (const ph of Object.keys(vb[f])) if (!own(e.revoked[f], ph) || revokedAt(vb[f][ph]) > revokedAt(e.revoked[f][ph])) put(e.revoked[f], ph, vb[f][ph]);
    }
  }
  // (and at least the level the guards read in each entry of the record now — a broken one's is the whole text's strictest, which the
  // text written must still name)
  for (const k of Object.keys(projects)) if (isObj(projects[k]) && own(projects[k], "approvalGuard")) top = Math.max(top, ladderRank("approvalGuard", projects[k].approvalGuard));
  for (const k of Object.keys(jc.ratchet.projects)) top = Math.max(top, ladderRank("approvalGuard", (rc(k) || {}).approvalGuard));
  if (!isObj(R.meta)) R.meta = {};
  put(R.meta, "approvalGuard", LEVELS[top]);
  // (written compact, whatever its depth — probe.js jsonText: indentation grows with depth — review 2: 22 KB of nesting written back as
  // 63 MB, past what the walk reads after; 1.57: on Node 18 – 24 a value nested some 4000 deep could not be written at all)
  const buf = Buffer.from(jsonText(R) + "\n", "utf8"), rr = ratchetReader(textOf(buf));
  // (what it writes lowers neither — by the guards' reading of all three, never assumed)
  return !holdsAll(rc, rr) || !holdsAll(rb, rr) || metaOf(R) < Math.max(metaOf(jb), metaOf(jc)) ? null : { buf };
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
  // (1.56, review 2) a guards' record another project of the call held in the walk before, that this one no longer reads (the hook's via):
  // its note on this project's line — as it was, or changed (that change judged on the line of the project that held it); never written
  // from here
  if (ch.via === true) return ch.before && ch.after && ch.before.d && ch.before.d === ch.after.d ? { verdict: "accepted", why: "same" } : { verdict: "report", why: "heldElsewhere" };
  // a link now on the file's way (or the file a link): the engine reads it as absent, or its record as broken — nothing to write back
  // through a link: reported
  if (ch.linked) return { verdict: "report", why: "link" };
  // (1.55) a folder or a special file (a FIFO, a device) now where the file was: an undo's read could wait on it for ever, its write fail —
  // reported, never undone
  if (ch.notFile) return { verdict: "report", why: "notFile" };
  // (1.56, review 1) a guards' record that is now one file with another this call checked (the hook's shared: a junction put at its git
  // folder, a nested project's .git linked to the outer one's) — left to that record's line, never written from here
  if (ch.shared) return { verdict: "report", why: "shared" };
  // (1.57) a guards' record whose git folder is gone, its guards already in the record the project reads now (carry): not made again at the
  // old place, where nothing reads it — unless another project of the call lost it too and has its guards nowhere, or it lay in the `.git`
  // folder of a work tree (review 3: a main worktree whose `.git` was deleted while its linked one was pointed elsewhere, the main one in the
  // call or not: `git init` there found no record; verdict pass: nor one whose `.git` was moved to make a bare repository — review 5 left it out)
  const gitDir = path.dirname(path.dirname(ch.file));
  if (ch.gitGone && okCarry(ch.carried) && !ch.parentOther && (path.basename(gitDir).toLowerCase() !== ".git" || !entryGone(gitDir)) && ctx.projects.every((p) => !(p.lost || []).some((s) => s.r === ch.file) || !p.floor || okCarry(p.floor.how))) return { verdict: "report", why: "gitMoved" };
  // (1.55.1, review 2) a guards' record no project of the call reads, in another git folder at the same path now (the hook's elsewhere):
  // that folder's — never written over; (1.56) nor written into, holding none
  if (ch.elsewhere) return { verdict: "report", why: ch.kind === "gone" ? "elsewhereNone" : "elsewhere" };
  // (1.56, review 1) one no project reads whose git folder is gone, the folder that held it gone or another one now: nothing made there
  if (ch.parentOther) return { verdict: "report", why: "notThere" };
  // (1.55, review 1 R1-07) its project's replay threw (a journal that can't be read whole): never judged on half a replay
  if (ch.replayFailed) return { verdict: "report", why: "unchecked" };
  // (1.55.1) a guards' record the project no longer reads, as it was (the hook's left, read again where it is): nothing happened to it
  if (ch.left === true && ch.record === true && ch.before && ch.after && ch.before.d && ch.before.d === ch.after.d) return { verdict: "accepted", why: "same" };
  // (1.55) a file the walk could not read now (past 32 MB, or locked) is read once more, whole up to UNREAD_MAX — the engine reads a
  // state of any size, so a forged one padded past the walk's bound is in force —: read, it is judged as any change (a lock gone by now:
  // the journal tells an engine write); still not (a lock, no permission, past UNREAD_MAX): nothing to compare, nothing to keep — reported
  if (ch.unread) {
    // (review 1 R2-02) still unread: what keeps a change from being undone — git moved there, an approved call beside it — says so;
    // "unread" (whose "before" the hook carries to the next call) only where nothing did
    const unread = () => { const h = held(ch, ctx, { noCopy: true }); return h.why === "noCopy" ? { verdict: "report", why: "unread" } : h; };
    const now = rereadUnread(ch.file, ctx);
    if (!now) return unread();
    try { ch.after = { d: stateDigest(ch.file, now) }; } catch { return unread(); }
    ch.raw = sha256(now); // (the undo's compare: these bytes again are this digest, no second parse)
    ch.nowBuf = now; // (review 1 R1-08) the bytes judged below — read once
    delete ch.unread;
    // (review 2) a place the replay followed is judged by its passage: the same content as before there may be what a token should NOT
    // have left (a state moved onto a place written back to its old bytes, padded past the walk's bound)
    if (ch.before && ch.before.d === ch.after.d && !ch.passage && !ch.unfollowed) return { verdict: "accepted", why: "same" };
  }
  if (ch.passage) return judgePassage(ch, ctx);
  if (ch.unfollowed) return { verdict: "report", why: "move" };
  // (1.55) an observed log whose lines did not change (the hook's same): a line a writer journaled in the call and that is gone again —
  // erased, reported; else nothing happened (no copy needed: the lines are the snapshot's)
  if (ch.same) {
    const run = () => {
      const now = readBytes(ch.file);
      if (!now) return null;
      journalTail(ch.file, ctx.memo);
      return logJudged(now, now, live(journalFor(ch.file, sinceOf(ch, ctx) - AFTER_SKEW_MS, ctx.memo), ch.file, ctx), ch, ctx);
    };
    let v = run();
    if (v && v.erased) v = settled(ch.file, ctx, run);
    return v && v.erased ? { verdict: "report", why: "erased" } : { verdict: "accepted", why: "same" };
  }
  const before = copyOf(ch, ctx);
  const beforeKnown = !ch.before || !!before; // added: nothing before; else its copy is there
  const after = ch.kind === "gone" ? null : ch.nowBuf || readBytes(ch.file);
  delete ch.nowBuf;
  journalTail(ch.file, ctx.memo); // (after the read: every write the bytes hold was journaled before it was made)
  const entries = live(journalFor(ch.file, sinceOf(ch, ctx) - AFTER_SKEW_MS, ctx.memo), ch.file, ctx);
  // (1.55) a "before" carried from an earlier call (the hook's carry: the file unread in between) the engine moved since: not followed
  if (Number.isFinite(ch.since) && entries.some((e) => typeof e.m === "string" || own(e, "v"))) return { verdict: "report", why: "move" };
  const kind = (guardedFileOf(ch.file) || {}).setting;
  if (kind === "observed" && after && (ch.kind === "added" || before)) {
    let v = logJudged(before, after, entries, ch, ctx);
    if (v.erased) { // (R1-06) read once more: a line still on its way is no line taken out
      const v2 = settled(ch.file, ctx, () => {
        const again = readBytes(ch.file);
        if (!again) return null;
        journalTail(ch.file, ctx.memo);
        return logJudged(before, again, live(journalFor(ch.file, sinceOf(ch, ctx) - AFTER_SKEW_MS, ctx.memo), ch.file, ctx), ch, ctx);
      });
      if (v2 && !v2.erased) v = v2;
    }
    if (v.ok) return { verdict: "accepted", why: "journal" };
    if (v.clean) return { verdict: "report", why: "erased" }; // (1.55) a run line taken out: nothing to write back (the journal holds no line)
    if (!v.whole) return held(ch, ctx, { restore: before });
    const rest = withLines(before, v.kept);
    return held(ch, ctx, { restore: ch.kind === "added" && !rest.length ? null : rest });
  }
  // any other change: a chain of journaled writes from what the snapshot saw to what the file holds now, each link a writer that may
  const links = chainOf(entries, ch.before ? ch.before.d : null, ch.kind === "gone" ? null : ch.after.d);
  const classed = kind === "observed" ? (e) => e.w !== "cli" : () => !beforeKnown || approvalClass(ch.file, before, after, ch.record === true, () => othersRecorded(ctx, [ch.file]));
  if (links && links.every((e) => writerOk(e, ch, ctx, classed))) return { verdict: "accepted", why: "journal" };
  // (1.55, review 3) a guards' record that appeared is never removed: the guards act on the stricter of it and the tracked value, so a
  // record only raises them and its removal lowers them (its git folder moved — by git init --separate-git-dir or by hand —, a .git file
  // pointed at another git folder, a new git folder above the project): kept, reported
  if (ch.record === true && ch.kind === "added") return { verdict: "report", why: "record" };
  // (1.56) a guards' record whose git folder may not be the one before (the hook's merge — other: another folder stands at its path, a
  // project of the call reads it): the entries from before raised into it, its own kept — never written over (recordRaised); one the merge
  // can't read whole, or one that lowers nothing, left in place and reported
  if (ch.record === true && ch.merge === true && beforeKnown && ch.before) {
    // (review 2: the merge reads both records whole — past the check's deadline none begins, as no undo does)
    if (Date.now() >= ctx.deadline) return { verdict: "report", why: "late" };
    const no = after ? noMerge(before.length + after.length, ctx) : null;
    // (1.57) its folder may be the same one: padded past what a merge can hold, the record before back whole (the agent's version kept) —
    // what 1.55.1 did there; another folder's record is never written over
    if (no && !ch.other) return held(ch, ctx, { restore: before });
    if (no) return { verdict: "report", why: no };
    const m = after ? recordRaised(before, after, ch.other === true) : null;
    // (1.57, review 1) maybe the folder it was (the hook's like: the same inode, its birth time another or none): nothing to merge there, the
    // one before back whole — where 1.56 took the inode alone as the folder
    if (!m && ch.like === true && !ch.other) return held(ch, ctx, { restore: before });
    if (!m || m.none) return { verdict: "report", why: ch.other ? "elsewhere" : m ? "raisedOnly" : "unmerged" };
    return held(ch, ctx, { restore: m.buf, merged: m.asWas ? false : ch.other ? "elsewhere" : "here" });
  }
  // (1.57, review 2) never a file dev-spec itself moved to where the link leads: its place is there, with the feature's documents (the
  // journal's key is a file's real path: through the link, entries are that place's). The last move there says so: one out of it (review 3:
  // another feature's, renamed away before this one was put at its name) leaves the place free
  const lastMove = entries.filter((e) => typeof e.m === "string").pop();
  const folder = ch.kind === "gone" && !(lastMove && typeof lastMove.h === "string") ? featureFolderOf(ch.file) : null, relink = folder ? linkedFeature(folder) : null;
  return { ...held(ch, ctx, { restore: ch.kind === "added" ? null : before, noCopy: !beforeKnown }), ...(relink ? { relink } : {}) };
}
// (1.57) May a merge of this many bytes run? → null | why not
const noMerge = (size, ctx) => (size > MERGE_MAX ? "mergeBig" : ctx.deadline - Date.now() < (size / 1048576) * MERGE_MS_PER_MB ? "late" : null);
// (1.57) The guards a project's record held (its before), raised into the record that stands in its place NOW (ch.into: the hook found it
// through the same `.git` — its git folder moved or replaced, its .git pointed at another one; or the one file two records of the call
// became): every entry of it, so the floor of each project it names follows. A raise alone — recordRaised, other: never over what is
// there, never lower — under that record's lock and through its own door (guards.js raiseRecord: never through a link, never a project's
// .specs, never over a record it can't read), after every undo of the check: one of them may be of that very file. Not beside a call the
// user approved: what it did stays as it did it. → "raised" | "held" (that record holds them already) | "failed" (or the one before can't
// be read: the guards read a broken record at ask at least) | "overlap" (beside another call the user approved: not raised, said) | null
// (it held none, or the user approved this call)
const okCarry = (how) => how === "raised" || how === "held";
const guardsSome = (e) => !!e && (RECORD_SETTINGS.some((s) => ladderRank(s, own(e, s) ? e[s] : undefined) > 0) || (isObj(e.revoked) && Object.keys(e.revoked).length > 0));
const approvedBeside = (dir, ctx) => ctx.overlaps.some((o) => covers(o, dir) && !Array.isArray(o.files));
// (review 3) Is there time left to read and parse this many bytes? (the judge's rate for an unread file)
const timeToRead = (bytes, ctx) => ctx.deadline - Date.now() > (bytes / 1048576) * UNREAD_MS_PER_MB;
// A record as it was before the call, read once a check (records padded to a few MB, read again for each project of the call, ran the hook
// past its 10 s) → { buf, read: its ratchetReader } | null (no copy, or no time)
function recordBefore(file, before, ctx) {
  const key = before && before.b ? before.b + ":" + before.d : null;
  if (key === null) return null;
  if (!ctx.before.has(key)) {
    const b = ctx.blob(before.b);
    if (b && !timeToRead(b.length, ctx)) return null;
    const ok = b && stateDigest(file, b) === before.d;
    ctx.before.set(key, ok ? { buf: b, read: ratchetReader(textOf(b)) } : null);
  }
  return ctx.before.get(key);
}
function carry(ch, ctx) {
  const dir = ctx.project.dir;
  if (covers(ctx.asked, dir) || !ch.before) return null;
  if (Date.now() >= ctx.deadline) return "failed";
  const was = recordBefore(ch.file, ch.before, ctx), rb = was && was.read;
  if (!rb || !rb.shaped) return "failed";
  // (review 3) another project's guards lowered in it by a call the user approved for that one: its entry is not raised back, every other is
  // (review 5: none was — a project no one named in the call lost its guards, and the line said them raised)
  const theirs = ctx.projects.filter((p) => p !== ctx.project && covers(ctx.asked, p.dir)).flatMap((p) => (p.lost || []).filter((s) => s.r === ch.file).map((s) => s.k));
  const keys = Object.keys(rb.json.ratchet.projects).filter((k) => !theirs.includes(k)), some = keys.filter((k) => guardsSome(rb(k)));
  if (!some.length && (theirs.length || !(metaOf(rb.json) > 0))) return null;
  if (approvedBeside(dir, ctx)) return "overlap";
  if (!theirs.length) return raisedInto(ch.into, was.buf, ctx);
  const level = some.reduce((n, k) => Math.max(n, ladderRank("approvalGuard", rb(k).approvalGuard)), 0); // (never spread: a record of 200,000 entries threw)
  const rest = { meta: { approvalGuard: LEVELS[level] }, ratchet: { v: 1, projects: Object.fromEntries(keys.map((k) => [k, rb.json.ratchet.projects[k]])) } };
  return raisedInto(ch.into, Buffer.from(jsonText(rest) + "\n", "utf8"), ctx);
}
// before (a record's bytes) raised into the record `into` → "raised" | "held" | "failed"
function raisedInto(into, before, ctx) {
  // (review 2) its size asked first: the record's door reads it whole, three times, before it gives the text — one padded to 90 MB ran the
  // hook past its 10 s, and nothing was said
  try { if (noMerge(before.length + fs.statSync(into).size, ctx)) return "failed"; } catch { /* none there */ }
  if (ctx.busy.has(into) || Date.now() >= ctx.deadline) return "failed";
  const prev = globalThis[JOURNAL_WRITER];
  globalThis[JOURNAL_WRITER] = "after";
  try {
    const r = raiseRecord(path.dirname(path.dirname(into)), (text) => {
      if (text === null) return before;
      const m = noMerge(before.length + Buffer.byteLength(text), ctx) ? null : recordRaised(before, text, true);
      return m ? (m.none ? null : m.buf) : undefined;
    }, Math.max(0, Math.min(AFTER_LOCK_WAIT_MS, Math.floor(ctx.deadline - Date.now()))), Math.min(ctx.deadline, Date.now() + RAISE_SCAN_MS));
    if (r.why === "busy") ctx.busy.add(into); // (no second wait on it)
    return r.ok ? (r.changed ? "raised" : "held") : "failed";
  } catch { ctx.busy.add(into); return "failed"; } finally { globalThis[JOURNAL_WRITER] = prev; }
}
// (1.57, review 3) The floor of a project that reads a record no more at a key its guards stood at (project.lost: [{ r, k, before }], every
// one the hook found; project.now: what it reads now, nearest first), held by its OUTCOME: after every undo and carry, what those entries
// held is in force in what it reads now — or its own entry, the strictest of them all, is raised into the nearest record that takes it. One
// rule for every way to lose one, or two at once (a case each, two lost together fell between them: deny to off, and nothing said). →
// null (nothing lost: they held none, or the user approved this call) | { how: "held" | "raised" | "failed" | "overlap" | "none" (it
// reads no record now, or is gone), to: the record, of: the records whose entries it lost }
function settle(project, ctx) {
  const lost = project.lost || [];
  if (!lost.length || covers(ctx.asked, project.dir)) return null;
  const of = [], es = [];
  let unread = false;
  for (const s of lost) {
    const was = recordBefore(s.r, s.before, ctx), rb = was && was.read, e = rb ? rb(s.k) : null;
    if (rb && !guardsSome(e)) continue;
    // (verdict pass) the key a folder that wasn't there had by its path as given (y): an entry that record held under the project's own one is the
    // later word — the user's `init` had lowered it after the folder above was renamed, and the older entry raised it back
    if (rb && s.y && (project.now || []).some((n) => { const own1 = n.r === s.r ? rb(n.k) : null; return !!own1 && !own1.broken; })) continue;
    of.push(s);
    if (rb) es.push({ e, size: was.buf.length, raw: e.broken ? { approvalGuard: e.approvalGuard } : rb.json.ratchet.projects[s.k] });
    else unread = true; // (no copy of it: past 8 MB, a link, no time — what it held is not known)
  }
  if (!of.length) return null;
  const said = of.map((s) => s.r);
  const gone = projectGone(project), reads = (project.now || []).filter((n) => gone !== "empty" || said.includes(n.r));
  if (gone === true || !reads.length) return { how: "none", of: said };
  // (the one the same `.git` leads to now first, then the nearest: raised for this project alone where it has a key of its own there — review 3:
  // a linked worktree's own entry raised under ".", which every worktree of that repository reads; the place of one whose guards the user
  // approved lowering in this call last)
  const theirs = (n) => ctx.projects.some((p) => p !== project && covers(ctx.asked, p.dir) && (p.now || []).some((s) => s.r === n.r && s.k === n.k));
  const by = (n) => (theirs(n) ? 2 : of.some((s) => s.t === n.t && s.k === n.k) ? 0 : 1), now = reads.sort((a, b) => by(a) - by(b));
  const there = now.map((s) => {
    try { if (!timeToRead(fs.statSync(s.r).size, ctx)) return null; } catch { return null; }
    const r = siteRecordRead(path.dirname(path.dirname(s.r))), e = typeof r === "string" ? null : ratchetReader(r.text)(s.k);
    return e && !e.broken ? e : null;
  });
  const revs = (e) => (isObj(e.revoked) ? Object.keys(e.revoked).filter((f) => isObj(e.revoked[f])).flatMap((f) => Object.keys(e.revoked[f]).map((ph) => [f, ph, revokedAt(e.revoked[f][ph])])) : []);
  const has = (x, f, ph, at) => !!x && isObj(x.revoked) && own(x.revoked, f) && isObj(x.revoked[f]) && own(x.revoked[f], ph) && revokedAt(x.revoked[f][ph]) >= at;
  const inForce = es.every(({ e }) => RECORD_SETTINGS.every((s) => ladderRank(s, e[s]) <= 0 || there.some((x) => x && ladderRank(s, x[s]) >= ladderRank(s, e[s]))) &&
    revs(e).every(([f, ph, at]) => there.some((x) => has(x, f, ph, at))));
  if (inForce && !unread) return { how: "held", to: (now.find((s, i) => guardsSome(there[i])) || now[0]).r, of: said };
  if (approvedBeside(project.dir, ctx)) return { how: "overlap", to: now[0].r, of: said };
  const failed = { how: "failed", to: now[0].r, of: said };
  if (inForce || !timeToRead(es.reduce((n, x) => n + x.size, 0), ctx)) return failed;
  const texts = es.map(({ e, raw }) => ({ level: LEVELS[Math.max(0, ladderRank("approvalGuard", e.approvalGuard))], raw: jsonText(raw) })), size = texts.reduce((n, x) => n + x.raw.length, 0);
  for (const s of now) {
    // (review 3: several entries merged, each of them padded to megabytes, once a record — asked as any merge)
    if (texts.length > 1 && noMerge(size, ctx)) return failed;
    let text = null;
    for (const { level, raw } of texts) {
      const one = `{"meta":{"approvalGuard":"${level}"},"ratchet":{"v":1,"projects":{${JSON.stringify(s.k)}:${raw}}}}\n`;
      const both = text === null ? null : recordRaised(Buffer.from(one, "utf8"), text, true);
      if (text === null || (both && both.buf)) text = both ? both.buf.toString("utf8") : one;
    }
    if (okCarry(raisedInto(s.r, Buffer.from(text, "utf8"), ctx))) return unread ? failed : { how: "raised", to: s.r, of: said };
  }
  return failed;
}
// (review 3) Is the project gone from its path, once the undos are done → true (a file or nothing there: a clone deleted) | "empty" (its
// folder is there and holds nothing: a submodule git emptied — or only a `.git` folder that is no repository, the one this check made again
// for its record: on Linux a folder deleted and made again has the number it had) | false. No entry is raised for one that is gone, in a repository that may never have
// been its own; an empty one keeps one in a record it read before (review 5: filled again in the next call it is the project). Anything
// else there counts as the project: its .specs/ moved out of it, or out of the copy put in its place, comes back in the next call, and its
// guards are held by then (review 2 and 3: they fell)
function projectGone(p) {
  try { return fs.readdirSync(p.dir).every((n) => n === ".git" && fs.lstatSync(path.join(p.dir, n)).isDirectory() && entryGone(path.join(p.dir, n, "HEAD"))) ? "empty" : false; } catch (e) { return e.code === "ENOENT" || e.code === "ENOTDIR"; }
}
// (1.57) A feature's folder renamed by hand with a link left at its old name: the undo removed the state at the new name and could put none
// back through the link — the feature had none in either place. → the folder the link leads to, when that is another folder of the same
// .specs/ (or of its _archive/; no dot or underscore name): the undo then removes that link — the link alone — and writes the state back in a folder of its
// own; else null (any other link leads where the agent pointed it; one to the same name in another letter case, in a case-sensitive folder of
// a system that folds case: the journal has one key for both — could not be written back, as before)
function linkedFeature(folder) {
  try {
    if (!fs.lstatSync(folder).isSymbolicLink()) return null;
    const here = specsAbove(path.join(folder, "x")), specs = fs.realpathSync.native(here), to = fs.realpathSync.native(folder), up = path.dirname(to);
    const feature = (up === specs || up === path.join(specs, "_archive")) && !/^[._]/.test(path.basename(to)) && fs.lstatSync(to).isDirectory();
    return feature && !sameDir(to, path.join(specs, path.relative(here, folder))) ? path.join(here, path.relative(specs, to)) : null;
  } catch { return null; }
}
// (1.55) the time a change's "before" was read: the snapshot's — or, carried from an earlier call (ch.since), that one's
const sinceOf = (ch, ctx) => (Number.isFinite(ch.since) ? Math.min(ch.since, ctx.t) : ctx.t);
// (1.55, B-F6) The protected tests the project's live features OTHER than the one a state file is of recorded BEFORE the call (protect.js
// recordedHashes: folded file → Set(hash)) — a state the call changed or removed read from its copy, one it did not read now, one it added
// left out (not there before); a state whose copy is missing makes it unknown (null). own: the state files of the feature judged (a moved
// one's both ends). Each state read once per project.
function othersRecorded(ctx, own) {
  const pr = ctx.project;
  const key = (f) => { const r = path.resolve(f); return FOLD_CASE ? r.toLowerCase() : r; };
  if (!pr.statesBefore) {
    const m = new Map(); // key → parsed state | undefined (unknown)
    const changed = new Map((pr.changes || []).filter((c) => (guardedFileOf(c.file) || {}).setting === "state").map((c) => [key(c.file), c]));
    for (const f of featureDirs(pr.dir).filter((x) => !x.archived)) {
      const file = path.join(f.dir, ".state.json"), c = changed.get(key(file));
      if (c) continue;
      const b = readBytes(file, UNREAD_MAX); // (review 1 R1-08: no state read past the unread bound — past it, unknown)
      if (b) { const v = parseJson(b); m.set(key(file), v === undefined ? null : v); } else if (regularAt(file)) m.set(key(file), undefined); // (a regular file it cannot read: unknown — a link, a FIFO: none, as the engine reads it)
    }
    for (const [k, c] of changed) {
      const folder = featureFolderOf(c.file);
      if (!c.before || !folder || path.basename(path.dirname(folder)).toLowerCase() === "_archive") continue; // added, or archived
      const b = copyOf(c, ctx);
      const v = b ? parseJson(b) : undefined;
      m.set(k, !b ? undefined : v === undefined ? null : v);
    }
    pr.statesBefore = m;
  }
  const mine = new Set(own.map(key));
  const states = [];
  for (const [k, s] of pr.statesBefore) { if (mine.has(k)) continue; if (s === undefined) return null; states.push(s); }
  return recordedHashes(states);
}
// (1.55) An unread file's bytes, through the read gate, when a regular file of at most UNREAD_MAX (one open: files.js readBytes's max) whose
// judging the check's time left holds (UNREAD_MS_PER_MB) — else null
function rereadUnread(file, ctx) {
  try { const st = fs.lstatSync(file); if (!st.isFile() || st.size > UNREAD_MAX || ctx.deadline - Date.now() < (st.size / 1048576) * UNREAD_MS_PER_MB) return null; } catch { return null; }
  return readBytes(file, UNREAD_MAX);
}
// The copy of the file from before the call — only what the snapshot read (its digest): a copy that is not is no copy (null)
function copyOf(ch, ctx) {
  const b = ch.before && ch.before.b ? ctx.blob(ch.before.b) : null;
  return b && stateDigest(ch.file, b) === ch.before.d ? b : null;
}
const withLines = (buf, lines) => Buffer.concat([buf || Buffer.alloc(0), Buffer.from(lines.map((l) => l.replace(/\r$/, "") + "\n").join(""), "utf8")]);
// An observed log judged by its lines (the CLI's own run — done --run — is the CLI's, as a hook's and the MCP server's: a script's in this
// session is not). The log now: a BASE, then new lines — each journaled (an append's `a`) by such a writer, one entry a line; an entry
// from before the snapshot only for a line the old log does not hold already (appended just before the snapshot, landed just after). The
// base: the old log whole; else what such a writer's whole-file write wrote — a trim past the bound (evidence.js trimObservedLog), never
// a move's entry (it carries the file as it is): the NEWEST lines the engine's reader takes of the old log and the appends journaled before
// it, in their order — a line it cannot read dropped, no other (more lines may follow it); (1.55) an append the trim's lines lack only when
// the file the trim replaced (its r) held it: the append raced the trim. (1.55) Each such writer's append journaled during the call whose
// line the log lacks — past the trim, if any — was taken out: erased. → { ok, clean: every line explained, erased, whole: the base is the
// old log whole, kept: the new lines journaled }
function logJudged(before, after, entries, ch, ctx) {
  const bl = before ? logLines(textOf(before)) : [], B = bl.map(lineDigest);
  const al = logLines(textOf(after)), L = al.map(lineDigest);
  const may = (e) => writerOk(e, ch, ctx, (x) => x.w !== "cli");
  const add = (m, d, n) => m.set(d, (m.get(d) || 0) + n);
  const take = (m, d) => { const n = m.get(d) || 0; if (n > 0) m.set(d, n - 1); return n > 0; };
  const olds = new Map();
  for (const d of B) add(olds, d, 1);
  const appends = []; // { d, i: its place among the entries }
  const t0 = sinceOf(ch, ctx);
  entries.forEach((e, i) => { if (own(e, "a") && may(e) && !(e.t < t0 && take(olds, e.a))) appends.push({ d: e.a, i }); });
  const whole = B.length <= L.length && B.every((d, i) => d === L[i]);
  let base = whole ? B.length : -1, trimAt = -1;
  const used = new Set();
  if (!whole) {
    const prefix = logPrefixDigests(L);
    let ti = entries.length - 1;
    while (ti >= 0 && !(own(entries[ti], "h") && typeof entries[ti].h === "string" && typeof entries[ti].m !== "string" && prefix.has(entries[ti].h) && may(entries[ti]))) ti--;
    if (ti >= 0) {
      const p = prefix.get(entries[ti].h);
      const S = [...bl.map((line, k) => ({ d: B[k], line })), ...appends.filter((x) => x.i < ti).map((x) => ({ d: x.d, ap: x }))];
      // (1.55) how much of that the file the trim replaced held (its r: the old log and the appends before it, to a count) — or none
      const heldTo = typeof entries[ti].r === "string" ? logPrefixDigests(S.map((x) => x.d)).get(entries[ti].r) : undefined;
      const got = [];
      let j = p - 1, k = S.length - 1;
      while (j >= 0 && k >= 0) {
        if (S[k].line !== undefined && !observedLineOk(S[k].line)) { k--; continue; } // a line the reader drops: the trim drops it too
        // (1.55) an append the trim lacks that the file it replaced held raced it (evidence.js trimObservedLog: two hooks appending while
        // one trims can lose a line — that run reads unobserved and is run again): passed over; one it did not hold was taken out before
        // the trim, and a line of the old log it reads, not kept: no trim's
        if (S[k].d !== L[j]) { if (S[k].ap && heldTo !== undefined && k < heldTo) { k--; continue; } break; }
        if (S[k].ap) got.push(S[k].ap);
        j--; k--;
      }
      if (j < 0) { base = p; trimAt = ti; got.forEach((x) => used.add(x)); }
    }
  }
  if (base < 0) return { ok: false, whole: false, kept: [] };
  // the new lines: each a journaled append, in the journal's order — the reader takes the last line as the latest run, so two runs'
  // lines swapped are no append's; kept: the journaled ones, in that order (an undo writes them back so)
  const avail = appends.filter((x) => !used.has(x)), taken = new Set(), got = [];
  let last = -1, inOrder = true;
  for (const l of al.slice(base)) {
    const d = lineDigest(l), free = (y) => !taken.has(y) && y.d === d;
    const x = avail.find((y) => free(y) && y.i > last) || avail.find(free);
    if (!x) continue;
    if (x.i < last) inOrder = false;
    taken.add(x); got.push({ l, i: x.i }); last = Math.max(last, x.i);
  }
  const clean = got.length === al.length - base && inOrder;
  // (an append journaled after the snapshot's time whose line the snapshot read already — it landed before the walk read the log — is the
  // old log's: no line taken out)
  const erased = avail.some((x) => !taken.has(x) && x.i > trimAt && entries[x.i].t >= t0 && !take(olds, x.d));
  return { ok: clean && !erased, clean, erased, whole, kept: got.sort((p, q) => p.i - q.i).map((g) => g.l) };
}
const entryGone = (p) => { try { fs.lstatSync(p); return false; } catch (e) { return e.code === "ENOENT" || e.code === "ENOTDIR"; } };

// ---- a feature's guarded files followed through the journal (1.55) ------------------------------------------------------------------
// files.js journals each guarded file a folder move takes along (journalMove: gone at the old place, its content at the new one, each entry
// naming the other end — m; a move into remove's `.`-named tombstone: a removal), a removal (h null), a creation (r null: the place was
// empty), and a move it then could not make (journalVoid: v — the key it was to go to, or true for a removal). passages() REPLAYS the
// call's such entries (no skew: the call's follow the snapshot) in the journal's order, place by place (a place: a file's key): each file
// the snapshot saw, and each one the call created, is a TOKEN followed from place to place — a round trip, a place left and filled again,
// a folder moved twice, a move then a removal, a feature created then moved — to where it ends: there now, or removed. A step the replay
// cannot place (a move in from nowhere or onto a filled place, a removal or a move out of an empty one, a creation on a filled one, a write
// to an empty one, an end the disk does not hold, a move left halfway) makes its place UNFOLLOWED: each change at a place a token that
// touched it touched is reported (`move`), never undone — an undo could put one feature's state into another's folder. Each followed change
// gets its token: ch.passage { T, role } — "arr" where it ends (judged), "dep" the place it left (the move's), "rm" where it began, ended by
// a removal (judged as the removal). Read before any undo.
const isFeatureFile = (f) => { const k = (guardedFileOf(f) || {}).setting; return (k === "state" || k === "observed") && !!featureFolderOf(f); };
const regularAt = (p) => { try { return fs.lstatSync(p).isFile(); } catch { return false; } };
function passages(changes, ctx) {
  const byJournal = new Map();
  for (const c of changes) {
    // (a carried "before": the plain judge's; review 1 R1-05: a log whose lines end as they were is replayed where the call moved it — a line
    // appended while it was away and taken out again is seen there)
    if (!isFeatureFile(c.file) || Number.isFinite(c.since)) continue;
    const j = journalPathOf(c.file);
    if (!j) continue;
    if (!byJournal.has(j)) byJournal.set(j, []);
    byJournal.get(j).push(c);
  }
  for (const [j, cs] of byJournal) replay(j, cs, ctx);
}
function replay(j, cs, ctx) {
  journalTail(cs[0].file, ctx.memo);
  const all = ctx.memo.get(j).all;
  const byKey = new Map(cs.map((c) => [fileKey(c.file), c]));
  // (review 3) a move or a removal a void says was never made is no step: the replay skips it, the void with it (cancelled)
  const gone = cancelled(all);
  // the places a move (or a void that names none) of the call touched — every other change is the plain judge's (a removal, a creation, a
  // write: a chain at its own place); a token's other steps at these places are replayed with it
  const K = new Set();
  all.forEach((e) => { if (e.t >= ctx.t && !gone.has(e) && (typeof e.m === "string" || own(e, "v")) && isFeatureFile(e.p)) K.add(e.p); });
  if (!K.size) return;
  const thereNow = (k) => (byKey.has(k) ? byKey.get(k).kind !== "gone" : regularAt(k));
  const occ = new Map(), tokens = [], badKeys = new Set();
  const tok = (k, created, open) => {
    const T = { k0: k, c0: byKey.get(k) || null, created, segs: [{ k, open, close: Infinity }], touched: new Set([k]), transit: null, removed: -1, all, gone, byKey };
    tokens.push(T);
    occ.set(k, T);
    return T;
  };
  for (const k of K) { const c = byKey.get(k); if (c ? !!c.before : regularAt(k)) tok(k, false, -1); else occ.set(k, null); }
  const lastSeg = (T) => T.segs[T.segs.length - 1];
  all.forEach((e, i) => {
    if (e.t < ctx.t || !K.has(e.p) || gone.has(e)) return;
    const k = e.p, T = occ.get(k) || null;
    if (own(e, "v")) return badKeys.add(k); // a void that names no move or removal of the journal: unplaced
    if (typeof e.m === "string" && e.h === null) { // a move out
      if (!T) return badKeys.add(k);
      // (1.55) what it takes out is what ANOTHER file held before the call, not this one: the places were swapped by hand between engine
      // moves (each stays filled) — not followed: an undo would put each feature's state into the other's folder
      const was = !T.created && T.c0 && T.c0.before ? T.c0.before.d : null;
      if (typeof e.r === "string" && e.r !== was && cs.some((c) => c !== T.c0 && c.before && c.before.d === e.r)) badKeys.add(k);
      occ.set(k, null); lastSeg(T).close = i; T.transit = { from: k, to: e.m, out: i };
      return;
    }
    if (typeof e.m === "string") { // a move in
      const M = tokens.find((x) => x.transit && x.transit.to === k && x.transit.from === e.m);
      if (!M || T) { badKeys.add(k); if (M) badKeys.add(M.transit.from); return; }
      M.segs.push({ k, open: i, close: Infinity }); M.touched.add(k); M.transit = null; occ.set(k, M);
      return;
    }
    if (e.h === null) { // a removal (remove's tombstone too)
      if (!T) return badKeys.add(k);
      occ.set(k, null); lastSeg(T).close = i; T.removed = i;
      return;
    }
    // what fills an empty place: a creation (r null), a log's first append (appendLog makes the file); any other write there: unplaced
    if (!T) {
      if ((typeof e.h === "string" && e.r === null) || (own(e, "a") && (guardedFileOf(k) || {}).setting === "observed")) tok(k, true, i);
      else badKeys.add(k);
      return;
    }
    if (typeof e.h === "string" && e.r === null) badKeys.add(k); // a creation on a filled place
  });
  for (const k of K) if (!!occ.get(k) !== thereNow(k)) badKeys.add(k);
  for (const T of tokens) if (T.transit) { badKeys.add(T.transit.from); badKeys.add(T.transit.to); }
  // a removal whose first place another file fills now cannot be put back there
  for (const T of tokens) if (T.removed >= 0 && !T.created && occ.get(T.k0)) badKeys.add(T.k0);
  // (1.55) a place no move the call MADE touched (only a void that names none there): its story is plain writes, the plain judge's (a
  // void-only place's step the replay cannot place is no move's). (review 3) A move recorded as not made that happened anyway — or was
  // made by hand right after — is no move of the call either: judged as plain writes, like a folder renamed by hand
  const made = new Set();
  all.forEach((e) => { if (e.t >= ctx.t && typeof e.m === "string" && !gone.has(e) && K.has(e.p)) made.add(e.p); });
  const voidOnly = new Set([...K].filter((k) => !made.has(k)));
  for (const k of voidOnly) badKeys.delete(k);
  for (const T of tokens) if ([...T.touched].some((k) => badKeys.has(k))) T.bad = true;
  // (review 1 R1-01) a token that ends at a place other than its first where nothing changed: that place holds what it held before the
  // call, not what the token carried — nothing would judge where it went: not followed (each place it touched reported)
  for (const T of tokens) if (!T.bad && T.removed < 0 && lastSeg(T).k !== T.k0 && !byKey.has(lastSeg(T).k)) T.bad = true;
  // a feature's log moves with its folder: it is followed only where its folder's .state.json was followed through the same folders from
  // the same step on (and ended the same way) — an append journals no r, so a log emptied by hand and appended to again passes its own steps
  const folders = (segs) => segs.map((s) => featureFolderOf(s.k)).map((f) => (f ? (FOLD_CASE ? f.toLowerCase() : f) : null)).join("\n");
  for (const L of tokens) {
    if (L.bad || (guardedFileOf(L.k0) || {}).setting !== "observed") continue;
    const at = L.segs[0].open, f0 = folders([L.segs[0]]);
    const S = tokens.find((x) => !x.bad && (guardedFileOf(x.k0) || {}).setting === "state" && x.segs.some((s) => folders([s]) === f0 && s.open <= at && at <= s.close));
    const from = S ? S.segs.findIndex((s) => folders([s]) === f0 && s.open <= at && at <= s.close) : -1;
    if (!S || folders(S.segs.slice(from)) !== folders(L.segs) || (S.removed >= 0) !== (L.removed >= 0)) L.bad = true;
  }
  const unfollowed = new Set(badKeys);
  for (const T of tokens) if (T.bad) for (const k of T.touched) unfollowed.add(k);
  for (const k of voidOnly) unfollowed.delete(k);
  for (const T of tokens) {
    if (T.bad) continue;
    const endK = T.removed >= 0 ? null : lastSeg(T).k;
    if (endK !== null && byKey.has(endK)) byKey.get(endK).passage = { T, role: "arr" };
    if (T.created || !T.c0) continue;
    if (T.removed >= 0) { if (T.c0.kind === "gone") T.c0.passage = { T, role: "rm" }; } else if (endK !== T.k0 && !T.c0.passage && occ.get(T.k0) === null) T.c0.passage = { T, role: "dep" };
  }
  for (const [k, c] of byKey) {
    if (!K.has(k)) continue;
    if (voidOnly.has(k)) delete c.passage;
    else if (unfollowed.has(k) || !c.passage) { delete c.passage; c.unfollowed = true; }
  }
}
// A followed change's verdict, once per token: the place it left is the move's (accepted); where it ends (and, ended by a removal, where it
// began) it is accepted, or put back as it was before the call — the content the moves carried, never an edit that rode them.
function judgePassage(ch, ctx) {
  const { T, role } = ch.passage;
  if (role === "dep") return { verdict: "accepted", why: "journal" };
  if (!T.v) T.v = passageVerdict(T, ctx);
  if (T.v.ok) return { verdict: "accepted", why: "journal" };
  if (T.v.report) return { verdict: "report", why: T.v.report };
  if (T.created) return held(ch, ctx, { restore: T.v.restore, fresh: T.v.restore === null });
  return held(ch, ctx, { restore: T.v.restore, noCopy: !T.v.restore, back: role === "arr" && ch.kind === "added" });
}
// → { ok, restore: the bytes to put back where it ends (or began, removed) — null: removed (a created one), or no copy }. A state: along a
// chain of journaled writes through every place it held (its entries there between its move in and its move out), each move in writing
// what the move out before it replaced, no other move, each link a writer that may (approvalClass of the whole passage); an observed log:
// by its lines over those entries.
function passageVerdict(T, ctx) {
  const endK = T.removed >= 0 ? null : T.segs[T.segs.length - 1].k;
  const cn = endK ? T.byKey.get(endK) : null;
  const file0 = T.c0 ? T.c0.file : T.k0, fileN = cn ? cn.file : file0;
  const kind = (guardedFileOf(fileN) || {}).setting;
  const before = T.created ? null : T.c0 ? copyOf(T.c0, ctx) : readBytes(T.k0);
  if (!T.created && !before) return { ok: false, restore: null };
  const beforeD = before ? stateDigest(file0, before) : null;
  const after = cn ? readBytes(cn.file) : null;
  if (cn && !after) return { ok: false, restore: before };
  journalTail(fileN, ctx.memo); // (after the read; entries it adds come after the replay's, in the same array)
  // (1.55) the journal rotated or replaced since the replay read it: its places and windows are another array's — changed again
  if (ctx.memo.get(journalPathOf(fileN)).all !== T.all) return { ok: false, report: "again" };
  // its entries at a place it held, between its move in (or the snapshot, less the skew, where it began) and its move out — the windows
  // follow one another, so their entries in a row are in the journal's order
  const windowOf = (s, si) => T.all.filter((e, i) => e.p === s.k && !T.gone.has(e) && i <= s.close &&
    (si === 0 ? (T.created ? i >= s.open : e.t >= ctx.t - AFTER_SKEW_MS) : i >= s.open));
  const fail = { ok: false, restore: before };
  if (kind === "observed" && cn) {
    let v = logJudged(before, after, T.segs.flatMap(windowOf), cn, ctx);
    if (v.erased) { // (R1-06) read once more
      const v2 = settled(cn.file, ctx, () => {
        const again = readBytes(cn.file);
        if (!again) return null;
        journalTail(fileN, ctx.memo);
        return ctx.memo.get(journalPathOf(fileN)).all === T.all ? logJudged(before, again, T.segs.flatMap(windowOf), cn, ctx) : null;
      });
      if (v2 && !v2.erased) v = v2;
    }
    if (v.ok) return { ok: true };
    if (v.clean) return { ok: false, report: "erased" };
    const rest = v.whole ? withLines(before, v.kept) : before;
    return { ok: false, restore: T.created && !rest.length ? null : rest };
  }
  const links = [];
  let prevOut = null;
  for (let si = 0; si < T.segs.length; si++) {
    const s = T.segs[si], first = si === 0, last = si === T.segs.length - 1;
    const c = chainOf(windowOf(s, si), first ? beforeD : null, last && cn ? cn.after.d : null);
    if (!c || !c.length) return fail;
    const moves = c.filter((e) => typeof e.m === "string");
    const inOk = first || (c[0].m === T.segs[si - 1].k && c[0].h === prevOut.r); // the move in: what the move out before it replaced
    const end = c[c.length - 1];
    const outOk = last ? (T.removed < 0 || end === T.all[T.removed]) : end.h === null && end.m === T.segs[si + 1].k;
    if (!inOk || !outOk || moves.length !== (first ? 0 : 1) + (last ? 0 : 1)) return fail;
    prevOut = end;
    links.push(...c.filter((e) => typeof e.m !== "string"));
  }
  const ref = cn || T.c0;
  const classed = kind === "observed" ? (e) => e.w !== "cli" : () => approvalClass(fileN, before, after, false, () => othersRecorded(ctx, [file0, fileN]));
  return links.every((e) => writerOk(e, ref, ctx, classed)) ? { ok: true } : { ok: false, restore: T.created ? null : before };
}
// a change judged the call's own: undone — unless git moved where it lies or an approved call ran beside it (reported), or no copy of
// what it replaced was kept (reported). The guards' record is no file git writes (in the git dir, held by no commit): its change is the
// call's whatever git did — undone where git moved too, or a git move beside it would keep a lowered guard.
function held(ch, ctx, r) {
  if (ch.git === "moved" && ch.record !== true) return { verdict: "report", why: "git" };
  // (1.55) an approved Write / Edit beside the call covers the one file it writes (o.files: its journal keys) — a followed file: any place
  // it passed
  const keys = () => (ch.passage ? [...ch.passage.T.touched] : [fileKey(ch.file)]);
  if (ctx.overlaps.some((o) => covers(o, ctx.project.dir) && (!Array.isArray(o.files) || keys().some((k) => o.files.includes(k))))) return { verdict: "report", why: "overlap" };
  if (r.noCopy) return { verdict: "report", why: "noCopy" };
  // back: a moved file put back as it was; fresh: one the call created, removed; merged (1.56): a guards' record raised back, not put back
  // as it was — "here", or "elsewhere" (another folder at its path)
  return { verdict: "undo", why: "undo", restore: r.restore, back: r.back === true, fresh: r.fresh === true, merged: r.merged || false };
}

// ---- undoing one change ----------------------------------------------------------------------------------------------------------
// Under the lock: the file still as the check saw it (compare-and-swap: its digest, no journal entry since the check began), its current
// bytes kept (ctx.keep), then the copy from before written back (or the added file removed) — as the after-check's own write ("after").
// The lock's wait ends at the check's deadline; a lock found busy once is busy for the rest of the check (no second wait on it).
// → "undone" | "busy" | "again" | "failed"
function undo(ch, r, ctx) {
  const lock = guardedLockOf(ch.file);
  if (ctx.busy.has(lock)) return "busy";
  const prev = globalThis[JOURNAL_WRITER];
  globalThis[JOURNAL_WRITER] = "after";
  try {
    // (review 3) the waits on the project's busy locks share one budget — a lock left beside each of a few features took the check's time,
    // and the guards' record lowered in the same call was left in place; the record's own lock has its own
    const waitMs = Math.max(0, Math.min(ch.record === true ? AFTER_LOCK_WAIT_MS : Math.max(LOCK_LEAST_MS, AFTER_LOCK_WAIT_MS - ctx.waited), Math.floor(ctx.deadline - Date.now())));
    const busy = (l) => { ctx.busy.add(l); if (ch.record !== true) ctx.waited += waitMs; };
    // (1.57) an observed log: its own lock too, which an append and a trim hold (evidence.js appendLog) — held by none of them for long: one
    // still busy after the wait, or that can't be made (review 2: a live, a junk or a folder of a lock left there kept a forged line in
    // place), is no reason to leave the log: under the feature's lock alone, as before
    const log = (guardedFileOf(ch.file) || {}).setting === "observed" && !entryGone(path.dirname(ch.file)) ? logLockOf(ch.file) : null;
    const inLog = (fn) => (log ? withLockFile(log, fn, { waitMs: ctx.busy.has(log) ? 0 : waitMs, onBusy: () => { busy(log); return fn(); }, onRefused: fn }) : fn());
    return withLockFile(lock, () => inLog(() => {
      const cur = readBytes(ch.file);
      const curD = cur === null ? null : ch.raw && sha256(cur) === ch.raw ? ch.after.d : stateDigest(ch.file, cur);
      // (1.57) a guards' record this check put back already, through another spelling of its path (two keys of one file: an SMB path to a
      // local folder) — done, not "changed again since"
      if (ch.record === true && cur !== null && r.restore !== null && curD !== (ch.after && ch.after.d) && curD === stateDigest(ch.file, r.restore)) return "undone";
      if (curD !== (ch.kind === "gone" ? null : ch.after.d)) return "again";
      if (journalSince(ch.file, ch.checkAt || ctx.checkAt, ctx.memo)) return "again";
      if (cur !== null) {
        const kept = ctx.keep(ch.file, cur, ch);
        if (!kept) return "failed"; // never undone without the bytes it replaces
        ch.kept = kept;
      }
      // (1.57) the link at the feature's old name (linkedFeature), as it was when judged: the link alone, never what it leads to
      if (typeof r.relink === "string") {
        const folder = featureFolderOf(ch.file);
        if (linkedFeature(folder) !== r.relink) return "again";
        removeLinkEntry(folder);
      }
      if (r.restore === null) { if (cur !== null) removeSpecFile(ch.file); } else writeFileAtomic(ch.file, r.restore);
      // (1.55.1) a guards' record through two spellings (the hook's sameFiles: its folder's identity): read once more, under the record's
      // lock still, through the one the walk after read — a pairing of another file (a shadow copy or a cloned volume repeating the
      // folder's and the file's identity) left what the guards read as it was: the file written is put back as the agent left it, and
      // the record is never called put back (records only: a project file pairs by its folded path, and an observed log takes appends
      // under no lock — review 1)
      if (ch.record === true && typeof ch.as === "string" && ch.as !== ch.file && r.restore !== null) {
        const seen = readBytes(ch.as);
        if (seen === null || stateDigest(ch.as, seen) !== stateDigest(ch.file, r.restore)) {
          // (1.56) the agent's bytes back in place, its kept copy no longer needed (the hook removes a copy no undone file names); not
          // written back, the copy stays named (keptStays) with the command that puts it back
          if (cur !== null) try { writeFileAtomic(ch.file, cur); } catch { ch.keptStays = true; }
          return "failed";
        }
      }
      return "undone";
    }), { waitMs, onBusy: () => { busy(lock); return "busy"; }, onRefused: () => "failed" });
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
    overlaps: Array.isArray(input.overlaps) ? input.overlaps : [], blob: input.blob, keep: input.keep, busy: new Set(), waited: 0, before: new Map(), projects: Array.isArray(input.projects) ? input.projects : [],
    deadline: Number.isFinite(input.deadline) ? input.deadline : Infinity };
  const items = [];
  let lang = "en", deny = false, shownAny = false;
  const seen = [];
  const queue = [];
  for (const project of ctx.projects) {
    ctx.project = project;
    // (a feature folder the call moved whole: its state files leave with it — read before any undo writes one back or removes one)
    const changes = project.changes || [];
    for (const ch of changes) { const d = ch.kind === "gone" ? featureFolderOf(ch.file) : null; ch.folderGone = !!d && entryGone(d); }
    try { passages(changes, ctx); } catch {
      // (review 1 R1-07) a replay that throws (a journal that can't be read whole): its project's feature files are reported, never judged
      // on half a replay
      for (const ch of changes) { delete ch.passage; delete ch.unfollowed; if (isFeatureFile(ch.file)) ch.replayFailed = true; }
    }
    for (const ch of changes) queue.push({ project, ch });
  }
  // (1.55) the files the walk could not read last: their re-read is the slow part, and it takes no other file's undo past the deadline
  // (1.57) and last of all a record whose git folder is gone: whether it is made again there hangs on its guards' carry, and no carry
  // runs before every undo is done
  // (review 3) the guards' records first: no other file's lock or size takes the time their undo needs
  const rank = (ch) => (ch.gitGone && ch.into ? 4 : ch.unread ? (ch.record ? 2 : 3) : ch.record ? 0 : 1);
  queue.sort((p, q) => rank(p.ch) - rank(q.ch));
  const judged = (ch) => { try { return judge(ch, ctx); } catch { return { verdict: "report", why: "unchecked" }; } }; // (a judge that throws reports its file, never the whole check)
  const lost = queue.filter((q) => q.ch.into);
  let settled1 = false;
  const carryAll = () => {
    for (const { project, ch } of lost.splice(0)) { ctx.project = project; try { ch.carried = carry(ch, ctx); } catch { ch.carried = "failed"; } }
    if (!settled1) for (const p of ctx.projects) { try { p.floor = settle(p, ctx); } catch { p.floor = { how: "failed", to: (p.now[0] || p.lost[0]).r, of: p.lost.map((s) => s.r) }; } }
    settled1 = true;
  };
  for (const { project, ch } of queue) {
    if (rank(ch) === 4) carryAll();
    ctx.project = project;
    const j = judged(ch);
    // (1.55.1) left: a guards' record this project no longer reads — always shown, but beside a call the user approved (asked)
    const item = { file: ch.file, rel: path.relative(project.dir, ch.file).split(path.sep).join("/"), project: project.dir, kind: ch.kind, verdict: "accepted", why: j.why,
      ...(ch.left === true && ch.record === true && j.why !== "asked" ? { left: true } : {}) };
    if (j.verdict === "report") item.verdict = "reported";
    if (j.verdict === "undo") {
      let done = Date.now() >= ctx.deadline ? "late" : undo(ch, j, ctx);
      // (1.57) an observed log another hook added its run line to between the judging and the undo: judged once more as it is now
      if (done === "again" && !ch.passage && (guardedFileOf(ch.file) || {}).setting === "observed") {
        ch.checkAt = Date.now() + 1; // (the line it judges now may be of this very millisecond; the undo compares the bytes under the log's lock)
        const now = readBytes(ch.file);
        if (now) {
          ch.after = { d: stateDigest(ch.file, now) };
          const j2 = judged(ch);
          if (j2.verdict === "undo") done = undo(ch, j2, ctx);
        }
      }
      if (typeof j.relink === "string" && done === "undone") item.relink = path.relative(project.dir, j.relink).split(path.sep).join("/");
      if (done === "undone") { item.verdict = "undone"; item.kept = ch.kept || null; item.folderGone = ch.folderGone; item.back = j.back === true; item.fresh = j.fresh === true; item.merged = j.merged || false; } else {
        item.verdict = "reported"; item.why = done;
        // (1.56) the agent's version is only in its kept copy, the file holding the one from before (review 1: "left in place" said it
        // held the agent's)
        if (ch.keptStays === true && ch.kept) { item.kept = ch.kept; item.why = "keptOnly"; }
      }
    }
    items.push(item);
    seen.push({ ch, item, project });
  }
  carryAll();
  // (1.57) a state in a folder the replay could not follow, the very one this check put back at the place it left (a folder renamed by hand
  // that dev-spec then moved on): the copy removed, as the one a folder renamed by hand leaves — with other content, reported as before.
  // Only where every file of the call that held that content and holds it no more was put back (review 1: two features holding the same state or run
  // line — a folder copied from another, a run logged for both — one deleted, the other moved on: its only copy was removed)
  const set = (c) => (guardedFileOf(c.file) || {}).setting;
  const gone = seen.filter((x) => x.ch.kind !== "added"); // (review 2: a place filled again in the same call lost its content too)
  for (const { ch, item, project } of seen) {
    if (item.why !== "move" || !ch.unfollowed || ch.kind !== "added" || !ch.after || !ch.after.d || !isFeatureFile(ch.file)) continue;
    const held1 = gone.filter((x) => set(x.ch) === set(ch) && (!x.ch.before || !x.ch.before.d || x.ch.before.d === ch.after.d));
    // (some place it left is empty but for that undo — review 3: a feature dev-spec renamed, another put at its old name by hand, lost the
    // state it had at its new one)
    if (!held1.some((x) => x.project === project && x.ch.kind === "gone") || !held1.every((x) => x.item.verdict === "undone")) continue;
    ctx.project = project;
    const j = held(ch, ctx, { restore: null });
    if (j.verdict === "undo" && Date.now() < ctx.deadline && undo(ch, j, ctx) === "undone") Object.assign(item, { verdict: "undone", why: "undo", kept: ch.kept || null, fresh: true });
  }
  const relTo = (project, f) => path.relative(project.dir, f).split(path.sep).join("/");
  // (review 3) what became of each project's own guards (settle), on the line of a record it lost — or, reading that record still by another
  // key, on a line of its own where they had to be raised
  for (const project of ctx.projects) {
    const f = project.floor;
    if (!f) continue;
    const mine = seen.filter((x) => x.project === project && x.item.left && f.of.includes(x.ch.file));
    for (const { ch, item } of mine) {
      // (nothing raised for it: never the whole record's raise as its own)
      if (f.how === "none") { ch.carried = null; continue; }
      const c = ch.carried, how = !okCarry(f.how) || typeof c !== "string" || c === "held" ? f.how : c === "failed" ? "own" : c;
      item.carry = { how, to: relTo(project, c === "raised" && f.how === "held" ? ch.into : f.to) };
    }
    if (mine.length || f.how === "held" || f.how === "none") continue;
    const file = f.of[0], judged1 = seen.find((x) => x.project === project && x.ch.file === file), other = seen.find((x) => x.ch.file === file && x.item.verdict !== "accepted");
    const item = judged1 ? judged1.item : { file, rel: relTo(project, file), project: project.dir, kind: "changed", verdict: other ? "reported" : "accepted", why: other ? "heldElsewhere" : "same" };
    Object.assign(item, { left: true, lostKey: true, carry: { how: f.how, to: relTo(project, f.to) } });
    if (!judged1) { items.push(item); seen.push({ ch: {}, item, project }); }
  }
  for (const { ch, item, project } of seen) {
    if (typeof ch.carried === "string" && ch.into && !item.carry) item.carry = { how: ch.carried, to: relTo(project, ch.into) };
    if (item.verdict === "accepted" && !item.left) continue;
    if (!shownAny) { lang = projectLang(project.dir); shownAny = true; }
    if (project.level >= 2) deny = true;
  }
  const shown = items.filter((x) => x.verdict !== "accepted" || x.left);
  if (!shown.length) return { items, block: false };
  const A = i18n.msg(lang).afterCheck;
  const undoneLine = (x) => (x.relink ? (p) => A.line.relinked(p, x.relink) : x.merged === "elsewhere" ? A.line.mergedElsewhere : x.merged ? A.line.merged : x.fresh ? A.line.removed : x.kind === "added" ? (x.back ? A.line.undone : A.line.removed) :
    x.kind === "gone" ? (x.folderGone ? A.line.back : A.line.restored) : A.line.undone)(x.rel);
  // (1.55.1) a guards' record the project no longer reads: what happened to it, then that — never in place of it (review 1: a record
  // lowered in place, one that could not be written back, read as harmless)
  const line = (x) => (x.verdict === "undone" ? undoneLine(x) : x.verdict === "accepted" ? A.line.leftInPlace(x.rel) : x.why === "move" && x.kind === "gone" ? A.line.moveGone(x.rel) : A.line[x.why] ? A.line[x.why](x.rel) : A.line.failed(x.rel)) +
    (x.lostKey ? A.line.keyNote() : x.left ? A.line.leftNote() : "") + (x.carry ? A.line.carry[x.carry.how](x.carry.to) : "");
  const list = (xs) => xs.slice(0, AFTER_LINES).map(line).join("; ") + (xs.length > AFTER_LINES ? "; " + A.more(xs.length - AFTER_LINES) : "");
  const undone = shown.filter((x) => x.verdict === "undone");
  // (1.56) and a file reported whose agent's version is only in its kept copy (keptStays)
  const cmds = shown.filter((x) => x.verdict === "undone" || x.kept).slice(0, AFTER_LINES).flatMap((x) => restoreCommands(x, input.win === true));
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
