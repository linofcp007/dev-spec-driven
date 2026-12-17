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
let APPROVAL_WRAPPERS, APPROVAL_REMOVERS, APPROVAL_MOVERS, APPROVAL_WRITERS_ANY, RE_HERE_COMMAND; // shell-lex.js
let shellVarText, shellWork, psParams, PS_FILE_ALIASES, PS_FILE_CMDLETS; // shell-files.js
let wholeWords, hereText, psParts, psWholeText, holdWhole, foldTexts; // shell-folders.js
let listedItems, itemsIn, isFiltered; // shell-reach.js
let shellProducedText; // approval.js
let own; // core.js
function __link(E) { ({ approvalProgram, APPROVAL_WRAPPERS, APPROVAL_REMOVERS, APPROVAL_MOVERS, APPROVAL_WRITERS_ANY, RE_HERE_COMMAND, shellVarText, shellWork, psParams,
  PS_FILE_ALIASES, PS_FILE_CMDLETS, wholeWords, hereText, psParts, psWholeText, holdWhole, foldTexts, listedItems, itemsIn, isFiltered, shellProducedText, own } = E); }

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
function psSpelled(text0) {
  const text = eachCalls(text0);
  if (!/\$\{|\$args\[|:|\|[ \t]*&|[\u2013-\u2015]|\$PSItem/i.test(text)) return text;
  const name = (m, it, n, k) => (it ? "$_" : n ? "$" + n : k !== undefined ? "$__arg" + k : "$");
  let out = "", at = 0;
  const plain = (t) => t.replace(RE_PS_SPELL, (m, it, n, k, b) => (m[0] === "'" ? m : /[\u2013-\u2015]/.test(m[0]) ? "-" : m[0] === "|" ? (b ? "| % {" : "| ") : name(m, it, n, k)));
  for (const m of text.matchAll(RE_PS_QUOTED)) { out += plain(text.slice(at, m.index)) + m[0].replace(RE_PS_SPELL_IN, name); at = m.index + m[0].length; }
  return out + plain(text.slice(at));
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
  if (mode === "ps") {
    const t = words.length ? psWholeText(psParts(seg, 0, ctx, 0), ctx) : SHELL_VAR;
    if (t && t !== SHELL_VAR) return t;
  } else if (/^(?:echo|print|printf)$/.test(p)) {
    const t = shellProducedText(Object.assign(words.map((w) => shellVarText(w, ctx.vars, ctx)), { raw, docs: seg.docs, herestrings: seg.herestrings }));
    return t === null ? SHELL_VAR : t.trim();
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
  return parts.length !== outs.length + 1 ? t : parts.map((p, i) => (i ? printedText(outs[i - 1], mode, ctx) + p : p)).join("");
}

// ---- The program a word stands for: one held in a variable (Bash: in quotes too — with none it is the words it holds, wholeWords), one a
// PowerShell ( … ) gives, an alias the command sets. list: the words, each { w, r, q, s }
const isFileProgram = (p) => PS_FILE_CMDLETS.has(own(PS_FILE_ALIASES, p) ? PS_FILE_ALIASES[p] : p) || APPROVAL_REMOVERS.has(p) || APPROVAL_MOVERS.has(p) || APPROVAL_WRITERS_ANY.has(p);
function heldProgram(list, words, mode, ctx) {
  let i = 0;
  if (mode === "bash") while (i < list.length && (RE_BASH_GROUP_WORD.test(list[i].w) || /^[A-Za-z_]\w*=/.test(list[i].w) || /^-/.test(list[i].w) || APPROVAL_WRAPPERS.has(approvalProgram(list[i].w)))) i++;
  if (mode === "bash") while (list[i + 1] && /^(?:busybox|toybox)$/.test(approvalProgram(list[i].w)) && !/^-/.test(list[i + 1].w)) list.splice(i, 1);
  const x = list[i], put = (w) => { list[i] = { ...x, w, r: w, q: false }; };
  if (!x) return list;
  const v = /^\$\{?([A-Za-z_]\w*)\}?$/.exec(x.w), n = v && v[1].toLowerCase(), t = v && own(ctx.vars, n) ? ctx.vars[n].trim() : "";
  if (t && !/[\s,]/.test(t) && !t.includes(SHELL_VAR) && isFileProgram(approvalProgram(t)) && !/^(?:[-+*/%]?=|-[a-z]+$)/i.test(list[i + 1] ? list[i + 1].w : mode === "ps" && !words.pipeFrom ? "=" : "")) put(t);
  else if (mode === "ps") {
    const a = ctx.alias && own(ctx.alias, x.w.toLowerCase()) ? ctx.alias[x.w.toLowerCase()] : null, up = ctx.segsNow && words.idx > 0 && !words.contOf && !words.pipeFrom ? ctx.segsNow[words.idx - 1] : null;
    if (a) put(a);
    else if (up && up.lex === words.lex && up.depth > words.depth && !up.groupOf) { // (`& ('Remove' + '-Item') …`: the ( … ) stands first)
      const g = psWholeText(psParts(up, 0, ctx, 0), ctx);
      if (g && !/[\s,]/.test(g) && isFileProgram(approvalProgram(g))) list.unshift({ w: g, r: g, q: false, s: false });
    }
  }
  return list;
}

// ---- What a simple command sets, where shellTrack reads none of it (after it, so this one's answer stands)
const putVar = (ctx, mode, name, text) => {
  const k = String(name).replace(/^env:/i, "").toLowerCase();
  ctx.setN = (ctx.setN || 0) + 1;
  ctx.vars[k] = text;
  if (ctx.unseen) ctx.unseen.delete(k);
  if (ctx.folds) { delete ctx.folds[mode + ":" + k]; delete ctx.folds[mode + ":=" + k]; }
  if (mode === "bash") noteSpelling(ctx, String(name));
  // (a list, as `$b = 'x', 'y'` holds one: each is a value of the name)
  else if (mode === "ps" && text.includes(",") && shellWork(ctx, text.length)) (ctx.folds || (ctx.folds = Object.create(null)))["ps:=" + k] = text.split(",").map((x) => x.trim()).filter(Boolean);
};
// Bash tells two names apart by their case, the tracking does not (`D=.specs; d=dist`): what the other spelling holds stands beside it.
// So many texts a name, of so much text — each spelling built from the other doubles them —; past it, where there are two, it can't be read.
const SPELLED = 64, SPELLED_TEXT = 4096;
function noteSpelling(ctx, name) {
  const k = name.toLowerCase(), all = ctx.spelled || (ctx.spelled = Object.create(null)), folds = ctx.folds || (ctx.folds = Object.create(null)), others = (all[k] || []).filter(([n]) => n !== name);
  const fits = (l) => l.length <= SPELLED && l.reduce((n, t) => n + t.length, 0) <= SPELLED_TEXT;
  const held = [ctx.vars[k]].concat(folds["bash:" + k] || [], folds["bash:=" + k] || []).filter((t) => typeof t === "string" && t !== SHELL_VAR), texts = others.flatMap(([, l]) => l || []);
  all[k] = others.concat([[name, fits(held) ? held : null]]); // (null: more than it keeps)
  if (!others.length) return;
  if (others.some(([, l]) => !l) || !fits(held.concat(texts))) { ctx.wholes.reachOver = true; all[k] = []; return; }
  const key = (folds["bash:" + k] ? "bash:" : "bash:=") + k; // (a loop's own list is read first)
  if (texts.length) folds[key] = (folds[key] || []).concat(texts);
}
// (the arguments given: so many, of so much text — `set -- "$@" "$@"` again and again doubles them; past it, none)
const ARGS_HELD = 1024, ARGS_TEXT = 65536;
function putArgs(ctx, list) {
  const past = list.length > ARGS_HELD || list.reduce((n, w) => n + w.length, 0) > ARGS_TEXT;
  if (past) ctx.wholes.reachOver = true;
  ctx.args = past ? null : list;
}
const docsOf = (s) => (s.docs || []).map((h) => h.body).filter((b) => typeof b === "string" && b.trim());
function noteValues(words0, mode, ctx, next) {
  if (mode === "bash") {
    const from = words0.findIndex((w) => !RE_BASH_GROUP_WORD.test(w) && !/^[A-Za-z_]\w*=/.test(w)), p = words0[from], words = words0.slice(Math.max(from, 0)), text = (w) => shellVarText(w, ctx.vars, ctx);
    if (p === "read") {
      const names = [];
      let list = null; // (`read -ra A`: an array)
      for (let i = 1; i < words.length; i++) if (/^-[A-Za-z]*a$/.test(words[i])) list = words[++i]; else if (/^-[A-Za-z]*[dnNptui]$/.test(words[i])) i++; else if (!/^-/.test(words[i])) names.push(words[i]);
      const proc = (words0.procs || []).find((x) => x.stdin), typed = (ctx.segsNow && ctx.segsNow[words0.idx]) || words0, loop = typed.slice(0, Math.max(typed.indexOf("read"), 0)).some((w) => /^(?:while|until)$/.test(w)); // (`while IFS= read …`: an assignment before it)
      const here = [...(words0.herestrings || []), ...(loop ? [] : docsOf(words0))][0], src = words0.pipeFrom || (loop ? loopSource(words0, ctx) : null);
      if (!names.length) names.push("reply");
      if (here !== undefined || proc) {
        const t = here !== undefined ? text(here) : printedText(lastOf(words0, ctx), mode, ctx), each = t.trim().split(/\s+/);
        if (list) (ctx.arrays || (ctx.arrays = Object.create(null)))[list.toLowerCase()] = t.trim();
        else names.forEach((n, i) => putVar(ctx, mode, n, i === names.length - 1 ? each.slice(i).join(" ") : each[i] || ""));
      } else if (src) { // (a value for each line it reads: `while read -r mode f`, its words one by one)
        const t = typeof src === "string" ? text(src) : printedText(src, mode, ctx), lines = t.includes(MARK) ? [t] : t.trim().split(/\r?\n/);
        if (lines.length > MARK_ITEMS) ctx.wholes.reachOver = true;
        else if (t && t !== SHELL_VAR) names.forEach((n, i) => { const l = lines.map((x) => { const each = x.trim().split(/\s+/); return i === names.length - 1 ? each.slice(i).join(" ") : each[i] || ""; }).filter(Boolean); if (l.length) holdWhole("bash:" + n.toLowerCase(), l, false, mode, ctx); });
      }
    } else if (p === "mapfile" || p === "readarray") { // (the lines it reads: an array's elements)
      const name = words.slice(1).filter((w, i, l) => !/^-/.test(w) && !/^-[dnOsuCc]$/.test(l[i - 1] || "")).pop(), from1 = (words0.procs || []).some((x) => x.stdin) ? lastOf(words0, ctx) : words0.pipeFrom, here = [...(words0.herestrings || []), ...docsOf(words0)][0];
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
  const set = psSeveral(words0, ctx, next);
  if (set) { for (const [n, v] of set) putVar(ctx, mode, n, v); return; }
  const p = approvalProgram(words0[0] || ""), word = (i) => (i === undefined ? undefined : shellVarText(words0[i], ctx.vars, ctx));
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
// Where each { … } ends, quotes and comments left out: Map(open → close). One pass.
function bracePairs(text, mode) {
  const out = new Map(), open = [], esc = mode === "ps" ? "`" : "\\";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === esc) i++;
    else if (c === "'") { const e = text.indexOf("'", i + 1); i = e < 0 ? text.length : e; }
    else if (c === '"') { for (i++; i < text.length && text[i] !== '"'; i++) if (text[i] === esc) i++; }
    else if (c === "#" && (!i || /[\s;]/.test(text[i - 1]))) { const e = text.indexOf("\n", i); i = e < 0 ? text.length : e; }
    else if (c === "{") open.push(i);
    else if (c === "}" && open.length) out.set(open.pop(), i);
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
const FNS_MAX = 512, BODIES_TEXT = 131072;
function definitions(text, mode, ctx) {
  if ((mode !== "bash" && mode !== "ps") || !text.includes("{") || (mode === "ps" ? !/function|filter|param|\$__arg/i.test(text) : !/function|\(\s*\)/.test(text))) return text;
  const pairs = bracePairs(text, mode), fns = ctx.fns || (ctx.fns = new Map());
  const end = (i) => { let d = 0; for (let j = i; j < text.length; j++) { if (text[j] === "(") d++; else if (text[j] === ")" && !--d) return j; } return -1; };
  let out = "", at = 0;
  for (const m of text.matchAll(mode === "ps" ? RE_PS_DEF : RE_BASH_DEF)) {
    const open = m.index + m[0].length - 1, shut = pairs.get(open);
    if (shut === undefined || fns.size >= FNS_MAX) continue;
    let body = text.slice(open + 1, shut), params = [];
    if (mode === "bash") { fns.set(m[1] || m[2], { params: null, body }); continue; }
    const p = RE_PS_PARAM.exec(body), close = p ? end(open + p[0].length) : -1;
    if (p && close > 0) { params = psParamList(text.slice(open + 1 + p[0].length, close)); body = text.slice(close + 1, shut); } else if (m[2]) params = psParamList(m[2]);
    if (m[1]) fns.set(m[1].toLowerCase(), { params, body });
    else if (m[3]) { if (params.length || /\$__arg|\$args/i.test(body)) fns.set("$" + m[3].toLowerCase(), { params, body }); }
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
function keepNames(ctx, names) {
  const held = names.map((n) => [n, !!(ctx.unseen && ctx.unseen.has(n)), [["vars", n], ["arrays", n], ["spelled", n], ["folds", "bash:" + n], ["folds", "bash:=" + n]].map(([o, k]) => [o, k, ctx[o] && own(ctx[o], k) ? ctx[o][k] : undefined])]);
  return () => { for (const [n, hidden, l] of held) { if (ctx.unseen) ctx.unseen[hidden ? "add" : "delete"](n); for (const [o, k, v] of l) if (v !== undefined) (ctx[o] || (ctx[o] = Object.create(null)))[k] = v; else if (ctx[o]) delete ctx[o][k]; } };
}
// A simple command that calls one of them → { body, bind, locals } — bind(ctx) sets what its arguments give —, or null
function calledBody(words, mode, ctx) {
  if (!ctx.fns || !words.length || (mode === "bash" && (words.openParen || words.includes("function")))) return null; // (`f() { … }`: its definition)
  let i = 0;
  if (mode === "bash") while (i < words.length && (RE_BASH_GROUP_WORD.test(words[i]) || /^[A-Za-z_]\w*=/.test(words[i]))) i++;
  else if (/^\$/.test(words[0]) && words[1] === "=") i = 2;
  const f = ctx.fns.get(mode === "ps" ? String(words[i] || "").toLowerCase() : words[i]);
  if (!f || (mode === "ps" && words[i][0] === "$" && i === 0 && /^[-+*/%]?=/.test(words[1] || ""))) return null;
  // (only a body a value of the call can change, that does something to a folder or a file; on a budget of its own: past it, too long to read
  // where the command names the spec state — reachTakes)
  const W = ctx.wholes;
  if (f.does === undefined) f.does = f.body.includes("$") && (W.names || bodyMayWrite(f.body));
  if (!f.does || W.reachOver) return null;
  if (W.bodies === undefined) W.bodies = BODIES_TEXT;
  if ((W.bodies -= f.body.length + 64) < 0) { W.reachOver = true; return null; }
  const args = words.slice(i + 1);
  if (mode === "bash") return { body: f.body, locals: f.locals || (f.locals = localNames(f.body)), bind: (c) => putArgs(c, args.map((w) => heldText(w, mode, c))) };
  // (by name, then by position; `$args`: what no parameter takes)
  const parts = psParts(words, i + 1, ctx, 0), text = (w) => heldText(w, mode, ctx), got = Object.create(null), rest = [];
  for (let j = 0; j < parts.length; j++) {
    const m = parts[j].q ? null : /^-([A-Za-z]\w*)(?::([\s\S]+))?$/.exec(parts[j].w), q = m && f.params.find((x) => x.name.startsWith(m[1].toLowerCase()));
    if (q) got[q.name] = m[2] !== undefined ? text(m[2]) : j + 1 < parts.length ? text(parts[++j].w) : ""; else rest.push(text(parts[j].w));
  }
  for (const q of f.params) if (!own(got, q.name)) got[q.name] = rest.length ? rest.shift() : q.value === undefined ? SHELL_VAR : q.value;
  return { body: f.body, bind: (c) => {
    for (const n of Object.keys(got)) putVar(c, mode, n, got[n]);
    putVar(c, mode, "args", rest.join(",") || SHELL_VAR);
    rest.forEach((v, j) => putVar(c, mode, "__arg" + j, v));
  } };
}

module.exports = { MARK, heldScripts, markOf, marked, psSpelled, printedWord, heldProgram, noteValues, noteSpelling, definitions, calledBody, keepNames, __link };
