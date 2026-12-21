"use strict";

/**
 * dev-spec-driven engine — the third reading of what a command reaches (1.57): the folder of an item a listing gives, an expansion's operator, what
 * a function, a block or a list of commands prints, a name set again in a branch, PowerShell's other ways to run a block for each item.
 * It reads beside the two before it, on a state of its own, and only where the text has one of those shapes (moreShapes): what any of the three
 * says holds, so it takes nothing away from what they refuse.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const { RE_BASH_GROUP_WORD, blockOwner, shellCommandWords } = require("./shell-lex.js"); // load time
const { SHELL_VAR, SHELL_ANY, RE_SHELL_WILD } = require("./shell-files.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let gitPosix, approvalProgram; // shell-git.js
let shellVarText, shellWork; // shell-files.js
let wholeWords, psParts, psWholeText, psListed, globRun; // shell-folders.js
let itemsIn, itemSays, listedItems, COUNT, MAYBE, ownBounds; // shell-reach.js
let MARK, markOf, calledBody, noteValues, bracePairs, isFileProgram; // shell-values.js
let shellStateCopy, shellTrack; // approval.js
let own; // core.js
function __link(E) { ({ isFileProgram, approvalProgram, gitPosix, shellVarText, shellWork, wholeWords, psParts, psWholeText, psListed, globRun, itemsIn, itemSays, listedItems, COUNT, MAYBE, ownBounds, MARK, markOf,
  calledBody, noteValues, bracePairs, shellStateCopy, shellTrack, own } = E); }

// Is this the third reading?
const byMore = (ctx) => !!(ctx.wholes && ctx.wholes.more);
// Does the text have a shape only this reading reads? (One pass each.)
const RE_MORE = [
  /\bfor[ \t]+[A-Za-z_]\w*\s*(?:;|\bdo\b)/, // a loop over the arguments
  /=\(\s*\[[^\]\s]{1,64}\]=/, // a Bash table, its elements by key (1.58)
  /\$\{(?:[A-Za-z_]\w*(?:\[[@*\d]+\])?|\d)(?:[%#^/,]|:(?:[ \t]*:|[ \t(]*(?:-[ \t(]*)?\d))|\$\{(?:\d:?-|[@*]:)|-c[ \t]+'[^']*\$\{\w+:?[-=]/, // an expansion's operator; an argument's default, some of them; a default in a script
  /\bdirname\b|-printf\b|\bsplit-path\b|\.(?:Directory(?:Name)?|Parent|PSParentPath)\b|\b(?:DirectoryName|PSParentPath)\b|\bsed\b/i, // the folder of an item
  /<<<|(?:\$\(|`)[ \t]*(?:echo|printf|print)\b|\b(?:echo|printf|print)\b[^|;&\n]{0,256}\|/, // a value printed, read again
  /\([ \t]*\)\s*[{(]|\bfunction\b|\bfilter\b|=[ \t]*\{/i, // a function, a block held
  /\$\([^()]*(?:[;\n{]|&&|\|\|)|[$@]\([ \t]*(?:if|switch|foreach|for|while|try)\b|=[ \t]*(?:if|switch|foreach|for|while|do|try)\b|[=(][ \t]*[&.][ \t]*\{/i, // what several commands, or a block, print
  /\b(?:pwsh|powershell)\b|[ \t]@[A-Za-z_]\w*(?![\w/.-])/i, // (and the words a list hands a command: `@a`)
  /\b(?:cd|pushd|chdir|sl|set-location|push-location)[ \t]+(?:-[a-z]+[ \t]+)?["']?[$`(]/i, // a folder a listing gives
  /(?:^|[\r\n;&|({]|\b(?:do|then|else|sudo|command|exec|env|nohup|time|xargs))[ \t]*(?:"\$\{?\w+\}?"|\$\{?(?:SHELL|BASH)\}?)[ \t]|(?:^|[\r\n;&|({])[ \t]*[&.][ \t]*["']?\$\{?\w+\}?["']?[ \t]+-[a-z]|(?:^|[\r\n;&|({])[ \t]*\.[ \t]+["'$\w]|\b(?:gcm|get-command|get-alias|gal|which)\b|\b(?:command|type|whence)[ \t]+-[vp]\b|\$\{\w+:?=/i, // a program a name holds, or a command hands back; one run by `.`; a name set where it is read
  /\.ForEach[ \t]*[({]|\$\w+\.Invoke(?:ReturnAsIs)?\(|(?:%|foreach-object|foreach)[ \t]+-m|\b(?:invoke-command|icm)\b/i, // a block for each item
  /\b(?:xargs|parallel)\b|\bgit\b[^|;&\n]{0,256}(?:[ \t]--name-|[ \t]status\b)/, // what xargs hands behind operands of the command's own; the files a git command names
  /\b(?:extglob|dot_?glob|globignore|glob_?dots)\b/i, // (1.58)
];
const RE_MORE_PS = /\b(?:rm|cp|mv|rmdir|tee)\b[^|;&\r\n]{0,256}[ \t]-/i; // (the system's own programs, where PowerShell has no such aliases)
// (a name set for one command alone, `D=dist ls`)
const RE_PREFIX = /(?:^|[;\r\n&|({])[ \t]*[A-Za-z_]\w*=(?:[^\s;&|'"()<>]|'[^']*'|"[^"]*")*[ \t]+[^\s;&|#)<>]/;
const RE_SETS = /(?<![\w$./-])\$?([A-Za-z_]\w*)[ \t]*\+?=(?!=)|\bread[ \t]+(?:-[a-z]+[ \t]+)*([A-Za-z_]\w*)/gi, SHELLS_IN = /\b(?:ba|z|da|k|c|fi)?sh\b|\b(?:eval|iex|invoke-expression|pwsh|powershell|cmd)\b/gi;
function moreShapes(text, mode) {
  if (RE_MORE.some((re) => re.test(text)) || (mode === "ps" && RE_MORE_PS.test(text))) return true;
  if ((text.match(SHELLS_IN) || []).length > 3) return true; // (a script in a script in …: NESTED)
  if (!/&&|\|\||\{|\b(?:then|do|in)\b/i.test(text) && !RE_PREFIX.test(text)) return false;
  const had = new Set(); // (a name set twice, one of them in a branch)
  for (const m of text.matchAll(RE_SETS)) { const k = (m[1] || m[2]).toLowerCase(); if (had.has(k)) return true; had.add(k); }
  return false;
}
// (scripts one in another: so many are read; past them, too long where the command names the spec state)
const NESTED = 8;
// Bash's other spellings of shapes the readings know: `f() ( … )` is `f() { ( … ) }`, `for x; do` goes over the arguments
const RE_PAREN_DEF = /\([ \t]*\)\s*\((?!\()/g;
const RE_EXTGLOB = /([@+*?!])\(([^()\s'"]*)\)/g; // (1.58: `!(src)`, `.sp@(ecs)` — where `shopt -s extglob` is on)
// (what a negated group leaves out stays as it is: one that names .specs/, alone in its part of the path and in no other group)
const keepsState = (l, at, end, all) => { const b = /(?:^|[\s\/=])(\.?)$/.exec(all.slice(Math.max(0, at - 2), at)); return !!b && l.split("|").some((x) => b[1] + x === ".specs" || b[1] + x === ".specs/") && /^(?:[\s;&|)\/"']|$)/.test(all.slice(end, end + 1)) && !/[@+*?!]\([^)\s]*$/.test(all.slice(Math.max(0, at - 256), at)); };
const asGlob = (m, k, l, at, all) => (k === "!" && keepsState(l, at, at + m.length, all) ? m : /[+*!]/.test(k) ? "*" : k === "@" && !l.includes("|") ? l : "{" + (k === "?" ? "," : "") + l.split("|").join(",") + "}");
function bashForms(text0) {
  let globs = text0;
  if (/extglob/.test(text0)) for (let n = 0, was = null; n < 4 && was !== globs; n++) { was = globs; globs = globs.replace(RE_EXTGLOB, asGlob); } // (one in another: the inner first)
  const text = globs.replace(/(\bfor[ \t]+[A-Za-z_]\w*)[ \t]*(?:;|[\r\n]|(?=[ \t]do\b))(?=\s*do\b)/g, '$1 in "$@"; ');
  const defs = [...text.matchAll(RE_PAREN_DEF)];
  if (!defs.length) return text;
  const pairs = bracePairs(text, "bash", "(", ")"), cuts = defs.map((m) => m.index + m[0].length - 1).filter((i) => pairs.has(i)).flatMap((i) => [[i, "{ ("], [pairs.get(i), ") }"]]).sort((x, y) => x[0] - y[0]);
  let out = "", at = 0;
  for (const [i, t] of cuts) { out += text.slice(at, i) + t; at = i + 1; }
  return out + text.slice(at);
}

// ---- Items, as text
const isPlain = (l) => !l.find && !l.any && !l.files && !l.dirs && !l.up && !l.bare && !l.only && !(l.cuts && l.cuts.length) && !(l.except && l.except.length);
const itemsText = (items, ctx) => (items.length === 1 && isPlain(items[0][1]) ? (items[0][1].pre || "") + items[0][0] + (items[0][1].post || "") : markOf(items, ctx));
const folderOf = (t0) => { const t = t0.replace(/([^\\/])[\\/]+$/, "$1"), up = t.replace(/[\\/][^\\/]*$/, ""); return up === t ? "." : up || "/"; };
// The folder of each item a text names (up: how many folders up from what its listing gives — itemSays' upSays)
function parentItems(t, mode, ctx) {
  return (itemsIn(t, mode, ctx) || [{ pre: "", t, l: {}, post: "" }]).flatMap((x) => {
    if (isPlain(x.l) && !x.t.includes(MARK)) return [[folderOf(x.pre + x.t + x.post), {}]];
    if (x.post) return /^[\\/]/.test(x.post) ? [[x.t, { ...x.l, pre: x.pre, post: folderOf(x.post).replace(/^[\\/]$/, "") }]] : [];
    return [[x.t, { ...cutItem(x.l, [], 1), pre: x.pre, post: "" }]];
  });
}
// A member of PowerShell's that is the folder of the item (`.Directory`, `.DirectoryName`, `.Parent.Parent`): how many up; 0: none of them
const RE_UP_MEMBER = /^((?:\.(?:Directory|Parent|DirectoryName|PSParentPath)(?![\w(]))+)(?:\.FullName(?![\w(]))?/i;
function upMember(t) { const m = RE_UP_MEMBER.exec(t); return m ? { n: m[1].split(".").length - 1, length: m[0].length } : null; }
// The filters of a pipe on an item, the folder taken of it (up), and those that come after that — upCuts: [how many folders up follow it, the filter]
function cutItem(l, cuts, up = 0, upCuts = []) {
  const had = l.up ? { ...l, upCuts: (l.upCuts || []).concat(cuts.map((c) => [0, c])) } : { ...l, cuts: (l.cuts || []).concat(cuts) };
  return up ? { ...had, up: (l.up || 0) + up, upCuts: (had.upCuts || []).map(([n, c]) => [n + up, c]).concat(upCuts) } : had;
}

// ---- Bash's expansions with an operator: `${f%/*}`, `${f##*/}`, `${f/a/b}`, `${f,,}`, `${f:2:6}` — of each value the name holds. One value: the text it
// gives; several, or a listing's items: a name of its own that holds them.
const RE_OP_REF = /\$\{([A-Za-z_]\w*(?=\[[@*\d]{1,6}\]|[^\w[])|[1-9])(?:\[([@*]|\d{1,5})\])?(%%?|##?|\/[/#%]?|\^\^?|,,?|:)([^{}]*)\}/g, OP_TEXT = 1024, OP_PATTERN = 128;
// a pattern's tokens: a character, `*`, `?`, a set (`[[:upper:]]`: its characters)
const CLASSES = { alpha: "a-zA-Z", digit: "0-9", alnum: "a-zA-Z0-9", upper: "A-Z", lower: "a-z", space: " \t\r\n", blank: " \t", punct: "!-/:-@[-`{-~", xdigit: "0-9a-fA-F", word: "a-zA-Z0-9_" };
function globTokens(p) {
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const c = p[i], set = c === "[" ? /^\[([!^]?)(\]?(?:\[:\w+:\]|[^\]])*)\]/.exec(p.slice(i)) : null;
    if (c === "\\" && i + 1 < p.length) out.push(p[++i]);
    else if (c === '"' || c === "'") continue;
    else if (set) { out.push({ no: !!set[1], set: set[2].replace(/\[:(\w+):\]/g, (m, n) => (own(CLASSES, n) ? CLASSES[n] : m)) }); i += set[0].length - 1; } else out.push(c === "*" ? STAR : c === "?" ? ONE : c);
  }
  return out;
}
const STAR = { star: true }, ONE = { one: true };
const inSet = (set, c) => { for (let i = 0; i < set.length; i++) { if (set[i + 1] === "-" && i + 2 < set.length) { if (c >= set[i] && c <= set[i + 2]) return true; i += 2; } else if (set[i] === c) return true; } return false; };
const takes = (P, s) => globRun(P, s, STAR, (p, c) => p === c || p === ONE || (typeof p === "object" && p.set !== undefined && inSet(p.set, c) !== p.no));
function applyOp(v, op, rest, ctx) {
  // (what each costs, before any of them reads the value character by character)
  const many = op !== ":" && !!rest;
  if (rest.length > OP_PATTERN || (many && v.length > OP_TEXT) || !shellWork(ctx, 16 + v.length + (many ? (v.length * v.length) >> 5 : 0))) return null;
  if (op === ":") {
    const m = /^[ \t]*\(?[ \t]*(-?\d{1,6}|(?=:))[ \t]*\)?[ \t]*(?::[ \t]*\(?[ \t]*(-?\d{1,6})[ \t]*\)?[ \t]*)?$/.exec(rest), a = m && Number(m[1]), b = m && m[2] !== undefined ? Number(m[2]) : null;
    return m ? v.slice(a < 0 ? Math.max(v.length + a, 0) : a, b === null ? undefined : b < 0 ? Math.max(v.length + b, 0) : (a < 0 ? Math.max(v.length + a, 0) : a) + b) : null;
  }
  if (/^[,^]/.test(op)) { const to = (t) => (op[0] === "," ? t.toLowerCase() : t.toUpperCase()); const P = rest ? globTokens(rest) : null, one = P ? [...v].map((c) => (takes(P, [c]) ? to(c) : c)).join("") : to(v); return op.length > 1 ? one : one.slice(0, 1) + v.slice(1); }
  const s = [...v], cut = op[0] === "/" ? /^((?:[^\\/]|\\[\s\S])*)(?:\/([\s\S]*))?$/.exec(rest) : null, P = globTokens(cut ? cut[1] : rest), end = P[P.length - 1];
  const at = (list, hit) => { const i = list.find(hit); return i === undefined ? -1 : i; }, up = s.map((x, i) => i).concat(s.length), down = up.slice().reverse();
  const tail = (i) => (typeof P[0] !== "string" || s[i] === P[0]) && takes(P, s.slice(i)), head = (i) => (typeof end !== "string" || s[i - 1] === end) && takes(P, s.slice(0, i));
  if (op[0] === "%") { const i = at(op === "%" ? down : up, tail); return i < 0 ? v : s.slice(0, i).join(""); }
  if (op[0] === "#") { const i = at(op === "#" ? up : down, head); return i < 0 ? v : s.slice(i).join(""); }
  if (!cut || !P.length) return null;
  const to = (cut[2] || "").replace(/\\([\s\S])/g, "$1").replace(/["']/g, "");
  if (op === "/#") { const i = at(down, head); return i < 0 ? v : to + s.slice(i).join(""); }
  if (op === "/%") { const i = at(up, tail); return i < 0 ? v : s.slice(0, i).join("") + to; }
  if (P.every((x) => typeof x === "string")) { const t = P.join(""); return op === "//" ? v.split(t).join(to) : v.includes(t) ? v.slice(0, v.indexOf(t)) + to + v.slice(v.indexOf(t) + t.length) : v; }
  if (s.length > OP_PATTERN) return null;
  let out = "", i = 0, done = false;
  while (i < s.length) {
    let j = done ? i : s.length;
    while (j > i && !takes(P, s.slice(i, j))) j--;
    if (j > i) { out += to; i = j; done = op !== "//"; } else out += s[i++];
  }
  return out;
}
// (`for f in *.zip; do d="${f%.zip}"`: what a wildcard gave, with a text cut off it, is no bare `*`: the name with that text has to be there; a text with a
// wildcard of its own: undecided, but where a folder above it is left — that is as its text says)
function cutOff(v, t0, op, W) {
  const t = t0.replace(/([^/])\/$/, "$1"), tail = op[0] === "%" && v.startsWith(t) ? v.slice(t.length) : "", head = op[0] === "#" && v.endsWith(t) ? v.slice(0, v.length - t.length) : "";
  if (RE_SHELL_WILD.test(tail + head) && tail[0] === "/") return null;
  const as = (cut) => [t, { cuts: [cut], post: t0.slice(t.length) }];
  if (!(tail + head) || RE_SHELL_WILD.test(tail + head) || /^(?:[\\/]|[A-Za-z]:)/.test(head)) return as(MAYBE);
  const has = ({ full, printed }) => {
    const at = head && !full.toLowerCase().endsWith(printed.toLowerCase()) ? null : head ? full.slice(0, full.length - printed.length) + head + printed : full + tail;
    return at === null || (W.steps -= 64) < 0 ? 1 : fs.existsSync(at) ? 2 : 0;
  };
  return as(Object.assign(has, { disk: true }));
}
const heldIn = (n, ctx, i) => {
  if (i && ctx.arrays && own(ctx.arrays, n)) { const l = ctx.arrays[n].split(/\s+/).filter(Boolean); return /\d/.test(i) ? l.slice(Number(i), Number(i) + 1) : l; }
  if (/^\d$/.test(n)) return ctx.args && ctx.args[n - 1] !== undefined ? [ctx.args[n - 1]] : [];
  const k = ctx.folds && ["bash:" + n, "bash:=" + n, "ps:" + n, "ps:=" + n].find((x) => own(ctx.folds, x));
  return k ? ctx.folds[k] : own(ctx.vars, n) ? [ctx.vars[n]] : [];
};
function opRefs(text, ctx) {
  return text.replace(RE_OP_REF, (m, name, i, op, rest0) => {
    if ((op === ":" && !/^(?:[ \t]+-|[ \t]*\(?[ \t]*)\d|^[ \t]*(?::|\([ \t]*-\d)/.test(rest0)) || (op[0] === "%" && rest0 === "/")) return m; // (a default, `${d%/}`: wholeHere's)
    const n = name.toLowerCase(), W = ctx.wholes, rest = /[$`]/.test(rest0) ? shellVarText(rest0, ctx.vars, ctx) : rest0, texts = [], items = [], kin = (ctx.kin && ctx.kin["bash:" + n]) || (ctx.folds && own(ctx.folds, "bash:" + n) ? ["bash:" + n] : null);
    if (rest.includes(SHELL_VAR) || rest.includes(MARK)) return m;
    for (const v of heldIn(n, ctx, i)) {
      if (v.includes(SHELL_VAR) || !shellWork(ctx, 4)) continue;
      const its = v.includes(MARK) || /\{\}/.test(v) ? itemsIn(v, "bash", ctx) : null;
      if (its && op[0] === "%" && rest === "/*" && op.length === 1) items.push(...parentItems(v, "bash", ctx));
      else if (its && op === "##" && rest === "*/") items.push(...its.map((x) => [x.t, { ...x.l, pre: x.pre, post: x.post, bare: true }]));
      else if (!its) {
        const t = applyOp(v, op, rest, ctx), c = t !== null && kin && t !== v && RE_SHELL_WILD.test(v) && RE_SHELL_WILD.test(t) ? cutOff(v, t, op, W) : null;
        if (c) items.push(c); else if (t !== null) texts.push(t);
      }
    }
    if (!texts.length && !items.length) return m;
    if (texts.length === 1 && !items.length && !/\s/.test(texts[0]) && !(kin && RE_SHELL_WILD.test(texts[0]))) return texts[0]; // (a wildcard's: under a name, so that the next cut knows it for one — `${f##*/}`, then `${n%.zip}`)
    const all = [...new Set(texts)].concat(items.length ? [itemsText(items, ctx)] : []), names = W.ops || (W.ops = new Map()), key = [n, op, rest, ...all].join("\u0000");
    if (!names.has(key)) names.set(key, "__op" + names.size);
    for (const t of texts) if (/\s/.test(t)) all.push(...t.trim().split(/\s+/)); // (a word each, where it stands unquoted)
    const k = names.get(key);
    (ctx.folds || (ctx.folds = Object.create(null)))["bash:=" + k] = all;
    ctx.vars[k] = SHELL_VAR;
    if (kin) (ctx.kin || (ctx.kin = Object.create(null)))["bash:" + k] = kin;
    return "${" + k + "}";
  });
}
// (`sh -c 'rm -rf "${1%/*}"' _ x`: an operator on an argument — that argument under a name; `$0`: the first behind the script)
const RE_OP_ARG = /\$\{([0-9])(?=[%#^/,]|:(?:[ \t]*:|[ \t(]*(?:-[ \t(]*)?\d)|(:?-))/g;
const opArguments = (script, args) => { const used = new Set(); const t = script.replace(RE_OP_ARG, (m, d, or) => { if (or && !args[d]) return m; used.add(d); return "${__arg" + d; }); return used.size ? [...used].map((d) => "__arg" + d + "='" + String(args[d] === undefined ? "" : args[d]).replace(/'/g, "") + "'; ").join("") + t : script; };

// ---- What commands print: a function called, the commands of a substitution, the blocks an assignment takes its value from → items
const GIVEN_DEEP = 8, GIVEN_ITEMS = 1024;
const psKey = (s) => { const i = /^\$[\w:]+$/.test(s[0] || "") && s[1] === "=" ? 2 : 0; return String(s[i] || "").replace(/^\$[\w:]+=/, "").toLowerCase(); };
const RE_ITS_BLOCK = /^(?:[&.?%]|[a-z]+-[a-z]+|where|foreach|icm|function|filter)$/;
// Does the command's output go out where the list of commands runs — not into a pipe, a name, or the block of another command?
function goesOut(s, level, depth, fed, segs) {
  if (s.muted || /^\[void\]/i.test(s[0] || "") || fed.has(s) || (s.depth || 0) > depth + 1 || ((s.depth || 0) > depth && segs[s.idx - 1] && segs[s.idx - 1].openParen)) return false;
  // (the command that opened each block around it: blockOwner's, every level in one walk)
  const seen = new Set();
  for (let j = s.idx, n = (s.brace || 0) - level; j >= 0 && n > 0; j--) {
    const o = segs[j];
    if (o.lex !== s.lex || !(o.brace >= level && o.brace < s.brace) || seen.has(o.brace)) continue;
    seen.add(o.brace); n--;
    if (o.openBrace && (o.pipeFrom || RE_ITS_BLOCK.test(psKey(o)))) return false;
  }
  return true;
}
// the commands segs[a … b[ of one list, read in their order on a copy of the state; level: the braces they stand in; floor: how deep the ( … ) around
// them stands, none of what is outside it theirs
function givenBy(segs, a, b, mode, ctx, level = 0, above = level, floor = -1) {
  const W = ctx.wholes, out = [];
  if ((W.given = (W.given || 0) + 1) > GIVEN_DEEP || a >= b) { if (a < b) W.reachOver = true; W.given--; return out; }
  const back = shellStateCopy(ctx), was = { segsNow: ctx.segsNow, branch: ctx.branch }, first = segs[a];
  if (back) try {
    const lex = first.lex || 0, fed = new Set();
    for (let j = a; j < b; j++) if (segs[j].pipeFrom && segs[j].lex === lex) fed.add((mode === "ps" && blockOwner(segs[j].pipeFrom, segs[j].brace || 0, segs)) || segs[j].pipeFrom);
    ctx.segsNow = segs;
    ctx.branch = branches(lex);
    for (let j = a; j < b && out.length < GIVEN_ITEMS && shellWork(ctx, 64 + ctx.cwd.length); j++) {
      const s = segs[j];
      if (s.lex !== lex) continue;
      noteBranch(s, mode, ctx);
      const words = wholeWords(s, mode, ctx, segs[j + 1]);
      shellTrack(words.track || words, words.track ? words.track.raw : words.raw, mode, ctx, segs[j + 1]);
      noteValues(words, mode, ctx, segs[j + 1]);
      if ((s.brace || 0) < above || (mode === "ps" && words.track) || ctx.branch.stack.some((r) => r.def) || !goesOut(s, above, first.depth || 0, fed, segs)) continue;
      if (mode === "ps" && /^(?:return|,)$/i.test(s[0] || "")) {
        const t = psWholeText(psParts(s, 1, ctx, 0), ctx), x = t === SHELL_VAR ? psListed(words, 1, null, ctx) : t;
        if (x && !x.includes(SHELL_VAR)) out.push(...textItems(x, mode, ctx));
      } else out.push(...listedItems(s, mode, ctx, s.brace || 0, floor));
    }
  } finally { Object.assign(ctx, back, was); W.given--; } else W.given--;
  return out;
}
const textItems = (t, mode, ctx) => { const its = itemsIn(t, mode, ctx); return its ? its.map((x) => [x.t, { ...x.l, pre: x.pre, post: x.post }]) : (mode === "ps" ? t.split(",") : t.split(/\s+/)).map((x) => x.trim()).filter(Boolean).map((x) => [x, {}]); };
// what a call of one of the command's own functions, or of a block it holds, prints; null: no such call
function calledItems(words, mode, ctx) {
  const call = byMore(ctx) && ctx.fns ? calledBody(words, mode, ctx, true) : null;
  if (!call) return null;
  const { f } = call, back = shellStateCopy(ctx), was = { args: ctx.args, calls: ctx.calls };
  let out = [];
  if (back) try {
    ctx.calls = (ctx.calls || 0) + 1; f.deep = (f.deep || 0) + 1;
    ownBounds(ctx, "calls", () => { call.bind(ctx); const segs = shellCommandWords(call.body, mode, true); out = segs.length ? givenBy(segs, 0, segs.length, mode, ctx) : []; });
  } finally { Object.assign(ctx, back, was); f.deep--; }
  return out;
}
// the text of a substitution that runs more than one pipeline (at: its first simple command, and the one after its last)
const listText = (at, mode, ctx) => { const its = at && ctx.segsNow ? givenBy(ctx.segsNow, at[0], at[1], mode, ctx) : []; return its.length ? itemsText(its, ctx) : SHELL_VAR; };
// PowerShell: `$x = if ( … ) { 'a' } else { 'b' }` — what its blocks give; null: no such assignment
const RE_BLOCK_WORD = /^(?:if|switch|foreach|for|while|do|try)$/, RE_BLOCK_MORE = /^(?:else|elseif|catch|finally|while|until)$/;
function blockText(words, ctx) {
  const segs = ctx.segsNow, s = segs && segs[words.idx], m = s && /^\$([A-Za-z_][\w:]*)(=?)/.exec(s[0] || ""), level = s ? s.brace || 0 : 0;
  if (!m || !(m[2] || s[1] === "=")) return null;
  // (`$x = & $f`: the lexer ends the assignment at the `&`)
  const next = segs[s.idx + 1], called = !psKey(s) && !s.openBrace && !s.openParen && next && next.lex === s.lex && next.depth === s.depth && next.brace === s.brace && !next.pipeFrom ? calledItems(next, "ps", ctx) : null;
  if (called && called.length) return [m[1], itemsText(called, ctx)];
  // (`$x = & { … }`: it ends it there too)
  if (!RE_BLOCK_WORD.test(psKey(s)) && (psKey(s) || s.openBrace || s.openParen || !next || next.lex !== s.lex || next.brace !== level + 1)) return null;
  let j = s.idx + 1;
  for (; j < segs.length && (segs[j].lex > s.lex || (segs[j].lex === s.lex && (segs[j].brace > level || segs[j].depth > s.depth || RE_BLOCK_MORE.test(psKey(segs[j]))))); j++);
  const its = givenBy(segs, s.idx + 1, j, "ps", ctx, level, level + 1);
  return its.length ? [m[1], itemsText(its, ctx)] : null;
}
// …and a ( … ) or @( … ) with a block in it: `@(if ( … ) { 'a' })`, `(& { if … })` — null: none
function blocksIn(open, ctx) {
  const segs = ctx.segsNow, g = open.list[open.from], level = g.brace || 0;
  let j = g.idx, block = false;
  if (!segs || segs[j] !== g) return null;
  for (; j < segs.length && (segs[j].lex > g.lex || (segs[j].lex === g.lex && segs[j].depth > open.depth)); j++) if (segs[j].lex === g.lex && segs[j].brace > level) block = true;
  const its = block ? givenBy(segs, g.idx, j, "ps", ctx, level, level, open.depth || 0) : [];
  return its.length ? itemsText(its, ctx) : null;
}

// ---- A name set again in a branch — `[ -d x ] && D=dist`, one side of an `if`, a `case`, a loop's or a function's body —: where the branch ends it may hold
// what it held before, or what any side left (in the branch itself: what that one set). ctx.branch: the branches open where a command runs, innermost last, each { k,
// was: what a name held where it began, alts: what each side before this one left, all: one side always runs }.
const branches = (lex = 0) => ({ lex, stack: [{ k: "text", was: new Map() }], last: null });
const topOf = (b) => b.stack[b.stack.length - 1];
const holdOf = (ctx, key) => { const [mode, k] = key.split("\n"), f = ctx.folds || {}; return { v: own(ctx.vars, k) ? ctx.vars[k] : undefined, l: f[mode + ":" + k], e: f[mode + ":=" + k], a: ctx.arrays && own(ctx.arrays, k) ? ctx.arrays[k] : undefined, kin: ctx.kin && ctx.kin[mode + ":" + k] }; };
const holdBack = (ctx, key, h) => {
  const [mode, k] = key.split("\n"), put = (box, at, v) => { if (v !== undefined) (ctx[box] || (ctx[box] = Object.create(null)))[at] = v; else if (ctx[box]) delete ctx[box][at]; };
  put("vars", k, h.v); put("folds", mode + ":" + k, h.l); put("folds", mode + ":=" + k, h.e); put("kin", mode + ":" + k, h.kin); put("arrays", k, h.a);
};
const valuesOf = (h) => (h.l || h.e ? (h.l || []).concat(h.e || []) : h.v === undefined ? [] : [h.v]);
// before a name is set (shellTrack's set and loop, putVar)
function noteWas(mode, name, ctx) {
  const b = ctx.branch;
  if (!b || !byMore(ctx)) return;
  const key = mode + "\n" + name.replace(/^env:/i, "").toLowerCase(), top = topOf(b);
  // (`$x = if …`: set where the whole statement ends, not in the branch it opens — the blocks see what the name held before)
  const given = top.gives === key && top.wait && !top.before;
  if (given) top.before = holdOf(ctx, key);
  let i = b.stack.length - (given ? 2 : 1);
  while (i > 0 && b.stack[i].k === "try" && b.stack[i].n < 2) i--; // (what a `try` does first it does)
  const r = b.stack[i];
  if (!r.was.has(key)) r.was.set(key, holdOf(ctx, key));
}
// A side that ends in a plain `exit`, where the command's own text runs — no function's body, no ( … ) or { … }, no pipe, no list — hands no value on: r.out, till the next side
const endsHere = (s, joined, b, ctx) => {
  const w = s.slice(s.findIndex((x) => !RE_BASH_GROUP_WORD.test(x)));
  return /^exit(?: \d{1,3})?$/.test(w.join(" ")) && !joined && !s.fed && !s.aside && !s.scope && !s.openParen && !(s.writes && s.writes.length) && !ctx.calls && !ctx.wholes.given && !(ctx.fns && ctx.fns.has("exit")) && !b.stack.some((r) => r.def);
};
function openBranch(b, r) { b.stack.push({ was: new Map(), alts: [], all: false, n: 0, ...r }); }
// the next side of the branch: what this one set is kept, and what the names held before is back
function nextSide(r, ctx) {
  if (!shellWork(ctx, 32 * r.was.size)) return; // (each name copied)
  if (!r.out) r.alts.push(new Map([...r.was.keys()].map((k) => [k, holdOf(ctx, k)])));
  r.out = false;
  for (const [k, h] of r.was) holdBack(ctx, k, h);
}
function closeBranch(b, ctx) {
  const r = b.stack.pop(), up = topOf(b);
  if (!shellWork(ctx, 32 * r.was.size)) return; // (each name copied; past it the reading ends — reachTakes)
  for (const [key, h] of r.was) {
    const sides = r.alts.map((a) => a.get(key) || h), back = r.all ? [] : [h];
    if (r.out && sides.length + back.length) holdBack(ctx, key, sides.concat(back)[0]);
    const now = holdOf(ctx, key), all = sides.concat(now, back);
    if (!up.was.has(key)) up.was.set(key, h);
    const vals = [...new Set(all.flatMap(valuesOf))], mine = valuesOf(now), arrays = [...new Set(all.map((x) => x.a).filter((x) => x !== undefined))];
    // (an array: what each side left in it, one behind another — a program's words first)
    const a = arrays.length > 1 && shellWork(ctx, arrays.join(" ").length) ? arrays.sort((x, y) => isFileProgram(approvalProgram(y.split(" ")[0])) - isFileProgram(approvalProgram(x.split(" ")[0]))).join(" ") : arrays[0];
    if (a !== now.a) holdBack(ctx, key, { ...now, a });
    if (vals.length === new Set(mine).size || !shellWork(ctx, 4 * vals.length)) continue; // (the others add nothing)
    const kin = [...new Set(all.flatMap((x) => x.kin || []))].slice(0, 8);
    holdBack(ctx, key, vals.length === 1 ? { v: vals[0], a, kin: kin.length ? kin : undefined } : { v: SHELL_VAR, e: vals.filter((v) => v !== SHELL_VAR), a, kin: kin.length ? kin : undefined });
  }
  if (r.given) holdBack(ctx, r.gives, r.given);
}
const closeBranches = (ctx) => { while (ctx.branch.stack.length > 1) closeBranch(ctx.branch, ctx); };
// a script read, inside another or not: its branches its own (→ the outer one's, put back where it ends); what it set, the outer one's too
function enterBranches(ctx) { const out = ctx.branch || null; ctx.branch = byMore(ctx) ? branches() : null; return out; }
function leaveBranches(ctx, out) {
  if (!ctx.branch) return;
  closeBranches(ctx);
  if (out) { const r = topOf(out); for (const [k, h] of topOf(ctx.branch).was) if (!r.was.has(k)) r.was.set(k, h); }
  ctx.branch = out;
}
function noteBranch(words, mode, ctx) {
  const b = ctx.branch, s = (ctx.segsNow && ctx.segsNow[words.idx]) || words;
  if (!b || s.lex !== b.lex || s === b.last) return;
  if (mode === "bash") bashBranch(s, b, ctx); else if (mode === "ps") psBranch(s, b, ctx);
  b.last = s;
}
const RE_ASSIGN = /^[A-Za-z_]\w*\+?=/;
const inScope = (node, at) => { let n = node || null; while (n && n !== at) n = n.up; return n === at; };
function bashBranch(s, b, ctx) {
  const scope = s.scope || null, close = () => closeBranch(b, ctx), lead = s.slice(0, s.findIndex((w) => !RE_BASH_GROUP_WORD.test(w)) + 1 || s.length), { last } = b;
  while (b.stack.length > 1 && !inScope(scope, topOf(b).scope)) close();
  const joined = !!last && !!(last.onPass || last.onFail);
  if (topOf(b).k === "one") close();
  if (topOf(b).k === "list" && topOf(b).scope === scope && !joined && !s.pipeFrom) close();
  if (/^(?:fi|done|esac)$/.test(s[0] || "")) {
    const k = { fi: "if", done: "loop", esac: "case" }[s[0]];
    if (b.stack.some((r) => r.k === k)) { while (topOf(b).k !== k) close(); close(); }
    return;
  }
  if (s.pattern && topOf(b).k === "case") { nextSide(topOf(b), ctx); if (s.includes("*")) topOf(b).all = true; }
  // (the body of a function: read where it is written)
  const into = scope && last && scope !== (last.scope || null) ? last.filter((x) => !RE_BASH_GROUP_WORD.test(x)) : [];
  if (into[0] === "function" || (into.length === 1 && last.openParen && !into[0].includes("="))) openBranch(b, { k: "block", scope, def: true });
  // (`D=dist ls`: that command's alone — what the name held before is there again behind it)
  const at = s.findIndex((w) => !RE_BASH_GROUP_WORD.test(w)), own1 = RE_ASSIGN.test(s[at] || "") && s.slice(at).some((w) => !RE_ASSIGN.test(w));
  if (joined) { // (a { … } or a ( … ) behind it is one side to its end: the list is where the command before it stands)
    let on = last.scope || null;
    while (on && !inScope(scope, on)) on = on.up || null;
    const t = topOf(b);
    // (`a && D=x || D=y`: what the command before this one set may stay — where it fails, or what stands behind it does not run)
    if (!(t.k === "list" && t.scope === on)) openBranch(b, { k: "list", scope: on });
    else if ((last.onFail || !last.every((w) => RE_ASSIGN.test(w))) && t.sets !== ctx.setN && shellWork(ctx, 32 * t.was.size)) { t.sets = ctx.setN; t.alts.push(new Map([...t.was.keys()].map((k) => [k, holdOf(ctx, k)]))); }
  }
  if (own1) openBranch(b, { k: "one", scope });
  for (const w of lead) {
    if (/^(?:else|elif)$/.test(w) && topOf(b).k === "if") { nextSide(topOf(b), ctx); if (w === "else") topOf(b).all = true; } else if (w === "if") openBranch(b, { k: "if", scope });
    else if (/^(?:for|while|until|select)$/.test(w)) openBranch(b, { k: "loop", scope });
    else if (w === "case") openBranch(b, { k: "case", scope, all: s[s.length - 1] === "*" });
  }
  if (/^(?:if|case)$/.test(topOf(b).k) && endsHere(s, joined, b, ctx)) topOf(b).out = true;
}
// (the name an assignment gives what a block prints)
const givesName = (s) => { const m = /^\$([A-Za-z_][\w:]*)(=?)/.exec(s[0] || ""); return m && (m[2] || s[1] === "=") ? "ps\n" + m[1].replace(/^env:/i, "").toLowerCase() : null; };
function psBranch(s, b, ctx) {
  psSide(s, b, ctx);
  const r = topOf(b);
  if (/^(?:if|switch)$/.test(r.k) && !r.wait && (s.brace || 0) === r.brace + (r.k === "switch" ? 1 : 0) && endsHere(s, !!b.last && !!(b.last.onPass || b.last.onFail), b, ctx)) r.out = true;
}
function psSide(s, b, ctx) {
  const level = s.brace || 0, key = psKey(s), open = topOf(b);
  if (open.before && !open.given) { open.given = holdOf(ctx, open.gives); holdBack(ctx, open.gives, open.before); }
  for (let r = topOf(b); b.stack.length > 1 && level < r.brace; r = topOf(b)) {
    if (r.wait && s.depth > r.depth) break; // (its condition)
    if (!r.wait && level === r.brace - 1 && s.depth === r.depth && ((r.k === "if" && /^else(?:if)?$/.test(key)) || (r.k === "try" && key === "catch"))) {
      if (r.k === "if") { nextSide(r, ctx); r.all = r.all || key === "else"; }
      r.wait = true;
      return;
    }
    closeBranch(b, ctx);
  }
  const r = topOf(b);
  if (b.stack.length > 1 && level >= r.brace) {
    r.wait = false;
    if (r.k === "switch" && level === r.brace && s.openBrace) { if (r.n++) nextSide(r, ctx); if (key === "default") r.all = true; return; }
    if (r.k !== "switch") r.n++;
  }
  if (RE_BLOCK_WORD.test(key) && (s.openParen || s.openBrace)) openBranch(b, { k: /^(?:if|switch|try)$/.test(key) ? key : "loop", brace: level + 1, depth: s.depth, wait: true, gives: givesName(s) });
  else if (s.openBrace) openBranch(b, { k: "loop", brace: level + 1, depth: s.depth, wait: true, def: /^(?:function|filter)$/.test(key) });
}

// ---- PowerShell's other ways to run a block, or a method, for each item, as the one the readings know: `.ForEach('Delete')` is `| % Delete`, `.ForEach{ … }`
// `| % { … }`, `% -MemberName x` `% x`, and Invoke-Command's block with its arguments `& { … } x`
const RE_AWAY_SWITCH = /[ \t]-(?:Com|Cn|Ses|Hos|VM|Cont|SSHC|Conn|U|AsJ|Fi)/i;
const spaced = (list) => list.replace(/('[^']*'|"[^"]*")|,/g, (x, q) => q || " "); // (a method's arguments, as a command's)
function callForms(text0) {
  const text = text0.replace(/\.ForEach\(\s*(['"])(\w+)\1\s*((?:,[^()]*)?)\)/gi, (m, q, n, rest) => " | % " + n + rest.replace(/^,/, " ")).replace(/\.ForEach[ \t]*\{/gi, " | % {")
    .replace(/(\$[A-Za-z_]\w*)\.Invoke(?:ReturnAsIs)?\(([^()]*)\)/gi, (m, f, given) => "(& " + f + " " + spaced(given) + ")")
    .replace(/((?:^|[|\s;{(])(?:%|foreach-object|foreach)[ \t]+)-m[a-z]*[ \t:]+(['"]?)(\w+)\2/gi, "$1$3");
  if (!/\b(?:invoke-command|icm)\b/i.test(text)) return text;
  const pairs = bracePairs(text, "ps");
  let out = "", at = 0;
  for (const m of text.matchAll(/(?<![\w.$-])(?:invoke-command|icm)(?=[ \t{])/gi)) {
    if (m.index < at) continue;
    const from = m.index + m[0].length, open = text.slice(from, from + 4096).search(/[{;\r\n|)]/), a = from + open, shut = open < 0 || text[a] !== "{" ? undefined : pairs.get(a);
    if (shut === undefined) continue;
    const rest = /^(?:[^;|\r\n){}'"]|'[^']*'|"[^"]*")*/.exec(text.slice(shut + 1, shut + 4097))[0], head = text.slice(from, a), all = head.replace(/-(?:s[a-z]*|com)[ \t:]*$/i, "") + " " + rest;
    const given = /(?:^|[ \t])-a[a-z]*[ \t:]+((?:[^'", \t]|'[^']*'|"[^"]*"|,[ \t]*|[ \t]+(?=,))+)/i.exec(all);
    if (RE_AWAY_SWITCH.test(" " + head + " " + rest) || !given) continue;
    out += text.slice(at, m.index) + "& " + text.slice(a, shut + 1) + " " + spaced(given[1].replace(/^@?\(|\)$/g, "")) + " ";
    at = shut + 1 + rest.length;
  }
  return out + text.slice(at);
}

// ---- The folder of an item (l.up: so many up), judged: is the folder q of the project's — and what stands behind it — one such? It is where something in it is an
// item its listing gives: what the disk has in it is asked (kids: each folder read once, counted in the decision's work).
const NO = { say: 0, inside: false };
function upSays(e, N, q, to, W, kids) {
  const { l, post, pre, t } = e.item, tail = post ? gitPosix(post, W.win).split("/").filter((n) => n && n !== ".") : [], at = q.rel.slice(0, q.rel.length - tail.length), fold = (x) => x.toLowerCase();
  if ((post && !/^[\\/]/.test(post)) || l.bare || tail.length > q.rel.length || (q.file && !tail.length) || !tail.every((n, i) => (RE_SHELL_WILD.test(n) ? (e.mode !== "bash" || l.all || W.dotted || !/^[*?[]/.test(n) || q.rel[at.length + i][0] !== ".") && globRun([...fold(n)], [...fold(q.rel[at.length + i])], "*", (a, b) => a === "?" || a === b) : fold(n) === fold(q.rel[at.length + i])))) return NO;
  const one = { ...e, item: { pre, t, post: "", l: { ...l, up: 0, upCuts: null } } };
  let best = NO;
  for (const c of q.only ? [q.only] : q.way ? kids([], l.up - q.way.length).map((x) => ({ ...x, rel: q.way.concat(x.rel) })) : kids(at, l.up)) {
    if (W.steps < 0) return { say: 1, inside: false };
    const v = itemSays(one, N, c, to, W);
    let { say } = v;
    if (!say) continue;
    const ups = (n) => Array(n).fill(0).reduce((x) => folderOf(x), v.printed || ""), printed = ups(l.up), all = N.concat(c.rel);
    // (rm refuses `.` and `..`; PowerShell the folder it is in, or one above it)
    if (!at.length && !tail.length && /(?:^|[\\/])\.{1,2}$/.test(printed)) continue;
    for (const [n, cut] of l.upCuts || []) if (cut !== COUNT) { const F = all.slice(0, all.length - l.up + n); say = Math.min(say, cut({ printed: n ? ups(l.up - n) : printed, name: F[F.length - 1] || "", full: "/" + F.join("/"), file: false })); }
    if (say > best.say) best = { say, inside: v.inside };
    if (say === 2) break;
  }
  return best;
}
// What is in a folder of the project (n: so many down), each read once
function kidsOf(R, W) {
  const held = new Map();
  const of = (rel, n) => {
    const key = n + "\n" + rel.join("/");
    if (!held.has(key)) {
      W.steps -= 512;
      let l = [];
      if (W.steps >= 0) try { l = fs.readdirSync(R + "/" + rel.join("/"), { withFileTypes: true }).map((x) => ({ rel: rel.concat(x.name), file: !x.isDirectory() })); } catch { /* none */ }
      held.set(key, n > 1 ? l.filter((x) => !x.file).flatMap((x) => of(x.rel, n - 1)) : l);
    }
    return held.get(key);
  };
  return of;
}
// The project's own folder, and those above it, as such a folder: { N, q } each — above it, what is on the way down to the project says
const aboveProject = (names, up, act) => [{ N: names, q: { rel: [], file: false, act } }].concat(names.map((n, i) => ({ N: names.slice(0, i), q: { rel: [], file: false, act, only: names.length >= i + up ? { rel: names.slice(i, i + up), file: false } : null, way: names.slice(i) } })));
module.exports = { byMore, moreShapes, NESTED, itemsText, isPlain, folderOf, parentItems, upMember, cutItem, opRefs, opArguments, calledItems, listText, blockText, blocksIn, noteWas, noteBranch, enterBranches, leaveBranches, callForms, bashForms,
  upSays, kidsOf, aboveProject, __link };
