"use strict";
/*
 * dev-spec-driven engine — a Bash text in the spelling the guard's lexer (shell-lex.js) reads as Bash does (1.58). Where the two part — a list with something in it
 * that no list takes, after which Bash goes on with the next line; a sum ($(( )), (( )), $[ ]), where `#` opens no comment and `<<` no here-document, and whose `$( )` runs; in `${ … }`,
 * a `{`, a quote holding a `}`, a `<(`; a blank of another kind, which Bash takes for a letter; a name's element, one word up to its `]`; a `case` in a substitution;
 * back-ticks in back-ticks; and Bash 5.3's `${ cmd; }`, which runs cmd — bashPlain gives the text as Bash takes it, and the lexer reads that too: a reading added,
 * none taken away, so that a text this scanner gets wrong is asked about at worst.
 *
 * Its proof is Bash: scripts/shell-lex-check.js runs texts made at random, and each construct of a list inside each other one (--nest), and wants every approval
 * Bash runs seen by the guard.
 */

function __link() { /* (nothing from the other modules) */ }

const DEPTH = 200; // (a text nested deeper: the lexer says so itself, APPROVAL_LEX_DEPTH)
const RE_MAY_DIFFER = /[\w\]]\+?=\(|\(\(|\$\[|\$\{[^{}<>'"\\`$]*[{<>'"\\`$]|\\`|\$\$[({]|\$(?:\\\n)*\{(?:\\\n)*[\s|]|[^\S \t\n](?!\n)|\\\r|\w\[/, RE_RUNS_IN = /\$(?:\\\n)*\{(?:\\\n)*[\s|]/, RE_DQ_RUN = /"[^"]*\$(?:\\\n)*\{(?:\\\n)*[\s|]/;

// The readings of the text as Bash takes it, each in the parts it runs; []: nothing in it is taken otherwise
let runsText = null, runsSaid = false; // (the last text read, and whether a command runs in the shell itself in it)
function bashPlain(text) {
  // (review 4) a line's continuation is gone before Bash reads a word — `$\⏎[ 1 << 2 ]`, `(\⏎( 1 << 2 ))` are a sum —: the text without them, outside
  // single quotes, read as well (a reading added: one that splits a quote wrongly is asked about at worst) — WHOLE, not only where Bash's reading of it
  // differs (the oracle's nested texts: `"… $\⏎(cmd)"`, `${x:-$\⏎(cmd)}`, a here-document's `$\⏎(`, `{\⏎ cmd; }` — the lexer took `{` for a word there)
  if (!text.includes("\\\n")) return mayDiffer(text);
  // (review 5) and once more NAIVELY, every `\` + newline gone but one an escaped backslash makes (joinLines misses what Bash joins where its
  // model of quotes is wrong: a here-document's body has none — `it's $\⏎(cmd)` —, a `"` inside `$( … )` within "…" is no closing quote, a `#`
  // right after a joined line is no comment): a reading added, so one a quote or a comment makes wrong is asked about at worst
  const joined = joinLines(text), naive = text.replace(/(?<!\\)((?:\\\\)*)\\\n/g, "$1"), first = mayDiffer(text);
  let out = first;
  if (joined !== text) out = out.concat(mayDiffer(joined), [[joined]]);
  if (naive !== text && naive !== joined) out = out.concat(mayDiffer(naive), [[naive]]);
  return out;
}
// … that text: each `\` + newline gone — never one in '…', in a comment (`# a \` ends at the line), or behind an escaped backslash (`\\` + newline:
// a backslash, then a line's end) — a `$'…'` to its quote past `\'`, and in "…" a `${ … }`'s own quotes (`"${x#"'"} …"`: the oracle's) —; a here-document's
// quoting is not followed (a reading added: what it misreads is asked about at worst)
function joinLines(text) {
  let out = "", dq = false, db = 0, ndq = false;
  for (let i = 0; i < text.length; ) {
    const c = text[i];
    if (c === "\\") { if (text[i + 1] !== "\n") out += text.slice(i, i + 2); i += 2; continue; }
    if (!dq) {
      if (c === "$" && text[i + 1] === "'") { let j = i + 2; while (j < text.length && text[j] !== "'") j += text[j] === "\\" ? 2 : 1; out += text.slice(i, j + 1); i = j + 1; continue; }
      if (c === "'") { const e = text.indexOf("'", i + 1), end = e < 0 ? text.length : e + 1; out += text.slice(i, end); i = end; continue; }
      if (c === "#" && (i === 0 || /[\s;&|()<>]/.test(text[i - 1]))) { const e = text.indexOf("\n", i), end = e < 0 ? text.length : e; out += text.slice(i, end); i = end; continue; }
      if (c === '"') dq = true;
    } else if (c === "$" && text[i + 1] === "{" && !ndq) { db++; out += "${"; i += 2; continue; }
    else if (db > 0 && c === '"') ndq = !ndq;
    else if (db > 0 && c === "}" && !ndq) db--;
    else if (c === '"') dq = false;
    out += c; i++;
  }
  return out;
}
function mayDiffer(text) {
  if (!RE_MAY_DIFFER.test(text) && !(/\bcase\b/.test(text) && /\$\(|`|[<>]\(/.test(text))) return [];
  const runs = RE_RUNS_IN.test(text), second = runs ? partsOf(text, true) : [];
  runsText = text;
  runsSaid = second.runs === true;
  return [partsOf(text, false), second, runs && RE_DQ_RUN.test(text) && text.includes("'") ? partsOf(text, true, true) : []].filter((x) => x.length);
}
// Does Bash 5.3 run a command in the shell itself in the text — `${ cmd; }` / `${| cmd; }`, read as code? A folder it moves to, a name it sets (REPLY) last
// past it, which no reading follows (review 3's verdict: `echo x >> ${ cd .specs; echo roadmap.json; }`) — the approval guard asks (why "runsHere")
function bashRunsHere(text) {
  if (text !== runsText) { runsText = text; runsSaid = RE_RUNS_IN.test(text) && partsOf(text, true).runs === true; }
  return runsSaid;
}
// (runsIn: a `${ … }` with a blank or a `|` behind its brace runs what is in it, as from Bash 5.3 on; an older one has no such word. loose: such a `${ … }` in
// double quotes — Bash 5.3 reads the quotes in it in a way of its own, seen ending a `${x:-$'}'` at its `}`: each `'` in it is written `_`, so it ends nothing)
function partsOf(text, runsIn, loose) {
  const edits = [], parts = [], sums = new Map(), stack = [], ends = []; // edits: [place, length, what stands there]; ends: each open sum's last `)`
  let i = 0, from = 0, summed = 0, heres = [], runs = false;
  const past = (k) => { while (text[k] === "\\" && text[k + 1] === "\n") k += 2; return k; }; // (behind a line's continuation)
  const n = text.length;
  // What a `(` at `at` closes with, read as a sum: no comment in it, no here-document (a stretch is gone over once, however many open in it)
  const closes = (at) => {
    if (at >= summed) {
      const open = [];
      let k = at;
      for (; k < n; k++) {
        const c = text[k];
        if (c === "\\") k++;
        else if (c === "'" || c === "\"" || c === "`") { for (k++; k < n && text[k] !== c; k++) if (text[k] === "\\" && c !== "'") k++; }
        else if (c === "(") open.push(k);
        else if (c === ")") { if (!open.length) break; sums.set(open.pop(), k); if (!open.length) { k++; break; } }
      }
      summed = k;
    }
    return sums.get(at);
  };
  // (where the `(` at `at` closes, quotes gone over, without the sums' store: -1, nowhere)
  const parenEnd = (at) => {
    for (let k = at + 1, depth = 1; k < n; k++) {
      const c = text[k];
      if (c === "\\") k++;
      else if (c === "'" || c === "\"" || c === "`") { for (k++; k < n && text[k] !== c; k++) if (text[k] === "\\" && c !== "'") k++; }
      else if (c === "(") depth++;
      else if (c === ")" && --depth === 0) return k;
    }
    return -1;
  };
  // … the same for `$[ … ]`, Bash's older sum, with its `[` and `]`
  const shuts = new Map();
  let shut = 0;
  const closesB = (at) => {
    if (at >= shut) {
      const open = [];
      let k = at;
      for (; k < n; k++) {
        const c = text[k];
        if (c === "\\") k++;
        else if (c === "'" || c === "\"" || c === "`") { for (k++; k < n && text[k] !== c; k++) if (text[k] === "\\" && c !== "'") k++; }
        else if (c === "$" && text[k + 1] === "(") { const e = parenEnd(k + 1); if (e < 0) break; k = e; } // (review 4: a `]` in a `$( … )` in it closes nothing — Bash reads a command there)
        else if (c === "[") open.push(k);
        else if (c === "]") { if (!open.length) break; shuts.set(open.pop(), k); if (!open.length) { k++; break; } }
      }
      shut = k;
    }
    return shuts.get(at);
  };
  // (`#` and `<` — `>` too, in a sum — between s and e written as blanks, each place once: a sum in a sum lies within it)
  let blankedLt = 0, blankedGt = 0;
  const blank = (s, e, gt) => {
    for (let k = Math.max(s, blankedLt); k < e; k++) if (text[k] === "#" || text[k] === "<") edits.push([k, 1, " "]);
    blankedLt = Math.max(blankedLt, e);
    if (gt) { for (let k = Math.max(s, blankedGt); k < e; k++) if (text[k] === ">") edits.push([k, 1, " "]); blankedGt = Math.max(blankedGt, e); }
  };
  // (a sum is gone through, not over: what `$( )`, `${ cmd; }` or a quote in it holds runs — walk's "sum")
  const sum = (at) => { // at: the first of its two `(`
    const end = closes(at), inner = closes(at + 1);
    if (end === undefined || inner !== end - 1) return false;
    blank(at + 2, inner, true);
    stack.push("sum");
    ends.push(end);
    i = at + 2;
    return true;
  };
  const toLine = () => { while (i < n && text[i] !== "\n") i++; };
  // The bodies of the here-documents opened on the line that ends here
  const bodies = () => {
    i++;
    const all = heres;
    heres = [];
    for (const [word, tabs, plain] of all) {
      const body = i;
      let s = i;
      while (i < n) { s = i; toLine(); const line = text.slice(s, i); i++; if ((tabs ? line.replace(/^\t+/, "") : line) === word) break; s = i; }
      if (plain && /\$[({]|`/.test(text.slice(body, s))) { const was = stack.splice(0, stack.length, "body"), sumsWere = ends.splice(0), end = i; i = body; walk(Math.min(s, n)); i = end; stack.splice(0, stack.length, ...was); ends.splice(0, ends.length, ...sumsWere); }
    }
  };
  const here = () => { // at `<<`: its word
    const tabs = text[i + 2] === "-";
    i += tabs ? 3 : 2;
    while (text[i] === " " || text[i] === "\t") i++;
    let w = "";
    const at = i;
    while (i < n && !/[ \t\n;|&<>()]/.test(text[i])) {
      const c = text[i++];
      if (c === "'" || c === "\"") { const e = text.indexOf(c, i); w += text.slice(i, e < 0 ? n : e); i = e < 0 ? n : e + 1; } else if (c === "\\") w += text[i++] || ""; else w += c;
    }
    heres.push([w, tabs, !/['"\\]/.test(text.slice(at, i))]);
  };
  const single = () => { const e = text.indexOf("'", i + 1); i = e < 0 ? n : e + 1; };
  const escaped = (c) => { for (i++; i < n && text[i] !== c; i++) if (text[i] === "\\") i++; i++; }; // `$'…'`
  // What stands at i and is read alike wherever it is: → true, and i is behind it
  const common = (quoted) => {
    const c = text[i], d = text[i + 1];
    if (c === "\\") {
      const top = stack[stack.length - 1];
      // (`\`` in back-ticks: one inside them — written `$(` … `)`, which the lexer follows)
      if (d === "`" && (top === "`" || top === "\\`")) { edits.push([i, 2, top === "`" ? "$(" : ")"]); if (top === "`") stack.push("\\`"); else stack.pop(); }
      else if (d === "\r") edits.push([i, 2, "x"]);
      i += 2;
    }
    else if (c === "`") { if (stack[stack.length - 1] === "`") stack.pop(); else stack.push("`"); i++; }
    else if (c === "$" && d === "(") {
      const two = text[i + 2] === "(";
      if (two && sum(i + 1)) return true;
      // (`$((` and no sum: a text Bash reads up to its `)`, and runs later — no here-document goes past it, no comment)
      const end = two ? closes(i + 1) : undefined;
      if (end !== undefined) blank(i + 2, end, false);
      i += 2;
      stack.push("(");
    }
    // (`$[ … ]`: Bash's older sum — no comment in it, no here-document, no redirection; what `$( )` in it holds runs)
    else if (c === "$" && d === "[") {
      const end = closesB(i + 1);
      if (end !== undefined) { blank(i + 2, end, true); stack.push("sum"); ends.push(end); }
      i += 2;
    }
    else if (c === "$" && d === "$") { if (/[({]/.test(text[i + 2])) edits.push([i, 2, "x"]); i += 2; }
    else if (runsIn && c === "$" && text[past(i + 1)] === "{" && /[\s|]/.test(text[past(past(i + 1) + 1)] || "")) {
      const b = past(i + 1), after = past(b + 1), by = (text[after] === "|" ? after + 1 : b + 1) - (i + 1);
      edits.push([i + 1, by, "("]); i += by + 1; stack.push(quoted ? "run\"" : "run"); runs = true;
    }
    else if (c === "$" && d === "{") { i += 2; stack.push(quoted ? "\"{" : "{"); }
    else if (c === "$" && d === "'" && !quoted) { i++; escaped("'"); }
    else return false;
    return true;
  };
  const start = () => { let k = i - 1; while (k >= 0 && (text[k] === " " || text[k] === "\t")) k--; return k < from || /[\n;&|(){}`!]/.test(text[k]) || /(?:^|[ \t\n;&|(])(?:if|then|elif|else|while|until|do|time)$/.test(text.slice(Math.max(0, k - 6), k + 1)); };
  const word = (w) => text.startsWith(w, i) && !/[\w-]/.test(text[i + w.length] || "") && start();
  const inSub = () => stack.some((s) => s === "(" || s === "`" || s === "\\`" || s === "run" || s === "run\"");
  const named = () => { let k = i; while (k > from && /\w/.test(text[k - 1])) k--; if (k === i || /\d/.test(text[k])) return false; const was = i; i = k; const is = start(); i = was; return is; };
  function walk(end) { while (i < end) {
    if (stack.length > DEPTH) return false;
    const top = stack[stack.length - 1], c = text[i], quoted = top === "\"" || top === "body" || top === "\"$";
    if (loose && (c === "'" || (c === "$" && text[i + 1] === "'")) && stack.includes("run\"")) { const at = c === "'" ? i : i + 1; edits.push([at, 1, "_"]); i = at + 1; continue; }
    if (top === "sum" && i >= ends[ends.length - 1]) { stack.pop(); i = Math.max(i, ends.pop() + 1); continue; }
    // (a quote in `${ … }`, double-quoted or not, holds a `}` and a `"` from Bash, not from the lexer: written as `_`s)
    if ((top === "{" || top === "\"{") && (c === "'" || (c === "$" && text[i + 1] === "'"))) { const s = i; if (c === "'") single(); else { i++; if (top === "{") escaped("'"); else single(); } for (let k = s; k < Math.min(i, n); k++) edits.push([k, 1, "_"]); continue; }
    if (common(quoted || top === "\"{")) continue;
    if (quoted) { if (c === "\"" && top !== "body") { if (top === "\"$") edits.push([i, 1, "_"]); stack.pop(); } else if (top === "\"$" && /[{}']/.test(c)) edits.push([i, 1, "_"]); i++; continue; }
    // (a double-quoted part in `${ … }`: its quotes and the braces and `'` in it written as `_`s — the lexer ends the `${` where Bash does; what `$( )` holds stays)
    if (c === "\"") { if (top === "{" || top === "\"{") { edits.push([i, 1, "_"]); stack.push("\"$"); } else stack.push("\""); i++; continue; }
    if (top === "sum") { if (c === "'") single(); else i++; continue; }
    // (in `${ … }`: a quote holds what is in it, the `}` too; `<(` and `>(` run what is in them — written `$(`, which the lexer follows there —; a plain `{` closes nothing)
    if (top === "{" || top === "\"{") { if (c === "<" || c === ">") { if (text[i + 1] === "(") { edits.push([i, 1, " $"]); stack.push("("); i += 2; continue; } } else if (c === "}") stack.pop(); else if (c === "{") edits.push([i, 1, ""]); i++; continue; }
    if (c === "'") { single(); continue; }
    if (/[^\S \t\n]/.test(c) && text[i + 1] !== "\n") { edits.push([i, 1, "x"]); i++; continue; } // (a blank of another kind is a letter to Bash: it ends no word, and no comment starts behind it)
    if (top === "[") { if (c === "]") stack.pop(); else if (c === "[") stack.push("["); else if (/[\s#<>;&|()]/.test(c)) edits.push([i, 1, "_"]); i++; continue; }
    if (c === "[" && named()) { stack.push("["); i++; continue; } // (an element's place, up to its `]`: one word, whatever stands in it)
    if (c === "#" && (i === from || /[ \t\n;|&()<>]/.test(text[i - 1]))) { toLine(); continue; }
    if (c === "\n" && top !== "=(") { bodies(); continue; }
    // (a `case` in a substitution: a pattern's `)` closes no `$(` — written `;`, the pattern blanks, so that the lexer reads what follows as the commands it is)
    if (top === "case:h" && /[ \t\n]/.test(text[i - 1]) && text.startsWith("in", i) && !/[\w-]/.test(text[i + 2] || "")) { stack[stack.length - 1] = "case:p"; i += 2; continue; }
    if (top === "case:p") {
      if (/[\s;]/.test(text[i - 1]) && text.startsWith("esac", i) && !/[\w-]/.test(text[i + 4] || "")) { stack.pop(); i += 4; }
      else if ((c === "<" || c === ">") && text[i + 1] === "(") { stack.push("("); i += 2; } // (a `<(` in a pattern runs)
      else { if (inSub() && c !== "\n") edits.push([i, 1, c === ")" ? ";" : " "]); if (c === ")") stack[stack.length - 1] = "case:c"; i++; }
      continue;
    }
    if (top === "case:c" && c === ";" && /[;&]/.test(text[i + 1] || "")) { stack[stack.length - 1] = "case:p"; i += text[i + 1] === ";" && text[i + 2] === "&" ? 3 : 2; continue; }
    if (top === "case:c" && word("esac")) { stack.pop(); i += 4; continue; }
    if ((top === undefined || top === "(" || top === "`" || top === "\\`" || top === "run" || top === "run\"" || top === "case:c") && word("case")) { stack.push("case:h"); i += 4; continue; }
    if (top === "=(") { // (a list: words, each with what it runs; an operator is none of it: what was read so far is thrown away, and the next line is a text of its own)
      if (c === ")") { stack.pop(); i++; while (i < n && /[\w.\/:%+,=@-]/.test(text[i])) edits.push([i++, 1, ""]); } else if ((c === "<" || c === ">") && text[i + 1] === "(") { i += 2; stack.push("("); } else if (/[<>&|;(]/.test(c)) { toLine(); i++; parts.push([from, i]); from = i; stack.length = 0; ends.length = 0; heres = []; } else i++;
      continue;
    }
    if (c === "<" && text[i + 1] === "<") { if (text[i + 2] === "<") i += 3; else here(); continue; }
    if (c === "(") {
      if (/[\w\]]\+?=$/.test(text.slice(Math.max(0, i - 3), i))) { stack.push("=("); i++; } else if (!(text[i + 1] === "(" && start() && sum(i))) { stack.push("("); i++; }
      continue;
    }
    if (c === ")" && top === "(") stack.pop();
    else if (c === "}" && (top === "run" || top === "run\"") && start()) { edits.push([i, 1, ")"]); stack.pop(); }
    // (a brace of a command in a substitution in a `${ … }`: the lexer counts it there — written as a blank)
    else if ((c === "{" || c === "}") && stack.some((s) => s === "{" || s === "\"{")) edits.push([i, 1, " "]);
    i++;
  } return true; }
  if (!walk(n)) return Object.assign([], { runs });
  parts.push([from, n]);
  if (parts.length === 1 && !edits.length) return Object.assign([], { runs });
  const out = [];
  edits.sort((x, y) => x[0] - y[0]);
  let e = 0;
  for (const [s, end] of parts) {
    let t = "", at = s, any = false;
    for (; e < edits.length && edits[e][0] < end; e++) { if (edits[e][0] < at) continue; t += text.slice(at, edits[e][0]) + edits[e][2]; at = edits[e][0] + edits[e][1]; any = true; }
    if (any || parts.length > 1) out.push(t + text.slice(at, end)); // (every part, the first too: a `cd` in it leaves the next one there)
  }
  out.runs = runs;
  return out;
}

module.exports = { bashPlain, bashRunsHere, __link };
