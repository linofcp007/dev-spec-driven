"use strict";

/**
 * dev-spec-driven engine — the folders a command takes whole (1.52): removed, moved or mirrored over, with the .specs/
 * they hold (removedFolders, wholeTakes, wholeProjects).
 * Split out of guards.js in 1.53, line for line (a file Semgrep reads within its time limit).
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { wholeCommandMayBe, folderOpStarts, trimSlashEnd, winPathTrim, mayShortOf, longPath, projectsIn } = require("../probe.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let gitPosix, fsPosix, gitAbs, fsJoin, approvalProgram, gitAtOrAbove, gitRoots; // shell-git.js
let approvalEncodedMayBe, APPROVAL_COMMAND_MAX, programAt, RE_BASH_GROUP_WORD, RE_HERE_COMMAND, RE_RM_DEEP, RE_RM_VAR, APPROVAL_SHELLS; // shell-lex.js
let shellApprovalActions, cdJoin; // approval.js
let SHELL_VAR, RE_SHELL_VAR_REF, PS_FILE_CMDLETS, PS_FILE_ALIASES, shellBuilt, shellWork, psListWhole, RE_PS_GROUP_HEAD, psGroup, shellVarText,
  cmdIfCommand, shellVarNames, RE_SHELL_WILD, shellSegOps, SHELL_ANY, braceExpand, braceAny, dirPart, psLists, psParams, RE_FIND_VALUE, SHORT_DISK_UP; // shell-files.js
let approvalCandidateOn, blockOwner; // shell-lex.js
let heldText, MARK, printedWord, heldProgram, markOf, noteChosen, LOOPS; // shell-values.js
let MAYBE, isFiltered, listedItems, itemsIn, otherOps, groupOps, noteReach, reachStarts, onlyMore, NEAR_READS, REACH_STEPS; // shell-reach.js
let byMore, moreShapes, opRefs, parentItems, itemsText, upMember, cutItem, blocksIn; // shell-more.js
let own; // core.js
function __link(E) { ({ byMore, moreShapes, opRefs, parentItems, itemsText, upMember, cutItem, blocksIn, reachStarts, onlyMore, NEAR_READS, REACH_STEPS, approvalCandidateOn, blockOwner, isFiltered, heldText, MARK, printedWord, heldProgram, markOf, noteChosen, LOOPS, MAYBE, listedItems, itemsIn, otherOps, groupOps, noteReach, gitPosix, fsPosix, gitAbs, fsJoin, approvalProgram, gitAtOrAbove, gitRoots, approvalEncodedMayBe, APPROVAL_COMMAND_MAX, programAt, RE_BASH_GROUP_WORD,
  RE_HERE_COMMAND, RE_RM_DEEP, RE_RM_VAR, APPROVAL_SHELLS, shellApprovalActions, cdJoin, SHELL_VAR, RE_SHELL_VAR_REF, PS_FILE_CMDLETS, PS_FILE_ALIASES,
  shellBuilt, shellWork, psListWhole, RE_PS_GROUP_HEAD, psGroup, shellVarText, cmdIfCommand, shellVarNames, RE_SHELL_WILD, shellSegOps, SHELL_ANY,
  braceExpand, braceAny, dirPart, psLists, psParams, RE_FIND_VALUE, SHORT_DISK_UP, own } = E); }

// ---- (1.52) the folders a command takes whole ------------------------------------------------------------------------------------
// A folder removed, moved or mirrored over takes the .specs/ it holds, and no word of the command names it. Read apart from everything
// above, and after it: the command once more, as the second reading takes it (own: what a child shell sets stays in it), each word with the
// folder variables put in (wholeHere), the loops' values (foldTexts), Bash's braces, where each cd goes (wholeCd) — and, of every operation
// that takes a folder with what it holds (deep), that folder. removedFolders reads the text alone, once a command, and knows no project;
// wholeTakes says whether one of the folders is a given project's or one above it, by its text, then by its real path; wholeProjects finds
// the projects they hold on the disk (the hook: a session whose own folder has none). Its bounds are its own: WHOLE_TEXTS path texts a
// command, the tracking's work — past one, the session's guarded project refuses.
const WHOLE_TEXTS = 16384, FOLD_TEXTS = 4096, FOLD_WORK = 262144, WHOLE_FOLDERS = 256, WHOLE_READS = 2048, FIND_STEPS = 262144;
const RE_AWAY = /^(?:docker|podman|nerdctl|docker-compose|podman-compose|kubectl|oc|ssh|plink|lxc|multipass|vagrant|adb)$/;
const RE_PACKAGE_RUN = /^(?:\S+ )*(?:npm|pnpm|yarn|bun)(?: (?!(?:exec|dlx|x)(?= |$))\S+)*$/;
const RE_SAME_SHELL = /^(?:eval|source|\.|iex|invoke-expression)$/;
const RE_DOT_GLOB = /(?<![\w-])-[a-zA-Z]{0,8}[sOo][a-zA-Z]{0,8}[ \t][^;&|\n]{0,256}?\b(?:dot_?glob|glob_?dots)\b|\bsetopt\b[^;&|\n]{0,256}?(?:glob_?dots|dot_?glob)\b/i; // (1.58: where a Bash wildcard takes dot names too)
// (GLOBIGNORE turns that on as well, and leaves out the names it gives: .specs, where no pattern stands behind a folder — it is held against the whole path)
const takesDots = (text) => RE_DOT_GLOB.test(text) || (text.includes("GLOBIGNORE=") && ([...text.matchAll(/\bGLOBIGNORE=(\S{0,256})/g)].some((m) => !/(?:^|[:"'])\.specs(?=[:"';&|]|$)/.test(m[1])) || /\/[*?[]/.test(text)));
const RE_NAMES_STATE = /specs|guardian|roadmap|\.state\b|observed\.jsonl|\.s[pec]*[*?[{]/i;
// May the text do something to a file or a folder — is it read at all?
const mayTake = (text, win) => approvalCandidateOn(text, win) || wholeCommandMayBe(text) || approvalEncodedMayBe(text, wholeCommandMayBe);
function removedFolders(command, mode, base, win = process.platform === "win32") {
  const text = String(command == null ? "" : command), from = typeof base === "string" && base.trim() ? gitPosix(base.trim(), win) : "";
  // (1.53: what the pre-check takes is read for what its words stand for too, noteReach; names: the text names the spec state itself)
  const names = RE_NAMES_STATE.test(text), folderOp = (t) => wholeCommandMayBe(t, false, true);
  if (!gitAbs(from) || !mayTake(text, win)) return null;
  const read = (values, more) => readFolders(text, mode, base, { folders: new Map(), left: WHOLE_TEXTS, work: FOLD_WORK, over: null, dots: false, lost: [], lists: new Map(), win, from, names, acts: new Map(), reach: [], reachOver: false, values, more: !!more, dotted: !!more && takesDots(text) });
  // (1.53) twice, each on a state of its own: 1.52's reading as it was — a value the second one learns never takes the place of one the first
  // went by —, then (values) with what the words stand for; what either says holds
  const some = (W) => W.folders.size || W.dots || W.lost.length || W.over || W.acts.size || W.reach.length || W.reachOver || W.loose;
  const second = read(true), first = folderOp(text) || approvalEncodedMayBe(text, folderOp) ? read(false) : read(null);
  dropAlike(first, second);
  // (1.57) …and a third time, where the text has a shape the two do not read (shell-more.js), or a path that climbs past its drive: read when the two have been
  // judged and refused nothing (moreFolders), on a state and a budget of its own — it adds to what they say, and takes nothing from them
  const more = moreShapes(text, mode) || approvalEncodedMayBe(text, (t) => moreShapes(t, "ps")) || first.climbed || second.climbed, had = more ? [first, second].map(alikeIn) : [];
  first.shared = second.shared = { steps: REACH_STEPS, near: null }; // (what the third reading, and any reading of a project only it knows, may ask in the whole decision)
  return some(first) || some(second) || more ? Object.assign(first, { second: some(second) ? second : null, third: null, told: false, next: more ? () => ({ third: read(true, true), had }) : null }) : null;
}
// (1.57) The third reading, made once: W.third. told: it read all of it — what its filters leave undecided is undecided (approvalGuardDecision); past its bounds
// it says nothing of its own (past: undecided — reachTakes)
function moreFolders(W) {
  if (!W.next) return W;
  const { third, had } = W.next();
  W.next = null;
  W.told = !third.over && !third.reachOver;
  Object.assign(third, { past: !W.told, over: null, shared: W.shared });
  for (const own1 of had) dropIn(own1, third);
  W.third = third;
  return W;
}
// The readings that judge a project: the two the parent had (part "older"), the third ("more") — with all of them where only it knows the project —, or every one
function readingsOf(W, project, sub, part) {
  if (part !== "older") moreFolders(W);
  return (part === "older" ? [W, W.second] : part === "more" && !onlyMore(W, gitPosix(String(project).trim(), W.win), sub) ? [W.third] : [W, W.second, W.third]).filter(Boolean);
}
// What both readings read alike — the same folder, wildcard path or search, taken the same way — the first answers for: the file system is
// asked once. (One a listing's filters go on (cuts) is the second's alone. A list or an expression is written once, whatever names it.)
// (an entry as text: what it holds at length once; own: its filters, functions, each by itself)
function alikeKey(own1) {
  const texts = new Map(), ids = new Map();
  const idOf = (v) => { if (!texts.has(v)) { const s = JSON.stringify(v, (k, x) => (k === "id" ? undefined : x)); ids.set(s, ids.get(s) || ids.size + 1); texts.set(v, ids.get(s)); } return texts.get(v); };
  const fnOf = (f) => { if (!texts.has(f)) texts.set(f, "f" + texts.size); return texts.get(f); };
  return (e) => JSON.stringify(e, (k, v) => (k === "pre" && v === "" ? undefined : own1 && typeof v === "function" ? fnOf(v) : v && typeof v === "object" && /^(?:f|only|except|keeps|rules|shown)$/.test(k) ? idOf(v) : v));
}
const alikeIn = (R) => { const keyOf = alikeKey(); return { keyOf, had: new Set([...R.folders.values()].map(keyOf)) }; };
const dropIn = ({ keyOf, had }, R) => { if (had.size) for (const [k, e] of R.folders) if (!(e.cuts && e.cuts.length) && !(e.find && e.find.cuts && e.find.cuts.length) && had.has(keyOf(e))) R.folders.delete(k); };
const dropAlike = (first, second) => dropIn(alikeIn(first), second);
function readFolders(text, mode, base, W) {
  const win = W.win;
  if (W.values === null) return W; // (a command 1.52 did not read)
  const ctx = { vars: Object.create(null), cwd: "", win, base, disk: null, moreDisk: null, later: null, laterMore: null, project: null, own: true, kidAt: 0, wholes: W };
  // (past the read limit: only a command there that starts with such an operation — a long text that names one is a document)
  if (text.length > APPROVAL_COMMAND_MAX && folderOpStarts(text.slice(APPROVAL_COMMAND_MAX - 64), mode === "ps")) W.over = "length";
  shellApprovalActions(text.slice(0, APPROVAL_COMMAND_MAX), "deny", 0, mode, {}, ctx);
  if (ctx.tooLong && !W.over) W.over = ctx.tooLong;
  return W;
}
// (1.53) Is this the pass that reads what the words stand for?
const byValues = (ctx) => ctx.wholes.values;
// where the command is, absolute (SHELL_VAR: after a cd that could not be followed), and a text with the folder variables every shell holds
// put in — that folder, the home folder —, where the command sets none of that name
const wholeAt = (ctx) => (ctx.lost ? SHELL_VAR : ctx.cwd ? fsJoin(ctx.wholes.from, ctx.cwd, ctx.win, ctx.wholes) : ctx.wholes.from);
// …as text: after a cd to a loop's value, each folder it goes to, as one mark (shell-values.js)
const hereText = (ctx) => (ctx.lost && ctx.cwds ? markOf(ctx.cwds, ctx) : wholeAt(ctx));
// (the home folder: not this user's in a script wsl, or another user's shell, runs)
const homeOf = (ctx) => (ctx.afar ? SHELL_VAR : os.homedir());
const RE_PWD_PATH = /\$\{?PWD\}?\.(?:Provider)?Path\b/gi, RE_TRIM_REF = /\$\{([A-Za-z_]\w*)%{1,2}\/\}/g, RE_ELSE_REF = /\$\{([A-Za-z_]\w*):?[-=]([^{}]+)\}/g;
const isHere = (k) => /^(?:pwd|oldpwd|home|userprofile)$/.test(k);
function wholeHere(w, ctx) {
  const w0 = String(w).replace(/^~([+-])(?=$|[\\/])/, (m, c) => (c === "+" ? "$PWD" : "$OLDPWD")); // (review 5: Bash's ~+ / ~- — shellVarText)
  const s = byMore(ctx) && w0.includes("${") ? opRefs(w0, ctx) : w0, has = (k) => own(ctx.vars, k) || (ctx.unseen && ctx.unseen.has(k)); // (1.57: `${f%/*}`)
  if (!/[$%]/.test(s)) return s;
  // (`${d%/}`: the same folder; `${X:-dist}`: what it is where the command sets no X)
  return s.replace(RE_PWD_PATH, () => "$PWD").replace(RE_TRIM_REF, (m, n) => "${" + n + "}").replace(RE_ELSE_REF, (m, n, d) => (has(n.toLowerCase()) || isHere(n.toLowerCase()) ? "${" + n + "}" : d)).replace(RE_SHELL_VAR_REF, (m, a, b, c) => {
    const k = String(a || b || c || "").toLowerCase();
    if (!k) return byValues(ctx) ? argText(m, ctx, s) : m;
    if (has(k)) return m;
    if (k === "oldpwd") return ctx.prev ? wholeAt({ ...ctx.prev, wholes: ctx.wholes, win: ctx.win }) : m;
    return k === "pwd" || (c && k === "cd") ? hereText(ctx) : isHere(k) ? homeOf(ctx) : m;
  });
}
// (1.53) `$1`, `${2:-x}`, `$@`: what `set --` or a function's call gave (ctx.args) — unknown where nothing did —, and `${A[1]}`, an array's element
function argText(m, ctx, s) {
  const q = /^\$\{?([1-9]|[@*])(?::?-([^{}]*))?\}?$/.exec(m), el = q ? null : /^\$\{([A-Za-z_]\w*)\[(\d{1,4})\]\}$/.exec(m);
  if (q && ctx.args) return /\d/.test(q[1]) ? ctx.args[q[1] - 1] || q[2] || "" : ctx.args.join(" ");
  // (1.57: the command's own script is given none — not a script's in its words; a function's body where it is written: unknown)
  if (q && q[2] && byMore(ctx) && !/\s/.test(s.replace(/\$\{[^{}]*\}/g, "")) && !(ctx.branch && ctx.branch.stack.some((r) => r.def))) return q[2];
  const t = el && ctx.arrays && own(ctx.arrays, el[1].toLowerCase()) ? ctx.arrays[el[1].toLowerCase()].split(/\s+/)[el[2]] : undefined;
  return t === undefined ? m : t;
}
// A simple command's words so, each substitution's output in its place where it is known (seg.whole: the folder it runs in, a variable).
// Bash: an unquoted variable or an array's elements as the words they are, what `+=` adds put after what the name held. PowerShell: the ( … )
// the words end at put in as text (psParts) and the words after it. A word that is nothing known at all stays empty, as the reading above
// has it. track: an assignment as `name = value`, for what it sets alone (shellTrack) — the command at its right side still runs.
const RE_BASH_ARRAY = /^\$\{([A-Za-z_]\w*)\[[@*]\]\}$/, RE_BASH_VAR = /^\$(?:\{([A-Za-z_]\w*)\}|([A-Za-z_]\w*))$/;
const RE_PS_INLINE = /^(?:cd|chdir|pushd|sl|set-location|push-location|test-path|robocopy|xcopy|sort|get-childitem|gci|ls|dir)$/; // (sort: review 6, Windows' sort.exe /o ( … ))
function wholeWords(words, mode, ctx, next) {
  const quoted = new Set(words.quoted || []), subst = new Set(words.subst || []), rw = words.raw || words, set = (w, q) => ({ w, r: w, q, s: false });
  const said = new Map(), put = (w, i) => { const t = wholeHere(words.whole && words.whole.has(i) ? textAt(words, i, mode, ctx, said) : w, ctx); return t === SHELL_VAR ? "" : t; };
  let list = words.map((w, i) => ({ w: put(w, i), r: put(rw[i], i), q: quoted.has(i), s: subst.has(i), p: !!words.outs && words.outs.has(i) && byValues(ctx) })), done = false, track = null;
  if (mode === "bash" && ctx.args) list = list.flatMap((x, i) => { const m = /^\$(?:\{[@*](?::([1-9])(?::(\d))?)?\}|[@*])$/.exec(words[i]), from = m && m[1] ? m[1] - 1 : 0; return m && (!m[1] || byMore(ctx)) ? ctx.args.slice(from, m[2] ? from + Number(m[2]) : undefined).map((w) => set(w, true)) : [x]; }); // (1.53; `"${@:2}"`, 1.57)
  if (mode === "ps") {
    if (ctx.splat) list = list.flatMap((x) => { const m = x.q ? null : /^@([A-Za-z_]\w*)$/.exec(x.w), l = m && own(ctx.splat, m[1].toLowerCase()) ? ctx.splat[m[1].toLowerCase()] : null; return l ? l.map((w) => set(w, false)) : [x]; }); // (1.53)
    if (byMore(ctx)) list = list.flatMap((x) => { const m = x.q ? null : /^@([A-Za-z_]\w*)$/.exec(x.w), l = m && foldTexts("$" + m[1], mode, ctx); return l && l.length ? l.map((w) => set(w, false)) : [x]; }); // (1.57: a list's items)
    const a = psWholeSet(words, list, ctx, next), k = programAt(words, rw), p = k >= 0 ? approvalProgram(words[k]) : "";
    if (a) track = a.map((w, i) => set(w, i === 2 && !w.includes(SHELL_VAR)));
    else if (words.openParen && k >= 0 && (PS_FILE_CMDLETS.has(PS_FILE_ALIASES[p] || p) || RE_PS_INLINE.test(p) || RE_PRINTS_PATHS.test(p))) { list = psParts(words, 0, ctx, 0).map((x, i) => (i < words.length - 1 ? list[i] : { ...x, r: x.w, s: false })); done = true; }
  } else if (mode === "bash") {
    const from = list.findIndex((x) => !RE_BASH_GROUP_WORD.test(x.w));
    if (from > 0 && /^[A-Za-z_]\w*\+?=/.test(list[from].w)) list = list.slice(from);
    list = list.flatMap((x) => {
      if (byValues(ctx) && x.s && !x.q && x.w && !x.w.includes(SHELL_VAR) && /\s/.test(x.w) && !/^[A-Za-z_]\w*=/.test(x.w)) return x.w.trim().split(/\s+/).map((w) => set(w, false)); // (1.53: what it prints, split as the shell does)
      const add = /^([A-Za-z_]\w*)\+=([\s\S]*)$/.exec(x.w), n = add && add[1].toLowerCase(), m = RE_BASH_ARRAY.exec(x.w), v = !x.q && RE_BASH_VAR.exec(x.w), k = String((m && m[1]) || (v && (v[1] || v[2])) || "").toLowerCase();
      if (add) return [{ ...x, w: add[1] + "=" + (own(ctx.vars, n) && !(ctx.arrays && own(ctx.arrays, n)) ? ctx.vars[n] : "") + add[2], more: true }];
      const t = m ? ctx.arrays && own(ctx.arrays, k) && ctx.arrays[k] : v && own(ctx.vars, k) ? ctx.vars[k] : null;
      return !t || t.includes(SHELL_VAR) || !shellBuilt(ctx, t.length) || !shellWork(ctx, t.length) ? [x] : t.split(/\s+/).filter(Boolean).map((w) => set(wholeHere(w, ctx), false));
    });
  }
  if (mode === "bash") { // (xargs' own placeholder, `-I %`: read as `{}` — in a switch of the command's it stays)
    const x = list.findIndex((e) => /^(?:xargs|parallel)$/.test(approvalProgram(e.w))), k = x < 0 ? -1 : programAt(list.map((e) => e.w), list.map((e) => e.r));
    for (let i = x + 1; x >= 0 && i < (k > x ? k : list.length); i++) {
      const m = /^(-I|--replace=)([\s\S]*)$/.exec(list[i].w), v = m ? m[2] || (m[1] === "-I" && list[i + 1] ? list[i + 1].w : "") : "";
      if (!v || v === "{}") continue;
      list = list.map((e, j) => (j < i || (e.w[0] === "-" && j !== i) ? e : { ...e, w: e.w.split(v).join("{}"), r: e.r.split(v).join("{}") }));
      break;
    }
  }
  if (mode === "cmd") { // (cmd.exe's `start`, with its title and switches: the command it starts)
    const i = list.findIndex((x) => x.w && !/^(?:do|@)$/i.test(x.w));
    let j = i + 1;
    if (i >= 0 && /^@?start$/i.test(list[i].w)) { if (j < list.length && list[j].q) j++; while (j < list.length && /^\/[a-z]+$/i.test(list[j].w)) j += /^\/d$/i.test(list[j].w) ? 2 : 1; list.splice(i, Math.min(j, list.length) - i); }
  }
  if (byValues(ctx) && mode !== "cmd" && !track) list = heldProgram(list, words, mode, ctx); // (1.53)
  if (mode !== "bash") { // (PowerShell's and cmd.exe's `cd..`, `cd\`)
    const i = list.findIndex((x) => x.w && !/^(?:do|@)$/i.test(x.w)), m = i >= 0 && /^(@?(?:cd|chdir))([\\/.][\s\S]*)$/i.exec(list[i].w);
    if (m) list.splice(i, 1, set(m[1], false), set(m[2], true));
  }
  const ran = byValues(ctx) && words.writesRan, writes = ran ? words.writes.slice() : words.writes; // (1.53: `> "$(echo …)"`)
  for (const [i, t, outs] of ran || []) { const v = outs ? printedWord(t, outs, mode, ctx) : t; if (!v.includes(SHELL_VAR)) writes[i] = writes[i + 1] = wholeHere(v, ctx); }
  const make = (l, o) => Object.assign([], words, { length: 0 }, l.map((x) => x.w), { writes, raw: l.map((x) => x.r), quoted: l.flatMap((x, i) => (x.q ? [i] : [])), subst: l.flatMap((x, i) => (x.s && (!x.w || x.w.includes(SHELL_VAR)) ? [i] : [])), printed: l.flatMap((x, i) => (x.p ? [i] : [])), here: true }, o); // (printed, 1.53: a command's output, known or not — what a test of it tests)
  const alone = { openParen: false, cont: null, listNext: null, listPrev: null };
  return make(list, { ...(done ? alone : {}), arrayMore: list.some((x) => x.more), track: track && make(track, alone) });
}
// (1.53) The text of word i with what each substitution in it prints (shell-values.js), read once (said)
function textAt(words, i, mode, ctx, said) {
  if (said && said.has(i)) return said.get(i);
  const t = words.whole.get(i), v = byValues(ctx) && words.outs && words.outs.has(i) ? printedWord(t, words.outs.get(i), mode, ctx) : t;
  if (said) said.set(i, v);
  return v;
}
// The words of a PowerShell simple command from word i on, each { w, q } — w its text, q: a literal —, the ( … ) it opens as one, what stands
// after it behind that: a literal or a variable, a list of them, texts joined by `+`, the folder it runs in, a path Join-Path puts together or
// a cmdlet hands back. SHELL_VAR: any other expression, any other command's output, a method's
function psParts(seg0, i, ctx, deep) {
  const seg = seg0.listNext && !seg0.openParen ? psListWhole(seg0) : seg0, q = new Set(seg.quoted || []), out = [];
  for (; i < seg.length; i++) { const w = wholeHere(seg.whole && seg.whole.has(i) ? textAt(seg, i, "ps", ctx) : seg[i], ctx), last = out[out.length - 1]; if (last && (last.w.endsWith(",") || w[0] === ",")) { last.w += w; last.q = last.q || q.has(i); } else out.push({ w, q: q.has(i) }); }
  if (!seg.openParen) return out;
  const last = out[out.length - 1], open = last && !last.q ? last.w : null;
  if (open && byValues(ctx) && RE_PS_PATH_CALL.test(open)) { last.w = psGroupText(seg, ctx, deep + 1).split(",").map((x) => x.trim()).join(/combine$/i.test(open) ? "/" : ","); last.q = true; } // (1.53)
  else if (open && /^[$[].*[.:]\w+$/.test(open) && !(byValues(ctx) && out.length > 1 && RE_PS_ITEM.test(open))) last.w = SHELL_VAR; // (a method — 1.53: `Set-Content $_.FullName ( … )`, a path and the next argument)
  else {
    const name = open && /^(-[A-Za-z]+:)@?$/.exec(open);
    if (name) last.w = name[1]; else if (open !== null && RE_PS_GROUP_HEAD.test(open)) out.pop();
    const to = byValues(ctx) ? nextGroup(seg, ctx) : 0, t = deep > 8 ? SHELL_VAR : psGroupText(to ? Object.assign([], seg, { to, list: seg.list, from: seg.from, depth: seg.depth, lex: seg.lex }) : seg, ctx, deep + 1);
    if (name) last.w += t; else if (open && open.endsWith(",")) last.w += t; else out.push({ w: t, q: true });
    if (to && deep <= 8) return out.concat(psParts(Object.assign([], { openParen: true, list: seg.list, from: to, depth: seg.depth, lex: seg.lex, cont: seg.cont }), 0, ctx, deep + 1));
  }
  return seg.cont && deep <= 8 ? psAfter(out, psParts(seg.cont, 0, ctx, deep + 1), ctx) : out;
}
// (where the next argument's own ( … ) starts: `('a') ('b')` — 0: none)
function nextGroup(open, ctx) {
  const l = open.list;
  for (let j = open.from + 1; j < l.length && (l[j].lex !== open.lex || l[j].depth > open.depth) && shellWork(ctx, 1); j++) if (l[j].lex === open.lex && l[j].again === open.depth + 1) return j;
  return 0;
}
// (what stands after a ( … ): a member of what it gives first — a path's own, else out of sight; `..\x` is the next word)
function psAfter(out, rest, ctx) {
  if (rest[0] && !rest[0].q && /^\.[A-Za-z]\w*(?![\w\\/])/.test(rest[0].w)) { if ((/^\.(?:PSChild)?Name$/i.test(rest[0].w) || (byMore(ctx) && upMember(rest[0].w))) && out[out.length - 1].w.endsWith(MARK)) out[out.length - 1].w += rest[0].w; else if (!(byMore(ctx) ? /^\.(?:(?:Provider)?Path|FullName|Source|Definition)$/i : /^\.(?:(?:Provider)?Path|FullName)$/i).test(rest[0].w)) out[out.length - 1].w = SHELL_VAR; rest.shift(); }
  // (1.53: a list that goes on behind it: `(Join-Path …), 'x'`)
  while (byValues(ctx) && rest[0] && out.length && (rest[0].w[0] === "," || out[out.length - 1].w.endsWith(","))) out[out.length - 1].w += rest.shift().w;
  return out.concat(rest);
}
function psGroupText(open, ctx, deep) {
  const t = groupText(open, ctx, deep);
  return (t === SHELL_VAR && byMore(ctx) && blocksIn(open, ctx)) || t; // (1.57)
}
function groupText(open, ctx, deep) {
  const all = psGroup(open), g = open.list[open.from];
  if (!all.length) return "";
  const items = byValues(ctx) ? groupItems(open, g, ctx) : "";
  if (items) return items;
  let end = open.from;
  for (; end < (open.to || open.list.length) && open.list[end].lex === open.lex && open.list[end].depth > open.depth && (end === open.from || !(open.list[end].low <= open.depth)); end++) if (open.list[end].pipeFrom || !shellWork(ctx, 1)) return SHELL_VAR;
  // (a list over several lines, each its own simple command: every element)
  if (!g.openParen && all.length > g.length && ((g.quoted || []).includes(0) || /^\$/.test(g[0] || ""))) return all.map((w) => wholeHere(w, ctx).replace(/^,|,$/g, "")).join(",");
  // (a ( … ) that starts with another one: the lexer starts at the innermost — then what stands after each)
  let parts = psParts(g, 0, ctx, deep), d = g.depth - 1;
  for (let j = open.from + 1; j < end && d > open.depth; j++) if (open.list[j].depth === d) { parts = psAfter([{ w: psWholeText(parts, ctx), q: true }], psParts(open.list[j], 0, ctx, deep), ctx); d--; }
  return psWholeText(parts, ctx);
}
// (1.53) What a ( … ) lists — a listing, whatever its filters and the member after it —, as a mark; SHELL_VAR: nothing read; "": it is none
const RE_PS_LIST = /^(?:get-childitem|gci|ls|dir)$/i, LISTS_DEEP = 8; // (one in another, at most: past it, too long where the command names the spec state)
function groupItems(open, g, ctx) {
  const segs = ctx.segsNow, now = ctx.listing || (ctx.listing = new Set()), level = g.brace || 0;
  if (!segs || !ctx.wholes || segs[g.idx] !== g || g.lex !== open.lex) return "";
  let last = null, fed = RE_PS_LIST.test(g[0] || "") || prints(g[0], ctx);
  for (let j = open.from; j < (open.to || segs.length) && segs[j].lex === open.lex && segs[j].depth > open.depth && (j === open.from || !(segs[j].low <= open.depth)) && shellWork(ctx, 1); j++) {
    if (segs[j].pipeFrom) fed = true;
    if ((segs[j].brace || 0) === level && (!last || segs[j].depth <= last.depth)) last = segs[j];
  }
  if (!fed || !last || now.has(g)) return "";
  if (now.size >= LISTS_DEEP) { ctx.wholes.reachOver = true; return SHELL_VAR; }
  now.add(g);
  try { return markOf(listedItems(last, "ps", ctx, level, open.depth), ctx); } finally { now.delete(g); }
}
// (1.53: and a text -f formats, a list -join joins, the path a file's own object is made of)
const RE_PS_PATH_CALL = /^\[(?:system\.)?io\.(?:path\]::combine|(?:file|directory)info\]::new)$/i, RE_PS_PATH_TYPE = /^\[(?:string|(?:system\.)?io\.(?:file|directory)info)\]/i;
function psWholeText(parts, ctx) {
  const f = parts[0], p = f && !f.q && !/^[$\d.,~\\/\u0001]/.test(f.w) && !(byMore(ctx) && f.w.startsWith(MARK)) && !gitAbs(fsPosix(f.w, ctx.win, ctx.wholes)) ? approvalProgram(f.w) : "", args = parts.slice(1).filter((x) => x.q || !/^-/.test(x.w)).map((x) => x.w);
  if (!f) return "";
  // (1.53: a text put together again and again from itself doubles: past the read limit, out of sight — and too long where the command names the spec state)
  const fits = (n) => !byValues(ctx) || n <= APPROVAL_COMMAND_MAX || !(ctx.wholes.reachOver = true);
  if (!fits(parts.reduce((n, x) => n + x.w.length + 1, 0))) return SHELL_VAR;
  if (byValues(ctx) && p === "new-object" && /^(?:system\.)?io\.(?:file|directory)info$/i.test(args[0] || "") && args.length === 2) return args[1];
  if (byValues(ctx) && p === "get-command" && args.length === 1) return args[0];
  if (byMore(ctx) && /^(?:get-command|gcm|get-alias|gal)$/.test(p) && args.length) return args.join(","); // (1.57)
  if (byMore(ctx) && p === "split-path" && args.length && !parts.some((x) => !x.q && /^-(?:l[a-z]*|[qnir][a-z]*)$/i.test(x.w))) { const its = parentItems(heldText(args[0], "ps", ctx), "ps", ctx); return its.length ? itemsText(its, ctx) : SHELL_VAR; } // (1.57)
  if (p) return p === "join-path" ? args.join("/") || SHELL_VAR : RE_HERE_COMMAND.test(f.w) && parts.length === 1 ? hereText(ctx) : RE_PRINTS_PATHS.test(p) && args.length ? args.join(",") : SHELL_VAR;
  if (byValues(ctx) && parts.length === 3 && !parts[1].q && /^-(?:f|join)$/i.test(parts[1].w)) { const each = parts[parts[1].w.length > 2 ? 0 : 2].w.split(",").map((x) => x.trim()), many = parts[1].w.length > 2 ? each.length * parts[2].w.length : (f.w.match(/\{\d/g) || []).length * Math.max(...each.map((x) => x.length)); if (!fits(many)) return SHELL_VAR; return parts[1].w.length > 2 ? each.join(parts[2].w) : f.w.replace(/\{(\d{1,3})\}/g, (m, n) => (each[n] === undefined ? m : each[n])); }
  if (byValues(ctx) && parts.length === 1 && RE_PS_PATH_TYPE.test(f.w)) return f.w.replace(RE_PS_PATH_TYPE, "");
  return parts.length % 2 && parts.every((x, i) => (i % 2 ? !x.q && x.w === "+" : true)) ? parts.filter((x, i) => !(i % 2)).map((x) => x.w).join("") : SHELL_VAR;
}
// A PowerShell assignment → [name, its operator, its value as text]; null: none. (`+=` on a text adds to it; on a list: an element more.)
function psWholeSet(words, list, ctx, next) {
  const m = /^(?:\[(?:[^[\]\s]|\[[^[\]\s]*\])*\])*(\$[A-Za-z_][\w:]*)(\+?=(?!=)|)([\s\S]*)$/.exec(list[0] ? list[0].w : ""), op = m && (m[2] || (m[3] ? "" : String(words[1] || "")));
  if (!m || !/^\+?=$/.test(op)) return null;
  const seg = Object.assign([], words), at = m[2] ? (m[3] ? 0 : 1) : 2, name = m[1].slice(1).replace(/^env:/i, "").toLowerCase(), lists = ctx.lists || (ctx.lists = new Set());
  if (m[2]) seg[0] = m[3];
  const array = !!words.openParen && /@$/.test(String(words[words.length - 1])), t = next && next.pipeFrom === words ? SHELL_VAR : psWholeText(psParts(seg, at, ctx, 0), ctx), v = byValues(ctx) && t === SHELL_VAR && !array ? psListed(words, at, m[3], ctx) : t, many = array || v.includes(",");
  if (op === "+=") return own(ctx.vars, name) && !lists.has(name) && !many ? [m[1], "=", ctx.vars[name] + v] : [m[1], op, v];
  if (many) lists.add(name); else lists.delete(name);
  return [m[1], op, v];
}
// (1.53) What the right side of an assignment lists (`$l = Get-ChildItem … | Where-Object { … }`), as a mark; SHELL_VAR: nothing read. The end of
// its pipeline: the last command a pipe feeds from here
function psListed(words, at, glued, ctx) {
  const segs = ctx.segsNow, had = segs && segs[words.idx];
  const now = ctx.listing || (ctx.listing = new Set()); // (an assignment being read: what its own right side names)
  if (!had || now.has(had) || !(had.openParen || prints(glued || had[at], ctx) || RE_PS_LISTS.test(glued || had[at] || "") || (/^\$/.test(had[at] || "") && segs[had.idx + 1] && segs[had.idx + 1].pipeFrom === had))) return SHELL_VAR;
  now.add(had);
  try { return psListedIn(words, at, glued, ctx, segs, had); } finally { now.delete(had); }
}
function psListedIn(words, at, glued, ctx, segs, had) {
  // (a ( … ) or @( … ): what is in it, and a member of each item behind it)
  if (had.openParen && had.length <= at + 1 && RE_PS_GROUP_HEAD.test(glued || had[at] || "")) {
    const first = segs[had.from], c = had.cont && had.cont[0], name = c && /^\.(?:PSChild)?Name$/i.test(c), up = c && byMore(ctx) ? upMember(c) : null;
    if (!first || (c && !name && !up && !/^\.(?:(?:Provider)?Path|FullName)$/i.test(c))) return SHELL_VAR;
    const l = listedItems(pipelineEnd(first, segs, ctx), "ps", ctx, first.brace || 0);
    if (up) return markOf(l.map(([t, o]) => [t, cutItem(o, [], up.n)]), ctx); // (1.57)
    return markOf(name ? l.map(([t, o]) => [t, { ...o, bare: true }]) : l, ctx);
  }
  const w = had.slice(at), shift = (o) => (o ? new Map([...o].filter(([i]) => i >= at).map(([i, v]) => [i - at, v])) : null), cut = Object.assign([], had), level = had.brace || 0;
  if (glued) w[0] = glued;
  cut.length = 0;
  cut.push(...w);
  Object.assign(cut, { raw: w.slice(), quoted: (had.quoted || []).filter((i) => i >= at).map((i) => i - at), subst: [], whole: shift(had.whole), outs: shift(had.outs) });
  const last = pipelineEnd(had, segs, ctx), fed = segs.slice(had.idx + 1, last.idx + 1).find((s) => s.pipeFrom === had);
  if (last === had) return markOf(listedItems(cut, "ps", ctx, level), ctx);
  if (!fed) return SHELL_VAR;
  fed.pipeFrom = cut;
  try { return markOf(listedItems(last, "ps", ctx, level), ctx); } finally { fed.pipeFrom = had; }
}
// The last command of the pipeline a PowerShell simple command starts
function pipelineEnd(first, segs, ctx) {
  const level = first.brace || 0;
  let last = first;
  for (let j = first.idx + 1; j < segs.length && shellWork(ctx, 1); j++) {
    const s = segs[j];
    if (s.lex !== first.lex || s.brace > level || s.depth > first.depth) continue;
    if (s.depth < first.depth || !s.pipeFrom || blockOwner(s.pipeFrom, level, segs) !== last) break;
    last = s;
  }
  return last;
}
// (1.57) Is the word one of the command's own functions, or a block it holds — what it prints is asked?
const prints = (w, ctx) => byMore(ctx) && !!ctx.fns && ctx.fns.has(String(w || "").toLowerCase());
const RE_PS_LISTS = /^\$?(?:get-childitem|gci|ls|dir|get-item|gi|resolve-path|rvpa|convert-path|git|rg|fd|find)$/i;
// A loop's values (shellTrack's hold): every one, for the word that names it — with the loops outside it put in. (Bash splits what a
// variable put in, never a word as it is written: `for f in *\ *`. 1.53: the end of `'dist',` in `'dist', 'src'` is no value.)
function holdWhole(key, list, add, mode, ctx) {
  const all = ctx.folds || (ctx.folds = Object.create(null)), each = [];
  for (const w of list) {
    const held = foldTexts(w.trim(), mode, ctx);
    if (held === null) { ctx.wholes.over = "texts"; return; }
    for (const h of held.length ? held : [w.trim()]) { const t = shellVarText(wholeHere(h, ctx), ctx.vars, ctx, true); for (const x of mode === "ps" ? t.split(",").filter((y) => !byValues(ctx) || y.trim() || !t.includes(",")) : w.includes("$") ? t.split(/\s+/) : [t]) each.push(x.trim()); }
  }
  ctx.setN = (ctx.setN || 0) + 1;
  if (add && all[key]) { for (const w of each) all[key].push(w); return; }
  all[key] = each;
  if (ctx.tested) delete ctx.tested[key];
  if (byValues(ctx) && !key.includes(":=")) { ctx.looped = true; (ctx.kin || (ctx.kin = Object.create(null)))[key] = [key + LOOPS + ctx.setN]; } // (1.53: noteChosen)
}
// A condition on a loop's item in the loop's body (`[ -f "$f" ]`, `case $d in`, `if ($_.Name -in …)`, cmd.exe's `if`), or on what a command
// in it gave: which of the items goes is out of sight from there on, so those a wildcard or a listing gave say nothing any more (foldTexts;
// `{}`: ctx.found) — names written out still do. A test that the item is there, or a folder, is none.
const RE_PS_TEST = /^-(?:not|is|isnot|[ic]?(?:eq|ne|in|notin|like|notlike|match|notmatch|contains|notcontains|gt|lt|ge|le))$/i;
const RE_PS_ITEM = /^\$[\w:]+(?:\.(?:PSIsContainer|Exists|FullName|Name|Path|PSPath))?$/i, RE_BASH_ITEM = /^(?:\$\{?\w+\}?|\{\})[\\/]*$/;
function noteTested(words, mode, ctx) {
  const was = ctx.cond, free = words.filter((w, i) => !(words.quoted || []).includes(i)), last = String(words[words.length - 1] || "");
  ctx.cond = mode === "ps" && words.openParen && /^(?:if|elseif|while|until|switch)$/i.test(last) ? last.toLowerCase() : null;
  if (!ctx.folds && !ctx.found) return;
  let part = words, test;
  if (mode === "ps") {
    const tp = approvalProgram(words[0] || "") === "test-path", args = words.slice(1).filter((w) => !/^-/.test(w));
    test = free.some((w) => RE_PS_TEST.test(w)) || /^!/.test(words[0] || "") || was === "switch" || (words.openParen && words.length === 1 && /^\$[\w:]+\.\w+(?:\.\w+)*$/.test(last) && !(byValues(ctx) && /\.(?:Delete|MoveTo)$/i.test(last))) || (was && words.length === 1 && !RE_PS_ITEM.test(words[0])) || (tp && (args.length !== 1 || !RE_PS_ITEM.test(args[0])));
    if (byValues(ctx) && was && words.openParen && words.length === 1 && /^(?:-not|!)$/.test(last)) ctx.cond = was;
  } else if (mode === "cmd") {
    const i = words.findIndex((w) => /^@?if$/i.test(w)), j = i < 0 ? -1 : cmdIfCommand(words, i);
    part = words.slice(i + 1, j < 0 ? words.length : j);
    test = i >= 0 && !(part.length === 2 && /^exist$/i.test(part[0]) && /^%%?(?:~[a-z]*)?[a-z][\\/.]*$/i.test(part[1]));
  } else {
    let i = 0, cond = false;
    for (; RE_BASH_GROUP_WORD.test(words[i]); i++) if (/^(?:if|elif|while|until|!)$/.test(words[i])) cond = true;
    const p = String(words[i] || ""), bracket = /^(?:\[\[?|test)$/.test(p), args = words.slice(i + 1).filter((w) => !/^\]\]?$/.test(w));
    test = (cond || bracket || p === "case" || /^(?:[ef]?grep|rg|diff|cmp|expr)$/.test(approvalProgram(p))) && !(bracket && (args.length === 1 || (args.length === 2 && /^-[adenrswx]$/.test(args[0]))) && RE_BASH_ITEM.test(args[args.length - 1]));
  }
  if (byValues(ctx)) { noteChosen(words, part, test, was, mode, ctx); return; } // (1.53)
  if (!test) return;
  if (ctx.found && part.some((w) => w.includes("{}"))) ctx.found = [];
  if (!ctx.folds) return;
  const names = new Set(part.flatMap((w) => (mode === "cmd" ? [...w.matchAll(/%%?(?:~[a-z]*)?([a-z])(?![\w%])/gi)].map((m) => "%" + m[1].toLowerCase()) : shellVarNames(w)))), any = (words.subst || []).length > 0 || (ctx.outs && [...names].some((n) => ctx.outs.has(n)));
  for (const k of Object.keys(ctx.folds)) if (k.startsWith(mode + ":") && (any || names.has(k.slice(mode.length + 1).replace(/^=/, "")))) (ctx.tested || (ctx.tested = Object.create(null)))[k] = true;
}
// A word with each value of the loop variables it names put in: [] where it names none, null past FOLD_TEXTS texts, or past what is left
const RE_ITEM_PATH = /\.(?:FullName|(?:Provider)?Path|PSPath|ToString\(\))/iy, RE_ITEM_NAME = /\.(?:PSChild|Base)?Name(?!\w)/iy;
function foldTexts(w, mode, ctx) {
  const parts = [];
  let at = 0;
  if (ctx.folds) for (const m of w.matchAll(mode === "cmd" ? /%%?(?:~[a-z]*)?([a-z])(?![\w%])|\$\{?([A-Za-z_]\w*)\}?/gi : RE_SHELL_VAR_REF)) {
    const n = String(m[1] || m[2] || m[3] || "").toLowerCase(), keys = mode === "cmd" && m[1] ? ["cmd:%" + n] : ["bash:" + n, "bash:=" + n, "ps:" + n, "ps:=" + n], k = n && keys.find((x) => own(ctx.folds, x));
    if (!k) continue;
    parts.push(w.slice(at, m.index), ctx.tested && ctx.tested[k] ? ctx.folds[k].filter((v) => !RE_SHELL_WILD.test(v)) : ctx.folds[k]);
    at = RE_ITEM_PATH.lastIndex = m.index + m[0].length;
    if (mode === "ps" && RE_ITEM_PATH.test(w)) at = RE_ITEM_PATH.lastIndex;
    else if (mode === "ps") { // (its name alone: the last of its path's)
      RE_ITEM_NAME.lastIndex = at;
      if (RE_ITEM_NAME.test(w)) { at = RE_ITEM_NAME.lastIndex; parts.push(parts.pop().map((v) => (v.includes(MARK) ? markOf((itemsIn(v, mode, ctx) || []).map((x) => [x.t, { ...x.l, pre: x.pre, post: x.post, bare: true }]), ctx) : trimSlashEnd(v).replace(/^[\s\S]*[\\/]/, "")))); }
    }
  }
  if (!parts.length) return [];
  let list = [""], long = w.length - at;
  for (const p of parts) {
    // (1.53: a value held and joined to itself again and again doubles: past the read limit, none)
    if (byValues(ctx) && (long += typeof p === "string" ? p.length : p.reduce((n, v) => Math.max(n, v.length), 0)) > APPROVAL_COMMAND_MAX) { ctx.wholes.reachOver = true; return []; }
    if (typeof p === "string") list = list.map((x) => x + p);
    else if (list.length * p.length > Math.min(FOLD_TEXTS, ctx.wholes.left)) return null;
    else list = list.flatMap((x) => p.map((v) => x + v));
  }
  if ((ctx.wholes.work -= list.length) < 0) return null; // (every word's values count, whoever reads them)
  return list.map((x) => x + w.slice(at));
}
// (1.53) The folders a cd to a loop's value goes to — `for d in .specs/*/; do cd "$d"; …` —, absolute, and those a cd goes to from there by a
// name (`cd ..`, `cd sub`); null: none, or one the text gives alone
function cdsTo(words, k, mode, ctx) {
  const t = words.slice(k + 1).find((w) => !/^-/.test(w)), held = t && /[$%]/.test(t) ? foldTexts(t, mode, ctx) : null, from = wholeAt(ctx), out = [];
  if (t && ctx.lost && ctx.cwds && !/[$%~]|^-$/.test(t) && !t.includes(SHELL_VAR) && !t.includes(MARK) && !gitAbs(fsPosix(t, ctx.win, ctx.wholes))) {
    for (const [c, l] of ctx.cwds) if (!isFiltered(l) && !l.find && !l.up && shellWork(ctx, c.length + t.length)) out.push([trimSlashEnd(fsJoin(c, t, ctx.win, ctx.wholes)), {}]);
    return out.length ? out : null;
  }
  // (a cd to what a listing gives, in no loop: `cd "$(ls -d .specs)"`)
  const given = t && !(held && held.length) ? shellVarText(t, ctx.vars, ctx) : "";
  for (const h of given.includes(MARK) ? [given] : held || []) for (const x of (h.includes(MARK) ? itemsIn(h, mode, ctx) || [] : [{ pre: "", t: h, l: {}, post: "" }])) {
    const item = byMore(ctx) && !!(x.l.find || x.l.up), d = shellVarText(x.pre + x.t + (item ? "" : x.post), ctx.vars, ctx), abs = gitAbs(fsPosix(d, ctx.win, ctx.wholes)); // (1.57: a folder find gives, or the one an item is in)
    if (!d || d.includes(SHELL_VAR) || d.includes(MARK) || d[0] === "~" || (x.l.find && !item) || x.l.any || (x.l.files && !x.l.up) || (!abs && from === SHELL_VAR) || out.length >= WHOLE_FOLDERS) continue;
    out.push([trimSlashEnd(abs ? d : fsJoin(from, d, ctx.win, ctx.wholes)), item ? { ...x.l, pre: "", post: x.post, typed: d } : x.l]);
  }
  return out.length ? out : null;
}
// Where a cd goes (shellTrackCd's, for this reading): home, the folder before (`cd -`), pushd's folders; a folder no text gives: lost, until
// an absolute one. What source and eval run is read (or runs a script of its own): the folder stays
// (1.58, review 3's verdict) where a Bash `cd` goes by what the text gave the shell: `cd -` to its OLDPWD — in the first reading the value the text
// gave it (no cd moves it there), in the whole reading the folder before (each cd moves it: oldpwdMoved, review 5), else none (a folder it does
// not know: git's reading refuses, what OLDPWD carries is asked about) —, and Bash 5.3 looks a name OLDPWD holds up in CDPATH as well —; a name with no `/`, `.`, `..` or `~` in front is looked for in its CDPATH's folders first (CDPATH's
// value as the shell gives it: a name's value put in, `~` a root), and where none has it, here
// (`CDPATH=.specs; cd alpha` is .specs/alpha; `CDPATH=/tmp; cd alpha`, with no /tmp/alpha, is ./alpha — the disk says which when it runs): read in one
// of those that is the state's — `.specs` / `.guardian` first from the project's root, from where the command stands (a path from a root: anywhere) —,
// else here, as before; which first, each reading in an order of its own (hereFirst: the whole reading's — here, else the LAST of the state's; the other
// reading the first), so that their union judges both where two are.
const RE_STATE_DIR = /[\\/]\.(?:specs|guardian)(?:[\\/]|$)/i, RE_ROOT_STATE = /^\.(?:specs|guardian)(?:\/|$)/i, RE_FROM_ROOT = /^(?:[\\/]|[A-Za-z]:)/;
// (a relative folder's text from the project's root, `.` and `..` gone through; "../": above it)
function rootText(p) { const out = []; for (const s of p.split(/[\\/]+/)) { if (!s || s === ".") continue; if (s !== "..") out.push(s); else if (out.length) out.pop(); else return "../"; } return out.join("/"); }
function cdLooked(dir, words, k, ctx, hereFirst) {
  if (dir === "-") { if (hereFirst || !own(ctx.vars, "oldpwd")) return dir; dir = shellVarText("$OLDPWD", ctx.vars, ctx); }
  if (!dir || /^(?:[\\/~]|\.\.?(?:[\\/]|$)|[A-Za-z]:)/.test(dir)) return dir;
  let cdpath = own(ctx.vars, "cdpath") ? shellVarText("$CDPATH", ctx.vars, ctx) : null;
  for (let j = 0; j < k; j++) { const a = /^CDPATH=([\s\S]*)$/.exec(String(words[j])); if (a) cdpath = shellVarText(a[1], ctx.vars, ctx); }
  if (cdpath === null) return dir;
  const here = ctx.cwd ? String(ctx.cwd).replace(/[\\/]+$/, "") + "/" : "", at = String(cdpath).split(":").map((e) => (/^(?:\.[\\/]*)?$/.test(e) ? dir : e.includes(SHELL_VAR) ? "/~" + e.split(SHELL_VAR).join("").replace(/[\\/]+$/, "") + "/" + dir : e.replace(/^~[^\\/]*(?=$|[\\/])/, "/$&").replace(/[\\/]+$/, "") + "/" + dir));
  const ours = (c) => { const f = RE_FROM_ROOT.test(c) ? c : here + c; return RE_FROM_ROOT.test(f) ? RE_STATE_DIR.test(f) : RE_ROOT_STATE.test(rootText(f)); };
  const state = at.filter(ours);
  return (hereFirst ? (ours(dir) ? dir : state[state.length - 1]) : state[0]) || dir;
}
// (review 5) a Bash cd, pushd or popd that MOVES sets OLDPWD to the folder it left — one that fails, never runs or sits in a function does not:
// two readings, each a world of its own, their union judging both. The first: no cd moves OLDPWD (the text's value stays: `OLDPWD=.specs;
// cd /nowhere; cd -` is .specs). This one, the whole: each cd moves it — to a folder no text here writes, so OLDPWD is the environment's again (`$OLDPWD`
// covers: a value marked out of sight covered less) and `cd -` goes to the folder before (`OLDPWD=src; cd .specs; cd ..; cd -` is .specs; `false && OLDPWD=/tmp` after it changes
// nothing). Review 4's first fix dropped the text's value in both, and went silent where 1.57 refused (`OLDPWD=.specs; cd /nowhere;
// rm -f "$OLDPWD/roadmap.json"`).
function oldpwdMoved(ctx, mode) { if (mode !== "bash") return; if (ctx.vars) delete ctx.vars.oldpwd; if (ctx.unseen) ctx.unseen.delete("oldpwd"); }
function wholeCd(words, k, p, mode, ctx) {
  const was = { cwd: ctx.cwd, lost: ctx.lost, cwds: ctx.cwds }, lose = () => { ctx.cwd = ""; ctx.lost = true; };
  const to = byValues(ctx) && /^(?:cd|chdir|pushd|sl|set-location|push-location)$/.test(p) ? cdsTo(words, k, mode, ctx) : null; // (1.53)
  if (/^(?:popd|pop-location)$/.test(p)) { const d = ctx.dirs && ctx.dirs.pop(); if (d) Object.assign(ctx, d); ctx.prev = was; oldpwdMoved(ctx, mode); return; }
  if (!/^(?:cd|chdir|pushd|sl|set-location|push-location)$/.test(p)) return;
  const ti = words.findIndex((w, i) => i > k && !/^-[A-Za-z]|^--$|^\/\/?d$/i.test(w));
  if (ti < 0 && mode !== "bash") return;
  if (/^pu/.test(p)) (ctx.dirs || (ctx.dirs = [])).push(was);
  ctx.cwds = to;
  const t = ti < 0 ? "~" : words[ti], odd = mode === "ps" && words.slice(k + 1).some((w) => /^-[A-Za-z]/.test(w) && !/^-(?:path|literalpath|lp|passthru)$/i.test(w));
  const dir0 = shellVarText(/^~(?=$|[\\/])/.test(t) ? homeOf(ctx) + t.slice(1) : t, ctx.vars, ctx), dir = mode === "bash" ? cdLooked(dir0, words, k, ctx, true) : dir0;
  oldpwdMoved(ctx, mode);
  if (dir === "-" && ctx.prev) Object.assign(ctx, ctx.prev);
  else if (!dir || dir === "-" || dir[0] === "~" || dir.includes(SHELL_VAR) || dir.includes(MARK) || (words.subst || []).includes(ti) || odd) lose();
  else if (gitAbs(fsPosix(dir, ctx.win, ctx.wholes))) { ctx.cwd = dir; ctx.lost = false; }
  else if (!ctx.lost) { const cwd = cdUnder(ctx, dir); if (shellBuilt(ctx, cwd.length)) ctx.cwd = cwd; else lose(); }
  ctx.prev = was;
}
// (1.57: one `..` past the root says as much as a thousand: `cd ..` ×4000 wrote — and read — a path that grew by each; from a drive's own
// folder, at that drive's root. The two readings before the third: as they were — and that one is asked where a drive is lost: climbed)
const RE_OF_ROOT = /^(?:[A-Za-z]:|[\\/])/;
function cdUnder(ctx, dir) {
  const cwd = cdJoin(ctx.cwd, dir);
  if (!byMore(ctx)) { if (RE_OF_ROOT.test(ctx.cwd) && !RE_OF_ROOT.test(cwd)) ctx.wholes.climbed = true; return cwd; }
  const up = /^(?:\.\.(?:\/|$))*/.exec(cwd)[0], most = 3 * ctx.wholes.from.split("/").length;
  if (ctx.cwd && gitAbs(fsPosix(ctx.cwd, ctx.win, ctx.wholes)) && !gitAbs(fsPosix(cwd, ctx.win, ctx.wholes))) return fsJoin(ctx.cwd, dir, ctx.win, ctx.wholes);
  return up.length > most ? up.slice(0, most) + cwd.slice(up.length) : cwd;
}
// (1.57: PowerShell's `rm`, `cp`, `mv` as the system's own programs: the third reading's)
const segOps = (words, raw, mode, ctx, next) => shellSegOps(words, raw, mode, next).filter((o) => !o.unix || byMore(ctx));
// The folders a simple command takes whole. (A variable before it, its value known: where that is the program run — `G=echo; $G rm …` —, none.)
function noteWhole(words, raw, mode, ctx, next) {
  const k = programAt(words, raw), m = mode === "ps" || mode === "cmd" ? mode : "bash", lv = words.brace || 0, all = byValues(ctx), listOf = (s, level) => (all ? listedItems(s, m, ctx, level) : listedWhole(s, m, ctx));
  if (k >= 0 && approvalProgram(words[k]) === "find") {
    const acts = byValues(ctx) ? [] : null;
    for (const [t, o] of findWhole(words, raw, k, m, ctx, false, acts)) takeWhole(t, o, m, ctx);
    if (acts) noteReach(acts.concat(segOps(words, raw, m, ctx).filter((o) => o.op === "write" && !o.cross)), m, ctx, lv); // (1.53)
    return;
  }
  // (a package manager's own `rm`, `remove`: a package of package.json's)
  if (RE_PACKAGE_RUN.test(words.slice(0, Math.max(k, 0)).map(approvalProgram).join(" "))) return;
  if (words.pipeFrom && words.slice(0, k + 1).some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w)))) ctx.found = listOf(words.pipeFrom, lv); // (its {}: an item it reads — 1.53: past its filters too)
  const up = m === "ps" && ctx.segsNow ? ctx.segsNow[words.idx - 1] : null, ops = segOps(words, raw, m, ctx, next && wholeWords(next, m, ctx)).concat(all ? otherOps(words, raw, m, ctx, up) : [], all && m === "ps" ? groupOps(words, ctx) : []); // (1.53)
  // (1.53: what an assignment runs, its file list over several lines — without the assignment the reader of the command joins them itself)
  const lines = all && m === "ps" && words.listNext && /^[[$]/.test(words[0] || "") ? psListWhole(words) : null;
  if (lines) ops.push(...segOps(lines, lines.raw, m, ctx).map((o) => (o.op === "git" ? { ...o, op: "replace", deep: true } : o)));
  const known = words.map((w, i) => { const v = i < k && /^\$\{?([A-Za-z_]\w*)\}?$/.exec(w), t = v && own(ctx.vars, v[1].toLowerCase()) ? ctx.vars[v[1].toLowerCase()].trim() : ""; return t && !t.includes(SHELL_VAR) ? t : w; });
  if (known.some((w, i) => w !== words[i]) && programAt(known, known) !== k) return;
  const flag = (w) => { const held = foldTexts(w, m, ctx); return !held || (held.length ? held : [w]).some((x) => { const t = shellVarText(x, ctx.vars, ctx); return t.includes(SHELL_VAR) || t.split(/\s+/).some((y) => RE_RM_DEEP.test(y)); }); };
  const take = (t, l, o) => { takeWhole(t, l, m, ctx); for (const n of o.below || []) takeWhole(t + "/" + SHELL_ANY + "/" + n, { except: o.except }, m, ctx); };
  if (all) noteReach(ops, m, ctx, lv); // (1.53)
  for (const o of ops) {
    if (o.deep === "var") o.deep = words.slice(k + 1).some((w) => RE_RM_VAR.test(w) && flag(w));
    if (o.op === "piped" && o.kind === "replace") { for (const [t, l] of listOf(o.producer, o.level !== undefined ? o.level : lv)) if (!l.bare && !l.files && !l.any && !l.up && (o.deep || l.find)) take((l.pre || "") + t + (l.post || ""), l.find && !o.deep ? { ...l, find: { ...l.find, files: true } } : l, o); }
    else if (o.op === "replace" || o.op === "whole") for (const t of new Set((o.takes || o.paths).flat())) if (o.deep || (ctx.found && itemIn(t))) take(t, o, o);
  }
}
// A path word's texts: with its loops' values, its variables, its braces and `~` put in — none for one no text gives; null past a bound (W.over)
// (parts, 1.58: those a name no text gives stands in)
function wholeTexts(t0, mode, ctx, parts) {
  const W = ctx.wholes, win = ctx.win, held = W.over ? null : foldTexts(String(t0), mode, ctx), out = [];
  if (held === null) { W.over = W.over || "texts"; return null; }
  for (const v0 of [String(t0), ...held]) {
    const v = shellVarText(wholeHere(v0, ctx), ctx.vars, ctx, true), alts = mode === "bash" ? braceExpand(v, 32, true) : [v];
    for (const a0 of alts.over ? alts.concat(braceAny(v, undefined, true)) : alts) {
      if (--W.left < 0 || !shellWork(ctx, ctx.cwd.length + 1)) { W.over = "texts"; return null; }
      const a = /^~(?=$|[\\/])/.test(a0) ? homeOf(ctx) + a0.slice(1) : win ? a0.replace(/^[\\/]{2}[?.][\\/](?=[A-Za-z]:)/, "") : a0;
      if (a && !a.includes(SHELL_VAR) && a[0] !== "~") out.push(a);
      else if (a && parts) parts.push(a);
    }
  }
  return out;
}
// One of those folders, as the command names it (t0): with its loops' values, its variables, its braces and `~` put in, from where the
// command runs. o — through: what is behind a link goes (a mirror's destination, a robocopy move's source); only / except: the names the
// operation's own filters take and leave; keeps, from, moves: the folders /xd
// leaves where they are, the source, a move; links: gone through where robocopy meets one; rules, shown, pre: rsync's; all: dot names too
function takeWhole(t0, o, mode, ctx) {
  const W = ctx.wholes, win = ctx.win, texts = wholeTexts(t0, mode, ctx), keeps = o.keeps && o.keeps.length ? o.keeps : null, F = o.find;
  // (robocopy's source: an extra folder it has too is gone through, not removed)
  const from = (keeps || o.shown) && o.from ? fsPosix(shellVarText(wholeHere(o.from, ctx), ctx.vars, ctx), win, W) : SHELL_VAR, src = from.includes(SHELL_VAR) || (ctx.lost && !gitAbs(from)) ? null : gitAbs(from) ? from : fsJoin(wholeAt(ctx), from, win, W);
  if (!texts) return;
  // (one rule list for every source of a command: its number in the key, never its text once a source)
  const names = keeps && keeps.map((n) => fsPosix(trimSlashEnd(n), win, W).toLowerCase()), except = o.except && o.except.length ? o.except : null;
  const idOf = (l) => { if (l && !W.lists.has(l)) W.lists.set(l, W.lists.size + 1); return l ? W.lists.get(l) : 0; };
  {
    for (const a of texts) {
      const its = itemsIn(a, mode, ctx); // (an item find or a listing hands this command)
      if (its) {
        const was = ctx.found;
        ctx.found = null;
        for (const { pre, t, l, post } of its) {
          const tail = post.split(/[\\/]+/).filter((n) => n && n !== ".");
          if (l.files || l.any || l.up || (l.cuts || []).includes(MAYBE) || /^[^\\/]/.test(post)) continue; // (1.53: files alone, a text its filters changed, an item a test may stop: noteReach's)
          if (l.find) takeWhole(pre + t, { ...l, find: { ...l.find, tail, files: !o.deep, px: pre ? t : null } }, mode, ctx); else if (o.deep && (pre || !l.bare) && !(tail.length && (l.cuts || []).length)) takeWhole(pre + t + post, tail.length ? { through: o.through } : l, mode, ctx);
        }
        ctx.found = was;
        continue;
      }
      if (a.includes(MARK)) continue;
      const x = !win ? a : (mode !== "bash" && /^[\\/](?![\\/])/.test(a) && /^[A-Za-z]:/.test(W.from) ? W.from.slice(0, 2) : "") + winPathTrim(a), abs = gitAbs(fsPosix(x, win, W)), dots = /^\.{1,2}(?:[\\/]+\.{1,2})*[\\/]*$/.test(x);
      // (after a cd to a folder no text gives: the folder it runs in, or one above it, may be the project's — any other name is another's)
      if (ctx.lost && !abs) { if (dots && F) W.lost.push({ find: F, px: F.px || a, x }); else if (dots) W.dots = true; continue; }
      const g = abs ? fsPosix(x, win, W) : !W.more || !ctx.cwd || gitAbs(fsPosix(ctx.cwd, win, W)) ? fsJoin(wholeAt(ctx), x, win, W) : fsJoin(W.from, ctx.cwd + "/" + x, win, W), j = g.lastIndexOf("/"), wild = RE_SHELL_WILD.test(x), fixed = wild ? wildFolder(g, x) : g;
      const through = !!o.through || dots || /[\\/]\.?$/.test(a), more = o.only || (o.except && o.except.length) || keeps || o.rules || o.links || o.all || (o.cuts && o.cuts.length);
      const e = { g, x, wild, through, fixed, rest: wild ? g.slice(trimSlashEnd(fixed).length + 1) : "", up: g.slice(0, j) || "/", last: g.slice(j + 1), dot: wild && ((mode !== "bash" && !o.unix) || !!o.all || W.dotted || /^[.[]/.test(g.slice(j + 1))) };
      if (o.cuts && o.cuts.length) Object.assign(e, { cuts: o.cuts, typed: a, bare: !!o.bare }); // (1.53)
      if (F) { Object.assign(e, { find: F, px: F.px || a }); W.folders.set(g + "\n" + JSON.stringify([e.px, F.f.id, F.act, F.files, F.tail, idOf(e.cuts)]), e); continue; }
      if (more) Object.assign(e, { only: o.only || null, except, rules: o.rules && o.rules.length ? o.rules : null, shown: o.shown || null, pre: o.pre, links: !!o.links, moves: !!o.moves, src, keeps: names });
      W.folders.set(g + "\n" + through + (more ? JSON.stringify([idOf(e.only), idOf(e.except), idOf(e.keeps), idOf(e.rules), idOf(e.shown), e.pre, e.links, e.moves, e.src, e.dot, idOf(e.cuts), e.bare]) : ""), e);
    }
  }
}
// May a name be one a wildcard takes (`*`, `?`; a `[set]`: any one character)? Case folded, a leading dot too: a superset of each shell's
const setsAsAny = (p) => { const n = p.lastIndexOf("]") + 1; return p.slice(0, n).replace(/\[[^\]]*\]/g, "?") + p.slice(n); }; // (each set any character; no `[` read past the last `]`)
const nameTakes = (p0, s0) => { const p = p0.toLowerCase(), s = s0.toLowerCase(); return p === s || globRun([...setsAsAny(p)], [...s], "*", (x, y) => x === "?" || x === y); };
// …and does it surely (a name left out by it stays: a `[set]` says nothing sure)
const nameKeeps = (p, s) => !p.includes("[") && nameTakes(p, s);
// (one pass, back to the last star alone: no regex)
function globRun(P, S, star, same) {
  let p = 0, s = 0, back = -1, from = 0;
  while (s < S.length) {
    if (p < P.length && P[p] === star) { back = p++; from = s; } else if (p < P.length && same(P[p], S[s])) { p++; s++; } else if (back >= 0) { p = back + 1; s = ++from; } else return false;
  }
  while (p < P.length && P[p] === star) p++;
  return p === P.length;
}
// The folder before a wildcard path's first name with one (g: the path x resolved): x's own names counted from it — a folder above may have
// a bracket in its name —, g's where a `..` follows it.
function wildFolder(g, x) {
  const tail = x.slice(dirPart(x.slice(0, x.search(/[*?[\u0002]/))).length).split(/[\\/]+/).filter((n) => n && n !== "."), G = g.split("/");
  const d = tail.includes("..") ? trimSlashEnd(dirPart(g.slice(0, g.search(/[*?[\u0002]/)))) : G.slice(0, Math.max(G.length - tail.length, 1)).join("/");
  return d.includes("/") ? d : d + "/"; // (a root: "/", "C:/")
}
// A segment that is a member of what a ( … ) before it gives (`( … ).FullName`) — 1.57: a string in quotes is none (`if (…) { '.specs' }`), but the name of such a member
const isMember = (s, ctx) => (!byMore(ctx) ? s.length === 1 && /^\.[A-Za-z]\w*$/.test(s[0]) : s.length === 1 && /^\.(?:[A-Za-z]\w*|(?:(?:Directory|Parent)\.)+(?:FullName|Directory|Parent))$/i.test(s[0]) && (!(s.quoted || []).includes(0) || /^\.(?:(?:PSChild)?Name|(?:Provider)?Path|(?:(?:Directory|Parent)\.)*(?:FullName|Directory|Parent)|DirectoryName|PSParentPath)$/i.test(s[0])));
// What a command prints, handed on to one that takes folders whole: the folder it runs in, the paths it is given (echo, Get-Item, …), the
// items a listing lists, what find finds. Any other command's output is out of sight: nothing. → [text, the listing's filters] each
const RE_PS_KEYWORD = /^(?:foreach|for|if|elseif|while|until|switch|return|in)$/i;
const RE_LISTING = /^(?:get-childitem|gci|ls|dir)$/, RE_STATE_FILE = /(?:^|[\\/])(?:roadmap\.json|\.state\.json|observed\.jsonl|guardian\.cjs|baseline\.json)$/i;
const RE_PRINTS_PATHS = /^(?:echo|printf|print|write-output|write|get-item|gi|resolve-path|rvpa|convert-path|realpath|readlink)$/;
// (1.53) files: a listing of files alone too, marked so (listedItems)
function listedWhole(seg0, mode, ctx, alone, files) {
  // (PowerShell: the last thing in a ( … ) before the pipe — a method's arguments say nothing, a command's belong to it)
  const up = mode === "ps" && !alone && ctx.segsNow ? ctx.segsNow[seg0.idx - 1] : null;
  // (… and a member of what a ( … ) gives: a path's own, else out of sight)
  if (up && up.lex === seg0.lex && up.depth > seg0.depth && isMember(seg0, ctx)) return /^\.(?:(?:Provider)?Path|FullName)$/i.test(seg0[0]) ? listedWhole(up, mode, ctx, false, files) : [];
  if (up && up.openParen && up.lex === seg0.lex && up.depth < seg0.depth) {
    const w = String(up[up.length - 1] || ""), i = programAt(up, up.raw || up), c = i >= 0 && !(up.quoted || []).includes(i) && !/^[$@.\d,-]/.test(up[i]) && !(byValues(ctx) && (up[i][0] === "=" || RE_PS_KEYWORD.test(up[i]))) ? approvalProgram(up[i]) : "";
    if (/[.:]\w+$/.test(w) && /^[$.[]/.test(w)) return [];
    if (c) return listedWhole(up, mode, ctx, false, files);
  }
  const seg = mode === "ps" ? psListWhole(seg0) : seg0, words = wholeWords(seg, mode, ctx), raw = words.raw, k = programAt(words, raw), prog = k >= 0 ? approvalProgram(words[k]) : "", args = words.slice(k + 1);
  const plain = (l, o = {}) => [...new Set(l)].map((t) => [t, o]);
  if (k >= 0 && RE_HERE_COMMAND.test(seg.slice(k).join(" "))) return plain([wholeAt(ctx)]);
  if (prog === "find") return findWhole(words, raw, k, mode, ctx, true);
  // (a package manager's own `ls`: its output is no listing of this folder)
  if (words.slice(0, Math.max(k, 0)).some((w) => /^(?:npm|npx|pnpm|pnpx|yarn|bun|bunx|deno)$/.test(approvalProgram(w)))) return [];
  const listing = RE_LISTING.test(prog), all = { all: args.some((w) => /^(?:-[A-Za-z0-9]*a[A-Za-z0-9]*|--all|--almost-all)$/i.test(w)) };
  // (PowerShell: a literal, a variable, a list of them, by themselves — what a command, or a { … } of the pipeline's, gives is out of sight)
  if (!listing && !RE_PRINTS_PATHS.test(prog)) { const t = mode === "ps" ? psWholeText(psParts(seg0, 0, ctx, 0), ctx) : SHELL_VAR; return plain(t.includes(SHELL_VAR) ? [] : t.split(",").map((x) => x.trim()).filter(Boolean)); }
  const given = args.filter((w) => !/^-/.test(w));
  // (ls given a folder prints the bare names in it: a text that puts them somewhere takes any name there — `x/{}` —, the names alone are no path)
  if (mode !== "ps") return !listing || args.some((w) => /^(?:-[A-Za-z0-9]*d[A-Za-z0-9]*|--directory)$/.test(w)) ? plain(given) : !given.length ? plain(["*"], all) : plain(given.filter((w) => RE_SHELL_WILD.test(w))).concat(given.some((w) => !RE_SHELL_WILD.test(w)) ? [["*", { bare: true, ...all }]] : []);
  const l = psLists(words, raw, k) || { words }, { named, pos } = psParams(l.words, k + 1), list = (t) => String(t).split(",").map((x) => x.trim()).filter(Boolean);
  // (a switch of the listing's own takes no value: the word after it stands by position)
  for (const [n, v] of Object.entries(named)) if (v.i !== undefined && (/^(?:file|a[fdhrs])$/.test(n) || (n.length > 1 && ["directory", "hidden", "readonly", "system", "name"].some((x) => x.startsWith(n))))) { pos.push(v.i); named[n] = { sw: true }; }
  pos.sort((a, b) => a - b);
  const get = (...names) => Object.entries(named).filter(([n]) => names.some((x) => x === n || ((n.length >= 2 || x === "include") && x.startsWith(n)))).flatMap(([, v]) => (v.i !== undefined ? list(l.words[v.i]) : v.text !== undefined ? list(v.text) : []));
  const paths = get("path", "literalpath", "lp", "pspath").concat(pos.length ? list(l.words[pos[0]]) : []);
  if (!listing) return plain(paths.concat(pos.slice(1).flatMap((i) => list(l.words[i]))));
  const fileOnly = Object.keys(named).some((n) => n === "file" || n === "af");
  if (fileOnly && !files) return []; // (files alone)
  const names = get("filter", "include").concat(pos.length > 1 ? list(l.words[pos[1]]) : []), deep = Object.keys(named).some((n) => "recurse".startsWith(n) || "depth".startsWith(n));
  // (a wildcard, or a file's name, with -Recurse: that name at any depth below its folder; a folder the wildcard takes: what is in it)
  const at = (d) => (!byValues(ctx) || !deep || !(RE_SHELL_WILD.test(d) || RE_STATE_FILE.test(d)) ? [] : [(trimSlashEnd(dirPart(d)) || (dirPart(d) ? "/" : ".")) + "/" + SHELL_ANY + "/" + d.slice(dirPart(d).length)].concat(RE_SHELL_WILD.test(d) ? [d + "/" + SHELL_ANY + "/*"] : []));
  const out = (paths.length ? paths : ["."]).flatMap((d) => (RE_SHELL_WILD.test(d) ? [d] : []).concat(names.length ? [] : at(d), (names.length ? names : RE_SHELL_WILD.test(d) ? [] : ["*"]).flatMap((n) => (deep ? [d + "/" + n, d + "/" + SHELL_ANY + "/" + n] : [d + "/" + n]))));
  return plain(out, { except: get("exclude"), only: names.length ? names : null, ...(fileOnly ? { files: true } : {}), ...(files && Object.keys(named).some((n) => n === "ad" || (n.length > 1 && "directory".startsWith(n))) ? { dirs: true } : {}) });
}
// find's expression as find reads it, from words[i] → { expr, max, min, depth }; null: nested past FIND_DEPTH. A node: ["and" | "or" |
// "list", nodes], ["not", node], ["name" | "path", pattern, case folded], ["type", letters], ["regex", globs that take what it does — null: not read], ["empty"], ["prune"], ["do", what it does —
// an -exec by its place —], ["is", 0 | 1 | 2] (no, maybe — a test this reading does not know —, yes). execs: each -exec's own command.
const FIND_DEPTH = 64;
// (1.57) more: what a -printf this reads prints is told by its place in prints — the third reading's; any other, and the two before it: the path
const RE_PRINTF = /^%([hpf])((?:[^%\\]|\\[^n0])*)(?:\\n|\\0+)*\n?$/;
function findExpr(words, i, more) {
  const f = { expr: null, max: Infinity, min: 0, depth: false, execs: [], prints: [] }, stop = /^(?:-o|-or|,|\))$/;
  let at = i, acts = false, deep = false, ext = false;
  const num = (v, d) => (/^\d+$/.test(v || "") ? Number(v) : d);
  const all = (d, kind, sep, part) => { const l = [part(d)]; while (at < words.length && sep.test(words[at])) { at++; l.push(part(d)); } return [kind, l]; };
  const and = (d) => { const l = []; while (at < words.length && !stop.test(words[at])) if (/^-(?:a|and)$/.test(words[at])) at++; else l.push(prim(d)); return ["and", l]; };
  const list = (d) => all(d, "list", /^,$/, (x) => all(x, "or", /^-(?:o|or)$/, and));
  const prim = (d) => {
    const w = words[at++], t = /^-(i?)(name|path|wholename)$/.exec(w);
    if (d > FIND_DEPTH) { deep = true; at = words.length; return ["is", 1]; }
    if (w === "(") { const e = list(d + 1); if (words[at] === ")") at++; return e; }
    if (w === "!" || w === "-not") return at < words.length ? ["not", prim(d + 1)] : ["is", 1];
    if (t) return [t[2] === "name" ? "name" : "path", words[at++] || "", !!t[1]];
    if (w === "-type" || w === "-xtype") return ["type", words[at++] || ""];
    if (w === "-empty" || w === "-prune") return [w.slice(1)];
    if (w === "-maxdepth") { f.max = num(words[at++], Infinity); return ["is", 2]; }
    if (w === "-mindepth") { f.min = num(words[at++], 0); return ["is", 2]; }
    if (w === "-delete") { acts = f.depth = f.deletes = true; return ["do", "delete"]; }
    if (/^-(?:exec|ok)(?:dir)?$/.test(w)) {
      const from = at;
      while (at < words.length && words[at] !== ";" && !(words[at] === "+" && words[at - 1] === "{}")) at++;
      acts = true;
      f.execs.push([from, at++]);
      return ["do", f.execs.length - 1];
    }
    if (/^-(?:print0?|ls|fls|fprint0?|printf|fprintf)$/.test(w)) { acts = true; if (more && w === "-printf" && RE_PRINTF.test(words[at] || "")) { f.prints.push(words[at++]); return ["do", "printf" + (f.prints.length - 1)]; } at += /^-(?:fls|fprint0?|printf)$/.test(w) ? 1 : w === "-fprintf" ? 2 : 0; return /^-print/.test(w) ? ["do", "print"] : ["is", 2]; }
    if (/^-(?:depth|d)$/.test(w)) { f.depth = true; return ["is", 2]; }
    if (/^-(?:true|noleaf|mount|xdev|follow|daystart|warn|nowarn)$/.test(w)) return ["is", 2];
    if (w === "-false") return ["is", 0];
    if (w === "-regextype") ext = true;
    if (/^-i?regex$/.test(w)) return ["regex", regexGlobs(words[at++] || "", ext)];
    if (RE_FIND_VALUE.test(w) || /^-i?lname$/.test(w)) at++;
    return ["is", 1];
  };
  const l = [];
  while (at < words.length) { l.push(list(0)); if (at < words.length) at++; } // (a ")" that closes nothing)
  f.expr = acts ? ["list", l] : ["and", [["list", l.length ? l : [["is", 2]]], ["do", "print"]]];
  return deep ? null : f;
}
// A `-regex` of find as globs that take at least what it does (`*`: any text); null: past REGEX_GLOBS of them, or what this does not read.
// ext: a -regextype was given (groups and `|` with no backslash)
const REGEX_GLOBS = 64;
function regexGlobs(re, ext) {
  const T = re.match(/\\[\s\S]|\[\^?\]?[^\]]*\]|[\s\S]/g) || [], open = ext ? "(" : "\\(", shut = ext ? ")" : "\\)", or = ext ? "|" : "\\|";
  let i = 0, bad = false;
  const alts = (d) => {
    const all = [];
    let cur = [""];
    for (; i < T.length && !(d && T[i] === shut); i++) {
      const t = T[i];
      if (t === or) { all.push(...cur); cur = [""]; continue; }
      let one;
      if (t === open) { i++; one = d > 8 ? ["*"] : alts(d + 1); } else if (t === "^" || t === "$") continue; else one = [t === "." || t[0] === "[" && t.length > 1 ? "?" : t.length === 1 ? t : /^\\[.\\/*+?()[\]{}|^$-]$/.test(t) ? t[1] : "*"];
      if (/^(?:[*+?{]|\\[+?{])$/.test(T[i + 1] || "")) { if (/\{$/.test(T[i + 1])) bad = true; i++; one = ["*"]; }
      if (cur.length * one.length > REGEX_GLOBS) { bad = true; return ["*"]; }
      cur = cur.flatMap((x) => one.map((y) => x + y));
    }
    return all.concat(cur);
  };
  const out = alts(0);
  return bad || out.length > REGEX_GLOBS ? null : out;
}
// Does find hand the action act (an -exec's place, a list of them, "delete", "print") a folder on the way from its start down to the
// project's .specs/ (below: the names there), or a file in it? px: the start as it prints it. A folder it may hand on counts; a file, only
// where every test says so (its age and its size are out of sight). bounded: what is left of the decision's work; past it, yes.
function findReaches(e, below, px, W) {
  const { f, act, files, tail: after } = e.find, test = findTest(e.find, W);
  for (const tail of [["roadmap.json"], ["_", ".state.json"]]) {
    const names = below.concat(tail);
    let p = px;
    for (let d = 0; d <= names.length && d <= f.max; d++) {
      if (d) p += (p.endsWith("/") ? "" : "/") + names[d - 1];
      if (d < f.min) continue;
      const file = d === names.length, at = { p, name: d ? names[d - 1] : trimSlashEnd(px).replace(/^[\s\S]*\//, "") || "/", file, hit: 0, prune: false };
      test(at);
      if (W.steps < 0) return true;
      // (rm and mv refuse `.` and `..`; a delete of a folder that holds something fails: its files went before it)
      const rest = names.slice(d), takes = file ? !after.length : act !== "delete" && !files && after.length <= rest.length && after.every((n, j) => nameTakes(n, rest[j])) && (after.length || d || !/(?:^|\/)\.{1,2}\/*$/.test(px));
      if (at.hit >= (file ? 2 : 1) && takes && cutsSay(e.cuts, p, at.name, file) === 2) return true;
      if (at.prune && !f.depth) break;
    }
  }
  return false;
}
// (1.53) Do the filters a listing's items go through let this one go on? 2 surely, 1 the text does not say, 0 no
const cutsSay = (cuts, printed, name, file, full = printed) => (cuts || []).reduce((v, c) => Math.min(v, c({ printed, name, full, file })), 2);
// (1.53) …and of the one name below its start: 2 surely, 1 maybe, 0 no, and the text it prints (shell-reach.js itemSays)
function findRun(find, below, px, file, W) {
  const { f } = find, test = findTest(find, W);
  let p = px;
  for (let d = 0; d <= below.length && d <= f.max; d++) {
    if (d) p += (p.endsWith("/") ? "" : "/") + below[d - 1];
    if (d < f.min) continue;
    const end = d === below.length, at = { p, name: d ? below[d - 1] : trimSlashEnd(px).replace(/^[\s\S]*\//, "") || "/", file: end && file, hit: 0, prune: false };
    test(at);
    if (end || W.steps < 0) return { say: W.steps < 0 ? 1 : at.hit, printed: p };
    if (at.prune && !f.depth) break;
  }
  return { say: 0, printed: p };
}
// The expression as a test of one path — at: { p (as find prints it), name, file } —, which says what it hands its action (at.hit) and prunes
function findTest({ f, act }, W) {
  const is = (x) => (Array.isArray(act) ? act.includes(x) : act === x);
  // (a name a variable no text gives takes none, as a folder it names is not judged)
  const glob = (pat, s, fold) => (/[\\$%]/.test(pat) ? 1 : !nameTakes(pat, s) ? 0 : !pat.includes("[") && (fold || globRun([...pat], [...s], "*", (x, y) => x === "?" || x === y)) ? 2 : 1);
  const run = (n, at, reach) => {
    if (--W.steps < 0) return 1;
    const [kind, a, b] = n;
    if (kind === "and") { let v = 2; for (const c of a) { v = Math.min(v, run(c, at, Math.min(reach, v))); if (!v) return 0; } return v; }
    if (kind === "or") { let v = 0; for (const c of a) { v = Math.max(v, run(c, at, v ? 1 : reach)); if (v === 2) return 2; } return v; }
    if (kind === "list") { let v = 2; for (const c of a) v = run(c, at, reach); return v; }
    if (kind === "not") return 2 - run(a, at, reach);
    if (kind === "is") return a;
    if (kind === "name") return glob(a, at.name, b);
    if (kind === "path") return glob(a, at.p, b);
    if (kind === "regex") return !a || a.some((g) => nameTakes(g, at.p)) ? 1 : 0;
    if (kind === "type") return /[$%\u0001]/.test(a) ? 1 : a.split(",").includes(at.file ? "f" : "d") ? 2 : 0;
    if (kind === "empty") return 0;
    if (kind === "prune") { if (reach === 2) at.prune = true; return 2; }
    if (is(a)) at.hit = Math.max(at.hit, reach);
    return typeof a === "number" ? 1 : 2; // (an -exec is a test too: its command's own verdict)
  };
  return (at) => run(f.expr, at, 2);
}
// What find hands on that takes folders whole: its own delete, an -exec's remover or mover — {} and the folders of a name in it, or a path
// of its own —, a shell's script (its {}: read where the script is, ctx.found); pipe: what it prints. → [text, options] each. Read once for
// every value of the loops its words name, the variables known put in.
// (1.53) acts: what each of those does to what it is handed, files too — for noteReach
function findWhole(words, raw, k, mode, ctx, pipe, acts) {
  const out = [], found = [], args = words.slice(k + 1), held = args.some((w) => /[$%]/.test(w)) ? foldTexts(args.join("\u0000"), mode, ctx) : [];
  if (held === null) { ctx.wholes.over = "texts"; return out; }
  for (const t of held.length ? held : [null]) {
    const l = (t === null ? args : t.split("\u0000")).map((w) => (/[$%]/.test(w) ? shellVarText(w, ctx.vars, ctx, true) : w));
    if (!shellWork(ctx, l.length)) break;
    findOne(l, l.map((w, i) => (w === args[i] ? raw[k + 1 + i] : w)), mode, ctx, pipe, out, found, acts);
  }
  if (!pipe) ctx.found = found;
  return out;
}
function findOne(words, raw, mode, ctx, pipe, out, found, acts) {
  const starts = [], W = ctx.wholes;
  let i = 0;
  while (i < words.length && /^-(?:[HLP]|D|O\d*)$/.test(words[i])) i += words[i] === "-D" ? 2 : 1;
  for (; i < words.length && !/^[-(!,)]/.test(words[i]); i++) starts.push(words[i]);
  const f = findExpr(words, i, byMore(ctx));
  if (!f) { W.over = "texts"; return; }
  f.id = W.finds = (W.finds || 0) + 1;
  const hand = (act, o, pre = "", to = out) => { for (const s of starts.length ? starts : ["."]) { if (--W.left < 0) { W.over = "texts"; return; } to.push([pre + s, { through: true, find: { f, act, files: false, tail: [], px: pre ? s : null, ...o } }]); } };
  if (pipe) { hand("print"); if (byMore(ctx)) findPrints(f, words, raw, starts, out); return; }
  const to = (op, deep, act, pre, post) => { if (acts) acts.push({ op: "items", kind: op, deep, items: (starts.length ? starts : ["."]).map((s) => [s, { find: { f, act }, pre, post }]) }); };
  // (1.53: only with a delete of its own — a search that removes nothing names no folder to look for projects in)
  if (f.deletes) { hand("delete"); to("replace", false, "delete", "", ""); }
  const shells = [];
  for (const [n, [a, b]] of f.execs.entries()) {
    const sub = words.slice(a, b), sk = programAt(sub, raw.slice(a, b)), sp = sk >= 0 ? approvalProgram(sub[sk]) : "";
    if (APPROVAL_SHELLS.has(sp)) { shells.push(n); continue; }
    for (const o of segOps(sub, raw.slice(a, b), mode, ctx).concat(byValues(ctx) ? otherOps(sub, raw.slice(a, b), mode, ctx, null) : [])) {
      if (acts && !o.cross && !o.produced && /^(?:write|replace|into|link)$/.test(o.op)) { // (1.53)
        const its = o.op === "write" || o.op === "replace" ? o.paths.flat().map((t) => itemIn(t)) : [];
        for (const at of its) if (at) { to(o.op, o.deep, n, at.pre, at.post); for (const t of climbs(starts, f, at)) { acts.push({ op: o.op, deep: o.deep, paths: [[t, t]] }); if (o.deep && o.op === "replace") out.push([t, o]); } }
        if (!its.some(Boolean)) acts.push(o);
      }
      if (o.op !== "replace") continue;
      for (const t of new Set(o.paths.flat())) { const at = itemIn(t); if (at) hand(n, { files: !o.deep, tail: at.tail }, at.pre); else if (o.deep) out.push([t, o]); }
    }
  }
  if (shells.length) hand(shells, {}, "", found);
}
// (1.58) `{}/../.specs`: an item with a climb behind it → the paths it may be: from each start, and from as many folders below it as the climb takes back
function climbs(starts, f, at) {
  const n = Math.min(8, at.post.split(/[\\/]+/).filter((x) => x === "..").length), out = [];
  if (n) for (const s of starts.length ? starts : ["."]) for (let d = Math.max(0, f.min); d <= n + 1 && d <= f.max; d++) out.push(at.pre + s + (d > n ? "/" + SHELL_ANY : "") + "/*".repeat(d) + at.post);
  return out;
}
// (1.57) What find prints by other ways than its own -print: -printf's `%h` (the folder of what it finds), `%p`, `%f`; an -exec'd dirname, basename, echo
function findPrints(f, words, raw, starts, out) {
  const give = (act, l) => { for (const s of starts.length ? starts : ["."]) out.push([s, { through: true, find: { f, act, files: false, tail: [], px: null }, ...l }]); };
  for (const [n, t] of f.prints.entries()) { const m = RE_PRINTF.exec(t); give("printf" + n, { ...(m[1] === "h" ? { up: 1 } : m[1] === "f" ? { bare: true } : {}), ...(m[2] ? { post: m[2] } : {}) }); }
  for (const [n, [a, b]] of f.execs.entries()) {
    const sub = words.slice(a, b), k = programAt(sub, raw.slice(a, b)), p = k >= 0 ? approvalProgram(sub[k]) : "", item = sub.slice(k + 1).find((w) => itemIn(w));
    if (item && /^(?:dirname|basename|echo|printf|realpath|readlink|ls)$/.test(p)) give(n, { ...(p === "dirname" ? { up: 1 } : p === "basename" ? { bare: true } : {}) });
  }
}
// A text that names the item a command is handed (`{}`, `{}/node_modules`, `./{}`) → what stands before it, after it, the names after it;
// null: another text
function itemIn(t) {
  const m = /^([^{}]*)\{\}(?=$|[\\/])/.exec(t), post = m ? t.slice(m[0].length) : "";
  return m && { pre: m[1], post, tail: post.split(/[\\/]+/).filter((n) => n && n !== ".") };
}
// What rsync takes whole — run for real: a delete (with -r, -a or -d; never a dry run) empties the folder it mirrors: the destination, or the
// one of the source's own name in it where the source ends in no separator (-R: of the source's whole path); --remove-source-files, the
// source. Its rules may keep the project's state there (rules; pre: that folder as the rules name it; shown: what of its source, from, it sends).
function rsyncWhole(words, k, srcs, dest, mode) {
  const args = words.slice(k + 1), has = (long, short) => args.some((w) => long.test(w) || (short && short.test(w)));
  const del = has(/^--del(?!ay|ete-missing)/), gone = has(/^--remove-source-files$/), some = has(/[$%]/);
  if ((!del && !gone) || has(/^--(?:dry-run|list-only)$/, /^-[^-efBTM@]*n/) || !(some || has(/^--(?:recursive|archive|dirs)$/, /^-[^-efBTM@]*[rad]/))) return [];
  const rel = has(/^--relative$/, /^-[^-efBTM@]*R/), whole = (s) => /(?:^|[\\/:])\.{0,2}$|[$%\u0001][^\\/]*$/.test(s);
  const name = (s) => (whole(s) ? "" : rel ? s.replace(/^[\s\S]*\/\.\//, "") : s.slice(Math.max(dirPart(s).length, s.lastIndexOf(":") + 1)));
  const op = (t, s, more) => ({ op: "whole", paths: [], takes: [t], deep: true, through: true, pre: name(s).split(/[\\/]+/).filter((n) => n && n !== "."), ...more }), shown = rsyncRules(words, k, mode, false);
  const rules = del ? rsyncRules(words, k, mode, true) : [];
  return (del ? srcs.map((s) => op(name(s) ? dest + "/" + name(s) : dest, s, { rules, shown, from: s })) : []).concat(gone ? srcs.map((s) => op(s, s, { rules: shown })) : []);
}
// rsync's filter rules, in their order: [keeps, pattern] — what it deletes (del) is kept by an exclude or a protect, what it removes at the
// source by an exclude; an include lets go; a rule not read (a file of rules, a modifier): anything may be let go from there on
function rsyncRules(words, k, mode, del) {
  const quoted = new Set(words.quoted || []), all = words.includes("--delete-excluded"), out = [];
  for (let i = k + 1; i < words.length; i++) {
    const m = /^(--exclude|--include|--filter|-f|--include-from|--exclude-from|--files-from)(?:=([\s\S]*))?$/.exec(words[i]) || /^(-f)([\s\S]+)$/.exec(words[i]);
    if (!m) continue;
    const at = m[2] === undefined ? ++i : i, text = m[2] === undefined ? words[i] || "" : m[2];
    for (const v of mode === "bash" && !quoted.has(at) ? braceExpand(text) : [text]) {
      const r = m[1] === "--exclude" ? ["", "-", v] : m[1] === "--include" ? ["", "+", v] : /^(?:--filter|-f)$/.test(m[1]) ? /^([-+PRHS]|exclude|include|protect|risk|hide|show)[ _]([\s\S]*)$/.exec(v) : null, t = r ? r[1][0].toLowerCase() : "";
      if (!r || /[$%\u0001]/.test(r[2])) { out.push([false, "**"]); return out; }
      if (t === "-" || t === "e") { if (!del || !all) out.push([true, r[2]]); } else if (t === "+" || t === "i") out.push([false, r[2]]);
      else if (del ? t === "p" || t === "r" : t === "h" || t === "s") out.push([t === "p" || t === "h", r[2]]);
    }
  }
  return out;
}
// Does a rule keep the file at path names (from the mirrored folder down)? The first rule that takes a folder on the way, or the file, says: a
// kept folder keeps what it holds — but one the source sends too: rsync goes into it, and each name there has its own answer (sent: does it,
// down to the nth name — true, false, "disk": the disk says). Sure alone keeps (a `[set]` says nothing); an include that may take it lets it go.
// → true, false, "disk"
const rsyncSays = (rules, names, n) => { const r = rules.find(([keep, p]) => { const t = rsyncTakes(p, names.slice(0, n), n < names.length); return keep ? t === 2 : t > 0; }); return !!r && r[0]; };
function rsyncKept(rules, names, sent) {
  let may = false;
  for (let n = 1; n <= names.length; n++) {
    if (!rsyncSays(rules, names, n)) continue;
    const s = n < names.length && sent(n);
    if (!s) return true;
    if (s === "disk") may = "disk";
  }
  return may;
}
// Does a pattern of rsync take this path? 2 yes, 1 maybe, 0 no. A leading slash: from the mirrored folder; another slash, or `**`: the
// path's last names; none: its last name. `*` stops at a slash, `**` does not; a trailing slash: folders alone; `/**`: all in the folder; `/***`: the folder too.
// (the name `_`: some feature's — any name with no dot first may be it.)
function rsyncTakes(p0, names, folder) {
  let p = p0, below = 0;
  if (p.endsWith("/***")) { p = p.slice(0, -4); below = 2; } else if (p.endsWith("/**")) { p = p.slice(0, -3); below = 1; } else if (p.endsWith("/")) { if (!folder) return 0; p = p.slice(0, -1); }
  const root = p[0] === "/", sure = p.includes("[") ? 1 : 2;
  p = p.replace(/^\/|^\*\*\//, "");
  const same = (x, y) => x === "?" || x === y, glob = (a, b) => globRun([...setsAsAny(a)], [...b], "*", same), P = p.split("/");
  for (let n = below ? 1 : names.length; n <= names.length - (below === 1 ? 1 : 0); n++) {
    const path1 = names.slice(0, n);
    if (p.includes("**")) { if (p === "**") return 2; if (glob(p, path1.join("/")) || (!root && path1.some((x, j) => glob(p, path1.slice(j).join("/"))))) return 1; continue; }
    const tail = root ? path1 : path1.slice(-P.length);
    if (tail.length === P.length && tail.every((x, j) => (x === "_" && P[j][0] !== ".") || glob(P[j], x))) return tail.every((x, j) => glob(P[j], x)) ? sure : 1;
  }
  return 0;
}
// Is one of the folders read (W) this project's, or one above it? true; "over" — past a bound of the reading; "later": the disk may say so
// (disk false); false. By the text first; then by the real path: only a name one of the project's folders has — or an 8.3 name one of them
// may have, a wildcard that takes one — can be it, and the folder that holds it is read once for every name in it (WHOLE_FOLDERS of those;
// past that, it may be). A link removed goes alone — but what robocopy's mirror or move finds behind one in its folder goes (links) —, so a
// name in the project's own folder is none above it; through: the folder behind the link. sub: a project found in one of the folders — what
// the reading could not follow says nothing of it.
function wholeTakes(W, project, disk, sub, part) {
  let all = false;
  for (const R of readingsOf(W, project, sub, part)) {
    const one = takesWhole(R, project, disk, sub);
    if (one === true) return true;
    all = one === "over" || all === "over" ? "over" : all || one || false;
  }
  return all;
}
function takesWhole(W, project, disk, sub) {
  const win = W.win, R = typeof project === "string" ? gitPosix(project.trim(), win) : "", fold = (s) => (win ? s.toLowerCase() : s), asks = [], strict = !sub && !W.more; // (strict: past the bounds it is refused)
  if (!gitAbs(R) || R.includes(SHELL_VAR)) return false;
  if (!sub && (W.over || W.dots)) return W.dots || W.over === "texts" ? true : "over";
  const split = (s) => s.split("/").filter(Boolean), names = split(R), same = new Set(names.map(fold)), unknown = (n) => /[$%\u0001]/.test(n);
  // what the operation leaves where it is, from its folder G down to the project's .specs/: rsync's rules say (rules); the folders /xd names
  // (keeps: names, full paths) — a move leaves each it meets; a mirror goes into each folder its source has too ("disk": the disk says
  // so), a full path of its destination's there says nothing, and one the source has not stays by its name or that path, else goes whole
  const left = (e, G, N) => {
    const C = N.slice(G.length).concat(".specs");
    if (e.rules) {
      // (a source no text gives, another machine's: not asked)
      // (a step of the decision's work for each rule asked; past it, nothing stays)
      if ((W.steps -= 2 * (C.length + e.pre.length + 2) * e.rules.length) < 0) return false;
      const sent = (P) => (n) => { if (!e.src) return false; if ((W.steps -= n * e.shown.length) < 0) return true; for (let i = 1; i <= n; i++) if (rsyncSays(e.shown, P, i)) return false; if (!disk) return "disk"; W.steps -= 64; return W.steps < 0 || fs.existsSync(e.src + "/" + P.slice(e.pre.length, n).join("/")); };
      const kept = [["roadmap.json"], ["_", ".state.json"]].map((t) => rsyncKept(e.rules, e.pre.concat(C, t), sent(e.pre.concat(C, t))));
      return kept.every((k) => k === true) || (kept.every(Boolean) && "disk");
    }
    // (its destination as the command gives it: G may be that folder's real path)
    const from = split(e.src || ""), to = split(e.g), full = (D, j) => e.keeps.some((x) => x.includes("/") && x.replace(/^\/+/, "") === D.concat(C.slice(0, j + 1)).join("/").toLowerCase()), named = (j) => e.keeps.some((x) => !x.includes("/") && nameKeeps(x, C[j]));
    const i = C.findIndex((n, j) => named(j) || full(G, j) || full(to, j) || (e.src && full(from, j)));
    if (i < 0 || e.moves) return i >= 0;
    if (!e.src || !disk) return e.src ? "disk" : !i;
    for (let j = 0; j < C.length; j++) {
      if (named(j)) return true;
      const has = (W.steps -= 64) < 0 || fs.existsSync(e.src + "/" + C.slice(0, j + 1).join("/"));
      if (has ? full(from, j) : full(G, j) || full(to, j)) return true;
      if (!has) return false;
    }
    return false;
  };
  // (g, e's folder or wildcard path, is the project's N or one above it, and what its operation leaves is neither; below a listing of every
  // depth, find, or a wildcard that takes dot names: its .specs/ too)
  const hits = (e, g, N) => {
    const G = split(g), T = e.find || e.all || (e.wild && (e.dot || e.rest.includes(SHELL_ANY))) ? N.concat(".specs") : N;
    let may = false;
    for (let n = e.wild ? T.length : G.length; n >= (e.wild ? 1 : G.length); n--) {
      if (n > T.length || !globRun(G, T.slice(0, n), SHELL_ANY, e.wild ? (a, b) => nameTakes(a, b) || (win && a.includes("~") && mayShortOf(a, b)) : (a, b) => a.toLowerCase() === b.toLowerCase())) continue;
      if ((W.steps -= (e.only || []).length + (e.except || []).length) < 0) return true; // (past the bound the filters are not asked)
      const last = T[n - 1] || "", px = !e.find || !e.wild ? e.px : dirPart(e.px.slice(0, e.px.search(/[*?[\u0002]/))) + T.slice(split(e.fixed).length, n).join("/");
      if (!(e.find ? n < T.length && findReaches(e, T.slice(n), px, W) : !(e.only && !e.only.some((o) => unknown(o) || nameTakes(o, last) || (!e.wild && nameTakes(o, e.x)))) && !(e.except && e.except.some((o) => nameKeeps(o, last))))) continue;
      const asked = !e.find && !disk && (e.cuts || []).some((c) => c.disk); // (1.57: a filter the disk answers, once it is asked)
      if (!e.find && e.cuts && cutsSay(asked ? e.cuts.filter((c) => !c.disk) : e.cuts, e.bare ? last : e.wild ? dirPart(e.typed.slice(0, e.typed.search(/[*?[\u0002]/))) + T.slice(split(e.fixed).length, n).join("/") : e.typed, last, false, (win && /^[A-Za-z]:$/.test(T[0]) ? "" : "/") + T.slice(0, n).join("/")) !== 2) continue; // (1.53)
      const stays = !e.wild && (e.rules || e.keeps) ? left(e, G, N) : false;
      if (!stays && !asked) return true;
      may = may || asked || stays === "disk";
    }
    return may && "disk";
  };
  if (W.steps === undefined) W.steps = FIND_STEPS;
  if (!sub && W.lost.some((e) => hits(e, fsPosix(R + "/" + e.x, win, W), names))) return true;
  for (const e of W.folders.values()) {
    const h = hits(e, e.g, names);
    if (h === true) return W.steps >= 0 || strict;
    // (its own filters leave the project, by the names its path has: nothing for the disk to say — but of an 8.3 name, or a link in it)
    if (!h && !e.wild && !e.find && !e.links && !e.last.includes("~") && gitAtOrAbove(e.g, R)) continue;
    // (on Windows a path with no drive is Git Bash's own root's, or a share: its text alone — takeWhole puts PowerShell's and cmd.exe's on a drive)
    if (!(win && e.g[0] === "/") && (e.through || e.wild || fold(e.up) !== fold(R))) asks.push(e);
  }
  if (!asks.length || !disk) return asks.length ? "later" : false;
  const real = diskFolder({ win }), read = new Map();
  const there = (d) => { if (!read.has(d)) read.set(d, real(d)); return read.get(d); }, own2 = split(real(R));
  for (const n of own2) same.add(fold(n));
  for (const e of asks) {
    if (W.more && (W.steps < 0 || read.size > WHOLE_FOLDERS)) return false; // (1.57)
    const under = (d) => trimSlashEnd(d) + "/" + (e.wild ? e.rest : e.last), short = !e.wild && win && own2.some((n) => mayShortOf(e.last, n));
    if (e.wild ? !hits({ ...e, find: null, only: null, except: null }, SHELL_ANY + "/" + e.rest, own2) : !e.through && !short && !same.has(fold(e.last))) continue;
    const p = e.wild ? under(there(e.fixed)) : e.through || short ? there(e.g) : under(there(e.up));
    if (hits(e, p, own2) === true || (e.links && linksIn(W, e).some((l) => hits({ ...e, keeps: null }, there(l), own2) === true)) || (!W.more && read.size > WHOLE_FOLDERS)) return W.steps >= 0 || strict;
  }
  // a wildcard path that goes through a link — one named after the wildcard, or one the wildcard takes: the folders it names on the disk
  for (const e of asks) {
    if (!e.wild) continue;
    for (const [d, at] of throughLinks(W, e, real)) {
      const px = e.find && dirPart(e.px.slice(0, e.px.search(/[*?[\u0002]/))) + d.slice(trimSlashEnd(e.fixed).length + 1);
      if (hits({ ...e, wild: false, all: e.dot || e.rest.includes(SHELL_ANY), px }, at, own2) === true) return W.steps >= 0 || strict;
    }
    if (e.behind.over && strict) return true;
  }
  return false;
}
// The links directly in a folder robocopy mirrors or moves, and in its @scope folders (a workspace's, in node_modules): it goes through them
function linksIn(W, e) {
  const key = e.g.toLowerCase(), all = W.links || (W.links = new Map());
  if (all.has(key)) return all.get(key);
  const out = [], list = (d, deep) => { try { for (const x of fs.readdirSync(d, { withFileTypes: true })) if (out.length >= WHOLE_FOLDERS / 2) return; else if (x.isSymbolicLink()) { if (!(e.keeps || []).some((n) => nameKeeps(n, x.name))) out.push(d + "/" + x.name); } else if (deep && x.name[0] === "@") list(d + "/" + x.name, false); } catch { /* none */ } };
  list(e.g, true);
  all.set(key, out);
  return out;
}
// The folders a wildcard path names on the disk — visit(folder, it goes through a link, emptied: a wildcard takes the .specs/ in it) —, as
// the shells follow it: through each link it names or takes but the last, which goes alone (e.through: through that one too). SHELL_ANY:
// three folders down, node_modules and .git left out, through links where a name is looked for below it: what cmd.exe's `for /r` and PowerShell's
// -Include and -Filter do (run for real, 5.1 and 7) — with `*` the link itself goes first. b.left: the folders it may read;
// b.links: say which go through a link (an eighth of a read for each name asked).
function wildWalk(e, b, visit) {
  const inside = (d) => { if (--b.left < 0) return []; try { return fs.readdirSync(d + "/", { withFileTypes: true }).filter((x) => x.isDirectory() || x.isSymbolicLink()); } catch { return []; } };
  const isLink = (d) => { if (!b.links) return false; b.left -= 1 / 8; try { return fs.lstatSync(d).isSymbolicLink(); } catch { return false; } };
  const walk = (d, rest, down, linked) => {
    if (b.left < 0) return;
    if (!rest.length) return visit(d, linked, false);
    const [n, ...more] = rest, alone = !more.length && !e.through, named = more.length && more[0] !== "*";
    if (n === SHELL_ANY) { walk(d, more, 2, linked); if (down > 0) for (const c of inside(d)) if ((named || !c.isSymbolicLink()) && c.name !== "node_modules" && c.name !== ".git") walk(d + "/" + c.name, rest, down - 1, linked || c.isSymbolicLink()); }
    else if (!RE_SHELL_WILD.test(n)) walk(d + "/" + n, more, 2, linked || (!alone && isLink(d + "/" + n)));
    else { if (!more.length && nameTakes(n, ".specs")) visit(d, linked, true); for (const c of inside(d)) if (nameTakes(n, c.name) && !(alone && c.isSymbolicLink())) walk(d + "/" + c.name, more, 2, linked || c.isSymbolicLink()); }
  };
  walk(trimSlashEnd(e.fixed), e.rest.split("/").filter(Boolean), 2, false);
}
// Those that go through a link, each with its real path — the last name of a link left alone as it is —, read once a command (W.linkReads: its
// reads, WHOLE_READS); over: past them, in a path of so many names (with none of every depth), one of them may be the project's
function throughLinks(W, e, real) {
  if (e.behind) return e.behind;
  const out = e.behind = [], N = e.rest.split("/").filter(Boolean), b = W.linkReads || (W.linkReads = { left: WHOLE_READS, links: true });
  if (!N.slice(0, e.through ? N.length : -1).some((n, i) => n !== SHELL_ANY || N[i + 1] !== "*")) return out;
  wildWalk(e, b, (d, linked, emptied) => {
    if (linked && --b.left >= 0) out.push([d, emptied ? real(d) + "/.specs" : e.through ? real(d) : trimSlashEnd(real(dirPart(d))) + d.slice(d.lastIndexOf("/"))]);
  });
  out.over = b.left < 0 && !N.includes(SHELL_ANY);
  return out;
}
// The dev-spec projects on the disk in the folders read: each folder itself, those directly in it (probe.js projectsIn), and those a
// wildcard path names (wildWalk), the project a wildcard empties too. WHOLE_READS folders read; the rest unseen. (Each folder is asked
// with a slash after it: "C:" alone is the folder the process runs in.)
// part: those the parent's two readings know ("older"), those the third adds ("more"), or both
function wholeProjects(W, part) {
  if (part !== "older") moreFolders(W);
  if (!W.found) W.found = projectsBelow(W, [W, W.second].filter(Boolean), W.reads = { left: WHOLE_READS });
  if (part === "older") return [...W.found.values()];
  const out = W.third ? projectsBelow(W, [W.third], W.reads) : new Map();
  // (1.57: below where the listings of state files start — a look at one folder is an eighth of a folder read, wildWalk's isLink —)
  const near = { left: NEAR_READS };
  for (const e of reachStarts(W)) wildWalk(e, near, (d) => { if ((near.left -= 1 / 8) >= 0 && fs.existsSync(d + "/.specs")) { near.left--; W.reads.left--; for (const p of projectsIn(d + "/")) out.set(W.win ? p.toLowerCase() : p, p); } });
  for (const k of W.found.keys()) out.delete(k);
  W.shared.near = new Set([...out.values()].map((p) => { const g = gitPosix(p, W.win); return W.win ? g.toLowerCase() : g; }));
  return (part === "more" ? [] : [...W.found.values()]).concat([...out.values()]);
}
function projectsBelow(W, readings, b) {
  const out = new Map(), walked = W.walked || (W.walked = new Set()), same = (e) => { const k = path.resolve((e.fixed || e.g) + "/") + "\0" + (e.wild ? e.rest : SHELL_ANY), was = walked.has(k); walked.add(k); return was; };
  const put = (d) => { b.left--; for (const p of projectsIn(d + "/")) out.set(W.win ? p.toLowerCase() : p, p); };
  for (const R of readings) for (const e of R.folders.values()) {
    // (the third: what one of the two walked — a drive's root, named two ways — is not walked again)
    if (e.wild || e.find) { if (!same(e) || R !== W.third) wildWalk(e.wild ? e : { fixed: e.g, rest: SHELL_ANY }, b, put); } else if (b.left >= 0) put(trimSlashEnd(e.g));
    if (e.links) for (const l of linksIn(W, e)) put(l);
  }
  return out;
}
// (1.48) May the folder a command names ("": the one it runs in) hold the project's .specs/ — it is the project's, one above it, or one
// in .specs/ — or the guards' record, in a .git/ folder's .specs/? Uncertain, it may: no project or no folder known, a cd the tracker
// could not follow (gitRoots' null), another kind of absolute path (a share, a drive's root), the work bound passed (shellWork: the cd
// folder is read again for each name). A folder an unknown variable names is not judged (the shell paths' own rule). gitRoots gets where
// the command runs alone, none of its variables: git's own (GIT_WORK_TREE) say nothing of it, and a long one would be read again for
// each name. (1.49) true, false, or — where the caller keeps some for later — the folder whose text does not say it: the file system may.
function shellHoldsSpecs(dir0, ctx) {
  const dir = ctx && ctx.win ? winPathTrim(dir0) : dir0; // (1.49) as Windows reads it: no trailing dot, no stream
  if (dir.includes(SHELL_VAR)) return false;
  if (!ctx || !ctx.project || typeof ctx.cwd !== "string" || !shellWork(ctx, ctx.cwd.length + 1)) return true;
  const { roots } = gitRoots({ dirs: dir ? [dir] : [], tree: null }, { base: ctx.base, cwd: ctx.cwd, lost: ctx.lost, win: ctx.win });
  const g = roots && roots[0];
  return !g || specsFolder(g, gitPosix(ctx.project, ctx.win)) || (ctx.later ? g : false);
}
const specsFolder = (g, R) => (g[0] === "/") !== (R[0] === "/") || gitAtOrAbove(g, R) || gitAtOrAbove(R + "/.specs", g) || /\/\.git(?:\/|$)/i.test(g);
// A folder's real path, as its text is read; where the disk cannot say, as it came
function diskFolder(ctx) {
  const real = (d) => { try { return gitPosix(longPath(path.resolve(ctx.win ? winPathTrim(d) : d), ctx.win, SHORT_DISK_UP) || d, ctx.win); } catch { return d; } };
  return real;
}
// (1.49) The folder g by its real path (an 8.3 name, a link, Windows' trailing dot): as its text is read; or with a .specs/ in it (a
// sub-project) or in its .git/ (a main checkout: the guards' record). On Windows a path without its drive (a share: gitPosix's one slash)
// is its text alone: never a connection to a host the command names.
function shellFolderHolds(g, ctx) {
  if (ctx.win && g[0] === "/") return false;
  const real = diskFolder(ctx), at = real(g);
  return specsFolder(at, real(ctx.project)) || [".specs", ".git/.specs"].some((x) => fs.existsSync(at + "/" + x));
}
// (1.57) The proof a clean-up of one plain folder needs (shell-git.js leadFolder): is g, below the project's folder, a folder that holds nothing of any
// project's .specs/? No link on its way from the project's (its real path is the project's and the same names), none of the project's own .specs/ /
// .guardian/ at, above or below it (a link may put them there), and below it EVERYTHING read: plain files and folders alone (a link, a junction or
// anything else: no), none of a name spec state has — a .specs/, a .guardian/, a .git (another repository: its guards' record), or a file the guard
// stands on, wherever a project links to it. A folder that can't be read, one that is not there, or the bound reached: not proven.
const PLAIN_FOLDERS = 1000, PLAIN_ENTRIES = 10000, PLAIN_MS = 1000; // (about 100 ms where the disk has them at hand; the time: a disk that has not)
const RE_SPEC_NAME = /^(?:\.specs|\.guardian|\.git|\.state\.json|roadmap\.json|observed\.jsonl|guardian\.cjs|baseline\.json)$/i;
function plainFolder(g, ctx) {
  const until = Date.now() + PLAIN_MS, P = path.resolve(ctx.project), rel = path.relative(P, g), real = (d) => fs.realpathSync.native(d);
  const under = (a, b) => { const r = path.relative(a, b); return r === "" || (r !== ".." && !r.startsWith(".." + path.sep) && !path.isAbsolute(r)); };
  if (rel === "" || !under(P, g)) return false;
  let entries = 0, dir = null;
  try {
    const top = real(g), left = [top];
    if (path.relative(path.join(real(P), rel), top) !== "" || top.split(/[\\/]/).some((n) => RE_SPEC_NAME.test(n))) return false;
    for (const n of [".specs", ".guardian"]) { const its = fs.existsSync(path.join(P, n)) ? real(path.join(P, n)) : null; if (its && (under(its, top) || under(top, its))) return false; }
    for (let i = 0; i < left.length; i++) {
      if (i >= PLAIN_FOLDERS) return false;
      dir = fs.opendirSync(left[i], { bufferSize: 512 });
      for (let e = dir.readSync(); e; e = dir.readSync()) {
        if (++entries > PLAIN_ENTRIES || Date.now() > until || RE_SPEC_NAME.test(e.name) || !(e.isFile() || e.isDirectory())) return false;
        if (e.isDirectory()) left.push(path.join(left[i], e.name));
      }
      dir.closeSync(); dir = null;
    }
    return true;
  } catch { return false; } finally { if (dir) try { dir.closeSync(); } catch { /* closed */ } }
}
// The paths of an operation that a code edit is (the edit guard — shellWriteTargets): written, replaced, received (the sources' names
// in the folder). Variables put in; one standing first ($TMP/x.ts) — anywhere — is left out. git's restores are not read here: the edit
// guard leaves git to the user (`git checkout -- src/a.ts`, a stash, a merge — no prompt on git).
function shellOpPaths(o, mode, ctx) {
  if (o.more || o.approval || !["write", "replace", "into"].includes(o.op)) return []; // (more, 1.48 — approval, 1.51: the approval guard's own reading)
  const out = [];
  const read = (t) => {
    const v = shellVarText(t, ctx && ctx.vars, ctx, true);
    // (FX2, review 2 R2G-9) past Bash's brace bound the word is uncertain: also read with each group as a glob (`*` — a target with a
    // glob reaches every protected test it may match, guardCheck), never its alternatives past the bound dropped
    const alts = mode === "bash" ? braceExpand(v) : [v];
    for (const a of alts.over ? alts.concat(braceAny(v).split(SHELL_ANY + "/" + SHELL_ANY + "/" + SHELL_ANY).join("*")) : alts) {
      if (!a || a.startsWith(SHELL_VAR) || /^(?:\/dev\/|\$null$|nul$|con$)/i.test(a)) continue;
      const h0 = (/^~(?=$|[\\/])/.test(a) ? os.homedir() + a.slice(1) : a).split(SHELL_VAR).join("_").split(SHELL_ANY).join("_");
      // (1.30.1, win32 — ctx.win) also as Win32 reads it: PowerShell's `Set-Content src\a.ts. x` writes src\a.ts (the 8.3 short names:
      // guardCheck reads each target's real path)
      for (const h of ctx && ctx.win && winPathTrim(h0) !== h0 ? [h0, winPathTrim(h0)] : [h0]) {
        out.push(h);
        if (ctx && ctx.cwd && !/^(?:[\\/~]|[A-Za-z]:)/.test(h) && shellWork(ctx, ctx.cwd.length + 1)) out.push(ctx.cwd + "/" + h);
      }
    }
  };
  for (const pr of o.paths || []) {
    if (o.op !== "into") { read(pr[0]); continue; }
    for (const sp of o.sources || []) { const name = trimSlashEnd(sp[0]).replace(/^[\s\S]*[\\/]/, ""); if (name && !/[*?]/.test(name)) read(trimSlashEnd(pr[0]) + "/" + name); }
  }
  return out;
}

module.exports = { cdLooked, textAt, alikeKey, diskFolder, RE_AWAY, RE_SAME_SHELL, removedFolders, wholeAt, hereText, wholeWords, psParts, psGroupText, psWholeText, psListed, holdWhole, noteTested, foldTexts, wholeTexts, wholeCd, noteWhole, nameTakes,
  nameKeeps, globRun, listedWhole, itemIn, findRun, regexGlobs, rsyncWhole,
  wholeTakes, readingsOf, wholeProjects, mayTake, shellHoldsSpecs, shellFolderHolds, plainFolder, shellOpPaths, isMember, __link };
