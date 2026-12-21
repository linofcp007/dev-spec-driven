"use strict";
// finish --run's base record against the base's tip read from the refs files (1.45 BASE C9 / C15 / §3.6, C9b / C9c; 1.46 BASE-S): behind, current, moved — packed and loose refs, symrefs, a linked worktree; the CLI's --json is spec_finish.

const fs = require("fs");
const path = require("path");
const { kit } = require("./12-lifecycle-branch.js");

// C9 / C15 / §3.6, C9b / C9c, BASE-S — BASE rows of 12-lifecycle-branch.js until 1.59, moved verbatim (each finish --run now in-process, awaited); the
// kit (git isolated from the user's config, the CLI, the repositories' helpers) is that file's.
exports.run = async ({ skip, all, spawnIn, spawnAsync, tmp, require, __dirname }) => {
  const { hasGit, js, env, cli, S, E, B, g, sha, CHECK, fin, bc, baseWarn, onBase, write, commit, onMain, setup } = kit({ spawnIn, spawnAsync, tmp, require, __dirname });
  if (!hasGit) { skip("1.45 BASE C9 / C15 / §3.6, C9b / C9c, 1.46 BASE-S: the git checks", "no git"); return; }
  {
    // C9: main moves → behind 1 (no conflict, the warning); `git merge main` → current; main moves again → `finish` (no run) moved.
    // C15: that finish --json is the engine's finish (spec_finish) on the same record. §3.6: after the merge, a guardian check's
    // --diff-base (the fake dev-guardian 3.21 the launcher runs) names baseCheck.ref.
    const p9 = setup("c9");
    commit(p9, { "b.js": "b\n" }, "the feature's own work");
    onMain(p9, { "c.js": "c\n" });
    const main1 = sha(p9, "main"), head1 = sha(p9, "HEAD");
    const r9a = await fin(p9, true);
    const rec9a = onBase(p9).ok;
    g(p9, "merge", "-q", "--no-edit", "main");
    const r9b = await fin(p9, true);
    const fakeRoot = path.join(tmp, "base-dg-fake"), mark = path.join(tmp, "base-dg-mark");
    write(fakeRoot, ".claude-plugin/plugin.json", js({ name: "dev-guardian", version: "3.21.0" }));
    write(fakeRoot, "cli/dev-guardian.mjs", ["import fs from \"node:fs\";", "if (process.env.FAKE_MARK) fs.writeFileSync(process.env.FAKE_MARK, process.argv.slice(2).join(\" \"));",
      "process.stdout.write(JSON.stringify({ exit_code: 0, coverage: \"full\", coverage_gaps: [], new_findings: [], blocking_findings: [], baseline_absent: false, tool_version: \"3.21.0\", baseline_status: \"present\" }) + \"\\n\");", ""].join("\n"));
    cli(["init", "--guardian", "--project", p9]);
    const r9p = await fin(p9, true, { ...env, DEV_GUARDIAN_CLI: path.join(fakeRoot, "cli", "dev-guardian.mjs"), FAKE_MARK: mark });
    const dgArgs = fs.existsSync(mark) ? fs.readFileSync(mark, "utf8") : "";
    cli(["init", "--guardian", "off", "--project", p9]);
    const main2 = sha(p9, "main");
    onMain(p9, { "d.js": "d\n" });
    const main3 = sha(p9, "main");
    const r9c = await fin(p9, false);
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
    const r9d = await fin(p9, true);
    const endTip = sha(p9, "main");
    cli(["init", "--check", "ok=" + CHECK, "--project", p9]);
    g(p9, "merge", "-q", "--no-edit", "main");
    const common = path.join(p9, ".git");
    const shapes = [];
    const same = (label, ref) => shapes.push([label, E.gitRefSha(common, ref), sha(p9, ref)]);
    same("loose", "refs/heads/feature/pay");
    const r9e = await fin(p9, true);
    g(p9, "pack-refs", "--all");
    same("packed only", "refs/heads/main");
    onMain(p9, { "e.js": "e\n" });
    const looseOver = fs.existsSync(path.join(common, "refs", "heads", "main")) && /refs\/heads\/main$/m.test(fs.readFileSync(path.join(common, "packed-refs"), "utf8"));
    same("loose over stale packed", "refs/heads/main");
    const r9f = await fin(p9, false);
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
    const rs1 = await fin(ps, true);
    const runTipS1 = sha(ps, "master");
    g(ps, "update-ref", "refs/heads/master", String(g(ps, "commit-tree", sha(ps, "master^{tree}"), "-p", "master", "-m", "master moves").stdout || "").trim());
    const masterNow = sha(ps, "master");
    const rs2 = await fin(ps, false);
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
  }
};
