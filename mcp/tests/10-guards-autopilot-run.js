"use strict";
// Guards and hooks — the autopilot's run (1.47): the grant line's grammar (a word the grant does not read refuses the line, a mode
// twice, `run` with a feature), `--autopilot all` (every task, across the checkpoints — the push names each one passed), `--autopilot
// run` (the runnable features in roadmap order: the plan's cases; the boundary — the re-check, the snapshot, a pause, a stall, two
// features in a row without a tick, a pause while an agent runs; the message that ends it), the last run's record
// (.specs/.execution/run.jsonl — its lines frozen in fixtures/run-record.v1.jsonl) and its report, the end's bell (terminalSequence)
// and notice (its name pinned on a fixed session id), D5's checks sentence and the watchdog's, every new text through the claim reader.
// (10-guards-autopilot.js holds the 1.45 / 1.46 grant, end, carry-over and away rows; cli/tests/10-guards-run.js `dev-spec run`.)

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

exports.run = async ({ ok, all, skip, S, tmp, hookIn, __dirname }) => {
  const js = JSON.stringify;
  const HOOKS = path.join(__dirname, "..", "hooks");
  const AP_FILE = path.join(HOOKS, "autopilot-hook.js"), STOP_FILE = path.join(HOOKS, "stop-hook.js");
  const AP = require(AP_FILE), HU = require(path.join(HOOKS, "hook-utils.js"));
  const env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  // a tree without the run (the parent) fails these rows by LABEL, never by a throw: its texts read as one sentinel string
  const MISSING = new Proxy({}, { get: () => new Proxy(() => "(no run texts on this tree)", { get: () => () => "(no run texts on this tree)" }) });
  const A = (lang) => S.msg(lang || "en").autopilot || MISSING;
  const R = (lang) => S.msg(lang || "en").autopilotRun || MISSING;
  const steps = S.msg("en").claudeCode.statusLine.steps;
  const call = (name, ...a) => (typeof S[name] === "function" ? S[name](...a) : null);
  const ESC = String.fromCharCode(27), BEL = String.fromCharCode(7);
  const bellOf = (text) => { const c = [...String(text).replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim()]; return ESC + "]9;" + (c.length > 200 ? c.slice(0, 199).join("") + "…" : c.join("")) + BEL; };
  const endOf = (text) => ({ systemMessage: text, terminalSequence: bellOf(text) });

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
  const task = (n, text, ac = "US-1.AC-1") => ["- [ ] " + n + ". [US1] " + text, "  - _Requirements: " + ac + "_", "  - _Verify: " + RUN + "_"];
  // three sections — tasks 1, 2 | 3 | 4 — each closed by its own checkpoint
  const TASKS = (name) => ["# Tasks: " + name, "", "## Phase 1", "", ...task(1, "Charge the card"), ...task(2, "Show the decline", "US-1.AC-2"), "**Checkpoint:** US-1 works.", "",
    "## Phase 2", "", ...task(3, "Retry the charge"), "**Checkpoint:** US-2 works.", "", "## Phase 3", "", ...task(4, "Email the receipt"), "**Checkpoint:** US-3 works.", ""].join("\n");
  const SHA = "a".repeat(40);
  const fakeGit = (p, head) => {
    const g = path.join(p, ".git");
    fs.mkdirSync(path.join(g, "refs", "heads", "feat"), { recursive: true });
    fs.writeFileSync(path.join(g, "HEAD"), "ref: refs/heads/" + head + "\n");
    for (const b of ["main", "feat/profile"]) fs.writeFileSync(path.join(g, "refs", "heads", ...b.split("/")), SHA + "\n");
  };
  let seq = 0;
  // a project (its own .git, HEAD on o.head or main) and its features
  const proj = (o = {}) => { const p = path.join(tmp, "proj-run-" + ++seq); S.initProject(p, ["core"], o.lang || "en"); fakeGit(p, o.head || "main"); return p; };
  const feat = (p, name, o = {}) => {
    const r = S.createFeature(p, name, ["core"], "Invoices", undefined, o.lang || "en");
    fill(r.dir, name);
    fs.writeFileSync(path.join(r.dir, "tasks.md"), o.tasks || TASKS(name));
    S.approvePhase(p, r.slug, null, "t", { through: o.through || "tasks" });
    return r.slug;
  };
  const tick = (p, f, n) => S.completeTask(p, f, n, { command: RUN, exitCode: 0, summary: "ok" });
  const setMeta = (p, meta) => { const rf = path.join(p, ".specs", "roadmap.json"), rm = JSON.parse(fs.readFileSync(rf, "utf8")); rm.meta = { ...(rm.meta || {}), ...meta }; fs.writeFileSync(rf, JSON.stringify(rm, null, 2)); };
  const editState = (p, slug, f) => { const sp = path.join(p, ".specs", slug, ".state.json"), st = JSON.parse(fs.readFileSync(sp, "utf8")); f(st); fs.writeFileSync(sp, JSON.stringify(st, null, 2)); };
  // a finished feature: every task ticked, finish --write's baseline, the execution signed off
  const finished = (p, slug) => { [1, 2, 3, 4].forEach((n) => tick(p, slug, n)); S.finishFeature(p, slug, { write: true }); editState(p, slug, (st) => { st.approvals.execution = { at: new Date().toISOString(), by: "t" }; }); };
  const logOf = (p) => { try { return fs.readFileSync(path.join(p, ".specs", ".execution", "run.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return null; } };

  // ---- sessions and payloads -------------------------------------------------------------------------------------------------
  const sids = [];
  const session = () => { const sid = "ap-run-" + process.pid + "-" + ++seq; sids.push(sid); return sid; };
  const fileOf = (sid) => HU.sessionFlagFile("autopilot", sid);
  const noticeOf = (sid) => HU.sessionFlagFile("autopilot-end", sid);
  const grantIn = (sid) => { try { return JSON.parse(fs.readFileSync(fileOf(sid), "utf8")); } catch { return null; } };
  const noticeIn = (sid) => { try { return fs.readFileSync(noticeOf(sid), "utf8"); } catch { return null; } };
  const ups = (p, sid, pid, prompt) => ({ session_id: sid, hook_event_name: "UserPromptSubmit", cwd: p, prompt_id: pid, prompt });
  const onPrompt = (payload) => { try { return AP.onPrompt(payload); } catch (e) { return { threw: String(e && e.message) }; } };
  const stopPl = (p, sid, pid, message, extra) => ({ session_id: sid, hook_event_name: "Stop", cwd: p, prompt_id: pid, stop_hook_active: false,
    last_assistant_message: message, background_tasks: [], ...(extra || {}) });
  const stop = (p, payload) => { const r = hookIn(STOP_FILE, { input: js(payload), env, cwd: p }); try { return r.stdout ? JSON.parse(r.stdout) : null; } catch { return { raw: r.stdout }; } };
  const ctxOf = (a) => (a && a.hookSpecificOutput && a.hookSpecificOutput.additionalContext) || null;
  // the watchdog as the UPS hook reads it (its own process.env): set, or not, for the one call
  const withWatchdog = (on, f) => {
    const was = process.env.CLAUDE_CODE_RETRY_WATCHDOG;
    if (on) process.env.CLAUDE_CODE_RETRY_WATCHDOG = "1"; else delete process.env.CLAUDE_CODE_RETRY_WATCHDOG;
    try { return f(); } finally { if (was === undefined) delete process.env.CLAUDE_CODE_RETRY_WATCHDOG; else process.env.CLAUDE_CODE_RETRY_WATCHDOG = was; }
  };
  const granted = (p, line, o = {}) => { const sid = session(); const pid = "p-" + sid; return { sid, pid, out: withWatchdog(o.watchdog !== false, () => onPrompt(ups(p, sid, pid, line))) }; };
  const MSG_WORK = "Task done in the tree; going on."; // a closing message the evidence gate reads as no claim
  // a boundary push after a feature's every task was ticked from its first section on: the three checkpoints it passed, named first
  const PASSED = (lang) => ["US-1 works.", "US-2 works.", "US-3 works."].map((t) => R(lang).checkpoint(t)).join(" ") + " ";

  try {
    // ---- D1: the grant line's grammar ----------------------------------------------------------------------------------------
    {
      const gl = (line) => (typeof AP.grantLine === "function" ? AP.grantLine(line) : null);
      const L = {
        question: gl("/executeTask checkout — is --autopilot all safe here?"),
        please: gl("/executeTask demo --autopilot please"),
        twice: gl("/executeTask billing --autopilot all all"),
        noFeature: gl("/executeTask --autopilot all"),
        namesake: gl("/executeTask all --autopilot"),
        orderA: gl("/executeTask --autopilot all away billing"),
        orderB: gl("/executeTask billing --autopilot away all"),
        runNamed: gl("/executeTask billing --autopilot run"),
        run: gl("/executeTask --autopilot run away"),
        flags: gl("/dsx billing 3 --subagents --autopilot all"),
        later: gl("/executeTask billing --autopilot please all"),
      };
      all("1.47 autopilot (D1 grammar): the first line's words are the command's flags, task numbers, ONE feature, --autopilot and the contiguous mode words right after it (all · run · away, each once, any order — run implies every task); every other word is unread, a mode twice is noted, a feature named all / run / away is typed before the flag (got " +
        js(L).slice(0, 1500) + ")", {
        "a question quoting the flag: its words unread": () => !!L.question && L.question.feature === "checkout" && L.question.mode === "all" && js(L.question.unread) === js(["—", "is", "safe", "here?"]),
        "--autopilot please: unread": () => !!L.please && L.please.feature === "demo" && js(L.please.unread) === js(["please"]) && L.please.mode === "section",
        "all all: twice": () => !!L.twice && L.twice.twice === "all" && L.twice.mode === "all",
        "--autopilot all: no feature": () => !!L.noFeature && L.noFeature.feature === "" && L.noFeature.mode === "all" && L.noFeature.unread.length === 0,
        "all before the flag: the feature all, a section": () => !!L.namesake && L.namesake.feature === "all" && L.namesake.mode === "section",
        "the modes in any order": () => [L.orderA, L.orderB].every((l) => !!l && l.feature === "billing" && l.mode === "all" && l.away === true && !l.unread.length && !l.twice),
        "run with a feature": () => !!L.runNamed && L.runNamed.mode === "run" && L.runNamed.feature === "billing",
        "run away": () => !!L.run && L.run.mode === "run" && L.run.away === true && L.run.feature === "",
        "flags and task numbers read": () => !!L.flags && L.flags.feature === "billing" && L.flags.mode === "all" && !L.flags.unread.length,
        "a mode word after another word is no mode": () => !!L.later && L.later.mode === "section" && js(L.later.unread) === js(["please", "all"]),
      });

      // through the UserPromptSubmit hook: each refused (no grant written), in the project's language; the 1.46 line still grants
      const p = proj();
      feat(p, "billing");
      const en = A("en"), Rn = R("en");
      const refused = (why) => ({ systemMessage: en.refused(why, false), additionalContext: en.refused(why, true) });
      const G = {};
      for (const [k, line] of Object.entries({ question: "/executeTask billing — is --autopilot all safe here?", please: "/executeTask billing --autopilot please",
        twice: "/executeTask billing --autopilot all all", noFeature: "/executeTask --autopilot all", runNamed: "/executeTask billing --autopilot run",
        long: "/executeTask billing --autopilot " + ["a", "b", "c", "d", "e", "f", "g", "h", "i", "x".repeat(60)].join(" "), plain: "/executeTask billing --autopilot" })) {
        const g = granted(p, line);
        G[k] = { out: g.out, file: grantIn(g.sid) };
      }
      all("1.47 autopilot (D1 grammar, the hook): a line with a word the grant does not read is refused and names it back (the first 8, each ≤ 40 characters), as are a mode twice, `run` with a feature and `all` with none — no grant written; the plain 1.46 line still grants ONE section, its file's shape unchanged (got " +
        js(G).slice(0, 1600) + ")", {
        "the question": () => js(G.question.out) === js(refused(Rn.unread("— is safe here?"))) && G.question.file === null,
        "please (1.46 granted it)": () => js(G.please.out) === js(refused(Rn.unread("please"))) && G.please.file === null,
        "a mode twice": () => js(G.twice.out) === js(refused(Rn.modeTwice("all"))) && G.twice.file === null,
        "all, no feature": () => js(G.noFeature.out) === js(refused(en.noFeature(""))) && G.noFeature.file === null,
        "run with a feature": () => js(G.runNamed.out) === js(refused(Rn.runNamed())) && G.runNamed.file === null,
        "named back, bounded": () => js(G.long.out) === js(refused(Rn.unread("a b c d e f g h …"))) && G.long.file === null,
        "the plain line": () => !!G.plain.file && js(G.plain.file.tasks) === "[1,2]" && ["mode", "section", "run", "subagents"].every((k) => !(k in G.plain.file)),
      });
    }

    // ---- D1: --autopilot all — every task, across its checkpoints ------------------------------------------------------------------
    {
      const p = proj();
      const f = feat(p, "billing");
      const en = A("en"), Rn = R("en");
      const g = granted(p, "/executeTask billing --autopilot all");
      const file0 = grantIn(g.sid);
      const P = {};
      tick(p, f, 1); P.t1 = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.s1 = (grantIn(g.sid) || {}).section;
      tick(p, f, 2); P.t2 = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.s2 = (grantIn(g.sid) || {}).section;
      tick(p, f, 3); P.t3 = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.s3 = (grantIn(g.sid) || {}).section;
      // task 3 unticked: the next task (3) is in the section the grant is in — no checkpoint; then task 2 unticked: back in section 0,
      // section 1 left with task 3 open — no checkpoint either (a section is passed only when every task of it is ticked)
      S.completeTask(p, f, 3, undefined, { undo: true, reason: "redo" });
      P.u3 = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
      S.completeTask(p, f, 2, undefined, { undo: true, reason: "redo" });
      P.u2 = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.su2 = (grantIn(g.sid) || {}).section;
      [2, 3, 4].forEach((n) => tick(p, f, n));
      P.end = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
      // one turn ticking the tasks of two sections: both checkpoints named, in file order
      const p2 = proj(); feat(p2, "billing");
      const g2 = granted(p2, "/executeTask billing --autopilot all");
      [1, 2, 3].forEach((n) => tick(p2, "billing", n)); P.both = stop(p2, stopPl(p2, g2.sid, g2.pid, MSG_WORK));
      // `_Depends: 3_` on task 2: after task 1 the next is 3 — section 0 left with task 2 open (none named); back to 2 (none); then 4,
      // past sections 0 and 1, both whole now: both named
      const p3 = proj();
      feat(p3, "billing", { tasks: TASKS("billing").replace("  - _Requirements: US-1.AC-2_", "  - _Requirements: US-1.AC-2_\n  - _Depends: 3_") });
      const g3 = granted(p3, "/executeTask billing --autopilot all");
      tick(p3, "billing", 1); P.d1 = stop(p3, stopPl(p3, g3.sid, g3.pid, MSG_WORK)); P.ds1 = (grantIn(g3.sid) || {}).section;
      tick(p3, "billing", 3); P.d3 = stop(p3, stopPl(p3, g3.sid, g3.pid, MSG_WORK)); P.ds3 = (grantIn(g3.sid) || {}).section;
      tick(p3, "billing", 2); P.d2 = stop(p3, stopPl(p3, g3.sid, g3.pid, MSG_WORK)); P.ds2 = (grantIn(g3.sid) || {}).section;
      const push = (step, open, stops) => en.push("billing", steps.implement({ task: step }), open, stops ? en.stallNote(stops, 3) : "");
      all("1.47 autopilot (D1 all): `--autopilot all` covers every task of the feature (the parent: one section) — its texts say every task, across its checkpoints; each section a push moves forward past (every task of it ticked, a checkpoint closing it) makes the push name that checkpoint (write its summary, then on — the parent: done), several in one turn each in file order; going back, or past a section with a task open, names none; the last tick ends it (got " +
        js({ out: g.out, file0, P }).slice(0, 2400) + ")", {
        "the grant": () => !!file0 && file0.mode === "all" && js(file0.tasks) === "[1,2,3,4]" && file0.section === 0 && file0.best === 0 && !("run" in file0),
        "its texts": () => !!g.out && g.out.systemMessage === Rn.onAll("billing", "#1, #2, #3, #4", false) && g.out.additionalContext === Rn.onAllContext("billing", "#1, #2, #3, #4", false),
        "inside a section: the plain push": () => ctxOf(P.t1) === push(2, "#2, #3, #4") && P.s1 === 0,
        "past US-1": () => ctxOf(P.t2) === Rn.checkpoint("US-1 works.") + " " + push(3, "#3, #4") && P.s2 === 1,
        "past US-2": () => ctxOf(P.t3) === Rn.checkpoint("US-2 works.") + " " + push(4, "#4") && P.s3 === 2,
        "back into a section: none (no tick since: the stall note)": () => ctxOf(P.u3) === push(3, "#3, #4", 1),
        "back again: none": () => ctxOf(P.u2) === push(2, "#2, #3, #4", 2) && P.su2 === 0,
        "the end, ringing": () => js(P.end) === js(endOf(en.done("billing", "#1, #2, #3, #4", steps.finish({})))) && grantIn(g.sid) === null,
        "two sections in one turn: both": () => ctxOf(P.both) === Rn.checkpoint("US-1 works.") + " " + Rn.checkpoint("US-2 works.") + " " + push(4, "#4"),
        "past a section with a task open: none": () => ctxOf(P.d1) === push(3, "#2, #3, #4") && P.ds1 === 1,
        "back for the task it waited on: none": () => ctxOf(P.d3) === push(2, "#2, #4") && P.ds3 === 0,
        "then past both, whole now": () => ctxOf(P.d2) === Rn.checkpoint("US-1 works.") + " " + Rn.checkpoint("US-2 works.") + " " + push(4, "#4") && P.ds2 === 2,
      });
    }

    // ---- D2: the plan — who runs unattended (the design's cases 1–4, 6–11, 13; 5 the archived dependency) ---------------------------
    {
      const p = proj();
      feat(p, "checkout"); // 1: runnable
      feat(p, "search", { through: "requirements" }); // 2: its design waits for approval
      const exp = feat(p, "export"); [1, 2, 3, 4].forEach((n) => tick(p, exp, n)); // 3: its tasks done — its finish is the user's
      feat(p, "invoices"); S.setDependency(p, "invoices", "checkout"); // 4: depends on a queued feature
      const pay = feat(p, "payments"); finished(p, pay);
      feat(p, "refunds"); S.setDependency(p, "refunds", "payments"); // 5: its dependency finished and signed off
      feat(p, "legacy-auth"); feat(p, "reports"); S.setDependency(p, "reports", "legacy-auth");
      fs.mkdirSync(path.join(p, ".specs", "_archive"), { recursive: true });
      fs.renameSync(path.join(p, ".specs", "legacy-auth"), path.join(p, ".specs", "_archive", "legacy-auth")); // 6: an archived dependency
      const rf = path.join(p, ".specs", "roadmap.json"), rm = JSON.parse(fs.readFileSync(rf, "utf8"));
      rm.features.reports = { ...(rm.features.reports || {}), dependsOn: ["legacy-auth"] }; fs.writeFileSync(rf, JSON.stringify(rm, null, 2)); // kept by hand
      const ship = feat(p, "ship"); [1, 2, 3, 4].forEach((n) => tick(p, ship, n)); feat(p, "notes"); S.setDependency(p, "notes", "ship"); // 100 %, never finished
      feat(p, "profile"); editState(p, "profile", (st) => { st.branch = { name: "feat/profile", base: "main", commit: SHA, at: "2026-12-01T00:00:00.000Z" }; }); // 7
      const sync = feat(p, "sync"); fs.appendFileSync(path.join(p, ".specs", sync, "tasks.md"), "- [ ] 5. [US1] Late task\n  - _Requirements: US-1.AC-1_\n"); // 9: re-review
      const sp = S.createFeature(p, { name: "cache-spike", tracks: ["core"], summary: "which cache", kind: "spike", question: "Can Redis hold the sessions under 5 ms p95?" });
      const spTasks = S.statusLine(p, { feature: sp.slug }).blocks || [];
      spTasks.forEach((b) => tick(p, sp.slug, b.number)); // 11: a spike whose next step is decide
      feat(p, "run"); // 13: a feature named run is listed by its name
      // 10: a bugfix with approved tasks runs — its kind is never read, its step is (each placeholder of its scaffold filled)
      const bug = S.createFeature(p, { name: "login-loop", kind: "bugfix", lang: "en", reproduction: "log in twice", rootCause: "the session check reads a stale cookie" });
      let ph = 0;
      for (const a of ["requirements.md", "bug.md", "test-plan.md"]) {
        const file = path.join(bug.dir, a);
        fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/\[(?![ xX]\])[^\]\n]{3,}\]/g, () => "the login form keeps session " + ++ph));
      }
      fs.writeFileSync(path.join(bug.dir, "tasks.md"), ["# Tasks: login-loop", "", ...task(1, "Write the failing test"), ...task(2, "Fix the session check", "US-1.AC-2"), ""].join("\n"));
      const bugOk = S.approvePhase(p, bug.slug, null, "t", { through: "tasks" }).ok === true;
      const plan = call("runPlan", p, {}) || { queue: [], skipped: [] };
      const why = (f) => (plan.skipped.find((s) => s.feature === f) || {}).code || null;
      const spStep = (S.statusLine(p, { feature: sp.slug }).next || {}).step;
      // 8: HEAD on feat/profile — profile runs; a feature without a record would commit onto profile's branch
      const p8 = proj({ head: "feat/profile" });
      feat(p8, "profile"); editState(p8, "profile", (st) => { st.branch = { name: "feat/profile", base: "main", commit: SHA, at: "2026-12-01T00:00:00.000Z" }; });
      feat(p8, "settings");
      const plan8 = call("runPlan", p8, {}) || { queue: [], skipped: [] };
      all("1.47 autopilot (D2 plan): the queue is the active features whose next step is task work, whose every dependency is finished (statusNext's finished — never its tasks' 100 %) or archived, and whose commits land on their own branch or on none a feature owns — in roadmap order, whatever their kind (a bugfix runs); every other one is skipped with its code (got " +
        js({ queue: plan.queue, skipped: plan.skipped, spStep, plan8: { queue: plan8.queue, skipped: plan8.skipped } }).slice(0, 2400) + ")", {
        "the queue, in order": () => js((plan.queue || []).map((q) => q.feature)) === js(["checkout", "login-loop", "refunds", "reports", "run"]),
        "10: a bugfix with approved tasks": () => bugOk && S.statusFeature(p, bug.slug).kind === "bugfix" && (plan.queue || []).some((q) => q.feature === "login-loop" && q.next === steps.implement({ task: 1 })),
        "2 · 3 · 9 · 11: a step of the user's": () => ["search", "export", "sync", sp.slug].every((f) => why(f) === "step") && spStep === "decide",
        "4: a queued dependency": () => why("invoices") === "deps" && (plan.skipped.find((s) => s.feature === "invoices") || {}).detail === "checkout",
        "a dependency 100 % but not finished": () => why("notes") === "deps",
        "a finished feature is no task work": () => why("payments") === "step",
        "7: its branch not checked out": () => why("profile") === "other-branch",
        "8: on its branch it runs; another feature's branch is skipped": () => js((plan8.queue || []).map((q) => q.feature)) === js(["profile"]) && (plan8.skipped || []).some((s) => s.feature === "settings" && s.code === "other-branch"),
        "each skip says why": () => (plan.skipped || []).every((s) => typeof s.reason === "string" && s.reason.startsWith(s.feature + " (")),
        "13: `/executeTask run --autopilot` grants the feature run, one section": () => { const g = granted(p, "/executeTask run --autopilot"); const f = grantIn(g.sid); return !!f && f.feature === "run" && !("mode" in f); },
      });
    }

    // ---- D2 + D3: a run — the grant, the boundary, the end; the record frozen ----------------------------------------------------
    {
      const p = proj();
      feat(p, "alpha"); feat(p, "beta");
      S.decide(p, "alpha", { title: "ISO dates", decision: "Use ISO 8601.", context: "Reports mix formats." }); // before the run: not listed
      const en = A("en"), Rn = R("en");
      fs.mkdirSync(path.join(p, ".specs", ".execution"), { recursive: true }); // an earlier run's record: the start replaces it
      fs.writeFileSync(path.join(p, ".specs", ".execution", "run.jsonl"), js({ ev: "end", run: "an-earlier-run", code: "done" }) + "\n");
      const g = granted(p, "/executeTask --autopilot run");
      const f0 = grantIn(g.sid), log0 = logOf(p);
      S.decide(p, "alpha", { title: "Retry twice", decision: "Retry a failed charge twice.", context: "Card networks flake." }); // during the run: listed
      [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
      const next = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
      const f1 = grantIn(g.sid);
      tick(p, "beta", 1);
      const pause = "Status: NEEDS_CONTEXT — ISO or locale dates?";
      const nextBeta = stop(p, stopPl(p, g.sid, g.pid, "Which format?\n\n" + pause));
      const log1 = logOf(p);
      const report = call("runReport", p);
      const sha = crypto.createHash("sha256").update(g.sid).digest("hex").slice(0, 16);
      const label = (f, n) => steps.implement({ task: n });
      const endText = Rn.endDone() + Rn.endTicked("alpha") + Rn.endWaiting(Rn.endWord.paused("beta")) + Rn.reportHint();
      // the record against the fixture: its lines, keys in order, the codes — the run id, the time and the session hash stood in;
      // 1.61 (v2): an end line's own time (a UTC instant, when it was written) stands in as "<t>" — a line without one stays as it is
      const fixture = fs.readFileSync(path.join(__dirname, "tests", "fixtures", "run-record.v2.jsonl"), "utf8").split("\n").filter(Boolean);
      const instant = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v);
      const norm = (log1 || []).map((e) => js(e.ev !== "start" && instant(e.at) ? { ...e, at: "<t>" } : e).split(js(f0 && f0.at)).join('"<at>"').split(js(sha)).join('"<session>"'));
      all("1.47 autopilot (D2 / D3): `--autopilot run` grants the queue's first feature, every task, with subagents (its texts: the queue, the subagents, the stated limits); at the feature's last tick the push names the next one (the parent: done, no next); a pause with no agent running leaves that feature to the user and the run goes on — here to its end; the end rings; the record's lines equal fixtures/run-record.v1.jsonl (got " +
        js({ out: g.out && g.out.systemMessage, f0, next, f1, nextBeta, log1 }).slice(0, 3000) + ")", {
        "the grant": () => !!f0 && f0.mode === "run" && f0.feature === "alpha" && f0.subagents === true && js(f0.tasks) === "[1,2,3,4]" && f0.section === 0 &&
          !!f0.run && f0.run.id === f0.at && js(f0.run.queue) === js(["alpha", "beta"]) && f0.run.i === 0 && f0.run.noTick === 0 && js(f0.run.was) === "[]" && js(f0.run.ends) === "[]",
        "its texts": () => !!g.out && g.out.systemMessage === Rn.onRun(2, "alpha, beta", "", false, true) && g.out.additionalContext === Rn.onRunContext("alpha, beta", "alpha", label("alpha", 1), false, false),
        "the start line alone (an earlier run's record replaced)": () => !!log0 && log0.length === 1 && log0[0].ev === "start" && log0[0].session === sha,
        "the next feature, the checkpoints alpha passed named first (R1-RUN-06)": () => ctxOf(next) === PASSED("en") + Rn.next("alpha", Rn.how.done, "beta") + " " + en.push("beta", label("beta", 1), "#1, #2, #3, #4", ""),
        "re-granted in place": () => !!f1 && f1.feature === "beta" && f1.run.i === 1 && js(f1.run.ends) === js([["alpha", "done"]]) && f1.stops === 0 && f1.best === 0 && f1.section === 0 && f1.last === "push",
        "the pause, then the end, ringing": () => js(nextBeta) === js(endOf(endText)) && grantIn(g.sid) === null && noticeIn(g.sid) === endText,
        "the record = the fixture": () => js(norm) === js(fixture),
        "the report": () => !!report && report.found === true && report.end === "done" && js(report.queue) === js(["alpha", "beta"]) &&
          js(report.features.map((x) => [x.feature, x.end, x.ticked])) === js([["alpha", "done", [1, 2, 3, 4]], ["beta", "paused", [1]]]) &&
          report.features[1].line === pause,
        "checkpoints passed unseen: a section all ticked": () => !!report && js(report.features[0].checkpoints) === js(["US-1 works.", "US-2 works.", "US-3 works."]) && js(report.features[1].checkpoints) === "[]",
        "decisions past the start": () => !!report && js(report.features[0].decisions.map((d) => d.title)) === js(["Retry twice"]) && report.features[1].decisions.length === 0,
      });
    }

    // ---- D2: the boundary — a pause while an agent runs, two features without a tick, a tick resets, a stall moves on ------------------
    {
      const en = A("en"), Rn = R("en");
      const three = () => { const p = proj(); ["alpha", "beta", "gamma"].forEach((n) => feat(p, n)); return p; };
      const B = {};
      // a pause while an agent runs: the run ends (the next feature's edits would void that agent's review)
      { const p = three(); const g = granted(p, "/executeTask --autopilot run");
        const line = "Status: BLOCKED — the payment API is down";
        B.agent = stop(p, stopPl(p, g.sid, g.pid, line, { background_tasks: [{ id: "agent-r1", type: "subagent", status: "running" }] }));
        B.agentText = Rn.endPaused("alpha", line) + Rn.endWaiting(Rn.endWord.paused("alpha")) + Rn.endUnreached("beta, gamma") + Rn.reportHint();
        B.agentLog = (logOf(p) || []).map((e) => [e.ev, e.feature || null, e.code || null]); B.agentFile = grantIn(g.sid); }
      // the payload can't tell what runs: the run ends the same way
      { const p = three(); const g = granted(p, "/executeTask --autopilot run");
        const pl = stopPl(p, g.sid, g.pid, "Status: BLOCKED — x"); delete pl.background_tasks;
        B.unknown = stop(p, pl); B.unknownFile = grantIn(g.sid); }
      // two features in a row with no task ticked: the run ends (gamma never reached); a pause after a tick goes on
      { const p = three(); const g = granted(p, "/executeTask --autopilot run");
        B.np1 = stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — a"));
        B.np2 = stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — b"));
        B.npText = Rn.endNoProgress(2) + Rn.endWaiting("alpha (paused), beta (paused)") + Rn.endUnreached("gamma") + Rn.reportHint(); }
      { const p = three(); const g = granted(p, "/executeTask --autopilot run");
        B.r1 = stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — a"));
        tick(p, "beta", 1);
        B.r2 = stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — b"));
        B.rFile = grantIn(g.sid); }
      // a stall (after the push that saw task 1 ticked, 3 stops without a tick) leaves that feature and goes on
      { const p = three(); const g = granted(p, "/executeTask --autopilot run");
        tick(p, "alpha", 1);
        for (let k = 0; k < 4; k++) B["st" + k] = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
        B.stFile = grantIn(g.sid); }
      all("1.47 autopilot (D2 boundary): a pause while an agent runs — or a payload that can't tell — ends the run (never the next feature over a running review); two features in a row ending with no task ticked end it, whatever their end (gamma not reached); a tick in between resets the count; a stall leaves its feature and the run goes on (got " +
        js(B).slice(0, 2400) + ")", {
        "an agent running: the end": () => js(B.agent) === js(endOf(B.agentText)) && B.agentFile === null && js(B.agentLog.slice(1)) === js([["feature-end", "alpha", "paused"], ["end", null, "paused"]]),
        "can't tell: the end": () => !!B.unknown && /^dev-spec autopilot run stopped on alpha/.test(B.unknown.systemMessage || "") && B.unknownFile === null,
        "no tick, then no tick: the end": () => ctxOf(B.np1) === Rn.next("alpha", Rn.how.paused, "beta") + " " + en.push("beta", steps.implement({ task: 1 }), "#1, #2, #3, #4", "") && js(B.np2) === js(endOf(B.npText)),
        "a tick resets": () => !!ctxOf(B.r2) && ctxOf(B.r2).startsWith(Rn.next("beta", Rn.how.paused, "gamma")) && !!B.rFile && B.rFile.feature === "gamma" && B.rFile.run.noTick === 0,
        "a stall moves on": () => [B.st0, B.st1, B.st2].every((x) => !!ctxOf(x) && !ctxOf(x).includes(Rn.how.stalled)) && ctxOf(B.st3) === Rn.next("alpha", Rn.how.stalled, "beta") + " " + en.push("beta", steps.implement({ task: 1 }), "#1, #2, #3, #4", "") &&
          !!B.stFile && B.stFile.feature === "beta" && B.stFile.run.noTick === 0,
      });
    }

    // ---- D2: the snapshot and the boundary's re-check; a message ends the run ---------------------------------------------------------
    {
      const en = A("en"), Rn = R("en");
      const C = {};
      // beta's tasks edited after the grant (re-review): skipped at its turn, the run goes on with gamma; delta, made after the grant
      // and runnable, is never taken (the queue is the grant's)
      { const p = proj(); ["alpha", "beta", "gamma"].forEach((n) => feat(p, n));
        const g = granted(p, "/executeTask --autopilot run");
        fs.appendFileSync(path.join(p, ".specs", "beta", "tasks.md"), "- [ ] 5. [US1] Late task\n  - _Requirements: US-1.AC-1_\n");
        feat(p, "delta");
        [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
        C.skip = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
        C.skipFile = grantIn(g.sid);
        [1, 2, 3, 4].forEach((n) => tick(p, "gamma", n));
        C.end = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
        C.log = (logOf(p) || []).map((e) => [e.ev, e.feature || null, e.code || null, e.why ? e.why.code : null]); }
      // beta made to depend on alpha after the grant — its next step still task work: at its turn it waits for alpha's finish
      // (skipped: deps), the run goes on with gamma
      { const p = proj(); ["alpha", "beta", "gamma"].forEach((n) => feat(p, n));
        const g = granted(p, "/executeTask --autopilot run");
        S.setDependency(p, "beta", "alpha");
        [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
        C.dep = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
        C.depLog = (logOf(p) || []).map((e) => [e.ev, e.feature || null, e.code || null, e.why ? e.why.code : null]); }
      // a dependency whose tasks end in this run is still unfinished at the boundary: its dependent is never taken
      { const p = proj(); feat(p, "checkout"); feat(p, "invoices"); S.setDependency(p, "invoices", "checkout");
        const g = granted(p, "/executeTask --autopilot run");
        C.depQueue = (grantIn(g.sid) || { run: {} }).run.queue;
        [1, 2, 3, 4].forEach((n) => tick(p, "checkout", n));
        C.depEnd = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); }
      // the user's message mid-run: the grant ends, the record says so
      { const p = proj(); ["alpha", "beta"].forEach((n) => feat(p, n));
        const g = granted(p, "/executeTask --autopilot run");
        tick(p, "alpha", 1);
        C.prompt = onPrompt(ups(p, g.sid, "p2-" + g.sid, "wait, use ISO dates"));
        C.promptFile = grantIn(g.sid);
        C.promptLog = (logOf(p) || []).slice(1); }
      all("1.47 autopilot (D2 snapshot / re-check / prompt): a queued feature that stopped being runnable since the grant (its tasks edited, a dependency added) is skipped at its turn (recorded with why) and the run goes on; a feature made after the grant is never taken; a dependency ticked in this run still waits for its finish; the user's message ends the run — the grant removed, its feature's line and the end recorded (got " +
        js(C).slice(0, 2400) + ")", {
        "skipped at its turn": () => ctxOf(C.skip) === PASSED("en") + Rn.next("alpha", Rn.how.done, "gamma") + " " + en.push("gamma", steps.implement({ task: 1 }), "#1, #2, #3, #4", "") && !!C.skipFile && C.skipFile.feature === "gamma" && C.skipFile.run.i === 2,
        "a dependency added since the grant: skipped at its turn": () => ctxOf(C.dep) === PASSED("en") + Rn.next("alpha", Rn.how.done, "gamma") + " " + en.push("gamma", steps.implement({ task: 1 }), "#1, #2, #3, #4", "") &&
          js(C.depLog.slice(1)) === js([["feature-end", "alpha", "done", null], ["feature-end", "beta", "skipped", "deps"]]),
        "the snapshot: delta never": () => !!C.end && /^dev-spec autopilot run finished/.test(C.end.systemMessage || "") && !js(C.end).includes("delta") &&
          js(C.log) === js([["start", null, null, null], ["feature-end", "alpha", "done", null], ["feature-end", "beta", "skipped", "step"], ["feature-end", "gamma", "done", null], ["end", null, "done", null]]),
        "the dependent never taken": () => js(C.depQueue) === js(["checkout"]) && !!C.depEnd && C.depEnd.systemMessage === Rn.endDone() + Rn.endTicked("checkout") + Rn.reportHint(),
        "the message ends it": () => !!C.prompt && C.prompt.systemMessage === Rn.offRun() && C.prompt.additionalContext === en.offContext() && C.promptFile === null &&
          js(C.promptLog.map((e) => [e.ev, e.feature || null, e.code, e.ticked || null])) === js([["feature-end", "alpha", "prompt", [1]], ["end", null, "prompt", null]]),
      });
    }

    // ---- D5 · W: the checks sentence and the watchdog's ------------------------------------------------------------------------------
    {
      const en = A("en"), Rn = R("en");
      const D = {};
      { const p = proj(); ["alpha", "beta"].forEach((n) => feat(p, n)); setMeta(p, { checks: { test: RUN } });
        const g = granted(p, "/executeTask --autopilot run", { watchdog: false });
        D.ctx = g.out && g.out.additionalContext; D.msg = g.out && g.out.systemMessage;
        [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
        D.next = ctxOf(stop(p, stopPl(p, g.sid, g.pid, MSG_WORK))); }
      { const p = proj(); ["alpha", "beta"].forEach((n) => feat(p, n));
        const g = granted(p, "/executeTask --autopilot run", { watchdog: true });
        D.ctx0 = g.out && g.out.additionalContext; D.msg0 = g.out && g.out.systemMessage;
        [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
        D.next0 = ctxOf(stop(p, stopPl(p, g.sid, g.pid, MSG_WORK))); }
      all("1.47 autopilot (D5 · W): with meta.checks the run's context says to run each feature's checks at its end (finish --run — never --write, never sign it off, never merge) and the next push names the previous feature's; without checks neither does; without CLAUDE_CODE_RETRY_WATCHDOG=1 in the hook's environment the grant says a usage limit ends the run (got " +
        js(D).slice(0, 2400) + ")", {
        "checks: the context": () => D.ctx === Rn.onRunContext("alpha, beta", "alpha", steps.implement({ task: 1 }), false, true) && D.ctx.includes(Rn.checksRule()),
        "checks: the next push": () => D.next === PASSED("en") + Rn.next("alpha", Rn.how.done, "beta") + " " + Rn.checksFor("alpha", "beta") + " " + en.push("beta", steps.implement({ task: 1 }), "#1, #2, #3, #4", ""),
        "no checks: neither": () => !!D.ctx0 && !D.ctx0.includes(Rn.checksRule()) && !!D.next0 && !D.next0.includes(Rn.checksFor("alpha", "beta")),
        "no watchdog: said": () => D.msg === Rn.onRun(2, "alpha, beta", "", false, false) && D.msg !== D.msg0 && D.msg.includes("CLAUDE_CODE_RETRY_WATCHDOG"),
        "the watchdog set: not said": () => D.msg0 === Rn.onRun(2, "alpha, beta", "", false, true) && !D.msg0.includes("CLAUDE_CODE_RETRY_WATCHDOG"),
      });
    }

    // ---- D2 refusals: an empty queue, away at off; a forged run grant without its run ----------------------------------------------
    {
      const en = A("en"), Rn = R("en");
      const refused = (why) => ({ systemMessage: en.refused(why, false), additionalContext: en.refused(why, true) });
      const p = proj(); feat(p, "search", { through: "requirements" });
      const empty = granted(p, "/executeTask --autopilot run");
      const p2 = proj(); feat(p2, "alpha");
      const off = granted(p2, "/executeTask --autopilot run away");
      setMeta(p2, { approvalGuard: "ask" });
      const away = granted(p2, "/executeTask --autopilot run away");
      const fa = grantIn(away.sid);
      // a run grant file without its run object is no grant (validGrant): the Stop says nothing, the file is removed by nobody's push
      const forged = session();
      fs.writeFileSync(fileOf(forged), js({ ...fa, mode: "run", run: undefined, prompt: "p-" + forged }));
      const fOut = stop(p2, stopPl(p2, forged, "p-" + forged, MSG_WORK));
      const fOf = (() => { try { return AP.grantOf({ session_id: forged, prompt_id: "p-" + forged }); } catch { return "threw"; } })();
      all("1.47 autopilot (D2 refusals): a run with nothing runnable is refused and names why each was skipped; away needs the approval guard on (refused at off, granted at ask — every grant field as for a run, away true); a grant file whose mode is run without a well-formed run is no grant (got " +
        js({ empty: empty.out, off: off.out, fa, fOut, fOf }).slice(0, 2000) + ")", {
        "nothing runnable": () => js(empty.out) === js(refused(Rn.noRunnable(R("en").skip.step("search", steps.approve({ phase: "design" }))))) && grantIn(empty.sid) === null,
        "away at off": () => js(off.out) === js(refused(en.awayGuard())) && grantIn(off.sid) === null,
        "away at ask": () => !!fa && fa.mode === "run" && fa.away === true && !!away.out && away.out.systemMessage === Rn.onRun(1, "alpha", "", true, true),
        "a forged run without its run": () => fOut === null && fOf === null,
      });
    }

    // ---- D4: the bell and the notice --------------------------------------------------------------------------------------------------
    {
      const en = A("en");
      const p = proj(); feat(p, "billing");
      const E = {};
      // control characters in the agent's Status line never reach the terminal; the push carries no bell
      { const g = granted(p, "/executeTask billing --autopilot");
        tick(p, "billing", 1);
        E.push = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
        E.pushNotice = noticeIn(g.sid);
        const raw = "Status: BLOCKED — red" + ESC + "[31m text" + BEL + " and" + String.fromCharCode(0x9b) + " C1";
        E.ctrl = stop(p, stopPl(p, g.sid, g.pid, raw));
        E.ctrlNotice = noticeIn(g.sid);
        E.ctrlSid = g.sid; }
      // a long line: the bell ≤ 200 characters; a run's end over 1 KB: the notice cut at a character's edge, ≤ 1024 bytes
      { const p2 = proj(); ["alpha", "beta"].forEach((n) => feat(p2, n));
        const g = granted(p2, "/executeTask --autopilot run");
        const line = "Status: NEEDS_CONTEXT — " + "請".repeat(270);
        E.long = stop(p2, stopPl(p2, g.sid, g.pid, line, { background_tasks: [{ id: "agent-l", type: "subagent" }] }));
        E.longNotice = noticeIn(g.sid); }
      // a grant line — even a refused one — removes the session's stale notice; another session's stays
      { const g = granted(p, "/executeTask billing --autopilot");
        E.other = noticeIn(E.ctrlSid);
        fs.writeFileSync(noticeOf(g.sid), "an old end");
        onPrompt(ups(p, g.sid, "p3-" + g.sid, "/executeTask billing --autopilot please"));
        E.stale = noticeIn(g.sid);
        E.otherAfter = noticeIn(E.ctrlSid); }
      const term = (E.ctrl && E.ctrl.terminalSequence) || "";
      const inner = term.slice(4, -1);
      const longTerm = (E.long && E.long.terminalSequence) || "";
      all("1.47 autopilot (D4): an end the Stop answers rings — terminalSequence is ESC ]9; + its text without a C0 / DEL / C1 character, ≤ 200 characters, + BEL — and writes the end notice (the text alone, cleaned, ≤ 1024 bytes, cut at a character's edge); a push rings nothing; a grant line removes the session's stale notice, never another session's (got " +
        js({ E, term: [...term].map((c) => c.charCodeAt(0) < 32 || (c.charCodeAt(0) >= 127 && c.charCodeAt(0) < 160) ? "<" + c.charCodeAt(0) + ">" : c).join("") }).slice(0, 2400) + ")", {
        "a push: no bell, no notice": () => !!ctxOf(E.push) && !("terminalSequence" in E.push) && E.pushNotice === null,
        "the frame": () => term.startsWith(ESC + "]9;") && term.endsWith(BEL) && term.length > 6,
        "no control character inside": () => inner.length > 0 && !/[\u0000-\u001f\u007f-\u009f]/.test(inner) && inner.startsWith("dev-spec autopilot paused on billing — Status: BLOCKED — red[31m text and C1"),
        "the message itself kept": () => !!E.ctrl && E.ctrl.systemMessage.includes(ESC + "[31m"),
        "the notice: the cleaned text": () => E.ctrlNotice === inner,
        "≤ 200 characters": () => [...longTerm.slice(4, -1)].length === 200 && longTerm.slice(4, -1).endsWith("…"),
        "the notice ≤ 1 KB, whole characters": () => typeof E.longNotice === "string" && Buffer.byteLength(E.longNotice) <= 1024 && Buffer.byteLength(E.longNotice) > 1000 &&
          E.longNotice.endsWith("…") && !E.longNotice.includes("�") && E.longNotice.startsWith("dev-spec autopilot run stopped on alpha"),
        "a grant line removes the stale notice": () => E.stale === null,
        "another session's stays": () => typeof E.other === "string" && E.otherAfter === E.other,
      });
      // the ORDER: at every end the Stop answers, the notice is renamed into place BEFORE the grant is unlinked — at each of the two calls
      // the other file is there, so during the Stop one of them exists at every instant (a reader that sees neither knows no end is coming).
      // The calls on the session's two files, recorded with which of them exists at each (rename / unlink / lstat — the hook's own fs)
      const watched = (sid, f) => {
        const files = { grant: fileOf(sid), notice: noticeOf(sid) }, calls = [];
        const real = { renameSync: fs.renameSync, unlinkSync: fs.unlinkSync, lstatSync: fs.lstatSync };
        const kind = (x) => (String(x) === files.notice ? "notice" : String(x) === files.grant ? "grant" : null);
        const note = (m, x) => { const k = kind(x); if (k) calls.push([m, k, fs.existsSync(files.grant), fs.existsSync(files.notice)]); };
        fs.renameSync = function (a, b) { note("rename", b); return real.renameSync.apply(this, arguments); };
        fs.unlinkSync = function (a) { note("unlink", a); return real.unlinkSync.apply(this, arguments); };
        fs.lstatSync = function (a) { note("lstat", a); return real.lstatSync.apply(this, arguments); };
        try { return { out: f(), calls }; } finally { Object.assign(fs, real); }
      };
      const ends = (w) => w.calls.filter(([m]) => m !== "lstat");
      const O = {};
      { const pO = proj(); feat(pO, "billing"); feat(pO, "alpha");
        const g1 = granted(pO, "/executeTask billing --autopilot");
        O.pause = watched(g1.sid, () => stop(pO, stopPl(pO, g1.sid, g1.pid, "Status: BLOCKED — the API is down")));
        const g2 = granted(pO, "/executeTask billing --autopilot"); tick(pO, "billing", 1); tick(pO, "billing", 2);
        O.done = watched(g2.sid, () => stop(pO, stopPl(pO, g2.sid, g2.pid, MSG_WORK)));
        const pR = proj(); feat(pR, "alpha");
        const g3 = granted(pR, "/executeTask --autopilot run"); [1, 2, 3, 4].forEach((n) => tick(pR, "alpha", n));
        O.run = watched(g3.sid, () => stop(pR, stopPl(pR, g3.sid, g3.pid, MSG_WORK)));
        // a prompt: the session's notice removed FIRST (before the grant is even read), one unlink — a plain prompt, a grant line, a
        // `<task-notification>` carried over, the message that ends a run
        const pP = proj(); feat(pP, "billing"); feat(pP, "alpha");
        const sP = session();
        fs.writeFileSync(noticeOf(sP), "an old end");
        O.plain = watched(sP, () => onPrompt(ups(pP, sP, "pp-" + sP, "what changed?"))); O.plainLeft = noticeIn(sP);
        fs.writeFileSync(noticeOf(sP), "an old end");
        O.line = watched(sP, () => withWatchdog(true, () => onPrompt(ups(pP, sP, "pl-" + sP, "/executeTask billing --autopilot")))); O.lineLeft = noticeIn(sP); O.lineGrant = grantIn(sP);
        fs.writeFileSync(noticeOf(sP), "an old end");
        O.note = watched(sP, () => onPrompt(ups(pP, sP, "pl-" + sP, "<task-notification><task-id>t1</task-id></task-notification>"))); O.noteLeft = noticeIn(sP); O.noteGrant = grantIn(sP);
        const gR = granted(pP, "/executeTask --autopilot run");
        fs.writeFileSync(noticeOf(gR.sid), "an old end");
        O.stopRun = watched(gR.sid, () => onPrompt(ups(pP, gR.sid, "px-" + gR.sid, "stop, I'll take it from here"))); O.stopRunLeft = noticeIn(gR.sid); }
      const NOTICE_THEN_GRANT = js([["rename", "notice", true, false], ["unlink", "grant", true, true]]);
      const first = (w) => !!w.calls[0] && js(w.calls[0].slice(0, 2)) === js(["unlink", "notice"]) && w.calls[0][3] === true && w.calls.filter(([m, k]) => m === "unlink" && k === "notice").length === 1;
      all("1.47 autopilot (D4, the order): at every end the Stop answers the end notice is renamed into place BEFORE the grant is unlinked (at each call the other file exists) — a section's pause, its last task, a run's end; any prompt of the session removes its notice FIRST, with one unlink — a plain prompt, a grant line, a carried-over <task-notification>, the message that ends a run (got " +
        js(O, (k, v) => (k === "out" ? undefined : v)).slice(0, 2400) + ")", {
        "a pause: the notice, then the grant": () => js(ends(O.pause)) === NOTICE_THEN_GRANT && !!O.pause.out && "terminalSequence" in O.pause.out,
        "the last task: the notice, then the grant": () => js(ends(O.done)) === NOTICE_THEN_GRANT && !!O.done.out && "terminalSequence" in O.done.out,
        "a run's end: the notice, then the grant": () => js(ends(O.run)) === NOTICE_THEN_GRANT && !!O.run.out && "terminalSequence" in O.run.out,
        "a plain prompt: first, once": () => first(O.plain) && O.plainLeft === null,
        "a grant line: first, once": () => first(O.line) && O.lineLeft === null && !!O.lineGrant,
        "a carried-over notification: first, once (the grant kept)": () => first(O.note) && O.noteLeft === null && !!O.noteGrant,
        "the message ending a run: first, once": () => first(O.stopRun) && O.stopRunLeft === null,
      });

      // the names, pinned on fixed session ids — the contract a notifier reads (its own repository pins the same values): the grant and
      // the end notice share sha1(session id)'s first 16 hex, the id hashed as given (never trimmed); and the notice's bound, 1024 bytes
      const FIXED = "op-fixture-session-0001", SID = "16df1e86-5bd9-41e3-9103-241b2b1595df";
      const base = (kind, id) => path.basename(HU.sessionFlagFile(kind, id));
      const N = {};
      { const pN = proj(); ["alpha", "beta"].forEach((n) => feat(pN, n));
        // a padded session id, through the hook: the notice under the id as given
        const sPad = " " + session(); sids.push(sPad);
        onPrompt(ups(pN, sPad, "pad-" + sPad, "/executeTask alpha --autopilot"));
        stop(pN, stopPl(pN, sPad, "pad-" + sPad, "Status: BLOCKED — x"));
        N.padded = noticeIn(sPad); N.trimmed = noticeIn(sPad.trim());
        // a run's end of EXACTLY 1024 bytes is written whole; one byte more is cut to <= 1024 at a character's edge
        const Rn = R("en");
        const textOf = (line) => Rn.endPaused("alpha", line) + Rn.endWaiting(Rn.endWord.paused("alpha")) + Rn.endUnreached("beta") + Rn.reportHint();
        const head = "Status: NEEDS_CONTEXT — ";
        const need = 1024 - Buffer.byteLength(textOf(head));
        const lineOf = (extra) => head + "請".repeat(Math.floor(need / 3)) + "x".repeat((need % 3) + extra);
        for (const [k, extra] of [["exact", 0], ["over", 1]]) {
          const g = granted(pN, "/executeTask --autopilot run");
          const out = stop(pN, stopPl(pN, g.sid, g.pid, lineOf(extra), { background_tasks: [{ id: "agent-n", type: "subagent" }] }));
          N[k] = { text: out && out.systemMessage, notice: noticeIn(g.sid), line: lineOf(extra).length };
        } }
      all("1.47 autopilot (D4, the contract): the grant is <OS temp>/dev-spec-autopilot-<h>.flag and the end notice <OS temp>/dev-spec-autopilot-end-<h>.flag, h = sha1(session id as given)'s first 16 hex — pinned on " + SID + " and " + FIXED + "; a padded id is hashed as given; the notice holds 1024 bytes whole and cuts a longer text to <= 1024 (got " +
        js({ N: { ...N, exact: N.exact && { bytes: N.exact.notice && Buffer.byteLength(N.exact.notice), line: N.exact.line }, over: N.over && { bytes: N.over.notice && Buffer.byteLength(N.over.notice), line: N.over.line } }, dir: path.dirname(HU.sessionFlagFile("autopilot", SID)) }).slice(0, 1500) + ")", {
        "the grant's name": () => base("autopilot", SID) === "dev-spec-autopilot-c448625feaa107e6.flag",
        "the notice's name": () => base("autopilot-end", SID) === "dev-spec-autopilot-end-c448625feaa107e6.flag",
        "a padded id, hashed as given": () => base("autopilot", " " + SID) === "dev-spec-autopilot-f359612b4f038f45.flag",
        "the earlier fixed id": () => base("autopilot", FIXED) === "dev-spec-autopilot-894042d35ad5ba75.flag" && base("autopilot-end", FIXED) === "dev-spec-autopilot-end-894042d35ad5ba75.flag",
        "in the OS temp folder": () => path.dirname(HU.sessionFlagFile("autopilot", SID)) === os.tmpdir() && path.dirname(HU.sessionFlagFile("autopilot-end", SID)) === os.tmpdir(),
        "the hook: the notice under the padded id": () => N.padded !== null && N.trimmed === null,
        "the fixtures fit (a pause line <= 300 characters)": () => !!N.exact && !!N.over && N.exact.line <= 300 && N.over.line <= 300,
        "1024 bytes: written whole": () => !!N.exact && N.exact.notice === N.exact.text && Buffer.byteLength(N.exact.notice) === 1024,
        "1025 bytes: cut to <= 1024": () => !!N.over && typeof N.over.notice === "string" && Buffer.byteLength(N.over.text) === 1025 && Buffer.byteLength(N.over.notice) <= 1024 &&
          N.over.notice.endsWith("…") && N.over.text.startsWith(N.over.notice.slice(0, -1)),
      });
    }

    // ---- 1.59: the contract's last clause — a run that goes on REWRITES the grant ---------------------------------------------------
    // A notifier's Stop wait may read the grant's lstat alone (ino / mtimeMs / size, never its content) and take another identity
    // for "the run goes on" (claude-code-integration.md → the end notice and its order). writeGrant's temp twin renamed over the
    // grant is what makes that hold: a new file (another ino), written whole — an in-place write would keep the ino and could be read half.
    {
      const p = proj();
      ["alpha", "beta"].forEach((n) => feat(p, n));
      const g = granted(p, "/executeTask --autopilot run");
      const id = () => { try { const s = fs.lstatSync(fileOf(g.sid), { bigint: true }); return [String(s.ino), String(s.mtimeNs), String(s.size)]; } catch { return null; } };
      const before = id();
      [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
      const out = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
      const after = id();
      all("1.59 autopilot (a notifier's contract, last clause): a run that goes on rewrites the grant — still there, with another lstat identity (ino / mtimeMs / size), a new file renamed over it (another ino), never one written in place (got " + js({ before, after, pushed: !!ctxOf(out) }) + ")", {
        "granted": () => !!before,
        "the run went on": () => !!ctxOf(out) && !noticeIn(g.sid),
        "the grant is still there": () => !!after,
        "another identity": () => !!before && !!after && before.join() !== after.join(),
        "another file (ino)": () => !!before && !!after && before[0] !== after[0],
      });
    }

    // ---- PT: the run speaks the project's language ----------------------------------------------------------------------------------
    {
      const p = proj({ lang: "pt" });
      ["alpha", "beta"].forEach((n) => feat(p, n, { lang: "pt" }));
      const g = granted(p, "/executeTask --autopilot run");
      [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
      const next = stop(p, stopPl(p, g.sid, g.pid, "Tarefa feita na árvore; a seguir."));
      const st = S.msg("pt").claudeCode.statusLine.steps;
      ok(!!g.out && g.out.systemMessage === R("pt").onRun(2, "alpha, beta", "", false, true) && ctxOf(next) === PASSED("pt") + R("pt").next("alpha", R("pt").how.done, "beta") + " " + A("pt").push("beta", st.implement({ task: 1 }), "#1, #2, #3, #4", ""),
        "1.47 autopilot (D2, PT): the run's grant and its push to the next feature speak the project's language (got " + js({ out: g.out && g.out.systemMessage, next: ctxOf(next) }).slice(0, 900) + ")");
    }

    // ---- 1.47 review 1, R1-RUN-01: the run reads the SESSION's checkout ------------------------------------------------------------
    // A repository (main on main) with three features — extra and profile recorded on feature/profile (create --branch), settings with
    // no record — and a linked worktree on feature/profile. The hooks map the worktree's .specs/ to the main checkout's (worktreeProject);
    // the branch rule reads the worktree's own HEAD. The grant (UserPromptSubmit, cwd the worktree), its boundary (the Stop) and `dev-spec
    // run plan` (from the worktree; from it with --project the main checkout; from the main checkout) agree. Both ways: a working folder
    // in ANOTHER repository (or in none) reads the project folder's branch.
    {
      const CP = require("child_process");
      const cfg = path.join(tmp, "run-r1.gitconfig");
      fs.writeFileSync(cfg, "");
      const genv = {};
      for (const [k, v] of Object.entries(process.env)) if (!/^GIT_/i.test(k)) genv[k] = v;
      Object.assign(genv, { GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid",
        GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid" });
      const git = (cwd, ...a) => { try { const r = CP.spawnSync("git", a, { cwd, env: genv, encoding: "utf8", windowsHide: true }); return r.status === 0 ? String(r.stdout).trim() : null; } catch { return null; } };
      const CLI = path.join(__dirname, "..", "cli", "dev-spec.js");
      const planOf = (cwd, extra) => { const r = CP.spawnSync(process.execPath, [CLI, "run", "plan", "--json", ...(extra || [])], { cwd, env: { ...genv, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" }, encoding: "utf8", windowsHide: true });
        try { return JSON.parse(r.stdout).queue.map((q) => q.feature); } catch { return "exit " + r.status + ": " + String(r.stdout + r.stderr).slice(0, 200); } };
      const m = path.join(tmp, "run-r1-main"), wt = path.join(tmp, "run-r1-wt"), other = path.join(tmp, "run-r1-other"), plain = path.join(tmp, "run-r1-plain");
      [m, other, plain].forEach((d) => fs.mkdirSync(d, { recursive: true }));
      if (git(m, "init", "-q") === null || git(other, "init", "-q") === null) {
        skip("1.47 review 1 (R1-RUN-01): the run reads the session's checkout", "no git on this machine");
        skip("1.47 review 2 (R2-RUNFIX-03): a session in a subfolder of the worktree", "no git on this machine");
      } else {
        git(m, "symbolic-ref", "HEAD", "refs/heads/main");
        S.initProject(m, ["core"], "en");
        ["extra", "profile", "settings"].forEach((n) => feat(m, n));
        git(m, "add", "-A"); git(m, "commit", "-qm", "specs");
        const at = git(m, "rev-parse", "HEAD");
        ["extra", "profile"].forEach((f) => editState(m, f, (st) => { st.branch = { name: "feature/profile", base: "main", commit: at, at: "2026-12-01T00:00:00.000Z" }; }));
        git(m, "add", "-A"); git(m, "commit", "-qm", "branch records");
        git(m, "worktree", "add", "-q", "-b", "feature/profile", wt);
        git(other, "symbolic-ref", "HEAD", "refs/heads/feature/profile"); // another repository, on the recorded branch's name
        const W = { heads: [git(wt, "rev-parse", "--abbrev-ref", "HEAD"), git(m, "rev-parse", "--abbrev-ref", "HEAD")] };
        const gm = granted(m, "/executeTask --autopilot run");
        W.mainGrant = ((grantIn(gm.sid) || {}).run || {}).queue || null;
        W.mainPlan = planOf(m);
        const gw = granted(wt, "/executeTask --autopilot run");
        const fw = grantIn(gw.sid) || {};
        W.wtGrant = (fw.run || {}).queue || null;
        W.wtPlan = planOf(wt);
        W.wtPlanMain = planOf(wt, ["--project", m]);
        W.engine = { none: S.runPlan(m, {}).queue.map((q) => q.feature), wt: S.runPlan(m, { cwd: wt }).queue.map((q) => q.feature),
          other: S.runPlan(m, { cwd: other }).queue.map((q) => q.feature), plain: S.runPlan(m, { cwd: plain }).queue.map((q) => q.feature) };
        // the boundary in the worktree: extra done → the run goes on with profile (on the worktree's branch, as at the grant)
        if (fw.project) [1, 2, 3, 4].forEach((n) => tick(fw.project, "extra", n));
        W.next = ctxOf(stop(wt, stopPl(wt, gw.sid, gw.pid, MSG_WORK)));
        W.after = ((grantIn(gw.sid) || {}).feature) || null;
        const en = A("en"), Rn = R("en");
        all("1.47 review 1 (R1-RUN-01): the run's branch rule reads the session's own checkout — in a linked worktree on feature/profile its HEAD, never the main checkout's the hooks map its .specs/ to: the grant, its boundary and `run plan` agree, in the worktree and in the main checkout; a working folder in another repository or in none reads the project folder's branch (got " +
          js(W).slice(0, 1800) + ")", {
          "the fixture: the worktree on feature/profile, the main checkout on main": () => js(W.heads) === js(["feature/profile", "main"]),
          "the worktree: the grant": () => js(W.wtGrant) === js(["extra", "profile"]),
          "the worktree: run plan agrees (from it, and from it with --project the main checkout)": () => js(W.wtPlan) === js(W.wtGrant) && js(W.wtPlanMain) === js(W.wtGrant),
          "the main checkout: the grant and run plan agree": () => js(W.mainGrant) === js(["settings"]) && js(W.mainPlan) === js(W.mainGrant),
          "the worktree's boundary: the run goes on with profile": () => W.next === PASSED("en") + Rn.next("extra", Rn.how.done, "profile") + " " + en.push("profile", steps.implement({ task: 1 }), "#1, #2, #3, #4", "") && W.after === "profile",
          "the engine: the session's checkout when it shares the repository": () => js(W.engine.wt) === js(["extra", "profile"]) && js(W.engine.none) === js(["settings"]),
          "both ways: another repository, or none, reads the project folder's": () => js(W.engine.other) === js(["settings"]) && js(W.engine.plain) === js(["settings"]),
        });
        // 1.47 review 2 (R2-RUNFIX-03): a session started in a SUBFOLDER of the worktree — its checkout found up from there. extra is
        // done now (the boundary above ticked it in the project's .specs/): feature/profile's queue is profile alone, never settings.
        // `run plan` without --project reads the worktree's own .specs/ copy, where extra is still open: the stated limit (R2-RUNFIX-02).
        const sub = path.join(wt, "src", "deep");
        fs.mkdirSync(sub, { recursive: true });
        const gs = granted(sub, "/executeTask --autopilot run");
        const U = { grant: ((grantIn(gs.sid) || {}).run || {}).queue || null, engine: S.runPlan(m, { cwd: sub }).queue.map((q) => q.feature),
          planMain: planOf(sub, ["--project", m]), plan: planOf(sub) };
        all("1.47 review 2 (R2-RUNFIX-03): a session started in a subfolder of the linked worktree reads the worktree's branch — the grant, the engine and `run plan --project <the main checkout>` from there queue feature/profile's open feature (profile), never main's settings; `run plan` without --project reads the worktree's own .specs/ copy (the stated limit) (got " + js(U) + ")", {
          "the grant": () => js(U.grant) === js(["profile"]),
          "the engine": () => js(U.engine) === js(["profile"]),
          "run plan --project from the subfolder": () => js(U.planMain) === js(["profile"]),
          "the stated limit: run plan reads the worktree's copy": () => js(U.plan) === js(["extra", "profile"]),
        });
      }
    }

    // ---- 1.47 review 1: the watchdog read as Claude Code reads it (NOTICE-1), the pause line cut by code points (NOTICE-3) -------------
    {
      const Rn = R("en");
      const p = proj(); feat(p, "alpha");
      const ON = ["1", "true", "TRUE", "yes", "On", " 1 "], OFF = ["0", "false", "no", "2", "", undefined];
      const raw = (v, f) => { const was = process.env.CLAUDE_CODE_RETRY_WATCHDOG; if (v === undefined) delete process.env.CLAUDE_CODE_RETRY_WATCHDOG; else process.env.CLAUDE_CODE_RETRY_WATCHDOG = v;
        try { return f(); } finally { if (was === undefined) delete process.env.CLAUDE_CODE_RETRY_WATCHDOG; else process.env.CLAUDE_CODE_RETRY_WATCHDOG = was; } };
      const said = (v) => raw(v, () => { const sid = session(); const out = onPrompt(ups(p, sid, "w-" + sid, "/executeTask --autopilot run")); return out && out.systemMessage; });
      const W = { on: ON.map((v) => [v, said(v) === Rn.onRun(1, "alpha", "", false, true), S.runPlan(p, { watchdog: v }).watchdog]),
        off: OFF.map((v) => [v === undefined ? "(unset)" : v, said(v) === Rn.onRun(1, "alpha", "", false, false), S.runPlan(p, { watchdog: v }).watchdog]) };
      // a closing message whose Status line is 400 emoji: cut by code points, never inside a surrogate pair
      const EMOJI = String.fromCodePoint(0x1f600), FFFD = String.fromCharCode(0xfffd);
      const lone = (s) => typeof s === "string" && /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);
      const pe = proj(); feat(pe, "billing");
      const ge = granted(pe, "/executeTask billing --autopilot");
      const head = "Status: NEEDS_CONTEXT — ";
      const E = { out: stop(pe, stopPl(pe, ge.sid, ge.pid, head + EMOJI.repeat(400))) };
      E.notice = noticeIn(ge.sid);
      const sys = (E.out && E.out.systemMessage) || "", bell = (E.out && E.out.terminalSequence) || "";
      all("1.47 review 1 (NOTICE-1, NOTICE-3): CLAUDE_CODE_RETRY_WATCHDOG is read as Claude Code reads it — 1, true, yes or on, trimmed, any case — by the UserPromptSubmit hook's grant and the engine's runPlan alike (0, false, no, 2, empty, unset: off); a Status line of 400 emoji is cut by code points — 299 of them and …, no U+FFFD in the end notice, no lone surrogate in the message or the bell (got " +
        js({ W, sys: sys.slice(0, 120), notice: E.notice && [...E.notice].length, ffd: !!E.notice && E.notice.includes(FFFD), lone: [lone(sys), lone(bell), lone(E.notice)] }) + ")", {
        "on: each spelling, the hook and the engine": () => W.on.every(([, h, e]) => h === true && e === true),
        "off: each value, the hook and the engine": () => W.off.every(([, h, e]) => h === true && e === false),
        "the line: 299 code points, then …": () => sys.includes(head + EMOJI.repeat(299 - [...head].length) + "…"),
        "no U+FFFD in the notice": () => typeof E.notice === "string" && E.notice.length > 0 && !E.notice.includes(FFFD),
        "no lone surrogate in the message, the bell or the notice": () => sys.length > 0 && bell.length > 0 && !lone(sys) && !lone(bell) && !lone(E.notice),
      });
      // 1.47 review 2 (R2-RUNFIX-03): the value with a carriage return, a tab or a newline around it — trimmed as any white space
      const WS = { on: ["1\r", "\ttrue", "on\n", " \tyes\r\n"], off: ["\t0\r", "no\n"] };
      const WW = { on: WS.on.map((v) => [js(v), said(v) === Rn.onRun(1, "alpha", "", false, true), S.runPlan(p, { watchdog: v }).watchdog]),
        off: WS.off.map((v) => [js(v), said(v) === Rn.onRun(1, "alpha", "", false, false), S.runPlan(p, { watchdog: v }).watchdog]) };
      all("1.47 review 2 (R2-RUNFIX-03): CLAUDE_CODE_RETRY_WATCHDOG with a carriage return, a tab or a newline around it reads as its value — on for 1 / true / yes / on, off for 0 / no — by the hook's grant and the engine's runPlan alike (got " + js(WW) + ")", {
        "on: the hook and the engine": () => WW.on.every(([, h, e]) => h === true && e === true),
        "off: the hook and the engine": () => WW.off.every(([, h, e]) => h === true && e === false),
      });
      // 1.47 review 2 (R2-RUNFIX-03): the cut at exactly its bound — a Status line of exactly 300 code points (emoji: more UTF-16 units
      // than the bound, so the code-point count decides) comes back whole, 301 cut to 299 and …; an ASCII line of 300 whole too
      const at = head + EMOJI.repeat(300 - [...head].length), asc = head + "x".repeat(300 - [...head].length);
      const BD = { at: S.autopilotPause(at), over: S.autopilotPause(at + EMOJI), asc: S.autopilotPause(asc) };
      all("1.47 review 2 (R2-RUNFIX-03): the pause line's cut at exactly its bound — 300 code points whole (emoji or ASCII), 301 cut to 299 and … (got " +
        js({ at: BD.at && [...BD.at].length, over: BD.over && [...BD.over].length, asc: BD.asc && BD.asc.length, fixture: [[...at].length, at.length] }) + ")", {
        "the fixture: 300 code points, more UTF-16 units": () => [...at].length === 300 && at.length > 300 && asc.length === 300,
        "300 code points: whole": () => BD.at === at && BD.asc === asc,
        "301: 299, then …": () => BD.over === head + EMOJI.repeat(299 - [...head].length) + "…",
      });
    }

    // ---- 1.47 review 1: the boundary — the checkpoints passed since the last push (R1-RUN-06), verify-only features (R1-RUN-08), a
    // dependency at sign-off, a paused feature's next push without the checks sentence, the roadmap's own order (R1-RUN-05) ----------------
    {
      const en = A("en"), Rn = R("en");
      const V = {};
      // R1-RUN-06: a push inside alpha names US-1; the boundary names only what it passed since — US-2 and US-3
      { const p = proj(); ["alpha", "beta"].forEach((n) => feat(p, n));
        const g = granted(p, "/executeTask --autopilot run");
        tick(p, "alpha", 1); tick(p, "alpha", 2);
        V.mid = ctxOf(stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)));
        tick(p, "alpha", 3); tick(p, "alpha", 4);
        V.edge = ctxOf(stop(p, stopPl(p, g.sid, g.pid, MSG_WORK))); }
      // R1-RUN-08: two features whose every task was ticked before the run (no evidence: their next step a verify) — the run verifies
      // them and goes on; both ways: a feature with SOME tasks ticked before, ending with none ticked in the run, still counts
      { const p = proj(); ["alpha", "beta", "gamma"].forEach((n) => feat(p, n));
        ["alpha", "beta"].forEach((f) => [1, 2, 3, 4].forEach((n) => S.completeTask(p, f, n, { note: "ticked by hand before evidence was required" })));
        V.vStep = S.statusLine(p, { feature: "alpha" }).next.step;
        const g = granted(p, "/executeTask --autopilot run");
        V.vWas = ((grantIn(g.sid) || {}).run || {}).was || null;
        [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
        V.v1 = ctxOf(stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)));
        V.v1File = grantIn(g.sid);
        [1, 2, 3, 4].forEach((n) => tick(p, "beta", n));
        V.v2 = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
        V.v2File = grantIn(g.sid); }
      { const p = proj(); ["alpha", "beta", "gamma"].forEach((n) => feat(p, n));
        tick(p, "alpha", 1); tick(p, "alpha", 2);
        const g = granted(p, "/executeTask --autopilot run");
        V.s1 = ctxOf(stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — a")));
        V.s2 = stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — b")); }
      // R1-RUN-05: a dependency whose finish is written but not signed off; a paused feature's next push with meta.checks; the order
      { const p = proj(); ["alpha", "beta"].forEach((n) => feat(p, n)); S.setDependency(p, "beta", "alpha");
        [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n)); S.finishFeature(p, "alpha", { write: true });
        V.depStep = S.statusLine(p, { feature: "alpha" }).next.step;
        V.dep = (S.runPlan(p, {}).skipped.find((s) => s.feature === "beta") || {}).code || null; }
      { const p = proj(); ["alpha", "beta"].forEach((n) => feat(p, n)); setMeta(p, { checks: { test: RUN } });
        const g = granted(p, "/executeTask --autopilot run");
        V.paused = ctxOf(stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — ISO or locale dates?"))); }
      { const p = proj(); ["alpha", "zeta"].forEach((n) => feat(p, n)); S.setDependency(p, "zeta", null, 1); S.setDependency(p, "alpha", null, 2);
        V.order = S.runPlan(p, {}).queue.map((q) => q.feature);
        const g = granted(p, "/executeTask --autopilot run");
        V.orderGrant = ((grantIn(g.sid) || {}).run || {}).queue || null; }
      const cp = (...t) => t.map((x) => Rn.checkpoint(x)).join(" ") + " ";
      const pushTo = (f) => en.push(f, steps.implement({ task: 1 }), "#1, #2, #3, #4", "");
      all("1.47 review 1 (R1-RUN-06, R1-RUN-08, R1-RUN-05): the boundary push names the checkpoints the feature passed since the last push, never one already named; a feature whose every task was ticked when the run took it breaks the no-tick row (two in a row: the run goes on, its end never says 'without a task ticked'), one with only some ticked before still counts; a dependency at sign-off is unmet; a paused feature's next push has no checks sentence; the queue follows the roadmap's order (got " +
        js(V).slice(0, 2400) + ")", {
        "R1-RUN-06: a push inside the feature names US-1": () => !!V.mid && V.mid.startsWith(cp("US-1 works.")),
        "R1-RUN-06: the boundary names US-2 and US-3 alone": () => V.edge === cp("US-2 works.", "US-3 works.") + Rn.next("alpha", Rn.how.done, "beta") + " " + pushTo("beta"),
        "R1-RUN-08: the fixture — a verify, every task in the grant's was": () => V.vStep === "verify" && js(V.vWas) === "[1,2,3,4]",
        "R1-RUN-08: verify-only, then verify-only — the run goes on, the row broken": () => !!V.v1 && V.v1.includes(Rn.next("alpha", Rn.how.done, "beta")) && !!V.v1File && V.v1File.run.noTick === 0 &&
          !!ctxOf(V.v2) && ctxOf(V.v2).includes(Rn.next("beta", Rn.how.done, "gamma")) && !!V.v2File && V.v2File.feature === "gamma" && V.v2File.run.noTick === 0 && !js(V.v2).includes(Rn.endNoProgress(2)),
        "R1-RUN-08 (both ways): some ticked before, none in the run — counted": () => V.s1 === Rn.next("alpha", Rn.how.paused, "beta") + " " + pushTo("beta") &&
          !!V.s2 && V.s2.systemMessage === Rn.endNoProgress(2) + Rn.endWaiting("alpha (paused), beta (paused)") + Rn.endUnreached("gamma") + Rn.reportHint(),
        "R1-RUN-05: a dependency at sign-off: skipped as deps": () => V.depStep === "sign-off" && V.dep === "deps",
        "R1-RUN-05: a paused feature's next push: no checks sentence": () => V.paused === Rn.next("alpha", Rn.how.paused, "beta") + " " + pushTo("beta") && !V.paused.includes(Rn.checksFor("alpha", "beta")),
        "R1-RUN-05: the roadmap's order, not the names'": () => js(V.order) === js(["zeta", "alpha"]) && js(V.orderGrant) === js(["zeta", "alpha"]),
      });
    }

    // ---- 1.47 review 1's follow-up: NOTICE-3's class — a checkpoint's text a push names and the run report's strings cut by code
    // points (the pause line's cut); the boundary names only the checkpoints of sections THIS run ticked a task in ------------------
    {
      const en = A("en"), Rn = R("en");
      const EMOJI = String.fromCodePoint(0x1f600), FFFD = String.fromCharCode(0xfffd);
      const lone = (s) => typeof s === "string" && /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);
      const clean = (s) => typeof s === "string" && s.length > 0 && !lone(s) && !s.includes(FFFD);
      // US-1's checkpoint as "US-1" + 250 emoji: a UTF-16 cut at 199 units ends inside the 98th emoji; by code points it keeps 195
      const LONG = "US-1" + EMOJI.repeat(250), CUT = "US-1" + EMOJI.repeat(195) + "…";
      const longTasks = (name) => TASKS(name).split("**Checkpoint:** US-1 works.").join("**Checkpoint:** " + LONG);
      const pushTo = (f) => en.push(f, steps.implement({ task: 1 }), "#1, #2, #3, #4", "");
      const C = {};
      // A — the push inside the feature names the long checkpoint, cut by code points
      { const p = proj(); feat(p, "alpha", { tasks: longTasks("alpha") }); feat(p, "beta");
        const g = granted(p, "/executeTask --autopilot run");
        tick(p, "alpha", 1); tick(p, "alpha", 2);
        C.push = ctxOf(stop(p, stopPl(p, g.sid, g.pid, MSG_WORK))); }
      all("1.47 review 1's follow-up (NOTICE-3's class): a checkpoint's text a push names is cut by code points — 199 of them and …, no lone surrogate, no U+FFFD (got " +
        js({ head: (C.push || "").slice(0, 60), lone: lone(C.push), fffd: !!C.push && C.push.includes(FFFD) }) + ")", {
        "the push names US-1's checkpoint, cut at 199 code points": () => !!C.push && C.push.startsWith(Rn.checkpoint(CUT) + " "),
        "no lone surrogate, no U+FFFD": () => clean(C.push),
      });
      // B — the report's strings: the paused line and the checkpoint passed unseen, from a hand-written record (a file anyone writes)
      { const p = proj(); feat(p, "alpha", { tasks: longTasks("alpha") });
        tick(p, "alpha", 1); tick(p, "alpha", 2);
        const dir = path.join(p, ".specs", ".execution"); fs.mkdirSync(dir, { recursive: true });
        const recs = [{ ev: "start", run: "r-emoji", at: "2026-12-05T00:00:00.000Z", session: "s", mode: "run", away: false, lang: "en", queue: ["alpha"], skipped: [], decisions: { alpha: 0 } },
          { ev: "feature-end", run: "r-emoji", feature: "alpha", code: "paused", line: "Status: BLOCKED — " + EMOJI.repeat(400), ticked: [1, 2], decisions: 0 },
          { ev: "end", run: "r-emoji", code: "paused" }];
        fs.writeFileSync(path.join(dir, "run.jsonl"), recs.map((r) => js(r)).join("\n") + "\n");
        const rep = call("runReport", p);
        C.report = rep && rep.found && rep.features && rep.features[0] ? { line: rep.features[0].line, checkpoints: rep.features[0].checkpoints } : rep; }
      const rl = C.report && C.report.line, rc = C.report && C.report.checkpoints;
      all("1.47 review 1's follow-up (NOTICE-3's class): the run report cuts its strings by code points — the paused line at 299 and …, the checkpoint passed unseen at 199 and …, no lone surrogate, no U+FFFD (got " +
        js({ line: [...(rl || "")].length, cps: Array.isArray(rc) ? rc.map((t) => [...t].length) : rc, lone: [lone(rl), Array.isArray(rc) && rc.some(lone)] }) + ")", {
        "the line: 299 code points, then …": () => rl === "Status: BLOCKED — " + EMOJI.repeat(299 - 18) + "…",
        "the checkpoint: 199 code points, then …": () => Array.isArray(rc) && js(rc) === js([CUT]),
        "no lone surrogate, no U+FFFD": () => clean(rl) && Array.isArray(rc) && rc.every(clean),
      });
      // C — the boundary names a checkpoint only where THIS run ticked a task: (1) tasks 2, 3, 4 ticked before the run, the run ticks
      // 1 → US-1 alone; (2) every task ticked before the run (a verify only) → none; (3) a pause with US-1's section left open → none
      { const p = proj(); ["alpha", "beta"].forEach((n) => feat(p, n));
        [2, 3, 4].forEach((n) => S.completeTask(p, "alpha", n, { note: "ticked by hand before evidence was required" }));
        C.mixedNext = S.statusLine(p, { feature: "alpha" }).next;
        const g = granted(p, "/executeTask --autopilot run");
        C.mixedWas = ((grantIn(g.sid) || {}).run || {}).was || null;
        [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
        C.mixed = ctxOf(stop(p, stopPl(p, g.sid, g.pid, MSG_WORK))); }
      { const p = proj(); ["alpha", "beta"].forEach((n) => feat(p, n));
        [1, 2, 3, 4].forEach((n) => S.completeTask(p, "alpha", n, { note: "ticked by hand before evidence was required" }));
        const g = granted(p, "/executeTask --autopilot run");
        [1, 2, 3, 4].forEach((n) => tick(p, "alpha", n));
        C.verify = ctxOf(stop(p, stopPl(p, g.sid, g.pid, MSG_WORK))); }
      { const p = proj(); ["alpha", "beta"].forEach((n) => feat(p, n));
        const g = granted(p, "/executeTask --autopilot run");
        tick(p, "alpha", 1);
        C.open = ctxOf(stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — ISO or locale dates?"))); }
      all("1.47 review 1's follow-up (R1-RUN-06): the boundary names the checkpoints of the sections this run ticked a task in — a section ticked before the run took the feature is never named (a verify-only feature: none), nor one a paused feature left open (got " +
        js({ next: C.mixedNext, was: C.mixedWas, mixed: (C.mixed || "").slice(0, 160), verify: (C.verify || "").slice(0, 120), open: (C.open || "").slice(0, 120) }) + ")", {
        "the fixture: task 1 next, 2 · 3 · 4 in the grant's was": () => !!C.mixedNext && C.mixedNext.step === "implement" && C.mixedNext.task === 1 && js(C.mixedWas) === "[2,3,4]",
        "the run ticked into US-1's section: named; US-2 and US-3, ticked before: not": () => C.mixed === Rn.checkpoint("US-1 works.") + " " + Rn.next("alpha", Rn.how.done, "beta") + " " + pushTo("beta"),
        "a verify only: no checkpoint named": () => C.verify === Rn.next("alpha", Rn.how.done, "beta") + " " + pushTo("beta"),
        "a paused feature, US-1's section left open: none": () => C.open === Rn.next("alpha", Rn.how.paused, "beta") + " " + pushTo("beta"),
      });
    }

    // ---- 1.47 review 2 (R2-RUNFIX-01): a verify-only feature breaks the no-tick row only when it ends done — its other ends count --
    // The reviewer's sequences: n an ordinary feature, v one whose every task was ticked by hand before the run (its next step a
    // verify); nothing is ticked or verified (a broken environment), so each feature stalls after 3 stops — the run ends at the
    // second, whatever the mix, as the grant's text says. Both ways: a verify-only feature that ends done between two ordinary ones
    // with no tick breaks the row (the run goes on); one that pauses after an ordinary one with no tick is the second in a row.
    {
      const en = A("en"), Rn = R("en");
      const byHand = (p, f) => [1, 2, 3, 4].forEach((n) => S.completeTask(p, f, n, { note: "ticked by hand before evidence was required" }));
      const pushTo = (f) => en.push(f, steps.implement({ task: 1 }), "#1, #2, #3, #4", "");
      const runOf = (pattern) => {
        const p = proj(), names = [...pattern].map((k, i) => "f" + (i + 1) + (k === "v" ? "-verify" : "-plain")); // the roadmap's order: the names'
        names.forEach((f, i) => { feat(p, f); if (pattern[i] === "v") byHand(p, f); });
        const g = granted(p, "/executeTask --autopilot run");
        let out = null, stops = 0;
        while (grantIn(g.sid) && stops < 30) { out = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); stops++; }
        return { names, stops, out, log: (logOf(p) || []).map((e) => [e.ev, e.feature || null, e.code || null]) };
      };
      const endsAtSecond = (r) => r.stops === 6 && js(r.out) === js(endOf(Rn.endNoProgress(2) + Rn.endWaiting(r.names.slice(0, 2).map((f) => Rn.endWord.stalled(f)).join(", ")) +
        (r.names.length > 2 ? Rn.endUnreached(r.names.slice(2).join(", ")) : "") + Rn.reportHint())) &&
        js(r.log) === js([["start", null, null], ["feature-end", r.names[0], "stalled"], ["feature-end", r.names[1], "stalled"], ["end", null, "no-progress"]]);
      const N = { nvnvnvn: runOf("nvnvnvn"), vvvv: runOf("vvvv") };
      { const p = proj(); ["alpha", "beta", "gamma", "omega"].forEach((n) => feat(p, n)); byHand(p, "beta");
        const g = granted(p, "/executeTask --autopilot run");
        N.b1 = ctxOf(stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — a")));
        [1, 2, 3, 4].forEach((n) => tick(p, "beta", n));
        N.b2 = ctxOf(stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)));
        N.b2File = grantIn(g.sid);
        N.b3 = ctxOf(stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — b")));
        N.b3File = grantIn(g.sid); }
      { const p = proj(); ["alpha", "beta", "gamma"].forEach((n) => feat(p, n)); byHand(p, "beta");
        const g = granted(p, "/executeTask --autopilot run");
        N.c1 = ctxOf(stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — a")));
        N.c2 = stop(p, stopPl(p, g.sid, g.pid, "Status: NEEDS_CONTEXT — b"));
        N.c2File = grantIn(g.sid); }
      const noTickOf = (f) => (f && f.run ? f.run.noTick : null);
      all("1.47 review 2 (R2-RUNFIX-01): a feature that only re-verifies ticked tasks breaks the no-tick row only when it ends done — the reviewer's sequences nvnvnvn and vvvv (nothing ticked or verified) end at the second feature with no-progress; a verify-only feature done between two ordinary ones with no tick lets the run go on; a verify-only pause after an ordinary no-tick end is the second in a row (got " +
        js({ nvnvnvn: { stops: N.nvnvnvn.stops, log: N.nvnvnvn.log, end: N.nvnvnvn.out && N.nvnvnvn.out.systemMessage }, vvvv: { stops: N.vvvv.stops, log: N.vvvv.log },
          b: [N.b1, N.b2, N.b3].map((x) => (x || "").slice(0, 90)), bNoTick: [noTickOf(N.b2File), noTickOf(N.b3File)], c2: N.c2 && N.c2.systemMessage }).slice(0, 2400) + ")", {
        "nvnvnvn: the end at the second feature": () => endsAtSecond(N.nvnvnvn),
        "vvvv: the end at the second feature": () => endsAtSecond(N.vvvv),
        "both ways: n, v done, n — the run goes on to omega": () => !!N.b1 && N.b1.startsWith(Rn.next("alpha", Rn.how.paused, "beta")) &&
          N.b2 === Rn.next("beta", Rn.how.done, "gamma") + " " + pushTo("gamma") && noTickOf(N.b2File) === 0 &&
          N.b3 === Rn.next("gamma", Rn.how.paused, "omega") + " " + pushTo("omega") && !!N.b3File && N.b3File.feature === "omega" && noTickOf(N.b3File) === 1,
        "n, then v paused: the end": () => !!N.c1 && N.c1.startsWith(Rn.next("alpha", Rn.how.paused, "beta")) && N.c2File === null &&
          js(N.c2) === js(endOf(Rn.endNoProgress(2) + Rn.endWaiting(Rn.endWord.paused("alpha") + ", " + Rn.endWord.paused("beta")) + Rn.endUnreached("gamma") + Rn.reportHint())),
      });
    }

    // ---- 1.47 review 2 (R2-TEXT-02, R2-RUNFIX-01): review 1's text fixes pinned, the no-tick exception said — en / pt / pt-BR / es ---
    // A dependency's condition is its finish and sign-off, never its merge (the merge is stated as not checked); the watchdog line
    // names the cap's floor, Claude Code 2.1.301; the grant says the exception to the no-tick row in one clause.
    {
      const LANGS = ["en", "pt", "pt-BR", "es"];
      const EXCEPTION = { en: "(a feature that only re-verifies ticked tasks and ends done does not count)",
        pt: "(uma feature que só volta a verificar tarefas já marcadas e termina como done não conta)",
        "pt-BR": "(uma feature que só volta a verificar tarefas já marcadas e termina como done não conta)",
        es: "(una función que solo vuelve a verificar tareas ya marcadas y termina como done no cuenta)" };
      // the finish paired with the merge as one condition ("finished and merged", "el finish y el merge", "pelo finish e pelo merge")
      const PAIRED = /\bfinish(?:ed)?\s+(?:and|e|y)\s+(?:(?:the|o|pelo|el)\s+)?merge/i;
      const T = LANGS.map((l) => { const r = R(l), c = (S.msg(l).cliOutput || {}).run || {};
        return { l, deps: r.skip && typeof r.skip.deps === "function" ? r.skip.deps("beta", "alpha") : "", on: [r.onRun(2, "alpha, beta", "", false, true), r.onRun(2, "alpha, beta", "gamma", true, false)],
          wd: typeof c.watchdogOff === "string" ? c.watchdogOff : "" }; });
      const paired = T.flatMap((t) => [t.deps, ...t.on].filter((s) => PAIRED.test(s)).map((s) => t.l + ": " + s.match(PAIRED)[0]));
      all("1.47 review 2 (R2-TEXT-02, R2-RUNFIX-01): review 1's text fixes hold in en / pt / pt-BR / es — a dependency waits for its finish and sign-off, never for a merge (en never says merged); the watchdog line names Claude Code 2.1.301; the grant says the no-tick row's exception in one clause (got " +
        js({ paired, deps: T.map((t) => t.deps), wd: T.map((t) => t.wd.slice(0, 120)) }) + ")", {
        "never the finish paired with the merge": () => T.every((t) => t.deps.length > 0) && paired.length === 0,
        "en never merged": () => ![T[0].deps, ...T[0].on].some((s) => /\bmerged\b/i.test(s)),
        "the dependency names its sign-off": () => T.every((t) => t.deps.includes("sign-off") && t.on.every((s) => s.includes("sign-off"))),
        "the watchdog line names 2.1.301": () => T.every((t) => t.wd.includes("2.1.301")),
        "the grant says the exception": () => T.every((t) => t.on.every((s) => s.includes(EXCEPTION[t.l]))),
      });
    }

    // ---- 1.47 review 3 (R3-RUN-01): the verify-only clause says what the code reads — the feature's END is done — in every language
    // The same token, done, after the end's verb in en / pt / pt-BR / es (never "every task verified" — a done end is also a step of
    // the user's, a re-review); the comment above the predicate the same.
    {
      const LANGS = ["en", "pt", "pt-BR", "es"];
      const clauseOf = (l) => { const m = R(l).onRun(2, "alpha, beta", "", false, true).match(/\(([^()]*\bdone\b[^()]*)\)/); return m ? m[1] : ""; };
      const CL = LANGS.map((l) => [l, clauseOf(l)]);
      const lines = fs.readFileSync(path.join(__dirname, "lib", "engine", "autopilot.js"), "utf8").split(/\r?\n/);
      const at = lines.findIndex((l) => l.includes("const verifyOnly = "));
      let from = at;
      while (from > 0 && lines[from - 1].trim().startsWith("//")) from--;
      const comment = at > 0 ? lines.slice(from, at).join(" ") : "";
      const VERIFIED = /\b(?:verified|verificad[oa]s?)\b/i; // a count of verified tasks as the end (the work's verb, re-verifies / verificar, is fine)
      all("1.47 review 3 (R3-RUN-01): the grant's verify-only clause names the feature's END — the same token, done, after the end's verb, in en / pt / pt-BR / es — never a verification as that end; the comment above the predicate says the end, never every task verified (got " +
        js({ CL, comment: comment.slice(0, 400) }) + ")", {
        "every language: the end's token, once": () => CL.every(([, c]) => /\b(?:ends|termina como) done\b/.test(c) && c.match(/\bdone\b/g).length === 1),
        "no language: a verification as the end": () => CL.every(([, c]) => c.length > 0 && !VERIFIED.test(c)),
        "the comment: the end, never every task verified": () => comment.includes("END is `done`") && !/every (?:covered )?task verified/i.test(comment),
      });
    }

    // ---- every new text through the claim reader ------------------------------------------------------------------------------------
    {
      const LANGS = ["en", "pt", "pt-BR", "es"];
      const rows = [];
      const walk = (o, where, l) => {
        for (const [k, v] of Object.entries(o || {})) {
          if (typeof v === "function") for (const a of [["checkout", "#1, #2", true, true, true], ["checkout", "#1, #2", false, false, false], [2, "a, b", "x (y)", true, false]]) rows.push([l, where + "." + k, String(v(...a))]);
          else if (typeof v === "string") rows.push([l, where + "." + k, v]);
          else if (v && typeof v === "object") walk(v, where + "." + k, l);
        }
      };
      for (const l of LANGS) { walk(S.msg(l).autopilotRun, "autopilotRun", l); walk((S.msg(l).cliOutput || {}).run, "cliOutput.run", l); }
      const bad = rows.filter(([, , s]) => { const r = S.stopClaims(s); return r.claim || r.admitted; });
      const perLang = LANGS.map((l) => rows.filter((r) => r[0] === l).length);
      all("1.47 autopilot (lesson 16): every text of autopilotRun and cliOutput.run — the grants' (onAll, onRun and their contexts), the pushes' (checkpoint, next, how, checksFor, checksRule), the ends', the report's lines — in en / pt / pt-BR / es, called with several argument shapes, reads as neither a claim nor an admission (got " +
        js({ perLang, bad: bad.slice(0, 6).map((b) => [b[0], b[1], b[2].slice(0, 120)]) }) + ")", {
        "every language, the same count": () => perLang[0] > 150 && perLang.every((n) => n === perLang[0]),
        "none a claim or an admission": () => bad.length === 0,
      });
      // 1.47 review 1 (R1-PROSE-05): every new string's pt-BR rendering (toPtBr over the pt source) against the European residue the
      // reviewer's probe read in them — the tu register's pronouns (ti, teu / tua: 03-languages' EU_TU, a property), "chegaste", the
      // tu subjunctive / personal infinitive beside você, an order made of a description ("espere pelo"), "Salve de" (the noun Guarda
      // read as a verb), "inicialização" for the verb arrancar, "de que não estava aguardando" — the 1.47 namespaces (the schedule's too)
      const RESIDUE = { ti: /(?<![\p{L}])(?:ti|teus?|tuas?)(?![\p{L}])/u, chegaste: /(?<![\p{L}])chegaste(?![\p{L}])/u, tuSubj: /(?<![\p{L}])(?:dês|escolhas|avançares|começares)(?![\p{L}])/u,
        esperePelo: /(?<![\p{L}])espere pel[oa](?![\p{L}])/u, salveDe: /(?<![\p{L}])Salve de(?![\p{L}])/u, queInicializacao: /que o próprio Claude inicialização/u, deQueAguardando: /de que não estava aguardando/u };
      const br = rows.filter((r) => r[0] === "pt-BR"); // autopilotRun and cliOutput.run, walked above
      const brSched = []; const walkS = (o, where) => { for (const [k, v] of Object.entries(o || {})) { if (typeof v === "function") brSched.push([where + "." + k, String(v("alpha", "beta", true))]); else if (typeof v === "string") brSched.push([where + "." + k, v]); else if (v && typeof v === "object") walkS(v, where + "." + k); } };
      walkS(S.msg("pt-BR").autopilotSchedule, "autopilotSchedule");
      const left = [...br.map((r) => [r[1], r[2]]), ...brSched].flatMap(([w, s]) => Object.entries(RESIDUE).filter(([, re]) => re.test(s)).map(([n]) => n + " · " + w));
      all("1.47 review 1 (R1-PROSE-05): the new strings' pt-BR renderings (autopilotRun, cliOutput.run, autopilotSchedule) keep none of the European residue the review found — no ti / teu / tua, chegaste, tu subjunctive, 'espere pelo', 'Salve de', 'inicialização' for arrancar, 'de que não estava aguardando' (got " +
        js({ strings: br.length + brSched.length, left: [...new Set(left)].slice(0, 12) }) + ")", {
        "read every one": () => br.length > 150 && brSched.length >= 2,
        "none left": () => left.length === 0,
      });
    }
  } finally {
    for (const sid of sids) for (const f of [fileOf(sid), noticeOf(sid)]) for (const x of [f, f + "." + process.pid + ".tmp"]) { try { fs.rmSync(x, { recursive: true, force: true }); } catch { /* gone */ } }
  }
};
