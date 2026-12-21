"use strict";

/**
 * dev-spec-driven engine — what a command carries its .specs/ by (1.58). The three readings before it follow a value; this one asks only where
 * they can't: a command names .specs/, hands that text to a name, a list, a table or a program, and a step that removes, moves or writes takes
 * what came of it — a word none of the readings gives a text for. Not read, not refused: the user is asked (why "carried").
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const { APPROVAL_COMMAND_MAX, APPROVAL_SHELLS, APPROVAL_WRAPPERS, RE_APPROVAL_VAR_WORD, RE_BASH_GROUP_WORD, isDevSpecWord, programAt, shellCommandWords } = require("./shell-lex.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let approvalProgram, gitPosix, gitAbs, fsPosix, fsJoin, gitWriteTargets, gitPathspecs; // shell-git.js
let wholeAt; // shell-folders.js
let isFileProgram, loopSource, loopEnd, calledFile; // shell-values.js
let SHELL_VAR, shellVarText; // shell-files.js
let own; // core.js
function __link(E) { ({ SHELL_VAR, shellVarText, approvalProgram, gitPosix, gitAbs, fsPosix, fsJoin, gitWriteTargets, gitPathspecs, wholeAt, isFileProgram, loopSource, loopEnd, calledFile, own } = E); }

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
// (but for one that stands below a folder no text gives, and that nothing says is this one — a `mktemp -d`, the user's temp folder: what it names is there)
const RE_BELOW = /(?:\$\{?(?:env:)?([A-Za-z_]\w*)(?::?\?)?\}?|[)`])[^\s"'`,;(){}<>|=$]*[\\/]$/i, RE_JOINED = /^\s*join-path\s+(?:-path\s+)?["']?\$\{?(?:env:)?([A-Za-z_]\w*)\}?["']?\s+$/i, RE_HERE = /pwd|cwd|root|repo|proj|workspace|top|location|dirname|basedir|resolve|realpath|source|\$0/i;
function elsewhere(text, at, ctx) {
  const pre = text.slice(Math.max(0, at - 256), at), m = RE_BELOW.exec(pre) || RE_JOINED.exec(pre);
  if (!m) return false;
  const n = (m[1] || "").toLowerCase(), v = n && own(ctx.vars || {}, n) ? String(ctx.vars[n]) : SHELL_VAR;
  return v.startsWith(SHELL_VAR) && !RE_HERE.test(n || pre) && !(ctx.wholes.heres && ctx.wholes.heres.has(n)) && !(ctx.carry && ctx.carry.has(n));
}
const RE_ENTRY = /^\s*(?:\[\s*["']?([\w.-]+)["']?\s*\]|\.?["']?([A-Za-z_][\w-]*)["']?)\s*$/;
const RE_MEMBER = /^\}?\[["']?([\w.-]+)["']?\]|^\.([A-Za-z_]\w*)(?![\w(])/;
function carriedBy(text, mode, ctx) {
  if (ctx.carry && ctx.carry.size) for (const m of text.matchAll(RE_REFS[mode])) {
    const n = m[1].toLowerCase(), t = ctx.carry.get(n);
    if (t === undefined || elsewhere(text, m.index, ctx)) continue;
    const M = ctx.wholes.members, e = M && !M.has(n) && RE_MEMBER.exec(text.slice(m.index + m[0].length, m.index + m[0].length + 80)), k = e ? n + "[" + (mode === "bash" ? e[1] || e[2] : (e[1] || e[2]).toLowerCase()) : null; // (a table's one entry)
    if (k && M.has(k)) { if (M.get(k) === null) continue; return M.get(k); }
    return t;
  }
  return null;
}
const saysState = (text, mode, ctx) => { const t = namedIn(text); return t !== null ? t : carriedBy(text, mode, ctx); };

// The programs that print the names they are given, or those of what they list: what they say of .specs/ is a path. Any other — a reader of a
// document's text above all — says something else of it
const NAMERS = new Set(["echo", "printf", "print", "ls", "dir", "find", "fd", "basename", "dirname", "realpath", "readlink", "cygpath", "wslpath", "write-output", "get-childitem", "gci", "get-item", "gi", "join-path",
  "resolve-path", "rvpa", "split-path", "convert-path"]);
const isText = (s, mode) => mode === "ps" && ((s.quoted || []).includes(0) || /^(?:[$@[(\d]|$)/.test(s[0] || ""));
const fedText = (s) => (s.herestrings || []).concat((s.docs || []).map((d) => d.body)).filter((t) => typeof t === "string").join("\n");
// (a file the command itself writes such a text to, and reads again: `echo .specs > f; xargs rm -rf < f`)
const RE_LEFT_OUT = /(?:-not|!) -i?(?:path|name|wholename) \S+|(?:\( )?(?:-i?(?:path|name|wholename) \S+(?: -type d)?(?: -o )?)+(?: -type d)?(?: \))? -prune\b/g; // (find's: what is not listed)
const fileKey = (w) => String(w).replace(/^(?:\.[\\/])+/, "").toLowerCase();
const fileCarried = (words, ctx) => { const { files } = ctx.wholes; if (files) for (const w of words) { const t = files.get(fileKey(w)); if (t !== undefined) return t; } return null; };
const readsFrom = (s) => (s.stdinRedir ? (s.redirs || []).filter((w) => !(s.writes || []).includes(w)) : []);
// What a command hands on — through a pipe, out of a substitution —: the path of the state it names, or that of what feeds it (a count of it: nothing)
const isCount = (s, k) => k >= 0 && (/^(?:wc|md5sum|sha\d+sum|cksum|test|\[)$/.test(approvalProgram(s[k])) || (/grep$/.test(approvalProgram(s[k])) && s.some((w) => /^(?:-[a-z]*c[a-z]*|--count)$/.test(w))));
// (a plain word grep keeps, that a text written out does not hold: nothing of it goes on)
const keptWord = (s, k) => { const a = k >= 0 && /^(?:grep|egrep|fgrep)$/.test(approvalProgram(s[k])) ? s.slice(k + 1) : []; return a.length && /^[\w/-]+$/.test(a[a.length - 1]) && a.slice(0, -1).every((w) => /^-[iEFoPwx]+$/.test(w)) ? a[a.length - 1].toLowerCase() : null; };
const leavesOut = (s, k) => /grep$/.test(approvalProgram(s[k])) && s.some((w) => /^(?:-[a-z]*v[a-z]*|--invert-match)$/i.test(w)); // (a list of names it drops: `grep -vFf keep.txt`)
const isPrint = (s, k) => k >= 0 && /^(?:echo|printf|write-output)$/.test(approvalProgram(s[k]));
function handsOn(seg, mode, ctx) {
  const kept = [];
  for (let s = seg, n = 0; s && n < 64; s = s.pipeFrom, n++) {
    const k = isText(s, mode) ? -1 : programAt(s, s.raw || s);
    // (a word before the one taken for the program that may be the program itself — a substitution's, a name's —, or every word one (k < 0): the
    // program is not known, so what the one taken for it would leave out does not hold — a count, a kept word, grep -v (review 4: `"$(echo cat)" wc f`)
    // —, and that word is an operand too, `"$(echo cat)" f`, `"$C" "$F"` with the values the text gave)
    const maybe = (w, j) => w === "" || (s.subst || []).includes(j) || RE_APPROVAL_VAR_WORD.test(w);
    const hid = !isText(s, mode) && (k > 0 ? s.slice(0, k).some(maybe) : k < 0 && s.some(maybe)), only = hid ? null : keptWord(s, k);
    if (!hid && isCount(s, k)) return null;
    if (only) kept.push(only);
    const text = k < 0 || NAMERS.has(approvalProgram(s[k])) ? s.join(" ").replace(RE_LEFT_OUT, "") : null, t = text === null ? null : saysState(text, mode, ctx);
    if (t !== null) return kept.length && isPrint(s, k) && !/[$*?[{`%\\]/.test(text) && kept.some((w) => !text.toLowerCase().includes(w)) ? null : t;
    const ops = hid ? s.slice(Math.max(k, 0)).map((w) => (w.includes("$") ? shellVarText(w, ctx.vars || {}, ctx) : w)) : k >= 0 && !leavesOut(s, k) ? s.slice(k + 1) : [];
    const fed = fedText(s), f = fed ? saysState(fed, mode, ctx) : fileCarried(readsFrom(s).concat(ops), ctx);
    if (f !== null) return f;
  }
  return null;
}
const first = (list, f) => { for (const x of list) { const t = f(x); if (t !== null) return t; } return null; };
// The commands a simple command's substitutions run (the lexer gives them before it, deeper), and those of the groups behind it ( … ), { … } — `(a), (b)`: with what stands between them
function within(seg, segs) { const out = []; for (let j = seg.idx - 1; j >= 0 && segs[j].lex > seg.lex; j--) out.push(segs[j]); return out; }
function behind(seg, segs) { const out = []; for (let j = seg.idx + 1; j < segs.length && (segs[j].lex > seg.lex || segs[j].depth > seg.depth || (segs[j].brace || 0) > (seg.brace || 0) || segs[j].contOf === seg); j++) out.push(segs[j]); return out; }
// `$(echo node cli approve x tasks)`, `$x$(echo rm) y`: does a substitution give a Bash command its own first word — behind what may come to nothing, a name's value?
// (review 3's verdict: behind a special parameter `$@`, `"$1"`, which may come to nothing too, and behind a wrapper's options and their values —
// `nice -n 1`, `timeout -s KILL 5`, `exec -a x`; and one in "…" is ONE word — a program's or a script's name, never its arguments:
// `node "$(cygpath -w "$TEMP/x.mjs")"` runs a script, as `node "$TEMP/x.mjs"` does —, where it is the command's one substitution, of one command,
// and nothing feeds the command a text (review 4: `"$(echo node)" $(echo cli/dev-spec.js approve …)`, `"$(echo bash)" -c "$(…)"`,
// `"$(echo bash)" <<< "$(…)"` hand the quoted program its arguments; an element of a list `x=( $(…) )` stays a command's word, as in 1.57:
// what it holds may run later, `"${x[@]}"`). forState (what the command hands on, not what it may run — noteCarried's): behind a script runner as well,
// where no substitution of the command stands outside "…" and nothing feeds it a text — the script's name and its arguments, a word each, as a path
// written out would be (`node "$(cygpath -w "$S/x.js")" "$(cygpath -w "$R/plan.md")"`); never for what it runs (spokenIn: the script may be the CLI's).
// Neither where the word is an option's value: `node -e "$(cat f)"`, `bash -c "$(…)"` run it as code
const RE_MAY_BE_NOTHING = /^(?:["']|\$(?:\{[^{}]*\}|[A-Za-z_]\w*|[@*#?$!0-9-]))*$/, RE_BEHIND_WRAPPER = /^(?:-|\d)/;
const SCRIPT_RUNNERS = new Set(["node", "nodejs", "bun", "deno", "tsx", "ts-node", "nodemon"]), RE_SHELL_PROGRAMS = /^(?:bash|sh|zsh|dash|ksh|mksh|ash|busybox)$/;
// (review 4) a program that reads a text as code — eval, a shell given -c, a shell or `.` / source fed a text or a <( … ) —: what its substitutions
// print is run, in "…" or not (`eval "$(echo node cli approve x tasks)"`, `bash -c "rm -rf $(cat f)"`, `bash <<< "$(…)"`)
function rereads(seg, i, segs) {
  const p = approvalProgram(seg[i] || ""), later = (seg.subst || []).some((j) => j > i), fed = (seg.herestrings || []).length || (seg.docs || []).length;
  if (p === "eval") return later;
  if (RE_SHELL_PROGRAMS.test(p) && later && seg.slice(i + 1).some((w) => /^-[A-Za-z]*c[A-Za-z]*$/.test(w))) return true;
  // (review 5) a function the text defines, given it (`f() { "$@"; }; f $(…)`); any program's `-c` / `--command` right before it (flock, script, su);
  // and a shell a `|` feeds that reads its standard input (`echo "$(…)" | sh`)
  if (later && (textFns(segs).has(p) || seg.some((w, j) => j > i && /^(?:-[A-Za-z]*c|--command)$/.test(w) && (seg.subst || []).includes(j + 1)))) return true;
  const to = later && segs.find((x) => x.pipeFrom === seg), k2 = to ? to.findIndex((w) => !RE_BASH_GROUP_WORD.test(w) && !/^[A-Za-z_]\w*\+?=/.test(w) && !APPROVAL_WRAPPERS.has(approvalProgram(w))) : -1;
  if (k2 >= 0 && (RE_SHELL_PROGRAMS.test(approvalProgram(to[k2])) || /^(?:eval|source|\.)$/.test(approvalProgram(to[k2]))) && to.slice(k2 + 1).every((w) => /^-[A-Za-z]+$/.test(w) && !/c/.test(w))) return true;
  return (RE_SHELL_PROGRAMS.test(p) || p === "." || p === "source") && !!((seg.procs || []).length || (fed && within(seg, segs).length));
}
// The names a simple command runs: its program's word (`$x approve …`), or any word of eval, source or a shell (`eval "$x"`, `bash -c "$x"`)
function runNames(s) {
  const k = s.findIndex((w) => !RE_BASH_GROUP_WORD.test(w) && !/^[A-Za-z_]\w*\+?=/.test(w) && !APPROVAL_WRAPPERS.has(approvalProgram(w))), p = k >= 0 ? approvalProgram(s[k]) : "";
  return (/^(?:eval|source|\.)$/.test(p) || RE_SHELL_PROGRAMS.test(p) ? s.slice(k) : k >= 0 ? [s[k]] : []).flatMap((w) => [...String(w).matchAll(/\$\{?([A-Za-z_]\w*)/g)].map((m) => m[1]));
}
// … each name → the last simple command it runs in, one pass per reading (kept on the lexer's list)
function lastRuns(segs) { if (!segs.runs) { const m = new Map(); for (const s of segs) for (const n of runNames(s)) m.set(n, s.idx); segs.runs = m; } return segs.runs; }
// (review 5) a name's value run under ANOTHER name — `y=$x; $y`, `declare -n r=x; $r`, `printf -v y %s "$x"`, `set -- $x; "$@"`, `${!n}`, a function's
// `$1` —: no list of those ways, but a property — the name read at all after it (`$x`, `${x…}`, `${!x}`, a word `x` or `…=x`) and, after it too, a
// simple command whose program's word holds a `$` (or eval, source, `.`, a shell, a function the text defines): its value may run there
function textFns(segs) { if (!segs.fns) segs.fns = new Set(segs.filter((s) => (s.openParen && s.length === 1) || s[0] === "function").map((s) => String(s[s[0] === "function" ? 1 : 0] || "")).filter(Boolean)); return segs.fns; }
function lastDyn(segs) {
  if (segs.dyn === undefined) {
    let at = -1;
    for (const s of segs) {
      const k = s.findIndex((w) => !RE_BASH_GROUP_WORD.test(w) && !/^[A-Za-z_]\w*\+?=/.test(w) && !APPROVAL_WRAPPERS.has(approvalProgram(w))), w = k >= 0 ? String(s[k]) : "", p = k >= 0 ? approvalProgram(w) : "";
      if (k >= 0 && (/[$`]/.test(w) || /^(?:eval|source|\.)$/.test(p) || RE_SHELL_PROGRAMS.test(p) || textFns(segs).has(p))) at = s.idx;
    }
    segs.dyn = at;
  }
  return segs.dyn;
}
function lastRefs(segs) {
  if (!segs.refs) {
    const m = new Map();
    for (const s of segs) for (const w of [...s, ...(s.herestrings || []), ...(s.docs || []).map((d) => String(d.body || ""))]) for (const r of String(w).matchAll(/\$\{?!?([A-Za-z_]\w*)|(?:^|=)([A-Za-z_]\w*)(?:\[[^\]]*\])?$/g)) m.set(r[1] || r[2], s.idx);
    segs.refs = m;
  }
  return segs.refs;
}
const runsLater = (name, idx, segs) => lastRuns(segs).get(name) > idx || (lastRefs(segs).get(name) > idx && lastDyn(segs) > idx);
function saysItself(seg, _at, segs, forState) {
  const subst = seg.subst || [];
  if (!subst.length && !(seg.herestrings || []).length && !(seg.docs || []).length && !(seg.procs || []).length) return false;
  // (review 4) an element of a list `x=( $(…) )` is a word of x's value — a command's only where x runs after it (`"${x[@]}"`, `eval "${x[*]}"`)
  const list = seg.groupOf && /^([A-Za-z_]\w*)\+?=$/.exec(String(seg.groupOf[seg.groupOf.length - 1]));
  if (list && !(segs && runsLater(list[1], seg.idx, segs))) return false;
  let wrapped = false, option = false, runner = false;
  const i = seg.findIndex((w, j) => {
    if (subst.includes(j)) return true;
    const by = APPROVAL_WRAPPERS.has(approvalProgram(w)), skip = w === "" || RE_BASH_GROUP_WORD.test(w) || /^[A-Za-z_]\w*\+?=/.test(w) || RE_APPROVAL_VAR_WORD.test(w) || RE_MAY_BE_NOTHING.test(w) || by || (wrapped && (RE_BEHIND_WRAPPER.test(w) || option));
    option = wrapped && /^-[A-Za-z]$/.test(w); // (a letter's option: the word after it may be its value)
    wrapped = wrapped || by;
    if (by) runner = SCRIPT_RUNNERS.has(approvalProgram(w));
    return !skip;
  });
  if (i >= 0 && !subst.includes(i)) return rereads(seg, i, segs || []);
  const one = () => subst.length === 1 && !(seg.procs || []).length && !fedText(seg) && within(seg, segs || []).filter((s) => s.lex === seg.lex + 1).length === 1;
  const quoted = seg.substBare && !seg.substBare.includes(i), script = () => forState && runner && !seg.substBare.length && !(seg.procs || []).length && !fedText(seg);
  return i >= 0 && subst.includes(i) && !(quoted && !/^-/.test(seg[i - 1] || "") && (one() || script())) && !/^[A-Za-z_]\w*\+?=/.test(seg[i]);
}
// … the simple commands that print those words
// (review 4: and those a name holds that a substitution gave, where the name runs after it — the program's word, `x=$(echo node cli …); $x approve …`, or
// any word of eval, source or a shell, `eval "$x"`; one pass over the words, the last command each runs in)
function spokenIn(segs) {
  const out = new Set(segs.filter(saysItself).flatMap((s) => within(s, segs)));
  for (const s of segs) for (const j of s.subst || []) { const m = /^([A-Za-z_]\w*)\+?=/.exec(String(s[j])); if (m && runsLater(m[1], s.idx, segs)) for (const x of within(s, segs)) out.add(x); }
  return out;
}

// (PowerShell: does it stand in a block Measure-Command times — what it gives is dropped)
function timed(s, segs) { for (let j = s.idx - 1, b = s.brace || 0; b > 0 && j >= 0 && s.idx - j < 64; j--) if ((segs[j].brace || 0) < b) { b = segs[j].brace || 0; if (segs[j].openBrace && segs[j].some((w) => /^measure-command$/i.test(w))) return true; } return false; }
const RE_BASH_SET = /^([A-Za-z_]\w*)(\[[\s\S]*?\])?(\+?)=([\s\S]*)$/, RE_DECLARES = /^(?:export|declare|local|readonly|typeset)$/;
const RE_PS_SET = /^(?:\[(?:[^\][=]|\[[^\][=]*\])*\])*\$(?:(?:script|global|local|private|env|variable):)?([A-Za-z_]\w*)([.[][^=]*)?(?:([-+*/%?]{0,2})=([\s\S]*))?$/i, RE_PS_SIGN = /^([-+*/%?]{0,2})=$/;
const RE_MADE = /(?:\[(?:[\w.]+\.)?scriptblock\]::create|\.(?:newscriptblock|invokescript|addscript))$/i;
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
  if (/^(?:tee|tee-object|set-content|sc|out-file|add-content|ac)$/.test(p)) { const t = seg.pipeFrom ? hands(seg.pipeFrom) : mode === "bash" ? says(fedText(seg)) : says(seg.slice(k + 1).join(" ")); if (t !== null) for (const w of seg.slice(k + 1)) if (!/^-/.test(w)) keep(w, t); }
  const set = (name, t, adds, from) => { const n = name.toLowerCase(); if (t !== null) carry.set(n, t); else if (!adds) carry.delete(n); if (from && RE_HERE.test(from)) (W.heres || (W.heres = new Set())).add(n); };
  // (an entry of a table, by its name written out; one by any other: which it is, nothing tells — the name alone stands for that)
  const entry = (name, key, t) => { const n = name.toLowerCase(), e = RE_ENTRY.exec(key), M = W.members || (W.members = new Map()); if (e) M.set(n + "[" + (mode === "bash" ? e[1] || e[2] : (e[1] || e[2]).toLowerCase()), t); else M.set(n, true); };
  if (mode === "bash") {
    const named = seg.some((w) => RE_DECLARES.test(w)), at = seg.findIndex((w) => !RE_BASH_GROUP_WORD.test(w) && !/^[A-Za-z_]\w*=/.test(w)), q = seg[at];
    for (let i = 0; i < seg.length; i++) {
      const m = RE_BASH_SET.exec(seg[i]);
      if (!m) { if (named || i < k || RE_BASH_GROUP_WORD.test(seg[i])) continue; break; }
      const list = m[4] === "" && i === seg.length - 1 && seg.openParen ? behind(seg, segs).map((s) => s.join(" ")) : [];
      let t = first([m[4], ...list], says);
      if (t === null && ((seg.subst || []).includes(i) || list.length)) t = first(within(seg, segs), hands);
      set(m[1], t, !!(m[2] || m[3]), [m[4]].concat(within(seg, segs).map((s) => s.join(" "))).join(" "));
      if (m[2]) entry(m[1], m[3] ? "" : m[2], says(m[4]) === null && !(seg.subst || []).includes(i) ? null : t); else if (m[3]) entry(m[1], "", t);
      for (const s of list.length ? behind(seg, segs) : []) for (const w of s) { const e = /^(\[[^\]]*\])=([\s\S]*)$/.exec(w); if (e) entry(m[1], /[$`]/.test(e[2]) ? "" : e[1], says(e[2])); }
    }
    if (q === "read" || q === "mapfile" || q === "readarray") {
      const loop = seg.slice(0, at).some((w) => /^(?:while|until)$/.test(w)), end = loop ? loopEnd(seg, ctx) : null, src = seg.pipeFrom || (loop ? loopSource(seg, ctx) : null), fed = fedText(seg), shut = loop || seg.pipeFrom ? null : segs.slice(seg.idx + 1, seg.idx + 33).find((s) => !s.length && s.stdinRedir), file = fileCarried([seg, end, shut].flatMap((s) => (s ? readsFrom(s) : [])), ctx);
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
      set(m[1], t, !!(m[2] || sign[1]), rest.concat(within(seg, segs).map((s) => s.join(" "))).join(" "));
      if (m[2] || sign[1]) entry(m[1], sign[1] ? "" : m[2], t);
      else if (/@$/.test(seg[seg.length - 1] || "")) for (const s of behind(seg, segs)) { const e = s[1] === "=" ? [s[0], s.slice(2)] : /^\w+=/.test(s[0] || "") ? [s[0].split("=")[0], [s[0].slice(s[0].indexOf("=") + 1)].concat(s.slice(1))] : null; if (e) entry(m[1], /[$(]/.test(e[1].join(" ")) || s.openParen || s.openBrace ? "" : e[0], says(e[1].join(" "))); }
    } else if (grows) set(grows[1], first(behind(seg, segs), value), true);
    else if (/^\$[A-Za-z_]\w*$/.test(seg[0] || "") && /^in$/i.test(seg[1] || "")) { let t = says(seg.slice(2).join(" ")); if (t === null) t = fileCarried(seg.slice(2), ctx); set(seg[0].slice(1), t === null ? first(behind(seg, segs), value) : t); }
  }
  // (`$x$(echo rm -rf …)`: its own words, behind one no text gives)
  if (mode === "bash" && saysItself(seg, 0, segs, true)) noteLoose(W, first(within(seg, segs), hands));
  // (a folder no text gives, that carries one: what stands in it is read from there)
  // (Bash: a `cd -` goes where OLDPWD says, a name may be looked for in CDPATH's folders — what the text gave them, as well)
  if (RE_CDS.test(p)) ctx.carryAt = ctx.lost && !ctx.cwds ? carriedBy(seg.slice(k + 1).join(" ") + (mode === "bash" ? " $OLDPWD $CDPATH" : ""), mode, ctx) : null;
  // (the names a remover reads from a text — `xargs rm <<< …` —, and those a function of the command's own is fed, where it does something to a file)
  // (review 4: under xargs, or a word that may be it — a substitution's, a name's: `"$(echo xargs)" rm -rf < f`)
  const out = /^(?:cp|copy-item|copy|cpi)$/.test(p), last = seg[seg.length - 1] || "";
  if (!seg.pipeFrom && isFileProgram(p) && !(out && seg.includes("{}") && !last.includes("{}")) && seg.slice(0, k).some((w, j) => /^(?:xargs|parallel)$/.test(approvalProgram(w)) || w === "" || (seg.subst || []).includes(j) || RE_APPROVAL_VAR_WORD.test(w))) { const fed = fedText(seg); const t = fed ? says(fed) : fileCarried(readsFrom(seg).concat(seg.slice(1, k)), ctx); noteLoose(W, t === null && (seg.procs || []).length ? first(within(seg, segs), hands) : t); }
  const listed = (s) => fileCarried(readsFrom(s).concat(s.slice(1)), ctx);
  if (isFileProgram(p) && (seg.subst || []).some((i) => i > k && (!out || i === seg.length - 1))) noteLoose(W, first(within(seg, segs), listed));
  else if (mode === "ps" && isFileProgram(p) && !out && seg.openParen) noteLoose(W, first(behind(seg, segs).slice(0, 4), listed));
  else if (mode === "ps" && RE_MADE.test(seg[seg.length - 1] || "") && seg.openParen) noteLoose(W, first(behind(seg, segs).slice(0, 4), (s) => (s.some((w) => /\$/.test(w)) ? carriedBy(s.join(" "), mode, ctx) : null)));
  if ((seg.pipeFrom || seg.stdinRedir || (seg.herestrings || []).length || (seg.docs || []).length) && calledFile(seg, mode, ctx)) { const fed = fedText(seg); noteLoose(W, seg.pipeFrom ? hands(seg.pipeFrom) : fed ? says(fed) : fileCarried(readsFrom(seg), ctx)); }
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
  // (an item of a PowerShell list one of whose elements a ( … ) gives, `$l[1]`: its place read as if it were text, the readings have none of it)
  const at = mode === "ps" ? /^\$\{?\w+\}?(\[[^\]]*\])/.exec(word) : null;
  if (at && texts.some((t) => t.includes(at[1]))) texts = parts = [];
  const tail = (p) => p.slice(p.lastIndexOf(SHELL_VAR) + 1), other = (t) => /^\.\w+$/.test(t) && !/^\.(?:specs|guardian)$/i.test(t) && !mayEnd(t);
  const ends = () => parts.length && ((mode === "bash" && parts.every((p) => p.includes(SHELL_VAR) && other(tail(p)))) || (o.op === "write" || (o.op === "replace" && o.deep !== true) ? !parts.some((p) => mayEnd(tail(p))) : o.op === "into" && !o.recursive && !o.archive && (o.sources || []).length > 0 && !parts.some((p) => mayEnd(tail(p))) && !o.sources.some((s) => /[$%*?[{`]/.test(s[0]) || !s[0] || mayEnd("/" + s[0]))));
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

// Git's words before its `--`: none a value the text does not give (but a revision's path, `$ref:<path>`), none an option that writes a file or runs a program — in any
// of the short forms git takes a long one by
function gitPlain(w) {
  const end = w.indexOf("--");
  return (end < 0 ? w : w.slice(0, end)).every((x) => x && !/^-(?:-(?:o(?!neline$)|e(?!xit-code$|xclude)|rec)|[a-zA-Z]*[oO])/.test(x) && (!/[$`*?{}[\]@]/.test(x) || /^\$\w+(?:[~^]\d*)*:[^$]*$/.test(x) || /^[\w./][^`]*$/.test(x)));
}

// ---- A program held in a variable the text sets once, to words written out: read as if they stood where the name does
// What may give a Bash name another value, or a word another meaning: the shell's own commands that do (nothing else can), wherever in the text they stand, a
// name read by another, a word spelled in parts. (A message that says `local`, `read`: asked about, as before.)
const RE_MOVES = /(?<![\w.\/-])(?:eval|source|read|mapfile|readarray|getopts|alias|unalias|unset|declare|local|typeset|readonly|let|exec|builtin|command|enable|disable|hash|trap|coproc|function|autoload|zmodload|shopt|select)(?![\w-])|(?<![\w-])(?:PATH|path|IFS|BASH_\w+|ENV|SHELLOPTS)(?:\[|\+?=)|(?<![\w-])(?:aliases|functions|commands)\[|\([ \t]*\)|\$\{!|\$['"]|\\[A-Za-z]|\w["']+\w|(?:^|[\n;&|({]|\b(?:then|do|else))[ \t]*\.[ \t]/;
// … and three that do by an option, however that is written: `printf` whose first word is no format written out, `wait` with any word, `set` with more than -e, -u, -x
const RE_MOVES_BY_OPTION = /(?<![\w.\/-])(?:set(?![\w-]|[ \t]+[-+][eux]+[ \t]*(?:$|[;\n|)]|&(?!>)))|printf(?![ \t]+(?:["'][\w%=*#+<>[({~.,:\/ ]|[\w%=:,.\/+@][\w%=:,.\/+@-]*(?![^\s;|&)])))|wait(?![ \t]*(?:$|[;\n|)]|&(?!>))))/;
// (the last text asked about: each use of the name asks again)
const moved = { text: null, name: "", says: false };
function movesNames(text, name) {
  if (moved.text === text && moved.name === name) return moved.says;
  const mine = new RegExp("^\\$\\{?" + name + "\\}?$"), runs = (s) => { const i = s.findIndex((w) => !RE_BASH_GROUP_WORD.test(w) && !/^[A-Za-z_]\w*(?:\[[^\]]*\])?\+?=/.test(w)); return i < 0 ? "" : (s.subst || []).includes(i) ? "$(" : s[i]; };
  // (whatever gives a name its value has to say it: but for where it is set, it stands behind a `$` alone — a word that is the name, not behind `$` or `${`,
  // or the end of an option's word `-…name`; one pass over the words, never a look back from each letter)
  const plain = text.replace(/["'\\]/g, "");
  let bare = 0;
  for (const m of plain.matchAll(/\w+/g)) {
    const w = m[0], at = m.index;
    if (w.endsWith(name) && (w.length === name.length ? !/\$\{?$/.test(plain.slice(Math.max(0, at - 2), at)) : plain[at - 1] === "-" && !/\w/.test(plain[at - 2] || ""))) bare++;
  }
  const says = RE_MOVES.test(text) || RE_MOVES_BY_OPTION.test(text) || bare !== 1 || timesSet(text, name) !== 1 || shellCommandWords(text, "bash").some((s) => /[$`]/.test(runs(s)) && !mine.test(runs(s)));
  return Object.assign(moved, { text, name, says }).says;
}
// how often the text gives the name a value — `NAME=`, `NAME+=`, `$name = `, a loop's
// (`$?{?name}?`, a subscript `[…]` to its first `]`, then `=`, `+=`, `:=`… — the `]` looked for once for all the names before it, never from each to the end)
function timesSet(text, name) {
  const at = new RegExp("(?<![\\w-])\\$?\\{?" + name + "\\}?", "gi"), tail = /\s*[-+*/%?:]{0,2}=(?!=)/y, loops = text.match(new RegExp("\\b(?:for|foreach|select)[ \\t(]+\\$?" + name + "\\b", "gi")) || [];
  let all = 0, from = -1, close = -1, m;
  while ((m = at.exec(text))) {
    let i = at.lastIndex;
    if (text[i] === "[") {
      if (!(from >= 0 && from <= i && (close < 0 || i <= close))) { from = i; close = text.indexOf("]", i); }
      i = close < 0 ? -1 : close + 1;
    }
    if (i >= 0) tail.lastIndex = i;
    if (i >= 0 && tail.test(text)) { all++; at.lastIndex = tail.lastIndex; } else at.lastIndex = m.index + 1;
  }
  return all + loops.length;
}
// `G="git -c core.autocrlf=false"; $G add .specs` (o: an operation on a program the guard does not know, behind a variable): is it a git command that only
// reads, or adds, commits, pushes?
const RE_GIT_HELD = /^git(?:\.exe)?(?:\s+(?:--no-pager|-c\s+core\.(?:autocrlf|quotepath|eol|safecrlf)=\w+))*\s*$/i, RE_GIT_PLAIN = /^(?:status|log|ls-files|blame|check-ignore)$/;
function heldGit(o, mode, ctx) {
  const n = /^\$\{?([A-Za-z_]\w*)\}?$/.exec(o.via), key = n && n[1].toLowerCase(), v = key && own(ctx.vars, key) ? ctx.vars[key] : "", text = ctx.text;
  if (mode !== "bash" || typeof text !== "string" || !RE_GIT_HELD.test(v) || (ctx.defs && ctx.defs.has("git")) || movesNames(text, n[1])) return false;
  const words = v.trim().split(/\s+/).concat(o.rest);
  return (/^(?:add|commit)$/.test(String(o.rest[0] || "")) || (RE_GIT_PLAIN.test(String(o.rest[0] || "")) && gitPlain(o.rest.slice(1)) && o.rest.every((x) => !/[$`]/.test(x)))) && !gitWriteTargets(words, 0).length && !gitPathspecs(words, 0, mode);
}
// `CLI=…/dev-spec.js; node "$CLI" status x` → the text with the CLI where the name stands, so that what it runs is read; null: nothing so held, or the name
// is used in a way that is not followed
const RE_BASH_HELD = /(^|[\n;&|({]|\b(?:then|do|else)[ \t])([ \t]*)([A-Za-z_]\w*)=(?:"([^"\n]*)"|'([^'\n]*)'|([^\s;&|<>()"'`]+))(?=[ \t]*(?:[;&|\r\n)}]|$))/g, RE_PS_HELD = /(^|[\n;{(])([ \t]*)\$([A-Za-z_]\w*)[ \t]*=[ \t]*(?:"([^"\n]*)"|'([^'\n]*)')(?=[ \t]*(?:[;\r\n)}]|$))/g;
function heldCli(text, mode) {
  if ((mode !== "bash" && mode !== "ps")) return null;
  let out = text, any = false;
  for (const m of text.matchAll(mode === "bash" ? RE_BASH_HELD : RE_PS_HELD)) {
    const [, , , name, dq, sq, bare] = m, v = dq !== undefined ? dq : sq !== undefined ? sq : bare;
    if (!v.split(/\s+/).some((w) => isDevSpecWord(w)) && !isDevSpecWord(v)) continue;
    // (what the value holds that the shell would read anew where it is put — a quote, a `;`, a `#`, a glob — it does not, where the name stands)
    if (!/^(?:[\w ./\\:@%+,=~-]|\$\w|\$\{\w+\})+$/.test(v) || timesSet(text, name) !== 1) return null;
    const flags = mode === "ps" ? "gi" : "g", lit = "(?:\\$" + name + "(?!\\w)|\\$\\{" + name + "\\})", put = (re, s) => { out = out.replace(new RegExp(re, flags), () => s); };
    out = out.replace(m[0], () => m[0].slice(0, m[0].indexOf("=") + 1) + (mode === "ps" ? "''" : ""));
    if (mode === "bash") put(lit, v); else { put('"' + lit + '"', '"' + v + '"'); put("(?<=^|\\s)" + lit + "(?=\\s|$)", '"' + v + '"'); }
    if (out.length > APPROVAL_COMMAND_MAX || new RegExp("(?<![\\w\\\\/-])" + name + "(?![\\w\\\\/])", flags).test(out.replace(new RegExp("(?<![\\w-])\\$?" + name + "[ \\t]*=", flags), ""))) return null;
    any = true;
  }
  return any ? out : null;
}
// `node --check <file>`, `prettier --check <files>`: nothing is run. Are a text's approval words (verbs) no more than theirs?
const RE_CHECKS = /^(?:node|(?:(?:npx|bunx|(?:pnpm|npm|yarn|bun) (?:exec|x|dlx)) )?prettier)$/;
function onlyChecks(verbs, segs) {
  if (!verbs.every((v) => v === "--check") || segs.some((s) => (s.subst || []).length && s.some((w) => /^(?:node|bun|deno|npx|bunx)$/.test(approvalProgram(w))))) return false;
  return verbs.length <= segs.filter((s) => { const i = s.indexOf("--check"); return i > 0 && RE_CHECKS.test(s.slice(0, i).filter((w) => !RE_BASH_GROUP_WORD.test(w)).map(approvalProgram).join(" ")); }).length;
}

module.exports = { spokenIn, saysItself, noteCarried, notePath, notePiped, isLoose, heldGit, heldCli, onlyChecks, __link };
