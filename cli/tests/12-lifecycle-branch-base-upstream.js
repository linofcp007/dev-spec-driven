"use strict";
// the base's upstream as of the last fetch before the checks ran (1.46 BASE-U U1–U6 / U8 / E-U3): commits neither the base nor the branch has — warned, in the summary; pulled, merged, diverged, none, gone, local.

const path = require("path");
const { kit } = require("./12-lifecycle-branch.js");

// BASE-U — BASE rows of 12-lifecycle-branch.js until 1.59, moved verbatim (each finish --run now in-process, awaited); the
// kit (git isolated from the user's config, the CLI, the repositories' helpers) is that file's.
exports.run = async ({ skip, all, spawnIn, spawnAsync, tmp, require, __dirname }) => {
  const { hasGit, js, S, B, g, sha, fin, bc, baseWarn, onBase, commit, setup, baseLine } = kit({ spawnIn, spawnAsync, tmp, require, __dirname });
  if (!hasGit) { skip("1.46 BASE-U: the git checks", "no git"); return; }
  {
    // 1.46 BASE-U: the base's upstream, as of the last fetch before the checks ran. ONE team fixture — a bare origin (file://), a mate's
    // clone that pushes two commits, the work repository where the feature runs; each row sets main, origin/main and the feature's
    // branch itself (update-ref, reset --hard), so no row depends on the one before it (U8 reads U1's record, on purpose).
    const upWarn = (r) => (r.j.warnings || []).filter((w) => w.includes("upstream, as of the last fetch before the checks ran"));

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
    const ru1 = await fin(pu, true);
    const ru1n = await fin(pu, false), engU1 = S.finishFeature(pu, "pay");
    g(pu, "update-ref", "refs/heads/main", O2); // U8: the user follows the note — main pulled (fast-forward to origin/main)
    const ru8 = await fin(pu, false);
    put(O2, O2, F1);
    const ru2 = await fin(pu, true);
    put(I0, O2, FM);
    const ru3 = await fin(pu, true);
    put(L3, O2, F1);
    const ru4 = await fin(pu, true);
    const w4 = ru4.j.warnings || [];
    g(pu, "branch", "-q", "--unset-upstream", "main");
    put(I0, O2, F1);
    const ru5a = await fin(pu, true), rec5a = onBase(pu).ok;
    g(pu, "branch", "-q", "--set-upstream-to=origin/main", "main");
    g(pu, "update-ref", "-d", "refs/remotes/origin/main");
    put(I0, null, F1);
    const ru5b = await fin(pu, true), rec5b = onBase(pu).ok;
    g(pu, "update-ref", "refs/remotes/origin/main", O2);
    g(pu, "branch", "-q", "--set-upstream-to=u-local", "main");
    put(I0, O2, F1);
    const ru6 = await fin(pu, true), rec6 = onBase(pu).ok;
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
  }
};
