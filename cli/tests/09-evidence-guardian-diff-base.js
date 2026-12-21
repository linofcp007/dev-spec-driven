"use strict";
// finish --run hands dev-guardian the feature's base (1.33): --diff-base for 3.8.0+, under every shell; a tag named like the base, a base holding HEAD (the start commit), uncommitted work, no record, a dangling origin/HEAD, on the default branch.

const fs = require("fs");
const path = require("path");
const MSG = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js")).msg; // a message checked against its i18n entry, not a pinned sentence (1.30)
const { spawnSync } = require("child_process");
const { kit } = require("./09-evidence-guardian.js");

// the 1.33 diff-base rows — rows of 09-evidence-guardian.js until 1.59, moved verbatim; the kit (the CLI, the fake dev-guardian, a
// project) is that file's.
exports.run = async ({ skip, all, runIn, spawnAsync, tmp, require, __dirname }) => {
  const { S, js, json, write, finishRun, fake, project, stateOf } = kit({ runIn, spawnAsync, tmp, require, __dirname });

  // 1.33: finish --run hands the launcher the feature's base in DEV_SPEC_DIFF_BASE — the branch it was created from (create --branch's
  // record, as refs/heads/<base>; its start commit when that branch already contains HEAD), else, without a record, the default branch
  // while HEAD is on another one — never skipped when it is HEAD's commit (review 6: dev-guardian reads the working tree, so the
  // uncommitted work is the change). A dev-guardian ≥ 3.8.0 (its plugin.json) gets
  // `--diff-base <ref>` (its test-integrity check) and the verdict says so; 3.7.1 runs exactly as before; on the default branch nothing is
  // passed and a value inherited from the shell is cleared; the same under every shell the stored command runs in. git only.
  {
    const cfg = path.join(tmp, "dg-db-gitconfig");
    fs.writeFileSync(cfg, "");
    const genv = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: cfg, HOME: tmp, XDG_CONFIG_HOME: tmp,
      GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com" };
    const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: genv });
    const hasGit = (() => { const g = git(tmp, "--version"); return !g.error && g.status === 0; })();
    if (hasGit) {
      // the fake dev-guardian above, installed as version `ver` (its .claude-plugin/plugin.json — what the launcher reads)
      const fakeAt = (ver) => {
        const dir = path.join(tmp, "dg-fake-" + ver);
        write(dir, "cli/dev-guardian.mjs", fs.readFileSync(fake, "utf8"));
        write(dir, ".claude-plugin/plugin.json", js({ name: "dev-guardian", version: ver }));
        return path.join(dir, "cli", "dev-guardian.mjs");
      };
      const f380 = fakeAt("3.8.0"), f371 = fakeAt("3.7.1");
      // dev-guardian 3.8.0's test-integrity check in miniature: with --diff-base <ref>, the files changed from <ref> to the WORKING
      // TREE (`git diff`, untracked files too — what dev-guardian reads); a test file holding test.only( is a high finding → exit 1
      const fTi = path.join(tmp, "dg-fake-ti", "cli", "dev-guardian.mjs");
      write(path.join(tmp, "dg-fake-ti"), ".claude-plugin/plugin.json", js({ name: "dev-guardian", version: "3.8.0" }));
      write(path.join(tmp, "dg-fake-ti"), "cli/dev-guardian.mjs", [
        "import fs from \"node:fs\";",
        "import { spawnSync } from \"node:child_process\";",
        "const a = process.argv.slice(2), i = a.indexOf(\"--diff-base\");",
        "if (process.env.FAKE_MARK) fs.writeFileSync(process.env.FAKE_MARK, a.join(\" \"));",
        "const lines = (...x) => (spawnSync(\"git\", x, { encoding: \"utf8\" }).stdout || \"\").split(\"\\n\").map((l) => l.trim()).filter(Boolean);",
        "const files = i < 0 ? [] : lines(\"diff\", \"--name-only\", a[i + 1]).concat(lines(\"ls-files\", \"--others\", \"--exclude-standard\"));",
        "const only = files.filter((f) => f.endsWith(\".test.js\") && fs.existsSync(f) && fs.readFileSync(f, \"utf8\").includes(\"test.only(\"));",
        "const blocking = only.map((f) => ({ fingerprint: f, tool: \"guardian-test-integrity\", severity: \"high\", category: \"quality\", title: \"focused test\", rule_id: \"test-only\", file_path: f, line_start: 1, fix_available: false }));",
        "process.stdout.write(JSON.stringify({ exit_code: blocking.length ? 1 : 0, coverage: \"full\", coverage_gaps: [], new_findings: blocking, blocking_findings: blocking, baseline_absent: false, tool_version: \"3.8.0\", baseline_status: \"present\" }) + \"\\n\");",
        "process.exitCode = blocking.length ? 1 : 0;",
        ""].join("\n"));
      const x = project("dg-diffbase", "en");
      S.initProject(x.p, [], undefined, { guardian: true });
      git(x.p, "-c", "init.defaultBranch=main", "init", "-q");
      git(x.p, "add", "-A");
      git(x.p, "commit", "-q", "-m", "init");
      const sha = (git(x.p, "rev-parse", "HEAD").stdout || "").trim();
      git(x.p, "switch", "-q", "-c", "feature/login");
      write(x.p, "src/extra.js", "module.exports = 1;\n"); // the feature's own commit: HEAD is past main
      git(x.p, "add", "src/extra.js");
      git(x.p, "commit", "-q", "-m", "feature work");
      const stf = path.join(x.p, ".specs", x.slug, ".state.json");
      const setRecord = (on) => { const st = json(fs.readFileSync(stf, "utf8")); if (on) st.branch = { name: "feature/login", base: "main", commit: sha, at: st.createdAt }; else delete st.branch; fs.writeFileSync(stf, JSON.stringify(st, null, 2)); };
      const mark = path.join(tmp, "dg-db-mark");
      const runWith = async (cliPath, extraEnv, extra) => {
        try { fs.rmSync(mark); } catch { /* none yet */ }
        const r = await finishRun(x.p, x.slug, { ...genv, DEV_GUARDIAN_CLI: cliPath, FAKE_EXIT: "0", FAKE_MARK: mark, ...(extraEnv || {}) }, extra);
        return { ...r, args: fs.existsSync(mark) ? fs.readFileSync(mark, "utf8") : null };
      };
      const LINE = MSG("en").guardian.diffBase("main");
      setRecord(true);
      const r38 = await runWith(f380), r37 = await runWith(f371, { DEV_SPEC_DIFF_BASE: "main" });
      const shells = (process.platform === "win32" ? ["cmd", "bash", "powershell", "pwsh"] : ["sh", "bash"]).filter((sh) => spawnSync(sh === "cmd" ? "cmd.exe" : sh, sh === "cmd" ? ["/c", "exit 0"] : sh === "bash" || sh === "sh" ? ["-c", "exit 0"] : ["-NoProfile", "-Command", "exit 0"], { timeout: 20000 }).status === 0);
      const bySh = [];
      for (const sh of shells) { const r = await runWith(f380, {}, ["--shell", sh]); bySh.push([sh, r.args]); }
      // review 5: a TAG named main at HEAD (rev-parse prefers refs/tags) is never the base — refs/heads/main is
      git(x.p, "tag", "main");
      const rTag = await runWith(f380);
      git(x.p, "tag", "-d", "main");
      // … and a base that already contains HEAD would hide the feature's commits: the start commit instead — main moved to HEAD
      // (`git branch -f main HEAD`) …
      git(x.p, "branch", "-f", "main", "HEAD");
      const rMoved = await runWith(f380);
      git(x.p, "branch", "-f", "main", sha);
      // … or the feature merged into main locally with --no-ff (main ≠ HEAD, but contains it)
      git(x.p, "switch", "-q", "main");
      git(x.p, "merge", "--no-ff", "-q", "-m", "merge feature/login", "feature/login");
      git(x.p, "switch", "-q", "feature/login");
      const rNoFf = await runWith(f380);
      git(x.p, "branch", "-f", "main", sha);
      // review 6: create --branch from main, the work left uncommitted, a test turned into test.only — base and start are HEAD's
      // commit, yet the base is passed: dev-guardian reads the uncommitted change, and the .only blocks
      git(x.p, "switch", "-q", "-c", "feature/dirty", "main");
      write(x.p, "tests/login.test.js", "test.only(\"logs in\", () => {});\n");
      const rDirty = await runWith(fTi);
      const dirtyCheck = stateOf(x).finishChecks.guardian;
      fs.rmSync(path.join(x.p, "tests"), { recursive: true, force: true });
      git(x.p, "switch", "-q", "feature/login");
      setRecord(false);
      const rDef = await runWith(f380);
      // a remote default renamed (origin/HEAD → a missing origin/master): the local main, never the dangling name
      git(x.p, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/master");
      const rDangling = await runWith(f380);
      git(x.p, "symbolic-ref", "--delete", "refs/remotes/origin/HEAD");
      // a fresh branch still at main's commit, no record: main is passed all the same (its uncommitted work is the change)
      git(x.p, "switch", "-q", "-c", "feature/fresh", "main");
      const rFresh = await runWith(f380);
      const freshCheck = stateOf(x).finishChecks.guardian;
      git(x.p, "switch", "-q", "main");
      const rMain = await runWith(f380, { DEV_SPEC_DIFF_BASE: "evil" });
      const PLAIN = "scan --project . --fail-on high --format json";
      const ends = (a, ref) => typeof a === "string" && a.endsWith("--format json --diff-base " + ref);
      const UNC = MSG("en").guardian.diffBaseUncommitted("main"); // (review 7: the base passed still contains HEAD — only the uncommitted work read)
      const wip = (r, chk) => r.out.includes(UNC) && !r.out.includes(LINE) && !!chk && !!chk.guardian && chk.guardian.diffBaseUncommitted === true;
      all("1.33 finish --run: the feature's recorded base reaches dev-guardian 3.8.0 as --diff-base refs/heads/main — the verdict says 'since main' — under " + shells.join(", ") + "; a tag named main never counts; main moved to HEAD or a --no-ff local merge of the feature → the start commit; base and start at HEAD with a test.only left uncommitted → the base is passed, the .only blocks and the verdict says only the uncommitted work was checked (stored); 3.7.1 gets the arguments as before (its value ignored); without a record the default branch while HEAD is elsewhere (the local one when origin/HEAD dangles), also at main's commit (uncommitted, said); on main nothing, an inherited DEV_SPEC_DIFF_BASE cleared (got " +
        js({ r38: [r38.args, r38.out.split("\n")[1]], r37: r37.args, bySh, rTag: rTag.args, rMoved: rMoved.args, rNoFf: rNoFf.args, rDirty: [rDirty.args, dirtyCheck && dirtyCheck.exitCode, rDirty.out.split("\n")[1]], rDef: rDef.args, rDangling: rDangling.args, rFresh: [rFresh.args, rFresh.out.split("\n")[1], freshCheck && freshCheck.guardian], rMain: rMain.args }) + ")", {
        recorded: ends(r38.args, "refs/heads/main") && r38.out.includes(LINE) && !r38.out.includes(UNC), // (finish itself refuses: the fixture's spec is still a template)
        older: r37.args === PLAIN && !r37.out.includes(LINE),
        shells: shells.length >= 1 && bySh.every(([, a]) => ends(a, "refs/heads/main")),
        tag: ends(rTag.args, "refs/heads/main"),
        moved: ends(rMoved.args, sha) && rMoved.out.includes(MSG("en").guardian.diffBase(sha)),
        noFf: ends(rNoFf.args, sha),
        dirtyOnlyBlocks: ends(rDirty.args, "refs/heads/main") && !!dirtyCheck && dirtyCheck.exitCode === 1 && wip(rDirty, dirtyCheck),
        byDefault: ends(rDef.args, "refs/heads/main"), dangling: ends(rDangling.args, "refs/heads/main"),
        fresh: ends(rFresh.args, "refs/heads/main") && wip(rFresh, freshCheck),
        onDefault: rMain.args === PLAIN && !rMain.out.includes("weakened"),
      });
    } else skip("1.33 finish --run's diff base", "git is not available");
  }
};
