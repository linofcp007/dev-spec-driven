"use strict";

/**
 * Marks a Rust file of the test review's copy, by its text (dev-spec has no dependency, so no parser): a function whose return type
 * has a plain empty answer — Ok(()), None, 0, "", Vec::new() … — gives it when `crate::__dsp(id)` says so, and another plain one
 * ("answer": Ok(1), true) when that is asked; any other is only seen running; the condition of an `if` that is no `if let` can be
 * turned round. Numbers and comparisons stay as they are, so no test is said to repeat another in Rust.
 *
 * The fence is in the text too: what writes, removes or starts something goes through `crate::__dsp_fence`, which refuses, while a test
 * runs, a path outside the review's own folder and any program. A function that goes out its own way (OpenOptions, a socket, one of those
 * functions handed to another) makes the tests that reach it not judged. A crate the project uses is no text of its own: what it writes
 * by itself nothing here stops, so a Rust suite is reviewed only once the user has accepted that (cli/test-review.js: rust-risk).
 */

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

const PAIR = { "(": ")", "{": "}", "[": "]", "<": ">" };
// The place of what closes the bracket at i (masked text), or -1. `->` closes nothing.
function closing(m, i) {
  const o = m[i], c = PAIR[o];
  for (let n = 0; i < m.length; i++) {
    if (m[i] === o) n++;
    else if (m[i] === c && !(o === "<" && m[i - 1] === "-") && --n === 0) return i;
  }
  return -1;
}
const opens = (c) => c === "(" || c === "<" || c === "[";
const closes = (s, i) => s[i] === ")" || s[i] === "]" || (s[i] === ">" && s[i - 1] !== "-");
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

// Parts never marked: test modules and functions, macros, extern blocks, const fns, the values of consts and statics.
const UNMARKED = [
  /#\[cfg\((?:test|all\(test)[^\]]*\]\s*(?:#\[[^\]]*\]\s*)*(?:pub(?:\([^)]*\))?\s+)?mod\s+\w+\s*\{/g, /\bmacro_rules!\s*\w+\s*\{/g,
  /#\[(?:\w+::)*test\][\s\S]{0,400}?\{/g, /\bextern\s+\{/g, /\bconst\s+(?:unsafe\s+)?fn\s+\w+[^;{]*\{/g,
];
const RE_CONST = /\b(?:const|static)\s+(?:mut\s+)?\w+\s*:[^;=]*=/g;
const each = function* (re, s) { re.lastIndex = 0; for (let x; (x = re.exec(s));) yield x; };

// What changes something outside → the fence's own function of that name.
const FS = "write|remove_file|remove_dir_all|remove_dir|rename|copy|create_dir_all|create_dir|hard_link";
const RE_OPEN = /\bOpenOptions::new\s*\(|\bFile::options\s*\(|\b(?:tokio|async_std)::(?:fs|process|net)\b|\b(?:set_permissions|set_times|symlink(?:_file|_dir)?|soft_link)\b|\b(?:Tcp|Udp|Unix)(?:Stream|Listener|Socket|Datagram)\b|\b(?:reqwest|ureq|hyper|isahc|attohttpc|curl|lettre|rusqlite|sqlx|diesel|fs_extra|trash|remove_dir_all|junction)::/;
// `use std::{fs::{self as files, remove_file}, io};` → [["std::fs", "files"], ["std::fs::remove_file", "remove_file"], ["std::io", "io"]]
function usesOf(tree, before = "") {
  const s = tree.trim(), at = s.indexOf("{");
  if (at < 0) {
    const [name, as] = s.split(/\s+as\s+/), full = name.trim() === "self" ? before.replace(/::$/, "") : before + name.trim();
    return name.trim() ? [[full.replace(/^::/, ""), (as || full.split("::").pop()).trim()]] : [];
  }
  const parts = [];
  let n = 0, from = at + 1;
  for (let i = from; i < s.length; i++) {
    if (s[i] === "{") n++;
    else if (s[i] === "}" && n-- === 0) { parts.push(s.slice(from, i)); break; } else if (s[i] === "," && !n) { parts.push(s.slice(from, i)); from = i + 1; }
  }
  return parts.flatMap((p) => usesOf(p, before + s.slice(0, at)));
}
// How this file names what the fence stands for → the patterns of its calls, and of those functions named without a call.
function namesOf(m) {
  const fs = new Set(["fs"]), file = new Set(["File"]), command = new Set(["Command"]), fns = new Map();
  for (const x of each(/\buse\s+([^;]+);/g, m)) for (const [full, as] of usesOf(x[1])) {
    if (full === "std::fs") fs.add(as);
    else if (full === "std::fs::File") file.add(as);
    else if (full === "std::process::Command") command.add(as);
    else if (full === "std::fs::*") for (const f of FS.split("|")) fns.set(f, f);
    else if (full.startsWith("std::fs::") && FS.split("|").includes(full.slice(9))) fns.set(as, full.slice(9));
  }
  const any = (l) => [...l].filter((s) => /^\w+$/.test(s)).join("|"), mod = `(?:std::)?(?:${any(fs)})::`, alone = any(fns.keys());
  const named = alone ? `(?<![\\w:.])(?<!\\bfn\\s+)(${alone})` : "";
  return {
    fns, call: new RegExp(`(?<![\\w:])${mod}(${FS})(?=\\s*\\()`, "g"), alone: named ? new RegExp(named + "(?=\\s*\\()", "g") : null,
    create: new RegExp(`(?<![\\w:])(?:${mod})?(?:${any(file)})::(create|create_new)(?=\\s*\\()`, "g"),
    command: new RegExp(`(?<![\\w:])(?:std::process::|process::)?(?:${any(command)})::new(?=\\s*\\()`, "g"),
    handed: new RegExp(`(?<![\\w:])${mod}(?:${FS})\\b(?!\\s*\\()|\\b(?:${any(file)})::create(?:_new)?\\b(?!\\s*\\()` + (named ? "|" + named + "\\b(?!\\s*[(:])" : "")),
  };
}
// `fs` / `Command` alone may be another crate's: tokio's answers later (its files are "opened their own way"), clap's Command starts nothing
const RE_ASYNC_FS = /\b(?:tokio|async_std)::(?:fs\b|\{[^}]*\bfs\b)/;
const RE_STD_COMMAND = /\bprocess::(?:\{[^}]*\bCommand\b|Command\b)/;

// next(): a new id → { text, places }
function markRust(text, next) {
  const m = maskRust(text), places = [], edits = [], skip = [];
  for (const re of UNMARKED) for (const x of each(re, m)) { const at = x.index + x[0].length - 1, e = closing(m, at); if (e > 0) skip.push([x.index, e]); }
  const test = skip.slice(); // a const's value may hold no call of ours, but the fence stands in it all the same
  for (const x of each(RE_CONST, m)) skip.push([x.index, m.indexOf(";", x.index)]);
  const within = (list, i) => list.some(([a, b]) => i >= a && i <= b);
  const line = (i) => { let n = 1; for (let k = 0; k < i; k++) if (text.charCodeAt(k) === 10) n++; return n; };
  const space = (i) => { while (/\s/.test(m[i] || "")) i++; return i; };

  const impls = [...each(/\bimpl\b[^{;]*?(?:\bfor\s+)?([A-Z]\w*)[^{;]*\{/g, m)].map((x) => { const at = x.index + x[0].length - 1; return [at, closing(m, at), x[1]]; });
  const later = RE_ASYNC_FS.test(m), N = namesOf(m), ownWay = (s) => RE_OPEN.test(s) || (later ? /\bfs::|\bFile::/ : N.handed).test(s);
  const fns = [];
  for (const x of each(/\bfn\s+(\w+)/g, m)) {
    if (within(skip, x.index)) continue;
    let i = space(x.index + x[0].length);
    if (m[i] === "<") i = space(closing(m, i) + 1);
    if (m[i] !== "(") continue;
    const p = closing(m, i);
    let e = p + 1; // the body's {, or the ; of a declaration
    for (let n = 0; e < m.length; e++) { if (opens(m[e])) n++; else if (closes(m, e)) n--; else if (!n && (m[e] === "{" || m[e] === ";")) break; }
    if (m[e] !== "{") continue;
    const end = closing(m, e), ret = /^\s*->([\s\S]*)$/.exec(text.slice(p + 1, e).replace(/\bwhere\b[\s\S]*$/, ""));
    const type = ret ? ret[1] : "", answer = emptyOf(type), other = answer === null ? null : otherOf(type), id = next();
    const owner = impls.filter(([a, b]) => x.index > a && x.index < b).pop();
    const f = { at: x.index, end, name: (owner ? owner[2] + "::" : "") + x[1] };
    fns.push(f);
    places.push({ id, kind: answer === null ? "seen" : "fn", name: f.name, line: line(x.index) });
    let ask = answer === null ? `crate::__dsp(${id});` : `if crate::__dsp(${id}){return ${answer};}`;
    if (other !== null) { const too = next(); places.push({ id: too, kind: "answer", name: f.name, line: line(x.index) }); ask += `if crate::__dsp(${too}){return ${other};}`; }
    edits.push([e + 1, ask + (ownWay(m.slice(e, end)) ? "crate::__dsp_fence::opens();" : "")]);
  }
  for (const x of each(/\bif\b/g, m)) {
    if (within(skip, x.index)) continue;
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
  const imports = [...each(/\buse\s+[^;]+;/g, m)].map((x) => [x.index, x.index + x[0].length]);
  const fence = (re, name) => { for (const x of re ? each(re, m) : []) if (!within(test, x.index) && !within(imports, x.index)) edits.push([x.index, "crate::__dsp_fence::" + (name || N.fns.get(x[1]) || x[1]), x.index + x[0].length]); };
  if (!later) { fence(N.call); fence(N.alone); fence(N.create); }
  if (RE_STD_COMMAND.test(m)) fence(N.command, "command");
  if (!edits.length) return { text, places };
  let out = "", at = 0;
  for (const [pos, s, to] of edits.map((e, i) => [...e, ...(e.length < 3 ? [e[0]] : []), i]).sort((a, b) => a[0] - b[0] || a[3] - b[3])) { out += text.slice(at, pos) + s; at = to; }
  return { text: out + text.slice(at), places };
}

module.exports = { markRust, usesOf, maskRust, emptyOf, otherOf };
