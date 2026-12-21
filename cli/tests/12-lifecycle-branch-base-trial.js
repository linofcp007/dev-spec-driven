"use strict";
// finish --run's trial merge of the base (1.45 BASE C10, C12, C13): the conflicting files named (the first 20), the checkout untouched and no hook run, an unrelated base git refuses.

const fs = require("fs");
const path = require("path");
const { kit } = require("./12-lifecycle-branch.js");

// C10, C12, C13 — BASE rows of 12-lifecycle-branch.js until 1.59, moved verbatim (each finish --run now in-process, awaited); the
// kit (git isolated from the user's config, the CLI, the repositories' helpers) is that file's.
exports.run = async ({ skip, all, spawnIn, spawnAsync, tmp, require, __dirname }) => {
  const { hasGit, js, st, B, g, sha, fin, bc, baseWarn, write, commit, onMain, setup } = kit({ spawnIn, spawnAsync, tmp, require, __dirname });
  if (!hasGit) { skip("1.45 BASE C10, C12, C13: the git checks", "no git"); return; }
  {
    // C10: the same lines changed on both sides of 22 files → behind 1, the first 20 conflicting files by name (never the tree id merge-tree
    // prints first) and conflictsMore 2, named in the warning
    const many = Object.fromEntries(Array.from({ length: 22 }, (_, i) => ["c" + String(i + 1).padStart(2, "0") + ".txt", "base\n"]));
    const p10 = setup("c10", many);
    commit(p10, Object.fromEntries(Object.keys(many).map((f) => [f, "feature\n"])));
    onMain(p10, Object.fromEntries(Object.keys(many).map((f) => [f, "main\n"])));
    const r10 = await fin(p10, true);
    const want = Object.keys(many).slice(0, 20);
    all("1.45 BASE C10: 22 files both sides changed → conflicts = the first 20 file names, conflictsMore 2, said in the warning (got " + js([bc(r10), baseWarn(r10)]) + ")", {
      names: !!bc(r10) && js(bc(r10).conflicts) === js(want) && bc(r10).conflictsMore === 2 && bc(r10).behind === 1,
      warned: js(baseWarn(r10)) === js([B.baseBehind("main", 1, want, 2, "", "pay")]) && /merging it conflicts in c01\.txt, .* and 2 more:/.test(baseWarn(r10)[0] || ""),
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
    const r12 = await fin(p12, true);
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
      const r13 = await fin(p13, true);
      all("1.45 BASE C13: an orphan base → unknown git, the conflicts not checked and why (got " + js([bc(r13), baseWarn(r13)]) + ")", {
        git: !!bc(r13) && bc(r13).status === "behind" && bc(r13).unknown === "git" && bc(r13).ref === "refs/heads/other" && js(bc(r13).conflicts) === "[]",
        said: js(baseWarn(r13)) === js([B.baseBehind("other", bc(r13) ? bc(r13).behind : 0, [], 0, B.baseWhy.git, "pay")]),
      });
    } else skip("1.45 BASE C13: an orphan base → unknown git", "this git's merge-tree merges unrelated histories (exit != 128)");
  }
};
