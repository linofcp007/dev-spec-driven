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
  const far = dir(box, "far"); // (a folder with no project below it but through a link)
  const linked = [link(ws, path.join(dir(box, "via"), "lnk")), link(p, path.join(p, "self")), link(app, path.join(dir(box, "links", "node_modules"), "app")), link(mono, path.join(box, "via", "mlnk")), link(mono, path.join(dir(far, "in"), "m"))].every(Boolean);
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
    // (a wildcard in the first name of a path from the root: the drive's root is listed, never the folder the process runs in)
    const up = fwd(app).split("/").filter(Boolean), lead = WIN ? up.shift() + "/" : "/", at = (n) => lead + [n, ...up.slice(1)].join("/");
    rows("1.52: …by a wildcard in the first folder's name of its whole path, or before the names that lead to it, and by the folder's own variable", "deny", [["B", "mv */packages/app x", box], ["B", "mv \"${PWD%/}/packages/app\" x", mono], ["B", "rm -rf " + at(up[0].slice(0, -1) + "*").replace(/ /g, BS + " "), free], ["PS", "Remove-Item '" + at(up[0].slice(0, -1) + "*") + "' -Recurse", free]]);
  }
  {
    // …each with its own level: ask asks, off says nothing; the session's own guard beside it
    const soft = project("levels/packages/soft", { approvalGuard: "ask" }, ["Eps"]);
    const root = path.join(box, "levels");
    const got = { soft: judge("B", "rm -rf packages/soft", root), both: judge("B", "rm -rf ../../levels/packages/soft ../../ws/proj", dir(root, "x")), free: judge("B", `rm -rf "${fwd(free)}"`, p), soon: judge("B", `rm -rf "${fwd(soft)}"; rm -rf ../proj`, p) };
    ok(js(got) === js({ soft: "ask", both: "deny", free: "silent", soon: "deny" }), "1.52: a folder's projects are judged each by its own level — ask asks, off says nothing, the strictest of two answers (got " + js(got) + ")");
  }

  rows("1.52: PowerShell's Remove-Item with -Recurse and -Include takes the names it is given at any depth (run for real, 5.1 and 7)", "deny", [
    ["PS", "Remove-Item mono -Recurse -Include app", box], ["PS", "Remove-Item * -Recurse -Include x,app", box], ["PS", "Get-Item mono | Remove-Item -Recurse -Include ap*", box], ["PS", "Remove-Item packages -Recurse -Include app -Force", mono], ["PS", "Remove-Item -Path other,mono -Recurse -Include app", box], ["PS", "Remove-Item " + path.basename(box).slice(0, -1) + "*/mono -Recurse -Include app", path.dirname(box)],
  ]);
  rows("1.52: …and says nothing for other names, with -Filter (the folder's own name alone), with no -Recurse, or where it leaves them out", "silent", [
    ["PS", "Remove-Item * -Recurse -Include bin,obj,dist", box], ["PS", "Remove-Item mono -Recurse -Include *.log", box], ["PS", "Remove-Item mono -Recurse -Filter app", box], ["PS", "Remove-Item mono -Include app", box], ["PS", "Remove-Item mono -Recurse -Include ap* -Exclude app", box], ["PS", "Remove-Item mono -Recurse -Include app -WhatIf", box],
  ]);

  if (!linked) skip("1.52: the folder through a link", "folder links not creatable here");
  else {
    {
      // (the session's folder reached through a link, the command's by a wildcard in the first name of its real path: the engine alone)
      const real = fwd(fs.realpathSync.native(p)).split("/").filter(Boolean), lead = WIN ? real.shift() + "/" : "/", here = path.join(box, "via", "lnk", "proj");
      const command = "mv '" + lead + [real[0].slice(0, -1) + "*", ...real.slice(1)].join("/") + "' x", d = S.approvalGuardDecision(payload("B", command, here), "deny", { project: here, lang: "en", meta: {}, whole: S.removedFolders(command, "bash", here) });
      ok(d.decision === "deny", "1.52: the project reached through a link, taken by a wildcard in the first folder's name of its real path (got " + js(d.decision || null) + ")");
    }
    rows("1.52: the project's folder named through a link above it is refused, and a mirror over a link to it: the folder behind the link is what it empties", "deny", [
      ["B", `rm -rf "${fwd(box)}/via/lnk/proj"`, p], ["B", "rsync -a --delete ../x/ self/", p], ["B", "rm -rf self/", p], ["PS", "Remove-Item self/ -Recurse -Force", p],
      ["B", "rm -rf ./*", path.join(box, "via", "lnk")], ["B", `rm -rf "${fwd(box)}/via/lnk"/pr*`, p], ["B", "find . -delete", path.join(box, "via", "lnk")], ["PS", "Remove-Item * -Recurse -Force", path.join(box, "via", "lnk")], ["PS", "Remove-Item -Recurse -Force .", path.join(box, "via", "lnk")], ...(WIN ? [["PS", `robocopy ..${BS}empty self /MIR`, p]] : []),
    ]);
    rows("1.52: …the link alone, removed, is none: what it points at stays", "silent", [["B", "rm -rf self", p], ["B", `rm -rf "${fwd(box)}/via/lnk"`, p], ["B", "rm -rf node_modules", path.join(box, "links")], ["B", "rm -rf *.log", path.join(box, "via", "lnk")], ["B", "rm -rf dist/", p]]);
    rows("1.52: …through a link that a wildcard path names after the wildcard, or that the wildcard takes: refused, from a folder with no project and from the project's own", "deny", [
      ["B", "rm -rf v*/lnk/proj", box], ["B", "mv via/l*/proj x", box], ["B", "rm -rf */lnk/pr*", box], ["B", "rm -rf ../../v*/lnk/proj", p], ["B", "rm -rf ../../*/l*/proj", p], ["B", "rm -rf via/l*/", box], ["B", "rm -rf ../../via/l*/", p], ["B", "rm -rf ../../v*/lnk/", p],
      ["B", "rm -rf via/*/proj/.[a-z]*", box], ["B", "rm -rf ../../via/*/proj/.[a-z]*", p], ["B", "find v*/lnk/proj -delete", box], ["B", "find ../../v*/lnk -path '*/proj/*' -delete", p], ["B", "ls -d ../../via/*/proj | xargs rm -rf", p], ["B", "rm -rf node_modules/a*/", path.join(box, "links")], ["B", "rm -rf */a*/", path.join(box, "links")], ["B", "rm -rf via/l*/proj/.*/", box], ["B", "rsync -a --delete other/ v*/lnk/proj/", box], ["B", "mv via/*/pro*/.s*/ x", box],
      ["PS", "Remove-Item v*/lnk/proj -Recurse -Force", box], ["PS", "Remove-Item ../../via/l*/proj -Recurse -Force", p], ["PS", "Get-Item ../../via/l*/proj | Remove-Item -Recurse", p], ["PS", "Remove-Item ../../via/l*/* -Include pr* -Recurse", p], ["PS", "Remove-Item ../../via/l*/proj/* -Recurse -Force", p],
    ]);
    rows("1.52: …a wildcard that takes the link alone, another folder behind it, or what is in the project there, says nothing", "silent", [
      ["B", "rm -rf via/l*", box], ["B", "rm -rf v*/lnk", box], ["B", "rm -rf ../../v*/lnk", p], ["B", "rm -rf ../../via/l*/other", p], ["B", "rm -rf v*/lnk/proj/node_modules", box], ["B", "rm -rf ../../via/*/proj/*", p], ["B", "rm -rf ../../v*/lnk/proj/no*", p], ["B", "rm -rf node_modules/a*", path.join(box, "links")],
      ["B", "rm -rf node_modules/*/dist", path.join(box, "links")], ["B", "find node_modules/*/ -name dist -prune -exec rm -rf {} +", path.join(box, "links")], ["B", "find v*/lnk/ -name dist -type d -exec rm -rf {} +", box], ["PS", "Remove-Item via/l*/* -Exclude pro* -Recurse", box], ["PS", "Remove-Item node_modules/*/dist -Recurse -Force", path.join(box, "links")],
    ]);
    rows("1.52: …and below a listing that goes through links: PowerShell's with names to look for, cmd.exe's for /r, find from a link named with its separator", "deny", [
      ["PS", "Get-ChildItem via -Recurse -Include proj | Remove-Item -Recurse -Force", box], ["PS", "Get-ChildItem v* -Recurse -Filter proj | Remove-Item -Recurse", box], ["PS", "Get-ChildItem via/m* -Recurse -Filter app | Remove-Item -Recurse", box], ["PS", "Get-ChildItem via -Recurse -Include app | Remove-Item -Recurse", box],
      ["B", "find v*/lnk/ -path 'via/lnk/pr*' -delete", box], ...(WIN ? [["PS", "cmd /c \"for /d /r via %d in (proj) do @if exist %d rd /s /q %d\"", box], ["PS", "cmd /c \"for /d /r in %d in (app) do @if exist %d rd /s /q %d\"", far]] : []), ["PS", "Get-ChildItem in -Recurse -Include app | Remove-Item -Recurse", far], ["PS", "Remove-Item in -Recurse -Include app", far],
    ]);
    rows("1.52: …one that stays this side of them, or looks for another name there, says nothing", "silent", [
      ["PS", "Get-ChildItem via -Recurse | Remove-Item -Recurse -Force", box], ["PS", "Get-ChildItem links -Recurse | Remove-Item -Recurse -Force", box], ["PS", "Get-ChildItem via -Recurse -Include dist,bin | Remove-Item -Recurse", box], ["B", "find via -name proj -exec rm -rf {} +", box], ["B", "find v*/lnk/ -path 'v[*]/lnk/pr*' -delete", box], ["B", "rm -rf via", box], ["PS", "Remove-Item via -Recurse -Force", box], ["B", "rm -rf via/l*/proj/self", box], ["B", "rsync -a --delete --exclude=.specs other/ v*/lnk/proj/", box],
      ...(WIN ? [["PS", "cmd /c \"for /d /r via %d in (dist) do @if exist %d rd /s /q %d\"", box], ["PS", "cmd /c \"for /d /r via %d in (*) do rd /s /q %d\"", box]] : []), ["PS", "Get-ChildItem v* -Recurse | Remove-Item -Recurse -Force", box], ["PS", "Get-ChildItem via -Recurse -Include * | Remove-Item -Recurse", box], ["PS", "Remove-Item v* -Recurse -Include *", box], ["PS", "Get-ChildItem v* -Recurse -Filter * | Remove-Item -Recurse", box],
    ]);
    {
      // what it costs, as counts, on trees made up here (below the project's own node_modules): the folders read, the names asked about
      const nm = path.join(p, "node_modules"), io = { readdirSync: fs.readdirSync, lstatSync: fs.lstatSync };
      // (n folders, or links, in node_modules and in each of those down to `levels`)
      const tree = (n, levels, run, kind) => {
        const kids = Array.from({ length: n }, (_, i) => ({ name: "k" + i, isDirectory: () => kind !== "links", isSymbolicLink: () => kind === "links" })), seen = { reads: 0, stats: 0 };
        const under = (d) => { const r = path.relative(nm, String(d)); return r === "" || /^k/.test(r) ? r.split(path.sep).filter(Boolean).length : -1; };
        fs.readdirSync = (d, ...more) => { const deep = under(d); if (deep < 0) return io.readdirSync(d, ...more); seen.reads++; return deep < levels ? kids : []; };
        fs.lstatSync = (d, ...more) => { if (under(d) > 0) seen.stats++; return io.lstatSync(d, ...more); };
        try { return { got: typeof run === "function" ? run() : judge("B", run, p), ...seen }; } finally { Object.assign(fs, io); }
      };
      const reading = (tool, command) => S.removedFolders(command, tool === "B" ? "bash" : "ps", p);
      const own = (W, more) => S.approvalGuardDecision(payload("B", "x", p), "deny", { project: p, lang: "en", meta: {}, whole: W, later: true, ...more }).decision === "deny";
      const L = { two: tree(40, 2, "rm -rf node_modules/*/*/x/dist"), past: tree(60, 3, "rm -rf node_modules/*/*/*/dist"), many: tree(3000, 1, "rm -rf node_modules/*/x/dist"), every: tree(2600, 1, () => own(reading("PS", "Get-ChildItem node_modules -Recurse -Include zz | Remove-Item -Recurse"))) };
      ok(js([L.two, L.past, L.many, L.every].map((x) => x.got)) === js(["silent", "deny", "silent", false]) && L.many.stats === 3000 && L.every.reads > 2000,
        "1.52: …the folders such a path names are counted: a clean-up of thousands of packages says nothing, one that goes through more folders than it may read is refused, one at every depth is not (got " + js(L) + ")");
      const C = { last: tree(3000, 1, "rm -rf node_modules/*/dist"), plain: tree(130, 3, () => own(reading("PS", "Get-ChildItem node_modules -Recurse | Remove-Item -Recurse"))), links: tree(500, 1, "rm -rf node_modules/*", "links"), above: tree(130, 3, () => S.wholeProjects(reading("PS", "Get-ChildItem . -Recurse -Include zz | Remove-Item -Recurse")).length), named: tree(3000, 1, "rm -rf " + Array.from({ length: 2600 }, (_, i) => "node_modules/k" + i).join(" ")) };
      ok(js(Object.values(C).map((x) => x.got)) === js(["silent", false, "silent", 0, "silent"]) && C.last.stats === 0 && C.last.reads < 2200 && C.plain.reads === 0 && C.links.reads < 10 && C.above.reads < 5 && C.named.reads < 2200,
        "1.52: …and nothing is read for what no link can change: a last name, a listing of every depth with no name to look for, links taken alone, node_modules below a listing (got " + js(C) + ")");
      // (three folders down and no further: the same folders read however deep the tree goes)
      const down = [2, 6].map((levels) => tree(3, levels, () => S.wholeProjects(reading("PS", "Get-ChildItem node_modules -Recurse -Include zz | Remove-Item -Recurse")).length).reads);
      ok(down[0] > 4 && down[0] === down[1], "1.52: …a search for the projects below a listing reads three folders down, whatever lies deeper (got " + js(down) + ")");
      let W;
      const first = tree(40, 2, () => { W = reading("B", "rm -rf node_modules/*/*/x/dist"); return own(W, { sub: true }); }), again = tree(40, 2, () => own(W, { sub: true }));
      ok(first.reads === 41 && again.reads === 0, "1.52: …read once a command, whatever the projects it is judged for (got " + js([first, again]) + ")");
      // (past the bound only the session's own project refuses: one found on the disk is judged by what was read)
      const spent = () => { const w = reading("B", "rm -rf node_modules/*/x/dist"); w.linkReads = { left: -1, links: true }; return w; }, past = [own(spent()), own(spent(), { project: app, sub: true })];
      ok(js(past) === "[true,false]", "1.52: …past the bound the session's project refuses, one found on the disk does not for that alone (got " + js(past) + ")");
    }
  }

  // a folder whose own name holds a bracket is that folder, never a wildcard's set
  {
    const q = project("br/[id]/proj", { approvalGuard: "deny" }, ["Zeta"]), up = path.dirname(q);
    rows("1.52: a folder above with a bracket in its name is read as it is written", "deny", [["B", "rm -rf ./*", up], ["B", "rm -rf pro*", up], ["B", "rm -rf proj", up], ["B", "rm -rf ..", q]]);
    rows("1.52: …and the removals beside the project there", "silent", [["B", "rm -rf x*", up], ["B", "rm -rf dist/*", q], ["B", "rm -rf dist", q]]);
  }

  // what robocopy and a wildcard take: the links in the folder it mirrors, a folder its source has not, a project emptied from outside it
  const clean = project("clean/proj", { approvalGuard: "deny" }, ["Eta"]), cl = path.dirname(clean);
  rows("1.52: a project emptied by a wildcard that takes its .specs/, from a folder beside or above it, is refused", "deny", [
    ["B", "rm -rf proj/.[a-z]*", ws], ["B", "rm -rf proj/{*,.*}", ws], ["PS", "Remove-Item proj/* -Recurse -Force", ws], ["PS", "Get-ChildItem proj -Force | Remove-Item -Recurse -Force", ws], ["PS", "Remove-Item packages/app/* -Recurse -Force", mono], ["B", "ls -A proj | xargs -I{} rm -rf proj/{}", ws],
  ]);
  rows("1.52: …one that takes none of it says nothing", "silent", [["B", "rm -rf proj/*", ws], ["PS", "Remove-Item proj/*.log -Recurse", ws], ["PS", "Remove-Item proj/* -Recurse -Exclude .specs", ws], ["PS", "Remove-Item proj/node_modules/* -Recurse", ws]]);
  // rsync's two ends (run for real, 5,000 random rule sets): a folder kept at the destination alone, but sent too, is gone into
  dir(box, "src", "proj", "lib"); dir(box, "empty");
  rows("1.52: rsync: a folder its rules keep at the destination alone keeps nothing where the source has it too, nor does a rule on every feature but one", "deny", [
    ["B", "rsync -a --delete --filter='P proj' ../src/ ./", cl], ["B", "rsync -a --delete --filter='protect /proj/' ../src/ ./", cl], ["B", "rsync -a --delete --filter='S proj' --exclude=proj ../src/ ./", cl], ["B", "rsync -a --delete --include=.specs/eta --filter='P .specs/*' ../empty/ ./", clean],
  ]);
  rows("1.52: …where the source has it not, hides it, or another machine's, the folder stays and it says nothing", "silent", [
    ["B", "rsync -a --delete --filter='P proj' ../empty/ ./", cl], ["B", "rsync -a --delete --filter='H proj' --filter='P proj' ../src/ ./", cl], ["B", "rsync -a --delete --exclude=proj ../src/ ./", cl], ["B", "rsync -a --delete --filter='P proj' host:src/ ./", cl], ["B", "rsync -a --delete --filter='P .specs/*' ../empty/ ./", clean],
    ["B", "rsync -a --delete --filter='P .specs' ../src/ ./", clean],
  ]);
  if (!WIN) skip("1.52: robocopy's mirror over a folder above, and through the links in it", "win32 only");
  else {
    rows("1.52: robocopy's mirror over the folder above: its .specs/ left out keeps nothing where the source has no such project", "deny", [["PS", `robocopy ..${BS}empty . /MIR /XD .specs`, cl], ["PS", `robocopy ..${BS}empty . /E /PURGE`, cl], ["PS", `robocopy . ..${BS}gone /MOVE /E /XD node_modules`, cl]]);
    rows("1.52: …where it has, where the project's own folder is left out, or extra folders are, it says nothing", "silent", [["PS", `robocopy ..${BS}src . /MIR /XD .specs`, cl], ["PS", `robocopy ..${BS}empty . /MIR /XD proj`, cl], ["PS", `robocopy ..${BS}empty . /MIR /XX`, cl], ["PS", `robocopy . ..${BS}gone /MOVE /E /XD .specs`, cl], ["PS", `robocopy ..${BS}empty . *.js /PURGE`, cl]]);
    // (run for real on 1,200 random calls) a full path of the destination's keeps a folder the source has not; a move takes the files it names
    rows("1.52: robocopy: a folder left out by its full path at the destination is gone into where the source has it too; a move that names a state file takes it", "deny", [
      ["PS", `robocopy ..${BS}src . /MIR /XD "${clean}"`, cl], ["PS", `robocopy ..${BS}empty . /MIR /XD "${path.join(clean, ".specs")}"`, cl], ["PS", `robocopy . ..${BS}gone roadmap.json /MOVE /E`, cl], ["PS", `robocopy . ..${BS}gone *.json /MOVE /S`, cl],
    ]);
    rows("1.52: …and stays where the source has it not, or where the source's own is left out, and a move of other files says nothing", "silent", [
      ["PS", `robocopy ..${BS}empty . /MIR /XD "${clean}"`, cl], ["PS", `robocopy ..${BS}src . /MIR /XD "${path.join(clean, ".specs")}"`, cl], ["PS", `robocopy ..${BS}src . /MIR /XD "${path.join(box, "src", "proj")}"`, cl], ["PS", `robocopy . ..${BS}gone *.js /MOVE /E`, cl],
    ]);
    if (!linked) skip("1.52: robocopy through the links in the folder it mirrors", "folder links not creatable here");
    else {
      const links = path.join(box, "links");
      dir(box, "scoped", "node_modules", "@acme"); link(app, path.join(box, "scoped", "node_modules", "@acme", "app"));
      rows("1.52: robocopy goes through a link in the folder it mirrors (run for real): refused where a guarded package is behind one, in a scope's folder too", "deny", [["PS", `robocopy ..${BS}empty node_modules /MIR`, links], ["PS", `robocopy ..${BS}empty node_modules /MIR`, path.join(box, "scoped")], ["PS", `robocopy ..${BS}empty node_modules /PURGE`, links]]);
      rows("1.52: …told to leave links alone, or a removal, it says nothing", "silent", [["PS", `robocopy ..${BS}empty node_modules /MIR /XJ`, links], ["PS", `robocopy ..${BS}empty node_modules /MIR /XD app`, links], ["PS", "Remove-Item node_modules -Recurse -Force", links], ["PS", "cmd /c \"rd /s /q node_modules\"", links]]);
    }
  }
  // a session beside the project, none guarded: the hook's own look around finds the folder however the command puts its path together
  rows("1.52: …in a session with no guarded project, the folder's path put together by the command — a name it sets, joined texts, braces, inner quotes, a cd with no folder, an array, a default — is read too", "deny", [
    ["B", `R="${fwd(box)}"; rm -rf "$R/ws/proj"`, free], ["B", `R="${fwd(box)}"; cd "$R" && rm -rf mono/packages/app`, free], ["B", "rm -rf ../\"ws\"/proj", free], ["B", "rm -rf {../ws,../x}/proj", free], ["B", "A=(../x ../ws/proj); rm -rf \"${A[@]}\"", free], ["B", "rm -rf \"${X:-../ws/proj}\"", free],
    ["B", "X=rm; $X -rf ../ws/proj", free], ["B", "eval rm -rf ../ws/proj", free], ["PS", `$r = '${box}'; Remove-Item "$r/ws/proj" -Recurse -Force`, free], ["PS", `Remove-Item (Join-Path '${box}' 'ws/proj') -Recurse`, free], ["PS", "Remove-Item -Recurse -Path:../ws/proj", free], ["PS", "cd..; Remove-Item ws/proj -Recurse", free],
    ["PS", "Remove-Item @('../x', '../ws/proj') -Recurse", free], ["PS", "$d = '..' + '/ws'; Remove-Item $d -Recurse", free],
    ["PS", "powershell -EncodedCommand " + Buffer.from("Remove-Item ../ws/proj -Recurse", "utf16le").toString("base64"), free], ["B", Array.from({ length: 70 }, (_, i) => "cd ../x" + i).join("; ") + "; cd ../mono; rm -rf packages/app", free],
    ...(WIN ? [["PS", "Remove-Item '" + BS + BS + "?" + BS + path.join(box, "ws", "proj") + "' -Recurse", free]] : []),
  ]);
  // (review 3) a blank in the folder's name: behind a backslash, in quotes inside quotes
  const two = project("with blanks/two words", { approvalGuard: "deny" }, ["Iota"]), wb = path.dirname(two);
  rows("1.52: …a folder with a blank in its name, however the command writes it", "deny", [
    ["B", "rm -rf two" + BS + " words", wb], ["B", "cd with" + BS + " blanks && rm -rf two" + BS + " words", box], ["B", "bash -c 'rm -rf \"two words\"'", wb], ["B", "powershell -Command \"Remove-Item 'with blanks/two words' -Recurse -Force\"", box], ["B", "mv two" + BS + " words /tmp/x", wb], ["B", "rm -rf \"with blanks/two words\"", box],
    ["B", "rsync -a --delete empty/ two" + BS + " words/", wb], ["PS", "Invoke-Expression \"Remove-Item 'two words' -Recurse\"", wb], ["PS", "Remove-Item 'two words' -Recurse", wb], ...(WIN ? [["PS", "cmd /c 'rd /s /q \"with blanks" + BS + "two words\"'", box]] : []),
  ]);
  project("deep/a/b/pkg", { approvalGuard: "deny" }, ["Theta"]);
  rows("1.52: …three folders below the one find or a recursive listing starts from, and one below each item of a listing", "deny", [
    ["B", "find . -type d -name pkg -exec rm -rf {} +", path.join(box, "deep")], ["PS", "Get-ChildItem -Recurse -Directory -Filter pkg | Remove-Item -Recurse", path.join(box, "deep")], ["PS", "Get-ChildItem | Remove-Item -Recurse", path.join(box, "deep", "a")], ["B", "ls | xargs rm -rf", path.join(box, "deep", "a")],
  ]);
  { const got = ["cd; rm -rf ws/proj", "cd && rm -rf ws/proj"].map((c) => judge("B", c, free, { HOME: box, USERPROFILE: box }));
    ok(got.every((g) => g === "deny"), "1.52: …after a cd with no folder: the home folder (got " + js(got) + ")"); }
  rows("1.52: a condition on the item in the loop, a value the command builds: clean-ups say nothing in the project's folder, or in a folder that holds it", "silent", [
    ["B", "for f in *; do [ -f \"$f\" ] && mv \"$f\" archive/; done", ws], ["B", "for d in packages/*; do [ -f \"$d/package.json\" ] || rm -rf \"$d\"; done", mono], ["B", "for d in node_modules dist; do find . -type d -name \"$d\" -prune -exec rm -rf {} +; done", mono], ["B", "D=$PWD; D+=/dist; rm -rf \"$D\"", p],
    ["PS", "Get-ChildItem | % { if ($_.Name -like '*.log') { Move-Item $_ logs } }", ws], ["PS", "$d = $PWD.Path + '/dist'; Remove-Item $d -Recurse -Force", p], ["PS", "gci -r -i bin,obj | ri -r -fo", mono], ["B", "docker exec web sh -c 'rm -rf ./*'", ws], ["B", "npm ls -p | xargs rm -rf", ws],
  ]);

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
    ...(WIN ? [["PS", "robocopy dist out /MIR", p], ["PS", `robocopy ..${BS}empty . /MIR /XD .specs`, clean], ["PS", `Remove-Item $env:TEMP${BS}zzz -Recurse -Force`, p]] : []),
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
      ["B", each((k) => "cd packages/" + k + " && rm -rf dist && cd ../..").join(" && ") + ` && rm -rf "${fwd(free)}"`, free], ["B", "rm -rf old" + BS + " dist && bash -c 'rm -rf \"old dist\"'", plain], ["B", "cd \"$X\" && rm -rf ./* && rm -rf ..", plain], ["B", "cat > notes.md <<'EOF'\n" + "we move files and rm them\n".repeat(3000) + "EOF", plain], ["B", "rm -rf dist; " + "echo aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa; ".repeat(1200), plain],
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

  // a document past the read limit (64 KB): prose that starts a line with Move or Rename is none of the shell's commands; one there is refused,
  // and the reason says what it is
  {
    const doc = (line) => "cat > docs/guide.md <<'EOF'\n" + "We describe how the files are laid out, and then we move on.\n".repeat(1150) + line + "\nEOF";
    rows("1.52: a long document whose last lines start with such a word in prose says nothing", "silent", [["B", doc("Move the files to the new folder before you start."), p], ["B", doc("Rename it, then go on."), p], ["B", doc("- rm is not needed"), p]]);
    const r = hookIn(AH, { input: js(payload("B", "echo " + "a".repeat(70000) + "\nrm -rf ..", p)), env, cwd: tmp });
    ok(/"permissionDecision":"deny"/.test(r.stdout) && /removes, moves or mirrors folders and is too long/.test(r.stdout), "1.52: a command past the read limit that starts such an operation there is refused, with its own reason (got " + r.stdout.slice(0, 200) + ")");
    rows("1.52: …PowerShell's too, however it spells the command's name", "deny", [["PS", "Write-Output " + "a".repeat(70000) + "\nremove-item .. -Recurse", p], ["PS", "Write-Output " + "a".repeat(70000) + "\nri .. -Recurse", p]]);
  }

  {
    // the root of a drive is listed and read as itself, never as the folder the process runs in
    const was = process.cwd(), root = WIN ? fwd(box).slice(0, 3) : "/";
    let found;
    process.chdir(path.join(mono, "packages"));
    try { found = S.wholeProjects(S.removedFolders("mv " + root + " x", "bash", free)).filter((d) => d.includes("whole-folder")); } finally { process.chdir(was); }
    // the pre-check's folders are counted: past the bound the engine reads (a tree with no end, made up here)
    const HU = require("../hooks/hook-utils.js"), keep = fs.readdirSync, kids = Array.from({ length: 60 }, (_, i) => ({ name: "k" + i, isDirectory: () => true, isSymbolicLink: () => false }));
    let reads = 0, near;
    fs.readdirSync = (d) => { reads++; return path.relative(free, String(d)).split(path.sep).filter(Boolean).length < 3 ? kids : []; };
    try { near = HU.nearGuarded(free, "mv */*/*/*/x y", () => false); } finally { fs.readdirSync = keep; }
    ok(js(found) === "[]" && near === true && reads > 1000 && reads < 10000, "1.52: the drive's root is read as itself; a wildcard's folders are counted in the pre-check, and past the bound the engine reads (got " + js([found, near, reads]) + ")");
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
    // a command read for this alone asks the older rules nothing, and one that names more folders than the hook reads raises no level for it
    const older = [], kept = S.approvalGuardDecision, levels = [];
    S.approvalGuardDecision = (x, l, o) => { older.push(o && o.whole === false); return kept(x, l, o); };
    let ran;
    try { ran = A.decide(js(payload("B", "rm -rf dist", p))); A.decide(js(payload("B", Array.from({ length: 20 }, (_, i) => "cd packages/k" + i + " && rm -rf dist && cd ../..").join(" && "), free)), { onLevel: (x) => levels.push(x.level) }); } finally { S.approvalGuardDecision = kept; }
    ok(ran === null && older.length > 0 && !older.some(Boolean) && js(levels) === "[0]", "1.52: a command read for the folders it takes alone goes to none of the older rules, and raises no level where too many folders are named (got " + js([ran, older, levels]) + ")");
    const got = { reading: failing("removedFolders", "rm -rf packages/app", mono, { onLevel: (s) => told.push(s.level) }), finding: failing("wholeProjects", "rm -rf packages/app", mono), judging: failing("approvalGuardDecision", "rm -rf packages/app", mono), own: failing("removedFolders", "rm -rf ../x", p), plain: failing("removedFolders", "rm -rf dist", path.join(box, "plain")) };
    ok(js(got) === js({ reading: "ask", finding: "ask", judging: "ask", own: "ask", plain: "silent" }) && told[told.length - 1] === 2,
      "1.52: an engine failure while a folder's project is judged asks, and that project's level is told before the engine runs — with none guarded there, silent (got " + js([got, told]) + ")");
  }
};
