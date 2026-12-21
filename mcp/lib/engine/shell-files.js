"use strict";

/**
 * dev-spec-driven engine — the shell's file operations: what each program writes, removes, moves or links to, by its
 * words (shellSegOps), in Bash, PowerShell and cmd.exe, with the variables, lists and loops it follows, and what that is of the spec
 * state (shellOpActions).
 * Split out of guards.js in 1.53, line for line (a file Semgrep reads within its time limit).
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const path = require("path");
const { shortAliasesOf, winPathTrim, mayShortName, fsTargetPath: guardTargetPath, longPath, shortNamesRead, GIT_VALUE_OPTIONS, GIT_PATHSPEC_WRITERS, isGitWord,
  trimSlashEnd } = require("../probe.js"); // load time
const { countReads } = require("./shell-lex.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let APPROVAL_COMMAND_MAX, globMayName, programAt, RE_HERE_COMMAND, APPROVAL_WRAPPERS, shellCommandWords, APPROVAL_SHELLS, RE_APPROVAL_VAR_WORD, RE_RM_DEEP,
  RE_RM_VAR, APPROVAL_TEXT_PROGRAMS, APPROVAL_READERS, APPROVAL_WRITERS_ANY, APPROVAL_REMOVERS, APPROVAL_MOVERS, APPROVAL_WRITERS_TARGET,
  APPROVAL_WRITERS_INPLACE, APPROVAL_WRITERS_OTHER, APPROVAL_STDIN_SHELLS, RE_PS_READER, isDevSpecWord; // shell-lex.js
let heldGit; // shell-carried.js
let approvalPathText, approvalGuardedFile, approvalProgram, gitWriteTargets, gitOutputs, gitPathspecs, gitPathspecActions, approvalGuardedDir; // shell-git.js
let sessionUsable; // guards.js
let RE_CMD_UNI_BLANK; // approval.js
let rsyncWhole, nameTakes, shellHoldsSpecs; // shell-folders.js
let own, isNetworkPath; // core.js · files.js
function __link(E) { ({ heldGit, APPROVAL_COMMAND_MAX, globMayName, programAt, RE_HERE_COMMAND, APPROVAL_WRAPPERS, shellCommandWords, APPROVAL_SHELLS, RE_APPROVAL_VAR_WORD, RE_RM_DEEP,
  RE_RM_VAR, APPROVAL_TEXT_PROGRAMS, APPROVAL_READERS, APPROVAL_WRITERS_ANY, APPROVAL_REMOVERS, APPROVAL_MOVERS, APPROVAL_WRITERS_TARGET,
  APPROVAL_WRITERS_INPLACE, APPROVAL_WRITERS_OTHER, APPROVAL_STDIN_SHELLS, RE_PS_READER, isDevSpecWord, approvalPathText, approvalGuardedFile,
  approvalProgram, gitWriteTargets, gitOutputs, gitPathspecs, gitPathspecActions, approvalGuardedDir, sessionUsable, RE_CMD_UNI_BLANK, rsyncWhole, nameTakes,
  shellHoldsSpecs, own, isNetworkPath } = E); }

// --- the shell's file operations ---------------------------------------------------------------------------
const SHELL_VAR = "\u0001"; // in a path: a variable left unresolved ($X, ${X}, $env:X, %X%) — it may hold anything but is never read as .specs
const SHELL_ANY = "\u0002"; // in a path: any chain of folders, dot folders included (find descends into .specs/, a recursive listing)
const GUARDED_NAMES = ["roadmap.json", ".state.json", "observed.jsonl"];
// dev-guardian's settings (guardian.js — guarded only while a check runs the gate: guardianGuardFilter)
const isGuardianSetting = (h) => !!h && /^guardian-/.test(String(h.setting || ""));
const RE_SHELL_WILD = /[*?[\u0001\u0002]/;
// What tracking may build, and what it may make the readers read again (1.41.1; review 1 S1-F3, review 2 R2H-F2 / F4). ctx (a reading's —
// approvalGuardDecision's, shellWriteTargets'): ctx.tooLong — the approval guard's `too-long`, the first bound passed — is "value": a
// text tracking BUILDS past APPROVAL_COMMAND_MAX, the read limit (a variable's value, a word with its variables put in, the cd folder,
// a `-c` script with its positional parameters: `A=$A$A` doubles — 21 doublings of 8 characters are 16 M) — that reference reads as
// SHELL_VAR (a value stops growing there; the other variables keep being read: `D=tests` after it, as the edit guard needs), or
// "total": the text the PATHS are read with past APPROVAL_TRACK_WORK (each value put in a path word, each cd folder put before a
// relative one — what the path readers read again) — every variable reads as SHELL_VAR from then on (ctx.workOut). An assignment costs
// the work of copying its value only: `FLAGS="$FLAGS --x"` ×500 builds 12 K and reads nothing (review 2: counting every re-read
// against the read limit refused monorepo commands of 3–4 K). APPROVAL_TRACK_WORK, measured (claude-code-integration.md → Human
// approval guard): ~0.3 µs a character through the path readers on Windows 11 — 2 M is ≤ 1 s at the bound, under the hook's deadline.
const APPROVAL_TRACK_WORK = 2 * 1024 * 1024;
// (1.51, review 1 R1-PRE-09) the second reading's own bound (its ctx.workMax — the state copies it makes at each child, the paths it reads
// again): past it the command is too long, refused, and that reading stops. It runs in every project's every round where the first
// refused nothing — 12 projects, up to 3 rounds each: measured (claude-code-integration.md → Human approval guard), a few ms a reading
const APPROVAL_CHILD_WORK = 256 * 1024, APPROVAL_CHILD_SEG = 64; // (a segment the second reading reads, charged as 64 characters read)
// A word with the variables the same command assigned put in (`D=.specs; … $D/roadmap.json`), any other one marked SHELL_VAR. inPath:
// a path word (the work budget too). unseen (FX2, git's pathspec and root readings): a variable whose value the reading could not
// read (ctx.unseen — shellTrack) is put in followed by SHELL_VAR — uncertain, it covers.
const RE_SHELL_VAR_REF = /\$\{(?:env:)?([A-Za-z_]\w*)\}|\$\{[^{}]*\}|\$(?:env:)?([A-Za-z_]\w*)|\$[0-9@*#?$!]|%([A-Za-z_]\w*)%/gi;
// (review 5) Bash's `~+` and `~-` at a word's head are $PWD and $OLDPWD (`cd ~+/.specs/alpha`, `rm -f ~-/.state.json`): read as those
const RE_TILDE_DIR = /^~([+-])(?=$|[\\/])/;
function shellVarText(w, vars, ctx, inPath, unseen) {
  const s = String(w).replace(RE_TILDE_DIR, (m, c) => (c === "+" ? "$PWD" : "$OLDPWD"));
  let size = s.length;
  return s.replace(RE_SHELL_VAR_REF, (m, a, b, c) => {
    const k = String(a || b || c || "").toLowerCase();
    if (!(k && vars && own(vars, k)) || (ctx && ctx.workOut)) return SHELL_VAR;
    const v = vars[k];
    size += v.length - m.length;
    if (!shellBuilt(ctx, size) || (inPath && !shellWork(ctx, v.length))) return SHELL_VAR;
    return unseen && ctx && ctx.unseen && ctx.unseen.has(k) ? v + SHELL_VAR : v;
  });
}
// The variable names a text refers to (lowercased; shellVarText's references — one pass).
const shellVarNames = (s) => [...String(s).matchAll(RE_SHELL_VAR_REF)].map((m) => String(m[1] || m[2] || m[3] || "").toLowerCase()).filter(Boolean);
// ctx's bounds: a text of `size` characters built → may it be? n more characters for the path readers → may they be? (no ctx: no
// bound — a reading without tracking builds nothing)
function shellBuilt(ctx, size) {
  if (!ctx || size <= APPROVAL_COMMAND_MAX) return true;
  if (!ctx.tooLong) ctx.tooLong = "value";
  return false;
}
function shellWork(ctx, n) {
  if (!ctx) return true;
  ctx.work = (ctx.work || 0) + n; // (it only grows: once past the bound, every later call is past it too)
  if (ctx.work <= (ctx.workMax || APPROVAL_TRACK_WORK)) return true;
  ctx.workOut = true;
  if (!ctx.tooLong) ctx.tooLong = "total";
  return false;
}
// Bash's brace expansion of a word (`{.specs,x}/roadmap.json`, `roadmap.json{,}`, `appro{v,}e`) → its words (at most `cap`); a group
// without a comma — or after a `$` — stays as it is. (FX1, review 1 R1G-4) Past the bound the rest is NEVER dropped in silence: the list
// says so (`.over`) and each reader reads the word as uncertain — git's pathspecs as covering, a shell path also with every group as any
// text (braceAny), a CLI subcommand as a guarded one, the edit guard's target also with every group as a glob (FX2, R2G-9). One budget for the whole expansion: the search stops at the bound (it built every
// group's alternatives first — 2^n calls: 22 groups took 5 s).
// (1.51) seq: the approval guard's readings — Bash's sequence expressions too (`{a..c}`, `{1..3}`, `{z..a..2}`): their words ADDED to
// the ones above (a second pass, the same budget), which keep each sequence as written; the edit guard's reading and quality.js pass none
const RE_BRACE_SEQ = /^(?:(-?\d{1,9})\.\.(-?\d{1,9})|([A-Za-z])\.\.([A-Za-z]))(?:\.\.(-?\d{1,9}))?$/;
const RE_BRACE_SEQ_IN = /\{(?:-?\d{1,9}\.\.-?\d{1,9}|[A-Za-z]\.\.[A-Za-z])(?:\.\.-?\d{1,9})?\}/;
function braceExpand(s, cap = 32, seq = false) {
  const out = [];
  const budget = { left: cap, over: false };
  braceInto(String(s), out, budget);
  if (seq && RE_BRACE_SEQ_IN.test(String(s))) braceInto(String(s), out, budget, true);
  if (budget.over) out.over = true;
  return out;
}
// A sequence's words — integers (zero-padded as Bash pads them) or the characters between two letters — at most n + 1 (past the
// budget braceInto marks the list over), or null where the group is none
function braceSeq(body, n) {
  const m = RE_BRACE_SEQ.exec(body);
  if (!m) return null;
  const num = m[1] !== undefined, a = num ? Number(m[1]) : m[3].charCodeAt(0), z = num ? Number(m[2]) : m[4].charCodeAt(0);
  const step = (Math.abs(Number(m[5])) || 1) * (a <= z ? 1 : -1), pad = num && /^-?0\d/.test(m[1] + " " + m[2]) ? Math.max(m[1].length, m[2].length) : 0;
  const out = [];
  for (let v = a; (step > 0 ? v <= z : v >= z) && out.length <= n; v += step) out.push(num ? String(v).padStart(pad, "0") : String.fromCharCode(v));
  return out;
}
function braceInto(s, out, b, seq) {
  braceExpand.reads++; // (the calls, a count: mcp/tests/10-guards-hooks-cost.js — linear in the groups)
  let depth = 0, open = -1;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "{" && s[i - 1] !== "$") { if (depth++ === 0) open = i; }
    else if (c === "}" && depth && --depth === 0) {
      const body = s.slice(open + 1, i);
      let parts = [];
      for (let j = 0, d = 0, from = 0; j <= body.length; j++) {
        if (j === body.length || (body[j] === "," && d === 0)) { parts.push(body.slice(from, j)); from = j + 1; }
        else if (body[j] === "{") d++;
        else if (body[j] === "}" && d) d--;
      }
      if (parts.length < 2 && !(seq && (parts = braceSeq(body, b.left)))) continue;
      for (const part of parts) { if (b.over) return; braceInto(s.slice(0, open) + part + s.slice(i + 1), out, b, seq); }
      return;
    }
  }
  if (b.left <= 0) { b.over = true; return; }
  b.left--;
  out.push(s);
}
// A word with each brace group (one braceExpand would expand) as any text — three SHELL_ANY segments (a group may hold separators:
// `{…,.specs/roadmap.json}`; three reach the deepest guarded name, an observed log): the superset of its alternatives past the bound.
countReads(braceExpand);
function braceAny(s, any = SHELL_ANY + "/" + SHELL_ANY + "/" + SHELL_ANY, seq = false) {
  let out = "", depth = 0, open = -1, from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "{" && s[i - 1] !== "$") { if (depth++ === 0) open = i; }
    else if (c === "}" && depth && --depth === 0) {
      let comma = false;
      for (let j = open + 1, d = 0; j < i && !comma; j++) { if (s[j] === "{") d++; else if (s[j] === "}" && d) d--; else if (s[j] === "," && d === 0) comma = true; }
      const sq = !comma && seq && RE_BRACE_SEQ.exec(s.slice(open + 1, i)); // (a sequence's words hold no separator — but a letter range over `\`: one name)
      if (comma || sq) { out += s.slice(from, open) + (sq && !(sq[3] && (sq[3] < "\\") !== (sq[4] < "\\")) ? "*" : any); from = i + 1; }
    }
  }
  return out + s.slice(from);
}
// One path segment read as a glob → (name) => may it be that name? (case folded — a superset where the file system keeps case), or
// null (globMayName: never a RegExp built from the glob). Bash (dotglob off): a leading * ? [ never matches a dot; PowerShell /
// cmd.exe wildcards do. SHELL_VAR / SHELL_ANY match anything.
const SHELL_GLOB = { star: /^[\s\S]$/, any: /^[\s\S]$/, wild: SHELL_VAR + SHELL_ANY };
const SHELL_GLOB_BASH_LEAD = { ...SHELL_GLOB, noDot: true };
const shellGlob = (seg, mode) => globMayName(seg, mode === "bash" && /^[*?[]/.test(seg) ? SHELL_GLOB_BASH_LEAD : SHELL_GLOB);
// May the segment be a name? → (name, varOk) => boolean: a plain one equals it (case folded); a glob may match it (read ONCE, on the
// first name a glob is asked — shellPathFacts asks a segment up to ten names: S1-F1); a variable never stands for .specs (varOk false).
// (1.50, review 3: R3-GUARD-06) a glob segment's answers by name, kept (SEG_MAY: SEG_MAY_MAX segments of up to SEG_MAY_LEN characters,
// then emptied): a list re-read whole asks the same filter (`*.tmp`) the same names once per folder — the matcher's runs were most of
// the reading's time.
const SEG_MAY = new Map(), SEG_MAY_MAX = 4096, SEG_MAY_LEN = 256;
function shellSegReader(seg, mode) {
  const wild = RE_SHELL_WILD.test(seg);
  const plain = wild ? null : seg.toLowerCase(), hasVar = wild && seg.includes(SHELL_VAR);
  let may, memo = null; // the glob's matcher once read (null: a set no RegExp reads); its answers so far
  if (wild && seg.length <= SEG_MAY_LEN) {
    const k = mode + "\u0000" + seg;
    memo = SEG_MAY.get(k);
    if (!memo) { if (SEG_MAY.size >= SEG_MAY_MAX) SEG_MAY.clear(); SEG_MAY.set(k, (memo = new Map())); }
  }
  return (name, varOk) => {
    if (!wild) return plain === name;
    if (!varOk && hasVar) return false;
    const known = memo ? memo.get(name) : undefined;
    if (known !== undefined) return known;
    if (may === undefined) may = shellGlob(seg, mode);
    // (1.51) cmd.exe's wildcards are Windows' own file search: an 8.3 alias of the name matches too (`got` stays a boolean: SEG_MAY keeps it)
    const got = !!may && (may(name) || (mode === "cmd" && shortAliasesOf(name).some(may)));
    if (memo) memo.set(name, got);
    return got;
  };
}
// A path (its variables already put in) → what it may name: { text, wild, specs (the first segment that is or may be .specs, else -1),
// dir (it is — or may be — .specs itself), guarded (approvalGuardedFile: an exact path — dev-spec's own), guardianFile (dev-guardian's
// launcher or baseline, exactly), may (it may be roadmap.json, a .state.json or an observed log there), name (its last segment may be
// one of those names, wherever it lies), guardianSelf / guardianHit (.guardian/ itself / or its baseline, a glob too), folder (it may be
// a folder: no extension), execution (inside an .execution/ folder), lock (a lock file) }.
// dev-guardian's files are a fact of their OWN, never `guarded` (review 9): its actions count only while a check runs the gate
// (guardianGuardFilter drops them), so every reading takes them as an action ADDED to what the path is without them — `git restore
// .specs/guardian.cjs` stays a feature folder's restore (approvalGuardedDir) as in 1.29, the launcher's guard-down beside it.
// (1.51) A path's facts kept by shell and text (SHELL_FACTS: the first SHELL_FACTS_MAX texts of up to SEG_MAY_LEN characters, never
// emptied — past the bound a new text is made each time and the kept ones are still served: an emptied memo re-read in the same order
// made every text again, review 1 R1-REST-01; never changed by a reader). shellPathFactsOf is pure in its two parameters (and the
// process's platform): a new input joins the key. The approval hook reads one command once per candidate project and round — 12
// projects read its paths 12 to 36 times.
const SHELL_FACTS = new Map(), SHELL_FACTS_MAX = 65536;
function shellPathFacts(t0, mode) {
  shellPathFacts.reads++;
  const k = t0.length <= SEG_MAY_LEN ? mode + "\u0000" + t0 : null, kept = k && SHELL_FACTS.get(k);
  if (kept) return kept;
  const f = shellPathFactsOf(t0, mode);
  if (k && SHELL_FACTS.size < SHELL_FACTS_MAX) SHELL_FACTS.set(k, f);
  return f;
}
function shellPathFactsOf(t0, mode) {
  shellPathFactsOf.reads++;
  const t = approvalPathText(t0);
  const segs = t.split("/").filter(Boolean);
  const n = segs.length;
  const wild = RE_SHELL_WILD.test(t);
  const readers = [];
  const segCould = (i, name, varOk) => (readers[i] || (readers[i] = shellSegReader(segs[i], mode)))(name, varOk);
  let specs = -1;
  for (let i = 0; i < n && specs < 0; i++) if (segCould(i, ".specs", false)) specs = i;
  const last = n ? segs[n - 1] : "";
  const could = (name) => n > 0 && segCould(n - 1, name, true);
  // (1.51) segment i may be that folder — not only the first segment that may be .specs (a wildcard folder may come before it)
  const at = (i, dir) => i >= 0 && segCould(i, dir, false);
  const found = wild ? null : approvalGuardedFile(t);
  // (1.30.1) a glob that may be dev-guardian's launcher — `.specs/guard*.cjs`, `.specs/*.cjs`, `.s*/guardian.cjs`: Bash expands it to the
  // file when it exists (its baseline's glob is guardianHit below, since review 9)
  const launcherGlob = wild && specs >= 0 && at(n - 2, ".specs") && could("guardian.cjs") ? { setting: "guardian-launcher" } : null;
  const guardianFile = isGuardianSetting(found) ? found : launcherGlob;
  const guarded = isGuardianSetting(found) ? null : found;
  // (1.51: an ANY before the last segment stands for `.specs/<feature>/.execution` too — a chain of folders counted as one segment)
  const may = !!guarded || (wild && specs >= 0 && ((at(n - 2, ".specs") && could("roadmap.json")) || (specs < n - 1 && could(".state.json")) ||
    ((specs < n - 2 || segs[n - 2] === SHELL_ANY) && segCould(n - 2, ".execution", true) && could("observed.jsonl")))) ||
    // a guarded name in a folder an unknown variable names (`$DIR/roadmap.json`, `$F/.state.json`): it may be there — fail closed
    (n >= 2 && !RE_SHELL_WILD.test(last) && segs.slice(0, -1).some((s) => s.includes(SHELL_VAR)) && GUARDED_NAMES.includes(last.toLowerCase()));
  const tail = wild ? last.replace(/^[\s\S]*[*?\]\u0001\u0002]/, "") : last;
  // dev-guardian's baseline folder (1.30, review 9): the first segment that is — or may be — .guardian; guardianSelf, the path IS it;
  // guardianHit, the path is it or may be its baseline.json (an entry directly in it, a glob too: `.guardian/*`) — what replacing,
  // removing or filling the folder reaches (`rm -rf .guardian`, `cp -r evil/. .guardian/`, `git checkout -- .guardian`)
  let gi = -1;
  for (let i = 0; i < n && gi < 0; i++) if (segCould(i, ".guardian", false)) gi = i;
  const guardianSelf = gi >= 0 && at(n - 1, ".guardian");
  const guardianHit = guardianSelf || (gi >= 0 && at(n - 2, ".guardian") && could("baseline.json"));
  return { text: t, wild, specs, dir: specs >= 0 && at(n - 1, ".specs"), guarded, guardianFile, may, name: GUARDED_NAMES.some(could), guardianSelf, guardianHit,
    folder: wild ? !/\.[A-Za-z0-9]{1,10}$/.test(tail) : !/^[^.][\s\S]*\.[A-Za-z0-9]{1,10}$/.test(last),
    execution: specs >= 0 && segs.slice(specs + 1).some((s) => s.toLowerCase() === ".execution"), lock: !wild && /\.lock$/i.test(last) };
}
countReads(shellPathFacts);
countReads(shellPathFactsOf);
// A path word → its readings: each brace expansion (Bash), as written and — after a `cd` earlier in the same command — under that folder;
// on win32 (ctx.win) each also as Windows reads it (shellWinReading: an 8.3 alias, a trailing dot / space).
function shellPathReadings(w, mode, ctx, removed) {
  const t = shellVarText(w, ctx && ctx.vars, ctx, true);
  const out = [];
  const alts = mode === "bash" ? braceExpand(t, 32, true) : [t];
  // (1.50) read by their text alone, beside the rest: past Bash's bound, each group as one segment (a name at a fixed depth behind it); the
  // elements of a list a PowerShell variable holds; what a loop's variable may hold (ctx.loops), where it is removed
  const added = alts.over ? [braceAny(t, SHELL_ANY, true)] : mode === "ps" && t !== w && t.includes(",") ? t.split(",").map((x) => x.trim()).filter(Boolean) : [];
  const held = removed && ctx && ctx.loops ? shellLoopText(w, ctx, mode) : null;
  if (held !== null) added.push(...(mode === "bash" ? braceExpand(held, 32, true) : [held]));
  const disk = ctx && ctx.disk, all = alts.over ? alts.concat(braceAny(t, undefined, true)) : alts;
  for (const [i, a] of all.concat(added).entries()) {
    if (ctx && i === all.length) ctx.disk = null;
    const texts = [a];
    // (the cd folder put before it counts toward the command's read: `cd <60 K>; cp a b; cp a b; …` read it again for every path)
    if (ctx && ctx.cwd && !/^(?:[\\/~]|[A-Za-z]:|\u0001)/.test(a) && shellWork(ctx, ctx.cwd.length + 1)) texts.push(ctx.cwd + "/" + a);
    for (const x of texts) {
      out.push(shellPathFacts(x, mode));
      const wr = shellWinReading(x, ctx);
      if (wr !== null) out.push(shellPathFacts(wr, mode));
    }
  }
  if (ctx) ctx.disk = disk;
  return out;
}
// (1.50) A word with the loop variables it names put in (shellTrack's loop), or null where it names none — a loop of its shell (mode):
// Bash's `d` is not PowerShell's `$d` (review 1, R1-GUARD-11).
function shellLoopText(w0, ctx, mode) {
  let size = w0.length, held = false;
  // (1.51) cmd.exe's for variable: %x (%%x in a batch file, %~nx with its modifiers)
  const w = mode !== "cmd" ? w0 : w0.replace(/%%?(?:~[a-z]*)?([a-z])(?![\w%])/gi, (m, a) => { const v = ctx.loops["cmd:%" + a.toLowerCase()]; if (v === undefined || !shellWork(ctx, v.length)) return m; held = true; return v; });
  const t = w.replace(RE_SHELL_VAR_REF, (m, a, b, c) => {
    const n = String(a || b || c || "").toLowerCase(), k = mode + (own(ctx.loops, mode + ":" + n) ? ":" : ":=") + n; // (1.51: a loop's, else a list's)
    if (!own(ctx.loops, k) || !n) return m;
    const v = ctx.loops[k];
    size += v.length;
    if (!shellBuilt(ctx, size) || !shellWork(ctx, v.length)) return m;
    held = true;
    return v;
  });
  return held ? shellVarText(t, ctx.vars, ctx, true) : null;
}
// A shell path as Windows reads it, when that differs from its text (ctx.win — the approval guard's on win32; null otherwise): Win32's
// trailing dots / spaces dropped (winPathTrim — cmd.exe and PowerShell write `.specs\roadmap.json.` as roadmap.json), and each 8.3 alias
// of a guarded name (`SPECS~1`, `GUARDI~1/BASELI~1.JSO`) read as its long name — through the file system when the path is local
// (longPath: the real path of its deepest existing folder, ≤ SHORT_DISK_UP levels — an alias the volume made is expanded, a real folder
// that merely looks like one stays itself), at most SHORT_DISK_PATHS paths a call (ctx.disk; as many again for the readings 1.48 added:
// ctx.moreDisk); else, or past that, by the 8.3 rule (fail closed: a missing SPECS~1 is read as .specs). Never a disk call on a network path, nor on one an unknown variable / glob leads.
const SHORT_DISK_PATHS = 32;
const SHORT_DISK_UP = 8;
function shellWinReading(x, ctx) {
  if (!ctx || !ctx.win) return null;
  const t = winPathTrim(x);
  if (!mayShortName(t)) return t !== x ? t : null;
  const abs = /^(?:[\\/]|[A-Za-z]:)/.test(t);
  const base = abs ? "" : sessionUsable(ctx.base) && !isNetworkPath(ctx.base) ? path.resolve(guardTargetPath(ctx.base)) : null;
  if (base !== null && !/^[\u0001\u0002*?[]/.test(t) && !isNetworkPath(t) && ctx.disk && ctx.disk.left > 0) {
    ctx.disk.left--;
    let long = null;
    // (Windows' separators either way — the same reading wherever it runs: on win32 `/` and `\` are one, elsewhere only `/` would split)
    const wt = guardTargetPath(t).replace(/\\/g, "/");
    try { long = longPath(abs ? path.resolve(wt) : path.resolve(base, wt), true, SHORT_DISK_UP); } catch { long = null; }
    if (long) return long;
  }
  const s = shortNamesRead(t);
  return s !== x ? s : null;
}
// The operands of a POSIX-style command from words[from] → { pos: [indices], val: {option: {i} | {text}}, flags: [words] }: `--` ends the
// options, `--x=v` carries its value, an option in `takes` takes the next word; `slash` (cmd.exe, robocopy, xcopy): `/x` is an option —
// `//x` too, Git Bash's spelling of it (MSYS turns a leading // into /, as restScript reads `cmd //c`; fix round 2, R2-GUARD-02: `//H`
// read as an operand shifted mklink's link and target); a RegExp (1.48): the words it matches are the options.
function shellOperands(words, from, takes, slash) {
  const pos = [], val = Object.create(null), flags = [];
  for (let i = from, dd = false; i < words.length; i++) {
    const w = words[i];
    const opt = !dd && w.length > 1 && (w[0] === "-" || (slash && (slash === true ? /^\/\/?(?:[A-Za-z?]{1,3}|[A-Z]{2,})(?::\S*)?$/ : slash).test(w)));
    if (!opt) { pos.push(i); continue; }
    if (w === "--") { dd = true; continue; }
    const eq = /^(--?[A-Za-z][\w-]*)=([\s\S]*)$/.exec(w);
    if (eq) { val[eq[1]] = { text: eq[2] }; continue; }
    flags.push(w);
    if (takes && takes.has(w) && i + 1 < words.length) val[w] = { i: ++i };
  }
  return { pos, val, flags };
}
const shellTakes = (list) => new Set(list.split(" "));
const SHELL_TAKES = {
  cp: shellTakes("-t --target-directory -S --suffix"), mv: shellTakes("-t --target-directory -S --suffix"), ln: shellTakes("-t --target-directory -S --suffix"),
  install: shellTakes("-t --target-directory -S --suffix -m --mode -o --owner -g --group"), scp: shellTakes("-P -i -o -F -c -l -S -J"),
  rsync: shellTakes("-e --rsh --rsync-path --exclude --include --filter -f --exclude-from --include-from --files-from --log-file --partial-dir --temp-dir -T --backup-dir --suffix --chmod --chown --link-dest --compare-dest --copy-dest -B --block-size --max-size --min-size --timeout --port --password-file --out-format --iconv --bwlimit --info --debug -M --remote-option"),
  truncate: shellTakes("-s --size -r --reference"), shred: shellTakes("-n --iterations -s --size --random-source"),
  sed: shellTakes("-e -f --expression --file -l --line-length"), perl: shellTakes("-e -E -I -M -m"), ruby: shellTakes("-e -r -I -C -E"),
  awk: shellTakes("-f -v -F -i -e -l -E --include --source --load --file --assign --field-separator"),
  editor: shellTakes("-c --cmd -S -u -U -i -T -w -W -t -q"), unzip: shellTakes("-d -P -I -O"), zip: shellTakes("-b -n -t -tt -x -i -O --out"),
  patch: shellTakes("-p -i --input -o --output -d --directory -r --reject-file -B --prefix -D --ifdef -F --fuzz -V -z --suffix -Y --basename-prefix"),
  uniq: shellTakes("-f -s -w --skip-fields --skip-chars --check-chars"), mount: shellTakes("-o -t -L -U"),
};
// PowerShell: the aliases of the file cmdlets (in the PowerShell tool, `rm` IS Remove-Item), and the switch parameters among the ones
// they take (any other parameter takes the next word).
const PS_FILE_ALIASES = { rm: "remove-item", del: "remove-item", erase: "remove-item", rd: "remove-item", rmdir: "remove-item", ri: "remove-item",
  cp: "copy-item", copy: "copy-item", cpi: "copy-item", mv: "move-item", move: "move-item", mi: "move-item", ren: "rename-item", rni: "rename-item",
  ni: "new-item", sc: "set-content", ac: "add-content", clc: "clear-content", tee: "tee-object", epcsv: "export-csv" };
const PS_FILE_CMDLETS = new Set(["remove-item", "copy-item", "move-item", "rename-item", "new-item", "set-content", "add-content", "clear-content",
  "out-file", "tee-object", "export-csv", "export-clixml", "expand-archive"]);
const PS_SWITCHES = new Set(["recurse", "force", "confirm", "whatif", "passthru", "nonewline", "append", "noclobber", "container", "asbytestream",
  "verbose", "debug", "usetransaction", "wait", "r", "fo"]);
// (1.57) On Linux and macOS PowerShell has no such aliases: these words are the system's own programs — the switches each takes there (none
// is a short form of the cmdlet's parameters)
const PS_UNIX = { rm: /^-(?:[dfiIPrRvWx]*|-.*)$/, cp: /^-(?:[abcdfHilLnNpPrRsStTuvVxXZ]*|-.*)$/, mv: /^-(?:[bfinStTuvZ]*|-.*)$/, rmdir: /^-(?:[pv]*|-.*)$/, tee: /^-(?:[aip]*|-.*)$/ };
const RE_PS_SHORT_SWITCH = /^(?:re|cf|wi|vb|db)$/; // (1.50) their other short names: read as switches by the added reading alone
// A PowerShell command's parameters from words[from] → { named: {name: {i} | {text} | {sw} | {missing}}, pos: [indices] }. `-Name:value`
// carries its value; a parameter whose value is a ( … ) expression ends the lexer's simple command (missing).
function psParams(words, from, short) {
  const named = Object.create(null), pos = [];
  for (let i = from; i < words.length; i++) {
    const m = /^-([A-Za-z][\w-]*)(?::([\s\S]*))?$/.exec(words[i]);
    if (!m) { pos.push(i); continue; }
    const n = m[1].toLowerCase();
    const isSwitch = PS_SWITCHES.has(n) || (short && RE_PS_SHORT_SWITCH.test(n)) || (n.length >= 3 && [...PS_SWITCHES].some((s) => s.startsWith(n)));
    if (m[2]) named[n] = { text: m[2] };
    else if (isSwitch && m[2] === undefined) named[n] = { sw: true };
    else if (i + 1 < words.length && /^-[A-Za-z]/.test(words[i + 1])) named[n] = { sw: true }; // followed by another parameter
    else named[n] = i + 1 < words.length ? { i: ++i } : { missing: true };
  }
  return { named, pos };
}
// (1.50) A list may have blanks around its commas and go on in the next lines (`dist, src,⏎ .specs`): those words as one argument (a word
// that ends in a comma, or starts with one, and its neighbour) → { words, raw }, or null where there is no such list. One pass over the
// lines it goes on in, for the first of them alone (listTail).
function psLists(words, raw, k) {
  const out = { words: [], raw: [] };
  let last = "", joined = false;
  const take = (w, r) => {
    const i = out.words.length - 1;
    if (i > k && (last.endsWith(",") || w.startsWith(","))) { out.words[i] += w; out.raw[i] += r; joined = true; } else { out.words.push(w); out.raw.push(r); }
    last = w;
  };
  for (let sg = words, rw = raw || words; sg; sg = words.listTail ? null : sg.listNext, rw = sg && (sg.raw || sg)) sg.forEach((w, i) => take(w, rw[i]));
  return joined ? out : null;
}
// cmd.exe's own commands that take files: a comma or an equals sign separates their words. (PowerShell hands git each element of a list.)
const CMD_LISTS = /^(?:del|erase|rd|rmdir|copy|move|ren|rename|mklink)$/;
const RE_NET_FILE = /^\[(?:system\.)?io\.(file|directory)\]::(\w+)$/i;
const RE_NET_HELD = /\$\w+::((?:write|append|create|open|delete|move|copy|replace)\w*)$/i, RE_NET_CAST = /(?:^|[=,(])\[(?:system\.)?io\.(?:streamwriter|filestream|binarywriter)\](?!::)(.*)$/i;
// find's options that take the next word (its producer side: `find .specs -maxdepth 1 -name roadmap.json`), Get-ChildItem's too.
const RE_FIND_VALUE = /^-(?:maxdepth|mindepth|type|newer|anewer|cnewer|size|[acm]time|[acm]min|user|group|uid|gid|perm|regextype|printf|fstype|links|inum|samefile|depth|exclude|attributes|d)$/i;
const RE_NAME_FILTER = /^-(?:i?name|i?path|i?wholename|i?regex|filter|include|fi|inc)$/i;
// The paths a command lists (the producer of a pipe — `find .specs -name roadmap.json`, `gci .specs -Filter roadmap.json`, `echo …`):
// each named folder, with a name filter below it (directly and deeper — SHELL_ANY). (1.50) PowerShell's listing: a list of names, each
// one beside the list as written — out.produced, read by the text alone (review 2, R2-REST-01: read with the list as written, its
// 8.3-looking names spent the short-name reads a later path through a link needed) — past PRODUCED_PAIRS folder × name pairs, or past
// PRODUCED_ALL in the command (review 2, R2-GUARD-02: a statement's bound alone, 64 K of them took 6 s), any name (`*`).
const PRODUCED_PAIRS = 200, PRODUCED_ALL = 2000;
function shellProducedPaths(seg, alt) {
  const words = seg, raw = seg.raw || seg;
  const k = programAt(words, raw);
  if (k < 0) return [];
  // (review 2, R2-PRE-04) the program by its name, as the other readings take it (approvalProgram: a folder, `.exe`, a module dropped)
  const prog = approvalProgram(words[k]);
  // (review 2, R2-PRE-02) addf: the names 1.51 ADDED to find's (a leading dot, any name), read apart on a budget of their own
  const paths = [], filters = [], addf = [], names = [], listing = /^(?:get-childitem|gci|ls|dir)$/.test(prog), list = (w) => (listing && w.includes(",") ? w.split(",").map((x) => x.trim()).filter(Boolean) : []);
  const listedSelf = []; // (1.50) what follows -d: a depth, or (ls -d) the folder itself
  // (1.51) PowerShell's own -Filter is Windows' file search (fsFilters: read again as cmd.exe reads a wildcard, an 8.3 alias too). A
  // listing's -Path stays a name filter, as in 1.49 (review 1, R1-PS-01: read as the folder where a -Filter word stood anywhere in the
  // segment — another parameter's value too — it let a recursive removal of a feature's folder through)
  const fsFilters = [];
  const pathDirs = []; // (review 3, R3-PS-03) a listing's -Path values: its folders for a writer in place (out.pathAll), beside the filter reading
  let pathLast = -1, pathN = 0; // (the index of its list's last word so far; how many -Path filters)
  // (review 1, R1-PRE-03) find's path tests with a wildcard, not negated (fneg: each open group's, fnot: a ! / -not before the test):
  // [test, pattern] — read as find matches them too (below), ADDED to 1.50's reading of the test as a name filter; any other test as before
  const find = prog === "find", fnm = [], fneg = [false];
  let fnot = false, fexpr = false, fstarts = 0, alts = false;
  for (let i = k + 1; i < words.length; i++) {
    const w = words[i];
    // (review 2, R2-PRE-01) find's starts are the words before its expression (the options GNU and BSD take before them — -H -L -P, -D
    // and its value, -O, -E -X -d -s -x — end none); with none, `.` is one (GNU, busybox) beside any word an unread option's value put
    // among the folders — the second reading's (alt: below), as -D's value and -d / -depth with none are
    if (find && !fexpr && /^[-(!)]/.test(w)) { if (w === "-D") { alts = true; if (alt) { i++; continue; } } else if (!/^-(?:[HLPEXdsx]|O\d*)$/.test(w)) fexpr = true; }
    if (find && /^(?:!|-not|\(|\))$/.test(w)) { if (w === "(") fneg.push(fneg[fneg.length - 1] !== fnot); else if (w === ")" && fneg.length > 1) fneg.pop(); fnot = /^(?:!|-not)$/.test(w); continue; }
    const neg = fneg[fneg.length - 1] !== fnot;
    fnot = false;
    if (find && !neg && /^-i?(?:path|wholename)$/i.test(w) && RE_SHELL_WILD.test(words[i + 1] || "")) { fnm.push([w, words[++i]]); filters.push(words[i]); continue; }
    if (RE_NAME_FILTER.test(w) && i + 1 < words.length) {
      if (/^-fi(?:lter)?$/i.test(w)) fsFilters.push(words[i + 1]);
      if (listing && /^-path$/i.test(w)) { pathN++; pathDirs.push(words[i + 1]); pathLast = i + 1; }
      filters.push(words[++i]); names.push(...list(words[i]));
      // (1.51) find's name matches a leading dot with a wildcard; its whole-path test or regex with one, any name below
      if (find) { if (/name$/i.test(w)) addf.push(...findDotNames(words[i])); if (!/name$/i.test(w) && (/regex/i.test(w) || RE_SHELL_WILD.test(words[i]))) addf.push("*", ".*"); }
      continue;
    }
    if (/^-(?:path|literalpath|lp)$/i.test(w) && i + 1 < words.length) { paths.push(words[++i]); continue; }
    // (review 2, R2-PRE-01) find's -d and -depth take no value in GNU, BSD (-d) or busybox; FreeBSD's -depth takes one where a number
    // follows (its own test: a digit after a sign): 1.50 read the next word as their value whatever it was — read so (below), then once
    // more with none (alt), the union of the two readings
    if (find && /^-d(?:epth)?$/i.test(w)) {
      alts = true;
      if (alt) { if (/^-depth$/i.test(w) && /^[+-]?\d/.test(words[i + 1] || "")) i++; continue; }
    }
    if (/^[-(!)]/.test(w)) { if (RE_FIND_VALUE.test(w) && ++i < words.length && w === "-d") listedSelf.push(words[i]); continue; }
    paths.push(w);
    if (!fexpr) fstarts++;
    // (review 3, R3-PS-03) a -Path list going on past its first word, however its commas are spaced
    if (pathLast === i - 1 && (String(words[i - 1]).endsWith(",") || w.startsWith(","))) { pathDirs.push(w); pathLast = i; }
  }
  const noStart = find && !fstarts && paths.length > 0;
  if (alt && noStart) paths.push(".");
  if (!paths.length) paths.push(".");
  // (review 2, R2-PRE-02) each folder with each name, directly and deeper (1.50's), read as crossActions reads a product: out.cross; the
  // names find's tests add, out.crossMore
  const out = filters.length ? [] : paths.slice();
  if (filters.length) out.cross = { dirs: paths, names: filters };
  if (addf.length) out.crossMore = { dirs: paths, names: addf };
  // (review 1, R1-PRE-03) a path test with a wildcard as find matches it, ADDED: the pattern as the path it names, and each name below its
  // leading folder its last name may be (out.under) — never every name below the start. (R1-PRE-04) What find prints reached with no name
  // test met: every name below each start (out.all, allNames — as PowerShell's recursive listing with no filter; findListsAll)
  // (review 2, R2-PRE-02: past FIND_PAIRS, any name below — underAny)
  if (fnm.length) { out.push(...fnm.map(([, p]) => p)); out.under = findPathsUnder(fnm, paths); if (!out.under) out.underAny = true; }
  if (find && findListsAll(words, k + 1)) { out.all = paths.map((p) => p + "/*"); out.allNames = true; out.deep = true; }
  if (find && !alt && (alts || noStart)) out.alt = true; // (review 2, R2-PRE-01: read once more — shellOpActions' piped)
  if (names.length) out.produced = { dirs: paths, names }; // (read as shellOpActions' `produced`: the pairs bound there, the command's too)
  // (review 1, R1-PS-03: unbounded, 450 folders × 450 filters took a shipped refusal to the hook's deadline) past PRODUCED_PAIRS folder ×
  // filter pairs in the statement, any name in each folder (louder)
  const ff = paths.length * fsFilters.length > PRODUCED_PAIRS ? ["*"] : fsFilters;
  if (fsFilters.length) out.fsFiltered = paths.flatMap((p) => ff.flatMap((f) => [p + "/" + f, p + "/" + SHELL_ANY + "/" + f]));
  // (1.51) a listing's filter keeps what a path's last-name wildcard matches (a filter on a folder's `*`): each name in that
  // folder too (out.matched — by the text alone; past PRODUCED_PAIRS folder × name pairs, any name in each folder)
  if (listing) {
    const wd = paths.filter((p) => RE_SHELL_WILD.test(p.slice(dirPart(p).length))).map(dirPart), fn = filters.flatMap((f) => f.split(",")).map((f) => f.trim());
    out.matched = wd.length * fn.length > PRODUCED_PAIRS ? wd.map((d) => d + "*") : wd.flatMap((d) => fn.map((f) => d + f));
  }
  // (1.49) PowerShell's listing, recursive, no filter: below — the first path's names (and the second in it: -Path, -Filter by position) are
  // taken in every folder under it. A folder a variable names is not judged
  if (!filters.length && listing && words.slice(k + 1).some((w) => /^-(?:s|r|dep)/i.test(w))) {
    let n = 0, first = paths[0]; // (`dist, build`: one list, however its commas are spaced)
    while (n + 1 < paths.length && (first.endsWith(",") || paths[n + 1].startsWith(","))) first += paths[++n];
    const second = paths[n + 1];
    // (a first word that ends in a folder — `.`, `src\` — names no file itself, where the second is a wildcard: that name in it alone)
    const inIt = (p) => RE_SHELL_WILD.test(second) && /(?:^|[\\/])\.{0,2}$/.test(p);
    out.below = first.split(",").filter(Boolean).flatMap((p) => (!second ? [p] : inIt(p) ? [p + "/" + second] : [p, p + "/" + second])).filter((p) => !p.includes("$"));
  }
  out.self = listedSelf;
  // (1.50) with no filter at all (no word with a wildcard: by position it is one), recursive or not: everything in each folder it names
  // (a folder a variable names is not judged, as below)
  if (!filters.length && listing && !paths.some((p) => RE_SHELL_WILD.test(p))) out.all = paths.flatMap((p) => p.split(",")).map((p) => p.trim()).filter((p) => p && !p.includes("$")).map((p) => p + "/*");
  // (review 3, R3-PS-03) its -Path folders, for a writer in place alone, as a positional folder's out.all (no other filter; none a wildcard or
  // a variable names): out.pathAll, recursive or not (out.pathDeep)
  const pathList = filters.length > pathN ? [] : pathDirs.flatMap((p) => p.split(",")).map((p) => p.trim()).filter((p) => p && !p.includes("$") && !RE_SHELL_WILD.test(p));
  if (pathList.length) { out.pathAll = pathList.map((p) => p + "/*"); out.pathDeep = words.slice(k + 1).some((w) => /^-(?:s|r|dep)/i.test(w)); }
  // (review 1, R1-PRE-04) Bash's ls / dir with a switch that shows every name (dot names too): every name in each folder, as PowerShell's
  if (out.all && /^(?:ls|dir)$/.test(prog) && words.some((w, j) => j > k && /^(?:-[A-Za-z0-9]*a[A-Za-z0-9]*|--all|--almost-all)$/i.test(w))) out.allNames = true;
  return out;
}
// (review 1, R1-PRE-04) Does find print a name reached with no name test met in its branch (from: its words after the program)? Its
// -print / -print0 / -printf / -ls, or — with no action — the whole expression's implicit print; a negated test, an or and a group read as
// findFileOps reads its delete (a test's value skipped, an -exec's command too)
function findListsAll(words, from) {
  const fr = [{ named: false, all: true }];
  let not = false, acted = false, bare = false;
  for (let i = from; i < words.length; i++) {
    const w = words[i];
    if (/^-i?(?:name|path|wholename|regex|lname)$/.test(w)) { i++; if (!not) fr[fr.length - 1].named = true; not = false; continue; }
    if (w === "!" || w === "-not") { not = true; continue; }
    if (w === "(") fr.push({ named: false, all: true, neg: not });
    else if (w === ")" && fr.length > 1) { const f = fr.pop(); if (f.all && f.named && !f.neg) fr[fr.length - 1].named = true; }
    else if (/^(?:-o|-or|,)$/.test(w)) { const f = fr[fr.length - 1]; f.all = f.all && f.named; f.named = false; }
    else if (/^-(?:print0?|printf|ls)$/.test(w)) { acted = true; if (!fr.some((f) => f.named)) bare = true; if (w === "-printf") i++; }
    else if (/^-(?:delete|f?print0?|fprintf|fls|quit)$/.test(w)) { acted = true; if (/^-f/.test(w)) i += w === "-fprintf" ? 2 : 1; }
    else if (/^-(?:exec|execdir|ok|okdir)$/.test(w)) { acted = true; while (i + 1 < words.length && words[i + 1] !== ";" && words[i + 1] !== "+") i++; i++; }
    else if (/^-(?:maxdepth|mindepth|x?type|newer\w*|[acm]newer|size|[acm]time|[acm]min|used|user|group|uid|gid|perm|regextype|fstype|links|inum|samefile|context)$/.test(w)) i++;
    not = false;
  }
  return bare || (!acted && !(fr[0].all && fr[0].named));
}
// (1.50) The strings a PowerShell pipeline starts with (`'dist', '.specs' | …`, `$paths | …`), each element: [] where a command does;
// an `@( … )` it starts with, every element of it. (Review 3, R3-GUARD-01) the list whole AND the line the pipe takes: a list whose first
// line is a command (`Write-Output dist,⏎'.specs' | …`) still has its last line's strings — the whole list alone read none of them.
const psStrings = (sg) => {
  const g = sg.groupOf && sg.groupOf.length === 1 && sg.groupOf[0] === "@" ? psGroup(sg.groupOf) : null, all = psListWhole(sg);
  const lit = (l) => ((l.quoted || []).includes(0) || /^\$/.test(l[0] || "") ? [...l] : []);
  return lit(all).concat(all !== sg ? lit(sg) : [], g || []).flatMap((w) => w.split(",")).map((w) => w.trim()).filter(Boolean);
};
// (1.50, review 2: R2-GUARD-03) a list over several lines, whole, from any of its lines: the simple command its first line is (listPrev)
// and every line that goes on (listNext) — words, raw and quoted as one; the segment itself where it is no list's line. (A pipe or a
// loop takes the line a list ENDS on: read from there alone, `'.specs',⏎'dist' | Remove-Item` was a removal of dist.)
function psListWhole(sg) {
  let h = sg;
  while (h.listPrev) h = h.listPrev;
  if (h === sg && !sg.listNext) return sg;
  const w = [], r = [], q = [];
  for (let s = h; s; s = s.listNext) {
    const rw = s.raw || s;
    for (const i of s.quoted || []) q.push(w.length + i);
    s.forEach((x, i) => { w.push(x); r.push(rw[i]); });
  }
  w.raw = r; w.quoted = q;
  return w;
}
// (1.50) The list a PowerShell foreach runs over (words: `$x in …`): literal names — quoted strings, variables, an @( … ) / ( … ) of them;
// [] where a command stands there (its output is no list of its words).
const psLoopList = (words) => {
  if (words.openParen && (words.length === 2 || (words.length === 3 && RE_PS_GROUP_HEAD.test(words[2])))) {
    const first = words.list && words.list[words.from];
    return first && ((first.quoted || []).includes(0) || /^\$/.test(first[0] || "")) ? psGroup(words) : [];
  }
  const all = psListWhole(words); // (review 2, R2-GUARD-03: its next lines too)
  return (all.quoted || []).includes(2) || /^\$/.test(all[2] || "") ? all.slice(2) : [];
};
// (1.51) What may stand before a ( … ) list: `@`, a type (`[string[]]`, `[string[]]@`) or nothing.
const RE_PS_GROUP_HEAD = /^(?:\[(?:[^[\]\s]|\[[^[\]\s]*\])*\])*@?$/; // (a type holds one level of brackets: `[string[]]`, `[List[int]]`)
// (1.51) A PowerShell assignment of a list — spaced (`$a = 'x', 'y'`), over several lines, in @( … ) / ( … ), behind a type (`[string[]]$a
// = …`, `$a = [string[]]( … )`), glued to its `=` too: { name, list — its literal elements, as psLoopList reads a loop's } or null.
// (Review 2, R2-PS-05) a value added — `+=`, glued or spaced, a loop's value added in its body too —: add, kept beside what the name held
function psListHeld(words) {
  const m = /^(?:\[(?:[^[\]\s]|\[[^[\]\s]*\])*\])*\$([A-Za-z_][\w:]*)(\+?=|)([\s\S]*)$/.exec(String(words[0] || ""));
  if (!m || (!m[2] && (m[3] || !/^\+?=$/.test(String(words[1] || ""))))) return null;
  const add = (m[2] || words[1]) === "+=";
  if (!m[2]) return { name: m[1], list: psLoopList(words), add };
  const f = words.openParen && words.length === 1 && RE_PS_GROUP_HEAD.test(m[3]) ? words.list[words.from] : null;
  if (f) return { name: m[1], list: (f.quoted || []).includes(0) || /^\$/.test(f[0] || "") ? psGroup(words) : [], add };
  return { name: m[1], list: (words.quoted || []).includes(0) || /^\$/.test(m[3]) ? [m[3]].concat(psListWhole(words).slice(1)) : [], add };
}
// (1.50) The words of the ( … ) a simple command's words end at (open: that command): every line and statement in it, to its closing
// parenthesis — or, past PS_GROUP_WORDS read in the command (all its groups together: a group in a group is read again), [SHELL_ANY]: any.
const PS_GROUP_WORDS = 65536;
function psGroup(open) {
  const segs = open.list, out = [];
  if (!segs) return out;
  if (segs.groupLeft === undefined) segs.groupLeft = PS_GROUP_WORDS;
  for (let j = open.from; j < (open.to || segs.length) && (segs[j].lex !== open.lex || (segs[j].depth > open.depth && !(segs[j].low <= open.depth))); j++) {
    if (segs[j].lex !== open.lex) continue; // a substitution's own commands: not elements of the list
    segs.groupLeft -= segs[j].length + 1;
    if (segs.groupLeft < 0) return [SHELL_ANY];
    out.push(...segs[j]);
  }
  return out;
}
// (1.51) A simple command whose ( … ) argument goes on after its `)` (open.cont): its words with the group in its place — its literal
// elements, a Join-Path's path, any folder for another command's output (any: SHELL_ANY; else none — openParen: the remover's filter
// takes any folder, as psFileOps reads a command's output) — then the words after it.
function psContWords(open, any) {
  const g = open.list[open.from], gk = g && open.cont !== g ? programAt(g, g.raw || g) : -1;
  const mid = gk < 0 ? [] : open.here && RE_HERE_COMMAND.test(g.slice(gk).join(" ")) ? ["$PWD"] : (g.quoted || []).includes(0) || /^\$/.test(g[0] || "") ? [psGroup(open).join("")] : approvalProgram(g[gk]) === "join-path" ? [g.slice(gk + 1).filter((w) => !/^-/.test(w)).join("/")] : any ? [SHELL_ANY] : [];
  const w = open.concat(mid, open.cont);
  w.raw = w.slice(); w.openParen = true;
  return w;
}
// (Review 1, R1-PS-06) cmd.exe's `if [/i] [not] <condition> <command>` — `exist` / `defined` / `errorlevel` / `cmdextversion` and a
// word, or a comparison (`a==b` glued or spaced, or EQU … GEQ): the index of its command's first word, or -1.
function cmdIfCommand(words, i) {
  let j = i + 1;
  if (/^\/i$/i.test(String(words[j] || ""))) j++;
  if (/^not$/i.test(String(words[j] || ""))) j++;
  const w = String(words[j] || ""), n = String(words[j + 1] || ""), eq = w.indexOf("==");
  if (/^(?:exist|defined|errorlevel|cmdextversion)$/i.test(w)) j += 2;
  else if (eq > 0) j += eq + 2 < w.length ? 1 : 2;
  else if (n.startsWith("==")) j += n === "==" ? 3 : 2;
  else if (/^(?:equ|neq|lss|leq|gtr|geq)$/i.test(n)) j += 3;
  else return -1;
  return j < words.length ? j : -1;
}
// (1.51; review 1, R1-PS-02 / 06) A cmd.exe simple command with each `@` (echo off) and each `if` condition before its program taken
// out, in one pass (`@if exist x @rd …` → `rd …`), or null where it has none.
function cmdBare(words) {
  const sp = [];
  let i = 0, changed = false;
  for (; i < words.length; i++) {
    const w = String(words[i]).replace(/^@+/, ""), c = /^if$/i.test(w) ? cmdIfCommand(words, i) : -1;
    if (w !== String(words[i]) || c > 0) changed = true;
    if (c > 0) { i = c - 1; continue; }
    if (!w && words[i] !== "") continue; // (a lone `@` is no word: as an empty one each took a variable's place — vias, a copy each)
    sp.push(w);
    if (w && !w.startsWith("-") && !APPROVAL_WRAPPERS.has(approvalProgram(w))) { i++; break; }
  }
  if (!changed) return null;
  const out = sp.concat(words.slice(i));
  for (const key of ["semi", "semiNext", "semiTail"]) out[key] = words[key];
  out.bareRead = true;
  return out;
}
// (Review 1, R1-PS-06) cmd.exe's `for` behind a for body's `do`, an `@` or an `if` condition (a nested for): its word's index, or -1.
function cmdFor(words) {
  for (let i = 0; i < words.length; i++) {
    const w = String(words[i]).replace(/^@+/, ""), c = /^if$/i.test(w) ? cmdIfCommand(words, i) : -1;
    if (c > 0) { i = c - 1; continue; }
    if (/^for$/i.test(w)) return i;
    if (w && !/^do$/i.test(w)) return -1;
  }
  return -1;
}
// (Review 2, R2-PS-01) cmd.exe's `@`s and `if` conditions as cmd.exe reads them, on the simple command's source (seg.span): delimiters
// a blank, `,`, `;`, `=`; `/i` before `not`; a keyword (exist, defined, errorlevel, cmdextversion) and one word; `a==b` — its right side
// ends at a blank, `,` or `;`, never at `=` —; or a comparison word (EQU … GEQ) between two words; a quote keeps its delimiters, a caret
// outside quotes the next character (a for body's `do`, an `else` before them). The command after them, lexed again (its words, ADDED
// to cmdBare's reading), or null: no `if`, a condition it cannot read, no command. One pass over the source, kept on the segment.
function cmdIfWords(seg) {
  if (!seg.span || seg.bareRead) return null;
  if (seg.ifWords !== undefined) return seg.ifWords;
  const s = seg.src, end = seg.span[1], D = (ch, eq) => ch === " " || ch === "\t" || ch === "," || ch === ";" || (eq && ch === "=") || RE_CMD_UNI_BLANK.test(ch);
  let p = seg.span[0], ifs = 0, bad = false;
  const skip = (eq) => { while (p < end && D(s[p], eq)) p++; };
  const tok = (eq) => { const a = p; for (let q = false; p < end; p++) { if (s[p] === '"') q = !q; else if (!q && s[p] === "^") p++; else if (!q && D(s[p], eq)) break; } p = Math.min(p, end); return s.slice(a, p).toLowerCase(); };
  const kw = (w) => { const ok = s.slice(p, p + w.length).toLowerCase() === w && p + w.length < end && D(s[p + w.length], true); if (ok) { p += w.length; skip(true); } return ok; };
  for (;;) {
    skip(true);
    while (s[p] === "@" && p < end) { p++; skip(true); }
    if (kw("do") || kw("else")) continue; // (a for body's, an else's: the command after it)
    if (!kw("if")) break;
    ifs++;
    kw("/i"); kw("not");
    const t1 = tok(true);
    if (/^(?:exist|defined|errorlevel|cmdextversion)$/.test(t1)) { skip(true); bad = !tok(true); }
    else if (skip(false), s.startsWith("==", p)) { p += 2; skip(true); bad = !t1 || !tok(false); }
    else { skip(true); bad = !t1 || !/^(?:equ|neq|lss|leq|gtr|geq)$/.test(tok(true)) || (skip(true), !tok(true)); }
    if (bad) break;
  }
  let out = null;
  if (ifs && !bad && p < end) {
    out = shellCommandWords(s.slice(p, end), "cmd", true)[0] || null;
    if (out) { for (const key of ["semi", "semiNext", "semiTail", "openParen"]) out[key] = seg[key]; out.bareRead = true; }
  }
  return (seg.ifWords = out);
}
const sameWords = (a, b) => !!a && !!b && a.length === b.length && a.every((w, i) => w === b[i]);
// (Review 2, R2-PRE-06) cmd.exe ends a program's name at a `/` where no backslash comes before it (`cmd/c …`, `cmd.exe/q/c …`,
// `powershell/c …` — each run for real; a path's `\…\cmd.exe/c` is no such name): a program word so whose first part is a shell → the
// words with it split there (its switches one word: restScript reads them glued), or null. (Review 3, R3-PS-01) a word with a blank (a
// quote in it) where the simple command's source (seg) holds the name and its `/` outside quotes at a word's start (`cmd/c"…"`; a quoted
// `"cmd/c …"` runs nothing — run for real)
function cmdGluedShell(words, j, seg) {
  const w = String(words[j] || ""), s = w.indexOf("/");
  if (s <= 0 || w.slice(0, s).includes("\\") || !APPROVAL_SHELLS.has(approvalProgram(w.slice(0, s))) || (/\s/.test(w) && !cmdNameBare(seg, w.slice(0, s + 1)))) return null;
  return words.slice(0, j).concat([w.slice(0, s), w.slice(s)], words.slice(j + 1));
}
// (a word's letters as cmd.exe takes them — quoted or not, a caret's next one as itself —, the name's `/` outside quotes: `"cmd"/c`,
// `c^md/c` and `cmd^/c` end the name there, `cmd"/c …"` does not — each run for real)
const cmdNameBare = (seg, pre) => {
  if (!seg || !seg.span) return false;
  const s = seg.src, n = pre.toLowerCase();
  for (let i = seg.span[0], q = false, w = ""; i < seg.span[1]; i++) {
    if (s[i] === '"') { q = !q; continue; }
    if (!q && /[\s,;=@(]/.test(s[i])) { w = ""; continue; }
    const c = !q && s[i] === "^" ? s[++i] || "" : s[i];
    w = w !== null && w.length < n.length ? w + c.toLowerCase() : null;
    if (w === n && !q) return true;
  }
  return false;
};
// (1.50) cmd.exe's words over its `;`s (semiNext), from the first simple command of them alone: the words, or null where none follows.
function cmdChain(words) {
  if (!words.semi || words.semiTail) return null;
  const out = words.slice(), q = [...(words.quoted || [])]; // (review 1, R1-PS-07: which words were quoted, each segment's)
  for (let sg = words.semiNext; sg; sg = sg.semi ? sg.semiNext : null) { for (const i of sg.quoted || []) q.push(out.length + i); out.push(...sg); }
  out.quoted = q;
  return out;
}
// A path's folder part — up to its last / or \ (one pass: /[^\\/]*$/ rescanned a separator-free run from each of its characters — 64 K
// of them took 3.5 s, review 1 of 1.41.1's sweep).
const dirPart = (s) => { const t = String(s); return t.slice(0, Math.max(t.lastIndexOf("/"), t.lastIndexOf("\\")) + 1); };
// A PowerShell assignment's left side and operator glued to what it assigns (`$o=…`; review 3, R3-GUARD-05: its other spellings —
// `$a,$b=`, `[string]$o=`, `$h.x=`, `$a[0]=` —, `??=` too): the part of the word up to its value. (`${o}=`: the lexer cuts a word at a
// brace — the stated limit of a variable in braces)
const RE_PS_GLUED_ASSIGN = /^(?:\[(?:[^[\]\s]|\[[^[\]\s]*\])*\])*\$[\w:]+(?:\[[^\]]*\]|\.\w+)*(?:,\$[\w:]+)*(?:[-+*/%]|\?\?)?=(?!=)/;
// (review 3, R3-PS-07) 1.50's: its types hold no bracket — the edit guard's reading of an assignment's command (shellSegOps)
const RE_PS_GLUED_ASSIGN_150 = /^(?:\[[^\]\s]*\])*\$[\w:]+(?:\[[^\]]*\]|\.\w+)*(?:,\$[\w:]+)*(?:[-+*/%]|\?\?)?=(?!=)/;
// (Review 2, R2-PS-02) The types a word starts with, each counted to its closing bracket at any depth (a generic of generics — the regex
// reads one level of nesting): their length, 0 for none (an unclosed one, a blank inside: not a type). One pass.
const psTypeLen = (s) => {
  let p = 0;
  while (s[p] === "[") {
    let d = 0, q = p;
    for (; q < s.length; q++) { if (s[q] === "[") d++; else if (s[q] === "]" && --d === 0) break; else if (/\s/.test(s[q])) return p; }
    if (q >= s.length) return p;
    p = q + 1;
  }
  return p;
};
const RE_PS_ASSIGN_REST = /^\$[\w:]+(?:\[[^\]]*\]|\.\w+)*(?:,\$[\w:]+)*(?:[-+*/%]|\?\?)?=(?!=)/, RE_PS_LEFT_VARS = /^\$[\w:]+(?:\[[^\]]*\]|\.\w+)*(?:,\$[\w:]+)*$/;
// RE_PS_GLUED_ASSIGN's match (the left side and operator), else the same behind types of any depth (psTypeLen): its text, or null
const psGluedAssign = (s) => { const m = RE_PS_GLUED_ASSIGN.exec(s); if (m) return m[0]; const t = psTypeLen(s), r = t ? RE_PS_ASSIGN_REST.exec(s.slice(t)) : null; return r ? s.slice(0, t) + r[0] : null; };
// The command a PowerShell assignment runs (its right side, as a simple command of its own), or null.
// (review 2, R2-PS-02 / R2-REST-05) wide — the approval reading's: glued behind a type of any depth too, and spaced behind types or with
// several names (`[T] $x = v`, `$a,$b = v` — psAssignForms' spaced spelling); the edit guard's reading as before (re: the glued regex)
// (1.53) psAssignedAt: where it starts — { from: its first word's index, value: that word's text behind the glued left side, or null } or null
function psAssignedAt(words, wide, re = RE_PS_GLUED_ASSIGN) {
  const w0 = String(words[0] || ""), m0 = wide ? psGluedAssign(w0) : re.exec(w0), m = m0 && (wide ? m0 : m0[0]), g = m && w0.length > m.length ? [m, w0.slice(m.length)] : null;
  let t = 0;
  while (wide && t < words.length && String(words[t]).startsWith("[") && psTypeLen(String(words[t])) === String(words[t]).length) t++;
  if (words.all && t + 2 >= words.length) return psAssignedAt(words.all(), wide, re); // (1.53)
  const left = wide && (t > 0 || String(words[t] || "").includes(",")) && RE_PS_LEFT_VARS.test(String(words[t] || "")) && /^(?:[-+*/%]|\?\?)?=$/.test(String(words[t + 1] || "")) && words.length > t + 2 ? t + 2 : -1;
  const from = g ? 0 : RE_APPROVAL_VAR_WORD.test(String(words[0] || "")) && /^[-+*/%]?=$/.test(String(words[1] || "")) && words.length > 2 ? 2 : left;
  return from < 0 ? null : { from, value: g ? g[1] : null };
}
function psAssigned(words, raw, wide, re) {
  const a = psAssignedAt(words, wide, re);
  if (!a) return null;
  const { from, value } = a, g = value !== null, shift = (list) => (list || []).filter((i) => i >= from).map((i) => i - from);
  const rhs = (g ? [value] : []).concat(words.slice(g ? 1 : from));
  rhs.raw = (g ? [value] : []).concat((raw || words).slice(g ? 1 : from));
  rhs.subst = shift(words.subst); rhs.quoted = shift(words.quoted); rhs.openParen = words.openParen;
  return rhs;
}
// (Review 1, R1-PS-04 / 05) A PowerShell assignment whose left side and operator span words — a blank on one side of the operator or
// inside the left side (`$x =v`, `$x= v`, `[T] $x=v`, `$a, $b =v`, `$x +=v`) — read in its two whole spellings: { glued — the left side,
// the operator and the value one word, as RE_PS_GLUED_ASSIGN reads it —, spaced — the type, the variable, the operator and the value
// each a word (1.53: pre, the words before the value, and val; the statement's words go on at v, tail: the value is a word of its own) };
// null for a word glued whole or `$x = v` (read as written), and for no assignment.
// (review 2, R2-PS-02) its first PS_ASSIGN_WORDS words joined one at a time, as before; past them — or behind a type of any depth — the
// statement's words joined once, read once (psGluedAssign): no count of words passes it in silence (a longer left side went through where
// its spaced spelling was refused)
const PS_ASSIGN_WORDS = 16;
function psAssignForms(words) {
  if (words.asgRead || !/^(?:\[|\$(?:[\w:]|$))/.test(String(words[0] || ""))) return null;
  let c = "", m = null, j = 0;
  for (; j < words.length && j < PS_ASSIGN_WORDS; j++) { c += words[j]; if ((m = RE_PS_GLUED_ASSIGN.exec(c))) break; }
  if (!m) {
    // (1.53: the first words of a longer reading tell where the operator is followed by one of them; else the whole of it)
    const part = words.all ? words.join("") : "", near = part && psGluedAssign(part), all = near && near.length < part.length ? near : psGluedAssign((words.all ? words.all() : words).join(""));
    if (!all) return null;
    if (near !== all && words.all) words = words.all();
    for (j = 0, c = ""; c.length < all.length; j++) c += words[j];
    j--; m = [all];
  }
  const tail = c.length === m[0].length, op = /(?:[-+*/%]|\?\?)?=$/.exec(m[0])[0], v = tail ? j + 1 : j;
  if ((j === 0 && !tail) || v >= words.length || (j === 1 && tail && words[1] === op && RE_APPROVAL_VAR_WORD.test(String(words[0])))) return null;
  const lhs = m[0].slice(0, -op.length), tl = psTypeLen(lhs), val = tail ? String(words[v]) : c.slice(m[0].length), side = [lhs, lhs.slice(0, tl), lhs.slice(tl)];
  return { pre: (side[1] ? [side[1]] : []).concat(side[2], op), val, v, tail, get glued() { // (made where read)
    const f = [m[0] + val].concat(words.slice(v + 1)), at = (list) => (list || []).flatMap((i) => (i >= v ? [i - v] : []));
    f.quoted = at(words.quoted); f.subst = at(words.subst); f.asgRead = true;
    for (const key of ["openParen", "list", "from", "lex", "depth", "listNext", "listPrev"]) if (words[key] !== undefined) f[key] = words[key];
    return f;
  } };
}
// (1.53) The readings of a PowerShell assignment beside its own (shellSegOps): each right side it runs — `$x = git …`, glued, behind types,
// with several names; in a chain (`$a = $b = …`) each link's too — and each spaced spelling of a left side written otherwise, their
// operations pushed to `ops` from the innermost reading out, as the recursion before 1.53 gave them. Two things made a chain of links cost
// more than its length, and neither said anything new: the right side of a link whose types stand apart (or of several names) was read
// behind the link as written and behind its spaced spelling, the same words twice — twice more at each link —, and each link's own
// reading, the operator or the typed name for a program the guard doesn't know, held and read every word after it again. So a reading
// is a place in the statement (its first word, how much of it is left) and what its operations are marked with, read once (seen) — with
// a second one the first answers the same, earlier —, and of such a link's arguments only those no reading inside it read (args: the
// first word read so far, by the marks that change how a path is read). Not a recursion: a link is no call. Nothing is kept from one
// statement, or one project, to the next: an operation is changed where it is read (removedFolders settles a `deep`).
const PS_SIDE_WORDS = 32; // the first words of a reading, which tell its right side (the whole of it where they don't: words.all)
function psRightSides(words, raw, nextSeg, ops) {
  if (!/^[[$%]/.test(String(words[0] || ""))) return; // (what a left side starts with)
  const n = words.length, R = raw || words, Q = new Set(words.quoted), B = new Set(words.subst), seen = new Set(), args = Object.create(null), ends = [];
  // A reading: pre — the type, the name and the operator of a spaced spelling —, then the statement's words from `s` on, the first one
  // from `first` on (cut: a part of it); own: its raw words are its words; text, approval: the marks of its operations
  const top = { pre: [], s: 0, first: words[0], cut: false, own: R === words || sameWords(R, words), text: false, approval: false };
  const view = (l, m) => {
    if (l === top) return words;
    const end = Math.min(n, l.s + 1 + m), p = l.pre.length, w = l.pre.concat(l.first, words.slice(l.s + 1, end));
    const at = (set) => { const o = []; if (set.size) for (let i = p; i < w.length; i++) if (set.has(l.s + i - p)) o.push(i); return o; };
    w.raw = l.own ? w : [l.cut ? l.first : R[l.s]].concat(R.slice(l.s + 1, end));
    w.quoted = at(Q); w.subst = at(B); w.openParen = words.openParen; w.sidesRead = true;
    if (p) { w.asgRead = true; if (l.of === top) for (const key of ["list", "from", "lex", "depth", "listNext", "listPrev"]) w[key] = words[key]; }
    if (end < n) w.all = () => view(l, n);
    return w;
  };
  // the right side psAssignedAt found in a reading's words, a reading of its own
  const side = (l, a, text, approval) => { const i = Math.max(a.from - l.pre.length, 0), cut = a.value !== null; return { pre: [], s: l.s + i, first: cut ? a.value : i ? words[l.s + i] : l.first, cut: cut || (!i && l.cut), own: l.own, text: l.text || text, approval: l.approval || approval, of: l, glued: a.value !== null, from: a.from }; };
  // a glued link's word `s`: where its last slash is, and whether the name behind it is one every link of the word gives as its program —
  // no line break before it, no glob (isDevSpecWord reads one in a short word alone), no wrapper (the program is a later word)
  const endOf = (s) => {
    if (!ends[s]) { const w = words[s], at = Math.max(w.lastIndexOf("/"), w.lastIndexOf("\\")); const line = /[\n\r\u2028\u2029]/.test(w); ends[s] = { at, line, plain: !line && !/[*?[]/.test(w.slice(at + 1)) && !APPROVAL_WRAPPERS.has(approvalProgram(w.slice(at + 1))) }; }
    return ends[s];
  };
  // Whether a reading says what its right side `x`, marked the same, says: the same program, the same arguments, no variable before it —
  // glued, a path's last name ends the word; spaced, programAt steps over the name and its operator (`$x -= …`)
  const says = (l, x, w) => {
    if (x.glued) { const e = endOf(l.s); return e.plain && e.at >= words[l.s].length - x.first.length && !/^(?:-|[A-Za-z_]\w*=)/.test(x.first) && !RE_APPROVAL_VAR_WORD.test(x.first); }
    return programAt(w.slice(0, x.from)) < 0 && (programAt(w.slice(x.from, x.from + 1)) === 0 || /^[-+*/%]?=$/.test(String(w[x.from + 1] || "")));
  };
  const put = (l, o) => { if (l.approval) o.approval = true; if (l.text) o.more = "text"; ops.push(o); };
  const read = (l) => {
    if (l.said) return;
    const c = (l.text ? "t" : "") + (l.own ? "o" : ""), from = args[c];
    // a glued link's program is the whole word, `=` in it — no program's name — unless a path's last name ends the word: no more arguments
    // than its right side's. Before a git writer word it may be a name the command defines (shellOpActions' maybe-git), made where that
    // asks (up to 64 K a link) — not one shellKnownProgram knows: a reader cmdlet's by its first characters (`[a/get-b]$x=v`), or a
    // dev-spec glob (devSpecGlob reads none over 200 characters); no other name it knows holds `=`
    if (l.value && from <= l.s + 1 && endOf(l.s).at < words[l.s].length - l.value.length) {
      const e = endOf(l.s), name = () => (e.line ? approvalProgram(l.first) : l.first.slice(Math.max(e.at + 1 - words[l.s].length + l.first.length, 0)).slice(0, 40).toLowerCase());
      if (GIT_PATHSPEC_WRITERS.has(String(words[l.s + 1] || "").toLowerCase()) && !RE_PS_READER.test(name()) && (l.first.length > 200 || !isDevSpecWord(l.first))) put(l, { op: "maybe-git", kind: "name", get name() { return approvalProgram(l.first); }, get targets() { return gitWriteTargets(["git"].concat(words.slice(l.s + 1)), 0); } });
      return;
    }
    let w = l.w, k = l.net ? 0 : programAt(w, w.raw);
    if (w.all && (k < 0 || k + 1 >= w.length)) { w = w.all(); k = programAt(w, w.raw); }
    if (k < 0) return;
    // a program whose name no branch of shellSegOps knows — an unknown one — gives its arguments alone, unless git may be held in a
    // variable before it or in its own name (before a writer word): those read whole (w.all), as the first such program is
    const p = approvalProgram(w[k]), other = !l.net && from !== undefined && /[^\w.-]/.test(p), i = k + 1 - l.pre.length;
    if (other && (k === 0 || /^[-+*/%]?=$/.test(String(w[1]))) && !GIT_PATHSPEC_WRITERS.has(String(w[k + 1] || "").toLowerCase())) {
      if (shellKnownProgram(p, w[k], w.raw[k], "ps")) return;
      const to = from - l.s + l.pre.length, a = to > k + 1 ? unknownArgs(to > w.length && w.all ? (w = w.all()) : w, w.raw, k + 1, Math.min(to, w.length)) : [];
      if (a.length) put(l, { op: "unknown", paths: a });
      args[c] = Math.min(from, i > 0 ? l.s + i : l.cut ? l.s + 1 : l.s);
      return;
    }
    if (other) w = view(l, Math.max(from - l.s - 1, i, 0)); else if (w.all) w = w.all();
    for (const o of shellSegOps(w, w.raw, "ps", other ? null : nextSeg)) put(l, o);
    if (w.argsRead) args[c] = Math.min(from === undefined ? n : from, i > 0 ? l.s + i : l.cut ? l.s + 1 : l.s);
  };
  const todo = [top];
  while (todo.length) {
    const l = todo[todo.length - 1];
    if (l.open) { todo.pop(); if (l !== top) read(l); continue; }
    l.open = true;
    const key = (l.pre.length ? l.of.s + "/" + String(l.of.first).length : "") + " " + l.s + "/" + String(l.first).length + " " + l.text + l.approval + l.own;
    if (seen.has(key)) { todo.pop(); continue; }
    seen.add(key);
    const w = l.w = view(l, PS_SIDE_WORDS), kids = [];
    if (l !== top && (l.net = RE_NET_FILE.test(l.first))) continue; // (a .NET call: read as one, with no right side)
    // (review 3, R3-PS-07) where 1.50's regex (RE_PS_GLUED_ASSIGN_150) splits the word otherwise — or not at all: a type holding brackets —
    // the wider split is the approval guard's alone (approval), and 1.50's is read after it, the edit guard's as in 1.50
    const rhs = psAssignedAt(w), r150 = psAssignedAt(w, false, RE_PS_GLUED_ASSIGN_150), same = !!rhs && !!r150 && rhs.from === r150.from && rhs.value === r150.value;
    if (rhs) kids.push(side(l, rhs, false, !same));
    if (r150 && !same) kids.push(side(l, r150, false, false));
    // (review 2, R2-PS-02 / R2-REST-05) behind a type of any depth, or spaced behind types or several names: by the text alone
    const rw = rhs ? null : psAssignedAt(w, true);
    if (rw) kids.push(side(l, rw, true, false));
    l.value = (rhs || rw || r150 || { value: null }).value;
    // (the statement's own spaced spelling holds its list's next lines and groups, its right side none of them: always read)
    const x = l.pre.length && l.of === top ? null : kids.find((y) => y.text === l.text && y.approval === l.approval);
    l.said = !!x && says(l, x, w);
    // (review 1, R1-PS-04) a blank on one side of the operator or in the left side: read once more spaced, by the text alone
    const af = psAssignForms(w);
    if (af) kids.push({ pre: af.pre, s: l.s + af.v, first: af.val, cut: !af.tail, own: true, text: true, approval: l.approval, of: l });
    while (kids.length) todo.push(kids.pop());
  }
}
// the words an unknown program is given, from a place to another, as paths: an option's value, no option, no text with a blank
function unknownArgs(words, raw, from, to) {
  const args = [];
  for (let i = from; i < to; i++) {
    const w = words[i].replace(/^-{1,2}[A-Za-z][\w-]*[=:]/, "");
    if (w && !w.startsWith("-") && !/\s/.test(w)) args.push([w, String(raw[i] || w).replace(/^-{1,2}[A-Za-z][\w-]*[=:]/, "")]);
  }
  return args;
}
// A simple command → its file operations: [{ op, paths: [[cooked, raw]], sources?, recursive?, archive?, kind?, producer? }] — op: write
// (its content), replace (removed or replaced as a whole: rm, a move's source, an extracted member, git's restores — op git), into (a
// folder receiving files: the sources, or everything — archive), link (the target a link is made to), piped (the targets come from the
// pipe: kind write | replace), unknown (an argument of a program the guard doesn't know). nextSeg: the lexer's next simple command (a
// PowerShell ( … ) argument — `-Destination (Join-Path .specs roadmap.json)`, `[IO.File]::WriteAllText('…', …)`).
function shellSegOps(words, raw, mode, nextSeg) {
  const ops = [];
  const pair = (i) => [words[i], (raw && raw[i]) || words[i]];
  const vpair = (v) => (!v ? null : v.i !== undefined ? pair(v.i) : v.text !== undefined ? [v.text, v.text] : null);
  const W = words.writes || [];
  for (let i = 0; i < W.length; i += 2) ops.push({ op: "write", paths: [[W[i], W[i + 1]]] });
  const net = mode === "ps" ? words.findIndex((w) => RE_NET_FILE.test(w)) : -1;
  if (net >= 0) return ops.concat(netFileOps(RE_NET_FILE.exec(words[net]), nextSeg));
  // (1.58) …the type held in a variable (`$t = [IO.File]; $t::WriteAllText(…)`), and a path cast to a writer, whose constructor empties the file
  if (mode === "ps") for (let i = 0; i < words.length; i++) {
    const held = words.openParen && i === words.length - 1 ? RE_NET_HELD.exec(words[i]) : null, cast = RE_NET_CAST.exec(words[i]);
    if (held) return ops.concat(netFileOps([held[0], "file", held[1]], nextSeg));
    if (cast) { const v = cast[1] || (/^-as$/i.test(words[i - 1] || "") ? words[i - 2] : words[i + 1]); if (v) ops.push({ op: "write", paths: [[v, v]] }); }
  }
  // (FX2 — the namesake of maybe-git's psAssign below: a PowerShell assignment RUNS its right side — `$null = git restore -s <old> -W
  // -S -- .`, `$out = git checkout <old> -- .` restored roadmap.json at deny on every tree) its command, read as a simple command of
  // its own, is ADDED to this reading (`$x = <value>` glued too: `$x=git …`) — (1.53: psRightSides)
  if (mode === "ps" && !words.sidesRead) psRightSides(words, raw, nextSeg, ops);
  const k = programAt(words, raw);
  if (k < 0) return ops;
  let p = approvalProgram(words[k]);
  const vias = [], all = () => (words.all ? words.all() : words); // (1.53: psRightSides' readings cut short)
  const psAssign = mode === "ps" && (/^[-+*/%]?=$/.test(String(words[1] || "")) || RE_PS_GLUED_ASSIGN.test(String(words[0] || "")));
  if (!psAssign) for (let i = 0; i < k; i++) if (words[i] === "" || RE_APPROVAL_VAR_WORD.test(words[i]) || (words.subst || []).includes(i)) vias.push({ via: words[i], subst: (words.subst || []).includes(i), get rest() { return all().slice(i + 1); } });
  if (vias.length) ops.vias = vias;
  const gitOf = (from) => { const gw = ["git"].concat(all().slice(from)); return gitWriteTargets(gw, 0); };
  // (1.49) "$G rm": a program of its own too (read as one below) — git's only where the variable's value is git (writer: false)
  if (vias.length && p === "rm") ops.push({ op: "maybe-git", kind: "var", vias, writer: false, get targets() { return gitOf(k); } });
  const unix = mode === "ps" && own(PS_UNIX, p) && words.every((w, i) => i <= k || w[0] !== "-" || PS_UNIX[p].test(w));
  if (mode === "ps" && own(PS_FILE_ALIASES, p)) p = PS_FILE_ALIASES[p];
  const xargs = words.slice(0, k).some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w)));
  const piped = (kind, report, deep, below) => { if (words.pipeFrom) ops.push({ op: "piped", kind, producer: words.pipeFrom, report, deep, below }); };
  const posOf = (o) => o.pos.filter((i) => !(xargs && /^(?:\{\}|%|@)$/.test(words[i])));
  const slash = mode !== "bash";
  // (1.50) PowerShell's file cmdlets, git run by PowerShell and cmd.exe's own commands are read once more with the lists their words are (a
  // comma separates; for cmd.exe an equals sign too): ADDED to the reading of the words as they come, by the text alone (more: "text")
  const lists = mode === "ps" ? psLists(words, raw, k) : null, text = (list) => list.map((o) => ({ ...o, more: "text" }));
  if (PS_FILE_CMDLETS.has(p)) {
    const l = lists || { words, raw }, again = lists || words.openParen || words.some((w) => RE_PS_SHORT_SWITCH.test(w.slice(1)));
    // (1.51) a ( … ) path with the parameters written after its `)` (cont): read as one command, by the text alone
    const c = words.cont, cw = c ? psContWords(words, false) : null;
    if (cw) ops.push(...text(psFileOps(p, cw, cw.raw, k, c.openParen ? c.list[c.from] : null, () => {}, true, c.openParen ? c : null)));
    const asBash = () => { const each = words.slice(); each.pipeFrom = words.pipeFrom; return text(shellSegOps(each, each, "bash", null)).map((o) => ({ ...o, unix: true })); }; // (1.57: a list written `a,b` is one word to a system's program)
    return ops.concat(psFileOps(p, words, raw, k, nextSeg, piped), again ? text(psFileOps(p, l.words, l.raw, k, nextSeg, () => {}, true, words.openParen ? words : null)) : [], unix ? asBash() : []);
  }
  // (1.50, review 2: R2-GUARD-04) one with its switches glued on (`rd/s/q`, `del/q`): read once more spaced out, its lists too — its
  // program the word's first part (the reading of the word whole takes its last)
  // (review 3, R3-GUARD-07: a word with a blank — a quoted program word, `"del/s/q ..\x\*.json"` — is no glued switch: its blank part was
  // read as a path of its own)
  if (mode === "cmd" && /^[^/]+\/./.test(String(words[k])) && !/\s/.test(String(words[k])) && CMD_LISTS.test(String(words[k]).toLowerCase().replace(/\/.*$/, ""))) {
    const parts = String(words[k]).split(/(?=\/)/), sp = words.slice(0, k).concat(parts, words.slice(k + 1));
    for (const key of ["semi", "semiNext", "semiTail"]) sp[key] = words[key];
    ops.push(...text(shellSegOps(sp, sp.slice(), mode, nextSeg)));
  }
  // (1.51) cmd.exe's command behind its `@` (echo off, a for body's command too) — and (review 1, R1-PS-06) behind `if [/i] [not]
  // <condition>` — read once more without them (cmdBare: every `@` and every condition before the program, in one pass; that re-read
  // reads none again — review 1, R1-PS-02: one re-read of the whole segment per `@` was quadratic)
  const bare = mode === "cmd" && !words.bareRead ? cmdBare(words) : null;
  if (bare) ops.push(...text(shellSegOps(bare, bare.slice(), mode, nextSeg)));
  // (review 2, R2-PS-01) and behind each `if` condition as cmd.exe reads it (cmdIfWords: `"%d"==""` glued, `,` `;` `=` between its
  // words) where that is another command — ADDED, by the text
  const iw = mode === "cmd" ? cmdIfWords(words) : null;
  if (iw && !sameWords(iw, bare)) ops.push(...text(shellSegOps(iw, iw.slice(), mode, nextSeg)));
  const cmdList = mode === "cmd" && CMD_LISTS.test(p);
  const chain = cmdList ? cmdChain(words) : null;
  const cut = lists && p === "git" ? lists.words : chain || (cmdList ? words : []), re = lists ? /,/ : /[,;=]/; // (1.51: `;` — an escaped one, `^;`)
  // (review 1, R1-PS-07) and an escaped blank in a word no quote made: cmd.exe's own commands split their words there too
  const qs = new Set(cut.quoted || []), sep = (n) => (mode === "cmd" && !cut.cutDone && !qs.has(n) ? /[,;=\s]/ : re);
  if (chain || cut.some((w, n) => n > k && sep(n).test(w))) {
    const each = cut.flatMap((w, n) => (n > k ? w.split(sep(n)).filter(Boolean) : [w]));
    each.cutDone = true; // (its words split once: a quoted one's blank is no separator there)
    ops.push(...text(shellSegOps(each, each.slice(), mode, nextSeg)));
  }
  if (p === "dd") { for (let i = k + 1; i < words.length; i++) if (/^of=/i.test(words[i])) ops.push({ op: "write", paths: [pair(i)] }); return ops; }
  if (["tee", "truncate", "shred", "sponge", "dos2unix", "unix2dos"].includes(p)) {
    const pos = posOf(shellOperands(words, k + 1, SHELL_TAKES[p]));
    if (pos.length) ops.push({ op: "write", paths: pos.map(pair) }); else if (xargs) piped("write");
    return ops;
  }
  if (["rm", "unlink", "rmdir", "del", "erase", "rd"].includes(p)) {
    const pos = posOf(shellOperands(words, k + 1, null, slash));
    const treed = words.slice(k + 1).some((w) => /^\/(?:\S*\/)?s(?:\/|$)/i.test(w)), files = p === "del" || p === "erase";
    // (1.52, removedFolders) deep: the folders named go with what they hold — a delete of files alone, or with no recursion, takes none;
    // a word that is a variable alone may be the switch ("var": noteWhole reads what it holds)
    const deep = treed || (p === "rm" && (words.slice(k + 1).some((w) => RE_RM_DEEP.test(w)) || (words.slice(k + 1).some((w) => RE_RM_VAR.test(w)) && "var")));
    if (pos.length) ops.push({ op: "replace", paths: pos.map(pair), deep }); else if (xargs) piped("replace", false, deep);
    // (1.48) cmd.exe's recursive delete takes each name it is given in every folder below the one named too
    if (files && treed) ops.push({ op: "under", paths: pos.map(pair) });
    return ops;
  }
  if (["mv", "move", "cp", "install", "scp", "copy", "ln"].includes(p)) {
    const o = shellOperands(words, k + 1, SHELL_TAKES[p === "move" ? "mv" : p === "copy" ? "cp" : p], slash);
    const t = o.val["-t"] || o.val["--target-directory"];
    const pos = posOf(o);
    const dest = t ? vpair(t) : pos.length > 1 ? pair(pos[pos.length - 1]) : null;
    const src = (t || pos.length < 2 ? pos : pos.slice(0, -1)).map(pair);
    const recursive = p === "mv" || p === "move" || o.flags.some((f) => /^-[A-Za-z]*[rRa]/.test(f) && !f.startsWith("--")) || o.flags.some((f) => /^--(?:recursive|archive)$/.test(f));
    if (p === "ln") { if (src.length) ops.push({ op: "link", paths: src }); }
    else if ((p === "mv" || p === "move") && src.length) ops.push({ op: "replace", paths: src, deep: true });
    if (dest) ops.push({ op: "write", paths: [dest] }, { op: "into", paths: [dest], sources: src, recursive, contents: p === "copy" }); // (cmd's copy of a folder takes its files)
    else if (!pos.length && xargs && p !== "ln") piped(p === "mv" || p === "move" ? "replace" : "write", false, p === "mv" || p === "move");
    return ops;
  }
  if (p === "ren" || p === "rename") {
    const pos = shellOperands(words, k + 1, null, slash).pos;
    if (mode === "cmd" && pos.length >= 2) {
      const dir = dirPart(words[pos[0]]), rdir = dirPart(pair(pos[0])[1]);
      ops.push({ op: "replace", paths: [pair(pos[0])], deep: true }, { op: "write", paths: [[dir + words[pos[1]], rdir + words[pos[1]]]] });
    } else if (pos.length) ops.push({ op: "replace", paths: pos.map(pair) }); // rename <expression | from to> <files…>: superset
    return ops;
  }
  if (p === "rsync") {
    const pos = shellOperands(words, k + 1, SHELL_TAKES.rsync, false).pos, dest = pos.length > 1 && pair(pos[pos.length - 1]);
    if (dest) ops.push({ op: "write", paths: [dest] }, { op: "into", paths: [dest], sources: pos.slice(0, -1).map(pair), recursive: true, contents: true });
    if (dest) ops.push(...rsyncWhole(words, k, pos.slice(0, -1).map((j) => words[j]), words[pos[pos.length - 1]], mode)); // (1.52)
    return ops;
  }
  if (p === "xcopy" || p === "robocopy") return ops.concat(winCopyOps(p, words, k, mode, pair));
  if (p === "mklink" || p === "junction") { // mklink [/D|/H|/J] <link> <target>
    const pos = shellOperands(words, k + 1, null, true).pos;
    if (pos.length >= 2) ops.push({ op: "write", paths: [pair(pos[0])] }, { op: "link", paths: [pair(pos[1])] });
    return ops;
  }
  if (p === "subst") { const pos = shellOperands(words, k + 1, null, true).pos; if (pos.length >= 2) ops.push({ op: "link", paths: [pair(pos[1])] }); return ops; }
  if (p === "fsutil") { // fsutil hardlink create <new> <existing>
    if (/^hardlink$/i.test(words[k + 1] || "") && /^create$/i.test(words[k + 2] || "") && words.length > k + 4) ops.push({ op: "write", paths: [pair(k + 3)] }, { op: "link", paths: [pair(k + 4)] });
    return ops;
  }
  if (p === "mount") {
    const o = shellOperands(words, k + 1, SHELL_TAKES.mount);
    if (o.flags.some((f) => /^(?:--r?bind|-B)$/.test(f)) && o.pos.length >= 2) ops.push({ op: "link", paths: [pair(o.pos[0])] }, { op: "write", paths: [pair(o.pos[1])] });
    return ops;
  }
  if (p === "sed" || p === "perl" || p === "ruby") {
    const o = shellOperands(words, k + 1, SHELL_TAKES[p]);
    const inplace = o.flags.some((f) => (p === "sed" ? /^-[nrEsuz]*i/ : /^-[pnlaws0]*i/).test(f)) || o.flags.concat(Object.keys(o.val)).some((f) => /^--in-place/.test(f));
    if (!inplace) return ops;
    const script = Object.keys(o.val).some((x) => /^(?:-e|-E|-f|--expression|--file)$/.test(x));
    const files = posOf(o).slice(script ? 0 : 1);
    if (files.length) ops.push({ op: "write", paths: files.map(pair) }); else if (xargs) piped("write");
    return ops;
  }
  if (["awk", "gawk", "mawk", "nawk"].includes(p)) {
    const o = shellOperands(words, k + 1, SHELL_TAKES.awk);
    const inc = ["-i", "--include"].map((x) => vpair(o.val[x])).filter(Boolean).map((x) => x[0]);
    if (!inc.some((v) => /^inplace$/i.test(v)) && !o.flags.some((f) => /^-iinplace$/i.test(f))) return ops;
    const prog = ["-f", "--file", "-e", "--source", "-E"].some((x) => o.val[x]);
    const files = (prog ? o.pos : o.pos.slice(1)).filter((i) => !/^[A-Za-z_]\w*=/.test(words[i]));
    if (files.length) ops.push({ op: "write", paths: files.map(pair) });
    return ops;
  }
  if (["ed", "red", "ex", "vi", "vim", "nvim", "view"].includes(p)) {
    const pos = shellOperands(words, k + 1, SHELL_TAKES.editor).pos.filter((i) => !words[i].startsWith("+"));
    if (pos.length) ops.push({ op: "write", paths: pos.map(pair) });
    return ops;
  }
  if (p === "curl" || p === "wget") {
    const long = p === "curl" ? /^--(output|dump-header|cookie-jar|trace|trace-ascii|stderr|etag-save|libcurl|output-dir)(?:=([\s\S]*))?$/
      : /^--(output-document|output-file|append-output|directory-prefix)(?:=([\s\S]*))?$/;
    const short = p === "curl" ? /^-([A-Za-z]*?)([oDc])([\s\S]*)$/ : /^-([A-Za-z]*?)([OoaP])([\s\S]*)$/;
    for (let i = k + 1; i < words.length; i++) {
      const w = words[i];
      let m = long.exec(w), dir = false, v = null;
      if (m) { dir = /dir/.test(m[1]); v = m[2] !== undefined ? [m[2], m[2]] : i + 1 < words.length ? pair(++i) : null; }
      else if (!w.startsWith("--") && (m = short.exec(w))) { dir = m[2] === "P"; v = m[3] ? [m[3], m[3]] : i + 1 < words.length ? pair(++i) : null; }
      if (v) ops.push(dir ? { op: "into", paths: [v], archive: true } : { op: "write", paths: [v] });
    }
    return ops;
  }
  if (p === "tar" || p === "bsdtar") return ops.concat(tarOps(words, k, pair));
  if (p === "unzip") {
    const o = shellOperands(words, k + 1, SHELL_TAKES.unzip);
    const d = vpair(o.val["-d"]) || (o.flags.map((f) => /^-d(.+)$/.exec(f)).filter(Boolean).map((m) => [m[1], m[1]])[0]);
    if (d) ops.push({ op: "into", paths: [d], archive: true });
    if (o.pos.length > 1) ops.push({ op: "replace", paths: o.pos.slice(1).map(pair) });
    return ops;
  }
  if (p === "7z" || p === "7za" || p === "7zr") {
    const cmd = String(words[k + 1] || "").toLowerCase();
    const o = shellOperands(words, k + 2, null);
    if (cmd === "x" || cmd === "e") {
      for (const f of o.flags) { const m = /^-o([\s\S]+)$/.exec(f); if (m) ops.push({ op: "into", paths: [[m[1], m[1]]], archive: true }); }
      if (o.pos.length > 1) ops.push({ op: "replace", paths: o.pos.slice(1).map(pair) });
    } else if (["a", "u", "d", "rn"].includes(cmd) && o.pos.length) ops.push({ op: "write", paths: [pair(o.pos[0])] });
    return ops;
  }
  if (p === "zip") {
    const o = shellOperands(words, k + 1, SHELL_TAKES.zip);
    const out = vpair(o.val["-O"]) || vpair(o.val["--out"]);
    if (out) ops.push({ op: "write", paths: [out] }); else if (o.pos.length) ops.push({ op: "write", paths: [pair(o.pos[0])] });
    return ops;
  }
  if (p === "patch") {
    const o = shellOperands(words, k + 1, SHELL_TAKES.patch);
    for (const x of ["-o", "--output", "-r", "--reject-file"]) { const v = vpair(o.val[x]); if (v) ops.push({ op: "write", paths: [v] }); }
    if (o.pos.length) ops.push({ op: "write", paths: [pair(o.pos[0])] });
    return ops;
  }
  // (review 4: Windows' sort.exe writes the file its /o names — PowerShell's sort is Sort-Object, its sort.exe the program — or a path to it,
  // review 5: `C:\Windows\System32\sort`, which PowerShell runs as the program. Its switch is any prefix of /output, in any case (`/ou`, `/OUT`
  // — measured on the real sort.exe, which refuses `/o:file` and `-o`), and with two slashes too: Git Bash's MSYS hands a program `//o` as `/o`
  // (measured: `/c/Windows/System32/sort //o '.specs\roadmap.json' x.json` writes). In Bash a bare `sort` is GNU sort on Git Bash's own PATH, whose `/o`
  // is a file it reads — but which one runs is the PATH's to say (`PATH=/c/Windows/System32:$PATH`, `hash -p …/sort.exe sort`, SysWOW64,
  // `MSYS_NO_PATHCONV=1`: review 6, each writes on 5.3): any `sort` there, both switches, a cautious union — review 5's narrowing to a word that names
  // Windows' sort let all of these through)
  if ((p === "sort" || p === "iconv" || p === "base64") && (mode !== "ps" || /\.exe$/i.test(words[k]) || /[\\/]/.test(words[k]))) {
    const winSort = p === "sort" && !(mode === "bash" && /^(?:\/usr)?\/bin\/sort$/.test(words[k])); // (a path to GNU's own sort is GNU's)
    for (let i = k + 1; i < words.length; i++) {
      // (review 6) in PowerShell a value may hold the switch (`$o='/o'; sort.exe $o …`), and an item of a list ends with its comma (`a.json, b.json`)
      const m = /^(?:-o|--output)(?:=?([\s\S]+))?$/.exec(words[i]) || (winSort && (/^\/\/?o(?:u(?:t(?:p(?:u(?:t)?)?)?)?)?$/i.test(words[i]) || (mode === "ps" && /^\$/.test(words[i]))) ? [words[i]] : null);
      if (m) { const v = m[1] ? [m[1], m[1]] : i + 1 < words.length ? pair(++i) : null; if (v) ops.push({ op: "write", paths: [mode === "ps" ? v.map((x) => String(x).replace(/,$/, "")) : v] }); }
    }
    return ops;
  }
  if (p === "uniq" || p === "xxd") { const pos = shellOperands(words, k + 1, SHELL_TAKES.uniq).pos; if (pos.length >= 2) ops.push({ op: "write", paths: [pair(pos[1])] }); return ops; }
  if (p === "git") {
    let dir = null;
    for (let i = k + 1; i < words.length && words[i].startsWith("-"); i++) if (words[i] === "-C" && i + 1 < words.length) dir = words[++i]; else if (GIT_VALUE_OPTIONS.has(words[i])) i++;
    for (const f of gitOutputs(words, k)) ops.push({ op: "write", paths: [[f, f]].concat(dir ? [[dir + "/" + f, dir + "/" + f]] : []) }); // (1.58)
    const targets = gitWriteTargets(words, k);
    if (targets.length) ops.push({ op: "git", paths: targets.map((t) => [t, t]).concat(dir ? targets.map((t) => [dir + "/" + t, dir + "/" + t]) : []) });
    // (1.45) the same words read as git reads its pathspecs — added to the shell reading above, never in its place
    const ps = gitPathspecs(words, k, mode);
    if (ps) ops.push(ps);
    return ops;
  }
  if (p === "find") return ops.concat(findFileOps(words, raw, k, pair));
  const known = shellKnownProgram(p, words[k], raw[k], mode);
  if (!known) {
    const args = unknownArgs(words, raw, k + 1, words.length);
    // its ( … ) argument list too (PowerShell: `New-Object IO.StreamWriter('.specs/roadmap.json')`)
    if (words.openParen && nextSeg) for (const x of nextSeg.join(" ").split(",")) { const w = x.trim(); if (w && !/\s/.test(w)) args.push([w, w]); }
    if (args.length) ops.push(vias.length === 1 && k === words.indexOf(vias[0].via) + 1 ? { op: "unknown", paths: args, via: vias[0].via, rest: vias[0].rest } : { op: "unknown", paths: args });
    if (words.sidesRead) words.argsRead = true; // (psRightSides)
  }
  // (FX1, R1G-3; FX2, R2G-5) git run through something this reading can't see as git — git or its words held in what the command
  // defines is UNCERTAIN: a git writer read so covers (shellOpActions' maybe-git). "var": a variable or substitution where the program
  // stands (programAt reads past it: `G=git; $G checkout -- .`, `"$(which git)" restore .`, `G="env git"; $G checkout …`,
  // `G=(git checkout); "${G[@]}" HEAD~1 -- .`, PowerShell's `& $g checkout …`) — its value decides; "name": a name the command defines
  // (a function, an alias, a PowerShell provider: `g(){ git "$@"; }; g checkout -- .` — ctx.defs) before a writer word; "args": a writer
  // word where the program stands in a command that names git (`& (Get-Command git) checkout HEAD~1 -- .` — the lexer ends the call at
  // the parenthesis: git's words are a simple command of their own).
  // (every variable / substitution word programAt read past — the first may be git, `$G $S -- .`; the last, `sudo -u $U $G checkout`;
  // a PowerShell assignment, `$x = git show …`, runs no variable)
  // (vias, gitOf: above)
  const writerWord = (w) => GIT_PATHSPEC_WRITERS.has(String(w || "").toLowerCase());
  // (1.58) a PowerShell list's element or a table's member where the program stands (`& $g[0] checkout -- .`): the same, by the name's whole value
  // (its own elements behind it, a list written @( … ): `held` — git where the command names it)
  const part = mode === "ps" && !psAssign && !vias.length && words[k + 1] !== "*" ? /^(\$(?:env:)?[A-Za-z_]\w*)(?:\[|\.\w)/.exec(words[k]) : null;
  if (vias.length) ops.push({ op: "maybe-git", kind: "var", vias, writer: writerWord(p), get targets() { return gitOf(k); } });
  else if (part) ops.push({ op: "maybe-git", kind: "var", part: true, vias: [{ via: part[1], subst: false, get rest() { return all().slice(k + 1); } }], writer: writerWord(words[k + 1]), held: String(words[k + 1] || "").toLowerCase().startsWith(part[1].toLowerCase() + "["), get targets() { return gitOf(k + 1); } });
  else if (writerWord(p) && !known) ops.push({ op: "maybe-git", kind: "args", get targets() { return gitOf(k); } });
  else if (writerWord(words[k + 1]) && !known) ops.push({ op: "maybe-git", kind: "name", name: p, get targets() { return gitOf(k + 1); } });
  return ops;
}
// (1.48) Windows' own copiers (xcopy, robocopy) read their words themselves, whatever shell starts them: a wildcard takes dotfiles
// (native), a word that starts with a slash or a dash is a switch, the value after a switch's colon a file it may write (a log), a mirror
// deletes in the destination, a move at the source. Their operands are read twice and BOTH readings count: the one before 1.48, whole
// (no reading is taken away), and one with every slash word a switch (the first takes a long one for an operand, which
// shifts the destination; in Git Bash a // word only — a one-slash word may be a path there). `more`: the approval guard's own reading —
// the edit guard keeps the one before 1.48 (shellOpPaths).
function winCopyOps(p, words, k, mode, pair) {
  const ops = [];
  const value = (w) => String(w).replace(/^(?:\/{1,2}|-)[A-Za-z]\w*\+?:/, "");
  for (let i = k + 1; i < words.length; i++) if (value(words[i]) !== words[i]) ops.push({ op: "write", paths: [pair(i).map(value)], more: true });
  const switches = new Set(words.slice(k + 1).map((w) => (/^(?:\/{1,2}|-)([a-z]+)$/i.exec(w) || ["", ""])[1].toLowerCase()));
  const has = (...names) => names.some((x) => switches.has(x));
  // (1.52) the folders /xd leaves where they are: by a name, a wildcard, a full path (a relative one is none of them: run for real)
  const keeps = [], left = new Set(); // (left: the words /xd and /xf take — no file it names)
  for (let i = k + 1, on = ""; i < words.length; i++) { const m = /^(?:\/{1,2}|-)([a-z]+)(?::|$)/i.exec(words[i]); if (m) on = m[1].toLowerCase(); else if (on === "xd" || on === "xf") { left.add(i); if (on === "xd") keeps.push(words[i]); } }
  const shipped = shellOperands(words, k + 1, SHELL_TAKES.rsync, true).pos;
  const wide = shellOperands(words, k + 1, null, mode === "bash" ? /^\/\// : /^\//).pos;
  // (1.49) and, in Git Bash with its path conversion off, a one-slash word is handed over as it is: one with no second slash (before a
  // colon) is a switch. "text": no file-system read of its own — out of either bound it would take what a later path needs
  const bare = mode === "bash" ? shellOperands(words, k + 1, null, /^\/{1,2}[^/:]+(?::|$)/).pos : wide;
  for (const pos of bare.join() === wide.join() ? [shipped, wide] : [shipped, wide, bare]) {
    if (pos.length < 2) continue;
    const src = pair(pos[0]), dest = pair(pos[1]), more = pos === bare && pos !== wide ? "text" : pos === wide;
    if (p === "xcopy") ops.push({ op: "write", paths: [dest], more });
    // (robocopy: the files named — those the first reading put in the same folder are read once — and, unless a literal name stands right
    // after the destination, every file: after a switch a word may be that switch's value, a variable may hold switches alone)
    const read = new Set(more && pos[1] === shipped[1] ? shipped : []);
    const files = pos.slice(2).filter((j) => !read.has(j)).map(pair);
    if (pos[2] !== pos[1] + 1 || /[$%@]/.test(words[pos[2]])) files.push(["*", "*"]);
    ops.push({ op: "into", paths: [dest], sources: p === "xcopy" ? [src] : files, recursive: has("s", "e", "mir"), contents: p === "xcopy", native: true, more });
    // (1.52) a move takes the folders below with /s, /e or /mir alone (or in a variable), and the files it names alone where it names some:
    // the state's own among them (held)
    const some = words.slice(k + 1).some((w) => /[$%]/.test(w)), dry = has("l"), tree = has("s", "e", "mir"), inFiles = pos.slice(2).filter((j) => !left.has(j)).map((j) => words[j]), all = inFiles.every((w) => /^\*(?:\.\*)?$/.test(w)), held = inFiles.some((w) => nameTakes(w, "roadmap.json") || nameTakes(w, ".state.json"));
    // — and a mirror empties its folder of what the source has not (run for real) with one of those, or with no file named; /xx: nothing
    const o = { more: more || true, through: true, keeps, from: words[pos[0]], links: !has("xj", "xjd", "sl", "sj") };
    if (has("mir", "purge")) ops.push({ op: "replace", paths: [dest], ...o, deep: !dry && !has("xx") && (some || tree || all) });
    if (has("mov", "move")) ops.push({ op: "replace", paths: [src], ...o, moves: true, deep: !dry && (some || (tree && (all || held))) });
  }
  return ops;
}
// A program the approval guard knows what it does with the files it names (a reader, a writer read above, a shell, a launcher, the CLI).
function shellKnownProgram(p, word, rawWord, mode) {
  return APPROVAL_TEXT_PROGRAMS.has(p) || APPROVAL_READERS.has(p) || APPROVAL_WRITERS_ANY.has(p) || APPROVAL_REMOVERS.has(p) || APPROVAL_MOVERS.has(p) ||
    APPROVAL_WRITERS_TARGET.has(p) || APPROVAL_WRITERS_INPLACE.has(p) || APPROVAL_WRITERS_OTHER.has(p) || APPROVAL_SHELLS.has(p) ||
    APPROVAL_WRAPPERS.has(p) || APPROVAL_STDIN_SHELLS.has(p) || PS_FILE_CMDLETS.has(p) || RE_PS_READER.test(p) || p === "source" || p === "." ||
    p === "[[" || p === "]]" || isDevSpecWord(word) || isDevSpecWord(rawWord || "");
}
// tar: the mode (x — extract; c r u A — write the archive) and its value letters (f C T X K N g b F H L V, in the order they come) in the
// first word (old style: `xzf b.tar`) or a -bundle; --extract / --get, --create …, -C / --directory, -f / --file. → its operations: the
// extraction folder (into, archive) and the members named (replace); the archive written in a writing mode.
function tarOps(words, k, pair) {
  const ops = [], dirs = [], members = [];
  let extract = false, create = false, archive = null;
  const VAL = "fCTXKNgbFHLV";
  for (let i = k + 1; i < words.length; i++) {
    const w = words[i];
    let m;
    if ((m = /^--(extract|get|create|append|update|catenate|concatenate|directory|file)(?:=([\s\S]*))?$/.exec(w))) {
      if (m[1] === "extract" || m[1] === "get") extract = true;
      else if (m[1] === "directory" || m[1] === "file") { const v = m[2] !== undefined ? [m[2], m[2]] : i + 1 < words.length ? pair(++i) : null; if (v) (m[1] === "file" ? (archive = v) : dirs.push(v)); }
      else create = true;
      continue;
    }
    const bundle = /^-[A-Za-z]+$/.test(w) ? w.slice(1) : i === k + 1 && /^[A-Za-z]{1,8}$/.test(w) && /[xtcruA]/.test(w) ? w : null;
    if (bundle) {
      for (const c of bundle) {
        if (c === "x") extract = true;
        else if ("cruA".includes(c)) create = true;
        if (VAL.includes(c) && i + 1 < words.length) { const v = pair(++i); if (c === "f") archive = v; else if (c === "C") dirs.push(v); }
      }
      continue;
    }
    if (w.startsWith("-")) continue;
    members.push(pair(i));
  }
  if (extract) { if (dirs.length) ops.push({ op: "into", paths: dirs, archive: true }); if (members.length) ops.push({ op: "replace", paths: members }); }
  if (create && archive) ops.push({ op: "write", paths: [archive] });
  return ops;
}
// find: the starting points (before the expression) and its name tests; -delete, or -exec / -execdir / -ok a remover, a mover, a writer
// or a shell → those paths (each start with each name, directly and deeper) are replaced / written; -fprint / -fls FILE writes FILE.
// (1.51) a find name whose first character is a wildcard → the same name read with the leading dot it may match (`*x` → `.*x`, and `x`
// itself when it starts with a dot; `?x` → `.x`; `[…]x` → `.x`) — find's fnmatch has no dot rule, the shell's glob reading has; [] if none
function findDotNames(n) {
  const r = n.replace(/^\*+/, ""), out = r !== n ? ["." + n] : [];
  if (r !== n && r[0] === ".") out.push(r); else if (r[0] === "?") out.push("." + r.slice(1)); else if (/^\[[^\]]*\]/.test(r)) out.push("." + r.replace(/^\[[^\]]*\]/, ""));
  return out;
}
// (Review 1, R1-PRE-03) find's path test (-path, -ipath, -wholename) holding a wildcard, as its fnmatch reads it — a `*` or a `?` takes
// a slash and a leading dot: the names its last name may be (`*` and what follows its last wildcard) below the pattern's leading literal
// folder — below each start where it has none, or where the test ignores case — as `under` paths (a test with no wildcard: none).
// (Review 2, R2-PRE-02) Of every such test ([test, pattern]), each path once — a name below every start once, not once a test (starts ×
// tests: 600 × 600 built 360,000 of them) — in the order the tests give them; null past FIND_PAIRS starts × names, both more than one (the
// caller: any name below)
function findPathsUnder(tests, starts) {
  const S = (starts.length ? starts : ["."]).map((s) => s.replace(/\/*$/, "/")), each = [], names = new Set();
  for (const [test, pat] of tests) {
    const i = pat.search(/[*?[]/);
    if (i < 0) continue;
    const last = pat.slice(pat.lastIndexOf("/") + 1), name = /[*?[\]]/.test(last) ? "*" + last.replace(/^[\s\S]*[*?\]]/, "") : last;
    const lead = /^-i/.test(test) ? "" : pat.slice(0, pat.lastIndexOf("/", i) + 1);
    if (lead) each.push(lead + name);
    else if (!names.has(name)) { names.add(name); each.push(null, name); }
  }
  if (S.length > 1 && names.size > 1 && S.length * names.size > FIND_PAIRS) return null;
  const out = [];
  for (let j = 0; j < each.length; j++) if (each[j] !== null) out.push(each[j]); else { const n = each[++j]; for (const d of S) out.push(d + n); }
  return out;
}
// (review 2, R2-PRE-02) The pairs a reading of folders × names reads (find's starts × tests, a listing's folders × filters) past which,
// where both are more than one, it reads any name (refused) — never the product of two long lists
const FIND_PAIRS = 2000;
// An operation on each folder × name: its paths — `d/n`, `d/ANY/n`, folder by folder (1.50's) — built where a reader takes them whole (the
// edit guard's shellOpPaths); the approval guard reads `cross` (crossActions)
function crossOp(o, dirs, names) {
  let built = null;
  Object.defineProperty(o, "paths", { enumerable: true, configurable: true, get: () => built || (built = dirs.flatMap((s) => names.flatMap((n) => [s + "/" + n, s + "/" + SHELL_ANY + "/" + n])).map((t) => [t, t])) });
  o.cross = { dirs, names };
  return o;
}
function findFileOps(words, raw, k, pair) {
  const ops = [];
  let i = k + 1;
  while (i < words.length && /^-(?:[HLP]|D|O\d*)$/.test(words[i])) i += words[i] === "-D" ? 2 : 1;
  const starts = [];
  for (; i < words.length && !/^[-(!,)]/.test(words[i]); i++) starts.push(words[i]);
  const names = [];
  let kind = null;
  // (1.51) find's own delete: is a name test met before it in every branch that reaches it? `fr` — one frame per open group, the root
  // first: `named` (its current branch passed a name test), `all` (each closed branch did), `neg` (the group is negated); `bare` — a
  // delete reached with no name test; `pathy` — a test of the whole path, which matches below a folder of another name
  const fr = [{ named: false, all: true }], pt = []; // pt: the path tests — [index in names, the test, negated]
  let del = false, bare = false, pathy = false, not = false, bareExec = null;
  for (; i < words.length; i++) {
    const w = words[i];
    if (/^-i?(?:name|path|wholename)$/.test(w) && i + 1 < words.length) {
      names.push(words[++i]);
      if (!/name$/.test(w) || /whole/.test(w)) { pathy = true; pt.push([names.length - 1, w, (fr.filter((f) => f.neg).length + not) % 2 === 1]); }
      if (!not) fr[fr.length - 1].named = true;
      not = false; continue;
    }
    if (/^-(?:fprint0?|fls|fprintf)$/.test(w) && i + 1 < words.length) { ops.push({ op: "write", paths: [pair(++i)] }); if (w === "-fprintf") i++; continue; }
    if (w === "!" || w === "-not") { not = true; continue; }
    if (w === "(") fr.push({ named: false, all: true, neg: not });
    else if (w === ")" && fr.length > 1) { const f = fr.pop(); if (f.all && f.named && !f.neg) fr[fr.length - 1].named = true; }
    else if (/^(?:-o|-or|,)$/.test(w)) { const f = fr[fr.length - 1]; f.all = f.all && f.named; f.named = false; }
    else if (/^-i?regex$/.test(w)) pathy = true;
    not = false;
    if (w === "-delete") { del = true; if (!fr.some((f) => f.named)) bare = true; continue; }
    if (/^-(?:exec|execdir|ok|okdir)$/.test(w)) {
      let e = i + 1;
      while (e < words.length && words[e] !== ";" && words[e] !== "+") e++;
      const sub = words.slice(i + 1, e), subRaw = (raw || words).slice(i + 1, e);
      const sk = programAt(sub, subRaw);
      const sp = sk >= 0 ? approvalProgram(sub[sk]) : "";
      if (APPROVAL_REMOVERS.has(sp) || APPROVAL_MOVERS.has(sp) || APPROVAL_SHELLS.has(sp)) kind = "replace";
      else if (!kind && (APPROVAL_WRITERS_ANY.has(sp) || APPROVAL_WRITERS_INPLACE.has(sp) || APPROVAL_WRITERS_TARGET.has(sp) || APPROVAL_WRITERS_OTHER.has(sp))) kind = "write";
      // (1.51) a command run with no name test met before it: on every file below, as find's own delete is
      if (kind && !fr.some((f) => f.named)) bareExec = bareExec === "replace" ? bareExec : kind;
      i = e;
    }
  }
  // (a delete after a plain name test in every branch removes files of that name and empty folders — find unlinks a file, rmdir's a
  // folder: GNU, BSD and busybox alike — so it reads as a write of those names; any other delete as the parent's replace)
  if (del && kind !== "replace") kind = bare || pathy ? "replace" : "write";
  if (!kind) return ops;
  const S = starts.length ? starts : ["."];
  const wild = pt.filter(([j, , neg]) => !neg && RE_SHELL_WILD.test(names[j]));
  // (review 2, R2-PRE-02) each start with each name, directly and deeper — read by the approval guard as crossActions reads a product
  ops.push(names.length ? crossOp({ op: kind }, S, names) : { op: kind, paths: S.map((t) => [t, t]) });
  if (wild.length) {
    // (review 1, R1-PRE-03) the approval guard reads a path test with a wildcard, not negated, as find matches it too — ADDED to 1.50's
    // reading above (each test a name below every start): the pattern as the path it names from here (find prints its starts' paths) and
    // every name below its leading folder that its last name may be (under, asked at the decision's end after the parent's folders) —
    // (review 2, R2-PRE-02) past FIND_PAIRS of those, any name below (refused)
    ops.push({ op: kind, approval: true, paths: wild.map(([j]) => [names[j], names[j]]) });
    const under = findPathsUnder(wild.map(([j, t]) => [t, names[j]]), starts);
    if (!under) ops.push({ op: kind, approval: true, paths: [[S[0] + "/" + SHELL_ANY + "/*", S[0] + "/" + SHELL_ANY + "/*"]] });
    else if (under.length) ops.push({ op: "under", kind, late: true, paths: [under] });
  }
  // (1.51) find matches a leading dot with a wildcard (fnmatch with no FNM_PERIOD): a name that starts with one, ADDED once more
  // with that dot (the approval reading alone: more — review 2, R2-PRE-02: a product read as crossActions reads one, on its own budget)
  const dots = names.flatMap(findDotNames);
  if (dots.length) ops.push(crossOp({ op: kind, more: "text", added: true }, S, dots));
  // (a delete reached with no name test: every name in every folder below each start — read as a listing with no filter is (`under`:
  // a start that holds the project, or may — the file system asked at the decision's end, after the parent's folders)
  if (bare || bareExec) ops.push({ op: "under", kind: bare ? "replace" : bareExec, late: true, paths: [(starts.length ? starts : ["."]).map((s) => s + "/*")] });
  return ops;
}
// PowerShell's file cmdlets, read by their parameters (unique prefixes and aliases included): the paths they remove, write, move or
// link to; a value given as a `( … )` expression is the next simple command — Join-Path is read, any other one is unknown.
function psFileOps(p, words, raw, k, nextSeg, piped, again, open) {
  const ops = [];
  const { named, pos } = psParams(words, k + 1, again);
  const split = (pr) => { const a = String(pr[0]).split(","), b = String(pr[1]).split(","); return a.map((x, j) => [x.trim(), (b.length === a.length ? b[j] : x).trim()]).filter((x) => x[0]); };
  const exprPath = () => {
    if (!nextSeg) return [];
    // (1.50, the added reading) a ( … ) that holds a list of strings or variables, not a command: each element
    if (again && open && ((nextSeg.quoted || []).includes(0) || /^\$/.test(nextSeg[0] || ""))) return elements();
    const nk = programAt(nextSeg, nextSeg.raw || nextSeg);
    if (nk >= 0 && approvalProgram(nextSeg[nk]) === "join-path") {
      const parts = nextSeg.slice(nk + 1).filter((w) => !/^-/.test(w));
      return parts.length ? [[parts.join("/"), parts.join("/")]] : [];
    }
    if (words.here && nk >= 0 && RE_HERE_COMMAND.test(nextSeg.slice(nk).join(" "))) return [["$PWD", "$PWD"]]; // (1.52, removedFolders)
    ops.push({ op: "unknown", paths: nextSeg.filter((w) => !/^-/.test(w) && !/\s/.test(w)).map((w) => [w, w]) });
    return [];
  };
  const get = (...names) => {
    const out = [];
    for (const [k2, v] of Object.entries(named)) {
      if (!names.some((n) => n === k2 || (k2.length >= 3 && n.startsWith(k2)))) continue;
      if (v.i !== undefined) out.push(...(open && words[v.i] === "@" ? elements() : split([words[v.i], (raw && raw[v.i]) || words[v.i]])));
      else if (v.text !== undefined) out.push(...(open && v.text === "@" ? elements() : split([v.text, v.text]))); // (review 2, R2-GUARD-06: -Path:@( … ))
      else if (v.missing) out.push(...exprPath());
    }
    return out;
  };
  const at = (j) => (pos[j] === undefined ? [] : open && words[pos[j]] === "@" ? elements() : split([words[pos[j]], (raw && raw[pos[j]]) || words[pos[j]]]));
  // (1.50) open — the words end at a parenthesis: `@( … )`, its elements; a ( … ) where the path stands by position
  const elements = () => (nextSeg || []).concat(psGroup(open)).flatMap((w) => w.split(",")).map((w) => w.trim()).filter(Boolean).map((w) => [w, w]);
  const path0 = get("path", "literalpath", "lp", "pspath", "filepath", "fullname").concat(at(0));
  if (!path0.length && open && p !== "copy-item") path0.push(...exprPath());
  const dry = named.whatif ? !/^\$?false$/i.test(named.whatif.text || "") : !!named.wi; // (1.52: -WhatIf does nothing)
  // (1.52, removedFolders) only / except: a remover's and a mover's own filters
  const filters = () => { const only = get("include", "filter", "fi").concat(named.i && named.i.i !== undefined ? split([words[named.i.i], words[named.i.i]]) : []).map((n) => n[0]); return { only: only.length ? only : null, except: get("exclude").map((n) => n[0]) }; };
  if (p === "remove-item") {
    // (1.52, removedFolders) deep: with -Recurse, or a word that may hold it
    const deep = !dry && (Object.entries(named).some(([n, v]) => "recurse".startsWith(n) && !/^\$?false$/i.test(v.text || "")) || words.slice(k + 1).some((w) => /^@[A-Za-z_]/.test(w))); // (@name: switches a table holds)
    const below = get("include").map((n) => n[0]); // (with -Recurse: each such name at any depth below a folder it is given — run for real, 5.1 and 7)
    if (path0.length) ops.push({ op: "replace", paths: path0, deep, below, ...filters() }); else piped("replace", false, deep, below);
    // (1.50) with -Recurse, the names its own filter takes in every folder below the ones it is given
    const names = Object.keys(named).some((n) => "recurse".startsWith(n)) ? get("include", "filter", "fi") : [];
    // — read by the text alone, as a listing of them is (each name in each folder and at any depth below it: no file-system read;
    // past PRODUCED_PAIRS pairs, or PRODUCED_ALL in the command, any name — shellOpActions' `produced`)
    // (a folder a command's output names — `(Get-Location)` —: any folder)
    const dirs = path0.length ? path0 : words.openParen ? [[SHELL_ANY, SHELL_ANY]] : [];
    if (names.length && dirs.length) ops.push({ op: "replace", more: "text", paths: [], produced: { dirs: dirs.map((d) => d[0]), names: names.map((n) => n[0]) } });
  }
  else if (["set-content", "add-content", "clear-content", "out-file", "tee-object", "export-csv", "export-clixml"].includes(p)) {
    if (path0.length) ops.push({ op: "write", paths: path0 }); else piped("write", !p.endsWith("-content")); // (1.49: the others take no path from the pipe — a report)
  } else if (p === "new-item") {
    const names = get("name");
    let items = path0.length ? path0 : names.length ? [[".", "."]] : [];
    if (names.length) items = items.flatMap((d) => names.map((n) => [d[0] + "/" + n[0], d[1] + "/" + n[1]]));
    if (items.length) ops.push({ op: "write", paths: items });
    if (/symbolic|junction|hard/i.test(get("itemtype", "type").map((x) => x[0]).join(" "))) { const t = get("value", "target"); if (t.length) ops.push({ op: "link", paths: t }); }
  } else if (p === "copy-item" || p === "move-item") {
    const dest = get("destination").concat(at(1));
    if (!dest.length && open && pos.length === 1) dest.push(...exprPath());
    const recursive = p === "move-item" || Object.keys(named).some((n) => n === "r" || (n.length >= 3 && "recurse".startsWith(n)));
    if (p === "move-item") { if (path0.length) ops.push({ op: "replace", paths: path0, deep: !dry, ...filters() }); else piped("replace", false, !dry); }
    if (dest.length) ops.push({ op: "write", paths: dest }, { op: "into", paths: dest, sources: path0.length ? path0 : [["*", "*"]], recursive });
  } else if (p === "rename-item") {
    const nn = get("newname").concat(at(1));
    if (path0.length) ops.push({ op: "replace", paths: path0, deep: !dry }); else piped("replace", false, !dry);
    for (const src of path0.length ? path0 : [["", ""]]) {
      const d0 = dirPart(src[0]), d1 = dirPart(src[1]);
      for (const n of nn) ops.push({ op: "write", paths: [[d0 + n[0], d1 + n[1]]] });
    }
  } else if (p === "expand-archive") {
    const d = get("destinationpath").concat(at(1));
    if (d.length) ops.push({ op: "into", paths: d, archive: true });
  }
  return ops;
}
// [IO.File]:: / [IO.Directory]:: methods (PowerShell): their arguments are the next simple command (`('.specs/roadmap.json', '{}')`).
function netFileOps(m, nextSeg) {
  const args = nextSeg ? nextSeg.join(" ").split(",").map((x) => x.trim()).filter(Boolean).map((x) => [x, x]) : [];
  const kind = m[1].toLowerCase(), meth = m[2].toLowerCase();
  if (!args.length) return [];
  if (meth === "delete") return [{ op: "replace", paths: [args[0]], deep: kind === "directory" }];
  if (meth === "move") return [{ op: "replace", paths: [args[0]], deep: kind === "directory" }].concat(args[1] ? [{ op: "write", paths: [args[1]] }, { op: "into", paths: [args[1]], sources: [args[0]], recursive: true }] : []);
  if (meth === "copy") return args[1] ? [{ op: "write", paths: [args[1]] }] : [];
  if (meth === "replace") return [{ op: "replace", paths: [args[0]] }].concat(args[1] ? [{ op: "write", paths: args.slice(1, 3) }] : []);
  if (meth === "createsymboliclink") return [{ op: "write", paths: [args[0]] }].concat(args[1] ? [{ op: "link", paths: [args[1]] }] : []);
  if (/^(?:write|append|create|open|set|encrypt|decrypt)/.test(meth) && kind === "file") return [{ op: "write", paths: [args[0]] }];
  if (/^(?:read|exists|get|enumerate)/.test(meth)) return [];
  return [{ op: "unknown", paths: args }];
}
// One file operation → the approval guard's actions ([] = none): a guarded file written, removed, replaced or received (its setting —
// roadmap, state, observed), .specs/ itself removed or moved away (roadmap), any other glob / folder / variable write or removal that may
// reach them (setting "specs"), a link made to .specs/ or under it ("link"), an unknown program run on them (unreadable "specs-arg").
// What stays allowed: reading, writing a spec document (no guarded name), anything inside an .execution/ folder but the observed log,
// a lock file.
const shellDown = (setting, extra) => Object.assign({ kind: "guard-down", setting, source: "shell" }, extra || {});
const shellHit = (h) => shellDown(h.setting, h.setting === "roadmap" ? {} : { feature: h.feature || null });
// dev-guardian's own: its launcher / baseline written, replaced, received, linked to or handed to an unknown program (guardianFile — an
// action ADDED to the path's other reading, never one in its place: shellPathFacts), its baseline folder replaced, removed or filled as a
// whole (guardianHit — review 9: `.guardian/` as a destination went unguarded). Counted only while a check runs the gate (1.30).
const guardianFolderDown = () => shellDown("guardian-baseline");
const guardianDowns = (f) => (f.guardianFile ? [shellHit(f.guardianFile)] : f.guardianHit ? [guardianFolderDown()] : []);
// (review 2, R2-PRE-01 / 02) a reading 1.51 ADDED, run on bounds of its own as large as the reading's — the work (a cd folder or a value
// read again), the produced pairs — and no file-system read (8.3 names by their rule): the command's left as they were; past its own
// work bound, too long (refused)
function ownWork(ctx, fn) {
  if (!ctx) return fn();
  const keep = { work: ctx.work, workOut: ctx.workOut, tooLong: ctx.tooLong, produced: ctx.produced, disk: ctx.disk, moreDisk: ctx.moreDisk };
  Object.assign(ctx, { work: 0, workOut: false, produced: 0, disk: null, moreDisk: null });
  try { return fn(); } finally { const past = ctx.workOut; Object.assign(ctx, keep); if (past && !ctx.workOut) { ctx.workOut = true; if (!ctx.tooLong) ctx.tooLong = "total"; } }
}
// (review 2, R2-PRE-02) A product — find's starts × names, a listing's folders × filters (o.cross: { dirs, names }) — each pair read as `d/n`
// and `d/ANY/n`, folder by folder, as 1.50 read it. Folders whose paths read alike are read once, the first of them: the same text before
// their last name (key — each of its folders `.`, `..` or plain), that name plain (ASCII letters, digits and `_ . + -`, one dot first at
// most, no dot last; never .specs, .guardian, .execution or .git — no `~`: no 8.3 alias), a cd folder with no such folder, wildcard,
// variable, brace or `~` either, and no name an 8.3 alias where Windows reads it (each such path spends a file-system read). The others
// are charged the first's work: the command's read is 1.50's. Past FIND_PAIRS pairs of the folders read, both more than one, any name
// (refused). A reading 1.51 ADDED (o.added) runs on bounds of its own (ownWork)
const crossSeg = (g) => /^\.?[A-Za-z0-9_](?:[A-Za-z0-9_.+-]*[A-Za-z0-9_+-])?$/.test(g) && !/^\.(?:specs|guardian|execution|git)$/i.test(g);
const crossCwd = (t) => !/[*?[\u0001\u0002$%`~{}]/.test(t) && !t.split(/[\\/]+/).some((g) => /^\.(?:specs|guardian|execution|git)$/i.test(g.replace(/[. ]+$/, "")));
function crossActions(o, mode, ctx) {
  const { dirs, names } = o.cross, out = [], cwd = ctx && typeof ctx.cwd === "string" ? ctx.cwd : "";
  const flat = crossCwd(cwd) && !(ctx && ctx.win && names.some(mayShortName));
  const keyOf = (d0) => {
    const d = d0.replace(/\/+$/, ""), j = d.lastIndexOf("/") + 1, key = d.slice(0, j);
    if (!flat || !crossSeg(d.slice(j))) return null;
    return key.replace(/^(?:[A-Za-z]:)?\//, "").split("/").slice(0, -1).every((g) => g === "." || g === ".." || crossSeg(g)) ? key : null;
  };
  const keys = dirs.map(keyOf), reads = new Set(keys.filter((k) => k !== null)).size + keys.filter((k) => k === null).length;
  // (past the bound one folder is enough: any name below it is refused, whatever the folder)
  const over = reads > 1 && names.length > 1 && reads * names.length > FIND_PAIRS, first = new Map();
  if (over) return shellOpActions({ op: o.op, more: o.more, paths: [[dirs[0] + "/" + SHELL_ANY + "/*", dirs[0] + "/" + SHELL_ANY + "/*"]] }, mode, ctx);
  const read = () => {
    for (const [i, d] of dirs.entries()) {
      const key = keys[i];
      if (key !== null && first.has(key)) { if (ctx && !o.added) shellWork(ctx, first.get(key)); continue; }
      const w0 = ctx ? ctx.work || 0 : 0;
      for (const a of shellOpActions({ op: o.op, more: o.more, paths: names.flatMap((n) => [[d + "/" + n, d + "/" + n], [d + "/" + SHELL_ANY + "/" + n, d + "/" + SHELL_ANY + "/" + n]]) }, mode, ctx)) out.push(a);
      if (key !== null) first.set(key, (ctx ? ctx.work || 0 : 0) - w0);
    }
    return out;
  };
  return o.added ? ownWork(ctx, read) : read();
}
// (1.58) PowerShell: a value with an operator behind it (`$out -join "x"`) is an expression — it runs nothing; and behind the call operator git takes
// none of these words for an option of its own: it stops there
const RE_PS_OPERATOR = /^(?:[-+/%]|\.\.|[-+*/%]?=)$|^-(?:[ic]?(?:eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|contains|notcontains|in|notin|replace|split)|join|is|isnot|as|and|or|xor|band|bor|bxor|shl|shr|f)$/i;
function shellOpActions(o, mode, ctx) {
  // (1.48, review 2) a reading ADDED to the one before (`more`) asks the file system out of a bound of its own (ctx.moreDisk): out of the
  // command's it took what a later path needed — 8 xcopies, then a path through a link to .specs/. The same ctx, never a clone (tooLong)
  const bound = o.more === "text" ? null : ctx && ctx.moreDisk;
  if (o.more && ctx && ctx.disk !== bound) {
    const own = ctx.disk;
    ctx.disk = bound;
    try { return shellOpActions(o, mode, ctx); } finally { ctx.disk = own; }
  }
  // (1.50) a filter's names in each folder and at any depth below it (a remover's own, a listing's split list): PRODUCED_PAIRS a statement,
  // PRODUCED_ALL a command (ctx.produced, the pairs read so far) — past either, any name in each folder (review 2, R2-GUARD-02)
  if (o.produced) {
    const { dirs, names } = o.produced, n = dirs.length * names.length;
    const each = n > PRODUCED_PAIRS || (ctx && (ctx.produced || 0) + n > PRODUCED_ALL) ? ["*"] : names;
    if (ctx) ctx.produced = (ctx.produced || 0) + dirs.length * each.length;
    return shellOpActions({ op: o.op, more: o.more, paths: [dirs.flatMap((d) => each.flatMap((f) => [d + "/" + f, d + "/" + SHELL_ANY + "/" + f]))] }, mode, ctx);
  }
  if (o.cross) return crossActions(o, mode, ctx); // (review 2, R2-PRE-02)
  const out = [];
  if (o.op === "unknown" && o.via && heldGit(o, mode, ctx)) return out; // (1.58)
  if (o.op === "pathspec") return gitPathspecActions(o, mode, ctx); // (1.45) git's pathspecs, as git reads them
  if (o.op === "maybe-git") {
    // (FX1; FX2, R2G-5) git held in what the command defines: a git writer read so is uncertain — it covers (its -C, its options, its
    // pathspecs may be anywhere in the value: `G="git -C .."; $G restore …`). name: a name the command defines (ctx.defs); args: the
    // command names git; var: the variable's value (a scalar, an array's elements — `${G[@]}`) holds a git word and, with the words after
    // it, makes a git writer — or it is out of sight (unassigned, a substitution, marked unseen) and a writer word follows it. A value
    // that is another program (`G=echo`) runs no git.
    // (1.58: an element or a member the command gives git by: what stands behind it is read as git's own words)
    if (o.part && !o.held && o.writer) {
      const w = ["git"].concat(o.vias[0].rest);
      return !(ctx && ctx.gitListed) || RE_PS_OPERATOR.test(w[1]) ? out : shellSegOps(w, w.slice(), mode, null).flatMap((x) => shellOpActions(x, mode, ctx));
    }
    let git = false;
    if (o.kind === "name") git = !!(ctx && ctx.defs && ctx.defs.has(o.name));
    else if (o.kind === "args") git = !!(ctx && ctx.gitWord);
    else {
      const vars = (ctx && ctx.vars) || {}, arrays = (ctx && ctx.arrays) || {};
      git = o.vias.some((v) => {
        if ((mode === "ps" && RE_PS_OPERATOR.test(v.rest[0])) || (o.part && !(ctx && ctx.gitListed))) return false; // (1.58)
        const nm = v.subst ? null : (/^(?:\$\{?(?:env:)?([A-Za-z_]\w*)(?:\[[^\]]*\])?\}?|%([A-Za-z_]\w*)%)$/i.exec(String(v.via)) || []).slice(1).find(Boolean);
        const name = nm ? nm.toLowerCase() : null;
        const value = !name || (ctx && ctx.workOut) ? null : own(arrays, name) ? String(arrays[name]) : own(vars, name) ? String(vars[name]) : null;
        const vw = value === null ? [] : value.split(SHELL_VAR).join(" ").trim().split(mode === "ps" ? /[\s,]+/ : /\s+/).filter(Boolean); // (1.58: a PowerShell list too)
        if (vw.some((w) => isGitWord(w))) {
          const gw = vw.concat(v.rest);
          const g = programAt(gw, gw);
          return g >= 0 && approvalProgram(gw[g]) === "git" && !!gitPathspecs(gw, g, mode);
        }
        return (value === null || value.includes(SHELL_VAR) || !!(ctx && ctx.unseen && ctx.unseen.has(name))) && o.writer || (!!o.held && value === "@" && !!ctx.gitListed);
      });
    }
    if (!git) return out;
    return shellOpActions({ op: "git", paths: o.targets.map((t) => [t, t]) }, mode, ctx).concat([shellDown("specs")]);
  }
  if (o.op === "piped") {
    const listed = shellProducedPaths(o.producer, o.alt), also = (listed.self || []).concat(listed.matched || [], mode === "ps" ? psStrings(o.producer) : []);
    if (also.length) out.push(...shellOpActions({ op: o.kind, paths: [also], more: "text" }, mode, ctx));
    if (listed.produced) out.push(...shellOpActions({ op: o.kind, paths: [], more: "text", produced: listed.produced }, mode, ctx));
    // (review 2, R2-PRE-02) each folder with each name (1.50's), and the names find's tests add on a budget of their own: crossActions
    if (listed.cross) out.push(...crossActions({ op: o.kind, cross: listed.cross }, mode, ctx));
    if (listed.crossMore) out.push(...crossActions({ op: o.kind, more: "text", added: true, cross: listed.crossMore }, mode, ctx));
    for (const t of listed) out.push(...shellOpActions({ op: o.kind, paths: [[t, t]] }, mode, ctx));
    if (mode === "ps" && listed.below && !o.report) out.push(...shellOpActions({ op: "under", paths: [listed.below] }, mode, ctx));
    if ((mode === "ps" || listed.allNames) && listed.all && o.kind === "replace") out.push(...shellOpActions({ op: "under", kind: "replace", late: true, paths: [listed.all] }, mode, ctx));
    // (review 1, R1-PRE-04) every file find lists below a folder, written in place (sed -i, truncate, …): written in every folder below
    // (review 2, R2-PS-06) and every item a PowerShell listing with no filter hands a cmdlet that writes or empties the paths it is given
    // (Set-Content, Add-Content, Clear-Content — not a report's file: o.report): a recursive one's in every folder below, as find's (asked
    // at the decision's end, after the parent's); any other's, each name in each folder it lists (by the text alone)
    const psw = mode === "ps" && !o.report && listed.all && o.kind === "write";
    if ((listed.deep || (psw && listed.below)) && listed.all && o.kind === "write") out.push(...shellOpActions({ op: "under", kind: "write", late: true, paths: [listed.all] }, mode, ctx));
    else if (psw) out.push(...shellOpActions({ op: "write", more: "text", paths: [listed.all] }, mode, ctx));
    const pathLists = [listed]; // (review 3, R3-PS-03: the listings whose -Path folders a writer in place is read on, below)
    // (1.51, review 1 R1-PRE-03) find's path test with a wildcard: the names below its folder (asked at the decision's end, after the parent's)
    if (listed.under && !o.report) out.push(...shellOpActions({ op: "under", kind: o.kind, late: true, paths: [listed.under] }, mode, ctx));
    if (listed.underAny && !o.report) out.push(...shellOpActions({ op: o.kind, paths: [[SHELL_ANY + "/*", SHELL_ANY + "/*"]] }, mode, ctx)); // (review 2, R2-PRE-02)
    // (1.51) a listing's own -Filter once more as Windows' file search reads it (Windows PowerShell's: an 8.3 alias too) — ADDED, by the text
    if (mode === "ps" && listed.fsFiltered) out.push(...shellOpActions({ op: o.kind, more: "text", paths: [listed.fsFiltered] }, "cmd", ctx));
    // (review 2, R2-GUARD-03) a listing whose list goes on over lines (`Get-ChildItem .specs,⏎dist | …` — the pipe takes its last line):
    // read whole once more, by the text alone
    // (1.51) and a listing whose ( … ) folder has its parameters after the `)` (contOf), read as one command — by the text alone too
    for (const whole of mode === "ps" ? [psListWhole(o.producer), o.producer.contOf && psContWords(o.producer.contOf, true)] : []) {
      if (!whole || whole === o.producer) continue;
      const wl = shellProducedPaths(whole), t = [...wl, ...(wl.self || []), ...(wl.matched || [])];
      if (t.length) out.push(...shellOpActions({ op: o.kind, paths: [t], more: "text" }, mode, ctx));
      if (wl.cross) out.push(...crossActions({ op: o.kind, more: "text", cross: wl.cross }, mode, ctx));
      if (wl.crossMore) out.push(...crossActions({ op: o.kind, more: "text", added: true, cross: wl.crossMore }, mode, ctx));
      if (wl.produced) out.push(...shellOpActions({ op: o.kind, paths: [], more: "text", produced: wl.produced }, mode, ctx));
      if (wl.below && !o.report) out.push(...shellOpActions({ op: "under", late: true, paths: [wl.below] }, mode, ctx));
      if (wl.all && (o.kind === "replace" || (o.kind === "write" && !o.report && wl.below))) out.push(...shellOpActions({ op: "under", kind: o.kind, late: true, paths: [wl.all] }, mode, ctx)); // (R2-PS-06: a writer in place too)
      else if (wl.all && o.kind === "write" && !o.report) out.push(...shellOpActions({ op: "write", more: "text", paths: [wl.all] }, mode, ctx));
      if (wl.fsFiltered) out.push(...shellOpActions({ op: o.kind, more: "text", paths: [wl.fsFiltered] }, "cmd", ctx)); // (1.51) the same, whole
      pathLists.push(wl);
    }
    // (review 3, R3-PS-03) the folders a listing's -Path names (a filter above, as since review 1), written in place: read as the same folders
    // given by position — ADDED after every reading above, the whole list's too
    for (const l of mode === "ps" && !o.report && o.kind === "write" ? pathLists : []) if (l.pathAll) out.push(...shellOpActions(l.pathDeep ? { op: "under", kind: "write", late: true, paths: [l.pathAll] } : { op: "write", more: "text", paths: [l.pathAll] }, mode, ctx));
    // (review 2, R2-PRE-01) find's -d / -depth with no value, -D with its own, `.` its start where it names none: the listing read once
    // more so — ADDED after it, on a budget of its own, no file-system read (ownWork)
    if (listed.alt) for (const a of ownWork(ctx, () => shellOpActions({ ...o, alt: true }, mode, ctx))) out.push(a);
    return out;
  }
  if (o.op === "under") {
    // (1.48) a name deleted in every folder below one that may hold .specs/: read as that name written in .specs/ and in any folder of it
    // (a write's reading: only a name that is — or may be — a guarded file's counts, whatever else the delete takes there; an 8.3 name by
    // its rule alone — no `disk`: the reads the command may make are its own paths')
    // (1.50) kind: what is done to it (PowerShell's remover takes a folder of that name whole); a folder a wildcard names: as it is written,
    // and the one above it
    for (const t of new Set(o.paths.flat())) {
      const v = shellVarText(t, ctx && ctx.vars, ctx, true), dir = dirPart(v), name = v.slice(dir.length), wild = dir.search(/[*?[]/);
      const whole = shellHoldsSpecs(dir, ctx), at = wild < 0 || whole === true ? whole : shellHoldsSpecs(dirPart(dir.slice(0, wild)), ctx);
      const got = at && shellOpActions({ op: o.kind || "write", paths: [[".specs/" + name, ".specs/" + SHELL_ANY + "/" + name]] }, "cmd", ctx && { win: ctx.win, base: ctx.base });
      // (1.49) a folder for the file system to tell: kept for the decision's end (ctx.later), SHORT_DISK_PATHS of them; past that, it may
      // (1.50, review 3: R3-GUARD-03) a reading 1.50 ADDED (more, late) keeps its own (ctx.laterMore), asked after the parent's — and in
      // the hook after every project's: a folder of its own that never answers held a refusal 1.49 gave (a dead link, then a sibling's)
      if (!got || !got.length) continue;
      const lm = ((o.more || o.late) && ctx.laterMore) || ctx.later;
      if (at !== true && lm.has(at)) lm.get(at).push(...got);
      else if (at === true || lm.size >= SHORT_DISK_PATHS) out.push(...got);
      else lm.set(at, got);
    }
    return out;
  }
  for (const pr of o.paths || []) {
    for (const f of [...new Set(pr)].flatMap((t) => shellPathReadings(t, mode, ctx, o.op === "replace"))) {
      if (o.op === "write") {
        if (f.guarded) out.push(shellHit(f.guarded));
        else if (f.may) out.push(shellDown("specs"));
        out.push(...guardianDowns(f));
      } else if (o.op === "replace" || o.op === "git") {
        const h = f.guarded || (o.op === "git" && !f.wild ? approvalGuardedDir(f.text) : null);
        if (h) out.push(shellHit(h));
        else if (f.dir && !f.wild) out.push(shellDown("roadmap"));
        else if (f.specs >= 0 && !f.execution && !f.lock && (f.may || f.folder || f.dir)) out.push(shellDown("specs"));
        out.push(...guardianDowns(f));
      } else if (o.op === "into") {
        // (a destination that reads as a file — an extension, no glob — is the write above, not a folder receiving files)
        // .specs/ or a folder under it; or dev-guardian's .guardian/ itself (its baseline.json lands directly in it)
        const specsDest = f.specs >= 0 || f.dir;
        if ((!specsDest && !f.guardianSelf) || f.execution || (!f.folder && !f.wild && !/[\\/]$/.test(pr[0]))) continue;
        if (o.archive) { out.push(specsDest ? shellDown("specs") : guardianFolderDown()); continue; }
        for (const sp of o.sources || []) {
          const base = trimSlashEnd(shellVarText(sp[0], ctx && ctx.vars, ctx, true));
          const names = [base.replace(/^[\s\S]*[\\/]/, "") || "*"], asFolder = !!o.contents && shellPathFacts(base, mode).folder;
          // xcopy / robocopy / rsync copy a folder's CONTENTS — (1.49) whatever its name, where the command says it is one: a separator after
          // it, xcopy's /s /e (that reading by its text alone: no file-system read a later path needs)
          if (o.contents && (asFolder || /[\\/]$/.test(sp[0]) || (o.native && o.recursive && !RE_SHELL_WILD.test(base)))) names.push("*");
          // (the destination's reading already holds its cd; Windows' reading of the name landing there — BASELI~1.JSO — too)
          const into = ctx ? { win: ctx.win, base: ctx.base, disk: ctx.disk } : null;
          for (const [n, name] of names.entries()) {
            // (native, 1.48: a Windows program reads its own wildcards — a leading one takes a dotfile, whatever shell started it)
            const modes = o.native && mode === "bash" && RE_SHELL_WILD.test(name) ? ["bash", "cmd"] : [mode];
            const disk = into && (n && !asFolder ? null : into.disk);
            for (const sf of modes.flatMap((m) => shellPathReadings(f.text + "/" + name, m, into && { ...into, disk: disk && m !== mode ? ctx.moreDisk : disk }))) {
              // (the destination is read again for each reading of each name: it counts toward the command's read, as a cd folder does)
              if (!shellWork(ctx, f.text.length + 1)) return out;
              if (sf.guarded) out.push(shellHit(sf.guarded));
              else if (specsDest && (sf.may || (o.recursive && sf.folder))) out.push(shellDown("specs"));
              if (sf.guardianFile) out.push(shellHit(sf.guardianFile));
              else if (!specsDest && sf.guardianHit) out.push(guardianFolderDown());
            }
          }
        }
      } else if (o.op === "link") {
        // a link made to .specs/ or under it, or to one of the files the guard stands on
        if (f.specs >= 0 || f.guarded) out.push(shellDown("link"));
        out.push(...guardianDowns(f));
      } else if (o.op === "unknown") {
        // (dev-guardian's launcher / baseline: their own guard-down — never "unreadable" for them alone, so nothing asks without the check)
        if (f.guarded || f.dir || f.may || (!f.wild && f.name)) out.push({ kind: "unreadable", why: "specs-arg", source: "shell" });
        out.push(...guardianDowns(f));
      }
    }
  }
  return out;
}

module.exports = { SHELL_VAR, SHELL_ANY, RE_SHELL_WILD, APPROVAL_TRACK_WORK, APPROVAL_CHILD_WORK, APPROVAL_CHILD_SEG, RE_SHELL_VAR_REF, shellVarText, shellVarNames,
  shellBuilt, shellWork, braceExpand, braceAny, shellGlob, SEG_MAY, SEG_MAY_MAX, SHELL_FACTS, SHELL_FACTS_MAX, shellPathFacts, shellPathFactsOf,
  shellLoopText, SHORT_DISK_PATHS, SHORT_DISK_UP, PS_FILE_ALIASES, PS_FILE_CMDLETS, psParams, psLists, RE_FIND_VALUE, psStrings, psListWhole, psLoopList,
  RE_PS_GROUP_HEAD, psListHeld, psGroup, cmdIfCommand, cmdBare, cmdFor, cmdIfWords, sameWords, cmdGluedShell, cmdChain, dirPart, psGluedAssign,
  psAssigned, psAssignForms, shellOperands, shellSegOps, shellDown, shellHit, shellOpActions, RE_NET_FILE, netFileOps, __link };
