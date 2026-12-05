"use strict";
// Guards and hooks — an MCP tool's path ARGUMENTS (1.46 X-1): every other server's tool reaches the approval hook, every string of its input is read as a path (no key list, no bound), files only for a tool without a file verb, the early exit (its one stated difference: the truncated ask), a file: URL read by the hook's reader and Node's (FX1-X1), and the decision's file-system memo never quieter than a name's own call (FX1-X1).

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, all, eq, skip, rpc, S, tmp, hookIn, __dirname, require }) => {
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
  // answers as the hook does without it: with it and without it (DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT=1, tests only) at off / ask / deny,
  // over the hostile shapes, the controls and the harvest's shapes (INTEGRATION §5.1's equivalence differential). (FX1-X1, review 1
  // R1-MCPX1-04) One difference, stated and pinned below: the exit also skips FX1's `truncated` ask (more project folders named than
  // approvalProjects reads, none guarded).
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
      "1.46 X-1: the hook's early exit for a tool without a file verb answers as the hook does without it, at off / ask / deny over " + shapes.length + " shapes — and it IS an exit: an e2e screenshot reads no level with it, one without (differences: " + js(diff) + ", levels read: " + js([withExit, withoutExit]) + ")");
  }

  // (FX1-X1, review 1 R1-MCPX1-04) …and the one shape where they differ: a tool without a file verb naming 13 projects' evidence folders
  // (no guarded file, no dev-spec project at all) — past the 12 folders approvalProjects reads (FX1 `truncated`): silent with the exit,
  // the truncated ask without it. A verb tool with the same input is asked (no exit for it).
  {
    const q = path.join(tmp, "x1-trunc-plain");
    fs.mkdirSync(q, { recursive: true });
    const ti = { items: Array.from({ length: 13 }, (_, i) => "pkg" + i + "/.specs/alpha/.execution/e2e/US-1.AC-" + i + ".png") };
    const got = { exit: hook(q, "mcp__x__batch_shots", ti), noExit: hook(q, "mcp__x__batch_shots", ti, { DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT: "1" }), verb: hook(q, "mcp__x__copy_files", ti) };
    ok(got.exit === "silent" && got.noExit === "ask" && got.verb === "ask",
      "1.46 X-1 (FX1-X1 R1-MCPX1-04): the early exit's one stated difference — 13 projects' evidence folders named by a tool without a file verb, none guarded: silent with the exit, the truncated ask without it; a verb tool: ask (got " + js(got) + ")");
  }

  // (FX1-X1, review 1 R1-MCPX1-05 MX-R1) the pre-check's `~\d`: an 8.3 short name of roadmap.json through a tool without a file verb is
  // refused at deny (win32 reads 8.3 names; elsewhere they are other names)
  if (process.platform === "win32") {
    const got = hook(pDeny, "mcp__x__job", { path: "SPECS~1/ROADMA~1.JSO" });
    ok(got === "deny", "1.46 X-1 (FX1-X1 MX-R1): {path: 'SPECS~1/ROADMA~1.JSO'} through a tool without a file verb is refused at deny — the pre-check's ~\\d reads it (got " + got + ")");
  } else skip("1.46 X-1 (FX1-X1 MX-R1): an 8.3 short name through a tool without a file verb", "8.3 short names are Windows' (this is " + process.platform + ")");

  // (FX1-X1, review 1 R1-MCPX1-05 MX-R4) the pre-check's `%2especs`: inside a file: URL fileUrlText decodes it (the URL rows below);
  // outside one only a segment NAMED so reaches the worker by it — here a link `%2Especs` into .specs/, its feature folder deleted.
  {
    const q = project("x1-pct", "deny");
    let made = true;
    try { fs.symlinkSync(path.join(q, ".specs"), path.join(q, "%2Especs"), "junction"); } catch { made = false; }
    if (made) {
      const got = hook(q, "mcp__filesystem__delete_directory", { path: "%2Especs/alpha" });
      ok(got === "deny", "1.46 X-1 (FX1-X1 MX-R4): a delete of %2Especs/alpha — a link so named into .specs/ — is refused at deny: the pre-check's %2especs sends it on, its real path is .specs/alpha (got " + got + ")");
    } else skip("1.46 X-1 (FX1-X1 MX-R4): a link named %2Especs into .specs/", "no junction / directory link can be made here");
  }

  // (FX1-X1, review 1 R1-MCPX1-02) A file: URL is read as the hook reads it (hook-utils.js fileUriToPath: `file://`, no query, no
  // fragment) AND as Node's url.fileURLToPath reads it — what a Node MCP server writing the argument opens: a query, a fragment, any
  // %-encoded name, `%2e%2e`, `file:/…`, `file:` with no slash, a `C|` drive, a tab inside the scheme, a leading control character, upper
  // case. Before, each was silent at deny; the union is refused at deny and asked at ask, by the hook and the engine, through a tool
  // without a file verb and one with it, silent at off. The URLs are built on the project's REAL path (a temp path's 8.3 `~1` would let
  // the pre-check's ~\d take a %-encoded shape for another reason).
  const WIN = process.platform === "win32";
  const urlOf = (abs) => "file://" + (WIN ? "/" : "") + abs;
  const uriShapes = (p) => {
    const A = fwd(path.join(fs.realpathSync.native(p), ".specs"));
    const rm = A + "/roadmap.json", enc = A.slice(0, -1) + "%73/roadmap%2Ejson";
    const shapes = [
      ["a query", urlOf(rm) + "?v=1"],
      ["a fragment", urlOf(rm) + "#top"],
      ["%-encoded names (.spec%73/roadmap%2Ejson)", urlOf(enc)],
      ["%2e%2e", urlOf(A + "/alpha/%2e%2e/roadmap.json")],
      ["%2especs", urlOf(A.slice(0, -6) + "%2especs/roadmap.json")],
      ["file:/ (one slash)", "file:" + (WIN ? "/" : "") + rm],
      ["file: with no slash", "file:" + (WIN ? rm : rm.slice(1))],
      ["a tab inside the scheme, %-encoded names", "fi\tle://" + (WIN ? "/" : "") + enc],
      ["a tab and a line break inside the names (the parser drops them)", urlOf(A.slice(0, -2) + "\tcs/roadmap.js\non")],
      ["a leading control character, a query", "\u0001" + urlOf(rm) + "?x"],
      ["upper case FILE:, a query", "FILE://" + (WIN ? "/" : "") + rm + "?x"],
      ["a .state.json with a fragment", urlOf(A + "/alpha/.state.json") + "#x"],
    ];
    if (WIN) shapes.push(["a C| drive", "file:///" + rm.replace(/^([A-Za-z]):/, "$1|")]);
    return shapes;
  };
  {
    const tools = [[SHOT, (u) => ({ type: "png", filename: u })], ["mcp__filesystem__write_file", (u) => ({ path: u, content: "{}" })]];
    const [sD, sA, sO] = [pDeny, pAsk, pOff].map(uriShapes);
    const got = [];
    sD.forEach(([what, u], i) => {
      for (const [tool, ti] of tools) got.push([what + " — " + tool.split("__").pop(), [hook(pDeny, tool, ti(u)), hook(pAsk, tool, ti(sA[i][1])), engine(pDeny, tool, ti(u), "deny"), hook(pOff, tool, ti(sO[i][1]))]]);
    });
    const want = js(["deny", "ask", "deny", "silent"]);
    all("1.46 X-1 (FX1-X1 R1-MCPX1-02): a file: URL on a guarded file — a query, a fragment, %-encoded names, %2e%2e, %2especs, file:/, file: with no slash, a tab inside the scheme, a tab and a line break inside the names, a leading control character, FILE:, a .state.json" + (WIN ? ", a C| drive" : "") +
      " — read as Node's fileURLToPath reads it too: refused at deny and asked at ask by the hook, refused by the engine, silent at off, through a tool without a file verb and one with it (wrong: " + js(got.filter((r) => js(r[1]) !== want)) + ")",
      Object.fromEntries(got.map(([k, v]) => [k, js(v) === want])));
  }
  // …a URL Node's reader refuses (%2F) adds nothing — never a throw: the call is still judged by its other strings; the reader's answer is
  // null for it. And the pre-check decodes only a file: URL: one naming nothing guarded reads no project level.
  {
    const bad = urlOf(fwd(fs.realpathSync.native(pDeny))) + "/x%2Fy.txt";
    const AH = require("../hooks/approval-hook.js");
    let n = 0;
    const saved = process.env.CLAUDE_PROJECT_DIR;
    try {
      process.env.CLAUDE_PROJECT_DIR = pDeny;
      AH.decide(js({ hook_event_name: "PreToolUse", cwd: pDeny, tool_name: "mcp__filesystem__write_file", tool_input: { path: urlOf(fwd(path.join(fs.realpathSync.native(pDeny), "notes", "report.txt"))) + "?v=2", content: "x" } }), { onLevel: () => n++ });
    } finally { if (saved === undefined) delete process.env.CLAUDE_PROJECT_DIR; else process.env.CLAUDE_PROJECT_DIR = saved; }
    // (a tree without the reader fails this row by its label, never by a throw)
    const got = { reader: typeof PR.nodeFileUrlPath === "function" ? PR.nodeFileUrlPath(bad) : "(no nodeFileUrlPath on this tree)", beside: hook(pDeny, "mcp__filesystem__write_file", { a: bad, path: ".specs/roadmap.json", content: "{}" }), levels: n };
    all("1.46 X-1 (FX1-X1 R1-MCPX1-02): a file: URL Node's reader refuses (%2F) adds nothing — its reading is null and the call is judged by its other strings (deny beside .specs/roadmap.json, not a throw); a file: URL naming nothing guarded stops at the pre-check (no level read) (got " + js(got) + ")", {
      "the reader's answer: null": got.reader === null,
      "beside roadmap.json: deny": got.beside === "deny",
      "a file: URL naming nothing guarded reads no level": got.levels === 0,
    });
  }
  // (fix round 2, review 2 R2-GUARD-01) the pre-check's text decode keeps an escaped backslash whole: a file: URL whose separator before
  // roadmap.json is a backslash (WHATWG and Node's reader read it as `/`), the name %-encoded, through a link into .specs/ whose name says
  // nothing guarded (`sx`) — one backslash and two, a tool without a file verb and one with it: refused at deny, asked at ask, refused by
  // the engine. Before, the decode read the `\r` of `\\r…` in the JSON text as a line break and dropped it with the `r`: the main thread
  // named nothing guarded and the call ended there, silent at every level. The project's REAL path (no 8.3 `~1` for ~\d to take).
  {
    const bsD = project("x1-bs-deny", "deny"), bsA = project("x1-bs-ask", "ask");
    let made = true;
    try { for (const d of [bsD, bsA]) fs.symlinkSync(path.join(d, ".specs"), path.join(d, "sx"), WIN ? "junction" : "dir"); } catch { made = false; }
    if (made) {
      const BS = String.fromCharCode(92);
      const u = (d, n) => urlOf(fwd(fs.realpathSync.native(d))) + "/sx" + BS.repeat(n) + "r%6Fadmap.json";
      const tools = [[SHOT, (x) => ({ type: "png", filename: x })], ["mcp__filesystem__write_file", (x) => ({ path: x, content: "{}" })]];
      const got = {};
      for (const n of [1, 2]) for (const [tool, ti] of tools) {
        got[n + " backslash" + (n > 1 ? "es" : "") + " — " + tool.split("__").pop()] = [hook(bsD, tool, ti(u(bsD, n))), hook(bsA, tool, ti(u(bsA, n))), engine(bsD, tool, ti(u(bsD, n)), "deny")];
      }
      const want = js(["deny", "ask", "deny"]);
      all("1.46 X-1 (fix round 2, R2-GUARD-01): a file: URL whose separator before roadmap.json is a backslash, the name %-encoded, through a link into .specs/ named sx — one and two backslashes, a tool without a file verb and one with it: refused at deny, asked at ask, refused by the engine (the pre-check keeps an escaped backslash whole) (got " + js(got) + ")",
        Object.fromEntries(Object.entries(got).map(([k, v]) => [k, js(v) === want])));
    } else skip("1.46 X-1 (fix round 2, R2-GUARD-01): a backslash-separated file: URL through a link into .specs/", "no junction / directory link can be made here");
  }
  // (fix round 3, review 3 R3-DSD-08 — N6) the pass ORDER of that decode: the escapes first, then the %-decode. A `%5c` separator before
  // `r%6Fadmap.json` is a backslash only once decoded — the hook's own reader names .specs/roadmap.json through the link on Windows (a `\`
  // is a separator there; Node's reader refuses an encoded `\`), so the call must reach the worker: refused at deny, asked at ask. Decoded
  // first, the escape pass would read that `\r` as a line break and drop it — the main thread named nothing guarded and went silent.
  {
    const pD = project("x1-5c-deny", "deny"), pA = project("x1-5c-ask", "ask");
    let made = true;
    try { for (const d of [pD, pA]) fs.symlinkSync(path.join(d, ".specs"), path.join(d, "sx"), WIN ? "junction" : "dir"); } catch { made = false; }
    const u = (d) => urlOf(fwd(fs.realpathSync.native(d))) + "/sx%5cr%6Fadmap.json";
    const HU = require("../hooks/hook-utils.js");
    const named = (d) => { const p = HU.fileUriToPath(u(d)); return !!p && /[\\/]sx[\\/]roadmap\.json$/i.test(p) && path.dirname(p) === path.join(fs.realpathSync.native(d), "sx"); };
    if (!made) skip("1.46 X-1 (fix round 3, R3-DSD-08): a %5c-separated file: URL through a link into .specs/", "no junction / directory link can be made here");
    else if (!named(pD)) skip("1.46 X-1 (fix round 3, R3-DSD-08): a %5c-separated file: URL through a link into .specs/", "a decoded backslash is no separator here (the hook's reader names sx\\roadmap.json as one name)");
    else {
      const tools = [[SHOT, (x) => ({ type: "png", filename: x })], ["mcp__filesystem__write_file", (x) => ({ path: x, content: "{}" })]];
      const got = {};
      for (const [tool, ti] of tools) got["%5c — " + tool.split("__").pop()] = [hook(pD, tool, ti(u(pD))), hook(pA, tool, ti(u(pA)))];
      const want = js(["deny", "ask"]);
      all("1.46 X-1 (fix round 3, R3-DSD-08): a file: URL whose separator before r%6Fadmap.json is %5c, through a link into .specs/ named sx — the hook's reader names .specs/roadmap.json, so a tool without a file verb and one with it are refused at deny and asked at ask by the hook (the pre-check decodes after the escape pass) (got " + js(got) + ")",
        Object.fromEntries(Object.entries(got).map(([k, v]) => [k, js(v) === want])));
    }
  }

  // (FX1-X1, review 1 R1-MCPX1-01) Inside one decision (probe.js withFsMemo) a name in a folder already asked about another name is
  // read from the folder's listing and real path — never quieter than its own call. Each hostile shape answers the same with a filler
  // named first in every folder of its path (each folder listed, the shape's names composed); and the memo's own cases keep their own
  // call: a link in the folder into .specs/ (`d/sx`), a hand-set 8.3 short name of .specs/ (`QS`) or of roadmap.json (`RMJ.TXT` — fsutil,
  // win32), a folder the hook can't list (an ACL denying it, win32), a literal SPECS~1 folder holding a link loop.
  {
    const HU = require("../hooks/hook-utils.js");
    const fillersOf = (p, ti) => {
      const out = new Set();
      for (const s of PR.mcpPathArgs(ti, HU.fileUriToPath)) {
        let d;
        try { d = path.dirname(path.resolve(p, s)); } catch { continue; }
        for (let i = 0; i < 64 && d !== path.dirname(d); i++, d = path.dirname(d)) out.add(fwd(path.join(d, "zz-fill-memo")));
      }
      return [...out];
    };
    const filled = (p, ti) => Object.assign({ fill: fillersOf(p, ti) }, ti);
    const pm = path.join(fs.realpathSync.native(tmp), "x1-memo");
    S.initProject(pm, ["core"], "en", { approvalGuard: "deny" });
    S.createFeature(pm, "alpha", ["core"]);
    fs.mkdirSync(path.join(pm, "d"));
    let link = true, alias = false, acl = false, aclSet = false, loop = false;
    const { spawnSync } = require("child_process");
    try { fs.symlinkSync(path.join(pm, ".specs"), path.join(pm, "d", "sx"), "junction"); } catch { link = false; }
    if (WIN) {
      const set = (p, n) => spawnSync("fsutil", ["file", "setshortname", p, n], { encoding: "utf8", windowsHide: true }).status === 0;
      alias = set(path.join(pm, ".specs", "roadmap.json"), "RMJ.TXT") && set(path.join(pm, ".specs"), "QS");
      try { alias = alias && fs.realpathSync.native(path.join(pm, "QS", "RMJ.TXT")) === fs.realpathSync.native(path.join(pm, ".specs", "roadmap.json")); } catch { alias = false; }
    }
    // a folder the hook can't list but can pass through: an ACL denying the listing (win32 — an elevated shell may still list it), no
    // read bit (POSIX — root still lists it)
    fs.mkdirSync(path.join(pm, "nl"));
    try {
      fs.symlinkSync(path.join(pm, ".specs"), path.join(pm, "nl", "sx"), "junction");
      if (WIN) aclSet = spawnSync("icacls", [path.join(pm, "nl"), "/deny", "*S-1-1-0:(RD)"], { encoding: "utf8", windowsHide: true }).status === 0;
      else { fs.chmodSync(path.join(pm, "nl"), 0o311); aclSet = true; }
      let listed = true;
      try { fs.readdirSync(path.join(pm, "nl")); } catch { listed = false; }
      acl = aclSet && !listed && fs.realpathSync.native(path.join(pm, "nl", "sx")) === fs.realpathSync.native(path.join(pm, ".specs"));
    } catch { acl = false; }
    try { fs.mkdirSync(path.join(pm, "lp", "SPECS~1"), { recursive: true }); fs.symlinkSync("loop", path.join(pm, "lp", "SPECS~1", "loop")); loop = true; } catch { loop = false; }
    const own = [
      ...(link ? [["a new feature's .state.json through a link d/sx into .specs/", "mcp__filesystem__write_file", { path: "d/sx/newfeat/.state.json", content: "{}" }], ["…by a tool without a verb", "mcp__x__job", { path: "d/sx/newfeat/.state.json" }], ["roadmap.json through the link d/sx", "mcp__x__job", { path: "d/sx/roadmap.json" }]] : []),
      ...(alias ? [["a hand-set short name of roadmap.json (.specs/RMJ.TXT)", "mcp__x__job", { path: ".specs/RMJ.TXT" }], ["a hand-set short name of .specs/ (QS/newfeat/.state.json)", "mcp__filesystem__write_file", { path: "QS/newfeat/.state.json", content: "{}" }]] : []),
      ...(acl ? [["a new feature's .state.json through a link into .specs/ in a folder the hook can't list", "mcp__filesystem__write_file", { path: "nl/sx/newfeat/.state.json", content: "{}" }]] : []),
      ...(loop ? [["a link loop in a literal SPECS~1 folder, deleted", "mcp__filesystem__delete_directory", { path: "lp/SPECS~1/loop" }]] : []),
      ["a new feature's .state.json", "mcp__filesystem__write_file", { path: ".specs/newfeat/.state.json", content: "{}" }],
      ["roadmap.json through a tool without a verb", "mcp__x__job", { path: ".specs/roadmap.json" }],
      [".SPECS/ROADMAP.JSON", "mcp__x__job", { path: ".SPECS/ROADMAP.JSON" }],
      ["a trailing dot", "mcp__x__job", { path: ".specs/roadmap.json." }],
      ["SPECS~1/ROADMA~1.JSO", "mcp__x__job", { path: "SPECS~1/ROADMA~1.JSO" }],
    ];
    const shapes = hostile(pm).filter((r) => !/100,000 arrays/.test(r[0])).concat(uriShapes(pm).map(([w, u]) => ["a file: URL, " + w, SHOT, { filename: u }])).concat(own);
    const got = shapes.map(([what, tool, ti]) => [what, hook(pm, tool, ti), hook(pm, tool, filled(pm, ti))]);
    const loneAllow = got.filter((r) => r[1] !== "deny" && !(r[0].startsWith("a link loop") || (!WIN && /SPECS~1|trailing dot/.test(r[0]))));
    all("1.46 X-1 (FX1-X1 R1-MCPX1-01): the memo is never quieter than a name's own call — " + shapes.length + " hostile shapes answer the same alone and with a filler named first in every folder of their path (link " + link + ", hand-set short names " + alias + ", an unlistable folder " + acl + ", a link loop " + loop + "; differences: " +
      js(got.filter((r) => r[1] !== r[2])) + ", alone not refused: " + js(loneAllow) + ")", {
      "the same answer with the fillers": got.every((r) => r[1] === r[2]),
      "each refused alone (the rows mean something)": !loneAllow.length,
    });
    if (!link) skip("1.46 X-1 (FX1-X1): the memo and a link into .specs/", "no junction / directory link can be made here");
    if (WIN && !alias) skip("1.46 X-1 (FX1-X1): the memo and a hand-set 8.3 short name", "fsutil setshortname refused here (it needs an elevated shell and 8.3 names on the volume)");
    if (!acl) skip("1.46 X-1 (FX1-X1): the memo and a folder it can't list", WIN ? "an ACL denying the listing did not stop it here (an elevated shell lists it)" : "the folder is still listed without its read bit (root)");
    if (!loop) skip("1.46 X-1 (FX1-X1): the memo and a link loop", "no symbolic link (or a literal SPECS~1 folder) can be made here");
    if (aclSet && WIN) spawnSync("icacls", [path.join(pm, "nl"), "/remove:d", "*S-1-1-0"], { encoding: "utf8", windowsHide: true });
    else if (aclSet) fs.chmodSync(path.join(pm, "nl"), 0o755);

    // …and it lives for ONE decision: a folder read as missing in one call is read again in the next (made, in between, a link into
    // .specs/ — the next call's later/roadmap.json is roadmap.json)
    const first = hook(pm, "mcp__x__job", { a: "later/f1", b: "later/f2", c: ".specs/alpha/requirements.md" });
    let made = true;
    try { fs.symlinkSync(path.join(pm, ".specs"), path.join(pm, "later"), "junction"); } catch { made = false; }
    if (made) {
      const second = hook(pm, "mcp__x__job", { a: "later/roadmap.json" });
      ok(first === "silent" && second === "deny", "1.46 X-1 (FX1-X1 R1-MCPX1-01): the memo lives for one decision — a folder missing in one call, made a link into .specs/ before the next, is read again: later/roadmap.json refused (got " + js([first, second]) + ")");
    } else skip("1.46 X-1 (FX1-X1): the memo lives for one decision", "no junction / directory link can be made here");
  }

  // mcpPathArgs: every string at any key and depth and every key, blank ones dropped, a file:// URI as its path — in the input's order;
  // (FX1-X1) a file: URL also as Node's fileURLToPath reads it, right after (file:///x is /x on POSIX; on win32 it names no drive: none).
  {
    const got = PR.mcpPathArgs({ b: "one", a: [" two ", "", { k: "three" }], "four": 5, n: null, t: true, u: "file:///x" }, (u) => "URI:" + u);
    eq(got, ["b", "one", "a", "two", "k", "three", "four", "n", "t", "u", "URI:file:///x"].concat(WIN ? [] : ["/x"]),
      "1.46 X-1: mcpPathArgs reads every key and every string value at any depth (trimmed, blanks dropped, numbers / null / booleans none), a file:// URI through its reader and Node's, in the input's order");
  }
};
