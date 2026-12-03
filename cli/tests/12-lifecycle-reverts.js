"use strict";
// Reverts after a finish (1.45, TRUST T3) on real git: `metrics` reads git (revertFacts) — a merged, finished feature reverted is 1 of 1 taken away (a project in a repository's subfolder too), a Reapply marks it finished again, an ignored .state.json reads no data, a code-only revert after the finish is listed for the project and the feature, outside a repository null + its note, a PT project's lines in PT; the retro is the same bytes with or without git.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = ({ ok, all, skip, spawnIn, tmp }) => {
  const js = JSON.stringify;
  const I = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js"));
  const S = require(path.join(__dirname, "..", "..", "mcp", "lib", "spec.js"));
  const M = (l) => I.msg(l || "en").metrics;
  // a message by key — one the engine lacks (the parent commit) reads as a sentinel, so every row runs and fails there
  const say = (l, k, ...a) => { const v = M(l)[k]; return typeof v === "function" ? v(...a) : v === undefined ? "<no metrics." + k + ">" : v; };
  // git isolated from the user's config (an empty global file, no system file, HOME / USERPROFILE in tmp, inherited GIT_* dropped)
  const home = path.join(tmp, "rvt-home");
  fs.mkdirSync(home, { recursive: true });
  const cfg = path.join(home, "empty.gitconfig");
  fs.writeFileSync(cfg, "");
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^GIT_/i.test(k)) env[k] = v;
  Object.assign(env, { GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: "1", HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_TERMINAL_PROMPT: "0",
    GIT_AUTHOR_NAME: "Dev", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "Dev", GIT_COMMITTER_EMAIL: "dev@example.com" });
  let clock = Date.parse("2026-11-01T10:00:00Z");
  const git = (cwd, ...a) => {
    clock += 60000;
    const d = new Date(clock).toISOString();
    const r = spawnSync("git", a, { cwd, env: { ...env, GIT_AUTHOR_DATE: d, GIT_COMMITTER_DATE: d }, encoding: "utf8" });
    return { ok: !r.error && r.status === 0, out: r.stdout || "", err: r.stderr || "" };
  };
  if (!git(tmp, "--version").ok) { skip("1.45 reverts on real git", "no git"); return; }
  const W = (dir, rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  const cli = (args, p) => { const r = spawnIn([...args, "--project", p], { env }); return { out: (r.stdout || "") + (r.stderr || ""), stdout: r.stdout || "", code: r.status }; };
  const jsonOf = (s) => { try { return JSON.parse(s); } catch { return null; } };
  // a repository (the project in `sub` of it), a feature finished on its branch and merged --no-ff into main; → { repo, p, merge }
  const shipped = (name, { sub = "", lang = "en", ignoreState = false } = {}) => {
    const repo = path.join(tmp, "rvt-" + name);
    fs.mkdirSync(repo, { recursive: true });
    git(repo, "-c", "init.defaultBranch=main", "init", "-q");
    const p = sub ? path.join(repo, sub) : repo;
    cli(["init", "core", "--lang", lang], p);
    if (ignoreState) W(repo, ".gitignore", ".specs/*/.state.json\n" + (sub ? sub + "/.specs/*/.state.json\n" : ""));
    git(repo, "add", "-A"); git(repo, "commit", "-q", "-m", "init");
    git(repo, "switch", "-q", "-c", "feat/alpha");
    cli(["create", "Alpha"], p);
    git(repo, "add", "-A"); git(repo, "commit", "-q", "-m", "spec(alpha): plan");
    W(p, "src/a.js", "a1\n");
    git(repo, "add", "-A"); git(repo, "commit", "-q", "-m", "feat(alpha): task 1");
    const sp = path.join(p, ".specs", "alpha", ".state.json");
    const st = JSON.parse(fs.readFileSync(sp, "utf8"));
    st.finished = { at: new Date(clock + 30000).toISOString(), files: { "src/a.js": "0".repeat(40) } };
    fs.writeFileSync(sp, js(st, null, 2));
    git(repo, "add", "-A"); git(repo, "commit", "-q", "-m", "chore(alpha): finish");
    git(repo, "switch", "-q", "main"); git(repo, "merge", "-q", "--no-ff", "-m", "Merge feat/alpha", "feat/alpha");
    return { repo, p, merge: git(repo, "rev-parse", "HEAD").out.trim() };
  };

  { // a merge revert takes the finish away — the project at the repository's root and in a subfolder (paths read --relative)
    const A = shipped("merge");
    git(A.repo, "revert", "--no-edit", "-m", "1", A.merge);
    const r = jsonOf(cli(["metrics", "--json"], A.p).stdout) || {};
    const B = shipped("sub", { sub: "app" });
    // + an ARCHIVED finished feature, committed: its state (.specs/_archive/beta/.state.json) is tracked — in the denominator
    cli(["create", "Beta"], B.p);
    const bsp = path.join(B.p, ".specs", "beta", ".state.json");
    const bst = JSON.parse(fs.readFileSync(bsp, "utf8"));
    bst.finished = { at: new Date(clock).toISOString(), files: {} };
    fs.writeFileSync(bsp, js(bst, null, 2));
    cli(["feature", "archive", "beta"], B.p);
    git(B.repo, "add", "-A"); git(B.repo, "commit", "-q", "-m", "chore(beta): finished and archived");
    git(B.repo, "revert", "--no-edit", "-m", "1", B.merge);
    const rb = jsonOf(cli(["metrics", "--json"], B.p).stdout) || {};
    const lines = cli(["metrics"], A.p).out;
    all("1.45 reverts (real git): a finished feature merged --no-ff then reverted (-m 1) — its folder gone — is 1 of 1 taken away on main, from the repository's root and from a project in its subfolder (there with an archived finished feature committed beside it: 1 of 2); the CLI line names the rate and the feature (got " +
      js({ a: r.reverts && [r.reverts.rate, r.reverts.taken], b: rb.reverts && rb.reverts.rate, lines }) + ")", {
      root: js(r.reverts && r.reverts.rate) === js({ taken: 1, finished: 1, pct: 100, atLeast: false }) && r.reverts.ref === "main" &&
        js(r.reverts.taken.map((x) => [x.feature, x.finishedAgain, /^Revert "Merge feat\/alpha"$/.test(x.revert.subject)])) === js([["alpha", false, true]]),
      sub: js(rb.reverts && rb.reverts.rate) === js({ taken: 1, finished: 2, pct: 50, atLeast: false }) && fs.existsSync(path.join(B.p, ".specs", "_archive", "beta", ".state.json")),
      line: lines.includes(say("en", "revertsRate", 1, 1, 100, "main", false)) && /taken away: alpha — [0-9a-f]{7}, /.test(lines),
    });
  }

  { // a Reapply (the revert reverted): the feature is finished again — still 1 of 1, marked, never left out
    const C = shipped("reapply");
    git(C.repo, "revert", "--no-edit", "-m", "1", C.merge);
    git(C.repo, "revert", "--no-edit", git(C.repo, "rev-parse", "HEAD").out.trim());
    const r = jsonOf(cli(["metrics", "--json"], C.p).stdout) || {};
    all("1.45 reverts (real git): reverted, then the revert reverted (`Reapply`) — 1 of 1 taken away, the feature marked finished again (got " + js(r.reverts) + ")", {
      rate: js(r.reverts && r.reverts.rate) === js({ taken: 1, finished: 1, pct: 100, atLeast: false }),
      mark: r.reverts && js(r.reverts.taken.map((x) => [x.feature, x.finishedAgain])) === js([["alpha", true]]),
      line: cli(["metrics"], C.p).out.includes("(" + say("en", "finishedAgain") + ")"),
    });
  }

  { // .specs/*/.state.json ignored by the team: the revert can't take the finish away — no data, never "0 of 1"
    const D = shipped("ignored", { ignoreState: true });
    git(D.repo, "revert", "--no-edit", "-m", "1", D.merge);
    const r = jsonOf(cli(["metrics", "--json"], D.p).stdout) || {};
    all("1.45 reverts (real git): with the state files git-ignored the rate is no data (`no-state`), whatever the walk finds finished on disk (got " + js(r.reverts) + ")", {
      noData: r.reverts && r.reverts.rate === null && r.reverts.reason === "no-state" && fs.existsSync(path.join(D.p, ".specs", "alpha", ".state.json")),
      line: cli(["metrics"], D.p).out.includes(say("en", "revertsNoState", "main")),
    });
  }

  { // a code-only revert after the finish: listed for the project and the feature (β), never counted; the retro is the same bytes
    const F = shipped("code");
    const t1 = git(F.repo, "log", "--format=%H", "-1", "--grep=task 1", "feat/alpha").out.trim();
    git(F.repo, "revert", "--no-edit", t1);
    const r = jsonOf(cli(["metrics", "--json"], F.p).stdout) || {};
    const rf = jsonOf(cli(["metrics", "alpha", "--json"], F.p).stdout) || {};
    const retroCli = cli(["metrics", "alpha", "--write"], F.p);
    const retroFile = path.join(F.p, ".specs", "alpha", "retro.md");
    const withGit = fs.existsSync(retroFile) ? fs.readFileSync(retroFile, "utf8") : null;
    fs.rmSync(retroFile, { force: true });
    S.metrics(F.p, "alpha", { write: true }); // the engine with no git (as over MCP)
    const without = fs.existsSync(retroFile) ? fs.readFileSync(retroFile, "utf8") : null;
    all("1.45 reverts (real git): a revert of a finished feature's code after its finish lists it (project `touched`, the feature's `touched`) and counts nothing (still finished, its state tracked: 0 of 1); its retro.md is the same bytes with or without git (got " +
      js({ rate: r.reverts && r.reverts.rate, touched: r.reverts && r.reverts.touched, feature: rf.reverts, retro: [retroCli.code, !!withGit, withGit === without] }) + ")", {
      project: r.reverts && js(r.reverts.rate) === js({ taken: 0, finished: 1, pct: 0, atLeast: false }) &&
        js(r.reverts.touched.map((x) => [x.feature, x.reverts.length, x.files])) === js([["alpha", 1, 1]]) && /^Revert "feat\(alpha\): task 1"$/.test(r.reverts.touched[0].reverts[0].subject),
      feature: rf.reverts && rf.reverts.files === 1 && rf.reverts.touched.length === 1 && rf.reverts.touched[0].hash === r.reverts.touched[0].reverts[0].hash,
      retro: retroCli.code === 0 && withGit != null && withGit === without,
    });
  }

  { // (1.45 review 1, R1-TRUST-03's M9) only HEAD's history: a revert on a branch never merged into main takes nothing on main
    const G = shipped("side");
    git(G.repo, "switch", "-q", "-c", "wip/undo");
    git(G.repo, "revert", "--no-edit", "-m", "1", G.merge);
    git(G.repo, "switch", "-q", "main");
    const r = jsonOf(cli(["metrics", "--json"], G.p).stdout) || {};
    all("1.45 review 1 (real git): a revert on a side branch never merged is not in main's history — main reads 0 of 1 with nothing read (got " + js(r.reverts) + ")", {
      premise: git(G.repo, "log", "--format=%s", "-1", "wip/undo").out.trim() === "Revert \"Merge feat/alpha\"",
      main: !!r.reverts && r.reverts.ref === "main" && r.reverts.read === 0 && js(r.reverts.rate) === js({ taken: 0, finished: 1, pct: 0, atLeast: false }) &&
        r.reverts.taken.length === 0,
    });
  }

  { // outside a repository: null + the no-repository note (the same as over MCP); a PT project's lines in PT
    const N = path.join(tmp, "rvt-norepo");
    cli(["init", "core"], N);
    const inGit = git(N, "rev-parse", "--is-inside-work-tree").ok;
    const P = shipped("pt", { lang: "pt" });
    git(P.repo, "revert", "--no-edit", "-m", "1", P.merge);
    const pt = cli(["metrics"], P.p).out;
    if (!inGit) {
      const r = jsonOf(cli(["metrics", "--json"], N).stdout) || {};
      all("1.45 reverts (real git): outside a repository `reverts: null` + the no-repository note, its line printed (got " + js([r.reverts, r.revertsNote]) + ")", {
        json: "reverts" in r && r.reverts === null && r.revertsNote === (M().revertsUnread || {})["no-repo"],
        line: cli(["metrics"], N).out.includes((M().revertsUnread || {})["no-repo"]),
      });
    } else skip("1.45 reverts: outside a repository", "tmp sits inside a repository");
    ok(pt.includes(say("pt", "revertsRate", 1, 1, 100, "main", false)), "1.45 reverts (real git): a PT project's rate line is in PT (got " + js(pt.split("\n").filter((l) => /git/.test(l))) + ")");
  }
};
