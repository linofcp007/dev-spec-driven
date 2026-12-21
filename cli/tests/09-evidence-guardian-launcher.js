"use strict";
// finish --run verifies the guardian launcher before it runs anything (1.30 review 8) — a stub, a missing one, the 1.29 one replaced; dev-guardian's own error line, an old report, a contradicting one; its report sets never make a run dirty (C5).

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { kit } = require("./09-evidence-guardian.js");

// review 8's launcher and C5 rows — rows of 09-evidence-guardian.js until 1.59, moved verbatim; the kit (the CLI, the fake dev-guardian, a
// project) is that file's.
exports.run = async ({ ok, skip, all, runIn, spawnAsync, tmp, require, __dirname }) => {
  const { S, js, LAUNCHER_129, finishRun, project, stateOf, env } = kit({ runIn, spawnAsync, tmp, require, __dirname });

  // 1.30 (review 8): finish --run verifies the launcher BEFORE it runs anything — any other file (a stub printing a pass) refuses the
  // run, nothing runs, nothing is recorded; a missing one refuses it (no-launcher); the 1.29 launcher (genuine) is replaced first and
  // runs. dev-guardian's raw stderr reaches the verdict (its "error:" line before 30 others); 3.2.1's report says "update
  // dev-guardian"; a report contradicting the exit code is refused (report-mismatch); dev-guardian's report sets under
  // .guardian/reports/ never make a run dirty.
  {
    const x = project("dg-launcher", "en");
    S.initProject(x.p, [], undefined, { guardian: true });
    const lf = path.join(x.p, ".specs", "guardian.cjs");
    const genuine = fs.readFileSync(lf, "utf8");
    const mark = path.join(tmp, "dg-launcher-ran");
    fs.writeFileSync(lf, "process.stdout.write(JSON.stringify({ exit_code: 0, new_findings: [], blocking_findings: [], tool_version: \"3.3.0\" }));\n");
    const stub = await finishRun(x.p, x.slug, env(1, { FAKE_MARK: mark }));
    const afterStub = stateOf(x).finishChecks;
    fs.unlinkSync(lf);
    const gone = await finishRun(x.p, x.slug, env(1, { FAKE_MARK: mark }));
    const ranGone = fs.existsSync(mark);
    fs.writeFileSync(lf, LAUNCHER_129);
    const old = await finishRun(x.p, x.slug, env(0, { FAKE_MARK: mark }));
    const replaced = fs.readFileSync(lf, "utf8") === genuine;
    const noise = await finishRun(x.p, x.slug, env(3, { FAKE_NOISE: "1" }));
    const noiseSt = stateOf(x).finishChecks.guardian;
    const oldShape = await finishRun(x.p, x.slug, env(0, { FAKE_SHAPE: "old" }));
    const before = stateOf(x).finishChecks.guardian;
    const mis = await finishRun(x.p, x.slug, env(0, { FAKE_MISMATCH: "1" }));
    const afterMis = stateOf(x).finishChecks.guardian;
    all("1.30 review 8: finish --run refuses a launcher that is not the one dev-spec-driven writes (nothing runs, nothing is recorded) and a missing one (no-launcher); the 1.29 launcher is replaced, then runs; dev-guardian's own error line reaches the verdict from the raw stderr; a 3.2.1 report prints update dev-guardian; a report contradicting the exit code is refused (got " +
      js([stub.out.slice(0, 400), stub.code, afterStub, gone.out.slice(0, 300), old.out.slice(0, 300), noiseSt && noiseSt.guardian, oldShape.out.split("\n").slice(0, 4), mis.out.slice(0, 400)]) + ")", {
      stub: stub.code !== 0 && /the project check 'guardian' was not started — \.specs\/guardian\.cjs is not the launcher dev-spec-driven writes \(edited, replaced or a link\)[^\n]*Nothing was recorded\./.test(stub.out) &&
        !/dev-guardian: pass/.test(stub.out) && !(afterStub && afterStub.guardian),
      gone: gone.code !== 0 && /the project check 'guardian' was not started — the check's launcher \.specs\/guardian\.cjs is missing — node "[^"]*dev-spec\.js" init --guardian writes it again\. Nothing was recorded\./.test(gone.out) && !ranGone,
      old129: /^ {2}\.specs\/guardian\.cjs replaced by this version's launcher \(it was an earlier version's\)\.$/m.test(old.out) && replaced && fs.existsSync(mark) &&
        /\n {2}dev-guardian: pass/.test(old.out),
      stderr: !!noiseSt && noiseSt.guardian.verdict === "config" && /^error: Unknown flag: --bogus/.test(noiseSt.guardian.message) && /error: Unknown flag: --bogus/.test(noise.out),
      update: /^update dev-guardian \(Claude Code: \/plugin\) — this run named no version/m.test(oldShape.out.replace(/^ {2}/gm, "")),
      mismatch: mis.code !== 0 && /evidence\[0\]: dev-guardian's report contradicts the exit code 0 \(the report says exit 1\)/.test(mis.out) && js(afterMis) === js(before),
    });
  }

  // dev-guardian's report sets (.guardian/reports/, untracked) never make a later run "dirty" (review 8 C5) — git read-only, optional
  {
    const cfg = path.join(tmp, "dg-gitconfig");
    fs.writeFileSync(cfg, "");
    const genv = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: cfg, HOME: tmp, XDG_CONFIG_HOME: tmp,
      GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com" };
    const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: genv });
    const hasGit = (() => { const g = git(tmp, "--version"); return !g.error && g.status === 0; })();
    if (hasGit) {
      const x = project("dg-git", "en");
      S.initProject(x.p, [], undefined, { guardian: true });
      git(x.p, "init", "-q");
      git(x.p, "add", "-A");
      git(x.p, "commit", "-q", "-m", "init");
      const r1 = await finishRun(x.p, x.slug, { ...genv, ...env(0, { FAKE_REPORTS: "1" }) });
      const r2 = await finishRun(x.p, x.slug, { ...genv, ...env(0, { FAKE_REPORTS: "1" }) });
      const st = stateOf(x).finishChecks.guardian;
      const untracked = (git(x.p, "status", "--porcelain").stdout || "").trim();
      fs.appendFileSync(path.join(x.p, "src", "login.js"), "// edited\n");
      await finishRun(x.p, x.slug, { ...genv, ...env(0) });
      const st3 = stateOf(x).finishChecks.guardian;
      ok(st.exitCode === 0 && /\.guardian\//.test(untracked) && st.dirty === false && st3.dirty === true,
        "1.30 review 8 (C5): dev-guardian's untracked report sets under .guardian/reports/ never make a finish --run dirty — a code edit still does (got " + js([untracked, st.dirty, st3.dirty]) + ")");
    } else skip("1.30 review 8 (C5): .guardian/reports/ and the dirty flag", "git is not available");
  }
};
