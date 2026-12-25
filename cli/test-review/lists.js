"use strict";

/**
 * From verdicts to the lists of the test review: what may go, what may be merged, what must be strengthened, what only a reader can
 * judge — and what was not judged, with its reason. Every entry of `remove` and `merge` is a CANDIDATE: a person says yes, one by one.
 *   remove      silent    it runs the code and stays green however that breaks, and another test does notice
 *   merge       repeated  another test noticed everything this one did, numbers and comparisons too, and the two are written the same but
 *                         for their values (never two rows of one table)
 *   near        repeated  … and they are written differently: each asks something of its own (the day the clocks change, markup taken out).
 *                         Counted, never proposed
 *   strengthen  silent    green with everything it runs broken, and no other test notices either — or its name says it protects
 *                         something (money, security, data, a past bug)
 *               absent    … or it only asks that something is not there: code that gives nothing passes too
 *               loop      … or it asks inside a loop: over an empty list it asks nothing
 *               bare      … or it asks nothing at all: it sees a crash, and only that
 *               function  no test that runs it notices when it does nothing
 *   look        text      it runs none of the project's functions: it reads files as text (a source, a configuration, a translation)
 *               constant  … it compares values the code declares
 *               own       … it loads nothing of the project: it tests its own data and doubles
 *               shared    … it runs only what every test runs, of its file or of all (a hook that clears a cache): what it checks is something else
 *               Some guard what no function does (every text translated, an installer's options), some only that words did not change
 *   unknown     outside (refused by the fence) · setup (the code runs before the test) · marked (red in the marked copy: it needs
 *               another test file to run first, or the marks change what it reads) · rough (red with everything broken at once, and one
 *               thing at a time not tried enough) · few (too little of it could be tried) · together (it runs at the same time as others) ·
 *               unread (code the marks could not read may be what it checks) · unfound (its place in the file is not known) ·
 *               lost (no result in the marked run)
 * "May go" is the one list a person deletes from: whatever leaves a doubt — a setup, a function with no other answer, a file that was
 * not read, a name two tests have — takes a test out of it.
 * `protects` on an entry: what its name, or the commit that wrote it, says it is there for.
 */

const fs = require("fs");
const path = require("path");
const { isBuiltin } = require("module");
const { gitRun } = require("../git.js");
const { splitKey } = require("./runners.js");

const WORDS = { // English, Portuguese, Spanish; without accents, at the start of a word
  money: "pay|paid|pric|refund|invoic|billing|charge|checkout|vat|tax|discount|coupon|commission|salar|currenc|money|balance|cost|fees?(?![a-z])|cents?(?![a-z])|centim|card number|credit card|total|amount|iban|valor|importe|preco|pagament|pagar|pago|fatur|factur|reembols|comiss|comision|descont|descuent|cupao|cupon|impost|impuest|iva|irs|saldo|dinheir|dinero|moeda|moneda|custo|coste|margem|margen|euro|honorari|propina|cartao|cartoes|tarjeta",
  security: "auth|login|logout|password|passwd|token|permission|forbid|admin|guest|owner|role|403|401|mask|hidden|never show|not shown|denied|access|leak|expos|sensitiv|private|acesso|acceso|negad|denegad|so o dono|so a dona|dueno|duena|escondid|ocult|privad|convidad|invitad|csrf|xss|inject|sanitiz|escap|secret|signatur|capabilit|nonce|privacy|gdpr|encrypt|decrypt|traversal|segur|permiss|permis|proibid|prohibid|palavra passe|contrasen|sessao|sesion|rgpd|cifr|assinatura|privacidad",
  data: "migrat|backup|restor|delet|eras|transaction|duplicat|idempot|integrit|rollback|race|concurren|lose|loses|lost|saved|overwrit|migrac|perde|perdid|pierd|guardad|gravad|sobrepo|sobrescr|copia de segur|restaur|apag|elimin|borr|transac|duplic|integridad|concorren",
  bug: "regress|bug|hotfix|fix|issue|incident|crash|corrig|correc|arregl|erro antig|no longer|deixa de|deixou de|ja nao|ya no",
};
const RE_WORDS = Object.fromEntries(Object.entries(WORDS).map(([k, w]) => [k, new RegExp("(?<![a-z])(?:" + w + ")")]));
const RE_NUMBER = /(?:^|[^\w&])(?:#|gh-)\d{2,}\b/i; // the number of a report
const RE_FIX = /^(?:fix|hotfix)\b|\b(?:bug|regression|hotfix)\b|^(?:corrige|correc|corrig|arregla)/i;
const RE_READS = /\breadFile(?:Sync)?\s*\(|\bfile_get_contents\s*\(|\bfile\s*\(|\binclude_str!|\bread_to_string\s*\(|\?raw["']|\bglob(?:Sync)?\s*\(/;
const RE_TEST_STARTS = /^\s*(?:(?:it|test|describe|context|specify)\b[\w.]*\s*[(`]|(?:(?:public|final|async|static)\s+)*(?:function|fn)\s+\w)/;
const RE_LOOP = /\bforeach\s*\(|\bfor\s*\(|\bfor\s+\w+\s+in\b|\.(?:forEach|every)\s*\(|(?<!\b(?:it|test|describe)(?:\.\w+)*)\.each\s*\(/; // (it.each is a table, not a loop)
const NOTHING = "(?:\\[\\s*\\]|\\{\\s*\\}|\"\"|''|null|undefined|false|0|None|vec!\\[\\])";
const RE_ABSENT = new RegExp(["\\bassert(?:\\w*Not[A-Z]\\w*|Null|Empty|False)\\s*\\(", "\\bassert(?:Same|Equals)\\s*\\(\\s*" + NOTHING + "\\s*,", "\\bassertCount\\s*\\(\\s*0\\b", "\\.\\s*not\\s*\\.",
  "\\bto(?:BeNull|BeUndefined|BeFalsy)\\s*\\(", "\\bto(?:HaveLength|HaveBeenCalledTimes)\\s*\\(\\s*0\\b", "\\bto(?:Be|Equal|StrictEqual)\\s*\\(\\s*" + NOTHING + "\\s*,?\\s*\\)",
  "\\bassert(?:_eq!|\\.\\w+)\\s*\\([\\s\\S]*,\\s*" + NOTHING + "\\s*,?\\s*\\)", "\\bassert(?:!|\\.ok)?\\s*\\(\\s*!", "\\.is_(?:none|empty)\\(\\)"].join("|"));
const RE_ASKS = /\bassert\w*(?:\.\w+)*!?\s*\(|\bexpect(?:\.\w+)*\s*\(/g;
const RE_PROGRAM = /\bCARGO_BIN_EXE_|\bcargo_bin\b|\bCommand\s*::\s*new\b/; // a test beside the crate (tests/), not in it: no mark says what the program it starts did
const RE_TOGETHER = /^\s*(?:it|test)\.(?:\w+\.)*concurrent\b/;
const RE_HOOKS = /\b(?:before|after)(?:Each|All)\s*\(|\bfunction\s+(?:setUp|tearDown)|#\[(?:Before|After)\b/;
const TEST_LINES = 80; // of a test, read to say why it is silent, or whether it is another one with other values
const RE_VALUES = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|(?<![\w$])(?:-?\d[\d._]*n?|null|undefined|true|false)(?![\w$])/g;
const ownName = (name) => name.replace(/(::\w+)(?:#| with data set ).*$/, "$1"); // PHPUnit: without the row of its table
const plainWords = (s) => s.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_\-./\\:#]+/g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// A title as it is written → whether it ends the full name: %s, $x and ${x} stand for anything (the row of a table).
const RE_HOLE = /%[sdifjoOpc#$]|\$\{[^}]*\}|\$[A-Za-z_][\w.]*/;
function ends(name, title) {
  if (!RE_HOLE.test(title)) return name.endsWith(title);
  const parts = title.split(new RegExp(RE_HOLE, "g")).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return parts.join("").length > 2 && new RegExp("(?:^| )" + parts.join("[\\s\\S]*?") + "$").test(name);
}
const RE_TITLE = /(["'`])((?:\\.|(?!\1).)+?)\1/g;
const indent = (l) => /^\s*/.exec(l)[0].length;
// The titles of the groups a line is in, the outer first: each line above it that is further left and opens one.
function groupsOf(lines, i) {
  const out = [];
  for (let k = i, at = indent(lines[i]); k-- > 0 && at > 0;) {
    if (!lines[k].trim() || indent(lines[k]) >= at) continue;
    at = indent(lines[k]);
    const m = /\b(?:describe|context|suite)\b[^"'`]*(["'`])((?:\\.|(?!\1).)+?)\1/.exec(lines[k]);
    if (m) out.unshift(m[2]);
  }
  return out;
}
// Where a test is written: its function, or the line whose text ends its full name (it("…"), test('…')), the longest. Of several, the one
// whose groups make the whole name; 0 when none does, or two: a wrong line is worse than none.
function lineOf(lines, name) {
  const fn = /(?:^|::)(\w+)(?: with data set .*)?$/.exec(name);
  if (fn) {
    const re = new RegExp("\\b(?:function|fn)\\s+" + fn[1] + "\\b"), all = lines.flatMap((l, i) => (re.test(l) ? [i + 1] : []));
    if (all.length) return all.length === 1 ? all[0] : 0;
  }
  let best = [], size = 0;
  lines.forEach((l, i) => {
    for (const m of l.matchAll(RE_TITLE)) {
      const s = m[2].replace(/\\(.)/g, "$1");
      if (s.length < size || !ends(name, s) || /\b(?:describe|context|suite)\b/.test(l.slice(0, m.index))) continue;
      if (s.length > size) { best = []; size = s.length; }
      if (best[best.length - 1] !== i + 1) best.push(i + 1);
    }
  });
  if (best.length > 1) best = best.filter((n) => { const g = groupsOf(lines, n - 1).join(" "); return g ? name.startsWith(g + " ") && name.length <= g.length + 1 + size + (RE_HOLE.test(lines[n - 1]) ? 1e6 : 0) : name.length === size; });
  return best.length === 1 ? best[0] : 0;
}
// A test's lines, from where it is written to its last bracket (or to the next test, where the brackets do not close).
function bodyOf(lines, line) {
  if (!line) return [];
  let end = line, depth = 0, block = !/\b(?:function|fn)\s+\w/.test(lines[line - 1] || "");
  while (end < lines.length && end < line + TEST_LINES && !RE_TEST_STARTS.test(lines[end])) end++;
  for (let i = line - 1; i < end; i++) {
    for (const c of lines[i].replace(RE_VALUES, "")) if ("([{".includes(c)) { depth++; if (c === "{") block = true; } else if (")]}".includes(c)) depth--;
    if (block && depth <= 0) return lines.slice(line - 1, i + 1);
  }
  return lines.slice(line - 1, end);
}
// A test without its name, its comments and its values: two that read the same here are one table with two rows.
const shapeOf = (lines, line) => bodyOf(lines, line).join("\n").replace(RE_VALUES, (v) => (/^\/[/*]/.test(v) ? "" : v[0] === "`" ? "0" + (v.match(/\$\{[^}]*\}/g) || []).join("") : "0"))
  .replace(/\b(function|fn)\s+\w+/, "$1").replace(/^\s*(?:it|test)\b[\w.]*/, "it").replace(/\s+/g, "").replace(/,(?=[)\]}])/g, "");
// Written the same under two set-ups — a clock set in each group's hook — is two tests. JavaScript's groups; a PHP class has one set-up.
const RE_GROUP = /^\s*(?:describe|context|suite|(?:before|after)(?:Each|All))\b/, RE_OWN_HOOK = /^\s+(?:before|after)(?:Each|All)\s*\(/;
function sameSetUp(a, i, b, j) {
  if (a !== b) return ![...a, ...b].some((l) => RE_GROUP.test(l) && /Each|All/.test(l));
  return !a.some((l) => RE_OWN_HOOK.test(l)) || !a.slice(Math.min(i, j), Math.max(i, j)).some((l) => RE_GROUP.test(l));
}
const alike = (a, i, b, j) => i > 0 && j > 0 && shapeOf(a, i) === shapeOf(b, j);
// Why a test that notices nothing may still have a point → "bare" (it asks nothing) | "loop" | "absent" | "silent": none was found.
function pointOf(lines, line) {
  const body = bodyOf(lines, line).join("\n").replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ""), asks = [...body.matchAll(RE_ASKS)].map((m) => m.index), loop = body.search(RE_LOOP);
  if (!asks.length) return "bare";
  if (loop >= 0 && loop < asks[0]) return "loop";
  return asks.every((at, i) => RE_ABSENT.test(body.slice(at, asks[i + 1]))) ? "absent" : "silent"; // each question, to where the next begins
}
// The commit that wrote each line → [subject], or [] (no git, a new file).
function subjects(src, file) {
  const r = gitRun(["blame", "--porcelain", "--", file], { cwd: src });
  if (!r.ok) return [];
  const said = new Map(), out = [];
  let sha = "", n = 0;
  for (const l of r.stdout.split("\n")) {
    const h = /^([0-9a-f]{40,64}) \d+ (\d+)/.exec(l);
    if (h) { sha = h[1]; n = Number(h[2]); } else if (l.startsWith("summary ")) said.set(sha, l.slice(8));
    else if (l[0] === "\t") out[n] = sha;
  }
  return out.map((s) => said.get(s) || "");
}

// PHP: a constant (not one of PHP's own), a static or another object's property; Rust: a CONSTANT, a field.
const RE_VALUE_READ = /::\$?[A-Z][A-Z0-9_]*\b(?!\s*[(:])|::\$\w+|(?<!\$this)->\s*\w+\b(?!\s*\()|(?<![\w$'])(?!(?:PHP|JSON|SORT|ENT|LOCK|FILE|PREG|STR|ARRAY|COUNT|DATE|E|LC|M)_|(?:DIRECTORY|PATH)_SEPARATOR\b)[A-Z][A-Z0-9_]{2,}\b(?!\s*[!(:])|(?<=[\w)\]?])\.\s*[a-z_]\w*\b(?!\s*(?:\(|::|!))/;
const RE_IMPORTS = /\bimport\s+(type\s+)?([^;"'()]*?)\s+from\s*["']([^"']+)["']|\b(?:const|let|var)\s+([^=;]+?)\s*=\s*\(?(?:await\s+import|require|(?:await\s+)?(?:jest|vi)\.(?:requireActual|importActual)(?:<[^>]*>)?)\s*\(\s*["']([^"']+)["']/g;
// Is what a JavaScript test file imports from the project all functions and classes the marks know, and never a member that is no call?
function importsValue(text, known, own) {
  for (const m of text.matchAll(RE_IMPORTS)) {
    const from = m[3] || m[5], names = (m[2] || m[4] || "").trim();
    if (m[1] || /\.(?:css|scss|svg|png)$/.test(from) || !own(from)) continue;
    if (/\.(?:svelte|vue)$/.test(from) && /^\w+$/.test(names)) continue; // a component: its script and its conditions are marked
    const braces = /\{([\s\S]*)\}/.exec(names), out = names.replace(/\{[\s\S]*\}/, "").split(",").map((s) => s.trim()).filter(Boolean);
    const l = [...out.map((s) => [s, s]), ...(braces ? braces[1].split(",") : []).map((s) => s.trim()).filter((s) => s && !/^type\s/.test(s)).map((s) => { const [a, b] = s.split(/\s+as\s+|\s*:\s*/); return [a, b || a]; })];
    for (const [name, as] of l) if (!known.has(name) || new RegExp("(?<![\\w$.])" + as.replace(/\W/g, "\\$&") + "\\s*\\.\\s*\\w+\\b(?!\\s*[(`<])").test(text)) return true;
  }
  return false;
}
// A test file that names something of the project: a JavaScript module, a crate (or the file it sits in), a PHP class.
const RE_LOADS = /\bfrom\s+["'][.@~$]|\brequire\(\s*["']\.|^\s*(?:pub\s+)?use\s+(?!(?:std|core|alloc)\b|PHPUnit\b|function\b)\w+(?:::|\\)/m;
// A module's name → is it the project's own? A package installed beside it is not; one that can't be found may be.
function ownPackage(src, folder, from) {
  if (/^[.~#$]|^@\/|^\//.test(from)) return true;
  const name = from.replace(/^node:/, "").split("/").slice(0, from[0] === "@" ? 2 : 1).join("/");
  if (isBuiltin(name)) return false;
  for (let d = path.join(src, folder); ; d = path.dirname(d)) {
    try { return !fs.realpathSync(path.join(d, "node_modules", name)).split(path.sep).includes("node_modules"); } catch { /* a folder up */ }
    if (d === src || d === path.dirname(d)) return true;
  }
}
const memo = (fn) => { const m = new Map(); return (k) => { if (!m.has(k)) m.set(k, fn(k)); return m.get(k); }; };

function listsOf(f) {
  const { review, places, fileOf } = f;
  const texts = new Map(); // a test file → its lines, and who wrote them
  const text = (file) => {
    if (!texts.has(file)) { let s = ""; try { s = fs.readFileSync(path.join(f.src, f.folder, file), "utf8"); } catch { /* a program's own tests: its crate's files */ } texts.set(file, { all: s, lines: s.split("\n"), who: null }); }
    return texts.get(file);
  };
  // what every test of a file runs, two or more: its hooks, not what one of them is about
  const byFile = new Map();
  for (const t of f.covers.keys()) { const k = splitKey(t)[0]; if (!byFile.has(k)) byFile.set(k, []); byFile.get(k).push(t); }
  const onlyShared = (t) => {
    const all = byFile.get(splitKey(t)[0]).filter((u) => f.covers.get(u).size);
    return all.length > 1 ? [...f.covers.get(t)].every((id) => f.places.get(id).kind === "file" || all.every((u) => f.covers.get(u).has(id))) : RE_HOOKS.test(text(fileOf(t)).all);
  };
  // Does a test ask about something that is in no function — a table, a constant, a field's first value? No function broken says a thing of it.
  const known = new Set();
  for (const p of places.values()) if (p.kind !== "file" && p.name) for (const s of p.name.split(/[.:]+/)) known.add(s);
  const others = memo((name) => ownPackage(f.src, f.folder, name)), values = memo((file) => importsValue(text(file).all, known, others));
  const asksValues = (t) => (/\.(?:php|rs)$/.test(fileOf(t)) ? RE_VALUE_READ.test(bodyOf(text(fileOf(t)).lines, lineOf(text(fileOf(t)).lines, ownName(splitKey(t)[1]))).join("\n").replace(RE_VALUES, "0")) : values(fileOf(t)));
  const ownLine = (t) => { const x = text(fileOf(t)); return x.lines[lineOf(x.lines, ownName(splitKey(t)[1])) - 1] || ""; };
  const at = (id) => { const p = places.get(id); return { file: p.file, line: p.line, name: p.name, kind: p.kind }; };
  const entry = (t, why, more) => {
    const file = fileOf(t), name = splitKey(t)[1], x = text(file), line = lineOf(x.lines, name) || null;
    return { file, line, name, why, ...more };
  };
  const protects = (e) => {
    const said = plainWords(e.name + " " + e.file), out = Object.keys(RE_WORDS).filter((k) => RE_WORDS[k].test(said));
    if (!out.includes("bug") && RE_NUMBER.test(e.name)) out.push("bug");
    if (!out.includes("bug") && e.line) {
      const x = text(e.file);
      x.who = x.who || subjects(path.join(f.src, f.folder), e.file);
      if (RE_FIX.test(x.who[e.line] || "")) out.push("bug");
    }
    return out;
  };

  const remove = [], merge = [], near = [], strengthen = [], look = [], unknown = {};
  const count = { keeps: 0, notices: 0, repeated: 0, silent: 0, "no-code": 0, "not-judged": 0 };
  const unsure = (why, t, what) => { (unknown[why] = unknown[why] || []).push({ file: fileOf(t), name: splitKey(t)[1], ...(what ? { what } : {}) }); };
  for (const t of f.green) {
    if (f.fenced.has(t)) { const what = f.fenced.get(t); if (what === "concurrent") unsure("together", t); else unsure("outside", t, what); continue; }
    if (f.status.get(t) === undefined) { unsure("lost", t); continue; }
    if (f.status.get(t) !== "passed") {
      if (f.again.get(t) !== "passed" && RE_READS.test(text(fileOf(t)).all)) look.push(entry(t, "text"));
      else unsure("marked", t);
      continue;
    }
    if (RE_TOGETHER.test(ownLine(t))) { unsure("together", t); continue; } // (Jest: nothing says whose code ran)
    const v = review.verdict(t);
    count[v.verdict]++;
    if (/\.rs$/.test(fileOf(t)) && !/(?:^|\/)src\//.test(fileOf(t)) && !/^(?:keeps|notices)$/.test(v.verdict) && RE_PROGRAM.test(text(fileOf(t)).all)) unsure("outside", t, "starts a program of its own");
    else if (v.verdict === "not-judged") unsure(v.stopped ? "outside" : v.rough ? "rough" : "few", t);
    else if (v.verdict === "no-code") {
      if (f.setup.has(splitKey(t)[0])) { unsure("setup", t); continue; }
      const loads = [...f.covers.get(t)].length > 0 || RE_LOADS.test(text(fileOf(t)).all);
      look.push(entry(t, RE_READS.test(text(fileOf(t)).all) ? "text" : f.common.has(t) ? "shared" : loads ? "constant" : "own"));
    } else if (v.verdict === "silent") {
      const x = text(fileOf(t)), line = lineOf(x.lines, ownName(splitKey(t)[1])), why = pointOf(x.lines, line), all = x.all;
      if (f.setup.has(splitKey(t)[0])) { unsure("setup", t); continue; }
      if (!line) { unsure("unfound", t); continue; }
      if (onlyShared(t)) { look.push(entry(t, RE_READS.test(all) ? "text" : "shared")); continue; }
      if (why === "silent" && (v.seen || f.unread.length)) { unsure(v.seen ? "few" : "unread", t); continue; }
      const e = entry(t, why, { tried: v.tried, runs: v.runs, broke: [...review.green.get(t)].map(at) });
      if (v.missed.length || e.why !== "silent") strengthen.push({ ...e, ...(v.missed.length ? { missed: v.missed.map(at) } : {}) });
      else if (asksValues(t)) look.push(entry(t, "constant"));
      else remove.push(e);
    } else if (v.verdict === "repeated") {
      const e = entry(t, "repeated", { noticed: v.noticed, by: { file: fileOf(v.by), name: splitKey(v.by)[1] }, key: t, twin: v.by });
      const its = text(e.by.file).lines, there = lineOf(its, e.by.name);
      if (e.by.file === e.file && (ownName(e.by.name) === ownName(e.name) || there === (e.line || 0))) continue; // two rows of one table
      (alike(text(e.file).lines, e.line || 0, its, there) && sameSetUp(text(e.file).lines, e.line, its, there) ? merge : near).push(e);
    }
  }
  // Two tests that repeat each other are one merge.
  const pairs = new Set();
  const once = (l) => l.filter((e) => !pairs.has(e.twin + "\n" + e.key) && pairs.add(e.key + "\n" + e.twin)).map(({ key, twin, ...e }) => e);
  const merged = once(merge), apart = once(near);
  for (const e of [...remove, ...merged, ...strengthen, ...look]) { const p = protects(e); if (p.length) e.protects = p; }
  // A test that says it protects something and notices nothing is not useless: it is broken.
  const kept = remove.filter((e) => e.protects);
  const functions = review.missed().map((p) => ({ file: p.file, line: p.line, name: p.name, kind: p.kind, tests: p.tests.length, by: { file: fileOf(p.tests[0]), name: splitKey(p.tests[0])[1] } }));
  return { verdicts: count, remove: remove.filter((e) => !kept.includes(e)), merge: merged, near: apart, strengthen: [...strengthen, ...kept], functions, look, unknown };
}

module.exports = { listsOf, lineOf, pointOf, alike, sameSetUp, importsValue, RE_VALUE_READ, plainWords, RE_WORDS };
