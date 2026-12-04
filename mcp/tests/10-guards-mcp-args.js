"use strict";
// Guards and hooks — an MCP tool's path ARGUMENTS (1.46 X-1): every other server's tool reaches the approval hook, every string of its input is read as a path (no key list, no bound), files only for a tool without a file verb, and the early exit that answers as the engine does.

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, all, eq, rpc, S, tmp, hookIn, __dirname, require }) => {
  const js = JSON.stringify;
  const HOOK = path.join(__dirname, "..", "hooks", "approval-hook.js");
  const PR = require("./lib/probe.js");
  const fwd = (p) => p.split(path.sep).join("/");
  // The runner may run inside Claude Code: its project variables never leak into the hook.
  const hookEnv = (env) => ({ ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "", DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT: "", ...(env || {}) });
  const project = (name, level) => {
    const p = path.join(tmp, name);
    S.initProject(p, ["core"], "en", { approvalGuard: level });
    S.createFeature(p, "alpha", ["core"]);
    return p;
  };
  const decisionOf = (r) => {
    let j = null;
    try { j = r.stdout ? JSON.parse(r.stdout) : null; } catch { return "unparsed"; }
    return j && j.hookSpecificOutput ? j.hookSpecificOutput.permissionDecision : "silent";
  };
  // A value nested 100,000 arrays deep goes into a payload as TEXT: Node 22's JSON.stringify throws past ~10,000 levels (JSON.parse
  // reads it — the hook's pre-check then goes on to the worker, never silent). A payload's text holds DEEP_MARK where it goes.
  const DEEP_MARK = "@@x1-deep-100000@@";
  const deepText = "[".repeat(100000) + js(".specs/roadmap.json") + "]".repeat(100000);
  const payloadText = (o) => js(o).split(js(DEEP_MARK)).join(deepText);
  const hook = (p, tool, ti, env) => decisionOf(hookIn(HOOK, {
    input: payloadText({ session_id: "x1", hook_event_name: "PreToolUse", cwd: p, tool_name: tool, tool_input: ti }), env: hookEnv(Object.assign({ CLAUDE_PROJECT_DIR: p }, env)), cwd: p }));
  const engine = (p, tool, ti, level) => S.approvalGuardDecision(JSON.parse(payloadText({ hook_event_name: "PreToolUse", cwd: p, tool_name: tool, tool_input: ti })), level, { meta: {}, lang: "en" }).decision;

  const pDeny = project("x1-deny", "deny");
  const pAsk = project("x1-ask", "ask");
  const pOff = project("x1-off", "off");
  const SHOT = "mcp__playwright__browser_take_screenshot";
  // The shapes that wrote a guarded file with the guard silent at deny (CRITIQUE-RATCHET mcp-x1.js X01–X06, INTEGRATION §5.1): a tool
  // whose name names no file verb, a key no list knew, a value nested deep, a long path, one holding a line break (Node resolves both
  // lexically and wrote roadmap.json), a key that IS the path, a file:// URI of a .state.json, the repository's guard record.
  const hostile = (p) => {
    const rm = fwd(path.join(p, ".specs", "roadmap.json"));
    const st = fwd(path.join(p, ".specs", "alpha", ".state.json"));
    return [
      ["X01 a screenshot's filename on .specs/roadmap.json (relative)", SHOT, { type: "png", filename: ".specs/roadmap.json" }],
      ["X02 …on the repository's record .git/.specs/roadmap.json", SHOT, { type: "png", filename: ".git/.specs/roadmap.json" }],
      ["X03 …its absolute path", SHOT, { filename: rm }],
      ["X04 a file:// URI of a .state.json", "mcp__x__browser_pdf_save", { filename: "file://" + (process.platform === "win32" ? "/" : "") + st }],
      ["X05 a key no name list knows (out)", "mcp__x__render", { out: ".specs/roadmap.json" }],
      ["X06 nested 5 deep", "mcp__x__job", { a: { b: { c: { d: { e: ".specs/roadmap.json" } } } } }],
      ["a value 100,000 arrays deep (no recursion bound; past Node 22's JSON.stringify)", "mcp__x__job", { a: DEEP_MARK }],
      ["an observed log in an array past 32 values", "mcp__x__batch", { items: Array.from({ length: 40 }, (_, i) => "src/f" + i + ".ts").concat([".specs/alpha/.execution/observed.jsonl"]) }],
      ["a 4,583-character path of x/../ (no length bound) — a verb tool", "mcp__filesystem__write_file", { path: "x/../".repeat(900) + ".specs/roadmap.json", content: "{}" }],
      ["…the same through a tool with no verb", SHOT, { filename: "x/../".repeat(900) + ".specs/roadmap.json" }],
      ["a path holding a line break (no line-break bound) — a verb tool", "mcp__filesystem__write_file", { path: fwd(path.join(p, ".specs")) + "/a\nb/../roadmap.json", content: "{}" }],
      ["a key that IS the path (a map of path → content)", "mcp__x__put_files", { files: { ".specs/roadmap.json": "{\"meta\":{}}" } }],
      ["a path argument whose key names no path (text)", "mcp__x__fetch_to", { text: ".specs/alpha/.state.json" }],
    ];
  };
  {
    // (each project's own shapes: the absolute ones name ITS files)
    const [hD, hA, hO] = [pDeny, pAsk, pOff].map(hostile);
    const rows = hD.map(([what, tool, ti], i) => [what, hook(pDeny, tool, ti), hook(pAsk, hA[i][1], hA[i][2]), engine(pDeny, tool, ti, "deny"), hook(pOff, hO[i][1], hO[i][2])]);
    const wrong = rows.filter((r) => r[1] !== "deny" || r[2] !== "ask" || r[3] !== "deny" || r[4] !== "silent");
    ok(!wrong.length,
      "1.46 X-1: an MCP tool's path argument on a guarded file — any tool name, any key, any depth, any length, a line break, a key that is the path, a file:// URI, the guard record — is refused at deny and asked at ask like an Edit there, by the hook and the engine; silent at off (wrong: " +
      js(wrong.map((r) => r.slice(0, 5))) + ")");
  }

  // Files only for a tool without a file verb; a verb tool keeps the covering reading (.specs/ itself moved or deleted). The e2e walk's
  // screenshots into .specs/<F>/.execution/e2e/ name no guarded file: silent at every level.
  {
    const p = pDeny;
    const rows = {
      "a screenshot into .specs/alpha/.execution/e2e/ (relative) → silent": () => hook(p, SHOT, { filename: ".specs/alpha/.execution/e2e/US-1.AC-1.png" }) === "silent",
      "…absolute → silent": () => hook(p, SHOT, { filename: fwd(path.join(p, ".specs", "alpha", ".execution", "e2e", "US-1.AC-2.png")) }) === "silent",
      "a screenshot into the project (no guarded name) → silent": () => hook(p, SHOT, { filename: "shots/home.png" }) === "silent",
      "a click naming nothing → silent": () => hook(p, "mcp__playwright__browser_click", { element: "Submit", ref: "e12" }) === "silent",
      "a tool without a verb naming .specs/ as a folder → silent (files only)": () => hook(p, "mcp__x__job", { dir: ".specs" }) === "silent" && engine(p, "mcp__x__job", { dir: ".specs" }, "deny") === "allow",
      "a verb tool deleting .specs/ → deny (covering)": () => hook(p, "mcp__filesystem__delete_directory", { path: ".specs" }) === "deny" && engine(p, "mcp__filesystem__delete_directory", { path: ".specs" }, "deny") === "deny",
      "a verb tool writing a spec document → silent": () => hook(p, "mcp__filesystem__write_file", { path: ".specs/alpha/requirements.md", content: "x" }) === "silent",
      "a hand-registered dev-spec server's tool with evidence naming a test under .specs/ → silent": () =>
        hook(p, "mcp__spec-driven__spec_complete_task", { name: "alpha", task: "1", evidence: "node --test .specs/alpha/tests/a.test.js → exit 0" }) === "silent",
      "…its decision prose naming .specs/alpha/.state.json in a sentence → silent": () =>
        hook(p, "mcp__spec-driven__spec_decide", { name: "alpha", decision: "Keep the approvals in .specs/alpha/.state.json as they are" }) === "silent",
      "a document tool's markdown naming .specs/ paths in prose → silent": () =>
        hook(p, "mcp__x__update", { ref: { id: "n1" }, payload: { ops: [{ op: "replace", with: { content: "## Notes\nSee .specs/alpha/requirements.md and .specs/roadmap.json for the plan." } }] } }) === "silent",
      "a scanner given an 8.3 folder (~1) → silent": () => hook(p, "mcp__x__scan_skill", { target: "C:/Users/FIXTUR~1/AppData/Local/Temp/skill-src", write_reports: false }) === "silent",
      "dev-spec's OWN server never reaches the hook (the matcher), its approval tools do": () => {
        const re = new RegExp(PR.approvalHookMatcher());
        return !re.test(PR.OWN_MCP_PREFIX + "spec_complete_task") && re.test(PR.OWN_MCP_PREFIX + "spec_approve") && re.test("mcp__spec-driven__spec_complete_task");
      },
    };
    all("1.46 X-1: a tool without a file verb reads guarded FILES only (an e2e screenshot, a folder argument, prose naming .specs/ paths: silent at deny); a verb tool keeps the covering reading (a delete of .specs/ refused); dev-spec's own plugin server is left out by the matcher, its approval tools kept", rows);
  }

  // dev-spec's own server is left out for its cost — its writes go through the engine's write gate: a steering file named to climb out of
  // steering/ onto roadmap.json is refused, and roadmap.json is unchanged.
  {
    const p = pDeny;
    const before = fs.readFileSync(path.join(p, ".specs", "roadmap.json"), "utf8");
    const r = (await rpc("tools/call", { name: "steering_scaffold", arguments: { file: "../roadmap.json", projectDir: p } })).result || {};
    ok(r.isError === true && fs.readFileSync(path.join(p, ".specs", "roadmap.json"), "utf8") === before,
      "1.46 X-1: the own server's exclusion is a cost choice, not a trust — steering_scaffold {file: '../roadmap.json'} is refused by the engine and roadmap.json is unchanged (got " + js(r).slice(0, 200) + ")");
  }

  // The early exit (approval-hook.js decide: a tool without a verb naming no guarded FILE returns before the levels and the engine)
  // answers as the engine does: the hook with it and without it (DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT=1, tests only) at off / ask / deny,
  // over the hostile shapes, the controls and the harvest's shapes (INTEGRATION §5.1's equivalence differential).
  {
    const shapes = hostile(pDeny).map((r) => [r[1], r[2]]).concat([
      [SHOT, { filename: ".specs/alpha/.execution/e2e/US-1.AC-1.png" }], [SHOT, { filename: "shots/home.png" }], ["mcp__x__job", { dir: ".specs" }],
      ["mcp__x__job", { dir: ".specs/alpha" }], ["mcp__x__job", { dir: ".guardian" }], ["mcp__x__job", { file: ".guardian/baseline.json" }], ["mcp__x__job", { file: ".specs/guardian.cjs" }],
      ["mcp__filesystem__delete_directory", { path: ".specs" }], ["mcp__filesystem__move_file", { source: ".specs/alpha", destination: "old" }],
      ["mcp__filesystem__read_text_file", { path: ".specs/roadmap.json" }], ["mcp__x__job", { path: "SPECS~1/ROADMA~1.JSO" }], ["mcp__x__job", { path: ".specs/./roadmap.json" }],
      ["mcp__x__job", { path: ".specs/alpha/../roadmap.json" }], ["mcp__x__job", { path: ".SPECS/ROADMAP.JSON" }], ["mcp__x__job", { path: ".specs/roadmap.json.", note: "x" }],
      ["mcp__spec-driven__spec_complete_task", { name: "alpha", task: "1", evidence: "node --test .specs/alpha/tests/a.test.js → exit 0" }],
      ["mcp__x__update", { payload: { content: "See .specs/alpha/requirements.md" } }], ["mcp__x__scan", { projectDir: ".specs" }],
    ]);
    const diff = [];
    for (const [p, lvl] of [[pOff, "off"], [pAsk, "ask"], [pDeny, "deny"]]) {
      for (const [tool, ti] of shapes) {
        const a = hook(p, tool, ti), b = hook(p, tool, ti, { DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT: "1" });
        if (a !== b) diff.push([lvl, tool, js(ti).slice(0, 80), a, b]);
      }
    }
    // (the two sides really ran different code: with the exit an e2e screenshot returns before the candidates' levels are read — decide's
    // onLevel is never called —, without it they are)
    const AH = require("../hooks/approval-hook.js");
    const levelsRead = (env) => {
      const saved = process.env.DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT;
      let n = 0;
      try {
        process.env.DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT = env;
        AH.decide(js({ hook_event_name: "PreToolUse", cwd: pDeny, tool_name: SHOT, tool_input: { filename: ".specs/alpha/.execution/e2e/US-1.AC-1.png" } }), { onLevel: () => n++ });
      } finally { if (saved === undefined) delete process.env.DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT; else process.env.DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT = saved; }
      return n;
    };
    const withExit = levelsRead(""), withoutExit = levelsRead("1");
    ok(shapes.length >= 30 && !diff.length && withExit === 0 && withoutExit === 1,
      "1.46 X-1: the hook's early exit for a tool without a file verb answers exactly as the engine does without it, at off / ask / deny over " + shapes.length + " shapes — and it IS an exit: an e2e screenshot reads no level with it, one without (differences: " + js(diff) + ", levels read: " + js([withExit, withoutExit]) + ")");
  }

  // mcpPathArgs: every string at any key and depth and every key, blank ones dropped, a file:// URI as its path — in the input's order.
  {
    const got = PR.mcpPathArgs({ b: "one", a: [" two ", "", { k: "three" }], "four": 5, n: null, t: true, u: "file:///x" }, (u) => "URI:" + u);
    eq(got, ["b", "one", "a", "two", "k", "three", "four", "n", "t", "u", "URI:file:///x"],
      "1.46 X-1: mcpPathArgs reads every key and every string value at any depth (trimmed, blanks dropped, numbers / null / booleans none), a file:// URI through its reader, in the input's order");
  }
};
