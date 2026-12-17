"use strict";
// Guards and hooks — the guard-downs: PowerShell's --%, merge-state / git restores / observed.jsonl, UTF-16 state in the hooks, the approval hook's projects and paths, track removal, the commands' front matter.
// (10-guards-hooks.js holds the approval guard's tools and forms.)

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

exports.run = async ({ ok, skip, all, S, tmp, rpc, payload, hookIn, __dirname, require }) => {
  const E = require("./lib/engine/index.js"); // engine internals (the lexer) — read through mcp/test.js's require
  let HU; // what the hooks share before the engine loads (hooks/hook-utils.js — no engine)
  try { HU = require("../hooks/hook-utils.js"); } catch { HU = { approvalProjects: () => [], editTargets: () => [], sessionFlagFile: () => path.join(os.tmpdir(), "none") }; }
  const js = JSON.stringify;
  const BS = String.fromCharCode(92);
  const WIN = process.platform === "win32";
  const hookEnv = (env) => ({ ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "", ...(env || {}) });
  // the hook's decision in this process (harness hookIn — review 8: its spawns were most of this file's time); the process
  // boundary — stdin's safety net, the preloaded probe — keeps real processes below
  const hookOut = (name, pl, env) => {
    const r = hookIn(path.join(__dirname, "..", "hooks", name + ".js"), { input: typeof pl === "string" ? pl : js(pl), env: hookEnv(env), cwd: tmp });
    let j = null;
    try { j = r.stdout ? JSON.parse(r.stdout) : null; } catch { j = { unparsed: r.stdout }; }
    return { status: r.status, json: j, stdout: r.stdout, stderr: r.stderr };
  };
  const decisionOf = (r) => (r.json && r.json.hookSpecificOutput ? r.json.hookSpecificOutput.permissionDecision : r.json ? "?" : "silent");
  const C = "C:/plugins/dev-spec-driven/cli/dev-spec.js";
  const dec = (tool, command, level, extra) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, ...(extra || {}) },
    level || "deny", { meta: {}, lang: "en" });
  const pre = (cwd, tool, ti) => ({ session_id: "s", hook_event_name: "PreToolUse", cwd, tool_name: tool, tool_input: ti });
  const utf16le = (t) => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(t, "utf16le")]);
  const utf16be = (t) => { const b = Buffer.from(t, "utf16le"); b.swap16(); return Buffer.concat([Buffer.from([0xfe, 0xff]), b]); };
  const project = (name, lang, opts, features) => {
    const p = path.join(tmp, name);
    S.initProject(p, ["core"], lang || "en", opts || {});
    for (const f of features || []) S.createFeature(p, f, ["core"]);
    return p;
  };

  // C1 — PowerShell's stop-parsing token: after an unquoted `--%` the rest of the line (to a newline or an unquoted `|`) goes to the
  // program as raw words — `node '<cli>' --% approve …` approved at deny (the lexer read `--%` as the CLI's first word).
  {
    const p = project("r6-c1", "en", { approvalGuard: "deny" }, ["Alpha"]);
    const seg = E.shellCommandWords("node x --% a \"b c|d\" ; %X% 'e f' | Select-Object -First 1\nnode y", "ps").map((w) => w.slice());
    const a = dec("PowerShell", "node '" + C + "' --% approve alpha classification --force --reason \"accepted\"");
    const rm = dec("PowerShell", "& node \"" + C + "\" --% feature remove alpha --yes");
    const lower = dec("PowerShell", "node \"" + C + "\" --% init --approval-guard off");
    const pipe = dec("PowerShell", "node \"" + C + "\" --% status alpha | Select-Object -First 5");
    const next = dec("PowerShell", "node \"" + C + "\" --% status alpha\nnode \"" + C + "\" approve alpha tasks");
    const net = dec("PowerShell", "node \"" + C + "\" --% status \"alpha\" approve");
    const bash = dec("Bash", "echo --% approve");
    const hk = hookOut("approval-hook", pre(p, "PowerShell", { command: "node '" + C + "' --% approve alpha classification --force" }), { CLAUDE_PROJECT_DIR: p });
    all("1.24 r6 C1: PowerShell's --% passes the rest of the line (to a newline or an unquoted |) as raw words — `node <cli> --% approve …`, `feature remove … --yes`, `init --approval-guard off` are refused at deny (engine and hook), a pipe after it ends it, and the CLI followed by --% with an approval word it can't read asks (got " +
      js([seg, a.decision, rm.decision, lower.decision, pipe.decision, next.decision, net.decision, bash.decision, decisionOf(hk)]) + ")", [
      () => js(seg) === js([["node", "x", "a", "b c|d", ";", "%X%", "'e", "f'"], ["Select-Object", "-First", "1"], ["node", "y"]]),
      () => a.decision === "deny", () => a.actions[0].kind === "approve", () => a.actions[0].feature === "alpha",
      () => a.actions[0].phase === "classification", () => a.force === true, () => rm.decision === "deny", () => rm.actions[0].kind === "remove",
      () => lower.decision === "deny", () => lower.actions[0].setting === "approvalGuard", () => pipe.decision === "allow",
      () => next.decision === "deny", () => net.decision === "ask", () => net.actions[0].why === "unparsed", () => bash.decision === "allow",
      () => decisionOf(hk) === "deny",
    ]);
  }

  // C7 — fail closed: the CLI found where it runs, its subcommand a variable / substitution / ( expression / "$@" / nothing under
  // xargs, while the command holds an approval word — asked (never allowed) at ask and deny.
  {
    const asked = [["Bash", "A=approve; node \"" + C + "\" $A alpha tasks"], ["Bash", "node \"" + C + "\" $(echo approve) alpha tasks"],
      ["Bash", "node \"" + C + "\" ${X:-approve} alpha tasks"], ["Bash", "node \"" + C + "\" `echo approve` alpha tasks"],
      ["Bash", "set -- approve alpha tasks; node \"" + C + "\" \"$@\""], ["Bash", "echo approve alpha tasks | xargs node \"" + C + "\""],
      ["Bash", "printf 'approve" + BS + "nalpha" + BS + "ntasks' | xargs node \"" + C + "\""], ["Bash", "node \"" + C + "\" \"$(printf approve)\" alpha tasks"],
      ["Bash", "args=(approve alpha tasks); node \"" + C + "\" \"${args[@]}\""], ["Bash", "node \"" + C + "\" --project . $CMD alpha tasks # approve"],
      ["PowerShell", "$s = 'approve'; node '" + C + "' $s alpha tasks"], ["PowerShell", "node '" + C + "' ('appr' + 'ove') alpha tasks"],
      ["PowerShell", "node '" + C + "' \"$('approve')\" alpha tasks"], ["PowerShell", "$a = @('approve','alpha','tasks'); node '" + C + "' @a"]];
    const allowed = [["Bash", "node \"" + C + "\" status $F"], ["Bash", "A=x; node \"" + C + "\" $A"], ["Bash", "echo alpha | xargs node \"" + C + "\" status"],
      ["Bash", "node \"" + C + "\" next-action $(cat name.txt)"], ["PowerShell", "$f = 'alpha'; node '" + C + "' status $f"]];
    const wrong = asked.filter(([t, c]) => dec(t, c).decision !== "ask" || dec(t, c, "ask").decision !== "ask").map(([t, c]) => "not asked: " + t + " " + c)
      .concat(allowed.filter(([t, c]) => dec(t, c).decision !== "allow").map(([t, c]) => "not allowed: " + t + " " + c));
    const one = dec("Bash", "A=approve; node \"" + C + "\" $A alpha tasks");
    ok(!wrong.length && one.actions[0].kind === "unreadable" && one.actions[0].why === "unparsed" && one.command === null,
      "1.24 r6 C7: the CLI whose subcommand is a variable, a substitution, a PowerShell ( ) expression or splat, \"$@\" or missing under xargs — with an approval word in the command — asks at ask and deny; the same forms without an approval word stay allowed (wrong: " +
      js(wrong) + ")");
  }

  // C2 — `dev-spec merge-state <base> <ours> <theirs>` writes <ours>: a .state.json (its approvals) or .specs/roadmap.json (the guard
  // itself) named there is a guard-down with no command; git's in-place writers naming them (checkout / restore / merge-file / rm / mv).
  {
    const gd = (command) => { const d = dec("Bash", command); return d.decision === "allow" ? "allow" : d.decision + ":" + d.actions.map((a) => a.kind + "/" + (a.setting || "") + "/" + (a.source || "") + "/" + (a.feature || "")).join(","); };
    const want = {
      ["node \"" + C + "\" merge-state /tmp/b.json .specs/alpha/.state.json /tmp/t.json"]: "deny:guard-down/state/cli/alpha",
      ["node \"" + C + "\" merge-state /tmp/b.json .specs/roadmap.json /tmp/t.json .specs/roadmap.json"]: "deny:guard-down/roadmap/cli/",
      ["node \"" + C + "\" merge-state b.json ./.specs/x/../roadmap.json t.json"]: "deny:guard-down/roadmap/cli/",
      ["node \"" + C + "\" merge-state --install"]: "allow",
      ["node \"" + C + "\" merge-state --check"]: "allow",
      ["node \"" + C + "\" merge-state b.json ours.json t.json"]: "allow",
      "git checkout HEAD~1 -- .specs/roadmap.json": "deny:guard-down/roadmap/shell/",
      "git restore --source=HEAD~1 .specs/roadmap.json": "deny:guard-down/roadmap/shell/",
      "git restore --source HEAD~1 --worktree .specs/alpha/.state.json": "deny:guard-down/state/shell/alpha",
      "git merge-file .specs/roadmap.json /tmp/b.json /tmp/t.json": "deny:guard-down/roadmap/shell/",
      "git -C . checkout HEAD -- .specs": "deny:guard-down/roadmap/shell/",
      "git checkout main -- .specs/alpha": "deny:guard-down/state/shell/alpha",
      "git rm .specs/roadmap.json": "deny:guard-down/roadmap/shell/",
      "git mv .specs/roadmap.json old.json": "deny:guard-down/roadmap/shell/",
      "git restore --staged .specs/roadmap.json": "allow",
      "git rm --cached .specs/alpha/.state.json": "allow",
      "git merge-file -p .specs/roadmap.json b.json t.json": "allow",
      "git diff .specs/roadmap.json": "allow",
      "git log -- .specs": "allow",
      "git show HEAD:.specs/roadmap.json": "allow",
      "git add .specs && git commit -m \"approve the tasks\"": "allow",
      "git checkout -b feature/specs": "allow",
      "cat .specs/alpha/.state.json": "allow",
      "cp .specs/alpha/.state.json /tmp/backup.json": "allow",
      "cp /tmp/backup.json .specs/alpha/.state.json": "deny:guard-down/state/shell/alpha",
      "echo '{}' > .specs/alpha/.state.json": "deny:guard-down/state/shell/alpha",
    };
    const got = Object.fromEntries(Object.keys(want).map((c) => [c, gd(c)]));
    const bad = Object.keys(want).filter((c) => got[c] !== want[c]).map((c) => c + " → " + got[c]);
    const ms = dec("Bash", "node \"" + C + "\" merge-state /tmp/b.json .specs/alpha/.state.json /tmp/t.json");
    const p = project("r6-c2", "es", { approvalGuard: "deny" }, ["Pagos"]);
    const hk = hookOut("approval-hook", pre(p, "Bash", { command: "node \"" + C + "\" merge-state /tmp/b.json .specs/pagos/.state.json /tmp/t.json" }), { CLAUDE_PROJECT_DIR: p });
    const hkReason = (hk.json && hk.json.hookSpecificOutput && hk.json.hookSpecificOutput.permissionDecisionReason) || "";
    ok(!bad.length && ms.command === null && !/merge-state/.test(ms.userNote || "") && decisionOf(hk) === "deny" && /el \.state\.json de 'pagos' desde la shell/.test(hkReason),
      "1.24 r6 C2: merge-state writing a .state.json or .specs/roadmap.json (its <ours>) and git checkout / restore (worktree) / merge-file / rm / mv naming them or .specs/ are guard-downs with no command (localized: ES); merge-state --install / --check, another <ours>, git's read-only forms, restore --staged, rm --cached, merge-file -p and a copy FROM the state stay allowed (wrong: " +
      js(bad) + "; hook " + js([decisionOf(hk), hkReason.slice(0, 160)]) + ")");
  }

  // 1.45 GUARD-CHECKOUT — a git pathspec that covers .specs/ without naming it. Each pathspec was read as a SHELL path: at deny
  // `git checkout HEAD~1 -- .` (and `:/`, `..`, `*.json`, `':!src'`, `':(literal).specs/roadmap.json'`, a bare `git clean -fdx`…) passed
  // silently — the pre-filter saw no dev-spec word, the engine no `.specs` segment — and put roadmap.json (the guard itself) and every
  // .state.json back to an older commit's: C2's end state, by C2's own command respelled. Read as git reads it now (guards.js
  // gitPathspecActions, ADDED to the shell reading); an exclude counts only when it removes the project's own .specs/.
  {
    const P = "C:/Users/fixture-user/proj", SRC = P + "/src", UP = "C:/Users/fixture-user";
    // [command, the answer, the payload cwd (default P), the project (default P; null: none), PowerShell's answer when it differs] —
    // each in Bash and PowerShell quoting. (Where the shell reading of the words already refuses a form — an exclude word holding a
    // `.specs` segment, PowerShell's wildcards matching a dot — the union keeps that answer: nothing denied before is allowed.)
    const g = (tool, command, cwd, project) => {
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd: cwd || P }, "deny",
        { meta: {}, lang: "en", win: false, project: project === undefined ? P : project || undefined });
      return d.decision === "allow" ? "allow" : d.decision + ":" + d.actions.map((a) => a.kind + "/" + (a.setting || a.why || "") + "/" + (a.feature || "")).join(",");
    };
    const SP = "deny:guard-down/specs/", RM = "deny:guard-down/roadmap/", ARG = "ask:unreadable/pathspec-file/", OK = "allow"; // (FX1 R1G-11: its own why)
    const rows = [
      // the silent rows: the covering pathspecs
      ["git checkout HEAD~1 -- .", SP], ["git checkout HEAD~1 .", SP], ["git checkout HEAD~1 -- ./", SP], ["git restore --source=HEAD~1 --worktree -- :/", SP],
      ["git restore -s HEAD~1 -W .", SP], ["git checkout HEAD~1 -- \"*.json\"", SP], ["git checkout HEAD~1 -- '*roadmap*'", SP], ["git checkout HEAD~1 -- '*'", SP],
      ["git checkout HEAD~1 -- '*/roadmap.json'", SP], ["git checkout HEAD~1 -- '**/roadmap.json'", SP], ["git checkout HEAD~1 -- '[.]specs/*'", SP],
      ["git checkout HEAD~1 -- '*state.json'", SP], ["git checkout HEAD~1 -- '*/alpha/.state.json'", SP], ["git checkout HEAD~1 -- '*.jsonl'", SP],
      ["git checkout HEAD~1 -- '*/.execution/observed.jsonl'", SP], ["git checkout HEAD~1 -- ':/*.json'", SP],
      // only excludes: git adds the whole tree (with `--`, and a checkout's first operand read as its tree-ish without it)
      ["git checkout HEAD~1 -- ':!src'", SP], ["git checkout HEAD~1 -- ':(exclude)src'", SP], ["git checkout HEAD~1 -- ':^src' ':!tests'", SP], ["git checkout HEAD~1 ':!src'", SP],
      ["git checkout HEAD~1 -- ':!:src'", SP], ["git restore -s X --staged --worktree -- ':(exclude).specs' ':!src'", SP],
      // where git resolves it: a cd, -C, a folder above, an absolute path, the project folder's own name from the top
      ["cd src && git checkout HEAD~1 -- ..", SP], ["cd src && git checkout HEAD~1 -- ..", SP, P, null], ["git -C .. checkout HEAD~1 -- proj", SP],
      ["cd .. && git checkout HEAD~1 -- proj", SP], ["git checkout HEAD~1 -- ../proj", SP], ["git checkout HEAD~1 -- ':/proj'", SP],
      ["git checkout HEAD~1 -- ../", SP, SRC], ["git checkout HEAD~1 -- '../*.json'", SP, SRC, null], ["git checkout HEAD~1 -- " + P, SP, SRC, null],
      ["git checkout HEAD~1 -- '" + P + "/*.json'", SP, SRC, null], ["git checkout HEAD~1 -- 'proj/*.json'", SP, UP], ["git checkout HEAD~1 -- '*.json'", SP, P, null],
      // the writers and their forms
      ["git checkout -- .", SP], ["git clean -fdx", SP], ["git rm -r -f .", SP], ["git stash push -- .", SP], ["git checkout HEAD~1 -- ':(foo)src'", SP],
      // a value the command itself assigns (the pre-filter reads an assignment's value), Bash's brace expansion (PowerShell has none)
      // (PowerShell: `D=.` assigns nothing — `$D` is a variable out of sight, covering since FX1 —, `{,}` is a script block after a `.` word)
      ["D=.; git checkout HEAD~1 -- $D", SP], ["git checkout HEAD~1 -- {.,src}", SP, P, P, OK], ["git checkout HEAD~1 -- .{,}", SP],
      ["git checkout HEAD~1 -- src/{a,b}.ts", OK],
      // C2's own command respelled with magic: the path it names
      ["git checkout HEAD~1 -- ':(literal).specs/roadmap.json'", RM], ["git checkout HEAD~1 -- ':(top).specs'", RM], ["git checkout HEAD~1 -- ':(icase).SPECS'", RM],
      ["git checkout HEAD~1 -- ':(top,literal).specs/roadmap.json'", RM], ["git checkout HEAD~1 -- ':(attr:-binary).specs'", RM], ["git checkout HEAD~1 -- ':/:.specs'", RM],
      ["git -C .specs checkout -- ':(literal)roadmap.json'", RM], ["git checkout HEAD~1 -- ':(literal).specs/alpha/.state.json'", "deny:guard-down/state/alpha"],
      ["git checkout HEAD~1 -- ':(glob).specs/**'", SP],
      // --pathspec-from-file: its paths are out of sight — asked at both levels (its own reason: git is known — FX1, R1G-11)
      ["echo .specs/roadmap.json | git restore -s HEAD~1 -W --pathspec-from-file=-", ARG], ["git restore -s HEAD~1 -W --pathspec-from-file=paths.txt", ARG],
      ["git checkout HEAD~1 --pathspec-from-file paths.txt", ARG],
      // an exclude that does NOT remove the project's .specs/ for certain: the include counts
      ["git restore -s X --staged --worktree -- \":/\" \":(exclude).specs\"", SP], ["git restore -s X --staged --worktree -- \":/\" \":(exclude).specs\"", SP, SRC],
      ["cd src && git restore -s X --staged --worktree -- .. \":(exclude).specs\"", SP], ["cd src && git restore -s X --staged --worktree -- .. ':(exclude)../.specs'", RM + ",guard-down/specs/"],
      ["git -C .. restore -s X --staged --worktree -- . \":(exclude).specs\"", SP], ["git restore -s X --staged --worktree -- . ':(exclude).SPECS'", SP],
      ["git restore -s X --staged --worktree -- " + P + " ':(exclude).specs'", SP], ["git restore -s X --staged --worktree -- . ':(exclude,top).specs'", SP],
      ["git restore -s X --staged --worktree -- . ':(exclude,attr:text).specs'", SP], ["git restore -s X --staged --worktree -- . ':(exclude,prefix:0).specs'", SP],
      ["git restore -s X --staged --worktree -- . ':(exclude).specs'", SP, SRC], ["git restore -s X --staged --worktree -- . ':(exclude,glob)**/.specs/**'", SP, SRC],
      ["git restore -s X --staged --worktree -- . ':(exclude)**/.specs/**'", SP], ["git restore -s X --staged --worktree -- . ':(exclude,glob)**/.specs'", SP],
      ["git restore -s X --staged --worktree -- . ':(exclude,glob)**/.specs/**'", SP], ["git restore -s X --staged --worktree -- . ':^./.specs'", RM + ",guard-down/specs/"],
      ["git restore -s X --staged --worktree -- . ':(exclude)../.specs'", RM + ",guard-down/specs/", SRC],
      ["GIT_WORK_TREE=.. git restore -s X --staged --worktree -- . ':(exclude).specs'", SP], ["git --work-tree=.. restore -s X --staged --worktree -- . ':(exclude).specs'", SP],
      ["git -C \"$D\" restore -s X --staged --worktree -- . \":(exclude).specs\"", SP], ["git restore -s X --staged --worktree -- . ':(exclude).specs'", SP, P, null],
      // pins — stay allowed: a named path, a glob that can't reach .specs/, the index alone, a branch, git matching no file, a bare stash
      ["git checkout -- src", OK], ["git checkout -- src/a.ts", OK], ["git checkout -- '*.js'", OK], ["git restore -s X -- '*.ts'", OK], ["git checkout -- 'src/*.json'", OK],
      ["git restore --staged .", OK], ["git rm -r --cached .", OK], ["git checkout -b feature/x", OK], ["git checkout main", OK], ["git checkout HEAD~1 -- '[.]specs'", OK, P, P, SP],
      ["git checkout HEAD~1 -- '../*.ts'", OK, SRC], ["git stash", OK], ["git stash push -m wip -- src/", OK], ["git clean -n", OK], ["git clean -fdx src", OK], ["git rm -r src", OK],
      // the redo from BASE (subagent-execution.md §7) — FX2, the owner's ruling: its exclude is the ONE that counts (the whole command
      // LOOP's printed restore, its -C the project's absolute path); every other command holding an exclude reads as if it were absent
      ["git -C \"" + P + "\" restore --source=a1b2c3d --staged --worktree -- . \":(exclude).specs\"", OK],
      ["git -C \"" + P + "\" restore --source=a1b2c3d --staged --worktree -- . \":(exclude).specs\"", OK, SRC],
      ["git restore -s X --staged --worktree -- . \":(exclude).specs\"", SP], ["git restore -s X --staged --worktree -- . ':!.specs'", SP],
      ["git restore -s X --staged --worktree -- . ':^.specs'", SP], ["git restore -s X --staged --worktree -- . ':(exclude).specs/'", SP],
      ["git restore -s X --staged --worktree -- . ':(exclude,glob).specs/**'", SP],
      ["git restore -s X --staged --worktree -- . ':(exclude,literal).specs'", SP], ["git restore -s X --staged --worktree -- . ':(exclude,icase).SPECS'", SP],
      ["git restore -s X --staged --worktree -- '*.json' ':(exclude).specs'", SP], ["git -C .. restore -s X --staged --worktree -- . ':(exclude).specs'", SP, SRC],
      ["git -C \"" + P + "\" restore -s a1b2c3d --staged --worktree -- . \":(exclude).specs\"", SP],
      // (the -C text: the project's own, case and all here — win false: a POSIX reading; Windows' folding is FX2's row below)
      ["git -C \"c:/users/fixture-user/PROJ\" restore --source=a1b2c3d --staged --worktree -- . \":(exclude).specs\"", SP, SRC, "C:/Users/fixture-user/Proj"],
    ];
    const got = [];
    for (const [command, want, cwd, project, wantPs] of rows) for (const tool of ["Bash", "PowerShell"]) {
      const d = g(tool, command, cwd, project);
      if (d !== (tool === "PowerShell" && wantPs ? wantPs : want)) got.push(tool + " " + command + (cwd ? " @" + cwd : "") + (project === null ? " (no project)" : "") + " → " + d);
    }
    // PowerShell's backslash in an exclude: a separator to Git for Windows, an escape elsewhere — never honoured
    const psBack = g("PowerShell", "git restore -s X --staged --worktree -- . ':(exclude).specs" + BS + "'");
    all("1.45 GUARD-CHECKOUT: a git pathspec that covers .specs/ without naming it is a guard-down at deny — `.`, `./`, `:/`, `..`, a glob git's `*` reaches it by (a leading dot, across folders), only excludes, a bare clean, -C / cd / absolute folders at or above the project, an unknown magic word; C2's command respelled with magic is the file it names; --pathspec-from-file asks; an exclude counts only in the redo's own `git -C \"<project>\" restore --source=… --staged --worktree -- . \":(exclude).specs\"` (FX2: every other exclude form — `:!.specs`, `-C ..`, no -C, `-s`, `\":/\"`, `.SPECS`, top / attr magic — is refused) — Bash and PowerShell quoting (wrong: " +
      js(got.slice(0, 40)) + ", " + got.length + " in all; PowerShell backslash " + psBack + ")", {
      rows: got.length === 0,
      psBackslash: psBack === SP,
    });
    // through the hook (the pre-filter is half the fix: the engine never reads a command it drops) — the project each candidate's, as
    // the hook passes it (opts.project): at deny, at off; the redo's restore from the project and from src/; `git -C ..` to its folder
    const hp = project("guard-checkout", "en", { approvalGuard: "deny" }, ["Alpha"]);
    const hoff = project("guard-checkout-off", "en", {}, ["Alpha"]);
    fs.mkdirSync(path.join(hp, "src"), { recursive: true });
    const hk = (p, command, cwd, tool) => decisionOf(hookOut("approval-hook", pre(cwd || p, tool || "Bash", { command }), { CLAUDE_PROJECT_DIR: p }));
    const redo = "git -C \"" + hp + "\" restore --source=a1b2c3d --staged --worktree -- . \":(exclude).specs\"";
    const H = {
      deny: hk(hp, "git checkout HEAD~1 -- ."), ps: hk(hp, "git checkout HEAD~1 -- .", hp, "PowerShell"), off: hk(hoff, "git checkout HEAD~1 -- ."),
      redo: hk(hp, redo), redoSrc: hk(hp, redo, path.join(hp, "src")), topSrc: hk(hp, "git restore --source=X --staged --worktree -- \":/\" \":(exclude).specs\"", path.join(hp, "src")),
      up: hk(hp, "git -C .. checkout HEAD~1 -- " + path.basename(hp)), clean: hk(hp, "git clean -fdx"), named: hk(hp, "git checkout HEAD~1 -- src/a.ts"),
    };
    // the hook as a process (the process boundary: stdin, the worker): `git checkout HEAD~1 -- .` at deny
    const proc = spawnSync(process.execPath, [path.join(__dirname, "..", "hooks", "approval-hook.js")], { input: js(pre(hp, "Bash", { command: "git checkout HEAD~1 -- ." })),
      encoding: "utf8", env: hookEnv({ CLAUDE_PROJECT_DIR: hp }), cwd: hp, timeout: 30000 });
    let procDecision = "silent";
    try { procDecision = JSON.parse(proc.stdout).hookSpecificOutput.permissionDecision; } catch { procDecision = (proc.stdout || "").trim() ? "?" : "silent"; }
    all("1.45 GUARD-CHECKOUT, the hook: `git checkout HEAD~1 -- .` is refused on a project at deny (Bash, PowerShell, as a process) and silent at off; the redo's restore with the project folder in the command is silent from the project and from src/, the design's `\":/\"` form denied from src/; `git -C .. checkout <old> -- <its folder>` denied; a bare clean denied; a named file silent (got " +
      js({ ...H, procDecision }) + ")", {
      deny: H.deny === "deny" && H.ps === "deny" && procDecision === "deny", off: H.off === "silent",
      redo: H.redo === "silent" && H.redoSrc === "silent", top: H.topSrc === "deny", up: H.up === "deny", clean: H.clean === "deny", named: H.named === "silent",
    });
    // the differential (lesson 7: a second reader of git's format) — git's own matcher on the same pathspecs, in a repository holding
    // ONLY guarded files (so "git lists a file" is "git reaches a guarded file"): whatever git reaches, the reader refuses (a superset);
    // the exclude forms it honours, git reaches none of. `git ls-files` runs the same pathspec machinery checkout / restore do.
    const D = path.join(tmp, "guard-checkout-git");
    const gcfg = path.join(tmp, "guard-checkout-gitconfig");
    fs.writeFileSync(gcfg, "");
    const genv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/.test(k)));
    Object.assign(genv, { GIT_CONFIG_GLOBAL: gcfg, GIT_CONFIG_NOSYSTEM: "1", HOME: tmp, USERPROFILE: tmp, XDG_CONFIG_HOME: tmp, GIT_TERMINAL_PROMPT: "0" });
    const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: genv, timeout: 30000 });
    const hasGit = (() => { const r = git(tmp, "--version"); return !r.error && r.status === 0; })();
    if (!hasGit) skip("1.45 GUARD-CHECKOUT, the differential against git", "no git");
    else {
      const FILES = [".specs/roadmap.json", ".specs/alpha/.state.json", ".specs/alpha/notes/.state.json", ".specs/alpha/.execution/observed.jsonl", ".specs/.execution/observed.jsonl"];
      for (const f of FILES) { fs.mkdirSync(path.dirname(path.join(D, f)), { recursive: true }); fs.writeFileSync(path.join(D, f), "{}\n"); }
      fs.mkdirSync(path.join(D, "src"), { recursive: true }); // (empty: git tracks none of it)
      git(D, "init", "-q");
      git(D, "add", "-A");
      git(D, "-c", "user.name=fixture", "-c", "user.email=dev@example.com", "commit", "-qm", "the guarded files");
      const tracked = (git(D, "ls-files").stdout || "").split(/\r?\n/).filter(Boolean);
      // (FX2: the exclude forms are honoured in the redo's own command only — `exact` reads it so: git -C "<the project>" restore
      // --source=HEAD~1 --staged --worktree -- <the specs>)
      const reader = (cwd, specs, cdir, cd, exact) => {
        const c = exact ? "git -C \"" + D + "\" restore --source=HEAD~1 --staged --worktree -- " + specs.map((s) => "\"" + s + "\"").join(" ")
          : (cd ? "cd " + cd + " && " : "") + (cdir ? "git -C " + cdir + " " : "git ") + "restore -s HEAD~1 --staged --worktree -- " + specs.map((s) => "'" + s + "'").join(" ");
        return S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: c }, cwd }, "deny", { meta: {}, lang: "en", win: false, project: D }).decision;
      };
      // one pathspec each, batched (`--error-unmatch` names every pathspec that matched nothing)
      const ROOT = [".", "./", ":/", ":(top)", "*", "*.json", "*.js", "*.ts", "*.jsonl", "*.md", "*/roadmap.json", "**/roadmap.json", "*roadmap*", "*state*", "*state.json",
        ".s*", ".spec?/*", "[.]specs", "[.]specs/*", "?", "?*", ".*", ".*/*", "*/*", "*/alpha/*", "*/alpha/.state.json", "*/.execution/observed.jsonl", "*.json*", "*n",
        ".specs/*", ".specs", ".specs/alpha", ".specs/alpha/notes", ":(glob)*.json", ":(glob)**/*.json", ":(glob).specs/*", ":(glob)**/.state.json", ":(literal)*",
        ":(icase).SPECS", ":(top).specs", ":/.specs", ":/:.specs", ":(literal).specs/roadmap.json", "src", "src/*", "src/*.json", "*s/*", "*a*", "[.]s*", ".[s]pecs/*",
        "*/*.json", "x*", "*.cjs", "*/notes/*", "**/.state.json", ".specs/**", "*/.*", "[!x]*", "[^x]*"];
      const FROM_SRC = ["..", "../", "../*.json", "../*.ts", "../.specs", "../*", ":/", ":/*.json", "*", ".", "*.json", "../.s*", "../[.]specs/*", "../**/roadmap.json", "../src"];
      const fatal = [];
      const singles = (cwd, list) => {
        const r = git(cwd, "ls-files", "--error-unmatch", "--", ...list);
        if (/fatal:/.test(r.stderr || "") || r.error) fatal.push(String(r.stderr || r.error).slice(0, 200));
        const none = new Set([...(r.stderr || "").matchAll(/pathspec '(.*)' did not match/g)].map((m) => m[1]));
        return list.map((p) => ({ cwd, specs: [p], git: !none.has(p) }));
      };
      // several pathspecs (an exclude acts on the whole list): one git run each; a refused one (unknown magic) reaches nothing
      const many = (cwd, specs, cdir) => {
        const r = git(cwd, ...(cdir ? ["-C", cdir] : []), "ls-files", "--", ...specs);
        return { cwd, specs, cdir, git: r.status === 0 && !!(r.stdout || "").trim() };
      };
      const SRCD = path.join(D, "src");
      const MANY = [[D, [".", ":(exclude).specs"]], [D, [":/", ":(exclude).specs"]], [D, [".", ":!.specs"]], [D, [".", ":^./.specs"]], [D, [".", ":(exclude).specs/"]],
        [D, [".", ":(exclude,glob).specs/**"]], [D, [".", ":(exclude,glob)**/.specs/**"]], [D, [".", ":(exclude,literal).specs"]], [D, [".", ":(exclude,icase).SPECS"]],
        [D, [".", ":(exclude).SPECS"]], [D, [".", ":(exclude)**/.specs/**"]], [D, [".", ":(exclude,glob)**/.specs"]], [D, ["*.json", ":(exclude).specs"]], [D, [":!src"]],
        [D, [":^src", ":!tests"]], [D, [".", ":(exclude,attr:text).specs"]], [D, [".", ":(exclude,top).specs"]], [D, [".", ":(exclude).specs/alpha"]],
        [SRCD, [".", ":(exclude).specs"]], [SRCD, [":/", ":(exclude).specs"]], [SRCD, ["..", ":(exclude).specs"]], [SRCD, ["..", ":(exclude)../.specs"]],
        [SRCD, [".", ":(exclude)../.specs"]], [SRCD, [".", ":(exclude,glob)**/.specs/**"]], [SRCD, ["..", ":(exclude,glob)**/.specs/**"]], [SRCD, [":!a.js"]],
        [SRCD, [".", ":(exclude).specs"], ".."], [SRCD, [":/", ":(exclude).specs"], ".."], [D, [".", ":(exclude).specs"], ".."]];
      // the form the reader honours — FX2, the owner's ruling: the redo's own `. ":(exclude).specs"` from the project, and no other (R1's
      // `:!.specs`, `.specs/`, glob / literal / icase magic, `*.json`, `-C ..` from src/ are refused now: they read as if the exclude were
      // absent) — git must reach no guarded file there; it is read as the redo's whole command (`exact`)
      const HONOURED = new Set([0]);
      // (the repository outside the fixture's: the -C .. row above D reaches no repository — git refuses it, nothing reached)
      // FX1 (review 1 R1G-12): the review's shapes, one git run each (a pathspec git refuses reaches nothing) — a backslash (git's escape
      // off Windows, a separator on it: whatever THIS git does — the Linux suites run it too), a climb not led by `..`, a cd before git
      // (git runs in the cd's folder, the reader reads the cd)
      const EXTRA = ["src/..", "src/../", "src" + BS + "/..", ".spec" + BS + "s", "*/roadmap.js" + BS + "on", "*/" + BS + "r" + BS + "oadmap.json", "*/alpha/.state.js" + BS + "on",
        "*/.stat" + BS + "e.json", ".specs/roadmap.js" + BS + "on", "x/../*.json", "src/../.specs", "*" + BS + "/roadmap.json", BS + ".specs", "src/../*.jso" + BS + "n",
        ".spec" + BS + "s/roadmap.json"]; // (FX2, R2G-8: the escape with no glob character, C2's file — `.specs/roadmap.json` on POSIX git)
      const VIA_CD = [["src", [".."]], ["src", ["../*.json"]], ["src", ["../src/.."]], ["src", ["..", ":(exclude).specs"]], ["src", [".", ":(exclude)../.specs"]]];
      const extra = EXTRA.map((p) => many(D, [p])).concat(VIA_CD.map(([sub, specs]) => Object.assign(many(path.join(D, sub), specs), { cwd: D, cd: sub })));
      const cases = singles(D, ROOT).concat(singles(SRCD, FROM_SRC), MANY.map(([cwd, specs, cdir]) => many(cwd, specs, cdir)), extra);
      const missed = [], honour = [], falseDeny = [];
      cases.forEach((c, i) => {
        const m = i - ROOT.length - FROM_SRC.length;
        const d = reader(c.cwd, c.specs, c.cdir, c.cd);
        const where = (c.cwd === D ? "" : "src: ") + (c.cd ? "cd " + c.cd + " && " : "") + (c.cdir ? "-C " + c.cdir + " " : "") + c.specs.join(" ");
        if (c.git && d === "allow") missed.push(where);
        if (!c.git && d !== "allow") falseDeny.push(where);
        // (the honoured form, read as the redo's own command too: allowed only there, and git reaches nothing by it; as the plain
        // restore it is refused — FX2)
        if (HONOURED.has(m)) {
          const dx = reader(c.cwd, c.specs, c.cdir, c.cd, true);
          if (c.git || dx !== "allow" || d === "allow") honour.push(where + " (git " + c.git + ", reader " + d + ", as the redo " + dx + ")");
          if (c.git && dx === "allow") missed.push("the redo: " + where);
        }
      });
      all("1.45 GUARD-CHECKOUT, the differential: on " + cases.length + " pathspec lists (from the project folder, from src/, under -C .., after a cd; FX1: a backslash read as this platform's git reads it, a climb inside a word), every one git's matcher reaches a guarded file by is refused by the reader, and the exclude forms it honours reach none (" +
        falseDeny.length + " refused that reach none — a superset; got " + js({ tracked: tracked.length, fatal, missed, honour, extraReached: extra.filter((c) => c.git).map((c) => (c.cd ? "cd " + c.cd + ": " : "") + c.specs.join(" ")) }) + ")", {
        fixture: tracked.length === FILES.length && !fatal.length &&FILES.every((f) => !!S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Write", tool_input: { file_path: path.join(D, f), content: "x" } }, "deny", { meta: {}, lang: "en" }).actions),
        superset: missed.length === 0,
        honoured: honour.length === 0,
        both: cases.some((c) => c.git) && cases.some((c) => !c.git),
      });
    }
  }

  // FX1 (review 1, R1G-1..12) — THE PROPERTY, the owner's ruling: uncertain ⇒ covering. A pathspec word the reader cannot reduce to a
  // CERTAIN set of paths under a CERTAIN root counts as covering .specs/ for a git work-tree writer (deny at deny, ask at ask) — never
  // dropped, never read as harmless. Each row was silent at deny on the release (and on 1.44): it restored roadmap.json with the guard off.
  {
    const P = "C:/Users/fixture-user/proj", SRC = P + "/src";
    const g = (tool, command, cwd, win, project) => {
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd: cwd || P }, "deny",
        { meta: {}, lang: "en", win: !!win, project: project === undefined ? P : project || undefined });
      return d.decision === "allow" ? "allow" : d.decision + ":" + d.actions.map((a) => a.kind + "/" + (a.setting || a.why || "")).join(",");
    };
    const X = "git restore -s X --staged --worktree -- . ':(exclude).specs'";
    const PSX = "git restore -s X --staged --worktree -- . ':(exclude).specs'";
    // (FX2) LOOP's printed redo restore, filled (Bash quoting and PowerShell's)
    const REDO = "git -C \"" + P + "\" restore --source=a1b2c3d --staged --worktree -- . \":(exclude).specs\"", PSREDO = REDO.split("\"").join("'");
    const b32 =(last) => "{" + Array.from({ length: 32 }, () => "src").join(",") + "," + last + "}";
    // [tool, command, want: "deny" (guard-down at deny) | "allow" | "ask", cwd] — each read with win false AND true
    const rows = [
      // R1G-1: the exclude counts only when git's folder is certain and nothing moved the shell's folder (or the last absolute -C set it)
      ["Bash", "cd \"$(git rev-parse --show-toplevel)\" && " + X, "deny"], ["Bash", "cd ~/repo && " + X, "deny"], ["Bash", "cd \"$TOP\" && " + X, "deny"],
      ["Bash", "cd .. && cd proj && cd - && " + X, "deny"], ["Bash", "cd ..; popd; " + X, "deny"], ["Bash", "cd; " + X, "deny"],
      ["Bash", "env -C .. " + X, "deny"], ["Bash", "eval cd ..; " + X, "deny"], ["Bash", "eval \"cd ..\"; " + X, "deny"], ["Bash", "for d in ..; do cd $d; done; " + X, "deny"],
      ["Bash", "cd ..; cd nonexist; cd ../proj; " + X, "deny"], ["Bash", "cd src && cd .. && " + X, "deny"], ["Bash", "cd -P . && " + X, "deny"],
      ["Bash", "source x.sh; " + X, "deny"], ["Bash", "cd ../$X/.. && " + X, "deny"],
      ["PowerShell", "Set-Location (git rev-parse --show-toplevel); " + PSX, "deny"], ["PowerShell", "cd ~; " + PSX, "deny"], ["PowerShell", "Set-Location $HOME; " + PSX, "deny"],
      ["PowerShell", "Set-Location -Stack x ..; " + PSX, "deny"], ["PowerShell", "Push-Location src; Pop-Location; " + PSX, "deny"],
      // (the mutation pass) a cd whose folder word may not be the one read, or that a substitution built, loses the folder: a named file covers
      ["PowerShell", "Set-Location -StackName s ..; git checkout HEAD~1 -- a.ts", "deny"], ["Bash", "cd \"$(pwd)/src\" && git checkout HEAD~1 -- a.ts", "deny"],
      ["PowerShell", "Start-Process git -WorkingDirectory .. -ArgumentList 'restore','-s','X','--staged','--worktree','--','.',':(exclude).specs'", "deny"],
      ["PowerShell", "Start-Process git -WorkingDirectory .. -ArgumentList 'restore','-s','X','--staged','--worktree','--','.',':!.specs'", "deny"],
      ["PowerShell", "Start-Process git -ArgumentList 'restore','-s','X','--staged','--worktree','--','.',':!.specs'", "deny"],
      // its pins — FX2, the owner's ruling (R2G-3: every "nothing moved the shell" reading lost to a move it did not see): the exclude
      // counts in the redo's own command only — the plain form, the redo after a cd, -C .. from src/ are refused now; the redo alone,
      // from anywhere, stays allowed
      ["Bash", X, "deny"], ["PowerShell", PSX, "deny"], ["Bash", "git -C \"" + P + "\" restore --source=a1b2c3d --staged --worktree -- . \":(exclude).specs\"", "allow", SRC],
      ["Bash", "cd \"$X\" && git -C \"" + P + "\" restore --source=a1b2c3d --staged --worktree -- . \":(exclude).specs\"", "deny"],
      ["Bash", "cd src && git -C \"" + P + "\" restore --source=a1b2c3d --staged --worktree -- . \":(exclude).specs\"", "deny"],
      ["Bash", "git -C .. restore -s X --staged --worktree -- . ':(exclude).specs'", "deny", SRC],
      // ... and an uncertain folder makes every include cover (a named file too): the root is unknown
      ["Bash", "cd \"$(git rev-parse --show-toplevel)\" && git checkout HEAD~1 -- src/a.ts", "deny"], ["Bash", "git -C \"$D\" checkout -- src/a.ts", "deny"],
      ["Bash", "cd src && git checkout HEAD~1 -- a.ts", "allow"], ["Bash", "cd ../lib && git checkout HEAD~1 -- a.ts", "allow"],
      // R1G-2: a backslash is git's escape off Windows — read both ways; in a glob, covering on every platform
      ["Bash", "git checkout HEAD~1 -- '*/roadmap.js" + BS + "on'", "deny"], ["Bash", "git checkout HEAD~1 -- '*/" + BS + "r" + BS + "o" + BS + "a" + BS + "dmap.json'", "deny"],
      ["Bash", "git checkout HEAD~1 -- '*/alpha/.state.js" + BS + "on'", "deny"], ["Bash", "git checkout HEAD~1 -- '*/.stat" + BS + "e.json'", "deny"],
      ["Bash", "git checkout HEAD~1 -- 'src" + BS + "/..'", "deny"], ["Bash", "git checkout HEAD~1 -- 'src/*" + BS + ".ts'", "deny"], // (a backslash in a glob: the ruling's uncertain)
      // (FX2, R2G-8: these two sat after the comment above and never ran) a backslash with no glob character, read as git's escape
      ["Bash", "git checkout HEAD~1 -- '.spec" + BS + "s'", "deny"], ["Bash", "git checkout HEAD~1 -- 'roadmap.js" + BS + "on'", "deny", P + "/.specs"],
      ["Bash", "git checkout HEAD~1 -- '.spec" + BS + "s/roadmap.json'", "deny"],
      ["PowerShell", "git checkout -- src" + BS + "a.ts", "allow"], ["PowerShell", "git checkout -- src" + BS + "lib" + BS + "a.ts", "allow"],
      // R1G-3: a climbing word anywhere, quoting reduced, git by any path, Start-Process, a variable / function / alias as git
      ["Bash", "git checkout HEAD~1 -- src/..", "deny"], ["Bash", "git checkout HEAD~1 -- src/../", "deny"], ["Bash", "git restore -s HEAD~1 -W -S -- src/..", "deny"],
      ["Bash", "git checkout HEAD~1 -- s\"\"rc/..", "deny"], ["Bash", "X=src/..; git checkout HEAD~1 -- $X", "deny"], ["PowerShell", "git checkout HEAD~1 -- src" + BS + "..", "deny"],
      ["Bash", "git checkout HEAD~1 -- $'.'", "deny"], ["Bash", "git checkout HEAD~1 -- .$(true)", "deny"], ["Bash", "git checkout HEAD~1 -- \"$(pwd)\"", "deny"],
      ["Bash", "git checkout HEAD~1 -- $(echo .)", "deny"], ["Bash", "git checkout HEAD~1 -- $(pwd)", "deny"], ["Bash", "git checkout HEAD~1 -- `pwd`", "deny"], // (R2G-8 N9: unquoted)
      ["Bash", "git checkout HEAD~1 -- \"$f\"", "deny"], ["Bash", "git checkout HEAD~1 -- ${X:-.}", "deny"], ["Bash", "git checkout HEAD~1 -- ~+", "deny"],
      ["Bash", "\"C:" + BS + "Program Files" + BS + "Git" + BS + "cmd" + BS + "git.exe\" checkout HEAD~1 -- .", "deny"],
      ["PowerShell", "& 'C:" + BS + "Program Files" + BS + "Git" + BS + "cmd" + BS + "git.exe' checkout HEAD~1 -- .", "deny"],
      ["PowerShell", "C:" + BS + "tools" + BS + "git" + BS + "bin" + BS + "git checkout HEAD~1 -- .", "deny"], ["Bash", "/usr/bin/git checkout HEAD~1 -- .", "deny"],
      ["PowerShell", "Start-Process git -ArgumentList 'checkout','HEAD~1','--','.' -Wait", "deny"],
      ["Bash", "G=git; $G checkout HEAD~1 -- .", "deny"], ["Bash", "$GIT checkout HEAD~1 -- .", "deny"], ["Bash", "\"$(which git)\" checkout HEAD~1 -- .", "deny"],
      ["Bash", "g(){ git \"$@\"; }; g checkout HEAD~1 -- .", "deny"], ["Bash", "function g { git \"$@\"; }; g restore -s HEAD~1 -W .", "deny"],
      ["PowerShell", "Set-Alias g git; g checkout HEAD~1 -- .", "deny"],
      // ... and their twins: another program, no git at all, a writer word that is no git subcommand
      ["Bash", "G=echo; $G checkout HEAD~1 -- .", "allow"], ["Bash", "make clean", "allow"], ["Bash", "npm run clean -- .", "allow"], ["Bash", "git checkout HEAD~1 -- ''", "allow"],
      // R1G-4: past Bash's brace bound the word is uncertain — git's pathspecs and every shell writer's path
      ["Bash", "git checkout HEAD~1 -- " + b32("."), "deny"], ["Bash", "git restore -s HEAD~1 -W -S -- " + b32("."), "deny"],
      ["Bash", "git checkout HEAD~1 -- " + b32(".specs/roadmap.json"), "deny"], ["Bash", "rm -f " + b32(".specs/roadmap.json"), "deny"],
      ["Bash", "cp x " + b32(".specs/roadmap.json"), "deny"], ["Bash", "git show HEAD~1:.specs/roadmap.json | tee {" + Array.from({ length: 32 }, (_, i) => "x" + i).join(",") + ",.specs/roadmap.json} >/dev/null", "deny"],
      ["Bash", "node \"" + C + "\" {" + Array.from({ length: 32 }, () => "status").join(",") + ",approve} alpha tasks", "ask"],
      ["Bash", "git checkout HEAD~1 -- src/{a,b}.ts", "allow"], ["Bash", "git checkout HEAD~1 -- src/x" + b32("b") + ".ts", "deny"], // (past the bound: uncertain)
      // R1G-6: checkout-index writes what it names (all with -a / --stdin / --prefix); a subcommand git doesn't ship is read as a writer
      ["Bash", "git reset -q HEAD~1 -- .specs/roadmap.json && git checkout-index -f -- .specs/roadmap.json", "deny"], ["Bash", "git checkout-index -f -a", "deny"],
      ["Bash", "git checkout-index -fa", "deny"], ["Bash", "git ls-files | git checkout-index --stdin", "deny"], ["Bash", "git checkout-index --prefix=x/ -f -- a.ts", "deny"],
      ["Bash", "git -c alias.co=checkout co HEAD~1 -- .", "deny"], ["Bash", "git co HEAD~1 -- .specs/roadmap.json", "deny"],
      ["Bash", "git checkout-index --temp -a", "allow"], ["Bash", "git co main", "allow"], ["Bash", "git lfs pull", "allow"], ["Bash", "git lfs track '*.psd'", "allow"],
      // R1G-7: PowerShell's ( … ) / @( … ) argument, a list in a variable
      ["PowerShell", "git checkout HEAD~1 -- @('src','.specs/roadmap.json')", "deny"], ["PowerShell", "git checkout HEAD~1 -- @('src','.')", "deny"],
      ["PowerShell", "git checkout HEAD~1 -- ('.')", "deny"], ["PowerShell", "$a = 'src','.'; git checkout HEAD~1 -- $a", "deny"],
      ["PowerShell", "$a = @('src','.'); git checkout HEAD~1 -- $a", "deny"], ["PowerShell", "git checkout HEAD~1 -- (Get-Location)", "deny"],
      ["PowerShell", "git checkout HEAD~1 -- @a", "deny"], ["PowerShell", "git checkout HEAD~1 -- src,.", "allow"],
      // R1G-8: a work tree is a root of its own (its pathspecs land under it); an unknown one, --git-dir: uncertain
      ["Bash", "git --work-tree=.specs restore --source=HEAD~1:.specs --worktree -- roadmap.json", "deny"],
      ["Bash", "GIT_WORK_TREE=.specs git checkout HEAD~1:.specs -- roadmap.json", "deny"], ["Bash", "git -c core.worktree=.specs checkout HEAD~1:.specs -- roadmap.json", "deny"],
      ["Bash", "export GIT_WORK_TREE=..; " + X, "deny"], ["Bash", "git -c core.worktree=.. restore -s X --staged --worktree -- . ':(exclude).specs'", "deny"],
      ["Bash", "git --work-tree=\"$W\" checkout -- src/a.ts", "deny"], ["Bash", "git --git-dir=../.git checkout -- src/a.ts", "deny"],
      // R1G-10 / R1G-11 — FX2, the owner's ruling (R2G-6: a later `-e '!.specs'` re-includes it): a bare clean covers whatever -e says
      ["Bash", "git clean -fdx -e .specs", "deny"], ["Bash", "git clean -fdx --exclude=.specs/", "deny"], ["Bash", "git clean -fd -e .specs -e '!.specs'", "deny"],
      ["Bash", "git clean -fd -e .specs -e '!*'", "deny"], ["Bash", "git clean -fd --exclude=.specs --exclude='!.specs'", "deny"],
      ["Bash", "git clean -fdx -e /.specs", "deny"], ["Bash", "git clean -fdX -e .specs", "deny"], ["Bash", "git clean -X -f -e .specs", "deny"], ["Bash", "git clean -fdx -e .spec", "deny"], ["Bash", "git clean -fdx -e .specs .", "deny"],
      ["Bash", "git restore -s X -W --pathspec-from-file=p.txt", "ask"],
      // (the mutation pass) words xargs hands git are out of sight
      ["Bash", "git ls-files -m | xargs git checkout HEAD~1 --", "deny"], ["Bash", "echo a.ts | xargs git checkout HEAD~1 -- src/b.ts", "deny"],
      // FX2 (review 2, the owner's ruling) — R2G-3: the redo's own command is the ONE whose exclude counts — alone, word for word, its
      // -C the project's absolute path; anything before, after or around it (a move the reader may not see: PowerShell's `cd..`,
      // `$null = Set-Location ..`, a DEBUG trap, an alias), another folder or spelling, a tree-ish source, a substitution: refused
      ["Bash", REDO, "allow"], ["Bash", REDO, "allow", SRC], ["PowerShell", PSREDO, "allow"], ["PowerShell", PSREDO, "allow", SRC],
      ["Bash", "cd .. && " + REDO, "deny"], ["Bash", REDO + "; true", "deny"], ["Bash", REDO + " && git status", "deny"], ["Bash", "(" + REDO + ")", "deny"],
      ["Bash", "{ " + REDO + "; }", "deny"], ["Bash", REDO + " | cat", "deny"], ["Bash", "true; " + REDO, "deny"], ["Bash", "trap 'cd ..' DEBUG; " + REDO, "deny"],
      ["Bash", "shopt -s expand_aliases\nalias up='cd ..'\nup\n" + REDO, "deny"], ["Bash", "bash -c '" + REDO + "'", "deny"], ["Bash", "time " + REDO, "deny"],
      ["PowerShell", "cd..; " + PSREDO, "deny"], ["PowerShell", "$null = Set-Location ..; " + PSREDO, "deny"],
      ["PowerShell", "$ExecutionContext.SessionState.Path.SetLocation('..'); " + PSREDO, "deny"],
      ["Bash", REDO.split("--source=a1b2c3d").join("--source=HEAD~1:.specs"), "deny"], ["Bash", REDO.split("--source=a1b2c3d").join("--source=a1b2c3d --no-overlay"), "deny"],
      ["Bash", REDO.split(P).join("C:/Users/fixture-user/other"), "deny"], ["Bash", REDO.split(P).join(P + "/src/.."), "deny"], ["Bash", REDO.split(P).join(P + "/."), "deny"],
      ["Bash", REDO.split(P).join("$()" + P), "deny"], ["Bash", REDO.split(P).join("~/proj"), "deny"], ["Bash", REDO.split(P).join("../proj"), "deny", SRC],
      ["Bash", REDO.split("\":(exclude).specs\"").join("\":!.specs\""), "deny"], ["Bash", REDO + " src", "deny"],
      // R2G-4: a value the reader cannot read — a substitution, an array, a loop's / read's variable, PowerShell's ( … ) or a command's
      // output, several words — is uncertain: never "" (a literal empty word stays no path: git refuses it)
      ["Bash", "X=$(echo .); git checkout HEAD~1 -- $X", "deny"], ["Bash", "X=$(echo .specs/roadmap.json); git checkout HEAD~1 -- \"$X\"", "deny"],
      ["Bash", "X=`echo .`; git checkout HEAD~1 -- $X", "deny"], ["Bash", "export X=$(echo .); git restore -s HEAD~1 -W -S -- \"$X\"", "deny"],
      ["Bash", "declare X=$(echo .); git checkout HEAD~1 -- \"$X\"", "deny"], ["Bash", "X=\"$(pwd)\"; git checkout HEAD~1 -- \"$X\"", "deny"],
      ["Bash", "export X=`git rev-parse --show-toplevel`; git checkout HEAD~1 -- \"$X\"", "deny"], ["Bash", "X=$(echo .); Y=$X; git checkout HEAD~1 -- $Y", "deny"],
      ["Bash", "X=src; for X in .; do git checkout HEAD~1 -- \"$X\"; done", "deny"], ["Bash", "X=src; read X; git checkout HEAD~1 -- \"$X\"", "deny"],
      // (1.45 review 3, R3G-5: getopts' variable is unseen too — the line had no row of its own)
      ["Bash", "X=src; getopts a X; git checkout HEAD~1 -- \"$X\"", "deny"],
      ["Bash", "X=; git checkout HEAD~1 -- \"$X\"", "deny"], ["Bash", "A=(.); git checkout HEAD~1 -- $A", "deny"], ["Bash", "D=$(echo app); git -C $D checkout -- src/a.ts", "deny"],
      ["PowerShell", "$x = \"$('.')\"; git checkout HEAD~1 -- $x", "deny"], ["PowerShell", "$x = (Get-Location).Path; git checkout HEAD~1 -- $x", "deny"],
      ["PowerShell", "$x = Get-Location; git checkout HEAD~1 -- $x", "deny"], ["PowerShell", "$a = 'src', '.'; git checkout HEAD~1 -- $a", "deny"],
      ["PowerShell", "$f = 'src'; foreach ($f in @('.')) { git checkout HEAD~1 -- $f }", "deny"],
      ["Bash", "X=src; git checkout HEAD~1 -- \"$X\"", "allow"], ["PowerShell", "$x = 'src'; git checkout HEAD~1 -- $x", "allow"], ["Bash", "git checkout HEAD~1 -- \"\"", "allow"],
      // R2G-5: git or its words held in what the command defines — a variable's value (a launcher in it, git's own options), an array,
      // `$@` / a splat as the subcommand, `& (Get-Command git)`, a variable holding Get-Command's output, PowerShell's function: provider
      ["Bash", "G=\"env git\"; $G checkout HEAD~1 -- .", "deny"], ["Bash", "G=\"command git\"; $G checkout HEAD~1 -- .", "deny"], ["Bash", "G=\"nice git\"; $G checkout HEAD~1 -- .", "deny"],
      ["Bash", "G=\"/usr/bin/env git\"; $G checkout HEAD~1 -- .", "deny"], ["Bash", "G=\"git -C ..\"; $G restore -s X -W -S -- . ':(exclude).specs'", "deny"],
      ["Bash", "A=(checkout HEAD~1 -- .); git \"${A[@]}\"", "deny"], ["Bash", "set -- checkout HEAD~1 -- .; git \"$@\"", "deny"], ["Bash", "G=(git checkout); \"${G[@]}\" HEAD~1 -- .", "deny"],
      ["Bash", "G=git; env $G checkout -- .", "deny"], ["Bash", "G=git; S=checkout; $G $S -- .", "deny"], ["Bash", "G=git; $G checkout -- src/a.ts", "deny"],
      ["Bash", "G=$(which git); $G checkout -- src/a.ts", "deny"], ["Bash", "git $SUB -- src/a.ts", "deny"],
      ["PowerShell", "$a = @('checkout','HEAD~1','--','.'); git @a", "deny"], ["PowerShell", "& (Get-Command git) checkout HEAD~1 -- .", "deny"],
      ["PowerShell", "$g = Get-Command git; & $g checkout HEAD~1 -- .", "deny"], ["PowerShell", "${function:g} = { git @args }; g checkout HEAD~1 -- .", "deny"],
      ["PowerShell", "New-Item -Path function:g -Value { git @args }; g checkout HEAD~1 -- .", "deny"], ["PowerShell", "Set-Item alias:g git; g checkout HEAD~1 -- .", "deny"],
      ["Bash", "G=git; $G status .", "allow"], ["Bash", "G=\"git log\"; $G -- .", "allow"], ["Bash", "restore -rf dump .", "allow"], ["PowerShell", "$g = 'echo'; & $g checkout HEAD~1 -- .", "allow"],
      // (the mutation pass) an unseen value built on (`Y=$X`), kept text before the mark (`D=app$(true)` as -C), a ( … ) value
      ["Bash", "X=src$(echo /..); Y=$X; git checkout HEAD~1 -- $Y", "deny"], ["Bash", "D=app$(true); git -C $D checkout -- src/a.ts", "deny"],
      ["PowerShell", "$g = (Get-Command git); & $g checkout HEAD~1 -- .", "deny"], ["Bash", "X=src; Y=$X; git checkout HEAD~1 -- $Y", "allow"],
      // a PowerShell assignment RUNS its right side (the namesake of "an assignment runs no variable": every tree let these through)
      ["PowerShell", "$out = git checkout HEAD~1 -- .", "deny"], ["PowerShell", "$null = git restore -s HEAD~1 -W -S -- .", "deny"],
      ["PowerShell", "$x=git checkout HEAD~1 -- .", "deny"], ["PowerShell", "$s = git status --short; $s", "allow"], ["PowerShell", "$l = git log --oneline -1; $l", "allow"],
    ];
    const wrong = [];
    for (const [tool, command, want, cwd] of rows) for (const win of [false, true]) {
      const d = g(tool, command, cwd, win);
      const ok2 = want === "allow" ? d === "allow" : want === "ask" ? /^ask:/.test(d) : /^deny:/.test(d) && /guard-down/.test(d);
      if (!ok2) wrong.push(tool + " win=" + win + " " + command.slice(0, 120) + (cwd ? " @" + cwd : "") + " → " + d);
    }
    // FX2: the redo's -C is the project's text as THIS platform reads it — Windows folds the case and both separators, Git Bash's `/c/…`
    // is `C:/…` in Bash only (PowerShell hands git `/c/…` as written: another folder); a POSIX reading folds nothing
    const LOW = REDO.split(P).join(P.toLowerCase()), SLASH = REDO.split(P).join(P.split("/").join(BS)), GB = REDO.split(P).join("/c/Users/fixture-user/proj");
    const byWin = { lowWin: g("Bash", LOW, null, true), lowPosix: g("Bash", LOW, null, false), slashWin: g("Bash", SLASH, null, true), gbBash: g("Bash", GB, null, true),
      gbPs: g("PowerShell", GB.split("\"").join("'"), null, true), gbPosix: g("Bash", GB, null, false),
      // (a project whose path holds what the shell expands — `$j`, a glob: the -C text git receives is another; never honoured)
      dollar: g("Bash", REDO.split(P).join("C:/Users/fixture-user/pro$j"), "C:/Users/fixture-user/pro$j", true, "C:/Users/fixture-user/pro$j"),
      glob: g("Bash", REDO.split(P).join("C:/Users/fixture-user/p*"), "C:/Users/fixture-user/p*", true, "C:/Users/fixture-user/p*") };
    all("FX2: the redo's -C folder compared as this platform reads the project's path — Windows folds case and separators (allowed), Git Bash's /c/ is C:/ in Bash only; a POSIX reading and PowerShell's /c/ are another folder (refused) (got " + js(byWin) + ")", {
      win: byWin.lowWin === "allow" && byWin.slashWin === "allow" && byWin.gbBash === "allow",
      other: [byWin.lowPosix, byWin.gbPs, byWin.gbPosix, byWin.dollar, byWin.glob].every((d) => /^deny:/.test(d)),
    });
    // R1G-11: the reason says git reads its paths from a file (no "program the guard doesn't know")
    const why = (lang) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "git restore -s X -W --pathspec-from-file=p.txt" }, cwd: P }, "ask",
      { meta: {}, lang, win: false, project: P }).reason || "";
    const reasons = { en: why("en"), pt: why("pt"), es: why("es") };
    all("FX1 R1G-1..11 + FX2 (review 2): uncertain ⇒ covering — an exclude counts in the redo's own command only (FX2: alone, word for word, its -C the project's); an uncertain folder, a backslash read both ways, a climbing word anywhere, a variable / substitution / `~` / splat, a value the reader cannot read (FX2: a substitution's, an array's, a loop's, a command's output), git by any path, through Start-Process, a variable, a function or an alias (FX2: a launcher in a value, an array, `$@` / a splat as the subcommand, `& (Get-Command git)`, PowerShell's providers), a word past the brace bound (every shell writer's too), checkout-index, an alias subcommand, a PowerShell ( … ) argument or list variable, a work tree, --git-dir, a bare clean whatever -e says — each a guard-down at deny (win false and true); their twins and the redo allowed; --pathspec-from-file asks with its own reason (wrong: " +
      js(wrong.slice(0, 30)) + ", " + wrong.length + " in all; reasons " + js(reasons) + ")", {
      rows: wrong.length === 0,
      reason: /reads from a file/.test(reasons.en) && !/doesn't know/.test(reasons.en) && /lê de um ficheiro/.test(reasons.pt) && /lee de un fichero/.test(reasons.es),
    });
    // R1G-9 — FX2, the owner's ruling (review 2's R2G-1: git run from "another repository" may have the project as its work tree —
    // core.worktree in the folder's repository, one above it — and `-- .` is then the whole project): a restore in another repository or
    // worktree reads as from the project's folder again (R1's reading), every shape below is a guard-down at deny — the explicit user
    // action is the way out (the refusal tells the user to make the change themselves: `!` in Claude Code)
    const W = path.join(tmp, "fx1-r1g9");
    const wp = path.join(W, "proj"), wl = path.join(W, "lib"), wt = path.join(W, "wt");
    for (const d of [path.join(wp, ".specs"), path.join(wp, "src"), wl, path.join(wt, ".specs")]) fs.mkdirSync(d, { recursive: true });
    let linked = false;
    try { fs.symlinkSync(wp, path.join(W, "alias"), WIN ? "junction" : "dir"); linked = true; } catch { linked = false; }
    // (a link to the folder ABOVE the project: it holds no .specs/ of its own — only its real path says it is at the project's parent)
    let upLinked = false;
    try { fs.symlinkSync(W, path.join(W, "up"), WIN ? "junction" : "dir"); upLinked = true; } catch { upLinked = false; }
    const fwd = (p) => p.split(path.sep).join("/");
    const r9 = (command, cwd) => g("Bash", command, fwd(cwd || wp), WIN, fwd(wp));
    const R9 = {
      lib: r9("git -C ../lib checkout -- ."), cd: r9("cd ../lib && git restore ."), clean: r9("git -C ../lib clean -fd"),
      // (a TRACKED cd may run in a subshell, a substitution, a function body, a nested script — the shell stays where it was)
      sub: r9("$(cd ../lib); git checkout HEAD~1 -- ."), sh: r9("(cd ../lib); git checkout HEAD~1 -- ."), fn: r9("f(){ cd ../lib; }; git checkout HEAD~1 -- ."),
      nested: r9("bash -c \"cd ../lib\"; git checkout HEAD~1 -- ."), tree: r9("git --work-tree=../lib checkout -- ."), abs: r9("git -C \"" + fwd(wl) + "\" checkout -- '*.json'"),
      wt: r9("git -C ../wt checkout -- ."), missing: r9("git -C ../missing checkout -- ."), alias: linked ? r9("git -C ../alias checkout -- .") : "skip", up: upLinked ? r9("git -C ../up checkout -- .") : "skip",
      ran: r9("mkdir -p x && git -C ../lib checkout -- ."), climb: r9("git -C ../lib checkout -- ../proj"), top: r9("git -C ../lib checkout -- ':/'"),
    };
    const note9 = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "git -C ../lib checkout -- ." }, cwd: fwd(wp) }, "deny",
      { meta: {}, lang: "en", win: WIN, project: fwd(wp) }).userNote || "";
    all("FX1 R1G-9 + FX2 (R2G-1): git run in another repository or worktree reads as from the project's folder — `git -C ../lib checkout -- .`, a clean and a glob there, a cd to it, a work tree, a worktree holding .specs/, a folder that isn't there, a link to the project" + (linked ? "" : " (no links here: skipped)") + ", a command run before it, a climb back and the repository's top are all guard-downs at deny; the user's note says to make the change themselves (got " +
      js({ R9, note9 }) + ")", {
      refused: [R9.lib, R9.clean, R9.abs, R9.wt, R9.missing, R9.ran, R9.climb, R9.top, R9.cd, R9.sub, R9.sh, R9.fn, R9.nested, R9.tree].every((d) => /^deny:/.test(d)) && (!linked || /^deny:/.test(R9.alias)) && (!upLinked || /^deny:/.test(R9.up)),
      userAction: /Make that change yourself/.test(note9),
    });
    // R1G-5: through the hook, a session at a monorepo's root (no .specs/ there) and the project in app/ at deny: git -C app is the project's
    const mono = path.join(tmp, "fx1-mono");
    fs.mkdirSync(mono, { recursive: true });
    const app = path.join(mono, "app");
    fs.mkdirSync(app, { recursive: true });
    S.initProject(app, ["core"], "en", { approvalGuard: "deny" });
    const hk5 = (command) => decisionOf(hookOut("approval-hook", pre(mono, "Bash", { command }), { CLAUDE_PROJECT_DIR: mono }));
    const H5 = { dot: hk5("git -C app checkout HEAD~1 -- ."), named: hk5("git -C app checkout HEAD~1 -- .specs/roadmap.json"), tree: hk5("git --work-tree=app checkout HEAD~1 -- ."),
      env: hk5("GIT_WORK_TREE=app git checkout HEAD~1 -- ."), file: hk5("git -C app checkout HEAD~1 -- src/a.ts"),
      // (decoys: 10 folders named first leave app/ read — refused; 17 push it past the candidates' bounds — unread, so the hook asks)
      few: hk5(Array.from({ length: 10 }, (_, i) => "cat p" + i + "/.specs/x").join("; ") + "; git -C app checkout HEAD~1 -- ."),
      // (13 decoys: past the 12 the call names; a named code file under -C — the read ones allow it, the unread one may be at deny)
      past12: hk5(Array.from({ length: 13 }, (_, i) => "cat p" + i + "/.specs/x").join("; ") + "; git -C app checkout HEAD~1 -- a.ts"),
      same: hk5(Array.from({ length: 20 }, () => "git -C app status").join("; ") + "; git -C app checkout HEAD~1 -- ."),
      sameFile: hk5("cat app/.specs/README.md; " + Array.from({ length: 20 }, () => "git -C app status").join("; ") + "; git -C app checkout HEAD~1 -- a.ts"),
      many: hk5(Array.from({ length: 17 }, (_, i) => "cat p" + i + "/.specs/x").join("; ") + "; git -C app checkout HEAD~1 -- .") };
    all("FX1 R1G-5: the approval hook reads git's -C / --work-tree / GIT_WORK_TREE folder as a cd target — from a monorepo's root, `git -C app checkout <old> -- .` and C2's own command under -C are refused for the project in app/ at deny (after 10 decoy folders too; past the candidates' bounds the hook asks); a named code file stays silent (got " +
      js(H5) + ")", { refused: H5.dot === "deny" && H5.named === "deny" && H5.tree === "deny" && H5.env === "deny" && H5.few === "deny" && H5.same === "deny", bound: H5.many === "ask" && H5.past12 === "ask", file: H5.file === "silent" && H5.sameFile === "silent" });
    // FX2 (R2G-2 / R2G-7 / R2G-8): past EVERY bound of the hook's reading, and on a folder it cannot read, the hook asks — never drops a
    // folder the call names in silence: 16 spellings of one .specs folder before C2's own file, a 66 KB command naming it past the read,
    // a cd / -C value held in a variable, a substitution or a PowerShell ( … ); 16 spellings of one -C folder, 17 cd targets (each bound's
    // own flag — R2G-8's N15 / N16); a long command whose tail names nothing of the guard's stays silent
    const spell = (n, f) => Array.from({ length: n }, (_, i) => f("src" + "/.".repeat(i))).join("; ");
    const H6 = {
      specsSpell: hk5(spell(16, (s) => "cat " + s + "/.specs/x") + "; git checkout HEAD~1 -- app/.specs/roadmap.json"),
      long: hk5("echo " + "a".repeat(66 * 1024) + "; git checkout HEAD~1 -- app/.specs/roadmap.json"),
      longQuiet: hk5("echo dev-spec " + "a".repeat(66 * 1024) + "; echo done"),
      cdVar: hk5("cd $D && git checkout HEAD~1 -- ."), cVar: hk5("D=app; git -C $D checkout HEAD~1 -- ."), cSub: hk5("git -C \"$(echo app)\" checkout HEAD~1 -- ."),
      cParen: decisionOf(hookOut("approval-hook", pre(mono, "PowerShell", { command: "git -C (Join-Path . app) checkout HEAD~1 -- ." }), { CLAUDE_PROJECT_DIR: mono })),
      cSpell: hk5(spell(16, (s) => "git -C " + s + " status") + "; git -C app checkout HEAD~1 -- ."),
      cdMany: hk5(Array.from({ length: 16 }, () => "cd .").join("; ") + "; cd app && git checkout HEAD~1 -- ."),
      cdFew: hk5(Array.from({ length: 15 }, () => "cd .").join("; ") + "; cd app && git checkout HEAD~1 -- a.ts"),
      // (an unreadable folder lets the ENGINE judge — it reads that folder as uncertain — never a blind ask: a branch made there, a
      // listing of .specs/, stay silent)
      cdVarQuiet: hk5("cd \"$WT\" && git checkout -b feat/x"), cdVarList: hk5("cd \"$C\" && ls .specs/roadmap.json"),
      // (1.45 review 3, R3G-4) the unread tail past 64 KB is read with the hook's own pre-check — its backtick writer test too
      // (gitTickWrite: approvalPlain drops backticks, so approvalMayBe alone let `git -C app checkout HEAD~1 -- \`pwd\`` through)
      longTick: hk5("echo " + "a".repeat(66 * 1024) + "; git -C app checkout main -- `pwd`"),
      longTickCd: hk5("echo " + "a".repeat(66 * 1024) + "; cd app && git checkout main -- `pwd`"),
    };
    const HUX = require("../hooks/hook-utils.js"), AHX = require("../hooks/approval-hook.js");
    all("FX2 (R2G-2 / R2G-7 / R2G-8): from a monorepo's root, the approval hook asks past each bound of its reading — 16 spellings of one .specs folder, 64 KB (review 3, R3G-4: a backtick git writer in the tail too — ONE predicate, the hook's own pre-check), 16 -C folders, 16 cd targets — and on a cd / -C folder it cannot read (a variable, a substitution, a PowerShell ( … )); a long command naming nothing of the guard's and 15 cd targets before a named code file stay silent (got " +
      js(H6) + ")", {
      asks: [H6.specsSpell, H6.long, H6.cdVar, H6.cVar, H6.cSub, H6.cParen, H6.cSpell, H6.cdMany].every((d) => d === "ask"),
      quiet: H6.longQuiet === "silent" && H6.cdFew === "silent" && H6.cdVarQuiet === "silent" && H6.cdVarList === "silent",
      tailTick: H6.longTick === "ask" && H6.longTickCd === "ask",
      onePredicate: typeof HUX.candidate === "function" && AHX.candidate === HUX.candidate,
    });
    // the PRE-FILTER property (ruling item 3): over every guard-test literal and the review's shapes, the hook's pre-filter drops c ⇒ the
    // engine finds no guard-down in c (read with a leading `# .specs` comment line: the pre-filter then passes, the shell runs the same)
    const candidate = require("../hooks/approval-hook.js").candidate; // (FX2: the hook's own pre-check — a copy here missed its backtick test)
    const lits = new Set(rows.map((r) => r[1]));
    for (const f of fs.readdirSync(__dirname + "/tests").filter((n) => /^10-guards/.test(n))) {
      for (const m of fs.readFileSync(path.join(__dirname, "tests", f), "utf8").matchAll(/"((?:[^"\\\n]|\\.){4,400})"/g)) { let s; try { s = JSON.parse('"' + m[1] + '"'); } catch { continue; } if (/\s/.test(s)) lits.add(s); }
    }
    let dropped = 0;
    const leak = [];
    // (the platform's reading: the hook's pre-filter reads an 8.3 name on win32 only — the engine's with opts.win too; 1.51: on win32 the
    // posix reading as well, the pre-filter told which)
    for (const c of lits) for (const tool of ["Bash", "PowerShell"]) for (const win of WIN ? [true, false] : [false]) {
      if (candidate(c, win)) continue;
      dropped++;
      const down = (command, more) => (S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd: P }, "deny", { meta: {}, lang: "en", win, project: P, ...more }).actions || []).some((a) => a.kind === "guard-down");
      // (1.52: a folder taken whole has a pre-filter of its own — 1.53: and what its reading refuses, so woken, is no leak: a name put
      // together from a variable, which no word of the command shows)
      const whole = HUX.wholeCandidate(c);
      if (whole ? down("# .specs\n" + c, { whole: false }) && !down(c, {}) : down(c, {}) || down("# .specs\n" + c, { whole: false })) leak.push(tool + " win=" + win + " " + c.slice(0, 100));
    }
    const narrow = ["git add .", "git status .", "git diff -- .", "git -C src status .", "git log --oneline ../x", "git clone https://example.com/r.git .",
      "mv repo.git ../backup", "$o.git = (& git --version)", "$legit = $true", "git checkout -- src/a.ts", "git commit -m \"$msg\"", "git stash list",
      "$v = git --version", "$branch = git branch --show-current"]; // (FX2: a PowerShell assignment runs no variable)
    const wide = narrow.filter((c) => candidate(c));
    // (and it stays narrow: everyday git commands — no writer, a builtin reader, a variable or a repository's name ending .git — never
    // reach the engine, so they read no file in the hook)
    all("FX1 the pre-filter property: over " + lits.size + " guard-test literals and the review's shapes (Bash, PowerShell, this platform's reading), every command the pre-filter drops (" + dropped + ") is one the engine finds no guard-down in, and everyday git commands stay dropped (leaks: " + js(leak.slice(0, 20)) + "; let through: " + js(wide) + ")", {
      leaks: leak.length === 0, read: dropped > 1000,
      narrow: wide.length === 0,
    });
    // 1.49 — the pre-filter reads a command's backslashes as separators too (probe.js approvalCommandMayBe): taken out, they join two words. An
    // 8.3 alias of a guarded name reaches the engine wherever it stands — every alias the rule reads × its place × its case —, and so does a
    // cmdlet, a dot-led glob or git after a separator, or on the line after one: the answer as the hook makes it (its own pre-check, then
    // the engine). Everyday commands full of backslashes stay dropped.
    const PB = require("./lib/probe.js");
    const aliases = PB.SHORT_NAME_LONGS.flatMap((long) => {
      const s = long.replace(/^\.+/, "").toUpperCase(), dot = s.lastIndexOf("."), base = (dot < 0 ? s : s.slice(0, dot)).replace(/\./g, ""), ext = dot < 0 ? "" : s.slice(dot, dot + 4);
      return [base.slice(0, 6) + "~1" + ext, base.slice(0, 2) + "1A2B~1" + ext].filter((a) => PB.shortNameOf(a) === long);
    });
    const cut = (a, x) => a.slice(0, 2) + x + a.slice(2);
    const PLACES = { bare: (a) => a, drive: (a) => "C:" + a, folder: (a) => "C:" + BS + "w" + BS + a, relative: (a) => "sub" + BS + a, slash: (a) => "sub/" + a, quoted: (a) => "'C:" + BS + "w" + BS + a + "'",
      doubled: (a) => "C:" + BS + BS + "w" + BS + BS + a, device: (a) => BS + BS + "?" + BS + "C:" + BS + a, option: (a) => "--out=" + a, tick: (a) => "w" + BS + cut(a, "`"), caret: (a) => "w" + BS + cut(a, "^"), empty: (a) => "\"w" + BS + cut(a, "\"\"") + "\"", escaped: (a) => "w" + BS + BS + cut(a, BS), glued: (a) => "-d" + a };
    const unseen = [];
    if (WIN) for (const a of aliases) for (const [k, at] of Object.entries(PLACES)) for (const x of [a, a.toLowerCase()]) if (!candidate("some-tool " + at(x))) unseen.push(k + " " + x);
    const hookSays = (tool, c, win) => (WIN || !win) && !candidate(c) ? "silent" : S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command: c }, cwd: P }, "deny", { meta: {}, lang: "en", win: WIN || !!win, project: P }).decision;
    const pwshEnc = (c) => "powershell -enc " + Buffer.from(c, "utf16le").toString("base64");
    const SEPARATORS = [
      // an alias (1: read as Windows reads it)
      ["PowerShell", "Remove-Item C:\\w\\SPECS~1\\ROADMA~1.JSO", 1], ["PowerShell", "Set-Content sub\\SPECS~1\\alpha\\STATE~1.JSO x", 1], ["Bash", "rm \"C:\\w\\SPECS~1\\ROADMA~1.JSO\"", 1], ["Bash", "rm -rf C:\\\\w\\\\SPECS~1", 1],
      ["Bash", "cmd //c \"del C:\\w\\SPECS~1\\ROADMA~1.JSO\"", 1], ["Bash", "pwsh -c 'Remove-Item C:\\w\\SPECS~1'", 1], ...(WIN ? [["PowerShell", pwshEnc("Remove-Item C:\\w\\SPECS~1"), 1]] : []), // (decoded: read as the platform does)
      // a cmdlet, a dot-led glob, git after a separator; the line after one
      ["PowerShell", "Microsoft.PowerShell.Management\\Remove-Item * -Recurse"], ["PowerShell", "Rename-Item C:\\w\\.s* gone"], ["PowerShell", pwshEnc("Rename-Item C:\\w\\.s* gone")], ["PowerShell", ".\\git checkout main -- ."],
      ["PowerShell", "cd C:\\w\\\nRemove-Item * -Recurse"], ["Bash", "D=`date`\nrm -rf {.,}specs"], ["Bash", "echo x^\nrm -rf {.,}specs"],
    ];
    const silent = SEPARATORS.filter(([tool, c, win]) => !["deny", "ask"].includes(hookSays(tool, c, win)));
    const everyday = ["Get-ChildItem C:\\w\\src\\*.ts", "Get-Content C:\\w\\src\\new.txt", "cd C:\\w\\src; node build.js", "type notes\\todo.txt", "rg '\\bnew\\w*' src", "$p = 'C:\\w\\src\\'\nGet-ChildItem $p\\*.ts", "[Array]::Copy($a, $i * 512, $b, 0, 512)", "echo `date` src/*"];
    const widened = everyday.filter((c) => candidate(c));
    all("1.49 the pre-filter reads what a backslash separates: " + aliases.length + " short names × " + Object.keys(PLACES).length + " places × 2 cases reach the engine on Windows (unseen: " + js(unseen.slice(0, 12)) + " of " + unseen.length + "), " +
      SEPARATORS.length + " commands whose plain text joins a word to the one before it are not let by in silence (silent: " + silent.length + " " + js(silent) + "), everyday commands stay dropped (let through: " + js(widened) + ")", {
      aliases: aliases.length === 2 * PB.SHORT_NAME_LONGS.length && unseen.length === 0, separators: silent.length === 0, narrow: widened.length === 0,
    });
    // 1.51 PRE — the pre-filter wakes a file operation whose names may be none of the command's words, on both platforms' readings: an @
    // before cmd.exe's command, a script glued to its /c, a blank only cmd.exe and PowerShell split words at (U+0085, U+180E), find's own
    // delete and -exec, a pipe into a remover, a remover's own filter, a remover glued to a brace or a sign. Everyday commands stay dropped.
    const NEL = String.fromCharCode(0x85), MVS = String.fromCharCode(0x180e);
    const woken = ["cmd /c \"@del /s /q *.json\"", "cmd /c @del /s /q *.json", "cmd //c \"@del /s /q *.json\"", "cmd /c\"@del /s /q *.json\"", "cmd /c\"del /s /q *.json\"", "cmd /cdel x" + BS + "*.json",
      "gci -r -fi pay |" + NEL + "ri -r", "cmd /c \"del" + NEL + "/s" + NEL + "/q" + NEL + "*.json\"", "cmd /c \"del" + MVS + "/s" + MVS + "/q" + MVS + "*.json\"", "cmd /c \"@del" + MVS + "/s /q *.json\"",
      "find . -type f -delete", "find . -type f -exec rm -f {} +", "gci | ri -r", "Remove-Item packages -Recurse -Include pay", "if ($true) {Remove-Item * -Recurse}", "$o=Remove-Item * -Recurse"];
    const unwoken = woken.flatMap((c) => [true, false].filter((win) => !candidate(c, win)).map((win) => (win ? "" : "(posix) ") + c.slice(0, 60)));
    const stillDropped = ["ls | tee x.txt", "cmd /c\"dir /b\"", "for i in {1..3}; do echo $i; done", "bash <<EOF\necho hi\nEOF", "gci src -Filter *.ts", "Get-Content a.txt | Select-String x",
      "echo a" + NEL + "b", "cmd /c \"dir" + MVS + "/b\"", "cmd /c\"del /q\" a.txt b.txt", "cmd /cdel a.txt", "$o=Remove-Item a.txt"].filter((c) => [true, false].some((win) => candidate(c, win)));
    // (the reading named is the one read: an 8.3 alias wakes Windows' reading alone, as a word or wherever it stands)
    const byReading = ["some-tool --out=SPECS~1", "some-tool C:" + BS + "w" + BS + "SPECS~1"].map((c) => [candidate(c, true), candidate(c, false)]);
    all("1.51 PRE: the pre-filter wakes a file operation whose names may be none of the command's words, on both platforms' readings (unwoken: " + js(unwoken) + "), everyday commands stay dropped (let through: " + js(stillDropped) + "), each reading its own (" + js(byReading) + ")", {
      woken: unwoken.length === 0, narrow: stillDropped.length === 0, "the reading named": js(byReading) === js([[true, false], [true, false]]),
    });
    // (review 1, R1-PRE-05 / 06) …and wakes a remover anywhere in a command a pipe feeds (behind a wrapper, a group, a folder, `|&`, .exe),
    // an in-place writer there (any switch group holding its in-place letter), a remover named with its module, cmd.exe's switches glued
    // before its /c. [pin] everyday pipes and a glued switch on a listing stay dropped
    const woken1 = ["find . -regex '.+json' | sudo xargs rm -f", "find . -regex '.+json' | (xargs rm -f)", "find . -regex '.+json' |& xargs rm -f", "find . -regex '.+json' | /usr/bin/xargs rm -f",
      "find . -regex '.+json' | xargs rm.exe -f", "find . -regex '.+json' | xargs sed -i s/x/y/", "find . -regex '.+json' | xargs perl -pi -e s/x/y/", "find . -type f | xargs sed -i s/a/b/",
      "Get-ChildItem -Recurse -Include alpha | Microsoft.PowerShell.Management" + BS + "Remove-Item -Recurse -Force", "Microsoft.PowerShell.Management" + BS + "Remove-Item src -Recurse -Include alpha",
      "cmd /d/c\"del /s /q *.json\"", "cmd /d/cdel /s /q *.json"];
    const unwoken1 = woken1.flatMap((c) => [true, false].filter((win) => !candidate(c, win)).map((win) => (win ? "" : "(posix) ") + c.slice(0, 60)));
    const dropped1 = ["ls | sed s/a/b/", "git log | sed -n 1p", "cat a.txt | perl -ne print", "echo x | sed -e s/i/j/", "ls | sed 's/-i//'", "cmd /q/c dir /b"].filter((c) => [true, false].some((win) => candidate(c, win)));
    all("1.51 review 1: the pre-filter wakes a remover or an in-place writer a pipe feeds, a remover named with its module, switches glued before cmd.exe's /c (unwoken: " + js(unwoken1) + "); [pin] everyday pipes stay dropped (let through: " + js(dropped1) + ")", {
      woken: unwoken1.length === 0, narrow: dropped1.length === 0,
    });
    // (review 2, R2-PRE-05) …and a writer xargs or parallel hands the paths a pipe brings (tee, cp, install, scp — whatever stands
    // before xargs), and a program a Bash ANSI-C quote spells with its escapes (hex, octal, Unicode), decoded as the engine's lexer
    // decodes it. [pin] everyday xargs, a writer a pipe feeds directly and ANSI-C words that name no file operation stay dropped
    const woken2 = ["find . -type f | xargs tee", "find . -type f | xargs cp", "find . -type f | xargs install", "find . -type f | xargs scp", "find . -type f | parallel tee",
      "find . -type f | sudo xargs tee", "find . -type f | env EDITOR=sed xargs tee", "find . -type f | xargs $'" + BS + "x63p'", "find . -name '*.json' | xargs $'" + BS + "x72m'",
      "ls -A | xargs $'" + BS + "x72m' -rf", "find . | xargs $'r" + BS + "x6d' -rf", "find . | xargs $'" + BS + "162m' -rf", "find . | xargs $'" + BS + "u0072m' -rf"];
    const unwoken2 = woken2.flatMap((c) => [true, false].filter((win) => !candidate(c, win)).map((win) => (win ? "" : "(posix) ") + c.slice(0, 60)));
    const dropped2 = ["ls | xargs echo", "git ls-files | xargs wc -l", "find src -name '*.ts' | xargs grep -l TODO", "ls | xargs -n1 basename", "find src -type f | xargs cat", "ls | tee x.txt",
      "echo $'a" + BS + "tb'", "printf $'x" + BS + "n'", "echo $'" + BS + "x72m'"].filter((c) => [true, false].some((win) => candidate(c, win)));
    all("1.51 review 2: the pre-filter wakes a writer xargs hands the paths a pipe brings, a program an ANSI-C quote spells with its escapes (unwoken: " + js(unwoken2) + "); [pin] everyday xargs and ANSI-C words stay dropped (let through: " + js(dropped2) + ")", {
      woken: unwoken2.length === 0, narrow: dropped2.length === 0,
    });
    // (review 3, R3-PRE-01) …and the same when the pipe ends a line and the pipeline goes on on the next one — behind blanks, a comment,
    // a backslash, a CRLF, a blank or comment line —: the hook refuses each at deny (it let them all by: the pre-filter stopped at the
    // line end). [pin] everyday pipes over two lines stay dropped
    const woken3 = ["find . -name '*.json' |\nxargs sed -i 's/a/b/'", "find . -name '*.json' |\r\n  xargs sed -i 's/a/b/'", "find . -type f |\n\n  xargs tee",
      "find . -type f | # each file\n  xargs perl -pi -e 's/a/b/'", "find . -name '*.json' | " + BS + "\n  sudo xargs sed -i 's/a/b/'", "ls -A |\n  sudo xargs rm -rf",
      "find . |\n  /usr/bin/xargs rm -rf", "find . |\n  ( xargs rm -rf )", "find . -type f |\n  # then\n  env X=1 xargs truncate -s 0", "find . -type f |&\n  xargs sed -i 's/a/b/'"];
    const unwoken3 = woken3.flatMap((c) => [true, false].filter((win) => !candidate(c, win)).map((win) => (win ? "" : "(posix) ") + c.slice(0, 60)));
    const let3 = woken3.filter((c) => hookSays("Bash", c) !== "deny");
    const dropped3 = ["git log --oneline |\n  head -5", "ls |\n  xargs echo", "cat a.txt |\n  sed s/a/b/", "find src -name '*.ts' |\n  xargs grep -l TODO", "npm ls |\n  # filter\n  grep react"]
      .filter((c) => [true, false].some((win) => candidate(c, win)));
    all("1.51 review 3: the pre-filter wakes a pipe into a remover or a writer when the pipe ends a line (unwoken: " + js(unwoken3) + "), and the hook refuses each (let by: " + js(let3) + "); [pin] everyday two-line pipes stay dropped (let through: " + js(dropped3) + ")", {
      woken: unwoken3.length === 0, refused: let3.length === 0, narrow: dropped3.length === 0,
    });
    // …and a nested script only that wider reading takes leaves nothing behind (review 1): its cd, popd and variables, and the file-system
    // reads it makes, changed how the rest of the command was read — a guarded file's removal after it went silent
    const after = ["grep -n \"a\\.[jt]s\" f", "git show HEAD~1"].flatMap((w) => [
      ["Bash", "cd .specs/alpha; bash -c 'cd out; " + w + "'; rm .state.json"], ["Bash", "cd .specs; docker exec app sh -c 'popd; " + w + "'; rm roadmap.json"], ["Bash", "cd .specs; sh -c 'eval \"$X\"; cd \"$X\"; " + w + "'; rm roadmap.json"],
      ["Bash", "cd .specs; bash <<< 'cd out; " + w + "'; rm roadmap.json"], ["Bash", "D=.specs; sh -c 'D=out; " + w + "'; rm $D/roadmap.json"],
      ["Bash", "X=$(echo .); sh -c 'X=src; " + w + "'; git checkout main -- $X"], ["Bash", "X=src; read X < f; sh -c 'X=src; " + w + "'; git checkout main -- $X"], ["Bash", "G=(git checkout main); sh -c 'G=(echo); " + w + "'; \"${G[@]}\" -- ."], ["Bash", "sh -c 'cd out; " + w + "'; cmd //c \"del /s /q roadmap.json\""], ["PowerShell", "cd .specs; powershell -c 'cd out; " + w + "'; Remove-Item roadmap.json"],
      ["PowerShell", "$d = '.specs'; powershell -c '$d = \"out\"; " + w + "'; Remove-Item $d\\roadmap.json"],
    ]).flatMap(([t, c]) => [[t, c], [t, c, 1]]).filter(([t, c, win]) => hookSays(t, c, win) !== "deny");
    // (a script its own text names is read as ever: what it sets — eval, iex, a shell — stays for the rest)
    const stays = [["Bash", "eval 'cd .specs; ls'; rm roadmap.json"], ["Bash", "source <(echo 'cd .specs'); rm roadmap.json"], ["PowerShell", "iex 'cd .specs'; Remove-Item roadmap.json"], ["Bash", "eval 'D=.specs; ls'; rm $D/roadmap.json"]].filter(([t, c]) => hookSays(t, c) !== "deny");
    // (no file-system read in such a script: a folder that never answers would hold up what the text after it refuses — review 2)
    const real = fs.realpathSync.native, asked = [];
    fs.realpathSync.native = (...a) => { asked.push(String(a[0])); return real(...a); };
    let late; try { late = ["bash -c 'cat lnk\\\\SPECS~1/x'; rm .specs/roadmap.json", "cmd //c 'del lnk\\BASELI~1.TMP'; rm .specs/roadmap.json"].map((c) => hookSays("Bash", c, true)); } finally { fs.realpathSync.native = real; }
    // (the file-system reads: forty short names in a nested script, then one only the file system can tell)
    let reads = "deny", linkMade = true;
    const p8 = project("g149-nested", "en", { approvalGuard: "deny" }, []);
    try { fs.symlinkSync(path.join(p8, ".specs"), path.join(p8, "e~1x"), WIN ? "junction" : "dir"); } catch { linkMade = false; }
    if (linkMade) reads = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "cmd //c \"" + Array.from({ length: 40 }, (_, i) => "copy a C:\\x\\E~" + (i % 9 + 1)).join(" & ") + "\"; rm e~1x/roadmap.json" }, cwd: p8 }, "deny", { meta: {}, lang: "en", win: true, project: p8 }).decision;
    // (what a script's copy of the state costs is counted: thousands of variables beside hundreds of such scripts are too long to read)
    const dear = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: Array.from({ length: 4000 }, (_, i) => "v" + i.toString(36) + "=1").join(";") + ";" + "sh -c 'grep a\\.[y]';".repeat(1500) }, cwd: P }, "deny", { meta: {}, lang: "en", win: true, project: P });
    all("1.49 review 1: a nested script only the wider pre-check takes leaves nothing behind — the command around it is read as before (not refused: " + js(after) + js(stays) + "; the file-system reads: " + reads + " " + js([late, asked]) + "; the copies: " + js((dear.actions || []).map((a) => [a.why, a.expanded])) + ")", {
      state: after.length === 0, "a script read before": stays.length === 0, reads: reads === "deny", "no read in it": js(late) === js(["deny", "deny"]) && asked.length === 0, "the copies are counted": dear.decision === "deny" && (dear.actions || []).some((a) => a.why === "too-long" && a.expanded === "total"),
    });
  }

  // 1.45 LOOP (T-L1g) — the redo from BASE's commands, as subagent-execution.md §7 writes them (read from the reference, so a prose
  // change the guard would refuse fails here), are no guard-down at deny: a PIN — the redo relies on that reading; a later guard change
  // that reads one of them as a write must decide here. Bash and PowerShell quoting, from the project folder and from src/ (the
  // project folder is in each command: the shell's own folder never matters). The report moved aside (`.execution/`) too. The twins:
  // the design's `":/"` form reaches `.specs/` from src/ and is denied; the user's own `! git restore … -- .specs/<feature>/tests`
  // line is a guard-down when the agent runs it.
  {
    const SUBX = fs.readFileSync(path.join(__dirname, "..", "skills", "dev-spec-driven", "references", "subagent-execution.md"), "utf8").replace(/\r\n/g, "\n");
    const bullet = (SUBX.replace(/\s+/g, " ").match(/- \*\*Round 3 — redo from BASE, when round 2 failed too\*\*(.*?)- \*\*Rounds 4–5:\*\*/) || [])[1] || "";
    const P = "C:/Users/fixture-user/My Project", SRC = P + "/src";
    const fill = (c) => c.split("<the project folder>").join(P).split("<P>").join(P).split("<BASE>").join("a1b2c3d").split("BASE").join("a1b2c3d")
      .split("<feature>").join("alpha").split("task N").join("task 3");
    const cmds = [...bullet.matchAll(/`(git -C "<[^`]*)`/g)].map((m) => fill(m[1]));
    const exec = P + "/.specs/alpha/.execution/";
    const moves = [["Bash", "mv \"" + exec + "task-3-report.md\" \"" + exec + "task-3-attempt-1-report.md\""],
      ["PowerShell", "Move-Item '" + exec + "task-3-report.md' '" + exec + "task-3-attempt-1-report.md'"]];
    const decide = (tool, command, cwd) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd }, "deny",
      { meta: {}, lang: "en", project: P }).decision;
    const wrong = [];
    for (const cwd of [P, SRC]) {
      for (const c of cmds) for (const [tool, text] of [["Bash", c], ["PowerShell", c.split("\"").join("'")]]) { const d = decide(tool, text, cwd); if (d !== "allow") wrong.push(tool + " @" + cwd + ": " + text + " → " + d); }
      for (const [tool, text] of moves) { const d = decide(tool, text, cwd); if (d !== "allow") wrong.push(tool + " @" + cwd + ": " + text + " → " + d); }
    }
    const top = decide("Bash", "git restore --source=a1b2c3d --staged --worktree -- \":/\" \":(exclude).specs\"", SRC);
    const userLine = (bullet.match(/`! (git restore [^`]*)`/) || [])[1] || "";
    const userByAgent = decide("Bash", fill(userLine), P);
    // (1.45 review 3, R3G-1) the reference says the restore runs ALONE — its own tool call, nothing before or after it — and that the
    // guard refuses any other form: true both ways (gitRedoExact). The printed restore chained with the printed commit, piped,
    // redirected, after a cd, or assigned in PowerShell is a guard-down at deny.
    const restore = cmds.find((c) => / restore --source=/.test(c)) || "", commitCmd = cmds.find((c) => / commit -m /.test(c)) || "";
    const twins = [["Bash", restore + " && " + commitCmd], ["Bash", restore + "; " + commitCmd], ["Bash", restore + " 2>&1"], ["Bash", restore + " 2>&1 | tail -3"],
      ["Bash", "cd \"" + P + "\" && " + restore], ["PowerShell", restore.split("\"").join("'") + "; " + commitCmd.split("\"").join("'")], ["PowerShell", "$null = " + restore.split("\"").join("'")]];
    const chained = twins.map(([tool, text]) => tool + ": " + decide(tool, text, P));
    const aloneSaid = bullet.includes("— run it ALONE, as its own tool call, exactly as written: nothing before or after it");
    all("1.45 LOOP (T-L1g): the redo from BASE's commands as the reference writes them (" + cmds.length + " git lines, the report's move) are allowed at deny — Bash and PowerShell quoting, from the project folder and from src/ — while the design's `\":/\"` restore from src/ and the user's own tests-folder restore run by the agent are refused; the restore runs alone, as the reference says (review 3, R3G-1: chained with the commit, piped, redirected, after a cd or assigned — refused) (got " +
      js({ wrong, top, userByAgent, chained, cmds: cmds.map((c) => c.slice(0, 60)) }) + ")", {
      extracted: cmds.length === 7 && cmds.some((c) => /^git -C "[^"]+" restore --source=a1b2c3d --staged --worktree -- \. ":\(exclude\)\.specs"$/.test(c)),
      allowed: wrong.length === 0,
      aloneOnly: aloneSaid && !!restore && !!commitCmd && chained.length === 7 && chained.every((d) => /: deny$/.test(d)),
      twin: top === "deny",
      userLine: /^git restore --source=<BASE> --staged --worktree -- \.specs\/<feature>\/tests$/.test(userLine) && userByAgent === "deny",
    });
  }

  // C6 — .specs/**/.execution/observed.jsonl is the harness's log of the runs it SAW: a Write / Edit of it, or a shell redirection /
  // cp / tee onto it, forges observed evidence — a guard-down. The implementer's reports beside it stay writable.
  {
    const p = project("r6-c6", "pt", { approvalGuard: "deny", evidence: "observed" }, ["Api"]);
    const log = path.join(p, ".specs", "api", ".execution", "observed.jsonl");
    const ed = (tool, fp) => S.approvalGuardDecision(pre(p, tool, { file_path: fp, content: "{}" }), "deny", { meta: {}, lang: "en" });
    const w1 = ed("Write", log), w2 = ed("Edit", path.join(p, ".specs", ".execution", "observed.jsonl")), rep = ed("Write", path.join(p, ".specs", "api", ".execution", "task-1-report.md"));
    const sh = ["echo '{\"command\":\"npm test\",\"exitCode\":0}' >> .specs/api/.execution/observed.jsonl", "cp /tmp/x.jsonl .specs/api/.execution/observed.jsonl",
      "echo x | tee -a .specs/.execution/observed.jsonl"].map((c) => dec("Bash", c));
    const reads = ["cat .specs/api/.execution/observed.jsonl", "tail -n 5 .specs/.execution/observed.jsonl"].map((c) => dec("Bash", c).decision);
    const hk = hookOut("approval-hook", pre(p, "Write", { file_path: log, content: "{}" }), { CLAUDE_PROJECT_DIR: p });
    const hkReason = (hk.json && hk.json.hookSpecificOutput && hk.json.hookSpecificOutput.permissionDecisionReason) || "";
    ok(w1.decision === "deny" && w1.actions[0].setting === "observed" && w1.actions[0].feature === "api" && w1.command === null && w2.decision === "deny" && w2.actions[0].feature == null &&
      /harness-observed run log/.test(w1.reason) && rep.decision === "allow" && sh.every((d) => d.decision === "deny" && d.actions[0].setting === "observed") &&
      js(reads) === js(["allow", "allow"]) && decisionOf(hk) === "deny" && /registo das execuções observadas/.test(hkReason),
      "1.24 r6 C6: a Write / Edit of .specs/<f>/.execution/observed.jsonl (or the project's) and a shell redirection / cp / tee onto it are guard-downs (localized: PT, no command); a task report beside it and reading the log stay allowed (got " +
      js([w1.decision, w1.actions, w2.decision, rep.decision, sh.map((d) => d.decision), reads, decisionOf(hk), hkReason.slice(0, 120)]) + ")");
  }

  // C3 + A4 — a roadmap.json / .state.json saved as UTF-16 (Windows PowerShell 5.1's Out-File / `>`): the engine decodes it, the hooks
  // read UTF-8 — the approval and edit guards read "off", the stop gate saw no activity. A BOM-less UTF-16 file (broken JSON) keeps the
  // strictest level its text names, NULs and all. The MCP server's approvalMeta decodes it too (an unchanged spec_init was refused).
  {
    const recode = (p, file, enc) => { const f = path.join(p, ".specs", file); fs.writeFileSync(f, enc(fs.readFileSync(f, "utf8"))); };
    const cmd = (p) => pre(p, "Bash", { command: "node \"" + C + "\" approve alpha classification --force" });
    const pLe = project("r6-c3-le", "en", { approvalGuard: "deny" }, ["Alpha"]);
    const pBe = project("r6-c3-be", "en", { approvalGuard: "deny" }, ["Alpha"]);
    const pNo = project("r6-c3-nobom", "en", { approvalGuard: "deny" }, ["Alpha"]);
    recode(pLe, "roadmap.json", utf16le); recode(pBe, "roadmap.json", utf16be); recode(pNo, "roadmap.json", (t) => Buffer.from(t, "utf16le"));
    const ap = [pLe, pBe, pNo].map((p) => decisionOf(hookOut("approval-hook", cmd(p), { CLAUDE_PROJECT_DIR: p })));
    const mcpHook = decisionOf(hookOut("approval-hook", pre(pLe, "mcp__plugin_dev-spec-driven_spec-driven__spec_approve", { name: "alpha", phase: "classification" }), { CLAUDE_PROJECT_DIR: pLe }));
    const eng = [S.approvalGuardLevel(pLe), S.approvalGuardLevel(pNo), E.rawApprovalGuard(Buffer.from("{\"meta\":{\"approvalGuard\":\"ask\"", "utf16le").toString("utf8"))];
    // the edit guard
    const pG = project("r6-c3-guard", "en", { guard: true }, ["Alpha"]);
    recode(pG, "roadmap.json", utf16le);
    const g = decisionOf(hookOut("guard-hook", pre(pG, "Write", { file_path: path.join(pG, "src", "a.ts"), content: "x" }), { CLAUDE_PROJECT_DIR: pG }));
    // the stop gate: a tick without evidence, recorded in a UTF-16 .state.json
    const pS = project("r6-c3-stop", "en", {}, []);
    const f = S.createFeature(pS, "Auth", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "# Tasks\n\n- [ ] 1. [US1] Login\n  - _Requirements: US-1.AC-1_\n  - _Verify: node --test tests/login.test.js_\n");
    S.completeTask(pS, "auth", 1);
    recode(pS, path.join("auth", ".state.json"), utf16le);
    const st = hookOut("stop-hook", { session_id: "s", hook_event_name: "Stop", cwd: pS, stop_hook_active: false, last_assistant_message: "All tasks done — everything verified." });
    // the MCP server: spec_init leaving evidence as it is (reported) on a UTF-16 roadmap.json at deny — no guard-down
    const pM = project("r6-c3-mcp", "en", { approvalGuard: "deny", evidence: "reported" }, []);
    recode(pM, "roadmap.json", utf16le);
    const init = payload(await rpc("tools/call", { name: "spec_init", arguments: { evidence: "reported", projectDir: pM } }));
    ok(js(ap) === js(["deny", "deny", "deny"]) && mcpHook === "deny" && js(eng) === js(["deny", "deny", "ask"]) && g === "ask" &&
      st.json && st.json.decision === "block" && /auth: #1/.test(st.json.reason) && init.ok !== false && !init.humanRequired,
      "1.24 r6 C3 / A4: a UTF-16 roadmap.json (LE / BE with a BOM, or BOM-less: the fail-closed reading sees through its NULs) keeps the approval guard (hook: CLI and MCP) and the edit guard on; a UTF-16 .state.json's tick reaches the stop gate; the MCP server's approvalMeta decodes it (an unchanged spec_init is no guard-down) (got " +
      js([ap, mcpHook, eng, g, st.stdout.slice(0, 160), init.ok, init.error]) + ")");
  }

  // C4 — the projects the approval hook reads are the ones the CLI acts on: the nearest .specs/ at or above the session's cwd (a session
  // started in a subfolder), a `cd` / Set-Location / pushd target, SPEC_PROJECT_DIR= / $env:SPEC_PROJECT_DIR= in the command; the
  // session's own network folder is read, a network path the agent names never is.
  {
    const p = project("r6-c4", "en", { approvalGuard: "deny" }, ["Alpha"]);
    const src = path.join(p, "src");
    fs.mkdirSync(path.join(src, "deep"), { recursive: true });
    const q = path.join(tmp, "r6-c4-session");
    fs.mkdirSync(q, { recursive: true });
    const A = "node \"" + C + "\" approve alpha tasks";
    const sub = decisionOf(hookOut("approval-hook", pre(src, "Bash", { command: A }), { CLAUDE_PROJECT_DIR: src }));
    const forms = [["Bash", "cd \"" + p + "\" && " + A], ["Bash", "cd \"" + path.join(p, "src", "deep") + "\" && " + A], ["Bash", "SPEC_PROJECT_DIR=\"" + p + "\" " + A],
      ["Bash", "export SPEC_PROJECT_DIR='" + p + "'; " + A], ["Bash", "pushd \"" + p + "\" >/dev/null && " + A], ["PowerShell", "Set-Location \"" + p + "\"; " + A],
      ["PowerShell", "Push-Location -Path '" + p + "'; " + A], ["PowerShell", "$env:SPEC_PROJECT_DIR = \"" + p + "\"; " + A], ["Bash", "cd .. && cd \"" + path.basename(p) + "\" && " + A]];
    const got = forms.map(([t, c]) => decisionOf(hookOut("approval-hook", pre(q, t, { command: c }), { CLAUDE_PROJECT_DIR: q })));
    const quiet = decisionOf(hookOut("approval-hook", pre(q, "Bash", { command: A }), { CLAUDE_PROJECT_DIR: q }));
    // the candidates, without touching a network path the agent names (pure for those)
    const share = BS + BS + "fileserver" + BS + "team" + BS + "proj";
    const cands = HU.approvalProjects({ cwd: share, env: { CLAUDE_PROJECT_DIR: share }, named: [BS + BS + "evil" + BS + "x", share + BS + "sub"],
      command: "cd " + BS + BS + "evil2" + BS + "y && cd ..\\other" });
    const low = (xs) => xs.map((x) => x.toLowerCase());
    ok(sub === "deny" && got.every((d) => d === "deny") && quiet === "silent" && low(cands).includes(share.toLowerCase()) && low(cands).includes((share + BS + "sub").toLowerCase()) &&
      !cands.some((d) => /evil/i.test(d)),
      "1.24 r6 C4: the approval hook reads the project the CLI acts on — the nearest .specs/ above a subfolder session, cd / pushd / Set-Location / Push-Location targets (walked up), SPEC_PROJECT_DIR= / export / $env:SPEC_PROJECT_DIR= in the command; the session's own network folder (and paths under its share) are candidates, a network path the agent names is not (got " +
      js([sub, got, quiet, cands]) + ")");
  }

  // 1.46 fix round 3 (review 3 R3-DSD-01, R3-DSD-02): C4's candidates from a cd / an assignment the hook's text reader missed — cmd's cd
  // spelled `cd //d` from Git Bash (MSYS hands cmd `/d`), and a cd or a SPEC_PROJECT_DIR= right after the quote that opens a script
  // (`cmd /c "cd …"`, `bash -c '…'`, `pwsh -c "…"`). The session in A (guard off), the agent's approve --force run in a sibling: refused
  // when the sibling is at deny, asked when it is at ask. Before, the sibling was no candidate and every row was silent.
  {
    const root = path.join(tmp, "r3d02");
    const A0 = path.join(root, "A"), B0 = path.join(root, "B"), K0 = path.join(root, "K");
    for (const d of [A0, B0, K0]) fs.mkdirSync(d, { recursive: true });
    S.initProject(A0, ["core"], "en", {});
    S.initProject(B0, ["core"], "en", { approvalGuard: "deny" });
    S.initProject(K0, ["core"], "en", { approvalGuard: "ask" });
    for (const d of [B0, K0]) S.createFeature(d, "alpha", ["core"]);
    const AP = "node \"" + C + "\" approve alpha requirements --force", APq = "node " + C + " approve alpha requirements --force";
    const forms = (x) => [
      ["cmd //c cd //d", "Bash", "cmd //c cd //d ../" + x + " '&&' " + AP],
      ["cmd //c chdir //d", "Bash", "cmd //c chdir //d ../" + x + " '&&' " + AP],
      ["cmd /c \"cd …\"", "PowerShell", "cmd /c \"cd ../" + x + " && " + APq + "\""],
      ["cmd /c \"cd /d …\"", "PowerShell", "cmd /c \"cd /d ../" + x + " && " + APq + "\""],
      ["bash -c 'cd …'", "Bash", "bash -c 'cd ../" + x + " && " + AP + "'"],
      ["pwsh -c \"cd …\"", "PowerShell", "pwsh -c \"cd ../" + x + "; " + APq + "\""],
      ["bash -c \"SPEC_PROJECT_DIR=…\"", "Bash", "bash -c \"SPEC_PROJECT_DIR=../" + x + " " + APq + "\""],
      ["bash -c 'SPEC_PROJECT_DIR=…'", "Bash", "bash -c 'SPEC_PROJECT_DIR=../" + x + " " + AP + "'"],
      ["pwsh -c '$env:SPEC_PROJECT_DIR=…'", "PowerShell", "pwsh -c '$env:SPEC_PROJECT_DIR=\"../" + x + "\"; " + AP + "'"],
    ];
    const got = {};
    for (const [x, want] of [["B", "deny"], ["K", "ask"]]) {
      for (const [what, t, c] of forms(x)) got[what + " → " + want] = decisionOf(hookOut("approval-hook", pre(A0, t, { command: c }), { CLAUDE_PROJECT_DIR: A0 })) === want;
    }
    const quiet = decisionOf(hookOut("approval-hook", pre(A0, "Bash", { command: AP }), { CLAUDE_PROJECT_DIR: A0 }));
    all("1.46 fix round 3 (R3-DSD-01, R3-DSD-02): the approval hook reads a sibling project named by cmd's cd //d (Git Bash), or by a cd / SPEC_PROJECT_DIR= right after the quote that opens a script (cmd /c \"…\", bash -c '…', pwsh -c \"…\") — the agent's approve --force there refused at deny, asked at ask, from a session whose own project is off (got " +
      js({ got, quiet }) + ")", Object.assign(got, { "the same approve with no folder named: silent (the session's project is off)": quiet === "silent" }));
  }

  // C5 — the Write / Edit check reads the path as the file system does: `./`, `..`, an NTFS stream (`::$DATA`) and, on Windows, an
  // 8.3 short name (ROADMA~1.JSO) all reach .specs/roadmap.json / a .state.json.
  {
    const p = project("r6-c5", "en", { approvalGuard: "deny" }, ["Alpha"]);
    const sp = path.join(p, ".specs");
    const ed = (tool, fp) => S.approvalGuardDecision(pre(p, tool, { file_path: fp, content: "{}", old_string: "a", new_string: "b" }), "deny", { meta: {}, lang: "en" });
    const forms = [["Write", p + "/.specs/./roadmap.json", "roadmap"], ["Write", p + "/.specs/alpha/../roadmap.json", "roadmap"], ["Edit", p + "/.specs/alpha/x/../.state.json", "state"],
      ["Write", "src/../.specs/roadmap.json", "roadmap"]];
    if (WIN) forms.push(["Write", p + "/.specs/roadmap.json::$DATA", "roadmap"], ["Edit", p + "/.specs/alpha/.state.json::$DATA", "state"]);
    // (an 8.3 short name exists only where the volume generates them — tested when it does)
    const short = (dir, name, long) => { try { const f = path.join(dir, name); return path.basename(fs.realpathSync.native(f)) === long ? name : null; } catch { return null; } };
    const shortRm = WIN ? short(sp, "ROADMA~1.JSO", "roadmap.json") : null, shortSt = WIN ? short(path.join(sp, "alpha"), "STATE~1.JSO", ".state.json") : null;
    if (shortRm) forms.push(["Write", path.join(sp, shortRm), "roadmap"]);
    if (shortSt) forms.push(["Edit", path.join(sp, "alpha", shortSt), "state"]);
    const bad = forms.filter(([t, fp, s]) => { const d = ed(t, fp); return d.decision !== "deny" || d.actions[0].setting !== s; }).map(([t, fp]) => t + " " + fp);
    const hookBad = forms.filter(([t, fp]) => decisionOf(hookOut("approval-hook", pre(p, t, { file_path: fp, content: "{}", old_string: "a", new_string: "b" }), { CLAUDE_PROJECT_DIR: p })) !== "deny").map(([t, fp]) => t + " " + fp);
    const other = [ed("Write", p + "/.specs/alpha/../alpha/tasks.md").decision, ed("Write", p + "/src/.specs-notes/roadmap.json").decision];
    // the hook's reading of a path and the engine's agree
    const pairs = [p + "/.specs/./roadmap.json", "src/../.specs/x/.state.json", p + "/a.ts::$DATA", "/c/Users/x/.specs/roadmap.json"];
    const engineTargets = E.approvalEditTargets || (() => ["(none)"]);
    const agree = pairs.every((fp) => HU.editTargets(fp, p).join("|") === engineTargets(fp, p).join("|"));
    ok(!bad.length && !hookBad.length && js(other) === js(["allow", "allow"]) && agree,
      "1.24 r6 C5: a Write / Edit target is read as the file system reads it — ./, .., a relative path from cwd, an NTFS ::$DATA stream and (Windows) an 8.3 short name reach roadmap.json / .state.json (engine and hook, the same reading); other files stay allowed (wrong: " +
      js([bad, hookBad, other, agree, shortRm, shortSt]) + ")");
  }

  // E3 — turning off a track that carries a gate (+tdd: the test plan and Phase 4's failing tests; +ai: the eval plan and its harness)
  // drops that gate: spec_add_track {remove: true} / `add-track --remove` naming tdd or ai is a guard-down; the human runs the CLI line.
  {
    const mcp = (ti, level) => S.approvalGuardDecision(pre(tmp, "mcp__plugin_dev-spec-driven_spec-driven__spec_add_track", ti), level || "deny", { meta: {}, lang: "en" });
    const r1 = mcp({ name: "export", track: "tdd", remove: true });
    const r2 = mcp({ name: "export", track: "+sec +AI", remove: true });
    const allowed = [mcp({ name: "export", track: "sec", remove: true }), mcp({ name: "export", track: "tdd" }), mcp({ name: "export", track: "tdd", remove: false })].map((d) => d.decision);
    const cli = ["node cli/dev-spec.js add-track export tdd sec --remove", "node cli/dev-spec.js add-track export ai --remove=true", "node cli/dev-spec.js add-track export --tracks tdd,sec --remove"].map((c) => dec("Bash", c));
    const cliOk = ["node cli/dev-spec.js add-track export tdd", "node cli/dev-spec.js add-track export sec privacy --remove", "node cli/dev-spec.js add-track export tdd --remove=false"].map((c) => dec("Bash", c).decision);
    const ask = mcp({ name: "export", track: "tdd", remove: true }, "ask");
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "hooks", "hooks.json"), "utf8")).hooks;
    const ap = (cfg.PreToolUse || []).find((e) => e.hooks.some((h) => /approval-hook/.test([h.command, ...(h.args || [])].join(" "))));
    const p = project("r6-e3", "en", { approvalGuard: "deny" }, ["Export"]);
    const hk = hookOut("approval-hook", pre(p, "mcp__plugin_dev-spec-driven_spec-driven__spec_add_track", { name: "export", track: "tdd", remove: true }), { CLAUDE_PROJECT_DIR: p });
    all("1.24 r6 E3: removing +tdd / +ai (spec_add_track {remove: true}, add-track --remove / --tracks) is a guard-down with the CLI line the human runs; other tracks, adding, remove: false stay allowed; hooks.json's matcher covers spec_add_track (got " +
      js([r1.decision, r1.actions, r1.command, r2.actions, allowed, cli.map((d) => d.decision), cliOk, ask.decision, decisionOf(hk)]) + ")", [
      () => r1.decision === "deny", () => r1.actions[0].kind === "guard-down", () => r1.actions[0].setting === "track",
      () => js(r1.actions[0].tracks) === js(["tdd"]), () => r1.actions[0].feature === "export",
      () => /add-track export tdd --remove/.test(r1.command), () => /turn off \+tdd on 'export'/.test(r1.reason),
      () => js(r2.actions[0].tracks) === js(["ai"]), () => js(allowed) === js(["allow", "allow", "allow"]),
      () => cli.every((d) => d.decision === "deny" && d.actions[0].setting === "track"), () => js(cli[0].actions[0].tracks) === js(["tdd"]),
      () => js(cliOk) === js(["allow", "allow", "allow"]), () => ask.decision === "ask",
      () => new RegExp(ap.matcher).test("mcp__plugin_dev-spec-driven_spec-driven__spec_add_track"),
      () => new RegExp(ap.matcher).test("spec_add_track"), () => decisionOf(hk) === "deny",
    ]);
  }

  // 1.36 guard tests — the ladder off < on < scope < tests: lowering from tests is a guard-down (from the user's default too; meta
  // unknown: anything but tests), the human's line names the level asked for; lifting a protected test (spec_feature unprotect,
  // `feature unprotect` through a shell) is one, with its own sentence and line; a globbed CLI with unprotect / --remove is a candidate.
  {
    const init = (ti, meta, level) => S.approvalGuardDecision(pre(tmp, "mcp__plugin_dev-spec-driven_spec-driven__spec_init", ti), level || "deny", { meta, lang: "en" });
    const toScope = init({ guard: "scope" }, { guard: "tests" });
    const toOn = init({ guard: "on" }, { guard: "tests" });
    const raise = init({ guard: "tests" }, { guard: "scope" });
    const unknown = init({ guard: "scope" }, undefined);
    const unknownTests = init({ guard: "tests" }, undefined);
    const saved = process.env.DEV_SPEC_GUARD_DEFAULT;
    process.env.DEV_SPEC_GUARD_DEFAULT = "tests";
    let viaDefault, cliDefault;
    try { viaDefault = init({ guard: "scope" }, {}); cliDefault = dec("Bash", "node " + C + " init --guard scope"); }
    finally { if (saved === undefined) delete process.env.DEV_SPEC_GUARD_DEFAULT; else process.env.DEV_SPEC_GUARD_DEFAULT = saved; }
    const noDefault = init({ guard: "scope" }, {});
    all("1.36 guard tests: lowering meta.guard from tests (to scope, on) is a guard-down naming both levels and the line `init --guard <the level asked for>`; raising to tests is none; the user's DEV_SPEC_GUARD_DEFAULT=tests is the level an `init --guard scope` lowers (MCP and CLI); meta unknown: every level but tests counts (got " +
      js([toScope.actions, toScope.command, toOn.command, raise.decision, unknown.decision, unknownTests.decision, viaDefault.decision, cliDefault.decision, noDefault.decision]) + ")", {
      toScope: () => toScope.decision === "deny" && toScope.actions[0].setting === "guard" && toScope.actions[0].from === "tests" && toScope.actions[0].to === "scope",
      scopeLine: () => /init --guard scope$/.test(toScope.command), onLine: () => /init --guard on$/.test(toOn.command) && toOn.actions[0].from === "tests",
      raise: () => raise.decision === "allow", unknown: () => unknown.decision === "deny" && unknownTests.decision === "allow",
      viaDefault: () => viaDefault.decision === "deny" && viaDefault.actions[0].from === "tests" && cliDefault.decision === "deny",
      noDefault: () => noDefault.decision === "allow",
    });
    const feat = (ti, level) => S.approvalGuardDecision(pre(tmp, "mcp__plugin_dev-spec-driven_spec-driven__spec_feature", ti), level || "deny", { meta: {}, lang: "en" });
    const mcpLift = feat({ action: "unprotect", name: "login", file: "test/auth.test.js", reason: "replaced by v2" });
    const mcpAsk = feat({ action: "unprotect", name: "login", file: "test/auth.test.js", reason: "r" }, "ask");
    const mcpProtect = feat({ action: "protect", name: "login" });
    const long = "test/" + "x".repeat(120) + ".test.js";
    const mcpOdd = feat({ action: "unprotect", name: "login", file: "test/a\u0007b.test.js\n" + long, reason: "why $(rm -rf /)" });
    const spaced = feat({ action: "unprotect", name: "login", file: "test/my auth.test.js", reason: "ok" });
    const bash = dec("Bash", "node " + C + " feature unprotect login test/auth.test.js --reason \"v2\"");
    const bashFlag = dec("Bash", "node " + C + " feature unprotect login --file test/auth.test.js --reason v2");
    const ps = dec("PowerShell", "node " + C + " feature unprotect login test/auth.test.js --reason 'v2'");
    const cliProtect = dec("Bash", "node " + C + " feature protect login");
    const PR = require("./lib/probe.js");
    const globbed = ["node cli/d*-spec.js feature unprotect f test/a.test.js --reason x", "node cli/dev-sp?c.js add-track f tdd --remove"];
    const plain = ["node cli/d*-x.js feature list f", "node cli/d*-x.js add-track f tdd"];
    all("1.36 guard tests: spec_feature unprotect (MCP) and `feature unprotect` through Bash / PowerShell (a file positional or --file) are guard-downs — 'lift the protection of the test …', the line `feature unprotect <f> <file> --reason \"<reason or placeholder>\"` (a spaced file quoted; the agent's file shown one line, bounded); protect is none; a globbed CLI with unprotect or --remove is an approval candidate (got " +
      js([mcpLift.actions, mcpLift.command, mcpAsk.decision, mcpProtect.decision, mcpOdd.summary, mcpOdd.command, spaced.command, bash.decision, bashFlag.actions, ps.decision, cliProtect.decision]) + ")", {
      mcp: () => mcpLift.decision === "deny" && mcpLift.actions[0].setting === "unprotect" && mcpLift.actions[0].file === "test/auth.test.js" && mcpLift.actions[0].reason === "replaced by v2",
      sentence: () => mcpLift.summary === S.msg("en").approvalGuard.action({ kind: "guard-down", setting: "unprotect", file: "test/auth.test.js", feature: "login" }) && !/undefined/.test(mcpLift.reason),
      line: () => /feature unprotect login test\/auth\.test\.js --reason "replaced by v2"$/.test(mcpLift.command), ask: () => mcpAsk.decision === "ask",
      protect: () => mcpProtect.decision === "allow" && cliProtect.decision === "allow",
      bounded: () => !/[\u0000-\u001f]/.test(mcpOdd.summary) && mcpOdd.summary.includes("…") && /--reason "<reason>"$/.test(mcpOdd.command) && /unprotect login <file> /.test(mcpOdd.command),
      quoted: () => /unprotect login "test\/my auth\.test\.js" --reason "ok"$/.test(spaced.command),
      shells: () => bash.decision === "deny" && ps.decision === "deny" && bash.actions[0].setting === "unprotect" && bashFlag.actions[0].file === "test/auth.test.js",
      candidates: () => globbed.every((c) => PR.approvalMayBe(c)) && !plain.some((c) => PR.approvalMayBe(c)),
      pt: () => /levantar a proteção do teste test\/auth\.test\.js \('login'\)/.test(S.approvalGuardDecision(pre(tmp, "mcp__x__spec_feature", { action: "unprotect", name: "login", file: "test/auth.test.js", reason: "r" }), "ask", { meta: {}, lang: "pt" }).reason),
    });
    // 1.36.0 review 3: accepting a protected test's content (spec_feature protect {accept: true}, `feature protect <f> <file> --accept`) is
    // a guard-down too — its own sentence and line; --accept is a switch (the file after it stays the file); accept false / absent is none
    const mcpAcc = feat({ action: "protect", name: "login", file: "test/auth.test.js", accept: true, reason: "v2 is right" });
    const mcpAccAsk = feat({ action: "protect", name: "login", file: "test/auth.test.js", accept: true, reason: "r" }, "ask");
    const mcpAccOff = feat({ action: "protect", name: "login", file: "test/auth.test.js", accept: false, reason: "r" });
    const bashAcc = dec("Bash", "node " + C + " feature protect login --accept test/auth.test.js --reason \"v2\"");
    const psAcc = dec("PowerShell", "node " + C + " feature protect login test/auth.test.js --accept --reason 'v2'");
    const bashAccOff = dec("Bash", "node " + C + " feature protect login test/auth.test.js");
    const globAcc = "node cli/d*-spec.js feature protect f test/a.test.js --accept --reason x";
    all("1.36.0 review 3 guard tests: spec_feature protect {accept: true} and `feature protect <f> <file> --accept` (Bash, PowerShell; --accept before the file too) are guard-downs — 'accept the current content of the protected test …', the line `feature protect <f> <file> --accept --reason \"…\"`; accept false or absent is none; a globbed CLI with --accept is an approval candidate (got " +
      js([mcpAcc.actions, mcpAcc.command, mcpAccAsk.decision, mcpAccOff.decision, bashAcc.actions, psAcc.decision, bashAccOff.decision]) + ")", {
      mcp: () => mcpAcc.decision === "deny" && mcpAcc.actions[0].setting === "accept" && mcpAcc.actions[0].file === "test/auth.test.js" && mcpAcc.actions[0].reason === "v2 is right",
      sentence: () => mcpAcc.summary === S.msg("en").approvalGuard.action({ kind: "guard-down", setting: "accept", file: "test/auth.test.js", feature: "login" }) && /accept the current content/.test(mcpAcc.summary),
      line: () => /feature protect login test\/auth\.test\.js --accept --reason "v2 is right"$/.test(mcpAcc.command), ask: () => mcpAccAsk.decision === "ask",
      notAccept: () => mcpAccOff.decision === "allow" && bashAccOff.decision === "allow",
      shells: () => bashAcc.decision === "deny" && bashAcc.actions[0].setting === "accept" && bashAcc.actions[0].file === "test/auth.test.js" && psAcc.decision === "deny",
      candidate: () => PR.approvalMayBe(globAcc),
      pt: () => /aceitar o conteúdo atual do teste protegido test\/auth\.test\.js \('login'\)/.test(S.approvalGuardDecision(pre(tmp, "mcp__x__spec_feature", { action: "protect", name: "login", file: "test/auth.test.js", accept: true, reason: "r" }), "ask", { meta: {}, lang: "pt" }).reason),
    });
  }

  // C-I10 — the hook's 2 s stdin safety net fired on a partial payload: it used to exit 0 (allowed). Partial input naming dev-spec /
  // .specs / spec_approve in a guarded project → ask; anything else → silent.
  {
    const p = project("r6-ci10", "en", { approvalGuard: "deny" }, ["Alpha"]);
    const pOff = project("r6-ci10-off", "en", {}, ["Alpha"]);
    const partial = (text, cwd) => new Promise((resolve) => {
      const kid = spawn(process.execPath, [path.join(__dirname, "..", "hooks", "approval-hook.js")], { env: hookEnv(), cwd, stdio: ["pipe", "pipe", "ignore"] });
      let out = "";
      kid.stdout.on("data", (d) => (out += d));
      const t = setTimeout(() => kid.kill(), 15000);
      kid.on("exit", () => { clearTimeout(t); let j = null; try { j = out ? JSON.parse(out) : null; } catch { j = { unparsed: out }; } resolve(j); });
      kid.stdin.write(text); // never ended: the safety net fires
    });
    const head = "{\"session_id\":\"s\",\"cwd\":" + js(p) + ",\"hook_event_name\":\"PreToolUse\",\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"";
    // (the plain payload's cwd field names a neutral folder: the temp folder's own path may say "dev-spec" — 1.30)
    const [cut, plain, off] = await Promise.all([partial(head + "node cli/dev-spec.js approve alpha tas", p), partial(head.replace(js(p), js("/work/app")) + "npm run build && npm te", p),
      partial(head.replace(js(p), js(pOff)) + "node cli/dev-spec.js approve alpha tas", pOff)]);
    const d = (j) => (j && j.hookSpecificOutput ? j.hookSpecificOutput.permissionDecision : j ? "?" : "silent");
    ok(d(cut) === "ask" && /only in part/.test(cut.hookSpecificOutput.permissionDecisionReason) && d(plain) === "silent" && d(off) === "silent",
      "1.24 r6 C-I10: when the approval hook's stdin safety net fires on a partial payload naming dev-spec in a guarded project it asks (localized reason); a partial payload naming nothing of dev-spec's, or in a project without the guard, stays silent (got " +
      js([d(cut), d(plain), d(off)]) + ")");
  }

  // C-I8 — the edit guard's "allowed by a FORCED approval" note was printed on EVERY code edit: once per session now (session_id).
  {
    const p = project("r6-ci8", "en", { guard: true }, []);
    const f = S.createFeature(p, "Forced", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "# Tasks\n\n- [ ] 1. [US1] Do it\n  - _Requirements: US-1.AC-1_\n");
    S.approvePhase(p, "forced", undefined, "me", { force: true, through: "tasks" });
    const sid = "r6-ci8-" + process.pid + "-" + Date.now();
    const edit = (s) => hookOut("guard-hook", { session_id: s, hook_event_name: "PreToolUse", cwd: p, tool_name: "Write", tool_input: { file_path: path.join(p, "src", "a.ts"), content: "x" } }, { CLAUDE_PROJECT_DIR: p });
    const first = edit(sid), second = edit(sid), other = edit(sid + "-b"), none = edit(undefined), none2 = edit(undefined);
    const msg = (r) => (r.json && r.json.systemMessage) || "";
    ok(/FORCED/.test(msg(first)) && second.stdout === "" && /FORCED/.test(msg(other)) && /FORCED/.test(msg(none)) && /FORCED/.test(msg(none2)),
      "1.24 r6 C-I8: the guard hook's forced-approval note is shown once per session (keyed by session_id), again in another session, and every time when the payload has no session_id (got " +
      js([msg(first).slice(0, 40), second.stdout, msg(other).slice(0, 40), msg(none).slice(0, 40)]) + ")");
    for (const s of [sid, sid + "-b"]) try { fs.unlinkSync(HU.sessionFlagFile("forced-note", s)); } catch { /* gone */ }
  }

  // C-I1 + the listing budget — Claude Code lists every model-invocable skill and command with its description under ONE budget
  // shared by all installed plugins (1 % of the context window; on overflow descriptions are dropped — 15 dev-spec commands were
  // listed with none). 1.26: only /spec and /spec-bugfix stay model-invocable; every other command carries
  // `disable-model-invocation: true` — its description leaves the model's context, the user still types it — so the model-visible
  // listing (those two descriptions + the skill's) stays ≤ 1,500 characters. The MCP prompts still list every command.
  {
    const PR = require("./lib/prompts-resources.js");
    const dir = path.join(__dirname, "..", "commands");
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md")).sort();
    const fm = Object.fromEntries(files.map((f) => [f.slice(0, -3), PR.parseFrontMatter(fs.readFileSync(path.join(dir, f), "utf8")).data]));
    const modelInvocable = ["spec", "spec-bugfix"];
    const human = Object.keys(fm).filter((n) => !modelInvocable.includes(n)).sort();
    const marked = Object.keys(fm).filter((n) => fm[n]["disable-model-invocation"] === "true").sort();
    const descs = Object.values(fm).map((d) => d.description || "");
    const total = descs.reduce((n, d) => n + d.length, 0);
    const long = Object.keys(fm).filter((n) => (fm[n].description || "").length > 125 || !(fm[n].description || "").length);
    const tails = Object.keys(fm).filter((n) => / PT - | ES - |Atalho|Atajo/.test(fm[n].description || ""));
    const skillDesc = PR.parseFrontMatter(fs.readFileSync(path.join(__dirname, "..", "skills", "dev-spec-driven", "SKILL.md"), "utf8")).data.description || "";
    const visible = modelInvocable.reduce((n, c) => n + ((fm[c] || {}).description || "").length, 0) + skillDesc.length;
    const listed = PR.listPrompts({ lang: "en" }).map((x) => x.name);
    ok(js(marked) === js(human) && modelInvocable.every((n) => fm[n] && fm[n]["disable-model-invocation"] === undefined) && !long.length && !tails.length &&
      total <= 2600 && skillDesc.length > 200 && visible <= 1500 && listed.length === files.length && files.every((f) => listed.includes(f.slice(0, -3))),
      "1.24 r6 C-I1 + 1.26: only /spec and /spec-bugfix are model-invocable — every other command carries disable-model-invocation: true; the model-visible listing (their descriptions + the skill's) is " +
      visible + " ≤ 1,500 chars; every description is one short English line (≤ 125 chars, no PT / ES tail, " + total + " chars in all); the MCP prompts list every command (got " +
      js([marked.length, human.length, long, tails]) + ")");
  }

  // 1.30 review 8 (ds-prose 16): a command's `allowed-tools` grants its tools for the invoking turn without asking — only a tool
  // that can't write (readOnlyHint true in tools/list) may be there. /roadmap granted spec_roadmap (write: ROADMAP.md / .html)
  // and /spec-report spec_metrics (write: retro.md). The server's own name is the plugin's (mcp__plugin_<plugin>_<server>__).
  {
    const PR = require("./lib/prompts-resources.js");
    const dir = path.join(__dirname, "..", "commands");
    const tools = (await rpc("tools/list", {})).result.tools;
    const readOnly = new Set(tools.filter((t) => t.annotations && t.annotations.readOnlyHint === true).map((t) => t.name));
    const pluginName = JSON.parse(fs.readFileSync(path.join(__dirname, "..", ".claude-plugin", "plugin.json"), "utf8")).name;
    const serverName = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, "servers.json"), "utf8")).mcpServers)[0];
    const prefix = `mcp__plugin_${pluginName}_${serverName}__`;
    const granted = fs.readdirSync(dir).filter((f) => f.endsWith(".md")).flatMap((f) => {
      const at = PR.parseFrontMatter(fs.readFileSync(path.join(dir, f), "utf8")).data["allowed-tools"] || "";
      return at.split(",").map((t) => t.trim()).filter(Boolean).map((t) => [f, t]);
    });
    const bad = granted.filter(([, t]) => !t.startsWith(prefix) || !readOnly.has(t.slice(prefix.length)));
    ok(granted.length >= 4 && !bad.length && !granted.some(([f]) => f === "roadmap.md") && readOnly.has("spec_drift") && !readOnly.has("spec_metrics"),
      "1.30 review 8: every command's allowed-tools pre-approves only read-only tools of this plugin's server (" + granted.length + " grants; bad: " + js(bad) + ")");
  }

  // C-I9 — the aliases hand over to the full command (its file, resolved by Claude Code and by the MCP prompt alike) instead of a lossy summary.
  {
    const PR = require("./lib/prompts-resources.js");
    const target = { ds: "spec", dss: "spec-status", dsx: "executeTask" };
    const root = PR.PLUGIN_ROOT.split(path.sep).join("/");
    const bad = Object.entries(target).filter(([a, full]) => {
      const body = fs.readFileSync(path.join(__dirname, "..", "commands", a + ".md"), "utf8");
      const got = PR.getPrompt(a, "billing", { lang: "en" });
      const text = got.ok ? got.messages[0].content.text : "";
      return !body.includes("${CLAUDE_PLUGIN_ROOT}/commands/" + full + ".md") || !text.includes(root + "/commands/" + full + ".md") ||
        !fs.existsSync(path.join(PR.PLUGIN_ROOT, "commands", full + ".md")) || !/billing/.test(text);
    });
    const dsx = fs.readFileSync(path.join(__dirname, "..", "commands", "dsx.md"), "utf8");
    ok(!bad.length && /_Depends:_/.test(dsx) && /scope/i.test(dsx) && /micro-cycle|red-green/.test(dsx),
      "1.24 r6 C-I9: /ds, /dss and /dsx follow the full command's file (${CLAUDE_PLUGIN_ROOT}/commands/<full>.md — resolved in the MCP prompt too) with their arguments; /dsx still names _Depends:_, the scope guard and the micro-cycle should the file be unreadable (wrong: " + js(bad) + ")");
  }

  // 1.24 r6 I-I1: the save hook (PostToolUse) leaves a stamp instead of refreshing ROADMAP.md / SPECS.md on every Write / Edit (~75 % of
  // the hook: 272 / 423 / 725 ms a save at 10 / 50 / 150 features); the lint stays on every save. The refresh runs ONCE — at the Stop
  // hook, at SessionStart, in the next engine mutation, in the pre-commit check; the specs:// resources render in memory meanwhile.
  {
    const p = project("r6-ii1", "en", {}, ["Alpha", "Beta"]);
    const specs = path.join(p, ".specs"), a = path.join(specs, "alpha");
    S.catalog(p, { write: true }); // SPECS.md exists: every refresh refreshes it too
    const rmFile = path.join(specs, "ROADMAP.md"), catFile = path.join(specs, "SPECS.md");
    const stamp = path.join(specs, ".execution", S.ROADMAP_STALE_FILE || "roadmap-stale");
    const read = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return null; } };
    const fresh = () => read(rmFile) === S.portableCli(S.renderRoadmapMd(p, "en")) && read(catFile) === S.portableCli(S.catalog(p).markdown);
    const tasks = (done) => fs.writeFileSync(path.join(a, "tasks.md"), "# Tasks\n\n" + [1, 2, 3].map((n) => `- [${n <= done ? "x" : " "}] ${n}. Step ${n}\n  - _Requirements: US-1.AC-1_\n`).join(""));
    const save = (file) => hookOut("spec-hook", { session_id: "s", hook_event_name: "PostToolUse", cwd: p, tool_name: "Edit", tool_input: { file_path: file } }, { CLAUDE_PROJECT_DIR: p });
    const before = [read(rmFile), read(catFile)];
    tasks(1);
    const tSave = save(path.join(a, "tasks.md"));
    const linted = !!(tSave.json && tSave.json.hookSpecificOutput && tSave.json.hookSpecificOutput.additionalContext);
    const afterSave = { roadmapKept: read(rmFile) === before[0], catalogKept: read(catFile) === before[1], stamp: fs.existsSync(stamp),
      ignore: read(path.join(specs, ".execution", ".gitignore")), staleApi: S.roadmapStale(p), stale: !fresh() };
    const cSave = save(path.join(a, "classification.md")); // no lint for this file: silent now (it printed "Roadmap updated → …")
    // the resource reads the stale file? No — while the stamp is there it renders in memory
    const PR = require("./lib/prompts-resources.js");
    const res = PR.readResource(p, "specs://roadmap"), resCat = PR.readResource(p, "specs://catalog");
    const resFresh = res.ok && res.contents[0].text === S.portableCli(S.renderRoadmapMd(p, "en")) && resCat.ok && resCat.contents[0].text === S.portableCli(S.catalog(p).markdown);
    // the Stop hook (any message, even a second stop in a row) refreshes once
    const stop = hookOut("stop-hook", { session_id: "s", hook_event_name: "Stop", cwd: p, stop_hook_active: true, last_assistant_message: "Here is the layout." }, { CLAUDE_PROJECT_DIR: p });
    const afterStop = { silent: stop.stdout === "", stamp: fs.existsSync(stamp), fresh: fresh() };
    // SessionStart (a session that ended before its Stop) refreshes too
    tasks(2);
    save(path.join(a, "tasks.md"));
    const midSession = { stamp: fs.existsSync(stamp), fresh: fresh() };
    const ss = hookOut("spec-hook", { session_id: "s2", hook_event_name: "SessionStart", cwd: p }, { CLAUDE_PROJECT_DIR: p });
    const afterSession = { out: /alpha/.test(ss.stdout), stamp: fs.existsSync(stamp), fresh: fresh() };
    // the next mutation refreshes (and clears the stamp); the engine's own calls
    tasks(3);
    const marked = S.markRoadmapStale(p);
    S.backlog(p, "add", "Later");
    const afterMutation = { marked, stamp: fs.existsSync(stamp), fresh: fresh() };
    const noop = S.refreshStaleRoadmap(p);
    S.markRoadmapStale(p);
    const did = S.refreshStaleRoadmap(p);
    // the hooks stat the stamp raw, before the engine loads: the same name
    const raw = ["stop-hook.js", "precommit-check.js"].filter((h) => !fs.readFileSync(path.join(__dirname, "..", "hooks", h), "utf8").includes('"' + S.ROADMAP_STALE_FILE + '"'));
    all("1.24 r6 I-I1: a spec save lints at once and leaves the stamp .specs/.execution/roadmap-stale (git-ignored) — ROADMAP.md / SPECS.md untouched; the Stop hook, SessionStart and the next mutation refresh them once and clear it; the specs:// resources render in memory meanwhile (got " +
      js({ linted, afterSave, cSave: [cSave.status, cSave.stdout.slice(0, 60)], resFresh, afterStop, midSession, afterSession, afterMutation, noop, did, raw }) + ")", [
      () => linted, () => afterSave.roadmapKept, () => afterSave.catalogKept, () => afterSave.stamp, () => afterSave.ignore === "*\n",
      () => afterSave.staleApi === true, () => afterSave.stale, () => cSave.status === 0, () => cSave.stdout === "", () => resFresh,
      () => afterStop.silent, () => !afterStop.stamp, () => afterStop.fresh, () => midSession.stamp, () => !midSession.fresh, () => afterSession.out,
      () => !afterSession.stamp, () => afterSession.fresh, () => afterMutation.marked === true, () => !afterMutation.stamp, () => afterMutation.fresh,
      () => noop.refreshed === false, () => did.refreshed === true, () => !raw.length,
    ]);
    // the pre-commit check: a stale roadmap is refreshed, and a generated file that was staged is staged again (the commit holds the fresh one)
    if (spawnSync("git", ["--version"], { encoding: "utf8" }).status !== 0) skip("1.24 r6 I-I1 pre-commit", "git not available");
    else {
      const git = (...g) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...g], { cwd: p, encoding: "utf8" });
      git("init", "-q");
      git("add", "-A");
      git("commit", "-q", "-m", "init");
      tasks(2);
      S.backlog(p, "add", "Someday"); // a mutation: ROADMAP.md refreshed — the user stages it
      git("add", ".specs/ROADMAP.md");
      tasks(1);
      save(path.join(a, "tasks.md")); // a hand edit: stamped, ROADMAP.md (staged) is now one edit behind
      git("add", ".specs/alpha/tasks.md");
      const staleStaged = git("show", ":.specs/ROADMAP.md").stdout === read(rmFile);
      spawnSync(process.execPath, [path.join(__dirname, "..", "hooks", "precommit-check.js")], { cwd: p, encoding: "utf8", env: hookEnv() });
      const staged = git("show", ":.specs/ROADMAP.md").stdout;
      const names = git("diff", "--cached", "--name-only").stdout.split(/\r?\n/).filter(Boolean);
      ok(staleStaged && !fs.existsSync(stamp) && fresh() && staged === read(rmFile) && !names.includes(".specs/SPECS.md"),
        "1.24 r6 I-I1: the pre-commit check refreshes a stale roadmap and stages a generated file again only when it was staged (got " +
        js({ staleStaged, stamp: fs.existsSync(stamp), fresh: fresh(), stagedFresh: staged === read(rmFile), names }) + ")");
    }
  }

  // 1.24 r6 I-I4: the Stop hook's claim pre-filter — a message holding no claim pattern of any language (in its prose, as the engine
  // reads it) ends the hook before the engine loads (~100 ms at the end of a turn). The build writes the patterns and the prose
  // regexes into hooks/stop-claims.generated.json, stamped with its sources' sizes (no version since 1.26); a missing or stale file →
  // the engine decides, as before.
  {
    const filterFile = path.join(__dirname, "..", "hooks", "stop-claims.generated.json");
    let f = null;
    try { f = JSON.parse(fs.readFileSync(filterFile, "utf8")); } catch { /* none yet */ }
    // (a) the hook's prose is the engine's, and no message the engine reads as a claim is filtered out — handwritten and generated
    const hand = ["All done — every task is complete and the tests pass.", "Here is a summary of the layout.", "Task 3 is done.", "Feito. Todos os testes passam.",
      "A tarefa 2 está concluída.", "Listo, todas las pruebas pasan.", "Hecho.", "**Status:** `DONE`", "`all tests pass`\nI ran it.", "```\nall tests pass\n```\nok",
      "> Done — all tests pass", "<!-- done -->ok", "x\r\nDone.\r\n", "~~~\nDone\n~~~\nDone", "Should I mark task 3 done?", "Not verified yet.", "✅ Done", "Done" + "x".repeat(25000),
      "```\n" + "a".repeat(30000) + "\n```\nAll tests pass.", "<!--" + "<!--".repeat(500) + " done", "`".repeat(3000) + "\nImplemented.", "Task 3 is **done**.", "Os testes **passam**.", "__Feito__", "`**`done**", "> **Done**"];
    let seed = 7;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const frags = ["All done", "done", "Feito", "concluída", "Listo", "terminado", "tests pass", "Task 2 is complete", "verified", "implemented", "not", "?", ".", " ",
      "\n", "\r\n", "```", "~~~", "`", "<!--", "-->", "> ", "**", "Status: ", "DONE", "✅", "everything works", "x", "I've finished", "a tarefa 1 está feita", "y"];
    const gen = [];
    for (let i = 0; i < 2500; i++) { let m = ""; const n = 1 + Math.floor(rnd() * 12); for (let k = 0; k < n; k++) m += frags[Math.floor(rnd() * frags.length)] + (rnd() < 0.5 ? " " : ""); gen.push(m); }
    const msgs = hand.concat(gen);
    // 1.51: and its plain form — emphasis taken out, the engine's stopPlain (the pre-filter's claimPlain, the build's regex)
    const proseDiff = f ? msgs.filter((m) => HU.claimProse(m, f.prose) !== E.stopProse(m) || typeof HU.claimPlain !== "function" ||
      HU.claimPlain(HU.claimProse(m, f.prose), f.prose) !== E.stopPlain(E.stopProse(m))) : ["no filter file"];
    const missed = f ? msgs.filter((m) => E.stopClaims(m).claim && !HU.claimMatch(m, f)) : ["no filter file"];
    const filtered = f ? msgs.filter((m) => !HU.claimMatch(m, f)).length : 0;
    const fresh = (() => { try { return require("../scripts/build.js").buildStopClaims(E) === fs.readFileSync(filterFile, "utf8").replace(/\r\n/g, "\n"); } catch { return false; } })();
    ok(!proseDiff.length && !missed.length && filtered > 100 && fresh && f && js(f.claims) === js(E.stopClaimSources()),
      "1.24 r6 I-I4: the Stop hook's pre-filter reads the message's prose exactly as the engine does and lets through every message the engine reads as a claim (" +
      msgs.length + " messages, " + filtered + " sent away); hooks/stop-claims.generated.json is the build's (got " + js({ proseDiff: proseDiff.slice(0, 3), missed: missed.slice(0, 3), filtered, fresh }) + ")");

    // (b) the hook: no claim → silent without the engine; a claim → the engine's block. A copy of the clone whose filter is missing,
    // of another version or stamped with another source size → the engine decides (loaded) — the same answers.
    const probe = path.join(tmp, "r6-ii4-probe.js"), out = path.join(tmp, "r6-ii4-probe.out");
    fs.writeFileSync(probe, "process.on('exit', () => require('fs').writeFileSync(" + js(out) + ", String(Object.keys(require.cache).some((k) => /[\\\\/]mcp[\\\\/]lib[\\\\/]spec\\.js$/.test(k)))));\n");
    const p = project("r6-ii4", "en", {}, ["Alpha"]);
    fs.writeFileSync(path.join(p, ".specs", "alpha", "tasks.md"), "# Tasks\n\n- [x] 1. Build it\n  - _Requirements: US-1.AC-1_\n  - _Verify: `npm test`_\n");
    S.recordSpecEdit(p, "alpha"); // ticked by hand just now, no evidence: a claim is sent back
    const stopAt = (hooksDir, message) => {
      try { fs.unlinkSync(out); } catch { /* none */ }
      const r = spawnSync(process.execPath, ["-r", probe, path.join(hooksDir, "stop-hook.js")], { encoding: "utf8", env: hookEnv(), timeout: 30000,
        input: js({ session_id: "s", cwd: p, hook_event_name: "Stop", stop_hook_active: false, last_assistant_message: message }) });
      let block = false; try { block = JSON.parse(r.stdout).decision === "block"; } catch { /* silent */ }
      return (block ? "block" : r.stdout === "" ? "silent" : "?") + "/" + (fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "?");
    };
    const realHooks = path.join(__dirname, "..", "hooks");
    const real = [stopAt(realHooks, "Here is a summary of the layout."), stopAt(realHooks, "All done — the tests pass.")];
    const clone = path.join(tmp, "r6-ii4-clone");
    fs.mkdirSync(path.join(clone, "mcp"), { recursive: true });
    fs.cpSync(realHooks, path.join(clone, "hooks"), { recursive: true });
    fs.cpSync(path.join(__dirname, "lib"), path.join(clone, "mcp", "lib"), { recursive: true, filter: (src) => path.basename(src) !== "spec.bundle.js" });
    fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(clone, "package.json"));
    const cf = path.join(clone, "hooks", "stop-claims.generated.json"), cfText = fs.readFileSync(cf, "utf8");
    const variants = {};
    variants.copy = [stopAt(path.join(clone, "hooks"), "Here is a summary of the layout.")];
    // 1.26: the filter carries no version — another package.json version (a release that changed none of its sources) keeps it in use
    const cpkg = path.join(clone, "package.json"), cpkgText = fs.readFileSync(cpkg, "utf8");
    fs.writeFileSync(cpkg, cpkgText.replace(/"version":\s*"[^"]+"/, "\"version\": \"0.0.1\""));
    variants.version = [stopAt(path.join(clone, "hooks"), "Here is a summary of the layout."), stopAt(path.join(clone, "hooks"), "All done — the tests pass.")];
    fs.writeFileSync(cpkg, cpkgText);
    fs.appendFileSync(path.join(clone, "mcp", "lib", "engine", "guards.js"), "// edited\n");
    variants.size = [stopAt(path.join(clone, "hooks"), "Here is a summary of the layout."), stopAt(path.join(clone, "hooks"), "All done — the tests pass.")];
    fs.rmSync(cf);
    variants.missing = [stopAt(path.join(clone, "hooks"), "Here is a summary of the layout."), stopAt(path.join(clone, "hooks"), "All done — the tests pass.")];
    ok(js(real) === js(["silent/false", "block/true"]) && js(variants.copy) === js(["silent/false"]) && js(variants.version) === js(["silent/false", "block/true"]) &&
      ["size", "missing"].every((k) => js(variants[k]) === js(["silent/true", "block/true"])),
      "1.24 r6 I-I4: the Stop hook sends a message with no claim away before the engine loads, and blocks a claim as the engine does; a copy of the clone reads its own filter — under another package.json version too (1.26: no version stamp, a release that changes none of its sources keeps it); a filter stamped with another source size or missing → the engine decides, with the same answers (got " +
      js({ real, variants }) + ")");
  }

  // 1.24 r6 I2: the observe hook walked up only 12 folders from the payload cwd to the nearest .specs/ (the guard and stop hooks, the
  // approval hook's candidates and the engine's sessionProject: 40) — a _Verify:_ run 13+ levels below a nested project, with
  // CLAUDE_PROJECT_DIR the outer repository, was never logged as observed. Every hook's walk is SESSION_MAX_UP now.
  {
    const outer = path.join(tmp, "r6-i2-outer");
    const proj = path.join(outer, "services", "billing");
    fs.mkdirSync(proj, { recursive: true });
    S.initProject(proj, ["core"], "en");
    const f = S.createFeature(proj, "Probe", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "# Tasks\n\n- [ ] 1. Do it\n  - _Verify: `node --version`_\n");
    const log = path.join(f.dir, ".execution", "observed.jsonl");
    const runAt = (depth) => {
      let cwd = proj;
      for (let i = 0; i < depth; i++) cwd = path.join(cwd, "d" + i);
      fs.mkdirSync(cwd, { recursive: true });
      fs.rmSync(log, { force: true });
      hookOut("observe-hook", { session_id: "s", hook_event_name: "PostToolUse", tool_name: "Bash", cwd, tool_input: { command: "node --version" },
        tool_response: { stdout: "v24", exit_code: 0 } }, { CLAUDE_PROJECT_DIR: outer });
      return fs.existsSync(log);
    };
    const logged = [5, 12, 13, 20].map(runAt);
    // 1.27: no hook walks on its own any more — each runs the project probe's walk (mcp/lib/probe.js), bounded by its SESSION_MAX_UP
    const src = (h) => fs.readFileSync(path.join(__dirname, "..", "hooks", h), "utf8");
    const PB = require("./lib/probe.js");
    const viaProbe = (h, re) => (re.test(src(h)) && !/for \(let i = 0; i < \d+; i\+\+\)/.test(src(h)) ? PB.SESSION_MAX_UP : null);
    const nums = { guard: viaProbe("guard-hook.js", /sessionProjects\(/), stop: viaProbe("stop-hook.js", /sessionProjects\(/),
      observe: viaProbe("observe-hook.js", /sessionProjects\(/), utils: viaProbe("hook-utils.js", /P\.nearestProject\(/) };
    ok(js(logged) === js([true, true, true, true]) && Object.values(nums).every((n) => n === E.SESSION_MAX_UP),
      "1.24 r6 I2: the observe hook finds the project from a cwd 13 and 20 levels below it (it stopped at 12) — every hook walks up SESSION_MAX_UP (" + E.SESSION_MAX_UP + ") folders (got " +
      js({ logged, nums }) + ")");
  }
};
