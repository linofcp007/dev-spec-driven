#!/usr/bin/env node
"use strict";
/*
 * Does a command do no more than the one mcp/lib/engine/left-out.js makes of it? Commands are put together at random (find with tests, groups, prunes, greps and
 * xargs behind it; Get-ChildItem with Where-Object steps), and where the module takes something out, both are run for real in a small tree of files, with a `rm`, a `sed`, a
 * Remove-Item that only print what they are given: none of it may be a file of the state, and what the first does has to be among what the other does. Run it after any change to left-out.js.
 *
 *   node scripts/left-out-check.js [--count <n>] [--seed <n>] [--shell <bash|pwsh|powershell>]     1500 of each kind by default
 */
const fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process");
const { withoutLeftOut } = require("../mcp/lib/spec.js");

const C = String.fromCharCode, SQ = C(39);
function random(seed) { // (mulberry32: the same commands for the same seed)
  let s = seed | 0;
  return (n) => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n); };
}
function bashOnes(r) {
  const p = (l) => l[r(l.length)], q = (s) => SQ + s + SQ;
  const G = [q("./.specs/*"), "./.specs", q("*.log"), q("*.log"), q("*.log"), "*.log", q("*.md"), q("*.js"), q("*.tmp"), q(".specs"), q("*specs*"), q("./a/*"), "./a/*", "x", q("*"), "*", q(".*"), "!", "-o", q("("), '"./.specs/*"', "*/.specs/*", q("*.json"), "-not", q("./.specs") + "/*", "\\!", "*e", "b*"];
  const test = () => p(["-name ", "-path ", "-wholename ", "-iname ", "-not -name ", "-not -path ", "! -path ", "! -name ", "-type ", "\\! -path ", q("!") + " -name ", "! ! -path ", "-not ! -name "]) + p(G);
  const act = () => p(["-print", "-delete", "-exec rm {} \\;", "-exec rm -f {} +", "-exec rm -rf {} +", "-exec sed -i s/a/b/ {} \\;", "-exec sh -c " + q("rm $0") + " {} \\;", "-exec echo {} \\;", "-exec echo {} +", "-print", "-exec echo {} ! -path " + q("./.specs/*") + " \\;", "-exec echo -not -name .spec {} " + q(";"), "", "-print0 ", "-prune", "-quit", "-empty", "-depth"]);
  const group = (d) => { const out = []; for (let i = 0, n = 1 + r(4); i < n; i++) { out.push(d < 2 && r(6) === 0 ? p(["\\(", q("("), "! \\("]) + " " + group(d + 1) + " \\)" : test()); if (r(5) === 0) out.push(act()); const x = p(["", "", "", "", "-o", "-or", ",", "-a"]); if (x && i < n - 1) out.push(x); } return out.join(" "); };
  const prune = () => p(["", "", "-path ./.specs -prune -o ", "-name .specs -prune -o ", "\\( -path ./.specs -o -path ./a \\) -prune -o ", "-path " + q("./.specs/*") + " -prune -o ", "-path ./.specs -type d -prune -o ", "\\( -name a -o -name .specs \\) -type d -prune -o ", "-path ./a -prune -or -path ./.specs -prune -o "]);
  const named = () => p(["", "-name " + q("*.log") + " ", "-name *.log ", "-iname " + q("*.LOG") + " ", "-type f -name " + q("*.tmp") + " "]);
  const lists = () => p(["find " + p([". ", "", "./ ", ". a ", "a ", "* ", "-L . ", ".specs ", ".. "]) + prune() + named() + group(0) + " " + act(), "find . " + prune() + named() + group(0) + " " + act(), "find . " + prune() + named() + test() + " " + act(), "ls -A", "ls", "find .", "find . -name " + q("*.log")]);
  const filter = () => " | grep " + p(["-v .specs", "-v " + q("\\.specs"), "-vE " + q("^./.specs"), "-v a", "-vi SPECS", "-e .specs -v", "-v -e .specs", "-vc .specs", "-vn specs", "-v .specs c.log", "-vx .specs", "b", "--invert-match specs", "-v -- .specs", "-zv .specs", "-vz specs"]);
  return () => {
    let c = lists();
    if (r(2)) for (let i = 0, n = r(4); i < n; i++) c += r(8) ? filter() : p([" | sort", " | head -2"]);
    if (r(2)) c += p([" | xargs rm -f", " | xargs -n1 rm", " | xargs -I{} rm {}", " | cat", " | xargs -0 rm", " | xargs -r0 rm -f", " | xargs sed -i s/a/b/", " | xargs rm -rf", " | xargs echo", " | xargs sh -c " + q("rm $0")]);
    return p(["", "", "", "cd a && ", "cd a; ", "true && ", "false || ", "X=1 ", "! ", "command "]) + c + p(["", "", "", " 2>/dev/null", " && echo k", "; echo k", "\necho k"]);
  };
}
function psOnes(r) {
  const p = (l) => l[r(l.length)], q = (s) => SQ + s + SQ;
  const val = () => p([q(".specs"), q("*.specs*"), q("\\.specs"), '"*.specs*"', q("x"), q("*.log"), q("a"), "5", "1kb", '".specs$x"', q(".specs") + "," + q("a"), q("it" + SQ + SQ + "s.specs"), q("*specs"), q("}.specs"), q(".specs") + " "]);
  const of = () => p(["$_.FullName", "$_.Name", "$_", "$PSItem.Name", "$_.Extension", "$_.Directory.Name", "$_.Length", "$_.PSIsContainer", q(".specs")]);
  const test = () => p([() => of() + " " + p(["-notmatch", "-notlike", "-ne", "-cnotlike", "-inotmatch", "-like", "-match", "-eq", "-notin", "-lt", "-cne", "-notcontains", "-NotLike"]) + " " + val(), () => "-not " + of() + ".Contains(" + val() + ")", () => "!" + of() + ".EndsWith(" + val() + ")",
    () => "-not (" + of() + " -like " + val() + ")", () => "!$_.PSIsContainer", of, () => of() + ".Contains(" + val() + ")", () => "-not (" + of() + " -like " + val() + " -or $true)"])();
  const step = () => p([" | Where-Object { ", " | where {", " | ? { ", " |where-object{", " | Where-Object -FilterScript { "]) + Array.from({ length: 1 + r(2) }, test).join(p([" -and ", " -and ", " -or ", " -AND "])) + p([" }", "}", " }\n"]);
  const lists = () => p(["Get-ChildItem -Recurse -Force -Filter *.log", "gci . -Filter '*.log' -Recurse -Force", "gci -Recurse -Force -Include *.log, '*.tmp'", "dir a -Filter *.log", "gci -Recurse -Force -Filter *.js", "gci -Recurse -Force -Filter *.json", "gci . *.log", "gci -Recurse -Force -Include *.log,*.md", "Get-ChildItem -Force", "Get-ChildItem -Recurse -Force", "gci", "Get-ChildItem -Recurse -Filter *.log", "'.specs', 'a', 'b'", "\"a b\", '.specs'", "(Get-ChildItem -Force)", "Get-ChildItem -Force | Sort-Object Name", "Get-ChildItem -Recurse -Force -File"]);
  const each = () => p([" | Remove-Item", " | ri -Force", " | Remove-Item -Force -ErrorAction SilentlyContinue", " | % { Remove-Item $_.FullName -Force }", " | ForEach-Object { del $_ }", " | % { ri -LiteralPath $_.FullName }", " | ri -Recurse", " | Select-Object -First 1 | ri", ' | ForEach-Object { "$_" }', " | % { $_ }", " | % { $_.Name }", " | Sort-Object", " | Select-Object -First 1", "", " | ForEach-Object { if ($_) { $_ } }"]);
  return () => {
    const l = lists() + (r(4) ? "" : step()) + step() + (r(4) ? "" : step());
    return p(["", "", "$q = 'a | where {'; ", "\"| ? { $_ -ne '.specs' }\"; ", "$x = 1; ", "cd a\n", "if ($true) { 'y' }; ", "'it''s'; ", "# a comment ' | \n", "@'\n| where { $_ -ne '.specs' } | % { 1 }\n'@; ", "@{ a = 1 }.a; ", '"$(1)"; ', "1 % 2; "])
      + (r(3) ? l + each() : "$l = " + l + p(["; ", "\n"]) + p(['foreach ($i in $l) { "$i" }', "foreach ($i in $l) { $i }; $l[0]", 'foreach ($i in $L) { "$i" }; foreach ($j in $l) { $j }', "$l"]));
  };
}
// n different commands of a kind ("bash" | "ps") that the module takes something out of → [[command, without]…]
function pairs(mode, n, seed, less = withoutLeftOut) {
  const one = (mode === "bash" ? bashOnes : psOnes)(random(seed)), out = new Map();
  for (let i = 0; out.size < n && i < Math.min(n * 400, 4e6); i++) { const c = one(), l = less(c, mode); if (l !== null) out.set(c, l); }
  return [...out];
}
const TREE = [".specs/alpha/requirements.md", ".specs/alpha/x.js", "a/x.tmp", "a/z.js", "README.md", ".specs/roadmap.json", ".specs/alpha/.state.json", ".specs/x.log", "a/x.log", "a/y.json", "a/.specs/z.log", "a/b.log.d/x", "b/x.log", "c.log", "x", "e", ".hid.log", "d.json"];
const RE_OURS = /(?:^|[\\/])(?:roadmap\.json|\.state\.json|requirements\.md|\.specs)$/; // (the state's files, as the commands print them)
const BASH = 'cd "$1"; PATH="$2:$PATH"; mapfile -d "" -t all; for t in "${all[@]}"; do ( eval "$t" ) 2>/dev/null </dev/null; printf "\\001"; done';
const PS = "$ErrorActionPreference = 'SilentlyContinue'; $ProgressPreference = 'SilentlyContinue'; [Console]::OutputEncoding = New-Object Text.UTF8Encoding($false); function Remove-Item { [CmdletBinding()] param([Parameter(ValueFromPipeline = $true, Position = 0)][Alias('LiteralPath')]$Path, [switch]$Force, [switch]$Recurse) process { $Path } }; $d = $args[0]; $o = New-Object Text.StringBuilder\n"
  + "foreach ($t in (Get-Content -Raw -Encoding UTF8 (Join-Path $args[1] 'ps.json') | ConvertFrom-Json)) { Set-Location $d; try { & ([scriptblock]::Create($t)) 2>$null 6>$null | ForEach-Object { if ($_ -is [IO.FileSystemInfo]) { $_.FullName } else { \"$_\" } } | ForEach-Object { [void]$o.Append($_).Append([char]2) } } catch {}; [void]$o.Append([char]1) }\n"
  + "[Console]::Out.Write($o.ToString())";
// Runs them in a shell, in a tree below dir → { ran, some (print something), wrong: [[command, without, what only the first prints]…] }; null: the shell is not here
function judge(list, dir, shell) {
  if (!/^(?:bash|pwsh|powershell)$/.test(shell)) throw new Error("--shell: bash, pwsh or powershell");
  const box = fs.mkdtempSync(path.join(dir, "left-out-")), tree = path.join(box, "proj");
  try {
    for (const f of TREE) { fs.mkdirSync(path.dirname(path.join(tree, f)), { recursive: true }); fs.writeFileSync(path.join(tree, f), "1"); }
    const texts = list.flat(), opts = { encoding: "utf8", maxBuffer: 1 << 29, windowsHide: true };
    let r;
    if (shell === "bash") {
      const bin = path.join(box, "bin");
      fs.mkdirSync(bin);
      for (const f of ["rm", "sed"]) fs.writeFileSync(path.join(bin, f), "#!/bin/sh\nfor a; do printf '%s\\n' \"$a\"; done\n", { mode: 0o755 });
      r = spawnSync("bash", ["-c", BASH, "bash", tree.replace(/\\/g, "/"), bin.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (m, d) => "/" + d.toLowerCase())], { ...opts, input: texts.map((t) => t.replace(/-delete\b/g, "-print") + "\0").join("") }); // (what -delete takes, find can print)
    }
    else {
      fs.writeFileSync(path.join(box, "ps.json"), JSON.stringify(texts));
      fs.writeFileSync(path.join(box, "run.ps1"), PS);
      r = (shell === "pwsh" ? (a) => spawnSync("pwsh", a, opts) : (a) => spawnSync("powershell", a, opts))(["-NoProfile", "-NonInteractive", ...(process.platform === "win32" ? ["-ExecutionPolicy", "Bypass"] : []), "-File", path.join(box, "run.ps1"), tree, box]);
    }
    if (r.error) return null;
    const said = r.stdout.split("\x01").map((t) => new Set(t.split(shell === "bash" ? /[\s\0]+/ : "\x02").filter(Boolean))), wrong = [];
    list.forEach((x, i) => { const only = [...(said[2 * i] || [])].filter((v) => RE_OURS.test(v) || !(said[2 * i + 1] || new Set()).has(v)); if (only.length) wrong.push([...x, only.slice(0, 4)]); });
    const whole = said.length - 1 === texts.length;
    return { ran: whole ? list.length : 0, ...(whole ? {} : { why: "the shell ended early: " + (r.signal || r.status) + " " + String(r.stderr).slice(0, 300) }), some: list.filter((x, i) => (said[2 * i] || new Set()).size).length, wrong };
  } finally {
    fs.rmSync(box, { recursive: true, force: true, maxRetries: 5 });
  }
}

module.exports = { pairs, judge };
if (require.main === module) {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, count = Number(arg("--count", "1500")), seed = Number(arg("--seed", String(Date.now() % 1e6)));
  let bad = 0;
  for (const shell of arg("--shell", "") ? [arg("--shell", "")] : ["bash", "pwsh", "powershell"]) {
    const list = pairs(shell === "bash" ? "bash" : "ps", count, seed), got = judge(list, os.tmpdir(), shell);
    console.log(shell + ": " + (got ? got.ran + " pairs run (seed " + seed + "), " + got.some + " print something, " + got.wrong.length + " are given a file of the state, or do what the other does not" + (got.why ? " — " + got.why : "") : "not installed"));
    for (const [a, b, only] of got ? got.wrong.slice(0, 20) : []) console.log("  " + JSON.stringify(a) + "\n    " + JSON.stringify(b) + "\n    only the first: " + JSON.stringify(only));
    if (got && (got.wrong.length || !got.ran)) bad++;
  }
  process.exitCode = bad ? 1 : 0;
}
