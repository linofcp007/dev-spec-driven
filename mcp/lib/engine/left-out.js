"use strict";
/*
 * dev-spec-driven engine — a command without what it only leaves out (1.58): `find . -name '*.log' -not -path './.specs/*' -delete` with the test
 * taken out, `find . -name '*.log' | grep -v .specs | xargs rm -f` and `gci -Recurse -Filter *.log | Where-Object { $_.FullName -notmatch '\.specs' } | Remove-Item`
 * with the step taken out. The approval guard refuses such a command for the folder it names to spare; where it does, it judges the one without.
 *
 * Two things have to hold, and the second is the guard's own answer:
 *   1. here, from the text alone: what is listed has a name written out that nothing of the state has (`*.log`), and what is done to it is on a closed list — to the
 *      item itself, no folder below it, no shell, no other file. So whatever the test says, right or wrong, it stands between no file of the state and the command;
 *   2. the command without the test, which does all this one does and more, is let through.
 * Never 2 alone (review 3): a command is let through as well where the guard can't read what it does, and the state's name in the test was all that made it ask.
 *
 * Which word is what has to be known for sure: a Bash command is taken only where a small subset of Bash (words written out, strings with nothing in them the
 * shell reads, `|`, `&&`, `||`, `;`) gives its whole text; a PowerShell one only where such a subset gives all that stands before the pipeline. Nothing in the text may
 * give a name another meaning. Anything else: null, and the command stays as refused. No text here comes from the guard's own lexer.
 */

let psPlain; // ps-reads.js
function __link(E) { ({ psPlain } = E); }

const MAX = 32768;
const set = (s) => new Set(s.split(/\s+/));
const RE_STATE = /specs|guardian/i; // what the state's folders are told by (a pattern's `\.specs`, `.spec[s]` is none)
// `*.log`, `*.min.js`: a name by its ending — one no document, record or folder of .specs/ and .guardian/ has (jso: Windows matches a filter of three letters with a
// file's short name too, ROADMA~1.JSO; review 3's verdict: the locks, ROADMAP.html, an export's .csv, .guardian/'s .yml and guardian.db — a write's .tmp is no record: taken away, the
// write fails and leaves the record as it was; review 4: their short names' endings too, .loc, .yam, .sar, .db- — which no reading reaches today: RE_PARAM
// reads no `-` in a -Filter's value, so the whole is refused; the word holds the day one is read)
const STATE_ENDS = set("md json jsonl jso cjs specs spe guardian gua lock html htm csv yml yaml yam db db-shm db-wal db- sarif sar loc"), LITTER = set(".ds_store thumbs.db desktop.ini");
const otherName = (w) => { const m = /^\*(?:\.[\w-]+)*\.([\w-]+)$/.exec(w); return m ? !STATE_ENDS.has(m[1].toLowerCase()) : LITTER.has(w.toLowerCase()); };

// ---- Bash
// (one piece of a word; a wildcard in one no quote holds is the shell's)
const RE_PIECE = /([\w\u00c0-\u024f.\/*?:,@%+=-]+)|'([^'\n]*)'|"([^"$`\\!\n]*)"|(\{\})|\\([();!])|(!)(?=[ \t])/y;
const RE_GAP = /[ \t]+/y, RE_OP = /\|\|?|&&|;|\n/y, RE_TO = /[12]?>[ \t]*\/dev\/null(?![^\s;|&])|2>&1(?![^\s;|&])/y;
// The shell's own words that may give `find`, `grep` or a name another meaning (any other program runs as a process of its own): none of the first, wherever it stands —
// behind `command`, `!`, `time` —, none of the second where a command starts
const MOVES = set("source eval alias unalias builtin command enable exec export declare typeset local readonly mapfile readarray getopts trap shopt setopt unsetopt function coproc");
const HEADS = set(". hash read printf set let select for while until if case time { [[ ((");
function bashTokens(text) {
  const out = [];
  let i = 0;
  const at = (re) => { re.lastIndex = i; const m = re.exec(text); if (m) i = re.lastIndex; return m; };
  while (i < text.length) {
    const s = i;
    if (at(RE_GAP)) continue;
    const to = at(RE_TO);
    if (to) { out.push({ s, e: i, to: true }); continue; }
    const op = at(RE_OP);
    if (op) { out.push({ s, e: i, op: op[0] }); continue; }
    let w = "", wild = false, m;
    while ((m = at(RE_PIECE))) { w += m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[1] || m[4] || m[5] || m[6]; if (m[1] && /[*?]/.test(m[1])) wild = true; }
    if (i === s || /^[=~]/.test(w)) return null;
    out.push({ s, e: i, w, wild });
  }
  return out;
}
// (a wildcard the shell may put names in the place of: none of them a word find reads as its own)
const sure = (t) => !!t && (!t.wild || /[./][\w.-]|\w[./]/.test(t.w));
const VALUED = set("-name -iname -path -ipath -wholename -iwholename -regex -iregex -regextype -type -xtype -size -mtime -atime -ctime -mmin -amin -cmin -newer -anewer -cnewer -user -group -uid -gid -perm -maxdepth -mindepth -links -inum -samefile");
const BARE = set("-empty -executable -readable -writable -nouser -nogroup -mount -xdev -depth -d -daystart -follow -noleaf -print -print0 -delete");
const PLACE = /^-i?(?:name|path|wholename)$/;

// What is done to each item, by its program: to that file alone. A reader may have any word; one that changes the file only these options
const READERS = set("grep egrep fgrep wc cat head tail ls du stat md5sum sha1sum sha256sum echo");
const CHANGES = new Map([["rm", /^(?:-[fivd]+|--force|--verbose|--)$/], ["gzip", /^-[fkvqn1-9]+$/], ["touch", /^-[acm]+$/], ["chmod", /^(?:[ugoa]*[-+=][rwxX]+|[0-7]{3,4})$/], ["dos2unix", /^-[qk]+$/], ["unix2dos", /^-[qk]+$/]]);
const RE_SED = /^s([\/|#,@])(?:(?!\1)[^\\\n]|\\.)*\1(?:(?!\1)[^\\\n]|\\.)*\1[gIi\d]*$/; // (sed's `s` alone: its `w`, `e`, `r` take other files and commands)
const program = (t) => (t && !t.wild ? t.w.replace(/^\/(?:usr\/)?bin\//, "") : "");
function itemsAlone(ws) {
  const p = program(ws[0]), a = ws.slice(1);
  if (READERS.has(p)) return true;
  if (a.some((t) => t.wild)) return false;
  if (p === "sed") { const scripts = a.filter((t) => !/^-(?:[iEr]+|e)$/.test(t.w)); return scripts.length === 1 && RE_SED.test(scripts[0].w); }
  return CHANGES.has(p) && a.every((t) => CHANGES.get(p).test(t.w));
}
// The words of one `find` that only leave items out → the spans to drop; null: an expression this does not follow, or whose items may be the state's. (With an -o, a test that fails
// lets the other side run: none is followed, but the one form that leaves folders out, `-path X -prune -o …`, first in the expression and with an action behind it — without one,
// find prints X too. piped: what it prints is read on; a command's output, its items on one line, is not followed there)
function findDrops(ws, piped) {
  let i = 1, acts = false, named = false;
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
    if (VALUED.has(t.w)) {
      if (!sure(ws[i + 1])) return null;
      if (!no && /^-i?name$/.test(t.w) && otherName(ws[i + 1].w)) named = true;
      i += 2;
      if (no && PLACE.test(t.w)) drops.push([ws[at].s, ws[i - 1].e]);
      continue;
    }
    // (find goes through its words in order: a name behind an action tells nothing of what that one takes)
    const act = /^-(?:print0?|delete|exec(?:dir)?)$/.test(t.w);
    if (act && !named) return null;
    acts = acts || act;
    i++;
    if (BARE.has(t.w)) continue;
    if (!act || no || piped) return null;
    const from = i;
    while (i < ws.length && !(ws[i].w === ";" || (ws[i].w === "+" && is(ws[i - 1], "{}")))) i++;
    const run = ws.slice(from, i - 1);
    if (i >= ws.length || !is(ws[i - 1], "{}") || run.some((x) => x.w.includes("{}")) || !itemsAlone(run)) return null;
    i++;
  }
  return !named || (drops.some((d) => d[2]) && !acts) ? null : drops;
}
const RE_GREP_DROPS = /^(?:-[EFPiwxz]*v[EFPiwxzv]*|--invert-match)$/;
// (a grep of one pattern: each name it is given goes on as it is, or does not)
const onlyFilters = (c, zero) => c.length > 1 && c.slice(1, -1).every((t, n) => /^(?:-[EFPiwxzv]+|--invert-match)$/.test(t.w) || (t.w === "-e" && n === c.length - 3)) && !c[c.length - 1].wild && !/^-/.test(c[c.length - 1].w) && c.slice(1, -1).some((t) => /^-[A-Za-z]*z/.test(t.w)) === zero;
// `xargs -0 -n 1 rm -f`, `xargs -I{} rm {}`: the items alone, as the list gives them
function xargsAlone(c, zero) {
  let i = 1, nul = false, put = false;
  for (; i < c.length && /^-/.test(c[i].w); i++) {
    const w = c[i].w, next = c[i + 1] ? c[i + 1].w : "";
    if (/^(?:-[rt]*0[rt]*|--null)$/.test(w)) nul = true;
    else if (w === "-I{}") put = true;
    else if (w === "-I" && next === "{}") { put = true; i++; }
    else if (/^-[nPL]$/.test(w) && /^\d+$/.test(next)) i++;
    else if (!/^(?:-[rt]+|-[nPL]\d+|--no-run-if-empty)$/.test(w)) return false;
  }
  let run = c.slice(i);
  if (put) { if (!run.length || run[run.length - 1].w !== "{}") return false; run = run.slice(0, -1); }
  return nul === zero && !run.some((t) => t.w.includes("{}")) && itemsAlone(run);
}
function bashLess(text) {
  const ts = bashTokens(text);
  if (!ts || ts.some((t) => t.w !== undefined && MOVES.has(t.w))) return null;
  const cmds = [[]], ops = [];
  for (const t of ts) if (t.op) { ops.push(t); cmds.push([]); } else if (!t.to) cmds[cmds.length - 1].push(t);
  if (cmds.some((c) => { const w = c.find((x) => !/^(?:!|-|noglob|nocorrect)$/.test(x.w)); return !!w && (HEADS.has(w.w) || /^[A-Za-z_]\w*\+?=/.test(w.w)); })) return null;
  const piped = (j) => !!ops[j] && ops[j].op === "|", drops = [];
  for (let j = 0; j < cmds.length; j++) {
    if (program(cmds[j][0]) !== "find" || piped(j - 1)) continue;
    // (what it lists goes on to xargs, name by name, through greps that only keep or drop them — or nowhere at all: any other reader may go by how many they are, or by their place)
    const zero = cmds[j].some((w) => w.w === "-print0"), greps = [];
    let k = j;
    while (piped(k) && /^[ef]?grep$/.test(program(cmds[k + 1][0])) && onlyFilters(cmds[k + 1], zero)) greps.push(++k);
    if (piped(j) && !(piped(k) && program(cmds[k + 1][0]) === "xargs" && xargsAlone(cmds[k + 1], zero))) continue;
    const got = findDrops(cmds[j], piped(j));
    if (!got) continue;
    drops.push(...got);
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
// (what stands before the pipeline: code whose strings end where they seem to — no back-tick, comment, here-string, `--%`, `${…}`, `$(…)` in a string)
const RE_PS_CODE = /[\w\u00c0-\u024f.\\:*\/,=+ \t\r\n()[\]{}|;?&<>!-]+|@(?!['"\u2018-\u201f])|\$(?!\{)|(?<![\w-])%(?=[ \t{])|'[^'\u2018-\u201b]*'|"(?:[^"$`\u201c-\u201f]|\$(?!\())*"/y;
// What may give a command's name another meaning: a definition, an alias, a module, a text or a file run as a script; wherever it stands
const RE_PS_MOVES = /(?<![\w-])(?:function|filter|workflow|configuration|class|using|alias|param|sal|nal|ipmo|iex|icm|si|ni|nmo|(?:set|new|import|invoke|register|add|enter|update)-(?!(?:location|object)(?![\w-]))\w+|executioncontext|psdefaultparametervalues)(?![\w-])|(?:^|[;\n{(|=])\s*[.&](?![.&\d])/i;
const WORD = "(?:'[^'\\u2018-\\u201b\\n]*'|\"[^\"$`\\u201c-\\u201f\\n]*\"|[\\w.:\\\\/*~][\\w.:\\\\/*~-]*)", LISTED = WORD + "(?:[ \\t]*,[ \\t]*" + WORD + ")*";
const IT = "\\$(?:_|PSItem)(?:\\.\\w+)*", TEXT = "(?:'([^'\\u2018-\\u201b]*)'|\"([^\"$`\\u201c-\\u201f]*)\")";
const RE_LIST = new RegExp("(?<![\\w$.\\\\/:-])(?:get-childitem|gci|dir|ls)((?:[ \\t]+(?:-(?:recurse|file|force|hidden)|-(?:literalpath|path|depth|erroraction|ea)[ \\t]+" + WORD + "|-(?:filter|include)[ \\t]+" + LISTED + "|" + WORD + ")){1,12})[ \\t]*(?=\\|)", "gi");
const RE_PARAM = new RegExp("[ \\t]+(?:(-[a-z]+)(?:[ \\t]+(?!-)(" + LISTED + "))?|" + WORD + ")", "gi");
const RE_STEP = /\|\s*(?:where-object|where|\?)[ \t]*(?:-filterscript[ \t]+)?\{([^{}]{0,2048})\}[ \t]*(?:\r?\n[ \t]*)?(?=\|)/iy;
const REMOVES = "(?:remove-item|ri|del|erase|rm)", QUIET = "(?:[ \\t]+-(?:force|verbose|whatif|(?:erroraction|ea)[ \\t]+\\w+))*";
const RE_LAST = new RegExp("\\|\\s*(?:" + REMOVES + QUIET + "|(?:foreach-object|foreach|%)[ \\t]*\\{\\s*" + REMOVES + "[ \\t]+(?:-(?:literal)?path[ \\t]+)?\\$_(?:\\.FullName)?" + QUIET + "\\s*\\})[ \\t]*(?=;|\\r?\\n(?!\\s*\\|)|\\}|$)", "iy");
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
// Does the listing say what its items are called — a -Filter or an -Include of names the state has none of —, and where it looks at most once (a second word by its place is a filter)?
function listsOthers(params) {
  let named = false, places = 0;
  for (const m of params.matchAll(RE_PARAM)) {
    const p = (m[1] || "").toLowerCase();
    if (/^-(?:filter|include)$/.test(p)) { if (!m[2] || !m[2].split(",").every((w) => otherName(w.trim().replace(/^(['"])(.*)\1$/, "$2")))) return false; named = true; }
    else if (!p || (m[2] && /^-(?:recurse|file|force|hidden)$/.test(p))) places++;
  }
  return named && places < 2;
}
function psLess(text) {
  if (RE_PS_MOVES.test(text) || psPlain(text).length) return null;
  const drops = [];
  let i = 0;
  for (const m of text.matchAll(RE_LIST)) {
    while (i < m.index) { RE_PS_CODE.lastIndex = i; if (!RE_PS_CODE.test(text.slice(0, m.index))) return cut(text, drops); i = RE_PS_CODE.lastIndex; }
    if (!listsOthers(m[1])) continue;
    const steps = [];
    let at = m.index + m[0].length;
    for (let s; (RE_STEP.lastIndex = at), (s = RE_STEP.exec(text)); at = RE_STEP.lastIndex) if (leavesState(s[1])) steps.push([at, RE_STEP.lastIndex]);
    RE_LAST.lastIndex = at;
    if (steps.length && RE_LAST.test(text)) drops.push(...steps);
  }
  return cut(text, drops);
}

// The command (mode "bash" | "ps") without the tests that only leave items out of what it does; null: it has none, or its items may be the state's, or that is not told for sure
function withoutLeftOut(command, mode) {
  const text = String(command);
  if (text.length > MAX) return null;
  return mode === "bash" ? (/\bfind\b/.test(text) ? bashLess(text) : null) : mode === "ps" ? (/\bwhere\b|\?/i.test(text) ? psLess(text) : null) : null;
}

module.exports = { withoutLeftOut, __link };
