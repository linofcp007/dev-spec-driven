"use strict";
// create --branch [<name>] in a real git repository: switched to, base recorded; outside git; a branch that exists; git failing / missing; status, next-action, finish, log.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = ({ ok, skip, all, spawnIn, tmp, CLI, require, __dirname }) => {
  const js = JSON.stringify;
  // git isolated from the user's config (no global hooks, signing or default branch), the CLI with the same environment
  const cfg = path.join(tmp, "br-gitconfig");
  fs.writeFileSync(cfg, "");
  const env = { ...process.env, SPEC_PROJECT_DIR: tmp, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: cfg, HOME: tmp, XDG_CONFIG_HOME: tmp, GIT_TERMINAL_PROMPT: "0",
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com" };
  const cli = (args, e) => { // in-process (1.27), but a --run — it waits for its commands: spawned
    const o = { encoding: "utf8", env: e || env };
    const r = args.includes("--run") ? spawnSync(process.execPath, [CLI, ...args], o) : spawnIn(args, o);
    return { out: (r.stdout || "") + (r.stderr || ""), stdout: r.stdout || "", code: r.status };
  };
  const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env });
  const hasGit = (() => { const g = git(tmp, "--version"); return !g.error && g.status === 0; })();
  const st = (p, slug) => JSON.parse(fs.readFileSync(path.join(p, ".specs", slug, ".state.json"), "utf8"));
  const jsonOf = (s) => { try { return JSON.parse(s); } catch { return null; } };
  const current = (p) => String(git(p, "branch", "--show-current").stdout || "").trim();

  // outside a repository: created, nothing recorded, exit 1 (tmp may sit inside one — then skipped)
  const outside = path.join(tmp, "br-outside");
  fs.mkdirSync(outside, { recursive: true });
  const inRepo = hasGit && git(outside, "rev-parse", "--is-inside-work-tree").status === 0;
  if (!inRepo) {
    const o = cli(["create", "Loose", "core", "--branch", "--project", outside]);
    ok(o.code === 1 && /No git repository here — no branch was recorded \(feature\/loose would have been the feature's branch; the feature was created\)/.test(o.out) &&
      fs.existsSync(path.join(outside, ".specs", "loose", "requirements.md")) && !("branch" in st(outside, "loose")),
      "1.25 create --branch: outside a git repository the feature is created, no branch recorded, the note says it — exit 1 (asked for a branch, not on one) (got " + js([o.code, o.out.slice(-220)]) + ")");
  } else skip("1.25 create --branch: outside git", "tmp sits inside a repository");

  // usage: a track word after --branch is ambiguous; an invalid name — both refused before anything is written
  const amb = cli(["create", "Amb", "--branch", "tdd", "--project", outside]);
  const bad = cli(["create", "Bad", "core", "--branch", "a..b", "--project", outside]);
  const notFor = cli(["list", "--branch", "--project", outside]);
  ok(amb.code === 1 && /--branch tdd: 'tdd' is a track — put the tracks before --branch/.test(amb.out) && !fs.existsSync(path.join(outside, ".specs", "amb")) &&
    bad.code === 1 && /'a\.\.b' is not a branch name dev-spec can hand to git/.test(bad.out) && !fs.existsSync(path.join(outside, ".specs", "bad")) &&
    notFor.code === 1 && /--branch/.test(notFor.out),
    "1.25 create --branch: `--branch tdd` (a track word as its value) and an invalid name are refused, nothing created; --branch is create / bugfix / spike's only (got " + js([amb.out.slice(0, 160), bad.out.slice(0, 120), notFor.out.slice(0, 120)]) + ")");

  if (!hasGit) { skip("1.25 create --branch: the git checks", "no git"); return; }

  const repo = path.join(tmp, "br-repo");
  fs.mkdirSync(repo, { recursive: true });
  git(repo, "-c", "init.defaultBranch=main", "init", "-q");
  git(repo, "commit", "-q", "--allow-empty", "-m", "init");
  const baseSha = String(git(repo, "rev-parse", "HEAD").stdout).trim();
  cli(["init", "--project", repo]);

  // create --branch: git switch -c feature/<slug>, base + commit recorded, exit 0
  const c1 = cli(["create", "Login flow", "core", "--branch", "--project", repo]);
  const s1 = st(repo, "login-flow");
  ok(c1.code === 0 && new RegExp("Branch feature/login-flow created from main \\(" + baseSha.slice(0, 7) + "\\) — you are on it now\\.").test(c1.out) && current(repo) === "feature/login-flow" &&
    s1.branch && s1.branch.name === "feature/login-flow" && s1.branch.base === "main" && s1.branch.commit === baseSha && s1.branch.at === s1.createdAt && !/run git switch/.test(c1.out),
    "1.25 create --branch: in a repository the CLI records {name, base, commit} (git's own answer) and runs git switch -c feature/<slug> — you are on it, exit 0 (got " + js([c1.code, c1.out.slice(-200), current(repo), s1.branch]) + ")");

  // status names it; off the branch next-action says to switch first; a re-run switches back onto the feature's OWN branch
  git(repo, "switch", "-q", "main");
  const stOff = cli(["status", "login-flow", "--project", repo]);
  const naOff = cli(["next-action", "login-flow", "--project", repo]);
  const re = cli(["create", "Login flow", "--branch", "--project", repo]);
  const onAfter = current(repo);
  const reOn = cli(["create", "Login flow", "--branch", "--project", repo]);
  ok(/ {2}branch: feature\/login-flow \(from main at [0-9a-f]{7}\) — you are on main/.test(stOff.out) &&
    /This feature's branch is feature\/login-flow and you are on main — git switch feature\/login-flow first\./.test(naOff.out) &&
    re.code === 0 && /Now on the feature's branch feature\/login-flow\./.test(re.out) && onAfter === "feature/login-flow" &&
    reOn.code === 0 && /On the feature's branch feature\/login-flow\./.test(reOn.out) && js(st(repo, "login-flow").branch) === js(s1.branch),
    "1.25 create --branch: status shows the branch (and where HEAD is), next-action asks to switch first; a re-run of create --branch switches onto the feature's own branch (git switch, no -c), exit 0 — the record unchanged (got " +
    js([stOff.out.slice(-120), re.out.slice(-120), onAfter, reOn.out.slice(-80)]) + ")");

  // --json: the engine's result + what the CLI did (switched, created, current); a name given; bugfix → fix/, spike → spike/
  git(repo, "switch", "-q", "main");
  const j = cli(["create", "Named", "core", "--branch=team/named", "--json", "--project", repo]);
  const jr = jsonOf(j.stdout);
  git(repo, "switch", "-q", "main");
  const bf = cli(["bugfix", "Crash on save", "--branch", "--project", repo]);
  const bfOn = current(repo);
  git(repo, "switch", "-q", "main");
  const sp = cli(["spike", "Cache choice", "--question", "Which cache?", "--branch", "--project", repo]);
  const spOn = current(repo);
  all("1.25 create --branch: --json prints the engine's result with switched / created / current; --branch=<name> names it; bugfix --branch → fix/<slug>, spike --branch → spike/<slug> (got " + js([j.code, jr && jr.branch, bfOn, spOn]) + ")", [
    () => j.code === 0, () => jr, () => jr.ok, () => jr.branch.name === "team/named", () => jr.branch.recorded === true,
    () => jr.branch.switched === true, () => jr.branch.created === true, () => jr.branch.current === "team/named",
    () => jr.branch.command === "git switch -c team/named", () => current(repo) === "spike/cache-choice", () => bf.code === 0,
    () => bfOn === "fix/crash-on-save", () => sp.code === 0, () => spOn === "spike/cache-choice",
    () => st(repo, "cache-choice").branch.name === "spike/cache-choice",
  ]);

  // a branch that exists: never recorded nor switched to, exit 1; git failing (a ref the new name can't live beside) → the record stays, exit 1
  git(repo, "switch", "-q", "main");
  git(repo, "branch", "taken");
  const tk = cli(["create", "Taken", "core", "--branch", "taken", "--project", repo]);
  git(repo, "branch", "zz");
  const df = cli(["create", "Clash", "core", "--branch", "zz/clash", "--project", repo]);
  const dfJ = cli(["create", "Clash", "--branch", "--json", "--project", repo]);
  const dfR = jsonOf(dfJ.stdout);
  all("1.25 create --branch: a branch of that name that exists is refused (not recorded, HEAD unchanged, the feature created) — exit 1; git refusing the switch (refs/heads/zz exists, so zz/<x> can't) keeps the record and says to run the command, exit 1 — a re-run tries again: --json switched: false + git's error (got " +
    js([tk.code, tk.out.slice(-160), df.code, df.out.slice(-200), dfR && dfR.branch]) + ")", [
    () => tk.code === 1, () => /A git branch named taken already exists — not recorded, and never switched to/.test(tk.out),
    () => current(repo) === "main", () => !("branch" in st(repo, "taken")),
    () => fs.existsSync(path.join(repo, ".specs", "taken", "requirements.md")), () => df.code === 1,
    () => /▲ `git switch -c zz\/clash` failed: .+ — the branch is recorded; run the command once that is fixed\./.test(df.out),
    () => current(repo) === "main", () => st(repo, "clash").branch.name === "zz/clash", () => dfJ.code === 1, () => dfR, () => dfR.ok === true,
    () => dfR.branch.kept === true, () => dfR.branch.switched === false, () => typeof dfR.branch.error === "string",
    () => dfR.branch.error.length > 0,
  ]);

  // git missing (not on PATH): the engine reads the repository's files and records the branch; the CLI can't switch — exit 1, the command printed
  const noGitEnv = { ...env, PATH: path.dirname(process.execPath), Path: path.dirname(process.execPath) };
  const probe = spawnSync("git", ["--version"], { encoding: "utf8", env: noGitEnv });
  if (probe.error) {
    const gm = cli(["create", "No tool", "core", "--branch", "--project", repo], noGitEnv);
    ok(gm.code === 1 && /▲ git could not be started here — the branch is recorded but was not created: git switch -c feature\/no-tool/.test(gm.out) &&
      st(repo, "no-tool").branch.name === "feature/no-tool" && st(repo, "no-tool").branch.base === "main" && current(repo) === "main",
      "1.25 create --branch: git not on PATH — the record is made from the repository's files (base main), nothing switched, the command printed, exit 1 (got " + js([gm.code, gm.out.slice(-200)]) + ")");
  } else skip("1.25 create --branch: git missing", "git found beside node");

  // finish names the branch (a change: one change.md, the plan in one approval, one task) and log reads from the feature's start
  git(repo, "switch", "-q", "main");
  const ch = cli(["create", "Footer typo", "--size", "xs", "--summary", "fix the footer typo", "--branch", "--project", repo]);
  fs.writeFileSync(path.join(repo, ".specs", "footer-typo", "change.md"), "# Change: footer typo\n\n## Summary\nThe footer says \"Copyrigth\"; it must say \"Copyright\".\n\n## Acceptance Criteria (EARS)\n" +
    "1. **US-1.AC-1** — WHEN any page renders THE SYSTEM SHALL show the footer text \"Copyright 2026 Acme\".\n\n## Approach\nOne string in templates/footer.html.\n\n" +
    "## Tasks\n- [ ] 1. [US1] Fix the footer string in templates/footer.html\n  - _Requirements: US-1.AC-1_\n  - _Verify: node -e \"process.exit(0)\"_\n");
  const ap = cli(["approve", "footer-typo", "--through", "tasks", "--project", repo]);
  const dn = cli(["done", "footer-typo", "1", "--run", "--project", repo]);
  const fin = cli(["finish", "footer-typo", "--project", repo]);
  git(repo, "commit", "-q", "--allow-empty", "-m", "fix(footer-typo): task #1 — the footer string");
  const lg = cli(["log", "footer-typo", "--project", repo]);
  const lgJ = jsonOf(cli(["log", "footer-typo", "--json", "--project", repo]).stdout);
  ok(ch.code === 0 && current(repo) === "feature/footer-typo" && ap.code === 0 && dn.code === 0 && fin.code === 0 &&
    /Branch feature\/footer-typo \(from main\): 1\. merge it into main locally — git switch main, then git merge feature\/footer-typo · 2\. keep the branch\./.test(fin.out) &&
    /Branch: `feature\/footer-typo` — from `main` at [0-9a-f]{7}/.test(fin.out) &&
    new RegExp("read since the feature started: main at " + baseSha.slice(0, 7) + " \\(git log " + baseSha.slice(0, 7) + "\\.\\.HEAD\\)").test(lg.out) &&
    lgJ && lgJ.since && lgJ.since.commit === baseSha && lgJ.commits === 1 && lgJ.citing === 1,
    "1.25 create --branch: finish names the branch — the two local options (merge into main / keep it) and the merge summary's line; log reads only the commits since the feature started (<base commit>..HEAD) and says so (got " +
    js([ch.code, ap.code, dn.code, fin.code, fin.out.slice(0, 260), lg.out.slice(0, 200), lgJ && [lgJ.since, lgJ.commits]]) + ")");

  // 1.45 BASE — finish --run measures, before the checks run, how HEAD stands against the branch the feature merges into (engine
  // featureBase, cli/git.js baseCompare) and every finish compares that record with the base's tip NOW, read from the refs files
  // (CRITIQUE-BASE C9–C15; INTEGRATION §3.6's run parity). The test's own git calls run with GIT_OPTIONAL_LOCKS=0 (a plain `git
  // status` rewrites the index, and C12 hashes its bytes). Each scenario has its own repository; .specs/ is git-ignored there.
  {
    const S = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
    const E = require(path.join(__dirname, "..", "mcp", "lib", "engine", "index.js"));
    const B = S.msg("en").branch;
    const genv = { ...env, GIT_OPTIONAL_LOCKS: "0" };
    const g = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: genv });
    const sha = (cwd, ref) => String(g(cwd, "rev-parse", ref).stdout || "").trim();
    const CHECK = 'node -e "process.exit(0)"';
    const fin = (p, run, e) => { const r = cli(["finish", "pay", ...(run ? ["--run"] : []), "--json", "--project", p], e); return { ...r, j: jsonOf(r.stdout) || {} }; };
    const bc = (r) => r.j.baseCheck || null;
    const baseWarn = (r) => (r.j.warnings || []).filter((w) => /^The project checks ran on a branch that lacks|moved since the project checks ran/.test(w));
    const onBase = (p) => { const s = st(p, "pay"); return Object.fromEntries(Object.entries(s.finishChecks || {}).map(([k, v]) => [k, v.onBase || null])); };
    const write = (p, file, text) => { fs.mkdirSync(path.dirname(path.join(p, file)), { recursive: true }); fs.writeFileSync(path.join(p, file), text); };
    const commit = (p, files, msg) => { for (const [f, t] of Object.entries(files)) write(p, f, t); g(p, "add", ...Object.keys(files)); g(p, "commit", "-q", "-m", msg || "change"); };
    // main moves by a commit of its own while the feature's branch stays checked out (switched away and back)
    const onMain = (p, files, msg) => { g(p, "switch", "-q", "main"); commit(p, files, msg || "main moves"); g(p, "switch", "-q", "feature/pay"); };
    // a repository with a project check, the feature created on its own branch from main (create --branch records base main)
    const setup = (name, files) => {
      const p = path.join(tmp, "base-" + name);
      fs.mkdirSync(p, { recursive: true });
      g(p, "-c", "init.defaultBranch=main", "init", "-q");
      commit(p, { ".gitignore": ".specs/\n", "a.js": "one\ntwo\nthree\n", ...(files || {}) }, "init");
      cli(["init", "--check", "ok=" + CHECK, "--project", p]);
      cli(["create", "Pay", "core", "--branch", "--project", p]);
      return p;
    };

    // C9: main moves → behind 1 (no conflict, the warning); `git merge main` → current; main moves again → `finish` (no run) moved.
    // C15: that finish --json is the engine's finish (spec_finish) on the same record. §3.6: after the merge, a guardian check's
    // --diff-base (the fake dev-guardian 3.21 the launcher runs) names baseCheck.ref.
    const p9 = setup("c9");
    commit(p9, { "b.js": "b\n" }, "the feature's own work");
    onMain(p9, { "c.js": "c\n" });
    const main1 = sha(p9, "main"), head1 = sha(p9, "HEAD");
    const r9a = fin(p9, true);
    const rec9a = onBase(p9).ok;
    g(p9, "merge", "-q", "--no-edit", "main");
    const r9b = fin(p9, true);
    const fakeRoot = path.join(tmp, "base-dg-fake"), mark = path.join(tmp, "base-dg-mark");
    write(fakeRoot, ".claude-plugin/plugin.json", js({ name: "dev-guardian", version: "3.21.0" }));
    write(fakeRoot, "cli/dev-guardian.mjs", ["import fs from \"node:fs\";", "if (process.env.FAKE_MARK) fs.writeFileSync(process.env.FAKE_MARK, process.argv.slice(2).join(\" \"));",
      "process.stdout.write(JSON.stringify({ exit_code: 0, coverage: \"full\", coverage_gaps: [], new_findings: [], blocking_findings: [], baseline_absent: false, tool_version: \"3.21.0\", baseline_status: \"present\" }) + \"\\n\");", ""].join("\n"));
    cli(["init", "--guardian", "--project", p9]);
    const r9p = fin(p9, true, { ...env, DEV_GUARDIAN_CLI: path.join(fakeRoot, "cli", "dev-guardian.mjs"), FAKE_MARK: mark });
    const dgArgs = fs.existsSync(mark) ? fs.readFileSync(mark, "utf8") : "";
    cli(["init", "--guardian", "off", "--project", p9]);
    const main2 = sha(p9, "main");
    onMain(p9, { "d.js": "d\n" });
    const main3 = sha(p9, "main");
    const r9c = fin(p9, false);
    const eng9c = S.finishFeature(p9, "pay");
    all("1.45 BASE C9 / C15 / §3.6: main moves → finish --run records onBase (behind 1, no conflict) and warns; merging main into the branch → current, quiet; a guardian check's --diff-base names baseCheck.ref; main moves again → finish (no run) reads moved from the refs files — the CLI's --json is the engine's spec_finish (got " +
      js({ r9a: [bc(r9a), baseWarn(r9a), rec9a], r9b: [bc(r9b), baseWarn(r9b)], r9p: [bc(r9p), dgArgs], r9c: [bc(r9c), baseWarn(r9c)] }) + ")", {
      behind: !!bc(r9a) && bc(r9a).status === "behind" && bc(r9a).behind === 1 && js(bc(r9a).conflicts) === "[]" && bc(r9a).ref === "refs/heads/main" &&
        js(baseWarn(r9a)) === js([B.baseBehind("main", 1, [], 0, "", "pay")]),
      recorded: !!rec9a && rec9a.ref === "refs/heads/main" && rec9a.tip === main1 && rec9a.head === head1 && rec9a.behind === 1,
      current: !!bc(r9b) && bc(r9b).status === "current" && bc(r9b).tip === main1 && baseWarn(r9b).length === 0,
      diffBase: !!bc(r9p) && bc(r9p).status === "current" && dgArgs.endsWith("--diff-base " + bc(r9p).ref) && bc(r9p).ref === "refs/heads/main",
      moved: !!bc(r9c) && bc(r9c).status === "moved" && bc(r9c).runTip === main2 && bc(r9c).tip === main3 &&
        js(baseWarn(r9c)) === js([B.baseMoved("main", main2.slice(0, 7), main3.slice(0, 7), "pay")]),
      parity: js(bc(r9c)) === js(eng9c.baseCheck) && js(r9c.j.warnings) === js(eng9c.warnings),
    });

    // C9b: the measure is taken BEFORE the checks run — a check that moves main while it runs leaves the START tip in the record, so
    // the same finish reads moved. C9c: after `pack-refs --all`, main moves (a loose ref over its stale packed line) → moved; and the
    // engine's file reader agrees with git on every shape (loose, packed only, loose over stale packed, refs/remotes packed only).
    g(p9, "merge", "-q", "--no-edit", "main");
    const mover = path.join(tmp, "base-move-main.cjs");
    write(tmp, "base-move-main.cjs", ["const { execFileSync } = require(\"child_process\");", "const git = (...a) => execFileSync(\"git\", a, { encoding: \"utf8\" }).trim();",
      "git(\"update-ref\", \"refs/heads/main\", git(\"commit-tree\", git(\"rev-parse\", \"main^{tree}\"), \"-p\", \"main\", \"-m\", \"moved by the check\"));", ""].join("\n"));
    cli(["init", "--check", "ok=node \"" + mover.split(path.sep).join("/") + "\"", "--project", p9]);
    const startTip = sha(p9, "main");
    const r9d = fin(p9, true);
    const endTip = sha(p9, "main");
    cli(["init", "--check", "ok=" + CHECK, "--project", p9]);
    g(p9, "merge", "-q", "--no-edit", "main");
    const common = path.join(p9, ".git");
    const shapes = [];
    const same = (label, ref) => shapes.push([label, E.gitRefSha(common, ref), sha(p9, ref)]);
    same("loose", "refs/heads/feature/pay");
    const r9e = fin(p9, true);
    g(p9, "pack-refs", "--all");
    same("packed only", "refs/heads/main");
    onMain(p9, { "e.js": "e\n" });
    const looseOver = fs.existsSync(path.join(common, "refs", "heads", "main")) && /refs\/heads\/main$/m.test(fs.readFileSync(path.join(common, "packed-refs"), "utf8"));
    same("loose over stale packed", "refs/heads/main");
    const r9f = fin(p9, false);
    g(p9, "update-ref", "refs/remotes/origin/main", sha(p9, "main"));
    g(p9, "pack-refs", "--all");
    same("refs/remotes packed only", "refs/remotes/origin/main");
    same("a nested name, packed", "refs/heads/feature/pay");
    all("1.45 BASE C9b / C9c: a check that moves main while it runs → the record keeps the start tip (moved); after pack-refs --all main moves → moved; gitRefSha === git rev-parse for every ref shape (got " +
      js({ r9d: [bc(r9d), startTip, endTip], r9e: bc(r9e), r9f: bc(r9f), looseOver, shapes }) + ")", {
      startTip: startTip !== endTip && !!bc(r9d) && bc(r9d).status === "moved" && bc(r9d).runTip === startTip && bc(r9d).tip === endTip && bc(r9d).behind === 0,
      packedMoved: !!bc(r9e) && bc(r9e).status === "current" && looseOver && !!bc(r9f) && bc(r9f).status === "moved" && bc(r9f).tip === sha(p9, "main"),
      differential: shapes.length === 5 && shapes.every(([, mine, git]) => /^[0-9a-f]{40}/.test(git) && mine === git),
    });

    // 1.46 BASE-S: gitRefSha follows a loose `ref:` symref as git does — git's three spellings, at most git's depth (SYMREF_MAXDEPTH: 5
    // ref files, so 4 symrefs before the sha), to refs/heads or refs/remotes only. Each shape against git's own answer: equal, or null
    // where git answers a ref no base reading names (refs/tags) or where git itself refuses (5 symrefs) — never another sha. A linked
    // worktree reads the refs through its commondir. S1 (the reproduction): no branch record, the default `main` a symref to a real
    // `master`, master moves → finish (no run) reads moved (1.45: current, the tip unreadable).
    const gv = (cwd, ref) => { const r = g(cwd, "rev-parse", "--verify", "--quiet", ref); return r.status === 0 ? r.stdout.trim() : null; };
    const sym = {};
    const symSame = (label, ref) => { sym[label] = [E.gitRefSha(common, ref), gv(p9, ref)]; };
    g(p9, "symbolic-ref", "refs/heads/trunk", "refs/heads/main");
    const mainPacked = !fs.existsSync(path.join(common, "refs", "heads", "main")); // (pack-refs --all above)
    symSame("a symref to a packed-only ref", "refs/heads/trunk");
    onMain(p9, { "f.js": "f\n" });
    symSame("a symbolic branch", "refs/heads/trunk");
    g(p9, "symbolic-ref", "refs/heads/next", "refs/heads/trunk");
    symSame("a 2-hop chain", "refs/heads/next");
    for (const [i, label, text] of [[1, "ref: with no blank", "ref:refs/heads/main"], [2, "ref: with a tab", "ref:\trefs/heads/main\n"], [3, "ref: with CRLF", "ref: refs/heads/main\r\n"]]) {
      write(common, "refs/heads/sp" + i, text);
      symSame(label, "refs/heads/sp" + i);
    }
    // (1.46 fix round 1, R1-FINISH-04) the spellings git does NOT read as written: a blank before `ref:` — git refuses the ref
    // ("ignoring broken ref"), and the reading must be null, never main's sha (a trim() of the file's head followed it) —; and
    // `ref:` then a newline — git follows it (isspace), the reading null: equal to git, or null, never another sha
    const odd = {};
    for (const [i, label, text] of [[4, "a blank before ref:", " ref: refs/heads/main\n"], [5, "ref: then a newline", "ref:\nrefs/heads/main\n"]]) {
      write(common, "refs/heads/sp" + i, text);
      odd[label] = [E.gitRefSha(common, "refs/heads/sp" + i), gv(p9, "refs/heads/sp" + i)];
      fs.rmSync(path.join(common, "refs", "heads", "sp" + i), { force: true }); // (a broken ref left behind warns in every later git call)
    }
    g(p9, "tag", "v1", "main");
    g(p9, "symbolic-ref", "refs/heads/to-tag", "refs/tags/v1");
    const toTag = [E.gitRefSha(common, "refs/heads/to-tag"), gv(p9, "refs/heads/to-tag")];
    // a chain of n symrefs d<n>_1 → … → d<n>_n → main
    const chain = (n) => {
      for (let i = 1; i <= n; i++) write(common, "refs/heads/d" + n + "_" + i, "ref: refs/heads/" + (i === n ? "main" : "d" + n + "_" + (i + 1)) + "\n");
      return [E.gitRefSha(common, "refs/heads/d" + n + "_1"), gv(p9, "refs/heads/d" + n + "_1")];
    };
    const depth4 = chain(4), depth5 = chain(5);
    const wtDir = path.join(tmp, "base-c9-linked");
    g(p9, "worktree", "add", "-q", "--detach", wtDir, "main");
    const wtFacts = E.gitRepoFacts(wtDir);
    const wtRead = (ref) => [wtFacts && wtFacts.commonDir ? E.gitRefSha(wtFacts.commonDir, ref) : null, gv(wtDir, ref)];
    const linked = { main: wtRead("refs/heads/main"), trunk: wtRead("refs/heads/trunk") };
    const ps = path.join(tmp, "base-s1");
    fs.mkdirSync(ps, { recursive: true });
    g(ps, "-c", "init.defaultBranch=master", "init", "-q");
    commit(ps, { ".gitignore": ".specs/\n", "a.js": "one\n" }, "init");
    g(ps, "symbolic-ref", "refs/heads/main", "refs/heads/master");
    g(ps, "switch", "-q", "-c", "wip");
    cli(["init", "--check", "ok=" + CHECK, "--project", ps]);
    cli(["create", "Pay", "core", "--project", ps]); // no --branch: no record → featureBase's default, main
    commit(ps, { "b.js": "b\n" }, "the feature's own work");
    const rs1 = fin(ps, true);
    const runTipS1 = sha(ps, "master");
    g(ps, "update-ref", "refs/heads/master", String(g(ps, "commit-tree", sha(ps, "master^{tree}"), "-p", "master", "-m", "master moves").stdout || "").trim());
    const masterNow = sha(ps, "master");
    const rs2 = fin(ps, false);
    const isSha = (s) => /^[0-9a-f]{40}$/.test(s || "");
    all("1.46 BASE-S: gitRefSha follows a loose `ref:` symref as git does — a symbolic branch, a 2-hop chain, a symref to a packed-only ref, `ref:` with no blank / a tab / CRLF; null for a refs/tags target and past git's depth (4 symrefs read, 5 refused by git too); a linked worktree through its commondir; S1: the default main a symref to master, master moves → finish reads moved (got " +
      js({ sym, odd, mainPacked, toTag, depth4, depth5, linked, s1: [bc(rs1), bc(rs2), baseWarn(rs2)] }) + ")", {
      followed: mainPacked && Object.keys(sym).length === 6 && Object.values(sym).every(([mine, git]) => isSha(git) && mine === git),
      "a spelling git refuses (a blank before ref:) → null, as git": () => odd["a blank before ref:"][1] === null && odd["a blank before ref:"][0] === null,
      "ref: then a newline → equal to git, or null": () => Object.keys(odd).length === 2 && Object.values(odd).every(([mine, git]) => mine === null || mine === git),
      tagNull: isSha(toTag[1]) && toTag[0] === null,
      depth: isSha(depth4[1]) && depth4[0] === depth4[1] && depth5[1] === null && depth5[0] === null,
      linked: isSha(linked.main[1]) && linked.main[0] === linked.main[1] && isSha(linked.trunk[1]) && linked.trunk[0] === linked.trunk[1],
      s1: !!bc(rs1) && bc(rs1).status === "current" && bc(rs1).ref === "refs/heads/main" && !!bc(rs2) && bc(rs2).status === "moved" &&
        bc(rs2).tip === masterNow && bc(rs2).runTip === runTipS1 && js(baseWarn(rs2)) === js([B.baseMoved("main", runTipS1.slice(0, 7), masterNow.slice(0, 7), "pay")]),
    });

    // C10: the same lines changed on both sides of 22 files → behind 1, the first 20 conflicting files by name (never the tree id merge-tree
    // prints first) and conflictsMore 2, named in the warning
    const many = Object.fromEntries(Array.from({ length: 22 }, (_, i) => ["c" + String(i + 1).padStart(2, "0") + ".txt", "base\n"]));
    const p10 = setup("c10", many);
    commit(p10, Object.fromEntries(Object.keys(many).map((f) => [f, "feature\n"])));
    onMain(p10, Object.fromEntries(Object.keys(many).map((f) => [f, "main\n"])));
    const r10 = fin(p10, true);
    const want = Object.keys(many).slice(0, 20);
    all("1.45 BASE C10: 22 files both sides changed → conflicts = the first 20 file names, conflictsMore 2, said in the warning (got " + js([bc(r10), baseWarn(r10)]) + ")", {
      names: !!bc(r10) && js(bc(r10).conflicts) === js(want) && bc(r10).conflictsMore === 2 && bc(r10).behind === 1,
      warned: js(baseWarn(r10)) === js([B.baseBehind("main", 1, want, 2, "", "pay")]) && /merging it conflicts in c01\.txt, .* and 2 more:/.test(baseWarn(r10)[0] || ""),
    });

    // C11: the feature fast-forwarded into main → current on both checkouts (the tip now IS the checked head); then a --no-ff merge of
    // the branch into main → moved; then finish --run ON main → current (the record's base, also while HEAD is on it).
    // C11b: the namesake — a branch still at main's old commit with its work only uncommitted, while main moved → behind.
    const p11 = setup("c11");
    commit(p11, { "b.js": "b\n" });
    const r11a = fin(p11, true);
    g(p11, "switch", "-q", "main");
    g(p11, "merge", "-q", "--ff-only", "feature/pay");
    const ffTip = sha(p11, "main");
    const r11b = fin(p11, false);
    g(p11, "switch", "-q", "feature/pay");
    const r11c = fin(p11, false);
    commit(p11, { "f.js": "f\n" });
    fin(p11, true);
    g(p11, "switch", "-q", "main");
    g(p11, "merge", "-q", "--no-ff", "-m", "merge feature/pay", "feature/pay");
    const r11d = fin(p11, false);
    const r11e = fin(p11, true);
    g(p11, "switch", "-q", "feature/pay");
    const p11b = setup("c11b");
    write(p11b, "w.js", "the work, uncommitted\n");
    onMain(p11b, { "c.js": "c\n" });
    const r11f = fin(p11b, true);
    all("1.45 BASE C11 / C11b: a fast-forward into main reads current on both checkouts; a --no-ff merge into main reads moved; finish --run on main reads current; uncommitted work at main's old commit reads behind (got " +
      js({ r11a: bc(r11a), r11b: bc(r11b), r11c: bc(r11c), r11d: bc(r11d), r11e: bc(r11e), r11f: bc(r11f) }) + ")", {
      ffCurrent: !!bc(r11a) && bc(r11a).status === "current" && !!bc(r11b) && bc(r11b).status === "current" && bc(r11b).tip === ffTip && bc(r11b).runTip !== ffTip &&
        !!bc(r11c) && bc(r11c).status === "current",
      noFfMoved: !!bc(r11d) && bc(r11d).status === "moved",
      onMainCurrent: !!bc(r11e) && bc(r11e).status === "current" && bc(r11e).ref === "refs/heads/main" && baseWarn(r11e).length === 0,
      uncommittedBehind: !!bc(r11f) && bc(r11f).status === "behind" && bc(r11f).behind === 1,
    });

    // C12: the user's checkout is untouched — the index's bytes, HEAD and the worktree list the same — and no hook ran (marker hooks
    // under core.hooksPath, never .git/hooks), with baseCheck present (merge-tree ran: behind 1, no conflict)
    const p12 = setup("c12");
    onMain(p12, { "c.js": "c\n" });
    const hooks = path.join(tmp, "base-hooks"), marker = path.join(tmp, "base-hook-marker");
    for (const h of ["reference-transaction", "post-checkout", "post-index-change", "post-merge", "pre-merge-commit", "post-rewrite"]) {
      write(hooks, h, "#!/bin/sh\necho " + h + " >> \"" + marker.split(path.sep).join("/") + "\"\n");
      fs.chmodSync(path.join(hooks, h), 0o755);
    }
    g(p12, "config", "core.hooksPath", hooks.split(path.sep).join("/"));
    const idx = () => require("crypto").createHash("sha1").update(fs.readFileSync(path.join(p12, ".git", "index"))).digest("hex");
    const head12 = sha(p12, "HEAD"), wt12 = g(p12, "worktree", "list", "--porcelain").stdout;
    const idx1 = idx();
    const r12 = fin(p12, true);
    const idx2 = idx();
    const hookBefore = fs.existsSync(marker);
    const untouched12 = idx1 === idx2 && sha(p12, "HEAD") === head12 && g(p12, "worktree", "list", "--porcelain").stdout === wt12;
    g(p12, "switch", "-q", "main"); // the twin: a git command that runs hooks does write the marker
    g(p12, "switch", "-q", "feature/pay");
    all("1.45 BASE C12: finish --run's measure leaves the checkout as it was (the index's bytes, HEAD, the worktree list) and runs no hook — a switch afterwards does (got " +
      js({ bc: bc(r12), idx: [idx1, idx2], hookBefore, marker: fs.existsSync(marker) ? fs.readFileSync(marker, "utf8") : null }) + ")", {
      measured: !!bc(r12) && bc(r12).status === "behind" && bc(r12).behind === 1 && js(bc(r12).conflicts) === "[]",
      untouched: untouched12,
      noHook: !hookBefore,
      hookFires: fs.existsSync(marker) && /post-checkout/.test(fs.readFileSync(marker, "utf8")),
    });

    // C13: an unrelated base (an orphan branch the record names) → behind, unknown "git" (git refuses the merge), the reason said
    const p13 = setup("c13");
    g(p13, "switch", "-q", "--orphan", "other");
    g(p13, "commit", "-q", "--allow-empty", "-m", "an unrelated root"); // (switch --orphan empties the index)
    g(p13, "switch", "-q", "feature/pay");
    const s13 = st(p13, "pay");
    fs.writeFileSync(path.join(p13, ".specs", "pay", ".state.json"), JSON.stringify({ ...s13, branch: { ...s13.branch, base: "other" } }, null, 2));
    // (the row needs a git whose merge-tree refuses unrelated histories, as 2.56 does — asked of this git first, never assumed)
    const refuses = g(p13, "merge-tree", "--write-tree", "--name-only", "-z", "--no-messages", "HEAD", "other").status === 128;
    if (refuses) {
      const r13 = fin(p13, true);
      all("1.45 BASE C13: an orphan base → unknown git, the conflicts not checked and why (got " + js([bc(r13), baseWarn(r13)]) + ")", {
        git: !!bc(r13) && bc(r13).status === "behind" && bc(r13).unknown === "git" && bc(r13).ref === "refs/heads/other" && js(bc(r13).conflicts) === "[]",
        said: js(baseWarn(r13)) === js([B.baseBehind("other", bc(r13) ? bc(r13).behind : 0, [], 0, B.baseWhy.git, "pay")]),
      });
    } else skip("1.45 BASE C13: an orphan base → unknown git", "this git's merge-tree merges unrelated histories (exit != 128)");

    // C14 / C14b: a clone that may fetch lazily — a blobless clone, or a full clone that later ran `fetch --filter=blob:none` (only
    // remote.origin.promisor says so) — reads partial: no trial merge, so no network fetch; the clone's object count is unchanged
    const src = path.join(tmp, "base-src");
    fs.mkdirSync(src, { recursive: true });
    g(src, "-c", "init.defaultBranch=main", "init", "-q");
    g(src, "config", "uploadpack.allowFilter", "true");
    commit(src, { "old.txt": "an older blob\n" }, "an older commit"); // (1.46: a blob only in history — a blobless clone has fewer objects)
    commit(src, { ".gitignore": ".specs/\n", "a.js": "one\ntwo\nthree\n", "old.txt": "the current one\n" }, "init");
    const url = "file://" + (src.startsWith("/") ? "" : "/") + src.split(path.sep).join("/");
    const objects = (p) => { const o = g(p, "count-objects", "-v").stdout || ""; const n = (k) => Number((new RegExp("^" + k + ": (\\d+)$", "m").exec(o) || [0, NaN])[1]); return n("count") + n("in-pack"); };
    const partialRun = (dst) => {
      cli(["init", "--check", "ok=" + CHECK, "--project", dst]);
      cli(["create", "Pay", "core", "--branch", "--project", dst]);
      commit(dst, { "a.js": "ONE\ntwo\nthree\n" }, "the feature changes line 1");
      commit(src, { "a.js": "one\ntwo\nTHREE-" + path.basename(dst) + "\n" }, "main changes line 3");
      g(dst, "fetch", "-q", "origin");
      g(dst, "branch", "-f", "main", "origin/main");
      const before = objects(dst);
      const r = fin(dst, true);
      return { r, before, after: objects(dst) };
    };
    const c14 = path.join(tmp, "base-blobless");
    g(tmp, "clone", "-q", "--filter=blob:none", url, c14);
    const c14full = path.join(tmp, "base-blobless-twin");
    g(tmp, "clone", "-q", url, c14full);
    const c14partial = [g(c14, "config", "--get", "remote.origin.promisor").stdout.trim(), objects(c14), objects(c14full)];
    const r14 = partialRun(c14);
    const c14b = path.join(tmp, "base-full");
    g(tmp, "clone", "-q", url, c14b);
    commit(src, { "x.js": "x\n" }, "another commit");
    g(c14b, "fetch", "-q", "--filter=blob:none", "origin");
    const promisor = g(c14b, "config", "--get", "remote.origin.promisor").stdout.trim(), ext = g(c14b, "config", "--get", "extensions.partialClone").status;
    const r14b = partialRun(c14b);
    all("1.45 BASE C14 / C14b: a blobless clone and a full clone that fetched with --filter read partial (no trial merge, no fetch: the object count unchanged); 1.46 U7: the base's upstream is read there too with no fetch, the blobless clone asserted partial first (promisor, fewer objects than a full clone) (got " +
      js({ r14: [bc(r14.r), r14.before, r14.after, c14partial], r14b: [bc(r14b.r), r14b.before, r14b.after, promisor, ext] }) + ")", {
      partialFirst: c14partial[0] === "true" && Number.isFinite(c14partial[1]) && c14partial[1] < c14partial[2],
      upstreamRead: !!bc(r14.r) && !!bc(r14.r).upstream && bc(r14.r).upstream.ref === "refs/remotes/origin/main" && Number.isSafeInteger(bc(r14.r).upstream.beyond) &&
        r14.before === r14.after,
      blobless: !!bc(r14.r) && bc(r14.r).status === "behind" && bc(r14.r).unknown === "partial" && Number.isFinite(r14.before) && r14.before === r14.after,
      promisorOnly: promisor === "true" && ext !== 0 && !!bc(r14b.r) && bc(r14b.r).unknown === "partial" && Number.isFinite(r14b.before) && r14b.before === r14b.after,
      said: (bc(r14.r) ? baseWarn(r14.r) : []).some((w) => w.includes("(conflicts not checked: " + B.baseWhy.partial + ")")),
    });

    // 1.46 BASE-U: the base's upstream, as of the last fetch before the checks ran. ONE team fixture — a bare origin (file://), a mate's
    // clone that pushes two commits, the work repository where the feature runs; each row sets main, origin/main and the feature's
    // branch itself (update-ref, reset --hard), so no row depends on the one before it (U8 reads U1's record, on purpose).
    const upWarn = (r) => (r.j.warnings || []).filter((w) => w.includes("upstream, as of the last fetch before the checks ran"));
    const baseLine = (r) => String(r.j.mergeSummary || "").split("\n").find((l) => l.startsWith("Base: ")) || "";
    const pu = setup("u");
    const bareU = path.join(tmp, "base-u-origin.git");
    g(tmp, "clone", "-q", "--bare", pu, bareU);
    const urlU = "file://" + (bareU.startsWith("/") ? "" : "/") + bareU.split(path.sep).join("/");
    g(pu, "remote", "add", "origin", urlU);
    g(pu, "fetch", "-q", "origin");
    g(pu, "branch", "-q", "--set-upstream-to=origin/main", "main");
    const mate = path.join(tmp, "base-u-mate");
    g(tmp, "clone", "-q", "-b", "main", urlU, mate);
    commit(mate, { "m1.js": "m1\n" }, "a mate's first");
    commit(mate, { "m2.js": "m2\n" }, "a mate's second");
    g(mate, "push", "-q", "origin", "main");
    g(pu, "fetch", "-q", "origin");
    const I0 = sha(pu, "main"), O2 = sha(pu, "origin/main");
    commit(pu, { "b.js": "b\n" }, "the feature's own work");
    const F1 = sha(pu, "HEAD");
    g(pu, "switch", "-q", "-c", "u-local", I0); // three unpushed commits of main's own (U4's diverged main)
    for (const n of [1, 2, 3]) commit(pu, { ["l" + n + ".js"]: "l\n" }, "local " + n);
    const L3 = sha(pu, "HEAD");
    g(pu, "switch", "-q", "-c", "u-merged", F1); // the branch with origin/main merged into it (U3)
    g(pu, "merge", "-q", "--no-edit", "origin/main");
    const FM = sha(pu, "HEAD");
    g(pu, "switch", "-q", "feature/pay");
    const put = (main, up, head) => {
      g(pu, "update-ref", "refs/heads/main", main);
      if (up) g(pu, "update-ref", "refs/remotes/origin/main", up);
      g(pu, "reset", "-q", "--hard", head);
    };
    const UP2 = { ref: "refs/remotes/origin/main", beyond: 2 }, UP0 = { ref: "refs/remotes/origin/main", beyond: 0 };
    put(I0, O2, F1);
    const ru1 = fin(pu, true);
    const ru1n = fin(pu, false), engU1 = S.finishFeature(pu, "pay");
    g(pu, "update-ref", "refs/heads/main", O2); // U8: the user follows the note — main pulled (fast-forward to origin/main)
    const ru8 = fin(pu, false);
    put(O2, O2, F1);
    const ru2 = fin(pu, true);
    put(I0, O2, FM);
    const ru3 = fin(pu, true);
    put(L3, O2, F1);
    const ru4 = fin(pu, true);
    const w4 = ru4.j.warnings || [];
    g(pu, "branch", "-q", "--unset-upstream", "main");
    put(I0, O2, F1);
    const ru5a = fin(pu, true), rec5a = onBase(pu).ok;
    g(pu, "branch", "-q", "--set-upstream-to=origin/main", "main");
    g(pu, "update-ref", "-d", "refs/remotes/origin/main");
    put(I0, null, F1);
    const ru5b = fin(pu, true), rec5b = onBase(pu).ok;
    g(pu, "update-ref", "refs/remotes/origin/main", O2);
    g(pu, "branch", "-q", "--set-upstream-to=u-local", "main");
    put(I0, O2, F1);
    const ru6 = fin(pu, true), rec6 = onBase(pu).ok;
    const up6 = g(pu, "for-each-ref", "--format=%(upstream)", "refs/heads/main").stdout.trim();
    g(pu, "branch", "-q", "--set-upstream-to=origin/main", "main");
    all("1.46 BASE-U U1–U6 / U8 / E-U3: the base's upstream with commits neither the base nor the checked branch has → warned and in the summary; main pulled → behind, no upstream line; origin/main merged into the branch → quiet; diverged → both; no / a gone / a local upstream → none; moved after the pull → no upstream line, the record's kept; the CLI's --json is spec_finish (got " +
      js({ ru1: [bc(ru1), upWarn(ru1), baseLine(ru1)], ru1n: [upWarn(ru1n), upWarn({ j: engU1 })], ru8: [bc(ru8), baseWarn(ru8), upWarn(ru8)], ru2: [bc(ru2), baseWarn(ru2), upWarn(ru2)],
        ru3: [bc(ru3), baseWarn(ru3), upWarn(ru3)], ru4: [bc(ru4), w4.length], ru5: [bc(ru5a), bc(ru5b), rec5a, rec5b], ru6: [bc(ru6), up6] }) + ")", {
      u1: !!bc(ru1) && bc(ru1).status === "current" && js(bc(ru1).upstream) === js(UP2) && js(upWarn(ru1)) === js([B.baseUpstream("origin/main", 2, "main", "pay")]) &&
        baseWarn(ru1).length === 0 && baseLine(ru1).endsWith(B.baseSummaryUpstream("origin/main", 2)),
      parity: upWarn(ru1n).length === 1 && js(bc(ru1n)) === js(engU1.baseCheck) && js(ru1n.j.warnings) === js(engU1.warnings),
      u8: !!bc(ru8) && bc(ru8).status === "moved" && bc(ru8).tip === O2 && bc(ru8).runTip === I0 && baseWarn(ru8).length === 1 && upWarn(ru8).length === 0 &&
        js(bc(ru8).upstream) === js(UP2) && !baseLine(ru8).includes(", its upstream,"),
      u2: !!bc(ru2) && bc(ru2).status === "behind" && bc(ru2).behind === 2 && js(bc(ru2).upstream) === js(UP0) &&
        js(baseWarn(ru2)) === js([B.baseBehind("main", 2, [], 0, "", "pay")]) && upWarn(ru2).length === 0,
      u3: !!bc(ru3) && bc(ru3).status === "current" && js(bc(ru3).upstream) === js(UP0) && baseWarn(ru3).length === 0 && upWarn(ru3).length === 0,
      u4: !!bc(ru4) && bc(ru4).status === "behind" && bc(ru4).behind === 3 && js(bc(ru4).upstream) === js(UP2) &&
        w4.indexOf(B.baseBehind("main", 3, [], 0, "", "pay")) >= 0 && w4.indexOf(B.baseUpstream("origin/main", 2, "main", "pay")) === w4.indexOf(B.baseBehind("main", 3, [], 0, "", "pay")) + 1,
      u5: !!bc(ru5a) && bc(ru5a).upstream === null && !!rec5a && !("upstream" in rec5a) && rec5a.tip === I0 &&
        !!bc(ru5b) && bc(ru5b).upstream === null && !!rec5b && !("upstream" in rec5b) && rec5b.tip === I0,
      u6: up6 === "refs/heads/u-local" && !!bc(ru6) && bc(ru6).upstream === null && !!rec6 && !("upstream" in rec6) && upWarn(ru6).length === 0,
    });

    // 1.46 BASE-M: the base's tip has the tree of the commit the checks ran on → same-tree, quiet (M1: a --no-ff merge of the branch
    // into an unmoved main; M2: a squash merge); the namesakes stay behind — M1's twin (main moved first, then the merge: another tree)
    // and C11b (uncommitted work at main's old commit, M3: the pin). Each row sets main itself, the branch stays at its one commit.
    const pm = setup("m");
    commit(pm, { "b.js": "b\n" }, "the feature's own work");
    const mI0 = sha(pm, "main");
    g(pm, "switch", "-q", "main");
    g(pm, "merge", "-q", "--no-ff", "-m", "merge feature/pay", "feature/pay");
    const MM = sha(pm, "HEAD");
    g(pm, "reset", "-q", "--hard", mI0);
    commit(pm, { "c.js": "c\n" }, "main moves first");
    g(pm, "merge", "-q", "--no-ff", "-m", "merge feature/pay", "feature/pay");
    const MT = sha(pm, "HEAD");
    g(pm, "reset", "-q", "--hard", mI0);
    g(pm, "merge", "-q", "--squash", "feature/pay");
    g(pm, "commit", "-q", "-m", "squash feature/pay");
    const SQ = sha(pm, "HEAD");
    g(pm, "reset", "-q", "--hard", mI0);
    g(pm, "switch", "-q", "feature/pay");
    const onMainAt = (x) => { g(pm, "update-ref", "refs/heads/main", x); return fin(pm, true); };
    const rm1 = onMainAt(MM), recM1 = onBase(pm).ok;
    const rmt = onMainAt(MT);
    const rm2 = onMainAt(SQ);
    // M4: a treeless clone (--filter=tree:0), the --no-ff merged shape — the tip's tree IS the head's tree, so it is present and a tree
    // read would answer; the partial check comes first → behind + unknown partial, no tree read, no fetch (git < 2.44 ignores
    // GIT_NO_LAZY_FETCH). The clone asserted partial first.
    const srcM = path.join(tmp, "base-m4-src");
    fs.mkdirSync(srcM, { recursive: true });
    g(srcM, "-c", "init.defaultBranch=main", "init", "-q");
    g(srcM, "config", "uploadpack.allowFilter", "true");
    commit(srcM, { "old/a.js": "old a\n" }, "an older commit");
    commit(srcM, { ".gitignore": ".specs/\n", "a.js": "one\n", "old/a.js": "a, changed\n" }, "init");
    const urlM = "file://" + (srcM.startsWith("/") ? "" : "/") + srcM.split(path.sep).join("/");
    const cm4 = path.join(tmp, "base-treeless"), cm4full = path.join(tmp, "base-treeless-twin");
    g(tmp, "clone", "-q", "--filter=tree:0", urlM, cm4);
    g(tmp, "clone", "-q", urlM, cm4full);
    const m4partial = [g(cm4, "config", "--get", "remote.origin.promisor").stdout.trim(), objects(cm4), objects(cm4full)];
    cli(["init", "--check", "ok=" + CHECK, "--project", cm4]);
    cli(["create", "Pay", "core", "--branch", "--project", cm4]);
    commit(cm4, { "b.js": "b\n" }, "the feature's own work");
    g(cm4, "switch", "-q", "main");
    g(cm4, "merge", "-q", "--no-ff", "-m", "merge feature/pay", "feature/pay");
    g(cm4, "switch", "-q", "feature/pay");
    const m4trees = [sha(cm4, "main^{tree}"), sha(cm4, "HEAD^{tree}")];
    const m4before = objects(cm4);
    const rm4 = fin(cm4, true);
    const m4after = objects(cm4);
    all("1.46 BASE-M M1–M4: a --no-ff merge of the branch into an unmoved main, or a squash merge → same-tree, quiet, said in the summary; main moved first → behind 2 and the warning; C11b's uncommitted work stays behind; a treeless clone in the merged shape → behind + partial, no tree read, no fetch (got " +
      js({ rm1: [bc(rm1), baseWarn(rm1), baseLine(rm1), recM1], rmt: [bc(rmt), baseWarn(rmt)], rm2: bc(rm2), rm4: [bc(rm4), m4partial, m4trees, m4before, m4after] }) + ")", {
      m1: !!bc(rm1) && bc(rm1).status === "same-tree" && bc(rm1).behind === 1 && bc(rm1).tip === MM && baseWarn(rm1).length === 0 && !!recM1 && recM1.sameTree === true &&
        baseLine(rm1) === B.baseSummary("same-tree", "main", MM.slice(0, 7), 1, MM.slice(0, 7)),
      twin: !!bc(rmt) && bc(rmt).status === "behind" && bc(rmt).behind === 2 && js(baseWarn(rmt)) === js([B.baseBehind("main", 2, [], 0, "", "pay")]),
      m2: !!bc(rm2) && bc(rm2).status === "same-tree" && bc(rm2).tip === SQ && baseWarn(rm2).length === 0,
      m3: !!bc(r11f) && bc(r11f).status === "behind",
      m4: m4partial[0] === "true" && Number.isFinite(m4partial[1]) && m4partial[1] < m4partial[2] && m4trees[0] === m4trees[1] && /^[0-9a-f]{40}$/.test(m4trees[0]) &&
        !!bc(rm4) && bc(rm4).status === "behind" && bc(rm4).unknown === "partial" && m4before === m4after,
    });
  }
};
