"use strict";
// Lifecycle — reverts after a finish (1.45, TRUST T3): spec_metrics' `reverts` on the ONE walk, from what git says (a fake `git` here —
// {log, show, stateFiles}, the CLI's revertFacts shape; the real one: cli/tests/12-lifecycle-reverts.js) — git's own revert line, the
// finishes a revert TOOK AWAY (parent vs revert, keyed on createdAt), counted once and marked when finished again, the tracked
// denominator, the still-finished features a later revert touched (listed, never counted), the bounds, shallow, the feature scope, the
// MCP / no-repository answers (null + a note), the CLI lines, the state-path rule, the git calls as counts.

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, all, eq, rpc, payload, S, tmp, __dirname }) => {
  const js = JSON.stringify;
  const E = require(path.join(__dirname, "lib", "engine", "index.js"));
  const M = (l) => S.msg(l || "en").metrics;
  // a message by key — one the engine lacks (the parent commit) reads as a sentinel, so every row runs and fails there
  const say = (l, k, ...a) => { const v = M(l)[k]; return typeof v === "function" ? v(...a) : v === undefined ? "<no metrics." + k + ">" : v; };
  const call = async (name, args) => payload(await rpc("tools/call", { name, arguments: args }));
  const H = (n) => (n.toString(16).padStart(2, "0") + "c0ffee").repeat(5).slice(0, 40); // a 40-hex id per number
  const day = (n) => `2026-11-${String(n).padStart(2, "0")}T10:00:00+00:00`;
  const at = (n) => `2026-11-${String(n).padStart(2, "0")}T10:00:00.000Z`;
  // one commit of `git log --pretty=medium --name-only --relative` (LOG_ARGS), as parseGitLog reads it
  const commit = (n, d, subject, body, files) => `commit ${H(n)}\nAuthor: Dev <dev@example.com>\nDate:   ${day(d)}\n\n    ${subject}\n` +
    (body ? "\n" + body.split("\n").map((l) => "    " + l).join("\n") + "\n" : "") + "\n" + files.join("\n") + "\n";
  const line = (n) => `This reverts commit ${H(n)}.`;
  // a fake git — calls counted; shows: { "<rev>:<rel>": object | text }
  const fake = (log, shows, tracked) => {
    const n = { log: 0, show: 0, stateFiles: 0 };
    return { n, git: {
      log: () => { n.log++; return log; },
      show: (rev, rel) => { n.show++; const v = shows[rev + ":" + rel]; return v == null ? null : typeof v === "string" ? v : js(v); },
      stateFiles: () => { n.stateFiles++; return tracked == null ? null : new Set(tracked); },
    } };
  };
  const proj = (name) => {
    const p = path.join(tmp, "proj-rvt-" + name);
    S.initProject(p, ["core"], "en");
    fs.mkdirSync(path.join(p, ".git"), { recursive: true }); // a repository by its files (gitDirsOf, gitRepoFacts): HEAD names main
    fs.writeFileSync(path.join(p, ".git", "HEAD"), "ref: refs/heads/main\n");
    return p;
  };
  const feature = (p, name, created, fin, files) => {
    const f = S.createFeature(p, { name, tracks: ["core"] });
    const sp = path.join(f.dir, ".state.json");
    const st = JSON.parse(fs.readFileSync(sp, "utf8"));
    st.createdAt = created;
    if (fin) st.finished = { at: fin, files: Object.fromEntries((files || []).map((x) => [x, "0".repeat(40)])) };
    fs.writeFileSync(sp, js(st, null, 2));
    return f;
  };
  const fin = (created, a) => ({ createdAt: created, finished: { at: a || at(2), files: {} } });

  // --- P1: α on six reverts (newest first) + β on two after h's finish
  const P1 = proj("alpha");
  feature(P1, "h", at(1), at(5), ["src/h.js", "src/shared.js"]);
  feature(P1, "f", "F-created", at(13)); // finished again after R5 took it
  feature(P1, "g", "G-created", at(3)); // finished, but its .state.json is not tracked (ignored)
  feature(P1, "c", "Z-created", at(3)); // restored from the archive (R2)
  feature(P1, "d2", "W-created", at(3)); // renamed from d (R3)
  const log1 = [
    commit(8, 12, "Reapply \"feat(x): tweak shared\"", line(7), ["src/shared.js"]), // β: a revert of R7, listed
    commit(7, 11, "Revert \"feat(x): tweak shared\"", line(6), ["src/shared.js"]), // β: after h's finish (11-05), listed
    commit(5, 10, "Revert \"Merge feat/f\"", line(50) + ", reversing\nchanges made to " + H(51) + ".", [".specs/f/.state.json", "src/f.js"]), // α: taken f
    commit(4, 9, "Revert \"chore(b): finish\"", "see: This reverts commit " + H(52) + " by hand", [".specs/b/.state.json"]), // no git line at a line start
    commit(3, 8, "Revert \"feature rename d → d2\"", line(53), [".specs/d/.state.json", ".specs/d2/.state.json"]), // same createdAt: not taken
    commit(2, 7, "Revert \"archive c\"", line(54), [".specs/_archive/c/.state.json", ".specs/c/.state.json"]), // same createdAt: not taken
    commit(1, 6, "Revert \"spec(e): plan\"", line(55), [".specs/e/.state.json"]), // no finish at its parent: not taken
    commit(9, 4, "Revert \"feat(h): early\"", line(56), ["src/h.js"]), // β: BEFORE h's finish (11-05): not listed
    commit(0, 3, "Revert \"Merge feat/a\"", line(57) + ", reversing\nchanges made to " + H(58) + ".", [".specs/a/.state.json", "src/a.js"]), // α: taken a
  ].join("\n");
  const shows1 = {
    [H(5) + "^1:.specs/f/.state.json"]: fin("F-created"),
    [H(4) + "^1:.specs/b/.state.json"]: fin("B-created"),
    [H(3) + "^1:.specs/d/.state.json"]: fin("W-created"), [H(3) + ":.specs/d2/.state.json"]: fin("W-created"),
    [H(2) + "^1:.specs/_archive/c/.state.json"]: fin("Z-created"), [H(2) + ":.specs/c/.state.json"]: fin("Z-created"),
    [H(1) + "^1:.specs/e/.state.json"]: { createdAt: "E-created" },
    [H(0) + "^1:.specs/a/.state.json"]: fin("A-created"),
  };
  const tracked1 = [".specs/h/.state.json", ".specs/f/.state.json", ".specs/c/.state.json", ".specs/d2/.state.json"];
  const F1 = fake(log1, shows1, tracked1);
  const r1 = S.metrics(P1, null, { git: F1.git });
  const v1 = r1.reverts || {};
  all("1.45 reverts: a revert is a commit holding git's own `This reverts commit` line at a line start (a hand-typed \"see: This reverts…\" is none); a finish it TOOK AWAY is an identity (createdAt) finished at its parent and not among its state files at the revert — a rename, an archive or a planning-only revert takes none; counted once, a feature finished again is marked, never left out; the denominator: the walk's finished features git tracks ∪ the taken ones (got " +
    js({ rate: v1.rate, reason: v1.reason, taken: v1.taken, ref: v1.ref, read: v1.read, n: F1.n }) + ")", {
    rate: js(v1.rate) === js({ taken: 2, finished: 5, pct: 40, atLeast: false }) && v1.reason === null,
    taken: js((v1.taken || []).map((x) => [x.feature, x.archived, x.revert.short, x.finishedAgain])) === js([["f", false, H(5).slice(0, 7), true], ["a", false, H(0).slice(0, 7), false]]),
    revertFields: js((v1.taken || [])[1] && v1.taken[1].revert) === js({ hash: H(0), short: H(0).slice(0, 7), date: day(3), subject: "Revert \"Merge feat/a\"" }),
    source: v1.source === "git" && v1.ref === "main" && v1.shallow === false && v1.read === 8 && v1.truncated === 0,
    noteless: !("revertsNote" in r1) || r1.revertsNote === undefined,
  });
  all("1.45 reverts: a still-finished feature a revert dated after its finish changed (its baseline files) is listed with each such revert — a Revert and its Reapply both —, never counted; one dated before its finish is not (got " +
    js(v1.touched) + ")", {
    touched: js((v1.touched || []).map((x) => [x.feature, x.reverts.map((r) => r.short), x.files])) === js([["h", [H(8).slice(0, 7), H(7).slice(0, 7)], 1]]),
  });
  all("1.45 reverts: the git calls are COUNTS — one log per project spec_metrics, one stateFiles, two shows per state file a revert touched (never for a commit without git's line, nor for a revert touching no state file) (got " +
    js(F1.n) + ")", { counts: js(F1.n) === js({ log: 1, show: 14, stateFiles: 1 }) });
  const lines1 = S.metricsLines(r1);
  const d = (n) => S.dayOf(day(n));
  all("1.45 reverts: the CLI's project lines — the rate on the ref, the features taken away (the finished-again mark), the still-finished ones a later revert changed — before the measured lines (got " +
    js(lines1.slice(-4)) + ")", {
    rate: lines1.includes(say("en", "revertsRate", 2, 5, 40, "main", false)),
    taken: lines1.includes(say("en", "revertsTaken", `f — ${H(5).slice(0, 7)}, ${d(10)} (${say("en", "finishedAgain")}); a — ${H(0).slice(0, 7)}, ${d(3)}`)),
    touched: lines1.includes(say("en", "revertsTouchedProject", `h — ${H(8).slice(0, 7)} ${d(12)} "Reapply "feat(x): tweak shared"", ${H(7).slice(0, 7)} ${d(11)} "Revert "feat(x): tweak shared""`)),
  });

  // --- the feature scope: a finished feature's own touched reverts (one log, no state read); an unfinished one reads no git, no key
  {
    const Fh = fake(log1, shows1, tracked1);
    const rh = S.metrics(P1, "h", { git: Fh.git });
    const Fg = fake(log1, shows1, tracked1);
    const rg = S.metrics(P1, "g", { git: Fg.git });
    feature(P1, "idle", "I-created", null);
    const Fi = fake(log1, shows1, tracked1);
    const ri = S.metrics(P1, "idle", { git: Fi.git });
    all("1.45 reverts: spec_metrics {name} of a finished feature — `reverts` {source, ref, touched, files, shallow}: the reverts after its finish that changed its files (none: the none line); an unfinished feature has no key and reads no git (got " +
      js({ h: rh.reverts, hn: Fh.n, g: rg.reverts, i: ["reverts" in ri, Fi.n] }) + ")", {
      h: () => js(rh.reverts) === js({ source: "git", ref: "main", shallow: false, touched: [H(8), H(7)].map((x, k) => ({ hash: x, short: x.slice(0, 7), date: day(12 - k),
        subject: k ? "Revert \"feat(x): tweak shared\"" : "Reapply \"feat(x): tweak shared\"" })), files: 1 }) && js(Fh.n) === js({ log: 1, show: 0, stateFiles: 0 }),
      hLine: () => S.metricsLines(rh).includes(say("en", "revertsTouched", 1, `${H(8).slice(0, 7)} ${d(12)} "Reapply "feat(x): tweak shared"", ${H(7).slice(0, 7)} ${d(11)} "Revert "feat(x): tweak shared""`, "main")),
      none: () => js(rg.reverts.touched) === js([]) && S.metricsLines(rg).includes(say("en", "revertsNone", "main")),
      idle: () => ri.ok && !("reverts" in ri) && !("revertsNote" in ri) && js(Fi.n) === js({ log: 0, show: 0, stateFiles: 0 }),
    });
  }

  // --- no data: no tracked finished state and none taken → reason no-state, never "0 of N"; the bound; shallow
  {
    const P2 = proj("nostate");
    feature(P2, "g2", "G2-created", at(3));
    const r2 = S.metrics(P2, null, { git: fake(commit(1, 6, "Revert \"x\"", line(2), ["src/x.js"]), {}, []).git });
    const P3 = proj("bound");
    const files = Array.from({ length: 51 }, (_, k) => `.specs/s${k + 1}/.state.json`);
    const shows3 = Object.fromEntries(files.map((rel, k) => [H(1) + "^1:" + rel, fin("S" + k)]));
    const F3 = fake(commit(1, 6, "Revert \"Merge everything\"", line(2), files), shows3, []);
    const r3 = S.metrics(P3, null, { git: F3.git });
    fs.writeFileSync(path.join(P3, ".git", "shallow"), H(9) + "\n");
    const r3s = S.metrics(P3, null, { git: fake(commit(1, 6, "Revert \"Merge everything\"", line(2), files), shows3, []).git });
    all("1.45 reverts: no finished feature's state tracked and none taken → rate null, reason no-state (said, never 0); a revert's state files past the bound (100 shows: 50 files) are counted as not read and the rate reads \"at least\"; a shallow clone is said (got " +
      js({ r2: r2.reverts && [r2.reverts.rate, r2.reverts.reason], r3: r3.reverts && [r3.reverts.rate, r3.reverts.truncated], n3: F3.n, shallow: r3s.reverts && r3s.reverts.shallow }) + ")", {
      noState: () => r2.reverts.rate === null && r2.reverts.reason === "no-state" && S.metricsLines(r2).includes(say("en", "revertsNoState", "main")),
      bound: () => js(r3.reverts.rate) === js({ taken: 50, finished: 50, pct: 100, atLeast: true }) && r3.reverts.truncated === 1 && F3.n.show === E.REVERT_SHOWS &&
        S.metricsLines(r3).includes(say("en", "revertsTruncated", 1)) && S.metricsLines(r3).includes(say("en", "revertsRate", 50, 50, 100, "main", true)),
      shallow: () => r3s.reverts.shallow === true && S.metricsLines(r3s).includes(say("en", "revertsShallow")),
    });
  }

  // --- the unread answers: MCP (no git) — null + the CLI line, the key present; no repository by its files (both surfaces alike, a git
  // object ignored); git failing (log or stateFiles null) — null + the git note
  {
    const PM = proj("mcp");
    feature(PM, "m", "M-created", at(3));
    const mcp = await call("spec_metrics", { projectDir: PM });
    const engine = S.metrics(PM);
    const mcpF = await call("spec_metrics", { name: "m", projectDir: PM });
    const PN = path.join(tmp, "proj-rvt-norepo");
    S.initProject(PN, ["core"], "en");
    feature(PN, "n", "N-created", at(3));
    const FN = fake("", {}, []);
    const noRepo = S.metrics(PN, null, { git: FN.git }), noRepoMcp = await call("spec_metrics", { projectDir: PN });
    const logFail = S.metrics(PM, null, { git: fake(null, {}, []).git }), lsFail = S.metrics(PM, null, { git: fake("", {}, null).git }), gitNull = S.metrics(PM, null, { git: null });
    all("1.45 reverts: over MCP `reverts: null` + revertsNote (the CLI line) — the key present, the feature scope too; outside a repository (its files) both surfaces answer null + the no-repository note and git is never asked; git failing → null + the git note (got " +
      js({ mcp: [mcp.reverts, mcp.revertsNote], noRepo: [noRepo.reverts, noRepo.revertsNote, FN.n], logFail: logFail.revertsNote, lsFail: lsFail.revertsNote }) + ")", {
      mcp: "reverts" in mcp && mcp.reverts === null && mcp.revertsNote === say("en", "revertsNote") && js([engine.reverts, engine.revertsNote]) === js([null, say("en", "revertsNote")]),
      mcpFeature: mcpF.ok && mcpF.reverts === null && mcpF.revertsNote === say("en", "revertsNote"),
      noRepo: noRepo.reverts === null && noRepo.revertsNote === (M().revertsUnread || {})["no-repo"] && js(FN.n) === js({ log: 0, show: 0, stateFiles: 0 }) &&
        noRepoMcp.reverts === null && noRepoMcp.revertsNote === (M().revertsUnread || {})["no-repo"],
      gitFails: [logFail, lsFail, gitNull].every((r) => r.reverts === null && r.revertsNote === (M().revertsUnread || {}).git),
      line: S.metricsLines(noRepo).includes("  " + (M().revertsUnread || {})["no-repo"]),
    });
  }

  // --- (1.45 review 1, R1-TRUST-03) documented properties the review's mutants showed unpinned: the NEWEST revert names a finish
  // taken twice (revert / Reapply / revert); `_archive/` on an archived feature's taken and touched lines; a state committed with a
  // BOM still reads; parseGitLog's cap reads "at least"; the feature scope with git's log failing → null + the git note
  {
    const PN = proj("newest");
    feature(PN, "z", "Z9-created", at(3), ["src/z.js"]);
    const arch = S.archiveFeature(PN, "z"); // finished, then archived: .specs/_archive/z — its state tracked
    const BOM = String.fromCharCode(0xfeff);
    const logN = [
      commit(5, 12, "Revert \"chore(b9): finish\"", line(61), [".specs/b9/.state.json"]), // α: its parent's state carries a BOM
      commit(4, 10, "Revert \"feat(z): tweak\"", line(60), ["src/z.js"]), // β: the archived z's file, after its finish
      commit(6, 9, "Revert \"chore(y): finish and archive\"", line(62), [".specs/_archive/y/.state.json", ".specs/y/.state.json"]), // α: archived y
      commit(3, 8, "Revert \"Reapply \"Merge feat/r\"\"", line(2), [".specs/r/.state.json"]), // α: r taken again — the newest
      commit(2, 7, "Reapply \"Revert \"Merge feat/r\"\"", line(1), [".specs/r/.state.json"]), // finished again: takes nothing
      commit(1, 6, "Revert \"Merge feat/r\"", line(50), [".specs/r/.state.json"]), // α: r taken — the oldest
    ].join("\n");
    const showsN = {
      [H(5) + "^1:.specs/b9/.state.json"]: BOM + js(fin("B9-created")),
      [H(6) + "^1:.specs/_archive/y/.state.json"]: fin("Y-created"), [H(6) + ":.specs/y/.state.json"]: { createdAt: "Y-created" },
      [H(3) + "^1:.specs/r/.state.json"]: fin("R-created"),
      [H(2) + "^1:.specs/r/.state.json"]: { createdAt: "R-created" }, [H(2) + ":.specs/r/.state.json"]: fin("R-created"),
      [H(1) + "^1:.specs/r/.state.json"]: fin("R-created"),
    };
    const rn = S.metrics(PN, null, { git: fake(logN, showsN, [".specs/_archive/z/.state.json"]).git });
    const vn = rn.reverts || {};
    const linesN = S.metricsLines(rn);
    // the cap: GITLOG_CAP commits git's grep listed (here none touches a state file) → the rate reads "at least"
    const big = Array.from({ length: 5000 }, (_, k) => `commit ${(k + 1).toString(16).padStart(40, "0")}\nAuthor: Dev <dev@example.com>\nDate:   ${day(20)}\n\n` +
      `    Revert "chore ${k}"\n\n    ${line(1)}\n\nsrc/other.js\n`).join("\n");
    const rc = S.metrics(PN, null, { git: fake(big, {}, [".specs/_archive/z/.state.json"]).git });
    feature(PN, "q", "Q-created", at(3), ["src/q.js"]); // finished, active, its state not tracked: out of the rate above
    const Fl = fake(null, showsN, []);
    const rl = S.metrics(PN, "q", { git: Fl.git });
    all("1.45 review 1 (R1-TRUST-03): a finish taken twice names the NEWEST revert; an archived feature's taken and touched lines read `_archive/<slug>`; a state committed with a BOM still reads finished; parseGitLog's cap (5,000 commits) reads \"at least\"; a finished feature's scope with git's log failing → reverts null + the git note (got " +
      js({ arch: arch.ok, rate: vn.rate, taken: (vn.taken || []).map((x) => [x.feature, x.archived, x.revert && x.revert.short]), touched: vn.touched,
        cap: rc.reverts && [rc.reverts.rate, rc.reverts.read], feature: [rl.reverts, rl.revertsNote, Fl.n] }) + ")", {
      taken: () => arch.ok && js(vn.rate) === js({ taken: 3, finished: 4, pct: 75, atLeast: false }) &&
        js(vn.taken.map((x) => [x.feature, x.archived, x.revert.short])) === js([["b9", false, H(5).slice(0, 7)], ["y", true, H(6).slice(0, 7)], ["r", false, H(3).slice(0, 7)]]),
      takenLine: () => linesN.includes(say("en", "revertsTaken", `b9 — ${H(5).slice(0, 7)}, ${d(12)}; _archive/y — ${H(6).slice(0, 7)}, ${d(9)}; r — ${H(3).slice(0, 7)}, ${d(8)}`)),
      touchedArchived: () => js(vn.touched.map((x) => [x.feature, x.archived, x.reverts.map((r) => r.short), x.files])) === js([["z", true, [H(4).slice(0, 7)], 1]]) &&
        linesN.includes(say("en", "revertsTouchedProject", `_archive/z — ${H(4).slice(0, 7)} ${d(10)} "Revert "feat(z): tweak""`)),
      cap: () => js(rc.reverts.rate) === js({ taken: 0, finished: 1, pct: 0, atLeast: true }) && rc.reverts.read === 5000 &&
        S.metricsLines(rc).includes(say("en", "revertsRate", 0, 1, 0, "main", true)),
      featureLogFails: () => rl.ok && "reverts" in rl && rl.reverts === null && rl.revertsNote === (M().revertsUnread || {}).git && Fl.n.log === 1,
    });
  }

  // --- the rules alone: the state paths a revert names (the layout + isFeatureFolder's name rule), β's predicate (dates, case)
  {
    const paths = [".specs/a/.state.json", ".specs/_archive/a/.state.json", ".specs/steering/.state.json", ".specs/templates/.state.json",
      ".specs/_archive/tracks/.state.json", ".specs/.hidden/.state.json", ".specs/_x/.state.json", ".specs/a/b/.state.json", ".specs/My Notes/.state.json",
      "x/.specs/a/.state.json", ".specs/_archive/.state.json", ".specs/a/.state.json.bak"];
    const read = typeof E.featureOfStatePath === "function" ? paths.map((p) => E.featureOfStatePath(p)) : "no featureOfStatePath";
    const c = (n, d2, files) => ({ hash: H(n), short: H(n).slice(0, 7), date: day(d2), subject: "s" + n, message: "", files });
    // c(4): dated at the finish's own instant (day(5) = at(5)) — not after it (R1-TRUST-03's M24)
    const list = [c(1, 6, ["src/A.js"]), c(2, 4, ["src/a.js"]), c(3, 6, ["src/b.js"]), c(4, 5, ["src/a.js"])];
    const hit = typeof E.revertsTouching === "function" ? E.revertsTouching(list, at(5), ["src/a.js"]) : [{ revert: { short: "no revertsTouching" } }];
    const fold = process.platform === "win32" || process.platform === "darwin";
    all("1.45 reverts: a state path is a feature's only at .specs/<slug>/ or .specs/_archive/<slug>/ with isFeatureFolder's name rule (steering never; templates / tracks holding a state are features; hidden, underscore, nested, non-slug, outside .specs/ none); β keeps a revert dated after the finish (one at its own instant is not) that changed one of the files — case-folded where the file system folds (got " +
      js({ read, hit: hit.map((h) => h.revert.short) }) + ")", {
      paths: () => js(read) === js([{ slug: "a", archived: false }, { slug: "a", archived: true }, null, { slug: "templates", archived: false }, { slug: "tracks", archived: true },
        null, null, null, null, null, null, null]),
      touching: () => js(hit.map((h) => h.revert.short)) === js(fold ? [H(1).slice(0, 7)] : []),
      folders: () => E.isFeatureFolder("a", null) === true && E.isFeatureFolder("steering", null) === false && E.isFeatureFolder(".x", null) === false && E.isFeatureFolder("_archive", null) === false,
    });
  }
};
