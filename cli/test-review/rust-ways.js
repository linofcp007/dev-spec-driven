"use strict";

/**
 * What reaches out of a Rust project, read in its text for the fence of the test review (mark-rust.js): what changes files, starts a
 * program or connects.
 *
 *   worldOf([masked text])  → what the whole project calls those things: a name given in one file is used in another (`pub use
 *                             std::fs::remove_file as wipe`, a macro whose body removes, a function of another language)
 *   waysOf(facts, world)    → { calls: [[from, to, the fence's own name]], reaches(from, to) } of one file
 *
 * The rule is closed, not a list of what to look for: only a call whose name surely is the standard library's is put through the fence;
 * whatever else in a function's body may reach out — a name nobody can follow included — makes that function `opens()`, and the tests that
 * run it are not judged. A wrong yes costs a test its verdict; a wrong no could delete a file of the user's.
 */

const each = function* (re, s) { re.lastIndex = 0; for (let x; (x = re.exec(s));) yield x; };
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

const TESTS = [/#\[cfg\((?:test|all\(test)[^\]]*\]\s*(?:#\[[^\]]*\]\s*)*(?:pub(?:\([^)]*\))?\s+)?mod\s+\w+\s*\{/g, /#\[(?:\w+::)*test\][\s\S]{0,400}?\{/g];
const RE_MACRO = /\bmacro_rules!\s*(\w+)\s*[{(]/g, RE_EXTERN = /\bextern\s+\{/g, RE_CONST_FN = /\bconst\s+(?:unsafe\s+)?fn\s+\w+[^;{]*\{/g;
const RE_CONST = /\b(?:const|static)\s+(?:mut\s+|ref\s+)?(\w+)\s*:[^;=]*=/g;
const RE_USE = /\buse\s+([^;]+);/g;

// `use std::{fs::{self as files, remove_file}, io};` → [["std::fs", "files"], ["std::fs::remove_file", "remove_file"], ["std::io", "io"]]
function usesOf(tree, before = "") {
  const s = tree.trim(), at = s.indexOf("{");
  if (at < 0) {
    const [name, as] = s.split(/\s+as\s+/), full = (name.trim() === "self" ? before.replace(/::$/, "") : before + name.trim()).replace(/\s+/g, "");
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

// The functions of a masked text, but those in `skip` → { list: [{ at, name, sign, body, end }], odd: [[name, from, to]] }: the odd ones
// have a signature this can't follow.
function functionsOf(m, skip) {
  const list = [], odd = [], space = (i) => { while (/\s/.test(m[i] || "")) i++; return i; };
  for (const x of each(/\bfn\s+(\w+)/g, m)) {
    if (skip.some(([a, b]) => x.index >= a && x.index <= b)) continue;
    const next = m.indexOf("fn ", x.index + 3), lost = () => odd.push([x[1], x.index, next < 0 ? m.length : next]);
    let i = space(x.index + x[0].length);
    if (m[i] === "<") { const e = closing(m, i); if (e < 0) { lost(); continue; } i = space(e + 1); }
    const p = m[i] === "(" ? closing(m, i) : -1;
    if (p < 0) { lost(); continue; }
    let e = p + 1; // the body's {, or the ; of a declaration
    for (let n = 0; e < m.length; e++) { if (opens(m[e])) n++; else if (closes(m, e)) n--; else if (!n && (m[e] === "{" || m[e] === ";")) break; }
    if (m[e] === ";") continue;
    const end = m[e] === "{" ? closing(m, e) : -1;
    if (end < 0) lost(); else list.push({ at: x.index, name: x[1], own: /^\(\s*(?:&\s*(?:'\w+\s+)?)?(?:mut\s+)?self\b/.test(m.slice(i, i + 60)), sign: p + 1, body: e, end });
  }
  return { list, odd };
}

// ---- the names
const CHANGES = "write|remove_file|remove_dir_all|remove_dir|rename|copy|create_dir_all|create_dir|hard_link"; // the fence has its own of each
const ONLY_FS = "remove_file|remove_dir_all|remove_dir|create_dir_all|create_dir|hard_link|soft_link|set_permissions|set_permissions_nofollow|set_times|symlink|symlink_file|symlink_dir".split("|");
const TYPES = ["OpenOptions", "DirBuilder", ...["Tcp", "Udp", "Unix"].flatMap((a) => ["Stream", "Listener", "Socket", "Datagram"].map((b) => a + b))];
const SYSTEM = "fs_err|fs_extra|trash|remove_dir_all|junction|symlink|duct|xshell|libc|nix|rustix|winapi|windows|windows_sys|libloading|dlopen2?|socket2"; // what they give is dangerous under any name
const CRATES = "reqwest|ureq|hyper|isahc|attohttpc|curl|lettre|rusqlite|sqlx|diesel|postgres|mysql|redis|mongodb|git2|ssh2|mio|tungstenite|tonic"; // so it is where a file names them
const LATER = "(?:tokio|async_std|smol|async_fs|async_process|async_net)"; // their files, programs and connections answer later: not the fence's
const RE_LATER = new RegExp("^" + LATER + "(?:::(?:fs|process|net|unix)\\b|$)"), RE_SYSTEM = new RegExp("^(?:" + SYSTEM + ")(?:::|$)"), RE_CRATE = new RegExp("^(?:" + CRATES + ")(?:::|$)");
// Paths whose `write`, `copy` … change no file, and types (a function of theirs is a method)
const ELSEWHERE = "(?:io|ptr|mem|fmt|slice|clap|builder|[A-Z]\\w*)\\s*::\\s*";

// What a path stands for → "fn" (it changes files) · "fs", "file", "command" (what is made of it does) · "own" (it reaches out its own way) ·
// "crate" (so does it, but its name says nothing in another file) | null
function kindOf(full, world) {
  const s = full.split("::"), last = s[s.length - 1], before = s[s.length - 2] || "", std = s[0] === "std";
  if (RE_LATER.test(full)) return /^(?:tokio|async_std|smol)$/.test(full) ? null : "own";
  if (RE_SYSTEM.test(full)) return /^(?:Result|Error|[A-Z\d_]+|\*)$/.test(last) ? null : "own"; // (a type, a constant)
  if (RE_CRATE.test(full)) return /^(?:Result|Error|params|\*)$/.test(last) ? null : "crate";
  if (s[0] === "clap" || last === "*" || last === "_") return null;
  const known = std ? null : world.names.get(last) || null;
  if (TYPES.includes(last)) return "own";
  if (ONLY_FS.includes(last)) return !std && !known && world.free.has(last) ? null : "fn";
  if (last === "fs") return "fs";
  if (/^(?:write|copy|rename)$/.test(last)) return before === "fs" ? "fn" : /^(?:io|ptr|mem|fmt|slice)$/.test(before) ? null : known;
  if (last === "File") return "file";
  if (last === "Command") return s.includes("process") ? "command" : known;
  return known;
}

// ---- the project
// One file's text without its comments and strings → what is read of it once.
function factsOf(m) {
  const spans = (re) => [...each(re, m)].map((x) => { const at = x.index + x[0].length - 1; return [x.index, closing(m, at), x[1], at]; }).filter((r) => r[1] > 0);
  const tests = TESTS.flatMap(spans), macros = spans(RE_MACRO), externs = spans(RE_EXTERN), constFns = spans(RE_CONST_FN);
  const skip = [...tests, ...macros, ...externs, ...constFns], inTests = (i) => tests.some(([a, b]) => i >= a && i <= b);
  const values = [...each(RE_CONST, m)].map((x) => { // to the `;` that ends it, past those of a closure
    let e = x.index + x[0].length;
    for (let n = 0; e < m.length; e++) { if ("([{".includes(m[e])) n++; else if (")]}".includes(m[e])) { if (--n < 0) break; } else if (m[e] === ";" && !n) break; }
    return [x.index, e, x[1]];
  });
  const leaves = [], uses = [...each(RE_USE, m)].map((x) => { for (const l of usesOf(x[1])) leaves.push([...l, inTests(x.index)]); return [x.index, x.index + x[0].length]; });
  for (const x of each(/\bextern\s+crate\s+(\w+)(?:\s+as\s+(\w+))?/g, m)) leaves.push([x[1], x[2] || x[1], false]);
  for (const x of each(/\btype\s+(\w+)(?:\s*<[^=;]*>)?\s*=\s*(?:::)?([\w:]+)/g, m)) leaves.push([x[2], x[1], false]);
  const impls = [...each(/\b(?:impl|trait)\b[^{;]*\{/g, m)].map((x) => { const at = x.index + x[0].length - 1; return [at, closing(m, at)]; });
  const fns = functionsOf(m, skip);
  return {
    m, skip: [...skip, ...values], tests, macros, externs, values, leaves, uses, fns,
    glob: leaves.some(([full, , test]) => !test && /::\*$/.test(full) && !/^(?:std|core|alloc|clap)::/.test(full) && !/(?:^|::)[A-Z]\w*::\*$/.test(full)),
    free: new Set(fns.list.filter((f) => !f.own && !impls.some(([a, b]) => f.at > a && f.at < b)).map((f) => f.name)),
    says: [...values.map((v) => v[2]), ...fns.odd.map((o) => o[0]), ...externs.flatMap(([a, b]) => [...each(/\bfn\s+(\w+)/g, m.slice(a, b))].map((x) => x[1]))],
    types: new Set([...each(/\b(?:struct|enum|trait|union)\s+(\w+)/g, m)].map((x) => x[1])),
  };
}

function worldOf(files) {
  const all = files.map(factsOf), world = { all, names: new Map(), macros: new Set(), any: new Set(), free: new Set(all.flatMap((f) => [...f.free])) };
  for (const f of all) for (const [a, b] of f.externs) for (const x of each(/\bfn\s+(\w+)/g, f.m.slice(a, b))) world.names.set(x[1], "own"); // another language's
  const size = () => world.names.size + world.macros.size + world.any.size;
  for (let was = -1; was !== size();) { // a name of a name: until nothing new is found
    was = size();
    for (const f of all) {
      for (const [full, as] of f.leaves) { const k = as === "_" || as === "*" ? null : kindOf(full, world); if (k && k !== "crate" && !world.names.has(as)) world.names.set(as, k); }
      if (f.leaves.some(([full]) => full === "std::fs::*")) for (const n of CHANGES.split("|")) world.names.set(n, "fn");
      const w = f.values.length || f.fns.odd.length ? waysOf(f, world) : null;
      for (const [a, b, name] of f.values) if (w.reaches(a, b)) world.names.set(name, "own");
      for (const [name, a, b] of f.fns.odd) if (w.reaches(a, b)) world.names.set(name, "own");
      for (const [a, b, name] of f.macros) {
        if (world.macros.has(name) || !dangerIn(null, world).test(f.m.slice(a, b))) continue;
        world.macros.add(name);
        for (const x of each(/\bfn\s+(\w+)/g, f.m.slice(a, b))) world.any.add(x[1]);
      }
    }
    // a macro that reaches out, used outside a function, may write functions of any name it is given
    if (world.macros.size) for (const f of all) for (const x of each(new RegExp("\\b(?:" + [...world.macros].join("|") + ")\\s*!\\s*(?:\\w+\\s*)?([({\\[])", "g"), f.m)) {
      const at = x.index + x[0].length - 1, e = closing(f.m, at);
      if (!f.fns.list.some((g) => at > g.body && at < g.end)) for (const y of f.m.slice(at, e < 0 ? f.m.length : e).match(/\b[A-Za-z_]\w{2,}\b/g) || []) if (!/^(?:pub|crate|self|Self|super|str|bool|char|[iuf]\d+|[iu]size|String|Vec|Option|Result|Path|PathBuf|mut|ref|let|for|impl|dyn|where|type|const|static|struct|enum|async|unsafe|move|std|true|false)$/.test(y)) world.any.add(y);
    }
  }
  return world;
}

// The pattern of what may reach out, in this file (facts), or anywhere (null: a macro's body is put in any file).
function dangerIn(f, world) {
  const active = new Map(f && !f.glob ? [] : world.names); // names that need no path before them here
  if (f) {
    const own = f.leaves.filter(([, as]) => as !== "_" && as !== "*").map(([full, as]) => [as, kindOf(full, world)]);
    for (const n of [...f.free, ...f.types]) active.delete(n);
    for (const n of f.says) if (world.names.has(n)) active.set(n, world.names.get(n)); // its own statics, and what it declares of another language
    for (const [as, k] of own) if (!k) active.delete(as);
    for (const [as, k] of own) if (k) active.set(as, k);
    if (f.leaves.some(([full]) => full === "std::fs::*")) for (const n of CHANGES.split("|")) active.set(n, "fn");
    f.harmless = new Set([...own.filter(([, k]) => !k).map(([as]) => as), ...f.free, ...f.types].filter((n) => !active.has(n)));
  }
  const parts = [], here = `(?<![\\w.])(?<!\\bfn\\s+)(?<!\\b${ELSEWHERE})`, there = `(?<=::\\s*)(?<!\\b${ELSEWHERE})`;
  const add = (kind, tail, always = [], pathed = []) => {
    const a = new Set([...always.filter((n) => !(f && f.harmless.has(n)) && !(world.free.has(n) && !world.names.has(n))), ...[...active].filter(([, k]) => k === kind).map(([n]) => n)]);
    const w = new Set([...pathed, ...[...world.names].filter(([n, k]) => k === kind && !a.has(n)).map(([n]) => n)]);
    if (a.size) parts.push(`${here}(?:${[...a].join("|")})${tail}`);
    if (w.size) parts.push(`${there}(?:${[...w].join("|")})${tail}`);
  };
  const said = "\\b(?!\\s*(?::(?!:)|!))"; // not a field's name, not a macro's (write!)
  add("fn", said, ONLY_FS);
  add("own", said, TYPES);
  add("crate", said);
  add("fs", `\\s*::\\s*(?:${CHANGES}|${ONLY_FS.join("|")})\\b`, ["fs"], ["fs"]);
  add("file", "\\b\\s*(?:>\\s*)?::\\s*(?:create|create_new|create_buffered|options)\\b", ["File"], ["File"]);
  add("command", "\\b\\s*(?:>\\s*)?::\\s*(?:new|from)\\b", [], ["Command"]);
  if (f && f.leaves.some(([full]) => /::\*$/.test(full) && RE_SYSTEM.test(full))) parts.push("\\bunsafe\\b"); // the system's functions, all of them: such a call says `unsafe`
  parts.push(`(?<![\\w:])(?:::\\s*)?(?:${SYSTEM}|${CRATES})\\s*::`, `\\b${LATER}\\s*::\\s*(?:fs|process|net|unix)\\b`, "\\.\\s*set_(?:permissions|times|modified)\\b");
  if (world.macros.size) parts.push(`\\b(?:${[...world.macros].join("|")})\\s*!`);
  if (world.any.size) parts.push(`(?<!\\w)(?:${[...world.any].join("|")})\\b`);
  return new RegExp(parts.join("|"));
}

const SAFE_OPTIONS = /^(?:read|write|append|truncate|create|create_new)$/;
// `OpenOptions::new().append(true).open(p)`: said to its end in one go, with nothing the fence's own does not have.
function optionsEnd(m, i) {
  for (i = closing(m, i) + 1; i > 0;) {
    const x = /^\s*\.\s*(\w+)\s*(?=\()/.exec(m.slice(i, i + 80));
    if (!x) return false;
    if (x[1] === "open") return true;
    if (!SAFE_OPTIONS.test(x[1])) return false;
    i = closing(m, i + x[0].length) + 1;
  }
  return false;
}

function waysOf(f, world) {
  const { m } = f, by = new Map(); // a name → all it is imported as here
  for (const [full, as] of f.leaves) by.set(as, [...(by.get(as) || []), full]);
  const names = (full) => [...by].filter(([as, l]) => /^[A-Za-z]\w*$/.test(as) && l.every((x) => x === full) && !f.free.has(as) && !f.types.has(as)).map(([as]) => as);
  const std = ["(?:::)?std", ...names("std")].join("|"), sep = "\\s*::\\s*", path = (mod) => [`(?:${std})${sep}${mod}`, ...names("std::" + mod)].join("|");
  const fsys = `(?:${path("fs")})`, start = "(?<![\\w:.])", call = "(?=\\s*\\()", calls = [];
  const find = (pattern, name) => { for (const x of each(new RegExp(start + pattern, "g"), m)) if (!f.macros.some(([a, b]) => x.index >= a && x.index <= b)) { const n = name(x); if (n) calls.push([x.index, x.index + x[0].length, n]); } };
  find(`${fsys}${sep}(${CHANGES})${call}`, (x) => x[1]);
  const alone = new Map(CHANGES.split("|").flatMap((n) => names("std::fs::" + n).map((as) => [as, n])));
  if (f.leaves.some(([full]) => full === "std::fs::*")) for (const n of CHANGES.split("|")) if (!by.has(n) && !f.free.has(n)) alone.set(n, n);
  if (alone.size) find(`(?<!\\bfn\\s+)(${[...alone.keys()].join("|")})${call}`, (x) => alone.get(x[1]));
  const type = (mod, t) => `(?:${[`(?:${path(mod)})${sep}${t}`, ...names(`std::${mod}::${t}`)].join("|")})`;
  find(`${type("fs", "File")}${sep}(create|create_new)${call}`, (x) => x[1]);
  find(`${type("process", "Command")}${sep}new${call}`, () => "command");
  find(`(?:${type("fs", "OpenOptions")}${sep}new|${type("fs", "File")}${sep}options)${call}`, (x) => (optionsEnd(m, m.indexOf("(", x.index + x[0].length)) ? "options" : ""));
  let left = null, re = null;
  const reaches = (a, b) => {
    if (left === null) {
      const o = m.split("");
      for (const [x, y] of [...calls, ...f.uses]) for (let k = x; k < y; k++) o[k] = " ";
      left = o.join("");
      re = dangerIn(f, world);
    }
    return re.test(left.slice(a, b));
  };
  return { calls, reaches };
}

module.exports = { worldOf, waysOf, usesOf, functionsOf, closing, opens, closes, each };
