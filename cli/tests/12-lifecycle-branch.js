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
    () => /▲ git switch -c zz\/clash failed: .+ — the branch is recorded; run the command once that is fixed\./.test(df.out),
    () => current(repo) === "main", () => st(repo, "clash").branch.name === "zz/clash", () => dfJ.code === 1, () => dfR, () => dfR.ok === true,
    () => dfR.branch.kept === true, () => dfR.branch.switched === false, () => typeof dfR.branch.error === "string",
    () => dfR.branch.error.length > 0,
  ]);

  // git missing (not on PATH): the engine reads the repository's files and records the branch; the CLI can't switch — exit 1, the command printed
  const noGitEnv = { ...env, PATH: path.dirname(process.execPath), Path: path.dirname(process.execPath) };
  const probe = spawnSync("git", ["--version"], { encoding: "utf8", env: noGitEnv });
  if (probe.error) {
    const gm = cli(["create", "No tool", "core", "--branch", "--project", repo], noGitEnv);
    ok(gm.code === 1 && /▲ git could not run here — the branch is recorded but was not created: git switch -c feature\/no-tool/.test(gm.out) &&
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
    commit(src, { ".gitignore": ".specs/\n", "a.js": "one\ntwo\nthree\n" }, "init");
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
    const r14 = partialRun(c14);
    const c14b = path.join(tmp, "base-full");
    g(tmp, "clone", "-q", url, c14b);
    commit(src, { "x.js": "x\n" }, "another commit");
    g(c14b, "fetch", "-q", "--filter=blob:none", "origin");
    const promisor = g(c14b, "config", "--get", "remote.origin.promisor").stdout.trim(), ext = g(c14b, "config", "--get", "extensions.partialClone").status;
    const r14b = partialRun(c14b);
    all("1.45 BASE C14 / C14b: a blobless clone and a full clone that fetched with --filter read partial (no trial merge, no fetch: the object count unchanged) (got " +
      js({ r14: [bc(r14.r), r14.before, r14.after], r14b: [bc(r14b.r), r14b.before, r14b.after, promisor, ext] }) + ")", {
      blobless: !!bc(r14.r) && bc(r14.r).status === "behind" && bc(r14.r).unknown === "partial" && Number.isFinite(r14.before) && r14.before === r14.after,
      promisorOnly: promisor === "true" && ext !== 0 && !!bc(r14b.r) && bc(r14b.r).unknown === "partial" && Number.isFinite(r14b.before) && r14b.before === r14b.after,
      said: (bc(r14.r) ? baseWarn(r14.r) : []).some((w) => w.includes("(conflicts not checked: " + B.baseWhy.partial + ")")),
    });
  }
};
