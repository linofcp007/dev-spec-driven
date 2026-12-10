"use strict";
// Evidence — spec_finish under a forced execution approval (1.48): what it waives (the markers and the failed runs it saw), what asks again, the reason it needs, the roles.

const fs = require("fs");
const path = require("path");

exports.run = async ({ all, eq, rpc, payload, S, tmp, fsCalls, require, __dirname }) => {
  const E = require("./lib/engine/index.js");
  const I18N = require(path.join(__dirname, "lib", "i18n.js"));
  const js = JSON.stringify;
  const CMD = "node .specs/guardian.cjs scan --project . --fail-on high --format json";
  const CMD2 = "node .specs/guardian.cjs scan --project . --fail-on critical --format json";
  const BASE_OUT = "dev-guardian launcher: --diff-base refs/heads/main (DEV_SPEC_DIFF_BASE)\n";
  // every run and approval gets its own millisecond: a run is told from another by its `at`
  const nextMs = () => { const t = Date.now(); while (Date.now() <= t) { /* the clock's next ms */ } };
  const put = (x, rel, text) => { const f = path.join(x.p, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  const PAY = "module.exports = 1;\n// TODO later\n";
  // the project's checks in roadmap.json, as given (their order too)
  const setChecks = (x, checks) => { const f = path.join(x.p, ".specs", "roadmap.json"), rm = JSON.parse(fs.readFileSync(f, "utf8")); rm.meta.checks = checks; fs.writeFileSync(f, js(rm)); };
  // a change ready but for its project checks: one ticked task, the plan approved, src/pay.js with a marker in line 2 — scaffolded once,
  // copied per case. checks: beside the guardian check; only: the failing check alone, no guardian one
  let base = null;
  const mk = (name, { checks, only } = {}) => {
    if (!base) base = scaffold();
    const p = path.join(tmp, "fw-" + name), x = { p, slug: base.slug, dir: path.join(p, path.relative(base.p, base.dir)) };
    fs.cpSync(base.p, p, { recursive: true });
    if (only || checks) setChecks(x, only ? { test: "npm test" } : { guardian: CMD, ...checks });
    return x;
  };
  const scaffold = () => {
    const p = path.join(tmp, "fw-base");
    S.initProject(p, [], "en", { guardian: true });
    const c = S.createFeature(p, "Pay", undefined, "x", undefined, "en", "change");
    const x = { p, slug: c.slug, dir: c.dir };
    put(x, "src/pay.js", PAY);
    fs.writeFileSync(path.join(c.dir, "change.md"), "# Change: Pay\n\n## Summary\nPay in cents.\n\n## Acceptance Criteria (EARS)\n1. **US-1.AC-1** — WHEN any page renders THE SYSTEM SHALL show the total in cents.\n\n" +
      "## Approach\nOne string.\n\n## Tasks\n- [x] 1. [US1] Do it\n  - _Requirements: US-1.AC-1_\n  - _Implements: src/pay.js_\n");
    const a = S.approvePhase(p, c.slug, "tasks", "t");
    if (!a.ok) throw new Error("fw-base: " + js(a));
    return x;
  };
  const edit = (x, from, to) => { const f = path.join(x.dir, "change.md"); fs.writeFileSync(f, fs.readFileSync(f, "utf8").split(from).join(to)); };
  const stateOf = (x) => JSON.parse(fs.readFileSync(path.join(x.dir, ".state.json"), "utf8"));
  const setState = (x, fn) => { const s = stateOf(x); fn(s); fs.writeFileSync(path.join(x.dir, ".state.json"), js(s)); };
  const D = (line, file = "src/pay.js") => ({ fingerprint: file + ":" + line, tool: "guardian-deferrals", severity: "medium", category: "quality", title: "deferral-added", rule_id: "deferral-added", file_path: file, line_start: line, fix_available: false });
  const XSS = { fingerprint: "x", tool: "semgrep", severity: "high", category: "security", title: "js.xss", rule_id: "js.xss", file_path: "src/pay.js", line_start: 1, fix_available: false };
  const rep = (exit, blocking, fresh, extra) => js({ exit_code: exit, tool_version: "3.22.0", baseline_status: "present", coverage: exit === 2 ? "partial" : "full", coverage_gaps: [], new_findings: fresh,
    blocking_findings: blocking, baseline_absent: false, ...(extra || {}) });
  // the runs: dev-guardian's (exit 0 with those markers, or as given) · a plain check's
  const g = (code, report, o) => ({ name: "guardian", command: CMD, exitCode: code, summary: BASE_OUT, report, ...(o || {}) });
  const marks = (...fresh) => g(0, rep(0, [], fresh));
  const clean = marks();
  const t = (code, name = "test", command = "npm test") => ({ name, command, exitCode: code, summary: "x" });
  const fin = (x, ev, o) => { if (ev) nextMs(); const r = S.finishFeature(x.p, x.slug, { ...(ev ? { evidence: ev } : {}), ...(o || {}) }); if (ev) nextMs(); return r; };
  const force = (x, o) => { nextMs(); const r = S.approvePhase(x.p, x.slug, "execution", "u", { force: true, reason: "kept", ...(o || {}) }); nextMs(); return r; };
  // what finish says, in one word: "ready" / "not ready" + the ids it lists as waived; a throw is said, never thrown
  const say = (x, ev) => { try { const r = fin(x, ev); return (r.readyToFinish ? "ready" : "not ready") + (r.waived ? ": " + r.waived.map((w) => w.id).join(", ") : ""); } catch (e) { return "threw: " + e.message; } };
  const one = marks(D(2));
  const MARKERS = "ready: deferral-markers", SUITE = "ready: suite-evidence", NO = "not ready";

  { // F1 — the markers a user keeps: forced with the reason, they are `waived`, not `blockers`; the result, the message, the state
    const x = mk("markers");
    const before = fin(x, [one]);
    const forced = force(x, { expires: "30d" });
    const r = fin(x), w = (r.waived || [])[0] || {};
    const entry = stateOf(x).approvals.execution;
    const ready = S.msg("en").finish.ready(x.slug), clause = S.msg("en").waiver.waives("deferral-markers");
    all("1.48 FIN: a forced execution approval with a reason waives the deferral markers it was given over — spec_finish is ready, lists them under `waived` with the reason and the expiry, and its message names the id, never the reason (got " +
      js({ before: before.blockers, forced: [forced.ok, forced.failing], r: [r.readyToFinish, r.blockers, r.waived, r.message], entry }) + ")", {
      before: () => before.readyToFinish === false && before.blockers.length === 1 && !("waived" in before) && !before.message.includes(clause),
      forced: () => forced.ok === true && js(forced.failing) === '["deferral-markers"]',
      recorded: () => js(Object.keys(entry.waives)) === '["deferral-markers"]' && entry.waives["deferral-markers"].length === 1 && /^[0-9a-f]{40}$/.test(entry.waives["deferral-markers"][0]),
      ready: () => r.readyToFinish === true && js(r.blockers) === "[]",
      waived: () => r.waived.length === 1 && js(Object.keys(w)) === '["id","detail","reason","expires"]' && w.id === "deferral-markers" && w.detail === before.blockers[0] && w.reason === "kept" &&
        /^\d{4}-\d\d-\d\d$/.test(w.expires) && w.expires === entry.waiver.expires,
      message: () => r.message.startsWith(ready + " " + clause) && !r.message.includes("kept"),
    });
    const noExpiry = mk("no-expiry"); fin(noExpiry, [one]); force(noExpiry);
    const bare = (fin(noExpiry).waived || [])[0] || {};
    // what holds: the same markers, whatever ran or moved around them
    const got = { "the same run": say(x), "a new run, the same markers": say(x, [one]) };
    put(x, "src/other.js", "x\n");
    got["another file edited, a new run"] = say(x, [one]);
    put(x, "src/pay.js", PAY.split("\n").join("\r\n"));
    got["the file checked out with CRLF, a new run"] = say(x, [one]);
    const y = mk("order"); put(y, "src/a.js", "// TODO a\n"); fin(y, [marks(D(2), D(1, "src/a.js"))]); force(y);
    got["two markers, reported in the other order"] = say(y, [marks(D(1, "src/a.js"), D(2))]);
    eq(got, { "the same run": MARKERS, "a new run, the same markers": MARKERS, "another file edited, a new run": MARKERS, "the file checked out with CRLF, a new run": MARKERS,
      "two markers, reported in the other order": MARKERS }, "1.48 FIN: the waived markers stay waived over new runs that find the same ones — another file edited, the file's line endings, the report's order");
    eq(bare, { id: "deferral-markers", detail: bare.detail, reason: "kept" }, "1.48 FIN: a waiver with no expiry lists none");
  }

  { // F2 — the namesakes: anything the approval did not see asks again
    const got = {}, want = {};
    const row = (label, w, v) => { got[label] = v; want[label] = w; };
    let x = mk("other-comment"); fin(x, [one]); force(x); put(x, "src/pay.js", "module.exports = 1;\n// FIXME another thing\n");
    row("another comment at the same file and line", NO, say(x, [one]));
    x = mk("added"); fin(x, [one]); force(x); put(x, "src/pay.js", PAY + "// FIXME two\n");
    row("a marker added in the same file", NO, say(x, [marks(D(2), D(3))]));
    x = mk("added-file"); fin(x, [one]); force(x); put(x, "src/z.js", "// TODO z\n");
    row("a marker added in another file", NO, say(x, [marks(D(2), D(1, "src/z.js"))]));
    x = mk("renamed"); fin(x, [one]); force(x); fs.renameSync(path.join(x.p, "src/pay.js"), path.join(x.p, "src/pay2.js"));
    row("the marker's file renamed", NO, say(x, [marks(D(2, "src/pay2.js"))]));
    x = mk("line"); put(x, "src/pay.js", PAY + "// TODO later\n"); fin(x, [one]); force(x);
    row("the file unchanged, another of its lines reported", NO, say(x, [marks(D(3))]));
    x = mk("fourth"); put(x, "src/pay.js", "// TODO\n".repeat(6)); fin(x, [marks(D(1), D(2), D(3), D(4))]); force(x);
    row("four markers: the same four", MARKERS, say(x, [marks(D(1), D(2), D(3), D(4))]));
    row("the fourth, past the three shown, is another one", NO, say(x, [marks(D(1), D(2), D(3), D(5))]));
    // two dev-guardian checks (meta.checks in both orders): the second one's marker is no part of what was approved
    x = mk("two", { checks: { second: CMD2 } }); const second = (...fresh) => ({ name: "second", command: CMD2, exitCode: 0, summary: BASE_OUT, report: rep(0, [], fresh) });
    fin(x, [one, second()]); force(x); row("two dev-guardian checks, the first's marker kept", MARKERS, say(x));
    put(x, "src/z.js", "// TODO z\n"); row("... the second check finds another", NO, say(x, [second(D(1, "src/z.js"))]));
    x = mk("two-back"); setChecks(x, { second: CMD2, guardian: CMD }); put(x, "src/z.js", "// TODO z\n"); fin(x, [clean, second(D(1, "src/z.js"))]); force(x);
    row("the other order, the second's marker kept", MARKERS, say(x)); row("... the other check finds another", NO, say(x, [one]));
    // a marker that gives no stamp is waived for the run the user saw alone: the next run asks again, the same markers or not
    for (const [label, fresh] of [["a file that is not there", [D(1, "src/none.js")]], ["a file outside the project", [D(2, "../fw-line/src/pay.js")]], ["a finding with no file", [D(0, "")]]]) {
      x = mk("nostamp-" + label.split(" ").pop()); fin(x, [marks(...fresh)]); force(x);
      row(label + ": this run", MARKERS, say(x)); row(label + ": the next run", NO, say(x, [marks(...fresh)]));
    }
    x = mk("again"); fin(x, [one]); force(x); fin(x, [clean]); S.approvePhase(x.p, x.slug, "execution", "u");
    row("the markers gone, the approval given again without force", "ready", say(x)); row("... and the markers back", NO, say(x, [one]));
    eq(got, want, "1.48 FIN: a marker the approval did not see asks again — another comment, line, file or check; one whose file can't be hashed on the next run");
  }

  { // 1.49 — two dev-guardian checks: the approval waives both checks' markers, so finish names both checks' — what is waived is what was shown
    const x = mk("both", { checks: { second: CMD2 } }); put(x, "src/z.js", "// TODO z\n");
    const B = (names) => S.msg("en").guardian.deferralBlocker(names, x.slug), second = (...fresh) => ({ name: "second", command: CMD2, exitCode: 0, summary: BASE_OUT, report: rep(0, [], fresh) });
    const said = (first, other) => fin(x, [marks(...first), second(...other)]).blockers.filter((b) => /deferral markers/.test(b));
    const got = { first: said([D(2)], []), second: said([], [D(1, "src/z.js")]), same: said([D(2)], [D(2)]), both: said([D(2)], [D(1, "src/z.js")]) };
    force(x); const kept = S.finishFeature(x.p, x.slug);
    const of = (...lists) => E.deferralBlocker(lists.map((n, i) => ({ name: "c" + i, command: CMD, guardian: { deferrals: n } })), x.slug, "en");
    all("1.49: two dev-guardian checks — the deferral blocker, the waived list and the merge summary name each one's markers, after its check's name; one list alone as before (got " + js({ got, kept: js(kept).slice(0, 1500) }) + ")", {
      both: js(got.both) === js([B("guardian: src/pay.js:2; second: src/z.js:1")]),
      one: js([got.first, got.second, got.same]) === js([[B("src/pay.js:2")], [B("src/z.js:1")], [B("src/pay.js:2")]]),
      waived: kept.readyToFinish === true && js(kept.waived.map((w) => w.id)) === js(["deferral-markers"]) && js(kept).split("guardian: src/pay.js:2; second: src/z.js:1").length > 2,
      "a check with none, or a garbled record, beside it": of({ count: 0 }, { count: 1, top: [{ file: "a.js", line: 1 }] }) === B("a.js:1") && of({ count: 0 }, "x", null) === "",
      "another check's record is no dev-guardian's": E.deferralBlocker([{ name: "x", command: "npm test", guardian: { deferrals: { count: 1, top: [{ file: "a.js", line: 1 }] } } }], x.slug, "en") === "",
    });
  }

  { // F3 — the failed runs: waived by the run itself, and only where a pass of that same run would count now
    const got = {}, want = {};
    const row = (label, w, v) => { got[label] = v; want[label] = w; };
    let x = mk("suite", { checks: { test: "npm test" } }); fin(x, [clean, t(1)]); force(x);
    row("a failed check", SUITE, say(x)); row("run again, failing again", NO, say(x, [t(1)]));
    x = mk("suite-green", { checks: { test: "npm test" } }); fin(x, [clean, t(1)]); force(x); row("run again, green", "ready", say(x, [t(0)]));
    put(x, "src/pay.js", "module.exports = 3;\n"); row("... and the code edited after it", NO, say(x));
    x = mk("suite-two", { checks: { a: "npm run a", b: "npm run b" } }); const ab = (a, b) => [t(a, "a", "npm run a"), t(b, "b", "npm run b")];
    fin(x, [clean, ...ab(1, 1)]); force(x); row("two failed checks", SUITE, say(x)); row("... the second fails again", NO, say(x, [t(1, "b", "npm run b")]));
    x = mk("suite-swap", { checks: { a: "npm run a", b: "npm run b" } }); fin(x, [clean, ...ab(1, 0)]); force(x);
    setState(x, (s) => { s.finishChecks.b.at = s.finishChecks.a.at; s.finishChecks.b.exitCode = 1; s.finishChecks.a.exitCode = 0; });
    row("another check failing, its run recorded at the same instant", NO, say(x));
    x = mk("suite-never", { checks: { test: "npm test" } }); fin(x, [t(1)]); force(x); row("beside a check never run", NO, say(x));
    x = mk("suite-added", { checks: { test: "npm test" } }); fin(x, [clean, t(1)]); force(x); setChecks(x, { guardian: CMD, test: "npm test", lint: "npm run lint" });
    row("a check added since", NO, say(x));
    x = mk("suite-cmd", { checks: { test: "npm test" } }); fin(x, [clean, t(1)]); force(x); setChecks(x, { guardian: CMD, test: "npm run other" });
    row("its command changed since", NO, say(x));
    x = mk("suite-old", { checks: { test: "npm test" } }); fin(x, [clean, t(0)]); put(x, "src/pay.js", "module.exports = 4;\n"); fin(x, [clean]); force(x);
    row("a green run older than the code (nothing failed)", NO, say(x));
    x = mk("suite-both", { checks: { test: "npm test" } }); fin(x, [one, t(1)]); force(x); row("markers and a failed check", "ready: suite-evidence, deferral-markers", say(x));
    row("... the check green, the markers kept", MARKERS, say(x, [t(0)])); row("... the check failing again", "not ready: deferral-markers", say(x, [t(1)]));
    // what the reason is: none, or an expiry alone, waives nothing (the gate itself is passed, as before)
    for (const [label, o] of [["no reason", { reason: undefined }], ["an expiry and no reason", { reason: undefined, expires: "30d" }]]) {
      x = mk("suite-" + label.split(" ")[0] + "-reason", { checks: { test: "npm test" } }); fin(x, [clean, t(1)]); const r = force(x, o);
      row(label + ": accepted at the gate (" + r.ok + "), waives nothing", NO, say(x));
    }
    // dev-guardian's own failed run: waived with its findings read and every scanner run, never an unknown
    const dg = (label, w, run) => { const y = mk("dg-" + label.split(" ")[0]); fin(y, [run]); force(y); row("dev-guardian: " + label, w, say(y)); };
    dg("blocked on a finding", SUITE, g(1, rep(1, [XSS], [XSS])));
    dg("incomplete", NO, g(2, rep(2, [], [], { coverage_gaps: ["semgrep: missing_tool: not installed"] })));
    dg("findings beside a scanner that did not run", NO, g(1, rep(1, [XSS], [XSS], { coverage: "partial", coverage_gaps: ["semgrep: missing_tool: not installed"], coverage_gap_details: [{ tool: "semgrep", kind: "missing_tool", gating: true }] })));
    dg("crashed (exit 1, no report)", NO, g(1, "", { summary: BASE_OUT + "TypeError: boom\n" }));
    // the failed check is the ONLY one (a green one beside it would be stale too, and say nothing): the run must be the code's
    const only = (label) => { const y = mk("only-" + label, { only: true }); fin(y, [t(1)]); return y; };
    x = only("same"); force(x); row("the only check: failed", SUITE, say(x));
    put(x, "src/pay.js", "module.exports = 'all new';\n"); row("the only check: the code rewritten since", NO, say(x));
    x = only("stale"); put(x, "src/pay.js", "module.exports = 'all new';\n"); force(x); row("the only check: its run older than the code when the approval was given", NO, say(x));
    x = only("tick"); force(x); setState(x, (s) => { s.lastTickAt = new Date().toISOString(); }); row("the only check: a task ticked since", NO, say(x));
    x = only("unobserved"); S.initProject(x.p, [], undefined, { evidence: "observed" }); fin(x, [t(1)]); force(x); row("the only check: observed mode, a run nobody saw", NO, say(x));
    eq(got, want, "1.48 FIN: a forced execution approval waives the failed runs it saw while a pass of that same run would count — never a run since, a check with no run, a changed command, older code, an unobserved run; dev-guardian's failed run only with its findings read and every scanner run");

    // what it costs: the hash of the implementing files is finish's alone — the stop gate and doctor read none of them over a failed
    // check (finish's own reads show that the counter counts)
    const p = path.join(tmp, "fw-cost"), RUN = 'node -e "process.exit(0)"';
    S.initProject(p, ["core"], "en", { checks: { test: "npm test" } });
    const f = S.createFeature(p, "Login", ["core"]);
    fs.mkdirSync(path.join(p, "src")); fs.writeFileSync(path.join(p, "src", "a.js"), "1\n");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] 1. Build it\n  - _Implements: src/a.js_\n  - _Verify: " + RUN + "_\n");
    S.completeTask(p, f.slug, 1, { command: RUN, exitCode: 0, summary: "ok" });
    S.finishFeature(p, f.slug, { evidence: [t(1)] });
    let stop = null, doctor = null;
    const reads = (fn) => { const c = fsCalls(path.join(p, "src") + path.sep, fn); return (c.readFileSync || 0) + (c.openSync || 0); };
    const cost = { stop: reads(() => { stop = S.stopCheck(p, { message: "All tasks are done and verified." }); }), doctor: reads(() => { doctor = E.b5DoctorChecks(p, f.slug, f.dir, ["core"], "en"); }), finish: reads(() => S.finishFeature(p, f.slug)) };
    all("1.48 FIN: only spec_finish hashes the implementing files of a failed check's run — the stop gate and doctor's check, over the same failed check, read none of them (got " + js({ cost, stop, doctor }) + ")", {
      finish: () => cost.finish > 0, stop: () => cost.stop === 0 && stop.block === true && js(stop.features[0].suite) === '[{"name":"test","status":"failed"}]',
      doctor: () => cost.doctor === 0 && doctor.some((c) => c.id === "suite-evidence" && c.status === "warn"),
    });
  }

  { // F4 — the approval: expired, stale, revoked, an older version's, hand-edited
    const got = {}, want = {};
    const row = (label, w, v) => { got[label] = v; want[label] = w; };
    let x = mk("expired"); fin(x, [one]); force(x, { expires: "30d" }); row("with an expiry", MARKERS, say(x));
    setState(x, (s) => { s.approvals.execution.waiver.expires = "2020-01-01"; }); row("expired", NO, say(x));
    x = mk("plan"); fin(x, [one]); force(x); fs.appendFileSync(path.join(x.dir, "change.md"), "\nMore.\n"); S.approvePhase(x.p, x.slug, "tasks", "u");
    fin(x, [one]); row("the plan approved again with other content", NO, say(x));
    x = mk("untick"); fin(x, [one]); force(x); S.completeTask(x.p, x.slug, 1, undefined, { undo: true, reason: "r" }); edit(x, "- [ ] 1.", "- [x] 1."); nextMs();
    fin(x, [one]); row("a task unticked since, ticked by hand", NO, say(x));
    x = mk("revoked"); fin(x, [one]); force(x); S.approvePhase(x.p, x.slug, "execution", "u", { revoke: true, reason: "r" }); row("revoked", NO, say(x));
    // a forced approval of ANOTHER phase is none of the execution's (the plan forced with a reason, the execution not approved)
    x = mk("other-phase"); edit(x, "US-1.AC-1", "AC"); S.approvePhase(x.p, x.slug, "tasks", "u", { force: true, reason: "later" }); fin(x, [one]);
    row("the plan forced, the execution not approved", NO, say(x));
    // an approval recorded by 1.47 (no facts) or over a run 1.47 recorded (no stamp): approve again, then run as usual
    x = mk("v147"); fin(x, [one]); force(x); setState(x, (s) => { delete s.approvals.execution.waives; delete s.finishChecks.guardian.guardian.deferralStamp; });
    row("a 1.47 approval", NO, say(x)); force(x); row("... given again over the 1.47 run", MARKERS, say(x)); row("... a new run", NO, say(x, [one]));
    force(x); row("... given once more", MARKERS, say(x)); row("... a further run", MARKERS, say(x, [one]));
    // hand-edited (guard off: the state file is the project's own): nothing waived, nothing thrown
    for (const bad of ["x", ["x"], { "deferral-markers": "x" }, { "deferral-markers": 5 }, { "deferral-markers": [1] }, { "deferral-markers": null }, 5, null]) {
      x = x.bad ? x : Object.assign(mk("hand"), { bad: true }); if (!stateOf(x).approvals.execution) { fin(x, [one]); force(x); }
      setState(x, (s) => { s.approvals.execution.waives = bad; }); row("waives: " + js(bad), NO, say(x));
    }
    setState(x, (s) => { const f = s.finishChecks.guardian.guardian.deferralStamp; s.approvals.execution.waives = { "deferral-markers": "a string holding " + f }; }); row("waives: a string that holds the fact", NO, say(x));
    x = mk("hand-record"); fin(x, [g(1, rep(1, [XSS], [XSS, D(2)]))]); force(x); row("a failed gate and a marker", "ready: suite-evidence, deferral-markers", say(x));
    setState(x, (s) => { s.finishChecks.guardian.guardian.deferrals = "x"; }); row("the run's markers hand-edited", SUITE, say(x));
    setState(x, (s) => { delete s.finishChecks.guardian.guardian; }); row("the run's dev-guardian record gone", NO, say(x));
    eq(got, want, "1.48 FIN: an approval that expired, that a later change made stale, that was revoked, that an older version recorded or that a hand edited waives nothing — and nothing throws");
  }

  { // F5 — the execution GATE reads no waiver: a plain approval under it is refused as ever (it would pass clean and take the forced one's place)
    const x = mk("gate"); fin(x, [one]); force(x);
    const ready = say(x), plain = S.approvePhase(x.p, x.slug, "execution", "u"), dry = S.approvePhase(x.p, x.slug, "execution", "u", { dryRun: true, force: true, reason: "r" });
    const still = stateOf(x).approvals.execution;
    const y = mk("gate-open"); fin(y, [one]); edit(y, "- [x] 1.", "- [ ] 1."); const fo = force(y), open = fin(y);
    all("1.48 FIN: the execution gate reads no waiver — with the markers waived in spec_finish a plain approval is refused over them and the forced one stays; forced over an open task too, only the markers are waived (got " +
      js({ ready, plain: [plain.ok, plain.failing], still, open: [fo.failing, open.readyToFinish, open.blockers, open.waived] }) + ")", {
      ready: () => ready === MARKERS,
      refused: () => plain.ok === false && plain.refused === true && js(plain.failing) === '["deferral-markers"]' && still.forced === true && still.waiver.reason === "kept" && !!still.waives,
      dryRun: () => dry.ok === true && js(dry.failing) === '["deferral-markers"]' && js(dry.waives) === js(still.waives),
      openTask: () => fo.ok === true && fo.failing.includes("open-tasks") && fo.failing.includes("deferral-markers") && js(Object.keys(stateOf(y).approvals.execution.waives)) === '["deferral-markers"]' &&
        open.readyToFinish === false && open.blockers.length >= 1 && !open.blockers.some((b) => /deferral markers/.test(b)) && js((open.waived || []).map((w) => w.id)) === '["deferral-markers"]',
    });
  }

  { // F6 — keeping a marker takes the user's reason
    const x = mk("reason"); fin(x, [one]);
    const tries = { none: force(x, { reason: undefined }), dry: force(x, { reason: undefined, dryRun: true }), expiry: force(x, { reason: undefined, expires: "30d" }), blank: force(x, { reason: "  " }) };
    const mcp = payload(await rpc("tools/call", { name: "spec_approve", arguments: { projectDir: x.p, name: x.slug, phase: "execution", force: true } }));
    const st = stateOf(x);
    const y = mk("reason-suite", { checks: { test: "npm test" } }); fin(y, [clean, t(1)]);
    const suite = S.approvePhase(y.p, y.slug, "execution", "u", { force: true });
    const z = mk("reason-none"); const empty = fs.readFileSync(path.join(z.dir, "change.md"), "utf8");
    fs.writeFileSync(path.join(z.dir, "change.md"), empty.split("US-1.AC-1").join("AC"));
    const plan = S.approvePhase(z.p, z.slug, "tasks", "u", { force: true });
    all("1.48 FIN: forcing the execution approval over deferral markers takes a reason — refused (reason-required) with none, with an expiry alone, in a dry run and over MCP, nothing recorded; any other forced approval is taken as before (got " +
      js({ tries: Object.values(tries).map((r) => [r.ok, r.code]), error: tries.none.error, mcp, suite: [suite.ok, suite.code], plan: [plan.ok, plan.failing] }) + ")", {
      refused: () => ["none", "dry", "expiry"].every((k) => tries[k].ok === false && tries[k].refused === true && tries[k].code === "reason-required" && js(tries[k].failing) === '["deferral-markers"]' && tries[k].error === S.msg("en").gates.reasonRequired("execution", x.slug)),
      blank: () => tries.blank.ok === false,
      mcp: () => mcp.ok === false && mcp.code === "reason-required",
      nothing: () => !st.approvals.execution && !(st.approvalHistory || []).some((h) => h.phase === "execution"),
      others: () => suite.ok === true && suite.forced === true && !("waives" in stateOf(y).approvals.execution) && plan.ok === true && plan.forced === true,
    });
  }

  { // F7 — the new texts in every language, and the stop gate's reading of them: none admits; and a run with no merge base says no check of the change
    const bad = [], seen = new Set();
    for (const l of I18N.LANGS) {
      const m = S.msg(l);
      const texts = [m.gates.reasonRequired("execution", "pay"), m.waiver.waives("deferral-markers"), m.waiver.waives("suite-evidence, deferral-markers"), m.finish.ready("pay") + " " + m.waiver.waives("suite-evidence"),
        m.guardian.deferralBlocker("src/a.js:3", "pay"), m.guardian.fixHint("pay", "medium")];
      texts.forEach((s, i) => { if (S.stopClaims(s).admitted) bad.push([l, i, s]); });
      if (!texts[1].includes("deferral-markers") || !texts[2].includes("suite-evidence, deferral-markers") || !/--reason|\breason\b/.test(texts[0])) bad.push([l, "names", texts.slice(0, 3)]);
      seen.add(texts[0]); seen.add(texts[1]);
    }
    const x = mk("merge-base");
    const gap = (kind) => ({ tool: kind === "no_merge_base" ? "git" : "semgrep", kind, gating: true, remedy: "r" });
    const rec = (kinds, unc) => E.guardianRecord(x.p, null, CMD, 2, rep(2, [], [], { coverage_gaps: ["git: x"], coverage_gap_details: kinds.map(gap) }), BASE_OUT, unc);
    const six = Array(6).fill("missing_tool");
    const says = (r, l, unc) => E.guardianLines(r, l).some((s) => s.includes(S.msg(l).guardian[unc ? "diffBaseUncommitted" : "diffBase"](E.shortRef("refs/heads/main")).trim()));
    all("1.48 FIN: the new texts (en / pt / es / pt-BR) admit nothing to the stop gate; a dev-guardian run with no merge base never says the change was checked for weakened tests — the gap read past the five kept, the uncommitted form too —, while another gap keeps the clause (XPLUG-R2-01) (got " + js(bad) + ")", {
      texts: () => !bad.length && seen.size === 2 * I18N.LANGS.length && I18N.LANGS.length >= 4,
      noMergeBase: () => I18N.LANGS.every((l) => !says(rec(["no_merge_base"]), l) && !says(rec([...six, "no_merge_base"]), l) && !says(rec(["no_merge_base"], true), l, true)),
      otherGap: () => I18N.LANGS.every((l) => says(rec(["missing_tool"]), l) && says(rec(six), l) && says(rec(["missing_tool"], true), l, true)),
      record: () => !("diffBase" in rec([...six, "no_merge_base"])) && rec(six).diffBase === "refs/heads/main" && rec(["no_merge_base"]).verdict === "incomplete",
    });
  }

  { // F8 — roles: the approval waives only what every sign-off waived, the same facts
    const x = mk("roles"); fin(x, [one]); S.initProject(x.p, [], undefined, { approvalRoles: { execution: ["product", "qa"] } });
    const r1 = force(x, { role: "product" }), waiting = say(x);
    const same = force(x, { role: "qa" }), both = say(x);
    const y = mk("roles-more"); fin(y, [one]); S.initProject(y.p, [], undefined, { approvalRoles: { execution: ["product", "qa"] } });
    force(y, { role: "product" }); put(y, "src/pay.js", PAY + "// XXX two\n"); fin(y, [marks(D(2), D(3))]);
    const r2 = force(y, { role: "qa" }), differ = say(y);
    const r3 = force(y, { role: "product" }), agreed = say(y);
    const z = mk("roles-reason", { checks: { test: "npm test" } }); fin(z, [clean, t(1)]); S.initProject(z.p, [], undefined, { approvalRoles: { execution: ["product", "qa"] } });
    force(z, { role: "product", reason: undefined }); const r4 = force(z, { role: "qa" }), half = say(z);
    all("1.48 FIN: with roles the execution approval waives what EVERY sign-off waived — a second role over one more marker, or a first one with no reason, waives nothing until the other signs again (got " +
      js({ waiting, both, differ, agreed, half, ok: [r1, same, r2, r3, r4].map((r) => [r.ok, r.complete]) }) + ")", {
      signed: () => [r1, same, r2, r3, r4].every((r) => r.ok === true) && r1.complete === false && same.complete === true && r2.complete === true && r4.complete === true,
      waiting: () => waiting === NO, both: () => both === MARKERS, differ: () => differ === NO, agreed: () => agreed === MARKERS, half: () => half === NO,
      recorded: () => js(stateOf(x).approvals.execution.roles.product.waives) === js(stateOf(x).approvals.execution.waives),
    });
  }

  { // F9 — a finish ready over a waived run says what one over a passing run says: the base it ran on, dev-guardian's two warnings that
    // hold of any run it stands on, and, in the merge summary, what was waived — by name (the blocker that named it is gone)
    const got = {}, want = {}, B = S.msg("en").branch, G = S.msg("en").guardian;
    const row = (label, w, v) => { got[label] = v; want[label] = w; };
    const ONBASE = { ref: "refs/heads/main", tip: "a".repeat(40), head: "b".repeat(40), behind: 1, conflicts: ["src/pay.js"] };
    const based = (code) => ({ ...t(code), onBase: ONBASE });
    const BEHIND = B.baseBehind("main", 1, ["src/pay.js"], 0, "", "pay"), LINE = B.baseSummary("behind", "main", "aaaaaaa", 1, "aaaaaaa");
    const base = (r) => [r.readyToFinish ? "ready" : "not ready", (r.baseCheck || {}).status || null, r.warnings.includes(BEHIND), r.mergeSummary.includes(LINE)];
    let x = mk("behind", { only: true }); fin(x, [based(1)], { ranBy: "cli" }); force(x);
    row("behind its base: the only check failed and waived", ["ready", "behind", true, true], base(fin(x)));
    row("... green", ["ready", "behind", true, true], base(fin(x, [based(0)], { ranBy: "cli" })));
    x = mk("behind-stale", { only: true }); fin(x, [based(1)], { ranBy: "cli" }); put(x, "src/pay.js", "module.exports = 2;\n");
    row("... failed, and the code edited since (it says nothing of what would merge)", ["not ready", null, false, false], base(fin(x)));
    x = mk("behind-again", { checks: { test: "npm test" } }); fin(x, [one, based(1)], { ranBy: "cli" }); force(x);
    row("... failed again since: the markers alone are waived", ["not ready", null, false, false], base(fin(x, [based(1)], { ranBy: "cli" })));

    // dev-guardian's warnings, by name: the deferral check had no base to compare with · the feature's own file unread · "the gate passed with…"
    const ACC = { accepted_gaps: ["sast: semgrep timed out on src/pay.js — accepted"], accepted_gap_details: [{ tool: "semgrep", kind: "file_timeout", file: "src/pay.js", reason: "x" }] };
    const NAMES = { [G.deferralsUnchecked("pay")]: "no base", [G.acceptedOwnWarn(G.acceptedOwn("src/pay.js", "file_timeout"), 1)]: "own file unread", [G.acceptedWarn(G.accepted(1, 0, 0))]: "passed with" };
    const warned = (label, run, checks) => { const y = mk("warned-" + label); if (checks) setChecks(y, checks); fin(y, [run]); force(y); const r = fin(y); return [r.readyToFinish ? "ready" : "not ready", ...r.warnings.map((w) => NAMES[w]).filter(Boolean)]; };
    const NOBASE = { summary: "" }, blockedRun = (extra, o) => g(1, rep(1, [XSS], [XSS], extra), o);
    row("no base announced: a pass", ["ready", "no base"], warned("pass-nobase", g(0, rep(0, [], []), NOBASE)));
    row("... a failed run, waived", ["ready", "no base"], warned("nobase", blockedRun(null, NOBASE)));
    row("an accepted unread file of the feature's: a pass", ["ready", "own file unread", "passed with"], warned("pass-own", g(0, rep(0, [], [], ACC))));
    row("... a failed run, waived (never \"the gate passed with\")", ["ready", "own file unread"], warned("own", blockedRun(ACC)));
    const stale = mk("warned-stale"); fin(stale, [blockedRun(ACC, NOBASE)]); put(stale, "src/pay.js", "module.exports = 2;\n");
    row("... a failed run, the code edited since", [], fin(stale).warnings.map((w) => NAMES[w]).filter(Boolean));
    // --fail-on medium: the markers block themselves — a run that found them did read the change, whatever its report announced
    const MED = CMD.split("--fail-on high").join("--fail-on medium"), med = (f) => ({ ...g(1, rep(1, [f], [f]), NOBASE), command: MED });
    row("no base announced, the markers among the blocking findings", ["ready"], warned("medium-marker", med(D(2)), { guardian: MED }));
    row("... another finding among them", ["ready", "no base"], warned("medium-other", med(XSS), { guardian: MED }));

    const head = S.msg("en").waiver.prHeading;
    const lines = (r) => { const all = r.mergeSummary.split("\n"), at = all.indexOf(head); return at < 0 ? [] : all.slice(at + 1, all.indexOf("", at)); };
    x = mk("named", { checks: { test: "npm test" } }); fin(x, [one, t(1)]); force(x);
    const EXEC = S.msg("en").waiver.prLine("execution", "suite-evidence, deferral-markers", "kept", null, false);
    row("the merge summary: both waived", [EXEC, "  - suite-evidence: test (" + S.msg("en").projectChecks.status({ status: "failed", exitCode: 1 }) + ")", "  - deferral-markers: src/pay.js:2"], lines(fin(x)));
    row("... the check failing again, the markers alone", [EXEC, "  - deferral-markers: src/pay.js:2"], lines(fin(x, [t(1)])));
    x = mk("named-none", { checks: { test: "npm test" } }); fin(x, [clean, t(1)]); force(x, { reason: undefined });
    row("... forced with no reason: nothing waived", [S.msg("en").waiver.prLine("execution", "suite-evidence", null, null, false)], lines(fin(x)));
    eq(got, want, "1.48 review 1 (R1-FINISH-01, -02, -04): a finish ready over a waived run says the base it ran on, that the deferral check had no base, the feature's own unread file — as over a passing one, never \"the gate passed\" nor over a run older than the code —, and the merge summary names what was waived");
  }

  { // F11 — a reason says something: one with no letter or digit (the printed placeholders, "…" and "<reason>", pasted as they are) is none — for the waiver alone
    const got = {}, want = {};
    const row = (label, w, v) => { got[label] = v; want[label] = w; };
    const x = mk("say"); fin(x, [one]);
    for (const r of ["...", "…", "<reason>", "—", "\"\"", "?!"]) { const a = force(x, { reason: r }); row("over the markers, " + r, [false, "reason-required"], [a.ok, a.code]); }
    for (const r of ["保持", "لاحقا", "не сейчас", "42", "ã", "<T-3> later"]) { const y = mk("say-" + r.codePointAt(0)); fin(y, [one]); const a = force(y, { reason: r }); row("over the markers, " + r, [true, MARKERS], [a.ok, say(y)]); }
    const z = mk("say-suite", { checks: { test: "npm test" } }); fin(z, [clean, t(1)]); const s = force(z, { reason: "..." });
    row("over a failed check, ...", [true, true, false, NO], [s.ok, s.forced, "waives" in stateOf(z).approvals.execution, say(z)]);
    eq(got, want, "1.48 review 1 (R1-FINISH-06): a forced execution approval's reason with no letter or digit, in any script, outside its <…> slots is none — refused over deferral markers, waiving nothing over a failed check (the gate itself is passed, as with no reason)");
  }

  { // F10 — a written finish under a waiver is a finish: its baseline recorded; over a failed check next_action still asks for the run
    const x = mk("written"); fin(x, [one]); force(x); const w = fin(x, null, { write: true }), n = S.nextAction(x.p, x.slug);
    const y = mk("written-suite", { checks: { test: "npm test" } }); fin(y, [clean, t(1)]); force(y); const w2 = fin(y, null, { write: true }), n2 = S.nextAction(y.p, y.slug);
    const z = mk("written-not"); fin(z, [one]); const w3 = fin(z, null, { write: true });
    all("1.48 FIN: a written spec_finish under a waiver records the drift baseline as any ready one — next_action says finished over kept markers, and verify over a failed check (a waiver is no evidence) (got " +
      js([w.baseline, n.step, w2.baseline, n2.step, w3.baseline]) + ")", {
      markers: () => w.readyToFinish === true && w.baseline.recorded === true && n.step === "finished",
      suite: () => w2.readyToFinish === true && w2.baseline.recorded === true && n2.step === "verify",
      notReady: () => w3.readyToFinish === false && !(w3.baseline && w3.baseline.recorded),
    });

    // …and what asks for that run says what a new one costs, and suggests no forcing: next_action's verify step, doctor, the finish step's note
    const EXCEPT = { en: /the user's forced execution approval already waives.*running it again asks the user again/, pt: /a aprovação forçada da execution, dada pelo utilizador, já dispens[ae].*volta a perguntar ao utilizador/,
      "pt-BR": /a aprovação forçada da execution, dada pelo usuário, já dispens[ae].*volta a perguntar ao usuário/, es: /la aprobación forzada de execution, dada por el usuario, ya exim[ae].*le pregunta de nuevo al usuario/ };
    const CHECKS = { en: /the project checks passing/, pt: /as verificações do projeto a passar/, "pt-BR": /as verificações do projeto passando/, es: /las verificaciones del proyecto en verde/ };
    const off = [];
    for (const l of I18N.LANGS) {
      const m = S.msg(l), texts = [m.next.verifySuite("pay", "test"), m.projectChecks.doctorWarn("test", "pay"), m.projectChecks.naFinish("pay", "test")];
      texts.forEach((s, i) => { if (!EXCEPT[l].test(s) || /--force|\bforce:|spec_approve|\/approve/.test(s)) off.push([l, i, s]); });
      if (!CHECKS[l].test(m.autopilotRun.skip.deps("pay", "x"))) off.push([l, "deps", m.autopilotRun.skip.deps("pay", "x")]);
    }
    if (!EXCEPT.en.test(n2.recommendation)) off.push(["next_action", n2.recommendation]);
    eq(off, [], "1.48 review 1 (R1-FINISH-03): in every language what asks for a project check's run beside a waived finish (next_action's verify, doctor, the finish step's note) says the forced approval may waive the failed one and that a new run asks the user again, suggesting no forcing; run plan's skip says the next feature waits for the checks to pass");
  }
};
