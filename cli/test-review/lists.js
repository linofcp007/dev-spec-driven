"use strict";

/**
 * From verdicts to the lists of the test review: what may go, what may be merged, what must be strengthened, what only a reader can
 * judge — and what was not judged, with its reason. Every entry of `remove` and `merge` is a CANDIDATE: a person says yes, one by one.
 *   remove      silent    it runs the code and stays green however that breaks, and another test does notice
 *   merge       repeated  another test noticed everything this one did, numbers and comparisons too (never two rows of one table)
 *   strengthen  test      green with everything it runs broken, and no other test notices either — or its name says it protects
 *                         something (money, security, data, a past bug)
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

  const remove = [], merge = [], strengthen = [], look = [], unknown = {};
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
      const e = entry(t, "silent", { tried: v.tried, runs: v.runs, broke: [...review.green.get(t)].map(at) });
      if (v.missed.length) strengthen.push({ ...e, missed: v.missed.map(at) });
      else remove.push(e);
    } else if (v.verdict === "repeated") {
      const e = entry(t, "repeated", { noticed: v.noticed, by: { file: fileOf(v.by), name: splitKey(v.by)[1] }, key: t, twin: v.by });
      if (e.by.file !== e.file || lineOf(text(e.file).lines, e.by.name) !== (e.line || 0)) merge.push(e); // else: two rows of one table
    }
  }
  // Two tests that repeat each other are one merge.
  const pairs = new Set(), merged = [];
  for (const { key, twin, ...e } of merge) { if (pairs.has(twin + "\n" + key)) continue; pairs.add(key + "\n" + twin); merged.push(e); }
  for (const e of [...remove, ...merged, ...strengthen, ...look]) { const p = protects(e); if (p.length) e.protects = p; }
  // A test that says it protects something and notices nothing is not useless: it is broken.
  const kept = remove.filter((e) => e.protects);
  const functions = review.missed().map((p) => ({ file: p.file, line: p.line, name: p.name, kind: p.kind, tests: p.tests.length, by: { file: fileOf(p.tests[0]), name: splitKey(p.tests[0])[1] } }));
  return { verdicts: count, remove: remove.filter((e) => !kept.includes(e)), merge: merged, strengthen: [...strengthen, ...kept], functions, look, unknown };
}

module.exports = { listsOf, lineOf, plainWords, RE_WORDS };
