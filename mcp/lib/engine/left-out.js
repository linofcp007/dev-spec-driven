"use strict";
/*
 * dev-spec-driven engine — a command without what it only leaves out (1.58): `find . -name '*.log' -not -path './.specs/*' -delete` with the test
 * taken out, `… | grep -v .specs | xargs …` and `… | Where-Object { $_.FullName -notmatch '\.specs' } | …` with the step taken out.
 *
 * Such a test only takes items away: what the command does to the items that pass it, the command without it does to those and to more. So where the
 * approval guard refuses (or asks about) a command, the hook has it read the one without: let through as that, it is let through. Nothing is read less strictly:
 * the same reading, of a command that does more.
 *
 * Which text is a test and which is a word of something else has to be known for sure: a Bash command is taken only where a small subset of Bash (words written
 * out, strings with nothing in them the shell reads, `|`, `&&`, `||`, `;`) gives its whole text; a PowerShell one only where such a subset gives all that stands
 * before the step. Anything else: null, and the command stays as refused. No text here comes from the guard's own lexer.
 */

const MAX = 32768;
const set = (s) => new Set(s.split(/\s+/));
const RE_STATE = /specs|guardian/i; // what the state's folders are told by (a pattern's `\.specs`, `.spec[s]` is none)

// ---- Bash
// (one piece of a word; a wildcard in one no quote holds is the shell's)
const RE_PIECE = /([\w\u00c0-\u024f.\/*?:,@%+=-]+)|'([^'\n]*)'|"([^"$`\\!\n]*)"|(\{\})|\\([();!])|(!)(?=[ \t])/y;
const RE_GAP = /[ \t]+/y, RE_OP = /\|\|?|&&|;|\n/y, RE_TO = /[12]?>[ \t]*\/dev\/null(?![^\s;|&])|2>&1(?![^\s;|&])/y;
// The builtins that may give `find`, `grep` or a name another meaning (any other program runs as a process of its own)
const MOVES = set(". source eval alias unalias builtin enable hash exec export declare typeset local readonly read mapfile readarray printf trap shopt set setopt unsetopt let function coproc select for while until if case time { [[ ((");
function bashTokens(text) {
  const out = [];
  let i = 0;
  const at = (re) => { re.lastIndex = i; const m = re.exec(text); if (m) i = re.lastIndex; return m; };
  while (i < text.length) {
    const s = i;
    if (at(RE_GAP)) continue;
    let m = at(RE_TO);
    if (m) { out.push({ to: true, s, e: i }); continue; }
    m = at(RE_OP);
    if (m) { out.push({ op: m[0], s, e: i }); continue; }
    let w = "", wild = false, any = false;
    while ((m = at(RE_PIECE))) {
      any = true;
      if (m[1] !== undefined) { w += m[1]; if (/[*?]/.test(m[1])) wild = true; } else w += m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] || m[5] || m[6];
    }
    if (!any || /^[=~]/.test(w)) return null;
    out.push({ w, wild, s, e: i }); // (find and grep see the word alone: in quotes or not, `-name` is the same)
  }
  return out;
}
// (a wildcard the shell may put names in the place of: none of them a word find reads as its own)
const sure = (t) => !!t && (!t.wild || /[./][\w.-]|\w[./]/.test(t.w));
const VALUED = set("-name -iname -path -ipath -wholename -iwholename -regex -iregex -regextype -type -xtype -size -mtime -atime -ctime -mmin -amin -cmin -newer -anewer -cnewer -user -group -uid -gid -perm -maxdepth -mindepth -links -inum -samefile");
const BARE = set("-empty -executable -readable -writable -nouser -nogroup -mount -xdev -depth -d -daystart -follow -noleaf -print -print0 -delete -ls");
const RUNS = set("-exec -execdir -ok -okdir"), ACTS = set("-print -print0 -delete -ls -exec -execdir -ok -okdir"), PLACE = /^-i?(?:name|path|wholename)$/;
// The words of one `find` that only leave items out → the spans to drop; null: an expression this does not follow. (With an -o, a test that fails lets the other side run: none
// is followed, but the one form that leaves folders out, `-path X -prune -o …`, first in the expression and with an action behind it — without one, find prints X too. piped: what it prints is read on; a command's
// output, its items on one line, is not followed there)
function findDrops(ws, piped) {
  let i = 1, acts = false;
  const drops = [], not = (t) => !!t && /^(?:!|-not)$/.test(t.w), is = (t, w) => !!t && t.w === w;
  while (ws[i] && /^-[HLP]$/.test(ws[i].w)) i++;
  while (i < ws.length && !/^[-(!)]/.test(ws[i].w)) { if (ws[i].wild && /^[*?]/.test(ws[i].w)) return null; i++; }
  const test = () => { if (!ws[i] || !(PLACE.test(ws[i].w) || ws[i].w === "-type") || !sure(ws[i + 1])) return false; i += 2; return true; };
  for (;;) {
    const from = i, or = () => !!ws[i] && /^-or?$/.test(ws[i].w);
    let ok = true;
    if (is(ws[i], "(")) { i++; ok = test(); while (ok && !is(ws[i], ")")) { if (or()) i++; ok = test(); } i++; } else ok = test();
    while (ok && !is(ws[i], "-prune")) ok = test();
    i++;
    if (!ok || !or()) { i = from; break; }
    i++;
    drops.push([ws[from].s, ws[i - 1].e, true]);
  }
  while (i < ws.length) {
    const at = i, no = not(ws[i]);
    if (no) i++;
    const t = ws[i];
    if (!t || t.wild) return null;
    if (VALUED.has(t.w)) { if (!sure(ws[i + 1])) return null; i += 2; if (no && PLACE.test(t.w)) drops.push([ws[at].s, ws[i - 1].e]); } else if (BARE.has(t.w)) { i++; acts = acts || ACTS.has(t.w); } else if (RUNS.has(t.w) && !no && !piped) {
      acts = true;
      while (i < ws.length && !(ws[i].w === ";" || (ws[i].w === "+" && is(ws[i - 1], "{}")))) i++;
      if (i++ >= ws.length) return null;
    } else return null;
  }
  return drops.some((d) => d[2]) && !acts ? null : drops;
}
const RE_GREP_DROPS = /^(?:-[EFPiwxz]*v[EFPiwxzv]*|--invert-match)$/;
// (a grep of one pattern: each name it is given goes on as it is, or does not)
const onlyFilters = (c, zero) => c.length > 1 && c.slice(1, -1).every((t, n) => /^(?:-[EFPiwxzv]+|--invert-match)$/.test(t.w) || (t.w === "-e" && n === c.length - 3)) && !c[c.length - 1].wild && !/^-/.test(c[c.length - 1].w) && c.slice(1, -1).some((t) => /^-[A-Za-z]*z/.test(t.w)) === zero;
function bashLess(text) {
  const ts = bashTokens(text);
  if (!ts) return null;
  const cmds = [[]], ops = [];
  for (const t of ts) if (t.op) { ops.push(t); cmds.push([]); } else if (!t.to) cmds[cmds.length - 1].push(t);
  if (cmds.some((c) => c.length && (MOVES.has(c[0].w) || /^[A-Za-z_]\w*\+?=/.test(c[0].w)))) return null;
  const name = (c) => (c && c.length ? c[0].w.replace(/^\/(?:usr\/)?bin\//, "") : ""), piped = (j) => !!ops[j] && ops[j].op === "|", drops = [];
  for (let j = 0; j < cmds.length; j++) {
    const p = name(cmds[j]);
    if (!/^(?:find|ls|git)$/.test(p) || piped(j - 1)) continue;
    // (what it lists goes on to xargs, name by name, through greps that only keep or drop them — or nowhere at all: any other reader may go by how many they are, or by their place)
    const zero = p === "find" && cmds[j].some((w) => w.w === "-print0"), greps = [];
    let k = j;
    while (piped(k) && /^[ef]?grep$/.test(name(cmds[k + 1])) && onlyFilters(cmds[k + 1], zero)) greps.push(++k);
    const fed = piped(k) && name(cmds[k + 1]) === "xargs" && cmds[k + 1].some((w) => /^(?:-[rt]*0[rt]*|--null)$/.test(w.w)) === zero;
    if (!fed && piped(j)) continue;
    if (p === "find") drops.push(...(findDrops(cmds[j], piped(j)) || []));
    for (const g of greps) if (cmds[g].some((w) => RE_GREP_DROPS.test(w.w)) && RE_STATE.test(cmds[g][cmds[g].length - 1].w)) drops.push([ops[g - 1].s, ops[g].s]);
  }
  return cut(text, drops);
}
function cut(text, drops) {
  if (!drops.length) return null;
  let out = "", at = 0;
  for (const [s, e] of drops.sort((x, y) => x[0] - y[0])) { out += text.slice(at, s) + " "; at = e; }
  return out + text.slice(at);
}

// ---- PowerShell
// (what stands before the step: code whose strings end where they seem to — no back-tick, comment, here-string, `--%`, `${…}`, `$(…)` in a string)
const RE_PS_CODE = /[\w\u00c0-\u024f.\\:*\/,=+ \t\r\n()[\]{}|;?&<>!-]+|@(?!['"\u2018-\u201f])|\$(?!\{)|(?<![\w-])%(?=[ \t{])|'[^'\u2018-\u201b]*'|"(?:[^"$`\u201c-\u201f]|\$(?!\())*"/y;
const EACH = "(?:foreach-object|foreach|%|remove-item|ri|rm|del|erase|rd|rmdir|move-item|mi|mv|move|copy-item|cpi|cp|copy|set-content|sc|rename-item|rni|ren)";
const RE_STEP = new RegExp("\\|\\s*(?:where-object|where|\\?)[ \\t]*(?:-filterscript[ \\t]+)?\\{([^{}]{0,2048})\\}(?:[ \\t]*(?:\\r?\\n)?[ \\t]*(?=\\|\\s*" + EACH + "(?![\\w-]))|(?=[ \\t]*(?:;|\\r?\\n(?!\\s*\\|)|$)))", "gi"); // (a line that starts with a pipe goes on with the one before, in PowerShell 7)
const IT = "\\$(?:_|PSItem)(?:\\.\\w+)*", TEXT = "(?:'([^'\\u2018-\\u201b]*)'|\"([^\"$`\\u201c-\\u201f]*)\")";
const RE_TESTS = [
  new RegExp("^" + IT + "\\s+-([ic]?)(not)?(like|match|eq|ne|gt|ge|lt|le|in|contains)\\s+(?:" + TEXT + "|\\d+(?:[kmg]b)?)$", "i"), // `$_.FullName -notmatch 'x'`
  new RegExp("^(?:!\\s*|-not\\s*)\\(?" + IT + "\\.(?:Contains|StartsWith|EndsWith)\\(" + TEXT + "\\)\\)?$", "i"), // `-not $_.FullName.Contains('x')`
  new RegExp("^(?:!\\s*|-not\\s*)\\(\\s*" + IT + "\\s+-[ic]?(?:like|match|eq)\\s+" + TEXT + "\\s*\\)$", "i"), // `-not ($_.FullName -like 'x')`
  new RegExp("^(?:!|-not\\s+)?" + IT + "$", "i"), // `!$_.PSIsContainer`
];
// The tests of a step, joined by -and: does none that names the state keep what it names — does one leave it out?
function leavesState(block) {
  let some = false;
  for (const t of block.split(/\s-and\s/i).map((x) => x.trim())) {
    const n = RE_TESTS.findIndex((re) => re.test(t));
    if (n < 0) return false;
    const m = RE_TESTS[n].exec(t), said = n === 0 ? m[4] || m[5] || "" : m[1] || m[2] || "";
    if (!RE_STATE.test(said)) continue;
    if (n === 0 && !m[2] && !/^ne$/i.test(m[3])) return false;
    some = true;
  }
  return some;
}
// `$l = Get-ChildItem … | Where-Object { … }`: is the list used only as `foreach ($x in $l)` — each item by itself, none by its place?
function eachOf(text, before) {
  const m = /(?:^|[;\n{])\s*\$([A-Za-z_]\w*)\s*=\s*(?:get-childitem|gci|dir|ls)\b[^;\n{}$()]*$/i.exec(before);
  if (!m) return false;
  const uses = text.match(new RegExp("(?<!\\w)" + m[1] + "(?!\\w)", "gi")) || [], each = text.match(new RegExp("\\bforeach\\s*\\(\\s*\\$[A-Za-z_]\\w*\\s+in\\s+\\$" + m[1] + "\\s*\\)", "gi")) || [];
  return each.length > 0 && uses.length === each.length + 1;
}
function psLess(text) {
  const drops = [];
  let i = 0;
  for (const m of text.matchAll(RE_STEP)) {
    const before = text.slice(0, m.index);
    while (i < m.index) { RE_PS_CODE.lastIndex = i; if (!RE_PS_CODE.test(before)) return cut(text, drops); i = RE_PS_CODE.lastIndex; }
    const end = m.index + m[0].length, piped = /^\s*\|/.test(text.slice(end, end + 64));
    if (leavesState(m[1]) && (piped || eachOf(text, before.slice(-2048)))) { drops.push([m.index, end]); i = end; }
  }
  return cut(text, drops);
}

// The command (mode "bash" | "ps") without the tests that only leave items out; null: it has none, or they are not told for sure
function withoutLeftOut(command, mode) {
  const text = String(command);
  if (text.length > MAX) return null;
  return mode === "bash" ? (/\bfind\b|\bgrep\b/.test(text) ? bashLess(text) : null) : mode === "ps" ? (/\bwhere\b|\?/i.test(text) ? psLess(text) : null) : null;
}

module.exports = { withoutLeftOut };
