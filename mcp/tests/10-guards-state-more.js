"use strict";
// Guards and hooks — the approval guard's third reading (1.57, shell-more.js): the folder of an item a listing gives, an expansion's operator, what a function, a block or a list of commands prints, a name set again in a branch, PowerShell's other ways to run a block for each item.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

// fixtures/state-more.json: each class with its harmless neighbours ("B | …" Bash, "PS | …" PowerShell; "B@.. | …": run in the folder above the
// project's). Each was run for real (Bash 5 and PowerShell 7, in a container): the refused ones change the spec state — the files the after-check
// keeps, or a feature's documents, which it does not —, the silent ones do not. The reading adds to the two before it (1.52, 1.53): it takes none
// of theirs away.
exports.run = async ({ ok, skip, S, tmp, hookIn, require, __dirname }) => {
  const js = JSON.stringify, AH = path.join(__dirname, "..", "hooks", "approval-hook.js"), E = require("./lib/engine/index.js");
  const box = path.join(tmp, "state-more"), p = path.join(box, "ws", "proj"), env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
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
    const wrong = list.map((l) => { const m = /^(B|PS)(?:@(\S+))? \| ([\s\S]+)$/.exec(l); return [judge(m[1], m[3], m[2] ? path.join(p, m[2]) : p), l]; }).filter((r) => r[0] !== want);
    ok(wrong.length === 0, "1.57 state reach — " + (want === "deny" ? "" : "[" + want + "] ") + name + " (" + list.length + " commands, " + want + "; wrong: " + js(wrong) + ")");
  };
  for (const [name, group] of Object.entries(require(path.join(__dirname, "tests", "fixtures", "state-more.json")))) for (const want of ["deny", "silent"]) rows(name, want, group[want]);
  // …the folder the command runs in reached through a link: the projects below are known by their real path
  {
    const via = path.join(box, "via");
    let why = null;
    try { fs.symlinkSync(path.join(box, "ws"), via, "junction"); } catch (e) { why = e.code || String(e); }
    if (why) skip("1.57 state reach — a project below a folder reached through a link", "no links here (" + why + ")");
    else {
      const list = [["deny", "for f in $(find . -name .state.json); do rm -f $f; done"], ["deny", "for f in */.specs/*/.state.json; do rm -rf ${f%/*}; done"], ["deny", "find . -name package.json | xargs dirname | xargs rm -rf"], ["silent", "for d in */; do rm -rf \"$d/dist\"; done"]];
      const got = list.map(([, c]) => judge("B", c, via));
      ok(list.every(([want], i) => got[i] === want), "1.57 state reach — a project below a folder reached through a link (got " + js(got) + ")");
    }
  }
  // …a text cut off what a wildcard gives: the name with it has to be there (`d="${f%.zip}"` is no bare `*`)
  {
    const put = (...files) => { for (const f of files) fs.writeFileSync(path.join(p, f), "{}"); };
    const cut = ["B@.. | for f in *.zip; do d=\"${f%.zip}\"; rm -rf \"$d\"; done", "B@.. | for f in *.zip; do rm -rf ${f%.*}; done", "B@.. | for f in old-*; do rm -rf \"${f#old-}\"; done", "B | for f in .sp*.bak; do rm -rf \"${f%.bak}\"; done", "B | for f in x.*; do rm -rf \"${f#x}\"; done"];
    rows("a text cut off a wildcard's item, and no such file there", "silent", cut);
    put("../proj.zip", "../old-proj", ".specs.bak", "x.specs", "dist.zip");
    rows("a text cut off a wildcard's item, the file there", "deny", cut);
    rows("a wildcard in a text the command gives itself, and a file's name or folder after what is cut off", "deny", ["B@.. | f='*.zip'; d=\"${f%.zip}\"; rm -rf $d", "B | for f in .specs/*/requirements.md; do rm -f \"${f%requirements.md}.state.json\"; done", "B@.. | for f in */package.json; do rm -rf \"${f%/*}\"; done"]);
    rows("a text cut off a wildcard's item, none of them the project's", "silent", ["B | for f in *.zip; do d=\"${f%.zip}\"; rm -rf \"$d\"; unzip -q \"$f\" -d \"$d\"; done", "B@.. | for f in *.tgz; do rm -rf \"${f%.tgz}\"; done", "B@.. | for f in *.zip; do rm -rf \"${f%.zip}-tmp\"; done",
      "B@.. | for f in */nope.json; do rm -rf \"${f%/*}\"; done", "B | for f in .specs/*/nope.md; do rm -f \"${f%nope.md}.state.json\"; done", "B@.. | for f in old-*; do rm -rf \"${f#old-}.d\"; done", "B@.. | for f in pro*.d; do rm -rf \"${f%.d}\"; done"]);
    rows("[stated] a cut whose own text holds a wildcard, off a wildcard's item", "silent", ["B@.. | for f in *.z*; do rm -rf \"${f%.z*}\"; done"]);
  }
  // …a branch that always runs is not read as one: what the name held before may still be there
  rows("[stated] a name set again in a branch that always runs", "deny", ["B | D=.specs; case x in x) D=src;; esac; rm -rf $D", "B | D=.specs; { true; } | cat && { D=src; true; }; rm -rf $D"]);

  // ---- a call nothing looks behind — in the background, or Monitor's: the after-check compares the files once a call is over, and these run on —: a
  // listing above .specs/ whose filter the text does not decide asks; in the foreground it says nothing, as before
  {
    const by = (command, more = {}, tool = "Bash", level = "deny") => { const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command, ...more }, cwd: p }, level, { meta: {}, lang: "en", project: p }); return d.decision; };
    const bg = { run_in_background: true }, undecided = ["for f in $(find . -type f); do if grep -q approvals \"$f\"; then rm -f \"$f\"; fi; done", "grep -rl approvals . | xargs rm -f", "rg -l approvals --hidden | xargs rm -f", "git ls-files -m | xargs rm -f", "git diff --name-only | xargs rm -f"];
    const got = { background: undecided.map((c) => by(c, bg)), ask: by(undecided[0], bg, "Bash", "ask"), monitor: by(undecided[0], {}, "Monitor"), ps: by("Get-ChildItem -Recurse -Force -File | Where-Object { $_.Length -gt 100 } | Remove-Item -Force", bg, "PowerShell"), foreground: undecided.map((c) => by(c)) };
    ok(got.background.every((d) => d === "ask") && got.ask === "ask" && got.monitor === "ask" && got.ps === "ask" && got.foreground.every((d) => d === "allow"), "1.57 state reach — a clean-up chosen by a condition the text does not decide: asked about in the background and under Monitor, where no check looks after it (got " + js(got) + ")");
    const quiet = ["rg -l approvals | xargs sed -i 's/a/b/'", "fd -e log | xargs rm", "grep -rl approvals src | xargs rm -f", "grep -rl --include='*.js' approvals . | xargs sed -i 's/a/b/'", "for f in $(find . -name '*.log'); do if grep -q x \"$f\"; then rm -f \"$f\"; fi; done", "git diff --name-only -- src | xargs rm -f", "grep -rl approvals . | xargs cat",
      "find . -name requirements.md | xargs dirname | grep -v specs | xargs rm -rf", "npm run build && node serve.js",
      // (the listing's own filter leaves .specs/ out, by its name)
      "grep -rl --exclude-dir=.specs foo . | xargs sed -i 's/a/b/'", "grep -rl foo . --exclude-dir .specs | xargs sed -i 's/a/b/'", "grep -rl foo . --exclude-dir={node_modules,.git,.specs} | xargs sed -i 's/a/b/'", "for f in $(grep -rl --exclude-dir=.specs foo .); do sed -i s/a/b/ \"$f\"; done",
      "rg --hidden -l foo -g '!.specs' | xargs sed -i 's/a/b/'", "rg --hidden -l foo -g '!.specs/**' | xargs sed -i 's/a/b/'", "rg --hidden -l foo . --glob='!**/.specs/**' | xargs sed -i 's/a/b/'", "rg --hidden -l foo -g '**/*.json' -g '!.specs' | xargs sed -i 's/a/b/'"].map((c) => [by(c, bg), c]).filter((r) => r[0] !== "allow");
    ok(!quiet.length, "1.57 state reach — [silent] a background call whose listing takes none of the state, or removes nothing (wrong: " + js(quiet) + ")");
    // …not left out: another folder's name, a pattern, a name that is another switch's value, a later glob that takes it again, an anchored one elsewhere; and the filters no reading decides
    const asked = ["grep -rl foo . --exclude-dir=node_modules | xargs sed -i 's/a/b/'", "grep -rl foo . --exclude-dir=specs | xargs sed -i 's/a/b/'", "grep -rl foo . --exclude-dir='.spec?' | xargs sed -i 's/a/b/'", "grep -rl -e --exclude-dir=.specs . | xargs sed -i 's/a/b/'", "grep -rl foo -- . --exclude-dir=.specs | xargs sed -i 's/a/b/'",
      "rg --hidden -l foo -g '!.specs' -g '**/*.json' | xargs sed -i 's/a/b/'", "cd src; rg --hidden -l foo .. -g '!.specs/**' | xargs sed -i 's/a/b/'", "rg --hidden -l foo .. -g '!.specs/**' | xargs sed -i 's/a/b/'", "cd ..; rg --hidden -l foo -g '!.specs/**' | xargs sed -i 's/a/b/'", "rg --hidden -l foo | xargs sed -i 's/a/b/'", "for f in $(git diff --name-only); do [[ $f == *.js ]] && sed -i s/a/b/ \"$f\"; done"].map((c) => [by(c, bg), c]).filter((r) => r[0] !== "ask");
    ok(!asked.length, "1.57 state reach — a background call whose listing does not leave .specs/ out: asked about (wrong: " + js(asked) + ")");
    // …a text this reading does not read to its end (lists in lists past its depth): only where it names .specs/
    const deep = (x) => { let t = x; for (let i = 0; i < 10; i++) t = "$(true; echo " + t + ")"; return by("D=" + t + "; rm -rf \"$D\"", bg); }, past = [deep(".specs"), deep("dist")];
    // …and what nothing guards asks nothing: dev-guardian's folder where no check is set
    fs.mkdirSync(path.join(p, ".guardian")); fs.writeFileSync(path.join(p, ".guardian", "baseline.json"), "{}");
    const plain = by("grep -rl --exclude-dir=.specs foo . | xargs sed -i 's/a/b/'", bg);
    fs.rmSync(path.join(p, ".guardian"), { recursive: true });
    ok(js(past) === js(["ask", "allow"]) && plain === "allow", "1.57 state reach — a background call past the reading's own depth, and one that reaches only what nothing guards (got " + js([past, plain]) + ")");
    // (an operator of PowerShell's behind a name is no switch of the program the name holds; 1.58: a value that runs nothing, asked about no more)
    const op = ["$r = 'rm'; $r -in 'a', '.specs'; $x = $(1; 2)", "$r = 'del'; $r -notin 'a', '.specs'; $x = $(1; 2)"].map((c) => judge("PS", c));
    ok(js(op) === js(["silent", "silent"]), "1.57 state reach — PowerShell's own operators behind a name: no command's switches (got " + js(op) + ")");
    // …and one the command itself leaves running: a single `&` after it, nohup, setsid, a job, a process of its own
    const gone = "grep -rl approvals . | xargs rm -f", job = "gci -r -fo -File | ? Length -gt 100 | ri -fo", BG = "Bash", PW = "PowerShell";
    const aside = [[BG, [gone + " &", gone + " & echo started", "nohup sh -c '" + gone + "' >/dev/null 2>&1 &", "grep -rl approvals . | xargs rm -f start &", "setsid sh -c '" + gone + "'", "(" + gone + ") &", "{ " + gone + "; } & disown", "for f in $(grep -rl approvals .); do rm -f \"$f\"; done &", "if true; then " + gone + "; fi &", "sleep 5 && " + gone + " &", gone + " && echo done &", "sh -c '" + gone + " &'", "f() { " + gone + "; }; f &"]],
      [PW, ["Start-Job { " + job + " }", "$j = Start-Job -ScriptBlock { " + job + " }", "Start-ThreadJob { " + job + " }", job + " &", "Start-Process pwsh '-c " + job + "'", "Invoke-Command -AsJob -ScriptBlock { " + job + " }"]]];
    const beside = [[BG, ["npm run dev & " + gone, gone + "\nnpm run dev &", gone + " start", "npm start; " + gone, gone + "; npm run dev &", gone + " 2>&1 | tee log", gone + " && npm test", gone + " && (npm run dev &)", "grep -rl approvals src | xargs rm -f &", "rg -l 'a & b' . | xargs sed -i 's/a/b/' &"]], [PW, ["Start-Job { npm test }; " + job, "$x = & { " + job + " }", job + " && npm test", job + " && $x =& { 1 }", job + " || $x = & hostname", job + "; npm run dev &", job + " -Exclude start"]]];
    const not = (list, want) => list.flatMap(([tool, l]) => l.map((c) => [by(c, {}, tool), c]).filter((r) => r[0] !== want)), told = not(aside, "ask"), kept = not(beside, "allow");
    ok(!told.length && !kept.length, "1.57 state reach — the same clean-up, left running by the command itself: asked about; beside something left running, not (wrong: " + js({ told, kept }) + ")");
    const langs = ["en", "pt", "es"].map((lang) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: undecided[1], ...bg }, cwd: p }, "deny", { meta: {}, lang, project: p }).reason);
    ok(/in the background/.test(langs[0]) && /em segundo plano/.test(langs[1]) && /en segundo plano/.test(langs[2]), "1.57 state reach — that ask says why, in the project's language (got " + js(langs.map((t) => String(t).slice(0, 160))) + ")");
  }
  rows("files git's diff, status or log names, by a path in .specs/", "deny", ["B | git diff --name-only -- .specs | xargs rm -f", "B | git status --porcelain .specs | cut -c4- | xargs rm -f", "B | for f in $(git diff --name-only .specs); do rm -f $f; done"]);
  rows("files git's diff, status or log names", "silent", ["B | git diff --name-only | xargs rm -f", "B | git diff --name-only -- src | xargs sed -i 's/a/b/'", "B | git status --porcelain .specs", "B | git log --name-only .specs | head"]);

  // ---- a clean-up refused though its folder is none of the project's (shell-git.js leadFolder): the command's FIRST simple command, all plain text, that
  // removes what stands directly in ONE folder it names, or what find lists below one. By its text it is refused; the disk may PROVE the folder plain
  // (shell-folders.js plainFolder): nothing but files and folders below it, all of them read, no name spec state has, no link. Nothing else is told apart
  {
    const q = path.join(box, "ws2", "lead"), other = path.join(box, "ws2", "other"), made = (d) => { fs.mkdirSync(d, { recursive: true }); S.initProject(d, ["core"], "en", { approvalGuard: "deny" }); S.createFeature(d, "alpha", ["core"], "", undefined, "en"); };
    for (const d of [q, other, path.join(q, "sub"), path.join(q, "app", "pkg"), path.join(q, "deep", "a", "b", "c", "d")]) made(d);
    const put = (...files) => { for (const f of files) { fs.mkdirSync(path.dirname(path.join(q, f)), { recursive: true }); fs.writeFileSync(path.join(q, f), "{}"); } };
    put("dist/b.json", "dist/.cache/x/y.js", "dist/lib/z.js", "v1.2-rc_3/z.js", "src/a.js", "out/x", "x.json", "clone/r/.git/HEAD", "wt/r/.git", "dg/.guardian/baseline.json", "st/kept/.state.json", "log/a/observed.jsonl", "rm/a/ROADMAP.json", "gc/guardian.cjs", "bl/g/baseline.json");
    const lead = (name, want, list) => { const wrong = list.map((l) => { const m = /^(B|PS)(?:@(\S+))? \| ([\s\S]+)$/.exec(l); return [judge(m[1], m[3], m[2] ? path.join(q, m[2]) : q), l]; }).filter((r) => r[0] !== want); ok(!wrong.length, "1.57 clean-ups — " + name + " (" + list.length + " commands, " + want + "; wrong: " + js(wrong) + ")"); };
    lead("what stands directly in one build folder, what find lists below one", "silent", [
      "PS | Remove-Item dist/* -Recurse", "PS | Remove-Item dist\\* -Recurse -Force", "PS | Remove-Item -Path ./dist/* -Recurse -Force; npm run build", "PS | ri 'dist\\*' -r -fo -ea 0", "PS | Remove-Item \"dist/lib/*\" -Recurse -Force -Verbose -ErrorAction SilentlyContinue",
      "PS | Remove-Item dist\\* -Recurse -Exclude .gitkeep", "PS | Remove-Item -Include '*.json' -Path dist/* -Recurse", "PS | Remove-Item dist/* -Recurse -Filter *.json\ngit status", "PS@dist | Remove-Item lib/* -Recurse",
      "B | rm -rf dist/.*", "B | rm -rf ./dist/.* dist/* && npm run build", "B | rm -rf dist/.* && mkdir -p dist && npm run build && git status", "B | rm -rf dist/.*; echo done > log.txt", "PS | Remove-Item dist/* -Recurse -Force; if ($LASTEXITCODE -ne 0) { exit 1 }", "B | find dist -name '*.json' -delete", "B | find ./dist/ -type f -name '*.json' -exec rm -f {} +", "B | find dist \\( -name '*.json' -o -size +1M \\) -exec rm -f {} \\; -print", "B@dist | rm -rf lib/.*", "B | rm -rf v1.2-rc_3/.*",
    ]);
    lead("[stated] refused though harmless: more than one folder, a loop over folders written out, the files directly in the project's folder, a folder that is not there, one whose name starts with a dot, a switch no list here has", "deny", [
      "B@dist | rm -rf .cache/.*", "PS | Remove-Item dist/.cache/* -Recurse",
      "PS | ri dist\\*,out\\* -r -fo", "PS | Remove-Item dist/* out/* -Recurse", "PS | Remove-Item .next/* -Recurse -Force", "B | rm -rf .next/.*", "B | rm -rf dist/.* out/*", "B | rm -rf dist/.* out", "B | find dist out -name '*.json' -delete", "PS | Remove-Item dist/* -Recurse -Confirm:$false",
      "PS | gci . -File | Remove-Item", "PS | Get-ChildItem -File | Move-Item -Destination dist", "PS | foreach ($d in 'dist','out') { Remove-Item \"$d/*\" -Recurse -Force }", "PS | 'dist','out' | ForEach-Object { Remove-Item \"$_/*\" -Recurse -Force }", "B | find dist -newer x.json -name '*.json' -delete", "B | rm -rf dist/*/.*",
    ]);
    lead("the same where the folder is the project's, holds it or stands in .specs/", "deny", [
      "PS | Remove-Item ./* -Recurse", "PS | Remove-Item ../lead/* -Recurse", "PS | Remove-Item .specs/* -Recurse", "PS | Remove-Item dist/../* -Recurse", "PS | Remove-Item dist/*/* -Recurse", "PS | Remove-Item .specs/alpha/* -Recurse", "PS | Remove-Item sub/* -Recurse", "PS@.. | Remove-Item lead/* -Recurse", "B@.. | rm -rf lead/.*",
      "B | rm -rf .*", "B | rm -rf sub/.*", "B | find . -name '*.json' -delete", "B | find sub -name '*.json' -delete", "B | find dist .specs -name '*.json' -delete", "PS | gci . -File -Recurse | Remove-Item", "PS | gci .specs -File | Remove-Item", "PS@.specs | gci -File | ri", "PS | foreach ($d in 'dist','.') { Remove-Item \"$d/*\" -Recurse }",
    ]);
    lead("the same where something below it may be spec state: a guarded project at any depth, another repository, dev-guardian's folder, a file of a state file's name", "deny", [
      "PS | Remove-Item app/* -Recurse", "PS | Remove-Item app/* -Recurse -Include *.md -Force", "B | find app -name '*.json' -delete", "PS | Remove-Item deep/* -Recurse -Force", "B | rm -rf deep/.*", "B | rm -rf deep/a/b/.*", "B | rm -rf clone/.*", "B | rm -rf wt/.*", "B | rm -rf dg/.*", "B | rm -rf st/.*", "B | rm -rf st/kept/.*", "B | rm -rf log/.*", "B | rm -rf rm/.*", "B | rm -rf gc/.*",
    ]);
    lead("the same behind another command, beside one, in a loop, through a link find follows, or with a value in it", "deny", [
      "B | ln -s . d; rm -rf d/.*", "B | rm -rf dist/.* & ln -s . d", "B | rm -rf dist/.* $(ln -s . d)", "B | while rm -rf dist/.*; do ln -s . d; done", "B | rm -rf dist/.* | cat", "PS | New-Item -ItemType Junction d -Target .; Remove-Item d/* -Recurse", "PS | function f { Remove-Item dist/* -Recurse }; New-Item -ItemType Junction d -Target .; f",
      "PS | cd sub; Remove-Item dist/* -Recurse", "PS | cd .specs; gci . -File | Remove-Item", "PS | cd sub; foreach ($d in 'dist') { Remove-Item \"$d/*\" -Recurse }", "B | find -L dist -name '*.json' -delete", "B | find dist -follow -name '*.json' -delete", "B | find dist -name '*.json' -exec ln -s .. d \\; -delete", "B | find dist -name '*.json' -exec rm -rf .specs/alpha/.* \\;", "B | find dist -name '*.json' -exec rm -rf {} .specs/alpha \\;",
      "PS | foreach ($null in 'dist') { Remove-Item \"$null/*\" -Recurse -Force }", "PS | Remove-Item \"$null/*\" -Recurse -Force", "PS | Remove-Item $HOME/* -Recurse -Force",
    ]);
    lead("behind a clean-up, text the guard would read, or that is past its limit, or a program it asks about: the refusal the whole had (harmless among them)", "deny", [
      "PS | Remove-Item dist/* -Recurse; foo src/*", "PS | Remove-Item dist/* -Recurse -Exclude *.md; $d = 'src/*'",
      "B | rm -rf dist/.* || for f in $(find . -type f); do echo x || grep -q zzz \"$f\" && rm \"$f\"; done", "B | rm -rf dist/.*; echo " + "x".repeat(66000) + "; for f in $(find . -type f); do echo x || grep -q zzz \"$f\" && rm \"$f\"; done", "B | rm -rf dist/.*; echo " + "x".repeat(66000), "B | rm -rf dist/.*; rm -rf out", "PS | Remove-Item dist/* -Recurse -Force; Copy-Item src/* dist -Recurse",
      "PS | Remove-Item dist/* -Recurse; Remove-Item .git/* -Recurse -Force", "PS | Remove-Item dist/* -Recurse && Remove-Item ./* -Recurse -Include *.md -Force", "B | rm -rf dist/.*; rm -rf .specs/.*", "B | rm -rf dist/.* && rm -rf .specs", "B | rm -rf dist/.* || rm -rf sub/.*", "B | rm -rf dist/.*\nfind . -name .state.json -delete",
      "PS | foreach ($d in 'dist') { Remove-Item \"$d/*\" -Recurse }; Remove-Item .specs/* -Recurse -Filter *.md -Force", "PS | 'dist','out' | % { Remove-Item \"$_/*\" -Recurse -Force }; Remove-Item ./* -Recurse -Include *.md -Force", "PS | gci .specs . -File | ri", "PS | gci .specs ./ -File | Move-Item -Destination dist -Force",
    ]);
    lead("[review 3] a folder holding a dev-guardian baseline: another project's .guardian/ may be a link to it", "deny", ["B | find bl -name '*.json' -delete", "PS | Remove-Item bl/* -Recurse -Force", "B | rm -rf bl/.*"]);
    lead("[review 2] a filter's value that is a path, or climbs", "deny", ["PS | Remove-Item dist/* -Recurse -Force -Filter '..\\..\\.specs\\*'", "PS | Remove-Item dist/* -Recurse -Filter ..", "PS | Remove-Item dist/* -Recurse -Include '../x'", "PS | Remove-Item dist/* -Recurse -Exclude a/b", "PS | Remove-Item dist/* -Recurse -Filter 'C:x'", "PS | Remove-Item dist/* -Recurse -Include *.js,..\\x", "PS | Remove-Item dist/* -Recurse -Include *.js,..", "PS | Remove-Item dist/* -Recurse -Include *.js,/x", "PS | Remove-Item dist/* -Recurse -Filter '..'"]);
    lead("[review 2] a name that may be one folder to Windows and another to Git Bash: a dot or a blank at its end, a stream, an 8.3 name, a device", "deny", ["B | rm -rf dist./.*", "B | rm -rf ./dist./.* dist./*", "B | find dist. -name '*.json' -delete", "PS | Remove-Item dist./* -Recurse", "PS | Remove-Item 'dist /*' -Recurse", "B | rm -rf 'dist /.*'", "B | rm -rf DIST~1/.*", "B | rm -rf dist:x/.*", "B | rm -rf nul/.*", "B | rm -rf aux.d/.*", "B | rm -rf dist/../dist/.*", "PS | Remove-Item dist/../dist/* -Recurse -Force"]);
    const named = (n) => E.leadFolder("rm -rf " + n + "/.*", ["rm", "-rf", n + "/.*"], "bash", true), plainNames = ["dist", "a.b-c_1", "console", "com10"], others = ["aux", "NUL", "aux.d", "com1.x", "lpt9", ".x", "a.", "a..b", "-x", "a~1", "a b"];
    ok(plainNames.every((n) => named(n) === n) && others.every((n) => named(n) === null), "1.57 clean-ups — [review 2] the names a proof is asked for, whatever is on the disk (got " + js(plainNames.concat(others).map(named)) + ")");
    let why = null;
    const ln = (to, at) => { fs.mkdirSync(path.dirname(path.join(q, at)), { recursive: true }); fs.symlinkSync(path.resolve(q, to), path.join(q, at), "junction"); };
    try { ln(".", "lnk"); ln(".specs/alpha", "feat"); ln("out", "plain"); ln("../other/.specs/alpha", "ox"); ln(".specs/alpha", "in/feat"); ln("out", "in2/a/b/plain"); ln("out/..", "up/lead"); } catch (e) { why = e.code || String(e); }
    if (why) skip("1.57 clean-ups — links", "no links here (" + why + ")");
    else {
      lead("a folder reached through a link, or that holds one at any depth", "deny", ["PS | Remove-Item lnk/* -Recurse", "B | rm -rf lnk/.*", "B | rm -rf lnk/dist/.*", "B | find lnk/ -name '*.json' -delete", "PS | Remove-Item feat/* -Recurse", "B | rm -rf feat/.*", "B | rm -rf plain/.*", "B | rm -rf ox/.*", "B | rm -rf ox/.* ox/*", "B | find ox/ -name '*.json' -delete", "PS | Remove-Item ox/* -Recurse -Force",
        "PS | Remove-Item in\\* -Recurse -Force -Exclude .gitkeep", "PS | Remove-Item -Path in\\* -Include *.md -Recurse", "B | rm -rf in2/.*", "B | rm -rf up/.*", "PS | gci -File | Move-Item -Destination feat -Force"]);
      // …the project's own .specs/ and .guardian/, links to folders in it: where they really are
      const l2 = path.join(box, "ws2", "linked"), by = (c) => judge("B", c, l2);
      made(l2); fs.mkdirSync(path.join(l2, ".specs", "alpha", "notes"), { recursive: true }); fs.mkdirSync(path.join(l2, "gd", "g"), { recursive: true }); fs.mkdirSync(path.join(l2, "free"));
      fs.renameSync(path.join(l2, ".specs"), path.join(l2, "keep")); fs.symlinkSync(path.join(l2, "keep"), path.join(l2, ".specs"), "junction"); fs.symlinkSync(path.join(l2, "gd", "g"), path.join(l2, ".guardian"), "junction");
      const got = ["rm -rf keep/.*", "rm -rf keep/alpha/notes/.*", "rm -rf gd/.*", "rm -rf gd/g/.*", "rm -rf free/.*"].map(by);
      ok(js(got) === js(["deny", "deny", "deny", "deny", "silent"]), "1.57 clean-ups — a project whose .specs/ or .guardian/ is a link: the folder it leads to, one above it and one in it are refused, another is not (got " + js(got) + ")");
    }
    // (review 2) …until the proof is given the refusal is the answer, whatever ends the decision: more folders than it reads, an engine failure, its deadline (the
    // process: the disk never answers) — and an ask for what stands beside the clean-up is told with the answer it belongs to
    {
      const H = require(AH), decide = (command, opts, at = q) => { const r = H.decide(js({ session_id: "s", hook_event_name: "PreToolUse", cwd: at, tool_name: "Bash", tool_input: { command } }), opts); return r ? r.hookSpecificOutput.permissionDecision : "silent"; };
      for (let i = 0; i < 17; i++) fs.mkdirSync(path.join(q, "p" + i), { recursive: true });
      const far = Array.from({ length: 17 }, (_, i) => "(cd p" + i + " && npm run build)").join("; "), many = ["rm -rf dist/.*; " + far, "rm -rf sub/.*; " + far, "rm -rf dist/.*; (cd p1 && npm run build)"].map((c) => decide(c));
      const real = S.approvalGuardDecision, levels = [], kept = [];
      let threw;
      S.approvalGuardDecision = (p0, l, o) => { if (o.proof === true) throw new Error("x"); return real(p0, l, o); };
      try { threw = decide("rm -rf dist/.*", { onLevel: (l) => levels.push(l) }); } finally { S.approvalGuardDecision = real; }
      const told = levels.map((l) => !!l.stands), soft = path.join(box, "ws2", "soft");
      made(soft); S.initProject(soft, ["core"], "en", { approvalGuard: "ask" }); fs.mkdirSync(path.join(soft, "dist")); fs.writeFileSync(path.join(soft, "dist", "x"), "");
      const asks = ["rm -rf dist/.*", "rm -rf alone/.*"].map((c) => [decide(c, { onAsked: (d) => kept.push(d.length) }, soft), kept.length]);
      // (…a failure behind an answer that hangs on the proof — an ask, so the decision goes on: asked, and the proof is not)
      let calls = 0;
      S.approvalGuardDecision = (p0, l, o) => { if (o.proof === true || !calls++) return real(p0, l, o); throw new Error("x"); };
      let beside; try { beside = decide("rm -rf dist/.*", undefined, soft); } finally { S.approvalGuardDecision = real; }
      // …and what the third reading asks is never taken from the two before it: thousands of folders below the one, what the parent's knows of a project below in the other
      const list = fs.readdirSync;
      fs.mkdirSync(path.join(q, "node_modules"));
      fs.readdirSync = (d, ...a) => (/node_modules[\\/]?$/.test(String(d)) ? Array.from({ length: 2600 }, (_, i) => ({ name: "m" + i, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false })) : list.call(fs, d, ...a));
      let spent;
      try { spent = ["app/pkg", "src"].map((d) => decide("for f in $(find . -name a.dll); do rm -rf \"$(dirname \"$(dirname \"$(dirname \"$f\")\")\")\"; done; PKG=$(ls -d " + d + "); rm -rf \"$PKG\"")); } finally { fs.readdirSync = list; }
      const order = [];
      S.approvalGuardDecision = (p0, l, o) => { if (o.whole) order.push(o.part); return real(p0, l, o); };
      try { decide("D=$(dirname src/x); rm -rf app/pkg"); decide("D=$(dirname src/x); rm -rf $D"); } finally { S.approvalGuardDecision = real; }
      const third = order.indexOf("more"), refused = order.slice(0, order.lastIndexOf("older") + 1);
      ok(js(spent) === js(["deny", "silent"]) && refused.length >= 5 && refused.every((x) => x === "older") && third === refused.length, "1.57 state reach — [review 2] the third reading asks after the two before it, on a budget of its own: thousands of folders take nothing from what those know (got " + js([spent, order]) + ")");
      const pre = path.join(box, "stuck.js"), t0 = Date.now();
      fs.writeFileSync(pre, "const fs = require(\"fs\"); fs.opendirSync = () => { for (;;); };\n");
      const run = spawnSync(process.execPath, ["--require", pre, AH], { cwd: q, encoding: "utf8", input: js({ session_id: "s", hook_event_name: "PreToolUse", cwd: q, tool_name: "Bash", tool_input: { command: "rm -rf dist/.*" } }), env: { ...env, DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "3000" }, timeout: 30000 });
      const stuck = (/"permissionDecision"\s*:\s*"(\w+)"/.exec(run.stdout) || [])[1] || run.stdout + run.stderr;
      ok(js(many) === js(["deny", "deny", "silent"]) && threw === "deny" && told[0] === false && told[told.length - 1] === true && js(asks) === js([["silent", 1], ["ask", 2]]) && stuck === "deny" && beside === "ask" && Date.now() - t0 < 12000,
        "1.57 clean-ups — [review 2] the refusal stands until the proof is given: with more folders than the decision reads, where it fails, where the disk never answers by the deadline; an ask is told with its own answer (got " + js({ many, threw, told, asks, stuck, beside }) + ")");
    }
    // …the proof itself: what can't be read, what is neither a file nor a folder, and the bounds — a folder of any size costs what the bound costs
    {
      const open = fs.opendirSync, now = Date.now, ctx = { project: q, win: process.platform === "win32" }, at = path.join(q, "dist").replace(/\\/g, "/"), plain = (g = at) => E.plainFolder(g, ctx);
      const entry = (name, kind) => ({ name, isFile: () => kind === "file", isDirectory: () => kind === "dir" });
      let opened = 0, read = 0, closed = 0;
      const fake = (of) => { opened = read = closed = 0; fs.opendirSync = (d) => { opened++; const f = of(d); let i = 0; return { readSync: () => { read++; return f(i++); }, closeSync: () => { closed++; } }; }; try { return plain(); } finally { fs.opendirSync = open; } };
      put("kept/.guardian/d/x"); fs.mkdirSync(path.join(box, "ws2", "bare"));
      const got = { real: plain(), itself: plain(q.replace(/\\/g, "/")), outside: plain(path.join(q, "..", "bare").replace(/\\/g, "/")), kept: plain(q.replace(/\\/g, "/") + "/kept/.guardian/d"), missing: plain(at + "/none"), file: plain(at + "/b.json") };
      ok(js(got) === js({ real: true, itself: false, outside: false, kept: false, missing: false, file: false }), "1.57 clean-ups — the proof: a plain folder below the project's, and no other (got " + js(got) + ")");
      const sock = fake(() => (i) => (i ? null : entry("s", "other"))), shut = closed === opened, none = fake((d) => (i) => { if (/sub2$/.test(d)) throw Object.assign(new Error("x"), { code: "EACCES" }); return i ? null : entry("sub2", "dir"); }), small = fake(() => (i) => (i < 9000 ? entry("f" + i, "file") : null));
      ok(sock === false && shut && none === false && small === true, "1.57 clean-ups — the proof: an entry that is neither a file nor a folder, or a folder that can't be read, is none (got " + js([sock, shut, none, small]) + ")");
      const wide = fake(() => (i) => entry("f" + i, "file")), wideRead = read, long = fake(() => (i) => (i ? null : entry("d", "dir"))), longOpened = opened;
      let t = 0;
      Date.now = () => (t += 100);
      let slow; try { slow = fake(() => (i) => (i < 50 ? entry("f" + i, "file") : null)); } finally { Date.now = now; }
      ok(wide === false && wideRead <= 10001 && long === false && longOpened <= 1000 && slow === false && read < 50, "1.57 clean-ups — the proof stops at its bounds: entries, folders, and a disk that takes its time (got " + js([wide, wideRead, long, longOpened, slow, read]) + ")");
    }
  }

  // ---- what it costs, beside what the two readings before it do with a text of the same length (never in milliseconds alone)
  {
    const read = (command, mode = "bash", at = p) => { const W = E.removedFolders(command, mode, at); if (W) E.readingsOf(W, at, false); return W; }, took1 = (run) => { const t = process.hrtime.bigint(); run(); return Number(process.hrtime.bigint() - t) / 1e6; };
    const ms = (command, mode = "bash") => Math.min(...[1, 2, 3].map(() => took1(() => read(command, mode))));
    // (what the third adds to the two before it: a climb of thousands costs those what it cost them)
    const adds = (command) => { const W = E.removedFolders(command, "bash", p); return took1(() => E.readingsOf(W, p, false)); };
    const rep = (n, u) => u.repeat(n), fill = (u, n = 16000) => rep(Math.ceil(n / u.length), u), twin = ms(fill("for f in dist/*; do rm -f \"$f\"; done; "));
    const took = {
      operators: ms("f=dist/a/b; " + fill("rm -rf \"${f%/*}\"; ")), branches: ms("D=dist; " + fill("[ -d x ] && D=out; rm -rf \"$D\"; ")), nested: ms("D=dist; " + rep(400, "if [ -d x ]; then D=a; ") + rep(400, "fi; ") + "rm -rf \"$D\""),
      climbs: adds(rep(2200, "cd ..; ") + "rm -rf x"), calls: ms("f() { echo dist; }; " + fill("rm -rf \"$(f)\"; ")), folders: ms(fill("find . -name x -printf '%h\\n' | xargs rm -rf; ")), blocks: ms(fill("$x = if ($a) { 'dist' } else { 'out' }; ri $x -r; "), "ps"), each: ms(fill("(gci dist).ForEach('Delete'); "), "ps"),
      // (review 1b: blanks after an operator, a case change with a pattern, substitutions and loops one in another)
      blanks: ms("rm ${f:" + rep(60000, " ") + "x}"), cases: ms("f=" + rep(8000, "aB") + "; " + rep(800, "rm -rf \"${f^^[a-z]}\"; ")), lists: ms("rm -rf " + rep(1000, "$(cd a; echo ") + "x" + rep(1000, ")")),
      loops: ms("D=dist; " + Array.from({ length: 1600 }, (_, i) => "for x" + i + " in a b; do D=v" + i + "; ").join("") + rep(1600, "done; ") + "rm -rf \"$D\""),
    };
    ok(Object.values(took).every((t) => t <= 12 * twin), "1.57 state reach — the third reading's own shapes and a climb past the root, 16 KB of each, beside as long a text of loops (ms: " + js(Object.fromEntries(Object.entries({ twin, ...took }).map(([k, v]) => [k, Math.round(v)]))) + ")");
    // …and a listing whose names are none of the state's is not walked for projects below where it starts
    const real = fs.readdirSync, seen = [];
    fs.readdirSync = (d, ...a) => { seen.push(String(d)); return real.call(fs, d, ...a); };
    let of;
    try { of = ["find .. -name '*.log' | while read f; do rm -f $f; done", "find .. -name '*.json' | while read f; do rm -f $f; done"].map((c) => { const W = E.removedFolders(c, "bash", p), n = seen.length, got = E.wholeProjects(W).length; return [seen.length - n, got]; }); } finally { fs.readdirSync = real; }
    ok(of[0][0] === 0 && of[1][0] > 0 && of[1][0] <= 600 && of[1][1] === 1, "1.57 state reach — the projects below where a listing starts are looked for only where it may name their state, in so many folders (reads, projects: " + js(of) + ")");
    // …every look at a folder is paid for: 6,000 folders beside each other cost no 6,000 looks, whatever the disk has; a word whose text is not known is no start
    const look = fs.existsSync;
    let looks = 0, wide;
    fs.readdirSync = (d, o) => { looks++; return /w1\/?$|proj\/?$/.test(String(d)) ? Array.from({ length: 6000 }, (_, i) => ({ name: "w" + i, isDirectory: () => true, isSymbolicLink: () => false })) : real.call(fs, d, o); };
    fs.existsSync = (d) => { looks++; return look(d); };
    try { wide = ["find . -name .state.json | while read f; do rm -f $f; done", "grep -rl foo \"$(dirname \"$1\")\" | xargs sed -i s/a/b/", "grep -rl foo \"$(basename \"$1\")\" | xargs rm -f"].map((c) => { const W = E.removedFolders(c, "bash", p); looks = 0; E.wholeProjects(W); return looks; }); } finally { fs.readdirSync = real; fs.existsSync = look; }
    ok(wide[0] > 600 && wide[0] <= 4700 && wide[1] === 0 && wide[2] === 0, "1.57 state reach — each look at a folder below a listing's start is counted, and a word of no known text starts none (looks: " + js(wide) + ")");
    // …a root the two before it walked, under another spelling, is walked once; what they look at comes off no budget of this one's; and what is this reading's
    // alone is in neither of theirs
    let opened = 0, climbs;
    fs.readdirSync = () => { opened++; return Array.from({ length: 5 }, (_, i) => ({ name: "n" + i, isDirectory: () => true, isSymbolicLink: () => false })); };
    fs.existsSync = () => false;
    try { const w = E.removedFolders("find " + rep(60, "../") + " -type f -exec rm {} +", "bash", p); E.wholeProjects(w, "older"); climbs = [opened]; E.wholeProjects(w, "more"); climbs.push(opened - climbs[0]); } finally { fs.readdirSync = real; fs.existsSync = look; }
    const at0 = fs.realpathSync.native(p), own1 = read("for f in $(find . -name requirements.md); do rm -f \"$f\"; done", "bash", at0), steps0 = own1.shared.steps;
    E.reachTakes(own1.second, at0, true, false);
    const whose = ["rm -rf .s*", "mv -f .s* x"].map((c) => { const w = E.removedFolders(c, "ps", p); return ["older", "more"].map((part) => E.wholeTakes(w, p, true, false, part)); });
    // (…and where the folders' filters spent this one's own steps, a folder it names by the text alone is not refused)
    const spent = [0, -1].map((n) => { const w = read("f=../" + path.basename(p) + "/x; rm -rf \"${f%/*}\""); if (n) w.third.steps = n; return E.wholeTakes(w, p, true, false, "more"); });
    ok(climbs[0] >= 30 && climbs[1] <= 10 && own1.shared.steps === steps0 && js(whose.concat([spent])) === js([[false, true], [false, true], [true, false]]), "1.57 state reach — the two readings before the third are as they were: no walk made twice, no budget shared, nothing of the third's in theirs (got " + js([climbs, steps0 - own1.shared.steps, whose, spent]) + ")");
    // …one budget for the whole decision: the same listing again is one entry, what one project's asking spent is spent for the next, and past it the
    // third reading leaves it undecided — the ones before it, for the projects they know, keep theirs
    const up = "for f in $(find . -name requirements.md); do " + rep(50, "rm -rf \"${f%/*}\"; ") + "done", W = read(up), n50 = W.third.reach.length, had = W.shared.steps, first = E.reachTakes(W.third, p, true, false), left = W.shared.steps;
    W.shared.steps = 0;
    const past = E.reachTakes(W.third, p, true, false), plain = read("for f in $(find . -name .state.json); do rm -f $f; done");
    const N = plain.third || plain.second, of1 = [plain.second, plain.third].filter(Boolean).map((R) => { plain.shared.steps = 0; return E.reachTakes(R, p, true, false).acts.length; });
    ok(n50 === 1 && first.acts.length > 0 && left < had && past.acts.length === 0 && past.maybe === 1 && past.later === false && !!N && of1[0] > 0, "1.57 state reach — one budget for what the third reading asks, past it undecided (entries " + n50 + ", spent " + (had - left) + ", past " + js(past) + ", the second's own " + js(of1) + ")");
    // …a folder read, and each look for the file a text was cut off, off the same budget; and none of those looks before the text has said its own
    const looked = (c, of, steps) => { const w = read(c); if (steps) w.shared.steps = steps; looks = 0; fs.existsSync = (d) => { looks++; return look(d); }; try { const r = of(w); return [looks, r.acts ? r.acts.length : r, r.maybe]; } finally { fs.existsSync = look; } };
    const third = (w) => E.reachTakes(w.third, p, true, false), zip = "for f in .specs/*.bak; do rm -f \"${f%.bak}\"; done";
    const asked = [looked(up, third)[1] > 0, looked(up, third, 1200).slice(1), looked(zip, third)[0] > 2, looked(zip, third, 50)[0], looked("for f in ../*.zip; do rm -rf \"${f%.zip}\"; done", (w) => E.wholeTakes(w, p, false, false)).slice(0, 2), looked("find .. -name '*.json' | while read f; do rm -f $f; done", (w) => (E.wholeProjects(w), w.shared.steps <= 9 && w.second.steps === undefined), 9)[1]];
    ok(js(asked) === js([true, [0, 1], true, 0, [0, "later"], true]), "1.57 state reach — a folder read, a look for a file and where a listing starts are paid for, past the budget undecided, and the text is asked before the disk (got " + js(asked) + ")");
    // …and what a reading copies or matches is work before it is done: past it this reading says nothing of its own (told: it read all of it)
    const sides = (n) => "D=dist; if [ -d x ]; then " + Array.from({ length: 700 }, (_, i) => "a" + i + "=1;").join("") + rep(n, " elif b;then D=c;") + " fi; rm -rf \"$D\"", cut = (len, n) => "f=" + rep(len / 2, "ab") + "; " + rep(n, "rm -rf \"${f%%a*b*c*}\"; ");
    const calls = (n) => Array.from({ length: n }, (_, i) => "f" + i + "() { " + (i ? "f" + (i - 1) : "echo x") + "; }; ").join("") + "f" + (n - 1) + " | xargs rm -rf";
    const all = [sides(500), sides(10), cut(1000, 70), cut(14000, 1), calls(9), calls(3)].map((c) => read(c).told);
    ok(js(all) === js([false, true, false, true, false, true]) && [sides(500), "for i in " + Array.from({ length: 300 }, (_, i) => "l" + i).join(" ") + "; do rm -rf \"${i#l}/\"; done"].every((c) => judge("B", c, p) === "silent"), "1.57 state reach — past its bounds the third reading refuses nothing of its own: the names a branch copies for each side, and a text matched at each of its places, are counted; more folders than the disk is asked about; a text past an operator's bound is not matched at all; functions that call one another so deep, not read to their end (read whole: " + js(all) + ")");
    const near = E.removedFolders(up, "bash", path.join(box, "ws")); E.wholeProjects(near);
    const at = [...(near.shared.near || [])].length, sub = E.reachTakes(near.third, p, true, true).acts.length; near.shared.steps = 0;
    ok(at === 1 && sub > 0 && js(E.reachTakes(near.third, p, true, true)) === js({ acts: [], later: false, maybe: 1 }), "1.57 state reach — a project only the third reading knows is asked of on the same budget (near " + at + ", taken " + sub + ")");
  }
};
