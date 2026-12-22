"use strict";
// Guards and hooks — the autopilot's stop (1.60): `--autopilot until US-3` (a story of the feature: every task up to its LAST task in
// the file — a task tagged [US3] or under a heading naming US-3 — and none after; refused when a later story's task lies before it) and `run
// until <feature>` (the roadmap's runnable features at or before that one); the grammar (until takes the next word; bare, beside all,
// twice), the grant and its file, the pushes (as all: each checkpoint before the stop named) and the end at the stop, the run cut at
// a feature (its record, its end), run plan's stops and --until — the line it prints is the one that grants.
// (10-guards-autopilot-run.js holds all / run; cli/tests/10-guards-run.js `dev-spec run plan --until`.)

const fs = require("fs");
const path = require("path");

exports.run = async ({ all, S, tmp, hookIn, __dirname }) => {
  const js = JSON.stringify;
  const HOOKS = path.join(__dirname, "..", "hooks");
  const STOP_FILE = path.join(HOOKS, "stop-hook.js");
  const AP = require(path.join(HOOKS, "autopilot-hook.js")), HU = require(path.join(HOOKS, "hook-utils.js"));
  const env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  // a tree without until (the parent) fails these rows by LABEL, never by a throw: a missing text reads as one sentinel string
  const SENTINEL = "(no until texts on this tree)";
  const texts = (o) => new Proxy(o || {}, { get: (t, k) => (k in t ? t[k] : () => SENTINEL) });
  const A = texts(S.msg("en").autopilot), R = texts(S.msg("en").autopilotRun);
  const steps = S.msg("en").claudeCode.statusLine.steps;
  const call = (name, ...a) => { try { return typeof S[name] === "function" ? S[name](...a) : null; } catch (e) { return { threw: String(e && e.message) }; } };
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
  const task = (n, tag, text, ac = "US-1.AC-1") => ["- [ ] " + n + ". [" + tag + "] " + text, "  - _Requirements: " + ac + "_", "  - _Verify: " + RUN + "_"];
  // the stories layout: Setup and US-1 share section 0 (a heading opens no section — a checkpoint closes one), US-2 is section 1,
  // US-12 section 2 (US-1 never names it), Polish after the last checkpoint section 3
  const STORIES = (name) => ["# Tasks: " + name, "", "## Phase: Setup", "", ...task(1, "shared", "Scaffold"), "", "## Story US-1 (P1 — MVP)", "", ...task(2, "US1", "Charge"),
    ...task(3, "US1", "Decline", "US-1.AC-2"), "**Checkpoint:** US-1 works.", "", "## Story US-2 (P2): Receipts", "", ...task(4, "US2", "Email the receipt"), "**Checkpoint:** US-2 works.", "",
    "## Story US-12 (P3): Refunds", "", ...task(5, "US12", "Refund"), "**Checkpoint:** US-12 works.", "", "## Phase: Polish", "", ...task(6, "shared", "Docs"), ""].join("\n");
  // a story by its heading alone (every task [shared]) — and one by its tags alone (headings that name no story)
  const HEADED = (name) => ["# Tasks: " + name, "", "## Story US-1 (P1 — MVP)", "", ...task(1, "shared", "Charge"), ...task(2, "shared", "Decline", "US-1.AC-2"), "**Checkpoint:** one.", "",
    "## Story US-2 (P2)", "", ...task(3, "shared", "Receipt"), "**Checkpoint:** two.", "", "## Story US-3 (P3)", "", ...task(4, "shared", "Refund"), "**Checkpoint:** three.", ""].join("\n");
  const TAGGED = (name, lateTag) => ["# Tasks: " + name, "", "## Phase 1", "", ...task(1, "US1", "Charge"), ...task(2, "US1", "Decline", "US-1.AC-2"), "**Checkpoint:** one.", "",
    "## Phase 2", "", ...task(3, "US2", "Receipt"), "**Checkpoint:** two.", "", "## Phase 3", "", ...task(4, lateTag || "US3", "Refund"), "**Checkpoint:** three.", ""].join("\n");
  const TWO = (name) => ["# Tasks: " + name, "", "## Story US-1 (P1 — MVP)", "", ...task(1, "US1", "Charge"), ...task(2, "US1", "Decline", "US-1.AC-2"), "**Checkpoint:** done.", ""].join("\n");
  let seq = 0;
  const proj = (o = {}) => { const p = path.join(tmp, "proj-until-" + ++seq); S.initProject(p, ["core"], "en"); if (o.guard) setMeta(p, { approvalGuard: o.guard }); return p; };
  const feat = (p, name, tasks, o = {}) => {
    const r = S.createFeature(p, name, ["core"], "Invoices", undefined, "en");
    fill(r.dir, name);
    fs.writeFileSync(path.join(r.dir, "tasks.md"), tasks(name));
    S.approvePhase(p, r.slug, null, "t", { through: o.through || "tasks" });
    return r.slug;
  };
  const tick = (p, f, n) => S.completeTask(p, f, n, { command: RUN, exitCode: 0, summary: "ok" });
  const setMeta = (p, meta) => { const rf = path.join(p, ".specs", "roadmap.json"), rm = JSON.parse(fs.readFileSync(rf, "utf8")); rm.meta = { ...(rm.meta || {}), ...meta }; fs.writeFileSync(rf, JSON.stringify(rm, null, 2)); };
  const logOf = (p) => { try { return fs.readFileSync(path.join(p, ".specs", ".execution", "run.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return null; } };

  // ---- sessions and payloads -------------------------------------------------------------------------------------------------
  const sids = [];
  const session = () => { const sid = "ap-until-" + process.pid + "-" + ++seq; sids.push(sid); return sid; };
  const fileOf = (sid) => HU.sessionFlagFile("autopilot", sid);
  const noticeOf = (sid) => HU.sessionFlagFile("autopilot-end", sid);
  const grantIn = (sid) => { try { return JSON.parse(fs.readFileSync(fileOf(sid), "utf8")); } catch { return null; } };
  const onPrompt = (payload) => { try { return AP.onPrompt(payload); } catch (e) { return { threw: String(e && e.message) }; } };
  const stopPl = (p, sid, pid, message) => ({ session_id: sid, hook_event_name: "Stop", cwd: p, prompt_id: pid, stop_hook_active: false, last_assistant_message: message, background_tasks: [] });
  const stop = (p, payload) => { const r = hookIn(STOP_FILE, { input: js(payload), env, cwd: p }); try { return r.stdout ? JSON.parse(r.stdout) : null; } catch { return { raw: r.stdout }; } };
  const ctxOf = (a) => (a && a.hookSpecificOutput && a.hookSpecificOutput.additionalContext) || null;
  // the UserPromptSubmit hook in this process, the watchdog set for the one call (a run's texts then carry no watchdog sentence)
  const granted = (p, line) => {
    const sid = session(), pid = "p-" + sid, was = process.env.CLAUDE_CODE_RETRY_WATCHDOG;
    process.env.CLAUDE_CODE_RETRY_WATCHDOG = "1";
    try { return { sid, pid, out: onPrompt({ session_id: sid, hook_event_name: "UserPromptSubmit", cwd: p, prompt_id: pid, prompt: line }) }; }
    finally { if (was === undefined) delete process.env.CLAUDE_CODE_RETRY_WATCHDOG; else process.env.CLAUDE_CODE_RETRY_WATCHDOG = was; }
  };
  const refused = (why) => ({ systemMessage: A.refused(why, false), additionalContext: A.refused(why, true) });
  const MSG_WORK = "Task done in the tree; going on."; // a closing message the evidence gate reads as no claim
  const push = (feature, n, open) => A.push(feature, steps.implement({ task: n }), open, "");

  try {
    // ---- the grammar: until takes the NEXT word, whatever it is ---------------------------------------------------------------
    {
      const gl = (line) => (typeof AP.grantLine === "function" ? AP.grantLine(line) : null);
      const L = {
        story: gl("/executeTask billing --autopilot until US-3"),
        awayFirst: gl("/executeTask billing --autopilot away until us3"),
        awayAfter: gl("/dsx billing --autopilot until US-3 away"),
        run: gl("/executeTask --autopilot run until checkout"),
        bare: gl("/executeTask billing --autopilot until"),
        bareFlag: gl("/executeTask billing --autopilot until --subagents"),
        withAll: gl("/executeTask billing --autopilot all until US-3"),
        twice: gl("/executeTask billing --autopilot until US-1 until US-2"),
        later: gl("/executeTask billing --autopilot please until US-3"),
        extra: gl("/executeTask billing --autopilot until US-3 now"),
        modeWord: gl("/executeTask billing --autopilot until away"),
        namesake: gl("/executeTask until --autopilot"),
        question: gl("/executeTask billing — could --autopilot until US-3 work?"),
      };
      all("1.60 autopilot (grammar): `until` is a mode word right after --autopilot that takes the NEXT word as what to stop at (a story, or with run a roadmap feature) — any order among the modes; bare (nothing after it, or a --flag) is noted, beside all noted, twice noted; a word after the modes is unread; a feature named until is typed before the flag (got " +
        js(L).slice(0, 2400) + ")", {
        "until US-3": () => !!L.story && L.story.mode === "until" && L.story.until === "US-3" && L.story.feature === "billing" && !L.story.unread.length && !L.story.untilBare && !L.story.twice,
        "away before it": () => !!L.awayFirst && L.awayFirst.mode === "until" && L.awayFirst.until === "us3" && L.awayFirst.away === true && !L.awayFirst.unread.length,
        "away after its word": () => !!L.awayAfter && L.awayAfter.mode === "until" && L.awayAfter.until === "US-3" && L.awayAfter.away === true && !L.awayAfter.unread.length,
        "run until a feature": () => !!L.run && L.run.mode === "run" && L.run.until === "checkout" && L.run.feature === "" && !L.run.unread.length,
        "bare": () => !!L.bare && L.bare.untilBare === true && L.bare.until === null,
        "a flag after it is no word": () => !!L.bareFlag && L.bareFlag.untilBare === true && L.bareFlag.until === null && !L.bareFlag.unread.length,
        "beside all": () => !!L.withAll && L.withAll.all === true && L.withAll.until === "US-3",
        "twice": () => !!L.twice && L.twice.twice === "until" && L.twice.until === "US-1",
        "after another word: unread": () => !!L.later && L.later.mode === "section" && L.later.until === null && js(L.later.unread) === js(["please", "until", "US-3"]),
        "a word after its word: unread": () => !!L.extra && L.extra.until === "US-3" && js(L.extra.unread) === js(["now"]),
        "a mode word after it is its word": () => !!L.modeWord && L.modeWord.until === "away" && L.modeWord.away === false,
        "the feature until": () => !!L.namesake && L.namesake.feature === "until" && L.namesake.mode === "section" && L.namesake.until === null,
        "a question quoting it: unread": () => !!L.question && L.question.unread.length > 0,
      });
    }

    // ---- refusals through the hook: no grant written ---------------------------------------------------------------------------
    {
      const p = proj();
      feat(p, "billing", STORIES);
      const G = {};
      const lines = { bare: "/executeTask billing --autopilot until", bareFlag: "/executeTask billing --autopilot until --subagents",
        withAll: "/executeTask billing --autopilot all until US-2", twice: "/executeTask billing --autopilot until US-1 until US-2",
        notStory: "/executeTask billing --autopilot until receipts", noStory: "/executeTask billing --autopilot until US-7",
        runNamed: "/executeTask billing --autopilot run until billing", runUnknown: "/executeTask --autopilot run until nope",
        runControl: "/executeTask --autopilot run until x" + ESC + "[31mred", awayOff: "/executeTask billing --autopilot until US-2 away",
        // (mutation pass) M1: a story id followed by more is no story id; M16: a long word is named back cut to 40 code points
        notStoryTail: "/executeTask billing --autopilot until US-2x", runLong: "/executeTask --autopilot run until " + "y".repeat(60) };
      for (const [k, line] of Object.entries(lines)) { const g = granted(p, line); G[k] = { out: g.out, file: grantIn(g.sid) }; }
      // past: US-1's tasks ticked, the next task (4) lies after its checkpoint
      const p2 = proj(); feat(p2, "billing", STORIES); [1, 2, 3].forEach((n) => tick(p2, "billing", n));
      const gp = granted(p2, "/executeTask billing --autopilot until US-1");
      G.past = { out: gp.out, file: grantIn(gp.sid) };
      const Rr = S.msg("en").autopilotRun;
      all("1.60 autopilot (refusals): until with nothing to stop at, beside all, twice, a word that is no story id, a story the tasks hold no task of (its stories named), run until with a feature named or an unknown feature (the word named back without a control character), a story already behind the next task, away with the guard off — each refused, nothing written (got " +
        js(G).slice(0, 3000) + ")", {
        "bare": () => js(G.bare.out) === js(refused(R.untilBare())) && G.bare.file === null,
        "a flag after it": () => js(G.bareFlag.out) === js(refused(R.untilBare())) && G.bareFlag.file === null,
        "beside all": () => js(G.withAll.out) === js(refused(R.untilAll())) && G.withAll.file === null,
        "twice": () => js(G.twice.out) === js(refused(R.modeTwice("until"))) && G.twice.file === null,
        "no story id": () => js(G.notStory.out) === js(refused(R.untilNotStory("receipts"))) && G.notStory.file === null,
        "no task of it": () => js(G.noStory.out) === js(refused(R.untilNoStory("billing", "US-7", "US-1, US-2, US-12"))) && G.noStory.file === null,
        "run with a feature": () => js(G.runNamed.out) === js(refused(R.runNamed())) && G.runNamed.file === null,
        "run until an unknown feature": () => js(G.runUnknown.out) === js(refused(R.untilNoFeature("nope"))) && G.runUnknown.file === null,
        "named back without a control character": () => js(G.runControl.out) === js(refused(R.untilNoFeature("x [31mred"))) && !G.runControl.out.systemMessage.includes(ESC),
        "behind the next task": () => js(G.past.out) === js(refused(R.untilPast("billing", "US-1", steps.implement({ task: 4 })))) && G.past.file === null,
        "away, the guard off": () => js(G.awayOff.out) === js(refused(A.awayGuard())) && G.awayOff.file === null,
        "the texts exist": () => typeof Rr.untilBare === "function" && typeof Rr.onUntil === "function",
        "a story id with a tail (M1)": () => js(G.notStoryTail.out) === js(refused(R.untilNotStory("US-2x"))) && G.notStoryTail.file === null,
        "a long word cut (M16)": () => js(G.runLong.out) === js(refused(R.untilNoFeature("y".repeat(39) + "…"))) && G.runLong.file === null,
      });
      // (mutation pass, M20) the engine refuses an until with no word on its own — the hook's refusal is the first of two
      const eBare = call("autopilotGrant", p, { feature: "billing", mode: "until" });
      const eRunBare = call("autopilotGrant", p, { mode: "run", until: "" });
      all("1.60 autopilot (refusals, the engine's own): mode until with no word, and run with an empty until, refused with untilBare (got " + js({ eBare, eRunBare }).slice(0, 1200) + ")", {
        "until, no word": () => !!eBare && eBare.ok === false && eBare.message === A.refused(R.untilBare(), false),
        "run until nothing": () => !!eRunBare && eRunBare.ok === false && eRunBare.message === A.refused(R.untilBare(), false),
      });
    }

    // ---- the grant and its pushes: up to US-2 ----------------------------------------------------------------------------------
    {
      const p = proj();
      const f = feat(p, "billing", STORIES);
      const g = granted(p, "/executeTask billing --autopilot until us2");
      const file0 = grantIn(g.sid);
      const P = {};
      tick(p, f, 1); P.t1 = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.s1 = (grantIn(g.sid) || {}).section;
      tick(p, f, 2); tick(p, f, 3); P.t3 = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.s3 = (grantIn(g.sid) || {}).section;
      tick(p, f, 4); P.end = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.after = grantIn(g.sid);
      // US-1 never names US-12; US-12 covers every section up to its own
      const p2 = proj(); feat(p2, "billing", STORIES);
      const one = grantIn(granted(p2, "/executeTask billing --autopilot until US-1").sid);
      const twelve = grantIn(granted(p2, "/executeTask billing --autopilot until US-12").sid);
      // away with the guard on: granted, away recorded
      const p3 = proj({ guard: "ask" }); feat(p3, "billing", STORIES);
      const ga = granted(p3, "/executeTask billing --autopilot until US-2 away");
      all("1.60 autopilot (until a story): `--autopilot until us2` grants the tasks of every section up to US-2's (its id read as US-2), pushes as all — a checkpoint before the stop is named (its summary, then on) — and at US-2's checkpoint ends for the user, naming it and ringing; US-1 never names US-12; away with the guard on records away (got " +
        js({ out: g.out, file0, P, one, twelve, ga: ga.out }).slice(0, 3000) + ")", {
        "the grant": () => !!file0 && file0.mode === "until" && file0.until === "US-2" && js(file0.tasks) === "[1,2,3,4]" && file0.section === 0 && file0.best === 0 && !("run" in file0),
        "its texts": () => !!g.out && g.out.systemMessage === R.onUntil("billing", "US-2", "#1, #2, #3, #4", 4, false) && g.out.additionalContext === R.onUntilContext("billing", "US-2", "#1, #2, #3, #4", false),
        "inside a section: the plain push": () => ctxOf(P.t1) === push("billing", 2, "#2, #3, #4") && P.s1 === 0,
        "past US-1's checkpoint: named": () => ctxOf(P.t3) === R.checkpoint("US-1 works.") + " " + push("billing", 4, "#4") && P.s3 === 1,
        "at US-2's checkpoint: the end, ringing": () => js(P.end) === js(endOf(R.doneUntil("billing", "US-2", "US-2 works.", steps.implement({ task: 5 })))) && P.after === null,
        "US-1: not US-12's task": () => !!one && js(one.tasks) === "[1,2,3]" && one.until === "US-1",
        "US-12: every section up to its own": () => !!twelve && js(twelve.tasks) === "[1,2,3,4,5]",
        "away, the guard on": () => !!grantIn(ga.sid) && grantIn(ga.sid).away === true && ga.out.systemMessage === R.onUntil("billing", "US-2", "#1, #2, #3, #4", 4, true),
      });
    }

    // ---- a story by its heading alone, by its tags alone, and a tag far from its story ---------------------------------------------
    {
      const p = proj();
      feat(p, "headed", HEADED); feat(p, "tagged", TAGGED); feat(p, "late", (n) => TAGGED(n, "US1"));
      const H = grantIn(granted(p, "/executeTask headed --autopilot until US-2").sid);
      const T = grantIn(granted(p, "/executeTask tagged --autopilot until US-2").sid);
      const Lg = granted(p, "/executeTask late --autopilot until US-1"), L = grantIn(Lg.sid);
      const L2 = grantIn(granted(p, "/executeTask late --autopilot until US-2").sid);
      all("1.60 autopilot (a task of the story): a heading naming US-2 with every task [shared], or a [US2] tag under headings that name no story — either makes the task the story's; a [US1] tag after US-2's task is refused for US-1 (its stop would take US-2 too, review 1) and leaves US-2's stop alone (got " +
        js({ H, T, L, out: Lg.out, L2 }).slice(0, 1500) + ")", {
        "by its heading": () => !!H && js(H.tasks) === "[1,2,3]",
        "by its tags": () => !!T && js(T.tasks) === "[1,2,3]",
        "a tag far away: refused, US-2 named": () => L === null && js(Lg.out) === js(refused(R.untilMixed("late", "US-1", "US-2"))),
        "US-2 before it: its own stop": () => !!L2 && js(L2.tasks) === "[1,2,3]",
      });
    }

    // ---- review 1: the stop is the story's LAST task, never its section's end ---------------------------------------------------
    {
      // the shipped template's layout with a marker track (i18n tasks(): the track block right after US-1's checkpoint, no checkpoint
      // of its own, then Story US-2 in the same section) — checked against the template itself first, so the fixture stays its shape
      const tp = proj();
      const tr = S.createFeature(tp, "shape", ["core", "sec"], "Invoices", undefined, "en");
      const tb = S.taskBlocks(fs.readFileSync(path.join(tr.dir, "tasks.md"), "utf8"));
      const tag = (b) => String(b.story || "").toUpperCase();
      const lastUs1 = tb.map(tag).lastIndexOf("US1"), firstUs2 = tb.map(tag).indexOf("US2");
      const TEMPLATE = (name) => ["# Tasks: " + name, "", "## Phase: Setup", "", ...task(1, "shared", "Scaffold"), "", "## Story US-1 (P1 — MVP)", "", ...task(2, "US1", "Charge"),
        ...task(3, "US1", "Decline", "US-1.AC-2"), "**Checkpoint:** US-1 works.", "", "## Story US-1 — Hardening", "", ...task(4, "US1", "Threat model"), ...task(5, "US1", "Abuse test"), "",
        "## Story US-2 (P2)", "", ...task(6, "US2", "Receipt"), "**Checkpoint:** US-2 works.", "", "## Phase: Polish", "", ...task(7, "shared", "Docs"), ""].join("\n");
      // a heading that only MENTIONS US-1, after US-2's and US-3's tasks
      const MENTION = (name) => ["# Tasks: " + name, "", "## Story US-1 (P1 — MVP)", "", ...task(1, "US1", "Charge"), "**Checkpoint:** one.", "", "## Story US-2 (P2)", "", ...task(2, "US2", "Receipt"),
        "**Checkpoint:** two.", "", "## Story US-3 (P3)", "", ...task(3, "US3", "Refund", "US-1.AC-2"), "**Checkpoint:** three.", "", "## Phase: Polish (docs for US-1's flow)", "", ...task(4, "shared", "Docs"), ""].join("\n");
      const p = proj();
      feat(p, "tpl", TEMPLATE); feat(p, "mention", MENTION);
      const g = granted(p, "/executeTask tpl --autopilot until US-1"), file0 = grantIn(g.sid);
      const P = {};
      [1, 2, 3].forEach((n) => tick(p, "tpl", n)); P.cp = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK));
      [4, 5].forEach((n) => tick(p, "tpl", n)); P.end = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.after = grantIn(g.sid);
      const p2 = proj(); feat(p2, "tpl", TEMPLATE);
      const two = grantIn(granted(p2, "/executeTask tpl --autopilot until US-2").sid), plan = call("runPlan", p2, {});
      const mg = granted(p, "/executeTask mention --autopilot until US-1"), mPlan = call("runPlan", p, { until: "US-1", feature: "mention" });
      const mStops = call("runPlan", p, {});
      all("1.60 autopilot (review 1, the template's track block): `until US-1` covers US-1's tasks and its track block after its checkpoint — never US-2's task in that section — passes US-1's checkpoint (named), ends after its last task with no checkpoint named; until US-2 covers every task up to US-2's; run plan lists both stops; a heading that only mentions US-1 after US-2's and US-3's tasks is refused and left out of the stops (got " +
        js({ shape: tb.map((b) => [b.number, b.section, tag(b)]), file0, P, two, plan: plan && plan.queue, mg: mg.out, mPlan, mStops: mStops && mStops.queue }).slice(0, 4000) + ")", {
        "the template: a US-1 track task after US-1's checkpoint, sharing US-2's section": () => lastUs1 > 0 && firstUs2 > lastUs1 && tb[lastUs1].section === tb[firstUs2].section &&
          tb.some((b, i) => i < lastUs1 && tag(b) === "US1" && b.section < tb[lastUs1].section),
        "until US-1: its tasks alone": () => !!file0 && js(file0.tasks) === "[1,2,3,4,5]" && file0.until === "US-1",
        "its texts": () => !!g.out && g.out.systemMessage === R.onUntil("tpl", "US-1", "#1, #2, #3, #4, #5", 5, false),
        "US-1's checkpoint passed: named": () => ctxOf(P.cp) === R.checkpoint("US-1 works.") + " " + push("tpl", 4, "#4, #5"),
        "the end after task 5, no checkpoint named": () => js(P.end) === js(endOf(R.doneUntil("tpl", "US-1", "", steps.implement({ task: 6 })))) && P.after === null,
        "until US-2: up to its own": () => !!two && js(two.tasks) === "[1,2,3,4,5,6]",
        "run plan: both stops": () => !!plan && js(plan.queue[0].stops) === js([
          { story: "US-1", title: "Pay", open: 5, checkpoint: null }, { story: "US-2", title: "Story US-2 (P2)", open: 6, checkpoint: "US-2 works." }]),
        "a mention: refused": () => js(mg.out) === js(refused(R.untilMixed("mention", "US-1", "US-2, US-3"))) && grantIn(mg.sid) === null,
        "a mention: run plan refuses too": () => !!mPlan && mPlan.ok === false && mPlan.code === "until-mixed" && mPlan.error === R.untilMixed("mention", "US-1", "US-2, US-3"),
        "a mention: not among the stops": () => !!mStops && js(mStops.queue.find((q) => q.feature === "mention").stops.map((s) => s.story)) === js(["US-2", "US-3"]),
      });
      // (mutation pass 2) a stop mid-section — US-1's last task, then US-2's under the same heading, one checkpoint after both:
      // the end and the plan name NO checkpoint (the block carries its heading group's, which closes US-2); the story's last task as
      // the next step still grants; a heading naming US-1 AND US-2 as US-1's last task is US-1's own (granted, US-2's own task after
      // it untouched — review 3); a story sharing US-1's first heading with its own tasks inside the span is later (refused, review 3);
      // a task number of the span written again after it is refused (the grant keys by number — review 3);
      // a stop whose every task is ticked and one left to verify counts that task open, in the plan as in the grant
      const MID = (name) => ["# Tasks: " + name, "", "## Phase 1", "", ...task(1, "US1", "Charge"), ...task(2, "US1", "Decline", "US-1.AC-2"), ...task(3, "US2", "Receipt"),
        "**Checkpoint:** one and two.", "", "## Phase 2", "", ...task(4, "US3", "Refund"), "**Checkpoint:** three.", ""].join("\n");
      const BOTH = (name) => ["# Tasks: " + name, "", "## Story US-1 (P1 — MVP)", "", ...task(1, "shared", "Charge"), "", "## Story US-1 and US-2 (shared)", "",
        ...task(2, "shared", "Decline", "US-1.AC-2"), "**Checkpoint:** one.", "", "## Story US-2 (P2)", "", ...task(3, "shared", "Receipt"), "**Checkpoint:** two.", ""].join("\n");
      const TIE = (name) => ["# Tasks: " + name, "", "## Phase: Setup (US-1, US-2)", "", ...task(1, "shared", "Scaffold"), "**Checkpoint:** setup.", "", "## Story US-1 (P1)", "",
        ...task(2, "US1", "Charge", "US-1.AC-2"), "**Checkpoint:** one.", "", "## Story US-2 (P2)", "", ...task(3, "US2", "Receipt"), ...task(4, "US2", "Email"), "**Checkpoint:** two.", "",
        "## Phase: Polish", "", ...task(5, "US1", "US-1 docs"), "**Checkpoint:** polish.", ""].join("\n");
      const DUP = (name) => ["# Tasks: " + name, "", "## Story US-1 (P1)", "", ...task(1, "US1", "Charge"), ...task(2, "US1", "Decline", "US-1.AC-2"), "**Checkpoint:** one.", "",
        "## Story US-2 (P2)", "", ...task(3, "US2", "Receipt"), ...task(2, "US2", "Email it"), "**Checkpoint:** two.", ""].join("\n");
      // a [US3] task under US-1's heading is US-3's alone — its tag decides (review 3's fuzz): before US-1's last task, it refuses US-1
      const TAGHEAD = (name) => ["# Tasks: " + name, "", "## Story US-1 (P1)", "", ...task(1, "US1", "Charge"), ...task(2, "US3", "Refund hook", "US-1.AC-2"), ...task(3, "US1", "Decline"),
        "**Checkpoint:** one.", "", "## Story US-3 (P3)", "", ...task(4, "US3", "Refund"), "**Checkpoint:** three.", ""].join("\n");
      const pm = proj();
      feat(pm, "mid", MID); feat(pm, "both", BOTH); feat(pm, "verify", TWO); feat(pm, "tie", TIE); feat(pm, "dup", DUP); feat(pm, "taghead", TAGHEAD);
      const midPlan = call("runPlan", pm, {});
      const gm = granted(pm, "/executeTask mid --autopilot until US-1"), mid0 = grantIn(gm.sid);
      [1, 2].forEach((n) => tick(pm, "mid", n)); const midEnd = stop(pm, stopPl(pm, gm.sid, gm.pid, MSG_WORK));
      const pm2 = proj(); feat(pm2, "mid", MID); tick(pm2, "mid", 1);
      const atLast = grantIn(granted(pm2, "/executeTask mid --autopilot until US-1").sid);
      const gb = granted(pm, "/executeTask both --autopilot until US-1");
      const gt = granted(pm, "/executeTask tie --autopilot until US-1"), gd = granted(pm, "/executeTask dup --autopilot until US-1");
      const gh = granted(pm, "/executeTask taghead --autopilot until US-1");
      const tdPlan = call("runPlan", pm, {});
      [1, 2].forEach((n) => tick(pm, "verify", n));
      const sf = path.join(pm, ".specs", "verify", ".state.json"), st = JSON.parse(fs.readFileSync(sf, "utf8"));
      delete st.evidence["2"]; fs.writeFileSync(sf, js(st, null, 2));
      const vPlan = call("runPlan", pm, { until: "US-1", feature: "verify" }), vg = granted(pm, "/executeTask verify --autopilot until US-1");
      const vStops = call("runPlan", pm, {});
      const stopsOf = (r, f) => (r && r.queue.find((q) => q.feature === f) || { stops: [] }).stops.map((s) => s.story + ":" + s.open);
      all("1.60 autopilot (mutation pass 2): a stop mid-section names no checkpoint (the end, the plan); the story's last task as the next step grants; a heading naming two stories at US-1's last task is US-1's own; a story sharing US-1's first heading is later; a number written again after the stop refuses it; one task left to verify counts open in the plan, its stops and the grant (got " +
        js({ midPlan: midPlan && midPlan.queue, mid0, midEnd, atLast, gb: gb.out, gt: gt.out, gd: gd.out, tie: stopsOf(tdPlan, "tie"), dup: stopsOf(tdPlan, "dup"), vPlan: vPlan && vPlan.until, vStops: stopsOf(vStops, "verify"), vg: vg.out && vg.out.systemMessage }).slice(0, 3500) + ")", {
        "mid-section: US-1's tasks alone": () => !!mid0 && js(mid0.tasks) === "[1,2]",
        "mid-section: the end names no checkpoint": () => js(midEnd) === js(endOf(R.doneUntil("mid", "US-1", "", steps.implement({ task: 3 })))),
        "mid-section: the plan names none for US-1": () => !!midPlan && js(midPlan.queue.find((q) => q.feature === "mid").stops.map((s) => [s.story, s.checkpoint])) ===
          js([["US-1", null], ["US-2", "one and two."], ["US-3", "three."]]),
        "the last task next: granted": () => !!atLast && js(atLast.tasks) === "[1,2]" && atLast.until === "US-1",
        "two stories in one heading at the stop: US-1's own": () => !!grantIn(gb.sid) && js(grantIn(gb.sid).tasks) === "[1,2]",
        "a story sharing US-1's first heading: refused": () => js(gt.out) === js(refused(R.untilMixed("tie", "US-1", "US-2"))) && grantIn(gt.sid) === null,
        "a number written again after the stop: refused": () => js(gd.out) === js(refused(R.untilDuplicate("dup", "US-1", "#2"))) && grantIn(gd.sid) === null,
        "a tag under another story's heading: its tag decides": () => js(gh.out) === js(refused(R.untilMixed("taghead", "US-1", "US-3"))) && grantIn(gh.sid) === null,
        "neither among the stops": () => !stopsOf(tdPlan, "tie").some((s) => s.startsWith("US-1:")) && !stopsOf(tdPlan, "dup").some((s) => s.startsWith("US-1:")),
        "one to verify: open in the plan as in the grant": () => !!vPlan && vPlan.ok === true && vPlan.until.open === 1 && js(stopsOf(vStops, "verify")) === js(["US-1:1"]) &&
          !!vg.out && vg.out.systemMessage === R.onUntil("verify", "US-1", "#2", 1, false),
      });
      // review 1 MEDIUM 2: a feature whose story is BEHIND its next task is no candidate — the one that has it ahead is picked
      const p3 = proj();
      feat(p3, "alpha", STORIES); feat(p3, "beta", STORIES);
      [1, 2, 3].forEach((n) => tick(p3, "alpha", n));
      const picked = call("runPlan", p3, { until: "US-1" }), empty = call("runPlan", p3, { until: " " });
      all("1.60 run plan (review 1): --until US-1 with alpha past US-1 and beta before it picks beta (no ambiguity); an empty word names nothing (got " + js({ picked, empty }).slice(0, 1500) + ")", {
        "beta picked": () => !!picked && picked.ok === true && picked.until.feature === "beta" && picked.line === "/executeTask beta --autopilot until US-1",
        "empty: refused": () => !!empty && empty.ok === false && empty.code === "until-not-story" && empty.error === R.untilBare(),
      });
    }

    // ---- run until a roadmap feature -------------------------------------------------------------------------------------------
    {
      const p = proj();
      feat(p, "alpha", TWO); feat(p, "beta", TWO); feat(p, "gamma", TWO);
      const g = granted(p, "/executeTask --autopilot run until beta");
      const file0 = grantIn(g.sid), log0 = logOf(p);
      const label = steps.implement({ task: 1 });
      const P = {};
      [1, 2].forEach((n) => tick(p, "alpha", n)); P.toBeta = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.fileB = grantIn(g.sid);
      [1, 2].forEach((n) => tick(p, "beta", n)); P.end = stop(p, stopPl(p, g.sid, g.pid, MSG_WORK)); P.after = grantIn(g.sid);
      const report = call("runReport", p);
      // the stop itself not runnable now: the run takes the ones before it, and names it among those not taken
      const p2 = proj();
      feat(p2, "alpha", TWO); feat(p2, "beta", TWO, { through: "requirements" }); feat(p2, "gamma", TWO);
      const g2 = granted(p2, "/executeTask --autopilot run until beta");
      const file2 = grantIn(g2.sid);
      [1, 2].forEach((n) => tick(p2, "alpha", n)); const end2 = stop(p2, stopPl(p2, g2.sid, g2.pid, MSG_WORK));
      all("1.60 autopilot (run until a feature): `--autopilot run until beta` takes the runnable features at or before beta in roadmap order (gamma after it is not taken), records the stop in the grant's run and the record's start line, says it to the user and the model, and ends after beta with its own words; a stop not runnable now leaves the ones before it (got " +
        js({ out: g.out, file0, log0, P, report, file2, out2: g2.out, end2 }).slice(0, 3200) + ")", {
        "the grant": () => !!file0 && file0.mode === "run" && js(file0.run.queue) === js(["alpha", "beta"]) && file0.run.until === "beta" && file0.feature === "alpha",
        "its texts": () => !!g.out && g.out.systemMessage === R.onRun(2, "alpha, beta", "", false, true) + R.runUntilPart("beta", true) &&
          g.out.additionalContext === R.onRunContext("alpha, beta", "alpha", label, false, false) + R.runUntilContext("beta", true),
        "the record's start": () => !!log0 && log0.length === 1 && log0[0].ev === "start" && log0[0].until === "beta" && js(log0[0].queue) === js(["alpha", "beta"]),
        "on to beta": () => !!P.fileB && P.fileB.feature === "beta" && P.fileB.run.i === 1 && P.fileB.run.until === "beta" && !!ctxOf(P.toBeta),
        "the end after beta": () => js(P.end) === js(endOf(R.endDoneUntil("beta", true) + R.endTicked("alpha, beta") + R.reportHint())) && P.after === null,
        "the report": () => !!report && report.until === "beta" && js(report.queue) === js(["alpha", "beta"]) && report.end === "done",
        "the stop not runnable now": () => !!file2 && js(file2.run.queue) === js(["alpha"]) && !!g2.out && g2.out.systemMessage.includes("beta ("),
        // review 1 MEDIUM 3: a stop the run never took is said so — the grant and the end never say "stops after" it
        "not taken: the grant says so": () => !!g2.out && g2.out.systemMessage.endsWith(R.runUntilPart("beta", false)) && g2.out.additionalContext.endsWith(R.runUntilContext("beta", false)) &&
          R.runUntilPart("beta", false) !== R.runUntilPart("beta", true),
        "not taken: the end says so": () => js(end2) === js(endOf(R.endDoneUntil("beta", false) + R.endTicked("alpha") + R.reportHint())) && R.endDoneUntil("beta", false) !== R.endDoneUntil("beta", true),
      });
      // (mutation pass, M9) a feature AFTER the stop that is not runnable is not listed as skipped either: the plan ends at the stop
      const p3 = proj();
      feat(p3, "alpha", TWO); feat(p3, "beta", TWO); feat(p3, "gamma", TWO, { through: "requirements" });
      const whole = call("runPlan", p3, {}), upTo = call("runPlan", p3, { until: "beta" });
      const g3 = granted(p3, "/executeTask --autopilot run until beta");
      all("1.60 autopilot (run until a feature, M9): a feature after the stop that is not runnable is neither taken nor named among those skipped — the plan, its grant's texts (got " +
        js({ whole: whole && whole.skipped, upTo: upTo && upTo.skipped, out: g3.out }).slice(0, 1500) + ")", {
        "the whole plan skips gamma": () => !!whole && js(whole.skipped.map((s) => s.feature)) === js(["gamma"]),
        "up to beta: no skip": () => !!upTo && upTo.ok === true && js(upTo.skipped) === "[]" && js(upTo.queue.map((q) => q.feature)) === js(["alpha", "beta"]),
        "the grant names no gamma": () => !!g3.out && !g3.out.systemMessage.includes("gamma") && !g3.out.additionalContext.includes("gamma"),
      });
    }

    // ---- run plan: the stops, --until, and the line that grants ----------------------------------------------------------------
    {
      const p = proj();
      feat(p, "billing", STORIES);
      const plan0 = call("runPlan", p, {});
      [1, 2, 3].forEach((n) => tick(p, "billing", n));
      const plan1 = call("runPlan", p, {});
      const story = call("runPlan", p, { until: "us12" });
      const gs = story && story.line ? granted(p, story.line) : null;
      const two = proj();
      feat(two, "alpha", TWO); feat(two, "beta", TWO); feat(two, "us-1", TWO);
      const U = {
        feature: call("runPlan", two, { until: "beta" }),
        ambiguous: call("runPlan", two, { until: "US-1" }),
        named: call("runPlan", two, { until: "US-1", feature: "beta" }),
        noQueued: call("runPlan", two, { until: "US-9" }),
        noStory: call("runPlan", two, { until: "US-9", feature: "alpha" }),
        notStory: call("runPlan", two, { until: "receipts", feature: "alpha" }),
        noFeature: call("runPlan", two, { until: "nope" }),
        aFeatureNamedLikeAStory: call("runPlan", two, { until: "us-1" }),
        unknownFeature: call("runPlan", two, { until: "US-1", feature: "zeta" }),
      };
      const gf = U.feature && U.feature.line ? granted(two, U.feature.line) : null;
      all("1.60 run plan (stops and --until): each queued feature lists its stories still ahead (title, open tasks up to its checkpoint, the checkpoint) — a story behind the next task drops out; --until a story gives its plan and the line, and that line grants the same tasks; --until a roadmap feature cuts the queue; a story several features have, none has, a word that is no story id, an unknown feature — each refused with its code (got " +
        js({ plan0: plan0 && plan0.queue, plan1: plan1 && plan1.queue, story, gs: gs && grantIn(gs.sid), U }).slice(0, 4000) + ")", {
        "the stops": () => !!plan0 && js(plan0.queue[0].stops) === js([
          { story: "US-1", title: "Pay", open: 3, checkpoint: "US-1 works." },
          { story: "US-2", title: "Story US-2 (P2): Receipts", open: 4, checkpoint: "US-2 works." },
          { story: "US-12", title: "Story US-12 (P3): Refunds", open: 5, checkpoint: "US-12 works." }]),
        "a story behind: gone": () => !!plan1 && js(plan1.queue[0].stops.map((s) => [s.story, s.open])) === js([["US-2", 1], ["US-12", 2]]),
        "until a story": () => !!story && story.ok === true && js(story.until) === js({ kind: "story", feature: "billing", story: "US-12", open: 2, checkpoint: "US-12 works." }) &&
          story.line === "/executeTask billing --autopilot until US-12",
        "its line grants": () => !!gs && !!grantIn(gs.sid) && js(grantIn(gs.sid).tasks) === "[1,2,3,4,5]" && grantIn(gs.sid).until === "US-12",
        "until a feature": () => !!U.feature && U.feature.ok === true && js(U.feature.until) === js({ kind: "feature", feature: "beta", queue: ["alpha", "beta"], taken: true }) &&
          js(U.feature.queue.map((q) => q.feature)) === js(["alpha", "beta"]) && U.feature.line === "/executeTask --autopilot run until beta",
        "its line grants the same queue": () => !!gf && !!grantIn(gf.sid) && js(grantIn(gf.sid).run.queue) === js(["alpha", "beta"]),
        "a story several have": () => !!U.ambiguous && U.ambiguous.ok === false && U.ambiguous.code === "until-ambiguous",
        "the feature named": () => !!U.named && U.named.ok === true && U.named.until.feature === "beta" && U.named.line === "/executeTask beta --autopilot until US-1",
        "none has it": () => !!U.noQueued && U.noQueued.code === "until-no-story" && U.noQueued.error === R.untilNoQueued("US-9"),
        "the feature has no task of it": () => !!U.noStory && U.noStory.code === "until-no-story" && U.noStory.error === R.untilNoStory("alpha", "US-9", "US-1"),
        "no story id": () => !!U.notStory && U.notStory.code === "until-not-story",
        "no such feature": () => !!U.noFeature && U.noFeature.code === "until-no-feature" && U.noFeature.error === R.untilNoFeature("nope"),
        "a roadmap feature named like a story: the feature": () => !!U.aFeatureNamedLikeAStory && U.aFeatureNamedLikeAStory.ok === true && U.aFeatureNamedLikeAStory.until.kind === "feature",
        "an unknown feature named": () => !!U.unknownFeature && U.unknownFeature.ok === false && U.unknownFeature.code === "no-feature",
      });
    }

    // ---- the grant file: until belongs to mode until alone ---------------------------------------------------------------------
    {
      const p = proj();
      feat(p, "billing", STORIES);
      const g = granted(p, "/executeTask billing --autopilot until US-2");
      const base = grantIn(g.sid);
      const read = (over) => { fs.writeFileSync(fileOf(g.sid), js({ ...base, ...over })); const r = AP.grantOf(stopPl(p, g.sid, g.pid, "")); return r ? r.mode + ":" + (r.until || "") : null; };
      const V = { asIs: read({}), noUntil: read({ until: undefined }), empty: read({ until: "" }), number: read({ until: 2 }), allWithIt: read({ mode: "all" }), sectionWithIt: read({ mode: undefined }) };
      all("1.60 autopilot (the grant file): a grant of mode until holds the story it stops at, a non-empty string; until on any other mode, or missing / empty / not a string on until, is no grant (got " + js(V) + ")", {
        "as written": () => V.asIs === "until:US-2",
        "until missing": () => V.noUntil === null,
        "until empty": () => V.empty === null,
        "until not a string": () => V.number === null,
        "on mode all": () => V.allWithIt === null,
        "on a section grant": () => V.sectionWithIt === null,
      });
    }
  } finally {
    for (const sid of sids) for (const f of [fileOf(sid), noticeOf(sid)]) for (const x of [f, f + "." + process.pid + ".tmp"]) { try { fs.rmSync(x, { recursive: true, force: true }); } catch { /* gone */ } }
  }
};
