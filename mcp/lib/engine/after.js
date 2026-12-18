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
let withLockFile, LOCK_FILE, ROADMAP_LOCK_FILE, writeFileAtomic, removeSpecFile, JOURNAL_WRITER, readBytes, FOLD_CASE, isObj, own; // files.js · core
let initGuardDowns, approvalRolesFrom, APPROVAL_GATED_TRACKS, userDefaults, projectLang; // approval.js · gates.js · shell-lex.js · doctor.js · state
function __link(E) { ({ withLockFile, LOCK_FILE, ROADMAP_LOCK_FILE, writeFileAtomic, removeSpecFile, JOURNAL_WRITER, readBytes, FOLD_CASE, isObj, own,
  initGuardDowns, approvalRolesFrom, APPROVAL_GATED_TRACKS, userDefaults, projectLang } = E); }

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
// file's key — memoized per journal for one check (memo). A line that does not parse is skipped.
function journalFor(file, since, memo) {
  const j = journalPathOf(file);
  if (!j) return [];
  if (!memo.has(j)) {
    const all = [];
    for (const f of [path.join(path.dirname(j), JOURNAL_OLD), j]) {
      const buf = readBytes(f);
      if (!buf) continue;
      for (const line of buf.toString("utf8").split("\n")) {
        let e;
        try { e = JSON.parse(line); } catch { continue; }
        if (isObj(e) && typeof e.p === "string" && typeof e.t === "number") all.push(e);
      }
    }
    memo.set(j, all);
  }
  const k = fileKey(file);
  return memo.get(j).filter((e) => e.p === k && e.t >= since);
}

// ---- approval-class changes ------------------------------------------------------------------------------------------------------
// Does a change ADD an approval or take a guard down — what the approval guard asks about, the change a CLI or a script made in the
// call's own session that stays the call's even when the engine journaled it? before / after: the bytes (null: absent). Anything that
// can't be read counts (fail closed).
// record: the file is a guards' record (<common dir>/.specs/roadmap.json — the hook's walk knows which).
function approvalClass(file, before, after, level, record) {
  const g = guardedFileOf(file);
  const kind = g ? g.setting : null;
  if (kind === "state") return stateApprovalClass(before, after);
  if (kind === "roadmap") return record ? recordLowered(before, after) : metaLowered(before, after, level);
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
  const pb = map(b, "protectedTests"), pa = map(a, "protectedTests");
  if (Object.keys(pb).some((f) => !own(pa, f) || !jsonEq(pa[f], pb[f]))) return true;
  const tracks = (s) => new Set((Array.isArray(s.tracks) ? s.tracks : []).map((t) => String(t).replace(/^\+/, "").toLowerCase()));
  const tb = tracks(b), ta = tracks(a);
  return APPROVAL_GATED_TRACKS.some((t) => tb.has(t) && !ta.has(t));
}
// roadmap.json: a guard-down between the two metas, as spec_init's would be judged (approval.js initGuardDowns: the guard's level, the
// edit guard, evidence observed → reported, the stop gate off, an approval role or a project check removed or changed)
function metaLowered(before, after, level) {
  if (after === null) return true;
  const ja = parseJson(after), jb = before === null ? {} : parseJson(before);
  if (!isObj(ja) || !isObj(jb)) return true;
  const ma = isObj(ja.meta) ? ja.meta : {}, mb = isObj(jb.meta) ? jb.meta : {};
  const checks = {};
  for (const [n, c] of Object.entries(isObj(mb.checks) ? mb.checks : {})) if (typeof c === "string") checks[n] = isObj(ma.checks) && typeof ma.checks[n] === "string" ? ma.checks[n] : "";
  const ch = {
    approvalGuard: typeof ma.approvalGuard === "string" ? ma.approvalGuard : "off",
    evidence: ma.evidence === "observed" ? "observed" : "reported",
    stopCheck: ma.stopCheck === false ? false : undefined,
    guard: own(ma, "guard") ? ma.guard : userDefaults().guard || false,
    roles: approvalRolesFrom(ma.approvalRoles),
    checks,
  };
  return initGuardDowns(ch, LEVELS[level] || "ask", mb).length > 0;
}
// the guards' record (<common dir>/.specs/roadmap.json): an entry's setting lowered or a revocation dropped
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
    return Object.keys(rb).some((f) => !isObj(ra[f]) || Object.keys(rb[f]).some((ph) => !own(ra[f], ph)));
  });
}

// ---- judging one change ----------------------------------------------------------------------------------------------------------
// Is a journaled write the engine's own business (accepted) — or the call's? The MCP server's, a hook's, a restore's: accepted; git's
// merge driver's: while git is at work there (the hook saw it move); a CLI's or a script's run by someone else (another session, a
// terminal outside Claude Code: no `c`): accepted; one made in this call's own session: accepted unless `classed()` — the change is one
// the approval guard asks about.
function writerOk(e, ch, ctx, classed) {
  if (ACCEPTED_WRITERS.has(e.w)) return true;
  if (e.w === "driver" && ch.git === "moved") return true;
  if (!(e.c && (e.c === ctx.session || e.c === "?"))) return true;
  return !classed();
}
// → { verdict: "accepted" | "undo" | "report", why, restore?: Buffer | null (the bytes to write back; null: remove the file) }
function judge(ch, ctx) {
  const { dir, level } = ctx.project;
  if (covers(ctx.asked, dir)) return { verdict: "accepted", why: "asked" };
  if (ch.git === "accepted") return { verdict: "accepted", why: "git" };
  const before = ch.before && ch.before.b ? ctx.blob(ch.before.b) : null;
  const beforeKnown = !ch.before || !!before; // added: nothing before; else its copy is there
  const after = ch.kind === "gone" ? null : readBytes(ch.file);
  const entries = journalFor(ch.file, ctx.t - AFTER_SKEW_MS, ctx.memo);
  const kind = (guardedFileOf(ch.file) || {}).setting;
  // an observed log grown by appends: line by line — a line the hook, the MCP server or the CLI's own run (done --run) journaled stays;
  // one a script wrote in this session, or none journaled, goes
  if (kind === "observed" && before && after && after.length >= before.length && after.subarray(0, before.length).equals(before)) {
    const kept = [];
    let dropped = 0;
    for (const l of logLines(after.subarray(before.length).toString("utf8"))) {
      const d = lineDigest(l);
      const e = entries.filter((x) => x.a === d).pop();
      if (e && writerOk(e, ch, ctx, () => e.w !== "cli")) kept.push(l.replace(/\r$/, ""));
      else dropped++;
    }
    if (!dropped) return { verdict: "accepted", why: "journal" };
    return held(ch, ctx, { restore: Buffer.concat([before, Buffer.from(kept.map((l) => l + "\n").join(""), "utf8")]) });
  }
  const want = ch.kind === "gone" ? null : ch.after.d;
  const e = entries.filter((x) => (want === null ? x.h === null : x.h === want)).pop();
  const classed = () => !ch.moved && (!beforeKnown || approvalClass(ch.file, before, after, level, ch.record === true));
  if (e && writerOk(e, ch, ctx, classed)) return { verdict: "accepted", why: "journal" };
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
  if (ch.kind === "added") return same.some((o) => o.kind === "gone" && o.folderGone && movePair(o, ch, ctx));
  return false;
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
// → "undone" | "busy" | "again" | "failed"
function undo(ch, r, ctx) {
  const prev = globalThis[JOURNAL_WRITER];
  globalThis[JOURNAL_WRITER] = "after";
  try {
    return withLockFile(lockOf(ch.file), () => {
      const cur = readBytes(ch.file);
      const curD = cur === null ? null : stateDigest(ch.file, cur);
      if (curD !== (ch.kind === "gone" ? null : ch.after.d)) return "again";
      if (journalFor(ch.file, ctx.checkAt, new Map()).length) return "again";
      if (cur !== null) {
        const kept = ctx.keep(ch.file, cur, ch);
        if (!kept) return "failed"; // never undone without the bytes it replaces
        ch.kept = kept;
      }
      if (r.restore === null) { if (cur !== null) removeSpecFile(ch.file); } else writeFileAtomic(ch.file, r.restore);
      return "undone";
    }, { waitMs: AFTER_LOCK_WAIT_MS, onBusy: () => "busy", onRefused: () => "failed" });
  } catch {
    return "failed";
  } finally {
    globalThis[JOURNAL_WRITER] = prev;
  }
}

// ---- the check -------------------------------------------------------------------------------------------------------------------
// input (hooks/after-hook.js): { session, id, t (the snapshot's ms), projects: [{ dir, level (1 ask · 2 deny), changes: [{ file, kind
// "changed" | "added" | "gone", before: { d, b } | null, after: { d } | null, git: "accepted" | "moved" | null }] }], asked: null | {
// dirs, all }, overlaps: [{ dirs, all }], blob(b) → Buffer | null, keep(file, buf, change) → the kept copy's path | null, win }
// → { items: [{ file, rel, project, kind, verdict: "accepted" | "undone" | "reported", why, kept? }], block, reason, userNote }
function afterCheck(input) {
  const ctx = { session: String(input.session || ""), t: Number(input.t) || 0, checkAt: Date.now(), memo: new Map(), asked: input.asked || null,
    overlaps: Array.isArray(input.overlaps) ? input.overlaps : [], blob: input.blob, keep: input.keep };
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
        const done = undo(ch, j, ctx);
        if (done === "undone") { item.verdict = "undone"; item.kept = ch.kept || null; } else { item.verdict = "reported"; item.why = done; }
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
  const line = (x) => (x.verdict === "undone" ? (x.kind === "added" ? A.line.removed(x.rel) : x.kind === "gone" ? A.line.back(x.rel) : A.line.undone(x.rel)) : A.line[x.why] ? A.line[x.why](x.rel) : A.line.failed(x.rel));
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
