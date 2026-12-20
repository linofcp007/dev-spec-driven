"use strict";

/**
 * dev-spec-driven engine — the spec state a command reaches by the values its words stand for (1.53): a file or a folder named through a loop,
 * a variable, a list or a substitution (noteReach), and the items of a listing handed on — through a pipe, its filters, xargs, a loop, a
 * variable — to a command that removes or writes them (listedItems); judged for each project (reachTakes).
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const { trimSlashEnd, winPathTrim, mayShortOf, longPath } = require("../probe.js"); // load time
const { programAt, blockOwner } = require("./shell-lex.js"); // load time
const { SHELL_VAR, SHELL_ANY, RE_SHELL_WILD } = require("./shell-files.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let gitPosix, fsPosix, gitAbs, fsJoin, approvalProgram, approvalGuardedFile; // shell-git.js
let RE_NET_FILE, netFileOps, braceExpand, shellVarText, shellWork, shellOpActions, shellOperands, shellDown, shellHit, dirPart, psParams, SHORT_DISK_UP; // shell-files.js
let wholeWords, psGroupText, psParts, wholeAt, wholeTexts, listedWhole, findRun, regexGlobs, globRun, nameTakes, nameKeeps, itemIn, diskFolder, isMember, alikeKey; // shell-folders.js
let heldText, MARK, marked; // shell-values.js
let byMore, calledItems, cutItem, isPlain, folderOf, parentItems, upMember, upSays, kidsOf, aboveProject; // shell-more.js
let shellProducedText; // approval.js
let notePath, notePiped; // shell-carried.js
function __link(E) { ({ notePath, notePiped, byMore, calledItems, cutItem, isPlain, folderOf, parentItems, upMember, upSays, kidsOf, aboveProject, gitPosix, fsPosix, gitAbs, fsJoin, approvalProgram, approvalGuardedFile, RE_NET_FILE, netFileOps, braceExpand, psGroupText, psParts, shellVarText, shellWork, shellOpActions, shellOperands,
  shellDown, shellHit, dirPart, psParams, SHORT_DISK_UP, wholeWords, wholeAt, wholeTexts, listedWhole, findRun, regexGlobs, globRun, nameTakes, nameKeeps, itemIn, diskFolder, isMember, alikeKey,
  heldText, MARK, marked, shellProducedText } = E); }

// ---- The items a listing hands on: [text, options] each, as listedWhole gives them — and files: files alone —, with what its filters say
// (cuts); dirs: folders alone. A cut: an item — { printed, name, full, file } — → 2 it goes on, 0 it does not, 1 the text does not say. any: the text handed on is no
// longer the one listed (cut, awk, sed, dirname): some name of what is listed.
const MAYBE = () => 1;
// (a count — head, tail, -First —: each item may be one of those it keeps. The folders' reading takes none whole; of the state's own files, as if it were)
const COUNT = () => 1;
const RE_PASSES = /^(?:sort|uniq|cat|tee|tac|shuf|sort-object|tee-object|get-item|gi|resolve-path|rvpa|convert-path)$/;
const RE_CHANGES = /^(?:cut|awk|gawk|mawk|sed|perl|dirname|basename|xargs|tr|column|nl|rev|jq|while|python3?)$/;
const ITEMS_DEEP = 64, ITEMS_STEPS = 1024; // (a pipe's stages gone up for one listing, and for all of a command's)
// floor: the listing is a ( … )'s of a command this deep — that command is no part of it
function listedItems(seg0, mode, ctx, level = 0, floor = -1) {
  const W = ctx.wholes, segs = ctx.segsNow || [], set = {};
  let given = null, cuts = [], up = 0, upCuts = []; // (up, 1.57: the folder of each item, so many up; upCuts: the filters behind that)
  const folder = (n) => { upCuts = cuts.map((c) => [up, c]).concat(upCuts); up += n; cuts = []; };
  let s = mode === "ps" ? blockOwner(seg0, level, segs) || seg0 : seg0;
  for (let n = 0; s; n++) {
    if (n > ITEMS_DEEP || (W.stages = (W.stages || 0) + 1) > ITEMS_STEPS || !shellWork(ctx, 16)) { W.reachOver = true; return []; }
    if (mode === "ps" && s.contOf && s.contOf.depth > floor) s = s.contOf; // (the words after a ( … ) argument: the command they belong to)
    const g = mode === "ps" ? groupBefore(s, segs, ctx) : null;
    if (g) {
      const m = byMore(ctx) ? upMember(s[0]) : null;
      if (m) folder(m.n); else if (/^\.(?:PSChild)?Name$/i.test(s[0])) set.bare = true; else if (!/^\.(?:(?:Provider)?Path|FullName)$/i.test(s[0])) return [];
      s = g;
      continue;
    }
    const f = s.pipeFrom ? itemFilter(s, mode, ctx, segs) : null;
    if (!f) break;
    if (f.stop) return [];
    if (f.items) { given = f.items; break; }
    if (f.cut) cuts.push(f.cut);
    if (f.up) folder(f.up);
    if (f.any) set.any = true; else if (f.bare) set.bare = true;
    s = mode === "ps" ? blockOwner(s.pipeFrom, s.brace || 0, segs) || s.pipeFrom : s.pipeFrom; // (`& { … } | …`: the last command in it)
  }
  if (!s) return [];
  const out = [];
  const prev = segs[s.idx - 1];
  for (const [t0, l] of given || producedItems(s, mode, ctx, floor >= 0 && !!prev && prev.depth <= floor)) for (const t of /[$%]/.test(t0) ? wholeTexts(t0, mode, ctx) || [] : [t0]) {
    const inner = itemsIn(t, mode, ctx);
    // (PowerShell's listing started at another one's item, a file there: itself)
    if (inner && mode === "ps" && l.except) for (const x of inner) if (/^[\\/](?:\u0002[\\/])?[^\\/]*$/.test(x.post)) out.push([x.t, { ...cutItem({ ...x.l, ...set }, (l.cuts || []).concat(cuts), up, upCuts), pre: x.pre, post: "", files: true }]);
    // (1.57: the folder of a path written out: its text, whatever the disk has)
    if (up && !inner && !cuts.length && isPlain(l)) {
      const ds = [t]; // (it, and each folder above it: a filter between two of them, asked of the text)
      while (ds.length <= up) ds.push(folderOf(ds[ds.length - 1]));
      const said = upCuts.map(([n, c]) => (n && c !== COUNT ? c({ printed: ds[up - n], name: ds[up - n].replace(/^[\s\S]*[\\/]/, ""), full: ds[up - n], file: false }) : 2));
      if (!said.includes(0)) out.push([ds[up], { ...set, cuts: (said.includes(1) ? [MAYBE] : []).concat(upCuts.filter((c) => !c[0]).map((c) => c[1])) }]);
      continue;
    }
    // (1.57: what the listing prints before and behind its item — find's `-printf '%h/x'` —, the folder of that: of the text behind it first)
    const its = inner || [{ pre: (byMore(ctx) && l.pre) || "", t, l, post: (byMore(ctx) && l.post) || "" }];
    for (const x of its) {
      let n = up, { post } = x;
      if (!inner && !upCuts.length) for (; n && post; n--) post = folderOf(post).replace(/^[\\/]$/, "");
      out.push([x.t, { ...cutItem({ ...x.l, ...set }, cuts, n, upCuts), pre: x.pre, post }]);
    }
  }
  return out;
}
// A member of what a ( … ) gives, by itself (`( … ).FullName | …`) → the last command in it; null: none
function groupBefore(s, segs, ctx) {
  const up = !s.pipeFrom && !s.contOf && isMember(s, ctx) ? segs[s.idx - 1] : null, g = up && up.lex === s.lex ? blockOwner(up, s.brace || 0, segs) : null;
  return g && g.depth > s.depth ? g : null;
}
// A text that names items another command lists → each, with what stands before and after it; null: none
function itemsIn(a, mode, ctx) {
  const m = marked(a, ctx), at = !m && ctx.found ? itemIn(a) : null;
  if (!m && !at) return null;
  let pre = m ? m.pre : at.pre, post = m ? m.post : at.post, bare = false, up = 0;
  if (m && mode === "ps" && byMore(ctx)) { const u = upMember(post); if (u) { up = u.n; post = post.slice(u.length); } } // (1.57: `$_.DirectoryName`)
  // (PowerShell: the item's own path, or its name alone)
  if (m && mode === "ps") { const p = /^\.(?:(FullName|(?:Provider)?Path|PSPath|ToString\(\))|(?:PSChild)?Name)(?!\w)/i.exec(post); if (p) { post = post.slice(p[0].length); bare = !p[1]; } }
  return (m ? m.items : ctx.found).map(([t, l]) => ({ pre: pre + (l.pre || ""), t, l: bare || up ? { ...(up ? cutItem(l, [], up) : l), ...(bare ? { bare } : {}) } : l, post: (l.post || "") + post }));
}
// What a command a pipe feeds does to the items: { cut }, { any }, { bare }, {} — all go on —, { stop }; null: it lists its own
// sed that leaves the folder of each line: `s|/[^/]*$||`, `s|\(.*\)/.*|\1|` (its `\(`, `\+`, `\/` as they are without -E)
const RE_SED_UP = /^s([^\w\s])(?:\/\[\^\/\][*+]\$\1|\^?\(\.[*+]\)\/(?:\.|\[\^\/\])[*+]\$?\1\\1)\1$/;
function itemFilter(s, mode, ctx, segs) {
  const words = wholeWords(s, mode, ctx), k = programAt(words, words.raw), p = k >= 0 ? approvalProgram(words[k]) : "", args = words.slice(k + 1);
  if (mode === "ps") {
    if (/^(?:where-object|where|\?)$/.test(p)) return { cut: whereCut(s, args, ctx, segs) };
    if (/^(?:select-object|select)$/.test(p)) {
      const { named } = psParams(words, k + 1), get = (n) => Object.keys(named).find((x) => n.startsWith(x)), e = get("expandproperty"), v = e && named[e].i !== undefined ? words[named[e].i] : "";
      const some = ["first", "last", "skip", "index", "unique"].some(get), u = e && byMore(ctx) ? upMember("." + v) : null;
      if (u) return { up: u.n, cut: some ? COUNT : null };
      return e && !/^(?:fullname|(?:ps)?path)$/i.test(v) ? (/^(?:ps(?:child))?name$/i.test(v) ? { bare: true, cut: some ? COUNT : null } : { any: true }) : { cut: some ? COUNT : null };
    }
    if (/^(?:foreach-object|foreach|%)$/.test(p)) {
      const b = s.openBrace ? blockSegs(s, segs) : null, t = b ? (b.length === 1 && b[0].length === 1 ? b[0][0] : "") : "$_." + (args[0] || "");
      const u = byMore(ctx) ? upMember(t.replace(/^\$(?:_|PSItem)(?=\.)/i, "")) || (b && b.length === 1 && approvalProgram(b[0][0]) === "split-path" && b[0].some((w) => /^\$(?:_|PSItem)(?:\.(?:FullName|(?:PS)?Path))?$/i.test(w)) && !b[0].some((w) => /^-[lqnir]/i.test(w)) ? { n: 1 } : null) : null; // (1.57)
      if (u) return { up: u.n };
      const given = b && t === "" ? blockItems(s, segs, ctx) : [];
      if (given.length) return { items: given };
      return /^\$(?:_|PSItem)(?:\.(?:FullName|(?:PS)?Path))?$/i.test(t) ? {} : /^\$(?:_|PSItem)\.(?:PSChild)?Name$/i.test(t) ? { bare: true } : { any: true };
    }
  }
  if (byMore(ctx)) { // (1.57: the folder of each item, its last name)
    if (p === "split-path" && !args.some((w) => /^-[qnir]/i.test(w))) return args.some((w) => /^-l/i.test(w)) ? { bare: true } : { up: 1 };
    if (p === "dirname") return { up: 1 };
    if (p === "basename") return { bare: true };
    if (p === "sed" && args.length < 3 && RE_SED_UP.test((args[args.length - 1] || "").replace(/\\([/()+])/g, "$1"))) return { up: 1 };
  }
  if (RE_PASSES.test(p) && (!/^(?:cat|get-item|gi|resolve-path|rvpa|convert-path)$/.test(p) || !args.some((w) => w && !/^-/.test(w)))) return {};
  if (/^(?:[ef]?grep|rg|ag|findstr|select-string|sls)$/.test(p)) return p === "findstr" || /^s/.test(p) ? { cut: MAYBE } : grepCut(p, args);
  if (p === "head" || p === "tail") return { cut: COUNT };
  if (/^(?:[gmn]?awk|sed)$/.test(p)) { const c = lineCut(p, args); if (c) return { cut: c }; }
  if (p === "tr" && args.length === 2 && /^\\?[n0]$|^\s$|^\\(?:n|0+)$/.test(args[0])) return {};
  return RE_CHANGES.test(p) ? { any: true } : null;
}
// The simple commands of the { … } a segment opens (a ( … ) it stands in that closes closes it too: `foreach ($f in … | ? { … }) { … }`)
function blockSegs(s, segs) {
  const out = [];
  for (let j = s.idx + 1; j < segs.length && (segs[j].lex !== s.lex || (segs[j].brace > s.brace && segs[j].depth >= s.depth)); j++) if (segs[j].lex === s.lex) out.push(segs[j]);
  return out;
}
// What the last command of a { … } lists: what the block gives (`% { gci $_ } | …`, `& { … } | …`) — one in another, BLOCKS_DEEP at most
const BLOCKS_DEEP = 8;
function blockItems(s, segs, ctx) {
  const b = blockSegs(s, segs), level = (s.brace || 0) + 1, last = b.filter((x) => (x.brace || 0) === level && x.depth === s.depth).pop(), W = ctx.wholes;
  if (!last || !shellWork(ctx, 16 + b.length)) return [];
  if ((W.blocks = (W.blocks || 0) + 1) > BLOCKS_DEEP) { W.blocks--; W.reachOver = true; return []; }
  try { return listedItems(last, "ps", ctx, level, s.depth - 1); } finally { W.blocks--; }
}
// Does a regular expression a search takes find something in the text? 2 yes, 1 maybe, 0 no (regexGlobs: globs that take at least what it does;
// sure: one of plain characters)
const RE_TEXTS = 64, RE_LONG = 1024;
function regexTexts(re, ext) {
  if (re.length > RE_LONG || !/[[(]/.test(re)) return [re];
  const group = ext ? /(?<!\\)\((?:\?:)?((?:[^()[\]{}\\]|\\[\s\S])*)\)(\??)(?![*+?{])/ : /\\\(((?:[^[\]\\]|\\[^()])*)\\\)()(?![*{]|\\[+?{])/, or = ext ? /(?<!\\)\|/ : /\\\|/;
  let out = [re.replace(/(?<!\\)\[([^\]\\^[])\]/g, (m, c) => (/[A-Za-z0-9 _/,;:@%=~#&!"'<>-]/.test(c) ? c : /[.*$]/.test(c) || (ext && /[+?(){}|]/.test(c)) ? "\\" + c : /[+?(){}|]/.test(c) ? c : m))];
  for (let more = true; more;) {
    more = false;
    const next = [];
    for (const r of out) {
      const g = group.exec(r);
      if (!g) { next.push(r); continue; }
      more = true;
      for (const a of g[1].split(or).concat(g[2] ? [""] : [])) next.push(r.slice(0, g.index) + a + r.slice(g.index + g[0].length));
      if (next.length > RE_TEXTS) return [re];
    }
    out = next;
  }
  return out;
}
// (a set that holds a class by its name, `[[:alpha:]]`: one character, which is not said)
const RE_CLASS = /\[\^?\]?(?:\[[:.=][A-Za-z]{1,12}[:.=]\]|[^\]])*\]/g;
function regexSays(re0, ext, fold, s) {
  if (/\[[:.=][A-Za-z]{1,12}[:.=]\]/.test(re0)) return re0.length > RE_LONG ? 1 : Math.min(1, regexSays(re0.replace(RE_CLASS, (m) => (/\[[:.=]/.test(m) ? "." : m)).replace(/\[(?=[:.=])/g, "."), ext, fold, s));
  const texts = regexTexts(re0, ext), re = texts[0];
  // (each `x?` doubles them: past RE_TEXTS in all, not said)
  if (texts.length > 1 && ext && !re.includes("[") && texts.length * 2 ** Math.min(5, (re.match(/(?<!\\)\?/g) || []).length) > RE_TEXTS) return 1;
  if (texts.length > 1) return Math.max(...texts.map((x) => regexSays(x, ext, fold, s)));
  const each = re.split(ext ? "|" : "\\|"); // (alternatives, each a text of its own: `a|b`)
  if (each.length > 1 && each.length <= 32 && !/[()[\]{}]/.test(re)) return Math.max(...each.map((x) => regexSays(x, ext, fold, s)));
  // (`x?`: with it, and without)
  const q = ext && !re.includes("[") ? /(?<!\\)(?:\\[^\w<>]|[\w ,;:@%=~#&!"'\/-])\?(?![?*+])/.exec(re) : null;
  if (q && (re.match(/\?/g) || []).length <= 5) return Math.max(...[q[0].slice(0, -1), ""].map((x) => regexSays(re.slice(0, q.index) + x + re.slice(q.index + q[0].length), ext, fold, s)));
  const alone = !/\||\\\|/.test(re), l = regexGlobs(re, ext);
  if (!l) return 1;
  const open = alone && /^\^/.test(re) ? "" : "*", shut = alone && /(?:^|[^\\])\$$/.test(re) ? "" : "*", sure = /^\^?(?:\\[^A-Za-z0-9<>]|[^\\[\]*+?{}()|$^])*\$?$/.test(re);
  let v = 0;
  for (const g0 of l) {
    const g = open + g0 + shut, same = globRun([...g], [...s], "*", (x, y) => x === "?" || x === y);
    v = Math.max(v, same || (fold && nameTakes(g, s)) ? (sure ? 2 : 1) : 0);
  }
  return v;
}
// grep's (rg's) answer for an item: its patterns, -v, -i, -F, -x; files named: no filter (null)
function grepCut(p, args) {
  const pats = [], rest = [];
  let inv = false, fold = false, fixed = p === "fgrep", ext = p !== "grep", line = false, word = false, odd = false;
  for (let i = 0; i < args.length; i++) {
    const w = args[i], m = /^(?:-e|--regexp)(?:=([\s\S]*))?$/.exec(w);
    if (m) { pats.push(m[1] !== undefined ? m[1] : args[++i] || ""); continue; }
    if (/^--(?:invert-match|ignore-case|fixed-strings|extended-regexp|perl-regexp|line-regexp|color|colour|line-buffered|text|null-data)/.test(w) || /^-[A-Za-z]+$/.test(w)) {
      const s = w[1] === "-" ? { "--i": w === "--invert-match" ? "v" : "i", "--f": "F", "--e": "E", "--p": "P" }[w.slice(0, 3)] || (w === "--line-regexp" ? "x" : "") : w.slice(1);
      if (/[clLqf]/.test(s)) return /[lL]/.test(s) ? { any: true } : { stop: true };
      if (/[onbHABCm]/.test(s)) odd = true;
      if (/w/.test(s)) word = true;
      if (/v/.test(s)) inv = true; if (/i/.test(s)) fold = true; if (/F/.test(s)) fixed = true; if (/[EP]/.test(s)) ext = true; if (/x/.test(s)) line = true;
    } else if (/^-/.test(w)) odd = true; else rest.push(w);
  }
  if (!pats.length) { if (!rest.length) return { stop: true }; pats.push(rest.shift()); }
  if (rest.length) return null;
  const says = (re, s) => {
    if (/[$%\u0001\u0003]/.test(re.replace(/\$$/, ""))) return 1;
    const [a, b] = fold ? [re.toLowerCase(), s.toLowerCase()] : [re, s];
    if (word) return /^\w+$/.test(a) ? (b.split(/\W+/).includes(a) ? 2 : 0) : Math.min(1, fixed ? (b.includes(a) ? 1 : 0) : regexSays(a, ext, fold, b));
    return fixed ? ((line ? a === b : b.includes(a)) ? 2 : 0) : regexSays(line ? "^" + a + "$" : a, ext, fold, b);
  };
  return { cut: (x) => { const v = Math.max(...pats.map((re) => says(re, x.printed))); return odd && v ? 1 : inv ? 2 - v : v; } };
}
// awk and sed as nothing but a filter of lines (`awk '/x/'`, `sed -n '/x/p'`, `sed '/x/d'`) → a cut; null: more than that
function lineCut(p, args) {
  const sed = p === "sed", sw = sed ? args.slice(0, -1) : [], m = (sed ? /^\/((?:[^/\\]|\\[\s\S])+)\/([pd])$/ : /^\s*(!?)\s*\/((?:[^/\\]|\\[\s\S])+)\/\s*(?:\{\s*print(?:\s+\$0)?\s*;?\s*\})?\s*$/).exec(args[args.length - 1] || "");
  if (!m || (!sed && args.length > 1) || sw.some((w) => !/^-[nEr]+$/.test(w)) || (sed && sw.some((w) => w.includes("n")) !== (m[2] === "p"))) return null;
  const re = (sed ? m[1] : m[2]).replace(/\\\//g, "/"), no = sed ? m[2] === "d" : !!m[1], ext = !sed || sw.some((w) => /[Er]/.test(w));
  return (x) => { const v = /[$%\u0001\u0003]/.test(re.replace(/\$$/, "")) ? 1 : regexSays(re, ext, false, x.printed); return no ? 2 - v : v; };
}
// The words of a Where-Object's { … }, one expression — a text's own test (`$_.Name.EndsWith('.md')`) as three: what, `.EndsWith`, its value —; null: more
const RE_TEXT_TEST = /^\.(?:EndsWith|StartsWith|Contains)$/i;
function whereWords(b, ctx) {
  const out = [];
  for (let i = 0; i < b.length; i++) {
    const w = [...wholeWords(b[i], "ps", ctx)];
    if (i && b[i].depth !== b[0].depth) return null;
    if (!b[i].openParen) { out.push(...w); continue; }
    const m = /^(!?\$(?:_|PSItem)(?:\.\w+)?)(\.\w+)$/.exec(w.pop() || ""), v = b[i + 1];
    if (!m || !RE_TEXT_TEST.test(m[2]) || !v || v.length !== 1 || v.openParen || v.depth !== b[i].depth + 1) return null;
    out.push(...w, ...(m[1][0] === "!" ? ["!", m[1].slice(1)] : [m[1]]), m[2], wholeWords(v, "ps", ctx)[0]);
    i++;
  }
  return b.length ? out : null;
}
// (`-ceq`, `-cnotlike`, `-cmatch`, …: the case as it is written)
function cased(m, b, t) {
  const op = m[2].toLowerCase(), v = b[2], alt = /fullname|path/i.test(b[0]) ? t.split("/").join("\\") : t, like = (x) => globRun([...v], [...x], "*", (p, q) => p === "?" || p === q);
  const r = op === "like" ? (v.includes("[") ? 1 : like(t) || like(alt) ? 2 : 0) : op === "match" ? Math.max(regexSays(v, true, false, t), regexSays(v, true, false, alt)) : op === "in" ? (v.split(",").map((z) => z.trim()).includes(t) ? 2 : 0) : (t === v || alt === v) === (op === "eq") ? 2 : 0;
  return m[1] ? 2 - r : r;
}
// PowerShell's Where-Object, as a cut: its { … } of one expression, or its own parameters (`Name -eq 'x'`); -and, -or from left to right
function whereCut(s, args, ctx, segs) {
  let l = args;
  if (s.openBrace) { const b = whereWords(blockSegs(s, segs), ctx); if (!b) return MAYBE; l = b; } else if (l.length) l = [/^-/.test(l[0]) ? l[0] : "$_." + l[0], ...l.slice(1)];
  const parts = [[]], ops = [];
  for (const w of l) if (/^-(?:and|or)$/i.test(w)) { ops.push(w.toLowerCase()); parts.push([]); } else parts[parts.length - 1].push(w);
  const of = (x, w) => {
    const m = /^\$(?:_|PSItem)(?:\.(\w+))?$/i.exec(w), n = m ? (m[1] || "").toLowerCase() : "-";
    return n === "" ? x.printed : n === "name" || n === "pschildname" ? x.name : /^(?:fullname|(?:ps)?path)$/.test(n) ? x.full : n === "extension" ? (/\.[^.]*$/.exec(x.name) || [""])[0] : n === "basename" ? x.name.replace(/(?!^)\.[^.]*$/, "") : null;
  };
  const one = (a) => (x) => {
    const no = /^(?:!|-not$)/i.test(a[0] || ""), b = no ? [a[0].replace(/^(?:!|-not$)/i, "")].concat(a.slice(1)).filter(Boolean) : a;
    if (b.length === 1 && /^\$(?:_|PSItem)\.PSIsContainer$/i.test(b[0])) return (x.file ? 0 : 2) === (no ? 0 : 2) ? 2 : 0;
    if (b.length === 3 && RE_TEXT_TEST.test(b[1])) {
      const t = of(x, b[0]), op = b[1].slice(1).toLowerCase(), has = (y, z) => (op === "endswith" ? y.endsWith(z) : op === "startswith" ? y.startsWith(z) : y.includes(z));
      if (t === null || !b[2] || /[$\u0001\u0003]/.test(b[2])) return 1;
      const v = [t].concat(/\//.test(t) ? t.split("/").join("\\") : []).some((y) => has(y, b[2])) ? 2 : has(t.toLowerCase(), b[2].toLowerCase()) ? 1 : 0;
      return no ? 2 - v : v;
    }
    const t = b.length === 3 && !no ? of(x, b[0]) : null, m = t === null ? null : /^-[ic]?(not)?(like|eq|ne|match|in)$/i.exec(b[1]);
    if (!m || /[$\u0001\u0003]/.test(b[2].replace(/\$$/, ""))) return 1;
    if (/^-c/i.test(b[1]) && !/^-contains/i.test(b[1])) return cased(m, b, t);
    const op = m[2].toLowerCase(), v = b[2].toLowerCase(), y = t.toLowerCase(), alt = /fullname|path/i.test(b[0]) ? y.split("/").join("\\") : y;
    const r = op === "like" ? (nameTakes(v, y) || nameTakes(v, alt) ? (v.includes("[") ? 1 : 2) : 0) : op === "match" ? Math.max(regexSays(v, true, true, y), regexSays(v, true, true, alt)) : op === "in" ? (v.split(",").map((z) => z.trim()).includes(y) ? 2 : 0) : (y === v || alt === v) === (op === "eq") ? 2 : 0;
    return m[1] ? 2 - r : r;
  };
  const tests = parts.map(one);
  return (x) => tests.slice(1).reduce((v, t, i) => (ops[i] === "-or" ? Math.max(v, t(x)) : Math.min(v, t(x))), tests[0](x));
}
// A wildcard as git takes it — its `*` goes through separators — → the paths it may take (`.s*`: `.specs/roadmap.json` too)
function gitGlobs(w) {
  const P = w.split("/").map((n) => (n === "**" ? SHELL_ANY : n)), over = P.flatMap((n) => { const i = n.indexOf("*"); return i < 0 ? [n] : (i ? [n.slice(0, i + 1)] : []).concat(SHELL_ANY, "*" + n.slice(i + 1).replace(/^\*+/, "")); });
  return [P.join("/"), over.join("/")];
}
// One of git's pathspecs, its magic read (`:!x`, `:^x`, `:/x`, `:(exclude,icase)x`) → { magic, out: it leaves out what it takes, says(a path git
// prints) → 2 it takes it, 0 it does not, 1 the text does not say }. (A name takes what is below it; a `*` goes through folders, but in :(glob); a wildcard that ends in `/` takes no file.)
function gitSpec(w) {
  const m = /^:(?:\(([^)]*)\)|([!^\/]+):?|$)/.exec(w), long = m && m[1] ? m[1].split(",").map((x) => x.trim()) : [], has = (n) => long.includes(n), top = has("top") || /\//.test((m && m[2]) || "");
  const fold = has("icase"), text = w.slice(m ? m[0].length : 0), pat0 = trimSlashEnd(top ? text : text.replace(/^(?:\.\/)+/, "")), wild = RE_SHELL_WILD.test(pat0) && !has("literal"), pat = fold ? pat0.toLowerCase() : pat0, odd = /[$\u0001\u0003\\[]/.test(pat) || long.some((x) => /^(?:attr|prefix)/.test(x));
  const like = (p, t) => globRun([...p], [...t], "*", (a, b) => a === "?" || a === b);
  return { magic: !!m, out: has("exclude") || /[!^]/.test((m && m[2]) || ""), says: (path0) => {
    const t0 = path0.replace(/^(?:\.\/)+/, ""), t = fold ? t0.toLowerCase() : t0;
    if (odd) return 1;
    if (!pat || pat === "." || t === pat || t.startsWith(pat + "/")) return 2;
    return wild && !/\/$/.test(text) && (has("glob") ? globRun(pat.split("/"), t.split("/"), "**", like) : like(pat, t)) ? 2 : 0;
  } };
}
// (1.57) The state's folders grep or rg is told to leave out, by their names → { name: "any" — wherever it stands —, "here" — where it starts alone }. (rg: the last glob that takes a name decides)
function leavesSpecs(p, args) {
  let out = {};
  for (let i = 0; i < args.length && args[i] !== "--"; i++) {
    if (/^-[efmABCt]$/.test(args[i])) { i++; continue; }
    const m = (p === "rg" ? /^(?:--glob=|--glob$|-g=?)([\s\S]*)$/ : /^--exclude-dir(?:=|$)([\s\S]*)$/).exec(args[i]), v = m && (m[1] || args[++i] || "");
    if (!m) continue;
    if (p !== "rg") { for (const n of braceExpand(v)) if (namesSpecs(n)) out[n] = "any"; continue; }
    const not = /^!(\*\*\/)?(\.[a-z]+)(\/\*{0,2})?$/.exec(v);
    if (v[0] !== "!") out = {}; else if (not && namesSpecs(not[2])) out[not[2]] = not[1] || !/\*/.test(not[3] || "") ? "any" : out[not[2]] || "here";
  }
  return out;
}
// What a command lists, before any filter: listedWhole's, files alone too, and the listings of other tools — git's files, grep's and rg's that
// name the files alone, fd, du, tree, cmd.exe's dir, the text a command prints line by line
function producedItems(s, mode, ctx, alone) {
  const held = byMore(ctx) && mode === "ps" && s.length === 1 ? calledItems(s, mode, ctx) : null; // (1.57: `& $f | …`)
  if (held) return held;
  if (mode === "ps" && s.length === 1 && /^\$[A-Za-z_]\w*(?:\.\w+)?$/.test(s[0]) && !s.openParen) return [[s[0], {}]]; // (`$list | …`)
  const words = wholeWords(s, mode, ctx), called = calledItems(words, mode, ctx), k = programAt(words, words.raw), p = k >= 0 ? approvalProgram(words[k]) : "", args = words.slice(k + 1);
  if (called) return called;
  if (byMore(ctx) && mode === "bash" && p === "dirname" && args.length) return args.flatMap((w) => { const t = heldText(w, mode, ctx); return t.includes(SHELL_VAR) ? [] : parentItems(t, mode, ctx); }); // (1.57)
  if (words.length === 1 && words[0].includes(MARK)) return [[words[0], {}]]; // (`$( … ) | …`)
  if (mode === "cmd" && p === "dir") {
    const deep = args.some((w) => /^\/(?:\S*\/)?s(?:\/|$)/i.test(w)), dirs = args.filter((w) => !/^\//.test(w)), l = { files: args.some((w) => /^\/a-d$/i.test(w)), dirs: args.some((w) => /^\/a:?d$/i.test(w)), all: true };
    return (dirs.length ? dirs : ["."]).flatMap((d) => (RE_SHELL_WILD.test(d) ? [[deep ? (trimSlashEnd(dirPart(d)) || ".") + "/" + SHELL_ANY + "/" + d.slice(dirPart(d).length) : d, deep ? l : { ...l, bare: true }]] : [[trimSlashEnd(d) + (deep ? "/" + SHELL_ANY : "") + "/*", deep ? l : { ...l, bare: true }]]));
  }
  const got = mode === "bash" && p === "printf" ? [] : listedWhole(s, mode, ctx, alone, true); // (printf: the text it puts together, below)
  // (`ls <a file>` prints its path as it is given)
  if (got.length && p === "ls" && mode === "bash") got.push(...args.filter((w) => !/^-/.test(w) && !RE_SHELL_WILD.test(w)).map((w) => [w, { files: true }]));
  if (got.length) return got.flatMap(([t, l]) => (/\s/.test(t) && mode !== "ps" && !l.find ? t.trim().split(/\s+/).map((w) => [w, l]) : [[t, l]]));
  const below = (list, l0 = {}) => (list.length ? list : ["."]).flatMap((d) => { const l = d ? l0 : { ...l0, nowhere: true }; return [[d, l], [(trimSlashEnd(d) || "/") + "/" + SHELL_ANY + "/*", { all: true, ...l }]]; }) /* (nowhere: a word of no known text, reachStarts) */, given = (a, takes) => shellOperands(a, 0, new Set(takes || [])).pos.map((i) => a[i]);
  if (p === "git") {
    const i = args.indexOf("ls-files"), rest = i < 0 ? [] : args.slice(i + 1);
    // (1.57: the files a diff, a status or a log names, by the paths given behind `--`, or one that names .specs/)
    const sub = i < 0 && byMore(ctx) ? args.findIndex((w) => !/^-/.test(w)) : -1, more = args.slice(sub + 1);
    if (sub >= 0 && (args[sub] === "status" ? more.some((w) => /^(?:--porcelain(?:=\S*)?|--short|-[a-z]*s[a-z]*)$/.test(w)) : /^(?:diff|diff-tree|diff-index|show|log)$/.test(args[sub]) && more.some((w) => /^--name-(?:only|status)$/.test(w)))) {
      const at = more.indexOf("--");
      return below(more.filter((w, n) => (at >= 0 && n > at) || namesSpecs(w.split(/[\\/]/)[0])), { files: true, cuts: [MAYBE] });
    }
    if (i < 0 || args.slice(0, i).some((w) => !/^-/.test(w))) return [];
    const l = { files: true, cuts: rest.some((w) => /^-[A-Za-z]*[modiu]|^--(?:modified|others|deleted|ignored|unmerged)/.test(w)) ? [MAYBE] : [] };
    // (what it is given: a folder or a file; a wildcard — `*.js` alone is not the whole tree —; with git's own magic, the tree's files those take)
    const specs = given(rest, ["-x", "-X", "--exclude", "--exclude-from"]).map((w) => ({ w, ...gitSpec(w) })), out = specs.filter((x) => x.out), asked = specs.filter((x) => !x.out), all = asked.map((x) => x.w), wild = (w) => RE_SHELL_WILD.test(w), named = all.filter((w) => !wild(w));
    if (out.length) l.cuts = l.cuts.concat((x) => 2 - Math.max(...out.map((y) => y.says(x.printed))));
    if (asked.some((x) => x.magic)) return below([], { ...l, cuts: l.cuts.concat((x) => Math.max(...asked.map((y) => y.says(x.printed)))) });
    return (named.length || !all.length ? below(named, l) : []).concat(all.filter(wild).flatMap(gitGlobs).map((w) => [w, { ...l, all: true }]));
  }
  if (/^(?:[ef]?grep|rg|ag)$/.test(p)) {
    const names = args.some((w) => /^-[A-Za-z]*[lL]/.test(w) || /^--files(?:-with(?:out)?-match(?:es)?)?$/.test(w)), only = [], rest = [];
    if (!names) return [];
    for (let i = 0; i < args.length; i++) { const m = /^(?:--include|--glob|-g)(?:=([\s\S]*))?$/.exec(args[i]); if (m) only.push(m[1] !== undefined ? m[1] : args[++i] || ""); else rest.push(args[i]); }
    const pos = given(rest, ["-e", "--regexp", "-f", "-m", "-A", "-B", "-C", "-t", "--type", "--exclude", "--exclude-dir"]);
    const dotless = /^(?:rg|ag)$/.test(p) && !rest.some((w) => /^(?:--hidden|-[A-Za-z]*[u.][A-Za-z.]*|--unrestricted)$/.test(w)); // (1.57: they enter no folder whose name starts with a dot)
    return below(rest.some((w) => /^(?:-e|--regexp|--files$)/.test(w)) ? pos : pos.slice(1), { files: true, dotless, leaves: leavesSpecs(p, args), only: only.length && only.every((g) => g[0] !== "!") ? only : null, cuts: [MAYBE] });
  }
  if (p === "fd" || p === "fdfind") return below(given(args, ["-e", "--extension", "-t", "--type", "-d", "--max-depth", "-E", "--exclude"]).slice(1), { cuts: [MAYBE], dotless: !args.some((w) => /^(?:--hidden|-[A-Za-z]*[Hu][A-Za-z]*|--unrestricted)$/.test(w)) });
  if (p === "du" || p === "tree") return below(given(args, ["-L", "-P", "-I", "-d"]), { any: true });
  const text = mode === "ps" ? null : shellProducedText(Object.assign(words.map((w) => shellVarText(w, ctx.vars, ctx)), { raw: words.raw, docs: s.docs, herestrings: s.herestrings }));
  return text === null ? [] : (p === "printf" ? text.replace(/\\0+/g, "\n") : text).trim().split(/\s+/).filter(Boolean).slice(0, 256).map((w) => [w, {}]);
}

// ---- What a simple command does to files by other names than the readings before know (these two readings alone): a remover of a package, a
// trash, an archiver that deletes what it packs, a method of a file's own object
const RE_DOT_DIR = /(?:^|[\\/])\.(?:specs|[^\\/]*[*?[{])[^\\/]*[\\/]/i;
function otherOps(words, raw, mode, ctx, up) {
  const k = programAt(words, raw), p = k >= 0 ? approvalProgram(words[k]) : "", args = words.slice(k + 1), gone = (l) => (l.length ? [{ op: "replace", paths: l.map((t) => [t, t]), deep: true }] : []);
  const pos = (takes) => shellOperands(args, 0, new Set(takes || [])).pos.map((i) => args[i]), piped = words.slice(0, Math.max(k, 0)).some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w))) && words.pipeFrom;
  // (xargs: what it reads — behind what the command names itself, where it does not say where they go)
  const named = args.some((w) => w.includes("{}")), taken = (l) => gone(l).concat(piped && (!l.length || (byMore(ctx) && !named)) ? [{ op: "piped", kind: "replace", producer: words.pipeFrom, deep: true }] : []);
  // (they open a wildcard themselves, `**` at any depth — but in no folder whose name starts with a dot that the pattern does not name)
  if (/^(?:rimraf|del-cli)$/.test(p) || (mode === "bash" && p === "del")) return taken(pos().map((w) => (RE_DOT_DIR.test(w) ? w.split("/").map((n) => (n === "**" ? SHELL_ANY : n)).join("/") : w)));
  if (/^(?:trash|trash-put)$/.test(p)) return taken(pos());
  // (`xargs rm -f x`, `xargs -I{} rm -f x {}`: shellSegOps' has x alone)
  if (byMore(ctx) && piped && /^(?:rm|tee|truncate|shred|sponge)$/.test(p) && (!named || args.includes("{}")) && pos().some((w) => w !== "{}")) return [{ op: "piped", kind: p === "rm" ? "replace" : "write", producer: words.pipeFrom, deep: p === "rm" && args.some((w) => /^-[a-z]*r|^--r/i.test(w)) }];
  if (p === "gio" && /^(?:trash|remove)$/.test(args[0] || "")) return taken(pos().slice(1));
  if (/^(?:tar|bsdtar|gtar)$/.test(p) && args.includes("--remove-files")) return taken(pos(["-f", "--file", "-C", "-cf", "-czf", "-cvf", "-czvf", "-cjf", "-cJf", "-T", "-X", "--exclude"]));
  if (p === "zip" && args.some((w) => /^-[A-Za-z]*m|^--move$/.test(w))) return taken(pos(["-x", "-i", "-b", "-t", "-n"]).slice(1));
  if (/^(?:gzip|bzip2|xz|lzma|zstd|lz4|compress)$/.test(p)) return args.some((w) => /^-[A-Za-z0-9]*[cdkltV]|^--(?:stdout|keep|decompress|list|test|uncompress|to-stdout|help|version)/.test(w)) || (/^(?:zstd|lz4)$/.test(p) && !args.includes("--rm")) ? [] : taken(pos(["-S", "--suffix", "-T"])).map((o) => ({ ...o, deep: false }));
  if (/^7z[ar]?$/.test(p) && args.some((w) => /^-sdel$/i.test(w))) return taken(pos().slice(2));
  // (xargs hands what it reads to a mover that has its folder already: `mv -t /tmp/x`)
  if (piped && /^(?:mv|cp|install)$/.test(p) && args.some((w) => /^(?:-t|--target-directory)/.test(w)) && !args.some((w) => w.includes("{}"))) return p === "mv" ? [{ op: "piped", kind: "replace", producer: words.pipeFrom, deep: true }] : [];
  // (…and one that names it where it wants: `-I{} mv {} /tmp/x`, `cp x {}`)
  if (piped && /^(?:mv|move|cp|copy|install|ln)$/.test(p)) {
    const l = args.filter((w) => !/^-/.test(w)), dest = l[l.length - 1] || "";
    if (!args.some((w) => w.includes("{}"))) return l.length === 1 ? [{ op: "piped", kind: "write", producer: words.pipeFrom }] : []; // (`xargs cp x`: onto what it reads)
    return (/^m/.test(p) ? gone(l.slice(0, -1).filter((w) => w.includes("{}"))) : []).concat(dest.includes("{}") ? [{ op: "write", paths: [[dest, dest]] }, { op: "into", paths: [[dest, dest]], sources: l.slice(0, -1).map((w) => [w, w]) }] : []);
  }
  // (`… | % Delete`: each item's own method)
  if (mode === "ps" && words.pipeFrom && /^(?:foreach-object|foreach|%)$/.test(p) && /^(?:Delete|MoveTo)$/i.test(args[0] || "")) return [{ op: "piped", kind: "replace", producer: words.pipeFrom, deep: true }];
  const m = mode === "ps" && words.openParen && words.length === 1 ? /^(\$[\w:]+(?:\.(?:FullName|Directory))?)?\.(Delete|MoveTo)$/i.exec(words[0]) : null;
  if (!m) return [];
  return m[1] ? gone([m[1]]) : up && up.lex === words.lex && up.depth > words.depth ? [{ op: "piped", kind: "replace", producer: up, deep: true, level: up.brace || 0 }] : [];
}

// What a ( … ) gives to a redirection, or to a method of .NET's own: the text it is put together as (`> (Join-Path …)`, `[IO.File]::Delete(('a' + 'b'))`)
function groupOps(words, ctx) {
  const s = ctx.segsNow ? ctx.segsNow[words.idx] : null, net = s && s.openParen ? s.find((w) => RE_NET_FILE.test(w)) : null;
  if (!net && !(s && s.writesGroup)) return [];
  const t = net ? netArgs(s, ctx) : psGroupText(s, ctx, 0);
  return net ? netFileOps(RE_NET_FILE.exec(net), [t]) : [{ op: "write", paths: [[t, t]] }];
}
// (its arguments, a comma between: `Copy('x', (Join-Path …))`, `WriteAllText((gci …).FullName, 'x')`)
function netArgs(s, ctx) {
  const segs = ctx.segsNow, g = segs[s.idx + 1], d = s.depth + 1;
  if (!g || g.lex !== s.lex || g.depth < d) return "";
  if (g.depth === d) return g.openParen && /,$/.test(g[g.length - 1] || "") ? psParts(g, 0, ctx, 0).map((x) => x.w).join(" ") : psGroupText(s, ctx, 0);
  let j = s.idx + 1;
  while (segs[j] && segs[j].lex === s.lex && segs[j].depth > d) j++;
  const rest = segs[j] && segs[j].lex === s.lex && segs[j].depth === d && /^(?:\.(?:FullName|(?:Provider)?Path|PSPath))?,/i.test(segs[j][0] || "") ? segs[j].join(" ").replace(/^[^,]*,/, "") : null;
  return rest === null ? psGroupText(s, ctx, 0) : psGroupText(Object.assign([], s, { depth: d, to: j }), ctx, 0) + "," + rest;
}

// ---- The readings' record. A text that names .specs/ or .guardian/ is judged where it is read (W.acts: by the folder it stands in), as the readings
// before judge one (shellOpActions: the same accepts); any other with a wildcard, and each item of a listing, for each project (W.reach).
const REACH_TEXTS = 16384, REACH_WORK = 262144;
const RE_STATE_NAME = /(?:^|[\\/])(?:roadmap\.json|\.state\.json|observed\.jsonl)$/i;
const namesSpecs = (n) => /^\.(?:specs|guardian)$/i.test(n), shortSpecs = (n, win) => win && n.includes("~") && (mayShortOf(n, ".specs") || mayShortOf(n, ".guardian")), isSpecs = (n, win) => namesSpecs(n) || shortSpecs(n, win);
const RE_REF = /[$%\u0001]/; // (what no text gives)
// What f reads on bounds of their own (key: whose): what it spends is not taken from the folders' reading; past them W.reachOver
function ownBounds(ctx, key, f) {
  const W = ctx.wholes, all = W.spent || (W.spent = {}), from = all[key] || { left: REACH_TEXTS, work: REACH_WORK, ctx: 0 };
  if (from === true) return f();
  const was = { left: W.left, work: W.work, over: W.over }, own = { work: ctx.work, workOut: ctx.workOut, tooLong: ctx.tooLong };
  all[key] = true;
  Object.assign(W, { left: from.left, work: from.work, over: null });
  Object.assign(ctx, { work: from.ctx, workOut: false, tooLong: null });
  try { return f(); } finally {
    all[key] = { left: W.left, work: W.work, ctx: ctx.work || 0 };
    if (W.over || ctx.tooLong) W.reachOver = true;
    Object.assign(W, was); Object.assign(ctx, own);
  }
}
// The operations of a simple command (ops: shellSegOps', otherOps') on bounds of their own: what they spend is not taken from the folders' reading.
// Past them, too long to read where the command names the spec state at all (W.reachOver: reachTakes).
function noteReach(ops, mode, ctx, level) {
  const W = ctx.wholes;
  if (W.reachOver || !ops.length) return;
  ownBounds(ctx, "reach", () => {
    for (const o of ops) {
      if (W.over || ctx.tooLong) break;
      const as = o.unix ? "bash" : mode; // (1.57: what a wildcard takes there)
      if (o.op === "items") { for (const [t, l] of o.items) reachItem({ op: o.kind, deep: o.deep }, { pre: l.pre, t, l, post: l.post }, mode, ctx); continue; }
      if (o.op === "piped") { const its = o.report ? [] : listedItems(o.producer, mode, ctx, o.level !== undefined ? o.level : level); if (!o.report && !its.some(([t]) => t && !t.includes(SHELL_VAR))) notePiped(o.producer, mode, ctx); for (const [t, l] of its) reachItem({ op: o.kind, deep: o.deep }, { pre: l.pre || "", t, l, post: l.post || "" }, mode, ctx); continue; }
      if (o.cross || o.produced || !/^(?:write|replace|into|link|under|whole)$/.test(o.op)) continue;
      const q = o.op === "whole" ? { op: "replace", deep: true } : o.op === "under" ? { op: o.kind || "write" } : o, sources = o.sources ? o.sources.flatMap((p) => wholeTexts(p[0], mode, ctx) || []).slice(0, 256) : null;
      for (const t of new Set((o.op === "whole" ? o.takes : o.paths || []).flat())) {
       const parts = [], all = wholeTexts(t, mode, ctx, parts) || [], listed = all.some((x) => x.includes(MARK));
       notePath(t, all, parts, o, as, ctx); // (1.58)
       for (const a0 of all) {
        const a = a0.replace(/^of=/i, ""), wild = RE_SHELL_WILD.test(a); // (dd's)
        if (q.op === "write" && /[\\/]$/.test(a)) continue; // (a folder: no file of that name is written — `into` says what lands in it)
        if (listed && wild && !a.includes(MARK)) continue; // (a loop over a listing: its items as the folders' reading has them — here they are read with their filters)
        const its = itemsIn(a, mode, ctx);
        // (files copied into each folder a wildcard takes or a listing gives: the name each gets there — with what it holds, a move too: a file by its name)
        const names = o.op === "into" && sources && sources.length && sources.every((s) => !s.includes(SHELL_VAR) && !RE_SHELL_WILD.test(s) && (!o.recursive || RE_STATE_NAME.test(s))) ? sources.map((s) => "/" + trimSlashEnd(s).replace(/^[\s\S]*[\\/]/, "")) : [];
        if (its) { for (const x of its) { reachItem(q, x, as, ctx); for (const n of names) reachItem({ op: "write" }, { ...x, post: trimSlashEnd(x.post) + n }, as, ctx); } continue; }
        // (a remover's own filters)
        if (wild && q.op === "replace" && (o.only || (o.except && o.except.length))) { reachItem(q, { pre: "", t: a, l: { only: o.only, except: o.except, cuts: [] }, post: "" }, as, ctx); continue; }
        if (wild && names.length) { for (const n of names) reachText({ op: "write" }, trimSlashEnd(a) + n, as, ctx); continue; }
        reachText({ ...q, sources: sources && sources.map((s) => [s, s]) }, o.op === "under" ? dirPart(a) + SHELL_ANY + "/" + a.slice(dirPart(a).length) : a, as, ctx);
        // (a .specs folder copied into the project's own: its files over the project's — anywhere else, a backup)
        if (o.op === "into" && o.recursive && !o.native && sources && sources.some((s) => /(?:^|[\\/])\.specs[\\/]*$/i.test(s) && !(o.contents && /[\\/]$/.test(s)))) reachText({ op: "replace", deep: true, own: true }, trimSlashEnd(a) + "/.specs", as, ctx);
       }
      }
    }
  });
}
// One resolved text (its cost counted where it was made: wholeTexts, reachItem). The folder it stands in: where the command runs, or — after a cd no text follows — what it names itself
function reachText(o, a, mode, ctx) {
  const W = ctx.wholes, win = ctx.win;
  if (!a || a.includes(SHELL_VAR) || a.includes(MARK) || a[0] === "~") return;
  const x = win ? winPathTrim(a) : a, abs = gitAbs(fsPosix(x, win, W));
  if (ctx.lost && ctx.cwds && !abs) { const all = ctx.cwds; try { ctx.cwds = null; for (const [t, l] of all) reachItem(o, { pre: "", t, l, post: (byMore(ctx) && l.post ? trimSlashEnd(l.post) : "") + "/" + x }, mode, ctx); } finally { ctx.cwds = all; } } // (`cd "$d"` in a loop: each folder it goes to)
  const g = abs ? fsPosix(x, win, W) : ctx.lost ? fsPosix(x, win, W).replace(/^(?:\.\/)+/, "") : fsJoin(wholeAt(ctx), x, win, W), G = g.split("/"), at0 = !ctx.lost || abs, i = G.findIndex((n) => (at0 ? namesSpecs(n) : isSpecs(n, win)));
  // (by what may be its 8.3 name alone: for each project, the disk asked)
  if (i < 0 || o.own) { if (at0 && (o.own || RE_SHELL_WILD.test(g) || G.some((n) => shortSpecs(n, win)))) W.reach.push({ ...o, g: G, mode }); return; }
  const text = g + (/[\\/]$/.test(x) && !g.endsWith("/") ? "/" : ""), acts = judged(o, text, mode, win);
  if (!acts.length) return;
  const at = G.slice(0, i).join("/");
  W.acts.set(at, (W.acts.get(at) || []).concat(acts));
}
const judged = (o, text, mode, win) => shellOpActions({ op: o.op, paths: [[text, text]], sources: o.sources || undefined, recursive: o.recursive, contents: o.contents, archive: o.archive, native: o.native }, mode, { vars: Object.create(null), cwd: "", win, base: null, disk: null, moreDisk: null });
// An item of a listing: one written out, with no filter, is a text like any other (one that counts as a file alone: the disk says)
function reachItem(o, x, mode, ctx) {
  if (o.op !== "write" && o.op !== "replace") return;
  const W = ctx.wholes, win = ctx.win, inner = x.t.includes(MARK) ? itemsIn(x.t, mode, ctx) : null;
  // (find, or PowerShell's listing, started at what another listing gives, a path each — a file there: itself)
  if (inner) { for (const y of inner) if (!y.l.find && !y.l.any) {
    const l = { ...x.l, cuts: (x.l.cuts || []).concat(y.l.cuts || []) };
    reachItem(o, { ...x, t: y.pre + y.t + y.post, l }, mode, ctx);
    if (mode === "ps" && !x.l.find && /^[\\/](?:\u0002[\\/])?[^\\/]*$/.test(y.post)) reachItem(o, { ...x, t: y.pre + y.t, l: { ...l, files: true } }, mode, ctx);
  } return; }
  if (o.op === "write" && /[\\/]$/.test(x.post || x.t)) return; // (a folder: no file of that name is written, as a text's)
  const plain = !x.l.find && !x.l.files && !x.l.up && !RE_SHELL_WILD.test(x.t) && !x.l.any && !(x.l.cuts || []).length;
  if (--W.left < 0) { W.over = "texts"; return; }
  if (plain) { if (shellWork(ctx, ctx.cwd.length + 1)) reachText(o, x.pre + x.t + x.post, mode, ctx); return; }
  if (!(x.pre + x.t)) return;
  if ([x.pre, x.t, x.post].some((t) => t.includes(SHELL_VAR) || t.includes(MARK)) || (x.pre + x.t)[0] === "~") return;
  const e = { op: o.op, deep: o.deep, item: x, mode, at: ctx.lost ? null : wholeAt(ctx), aside: ctx.aside };
  if (byMore(ctx)) { // (1.57: the same listing, taken the same way, again — in the same folders: those a cd in a loop goes to)
    const at = ctx.lost && ctx.cwds, keyOf = W.alike || (W.alike = alikeKey(true)), ins = W.ins || (W.ins = new Map()), had = W.had || (W.had = new Set());
    if (at && !ins.has(at)) ins.set(at, keyOf(at));
    const key = keyOf(e) + (at ? ins.get(at) : "");
    if (had.has(key)) return;
    had.add(key);
  }
  W.reach.push(e);
  // (made in a folder a loop goes into: in each of them)
  if (ctx.lost && ctx.cwds && !gitAbs(fsPosix(win ? winPathTrim(x.pre + x.t) : x.pre + x.t, win, W))) for (const [t, l] of ctx.cwds) {
    if (l.find || l.up) continue; // (1.57: a folder find gives — what is found in it is not followed)
    if (--W.left < 0) { W.over = "texts"; return; }
    W.reach.push({ ...e, at: t, in: isFiltered(l) ? l : null });
  }
}
// Does a listing hand on only some of what it lists, by a filter of its own? (a count may keep any of them)
const isFiltered = (l) => !!(l.up || (l.cuts && l.cuts.some((c) => c !== COUNT)) || l.only || (l.except && l.except.length));

// (its listing leaves .specs out — `--exclude-dir=.specs` —, by a pattern that says where it starts: where that is the project's folder)
const leftOut = (e, n, N, to) => { const leaves = (e.item.l.leaves || {})[n]; return leaves === "any" || (leaves === "here" && e.at !== null && /^(?:\.\/)*(?:\.|\u0002\/\*)?$/.test(e.item.pre + e.item.t) && to(e.at).split("/").filter(Boolean).join("/").toLowerCase() === N.join("/").toLowerCase()); };

// ---- For one project: what of it the command reaches → { acts, later }. later: the disk may say so (disk false).
const REACH_STEPS = 1048576; // (what the decision of one project may ask: each listing × each piece of its state)
const FEATURE = "_"; // (a project whose .specs/ cannot be read: some feature's name)
function reachTakes(W, project, disk, sub, keep) {
  const win = W.win, R = typeof project === "string" ? gitPosix(project.trim(), win) : "", fold = (t) => (win ? t.toLowerCase() : t), out = [];
  if (!gitAbs(R) || R.includes(SHELL_VAR)) return { acts: out, later: false };
  if (W.reachOver && W.names && !sub && (!W.more || W.deep)) return { acts: [{ kind: "unreadable", why: "too-long", expanded: "paths", length: REACH_TEXTS, source: "shell" }], later: false };
  for (const [at, acts] of W.acts) if (!sub || fold(at) === fold(R)) out.push(...acts);
  const split = (t) => t.split("/").filter(Boolean), names = split(R), lists = W.reach.filter((e) => e.item && mayName(e, W));
  let later = false, held = null;
  const state = () => held || (held = stateOf(R));
  const below = (e, rels) => {
    for (const rel of rels) {
      const may = firstMay(rel, win, disk ? R : null);
      if (!may) continue;
      // (a remover's wildcard takes what is there: `**/dist` is no feature's folder where none has that name)
      if (may !== true || (!disk && e.op === "replace" && !e.own && RE_SHELL_WILD.test(rel))) later = true;
      else if (e.op !== "replace" || e.own || !RE_SHELL_WILD.test(rel) || state().some((q) => takesState(rel.split("/"), q, e.deep, win))) out.push(...judged(e, rel, e.mode, win));
    }
  };
  for (const e of W.reach) if (e.g) below(e, belowProject(e.g.filter(Boolean), names, win));
  // (1.57: a listing above .specs/ whose filter the text does not decide; 2: in a command left running behind the call — or what the third reading did not read to its end)
  let maybe = W.past && W.names && !sub ? 1 : 0;
  if (out.length || (!disk && !lists.length)) return { acts: out, later: later && !out.length, maybe };
  if (!disk) return { acts: out, later: true };
  // The project by its text and, where it is another by its real path — a link, an 8.3 name —, by that one too: [its names, what it makes of a path of the command's]
  const real = diskFolder({ win }), from = W.from, r2 = lists.length || sub ? real(R) : R, f2 = lists.length || sub ? real(from) : from, ways = [[names, (d) => d]], kids = kidsOf(R, W);
  if (fold(r2) !== fold(R)) ways.push([split(r2), (d) => (fold(d).startsWith(fold(from)) ? f2 + d.slice(from.length) : d)]);
  // → past the budget?
  const look = (by) => {
    for (const e of lists) for (const q of state()) {
      if (!(q.file || (e.deep && e.op === "replace"))) continue;
      if (W.steps < 0) return true;
      for (const [N, to] of by) {
        const v = e.item.l.up ? upSays(e, N, q, to, W, kids) : itemSays(e, N, q, to, W);
        if (v.say === 2 || (v.say === 1 && v.inside)) { out.push(q.act); break; }
        if (v.say === 1 && !e.item.l.dotless && !leftOut(e, q.rel[0], N, to) && (!keep || keep([q.act]).length)) maybe = Math.max(maybe, e.aside ? 2 : 1);
      }
    }
    return false;
  };
  // (a project's own budget: what the folders' reading asked is not taken from it. 1.57: the third reading's, and that of a project only it knows: the one it shares)
  if (!W.more && !onlyMore(W, R, sub)) {
    if (lists.length) W.steps = REACH_STEPS;
    if (look(ways)) return { acts: sub ? out : out.concat([{ kind: "unreadable", why: "too-long", expanded: W.names ? "paths" : "folders", length: REACH_TEXTS, source: "shell" }]), later: false, maybe: 0 };
    ways.length = 0; // (looked at)
    if (out.length) return { acts: out, later: false, maybe };
  }
  // (1.57) …then what else the same entries say, on the budget the third reading has: the command's own folder by its real path — a project found below it is known by
  // that —, and `*/.specs/…`, for a project found there
  return onShared(W, () => {
    let past = ways.length > 0 && look(ways);
    const under = (d) => fold(d) === fold(from) || fold(d).startsWith(trimSlashEnd(fold(from)) + "/"), by = [split(r2), (d) => (under(d) ? f2 + d.slice(from.length) : d)], other = fold(f2) !== fold(from), at = other || fold(r2) !== fold(R) ? [[names, (d) => d], by] : [[names, (d) => d]];
    const isIt = (t) => at.some(([N, to]) => { const A = split(to(t)); return (A.length === N.length && A.every((n, i) => fold(n) === fold(N[i]))) || (RE_SHELL_WILD.test(t) && belowProject(A.concat("x"), N, win).includes("x")); });
    if (sub) for (const [t, acts] of W.acts) if (isIt(t)) out.push(...acts);
    if (at.length > 1) for (const e of W.reach) if (e.g) below(e, belowProject(split(by[1](e.g.join("/"))), by[0], win));
    if (other && !past) past = look([by]);
    // (the project's own folder, or one above it, as the folder of an item)
    for (const e of lists) if (e.item.l.up && e.deep && e.op === "replace" && W.steps >= 0) for (const [N, to] of at) if (aboveProject(N, e.item.l.up, shellDown("specs")).some((x) => upSays(e, x.N, x.q, to, W, kids).say === 2)) { out.push(shellDown("specs")); break; }
    return { acts: out, later: false, maybe: past ? Math.max(maybe, 1) : maybe };
  });
}
// (1.57) Is this a project only the third reading knows (wholeProjects)? What any reading asks of one, as what the third asks of any, comes off one budget for
// the whole decision (W.shared): the two before it keep theirs
const onlyMore = (W, R, sub) => !!(sub && W.shared && W.shared.near && W.shared.near.has(W.win ? R.toLowerCase() : R));
function onShared(W, run) {
  const { shared } = W, was = W.steps;
  W.steps = shared.steps;
  try { return run(); } finally { shared.steps = W.steps; W.steps = was; }
}
// The state a project keeps, what of it is there: roadmap.json, each feature's .state.json and observed log, dev-guardian's baseline; and the
// folders that hold it. (One the disk does not answer for is taken as there.)
const missing = (e) => e && (e.code === "ENOENT" || e.code === "ENOTDIR");
function stateOf(R) {
  const out = [], there = (rel) => { try { fs.lstatSync(R + "/" + rel.join("/")); return true; } catch (e) { return !missing(e); } };
  const put = (rel, file, act) => { if (act && there(rel)) out.push({ rel, file, act }); }, guarded = (rel) => { const h = approvalGuardedFile(rel.join("/")); put(rel, true, h && shellHit(h)); };
  const folders = (rel) => { try { return fs.readdirSync(R + "/" + rel.join("/"), { withFileTypes: true }).filter((x) => x.isDirectory()).slice(0, 512).map((x) => rel.concat(x.name)); } catch (e) { return missing(e) ? [] : [rel.concat(FEATURE)]; } };
  guarded([".specs", "roadmap.json"]);
  put([".specs"], false, shellDown("roadmap"));
  // (a feature's folder, and one a folder of features holds)
  for (const f of folders([".specs"])) for (const rel of [f].concat(/^\./.test(f[1]) || f[1] === "steering" ? [] : folders(f))) {
    if (rel[rel.length - 1] === ".execution") continue;
    put(rel, false, shellDown("specs"));
    guarded(rel.concat(".state.json"));
    guarded(rel.concat(".execution", "observed.jsonl"));
  }
  guarded([".specs", ".execution", "observed.jsonl"]);
  guarded([".specs", "guardian.cjs"]);
  guarded([".guardian", "baseline.json"]);
  put([".guardian"], false, shellDown("guardian-baseline"));
  return out;
}
// Does a path with wildcards below the project take one of them — it, or (deep) a folder that holds it?
function takesState(P, q, deep, win) {
  const same = (p, n) => n === FEATURE || nameTakes(p, n) || (win && p.includes("~") && mayShortOf(p, n));
  if (!deep) return q.file && globRun(P, q.rel, SHELL_ANY, same);
  return q.rel.some((n, i) => globRun(P, q.rel.slice(0, i + 1), SHELL_ANY, same));
}
// May the first name of a path below the project be .specs or .guardian? (`dist/*`: never, whatever the wildcard takes.) "disk": by an 8.3 name,
// the disk says whose (R: the project's folder, asked)
function firstMay(rel, win, R) {
  const n = rel.split("/")[0];
  if (shortSpecs(n, win)) { if (R === null) return "disk"; const l = [longPath(R + "/" + n, win, SHORT_DISK_UP)].flat(); return l.some((x) => !x || namesSpecs(gitPosix(x, win).replace(/^[\s\S]*\//, ""))); }
  return n === SHELL_ANY || namesSpecs(n) || (RE_SHELL_WILD.test(n) && (nameTakes(n, ".specs") || nameTakes(n, ".guardian")));
}
// May an item of a listing be one of the state's, by its last name alone? (`*.log`: never; a folder removed whole, find's, one with text
// after it: the disk says)
const STATE_NAMES = ["roadmap.json", ".state.json", "observed.jsonl", "guardian.cjs", "baseline.json"];
function mayName(e, W) {
  const { win } = W, { pre, t, l, post } = e.item, last = fsPosix(win ? winPathTrim(pre + t) : pre + t, win, W).replace(/^[\s\S]*\//, "");
  if ((e.deep && e.op === "replace") || l.find || l.any || l.up || post) return true;
  return STATE_NAMES.some((n) => (nameTakes(last, n) || (win && last.includes("~") && mayShortOf(last, n)) || RE_REF.test(last)) && (!l.only || l.only.some((o) => RE_REF.test(o) || nameTakes(o, n))));
}
// A path with wildcards, from its root → what it may name below the project's folder: the rest after the names that may be the project's
function belowProject(G, names, win) {
  const same = (p, n) => nameTakes(p, n) || (win && p.includes("~") && mayShortOf(p, n)), any = G.indexOf(SHELL_ANY), j = any < 0 || any > names.length ? names.length : any, out = [];
  if (G.length <= j || !names.slice(0, j).every((n, i) => same(G[i], n))) return out;
  if (j === names.length) return [G.slice(j).join("/")];
  const rest = G.slice(j + 1);
  out.push([SHELL_ANY].concat(rest).join("/"));
  for (let k = 0; k < rest.length && k <= names.length - j; k++) if (rest.slice(0, k).every((p, i) => same(p, names[names.length - k + i]))) out.push(rest.slice(k).join("/"));
  return out;
}
// Does find's expression name a file so, whole?
const findNames = (f, name) => (f.names || (f.names = new Set([...JSON.stringify(f.expr).matchAll(/\["name","([^"\\]+)"/g)].map((m) => m[1].toLowerCase())))).has(name.toLowerCase());
// Does a listing hand on one of the project's names (N: the project's folder; q: what of its state)? → { say: 0, 1 the text does not say, 2;
// inside: the listing starts in .specs/ or .guardian/ itself }
function itemSays(e, N, q, to, W) {
  const win = W.win, { pre, t, l, post } = e.item, none = { say: 0, inside: false }, split = (s) => s.split("/").filter(Boolean), T = N.concat(q.rel);
  W.steps -= T.length + 4;
  // what stands after the item: text glued to its last name, then names below it
  const p1 = post ? gitPosix(post, win) : "", glue = /^[^/]*/.exec(p1)[0], tail = split(p1.slice(glue.length)), same = (a, b) => nameTakes(a, b) || (win && a.includes("~") && mayShortOf(a, b));
  if (tail.length >= T.length || !tail.every((n, i) => same(n, T[T.length - tail.length + i])) || (tail.length && l.files)) return none;
  const I = T.slice(0, T.length - tail.length), last = I[I.length - 1];
  if (glue) { if (!last.toLowerCase().endsWith(glue.toLowerCase()) || last.length === glue.length) return none; I[I.length - 1] = last.slice(0, last.length - glue.length); }
  const file = q.file && !tail.length, x = win ? winPathTrim(pre + t) : pre + t, abs = gitAbs(fsPosix(x, win, W));
  let g;
  if (abs || e.at !== null) g = to(abs ? fsPosix(x, win, W) : fsJoin(e.at, x, win, W));
  else { const s = split(fsPosix(x, win, W)), i = s.findIndex((n) => isSpecs(n, win)); if (i < 0) return none; g = "/" + N.concat(s.slice(i)).join("/"); } // (after a cd no text follows: by the .specs/ it names)
  const P = split(g), fixed = P.findIndex((n) => RE_SHELL_WILD.test(n)), start = fixed < 0 ? P : P.slice(0, fixed), in0 = start.length > N.length && N.every((n, i) => same(start[i], n)) && isSpecs(start[N.length], win);
  // (in a folder a loop goes into: one its listing's own filters hand on; what the listing prints starts below it)
  const atWild = !abs && e.at !== null && RE_SHELL_WILD.test(e.at), A = e.in || atWild ? split(to(e.at)) : null;
  if (e.in && (I.length < A.length || !itemSays({ mode: e.mode, item: { pre: "", t: e.at, l: e.in, post: "" }, at: null }, N, { rel: I.slice(N.length, A.length), file: false }, to, W).say)) return none;
  const typed = fsPosix(l.typed || t, win, W), w = typed.search(/[*?[\u0002]/), from = atWild ? (w < 0 ? P.length : P.length - split(typed.slice(dirPart(typed.slice(0, w)).length)).length) : start.length, name = I[I.length - 1], item = (printed) => ({ printed: l.bare ? name : printed, name, full: (win && /^[A-Za-z]:$/.test(N[0]) ? "" : "/") + I.join("/"), file });
  let say, printed;
  if (l.find) {
    // (find walks down from its start: what it prints is the start as it was typed, and the names below it)
    const S = P.length, below = I.slice(S);
    if (S > I.length || !P.every((n, i) => same(n, I[i]))) return none;

    if (l.any) return { say: 1, inside: in0 };
    const r = findRun(l.find, below, fixed < 0 || (atWild && w < 0) ? typed : typed.slice(0, w < 0 ? typed.length : dirPart(typed.slice(0, w)).length) + I.slice(from, S).join("/"), file, W);
    say = r.say; printed = r.printed;
  } else {
    const dots = e.mode !== "bash" || l.all || W.dotted, hit = (p, n) => (dots || !/^[*?[]/.test(p) || n[0] !== "." ? same(p, n) : false);
    if (l.any) { if (!N.every((n, i) => start[i] !== undefined && same(start[i], n))) return none; return { say: in0 && globRun(start, T.slice(0, start.length), SHELL_ANY, same) ? 1 : 0, inside: in0 }; }
    if (!globRun(P, I, SHELL_ANY, hit)) return none;
    say = 2; printed = w < 0 ? typed : dirPart(typed.slice(0, w)) + I.slice(from).join("/");
  }
  if (file ? l.dirs : l.files) return none;
  if (l.only && !l.only.some((o) => RE_REF.test(o) || nameTakes(o, name))) return none;
  if (l.except && l.except.some((o) => nameKeeps(o, name))) return none;
  for (const c of l.cuts || []) { if (c === COUNT) continue; say = Math.min(say, c(item(printed))); W.steps -= 8; if (!say) return none; }
  // (a listing whose own text names the file: `find . -name .state.json | head -1`)
  const aimed = file && ((l.only || []).some((o) => o.toLowerCase() === name.toLowerCase()) || (l.find && findNames(l.find.f, name)));
  return { say, inside: in0 || aimed || (!!pre && !!isSpecs((split(gitPosix(pre, win)).pop() || ""), win)), printed };
}

// (1.57) The folders on the disk where the two later readings' listings of state files start, the projects below them unnamed: `*/.specs/…`,
// `find … -name .state.json` handed to a loop, the folder of an item — visited (wholeProjects: each with a .specs/ in it) down to NEAR_DEEP
// names, NEAR_READS folders read in all
const NEAR_READS = 512, NEAR_DEEP = 3;
const STATE_RELS = [[".specs", "roadmap.json"], [".specs", FEATURE, ".state.json"], [".specs", FEATURE, ".execution", "observed.jsonl"], [".specs", "guardian.cjs"], [".guardian", "baseline.json"]].flatMap((rel) => rel.map((n, i) => ({ rel: rel.slice(0, i + 1), file: i === rel.length - 1 })));
function reachStarts(W) {
  const out = new Map(), win = W.win;
  for (const R of [W.second, W.third]) {
    if (!R) continue;
    const put = (g, open) => {
      const at = g.search(/\/[^/]*[*?[\u0002]/);
      if (!gitAbs(g) || (at < 0 && !open)) return;
      const N = at < 0 ? [] : g.slice(at + 1).split("/"), i = N.findIndex(namesSpecs), rest = (i < 0 ? N.concat(open ? SHELL_ANY : []) : N.slice(0, i)).join("/"), fixed = at < 0 ? g : g.slice(0, at) || "/";
      if (!fixed.split("/").some(namesSpecs)) out.set(fixed + "\n" + rest, { fixed, rest });
    };
    for (const at of R.acts.keys()) put(at + "/.specs", false); // (named by their text)
    const S = Object.assign(Object.create(R), { steps: W.shared.steps }); // (never the reading's own budget)
    for (const e of R.reach) {
      if (e.item && e.item.l.nowhere) continue;
      if (!e.item) { if (e.g.some(namesSpecs)) put(e.g.join("/"), false); continue; }
      const { pre, t, l } = e.item, x = win ? winPathTrim(pre + t) : pre + t, p = fsPosix(x, win, S), g = gitAbs(p) ? p : e.at === null ? "" : fsJoin(e.at, x, win, S);
      // (find's: one whose tests take no name of the state's is not walked — `find /tmp -name '*.log'`)
      const from = g.split("/").filter(Boolean), may = !l.find || l.up || /\["(?:path|regex)/.test(JSON.stringify(l.find.f.expr)) || Array.from({ length: NEAR_DEEP + 1 }, (_, n) => from.concat(Array(n).fill(FEATURE))).some((N) => STATE_RELS.some((q) => (q.file || (e.deep && e.op === "replace")) && itemSays(e, N, q, (d) => d, S).say));
      if (g && may && mayName(e, S)) put(g, !!(l.find || l.up));
    }
    W.shared.steps = S.steps;
  }
  return out.values();
}

module.exports = { onlyMore, REACH_STEPS, COUNT, MAYBE, itemSays, isFiltered, ownBounds, listedItems, itemsIn, otherOps, groupOps, noteReach, reachTakes, reachStarts, NEAR_READS, __link };
