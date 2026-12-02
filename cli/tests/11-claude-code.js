"use strict";
// Claude Code integration on the CLI — the status line, the user's DEV_SPEC_* defaults, the plan-mode bridge.

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = ({ ok, skip, all, fsCalls, run, runIn, spawnIn, tmp, CLI, require, __dirname }) => {
  const S16 = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const js = JSON.stringify;
  const OPTS = ["DEV_SPEC_DEFAULT_LANG", "CLAUDE_PLUGIN_OPTION_DEFAULT_LANG", "DEV_SPEC_STOP_CHECK", "CLAUDE_PLUGIN_OPTION_STOP_CHECK",
    "DEV_SPEC_GUARD_DEFAULT", "CLAUDE_PLUGIN_OPTION_GUARD_DEFAULT"];
  // A CLI run with stdin (closed at once when none is given), no DEV_SPEC_* default and no project folder from this process —
  // in-process (1.27), or a process of its own with o.spawn (a time "for the whole process").
  const cli = (args, o = {}) => {
    const env = { ...process.env };
    for (const k of OPTS.concat(["SPEC_PROJECT_DIR", "CLAUDE_PROJECT_DIR", "COLUMNS"])) delete env[k];
    const t0 = Date.now();
    const opts = { input: o.input == null ? "" : o.input, encoding: "utf8", env: { ...env, ...(o.env || {}) }, cwd: o.cwd || tmp, timeout: 30000 };
    const r = o.spawn ? spawnSync(process.execPath, [CLI, ...args], opts) : spawnIn(args, opts);
    return { out: r.stdout || "", err: r.stderr || "", code: r.status, ms: Date.now() - t0 };
  };
  const none = fs.mkdtempSync(path.join(os.tmpdir(), "p16c-cli-none-")); // no .specs/ at or above it
  // A core feature whose planning chain is filled — every gate through tasks passes, so no approval needs force (a forced one whose
  // gate still fails is a `fix` for next_action and the status line alike).
  const cFill = (dir, name) => {
    const w = (rel, txt) => fs.writeFileSync(path.join(dir, rel), txt);
    w("classification.md", `# Classification: ${name}\n\n## Mode\nSpec\n\n## Active Tracks\ncore\n\n## Signals\n- none, plain feature\n\n## Blast Radius\nLow; one module.\n\n## Compliance Tags\nnone\n`);
    w("requirements.md", `# Feature: ${name}\n\n## Summary\nUsers log in with email and password.\n\n## User Stories (prioritized — each independently testable)\n\n### US-1 (P1 — MVP): Log in\n` +
      "**As a** user, **I want** to log in, **so that** I see my account.\n**Why P1:** nothing works without it.\n**Independent Test:** Can be fully tested by logging in and delivers access, without the other stories.\n\n" +
      "#### Acceptance Criteria (EARS)\n1. **US-1.AC-1** — WHEN the user submits valid credentials THE SYSTEM SHALL open a session\n2. **US-1.AC-2** — IF the credentials are wrong THEN THE SYSTEM SHALL show an error\n\n" +
      "## Success Criteria (measurable, technology-agnostic)\n- **SC-001** — 95% of logins complete in under 2 seconds\n\n## Edge Cases & Error Handling\n- **EC-1** — Locked account: show the lock message\n\n" +
      "## Non-Functional Requirements\n- **NFR-1** — p95 latency under 300 ms\n\n## Out of Scope\n- Social login\n\n## Assumptions\n- Users already have accounts\n");
    w("design.md", `# Design: ${name}\n\n## Overview\nA form posts to /login; the server checks the hash.\n\n## Architecture\nThe web app calls the auth service.\n\n## Data Models\nUser { id, email, hash }\n\n` +
      "## API Contracts\nPOST /login returns 200 or 401.\n\n## Security Considerations\nHashes use bcrypt.\n\n## Error Handling\nWrong credentials give 401.\n\n## Testing Strategy\n- Unit tests for the handler.\n\n" +
      "## Constitution Check\n- [x] Simplicity — complies\n\n## Complexity Tracking\nNone.\n");
  };
  // A project with a feature under way: 2 of 4 tasks ticked, one of them without verification evidence.
  const sp = path.join(tmp, "p16c-status");
  S16.initProject(sp, ["core"], "en");
  cFill(S16.createFeature(sp, "Billing", ["core"], "Invoices", undefined, "en").dir, "Billing");
  fs.writeFileSync(path.join(sp, ".specs", "billing", "tasks.md"), ["# Tasks: Billing", "", "## Phase 1", "",
    "- [ ] 1. Charge the card", "  - _Requirements: US-1.AC-1_", "  - _Verify: node -e \"process.exit(0)\"_",
    "- [ ] 2. Send the invoice", "  - _Requirements: US-1.AC-2_", "  - _Verify: node -e \"process.exit(0)\"_",
    "- [ ] 3. Refund", "- [ ] 4. Report", ""].join("\n"));
  S16.approvePhase(sp, "billing", null, "t", { through: "tasks" });
  S16.completeTask(sp, "billing", 1, { command: "node -e \"process.exit(0)\"", exitCode: 0, summary: "ok" });
  S16.completeTask(sp, "billing", 2, { summary: "sent by hand" });
  const line = "◆ billing · 2/4 tasks · 1 unverified · next: task 3";
  const s1 = cli(["statusline"], { input: js({ session_id: "x", cwd: sp, workspace: { current_dir: path.join(sp, "src"), project_dir: sp }, model: { display_name: "Opus" } }) });
  const s2 = cli(["statusline", "--json"], { input: js({ cwd: path.join(sp, "a", "b") }) });
  let s2j = null;
  try { s2j = JSON.parse(s2.out); } catch { /* stays null */ }
  const s3 = cli(["statusline"], { input: js({ cwd: sp }), env: { COLUMNS: "20" } });
  ok(s1.code === 0 && s1.out === line + "\n" && s1.err === "" && s2.code === 0 && s2j && s2j.feature === "billing" && s2j.next.step === "implement" && s2j.line === line &&
    s3.code === 0 && [...s3.out.trim()].length === 20 && s3.out.trim().endsWith("…"),
    "1.16 C1: statusline reads Claude Code's session JSON (workspace.current_dir / cwd, walking up to the project) and prints one line — --json the result, cut to $COLUMNS (got " +
    js([s1.out, s1.err, s2j && s2j.line, s3.out]) + ")");
  const q = [cli(["statusline"], { input: js({ cwd: none, workspace: { current_dir: none, project_dir: none } }) }), cli(["statusline", "--bogus"], { input: "{not json", cwd: none }),
    cli(["statusline"], { input: "", cwd: none }), cli(["statusline"], { input: js([1, 2]), cwd: none }), cli(["statusline", "--project", sp], { input: "", cwd: none })];
  ok(q.slice(0, 4).every((r) => r.code === 0 && r.out === "" && r.err === "") && q[4].code === 0 && q[4].out === line + "\n",
    "1.16 C1: statusline is silent (exit 0, no output) outside a dev-spec project, on a malformed or empty stdin and an unknown flag; without a payload --project names the project (got " +
    js(q.map((r) => [r.code, r.out, r.err.slice(0, 60)])) + ")");
  // 1.23 review 5 (M8): in a git worktree of the project (EnterWorktree: workspace.current_dir is the worktree, project_dir the
  // folder Claude Code started in), the line is the checkout the MCP server records in — the worktree's own copy holds no tick.
  if (spawnSync("git", ["--version"], { encoding: "utf8" }).status !== 0) skip("1.23 review 5 (M8): statusline in a worktree", "no git");
  else {
    const sw = path.join(tmp, "p16c-status-wt");
    fs.cpSync(sp, sw, { recursive: true });
    const g = (args) => spawnSync("git", args, { cwd: sw, encoding: "utf8" });
    g(["init", "-q"]); g(["config", "user.email", "t@example.com"]); g(["config", "user.name", "t"]);
    g(["add", "-A"]); g(["commit", "-qm", "status"]);
    const wt = path.join(sw, ".claude", "worktrees", "s1");
    g(["worktree", "add", "-q", wt, "-b", "s1"]);
    // the worktree was made from the commit: its copy of billing's state is the committed one; the main checkout's gains a tick
    S16.completeTask(sw, "billing", 3, { summary: "refunded by hand" });
    const w1 = cli(["statusline"], { input: js({ cwd: wt, workspace: { current_dir: wt, project_dir: sw } }) });
    const w2 = cli(["statusline"], { input: js({ cwd: wt, workspace: { current_dir: path.join(wt, "src") } }) }); // no project_dir: the main checkout
    ok(w1.code === 0 && /3\/4 tasks/.test(w1.out) && w2.code === 0 && /3\/4 tasks/.test(w2.out),
      "1.23 review 5 (M8): statusline in a git worktree shows the checkout the MCP server records in (workspace.project_dir, else the main checkout) — the tick made there, not the worktree's stale copy (got " +
      js([w1.out, w2.out, w1.err.slice(0, 80)]) + ")");
  }
  // Bounded: a 50-feature project answers well within a status line's budget (a whole CLI process, node start-up included).
  const s50 = path.join(tmp, "p16c-status-50");
  S16.initProject(s50, ["core"], "en");
  S16.createFeature(s50, "Feature 0", ["core"], "x", undefined, "en");
  for (let i = 1; i < 50; i++) fs.cpSync(path.join(s50, ".specs", "feature-0"), path.join(s50, ".specs", "feature-" + i), { recursive: true });
  // The bound: 8 s, or 4× the same process on the 1-feature project run just before it (the machine is shared with the parallel
  // runner — 1.20 review); a timing-only miss is measured once more.
  const measure50 = () => { const base = cli(["statusline", "--json"], { input: js({ cwd: sp }), spawn: true }).ms; return { r: cli(["statusline", "--json"], { input: js({ cwd: s50 }), spawn: true }), base }; };
  let m50 = measure50();
  if (m50.r.code === 0 && m50.r.ms >= Math.max(8000, 4 * m50.base)) m50 = measure50();
  const r50 = m50.r;
  let r50j = null;
  try { r50j = JSON.parse(r50.out); } catch { /* stays null */ }
  ok(r50.code === 0 && r50j && r50j.features === 50 && r50.ms < Math.max(8000, 4 * m50.base),
    "1.16 C1: statusline on a 50-feature project — one line, " + r50.ms + " ms for the whole process (1 feature: " + m50.base + " ms)");
  // --print-config: the settings.json entry with this clone's absolute path; the human text in the project language.
  const pc = cli(["statusline", "--print-config", "--json", "--project", sp]);
  let pcj = null;
  try { pcj = JSON.parse(pc.out); } catch { /* stays null */ }
  const ptp = path.join(tmp, "p16c-pt");
  S16.initProject(ptp, ["core"], "pt");
  const pcPt = cli(["statusline", "--print-config", "--project", ptp]);
  const cliPath = path.resolve(CLI).replace(/\\/g, "/");
  ok(pc.code === 0 && pcj && pcj.statusLine.type === "command" && pcj.statusLine.command === `node "${cliPath}" statusline` && Object.keys(pcj).join() === "statusLine" &&
    pcPt.code === 0 && /^Status line — acrescenta isto ao ~\/\.claude\/settings\.json/.test(pcPt.out) && pcPt.out.includes(js(pcj, null, 2)) && /Experimenta: echo /.test(pcPt.out) &&
    cli(["statusline", "--print-config=maybe"]).code === 1,
    "1.16 C1: statusline --print-config prints the settings.json statusLine entry (this clone's absolute path) — --json bare, else with localized guidance; a bad switch value is refused (got " +
    js([pcj, pcPt.out.slice(0, 80)]) + ")");
  // The user's defaults through the environment: DEV_SPEC_<KEY> (a shell, or Claude Code's settings.json `env`); the
  // CLAUDE_PLUGIN_OPTION_<KEY> names mean nothing (the plugin declares no userConfig).
  const fresh = path.join(tmp, "p16c-opts");
  const io = cli(["init", "core", "--project", fresh], { env: { DEV_SPEC_DEFAULT_LANG: "es" } });
  const stopMsg = ["stop-check", "--message", "All tasks are done.", "--project", sp];
  const sc = [cli(stopMsg), cli(stopMsg, { env: { DEV_SPEC_STOP_CHECK: "off" } }), cli(stopMsg, { env: { CLAUDE_PLUGIN_OPTION_STOP_CHECK: "off" } })];
  ok(io.code === 0 && JSON.parse(fs.readFileSync(path.join(fresh, ".specs", "roadmap.json"), "utf8")).meta.lang === "es" &&
    sc[0].code === 1 && sc[1].code === 0 && /evidence gate: off/.test(sc[1].out) && sc[2].code === 1,
    "1.16 C2: DEV_SPEC_DEFAULT_LANG gives a new project its language; DEV_SPEC_STOP_CHECK=off turns the stop gate off where meta leaves it unset; CLAUDE_PLUGIN_OPTION_STOP_CHECK is ignored (got " +
    js([io.out.slice(0, 60), sc.map((r) => [r.code, r.out.slice(0, 50)])]) + ")");
  // import plan - / --text: the plan from stdin or inline (a plan outside the project).
  const planMd = ["# Plan: Dark mode", "", "## Goals", "- WHEN the user picks dark mode THE SYSTEM SHALL apply the dark palette", "", "## Steps",
    "1. Add the theme context in `src/theme.ts`", "2. Wire the toggle in `src/settings.tsx`", ""].join("\n");
  const pi = path.join(tmp, "p16c-import");
  fs.mkdirSync(pi, { recursive: true }); // 1.23 review: --project names an existing folder (only init creates one)
  const im = [cli(["import", "plan", "-", "--project", pi], { input: planMd }), cli(["import", "plan", "--text", planMd, "--name", "Night mode", "tdd", "--project", pi]),
    cli(["import", "kiro", "-", "--project", pi], { input: "# x" }), cli(["import", "plan", "--project", pi]), cli(["import", "plan", "-", "--project", pi], { input: "   " }),
    cli(["import", "plan", "--json", "--text", planMd, "--name", "Json mode", "--project", pi])];
  let imj = null;
  try { imj = JSON.parse(im[5].out); } catch { /* stays null */ }
  const req = (slug) => { try { return fs.readFileSync(path.join(pi, ".specs", slug, "requirements.md"), "utf8"); } catch { return ""; } };
  all("1.16 C4: import plan - (stdin) and --text \"…\" (+ positional tracks) import a plan's text; a folder tool with text, no path nor text, an empty text are refused; --json = the MCP result (got " +
    js(im.map((r) => [r.code, (r.out || r.err).slice(0, 70)])) + ")", [
    () => im[0].code === 0, () => /\(inline text\)/.test(im[0].out), () => /^> Imported from plan \(inline text\) on /m.test(req("dark-mode")),
    () => im[1].code === 0, () => JSON.parse(fs.readFileSync(path.join(pi, ".specs", "night-mode", ".state.json"), "utf8")).tracks.includes("tdd"),
    () => im[2].code === 1, () => /imports a single document/.test(im[2].err), () => im[3].code === 1, () => /usage/i.test(im[3].err),
    () => im[4].code === 1, () => /The plan text is empty/.test(im[4].err), () => imj, () => imj.ok === true, () => imj.inline === true,
    () => imj.source === null, () => imj.feature === "json-mode",
  ]);
  const help16 = runIn(["help"]).out;
  // 1.27: the help IS the command table's (cli/commands.js) — the entries of statusline and import hold those lines
  const T16 = require(path.join(__dirname, "commands.js"));
  const doc16 = ["statusline", "import"].map((n) => T16.commandFor(n).help).join("\n");
  ok([help16, doc16].every((t) => /statusline \[--print-config\]/.test(t) && /import <plan\|execplan\|fluidplan> - \| --text "<markdown>"/.test(t)) && S16.CLI_SWITCHES.has("print-config"),
    "1.16: help and the command table document statusline [--print-config] and import <plan|execplan> - | --text; print-config is one of spec.CLI_SWITCHES");
  // 1.16 C review 5: a UNC folder in the session JSON is never stat'ed (an unreachable host hung the status line for minutes) —
  // a TEST-NET address (192.0.2.1, never routed), a child process with its own timeout; silent and fast on every platform.
  // "Fast" is relative (1.20 review — a flat 10 s flaked under the parallel runner: 13 s with the machine full, ~0.4 s alone):
  // each UNC run against the same status line on a folder without a project, run just before it; an SMB attempt costs 20 s
  // and more (the hang: minutes), far past 3× that + 3 s. A timing-only miss is measured once more.
  const slRun = (input) => {
    const env = { ...process.env };
    for (const k of OPTS.concat(["SPEC_PROJECT_DIR", "CLAUDE_PROJECT_DIR", "COLUMNS"])) delete env[k];
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [CLI, "statusline"], { input, encoding: "utf8", env, cwd: none, timeout: 120000 });
    return { code: r.status, out: r.stdout || "", err: r.error ? r.error.code : null, ms: Date.now() - t0 };
  };
  const uncInputs = [js({ cwd: "\\\\192.0.2.1\\share\\proj" }), js({ workspace: { current_dir: "//192.0.2.1/share/proj", project_dir: "\\\\?\\UNC\\192.0.2.1\\share" } })];
  const uncMeasure = () => uncInputs.map((input) => { const base = slRun(js({ cwd: none })).ms; return { ...slRun(input), base, bound: 3 * base + 3000 }; });
  const silent = (r) => r.code === 0 && r.out === "" && !r.err;
  let uncRuns = uncMeasure();
  if (uncRuns.every(silent) && uncRuns.some((r) => r.ms >= r.bound)) uncRuns = uncMeasure(); // a timing-only miss: measured once more
  ok(uncRuns.every((r) => silent(r) && r.ms < r.bound),
    "1.16 C review 5: statusline with a network cwd / workspace folder (UNC, //host, \\\\?\\UNC) prints nothing and exits at once — no SMB connection (got " + js(uncRuns) + ")");
  // 1.16 C review 8: --print-config names a project's .claude/settings.local.json (the entry holds this machine's path).
  const pcEn = cli(["statusline", "--print-config", "--project", sp]);
  ok(pcEn.code === 0 && /\.claude\/settings\.local\.json/.test(pcEn.out) && !/to a project's \.claude\/settings\.json:/.test(pcEn.out),
    "1.16 C review 8: statusline --print-config points to ~/.claude/settings.json or a project's .claude/settings.local.json, never the committed .claude/settings.json (got " + js(pcEn.out.split("\n")[0]) + ")");
  // 1.16 C review 9: `import plan <path> --text "…"` is the engine's "path or text, not both" (spec_import's), never "Unknown track".
  const pt9 = path.join(tmp, "p16c-import-both");
  fs.mkdirSync(path.join(pt9, "plans"), { recursive: true });
  fs.writeFileSync(path.join(pt9, "plans", "x.md"), planMd);
  const both = cli(["import", "plan", "plans/x.md", "--text", planMd, "--project", pt9]);
  const bothJ = cli(["import", "plan", "plans/x.md", "--text", planMd, "--json", "--project", pt9]);
  let bothJo = null;
  try { bothJo = JSON.parse(bothJ.out); } catch { /* stays null */ }
  ok(both.code === 1 && /Pass either `path` or `text`, not both/.test(both.err) && !/Unknown track/i.test(both.err + both.out) && bothJ.code === 1 && bothJo && bothJo.ok === false &&
    /not both/.test(bothJo.error) && !fs.existsSync(path.join(pt9, ".specs", "dark-mode")),
    "1.16 C review 9: import plan <path> --text is refused as spec_import {path, text} is (path or text, not both) — nothing imported (got " + js([both.code, both.err.slice(0, 80), bothJo]) + ")");

  // 1.25.1 (review 7): the status line outside a dev-spec project (and the bare help) never load the engine — Claude Code runs the
  // status line after every message in every folder once it is installed user-wide, and each render loaded ~36 modules first
  // (136–220 ms). cli/completion.js statusProbe (statusLineProject's null rule, without the engine) decides first; it agrees with the
  // engine on every layout; a found project still renders its line. Timed against `node -e 0` and `version` (which loads the engine).
  {
    const C = require(path.join(__dirname, "completion.js"));
    const pr = path.join(tmp, "r7-sl-proj");
    S16.initProject(pr, ["core"], "en");
    S16.createFeature(pr, "Login", ["core"], "", undefined, "en");
    fs.mkdirSync(path.join(pr, "src", "deep"), { recursive: true });
    const hand = path.join(tmp, "r7-sl-hand");
    fs.mkdirSync(path.join(hand, ".specs"), { recursive: true }); // a hand-made empty .specs/: no dev-spec project for the status line
    const layouts = [[none], [pr], [path.join(pr, "src", "deep")], [none, pr], ["", none], ["${CLAUDE_PROJECT_DIR}", pr], ["//fileserver/share/p"], [hand], [path.join(hand, ".specs")], [null, 7, none]];
    const disagree = layouts.filter((c) => C.statusProbe(c) !== (S16.statusLineProject(c) !== null));
    const pre = path.join(tmp, "r7-sl-preload.js");
    // (1.27: the engine-free project probe, mcp/lib/probe.js, is no engine module — statusProbe runs it)
    fs.writeFileSync(pre, "process.on('exit', () => { const sep = String.fromCharCode(92); const m = Object.keys(require.cache).filter((f) => f.split(sep).join('/').includes('/mcp/lib/') && !f.split(sep).join('/').endsWith('/mcp/lib/probe.js')); process.stderr.write('LOADED ' + m.length); });");
    const envNo = { ...process.env };
    for (const k of ["SPEC_PROJECT_DIR", "CLAUDE_PROJECT_DIR", "COLUMNS"]) delete envNo[k];
    const loaded = (args, input, cwd) => spawnSync(process.execPath, ["-r", pre, CLI, ...args], { encoding: "utf8", input: input || "", cwd: cwd || none, env: envNo });
    const slNone = loaded(["statusline"], js({ cwd: none, workspace: { current_dir: none } }));
    const slProj = loaded(["statusline"], js({ cwd: pr }));
    const help = loaded(["help"]), dashHelp = loaded(["--help"]), bareOverview = loaded([]); // 1.42 UX-07: the bare overview loads none either
    const time = (args, input) => { const t0 = process.hrtime.bigint(); spawnSync(process.execPath, args, { input: input || "", cwd: none, env: envNo }); return Number(process.hrtime.bigint() - t0) / 1e6; };
    const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
    const measure = () => {
      const n0 = [], sl = [], ver = [];
      for (let i = 0; i < 5; i++) { n0.push(time(["-e", "0"])); sl.push(time([CLI, "statusline"], js({ cwd: none }))); ver.push(time([CLI, "version"])); }
      return [med(n0), med(sl), med(ver)];
    };
    let [n, s, v] = measure();
    if (!(s < v && s <= Math.max(250, 2.5 * n))) [n, s, v] = measure(); // timing-only miss: measure once more (testing.md)
    ok(!disagree.length && slNone.status === 0 && slNone.stdout === "" && /LOADED 0$/.test(slNone.stderr) &&
      slProj.status === 0 && /login/.test(slProj.stdout) && !/LOADED 0$/.test(slProj.stderr) &&
      help.status === 0 && /universal spec-driven CLI/.test(help.stdout) && /LOADED 0$/.test(help.stderr) && /LOADED 0$/.test(dashHelp.stderr) &&
      bareOverview.status === 0 && /^ {2}Commands: /m.test(bareOverview.stdout) && /LOADED 0$/.test(bareOverview.stderr) &&
      s < v && s <= Math.max(250, 2.5 * n),
      "1.25.1 r7: statusline outside a dev-spec project prints nothing without loading any engine module (statusProbe agrees with statusLineProject on " + layouts.length +
      " layouts), a project still gets its line; the bare help loads none either; statusline (no project) " + Math.round(s) + " ms vs node -e 0 " + Math.round(n) + " ms and `version` (the engine) " + Math.round(v) +
      " ms (got " + js([disagree, slNone.status, slNone.stderr.slice(-40), slProj.stdout.slice(0, 80), slProj.stderr.slice(-20), help.stderr.slice(-20), dashHelp.stderr.slice(-20)]) + ")");

    // Review 8 (ds-maint finding 5) — in a project the status line loaded the engine after every message. The render is kept
    // (cli/completion.js statusCache*) with the signature of its .specs/: the same payload renders again without the engine while
    // nothing under .specs/ changed and the render is fresh; a change under .specs/ (a tick) shows at once, an expired one renders anew.
    const prc = path.join(tmp, "r8-sl-cache");
    S16.initProject(prc, ["core"], "en");
    cFill(S16.createFeature(prc, "Ledger", ["core"], "", undefined, "en").dir, "Ledger");
    fs.writeFileSync(path.join(prc, ".specs", "ledger", "tasks.md"), "# Tasks: Ledger\n\n## Phase 1\n\n- [ ] 1. Post\n  - _Requirements: US-1.AC-1_\n- [ ] 2. Close\n  - _Requirements: US-1.AC-2_\n");
    S16.approvePhase(prc, "ledger", null, "t", { through: "tasks" });
    const payloadC = js({ cwd: prc, workspace: { current_dir: prc, project_dir: prc } });
    const first = loaded(["statusline"], payloadC), second = loaded(["statusline"], payloadC);
    S16.completeTask(prc, "ledger", 1, { summary: "posted" }); // a .specs/ change
    const third = loaded(["statusline"], payloadC), fourth = loaded(["statusline"], payloadC);
    const key = { cands: [prc, prc, prc].map((x) => path.resolve(x)), columns: null };
    const cacheFile = C.statusCacheFile(key);
    let expiredOk = false;
    try {
      const entry = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
      fs.writeFileSync(cacheFile, JSON.stringify({ ...entry, at: entry.at - C.STATUS_CACHE_TTL_MS - 1000 }));
      expiredOk = !/LOADED 0$/.test(loaded(["statusline"], payloadC).stderr);
    } catch { expiredOk = false; }
    const fresh = S16.statusLine(prc).line;
    all("review 8 (ds-maint 5): the status line's render is kept per payload with its .specs/ signature — the same payload again renders without the engine and as the engine does; a tick under .specs/ shows at once; an expired render loads the engine again (got " +
      js([first.stdout, first.stderr.slice(-12), second.stdout, second.stderr.slice(-12), third.stdout, third.stderr.slice(-12), fourth.stderr.slice(-12)]) + ")", {
      firstEngine: () => /ledger · 0\/2 tasks/.test(first.stdout) && !/LOADED 0$/.test(first.stderr),
      secondCached: () => second.stdout === first.stdout && /LOADED 0$/.test(second.stderr),
      tickShows: () => /ledger · 1\/2 tasks/.test(third.stdout) && !/LOADED 0$/.test(third.stderr) && third.stdout.trim() === fresh,
      againCached: () => fourth.stdout === third.stdout && /LOADED 0$/.test(fourth.stderr),
      cacheFile: () => fs.existsSync(cacheFile), expired: () => expiredOk,
      otherColumns: () => !/LOADED 0$/.test(spawnSync(process.execPath, ["-r", pre, CLI, "statusline"], { encoding: "utf8", input: payloadC, cwd: none, env: { ...envNo, COLUMNS: "30" } }).stderr),
    });

    // 1.30.1 — what the line reads OUTSIDE .specs/ showed only once the 10 s TTL ran out. The render reports the files it depends on
    // there (statusLine opts.reads — Phase 4's test files) and the cache signs them beside .specs/: a test written outside .specs/ shows
    // at the next render; the folder the candidates find is compared at each read (a .specs/ made nearer the cwd is a miss); a worktree
    // mapped to its checkout keeps its render 2 s (STATUS_CACHE_MAPPED_TTL_MS); a reported file changed as the render ran is not kept.
    const p4 = path.join(tmp, "r14-sl-tests");
    S16.initProject(p4, ["core"], "en");
    const f4 = S16.createFeature(p4, "Pay", ["tdd"], "", undefined, "en");
    cFill(f4.dir, "Pay");
    fs.writeFileSync(path.join(f4.dir, "test-plan.md"), "# Test Plan: Pay\n\n| Test ID | Covers | Type | File |\n|---|---|---|---|\n" +
      "| T-01 | US-1.AC-1 | unit | tests/pay.test.js |\n| T-02 | US-1.AC-2 | unit | tests/pay.test.js |\n");
    S16.approvePhase(p4, f4.slug, null, "t", { through: "test-plan" });
    const pay4 = js({ cwd: p4, workspace: { current_dir: p4, project_dir: p4 } });
    const t1 = loaded(["statusline"], pay4), t2 = loaded(["statusline"], pay4);
    const entry4 = (() => { try { return JSON.parse(fs.readFileSync(C.statusCacheFile({ cands: [p4, p4, p4].map((x) => path.resolve(x)), columns: null }), "utf8")); } catch { return null; } })();
    fs.mkdirSync(path.join(p4, "tests"), { recursive: true });
    fs.writeFileSync(path.join(p4, "tests", "pay.test.js"), "test('T-01 charges', () => {});\ntest('T-02 declines', () => {});\n"); // outside .specs/
    const t3 = loaded(["statusline"], pay4);
    // a .specs/ made nearer the session's folder (app/ becomes a project of its own) — in the ledger project (no outside file read: the
    // test just written above keeps p4's renders out of the cache for STATUS_CACHE_RACY_MS)
    const app = path.join(prc, "app");
    fs.mkdirSync(app, { recursive: true });
    const payApp = js({ cwd: app, workspace: { current_dir: app, project_dir: prc } });
    const n1 = loaded(["statusline"], payApp), n2 = loaded(["statusline"], payApp);
    S16.initProject(app, ["core"], "en");
    S16.createFeature(app, "Inner", ["core"], "", undefined, "en");
    const n3 = loaded(["statusline"], payApp);
    // the cache's own rules, in this process: a mapped render's shorter TTL, a file changed as the render ran
    const K = { cands: ["r14-unit"], columns: 1 }, now = Date.now(), sig = C.specsSignature(p4), rr = { ok: true, found: true, line: "x" };
    C.statusCacheWrite(K, p4, sig, rr, { at: now - 3000, near: p4, mapped: true });
    const mappedOld = C.statusCacheRead(K, now, p4);
    C.statusCacheWrite(K, p4, sig, rr, { at: now - 3000, near: p4 });
    const plainOld = C.statusCacheRead(K, now, p4), otherNear = C.statusCacheRead(K, now, app);
    fs.rmSync(C.statusCacheFile(K), { force: true });
    const racyFile = path.join(p4, "tests", "racy.test.js");
    fs.writeFileSync(racyFile, "test('T-02 x', () => {});\n"); // written just before the render "began": its mtime is past started - STATUS_CACHE_RACY_MS
    C.statusCacheWrite(K, p4, sig, rr, { started: Date.now(), near: p4, reads: [racyFile] });
    const racy = fs.existsSync(C.statusCacheFile(K));
    fs.rmSync(C.statusCacheFile(K), { force: true });
    all("1.30.1: the status line's cache signs what it read outside .specs/ — a Phase 4 test written outside .specs/ shows at the next render (write the tests → approve tests); a .specs/ made nearer the cwd is a miss; a worktree's mapped render keeps 2 s, a plain one 10 s; a reported file changed as the render ran is not kept (got " +
      js([t1.stdout, t1.stderr.slice(-10), t2.stderr.slice(-10), t3.stdout, t3.stderr.slice(-10), n1.stdout, n2.stderr.slice(-10), n3.stdout, n3.stderr.slice(-10), entry4 && entry4.outside]) + ")", {
      phase4: () => /write the tests/.test(t1.stdout) && !/LOADED 0$/.test(t1.stderr) && t2.stdout === t1.stdout && /LOADED 0$/.test(t2.stderr),
      signed: () => !!entry4 && entry4.near === path.resolve(p4) && entry4.outside.length === 1 && /pay\.test\.js$/.test(entry4.outside[0]),
      testShows: () => /approve tests/.test(t3.stdout) && !/LOADED 0$/.test(t3.stderr),
      nearer: () => /◆ ledger/.test(n1.stdout) && /LOADED 0$/.test(n2.stderr) && /◆ inner/.test(n3.stdout) && !/LOADED 0$/.test(n3.stderr),
      mappedTtl: () => mappedOld === null && !!plainOld && plainOld.line === "x" && otherNear === null && C.STATUS_CACHE_MAPPED_TTL_MS < C.STATUS_CACHE_TTL_MS,
      racy: () => racy === false,
    });

    // 1.42 perf-5 — a miss within the TTL walked .specs/ twice: the lookup took the signature to compare, then the render took it again
    // (46–63 ms at 40 features, ~200 at 200). The lookup's signature is reused for the render it keeps — this project's only, and only
    // one the lookup took. A count, never a time: the lstats under .specs/ of a miss on a FRESH entry whose .specs/ changed (one walk
    // to compare, none more) equal those of a miss on an EXPIRED entry (no compare, one walk); 1.41.2 made one walk more. An entry of
    // another project (the same candidates) is compared on its own project and the render signs its own.
    {
      const p5 = path.join(tmp, "perf5-sl");
      S16.initProject(p5, ["core"], "en");
      for (const n of ["Alpha", "Beta", "Gamma"]) cFill(S16.createFeature(p5, n, ["core"], "", undefined, "en").dir, n);
      const pay5 = js({ cwd: p5, workspace: { current_dir: p5, project_dir: p5 } });
      const key5 = { cands: [p5, p5, p5].map((x) => path.resolve(x)), columns: null };
      const file5 = C.statusCacheFile(key5);
      const entry = () => { try { return JSON.parse(fs.readFileSync(file5, "utf8")); } catch { return null; } };
      const sl5 = () => cli(["statusline"], { input: pay5, cwd: none });
      const under = path.join(p5, ".specs") + path.sep;
      const lstats = (fn) => { let out; const n = fsCalls(under, () => { out = fn(); }).lstatSync || 0; return { n, out }; };
      fs.rmSync(file5, { force: true });
      sl5(); // the entry
      const e0 = entry();
      fs.writeFileSync(file5, JSON.stringify({ ...e0, at: e0.at - C.STATUS_CACHE_TTL_MS - 1000 }));
      const A = lstats(sl5); // expired: no compare, the render's one walk
      const eA = entry(), sigA = C.specsSignature(p5);
      const bump = new Date(Date.now() - 60000);
      fs.utimesSync(path.join(p5, ".specs", "alpha", "requirements.md"), bump, bump); // a change the fresh entry's signature misses
      const B = lstats(sl5); // fresh, changed: the compare's walk, reused
      const eB = entry(), sigB = C.specsSignature(p5);
      // another project's entry under these candidates (the test owns the file): compared on ITS .specs/, a miss once that changed —
      // the render signs p5, never with the other project's walk
      const other = path.join(tmp, "perf5-sl-other");
      S16.initProject(other, ["core"], "en");
      C.statusCacheWrite(key5, other, C.specsSignature(other), { ok: true, found: true, line: "other" }, { near: eB.near });
      fs.utimesSync(path.join(other, ".specs", "roadmap.json"), bump, bump);
      const crossed = sl5();
      const eC = entry();
      all("1.42 perf-5: a status-line miss walks .specs/ once — a fresh entry whose .specs/ changed costs the lstats of an expired one (1.41.2: one walk more), the render keeping the signature the lookup took; another project's entry is compared on its own project and the render signs its own (got " +
        js({ A: A.n, B: B.n, lines: [A.out.out.trim(), B.out.out.trim(), crossed.out.trim()], sigs: [!!eA && eA.sig === sigA, !!eB && eB.sig === sigB, !!eC && eC.project === path.resolve(p5) && eC.sig === C.specsSignature(p5)] }) + ")", {
        counted: () => A.n > 0,
        "one walk per miss": () => B.n === A.n,
        rendered: () => /◆ /.test(A.out.out) && B.out.out === A.out.out && crossed.out === A.out.out,
        "each kept entry signs the state it rendered": () => !!eA && eA.sig === sigA && !!eB && eB.sig === sigB,
        "another project's walk never signs this one": () => !!eC && eC.project === path.resolve(p5) && eC.sig === C.specsSignature(p5),
      });
    }
  }

  // 1.43 B11 — the status line's cache lives in the OS temp folder under a guessable name; on a shared one (a Linux /tmp) another
  // account could plant there. The write followed a link at its temp name (the link's target overwritten) and the read followed a
  // link, blocked on a FIFO and served another account's entry (escape codes included). Now the temp file is created exclusive
  // ("wx", 0o600) and the entry is read only when it is a regular file this account owns. Mutations listed before the fixtures:
  // W1 "wx" → "w" (a) · W2 the mode dropped (e; win32 skips it) · R1 the lstat check dropped (b, c) · R2 !isFile → isSymbolicLink (c: a
  // FIFO is no link) · R3 the uid clause dropped (d) · R4 lstat → stat (b) · R5 the check after the read (c).
  {
    const C = require(path.join(__dirname, "completion.js"));
    const px = path.join(tmp, "b11-sl-cache");
    S16.initProject(px, ["core"], "en");
    const sig = C.specsSignature(px), rr = { ok: true, found: true, line: "ours" };
    const K = (n) => ({ cands: ["b11-unit-" + n + "-" + process.pid], columns: 7 });
    const linkOk = (() => { const t = path.join(tmp, "b11-link-probe"); try { fs.writeFileSync(t + ".target", "x"); fs.symlinkSync(t + ".target", t); fs.rmSync(t); return true; } catch { return false; } })();
    // (a) a link planted at the write's temp name, to an existing file: the write refuses, the target is untouched, no entry kept.
    // The name is statusCacheTmpFile's (1.44 fix round 2, R2-DSD-03: built here, a write that stopped calling it planted nothing in
    // its way and passed) — with no entry kept, a writer that builds its own temp name fails here
    if (linkOk) {
      const victim = path.join(tmp, "b11-victim.txt");
      fs.writeFileSync(victim, "VICTIM\n");
      const ka = K("a"), tmpName = typeof C.statusCacheTmpFile === "function" ? C.statusCacheTmpFile(C.statusCacheFile(ka)) : C.statusCacheFile(ka) + "." + process.pid + ".tmp";
      fs.rmSync(C.statusCacheFile(ka), { force: true });
      fs.rmSync(tmpName, { force: true });
      fs.symlinkSync(victim, tmpName);
      C.statusCacheWrite(ka, px, sig, rr, { near: px });
      const victimAfter = fs.readFileSync(victim, "utf8"), kept = fs.existsSync(C.statusCacheFile(ka));
      try { fs.rmSync(tmpName, { force: true }); fs.rmSync(C.statusCacheFile(ka), { force: true }); } catch { /* best-effort */ }
      ok(victimAfter === "VICTIM\n" && kept === false, "1.43 B11 (a): a link planted at the status cache's temp name (statusCacheTmpFile's) — the write refuses (wx): the link's target is untouched, no entry kept (got " + js({ victimAfter, kept }) + ")");
      // (b) the cache entry itself a LINK to a well-formed, fresh entry: a miss (lstat: never through a link)
      const kb = K("b"), fileB = C.statusCacheFile(kb), planted = path.join(tmp, "b11-planted.json");
      fs.rmSync(fileB, { force: true });
      C.statusCacheWrite(kb, px, sig, rr, { near: px });
      const real = C.statusCacheRead(kb, Date.now(), px); // the regular file this account wrote: read
      fs.writeFileSync(planted, fs.readFileSync(fileB, "utf8").replace('"ours"', '"PLANTED \\u001b]8;;x\\u0007"'));
      fs.rmSync(fileB, { force: true });
      fs.symlinkSync(planted, fileB);
      const viaLink = C.statusCacheRead(kb, Date.now(), px);
      try { fs.rmSync(fileB, { force: true }); } catch { /* best-effort */ }
      ok(!!real && real.line === "ours" && viaLink === null, "1.43 B11 (b): a status cache entry that is a link (to a fresh, well-formed entry) is a miss; this account's regular file is read (got " + js({ real, viaLink }) + ")");
    } else {
      skip("1.43 B11 (a): a link planted at the status cache's temp name", "links not creatable here");
      skip("1.43 B11 (b): a status cache entry that is a link", "links not creatable here");
    }
    if (process.platform !== "win32" && typeof process.getuid === "function") {
      // (c) a FIFO at the cache name: the lookup returns at once (a child: the old read blocked on it until the timeout)
      const kc = K("c"), fileC = C.statusCacheFile(kc);
      fs.rmSync(fileC, { force: true });
      const made = spawnSync("mkfifo", [fileC], { encoding: "utf8" }).status === 0;
      if (made) {
        const child = spawnSync(process.execPath, ["-e", "const C=require(process.argv[1]);process.stdout.write(JSON.stringify(C.statusCacheLookup(JSON.parse(process.argv[2]))))",
          path.join(__dirname, "completion.js"), JSON.stringify(kc)], { encoding: "utf8", timeout: 5000 });
        try { fs.rmSync(fileC, { force: true }); } catch { /* best-effort */ }
        ok(child.status === 0 && child.stdout === js({ r: null, project: null, signed: false, sig: null }),
          "1.43 B11 (c): a FIFO planted at the status cache's name is a miss at once — no blocked read (got " + js({ status: child.status, signal: child.signal, out: child.stdout, err: (child.stderr || "").slice(0, 200) }) + ")");
      } else skip("1.43 B11 (c): a FIFO at the status cache's name", "no mkfifo here");
      // (d) an entry another account owns (lstat reports another uid for that one path): a miss
      const kd = K("d"), fileD = C.statusCacheFile(kd);
      fs.rmSync(fileD, { force: true });
      C.statusCacheWrite(kd, px, sig, rr, { near: px });
      const lst = fs.lstatSync;
      let foreign;
      try {
        fs.lstatSync = function (p, ...rest) { const st = lst.call(fs, p, ...rest); if (path.resolve(String(p)) === path.resolve(fileD)) { const o = Object.create(st); Object.defineProperty(o, "uid", { value: st.uid + 1 }); return o; } return st; };
        foreign = C.statusCacheRead(kd, Date.now(), px);
      } finally { fs.lstatSync = lst; }
      const own = C.statusCacheRead(kd, Date.now(), px);
      // (e) the entry this account writes is its own alone: no group / other bits
      const mode = fs.statSync(fileD).mode & 0o777;
      try { fs.rmSync(fileD, { force: true }); } catch { /* best-effort */ }
      ok(foreign === null && !!own && own.line === "ours", "1.43 B11 (d): a status cache entry another account owns is a miss; this account's is read (got " + js({ foreign, own }) + ")");
      ok((mode & 0o077) === 0, "1.43 B11 (e): the status cache entry is written 0600 — this account's alone (got " + mode.toString(8) + ")");
    } else {
      skip("1.43 B11 (c): a FIFO at the status cache's name", "POSIX only");
      skip("1.43 B11 (d): an entry another account owns", "POSIX only (no getuid)");
      skip("1.43 B11 (e): the entry's mode", "POSIX only");
    }
  }

  // 1.25.1 (review 7): in a plugin's versioned cache folder the status line command printed `node "<…/<version>/cli/dev-spec.js>"
  // statusline` — gone at the first plugin update. It now finds the newest installed version at each run (the completion scripts'
  // rule): run through the platform's shell (cmd.exe / sh) and bash where there is one, against a fake cache whose old version is gone.
  {
    const C = require(path.join(__dirname, "completion.js"));
    const base = path.join(tmp, "r7-cache", "plugins", "cache", "mkt", "dev-spec-driven");
    for (const v of ["1.2.0", "1.9.0", "1.10.0", "notes"]) {
      const d = path.join(base, v, "cli");
      fs.mkdirSync(d, { recursive: true });
      if (v !== "notes") fs.writeFileSync(path.join(d, "dev-spec.js"), `process.stdout.write("v${v} " + process.argv.slice(2).join(" ") + " " + require("path").basename(__filename));\n`);
    }
    const cli19 = path.join(base, "1.9.0", "cli", "dev-spec.js");
    const r = C.statuslineCommand(cli19);
    fs.rmSync(path.join(base, "1.9.0"), { recursive: true, force: true }); // the version the command was printed from is removed
    const viaShell = spawnSync(r.command, { shell: true, encoding: "utf8", input: "{}", timeout: 30000 });
    const bashOk = spawnSync("bash", ["-c", "exit 0"], { encoding: "utf8" }).status === 0;
    const viaBash = bashOk ? spawnSync("bash", ["-c", r.command], { encoding: "utf8", input: "{}", timeout: 30000 }) : null;
    const plain = C.statuslineCommand(path.join(tmp, "a clone", "cli", "dev-spec.js"));
    const odd = C.statuslineCommand(path.join(tmp, "we$ird", "dev-spec-driven", "1.0.0", "cli", "dev-spec.js"));
    const L = C.STATUSLINE_LAUNCHER;
    ok(r.follows === true && !/["$`%!\\]/.test(L) && viaShell.status === 0 && viaShell.stdout === "v1.10.0 statusline dev-spec.js" &&
      (!viaBash || (viaBash.status === 0 && viaBash.stdout === "v1.10.0 statusline dev-spec.js")) &&
      plain.follows === false && /^node ".*a clone\/cli\/dev-spec\.js" statusline$/.test(plain.command) && odd.follows === false &&
      ["en", "pt", "es"].every((l) => /\/spec-setup statusline/.test(S16.msg(l).claudeCode.statusLine.config.cacheFollows)),
      "1.25.1 r7: statusline --print-config in a versioned plugin folder prints a command that runs the NEWEST installed version (1.10.0 over 1.2.0, numeric parts) even after the printed one is removed — the platform shell" +
      (viaBash ? " and bash" : " (bash: skipped)") + " alike; a clone (or a path holding $ % ! \" `) keeps the plain command (got " +
      js([r.follows, viaShell.status, viaShell.stdout, viaShell.stderr.slice(0, 200), viaBash && viaBash.stdout, plain.command]) + ")");
  }
  try { fs.rmSync(none, { recursive: true, force: true }); } catch { /* best-effort */ }
};
