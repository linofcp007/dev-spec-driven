"use strict";
// deferral markers through finish --run in real git (1.45 review 1, FIN-1): after the feature merged, on main the range from its start commit holds another branch's TODO — a warning, never the blocker; the feature's own still blocks; the namesake.

const fs = require("fs");
const path = require("path");
const MSG = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js")).msg; // a message checked against its i18n entry, not a pinned sentence (1.30)
const { spawnSync } = require("child_process");
const { kit } = require("./09-evidence-guardian.js");

// What 09-evidence-guardian-deferrals*.js share (1.59: one block of 09-evidence-guardian.js until then): git isolated from the
// user's config, a fake dev-guardian 3.21 that reads the change as dev-guardian does, the feature Pay on its own branch from main,
// and one finish --run --json read for its deferral blocker and warning.
exports.deferralKit = ({ tmp, finishRun, S, write, json, js }) => {
  const cfg = path.join(tmp, "dg-merged-gitconfig");
  fs.writeFileSync(cfg, "");
  const genv = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: cfg, HOME: tmp, XDG_CONFIG_HOME: tmp, GIT_TERMINAL_PROMPT: "0",
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com" };
  const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: genv });
  const hasGit = (() => { const g = git(tmp, "--version"); return !g.error && g.status === 0; })();
  const fakeDir = path.join(tmp, "dg-fake-def");
  write(fakeDir, ".claude-plugin/plugin.json", js({ name: "dev-guardian", version: "3.21.0" }));
  write(fakeDir, "cli/dev-guardian.mjs", String.raw`import fs from "node:fs";
import { execFileSync } from "node:child_process";
const a = process.argv.slice(2), i = a.indexOf("--diff-base"), base = i >= 0 ? a[i + 1] : null;
if (process.env.FAKE_MARK) fs.writeFileSync(process.env.FAKE_MARK, a.join(" "));
const found = [];
if (base) {
  const from = execFileSync("git", ["merge-base", base, "HEAD"], { encoding: "utf8" }).trim();
  const diff = execFileSync("git", ["diff", "-U0", "--no-color", "--no-ext-diff", from], { encoding: "utf8" });
  let file = null, line = 0;
  for (const l of diff.split("\n")) {
    if (l.startsWith("+++ ")) { file = l.slice(4).replace(/^b\//, ""); continue; }
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(l);
    if (h) { line = Number(h[1]); continue; }
    if (!l.startsWith("+") || !file) continue;
    if (/^\+\s*\/\/\s*(?:TODO|FIXME|XXX|HACK)\b(?!\s*\((?:#\d+|T-\d+)\))/.test(l)) found.push({ fingerprint: file + line, tool: "guardian-deferrals", severity: "medium", category: "quality",
      title: file + ":" + line + " adds a TODO comment that names no issue or task", rule_id: "deferral-added", file_path: file, line_start: line, fix_available: false });
    line++;
  }
}
process.stdout.write(JSON.stringify({ exit_code: 0, tool_version: "3.21.0", baseline_status: "present", coverage: "full", coverage_gaps: [], new_findings: found, blocking_findings: [], baseline_absent: false }) + "\n");
`);
  const fakeCli = path.join(fakeDir, "cli", "dev-guardian.mjs"), mark = path.join(tmp, "dg-merged-mark");
  const G = MSG("en").guardian;
  const OUT = (list) => (typeof G.deferralsOutside === "function" ? G.deferralsOutside(list) : null); // (none before the fix: the row fails by label)
  const isDef = (b) => /^dev-guardian: the change adds deferral markers that name no task or issue/.test(b);
  const isOut = (w) => /^dev-guardian: deferral markers outside this feature's _Implements:_ files/.test(w);
  const sha = (p, ref) => String(git(p, "rev-parse", ref).stdout || "").trim();
  const commit = (p, file, text, msg) => { write(p, file, text); git(p, "add", file); git(p, "commit", "-q", "-m", msg); };
  // a project with the gate, the feature Pay (its one _Implements:_ file src/pay.js) on its own branch from main, its work committed
  const setup = (name, ownLine) => {
    const p = path.join(tmp, name);
    S.initProject(p, ["core"], "en", { guardian: true });
    const f = S.createFeature(p, "Pay", ["core"]);
    write(f.dir, "tasks.md", "- [x] 1. Build it\n  _Implements: src/pay.js_\n");
    write(p, ".gitignore", ".specs/\n");
    write(p, "src/pay.js", "module.exports = 1;\n");
    git(p, "-c", "init.defaultBranch=main", "init", "-q");
    git(p, "add", "-A");
    git(p, "commit", "-q", "-m", "init");
    const start = sha(p, "HEAD");
    git(p, "switch", "-q", "-c", "feature/pay");
    const stf = path.join(f.dir, ".state.json"), st = json(fs.readFileSync(stf, "utf8"));
    st.branch = { name: "feature/pay", base: "main", commit: start, at: st.createdAt };
    fs.writeFileSync(stf, JSON.stringify(st, null, 2));
    commit(p, "src/pay.js", ownLine + "\nmodule.exports = 1;\n", "pay work");
    return { p, slug: f.slug, start };
  };
  // main gains another branch's TODO (x, merged with --no-ff) while the feature's branch stays as it is
  const otherOnMain = (p) => {
    git(p, "switch", "-q", "main");
    git(p, "switch", "-q", "-c", "x");
    commit(p, "x.js", "// TODO make x faster\nmodule.exports = 2;\n", "x: another branch's TODO");
    git(p, "switch", "-q", "main");
    git(p, "merge", "-q", "--no-ff", "-m", "merge x", "x");
  };
  const runIt = async (x) => {
    try { fs.rmSync(mark); } catch { /* none yet */ }
    const r = await finishRun(x.p, x.slug, { ...genv, DEV_GUARDIAN_CLI: fakeCli, FAKE_MARK: mark }, ["--json"]);
    const j = json(r.stdout) || {};
    return { blockers: (j.blockers || []).filter(isDef), out: (j.warnings || []).filter(isOut), args: fs.existsSync(mark) ? fs.readFileSync(mark, "utf8") : "" };
  };
  return { git, hasGit, sha, G, OUT, isDef, isOut, commit, setup, otherOnMain, runIt };
};

exports.run = async ({ skip, all, runIn, spawnAsync, tmp, require, __dirname }) => {
  const { S, js, json, write, finishRun } = kit({ runIn, spawnAsync, tmp, require, __dirname });
  const { git, hasGit, G, OUT, otherOnMain, setup, runIt } = exports.deferralKit({ tmp, finishRun, S, write, json, js });
  if (!hasGit) { skip("1.45 review 1 (FIN-1): finish --run on main after the feature merged", "git is not available"); return; }

  // 1.45 review 1 (FIN-1), in real git, with a fake dev-guardian 3.21 that reads the change as dev-guardian does — the lines `git diff
  // -U0 <merge base of --diff-base and HEAD>` adds up to the working tree, a `//` comment starting with TODO / FIXME / XXX / HACK and
  // no `(#<n>)` / `(T-<n>)` right after the word (DESIGN-DGNEW DEF-1 in miniature). Another branch's TODO merged into main after the
  // feature started, then the feature merged with --no-ff, and finish --run ON main: the range from the start commit holds x.js, which
  // no longer blocks (ONE warning names it) while the feature's own unreferenced TODO in its _Implements:_ file still does; on the
  // feature's branch before that, its own marker alone (unchanged). The namesake: the feature merges main into itself (nothing of
  // main's read there), then main fast-forwards to it — on main x.js is a warning again.
  {
    // the --no-ff case: the feature's own unreferenced TODO; on its branch first, then on main after both merges
    const a = setup("dg-merged-noff", "// TODO the retry");
    const aBranch = await runIt(a);
    otherOnMain(a.p);
    git(a.p, "merge", "-q", "--no-ff", "-m", "merge feature/pay", "feature/pay");
    const aMain = await runIt(a);
    // the namesake: the feature's own marker names its issue; the feature merges main, then main fast-forwards to it
    const b = setup("dg-merged-ff", "// TODO(#12) the retry");
    otherOnMain(b.p);
    git(b.p, "switch", "-q", "feature/pay");
    git(b.p, "merge", "-q", "--no-edit", "main");
    const bBranch = await runIt(b);
    git(b.p, "switch", "-q", "main");
    git(b.p, "merge", "-q", "--ff-only", "feature/pay");
    const bMain = await runIt(b);
    // … and back on the feature's branch, main at the same commit: the base still holds HEAD, but HEAD is not ON it — every marker in
    // the range blocks, as before the split (1.45 review 2, R2R-2: the split only while finish --run runs on the base)
    git(b.p, "switch", "-q", "feature/pay");
    const bOnBranch = await runIt(b);
    all("1.45 review 1 (FIN-1): finish --run on main after the feature merged — the range from its start commit holds another branch's TODO (x.js): a warning names it, never the blocker; the feature's own unreferenced TODO still blocks; on the branch its own marker alone; the namesake (the feature merges main, main fast-forwards to it) the same on main — back on the feature's branch every marker blocks (review 2, R2R-2) (got " +
      js({ aBranch, aMain, bBranch, bMain, bOnBranch, start: [a.start, b.start] }) + ")", {
      branchOwn: js(aBranch.blockers) === js([G.deferralBlocker("src/pay.js:1", a.slug)]) && aBranch.out.length === 0 && aBranch.args.endsWith("--diff-base refs/heads/main"),
      onMainSplit: js(aMain.blockers) === js([G.deferralBlocker("src/pay.js:1", a.slug)]) && js(aMain.out) === js([OUT("x.js:1")]) && aMain.args.endsWith("--diff-base " + a.start),
      branchAfterMain: bBranch.blockers.length === 0 && bBranch.out.length === 0 && bBranch.args.endsWith("--diff-base refs/heads/main"),
      ffOnMain: bMain.blockers.length === 0 && js(bMain.out) === js([OUT("x.js:1")]) && bMain.args.endsWith("--diff-base " + b.start),
      ffOnBranch: js(bOnBranch.blockers) === js([G.deferralBlocker("x.js:1", b.slug)]) && bOnBranch.out.length === 0 && bOnBranch.args.endsWith("--diff-base " + b.start),
    });
  }
};
