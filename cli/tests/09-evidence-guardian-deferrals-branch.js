"use strict";
// deferral markers on the feature's own branch (1.45 review 2, R2R-2 / R2R-3; review 3, R3R-4): with main moved to it, on another branch at its commit or detached, every marker blocks; on main the split, a tag named like the base too; no _Implements:_ file.

const path = require("path");
const { kit } = require("./09-evidence-guardian.js");
const { deferralKit } = require("./09-evidence-guardian-deferrals.js");

// review 2's rows of the 1.45 deferral block — 09-evidence-guardian.js's until 1.59, moved verbatim; the kits are that file's and
// 09-evidence-guardian-deferrals.js's.
exports.run = async ({ skip, all, runIn, spawnAsync, tmp, require, __dirname }) => {
  const { S, js, json, write, finishRun } = kit({ runIn, spawnAsync, tmp, require, __dirname });
  const { git, hasGit, G, OUT, commit, setup, runIt } = deferralKit({ tmp, finishRun, S, write, json, js });
  if (!hasGit) { skip("1.45 review 2 (R2R-2 / R2R-3): finish --run on the feature's own branch", "git is not available"); return; }
  {
    // 1.45 review 2 (R2R-2 / R2R-3): the split holds only while HEAD is ON the recorded base. On the feature's own branch with main
    // moved to it by one git command (`git branch -f main HEAD`, `git update-ref refs/heads/main HEAD`), another branch at its commit
    // or a detached HEAD, every marker in the range blocks — the feature's own (src/pay.js) and one in a helper its tasks never name
    // (lib/helper.js); so does the plain branch case before (cli/run.js hands no `merged` on). On main at that commit: the split. A
    // feature whose tasks name no file (stated): on its branch everything blocks; on the base everything is the warning.
    const c = setup("dg-merged-onbranch", "// TODO the retry");
    commit(c.p, "lib/helper.js", "// TODO handle the timeout\nmodule.exports = 3;\n", "pay: a helper");
    const both = G.deferralBlocker("lib/helper.js:1, src/pay.js:1", c.slug);
    const C = {};
    C.branch = await runIt(c);
    git(c.p, "branch", "-f", "main", "HEAD");
    C.branchF = await runIt(c);
    git(c.p, "branch", "-f", "main", c.start);
    git(c.p, "update-ref", "refs/heads/main", "HEAD");
    C.updateRef = await runIt(c);
    git(c.p, "switch", "-q", "-c", "pay-copy");
    C.other = await runIt(c);
    git(c.p, "switch", "-q", "--detach", "feature/pay");
    C.detached = await runIt(c);
    git(c.p, "switch", "-q", "main");
    C.onMain = await runIt(c);
    // (1.45 review 3, R3R-4) …and once a tag named like the base exists (`git tag main`, made after the branch): `symbolic-ref --short`
    // says `heads/main` on main — the full name decides, the split stays
    git(c.p, "tag", "main", c.start);
    C.onMainTagged = await runIt(c);
    // no _Implements:_ at all: the tasks name no file
    const d = setup("dg-merged-noimpl", "// TODO the retry");
    write(path.join(d.p, ".specs", d.slug), "tasks.md", "- [x] 1. Build it\n");
    git(d.p, "branch", "-f", "main", "HEAD");
    C.noImplBranch = await runIt(d);
    git(d.p, "switch", "-q", "main");
    C.noImplMain = await runIt(d);
    const blocksAll = (r, ref) => js(r.blockers) === js([both]) && r.out.length === 0 && r.args.endsWith("--diff-base " + ref);
    all("1.45 review 2 (R2R-2 / R2R-3): finish --run on the feature's own branch with main moved to it (git branch -f / update-ref), on another branch at its commit or detached — every deferral marker in the range blocks (the feature's own and a helper its tasks never name); the plain branch case too; on main the split (the helper a warning) — also with a tag named like the base (review 3, R3R-4: full ref names); a feature with no _Implements:_ file: everything blocks on its branch, everything is the warning on main (got " +
      js({ C, start: c.start }) + ")", {
      branch: blocksAll(C.branch, "refs/heads/main"),
      branchF: blocksAll(C.branchF, c.start),
      updateRef: blocksAll(C.updateRef, c.start),
      otherBranch: blocksAll(C.other, c.start),
      detached: blocksAll(C.detached, c.start),
      onMain: js(C.onMain.blockers) === js([G.deferralBlocker("src/pay.js:1", c.slug)]) && js(C.onMain.out) === js([OUT("lib/helper.js:1")]) && C.onMain.args.endsWith("--diff-base " + c.start),
      onMainTagged: js(C.onMainTagged.blockers) === js([G.deferralBlocker("src/pay.js:1", c.slug)]) && js(C.onMainTagged.out) === js([OUT("lib/helper.js:1")]) && C.onMainTagged.args.endsWith("--diff-base " + c.start),
      noImplBranch: js(C.noImplBranch.blockers) === js([G.deferralBlocker("src/pay.js:1", d.slug)]) && C.noImplBranch.out.length === 0,
      noImplMain: C.noImplMain.blockers.length === 0 && js(C.noImplMain.out) === js([OUT("src/pay.js:1")]),
    });
  }
};
