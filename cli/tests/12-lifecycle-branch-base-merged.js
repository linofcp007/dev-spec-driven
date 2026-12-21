"use strict";
// the feature merged into its base (1.45 BASE C11 / C11b, 1.46 BASE-M): fast-forward, --no-ff and squash — current, moved, same-tree —, uncommitted work behind, a treeless clone partial.

const fs = require("fs");
const path = require("path");
const { kit } = require("./12-lifecycle-branch.js");

// C11 / C11b, BASE-M (M3 reads C11b's run) — BASE rows of 12-lifecycle-branch.js until 1.59, moved verbatim (each finish --run now in-process, awaited); the
// kit (git isolated from the user's config, the CLI, the repositories' helpers) is that file's.
exports.run = async ({ skip, all, spawnIn, spawnAsync, tmp, require, __dirname }) => {
  const { hasGit, js, cli, B, g, sha, CHECK, fin, bc, baseWarn, onBase, write, commit, onMain, setup, objects, baseLine } = kit({ spawnIn, spawnAsync, tmp, require, __dirname });
  if (!hasGit) { skip("1.45 BASE C11 / C11b, 1.46 BASE-M: the git checks", "no git"); return; }
  {
    // C11: the feature fast-forwarded into main → current on both checkouts (the tip now IS the checked head); then a --no-ff merge of
    // the branch into main → moved; then finish --run ON main → current (the record's base, also while HEAD is on it).
    // C11b: the namesake — a branch still at main's old commit with its work only uncommitted, while main moved → behind.
    const p11 = setup("c11");
    commit(p11, { "b.js": "b\n" });
    const r11a = await fin(p11, true);
    g(p11, "switch", "-q", "main");
    g(p11, "merge", "-q", "--ff-only", "feature/pay");
    const ffTip = sha(p11, "main");
    const r11b = await fin(p11, false);
    g(p11, "switch", "-q", "feature/pay");
    const r11c = await fin(p11, false);
    commit(p11, { "f.js": "f\n" });
    await fin(p11, true);
    g(p11, "switch", "-q", "main");
    g(p11, "merge", "-q", "--no-ff", "-m", "merge feature/pay", "feature/pay");
    const r11d = await fin(p11, false);
    const r11e = await fin(p11, true);
    g(p11, "switch", "-q", "feature/pay");
    const p11b = setup("c11b");
    write(p11b, "w.js", "the work, uncommitted\n");
    onMain(p11b, { "c.js": "c\n" });
    const r11f = await fin(p11b, true);
    all("1.45 BASE C11 / C11b: a fast-forward into main reads current on both checkouts; a --no-ff merge into main reads moved; finish --run on main reads current; uncommitted work at main's old commit reads behind (got " +
      js({ r11a: bc(r11a), r11b: bc(r11b), r11c: bc(r11c), r11d: bc(r11d), r11e: bc(r11e), r11f: bc(r11f) }) + ")", {
      ffCurrent: !!bc(r11a) && bc(r11a).status === "current" && !!bc(r11b) && bc(r11b).status === "current" && bc(r11b).tip === ffTip && bc(r11b).runTip !== ffTip &&
        !!bc(r11c) && bc(r11c).status === "current",
      noFfMoved: !!bc(r11d) && bc(r11d).status === "moved",
      onMainCurrent: !!bc(r11e) && bc(r11e).status === "current" && bc(r11e).ref === "refs/heads/main" && baseWarn(r11e).length === 0,
      uncommittedBehind: !!bc(r11f) && bc(r11f).status === "behind" && bc(r11f).behind === 1,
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
    const onMainAt = async (x) => { g(pm, "update-ref", "refs/heads/main", x); return fin(pm, true); };
    const rm1 = await onMainAt(MM), recM1 = onBase(pm).ok;
    const rmt = await onMainAt(MT);
    const rm2 = await onMainAt(SQ);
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
    const rm4 = await fin(cm4, true);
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
