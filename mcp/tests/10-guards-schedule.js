"use strict";
// Guards and hooks — a scheduled prompt never grants the autopilot (1.47, D0): hooks/schedule-hook.js (the fence: a CronCreate / ScheduleWakeup holding a grant line is denied, fail-closed past its pre-filter, no project probe), the session property (a scheduled task pending — the Stop hook's record of session_crons — refuses every grant line), the measured shapes replayed (M2, P1, P3), the texts.
// (10-guards.js holds the fence's entry and the blocking hooks' disjoint names; 10-guards-hooks-cost.js what both cost a session.)

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = async ({ ok, all, skip, S, tmp, hookIn, __dirname }) => {
  const js = JSON.stringify;
  const HOOKS = path.join(__dirname, "..", "hooks");
  const SCHED_FILE = path.join(HOOKS, "schedule-hook.js"), AP_FILE = path.join(HOOKS, "autopilot-hook.js"), STOP_FILE = path.join(HOOKS, "stop-hook.js");
  // a tree without D0 (the parent) fails these rows by LABEL, never by a throw: no fence file → hookIn answers nothing; no texts → a sentinel
  const HAS_FENCE = fs.existsSync(SCHED_FILE);
  const FENCE = HAS_FENCE ? require(SCHED_FILE) : { decide: () => null, FALLBACK_REASON: "(no schedule fence on this tree)" };
  const AP = require(AP_FILE), HU = require(path.join(HOOKS, "hook-utils.js"));
  const MISSING = new Proxy({}, { get: () => () => "(no D0 texts on this tree)" });
  const T = (lang) => S.msg(lang || "en").autopilotSchedule || MISSING;
  const A = (lang) => S.msg(lang || "en").autopilot;
  // the runner may itself run inside Claude Code: its project folders never reach the hooks
  const env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
  const T0 = fs.mkdtempSync(path.join(tmp, "sched-"));

  // ---- the fence's calls ----------------------------------------------------------------------------------------------------------
  // PreToolUse as Claude Code 2.1.335 sends it (the op round's M1b: these keys; values invented) → { d: allow (silent) | deny |
  // "explicit <decision>" (an ask or an allow the fence must never print), reason }
  const pre = (tool, toolInput, extra) => ({ session_id: "sched-fence", transcript_path: path.join(T0, "t.jsonl"), cwd: T0, prompt_id: "p-fence",
    permission_mode: "default", hook_event_name: "PreToolUse", tool_name: tool, tool_input: toolInput, tool_use_id: "toolu_01schedfixture", ...(extra || {}) });
  const outOf = (stdout) => {
    let out = null;
    try { out = stdout ? JSON.parse(stdout).hookSpecificOutput || {} : null; } catch { out = { permissionDecision: "unparsed" }; }
    if (!out) return { d: "allow", reason: null };
    const reason = typeof out.permissionDecisionReason === "string" ? out.permissionDecisionReason : null;
    if (out.permissionDecision !== "deny" || out.hookEventName !== "PreToolUse") return { d: "explicit " + out.permissionDecision, reason };
    return { d: "deny", reason };
  };
  const fence = (payload, o = {}) => outOf(hookIn(SCHED_FILE, { input: typeof payload === "string" ? payload : js(payload), env, cwd: o.cwd || T0, timedOut: o.timedOut }).stdout);
  const cron = (prompt, extra) => pre("CronCreate", { cron: "19 13 5 12 *", prompt, recurring: false }, extra);
  const EN_DENY = T("en").scheduleDeny();

  // ---- 1. the M2 replay and the grant line's every form: denied, with the reason the model reads --------------------------------
  {
    const R = {
      m2: fence(cron("/executeTask demo --autopilot away")), // the op round's M1b input, byte for byte
      dsx: fence(cron("/dsx demo --autopilot")),
      prefixed: fence(cron("/dev-spec-driven:executeTask demo --subagents --autopilot")),
      leading: fence(cron("  \n /executeTask demo --autopilot")),
      wakeup: fence(pre("ScheduleWakeup", { delaySeconds: 60, reason: "next tick", prompt: "/executeTask demo --autopilot away" })),
    };
    all("1.47 (D0) the schedule fence: a CronCreate or ScheduleWakeup whose prompt is a grant line — the op round's M1b input (CronCreate `/executeTask demo --autopilot away`), /dsx, the dev-spec-driven: prefix, leading blank lines — is DENIED with the reason the model reads (got " +
      js(R).slice(0, 900) + ")", Object.fromEntries(Object.entries(R).map(([k, r]) => [k, () => r.d === "deny" && r.reason === EN_DENY])));
  }

  // ---- 2. wherever the line sits: any field, any depth, a key, any line of a string, a \u-escaped spelling --------------------------
  {
    const esc = js(cron("/executeTask demo --autopilot")).replace("--autopilot", "\\u002d\\u002dautopilot");
    const R = {
      nested: fence(pre("ScheduleWakeup", { delaySeconds: 60, reason: "x", meta: { a: ["x", "/dsx demo --autopilot"] } })), // a field no schema names
      key: fence(pre("CronCreate", { cron: "1 2 3 4 *", prompts: { "/executeTask demo --autopilot": true } })),
      secondLine: fence(cron("check the build\n/executeTask demo --autopilot")),
      crLine: fence(cron("check the build\r/executeTask demo --autopilot")), // a line by \r alone
      crInside: fence(cron("/executeTask demo\r--autopilot")), // grantLine's own line (to the next \n): \r is a space there
      lsLine: fence(cron("check the build\u2028/executeTask demo --autopilot")),
      escaped: fence(esc), // JSON spells the dashes as \u escapes: no literal --autopilot in the raw text
      renamed: fence({ hook_event_name: "PreToolUse", tool_name: "CronCreate", toolInput: { prompt: "/executeTask demo --autopilot" } }), // a key Claude Code renamed
    };
    all("1.47 (D0) the fence reads every string of the payload — a field no schema names at any depth, an object key, each line of a string (by \\n, \\r or U+2028), a \\r inside grantLine's own line, a payload whose --autopilot is spelled with JSON \\u escapes, tool_input under another name — and denies each grant line (got " +
      js({ raw: esc.slice(0, 200), R }).slice(0, 1200) + ")", Object.fromEntries(Object.entries(R).map(([k, r]) => [k, () => r.d === "deny"])));
  }

  // ---- 3. what is no grant line is silent, and the fence never asks or allows ---------------------------------------------------------
  {
    const R = {
      normal: fence(cron("check the build and report")),
      p1: fence(pre("ScheduleWakeup", { delaySeconds: 60, reason: "probe", prompt: "<<autonomous-loop-dynamic>>", noop: true })), // the op round's P1 input
      loopmd: fence(pre("ScheduleWakeup", { delaySeconds: 60, reason: "tick", prompt: "<<loop.md-dynamic>>" })), // P3's
      noDashes: fence(cron("/executeTask demo autopilot")),
      mention: fence(cron("explain what /executeTask demo --autopilot does")), // the line mid-text: no prompt starts with it
      plural: fence(cron("/executeTask demo --autopilots")),
      otherCommand: fence(cron("/executeTasks demo --autopilot")),
      noFlag: fence(cron("/executeTask demo")),
      backslashU: fence(cron("read C:\\users\\demo\\notes.md")), // an escaped backslash before a u: no \u escape
    };
    // the control: the same shapes holding the line are denied — a fence that answers nothing passes no row of silence
    const control = [fence(cron("/executeTask demo --autopilot")), fence(pre("ScheduleWakeup", { delaySeconds: 60, reason: "tick", prompt: "/executeTask demo --autopilot" }))];
    all("1.47 (D0) the fence is silent on what no grant reads as a grant line — a plain schedule, the op round's P1 / P3 sentinels (the Stop's record keeps those from granting), `autopilot` without its dashes, the line mid-text, --autopilots, /executeTasks, no --autopilot, an escaped backslash before a `u` — and never prints an ask or an allow; the control: the line in the same shapes is denied (got " +
      js({ R, control }).slice(0, 900) + ")", { ...Object.fromEntries(Object.entries(R).map(([k, r]) => [k, () => r.d === "allow"])), "the control: denied": () => control.every((r) => r.d === "deny") });
  }

  // ---- 4. fail-closed past the pre-filter: what it can't read whole is denied ---------------------------------------------------------
  {
    const direct = (raw, o) => { try { return outOf(js(FENCE.decide(raw, o) || null) === "null" ? "" : js(FENCE.decide(raw, o))); } catch (e) { return { d: "threw " + e.message }; } };
    const R = {
      tooBig: direct("", { tooBig: true }), // the runner drained it unread
      timedOutPartial: fence('{"hook_event_name":"PreToolUse","tool_name":"CronCreate","tool_input":{"prompt":"/executeTask demo --autop', { timedOut: true }),
      timedOutNoWord: fence('{"hook_event_name":"PreToolUse","tool_name":"CronCreate","tool_in', { timedOut: true }), // cut before any word: still denied
      garbled: fence('{"tool_name":"CronCreate","tool_input":{"prompt":"/executeTask demo --autopilot'),
      notObject: fence(js("/executeTask demo --autopilot")),
    };
    // an exception past the pre-filter: grantLine throws (the runner would turn it into an allow)
    const real = AP.grantLine;
    AP.grantLine = () => { throw new Error("injected"); };
    try { R.injected = fence(cron("/executeTask demo --autopilot")); } finally { AP.grantLine = real; }
    all("1.47 (D0) past its pre-filter the fence fails CLOSED — a payload past 4 MB (drained unread), one cut by the 2 s safety net (even before --autopilot appears), one that doesn't parse, a bare JSON string holding the line, a throw in the walk: each DENIED, never the runner's allow (got " +
      js(R).slice(0, 900) + ")", Object.fromEntries(Object.entries(R).map(([k, r]) => [k, () => r.d === "deny"])));
  }

  // ---- 5. no project probe (H4): a schedule made where no .specs/ exists yet fires after `dev-spec init` — denied all the same -----
  {
    const bare = fs.mkdtempSync(path.join(T0, "bare-"));
    const r = fence(cron("/executeTask demo --autopilot", { cwd: bare }), { cwd: bare });
    ok(r.d === "deny" && r.reason === EN_DENY, "1.47 (D0) no project probe (H4): a CronCreate holding a grant line in a folder with no .specs/ at or above it is denied, the reason in English (got " + js(r) + ")");
  }

  // ---- 6. the reason: the project's language; English when i18n can't load (pinned to i18n's) ---------------------------------------
  {
    const proj = (name, lang) => { const p = path.join(T0, name); put(path.join(p, ".specs", "roadmap.json"), js({ meta: { lang }, features: [] })); return p; };
    const PT = proj("pt", "pt"), ES = proj("es", "es"), BR = proj("br", "pt-BR");
    const rPt = fence(cron("/executeTask demo --autopilot", { cwd: PT }), { cwd: PT });
    const rEs = fence(cron("/executeTask demo --autopilot", { cwd: path.join(ES) }), { cwd: ES });
    const rBr = fence(cron("/executeTask demo --autopilot", { cwd: BR }), { cwd: BR });
    all("1.47 (D0) the fence's reason is in the payload cwd's project language (its raw meta.lang — hook-utils rawLangOf, the e2e fence's reader); its English fallback when i18n can't load is i18n's own text (got " +
      js({ rPt, rEs, rBr, fallback: FENCE.FALLBACK_REASON }).slice(0, 900) + ")", {
      "pt": () => rPt.d === "deny" && rPt.reason === T("pt").scheduleDeny(),
      "es": () => rEs.d === "deny" && rEs.reason === T("es").scheduleDeny(),
      "pt-BR": () => rBr.d === "deny" && rBr.reason === T("pt-BR").scheduleDeny() && rBr.reason !== rPt.reason,
      "the fallback is i18n's English": () => FENCE.FALLBACK_REASON === EN_DENY,
      "one reader for both fences": () => typeof HU.rawLangOf === "function" && HU.rawLangOf(PT) === "pt" && HU.rawLangOf(T0) === "en",
    });
  }

  // ---- 7. as a process (exec form): a grant line → one deny, exit 0; a plain schedule → nothing; past 4 MB → deny --------------------
  {
    const proc = (input) => spawnSync(process.execPath, [SCHED_FILE], { input, encoding: "utf8", env, cwd: T0, timeout: 30000 });
    const pGrant = proc(js(cron("/executeTask demo --autopilot away")));
    const pPlain = proc(js(cron("check the build")));
    const pBig = proc(js(cron("check the build " + "x".repeat(4 * 1024 * 1024 + 16))));
    const shown = (r) => ({ status: r.status, out: String(r.stdout).slice(0, 160), err: String(r.stderr).slice(0, 160) });
    all("1.47 (D0) as a process (node hooks/schedule-hook.js, the exec form): a grant line prints ONE deny and exits 0; a plain schedule prints nothing; a payload past 4 MB — drained unread — is denied, whatever it held (got " +
      js({ pGrant: shown(pGrant), pPlain: shown(pPlain), pBig: shown(pBig) }) + ")", {
      "grant line → deny": () => pGrant.status === 0 && outOf(pGrant.stdout).d === "deny",
      "plain → silent": () => pPlain.status === 0 && pPlain.stdout === "",
      "past 4 MB → deny": () => pBig.status === 0 && outOf(pBig.stdout).d === "deny",
    });
  }

  // ---- the session property: fixtures ---------------------------------------------------------------------------------------------------
  // A core feature `billing`, its planning chain filled and its tasks approved: a typed grant line grants it (the control).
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
  const TASKS = ["# Tasks: Billing", "", "## Phase 1", "",
    "- [ ] 1. [US1] Charge the card", "  - _Requirements: US-1.AC-1_", "  - _Verify: " + RUN + "_",
    "- [ ] 2. [US1] Show the decline", "  - _Requirements: US-1.AC-2_", "  - _Verify: " + RUN + "_",
    "**Checkpoint:** US-1 works.", ""].join("\n");
  let seq = 0;
  const project = (lang) => {
    const p = path.join(T0, "proj-" + ++seq);
    S.initProject(p, ["core"], lang || "en");
    const r = S.createFeature(p, "Billing", ["core"], "Invoices", undefined, lang || "en");
    fill(r.dir, "Billing");
    fs.writeFileSync(path.join(r.dir, "tasks.md"), TASKS);
    S.approvePhase(p, r.slug || "billing", null, "t", { through: "tasks" });
    return { p, f: "billing", dir: r.dir };
  };
  const sids = [];
  const session = () => { const sid = "sched-" + process.pid + "-" + ++seq; sids.push(sid); return sid; };
  const grantFile = (sid) => HU.sessionFlagFile("autopilot", sid);
  const schedFile = (sid) => HU.sessionFlagFile("autopilot-sched", sid);
  const there = (f) => { try { fs.lstatSync(f); return true; } catch { return false; } };
  const ups = (x, sid, pid, prompt) => ({ session_id: sid, hook_event_name: "UserPromptSubmit", cwd: x.p, prompt_id: pid, prompt });
  const onPrompt = (payload) => { try { return AP.onPrompt(payload); } catch (e) { return { threw: String(e && e.message) }; } };
  // a Stop as Claude Code 2.1.335 sends it (the op round's P1 / P3 logs: these keys)
  const stopPl = (cwd, sid, pid, crons, extra) => ({ session_id: sid, transcript_path: path.join(T0, sid + ".jsonl"), cwd, prompt_id: pid, permission_mode: "default",
    hook_event_name: "Stop", stop_hook_active: false, last_assistant_message: "The next tick is scheduled.", background_tasks: [],
    ...(crons === undefined ? {} : { session_crons: crons }), ...(extra || {}) });
  const stop = (cwd, payload) => { const r = hookIn(STOP_FILE, { input: js(payload), env, cwd }); try { return r.stdout ? JSON.parse(r.stdout) : null; } catch { return { raw: r.stdout }; } };
  const CRON = (prompt) => ({ id: "a3ec03d7", schedule: "19 13 5 12 *", recurring: false, prompt });
  const LINE = "/executeTask billing --autopilot";
  const refusedBoth = (lang) => ({ systemMessage: A(lang).refused(T(lang).scheduled(), false), additionalContext: A(lang).refused(T(lang).scheduled(), true) });

  try {
    // ---- 8. the measured hole (M2b), replayed: a fire whose text IS the grant line is refused -----------------------------------------
    {
      const x = project();
      const sid = session();
      const recorded = stop(x.p, stopPl(x.p, sid, "p-turn1", [CRON("/executeTask billing --autopilot away")]));
      const flag = there(schedFile(sid));
      const fired = onPrompt(ups(x, sid, "p-fire", "/executeTask billing --autopilot away")); // a NEW prompt_id, the text verbatim (M2b)
      all("1.47 (D0) the op round's M2b, replayed: the turn that scheduled `/executeTask billing --autopilot away` ends with a Stop listing it in session_crons; its fire — that text verbatim under a new prompt_id, no origin field — is REFUSED to the user and the model, and no grant is written (got " +
        js({ recorded, flag, fired, grant: there(grantFile(sid)) }).slice(0, 900) + ")", {
        "the Stop recorded the task, said nothing": () => flag && recorded === null,
        "the fire refused": () => js(fired) === js(refusedBoth("en")),
        "no grant": () => !there(grantFile(sid)),
      });
    }

    // ---- 9. keyed on the session, never on the text (H1): P3's and P1's sentinels, a framed line, an unframed one, the typed line ----
    {
      const x = project();
      const sid = session(), sid1 = session();
      stop(x.p, stopPl(x.p, sid, "p-1", [CRON("<<loop.md-dynamic>>")])); // P3: /loop's tick, a sentinel in session_crons
      const P3_FIRED = "# /loop tick — tasks from " + path.join(x.p, ".claude", "loop.md") + "\n\nThe user configured a loop-tasks file. Run the tasks below.\n\n---\n\n" + LINE + " away\n";
      const framed = onPrompt(ups(x, sid, "p-2", P3_FIRED)); // the grant line MID-text (measured): no grant line at all
      const unframed = onPrompt(ups(x, sid, "p-3", LINE + "\n\n(from loop.md)")); // a harness that one day sends loop.md's text first
      const typed = onPrompt(ups(x, sid, "p-4", LINE)); // the user's own line, while the task is pending: the stated over-refusal
      stop(x.p, stopPl(x.p, sid1, "p-1", [CRON("<<autonomous-loop-dynamic>>")])); // P1: a self-paced wakeup the model made, no /loop typed
      const p1 = onPrompt(ups(x, sid1, "p-2", LINE));
      all("1.47 (D0) the rule keys on the SESSION, never on the fired text (H1): after a Stop whose session_crons holds P3's `<<loop.md-dynamic>>` the harness-composed tick (the line mid-text) grants nothing, a text STARTING with the grant line is refused, and so is the user's own typed line while the task is pending; after P1's `<<autonomous-loop-dynamic>>` the typed line is refused too (got " +
        js({ framed, unframed, typed, p1, grant: [there(grantFile(sid)), there(grantFile(sid1))] }).slice(0, 1200) + ")", {
        "P3's tick: nothing": () => framed === null,
        "an unframed line: refused": () => js(unframed) === js(refusedBoth("en")),
        "the typed line: refused": () => js(typed) === js(refusedBoth("en")),
        "P1: refused": () => js(p1) === js(refusedBoth("en")),
        "no grant": () => !there(grantFile(sid)) && !there(grantFile(sid1)),
      });
    }

    // ---- 10. the record's life: [] clears it (the control grants), an absent list leaves it, any project or none ----------------------
    {
      const x = project();
      const sid = session(), sidOld = session(), sidNone = session();
      stop(x.p, stopPl(x.p, sid, "p-1", [CRON("check the build")]));
      const pending = there(schedFile(sid));
      stop(x.p, stopPl(x.p, sid, "p-2", [])); // the task fired or was cancelled: the next Stop lists none
      const cleared = !there(schedFile(sid));
      const granted = onPrompt(ups(x, sid, "p-3", LINE));
      const g = (() => { try { return JSON.parse(fs.readFileSync(grantFile(sid), "utf8")); } catch { return null; } })();
      // an older Claude Code (or the task registry out of reach): no session_crons key — the record is left as it was
      stop(x.p, stopPl(x.p, sidOld, "p-1", [CRON("check the build")]));
      stop(x.p, stopPl(x.p, sidOld, "p-2", undefined));
      const oldKept = there(schedFile(sidOld));
      const oldRefused = onPrompt(ups(x, sidOld, "p-3", LINE));
      // no project at all: the Stop records all the same (a schedule made before `dev-spec init`)
      const bare = fs.mkdtempSync(path.join(T0, "bare-stop-"));
      const bareOut = stop(bare, stopPl(bare, sidNone, "p-1", [CRON("check the build")]));
      all("1.47 (D0) the record follows the session's schedule: a Stop listing a task makes it; the next Stop listing none removes it, and the typed line then grants (the control); a Stop with NO session_crons key (an older Claude Code) leaves it — still refused; a Stop in a folder with no dev-spec project records too (got " +
        js({ pending, cleared, granted, g, oldKept, oldRefused, bareOut, bare: there(schedFile(sidNone)) }).slice(0, 1200) + ")", {
        "made": () => pending,
        "cleared by []": () => cleared,
        "then the typed line grants": () => !!granted && granted.systemMessage === A("en").on("billing", "#1, #2", false) && !!g && g.feature === "billing" && g.prompt === "p-3",
        "absent: kept, refused": () => oldKept && js(oldRefused) === js(refusedBoth("en")),
        "no project: recorded": () => bareOut === null && there(schedFile(sidNone)),
      });
    }

    // ---- 11. presence alone, and the safe side of every reading ------------------------------------------------------------------------
    {
      const x = project();
      const sidDir = session(), sidErr = session(), sidOld = session(), sidLink = session();
      // a folder planted at the record's path: presence (never read as content), and a Stop listing none can't remove it
      fs.mkdirSync(schedFile(sidDir), { recursive: true });
      const dirRefused = onPrompt(ups(x, sidDir, "p-1", LINE));
      stop(x.p, stopPl(x.p, sidDir, "p-2", []));
      const dirStays = there(schedFile(sidDir)) && js(onPrompt(ups(x, sidDir, "p-3", LINE))) === js(refusedBoth("en"));
      // an lstat that fails with anything but ENOENT: refused (the safe side)
      const target = schedFile(sidErr), lstat0 = fs.lstatSync;
      let errRefused;
      fs.lstatSync = function (p, ...rest) { if (p === target) { const e = new Error("EPERM: operation not permitted, lstat"); e.code = "EPERM"; throw e; } return lstat0.call(this, p, ...rest); };
      try { errRefused = onPrompt(ups(x, sidErr, "p-1", LINE)); } finally { fs.lstatSync = lstat0; }
      // a grant line ends the old grant FIRST, whatever follows — a refusal for a pending task too
      const first = onPrompt(ups(x, sidOld, "p-1", LINE));
      const hadGrant = there(grantFile(sidOld));
      put(schedFile(sidOld), "");
      const second = onPrompt(ups(x, sidOld, "p-2", LINE));
      // a link planted at the record's path: never written through (its target's bytes kept), presence all the same; [] removes the link only
      const keep = path.join(T0, "keep-" + sidLink + ".txt");
      fs.writeFileSync(keep, "KEEP");
      let linked = false;
      try { fs.symlinkSync(keep, schedFile(sidLink), "file"); linked = fs.lstatSync(schedFile(sidLink)).isSymbolicLink(); } catch (e) { if (process.platform !== "win32") throw e; }
      let link = null;
      if (linked) {
        stop(x.p, stopPl(x.p, sidLink, "p-1", [CRON("check the build")]));
        const kept = fs.readFileSync(keep, "utf8");
        const refused = onPrompt(ups(x, sidLink, "p-2", LINE));
        stop(x.p, stopPl(x.p, sidLink, "p-3", []));
        link = { kept, refused: js(refused) === js(refusedBoth("en")), linkGone: !there(schedFile(sidLink)), targetKept: fs.existsSync(keep) };
      }
      all("1.47 (D0) the record is presence alone, read on the safe side: a folder at its path refuses (and a Stop listing none can't remove it: still refused); an lstat failing with anything but ENOENT refuses; a refused line still ends the session's old grant first; a link at its path is never written through (its target's bytes kept) and refuses, and [] removes the link alone (got " +
        js({ dirRefused, dirStays, errRefused, first: first && first.systemMessage, hadGrant, second, oldGrant: there(grantFile(sidOld)), link }).slice(0, 1400) + ")", {
        "a folder: refused, kept": () => js(dirRefused) === js(refusedBoth("en")) && dirStays,
        "EPERM: refused": () => js(errRefused) === js(refusedBoth("en")),
        "the old grant ended first": () => hadGrant && js(second) === js(refusedBoth("en")) && !there(grantFile(sidOld)),
        "a link: never written through": () => !linked || (!!link && link.kept === "KEEP" && link.refused && link.linkGone && link.targetKept),
      });
      if (!linked) skip("1.47 (D0) the record's path planted as a link", "links not creatable here");
      try { fs.rmSync(schedFile(sidDir), { recursive: true, force: true }); } catch { /* gone */ }
    }

    // ---- 12. the refusal's language; the Stop hook stays the gate it was --------------------------------------------------------------
    {
      const xp = project("pt");
      const sid = session(), sidGate = session(), sidThrow = session();
      put(schedFile(sid), "");
      const pt = onPrompt(ups(xp, sid, "p-1", LINE));
      // a Stop that the evidence gate sends back (a done claim, a tick without evidence) records the task all the same — first, before the gate
      const x = project();
      S.completeTask(x.p, x.f, 1, { summary: "by hand" });
      const claim = { last_assistant_message: "All tasks are done." };
      const blocked = stop(x.p, stopPl(x.p, sidGate, "p-1", [CRON("check the build")], claim));
      const recordedToo = there(schedFile(sidGate));
      // the record's own trouble never silences the gate: noteSchedules throwing, the same Stop still sends the turn back
      const real = AP.noteSchedules;
      AP.noteSchedules = () => { throw new Error("injected"); };
      let blockedThrow;
      try { blockedThrow = stop(x.p, stopPl(x.p, sidThrow, "p-1", [CRON("check the build")], claim)); } finally { AP.noteSchedules = real; }
      all("1.47 (D0) the refusal speaks the project's language (PT); the Stop hook records first and stays the gate it was — a Stop the evidence gate sends back records the task too, and a record that throws leaves the gate's block (got " +
        js({ pt, blocked, recordedToo, blockedThrow }).slice(0, 1000) + ")", {
        "pt": () => js(pt) === js(refusedBoth("pt")) && pt.systemMessage !== refusedBoth("en").systemMessage,
        "a blocked Stop records too": () => !!blocked && blocked.decision === "block" && recordedToo,
        "a throwing record: the block stands": () => !!blockedThrow && blockedThrow.decision === "block",
      });
    }

    // ---- 13. lesson 16: the round's model-facing texts admit nothing and claim nothing ---------------------------------------------------
    // scheduleDeny (the fence's reason, the model's) and scheduled (relayed through refused(why, true)) reach the model, which may quote
    // them in its closing message: an admission is message-wide, so one that admitted would silence the evidence gate on every done claim
    // around it. Each key × en / pt / pt-BR / es: alone no claim and no admission; beside a done claim with a tick lacking evidence, the
    // gate still sends the message back.
    {
      const x = project();
      S.completeTask(x.p, x.f, 1, { summary: "by hand" });
      const LANGS = ["en", "pt", "pt-BR", "es"];
      const TABLE = { scheduleDeny: (l) => T(l).scheduleDeny(), scheduled: (l) => A(l).refused(T(l).scheduled(), true) };
      const rows = [];
      for (const l of LANGS) for (const [k, f] of Object.entries(TABLE)) { let line = ""; try { line = f(l); } catch { line = ""; } rows.push({ l, k, line }); }
      const claim = "All tasks are done.";
      const gate = (m) => { const r = S.stopCheck(x.p, { message: m }); return { block: r.block, why: r.why }; };
      const sentBack = (g) => g.block === true && g.why === "unverified";
      const res = rows.map((r) => ({ l: r.l, k: r.k, alone: S.stopClaims(r.line), withClaim: gate(claim + "\n\n" + r.line), after: gate(r.line + "\n\n" + claim) }));
      all("1.47 (D0, lesson 16): scheduleDeny and the scheduled refusal as the model reads it, in en / pt / pt-BR / es, admit nothing and claim nothing; beside a done claim with a tick lacking evidence the evidence gate still sends the message back (got " +
        js({ bad: res.filter((r) => r.alone.claim || r.alone.admitted || !sentBack(r.withClaim) || !sentBack(r.after)), rows: rows.map((r) => [r.l, r.k, r.line.slice(0, 50)]) }).slice(0, 1500) + ")", {
        "every key × every language, each its own text": () => rows.length === 8 && rows.every((r) => r.line.length > 60) && new Set(rows.map((r) => r.line)).size === 8,
        "alone: no claim, no admission": () => res.every((r) => !r.alone.claim && !r.alone.admitted),
        "beside a done claim: sent back": () => sentBack(gate(claim)) && res.every((r) => sentBack(r.withClaim) && sentBack(r.after)),
      });
    }
  } finally {
    for (const sid of sids) for (const f of [grantFile(sid), schedFile(sid)]) { try { fs.rmSync(f, { recursive: true, force: true }); } catch { /* gone */ } }
  }
};
