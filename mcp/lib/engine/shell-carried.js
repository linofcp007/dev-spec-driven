"use strict";

/**
 * dev-spec-driven engine — what a command carries its .specs/ by (1.58). The three readings before it follow a value; this one asks only where
 * they can't: a command names .specs/, hands that text to a name, a list, a table or a program, and a step that removes, moves or writes takes
 * what came of it — a word none of the readings gives a text for. Not read, not refused: the user is asked (why "carried").
 * And the other way round: a PowerShell command whose every step only reads is not asked about for naming .specs/ (onlyReads).
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const { APPROVAL_COMMAND_MAX, APPROVAL_SHELLS, RE_BASH_GROUP_WORD, isDevSpecWord, programAt, shellCommandWords } = require("./shell-lex.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let approvalProgram, gitPosix, gitAbs, fsPosix, fsJoin, gitWriteTargets, gitPathspecs; // shell-git.js
let wholeAt; // shell-folders.js
let isFileProgram, loopSource, loopEnd, calledFile; // shell-values.js
let SHELL_VAR; // shell-files.js
let own; // core.js
function __link(E) { ({ SHELL_VAR, approvalProgram, gitPosix, gitAbs, fsPosix, fsJoin, gitWriteTargets, gitPathspecs, wholeAt, isFileProgram, loopSource, loopEnd, calledFile, own } = E); }

// ---- A text that names .specs/ (or dev-guardian's folder) as a path → that path's text up to it ("" — from where the command runs); null: none
const RE_STATE_PATH = /(?<![\w.-])\.(?:specs|guardian)(?![\w-]|\.\w)/i, RE_PATH_BEFORE = /[^\s"'`,;(){}<>|=]*$/;
function namedIn(text) {
  const m = RE_STATE_PATH.exec(text);
  if (!m) return null;
  const pre = RE_PATH_BEFORE.exec(text.slice(Math.max(0, m.index - 1024), m.index))[0];
  return /[\\/]$/.test(pre) ? pre.replace(/[\\/]+$/, "") || "/" : "";
}
const RE_REFS = { bash: /\$\{?[!#]?([A-Za-z_]\w*)/g, ps: /[$@]\{?(?:\w+:)?([A-Za-z_]\w*)/g, cmd: /%([A-Za-z_]\w*)%/g };
// …or a name that carries one: what its value came from
const carriedBy = (text, mode, ctx) => { if (ctx.carry && ctx.carry.size) for (const m of text.matchAll(RE_REFS[mode])) { const t = ctx.carry.get(m[1].toLowerCase()); if (t !== undefined) return t; } return null; };
const saysState = (text, mode, ctx) => { const t = namedIn(text); return t !== null ? t : carriedBy(text, mode, ctx); };

// The programs that print the names they are given, or those of what they list: what they say of .specs/ is a path. Any other — a reader of a
// document's text above all — says something else of it
const NAMERS = new Set(["echo", "printf", "print", "ls", "dir", "find", "fd", "basename", "dirname", "realpath", "readlink", "cygpath", "wslpath", "write-output", "get-childitem", "gci", "get-item", "gi", "join-path",
  "resolve-path", "rvpa", "split-path", "convert-path"]);
const isText = (s, mode) => mode === "ps" && ((s.quoted || []).includes(0) || /^(?:[$@[(\d]|$)/.test(s[0] || ""));
const fedText = (s) => (s.herestrings || []).concat((s.docs || []).map((d) => d.body)).filter((t) => typeof t === "string").join("\n");
// (a file the command itself writes such a text to, and reads again: `echo .specs > f; xargs rm -rf < f`)
const fileKey = (w) => String(w).replace(/^(?:\.[\\/])+/, "").toLowerCase();
const fileCarried = (words, ctx) => { const { files } = ctx.wholes; if (files) for (const w of words) { const t = files.get(fileKey(w)); if (t !== undefined) return t; } return null; };
const readsFrom = (s) => (s.stdinRedir ? (s.redirs || []).filter((w) => !(s.writes || []).includes(w)) : []);
// What a command hands on — through a pipe, out of a substitution —: the path of the state it names, or that of what feeds it (a count of it: nothing)
const isCount = (s, k) => k >= 0 && (/^(?:wc|measure|measure-object|get-filehash|md5sum|sha\d+sum|cksum|test|\[)$/.test(approvalProgram(s[k])) || (/grep$/.test(approvalProgram(s[k])) && s.some((w) => /^(?:-[a-z]*c[a-z]*|--count)$/.test(w))));
// (a plain word grep keeps, that a text written out does not hold: nothing of it goes on)
const keptWord = (s, k) => { const a = k >= 0 && /^(?:grep|egrep|fgrep)$/.test(approvalProgram(s[k])) ? s.slice(k + 1) : []; return a.length && /^[\w/-]+$/.test(a[a.length - 1]) && a.slice(0, -1).every((w) => /^-[iEFoPwx]+$/.test(w)) ? a[a.length - 1].toLowerCase() : null; };
const isPrint = (s, k) => k >= 0 && /^(?:echo|printf|write-output)$/.test(approvalProgram(s[k]));
function handsOn(seg, mode, ctx) {
  const kept = [];
  for (let s = seg, n = 0; s && n < 64; s = s.pipeFrom, n++) {
    const k = isText(s, mode) ? -1 : programAt(s, s.raw || s), only = keptWord(s, k);
    if (isCount(s, k)) return null;
    if (only) kept.push(only);
    const text = k < 0 || NAMERS.has(approvalProgram(s[k])) ? s.join(" ") : null, t = text === null ? null : saysState(text, mode, ctx);
    if (t !== null) return kept.length && isPrint(s, k) && !/[$*?[{`%\\]/.test(text) && kept.some((w) => !text.toLowerCase().includes(w)) ? null : t;
    const fed = fedText(s), f = fed ? saysState(fed, mode, ctx) : fileCarried(readsFrom(s).concat(k >= 0 ? s.slice(k + 1) : []), ctx);
    if (f !== null) return f;
  }
  return null;
}
const first = (list, f) => { for (const x of list) { const t = f(x); if (t !== null) return t; } return null; };
// The commands a simple command's substitutions run (the lexer gives them before it, deeper), and those of the groups behind it ( … ), { … }
function within(seg, segs) { const out = []; for (let j = seg.idx - 1; j >= 0 && segs[j].lex > seg.lex; j--) out.push(segs[j]); return out; }
function behind(seg, segs) { const out = []; for (let j = seg.idx + 1; j < segs.length && (segs[j].lex > seg.lex || segs[j].depth > seg.depth || (segs[j].brace || 0) > (seg.brace || 0)); j++) out.push(segs[j]); return out; }

// (PowerShell: does it stand in a block Measure-Command times — what it gives is dropped)
function timed(s, segs) { for (let j = s.idx - 1, b = s.brace || 0; b > 0 && j >= 0 && s.idx - j < 64; j--) if ((segs[j].brace || 0) < b) { b = segs[j].brace || 0; if (segs[j].openBrace && segs[j].some((w) => /^measure-command$/i.test(w))) return true; } return false; }
const RE_BASH_SET = /^([A-Za-z_]\w*)(\[[\s\S]*?\])?(\+?)=([\s\S]*)$/, RE_DECLARES = /^(?:export|declare|local|readonly|typeset)$/;
const RE_PS_SET = /^(?:\[[^=]*?\])*\$(?:(?:script|global|local|private|env|variable):)?([A-Za-z_]\w*)([.[][^=]*)?(?:([-+*/%?]{0,2})=([\s\S]*))?$/i, RE_PS_SIGN = /^([-+*/%?]{0,2})=$/;
const RE_PS_GROWS = /^\$([A-Za-z_]\w*)\.(?:Add|AddRange|Insert|Push|Enqueue|Append|Set_Item)$/i, RE_CDS = /^(?:cd|chdir|pushd|sl|set-location|push-location)$/;

// Each simple command, before its operations are read: the names it gives a value (ctx.carry: name → the path it names), and the ways a path of the
// state reaches a program that no reading follows (W.loose: those paths)
function noteCarried(words, mode, ctx) {
  const W = ctx.wholes, segs = ctx.segsNow || [];
  if (!W.names || (mode !== "bash" && mode !== "ps")) return;
  const seg = segs[words.idx] || words, carry = ctx.carry || (ctx.carry = new Map()), k = programAt(seg, seg.raw || seg), p = k >= 0 ? approvalProgram(seg[k]) : "";
  const says = (t) => saysState(t, mode, ctx), hands = (s) => handsOn(s, mode, ctx), keep = (w, t) => (W.files || (W.files = new Map())).set(fileKey(w), t); // (a file outlives the shell that writes it)
  // (a name given a value anew holds that alone; an element, a member, a `+=` adds to it)
  for (const w of seg.writes || []) if (w && !/^(?:\/dev\/null|\$null)$/i.test(w)) { const t = hands(seg); if (t !== null) keep(w, t); }
  if (seg.pipeFrom && /^(?:tee|tee-object|set-content|sc|out-file|add-content|ac)$/.test(p)) { const t = hands(seg.pipeFrom); if (t !== null) for (const w of seg.slice(k + 1)) if (!/^-/.test(w)) keep(w, t); }
  const set = (name, t, adds) => { const n = name.toLowerCase(); if (t !== null) carry.set(n, t); else if (!adds) carry.delete(n); };
  if (mode === "bash") {
    const named = seg.some((w) => RE_DECLARES.test(w)), at = seg.findIndex((w) => !RE_BASH_GROUP_WORD.test(w) && !/^[A-Za-z_]\w*=/.test(w)), q = seg[at];
    for (let i = 0; i < seg.length; i++) {
      const m = RE_BASH_SET.exec(seg[i]);
      if (!m) { if (named || i < k || RE_BASH_GROUP_WORD.test(seg[i])) continue; break; }
      const list = m[4] === "" && i === seg.length - 1 && seg.openParen ? behind(seg, segs).map((s) => s.join(" ")) : [];
      let t = first([m[4], ...list], says);
      if (t === null && ((seg.subst || []).includes(i) || list.length)) t = first(within(seg, segs), hands);
      set(m[1], t, !!(m[2] || m[3]));
    }
    if (q === "read" || q === "mapfile" || q === "readarray") {
      const loop = seg.slice(0, at).some((w) => /^(?:while|until)$/.test(w)), end = loop ? loopEnd(seg, ctx) : null, src = seg.pipeFrom || (loop ? loopSource(seg, ctx) : null), fed = fedText(seg), file = fileCarried(readsFrom(seg).concat(end ? readsFrom(end) : []), ctx);
      const t = file !== null ? file : fed ? says(fed) : typeof src === "string" ? says(src) : src ? hands(src) : first(within(seg, segs), hands);
      for (const w of seg.slice(at + 1)) if (/^[A-Za-z_]\w*$/.test(w)) set(w, t);
    }
    if (/^(?:for|select)$/.test(q) && /^[A-Za-z_]\w*$/.test(seg[at + 1] || "")) { const t = says(seg.slice(at + 2).join(" ")); set(seg[at + 1], t === null ? first(within(seg, segs), hands) : t); }
  } else {
    const m = RE_PS_SET.exec(seg[0] || ""), sign = m && (m[4] !== undefined ? [m[0], m[3]] : RE_PS_SIGN.exec(seg[1] || "")), grows = seg.openParen && RE_PS_GROWS.exec(seg[0] || "");
    const value = (s) => ((s.writes || []).length || timed(s, segs) ? null : isText(s, mode) || !s.length ? says(s.join(" ")) : s[1] === "=" || /^\w+=/.test(s[0]) ? says(s.slice(s[1] === "=" ? 2 : 0).join(" ")) : hands(s)); // (a table's `key = value`)
    if (sign) {
      const rest = (m[4] ? [m[4]] : []).concat(seg.slice(m[4] !== undefined ? 1 : 2)), kp = rest.length && !/^[$@[(\d"']/.test(rest[0]) ? approvalProgram(rest[0]) : "", quoted = (seg.quoted || []).includes(m[4] !== undefined ? (m[4] ? 0 : 1) : 2);
      let t = !kp || quoted || NAMERS.has(kp) ? says(rest.join(" ")) : null;
      if (t === null) t = fileCarried(rest, ctx);
      if (t === null && !(seg.openBrace && !/@$/.test(seg[seg.length - 1]))) t = first(behind(seg, segs).concat(within(seg, segs)), value);
      set(m[1], t, !!(m[2] || sign[1]));
    } else if (grows) set(grows[1], first(behind(seg, segs), value), true);
    else if (/^\$[A-Za-z_]\w*$/.test(seg[0] || "") && /^in$/i.test(seg[1] || "")) { let t = says(seg.slice(2).join(" ")); if (t === null) t = fileCarried(seg.slice(2), ctx); set(seg[0].slice(1), t === null ? first(behind(seg, segs), value) : t); }
  }
  // (a folder no text gives, that carries one: what stands in it is read from there)
  if (RE_CDS.test(p)) ctx.carryAt = ctx.lost && !ctx.cwds ? carriedBy(seg.slice(k + 1).join(" "), mode, ctx) : null;
  // (the names a remover reads from a text — `xargs rm <<< …` —, and those a function of the command's own is fed, where it does something to a file)
  if (!seg.pipeFrom && isFileProgram(p) && seg.slice(0, k).some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w)))) { const fed = fedText(seg); noteLoose(W, fed ? says(fed) : fileCarried(readsFrom(seg).concat(seg.slice(1, k)), ctx)); }
  if (seg.pipeFrom && calledFile(seg, mode, ctx)) noteLoose(W, hands(seg.pipeFrom));
}
// (t: the path of the state it carries; pre: what the operation's own word has before it — `tmp/$f` — as a path, where that text holds the rest to it)
const noteLoose = (W, t, pre = "") => { if (t !== null && t !== undefined) (W.loose || (W.loose = new Map())).set(t + "\0" + pre, [t, /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(t) ? "" : pre]); };
// What a path keeps of its own behind the last of what no text gives — `$E/task-$n.diff`: `.diff` —: may it be a file of the state?
const STATE_FILES = ["roadmap.json", ".state.json", "observed.jsonl", "baseline.json", "guardian.cjs"];
const mayEnd = (end) => { const t = end.replace(/[\\/]+$/, "").toLowerCase(), i = Math.max(t.lastIndexOf("/"), t.lastIndexOf("\\")); return /[*?[]/.test(t) || (i < 0 ? STATE_FILES.some((n) => n.endsWith(t)) : STATE_FILES.includes(t.slice(i + 1))); };
// An operation's path word the readings gave no text for (texts: none; parts: what they have of it), or one they read against a folder no text gives.
// o: a file written by its name, or copied there by its own, is the state's only where that name may be
function notePath(word, texts, parts, o, mode, ctx) {
  const W = ctx.wholes;
  if (!ctx.carry || W.over || ctx.tooLong) return;
  const ends = () => parts.length && (o.op === "write" || (o.op === "replace" && !o.deep) ? !parts.some((p) => mayEnd(p.slice(p.lastIndexOf(SHELL_VAR) + 1))) : o.op === "into" && !o.recursive && !o.archive && (o.sources || []).length > 0 && !parts.some((p) => mayEnd(p.slice(p.lastIndexOf(SHELL_VAR) + 1))) && !o.sources.some((s) => /[$%*?[{`]/.test(s[0]) || !s[0] || mayEnd("/" + s[0])));
  if (!texts.length) {
    if (ends()) return;
    const t = carriedBy(word, mode, ctx);
    for (const p of parts.length ? parts : [""]) { const q = p.slice(0, p.includes(SHELL_VAR) ? p.indexOf(SHELL_VAR) : 0), g = q && !/[*?[~]/.test(q) ? fsPosix(q, W.win, W) : ""; noteLoose(W, t, !g ? "" : gitAbs(g) ? g : ctx.lost ? "" : fsJoin(wholeAt(ctx), "x", W.win, W).slice(0, -1) + g); }
  }
  else if (ctx.carryAt !== undefined && ctx.carryAt !== null && ctx.lost && texts.some((t) => !gitAbs(gitPosix(t, W.win)))) noteLoose(W, ctx.carryAt);
  // (Bash splits a value at what IFS holds: `IFS=,; x=a,.specs; rm -rf $x`)
  const ifs = mode === "bash" && own(ctx.vars, "ifs") ? ctx.vars.ifs.trim() : "";
  if (ifs) for (const t of texts) if ([...t].some((c) => ifs.includes(c))) noteLoose(W, namedIn(t));
}
const notePiped = (producer, mode, ctx) => { if (ctx.carry) noteLoose(ctx.wholes, handsOn(producer, mode, ctx)); };
// Is one of those the project's own state? A path written from a drive or a root: where it names that folder; what stands before it: where .specs/ may follow
function isLoose(W, project) {
  const by = W.third && W.told ? W.third : [W.second, W.third].find((x) => x && x.loose), P = gitPosix(String(project || ""), W.win).replace(/\/+$/, ""), fold = (t) => (W.win ? t.toLowerCase() : t);
  const at = (pre) => !pre || ["/.specs/", "/.guardian/"].some((n) => { const s = fold(P + n), g = fold(pre); return s.startsWith(g) || g.startsWith(s); });
  return !!(by && by.loose) && [...by.loose.values()].some(([t, pre]) => { const g = t && gitPosix(t, W.win); return (!g || !gitAbs(g) || fold(g) === fold(P)) && at(pre); });
}

// ---- A PowerShell command every step of which only reads (text: the whole command). The steps are the lexer's simple commands, so a block's, a
// group's and a string's substitution are steps too. A closed list: a step it does not know, a call operator, a method or a .NET member not listed → false.
const PS_READS = new Set(["get-childitem", "gci", "ls", "dir", "get-content", "gc", "cat", "type", "get-item", "gi", "get-itemproperty", "gp", "test-path", "resolve-path", "rvpa", "convert-path", "join-path", "split-path", "select-string", "sls",
  "select-object", "select", "where-object", "where", "?", "sort-object", "group-object", "group", "measure-object", "measure", "compare-object", "format-table", "ft", "format-list", "fl", "format-wide", "fw",
  "format-custom", "out-string", "out-host", "oh", "out-null", "out-default", "write-output", "echo", "write", "write-host", "write-warning", "write-verbose", "write-error", "convertfrom-json", "convertto-json", "convertfrom-csv", "convertto-csv",
  "get-date", "get-location", "gl", "pwd", "set-location", "sl", "cd", "chdir", "push-location", "pushd", "pop-location", "popd", "get-filehash", "get-member", "gm", "get-unique", "gu", "get-random", "select-xml", "get-variable", "gv", "get-command", "gcm",
  "start-sleep", "sleep", "findstr", "where.exe"]);
const PS_WORDS = new Set(["if", "elseif", "else", "foreach", "for", "while", "until", "do", "switch", "return", "try", "catch", "finally", "throw", "break", "continue", "param", "begin", "process", "end", "in"]);
const PS_METHODS = new Set(["substring", "replace", "split", "trim", "trimstart", "trimend", "tostring", "tolower", "toupper", "tolowerinvariant", "toupperinvariant", "startswith", "endswith", "contains", "containskey", "containsvalue", "indexof", "lastindexof",
  "indexofany", "padleft", "padright", "equals", "compareto", "gettype", "count", "where", "add", "addrange", "insert", "reverse", "sort", "toarray", "tochararray", "getenumerator", "getbytes", "getstring", "matches", "match", "ismatch", "getvalue",
  "item", "addseconds", "addminutes", "addhours", "adddays", "touniversaltime", "tolocaltime", "push", "pop", "peek", "enqueue", "dequeue", "join", "getfiles", "getdirectories", "enumeratefiles", "enumeratedirectories", "getfilesysteminfos"]);
const RE_PS_STATIC = /^(?:(?:System\.)?IO\.(?:File::(?:Read\w+|Exists|Get\w+)|Directory::(?:Exists|Get\w+|Enumerate\w+)|Path::\w+)|(?:System\.)?Math::\w+|(?:System\.)?String::\w+|string::\w+|(?:System\.Text\.RegularExpressions\.)?regex::\w+|(?:System\.)?(?:Convert|BitConverter|DateTime|TimeSpan|Guid|Char|int|long|double|decimal)::\w+|(?:System\.)?Array::(?:Reverse|Sort|IndexOf|LastIndexOf|Copy)|(?:System\.)?Text\.Encoding::\w+|(?:System\.)?Environment::(?:NewLine|Get\w+|\w+Directory|MachineName|UserName))$/i;
// (a type a value is cast to: a closed list — a cast is a constructor's call, and a writer's empties the file it is given)
const RE_PS_CASTS = /^(?:System\.)?(?:string|int|int32|int64|long|double|decimal|bool|boolean|char|byte|datetime|timespan|xml|regex|array|hashtable|pscustomobject|psobject|object|void|ordered|switch|version|guid|uri)$/i;
// (names that are cmdlets on Windows and programs elsewhere, where an option of theirs names a file to write: `sort -o <file>`)
const PS_ELSEWHERE = new Set(["sort", "diff", "compare"]), RE_PS_OWN_OPTION = /^-(?:property|descending|unique|culture|casesensitive|stable|top|bottom|referenceobject|differenceobject|includeequal|excludedifferent|syncwindow|passthru)$/i;
// (a file's own Replace writes another one; a text's does not: may a step give a file, where what is replaced is not a name of it?)
const RE_PS_FILES = /\b(?:get-item|gi|get-itemproperty|gp|get-childitem|gci|ls|dir|\w*info|getfiles|enumeratefiles)\b/i, RE_PS_TEXT_OF = /\.(?:fullname|name|basename|directoryname|extension|path|line|value)\.replace$/i;
// (a call operator — its `&` is no word of the lexer's —, a stream joined to another left out)
const RE_PS_CALL = /&/, RE_PS_JOINED = /[\d*]?>&\d|&&/g, RE_PS_OPAQUE = /scriptblock|executioncontext|\.invoke|invoke-|\biex\b|add-type|new-object|activator|reflection|assembly|\bstart-(?!sleep)|\b(?:pwsh|powershell|cmd|bash|sh|wsl)\b|-encodedcommand|defaultparametervalues|function:|alias:|\b(?:set|new|import|remove)-(?!location)|\[ref\]|foreach-object[ \t]+-m|--%|[\u2018-\u201f]|(?<!\w)-(?:ov|pv|ev|wv|iv|outv\w*|\w*variable)\b/i;
const GIT_READS = new Set(["show", "log", "diff", "status", "ls-files", "ls-tree", "cat-file", "rev-parse", "blame", "grep", "describe", "rev-list", "merge-base", "shortlog", "check-ignore", "diff-tree", "diff-index", "name-rev"]);
// (a word of an expression: a variable, a type, a group, a number, an operator, a member of what stands before it — never a name on its own, a path, a script)
const RE_VALUE = /^(?:[$@"'([{\]})!,+-]|\.\.(?![\\/])|\.\w+(?=[.,()[\]}]|$)|[<>=]|[*/%](?=$|[$(]|\d+(?:$|[),]))|\d(?:x[\da-f]+|[\d.]*)(?:[kmgtp]b|l|d)?(?![\w\\/])|$)/i, RE_JOINS = /^(?:-[a-z]+|[-+*/%=,]|[-+*/%]?=|\.\.|[<>]=?|[+-]\S*|[)\]}].*|,.*|\|\|)$/i;
// The text with each string of no expansion emptied, comments gone — so that what is left of a bracket, a `::`, a backtick is the script's own —;
// null where a quote stands against a word (`$f.'x'`, `.\"a b"\x.ps1`: a name written in parts) or is not closed
function psBare(text) {
  let out = "", i = 0, within = 0;
  const string = () => {
    const q = text[i], here = text[i - 1] === "@" && /^.[ \t]*\r?\n/.test(text.slice(i, i + 64)), end = here ? "\n" + q + "@" : q, from = out.length;
    if (i > 0 && !/[\s(,={[;|+@!\]]/.test(text[i - 1])) return false;
    let live = false;
    for (i++, out += q; i < text.length;) {
      if (text.startsWith(end, i)) { if (!here && text[i + 1] === q) { i += 2; continue; } i += end.length; if (!live) out = out.slice(0, from) + q; out += q; return /^(?:[\s),\]};|+]|\.(?!\.)|$)/.test(text.slice(i, i + 2)); }
      if (q === '"' && text[i] === "`") { i += 2; continue; }
      if (q === '"' && text[i] === "$") { live = true; if (text[i + 1] === "(") { out += " $("; i += 2; if (++within > 16 || !code(")")) return false; within--; out += ") "; continue; } }
      i++;
    }
    return false;
  };
  const code = (until) => {
    for (let deep = 0; i < text.length;) {
      const c = text[i];
      if (c === '"' || c === "'") { if (!string()) return false; continue; }
      if (c === "#" && (i === 0 || /[\s;({}|]/.test(text[i - 1]))) { while (i < text.length && text[i] !== "\n") i++; continue; }
      if (c === "#" || (c === "<" && text[i + 1] === "#")) return false;
      if (c === "`") { if (!/^`\r?\n/.test(text.slice(i, i + 3))) return false; i++; continue; }
      if (c === "(") deep++;
      else if (c === ")") { if (!deep && until) { i++; return true; } deep--; }
      out += c; i++;
    }
    return !until;
  };
  return code("") ? out : null;
}
// every type the script names: a cast of the closed list, or a static member of the other; a `::` behind anything else: no
function typesRead(bare) {
  const left = bare.replace(/\[\s*([A-Za-z][\w.]*)(?:\[\])?\s*\](?:::([A-Za-z]\w*)(?![\w.]*\[))?/g, (all, t, m) => ((m ? RE_PS_STATIC.test(t + "::" + m) : RE_PS_CASTS.test(t)) ? " " : all));
  return !/\[\s*[A-Za-z]|::/.test(left) && !/(?<![\w-])-as(?![\w-])(?!\s+\[)/i.test(bare) && !/\$(?!(?:script|global|local|private|using|env):)\w+:/i.test(bare);
}
function onlyReads(text, mode) {
  if (mode !== "ps" || RE_PS_CALL.test(text.replace(RE_PS_JOINED, " ")) || RE_PS_OPAQUE.test(text)) return false;
  const bare = psBare(text);
  if (bare === null || !typesRead(bare)) return false;
  const segs = shellCommandWords(text, mode, true), mine = new Map(), files = RE_PS_FILES.test(text);
  if (segs.tooDeep) return false;
  for (const s of segs) if (/^(?:function|filter)$/i.test(s[0] || "") && s[1] && !s.brace && !s.depth) mine.set(s[1].replace(/\(.*$/, "").toLowerCase(), s.idx);
  return segs.every((s) => stepReads(s, { has: (p) => mine.has(p) && mine.get(p) < s.idx }, files && (!/@\s*\{/.test(text) ? 1 : 2)));
}
// (files: the text may give a file — 2: and a table, that may give it the name of a text)
function stepReads(s, mine, files) {
  const W = s.writes || [], q = new Set(s.quoted || []);
  for (let i = 0; i < W.length; i += 2) if (!/^\$null$/i.test(W[i]) && W[i] !== "") return false;
  if ((s.docs || []).length && !s.length) return true;
  // the methods it calls — the last word, where a ( … ) or a { … } opens behind it; one named any other way is none of the list's
  const z = s.length - 1, w = s[z] || "", ends = /\.\.$/.test(w);
  if (z >= 0 && (s.openParen || s.openBrace) && /\./.test(w) && !ends && !/\]::\w+$/.test(w)) { const m = /\.([A-Za-z_]\w*)$/.exec(w); if (!m || !PS_METHODS.has(m[1].toLowerCase()) || (files && /\.replace$/i.test(w) && (files > 1 || !RE_PS_TEXT_OF.test(w)))) return false; }
  if (s.some((x) => /\$\{/.test(x)) || s[0] === "=") return false;
  // (what is given a value is a name of its own: an environment variable set is read by what runs after it)
  const gives = s.findIndex((x, i) => !q.has(i) && (/^(?:[-+*/%?]{0,2}=|in)$/i.test(x) || /^\$[^=]*=/.test(x)));
  if (gives >= 0 && /\$env:/i.test(s.slice(0, gives).concat(s[gives].split("=")[0]).join(" "))) return false;
  let i = 0;
  const m = q.has(0) ? null : RE_PS_SET.exec(s[0] || "");
  if (m && !/^\$env:|^\$variable:/i.test(s[0])) { if (m[4] !== undefined) { if (!m[4]) i = 1; else return valueReads([m[4]].concat(s.slice(1)), new Set([...q].filter((x) => x).map((x) => x)), s, mine); } else if (RE_PS_SIGN.test(s[1] || "")) i = 2; }
  return valueReads(s.slice(i), new Set([...q].filter((x) => x >= i).map((x) => x - i)), s, mine);
}
// A step's own words, past the name it gives its value: a command that reads, or a value — words an operator joins (two with none: a call)
function valueReads(w, q, s, mine) {
  while (w.length && !q.has(0) && PS_WORDS.has(w[0].toLowerCase()) && !(/^foreach$/i.test(w[0]) && s.pipeFrom)) { w = w.slice(1); q = new Set([...q].map((x) => x - 1)); }
  if (!w.length) return true;
  const p = w[0].toLowerCase();
  if (!q.has(0)) {
    if (/^(?:%|foreach|foreach-object)$/.test(p)) return w.slice(1).every((x) => /^(?:-(?:begin|process|end)|@?)$/i.test(x)) && !s.openParen;
    if (/^(?:function|filter)$/.test(p)) return true;
    if (p === "git" || p === "git.exe") return !s.openParen && !(s.subst || []).length && gitReads(w);
    if (PS_READS.has(p) || mine.has(p)) return true;
    if (PS_ELSEWHERE.has(p)) return w.slice(1).every((x, i) => (q.has(i + 1) ? !/^-/.test(x) : /^(?:[\w.,*]|[{]|\$_)/.test(x) || RE_PS_OWN_OPTION.test(x)));
  }
  if (!q.has(0) && !RE_VALUE.test(p)) return s.brace > 0 && w.length === 1 && /^\w+=$/.test(w[0]) || (s.brace > 0 && (w[1] === "=" || /^\w+=/.test(w[0])) && valueReads(w[1] === "=" ? w.slice(2) : [w[0].replace(/^\w+=/, "")].concat(w.slice(1)), new Set([...q].map((x) => x - (w[1] === "=" ? 2 : 0))), s, mine)); // (a table's `key = value`)
  for (let i = 1; i < w.length; i++) if (!q.has(i) && !RE_VALUE.test(w[i]) && !/^in$/i.test(w[i])) return false;
  for (let i = 1; i < w.length; i++) if (!RE_JOINS.test(w[i]) && !RE_JOINS.test(w[i - 1]) && !/,$/.test(w[i - 1]) && !/^in$/i.test(w[i]) && !/^in$/i.test(w[i - 1])) return false;
  return true;
}
function gitReads(w) {
  let i = 1;
  for (; i < w.length && w[i][0] === "-"; i++) if (w[i] === "-C") i++; else if (w[i] === "-c") { if (!/^core\.(?:autocrlf|quotepath|eol|safecrlf)=\w+$/i.test(w[++i] || "")) return false; } else if (w[i] !== "--no-pager") return false;
  return GIT_READS.has(w[i]) && gitPlain(w.slice(i + 1));
}
// Git's words before its `--`: none a value the text does not give (but a revision's path, `$ref:<path>`), none an option that writes a file or runs a program — in any
// of the short forms git takes a long one by
function gitPlain(w) {
  const end = w.indexOf("--");
  return (end < 0 ? w : w.slice(0, end)).every((x) => x && !/^-(?:-(?:o(?!neline$)|e(?!xit-code$|xclude)|textc|rec)|[a-zA-Z]*[oO])/.test(x) && (!/[$`*?{}[\]@]/.test(x) || /^\$\w+(?:[~^]\d*)*:[^$]*$/.test(x) || /^[\w./][^`]*$/.test(x)));
}

// ---- A program held in a variable the text sets once, to words written out: read as if they stood where the name does
// (what may give a name another value, or read one by its name, in a script of the command's own or in one it hands a shell: nothing is put in then)
const RE_MOVES = /^(?:eval|source|\.|iex|invoke-expression|unset|read|mapfile|readarray|getopts|alias|set-alias|sal|nal|new-alias|set-variable|sv|new-variable|nv|clear-variable|clv|get-variable|gv|declare|local|typeset|printenv|compgen)$/i;
const RE_MOVES_IN = new RegExp("(?:^|[\\s;&|({])" + RE_MOVES.source.slice(1, -1) + "(?=\\s)", "i"), RE_INDIRECT = /\$\{!|\bvariable:|\bprintf[ \t]+-v|\bset[ \t]+-\w*a|allexport|(?<!\w)-(?:ov|pv|ev|wv|iv|outv\w*|\w*variable)\b|psvariable|\$(?:alias|function):|\bhash[ \t]+-p|(?:^|[\s;&|({])(?:set|env|export)[ \t]*(?:[|;&)\n>]|$)/i;
function movesNames(text, mode) {
  if (RE_INDIRECT.test(text)) return true;
  const segs = shellCommandWords(text, mode), shell = segs.some((s) => s.some((w) => APPROVAL_SHELLS.has(approvalProgram(w))));
  return segs.some((s) => s.some((w, i) => (/\s/.test(w) ? !/^(?:-\w*m|--message)$/.test(s[i - 1] || "") && RE_MOVES_IN.test(w) : RE_MOVES.test(w))) || (shell && (s.docs || []).some((d) => RE_MOVES_IN.test(String(d.body)))));
}
// how often the text gives the name a value — `NAME=`, `NAME+=`, `$name = `, a loop's
function timesSet(text, name) {
  const all = text.match(new RegExp("(?<![\\w-])\\$?\\{?" + name + "\\}?(?:\\[[^\\]]*\\])?\\s*[-+*/%?]{0,2}=(?!=)", "gi")) || [], loops = text.match(new RegExp("\\b(?:for|foreach|select)[ \\t(]+\\$?" + name + "\\b", "gi")) || [];
  return all.length + loops.length;
}
// `G="git -c core.autocrlf=false"; $G add .specs` (o: an operation on a program the guard does not know, behind a variable): is it a git command that only
// reads, or adds, commits, pushes?
const RE_GIT_HELD = /^git(?:\.exe)?(?:\s+(?:--no-pager|-c\s+core\.(?:autocrlf|quotepath|eol|safecrlf)=\w+))*\s*$/i, RE_GIT_PLAIN = /^(?:status|log|diff|show|push|rev-parse|ls-files|blame|describe|check-ignore)$/;
function heldGit(o, mode, ctx) {
  const n = /^\$\{?([A-Za-z_]\w*)\}?$/.exec(o.via), key = n && n[1].toLowerCase(), v = key && own(ctx.vars, key) ? ctx.vars[key] : "", text = ctx.text;
  if (typeof text !== "string" || !RE_GIT_HELD.test(v) || (ctx.defs && ctx.defs.has("git")) || timesSet(text, n[1]) !== 1 || movesNames(text, mode)) return false;
  const words = v.trim().split(/\s+/).concat(o.rest);
  return (/^(?:add|commit)$/.test(String(o.rest[0] || "")) || (RE_GIT_PLAIN.test(String(o.rest[0] || "")) && gitPlain(o.rest.slice(1)) && o.rest.every((x) => !/[$`]/.test(x)))) && !gitWriteTargets(words, 0).length && !gitPathspecs(words, 0, mode);
}
// `CLI=…/dev-spec.js; node "$CLI" status x` → the text with the CLI where the name stands, so that what it runs is read; null: nothing so held, or the name
// is used in a way that is not followed
// (the names a value holds: four at most, each set no more than once)
const setOnce = (v, text) => { const names = new Set([...v.matchAll(/\$\{?(\w+)/g)].map((x) => x[1])); return names.size < 5 && [...names].every((n) => timesSet(text, n) < 2); };
const RE_BASH_HELD = /(^|[\n;&|({]|\b(?:then|do|else)[ \t])([ \t]*)([A-Za-z_]\w*)=(?:"([^"\n]*)"|'([^'\n]*)'|([^\s;&|<>()"'`]+))(?=[ \t]*(?:[;&|\r\n)}]|$))/g, RE_PS_HELD = /(^|[\n;{(])([ \t]*)\$([A-Za-z_]\w*)[ \t]*=[ \t]*(?:"([^"\n]*)"|'([^'\n]*)')(?=[ \t]*(?:[;\r\n)}]|$))/g;
function heldCli(text, mode) {
  if ((mode !== "bash" && mode !== "ps")) return null;
  let out = text, any = false;
  for (const m of text.matchAll(mode === "bash" ? RE_BASH_HELD : RE_PS_HELD)) {
    const [, , , name, dq, sq, bare] = m, v = dq !== undefined ? dq : sq !== undefined ? sq : bare;
    if (!v.split(/\s+/).some((w) => isDevSpecWord(w)) && !isDevSpecWord(v)) continue;
    // (what the value holds that the shell would read anew where it is put — a quote, a `;`, a `#`, a glob — it does not, where the name stands)
    if (!/^(?:[\w ./\\:@%+,=~-]|\$\w|\$\{\w+\})+$/.test(v) || (sq !== undefined && v.includes("$")) || timesSet(text, name) !== 1 || !setOnce(v, text)) return null;
    const flags = mode === "ps" ? "gi" : "g", lit = "(?:\\$" + name + "(?!\\w)|\\$\\{" + name + "\\})", put = (re, s) => { out = out.replace(new RegExp(re, flags), () => s); };
    out = out.replace(m[0], () => m[0].slice(0, m[0].indexOf("=") + 1) + (mode === "ps" ? "''" : ""));
    if (mode === "bash") put(lit, v); else { put('"' + lit + '"', '"' + v + '"'); put("(?<=^|\\s)" + lit + "(?=\\s|$)", '"' + v + '"'); }
    if (out.length > APPROVAL_COMMAND_MAX || new RegExp("(?<![\\w\\\\/-])" + name + "(?![\\w\\\\/])", flags).test(out.replace(new RegExp("(?<![\\w-])\\$?" + name + "[ \\t]*=", flags), ""))) return null;
    any = true;
  }
  return any && !movesNames(text, mode) ? out : null;
}
// …and where that text shows no approval: is each of its uses of the CLI a plain call — the program of a command, its own words written out —, none of them a text
// that goes on to a file, a list of arguments, another shell?
const RE_LOOKS = /^(?:test|\[|\[\[|ls|cat|head|wc|stat|cd|test-path|get-item|get-content)$/;
function callsCli(text, mode) {
  const segs = shellCommandWords(text, mode), says = (t) => String(t).split(/[\s"'=]+/).some(isDevSpecWord);
  if (segs.some((s) => s.some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w))))) return false;
  return segs.every((s) => {
    if (says(fedText(s))) return false;
    if (!s.some(says)) return true;
    const k = programAt(s, s.raw || s), p = k < 0 ? "" : approvalProgram(s[k]), at = s.findIndex(isDevSpecWord);
    if (at >= 0 && (at === k || (at === k + 1 && /^(?:node|bun)$/.test(p)))) return !s.openParen && s.slice(at + 1).every((w, i) => w && !(s.subst || []).includes(at + 1 + i) && (!/[$`*?[{]/.test(w) || (/^--(?:project|cwd)$/.test(s[at + i]) && (s.quoted || []).includes(at + 1 + i) && !/`|\$\(/.test(w))));
    return RE_LOOKS.test(p) && !(s.writes || []).length;
  });
}
// `node --check <file>`, `prettier --check <files>`: nothing is run. Are a text's approval words (verbs) no more than theirs?
const RE_CHECKS = /^(?:node|(?:(?:npx|bunx|(?:pnpm|npm|yarn|bun) (?:exec|x|dlx)) )?prettier)$/;
function onlyChecks(verbs, segs) {
  if (!verbs.every((v) => v === "--check") || segs.some((s) => { const k = programAt(s, s.raw || s); return k >= 0 && /^(?:node|bun|deno|npx|bunx)$/.test(approvalProgram(s[k])) && (s.subst || []).length; })) return false;
  return verbs.length <= segs.filter((s) => { const i = s.indexOf("--check"); return i > 0 && RE_CHECKS.test(s.slice(0, i).filter((w) => !RE_BASH_GROUP_WORD.test(w)).map(approvalProgram).join(" ")); }).length;
}

module.exports = { noteCarried, notePath, notePiped, isLoose, onlyReads, heldGit, heldCli, callsCli, onlyChecks, __link };
