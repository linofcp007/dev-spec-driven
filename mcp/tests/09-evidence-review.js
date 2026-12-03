"use strict";
// Evidence — the first pass (1.45, TRUST T1): the review rounds a ticked task's ledger STATES (`Task N: review rounds R`), read at the tick and stored on its run (`review`), raised by the reference's round shapes, absent = not stated (never 0); spec_metrics' per-feature `review`, the project totals, the CLI lines; the ledger header and the reference block (parity); the reads as counts.

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, all, eq, rpc, payload, S, tmp, fsCalls, cliIn, handRoadmap, root, __dirname }) => {
  const js = JSON.stringify;
  const E = require(path.join(__dirname, "lib", "engine", "index.js"));
  const M = (l) => S.msg(l || "en").metrics;
  // a message by key — one the engine lacks (the parent commit) reads as a sentinel, so every row runs and fails there
  const say = (l, k, ...a) => { const v = M(l)[k]; return typeof v === "function" ? v(...a) : v === undefined ? "<no metrics." + k + ">" : v; };
  const sayE = (...a) => { const f = S.msg("en").evidence.reviewNotStated; return typeof f === "function" ? f(...a) : "<no evidence.reviewNotStated>"; };
  const PASS = { command: "npm test", exitCode: 0, summary: "3 passing" };
  const call = async (name, args) => payload(await rpc("tools/call", { name, arguments: args }));
  const proj = (name, tasks, feature = "Login") => {
    const p = path.join(tmp, "proj-rv-" + name);
    S.initProject(p, ["core"], "en");
    handRoadmap(p); // the roadmap is not under test here
    const f = S.createFeature(p, { name: feature, tracks: ["core"] });
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "# Tasks\n\n" + tasks);
    return { p, f, slug: f.slug, ledger: path.join(f.dir, ".execution", "ledger.md") };
  };
  const task = (n, extra = "  - _Verify: npm test_\n") => `- [ ] ${n}. Task ${n}\n` + extra;
  const briefs = (x, ns) => ns.forEach((n) => S.taskBrief(x.p, x.slug, n, { write: true }));
  const led = (x, lines) => fs.appendFileSync(x.ledger, lines.join("\n") + "\n");
  const tick = (x, n, ev = PASS) => S.completeTask(x.p, x.slug, n, ev);
  const state = (x) => JSON.parse(fs.readFileSync(path.join(x.f.dir, ".state.json"), "utf8"));
  const runOf = (x, n) => (state(x).evidence || {})[String(n)] || {};

  // --- the rule, task by task: stated, raised by the shapes, the last statement, the boundaries, the list marker, the exact number
  const A = proj("rule", [1, 2, 3, 4, 5, 6, 7, 8].map((n) => task(n)).join(""));
  briefs(A, [1, 2, 3, 4, 5, 6, 7, 8]);
  led(A, [
    "Task 1: dispatched (base a1b2c3d, model sonnet)",
    "Task 12: fix round 4/5 (another task's number — never task 1's)",
    "Task 1: review rounds 0",
    "- Task 2: fix round 1/5 (2 addressed)",
    "- Task 2: fix round 2/5 (1 addressed)",
    "* Task 2: review rounds 1", // a list item, stated lower than its rounds: the shapes raise it to 2
    "Task 3: fix round 2/5 (commits a1b2c3d..e4f5a6b)",
    "Task 3: review rounds 0", // stated 0 after a round 2: 2 (the union)
    "Task 4: review rounds 3",
    "Task 4: review rounds 1", // the LAST statement wins: 1
    "Task 5: fix round 3297e1f (a sha, not a round)",
    "Task 5: fix round 123",
    "Task 5: review rounds 0", // digits glued to a word, three digits: no round — 0
    "Task 6: review rounds 12x", // no statement: unreported
    "Task 7: redo from BASE a1b2c3d (round 3) — attempt discarded by f4e5d6c",
    "Task 7: review rounds 0", // a redo is a round: 3
    "Ruling: keep round 2 decimals — the invoice rule — a cent off if wrong",
    "Task 8: minor (deferred): round 2 decimals",
    "Task 8: review rounds 0", // prose never raises: 0
  ]);
  const ticks = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => tick(A, n));
  const got = ticks.map((r) => (r.review === undefined ? "absent" : r.review));
  all("1.45 first pass: the tick stores the review rounds the ledger STATES (`Task N: review rounds R`, the last statement of that exact number, an optional list marker), raised by the task's `fix round R` / `(round R)` lines (a redo is a round), never by prose, a sha or a 3-digit number; a malformed statement is none (unreported) (got " +
    js({ got, notes: ticks.map((r) => !!r.reviewNote), runs: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => runOf(A, n).review) }) + ")", {
    ticked: ticks.every((r) => r.ok && r.verified),
    stated0: js(got[0]) === js({ rounds: 0 }) && js(runOf(A, 1).review) === js({ rounds: 0 }), // R1, R8 (task 12's line is not task 1's)
    listMarkerRaised: js(got[1]) === js({ rounds: 2 }), // R2
    union: js(got[2]) === js({ rounds: 2 }), // R-union
    last: js(got[3]) === js({ rounds: 1 }), // R-last
    boundaries: js(got[4]) === js({ rounds: 0 }), // R-sha
    malformed: got[5] === null && typeof ticks[5].reviewNote === "string" && js(runOf(A, 6).review) === js({ rounds: null }),
    redo: js(got[6]) === js({ rounds: 3 }), // R-redo
    prose: js(got[7]) === js({ rounds: 0 }), // R-prose
    noteOnlyWhenUnstated: ticks.filter((r) => r.reviewNote).length === 1 && ticks.every((r) => r.note === undefined || !/review rounds/.test(r.note)),
    inHistory: runOf(A, 2).history.some((h) => js(h.review) === js({ rounds: 2 })),
  });
  const mA = S.metrics(A.p, A.slug);
  // stated tasks 1 2 3 4 5 7 8 → rounds 0 2 2 1 0 3 0: 7 tasks, 3 first passes, 8 rounds; task 6 not stated
  eq(mA.review, { source: "ledger", tasks: 7, firstPass: 3, rate: 42.9, rounds: 8, perTask: 1.14, unreported: 1 },
    "1.45 first pass: spec_metrics {name} — `review` {source: \"ledger\", tasks, firstPass, rate, rounds, perTask, unreported} over the tasks ticked now (R5–R11)");
  ok(S.metricsLines(mA).includes(say("en", "review", 3, 7, 42.9, 1.14, 1)), "1.45 first pass: the feature's CLI line — first pass k of n, the rounds per task, as the controller's ledger states it, the not-stated count");

  // --- absent: a brief was written, the ledger states nothing → unreported, never 0; no brief and no line → no record
  const B = proj("absent", task(1) + task(2) + task(3));
  briefs(B, [1, 2]);
  led(B, ["Task 1: fix round 1/5 (2 addressed)"]); // rounds named, never stated
  const b1 = tick(B, 1);
  fs.rmSync(B.ledger); // task 2: a brief, no ledger at all
  const b2 = tick(B, 2), b3 = tick(B, 3); // task 3: no brief, no ledger
  const mB = S.metrics(B.p, B.slug);
  all("1.45 first pass: a briefed task whose ledger states no `review rounds` line (rounds named in other lines, or no ledger) is UNREPORTED — run `review {rounds: null}`, the result's `review: null` + `reviewNote` (its own key) —, never a first pass; a task with no brief and no line gets no record and no note; metrics: tasks 0, unreported 2, rate / perTask null (got " +
    js({ b1: [b1.review, b1.reviewNote], b2: [b2.review, !!b2.reviewNote], b3: ["review" in b3, "reviewNote" in b3], runs: [1, 2, 3].map((n) => runOf(B, n).review), review: mB.review }) + ")", {
    absentNamed: b1.ok && b1.review === null && b1.reviewNote === sayE(1) && js(runOf(B, 1).review) === js({ rounds: null }),
    noLedger: b2.ok && b2.review === null && typeof b2.reviewNote === "string" && js(runOf(B, 2).review) === js({ rounds: null }),
    noBrief: b3.ok && !("review" in b3) && !("reviewNote" in b3) && runOf(B, 3).review === undefined,
    metrics: js(mB.review) === js({ source: "ledger", tasks: 0, firstPass: 0, rate: null, rounds: 0, perTask: null, unreported: 2 }),
    line: S.metricsLines(mB).includes(say("en", "noReview", 2)),
  });

  // --- the guards: a shared number, a failed run, a note, a re-check, an undo, a caller's `review`, a hand-edited count
  const C = proj("guards", task(1) + task(2) + "- [ ] 3. Shared A\n  - _Verify: npm test_\n- [ ] 3. Shared B\n  - _Verify: npm test_\n" +
    task(4) + task(5, "") + task(6) + task(7) + task(8) + task(9) + task(10) + task(11));
  briefs(C, [1, 2, 4, 5, 6, 7, 8, 9, 10, 11]);
  led(C, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => `Task ${n}: review rounds 0`));
  const c1 = tick(C, 1);
  tick(C, 2);
  led(C, ["Task 1: review rounds 2"]); // stated AFTER the tick: a re-check never reads it again
  const c1again = tick(C, 1); // alreadyDone: a re-run, no tick
  const c3 = tick(C, 3); // a number two tasks share
  const c4 = tick(C, 4, { command: "npm test", exitCode: 1, summary: "1 failing" });
  const c5 = tick(C, 5, "checked by hand"); // no _Verify:_: a note ticks it, no run
  tick(C, 6);
  const undo = S.completeTask(C.p, C.slug, 6, null, { undo: true, reason: "not done" });
  const c7 = S.completeTask(C.p, C.slug, 7, { ...PASS, review: { rounds: 5 } }); // a caller's review: dropped (normalizeEvidence) — the ledger's 0 is stored
  for (const n of [8, 9, 10, 11]) tick(C, n);
  const st = state(C);
  const bad = { 8: "2", 9: -1, 10: 1e3, 11: 2.5 };
  for (const [n, v] of Object.entries(bad)) st.evidence[n].review = { rounds: v };
  fs.writeFileSync(path.join(C.f.dir, ".state.json"), js(st, null, 2));
  const mC = S.metrics(C.p, C.slug);
  all("1.45 first pass: no record on a shared number, a failed run, a note (no run) or a re-check of a done task (its new run carries none; the tick's stays in the history and is what metrics read); an undone task is not counted; a caller's `review` is dropped; a hand-edited count (\"2\", -1, 1000, 2.5) reads unreported, never 0 (got " +
    js({ c1: c1.review, again: [c1again.alreadyDone, "review" in c1again, runOf(C, 1).review], c3: [c3.ok, "review" in c3, runOf(C, 3).review], c4: [c4.ok, runOf(C, 4).review], c5: [c5.ok, runOf(C, 5).review],
      undo: undo.ok, c7: runOf(C, 7).review, review: mC.review }) + ")", {
    recheck: js(c1.review) === js({ rounds: 0 }) && c1again.alreadyDone === true && !("review" in c1again) && runOf(C, 1).review === undefined &&
      runOf(C, 1).history.some((h) => js(h.review) === js({ rounds: 0 })),
    shared: c3.ok && !("review" in c3) && runOf(C, 3).review === undefined,
    failed: c4.ok === false && runOf(C, 4).exitCode === 1 && runOf(C, 4).review === undefined,
    note: c5.ok && runOf(C, 5).review === undefined,
    callerDropped: js(runOf(C, 7).review) === js({ rounds: 0 }) && c7.ok,
    // counted: 1 (0, from the history), 2 (0), 7 (0, the ledger's — never the caller's 5) — not 6 (undone), 3 / 4 / 5 (no record); 8–11 unreported
    metrics: js(mC.review) === js({ source: "ledger", tasks: 3, firstPass: 3, rate: 100, rounds: 0, perTask: 0, unreported: 4 }) && undo.ok,
  });

  // --- the project: totals (sum-based) and aggregates.firstPassRate over the features with a stated task; no data → the no-data lines
  {
    const pay = S.createFeature(A.p, { name: "Pay", tracks: ["core"] });
    fs.writeFileSync(path.join(pay.dir, "tasks.md"), "# Tasks\n\n" + task(1));
    S.taskBrief(A.p, "pay", 1, { write: true });
    fs.appendFileSync(path.join(pay.dir, ".execution", "ledger.md"), "Task 1: fix round 1/5 (1 addressed)\nTask 1: review rounds 1\n");
    S.completeTask(A.p, "pay", 1, PASS);
    S.createFeature(A.p, { name: "Idle", tracks: ["core"] }); // no record: out of the aggregate
    const pm = S.metrics(A.p);
    const T = pm.totals;
    const NP = proj("none", task(1));
    const none = S.metrics(NP.p);
    all("1.45 first pass: the project's totals — reviewTasks, firstPassTasks, firstPassRate, reviewRounds, roundsPerTask, reviewUnreported (sums over the features) — and aggregates.firstPassRate over the features with a stated task; a project with none says no data on its line (got " +
      js({ T: [T.reviewTasks, T.firstPassTasks, T.firstPassRate, T.reviewRounds, T.roundsPerTask, T.reviewUnreported], agg: pm.aggregates.firstPassRate, none: none.totals.firstPassRate }) + ")", {
      totals: T.reviewTasks === 8 && T.firstPassTasks === 3 && T.firstPassRate === 37.5 && T.reviewRounds === 9 && T.roundsPerTask === 1.13 && T.reviewUnreported === 1,
      aggregate: js(pm.aggregates.firstPassRate) === js({ n: 2, avg: 21.45, median: 21.45 }),
      line: S.metricsLines(pm).includes(say("en", "reviewTotals", 3, 8, 37.5, 1.13, 1)),
      noData: none.totals.reviewTasks === 0 && none.totals.firstPassRate === null && none.totals.roundsPerTask === null && S.metricsLines(none).includes(say("en", "noReviewTotals", 0)) &&
        none.features[0].review === null && S.metricsLines(S.metrics(NP.p, NP.slug)).includes(say("en", "noReview", 0)),
    });
  }

  // --- (1.45 review 1, R1-TRUST-03's M18) the aggregate's "no data, never 0": a feature whose every task is unreported has a
  // `review` with rate null — out of aggregates.firstPassRate, never a 0 % beside the stated one
  {
    const G = proj("agg-unreported", task(1), "Stated");
    briefs(G, [1]);
    led(G, ["Task 1: review rounds 0"]);
    tick(G, 1);
    const un = S.createFeature(G.p, { name: "Unstated", tracks: ["core"] });
    fs.writeFileSync(path.join(un.dir, "tasks.md"), "# Tasks\n\n" + task(1));
    S.taskBrief(G.p, un.slug, 1, { write: true });
    S.completeTask(G.p, un.slug, 1, PASS); // briefed, no statement: unreported
    const pg = S.metrics(G.p);
    const byName = Object.fromEntries((pg.features || []).map((f) => [f.feature || f.slug || f.name, f.review]));
    all("1.45 review 1: aggregates.firstPassRate leaves out a feature whose every task is unreported (its review rate null) — never a 0 % beside the stated one (got " +
      js({ agg: pg.aggregates && pg.aggregates.firstPassRate, reviews: byName }) + ")", {
      unreportedFeature: () => (pg.features || []).some((f) => f.review && f.review.rate === null && f.review.unreported === 1 && f.review.tasks === 0),
      aggregate: () => js(pg.aggregates.firstPassRate) === js({ n: 1, avg: 100, median: 100 }),
    });
  }

  // --- parity (lesson 7): the reference's own ledger block, read by the rule — task 3 states 2 (its ui review and ui re-review name
  // rounds 1 and 2); the header the brief writes, in every language, holds no task line and lists the stated one
  {
    const ref = fs.readFileSync(path.join(root, "skills", "dev-spec-driven", "references", "subagent-execution.md"), "utf8");
    const block = (ref.match(/Ledger lines \(one per event, appended\):\r?\n\r?\n```\r?\n([\s\S]*?)```/) || [])[1] || "";
    const R = proj("parity", task(1) + task(2) + task(3));
    briefs(R, [3]);
    fs.writeFileSync(R.ledger, block);
    const r3 = tick(R, 3);
    const headers = ["en", "pt", "es", "pt-BR"].map((l) => {
      const d = path.join(tmp, "proj-rv-hdr-" + l);
      fs.mkdirSync(path.join(d, ".execution"), { recursive: true });
      fs.writeFileSync(path.join(d, ".execution", "ledger.md"), require(path.join(__dirname, "lib", "i18n.js")).brief(l).ledgerHeader("x"));
      fs.writeFileSync(path.join(d, ".execution", "task-1-brief.md"), "# brief\n");
      return { l, read: typeof E.ledgerReview === "function" ? E.ledgerReview(d, 1) : "no ledgerReview", lists: /Task N: review rounds R \(/.test(fs.readFileSync(path.join(d, ".execution", "ledger.md"), "utf8")) };
    });
    all("1.45 first pass: PARITY — the reference's ledger block (subagent-execution.md) read by the tick's rule gives task 3 `rounds 2` (stated 2, its ui rounds 1 and 2); each language's ledger header lists `Task N: review rounds R` and reads as no statement (got " +
      js({ r3: r3.review, block: block.length, headers }) + ")", {
      block: /Task 3: review rounds 2\r?\nTask 3: complete/.test(block) && r3.ok && js(r3.review) === js({ rounds: 2 }),
      headers: headers.every((h) => h.lists && js(h.read) === js({ rounds: null })),
      paths: () => { const p = E.executionPaths(R.f.dir, 3); return p.ledger === R.ledger && p.brief === path.join(R.f.dir, ".execution", "task-3-brief.md") && fs.existsSync(p.brief); },
    });
  }

  // --- the surfaces: MCP's spec_complete_task carries `review` / `reviewNote` (stable keys); the CLI's `done` prints the note
  {
    const X = proj("surfaces", task(1) + task(2));
    briefs(X, [1, 2]);
    led(X, ["Task 1: review rounds 1"]);
    const viaMcp = await call("spec_complete_task", { name: X.slug, number: 1, evidence: PASS, projectDir: X.p });
    const viaCli = cliIn(["done", X.slug, "2", "--cmd", "npm test", "--exit", "0", "--evidence", "3 passing", "--project", X.p], { env: process.env });
    all("1.45 first pass: spec_complete_task over MCP carries `review` {rounds}; the CLI's `done` of a briefed task whose ledger states nothing prints the reviewNote on its own line (got " +
      js({ mcp: viaMcp.review, cli: viaCli.stdout }) + ")", {
      mcp: viaMcp.ok && js(viaMcp.review) === js({ rounds: 1 }) && !("reviewNote" in viaMcp),
      cli: viaCli.status === 0 && viaCli.stdout.includes("  ⚠ " + sayE(2)),
    });
  }

  // --- the cost, as COUNTS: a tick reads the ledger once (never the brief's bytes); a re-check of a done task reads neither
  {
    const K = proj("count", task(1) + task(2));
    briefs(K, [1, 2]);
    led(K, ["Task 1: review rounds 0"]);
    const brief2 = path.join(K.f.dir, ".execution", "task-2-brief.md"), brief1 = path.join(K.f.dir, ".execution", "task-1-brief.md");
    const stated = { ledger: fsCalls(K.ledger, () => tick(K, 1)) };
    const absentBrief = fsCalls(brief2, () => tick(K, 2));
    const recheck = { ledger: fsCalls(K.ledger, () => tick(K, 1)), brief: fsCalls(brief1, () => tick(K, 1)) };
    all("1.45 first pass: the cost is one ledger read per tick (readFileSync 1 — the stated line needs no look at the brief; with none the brief is looked up, never read) and none on a re-check of a done task (got " +
      js({ stated, absentBrief, recheck }) + ")", {
      stated: stated.ledger.readFileSync === 1,
      absent: !absentBrief.readFileSync && (absentBrief.lstatSync || 0) + (absentBrief.statSync || 0) + (absentBrief.existsSync || 0) >= 1,
      recheck: !recheck.ledger.readFileSync && !recheck.brief.readFileSync,
    });
  }
};
