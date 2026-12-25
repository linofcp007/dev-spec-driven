"use strict";

/**
 * dev-spec-driven — the project probe: is this a dev-spec project, and where is it? Zero-dependency (Node core only, never the
 * engine), so a hook's or the status line's check runs before — and most of the time instead of — the engine's ~100 ms load.
 *
 * ONE rule for every surface: the hooks' pre-checks (hooks/*.js, hooks/hook-utils.js), the CLI's engine-free walks
 * (cli/completion.js — the status line's probe and the shell completion) and the engine itself (engine/doctor.js isDevSpecDir is
 * this rule and engine/files.js nearestProject this walk, both read through the engine's view of the disk — files.js PROBE_IO, a
 * dry run's folders seen as made) — so a hook, the status line and the engine can never disagree on which
 * .specs/ is dev-spec's. (Until 1.26 there were four variants: a .specs/ holding only a classified feature was a project to the Stop
 * and observe hooks, not to the edit guard or the status line; a generated ROADMAP.md counted for two hooks only.)
 *
 * isDevSpecProject(dir) — <dir>/.specs is a folder holding at least one of
 *   - roadmap.json (spec_init writes it, and so does every engine write that makes, moves or changes a feature);
 *   - a steering/ folder (spec_init, steering_scaffold);
 *   - a ROADMAP.md that dev-spec generated (its AUTO-GENERATED marker — state.js RE_AUTOGEN — in the first 4,000 characters): a
 *     v1.8-era project has nothing else (no roadmap.json, steering/ or .state.json), and the save hook has served it since;
 *   - a feature folder — a folder whose name doesn't start with "." (the engine's own .execution/ and .removing-* tombstones are none;
 *     _archive/ holds its features one level down) — holding .state.json (1.9+) or classification.md (every spec_create).
 *   Not one: an empty or hand-made .specs/, another tool's (requirements.md / tasks.md folders without either file, no generated
 *   roadmap).
 *
 * Exports:
 *   isDevSpecProject(dir, io?)       the rule (io: the engine passes its own reads — a dry run's folders; default: the disk)
 *   specsHoldProject(root, io?)      its clauses besides roadmap.json, on a .specs/ folder (the guards' record's writer refuses them)
 *   nearestDevSpec(start, {maxUp, io})   the nearest folder at or above start whose .specs/ is dev-spec's (≤ maxUp = SESSION_MAX_UP
 *                                    levels)
 *   nearestSpecs(start, {maxUp, io}) the nearest folder at or above start holding any .specs/ folder
 *   nearestProject(start, {io})      the CLI's resolver walk (the engine's resolveProjectDir, through its own reads — files.js
 *                                    nearestProject): start itself with any .specs/, else the nearest dev-spec one above it
 *                                    (≤ PROJECT_MAX_UP levels)
 *   resolveProjectDir(arg, {env, io})   THE resolver: --project / projectDir > SPEC_PROJECT_DIR > CLAUDE_PROJECT_DIR > nearestProject >
 *                                    the working folder (files.js resolveProjectDir, the CLI's context and completion read it)
 *   notProjectFolder(dir, {env, home, win})   a filesystem root, the home folder or the OS's own folder (1.45.1): never the MCP
 *                                    server's default project
 *   sessionAnchors(env) · sessionProjects({cwd, anchors})   the session resolution the hooks share before the engine loads
 *   usable · unexpandedVar · expandHome · isNetwork          reading a folder value as the engine does (isNetwork IS files.js
 *                                    isNetworkPath)
 *   fsTargetPath · editTargets       a Write / Edit target as the file system reads it (guards.js guardTargetPath /
 *                                    approvalEditTargets ARE them; hooks/hook-utils.js re-exports them)
 *   shortNameOf · mayShortName · shortNamesRead · shortDirAt · winPathTrim · realPrefix · realPathLoose · longPath   Windows' own
 *                                    readings of a path (1.30.1): an 8.3 alias of a guarded name, Win32's trailing dots and spaces, the
 *                                    real path of the deepest existing folder (files.js realPathLoose IS this one); withFsMemo — one
 *                                    decision's memo of editTargets' readings and fs calls (the approval hook on an MCP call)
 *   utf16OrUtf8 · textOf · jsonOf · readText · readJsonFile · isUtf16   a file as the engine reads it (files.js decodeText)
 *   openRegular · readRegularText · readRegularJson   a regular file only (1.41.1, 1.42): never a link, a FIFO, a device, a folder
 *   the guards' shared readings (one copy for the hooks, before the engine loads, and the engine):
 *     trimSlashEnd · approvalPlain · approvalMayBe (APPROVAL_CANDIDATE_TESTS) · approvalCommandMayBe · RE_APPROVAL_VERB   the approval guard's pre-filter
 *     GIT_PATHSPEC_WRITERS · gitPathspecWrite   its git word (1.45): a work-tree write by a pathspec that may cover .specs/
 *     guardedFileOf · specsParentOf    the files the approval guard stands on, by path; the project a .specs/ path belongs to
 *     RATCHET_LADDERS · ladderRank · gitSites · siteRecordRead · ratchetEntryOf · ratchetFloorOf · ratchetFloorRaw · userGuardDefault ·
 *     ratchetMeta   the guards' floor (1.46): every repository a project lies in, the record in each common git dir, ONE parse of it
 *     OWN_MCP_PREFIX · approvalHookMatcher · mcpPathArgs · nodeFileUrlPath   every other MCP server's tool and its path arguments (hooks.json's
 *                                    matcher, 1.46 X-1); MCP_FILE_VERBS · isMcpFileTool   which of them also cover .specs/ as a folder
 *     observedNorm · observedBodies    the observe hook's pre-filter (evidence.js's observed runs)
 *   the CLI's flags before the engine loads (1.30): CLI_SWITCHES (the boolean switches — the CLI's BOOL_FLAGS and the approval guard's
 *     lexer) · closestName (the did-you-mean; the engine's IS it)
 *   the e2e tester's browser (1.46): E2E_PAGE_TOOLS · E2E_SERVERS · e2eHookMatcher (its tools, hooks.json's e2e matcher) ·
 *     RE_E2E_TESTER (its agent_type) · E2E_ORIGIN_FILE · isLoopbackUrl (hooks/e2e-hook.js's navigation rule)
 * A network or device path (\\host\share, //host/share, \\?\UNC\…) is never walked up: no stat climbs a share, and none is made on a
 * path only the agent named (the callers pass the session's own folders). mcp/tests/10-guards-probe.js checks every caller agrees.
 */

const fs = require("fs");
const path = require("path");

const SESSION_MAX_UP = 40; // folders a hook or the status line walks up (the engine's SESSION_MAX_UP and STATUS_MAX_UP)
const PROJECT_MAX_UP = 64; // folders the CLI's resolver walks up (nearestProject — the engine's resolveProjectDir too)
const WIN = process.platform === "win32";
const FOLD_CASE = WIN || process.platform === "darwin";

// A variable left unexpanded — any "${", a leading $NAME, a %NAME% (files.js unexpandedVar): such a value names no folder.
const RE_UNEXPANDED_VAR = /\$\{|^\$[A-Za-z_]|%[A-Za-z_][A-Za-z0-9_]*%/;
const unexpandedVar = (v) => RE_UNEXPANDED_VAR.test(String(v == null ? "" : v).trim());
// A usable folder value from Claude Code or the user (a payload cwd, CLAUDE_PROJECT_DIR, SPEC_PROJECT_DIR): a non-empty string, not a
// whole unexpanded ${VAR}, at most 4096 characters → trimmed, else null (the engine's sessionUsable).
const usable = (v) => (typeof v === "string" && v.trim() && !/^\$\{[^}]*\}$/.test(v.trim()) && v.length <= 4096 ? v.trim() : null);
// A leading ~ (alone, ~/ or ~ and a backslash) is the home folder (files.js expandHome): PowerShell 5.1 hands a native command its ~
// as typed, and an MCP argument or a JSON config is never expanded. ~user stays as written.
const RE_HOME_PREFIX = /^~(?=$|[\\/])/;
function expandHome(p) {
  const s = String(p == null ? "" : p);
  return RE_HOME_PREFIX.test(s) ? path.join(require("os").homedir(), s.slice(1)) : s;
}
// A network or device path — the ONE test (files.js isNetworkPath is this function): UNC `\\host\share`, `//host/share`,
// `\\?\UNC\host\share`, `\\.\UNC\…` open an SMB/WebDAV connection to whatever host they name (on Windows the redirector sends the
// user's NTLM credentials) and, a hook or the engine being synchronous, block until an unreachable host times out (a status line
// hung 7 minutes on a payload cwd `\\192.0.2.1\share`). Local: the extended/device forms of a drive path (`\\?\C:\…`, `\\.\C:\…`)
// and WSL's own hosts (`\\wsl$\…`, `\\wsl.localhost\…`). Other device paths (`\\.\pipe\…`, `\\?\Volume{…}\…`) are no project
// folder either. (A drive letter mapped to a share can't be told apart without I/O.)
function isNetwork(p) {
  const s = String(p).trim();
  if (!/^[\\/]{2}/.test(s)) return false;
  let rest = s.slice(2);
  if (/^[?.][\\/]/.test(rest)) {
    rest = rest.slice(2);
    if (/^[A-Za-z]:(?:[\\/]|$)/.test(rest)) return false; // \\?\C:\… — a local drive
    if (!/^UNC[\\/]/i.test(rest)) return true; // \\.\pipe\…, \\?\Volume{…}, \\?\GLOBALROOT\… — not a project folder
    rest = rest.slice(4);
  }
  const host = rest.split(/[\\/]/)[0].toLowerCase();
  return host !== "wsl$" && host !== "wsl.localhost";
}
// The share a network path lies on (`\\host\share`, lower case, `\\?\UNC\` read as `\\`), or null.
function shareOf(p) {
  if (!isNetwork(p)) return null;
  const s = String(p).replace(/\//g, "\\").replace(/^\\\\\?\\UNC\\/i, "\\\\");
  const m = /^\\\\([^\\]+)\\([^\\]+)/.exec(s);
  return m ? ("\\\\" + m[1] + "\\" + m[2]).toLowerCase() : null;
}
// (1.62) Does a path a project's own file names (a `.git` file's gitdir, a commondir) lie on a host the folder d does not? Such a path is
// never touched: a folder from a zip whose `.git` says `gitdir: //host/x` had every hook knock on that host. A folder on that same share (by
// its own path or its real one: a mapped drive) keeps its repository. This computer's own drive written as a share (`//localhost/c$/…`, its
// name or a loopback address for the host) is no other host: read as such, a respelled gitdir would hide a lowered guards' record (1.55 R4FIX).
function foreignShare(p, d) {
  if (!isNetwork(p)) return false;
  const s = shareOf(p), own = s === null ? null : /^\\\\([^\\]+)\\[a-z]\$$/.exec(s);
  if (own && (own[1] === "localhost" || /^127(?:\.\d{1,3}){3}$/.test(own[1]) || own[1] === require("os").hostname().toLowerCase())) return false;
  return s === null || (s !== shareOf(d) && s !== shareOf(realPathLoose(d) || d));
}

// ---- a Write / Edit target as the file system reads it ----------------------------------------------------------------------
// The edit guard's and the approval guard's reading (engine/guards.js guardTargetPath / approvalEditTargets ARE these; the approval
// hook's pre-check reads them through hooks/hook-utils.js before the engine loads).
// A target as the Windows file system reads it (win: process.platform === "win32" by default; elsewhere ':' is a file name
// character and /c/ a folder): an NTFS stream suffix on the last segment is dropped — `a.ts::$DATA` IS a.ts, `a.ts:x` /
// `a.ts:x:$DATA` a stream of it (an edit of it all the same) — and Git Bash's `/c/…` is `C:/…` (`//host` untouched). Both were read
// as no code / outside the project and allowed with the guard on.
function fsTargetPath(p, win = process.platform === "win32") {
  let s = String(p);
  if (!win) return s;
  const m = /^\/([A-Za-z])(?=\/|$)/.exec(s);
  if (m) s = m[1].toUpperCase() + ":" + (s.slice(2) || "/");
  const cut = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\")) + 1; // the last segment
  const from = cut === 0 && /^[A-Za-z]:/.test(s) ? 2 : 0; // a drive-relative "C:a.ts" keeps its drive
  const i = s.indexOf(":", cut + from);
  return i > cut ? s.slice(0, i) : s;
}
// A Write / Edit target (absolute, or relative to the payload's cwd) → the paths the file system reads it as: [resolved] (`./`, `..`
// and a stream suffix taken out — `.specs/./roadmap.json`, `.specs/alpha/../roadmap.json`, `roadmap.json::$DATA` were matched as text
// and allowed) plus, on every platform, its real path (longPath — the deepest existing folder's, ≤ EDIT_MAX_UP levels up, + the rest): an
// 8.3 short name (`ROADMA~1.JSO`, `STATE~1.JSO`, `SPECS~1/newfeat/.state.json` — a folder Write makes) and a folder linked to .specs/ or
// to a feature folder (`ln -s .specs sx` → `sx/roadmap.json` IS .specs/roadmap.json); on win32 also Win32's reading of a trailing dot /
// space (winPathTrim — Node keeps `roadmap.json.`, another MCP server's file tool in Python or .NET writes roadmap.json: fail closed).
// Never a disk call on a network path: a relative path under a network cwd, and a network path, are read as text (the 8.3 rule).
// Inside withFsMemo (below) a target's readings are kept per (fp, cwd, win) — an identical string is read once — and its fs work goes
// through the memo.
const EDIT_MAX_UP = 16;
function editTargets(fp, cwd, win = process.platform === "win32") {
  const M = FS_MEMO;
  const key = M ? (win ? "1" : "0") + "\u0000" + String(cwd) + "\u0000" + String(fp) : null;
  if (M && M.targets.has(key)) return M.targets.get(key).slice();
  const s = fsTargetPath(String(fp).trim(), win);
  const c = usable(cwd);
  const text = isNetwork(s) ? s : c && isNetwork(c) && !path.isAbsolute(s) && !/^[A-Za-z]:/.test(s) ? trimSlashEnd(c) + "/" + s : null;
  const out = [];
  const add = (t) => { if (t && !out.includes(t)) out.push(t); };
  if (text !== null) { // a network path, or relative to a network cwd: text only
    add(text);
    if (win) { const t = winPathTrim(text); add(t); add(shortNamesRead(t)); }
  } else {
    const base = c && !isNetwork(c) ? path.resolve(fsTargetPath(c, win)) : process.cwd();
    let abs = null;
    try { abs = path.resolve(base, s); } catch { add(s); }
    if (abs !== null) {
      add(abs);
      for (const t of win ? [abs, winPathTrim(abs)] : [abs]) { add(t); for (const l of [].concat(longPath(t, win, EDIT_MAX_UP, M))) add(l); }
    }
  }
  if (M) M.targets.set(key, out.slice());
  return out;
}

// ---- Windows' own readings of a path: 8.3 short names, trailing dots and spaces (1.30.1) ----------------------------------------
// NTFS gives every name that is not 8.3 already a short alias — `.specs` SPECS~1, `roadmap.json` ROADMA~1.JSO, `.guardian` GUARDI~1,
// `baseline.json` BASELI~1.JSO — and every program opens a file by either name (cmd.exe, PowerShell, Git Bash, Node's own calls). The
// guards read a shell command's paths as TEXT, so `cp evil SPECS~1/guardian.cjs`, `echo x > GUARDI~1/BASELI~1.JSO` wrote what they stand
// on unseen (review 9 3b, a known limit until 1.30.1). And Win32 — cmd.exe, PowerShell, any native program, not Node or Git Bash — drops
// a segment's trailing dot and the last segment's trailing dots and spaces: `Set-Content .specs\roadmap.json. x` writes roadmap.json.
// Linux and macOS have neither: `SPECS~1` and `roadmap.json.` are other names there (every caller passes `win`).
// The names the guards stand on — a guarded file, a folder holding them, dev-guardian's CLI — each with its 8.3 parts: the name
// without its leading dots and inner dots, upper case, and the extension's first 3 characters.
const SHORT_NAME_LONGS = [".specs", ".guardian", ".execution", "roadmap.json", ".state.json", "observed.jsonl", "guardian.cjs", "baseline.json",
  "dev-guardian.mjs"];
const SHORT_PARTS = SHORT_NAME_LONGS.map((long) => {
  const s = long.replace(/^\.+/, "").toUpperCase();
  const dot = s.lastIndexOf(".");
  return { long, base: (dot < 0 ? s : s.slice(0, dot)).replace(/\./g, ""), ext: dot < 0 ? "" : s.slice(dot + 1, dot + 4) };
});
// One path segment → the guarded name it may be the 8.3 alias of, else null. The rule, fail closed (an alias of a missing file may be
// made for it): `<base>~<N>[.<ext>]` with base 1–6 characters that start the long name's (`SPECS~1`, `GUARDI~2`, `SPEC~10`) — or, past
// four collisions, its first two and 4 hex digits (`SP1A2B~1`) — and ext the long name's first 3 (none for none), case-blind.
const RE_SHORT_SEG = /^([^~.\\/]{1,6})~(\d{1,6})(?:\.([^.~\\/]{1,3}))?$/;
function shortNameOf(seg) {
  const m = RE_SHORT_SEG.exec(String(seg));
  if (!m) return null;
  const b = m[1].toUpperCase(), ext = (m[3] || "").toUpperCase();
  for (const L of SHORT_PARTS) {
    if (L.ext !== ext) continue;
    if (L.base.startsWith(b) || (b.length === 6 && b.slice(0, 2) === L.base.slice(0, 2) && /^[0-9A-F]{4}$/.test(b.slice(2)))) return L.long;
  }
  return null;
}
// (1.52) May the segment be the 8.3 alias of the name `long`, whatever it is (a project's folder)? By the same rule, with no extension read;
// a name with a character NTFS puts another in place of (a blank, `+`, a letter past ASCII …): by its first letter, or past one so, yes.
function mayShortOf(seg, long) {
  const m = RE_SHORT_SEG.exec(String(seg));
  if (!m) return false;
  const a = m[1].toUpperCase(), b = String(long).replace(/^\.+/, "").toUpperCase().replace(/ /g, "");
  if (/^[A-Z0-9_$%'@!(){}^#&.-]+$/.test(b)) { const n = b.replace(/\.[^.]*$/, "").replace(/\./g, ""); return n.startsWith(a) || (a.length === 6 && n.startsWith(a.slice(0, 2)) && /^[0-9A-F]{4}$/.test(a.slice(2))); }
  return !/^[A-Z0-9]/.test(b) || a[0] === b[0];
}
// May a text hold such an alias — a word starting with a short base (or the hash form) and `~<digit>`? The pre-filters' test (a superset
// of shortNameOf on each segment: the extension is not read), one pass: each alternative is a few fixed characters.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
const RE_SHORT_MAYBE = new RegExp("(?<![A-Za-z0-9])(?:" + [...new Set(SHORT_PARTS.flatMap((L) => {
  const b = L.base.slice(0, 6);
  let chain = "";
  for (let i = b.length - 1; i >= 1; i--) chain = "(?:" + escapeRe(b[i]) + chain + ")?";
  return [escapeRe(b[0]) + chain, escapeRe(L.base.slice(0, 2)) + "[0-9A-Fa-f]{4}"];
}))].join("|") + ")~\\d", "i");
const mayShortName = (text) => RE_SHORT_MAYBE.test(String(text));
// (1.51) The aliases a guarded name may have by the sequential rule (`<base 6>~1` … `~9`, its extension's first 3), lower case: what
// Windows' own file search (cmd.exe's wildcards, Windows PowerShell's -Filter) also matches a wildcard against. [] for another name.
const SHORT_SEQ = new Map(SHORT_PARTS.map((L) => [L.long, Array.from({ length: 9 }, (_, d) => (L.base.slice(0, 6) + "~" + (d + 1) + (L.ext ? "." + L.ext : "")).toLowerCase())]));
const shortAliasesOf = (long) => SHORT_SEQ.get(long) || [];
// …anywhere in a command's plain text, whatever stands before it (approvalPlain takes the separator out; an option's letter). The
// pre-filter's only: a path's own segment is read by mayShortName — on a path this one would spend the command's file-system reads.
const RE_SHORT_IN = new RegExp(RE_SHORT_MAYBE.source.replace("(?<![A-Za-z0-9])", ""), "i");
const mayShortIn = (text) => RE_SHORT_IN.test(String(text));
// A path with each segment that is such an alias read as its long name (text only — the 8.3 rule), separators kept.
function shortNamesRead(p) {
  const s = String(p);
  if (!mayShortName(s)) return s;
  let out = "", start = 0;
  for (let i = 0; i <= s.length; i++) {
    if (i < s.length && !isSlashCode(s.charCodeAt(i))) continue;
    const seg = s.slice(start, i);
    out += (shortNameOf(seg) || seg) + (i < s.length ? s[i] : "");
    start = i + 1;
  }
  return out;
}
// A path as Win32 reads it (Microsoft's path normalization — cmd.exe, PowerShell, a native program; Node's file calls go around it
// through `\\?\`): a segment ending in ONE period loses it (`.specs.\x` IS .specs\x; `a..` stays), the last segment loses its trailing
// periods and spaces (`roadmap.json. .` IS roadmap.json); `.` / `..` stay. And NTFS reads a folder segment's stream designation as the
// folder itself — `.specs::$INDEX_ALLOCATION\roadmap.json` IS .specs\roadmap.json (cmd.exe, .NET, Node alike; checked on Windows 11):
// a segment's `:<stream>` suffix is dropped (a drive's `C:` stays; the last segment's is fsTargetPath's). One pass (each segment's tail
// walked once from its end).
function winPathTrim(p) {
  const s = String(p);
  let out = "", start = 0;
  for (let i = 0; i <= s.length; i++) {
    if (i < s.length && !isSlashCode(s.charCodeAt(i))) continue;
    let seg = s.slice(start, i);
    const colon = i < s.length && !/^[A-Za-z]:$/.test(seg) ? seg.indexOf(":", start === 0 && /^[A-Za-z]:/.test(seg) ? 2 : 0) : -1;
    if (colon > 0) seg = seg.slice(0, colon);
    if (seg !== "." && seg !== "..") {
      if (i === s.length) {
        let e = seg.length;
        while (e > 0 && (seg.charCodeAt(e - 1) === 46 || seg.charCodeAt(e - 1) === 32)) e--;
        if (e > 0) seg = seg.slice(0, e);
      } else if (seg.length > 1 && seg.charCodeAt(seg.length - 1) === 46 && seg.charCodeAt(seg.length - 2) !== 46) seg = seg.slice(0, -1);
    }
    out += seg + (i < s.length ? s[i] : "");
    start = i + 1;
  }
  return out;
}
// The real path of an absolute local path even when it doesn't exist (yet): fs.realpathSync.native — 8.3 short names, junctions and
// symlinks resolved — of its deepest existing ancestor, at most maxUp levels up (default 256), → { real, rest: [the segments below it] },
// or null (nothing resolved within maxUp; an answer other than "not there" — EACCES, ELOOP: no answer). files.js realPathLoose IS
// realPathLoose here. M: one decision's memo (withFsMemo, below — editTargets' callers only): each realpath read once, and a name in a
// folder the memo reads as composable answered by the folder's real path + the name (`composed`), no call of its own.
function realPrefix(p, maxUp = 256, M = null) {
  let cur = path.resolve(p);
  const rest = [];
  for (let i = 0; i <= maxUp; i++) {
    const up = path.dirname(cur);
    if (M) {
      const how = up === cur ? "own" : nameIn(up, path.basename(cur), M);
      const real = how === "compose" ? memoReal(up, M) : undefined;
      if (typeof real === "string") return { real, rest: [path.basename(cur), ...rest], composed: true };
      const r = how === "missing" ? null : memoReal(cur, M);
      if (typeof r === "string") return { real: r, rest };
      if (r === false) return null;
    } else {
      try {
        return { real: fs.realpathSync.native(cur), rest };
      } catch (e) {
        if (!e || (e.code !== "ENOENT" && e.code !== "ENOTDIR")) return null;
      }
    }
    if (up === cur) return null;
    rest.unshift(path.basename(cur));
    cur = up;
  }
  return null;
}
const realPathLoose = (p, maxUp) => { const r = realPrefix(p, maxUp); return r ? path.join(r.real, ...r.rest) : null; };
// An absolute path as the file system reads it, beyond its text: the real path of its deepest existing ancestor (realPrefix, ≤ maxUp
// levels) and the segments below it — on win32 each 8.3 alias among them read by the rule (shortNameOf: a missing SPECS~1 may be made for
// .specs — fail closed); nothing resolved: the text by that rule (win32), else null. Never a disk call on a network path. M (editTargets
// inside withFsMemo): a name the memo composed also reads, on win32, as its text by that rule — what the name's own call read when it
// failed — so the memo's reading is never quieter than the call it saves ([the real reading, the text's]).
function longPath(abs, win = process.platform === "win32", maxUp, M = null) {
  const r = isNetwork(abs) ? null : realPrefix(abs, maxUp, M);
  if (!r) return win ? shortNamesRead(abs) : null;
  const long = r.rest.length ? path.join(r.real, ...r.rest.map((x) => (win && shortNameOf(x)) || x)) : r.real;
  return r.composed && win ? [long, shortNamesRead(abs)] : long;
}

// ---- one decision's file-system memo (FX1-X1, review 1 R1-MCPX1-01) -------------------------------------------------------------
// X-1 reads EVERY string of another MCP server's input as a path, with no bound (lesson 9): a sheet's 10,000 cells cost ~4 fs calls each
// (each cell's realpath and its folder's, twice on win32) and the approval hook passed its deadline — an ask, whatever the level, with no
// dev-spec project at all. Inside withFsMemo (the approval hook's decision on an MCP call: its walk and the engine's), editTargets keeps
// each string's readings, every realpath is made once, and a folder asked about a SECOND distinct name is listed once (folderState):
//   - a folder that isn't there (ENOENT / ENOTDIR): no name in it is — no call of its own ("missing");
//   - a "clean" folder: no name in it leads anywhere guarded, so a name there reads as the folder's real path + the name ("compose") —
//     the entry it names (by its spelling, in another case: every guarded reading is case-blind) or none (realPrefix's own reading).
//     Clean: every entry a plain file or folder, or (≤ FOLDER_ODD_MAX of them) a link / junction / other entry whose real path names
//     neither .specs nor .guardian; and, for a name that may be an 8.3 short name (RE_MAY_83 — a hand-set one may be any such name, on
//     NTFS and on FAT), neither the folder's real path nor any entry names .specs or .guardian (an alias of one would read as the plain
//     name). Anything else — a folder listed with an error, more odd entries, a link into .specs — is "own": the name's own call.
// So N strings under one folder cost O(N) string work and a few fs calls (its listing and realpath); a name the memo can't settle costs
// its own call, once. Outside withFsMemo nothing is kept: the MCP server and the CLI read the disk on every call.
const FOLDER_ODD_MAX = 32;
const RE_MAY_83 = /^[^.]{1,8}(?:\.[^.]{1,3})?$/;
const RE_GUARDED_TEXT = /\.(?:specs|guardian)/i;
let FS_MEMO = null;
function withFsMemo(fn) {
  if (FS_MEMO) return fn();
  FS_MEMO = { targets: new Map(), real: new Map(), names: new Map(), folders: new Map() };
  try { return fn(); } finally { FS_MEMO = null; }
}
// fs.realpathSync.native(p) once per memo → the real path, null (ENOENT / ENOTDIR: not there) or false (any other answer).
function memoReal(p, M) {
  if (M.real.has(p)) return M.real.get(p);
  let r;
  try { r = fs.realpathSync.native(p); } catch (e) { r = e && (e.code === "ENOENT" || e.code === "ENOTDIR") ? null : false; }
  M.real.set(p, r);
  return r;
}
// A name asked about in a folder → "compose" | "missing" | "own" (above). The first distinct name in a folder is always "own": a path
// argument alone costs what it cost without the memo, and only a folder named twice is listed.
function nameIn(dir, name, M) {
  const first = M.names.get(dir);
  if (first === undefined) { M.names.set(dir, name); return "own"; }
  if (first !== true && first === name) return "own";
  M.names.set(dir, true);
  let st = M.folders.get(dir);
  if (st === undefined) M.folders.set(dir, (st = folderState(dir, M)));
  if (st === "missing" || st === "clean") return st === "clean" ? "compose" : "missing";
  return st === "clean-long" && !RE_MAY_83.test(name) ? "compose" : "own";
}
// A folder → "missing" | "clean" | "clean-long" (clean, but it or an entry names .specs / .guardian: only a name no 8.3 alias can be
// composes) | "own".
function folderState(dir, M) {
  let ents;
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return e && (e.code === "ENOENT" || e.code === "ENOTDIR") ? "missing" : "own"; }
  const real = memoReal(dir, M);
  if (typeof real !== "string") return "own";
  let st = RE_GUARDED_TEXT.test(real) ? "clean-long" : "clean", odd = 0;
  for (const d of ents) {
    if (RE_GUARDED_TEXT.test(d.name)) st = "clean-long";
    if (d.isFile() || d.isDirectory()) continue;
    if (++odd > FOLDER_ODD_MAX) return "own";
    const t = memoReal(path.join(dir, d.name), M);
    if (typeof t === "string" && RE_GUARDED_TEXT.test(t)) return "own";
  }
  return st;
}
// The first segment of a path that is an 8.3 alias of .specs or .guardian → its index in the text, else -1 (specsParentOf, the approval
// hook's candidate projects).
function shortDirAt(p) {
  const s = String(p);
  if (!mayShortName(s)) return -1;
  for (let i = 0, start = 0; i <= s.length; i++) {
    if (i < s.length && !isSlashCode(s.charCodeAt(i))) continue;
    const long = shortNameOf(s.slice(start, i));
    if (long === ".specs" || long === ".guardian") return start;
    start = i + 1;
  }
  return -1;
}

// ---- a file as the engine reads it -----------------------------------------------------------------------------------------
// Bytes → text: a UTF-16 BOM decides (LE / BE; an odd trailing byte dropped), anything else is UTF-8 (Windows PowerShell 5.1's
// Out-File and `>` write UTF-16).
function utf16OrUtf8(buf) {
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return buf.toString("utf16le", 0, buf.length - (buf.length % 2));
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) return Buffer.from(buf.subarray(0, buf.length - (buf.length % 2))).swap16().toString("utf16le");
  return buf.toString("utf8");
}
// Bytes → their text without a BOM; → the JSON they hold (throws when it doesn't parse).
function textOf(buf) {
  const t = utf16OrUtf8(buf);
  return t.charCodeAt(0) === 0xfeff ? t.slice(1) : t;
}
const jsonOf = (buf) => JSON.parse(textOf(buf));
// A file's text, decoded, without its BOM; a JSON file, decoded and parsed. Both throw as fs.readFileSync does (a missing file:
// ENOENT) — and the second on a file that doesn't parse.
const readText = (file) => textOf(fs.readFileSync(file));
const readJsonFile = (file) => jsonOf(fs.readFileSync(file));
const isUtf16 = (buf) => buf.length >= 2 && ((buf[0] === 0xff && buf[1] === 0xfe) || (buf[0] === 0xfe && buf[1] === 0xff));
// A file opened only when it is a REGULAR one → its fd (the caller closes it), or null: a FIFO, a device, a socket, a folder. Opened
// with O_NONBLOCK where the platform has it (opening a FIFO never waits for a writer), then judged by the fd's own fstat (a swap
// after a stat shows there). Throws as fs.openSync does (a missing file: ENOENT). 1.41.1 (review 2, R2H-F1): a FIFO named
// roadmap.json or ROADMAP.md under a folder a command names kept the approval hook's worker in one read that never returns — and
// Node joins its workers at exit, so the hook went past Claude Code's timeout.
function openRegular(file) {
  let fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0));
  try {
    if (fs.fstatSync(fd).isFile()) { const out = fd; fd = null; return out; }
    return null;
  } finally {
    if (fd !== null) try { fs.closeSync(fd); } catch { /* closed */ }
  }
}
// A regular file's text, decoded (readText), or null when it is no regular file (openRegular).
function readRegularText(file) {
  const fd = openRegular(file);
  if (fd === null) return null;
  try { return textOf(fs.readFileSync(fd)); } finally { try { fs.closeSync(fd); } catch { /* closed */ } }
}
// (1.42 B142-13) The hooks' raw JSON read: opened only when its lstat says a REGULAR file (head()'s rule, the approval hook's 1.41.1 one),
// then judged by the fd's own fstat (readRegularText: a swap after the lstat shows there) → the parsed value, or undefined — no such
// file, a link, a FIFO, a device, a folder, or an lstat that throws. Throws when the JSON doesn't parse, or the open fails. Each hook
// keeps its own "no file" answer (the guard: the user's default; the Stop gate: the user's option; the observe hook: no checks). A FIFO
// roadmap.json kept a hook in one open waiting for a writer — the observe hook is async, so Claude Code never killed it.
function readRegularJson(file) {
  try { if (!fs.lstatSync(file).isFile()) return undefined; } catch { return undefined; }
  const text = readRegularText(file);
  return text === null ? undefined : JSON.parse(text);
}

// ---- the rule ---------------------------------------------------------------------------------------------------------------
// The marker every file dev-spec generates carries (state.js RE_AUTOGEN — mcp/tests/10-guards-probe.js checks they are the same).
const RE_AUTOGEN = /AUTO-GE(?:NERATED|RADO|NERADO) (?:by|por) dev-spec/;
const HEAD_CHARS = 4000;
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
// A file's first HEAD_CHARS characters (one bounded read, decoded as the engine decodes — files.js readFileHead), else "" — a
// regular file only (openRegular: a FIFO named ROADMAP.md is never read), and only opened when its lstat says one (review 3, R3H-F3):
// a link, a FIFO, a device or an lstat that throws (a Linux FIFO through \\wsl.localhost\: EISDIR — win32 opens with no O_NONBLOCK).
function head(file) {
  let fd = null;
  try {
    if (!fs.lstatSync(file).isFile()) return "";
    fd = openRegular(file);
    if (fd === null) return "";
    const buf = Buffer.alloc(HEAD_CHARS * 4);
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    return textOf(buf.subarray(0, n)).slice(0, HEAD_CHARS);
  } catch {
    return "";
  } finally {
    if (fd !== null) try { fs.closeSync(fd); } catch { /* closed */ }
  }
}
// The disk as the rule reads it. folders(p): the names of p's entries that may be folders (a file holds no .state.json) — one
// readdir, no stat per file; head(p): a file's first characters. The engine passes its own reads (a dry run's folders seen as made).
const DISK = {
  isDir,
  exists: (p) => fs.existsSync(p),
  head,
  folders: (p) => { try { return fs.readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory() || d.isSymbolicLink()).map((d) => d.name); } catch { return []; } },
};
// Is <dir>/.specs/ dev-spec's? The rule (the header above): roadmap.json, a steering/ folder, a generated ROADMAP.md, or a feature
// folder (no "." prefix) holding .state.json or classification.md. Cheapest first: a folder without .specs/ costs one stat; a
// project, two; only a .specs/ with neither roadmap.json nor steering/ reads more.
function isDevSpecProject(dir, io = DISK) {
  if (typeof dir !== "string" || !dir) return false;
  const root = path.join(dir, ".specs");
  if (!io.isDir(root)) return false;
  return io.exists(path.join(root, "roadmap.json")) || specsHoldProject(root, io);
}
// The rule's clauses besides roadmap.json, on a .specs/ folder `root`: a steering/ folder, a generated ROADMAP.md or a feature folder —
// what a project holds and the guards' record (a .specs/roadmap.json in git's common dir) never does: the record's writer
// (guards.js writeSite, 1.46.1) refuses such a folder. until (1.57, the after-check's raise: ms): past it, it throws.
function specsHoldProject(root, io = DISK, until = Infinity) {
  if (io.isDir(path.join(root, "steering"))) return true;
  if (RE_AUTOGEN.test(io.head(path.join(root, "ROADMAP.md")) || "")) return true;
  return io.folders(root).some((n) => {
    if (Date.now() >= until) throw new Error("too many folders to look at in time");
    return !n.startsWith(".") && (io.exists(path.join(root, n, ".state.json")) || io.exists(path.join(root, n, "classification.md")));
  });
}
// (1.52) The dev-spec projects a folder removed whole takes with it: the folder itself, and those directly in it — never one behind a link
// there (a workspace's link in node_modules: a removal takes the link alone — robocopy goes through it: shell-folders.js linksIn). Never a network path.
function projectsIn(dir) {
  if (isNetwork(dir)) return [];
  let names;
  try { names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.isSymbolicLink()).map((d) => d.name); } catch { return []; }
  let at = dir;
  try { at = fs.realpathSync.native(dir); } catch { /* as named */ } // (behind a link: the projects' own paths, never the link's)
  const under = at.endsWith(path.sep) ? at : at + path.sep, all = [at, ...names.map((n) => under + n)]; // (a readdir's own names: one folder below)
  return all.filter((d) => isDevSpecProject(d));
}

// ---- where it is ------------------------------------------------------------------------------------------------------------
// The nearest folder at or above `start` (≤ opts.maxUp levels, default SESSION_MAX_UP) whose .specs/ is dev-spec's, else null. An
// unusable start → null; a network path → itself when it is one (never walked up the share). opts.io: the disk as the rule reads it
// (isDevSpecProject's io — default: the disk).
function nearestDevSpec(start, opts = {}) {
  const s = usable(start);
  if (!s) return null;
  const io = opts.io || DISK;
  if (isNetwork(s)) return isDevSpecProject(s, io) ? path.resolve(s) : null;
  let d = path.resolve(s);
  for (let i = 0, max = opts.maxUp || SESSION_MAX_UP; i < max; i++) {
    if (isDevSpecProject(d, io)) return d;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return null;
}
// The nearest folder at or above `start` (≤ opts.maxUp levels, default SESSION_MAX_UP) holding a .specs/ folder at all — dev-spec's
// or not —, else null. A network path is itself, as it is — never stat'ed here, nor walked (its reader decides). opts.io: as
// nearestDevSpec's.
function nearestSpecs(start, opts = {}) {
  const s = usable(start);
  if (!s) return null;
  if (isNetwork(s)) return s;
  const io = opts.io || DISK;
  let d = path.resolve(s);
  for (let i = 0, max = opts.maxUp || SESSION_MAX_UP; i < max; i++) {
    if (io.isDir(path.join(d, ".specs"))) return d;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return null;
}
// The CLI's resolver walk (files.js nearestProject — where `dev-spec <cmd>` acts with no --project / SPEC_PROJECT_DIR /
// CLAUDE_PROJECT_DIR): `start` itself when it holds any .specs/ folder (one made by hand before init), else the nearest folder above
// it whose .specs/ is dev-spec's (≤ PROJECT_MAX_UP levels in all), else null. A network path → null (never walked). opts.io: as
// nearestDevSpec's (the engine passes its own reads).
function nearestProject(start, opts = {}) {
  const s = usable(start);
  if (!s || isNetwork(s)) return null;
  return nearestSpecs(s, { maxUp: 1, io: opts.io }) || nearestDevSpec(s, { maxUp: PROJECT_MAX_UP, io: opts.io });
}
// The project folder every surface works in — THE resolver (files.js resolveProjectDir is it through the engine's reads; the CLI's
// context and its completion read it without the engine, 1.30.1): the explicit argument (--project, a tool's projectDir) >
// SPEC_PROJECT_DIR > CLAUDE_PROJECT_DIR > the nearest folder at or above the working one holding a dev-spec .specs/ (nearestProject) >
// the working folder. A value that is empty or holds an unexpanded variable falls through; a leading ~ is the home folder.
// opts: { env (default process.env), io (nearestProject's) }.
function resolveProjectDir(arg, opts = {}) {
  const env = opts.env || process.env;
  const use = (v) => (v != null && String(v).trim() && !unexpandedVar(v) ? String(v).trim() : null);
  const dir = use(arg) || use(env.SPEC_PROJECT_DIR) || use(env.CLAUDE_PROJECT_DIR);
  if (dir) return path.resolve(expandHome(dir));
  const cwd = path.resolve(process.cwd());
  return nearestProject(cwd, { io: opts.io }) || cwd;
}
// (1.45.1) A folder no project lives in — never the MCP server's default project when its host named none: a filesystem root, the
// home folder, or the operating system's own folder (win32: %SystemRoot% / %windir% and every folder below it). Claude Desktop starts
// a plugin's MCP server in its own working folder — C:\Windows\System32 (the MSIX app), / on macOS —, and spec_init scaffolded .specs/
// there. Compared by real path (an 8.3 name, a link — of the deepest existing folder: realPathLoose), case-folded on Windows and macOS; a
// network path is read on its text only (never a disk call). opts: { env (SystemRoot / windir; default process.env), home (default
// os.homedir()), win (default the platform) }. With neither SystemRoot nor windir usable in the env (a host that scrubs it), the system
// folder is C:\Windows — Windows' default; one installed on another drive is then not seen.
// Not an app's install folder (no property tells one apart): the server's other rule — a host that left the plugin's
// ${CLAUDE_PROJECT_DIR} unexpanded named no project — covers the plugin wherever its host starts it.
const WIN_DEFAULT_SYSTEM_ROOT = "C:\\Windows";
function notProjectFolder(dir, opts = {}) {
  const env = opts.env || process.env;
  const win = opts.win === undefined ? WIN : opts.win === true;
  const fold = win || FOLD_CASE;
  const key = (p) => {
    const r = path.resolve(p);
    const real = isNetwork(r) ? null : realPathLoose(r); // nothing resolved (no answer): its text
    return fold ? (real || r).toLowerCase() : real || r;
  };
  const isRoot = (p) => path.parse(p).root === p;
  const d = path.resolve(String(dir));
  const k = key(d);
  if (isRoot(d) || isRoot(k)) return true;
  const home = opts.home === undefined ? require("os").homedir() : opts.home;
  if (typeof home === "string" && home.trim() && k === key(home.trim())) return true;
  if (!win) return false;
  const named = [env.SystemRoot, env.windir, env.SYSTEMROOT, env.WINDIR].map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((sys) => sys && path.isAbsolute(sys) && !isNetwork(sys));
  for (const sys of named.length ? named : [WIN_DEFAULT_SYSTEM_ROOT]) {
    const s = key(sys);
    if (k === s || k.startsWith(s.endsWith(path.sep) ? s : s + path.sep)) return true;
  }
  return false;
}

// ---- the session -------------------------------------------------------------------------------------------------------------
// The session's anchors, each usable one in this order: CLAUDE_PROJECT_DIR (where Claude Code started — the plugin's MCP server works
// there) and SPEC_PROJECT_DIR.
const sessionAnchors = (env = process.env) => [env.CLAUDE_PROJECT_DIR, env.SPEC_PROJECT_DIR].map(usable).filter(Boolean);
const folderKey = (d) => (FOLD_CASE ? d.toLowerCase() : d);
// The dev-spec projects a hook event may be about — the raw pre-check every hook runs before the engine loads: the nearest one at or
// above the payload's cwd (≤ opts.maxUp levels — a cd'd subfolder, a worktree's copy; a network cwd only itself), then each anchor that
// is one; distinct (case folded where the file system folds it). opts: { cwd, anchors (default: sessionAnchors()), maxUp }. [] means
// spec.sessionProject finds nothing either (it walks at most as far, and maps a worktree to its checkout only from a folder found
// here); otherwise the engine picks THE project among them or that mapping.
function sessionProjects(opts = {}) {
  const anchors = Array.isArray(opts.anchors) ? opts.anchors.map(usable).filter(Boolean) : sessionAnchors();
  const found = [nearestDevSpec(opts.cwd, { maxUp: opts.maxUp })];
  for (const a of anchors) { const d = path.resolve(a); if (isDevSpecProject(d)) found.push(d); }
  const seen = new Set();
  return found.filter((d) => d && !seen.has(folderKey(d)) && seen.add(folderKey(d)));
}

// ---- the guards' shared readings ----------------------------------------------------------------------------------------------
// ONE copy each for the hooks (before the engine loads) and the engine (guards.js, evidence.js) — renamed copies drifted where no
// test could see them (review 8, ds-maint finding 4). Every scan here is LINEAR in its input: a hook that runs past its timeout lets
// the tool call through (code.claude.com/docs/en/hooks), so a pattern that rescans a run from each of its starts is a way past the
// guard — /(?:^|[=,(])\.[^\s/]*[*?]/ on `=.=.=.…`: 120 K characters cost the approval hook 16.7 s against its 10 s timeout (review 8,
// ds-security finding 3). The rule for a pattern a hook runs on payload text: no run class that holds its own start delimiter, no
// `[\\/]+$`-style tail, no nested quantifier — scan the delimiter-free runs once, or walk the text by hand. mcp/tests/
// 10-guards-hooks-cost.js times each reader on growing hostile inputs (the ratio, never milliseconds).

const isSlashCode = (c) => c === 47 || c === 92;
// A text without its trailing slashes / backslashes — one pass from the end.
function trimSlashEnd(s) {
  const t = String(s);
  let e = t.length;
  while (e > 0 && isSlashCode(t.charCodeAt(e - 1))) e--;
  return t.slice(0, e);
}

// The approval guard's pre-filter — the approval hook's before the engine loads, and the engine's approvalCandidate (shell-lex.js:
// plus a PowerShell -EncodedCommand's decoded script): may this shell command run the CLI or touch a file the guard stands on? Read on
// its plain text (approvalPlain — quotes, escapes, line continuations and string joints taken out: `dev\-spec`, `d'e'v-spec`,
// `"cli/dev" + "-spec.js"`). APPROVAL_CANDIDATE_TESTS, any one: it names dev-spec, .specs or a guarded file by name; or it holds a
// glob / brace character together with an approval word (the glob may name the CLI), a dot-led word holding one (`.s*/road*.json`,
// `x=.spec?/…`) or a writer / remover (PowerShell's `Remove-Item * -Recurse` reaches .specs/). A guard-down another module reads in a
// command it names adds its test here (the list is the hook point): the hook's pre-filter and the engine's stay one.
const RE_APPROVAL_NAMES = /dev-?spec|\.specs|roadmap\.json|\.state\.json|observed\.jsonl/i;
// The words that make a CLI call an approval or a guard-down (approve, feature remove, init's guard-down flags; 1.36: add-track's
// --remove — a gated track turned off —, feature unprotect — a protected test's lift; 1.36.0 review 3: feature protect --accept — a
// protected test's content accepted).
const RE_APPROVAL_VERB = /(?:^|[^\w-])(?:approve|remove|unprotect|--remove|--accept|--approval-guard|--stop-check|--evidence|--guard|--guardian|--roles|--check)(?![\w-])/i;
// (1.50, review 3: R3-GUARD-04) the word may end at a `/` too: cmd.exe's switches glued on (`del/s/q *.json`) — never read, they were
const RE_APPROVAL_WRITE_WORD = /(?:^|[\s;&|(])(?:rm|rmdir|rd|del|erase|remove-item|ri|mv|move|move-item|mi|cp|copy|copy-item|cpi|set-content|sc|add-content|ac|clear-content|clc|out-file|new-item|ni|tee|robocopy|xcopy|rsync)(?=[\s;&|)/]|$)/i;
const RE_GLOB_CHAR = /[*?[{]/;
const approvalPlain = (text) => String(text).replace(/(["'])\s*\+\s*\1/g, "").replace(/[\\`^]\r?\n|['"\\`^]/g, "");
// A dot-led word — a `.` after the start, a blank, a quote, a slash, `=`, `,`, `(` or a separator — holding a glob / brace character
// after its dot. Each match takes a whole delimiter-free run at once (the next search starts past it), so no run is read twice; the
// first qualifying dot of a run sees every glob character a later one would.
const RE_DOT_RUN = /(?:^|[\s/\\'"=,(;&|])\.[^\s/\\'";&|]*/g;
function dotGlob(t) {
  const re = new RegExp(RE_DOT_RUN.source, "g");
  for (let m; (m = re.exec(t));) if (RE_GLOB_CHAR.test(m[0])) return true;
  return false;
}
// (1.45 GUARD-CHECKOUT) git rewriting the work tree BY PATHSPEC (the engine's gitPathspecActions reads it as git does) — one of
// GIT_PATHSPEC_WRITERS after a `git` word in a simple command (split at ; & | newlines and parentheses), and a word anywhere in the
// command that may cover .specs/ without naming it (gitCoverWord: `.` / `..`-led — `.`, `./`, `..`, `../proj` —, absolute — `/…`, `\…`,
// `C:…`, `~…` —, pathspec magic `:…`, a glob or brace character, `--pathspec-from-file`; an assignment's value too — `D=.; git … $D`,
// the engine puts it in), or the subcommand is `clean` (bare: the whole folder). `git checkout HEAD~1 -- .` rewrote roadmap.json at
// deny: no word named dev-spec, .specs or a guarded file. One pass over the text, each word read once.
// (FX1, review 1 R1G-3 — the property: the pre-filter drops a command only when the engine would allow it — a test checks it on every
// guard-test literal.) git is any word ENDING in `git` / `git.exe` (approvalPlain takes a Windows path's backslashes and quotes out:
// `"C:\Program Files\Git\cmd\git.exe"` is `…Gitcmdgit.exe`); words split at blanks and commas too (PowerShell's `-ArgumentList
// 'checkout','HEAD~1','--','.'`, `@('src','.')`); the subcommand is git's first word that is no option nor an option's value
// (GIT_VALUE_OPTIONS) — a writer, or one git doesn't ship (GIT_COMMANDS: an alias, `-c alias.co=checkout co`); a writer word standing
// first or second in a simple command stands for git run through a name (`g checkout`, `"$(which git)" checkout`) when the text holds a
// git word at all, and through a variable (`$G checkout` — a `$` word first) whatever it holds. A covering word also holds `..` anywhere
// (`src/..`; PowerShell's `src\..` is `src..` here), a `$` (a variable, a substitution, ANSI-C `$'.'`) or a `@` (a PowerShell splat /
// array) — or an `xargs` / `parallel` word (the words it hands git are out of sight); checkout-index, like clean, needs none (`-a`).
const GIT_PATHSPEC_WRITERS = new Set(["checkout", "restore", "rm", "clean", "stash", "checkout-index"]);
// git's options that take the NEXT word (the engine's gitWriteTargets reads them too: one list)
const GIT_VALUE_OPTIONS = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--super-prefix", "--config-env"]);
// The commands git ships (`git --list-cmds=main,builtins`, 2.56): an alias never shadows one, so a subcommand outside the list may be
// an alias or an add-on of any kind (the engine reads its words as a writer's — fail closed). A command a later git adds is read so
// too: stricter, never looser.
const GIT_COMMANDS = new Set(("add am annotate apply archive backfill bisect blame branch bugreport bundle cat-file check-attr check-ignore " +
  "check-mailmap check-ref-format checkout checkout--worker checkout-index cherry cherry-pick citool clean clone column commit commit-graph " +
  "commit-tree config count-objects credential credential-cache credential-cache--daemon credential-store credential-wincred daemon describe " +
  "diagnose diff diff-files diff-index diff-pairs diff-tree difftool difftool--helper fast-export fast-import fetch fetch-pack filter-branch " +
  "fmt-merge-msg for-each-ref for-each-repo format-patch format-rev fsck fsck-objects fsmonitor--daemon gc get-tar-commit-id grep gui " +
  "gui--askpass gui--askyesno hash-object help history hook http-backend http-fetch http-push imap-send index-pack init init-db " +
  "instaweb interpret-trailers last-modified log ls-files ls-remote ls-tree mailinfo mailsplit maintenance merge merge-base merge-file " +
  "merge-index merge-octopus merge-one-file merge-ours merge-recursive merge-recursive-ours merge-recursive-theirs merge-resolve " +
  "merge-subtree merge-tree mergetool mktag mktree multi-pack-index mv name-rev notes p4 pack-objects pack-redundant pack-refs patch-id " +
  "pickaxe prune prune-packed pull push quiltimport range-diff read-tree rebase receive-pack reflog refs remote remote-ext remote-fd repack " +
  "replace replay repo request-pull rerere reset restore rev-list rev-parse revert rm send-email send-pack sh-i18n--envsubst shortlog show " +
  "show-branch show-index show-ref sparse-checkout stage stash status stripspace submodule submodule--helper subtree survey svn switch " +
  "symbolic-ref tag unpack-file unpack-objects update-index update-ref update-server-info upload-archive upload-archive--writer upload-pack " +
  "url-parse var verify-commit verify-pack verify-tag version web--browse whatchanged worktree write-tree").split(" "));
// (a word ending in `git` / `git.exe` — any prefix: a Windows path approvalPlain took the backslashes of —, but a variable (`$o.git`) or
// a name ending `.git` — a repository folder, `repo.git` — never)
const isGitWord = (w) => { if (/^[$@%]/.test(w)) return false; const m = /git(?:\.exe)?$/i.exec(w); return !!m && (m.index === 0 || w[m.index - 1] !== "."); };
const RE_ASSIGN_HEAD = /^\$?[A-Za-z_][\w:]*=/;
function gitCoverWord(w0) {
  const eq = RE_ASSIGN_HEAD.exec(w0);
  const w = eq ? w0.slice(eq[0].length) : w0; // (one level: `A=B=.` gives A the text `B=.`)
  if (!w) return false;
  const c = w.charCodeAt(0);
  if (c === 58 || c === 126 || isSlashCode(c) || /^[A-Za-z]:/.test(w) || w.startsWith("--pathspec-from-file") || RE_GLOB_CHAR.test(w)) return true;
  if (w.includes("..") || w.includes("$") || w.includes("@")) return true;
  if (c !== 46) return false;
  const segs = w.split(/[\\/]+/).filter(Boolean);
  let i = 0;
  while (i < segs.length && segs[i] === ".") i++;
  return i === segs.length || segs[i] === "..";
}
// (FX2, review 2 R2G-5) git held in a variable: a variable word (`$G`, `${G[@]}`, `%G%`) standing first or second in a simple command
// when the text holds a git word at all (`G="env git"; $G $S -- .`, `G=(git checkout); "${G[@]}" HEAD~1 -- .`), or one standing anywhere
// before a writer word (`env $G checkout -- .`, PowerShell's `& $g checkout` — the lexers drop the `&`) whatever it holds. (A
// PowerShell assignment, `$x = …`, runs no variable.)
const RE_VAR_WORD = /^(?:\$(?:\{[^{}]*\}|[A-Za-z_][\w:]*)|%\w+%)$/;
function gitPathspecWrite(t) {
  // (a ( … ) argument — PowerShell's `('.')`, `(Get-Location)` — ends the simple command where the engine reads it: what follows is
  // unseen; a brace — Bash's expansion, cut into words below where the engine reads the whole word — covers as its glob character does)
  let writer = false, clean = false, cover = /[(){}]/.test(String(t)), gitText = false, named = false, viaVar = false, varProg = false;
  for (const cmd of String(t).split(/[;&|\r\n(){}]+/)) {
    let git = false, sub = false, value = false, n = 0, dollar = false, varAt = 0;
    for (const w of cmd.split(/[\s,]+/)) {
      if (!w) continue;
      ++n;
      if (varAt && n === varAt + 1) { if (w !== "=") varProg = true; varAt = 0; }
      if (!cover && gitCoverWord(w)) cover = true;
      const lw = w.toLowerCase();
      if (lw === "xargs" || lw === "parallel") cover = true; // (the words it hands git are out of sight)
      if (GIT_PATHSPEC_WRITERS.has(lw)) { if (n <= 2) named = true; if (dollar) viaVar = true; }
      if (RE_VAR_WORD.test(w)) { dollar = true; if (n <= 2) varAt = n; }
      // (FX2: a PowerShell assignment's value may be git itself — `$x=git checkout …` runs it)
      if (isGitWord(w) || (w[0] === "$" && RE_ASSIGN_HEAD.test(w) && isGitWord(w.replace(RE_ASSIGN_HEAD, "")))) { gitText = true; if (!git) { git = true; continue; } }
      if (!git || sub) continue;
      if (value) { value = false; continue; }
      if (w.startsWith("-")) { value = GIT_VALUE_OPTIONS.has(w); continue; }
      sub = true;
      if (GIT_PATHSPEC_WRITERS.has(lw)) { writer = true; if (lw === "clean" || lw === "checkout-index") clean = true; }
      else if (!GIT_COMMANDS.has(lw)) writer = true;
    }
  }
  return (writer || viaVar || ((named || varProg) && gitText)) && (cover || clean);
}
// (FX2, review 2 R2G-8) a Bash backtick substitution is a covering word as `$( … )` is (`git checkout HEAD~1 -- \`pwd\`` restores the
// whole project), but approvalPlain takes every backtick out (PowerShell's escape character): read on the RAW command — a backtick
// anywhere and gitPathspecWrite's writer. The approval hook's pre-check and the engine's approvalCandidate both add it.
const gitTickWrite = (raw) => String(raw).includes("`") && gitPathspecWrite(approvalPlain(raw) + "\n$");
const APPROVAL_CANDIDATE_TESTS = [
  (t) => RE_APPROVAL_NAMES.test(t),
  (t) => RE_GLOB_CHAR.test(t) && (RE_APPROVAL_VERB.test(t) || dotGlob(t) || RE_APPROVAL_WRITE_WORD.test(t)),
  // (1.45) a git pathspec that may cover .specs/ without naming it (gitPathspecWrite)
  (t) => gitPathspecWrite(t),
  // dev-guardian's gate (1.30, engine/guardian.js): its launcher (.specs/guardian.cjs), its baseline, dev-guardian's `baseline update`
  (t) => /guardian/i.test(t),
  // (1.30.1, win32) an 8.3 alias of a guarded name — SPECS~1, GUARDI~1, BASELI~1.JSO, DEV-GU~1.MJS (mayShortName)
  (t, win = WIN) => win && mayShortName(t),
];
// plain: approvalPlain(command) → may it be an approval / a guard-down? (win: the platform's reading, else the one named — a test's)
const approvalMayBe = (plain, win = WIN) => APPROVAL_CANDIDATE_TESTS.some((test) => test(plain, win));
// (1.51) a file operation whose names may be none of the command's words — the engine reads a name at any depth, or a folder's
// contents: find's own delete; a pipe into a file operation (PowerShell's pipeline, xargs); PowerShell's remover with a filter of its
// own; a remover or writer glued to a brace, a sign, cmd.exe's `@` or /c beside a wildcard. ADDED in approvalCommandMayBe alone
// (approvalReadBefore, which picks the nested scripts read ahead, goes by approvalMayBe as before).
const FILE_OP_WORDS = "(?:rm|rmdir|rd|del|erase|unlink|remove-item|ri|mv|move|move-item|mi|ren|rename|rename-item|rni|cp|copy|copy-item|cpi|install|scp|" +
  "set-content|sc|add-content|ac|clear-content|clc|out-file|new-item|ni|tee|tee-object|export-csv|epcsv|export-clixml|truncate|shred|sponge|" +
  "dos2unix|unix2dos|robocopy|xcopy|rsync)(?=[\\s;&|)/]|$)";
const RE_FILE_OP_WORD = new RegExp("(?:^|[\\s;&|(])" + FILE_OP_WORDS, "i");
// (a pipe hands its paths to a remover, a mover or a PowerShell content writer — the others take none from it, or only name it)
const RE_PIPE_INTO = new RegExp("\\|(?!\\|)\\s*(?:xargs\\b[^|;&\\r\\n]*?\\s)?(?:[^\\s|;&]*/)?(?:rm|rmdir|rd|del|erase|unlink|remove-item|ri|mv|move|move-item|mi|ren|rename|rename-item|rni|" +
  "set-content|sc|add-content|ac|clear-content|clc|shred|truncate|sponge|dos2unix|unix2dos)(?=[\\s;&|)/]|$)", "i");
// (1.51, review 1 R1-PRE-06) ADDED: the same words anywhere in the command the pipe feeds (|& too) — behind whatever stands before them
// (a wrapper, a group, a folder, a `$`), with .exe or without — and an in-place writer (-i / --in-place) there: the engine unwraps them
const RE_PIPE_TARGET = new RegExp("\\|(?!\\|)&?(?:[^|;&\\r\\n]*?[\\s({/$=])?(?:rm|rmdir|rd|del|erase|unlink|remove-item|ri|mv|move|move-item|mi|ren|rename|" +
  "rename-item|rni|set-content|sc|add-content|ac|clear-content|clc|shred|truncate|sponge|dos2unix|unix2dos)(?:\\.exe)?(?=[\\s;&|)}/]|$)", "i");
// (review 2, R2-REST-03: one regex retried its lazy scan from each program word of a segment — quadratic, 8 s at 256 K) each segment a
// pipe feeds, once: its first in-place writer's word, then a switch after it; (R2-PRE-05) and its first xargs / parallel word, then a
// writer that takes the paths it hands on (tee, cp, install, scp: the engine reads them so) — each character visited a bounded number of times
const RE_PIPE_SEG = /\|(?!\|)&?([^|;&\r\n]*)/g;
const RE_INPLACE_WORD = /(?:^|[\s({/$=])(?:sed|perl|ruby)(?:\.exe)?(?=\s)/i, RE_INPLACE_SWITCH = /\s(?:-[A-Za-z0-9]*i|--in-place)/i;
const RE_XARGS_WORD = /(?:^|[\s({/$=])(?:xargs|parallel)(?:\.exe)?(?=\s)/i, RE_XARGS_WRITER = /[\s({/$=](?:tee|cp|copy|install|scp)(?:\.exe)?(?=[\s;&|)}/]|$)/i;
function pipeWriterMayReach(t) {
  for (const m of t.matchAll(RE_PIPE_SEG)) {
    const seg = m[1], after = (re) => { const w = re.exec(seg); return w ? seg.slice(w.index + w[0].length) : null; };
    const a = after(RE_INPLACE_WORD), x = after(RE_XARGS_WORD);
    if ((a !== null && RE_INPLACE_SWITCH.test(a)) || (x !== null && RE_XARGS_WRITER.test(x))) return true;
  }
  return false;
}
const RE_OWN_FILTER = /(?:^|\s)-(?:fi(?:l(?:t(?:er?)?)?)?|inc(?:l(?:u(?:de?)?)?)?)(?=[\s:]|$)/i;
const RE_FIND_DELETE = /(?:^|[\s;&|(])-delete(?=[\s;&|)]|$)/i;
const RE_FIND_EXEC = /(?:^|\s)-(?:exec|execdir|ok|okdir)(?=\s)/i;
const RE_OP_GLUED = new RegExp("(?:[{}=,/>@]|(?:^|[\\s;&|(])(?:\\/\\/?[a-z](?::[^/\\s]*)?)*\\/\\/?[ckr])" + FILE_OP_WORDS, "i"); // (review 1, R1-PRE-05: switches glued before /c)
const fileOpOnLine = (t) => RE_FIND_DELETE.test(t) || RE_PIPE_INTO.test(t) || RE_FIND_EXEC.test(t) || (RE_OWN_FILTER.test(t) && RE_FILE_OP_WORD.test(t)) ||
  (RE_GLOB_CHAR.test(t) && RE_OP_GLUED.test(t)) || RE_PIPE_TARGET.test(t) || pipeWriterMayReach(t);
// (review 3, R3-PRE-01) a pipe that ends a line — blanks, a comment, a backslash before the line end, blank or comment lines after it —
// feeds the command on the next line, where the pipe readings above stop at the line end: the text read once more with those line ends
// joined to one blank, ADDED. Linear: a comment is read up to the next `|` (one that holds a `|` is not joined), so no character is
// scanned from two pipes
const RE_PIPE_NL = /(\|(?!\|)&?)(?:[ \t]*(?:#[^|\r\n]*)?\\?\r?\n)+/g;
const fileOpMayReach = (t) => {
  if (fileOpOnLine(t)) return true;
  const j = t.replace(RE_PIPE_NL, (m, p) => p + " ");
  return j !== t && fileOpOnLine(j);
};
// (review 2, R2-PRE-05) Bash's ANSI-C quoting, which the engine's lexer decodes (shell-lex.js ansiCEscape — a program or a name spelled with
// its escapes): each `$'…'` (to the text's end when its quote never closes) with its escapes decoded the same way
const RE_ANSI_C = /\$'((?:[^'\\]|\\[\s\S])*)'?/g, RE_ANSI_C_ESC = /\\(x[0-9A-Fa-f]{1,2}|u[0-9A-Fa-f]{1,4}|U[0-9A-Fa-f]{1,8}|[0-7]{1,3}|c[\s\S]|[\s\S])/g;
const ANSI_C_ONE = { a: "\x07", b: "\b", e: "\x1b", E: "\x1b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v", "\\": "\\", "'": "'", '"': '"', "?": "?" };
const ansiCOne = (e, c) => {
  if (Object.prototype.hasOwnProperty.call(ANSI_C_ONE, c)) return ANSI_C_ONE[c];
  if (c.length > 1 && (c[0] === "x" || c[0] === "u" || c[0] === "U")) { const cp = parseInt(c.slice(1), 16); return cp <= 0x10ffff ? String.fromCodePoint(cp) : ""; }
  if (/^[0-7]/.test(c)) return String.fromCharCode(parseInt(c, 8) & 0xff);
  return c.length > 1 && c[0] === "c" ? String.fromCharCode(c.charCodeAt(1) & 0x1f) : e;
};
const ansiCText = (s) => s.replace(RE_ANSI_C, (m, body) => body.replace(RE_ANSI_C_ESC, ansiCOne));
// A command as it came → may it be one? THE test of the hook's pre-check and the engine's approvalCandidate: its plain text (approvalPlain:
// a backslash an escape inside a word) and, its backslashes blanks and its lines kept, once more — a separator taken out joins two words
// (a module and its cmdlet, a folder and a dot-led glob, a line's end and the next line); on win32 an 8.3 alias whatever stands before it
// (mayShortIn). Past 1 M characters a text holding one goes on unread (the engine's too-long rule): the hook's main thread reads it,
// outside the deadline. approvalMayBe alone, with gitTickWrite, is the test before 1.49 (shell-lex.js approvalReadBefore).
const RE_APART = /\\|[`^](?=\r?\n)/g;
function approvalCommandMayBe(raw, win = WIN, decoded = false) {
  const s = String(raw), holds = s.search(RE_APART) >= 0;
  if (s.length > 1 << 20 && holds) return true;
  const plain = approvalPlain(s);
  if (approvalMayBe(plain, win) || gitTickWrite(s) || (win && mayShortIn(plain)) || fileOpMayReach(plain)) return true;
  // (review 1, R1-PRE-06: the file operations' test too — a module's remover, `Microsoft.PowerShell.Management\Remove-Item`)
  if (holds) { const apart = approvalPlain(s.replace(RE_APART, " ")); if (approvalMayBe(apart, win) || fileOpMayReach(apart)) return true; }
  // (1.51) a blank cmd.exe and PowerShell split words at and JS's \s is not (U+0085, U+180E): the command read once more with each a space
  if (RE_SHELL_BLANK_X.test(s) && approvalCommandMayBe(s.replace(RE_SHELL_BLANK_XG, " "), win, decoded)) return true;
  // (review 2, R2-PRE-05) and once more with its ANSI-C quoted words decoded (once: a decoded text is not decoded again)
  return !decoded && s.includes("$'") && approvalCommandMayBe(ansiCText(s), win, true);
}
const RE_SHELL_BLANK_X = /[\u0085\u180e]/, RE_SHELL_BLANK_XG = /[\u0085\u180e]/g;
// (1.52) May the command remove, move or mirror over a folder whole: the .specs/ the folder holds goes with it, and no word names it. A test
// of its own, never the one above's: a command only this one takes is read for the folders it takes whole and nothing else (shell-folders.js
// removedFolders) — every other rule stays as silent on it as it was. The same spellings read as above: the plain text, backslashes as
// blanks, the odd blanks, ANSI-C quoting
const FOLDER_OPS = "(?:rm|rmdir|rd|del|erase|remove-item|ri|mv|move|move-item|mi|ren|rename|rename-item|rni|robocopy|rsync|rimraf|del-cli|trash|trash-put|gio)(?:\\.exe)?(?=[\\s;&|)}/,]|$)";
// (1.57: the method by its name alone, for each item)
const RE_FOLDER_OP = new RegExp("(?:^|[\\s;&|({}/$=@,>])" + FOLDER_OPS + "|\\[(?:system\\.)?io\\.directory\\]::(?:delete|move)|(?:[)\\w]\\.)(?:delete|moveto)\\(|\\.foreach\\([ \\t]*[\"']?(?:delete|moveto)\\b|(?:^|[\\s;&|({])(?:%|foreach(?:-object)?)[ \\t]+(?:-m[a-z]*[ \\t:]+)?[\"']?(?:delete|moveto)\\b|[ \\t]--remove-files|(?:^|[\\s;&|(])zip[ \\t]+-[A-Za-z]{0,16}m|[ \\t]-sdel", "i");
// (1.53) …or write to each item of a listing: something lists, what it lists goes into a name — a loop, `read`, a call's arguments, an
// assignment, a substitution — and a writer's target is one (`for f in $(find …); do … > $f; done`, `sed -i … $(find …)`, `Set-Content (gci …) x`).
// Output sent to a file a variable names, beside none of it (`git log > "$OUT"`), is no reason to read more
// (grep and rg where they name the files alone, git its files)
const LISTERS = "(?:find|ls|dir|gci|get-childitem|fd|fdfind|du|tree|(?:rg|[ef]?grep)(?=\\s[^;|&\\r\\n]{0,200}(?:\\s-[A-Za-z]*[lL]|--files))|git(?=\\s[^;|&\\r\\n]{0,200}(?<=\\s)ls-files))(?=[\\s;|)}`]|$)";
const RE_VAR_WRITE = />[|>]?[ \t]{0,8}["']?(?:\{\}|\$(?!\{?null\b|[(?!]))|\btee(?:-object)?[ \t][^\r\n|;]{0,200}\$|\]::(?:write|append|create|copy|open|delete|move|replace)\w{0,32}\([ \t]{0,8}[^\r\n;]{0,200}[$(]/i;
const RE_LISTS_MAYBE = new RegExp("\\*(?!>)|(?:^|[\\s;&|({`=])" + LISTERS, "i");
const RE_ITEM_NAME = /(?:^|[\s;&|({])(?:for|while|until|foreach|foreach-object|select|read|mapfile|readarray|xargs|parallel)(?=[\s({])|(?:^|[|;{(])[ \t]*%[ \t]*\{|\.foreach\b|\$(?:[0-9@*]|\{[0-9@*]|args\b|input\b)/i;
const RE_LIST_WRITTEN = new RegExp(">[|>]?[ \\t]{0,8}[\"']?\\$?\\([ \\t]*" + LISTERS, "i"); // (`> $(find …)`)
const RE_LIST_TAKEN = new RegExp("(?:[(`=]|\\$\\w+[ \\t]+=)[ \\t]*" + LISTERS + "|=@?\\([^)\\r\\n]{0,200}\\*", "i");
const RE_ITEM_WRITER = /(?:^|[\s;&|({/$=])(?:truncate|shred|unlink|install|ln|dd|cp|copy|copy-item|cpi|scp|tee|tee-object|sponge|dos2unix|unix2dos|set-content|sc|add-content|ac|clear-content|clc|out-file|new-item|ni|export-csv|epcsv|export-clixml|(?:sed|perl|ruby)(?=(?:\.exe)?\s[^;|&\r\n]{0,200}(?<=\s)(?:-[A-Za-z0-9]*i|--in-place)))(?:\.exe)?(?=\s)/i;
// (each simple command once: its first such word, then whether what follows names a value)
function itemWriterMayBe(t) {
  for (const m of t.matchAll(/[^;|&\r\n]+/g)) { const w = RE_ITEM_WRITER.exec(m[0]); if (w && (/[$%(`]|\{\}/.test(m[0].slice(w.index + w[0].length)) || RE_XARGS_WORD.test(m[0].slice(0, w.index) + " "))) return true; }
  return false;
}
const itemWriteMayBe = (t) => RE_VAR_WRITE.test(t) || itemWriterMayBe(t);
const listedWriteMayBe = (t) => RE_LISTS_MAYBE.test(t) && (RE_LIST_WRITTEN.test(t) || ((RE_LIST_TAKEN.test(t) || RE_ITEM_NAME.test(t)) && itemWriteMayBe(t)));
const folderOpMayBe = (t, only) => RE_FOLDER_OP.test(t) || RE_FIND_DELETE.test(t) || RE_FIND_EXEC.test(t) || (!only && listedWriteMayBe(t));
// (a function's body alone: what it is given may be a listing's item — the reader of the call asks, shell-values.js calledBody)
const bodyMayWrite = (raw) => wholeCommandMayBe(raw) || itemWriteMayBe(approvalPlain(String(raw)));
// (only: an operation on folders, as 1.52's reading of them asks)
function wholeCommandMayBe(raw, decoded = false, only = false) {
  const s = String(raw);
  if (folderOpMayBe(approvalPlain(s), only) || (s.search(RE_APART) >= 0 && folderOpMayBe(approvalPlain(s.replace(RE_APART, " ")), only))) return true;
  // (a Bash backtick substitution, which the plain text takes out: as `$( … )`)
  if (!only && s.includes("`") && listedWriteMayBe(approvalPlain(s.replace(/`/g, " $( ")))) return true;
  if (RE_SHELL_BLANK_X.test(s) && wholeCommandMayBe(s.replace(RE_SHELL_BLANK_XG, " "), decoded, only)) return true;
  return !decoded && s.includes("$'") && wholeCommandMayBe(ansiCText(s), true, only);
}
// …and past the read limit, where a simple command starts with one (a long text that names one is a document, not a command)
// — and as its own shell writes it: "Move the files …", "rename it" start a line of a text
const RE_HEAD_BASH = /(?:^|[\r\n;&|(])[ \t]*(?:(?:sudo|command|exec|env)[ \t]+)?(?:rm|rmdir|rd|mv|robocopy|rsync)(?:\.exe)?[ \t]+\S/;
const RE_HEAD_PS = /(?:^|[\r\n;&|(])[ \t]*(?:(?:sudo|command|exec|env)[ \t]+)?(?:rm|rmdir|rd|del|erase|ri|mv|move|mi|ren|rni|robocopy|[Rr][Ee][Mm][Oo][Vv][Ee]-[Ii][Tt][Ee][Mm]|[Mm][Oo][Vv][Ee]-[Ii][Tt][Ee][Mm]|[Rr][Ee][Nn][Aa][Mm][Ee]-[Ii][Tt][Ee][Mm])(?:\.exe)?[ \t]+\S/;
const folderOpStarts = (t, ps) => (ps ? RE_HEAD_PS : RE_HEAD_BASH).test(t);

// The files the approval guard stands on, by their path (any separators, case-blind) → { setting, feature? } | null:
// .specs/roadmap.json ("roadmap": the guard and the project's gates), a .state.json anywhere below .specs/ ("state": a feature's
// approvals, evidence, history — feature: its folder) and a harness-observed run log .specs/[…/].execution/observed.jsonl
// ("observed" — feature null for the project's own .specs/.execution/); and dev-guardian's gate (1.30, engine/guardian.js — the engine
// counts these only while a check runs the gate: guardianGuardFilter): its launcher .specs/guardian.cjs ("guardian-launcher") and its
// baseline .guardian/baseline.json ("guardian-baseline"). Read on the path's segments, one pass (the regexes this replaces rescanned
// `.specs/.specs/…` from each `.specs`). The engine's approvalGuardedFile reads its normalized path text here, the approval hook the
// edited path as the file system reads it.
function guardedFileOf(p) {
  const segs = String(p).split(/[\\/]+/);
  const n = segs.length;
  if (n < 2) return null;
  const low = (i) => segs[i].toLowerCase();
  const last = low(n - 1);
  const specsBefore = (k) => { for (let i = 0; i < k; i++) if (low(i) === ".specs") return true; return false; };
  if (last === "roadmap.json") return low(n - 2) === ".specs" ? { setting: "roadmap" } : null;
  if (last === "observed.jsonl" && n >= 3 && low(n - 2) === ".execution" && specsBefore(n - 2)) {
    const f = segs[n - 3];
    return { setting: "observed", feature: f && f.toLowerCase() !== ".specs" ? f : null };
  }
  if (last === ".state.json" && n >= 3 && specsBefore(n - 2)) return { setting: "state", feature: segs[n - 2] || null };
  if (last === "guardian.cjs" && low(n - 2) === ".specs") return { setting: "guardian-launcher" };
  if (last === "baseline.json" && low(n - 2) === ".guardian") return { setting: "guardian-baseline" };
  return null;
}
// The folder holding a path's .specs/ (or dev-guardian's .guardian/) — the text before the first `.specs` / `.guardian` followed by a
// separator or the end, its separators taken off ("" → "."): the project an edit of a guarded file acts on. With none, on win32, the
// first segment that is an 8.3 alias of one (`sub/SPECS~1/guardian.cjs` acts on sub/ — shortDirAt).
function specsParentOf(p, win = process.platform === "win32") {
  const t = String(p);
  const m = /\.(?:specs|guardian)(?=[\\/]|$)/i.exec(t);
  const at = m ? m.index : win ? shortDirAt(t) : -1;
  return at >= 0 ? trimSlashEnd(t.slice(0, at)) || "." : t;
}

// ---- dev-guardian's gate (1.30 engine/guardian.js; ONE rule here since 1.54 — the engine and the after-check read it) -------------
// Does a project check run dev-guardian's gate? The check named "guardian", or a command naming dev-guardian (or the launcher)
// followed by `scan`. guardianGuardOn: does the project run the gate — so its files are guarded? meta: roadmap.json's meta; unknown (a
// broken roadmap.json) → yes (fail closed, as every other guard-down).
const GUARDIAN_CHECK = "guardian";
const RE_GUARDIAN_SCAN = /(?:^|[\s"'/\\])(?:dev-guardian(?:\.mjs)?|guardian\.cjs)["']?\s+scan(?=\s|$)/i;
const isGuardianCheck = (name, command) => name === GUARDIAN_CHECK || RE_GUARDIAN_SCAN.test(String(command || ""));
const isPlainObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function guardianGuardOn(meta) {
  if (!isPlainObj(meta)) return true;
  return isPlainObj(meta.checks) && Object.entries(meta.checks).some(([n, c]) => typeof c === "string" && isGuardianCheck(n, c));
}

// ---- the after-check's shared rules (1.54) ----------------------------------------------------------------------------------
// The approval guard reads a call's TEXT before it runs; the after-check (hooks/after-hook.js) looks at the guarded files the engine reads
// before and after a Bash / PowerShell / other MCP server's call and undoes a change the engine did not write. The engine journals each
// write it makes to a guarded file (engine/files.js journalWrite) BEFORE making it: one JSON line { p: fileKey, h: digest | null (gone) |
// a: an appended line's digest, t: ms } in the journal beside the file — <the nearest .specs above it>/.execution/writes.jsonl (the guards'
// record's: <common dir>/.specs/.execution/; .execution/ ignores itself). Rotated past JOURNAL_MAX bytes to writes.old.jsonl (both read).
const JOURNAL_FILE = "writes.jsonl";
const JOURNAL_OLD = "writes.old.jsonl";
const JOURNAL_MAX = 512 * 1024;
// A guarded file → the journal its writes go to, or null: no guarded file, or none of its folders is a .specs (dev-guardian's
// .guardian/baseline.json — the engine never writes it).
function journalPathOf(file) {
  if (!guardedFileOf(file)) return null;
  const segs = path.resolve(String(file)).split(path.sep);
  for (let i = segs.length - 2; i >= 1; i--) {
    if (segs[i].toLowerCase() === ".specs") return path.join(segs.slice(0, i + 1).join(path.sep) || path.sep, ".execution", JOURNAL_FILE);
  }
  return null;
}
// A file's key in the journal: the real path of its nearest folder that exists (links resolved — the engine's write and the hook's walk
// may name it differently: an 8.3 alias, a cd'd relative path; a folder a move is about to make is not there yet), then the rest as named,
// case-folded where the file system folds case. Nothing resolves: as named. memo (a Map, optional): each folder's real path once —
// the after-check's walk names hundreds of files in a few folders.
function fileKey(file, memo) {
  const abs = path.resolve(String(file));
  const fold = (k) => (FOLD_CASE ? k.toLowerCase() : k);
  const tail = [path.basename(abs)];
  for (let head = path.dirname(abs); ;) {
    let real = memo ? memo.get(head) : undefined;
    if (real === undefined) {
      try { real = fs.realpathSync.native(head); } catch { real = null; /* not there: one folder up */ }
      if (memo) memo.set(head, real);
    }
    if (real !== null) return fold(path.join(real, ...tail));
    const up = path.dirname(head);
    if (up === head) return fold(abs);
    tail.unshift(path.basename(head));
    head = up;
  }
}
// What a guarded file holds, as the after-check compares it → a digest. A JSON file (roadmap.json, a .state.json, baseline.json): its
// PARSED value ("j:") — a formatter, a line-end fixer, a BOM or UTF-16 is no change; an observed log: its lines' digests in order ("l:",
// lineDigest each); anything else, or JSON that doesn't parse: its bytes ("b:"). sha256 hex after the prefix.
const sha256 = (data) => require("crypto").createHash("sha256").update(data).digest("hex");
function lineDigest(line) {
  const t = String(line).replace(/\r$/, "");
  try { return "j:" + sha256(JSON.stringify(JSON.parse(t))); } catch { return "b:" + sha256(t); }
}
// A log's text → its lines' digests, in order (a blank line is none; the last line counts without its newline).
const logLines = (text) => String(text).split("\n").filter((l) => l.replace(/\r$/, "").trim() !== "");
function stateDigest(file, buf) {
  const g = guardedFileOf(file);
  const kind = g ? g.setting : null;
  if (kind === "observed") return "l:" + sha256(logLines(textOf(buf)).map(lineDigest).join("\n"));
  if (kind === "roadmap" || kind === "state" || kind === "guardian-baseline") {
    try { return "j:" + sha256(JSON.stringify(JSON.parse(textOf(buf)))); } catch { /* not JSON: its bytes */ }
  }
  return "b:" + sha256(buf);
}
// (1.57) A value JSON.parse made → its compact JSON text, whatever its depth. JSON.stringify recurses on Node 18 – 24 and throws on a value
// nested some 4000 levels deep, which JSON.parse reads: the same text then built with a stack of its own (the guards' record is written
// with it — guards.js writeSite, the after-check's merge: a value an agent nested in it stopped every write of the record).
function jsonText(value) {
  try { return JSON.stringify(value); } catch (e) { if (!(e instanceof RangeError)) throw e; }
  const out = [], open = [];
  const put = (v) => {
    if (v === null || typeof v !== "object") { out.push(JSON.stringify(v)); return; }
    const keys = Array.isArray(v) ? null : Object.keys(v);
    out.push(keys ? "{" : "[");
    open.push({ v, keys, n: keys ? keys.length : v.length, i: 0 });
  };
  put(value);
  while (open.length) {
    const f = open[open.length - 1];
    if (f.i === f.n) { out.push(f.keys ? "}" : "]"); open.pop(); continue; }
    const k = f.keys ? f.keys[f.i] : f.i;
    out.push((f.i ? "," : "") + (f.keys ? JSON.stringify(k) + ":" : ""));
    f.i++;
    put(f.v[k]);
  }
  return out.join("");
}
// An observed log's first k lines' digests (stateDigest's "l:" form, k = 0 … n) from its line digests → Map digest → k: one hash carried
// line by line (the after-check finds the part of a log a whole-file write — the trim — wrote, with the lines appended after it).
function logPrefixDigests(digests) {
  const h = require("crypto").createHash("sha256"), out = new Map([["l:" + h.copy().digest("hex"), 0]]);
  digests.forEach((d, i) => { h.update(i ? "\n" + d : d); out.set("l:" + h.copy().digest("hex"), i + 1); });
  return out;
}

// ---- the guards' floor (1.46 RATCHET) ---------------------------------------------------------------------------------------
// A .specs/roadmap.json rolled back (a git reset, a branch switch, a stash, an older commit checked out) lowered the guards. Each
// repository now keeps, per project, the strictest guard settings it has seen in a record git never writes — inside its COMMON git
// dir, as a roadmap.json of its own: <common dir>/.specs/roadmap.json =
//   { meta: { approvalGuard: <the record's strictest> }, ratchet: { v: 1, projects: { <key>: { approvalGuard, guard, evidence, at,
//     by: "seen" | "set", revoked: { <feature>: { <phase>: <at> } } } } } }
// key: the project's real path relative to its work tree's top ("." at the top). The record IS a .specs/roadmap.json: every reading
// of the guarded name covers it, and its meta.approvalGuard judges a command aimed at it at the repository's strictest level. The
// hooks read it here (ratchetFloorRaw); the engine (guards.js guardFloor) reads it with the same functions, memoized per call.
// Each setting's ladder, weakest first — the floor of a setting is the stricter of the tracked value and the record's.
const RATCHET_LADDERS = { approvalGuard: ["off", "ask", "deny"], guard: [false, true, "scope", "tests"], evidence: ["reported", "observed"] };
// A value as the engine reads it → its rank on the setting's ladder, -1 when it is none of it: approvalGuard trimmed and in any case
// (approvalGuardInput), guard and evidence exactly (guardLevel, evidenceMode).
function ladderRank(k, v) {
  return RATCHET_LADDERS[k].indexOf(k === "approvalGuard" && typeof v === "string" ? v.trim().toLowerCase() : v);
}
// Every repository the folder lies in, NEAREST first (files only, never git) → { sites: [{ gitDir, commonDir, top, key }], broken }.
// From the folder's real path up to the root, with no count bound (a decoy `.git` made between a project and its repository's top
// only ADDS a site — 1.46 W1): a `.git` folder (a link to one followed, as git does) holding a HEAD file is a site; a `.git` FILE is
// read (a regular file only) for its `gitdir:` — a folder holding HEAD — and that gitdir's `commondir` (absent: the gitdir itself), a
// linked worktree's or a submodule's layout. A `.git` that is there but leads to no repository — a `.git` file naming no git dir, one
// that can't be read or is no regular file, a commondir that names no folder, a `.git` that is neither a folder nor a file (a FIFO) —
// sets `broken` (the approval guard then reads the floor as ask at least); a `.git` folder without HEAD is skipped, as git skips it,
// and a `.git` that can't be stat'ed is none. top: the folder holding that `.git`; key: the folder's real path relative to it,
// "/"-separated ("." at the top). nearestBroken: the nearest `.git` that is there leads to no repository (git refuses that folder:
// state.js gitDirsOf, its nearest site, reads none then). A network path is never walked (the rule above): no site — nor is one a `.git`
// file or a commondir names on another host's share (foreignShare, 1.62): `broken`, as a git dir that isn't there.
// (1.57) A folder that isn't there is named by the real path of what is above it, and by the path as given: below a folder renamed in letter
// case, or turned to a link, they are two keys — the first the one it has once it is made again (review 5: read by the other alone, a project the
// after-check put back went deny to off), the other the one its entry was written under (verdict pass: read by the first alone, its guards
// were off for as long as it was missing). The second's sites come last, typed: true, its `.git`'s folder named by its real path.
function gitSites(dir) {
  const out = { sites: [], broken: false, nearestBroken: false };
  if (typeof dir !== "string" || !dir.trim() || isNetwork(dir)) return out;
  const given = path.resolve(dir), real = realPathLoose(dir) || given;
  sitesAbove(real, false, out);
  if (real !== given && !isDir(given)) {
    const typed = sitesAbove(given, true, { sites: [], broken: false, nearestBroken: false });
    if (typed.broken) out.broken = true;
    out.sites.push(...typed.sites.filter((s) => !out.sites.some((x) => x.commonDir === s.commonDir && x.key === s.key)));
  }
  return out;
}
// The repositories above one spelling of the folder, nearest first, put into out (gitSites, above) → out
function sitesAbove(from, typed, out) {
  const holdsHead = (d) => { try { return fs.statSync(path.join(d, "HEAD")).isFile(); } catch { return false; } };
  let met = false; // a `.git` that is there (a HEAD-less folder aside) was met already
  for (let at = from; ;) {
    let dotGit = path.join(at, ".git"), d = at;
    let st = null, gitDir = null, bad = false;
    try { st = fs.statSync(dotGit); } catch { st = null; }
    if (st && typed) { d = realPathLoose(at) || at; dotGit = path.join(d, ".git"); }
    if (st && st.isDirectory()) { if (holdsHead(dotGit)) gitDir = dotGit; }
    else if (st && st.isFile()) {
      let text = null;
      try { text = readRegularText(dotGit); } catch { text = null; }
      const m = text === null ? null : /^gitdir:[ \t]*(.+?)[ \t]*$/m.exec(text);
      const g = m ? path.resolve(d, m[1]) : null;
      if (g && !foreignShare(g, d) && holdsHead(g)) gitDir = g;
      else bad = true;
    } else if (st) bad = true;
    if (gitDir) {
      let commonDir = gitDir;
      try {
        const c = readRegularText(path.join(gitDir, "commondir"));
        commonDir = c === null ? null : path.resolve(gitDir, c.trim());
      } catch (e) { if (!(e && e.code === "ENOENT")) commonDir = null; }
      if (commonDir !== null && (foreignShare(commonDir, d) || !isDir(commonDir))) commonDir = null;
      if (commonDir === null) bad = true;
      else out.sites.push({ gitDir, commonDir, top: d, key: path.relative(at, from).split(path.sep).join("/") || ".", ...(typed ? { typed: true } : {}) });
    }
    if (bad) { out.broken = true; if (!met) out.nearestBroken = true; }
    if (bad || gitDir) met = true;
    const up = path.dirname(at);
    if (up === at) break;
    at = up;
  }
  return out;
}
// One site's record → { text } | "none" (no record) | "broken": <common dir>/.specs that is there and is no plain folder (a link, a
// junction, a file — 1.46 W2: the record would live where the agent pointed it, or never be written), a record that is no regular
// file, or one that can't be read.
function siteRecordRead(commonDir) {
  const specs = path.join(commonDir, ".specs");
  let st;
  try { st = fs.lstatSync(specs); } catch (e) { return e && (e.code === "ENOENT" || e.code === "ENOTDIR") ? "none" : "broken"; }
  if (st.isSymbolicLink() || !st.isDirectory()) return "broken";
  const file = path.join(specs, "roadmap.json");
  try { st = fs.lstatSync(file); } catch (e) { return e && e.code === "ENOENT" ? "none" : "broken"; }
  if (!st.isFile()) return "broken";
  let text = null;
  try { text = readRegularText(file); } catch (e) { return e && e.code === "ENOENT" ? "none" : "broken"; }
  return text === null ? "broken" : { text };
}
// THE reading of a record's text for one project (the hooks' and the engine's) → null (no entry for the key) | { approvalGuard?,
// guard?, evidence?, revoked?, broken? }. Text that does not parse, valid JSON of another shape (no ratchet.projects object, an entry
// that is no object) or an approvalGuard off its ladder → broken: the strictest level the text names, ask at least (the approval
// guard fails closed; the edit guard and the evidence mode keep the tracked value). The entries are read as OWN keys.
const RE_RECORD_GUARD = /"approvalGuard"\s*:\s*"\s*(ask|deny)\s*"/gi;
function ratchetEntryOf(text, key) {
  return ratchetReader(text)(key);
}
// One entry's value the reading takes as broken: no object, or an approvalGuard off its ladder.
const ratchetEntryBroken = (e) => !e || typeof e !== "object" || Array.isArray(e) ||
  (Object.prototype.hasOwnProperty.call(e, "approvalGuard") && e.approvalGuard !== undefined && ladderRank("approvalGuard", e.approvalGuard) < 0);
// (1.56, review 2) The same reading for many keys of one text: parsed once, the broken level found once (the after-check's merge reads
// every entry of a record an agent may pad with thousands — one parse per entry was quadratic: the hook killed at its timeout, the call
// unchecked and unsaid). → read(key), ratchetEntryOf's answer; read.json: the parsed value (undefined: it does not parse — the reading's
// own BOM rule); read.shaped: its ratchet.projects is an object (else every key reads broken). Readings share the parsed value: never
// mutated by a caller.
function ratchetReader(text) {
  const s = String(text == null ? "" : text);
  let answer = null; // (1.57: one answer for every broken entry — a record padded with a million of them made a million)
  const broken = () => {
    if (answer === null) {
      let lvl = 1;
      for (const m of s.replace(/\0/g, "").matchAll(RE_RECORD_GUARD)) lvl = Math.max(lvl, RATCHET_LADDERS.approvalGuard.indexOf(m[1].toLowerCase()));
      answer = Object.freeze({ approvalGuard: RATCHET_LADDERS.approvalGuard[lvl], broken: true });
    }
    return answer;
  };
  const obj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  let j;
  try { j = JSON.parse(s.charCodeAt(0) === 0xfeff ? s.slice(1) : s); } catch { j = undefined; }
  const shaped = obj(j) && obj(j.ratchet) && obj(j.ratchet.projects);
  const read = (key) => {
    if (!shaped) return broken();
    if (!has(j.ratchet.projects, key)) return null;
    const e = j.ratchet.projects[key];
    if (ratchetEntryBroken(e)) return broken();
    const out = {};
    if (has(e, "approvalGuard") && e.approvalGuard !== undefined) out.approvalGuard = RATCHET_LADDERS.approvalGuard[ladderRank("approvalGuard", e.approvalGuard)];
    if (has(e, "guard") && ladderRank("guard", e.guard) >= 0) out.guard = e.guard;
    if (has(e, "evidence") && ladderRank("evidence", e.evidence) >= 0) out.evidence = e.evidence;
    if (has(e, "revoked") && obj(e.revoked)) out.revoked = e.revoked;
    return out;
  };
  read.json = j;
  read.shaped = shaped;
  return read;
}
// A project's floor — every repository it lies in (S: gitSites' answer), each site's entry for it (read: a site's record reader,
// siteRecordRead — the engine's memoized) → null (no entry, nothing broken) | { approvalGuard?, guard?, evidence?, revoked: [each
// entry's map], broken? }, each setting at its strictest over the sites. A broken walk or site adds ask at least and never drops another
// site's values (the edit guard keeps a valid site's guard — 1.46 F9).
function ratchetFloorOf(S, read) {
  let f = null;
  const lift = (e) => {
    f = f || { revoked: [] };
    for (const k of Object.keys(RATCHET_LADDERS)) if (e[k] !== undefined && ladderRank(k, e[k]) > ladderRank(k, f[k])) f[k] = e[k];
    if (e.broken) f.broken = true;
    if (e.revoked) f.revoked.push(e.revoked);
  };
  if (S.broken) lift({ approvalGuard: "ask", broken: true });
  for (const s of S.sites) {
    const r = read(s.commonDir);
    if (r === "none") continue;
    const e = r === "broken" ? { approvalGuard: "ask", broken: true } : ratchetEntryOf(r.text, s.key);
    if (e) lift(e);
  }
  return f;
}
// The hooks' reading of a project's floor (no memo: one call per candidate project). A network path has none (gitSites).
const ratchetFloorRaw = (dir) => ratchetFloorOf(gitSites(dir), siteRecordRead);
// The user's DEV_SPEC_GUARD_DEFAULT (the edit guard's level where roadmap.json sets none) → true | false | "scope" | "tests" |
// undefined (unset, an unexpanded ${…}, or no word of the ladder) — the engine's userDefaults().guard reads it here.
function userGuardDefault(env = process.env) {
  const v = typeof env.DEV_SPEC_GUARD_DEFAULT === "string" ? env.DEV_SPEC_GUARD_DEFAULT.trim() : "";
  if (!v || /^\$\{[^}]*\}$/.test(v)) return undefined;
  if (/^(?:true|on|yes|1)$/i.test(v)) return true;
  if (/^(?:false|off|no|0)$/i.test(v)) return false;
  const s = v.toLowerCase();
  return s === "scope" || s === "tests" ? s : undefined;
}
// A tracked meta and a floor → a NEW meta, each setting at the stricter of the two, the tracked side read as its EFFECTIVE value (the
// user's DEV_SPEC_GUARD_DEFAULT where meta.guard is unset — guardDefault: a floor of scope never replaces a default of tests, 1.46
// T12). An unknown meta (undefined: roadmap.json can't be read) stays unknown — every change that could weaken counts.
function ratchetMeta(meta, floor, guardDefault) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return meta;
  const m = Object.assign({}, meta);
  if (!floor) return m;
  if (floor.approvalGuard !== undefined && ladderRank("approvalGuard", floor.approvalGuard) > Math.max(0, ladderRank("approvalGuard", m.approvalGuard))) m.approvalGuard = floor.approvalGuard;
  const effGuard = m.guard === undefined ? (guardDefault === undefined ? false : guardDefault) : m.guard;
  if (floor.guard !== undefined && ladderRank("guard", floor.guard) > Math.max(0, ladderRank("guard", effGuard))) m.guard = floor.guard;
  if (floor.evidence === "observed" && m.evidence !== "observed") m.evidence = "observed";
  return m;
}

// Another MCP server's file tools — filesystem's write_file / edit_file / move_file, Desktop Commander's write_file / edit_block, … —
// by the verb in the tool's name, never by the server; dev-spec's own tools (spec_*, steering_scaffold, ears_validate, trace_check) are
// never one. (1.46 X-1) The verb no longer decides WHETHER a call is judged — every MCP tool of a server but dev-spec's own is
// (approvalHookMatcher, mcpPathArgs below) —, only HOW: isMcpFileTool is the engine's covering split (approvalGuardDecision — a verb
// tool's path argument also covers .specs/ as a folder: a move / delete of it; any other tool's reads guarded FILES only).
// MCP_FILE_VERBS is the ONE list of verbs (isMcpFileTool, the engine's whole-folder verbs beside it).
const MCP_FILE_VERBS = ["write", "edit", "create", "move", "rename", "delete", "remove", "copy", "append", "patch", "replace", "save", "put",
  "upload", "mkdir", "touch", "truncate", "unlink", "insert"];
const RE_MCP_FILE_TOOL = new RegExp("^mcp__.+__[\\w-]*?(?:" + MCP_FILE_VERBS.join("|") + ")", "i");
const RE_DEVSPEC_MCP_TOOL = /__(?:spec_[a-z_]+|steering_scaffold|ears_validate|trace_check)$/;
const isMcpFileTool = (tool) => RE_MCP_FILE_TOOL.test(tool) && !RE_DEVSPEC_MCP_TOOL.test(tool);
// The approval-shaped dev-spec tools, under any MCP server prefix (Claude Code: mcp__plugin_dev-spec-driven_spec-driven__spec_approve;
// a project server: mcp__spec-driven__spec_approve; any name a user registered the server under) or bare — m[1] the tool.
const APPROVAL_TOOLS = ["spec_approve", "spec_feature", "spec_init", "spec_add_track"];
const RE_APPROVAL_MCP = new RegExp("^(?:mcp__.+__)?(" + APPROVAL_TOOLS.join("|") + ")$");
// (1.46 X-1) dev-spec's OWN MCP server as Claude Code names a plugin's server — `mcp__plugin_<plugin.json name>_<mcp/servers.json key>__` (a
// test pins it against both files: a rename can only make the exclusion stop excluding, a cost, never widen it). Its tools are the one
// server the approval hook's matcher leaves out — for its COST (85 % of the MCP calls in the owner's sessions), not because it is
// trusted: its writes go through the engine's write gate, and its approval-shaped tools stay matched under any prefix, this one
// included. A dev-spec server registered by hand (`mcp__spec-driven__…`) pays the cost. Letters, digits, `_` and `-` only (no regex
// character: the matcher holds it as written).
const OWN_MCP_PREFIX = "mcp__plugin_dev-spec-driven_spec-driven__";
// hooks/hooks.json's matcher for the approval hook: the shell and edit tools, dev-spec's approval-shaped tools under any prefix, and
// (1.46 X-1) EVERY other MCP tool — any server's, whatever its name holds: a tool whose name names no file verb wrote a guarded file
// through a path argument (Playwright's `browser_take_screenshot {filename: ".specs/roadmap.json"}`), and the verb list let another
// server's `spec_write_file` through by its head. A call that names nothing guarded exits at the hook's text pre-check.
function approvalHookMatcher() {
  return "^(Bash|PowerShell|Monitor|Write|Edit|NotebookEdit|(mcp__.+__)?(" + APPROVAL_TOOLS.join("|") + ")|mcp__(?!" + OWN_MCP_PREFIX.slice(5) + ").+)$";
}
// (FX1-X1, review 1 R1-MCPX1-02) A string the WHATWG URL parser reads as a file: URL → the path Node's url.fileURLToPath gives it — what
// a Node MCP server writing such an argument opens — else null (no file: URL, or one fileURLToPath refuses: a throw adds nothing). The
// hook's own reading (hooks/hook-utils.js fileUriToPath) took `file://` URIs only, without a query or a fragment; the parser also reads
// a query, a fragment, any %-encoded name, `%2e%2e`, `file:/C:/…`, `file:C:/…`, a `C|` drive, a tab or line break anywhere and leading
// control characters — the scheme test is the parser's: its leading C0 controls and spaces dropped, tabs and line breaks anywhere.
const RE_FILE_URL_SCHEME = /^[\x00-\x20]*f[\t\n\r]*i[\t\n\r]*l[\t\n\r]*e[\t\n\r]*:/i;
function nodeFileUrlPath(s) {
  if (typeof s !== "string" || !RE_FILE_URL_SCHEME.test(s)) return null;
  try { return require("url").fileURLToPath(s); } catch { return null; }
}
// An MCP tool's arguments → the strings that may be paths: (1.46 X-1) EVERY string value at any key and depth, and every key (a tool
// may take a map of path → content), trimmed, blank ones dropped; a file:// URI read as its path (uriPath — hooks/hook-utils.js
// fileUriToPath, the hook's and the MCP server's one reading; none: as written). No key-name list (a key no list knew — `out`,
// `filename` nested five deep — wrote roadmap.json unseen), no count, depth, length or line-break bound (lesson 9: a bound on a security
// read is a hole — a 4,583-character `x/../`… path and one holding a line break both wrote roadmap.json: Node resolves them lexically).
// The payload's own bound (the approval hook holds ≤ 64 M characters) and the hook's deadline bound the cost. Walked with a stack of
// its own (no recursion: a payload nested past the call stack's depth is read whole), in the input's order. (FX1-X1, review 1
// R1-MCPX1-02) A string that is a file: URL to the WHATWG parser is ALSO read as Node's url.fileURLToPath reads it (nodeFileUrlPath) —
// a union: never quieter than either reading.
function mcpPathArgs(ti, uriPath) {
  const out = [];
  const push = (v) => {
    const s = v.trim();
    if (!s) return;
    const u = /^file:\/\//i.test(s) && typeof uriPath === "function" ? uriPath(s) : null;
    out.push(u || s);
    const n = nodeFileUrlPath(v);
    if (n && n !== (u || s)) out.push(n);
  };
  const stack = [ti];
  while (stack.length) {
    const v = stack.pop();
    if (typeof v === "string") push(v);
    else if (Array.isArray(v)) for (let i = v.length - 1; i >= 0; i--) stack.push(v[i]);
    else if (v && typeof v === "object") {
      const keys = Object.keys(v);
      for (let i = keys.length - 1; i >= 0; i--) { stack.push(v[keys[i]]); stack.push(keys[i]); }
    }
  }
  return out;
}

// The observe hook's pre-filter, before a tasks.md is parsed (here — the hook runs it before the engine loads — and in the engine's
// observeRun, engine/evidence.js): the run's command bodies as no matcher reading tells apart — split at ` && ` and `;`, a `cd` /
// `set … pipefail` part dropped, leading NAME=value assignments (quotes honoured) and a trailing 2>&1 dropped, then backticks and
// quotes dropped, `\` read as `/`, whitespace folded (observedNorm) — must each appear in the normalized text. A SUPERSET of
// runProvesVerify (every transformation keeps a body a substring of its _Verify:_'s normalized text): a run the matcher accepts
// always passes it. → the bodies ([] — a run of cds / pipefail only — matches nothing).
// (also pipes unspaced, a `./` at a word's start dropped, npm's aliases of `npm test` read as it, `&&` split however spaced, and a
// part that is cmd.exe's / PowerShell's change of folder — chdir, pushd, popd, Set-Location, sl, Push-Location, Pop-Location —
// dropped like `cd`: the matcher's review-5 readings, so the filter stays a superset of it). The whitespace is folded BEFORE the
// split (`\s*&&\s*` never meets a run of blanks).
const observedNorm = (s) => String(s == null ? "" : s).replace(/[`"']/g, "").split(String.fromCharCode(92)).join("/").replace(/\s+/g, " ").trim()
  .replace(/ ?(\|+) ?/g, "$1").replace(/(^|[ ;&|(=])\.\//g, "$1").replace(/\bnpm (?:run(?:-script)? test|t|tst)(?=$|[ ;&|])/g, "npm test");
const RE_OBSERVED_ENV = /^(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|[^\s"'`;&|]*)\s+)+/;
function observedBodies(cmd) {
  const out = [];
  for (let part of String(cmd == null ? "" : cmd).replace(/\s+/g, " ").split(/\s*&&\s*|;/)) {
    part = part.trim();
    if (!part || /^(?:cd|chdir|pushd|popd|sl|set-location|push-location|pop-location)(?:\s|$)/i.test(part) || /^set\s.*pipefail\s*$/.test(part)) continue;
    const b = observedNorm(part.replace(RE_OBSERVED_ENV, "").replace(/\s+2>&1$/, ""));
    if (b) out.push(b);
  }
  return out;
}

// ---- the CLI's flags, read before the engine loads (1.30, review 8 — ds-maint 13) ---------------------------------------------------
// The CLI's boolean switches — ONE list: the CLI's BOOL_FLAGS (cli/commands.js; its value flags are VALUE_FLAG_SPECS there) and the
// approval guard's shell lexer (approval.js cliApprovalAction — `dev-spec approve …` parsed: any other `--flag` takes the next word as
// its value) read it, and so does the facade (spec.CLI_SWITCHES). It lived in engine/guards.js: a mistyped `--flag` loaded the whole
// engine (~0.17 s) to be refused. A new switch goes HERE (in a CLI-only list the lexer would read the next word as its value);
// cli/tests/02-surfaces-parity.js holds an operation argument's `type` (switch / bool) to it.
const CLI_SWITCHES = new Set(["json", "run", "remove", "write", "md", "html", "batch", "include-brief", "include-body", "code", "force",
  "reopen", "yes", "brownfield", "parallel", "clear", "apply", "discovery", "expect-fail", "help", "matrix", "csv", "waves",
  "print-config"]); // (print-config: 1.16 C1 — statusline --print-config)
CLI_SWITCHES.add("revoke"); // approve <feature> <phase> --revoke (the approval hook reads it as a switch too)
CLI_SWITCHES.add("gherkin"); // export [f] --gherkin (= spec_export {format: "gherkin"})
CLI_SWITCHES.add("install").add("uninstall"); // merge-state --install / --uninstall (the git merge driver's setup)
CLI_SWITCHES.add("explain"); // classify "<text>" --explain (= spec_classify {explain: true})
CLI_SWITCHES.add("adr"); // export [f] --adr (= spec_export {format: "adr"})
CLI_SWITCHES.add("dry-run"); // import … --dry-run (= spec_import {dryRun: true} — nothing written, the same result + a preview)
CLI_SWITCHES.add("tests"); // dupes [feature] --tests (= spec_scan {duplicates: true, tests: true} — test files too)
CLI_SWITCHES.add("accept"); // feature protect <f> <file> --accept --reason "…" (= spec_feature {action: "protect", accept: true}) — 1.36.0 review 3
CLI_SWITCHES.add("all"); // doctor --all (= spec_doctor {all: true} — 1.43 the garden: the whole project by priority, read-only)
CLI_SWITCHES.add("allow-writes").add("remote").add("show"); // buttons / demo (1.64)
CLI_SWITCHES.add("no-open"); // comment --no-open (1.64: the address is printed, no browser is opened)
CLI_SWITCHES.add("keep").add("trust-crates"); // test-review --keep (1.65: its copy stays; --clear removes it) · --trust-crates (a Rust suite is reviewed)
CLI_SWITCHES.add("history"); // run report --history (1.61: every autopilot run recorded here, newest first, and the recent pace)

// Did-you-mean — the one edit distance behind every suggestion: a track (tracks.js suggestTrack), a tool argument (the MCP server's
// unknown-argument refusal), a CLI flag (cli/main.js — before the engine loads), an eval-harness flag. The engine's closestName IS this
// one (core.js). Words are short (names, keys), so the O(a·b) table is cheap.
// The optimal-string-alignment distance: insert, delete, substitute — and a transposition ('sasa', 'revokde') — cost 1.
function osaDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
// The candidate nearest to `word` — compared case-insensitively — within `limit(candidate, word)` edits (default: max(1,
// ⌊candidate length / 3⌋), the CLI's rule for a mistyped flag; the first of equals wins), else null. A suggestion only:
// never accepted as input.
function closestName(word, candidates, limit) {
  const w = String(word == null ? "" : word).toLowerCase();
  const max = typeof limit === "function" ? limit : (c) => Math.max(1, Math.floor(c.length / 3));
  let best = null;
  for (const c of candidates || []) {
    if (typeof c !== "string") continue;
    const n = osaDistance(w, c.toLowerCase());
    if (n <= max(c, w) && (!best || n < best.n)) best = { c, n };
  }
  return best ? best.c : null;
}

// ---- the e2e tester's browser (1.46) ----------------------------------------------------------------------------------------------
// ONE list of the tester's tools: agents/spec-e2e-tester.md's `tools:` line (mcp/tests/17-docs.js holds it to these), hooks.json's
// e2e entry (e2eHookMatcher — mcp/tests/10-guards-e2e-hook.js holds it to this) and hooks/e2e-hook.js. The Playwright MCP's page
// tools by exact name — never a server-level grant (a namesake server's tools, a node-side tool a later release adds) — under the two
// server names a user's Playwright MCP has: one added as `playwright`, and the official `playwright` plugin's.
const E2E_PAGE_TOOLS = ["navigate", "navigate_back", "snapshot", "click", "type", "press_key", "select_option", "hover", "handle_dialog",
  "wait_for", "take_screenshot", "console_messages", "evaluate"];
const E2E_SERVERS = ["playwright", "plugin_playwright_playwright"];
const e2eHookMatcher = () => "^mcp__(" + E2E_SERVERS.join("|") + ")__browser_(" + E2E_PAGE_TOOLS.join("|") + ")$";
// The tester's agent_type: the plugin's agent or a user's copy of it (the SubagentStart / SubagentStop matchers' spelling).
// hooks/e2e-hook.js carries the same pattern before this file loads (its pre-filter); mcp/tests/10-guards-e2e-hook.js pins the two.
const RE_E2E_TESTER = /^(?:dev-spec-driven:)?spec-e2e-tester$/;
// The file the controller writes the app's URL into, beside the screenshots: .specs/<feature>/.execution/e2e/<E2E_ORIGIN_FILE>
// (references/subagent-execution.md → The e2e pass, step 5 — mcp/tests/10-guards-e2e-hook.js plants it as the prose says).
const E2E_ORIGIN_FILE = "origin";
// A URL on this machine — the e2e hook's navigation rule: http(s), and the host as WHATWG parses it (the browser's own canonical form:
// 127.1, 0x7f.0.0.1 and 2130706433 are 127.0.0.1) is localhost, [::1] or 127.x.y.z. Never the text: `127.0.0.1.nip.io`,
// `localhost.evil.example`, `localhost.` (trailing dot) and a userinfo trick are other hosts. u: a URL or its text (unparsable → false).
function isLoopbackUrl(u) {
  let x = u;
  if (!(x instanceof URL)) { try { x = new URL(String(u)); } catch { return false; } }
  if (x.protocol !== "http:" && x.protocol !== "https:") return false;
  const h = x.hostname;
  return h === "localhost" || h === "[::1]" || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h);
}

module.exports = {
  SESSION_MAX_UP, PROJECT_MAX_UP, RE_AUTOGEN, RE_UNEXPANDED_VAR, unexpandedVar, usable, RE_HOME_PREFIX, expandHome, isNetwork, shareOf, foreignShare,
  FOLD_CASE, fsTargetPath, editTargets, utf16OrUtf8, textOf, jsonOf, readText, readJsonFile, isUtf16, openRegular, readRegularText, readRegularJson,
  SHORT_NAME_LONGS, shortNameOf, mayShortOf, mayShortName, shortAliasesOf, mayShortIn, shortNamesRead, shortDirAt, winPathTrim, realPrefix, realPathLoose, longPath, withFsMemo,
  isDevSpecProject, specsHoldProject, nearestDevSpec, nearestSpecs, nearestProject, resolveProjectDir, notProjectFolder, sessionAnchors, sessionProjects,
  trimSlashEnd, approvalPlain, approvalMayBe, approvalCommandMayBe, wholeCommandMayBe, bodyMayWrite, folderOpStarts, projectsIn, APPROVAL_CANDIDATE_TESTS, RE_APPROVAL_VERB, dotGlob, GIT_PATHSPEC_WRITERS, GIT_VALUE_OPTIONS,
  GIT_COMMANDS, isGitWord, gitPathspecWrite, gitTickWrite,
  guardedFileOf, specsParentOf, GUARDIAN_CHECK, RE_GUARDIAN_SCAN, isGuardianCheck, guardianGuardOn, JOURNAL_FILE, JOURNAL_OLD, JOURNAL_MAX, journalPathOf, fileKey, lineDigest, logLines, stateDigest, jsonText, logPrefixDigests,
  RATCHET_LADDERS, ladderRank, gitSites, siteRecordRead, ratchetEntryOf, ratchetEntryBroken, ratchetReader, ratchetFloorOf, ratchetFloorRaw, userGuardDefault, ratchetMeta,
  MCP_FILE_VERBS, isMcpFileTool, APPROVAL_TOOLS, RE_APPROVAL_MCP, OWN_MCP_PREFIX, approvalHookMatcher, mcpPathArgs, nodeFileUrlPath, observedNorm, observedBodies,
  CLI_SWITCHES, closestName,
  E2E_PAGE_TOOLS, E2E_SERVERS, e2eHookMatcher, RE_E2E_TESTER, E2E_ORIGIN_FILE, isLoopbackUrl,
};
