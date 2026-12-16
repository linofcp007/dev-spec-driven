"use strict";
// Guards and hooks — the approval guard, a folder removed, moved or mirrored over whole: the project's own or one above it, a sub-project from a session with none guarded, a link, and the everyday commands it lets by.

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, skip, all, S, tmp, hookIn, __dirname, require }) => {
  const js = JSON.stringify;
  const BS = String.fromCharCode(92);
  const WIN = process.platform === "win32";
  const AH = path.join(__dirname, "..", "hooks", "approval-hook.js");
  const HU = require("../hooks/hook-utils.js");
  const box = path.join(tmp, "whole-folder");
  const env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  const payload = (tool, command, cwd) => ({ session_id: "s", hook_event_name: "PreToolUse", cwd, tool_name: tool === "B" ? "Bash" : "PowerShell", tool_input: { command } });
  const judge = (tool, command, cwd, more) => {
    const r = hookIn(AH, { input: js(payload(tool, command, cwd)), env: { ...env, ...(more || {}) }, cwd: tmp });
    const m = /"permissionDecision"\s*:\s*"(\w+)"/.exec(r.stdout);
    return m ? m[1] : r.stdout || r.stderr ? "unparsed: " + (r.stdout || r.stderr).slice(0, 80) : "silent";
  };
  const project = (rel, opts, features) => {
    const p = path.join(box, ...rel.split("/"));
    fs.mkdirSync(p, { recursive: true });
    S.initProject(p, ["core"], "en", opts || {});
    for (const f of features || []) S.createFeature(p, f, ["core"], "", undefined, "en");
    return p;
  };
  const dir = (...parts) => { const d = path.join(...parts); fs.mkdirSync(d, { recursive: true }); return d; };
  const link = (to, at) => { try { fs.symlinkSync(to, at, "junction"); return true; } catch (e) { if (!WIN) throw e; return false; } };

  // ws/proj: the session's project at deny, in a folder of other projects; mono/packages/app: a guarded package, nothing at the root;
  // free: a project with the guard off
  const p = project("ws/proj", { approvalGuard: "deny" }, ["Alpha"]);
  const app = project("mono/packages/app", { approvalGuard: "deny" }, ["Beta"]);
  const free = project("free", {}, ["Gamma"]);
  const ws = path.join(box, "ws"), mono = path.join(box, "mono"), sub = dir(p, "sub");
  dir(sub, "deep"); dir(p, "node_modules", "x"); dir(box, "other", "proj2"); dir(mono, "packages", "lib");
  const linked = [link(ws, path.join(dir(box, "via"), "lnk")), link(p, path.join(p, "self")), link(app, path.join(dir(box, "links", "node_modules"), "app"))].every(Boolean);
  const fwd = (x) => x.split(path.sep).join("/");
  // each row: [tool, command, the folder it runs in]; the answer wanted is the group's
  const rows = (name, want, list) => {
    const wrong = list.map(([t, c, d]) => [judge(t, c, d), t, c.length > 120 ? c.slice(0, 120) + "…" : c]).filter((r) => r[0] !== want);
    ok(wrong.length === 0, name + " — " + list.length + " commands, " + want + " (wrong: " + js(wrong) + ")");
  };

  rows("1.52: the project's own folder or one above it removed, moved or mirrored over whole is refused at deny — by its path, after a cd, in a variable, a loop's value, a brace sequence, a wildcard, a wrapper, a child shell", "deny", [
    ["B", "rm -rf ../proj", p], ["B", `rm -rf "${fwd(p)}"`, p], ["B", "rm -rf ..", sub], ["B", "cd .. && rm -rf proj", p], ["B", "cd sub && rm -rf ../../proj", p], ["B", "rm -rf ../*", p], ["B", "rm -rf ../pr*", p],
    ["B", "rm -rf \"$PWD\"", p], ["B", "rm -rf \"${PWD}/..\"", p], ["B", "D=../proj; rm -rf \"$D\"", p], ["B", "for d in ../proj ../x; do rm -rf \"$d\"; done", p], ["B", "for d in a b; do for e in .. x; do rm -rf \"$e/proj\"; done; done", p],
    ["B", "rm -r -f ../{proj,x}", p], ["B", "sudo rm --recursive --force ../../ws", p], ["B", "mv ../proj ../old", p], ["B", "sh -c 'rm -rf ../proj'", p], ["B", "bash -c 'cd .. && rm -rf proj'", p],
    ["B", "rsync -a --delete ../x/ ./", p], ["B", "rsync -a --delete --exclude .specs --delete-excluded ../x/ ./", p], ["B", "rm -rf /", p], ["B", "/bin/rm -rf ../proj/", p], ["B", "pushd ..; rm -rf proj; popd", p],
    ["B", "nohup rm -rf .. &", sub], ["B", "if true; then rm -rf ../proj; fi", p], ["B", "rm -rf proj", ws], ["B", "mv ../ws ../../old", ws],
    ["PS", "Remove-Item -Recurse -Force .", p], ["PS", "Remove-Item ../proj -Recurse -Force", p], ["PS", `rm -r -fo "${p}"`, p], ["PS", "ri $PWD -Recurse -Force", p], ["PS", "Remove-Item x,.. -Recurse -Force", sub],
    ["PS", "Move-Item ../proj ../gone", p], ["PS", `Rename-Item "${p}" old`, p], ["PS", `[IO.Directory]::Delete('${p}', $true)`, p], ["PS", "cd ..; Remove-Item proj -Recurse", p], ["PS", "$d=\"../proj\"; Remove-Item $d -Recurse -Force", p],
    ["PS", "foreach ($d in 'x',\"../proj\") { Remove-Item $d -Recurse -Force }", p], ["PS", "$a=@('x','..'); $a | Remove-Item -Recurse -Force", sub], ["PS", "Remove-Item ../* -Include pro* -Recurse", p],
  ]);
  rows("1.52: …and where another command names the folder — the one the command runs in, a listing's own words or its filter", "deny", [
    ["B", "rm -rf \"$(pwd)\"", p], ["B", "rm -rf `pwd`", p], ["B", "rm -rf \"$(pwd)/../proj\"", p], ["B", "pwd | xargs rm -rf", p], ["B", "echo ../proj | xargs rm -rf", p], ["B", "ls -d ../proj | xargs rm -rf", p], ["B", "ls -d1 ../* | xargs rm -rf", p],
    ["B", "find .. -maxdepth 1 -name proj -exec rm -rf {} +", p], ["B", "find .. -type d -name 'pro*' | xargs rm -rf", p],
    ["PS", "Remove-Item (Get-Location) -Recurse -Force", p], ["PS", "Remove-Item \"$(Get-Location)\" -Recurse", p], ["PS", "Remove-Item (Join-Path .. proj) -Recurse", p], ["PS", "Get-Item ../proj | Remove-Item -Recurse -Force", p],
    ["PS", "Get-Item .. | Remove-Item -Recurse", sub], ["PS", "Get-ChildItem .. -Filter proj | Remove-Item -Recurse -Force", p], ["PS", "Get-ChildItem .. pro* | Remove-Item -Recurse", p], ["PS", "gci ../pro* | ri -r -fo", p], ["PS", "Get-ChildItem x,\n.. pro* | Remove-Item -Recurse", p], ["PS", "Get-ChildItem x, .. pro* | Remove-Item -Recurse", p], ["PS", "Get-Item x, .. | Remove-Item -Recurse", sub], ["PS", "Get-Item x,\n.. | Remove-Item -Recurse", sub],
  ]);
  if (!WIN) skip("1.52: the folder by Windows' own commands, spellings and 8.3 names", "win32 only");
  else {
    const long = project("ws/projeto-comprido", { approvalGuard: "deny" }, ["Delta"]);
    const msys = "/" + fwd(p)[0].toLowerCase() + fwd(p).slice(2);
    rows("1.52: …by Windows' own commands and spellings — cmd.exe's rd, del /s and for, robocopy's mirror, a Git Bash path, another letter case, a backslash", "deny", [
      ["B", `rm -rf ${msys}/`, p], ["B", "rm -rf ../PROJ", p], ["B", `cmd //c "rd /s /q ..${BS}proj"`, p], ["PS", `Remove-Item ..${BS}proj -Recurse -Force`, p], ["PS", "cmd /c \"rd /s /q .\"", p], ["PS", `cmd /c rd /s/q ..${BS}proj`, p],
      ["PS", "cmd /c \"del /s /q .\"", p], ["PS", "cmd /c \"rd /s /q %CD%\"", p], ["PS", "cmd /c \"for %d in (a ..) do rd /s /q %d\"", sub], ["PS", `robocopy ..${BS}empty . /MIR`, p], ["PS", `Remove-Item packages${BS}app -Recurse -Force`, mono],
      ["PS", `Remove-Item ..${BS}*${BS}sub${BS}.. -Recurse`, p], ["PS", `Get-Item packages${BS}app,x | Remove-Item -Recurse`, mono],
    ]);
    // (its 8.3 name, where this volume makes one: the folder above read once, at the decision's end)
    const { execFileSync } = require("child_process");
    let alias = "";
    try { alias = path.basename(execFileSync("cmd.exe", ["/d", "/c", "for %I in (\"" + long + "\") do @echo %~sI"], { encoding: "utf8", windowsVerbatimArguments: true }).trim()); } catch { alias = ""; }
    if (!alias.includes("~")) skip("1.52: the project's folder by its 8.3 name", "this volume makes no 8.3 names");
    else rows("1.52: …by its 8.3 name", "deny", [["B", "rm -rf ../" + alias, long], ["PS", `Remove-Item ..${BS}${alias} -Recurse`, long]]);
  }

  rows("1.52: a guarded package's folder, or one it is directly in, removed whole from the root of a repository with no project of its own is refused — by that package's level", "deny", [
    ["B", "rm -rf packages/app", mono], ["B", "rm -rf packages", mono], ["B", "mv packages/app packages/app2", mono], ["B", "cd packages && rm -rf app", mono], ["B", "cd packages && rm -rf app && cd ..", mono], ["B", "rm -rf packages/*", mono],
    ["B", "D=packages/app; rm -rf \"$D\"", mono], ["B", "for p in app lib; do rm -rf packages/$p; done", mono], ["B", "find packages -delete", mono], ["PS", "Remove-Item packages/app -Recurse -Force", mono],
    ["B", `rm -rf "${fwd(app)}"`, p], ["B", `rm -rf "${fwd(app)}"`, free],
  ]);
  {
    // …each with its own level: ask asks, off says nothing; the session's own guard beside it
    const soft = project("levels/packages/soft", { approvalGuard: "ask" }, ["Eps"]);
    const root = path.join(box, "levels");
    const got = { soft: judge("B", "rm -rf packages/soft", root), both: judge("B", "rm -rf ../../levels/packages/soft ../../ws/proj", dir(root, "x")), free: judge("B", `rm -rf "${fwd(free)}"`, p), soon: judge("B", `rm -rf "${fwd(soft)}"; rm -rf ../proj`, p) };
    ok(js(got) === js({ soft: "ask", both: "deny", free: "silent", soon: "deny" }), "1.52: a folder's projects are judged each by its own level — ask asks, off says nothing, the strictest of two answers (got " + js(got) + ")");
  }

  if (!linked) skip("1.52: the folder through a link", "folder links not creatable here");
  else {
    rows("1.52: the project's folder named through a link above it is refused, and a mirror over a link to it: the folder behind the link is what it empties", "deny", [
      ["B", `rm -rf "${fwd(box)}/via/lnk/proj"`, p], ["B", "rsync -a --delete ../x/ self/", p], ["B", "rm -rf self/", p], ["PS", "Remove-Item self/ -Recurse -Force", p],
      ["B", "rm -rf ./*", path.join(box, "via", "lnk")], ["B", `rm -rf "${fwd(box)}/via/lnk"/pr*`, p], ["B", "find . -delete", path.join(box, "via", "lnk")], ["PS", "Remove-Item * -Recurse -Force", path.join(box, "via", "lnk")], ["PS", "Remove-Item -Recurse -Force .", path.join(box, "via", "lnk")], ...(WIN ? [["PS", `robocopy ..${BS}empty self /MIR`, p]] : []),
    ]);
    rows("1.52: …the link alone, removed, is none: what it points at stays", "silent", [["B", "rm -rf self", p], ["B", `rm -rf "${fwd(box)}/via/lnk"`, p], ["B", "rm -rf node_modules", path.join(box, "links")], ["B", "rm -rf *.log", path.join(box, "via", "lnk")], ["B", "rm -rf dist/", p]]);
  }

  // a folder whose own name holds a bracket is that folder, never a wildcard's set
  {
    const q = project("br/[id]/proj", { approvalGuard: "deny" }, ["Zeta"]), up = path.dirname(q);
    rows("1.52: a folder above with a bracket in its name is read as it is written", "deny", [["B", "rm -rf ./*", up], ["B", "rm -rf pro*", up], ["B", "rm -rf proj", up], ["B", "rm -rf ..", q]]);
    rows("1.52: …and the removals beside the project there", "silent", [["B", "rm -rf x*", up], ["B", "rm -rf dist/*", q], ["B", "rm -rf dist", q]]);
  }

  const many = Array.from({ length: 90 }, (_, i) => "k" + i);
  for (const k of many) dir(p, "packages", k, "dist");
  rows("1.52: the everyday removals, moves and mirrors say nothing — below the project, beside it, a filter that takes other names, another program, 90 packages' build folders", "silent", [
    ["B", "rm -rf node_modules dist build", p], ["B", "rm -rf ./sub", p], ["B", "cd sub && rm -rf deep", p], ["B", "cd node_modules && rm -rf ./*", p], ["B", "rm -rf /tmp/zzz-none", p], ["B", "mv sub/a sub/b", p], ["B", "rm -rf ../proj2 ../proj-old", p],
    ["B", "rm -rf ../free", path.join(box, "other")], ["B", "cd \"$X\" && rm -rf build", p], ["B", "rm -rf ~/.cache/zzz", p], ["B", "rm -f a.txt b.txt", p], ["B", "git rm -r --cached sub", p], ["B", "tar -xf a.tar .", p], ["B", "rsync -a --delete dist/ out/", p],
    ["B", "rsync -a --delete src/ ../backup/", p], ["B", "rsync -a --delete --exclude=.specs ../x/ ./", p], ["B", "mv ./* ../new/", p], ["B", "rm -rf ../proj/node_modules", p], ["B", "mv src/a.ts src/b.ts && rm -f ../proj/x.tmp", p],
    ["B", "docker exec c rm -rf /app/cache", p], ["B", "DRY=echo; $DRY rm -rf ..", p], ["B", "cd \"$(git rev-parse --show-toplevel)\" && rm -rf dist", p], ["B", "rm -rf \"$(mktemp -d)/\"", p], ["B", "for d in a b c; do rm -rf \"$d\"; done", p],
    ["B", "for d in $(ls); do rm -rf \"$d\"; done", p], ["B", "for f in a b; do mv $f sub/; done", p], ["B", "rm -rf packages/lib", mono], ["B", `rm -rf "${fwd(free)}"`, free],
    ["PS", "Remove-Item node_modules -Recurse -Force", p], ["PS", "Get-ChildItem *.log | Remove-Item -Force", p], ["PS", "Get-ChildItem .. -Filter *.log | Remove-Item", p], ["PS", "Remove-Item \"$($x.Path)/\" -Recurse", p],
    ["PS", "Remove-Item .. -Filter *.tmp", sub], ["PS", "Get-ChildItem .. -Filter *.log | Remove-Item", sub], ["PS", "Get-ChildItem x,\n.. -Filter *.log | Remove-Item", sub], ["B", "ls .. | xargs rm -f", sub], ["B", "rm -f $(find .. -name '*.tmp')", sub],
    ...(WIN ? [["PS", "robocopy dist out /MIR", p], ["PS", `robocopy ..${BS}empty . /MIR /XD .specs`, p], ["PS", `Remove-Item $env:TEMP${BS}zzz -Recurse -Force`, p]] : []),
    ["B", "for i in $(seq 0 89); do rm -rf packages/k$i/dist; done", p], ["B", many.map((k) => "rm -rf packages/" + k + "/dist").join("; "), p],
  ]);

  // What it costs: counts, never a time. (a) 90 packages' build folders ask the disk nothing a single one does not (no folder of the
  // project's path has their name); (b) folders of the project's own name, one in each of 200 folders, are read — and past WHOLE_FOLDERS
  // (256) the command is refused unread; (c) a session with no guarded project near loads no engine
  {
    const realpaths = (command) => {
      const keep = [fs.realpathSync.native, fs.lstatSync, fs.readlinkSync];
      let n = 0;
      fs.realpathSync.native = function (...a) { n++; return keep[0].apply(this, a); };
      fs.readlinkSync = function (...a) { n++; return keep[2].apply(this, a); };
      try { S.approvalGuardDecision(payload("B", command, p), "deny", { meta: {}, lang: "en", project: p }); } finally { fs.realpathSync.native = keep[0]; fs.readlinkSync = keep[2]; }
      return n;
    };
    const one = realpaths("rm -rf packages/k0/dist"), all90 = realpaths(many.map((k) => "rm -rf packages/" + k + "/dist").join("; "));
    const named = (n) => judge("B", Array.from({ length: n }, (_, i) => "rm -rf packages/k" + i + "/proj").join("; "), p);
    const seen = { one, all90, few: named(200), over: named(300) };
    ok(seen.all90 === seen.one && seen.few === "silent" && seen.over === "deny",
      "1.52: the disk is asked only about a name the project's path has — 90 other folders cost what one does, 200 of that name are read and say nothing, 300 are past the bound: refused (got " + js(seen) + ")");
    const Module = require("module"), load = Module._load;
    const engine = (command, cwd) => {
      let n = 0;
      Module._load = function (request, ...rest) { if (/[\\/]mcp[\\/]lib[\\/]spec\.js$/.test(String(request))) n++; return load.call(this, request, ...rest); };
      try { return [judge("B", command, cwd), n > 0]; } finally { Module._load = load; }
    };
    const none = dir(box, "none", "dist"), E = { far: engine("rm -rf dist", path.dirname(none)), off: engine("rm -rf dist src", free), near: engine("rm -rf packages", mono), read: engine("ls packages", mono) };
    ok(js(E) === js({ far: ["silent", false], off: ["silent", false], near: ["deny", true], read: ["silent", false] }),
      "1.52: a session with no guarded project loads the engine only where a folder the command names holds a dev-spec project (got " + js(E) + ")");
  }

  // A command read for this alone stays what it was to every other rule: a session that never used dev-spec, whatever it removes, is asked
  // nothing — many cds, a folder no text gives, a text past the read limit
  {
    const plain = dir(box, "plain"), each = (f) => Array.from({ length: 20 }, (_, i) => f("k" + i));
    for (const k of each(String)) dir(plain, "packages", k, "dist");
    rows("1.52: a folder that never used dev-spec is asked nothing", "silent", [
      ["B", each((k) => "cd packages/" + k + " && rm -rf dist && cd ../..").join(" && "), plain], ["B", each((k) => "(cd packages/" + k + " && rm -rf dist)").join("; "), plain], ["PS", each((k) => "Push-Location packages/" + k + "; Remove-Item dist -Recurse; Pop-Location").join("; "), plain],
      ["B", "cd \"$X\" && rm -rf ./* && rm -rf ..", plain], ["B", "cat > notes.md <<'EOF'\n" + "we move files and rm them\n".repeat(3000) + "EOF", plain], ["B", "rm -rf dist; " + "echo aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa; ".repeat(1200), plain],
    ]);
    rows("1.52: everyday clean-ups from a folder of guarded projects say nothing: each takes folders of another name in them", "silent", [
      ["B", "rm -rf */node_modules", ws], ["B", "rm -rf packages/*/dist", mono], ["B", "for d in */; do rm -rf \"$d/node_modules\"; done", ws], ["B", "find . -name node_modules -type d -prune -exec rm -rf {} +", ws], ["B", "find packages -name dist -type d -exec rm -rf {} +", mono],
      ["B", "find . -maxdepth 2 -type d -name build -print0 | xargs -0 rm -rf", ws], ["B", "find packages -name '*.log' -delete", mono], ["B", "for p in app lib; do (cd packages/$p && rm -rf dist); done", mono], ["B", "ls packages | xargs -I{} rm -rf packages/{}/dist", mono],
      ["PS", "Get-ChildItem -Path . -Include bin,obj -Recurse | Remove-Item -Force -Recurse", ws], ["PS", "Get-ChildItem packages -Recurse -Directory -Filter dist | Remove-Item -Recurse -Force", mono], ["PS", "Get-ChildItem packages -Directory | ForEach-Object { Remove-Item \"$($_.FullName)/dist\" -Recurse -Force }", mono],
      ...(WIN ? [["PS", "cmd /c \"for /d /r . %d in (bin obj) do @if exist \\\"%d\\\" rd /s /q \\\"%d\\\"\"", ws]] : []),
    ]);
    rows("1.52: a guarded package taken from the root by a listing, a wildcard, find, a child shell, the folder's own variable is refused", "deny", [
      ["PS", "Get-ChildItem packages | Remove-Item -Recurse -Force", mono], ["B", "rm -rf *", mono], ["B", "rm -rf pack*", mono], ["B", "rm -rf */app", mono], ["B", "ls packages | xargs -I{} rm -rf packages/{}", mono], ["B", "find . -type d -name app -exec rm -rf {} +", mono], ["B", "find . -maxdepth 2 -mindepth 2 -exec mv -t /tmp/old {} +", mono],
      ["B", "bash -c 'rm -rf packages/app'", mono], ["B", "rm -rf \"$PWD/packages/app\"", mono], ["B", "source ./env.sh && rm -rf packages/app", mono], ["PS", "Get-ChildItem -Recurse -Directory -Filter app | Remove-Item -Recurse", mono],
      ...(WIN ? [["B", "rm -rf /" + fwd(app)[0].toLowerCase() + fwd(app).slice(2), mono]] : []),
    ]);
    rows("1.52: …another project below it, or what find leaves out, says nothing", "silent", [["B", "find packages -mindepth 1 -maxdepth 1 ! -name app -exec rm -rf {} +", mono], ["B", "find . -path ./packages/app -prune -o -name '*.tmp' -exec rm -rf {} +", mono], ["PS", "Get-ChildItem packages -Exclude app | Remove-Item -Recurse", mono], ["B", "rm -rf packages/li*", mono]]);
  }

  // The engine failing while such a project is judged: the question is asked, as it is for the session's own (in-process: the hook's engine
  // is this one)
  {
    const A = require("../hooks/approval-hook.js"), told = [];
    const failing = (name, command, cwd, opts) => {
      const keep = S[name];
      S[name] = () => { throw new Error("engine"); };
      try { const r = A.decide(js(payload("B", command, cwd)), opts || {}); return r ? r.hookSpecificOutput.permissionDecision : "silent"; } finally { S[name] = keep; }
    };
    const got = { reading: failing("removedFolders", "rm -rf packages/app", mono, { onLevel: (s) => told.push(s.level) }), finding: failing("wholeProjects", "rm -rf packages/app", mono), judging: failing("approvalGuardDecision", "rm -rf packages/app", mono), own: failing("removedFolders", "rm -rf ../x", p), plain: failing("removedFolders", "rm -rf dist", path.join(box, "plain")) };
    ok(js(got) === js({ reading: "ask", finding: "ask", judging: "ask", own: "ask", plain: "silent" }) && told[told.length - 1] === 2,
      "1.52: an engine failure while a folder's project is judged asks, and that project's level is told before the engine runs — with none guarded there, silent (got " + js([got, told]) + ")");
  }
};
