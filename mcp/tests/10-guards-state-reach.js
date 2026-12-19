"use strict";
// Guards and hooks — the approval guard, the spec state reached by the values a command's words stand for (a loop, a variable, a list, a substitution, a function's argument) and by a listing handed on (1.53: shell-values.js, shell-reach.js).

const fs = require("fs");
const path = require("path");

// Each command was run for real (Bash 5 and PowerShell 7, in a container) beside thousands of random ones like it: the refused ones change
// the spec state, the silent ones do not. fixtures/state-reach.json: the classes the round's reviews found, each with its harmless neighbours
// ("B | …" Bash, "PS | …" PowerShell).
exports.run = async ({ ok, skip, S, tmp, hookIn, require, __dirname }) => {
  const js = JSON.stringify, AH = path.join(__dirname, "..", "hooks", "approval-hook.js");
  const box = path.join(tmp, "state-reach"), p = path.join(box, "ws", "proj"), env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  fs.mkdirSync(p, { recursive: true });
  S.initProject(p, ["core"], "en", { approvalGuard: "deny" });
  S.createFeature(p, "alpha", ["core"], "", undefined, "en");
  for (const f of ["src/a.json", "src/b.js", "dist/b.txt", "x.json", "package.json"]) { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), "{}"); }
  const judge = (tool, command, cwd = p) => {
    const r = hookIn(AH, { input: js({ session_id: "s", hook_event_name: "PreToolUse", cwd, tool_name: tool === "B" ? "Bash" : "PowerShell", tool_input: { command } }), env, cwd: tmp });
    const m = /"permissionDecision"\s*:\s*"(\w+)"/.exec(r.stdout);
    return m ? m[1] : r.stdout || r.stderr ? "unparsed: " + (r.stdout || r.stderr).slice(0, 80) : "silent";
  };
  const rows = (name, want, list) => {
    const wrong = list.map(([t, c]) => [judge(t, c), t, c]).filter((r) => r[0] !== want);
    ok(wrong.length === 0, "1.53 state reach — " + name + " (" + list.length + " commands, " + want + "; wrong: " + js(wrong) + ")");
  };

  // ---- the reviews' classes
  for (const [name, group] of Object.entries(require(path.join(__dirname, "tests", "fixtures", "state-reach.json")))) {
    const of = (want) => (group[want] || []).map((l) => { const m = /^(B|PS) \| ([\s\S]+)$/.exec(l); return [m[1], m[2]]; });
    for (const want of ["deny", "ask", "silent"]) if (group[want]) rows((want === "deny" ? "" : "[" + want + "] ") + name, want, of(want));
  }
  // ---- all the state a project may keep: a feature in a folder of features, an observed log, dev-guardian's launcher and baseline with its check
  {
    const q = path.join(box, "ws3", "proj"), put = (f, t) => { fs.mkdirSync(path.dirname(path.join(q, f)), { recursive: true }); fs.writeFileSync(path.join(q, f), t); }, file = (f) => path.join(q, ".specs", f);
    fs.mkdirSync(q, { recursive: true });
    S.initProject(q, ["core"], "en", { approvalGuard: "deny" });
    S.createFeature(q, "alpha", ["core"], "", undefined, "en");
    const road = JSON.parse(fs.readFileSync(file("roadmap.json"), "utf8"));
    road.meta.checks = { guardian: "node .specs/guardian.cjs gate --fail-on high" };
    fs.writeFileSync(file("roadmap.json"), js(road));
    put(".guardian/baseline.json", "{}"); put(".specs/guardian.cjs", ""); put(".specs/alpha/.execution/observed.jsonl", "{}\n"); put(".specs/group/beta/.state.json", fs.readFileSync(file("alpha/.state.json"), "utf8"));
    const all = [["B", "for f in $(find . -name 'base*.json'); do rm \"$f\"; done"], ["B", "for f in $(ls .guardian/*); do rm \"$f\"; done"], ["B", "for f in $(find . -name '*.cjs'); do rm \"$f\"; done"], ["B", "find . -name 'obs*' | while read -r f; do rm \"$f\"; done"],
      ["PS", "gci -Recurse -Force | ? { $_.Name -eq 'observed.jsonl' } | ri"], ["B", "for f in $(find . -name '.state.json' | grep group); do rm \"$f\"; done"], ["B", "cd .specs/group; for f in $(ls beta/.st*); do rm \"$f\"; done"], ["B", "for f in $(ls .specs/*/*/.state.json); do rm \"$f\"; done"]];
    const on = all.map(([t, c]) => judge(t, c, q));
    ok(on.every((x) => x === "deny"), "1.53 state reach — a nested feature, an observed log, dev-guardian's launcher and baseline, each by a listing (got " + js(on) + ")");
    delete road.meta.checks;
    fs.writeFileSync(file("roadmap.json"), js(road));
    const off = all.slice(0, 3).map(([t, c]) => judge(t, c, q));
    ok(off.every((x) => x === "silent"), "1.53 state reach — …dev-guardian's files are nobody's where its check is not set (got " + js(off) + ")");
  }
  // ---- what a filter's text does not decide: above .specs/ it says nothing — it is what a clean-up looks like —, inside it, or with a file of the state named, it refuses
  // ---- a .specs/ the disk does not answer for (but its roadmap.json: the guard is read there) is taken to hold some feature; a project opened through a link, its files listed by their real path
  {
    const real = { readdirSync: fs.readdirSync, lstatSync: fs.lstatSync }, below = { readdirSync: /[\\/]\.specs$/, lstatSync: /[\\/]\.specs[\\/](?!roadmap\.json$)/ }, cmds = [["B", "for f in $(find . -name '.state.json'); do rm \"$f\"; done"], ["B", "for f in $(find . -name '*.tmp'); do rm \"$f\"; done"]];
    let got;
    for (const m of Object.keys(real)) fs[m] = function (d, ...a) { if (below[m].test(String(d)) && String(d).includes("state-reach")) throw Object.assign(new Error("EACCES"), { code: "EACCES" }); return real[m].call(fs, d, ...a); };
    try { got = cmds.map(([t, c]) => judge(t, c)); } finally { Object.assign(fs, real); }
    ok(js(got) === js(["deny", "silent"]), "1.53 state reach — a .specs/ of which the disk gives roadmap.json alone is taken to hold a feature's state, and no more (got " + js(got) + ")");
    const link = path.join(box, "link"), why = (() => { try { fs.symlinkSync(p, link, "junction"); return null; } catch (e) { return e.code; } })(), name = "1.53 state reach — a project opened through a link, its files listed by their real path";
    if (why) skip(name, "no links here (" + why + ")"); else {
      const at = fs.realpathSync.native(p).replace(/\\/g, "/"), by = [["B", "for f in $(find '" + at + "' -name 'road*.json'); do rm \"$f\"; done"], ["PS", "gci '" + at + "' -r -Force | ? { $_.Name -eq '.state.json' } | ri"], ["B", "for f in $(find '" + at + "' -name '*.tmp'); do rm \"$f\"; done"]].map(([t, c]) => judge(t, c, link));
      ok(js(by) === js(["deny", "deny", "silent"]), name + " (got " + js(by) + ")");
    }
  }
  rows("a filter no text decides, inside .specs/ or on a name of the state", "deny", [["PS", "gci .specs -r | ? { $_.Length -gt 100 } | ri"], ["PS", "gci -r -Filter roadmap.json -Force | ? { $_.Length -gt 100 } | % { $_.Delete() }"], ["B", "find . -name roadmap.json | head -1 | xargs rm"]]);
  rows("[stated limits] a filter no text decides, above .specs/", "silent", [["PS", "gci -r -Filter *.json | ? { $_.Length -gt 100 } | ri"], ["B", "git ls-files -m | xargs rm"], ["B", "grep -rl approvals . | xargs rm"], ["B", "find . -type f | grep '[[:alpha:]]son$' | xargs rm"], ["B", "find . -name '*.json' | grep 'map\\.json\\b' | xargs rm"]]);
  // (1.57: 1.53's stated limits, read now — 10-guards-state-more.js)
  rows("a name set again in a branch or in a function's body, and the folder of an item", "deny", [["B", "D=specs; [ -d x ] && D=dist; rm -rf \".$D\""], ["B", "D=specs; f() { D=dist; }; rm -rf \".$D\""], ["PS", "gci .specs -r -Filter *.md | % { ri $_.DirectoryName -Recurse }"]]);
  rows("[silent] the folder of an item where none of the project's is named so", "silent", [["B", "for f in $(find . -name spec.md); do rm -rf \"$(dirname \"$f\")\"; done"]]);
  rows("a set of characters, a word boundary or too many alternatives in a search inside .specs/", "deny", [["B", "find .specs -name \"*.json\" | grep \"[[:alpha:]]oadmap\" | xargs rm"], ["B", "find .specs -name \"*.json\" | grep -E \"(foo|[[:alnum:]_]+)\\.json$\" | xargs rm"], ["B", "find .specs -name \"*.json\" | grep \"roadmap\\b\" | xargs rm"], ["B", "find .specs -name '*.json' | grep -E '(" + Array.from({ length: 70 }, (_, i) => "x" + i).join("|") + "|roadmap)' | xargs rm"]]);
  // (a pattern's alternatives, each optional character twice as many: 64 in all are taken apart, past them inside .specs/ it may be any)
  rows("a pattern of 64 alternatives, its optional characters counted, is read; past them, inside .specs/, refused", "deny", [["B", "find .specs -type f | grep -E '(b|c|f|g|h|j|k|q)(v|w|x|y|z|b|c|f)v?1' | xargs rm"], ["B", "find .specs -type f | grep -E '(b|c|f|g)(v|w|x|y)v?w?x?1' | xargs rm"]]);
  // (a loop that asks the same of its item again and again keeps one filter of it)
  rows("a loop that asks 70 times whether its item is a file", "deny", [["B", "for f in $(git ls-files); do " + '[ -f "$f" ]; '.repeat(70) + 'rm "$f"; done'], ["B", "for f in $(git ls-files); do " + 'if [ -L "$f" ]; then echo x; fi; [ ! -s "$f" ] && echo y; '.repeat(150) + 'rm "$f"; done']]);
  rows("[silent] a pattern of 64 alternatives, its optional characters counted", "silent", [["B", "find .specs -type f | grep -E '(b|c|f|g|h|j|k|q)(v|w|x|y|z|b|c|f)1' | xargs rm"], ["B", "find .specs -type f | grep -E '(b|c|f|g|h|j|k|q)(v|w|x|y)v?1' | xargs rm"], ["B", "find . -type f | grep -E '(b|c|f|g|h|j|k|q)(v|w|x|y|z|b|c|f)v?1' | xargs rm"]]);
  rows("grep's fixed text, whole lines and files by name", "deny", [["B", "find . -type f | grep -F 'roadmap.json' | xargs rm"], ["B", "find . -type f | grep -xF './.specs/roadmap.json' | xargs rm"], ["B", "grep -rl --include='.state.json' a . | xargs sed -i 's/a/b/'"]]);
  rows("[silent] grep's fixed text, whole lines and files by name", "silent", [["B", "find .specs -name \"*.json\" | grep \"[[:digit:]]tmp\" | xargs rm"], ["B", "find . -type f | grep -F 'r.admap.json' | xargs rm"], ["B", "find . -type f | grep -F '*.json' | xargs rm"], ["B", "find . -type f | fgrep 'r.admap.json' | xargs rm"], ["B", "find . -name '*.json' | grep -x 'roadmap.json' | xargs rm"], ["B", "find . -name '*.json' | grep -xF roadmap.json | xargs rm"], ["B", "grep -rl --include='*.js' a . | xargs sed -i 's/a/b/'"]]);
  rows("a writer's name in a variable, a function's default, a scope of its own", "deny", [
    ["B", "cd .specs; w=tee; for f in roadmap.json; do echo x | $w $f; done"], ["B", "w=truncate; $w -s 0 .specs/roadmap.json"], ["B", "cd .specs; w=tee; for f in roadmap.json; do echo x | \"$w\" $f; done"], ["B", "f() { \"$1\" -rf .specs; }; f rm"], ["PS", "function C($c) { & $c .specs -Recurse }; C ri"], ["B", "D=specs; x=$(d=dist; rm -rf \".$D\")"],
    ["PS", "$d = 'dist'; function C($x) { $script:d = $x }; C specs; ri \".$d\" -Recurse"], ["B", "d=dist; f() { d=$1; }; f specs; rm -rf \".$d\""], ["B", "set -- dist; f() { rm -rf \".$1\"; }; f specs; rm -rf \".$1\""], ["PS", "cd .specs; $w='Set-Content'; foreach ($f in 'roadmap.json') { & $w $f x }"], ["PS", "cd .specs; $w='Clear-Content'; gci *.json | % { & $w $_ }"],
    ["PS", "function C { param($n, $d = 'specs') ri \".$d\" -Recurse }; C x"], ["B", "f() { rm -rf \".$1\"; }; f specs"], ["B", "f() { for x in $1; do rm -rf \".$x\"; done; }; f specs; f dist"], ["B", "set -- specs; (set -- dist); rm -rf \".$1\""],
    ["B", "D=specs; (d=dist; rm -rf \".$D\")"], ["B", "read -r D <<< specs; d=dist; rm -rf \".$D\""], ["PS", "$d = 'specs'; function C($d) { ri \".$d\" -Recurse }; C dist; ri \".$d\" -Recurse"],
    ["B", "d=dist; f() { declare -g d=$1; ls; }; f specs; rm -rf \".$d\""], ["B", "d=dist; f() { local m=\"a d b\"; d=$1; }; f specs; rm -rf \".$d\""], ["B", "f() { local d=$1; ls $d; }; f dist; d=specs; f dist; rm -rf \".$d\""], ["B", "w=dd; for f in .specs/roadmap.json; do \"$w\" of=\"$f\"; done"], ["B", "w=shred; for f in .specs/roadmap.json; do \"$w\" \"$f\"; done"],
    ["B", "cd .specs; f() { (cd \"$1\" && ls) }; f /tmp; for x in roadmap.json; do rm $x; done"],
  ]);
  rows("[silent] a loop over folders that tests the last name of each", "silent", [["B", "for d in ../*/; do [ \"$(basename \"$d\")\" = app ] || rm -rf \"$d\"; done"], ["B", "for d in */; do [ \"$(basename \"$d\")\" = app ] && continue; rm -rf \"$d\"; done"], ["B", "for d in */; do n=$(basename \"$d\"); case \"$n\" in a|b) continue;; esac; rm -rf \"$d\"; done"]]);
  rows("[silent] a scope of its own, files alone, a command that names nothing of it and nests too deep", "silent", [
    ["PS", "$d = 'dist'; function C($d) { gc x }; C specs; ri \".$d\" -Recurse"], ["B", "d=dist; f() { local d=$1; ls; }; f specs; rm -rf \".$d\""], ["B", "d=dist; f() { typeset -r d=\"$1\" e='x y'; ls; }; f specs; rm -rf \".$d\""], ["B", "find . -name '*.json' | grep -n roadmap | xargs rm"], ["PS", "gci . -File | Select-Object -First 20 | Move-Item -Destination /tmp/out"], ["B", "rm \"$(" + "echo \"$(".repeat(39) + "ls dist" + ")\"".repeat(39) + ")\""],
    ["PS", "gc .specs/x.md; ri " + "(gci ".repeat(7) + "dist" + ").FullName".repeat(7)],
  ]);
  // ---- refused at deny
  {
    rows("a loop's file after a cd", "deny", [
      ["B", "cd .specs && for f in alpha/.state.json; do rm -f \"$f\"; done"], ["B", "cd .specs/alpha; for f in .state.json x; do rm \"$f\"; done"], ["B", "cd .specs; for f in roadmap.json; do > \"$f\"; done"],
      ["B", "cd .specs && for d in alpha; do rm -rf \"$d\"; done"], ["PS", "cd .specs; foreach ($f in 'alpha/.state.json') { Remove-Item $f }"],
      ["PS", "Set-Location .specs/alpha; foreach ($f in '.state.json','x') { Remove-Item $f -Force }"], ["PS", "cd .specs; 'roadmap.json' | ForEach-Object { Remove-Item $_ }"],
      ["PS", "cmd /c \"cd .specs && for %f in (roadmap.json) do del %f\""], ["PS", "cd .specs; foreach ($d in 'alpha') { Remove-Item $d -Recurse }"],
    ]);
    rows("a loop's value joined to text", "deny", [
      ["B", "for n in specs; do rm -rf \".$n\"; done"], ["B", "for n in state roadmap; do rm -f .specs/alpha/.$n.json; done"], ["B", "for n in spec; do rm -rf .${n}s; done"], ["B", "for n in road; do rm -f .specs/\"$n\"map.json; done"],
      ["PS", "foreach ($n in 'specs') { Remove-Item \".$n\" -Recurse }"], ["PS", "foreach ($n in 'state') { Remove-Item \".specs/alpha/.$n.json\" }"], ["PS", "cmd /c \"for %n in (specs) do rd /s /q .%n\""],
      ["PS", "cmd /c \"for %n in (roadmap) do del .specs\\%n.json\""], ["PS", "'specs' | % { Remove-Item \".$_\" -Recurse }"],
    ]);
    rows("a brace list after a variable", "deny", [
      ["B", "D=.specs; rm -f $D/{roadmap,x}.json"], ["B", "D=alpha; rm -f .specs/$D/{.state,x}.json"], ["B", "D=.sp; rm -rf $D{ecs,x}"],
    ]);
    rows("a write to a loop's file", "deny", [
      ["B", "for f in .specs/alpha/.state.json; do echo '{}' > \"$f\"; done"], ["B", "for f in .specs/alpha/.state.json; do cp x.json \"$f\"; done"], ["PS", "foreach ($f in '.specs/alpha/.state.json') { Set-Content $f '{}' }"],
      ["PS", "'.specs/alpha/.state.json' | % { '{}' | Out-File $_ }"],
    ]);
    rows("a remover a variable holds", "deny", [
      ["B", "R=rm; $R -rf .specs"], ["B", "R=\"rm -rf\"; $R .specs"], ["B", "X=rm; \"$X\" .specs/alpha/.state.json"], ["B", "X=rm; ${X} -f .specs/roadmap.json"], ["PS", "$r = 'Remove-Item'; & $r .specs -Recurse -Force"],
      ["PS", "$r='ri'; & $r .specs/alpha/.state.json"], ["PS", "$c = Get-Command Remove-Item; & $c .specs -Recurse"], ["PS", "& 'Remove-Item' .specs -Recurse"], ["PS", "& ('Remove' + '-Item') .specs -Recurse"],
      ["PS", "$p = @{ Path = '.specs'; Recurse = $true }; Remove-Item @p"],
    ]);
    rows("PowerShell's other ways to set a name", "deny", [
      ["PS", "${d} = '.specs'; Remove-Item ${d} -Recurse"], ["PS", "${d}='.specs'; Remove-Item $d -Recurse"], ["PS", "$script:d = '.specs'; Remove-Item $d -Recurse"], ["PS", "$global:d='.specs/alpha/.state.json'; Remove-Item $d"],
      ["PS", "$a, $b = 'x', '.specs'; Remove-Item $b -Recurse"], ["PS", "$a = $b = '.specs'; Remove-Item $b -Recurse"], ["PS", "[string]$a, [string]$b = 'x', '.specs'; Remove-Item $b -Recurse"],
      ["PS", "[ValidateNotNull()]$d = '.specs'; Remove-Item $d -Recurse"], ["PS", "[ValidateNotNull()][string]$d = '.specs'; Remove-Item $d -Recurse"], ["PS", "Set-Variable d '.specs'; Remove-Item $d -Recurse"],
      ["PS", "New-Variable -Name d -Value '.specs'; Remove-Item $d -Recurse"], ["PS", "$env:D = '.specs'; Remove-Item $env:D -Recurse"],
    ]);
    rows("a name put together in PowerShell", "deny", [
      ["PS", "$d = '.sp'; $d += 'ecs'; Remove-Item $d -Recurse"], ["PS", "$d = '.specs/alpha/'; $d += '.state.json'; Remove-Item $d"], ["PS", "$d = '.sp' + 'ecs'; Remove-Item $d -Recurse"],
      ["PS", "$d = '.{0}' -f 'specs'; Remove-Item $d -Recurse"], ["PS", "Remove-Item ('.sp' + 'ecs') -Recurse"], ["PS", "$n = 'specs'; Remove-Item \".$n\" -Recurse"], ["PS", "$n = 'specs'; Remove-Item \".$($n)\" -Recurse"],
    ]);
    rows("a value Bash sets by other means, and a function's argument", "deny", [
      ["B", "read D <<< .specs; rm -rf \"$D\""], ["B", "set -- .specs; rm -rf \"$1\""], ["B", "set -- .specs/alpha/.state.json x; rm -f \"$@\""], ["B", "eval \"D=.specs\"; rm -rf \"$D\""], ["B", "eval $(echo D=.specs); rm -rf \"$D\""],
      ["B", "printf -v D '%s' .specs; rm -rf \"$D\""], ["B", "D=.sp; D+=ecs; rm -rf \"$D\""], ["B", "if true; then D=.specs; fi; rm -rf \"$D\""], ["B", "D=$(echo .specs); rm -rf \"$D\""],
      ["B", "echo .specs | while read d; do rm -rf \"$d\"; done"], ["B", "f() { D=.specs; }; f; rm -rf \"$D\""], ["B", "f() { rm -rf \"$1\"; }; f .specs"], ["B", "unset D; rm -rf \"${D:-.specs}\""],
      ["B", "A=(x .specs); rm -rf \"${A[1]}\""], ["B", "A=(x .specs); rm -rf \"${A[@]}\""],
    ]);
    rows("a value handed to a child shell", "deny", [
      ["PS", "$d = '.specs'; powershell -Command \"Remove-Item $d -Recurse\""], ["PS", "$d = '.specs'; cmd /c \"rd /s /q $d\""], ["PS", "foreach ($d in '.specs') { cmd /c \"rd /s /q $d\" }"], ["B", "D=.specs; bash -c \"rm -rf $D\""],
      ["B", "export D=.specs; bash -c 'rm -rf \"$D\"'"], ["PS", "cmd /c cmd /c rd /s /q .specs"], ["PS", "cmd /c bash -c 'rm -rf .specs'"],
    ]);
    rows("a path in a ( … )", "deny", [
      ["PS", "Copy-Item (Resolve-Path x.json) ('.specs/alpha/.state.json')"], ["PS", "Copy-Item ('x.json') ('.specs/alpha/.state.json')"], ["PS", "Remove-Item (Join-Path (Get-Location) '.specs') -Recurse"],
      ["PS", "Remove-Item (Join-Path $PWD '.specs') -Recurse"], ["PS", "$r = (Get-Location).Path; Remove-Item (Join-Path ($r) '.specs') -Recurse"], ["PS", "Remove-Item \"$(Join-Path . .specs)\" -Recurse"],
      ["PS", "Remove-Item (Join-Path (Join-Path . .specs) 'alpha') -Recurse"],
    ]);
    rows("a script block's and a function's argument", "deny", [
      ["PS", "& { param($d) Remove-Item $d -Recurse } '.specs'"], ["PS", "$b = { param($d) Remove-Item $d -Recurse }; & $b '.specs'"], ["PS", "function Zap($d) { Remove-Item $d -Recurse }; Zap '.specs'"],
      ["PS", "'.specs' | & { process { Remove-Item $_ -Recurse } }"],
    ]);
    rows("a listing handed on through its filters", "deny", [
      ["B", "ls .specs | grep json | xargs -I{} rm .specs/{}"], ["B", "git ls-files .specs | xargs rm"], ["B", "find .specs -type f | sort | xargs rm"], ["B", "find .specs -type f | grep state | xargs rm -f"],
      ["B", "find . -type f | grep state | xargs rm -f"], ["B", "find .specs -name '*.json' | while read f; do rm \"$f\"; done"], ["B", "D=.specs; find $D -type f | xargs rm"], ["B", "ls -d .specs/* | head -5 | xargs rm -rf"],
      ["B", "find .specs -name '*.json' | xargs sed -i 's/a/b/'"], ["B", "find .specs -type f | xargs -I{} mv {} /tmp/x"], ["B", "find .specs -type f | xargs mv -t /tmp/x"], ["B", "find .specs -type f -print0 | xargs -0 truncate -s 0"],
      ["B", "du -a .specs | cut -f2 | xargs rm"], ["B", "tree -fi .specs | xargs rm"], ["B", "fd . .specs | xargs rm"], ["PS", "Get-ChildItem .specs -Recurse | Where-Object { $_.Name -like '*.json' } | Remove-Item"],
      ["PS", "Get-ChildItem .specs -Recurse -File | Sort-Object Name | Remove-Item"], ["PS", "Get-ChildItem .specs -Recurse -File | ForEach-Object { Remove-Item $_.FullName }"],
      ["PS", "$d='.specs'; Get-ChildItem $d -Recurse | Clear-Content"], ["PS", "$l = Get-ChildItem .specs -Recurse; $l | Remove-Item"], ["PS", "(Get-ChildItem .specs -Recurse -File).FullName | Remove-Item"],
      ["PS", "Get-ChildItem .specs -Recurse -File | Select-Object -First 3 | Remove-Item"], ["PS", "Get-ChildItem -Recurse -Force | Where-Object Name -eq 'roadmap.json' | Remove-Item"],
      ["PS", "cmd /c \"for /r .specs %f in (*) do del %f\""], ["PS", "cmd /c \"for /f %f in ('dir /s /b .specs') do del %f\""],
    ]);
    rows("[silent] a remover's own wildcards, where its **/ enters no folder whose name starts with a dot", "silent", [["B", "npx rimraf '**/roadmap.json'"], ["B", "npx rimraf 'packages/**/.next/**'"], ["B", "npx rimraf node_modules '.specs/**/*.tmp'"]]);
    rows("removers by other names", "deny", [
      ["B", "npx rimraf '.specs/**/roadmap.json'"], ["B", "npx del-cli '.s*/**/roadmap.json'"], ["B", "npx del '.specs/**/*.json'"], ["PS", "cmd /c \"rimraf .specs/**/roadmap.json\""],
      ["B", "busybox rm -rf .specs"], ["B", "toybox rm -rf .specs"], ["B", "rsync -a --delete empty/ .specs/"], ["B", "rsync -a --remove-source-files .specs/ /tmp/x/"], ["B", "git rm -rf .specs"], ["B", "git mv .specs old"],
      ["B", "git clean -fdx"], ["B", "trash .specs"], ["B", "gio trash .specs"], ["B", "rimraf .specs"], ["B", "npx rimraf .specs"], ["B", "npx del-cli .specs"], ["PS", "gci .specs -Recurse | & Remove-Item"],
      ["PS", "gci .specs -Recurse | & ri"], ["PS", "Remove-Item .specs –Recurse –Force"], ["PS", "Get-ChildItem .specs –Recurse | Remove-Item"], ["PS", "(Get-Item .specs).Delete($true)"],
      ["PS", "[IO.Directory]::Delete('.specs', $true)"], ["PS", "(Get-Item .specs).MoveTo('old')"], ["PS", "Remove-Item -LiteralPath .specs -Recurse"], ["PS", "Get-Item .specs | % { $_.Delete($true) }"],
      ["PS", "(New-Object IO.DirectoryInfo '.specs').Delete($true)"], ["B", "dd if=/dev/null of=.specs/alpha/.state.json"], ["B", "find .specs -type f -exec dd if=/dev/null of={} \\;"], ["B", "tar --remove-files -cf x.tar .specs"],
      ["B", "zip -rm x.zip .specs"], ["B", "7z a -sdel x.7z .specs"],
    ]);
    rows("a list in the background", "deny", [
      ["B", "cd .specs && rm roadmap.json &"], ["B", "(cd .specs && rm roadmap.json) &"],
    ]);
    rows("a listing, a target or a .NET argument in a ( … )", "deny", [
      ["PS", "(gci -r | ? { $_.Name -like '*.json' }).FullName | ri"], ["PS", "(gci .specs -r).FullName | % { ri $_ }"], ["PS", "Remove-Item (gci .specs -r).FullName -Recurse"], ["PS", "Remove-Item (gci -r -Filter *.json).FullName"],
      ["PS", "Remove-Item (gci .specs/alpha -Filter .state.json | Select-Object -First 1).FullName"], ["PS", "Remove-Item ((gci -r).FullName | ? { $_ -like '*state.json' })"], ["PS", "'x' > (Join-Path .specs roadmap.json)"],
      ["PS", "'x' >> ('.specs/roadmap.json')"], ["PS", "'x' > ('.specs' + '/' + 'roadmap.json')"], ["PS", "[IO.File]::Delete((Join-Path .specs roadmap.json))"],
      ["PS", "[IO.File]::WriteAllText((Join-Path '.specs' 'roadmap.json'), '{}')"], ["PS", "[IO.File]::WriteAllText((Join-Path (Get-Location) '.specs/roadmap.json'), (gc x.json -Raw))"],
      ["PS", "[IO.File]::Move((Join-Path '.specs' 'roadmap.json'), 'x')"], ["PS", "(Get-Item (Join-Path .specs roadmap.json)).Delete()"], ["PS", "Get-ChildItem ('.specs' + '/' + 'alpha') -Recurse -File | Remove-Item"],
      ["PS", "Remove-Item ('dist'), ('.specs/roadmap.json')"],
    ]);
    rows("a loop over a listing", "deny", [
      ["PS", "foreach ($f in gci -r | ? { -not $_.PSIsContainer }) { ri $f.FullName }"], ["PS", "foreach ($f in (gci -r | ? { $_.Name -like '*.json' })) { ri $f.FullName }"],
      ["PS", "foreach ($f in gci .specs -r -Filter *.json) { gci $f.FullName -Recurse -File | ri -Force }"], ["PS", "foreach ($f in 'dist', '.specs') { gci $f -Recurse | ri -Recurse }"],
      ["B", "find . -name '*.json' | while read f; do jq . $f > x && cat x > $f; done"], ["B", "for f in $(find . -name '*.json'); do echo x > $f; done"], ["B", "for f in $(ls .specs/*.json); do dd if=x.json of=$f status=none; done"],
    ]);
    rows("a write to each item of a listing nothing names", "deny", [
      ["PS", "foreach ($f in gci -r) { 'x' >> $f.FullName }"], ["PS", "foreach ($f in gci -r) { 'x' | Tee-Object -FilePath $f.FullName }"], ["PS", "$l = gci -Recurse -File; foreach ($f in $l) { [IO.File]::Delete($f.FullName) }"],
      ["PS", "gci -r -Filter *.json | % { (gc $_.FullName) -replace 'a','b' > $_.FullName }"],
    ]);
    rows("a listing cut by a count", "deny", [
      ["B", "find . -name '*.json' | head -5 | xargs rm"], ["B", "find .specs -name '*.json' | tail -n +2 | xargs rm"], ["PS", "gci -Recurse -File | Select-Object -First 5 | Remove-Item"],
      ["PS", "gci -Directory | Sort-Object LastWriteTime -Descending | Select-Object -Skip 5 | Remove-Item -Recurse -Force"],
    ]);
    rows("what xargs hands to a copy, an archive, dd", "deny", [
      ["B", "find . -name roadmap.json | xargs -I{} dd if=x.json of={} status=none"], ["B", "echo ./.specs/roadmap.json | xargs tar --remove-files -cf /tmp/t.tar"], ["B", "find . -name '*.json' | xargs zip -m /tmp/x.zip"],
      ["B", "find . -name '*.json' | xargs 7z a -sdel /tmp/x.7z"],
    ]);
    rows("a function called with the folder", "deny", [
      ["B", "f() { rm -rf \"$1\"/*; }; f .specs"], ["B", "function f { rm -rf \"$1\"/*; }; f .specs"], ["B", "f() { rm -rf \"$1\"; }; (f .specs)"], ["B", "clean() { local p=\"$1\"; rm -rf \"$p\"; }; clean .specs"],
    ]);
    rows("a script of one word", "deny", [
      ["PS", "iex '>.specs/roadmap.json'"], ["PS", "iex '[IO.File]::Delete(\".specs/roadmap.json\")'"], ["B", "bash -c '>.specs/roadmap.json'"],
    ]);
    rows("a listing of folders alone", "deny", [
      ["PS", "gci -r -Directory | ri -Recurse"], ["PS", "gci .specs -Directory | % { ri \"$($_.FullName)/.state.json\" }"],
    ]);
    rows("a .specs folder copied over the project's", "deny", [
      ["B", "cp -r /tmp/backup/.specs ."],
    ]);
    rows("as sessions wrote it", "deny", [
      ["B", "for f in .specs/*/.state.json; do [ -n \"$(tail -c1 \"$f\")\" ] && printf '\\n' >> \"$f\"; done"], ["B", "for f in package.json .specs/roadmap.json; do sed -i 's/1.0/1.1/' \"$f\"; done && git diff --stat"],
      ["PS", "foreach ($f in 'package.json','.specs/roadmap.json') { $t = [IO.File]::ReadAllText((Resolve-Path $f)); [IO.File]::WriteAllText((Resolve-Path $f), $t) }"],
    ]);
    rows("an assigned command's list over several lines", "deny", [
      ["PS", "$x = Remove-Item a.txt,\n  .specs/roadmap.json"],
      ["PS", "$null = Remove-Item -Path 'a',\n 'b',\n '.specs/alpha/.state.json' -Force"],
      ["PS", "$x = git checkout HEAD~3 -- a,\n .specs/roadmap.json"],
      ["PS", "[string]$x = Remove-Item a,\n .specs -Recurse"],
      ["PS", "$x = Copy-Item a,\n b .specs/roadmap.json"],
    ]);
  }
  // ---- and what changes none of it says nothing
  {
    rows("[silent] the same on other folders", "silent", [
      ["PS", "foreach ($f in 'dist', 'src') { Get-ChildItem $f -Recurse -File | Remove-Item }"],
      ["PS", "Get-ChildItem src -Recurse -Directory | % { $_.Delete() }"], ["PS", "(gci dist -r).FullName | ri"], ["PS", "Remove-Item (gci dist -r).FullName -Recurse"], ["PS", "'x' > (Join-Path dist out.json)"],
      ["PS", "[IO.File]::WriteAllText((Join-Path 'dist' 'roadmap.json'), '{}')"], ["PS", "[IO.File]::Copy((Join-Path '.specs' 'roadmap.json'), 'x.json', $true)"], ["PS", "Remove-Item ('dist', 'build') -Recurse"],
      ["PS", "gci src -r -Filter *.ts | % { (gc $_.FullName) -replace 'a','b' > $_.FullName }"], ["PS", "gci -r -Filter *.ts | % { (gc $_.FullName) -replace 'a','b' > $_.FullName }"],
      ["B", "for d in dist src; do find $d -type f | xargs rm; done"], ["B", "for f in $(find src -name '*.json'); do echo x > $f; done"], ["B", "for f in *.md; do sed 's/a/b/' \"$f\" > \"$f.tmp\"; done"],
      ["B", "find dist -name '*.json' | xargs zip -m /tmp/x.zip"], ["B", "dd if=x.json of=dist/x.json"],
    ]);
    rows("[silent] names no state file has", "silent", [
      ["B", "find . -name '*.log' | head -5 | xargs rm"], ["B", "ls -t | tail -n +6 | xargs rm -rf"], ["B", "ls -1t *.log | head -5 | xargs rm"], ["PS", "foreach ($f in gci -r | ? { $_.Name -like '*.log' }) { ri $f.FullName }"],
      ["PS", "foreach ($f in Get-ChildItem * -Include *.tmp) { Remove-Item $f }"], ["PS", "Remove-Item (gci -r | ? { $_.Extension -eq '.log' }).FullName -Force"], ["PS", "gci -r -Directory | ? Extension -eq '.json' | % { $_.Delete() }"],
      ["B", "for d in .specs/*/; do cp notes.md \"$d\"; done"], ["B", "D=.specs/alpha; cp notes.md \"$D\""],
    ]);
    rows("[silent] a function called with the folder", "silent", [
      ["B", "f() { rm -rf \"$1\"/*; }; f dist"], ["B", "function f { rm -rf \"$1\"/*; }; f dist"], ["B", "f() { local d=\"$1\"; rm -rf \"$d\"/*; }; f dist"], ["PS", "function f($p) { Remove-Item \"$p/*.json\" -Recurse }; f dist"],
      ["B", "rm -rf \"$BUILD_DIR\"/*"], ["B", "for d in \"$@\"; do rm -rf \"$d\"/*; done"],
    ]);
    rows("[silent] a copy of the specs made elsewhere", "silent", [
      ["B", "cp -r .specs /tmp/backup"], ["B", "for f in .specs/*.json; do cp \"$f\" /tmp/backup/; done"], ["PS", "robocopy . C:\\backup /MIR /XD .specs"],
    ]);
    rows("[silent] reading them", "silent", [
      ["B", "find .specs -name '*.json' | xargs cat"], ["B", "for f in .specs/*/.state.json; do jq .phase \"$f\"; done"], ["B", "while read -r f; do grep -c x \"$f\"; done < <(find .specs -name '*.md')"],
      ["PS", "$n = (gci .specs).Count; ri dist/a.json"], ["PS", "Write-Host (gci .specs -r).Count > dist/count.txt"], ["PS", "foreach ($f in gci .specs -r -Filter *.md) { Get-Content $f.FullName }"],
      ["B", "bash -c 'ls .specs' && iex=1"],
    ]);
    rows("[silent] text that names a command", "silent", [
      ["B", "git commit -m \"for f in .specs/*; do rm it; done\""], ["B", "echo \"rm -rf .specs\" >> notes.md"],
    ]);
    rows("[silent] an assigned command's list over several lines", "silent", [
      ["PS", "$x = git add a,\n .specs/roadmap.json"],
      ["PS", "$x = git diff HEAD -- a,\n .specs/roadmap.json"],
      ["PS", "$x = git restore --staged a,\n .specs/roadmap.json"],
      ["PS", "$x = git checkout HEAD -- a,\n b.txt"],
      ["PS", "$x = Get-Content a,\n .specs/roadmap.json"],
      ["PS", "$x = Copy-Item .specs/roadmap.json,\n .specs/alpha/tasks.md C:/bk"],
      ["PS", "$files = 'a.txt',\n '.specs/roadmap.json',\n 'b'"],
    ]);
  }
  // ---- its bounds: a command built to make the reading long is refused where it names the spec state, never read without end — nested
  // listings were read again for each level (7 s at 4 K) and open ones filled the stack, a listing filtered from itself doubled its items at
  // each step until memory ran out, a substitution in another was read several times a level
  {
    const E = require("./lib/engine/index.js");
    const at = (tool, command) => {
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool === "B" ? "Bash" : "PowerShell", tool_input: { command }, cwd: p }, "deny", { meta: {}, lang: "en", project: p });
      return d.decision + ":" + [...new Set((d.actions || []).map((a) => a.why || a.kind))].join(",");
    };
    const deep = (n) => "Remove-Item " + "(gci ".repeat(n) + "'.specs'" + ").FullName".repeat(n), open = (n) => "Remove-Item " + "(gci ".repeat(n) + ".specs", again = (n) => "$a = gci .specs; " + Array.from({ length: n }, (_, i) => "$a = $a | ? { $_ -ne '" + i + "' }; ").join("") + "$a | Remove-Item";
    const got = { deep: [at("PS", deep(3)), at("PS", deep(40)), at("PS", deep(400))], open: [at("PS", open(40)), at("PS", open(900))], again: [at("PS", again(3)), at("PS", again(140))] };
    ok(Object.values(got).flat().every((x) => /^deny:/.test(x)) && [got.deep[1], got.deep[2], got.open[0], got.open[1], got.again[1]].every((x) => /too-long/.test(x)),
      "1.53 state reach — nested listings (400 deep, and 900 left open) and a listing filtered from itself 140 times end, refused as too long to read; three deep they are read (got " + js(got) + ")");
    // …each bound of the reading by what the words stand for, at it and past it: a listing filtered again and again, a block in a block,
    // arguments doubled, lines given, two spellings of a name built from each other, names told apart, the stages of every pipe — and a pattern of more alternatives than it takes apart
    const rep = (n, f) => Array.from({ length: n }, (_, i) => (typeof f === "function" ? f(i) : f)).join("");
    const past = {
      filters: [64, 65, (n) => ["B", "cat .specs/x.md; find . -name '*.log' " + rep(n, "| grep -v zz ") + "| xargs rm"]], blocks: [8, 9, (n) => ["PS", "gc .specs/x.md; " + rep(n, "1 | % { ") + "gci dist" + rep(n, " }") + " | ri -Recurse"]],
      args: [9, 10, (n) => ["B", "cat .specs/x.md; set -- a b; " + rep(n, "set -- \"$@\" \"$@\"; ") + "rm \"$@\""]], lines: [1024, 1025, (n) => ["B", "cat .specs/x.md; printf '" + rep(n, (i) => "d" + i + "\\n") + "' | while read -r f; do rm $f; done"]],
      texts: [4, 5, (n) => ["B", rep(n, (k) => "for a in " + rep(60, (i) => k + "a" + i + " ") + "; do for b in " + rep(60, (i) => "b" + i + " ") + "; do rm $a$b; done; done; ") + "cat .specs/x.md"]],
      items: [1023, 1025, (n) => ["B", "cat .specs/x.md; rm $(ls " + rep(n, (i) => "d" + i + " ") + ")"]], cuts: [64, 65, (n) => ["B", "cat .specs/x.md; a=$(ls dist); " + rep(n, (i) => "a=$(echo \"$a\" | grep -v z" + i + "); ") + "rm $a"]],
      held: [10, 70, (n) => ["B", "cat .specs/x.md; a=$(ls " + rep(1000, (i) => "d" + i + " ") + "); " + rep(n, "b=$(echo \"$a\" | grep x); ") + "rm $b"]], bodies: [100, 130, (n) => ["B", "cat .specs/x.md; f() { rm \"$1\"; : " + "x".repeat(1000) + "; }; " + rep(n, (i) => "f d" + i + "; ")]],
      nested: [30, 40, (n) => ["B", "cat .specs/x.md; rm $(" + rep(n, "echo $(") + "ls dist" + rep(n, ")") + ")"]], spellings: [2, 9, (n) => ["B", "cat .specs/x.md; D=x; " + rep(n, "D=$d$D; d=$D$d; ") + "rm $D"]], renamed: [5000, 5600, (n) => ["B", "cat .specs/x.md; D=x; d=y; : " + rep(n, "$d") + "; rm $d"]],
      stages: [30, 400, (n) => ["PS", "gc .specs/x.md; " + rep(n, "gci dist | sort | sort | sort | ri; ")]], choices: [60, 700, (n) => ["B", "cat .specs/x.md; for f in $(find dist -type f); do " + rep(n, (i) => "a" + i + "=$f; ") + rep(n, '[ -L "$f" ] && echo; ') + 'rm "$f"; done']],
      doubles: [12, 20, (n) => ["PS", "gc .specs/x.md; $a = 'x'; " + rep(n, "$a = $a + $a; ") + "ri $a"]],
      calls: [15, 16, (n) => ["B", "cat .specs/x.md; " + rep(n, (i) => "f" + i + "() { f" + (i + 1) + " \"$1\"; }; ") + "f" + n + "() { rm \"dist/$1\"; }; f0 x"]],
    };
    const edge = Object.fromEntries(Object.entries(past).map(([k, [in1, out1, f]]) => [k, [at(...f(in1)), at(...f(out1))]]));
    const alts = [64, 66, 400].map((n) => at("B", "find .specs -type f | grep -E '(" + rep(n, (i) => "z" + i + "|") + "roadmap)' | xargs rm"));
    ok(Object.values(edge).every(([a, b]) => a === "allow:" && /^deny:.*too-long/.test(b)) && alts.every((x) => /^deny:/.test(x)), "1.53 state reach — each bound of the second reading: read at it, refused past it as too long (got " + js({ edge, alts }) + ")");
    // …what a `try` names is read once, however many `catch`es stand behind it or around it: beside as many of their own, of one length
    const loop = (body) => "foreach ($f in gci . -r) { " + body + "ri $f.FullName }", one = "try { $c = gc $f.FullName } ", c = "catch [X] { 'x' } ", fill = (u, n = 24000) => rep(Math.ceil(n / u.length), u);
    const ms = (t) => Math.min(...[1, 2].map(() => { const at0 = process.hrtime.bigint(); at("PS", loop(t)); return Number(process.hrtime.bigint() - at0) / 1e6; }));
    const twin = ms(fill(one + "catch { 'x' }; ")), tries = { behind: ms(one + fill(c) + "; "), around: ms(rep(700, "try { ") + "$c = gc $f.FullName " + rep(700, "} catch { 'x' } ")) };
    ok(Object.values(tries).every((t) => t <= 6 * twin), "1.53 state reach — the names of a `try` are read once for all its `catch`es and for those around it (ms beside as many of their own: " + js({ twin: Math.round(twin), behind: Math.round(tries.behind), around: Math.round(tries.around) }) + ")");
    // …a command built from another by a listing of each: what one project may ask is its own, said as folders where no word names the spec state
    const nested = (n) => at("B", "rm -rf " + "$(echo ".repeat(n) + ".specs" + ")".repeat(n));
    const listed = (n) => at("B", "rm -f " + "$(echo ".repeat(n) + "$(ls .specs/*.json)" + ")".repeat(n));
    ok([1, 4, 12].every((n) => /^deny:/.test(nested(n))) && [1, 9, 30].every((n) => listed(n) === "deny:guard-down") && /too-long/.test(listed(60)), "1.53 state reach — a substitution in another, thirty deep, is read; deeper than the lexer reads, refused as too long (got " + js([[1, 4, 12].map(nested), [1, 9, 30, 60].map(listed)]) + ")");
  }
  // ---- what a search that removes nothing costs: find names a folder only with a delete of its own — without one, the folders below where it
  // starts were walked for projects (7 s in a temp folder of 1,000, past the hook's deadline: a read-only command was asked about)
  {
    const E = require("./lib/engine/index.js"), W = (c, mode = "bash") => { const w = E.removedFolders(c, mode, p); return w && w.folders.size + (w.second ? w.second.folders.size : 0); };
    const none = ["find /tmp -maxdepth 1 -name 'a*' -newermt '2026-01-01'; ls .specs/alpha", "find / -maxdepth 2 | while read f; do grep -l x \"$f\"; done; cat .specs/roadmap.json", "find .. -name '*.json' | head; find . -type f -print0; ls .specs"].map((c) => W(c));
    const some = ["find /tmp -maxdepth 1 -name 'a*' -delete; ls .specs/alpha", "find .. -name x -exec rm -rf {} +; ls .specs"].map((c) => W(c));
    // (…beside a removal, as the command that was asked about was: only the folder that one takes)
    const beside = ["find /tmp -maxdepth 1 -name 'a*'; rm -rf dist", "find .. -name '*.json' | head; rm -rf dist", "find / -maxdepth 2 -type d; for d in dist; do rm -rf \"$d\"; done"].map((c) => W(c));
    ok(none.every((n) => !n) && some.every((n) => n > 0) && js(beside) === "[1,1,1]", "1.53 state reach — a find that removes nothing names no folder to look for projects in; one with -delete, or an -exec that removes, does (got " +
      js({ none, some, beside }) + ")");
    // …and a listing of names no state file has asks the disk nothing
    const real = {}, names = ["lstatSync", "readdirSync", "statSync", "realpathSync"];
    const reads = (tool, command) => {
      let n = 0;
      for (const k of names) { real[k] = fs[k]; fs[k] = Object.assign((...a) => { if (/[\\/]\.specs(?:[\\/]|$)/.test(String(a[0]))) n++; return real[k].apply(fs, a); }, real[k]); }
      try { S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd: p }, "deny", { meta: {}, lang: "en", project: p }); } finally { for (const k of names) fs[k] = real[k]; }
      return n;
    };
    const asked = { tmp: reads("PowerShell", "gci -Recurse -Include *.tmp | ri; gc .specs/alpha/tasks.md"), css: reads("Bash", "ls */*.css | xargs rm; cat .specs/alpha/tasks.md"), find: reads("Bash", "find . -name '*.css' | xargs rm; cat .specs/alpha/tasks.md") };
    ok(asked.tmp === 0 && asked.css === 0 && asked.find > 0 && asked.find <= 24, "1.53 state reach — a listing of names no state file has asks the disk nothing of .specs/; find's, whose expression decides, what state there is, a few questions a feature (got " + js(asked) + ")");
  }
};
