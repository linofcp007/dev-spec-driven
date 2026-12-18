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
const { guardedFileOf, journalPathOf, fileKey, stateDigest, lineDigest, logLines, logPrefixDigests, textOf, ratchetEntryOf, ladderRank, JOURNAL_OLD } = require("../probe.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let withLockFile, LOCK_FILE, ROADMAP_LOCK_FILE, writeFileAtomic, removeSpecFile, JOURNAL_WRITER, readBytes, readBytesFrom, FOLD_CASE, isObj, own; // files.js · core
let initGuardDowns, approvalRolesFrom, APPROVAL_GATED_TRACKS, userDefaults, projectLang, approvalGuardInput, timeOf; // approval.js · gates.js · shell-lex.js · doctor.js · state · guards.js · finish.js
let validCheckCmd, validCheckName, observedLineOk, savedTracks; // evidence.js · tracks.js
function __link(E) { ({ withLockFile, LOCK_FILE, ROADMAP_LOCK_FILE, writeFileAtomic, removeSpecFile, JOURNAL_WRITER, readBytes, readBytesFrom, FOLD_CASE,
  isObj, own, initGuardDowns, approvalRolesFrom, APPROVAL_GATED_TRACKS, userDefaults, projectLang, approvalGuardInput, timeOf,
  validCheckCmd, validCheckName, observedLineOk, savedTracks } = E); }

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
// The entries for a file's key (a place a move took a file through, named by its key alone), from `since` on — the memo as it is.
function keyEntries(file, key, since, memo) {
  const j = journalPathOf(file);
  if (!j) return [];
  if (!memo.has(j)) memo.set(j, journalRead(j));
  return memo.get(j).all.filter((e) => e.p === key && e.t >= since);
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
  // the tracks as the engine reads them (tracks.js savedTracks: a list it cannot take is none — the files decide, and may drop one)
  const tracks = (s) => new Set((savedTracks(s) || []).map((t) => String(t).replace(/^\+/, "").toLowerCase()));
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
  // a file the walk could not read now (past 32 MB, or locked): nothing to compare, nothing to keep — reported
  if (ch.unread) return { verdict: "report", why: "unread" };
  if (ch.move) return judgeMove(ch, ctx);
  const before = copyOf(ch, ctx);
  const beforeKnown = !ch.before || !!before; // added: nothing before; else its copy is there
  const after = ch.kind === "gone" ? null : readBytes(ch.file);
  journalTail(ch.file, ctx.memo); // (after the read: every write the bytes hold was journaled before it was made)
  const entries = journalFor(ch.file, ctx.t - AFTER_SKEW_MS, ctx.memo);
  // an engine move the pairing does not follow touched this file (a place left and filled again, a feature moved away and back, one
  // moved onto a place another left): nothing tells whose content it now holds — reported, never undone (an undo could put one feature's
  // state into another's folder, or carry back an edit made elsewhere)
  if (entries.some((e) => typeof e.m === "string" && e.t >= ctx.t)) return { verdict: "report", why: "move" };
  const kind = (guardedFileOf(ch.file) || {}).setting;
  if (kind === "observed" && after && (ch.kind === "added" || before)) {
    const v = logJudged(before, after, entries, ch, ctx);
    if (v.ok) return { verdict: "accepted", why: "journal" };
    if (!v.whole) return held(ch, ctx, { restore: before });
    const rest = withLines(before, v.kept);
    return held(ch, ctx, { restore: ch.kind === "added" && !rest.length ? null : rest });
  }
  // any other change: a chain of journaled writes from what the snapshot saw to what the file holds now, each link a writer that may
  const links = chainOf(entries, ch.before ? ch.before.d : null, ch.kind === "gone" ? null : ch.after.d);
  const classed = kind === "observed" ? (e) => e.w !== "cli" : () => !beforeKnown || approvalClass(ch.file, before, after, ch.record === true);
  if (links && links.every((e) => writerOk(e, ch, ctx, classed))) return { verdict: "accepted", why: "journal" };
  return held(ch, ctx, { restore: ch.kind === "added" ? null : before, noCopy: !beforeKnown });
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
// it, in their order — a line it cannot read dropped, no other (more lines may follow it). → { ok, whole: the base is the old log whole,
// kept: the new lines journaled }
function logJudged(before, after, entries, ch, ctx) {
  const bl = before ? logLines(textOf(before)) : [], B = bl.map(lineDigest);
  const al = logLines(textOf(after)), L = al.map(lineDigest);
  const may = (e) => writerOk(e, ch, ctx, (x) => x.w !== "cli");
  const add = (m, d, n) => m.set(d, (m.get(d) || 0) + n);
  const take = (m, d) => { const n = m.get(d) || 0; if (n > 0) m.set(d, n - 1); return n > 0; };
  const olds = new Map();
  for (const d of B) add(olds, d, 1);
  const appends = []; // { d, i: its place among the entries }
  entries.forEach((e, i) => { if (own(e, "a") && may(e) && !(e.t < ctx.t && take(olds, e.a))) appends.push({ d: e.a, i }); });
  const whole = B.length <= L.length && B.every((d, i) => d === L[i]);
  let base = whole ? B.length : -1;
  const used = new Set();
  if (!whole) {
    const prefix = logPrefixDigests(L);
    let ti = entries.length - 1;
    while (ti >= 0 && !(own(entries[ti], "h") && typeof entries[ti].h === "string" && typeof entries[ti].m !== "string" && prefix.has(entries[ti].h) && may(entries[ti]))) ti--;
    if (ti >= 0) {
      const p = prefix.get(entries[ti].h);
      const S = [...bl.map((line, k) => ({ d: B[k], line })), ...appends.filter((x) => x.i < ti).map((x) => ({ d: x.d, ap: x }))];
      const got = [];
      let j = p - 1, k = S.length - 1;
      while (j >= 0 && k >= 0) {
        if (S[k].line !== undefined && !observedLineOk(S[k].line)) { k--; continue; } // a line the reader drops: the trim drops it too
        if (S[k].d !== L[j]) break; // a line it reads, not kept: no trim's
        if (S[k].ap) got.push(S[k].ap);
        j--; k--;
      }
      if (j < 0) { base = p; got.forEach((x) => used.add(x)); }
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
  return { ok: got.length === al.length - base && inOrder, whole, kept: got.sort((p, q) => p.i - q.i).map((g) => g.l) };
}
// A feature's folder (a .state.json's, a feature's observed log's), or null — a project-level file.
function featureFolderOf(file) {
  const g = guardedFileOf(file) || {};
  const abs = path.resolve(file);
  return g.setting === "state" ? path.dirname(abs) : g.setting === "observed" && g.feature ? path.dirname(path.dirname(abs)) : null;
}
const entryGone = (p) => { try { fs.lstatSync(p); return false; } catch (e) { return e.code === "ENOENT" || e.code === "ENOTDIR"; } };

// ---- a feature folder the engine moved -------------------------------------------------------------------------------------------
// files.js journalMove journals each guarded file a folder move takes along (archive, restore, rename) — gone at the old place, its
// content at the new one — each entry naming the other end (m). pairMoves pairs a file gone in the call with the one that arrived where
// those entries lead (through any place between: a folder moved twice), one to one; the two are then ONE file — what it held at the old
// place before the call against what it holds at the new one now (judgeMove). Read before any undo.
const MOVE_HOPS = 8; // the places one file may pass through in a call
function pairMoves(changes, ctx) {
  for (const dep of changes) {
    const kind = (guardedFileOf(dep.file) || {}).setting;
    if (dep.kind !== "gone" || (kind !== "state" && kind !== "observed") || dep.move) continue;
    const keys = [fileKey(dep.file)];
    // the call's entries that move the file or change whether it is there — a removal (h null: remove's tombstone too), a creation (r
    // null: the place was empty) — (no skew: the call's follow the snapshot)
    const moves = (k) => keyEntries(dep.file, k, ctx.t, ctx.memo).filter((e) => typeof e.m === "string" || e.h === null || e.r === null);
    let arr = null;
    // a clean passage alone: since the snapshot the first place holds one such entry, a move out; a place between two, the move in then a
    // move out; the last one, the move in. The journal writes both ends of every move, so these counts and the out ARE the passage — a
    // place passed twice, left and filled again (by a move, a creation), filled and emptied (a removal) holds one more (no passage: its
    // changes reported, judge); moveVerdict checks each move in's place again on the chain it accepts.
    for (let hop = 0; hop < MOVE_HOPS; hop++) {
      const mk = moves(keys[keys.length - 1]), out = mk[mk.length - 1];
      if (mk.length !== (hop ? 2 : 1) || out.h !== null || typeof out.m !== "string") break;
      keys.push(out.m);
      const cand = changes.find((x) => x.kind === "added" && !x.move && (guardedFileOf(x.file) || {}).setting === kind && fileKey(x.file) === out.m);
      if (cand) { if (moves(out.m).length === 1) arr = cand; break; }
    }
    if (arr) dep.move = arr.move = { dep, arr, keys, kind };
  }
  // a feature's log moves with its folder: it is paired only where the folder's .state.json was, to the same folder — an append journals
  // no `r`, so a log a hand removal emptied and an append filled again passes its own counts
  const stateIn = (f) => { const d = featureFolderOf(f); return d ? fileKey(path.join(d, ".state.json")) : null; };
  for (const c of changes) {
    const mv = c.move;
    if (!mv || c !== mv.dep || mv.kind !== "observed") continue;
    const sd = changes.find((x) => x.move && x === x.move.dep && x.move.kind === "state" && fileKey(x.file) === stateIn(mv.dep.file));
    if (!sd || !stateIn(mv.arr.file) || fileKey(sd.move.arr.file) !== stateIn(mv.arr.file)) { delete mv.dep.move; delete mv.arr.move; }
  }
}
// The pair's verdict, once for both ends: the end it left is the move's (accepted); the end it arrived at is accepted, or put back as the
// file was before the call — the content the move carried, never an edit that rode it (at the old place before the move, at a new one
// after it): a state along the chain of journaled writes through every place, the moves themselves (they carry the content as it is)
// apart; an observed log by its lines.
function judgeMove(ch, ctx) {
  const mv = ch.move;
  if (!mv.v) mv.v = moveVerdict(mv, ctx);
  if (ch === mv.dep || mv.v.ok) return { verdict: "accepted", why: "journal" };
  return held(ch, ctx, { restore: mv.v.restore, noCopy: !mv.v.restore, back: true });
}
function moveVerdict(mv, ctx) {
  const { dep, arr, keys, kind } = mv;
  const since = ctx.t - AFTER_SKEW_MS;
  const before = copyOf(dep, ctx), after = readBytes(arr.file);
  journalTail(arr.file, ctx.memo);
  if (!before || !after) return { ok: false, restore: before };
  const at = (k) => keyEntries(arr.file, k, since, ctx.memo);
  if (kind === "observed") {
    const v = logJudged(before, after, keys.flatMap(at).sort((x, y) => x.t - y.t), arr, ctx);
    return { ok: v.ok, restore: v.whole ? withLines(before, v.kept) : before };
  }
  const links = [];
  let prev = null;
  for (let i = 0; i < keys.length; i++) {
    const first = i === 0, last = i === keys.length - 1;
    const c = chainOf(at(keys[i]), first ? dep.before.d : null, last ? arr.after.d : null);
    if (!c) return { ok: false, restore: before };
    const moves = c.filter((e) => typeof e.m === "string");
    const inOk = first || (c[0].m === keys[i - 1] && c[0].h === prev.r); // the move in: what the move out before it replaced
    const outOk = last || (c[c.length - 1].h === null && c[c.length - 1].m === keys[i + 1]);
    if (!inOk || !outOk || moves.length !== (first ? 0 : 1) + (last ? 0 : 1)) return { ok: false, restore: before };
    prev = c[c.length - 1];
    links.push(...c.filter((e) => typeof e.m !== "string"));
  }
  const classed = () => approvalClass(arr.file, before, after, false);
  return { ok: links.every((e) => writerOk(e, arr, ctx, classed)), restore: before };
}
// a change judged the call's own: undone — unless git moved where it lies or an approved call ran beside it (reported), or no copy of
// what it replaced was kept (reported). The guards' record is no file git writes (in the git dir, held by no commit): its change is the
// call's whatever git did — undone where git moved too, or a git move beside it would keep a lowered guard.
function held(ch, ctx, r) {
  if (ch.git === "moved" && ch.record !== true) return { verdict: "report", why: "git" };
  if (ctx.overlaps.some((o) => covers(o, ctx.project.dir))) return { verdict: "report", why: "overlap" };
  if (r.noCopy) return { verdict: "report", why: "noCopy" };
  return { verdict: "undo", why: "undo", restore: r.restore, back: r.back === true }; // back: a moved file put back as it was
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
    pairMoves(changes, ctx);
    for (const ch of project.changes || []) {
      const j = judge(ch, ctx);
      const item = { file: ch.file, rel: path.relative(project.dir, ch.file).split(path.sep).join("/"), project: project.dir, kind: ch.kind, verdict: "accepted", why: j.why };
      if (j.verdict === "report") item.verdict = "reported";
      if (j.verdict === "undo") {
        const done = Date.now() >= ctx.deadline ? "late" : undo(ch, j, ctx);
        if (done === "undone") { item.verdict = "undone"; item.kept = ch.kept || null; item.folderGone = ch.folderGone; item.back = j.back === true; } else { item.verdict = "reported"; item.why = done; }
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
  const undoneLine = (x) => (x.kind === "added" ? (x.back ? A.line.undone : A.line.removed) : x.kind === "gone" ? (x.folderGone ? A.line.back : A.line.restored) : A.line.undone)(x.rel);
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
