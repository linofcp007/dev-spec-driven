"use strict";

/**
 * dev-spec-driven engine — git's writers as the guards read them: the CLI's script in a command, a path as the file
 * system reads it (approvalPathText), the guarded files and folders by path, and git's pathspecs, read as git reads them (1.45).
 * Split out of guards.js in 1.53, line for line (a file Semgrep reads within its time limit).
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const path = require("path");
const { fsTargetPath: guardTargetPath, guardedFileOf, GIT_VALUE_OPTIONS, GIT_COMMANDS, GIT_PATHSPEC_WRITERS } = require("../probe.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let APPROVAL_COMMAND_MAX, RE_COMSPEC_WORD, programAt, isDevSpecWord, RE_SPECS_DIR; // shell-lex.js
let SHELL_VAR, shellVarText, braceExpand, shellOpActions, shellDown, shellSegOps; // shell-files.js
let shellHoldsSpecs, plainFolder, mayTake; // shell-folders.js
let cdJoin; // approval.js
let own; // core.js
function __link(E) { ({ shellHoldsSpecs, plainFolder, mayTake, APPROVAL_COMMAND_MAX, RE_COMSPEC_WORD, programAt, isDevSpecWord, RE_SPECS_DIR, SHELL_VAR, shellVarText, braceExpand, shellOpActions, shellDown, shellSegOps, cdJoin, own } = E); }

const approvalProgram = (w) => (RE_COMSPEC_WORD.test(w) ? "cmd" : w.replace(/^.*[\\/]/, "").toLowerCase().replace(/\.exe$/, ""));
// The index of the CLI's script in a simple command, when it is the program run (after launchers / env assignments / options) —
// never an argument of another program (`echo dev-spec approve x`, `git commit -m "…"`): -1.
function devSpecWordAt(words, raw) {
  const k = programAt(words, raw);
  return k >= 0 && (isDevSpecWord(words[k]) || isDevSpecWord((raw && raw[k]) || "")) ? k : -1;
}
// a path as the file system reads it, for the guarded-file tests: a writer's option prefix (of=, -Path:,
// -Destination:) dropped, an NTFS stream suffix and Git Bash's /c/ read as Windows reads them (guardTargetPath), `\` as `/`, the
// `.` / `..` segments folded (`.specs/./roadmap.json`, `.specs/alpha/../roadmap.json` — written through, read past the guard).
function approvalPathText(w) {
  const s = guardTargetPath(String(w).replace(/^(?:of=|-(?:path|literalpath|filepath|destination)[:=])/i, "")).replace(/\\/g, "/");
  if (!s) return s;
  const n = path.posix.normalize(s);
  return n === "." ? "" : n;
}
// The files the approval guard stands on → { setting, feature? } | null for a path: .specs/roadmap.json ("roadmap": the guard and the
// project's gates), a feature's .state.json ("state": its approvals, evidence, history) and a harness-observed run
// log ("observed": .specs/<f>/.execution/observed.jsonl, or the project's .specs/.execution/observed.jsonl — feature null).
// (probe.js guardedFileOf — the approval hook's reading too, one pass over the segments).
function approvalGuardedFile(p) {
  const t = approvalPathText(p);
  return t ? guardedFileOf(t) : null;
}
// A folder a whole-folder writer (git checkout / restore -- <dir>) rewrites: .specs/ itself (roadmap.json with it) or a feature's
// folder (its .state.json) → { setting, feature? } | null. Files (an extension: ROADMAP.md, roadmap.json) and dot folders aren't one.
function approvalGuardedDir(p) {
  const t = approvalPathText(p);
  if (RE_SPECS_DIR.test(t)) return { setting: "roadmap" };
  const m = /(?:^|\/)\.specs\/([^/]+)\/?$/i.exec(t);
  return m && !/^\./.test(m[1]) && !/\.(?:md|json|jsonl|html?|ya?ml|txt)$/i.test(m[1]) ? { setting: "state", feature: m[1] } : null;
}
// git's subcommands that rewrite files of the work tree they name (`git checkout HEAD~1 -- .specs/roadmap.json`
// brought back an older roadmap.json — approvalGuard off): checkout / restore (unless --staged alone: the index only) / merge-file
// (its first file, unless -p) / rm (unless --cached) / mv. → the words they write. Read-only git (diff, log, show, add, commit…), and
// the forms whose files can't be known from the command (apply, stash pop, reset --hard, a branch switch), name nothing. (FX1, R1G-6)
// checkout-index writes the files it names (all of them with -a, those read from stdin with --stdin; --temp writes temporary files);
// a subcommand git doesn't ship (GIT_COMMANDS — an alias, `-c alias.co=checkout co`, an add-on) may be any of them: its words are
// read as a writer's (`unknownSub`).
// form (gitPathspecs', 1.45): filled with { sub, args, opts — git's own option words before the subcommand —, writer — this form writes
// the work tree by its operands } when the subcommand is one of the writers below; the words returned are the same either way.
// (1.58) the files git's own options write: `--output` of what shows a diff or a log; `archive -o <file>`; `bundle create <file>`
function gitOutputs(words, k) {
  const out = [];
  let i = k + 1;
  while (i < words.length && words[i].startsWith("-")) { if (GIT_VALUE_OPTIONS.has(words[i])) i++; i++; }
  const sub = String(words[i] || "").toLowerCase(), args = words.slice(i + 1), end = args.indexOf("--");
  if (sub === "bundle" && args[0] === "create") return args.slice(1).filter((w) => w[0] !== "-").slice(0, 1);
  for (let j = 0; j < (end < 0 ? args.length : end); j++) {
    const m = /^--output(?:=([\s\S]+))?$/.exec(args[j]) || (sub === "archive" ? /^-o([\s\S]+)?$/.exec(args[j]) : null);
    if (m) { const v = m[1] || args[++j]; if (v) out.push(v); }
  }
  return out;
}
function gitWriteTargets(words, k, form) {
  let i = k + 1;
  while (i < words.length && words[i].startsWith("-")) { if (GIT_VALUE_OPTIONS.has(words[i])) i++; i++; }
  const sub = String(words[i] || "").toLowerCase();
  const args = words.slice(i + 1);
  const writes = (r) => { if (form) Object.assign(form, { sub, args, opts: words.slice(k + 1, i), writer: true }); return r; };
  const has = (...xs) => args.some((a) => xs.some((x) => a === x || a.startsWith(x + "=")));
  // the non-option words (`--` ends the options; the options in `vals` take the next word)
  const plain = (vals) => {
    const r = [];
    for (let j = 0, dd = false; j < args.length; j++) {
      const a = args[j];
      if (dd) { r.push(a); continue; }
      if (a === "--") { dd = true; continue; }
      if (a.startsWith("-")) { if (vals.includes(a)) j++; continue; }
      r.push(a);
    }
    return r;
  };
  if (sub === "checkout") return writes(plain(["-b", "-B", "--orphan", "--conflict", "--pathspec-from-file"]));
  if (sub === "restore") return has("--staged", "-S") && !has("--worktree", "-W") ? [] : writes(plain(["-s", "--source", "--pathspec-from-file"]));
  if (sub === "merge-file") return has("-p", "--stdout") ? [] : writes(plain(["-L"]).slice(0, 1));
  if (sub === "rm") return has("--cached") ? [] : writes(plain(["--pathspec-from-file"]));
  if (sub === "mv") return writes(plain([]));
  // `git clean -fdx .specs` deletes the untracked files it names (unless -n / --dry-run); `git stash push -- .specs`
  // puts them back to HEAD (a pathspec — the other stash forms name no file: a known limit)
  if (sub === "clean") return has("-n", "--dry-run") || args.some((a) => /^-[A-Za-z]*n/.test(a) && !a.startsWith("--")) ? [] : writes(plain(["-e", "--exclude"]));
  if (sub === "stash" && /^(?:push|save|-)/.test(String(args[0] || "-"))) return writes(plain(["-m", "--message", "--pathspec-from-file"]).filter((a) => a !== "push" && a !== "save"));
  if (sub === "checkout-index") return has("--temp") ? [] : writes(plain(["--stage"]));
  if (sub && !GIT_COMMANDS.has(sub)) { const r = writes(plain([])); form && (form.unknownSub = true); return r; }
  return [];
}
// --- git's pathspecs, read as git reads them (1.45 GUARD-CHECKOUT) ---------------------------------------------------------------
// The words above are read as SHELL paths (gitWriteTargets → shellOpActions): a pathspec that covers .specs/ without naming it passed
// the approval guard at deny — `git checkout HEAD~1 -- .` (`.`, `:/`, `..` name no segment), `-- '*.json'` (git's `*` matches a leading
// dot and crosses folders, Bash's does neither), `-- ':!src'` (only excludes: git adds the whole tree), `-- ':(literal).specs/roadmap.json'`
// (magic is part of no segment) — and rewrote roadmap.json (the guard itself) and every .state.json to an older commit's. This reading is
// ADDED to that one (shellOpActions' "pathspec" operation — never in its place: no call it denied is allowed now).
// THE PROPERTY (FX1, review 1 — the owner's ruling): uncertain ⇒ covering. A word this reading cannot reduce to a CERTAIN set of paths
// under a CERTAIN root counts as covering .specs/ — never dropped, never read as harmless: a variable or substitution it can't put in,
// `~`, a PowerShell splat / array / ( … ) argument, a backslash in a glob (git's escape on POSIX, a separator to Git for Windows), a word
// past Bash's brace bound, the words xargs hands it, a subcommand git doesn't ship or one held in a variable / `$@` / a splat (FX2,
// R2G-5); and EVERY include when git's folder is uncertain (gitRoots: a cd / popd / eval / source / env -C the tracker could not follow, a
// -C or work tree it can't put in, --git-dir / GIT_DIR). An exclude counts in ONE command only (FX2, the owner's ruling: gitRedoExact).
// A git writer BY PATHSPEC (probe.js GIT_PATHSPEC_WRITERS — checkout, restore, rm, clean, stash push, checkout-index; or a subcommand git
// doesn't ship; the forms gitWriteTargets reads as no work-tree write stay none) → { op: "pathspec", sub, readings, fromFile, dirs, tree,
// gitDir, chdir, fed, openArg, whole, subHeld, exact } | null: readings — the pathspec lists git may read (a checkout without `--`: its
// first operand as the tree-ish, and as a pathspec too — both are read; a word a substitution built ends in SHELL_VAR — seg.subst);
// fromFile — `--pathspec-from-file`; dirs — the -C folders, in order; tree — the work tree (`--work-tree`, `-c core.worktree=`, a
// GIT_WORK_TREE assignment before git); gitDir — `--git-dir` / GIT_DIR; chdir — a launcher's folder option before git (`env -C`,
// `sudo -D`, `wsl --cd`); fed — xargs / parallel hand it words; openArg — PowerShell: an argument that is a ( … ) expression (the lexer
// ends the simple command there, so what follows is out of sight too); whole — checkout-index's -a / --stdin / --prefix (every file of
// the index, paths read from stdin, a prefix put before each); subHeld — the subcommand word is a variable, a substitution, `$@` or a
// PowerShell splat (`git "$@"`, `git "${A[@]}"`, `git @a`: git's words are out of sight); exact — the -C folder when the WHOLE command is
// LOOP's printed redo restore, word for word (seg.single: one simple command, nothing before or around it — shellApprovalActions).
// LOOP's printed redo restore (subagent-execution.md §7, round 3) after `git -C <the project folder>`: the one command whose exclude
// counts — `git -C "<P>" restore --source=BASE --staged --worktree -- . ":(exclude).specs"` (mcp/tests/10-guards-guard-downs.js T-L1g
// reads it from the reference). null: the -C folder (gitRedoExact compares it with the project's); BASE: a revision — no `:` (a tree
// path), nothing out of sight.
const REDO_RESTORE_WORDS = [null, "restore", /^--source=[^\s:\u0001\u0002]+$/, "--staged", "--worktree", "--", ".", ":(exclude).specs"];
function gitPathspecs(words, k, mode) {
  const form = {};
  const marked = (words.subst || []).length ? words.map((w, i) => (words.subst.includes(i) ? String(w) + SHELL_VAR : w)) : words;
  const operands = gitWriteTargets(marked, k, form);
  if (!form.writer || !(GIT_PATHSPEC_WRITERS.has(form.sub) || form.unknownSub)) return null;
  const dirs = [];
  let tree = null, gitDir = false;
  const opts = form.opts;
  for (let i = 0; i < opts.length; i++) {
    const w = opts[i], next = i + 1 < opts.length ? opts[i + 1] : null;
    if (w === "-C") { if (next !== null) dirs.push(next); i++; }
    else if (w === "--work-tree") { if (next !== null) tree = next; i++; }
    else if (w.startsWith("--work-tree=")) tree = w.slice(12);
    else if (w === "--git-dir" || w.startsWith("--git-dir=")) { gitDir = true; if (w === "--git-dir") i++; }
    else if (w === "-c") { if (next !== null && /^core\.worktree=/i.test(next)) tree = next.slice(14); i++; }
    else if (GIT_VALUE_OPTIONS.has(w)) i++;
  }
  const before = marked.slice(0, k);
  for (const w of before) { const m = /^GIT_WORK_TREE=([\s\S]*)$/i.exec(w); if (m) tree = m[1]; else if (/^GIT_DIR=/i.test(w)) gitDir = true; }
  const args = form.args;
  const has = (re) => args.some((a) => re.test(a));
  const dd = args.indexOf("--");
  const readings = form.sub !== "checkout" ? [operands] : dd >= 0 ? [args.slice(dd + 1)] : [operands.slice(1), operands];
  const fromFile = has(/^--pathspec-from-file(?:=|$)/);
  const whole = form.sub === "checkout-index" && has(/^(?:--all|-[A-Za-z]*a[A-Za-z]*|--stdin|--prefix(?:=[\s\S]*)?)$/);
  const chdir = before.some((w) => /^(?:-C|-D|--chdir|--cd|--cwd)(?:=|$)/.test(w));
  const fed = before.some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w)));
  const openArg = mode === "ps" && !!words.openParen;
  const subHeld = /[$%\u0001]/.test(form.sub) || (mode === "ps" && form.sub.startsWith("@"));
  const W = REDO_RESTORE_WORDS;
  const exact = words.single === true && k === 0 && words.length === W.length + 2 && words[0] === "git" && words[1] === "-C" &&
    W.every((x, i) => x === null || (x instanceof RegExp ? x.test(words[i + 2]) : words[i + 2] === x)) &&
    !(words.subst || []).length && !(words.writes || []).length && !(words.redirs || []).length && !(words.herestrings || []).length &&
    !(words.procs || []).length && !words.pipeFrom && !words.openParen ? words[2] : null;
  return { op: "pathspec", sub: form.sub, readings, fromFile, dirs, tree, gitDir, chdir, fed, openArg, whole, subHeld, exact };
}
// One pathspec word → { path, magic (it carried any), exclude, top, literal, glob, icase, attr, unknown }: the long form
// `:(<magic>,…)<path>` (git's names, exactly — any other, or no closing parenthesis, is `unknown`) and the short one `:<signature>[:]<path>`
// (`/` top, `!` and `^` exclude; the path starts at the first other character).
const GIT_MAGIC_WORDS = new Set(["top", "literal", "glob", "icase", "exclude"]);
function gitPathspecMagic(w) {
  const s = String(w);
  const m = { path: s, magic: false, exclude: false, top: false, literal: false, glob: false, icase: false, attr: false, unknown: false };
  if (s[0] !== ":") return m;
  m.magic = true;
  if (s[1] === "(") {
    const end = s.indexOf(")", 2);
    if (end < 0) return Object.assign(m, { unknown: true, path: s.slice(2) });
    for (const word of s.slice(2, end).split(",")) {
      if (GIT_MAGIC_WORDS.has(word)) m[word] = true;
      else if (word.startsWith("attr:")) m.attr = true;
      else m.unknown = true;
    }
    m.path = s.slice(end + 1);
    return m;
  }
  let i = 1;
  for (; i < s.length && s[i] !== ":"; i++) {
    if (s[i] === "/") m.top = true;
    else if (s[i] === "!" || s[i] === "^") m.exclude = true;
    else break;
  }
  m.path = s.slice(i + (s[i] === ":" ? 1 : 0));
  return m;
}
// A folder text as these readings compare it: Windows' reading on win (Git Bash's /c/, a stream suffix — guardTargetPath), `/` for `\`,
// `.` / `..` folded, no trailing `/` (a root keeps its own).
const gitPosix = (s, win) => { const n = path.posix.normalize(guardTargetPath(String(s), win).replace(/\\/g, "/")); return n.length > 1 && n.endsWith("/") && !/^[A-Za-z]:\/$/.test(n) ? n.slice(0, -1) : n; };
const gitAbs = (t) => /^(?:[A-Za-z]:)?\//.test(t);
const gitJoin = (g, t, win) => gitPosix(gitAbs(gitPosix(t, win)) ? t : g + "/" + t, win);
// a is b or a folder above it (case folded: a false match only makes a path cover — an exclude counts by gitRedoExact's text alone)
const gitAtOrAbove = (a, b) => { const x = a.toLowerCase().replace(/\/$/, ""), y = b.toLowerCase(); return y === x || y.startsWith(x + "/"); };
// (1.57) The same two for the readings of the folders a command takes (shell-folders.js, shell-reach.js): a path that climbs past its drive is
// at the drive's root, as Windows and PowerShell have it — it lost the drive, and named nothing. A folder there of the drive's own letter: Git
// Bash's root, above the drives (`../../../c/Users`).
// W: the reading that asks — the third's alone; the two before it keep gitPosix's, and say so (climbed: the third reads the command)
function fsPosix(s, win, W) {
  const n = gitPosix(s, win), t = win && !gitAbs(n) ? guardTargetPath(String(s), win).replace(/\\/g, "/") : "";
  if (!/^[A-Za-z]:\//.test(t)) return n;
  if (!W.more) { W.climbed = true; return n; }
  const r = path.posix.normalize(t.slice(2));
  return gitPosix(r[1] && r[1].toLowerCase() === t[0].toLowerCase() && (r.length === 2 || r[2] === "/") ? r : t.slice(0, 2) + r, win);
}
const fsJoin = (g, t, win, W) => fsPosix(gitAbs(fsPosix(t, win, W)) ? t : g + "/" + t, win, W);
const gitDotDots = (t) => t !== "" && t.split("/").every((x) => x === "..");
// A pathspec's path as the shell reading reads it (approvalPathText: `.` / `..` folded, `\` as `/`), its trailing `/` taken off (a root
// keeps its own): `./` is "" as `.` is, `../` is `..`.
const gitSpecText = (p) => { const t = approvalPathText(p); return t === "./" ? "" : t.length > 1 && t.endsWith("/") && !/^[A-Za-z]:\/$/.test(t) ? t.replace(/\/+$/, "") : t; };
// A pathspec's texts as git may read them (R1G-2): a backslash is a separator to Git for Windows (the text as written — the readings
// above turn it into `/`) and git's escape everywhere else (each `\c` is `c`: `'*/roadmap.js\on'` is `*/roadmap.json` on Linux).
const gitTexts = (p) => (p.includes("\\") ? [p, p.replace(/\\([\s\S])/g, (m, c) => c)] : [p]);
// Where git resolves the pathspecs (R1G-1 / -5 / -8) → { roots }: the folders it resolves them from, absolute and CERTAIN ([] when the
// payload names no absolute cwd: no root reading, the reading as from the project's folder only), or null when one is uncertain — every
// include then covers. Uncertain: a cd the tracker could not follow (ctx.lost — a variable, a substitution, `~`, `-`, popd, eval /
// source, a PowerShell ( … ) target), a launcher's folder option (o.chdir), a -C or a work tree holding a variable, --git-dir / GIT_DIR
// (that repository's core.worktree may point anywhere); the last absolute `-C` makes it certain again. A work tree adds its own root
// (from outside it git reads the pathspecs from its top; from inside, from the folder it runs in — both are read). (FX2, the owner's
// ruling: no root is "outside the project for certain" — `.` covers from any folder, as from the project's: R2G-1.)
function gitRoots(o, ctx) {
  const none = { roots: null };
  const known = (s) => typeof s === "string" && !!s && !s.includes(SHELL_VAR) && !s.startsWith("~");
  if (!ctx || typeof ctx.base !== "string" || !ctx.base.trim()) return { roots: [] };
  if (!known(ctx.base)) return none;
  let g = gitPosix(ctx.base, ctx.win);
  if (!gitAbs(g)) return { roots: [] };
  let certain = !ctx.lost && !o.chdir;
  if (ctx.cwd) g = gitJoin(g, ctx.cwd, ctx.win);
  for (const d of o.dirs) {
    const t = shellVarText(d, ctx.vars, ctx, false, true);
    if (!known(t)) { certain = false; continue; }
    if (gitAbs(gitPosix(t, ctx.win))) certain = true;
    g = gitJoin(g, t, ctx.win);
  }
  const vars = ctx.vars || {};
  if (!certain || o.gitDir || own(vars, "git_dir")) return none;
  const tree = o.tree !== null && o.tree !== undefined ? o.tree : own(vars, "git_work_tree") ? vars.git_work_tree : null;
  if (tree !== null) {
    // (an exported GIT_WORK_TREE is its value itself: unseen when the reading could not read it)
    const fromVar = o.tree === null || o.tree === undefined;
    const t = shellVarText(String(tree), vars, ctx, false, true) + (fromVar && ctx.unseen && ctx.unseen.has("git_work_tree") ? SHELL_VAR : "");
    return known(t) ? { roots: [g, gitJoin(g, t, ctx.win)] } : none;
  }
  return { roots: [g] };
}
// The guarded files' paths below a project folder r ("" — the folder the command runs in — or an absolute project folder + "/"): may a
// glob of literal head `head` and literal tail `tail` (git's `*`, `?` and sets match a leading dot and cross folders) match one?
// roadmap.json (a fixed path), a .state.json at any depth below .specs/, an observed log (.execution/observed.jsonl). Case folded.
// (An empty tail is a suffix of each: `*`, `.s*`, `[.]specs/*` may match.)
function gitGlobMayGuard(head, tail, r) {
  const h = head.toLowerCase(), t = tail.toLowerCase(), specs = r.toLowerCase() + ".specs/";
  if (!(specs.startsWith(h) || h.startsWith(specs))) return false;
  return (specs + "roadmap.json").endsWith(t) || "/.state.json".endsWith(t) || t.endsWith("/.state.json") ||
    "/.execution/observed.jsonl".endsWith(t) || t.endsWith("/.execution/observed.jsonl") || (specs + ".execution/observed.jsonl").endsWith(t);
}
// May this include (a non-exclude pathspec) reach .specs/? An uncertain word (the property above) or an uncertain root: yes. Else each
// text git may read (gitTexts) — from the folder the command runs in (the critic's reading — every cwd a project folder, a superset:
// `.` covers from a subfolder and from another repository too: FX2, R2G-1 — git there may be the project's own work tree) and, with the
// project known (opts.project), from each root (`git -C .. checkout <old> -- proj`, `cd .. && … -- proj`, `-- /abs/proj`,
// `-- 'pkg/*.json'` above it, a work tree). An unknown magic word covers (fail closed), and so does `""` (git refuses an empty pathspec
// — FX2, R2G-4: never read as no path).
function gitCovers(s, root, ctx, mode) {
  if (s.unknown) return true;
  const p = s.path;
  if (p.includes(SHELL_VAR) || p.startsWith("~") || (mode === "ps" && p.startsWith("@")) || (p.includes("\\") && /[*?[]/.test(p))) return true;
  if (!root.roots) return true;
  return gitTexts(p).some((x) => gitCoversText(x, s, root, ctx));
}
function gitCoversText(p, s, root, ctx) {
  const t = gitSpecText(p);
  const base = ctx && typeof ctx.base === "string" && ctx.base && !ctx.base.includes(SHELL_VAR) ? gitPosix(ctx.base, ctx.win) : null;
  const R = ctx && typeof ctx.project === "string" && ctx.project ? gitPosix(ctx.project, ctx.win) : null;
  const roots = root.roots;
  const glob = !s.literal ? t.search(/[*?[]/) : -1;
  if (glob < 0) {
    // from the repository's top, which may be any folder at or above the project: the whole tree, or segments that are a run of the
    // project folder's
    if (s.top) return t === "" || gitDotDots(t) || (!!R && ("/" + R.toLowerCase() + "/").includes("/" + t.toLowerCase() + "/"));
    if (t === "" || gitDotDots(t)) return true; // `.`, `./`, `:/`, `:(top)`, `..`, `../..`, `""`
    if (gitAbs(t) && base && gitAtOrAbove(t, base)) return true; // the cwd or a folder above it
    return !!R && roots.some((g) => gitAtOrAbove(gitJoin(g, t, ctx.win), R));
  }
  const last = Math.max(t.lastIndexOf("*"), t.lastIndexOf("?"), t.lastIndexOf("["), t.lastIndexOf("]"));
  const head = t.slice(0, glob), tail = t.slice(last + 1);
  // from an unknown top, a head that climbs (`../*.json` from a subfolder), an absolute one without the cwd: the tail alone
  if (s.top || /^\.\.(?:\/|$)/.test(head) || (gitAbs(head) && !base)) return gitGlobMayGuard("", tail, "");
  if (gitGlobMayGuard(head, tail, "")) return true; // as from the project's folder
  if (gitAbs(head)) { const a = gitHeadAbs("", head, ctx.win); return gitGlobMayGuard(a, tail, gitSlash(base)) || (!!R && gitGlobMayGuard(a, tail, gitSlash(R))); }
  return !!R && roots.some((g) => gitGlobMayGuard(gitHeadAbs(g, head, ctx.win), tail, gitSlash(R)));
}
// A glob's literal head from git's folder g ("" — the head is absolute): its folders resolved, the partial name after them kept as written.
const gitSlash = (x) => (x.endsWith("/") ? x : x + "/");
function gitHeadAbs(g, head, win) {
  const cut = head.lastIndexOf("/") + 1;
  const dir = head.slice(0, cut);
  return gitSlash(dir ? gitJoin(g, dir, win) : g) + head.slice(cut);
}
// THE ONE COMMAND WHOSE EXCLUDE COUNTS (FX2, the owner's ruling — review 2's R2G-3: every reading of "where git runs" that let an
// exclude count was defeated by a folder move it did not see): LOOP's printed redo restore, `git -C "<the project folder>" restore
// --source=BASE --staged --worktree -- . ":(exclude).specs"`, as the WHOLE command (gitPathspecs' exact: one simple command, those words,
// nothing out of sight) and its -C the project's absolute path — the same text (both separators and the case folded on Windows; Git
// Bash's `/c/…` read as `C:/…` in Bash only — PowerShell hands git `/c/…` as written), no `.` / `..` / empty segment, no variable,
// glob, brace or leading `~`. Any other command holding an exclude reads as if the exclude were absent: denied at deny, the user runs it
// (`!`). (An 8.3 name, a link or another spelling of the project is another text: refused — never another folder accepted.)
function gitRedoExact(o, ctx, mode) {
  if (!o.exact || !ctx || typeof ctx.project !== "string" || !ctx.project) return false;
  const canon = (s, bashWin) => {
    let t = String(s);
    if (/[\u0001\u0002$`*?[\]{}%]/.test(t) || t.startsWith("~")) return null; // (an 8.3 name's `~1` inside is the folder's own)
    if (ctx.win) t = t.replace(/\\/g, "/");
    if (bashWin && ctx.win && /^\/[A-Za-z](?:\/|$)/.test(t)) t = t[1] + ":" + t.slice(2);
    t = t.replace(/\/+$/, ""); // (a root folder is no project's: it reads as no absolute path below)
    // (a `.` / `..` / empty segment needs no refusal of its own: the project's path is resolved, so a text holding one is never its)
    if (!/^(?:[A-Za-z]:[\\/]|\/)/.test(t)) return null;
    return ctx.win ? t.toLowerCase() : t;
  };
  const a = canon(o.exact, mode === "bash"), b = canon(ctx.project, false);
  return a !== null && a === b;
}
// The "pathspec" operation's actions (shellOpActions): `--pathspec-from-file` → unreadable (pathspec-file: asks at both levels — R1G-11);
// each include's magic path read as the shell path it names (`:(literal).specs/roadmap.json` IS .specs/roadmap.json — the git reading of
// shellOpActions, under each -C too), and each literal include as the path it is from every root (a work tree's: `git --work-tree=.specs
// … -- roadmap.json` IS .specs/roadmap.json — R1G-8); words handed to git out of sight (o.fed, o.openArg, o.whole, o.subHeld), a word past
// the brace bound (R1G-4), a reading whose includes may cover .specs/ (gitCovers), that holds only excludes (git adds the whole tree, from
// its top) or a bare `git clean` (the folder it runs in, whatever `-e` keeps: FX2, R2G-6) → `specs` — unless the command is the redo's
// restore (gitRedoExact).
function gitPathspecActions(o, mode, ctx) {
  const out = [];
  if (o.fromFile) out.push({ kind: "unreadable", why: "pathspec-file", source: "shell" });
  const root = gitRoots(o, ctx);
  const cdir = o.dirs.length ? o.dirs.reduce((a, d) => cdJoin(a, d), "") : null;
  const redo = gitRedoExact(o, ctx, mode);
  let cover = !!(o.fed || o.openArg || o.whole || o.subHeld);
  for (const reading of o.readings) {
    // each word as git receives it: the command's variables put in, Bash's brace expansion (`{.,src}` is `.` and `src`; past its bound
    // the word is uncertain), a PowerShell variable holding a list (`$a = 'src','.'` — each element is an argument; a literal `src,.`
    // or `'a,b'` is one: probed with pwsh 7 — the value as written is read too)
    // (FX2) a variable whose value the reading could not read is put in as uncertain (shellVarText's unseen: it covers); a LITERAL empty
    // word (`''`, `""` — no variable, no substitution) is no path: git refuses an empty pathspec
    const words = [];
    for (const w of reading) {
      if (w === "") continue;
      const t = shellVarText(w, ctx && ctx.vars, ctx, true, true);
      const list = mode === "bash" ? braceExpand(t, 32, true) : mode === "ps" && String(w).includes("$") && t.includes(",") ? [t].concat(t.split(",").filter(Boolean)) : [t];
      if (list.over) cover = true;
      words.push(...list);
    }
    const specs = words.map((w) => gitPathspecMagic(w));
    const inc = specs.filter((s) => !s.exclude);
    const named = inc.filter((s) => s.magic && !s.unknown && s.path && !s.path.includes(SHELL_VAR)).map((s) => s.path);
    if (named.length) for (const a of shellOpActions({ op: "git", paths: named.map((p) => [p, p]).concat(cdir ? named.map((p) => [cdir + "/" + p, cdir + "/" + p]) : []) }, mode, ctx)) out.push(a);
    if (root.roots && root.roots.length) {
      const abs = [];
      for (const s of inc) {
        if (s.unknown || s.top || s.path.includes(SHELL_VAR) || /[*?[]/.test(s.path) || s.path.startsWith("~")) continue;
        for (const x of gitTexts(s.path)) for (const g of root.roots) abs.push(gitJoin(g, gitSpecText(x), ctx.win));
      }
      if (abs.length) out.push(...shellOpActions({ op: "git", paths: [...new Set(abs)].map((p) => [p, p]) }, mode, ctx));
    }
    const onlyExcludes = specs.length > 0 && !inc.length;
    const incs = o.sub === "clean" && !specs.length ? [gitPathspecMagic(".")] : inc;
    const covering = incs.filter((s) => gitCovers(s, root, ctx, mode));
    if (onlyExcludes || (covering.length && !redo)) cover = true;
  }
  if (cover) out.push(shellDown("specs"));
  return out;
}
// A simple command that writes a file the approval guard stands on → its guard-down actions ([] = none): .specs/roadmap.json (
// where the approval guard lives) and a feature's .state.json and a harness-observed log — a redirection to it (> >>
// >| &> 2> *>), a writer naming it (tee, Set-Content, Out-File, Add-Content, rm / Remove-Item, mv / Move-Item / ren, truncate, dd
// of=…), sed / perl -i on it, cp / Copy-Item / ln / install onto it (the last path, a -Destination / -t value, or a folder receiving
// a file of that name), deleting or moving .specs/ away (roadmap.json with it), and git's in-place writers (gitWriteTargets). Reading
// it (cat, jq, git show, cp FROM it) is no write. The paths are read as the file system reads them (approvalPathText).
// read ONCE for both guards (shellSegOps → shellOpActions here; shellOpPaths for the edit guard's code files) — and
// beyond the exact paths: a target that is a glob, a brace expansion or a variable (`.specs/road*.json`, `.spec?/…`, `{.specs,x}/…`,
// `D=.specs; cp t $D/roadmap.json`), a remover / mover on a folder or glob under .specs/ (`rm -rf .specs/<feature>`, `rm -rf .specs/*`,
// `find .specs … -delete`, `git clean … .specs`), the extractors and copiers into .specs/ (rsync, tar -C, unzip -d, robocopy, xcopy, cp
// -r), the editors and downloaders (ed, ex, vim, awk -i inplace, curl -o, wget -O, sponge…), a link to .specs/ (ln -s, mklink, New-Item
// -ItemType Junction…), PowerShell's file cmdlets by their parameters and the [IO.File] methods, a target fed by a pipe (`gci .specs
// -Filter roadmap.json | Remove-Item`, `find … | xargs rm`), and — fail closed — a program the guard doesn't know run on .specs/,
// roadmap.json or a .state.json (`unreadable`, why "specs-arg": ask). ctx: { vars (assigned earlier in the command), cwd (an earlier cd) }.
// (1.57) A clean-up of ONE plain folder — the command's first simple command, all of it plain text (nothing runs before it or beside it), that removes
// what stands directly in a folder it names (`rm -rf dist/.*`, `Remove-Item dist/* -Recurse`) or what find lists below one —: by the text its wildcard
// may reach any .specs/. What stands behind it is text no reading of the guard's takes up (mayTake): a command that does more keeps the refusal its whole text had.
// That refusal is the answer, and stands until the disk PROVES the folder holds nothing of one (shell-folders.js plainFolder):
// the approval hook asks for that proof once it holds the refusal (opts.proof), and nothing but the proof given takes it back. Names of letters, digits, `_`
// and `-` with dots between them alone: every other spelling — a dot or a blank at its end, a stream, an 8.3 name, a device — may be one folder to Windows and
// another to Git Bash (review 2). PowerShell: one path, the switches and filters below in full or as everyone shortens them, nothing else; a filter's value
// is a name's, never a path's. No other shape has an accept: a loop over folders written out and a listing of the project's own files had one, and each let
// through a command that takes state (review 1): refused though harmless.
const RE_LEAD = /^[ \t\r\n]*(?:rm|find)(?:[ \t]+(?:[\w./*?@+,=![\]-]|\\[;()](?=[ \t]|$)|\{\}|'[^'\n]*'|"[^"$`\\\n]*")+)+[ \t]*(?:$|;|\r?\n|&&|\|\|)/;
const LEAD_PS_WITH = String.raw`(?:[ \t]+(?:-(?:recurse|r|force|fo|verbose)|-(?:erroraction|ea)[ \t]+\w+|-(?:include|exclude|filter)[ \t]+(?:'(?!\.\.)[\w.*?-]+'|(?!\.\.)[\w.*?][\w.*?-]*(?:,(?!\.\.)[\w.*?][\w.*?-]*)*)))*`;
const LEAD_PS_PATH = String.raw`(?!-)((?:[\w.-]+[\\/])+)(?=[\w.-]*[*?])[\w.*?-]+`;
const RE_LEAD_PS = new RegExp(String.raw`^[ \t\r\n]*(?:remove-item|ri|rm|rmdir|rd|del|erase)` + LEAD_PS_WITH + String.raw`[ \t]+(?:-path[ \t]+)?(?:` + LEAD_PS_PATH + "|'" + LEAD_PS_PATH + "'|\"" + LEAD_PS_PATH + "\")" + LEAD_PS_WITH + String.raw`[ \t]*(?:$|;|\r?\n|&&|\|\|)`, "i");
const RE_FIND_TAKES = /^-(?:i?name|type|m(?:ax|in)depth|[acm](?:time|min)|size)$/, RE_FIND_ALONE = /^(?:[()!]|-(?:empty|delete|not|o|or|a|and|depth|print0?))$/;
// find's own words: one start, no link followed, nothing it runs but rm on what it found
function findPlain(words) {
  for (let i = 2; i < words.length; i++) {
    if (RE_FIND_TAKES.test(words[i])) i++;
    else if (words[i] === "-exec" && words[i + 1] === "rm") { for (i += 2; i < words.length && !/^[;+]$/.test(words[i]); i++) if (!/^(?:-[rRfv]+|\{\})$/.test(words[i])) return false; }
    else if (!RE_FIND_ALONE.test(words[i])) return false;
  }
  return true;
}
// → the folder, its names plain (a `./` in front), or null
const RE_PLAIN_NAME = /^(?!(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$))[A-Za-z0-9_][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*$/i;
function leadFolder(command, words, mode, win) {
  const m = (mode === "ps" ? RE_LEAD_PS : RE_LEAD).exec(command);
  if (!m || command.length >= APPROVAL_COMMAND_MAX || mayTake(command.slice(m[0].length), win)) return null; // (cut at the read limit: its tail is not here)
  let dirs = [];
  if (mode === "ps") dirs = m.slice(1).filter(Boolean).map((d) => d.replace(/\\/g, "/"));
  else dirs = words[0] === "find" ? (findPlain(words) ? [words[1] + "/"] : []) : words.slice(1).filter((w) => !/^-[rRfv]+$/.test(w)).map((w) => (/^((?:[^/*?[]+\/)+)[^/]*[*?[][^/]*$/.exec(w) || [""])[1] || "");
  const one = new Set(dirs.map((d) => d.replace(/^(?:\.\/+)+|\/+$/g, ""))), [d] = one;
  return one.size === 1 && d.split("/").every((n) => RE_PLAIN_NAME.test(n)) ? d : null;
}
// Is the folder a clean-up empties proven plain? ctx.proof: { ask, open, given (by folder) } — not asked, or not given: open, and what the text says stands
function proven(dir, ctx) {
  const { proof } = ctx, at = proof.ask ? shellHoldsSpecs(dir, ctx) : null;
  if (typeof at === "string") {
    if (!proof.given.has(at)) proof.given.set(at, plainFolder(at, ctx));
    if (proof.given.get(at)) return true;
  }
  proof.open = true;
  return false;
}
function specsWriteActions(words, raw, ctx, mode, nextSeg) {
  const m = mode === "ps" || mode === "cmd" ? mode : "bash";
  const out = new Map(); // (each action once, as it comes — never spread into a call: a command can hold more than a call takes)
  for (const o of shellSegOps(words, raw || words, m, nextSeg)) for (const a of shellOpActions(o, o.unix ? "bash" : m, ctx)) out.set(JSON.stringify(a), a);
  if (out.size && ctx && ctx.lead && proven(ctx.lead, ctx)) return []; // (1.57)
  return [...out.values()];
}

module.exports = { approvalProgram, devSpecWordAt, approvalPathText, approvalGuardedFile, approvalGuardedDir, gitWriteTargets, gitOutputs, gitPathspecs, gitPosix, gitAbs, fsPosix, fsJoin,
  gitAtOrAbove, gitRoots, gitPathspecActions, specsWriteActions, leadFolder, __link };
