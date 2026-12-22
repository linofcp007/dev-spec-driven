"use strict";
// dev-spec run plan | report (1.47) — the CLI-only view of the autopilot's run: plan (the queue the run would take now, what is not
// taken and why, the approval guard, the project checks, the line to type, the retry watchdog read from the CLI's own environment)
// and report (the last run's record, .specs/.execution/run.jsonl — its lines as mcp/tests/fixtures/run-record.v1.jsonl freezes
// them). --json prints the engine's runPlan / runReport; the human lines are cliOutput.run's in the project's language; a record is a
// file anyone can write: no control character of it reaches the terminal, an unknown code is printed as itself; both only read.
// (mcp/tests/10-guards-autopilot-run.js holds the run itself, its record and runReport's rules.)

const fs = require("fs");
const path = require("path");
const MSG = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js")).msg; // a line checked against its i18n entry (1.30)

exports.run = ({ all, skip, spawnIn, tmp, require, __dirname }) => {
  const js = JSON.stringify;
  const S = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const ESC = String.fromCharCode(27), BEL = String.fromCharCode(7);
  // the CLI in this process; the watchdog as the shell the user would launch Claude Code from has it ("" = not set)
  const cli = (p, args, watchdog) => {
    const r = spawnIn([...args, "--project", p], { env: { ...process.env, SPEC_PROJECT_DIR: "", CLAUDE_PROJECT_DIR: "", CLAUDE_CODE_RETRY_WATCHDOG: watchdog ? "1" : "" } });
    let j = null;
    try { j = JSON.parse(r.stdout); } catch { j = null; }
    return { out: r.stdout + r.stderr, stdout: r.stdout, code: r.status, j };
  };
  const lines = (s) => s.split(/\r?\n/).filter(Boolean);
  // a feature whose tasks run: three sections, each closed by a checkpoint (as the MCP suite's run fixture)
  const RUN = 'node -e "process.exit(0)"';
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
  const task = (n, text, ac = "US-1.AC-1") => ["- [ ] " + n + ". [US1] " + text, "  - _Requirements: " + ac + "_", "  - _Verify: " + RUN + "_"];
  const TASKS = (name) => ["# Tasks: " + name, "", "## Phase 1", "", ...task(1, "Charge the card"), ...task(2, "Show the decline", "US-1.AC-2"), "**Checkpoint:** US-1 works.", "",
    "## Phase 2", "", ...task(3, "Retry the charge"), "**Checkpoint:** US-2 works.", "", "## Phase 3", "", ...task(4, "Email the receipt"), "**Checkpoint:** US-3 works.", ""].join("\n");
  const feat = (p, name, lang) => {
    const r = S.createFeature(p, name, ["core"], "Invoices", undefined, lang || "en");
    fill(r.dir, name);
    fs.writeFileSync(path.join(r.dir, "tasks.md"), TASKS(name));
    S.approvePhase(p, r.slug, null, "t", { through: "tasks" });
    return r.slug;
  };
  const tick = (p, f, n) => S.completeTask(p, f, n, { command: RUN, exitCode: 0, summary: "ok" });
  const setMeta = (p, meta) => { const rf = path.join(p, ".specs", "roadmap.json"), rm = JSON.parse(fs.readFileSync(rf, "utf8")); rm.meta = { ...(rm.meta || {}), ...meta }; fs.writeFileSync(rf, JSON.stringify(rm, null, 2)); };
  const record = (p, recs) => { const d = path.join(p, ".specs", ".execution"); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, "run.jsonl"), recs.map((r) => (typeof r === "string" ? r : js(r))).join("\n") + "\n"); };
  // every file below .specs/ with its size and content hash stand-in (its text): what a read-only command leaves as it found it
  const tree = (p) => { const out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else out.push([path.relative(p, f), fs.readFileSync(f, "utf8")]); } }; walk(path.join(p, ".specs")); return js(out); };

  // ---- usage: a word other than plan / report, none, or one more ----------------------------------------------------------------
  {
    const p = path.join(tmp, "run-usage"); S.initProject(p, ["core"], "en");
    const U = { none: cli(p, ["run"]), other: cli(p, ["run", "status"]), more: cli(p, ["run", "plan", "now"]), json: cli(p, ["run", "--json"]) };
    const USAGE = "dev-spec run plan [<feature>] [--until <story|feature>] | report";
    all("1.47 run (usage): `dev-spec run` takes plan or report and nothing else — exit 1 with the usage line (--json: code usage); 1.60: a second word is the feature of `plan --until` alone — without --until it is the usage line, a third word the shared unexpected-argument refusal (got " + js(U).slice(0, 1200) + ")", {
      none: () => U.none.code === 1 && U.none.out.includes(USAGE),
      other: () => U.other.code === 1 && U.other.out.includes(USAGE),
      "a second word without --until": () => U.more.code === 1 && U.more.out.includes(USAGE),
      json: () => U.json.code === 1 && !!U.json.j && U.json.j.ok === false && U.json.j.code === "usage",
    });
  }

  // ---- plan: the engine's runPlan, the watchdog from the CLI's environment, the lines ----------------------------------------------
  {
    const p = path.join(tmp, "run-plan"); S.initProject(p, ["core"], "en");
    feat(p, "alpha"); feat(p, "beta"); S.setDependency(p, "beta", "alpha");
    setMeta(p, { checks: { test: RUN }, approvalGuard: "ask" });
    const before = tree(p);
    const J0 = cli(p, ["run", "plan", "--json"], false), J1 = cli(p, ["run", "plan", "--json"], true);
    const H0 = cli(p, ["run", "plan"], false), H1 = cli(p, ["run", "plan"], true);
    const after = tree(p);
    const R = MSG("en").cliOutput.run, steps = MSG("en").claudeCode.statusLine.steps;
    const eng0 = S.runPlan(p, { watchdog: false });
    const beta = (eng0.skipped || []).find((s) => s.feature === "beta") || {};
    // 1.60: alpha's stops — every task tagged [US1], no heading naming it: one stop, its last section's, no title; 1.61: no run with
    // times recorded here — the estimate's "none yet" line
    const want0 = [R.queueHead(1), R.queueItem("alpha", steps.implement({ task: 1 })), R.stop("US-1", "Pay", 4), R.skippedHead(1), R.item(beta.reason), R.noEstimate, R.guard("ask"), R.checks("test"),
      R.guardianOff, R.line("/executeTask --autopilot run away"), R.untilHint, R.watchdogOff, R.launch("PowerShell", eng0.launch && eng0.launch.powershell), R.launch("bash / zsh", eng0.launch && eng0.launch.posix)];
    all("1.47 run plan: --json prints the engine's runPlan (the queue, each skip with its code and reason, the approval guard, the checks, dev-guardian's gate, the line to type, the watchdog read from the CLI's own environment, the launch lines); the human lines say the same in order; nothing written; 1.60: each queued feature's stops under it and the until hint after the line (got " +
      js({ j0: J0.j, h0: lines(H0.out), h1: lines(H1.out) }).slice(0, 2400) + ")", {
      "--json = runPlan": () => J0.code === 0 && js(J0.j) === js(eng0),
      "the queue and the skip": () => !!J0.j && js(J0.j.queue) === js([{ feature: "alpha", next: steps.implement({ task: 1 }), stops: [{ story: "US-1", title: "Pay", open: 4, checkpoint: "US-3 works." }] }]) && beta.code === "deps" && beta.detail === "alpha",
      "the watchdog set": () => !!J1.j && J1.j.watchdog === true && J0.j.watchdog === false,
      "the lines": () => H0.code === 0 && js(lines(H0.out)) === js(want0),
      "the watchdog set: said, no launch lines": () => js(lines(H1.out)) === js([...want0.slice(0, 11), R.watchdogOn]),
      "read only": () => before === after,
    });
  }

  // ---- 1.47 review 1: the watchdog as Claude Code reads it (NOTICE-1) and the per-launch lines (R1-PROSE-03) ------------------------
  // CLAUDE_CODE_RETRY_WATCHDOG is an environment boolean to Claude Code — 1, true, yes or on, trimmed, any case: run plan reads it the
  // engine's one way (watchdogOn). The PowerShell line sets both variables inside a try and removes them in its finally — after
  // Claude Code exits, an error or Ctrl+C included — so the window keeps neither; the POSIX line is a prefix, per process by itself.
  {
    const { spawnSync } = require("child_process");
    const p = path.join(tmp, "run-watchdog"); S.initProject(p, ["core"], "en"); feat(p, "alpha");
    const planWith = (v) => { const env = { ...process.env, SPEC_PROJECT_DIR: "", CLAUDE_PROJECT_DIR: "" }; delete env.CLAUDE_CODE_RETRY_WATCHDOG; if (v !== undefined) env.CLAUDE_CODE_RETRY_WATCHDOG = v;
      const r = spawnIn(["run", "plan", "--json", "--project", p], { env }); try { return JSON.parse(r.stdout).watchdog; } catch { return "exit " + r.status; } };
    const ON = ["1", "true", "TRUE", "yes", "On", " 1 "], OFF = ["0", "false", "no", "2", "", undefined];
    const W = { on: ON.map((v) => [v, planWith(v)]), off: OFF.map((v) => [v === undefined ? "(unset)" : v, planWith(v)]) };
    const L = S.runPlan(p, {}).launch || {};
    const VARS = ["CLAUDE_CODE_RETRY_WATCHDOG", "CLAUDE_CODE_RETRY_WATCHDOG_MAX_USAGE_LIMIT_WAIT_MS"];
    all("1.47 review 1 (NOTICE-1, R1-PROSE-03): run plan reads CLAUDE_CODE_RETRY_WATCHDOG as Claude Code does (1, true, yes, on — trimmed, any case; 0, false, no, 2, empty, unset: off); the PowerShell launch line sets both variables in a try and removes both in its finally, the POSIX line stays a per-process prefix (got " +
      js({ W, L }) + ")", {
      "on: each spelling": () => W.on.every(([, w]) => w === true),
      "off: each value": () => W.off.every(([, w]) => w === false),
      "PowerShell: set in the try, removed in the finally": () => typeof L.powershell === "string" &&
        L.powershell === "try { $env:" + VARS[0] + "='1'; $env:" + VARS[1] + "='21600000'; claude } finally { Remove-Item Env:" + VARS[0] + ", Env:" + VARS[1] + " -ErrorAction SilentlyContinue }",
      "POSIX: the prefix": () => L.posix === VARS[0] + "=1 " + VARS[1] + "=21600000 claude",
    });
    // the printed line itself, in PowerShell when there is one: `claude` stood in by a function that reports what it sees; after it —
    // and after one that throws (an error, as Ctrl+C, ends the try) — the window holds neither variable
    const shells = process.platform === "win32" ? ["powershell", "pwsh"] : ["pwsh"];
    const see = "\"IN=\" + $env:" + VARS[0] + " + \"|\" + $env:" + VARS[1];
    const after = "\"AFTER=\" + [string]$env:" + VARS[0] + " + \"|\" + [string]$env:" + VARS[1];
    const script = (body) => ["function claude { " + body + " }", "try { " + L.powershell + " } catch { }", after].join("\n");
    let ran = null;
    for (const sh of shells) {
      const env = { ...process.env }; VARS.forEach((v) => delete env[v]);
      const run = (body) => { try { const r = spawnSync(sh, ["-NoProfile", "-NonInteractive", "-Command", script(body)], { env, encoding: "utf8", windowsHide: true, timeout: 60000 }); return r.status === 0 ? String(r.stdout).trim().split(/\r?\n/) : null; } catch { return null; } };
      const ok0 = run(see);
      if (!ok0) continue;
      ran = { sh, ok: ok0, threw: run(see + "; throw 'x'") };
      break;
    }
    if (!ran) skip("1.47 review 1 (R1-PROSE-03): the printed PowerShell line run in PowerShell", "no PowerShell on this machine");
    else all("1.47 review 1 (R1-PROSE-03): the printed PowerShell line, run in " + ran.sh + ": Claude Code sees both variables, and after it exits — or throws — the window holds neither (got " + js(ran) + ")", {
      "claude sees both": () => js(ran.ok) === js(["IN=1|21600000", "AFTER=|"]),
      "a throw: removed too": () => !!ran.threw && ran.threw[0] === "IN=1|21600000" && ran.threw[ran.threw.length - 1] === "AFTER=|",
    });
  }

  // ---- report: the record of a run (the fixture's lines), the features now ----------------------------------------------------------
  {
    const p = path.join(tmp, "run-report"); S.initProject(p, ["core"], "en");
    feat(p, "alpha"); feat(p, "beta"); setMeta(p, { checks: { test: RUN } });
    S.decide(p, "alpha", { title: "ISO dates", decision: "Use ISO 8601.", context: "Reports mix formats." });
    S.decide(p, "alpha", { title: "Retry twice", decision: "Retry a failed charge twice.", context: "Card networks flake." });
    [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n)); tick(p, "beta", 1);
    const AT = "2026-12-05T10:00:00.000Z";
    const fixture = fs.readFileSync(path.join(__dirname, "..", "mcp", "tests", "fixtures", "run-record.v1.jsonl"), "utf8");
    record(p, lines(fixture.split('"<at>"').join(js(AT)).split('"<session>"').join(js("0123456789abcdef"))));
    const before = tree(p);
    const J = cli(p, ["run", "report", "--json"]), H = cli(p, ["run", "report"]);
    const after = tree(p);
    const R = MSG("en").cliOutput.run;
    const eng = S.runReport(p);
    const next = (f) => ((eng.features || []).find((x) => x.feature === f) || {}).next;
    const want = [R.head(AT, 2, false), R.ended.done,
      R.feature("alpha", R.endLabel.done), R.ticked("#1, #2, #3, #4"), R.checkpoints('"US-1 works."; "US-2 works."; "US-3 works."'), R.decisions("D-2 Retry twice"),
      R.check("test", R.checkStatus.none), R.next(next("alpha")),
      R.feature("beta", R.endLabel.paused), R.pause("Status: NEEDS_CONTEXT — ISO or locale dates?"), R.ticked("#1"), R.check("test", R.checkStatus.none), R.next(next("beta"))];
    all("1.47 run report: --json prints the engine's runReport of the last run (fixtures/run-record.v1.jsonl's lines); the human lines — the run, its end, each feature's end, its ticks, the checkpoints passed and the decisions made without the user, each check's standing, its next step now; nothing written (got " +
      js({ j: J.j, h: lines(H.out) }).slice(0, 2400) + ")", {
      "--json = runReport": () => J.code === 0 && js(J.j) === js(eng) && !!J.j && J.j.found === true && J.j.end === "done",
      "the lines": () => H.code === 0 && js(lines(H.out)) === js(want),
      "read only": () => before === after,
    });
  }

  // ---- a record anyone can write: no control character printed, an unknown code as itself, a feature gone, no end; none recorded -----
  {
    const p = path.join(tmp, "run-report-hand"); S.initProject(p, ["core"], "en");
    const RUN_ID = "2026-12-05T11:00:00.000Z";
    record(p, [{ ev: "start", run: RUN_ID, at: RUN_ID + ESC + "[2J", session: "x", mode: "run", away: true, lang: "en", queue: ["gh" + ESC + "]0;pwned" + BEL + "ost", "zeta"], skipped: [{ feature: "eta", code: "deps", detail: "zeta" + BEL }], decisions: {} },
      { ev: "feature-end", run: RUN_ID, feature: "zeta", code: "toString", ticked: [2, "x", -1, 2], decisions: 0 },
      { ev: "end", run: RUN_ID, code: "constructor" }, "not json {", { ev: "end", run: "another run", code: "done" }]);
    const H = cli(p, ["run", "report"]), J = cli(p, ["run", "report", "--json"]);
    const q = (p2) => { const r = cli(p2, ["run", "report"]); return lines(r.out); };
    const p2 = path.join(tmp, "run-report-none"); S.initProject(p2, ["core"], "en");
    const p3 = path.join(tmp, "run-report-open"); S.initProject(p3, ["core"], "en");
    record(p3, [{ ev: "start", run: RUN_ID, at: RUN_ID, session: "x", mode: "run", away: false, lang: "en", queue: ["zeta"], skipped: [], decisions: {} }]);
    const R = MSG("en").cliOutput.run;
    const ghost = (J.j && J.j.queue && J.j.queue[0]) || "";
    const none = cli(p2, ["run", "report", "--json"]);
    all("1.47 run report (a hand-written record): no control character of it reaches the terminal; an end code the CLI does not know is printed as itself (never an object's property); a queued feature gone or never reached says so; a run with no end line says none is recorded; no record: none (got " +
      js({ h: lines(H.out), ghost }).slice(0, 2000) + ")", {
      "no control character": () => H.code === 0 && ![ESC, BEL].some((c) => H.out.includes(c)) && !!ghost && ![ESC, BEL].some((c) => ghost.includes(c)),
      "the run's unknown end": () => lines(H.out)[1] === "constructor",
      "the feature's unknown end, gone": () => lines(H.out).includes(R.feature("zeta", "toString")) && lines(H.out).includes(R.ticked("#2")) && lines(H.out).includes(R.gone),
      "not reached": () => lines(H.out).includes(R.feature(ghost, R.notReached)),
      "the skip": () => lines(H.out).includes(R.skipItem("eta", "deps", "zeta")),
      "away": () => lines(H.out)[0] === R.head(RUN_ID + " [2J", 2, true),
      "no end recorded": () => js(q(p3).slice(0, 2)) === js([R.head(RUN_ID, 1, false), R.noEnd]),
      "none recorded": () => js(q(p2)) === js([R.none]) && !!none.j && none.j.found === false && none.j.ok === true,
    });
  }

  // ---- the project's language: PT (pt-BR derived) and ES -------------------------------------------------------------------------------
  {
    const RUN_ID = "2026-12-05T12:00:00.000Z";
    const out = {};
    for (const lang of ["pt", "pt-BR", "es"]) {
      const p = path.join(tmp, "run-lang-" + lang); S.initProject(p, ["core"], lang);
      record(p, [{ ev: "start", run: RUN_ID, at: RUN_ID, session: "x", mode: "run", away: false, lang, queue: ["zeta"], skipped: [], decisions: {} },
        { ev: "feature-end", run: RUN_ID, feature: "zeta", code: "stalled", ticked: [], decisions: 0 }, { ev: "end", run: RUN_ID, code: "no-progress" }]);
      const R = MSG(lang).cliOutput.run;
      out[lang] = { report: lines(cli(p, ["run", "report"]).out), plan: lines(cli(p, ["run", "plan"], false).out),
        wantReport: [R.head(RUN_ID, 1, false), R.ended["no-progress"], R.feature("zeta", R.endLabel.stalled), R.gone], wantPlanHead: [R.queueHead(0), R.guard("off"), R.noChecks, R.guardianOff, R.watchdogOff] };
    }
    all("1.47 run (languages): plan and report speak the project's language — pt, pt-BR (derived), es (got " + js(out).slice(0, 2000) + ")",
      Object.fromEntries(Object.entries(out).map(([lang, o]) => [lang, () => js(o.report) === js(o.wantReport) && js(o.plan.slice(0, 5)) === js(o.wantPlanHead) && o.wantReport[0] !== MSG("en").cliOutput.run.head(RUN_ID, 1, false)])));
  }

  // ---- 1.60 run plan [<feature>] --until <story|feature>: the stop's plan, the line that grants it; report's stop --------------------
  {
    const p = path.join(tmp, "run-until"); S.initProject(p, ["core"], "en");
    feat(p, "alpha"); feat(p, "beta");
    const before = tree(p);
    const R = MSG("en").cliOutput.run, Rr = MSG("en").autopilotRun;
    const U = {
      story: cli(p, ["run", "plan", "alpha", "--until", "us1"], true), storyJ: cli(p, ["run", "plan", "alpha", "--until", "US-1", "--json"], true),
      feature: cli(p, ["run", "plan", "--until", "alpha"], true), featureJ: cli(p, ["run", "plan", "--until=alpha", "--json"], true),
      ambiguous: cli(p, ["run", "plan", "--until", "US-1"], true), ambiguousJ: cli(p, ["run", "plan", "--until", "US-1", "--json"], true),
      noFeature: cli(p, ["run", "plan", "--until", "nope"], true), bare: cli(p, ["run", "plan", "--until"], true),
      reportUntil: cli(p, ["run", "report", "--until", "alpha"], true), featureAlone: cli(p, ["run", "plan", "alpha"], true),
    };
    const after = tree(p);
    const eStory = S.runPlan(p, { watchdog: "1", until: "US-1", feature: "alpha" }), eFeature = S.runPlan(p, { watchdog: "1", until: "alpha" });
    const RUN_ID = "2026-12-21T12:00:00.000Z";
    const p2 = path.join(tmp, "run-until-report"); S.initProject(p2, ["core"], "en");
    record(p2, [{ ev: "start", run: RUN_ID, at: RUN_ID, session: "x", mode: "run", away: false, lang: "en", queue: ["zeta"], skipped: [], decisions: {}, until: "zeta" }, { ev: "end", run: RUN_ID, code: "done" }]);
    const rep = cli(p2, ["run", "report"]), repJ = cli(p2, ["run", "report", "--json"]);
    // (mutation pass, M22) a feature with 32 stories ahead: the plan prints the first 30 stops, then how many more; --json all 32
    const p3 = path.join(tmp, "run-until-many"); S.initProject(p3, ["core"], "en");
    const many = S.createFeature(p3, "many", ["core"], "Invoices", undefined, "en");
    fill(many.dir, "many");
    const manyTasks = ["# Tasks: many", ""];
    for (let k = 1; k <= 32; k++) manyTasks.push("## Phase " + k, "", "- [ ] " + k + ". [US" + k + "] Step " + k, "  - _Requirements: US-1.AC-" + (k === 1 ? 2 : 1) + "_", "  - _Verify: " + RUN + "_", "**Checkpoint:** US-" + k + " works.", "");
    fs.writeFileSync(path.join(many.dir, "tasks.md"), manyTasks.join("\n"));
    const manyApproved = S.approvePhase(p3, many.slug, null, "t", { through: "tasks" });
    const M30 = cli(p3, ["run", "plan"]), M30j = cli(p3, ["run", "plan", "--json"]);
    const stopLines = lines(M30.out).filter((l) => /^ {4}US-\d+ /.test(l));
    all("1.60 run plan (M22): 32 stories ahead — the human plan prints the first 30 stops then +2 more; --json keeps all 32 (got " +
      js({ approved: manyApproved && manyApproved.ok, n: stopLines.length, last: stopLines.slice(-1), more: lines(M30.out).filter((l) => /more$/.test(l)), json: M30j.j && M30j.j.queue && M30j.j.queue[0] && M30j.j.queue[0].stops.length }) + ")", {
      "30 printed": () => stopLines.length === 30 && stopLines[29].startsWith("    US-30 "),
      "then +2 more": () => lines(M30.out).includes(R.stopsMore(2)),
      "--json: all": () => !!M30j.j && M30j.j.queue[0].stops.length === 32,
    });
    // (review 1, MEDIUM) the run takes nothing — alpha waits on gamma, approved through requirements alone — yet a story's line grants
    // alpha by itself: the plan still prints it
    const p4 = path.join(tmp, "run-until-alone"); S.initProject(p4, ["core"], "en");
    feat(p4, "alpha");
    const gamma = S.createFeature(p4, "gamma", ["core"], "Invoices", undefined, "en"); fill(gamma.dir, "gamma");
    S.approvePhase(p4, gamma.slug, null, "t", { through: "requirements" });
    const dep = S.setDependency(p4, "alpha", ["gamma"]);
    const alone = cli(p4, ["run", "plan", "alpha", "--until", "US-1"], true), aloneJ = S.runPlan(p4, { watchdog: "1", until: "US-1", feature: "alpha" });
    all("1.60 run plan (review 1): the run's queue empty, `run plan alpha --until US-1` still prints the line that grants alpha alone (got " +
      js({ dep: dep && dep.ok, out: lines(alone.out), queue: aloneJ && aloneJ.queue }).slice(0, 1500) + ")", {
      "the queue empty": () => !!aloneJ && aloneJ.ok === true && aloneJ.queue.length === 0,
      "the line printed": () => alone.code === 0 && lines(alone.out).includes(R.line("/executeTask alpha --autopilot until US-1")),
    });
    const USAGE = "dev-spec run plan [<feature>] [--until <story|feature>] | report";
    all("1.60 run plan --until: a story of the feature named (its id read as US-1) prints the stop's line and the line that grants it; a roadmap feature cuts the queue and prints `run until`; --json = the engine's runPlan; a story several queued features have, an unknown feature — exit 1 with the engine's words (--json: its code); --until with no word, on report, or a feature without --until — the usage; report names the stop it was given; nothing written (got " +
      js(Object.fromEntries(Object.entries(U).map(([k, v]) => [k, lines(v.out).slice(0, 12)]))).slice(0, 3000) + ")", {
      // every task of TASKS is tagged [US1]: US-1's stop is the last section's checkpoint
      "a story": () => U.story.code === 0 && lines(U.story.out).includes(R.untilStory("alpha", "US-1", 4, "US-3 works.")) && lines(U.story.out).includes(R.line("/executeTask alpha --autopilot until US-1")),
      "a story, --json": () => U.storyJ.code === 0 && js(U.storyJ.j) === js(eStory) && eStory.until.kind === "story",
      "a feature": () => U.feature.code === 0 && lines(U.feature.out).includes(R.untilFeature("alpha", "alpha", true)) && lines(U.feature.out).includes(R.line("/executeTask --autopilot run until alpha")),
      "a feature, --json (the = form)": () => U.featureJ.code === 0 && js(U.featureJ.j) === js(eFeature) && js(eFeature.queue.map((q) => q.feature)) === js(["alpha"]),
      "no hint beside a stop": () => !lines(U.story.out).includes(R.untilHint) && !lines(U.feature.out).includes(R.untilHint),
      "a story several have": () => U.ambiguous.code === 1 && U.ambiguous.out.includes(Rr.untilAmbiguous("US-1", "alpha, beta").slice(0, 40)) && !!U.ambiguousJ.j && U.ambiguousJ.j.code === "until-ambiguous",
      "an unknown feature": () => U.noFeature.code === 1 && U.noFeature.out.includes(Rr.untilNoFeature("nope")),
      "--until with no word": () => U.bare.code === 1,
      "--until on report": () => U.reportUntil.code === 1 && U.reportUntil.out.includes(USAGE),
      "a feature without --until": () => U.featureAlone.code === 1 && U.featureAlone.out.includes(USAGE),
      "report: the stop": () => rep.code === 0 && lines(rep.out)[1] === R.untilReport("zeta") && !!repJ.j && repJ.j.until === "zeta",
      "read only": () => before === after,
    });
  }

  // ---- 1.61 run report --history: every run recorded here, newest first, and the pace ----------------------------------------------
  {
    const R = MSG("en").cliOutput.run;
    const p0 = path.join(tmp, "run-history-none"); S.initProject(p0, ["core"], "en");
    const p = path.join(tmp, "run-history"); S.initProject(p, ["core"], "en");
    const T0 = Date.UTC(2026, 11, 20, 10, 0), iso = (min) => new Date(T0 + min * 60000).toISOString();
    const exec = path.join(p, ".specs", ".execution");
    fs.mkdirSync(exec, { recursive: true });
    fs.writeFileSync(path.join(exec, "runs.jsonl"), js({ run: iso(0), at: iso(0), endAt: iso(40), mode: "run", away: false, end: "done",
      features: [{ feature: "alpha", end: "done", ticked: 4, at: iso(40) }, { feature: "beta", end: "skipped", ticked: 0, at: iso(40) }] }) + "\n");
    S.autopilotRecord(p, [{ ev: "start", run: iso(100), at: iso(100), session: "s", mode: "run", away: true, lang: "en", queue: ["alpha"], skipped: [], decisions: {}, until: "alpha" }], { start: true });
    S.autopilotRecord(p, [{ ev: "feature-end", run: iso(100), at: iso(130), feature: "alpha", code: "paused" + ESC + "[2J", line: "x", ticked: [5, 6], decisions: 0 }]);
    const before = tree(p);
    const none = cli(p0, ["run", "report", "--history"], false), noneJ = cli(p0, ["run", "report", "--history", "--json"], false);
    const H = cli(p, ["run", "report", "--history"], false), J = cli(p, ["run", "report", "--history", "--json"], false);
    const planH = cli(p, ["run", "plan", "--history"], false);
    const after = tree(p);
    const eng = S.runHistory(p);
    const when = (at) => { const d = new Date(at); const q = (n) => String(n).padStart(2, "0"); return S.dayOf(at) + " " + q(d.getHours()) + ":" + q(d.getMinutes()); };
    const want = [R.historyHead(2),
      R.historyRun(when(iso(100)), null, 1, R.historyNoEnd, true, "alpha", true), "    " + R.historyFeature("alpha", "paused [2J", 2),
      R.historyRun(when(iso(0)), when(iso(40)), 2, R.ended.done, false, "", false), "    " + [R.historyFeature("alpha", R.endLabel.done, 4), R.historyFeature("beta", R.endLabel.skipped, 0)].join(" · "),
      R.pace(12.5, 2)];
    all("1.61 run report --history: --json prints the engine's runHistory; the human lines — how many, each run newest first (its local start and end, its features, away, until, the last run marked, how it ended) and its features' ends with their ticks, then the pace; none recorded: one line; plan takes no --history; both only read (got " +
      js({ none: lines(none.out), h: lines(H.out), planH: planH.out.slice(0, 200) }).slice(0, 2400) + ")", {
      "none: one line": () => none.code === 0 && js(lines(none.out)) === js([R.historyNone]),
      "none, --json": () => noneJ.code === 0 && !!noneJ.j && js(noneJ.j) === js({ ok: true, lang: "en", runs: [], pace: null }),
      "--json = runHistory": () => J.code === 0 && js(J.j) === js(eng) && eng.runs.length === 2,
      "the lines": () => H.code === 0 && js(lines(H.out)) === js(want),
      "no control character reaches the terminal": () => !H.out.includes(ESC),
      "plan --history: the usage": () => planH.code === 1 && planH.out.includes("| report [--history]"),
      "read only": () => before === after,
    });
  }
};
