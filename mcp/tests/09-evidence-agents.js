"use strict";
// Evidence — the plugin subagents' cost (1.42 S9, report only): engine/agents.js — recordAgentRun (one dispatch's COUNTS → the git-ignored .specs/.execution/agents.jsonl, shape-checked, through the write gate), agentCosts (spec_metrics' project `agents`: one record per id, the later wins, rolled up per role), the metrics lines; AGENT_ROLES = agents/*.md.

const fs = require("fs");
const path = require("path");

exports.run = async ({ all, eq, rpc, payload, skip, S, tmp, root, __dirname }) => {
  const E = require(path.join(__dirname, "lib", "engine", "index.js"));
  const js = JSON.stringify;
  const M = S.msg("en").metrics;
  const logOf = (p) => path.join(p, ".specs", ".execution", "agents.jsonl");
  const lines = (p) => { try { return fs.readFileSync(logOf(p), "utf8").split("\n").filter(Boolean); } catch { return []; } };
  const project = (name) => { const p = path.join(tmp, name); S.initProject(p, ["core"], "en"); return p; };
  // a dispatch as the observe hook hands it over (real-shaped counts: a reviewer's transcript, deduped per message id)
  const run = (over) => Object.assign({ agent: "dev-spec-driven:spec-reviewer", id: "agent-a1b2c3d4e5f6a7b8c", model: "claude-opus-4-5",
    turns: 31, tools: 24, tokens: { in: 1520, out: 18340, cacheRead: 812400, cacheWrite: 64210 }, truncated: false }, over || {});
  const KEYS = ["agent", "id", "model", "turns", "tools", "tokens", "truncated"];

  { // recordAgentRun: one line of counts — the plugin prefix dropped, only the documented keys (a transcript's text, the prompt, its path
    // never stored), the folder ignoring itself; any count, id, agent or flag of the wrong shape refuses the whole run and writes nothing;
    // a model that is no model id (Claude Code's own `<synthetic>` — the last model of 62 of 3,000 real transcripts —, a sentence, a
    // number) is left out and the run kept
    const p = project("proj-ag-record");
    const r = S.recordAgentRun(p, run({ prompt: "Review task 3 of .specs/billing/ — the diff is…", transcript: "C:/Users/x/.claude/projects/a/agent-a1.jsonl", agentType: "spec-reviewer", feature: "billing" }));
    const written = lines(p).map((l) => JSON.parse(l));
    const bad = {
      agent: [undefined, "spec-writer", "general-purpose", "dev-spec-driven:spec-writer", "Spec-Reviewer", "dev-spec-driven:dev-spec-driven:spec-reviewer"],
      id: [undefined, "", "../agent-x", "agent x", "a".repeat(65), 7],
      turns: [-1, 1.5, "31", NaN, Infinity, 2 ** 53],
      tools: [undefined, -2],
      tokens: [undefined, null, { in: 1, out: 2, cacheRead: 3 }, { in: 1, out: -2, cacheRead: 3, cacheWrite: 4 }, { in: 1, out: 2, cacheRead: 3.5, cacheWrite: 4 }],
      truncated: [undefined, "no", 0],
    };
    const noIds = ["<synthetic>", "claude opus", "m".repeat(101), 5, "claude-x\nPrompt: review"].map((model, i) => {
      const res = S.recordAgentRun(p, run({ id: "agent-nomodel" + i, model }));
      return res.ok === true && !("model" in JSON.parse(lines(p).pop()));
    });
    const refused = Object.entries(bad).flatMap(([k, vals]) => vals.map((v) => {
      const x = run();
      if (v === undefined) delete x[k]; else x[k] = v;
      const res = S.recordAgentRun(p, x);
      return { k, v: v === undefined ? "(absent)" : v, ok: res.ok, code: res.code, invalid: res.invalid };
    }));
    const notRefused = refused.filter((x) => !(x.ok === false && x.code === "invalid-run" && js(x.invalid) === js([x.k])));
    const okModels = ["claude-sonnet-4-5[1m]", "anthropic/claude-haiku-4-5", "claude-opus-4-5-20251101"].map((model) => S.recordAgentRun(p, run({ id: "agent-m" + model.length, model })).ok);
    const noModel = run({ id: "agent-nomodel" });
    delete noModel.model;
    const nm = S.recordAgentRun(p, noModel);
    all("1.42 (S9): recordAgentRun writes one line of counts — the plugin prefix dropped, only {agent, id, model, turns, tools, tokens, truncated} (no prompt, path or text), .execution/ ignoring itself; a field of the wrong shape refuses the run (invalid-run, the field named) and writes nothing; a model that is no model id is left out (got " +
      js({ r, written, notRefused: notRefused.slice(0, 6), noIds, okModels, nm }) + ")", {
      "recorded, its keys exactly the documented ones": () => r.ok === true && r.recorded === ".specs/.execution/agents.jsonl" && written.length >= 1 && js(Object.keys(written[0])) === js(KEYS) &&
        js(written[0]) === js({ agent: "spec-reviewer", id: "agent-a1b2c3d4e5f6a7b8c", model: "claude-opus-4-5", turns: 31, tools: 24,
          tokens: { in: 1520, out: 18340, cacheRead: 812400, cacheWrite: 64210 }, truncated: false }),
      "the folder ignores itself": () => fs.readFileSync(path.join(p, ".specs", ".execution", ".gitignore"), "utf8") === "*\n",
      "every wrong shape refused, naming its field": () => refused.length === 28 && notRefused.length === 0,
      "a model that is no model id: the run kept, the model left out": () => noIds.length === 5 && noIds.every(Boolean),
      "nothing written for the refused; model ids of every real shape kept, an absent model too": () => lines(p).length === 1 + noIds.length + okModels.length + 1 &&
        okModels.every(Boolean) && nm.ok === true && !("model" in JSON.parse(lines(p).pop())) &&
        ["claude-sonnet-4-5[1m]", "anthropic/claude-haiku-4-5", "claude-opus-4-5-20251101"].every((m) => lines(p).some((l) => JSON.parse(l).model === m)),
    });
  }

  { // the plugin's agents: AGENT_ROLES is the set of agents/*.md stems (a new agent, or one renamed, without its role fails here)
    const stems = fs.readdirSync(path.join(root, "agents")).filter((n) => n.endsWith(".md")).map((n) => n.slice(0, -3)).sort();
    eq(E.AGENT_ROLES.slice().sort(), stems, "1.42 (S9): AGENT_ROLES — the roles agents.jsonl takes — are exactly the plugin's agents (agents/*.md stems)");
    // (S9-c) the recorder's hooks.json entry — SubagentStop, the observe hook's, found by its hook file (1.45: never by its place —
    // Claude Code runs an event's hooks in parallel) — matches exactly those agents, plugin-scoped or copied: its alternation IS the
    // stems, and no other name gets through
    const subs = JSON.parse(fs.readFileSync(path.join(root, "hooks", "hooks.json"), "utf8")).hooks.SubagentStop || [];
    const at = subs.findIndex((e) => e.hooks.some((h) => (h.args || []).some((a) => /\/hooks\/observe-hook\.js$/.test(a))));
    const matcher = at >= 0 ? subs[at].matcher : "";
    const alt = (/^\^\(dev-spec-driven:\)\?spec-\(([\w|-]+)\)\$$/.exec(matcher) || [])[1];
    const re = new RegExp(matcher || "^$");
    const others = ["spec-writer", "dev-spec-driven:spec-writer", "spec-critic-x", "xspec-critic", "general-purpose", "Explore", "dev-spec-driven:spec-", "other:spec-reviewer"];
    all("1.42 (S9-c): hooks.json's SubagentStop recorder (the observe hook's entry, found by its hook file) matches exactly the plugin's agents — its alternation is the agents/*.md stems (= AGENT_ROLES), each plugin-scoped or copied, and no other name (got " +
      js({ at, matcher, others: others.filter((n) => re.test(n)) }) + ")", {
      "the entry": () => at >= 0,
      "its alternation: the stems": () => !!alt && js(alt.split("|").map((x) => "spec-" + x).sort()) === js(stems) && js(stems) === js(E.AGENT_ROLES.slice().sort()),
      "each agent, plugin-scoped or copied": () => stems.every((s) => re.test(s) && re.test("dev-spec-driven:" + s)),
      "no other name": () => others.every((n) => !re.test(n)),
    });
  }

  { // (1.45 RO, RS8) the read-only roles are a PROPERTY of the files the hooks already run on, never a list: the agents/*.md stems whose
    // `tools:` hold a tool of the edit guard's matcher (hooks.json PreToolUse, guard-hook.js's entry — the tools that write the
    // project's files) minus the evidence gate's roles (SubagentStop, stop-hook.js's entry — the writers) equal the read-only
    // review's matcher (SubagentStart and SubagentStop, readonly-hook.js's entries, each found by its hook file) and the hook's own
    // RO_ROLES. No description is read (a reword would drop an agent); an agent with no file tool (the critic, the ui-reviewer) is
    // out by the same property; a new agent with a shell is in — the pin fails until the matcher names it.
    const cfg = JSON.parse(fs.readFileSync(path.join(root, "hooks", "hooks.json"), "utf8")).hooks;
    const entry = (ev, file) => (cfg[ev] || []).find((e) => (e.hooks || []).some((h) => (h.args || []).some((a) => String(a).endsWith("/hooks/" + file)))) || {};
    const altOf = (m) => (/^\^\(dev-spec-driven:\)\?spec-\(([\w|-]+)\)\$$/.exec(String(m || "")) || [])[1] || "";
    const stemsOf = (m) => altOf(m).split("|").filter(Boolean).map((x) => "spec-" + x).sort();
    const guardTools = String(entry("PreToolUse", "guard-hook.js").matcher || "").split("|").filter(Boolean);
    const writers = stemsOf(entry("SubagentStop", "stop-hook.js").matcher);
    const agents = Object.fromEntries(fs.readdirSync(path.join(root, "agents")).filter((n) => n.endsWith(".md")).map((n) => {
      const front = (/^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(path.join(root, "agents", n), "utf8")) || ["", ""])[1];
      const field = (k) => ((new RegExp("^" + k + ":[ \\t]*(.*)$", "m")).exec(front) || ["", ""])[1];
      return [n.slice(0, -3), { tools: field("tools").split(",").map((t) => t.trim()).filter(Boolean), description: field("description") }];
    }));
    const roSet = (as) => Object.entries(as).filter(([stem, a]) => a.tools.some((t) => guardTools.includes(t)) && !writers.includes(stem)).map(([s]) => s).sort();
    const RO = require(path.join(root, "hooks", "readonly-hook.js"));
    const withMonitor = roSet({ ...agents, "spec-ui-reviewer": { ...agents["spec-ui-reviewer"], tools: [...((agents["spec-ui-reviewer"] || {}).tools || []), "Monitor"] } });
    const reworded = roSet({ ...agents, "spec-reviewer": { ...agents["spec-reviewer"], description: "Reads the diff and reports what it finds." } });
    const set = roSet(agents);
    all("1.45 RO (RS8): the read-only roles — the agents whose tools hold one of the edit guard's (its hooks.json matcher) minus the evidence gate's roles — are exactly the read-only review's SubagentStart and SubagentStop matcher and the hook's RO_ROLES; Monitor given to the ui-reviewer grows the set, a reworded description leaves it (got " +
      js({ guardTools, writers, set, start: entry("SubagentStart", "readonly-hook.js").matcher, stop: entry("SubagentStop", "readonly-hook.js").matcher, hook: RO.RO_ROLES && RO.RO_ROLES.source, withMonitor, reworded }) + ")", {
      "the inputs read": () => guardTools.includes("Bash") && guardTools.includes("Monitor") && js(writers) === js(["spec-implementer", "spec-simplifier"]) && Object.keys(agents).length >= 6,
      "the set: the reviewer and the verifier": () => js(set) === js(["spec-reviewer", "spec-verifier"]),
      "== SubagentStart's matcher": () => js(stemsOf(entry("SubagentStart", "readonly-hook.js").matcher)) === js(set),
      "== SubagentStop's matcher": () => js(stemsOf(entry("SubagentStop", "readonly-hook.js").matcher)) === js(set),
      "== the hook's RO_ROLES, the same text": () => RO.RO_ROLES.source === entry("SubagentStop", "readonly-hook.js").matcher && RO.RO_ROLES.source === entry("SubagentStart", "readonly-hook.js").matcher,
      "Monitor on the ui-reviewer: in": () => withMonitor.includes("spec-ui-reviewer") && withMonitor.length === set.length + 1,
      "a reworded description: unchanged": () => js(reworded) === js(set),
    });
  }

  { // agentCosts: one record per id — the LATER one in the log wins (a dispatch the stop gate sent back finishes again, its transcript a
    // superset) —, rolled up per role in AGENT_ROLES' order (a prefixed and a copied unprefixed agent are one role); a hand-made line of
    // another shape, another agent or garbage is skipped; a dispatch read only in part is counted in `truncated` and said by its line
    const p = project("proj-ag-costs");
    const tok = (i, o, cr, cw) => ({ in: i, out: o, cacheRead: cr, cacheWrite: cw });
    const runs = [
      run({ id: "agent-r1", turns: 12, tools: 9, tokens: tok(100, 2000, 50000, 4000) }),
      run({ id: "agent-i1", agent: "dev-spec-driven:spec-implementer", model: "claude-sonnet-4-5", turns: 40, tools: 35, tokens: tok(300, 9000, 400000, 20000) }),
      run({ id: "agent-r1", turns: 20, tools: 15, tokens: tok(160, 3100, 90000, 5000) }), // sent back: the same transcript, grown
      run({ id: "agent-i2", agent: "spec-implementer", model: "claude-opus-4-5", turns: 10, tools: 8, tokens: tok(50, 1000, 30000, 2000), truncated: true }),
      run({ id: "agent-c1", agent: "spec-critic", model: "claude-opus-4-5", turns: 3, tools: 2, tokens: tok(20, 900, 10000, 3000) }),
      // (1.42 fix round 1) a dispatch with no model (its last one `<synthetic>`: left out) that called no tool and read no cache — a
      // zero is a count (3 of 4,180 real runs read no cache), and a role's `models` holds only the ids it has
      Object.assign(run({ id: "agent-i3", agent: "spec-implementer", turns: 1, tools: 0, tokens: tok(8, 40, 0, 6200) }), { model: undefined }),
    ];
    const rec = runs.map((x) => S.recordAgentRun(p, x).ok);
    fs.appendFileSync(logOf(p), [js({ agent: "spec-writer", id: "agent-w1", turns: 1, tools: 1, tokens: tok(1, 1, 1, 1), truncated: false }),
      js({ agent: "spec-reviewer", id: "agent-r9", turns: -1, tools: 1, tokens: tok(1, 1, 1, 1), truncated: false }), "{not json", "[1,2]"].join("\n") + "\n");
    const c = S.agentCosts(p);
    const want = { dispatches: 5, roles: {
      "spec-critic": { dispatches: 1, turns: 3, tools: 2, tokens: tok(20, 900, 10000, 3000), truncated: 0, models: ["claude-opus-4-5"] },
      "spec-implementer": { dispatches: 3, turns: 51, tools: 43, tokens: tok(358, 10040, 430000, 28200), truncated: 1, models: ["claude-opus-4-5", "claude-sonnet-4-5"] },
      "spec-reviewer": { dispatches: 1, turns: 20, tools: 15, tokens: tok(160, 3100, 90000, 5000), truncated: 0, models: ["claude-opus-4-5"] } } };
    const m = S.metrics(p), viaMcp = payload(await rpc("tools/call", { name: "spec_metrics", arguments: { projectDir: p } }));
    const f = S.createFeature(p, "Billing", ["core"]);
    const withFeature = S.metrics(p), one = S.metrics(p, f.slug);
    const out = S.metricsLines(withFeature).join("\n"), none = S.metricsLines(m).join("\n");
    const roleLines = [M.agentsHead(5), M.agentsRole("spec-critic", 1, 3, 20, 900, 10000, 0), M.agentsRole("spec-implementer", 3, 51, 358, 10040, 430000, 1),
      M.agentsRole("spec-reviewer", 1, 20, 160, 3100, 90000, 0)];
    all("1.42 (S9): agentCosts — one record per id (the later wins), per role in AGENT_ROLES' order (prefixed and copied names one role), other shapes skipped, a dispatch read in part counted; spec_metrics' project `agents` (MCP the same), never a feature's; the metrics lines print it, with or without an active feature (got " +
      js({ rec, c, mcp: viaMcp.agents, one: "agents" in one }) + ")", {
      "the roll-up": () => rec.every(Boolean) && js(c) === js(want),
      "spec_metrics' project result carries it, the MCP tool the same": () => js(m.agents) === js(want) && js(viaMcp.agents) === js(want) && js(withFeature.agents) === js(want),
      "a feature's metrics carry no `agents`": () => one.ok === true && !("agents" in one),
      "the lines: the head, then one per role (a partial read said)": () => roleLines.every((l) => out.includes(l + "\n") || out.endsWith(l)) && roleLines.every((l) => none.includes(l)) &&
        out.indexOf(roleLines[0]) < out.indexOf(roleLines[1]) && /a lower bound/.test(roleLines[2]) && !/lower bound/.test(roleLines[1]),
    });
  }

  { // no record: `agents` is null (the key there, like friction) and no line is printed; a log of other shapes only is none
    const p = project("proj-ag-none");
    const m0 = S.metrics(p);
    fs.mkdirSync(path.dirname(logOf(p)), { recursive: true });
    fs.writeFileSync(logOf(p), js({ agent: "general-purpose", id: "agent-g1", turns: 1, tools: 0, tokens: { in: 1, out: 1, cacheRead: 0, cacheWrite: 0 }, truncated: false }) + "\n");
    const m1 = S.metrics(p);
    all("1.42 (S9): with no well-shaped record spec_metrics' `agents` is null and the metrics print no subagents line (got " + js([m0.agents, m1.agents]) + ")", {
      "null, the key present": () => "agents" in m0 && m0.agents === null && m1.agents === null && S.agentCosts(p) === null,
      "no line": () => !S.metricsLines(m1).some((l) => l.includes(M.agentsHead(0).split("(")[0].trim())),
    });
  }

  { // bounded: past AGENTS_MAX_BYTES (256 KB) the next append keeps the newest well-shaped lines, up to half of it — a COUNT of bytes
    const p = project("proj-ag-trim");
    fs.mkdirSync(path.dirname(logOf(p)), { recursive: true });
    const hand = Array.from({ length: 1500 }, (_, i) => js({ agent: "spec-implementer", id: "agent-t" + String(i).padStart(5, "0"), model: "claude-opus-4-5", turns: i, tools: 2,
      tokens: { in: 100, out: 2000, cacheRead: 90000, cacheWrite: 8000 }, truncated: false }) + "\n").join("");
    // (1.42 fix round 1: among the NEWEST lines, two that parse but are ill-shaped — another agent, a negative count — beside the broken
    // one: the trim keeps well-shaped lines only, never merely the newest ones)
    const ill = [js({ agent: "spec-writer", id: "agent-ill-writer", model: "claude-opus-4-5", turns: 3, tools: 2, tokens: { in: 10, out: 200, cacheRead: 9000, cacheWrite: 800 }, truncated: false }),
      js({ agent: "spec-implementer", id: "agent-ill-negative", turns: -1, tools: 2, tokens: { in: 10, out: 200, cacheRead: 9000, cacheWrite: 800 }, truncated: false })];
    fs.writeFileSync(logOf(p), hand + ill.map((l) => l + "\n").join("") + "{a hand-made, broken line\n");
    const before = fs.statSync(logOf(p)).size;
    const r = S.recordAgentRun(p, run({ id: "agent-newest" }));
    const after = lines(p), size = fs.statSync(logOf(p)).size;
    const parsed = after.map((l) => { try { return JSON.parse(l); } catch { return null; } });
    const ids = parsed.map((e) => (e && e.id) || null);
    const shaped = (e) => !!e && E.AGENT_ROLES.includes(e.agent) && [e.turns, e.tools, ...Object.values(e.tokens || {})].every((v) => Number.isSafeInteger(v) && v >= 0) &&
      Object.keys(e.tokens || {}).length === 4 && typeof e.truncated === "boolean";
    all("1.42 (S9): past 256 KB the log keeps its newest well-shaped lines, at most 128 KB — an ill-shaped line among the newest is dropped (got " + js({ before, size, n: after.length, first: ids[0], last: ids[ids.length - 1], ill: ids.filter((x) => /^agent-ill/.test(x || "")) }) + ")", {
      "it was past the bound": () => before > 256 * 1024 && r.ok === true,
      "at most half of the bound, the newest kept": () => size <= 128 * 1024 && size > 100 * 1024 && ids[ids.length - 1] === "agent-newest" && ids.includes("agent-t01499") && !ids.includes("agent-t00000"),
      "every line kept is well shaped — the ill-shaped newest ones gone": () => parsed.every(shaped) && !ids.includes("agent-ill-writer") && !ids.includes("agent-ill-negative"),
    });
  }

  { // the gates: a linked .specs/.execution/ — nothing written through it (the write gate), and a log behind it is none (the read gate)
    const p = project("proj-ag-linked"), outside = path.join(tmp, "proj-ag-linked-elsewhere");
    fs.mkdirSync(outside, { recursive: true });
    fs.writeFileSync(path.join(outside, "agents.jsonl"), js({ agent: "spec-reviewer", id: "agent-x1", turns: 1, tools: 1, tokens: { in: 1, out: 1, cacheRead: 1, cacheWrite: 1 }, truncated: false }) + "\n");
    let linked = true;
    // (1.54: the engine's write journal made .specs/.execution/ when the project was set up — the link takes its place)
    fs.rmSync(path.join(p, ".specs", ".execution"), { recursive: true, force: true });
    // (a skip on win32 alone — elsewhere links are always creatable, and a failure is a broken fixture: rethrown, the file FAILS)
    try { fs.symlinkSync(outside, path.join(p, ".specs", ".execution"), "junction"); } catch (e) { if (process.platform !== "win32") throw e; linked = false; }
    if (!linked) skip("1.42 (S9): agents.jsonl behind a linked .specs/.execution/", "links not creatable here");
    else {
      const r = S.recordAgentRun(p, run({ id: "agent-through-link" }));
      const there = fs.readFileSync(path.join(outside, "agents.jsonl"), "utf8").split("\n").filter(Boolean);
      all("1.42 (S9): a linked .specs/.execution/ — recordAgentRun writes nothing through it, agentCosts reads nothing behind it (got " + js({ r, there: there.length, costs: S.agentCosts(p) }) + ")", {
        "nothing written through the link": () => r.ok === true && r.recorded === null && there.length === 1 && !fs.existsSync(path.join(outside, ".gitignore")),
        "nothing read behind it": () => S.agentCosts(p) === null && S.metrics(p).agents === null,
      });
    }
  }
};
