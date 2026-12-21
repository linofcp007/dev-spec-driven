"use strict";

/**
 * dev-spec-driven engine — what a command's words stand for (1.53), for the reading of the folders and files a command reaches
 * (shell-folders.js, shell-reach.js) alone: what a substitution prints, what `read`, `set --`, `printf -v`, several PowerShell names or a
 * cmdlet set, a program held in a variable, a function or a script block called with its arguments.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const { RE_BASH_GROUP_WORD, programAt, shellCommandWords } = require("./shell-lex.js"); // load time
const { SHELL_VAR } = require("./shell-files.js"); // load time
const { bodyMayWrite } = require("../probe.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let approvalProgram; // shell-git.js
let APPROVAL_WRAPPERS, APPROVAL_REMOVERS, APPROVAL_MOVERS, APPROVAL_WRITERS_ANY, APPROVAL_SHELLS, RE_HERE_COMMAND; // shell-lex.js
let shellVarText, shellVarNames, RE_SHELL_WILD, shellWork, psParams, PS_FILE_ALIASES, PS_FILE_CMDLETS; // shell-files.js
let textAt, wholeWords, hereText, psParts, psWholeText, holdWhole, foldTexts; // shell-folders.js
let listedItems, itemsIn, isFiltered, MAYBE; // shell-reach.js
let shellProducedText; // approval.js
let byMore, callForms, bashForms, itemsText, parentItems, listText, blockText, noteWas; // shell-more.js
let own; // core.js
function __link(E) { ({ byMore, callForms, bashForms, itemsText, parentItems, listText, blockText, noteWas, approvalProgram, APPROVAL_WRAPPERS, APPROVAL_REMOVERS, APPROVAL_MOVERS, APPROVAL_WRITERS_ANY, APPROVAL_SHELLS, RE_HERE_COMMAND, shellVarText, shellVarNames, RE_SHELL_WILD, shellWork, psParams,
  PS_FILE_ALIASES, PS_FILE_CMDLETS, wholeWords, hereText, psParts, psWholeText, holdWhole, foldTexts, listedItems, itemsIn, isFiltered, MAYBE, shellProducedText, own, textAt } = E); }

// ---- A listing as a value. The items another command lists (listedItems) stand in a text as one mark, `\u0003N\u0003` — a variable, a loop
// or a substitution hands it on like any text —, N their place in the reading's list (W.marks).
const MARK = "\u0003", RE_MARK = /\u0003(\d+)\u0003/;
// (one holds so many items, each with so many filters, a command so many in all — a listing made again and again from itself doubles them:
// past one, no value, and too long to read where the command names the spec state, as ownBounds')
const MARK_ITEMS = 1024, MARK_CUTS = 64, MARKS_HELD = 65536;
function markOf(items, ctx) {
  if (!items.length) return SHELL_VAR;
  const W = ctx.wholes, all = W.marks || (W.marks = []);
  W.held = (W.held || 0) + items.length;
  if (items.length > MARK_ITEMS || W.held > MARKS_HELD || items.some(([, l]) => l.cuts && l.cuts.length > MARK_CUTS)) { W.reachOver = true; return SHELL_VAR; }
  all.push(items);
  return MARK + (all.length - 1) + MARK;
}
// A text that holds a mark → { pre, items, post }; null: none
function marked(t, ctx) {
  const m = t.includes(MARK) ? RE_MARK.exec(t) : null, all = ctx.wholes.marks || [];
  return m && all[Number(m[1])] ? { pre: t.slice(0, m.index), items: all[Number(m[1])], post: t.slice(m.index + m[0].length) } : null;
}

// ---- PowerShell's other spellings of a name, as the one the readings know: `${d}`, a scope before it (`$script:d`), `$args[0]`; `| & x` is
// `| x`, `| & { … }` the block for each item. Outside single quotes; one pass.
const RE_PS_SPELL = /'[^']*'|\$(PSItem)\b|\$\{(?:(?:script|global|local|private|using):)?([A-Za-z_]\w*)\}(?![\w:])|\$(?:script|global|local|private|using):(?=[A-Za-z_])|\$args\[(\d{1,2})\]|\|[ \t]*&[ \t]*(\{)|\|[ \t]*&[ \t]+|(?<=[\s(|,;])[\u2013-\u2015](?=[A-Za-z])/gi;
const RE_PS_SPELL_IN = /\$(PSItem)\b|\$\{(?:(?:script|global|local|private|using):)?([A-Za-z_]\w*)\}(?![\w:])|\$(?:script|global|local|private|using):(?=[A-Za-z_])|\$args\[(\d{1,2})\]/gi;
const RE_PS_QUOTED = /"(?:[^"`]|`[\s\S])*"/g;
function psSpelled(text0, ctx) {
  const text = eachCalls(byMore(ctx) ? callForms(text0) : text0);
  if (!/\$\{|\$args\[|:|\|[ \t]*&|[\u2013-\u2015]|\$PSItem/i.test(text)) return text;
  const name = (m, it, n, k) => (it ? "$_" : n ? "$" + n : k !== undefined ? "$__arg" + k : "$");
  let out = "", at = 0;
  const plain = (t) => t.replace(RE_PS_SPELL, (m, it, n, k, b) => (m[0] === "'" ? m : /[\u2013-\u2015]/.test(m[0]) ? "-" : m[0] === "|" ? (b ? "| % {" : "| ") : name(m, it, n, k)));
  for (const m of text.matchAll(RE_PS_QUOTED)) { out += plain(text.slice(at, m.index)) + m[0].replace(RE_PS_SPELL_IN, name); at = m.index + m[0].length; }
  return out + plain(text.slice(at));
}

// ---- Bash tells two names apart by their case (`D=.specs; d=dist`), what the reading tracks does not: where a text has both, the one that comes
// second is given a name of its own, wherever it is set or read (a program's `of=…` is no name). One pass more; past so much more text, too long.
const RE_BASH_NAME = /(\$\{?[#!]?)([A-Za-z_]\w*)|(?<![\w$.\/:-])([A-Za-z_]\w*)(?=(?:\[[^\]\s]*\])?\+?=)|\b((?:for|select)[ \t]+)([A-Za-z_]\w*)(?=[ \t\r\n;])|\b((?:read|mapfile|readarray|export|local|declare|typeset|readonly|unset|getopts|printf[ \t]+-v)\b)([^;&|<>\n(){}]*)/g;
const RE_BASH_NAMED = /(\$\{?[#!]?)([A-Za-z_]\w*)|(?<![\w$.\/:-])([A-Za-z_]\w*)(?=(?:\[[^\]\s]*\])?\+?=|[ \t]|$)/g; // (the words after one of those)
const RE_OWN_NAME = /^(?:HOME|PWD|OLDPWD|USERPROFILE)$/, RENAMED_TEXT = 16384;
function bashSpelled(text0, ctx) {
  const text = byMore(ctx) ? bashForms(text0) : text0; // (1.57)
  if (!/=|\b(?:for|select|read|mapfile|readarray|getopts|printf)\b/.test(text) || (/\b(?:pwsh|powershell)\b/i.test(text) && !byMore(ctx))) return text; // (PowerShell's are one name)
  const W = ctx.wholes, all = W.spelled || (W.spelled = new Map());
  const each = (f) => text.replace(RE_BASH_NAME, (m, ref, a, set, loop, b, cmd, rest) => (ref ? ref + f(a) : set ? (/^[oi]f$/.test(set) ? set : f(set)) : loop ? loop + f(b) : cmd + rest.replace(RE_BASH_NAMED, (x, r, n, w) => (r ? r + f(n) : f(w)))));
  let two = false, more = 0;
  each((n) => { const k = n.toLowerCase(), l = all.get(k); if (!l) all.set(k, [n]); else if (!l.includes(n)) { if (RE_OWN_NAME.test(n)) l.unshift(n); else l.push(n); } if (l && l.length > 1) two = true; return n; });
  if (!two) return text;
  const out = each((n) => { const at = all.get(n.toLowerCase()).indexOf(n); if (at < 1) return n; more += 2 + String(at).length; return n + "__" + at; });
  if (more > RENAMED_TEXT) { W.reachOver = true; return text; }
  return out;
}

// (`( … ).ForEach({ … })`, `$l.ForEach({ … })`: the block for each item, as a pipe hands it one)
function eachCalls(text) {
  if (!/\.ForEach\(\s*\{/i.test(text)) return text;
  const pairs = bracePairs(text, "ps");
  let out = "", at = 0;
  const shuts = [];
  for (const m of text.matchAll(/\.ForEach\(\s*\{/gi)) { const shut = pairs.get(m.index + m[0].length - 1), end = shut === undefined ? null : /^\}\s*\)/.exec(text.slice(shut, shut + 64)); if (end) shuts.push([m.index, m.index + m[0].length, " | % {"], [shut, shut + end[0].length, "}"]); }
  for (const [a, b, t] of shuts.sort((x, y) => x[0] - y[0])) { out += text.slice(at, a) + t; at = b; }
  return out + text.slice(at);
}

// ---- What a command prints, as text: echo's, printf's and a PowerShell expression's, a path's folder or its last name; the items of a
// listing: their mark; SHELL_VAR: out of sight
// (one in another: each is read once while the outermost is — nothing the reading tracks changes meanwhile —, PRINTS_DEEP of them at most)
const PRINTS_DEEP = 64;
function printedText(seg, mode, ctx) {
  if (!seg || !shellWork(ctx, 16)) return SHELL_VAR;
  const W = ctx.wholes, outer = !W.prints, all = W.prints || (W.prints = { deep: 0, said: new Map() });
  if (all.said.has(seg)) return all.said.get(seg);
  if (all.deep >= PRINTS_DEEP) { W.reachOver = true; return SHELL_VAR; }
  all.deep++;
  try { const t = printedNow(seg, mode, ctx); all.said.set(seg, t); return t; } finally { all.deep--; if (outer) W.prints = null; }
}
function printedNow(seg, mode, ctx) {
  const words = wholeWords(seg, mode, ctx), raw = words.raw, k = programAt(words, raw), p = k >= 0 ? approvalProgram(words[k]) : "", args = words.slice(k + 1).filter((w) => !/^-/.test(w));
  if (k >= 0 && RE_HERE_COMMAND.test(words.slice(k).join(" "))) return hereText(ctx);
  if (byMore(ctx) && mode === "bash" && (words[0] === "which" || (/^(?:command|type|whence)$/.test(words[0] || "") && /^-[vVpP]$/.test(words[1] || "")))) { const l = words.slice(1).filter((w) => !/^-/.test(w)); if (l.length === 1) return shellVarText(l[0], ctx.vars, ctx); } // (1.57: where a program is: that program)
  if (mode === "ps") {
    const t = words.length ? psWholeText(psParts(seg, 0, ctx, 0), ctx) : SHELL_VAR;
    if (t && t !== SHELL_VAR) return t;
  } else if (/^(?:echo|print|printf)$/.test(p)) {
    const t = shellProducedText(Object.assign(words.map((w) => (byMore(ctx) ? w : shellVarText(w, ctx.vars, ctx))), { raw, docs: seg.docs, herestrings: seg.herestrings }));
    return t === null ? SHELL_VAR : t.trim();
  } else if (byMore(ctx) && p === "dirname" && args.length) { // (1.57: the folder of each item, the item still known)
    const its = args.flatMap((w) => { const t = heldText(w, mode, ctx); return t.includes(SHELL_VAR) ? [] : parentItems(t, mode, ctx); });
    return its.length ? itemsText(its, ctx) : SHELL_VAR;
  } else if (args.length === 1 && /^(?:dirname|basename|realpath|readlink|cygpath)$/.test(p)) {
    // (of a loop's value: of each one it takes; of a listing's item: its pattern's folder or last name, or — found below a start, or chosen by a
    // filter — some folder below it, a name no text gives)
    const of = (w) => { const t = w.replace(/([^\\/])[\\/]+$/, "$1"); return p === "dirname" ? t.replace(/[\\/][^\\/]*$/, "") || "." : p === "basename" ? t.replace(/^[\s\S]*[\\/]/, "") : t; };
    const held = /[$%]/.test(args[0]) ? foldTexts(args[0], mode, ctx) || [] : [], each = (held.length ? held : [args[0]]).map((w) => shellVarText(w, ctx.vars, ctx)).filter((t) => !t.includes(SHELL_VAR));
    if (each.length === 1 && !each[0].includes(MARK)) return of(each[0]);
    return markOf(each.flatMap((t) => (t.includes(MARK) ? itemsIn(t, mode, ctx) || [] : [{ pre: "", t, l: {}, post: "" }]).flatMap((x) => {
      if (!/^(?:dirname|basename)$/.test(p)) return [[x.t, { ...x.l, pre: x.pre, post: x.post }]];
      const all = x.pre + x.t + x.post, sure = !x.l.find && !x.l.any && !isFiltered(x.l);
      if (x.l.files && !/[^\\/.]\.\w+$/.test(all)) return []; // (`ls X`: X itself, if it is a file)
      return sure ? [[x.l.bare && p === "dirname" ? of(x.pre + "x") : of(all), {}]] : p === "dirname" && !x.post ? [[x.l.find ? x.pre + x.t : of(all), { any: true }]] : [];
    })), ctx);
  }
  return markOf(listedItems(seg, mode, ctx), ctx);
}
// A word with what each substitution in it prints put in its place (outs: the last command of each whose output the lexer could not say)
function printedWord(t, outs, mode, ctx) {
  if (!outs || !t.includes(SHELL_VAR)) return t;
  const parts = t.split(SHELL_VAR);
  return parts.length !== outs.length + 1 ? t : parts.map((p, i) => (i ? (byMore(ctx) && !outs[i - 1] && outs.from ? listText(outs.from[i - 1], mode, ctx) : printedText(outs[i - 1], mode, ctx)) + p : p)).join("");
}

// ---- The program a word stands for: one held in a variable (Bash: in quotes too — with none it is the words it holds, wholeWords), one a
// PowerShell ( … ) gives, an alias the command sets. list: the words, each { w, r, q, s }
const isFileProgram = (p) => PS_FILE_CMDLETS.has(own(PS_FILE_ALIASES, p) ? PS_FILE_ALIASES[p] : p) || APPROVAL_REMOVERS.has(p) || APPROVAL_MOVERS.has(p) || APPROVAL_WRITERS_ANY.has(p);
const RE_PS_OPERATOR = /^-(?:[ci]?(?:eq|ne|g[te]|l[te]|(?:not)?(?:like|match|contains|in)|replace|split)|join|is(?:not)?|as|and|or|xor|not|b(?:and|or|xor|not)|sh[lr])$/i; // (the language's own, all of them but `-f`)
function heldProgram(list, words, mode, ctx) {
  let i = 0;
  if (mode === "bash") while (i < list.length && (RE_BASH_GROUP_WORD.test(list[i].w) || /^[A-Za-z_]\w*=/.test(list[i].w) || /^-/.test(list[i].w) || APPROVAL_WRAPPERS.has(approvalProgram(list[i].w)))) i++;
  if (mode === "bash") while (list[i + 1] && /^(?:busybox|toybox)$/.test(approvalProgram(list[i].w)) && !/^-/.test(list[i + 1].w)) list.splice(i, 1);
  // (1.57: `. $r …` runs it too, in the scope it stands in; the one of several words `Get-Command ri -CommandType Alias` hands back; find, its actions; a shell, its script)
  const more = byMore(ctx), runs = (p) => isFileProgram(p) || (more && (p === "find" || APPROVAL_SHELLS.has(p))), oneOf = (s) => (more && s.includes(",") && !s.includes(SHELL_VAR) && shellWork(ctx, s.length) ? s.split(",").map((w) => w.trim()).find((w) => runs(approvalProgram(w))) || s : s);
  if (more && mode === "ps" && list.length > 1 && list[0].w === "." && !list[0].q) { const l = heldProgram(list.slice(1), words, mode, ctx); if (l[0] && runs(approvalProgram(l[0].w))) return l; }
  const x = list[i], put = (w) => { list[i] = { ...x, w, r: w, q: false }; };
  if (!x) return list;
  const v = /^\$\{?([A-Za-z_]\w*)\}?$/.exec(x.w), n = v && v[1].toLowerCase(), t = v && own(ctx.vars, n) ? oneOf(ctx.vars[n].trim()) : more && mode === "bash" && (n === "shell" || n === "bash") ? "bash" : ""; // (`"$SHELL" -c …`: the user's, where the command sets none)
  const next = list[i + 1] ? list[i + 1].w : mode === "ps" && !words.pipeFrom ? "=" : ""; // (1.57: `"$R" -rf x`, `& $r -Recurse x` — a switch, not an operator of PowerShell's)
  // (1.57: a name set again in a branch: the one of its values that does a file, with the words behind it)
  const held = more && v && ctx.vars[n] === SHELL_VAR && ctx.folds && ctx.folds[mode + ":=" + n], some = held && shellWork(ctx, held.length) ? held.map((h) => (mode === "bash" ? h.trim().split(/\s+/) : [h])).find((h) => runs(approvalProgram(h[0]))) : null;
  if (some) list.splice(i, 1, ...some.map((w) => ({ ...x, w, r: w, q: false })));
  else if (t && !/[\s,]/.test(t) && !t.includes(SHELL_VAR) && runs(approvalProgram(t)) && !(/^[-+*/%]?=/.test(next) || (!more ? /^-[a-z]+$/i.test(next) : mode === "ps" && RE_PS_OPERATOR.test(next)))) put(t);
  else if (mode === "ps") {
    const a = ctx.alias && own(ctx.alias, x.w.toLowerCase()) ? ctx.alias[x.w.toLowerCase()] : null, up = ctx.segsNow && words.idx > 0 && !words.contOf && !words.pipeFrom ? ctx.segsNow[words.idx - 1] : null;
    if (a) put(a);
    else if (up && up.lex === words.lex && up.depth > words.depth && !up.groupOf) { // (`& ('Remove' + '-Item') …`: the ( … ) stands first)
      const g = oneOf(psWholeText(psParts(up, 0, ctx, 0), ctx));
      if (g && !/[\s,]/.test(g) && runs(approvalProgram(g))) { if (more && /^\.(?:Path|Source|Definition|Name)$/i.test(x.w)) list.shift(); list.unshift({ w: g, r: g, q: false, s: false }); }
    }
  }
  return list;
}

// ---- What a simple command sets, where shellTrack reads none of it (after it, so this one's answer stands)
const putVar = (ctx, mode, name, text) => {
  const k = String(name).replace(/^env:/i, "").toLowerCase();
  noteWas(mode, k, ctx); // (1.57)
  ctx.setN = (ctx.setN || 0) + 1;
  ctx.vars[k] = text;
  if (ctx.unseen) ctx.unseen.delete(k);
  if (ctx.folds) { delete ctx.folds[mode + ":" + k]; delete ctx.folds[mode + ":=" + k]; }
  if (ctx.kin) delete ctx.kin[mode + ":" + k];
  // (a list, as `$b = 'x', 'y'` holds one: each is a value of the name)
  if (mode === "ps" && text.includes(",") && shellWork(ctx, text.length)) (ctx.folds || (ctx.folds = Object.create(null)))["ps:=" + k] = text.split(",").map((x) => x.trim()).filter(Boolean);
};
// (the arguments given: so many, of so much text — `set -- "$@" "$@"` again and again doubles them; past it, none)
const ARGS_HELD = 1024, ARGS_TEXT = 65536;
function putArgs(ctx, list) {
  const past = list.length > ARGS_HELD || list.reduce((n, w) => n + w.length, 0) > ARGS_TEXT;
  if (past) ctx.wholes.reachOver = true;
  ctx.args = past ? null : list;
}

// ---- What a condition chooses. A condition on a loop's item — on the item, on a name built from it (`n=${f##*.}`, `$p = $_.FullName`), on
// what a command says of it — leaves which of them go out of sight from there on: those a wildcard or a listing gave are undecided (MAYBE: a
// file of the state's own where the listing is inside .specs/, nothing above it); names written out still go. One that names nothing of an
// item (`[ "$V" = 1 ]`) chooses none, and one that asks what the item is says it itself (says).
// ctx.kin: a name → the loops' items it comes from, each by the loop's variable and when it took it (LOOPS), or the arguments it was called
// with (GIVEN); ctx.within: the condition being read
const LOOPS = "#", GIVEN = ":$", KIN = 8, CHOSEN = 8;
const RE_STATUS = /\$(?:\?|LASTEXITCODE\b)/i, RE_BASH_REF = /\$\{?[#!]?([A-Za-z_]\w*|[0-9@*])/g, RE_HOW_MANY = /\$\{#\w+\[[@*]\]\}|\$\w+\.Count\b/gi; // (how many a list has: nothing of one of them)
const namesIn = (w0, mode) => { const w = w0.replace(RE_HOW_MANY, ""); return mode === "bash" ? [...w.matchAll(RE_BASH_REF)].map((m) => m[1].toLowerCase()) : shellVarNames(w); };
// (the arguments a text holds the items of, `$1`'s put in: each by its place)
const givenIn = (t, ctx) => { const m = t.includes(MARK) && ctx.args ? t.match(/\u0003\d+\u0003/g) || [] : []; return m.length ? ctx.args.flatMap((a, i) => (m.some((x) => a.includes(x)) ? ["bash" + GIVEN + (i + 1)] : [])) : []; };
function kinOf(n, mode, ctx) {
  const k = mode + ":" + n, l = mode + ":=" + n, f = ctx.folds || {};
  if (/^[0-9@*]$/.test(n)) return (ctx.args || []).flatMap((a, i) => (a.includes(MARK) && (!/\d/.test(n) || Number(n) === i + 1) ? ["bash" + GIVEN + (i + 1)] : []));
  return (ctx.kin && ctx.kin[k]) || (own(f, k) ? [k] : own(f, l) ? [l] : []);
}
// A name given a value (shellTrack's set): the items that value comes from → does it come from what a command said of one (ctx.outs)?
function noteKin(k, value, mode, ctx) {
  const names = ctx.folds || ctx.args || ctx.kin ? namesIn(value, mode) : [], from = [...new Set(names.flatMap((n) => kinOf(n, mode, ctx)).concat(givenIn(value, ctx)))].slice(0, KIN);
  if (from.length) (ctx.kin || (ctx.kin = Object.create(null)))[mode + ":" + k] = from; else if (ctx.kin) delete ctx.kin[mode + ":" + k];
  return (!!ctx.outs && names.some((n) => n !== k && ctx.outs.has(n))) || (!!ctx.looped && RE_STATUS.test(value));
}
const RE_ITEM_VAR = /^\$\{?(\w+)\}?(?:\.(?:FullName|(?:Provider)?Path|PSPath|PSIsContainer|Exists|Name))?[\\/]*$/i, RE_ALL_MARK = /^(?:\.\/)?\u0003\d+\u0003\/?$/;
// Does the word stand for an item itself (or for no item at all)?
function itsItem(w, mode, ctx) {
  const m = w === "{}" ? null : RE_ITEM_VAR.exec(w), n = m && m[1].toLowerCase(), held = m && ctx.folds && ctx.folds[mode + ":=" + n];
  if (!m) return w === "{}" || w.includes(MARK);
  return !(ctx.outs && ctx.outs.has(n)) && (!!(ctx.folds && own(ctx.folds, mode + ":" + n)) || (held && held.some((v) => v.includes(MARK)) ? held.every((v) => !v.includes(MARK) || RE_ALL_MARK.test(v)) : ((ctx.kin && ctx.kin[mode + ":" + n]) || []).every((x) => x.includes(GIVEN)))); // (an argument: the item it was given)
}
// What a test of one operand says of the item it names, [where it holds, where it does not], as bits of what is known: a file may be it (1) or
// is not (2 with it), a folder may be it (4) or is not (8) — so both of two things known are their bits together, and what two ways have in common the bits of
// both. SOME: a few of either (REST: the others); 0: nothing. A file of the state's is there, is read and is not empty; it is no link, and a folder always
// "runs". OPEN: the text does not say which ones, and that lasts (a name set there may tell them apart).
const IS_FILE = 12, IS_FOLDER = 3, RUNS = 1, SOME = 5, OPEN = 16, REST = 32, UNDECIDED = [OPEN, OPEN];
const says = (op) => (op === "f" ? [IS_FILE, IS_FOLDER] : op === "d" ? [IS_FOLDER, IS_FILE] : op === "x" ? [RUNS, IS_FILE] : "Lhz".includes(op) ? [SOME, 0] : [0, SOME]);
const FILES = (x) => (x.file ? 2 : 0), FOLDERS = (x) => (x.file ? 0 : 2), RUNNABLE = (x) => (x.file ? 1 : 2);
const cutsOf = (bits) => [bits & 8 && FILES, bits & 2 && FOLDERS, (bits & SOME) === SOME ? MAYBE : bits & RUNS && RUNNABLE].filter(Boolean);
// (what may stand in a condition, or before `||`, and is no question about an item; what after `||` only ends the round, after `&&` leaves it)
const RE_NO_QUESTION = /^(?:cd|chdir|pushd|popd|mkdir|md|read|echo|printf|true|false|:|sleep|touch|chmod|set)$/, RE_LEAVES = /^(?:exit|return|continue|break|true|false|:|echo|printf|logger|throw|write-(?:host|warning|error|output))$/, RE_GONE = /^(?:exit|return|continue|break|throw)$/;
const RE_GIT_ASKS = /^(?:check-ignore|grep)\b|^(?:ls-files|diff|diff-index|diff-files|cat-file|show-ref|rev-parse)\b.* (?:--error-unmatch|--quiet|--exit-code|-q|-e)(?= |$)/;
const RE_PS_NOT = /^(?:-not|!)$/i, RE_PS_NULL = /^\$null$/i;
// (Bash's `(( n > 3 ))`, whose names stand bare — two of them side by side, or a path, are a command in two pairs of parentheses)
const isArith = (words) => words.depth > 1 && !/[A-Za-z_]\w*\s+[$A-Za-z_]|[.\/~]/.test(words.join(" "));
const leadOf = (words) => words.slice(0, words.findIndex((w) => !RE_BASH_GROUP_WORD.test(w)) + 1 || words.length).filter((w) => RE_BASH_GROUP_WORD.test(w));
// Is the command part of the condition being read? In Bash, of the `if` or loop it stands in (noteFlow); in PowerShell that ends where its
// block opens, and what a substitution in it runs is no part of it (the lexer gives that before the command that holds it).
function inTest(words, mode, ctx) {
  if (mode !== "ps") { const l = ctx.flow ? ctx.flow.frames : []; let i = l.length - 1; while (i > 0 && l[i].k === "scope") i--; return i > 0 && !!l[i].cond; }
  const w = ctx.within, segs = ctx.segsNow || [];
  if (!w || w.segs !== segs) return false;
  const { at } = w;
  while (w.to < words.idx) {
    const prev = segs[w.to], s = segs[++w.to];
    if ((s.lex === at.lex && s.depth <= at.depth) || (s.brace > at.brace && prev.brace <= at.brace && !prev.openBrace)) { ctx.within = null; return false; }
  }
  return words.lex === at.lex && words.brace === at.brace;
}
// → null: no choice; else what it says of each item, [where it holds, where it does not]
function asks(words, test, was, mode, ctx) {
  const segs = ctx.segsNow || [], k = programAt(words, words.raw), p = k >= 0 ? approvalProgram(words[k]) : "", args = words.slice(k + 1), next = segs[words.idx + 1];
  const item = (w) => !(words.printed || []).length && itsItem(w, mode, ctx); // (an output is none)
  const idle = RE_NO_QUESTION.test(p) || isFileProgram(p) || (mode === "bash" && words.every((w) => RE_BASH_GROUP_WORD.test(w) || /^[A-Za-z_]\w*\+?=/.test(w))), inside = inTest(words, mode, ctx), lead = leadOf(words);
  // (what comes next is run where it fails: `node check.js "$f" || rm "$f"`)
  const does = next ? approvalProgram(next.find((w) => !RE_BASH_GROUP_WORD.test(w)) || "") : "", fails = !!does && !!words.onFail && (!RE_LEAVES.test(does) || next.writes.length > 0);
  if (mode === "ps") {
    if (words.openParen && /^(?:if|elseif|while|until|switch)$/i.test(words[0] || "")) { ctx.within = { at: words, segs, to: words.idx }; return null; }
    // (one side of an `-and` / `-or`, in parentheses of its own or not — never what a method or a command is handed there)
    const up = segs[words.idx - 1], joins = (w) => /^-(?:and|or|xor)$/i.test(w || ""), side = inside && (words.depth === ctx.within.at.depth + 1 || !up.openParen || joins(up[up.length - 1]) || RE_PS_NOT.test(up[up.length - 1] || ""));
    const alone = side ? words.slice(joins(words[0]) ? 1 : 0, joins(words[words.length - 1]) ? -1 : undefined) : words;
    const not = RE_PS_NOT.test(alone[0]), l = not ? alone.slice(1) : alone, path = (side ? l.slice(1) : args).filter((w) => !/^-/.test(w));
    const one = l.length === 1 ? (not ? l[0] : l[0].replace(/^!/, "")) : approvalProgram(l[0] || "") === "test-path" && path.length === 1 ? path[0] : l.length === 3 && /^-(?:eq|ne)$/i.test(l[1]) ? (RE_PS_NULL.test(l[0]) ? l[2] : RE_PS_NULL.test(l[2]) ? l[0] : null) : null;
    if (one !== null && (!words.openParen || joins(words[words.length - 1])) && was !== "switch" && !(inside && /^switch$/i.test(ctx.within.at[0])) && item(one) && (was || !inside || side)) return /\.PSIsContainer$/i.test(one) && l.length === 1 && (not || /^!/.test(l[0])) ? [IS_FILE, IS_FILE] : null;
    if (inside && !idle) return UNDECIDED;
  } else if (mode === "bash") {
    const { mid } = ctx.flow;
    if (ctx.flow.tail) return null;
    if (p === "read") return fails && !lead.length ? UNDECIDED : null; // (a loop's own; `tail -c1 "$f" | read -r _ || …` asks)
    if (mid || /^(?:\[\[?|test)$/.test(words[lead.length] || "")) {
      const l = words.slice(lead.length + (mid ? 0 : 1)).filter((w) => !/^\]\]?$/.test(w)), no = (lead.includes("!") && words[lead.length] !== "[[") !== (l[0] === "!"), [op, at] = l[0] === "!" ? l.slice(1) : l, one = at === undefined ? op : at;
      if (l.length - (l[0] === "!") > 2 || (at !== undefined && !/^-[adefhnrswxzL]$/.test(op)) || !item(one || "")) return UNDECIDED;
      const [holds, not] = says(at === undefined ? "n" : op[1]);
      return no ? [not, holds] : [holds, not];
    }
    if (isArith(words) || (inside && !idle)) return UNDECIDED;
    if (test && isFileProgram(p)) return null; // (`if cp "$f" x; then`: whether it went well is no question about the item)
    // (a function of the command's own that does nothing to a file: what it says is what it is for — `is_old "$f" && rm "$f"`)
    const f = (words.onPass || words.onFail) && ctx.fns && ctx.fns.get(words[k]);
    if (f && !bodyMayWrite(f.body)) return UNDECIDED;
  }
  if (test || (p === "git" && RE_GIT_ASKS.test(args.join(" ")))) return UNDECIDED;
  return mode !== "cmd" && fails && !idle && !words.slice(0, Math.max(k, 0)).some((w) => /^(?:xargs|parallel)$/.test(w)) ? UNDECIDED : null;
}

// ---- What is known of the items where a command runs. A state: { m: what holds of each, by its place's number (the bits above), weak }; null:
// nothing runs there. Where two ways meet, what both know — but OPEN, which either keeps. (weak: a command that does not ask does not fail
// either — `[ -f "$f" ] && cp "$f" x || …` —: the other way counts, where there is one.)
const meet = (a, b) => {
  if (!a || !b) return a || b;
  if (!a.weak !== !b.weak) return a.weak ? b : a;
  if (a.m === b.m) return a;
  const m = new Map();
  for (const [k, v] of a.m) { const n = (v & (b.m.get(k) || 0)) | (v & OPEN); if (n) m.set(k, n); }
  for (const [k, v] of b.m) if (v & OPEN) m.set(k, (m.get(k) || 0) | OPEN);
  return { m, weak: a.weak };
};
const said = (st, places, bits) => { if (!st || !bits || !places.length) return st; const m = new Map(st.m); for (const e of places) m.set(e.n, (m.get(e.n) || 0) | bits); return { m, weak: st.weak }; };
const weakly = (st) => st && { m: st.m, weak: true };
const open = (st, by) => { if (!st || !by || st.m === by.m) return st; const m = new Map(st.m); for (const [k, v] of by.m) if (v & OPEN) m.set(k, (m.get(k) || 0) | OPEN); return { m, weak: st.weak }; };
// (what a process of its own asked tells nothing apart after it, but by how it went)
const shut = (st, from, as) => { if (!st || st.m === from.m) return st; const m = new Map(); for (const [k, v] of st.m) m.set(k, v & OPEN && !((from.m.get(k) || 0) & OPEN) ? (v & ~OPEN) | as : v); return { m, weak: st.weak }; };
// Where an item stands that a condition chooses from: a loop's values (folds), a call's arguments, a name set from them (vars), what xargs or
// find hands a script (found)
const heldAt = (c, [box, k]) => (box === "found" ? c.found : c[box] ? c[box][k] : undefined);
// The place's values with what is known of them (a text's `known`: place → { n: its number, base: what stood there, texts: by what is known })
function putKnown(ctx, e, bits0) {
  const bits = (bits0 & 15) | (bits0 & (OPEN | REST) ? SOME : 0), [box, k] = e.place;
  if (!e.texts.has(bits)) e.texts.set(bits, cutsOf(bits).reduce((v, c) => e.to(v, c), e.base));
  const v = e.texts.get(bits);
  if (box === "found") ctx.found = v; else ctx[box][k] = v;
  e.at = v;
}
// (a value that is none of the place's: set anew since — what was known of it goes)
const isKnown = (e, v) => v === e.at || [...e.texts.values()].includes(v);
function know(ctx, st) {
  for (const [key, e] of ctx.flow.known) {
    const v = heldAt(ctx, e.place);
    if (v === undefined || !isKnown(e, v)) { ctx.flow.known.delete(key); continue; }
    const bits = st.m.get(e.n) || 0;
    if (v !== e.at || e.bits !== bits) putKnown(ctx, e, e.bits = bits);
  }
}

// ---- The way a script runs (ctx.flow: { segs, lex, depth, up, last, known, frames }), as far as its conditions go: each frame — the text, an `if`, a loop, a
// `case`, a { … } or ( … ) — with the list being read in it: ok / no, what is known where it went well so far, where it did not; res, the
// same of its last command, which op joined to them; cur: where that one ran; start: where the frame began.
const frame = (k, start, more) => ({ k, start, cur: start, ok: undefined, no: undefined, op: "", res: null, ...more });
const listEnd = (f) => {
  if (f.res) { const [s, n] = f.res; f.ok = f.op === "||" ? meet(f.ok, s) : s; f.no = f.op === "&&" ? meet(f.no, n) : n; f.res = null; }
  return f.ok === undefined ? [f.start, f.start] : [f.ok, f.no];
};
const begin = (f, st) => { f.start = st || f.start; f.cur = f.start; f.ok = f.no = undefined; f.res = null; f.op = ""; };
// The next command of the frame's list, behind op → where it runs (where nothing does, as the frame began)
function step(f, op) {
  if (op !== "|") {
    const [ok, no] = listEnd(f);
    f.cur = (op === "&&" ? ok : op === "||" ? no : meet(ok, no)) || f.start;
    f.op = op;
  }
  f.res = [f.cur, weakly(f.cur)];
  return f.cur;
}
// (…of a `[[ … ]]`, where `&&` binds before `||`: alt, where one of the sides before held)
function nextStep(f, op) {
  if (!f.test || op !== "||") return step(f, op);
  const [ok, no] = listEnd(f);
  f.alt = meet(f.alt, ok);
  begin(f, no);
  return step(f, "");
}
const within = (f, node) => { let n = node; while (n && f && n.n > f.n) n = n.up; return !f || n === f; };
const topFlow = (ctx) => ctx.flow.frames[ctx.flow.frames.length - 1];
function leaveFrame(ctx, res) { const { frames } = ctx.flow; frames.pop(); frames[frames.length - 1].res = res; }
function closeFrame(ctx) {
  const f = topFlow(ctx);
  if (f.def) { leaveFrame(ctx, [f.start, f.start]); return; } // (a definition: nothing of it ran)
  const l = listEnd(f).map((st, i) => (f.sub ? shut(f.left ? meet(st, f.left) : st, f.start, i ? REST : SOME) : st));
  if (f.test) l[0] = meet(f.alt, l[0]);
  leaveFrame(ctx, f.not ? [l[1], l[0]] : l);
}
const flowOf = (segs, lex, depth, up, known, st) => ({ segs, lex, depth, up, last: null, known, frames: [frame("text", st, { scope: null })] });
function turn(words, mode, fl, ctx) {
  ctx.flow = fl;
  if (words === fl.last) return;
  if (mode === "bash") bashFlow(words, fl, ctx); else if (mode === "ps") psFlow(words, fl, ctx); else step(topFlow(ctx), "");
  fl.last = words;
}
// Before each command is read: where it stands → what is known of the items there
function noteFlow(words0, mode, ctx, depth) {
  const segs = ctx.segsNow, words = segs[words0.idx] || words0, { lex } = words;
  let fl = ctx.flow || null;
  while (fl && (fl.depth > depth || (fl.depth === depth && fl.lex > lex))) { // (a text in a text, or a substitution's commands, read to their end)
    const { up } = fl, f = up && fl.segs === up.segs ? up.frames[up.frames.length - 1] : null;
    for (ctx.flow = fl; f && fl.frames.length > 1;) closeFrame(ctx);
    if (f) { const [ok, no] = listEnd(fl.frames[0]), st = meet(ok, no); f.res = f.res && f.res.map((x) => open(x, st)); } // (what is asked there is told by what it prints: `n=$(grep -c x "$f")`)
    fl = up;
  }
  if (!fl || fl.segs !== segs) fl = flowOf(segs, 0, depth, fl, new Map(), { m: new Map() });
  while (fl.lex < lex) { // (a substitution's commands come before the command that holds it, and run where that one stands: its turn first)
    let i = words.idx + 1;
    while (segs[i] && segs[i].lex > fl.lex) i++;
    if (segs[i] && segs[i].lex === fl.lex) turn(segs[i], mode, fl, ctx);
    fl = flowOf(segs, fl.lex + 1, depth, fl, fl.known, fl.frames[fl.frames.length - 1].cur);
  }
  turn(words, mode, fl, ctx);
  know(ctx, topFlow(ctx).cur);
}
// (Bash's `[[ a && ( b || c ) ]]`, whose sides the lexer gives as commands: a frame of its own, each side a test. mid: this one began inside it; tail: it
// goes on with the last side — the `]]` behind a `)`, what follows a group in a pattern)
function bashFlow(words, fl, ctx) {
  const { last } = fl, node = words.scope || null, { frames } = fl, lead = leadOf(words), at = words[lead.length];
  if (last && last.includes("]]") && topFlow(ctx).test) closeFrame(ctx);
  fl.mid = !!last && fl.open;
  fl.tail = fl.mid && !last.onPass && !last.onFail && !last.openParen;
  fl.open = (fl.mid || at === "[[") && !words.includes("]]");
  let op = !last ? "" : last.onPass ? "&&" : last.onFail ? "||" : words.pipeFrom ? "|" : "";
  while (frames.length > 1 && !within(topFlow(ctx).scope, node)) closeFrame(ctx);
  const into = [];
  for (let n = node; n !== topFlow(ctx).scope; n = n.up) into.push(n);
  for (const n of into.reverse()) {
    const was = (last || []).filter((w) => !RE_BASH_GROUP_WORD.test(w) && w !== "[["), def = was[0] === "function" || (was.length === 1 && last.openParen && !was[0].includes("="));
    frames.push(frame("scope", nextStep(topFlow(ctx), op), { scope: n, def, test: fl.mid, sub: !fl.mid && (n.k === "(" || op === "|"), not: !was.length && !!last && last[last.length - 1] === "!" }));
  }
  const f = topFlow(ctx);
  if (words.pattern && f.k === "case") { begin(f, f.start); f.cur = f.start; return; }
  if (words[0] === "fi" && f.k === "if") {
    const [ok, no] = listEnd(f), end = meet(meet(f.ends, meet(ok, no)), f.other);
    leaveFrame(ctx, [end, end]);
    return;
  }
  if ((words[0] === "done" && f.k === "loop") || (words[0] === "esac" && f.k === "case")) { const [ok, no] = listEnd(f), end = open(f.from, meet(ok, no)); leaveFrame(ctx, [end, end]); return; }
  if (fl.tail) return;
  for (const w of /^(?:for|select|case)$/.test(at || "") ? lead.concat(at) : lead) {
    const t = topFlow(ctx);
    if (/^(?:if|while|until|for|select|case)$/.test(w)) {
      const st = step(t, op);
      frames.push(frame(w === "if" ? "if" : w === "case" ? "case" : "loop", st, { scope: node, from: st, cond: /^(?:if|while|until)$/.test(w), till: w === "until", head: words.idx }));
    } else if (w === "then" && t.k === "if") { const [ok, no] = listEnd(t); t.cond = false; t.other = no && { m: no.m }; begin(t, ok); } else if (w === "do" && t.k === "loop") { const [ok, no] = listEnd(t); t.cond = false; begin(t, t.till ? no : ok); } else if ((w === "else" || w === "elif") && t.k === "if") {
      const [ok, no] = listEnd(t);
      t.ends = meet(t.ends, meet(ok, no));
      begin(t, t.other);
      t.other = null; t.cond = w === "elif";
    }
  }
  if (lead.length === words.length) return;
  if (at === "[[") { frames.push(frame("scope", step(topFlow(ctx), op), { scope: node, test: true, not: lead.includes("!") })); op = ""; }
  const t = topFlow(ctx), cur = nextStep(t, op);
  if (at === "false") t.res = [weakly(cur), cur];
  if (!RE_GONE.test(at || "")) return;
  // (`exit` leaves the process, `continue` the loop of this one: in a ( … ) or a function without a loop of its own it does nothing)
  const round = /^(?:continue|break)$/.test(at);
  let i = frames.length - 1;
  while (i > 0 && !frames[i].sub && !(round && frames[i].k === "loop")) i--;
  if (round && frames[i].k !== "loop") return;
  if (frames[i].sub) frames[i].left = meet(frames[i].left, cur);
  t.res = [null, null];
}
// PowerShell: what is known lasts; a `catch` runs for some of the items its `try` named, to its end, and a count a loop keeps chooses in the
// block it is asked in.
function psFlow(words, fl, ctx) {
  const { segs, frames } = fl;
  let tried = null; // (the names of the `try` one `catch` after another stands behind)
  for (let f = topFlow(ctx); frames.length > 1 && words.brace <= f.brace && !(f.count && /^else(?:if)?$/i.test(words[0])); f = topFlow(ctx)) {
    const [st] = listEnd(f);
    frames.pop();
    const up = topFlow(ctx), end = meet(st, f.from);
    begin(up, end);
    tried = words.brace === f.brace ? f.tried : null;
  }
  const top = topFlow(ctx), cur = step(top, "");
  if (!/^catch$/i.test(words[0])) return;
  const names = tried || new Set();
  let j = tried ? -1 : words.idx - 1;
  for (; j >= 0 && (segs[j].lex > words.lex || segs[j].brace > words.brace); j--) if (segs[j].tried) { for (const n of segs[j].tried.names) names.add(n); j = segs[j].tried.from; } else if (!isFileProgram(approvalProgram(segs[j][0] || ""))) for (const w of segs[j]) for (const n of namesIn(w, "ps")) names.add(n);
  words.tried = { names, from: j + 1 }; // (one in another's `try`: read once)
  const st = said(cur, choose(names, [], false, false, "ps", ctx), SOME);
  frames.push(frame("block", st, { from: cur, brace: words.brace, tried: names }));
}
// A condition's choice: every place whose item it names
function choose(names, given, any, status, mode, ctx) {
  const from0 = new Set([...names].flatMap((n) => kinOf(n, mode, ctx)).concat(given)), { known } = ctx.flow, out = [];
  // (1.57: a test of an item's folder is not read: the folder stays)
  const cut = (l, c) => (l.up ? l : { ...l, cuts: (l.cuts || []).includes(c) ? l.cuts : (l.cuts || []).concat(c) });
  const left = (l, c) => l.flatMap((v) => (v.includes(MARK) ? (itemsIn(v, mode, ctx) || []).map((x) => [x.t, cut({ ...x.l, pre: x.pre, post: x.post }, c)]) : RE_SHELL_WILD.test(v) ? [[v, { cuts: [MAYBE] }]] : []));
  const at = (place, to) => {
    if (!shellWork(ctx, 8)) return; // (names set from an item times the conditions on it: each choice costs what so many characters do)
    const key = place.join("\n"), base = heldAt(ctx, place);
    let e = known.get(key);
    if (!e) known.set(key, e = { n: ctx.places = (ctx.places || 0) + 1, place, base, at: base, bits: 0, texts: new Map([[0, base]]), to });
    out.push(e);
  };
  let handed = given.includes("{}");
  for (const k of Object.keys(ctx.folds || {})) {
    if (!shellWork(ctx, 1)) continue;
    const n = k.slice(mode.length + 1).replace(/^=/, ""), l = ctx.folds[k];
    if (!any && !kinOf(n, mode, ctx).some((x) => from0.has(x) || (status && x.includes(LOOPS)))) continue;
    if (l.includes("{}")) handed = true;
    at(["folds", k], (v, c) => { const some = left(v, c); return some.length ? v.filter((x) => !x.includes(MARK) && !RE_SHELL_WILD.test(x)).concat(markOf(some, ctx)) : v; });
  }
  if (ctx.found && (handed || any || status)) at(["found"], (v, c) => v.map(([t, l]) => [t, cut(l, c)]));
  // (what a call was given, and the names set from it)
  const gave = (place, from) => { const t = heldAt(ctx, place); if (t.includes(MARK) && (any || status || from.some((x) => from0.has(x))) && shellWork(ctx, 1)) at(place, (v, c) => { const l = left([v], c); return l.length ? markOf(l, ctx) : v; }); };
  if (mode === "bash" && ctx.args) for (let i = 0; i < ctx.args.length; i++) gave(["args", i], ["bash" + GIVEN + (i + 1)]);
  for (const k of Object.keys(ctx.kin || {})) { const n = k.slice(mode.length + 1), from = ctx.kin[k]; if (k.startsWith(mode + ":") && typeof ctx.vars[n] === "string") gave(["vars", n], from); }
  return out;
}
function noteChosen(words, part, test, was, mode, ctx) {
  const ask = asks(words, test, was, mode, ctx);
  if (!ask || (!ctx.folds && !ctx.kin && !ctx.args && !ctx.found)) return;
  const all = part.slice(), given = part.flatMap((w) => givenIn(w, ctx).concat(w.includes("{}") ? "{}" : []));
  let any = (words.printed || []).length > 0;
  // (the end of a Bash pipe asks about what went in: `echo "$f" | grep -q x && …`)
  if (mode === "bash") for (let s = words.pipeFrom, n = 0; s && n < CHOSEN; s = s.pipeFrom, n++) { all.push(...s); given.push(...s.flatMap((w) => (w.includes("{}") ? ["{}"] : givenIn(w, ctx)))); if ((s.subst || []).length) any = true; }
  const names = new Set(all.flatMap((w) => (mode === "cmd" ? [...w.matchAll(/%%?(?:~[a-z]*)?([a-z])(?![\w%])/gi)].map((m) => "%" + m[1].toLowerCase()) : namesIn(w, mode).concat(mode === "bash" && isArith(words) ? w.toLowerCase().match(/[a-z_]\w*/g) || [] : []))));
  if (ctx.outs && [...names].some((n) => ctx.outs.has(n))) any = true;
  const count = mode === "ps" && !any && !!ctx.counts && [...names].some((n) => ctx.counts.has(n)); // (a count a loop keeps, `$i++; if ($i -gt 100) { … }`)
  const places = choose(names, given, any || count, all.some((w) => RE_STATUS.test(w)), mode, ctx), f = topFlow(ctx), [is, not] = ask;
  if (count) { const st = said(f.cur, places, SOME); ctx.flow.frames.push(frame("block", st, { from: f.cur, brace: words.brace, count: true })); know(ctx, st); return; }
  f.res = [said(f.cur, places, is), said(f.cur, places, not)];
  if (f.k === "case" && f.head === words.idx) f.from = f.start = f.res[0];
  if (mode === "cmd") know(ctx, f.res[0]); // (its `if … del …`: one simple command)
}
// (1.53) The elements of a Bash array with what their commands print, `files=($(git ls-files))`: the lexer gives those commands first
const RE_KEYED = /^\[[^\]]*\]=/;
function arrayGiven(words, ctx) {
  const s = ctx.wholes && ctx.wholes.values && (ctx.segsNow || []).slice(words.idx + 1).find((x) => x.lex === words.lex);
  if (!s || s.depth <= words.depth || (!s.outs && !(byMore(ctx) && s.some((w) => RE_KEYED.test(w))))) return null;
  return s.map((w, i) => (s.whole && s.whole.has(i) ? textAt(s, i, "bash", ctx) : byMore(ctx) ? w.replace(RE_KEYED, "") : w)).join(" "); // (1.58: `m=([a]=.specs)` — its elements, not their keys)
}
const docsOf = (s) => (s.docs || []).map((h) => h.body).filter((b) => typeof b === "string" && b.trim());
const RE_SET_REF = /\$\{([A-Za-z_]\w*):?=([^{}$`]*)\}/g;
function noteValues(words0, mode, ctx, next) {
  if (mode === "bash") {
    if (byMore(ctx)) for (const w of (ctx.segsNow && ctx.segsNow[words0.idx]) || []) for (const m of w.matchAll(RE_SET_REF)) if (!own(ctx.vars, m[1].toLowerCase())) putVar(ctx, mode, m[1], m[2]); // (1.57: `: ${R:=rm}`)
    const from = words0.findIndex((w) => !RE_BASH_GROUP_WORD.test(w) && !/^[A-Za-z_]\w*=/.test(w)), p = words0[from], words = words0.slice(Math.max(from, 0)), text = (w) => shellVarText(w, ctx.vars, ctx);
    if (p === "read") {
      const names = [];
      let list = null; // (`read -ra A`: an array)
      for (let i = 1; i < words.length; i++) if (/^-[A-Za-z]*a$/.test(words[i])) list = words[++i]; else if (/^-[A-Za-z]*[dnNptui]$/.test(words[i])) i++; else if (!/^-/.test(words[i])) names.push(words[i]);
      const proc = (words0.procs || []).find((x) => x.stdin), typed = (ctx.segsNow && ctx.segsNow[words0.idx]) || words0, loop = typed.slice(0, Math.max(typed.indexOf("read"), 0)).some((w) => /^(?:while|until)$/.test(w)); // (`while IFS= read …`: an assignment before it)
      const here = [...(words0.herestrings || []), ...(loop ? [] : docsOf(words0))][0], src = words0.pipeFrom || (loop ? loopSource(words0, ctx) : null);
      if (!names.length) names.push("reply");
      if (here !== undefined || proc) {
        const t = here !== undefined ? (byMore(ctx) ? heldText(here, mode, ctx) : text(here)) : printedText(lastOf(words0, ctx), mode, ctx), each = t.trim().split(/\s+/);
        if (list) noteWas(mode, list, ctx);
        if (list) (ctx.arrays || (ctx.arrays = Object.create(null)))[list.toLowerCase()] = t.trim();
        else names.forEach((n, i) => putVar(ctx, mode, n, i === names.length - 1 ? each.slice(i).join(" ") : each[i] || ""));
        if (here !== undefined) for (const n of list ? [list] : names) noteKin(n.toLowerCase(), here, mode, ctx);
      } else if (src) { // (a value for each line it reads: `while read -r mode f`, its words one by one)
        const t = typeof src === "string" ? text(src) : printedText(src, mode, ctx), lines = t.includes(MARK) ? [t] : t.trim().split(/\r?\n/);
        if (lines.length > MARK_ITEMS) ctx.wholes.reachOver = true;
        else if (t && t !== SHELL_VAR) names.forEach((n, i) => { const l = lines.map((x) => { const each = x.trim().split(/\s+/); return i === names.length - 1 ? each.slice(i).join(" ") : each[i] || ""; }).filter(Boolean); if (l.length) holdWhole("bash:" + n.toLowerCase(), l, false, mode, ctx); });
      }
      if (!loop && ctx.looped) for (const n of names) (ctx.outs || (ctx.outs = new Set())).add(n.toLowerCase()); // (what it read of a loop's item)
    } else if (p === "mapfile" || p === "readarray") { // (the lines it reads: an array's elements)
      const name = words.slice(1).filter((w, i, l) => !/^-/.test(w) && !/^-[dnOsuCc]$/.test(l[i - 1] || "")).pop(), from1 = (words0.procs || []).some((x) => x.stdin) ? lastOf(words0, ctx) : words0.pipeFrom, here = [...(words0.herestrings || []), ...docsOf(words0)][0];
      if (name) noteWas(mode, name, ctx);
      if (name && (from1 || here !== undefined)) (ctx.arrays || (ctx.arrays = Object.create(null)))[name.toLowerCase()] = here !== undefined ? text(here).trim() : printedText(from1, mode, ctx);
    } else if (p === "set") {
      const at = words.findIndex((w, i) => i > 0 && (w === "--" || !/^[-+]/.test(w)));
      if (at > 0) putArgs(ctx, words.slice(words[at] === "--" ? at + 1 : at).map(text));
    } else if (p === "shift" && ctx.args) ctx.args = ctx.args.slice(Number(words[1]) || 1);
    else if (p === "printf" && words[1] === "-v" && words.length > 3) {
      const t = shellProducedText(Object.assign(["printf"].concat(words.slice(3).map(text)), { docs: [], herestrings: [] }));
      putVar(ctx, mode, words[2].replace(/\[.*$/, ""), t === null ? SHELL_VAR : t);
    }
    return;
  }
  if (mode === "cmd") { // (`for /f … %f in ('dir /s /b …') do …`: what that command lists)
    const i = words0.findIndex((w) => /^@?for$/i.test(w)), v = /^%%?([A-Za-z])$/.exec(words0[words0.length - 2] || ""), t = v && i >= 0 && /^\/f$/i.test(words0[i + 1] || "") && next ? (/^(['`])([\s\S]*)\1$/.exec(next.join(" ")) || [])[2] : null;
    if (!t || !shellWork(ctx, t.length)) return;
    const was = ctx.segsNow, segs = ctx.segsNow = shellCommandWords(t, "cmd", true), l = markOf(segs.length ? listedItems(segs[segs.length - 1], "cmd", ctx) : [], ctx);
    ctx.segsNow = was;
    if (l !== SHELL_VAR) holdWhole("cmd:%" + v[1].toLowerCase(), [l], true, mode, ctx);
    return;
  }
  if (mode !== "ps") return;
  const up = ctx.looped && /^(?:\+\+|--)?\$([A-Za-z_]\w*)(\+\+|--|\+=|-=)?$/.exec(words0[0] || ""); // (a count a loop keeps: a test of it is one of the item it is at)
  if (up && (up[2] || /^[-+]/.test(words0[0]) || /^[-+]=/.test(words0[1] || ""))) (ctx.counts || (ctx.counts = new Set())).add(up[1].toLowerCase());
  const block = byMore(ctx) ? blockText(words0, ctx) : null; // (1.57)
  if (block) { putVar(ctx, mode, ...block); return; }
  const set = psSeveral(words0, ctx, next);
  if (set) { for (const [n, v] of set) putVar(ctx, mode, n, v); return; }
  const p = approvalProgram(words0[0] || ""), word = (i) => (i === undefined ? undefined : shellVarText(words0[i], ctx.vars, ctx));
  // (1.58, review 3's verdict) …and an alias given through PowerShell's alias: drive
  const drive = psDriveValue(words0, ctx.segsNow, "alias");
  if (drive) { (ctx.alias || (ctx.alias = Object.create(null)))[drive.name.toLowerCase()] = shellVarText(drive.value, ctx.vars, ctx); return; }
  if (/^(?:set-variable|new-variable|sv|nv|set-alias|new-alias|sal|nal)$/.test(p)) {
    const { named, pos } = psParams(words0, 1), get = (...l) => { for (const [n, v] of Object.entries(named)) if (l.some((x) => x.startsWith(n))) return v.i !== undefined ? word(v.i) : v.text; return undefined; };
    const name = get("name") !== undefined ? get("name") : word(pos.shift()), value = get("value") !== undefined ? get("value") : word(pos.shift());
    if (!name) return;
    if (/al$|alias$/.test(p)) { if (value) (ctx.alias || (ctx.alias = Object.create(null)))[name.toLowerCase()] = value; } else putVar(ctx, mode, name, value === undefined ? SHELL_VAR : value);
    return;
  }
  // (`$p = @{ Path = …; Recurse = $true }`: what `@p` hands a command, its parameters)
  const t = /^\$([A-Za-z_]\w*)(?:=@)?$/.exec(words0[0] || "");
  if (t && words0.openBrace && /(?:^|=)@$/.test(words0[words0.length - 1]) && ctx.segsNow) {
    const held = [];
    for (let j = words0.idx + 1; j < ctx.segsNow.length && ctx.segsNow[j].brace > words0.brace; j++) {
      const s = ctx.segsNow[j], m = /^['"]?([A-Za-z]\w*)['"]?(=?)([\s\S]*)$/.exec(s[0] || ""), v = m && (m[2] ? m[3] || s[1] : s[1] === "=" ? s[2] : undefined);
      if (s.brace === words0.brace + 1 && m && v !== undefined) held.push("-" + m[1], ...(/^\$true$/i.test(v) ? [] : /^\$false$/i.test(v) ? ["-" + m[1] + ":$false"] : [shellVarText(v, ctx.vars, ctx)]));
    }
    (ctx.splat || (ctx.splat = Object.create(null)))[t[1].toLowerCase()] = held;
  }
}
// (1.58, review 3's verdict) what a name is given through PowerShell's function: or alias: drive — `$alias:sls = 'Add-Content'`, `${function:gc} = '…'` (lexed `$`,
// `function:gc`, `= '…'`), `Set-Item [-Path] alias:sls [-Value] …`, `New-Item -Path function:gc -Value …` → { name, value } (its words as one text); null: none
function psDriveValue(words, segs, kind) {
  const re = new RegExp("^\\$?\\{?" + kind + ":([^\\s{}\\\\/:]+)\\}?$", "i"), w0 = String(words[0] || "");
  let m = re.exec(w0);
  if (m && w0[0] === "$" && words[1] === "=" && words.length > 2) return { name: m[1], value: words.slice(2).join(" ") };
  const up = segs && words.idx > 0 ? segs[words.idx - 1] : null;
  if (w0 === "=" && words.length > 1 && up && up.length === 1 && (m = re.exec(String(up[0])))) return { name: m[1], value: words.slice(1).join(" ") };
  const p = approvalProgram(w0);
  if (!/^(?:set-item|new-item|si|ni)$/.test(p)) return null;
  const { named, pos } = psParams(words, 1), get = (...l) => { for (const [n, v] of Object.entries(named)) if (l.some((x) => x.startsWith(n))) return v.i !== undefined ? words[v.i] : v.text; return undefined; };
  const at = get("path", "literalpath") !== undefined ? get("path", "literalpath") : words[pos[0]], value = get("value") !== undefined ? get("value") : /^s/.test(p) ? words[pos[1]] : undefined;
  const d = new RegExp("^" + kind + ":(?:[\\\\/])?$", "i").test(String(at || "")) ? get("name") : null;
  m = d ? [null, d] : re.exec(String(at || ""));
  return m && m[1] && value !== undefined ? { name: String(m[1]), value: String(value) } : null;
}
// What feeds a Bash loop by its end — `done < <( … )`, `done <<< "…"` —: the last command of the one, the text of the other; null: none
function loopSource(words, ctx) {
  const segs = ctx.segsNow || [];
  for (let j = words.idx + 1, open = 1; j < segs.length; j++) {
    const s = segs[j], w = s.find((x) => !RE_BASH_GROUP_WORD.test(x) || /^(?:while|until)$/.test(x));
    if (s.lex !== words.lex) continue;
    if (/^(?:for|while|until|select)$/.test(w || "")) open++;
    else if (s[0] === "done" && !--open) return docsOf(s).length ? docsOf(s).join("\n") : (s.herestrings || [])[0] !== undefined ? s.herestrings[0].trim() || lastOf(s, ctx) : (s.procs || []).some((x) => x.stdin) ? lastOf(s, ctx) : null; // (`<<< "$( … )"`: empty as it is lexed)
  }
  return null;
}
// (1.58) the `done` that ends a Bash loop: what it reads from stands there (`done < list`)
function loopEnd(words, ctx) {
  const segs = ctx.segsNow || [];
  for (let j = words.idx + 1, open = 1; j < segs.length; j++) if (segs[j].lex === words.lex) {
    if (/^(?:for|while|until|select)$/.test(segs[j].find((x) => !RE_BASH_GROUP_WORD.test(x) || /^(?:while|until)$/.test(x)) || "")) open++;
    else if (segs[j][0] === "done" && !--open) return segs[j];
  }
  return null;
}
// (the last command of the substitution a simple command's words hold: lexed just before it, one level deeper)
const lastOf = (words, ctx) => { const s = ctx.segsNow && ctx.segsNow[words.idx - 1]; return s && s.lex > words.lex ? s : null; };
// PowerShell: several names a value is given to — `$a, $b = 'x', 'y'`, `$a = $b = 'y'` —, or one behind an attribute with a ( … ) of its own
// (`[ValidateNotNull()]$d = …`) → [[name, its text]]; null: one name alone, or none
const RE_PS_ONE = /^(?:\[(?:[^[\]\s]|\[[^[\]\s]*\])*\])*\$([A-Za-z_]\w*)$/;
function psSeveral(words, ctx) {
  const w0 = String(words[0] || ""), attr = words.contOf && /^\]/.test(w0), eq = words.findIndex((w, i) => (words.quoted || []).indexOf(i) < 0 && /^=|=$|[\w\]]=[^=]/.test(w));
  if (eq < 0 || !(attr || /^(?:\[|\$)/.test(w0))) return null;
  // (the names' side and the value's, glued or not)
  const glued = words[eq], cut = glued.indexOf("="), left = words.slice(0, eq).concat(glued.slice(0, cut) || []), rest = words.slice(eq + 1);
  let names = left.join("").replace(/^\]+/, "").split(",").map((x) => RE_PS_ONE.exec(x)), val = (glued.slice(cut + 1) ? [glued.slice(cut + 1)] : []).concat(rest);
  if (!names.length || names.some((x) => !x)) return null;
  const sets = [names.map((x) => x[1])];
  while (val.length > 2 && val[1] === "=" && RE_PS_ONE.test(val[0])) { sets.push([RE_PS_ONE.exec(val[0])[1]]); val = val.slice(2); }
  if (!attr && sets.length === 1 && sets[0].length === 1) return null;
  const from = words.length - val.length, seg = Object.assign([], words);
  if (from === eq && glued.slice(cut + 1)) seg[eq] = glued.slice(cut + 1);
  const t = psWholeText(psParts(seg, from, ctx, 0), ctx), each = t.split(",").map((x) => x.trim());
  return sets.flatMap((l) => l.map((n, i) => [n, l.length === 1 ? t : t === SHELL_VAR ? SHELL_VAR : i === l.length - 1 ? each.slice(i).join(",") : each[i] || ""]));
}

// ---- Functions and script blocks, called with their arguments. The lexer reads a body where it is written, its parameters unknown; a call
// reads it once more with them (shellApprovalActions).
// Where each { … } (or ( … ): a, b) ends, quotes and comments left out: Map(open → close). One pass.
function bracePairs(text, mode, a = "{", b = "}") {
  const out = new Map(), open = [], esc = mode === "ps" ? "`" : "\\";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === esc) i++;
    else if (c === "'") { const e = text.indexOf("'", i + 1); i = e < 0 ? text.length : e; }
    else if (c === '"') { for (i++; i < text.length && text[i] !== '"'; i++) if (text[i] === esc) i++; }
    else if (c === "#" && (!i || /[\s;]/.test(text[i - 1]))) { const e = text.indexOf("\n", i); i = e < 0 ? text.length : e; }
    else if (c === a) open.push(i);
    else if (c === b && open.length) out.set(open.pop(), i);
  }
  return out;
}
const RE_BASH_DEF = /(?:^|[;&|\n(){}]|\b(?:then|do|else)[ \t])[ \t]*(?:function[ \t]+([\w:.-]+)[ \t]*(?:\([ \t]*\))?|([A-Za-z_][\w:.-]*)[ \t]*\([ \t]*\))\s*\{/g;
const RE_PS_DEF = /\b(?:function|filter)[ \t]+([\w-]+)[ \t]*(?:\(([^()]*(?:\([^()]*\)[^()]*)*)\))?\s*\{|\$([A-Za-z_]\w*)[ \t]*=[ \t]*\{|(?:^|[;\n{}(=])[ \t]*[&.][ \t]*\{/gi;
const RE_PS_PARAM = /^\s*(?:\[[^\]]*\]\s*)*param\s*\(/i;
// A PowerShell parameter list's text → [{ name, value: its default's text }]
function psParamList(t) {
  const out = [];
  let at = 0, d = 0;
  for (let i = 0; i <= t.length; i++) {
    const c = t[i];
    if (c === "(" || c === "[" || c === "{") d++; else if (c === ")" || c === "]" || c === "}") d--;
    if (i < t.length && (c !== "," || d > 0)) continue;
    const m = /\$([A-Za-z_]\w*)\s*(?:=\s*['"]?([^'"$]*)['"]?\s*)?$/.exec(t.slice(at, i));
    if (m) out.push({ name: m[1].toLowerCase(), value: m[2] });
    at = i + 1;
  }
  return out;
}
// The definitions of a script's text, kept (ctx.fns: name → { params, body }); a `& { param( … ) … } …` is given a name and called by it before
// itself → the text to read
const FNS_MAX = 512, BODIES_TEXT = 131072, CALLS_DEEP = 16, CALLS_AGAIN = 3; // (a function in a function; one that calls itself)
function definitions(text, mode, ctx) {
  if ((mode !== "bash" && mode !== "ps") || !text.includes("{") || (mode === "ps" ? !(/function|filter|param|\$__arg/i.test(text) || (byMore(ctx) && /=[ \t]*\{/.test(text))) : !/function|\(\s*\)/.test(text))) return text;
  const pairs = bracePairs(text, mode), fns = ctx.fns || (ctx.fns = new Map());
  const end = (i) => { let d = 0; for (let j = i; j < text.length; j++) { if (text[j] === "(") d++; else if (text[j] === ")" && !--d) return j; } return -1; };
  let out = "", at = 0;
  for (const m of text.matchAll(mode === "ps" ? RE_PS_DEF : RE_BASH_DEF)) {
    const open = m.index + m[0].length - 1, shut = pairs.get(open);
    if (shut === undefined || fns.size >= FNS_MAX) continue;
    let body = text.slice(open + 1, shut), params = [], fed = /ValueFromPipeline/i.test(m[2] || "");
    if (mode === "bash") { fns.set(m[1] || m[2], { params: null, body }); continue; }
    const p = RE_PS_PARAM.exec(body), close = p ? end(open + p[0].length) : -1;
    if (p && close > 0) { const list = text.slice(open + 1 + p[0].length, close); params = psParamList(list); fed = /ValueFromPipeline/i.test(list); body = text.slice(close + 1, shut); } else if (m[2]) params = psParamList(m[2]);
    if (m[1]) fns.set(m[1].toLowerCase(), { params, body, fed }); // (fed, 1.58: what a pipe gives it has a name)
    else if (m[3]) { const plain = !params.length && !/\$__arg|\$args/i.test(body); if (!plain || byMore(ctx)) fns.set("$" + m[3].toLowerCase(), { params, body, plain }); } // (plain, 1.57: for what it prints alone)
    else if (params.length || /\$__arg|\$args/i.test(body)) { // (its arguments: to the statement's end)
      const name = "__block" + fns.size, rest = /^[^;|\r\n){}]*/.exec(text.slice(shut + 1))[0], from = m.index + m[0].search(/[&.][ \t]*\{$/);
      fns.set(name, { params, body });
      out += text.slice(at, from) + name + rest + "; ";
      at = from;
    }
  }
  return out ? out + text.slice(at) : text;
}
// An argument's text; one that names a loop's item, with each value the loop gives it: their mark
function heldText(w, mode, ctx) {
  const held = /[$%]/.test(w) ? foldTexts(w, mode, ctx) : [];
  if (!held || !held.length) return shellVarText(w, ctx.vars, ctx);
  const each = held.map((t) => shellVarText(t, ctx.vars, ctx)).filter((t) => !t.includes(SHELL_VAR));
  if (each.length === 1) return each[0];
  return markOf(each.flatMap((t) => (t.includes(MARK) ? (itemsIn(t, mode, ctx) || []).map((x) => [x.t, { ...x.l, pre: x.pre, post: x.post }]) : [[t, {}]])), ctx);
}
// A script held in a variable, and nothing else (`bash -c "$C"`, `iex $c`) → each text it may be
function heldScripts(w, mode, ctx) {
  if (!/^\$\{?[A-Za-z_]\w*\}?$/.test(w)) return [];
  const held = foldTexts(w, mode, ctx);
  return (held && held.length ? held.slice(0, 64) : [w]).map((t) => shellVarText(t, ctx.vars, ctx)).filter((t) => t.trim() && !t.includes(SHELL_VAR) && !t.includes(MARK));
}
// The names a Bash function keeps to itself (`local d=$1`; `declare -g` sets the script's) — and what they hold now: → puts it back
const RE_BASH_LOCAL = /(?:^|[\n;&|(){}]|\b(?:then|do|else))[ \t]*(?:local|declare|typeset)((?:[ \t]+(?:[^\s;&|"'\\]|\\.|"[^"]*"|'[^']*')+)+)/g;
const localNames = (body) => [...new Set([...body.matchAll(RE_BASH_LOCAL)].flatMap((m) => { const l = m[1].match(/(?:[^\s"'\\]|\\.|"[^"]*"|'[^']*')+/g) || []; return l.some((w) => /^-[A-Za-z]*g/.test(w)) ? [] : l.map((w) => (/^([A-Za-z_]\w*)(?:\+?=|$)/.exec(w) || [])[1]).filter(Boolean); }).map((n) => n.toLowerCase()))];
function keepNames(ctx, names, mode) {
  const held = names.map((n) => [n, !!(ctx.unseen && ctx.unseen.has(n)), [["vars", n], ["arrays", n], ["folds", mode + ":" + n], ["folds", mode + ":=" + n], ["kin", mode + ":" + n], ["tested", mode + ":" + n], ["tested", mode + ":=" + n]].map(([o, k]) => [o, k, ctx[o] && own(ctx[o], k) ? ctx[o][k] : undefined])]);
  return () => { for (const [n, hidden, l] of held) { if (ctx.unseen) ctx.unseen[hidden ? "add" : "delete"](n); for (const [o, k, v] of l) if (v !== undefined) (ctx[o] || (ctx[o] = Object.create(null)))[k] = v; else if (ctx[o]) delete ctx[o][k]; } };
}
// Does a body a value of the call can change do something to a folder or a file, itself or by another it calls (`clean() { drop "$1"; }`)?
function doesFile(f, mode, ctx) {
  if (f.does === undefined) {
    f.does = false; // (one that calls itself)
    f.does = ctx.wholes.names || bodyMayWrite(f.body) || (f.body.match(/[\w:.-]+/g) || []).some((w) => { const g = ctx.fns.get(mode === "ps" ? w.toLowerCase() : w); return !!g && doesFile(g, mode, ctx); });
  }
  return f.does;
}
// (1.58) Does a simple command call one of them that takes what it is fed as names and does something to a file — not one it names itself, a log's? (by
// its text alone, and that of those it calls)
const RE_FED = /\b(?:xargs|parallel|read|mapfile|readarray)\b|(?:\$\(|`)\s*(?:cat\b|<)|\$_|\$input/i, RE_OWN_FILE = /(?:\b(?:add-content|ac|set-content|sc|out-file|tee|tee-object)(?:\s+-(?:path|filepath|literalpath|append|a))*\s|>>?)\s*(["']?)[\w.\/\\-]+\1(?![\w$.\/\\])/gi;
function writesFile(f, mode, ctx) {
  if (f.writes === undefined) {
    f.writes = false;
    f.writes = ((f.fed || RE_FED.test(f.body)) && bodyMayWrite(f.body.replace(RE_OWN_FILE, " "))) || (f.body.match(/[\w:.-]+/g) || []).some((w) => { const g = ctx.fns.get(mode === "ps" ? w.toLowerCase() : w); return !!g && writesFile(g, mode, ctx); });
  }
  return f.writes;
}
function calledFile(words, mode, ctx) {
  const w = ctx.fns && words.find((x) => !RE_BASH_GROUP_WORD.test(x) && !/^[A-Za-z_]\w*=/.test(x)), f = w && ctx.fns.get(mode === "ps" ? w.toLowerCase() : w);
  return !!f && writesFile(f, mode, ctx);
}
// A simple command that calls one of them → { body, bind, locals } — bind(ctx) sets what its arguments give —, or null
function calledBody(words, mode, ctx, prints) {
  if (!ctx.fns || !words.length || (mode === "bash" && (words.openParen || words.includes("function")))) return null; // (`f() { … }`: its definition)
  let i = 0;
  if (mode === "bash") while (i < words.length && (RE_BASH_GROUP_WORD.test(words[i]) || /^[A-Za-z_]\w*=/.test(words[i]))) i++;
  else if (/^\$/.test(words[0]) && words[1] === "=") i = 2;
  const f = ctx.fns.get(mode === "ps" ? String(words[i] || "").toLowerCase() : words[i]);
  if (!f || (mode === "ps" && words[i][0] === "$" && i === 0 && /^[-+*/%]?=/.test(words[1] || ""))) return null;
  // (on a budget of its own: past it, too long to read where the command names the spec state — reachTakes)
  const W = ctx.wholes;
  if (W.reachOver || f.deep >= CALLS_AGAIN || (prints ? i > 0 && mode === "ps" : (f.plain && !byMore(ctx)) || !doesFile(f, mode, ctx))) return null; // (prints, 1.57: what it gives is asked — calledItems)
  if (ctx.calls >= CALLS_DEEP) { W.reachOver = true; return null; }
  if (W.bodies === undefined) W.bodies = BODIES_TEXT;
  if ((W.bodies -= f.body.length + 64) < 0) { W.reachOver = true; return null; }
  const args = words.slice(i + 1);
  if (mode === "bash") return { f, body: f.body, locals: f.locals || (f.locals = localNames(f.body)), bind: (c) => putArgs(c, args.map((w) => heldText(w, mode, c))) };
  // (by name, then by position; `$args`: what no parameter takes)
  const parts = psParts(words, i + 1, ctx, 0), text = (w) => heldText(w, mode, ctx), got = Object.create(null), rest = [];
  for (let j = 0; j < parts.length; j++) {
    const m = parts[j].q ? null : /^-([A-Za-z]\w*)(?::([\s\S]+))?$/.exec(parts[j].w), q = m && f.params.find((x) => x.name.startsWith(m[1].toLowerCase()));
    if (q) got[q.name] = m[2] !== undefined ? text(m[2]) : j + 1 < parts.length ? text(parts[++j].w) : ""; else rest.push(text(parts[j].w));
  }
  for (const q of f.params) if (!own(got, q.name)) got[q.name] = rest.length ? rest.shift() : q.value === undefined ? SHELL_VAR : q.value;
  return { f, body: f.body, locals: Object.keys(got), bind: (c) => {
    for (const n of Object.keys(got)) { putVar(c, mode, n, got[n]); if (got[n].includes(MARK)) (c.kin || (c.kin = Object.create(null)))["ps:" + n] = ["ps:$" + n]; }
    putVar(c, mode, "args", rest.join(",") || SHELL_VAR);
    rest.forEach((v, j) => putVar(c, mode, "__arg" + j, v));
  } };
}

module.exports = { psDriveValue, calledFile, loopSource, loopEnd, arrayGiven, isFileProgram, bracePairs, heldText, MARK, heldScripts, markOf, marked, psSpelled, printedWord, heldProgram, noteValues, bashSpelled, definitions, calledBody, keepNames, noteKin, noteFlow, noteChosen, LOOPS, __link };
