"use strict";
// Guards and hooks — the approval guard's reading of the folders a command takes whole (engine/guards.js removedFolders), by the text alone: cds, variables, loops, rsync's and robocopy's rules, find's expression, PowerShell's listings.

// Each row: the shell (B, PS; `!`: refused at deny, else it says nothing), the command, the folder it runs in (@R, the project, where left
// out), the project (@R where left out). @B is the folder of every path, @R is @B/ws/proj, @H the home folder. No path of theirs exists:
// the file system is asked nothing. Windows' reading, on every platform; Bash rows that name no drive in the POSIX one too.
exports.run = async ({ ok, S }) => {
  const js = JSON.stringify, H = require("os").homedir().split(String.fromCharCode(92)).join("/");
  const read = (tool, command, cwd, project, win) => {
    const W = S.removedFolders(command, tool === "PS" ? "ps" : "bash", cwd, win);
    if (!W) return "silent";
    const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool === "PS" ? "PowerShell" : "Bash", cwd, tool_input: { command } }, "deny", { whole: W, later: false, project, lang: "en", meta: {} });
    return d.decision === "deny" ? "deny" : "silent";
  };
  const rows = (name, list) => {
    const wrong = [];
    let n = 0;
    for (const [t, c, cwd, project] of list) for (const win of [true, false]) {
      const tool = t.replace("!", ""), B = win ? "C:/b" : "/b", put = (s) => s.replace(/@([BRH])(?![\w(])/g, (m, k) => (k === "H" ? H : k === "B" ? B : B + "/ws/proj"));
      if (!win && (tool === "PS" || /@H|cmd |robocopy|\\\w|PROJ/.test(c + project))) continue;
      const got = read(tool, put(c), put(cwd || "@R"), put(project || "@R"), win);
      n++;
      if (got !== (t.endsWith("!") ? "deny" : "silent")) wrong.push([got, win ? "win" : "posix", c.slice(0, 140)]);
    }
    ok(wrong.length === 0, "1.52 whole folders — " + name + " (" + n + " readings; wrong: " + js(wrong) + ")");
  };

  rows("where the command is: cd by home, a variable, popd, `cd -`, what source and eval run; a child's own cd stays in it, a folder no text gives is none", [
    // deny
    ["B!", "cd ~/hp && rm -rf proj", "@B", "@H/hp/proj"], ["B!", "cd \"$HOME/hp\" && rm -rf proj", "@B", "@H/hp/proj"], ["B!", "cd ~ && cd hp && rm -rf proj", "@B", "@H/hp/proj"],
    ["B!", "cd && rm -rf hp", "@B", "@H/hp/proj"], ["PS!", "cd $HOME\\hp; Remove-Item proj -Recurse -Force", "@B", "@H/hp/proj"],
    ["PS!", "Set-Location $env:USERPROFILE\\hp; ri proj -r -fo", "@B", "@H/hp/proj"], ["B!", "source ~/.bashrc && rm -rf ../proj"], ["B!", ". ./env.sh; rm -rf ../proj"],
    ["B!", "pushd ../x; ls; popd; rm -rf ../proj"], ["B!", "pushd /tmp && make && popd && rm -rf ../proj"], ["B!", "eval \"rm -rf ../proj\""], ["B!", "eval \"cd ..\"; rm -rf proj"],
    ["PS!", "Invoke-Expression \"Remove-Item ../proj -Recurse\""], ["PS!", "iex 'cd ..'; ri proj -r"], ["B!", "cd /tmp; cd -; rm -rf ../proj"], ["B!", "cd .. ; cd x; cd -; rm -rf proj"],
    ["B!", "cmd //c \"cd /d %USERPROFILE%\\hp && rd /s /q proj\"", "@B", "@H/hp/proj"], ["B!", "(cd /tmp && ls); rm -rf ../proj"], ["B!", "bash -c 'cd /tmp'; rm -rf ../proj"],
    ["B!", "cd \"$X\"; cd @B/ws; rm -rf proj"], ["B!", "D=\"$PWD\"; cd /tmp; rm -rf \"$D\""], ["B!", "cd ..; D=\"$PWD\"; cd /tmp; rm -rf \"$D/proj\""], ["B!", "cd \"$X\" && rm -rf .."],
    // silent
    ["B", "(cd .. ; ls); rm -rf proj"], ["B", "bash -c 'cd ..'; rm -rf proj"], ["B", "cd /tmp && rm -rf proj"], ["B", "cd \"$X\" && rm -rf proj", "@B/ws"],
    ["B", "cd packages/a && rm -rf dist && cd ../.. && cd packages/b && rm -rf dist"],
  ]);
  rows("rsync: what a delete empties, the rules that keep .specs/, a dry run", [
    // deny
    ["B!", "rsync -a --delete ../x/ ./"], ["B!", "rsync -a --delete ../x/proj ../"], ["B!", "rsync -a --delete /mnt/x/proj .."], ["B!", "rsync -a --delete \"$SRC/\" ./"],
    ["B!", "rsync -a --delete '--exclude={.git,.specs}' ../x/ ./"], ["B!", "rsync -a --delete --exclude=/.specs ../x/ ../"],
    ["B!", "rsync -a --delete --include='*/' --exclude=.specs ../x/ ./"], ["B!", "rsync -a --delete --exclude=.specs --delete-excluded ../x/ ./"],
    ["B!", "rsync -a --delete --exclude node_modules ../x/ ./"], ["B!", "rsync -a --remove-source-files ./ /mnt/new/"],
    // silent
    ["B", "rsync -a --delete ../x ./"], ["B", "rsync -a --delete proj ..", "@B/new"], ["B", "rsync -an --delete ../x/ ./"], ["B", "rsync -av --dry-run --delete ../x/ ./"],
    ["B", "rsync -a --delete --exclude={.git,.specs} ../x/ ./"], ["B", "rsync -a --delete --exclude '.*' ../x/ ./"], ["B", "rsync -a --delete --exclude '.specs/**' ../x/ ./"],
    ["B", "rsync -a --delete --filter='P .specs' ../x/ ./"], ["B", "rsync -a --delete -f'- .specs' ../x/ ./"], ["B", "rsync -a --delete -f '- .specs' ../x/ ./"],
    ["B", "rsync -a --delete --exclude=/.specs ../x/ ./"], ["B", "rsync -a --delete --filter='P .specs' --delete-excluded ../x/ ./"], ["B", "rsync -a ../x/ ./"],
    ["B", "rsync --delete ../x/ ./"],
  ]);
  rows("robocopy: a mirror, its excluded folders, a list only, a filtered move", [
    // deny
    ["PS!", "robocopy ..\\empty . /MIR"], ["PS!", "robocopy ..\\empty . /MIR /XD sub\\.specs"], ["PS!", "robocopy . ..\\new /MOVE /E"], ["PS!", "robocopy ..\\empty . *.log /MIR"],
    ["B!", "robocopy ../empty . //MIR"],
    // silent
    ["PS", "robocopy ..\\empty . /MIR /XD .specs"], ["PS", "robocopy ..\\empty . /MIR /XD node_modules .s*"], ["PS", "robocopy ..\\empty . /MIR /XD \"C:\\b\\ws\\proj\\.specs\""],
    ["PS", "robocopy ..\\empty . /MIR /XD \"$PWD\\.specs\""], ["PS", "robocopy ..\\empty . /MIR /L"], ["PS", "robocopy . ..\\new *.log /MOVE /S"], ["PS", "robocopy . ..\\new /MOVE"],
    ["B", "robocopy ../empty . //MIR //XD .specs"],
  ]);
  rows("find: its expression as find reads it — names, paths, prune, negations, groups, depths, files and folders, what an -exec, a shell or xargs does with the item", [
    // deny
    ["B!", "find . -maxdepth 1 -not -name keep -exec rm -rf {} +", "@B/ws"], ["B!", "find .. -delete"], ["B!", "find . \\( -name a -o -name 'pr*' \\) -exec rm -rf {} +", "@B/ws"],
    ["B!", "find . -path './proj/*' -delete", "@B/ws"], ["B!", "find . -type d -exec sh -c 'rm -rf \"$1\"' _ {} ;", "@B/ws"], ["B!", "find . -type d -name proj | xargs rm -rf", "@B/ws"],
    ["B!", "find . -mindepth 1 ! -name proj -exec rm -rf {} +", "@B/ws"], ["B!", "find . ! -name proj -delete", "@B/ws"],
    ["B!", "find \"$PWD\" -maxdepth 1 ! -name proj -exec rm -rf {} +", "@B/ws"], ["B!", "find . -maxdepth 1 -exec rm -rf {} +", "@B/ws"],
    ["B!", "find @B/ws -maxdepth 0 -exec rm -rf {} +", "@B"], ["B!", "find . -name proj -prune -o -type d -exec rm -rf {} +", "@B"],
    ["B!", "find . -type d -exec rm -rf \"$PWD\"/{} +", "@B/ws"], ["B!", "find . -name '[a-c]*' -exec rm -rf {} +", "@B/ws"],
    ["B!", "find . -maxdepth 1 ! -name '[a-c]*' -exec rm -rf {} +", "@B/ws"], ["B!", "find . -path ./backup/proj -prune -o -type d -exec rm -rf {} +", "@B/ws"],
    ["B!", "find . ! -path './backup/proj*' -delete", "@B/ws"], ["B!", "find . -maxdepth 1 ! -path './proj/*' -exec rm -rf {} +", "@B/ws"],
    ["B!", "find . -maxdepth 1 -type d -exec rm -rf {}/.specs \\;", "@B/ws"], ["B!", "find . -maxdepth 1 -type d -exec rm -rf {}/proj \\;", "@B/ws"],
    ["B!", "find . -maxdepth 2 -type d -name dist -exec rm -rf ../ws/proj \\;", "@B/ws"], ["B!", "find . -maxdepth 1 -type d -exec sh -c 'rm -rf \"$1\"' _ {} \\;", "@B/ws"],
    ["B!", "find . -maxdepth 1 -type d -exec sh -c 'for d in \"$@\"; do rm -rf \"$d\"; done' _ {} +", "@B/ws"], ["B!", "find . -maxdepth 1 -type d -exec bash -c 'rm -rf {}' \\;", "@B/ws"],
    ["B!", "find . -type d | xargs -I{} rm -rf {}", "@B/ws"], ["B!", "find . -type d | xargs -I{} sh -c 'rm -rf \"{}\"'", "@B/ws"], ["B!", "find . -name '*.json' -delete", "@B/ws"],
    ["B!", "find . -name '*.json' -exec rm {} +", "@B/ws"], ["B!", "find . -name '*.json' | xargs rm -f", "@B/ws"], ["B!", "find . -type d -mtime +30 -exec rm -rf {} +", "@B/ws"],
    ["B!", "find . -type f -delete", "@B/ws"], ["B!", "find . -type f -not -path '*/.git/*' -delete", "@B/ws"], ["B!", "find . -not -name .specs -delete"],
    ["B!", "find . -mindepth 1 -maxdepth 1 \\( ! -name .specs -o ! -name .git \\) -exec rm -rf {} +"], ["B!", "find . -name .specs -prune -o -type f -print -delete"],
    ["B!", "find . -type d -name '.s*' -exec rm -rf {} +"], ["B!", "find . -iname PROJ -exec rm -rf {} +", "@B/ws"], ["B!", "find . -regex '.*proj' -exec rm -rf {} +", "@B/ws"],
    ["B!", "find . -maxdepth 1 -name 'p*' -exec mv {} /tmp/x \\;", "@B/ws"], ["B!", "find . -mindepth 1 -maxdepth 1 -exec mv -t ../old {} +"],
    ["B!", "find ../*/ -name proj -prune -exec rm -rf {} +"], ["B!", "find ../* -maxdepth 0 -exec rm -rf {} +"], ["B!", "find -delete"],
    ["B!", "for d in . ../x; do find \"$d\" -delete; done"], ["B!", "find / -delete"], ["B!", "cd \"$X\" && find . -type f -delete"],
    ["B!", "cd \"$X\" && find .. -name proj -exec rm -rf {} +"], ["B!", "find . -mtime +1 -o -name proj -prune -o -exec rm -rf {} +", "@B/ws"],
    ["B!", "find . -maxdepth 1 ! -iname '[a-c]*' -exec rm -rf {} +", "@B/ws"],
    // silent
    ["B", "find . -name node_modules -prune -exec rm -rf {} +", "@B/ws"], ["B", "find . -name node_modules -type d -exec rm -rf {} +", "@B/ws"],
    ["B", "find . -maxdepth 1 ! -name proj -exec rm -rf {} +", "@B/ws"], ["B", "find . -name proj -prune -o -name dist -exec rm -rf {} +", "@B/ws"],
    ["B", "find . -name proj -prune -o -type d -exec rm -rf {} +", "@B/ws"], ["B", "find . -empty -delete", "@B/ws"], ["B", "find . -name '*.log' -delete", "@B/ws"],
    ["B", "find . -name '*.log' -exec rm {} +", "@B/ws"], ["B", "find . \\( -name a -o -name b \\) -exec rm -rf {} +", "@B/ws"], ["B", "find . -type f -name proj -exec rm -rf {} +", "@B/ws"],
    ["B", "find . -path '*/dist/*' -delete", "@B/ws"], ["B", "find . -mindepth 1 -not -path './.specs*' -delete"], ["B", "find . -type d -name 'node_*' -print0 | xargs -0 rm -rf", "@B/ws"],
    ["B", "find . -name '*.pyc' | xargs rm -f", "@B/ws"], ["B", "find . -mindepth 1 -maxdepth 1 ! -name proj -exec rm -rf {} +", "@B/ws"],
    ["B", "find . -maxdepth 0 -exec rm -rf {} +", "@B/ws"], ["B", "find . -mindepth 2 -name proj -prune -o -type d -exec rm -rf {} +", "@B"],
    ["B", "find . -type d -exec rm -rf old/{} +", "@B/ws"], ["B", "find . ! -path './proj*' -delete", "@B/ws"], ["B", "find . ! -path './proj/*' -delete", "@B/ws"],
    ["B", "find . -maxdepth 1 -type d -exec rm -rf {}/node_modules \\;", "@B/ws"], ["B", "find . -maxdepth 1 -type d -exec sh -c 'cd \"$1\" && git pull' _ {} \\;", "@B/ws"],
    ["B", "find . -maxdepth 1 -type d -exec sh -c 'rm -rf \"$1/node_modules\"' _ {} \\;", "@B/ws"],
    ["B", "find . -maxdepth 1 -type d -exec sh -c 'for d in \"$@\"; do rm -rf \"$d/dist\"; done' _ {} +", "@B/ws"],
    ["B", "find . -maxdepth 1 -type d -name 'node*' -exec sh -c 'rm -rf \"$1\"' _ {} \\;", "@B/ws"], ["B", "find . -type d | xargs -I{} rm -rf {}/dist", "@B/ws"],
    ["B", "find . -type d | xargs -I{} sh -c 'rm -rf \"{}/node_modules\"'", "@B/ws"], ["B", "find . -name '*.json' -path './dist/*' -delete", "@B/ws"],
    ["B", "find . -type f -size +100M -delete", "@B/ws"], ["B", "find . -type f -mtime +30 -delete", "@B/ws"], ["B", "find . -type f -name '*.tmp' -mtime +7 -delete", "@B/ws"],
    ["B", "find . -type d -empty -delete", "@B/ws"], ["B", "find . -type f -not -path '*/.specs/*' -delete", "@B/ws"],
    ["B", "find . -mindepth 1 -maxdepth 1 -not -name .specs -exec rm -rf {} +"], ["B", "find . -mindepth 1 -maxdepth 1 -not -name .specs -not -name .git -exec rm -rf {} +"],
    ["B", "find . -mindepth 1 -maxdepth 1 ! \\( -name .specs -o -name .git \\) -exec rm -rf {} +"], ["B", "find . -name .specs -prune -o -type f -exec rm -f {} +"],
    ["B", "find . -name .specs -prune -o -type f -print0 | xargs -0 rm -f"], ["B", "find . -path ./.specs -prune -o -type f -print0 | xargs -0 rm -f"],
    ["B", "find . -name dist -exec mv {} /tmp/x \\;", "@B/ws"], ["B", "find . -exec grep -l x {} \\;", "@B/ws"], ["B", "find . -exec chmod 644 {} \\;", "@B/ws"],
    ["B", "find node_modules -delete"], ["B", "find ./dist ./build -mindepth 1 -delete"], ["B", "find ../* -maxdepth 0 ! -name proj -exec rm -rf {} +"],
    ["B", "find ../* -maxdepth 0 ! -path ../proj -exec rm -rf {} +"], ["B", "find -name foo -delete"], ["B", "for d in dist x; do find \"$d\" -delete; done"],
    ["B", "find / -xdev -name '*.core' -delete"], ["B", "find . -type d -name __pycache__ -exec rm -rf {} +", "@B/ws"],
    ["B", "find . -type d \\( -name bin -o -name obj \\) -prune -exec rm -rf {} +", "@B/ws"], ["B", "find . -name .DS_Store -type f -delete", "@B/ws"],
    ["B", "find . -name '*.orig' -o -name '*.rej' | xargs rm -f", "@B/ws"], ["B", "cd \"$X\" && find . -name '*.tmp' -delete"],
    ["B", "cd \"$X\" && find . -name node_modules -prune -exec rm -rf {} +"], ["B", "find . -name proj -exec rm -f {} +", "@B/ws"],
    ["B", "find . -maxdepth 1 ! -iname 'P*' -exec rm -rf {} +", "@B/ws"],
  ]);
  rows("PowerShell listings: their filters, exclusions and depth", [
    // deny
    ["PS!", "Get-ChildItem .. | Remove-Item -Recurse"], ["PS!", "Get-ChildItem .. -Directory | Remove-Item -Recurse"],
    ["PS!", "Get-ChildItem .. -Directory | ForEach-Object { Remove-Item $_.FullName -Recurse }"], ["PS!", "gci ../pro* | % { ri $_ -r }"],
    ["PS!", "Get-ChildItem .. -Recurse -Exclude proj | Remove-Item -Recurse -Force", "@R/sub"], ["PS!", "Get-ChildItem -Directory -Exclude p[a-z]* | Remove-Item -Recurse", "@B/ws"],
    ["PS!", "Get-ChildItem -Recurse -Directory -Filter p* | Remove-Item -Recurse", "@B"],
    // silent
    ["PS", "Get-ChildItem (Join-Path $PWD dist) | Remove-Item -Recurse -Force"], ["PS", "Get-ChildItem .. -File | Remove-Item -Force"],
    ["PS", "Get-ChildItem .. -Filter *.log | Remove-Item -Recurse"], ["PS", "Get-ChildItem .. -Exclude proj | Remove-Item -Recurse"],
    ["PS", "Get-ChildItem .. | Where-Object { $_.Name -like '*.log' } | Remove-Item -Recurse"], ["PS", "foreach ($d in Get-ChildItem dist) { Remove-Item $d.FullName -Recurse }"],
    ["PS", "Get-ChildItem -Recurse -Directory -Filter bin | Remove-Item -Recurse -Force", "@B/ws"], ["PS", "Get-ChildItem -Recurse -Include *.log | Remove-Item -Force", "@B/ws"],
    ["PS", "Get-ChildItem -Directory -Exclude pr* | Remove-Item -Recurse", "@B/ws"], ["PS", "Get-ChildItem @B/ws/pro* -Exclude proj | Remove-Item -Recurse", "@B"],
    ["PS", "$dir = (Resolve-Path ./dist).Path; Get-ChildItem $dir | Remove-Item -Recurse -Force"],
  ]);
  rows("the folder in a variable, a loop's value, an expression", [
    // deny
    ["B!", "D=\"$PWD\"; rm -rf \"$D\""], ["B!", "D=\"$HOME/hp\"; rm -rf \"$D/proj\"", "@B", "@H/hp/proj"], ["B!", "D=$(pwd); rm -rf $D"], ["B!", "D=\"$(pwd)/..\"; rm -rf \"$D/proj\""],
    ["B!", "D=`pwd`; rm -rf \"$D\""], ["PS!", "$d = $PWD; Remove-Item $d -Recurse -Force"], ["PS!", "$d = Get-Location; Remove-Item $d -Recurse"],
    ["PS!", "$d = (Get-Location).Path; Remove-Item $d -Recurse"], ["PS!", "Remove-Item $PWD.Path -Recurse"], ["PS!", "Remove-Item \"$($PWD.Path)\" -Recurse"],
    ["PS!", "Remove-Item \"$($PWD.Path)\\..\\proj\" -Recurse"], ["PS!", "$d=Get-Location; ri $d -r"], ["B!", "F=-rf; rm $F ../proj"],
    ["PS!", "$a=@('x','..'); $a | Remove-Item -Recurse", "@R/sub"], ["PS!", "'../proj','x' | % { ri \"$($_)\" -r }"],
    ["B!", "for d in ../x ..; do for e in proj y; do rm -rf \"$d/$e\"; done; done"], ["B!", "for d in \"$PWD\" x; do rm -rf \"$d\"; done"],
    ["B!", "ls | xargs -I{} rm -rf \"$PWD/{}\"", "@B/ws"], ["B!", "D=../proj; rm -r \"$D\""], ["B!", "for o in -f -rf; do rm $o ../proj; done"], ["B!", "F='-v -r'; rm $F ../proj"],
    ["PS!", "$o=@{Recurse=$true}; Remove-Item ../proj @o"], ["PS!", "$d='../proj'; Remove-Item $d -Force -Recurse"],
    // silent
    ["PS", "$d = \"$PWD\\dist\"; Remove-Item $d -Recurse"], ["B", "D=\"$PWD/dist\"; rm -rf \"$D\""], ["B", "PWD=/x; rm -rf \"$PWD\""], ["B", "G=echo; $G rm -rf .."],
    ["B", "while read d; do rm -rf \"$d\"; done < l"], ["B", "for d in a b; do e=\"../$d\"; rm -rf $e; done"], ["B", "F=-f; rm $F ../proj"], ["B", "D=../proj; rm \"$D\""],
    ["B", "D=../proj; rm -f \"$D\""], ["B", "for o in -f -i; do rm $o ../proj; done"], ["B", "for d in a ..; do rm $d/proj; done"], ["B", "for f in a b; do rm \"$f\"; done"],
    ["PS", "$d='../proj'; Remove-Item $d"],
  ]);
  rows("the rest: no recursion takes no folder, a dry run, text and other programs' arguments", [
    // deny
    ["PS!", "Remove-Item ../proj -Recurse -WhatIf:$false"], ["PS!", "cmd /c \"rd /q /s ..\\proj\""], ["PS!", "'../proj' | Remove-Item -Recurse"],
    ["PS!", "@('x','../proj') | Remove-Item -Recurse"], ["B!", "ls | xargs rm -rf", "@B/ws"], ["PS!", "cmd /c \"for %d in (..\\proj) do rd /s /q %d\""], ["PS!", "Rename-Item ../proj old"],
    ["PS!", "[IO.Directory]::Move('../proj','../x')"], ["B!", "ls | xargs -I{} rm -rf {}", "@B/ws"], ["B!", "ls | xargs -I{} rm -rf ./{}", "@B/ws"], ["B!", "rm $F ../proj"],
    ["B!", "rm \"${OPTS[@]}\" ../proj"], ["PS!", "Remove-Item ../proj -Recurse:$r"], ["PS!", "Remove-Item ../* -Exclude dist -Recurse"], ["PS!", "Remove-Item /b/ws -Recurse -Force"],
    ["B!", "rm -rf /"], ["B!", "ls ../ws | xargs -I{} rm -rf ../ws/{}", "@B/ws"],
    // silent
    ["B", "rm -f ../*"], ["B", "rmdir ../*"], ["B", "rmdir ../proj"], ["PS", "Remove-Item ../proj"], ["PS", "Remove-Item ../proj -Recurse -WhatIf"], ["PS", "cmd /c \"rd ..\\proj\""],
    ["B", "grep -rl foo .. | xargs rm -rf", "@R/sub"], ["B", "ls .. | xargs rm -rf", "@R/sub"], ["B", "rm -rf app/[id]"], ["B", "git commit -m \"rm -rf ..\""], ["B", "echo \"rm -rf ..\""],
    ["B", "docker exec c rm -rf .."], ["B", "ssh h \"rm -rf ..\""], ["B", "xargs -I{} rm -rf packages/{} < l"],
    ["PS", "cmd /c \"for /d /r . %d in (bin,obj) do @if exist \\\"%d\\\" rd /s /q \\\"%d\\\"\""], ["PS", "Move-Item ../proj ../gone -WhatIf"], ["PS", "[IO.File]::Delete('../proj')"],
    ["B", "ls | xargs -I{} rm -rf old/{}", "@B/ws"], ["B", "ls -d */ | xargs -I{} rm -rf {}node_modules", "@B/ws"], ["B", "ls | xargs -I{} rm -rf {}/node_modules", "@B/ws"],
    ["PS", "Remove-Item ../proj -Recurse:$false"], ["PS", "Remove-Item ../* -Include *.tmp -Recurse"], ["PS", "Remove-Item ../* -Exclude proj -Recurse"],
    ["PS", "Remove-Item /x/ws -Recurse -Force"], ["B", "rm -rf /x/ws"], ["B", "ls ../other | xargs rm -rf", "@B/ws"],
  ]);
  // What it costs, as counts. Loops multiply: the texts they make are bounded, and a command past the bound is refused, not read in part —
  // in a project the session guards; one merely on the disk below it says nothing of what was not read
  {
    const vals = (n, p) => Array.from({ length: n }, (_, i) => p + i).join(" "), R = "C:/b/ws/proj";
    const loop = (n, uses) => "for d in " + vals(n, "x") + "; do " + Array.from({ length: uses }, (_, i) => "rm -rf \"$d/" + i + "\"").join("; ") + "; done";
    const size = (c) => { const W = S.removedFolders(c, "bash", R, true); return [W.folders.size, W.over]; };
    const got = { small: size(loop(40, 40)), many: size(loop(700, 700)), square: size("for a in " + vals(100, "x") + "; do for b in " + vals(100, "y") + "; do rm -rf \"$a/$b\"; done; done") };
    ok(got.small[0] === 1600 && got.small[1] === null && got.many[0] <= 16384 && got.many[1] === "texts" && got.square[0] <= 2 && got.square[1] === "texts" && read("B", loop(700, 700), R, R, true) === "deny",
      "1.52 whole folders — a loop's values put in its uses are counted: 1,600 are read, 490,000 are past the bound and refused (got " + js(got) + ")");
    // an expression nested past the reading, or too long for the tests it makes: refused, none read in part
    const nest = read("B", "find . " + "! ".repeat(80) + "-name x -delete", R, R, true), W = S.removedFolders("find . " + "-name x -o ".repeat(5000) + "-name y -delete", "bash", R, true);
    const decide = (project, sub) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", cwd: R, tool_input: { command: "find" } }, "deny", { whole: W, later: false, sub, project, lang: "en", meta: {} }).decision;
    const L = S.removedFolders(loop(700, 700), "bash", "C:/b", true), over = [false, true].map((sub) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", cwd: "C:/b", tool_input: { command: "rm" } }, "deny", { whole: L, later: false, sub, project: R, lang: "en", meta: {} }).decision);
    const many = []; for (let i = 0; i < 40; i++) many.push(decide(R));
    ok(nest === "deny" && many[0] !== "deny" && many[39] === "deny" && decide(R, true) !== "deny" && over[0] === "deny" && over[1] !== "deny",
      "1.52 whole folders — find: an expression nested past the bound is refused; the tests run are counted for the whole decision; what a reading left unread says nothing of a project below (got " + js([nest, many.indexOf("deny"), over]) + ")");
  }
};
