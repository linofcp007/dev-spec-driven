"use strict";
// Guards and hooks — the approval guard's reading of the folders a command takes whole (engine/shell-folders.js removedFolders), by the text alone: cds, variables, loops, rsync's and robocopy's rules, find's expression, PowerShell's listings.

// Each row: the shell (B, PS; `!`: refused at deny; `?`: the disk has to say; `=`: nothing once it is asked (none of these folders exists); else it says nothing), the command, the folder it runs in (@R, the project, where left
// out), the project (@R where left out). @B is the folder of every path, @R is @B/ws/proj, @H the home folder. No path of theirs exists:
// the file system is asked nothing but where a row says so. Windows' reading, on every platform; Bash rows that name no drive in the POSIX one too.
exports.run = async ({ ok, S }) => {
  const js = JSON.stringify, H = require("os").homedir().split(String.fromCharCode(92)).join("/");
  const read = (tool, command, cwd, project, win, disk = false) => {
    const W = S.removedFolders(command, tool === "PS" ? "ps" : "bash", cwd, win);
    if (!W) return "silent";
    const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool === "PS" ? "PowerShell" : "Bash", cwd, tool_input: { command } }, "deny", { whole: W, later: disk, project, lang: "en", meta: {} });
    return d.decision === "deny" ? "deny" : d.later === true ? "later" : "silent";
  };
  const rows = (name, list) => {
    const wrong = [];
    let n = 0;
    for (const [t, c, cwd, project] of list) for (const win of [true, false]) {
      const tool = t.replace(/[!?=]/, ""), B = win ? "C:/b" : "/b", put = (s) => s.replace(/@([BRH])(?![\w(])/g, (m, k) => (k === "H" ? H : k === "B" ? B : B + "/ws/proj"));
      if (!win && (tool === "PS" || /@H|cmd |robocopy|\\\w|PROJ/.test(c + project))) continue;
      const got = read(tool, put(c), put(cwd || "@R"), put(project || "@R"), win);
      n++;
      if (t.endsWith("!") ? got !== "deny" : t.endsWith("?") ? got !== "later" : t.endsWith("=") ? got !== "later" || read(tool, put(c), put(cwd || "@R"), put(project || "@R"), win, true) !== "silent" : got === "deny") wrong.push([got, win ? "win" : "posix", c.slice(0, 140)]);
    }
    ok(wrong.length === 0, "1.52 whole folders — " + name + " (" + n + " readings; wrong: " + js(wrong) + ")");
  };

  // (1.57: in Git Bash the folder above a drive is its own root, where each drive is a folder of one letter)
  rows("a path that climbs past its drive is at the drive's root", [
    ["B!", "cd ../../../../../.. && rm -rf b/ws"], ["B!", "rm -rf ../../../../../b/ws"], ["B!", "for i in 1 2 3; do cd ..; done; cd ../../..; cd b; rm -rf ws"], ["PS!", "cd ../../../../..; Remove-Item b/ws/proj -Recurse"],
    ["PS!", "Remove-Item ../../../../../../b/ws -Recurse -Force"], ["PS!", "cd @B; cd ..; cd ..; ri b/ws -r"], ["PS!", "cd @B; cd ../../..; ri b/ws -r"], ["PS!", "cd ..\\..\\..\\..\\..; cd b\\ws; ri proj -r"], ["PS!", "bash -c 'cd ../../../../..; rm -rf c/b/ws'"],
    ["PS!", "bash -c 'rm -rf ../../../../../c/b/ws'"], ["B", "cd ../../../../../.. && rm -rf b/x"], ["B", "rm -rf ../../../../../b/ws/proj/dist"], ["PS", "cd ../../../../..; Remove-Item ws/proj -Recurse"], ["PS", "cd ../../../../..; cd b/ws/proj; ri dist -r"],
  ]);
  rows("where the command is: cd by home, a variable, popd, `cd -`, what source and eval run; a child's own cd stays in it, a folder no text gives is none", [
    // deny
    ["B!", "cd ~/hp && rm -rf proj", "@B", "@H/hp/proj"], ["B!", "cd \"$HOME/hp\" && rm -rf proj", "@B", "@H/hp/proj"], ["B!", "cd ~ && cd hp && rm -rf proj", "@B", "@H/hp/proj"],
    ["B!", "cd && rm -rf hp", "@B", "@H/hp/proj"], ["PS!", "cd $HOME\\hp; Remove-Item proj -Recurse -Force", "@B", "@H/hp/proj"],
    ["PS!", "Set-Location $env:USERPROFILE\\hp; ri proj -r -fo", "@B", "@H/hp/proj"], ["B!", "source ~/.bashrc && rm -rf ../proj"], ["B!", ". ./env.sh; rm -rf ../proj"],
    ["B!", "pushd ../x; ls; popd; rm -rf ../proj"], ["B!", "pushd /tmp && make && popd && rm -rf ../proj"], ["B!", "eval \"rm -rf ../proj\""], ["B!", "eval \"cd ..\"; rm -rf proj"],
    ["PS!", "Invoke-Expression \"Remove-Item ../proj -Recurse\""], ["PS!", "iex 'cd ..'; ri proj -r"], ["B!", "cd /tmp; cd -; rm -rf ../proj"], ["B!", "cd .. ; cd x; cd -; rm -rf proj"],
    ["B!", "cmd //c \"cd /d %USERPROFILE%\\hp && rd /s /q proj\"", "@B", "@H/hp/proj"], ["B!", "(cd /tmp && ls); rm -rf ../proj"], ["B!", "bash -c 'cd /tmp'; rm -rf ../proj"],
    ["B!", "cd \"$X\"; cd @B/ws; rm -rf proj"], ["B!", "D=\"$PWD\"; cd /tmp; rm -rf \"$D\""], ["B!", "cd ..; D=\"$PWD\"; cd /tmp; rm -rf \"$D/proj\""], ["B!", "cd \"$X\" && rm -rf .."],
    ["PS!", "cd..; Remove-Item proj -Recurse -Force"], ["B!", "cd .. && rm -rf \"$OLDPWD\""], ["B!", "eval rm -rf ../proj"], ["B!", "bash -c 'cd ~ && rm -rf work'", "@B/ws", "@H/work/hproj"],
    ["B!", "cd -- .. && rm -rf proj"], ["B!", "pushd -- .. && rm -rf proj"], ["B!", "cd -P -- .. && rm -rf proj"],
    // silent
    ["B", "(cd .. ; ls); rm -rf proj"], ["B", "bash -c 'cd ..'; rm -rf proj"], ["B", "cd /tmp && rm -rf proj"], ["B", "cd \"$X\" && rm -rf proj", "@B/ws"],
    ["B", "cd packages/a && rm -rf dist && cd ../.. && cd packages/b && rm -rf dist"],
    ["B", "wsl -d Ubuntu -- bash -c 'cd ~ && rm -rf *'", "@H", "@H/work/hproj"], ["B", "cd -- sub && rm -rf dist"],
  ]);
  rows("rsync: what a delete empties, the rules that keep .specs/, a dry run", [
    // deny
    ["B!", "rsync -a --delete ../x/ ./"], ["B!", "rsync -a --delete ../x/proj ../"], ["B!", "rsync -a --delete /mnt/x/proj .."], ["B!", "rsync -a --delete \"$SRC/\" ./"],
    ["B!", "rsync -a --delete '--exclude={.git,.specs}' ../x/ ./"], ["B!", "rsync -a --delete --exclude=/.specs ../x/ ../"],
    ["B!", "rsync -a --delete --include='*/' --exclude=.specs ../x/ ./"], ["B!", "rsync -a --delete --exclude=.specs --delete-excluded ../x/ ./"],
    ["B!", "rsync -a --delete --exclude node_modules ../x/ ./"], ["B!", "rsync -a --remove-source-files ./ /mnt/new/"], ["B!", "rsync -a --delete --include=.specs --exclude=.specs ../e/ ./"],
    ["B!", "rsync -a --delete --exclude=/.specs ../e/ ./", "@B/ws"], ["B!", "rsync -a --delete --delete-excluded --exclude=.specs ../e/ ./"], ["B!", "rsync -a --delete ../e/ ./", "@B/ws"],
    ["B!", "rsync -a --delete --filter='merge x' --exclude=.specs ../e/ ./"], ["B!", "rsync -a --delete --exclude='roadmap.json' ../e/ ./"], ["B!", "rsync -aR --delete x/./ws/proj ./", "@B"],
    ["B!", "rsync -aR --delete --exclude=/proj/.specs x/./ws/proj ./", "@B"], ["B!", "rsync -a --delete --include='.specs/a*' --exclude='.specs/*' ../x/ ./"],
    // silent
    ["B", "rsync -a --delete ../x ./"], ["B", "rsync -a --delete proj ..", "@B/new"], ["B", "rsync -an --delete ../x/ ./"], ["B", "rsync -av --dry-run --delete ../x/ ./"],
    ["B", "rsync -a --delete --exclude={.git,.specs} ../x/ ./"], ["B", "rsync -a --delete --exclude '.*' ../x/ ./"], ["B", "rsync -a --delete --exclude '.specs/**' ../x/ ./"],
    ["B", "rsync -a --delete --filter='P .specs' ../x/ ./"], ["B", "rsync -a --delete -f'- .specs' ../x/ ./"], ["B", "rsync -a --delete -f '- .specs' ../x/ ./"],
    ["B", "rsync -a --delete --exclude=/.specs ../x/ ./"], ["B", "rsync -a --delete --filter='P .specs' --delete-excluded ../x/ ./"], ["B", "rsync -a ../x/ ./"],
    ["B", "rsync --delete ../x/ ./"], ["B", "rsync -a --delete --exclude proj ../e/ ./", "@B/ws"], ["B", "rsync -a --delete --exclude=/proj/ ../e/ ./", "@B/ws"],
    ["B", "rsync -a --delete --exclude=.git --include='*.js' --exclude=.specs ../e/ ./"], ["B", "rsync -a --delete --include='*/' --include='*.js' --exclude='*' ../e/ ./"],
    ["B", "rsync -a --delete --exclude=/.specs ../e/ ./"], ["B", "rsync -a --delete --exclude=.specs ../e/ ./", "@B/ws"], ["B", "rsync -a --delete --exclude='*.json' ../e/ ./"],
    ["B", "rsync -a --delete --exclude=.specs/ ../e/ ./"], ["B", "rsync -a --delete --exclude=proj/.specs ../e/ ./", "@B/ws"], ["B", "rsync -aR --delete a/./b/proj ./", "@B/ws"],
    ["B", "rsync -aR --delete a/proj ./", "@B/ws"], ["B", "rsync -aR --delete --exclude=/ws/proj/.specs x/./ws/proj ./", "@B"], ["B", "rsync -a --delete --filter='P .specs' \"$X/\" ./"],
    ["B", "rsync -a --delete --filter='P /.specs/' \"$(foo)/\" ./"], ["B", "rsync -a --delete --include='.specs/.*' --exclude='.specs/*' ../x/ ./"],
  ]);
  rows("robocopy: a mirror, its excluded folders, a list only, a filtered move", [
    // deny
    ["PS!", "robocopy ..\\empty . /MIR"], ["PS!", "robocopy ..\\empty . /MIR /XD sub\\.specs"], ["PS!", "robocopy . ..\\new /MOVE /E"], ["PS!", "robocopy ..\\empty . *.log /MIR"],
    ["B!", "robocopy ../empty . //MIR"], ["PS?", "robocopy C:\\e .. /MIR /XD .specs", "@R", "@R"], ["PS?", "robocopy C:\\e . /MIR /XD .specs", "@B/ws", "@R"],
    ["PS?", "robocopy C:\\e packages /MIR /XD .specs", "@B/mono", "@B/mono/packages/app"], ["PS!", "robocopy C:\\e . *.js /E /PURGE", "@B/ws"], ["PS!", "robocopy C:\\e . /PURGE", "@B/ws"],
    ["PS!", "robocopy . C:\\e /MOVE /E", "@B/ws"], ["PS?", "robocopy C:\\e @B\\ws /MIR /XD @R\\.specs", "@B/ws", "@R"], ["PS!", "robocopy C:\\e . /MIR /XD x", "@B/ws"],
    ["PS!", "robocopy . C:\\e /MOVE /E /XD node_modules", "@B/ws"], ["PS!", "robocopy C:\\e . /PURGE /XD x", "@B/ws"], ["B!", "robocopy \"$(foo)\" . /MIR /XD C:/b/ws/proj", "@B"],
    ["B!", "robocopy \"$(foo)\" . /MIR /XD proj", "@B"], ["B!", "robocopy e . /MIR /XD x; robocopy e . /MIR /XD .specs"],
    // silent
    ["PS", "robocopy ..\\empty . /MIR /XD .specs"], ["PS", "robocopy ..\\empty . /MIR /XD node_modules .s*"], ["PS", "robocopy ..\\empty . /MIR /XD \"C:\\b\\ws\\proj\\.specs\""],
    ["PS", "robocopy ..\\empty . /MIR /XD \"$PWD\\.specs\""], ["PS", "robocopy ..\\empty . /MIR /L"], ["PS", "robocopy . ..\\new *.log /MOVE /S"], ["PS", "robocopy . ..\\new /MOVE"],
    ["B", "robocopy ../empty . //MIR //XD .specs"], ["PS", "robocopy C:\\e . /MIR /XD .specs"], ["PS", "robocopy C:\\e . /MIR /XD proj", "@B/ws"], ["PS", "robocopy C:\\e .. /MIR /XD proj"],
    ["PS", "robocopy C:\\e . /MIR /XX", "@B/ws"], ["PS", "robocopy C:\\e . *.js /PURGE", "@B/ws"], ["PS", "robocopy C:\\e . /E /PURGE /XD proj", "@B/ws"],
    ["PS", "robocopy . C:\\e /MOVE /E /XD .specs", "@B/ws"], ["PS", "robocopy C:\\e @B\\ws /MIR /XD @R", "@B/ws"], ["B=", "robocopy . ../o /MOVE /E /XD proj", "@B/ws"],
    ["B=", "robocopy ws ../o /MOVE /E /XD .specs", "@B"], ["B", "robocopy \"$(foo)\" . /MIR /XD C:/b/ws", "@B"],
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
    ["B!", "for d in dist app; do find . -type d -name \"$d\" -prune -exec rm -rf {} +; done", "@B/mono", "@B/mono/packages/app"],
    ["B!", "N=app; find . -type d -name \"$N\" -exec rm -rf {} +", "@B/mono", "@B/mono/packages/app"],
    ["B!", "find . -type d -regex '.*/\\(app\\|dist\\)' -prune -exec rm -rf {} +", "@B/mono", "@B/mono/packages/app"],
    ["B!", "find . -type d -regex '.*/a[a-z]*' -exec rm -rf {} +", "@B/mono", "@B/mono/packages/app"],
    ["B!", "find . -mindepth 1 ! -name \"$X\" -exec rm -rf {} +", "@B/mono", "@B/mono/packages/app"],
    ["B!", "find packages -maxdepth 1 -name app | xargs -I % rm -rf %", "@B/mono", "@B/mono/packages/app"],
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
    ["B", "find . -maxdepth 1 ! -iname 'P*' -exec rm -rf {} +", "@B/ws"], ["B", "find . -maxdepth 1 -exec sh -c '[ -f \"$1/package.json\" ] && rm -rf \"$1\"' _ {} ;", "@B/ws"],
    ["B", "for d in node_modules dist .next; do find . -type d -name \"$d\" -prune -exec rm -rf {} +; done", "@B/mono", "@B/mono/packages/app"],
    ["B", "N=node_modules; find . -type d -name \"$N\" -prune -exec rm -rf {} +", "@B/mono", "@B/mono/packages/app"],
    ["B", "for e in log tmp bak; do find . -name \"*.$e\" | xargs rm -rf; done", "@B/mono", "@B/mono/packages/app"],
    ["B", "find . -type d -regex '.*/\\(node_modules\\|dist\\)' -prune -exec rm -rf {} +", "@B/mono", "@B/mono/packages/app"],
    ["B", "find . -regextype posix-extended -type d -regex '.*/(node_modules|dist)' -prune -exec rm -rf {} +", "@B/mono", "@B/mono/packages/app"],
    ["B", "find . -type d -name \"$X\" -exec rm -rf {} +", "@B/mono", "@B/mono/packages/app"], ["B", "find . -type f -regex '.*\\.log' -delete", "@B/mono", "@B/mono/packages/app"],
  ]);
  rows("a condition on the item inside the loop: what a wildcard or a listing gave is not judged past it, names written out are", [
    // deny
    ["PS!", "Get-ChildItem | % { if ($_.PSIsContainer) { Remove-Item $_ -Recurse -Force } }", "@B/ws"],
    ["PS!", "Get-ChildItem | % { if (Test-Path $_) { Remove-Item $_ -Recurse -Force } }", "@B/ws"],
    ["PS!", "Get-ChildItem | % { if ($_.Name -eq 'x') { 'y' } }; Get-ChildItem | % { Remove-Item $_ -Recurse -Force }", "@B/ws"],
    ["B!", "for d in */; do [ -d \"$d\" ] && rm -rf \"$d\"; done", "@B/ws"], ["B!", "for d in *; do [ -f \"$d\" ] && mv \"$d\" x; done; for d in *; do rm -rf \"$d\"; done", "@B/ws"],
    ["PS!", "cmd /c 'for /d %d in (*) do if exist \"%d\" rd /s /q \"%d\"'", "@B/ws"], ["B!", "for d in proj x; do if grep -q a \"$d/y\"; then rm -rf \"$d\"; fi; done", "@B/ws"],
    ["B!", "for d in proj x; do [ -f \"$d/y\" ] && rm -rf \"$d\"; done", "@B/ws"], ["PS!", "foreach ($d in 'proj','x') { if ($d -ne 'x') { Remove-Item $d -Recurse } }", "@B/ws"],
    // silent
    ["B", "grep -rl foo .. | xargs rm -rf", "@R/sub"], ["PS", "cmd /c \"for /d /r . %d in (bin,obj) do @if exist \\\"%d\\\" rd /s /q \\\"%d\\\"\""],
    ["PS", "Get-ChildItem -Recurse -Directory | ForEach-Object { if ($_.Name -in 'bin','obj') { Remove-Item $_.FullName -Recurse -Force } }"],
    ["PS", "Get-ChildItem -Recurse -Directory | ForEach-Object { if ($_.Name -eq 'node_modules') { Remove-Item $_.FullName -Recurse -Force } }", "@B/mono", "@B/mono/packages/app"],
    ["PS", "Get-ChildItem -Recurse | % { if ($_.Name -match '\\.(tmp|bak)$') { Remove-Item $_.FullName -Recurse -Force } }"],
    ["PS", "Get-ChildItem | % { if ($_.Name -like '*.log') { Move-Item $_ logs } }", "@B/ws"], ["PS", "Get-ChildItem | % { if (-not $_.PSIsContainer) { Move-Item $_ logs } }", "@B/ws"],
    ["PS", "Get-ChildItem | % { if (!$_.PSIsContainer) { Move-Item $_ logs } }", "@B/ws"],
    ["PS", "Get-ChildItem | % { if ($_.Name.StartsWith('tmp')) { Remove-Item $_ -Recurse -Force } }", "@B/ws"],
    ["PS", "foreach ($d in Get-ChildItem) { if ($keep -notcontains $d.Name) { Remove-Item $d -Recurse -Force } }", "@B/ws"],
    ["PS", "Get-ChildItem | % { switch ($_.Name) { 'dist' { Remove-Item $_ -Recurse -Force } } }", "@B/ws"],
    ["PS", "Get-ChildItem | % { if (Test-Path (Join-Path $_.FullName 'package.json')) { Remove-Item $_ -Recurse -Force } }", "@B/ws"],
    ["PS", "Get-ChildItem | % { $n = Split-Path $_ -Leaf; if ($n -eq 'proj') { return }; Remove-Item $_ -Recurse -Force }", "@B/ws"],
    ["B", "for f in *; do [ -f \"$f\" ] && mv \"$f\" archive/; done", "@B/ws"], ["B", "for d in *; do case $d in tmp*) rm -rf \"$d\";; esac; done", "@B/ws"],
    ["B", "for d in packages/*; do [ -f \"$d/package.json\" ] || rm -rf \"$d\"; done", "@B/mono", "@B/mono/packages/app"],
    ["B", "for d in packages/*/; do name=$(basename \"$d\"); [ \"$name\" = app ] && continue; rm -rf \"$d\"; done", "@B/mono", "@B/mono/packages/app"],
    ["B", "for d in *; do if [[ $d == tmp* ]]; then rm -rf \"$d\"; fi; done", "@B/ws"], ["B", "for d in *; do if grep -q x \"$d/y\"; then rm -rf \"$d\"; fi; done", "@B/ws"],
    ["B", "for d in *; do grep -q x \"$d/y\" && rm -rf \"$d\"; done", "@B/ws"], ["B", "for d in *; do test -f \"$d/y\" && rm -rf \"$d\"; done", "@B/ws"],
    ["B", "ls | xargs -I{} sh -c '[ -f \"{}\" ] && rm -rf \"{}\"'", "@B/ws"], ["PS", "cmd /c 'for /d %d in (*) do if exist \"%d\\package.json\" rd /s /q \"%d\"'", "@B/ws"],
    ["PS", "git diff --name-only | % { $_ -replace '/', '\\' } | Move-Item -Destination ..\\tmp"],
    ["PS", "foreach ($d in Get-ChildItem) { if ($d.Name -eq 'x') { Remove-Item $d -Recurse } }", "@B/ws"],
    ["B", "for d in *; do if [ -z \"$(ls -A \"$d\")\" ]; then rm -rf \"$d\"; fi; done", "@B/ws"],
    ["B", "for d in *; do if [ $(du -s \"$d\" | cut -f1) -gt 100 ]; then rm -rf \"$d\"; fi; done", "@B/ws"],
  ]);
  rows("a stage of the pipeline names no folder; what stands alone before a pipe, a foreach over a listing, an item by its name, a word after a ( … )", [
    // deny
    ["PS!", "Get-ChildItem | % { Write-Output $_.Name; Remove-Item $_ -Recurse -Force }", "@B/ws"], ["PS!", "Move-Item (Join-Path $PWD proj) ..\\archive", "@B/ws"],
    ["PS!", "Move-Item (Get-Location) ..\\archive"], ["PS!", "Move-Item (Get-Item proj) ../archive", "@B/ws"], ["PS!", "Move-Item @('proj','proj2') ..\\x", "@B/ws"],
    ["PS!", "Rename-Item (Get-Location) .\\x"],
    ["PS!", "Get-ChildItem packages -Directory | ForEach-Object { Remove-Item \"packages\\$($_.Name)\" -Recurse -Force }", "@B/mono", "@B/mono/packages/app"],
    ["PS!", "Get-ChildItem -Directory | % { Remove-Item $_.Name -Recurse }", "@B/ws"],
    ["PS!", "Get-ChildItem packages | % { Remove-Item (Join-Path packages $_.Name) -Recurse }", "@B/mono", "@B/mono/packages/app"],
    ["PS!", "foreach ($d in Get-ChildItem packages) { Remove-Item \"packages/$($d.Name)\" -Recurse }", "@B/mono", "@B/mono/packages/app"],
    ["PS!", "Get-ChildItem | % { Move-Item $_.FullName \"old/$($_.Name)\" }", "@B/ws"],
    ["PS!", "foreach ($d in Get-ChildItem packages -Directory) { Remove-Item $d.FullName -Recurse -Force }", "@B/mono", "@B/mono/packages/app"],
    ["PS!", "foreach ($d in (Get-ChildItem packages)) { Remove-Item $d -Recurse }", "@B/mono", "@B/mono/packages/app"],
    ["PS!", "foreach ($d in Get-ChildItem) { Move-Item $d.FullName C:/old }", "@B/ws"], ["PS!", "foreach ($d in Get-Item ..) { Remove-Item $d -Recurse }"],
    ["PS!", "foreach ($d in (Get-ChildItem -Directory).Name) { Remove-Item $d -Recurse }", "@B/ws"],
    // (1.53: a filter read — what it lets through is listed still: the project's .specs/ is one of them)
    ["PS!", "gci | ? { $_.Name -ne '.' } | ri -r"], ["PS!", "Get-ChildItem -Directory | Where-Object { $_.Name -ne 'x' } | Remove-Item -Recurse", "@B/ws"],
    // silent
    ["PS", "Get-ChildItem .. | Where-Object { $_.Name -like '*.log' } | Remove-Item -Recurse"], ["PS", "foreach ($d in Get-ChildItem dist) { Remove-Item $d.FullName -Recurse }"],
    ["PS", "git status --short | % { $_.Substring(3).Replace('/', '\\') } | Remove-Item -Recurse"], ["PS", "Get-Content .gitignore | % { $_.Trim('/') } | Remove-Item -Recurse -Force"],
    ["PS", "Get-ChildItem -Directory | Where-Object { $_.Name -ne 'proj' } | Remove-Item -Recurse -Force", "@B/ws"],
    ["PS", "Get-ChildItem -Directory | ? { $_.Name -notin 'proj','x' } | Remove-Item -Recurse", "@B/ws"],
    ["PS", "Get-ChildItem -Directory | Where-Object { $_.Name -notlike 'proj*' } | % { Remove-Item $_.FullName -Recurse }", "@B/ws"],
    ["PS", "Get-ChildItem .. -Directory | Where-Object { $_.FullName -ne \"$PWD\" } | Remove-Item -Recurse"],
    ["PS", "Get-ChildItem -Directory | ? { -not ($_.Name -eq 'proj') } | Move-Item -Destination old", "@B/ws"], ["PS", "gci | ? { $_.Name -eq '.' } | ri -r"], ["PS", "gci | ? { $_.Name -ne '.specs' } | ri -r"],
    ["PS", "Get-ChildItem packages -Directory | % { Remove-Item \"packages\\$($_.Name)\\dist\" -Recurse -Force }", "@B/mono", "@B/mono/packages/app"],
    ["PS", "Get-ChildItem *.log | % { Remove-Item $_.Name -Recurse }", "@B/ws"],
    ["PS", "Get-ChildItem packages | % { Remove-Item \"out/$($_.Name)\" -Recurse }", "@B/mono", "@B/mono/packages/app"],
    ["PS", "foreach ($d in Get-ChildItem packages -Directory) { Remove-Item \"$($d.FullName)/dist\" -Recurse -Force }", "@B/mono", "@B/mono/packages/app"],
    ["PS", "foreach ($d in Get-ChildItem -Directory | ? { $_.Name -ne 'proj' }) { Remove-Item $d.FullName -Recurse }", "@B/ws"],
    ["PS", "foreach ($d in (Get-ChildItem -Directory | ? { $_.Name -ne 'proj' })) { Remove-Item $d.FullName -Recurse }", "@B/ws"],
    ["PS", "foreach ($d in Get-ChildItem -Directory -Exclude proj) { Remove-Item $d.FullName -Recurse }", "@B/ws"],
    ["PS", "foreach ($f in Get-ChildItem *.log) { Remove-Item $f -Recurse }", "@B/ws"], ["PS", "foreach ($d in Get-Content list.txt) { Remove-Item $d -Recurse }", "@B/ws"],
    ["PS", "(Get-Item ..).Name | Remove-Item -Recurse"], ["PS", "foreach ($d in @(Get-ChildItem | ? { $_.Name -ne 'proj' })) { Remove-Item $d -Recurse }", "@B/ws"],
    ["PS", "foreach ($d in Get-Content ..) { Remove-Item $d -Recurse }"],
  ]);
  rows("PowerShell listings: their filters, exclusions and depth", [
    // deny
    ["PS!", "Get-ChildItem .. | Remove-Item -Recurse"], ["PS!", "Get-ChildItem .. -Directory | Remove-Item -Recurse"],
    ["PS!", "Get-ChildItem .. -Directory | ForEach-Object { Remove-Item $_.FullName -Recurse }"], ["PS!", "gci ../pro* | % { ri $_ -r }"],
    ["PS!", "Get-ChildItem .. -Recurse -Exclude proj | Remove-Item -Recurse -Force", "@R/sub"], ["PS!", "Get-ChildItem -Directory -Exclude p[a-z]* | Remove-Item -Recurse", "@B/ws"],
    ["PS!", "Get-ChildItem -Recurse -Directory -Filter p* | Remove-Item -Recurse", "@B"], ["PS!", "Get-ChildItem | % { Remove-Item $_ -Recurse -Force }", "@B/ws"],
    ["PS!", "Get-ChildItem proj -Force | Remove-Item -Recurse -Force", "@B/ws"], ["PS!", "gci -r -di proj | ri -r", "@B/ws"], ["PS!", "gci -r -i proj | ri -r -fo", "@B"],
    ["PS!", "gci -r -i app | ri -r -fo", "@B/mono", "@B/mono/packages/app"], ["PS!", "(Get-ChildItem ..).FullName | Remove-Item -Recurse"], ["PS!", "gci ('..') | Remove-Item -Recurse"],
    ["PS!", "foreach ($d in @(Get-ChildItem ..)) { Remove-Item $d -Recurse }"],
    // silent
    ["PS", "Get-ChildItem (Join-Path $PWD dist) | Remove-Item -Recurse -Force"], ["PS", "Get-ChildItem .. -File | Remove-Item -Force"],
    ["PS", "Get-ChildItem .. -Filter *.log | Remove-Item -Recurse"], ["PS", "Get-ChildItem .. -Exclude proj | Remove-Item -Recurse"],
    ["PS", "Get-ChildItem -Recurse -Directory -Filter bin | Remove-Item -Recurse -Force", "@B/ws"], ["PS", "Get-ChildItem -Recurse -Include *.log | Remove-Item -Force", "@B/ws"],
    ["PS", "Get-ChildItem -Directory -Exclude pr* | Remove-Item -Recurse", "@B/ws"], ["PS", "Get-ChildItem @B/ws/pro* -Exclude proj | Remove-Item -Recurse", "@B"],
    ["PS", "$dir = (Resolve-Path ./dist).Path; Get-ChildItem $dir | Remove-Item -Recurse -Force"], ["PS", "Get-ChildItem -Exclude proj | % { Remove-Item $_ -Recurse }", "@B/ws"],
    ["PS", "gci -r -i bin,obj | ri -r -fo", "@B/ws"], ["PS", "gci -r -dir bin | ri -r", "@B/ws"], ["PS", "gci -r -di bin | ri -r", "@B/ws"],
    ["PS", "Get-ChildItem $x.Foo('..') | Remove-Item -Recurse"], ["PS", "(Get-ChildItem ..).Count | Remove-Item -Recurse"], ["PS", "gci -Exclude proj ('..') | Remove-Item -Recurse"],
    ["PS", "gci -File ('..') | Remove-Item -Recurse"], ["PS", "foreach ($d in @(Get-ChildItem dist)) { Remove-Item $d -Recurse }"],
  ]);
  rows("another machine, another user, another program's list", [
    // deny
    ["B!", "su deploy -c 'rm -rf ./*'", "@B/ws"], ["B!", "sudo -u deploy sh -c 'rm -rf ./*'", "@B/ws"], ["B!", "su deploy -c 'x'; rm -rf ~/work", "@B/ws", "@H/work/hproj"],
    ["B!", "pnpm exec rm -rf proj", "@B/ws"], ["B!", "npm exec -- rm -rf proj", "@B/ws"], ["B!", "U=root; sudo -u \"$U\" rm -rf ../proj"],
    // silent
    ["B", "docker exec c rm -rf .."], ["B", "su - deploy -c 'rm -rf ./*'", "@B/ws"], ["B", "sudo -u deploy sh -c 'cd && rm -rf ./*'", "@H", "@H/work/hproj"],
    ["B", "sudo -i sh -c 'rm -rf ./*'", "@B/ws"], ["B", "docker exec web sh -c 'rm -rf ./*'", "@B/ws"],
    ["B", "docker compose run --rm app sh -c \"rm -rf ./*\"", "@B/mono", "@B/mono/packages/app"], ["B", "kubectl exec p -- sh -c 'rm -rf *'", "@B/ws"],
    ["B", "docker exec web sh -c 'rm -rf .'"], ["B", "npm ls -p | xargs rm -rf", "@B/ws"], ["B", "pnpm rm -r proj", "@B/ws"], ["B", "npm rm proj", "@B/ws"],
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
    ["PS!", "$o=@{Recurse=$true}; Remove-Item ../proj @o"], ["PS!", "$d='../proj'; Remove-Item $d -Force -Recurse"], ["PS!", "$d = $PWD.Path + '\\..\\proj'; Remove-Item $d -Recurse -Force"],
    ["PS!", "$d = (Get-Location).Path; Remove-Item $d -Recurse -Force"], ["PS!", "$d = '..' + '\\proj'; Remove-Item $d -Recurse -Force"],
    ["PS!", "$d = Join-Path .. 'proj'; Remove-Item $d -Recurse -Force"], ["PS!", "$d = Resolve-Path ..\\proj; Remove-Item $d -Recurse -Force"], ["B!", "D=..; D+=/proj; rm -rf \"$D\""],
    ["B!", "for x in other proj; do D=../$x; rm -rf \"$D\"; done"], ["B!", "for d in *; do echo \"$d\"; rm -rf \"$d\"; done", "@B/ws"],
    ["B!", "for d in *; do tar czf \"$d.tgz\" \"$d\" && rm -rf \"$d\"; done", "@B/ws"], ["PS!", "$a = @(); $a += '../other'; $a += '../proj'; Remove-Item $a -Recurse"],
    ["PS!", "$a = @(\n'../other'\n'../proj'\n)\nRemove-Item $a -Recurse"], ["PS!", "$null = Remove-Item ../proj -Recurse"], ["B!", "for d in ../proj/; do rm -rf \"${d%/}\"; done"],
    ["B!", "for a in 1; do for a in ../proj; do rm -rf \"$a\"; done; done"], ["PS!", "$a = 'a','..'; $a | Remove-Item -Recurse"], ["PS!", "\"$PWD\" | Remove-Item -Recurse"],
    ["PS!", "$PWD | Remove-Item -Recurse"], ["PS!", "Move-Item (Join-Path $PWD proj) archive", "@B/ws"], ["B!", "X=$(y); $X rm -rf .."],
    ["PS!", "Move-Item (Join-Path $PWD proj) .vscode/x", "@B/ws"], ["PS!", "foreach ($d in (Resolve-Path ..)) { Remove-Item $d -Recurse }"],
    ["PS!", "foreach ($d in (Join-Path . proj)) { Remove-Item $d -Recurse }", "@B/ws"],
    // silent
    ["PS", "$d = \"$PWD\\dist\"; Remove-Item $d -Recurse"], ["B", "D=\"$PWD/dist\"; rm -rf \"$D\""], ["B", "PWD=/x; rm -rf \"$PWD\""], ["B", "G=echo; $G rm -rf .."],
    ["B", "while read d; do rm -rf \"$d\"; done < l"], ["B", "for d in a b; do e=\"../$d\"; rm -rf $e; done"], ["B", "F=-f; rm $F ../proj"], ["B", "D=../proj; rm \"$D\""],
    ["B", "D=../proj; rm -f \"$D\""], ["B", "for o in -f -i; do rm $o ../proj; done"], ["B", "for d in a ..; do rm $d/proj; done"], ["B", "for f in a b; do rm \"$f\"; done"],
    ["PS", "$d='../proj'; Remove-Item $d"], ["PS", "$d = $PWD.Path + '\\dist'; Remove-Item $d -Recurse -Force"],
    ["PS", "$dist = (Get-Location).Path + '\\dist'\nif (Test-Path $dist) { Remove-Item $dist -Recurse -Force }"],
    ["PS", "$root = (Get-Location).Path; $dist = $root + '\\dist'; Remove-Item $dist -Recurse -Force"], ["PS", "$d = \"{0}\\dist\" -f $PWD; Remove-Item $d -Recurse -Force"],
    ["PS", "$p = '.\\' + $name; Remove-Item $p -Recurse -Force"], ["PS", "$d = $PWD.Path + '\\dist'; robocopy C:\\e $d /MIR"], ["B", "D=$PWD; D+=/dist; rm -rf \"$D\""],
    ["B", "D=$PWD; for x in a b; do D=$PWD/packages/$x; rm -rf \"$D\"; done"],
    ["PS", "$c = $env:USERPROFILE + '\\.nuget\\packages\\x'; Remove-Item $c -Recurse -Force", "@H", "@H/work/hproj"], ["PS", "$d = Join-Path $PWD 'dist'; Remove-Item $d -Recurse -Force"],
    ["B", "for f in *\\ *; do mv \"$f\" \"${f// /_}\"; done", "@B/ws"], ["B", "for f in x/*\\ *; do mv \"$f\" \"${f// /_}\"; done", "@B/ws"],
    ["B", "D=../proj; for D in a b; do rm -rf \"$D\"; done"], ["B", "for d in \"my proj\" other; do rm -rf \"../$d\"; done"],
    ["PS", "$d = $PWD.Path; $d += '\\dist'; Remove-Item $d -Recurse"], ["PS", "$x = Get-Item ../proj | Select-Object -First 1; Remove-Item $x -Recurse"],
    ["B", "for a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done\nfor a in 1 2 3 4 5; do for b in 1 2 3; do rm -rf out$a$b; done; done"],
    ["B", "D=(a b); mv \"$D..\" x"], ["B", "D=(a b); mv \"${D}proj\" x", "@B/ws"], ["PS", "$d = Get-Foo x; Move-Item \"$($d)../proj\" y"], ["PS", "\"$(foo),..\" | Remove-Item -Recurse"],
    ["PS!", "foreach ($d in Split-Path ../proj/x) { Remove-Item $d -Recurse }"], // (1.57: the folder of an item — the project's own)
  ]);
  rows("the rest: no recursion takes no folder, a dry run, text and other programs' arguments", [
    // deny
    ["PS!", "Remove-Item ../proj -Recurse -WhatIf:$false"], ["PS!", "cmd /c \"rd /q /s ..\\proj\""], ["PS!", "'../proj' | Remove-Item -Recurse"],
    ["PS!", "@('x','../proj') | Remove-Item -Recurse"], ["B!", "ls | xargs rm -rf", "@B/ws"], ["PS!", "cmd /c \"for %d in (..\\proj) do rd /s /q %d\""], ["PS!", "Rename-Item ../proj old"],
    ["PS!", "[IO.Directory]::Move('../proj','../x')"], ["B!", "ls | xargs -I{} rm -rf {}", "@B/ws"], ["B!", "ls | xargs -I{} rm -rf ./{}", "@B/ws"], ["B!", "rm $F ../proj"],
    ["B!", "rm \"${OPTS[@]}\" ../proj"], ["PS!", "Remove-Item ../proj -Recurse:$r"], ["PS!", "Remove-Item ../* -Exclude dist -Recurse"], ["PS!", "Remove-Item /b/ws -Recurse -Force"],
    ["B!", "rm -rf /"], ["B!", "ls ../ws | xargs -I{} rm -rf ../ws/{}", "@B/ws"], ["PS!", "Remove-Item ('..' + '\\proj') -Recurse -Force"],
    ["B!", "if true; then D=../proj; fi; rm -rf \"$D\""], ["B!", "ls | xargs -I{} sh -c 'rm -rf \"{}\"'", "@B/ws"], ["PS!", "Remove-Item (((gl).Path + '/..') + '/proj') -Recurse"],
    ["PS!", "cmd /c 'for /d %d in (*) do rd /s /q \"%d\"'", "@B/ws"], ["PS!", "Remove-Item * -Recurse -Exclude @('y', 'x')", "@B/ws"], ["PS!", "cmd /c \"cd.. & rd /s /q proj\""],
    ["PS!", "cmd /c \"cd..\\..\\ws & rd /s /q proj\""], ["PS!", "Remove-Item @('..\\other','..\\proj') -Recurse -Force"], ["B!", "A=(../other ../proj); rm -rf \"${A[@]}\""],
    ["B!", "L=\"../other ../proj\"; rm -rf $L"], ["B!", "X=rm; $X -rf ../proj"], ["B!", "X=\"rm -rf\"; $X ../proj"], ["B!", "rm -rf ${X:-../proj}"],
    ["PS!", "Remove-Item '\\\\?\\@R' -Recurse -Force"], ["PS!", "Start-Process cmd -ArgumentList '/c','rd','/s','/q','..\\proj'"], ["PS!", "cmd /c \"start /b rd /s /q ..\\proj\""],
    ["PS!", "Remove-Item proj\\* -Recurse -Force", "@B/ws"], ["B!", "rm -rf proj/{*,.*}", "@B/ws"], ["B!", "rm -rf proj/.[a-z]*", "@B/ws"],
    ["PS!", "Remove-Item packages\\app\\* -Recurse -Force", "@B/mono", "@B/mono/packages/app"], ["B!", "rm -rf packages/app/.[a-z]*", "@B/mono", "@B/mono/packages/app"],
    ["B!", "ls -A proj | xargs -I{} rm -rf proj/{}", "@B/ws"], ["B!", "sh -c 'rm -rf ./*'", "@B/ws"], ["B!", "sudo sh -c 'rm -rf ../proj'"], ["PS!", "'a','..' | Remove-Item -Recurse"],
    ["PS!", "@('a','..') | Remove-Item -Recurse"], ["PS!", "@(\n 'a',\n '..'\n) | Remove-Item -Recurse"], ["PS!", "'..' | Move-Item -Destination C:/x"],
    ["PS!", "('..' + '/proj') | Remove-Item -Recurse"], ["PS!", "Remove-Item (Get-Item proj).FullName -Recurse", "@B/ws"], ["PS!", "Move-Item * ..\\x -Exclude pro", "@B/ws"],
    ["PS!", "Move-Item packages\\* old -Include a*", "@B/mono", "@B/mono/packages/app"], ["B!", "ls packages | xargs -I % rm -rf packages/%", "@B/mono", "@B/mono/packages/app"],
    ["B!", "ls packages | xargs -I% rm -rf packages/%", "@B/mono", "@B/mono/packages/app"],
    ["B!", "ls packages | xargs -I pkg sh -c 'rm -rf packages/pkg'", "@B/mono", "@B/mono/packages/app"],
    ["B!", "ls packages | xargs --replace=X rm -rf packages/X", "@B/mono", "@B/mono/packages/app"],
    ["B!", "ls packages | xargs -n1 -I @ mv packages/@ /tmp/", "@B/mono", "@B/mono/packages/app"], ["B!", "ls packages | xargs -i rm -rf packages/{}", "@B/mono", "@B/mono/packages/app"],
    ["B!", "npx rimraf dist && rm -rf .."], ["PS!", "Get-Item (Join-Path . proj) | Remove-Item -Recurse", "@B/ws"], ["PS!", "(Get-Item proj) | Remove-Item -Recurse", "@B/ws"],
    ["PS!", "(Get-Location).Path | Remove-Item -Recurse"], ["PS!", "Remove-Item $x.Foo('a'), .. -Recurse"], ["PS!", "cmd /c 'start \"x\" /b rd /s /q ..\\proj'"],
    ["B!", "cmd //c 'start \"x y\" /wait rd /s /q ..\\proj'"], ["PS!", "Remove-Item -Path:@('..') -Recurse"], ["PS!", "Remove-Item -Path:(Join-Path .. proj) -Recurse"],
    ["B!", "X=sudo; \"$X\" rm -rf .."], ["B!", "T=10; timeout \"$T\" rm -rf .."], ["B!", "N=5; nice -n \"$N\" rm -rf .."], ["B!", "L='proj x'; for d in ../$L; do rm -rf \"$d\"; done"],
    ["B!", "L='ws other'; for d in ${L}; do rm -rf \"$d/proj\"; done", "@B"], ["PS!", "Remove-Item (Get-Location).Path\\.. -Recurse"], ["PS!", "Move-Item (Get-Location) .git\\x"],
    ["B!", "ls packages | xargs -I rf rm -rf packages/rf", "@B/mono", "@B/mono/packages/app"], ["B!", "ls packages | xargs -I t mv -t /tmp packages/t", "@B/mono", "@B/mono/packages/app"],
    ["PS!", "Join-Path .. ('proj') | Remove-Item -Recurse"], ["PS!", "Remove-Item * -Exclude x -Recurse; Remove-Item * -Exclude proj -Recurse", "@B/ws"],
    ["PS!", "Remove-Item * -Include p* -Recurse; Remove-Item * -Include a* -Recurse", "@B/ws"],
    // silent
    ["B", "rm -f ../*"], ["B", "rmdir ../*"], ["B", "rmdir ../proj"], ["PS", "Remove-Item ../proj"], ["PS", "Remove-Item ../proj -Recurse -WhatIf"], ["PS", "cmd /c \"rd ..\\proj\""],
    ["B", "ls .. | xargs rm -rf", "@R/sub"], ["B", "rm -rf app/[id]"], ["B", "git commit -m \"rm -rf ..\""], ["B", "echo \"rm -rf ..\""], ["B", "ssh h \"rm -rf ..\""],
    ["B", "xargs -I{} rm -rf packages/{} < l"], ["PS", "Move-Item ../proj ../gone -WhatIf"], ["PS", "[IO.File]::Delete('../proj')"], ["B", "ls | xargs -I{} rm -rf old/{}", "@B/ws"],
    ["B", "ls -d */ | xargs -I{} rm -rf {}node_modules", "@B/ws"], ["B", "ls | xargs -I{} rm -rf {}/node_modules", "@B/ws"], ["PS", "Remove-Item ../proj -Recurse:$false"],
    ["PS", "Remove-Item ../* -Include *.tmp -Recurse"], ["PS", "Remove-Item ../* -Exclude proj -Recurse"], ["PS", "Remove-Item /x/ws -Recurse -Force"], ["B", "rm -rf /x/ws"],
    ["B", "ls ../other | xargs rm -rf", "@B/ws"], ["PS", "Remove-Item ((Get-Location).Path + '\\dist') -Recurse -Force"],
    ["B", "OUT=$HOME; OUT+=/.cache/x; rm -rf \"$OUT\"", "@H", "@H/work/hproj"], ["PS", "Remove-Item ((Join-Path (pwd) x) + 'y') -Recurse"],
    ["PS", "Remove-Item * -Recurse -Exclude @('proj', 'x')", "@B/ws"], ["PS", "Remove-Item @('..\\other','..\\x') -Recurse -Force"], ["B", "A=(../other ../x); rm -rf \"${A[@]}\""],
    ["B", "L=\"../other ../x\"; rm -rf $L"], ["B", "L=\"old proj\"; rm -rf \"$L\"", "@B/ws"], ["B", "X=echo; $X rm -rf ../proj"], ["B", "rm -rf \"${X:-dist}\""],
    ["B", "X=dist; rm -rf \"${X:-../proj}\""], ["B", "rm -rf proj/*", "@B/ws"], ["PS", "Remove-Item proj\\* -Recurse -Force -Exclude .specs", "@B/ws"],
    ["PS", "Remove-Item proj\\*.log -Recurse -Force", "@B/ws"], ["PS", "Remove-Item proj\\src\\* -Recurse -Force", "@B/ws"], ["B", "ls proj | xargs -I{} rm -rf proj/{}", "@B/ws"],
    ["PS", "ls -r -i node_modules | rm -r -fo", "@B/mono", "@B/mono/packages/app"], ["PS", "Remove-Item * -r -i *.log", "@B/ws"], ["PS", "'a','b' | % { '.\\' + $_ } | Remove-Item -Recurse"],
    ["PS", "Remove-Item (Get-Item proj).Parent -Recurse", "@B/ws"], ["PS", "Move-Item packages\\* old -Exclude app", "@B/mono", "@B/mono/packages/app"],
    ["PS", "Move-Item .\\* -Include *.log -Destination logs", "@B/ws"], ["PS", "Move-Item * logs -Filter *.log", "@B/ws"], ["PS", "Move-Item * ..\\x -Exclude proj", "@B/ws"],
    ["B", "ls packages | xargs -I % rm -rf packages/%/dist", "@B/mono", "@B/mono/packages/app"], ["B", "ls *.log | xargs -I f mv f old/f", "@B/ws"], ["B", "yarn -W rm proj", "@B/ws"],
    ["PS", "Get-Foo ('/') | Remove-Item -Recurse", "@B/ws"], ["PS", "Remove-Item -Path $x.Parent('..') -Recurse"], ["PS", "Remove-Item -Path [IO.Path]::Foo('..') -Recurse"],
    ["PS", "Move-Item -Destination $x.Foo('..') -Path dist"], ["PS", "$X = 'echo'; & $X Remove-Item .. -Recurse"], ["B", "X=foo; \"$X\" rm -rf .."], ["B", "X=foo; sudo \"$X\" rm -rf .."],
    ["B", "X=foo; env \"$X\" mv .. y"], ["PS", "Remove-Item ('..' | Join-Path -ChildPath dist) -Recurse"], ["PS", "Remove-Item @('..' | % { $_ + '/x' }) -Recurse"],
    ["PS", "Split-Path ('..') -Leaf | Remove-Item -Recurse"],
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
    // rsync's rules are asked for each of its sources: 20 for 5 are, 2,000 for 40 are past the bound — refused; and one list is one, whatever the sources
    const rsync = (n, k) => "rsync -a --delete " + "--exclude=a ".repeat(n) + "--exclude=.specs " + vals(k, "s").replace(/(?= |$)/g, "/") + " ./";
    const rules = [read("B", rsync(20, 5), R, R, true), read("B", rsync(2000, 40), R, R, true)], lists = S.removedFolders(rsync(20, 40), "bash", R, true).lists;
    ok(rules[0] !== "deny" && rules[1] === "deny" && lists && lists.size === 2, "1.52 whole folders — rsync's rules are counted for every source: past the bound refused, never read in part (got " + js([rules, lists && lists.size]) + ")");
    // …and so are the values every word puts in, whoever reads them: a loop's item repeated in its body, in another loop's list, a list a variable holds
    const each = (c, m) => { const W = S.removedFolders(c, m || "bash", R, true); return W && W.over; }, rep = (t, n) => t.repeat(n);
    const worked = [each("for f in " + vals(3000, "a") + "; do rm " + rep("$f ", 200) + "; done"), each("for a in " + vals(3000, "a") + "; do for b in " + rep("$a ", 200) + "; do rm -rf $b; done; done"), each("D='" + rep("a ", 9000) + "'; for x in " + rep("$D ", 900) + "; do rm -rf $x; done"),
      each("for f in " + vals(300, "a") + "; do rm " + rep("$f ", 100) + "; done")];
    ok(worked.slice(0, 3).every(Boolean) && worked[3] === null, "1.52 whole folders — the values a command's words put in are counted as they are read: 30,000 are read, 600,000 are past the bound (got " + js(worked) + ")");
    const W1 = S.removedFolders("for d in " + vals(50, "x") + "; do robocopy e $d /MIR /XD " + vals(50, "n") + "; done", "bash", R, true);
    ok(W1.lists.size > 0 && W1.lists.size <= 3 && W1.folders.size >= 50, "1.52 whole folders — the folders robocopy leaves are one list a command, never one a loop's value (got " + js([W1.lists.size, W1.folders.size]) + ")");
    // a remover's own filters, for each wildcard the loops around it put together: past the bound they are not asked, and it is refused
    const each6 = (body) => ["a", "b", "c", "d", "e", "f"].map((x) => "foreach ($" + x + " in '*','?*','p*','pr*') {").join(" ") + " " + body + "}".repeat(6), names = (n) => Array.from({ length: n }, (_, i) => "'n" + i + "'").join(",");
    const filtered = (n, only) => read("PS", each6("Remove-Item \"$a$b$c$d$e$f\" -Recurse " + (only ? "-Filter " + names(n) : "-Exclude " + names(n) + ",'proj' ")), "C:/b/ws", R, true), past = S.removedFolders(each6("Remove-Item \"$a$b$c$d$e$f\" -Recurse -Exclude " + names(3000) + ",'proj' "), "ps", "C:/b/ws", true);
    const pastSub = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "PowerShell", cwd: "C:/b/ws", tool_input: { command: "Remove-Item" } }, "deny", { whole: past, later: false, sub: true, project: R, lang: "en", meta: {} });
    ok(filtered(10) !== "deny" && filtered(3000) === "deny" && filtered(10, true) !== "deny" && filtered(3000, true) === "deny" && pastSub.decision !== "deny" && past.steps < 0 && past.steps > -10000, "1.52 whole folders — a remover's filters are counted for every folder they are asked of: past the bound refused, and nothing said of a project below (got " + js([filtered(10), filtered(3000), filtered(10, true), filtered(3000, true), pastSub.decision, past.steps]) + ")");
    // an expression nested past the reading, or too long for the tests it makes: refused, none read in part
    const nest = read("B", "find . " + "! ".repeat(80) + "-name x -delete", R, R, true), W = S.removedFolders("find . " + "-name x -o ".repeat(5000) + "-name y -delete", "bash", R, true);
    const decide = (project, sub) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", cwd: R, tool_input: { command: "find" } }, "deny", { whole: W, later: false, sub, project, lang: "en", meta: {} }).decision;
    const L = S.removedFolders(loop(700, 700), "bash", "C:/b", true), over = [false, true].map((sub) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", cwd: "C:/b", tool_input: { command: "rm" } }, "deny", { whole: L, later: false, sub, project: R, lang: "en", meta: {} }).decision);
    const many = [], left = []; for (let i = 0; i < 40; i++) { many.push(decide(R)); left.push(W.steps); }
    ok(nest === "deny" && many[0] !== "deny" && many[39] === "deny" && many.every((d, i) => (d === "deny") === left[i] < 0) && decide(R, true) !== "deny" && over[0] === "deny" && over[1] !== "deny",
      "1.52 whole folders — find: an expression nested past the bound is refused; the tests run are counted for the whole decision; what a reading left unread says nothing of a project below (got " + js([nest, many.indexOf("deny"), over]) + ")");
  }
};
