"use strict";
// Lifecycle — create --branch: a feature's own git branch (spec_create {branch}) — the name, its validation, the record, the merge driver, the readers.
// The engine never runs git: these tests build the repository's FILES (HEAD, loose refs, packed-refs, a worktree's .git file) —
// no git needed. cli/tests/12-lifecycle-branch*.js run the CLI in a real repository.

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, skip, all, rpc, payload, S, tmp, fsCalls, require }) => {
  const js = JSON.stringify;
  const SHA = "a".repeat(40), SHA2 = "b".repeat(40);
  const rd = (...a) => fs.readFileSync(path.join(...a), "utf8");
  const state = (p, slug) => JSON.parse(rd(p, ".specs", slug, ".state.json"));
  const fresh = (n) => { const p = path.join(tmp, "proj-branch-" + n); S.initProject(p, ["core"], "en"); return p; };
  // .git as git writes it: HEAD, loose refs (refs/heads/<name>), packed-refs
  const fakeGit = (p, head, refs = {}, packed = null) => {
    const g = path.join(p, ".git");
    fs.mkdirSync(path.join(g, "refs", "heads"), { recursive: true });
    fs.writeFileSync(path.join(g, "HEAD"), head + "\n");
    for (const [name, sha] of Object.entries(refs)) {
      const f = path.join(g, "refs", "heads", ...name.split("/"));
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, sha + "\n");
    }
    if (packed) fs.writeFileSync(path.join(g, "packed-refs"), "# pack-refs with: peeled fully-peeled sorted \n" + Object.entries(packed).map(([n, s]) => s + " refs/heads/" + n).join("\n") + "\n");
    return g;
  };
  // a folder with no .git at or above it (tmp itself may sit inside a repository — then the no-git checks are skipped)
  const noRepoAbove = (() => { let d = path.resolve(tmp); for (;;) { if (fs.existsSync(path.join(d, ".git"))) return false; const up = path.dirname(d); if (up === d) return true; d = up; } })();

  // 1.25 create --branch: the default name by kind, the record, the command — over MCP (spec_create {branch: true})
  {
    const p = fresh("mcp");
    fakeGit(p, "ref: refs/heads/main", { main: SHA });
    const r = payload(await rpc("tools/call", { name: "spec_create", arguments: { name: "Login flow", tracks: ["core"], branch: true, projectDir: p } }));
    const st = state(p, "login-flow");
    ok(r.ok && r.branch && r.branch.name === "feature/login-flow" && r.branch.base === "main" && r.branch.commit === SHA && r.branch.recorded === true &&
      r.branch.command === "git switch -c feature/login-flow" && js(r.branch.args) === '["switch","-c","feature/login-flow"]' && r.branch.current === "main" &&
      /run git switch -c feature\/login-flow to start on it \(this server never runs git\)/.test(r.note) &&
      js(st.branch) === js({ name: "feature/login-flow", base: "main", commit: SHA, at: st.createdAt }) && r.branch.at === st.createdAt,
      "1.25 create --branch: spec_create {branch: true} names feature/<slug>, RECORDS .state.json branch {name, base, commit, at} read from the repository's files (HEAD, its ref) and returns branch.command (git switch -c …) + its args for the agent to run — the server runs no git (got " + js([r.branch, r.note, st.branch]) + ")");

    const b = S.createFeature(p, "Crash on save", undefined, undefined, undefined, "en", "bugfix", { branch: true });
    const s = S.createFeature(p, "Cache choice", undefined, undefined, undefined, "en", "spike", { branch: true });
    const c = S.createFeature(p, "Footer typo", undefined, "fix a typo", undefined, "en", "change", { branch: true });
    const g = S.createFeature(p, "Named one", ["core"], undefined, undefined, "en", undefined, { branch: "team/ana/named+1.2" });
    const off = S.createFeature(p, "No branch", ["core"], undefined, undefined, "en", undefined, { branch: false });
    ok(b.branch.name === "fix/crash-on-save" && s.branch.name === "spike/cache-choice" && c.kind === "change" && c.branch.name === "feature/footer-typo" &&
      g.branch.name === "team/ana/named+1.2" && g.branch.recorded && state(p, g.slug).branch.name === "team/ana/named+1.2" &&
      off.ok && !("branch" in off) && !("branch" in state(p, off.slug)),
      "1.25 create --branch: the default name follows the kind — fix/<slug> (bugfix), spike/<slug>, feature/<slug> (a feature, a change); a name given is used as given; branch: false is no branch (no key) (got " +
      js([b.branch, s.branch.name, c.branch.name, g.branch.name, off.branch]) + ")");
    const sna = S.nextAction(p, s.slug), sfin = S.finishFeature(p, s.slug);
    ok(sna.kind === "spike" && sna.branch && sna.branch.name === "spike/cache-choice" && /This feature's branch is spike\/cache-choice and you are on main — git switch -c spike\/cache-choice first\./.test(sna.recommendation) &&
      sfin.kind === "spike" && sfin.branch && sfin.branch.name === "spike/cache-choice" && !sfin.readyToFinish && !/Branch spike/.test(sfin.message),
      "1.25 create --branch: a spike's next_action and finish name its branch too (-c while the branch isn't there) (got " + js([sna.branch, sna.recommendation.slice(-110), sfin.branch && sfin.branch.name]) + ")");
  }

  // the name is validated BEFORE anything is written — git's rules AND a shell-safe set (the command is handed out unquoted)
  {
    const p = fresh("names");
    fakeGit(p, "ref: refs/heads/main", { main: SHA });
    const bad = ["a b", "a..b", ".x", "x/.y", "x.lock", "x/y.LOCK", "-x", "/x", "x/", "x.", "a//b", "HEAD", "a~b", "a^b", "a:b", "a?b", "a*b", "a[b", "a\\b",
      "a;b", "$x", "a'b", "a\"b", "a|b", "a&b", "a@{b", "@", "a,b", "a(b)", "x".repeat(201), "a\tb"];
    const refused = bad.map((n, i) => {
      const r = S.createFeature(p, "Bad " + i, ["core"], undefined, undefined, "en", undefined, { branch: n });
      return r.ok === false && r.error === S.msg("en").branch.invalid(n) && !fs.existsSync(path.join(p, ".specs", "bad-" + i)) ? null : n;
    }).filter((x) => x !== null);
    const good = ["feature/login", "release-1.2", "user/joe/x+y", "ação/ünï", "a_b", "x".repeat(200)].map((n, i) => S.createFeature(p, "Good " + i, ["core"], undefined, undefined, "en", undefined, { branch: n }));
    const empty = S.createFeature(p, "Empty", ["core"], undefined, undefined, "en", undefined, { branch: "  " });
    const wrongType = S.createFeature(p, "Wrong", ["core"], undefined, undefined, "en", undefined, { branch: 3 });
    const pt = S.createFeature(p, "Mau", ["core"], undefined, undefined, "pt", undefined, { branch: "a b" });
    ok(!refused.length && good.every((r) => r.ok && r.branch.recorded) && good[4].branch.name === "a_b" &&
      empty.ok === false && /give a name, or true for the default/.test(empty.error) && wrongType.ok === false && /branch must be a boolean \(true\/false\) \| a string/.test(wrongType.error) &&
      pt.ok === false && /não é um nome de branch que o dev-spec possa passar ao git/.test(pt.error) && !fs.existsSync(path.join(p, ".specs", "empty")),
      "1.25 create --branch: a name git refuses (.., //, a part starting with '.' or ending with .lock, a leading -, /, a trailing / or ., HEAD, ~^:?*[\\ …) or a shell would read (space, quotes, ; | & $ , ( )) — or over 200 characters — is refused, localized, nothing written; letters (any script), digits, . _ + - / pass; an empty name / a non-string is refused (got " +
      js([refused, good.map((r) => r.ok), empty.error, wrongType.error]) + ")");
    // MCP: the schema types it ONE plain string ('true' or a name — a list-valued type is rejected by some clients); a boolean is read as
    // its word before validation, anything else is refused before the engine
    const tool = (await rpc("tools/list", {})).result.tools.find((t) => t.name === "spec_create");
    const num = await rpc("tools/call", { name: "spec_create", arguments: { name: "Num", branch: 1, projectDir: p } });
    const word = payload(await rpc("tools/call", { name: "spec_create", arguments: { name: "Word", tracks: ["core"], branch: " TRUE ", projectDir: p } }));
    const no = payload(await rpc("tools/call", { name: "spec_create", arguments: { name: "Nope", tracks: ["core"], branch: false, projectDir: p } }));
    const noWord = payload(await rpc("tools/call", { name: "spec_create", arguments: { name: "Nope word", tracks: ["core"], branch: "false", projectDir: p } }));
    ok(tool.inputSchema.properties.branch.type === "string" && /this server never runs git/.test(tool.inputSchema.properties.branch.description) &&
      num.result && num.result.isError && /branch must be a string/.test(payload(num).error || JSON.stringify(num.result)) && !fs.existsSync(path.join(p, ".specs", "num")) &&
      word.ok && word.branch.name === "feature/word" && no.ok && !("branch" in no) && noWord.ok && !("branch" in noWord),
      "1.25 create --branch: spec_create's schema types branch as a plain string ('true' — any case — is the default name, 'false' none); a boolean is read as its word; branch: 1 is an invalid argument, nothing created (got " + js([num.result, word.branch, no.branch]).slice(0, 400) + ")");
  }

  // an existing branch of that name is never recorded (nor switched to); outside a repository nothing is recorded; detached / unborn HEAD
  {
    const p = fresh("exists");
    fakeGit(p, "ref: refs/heads/main", { main: SHA, "feature/taken": SHA2 }, { "feature/packed": SHA2 });
    const loose = S.createFeature(p, "Taken", ["core"], undefined, undefined, "en", undefined, { branch: true });
    const packed = S.createFeature(p, "Packed", ["core"], undefined, undefined, "en", undefined, { branch: true });
    ok(loose.ok && loose.branch.recorded === false && loose.branch.reason === "exists" && !loose.branch.command && /A git branch named feature\/taken already exists — not recorded, and never switched to/.test(loose.note) &&
      !("branch" in state(p, loose.slug)) && packed.ok && packed.branch.reason === "exists" && !("branch" in state(p, packed.slug)) && fs.existsSync(path.join(loose.dir, "requirements.md")),
      "1.25 create --branch: a branch of that name that exists already (a loose ref, or one in packed-refs) is NOT recorded and no command is handed out — the feature is created, the note says why (got " + js([loose.branch, packed.branch]) + ")");

    const d = fresh("detached");
    fakeGit(d, SHA2);
    const det = S.createFeature(d, "Det", ["core"], undefined, undefined, "en", undefined, { branch: true });
    const u = fresh("unborn");
    fakeGit(u, "ref: refs/heads/trunk");
    const unb = S.createFeature(u, "Unb", ["core"], undefined, undefined, "en", undefined, { branch: true });
    ok(det.branch.recorded && det.branch.base === null && det.branch.commit === SHA2 && state(d, det.slug).branch.base === null &&
      unb.branch.recorded && unb.branch.base === "trunk" && unb.branch.commit === null && unb.branch.command === "git switch -c feature/unb",
      "1.25 create --branch: a detached HEAD records base null + its commit; a repository without a commit records its branch (base) and commit null (got " + js([det.branch, unb.branch]) + ")");

    // a linked worktree: .git is a FILE (gitdir: …); HEAD lives in the worktree's gitdir, the branches in the common dir (commondir)
    const main = path.join(tmp, "proj-branch-wt-main");
    const gm = fakeGit(main, "ref: refs/heads/main", { main: SHA, "feature/wt": SHA2 });
    const wtGit = path.join(gm, "worktrees", "w1");
    fs.mkdirSync(wtGit, { recursive: true });
    fs.writeFileSync(path.join(wtGit, "HEAD"), "ref: refs/heads/dev\n");
    fs.writeFileSync(path.join(wtGit, "commondir"), "../..\n");
    fs.mkdirSync(path.join(gm, "refs", "heads"), { recursive: true });
    fs.writeFileSync(path.join(gm, "refs", "heads", "dev"), SHA + "\n");
    const wt = path.join(tmp, "proj-branch-wt");
    S.initProject(wt, ["core"], "en");
    fs.writeFileSync(path.join(wt, ".git"), "gitdir: " + wtGit + "\n");
    const w1 = S.createFeature(wt, "Wt", ["core"], undefined, undefined, "en", undefined, { branch: true });
    const w2 = S.createFeature(wt, "Other wt", ["core"], undefined, undefined, "en", undefined, { branch: true });
    ok(w1.branch.reason === "exists" && w2.branch.recorded && w2.branch.base === "dev" && w2.branch.commit === SHA,
      "1.25 create --branch: in a linked worktree (.git FILE → gitdir, commondir) HEAD is the worktree's own, the branches the common dir's (got " + js([w1.branch, w2.branch]) + ")");

    if (noRepoAbove) {
      const n = path.join(tmp, "proj-branch-nogit");
      S.initProject(n, ["core"], "pt");
      const r = payload(await rpc("tools/call", { name: "spec_create", arguments: { name: "Solto", tracks: ["core"], branch: true, projectDir: n } }));
      ok(r.ok && r.branch.recorded === false && r.branch.reason === "no-git" && r.branch.name === "feature/solto" && !r.branch.command &&
        /Não há aqui um repositório git — nenhum branch foi registado/.test(r.note) && !("branch" in state(n, "solto")) && fs.existsSync(path.join(n, ".specs", "solto", "requirements.md")),
        "1.25 create --branch: outside a git repository the feature is created, nothing recorded, no command — the note says it (in the feature's language) (got " + js([r.branch, r.note]) + ")");
    } else skip("1.25 create --branch: no-git", "tmp sits inside a repository");
  }

  // a re-run keeps the branch the feature started on; an existing feature without one gets it; the readers name it
  {
    const p = fresh("rerun");
    const g = fakeGit(p, "ref: refs/heads/main", { main: SHA });
    const c = S.createFeature(p, "Pay", ["core"], undefined, undefined, "en", undefined, { branch: true });
    const rec = state(p, c.slug).branch;
    const again = S.createFeature(p, "Pay", undefined, undefined, undefined, undefined, undefined, { branch: "other/name" });
    ok(again.ok && again.existed && again.branch.kept === true && again.branch.name === "feature/pay" && js(state(p, c.slug).branch) === js(rec) &&
      again.branch.command === "git switch -c feature/pay" && /The feature's branch stays feature\/pay, recorded when it started \(other\/name was not recorded\)/.test(again.note),
      "1.25 create --branch: a re-run keeps the recorded branch (another name asked is noted, never recorded) and hands out the way onto it — -c while the branch isn't there yet (got " + js([again.branch, again.note]) + ")");

    // HEAD on main, the branch now there: status / next_action name it, next_action asks for the switch first (the step itself unchanged)
    fs.mkdirSync(path.join(g, "refs", "heads", "feature"), { recursive: true });
    fs.writeFileSync(path.join(g, "refs", "heads", "feature", "pay"), SHA2 + "\n");
    const stOff = S.statusFeature(p, c.slug);
    const naOff = S.nextAction(p, c.slug);
    const reOff = S.createFeature(p, "Pay", undefined, undefined, undefined, undefined, undefined, { branch: true });
    fs.writeFileSync(path.join(g, "HEAD"), "ref: refs/heads/feature/pay\n");
    const stOn = S.statusFeature(p, c.slug);
    const naOn = S.nextAction(p, c.slug);
    const reOn = S.createFeature(p, "Pay", undefined, undefined, undefined, undefined, undefined, { branch: true });
    ok(stOff.branch && stOff.branch.name === "feature/pay" && stOff.branch.base === "main" && stOff.branch.current === "main" && stOff.branch.exists === true &&
      /This feature's branch is feature\/pay and you are on main — git switch feature\/pay first\./.test(naOff.recommendation) && naOff.branch.name === "feature/pay" &&
      reOff.branch.command === "git switch feature/pay" && js(reOff.branch.args) === '["switch","feature/pay"]' &&
      stOn.branch.current === "feature/pay" && !/This feature's branch is/.test(naOn.recommendation) && naOn.step === naOff.step && !reOn.branch.command && reOn.branch.current === "feature/pay",
      "1.25 create --branch: status / next_action carry `branch` (+ current, exists); off the branch next_action appends `git switch <name> first` to the same step, on it nothing; a re-run hands out `git switch <name>` (no -c) or nothing when HEAD is on it (got " +
      js([stOff.branch, naOff.recommendation.slice(-120), reOff.branch.command, stOn.branch.current, reOn.branch]) + ")");

    const plain = S.createFeature(p, "Later", ["core"], undefined, undefined, "en");
    const plainHad = "branch" in state(p, plain.slug) || "branch" in plain || "branch" in S.statusFeature(p, plain.slug);
    const later = S.createFeature(p, "Later", undefined, undefined, undefined, undefined, undefined, { branch: true });
    ok(!plainHad && later.ok && later.existed && later.branch.recorded && !later.branch.kept && state(p, plain.slug).branch.name === "feature/later" && state(p, plain.slug).branch.base === "feature/pay" &&
      S.statusFeature(p, plain.slug).branch.name === "feature/later",
      "1.25 create --branch: a feature created without a branch has no key (nor status); a re-run on it WITH branch records one now (its base: the branch HEAD is on) (got " + js([plainHad, later.branch, state(p, plain.slug).branch]) + ")");
    // a hand-broken record reads as none; a feature without one shows nothing
    const sp = path.join(p, ".specs", plain.slug, ".state.json");
    fs.writeFileSync(sp, JSON.stringify({ ...state(p, plain.slug), branch: { name: "a b" } }, null, 2));
    ok(!("branch" in S.statusFeature(p, plain.slug)) && S.featureBranch(p, plain.slug) === null && S.featureBranch(p, c.slug).name === "feature/pay" && S.featureBranch(p, "nope") === null,
      "1.25 create --branch: a record that is no usable branch (a hand edit) reads as none; featureBranch() → the view or null");
  }

  // spec_finish names the branch: in the result, the merge summary and — ready — the two local options
  {
    const p = fresh("finish");
    fakeGit(p, "ref: refs/heads/main", { main: SHA });
    const c = S.createFeature(p, "Footer typo", undefined, "fix a typo in the footer", undefined, "en", "change", { branch: true });
    fs.writeFileSync(path.join(c.dir, "change.md"), "# Change: footer typo\n\n## Summary\nThe footer says \"Copyrigth\"; it must say \"Copyright\".\n\n## Acceptance Criteria (EARS)\n" +
      "1. **US-1.AC-1** — WHEN any page renders THE SYSTEM SHALL show the footer text \"Copyright 2026 Acme\".\n\n## Approach\nOne string in templates/footer.html.\n\n" +
      "## Tasks\n- [ ] 1. [US1] Fix the footer string in templates/footer.html\n  - _Requirements: US-1.AC-1_\n  - _Verify: node -e \"process.exit(0)\"_\n");
    const ff = S.approvePhase(p, c.slug, null, "t", { through: "tasks" });
    const tick = S.completeTask(p, c.slug, 1, { command: 'node -e "process.exit(0)"', exitCode: 0, summary: "ok" });
    const fin = payload(await rpc("tools/call", { name: "spec_finish", arguments: { name: c.slug, projectDir: p } }));
    const fw = S.finishFeature(p, c.slug, { write: true });
    const file = rd(c.dir, ".execution", "merge-summary.md");
    const pt = fresh("finish-pt");
    fakeGit(pt, "ref: refs/heads/main", { main: SHA });
    const cpt = S.createFeature(pt, "Rodapé", ["core"], undefined, undefined, "pt", undefined, { branch: true });
    const fpt = S.finishFeature(pt, cpt.slug);
    ok(ff.ok && tick.ok && fin.readyToFinish && fin.branch && fin.branch.name === "feature/footer-typo" && fin.branch.base === "main" && fin.branch.commit === SHA &&
      / Branch feature\/footer-typo \(from main\): 1\. merge it into main locally — git switch main, then git merge feature\/footer-typo · 2\. keep the branch\.$/.test(fin.message) &&
      /^## Summary\n.+\n\nBranch: `feature\/footer-typo` — from `main` at aaaaaaa\n/m.test(fin.mergeSummary) && /Branch: `feature\/footer-typo` — from `main` at aaaaaaa/.test(file) &&
      fw.branch.name === "feature/footer-typo" && !fpt.readyToFinish && !/Branch rodape/.test(fpt.message) && /^Branch: `feature\/rodape` — a partir de `main` em aaaaaaa$/m.test(fpt.mergeSummary || ""),
      "1.25 create --branch: spec_finish names the branch — `branch` in the result, a line in the merge summary (file too), and once ready the two local options with it (merge into the base / keep it); not ready: no options line; localized (got " +
      js([fin.branch, fin.message, (fin.mergeSummary || "").slice(0, 200), fpt.message]) + ")");
  }

  // the git merge driver: the branch record of two branches
  {
    const rec = (name, at, extra) => ({ name, base: "main", commit: SHA, at, ...(extra || {}) });
    const base = { lang: "en", tracks: ["core"], approvals: {} };
    const one = S.mergeStateJson(base, { ...base, branch: rec("feature/x", "2026-10-01T00:00:00.000Z") }, base, "state");
    const earlier = S.mergeStateJson(base, { ...base, branch: rec("feature/x", "2026-10-02T00:00:00.000Z") }, { ...base, branch: rec("feature/y", "2026-10-01T00:00:00.000Z") }, "state");
    const tie = S.mergeStateJson(base, { ...base, branch: rec("feature/x", "2026-10-01T00:00:00.000Z") }, { ...base, branch: rec("feature/y", "2026-10-01T00:00:00.000Z") }, "state");
    const same = S.mergeStateJson(base, { ...base, branch: rec("feature/x", "2026-10-01T00:00:00.000Z") }, { ...base, branch: rec("feature/x", "2026-10-01T00:00:00.000Z", { base: "dev", note: "t" }) }, "state");
    const noTime = S.mergeStateJson(base, { ...base, branch: { name: "feature/x" } }, { ...base, branch: rec("feature/y", "2026-10-01T00:00:00.000Z") }, "state");
    const text = S.mergeStateText(js(base), js({ ...base, branch: rec("feature/x", "2026-10-03T00:00:00.000Z") }, null, 2) + "\n", js({ ...base, branch: rec("feature/y", "2026-10-01T00:00:00.000Z") }), { path: ".specs/x/.state.json" });
    all("1.25 create --branch: the merge driver knows `branch` — one side's record is taken; two records → the EARLIER (`at`: where the feature started first; none = later); the same time and two names → a conflict (ours kept); the same name → one record (ours' fields over theirs') (got " +
      js([earlier.merged.branch, tie.conflicts, same.merged.branch, noTime.merged.branch]) + ")", [
      () => one.merged.branch.name === "feature/x", () => !one.conflicts.length, () => earlier.merged.branch.name === "feature/y",
      () => !earlier.conflicts.length, () => tie.merged.branch.name === "feature/x", () => tie.conflicts.length === 1,
      () => tie.conflicts[0].path === "branch", () => same.merged.branch.base === "main", () => same.merged.branch.note === "t",
      () => !same.conflicts.length, () => noTime.merged.branch.name === "feature/y", () => !noTime.conflicts.length, () => text.ok, () => text.clean,
      () => JSON.parse(text.text).branch.name === "feature/y",
    ]);
  }

  // 1.25.1 (review 7): spec_log = `dev-spec log <f> --json` for a feature on its own branch — the CLI reads `git log <commit>..HEAD`;
  // spec_log's description names that range, and a log handed in that holds the start commit (a full log) is cut there (it and the
  // older commits are no work of the feature) and labelled `since`, as the CLI's. Without a branch record nothing changes.
  {
    const p = fresh("log");
    fakeGit(p, "ref: refs/heads/main", { main: SHA });
    payload(await rpc("tools/call", { name: "spec_create", arguments: { name: "Pay", tracks: ["core"], branch: true, projectDir: p } }));
    fs.writeFileSync(path.join(p, ".specs", "pay", "tasks.md"), "# Tasks\n\n## Phase: Build\n- [ ] 1. [US1] First\n- [ ] 2. [US1] Second\n");
    const commit = (sha, msg) => `commit ${sha}\nAuthor: T <t@example.com>\nDate:   2026-10-01T10:00:00+00:00\n\n    ${msg}\n\nsrc/a.js\n`;
    const full = [commit("c".repeat(40), "feat(pay): task #2"), commit("d".repeat(40), "feat(pay): task #1"), commit(SHA, "chore: start"), commit("e".repeat(40), "feat(pay): task #2 (older work, before the branch)")].join("\n");
    const ranged = full.slice(0, full.indexOf("commit " + SHA));
    const viaFull = payload(await rpc("tools/call", { name: "spec_log", arguments: { name: "pay", gitLog: full, projectDir: p } }));
    const viaRange = payload(await rpc("tools/call", { name: "spec_log", arguments: { name: "pay", gitLog: ranged, projectDir: p } }));
    const cli = S.taskCommits(p, "pay", ranged, { max: 1000, since: { base: "main", commit: SHA } }); // what `dev-spec log pay` hands the engine
    const whole = S.taskCommits(p, "pay", full, { since: null }); // the CLI's fallback (git no longer knows the commit): the whole log
    const desc = (await rpc("tools/list", {})).result.tools.find((t) => t.name === "spec_log").description;
    const plain = fresh("log-plain");
    S.createFeature(plain, "Pay", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(plain, ".specs", "pay", "tasks.md"), "# Tasks\n\n## Phase: Build\n- [ ] 1. [US1] First\n- [ ] 2. [US1] Second\n");
    const noBranch = payload(await rpc("tools/call", { name: "spec_log", arguments: { name: "pay", gitLog: full, projectDir: plain } }));
    const counts = (r) => r.tasks.map((t) => t.commits.length).join();
    all("1.25.1 r7: spec_log on a feature with its own branch reads the range the CLI reads (<commit>..HEAD) — a full log is cut at the start commit, a ranged one taken as it is, both labelled since, the same result as the CLI's; the description names the range; a feature without a branch reads the whole log (got " +
      js([viaFull.commits, counts(viaFull), viaFull.since, viaRange.commits, cli.commits, whole.commits, noBranch.commits, counts(noBranch)]) + ")", [
      () => viaFull.ok, () => viaFull.commits === 2, () => counts(viaFull) === "1,1", () => js(viaFull.since) === js({ base: "main", commit: SHA }),
      () => viaRange.commits === 2, () => js(viaRange.tasks) === js(viaFull.tasks), () => js(viaRange.since) === js(viaFull.since),
      () => js(cli.tasks) === js(viaFull.tasks), () => js(cli.since) === js(viaFull.since), () => whole.commits === 4, () => !whole.since,
      () => noBranch.commits === 4, () => counts(noBranch) === "1,2", () => !noBranch.since,
      () => /git log <branch\.commit>\.\.HEAD --name-only --relative/.test(desc),
    ]);
  }

  // 1.45 BASE — the base the project checks ran on, engine side (CRITIQUE-BASE E1–E8): featureBase's rule, its parity with
  // guardianDiffBase, finish's standing from finish --run's onBase records against the base's tip read from the refs FILES, the
  // record's one validator (onBaseOf), and the execution gate (gateOnly) reading no ref file. cli/tests/12-lifecycle-branch-base*.js run it in git.
  {
    const E = require("./lib/engine/index.js");
    const TIP = "c".repeat(40), OLD = "d".repeat(40), HD = "e".repeat(40);
    const B = S.msg("en").branch;
    // E1: featureBase — the record's base (also while HEAD is on it), else the default while HEAD is elsewhere (local preferred), else null
    const res = (map) => (r) => (Object.prototype.hasOwnProperty.call(map, r) ? map[r] : null);
    const F = (over) => ({ head: HD, current: "feature/x", defaultBranch: "origin/main", defaultRef: "refs/remotes/origin/main",
      resolve: res({ "refs/heads/main": TIP, "refs/remotes/origin/main": TIP, "refs/heads/dev": OLD }), ...(over || {}) });
    const rec = (b) => ({ branch: { name: "feature/x", base: "main", commit: OLD, at: "2026-12-01T00:00:00.000Z", ...(b || {}) } });
    const fb = (s, f) => js(S.featureBase(s, f));
    const MAIN = js({ ref: "refs/heads/main" });
    const e1 = { record: fb(rec(), F()), headOnBase: fb(rec(), F({ current: "main" })), sameName: fb(rec({ name: "dev", base: "dev" }), F({ current: "dev" })),
      gone: fb(rec({ base: "trunk" }), F()), badName: fb(rec({ base: "a..b" }), F()), local: fb({}, F({ current: "feature/y" })),
      remoteOnly: fb({}, F({ current: "feature/y", resolve: res({ "refs/remotes/origin/main": TIP }) })),
      localDefault: fb({}, F({ current: "feature/y", defaultBranch: "main", defaultRef: "refs/heads/main" })),
      onDefaultRemote: fb({}, F({ current: "main" })), onDefaultLocal: fb({}, F({ current: "main", defaultBranch: "main", defaultRef: "refs/heads/main" })),
      detached: fb({}, F({ current: null })), goneOnDefault: fb(rec({ base: "trunk" }), F({ current: "main" })), noFacts: fb(rec(), null), noResolve: fb(rec(), { head: HD }) };
    // E2: one reader (featureBranchRecord), two rules pinned apart — whenever guardianDiffBase answers from the record's base, featureBase
    // names the same refs/heads/<base>
    const grid = [];
    for (const cur of ["feature/x", "main", null]) for (const base of ["main", "dev", "trunk", null]) for (const anc of [true, false]) {
      const f = F({ current: cur, ancestor: () => anc }), s = base ? rec({ base }) : {};
      grid.push({ cur, base, anc, gdb: S.guardianDiffBase(s, f), fb: S.featureBase(s, f) });
    }
    const fromBase = grid.filter((x) => x.gdb && x.gdb.from === "base");
    all("1.45 BASE E1 / E2: featureBase — the record's base, also with HEAD on it; the feature's own name, a gone or invalid base → the default; the local default over origin's; on the default, detached or no facts → null; guardianDiffBase's from-base answer is the same ref (got " +
      js({ e1, fromBase: fromBase.map((x) => [x.cur, x.base, x.anc, x.gdb.ref, x.fb && x.fb.ref]) }) + ")", {
      record: e1.record === MAIN && e1.headOnBase === MAIN,
      sameName: e1.sameName === MAIN, gone: e1.gone === MAIN && !/gone/.test(e1.gone) && e1.badName === MAIN,
      local: e1.local === MAIN && e1.remoteOnly === js({ ref: "refs/remotes/origin/main" }) && e1.localDefault === MAIN,
      none: [e1.onDefaultRemote, e1.onDefaultLocal, e1.detached, e1.goneOnDefault, e1.noFacts, e1.noResolve].every((v) => v === "null"),
      parity: fromBase.length >= 4 && fromBase.every((x) => x.fb && x.fb.ref === x.gdb.ref),
    });

    // a ready change with project checks: finish --run's evidence (ranBy "cli") carries onBase; the refs live in the project's .git FILES
    const CHECK = 'node -e "process.exit(0)"', LINT = "node --version";
    const proj = (n, checks) => {
      const p = path.join(tmp, "proj-base-" + n);
      S.initProject(p, ["core"], "en", { checks: checks || { test: CHECK } });
      const g = fakeGit(p, "ref: refs/heads/feature/x", { main: TIP, "feature/x": HD });
      const c = S.createFeature(p, "Footer " + n, undefined, "fix a typo in the footer", undefined, "en", "change");
      fs.writeFileSync(path.join(c.dir, "change.md"), "# Change: footer typo\n\n## Summary\nThe footer says \"Copyrigth\".\n\n## Acceptance Criteria (EARS)\n" +
        "1. **US-1.AC-1** — WHEN any page renders THE SYSTEM SHALL show the footer text \"Copyright 2026 Acme\".\n\n## Approach\nOne string.\n\n" +
        "## Tasks\n- [ ] 1. [US1] Fix the footer string\n  - _Requirements: US-1.AC-1_\n  - _Verify: " + CHECK + "_\n");
      S.approvePhase(p, c.slug, null, "t", { through: "tasks" });
      S.completeTask(p, c.slug, 1, { command: CHECK, exitCode: 0, summary: "ok" });
      return { p, g, slug: c.slug, dir: c.dir };
    };
    const base = (over) => ({ ref: "refs/heads/main", tip: TIP, head: HD, behind: 0, ...(over || {}) });
    const item = (name, command, onBase, exitCode) => ({ name, command, exitCode: exitCode == null ? 0 : exitCode, summary: "ok", ...(onBase !== undefined ? { onBase } : {}) });
    const fin = (x, items, ranBy) => S.finishFeature(x.p, x.slug, { evidence: items, ...(ranBy === null ? {} : { ranBy: "cli" }) });
    const isBase = (w) => /^The project checks ran on a branch that lacks|moved since the project checks ran/.test(w);
    const baseLine = (r) => (r.mergeSummary || "").split("\n").filter((l) => l.startsWith("Base: "));
    const x = proj("e3");
    // E3: behind (two conflicts and one more, the warning, ready all the same) · behind null (git could not count; why) · moved (the
    // refs file past the record's tip and head) · current · the tip now IS the record's head → current; the summary line each time
    const behind = fin(x, [item("test", CHECK, base({ behind: 2, conflicts: ["a.js", "b.js"], conflictsMore: 1 }))]);
    const behindNull = fin(x, [item("test", CHECK, base({ behind: null, unknown: "git" }))]);
    const moved = fin(x, [item("test", CHECK, base({ tip: OLD }))]);
    const current = fin(x, [item("test", CHECK, base())]);
    const tipIsHead = fin(x, [item("test", CHECK, base({ tip: OLD, head: TIP }))]);
    const x2 = proj("e3-two", { test: CHECK, lint: LINT });
    const largest = fin(x2, [item("test", CHECK, base({ behind: 1 })), item("lint", LINT, base({ behind: 3, conflicts: ["z.js"] }))]);
    const firstBehind = fin(x2, [item("test", CHECK, base({ tip: OLD })), item("lint", LINT, base({ behind: 1 }))]);
    all("1.45 BASE E3: finish's standing — behind (largest count, its conflicts), behind null with its reason, moved, current, the tip now = the checked head → current; behind before moved; ONE warning, never a blocker; the merge-summary base line (got " +
      js({ behind: [behind.baseCheck, behind.warnings.filter(isBase), baseLine(behind), behind.readyToFinish], behindNull: behindNull.baseCheck, moved: [moved.baseCheck, moved.warnings.filter(isBase)],
        current: [current.baseCheck, current.warnings.filter(isBase), baseLine(current)], tipIsHead: tipIsHead.baseCheck, largest: largest.baseCheck, firstBehind: firstBehind.baseCheck }) + ")", {
      behind: js(behind.baseCheck) === js({ status: "behind", ref: "refs/heads/main", tip: TIP, runTip: TIP, behind: 2, conflicts: ["a.js", "b.js"], conflictsMore: 1, unknown: null, upstream: null }) &&
        js(behind.warnings.filter(isBase)) === js([B.baseBehind("main", 2, ["a.js", "b.js"], 1, "", x.slug)]) &&
        /merging it conflicts in a\.js, b\.js and 1 more: what you would merge was never checked\. Merge main into the branch \(git merge main\), then run the checks again: /.test(behind.warnings.filter(isBase)[0] || ""),
      neverBlocks: behind.readyToFinish === true && js(behind.blockers) === "[]" && js(baseLine(behind)) === js(["Base: `main` @ccccccc — the project checks ran without 2 of its commits"]),
      behindNull: (behindNull.baseCheck || {}).status === "behind" && (behindNull.baseCheck || {}).behind === null && (behindNull.baseCheck || {}).unknown === "git" &&
        behindNull.warnings.includes(B.baseBehind("main", null, [], 0, B.baseWhy.git, x.slug)) && baseLine(behindNull)[0] === "Base: `main` @ccccccc — the project checks ran without some of its commits",
      moved: (moved.baseCheck || {}).status === "moved" && (moved.baseCheck || {}).tip === TIP && (moved.baseCheck || {}).runTip === OLD &&
        js(moved.warnings.filter(isBase)) === js([B.baseMoved("main", "ddddddd", "ccccccc", x.slug)]) && /\(ddddddd → ccccccc; a merge of this branch into it moves it too\)/.test(moved.warnings.filter(isBase)[0] || "") &&
        baseLine(moved)[0] === "Base: `main` @ccccccc — it moved since the project checks ran (they saw @ddddddd)",
      current: (current.baseCheck || {}).status === "current" && current.warnings.filter(isBase).length === 0 && js(baseLine(current)) === js(["Base: `main` @ccccccc — the project checks ran on a branch containing it"]),
      tipIsHead: (tipIsHead.baseCheck || {}).status === "current" && (tipIsHead.baseCheck || {}).tip === TIP && (tipIsHead.baseCheck || {}).runTip === OLD,
      largest: (largest.baseCheck || {}).status === "behind" && (largest.baseCheck || {}).behind === 3 && js((largest.baseCheck || {}).conflicts) === '["z.js"]',
      behindFirst: (firstBehind.baseCheck || {}).status === "behind" && (firstBehind.baseCheck || {}).behind === 1,
    });

    // 1.45 review 1 (FIN-5): git's reason names a shallow clone's way out — its count may be short and `git merge` needs the history
    // (`git fetch --unshallow` first) — in every language, inside the behind warning
    const whys = ["en", "pt", "es", "pt-BR"].map((l) => S.msg(l).branch.baseWhy.git);
    all("1.45 review 1 (FIN-5): baseWhy.git says a shallow clone may count short and needs git fetch --unshallow first, in every language and in the behind warning (got " + js(whys) + ")", {
      unshallow: whys.every((w) => w.includes("git fetch --unshallow")),
      short: /count may be short/.test(whys[0]) && /contagem pode ficar curta/.test(whys[1]) && /recuento puede quedarse corto/.test(whys[2]),
      warned: behindNull.warnings.some((w) => isBase(w) && w.includes("(conflicts not checked: " + B.baseWhy.git + ")") && w.includes("git fetch --unshallow")),
    });

    // E4: onBase is kept from a CLI run only — the same evidence without ranBy "cli" stores none (the MCP schema refuses the key too)
    const stored = (y) => (state(y.p, y.slug).finishChecks || {}).test;
    const mcpLike = fin(x, [item("test", CHECK, base({ behind: 2 }))], null);
    const mcpStored = stored(x);
    const cliRun = fin(x, [item("test", CHECK, base({ behind: 2 }))]);
    const cliStored = stored(x);
    const mcpTool = payload(await rpc("tools/call", { name: "spec_finish", arguments: { projectDir: x.p, name: x.slug, evidence: [item("test", CHECK, base({ behind: 2 }))] } }));
    all("1.45 BASE E4: onBase is stored from finish --run (ranBy cli) only — an engine call without it and spec_finish over MCP keep none (got " +
      js({ mcpLike: [mcpLike.baseCheck, mcpStored && mcpStored.onBase], cli: [cliRun.baseCheck && (cliRun.baseCheck || {}).status, cliStored.onBase], mcpTool: [mcpTool.ok, mcpTool.error] }) + ")", {
      notStored: !!mcpStored && !("onBase" in mcpStored) && !("baseCheck" in mcpLike),
      stored: js(cliStored.onBase) === js(base({ behind: 2 })) && (cliRun.baseCheck || {}).status === "behind",
      mcpRefused: mcpTool.ok === false && mcpTool.code === "unknown-argument" && /onBase/.test(js(mcpTool)),
    });

    // E5: the record's one validator, on every read (a hand edit, a record a merge brought in) and on write
    const sp = path.join(x.dir, ".state.json");
    const hand = (onBase) => { const s = state(x.p, x.slug); s.finishChecks.test.onBase = onBase; fs.writeFileSync(sp, JSON.stringify(s, null, 2)); return S.finishFeature(x.p, x.slug).baseCheck; };
    const ch = (...c) => String.fromCharCode(...c);
    const names25 = Array.from({ length: 25 }, (_, i) => "f" + i + ".js");
    const e5 = {
      valid: hand(base({ behind: 1 })), badTip: hand(base({ behind: 1, tip: "zz" })), badHead: hand(base({ behind: 1, head: OLD.slice(1) })),
      dotdot: hand(base({ behind: 1, ref: "refs/heads/../config" })), tag: hand(base({ behind: 1, ref: "refs/tags/main" })),
      shallow: hand(base({ behind: 1, unknown: "shallow" })), negative: hand(base({ behind: -1 })), fraction: hand(base({ behind: 1.5 })),
      noBehind: hand({ ref: "refs/heads/main", tip: TIP, head: HD }), notStrings: hand(base({ behind: 1, conflicts: [1] })), notList: hand(base({ behind: 1, conflicts: "a.js" })),
      moreBad: hand(base({ behind: 1, conflictsMore: -1 })), notRecord: hand("refs/heads/main"),
      cleaned: hand(base({ behind: 1, conflicts: ["a" + ch(0x202e) + "b.js", "c" + ch(9) + "d.js"] })),
      many: hand(base({ behind: 1, conflicts: names25, conflictsMore: 2 })),
    };
    const badWrite = fin(x, [item("test", CHECK, base({ behind: 1, tip: "zz" }))]);
    const badWriteStored = stored(x);
    const none = ["badTip", "badHead", "dotdot", "tag", "shallow", "negative", "fraction", "noBehind", "notStrings", "notList", "moreBad", "notRecord"];
    all("1.45 BASE E5: onBaseOf — a bad tip or head, a ref out of refs/heads|remotes or holding .., an unknown code, a behind that is no count, conflicts that are no strings, a bad conflictsMore read as none; conflicts cleaned (bidi, control) and past 20 counted; a bad one is never stored (got " +
      js({ e5, badWrite: [badWrite.baseCheck, badWriteStored.onBase] }) + ")", {
      valid: !!e5.valid && e5.valid.status === "behind",
      none: none.every((k) => e5[k] === undefined),
      cleaned: !!e5.cleaned && js(e5.cleaned.conflicts) === js(["ab.js", "c d.js"]),
      bounded: !!e5.many && js(e5.many.conflicts) === js(names25.slice(0, 20)) && e5.many.conflictsMore === 7,
      notWritten: !("baseCheck" in badWrite) && !("onBase" in badWriteStored),
    });

    // E6: a failing check's record is the suite blocker's — no base warning, no baseCheck (its passing twin: E3's behind)
    const failing = fin(x, [item("test", CHECK, base({ behind: 2 }), 1)]);
    // E7: the base's tip now unreadable — a reftable repository, a ref no file holds — reads no moved (its readable twin: E3's moved)
    const ghost = fin(x, [item("test", CHECK, base({ ref: "refs/heads/gone", tip: OLD }))]);
    fs.mkdirSync(path.join(x.g, "reftable"), { recursive: true });
    const reftable = fin(x, [item("test", CHECK, base({ tip: OLD }))]);
    fs.rmSync(path.join(x.g, "reftable"), { recursive: true, force: true });
    // E8: the files as git leaves them — a loose ref over its stale packed line (the loose one wins), refs/remotes in packed-refs only
    fs.writeFileSync(path.join(x.g, "packed-refs"), "# pack-refs with: peeled fully-peeled sorted \n" + OLD + " refs/heads/main\n" + TIP + " refs/remotes/origin/main\n^" + HD + "\n");
    const looseOver = fin(x, [item("test", CHECK, base({ tip: OLD }))]);
    const remote = fin(x, [item("test", CHECK, base({ ref: "refs/remotes/origin/main", tip: OLD }))]);
    fs.writeFileSync(path.join(x.g, "refs", "heads", "sym"), "ref: refs/heads/main\n");
    fs.writeFileSync(path.join(x.g, "outside"), TIP + "\n"); // a sha a `..` ref would reach — never read
    const files = { dotdot: E.gitRefSha(x.g, "refs/heads/../../outside"), tag: E.gitRefSha(x.g, "refs/tags/main"), symbolic: E.gitRefSha(x.g, "refs/heads/sym"),
      packedRemote: E.gitRefSha(x.g, "refs/remotes/origin/main"), loose: E.gitRefSha(x.g, "refs/heads/main"), noDir: E.gitRefSha("", "refs/heads/main") };
    all("1.45 BASE E6 / E7 / E8: a failing check → the suite blocker only; the tip unreadable (no ref file, reftable) → no moved; a loose ref over a stale packed one and a packed refs/remotes ref are read as git reads them; gitRefSha refuses a ref out of heads / remotes, no folder — and (1.46 BASE-S) follows a symbolic ref to the loose ref git reads (got " +
      js({ failing: [failing.baseCheck, failing.warnings.filter(isBase), failing.blockers.length], ghost: ghost.baseCheck, reftable: reftable.baseCheck, looseOver: looseOver.baseCheck, remote: remote.baseCheck, files }) + ")", {
      failing: !("baseCheck" in failing) && failing.warnings.filter(isBase).length === 0 && failing.blockers.some((b) => /project checks|test/.test(b)) && failing.readyToFinish === false,
      unreadable: (ghost.baseCheck || {}).status === "current" && (ghost.baseCheck || {}).tip === null && (reftable.baseCheck || {}).status === "current" && (reftable.baseCheck || {}).tip === null,
      looseFirst: (looseOver.baseCheck || {}).status === "moved" && (looseOver.baseCheck || {}).tip === TIP,
      remotes: (remote.baseCheck || {}).status === "moved" && (remote.baseCheck || {}).tip === TIP,
      files: files.dotdot === null && files.tag === null && files.symbolic === TIP && files.packedRemote === TIP && files.loose === TIP && files.noDir === null,
    });

    // 1.46 BASE-U (E-U1 / E-U2): the record's `upstream` — kept by onBaseOf only as {ref: refs/remotes/<a usable name>, beyond: an
    // integer ≥ 0}; anything else drops the FIELD and keeps the record (its behind 1 still warns: never quieter than the record without
    // it). finish: the upstream warning right after the base's while the status is current, behind or same-tree — never while moved
    // (the record's reading went stale with the base) —, and a clause at the end of the summary's Base line; beyond 0 says nothing.
    const UP = { ref: "refs/remotes/origin/main", beyond: 2 };
    const isUp = (w) => /upstream, as of the last fetch before the checks ran/.test(w);
    const upBad = { heads: { ref: "refs/heads/x", beyond: 2 }, dotdot: { ref: "refs/remotes/../x", beyond: 2 }, negative: { ...UP, beyond: -1 }, text: { ...UP, beyond: "2" },
      fraction: { ...UP, beyond: 1.5 }, notRecord: "refs/remotes/origin/main", noRef: { beyond: 2 } };
    const eu1 = Object.fromEntries(Object.entries(upBad).map(([k, u]) => { const r = fin(x, [item("test", CHECK, base({ behind: 1, upstream: u }))]); return [k, [r.baseCheck, r.warnings.filter(isBase).length, r.warnings.filter(isUp).length, (stored(x).onBase || {}).upstream]]; }));
    const upCur = fin(x, [item("test", CHECK, base({ upstream: UP }))]);
    const upStored = stored(x).onBase;
    const upBehind = fin(x, [item("test", CHECK, base({ behind: 1, upstream: UP }))]);
    const upMoved = fin(x, [item("test", CHECK, base({ tip: OLD, upstream: UP }))]);
    const upZero = fin(x, [item("test", CHECK, base({ upstream: { ...UP, beyond: 0 } }))]);
    const upSame = fin(x, [item("test", CHECK, base({ behind: 1, sameTree: true, upstream: UP }))]);
    const warnAt = (r) => { const w = r.warnings; return [w.findIndex(isBase), w.findIndex(isUp)]; };
    all("1.46 BASE-U E-U1 / E-U2: onBaseOf keeps a valid upstream and drops a bad one (refs/heads, .., a negative, text or fraction count, no record) keeping the rest of the record — its behind warning still fires; finish warns right after the base warning under current / behind / same-tree, never while moved, never at 0; the summary line's clause; baseCheck.upstream (got " +
      js({ eu1, upCur: [upCur.baseCheck, upCur.warnings.filter(isUp), baseLine(upCur)], upBehind: warnAt(upBehind), upMoved: [upMoved.baseCheck && upMoved.baseCheck.status, upMoved.warnings.filter(isUp), baseLine(upMoved)], upZero: upZero.warnings.filter(isUp), upSame: [upSame.baseCheck, upSame.warnings.filter(isUp)] }) + ")", {
      "E-U1 bad upstreams: the field dropped, the record kept (behind 1 warns, no upstream warning)": Object.values(eu1).every(([bc, nBase, nUp, st]) => !!bc && bc.status === "behind" && bc.behind === 1 && bc.upstream === null && nBase === 1 && nUp === 0 && st === undefined),
      "E-U1 kept": js(upStored.upstream) === js(UP) && js((upCur.baseCheck || {}).upstream) === js(UP),
      // (a function: on a tree without the strings it fails here, never the file)
      "E-U2 current: the warning, the summary clause": () => (upCur.baseCheck || {}).status === "current" && js(upCur.warnings.filter(isUp)) === js([B.baseUpstream("origin/main", 2, "main", x.slug)]) &&
        js(baseLine(upCur)) === js(["Base: `main` @ccccccc — the project checks ran on a branch containing it" + B.baseSummaryUpstream("origin/main", 2)]) &&
        /; origin\/main, its upstream, has 2 commit\(s\) more \(as of the last fetch before the checks ran\)$/.test(baseLine(upCur)[0] || ""),
      "…behind: right after the base warning": warnAt(upBehind)[0] >= 0 && warnAt(upBehind)[1] === warnAt(upBehind)[0] + 1,
      "…same-tree: the warning too": (upSame.baseCheck || {}).status === "same-tree" && upSame.warnings.filter(isUp).length === 1 && upSame.warnings.filter(isBase).length === 0,
      "U8 (engine) moved: no upstream warning, no clause, the record's upstream kept": (upMoved.baseCheck || {}).status === "moved" && upMoved.warnings.filter(isUp).length === 0 &&
        !/upstream/.test(baseLine(upMoved)[0] || "x upstream") && js(upMoved.baseCheck.upstream) === js(UP) && upMoved.warnings.filter(isBase).length === 1,
      "beyond 0: nothing": upZero.warnings.filter(isUp).length === 0 && !/upstream/.test(baseLine(upZero)[0] || "x upstream"),
      readyToFinish: upCur.readyToFinish === true && upBehind.readyToFinish === true,
    });

    // 1.46 BASE-M (E-M1…E-M3): `sameTree` — the base's tip had the checked HEAD's tree — kept only as `true` (anything else: the field
    // dropped, the record reads behind, louder); status `same-tree`, quiet, its summary clause; `moved` still tested over every record (a
    // sameTree record whose base then moved reads moved); a sameTree record beside another check's behind 2 record reads behind.
    const emSame = fin(x, [item("test", CHECK, base({ behind: 1, sameTree: true }))]);
    const emStored = stored(x).onBase;
    const em1 =["true", 1, false, null].map((v) => (fin(x, [item("test", CHECK, base({ behind: 1, sameTree: v }))]).baseCheck || {}).status);
    const em2 = fin(x, [item("test", CHECK, base({ behind: 1, sameTree: true, tip: OLD }))]);
    const em3 = fin(x2, [item("test", CHECK, base({ behind: 1, sameTree: true })), item("lint", LINT, base({ behind: 2 }))]);
    all("1.46 BASE-M E-M1…E-M3: sameTree is kept only as true (else dropped → behind); a same-tree record reads same-tree, quiet, with its summary clause; its base moved since → moved; beside another check's behind record → behind (got " +
      js({ emSame: [emSame.baseCheck, emSame.warnings.filter(isBase), baseLine(emSame)], em1, em2: em2.baseCheck && em2.baseCheck.status, em3: em3.baseCheck && [em3.baseCheck.status, em3.baseCheck.behind] }) + ")", {
      sameTree: (emSame.baseCheck || {}).status === "same-tree" && emSame.baseCheck.behind === 1 && emSame.warnings.filter(isBase).length === 0 && emSame.readyToFinish === true &&
        js(baseLine(emSame)) === js(["Base: `main` @ccccccc — its tip has the tree of the commit the checks ran on"]) && !!emStored && emStored.sameTree === true,
      "E-M1 only true": js(em1) === js(["behind", "behind", "behind", "behind"]),
      "E-M2 moved over every record": (em2.baseCheck || {}).status === "moved",
      "E-M3 behind beats same-tree": (em3.baseCheck || {}).status === "behind" && em3.baseCheck.behind === 2,
    });

    // 1.46 BASE-S (E-S1 / E-S2): a symbolic ref is followed through the same rule — a cycle (a → b → a) returns null and RETURNS (a
    // child with a deadline: the bound is what ends it); a target holding `..` (a sha file outside the refs) → null; a target under
    // refs/tags → null (git follows it: "equal or null, never another sha"); a symref to a packed-only ref → its packed line
    fs.writeFileSync(path.join(x.g, "refs", "heads", "cyc-a"), "ref: refs/heads/cyc-b\n");
    fs.writeFileSync(path.join(x.g, "refs", "heads", "cyc-b"), "ref: refs/heads/cyc-a\n");
    fs.writeFileSync(path.join(x.g, "refs", "heads", "escape"), "ref: refs/heads/../../outside\n");
    fs.writeFileSync(path.join(x.g, "refs", "heads", "to-tag"), "ref: refs/tags/v1\n");
    fs.mkdirSync(path.join(x.g, "refs", "tags"), { recursive: true });
    fs.writeFileSync(path.join(x.g, "refs", "tags", "v1"), TIP + "\n");
    fs.writeFileSync(path.join(x.g, "refs", "heads", "to-remote"), "ref:\trefs/remotes/origin/main\r\n"); // origin/main: packed only (E8)
    // (1.46 fix round 1, R1-FINISH-04: a blank BEFORE `ref:` is a spelling git refuses — "ignoring broken ref" — never followed to
    // main's sha; its twin without the blank, E8's `sym`, reads TIP)
    fs.writeFileSync(path.join(x.g, "refs", "heads", "blank-sym"), " ref: refs/heads/main\n");
    const child = require("child_process").spawnSync(process.execPath, ["-e",
      "const E = require(" + js(require.resolve("./lib/engine/index.js")) + "); process.stdout.write(JSON.stringify(E.gitRefSha(" + js(x.g) + ", \"refs/heads/cyc-a\")));"],
      { encoding: "utf8", timeout: 20000 });
    const es = { cycle: child.status === 0 && !child.error ? child.stdout : "no answer: " + (child.error ? child.error.code : child.status) + " " + String(child.stderr || "").slice(0, 300),
      escape: E.gitRefSha(x.g, "refs/heads/escape"), tag: E.gitRefSha(x.g, "refs/heads/to-tag"), remote: E.gitRefSha(x.g, "refs/heads/to-remote"),
      blank: E.gitRefSha(x.g, "refs/heads/blank-sym"), unblanked: E.gitRefSha(x.g, "refs/heads/sym") };
    all("1.46 BASE-S E-S1 / E-S2: gitRefSha follows a symbolic ref through its own rule — a cycle returns null (and returns), a target with .. or under refs/tags → null, a tab-spelled CRLF symref to a packed-only refs/remotes ref → its sha; (fix round 1) a blank before `ref:`, a spelling git refuses → null (got " + js(es) + ")", {
      "E-S1 a cycle → null, returned": es.cycle === "null",
      "a blank before ref: → null (its twin without the blank → its sha)": es.blank === null && es.unblanked === TIP,
      "E-S2 a target out of the refs → null": es.escape === null,
      "a tag target → null": es.tag === null,
      "a packed target, git's spellings": es.remote === TIP,
    });

    // the standing sits AFTER the gateOnly return: the execution gate (doctor's, the approval's) reads no file of the repository; the
    // full finish of the same record reads the base's ref file (a feature with no branch record: nothing else reads .git)
    fin(x, [item("test", CHECK, base({ tip: OLD }))]);
    // (1.46: under its refs/, by the git dir's real path — every .state.json read now also reads the guards' floor: .git/HEAD, .git/.specs)
    const under = path.join(fs.realpathSync.native(path.join(x.p, ".git")), "refs") + path.sep;
    const gate = fsCalls(under, () => E.finishFeature(x.p, x.slug, { gateOnly: true }));
    const full = fsCalls(under, () => E.finishFeature(x.p, x.slug));
    const gateIds = E.finishFeature(x.p, x.slug, { gateOnly: true }).checks.map((c) => c.id);
    all("1.45 BASE: the execution gate (finish gateOnly) reads no ref file and no base blocker; the full finish reads the base's ref (got " + js({ gate, full, gateIds }) + ")", {
      gateNone: Object.values(gate).reduce((a, b) => a + b, 0) === 0 && !gateIds.some((id) => /base/.test(id)),
      fullReads: (full.readFileSync || 0) > 0,
    });
  }
};
