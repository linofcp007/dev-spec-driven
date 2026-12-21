"use strict";
// dev-guardian's gate on the CLI (1.29) — init --guardian, finish --run reading its exit code and JSON report (EN / PT / ES, every shell), a sub-project's check, the offer, the budget.

const fs = require("fs");
const path = require("path");
const MSG = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js")).msg; // a message checked against its i18n entry, not a pinned sentence (1.30)
const { spawnSync } = require("child_process");

// What the 09-evidence-guardian*.js files share (1.59: this file was the CLI suite's second-longest — ~50 s in one process, its
// git rows one after the other; they are files of their own now, by topic, each row as it was, run beside each other): the CLI
// in-process, finish --run awaited, the fake dev-guardian (3.3.0's report shape and its knobs) and a project whose feature is done.
exports.kit = ({ runIn, spawnAsync, tmp, require, __dirname }) => {
  const S = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const js = (v) => JSON.stringify(v);
  const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
  const write = (dir, rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  const CMD = "node .specs/guardian.cjs scan --project . --fail-on high --format json";
  const LAUNCHER_129 = fs.readFileSync(path.join(__dirname, "..", "mcp", "tests", "fixtures", "guardian-launcher-1.29.cjs"), "utf8");
  const cli = (proj, args, env) => runIn([...args, "--project", proj], { env: { ...process.env, ...(env || {}) } });
  // finish --run runs the check: in-process, awaited (1.30 — spawnAsync: the CLI's own process start saved; the check is still a process)
  const finishRun = async (proj, slug, env, extra) => {
    const r = await spawnAsync(["finish", slug, "--run", "--project", proj, ...(extra || [])], { env: { ...process.env, ...env } });
    return { out: (r.stdout || "") + (r.stderr || ""), stdout: r.stdout || "", code: r.status };
  };
  // a fake dev-guardian: the JSON report of a gate (FAKE_EXIT 0 · 1 · 2) in 3.3.0's shape (tool_version, baseline_status) — FAKE_SHAPE=old:
  // 3.2.1's (neither) —, or a usage error on stderr (3; FAKE_NOISE: 30 lines after it). FAKE_MISMATCH: the report says exit 1, the process
  // exits 0. FAKE_MARK: a file it writes when it runs. FAKE_REPORTS: it writes .guardian/reports/<n>.json in the project, as dev-guardian does.
  // FAKE_V34 (1.30.2 — dev-guardian 3.4.0's keys, each scan step repeating its line): "accepted" (a per-file timeout accepted in
  // .guardian/scan.yml, an unused acceptance, a taint note and the dropped-baseline note) · "timeout" (a Semgrep timeout not accepted) ·
  // "gout" (a tracked file in .guardian/'s output: kind other, dev-guardian's remedy) · "acceptedDetails" (3.4.0's accepted_gap_details beside
  // lines of a wording the line reader can't parse, and two unused acceptances) · "acceptedOwn" (the accepted file is the feature's own,
  // src/login.js) · "changed" (review 12 — dev-guardian 3.4.0's final entry for a listed file that changed since: cause
  // accepted_file_changed, its own remedy) · "changedWording" (the same case in a pre-release build: no cause, the wording alone, a gap
  // line of ~420 characters, the "list it there" remedy) · "integrity" (1.41.0 W — dev-guardian 3.17: a weakened test and an added
  // suppression below the gate, each of its own pass).
  const INTEGRITY = [{ fingerprint: "a", tool: "guardian-test-integrity", severity: "medium", category: "quality", title: "a skipped test", rule_id: "test-skipped", file_path: "tests/b.test.js", line_start: 9, fix_available: false },
    { fingerprint: "b", tool: "guardian-suppressions", severity: "low", category: "quality", title: "an added suppression", rule_id: "scanner-suppression-added", file_path: "src/c.py", line_start: 4, fix_available: false }];
  const CHANGED ={ tool: "semgrep", kind: "file_timeout", detail: "security_scan_full: semgrep ran with reduced coverage (partial) — not accepted: Timeout on src/huge.js, listed in .guardian/scan.yml semgrep.accept_timeouts, but changed since BASE: …",
    remedy: "The file is listed in .guardian/scan.yml semgrep.accept_timeouts, but it changed since that acceptance was reviewed (…): review the change as if no SAST ran on it, then raise semgrep.timeout … — or, after review, commit .guardian/scan.yml again … to accept the file as it is now.",
    gating: true, cause: "accepted_file_changed" };
  // 1.51: dev-guardian 3.24's two findings of one line (a directive of each of two scanners) beside another file's, named from the scan's
  // --project (a sub-project's check reports src/login.js for api/src/login.js)
  const SUP = (line) => ({ fingerprint: "s" + line, tool: "guardian-suppressions", severity: "medium", category: "quality", title: "s", rule_id: "scanner-suppression-added", file_path: "src/login.js", line_start: 4, fix_available: false });
  const TWINS = [SUP(1), SUP(2), { fingerprint: "o", tool: "semgrep", severity: "high", category: "security", title: "js.sqli", rule_id: "js.sqli", file_path: "lib/other.js", line_start: 7, fix_available: false }];
  const fake = path.join(tmp, "dg-fake", "dev-guardian.mjs");
  write(tmp, "dg-fake/dev-guardian.mjs", [
    "const CHANGED = " + JSON.stringify(CHANGED) + ";",
    "const INTEGRITY = " + JSON.stringify(INTEGRITY) + ";",
    "const TWINS = " + JSON.stringify(TWINS) + ";",
    "import fs from \"node:fs\";",
    "const code = Number(process.env.FAKE_EXIT || 0);",
    "const steps = (l) => [\"security_scan_full: \" + l, \"map_attack_surface: \" + l];",
    "const det = (tool, kind, detail, remedy, gating) => ({ tool, kind, detail, remedy, gating });",
    "const TR = \"Raise semgrep.timeout in .guardian/scan.yml, or after review list the file under semgrep.accept_timeouts there and commit it.\";",
    "const ACC = steps(\"semgrep timed out on src/big.js — accepted (.guardian/scan.yml semgrep.accept_timeouts)\");",
    "const NOTES = steps(\"semgrep taint analysis incomplete (Semgrep fixpoint timeout) in 1 file(s): src/a.js — taint findings in those functions may be missing (not gating)\").concat([\"baseline: 1 entry could not be read and is no longer suppressed\"]);",
    "const TO = steps(\"semgrep ran with reduced coverage (partial: 1 file(s) only partly parsed (Timeout: src/big.js)) — not accepted: Timeout on src/big.js\");",
    "const GOUT = steps(\"semgrep ran with reduced coverage (1 file(s) git tracks in .guardian/'s generated output were not scanned: .guardian/reports/evil.js)\");",
    "const CHG = steps(\"semgrep ran with reduced coverage (partial: 1 file(s) only partly parsed — findings in the unparsed spans may be missing (Timeout: src/big.js)) — not accepted: Timeout on src/big.js, listed in .guardian/scan.yml semgrep.accept_timeouts, but changed since BASE: an acceptance covers a file only as it was at the ref — review the change as if no SAST ran on it, or raise semgrep.timeout\");",
    "const GOUT_R = \"Stop tracking the named files (`git rm --cached <file>`) and move any code they hold out of .guardian/ — dev-guardian's reports, database and dashboard are never committed, and no scan reads them.\";",
    "const v34 = ({ accepted: { coverage: \"partial\", accepted_gaps: ACC, unused_timeout_acceptances: [\"src/gone.js\"], coverage_notes: NOTES, coverage_gap_details: ACC.map((l) => det(\"semgrep\", \"file_timeout\", l, TR, false)) },",
    "  timeout: { coverage_gaps: TO, coverage_gap_details: TO.map((l) => det(\"semgrep\", \"file_timeout\", l, TR, true)) },",
    "  gout: { coverage_gaps: GOUT, coverage_gap_details: GOUT.map((l) => det(\"semgrep\", \"other\", l, GOUT_R, true)) },",
    "  acceptedDetails: { tool_version: \"3.4.0\", coverage: \"partial\", accepted_gaps: steps(\"semgrep: src/big.js not analysed (Timeout) — accepted in .guardian/scan.yml\"),",
    "    accepted_gap_details: [0, 1].map(() => ({ tool: \"semgrep\", kind: \"file_timeout\", file: \"src/big.js\", reason: \"Timeout\" })), unused_timeout_acceptances: [\"src/gone.js\", \"src/old.js\"] },",
    "  acceptedOwn: { coverage: \"partial\", accepted_gaps: steps(\"semgrep timed out on src/login.js — accepted (.guardian/scan.yml semgrep.accept_timeouts)\"),",
    "    accepted_gap_details: [0, 1].map(() => ({ tool: \"semgrep\", kind: \"file_timeout\", file: \"src/login.js\", reason: \"Timeout — accepted by .guardian/scan.yml semgrep.accept_timeouts\" })) },",
    "  changed: { coverage_gaps: [CHANGED.detail], coverage_gap_details: [CHANGED] },",
    "  changedWording: { coverage_gaps: CHG, coverage_gap_details: CHG.map((l) => det(\"semgrep\", \"file_timeout\", l, TR, true)) },",
    "  integrity: { tool_version: \"3.17.0\", new_findings: INTEGRITY }, twins: { tool_version: \"3.24.0\", new_findings: TWINS, blocking_findings: TWINS } })[process.env.FAKE_V34 || \"\"] || {};",
    "if (process.env.FAKE_MARK) fs.writeFileSync(process.env.FAKE_MARK, process.argv.slice(2).join(\" \"));",
    "if (process.env.FAKE_REPORTS) { fs.mkdirSync(\".guardian/reports\", { recursive: true }); fs.writeFileSync(\".guardian/reports/\" + Date.now() + \".json\", \"{}\"); }",
    "const f = (severity, rule, file, line) => ({ fingerprint: \"x\", tool: \"semgrep\", severity, category: \"security\", title: rule, rule_id: rule, file_path: file, line_start: line, fix_available: false });",
    "const blocking = code === 1 || process.env.FAKE_MISMATCH ? [f(\"high\", \"js.xss\", \"lib/other.js\", 7), f(\"high\", \"js.sqli\", \"src/login.js\", 12)] : [];",
    "const shape = process.env.FAKE_SHAPE === \"old\" ? {} : { tool_version: \"3.3.0\", baseline_status: \"present\" };",
    "if (code === 3) { console.error(\"error: Unknown flag: --bogus\"); if (process.env.FAKE_NOISE) for (let i = 0; i < 30; i++) console.error(\"  at frame \" + i); process.exitCode = 3; }",
    "else {",
    "  process.stdout.write(JSON.stringify({ exit_code: process.env.FAKE_MISMATCH ? 1 : code, coverage: code === 2 ? \"partial\" : \"full\", coverage_gaps: code === 2 ? [\"trivy: not installed\"] : [],",
    "    new_findings: blocking, blocking_findings: blocking, baseline_absent: false, ...shape, ...v34 }, null, 2) + \"\\n\");",
    "  process.exitCode = code;",
    "}",
    ""].join("\n"));
  const project = (name, lang) => {
    const p = path.join(tmp, name);
    S.initProject(p, ["core"], lang, {});
    const f = S.createFeature(p, "Login", ["core"]);
    write(p, "src/login.js", "module.exports = 1;\n");
    write(f.dir, "tasks.md", "- [x] 1. Build it\n  _Implements: src/login.js_\n");
    return { p, slug: f.slug };
  };
  const stateOf = (x) => json(fs.readFileSync(path.join(x.p, ".specs", x.slug, ".state.json"), "utf8"));
  // the fake's environment: its exit code, and any of its FAKE_* knobs
  const env = (code, extra) => ({ DEV_GUARDIAN_CLI: fake, FAKE_EXIT: String(code), ...(extra || {}) });
  return { S, js, json, write, CMD, LAUNCHER_129, cli, finishRun, CHANGED, fake, project, stateOf, env };
};

exports.run = async ({ ok, all, runIn, spawnIn, spawnAsync, tmp, require, __dirname }) => {
  const { S, js, json, write, CMD, cli, finishRun, project, stateOf, env } = exports.kit({ runIn, spawnAsync, tmp, require, __dirname });

  // init --guardian (bare = on), --guardian off, a bad value; --json reports `guardian`; the approval-free, offered-never-set rule
  {
    const x = project("dg-init", "en");
    const on = cli(x.p, ["init", "--guardian"]);
    const rm = json(fs.readFileSync(path.join(x.p, ".specs", "roadmap.json"), "utf8"));
    const launcher = fs.existsSync(path.join(x.p, ".specs", "guardian.cjs"));
    const onJ = json(cli(x.p, ["init", "--guardian", "on", "--json"]).out);
    const off = cli(x.p, ["init", "--guardian", "off"]);
    const bad = cli(x.p, ["init", "--guardian", "maybe"]);
    const badJ = json(spawnIn(["init", "--guardian=maybe", "--json", "--project", x.p], { env: process.env }).stdout);
    const after = json(fs.readFileSync(path.join(x.p, ".specs", "roadmap.json"), "utf8"));
    all("1.29 init --guardian: a bare --guardian (or on) stores meta.checks.guardian = `" + CMD + "` and writes .specs/guardian.cjs (its note printed — 1.30: project-wide, no baseline yet, the .gitignore lines); off removes both; another value is refused before anything is written (exit 1); --json is spec_init's result (got " +
      js([on.out.split("\n").slice(-2), onJ && onJ.guardian, off.out.split("\n").slice(-2), bad.out.trim(), badJ]) + ")", {
      on: on.code === 0 && rm.meta.checks.guardian === CMD && launcher && on.out.includes(MSG("en").guardian.on(CMD)) &&
        /It is project-wide/.test(on.out) && /No baseline yet/.test(on.out) && /\.gitignore: \*\*\/\.guardian\/\*/.test(on.out),
      json: !!onJ && onJ.guardian === true && onJ.checks.guardian === CMD,
      off: off.code === 0 && /The project check 'guardian' is off/.test(off.out) && !fs.existsSync(path.join(x.p, ".specs", "guardian.cjs")) && !(after.meta.checks || {}).guardian,
      bad: bad.code === 1 && /--guardian expects on or off \(got 'maybe'\) — a bare --guardian is on/.test(bad.out) && !!badJ && badJ.ok === false,
    });
  }

  // finish --run runs the check like any other and reads it: 0 pass · 1 the findings, the feature's file first, how to clear them ·
  // 2 incomplete · 3 dev-guardian's own message; under bash and cmd.exe / PowerShell where they are; EN / PT / ES.
  {
    const en = project("dg-fin-en", "en");
    S.initProject(en.p, [], undefined, { guardian: true });
    const r0 = await finishRun(en.p, en.slug, env(0));
    const r1 = await finishRun(en.p, en.slug, env(1));
    const r2 = await finishRun(en.p, en.slug, env(2));
    const r3 = await finishRun(en.p, en.slug, env(3));
    const r1j = json((await finishRun(en.p, en.slug, env(1), ["--json"])).stdout);
    const nf = await finishRun(en.p, en.slug, { DEV_GUARDIAN_CLI: path.join(tmp, "no-such", "dev-guardian.mjs") });
    const st = stateOf(en).finishChecks.guardian;
    all("1.29 finish --run with the guardian check: its verdict printed instead of the JSON (pass; N new findings at or above high with the feature's own file first; incomplete scan; dev-guardian's own message; not found) and recorded — the report never stored; the blocker says how to clear it, never to force; --json carries suiteChecks[].guardian (got " +
      js([r0.out.split("\n").slice(0, 3), r1.out.split("\n").slice(0, 5), r2.out.split("\n")[1], r3.out.split("\n")[1], nf.out.split("\n")[1]]) + ")", {
      ran: r0.out.startsWith("$ " + CMD + "   (guardian)\n"),
      pass: /\n {2}dev-guardian: pass — no new finding at or above high \(dev-guardian from DEV_GUARDIAN_CLI=[^)]*dev-guardian\.mjs\)\n/.test(r0.out) && !/the project check 'guardian' failed/.test(r0.out) && !/update dev-guardian/.test(r0.out),
      blocked: /\n {2}dev-guardian: 2 new finding\(s\) at or above high, 1 in this feature's files[^\n]*\n {4}src\/login\.js:12 js\.sqli \(high\) \[this feature\]\n {4}lib\/other\.js:7 js\.xss \(high\)\n/.test(r1.out) &&
        /✗ the project check 'guardian' failed — dev-guardian: 2 new finding\(s\)[^\n]*Never force the finish without the user\./.test(r1.out) && r1.code === 1 && !/"exit_code"/.test(r1.out),
      incomplete: /\n {2}dev-guardian could not complete every scan or read every change \(incomplete scan: trivy: not installed\)[^\n]*\n/.test(r2.out) && /Install the missing scanner/.test(r2.out),
      config: /\n {2}dev-guardian gave no result — a configuration or usage error: error: Unknown flag: --bogus/.test(r3.out),
      notFound: /\n {2}dev-guardian was not found — install the dev-guardian plugin, or set DEV_GUARDIAN_CLI/.test(nf.out),
      json: !!r1j && r1j.suiteChecks[0].guardian.verdict === "blocked" && r1j.suiteChecks[0].guardian.top[0].own === true && js(r1j.recordedChecks) === js([{ name: "guardian", exitCode: 1, guardian: "blocked" }]),
      stored: !!st && st.guardian.verdict === "not-found" && st.exitCode === 3 && !js(st).includes("blocking_findings"),
    });
    const pt = project("dg-fin-pt", "pt");
    S.initProject(pt.p, [], undefined, { guardian: true });
    const es = project("dg-fin-es", "es");
    S.initProject(es.p, [], undefined, { guardian: true });
    const p1 = await finishRun(pt.p, pt.slug, env(1));
    const e2 = await finishRun(es.p, es.slug, env(2));
    all("1.29 finish --run's guardian lines in the feature's language — PT / ES (got " + js([p1.out.split("\n").slice(1, 3), e2.out.split("\n")[1]]) + ")", {
      pt: /\n {2}dev-guardian: 2 finding\(s\) novo\(s\) de gravidade high ou superior, 1 nos ficheiros desta feature[^\n]*\n {4}src\/login\.js:12 js\.sqli \(high\) \[esta feature\]/.test(p1.out) && /✗ a verificação do projeto 'guardian' falhou/.test(p1.out),
      es: /\n {2}dev-guardian no pudo ejecutar todos los escáneres o leer todos los cambios \(escaneo incompleto: trivy: not installed\)[^\n]*\n/.test(e2.out) && /✗ la verificación del proyecto 'guardian' falló/.test(e2.out),
    });
    // the stored command is shell-neutral: the same verdict under every shell finish --run can use here (POSIX: sh always —
    // an Alpine image has no bash —, and bash where it exists)
    const shells = (process.platform === "win32" ? ["cmd", "bash", "powershell", "pwsh"] : ["sh", "bash"]).filter((sh) => spawnSync(sh === "cmd" ? "cmd.exe" : sh, sh === "cmd" ? ["/c", "exit 0"] : sh === "bash" || sh === "sh" ? ["-c", "exit 0"] : ["-NoProfile", "-Command", "exit 0"], { timeout: 20000 }).status === 0);
    const bySh = [];
    for (const sh of shells) bySh.push([sh, await finishRun(en.p, en.slug, env(1), ["--shell", sh])]);
    const badSh = bySh.filter(([, r]) => !/\n {2}dev-guardian: 2 new finding\(s\) at or above high, 1 in this feature's files/.test(r.out)).map(([sh, r]) => sh + ": " + r.out.slice(0, 200));
    ok(shells.length >= 1 && !badSh.length, "1.29 the guardian check's command runs alike under " + shells.join(", ") + " (no shell syntax but its arguments) (bad: " + js(badSh) + ")");
  }
  // 1.51 (DGX, R1-PROSE-05): finish --run over a sub-project's check (--project api): dev-guardian's src/login.js is the project's
  // api/src/login.js — the feature's own, first; one line's two findings are named once, and no "+N more" counts the twin
  {
    const x = project("dg-fin-sub", "en");
    write(x.p, "api/src/login.js", "module.exports = 1;\n");
    write(path.join(x.p, ".specs", x.slug), "tasks.md", "- [x] 1. Build it\n  _Implements: api/src/login.js_\n");
    S.initProject(x.p, [], undefined, { guardian: true });
    S.initProject(x.p, [], undefined, { checks: { guardian: CMD.replace("--project . --fail-on high", "--project api --fail-on medium") } });
    const r = await finishRun(x.p, x.slug, env(1, { FAKE_V34: "twins" }));
    const G = MSG("en").guardian, lines = r.out.split("\n");
    const own = "    " + G.finding("api/src/login.js:4", "scanner-suppression-added", "medium", true, ""), other = "    " + G.finding("api/lib/other.js:7", "js.sqli", "high", false, "");
    all("1.51: finish --run over a sub-project's dev-guardian check (--project api) — its findings named as the project's api/… files, the feature's own first and counted; one line's two findings named once, no '+N more' for the twin (got " +
      js(lines.filter((l) => /dev-guardian|login|other|more/.test(l))) + ")", {
      head: lines.some((l) => l.startsWith("  " + G.blocked(3, "medium", 2))),
      own: lines.filter((l) => l === own).length === 1 && lines.indexOf(own) < lines.indexOf(other),
      other: lines.includes(other),
      more: !lines.some((l) => l.trim() === G.more(1)),
    });
  }
  // 1.51 (review 1, R1-REST-02): a scan's segment whose separator sits inside a quote is no settled folder — the check's LAST --project
  // (the project itself, after a quoted value holding the separator) is read from the project's root, as before: the feature's own file
  {
    const x = project("dg-fin-quoted", "en");
    S.initProject(x.p, [], undefined, { guardian: true });
    S.initProject(x.p, [], undefined, { checks: { guardian: CMD.replace("--project . --fail-on high", "--project api --base-url \"http://localhost:3000/?a=1&b=2\" --project . --fail-on medium") } });
    const r = await finishRun(x.p, x.slug, env(1, { FAKE_V34: "twins" }));
    const G = MSG("en").guardian, lines = r.out.split("\n");
    const own = "    " + G.finding("src/login.js:4", "scanner-suppression-added", "medium", true, "");
    all("1.51 (R1-REST-02): finish --run over a check whose scan segment holds a separator inside a quote — read from the project's root, as before: the feature's own file named as its own, nothing put under the first --project's folder (got " +
      js(lines.filter((l) => /dev-guardian|login|other|more/.test(l))) + ")", {
      own: lines.filter((l) => l === own).length === 1,
      root: lines.includes("    " + G.finding("lib/other.js:7", "js.sqli", "high", false, "")) && !lines.some((l) => l.includes("api/")),
    });
  }

  // the offer (init, upgrade) and the duplication budget line (dupes) on the CLI
  {
    const home = path.join(tmp, "dg-home");
    write(home, "plugins/cache/dev-guardian/dev-guardian/3.1.0/cli/dev-guardian.mjs", "process.exitCode = 0;\n");
    const p = path.join(tmp, "dg-offer");
    const offered = cli(p, ["init"], { CLAUDE_CONFIG_DIR: home });
    const plain = cli(path.join(tmp, "dg-offer-none"), ["init"]);
    const up = cli(p, ["upgrade"], { CLAUDE_CONFIG_DIR: home });
    const body = Array.from({ length: 10 }, (_, i) => "  const value" + i + " = computeSomething(input, " + i + ", options.flagName);").join("\n");
    write(p, "src/a.js", "function a(input, options) {\n" + body + "\n}\n");
    write(p, "src/b.js", "function b(input, options) {\n" + body + "\n}\n");
    write(p, ".guardian/budgets.yml", "quality:\n  duplication_pct: 5\n");
    const dupes = cli(p, ["dupes"]);
    const dupesJ = json(cli(p, ["dupes", "--json"]).out);
    all("1.29 the CLI: init and upgrade offer `init --guardian` when dev-guardian is installed (never set it); without it nothing; dupes prints the project's duplicated share beside dev-guardian's budget, flagged when over (got " +
      js([offered.out.split("\n").pop(), up.out.split("\n").filter((l) => /dev-guardian/.test(l)), dupes.out.split("\n").pop()]) + ")", {
      init: /\n {2}dev-guardian is installed: node "[^"]*dev-spec\.js" init --guardian \(spec_init \{guardian: true\}\)/.test(offered.out) && !fs.existsSync(path.join(p, ".specs", "guardian.cjs")),
      none: plain.code === 0 && !/dev-guardian/.test(plain.out),
      upgrade: up.out.split("\n").some((l) => /^ {2}▲ dev-guardian is installed: /.test(l)),
      dupes: /\n {2}⚠ Duplicated code: \d+(\.\d)?% of the code lines read — dev-guardian's budget \(\.guardian\/budgets\.yml quality\.duplication_pct\) is 5%: OVER the budget\./.test(dupes.out) &&
        !!dupesJ && dupesJ.budget && dupesJ.budget.over === true,
    });
  }
};
