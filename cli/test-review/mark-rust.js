"use strict";

/**
 * Marks a Rust file of the test review's copy, by its text (dev-spec has no dependency, so no parser): a function whose return type
 * has a plain empty answer — Ok(()), None, 0, "", Vec::new() … — gives it when `crate::__dsp(id)` says so, and another plain one
 * ("answer": Ok(1), true) when that is asked; any other is only seen running; the condition of an `if` that is no `if let` can be
 * turned round. Numbers and comparisons stay as they are, so no test is said to repeat another in Rust.
 *
 * The fence is in the text too (rust-ways.js): what writes, removes or starts something by a name that surely is the standard library's goes
 * through `crate::__dsp_fence`, which refuses, while the tests run, a path outside the review's own folder and any program. A function
 * that may go out any other way is `opens()`: the tests that reach it are not judged. A crate the project uses is no text of its own: what
 * it writes by itself nothing here stops, so a Rust suite is reviewed only once the user has accepted that (cli/test-review.js: rust-risk).
 */

const { worldOf, waysOf, usesOf, closing, opens, closes, each } = require("./rust-ways.js");

// The same length, comments, strings and chars as spaces: what is left is code.
function maskRust(t) {
  const o = t.split("");
  const blank = (a, b) => { for (let k = a; k < b; k++) if (o[k] !== "\n") o[k] = " "; return b; };
  for (let i = 0; i < t.length;) {
    const c = t[i], d = t[i + 1];
    if (c === "/" && d === "/") {
      const e = t.indexOf("\n", i);
      i = blank(i, e < 0 ? t.length : e);
    } else if (c === "/" && d === "*") { // they nest
      let n = 1, e = i + 2;
      while (e < t.length && n) { if (t[e] === "/" && t[e + 1] === "*") { n++; e += 2; } else if (t[e] === "*" && t[e + 1] === "/") { n--; e += 2; } else e++; }
      i = blank(i, e);
    } else if (/[rbc]/.test(c) && !/\w/.test(t[i - 1] || "") && /^(?:br|cr|r)#*"/.test(t.slice(i, i + 40))) {
      const open = /^(?:br|cr|r)(#*)"/.exec(t.slice(i, i + 40)), end = '"' + open[1], e = t.indexOf(end, i + open[0].length);
      i = blank(i, e < 0 ? t.length : e + end.length);
    } else if (c === '"') {
      let e = i + 1;
      while (e < t.length && t[e] !== '"') e += t.charCodeAt(e) === 92 ? 2 : 1;
      i = blank(i, Math.min(e + 1, t.length));
    } else if (c === "'") { // a char, never a lifetime
      const m = t.charCodeAt(i + 1) === 92 ? /^'.[^\n]{1,10}?'/.exec(t.slice(i, i + 16)) : /^'[^'\n]'/u.exec(t.slice(i, i + 5));
      i = m ? blank(i, i + m[0].length) : i + 1;
    } else i++;
  }
  return o.join("");
}

function splitTop(s) {
  const r = [];
  let n = 0, at = 0;
  for (let i = 0; i < s.length; i++) {
    if (opens(s[i])) n++;
    else if (closes(s, i)) n--;
    else if (s[i] === "," && !n) { r.push(s.slice(at, i)); at = i + 1; }
  }
  if (s.slice(at).trim()) r.push(s.slice(at));
  return r;
}

const EMPTY = [
  [/^(?:\(\))?$/, "()"], [/^[iu](?:8|16|32|64|128|size)$/, "0"], [/^f(?:32|64)$/, "0.0"], [/^bool$/, "false"],
  [/^(?:std::string::)?String$/, "String::new()"], [/^&(?:'\w+ )?str$/, '""'], [/^(?:std::vec::)?Vec</, "Vec::new()"], [/^(?:std::option::)?Option</, "None"],
  [/^(?:\w+::)*(?:HashMap|HashSet|BTreeMap|BTreeSet|VecDeque)\b/, "Default::default()"],
];
// The empty answer of a return type → its expression, or null: none that is safe to give (a PathBuf too: an empty path is a place).
function emptyOf(type) {
  const t = type.trim().replace(/\s+/g, " ");
  const plain = EMPTY.find(([re]) => re.test(t));
  if (plain) return plain[1];
  const result = /^(?:\w+::)*Result<([\s\S]*)>$/.exec(t);
  if (result) { const e = emptyOf(splitTop(result[1])[0] || ""); return e === null ? null : `Ok(${e})`; }
  if (t[0] === "(" && t.endsWith(")")) { const p = splitTop(t.slice(1, -1)).map(emptyOf); return p.includes(null) ? null : `(${p.join(", ")},)`; }
  return null;
}

const OTHER = [
  [/^[iu](?:8|16|32|64|128|size)$/, "1"], [/^f(?:32|64)$/, "1.0"], [/^bool$/, "true"], [/^(?:std::string::)?String$/, 'String::from("~")'], [/^&(?:'\w+ )?str$/, '"~"'],
];
// An answer that is not the empty one → its expression, or null.
function otherOf(type) {
  const t = type.trim().replace(/\s+/g, " "), plain = OTHER.find(([re]) => re.test(t)), some = (s) => otherOf(s || "") || emptyOf(s || "()");
  if (plain) return plain[1];
  const g = /^(?:\w+::)*(Result|Option|Vec)<([\s\S]*)>$/.exec(t);
  if (!g) return null;
  const e = g[1] === "Result" ? otherOf(splitTop(g[2])[0] || "") : some(splitTop(g[2])[0]);
  return e === null ? null : { Result: `Ok(${e})`, Option: `Some(${e})`, Vec: `vec![${e}]` }[g[1]];
}

// next(): a new id · world: worldOf() of every file of the project, or this one alone → { text, places }
// Parts never marked: test modules and functions, macros, extern blocks, const fns, the values of consts and statics.
function markRust(text, next, world) {
  const m = maskRust(text), places = [], edits = [];
  const w = world || worldOf([m]), facts = w.all.find((f) => f.m === m), ways = waysOf(facts, w), { skip } = facts;
  const within = (i) => skip.some(([a, b]) => i >= a && i <= b);
  const line = (i) => { let n = 1; for (let k = 0; k < i; k++) if (text.charCodeAt(k) === 10) n++; return n; };

  const impls = [...each(/\bimpl\b[^{;]*?(?:\bfor\s+)?([A-Z]\w*)[^{;]*\{/g, m)].map((x) => { const at = x.index + x[0].length - 1; return [at, closing(m, at), x[1]]; });
  const fns = [];
  for (const { at, name, sign, body, end } of facts.fns.list) {
    const ret = /^\s*->([\s\S]*)$/.exec(text.slice(sign, body).replace(/\bwhere\b[\s\S]*$/, ""));
    const type = ret ? ret[1] : "", answer = emptyOf(type), other = answer === null ? null : otherOf(type), id = next();
    const owner = impls.filter(([a, b]) => at > a && at < b).pop();
    const f = { at, end, name: (owner ? owner[2] + "::" : "") + name };
    fns.push(f);
    places.push({ id, kind: answer === null ? "seen" : "fn", name: f.name, line: line(at) });
    let ask = answer === null ? `crate::__dsp(${id});` : `if crate::__dsp(${id}){return ${answer};}`;
    if (other !== null) { const too = next(); places.push({ id: too, kind: "answer", name: f.name, line: line(at) }); ask += `if crate::__dsp(${too}){return ${other};}`; }
    edits.push([body + 1, ask + (ways.reaches(body, end) ? "crate::__dsp_fence::opens();" : "")]);
  }
  for (const x of each(/\bif\b/g, m)) {
    if (within(x.index)) continue;
    const f = fns.filter((g) => x.index > g.at && x.index < g.end).pop();
    if (!f) continue;
    const s = x.index + 2;
    let e = s;
    for (let n = 0; e < m.length; e++) {
      if (m[e] === "(" || m[e] === "[") n++;
      else if (m[e] === ")" || m[e] === "]") { if (--n < 0) break; } else if (!n && (m[e] === "{" || m[e] === ";" || (m[e] === "=" && m[e + 1] === ">"))) break; // a match arm's guard ends at =>
    }
    if (m[e] !== "{" || /\blet\b/.test(m.slice(s, e))) continue;
    const id = next();
    places.push({ id, kind: "if", name: f.name, line: line(x.index) });
    edits.push([s, ` crate::__dsp(${id})!=(`], [e, ") "]);
  }
  for (const [from, to, name] of ways.calls) edits.push([from, "crate::__dsp_fence::" + name, to]);
  if (!edits.length) return { text, places };
  let out = "", at = 0;
  for (const [pos, s, to] of edits.map((e, i) => [...e, ...(e.length < 3 ? [e[0]] : []), i]).sort((a, b) => a[0] - b[0] || a[3] - b[3])) { out += text.slice(at, pos) + s; at = to; }
  return { text: out + text.slice(at), places };
}

module.exports = { markRust, usesOf, maskRust, emptyOf, otherOf };
