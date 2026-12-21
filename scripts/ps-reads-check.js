#!/usr/bin/env node
"use strict";

/**
 * Does mcp/lib/engine/ps-reads.js read PowerShell as PowerShell does? It takes the commands of mcp/tests/fixtures/ps-reads.json apart and puts them
 * together wrong, millions of times, keeps what the reader takes for a read, and has PowerShell's own parser judge each (ps-reads-check.ps1; nothing
 * is run). Run it after any change to the reader: it is an accept, and an accept is wrong where the two split a text differently.
 *
 *   node scripts/ps-reads-check.js [--seconds <n>] [--shell <pwsh|powershell>]     25 s by default, on every core
 *
 * mcp/tests/10-guards-state-carried.js runs a small part of it, the same one each time. Zero dependencies — Node core only.
 */

const fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process"), { Worker, isMainThread, workerData, parentPort } = require("worker_threads");
const ROOT = path.join(__dirname, ".."), READER = path.join(ROOT, "mcp", "lib", "engine", "ps-reads.js"), C = String.fromCharCode;
// what is put in a command's place, between its parts: what ends, opens or joins something, and what does something
const ODD = ['"$("(")" #")"; ', '"$(\'(\')" #)"; ', '"$(#()" #)"; ', '"$(1)" #"; ', '"$$("; ', '; ")"', '"$$("; ")"; ', '"$?("; ', '; "$("(")"; ', '"$(""("")" #)"; ']; // (a string PowerShell ends elsewhere than the eye does)
const BITS = ["'('", "')'", '"("', '")"', '"$("', "'$('", "#(", " #)", "$$", "$$(", "$?(", "$^(", '"$(', ')"', '"$$(', "'", '"', "''", '""', "\r", "\n", "\r\n", C(0xa0), C(0x85), C(0x3000), C(0x2018), C(0x2019), C(0x201c), C(0x2013), C(0x2014), "\t", "\v", "\f", " ", "  ", ";", "|", "||", "&&", "&", ">", ">>", "2>", "2>&1", ">$null", "> $null", "$null", "<", "$(", "@(", "(", ")", "{", "}", "@{", "[", "]", "@'", "'@", '@"', '"@', "@'\n", "\n'@", "`", "`\n", "``", "#", "<#", "#>", "--%", " --% ", "--", ",", ".", "..", "::", ":", "%", " % ", " ? ", "-", " -o ", "=", " = ", "+=", "++", "!", "$", "$x", "${x}", "$_", "@x", "$env:x", "$env:x='1'", "ri", " ri x ", "; ri x", "\nri x\n", "\rri x\r", "| ri", "{ ri x }", "$(ri x)", ".Delete()", ".Replace('a','b')", ".FullName", "git", " git ", "-c", " --output=x ", "function ", "filter ", "foreach", " foreach ", "if", "else", "for", "while", "do", "try", "return ", "param(", "switch", "in", " in ", "0", "1", "0x", "1kb", "7z", "1.5", "\\", "/", "*", "~", "^", "sort", " sort '-o' x", "'-o'", "ForEach-Object", "-Process", "-Property", " -replace ", " -f ", " -join ", "-not", "[string]", "[int]", "[IO.File]", "[IO.File]::ReadAllText", "[IO.File]::Delete", "[scriptblock]", "é", "ª"];
// The texts `onlyReads` takes of `tries` made from `seeds` (the same `seed`: the same texts); until: a time to stop at
function taken(onlyReads, seeds, { tries = Infinity, seed = 1, until = Infinity } = {}) {
  let s = seed | 0;
  const rnd = (n) => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n); }; // (mulberry32)
  const T = seeds.map((t) => t.match(/\s+|\w+|./gs) || []), got = new Set();
  for (let n = 0; n < tries && (n % 1024 || Date.now() < until); n++) {
    const a = T[rnd(T.length)].slice(), from = a.length > 60 ? rnd(a.length - 50) : 0;
    for (let m = 1 + rnd(4); m--;) {
      const i = from + rnd(Math.min(60, a.length - from + 1)), k = rnd(8);
      if (k < 3) a.splice(i, 0, BITS[rnd(BITS.length)]);
      else if (k === 7 && rnd(3)) a.splice(rnd(4) ? i : 0, 0, ODD[rnd(ODD.length)]);
      else if (k === 7) { const j = i + 1 + rnd(6); a.splice(i, 0, '"$(', ...(rnd(2) ? [BITS[rnd(15)]] : [])); a.splice(j + 1, 0, ...(rnd(2) ? [BITS[rnd(15)]] : []), ')"', ...(rnd(2) ? [';'] : [])); } // (a piece of it run inside a string)
      else if (k === 3) a.splice(i, 1 + rnd(2));
      else if (k === 4) a.splice(i, 1, BITS[rnd(BITS.length)]);
      else if (k === 5) { const b = T[rnd(T.length)], j = rnd(b.length); a.splice(i, rnd(3), ...b.slice(j, j + 1 + rnd(10))); } else { const j = rnd(a.length); if (a[i] !== undefined && a[j] !== undefined) [a[i], a[j]] = [a[j], a[i]]; }
    }
    const t = a.join("");
    if (onlyReads(t, "ps")) got.add(t);
  }
  return [...got];
}
const seedsOf = (file = path.join(ROOT, "mcp", "tests", "fixtures", "ps-reads.json")) => Object.values(JSON.parse(fs.readFileSync(file, "utf8"))).flat();
// → { status, out } of PowerShell's judgement, or null: no such shell here
function judge(texts, dir, shell) {
  if (!/^(?:pwsh|powershell)$/.test(shell)) throw new Error("--shell: pwsh or powershell");
  const file = path.join(dir, "ps-reads-taken.json");
  fs.writeFileSync(file, JSON.stringify(texts));
  const opts = { encoding: "utf8", timeout: 240000, windowsHide: true }, run = shell === "pwsh" ? (a) => spawnSync("pwsh", a, opts) : (a) => spawnSync("powershell", a, opts);
  const r = run(["-NoProfile", "-NonInteractive", ...(process.platform === "win32" ? ["-ExecutionPolicy", "Bypass"] : []), "-File", path.join(__dirname, "ps-reads-check.ps1"), "-In", file, "-Reader", READER]);
  return r.error && r.error.code === "ENOENT" ? null : { status: r.status, out: String(r.stdout || "") + String(r.stderr || "") };
}

module.exports = { taken, seedsOf, judge };

if (!isMainThread && workerData && workerData.psReads) parentPort.postMessage(taken(require(READER).onlyReads, seedsOf(), { seed: workerData.psReads, until: workerData.until }));
else if (require.main === module) {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, until = Date.now() + 1000 * Number(arg("--seconds", 25)), all = new Set(), cores = Math.max(1, os.cpus().length - 2);
  let live = cores;
  for (let w = 1; w <= cores; w++) new Worker(__filename, { workerData: { psReads: w * 7919 + (Date.now() & 0xffff), until } }).on("message", (l) => { for (const t of l) all.add(t); }).on("exit", () => {
    if (--live) return;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ps-reads-")), shells = arg("--shell", "") ? [arg("--shell", "")] : ["powershell", "pwsh"], said = shells.map((x) => judge([...all], dir, x)).filter(Boolean);
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(said.length ? said.map((r) => r.out.trim()).join("\n") : "No PowerShell here: nothing was judged.");
    process.exitCode = said.length && said.every((r) => r.status === 0) ? 0 : 1;
  });
}
