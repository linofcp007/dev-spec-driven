"use strict";
// Guards and hooks — the autopilot's run history (1.61): each end line's time (feature-end / end `at`), the earlier runs kept in
// .specs/.execution/runs.jsonl (one summary line per run, written when the next run starts; the last 100), `run report --history`'s
// engine call (runHistory: newest first, the last run marked), the recent pace (the median minutes per ticked task of the newest 20
// feature ends) and `run plan`'s estimate (the open tasks it would take at that pace). A summary is read back like the record: every
// value checked. (10-guards-autopilot-run.js holds the run and its record; cli/tests/10-guards-run.js `run report --history`.)

const fs = require("fs");
const path = require("path");

exports.run = async ({ all, S, tmp }) => {
  const js = JSON.stringify;
  const call = (name, ...a) => { try { return typeof S[name] === "function" ? S[name](...a) : null; } catch (e) { return { threw: String(e && e.message) }; } };
  const EXEC = (p) => path.join(p, ".specs", ".execution");
  const histOf = (p) => { try { return fs.readFileSync(path.join(EXEC(p), "runs.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return null; } };
  const writeHist = (p, lines) => { fs.mkdirSync(EXEC(p), { recursive: true }); fs.writeFileSync(path.join(EXEC(p), "runs.jsonl"), lines.map((l) => (typeof l === "string" ? l : js(l))).join("\n") + "\n"); };
  const T0 = Date.UTC(2026, 11, 20, 10, 0);
  const iso = (min) => new Date(T0 + min * 60000).toISOString();
  const start = (p, run, o = {}) => S.autopilotRecord(p, [{ ev: "start", run: iso(run), at: iso(run), session: "s", mode: "run", away: o.away === true, lang: "en",
    queue: o.queue || ["alpha"], skipped: [], decisions: {}, ...(o.until ? { until: o.until } : {}) }], { start: true });
  const end = (p, run, lines) => S.autopilotRecord(p, lines.map((l) => ({ run: iso(run), ...l })));
  // a summary line as the history keeps it: a run at `run` minutes, its features' ends at their own minutes (null: no time)
  const sum = (run, features, o = {}) => ({ run: iso(run), at: iso(run), endAt: null, mode: "run", away: false, end: "done",
    features: features.map(([min, ticked], i) => ({ feature: "f" + i, end: "done", ticked, at: min === null ? null : iso(run + min) })), ...o });

  // ---- fixtures --------------------------------------------------------------------------------------------------------------
  const fill = (dir, name) => {
    const w = (rel, txt) => fs.writeFileSync(path.join(dir, rel), txt);
    w("classification.md", `# Classification: ${name}\n\n## Mode\nSpec\n\n## Active Tracks\ncore\n\n## Signals\n- none, plain feature\n\n## Blast Radius\nLow; one module.\n\n## Compliance Tags\nnone\n`);
    w("requirements.md", `# Feature: ${name}\n\n## Summary\nUsers pay their invoices.\n\n## User Stories (prioritized — each independently testable)\n\n### US-1 (P1 — MVP): Pay\n` +
      "**As a** user, **I want** to pay, **so that** my invoice is settled.\n**Why P1:** nothing works without it.\n**Independent Test:** Can be fully tested by paying and delivers a receipt, without the other stories.\n\n" +
      "#### Acceptance Criteria (EARS)\n1. **US-1.AC-1** — WHEN the user submits a valid card THE SYSTEM SHALL charge it\n2. **US-1.AC-2** — IF the card is declined THEN THE SYSTEM SHALL show an error\n\n" +
      "## Success Criteria (measurable, technology-agnostic)\n- **SC-001** — 95% of payments complete in under 2 seconds\n\n## Edge Cases & Error Handling\n- **EC-1** — Expired card: show the expiry message\n\n" +
      "## Non-Functional Requirements\n- **NFR-1** — p95 latency under 300 ms\n\n## Out of Scope\n- Refund disputes\n\n## Assumptions\n- Users already have accounts\n");
    w("design.md", `# Design: ${name}\n\n## Overview\nA form posts to /pay; the server charges the card.\n\n## Architecture\nThe web app calls the payment service.\n\n## Data Models\nInvoice { id, amount }\n\n` +
      "## API Contracts\nPOST /pay returns 200 or 402.\n\n## Security Considerations\nCards never touch our servers.\n\n## Error Handling\nA declined card gives 402.\n\n## Testing Strategy\n- Unit tests for the handler.\n\n" +
      "## Constitution Check\n- [x] Simplicity — complies\n\n## Complexity Tracking\nNone.\n");
  };
  const RUN = 'node -e "process.exit(0)"';
  const task = (n, tag, text, ac = "US-1.AC-1") => ["- [ ] " + n + ". [" + tag + "] " + text, "  - _Requirements: " + ac + "_", "  - _Verify: " + RUN + "_"];
  const FOUR = (name) => ["# Tasks: " + name, "", "## Story US-1 (P1 — MVP)", "", ...task(1, "US1", "Charge"), ...task(2, "US1", "Decline", "US-1.AC-2"), "**Checkpoint:** one.", "",
    "## Story US-2 (P2)", "", ...task(3, "US2", "Receipt"), ...task(4, "US2", "Refund"), "**Checkpoint:** two.", ""].join("\n");
  let seq = 0;
  const proj = () => { const p = path.join(tmp, "proj-hist-" + ++seq); S.initProject(p, ["core"], "en"); return p; };
  const feat = (p, name, tasks) => {
    const r = S.createFeature(p, name, ["core"], "Invoices", undefined, "en");
    fill(r.dir, name);
    fs.writeFileSync(path.join(r.dir, "tasks.md"), tasks(name));
    S.approvePhase(p, r.slug, null, "t", { through: "tasks" });
    return r.slug;
  };
  const tick = (p, f, n) => S.completeTask(p, f, n, { command: RUN, exitCode: 0, summary: "ok" });

  // ---- the history: a start keeps the record's run, once; newest first, the last one marked ------------------------------------
  {
    const p = proj();
    start(p, 0);
    end(p, 0, [{ ev: "feature-end", at: iso(40), feature: "alpha", code: "done", ticked: [1, 2, 3, 4], decisions: 0 }, { ev: "end", at: iso(40), code: "done" }]);
    const h0 = histOf(p);
    start(p, 100, { away: true, queue: ["alpha", "beta"], until: "beta" });
    const h1 = histOf(p);
    end(p, 100, [{ ev: "feature-end", at: iso(130), feature: "alpha", code: "paused", line: "x", ticked: [5, 6, 6], decisions: 0 }]);
    start(p, 100, { away: true, queue: ["alpha", "beta"] }); // the same run's start again: nothing kept twice
    const h2 = histOf(p);
    end(p, 100, [{ ev: "feature-end", at: iso(130), feature: "alpha", code: "paused", line: "x", ticked: [5, 6], decisions: 0 }]);
    // a second end line of the same feature in the same run: the first one counts (run report's rule), once
    end(p, 100, [{ ev: "feature-end", at: iso(150), feature: "alpha", code: "done", ticked: [7], decisions: 0 }]);
    const r = call("runHistory", p);
    all("1.61 run history: a start keeps the record's earlier run as one summary line of .specs/.execution/runs.jsonl (none before a second run; a start of the SAME run keeps nothing); runHistory lists every run newest first — the record's own last, marked — with each feature's end (its first end line, once), its tasks ticked (a count) and its time (got " +
      js({ h0, h1, h2, r }).slice(0, 2400) + ")", {
      "no history before a second run": () => h0 === null,
      "the first run kept, summarized": () => !!h1 && h1.length === 1 && js(h1[0]) === js({ run: iso(0), at: iso(0), endAt: iso(40), mode: "run", away: false, end: "done",
        features: [{ feature: "alpha", end: "done", ticked: 4, at: iso(40) }] }),
      "the same run's start keeps nothing": () => !!h2 && h2.length === 1,
      "newest first, the last run marked": () => !!r && r.ok === true && Array.isArray(r.runs) && r.runs.length === 2 && r.runs[0].run === iso(100) && r.runs[0].last === true &&
        r.runs[0].away === true && r.runs[0].end === null && r.runs[0].endAt === null && r.runs[1].run === iso(0) && r.runs[1].last === undefined,
      "the last run's feature: its end, a count, its time": () => !!r && !!r.runs && js(r.runs[0].features) === js([{ feature: "alpha", end: "paused", ticked: 2, at: iso(130) }]),
      "the pace from both": () => !!r && js(r.pace) === js({ minutesPerTask: 12.5, samples: 2 }),
    });
  }

  // ---- the bound: the last 100 runs ---------------------------------------------------------------------------------------------
  {
    const p = proj();
    for (let i = 0; i <= 101; i++) start(p, i * 10); // 102 starts: runs 0…100 kept by the later ones, the oldest beyond 100 dropped
    const h = histOf(p) || [];
    const r = call("runHistory", p);
    all("1.61 run history: the last 100 runs are kept — the oldest goes first — and runHistory lists at most 100, the record's own included (got " +
      js({ n: h.length, first: h[0] && h[0].run, last: h[h.length - 1] && h[h.length - 1].run, listed: r && r.runs && r.runs.length }) + ")", {
      "100 lines": () => h.length === 100,
      "the oldest dropped": () => !!h[0] && h[0].run === iso(10) && h[99].run === iso(1000),
      "runHistory: 100, the newest first": () => !!r && r.runs.length === 100 && r.runs[0].run === iso(1010) && r.runs[0].last === true,
    });
  }

  // ---- a line anyone can write: every value checked ---------------------------------------------------------------------------
  {
    const p = proj();
    const ESC = String.fromCharCode(27);
    const many = Array.from({ length: 300 }, (_, i) => ({ feature: "f" + i, end: "done", ticked: 1, at: iso(i + 1) }));
    writeHist(p, ["not json", "[1, 2]", js({ features: [] }), js({ run: "   " }),
      js({ run: "r".repeat(500), at: "yesterday", endAt: iso(5), mode: "x".repeat(50), away: "yes", until: 7, end: 42,
        features: [{ feature: "a" + ESC + "[31m", end: "done" + ESC, ticked: -3, at: "2026-12-20" }, { feature: "", ticked: 1 }, "x", null, { feature: "b", ticked: "7", at: iso(9) }] }),
      js({ run: "big", at: iso(0), features: many })]);
    const r = call("runHistory", p);
    const hostile = r && r.runs && r.runs.find((x) => x.run.startsWith("rrr"));
    const big = r && r.runs && r.runs.find((x) => x.run === "big");
    all("1.61 run history: a line anyone can write is read value by value — not JSON, not an object or no run: none; control characters out, the run cut to 64, a time that is no UTC instant null, a mode cut to 16, away only true, until only a string, a count only a count, a feature only an object with a name, 200 at most (got " +
      js({ r }).slice(0, 2000) + ")", {
      "two lines read": () => !!r && r.runs.length === 2,
      "its strings checked": () => !!hostile && hostile.run.length === 64 && hostile.at === null && hostile.endAt === iso(5) && hostile.mode.length === 16 && hostile.away === false &&
        hostile.until === undefined && hostile.end === null,
      "its features checked": () => !!hostile && js(hostile.features) === js([{ feature: "a [31m", end: "done", ticked: 0, at: null }, { feature: "b", end: null, ticked: 0, at: iso(9) }]),
      "200 features at most": () => !!big && big.features.length === 200 && big.features[199].feature === "f199",
    });
  }

  // ---- the pace: a median, the newest 20, a time each, a tick each ---------------------------------------------------------------
  {
    const paceOf = (lines) => { const p = proj(); writeHist(p, lines); const r = call("runHistory", p); return r && r.pace; };
    const median = paceOf([sum(0, [[1, 1], [3, 1], [33, 1]])]); // 1, 2, 30 min per task: the median 2 (the mean would be 11)
    const window = paceOf([...Array.from({ length: 25 }, (_, i) => sum(i * 1000, [[100, 1]])), ...Array.from({ length: 20 }, (_, i) => sum(50000 + i * 1000, [[5, 1]]))]);
    const chain = paceOf([sum(0, [[10, 1], [null, 1], [100, 1]])]); // the feature after one with no time: no sample (its span holds two features)
    const noTick = paceOf([sum(0, [[10, 0], [40, 3]])]); // 0 ticked: no sample, its time still the boundary → 30 min / 3 = 10
    const dayLong = paceOf([sum(0, [[3000, 1], [3006, 3]])]); // 3000 min for one task: no pace; the next: 6 / 3 = 2
    const none = paceOf([sum(0, [[null, 4]])]);
    const v1 = (() => { const p = proj(); start(p, 0); end(p, 0, [{ ev: "feature-end", feature: "alpha", code: "done", ticked: [1, 2], decisions: 0 }, { ev: "end", code: "done" }]); return call("runHistory", p); })();
    all("1.61 the pace: minutes per ticked task since the run's boundary before each feature end — the median of the newest 20 samples; a feature with no time breaks the chain (no sample after it), one with no tick is no sample but still a boundary, over a day per task is no pace; none → null; a 1.60 record (no end times) gives none (got " +
      js({ median, window, chain, noTick, dayLong, none, v1: v1 && v1.pace }) + ")", {
      "the median": () => js(median) === js({ minutesPerTask: 2, samples: 3 }),
      "the newest 20": () => js(window) === js({ minutesPerTask: 5, samples: 20 }),
      "a missing time breaks the chain": () => js(chain) === js({ minutesPerTask: 10, samples: 1 }),
      "no tick: no sample, still a boundary": () => js(noTick) === js({ minutesPerTask: 10, samples: 1 }),
      "over a day per task: dropped": () => js(dayLong) === js({ minutesPerTask: 2, samples: 1 }),
      "none": () => none === null,
      "a 1.60 record": () => !!v1 && v1.pace === null && v1.runs.length === 1 && v1.runs[0].features[0].at === null && v1.runs[0].endAt === null,
    });
  }

  // ---- run plan's estimate: the open tasks it would take at that pace ----------------------------------------------------------
  {
    const p = proj();
    feat(p, "alpha", FOUR);
    const before = call("runPlan", p, {});
    writeHist(p, [sum(0, [[20, 2]])]); // 10 min per task
    const four = call("runPlan", p, {});
    tick(p, "alpha", 1);
    const three = call("runPlan", p, {});
    const story = call("runPlan", p, { until: "US-1" });
    const noOpen = (() => { const q = proj(); writeHist(q, [sum(0, [[20, 2]])]); return call("runPlan", q, {}); })();
    all("1.61 run plan's estimate: none before any run with times (null); with a pace, the open tasks the run would take (each queued feature's) × the median minutes per task, rounded; a story's stop counts its own open tasks; nothing to take: none (got " +
      js({ before: before && before.estimate, four: four && four.estimate, three: three && three.estimate, story: story && [story.until, story.estimate], noOpen: noOpen && noOpen.estimate }) + ")", {
      "none before": () => !!before && before.ok === true && before.estimate === null && before.queue.length === 1,
      "four open tasks": () => !!four && js(four.estimate) === js({ tasks: 4, minutesPerTask: 10, minutes: 40, samples: 1 }),
      "three after a tick": () => !!three && js(three.estimate) === js({ tasks: 3, minutesPerTask: 10, minutes: 30, samples: 1 }),
      "a story's stop: its own": () => !!story && story.ok === true && story.until && story.until.open === 1 && js(story.estimate) === js({ tasks: 1, minutesPerTask: 10, minutes: 10, samples: 1 }),
      "nothing to take": () => !!noOpen && noOpen.ok === true && noOpen.queue.length === 0 && noOpen.estimate === null,
    });
  }
};
