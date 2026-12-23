"use strict";

/**
 * dev-spec-driven engine — paths, files, the read cache and the locks.
 * Project and .specs/ paths, create-only and atomic writes, JSON reads, the per-call read cache (withReadCache: one
 * read per file per engine call — the engine's writers keep it true), path containment (drive roots, 8.3 names,
 * junctions, network paths), and the cross-process locks: the feature lock, the roadmap lock, folder moves under the
 * lock and the .specs/.gitignore lock lines (the mutual-exclusion rules: docs/maintainers/conventions.md → Conventions &
 * gotchas).
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const path = require("path");
const i18n = require("../i18n.js");
const { CTX } = require("./ctx.js"); // the shared per-call state (mutated in place)
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let errs, existingFeature, featureLang, projectLang, roadmapPath;
function __link(E) { ({ errs, existingFeature, featureLang, projectLang, roadmapPath } = E); }

// ---------------------------------------------------------------------------
// Paths & small fs helpers
// ---------------------------------------------------------------------------

// The project folder every surface works in (the CLI, the MCP server, the eval harness, the MCP resources): the explicit
// argument (CLI --project, a tool's projectDir) > SPEC_PROJECT_DIR > CLAUDE_PROJECT_DIR > the nearest folder at or above the
// working folder that holds a dev-spec .specs/ (nearestProject — run from a subfolder, a command used to start a SECOND,
// nested .specs/ there) > the working folder itself (a project not set up yet: init creates it there).
// The project probe (mcp/lib/probe.js — the one dev-spec project rule every surface reads, and its readings of a folder value).
const PROBE = require("../probe.js");
// unexpandedVar: a value holding a variable left unexpanded — any "${", a leading $NAME, a %NAME% — is unusable and falls
// through (a SPEC_PROJECT_DIR of "${CLAUDE_PROJECT_DIR}/", "$CLAUDE_PROJECT_DIR" or "%CLAUDE_PROJECT_DIR%" created that
// literal folder; only a whole "${VAR}" was caught). expandHome: a leading ~ (alone, ~/ or ~ and a backslash) is the home folder —
// PowerShell 5.1 hands a native command its ~ as typed, and an MCP client's argument or JSON config is never expanded: --project
// ~/zz / projectDir "~/zz" made a folder literally named "~" in the working folder. ~user stays as written (no user database
// lookup). isNetworkPath: a network path — UNC `\\host\share`, `//host/share`, `\\?\UNC\host\share`, `\\.\UNC\…` — opens an SMB /
// WebDAV connection to whatever host it names and blocks the engine until an unreachable host times out; a device path
// (`\\.\pipe\…`) is no project folder either, `\\?\C:\…` and WSL's hosts are local (the cases and why: probe.js isNetwork). The MCP
// server refuses such a projectDir before any fs call; the status line and the hooks skip such a candidate folder. All three are
// the probe's — cli/completion.js and the hooks read the same functions. notProjectFolder (1.45.1, the probe's too): a filesystem
// root, the home folder or the OS's own folder — never the MCP server's default project when its host named none.
const { unexpandedVar, expandHome, isNetwork: isNetworkPath, notProjectFolder } = PROBE;
// THE resolver is the probe's (1.30.1: the CLI resolves its project before — and, for a usage error, without — the engine), read here
// through the engine's view of the disk (PROBE_IO).
function resolveProjectDir(arg) {
  return PROBE.resolveProjectDir(arg, { io: PROBE_IO });
}
// The probe's rule through the engine's view of the disk: a dry run's folders and files seen as made (the sink, safeReaddir).
// doctor.js isDevSpecDir reads the rule with it. NOT the read gate (1.41.1): which folder IS the project is ONE answer for the engine,
// the hooks, the status line and the completion (probe.js reads the disk itself) — a marker behind a link counts there as here; the
// spec text behind it is still never read. (folders reads .specs/ itself, which the gate never blocks.)
const PROBE_IO = {
  isDir: (p) => { if (CTX.DRY_RUN) { const e = dryEntry(p); if (e) return !!e.dir; } return statIsDir(p); },
  exists: (p) => fs.existsSync(p), head: (p) => headOf(p, 4000) || "", folders: (p) => safeReaddir(p),
};
// The nearest folder at or above `start` that holds a dev-spec .specs/ (the probe's rule: roadmap.json, steering/, a generated
// ROADMAP.md or a feature folder with its .state.json or classification.md) — `start` itself also with any .specs/ folder (one made
// by hand before init) — or null, at most PROBE.PROJECT_MAX_UP levels up. A network path is never walked (no stat goes up a share).
function nearestProject(start) {
  return PROBE.nearestProject(start, { io: PROBE_IO });
}

function specsRoot(projectDir) {
  // Always use `.specs/` at the project root.
  const root = path.join(projectDir, ".specs");
  // The project this engine call works in: its .specs/templates/ join the placeholder corpus (projectTemplateSets) — and (1.41.1
  // fix round 1) its folder is where the read / write gates stand: their root is THIS project's .specs/ (gateRootOf), never a folder
  // merely named .specs above it or below it.
  if (CTX.READ_CACHE) {
    CTX.TEMPLATE_SCOPE_ROOT = root;
    if (!CTX.GATE_BASES) CTX.GATE_BASES = new Set();
    CTX.GATE_BASES.add(path.resolve(String(projectDir)));
  }
  return root;
}

// Every writer below goes through the write gate first (specsWriteGate, below): a folder or file under .specs/ is
// never created or written through a link, nor over a path of the other kind.
function ensureDir(p) {
  specsWriteGate(p, { dir: true });
  if (CTX.DRY_RUN) { dryPut(p, null, true); return; } // a dry run records the folder, creates nothing
  mkdirp(p);
}

// ---------------------------------------------------------------------------
// the DRY-RUN sink (spec_import {dryRun}). withDryRun(fn) runs fn with every write primitive of this module —
// writeFileAtomic, writeIfAbsent, ensureDir, specWrite, removeSpecFile — recording what it WOULD write in CTX.DRY_RUN instead
// of touching the disk, and every reader of this module — readRaw (readIfExists, readJson), existsRaw (existsCached),
// readDirCached, safeReaddir, isDirSafe — seeing those writes over the disk: the operation runs its whole pipeline (the gate's
// refusals included, which still read the disk) and reads back what it "wrote". No lock is taken (withLockFile runs fn
// straight) and .specs/.gitignore is not touched (ensureLockIgnore). Since no module outside this one writes with a raw fs call
// (the write gate's source guard), nothing reaches the disk BY CONSTRUCTION. → { value: fn's result, writes: [{ file, text,
// dir? }] in the order each was first written, with its last text (text null: removed; dir: a folder) }. Nested: the inner
// call shares the outer sink. (A folder move or a link's removal has no record: inside a dry run it throws — dryRunRefused.)
function withDryRun(fn) {
  if (CTX.DRY_RUN) return { value: fn(), writes: dryWrites(CTX.DRY_RUN) };
  const sink = { files: new Map(), children: new Map() };
  CTX.DRY_RUN = sink;
  try {
    const value = fn();
    return { value, writes: dryWrites(sink) };
  } finally {
    CTX.DRY_RUN = null;
  }
}
const isDryRun = () => !!CTX.DRY_RUN;
// The folder-level writes (a move, a link's removal) have no record in the sink: inside a dry run they are a bug, never a write.
function dryRunRefused(what) {
  if (CTX.DRY_RUN) throw Object.assign(new Error("dry run: " + what + " is not recorded"), { code: "EDRYRUN" });
}
const dryWrites = (sink) => [...sink.files.values()].map((e) => (e.dir ? { file: e.file, text: null, dir: true } : { file: e.file, text: e.text }));
// Records `file` (its text — a Buffer is decoded; null: removed — or a folder) and the folders above it, each in its parent's
// listing (readDirCached / safeReaddir merge them).
function dryPut(file, content, dir) {
  const sink = CTX.DRY_RUN;
  const abs = path.resolve(String(file));
  const k = readCacheKey(abs);
  const prev = sink.files.get(k);
  if (dir) { if (!prev || prev.text === null) sink.files.set(k, { file: abs, text: null, dir: true }); }
  else sink.files.set(k, { file: abs, text: content == null ? null : Buffer.isBuffer(content) ? decodeText(content) : String(content) }); // in its FIRST write's place
  forgetCached(abs, { dir: !!dir });
  let cur = abs;
  for (;;) {
    const up = path.dirname(cur);
    if (up === cur) break;
    const uk = readCacheKey(up);
    if (!sink.children.has(uk)) sink.children.set(uk, new Map());
    const kids = sink.children.get(uk);
    const known = kids.has(path.basename(cur));
    kids.set(path.basename(cur), cur === abs && !dir ? (content == null ? null : "file") : "dir");
    if (known && cur !== abs) break; // the folders above were recorded with it
    cur = up;
  }
}
// The sink's answer for p: { text } (a file it wrote — text null when it removed it), { dir: true }, or null (ask the disk).
function dryEntry(p) {
  const sink = CTX.DRY_RUN;
  const k = readCacheKey(p);
  const e = sink.files.get(k);
  if (e) return e.dir ? { dir: true } : { text: e.text };
  return sink.children.has(k) ? { dir: true } : null;
}
// A folder listing (Dirent-like entries, sorted by name) with the sink's files and folders merged in.
function dryListing(d, entries) {
  const kids = CTX.DRY_RUN.children.get(readCacheKey(d));
  if (!kids) return entries;
  const fold = FOLD_CASE ? (s) => s.toLowerCase() : (s) => s;
  const byName = new Map((entries || []).map((e) => [fold(e.name), e]));
  for (const [name, kind] of kids) {
    if (kind === null) { byName.delete(fold(name)); continue; }
    if (byName.has(fold(name))) continue;
    byName.set(fold(name), { name, isFile: () => kind === "file", isDirectory: () => kind === "dir", isSymbolicLink: () => false });
  }
  return [...byName.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
// The folders up to p, once the caller's gate has passed (it checked every folder on the way).
function mkdirp(p) {
  forgetCached(p, { dir: true });
  fs.mkdirSync(p, { recursive: true });
}

function writeIfAbsent(file, content) {
  specsWriteGate(file, { createOnly: true }); // the file itself may be a link: the "wx" create below never writes through it
  if (CTX.DRY_RUN) { // create-only in the sink too — a file there (on the disk or written earlier in the dry run) stays
    const e = dryEntry(file);
    if (e ? e.dir || e.text !== null : fs.existsSync(file)) return false;
    dryPut(file, content);
    return true;
  }
  forgetCached(file);
  mkdirp(path.dirname(file));
  journalWrite(file, () => [{ h: PROBE.stateDigest(file, toBuf(content)) }]); // (1.54) an entry no file matches when it exists (see journalWrite)
  try {
    fs.writeFileSync(file, content, { encoding: "utf8", flag: "wx" }); // atomic "create only" — never clobbers
    return true;
  } catch (e) {
    if (e.code === "EEXIST") return false;
    throw e;
  }
}

// Replace a file without a torn intermediate state: a concurrent reader (hook + MCP tool) sees the old
// content or the new one, never an empty/half-written file.
// The temp file NEVER outlives the call: when the rename and the plain-write fallback both fail (a read-only or
// locked target on Windows, a folder where the file should be) the error is thrown with the temp file already
// removed — the best-effort roadmap/catalog refreshes and the hook swallow it, and they used to leave one
// full-size `<file>.<pid>.<ts>.tmp` in the committed .specs/ per call. On Windows a brief lock (a scanner, an
// indexer, a preview pane) is retried first.
// atomic, durable, and never torn in place:
//   - the temp file is created exclusively ("wx": never written through a link planted at its name), written whole and fsynced
//     BEFORE the rename (without it a crash right after the rename could leave the new name with no data — the rename's metadata
//     may reach the disk first); after the rename the folder is fsynced where the platform can (POSIX; Windows can't open a
//     folder for it — skipped; a file system that refuses it, ignored);
//   - a rename Windows refuses (EPERM / EACCES / EBUSY — an antivirus scan, the indexer, a preview pane holding the file) is retried
//     with backoff, ~1.6 s in all (it was ~60 ms) — never for a read-only target, which no wait fixes;
//   - when it still fails, the write is REFUSED: the error is thrown with the temp file removed and the previous content
//     untouched. The plain in-place write it fell back on truncated the file first (a crash, a full disk or a concurrent reader
//     then met it empty or half written) and followed a link the write gate had checked a moment before.
const RENAME_RETRY_MS = [5, 15, 40, 100, 200, 400, 800];
const RENAME_RETRY_CODES = new Set(["EPERM", "EACCES", "EBUSY"]);
const FSYNC_UNSUPPORTED = new Set(["EINVAL", "ENOTSUP", "EPERM", "EISDIR", "EBADF"]); // a file system that can't sync: best effort
const readOnlyTarget = (file) => { try { return (fs.statSync(file).mode & 0o200) === 0; } catch { return false; } };
function fsyncDir(dir) {
  if (process.platform === "win32") return;
  let fd = null;
  try { fd = fs.openSync(dir, "r"); fs.fsyncSync(fd); } catch { /* a folder that can't be synced: the rename stands */ } finally {
    if (fd != null) try { fs.closeSync(fd); } catch { /* ignore */ }
  }
}
function writeFileAtomic(file, content) {
  if (!existsRaw(file)) { const a = changeAlias(file); if (a) file = a; } // a change's tasks.md / requirements.md is its change.md
  specsWriteGate(file); // never through a link (a linked folder on the way, or the file itself), never over a folder
  if (CTX.DRY_RUN) { dryPut(file, content); return; } // recorded, not written
  forgetCached(file);
  mkdirp(path.dirname(file));
  const data = toBuf(content);
  journalWrite(file, () => [{ h: PROBE.stateDigest(file, data) }]); // (1.54) before the write: the after-check's journal
  const tmp = file + "." + process.pid + "." + Date.now() + ".tmp";
  let created = false, moved = false;
  try {
    const fd = fs.openSync(tmp, "wx");
    created = true;
    try {
      for (let off = 0; off < data.length;) off += fs.writeSync(fd, data, off, data.length - off);
      try { fs.fsyncSync(fd); } catch (e) { if (!FSYNC_UNSUPPORTED.has(e.code)) throw e; }
    } finally { fs.closeSync(fd); }
    for (let attempt = 0; ; attempt++) {
      try {
        fs.renameSync(tmp, file);
        moved = true;
        break;
      } catch (e) {
        // refused — the previous content stays as it was (never a truncating in-place write)
        if (process.platform !== "win32" || attempt >= RENAME_RETRY_MS.length || !RENAME_RETRY_CODES.has(e.code) || readOnlyTarget(file)) throw e;
        sleepSync(RENAME_RETRY_MS[attempt]);
      }
    }
  } finally {
    if (created && !moved) try { fs.unlinkSync(tmp); } catch { /* already gone */ }
  }
  fsyncDir(path.dirname(file));
}
// THE write call for an engine module writing a spec file by any other means than writeFileAtomic /
// writeIfAbsent / ensureDir: no module outside this one touches the disk with fs.writeFileSync / appendFileSync / renameSync /
// mkdirSync (mcp/tests/16-conventions.js guards it). opts.append: append `text` (a log line, the lock lines of .specs/.gitignore)
// — the target is never a link (the gate lstats it; O_NOFOLLOW where the platform has it), created when absent, its folder must
// exist; opts.createOnly: writeIfAbsent (→ true when written); else the atomic replace. The in-place fs.writeFileSync of the
// derived files (a task brief, a merge summary) followed a committed `.execution/merge-summary.md -> ~/.bashrc`.
function specWrite(file, text, opts = {}) {
  if (opts.createOnly) return writeIfAbsent(file, text);
  if (!opts.append) return writeFileAtomic(file, text);
  specsWriteGate(file);
  if (CTX.DRY_RUN) { dryPut(file, (readRaw(file) || "") + String(text)); return true; } // the appended text, recorded
  forgetCached(file);
  journalWrite(file, () => PROBE.logLines(String(text)).map((l) => ({ a: PROBE.lineDigest(l) }))); // (1.54) each appended line
  const C = fs.constants;
  const fd = fs.openSync(file, C.O_WRONLY | C.O_APPEND | C.O_CREAT | (C.O_NOFOLLOW || 0), 0o666);
  try {
    const buf = Buffer.from(String(text), "utf8");
    for (let off = 0; off < buf.length;) off += fs.writeSync(fd, buf, off, buf.length - off);
  } finally {
    try { fs.closeSync(fd); } catch { /* ignore */ }
  }
  return true;
}

// a file under .specs/ removed (the roadmap's stale stamp): never through a linked folder on the way (the gate);
// a link AT the path is removed as the link (unlink never follows). → true when removed, false when it wasn't there.
function removeSpecFile(file) {
  specsWriteGate(file);
  if (CTX.DRY_RUN) { const had = existsRaw(file); dryPut(file, null); return had; } // recorded as removed
  forgetCached(file);
  journalWrite(file, () => [{ h: null }]); // (1.54)
  try {
    fs.unlinkSync(file);
    return true;
  } catch (e) {
    if (e.code === "ENOENT") return false;
    throw e;
  }
}
// a folder under .specs/ removed when it is EMPTY (the ADR export's emptied feature folders): through the gate (never a
// link on the way, never the folder itself a link — rmdir would drop a Windows junction); one still holding anything stays. →
// true when removed, false otherwise (absent, not empty, refused).
function removeEmptySpecDir(dir) {
  try { specsWriteGate(dir, { dir: true }); } catch { return false; }
  dryRunRefused("removing a folder"); // the dry-run sink records no folder removal: never touch the disk in a dry run
  forgetCached(dir, { dir: true });
  try {
    fs.rmdirSync(dir);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// The write journal (1.54 — the after-check, hooks/after-hook.js). Each write this module makes to a guarded file (probe.js guardedFileOf:
// roadmap.json, a .state.json, an observed log, guardian.cjs — the guards' record too) is journaled BEFORE it is made: an after-check
// racing an engine write (the observe hook's async append, the MCP server in the same batch) never meets one the journal doesn't hold.
// One line per entry, { p: probe.js fileKey, h: stateDigest of the new content | null (gone) — or a: an appended line's lineDigest —, t },
// in the journal beside the file (probe.js journalPathOf: <the nearest .specs>/.execution/writes.jsonl; .execution/ ignores itself),
// rotated past JOURNAL_MAX bytes to writes.old.jsonl. A write that then fails leaves an entry no file matches: harmless for a state
// file (nothing matches it); an appended line that never landed is read as taken out (a stated false report, 1.55). Best effort: a
// journal that can't be written (a read-only folder, a link on the way — the gate) never fails the write — the after-check then reads
// that change as not the engine's (it undoes it, keeping the bytes, and says so). Never in a dry run. entries(): built only for a
// guarded file (no digest on any other write). Each entry also says who wrote it: w — the process's surface, set on globalThis under
// JOURNAL_WRITER by the process itself ("mcp" mcp/server.js, "cli" cli/main.js, "hook" hooks/hook-utils.js, "after" the after-check's
// restore; "lib" a script that required the engine and set none — a process setting, never an environment variable a child inherits) —
// and c — the Claude Code session whose shell ran it (CLAUDECODE=1: CLAUDE_CODE_SESSION_ID, "?" without one): an approval-class change
// a CLI or a script made inside the call's own session is the call's own, journaled or not (engine/after.js). A whole-file entry (h) also
// says what it replaced — r: the digest of the file as it is just before the write (null: absent; "?": there, unreadable) — so the
// after-check accepts a change only along a chain of journaled writes from what it saw before the call: a CLI write that carries an
// unjournaled edit it read is no link of it.
const JOURNAL_WRITER = Symbol.for("dev-spec-driven.journalWriter");
function journalPrior(file) {
  let st;
  try { st = fs.lstatSync(file); } catch (e) { return e && (e.code === "ENOENT" || e.code === "ENOTDIR") ? null : "?"; }
  if (!st.isFile()) return null; // a link, a folder: what the after-check's walk reads as no file
  const buf = readBytes(file);
  return buf ? PROBE.stateDigest(file, buf) : "?";
}
function journalWrite(file, entries) {
  if (CTX.DRY_RUN) return;
  let j;
  try { j = PROBE.journalPathOf(file); } catch { return; }
  if (!j) return;
  try {
    const p = PROBE.fileKey(file), t = Date.now(), w = typeof globalThis[JOURNAL_WRITER] === "string" ? globalThis[JOURNAL_WRITER] : "lib";
    const c = process.env.CLAUDECODE === "1" ? String(process.env.CLAUDE_CODE_SESSION_ID || "").trim() || "?" : null;
    const list = entries();
    const whole = (e) => Object.prototype.hasOwnProperty.call(e, "h");
    const r = list.some(whole) ? journalPrior(file) : undefined;
    const text = list.map((e) => JSON.stringify(Object.assign({ p }, e, whole(e) ? { r } : {}, { t, w }, c ? { c } : {})) + "\n").join("");
    if (!text) return;
    const ex = path.dirname(j);
    ensureDir(ex);
    writeIfAbsent(path.join(ex, ".gitignore"), "*\n"); // (no guarded file: never journaled itself)
    specsWriteGate(j);
    let st = null;
    try { st = fs.lstatSync(j); } catch { st = null; }
    if (st && st.isFile() && st.size > PROBE.JOURNAL_MAX) rotateJournal(j, path.join(ex, PROBE.JOURNAL_OLD));
    const C = fs.constants;
    // (1.55) never an open that waits: a FIFO planted at the journal's path (no reader) fails at once (O_NONBLOCK), and a special file
    // that opens is no journal — nothing written
    const fd = fs.openSync(j, C.O_WRONLY | C.O_APPEND | C.O_CREAT | (C.O_NOFOLLOW || 0) | (C.O_NONBLOCK || 0), 0o666);
    try {
      if (!fs.fstatSync(fd).isFile()) return;
      const buf = Buffer.from(text, "utf8");
      for (let off = 0; off < buf.length;) off += fs.writeSync(fd, buf, off, buf.length - off);
    } finally {
      try { fs.closeSync(fd); } catch { /* closed */ }
    }
  } catch { /* best effort: never fails the write */ }
}
// The journal past its bound moved aside (both are read). (1.57) One process at a time, its size asked again under the lock: two that rotated
// at once moved the second's few new lines over the half the first had just put aside — writes the after-check then took for an agent's.
// Never waited for (busy: another is rotating it — this write goes on, into whichever is there).
function rotateJournal(j, old) {
  withLockFile(logLockOf(j), () => {
    let st = null;
    try { st = fs.lstatSync(j); } catch { st = null; }
    if (st && st.isFile() && st.size > PROBE.JOURNAL_MAX) fs.renameSync(j, old);
  }, { waitMs: 0, onBusy: () => undefined, onRefused: () => undefined, forget: () => undefined });
}
// git's merge driver (`dev-spec merge-state`): the CLI writes its merge into git's temp file, and git then writes the work tree's file at
// <path> — journaled there, as the driver's ("driver": the after-check accepts it only while git is at work in that repository).
function journalMergedState(file, text) {
  const prev = globalThis[JOURNAL_WRITER];
  globalThis[JOURNAL_WRITER] = "driver";
  try { journalWrite(file, () => [{ h: PROBE.stateDigest(file, toBuf(text)) }]); } finally { globalThis[JOURNAL_WRITER] = prev; }
}
const toBuf = (content) => (Buffer.isBuffer(content) ? content : ArrayBuffer.isView(content) ? Buffer.from(content.buffer, content.byteOffset, content.byteLength)
  : Buffer.from(String(content), "utf8"));
// The guarded files a folder move takes along — the ones the after-check reads (a feature's .state.json and observed log) — each
// journaled gone at `from` and with its content at `to`, before the move, each entry naming the other end (m: its key — the after-check
// pairs the two by it). A folder whose entries can't be read: none. A move into a `.`-named folder (remove's tombstone, deleted next) is
// no place a feature is read from — neither by the engine's listings nor by the after-check's walk: journaled as the removal it is.
function journalMove(from, to) {
  const done = []; // (1.55) what it journaled at `from`, for journalVoid: [{ a: the file, v: the other end's key | true (a removal) }]
  if (CTX.DRY_RUN) return done;
  const gone = path.basename(to).startsWith(".");
  for (const rel of [".state.json", path.join(".execution", "observed.jsonl")]) {
    let buf = null;
    try { if (fs.lstatSync(path.join(from, rel)).isFile()) buf = fs.readFileSync(path.join(from, rel)); } catch { buf = null; }
    if (buf === null) continue;
    const a = path.join(from, rel), b = path.join(to, rel);
    if (gone) { journalWrite(a, () => [{ h: null }]); done.push({ a, v: true }); continue; }
    let ka, kb;
    try { ka = PROBE.fileKey(a); kb = PROBE.fileKey(b); } catch { ka = kb = undefined; } // (no key: the ends unpaired — each judged alone)
    journalWrite(a, () => [{ h: null, m: kb }]);
    journalWrite(b, () => [{ h: PROBE.stateDigest(b, buf), m: ka }]);
    if (typeof kb === "string") done.push({ a, v: kb });
  }
  return done;
}
// (1.55) A folder move journalMove journaled and renameDirSync then could not make (the folder busy past its retries, or any other refusal:
// a rename is whole or nothing): each file it named is journaled again at `from` as void — { v: the key it was to move to, or true for a
// removal (remove's tombstone) } — and engine/after.js's replay takes it back to its place. Best effort, as every journal write.
function journalVoid(done) {
  for (const x of done) journalWrite(x.a, () => [{ v: x.v }]);
}

// Synchronous sleep (the engine is synchronous end to end): blocks this thread only, no busy loop.
const SLEEP_CELL = new Int32Array(new SharedArrayBuffer(4));
function sleepSync(ms) {
  Atomics.wait(SLEEP_CELL, 0, 0, ms);
}

// Cross-process lock for a feature's read-modify-write. Two MCP servers (two editors on one repo) or an MCP server
// and `dev-spec done` completing tasks of the same feature at the same moment each read tasks.md + .state.json,
// changed their copy and wrote the whole file back — the last writer won, so a tick or an evidence record was
// silently lost while both calls answered ok. The mutators of a feature (featureLocked — spec_create re-run on an existing
// feature included — and the folder moves, withMoveLock) now hold
// `.specs/<feature>/.lock` (created with O_EXCL) for the whole read → check → write, and waiters retry for up to
// LOCK_WAIT_MS before answering a localized "busy" error. A lock left by a crashed process is reclaimed: its pid is
// gone (same host), or it is older than LOCK_STALE_MS (LOCK_MAX_HOLD_MS while its holder still runs). Re-entrant in
// one process. Where the lock can't be created at all (a read-only folder) the operation runs unlocked, as before.
// Every acquisition writes a random `token` into the lock's note: a stale lock is removed only while the file there is
// still the one judged stale (reclaimStaleLock), and a holder removes only the lock carrying its own token (releaseLock).
// Both used to unlink whatever sat at the path: a waiter whose stale verdict came from a lock released a moment earlier
// (a failed stat read as "stale", or a pid probe answering ESRCH for the holder that had just finished) deleted the NEXT
// holder's fresh lock, two processes ran the read-modify-write at once, and ticks / evidence / backlog items were lost
// while every call answered ok.
const LOCK_FILE = ".lock";
const LOCK_WAIT_MS = 10000;
const LOCK_STALE_MS = 2 * 60 * 1000;
const LOCK_MAX_HOLD_MS = 10 * 60 * 1000;
const LOCK_RECLAIM_SUFFIX = ".reclaim"; // `<lock>.reclaim`: held (O_EXCL) for the few microseconds of one reclaim
const LOCK_RECLAIM_STALE_MS = 30 * 1000; // a reclaim guard this old was left by a process that died holding it
// A lock with no readable note (empty, or not JSON) this old is stale: the note is written into place with the lock
// (acquireLockFile), so only a process killed inside the O_EXCL fallback's microsecond window, or a foreign file, leaves one
// — it used to block the feature for LOCK_STALE_MS.
const LOCK_NOTELESS_STALE_MS = 5 * 1000;
// A lock taken while this process already holds another (a folder move's roadmap lock inside its feature lock) waits only
// for what is left of the outer acquisition's budget — at least this much — never a second full DEV_SPEC_LOCK_WAIT_MS.
const LOCK_NESTED_MIN_MS = 500;
let LOCK_DEADLINE = null; // the acquisition deadline of the outermost lock this process is inside (null: none)
const HELD_LOCKS = new Map(); // lock key → this process's acquisition { token, ino, mtimeMs } (re-entrant, and what release checks)
const PROCESS_START_MS = Date.now() - process.uptime() * 1000; // when this process started (staleLock: a lock older than it isn't its own)
// The lock file as it is now: its note (raw text, null when it can't be read — a directory, a file being deleted) and
// the stat that identifies it. null: gone, or it changed while being read (the caller just retries).
function lockSnapshot(lock) {
  let st, raw = null, st2;
  try { st = fs.statSync(lock); } catch { return null; }
  try { raw = fs.readFileSync(lock, "utf8"); } catch { /* a directory, being deleted, not ours */ }
  try { st2 = fs.statSync(lock); } catch { return null; }
  if (st2.ino !== st.ino || st2.mtimeMs !== st.mtimeMs || st2.size !== st.size) return null; // replaced / rewritten meanwhile
  return { raw, ino: st.ino, mtimeMs: st.mtimeMs, size: st.size };
}
const sameLockSnapshot = (a, b) => !!a && !!b && a.raw === b.raw && a.ino === b.ino && a.mtimeMs === b.mtimeMs && a.size === b.size;
// → the snapshot of a lock judged stale, or null: held by a live process, still being written — or gone / unreadable
// meanwhile, which is never "stale" (the lock was just released, or Windows is still deleting it): the caller retries
// the create instead of unlinking a path another process may have locked in between.
function staleLock(lock) {
  const snap = lockSnapshot(lock);
  if (!snap) return null;
  // the age of a lock dated in the FUTURE (another machine's clock on a shared folder, a copied file) counts as well — it
  // never aged, and blocked the feature until the clock caught up (a day ahead: a day). Symmetric with a clock that is behind.
  const age = Math.abs(Date.now() - snap.mtimeMs);
  let info = null;
  try { info = JSON.parse(snap.raw); } catch { /* being written, or not ours */ }
  let stale = age > LOCK_STALE_MS || (!isObj(info) && snap.raw != null && age > LOCK_NOTELESS_STALE_MS);
  // a note naming THIS process (this host, this pid) on a lock written BEFORE this process started was left by an earlier
  // process that had the same pid — a recycled pid, a container's pid 1 with a fixed hostname: its holder is gone (it waited
  // LOCK_STALE_MS). One written since may be another engine instance or worker thread of this very process: respected, as before.
  if (isObj(info) && info.host === require("os").hostname() && info.pid === process.pid && snap.mtimeMs < PROCESS_START_MS - 1000) stale = true;
  if (isObj(info) && info.host === require("os").hostname() && Number.isSafeInteger(info.pid) && info.pid > 0 && info.pid !== process.pid) {
    try {
      process.kill(info.pid, 0); // signal 0: an existence probe, nothing is sent
      stale = age > LOCK_MAX_HOLD_MS;
    } catch (e) {
      if (e.code === "ESRCH") stale = true; // its holder is gone (this very note: reclaimStaleLock re-checks it)
    }
  }
  return stale ? snap : null;
}
// Remove the stale lock `snap` describes — atomically with respect to every other waiter: under `<lock>.reclaim` (O_EXCL),
// and only while the file at the path is still that same lock (note + stat). → "removed" (retry the create at once) |
// "changed" (another process took it over or reclaimed it first) | "busy" (another waiter is reclaiming it) | "failed"
// (it can't be removed: a handle without delete sharing, a read-only folder, a directory named .lock) — all but
// "removed" wait like a held lock, so an undeletable one ends in the busy answer at the deadline, never a spin.
function reclaimStaleLock(lock, snap) {
  const guard = lock + LOCK_RECLAIM_SUFFIX;
  let gfd;
  try {
    gfd = fs.openSync(guard, "wx");
  } catch (e) {
    if (e.code !== "EEXIST") return "failed";
    // A guard is held for microseconds: an old one was left by a process that died holding it — cleared for the next try.
    try { if (Date.now() - fs.statSync(guard).mtimeMs > LOCK_RECLAIM_STALE_MS) fs.unlinkSync(guard); } catch { /* gone, or not removable */ }
    return "busy";
  }
  try {
    try { fs.closeSync(gfd); } catch { /* ignore */ }
    if (!sameLockSnapshot(lockSnapshot(lock), snap)) return "changed";
    try { fs.unlinkSync(lock); return "removed"; } catch { return "failed"; }
  } finally {
    try { fs.unlinkSync(guard); } catch { /* ignore */ }
  }
}
// Remove `lock` only when it is this acquisition's own (`mine`: its note's token — or, when the note could not be
// written, the file's identity): one taken over meanwhile (reclaimed after LOCK_MAX_HOLD_MS, or created at a folder's
// old path after the folder moved) belongs to its new holder.
function releaseLock(lock, mine) {
  if (!mine) return;
  const now = lockSnapshot(lock);
  if (!now) return;
  let info = null;
  try { info = JSON.parse(now.raw); } catch { /* no note */ }
  const own = mine.token ? isObj(info) && info.token === mine.token : now.size === 0 && now.ino === mine.ino && now.mtimeMs === mine.mtimeMs;
  if (own) try { fs.unlinkSync(lock); } catch { /* ignore */ }
}
// → fn()'s result, or opts.onBusy({ stuck }) when the lock stayed held for opts.waitMs (default: DEV_SPEC_LOCK_WAIT_MS from
// the environment when it is an integer ≥ 0 — a slow network file system may want more — else LOCK_WAIT_MS). `stuck`:
// the lock was stale but could not be removed (the busy error then says so — delete it by hand).
function lockWaitMs() {
  const v = String(process.env.DEV_SPEC_LOCK_WAIT_MS || "").trim();
  return /^\d{1,7}$/.test(v) ? Number(v) : LOCK_WAIT_MS;
}
function withFeatureLock(dir, fn, opts = {}) {
  return withLockFile(path.join(dir, LOCK_FILE), fn, opts);
}
// The lock itself, on any lock file (a feature's .lock, the project's .specs/.roadmap.lock).
function withLockFile(lock, fn, opts = {}) {
  const key = readCacheKey(lock);
  if (HELD_LOCKS.has(key)) return fn();
  // the lock is the first write into the folder: a feature folder (or _archive/<slug>/) that is a link is refused
  // HERE, once, before the lock exists and before fn writes anything (the lock, the ticks, approvals, briefs and decisions all
  // landed in the folder the link points at). → opts.onRefused(error) | the refusal result ({ ok: false, linked: true, error }).
  // (A path of the wrong kind is the lock's own business: a folder named .lock is a stale lock that can't be removed — busy, stuck.)
  const refused = lockGateError(lock);
  if (refused && refused.gate.kind === "link") return opts.onRefused ? opts.onRefused(refused) : gateRefusal(refused);
  if (CTX.DRY_RUN) return fn(); // a dry run writes nothing — no lock file either (its writes go to the sink)
  // before the lock exists: one left by a killed process is never committable (a lock in .execution/ — a log's — is ignored there: that
  // folder ignores itself, and logging a run writes nothing git tracks)
  if (path.basename(path.dirname(lock)) !== ".execution") ensureLockIgnore(specsDirOf(path.dirname(lock)));
  const waitMs = Number.isSafeInteger(opts.waitMs) && opts.waitMs >= 0 ? opts.waitMs : lockWaitMs();
  const now0 = Date.now();
  // Nested (this process already inside another lock): what is left of the outer acquisition's budget, at least
  // LOCK_NESTED_MIN_MS — the two waits together stay one budget (they could take twice DEV_SPEC_LOCK_WAIT_MS).
  const deadline = LOCK_DEADLINE == null ? now0 + waitMs : Math.min(now0 + waitMs, Math.max(LOCK_DEADLINE, now0 + Math.min(LOCK_NESTED_MIN_MS, waitMs)));
  // The note (and its token) is ready BEFORE the lock exists, so the lock is never there without it.
  const mine = { token: require("crypto").randomBytes(12).toString("hex"), ino: null, mtimeMs: null };
  const note = JSON.stringify({ pid: process.pid, host: require("os").hostname(), at: new Date().toISOString(), token: mine.token });
  let acquired = false;
  let delay = 5;
  let denied = 0; // consecutive refusals to create ANY file in the folder (acquireLockFile's readOnly): a read-only folder
  let stuck = false; // the last stale lock seen could not be removed
  while (!acquired) {
    try {
      acquired = acquireLockFile(lock, note, mine);
    } catch (e) {
      if (e.code === "EEXIST") {
        denied = 0;
        const snap = staleLock(lock);
        if (snap) {
          const r = reclaimStaleLock(lock, snap);
          if (r === "removed") { stuck = false; continue; } // retry the create at once
          stuck = r === "failed";
        } else stuck = false;
        // Otherwise it waits like a held lock — a stale lock that can't be removed included: the deadline and the sleep
        // below always run (a `continue` here spun at 100% CPU forever on an undeletable one, freezing the MCP server).
      } else if (e.readOnly && ++denied < 10) {
        /* the folder refused the note's temp file: maybe transient (a scanner) — retry below, then run unlocked */
      } else if (!e.readOnly && (e.code === "EPERM" || e.code === "EACCES" || e.code === "EBUSY")) {
        // the temp file was written, the lock itself refused — Windows answers that for a lock being deleted (another
        // holder's release, a scanner's open handle on it): a held lock, waited for until the deadline (busy). After 10 such answers
        // in a row it ran UNLOCKED, beside the next holder.
        denied = 0;
      } else {
        // No lock possible here (the folder vanished while we waited — removed / renamed / archived — or is read-only, or an
        // odd file system): run unlocked, as before, but on FRESH reads — the caller's pre-lock check ("the feature exists")
        // is stale once its folder moved, and a write from it recreated a zombie .specs/<old>/ (it now answers not-found).
        invalidateReadCache();
        return fn();
      }
      if (Date.now() >= deadline) return opts.onBusy ? opts.onBusy({ stuck }) : { ok: false, busy: true, ...(stuck ? { stuck: true } : {}) };
      sleepSync(delay);
      delay = Math.min(delay * 2, 50);
    }
  }
  HELD_LOCKS.set(key, mine);
  const outerDeadline = LOCK_DEADLINE;
  if (outerDeadline == null) LOCK_DEADLINE = deadline;
  try {
    // Anything read before the lock may predate another process's write: the whole read cache (a feature's files), or
    // only what opts.forget names (the roadmap lock: roadmap.json).
    if (typeof opts.forget === "function") opts.forget(); else invalidateReadCache();
    return fn();
  } finally {
    LOCK_DEADLINE = outerDeadline;
    HELD_LOCKS.delete(key);
    releaseLock(lock, mine); // only our own: after a folder move the old path is empty — or another process's lock
  }
}
// A feature's folder (a guarded file that is its .state.json or its observed log), or null — a project-level file.
function featureFolderOf(file) {
  const g = PROBE.guardedFileOf(file) || {};
  const abs = path.resolve(file);
  return g.setting === "state" ? path.dirname(abs) : g.setting === "observed" && g.feature ? path.dirname(path.dirname(abs)) : null;
}
// (1.57) The lock a log of .execution/ is appended to and trimmed under (evidence.js appendLog; the journal's rotation), and the after-check
// puts one back under, inside the feature's lock: its own, beside it — never the feature's, which a rename or a command's run holds for long.
const logLockOf = (file) => path.resolve(file) + ".lock";
// The engine lock a guarded file is written under (the after-check's undo): its feature folder's (a .state.json, a feature's observed log), else the .specs folder's roadmap lock (roadmap.json, the project's observed
// log, the launcher, the guards' record; dev-guardian's baseline: the project's). A folder that is gone, or holds no state: the .specs
// folder's.
function guardedLockOf(file) {
  const g = PROBE.guardedFileOf(file) || {};
  const abs = path.resolve(file);
  if (g.setting === "guardian-baseline") return path.join(path.dirname(path.dirname(abs)), ".specs", ROADMAP_LOCK_FILE);
  const folder = featureFolderOf(abs);
  // (1.55 review 2: whether a regular state is there, through the read gate — never its bytes: a padded state read whole for each undo)
  if (folder && readBytesFrom(path.join(folder, ".state.json"), Number.MAX_SAFE_INTEGER) !== null) return path.join(folder, LOCK_FILE);
  return path.join(specsAbove(abs) || path.dirname(abs), ROADMAP_LOCK_FILE);
}
const specsAbove = (abs) => { let d = path.dirname(abs); for (;;) { if (path.basename(d).toLowerCase() === ".specs") return d; const up = path.dirname(d); if (up === d) return null; d = up; } };
// The write gate on a lock file, with the lock file's own TRANSIENT refusals retried: on Windows a lock another holder is
// releasing sits "delete pending" for a moment, and lstat / realpath of it answer EPERM — the gate read that as "unreadable, maybe
// a link" and the waiter was refused (2 of 180 contended backlog adds failed with "…/.roadmap.lock: that file is a link"). Only a
// refusal naming the lock FILE itself is retried (a linked folder on the way is refused at once); a real link at the lock path
// lstats fine and is refused again on every try.
const LOCK_GATE_RETRY_MS = [2, 5, 10, 20, 40, 80];
function lockGateError(lock) {
  let e = specsGateError(lock);
  for (let i = 0; e && e.gate.kind === "link" && e.gate.file && i < LOCK_GATE_RETRY_MS.length; i++) {
    sleepSync(LOCK_GATE_RETRY_MS[i]);
    e = specsGateError(lock);
  }
  return e;
}
// Create `lock` holding `note` — atomically: the note goes to a temp file (named like writeFileAtomic's, so the maintained
// .specs/.gitignore covers it) that is hard-linked into place — linkSync fails with EEXIST exactly like an O_EXCL create —
// then the temp name is dropped. The lock is never there without its note: a process killed between the O_EXCL create and
// the note's write left an EMPTY lock that blocked the feature for LOCK_STALE_MS. Where hard links are unavailable (FAT, some
// network shares) → the O_EXCL create + write (staleLock treats a noteless lock older than LOCK_NOTELESS_STALE_MS as stale).
// → true, or throws what the create threw (EEXIST: held; ENOENT: no folder; EPERM/EACCES: being deleted, or read-only).
function acquireLockFile(lock, note, mine) {
  const tmp = lock + "." + process.pid + "." + Date.now() + "." + Math.floor(Math.random() * 1e6) + ".tmp";
  let linked = false;
  let tmpWritten = false;
  try {
    fs.writeFileSync(tmp, note, { encoding: "utf8", flag: "wx" });
    tmpWritten = true;
    fs.linkSync(tmp, lock);
    linked = true;
  } catch (e) {
    if (e.code === "EEXIST" || e.code === "ENOENT") throw e; // held (or a temp name taken: retried) / no folder: the caller decides
    // no file at all can be created here — a read-only folder (or file system): the caller runs unlocked, as before
    if (!tmpWritten && (e.code === "EACCES" || e.code === "EPERM" || e.code === "EROFS")) { e.readOnly = true; throw e; }
    // no hard links here: the O_EXCL create below throws the real reason (EEXIST held; EPERM / EACCES: a lock being deleted)
  } finally {
    try { fs.unlinkSync(tmp); } catch { /* never created */ }
  }
  if (linked) {
    try { const st = fs.statSync(lock); mine.ino = st.ino; mine.mtimeMs = st.mtimeMs; } catch { /* ignore */ }
    return true;
  }
  const fd = fs.openSync(lock, "wx");
  try {
    fs.writeSync(fd, note);
  } catch {
    mine.token = null; // the lock holds without its note: release recognises it by its identity instead
  }
  try { const st = fs.fstatSync(fd); mine.ino = st.ino; mine.mtimeMs = st.mtimeMs; } catch { /* ignore */ }
  try { fs.closeSync(fd); } catch { /* ignore */ }
  return true;
}
// A feature mutator (projectDir, name, …) run under that feature's lock; `when(args)` limits it to the calls that
// write (impact --reopen, finish --write, brief --write, metrics --write — a derived file written into the feature folder
// is a write too: resolved before a rename / archive / remove and written after it, it recreated a zombie .specs/<old>/).
// An unknown feature runs straight through: fn reports it (spec_create of a NEW feature too — there is no folder to lock
// yet; re-run on an existing one, it adds tracks like spec_add_track, locked).
function featureLocked(fn, when) {
  const run = function (projectDir, name) {
    const args = arguments;
    if (when && !when(args)) return fn.apply(this, args);
    const f = existingFeature(projectDir, isObj(name) ? name.name : name); // the options form: (projectDir, { name, … })
    // a folder that is a link (1.41.1: `feature-linked` for the readers) goes on to its lock — the write gate's refusal there, as ever
    if (!f.ok && !f.linked) return fn.apply(this, args);
    return withFeatureLock(f.dir, () => fn.apply(this, args), { onBusy: (b) => featureBusyResult(projectDir, f.slug, null, b),
      onRefused: (e) => gateRefusal(e, featureLangSafe(projectDir, f.slug)) }); // a linked feature folder: refused up front
  };
  Object.defineProperty(run, "name", { value: fn.name });
  return run;
}
// The localized busy answer; b.stuck (a stale lock that could not be removed) → says so and names the file to delete.
const featureBusyResult = (projectDir, slug, rel, b) => {
  const E = errs(projectDir, slug);
  return b && b.stuck ? { ok: false, busy: true, stuck: true, error: E.lockStuck(rel || `.specs/${slug}/${LOCK_FILE}`) }
    : { ok: false, busy: true, error: E.featureBusy(slug, rel) };
};
// A feature folder that moves or goes (rename / archive / restore / remove) under the lock its mutators hold: it waits for
// a running tick, approval or track change to finish (or answers busy) instead of moving the folder away mid-write — the
// writer's next write (writeFileAtomic → ensureDir) recreated a zombie .specs/<old>/ beside the moved spec, and progress
// and spec split between two folders. The lock file travels with the folder; `release(newDir)` drops it at the NEW place
// once the whole operation is done (left there, it kept the renamed / archived feature "busy" for as long as its holder
// ran). A folder is never moved while another process holds its lock.
function withMoveLock(projectDir, dir, slug, rel, fn) {
  const oldKey = readCacheKey(path.join(dir, LOCK_FILE));
  return withFeatureLock(dir, () => {
    const mine = HELD_LOCKS.get(oldKey); // undefined when no lock could be taken here (run unlocked): nothing to release
    let moved = null;
    try {
      // Held at its new place from the move on (re-entrant there too, like the old one).
      return fn((to) => { moved = to; if (mine) HELD_LOCKS.set(readCacheKey(path.join(to, LOCK_FILE)), mine); });
    } finally {
      if (moved) {
        HELD_LOCKS.delete(readCacheKey(path.join(moved, LOCK_FILE)));
        releaseLock(path.join(moved, LOCK_FILE), mine); // the lock this process carried there — only its own token
      }
    }
  }, { onBusy: (b) => featureBusyResult(projectDir, slug, rel, b), onRefused: (e) => gateRefusal(e, featureLangSafe(projectDir, slug)) });
}
// fs.renameSync of a folder, retried on Windows: a scanner, an indexer or a lock waiter reading a file inside answers
// EPERM / EACCES / EBUSY for a moment. The feature lock is already held, so it waits longer than a file's rename (~1.4 s —
// 60 ms answered a raw EPERM under contention); still refused → the caller's localized "folder in use" (moveDirOrBusy).
const DIR_RENAME_RETRY_MS = [10, 20, 40, 80, 120, 180, 250, 300, 400];
function renameDirSync(from, to) {
  dryRunRefused("a folder move");
  const journaled = journalMove(from, to); // (1.54) the guarded files it takes along
  for (let attempt = 0; ; attempt++) {
    try {
      return fs.renameSync(from, to);
    } catch (e) {
      if (process.platform !== "win32" || attempt >= DIR_RENAME_RETRY_MS.length || !RENAME_RETRY_CODES.has(e.code)) {
        journalVoid(journaled); // (1.55) never made: the journal says so
        throw e;
      }
      sleepSync(DIR_RENAME_RETRY_MS[attempt]);
    }
  }
}
// A folder entry that is a symbolic link / junction removed — the link alone, never what it points at (remove of a
// linked feature folder). unlink takes a link to a folder on every platform Node runs on (libuv removes a Windows junction /
// directory symlink as the reparse point it is); rmdir is the fallback where it answers EPERM / EISDIR.
function removeLinkEntry(p) {
  dryRunRefused("a link removal");
  if (!fs.lstatSync(p).isSymbolicLink()) throw Object.assign(new Error("not a link: " + p), { code: "ENOTLINK" });
  try { fs.unlinkSync(p); } catch (e) {
    if (e.code !== "EPERM" && e.code !== "EISDIR" && e.code !== "EACCES") throw e;
    fs.rmdirSync(p);
  }
}
// renameDirSync → null, or the localized "folder in use" result when the folder stayed locked by another program
// (EPERM / EACCES / EBUSY after the retries) — never a raw, untranslated EPERM. Anything else is thrown as before.
function moveDirOrBusy(projectDir, slug, from, to) {
  try {
    renameDirSync(from, to);
    return null;
  } catch (e) {
    if (!RENAME_RETRY_CODES.has(e.code)) throw e;
    const rel = path.relative(path.resolve(projectDir), from).split(path.sep).join("/");
    return { ok: false, busy: true, inUse: true, error: errs(projectDir, slug).folderInUse(rel) };
  }
}

// roadmap.json's read-modify-writes — depend, backlog, the backlog / dependency prunes of create / restore / archive /
// rename / remove, init's lang and guard, roadmap --lang — under ONE project lock, .specs/.roadmap.lock (the feature
// lock's O_EXCL file, wait, stale-reclaim and busy answer). Each process read roadmap.json, changed its copy and wrote it
// back: the last writer won, silently dropping the other's dependency (a blocked feature then read as ready), backlog item
// or meta.guard while both answered ok. Lock order: a feature lock first, then this one — never the other way round.
const ROADMAP_LOCK_FILE = ".roadmap.lock";
// The engine's transient files — the feature and roadmap locks and their reclaim guards — are git-ignored by
// `.specs/.gitignore` (unanchored names: they match in every feature folder, _archive/ included). A lock left by a killed
// process (Ctrl-C, a closed session, a crash) showed in `git status`, `git add -A` committed it, and on every clone its
// checkout mtime made the feature "busy" for LOCK_STALE_MS — then the reclaim deleted a tracked file and dirtied the tree.
// Ensured before any lock file is created (withLockFile) and by spec_init / spec_create; an existing .specs/.gitignore
// only gains the lines it lacks (its own lines and line endings are kept). Best-effort: it never creates .specs/ itself and
// never fails the operation (a read-only folder just stays as it is).
// Also the temp files a killed process leaves: writeFileAtomic's `<file>.<pid>.<ts>.tmp` and acquireLockFile's
// `<lock>.<pid>.<ts>.<n>.tmp` (git listed them as untracked), and the tombstone a failed remove leaves (`.removing-*/`).
const LOCK_IGNORE_LINES = [LOCK_FILE, LOCK_FILE + LOCK_RECLAIM_SUFFIX, ROADMAP_LOCK_FILE, ROADMAP_LOCK_FILE + LOCK_RECLAIM_SUFFIX,
  "*.[0-9]*.[0-9]*.tmp", ".removing-*/"];
function ensureLockIgnore(specsDir) {
  if (!specsDir || CTX.DRY_RUN) return; // housekeeping a dry run skips (its raw writes would bypass the sink)
  const file = path.join(specsDir, ".gitignore");
  try {
    // a committed .specs/.gitignore that is a link is left alone \u2014 the lock lines were appended to the file it
    // points at (a user's config elsewhere). The gate throws: caught below, like any other reason not to write.
    specsWriteGate(file);
    let cur = null;
    try { cur = fs.readFileSync(file, "utf8"); } catch (e) { if (e.code !== "ENOENT") return; } // a folder there, unreadable: left alone
    if (cur == null) {
      fs.writeFileSync(file, LOCK_IGNORE_LINES.join("\n") + "\n", { encoding: "utf8", flag: "wx" }); // ENOENT without .specs/: nothing created
    } else {
      const have = new Set(cur.replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim()));
      const missing = LOCK_IGNORE_LINES.filter((l) => !have.has(l));
      if (!missing.length) return;
      const eol = /\r\n/.test(cur) ? "\r\n" : "\n";
      specWrite(file, (cur === "" || /\n$/.test(cur) ? "" : eol) + missing.join(eol) + eol, { append: true });
    }
    forgetCached(file);
  } catch { /* best-effort: read-only, a link, or another process wrote it first */ }
}
// The `.specs` folder a lock sits in or under (.specs/, .specs/<feature>/, .specs/_archive/<feature>/) — null elsewhere.
function specsDirOf(dir) {
  let d = path.resolve(dir);
  for (let i = 0; i < 3; i++) {
    if (path.basename(d) === ".specs") return d;
    const up = path.dirname(d);
    if (up === d) return null;
    d = up;
  }
  return null;
}
const roadmapBusyResult = (projectDir, b) => {
  const E = i18n.msg(projectLang(projectDir)).err;
  return b && b.stuck ? { ok: false, busy: true, stuck: true, error: E.lockStuck(".specs/" + ROADMAP_LOCK_FILE) } : { ok: false, busy: true, error: E.roadmapBusy };
};
function withRoadmapLock(projectDir, fn, onBusy) {
  return withLockFile(path.join(specsRoot(projectDir), ROADMAP_LOCK_FILE), fn,
    { onBusy: onBusy || ((b) => roadmapBusyResult(projectDir, b)), forget: () => forgetCached(roadmapPath(projectDir)) });
}

// JSON state (.specs/roadmap.json, .specs/<feature>/.state.json). A file that EXISTS but doesn't parse
// is never treated as empty — the next write would silently erase deps/backlog/approvals/lang. A
// leading BOM (Windows editors) is tolerated. A parse failure's `error` is the stable code "invalid-json" (1.42 R13): the caller
// says it, in the project's language (`err.invalidJson(errorRel, errorDetail)`) — an English sentence here was never shown.
function readJson(file) {
  const raw = readIfExists(file);
  if (raw == null) return { exists: false, data: null, error: null };
  try {
    return { exists: true, data: JSON.parse(raw.replace(/^\uFEFF/, "")), error: null };
  } catch (e) {
    return { exists: true, data: null, error: "invalid-json", errorRel: jsonRel(file), errorDetail: e.message };
  }
}

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
// ".specs/roadmap.json" / "<feature>/.state.json" — the same relative name readJson() reports.
function jsonRel(file) {
  return path.relative(path.dirname(path.dirname(file)), file).split(path.sep).join("/"); // same on every OS
}
// Localized "valid JSON, wrong shape" error from [code, key?] problems (codes = i18n jsonShape keys).
function shapeError(lang, rel, problems) {
  const S = i18n.msg(lang).jsonShape;
  return S.invalid(rel, problems.map(([code, key]) => (typeof S[code] === "function" ? S[code](key) : S[code])).join("; "));
}

// One read per file per computation: the roadmap refresh (run by every mutator and the hook) and the checks (doctor,
// next_action, trace, the catalog) read each feature's artifacts and .state.json from many helpers — the same file up to
// six times, and on Windows a read costs ~1 ms (the scanner opens every file). withReadCache(fn) serves repeats from
// memory while fn runs, and only then: the cache lives for ONE call (never across MCP calls — nothing can go stale
// between them). Inside it every engine write keeps it true: writeFileAtomic / writeIfAbsent / ensureDir drop the entry
// of what they write (and the "exists" answers of its folders), and a raw write — a moved or removed folder, an in-place
// edit — clears the whole cache (invalidateReadCache). Nested scopes share the outer one. Keys are resolved paths,
// case-folded where the file system folds case, so two spellings of one file can't hold two different texts.
// The same scope memoizes the folder listings walkProject reads and the files each _Implements:_ glob matches
// (globFiles): trace_check runs several times in one call (finish → trace + doctor → trace; next_action; approve's
// checks) and a `**` glob walks the whole tree. A written file drops every listing above it and every glob whose walk
// could see it (forgetCached); a created folder alone adds no file, so it leaves the globs alone.
function withReadCache(fn) {
  if (CTX.READ_CACHE) return fn();
  CTX.READ_CACHE = new Map();
  CTX.GLOB_CACHE = new Map();
  CTX.XAC_MEMO = null;
  CTX.TASK_BLOCKS = new Map();
  CTX.TEMPLATE_SCOPE_ROOT = null; // the call's project (specsRoot) and its parsed templates live as long as the scope
  CTX.TEMPLATE_MEMO = null;
  CTX.PACK_MEMO = null; // … and its track packs
  CTX.GHOST_MARKERS = null;
  CTX.GATE_BASES = null; // the projects this call works in (specsRoot): where the gates stand (gateRootOf)
  try {
    return fn();
  } finally {
    CTX.READ_CACHE = null;
    CTX.GLOB_CACHE = null;
    CTX.XAC_MEMO = null;
    CTX.TASK_BLOCKS = null;
    CTX.TEMPLATE_SCOPE_ROOT = null;
    CTX.TEMPLATE_MEMO = null;
    CTX.PACK_MEMO = null;
    CTX.GHOST_MARKERS = null;
    CTX.GATE_BASES = null;
  }
}
const readCacheKey = (p) => { const r = path.resolve(String(p)); return FOLD_CASE ? r.toLowerCase() : r; };
const EXISTS_KEY = "\u0000exists:";
const DIR_KEY = "\u0000dir:";
// A spec file whose CONTENT is copied out — decisions.md (appended and rewritten), the export's documents, the release notes —
// must be a regular file whose real path stays inside the project's .specs/: a committed symlink out (decisions.md ->
// ~/.ssh/id_rsa) is never followed (the specs:// resources refuse it the same way). Absent → true (nothing to follow).
// Within a read-cache scope the verdict is memoized per file and the root's real path per root (the cross-feature
// criteria and supersededByIndex read every requirements.md in one call — two real-path walks per file were a third of it).
const CONTAINED_KEY = "\u0000contained:";
function specsFileContained(projectDir, file) {
  const k = CTX.READ_CACHE ? CONTAINED_KEY + readCacheKey(file) : null;
  if (k !== null && CTX.READ_CACHE.has(k)) return CTX.READ_CACHE.get(k);
  const v = specsFileContainedNow(projectDir, file);
  if (k !== null) CTX.READ_CACHE.set(k, v);
  return v;
}
// (1.41.1) the read gate's verdict: absent → true; a regular file the gate lets through → true; behind a link, or no regular file →
// false. The file's nearest .specs/ is the gate's; a file outside every .specs/ is judged by its lstat alone.
function specsFileContainedNow(projectDir, file) {
  const g = specsReadGate(file);
  if (g) return !g.blocked && (g.kind === "none" || g.kind === "file");
  let st;
  try { st = fs.lstatSync(file); } catch { return true; }
  return !st.isSymbolicLink() && st.isFile();
}
// a file the engine is about to WRITE below .specs/ (an export's document): no folder between .specs/ and it,
// nor the file itself, is a link (a symbolic link, a junction), and each resolves inside the real .specs/ — a committed
// `.specs/exports -> /etc` or `.specs/exports/project.html -> ~/.bashrc` is refused, nothing written. A part that doesn't
// exist yet passes (it will be created inside); a path outside .specs/ → false. Uncached: a write's own check.
// the write gate's link verdict (specsWriteBlock) — a path of the wrong kind is not a link: the gate itself refuses it
// when the write comes (its own message).
function specsWriteContained(projectDir, file) {
  const root = specsRoot(projectDir);
  const rel = path.relative(root, path.resolve(file));
  if (!rel || rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) return false;
  const b = specsWriteBlock(root, path.resolve(file));
  return !b || b.kind !== "link";
}

// ---------------------------------------------------------------------------
// THE write gate: every file and folder the engine writes below a project's .specs/
// ---------------------------------------------------------------------------
// writeFileAtomic, writeIfAbsent, ensureDir and specWrite call specsWriteGate before they touch the disk, and withLockFile
// checks its lock's path the same way before the lock exists — so every engine writer is gated, whichever module calls it
// (no module writes with raw fs calls: mcp/tests/16-conventions.js). Refused:
//   • a LINK on the way — a folder between .specs/ and the target (a feature folder, .execution/, .history/, _archive/,
//     _archive/<slug>/) or the target itself that is a symbolic link / junction, or that resolves outside the real .specs/
//     (another reparse point). A committed `.specs/<feature> -> ~/elsewhere` got every tick, approval, brief, decision and lock
//     written into the folder it points at; `.execution/merge-summary.md -> ~/.bashrc` got the merge summary (spec text)
//     written into the user's shell profile. (A create-only write may meet a target that is itself a link: "wx" never
//     writes through it.)
//   • the wrong KIND — a file where a folder is needed (.specs itself, a feature path, _archive), a folder where a file is
//     written (ROADMAP.md, an export): the raw EEXIST / ENOTDIR / EISDIR reached the user.
// .specs/ itself may be a link (a project keeping its specs elsewhere): what is checked lies BELOW it. A path outside every
// .specs/ is not gated (the engine writes nothing there). A refusal throws an Error — code ESPECSLINK / ESPECSKIND, a message
// in the project's language, `gate` { kind, rel } — that the facade (spec.js) answers as { ok: false, linked | wrongKind: true,
// path, error } (gateRefusal); the lock paths answer it before anything is written, in the feature's language.
const GATE_CODES = { link: "ESPECSLINK", notFolder: "ESPECSKIND", notFile: "ESPECSKIND" };
// THE root both gates stand on (1.41.1 fix round 1): the .specs folder of the PROJECT `p` belongs to — never merely a folder named
// .specs. The nearest such ancestor was taken until then: a link NAMED .specs deep below the project's .specs/ became a root (exempt:
// nothing above it checked), a project living below a folder named .specs had its whole code tree gated, a .SPECS spelling was no
// root at all. base = the OUTERMOST project folder this call works in that holds p (CTX.GATE_BASES — every specsRoot(projectDir) of
// the call records its folder); root = the OUTERMOST ancestor of p strictly below base — anywhere in p when no recorded project holds
// it (no scope, another checkout's report) — named .specs, folded where the file system folds case (isInsideDir's rule), or on win32
// an 8.3 alias whose real path IS `<its folder>/.specs`'s (never a guess by name). p itself for ensureDir(.specs); null: p lies below
// no .specs folder. A deeper part named .specs is then an ordinary part (lstat'ed: a link there is refused).
const SPECS_NAME = ".specs";
const RE_SHORT_ALIAS = /~\d/;
// (fix round 2) on win32 a segment's NAME is the part before its first ':' — NTFS stream syntax (`.specs::$INDEX_ALLOCATION` opens the
// .specs folder; no file name holds a ':'), so that spelling is the project's .specs/ too — and reads below it as absent (specsReadGate)
const streamName = (s) => (WIN_FS ? s.split(":")[0] : s);
const isSpecsName = (s) => (FOLD_CASE ? streamName(s).toLowerCase() : streamName(s)) === SPECS_NAME;
function gateRootOf(p) {
  const abs = path.resolve(String(p));
  const shortAlias = WIN_FS && RE_SHORT_ALIAS.test(abs);
  if ((FOLD_CASE ? abs.toLowerCase() : abs).indexOf(path.sep + SPECS_NAME) === -1 && !shortAlias) return null; // a text test first: code pays nothing
  let base = null;
  if (CTX.GATE_BASES) for (const b of CTX.GATE_BASES) if (isInsideDir(b, abs) && (base === null || b.length < base.length)) base = b;
  const start = base !== null ? base : path.parse(abs).root;
  const segs = abs.slice(start.length).split(path.sep).filter(Boolean); // (isInsideDir: the same prefix, whatever its case)
  let cur = abs.slice(0, start.length); // abs's own spelling: the root is a prefix of the path it gates
  for (const s of segs) {
    cur = path.join(cur, s);
    if (isSpecsName(s)) return cur;
    if (shortAlias && RE_SHORT_ALIAS.test(s)) {
      const real = realDirOf(cur), named = realDirOf(path.join(path.dirname(cur), SPECS_NAME));
      if (real && named && real === named) return cur;
    }
  }
  return null;
}
const WIN_FS = process.platform === "win32";
// The real path of .specs/ (memoized in the call's read-cache scope, as specsFileContained does), or null.
function realSpecsRoot(root) {
  const rk = CTX.READ_CACHE ? CONTAINED_KEY + "root:" + readCacheKey(root) : null;
  let real = rk !== null ? CTX.READ_CACHE.get(rk) : undefined;
  if (real === undefined) {
    try { real = fs.realpathSync.native(root); } catch { real = null; }
    if (rk !== null) CTX.READ_CACHE.set(rk, real);
  }
  return real;
}
// → null when `target` (absolute, below `root`) may be written, else { kind: "link" | "notFolder" | "notFile", at, file } — the
// first part that refuses it (`file`: that part is the target file itself). opts.dir: the target is a folder (ensureDir);
// opts.createOnly: an existing target file is never written (writeIfAbsent), so one that is a link passes. Uncached: lstat of
// each part (cheap), one realpath of the deepest that exists.
function specsWriteBlock(root, target, opts = {}) {
  let rs;
  try { rs = fs.statSync(root); } catch { return null; } // no .specs/ yet: everything below is created inside it
  if (!rs.isDirectory()) return { kind: "notFolder", at: root, file: false };
  const rel = path.relative(root, target);
  if (!rel) return null;
  const segs = rel.split(path.sep);
  let cur = root, deepest = null;
  for (let i = 0; i < segs.length; i++) {
    cur = path.join(cur, segs[i]);
    const last = i === segs.length - 1;
    let st;
    try { st = fs.lstatSync(cur); } catch (e) {
      if (e && e.code === "ENOENT") break; // absent: it and what follows are created inside
      return { kind: "link", at: cur, file: last && !opts.dir }; // unreadable: never written through
    }
    if (st.isSymbolicLink()) {
      if (last && !opts.dir && opts.createOnly) break; // never written: the create-only "wx" refuses an existing link
      return { kind: "link", at: cur, file: last && !opts.dir };
    }
    if (!last || opts.dir) { if (!st.isDirectory()) return { kind: "notFolder", at: cur, file: false }; }
    else if (st.isDirectory()) return { kind: "notFile", at: cur, file: true };
    deepest = cur;
  }
  if (deepest) {
    // no link part on the way (lstat), and the deepest part resolves inside the real .specs/: no other reparse point (a mount
    // point) redirects it either
    const realRoot = realSpecsRoot(root);
    let real = null;
    try { real = fs.realpathSync.native(deepest); } catch (e) {
      // gone since its lstat (another process released its lock in between — the lock's waiter was refused as "a link"):
      // judged by its folder, already walked, as an absent part is. Anything else unresolvable: refused below.
      if (e && e.code === "ENOENT" && deepest !== root) {
        try { real = path.join(fs.realpathSync.native(path.dirname(deepest)), path.basename(deepest)); } catch { real = null; }
      }
    }
    if (!realRoot || !real || !realInsideSpecs(realRoot, real)) return { kind: "link", at: deepest, file: deepest === target && !opts.dir };
  }
  return null;
}
// THE predicate both gates share: a real path strictly inside the real .specs/ (a part resolving to .specs itself is a link back to it).
const realInsideSpecs = (realRoot, real) => real !== realRoot && withinRoot(realRoot, real);

// ---------------------------------------------------------------------------
// THE read gate (1.41.1): below a project's .specs/ nothing is READ through a link — the write gate's rule, read the other way
// ---------------------------------------------------------------------------
// Below the project's .specs (gateRootOf — never .specs itself, which may be a link: a project keeping its specs elsewhere), a part
// between it and the target that is a symbolic link / junction (lstat), that lstat can't read (EACCES…), or a folder whose real path
// is not strictly inside the real .specs/ (realInsideSpecs — another reparse point: a mount point) makes the target read as ABSENT.
// Every engine reader of the disk asks it first — readRaw (readIfExists, readJson, readContained), existsRaw (existsCached),
// readDirCached (walkProject), safeReaddir, isDirSafe, readFileHead(s), readBytes, specsStat — and the bounded readers outside this
// module ask specsReadBlocked (readLogTail, readStopReport, fileHash). Why: a committed `.specs/<feature> -> ~/notes`, a linked
// steering/ or `tasks.md -> ~/.ssh/config` had its text quoted into briefs, the catalog, SPECS.md, retro.md and merge summaries (the
// write gate refused every write through them; the reads followed). The memo lives in the call's read-cache scope: one lstat per
// distinct part, one realpath per distinct FOLDER (a regular file can't redirect: its folder's real path is checked); a write drops
// the written path's entries and its folders' (forgetCached). lstat, never a Dirent's type: Windows lists a cloud-file placeholder
// (OneDrive) as a link, its lstat doesn't.
const PART_KEY = "\u0000part:";
const REALDIR_KEY = "\u0000realdir:";
// One part as lstat reads it → "link" | "dir" | "file" | "other" | "none" (ENOENT / ENOTDIR) | "error" (anything else: never read through).
function partKind(p) {
  const k = CTX.READ_CACHE ? PART_KEY + readCacheKey(p) : null;
  if (k !== null && CTX.READ_CACHE.has(k)) return CTX.READ_CACHE.get(k);
  let v;
  try {
    const st = fs.lstatSync(p);
    v = st.isSymbolicLink() ? "link" : st.isDirectory() ? "dir" : st.isFile() ? "file" : "other";
  } catch (e) {
    v = e && (e.code === "ENOENT" || e.code === "ENOTDIR") ? "none" : "error";
  }
  if (k !== null) CTX.READ_CACHE.set(k, v);
  return v;
}
// A folder's real path (memoized like partKind), or null when it can't be resolved.
function realDirOf(p) {
  const k = CTX.READ_CACHE ? REALDIR_KEY + readCacheKey(p) : null;
  if (k !== null && CTX.READ_CACHE.has(k)) return CTX.READ_CACHE.get(k);
  let v;
  try { v = fs.realpathSync.native(p); } catch { v = null; }
  if (k !== null) CTX.READ_CACHE.set(k, v);
  return v;
}
// What a listing of .specs/ (or of a folder below it the gate let through) already proved is not asked of the disk again (1.41.1, fix
// round 1 — a project-wide drift paid an lstat and a realpath per feature folder its own listing had just named): a Dirent that
// says "directory" or "file" names an entry that is NO reparse point (Windows types every reparse point — a link, a junction, a mount
// point, an OneDrive placeholder — as a link; POSIX: d_type, or Node's own lstat for DT_UNKNOWN), so its lstat says the same, and a
// plain folder's real path is its listed folder's real path + its name. A Dirent "link" seeds nothing (a placeholder is a link to a
// Dirent, not to lstat: lstat decides it), and a seed never replaces what lstat already answered.
function seedParts(d, entries) {
  if (!CTX.READ_CACHE || !entries || !entries.length) return;
  const abs = path.resolve(String(d));
  const root = gateRootOf(abs); // the listed folder is the project's .specs/ or below it (its children are gated), else nothing to seed
  if (!root) return;
  const real = abs === root ? realSpecsRoot(root) : CTX.READ_CACHE.get(REALDIR_KEY + readCacheKey(abs)); // the gate's own answer
  for (const e of entries) {
    const kind = e.isDirectory() ? "dir" : e.isFile() ? "file" : null;
    if (!kind) continue;
    const child = path.join(abs, e.name);
    const pk = PART_KEY + readCacheKey(child);
    if (!CTX.READ_CACHE.has(pk)) CTX.READ_CACHE.set(pk, kind);
    const rk = REALDIR_KEY + readCacheKey(child);
    if (kind === "dir" && real && !CTX.READ_CACHE.has(rk)) CTX.READ_CACHE.set(rk, path.join(real, e.name));
  }
}
// → null (not below a .specs/, or .specs itself) | { blocked: true, at } (the part that refuses it) | { blocked: false, kind } (the
// target's own lstat kind — "none" when it, or a part above it, is not there).
function specsReadGate(p) {
  const abs = path.resolve(String(p));
  const root = gateRootOf(abs); // the PROJECT's .specs/ (a text test first: a project's code never pays a disk call here)
  if (!root) return null;
  // (fix round 2) win32: a ':' from .specs on is NTFS stream syntax (no file name holds one) — `.specs::$INDEX_ALLOCATION\…`, `x.md:s`
  if (WIN_FS && abs.slice(path.dirname(root).length).includes(":")) return { blocked: true, at: abs };
  if (root.length >= abs.length) return null; // .specs itself (it may be a link) is never gated
  const segs = abs.slice(root.length).split(path.sep).filter(Boolean); // (root is abs's own prefix, whatever its case)
  let cur = root, folder = root, kind = "none";
  for (let i = 0; i < segs.length; i++) {
    cur = path.join(cur, segs[i]);
    kind = partKind(cur);
    // (fix round 2) "other" — a FIFO, a socket, a device — reads as absent too: opening a FIFO waits for a writer (the call never returns)
    if (kind === "link" || kind === "error" || kind === "other") return { blocked: true, at: cur };
    if (kind === "none") break;
    if (kind === "dir") { folder = cur; continue; }
    if (i < segs.length - 1) kind = "none"; // a file on the way: nothing below it
    break;
  }
  if (folder !== root) {
    const realRoot = realSpecsRoot(root), real = realDirOf(folder);
    if (!realRoot || !real || !realInsideSpecs(realRoot, real)) return { blocked: true, at: folder };
  }
  return { blocked: false, kind };
}
// Is `p` behind a link below a .specs/ (it reads as absent)?
const specsReadBlocked = (p) => { const g = specsReadGate(p); return !!g && g.blocked; };
// A gate verdict that leaves nothing to read: blocked, or (below a .specs/) not there — the read is skipped, no failed open.
const gateNothing = (g) => !!g && (g.blocked || g.kind === "none");
// fs.statSync of a path through the gate → its Stats, or null (absent, unreadable, behind a link below .specs/). Uncached, like the
// stats it replaces (a stamp that comes and goes, an mtime) — only the gate's parts are memoized.
function specsStat(p) {
  if (specsReadBlocked(p)) return null;
  try { return fs.statSync(p); } catch { return null; }
}
// Is there an ENTRY at p — anything, a link included (lstat, never followed)? A write target's name (rename / archive / restore onto
// it, a snapshot's number, a create's re-run): a link there is taken. Behind a link on the way (its folder blocked): nothing to see.
function entryAt(p) {
  if (specsReadBlocked(path.dirname(path.resolve(String(p))))) return false;
  try { fs.lstatSync(p); return true; } catch { return false; }
}
// ".specs/feature/x.md" — a gate path as the messages name it (a folder ends in "/").
function gateRel(root, at, folder) {
  const rel = toPosix(path.relative(path.dirname(root), at));
  return folder && !rel.endsWith("/") ? rel + "/" : rel;
}
// The refusal's message in `lang`.
function gateMessage(lang, gate) {
  const E = i18n.msg(lang).err;
  return gate.kind === "notFolder" ? E.specsNotFolder(gate.rel) : gate.kind === "notFile" ? E.specsNotFile(gate.rel)
    : gate.file ? E.specsLinkedFile(gate.rel) : E.specsLinked(gate.rel);
}
const projectLangOfRoot = (root) => { try { return projectLang(path.dirname(root)); } catch { return "en"; } };
const featureLangSafe = (projectDir, slug) => { try { return featureLang(projectDir, slug); } catch { return null; } };
// → null, or the Error a write of `target` is refused with (opts as specsWriteBlock's).
function specsGateError(target, opts = {}) {
  const root = gateRootOf(target); // the read gate's root (ONE predicate): the project's .specs/
  if (!root) return null;
  const abs = path.resolve(String(target));
  const b = specsWriteBlock(root, abs, opts);
  if (!b) return null;
  const gate = { kind: b.kind, rel: gateRel(root, b.at, b.kind === "link" && !b.file), file: !!b.file }; // a linked folder: ".specs/x/"
  const e = new Error(gateMessage(projectLangOfRoot(root), gate));
  e.code = GATE_CODES[b.kind];
  e.gate = gate;
  return e;
}
function specsWriteGate(target, opts) {
  const e = specsGateError(target, opts);
  if (e) throw e;
}
// A refused write (specsGateError's Error) as an operation's result — in `lang` when given (the feature's), else as thrown;
// anything else → null (not ours: the caller re-throws it).
function gateRefusal(e, lang) {
  if (!e || !e.gate || (e.code !== GATE_CODES.link && e.code !== GATE_CODES.notFile)) return null;
  const g = e.gate;
  return { ok: false, ...(g.kind === "link" ? { linked: true } : { wrongKind: true }), path: g.rel, error: lang ? gateMessage(lang, g) : e.message };
}
// readIfExists for such a file: null when it is not contained (skipped, as if absent).
function readContained(projectDir, file) {
  const f = (!existsRaw(file) && changeAlias(file)) || file; // a change's change.md is checked as itself
  return specsFileContained(projectDir, f) ? readRaw(f) : null;
}
// a CHANGE (kind "change", size xs) keeps its requirements AND its tasks in ONE file, change.md: every reader and
// writer of a feature's requirements.md / tasks.md reaches it through this alias, so the engine's many readers of those two
// files (EARS, trace, the tasks scanner, the evidence gate, finish, the roadmap, the exports, the hooks) work on it unchanged.
// Only when the file itself is absent, its folder holds change.md and that folder's .state.json says kind "change" — a plain
// feature is never aliased (its requirements.md exists; a missing one stays missing). → change.md's path | null.
const CHANGE_FILE = "change.md";
function changeAlias(file) {
  const s = String(file);
  const base = path.basename(s);
  if (base !== "requirements.md" && base !== "tasks.md") return null;
  const dir = path.dirname(s);
  const ch = path.join(dir, CHANGE_FILE);
  if (!existsRaw(ch)) return null;
  const raw = readRaw(path.join(dir, ".state.json"));
  if (raw == null || (!raw.includes("change") && !raw.includes("\\"))) return null; // (an escaped "kind" holds a backslash: parsed)
  try {
    const j = JSON.parse(raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw);
    return j && typeof j === "object" && j.kind === "change" ? ch : null;
  } catch {
    return null;
  }
}
function readIfExists(file) {
  const text = readRaw(file);
  if (text != null) return text;
  const a = changeAlias(file);
  return a ? readRaw(a) : null;
}
// the first maxChars characters of a file, UTF-8 decoded, from ONE bounded read of the disk: never the whole
// file then a slice (a 177 MB tests/fixtures/db.sql cost every trace / doctor / finish / approve 249 ms and 179 MB). The
// brownfield scan, the test-code scan and the status line's tests gate read code this way. The cap is in CHARACTERS (UTF-16
// units), as the slice it replaced was — a byte cap lost a T-ID behind 150,000 accented letters. So it reads up to
// 4 bytes a character (a unit is at most 3 UTF-8 bytes; a surrogate pair is 4 bytes for 2 units), decodes, then slices.
// null when the file can't be read. Uncached (not the read cache): these readers visit each file once per call.
let HEAD_BUF = null; // one scratch buffer, reused (the reads are synchronous)
function readFileHead(file, maxChars) {
  return gateNothing(specsReadGate(file)) ? null : headOf(file, maxChars); // the read gate (1.41.1): never through a link below .specs/
}
// The head itself, ungated — the project rule's reading (PROBE_IO: which folder IS the project is one answer everywhere).
function headOf(file, maxChars) {
  const chars = Math.max(1, Math.floor(maxChars) || 1);
  const max = chars * 4;
  if (!HEAD_BUF || HEAD_BUF.length < max) HEAD_BUF = Buffer.allocUnsafe(max);
  let fd = null;
  try {
    fd = fs.openSync(file, "r");
    let n = 0;
    while (n < max) {
      const r = fs.readSync(fd, HEAD_BUF, n, max - n, null);
      if (r <= 0) break;
      n += r;
    }
    const text = decodeText(HEAD_BUF, n);
    return text.length > chars ? text.slice(0, chars) : text;
  } catch {
    return null;
  } finally {
    if (fd !== null) try { fs.closeSync(fd); } catch { /* already closed */ }
  }
}
// Many files' heads, in order (1.35.4) → { next(): the next file's head — readFileHead's text, or null —, stop(): the
// caller is done (always call it: a caller may stop early) }. Where an open is slow — Windows with on-access antivirus
// scanning each file it opens, ~0.65 ms a file, and the design-system scan opens up to 5,000 a report: 3.2 s of opens on
// mantine, 0.9 s four at a time — the first AHEAD_PROBE files are read in sequence and timed; when they average
// AHEAD_SLOW_US or more, AHEAD_MIN files remain AND those left would take longer to open in sequence than the pool takes to
// start (their count × the probe's average ≥ AHEAD_START_US — review 1 of 1.38: 8 workers started for the 64–300 files of a
// small tree's UI pass cost more than reading them all), AHEAD_WORKERS worker threads open the rest in parallel, worker j the
// files j, j + W, …, each at most AHEAD_WINDOW files ahead of the one taken (what it holds in memory). A worker that gives
// nothing for AHEAD_STALL_MS — or none that starts — leaves the rest to readFileHead, in sequence. What the caller gets
// never depends on it: the same bytes (one bounded read of the file's first maxChars × 4), decoded the same way
// (decodeText), cut the same way, in the same order. DEV_SPEC_TEST_AHEAD (tests only): "on" — the pool for any list past
// the probe —, "off", "fail" — no worker starts.
// AHEAD_START_US, measured once (2026-11-21, Windows 11, 24 cores, ~70 other node processes running): 32 + 64 paths that do
// not exist (an open fails at once: nothing for the pool to save) read with the pool forced on vs off, interleaved, median of
// 21, three runs — the pool's start 68–81 ms (single runs 44–153 ms). It moves with the machine's load (32 ms with ~55 other
// node processes; 100–250 ms with ~128, review 1's): a bound too high forgoes at most ~50 ms where opens are cheap, one too low
// pays a pool's whole start where they are not — the higher one kept.
const AHEAD_PROBE = 32, AHEAD_MIN = 64, AHEAD_SLOW_US = 200, AHEAD_START_US = 80000, AHEAD_WORKERS = 8, AHEAD_WINDOW = 4, AHEAD_STALL_MS = 2000;
// (the worker: st[0] says stop; st[1 + 2j] counts the files worker j gave, st[2 + 2j] the ones taken of them)
const AHEAD_SRC = [
  "const { workerData: d } = require('worker_threads');",
  "const fs = require('fs');",
  "const st = new Int32Array(d.sab), j = d.j, made = 1 + 2 * j, took = 2 + 2 * j, buf = Buffer.allocUnsafe(d.max);",
  "for (let k = j, n = 0; k < d.files.length && !Atomics.load(st, 0); k += d.W, n++) {",
  "  for (let t = Atomics.load(st, took); n - t >= d.window && !Atomics.load(st, 0); t = Atomics.load(st, took)) Atomics.wait(st, took, t, 1000);",
  "  if (Atomics.load(st, 0)) break;",
  "  let out = null, fd = null;",
  "  try {",
  "    fd = fs.openSync(d.files[k], 'r');",
  "    let n = 0;",
  "    while (n < d.max) { const r = fs.readSync(fd, buf, n, d.max - n, null); if (r <= 0) break; n += r; }",
  "    out = new Uint8Array(n); out.set(buf.subarray(0, n));",
  "  } catch { out = null; } finally { if (fd !== null) try { fs.closeSync(fd); } catch {} }",
  "  d.port.postMessage(out, out ? [out.buffer] : []);",
  "  Atomics.add(st, made, 1); Atomics.notify(st, made);",
  "}",
].join("\n");
function readFileHeads(files, maxChars) {
  const chars = Math.max(1, Math.floor(maxChars) || 1);
  const mode = process.env.DEV_SPEC_TEST_AHEAD;
  let k = 0, spent = 0n, pool = null;
  const next = () => {
    if (pool) return pool.take();
    if (k >= AHEAD_PROBE) return readFileHead(files[k++], chars);
    const t0 = process.hrtime.bigint();
    const text = readFileHead(files[k++], chars);
    spent += process.hrtime.bigint() - t0;
    if (k === AHEAD_PROBE && files.length - k >= AHEAD_MIN && mode !== "off" && (mode === "on" || mode === "fail"
      || (spent >= BigInt(AHEAD_PROBE * AHEAD_SLOW_US * 1000) && BigInt(files.length - k) * spent >= BigInt(AHEAD_PROBE * AHEAD_START_US * 1000)))) {
      // the read gate first: a file behind a link below .specs/ is handed to the pool as a path no open accepts (its head: null)
      pool = aheadPool(files.slice(k).map((f) => (specsReadBlocked(f) ? "\u0000" : f)), chars, mode === "fail");
    }
    return text;
  };
  return { next, stop: () => { if (pool) pool.stop(); } };
}
// → { take() — the next file's head, in order —, stop() } over AHEAD_WORKERS workers (a pool is made for AHEAD_MIN files or
// more); none that starts reads in sequence
function aheadPool(files, chars, fail) {
  let wt = null;
  const W = AHEAD_WORKERS, workers = [], ports = [];
  const st = new Int32Array(new SharedArrayBuffer(4 * (1 + 2 * W)));
  let taken = 0, broken = false, stopped = false;
  const stop = () => {
    broken = true;
    if (stopped) return;
    stopped = true;
    Atomics.store(st, 0, 1);
    for (let j = 0; j < W; j++) Atomics.notify(st, 2 + 2 * j);
    for (const w of workers) w.terminate().catch(() => { /* gone */ });
    for (const p of ports) p.close();
  };
  try {
    if (fail) throw new Error("no worker (DEV_SPEC_TEST_AHEAD=fail)");
    wt = require("worker_threads");
    // (the workers run fixed Node-core code: no NODE_OPTIONS of the shell's — `execArgv: []` keeps none of the flags, but
    // a worker reads NODE_OPTIONS again from its env: `--input-type=module` made its source ESM, a `--require` preload ran
    // in it — one that refuses worker threads stalled each pool 2 s, one that writes to fd 1 wrote into an MCP server's
    // JSON-RPC: review 1 of 1.35.4)
    const env = Object.assign({}, process.env);
    for (const name of Object.keys(env)) if (name.toUpperCase() === "NODE_OPTIONS") delete env[name]; // (Windows: any case)
    for (let j = 0; j < W; j++) {
      const { port1, port2 } = new wt.MessageChannel();
      ports.push(port1);
      const w = new wt.Worker(AHEAD_SRC, { eval: true, execArgv: [], env, stdout: true, stderr: true,
        workerData: { files, port: port2, sab: st.buffer, max: chars * 4, j, W, window: AHEAD_WINDOW }, transferList: [port2] });
      w.unref();
      // (a worker that fails on its own — a NODE_OPTIONS preload that refuses worker threads, out of memory — emits
      // 'error' on the main thread: unheard, it is thrown there and ends the process, an MCP server's too, once the scan
      // has answered. Heard, it stops the pool: the read in progress has fallen back after AHEAD_STALL_MS)
      w.on("error", stop);
      workers.push(w);
    }
  } catch {
    stop();
  }
  const take = () => {
    const i = taken++, j = i % W, made = 1 + 2 * j;
    while (!broken) {
      const seen = Atomics.load(st, made);
      const m = wt.receiveMessageOnPort(ports[j]);
      if (m) {
        Atomics.add(st, 2 + 2 * j, 1);
        Atomics.notify(st, 2 + 2 * j);
        if (m.message == null) return null;
        const text = decodeText(Buffer.from(m.message.buffer, m.message.byteOffset, m.message.length));
        return text.length > chars ? text.slice(0, chars) : text;
      }
      if (Atomics.wait(st, made, seen, AHEAD_STALL_MS) === "timed-out" && Atomics.load(st, made) === seen) stop();
    }
    return readFileHead(files[i], chars);
  };
  return { take, stop };
}
function readRaw(file) {
  if (CTX.DRY_RUN) { const e = dryEntry(file); if (e) return e.dir ? null : e.text; } // what the dry run wrote
  const k = CTX.READ_CACHE ? readCacheKey(file) : null;
  if (k !== null && CTX.READ_CACHE.has(k)) return CTX.READ_CACHE.get(k);
  let text;
  try {
    text = gateNothing(specsReadGate(file)) ? null : decodeText(fs.readFileSync(file)); // the read gate: never through a link below .specs/
  } catch {
    text = null;
  }
  if (k !== null) CTX.READ_CACHE.set(k, text);
  return text;
}
// A spec file's BYTES (a tick rewrites tasks.md's checkbox bytes and nothing else: tasks.js tasksBytes) through the read gate — or null.
// Uncached: the caller writes them back at once. (1.55) A regular file only (probe.js openRegular): a FIFO or a device planted at a spec
// path is null, never an open that waits (the after-check's restore read one at dev-guardian's baseline, outside the read gate's .specs/).
// max (bytes): a bigger file — by the open's own fstat, then by what was read — is null (the after-check's re-read of an unread file).
function readBytes(file, max) {
  if (gateNothing(specsReadGate(file))) return null;
  let fd = null;
  try {
    fd = PROBE.openRegular(file);
    if (fd === null || (max !== undefined && fs.fstatSync(fd).size > max)) return null;
    const b = fs.readFileSync(fd);
    return max !== undefined && b.length > max ? null : b;
  } catch { return null; } finally {
    if (fd !== null) try { fs.closeSync(fd); } catch { /* already closed */ }
  }
}
// A file's bytes from `offset` on, with its size and identity (device, inode, birth time) read from the same open, through the read
// gate — or null. The after-check's re-read of a journal it already read (engine/after.js journalSince): only what was appended. (1.55) A
// regular file only (probe.js openRegular), as readBytes.
function readBytesFrom(file, offset) {
  if (gateNothing(specsReadGate(file))) return null;
  let fd = null;
  try {
    fd = PROBE.openRegular(file);
    if (fd === null) return null;
    const st = fs.fstatSync(fd);
    const from = Math.min(Math.max(0, Number(offset) || 0), st.size);
    const buf = Buffer.allocUnsafe(st.size - from);
    let n = 0;
    while (n < buf.length) { const r = fs.readSync(fd, buf, n, buf.length - n, from + n); if (r <= 0) break; n += r; }
    return { buf: buf.subarray(0, n), size: from + n, id: `${st.dev}:${st.ino}:${st.birthtimeMs}` };
  } catch {
    return null;
  } finally {
    if (fd !== null) try { fs.closeSync(fd); } catch { /* already closed */ }
  }
}
// A file's bytes (the first n of buf) as text, the way a Windows editor or shell wrote them: a UTF-16 BOM decides
// — FF FE is UTF-16LE (Windows PowerShell 5.1's `>` / Out-File, Notepad's "Unicode"), FE FF UTF-16BE (swapped, then read as LE) —
// anything else is UTF-8. Read as UTF-8, a UTF-16 file was NUL-interleaved noise: a Pester tests/Login.Tests.ps1 naming T-01 was
// never found (the tests gate never passed), a UTF-16 requirements.md traced 0 ACs. The BOM is kept as the U+FEFF a UTF-8 BOM
// reads as, so every reader that drops one drops this one too (a rewrite of such a file is UTF-8). Every reader of spec / test
// text goes through it: readRaw (readIfExists, readContained), readFileHead, the importer, the resources, the save hooks.
// CR-only line endings (classic Mac, some exporters): a text holding a CR and no LF at all has its CRs read as line breaks.
// Every reader splits on "\n" (or \r?\n): such a requirements.md was ONE line — trace 0 ACs beside 13 planned tests, doctor's
// placeholders failed, status said phase requirements. A text with any LF is left alone ("\r\r\n" keeps its reading).
function decodeText(buf, n = buf.length) {
  return crOnlyToLf(decodeBytes(buf, n));
}
function decodeBytes(buf, n) {
  if (n >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return buf.toString("utf16le", 0, n - (n % 2));
  if (n >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const le = Buffer.from(buf.subarray(0, n - (n % 2))); // a copy: the caller's buffer stays as it was
    return le.swap16().toString("utf16le");
  }
  return buf.toString("utf8", 0, n);
}
const crOnlyToLf = (t) => (t.includes("\r") && !t.includes("\n") ? t.replace(/\r/g, "\n") : t);
// fs.existsSync, served from the same scope (the per-feature file probes of listFeatures / detectPhase / detectTracks) — a
// change's requirements.md / tasks.md exist as its change.md (changeAlias).
function existsCached(p) {
  return existsRaw(p) || !!changeAlias(p);
}
function existsRaw(p) {
  if (CTX.DRY_RUN) { const e = dryEntry(p); if (e) return e.dir || e.text !== null; } // 1.25
  const g = specsReadGate(p); // below .specs/: the read gate's own lstat answers (a link on the way: absent) — no stat of its own
  if (g) return !g.blocked && g.kind !== "none";
  if (!CTX.READ_CACHE) return fs.existsSync(p);
  const k = EXISTS_KEY + readCacheKey(p);
  if (CTX.READ_CACHE.has(k)) return CTX.READ_CACHE.get(k);
  const v = fs.existsSync(p);
  CTX.READ_CACHE.set(k, v);
  return v;
}
// fs.readdirSync(d, { withFileTypes: true }) sorted by name, served from the same scope (walkProject); null = unreadable.
function readDirCached(d) {
  if (CTX.DRY_RUN) return dryListing(d, readDirDisk(d)); // the disk's listing (cached) + the dry run's writes
  return readDirDisk(d);
}
function readDirDisk(d) {
  const k = CTX.READ_CACHE ? DIR_KEY + readCacheKey(d) : null;
  if (k !== null && CTX.READ_CACHE.has(k)) return CTX.READ_CACHE.get(k);
  let entries = null;
  try {
    if (gateNothing(specsReadGate(d))) throw new Error("not read"); // the read gate: a linked folder below .specs/ lists nothing
    entries = fs.readdirSync(d, { withFileTypes: true });
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  } catch {
    entries = null;
  }
  if (k !== null) { CTX.READ_CACHE.set(k, entries); seedParts(d, entries); }
  return entries;
}
// `file` is about to be written (or created, with its folders): its text, the "exists" answers and listings of it and of
// every folder above it are dropped — and every cached glob whose walk could reach it. opts.dir: `file` is a folder being
// created (ensureDir) — an empty folder changes no glob's matches.
function forgetCached(file, opts = {}) {
  if (!CTX.READ_CACHE) return;
  let k = readCacheKey(file);
  CTX.READ_CACHE.delete(k);
  CTX.READ_CACHE.delete(CONTAINED_KEY + k);
  CTX.XAC_MEMO = null; // any write may change a criterion, a state or a template — the cross-feature table is rebuilt
  // A write under .specs/templates/ (templates init) changes the project's template corpus.
  if (CTX.TEMPLATE_MEMO && (k === CTX.TEMPLATE_MEMO.tdirKey || k.startsWith(CTX.TEMPLATE_MEMO.tdirKey + path.sep))) CTX.TEMPLATE_MEMO = null;
  // … and a write under .specs/tracks/ (tracks init) changes the project's track packs.
  if (CTX.PACK_MEMO && (k === CTX.PACK_MEMO.dirKey || k.startsWith(CTX.PACK_MEMO.dirKey + path.sep))) CTX.PACK_MEMO = null;
  for (;;) {
    CTX.READ_CACHE.delete(EXISTS_KEY + k);
    CTX.READ_CACHE.delete(DIR_KEY + k);
    CTX.READ_CACHE.delete(PART_KEY + k); // the read gate's lstat / realpath of it (a folder made, a file created)
    CTX.READ_CACHE.delete(REALDIR_KEY + k);
    const up = path.dirname(k);
    if (up === k) break;
    k = up;
  }
  if (!opts.dir && CTX.GLOB_CACHE && CTX.GLOB_CACHE.size) {
    const abs = readCacheKey(file);
    for (const [gk, e] of CTX.GLOB_CACHE) if (e.base !== null && globWalkReaches(e, abs)) CTX.GLOB_CACHE.delete(gk);
  }
}
// Could the walk of a cached glob (from e.base, entering e.allowDir's folders) reach the file `abs` (both readCacheKey
// forms)? Only a hidden folder on the way (.specs, where the engine writes) proves it can't — anything else is "yes",
// so a cached result is dropped rather than risked.
function globWalkReaches(e, abs) {
  const rel = path.relative(e.base, abs);
  if (rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) return false;
  return rel.split(path.sep).slice(0, -1).every((n) => !n.startsWith(".") || (e.allowDir && e.allowDir(n)));
}
// A write the per-file bookkeeping can't follow (a folder moved or removed, a file edited in place): forget everything.
function invalidateReadCache() {
  if (CTX.READ_CACHE) CTX.READ_CACHE.clear();
  if (CTX.GLOB_CACHE) CTX.GLOB_CACHE.clear();
  CTX.TEMPLATE_MEMO = null;
  CTX.PACK_MEMO = null;
  CTX.XAC_MEMO = null;
}

function safeReaddir(p) {
  let names;
  try {
    // the read gate: a linked folder below .specs/ lists nothing; a listing's plain entries seed its memo (seedParts)
    if (gateNothing(specsReadGate(p))) names = [];
    else { const ents = fs.readdirSync(p, { withFileTypes: true }); seedParts(p, ents); names = ents.map((e) => e.name); }
  } catch {
    names = [];
  }
  return CTX.DRY_RUN ? dryListing(p, names.map((name) => ({ name }))).map((e) => e.name) : names; // + the dry run's writes
}

// Is `p` the root itself or inside it? path.relative, not `root + sep`: a drive root (C:\, or Q:\ from subst) already
// ends in a separator, and another drive comes back absolute.
function withinRoot(root, p) {
  const rel = path.relative(root, p);
  return rel === "" || (rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel));
}

const isDirSafe = (p) => {
  if (CTX.DRY_RUN) { const e = dryEntry(p); if (e) return !!e.dir; } // 1.25
  const g = specsReadGate(p); // below .specs/: the read gate's lstat (a linked folder is no folder of the specs)
  if (g) return !g.blocked && g.kind === "dir";
  return statIsDir(p);
};
const statIsDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
// Windows and macOS file systems are case-insensitive: `_Implements: SRC/App.js_` names src/app.js there.
const FOLD_CASE = process.platform === "win32" || process.platform === "darwin";
const toPosix = (p) => String(p).split(path.sep).join("/");

function isInsideDir(root, p) {
  const f = FOLD_CASE ? (s) => s.toLowerCase() : (s) => s;
  const r = f(root.endsWith(path.sep) ? root : root + path.sep);
  return f(p) === f(root) || f(p).startsWith(r);
}

// The real path of p even when it doesn't exist yet: the real path (fs.realpathSync.native — 8.3 short names, junctions
// and symlinks resolved) of its nearest EXISTING ancestor, plus the segments below it. null when nothing resolves (EACCES, ELOOP…:
// no answer). The probe's (mcp/lib/probe.js realPathLoose — the guards' readings of a path walk the same way): one copy.
const realPathLoose = (p) => PROBE.realPathLoose(p);
// THE project file by its real path (1.41.1; finish.js projectFile until then): `rel` — project-relative TEXT (a task's marker, a
// .state.json key, a baseline's file) — → its absolute path when it names a path inside the project by its text (a string, not
// blank, not absolute, no drive — `C:x` —, inside root, not root) AND by its real path (realPathLoose: an existing path's own, a
// missing one's nearest existing ancestor's — a file behind a junction out answers null whether or not it is there: no existence
// oracle) AND, below .specs/, not behind a link (the read gate); else null. rootReal: realRootOf(root).
function projectFileReal(root, rootReal, rel) {
  if (typeof rel !== "string" || !rel.trim() || path.isAbsolute(rel) || /^[A-Za-z]:/.test(rel)) return null;
  const abs = path.resolve(root, rel);
  if (abs === root || !isInsideDir(root, abs)) return null;
  const real = realPathLoose(abs);
  if (!real || !isInsideDir(rootReal, real)) return null;
  return specsReadBlocked(abs) ? null : abs;
}
const realRootOf = (root) => { try { return fs.realpathSync.native(root); } catch { return root; } };
// A network path in its plain UNC spelling (`\\?\UNC\host\share\…` and `\\.\UNC\…` → `\\host\share\…`), for a text comparison.
function plainUnc(p) {
  const s = String(p);
  const m = /^[\\/]{2}[?.][\\/]UNC[\\/]/i.exec(s);
  return m ? "\\\\" + s.slice(m[0].length) : s;
}
// Is network path p inside network folder root — decided on the TEXT alone, never a stat or realpath?
// Both are read as Windows paths (a UNC path is one): `\\?\UNC\` = `\\`, / = \, `..` resolved, case folded (SMB host and share
// names are case-insensitive). A local root or p → false. → the relative path ("" for root itself) | null.
function networkPathInside(root, p) {
  if (typeof root !== "string" || typeof p !== "string" || !isNetworkPath(root) || !isNetworkPath(p)) return null;
  const W = path.win32;
  const r = W.resolve(plainUnc(root)), q = W.resolve(plainUnc(p));
  if (!isNetworkPath(r) || !isNetworkPath(q)) return null;
  const rl = r.toLowerCase().replace(/\\+$/, ""), ql = q.toLowerCase();
  return ql === rl || ql.startsWith(rl + "\\") ? W.relative(r, q) : null;
}
// p spelled under root when it lies inside root — as text, or through an alias of either (an 8.3 short name
// `C:\Users\FIXTUR~1\…`, a junction, a symlink); null when it is outside. The text comparison answers first; the real
// paths are read only when it says "outside" (the guard hook calls this on every edit). Never throws.
// A NETWORK path on either side (isNetworkPath — an agent's Write to `\\host\share\a.js`, an absolute `_Implements:_`) is decided
// on the text alone: a realpath / stat of it opens an SMB connection to the host it names before the permission
// prompt — hanging on an unreachable host, and on Windows sending the user's NTLM credentials. Inside only under the same
// `\\host\share\…` prefix as root (a project living on a share stays guarded), the `\\?\UNC\` spelling read as the plain one.
function insideDirAlias(root, p) {
  if (isInsideDir(root, p)) return p;
  if (isNetworkPath(root) || isNetworkPath(p)) {
    const rel = networkPathInside(root, p);
    return rel == null ? null : rel ? path.join(root, rel) : root;
  }
  try {
    const rr = realPathLoose(root), rp = realPathLoose(p);
    if (rr && rp && isInsideDir(rr, rp)) return path.join(root, path.relative(rr, rp));
  } catch { /* the text answer stands */ }
  return null;
}
module.exports = { resolveProjectDir, unexpandedVar, expandHome, notProjectFolder, specsRoot, ensureDir, withDryRun, isDryRun, writeIfAbsent,
  writeFileAtomic, specWrite, removeSpecFile, removeEmptySpecDir, specsWriteBlock, gateRefusal, LOCK_FILE, withFeatureLock,
  featureLocked, featureBusyResult, withMoveLock, renameDirSync, removeLinkEntry, moveDirOrBusy, LOCK_IGNORE_LINES,
  ensureLockIgnore, specsDirOf, roadmapBusyResult, withRoadmapLock, withLockFile, logLockOf, guardedLockOf, featureFolderOf, specsAbove, ROADMAP_LOCK_FILE, readJson, isObj, jsonRel, shapeError, withReadCache,
  readCacheKey, specsFileContained, specsWriteContained, readContained, readIfExists, readFileHead, readFileHeads, decodeText, existsCached,
  existsRaw, CHANGE_FILE, changeAlias, readDirCached, forgetCached, invalidateReadCache, safeReaddir, withinRoot, isDirSafe,
  FOLD_CASE, toPosix, isInsideDir, realPathLoose, networkPathInside, insideDirAlias, isNetworkPath, PROBE_IO,
  specsReadBlocked, readBytes, readBytesFrom, specsStat, entryAt, projectFileReal, realRootOf, seedParts, journalMergedState, JOURNAL_WRITER, __link };
