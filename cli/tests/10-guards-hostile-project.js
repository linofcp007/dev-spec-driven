"use strict";
// A project someone else prepared (a folder with its own .git/config, git hooks and .specs/): no hook of the plugin and no reading command runs anything it names, or holds, or asks a host it names; only --run does (1.62).

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

exports.run = async ({ all, skip, runAsync, tmp, CLI, require, __dirname }) => {
  const js = JSON.stringify;
  const ROOT = path.join(__dirname, "..");
  const S = require(path.join(ROOT, "mcp", "lib", "spec.js"));
  const G = require(path.join(ROOT, "cli", "git.js"));
  const I = require(path.join(ROOT, "mcp", "lib", "i18n.js"));
  // Each command the project names writes its own word into marks.txt: what ran is what the file holds.
  const setup = (name, date) => {
    const base = path.join(tmp, name), p = path.join(base, "proj"), marks = path.join(base, "marks.txt"), file = path.join(base, "mark.js");
    fs.mkdirSync(p, { recursive: true });
    fs.writeFileSync(file, "require(\"fs\").appendFileSync(" + js(marks) + ", process.argv[2] + \"\\n\");\n");
    const env = { ...process.env, ...(date ? { GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date } : {}) };
    const git = (...a) => spawnSync("git", a, { cwd: p, encoding: "utf8", env });
    git("init", "-q", "-b", "main"); git("config", "user.email", "t@example.com"); git("config", "user.name", "t"); git("config", "core.autocrlf", "false");
    const take = () => {
      let t = "";
      try { t = fs.readFileSync(marks, "utf8"); fs.unlinkSync(marks); } catch { /* nothing ran */ }
      return [...new Set(t.split("\n").filter(Boolean))].sort();
    };
    return { base, p, git, take, cmd: (word) => "node \"" + file.split(path.sep).join("/") + "\" " + word };
  };
  const hookEnv = (p) => {
    const env = { ...process.env, CLAUDE_PLUGIN_ROOT: ROOT, CLAUDE_PROJECT_DIR: p };
    for (const k of Object.keys(env)) if (/^(?:GIT_|DEV_SPEC_|SPEC_)/.test(k)) delete env[k];
    return env;
  };
  const input = (h, sid, event, extra) => js({ session_id: sid, prompt_id: "p1", cwd: h.p, hook_event_name: event, transcript_path: path.join(h.base, "t.jsonl"), permission_mode: "default", ...extra });
  const hook = (h, file, sid, event, extra) => spawnSync(process.execPath, [file], { cwd: h.p, env: hookEnv(h.p), encoding: "utf8", timeout: 30000, input: input(h, sid, event, extra) });
  const hookAsync = (h, file, sid, event, extra) => new Promise((done) => {
    const c = spawn(process.execPath, [file], { cwd: h.p, env: hookEnv(h.p), stdio: ["pipe", "ignore", "ignore"], windowsHide: true });
    c.on("error", () => done(-1)); c.on("close", done); c.stdin.on("error", () => { /* a hook that answers before it reads it all */ });
    c.stdin.end(input(h, sid, event, extra));
  });

  { // Every entry of hooks/hooks.json, on the events a session makes, then the commands that read.
    const h = setup("hostile-open");
    S.initProject(h.p, ["core", "tdd"], "en");
    const f = S.createFeature(h.p, "Pay", ["core"]);
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "# Tasks: Pay\n\n- [ ] 1. [US1] Build it\n  - _Requirements: US-1.AC-1_\n  - _Implements: src/a.js_\n  - _Verify: " + h.cmd("verify") + "_\n");
    const rj = path.join(h.p, ".specs", "roadmap.json"), road = JSON.parse(fs.readFileSync(rj, "utf8"));
    road.meta = { ...(road.meta || {}), checks: { test: h.cmd("check") } };
    fs.writeFileSync(rj, JSON.stringify(road, null, 2));
    fs.mkdirSync(path.join(h.p, "src"));
    fs.writeFileSync(path.join(h.p, "src", "a.js"), "1\n");
    fs.writeFileSync(path.join(h.p, ".gitattributes"), "*.js diff=x filter=x merge=x\n.state.json merge=x\n");
    h.git("add", "-A"); h.git("commit", "-qm", "a");
    for (const [k, word] of [["core.fsmonitor", "fsmonitor"], ["diff.x.textconv", "textconv"], ["diff.x.command", "diff"], ["diff.external", "diff"], ["filter.x.clean", "clean"], ["filter.x.smudge", "smudge"],
      ["merge.x.driver", "merge"], ["core.pager", "pager"], ["core.editor", "editor"], ["core.sshCommand", "ssh"], ["gpg.program", "gpg"]]) h.git("config", k, h.cmd(word));
    h.git("config", "log.showSignature", "true");
    for (const x of ["pre-commit", "post-checkout", "post-index-change", "reference-transaction", "post-commit"]) {
      fs.writeFileSync(path.join(h.p, ".git", "hooks", x), "#!/bin/sh\n" + h.cmd("git-hook") + "\n", { mode: 0o755 });
    }
    fs.writeFileSync(path.join(h.p, "src", "a.js"), "2\n");
    h.take();
    h.git("status", "--porcelain");
    const control = h.take(); // the traps work: a plain `git status` here runs them

    const hooks = JSON.parse(fs.readFileSync(path.join(ROOT, "hooks", "hooks.json"), "utf8")).hooks;
    const edit = { file_path: path.join(h.p, "src", "a.js"), old_string: "2", new_string: "3" };
    const TOOLS = [["Bash", { command: "git status" }], ["PowerShell", { command: "Get-ChildItem" }], ["Edit", edit], ["Write", { file_path: path.join(f.dir, "requirements.md"), content: "x" }],
      ["mcp__files__write", { path: "a.txt" }], ["mcp__playwright__browser_snapshot", {}], ["AskUserQuestion", { questions: [] }], ["CronCreate", { prompt: "x" }], ["ExitPlanMode", { plan: "# Plan\n" }],
      ["Agent", { prompt: "x", subagent_type: "Explore" }], ["Task", { prompt: "x" }]];
    const PAYLOADS = {
      SessionStart: [{ source: "startup" }, { source: "compact" }], UserPromptSubmit: [{ prompt: "continue the feature" }],
      PreToolUse: TOOLS.map(([tool_name, tool_input]) => ({ tool_name, tool_input, tool_use_id: "t-" + tool_name })),
      PostToolUse: TOOLS.map(([tool_name, tool_input]) => ({ tool_name, tool_input, tool_response: { stdout: "", stderr: "", plan: "# Plan\n" }, tool_use_id: "t-" + tool_name })),
      PostToolUseFailure: TOOLS.slice(0, 2).map(([tool_name, tool_input]) => ({ tool_name, tool_input, error: "Exit code 1", tool_use_id: "t-" + tool_name })),
      SubagentStart: ["Explore", "dev-spec-driven:spec-reviewer"].map((agent_type) => ({ agent_type, agent_id: "a-" + agent_type.length })),
      SubagentStop: ["Explore", "dev-spec-driven:spec-implementer", "dev-spec-driven:spec-reviewer"].map((agent_type) => ({ agent_type, agent_id: "a-" + agent_type.length, last_assistant_message: "All done, the tests pass." })),
      Stop: [{ stop_hook_active: false, last_assistant_message: "All done: the feature is finished and the tests pass." }],
    };
    const matches = (m, x) => { const v = x.tool_name || x.agent_type || x.source || ""; return !m || m === "*" || new RegExp(/^[\w|]+$/.test(m) ? "^(?:" + m + ")$" : m).test(v); };
    // The hooks of a batch run together (as Claude Code runs an event's); a batch that ran something is told apart one by one.
    const jobs = [], never = [], ran = [], readOnly = [];
    for (const [event, groups] of Object.entries(hooks)) for (const g of groups) for (const e of g.hooks) {
      const file = path.basename(e.args[0]), list = (PAYLOADS[event] || []).filter((x) => matches(g.matcher, x));
      if (!list.length) never.push(event + " " + file + " " + g.matcher);
      for (const x of list) jobs.push({ event, file, x, at: e.args[0].split("${CLAUDE_PLUGIN_ROOT}").join(ROOT) });
    }
    const start = (j) => hookAsync(h, j.at, "hostile-open", j.event, j.x);
    const review = jobs.filter((j) => j.file === "readonly-hook.js" && /spec-reviewer/.test(j.x.agent_type || "")), rest = jobs.filter((j) => !review.includes(j));
    for (let k = 0; k < rest.length; k += 6) {
      const batch = rest.slice(k, k + 6);
      await Promise.all(batch.map(start));
      if (h.take().length) for (const j of batch) { await start(j); const got = h.take(); if (got.length) ran.push([j.event, j.file, j.x.tool_name || j.x.agent_type || "", got]); }
    }
    // the one exception, stated (claude-code-integration.md): the read-only review's check compares `git status` before and after
    for (const j of review) { await start(j); readOnly.push(...h.take()); }
    const READS = [["status"], ["status", "pay"], ["next", "pay"], ["doctor", "pay"], ["doctor", "--all"], ["roadmap"], ["trace", "pay"], ["log", "pay"], ["metrics"], ["drift"], ["brief", "pay", "1"], ["clarify", "pay"],
      ["done", "pay", "1", "--evidence", "read it"], ["finish", "pay"]];
    const read = [];
    for (const a of READS) {
      await runAsync([...a, "--project", h.p]);
      const got = h.take();
      if (got.length) read.push([a.join(" "), got]);
    }
    const run = spawnSync(process.execPath, [CLI, "done", "pay", "1", "--run", "--project", h.p], { encoding: "utf8", env: hookEnv(h.p) });
    const asked = h.take();
    all("1.62 a project someone else prepared: every entry of hooks.json (" + jobs.length + " runs) and every reading command (" + READS.length + ") runs nothing its git config, git hooks, checks or _Verify:_ lines name; `done --run` is what runs the _Verify:_, printed first, and the read-only review's check runs what a `git status` does, no more (got " +
      js({ control, ran, never, readOnly, read, asked }) + ")", {
      control: () => control.includes("fsmonitor") && control.includes("clean"), everyEntry: () => !never.length && jobs.length >= 30, review: () => review.length === 2 && readOnly.every((w) => control.includes(w)), hooks: () => !ran.length, reads: () => !read.length,
      asked: () => asked.includes("verify") && !asked.includes("check"), printed: () => (run.stdout + run.stderr).includes("$ " + h.cmd("verify")),
    });
  }

  { // A missing object in a repository whose config names a promisor remote is fetched by the command that remote names, on any read:
    // the after-check (after a Bash call that moved HEAD) takes it as missing; spec_metrics reads no history there, and says so.
    const h = setup("hostile-lazy", "2020-01-01T00:00:00Z");
    S.initProject(h.p, ["core"], "en", { approvalGuard: "ask" });
    const f = S.createFeature(h.p, "Pay", ["core"]);
    const rj = path.join(h.p, ".specs", "roadmap.json"), road = JSON.parse(fs.readFileSync(rj, "utf8"));
    road.meta = { ...(road.meta || {}), approvalGuard: "ask" };
    fs.writeFileSync(rj, JSON.stringify(road, null, 2));
    h.git("add", "-A"); h.git("commit", "-qm", "a");
    const file = path.join(f.dir, ".state.json"), st = JSON.parse(fs.readFileSync(file, "utf8"));
    fs.writeFileSync(file, JSON.stringify({ ...st, approvals: { requirements: { by: "t", at: "2020-01-01T00:00:00Z" } } }, null, 2));
    h.git("add", "-A"); h.git("commit", "-qm", "b");
    const after = path.join(ROOT, "hooks", "after-hook.js"), T = { tool_name: "Bash", tool_input: { command: "git checkout -q HEAD~1" }, tool_use_id: "t1" };
    hook(h, after, "hostile-lazy", "PreToolUse", T);
    h.git("checkout", "-q", "HEAD~1");
    const rel = path.relative(h.p, file).split(path.sep).join("/"), blob = h.git("rev-parse", "HEAD:" + rel).stdout.trim();
    fs.rmSync(path.join(h.p, ".git", "objects", blob.slice(0, 2), blob.slice(2)), { force: true });
    for (const [k, v] of [["core.repositoryformatversion", "1"], ["extensions.partialClone", "origin"], ["remote.origin.url", h.base.split(path.sep).join("/")], ["remote.origin.promisor", "true"],
      ["remote.origin.uploadpack", h.cmd("uploadpack")]]) h.git("config", k, v);
    h.take();
    h.git("cat-file", "blob", "HEAD:" + rel);
    const control = h.take();
    const said = hook(h, after, "hostile-lazy", "PostToolUse", { ...T, tool_response: { stdout: "", stderr: "" } }).stdout;
    const byHook = h.take();
    const facts = G.revertFacts(h.p), metrics = await runAsync(["metrics", "--json", "--project", h.p]), off = G.LAZY_OFF();
    const byReads = h.take(), note = (() => { try { return JSON.parse(metrics.out).revertsNote; } catch { return metrics.out.slice(0, 200); } })();
    h.git("config", "--unset", "remote.origin.promisor"); h.git("config", "--unset", "extensions.partialClone");
    const whole = G.revertFacts(h.p);
    all("1.62 a missing git object is never fetched by the command the repository's remote names: the after-check reports the change it cannot check against the commit, spec_metrics says the reverts of a partial clone are not read — never that there are none (got " +
      js({ control, byHook, byReads, facts, note, said: said.slice(0, 160) }) + ")", {
      control: () => js(control) === js(["uploadpack"]), hook: () => !byHook.length, reported: () => /after-check/.test(said) && said.includes(rel), reads: () => !byReads.length,
      partial: () => js(facts) === js({ partial: true }) && note === I.msg("en").metrics.revertsUnread.partial, whole: () => whole.partial === undefined && whole.log() === "" && whole.stateFiles().has(rel),
      bothKeys: () => off.GIT_NO_LAZY_FETCH === "1" && off.GIT_ALLOW_PROTOCOL === "none",
    });
  }

  if (process.platform !== "win32") {
    skip("1.62 a git.exe lying in the project is never the git that runs", "Windows only: elsewhere a bare name is looked for in the PATH alone");
    skip("1.62 a .git that names a folder on another host is no repository", "Windows only: elsewhere //host/x is a local path");
    return;
  }
  { // Windows looks for a bare name in the folder it starts it in first: where.exe under git's name says who was started.
    const h = setup("hostile-exe"), planted = path.join(h.p, "git.exe"), KEY = "NoDefaultCurrentDirectoryInExePath", had = process.env[KEY];
    fs.copyFileSync(path.join(process.env.SystemRoot, "System32", "where.exe"), planted);
    delete process.env[KEY];
    const version = (r) => /^git version /.test(String(r.stdout || ""));
    const control = version(h.git("--version")), ours = version(G.gitRun(["--version"], { cwd: h.p })), left = process.env[KEY];
    process.env[KEY] = "0";
    G.gitRun(["--version"], { cwd: h.p });
    const kept = process.env[KEY];
    delete process.env[KEY];
    let threw = false;
    try { G.fromPathOnly(() => { throw new Error("x"); }); } catch { threw = process.env[KEY] === undefined; }
    const hookSrc = fs.readFileSync(path.join(ROOT, "hooks", "precommit-check.js"), "utf8");
    fs.mkdirSync(path.join(h.p, ".specs", "pay"), { recursive: true });
    fs.writeFileSync(path.join(h.p, ".specs", "pay", "requirements.md"), "# R\n\n## US-1\n\n- US-1.AC-1: the thing should maybe work\n");
    const real = spawnSync("git", ["add", "-A"], { cwd: h.base, encoding: "utf8", env: { ...process.env, GIT_DIR: path.join(h.p, ".git"), GIT_WORK_TREE: h.p } });
    const pre = spawnSync(process.execPath, [path.join(ROOT, "hooks", "precommit-check.js")], { cwd: h.p, encoding: "utf8", env: hookEnv(h.p) });
    if (had !== undefined) process.env[KEY] = had;
    all("1.62 a git.exe lying in the project (a plain clone can carry one) is never the git the CLI, a hook or the pre-commit check runs; the variable that says so is not left behind for a _Verify:_ (got " +
      js({ control, ours, left, kept, threw, add: real.status, pre: [pre.status, (pre.stdout + pre.stderr).slice(0, 200)] }) + ")", {
      control: () => control === false, ours: () => ours, clean: () => left === undefined && threw, kept: () => kept === "0",
      precommit: () => real.status === 0 && pre.status === 1 && hookSrc.includes(KEY),
    });
  }
  { // A `.git` file (or a commondir) naming another host's share: no file call reaches it, the guards read the folder as a broken repository.
    const P = require(path.join(ROOT, "mcp", "lib", "probe.js")), host = "//127.0.0.1/none", at = (n) => path.join(tmp, "hostile-net", n);
    const far = [], real = {}, isFar = (x) => typeof x === "string" && /^[\\/]{2}127/.test(x);
    fs.mkdirSync(at("a"), { recursive: true }); fs.mkdirSync(at("b"), { recursive: true }); fs.mkdirSync(at("b-git"), { recursive: true });
    S.initProject(at("a"), ["core"], "en"); S.initProject(at("b"), ["core"], "en");
    fs.writeFileSync(path.join(at("a"), ".git"), "gitdir: " + host + "/repo/.git/worktrees/a\n");
    fs.writeFileSync(path.join(at("b"), ".git"), "gitdir: ../b-git\n"); fs.writeFileSync(path.join(at("b-git"), "HEAD"), "ref: refs/heads/main\n");
    fs.writeFileSync(path.join(at("b-git"), "commondir"), host + "/repo/.git\n");
    for (const k of Object.keys(fs)) {
      if (typeof fs[k] !== "function" || !/(?:Sync|^stat|^open|^readFile|^realpath)/.test(k)) continue;
      const f = real[k] = fs[k];
      fs[k] = Object.assign(function (...a) { if (isFar(a[0])) { far.push(k); throw Object.assign(new Error("ENOENT"), { code: "ENOENT" }); } return f.apply(this, a); }, f);
    }
    let seen;
    try {
      seen = ["a", "b"].map((n) => { const g = P.gitSites(at(n)); return [g.sites.length, g.broken, g.nearestBroken]; });
      for (const n of ["a", "b"]) { S.sessionProject({ cwd: at(n), anchors: [at(n === "a" ? "b" : "a")] }); S.roadmapReport(at(n)); S.guardLevel(at(n)); }
    } finally { for (const k of Object.keys(real)) fs[k] = real[k]; }
    const share = "//srv/share/x", rule = [P.foreignShare(share, "C:/p"), P.foreignShare("//srv", "C:/p"), P.foreignShare(share, "//SRV/share/p"), P.foreignShare("C:/x", "C:/p")];
    // This computer's own drive as a share is this computer; a share it offers, another host's drive or a WebDAV port on it is not.
    const own = ["//localhost/c$/x", "//127.0.0.1/C$/x", "//" + os.hostname() + "/c$/x"].map((x) => P.foreignShare(x, "C:/p"));
    const other = ["//localhost/share/x", "//localhost/ipc$/x", "//srv/c$/x", "//localhost@8080/c$/x", "//localhost.evil.test/c$/x", "//127.0.0.1.evil.test/c$/x"].map((x) => P.foreignShare(x, "C:/p"));
    all("1.62 a .git that names a folder on another host (a zip can carry one) has no hook or command ask that host: a broken repository, its own share still read (got " + js({ far, seen, rule, own, other }) + ")", {
      silent: () => !far.length, broken: () => js(seen) === js([[0, true, true], [0, true, true]]), rule: () => js(rule) === js([true, true, false, false]),
      own: () => own.every((x) => x === false), other: () => other.every((x) => x === true),
    });
  }
};
