"use strict";
// Guards and hooks — the autopilot (1.45): the grant from the user's typed `--autopilot` line, its end and carry-over (1.46: a report of the granted turn keeps it), the Stop push and its endings, the gate under a grant, the away deny (1.46: at ask too), awayRaise and the approval hook's raise (B1: ask → deny under away, its reason saying ask raised while away, H1, the effective level), the refresh while an agent runs.
// (10-guards-hooks-cost.js holds the autopilot's fast-path counts and the raise's (B1-5); 08-tasks.js the scanner's `section`; 11-claude-code.js statusLine {feature}.)

const fs = require("fs");
const os = require("os");
const path = require("path");

exports.run = async ({ ok, all, skip, S, tmp, hookIn, fsCalls, __dirname }) => {
  const js = JSON.stringify;
  const HOOKS = path.join(__dirname, "..", "hooks");
  const AP_FILE = path.join(HOOKS, "autopilot-hook.js"), STOP_FILE = path.join(HOOKS, "stop-hook.js");
  const AP = require(AP_FILE), HU = require(path.join(HOOKS, "hook-utils.js"));
  // the runner may itself run inside Claude Code: its project folders never reach the hooks
  const env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  // a tree without the autopilot (the parent) fails these rows by LABEL, never by a throw: its texts read as one sentinel string
  const MISSING = new Proxy({}, { get: () => () => "(no autopilot texts on this tree)" });
  const A = (lang) => S.msg(lang || "en").autopilot || MISSING;
  const tmpOf = (file) => (typeof AP.grantTmpFile === "function" ? AP.grantTmpFile(file) : file + "." + process.pid + ".tmp");
  // 1.47: every end the Stop answers rings — the message, and the terminal's OSC 9 notification of it (C0 / DEL / C1 removed, ≤ 200
  // characters: 10-guards-autopilot-run.js holds that rule); the end notice it writes is removed with the session's grant below
  const endOf = (text) => { const c = [...String(text).replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim()]; return { systemMessage: text,
    terminalSequence: String.fromCharCode(27) + "]9;" + (c.length > 200 ? c.slice(0, 199).join("") + "…" : c.join("")) + String.fromCharCode(7) }; };

  // ---- fixtures --------------------------------------------------------------------------------------------------------------
  // A core feature whose planning chain is filled (every gate through tasks passes without force) and whose tasks hold two sections
  // that share a checkpoint's TEXT: the grant covers the first one only (tasks 1, 2), task 3 is the next section's.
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
    "**Checkpoint:** US-1 works.", "", "## Phase 2", "",
    "- [ ] 3. [US1] Retry the charge", "  - _Requirements: US-1.AC-1_", "  - _Verify: " + RUN + "_",
    "**Checkpoint:** US-1 works.", ""].join("\n");
  let seq = 0;
  // a project with the feature `billing`, its tasks approved; o.lang, o.guard (meta.approvalGuard, set after the approvals), o.second (a
  // second feature `orders` executing, more recently active: the status line's own pick)
  const project = (o = {}) => {
    const p = path.join(tmp, "proj-ap-" + ++seq);
    S.initProject(p, ["core"], o.lang || "en");
    const mk = (name) => {
      const r = S.createFeature(p, name, ["core"], "Invoices", undefined, o.lang || "en");
      fill(r.dir, name);
      fs.writeFileSync(path.join(r.dir, "tasks.md"), TASKS.replace("# Tasks: Billing", "# Tasks: " + name));
      S.approvePhase(p, r.slug || name.toLowerCase(), null, "t", { through: "tasks" });
      return r.dir;
    };
    const dir = mk("Billing");
    if (o.second) { mk("Orders"); S.completeTask(p, "orders", 1, { command: RUN, exitCode: 0, summary: "ok" }); }
    if (o.guard) {
      const rf = path.join(p, ".specs", "roadmap.json"), rm = JSON.parse(fs.readFileSync(rf, "utf8"));
      rm.meta = { ...(rm.meta || {}), approvalGuard: o.guard };
      fs.writeFileSync(rf, JSON.stringify(rm, null, 2));
    }
    return { p, f: "billing", dir };
  };
  const tick = (x, n, evidence) => S.completeTask(x.p, x.f, n, evidence === false ? { summary: "by hand" } : { command: RUN, exitCode: 0, summary: "ok" });

  // ---- sessions and payloads -------------------------------------------------------------------------------------------------
  const sids = [];
  const session = () => { const sid = "ap-" + process.pid + "-" + ++seq; sids.push(sid); return sid; };
  const fileOf = (sid) => HU.sessionFlagFile("autopilot", sid);
  const grantIn = (sid) => { try { return JSON.parse(fs.readFileSync(fileOf(sid), "utf8")); } catch { return null; } };
  const ups = (x, sid, pid, prompt) => ({ session_id: sid, hook_event_name: "UserPromptSubmit", cwd: x ? x.p : tmp, prompt_id: pid, prompt });
  const onPrompt = (payload) => { try { return AP.onPrompt(payload); } catch (e) { return { threw: String(e && e.message) }; } };
  const stopPl = (x, sid, pid, message, extra) => ({ session_id: sid, hook_event_name: "Stop", cwd: x.p, prompt_id: pid, stop_hook_active: false,
    last_assistant_message: message, background_tasks: [], ...(extra || {}) });
  const stop = (x, payload) => { const r = hookIn(STOP_FILE, { input: js(payload), env, cwd: x.p }); try { return r.stdout ? JSON.parse(r.stdout) : null; } catch { return { raw: r.stdout }; } };
  // AskUserQuestion's PreToolUse payload as Claude Code 2.1.335 sends it (measured, 1.46: its keys and shapes; the values invented)
  const ask = (sid, pid, extra) => ({ session_id: sid, transcript_path: path.join(tmp, sid + ".jsonl"), cwd: tmp, prompt_id: pid, permission_mode: "default",
    effort: { level: "medium" }, hook_event_name: "PreToolUse", tool_name: "AskUserQuestion",
    tool_input: { questions: [{ question: "ISO or locale dates?", header: "Dates", options: [{ label: "ISO", description: "2026-12-04" }, { label: "locale", description: "4/12/2026" }], multiSelect: false }] },
    tool_use_id: "toolu_01askfixture", ...(extra || {}) });
  const askOut = (payload) => { const r = hookIn(AP_FILE, { input: typeof payload === "string" ? payload : js(payload), env, cwd: tmp }); try { return r.stdout ? JSON.parse(r.stdout) : null; } catch { return { raw: r.stdout }; } };
  const ctxOf = (a) => (a && a.hookSpecificOutput && a.hookSpecificOutput.additionalContext) || null;
  // a granted session on x: → { sid, pid, out }
  const granted = (x, line, pid) => { const sid = session(); const id = pid || "p-" + sid; return { sid, pid: id, out: onPrompt(ups(x, sid, id, line || "/executeTask billing --autopilot")) }; };
  // a folder planted where the grant's temp twin goes (this process's pid: hookIn runs the hook here) — every grant write then fails
  const blockWrites = (sid) => { const t = tmpOf(fileOf(sid)); fs.mkdirSync(t, { recursive: true }); return () => fs.rmSync(t, { recursive: true, force: true }); };
  const STAMP = (x) => path.join(x.p, ".specs", ".execution", "roadmap-stale");

  try {
    // ---- the grant (UserPromptSubmit) ------------------------------------------------------------------------------------------
    {
      const x = project();
      const g1 = granted(x);
      const g2 = granted(x, "/dev-spec-driven:executeTask billing --subagents --autopilot");
      const g3 = granted(x, "  /dsx billing 2 --autopilot");
      const f1 = grantIn(g1.sid), f2 = grantIn(g2.sid), f3 = grantIn(g3.sid);
      const en = A("en");
      all("1.45 autopilot: a grant line — /executeTask (bare or dev-spec-driven:-prefixed) or /dsx STARTING the prompt, the whole word --autopilot, the feature its first argument that is no flag and no number — writes the session's grant (the feature, ONE section's tasks, the turn's prompt_id, best = its tasks done, no away) and tells the user and the model (got " +
        js({ g1: g1.out, f1, f3 }).slice(0, 1200) + ")", {
        "the grant file": () => !!f1 && f1.v === 1 && f1.feature === "billing" && js(f1.tasks) === "[1,2]" && f1.prompt === g1.pid && f1.away === false &&
          f1.best === 0 && f1.stops === 0 && f1.last === null && js(f1.bg) === "[]" && f1.lang === "en" && path.resolve(f1.project) === path.resolve(x.p),
        "the user's line": () => !!g1.out && g1.out.systemMessage === en.on("billing", "#1, #2", false),
        "the model's line": () => !!g1.out && g1.out.additionalContext === en.onContext("billing", "#1, #2", false) && !/decision/.test(js(g1.out)),
        "prefixed, with --subagents": () => !!f2 && f2.feature === "billing" && f2.prompt === g2.pid,
        "/dsx, a task number skipped": () => !!f3 && f3.feature === "billing",
      });

      // the 2nd of two executing features: the grant names it, never the status line's pick (orders is more recently active)
      const x2 = project({ second: true });
      const pick = S.statusLine(x2.p).feature;
      const g4 = granted(x2);
      ok(pick === "orders" && !!grantIn(g4.sid) && grantIn(g4.sid).feature === "billing" && js(grantIn(g4.sid).tasks) === "[1,2]",
        "1.45 autopilot: the grant on the 2nd of two executing features names it — statusLine {feature}: that feature's row, never the line's pick (got " +
        js({ pick, g4: g4.out && g4.out.systemMessage, f: grantIn(g4.sid) }) + ")");

      // a verify step: every task ticked, task 2 without its run → the grant names the task to verify; its Stop pushes "verify task 2"
      const xv = project();
      tick(xv, 1); tick(xv, 2, false); tick(xv, 3);
      const gv = granted(xv);
      const fv = grantIn(gv.sid);
      const pv = stop(xv, stopPl(xv, gv.sid, gv.pid, "Shall I verify it?"));
      const verifyLabel = S.msg("en").claudeCode.statusLine.steps.verify({ task: 2 });
      all("1.45 autopilot: a grant on a verify step (every covered task ticked, one without its run) names the task to verify, and its Stop pushes that step (got " + js({ out: gv.out && gv.out.systemMessage, fv, pv }).slice(0, 900) + ")", {
        "the grant": () => !!gv.out && gv.out.systemMessage === A("en").on("billing", "#2", false) && !!fv && js(fv.tasks) === "[1,2]" && fv.best === 2,
        "the push": () => js(pv) === js({ hookSpecificOutput: { hookEventName: "Stop", additionalContext: A("en").push("billing", verifyLabel, "", A("en").stallNote(1, 3)) } }),
      });

      // PT: the project's language, the same keys
      const xp = project({ lang: "pt" });
      const gp = granted(xp);
      ok(!!gp.out && gp.out.systemMessage === A("pt").on("billing", "#1, #2", false) && gp.out.additionalContext === A("pt").onContext("billing", "#1, #2", false) && !!grantIn(gp.sid) && grantIn(gp.sid).lang === "pt",
        "1.45 autopilot: the grant speaks the feature's language (PT) (got " + js(gp.out) + ")");
    }

    // ---- the grant's refusals: each leaves no file and says why --------------------------------------------------------------------
    {
      const x = project();
      const en = A("en");
      const refused = (why) => ({ systemMessage: en.refused(why, false), additionalContext: en.refused(why, true) });
      const R = {};
      const run = (key, line, o = {}) => {
        const sid = session();
        if (o.before) o.before(sid);
        const out = onPrompt({ ...ups(o.x || x, sid, "pid" in o ? o.pid : "p-" + sid, line), ...(o.cwd ? { cwd: o.cwd } : {}) });
        if (o.after) o.after(sid);
        R[key] = { out, file: fs.existsSync(fileOf(sid)) };
      };
      run("midText", "later I'll run /executeTask billing --autopilot");
      run("plural", "/executeTask billing --autopilots");
      run("noFlag", "/executeTask billing");
      run("number", "/executeTask 3 --autopilot");
      run("script", "/executeTask 請求 --autopilot");
      run("missing", "/executeTask nosuch --autopilot");
      run("noPromptId", "/executeTask billing --autopilot", { pid: undefined });
      const none = fs.mkdtempSync(path.join(os.tmpdir(), "ap-none-")); // no .specs/ at or above it
      run("noProject", "/executeTask billing --autopilot", { cwd: none });
      fs.rmSync(none, { recursive: true, force: true });
      let unblock = null;
      run("noWrite", "/executeTask billing --autopilot", { before: (sid) => { unblock = blockWrites(sid); }, after: () => unblock() });
      // tasks.md edited since its approval: the next step is re-review, no task
      const xe = project();
      fs.appendFileSync(path.join(xe.dir, "tasks.md"), "- [ ] 4. [US1] Email the receipt\n  - _Requirements: US-1.AC-1_\n");
      run("edited", "/executeTask billing --autopilot", { x: xe });
      // an archived feature is no active one
      const xa = project();
      fs.mkdirSync(path.join(xa.p, ".specs", "_archive"), { recursive: true });
      fs.renameSync(xa.dir, path.join(xa.p, ".specs", "_archive", "billing"));
      run("archived", "/executeTask billing --autopilot", { x: xa });
      // a grant line ends the old grant FIRST, whatever follows
      const old = granted(x);
      const again = onPrompt(ups(x, old.sid, "p2-" + old.sid, "/executeTask nosuch --autopilot"));
      R.replaced = { out: again, file: fs.existsSync(fileOf(old.sid)) };
      const label = S.msg("en").claudeCode.statusLine.steps["re-review"]({ files: ["tasks.md"] });
      all("1.45 autopilot: a line that is no grant says nothing; a refused grant line leaves no grant and says why to the user and the model — no feature named (a number, another script: the slug only, never the raw word), no such feature, no prompt_id, no project, the grant unwritable, the next step no task (re-review), an archived feature; a grant line ends the old grant first (got " +
        js(R).slice(0, 1500) + ")", {
        "mid-text, --autopilots, no --autopilot: nothing": () => ["midText", "plural", "noFlag"].every((k) => R[k].out === null && !R[k].file),
        "no feature named": () => js(R.number.out) === js(refused(en.noFeature(""))) && js(R.script.out) === js(refused(en.noFeature(""))) && !R.number.file && !R.script.file,
        "no such feature": () => js(R.missing.out) === js(refused(en.noFeature("nosuch"))) && !R.missing.file,
        "no prompt_id": () => js(R.noPromptId.out) === js(refused(en.noPromptId())) && !R.noPromptId.file,
        "no project": () => js(R.noProject.out) === js(refused(en.noProject())) && !R.noProject.file,
        "unwritable": () => js(R.noWrite.out) === js(refused(en.noWrite())) && !R.noWrite.file,
        "re-review": () => js(R.edited.out) === js(refused(en.notTasks("billing", label))) && !R.edited.file,
        "archived": () => js(R.archived.out) === js(refused(en.noFeature("billing"))) && !R.archived.file,
        "the old grant ended first": () => js(R.replaced.out) === js(refused(en.noFeature("nosuch"))) && !R.replaced.file,
      });
    }

    // ---- the end and the carry-over (UserPromptSubmit with a grant) ------------------------------------------------------------------
    {
      const x = project();
      const en = A("en");
      const off = { systemMessage: en.off(), additionalContext: en.offContext() };
      // a hold stop records the running agent's id; its <task-notification> carries the grant over (the new turn's prompt_id)
      const c = granted(x);
      const hold = stop(x, stopPl(x, c.sid, c.pid, "Waiting for the implementer.", { background_tasks: [{ id: "agent-a1", type: "subagent", status: "running", agent_type: "dev-spec-driven:spec-implementer" }] }));
      const held = grantIn(c.sid);
      const note = "<task-notification>\n<task-id>agent-a1</task-id>\n<status>completed</status>\n<result>DONE</result>\n</task-notification>";
      const carry = onPrompt(ups(x, c.sid, "p-next-" + c.sid, note));
      const carried = grantIn(c.sid);
      const after = stop(x, stopPl(x, c.sid, "p-next-" + c.sid, "Task 1 is in."));
      // another agent's notification, a human prompt quoting a recorded id, a prompt of the grant's own prompt_id: each ends it
      const u = granted(x);
      stop(x, stopPl(x, u.sid, u.pid, "Waiting.", { background_tasks: [{ id: "agent-b1", type: "subagent" }] }));
      const other = onPrompt(ups(x, u.sid, "p2-" + u.sid, "<task-notification>\n<task-id>agent-zz</task-id>\n</task-notification>"));
      const q = granted(x);
      stop(x, stopPl(x, q.sid, q.pid, "Waiting.", { background_tasks: [{ id: "agent-c1", type: "subagent" }] }));
      const quoted = onPrompt(ups(x, q.sid, "p2-" + q.sid, "what did <task-id>agent-c1</task-id> say?"));
      const h = granted(x);
      const human = onPrompt(ups(x, h.sid, "p2-" + h.sid, "wait, use the other library"));
      const same = granted(x);
      const mid = onPrompt(ups(x, same.sid, same.pid, "also update the README"));
      all("1.45 autopilot: any prompt but a grant line ends the grant (off, to the user and the model) — a human message, a quoted task id, a notification of an agent the grant never saw, a message carrying the grant's own prompt_id; a <task-notification> of an agent a hold stop recorded carries it over to that turn (got " +
        js({ hold, held, carry, carried, after: ctxOf(after) ? "push" : after, other, quoted, human, mid }).slice(0, 1500) + ")", {
        "the hold: silent, the id recorded, the counter kept": () => hold === null && !!held && js(held.bg) === '["agent-a1"]' && held.stops === 0 && held.last === null,
        "the carry-over: silent, the new prompt_id": () => carry === null && !!carried && carried.prompt === "p-next-" + c.sid,
        "…and its Stop pushes": () => !!ctxOf(after),
        "another agent's notification ends it": () => js(other) === js(off) && !fs.existsSync(fileOf(u.sid)),
        "a quoted task id ends it": () => js(quoted) === js(off) && !fs.existsSync(fileOf(q.sid)),
        "a human message ends it": () => js(human) === js(off) && !fs.existsSync(fileOf(h.sid)),
        "the grant's own prompt_id, another text, ends it": () => js(mid) === js(off) && !fs.existsSync(fileOf(same.sid)),
      });
    }

    // ---- 1.46 (AUTO, A1): a report of the granted turn itself keeps the grant -------------------------------------------------------
    // Measured on Claude Code 2.1.335 (round 1.46, stream-json): a background agent that finishes while the turn runs reports MID-TURN
    // through UserPromptSubmit with the RUNNING turn's prompt_id, and no Stop ever listed it. 1.45 ended the grant there and told the
    // model "the user wrote". Keyed on two inputs — the text STARTS with <task-notification>, the prompt_id is the grant's — so the
    // human's end holds twice: a human message mid-turn has the same prompt_id but no notification at the start; a notification of an
    // agent no hold recorded, under a NEW prompt_id, starts a turn no Stop listed (ended). The report rewrites nothing (the grant
    // already holds that prompt_id): no write, rename or removal over it.
    {
      const x = project();
      const en = A("en");
      const off = { systemMessage: en.off(), additionalContext: en.offContext() };
      // the measured text's shape (its paths invented)
      const NOTE = ["<task-notification>", "<task-id>a7da49337ae041e78</task-id>", "<tool-use-id>toolu_fixture01</tool-use-id>",
        "<output-file>/tmp/claude-fixture/tasks/a7da49337ae041e78.output</output-file>", "<status>completed</status>",
        "<summary>Agent \"ping\" finished</summary>", "<note>The same task-id may notify more than once.</note>", "<result>PONG</result>",
        "</task-notification>"].join("\n");
      const g = granted(x);
      const before = grantIn(g.sid);
      let mid = "not run";
      const calls = fsCalls(fileOf(g.sid), () => { mid = onPrompt(ups(x, g.sid, g.pid, NOTE)); });
      const kept = grantIn(g.sid);
      const after = stop(x, stopPl(x, g.sid, g.pid, "Task 1 is in."));
      const n = granted(x);
      const fresh = onPrompt(ups(x, n.sid, "p2-" + n.sid, NOTE));
      const q = granted(x);
      const quoting = onPrompt(ups(x, q.sid, q.pid, "the agent said:\n" + NOTE));
      all("1.46 autopilot (A1): a <task-notification> carrying the grant's own prompt_id — a background agent's report delivered mid-turn — keeps the grant, writes nothing over it, and the turn's Stop still pushes; the same report under a new prompt_id (an agent no hold recorded), or a notification that doesn't start the prompt under the grant's prompt_id, still ends it (got " +
        js({ mid, calls, kept: !!kept && kept.prompt, after: ctxOf(after) ? "push" : after, fresh, quoting }).slice(0, 1400) + ")", {
        "the report of the granted turn: silent": () => mid === null,
        "…the grant kept as it was": () => !!kept && !!before && kept.prompt === g.pid && js(kept) === js(before),
        "…nothing written, renamed or removed over it": () => !calls.writeFileSync && !calls.renameSync && !calls.unlinkSync && !calls.rmSync && calls.lstatSync >= 1, // (the count saw the grant's path)
        "…and the turn's Stop pushes": () => !!ctxOf(after),
        "a new prompt_id, an agent no hold recorded: ended": () => js(fresh) === js(off) && !fs.existsSync(fileOf(n.sid)),
        "the grant's prompt_id, the notification not at the start: ended": () => js(quoting) === js(off) && !fs.existsSync(fileOf(q.sid)),
      });
      // the end's context is true for every end (1.46): a report it did not track ends it too, so it never says the user wrote
      const said = { en: /the user wrote/i, pt: /utilizador escreveu/i, "pt-BR": /usuário escreveu/i, es: /usuario escribió/i };
      const names = { en: [/the user's/, /report/], pt: [/do utilizador/, /relatório/], "pt-BR": [/do usuário/, /relatório/], es: [/del usuario/, /informe/] };
      const ends = Object.keys(said).map((l) => ({ l, ctx: A(l).offContext(), user: A(l).off() }));
      all("1.46 autopilot: the end's context (offContext) is true for every end — it names the user's message and a report it did not track, and never says the user wrote — in en / pt / pt-BR / es; the user's line (off) unchanged (got " + js(ends) + ")", {
        "never 'the user wrote'": () => ends.every((e) => !said[e.l].test(e.ctx)),
        "names both": () => ends.every((e) => names[e.l].every((re) => re.test(e.ctx))),
        "off unchanged": () => js(ends.map((e) => e.user)) === js(["dev-spec autopilot off.", "dev-spec autopilot desligado.", "dev-spec autopilot desligado.", "dev-spec autopilot desactivado."]),
      });
    }

    // ---- the Stop: the push, the key, what runs in the background -------------------------------------------------------------------
    {
      const x = project();
      const en = A("en");
      const label = (n) => S.msg("en").claudeCode.statusLine.steps.implement({ task: n });
      const R = {};
      { const g = granted(x); R.push = stop(x, stopPl(x, g.sid, g.pid, "Task 1 next — shall I continue?")); R.pushFile = grantIn(g.sid);
        R.again = stop(x, stopPl(x, g.sid, g.pid, "Shall I go on?", { stop_hook_active: true })); R.againFile = grantIn(g.sid); }
      { const g = granted(x); R.foreign = stop(x, stopPl(x, g.sid, "another-prompt", "Shall I continue?")); R.foreignFile = fs.existsSync(fileOf(g.sid)); }
      { const g = granted(x); R.typed = stop(x, stopPl(x, g.sid, g.pid, "Waiting.", { background_tasks: [{ id: "t-9", type: "agent", agent_type: "general-purpose" }] })); R.typedFile = grantIn(g.sid); }
      { const g = granted(x); R.untyped = stop(x, stopPl(x, g.sid, g.pid, "Waiting.", { background_tasks: [{ id: "s-1", type: "subagent", status: "running" }] })); R.untypedFile = grantIn(g.sid); }
      { const g = granted(x); R.shell = stop(x, stopPl(x, g.sid, g.pid, "The dev server runs.", { background_tasks: [{ id: "sh-1", type: "shell", status: "running" }] })); R.shellFile = grantIn(g.sid); }
      { const g = granted(x); R.monitor = stop(x, stopPl(x, g.sid, g.pid, "Watching the logs.", { background_tasks: [{ id: "m-1", type: "monitor", status: "running" }] })); }
      { const g = granted(x); const pl = stopPl(x, g.sid, g.pid, "Shall I continue?"); delete pl.background_tasks; R.noBg = stop(x, pl); R.noBgFile = grantIn(g.sid); }
      { const g = granted(x); const pl = stopPl(x, g.sid, g.pid, "x"); delete pl.last_assistant_message; R.noMsg = stop(x, pl); R.noMsgFile = fs.existsSync(fileOf(g.sid)); }
      { const g = granted(x); R.sub = stop(x, { ...stopPl(x, g.sid, g.pid, "Status: DONE"), hook_event_name: "SubagentStop", agent_type: "dev-spec-driven:spec-implementer" }); R.subFile = grantIn(g.sid); }
      const pushed = en.push("billing", label(1), "#1, #2", en.stallNote(1, 3)); // the grant's first stop, no tick since: 1 of 3
      all("1.45 autopilot: a granted turn's Stop pushes it on (additionalContext, never a block) while a covered task is the next step — with stop_hook_active true too; a stop of another prompt_id removes the grant; a running AGENT holds (any agent_type), a background shell or monitor never does; a payload that can't tell what runs or what was said is silent, the grant kept; SubagentStop never reads it (got " +
        js(R).slice(0, 1500) + ")", {
        "the push": () => js(R.push) === js({ hookSpecificOutput: { hookEventName: "Stop", additionalContext: pushed } }) && !!R.pushFile && R.pushFile.last === "push" && R.pushFile.stops === 1,
        "with stop_hook_active": () => !!ctxOf(R.again) && !!R.againFile && R.againFile.stops === 2,
        "another prompt_id: silent, removed": () => R.foreign === null && R.foreignFile === false,
        "an agent_type holds": () => R.typed === null && !!R.typedFile && js(R.typedFile.bg) === '["t-9"]' && R.typedFile.stops === 0,
        "a subagent entry holds": () => R.untyped === null && !!R.untypedFile && js(R.untypedFile.bg) === '["s-1"]' && R.untypedFile.stops === 0,
        "a shell never holds": () => !!ctxOf(R.shell) && !!R.shellFile && js(R.shellFile.bg) === '["sh-1"]',
        "a monitor never holds": () => !!ctxOf(R.monitor),
        "no background_tasks: silent, kept": () => R.noBg === null && !!R.noBgFile && R.noBgFile.last === null,
        "no closing message: silent, kept": () => R.noMsg === null && R.noMsgFile === true,
        "SubagentStop: never": () => !ctxOf(R.sub) && !!R.subFile && R.subFile.last === null && R.subFile.stops === 0,
      });
    }

    // ---- the pause: read MORE broadly than the gates (a union), and before the background hold (F4, F5) ---------------------------
    {
      const x = project();
      const en = A("en");
      const msgs = {
        plain: "Status: BLOCKED — the payment API is down",
        codeSpan: "I can't go on.\n`Status: BLOCKED — the payment API is down`",
        quoted: "> Status: NEEDS_CONTEXT — ISO or locale dates?",
        tokenInCode: "**Status:** `NEEDS_CONTEXT` — ISO or locale dates?",
        comment: "Status: <!-- x -->BLOCKED — no key",
      };
      const R = {};
      for (const [k, m] of Object.entries(msgs)) { const g = granted(x); R[k] = { out: stop(x, stopPl(x, g.sid, g.pid, m)), file: fs.existsSync(fileOf(g.sid)) }; }
      { const g = granted(x); R.done = { out: stop(x, stopPl(x, g.sid, g.pid, "Status: DONE — task 1 is in")) }; }
      // F5: the question with an agent still running → paused, removed; that agent's notification then carries nothing over
      const g5 = granted(x);
      R.f5 = { out: stop(x, stopPl(x, g5.sid, g5.pid, "Status: NEEDS_CONTEXT — AC-3 must change", { background_tasks: [{ id: "agent-f5", type: "subagent" }] })), file: fs.existsSync(fileOf(g5.sid)) };
      R.f5note = onPrompt(ups(x, g5.sid, "p2-" + g5.sid, "<task-notification>\n<task-id>agent-f5</task-id>\n</task-notification>"));
      const line = (m) => (typeof S.autopilotPause === "function" ? S.autopilotPause(m) : null);
      all("1.45 autopilot: the agent's Status: BLOCKED / NEEDS_CONTEXT line pauses the autopilot (the grant removed, the line shown) — plain, in a code span, in a > quote, as a backticked token, split by a comment — and comes before the background hold: a question with an agent running is never pushed over (got " +
        js(R).slice(0, 1500) + ")", {
        "every shape pauses": () => Object.keys(msgs).every((k) => js(R[k].out) === js(endOf(en.paused("billing", line(msgs[k])))) && R[k].file === false && !!line(msgs[k])),
        "the lines": () => line(msgs.codeSpan) === "`Status: BLOCKED — the payment API is down`" && line(msgs.quoted) === msgs.quoted && /^Status: +BLOCKED — no key$/.test(line(msgs.comment)),
        "Status: DONE pushes": () => !!ctxOf(R.done.out),
        "F5: paused under a running agent": () => js(R.f5.out) === js(endOf(en.paused("billing", "Status: NEEDS_CONTEXT — AC-3 must change"))) && R.f5.file === false,
        "F5: no carry-over after": () => R.f5note === null,
      });
    }

    // ---- the endings and the stall counter (F2: progress is a covered task ticked past the most ever ticked) ------------------------
    {
      const en = A("en");
      const steps = S.msg("en").claudeCode.statusLine.steps;
      const R = {};
      // the section done → finished (task 3 is the next section's: not covered)
      { const x = project(); const g = granted(x); tick(x, 1); tick(x, 2); R.done = { out: stop(x, stopPl(x, g.sid, g.pid, "Both tasks are in.")), file: fs.existsSync(fileOf(g.sid)) }; }
      // tasks.md edited after the grant → the next step is the user's (re-review): stopped, never pushed
      { const x = project(); const g = granted(x); fs.appendFileSync(path.join(x.dir, "tasks.md"), "- [ ] 4. [US1] Email the receipt\n  - _Requirements: US-1.AC-1_\n");
        R.stopped = { out: stop(x, stopPl(x, g.sid, g.pid, "Shall I go on?")), file: fs.existsSync(fileOf(g.sid)) }; }
      // the feature archived → gone
      { const x = project(); const g = granted(x); fs.mkdirSync(path.join(x.p, ".specs", "_archive"), { recursive: true }); fs.renameSync(x.dir, path.join(x.p, ".specs", "_archive", "billing"));
        R.gone = { out: stop(x, stopPl(x, g.sid, g.pid, "Shall I go on?")), file: fs.existsSync(fileOf(g.sid)) }; }
      // three stops each after a failing _Verify:_ run the observe hook logged (observed.jsonl) → stalled at the 3rd
      { const x = project(); const g = granted(x); const obs = path.join(x.dir, ".execution"); fs.mkdirSync(obs, { recursive: true });
        R.loop = [1, 2, 3].map((i) => { fs.appendFileSync(path.join(obs, "observed.jsonl"), js({ command: RUN, exitCode: 1, at: new Date().toISOString(), n: i }) + "\n");
          const out = stop(x, stopPl(x, g.sid, g.pid, "Still red — shall I try again?", { stop_hook_active: i > 1 })); return { out, stops: (grantIn(g.sid) || {}).stops }; });
        R.loopFile = fs.existsSync(fileOf(g.sid)); }
      // a tick between stops resets the counter
      { const x = project(); const g = granted(x); stop(x, stopPl(x, g.sid, g.pid, "Hmm.")); stop(x, stopPl(x, g.sid, g.pid, "Hmm.", { stop_hook_active: true }));
        tick(x, 1); R.reset = { out: stop(x, stopPl(x, g.sid, g.pid, "Task 1 is in.", { stop_hook_active: true })), file: grantIn(g.sid) }; }
      // an untick and the same re-tick is no progress (best)
      { const x = project(); const g = granted(x); tick(x, 1); stop(x, stopPl(x, g.sid, g.pid, "Task 1 is in."));
        S.completeTask(x.p, x.f, 1, undefined, { undo: true, reason: "redo" }); stop(x, stopPl(x, g.sid, g.pid, "Undone.", { stop_hook_active: true }));
        tick(x, 1); R.retick = { out: stop(x, stopPl(x, g.sid, g.pid, "Task 1 is in again.", { stop_hook_active: true })), file: grantIn(g.sid) }; }
      all("1.45 autopilot: the endings — the section's tasks done → finished (the next section's task is never covered); the next step not a covered task → stopped; the feature gone; 3 stops in a row without a covered task ticked → stalled (a failing _Verify:_ logged by the observe hook is no progress), a tick resets, an untick and the same re-tick does not; each ending removes the grant and tells the user (got " +
        js(R).slice(0, 1600) + ")", {
        "done": () => js(R.done.out) === js(endOf(en.done("billing", "#1, #2", steps.implement({ task: 3 })))) && R.done.file === false,
        "stopped": () => js(R.stopped.out) === js(endOf(en.stopped("billing", steps["re-review"]({ files: ["tasks.md"] })))) && R.stopped.file === false,
        "gone": () => js(R.gone.out) === js(endOf(en.gone("billing"))) && R.gone.file === false,
        "the loop: pushed twice, the note": () => !!ctxOf(R.loop[0].out) && R.loop[0].stops === 1 && ctxOf(R.loop[1].out) === en.push("billing", steps.implement({ task: 1 }), "#1, #2", en.stallNote(2, 3)) && R.loop[1].stops === 2,
        "the loop: stalled at the 3rd": () => js(R.loop[2].out) === js(endOf(en.stalled("billing", 3, steps.implement({ task: 1 })))) && R.loopFile === false,
        "a tick resets": () => !!ctxOf(R.reset.out) && !!R.reset.file && R.reset.file.stops === 0 && R.reset.file.best === 1 && !/stops without/.test(ctxOf(R.reset.out)),
        "a re-tick is no progress": () => !!ctxOf(R.retick.out) && !!R.retick.file && R.retick.file.stops === 2 && R.retick.file.best === 1,
      });
    }

    // ---- the gate under a grant (F1) and the hook's own trouble (F6) ------------------------------------------------------------
    {
      const x = project();
      tick(x, 1, false); // task 1 ticked without its run: a claim of done is sent back
      const R = {};
      const claim = "All tasks are done.";
      const g = granted(x);
      R.s1 = stop(x, stopPl(x, g.sid, g.pid, "Task 1 is in.")); // the push (last: push)
      R.s2 = stop(x, stopPl(x, g.sid, g.pid, claim, { stop_hook_active: true })); // R1: the gate runs after a push
      R.f2 = grantIn(g.sid);
      R.s3 = stop(x, stopPl(x, g.sid, g.pid, claim, { stop_hook_active: true })); // R2: the gate's own last answer → silent; the push runs
      R.f3 = grantIn(g.sid);
      const n = session(); // R3: no grant — shipped
      R.noGrant = stop(x, stopPl(x, n, "p-" + n, claim, { stop_hook_active: true }));
      // R4: after a push, the gate's record can't be written → the gate is silent (and no push without its write)
      const g4 = granted(x);
      stop(x, stopPl(x, g4.sid, g4.pid, "Task 1 is in."));
      const unblock = blockWrites(g4.sid);
      R.r4 = stop(x, stopPl(x, g4.sid, g4.pid, claim, { stop_hook_active: true }));
      R.r4file = grantIn(g4.sid);
      // F6-2: a push whose counter can't be written is never sent
      R.f62 = stop(x, stopPl(x, g4.sid, g4.pid, "Shall I go on?", { stop_hook_active: true }));
      unblock();
      // F6-1: the gate threw → no push
      const g6 = granted(x);
      const real = S.stopCheck;
      let r61;
      try { S.stopCheck = () => { throw new Error("gate trouble"); }; r61 = stop(x, stopPl(x, g6.sid, g6.pid, claim)); } finally { S.stopCheck = real; }
      R.f61 = r61; R.f61file = grantIn(g6.sid);
      all("1.45 autopilot (F1, F6): after the autopilot's own push every stop of the turn carries stop_hook_active, so under a grant the evidence gate's 'never twice in a row' reads its OWN last answer — after a push it blocks a claim with an unverified tick, after its own block it is silent and the push runs; without a grant nothing changes; the gate's record unwritable → silent; a push whose counter can't be written, or after a gate that threw, is never sent (got " +
        js(R).slice(0, 1600) + ")", {
        "the push first": () => !!ctxOf(R.s1),
        "R1: the gate blocks after a push": () => !!R.s2 && R.s2.decision === "block" && typeof R.s2.reason === "string" && !!R.f2 && R.f2.last === "gate",
        "R2: after its own block, silent — the push runs": () => !!ctxOf(R.s3) && !(R.s3 && R.s3.decision) && !!R.f3 && R.f3.last === "push",
        "R3: no grant, stop_hook_active: silent": () => R.noGrant === null,
        "R4: the record unwritable → silent": () => R.r4 === null && !!R.r4file && R.r4file.last === "push",
        "F6-2: the counter unwritable → no push": () => R.f62 === null,
        "F6-1: the gate threw → no push": () => R.f61 === null && !!R.f61file && R.f61file.last === null && R.f61file.stops === 0,
      });
    }

    // ---- R2R-1 (fix round 2): a stop's Status line under a grant — the gate first, then the pause ---------------------------------
    // A checkpoint's presentation claiming its tasks done, a tick lacking evidence, ending with its `Status: NEEDS_CONTEXT — …` line: the
    // gate sends it back first (the line is no admission — it was, since 1.14, and the autopilot paused on a done claim the gate never
    // read); its next stop (stop_hook_active, last "gate") is silent and the pause follows. A BLOCKED line that claims nothing pauses
    // at once (the gate has nothing to say).
    {
      const x = project();
      tick(x, 1, false);
      const R = {};
      const cp = "Checkpoint US-1 reached.\n\n- Tasks done: 1 and 2, both reviewed clean.\n- All tests pass.\n\nStatus: NEEDS_CONTEXT — checkpoint US1: continue?";
      const g = granted(x);
      R.first = stop(x, stopPl(x, g.sid, g.pid, cp)); R.firstFile = grantIn(g.sid);
      R.second = stop(x, stopPl(x, g.sid, g.pid, cp, { stop_hook_active: true })); R.secondFile = fs.existsSync(fileOf(g.sid));
      const g2 = granted(x);
      R.blocked = stop(x, stopPl(x, g2.sid, g2.pid, "Status: BLOCKED — the payment API is down")); R.blockedFile = fs.existsSync(fileOf(g2.sid));
      const en = A("en");
      all("1.45 autopilot (R2R-1): under a grant a done claim with an unverified tick that ends with its Status: line is sent back by the gate first (recorded last: gate), its next stop is silent and the autopilot pauses on the line; a Status: BLOCKED line that claims nothing pauses at once (got " +
        js(R).slice(0, 1400) + ")", {
        "the gate first": () => !!R.first && R.first.decision === "block" && typeof R.first.reason === "string" && !!R.firstFile && R.firstFile.last === "gate",
        "then the pause": () => js(R.second) === js(endOf(en.paused("billing", "Status: NEEDS_CONTEXT — checkpoint US1: continue?"))) && R.secondFile === false,
        "no claim: the pause at once": () => js(R.blocked) === js(endOf(en.paused("billing", "Status: BLOCKED — the payment API is down"))) && R.blockedFile === false,
      });
    }

    // ---- R1-HOOKS-1 (fix round 1): the gate's record unwritable on a turn's FIRST stop → the shipped reading, never silent ----------
    // The shipped gate blocks a claim with an unverified tick when the payload's stop_hook_active is false. Under a grant its block is
    // recorded first; a record that can't be written (a folder at the grant's temp twin, the grant held open by another process, a
    // noteGate that throws) keeps that reading: the block stands at stop_hook_active false, never twice in a row (R4 above: true → silent).
    {
      const x = project();
      tick(x, 1, false);
      const claim = "All tasks are done.";
      const R = {};
      const n = session();
      R.noGrant = stop(x, stopPl(x, n, "p-" + n, claim)); // the control: no grant, the shipped block
      const g = granted(x);
      const unblock = blockWrites(g.sid);
      try {
        R.first = stop(x, stopPl(x, g.sid, g.pid, claim)); R.firstFile = grantIn(g.sid);
        // the next stop of that turn (stop_hook_active, the grant's last answer unrecorded): silent, and no push (its counter unwritable)
        R.second = stop(x, stopPl(x, g.sid, g.pid, claim, { stop_hook_active: true })); R.secondFile = grantIn(g.sid);
      } finally { unblock(); }
      const g2 = granted(x);
      const realNote = AP.noteGate;
      try { AP.noteGate = () => { throw new Error("record trouble"); }; R.threw = stop(x, stopPl(x, g2.sid, g2.pid, claim)); } finally { AP.noteGate = realNote; }
      const blocked = (a) => !!a && a.decision === "block" && !!R.noGrant && a.reason === R.noGrant.reason;
      all("1.45 autopilot (R1-HOOKS-1): under a grant whose record can't be written, the evidence gate keeps the shipped reading — a turn's FIRST stop (stop_hook_active false) claiming done with an unverified tick is sent back with the same reason as without a grant (a folder at the grant's temp twin; a noteGate that throws); the next stop of that turn is silent and pushes nothing (got " +
        js(R).slice(0, 1400) + ")", {
        "the control: no grant blocks": () => !!R.noGrant && R.noGrant.decision === "block" && typeof R.noGrant.reason === "string" && R.noGrant.reason !== "",
        "the record unwritable: the block": () => blocked(R.first),
        "…the grant untouched": () => !!R.firstFile && R.firstFile.last === null && R.firstFile.stops === 0,
        "…its next stop silent, no push": () => R.second === null && !!R.secondFile && R.secondFile.last === null && R.secondFile.stops === 0,
        "a noteGate that throws: the block": () => blocked(R.threw),
      });

      // the grant held open by another process with FileShare.Read (Windows: reads work, the rename over it fails — a background shell
      // can do it), the Stop hook as a PROCESS
      if (process.platform !== "win32") skip("1.45 autopilot (R1-HOOKS-1): the grant held open by another process (FileShare.Read) — the block stands", "a file held open blocks no rename on POSIX");
      else {
        const { spawn, spawnSync } = require("child_process");
        const g3 = granted(x);
        const ps = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
          "$f = [System.IO.File]::Open($env:DSD_TEST_HELD, 'Open', 'Read', 'Read'); [Console]::Out.WriteLine('HELD'); [Console]::Out.Flush(); [void][Console]::In.ReadLine(); $f.Close()"],
          { env: { ...process.env, DSD_TEST_HELD: fileOf(g3.sid) }, stdio: ["pipe", "pipe", "ignore"], windowsHide: true });
        const held = await new Promise((resolve) => {
          let buf = "";
          const t = setTimeout(() => resolve(false), 30000);
          ps.stdout.on("data", (c) => { buf += c; if (buf.includes("HELD")) { clearTimeout(t); resolve(true); } });
          ps.on("error", () => { clearTimeout(t); resolve(false); });
          ps.on("exit", () => { clearTimeout(t); resolve(buf.includes("HELD")); });
        });
        let proc = null, renamed = null;
        if (held) {
          const r = spawnSync(process.execPath, [STOP_FILE], { input: js(stopPl(x, g3.sid, g3.pid, claim)), env, cwd: x.p, encoding: "utf8", timeout: 60000, windowsHide: true });
          try { proc = r.stdout ? JSON.parse(r.stdout) : null; } catch { proc = { raw: r.stdout }; }
          // the lock really refuses the rename (non-vacuity: a write of the grant from here fails too)
          const probe = fileOf(g3.sid) + ".probe.tmp";
          try { fs.writeFileSync(probe, "{}"); fs.renameSync(probe, fileOf(g3.sid)); renamed = true; } catch { renamed = false; try { fs.unlinkSync(probe); } catch { /* none */ } }
        }
        try { ps.stdin.end("\n"); } catch { /* gone */ }
        await new Promise((resolve) => {
          if (ps.exitCode !== null || ps.signalCode !== null) return resolve();
          const t = setTimeout(() => { try { ps.kill(); } catch { /* gone */ } resolve(); }, 15000);
          ps.on("exit", () => { clearTimeout(t); resolve(); });
        });
        if (!held) skip("1.45 autopilot (R1-HOOKS-1): the grant held open by another process (FileShare.Read) — the block stands", "PowerShell could not hold the file here");
        else ok(renamed === false && blocked(proc),
          "1.45 autopilot (R1-HOOKS-1): the grant held open by another process with FileShare.Read (its rename refused) — the Stop hook as a process still sends the first stop's claim back, the shipped reason (got " + js({ renamed, proc }).slice(0, 600) + ")");
      }
    }

    // ---- a grant file that is none: silent, never a throw ----------------------------------------------------------------------
    {
      const x = project();
      const R = {};
      const base = (sid, pid) => ({ v: 1, project: x.p, feature: "billing", away: false, tasks: [1, 2], prompt: pid, bg: [], best: 0, stops: 0, last: null, lang: "en", at: "2026-12-02T00:00:00.000Z" });
      const shape = (key, write) => { const sid = session(), pid = "p-" + sid; write(fileOf(sid), base(sid, pid)); R[key] = stop(x, stopPl(x, sid, pid, "Shall I go on?")); };
      shape("valid", (f, g) => fs.writeFileSync(f, js(g))); // the control: a hand-made grant pushes
      shape("folder", (f) => fs.mkdirSync(f));
      shape("big", (f, g) => fs.writeFileSync(f, js({ ...g, pad: "x".repeat(64 * 1024) })));
      shape("badJson", (f) => fs.writeFileSync(f, "{not json"));
      shape("v2", (f, g) => fs.writeFileSync(f, js({ ...g, v: 2 })));
      shape("noTasks", (f, g) => fs.writeFileSync(f, js({ ...g, tasks: [] })));
      let linked = false;
      { const sid = session(), pid = "p-" + sid, target = path.join(tmp, "ap-link-target-" + sid + ".json");
        fs.writeFileSync(target, js(base(sid, pid)));
        try { fs.symlinkSync(target, fileOf(sid), "file"); linked = true; } catch { /* no links here */ }
        if (linked) R.link = stop(x, stopPl(x, sid, pid, "Shall I go on?")); }
      all("1.45 autopilot: a grant file that is a folder, over 64 KB, no JSON, of another version or no covered task is no grant: the Stop says nothing, never a throw (a hand-made valid one pushes) (got " + js(R).slice(0, 800) + ")", {
        "the control pushes": () => !!ctxOf(R.valid),
        "each other shape is silent": () => ["folder", "big", "badJson", "v2", "noTasks"].every((k) => R[k] === null),
      });
      if (linked) ok(R.link === null && !!ctxOf(R.valid), "1.45 autopilot: a grant file that is a LINK is no grant — never read through it, while the same grant as a regular file pushes (got " + js([R.link, !!ctxOf(R.valid)]) + ")");
      else skip("1.45 autopilot: a grant file that is a link is no grant", "no file link could be made here");
    }

    // ---- the refresh waits while an agent runs (§2.4), and never on a turn sent on --------------------------------------------------
    {
      const x = project();
      const R = {};
      const stamped = () => fs.existsSync(STAMP(x));
      // no grant: an agent running → the stamp stays; nothing running → refreshed
      S.markRoadmapStale(x.p); const n = session();
      stop(x, stopPl(x, n, "p-" + n, "Waiting.", { background_tasks: [{ id: "rv-1", type: "subagent", agent_type: "dev-spec-driven:spec-reviewer" }] })); R.agentKept = stamped();
      stop(x, stopPl(x, n, "p-" + n, "Done for now.")); R.refreshed = !stamped();
      // a pushed turn keeps it; a turn the autopilot ends refreshes it
      const g = granted(x);
      S.markRoadmapStale(x.p); R.push = !!ctxOf(stop(x, stopPl(x, g.sid, g.pid, "Shall I go on?"))); R.pushKept = stamped();
      R.paused = stop(x, stopPl(x, g.sid, g.pid, "Status: NEEDS_CONTEXT — which card network?", { stop_hook_active: true })); R.pausedRefreshed = !stamped();
      all("1.45 autopilot / §2.4: ROADMAP.md / SPECS.md left stale are refreshed on a stop that ends the turn with no agent running — never under a running agent (its review would read a rewritten tracked file), never on a pushed turn; a turn the autopilot ends refreshes (got " + js(R) + ")", {
        "an agent runs: kept": () => R.agentKept === true,
        "nothing runs: refreshed": () => R.refreshed === true,
        "pushed: kept": () => R.push === true && R.pushKept === true,
        "ended: refreshed": () => !!R.paused && typeof R.paused.systemMessage === "string" && R.pausedRefreshed === true,
      });
    }

    // ---- away: the AskUserQuestion deny needs an away grant of this turn, and the approval guard on (1.45: at deny; 1.46: ask too) ---
    // 1.46 (B1): away is refused only at off — at ask the approval hook raises the away turn's asks to deny (awayRaise, below).
    {
      const xd = project({ guard: "deny" }), xa = project({ guard: "ask" }), xp = project({ guard: "deny", lang: "pt" }), xo = project();
      const R = {};
      const aw = granted(xd, "/executeTask billing --autopilot away");
      R.grant = { out: aw.out, file: grantIn(aw.sid) };
      R.deny = askOut(ask(aw.sid, aw.pid));
      R.otherTool = (() => { try { return AP.decide(js(ask(aw.sid, aw.pid, { tool_name: "Bash", tool_input: { command: "ls" } }))); } catch (e) { return { threw: String(e.message) }; } })();
      R.malformed = ["{not json", "[]", "", js({ hook_event_name: "PreToolUse" })].map(askOut);
      R.foreign = askOut(ask(aw.sid, "another-prompt")); R.foreignFile = fs.existsSync(fileOf(aw.sid));
      const plain = granted(xd);
      R.notAway = askOut(ask(plain.sid, plain.pid));
      const nobody = session();
      R.noGrant = askOut(ask(nobody, "p-" + nobody));
      const atAsk = granted(xa, "/executeTask billing --autopilot away");
      R.atAsk = { out: atAsk.out, file: grantIn(atAsk.sid) };
      R.atAskDeny = askOut(ask(atAsk.sid, atAsk.pid));
      const atOff = granted(xo, "/executeTask billing --autopilot away");
      R.atOff = { out: atOff.out, file: fs.existsSync(fileOf(atOff.sid)) };
      const pt = granted(xp, "/executeTask billing --autopilot away");
      R.pt = askOut(ask(pt.sid, pt.pid));
      const deny = (lang) => ({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: A(lang).awayDeny() } });
      const awayGuards = ["en", "pt", "pt-BR", "es"].map((l) => A(l).awayGuard());
      all("1.45 / 1.46 autopilot (away): with the approval guard on — at deny, and (1.46) at ask — `--autopilot away` grants away mode and AskUserQuestion is refused in this turn (the reason in the feature's language) — never without away, in another turn (that removes the grant), without a grant, for another tool or a malformed payload; with the guard off, away is refused, and the refusal runs `init --approval-guard ask` (got " +
        js(R).slice(0, 1500) + ")", {
        "the away grant": () => !!R.grant.file && R.grant.file.away === true && R.grant.out.systemMessage === A("en").on("billing", "#1, #2", true),
        "the deny": () => js(R.deny) === js(deny("en")),
        "PT": () => js(R.pt) === js(deny("pt")),
        "another tool, malformed: silent": () => R.otherTool === null && R.malformed.every((r) => r === null),
        "another turn: silent, removed": () => R.foreign === null && R.foreignFile === false,
        "no away, no grant: silent": () => R.notAway === null && R.noGrant === null,
        "1.46 the guard at ask: granted, away": () => !!R.atAsk.file && R.atAsk.file.away === true && !!R.atAsk.out && R.atAsk.out.systemMessage === A("en").on("billing", "#1, #2", true),
        "1.46 …and its question refused": () => js(R.atAskDeny) === js(deny("en")),
        "the guard off: refused, no grant": () => js(R.atOff.out) === js({ systemMessage: A("en").refused(A("en").awayGuard(), false), additionalContext: A("en").refused(A("en").awayGuard(), true) }) && R.atOff.file === false,
        "1.46 the refusal runs init --approval-guard ask (en / pt / pt-BR / es)": () => awayGuards.every((t) => /init --approval-guard ask \(/.test(t) && !/--approval-guard deny/.test(t)),
        // (1.46 fix round 1, R1-PROSE-02: never "an ask is refused" — the raise refuses what the guard would ask about; fix round 2,
        // R2-REST-01: a command too long to read is refused too — too-long takes the level —, and what asks even at deny — the hook's own
        // deadline, a payload cut short, a command whose form it can't follow — still asks and waits for an answer, whoever gives it)
        "1.46 the refusal says what still asks while away (en / pt / pt-BR / es)": () => [
          /every approval it would ask you about is refused as at deny, a command too long to read too; what it asks about even at deny — its own deadline, a call that reached it cut short, a command whose form it can't follow — still asks and waits for an answer\)/,
          /cada aprovação que o guarda pediria é recusada como em deny, também um comando demasiado longo para ele ler; o que ele pergunta mesmo em deny — o seu próprio prazo, uma chamada que lhe chegou cortada, um comando cuja forma ele não consegue seguir — continua a perguntar e fica à espera de resposta\)/,
          /cada aprovação que o guarda pediria é recusada como em deny, também um comando longo demais para ele ler; o que ele pergunta mesmo em deny — o seu próprio prazo, uma chamada que lhe chegou cortada, um comando cuja forma ele não consegue seguir — continua a perguntar e fica aguardando resposta\)/,
          /cada aprobación que la guardia pediría se rechaza como en deny, también un comando demasiado largo para leerlo; lo que pregunta incluso en deny — su propio plazo, una llamada que le llegó cortada, un comando cuya forma no puede seguir — sigue preguntando y espera una respuesta\)/,
        ].every((re, i) => re.test(awayGuards[i] || "")),
      });
    }

    // ---- 1.46 (AUTO, B1): awayRaise — the approval hook's reading of an away grant (CRITIQUE-AUTO §5) -----------------------------
    // The approval hook ENFORCES (it fails closed), so it never reads the grant through grantOf — the autopilot's fail-open reader,
    // whose prompt_id compare REMOVES a grant of another turn (a background agent of the launch turn after a carry-over would have
    // ended the autopilot without a word, and got ask instead of the raise). awayRaise reads the SESSION's grant alone: an away grant →
    // true whatever the payload's prompt_id, and never removed; no away, no grant, another session, no session, a grant file that is
    // none → false, never a throw. Without a grant: ONE lstat on its path, nothing else.
    {
      const xa = project({ guard: "ask" });
      const R = {};
      const raise = (pl) => { try { return typeof AP.awayRaise === "function" ? AP.awayRaise(pl) : "no awayRaise"; } catch (e) { return { threw: String(e && e.message) }; } };
      const aw = granted(xa, "/executeTask billing --autopilot away");
      const awGrant = grantIn(aw.sid);
      R.same = raise({ session_id: aw.sid, prompt_id: aw.pid, hook_event_name: "PreToolUse", tool_name: "Bash" });
      R.sub = raise({ session_id: aw.sid, prompt_id: aw.pid, agent_id: "a-1", agent_type: "dev-spec-driven:spec-implementer" });
      R.other = raise({ session_id: aw.sid, prompt_id: "another-prompt", agent_id: "a-2", agent_type: "dev-spec-driven:spec-implementer" });
      R.otherKept = grantIn(aw.sid);
      R.noPid = raise({ session_id: aw.sid });
      const plain = granted(xa);
      R.notAway = raise({ session_id: plain.sid, prompt_id: plain.pid });
      const nobody = session();
      R.none = raise({ session_id: nobody, prompt_id: "p" });
      R.otherSession = raise({ session_id: session(), prompt_id: aw.pid });
      // no session id: an away grant planted where a missing id would hash ("null", "undefined") is never read
      for (const s of ["null", "undefined"]) { sids.push(s); fs.writeFileSync(fileOf(s), js({ ...awGrant, prompt: "p" })); }
      R.noSession = [raise({ prompt_id: "p" }), raise({ session_id: null }), raise({ session_id: "" }), raise({ session_id: "  " }), raise({ session_id: 7 })];
      R.planted = raise({ session_id: "null", prompt_id: "p" }); // the control: the planted grant reads as one under its own id
      // a grant file that is none
      const bad = (write) => { const sid = session(); write(fileOf(sid)); return raise({ session_id: sid, prompt_id: "p-" + sid }); };
      R.badJson = bad((f) => fs.writeFileSync(f, "{"));
      R.folder = bad((f) => fs.mkdirSync(f));
      R.v2 = bad((f) => fs.writeFileSync(f, js({ ...awGrant, v: 2 })));
      R.awayText = bad((f) => fs.writeFileSync(f, js({ ...awGrant, away: "true" })));
      R.big = bad((f) => fs.writeFileSync(f, js({ ...awGrant, pad: "x".repeat(64 * 1024) })));
      const cs = session();
      R.calls = fsCalls(fileOf(cs), () => { R.countAnswer = raise({ session_id: cs, prompt_id: "p" }); });
      all("1.46 autopilot (awayRaise): the approval hook's reading of an away grant — the session's grant alone: true for this turn, a subagent, another prompt_id (never removing it) or none; false without away, without a grant, for another session, without a session id (a grant planted where a missing id would hash is never read) or for a grant file that is none, never a throw; without a grant ONE lstat on its path, nothing else (got " +
        js(R).slice(0, 1500) + ")", {
        "exported": () => typeof AP.awayRaise === "function",
        "an away grant of this session: true — this turn, a subagent, another prompt_id, none": () => [R.same, R.sub, R.other, R.noPid].every((v) => v === true),
        "…another prompt_id never removes it": () => !!R.otherKept && R.otherKept.prompt === aw.pid && R.otherKept.away === true,
        "no away, no grant, another session: false": () => R.notAway === false && R.none === false && R.otherSession === false,
        "no session id: false, never a throw": () => R.noSession.every((v) => v === false) && R.planted === true,
        "a grant file that is none: false": () => [R.badJson, R.folder, R.v2, R.awayText, R.big].every((v) => v === false),
        "without a grant: one lstat, nothing else": () => R.countAnswer === false && js(R.calls) === js({ lstatSync: 1 }),
      });
    }

    // ---- 1.46 (AUTO, B1): the raise — an away grant turns the approval hook's ask into deny (CRITIQUE-AUTO DECISIONS 3 / 6) -----------
    // The approval hook in this process (hookIn: decide, the worker's share). An ask can be answered while nobody watches (a
    // PermissionRequest hook, --permission-prompt-tool, an SDK host's callback); a PreToolUse deny ends the call before any of them. The
    // raise reads the SESSION's grant (awayRaise): this turn, a subagent of it, a background agent still stamped with the launch turn
    // after a carry-over (H1) — deny, and the grant kept. Stricter only: no away → ask, off → silent, deny → deny, a call no approval →
    // silent. Grants written by hand (as the grant line writes them) where a row reads the hook alone.
    const APPROVAL_FILE = path.join(HOOKS, "approval-hook.js");
    const CLI = path.join(__dirname, "..", "cli", "dev-spec.js").split(path.sep).join("/");
    const APPROVE = `node "${CLI}" approve billing tasks`, GUARD_OFF = `node "${CLI}" init --approval-guard off`;
    const MCP_APPROVE = "mcp__plugin_dev-spec-driven_spec-driven__spec_approve";
    const SUB = { agent_id: "a-c", agent_type: "dev-spec-driven:spec-implementer" };
    const handAway = (x, sid, pid, o) => fs.writeFileSync(fileOf(sid), js({ v: 1, project: x.p, feature: "billing", away: true, tasks: [1, 2], prompt: pid, bg: [],
      best: 0, stops: 0, last: null, lang: "en", at: "2026-12-04T00:00:00.000Z", ...(o || {}) }));
    const preTool = (x, sid, pid, tool, ti, extra) => js({ session_id: sid, hook_event_name: "PreToolUse", cwd: x.p, prompt_id: pid, tool_name: tool, tool_input: ti, ...(extra || {}) });
    const verdict = (x, input, cwd) => { const r = hookIn(APPROVAL_FILE, { input, env, cwd: cwd || x.p }); try { return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "silent"; } catch { return "unparsed"; } };
    const bash = (x, sid, pid, command, extra) => verdict(x, preTool(x, sid, pid, "Bash", { command }, extra));
    // the decision with its reason (the text the model reads for a deny, the user for an ask)
    const said = (x, input) => { const r = hookIn(APPROVAL_FILE, { input, env, cwd: x.p }); try { const o = JSON.parse(r.stdout).hookSpecificOutput; return { d: o.permissionDecision, r: o.permissionDecisionReason || "" }; } catch { return { d: "silent", r: "" }; } };
    // the raised deny's closing clause (1.46, item 8); a tree without it reads one sentinel string, so its rows fail by label
    const raisedText = (l, held) => { try { return S.msg(l).approvalGuard.awayRaised(held); } catch { return "(no awayRaised on this tree)"; } };
    // every kind of call the guard asks about at ask: an approval (the main agent, a subagent, the MCP tool), a guard-down, a hand edit
    const calls = (x, sid, pid) => ({
      main: bash(x, sid, pid, APPROVE),
      sub: bash(x, sid, pid, APPROVE, SUB),
      mcp: verdict(x, preTool(x, sid, pid, MCP_APPROVE, { name: "billing", phase: "tasks", projectDir: x.p })),
      guardDown: bash(x, sid, pid, GUARD_OFF),
      edit: verdict(x, preTool(x, sid, pid, "Edit", { file_path: path.join(x.p, ".specs", "roadmap.json"), old_string: "\"meta\"", new_string: "\"meta\"" })),
    });
    const every = (o, d) => Object.values(o).every((v) => v === d);
    {
      const xa = project({ guard: "ask" }), xo = project(), xd = project({ guard: "deny" });
      const R = {};
      // B1-2: the user's own away grant line at ask, then every kind of call of this turn
      const aw = granted(xa, "/executeTask billing --autopilot away");
      const before = js(grantIn(aw.sid));
      R.away = calls(xa, aw.sid, aw.pid);
      R.kept = js(grantIn(aw.sid)) === before && before !== "null";
      // the controls: the same calls with no grant, and under a grant without away
      const nobody = session();
      R.noGrant = calls(xa, nobody, "p-" + nobody);
      const plain = granted(xa);
      R.notAway = calls(xa, plain.sid, plain.pid);
      // B1-3: an away grant of ANOTHER prompt_id (a hook-missed human prompt, a launch turn's agent): deny, the grant kept
      const s3 = session();
      handAway(xa, s3, "T1");
      R.otherPid = bash(xa, s3, "T9", APPROVE);
      R.otherKept = (grantIn(s3) || {}).prompt === "T1";
      // off stays off, deny stays deny, a call that is no approval stays silent (a read too — and it keeps the grant)
      const so = session(); handAway(xo, so, "p-" + so);
      R.off = calls(xo, so, "p-" + so);
      const sd = session(); handAway(xd, sd, "p-" + sd);
      R.deny = calls(xd, sd, "p-" + sd);
      R.npmTest = bash(xa, aw.sid, aw.pid, "npm test");
      R.read = bash(xa, aw.sid, aw.pid, "cat .specs/billing/tasks.md");
      R.readKept = js(grantIn(aw.sid)) === before;
      all("1.46 autopilot (B1, the raise): under the user's away grant at ask, every call the approval guard asks about — an approval by the main agent, a subagent or the MCP tool, a guard-down, a hand edit of roadmap.json — is refused (deny), the grant untouched; an away grant of another prompt_id raises too and stays; without a grant or without away they ask, at off they are silent, at deny refused; npm test and a read stay silent (got " +
        js(R).slice(0, 1500) + ")", {
        "away at ask: every call denied": () => every(R.away, "deny"),
        "…the grant untouched": () => R.kept === true,
        "the controls: no grant, no away — ask": () => every(R.noGrant, "ask") && every(R.notAway, "ask"),
        "another prompt_id: deny, the grant kept": () => R.otherPid === "deny" && R.otherKept === true,
        "off: silent; deny: deny": () => every(R.off, "silent") && every(R.deny, "deny"),
        "no approval: silent, the grant kept": () => R.npmTest === "silent" && R.read === "silent" && R.readKept === true,
      });
    }

    // H1 (CRITIQUE-AUTO §5.3): a parallel wave held at the Stop (agents B and C), B's report carries the grant to a new turn T2; C, still
    // stamped with the launch turn T1, then runs an approval → deny, and a .specs read → silent — the grant stays T2's and T2's Stop
    // pushes. (Read through grantOf, the approval hook asked and REMOVED the grant: the autopilot ended without a word.)
    {
      const xa = project({ guard: "ask" });
      const R = {};
      const sid = session();
      handAway(xa, sid, "T1");
      const note = (id) => `<task-notification>\n<task-id>${id}</task-id>\n<tool-use-id>toolu_01xh1</tool-use-id>\n<status>completed</status>\n<summary>Agent "implement" completed</summary>\n<result>DONE</result>\n</task-notification>`;
      R.hold = stop(xa, stopPl(xa, sid, "T1", "Dispatched two implementers.", { background_tasks: [{ id: "agentB", type: "subagent" }, { id: "agentC", type: "subagent" }] }));
      R.held = (grantIn(sid) || {}).bg;
      R.carry = onPrompt(ups(xa, sid, "T2", note("agentB")));
      R.carried = (grantIn(sid) || {}).prompt;
      R.cApprove = bash(xa, sid, "T1", APPROVE, SUB);
      R.afterApprove = (grantIn(sid) || {}).prompt;
      R.cRead = bash(xa, sid, "T1", "cat .specs/billing/tasks.md", SUB);
      R.afterRead = (grantIn(sid) || {}).prompt;
      R.push = !!ctxOf(stop(xa, stopPl(xa, sid, "T2", "Shall I go on?")));
      all("1.46 autopilot (H1): a parallel wave held at the Stop, B's report carries the grant to T2; agent C, still stamped with the launch turn T1, runs an approval → deny and a .specs read → silent, the grant stays T2's and T2's Stop still pushes (got " + js(R).slice(0, 900) + ")", {
        "held, carried to T2": () => R.hold === null && js(R.held) === js(["agentB", "agentC"]) && R.carry === null && R.carried === "T2",
        "C's approval: deny, the grant kept": () => R.cApprove === "deny" && R.afterApprove === "T2",
        "C's read: silent, the grant kept": () => R.cRead === "silent" && R.afterRead === "T2",
        "T2's Stop pushes": () => R.push === true,
      });
    }

    // Two candidate projects (decide judges the strictest first, then each other one with ITS level and meta): an outer project without
    // dev-guardian's check, an inner one whose check runs it, an agent's write of the inner .guardian/baseline.json from the outer folder —
    // the outer judges nothing (no check), the inner one does. Inner at ask (outer at deny): asked without away, refused under it — every
    // level at ask is raised, not only the strictest. Inner at off (outer at ask): silent under away too — an off is never raised, even
    // beside an ask. And FX2's ask (a folder git runs in that the reader can't place, `git -C "$D"`, from a project at off): raised too.
    {
      const nest = (outerGuard, innerGuard) => {
        const outer = path.join(tmp, "proj-ap-nest-" + ++seq), inner = path.join(outer, "sub");
        S.initProject(outer, [], "en", outerGuard ? { approvalGuard: outerGuard } : {});
        S.initProject(inner, [], "en", innerGuard ? { guardian: true, approvalGuard: innerGuard } : { guardian: true });
        const xo = { p: outer }, file = path.join(inner, ".guardian", "baseline.json");
        const write = (sid) => said(xo, preTool(xo, sid, "p-" + sid, "Write", { file_path: file, content: "{}" }));
        const nobody = session(), sa = session();
        handAway(xo, sa, "p-" + sa);
        const n = write(nobody), a = write(sa);
        // (item 8) the inner's refusal is judged from its own level (not the strictest's): it says ask, raised while away
        return { noGrant: n.d, away: a.d, raisedWhy: a.r.endsWith(" " + raisedText("en", null)) && !a.r.includes("(meta.approvalGuard: deny.)") };
      };
      const R = { innerAsk: nest("deny", "ask"), innerOff: nest("ask", null) };
      const xo = project(), nobody = session(), sa = session();
      handAway(xo, sa, "p-" + sa);
      const UNPLACED = 'git -C "$D" checkout -- .specs/billing/.state.json';
      R.fx2 = { noGrant: bash(xo, nobody, "p-" + nobody, UNPLACED), away: bash(xo, sa, "p-" + sa, UNPLACED) };
      all("1.46 autopilot (B1, two projects; FX2): every level at ask is raised, not only the strictest — an inner project at ask (with dev-guardian's check) beside an outer one at deny (without it): the agent's write of the inner .guardian/baseline.json asks without away, refused under it (its reason: ask, raised while away — never the outer's deny); an inner project at OFF beside an outer one at ask: silent under away too; FX2's ask (git in a folder the reader can't place) from a project at off: refused under away (got " + js(R) + ")", {
        "the inner at ask: ask, then deny": () => R.innerAsk.noGrant === "ask" && R.innerAsk.away === "deny",
        "…its refusal says ask, raised while away (item 8)": () => R.innerAsk.raisedWhy === true,
        "the inner at off: silent, then silent": () => R.innerOff.noGrant === "silent" && R.innerOff.away === "silent",
        "FX2's ask: ask, then deny": () => R.fx2.noGrant === "ask" && R.fx2.away === "deny",
      });
    }

    // The raise's fail mode (the approval hook ENFORCES): a reader that throws — a hooks folder half updated — gives no raise, and the
    // hook answers with the levels as read, never less: an approval at ask still asks, one at deny is still refused. (A throw out of
    // decide would be the worker's error: an ask where deny was due.) The reader is replaced in this process for the two calls.
    {
      const xa = project({ guard: "ask" }), xd = project({ guard: "deny" });
      const sa = session(), sd = session();
      handAway(xa, sa, "p-" + sa); handAway(xd, sd, "p-" + sd);
      const real = AP.awayRaise, R = {};
      AP.awayRaise = () => { throw new Error("autopilot-hook.js half updated"); };
      try { R.ask = bash(xa, sa, "p-" + sa, APPROVE); R.deny = bash(xd, sd, "p-" + sd, APPROVE); } finally { AP.awayRaise = real; }
      R.control = bash(xa, sa, "p-" + sa, APPROVE);
      ok(R.ask === "ask" && R.deny === "deny" && R.control === "deny",
        "1.46 autopilot (B1, fail mode): an away reader that throws gives no raise — the levels as read (at ask: ask, at deny: deny), never a crash's answer; the real reader raises the same call (got " + js(R) + ")");
    }

    // The raised reason (the owner's ruling on item 8): a deny the away grant raised from ask says what happened — the guard is ask (what
    // the roadmap says), refused as at deny while the user's away grant holds, and what lifts it (any message from the user, as the grant
    // line says) — never "(meta.approvalGuard: deny.)", which a user who checks the roadmap finds false. The hook passes the FACT (away);
    // the engine never reads it back from a level: a plain deny at meta deny, with an away grant too, still says deny. An ask under away
    // (a command the guard can't read) reads as at ask, and so does the deadline's ask (knownOf: what the worker tells the main thread).
    {
      const PLAIN = " (meta.approvalGuard: deny.)";
      const R = {};
      for (const l of ["en", "pt"]) {
        const xl = project({ guard: "ask", lang: l }), sl = session();
        handAway(xl, sl, "p-" + sl);
        const cli = said(xl, preTool(xl, sl, "p-" + sl, "Bash", { command: APPROVE }));
        const mcp = said(xl, preTool(xl, sl, "p-" + sl, MCP_APPROVE, { name: "billing", phase: "tasks", projectDir: xl.p }));
        const tail = " " + raisedText(l, null);
        R[l] = { d: [cli.d, mcp.d], raised: cli.r.endsWith(tail) && mcp.r.endsWith(tail), plain: cli.r.includes(PLAIN) || mcp.r.includes(PLAIN) };
      }
      const xd = project({ guard: "deny" }), nobody = session(), sd = session();
      handAway(xd, sd, "p-" + sd);
      const plainOf = (o) => ({ d: o.d, plain: o.r.endsWith(PLAIN), raised: o.r.includes(raisedText("en", null)) });
      R.denyNoGrant = plainOf(said(xd, preTool(xd, nobody, "p-" + nobody, "Bash", { command: APPROVE })));
      R.denyAway = plainOf(said(xd, preTool(xd, sd, "p-" + sd, "Bash", { command: APPROVE })));
      const xa = project({ guard: "ask" }), sa = session();
      handAway(xa, sa, "p-" + sa);
      // a command the guard can't read (an unknown program runs the CLI): asked, never refused — at ask's wording under away
      const unread = said(xa, preTool(xa, sa, "p-" + sa, "Bash", { command: "foo-runner " + APPROVE }));
      R.unread = { d: unread.d, ask: unread.r.includes("(meta.approvalGuard: ask —"), deny: unread.r.includes("meta.approvalGuard: deny") };
      // the engine alone: the MCP server's wording (opts.plain) raised says the same; away at a level that is no deny changes nothing
      const payload = { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: APPROVE } };
      const eng = (level, o) => S.approvalGuardDecision(payload, level, { lang: "en", ...o });
      R.enginePlain = eng("deny", { plain: true, away: true }).reason.endsWith(" " + raisedText("en", null));
      R.engineAsk = eng("ask", { away: true }).decision === "ask" && eng("ask", { away: true }).reason === eng("ask", {}).reason;
      // the deadline's ask: the worker's message once the level is known (decide's onLevel), under away and without it
      const AH = require(APPROVAL_FILE);
      const knownAt = (x, sid) => {
        let k = null;
        const keep = { CLAUDE_PROJECT_DIR: process.env.CLAUDE_PROJECT_DIR, SPEC_PROJECT_DIR: process.env.SPEC_PROJECT_DIR };
        delete process.env.CLAUDE_PROJECT_DIR; delete process.env.SPEC_PROJECT_DIR;
        try { AH.decide(preTool(x, sid, "p-" + sid, "Bash", { command: APPROVE }), { onLevel: (s) => { k = typeof AH.knownOf === "function" ? AH.knownOf(s) : "no knownOf"; } }); } catch (e) { k = "threw: " + String(e && e.message); }
        finally { for (const [n, v] of Object.entries(keep)) if (v !== undefined) process.env[n] = v; }
        return k;
      };
      R.known = { away: knownAt(xa, sa), noGrant: knownAt(xa, nobody), deny: knownAt(xd, sd) };
      const lv = (k, level, guard) => !!k && typeof k === "object" && k.level === level && !!k.meta && k.meta.approvalGuard === guard;
      all("1.46 autopilot (B1, the raised reason — item 8): under the away grant at ask the refusal of an approval (Bash, the MCP tool; en, pt) ends with the guard's level as the roadmap says it, ask, then why it refused — the away grant — and what lifts it, never \"(meta.approvalGuard: deny.)\"; at meta deny the refusal still says deny, with an away grant too; a command the guard can't read is asked at ask's wording; the engine's plain wording raised says the same; the deadline's ask is told ask under away, deny at deny (got " +
        js(R) + ")", {
        "raised, en / pt: deny, ask then the away clause, no deny parenthesis": () => ["en", "pt"].every((l) => js(R[l].d) === js(["deny", "deny"]) && R[l].raised === true && R[l].plain === false),
        "meta deny: still deny, with or without the grant": () => [R.denyNoGrant, R.denyAway].every((o) => o.d === "deny" && o.plain === true && o.raised === false),
        "unreadable under away: asked at ask's wording": () => R.unread.d === "ask" && R.unread.ask === true && R.unread.deny === false,
        "the engine: plain raised, an ask unchanged": () => R.enginePlain === true && R.engineAsk === true,
        "the deadline's ask: ask under away, deny at deny": () => lv(R.known.away, 2, "ask") && lv(R.known.noGrant, 1, "ask") && lv(R.known.deny, 2, "deny"),
      });
    }

    // R1-HOOKS-01 (fix round 1; MF12–MF15): under the away grant the actions are read at the level the project HAS — ask — and the
    // decision taken at the raised one. A no-op `init --approval-guard ask` / spec_init {approvalGuard: "ask"} at ask is silent (it was
    // refused as "a lowering from deny to ask"); a real lowering (ask → off) is still refused, worded from ask to off. The controls: no
    // grant at ask — silent; at meta deny (no grant) the same `init --approval-guard ask` is a lowering from deny, refused.
    {
      const xa = project({ guard: "ask" }), xd = project({ guard: "deny" }), sa = session(), nobody = session();
      handAway(xa, sa, "p-" + sa);
      const INIT_ASK = `node "${CLI}" init --approval-guard ask`, SPEC_INIT = "mcp__plugin_dev-spec-driven_spec-driven__spec_init";
      const R = {
        noopCli: said(xa, preTool(xa, sa, "p-" + sa, "Bash", { command: INIT_ASK })),
        noopMcp: said(xa, preTool(xa, sa, "p-" + sa, SPEC_INIT, { projectDir: xa.p, approvalGuard: "ask" })),
        lowerCli: said(xa, preTool(xa, sa, "p-" + sa, "Bash", { command: GUARD_OFF })),
        lowerMcp: said(xa, preTool(xa, sa, "p-" + sa, SPEC_INIT, { projectDir: xa.p, approvalGuard: "off" })),
        noGrant: said(xa, preTool(xa, nobody, "p-" + nobody, "Bash", { command: INIT_ASK })),
        atDeny: said(xd, preTool(xd, nobody, "p-" + nobody, "Bash", { command: INIT_ASK })),
      };
      const fromAsk = (o) => o.d === "deny" && o.r.includes("from ask to off") && !o.r.includes("from deny");
      all("1.46 autopilot (R1-HOOKS-01): under the away grant at ask a no-op init --approval-guard ask (the CLI, spec_init) is silent — the actions read at ask, never \"a lowering from deny\"; a real lowering to off is refused, from ask to off; without a grant the no-op is silent, at meta deny it is a lowering from deny, refused (got " +
        js(Object.fromEntries(Object.entries(R).map(([k, v]) => [k, { d: v.d, r: v.r.slice(0, 140) }]))) + ")", {
        "away at ask: the no-op, CLI and MCP, silent": () => R.noopCli.d === "silent" && R.noopMcp.d === "silent",
        "away at ask: a lowering to off refused, from ask to off": () => fromAsk(R.lowerCli) && fromAsk(R.lowerMcp),
        "the controls: no grant silent; meta deny refused, from deny to ask": () => R.noGrant.d === "silent" && R.atDeny.d === "deny" && R.atDeny.r.includes("from deny to ask"),
      });
    }

    // B1-floor / B1-off (INTEGRATION §3.1): the level the grant and the raise read is the EFFECTIVE one — the tracked roadmap.json and the
    // repository's record (RATCHET's floor), max. A project tracked off whose record holds ask: away is granted and the approval is refused
    // under it (asked without away, the record's clause); a project off on both: away refused. And the order in the hook's source: the floor
    // read in rawLevel, the raise after FX1 / FX2's line and before onLevel — the one reader, never grantOf.
    {
      const cfg = path.join(tmp, "ap-none.gitconfig");
      fs.writeFileSync(cfg, "");
      const genv = {};
      for (const [k, v] of Object.entries(process.env)) if (!/^GIT_/i.test(k)) genv[k] = v;
      Object.assign(genv, { GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0" });
      const gitInit = (dir) => { try { return require("child_process").spawnSync("git", ["init", "-q"], { cwd: dir, env: genv, encoding: "utf8", windowsHide: true }).status === 0; } catch { return false; } };
      const xf = project(), xn = project();
      if (!gitInit(xf.p) || !gitInit(xn.p)) skip("1.46 autopilot (B1-floor / B1-off): away and the raise read the effective level", "no git on this machine");
      else {
        // the record at ask (the user's own init), then the tracked roadmap.json rolled back to off (as a checkout of an older one)
        S.initProject(xf.p, ["core"], "en", { approvalGuard: "ask" });
        const rf = path.join(xf.p, ".specs", "roadmap.json"), rm = JSON.parse(fs.readFileSync(rf, "utf8"));
        delete rm.meta.approvalGuard;
        fs.writeFileSync(rf, JSON.stringify(rm, null, 2));
        const R = { state: S.approvalGuardState(xf.p) };
        const g = granted(xf, "/executeTask billing --autopilot away");
        R.granted = (grantIn(g.sid) || {}).away === true;
        const raisedFloor = said(xf, preTool(xf, g.sid, g.pid, "Bash", { command: APPROVE }));
        R.away = raisedFloor.d;
        // (item 8) the raised deny names what holds the ask: the record's clause, then why it refused
        R.awayHeld = raisedFloor.r.endsWith(" " + raisedText("en", S.msg("en").approvalGuard.held("ask", "off")));
        const nobody = session();
        const r = hookIn(APPROVAL_FILE, { input: preTool(xf, nobody, "p-" + nobody, "Bash", { command: APPROVE }), env, cwd: xf.p });
        try { const o = JSON.parse(r.stdout).hookSpecificOutput; R.noGrant = o.permissionDecision; R.held = /held by this repository's record/.test(o.permissionDecisionReason); } catch { R.noGrant = "silent"; }
        const off = granted(xn, "/executeTask billing --autopilot away");
        R.offRefused = !fs.existsSync(fileOf(off.sid)) && !!off.out && off.out.systemMessage === A("en").refused(A("en").awayGuard(), false);
        all("1.46 autopilot (B1-floor / B1-off): a project tracked off whose repository's record holds ask (RATCHET's floor) — away granted, an approval under it refused (its reason: the record's clause for ask, then why it refused), asked without away (the record's clause); a project off on both — away refused (got " + js(R) + ")", {
          "the effective level: ask, held, tracked off": () => R.state.level === "ask" && R.state.tracked === "off" && R.state.held === true,
          "away granted on the floor": () => R.granted === true,
          "the raise: deny; no grant: ask, the record's clause": () => R.away === "deny" && R.noGrant === "ask" && R.held === true,
        "…the raised deny: the record's clause for ask, then why it refused (item 8)": () => R.awayHeld === true,
          "off on both: away refused": () => R.offRefused === true,
        });
      }
      const src = fs.readFileSync(APPROVAL_FILE, "utf8");
      const body = src.slice(src.indexOf("function decide(raw"), src.indexOf("function needsDecision("));
      const raw = src.slice(src.indexOf("function rawLevel("), src.indexOf("function trackedLevel("));
      const at = { levels: body.indexOf("levelsOf(cands)"), fx: body.indexOf("&& s.level < 1) s.level = 1;"), raise: body.indexOf(".awayRaise(payload)"), onLevel: body.indexOf("  tell(s);") }; // (1.57: tell — decide's one way to onLevel)
      all("1.46 autopilot (B1-order): in the approval hook's source the floor is read in rawLevel (ratchetFloorRaw) before the levels are known, and the raise comes after FX1 / FX2's line and before onLevel — the one call of awayRaise, never grantOf (got " + js(at) + ")", {
        "rawLevel reads the floor": () => /\bP\.ratchetFloorRaw\(dir\)/.test(raw) && /levelsOf = \(dirs\) => dirs\.map\(\(d\) => Object\.assign\(\{ dir: d \}, rawLevel\(d\)\)\)/.test(src),
        "levels → FX1 / FX2 → the raise → onLevel": () => at.levels > 0 && at.fx > at.levels && at.raise > at.fx && at.onLevel > at.raise,
        "one awayRaise call, no grantOf": () => src.split(".awayRaise(").length === 2 && !/\bgrantOf\s*\(/.test(src),
      });
    }

    // ---- 1.46 (AUTO, lesson 16): the chain's new model-facing texts admit nothing --------------------------------------------------
    // awayGuard (the refusal the model relays — refused(why, true) ends "Tell the user."), offContext (the model's context at an end) and
    // awayRaised (item 8: the close of the approval hook's deny the away grant raised — the model reads that reason) reach the model, which may quote them in its closing message: an admission is message-wide, so one that admitted would silence the
    // evidence gate on every done claim around it. The table is every key the chain changed × en / pt / pt-BR / es, each a text of its
    // own and the round's own wording; each alone is no claim and no admission, and after a done claim with a tick lacking evidence the
    // gate still sends the message back.
    {
      const x = project();
      tick(x, 1, false);
      const LANGS = ["en", "pt", "pt-BR", "es"];
      const RAISED = { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: APPROVE } };
      const TABLE = { awayGuard: (T) => T.refused(T.awayGuard(), true), offContext: (T) => T.offContext(),
        awayRaised: (T, l) => S.approvalGuardDecision(RAISED, "deny", { lang: l, away: true }).reason };
      const REPORT = { en: /report/, pt: /relatório/, "pt-BR": /relatório/, es: /informe/ };
      // the raised deny's close (item 8), read against the ruling itself, never only against the key it comes from: the guard is ask,
      // never the deny parenthesis, and what lifts it — any message from the user
      const LIFT = { en: /any message from the user ends it/, pt: /qualquer mensagem do utilizador termina/, "pt-BR": /qualquer mensagem do usuário termina/, es: /cualquier mensaje del usuario termina/ };
      const raisedRight = (r) => r.line.endsWith(" " + raisedText(r.l, null)) && r.line.includes(" (meta.approvalGuard: ask.) ") && !r.line.includes("(meta.approvalGuard: deny.)") && LIFT[r.l].test(r.line);
      const rows = [];
      for (const l of LANGS) for (const [k, f] of Object.entries(TABLE)) { let line = ""; try { line = f(A(l), l); } catch { line = ""; } rows.push({ l, k, line }); }
      const claim = "All tasks are done.";
      const gate = (m) => { const r = S.stopCheck(x.p, { message: m }); return { block: r.block, why: r.why }; };
      const control = gate(claim);
      const res = rows.map((r) => ({ l: r.l, k: r.k, alone: S.stopClaims(r.line), withClaim: gate(claim + "\n\n" + r.line), after: gate(r.line + "\n\n" + claim) }));
      const sentBack = (g) => g.block === true && g.why === "unverified";
      all("1.46 autopilot (lesson 16): every model-facing text the chain changed — awayGuard as the model relays it, offContext, the raised deny's reason (awayRaised) — in en / pt / pt-BR / es admits nothing and claims nothing; beside a done claim with a tick lacking evidence (before it or after it) the evidence gate still sends the message back (got " +
        js({ control, res: res.filter((r) => r.alone.claim || r.alone.admitted || !sentBack(r.withClaim) || !sentBack(r.after)), rows: rows.map((r) => [r.l, r.k, r.line.slice(0, 60)]) }).slice(0, 1800) + ")", {
        "the table: every changed key × every language, each its own text": () => rows.length === Object.keys(TABLE).length * LANGS.length && rows.every((r) => r.line.length > 40) && new Set(rows.map((r) => r.line)).size === rows.length,
        "the round's wording": () => rows.every((r) => (r.k === "awayGuard" ? /init --approval-guard ask \(/.test(r.line) : r.k === "awayRaised" ? raisedRight(r) : REPORT[r.l].test(r.line))),
        "the control: the claim alone is sent back": () => sentBack(control),
        "alone: no claim, no admission": () => res.every((r) => !r.alone.claim && !r.alone.admitted),
        "beside a done claim: sent back": () => res.every((r) => sentBack(r.withClaim) && sentBack(r.after)),
      });
    }
  } finally {
    for (const sid of sids) {
      for (const f of [fileOf(sid), HU.sessionFlagFile("autopilot-end", sid)]) { try { fs.rmSync(f, { recursive: true, force: true }); } catch { /* gone */ } try { fs.rmSync(tmpOf(f), { recursive: true, force: true }); } catch { /* gone */ } }
    }
  }
};
