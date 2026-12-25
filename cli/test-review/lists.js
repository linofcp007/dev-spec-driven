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
 *               function  no test that runs it notices when it does nothing
 *   look        text      it runs none of the project's functions: it reads files as text (a source, a configuration, a translation)
 *               constant  … it compares values the code declares
 *               own       … it loads nothing of the project: it tests its own data and doubles
 *               Some guard what no function does (every text translated, an installer's options), some only that words did not change
 *   unknown     outside (refused by the fence) · setup (the code runs before the test) · marked (red in the marked copy: it needs
 *               another test file to run first, or the marks change what it reads) ·
 *               few (too little of it was tried) · lost (no result in the marked run)
 * `protects` on an entry: what its name, or the commit that wrote it, says it is there for.
 */

const fs = require("fs");
const path = require("path");
const { gitRun } = require("../git.js");
const { splitKey } = require("./runners.js");

const WORDS = { // English, Portuguese, Spanish; without accents, at the start of a word
  money: "pay|paid|pric|refund|invoic|billing|charge|checkout|vat|tax|discount|coupon|commission|salar|currenc|money|balance|cost|preco|pagament|pagar|pago|fatur|factur|reembols|comiss|comision|descont|descuent|cupao|cupon|impost|impuest|iva|irs|saldo|dinheir|dinero|moeda|moneda|custo|coste|margem|margen|euro",
  security: "auth|login|logout|password|passwd|token|permission|forbid|csrf|xss|inject|sanitiz|escap|secret|signatur|capabilit|nonce|privacy|gdpr|encrypt|decrypt|traversal|segur|permiss|permis|proibid|prohibid|palavra passe|contrasen|sessao|sesion|rgpd|cifr|assinatura|privacidad",
  data: "migrat|backup|restor|delet|eras|transaction|duplicat|idempot|integrit|rollback|race|concurren|migrac|copia de segur|restaur|apag|elimin|borr|transac|duplic|integridad|concorren",
  bug: "regress|bug|hotfix|fix|issue|incident|corrig|correc|arregl|erro antig",
};
const RE_WORDS = Object.fromEntries(Object.entries(WORDS).map(([k, w]) => [k, new RegExp("(?<![a-z])(?:" + w + ")")]));
const RE_FIX = /^(?:fix|hotfix)\b|\b(?:bug|regression|hotfix)\b|^(?:corrige|correc|corrig|arregla)/i;
const RE_READS = /\breadFile(?:Sync)?\s*\(|\bfile_get_contents\s*\(|\bfile\s*\(|\binclude_str!|\bread_to_string\s*\(|\?raw["']|\bglob(?:Sync)?\s*\(/;
const RE_TEST_STARTS = /^\s*(?:(?:it|test|describe|context|specify)\b[\w.]*\s*[(`]|(?:(?:public|final|async|static)\s+)*(?:function|fn)\s+\w)/;
const RE_LOOP = /\bforeach\s*\(|\bfor\s*\(|\bfor\s+\w+\s+in\b|\.(?:forEach|every|each)\s*\(/;
const RE_ABSENT = /\bassert(?:\w*Not[A-Z]\w*|Null|Empty|False)\s*\(|\bassert(?:Same|Equals)\s*\(\s*(?:\[\s*\]|''|""|null|false|0)\s*,|\bassertCount\s*\(\s*0\b|\.not\s*\.|\bto(?:BeNull|BeUndefined|BeFalsy)\s*\(|\btoHaveLength\s*\(\s*0\b|\bto(?:Be|Equal|StrictEqual)\s*\(\s*(?:\[\s*\]|\{\s*\}|""|''|null|undefined|false|0)\s*\)|\bassert!\s*\(\s*!|\.is_(?:none|empty)\(\)/;
const RE_ASKS = /\bassert\w*!?\s*\(|\bexpect\s*\(/;
const TEST_LINES = 80; // of a test, read to say why it is silent, or whether it is another one with other values
const RE_VALUES = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|(?<![\w$])(?:-?\d[\d._]*n?|null|undefined|true|false)(?![\w$])/g;
const ownName = (name) => name.replace(/(::\w+)(?:#| with data set ).*$/, "$1"); // PHPUnit: without the row of its table
const plainWords = (s) => s.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_\-./\\:#]+/g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Where a test is written: the longest text of a line that ends its full name (it("…"), test('…')), or its function.
function lineOf(lines, name) {
  const fn = /(?:^|::)(\w+)(?: with data set .*)?$/.exec(name);
  let best = 0, size = 0;
  lines.forEach((l, i) => {
    if (fn && new RegExp("\\b(?:function|fn)\\s+" + fn[1] + "\\b").test(l)) { best = i + 1; size = Infinity; }
    for (const m of l.matchAll(/(["'`])((?:\\.|(?!\1).){3,}?)\1/g)) if (m[2].length > size && name.endsWith(m[2])) { best = i + 1; size = m[2].length; }
  });
  return best;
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
const shapeOf = (lines, line) => bodyOf(lines, line).join("\n").replace(RE_VALUES, (v) => (/^\/[/*]/.test(v) ? "" : "0"))
  .replace(/\b(function|fn)\s+\w+/, "$1").replace(/^\s*(?:it|test)\b[\w.]*/, "it").replace(/\s+/g, "").replace(/,(?=[)\]}])/g, "");
const alike = (a, i, b, j) => i > 0 && j > 0 && shapeOf(a, i) === shapeOf(b, j);
// Why a test that notices nothing may still have a point → "loop" | "absent" | "silent": none was found.
function pointOf(lines, line) {
  const body = bodyOf(lines, line), asks = body.filter((l) => RE_ASKS.test(l)), loop = body.findIndex((l) => RE_LOOP.test(l));
  if (!line || !asks.length) return "silent";
  if (loop >= 0 && !body.slice(0, loop).some((l) => RE_ASKS.test(l))) return "loop";
  return asks.every((l) => RE_ABSENT.test(l)) ? "absent" : "silent";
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

function listsOf(f) {
  const { review, places, fileOf } = f;
  const texts = new Map(); // a test file → its lines, and who wrote them
  const text = (file) => {
    if (!texts.has(file)) { let s = ""; try { s = fs.readFileSync(path.join(f.src, f.folder, file), "utf8"); } catch { /* a program's own tests: its crate's files */ } texts.set(file, { all: s, lines: s.split("\n"), who: null }); }
    return texts.get(file);
  };
  const at = (id) => { const p = places.get(id); return { file: p.file, line: p.line, name: p.name, kind: p.kind }; };
  const entry = (t, why, more) => {
    const file = fileOf(t), name = splitKey(t)[1], x = text(file), line = lineOf(x.lines, name) || null;
    return { file, line, name, why, ...more };
  };
  const protects = (e) => {
    const said = plainWords(e.name + " " + e.file), out = Object.keys(RE_WORDS).filter((k) => RE_WORDS[k].test(said));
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
    if (f.fenced.has(t)) { unsure("outside", t, f.fenced.get(t)); continue; }
    if (f.status.get(t) === undefined) { unsure("lost", t); continue; }
    if (f.status.get(t) !== "passed") {
      if (f.again.get(t) !== "passed" && RE_READS.test(text(fileOf(t)).all)) look.push(entry(t, "text"));
      else unsure("marked", t);
      continue;
    }
    const v = review.verdict(t);
    count[v.verdict]++;
    if (v.verdict === "not-judged") unsure("few", t);
    else if (v.verdict === "no-code") {
      if (f.setup[splitKey(t)[0]]) { unsure("setup", t); continue; }
      const loads = [...f.covers.get(t)].length > 0 || /\bfrom\s+["'][.@~$]|\brequire\(\s*["']\./.test(text(fileOf(t)).all);
      look.push(entry(t, RE_READS.test(text(fileOf(t)).all) ? "text" : loads ? "constant" : "own"));
    } else if (v.verdict === "silent") {
      const x = text(fileOf(t)), e = entry(t, pointOf(x.lines, lineOf(x.lines, ownName(splitKey(t)[1]))), { tried: v.tried, runs: v.runs, broke: [...review.green.get(t)].map(at) });
      if (v.missed.length || e.why !== "silent") strengthen.push({ ...e, ...(v.missed.length ? { missed: v.missed.map(at) } : {}) });
      else remove.push(e);
    } else if (v.verdict === "repeated") {
      const e = entry(t, "repeated", { noticed: v.noticed, by: { file: fileOf(v.by), name: splitKey(v.by)[1] }, key: t, twin: v.by });
      const its = text(e.by.file).lines, there = lineOf(its, e.by.name);
      if (e.by.file === e.file && (ownName(e.by.name) === ownName(e.name) || there === (e.line || 0))) continue; // two rows of one table
      (alike(text(e.file).lines, e.line || 0, its, there) ? merge : near).push(e);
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

module.exports = { listsOf, lineOf, pointOf, alike, plainWords, RE_WORDS };
