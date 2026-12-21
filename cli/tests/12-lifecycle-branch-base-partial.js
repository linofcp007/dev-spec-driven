"use strict";
// a clone that may fetch lazily (1.45 BASE C14 / C14b, 1.46 U7): a blobless clone, and a full clone that fetched with --filter, read partial — no trial merge, no fetch; the base's upstream read there too.

const fs = require("fs");
const path = require("path");
const { kit } = require("./12-lifecycle-branch.js");

// C14 / C14b — BASE rows of 12-lifecycle-branch.js until 1.59, moved verbatim (each finish --run now in-process, awaited); the
// kit (git isolated from the user's config, the CLI, the repositories' helpers) is that file's.
exports.run = async ({ skip, all, spawnIn, spawnAsync, tmp, require, __dirname }) => {
  const { hasGit, js, cli, B, g, CHECK, fin, bc, baseWarn, commit, objects } = kit({ spawnIn, spawnAsync, tmp, require, __dirname });
  if (!hasGit) { skip("1.45 BASE C14 / C14b: the git checks", "no git"); return; }
  {
    // C14 / C14b: a clone that may fetch lazily — a blobless clone, or a full clone that later ran `fetch --filter=blob:none` (only
    // remote.origin.promisor says so) — reads partial: no trial merge, so no network fetch; the clone's object count is unchanged
    const src = path.join(tmp, "base-src");
    fs.mkdirSync(src, { recursive: true });
    g(src, "-c", "init.defaultBranch=main", "init", "-q");
    g(src, "config", "uploadpack.allowFilter", "true");
    commit(src, { "old.txt": "an older blob\n" }, "an older commit"); // (1.46: a blob only in history — a blobless clone has fewer objects)
    commit(src, { ".gitignore": ".specs/\n", "a.js": "one\ntwo\nthree\n", "old.txt": "the current one\n" }, "init");
    const url = "file://" + (src.startsWith("/") ? "" : "/") + src.split(path.sep).join("/");

    const partialRun = async (dst) => {
      cli(["init", "--check", "ok=" + CHECK, "--project", dst]);
      cli(["create", "Pay", "core", "--branch", "--project", dst]);
      commit(dst, { "a.js": "ONE\ntwo\nthree\n" }, "the feature changes line 1");
      commit(src, { "a.js": "one\ntwo\nTHREE-" + path.basename(dst) + "\n" }, "main changes line 3");
      g(dst, "fetch", "-q", "origin");
      g(dst, "branch", "-f", "main", "origin/main");
      const before = objects(dst);
      const r = await fin(dst, true);
      return { r, before, after: objects(dst) };
    };
    const c14 = path.join(tmp, "base-blobless");
    g(tmp, "clone", "-q", "--filter=blob:none", url, c14);
    const c14full = path.join(tmp, "base-blobless-twin");
    g(tmp, "clone", "-q", url, c14full);
    const c14partial = [g(c14, "config", "--get", "remote.origin.promisor").stdout.trim(), objects(c14), objects(c14full)];
    const r14 = await partialRun(c14);
    const c14b = path.join(tmp, "base-full");
    g(tmp, "clone", "-q", url, c14b);
    commit(src, { "x.js": "x\n" }, "another commit");
    g(c14b, "fetch", "-q", "--filter=blob:none", "origin");
    const promisor = g(c14b, "config", "--get", "remote.origin.promisor").stdout.trim(), ext = g(c14b, "config", "--get", "extensions.partialClone").status;
    const r14b = await partialRun(c14b);
    all("1.45 BASE C14 / C14b: a blobless clone and a full clone that fetched with --filter read partial (no trial merge, no fetch: the object count unchanged); 1.46 U7: the base's upstream is read there too with no fetch, the blobless clone asserted partial first (promisor, fewer objects than a full clone) (got " +
      js({ r14: [bc(r14.r), r14.before, r14.after, c14partial], r14b: [bc(r14b.r), r14b.before, r14b.after, promisor, ext] }) + ")", {
      partialFirst: c14partial[0] === "true" && Number.isFinite(c14partial[1]) && c14partial[1] < c14partial[2],
      upstreamRead: !!bc(r14.r) && !!bc(r14.r).upstream && bc(r14.r).upstream.ref === "refs/remotes/origin/main" && Number.isSafeInteger(bc(r14.r).upstream.beyond) &&
        r14.before === r14.after,
      blobless: !!bc(r14.r) && bc(r14.r).status === "behind" && bc(r14.r).unknown === "partial" && Number.isFinite(r14.before) && r14.before === r14.after,
      promisorOnly: promisor === "true" && ext !== 0 && !!bc(r14b.r) && bc(r14b.r).unknown === "partial" && Number.isFinite(r14b.before) && r14b.before === r14b.after,
      said: (bc(r14.r) ? baseWarn(r14.r) : []).some((w) => w.includes("(conflicts not checked: " + B.baseWhy.partial + ")")),
    });
  }
};
