"use strict";
// Change requests (impact / --reopen) and metrics (+ retro.md) on the CLI, EN and PT.

const fs = require("fs");
const path = require("path");
const MSG = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js")).msg; // a message checked against its i18n entry, not a pinned sentence (1.30)

exports.run = ({ ok, all, run, runIn, tmp, CLI, require, __dirname }) => {
  const S8 = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const w8 = path.join(tmp, "wp8-proj");
  runIn(["init", "tdd", "--project", w8]);
  runIn(["create", "Drafts", "tdd", "--project", w8]);
  const d8 = (x) => path.join(w8, ".specs", "drafts", x);
  const req8 = ["# Feature: Drafts", "", "## Summary", "Save drafts.", "", "### US-1 (P1 — MVP): Save drafts", "", "#### Acceptance Criteria (EARS)",
    "1. **US-1.AC-1** — WHEN a user saves THE SYSTEM SHALL store the draft", "2. **US-1.AC-2** — WHEN the parser meets a BOM THE SYSTEM SHALL skip it", ""].join("\r\n");
  fs.writeFileSync(d8("requirements.md"), req8);
  fs.writeFileSync(d8("design.md"), "# Design: Drafts\n\n## Parser\nSkips a BOM (US-1.AC-2).\n");
  fs.writeFileSync(d8("test-plan.md"), "| Test ID | Covers |\n|---|---|\n| T-01 | US-1.AC-1 |\n| T-02 | US-1.AC-2 |\n");
  fs.writeFileSync(d8("tasks.md"), "# Tasks\r\n\r\n## Story US-1\r\n- [x] 1. [US1] Store drafts\r\n  - _Requirements: US-1.AC-1_\r\n- [x] 2. [US1] Skip the BOM\r\n  - _Requirements: US-1.AC-2_\r\n");
  runIn(["approve", "drafts", "classification", "--force", "--project", w8]); // next_action re-reviews only what can be re-approved now
  const ap8 = runIn(["approve", "drafts", "requirements", "--force", "--project", w8]);
  fs.writeFileSync(d8("requirements.md"), req8.replace("SHALL skip it", "SHALL strip it"));
  const im8 = runIn(["impact", "drafts", "--project", w8]);
  let im8j = null;
  try { im8j = JSON.parse(runIn(["impact", "drafts", "--json", "--project", w8]).out); } catch { /* invalid JSON */ }
  ok(ap8.code === 0 && im8.code === 0 && /Impact: drafts · requirements — against the approval of \d{4}-\d\d-\d\d \(\.history\/requirements@1\.md\)/.test(im8.out) &&
    im8.out.includes("~ US-1.AC-2  WHEN the parser meets a BOM THE SYSTEM SHALL strip it") && im8.out.includes("US-1.AC-2 (modified) — tasks: #2 [x] nothing to verify (no _Verify:_ command, nothing recorded) · tests: T-02 · design: Parser") &&
    /--reopen/.test(im8.out) && im8j && JSON.stringify(im8j) === JSON.stringify(S8.impactReport(w8, "drafts", {})),
    "impact prints the diff against the approved snapshot and what it reaches; --json = spec_impact (same engine call)");
  ok(/First see what the edit touches with spec_impact \(node "[^"]*dev-spec\.js" impact drafts --phase requirements\)/.test(runIn(["next-action", "drafts", "--project", w8]).out) &&
    /▲ changed-since-approval — changed after their approval: requirements\.md/.test(runIn(["doctor", "drafts", "--project", w8]).out),
    "next-action recommends impact before re-approval; doctor shows the changed-since-approval warn");
  ok(/changed-since-approval — .*\(node "[^"]*dev-spec\.js" impact drafts --phase requirements\)/.test(runIn(["doctor", "drafts", "--project", w8]).out),
    "doctor's changed-since-approval hint names the phase to pass to impact");
  const ro8 = runIn(["impact", "drafts", "--reopen", "--project", w8]);
  const ro8b = runIn(["impact", "drafts", "--reopen", "--project", w8]);
  ok(ro8.code === 0 && /Reopened #2: unticked, their evidence marked stale/.test(ro8.out) && fs.readFileSync(d8("tasks.md"), "utf8").includes("- [x] 1. [US1] Store drafts\r\n") &&
    fs.readFileSync(d8("tasks.md"), "utf8").includes("- [ ] 2. [US1] Skip the BOM\r\n") && ro8b.code === 0 && /Nothing new since the last reopen/.test(ro8b.out),
    "impact --reopen unticks the affected done task (CRLF kept); a second --reopen changes nothing");
  const bad8 = [["impact", "drafts", "--phase", "design"], ["impact", "drafts", "--phase", "plan"], ["impact", "drafts", "--phase"], ["impact", "drafts", "--phase", "tasks", "--reopen"], ["impact"]]
    .map((a) => runIn(a.concat(["--project", w8])));
  ok(bad8.every((r) => r.code === 1) && /'design' was never approved for 'drafts'/.test(bad8[0].out) && /phase must be one of: requirements, design, test-plan, eval-plan, tasks, steering \(got "plan"\)/.test(bad8[1].out) && /missing value for --phase/.test(bad8[2].out) &&
    String(bad8[3].out).includes(MSG("en").impact.reopenTasks) && /usage: dev-spec impact/.test(bad8[4].out), "impact: never approved / unknown phase / missing --phase value / reopen on tasks / no feature → exit 1 with a clear message");
  // --phase test-plan: the T-ID row diff, and next-action names that phase for a changed test-plan.md (the earlier gates —
  // requirements re-approved after the change, design — are approved, so the test plan is what can be re-approved now).
  runIn(["approve", "drafts", "requirements", "--force", "--project", w8]);
  runIn(["approve", "drafts", "design", "--force", "--project", w8]);
  runIn(["approve", "drafts", "test-plan", "--force", "--project", w8]);
  fs.writeFileSync(d8("test-plan.md"), "| Test ID | Covers |\n|---|---|\n| T-01 | US-1.AC-1 |\n| T-02 | US-1.AC-2, SC-001 |\n| T-03 | US-1.AC-1 |\n");
  const tp8 = runIn(["impact", "drafts", "--phase", "test-plan", "--project", w8]);
  let tp8j = null;
  try { tp8j = JSON.parse(runIn(["impact", "drafts", "--phase", "test-plan", "--json", "--project", w8]).out); } catch { /* invalid JSON */ }
  ok(tp8.code === 0 && /Impact: drafts · test-plan — against the approval of/.test(tp8.out) && /\+ T-03 {2}US-1\.AC-1/.test(tp8.out) && /~ T-02 {2}US-1\.AC-2, SC-001/.test(tp8.out) &&
    /T-02 \(modified\) — tasks: none/.test(tp8.out) && tp8j && JSON.stringify(tp8j) === JSON.stringify(S8.impactReport(w8, "drafts", { phase: "test-plan" })) &&
    /node "[^"]*dev-spec\.js" impact drafts --phase test-plan/.test(runIn(["next-action", "drafts", "--project", w8]).out),
    "impact --phase test-plan prints the T-ID row diff (--json = spec_impact); next-action names --phase test-plan for a changed test-plan.md");
  const m8 = runIn(["metrics", "drafts", "--project", w8]);
  let m8j = null;
  try { m8j = JSON.parse(runIn(["metrics", "drafts", "--json", "--project", w8]).out); } catch { /* invalid JSON */ }
  ok(m8.code === 0 && /^Metrics: drafts \[core \+tdd\] — created \d{4}-\d\d-\d\d\n/.test(m8.out) && /lead time from creation: classification \S+ · requirements /.test(m8.out) && /change requests: 1 · reopened tasks: 1/.test(m8.out) &&
    m8j && m8j.scope === "feature" && m8j.changeRequests === 1 && m8j.createdAtApproximate === false, "metrics <feature>: lead times, change requests, reopened tasks (--json = spec_metrics)");
  const mw8 = runIn(["metrics", "drafts", "--write", "--project", w8]);
  const retro8 = fs.readFileSync(d8("retro.md"), "utf8");
  const mw8b = runIn(["metrics", "drafts", "--write", "--project", w8]);
  const mp8 = runIn(["metrics", "--project", w8]);
  const mpw8 = runIn(["metrics", "--write", "--project", w8]);
  ok(mw8.code === 0 && /Retrospective → \.specs\/drafts\/retro\.md/.test(mw8.out) && retro8.startsWith("# Retrospective: drafts") && retro8.includes("## Follow-ups") &&
    mw8b.code === 0 && /already exists — left untouched/.test(mw8b.out) && fs.readFileSync(d8("retro.md"), "utf8") === retro8 &&
    mp8.code === 0 && /^Metrics — 1 feature\(s\)/.test(mp8.out) && /\n {2}average /.test(mp8.out) && /\n {2}median /.test(mp8.out) && mpw8.code === 1 && /write needs a feature name/.test(mpw8.out),
    "metrics --write creates retro.md once (then says it exists); metrics (project) prints rows + average/median; metrics --write without a feature exits 1");
  // PT project: the same commands in European Portuguese.
  const p8 = path.join(tmp, "wp8-pt");
  runIn(["init", "core", "--lang", "pt", "--project", p8]);
  runIn(["create", "Rascunhos", "core", "--project", p8]);
  const pd8 = (x) => path.join(p8, ".specs", "rascunhos", x);
  const preq8 = "# Funcionalidade: Rascunhos\n\n## Resumo\nGuardar.\n\n### US-1 (P1 — MVP): Guardar\n\n#### Critérios de Aceitação (EARS)\n1. **US-1.AC-1** — QUANDO o utilizador guarda O SISTEMA DEVE guardar o rascunho\n";
  fs.writeFileSync(pd8("requirements.md"), preq8);
  fs.writeFileSync(pd8("design.md"), "# Design\n\n## Modelo\nPor id (US-1.AC-1).\n");
  fs.writeFileSync(pd8("tasks.md"), "# Tarefas\n\n## US-1\n- [x] 1. [US1] Guardar\n  - _Requirements: US-1.AC-1_\n");
  runIn(["approve", "rascunhos", "classification", "--force", "--project", p8]);
  runIn(["approve", "rascunhos", "requirements", "--force", "--project", p8]);
  fs.writeFileSync(pd8("requirements.md"), preq8.replace("o rascunho", "o rascunho cifrado"));
  const pim8 = runIn(["impact", "rascunhos", "--project", p8]);
  const pmw8 = runIn(["metrics", "rascunhos", "--write", "--project", p8]);
  ok(/Impacto: rascunhos · requirements — face à aprovação de/.test(pim8.out) && /Afetado:/.test(pim8.out) && /tarefas: #1 \[x\] nada a verificar \(sem comando _Verify:_, nada registado\)/.test(pim8.out) &&
    runIn(["na", "rascunhos", "--project", p8]).out.includes(MSG("pt").impact.nextHint("rascunhos", ["requirements"])) && /^Métricas: rascunhos \[core\] — criada a /.test(pmw8.out) &&
    /Retrospetiva → \.specs\/rascunhos\/retro\.md/.test(pmw8.out) && fs.readFileSync(pd8("retro.md"), "utf8").startsWith("# Retrospetiva: rascunhos") &&
    /nunca foi aprovada/.test(runIn(["impact", "rascunhos", "--phase", "design", "--project", p8]).out), "impact / next-action / metrics --write / errors (PT) are in European Portuguese");
  runIn(["create", "Nova", "core", "--project", p8]);
  const pn8 = runIn(["metrics", "nova", "--project", p8]);
  ok(pn8.code === 0 && pn8.out.includes("  aprovações: 0 · retrabalho: 0 · forçadas: 0") && !/desconhecido/.test(pn8.out),
    "metrics on a feature never approved: rework 0, not unknown (PT)");
  // impact --reopen with nothing changed says so (no reopen preceded it); a bugfix's design.md edit is diffed by --phase design.
  runIn(["create", "Plain", "core", "--project", w8]);
  runIn(["approve", "plain", "requirements", "--force", "--project", w8]);
  const pr8 = runIn(["impact", "plain", "--reopen", "--project", w8]);
  ok(pr8.code === 0 && pr8.out.includes("no changes since the approval") && pr8.out.includes(MSG("en").impact.nothingToReopen(false)) && !/Nothing new since the last reopen/.test(pr8.out),
    "impact --reopen right after the approval: 'nothing changed — nothing to reopen', never 'nothing new since the last reopen'");
  runIn(["bugfix", "Slow page", "saas", "--project", w8]);
  const sa8 = runIn(["approve", "slow-page", "design", "--force", "--project", w8]);
  const sd8 = path.join(w8, ".specs", "slow-page", "design.md");
  fs.writeFileSync(sd8, fs.readFileSync(sd8, "utf8").replace(/(## \[SaaS\] Performance Budget[^\n]*\n)/, "$1p95 under 200 ms\n"));
  const bi8 = runIn(["impact", "slow-page", "--phase", "design", "--project", w8]);
  ok(sa8.code === 0 && bi8.code === 0 && bi8.out.includes("  ~ design.md: [SaaS] Performance Budget") && bi8.out.includes(".history/design@1.design.md") && !bi8.out.includes("no changes since the approval"),
    "impact --phase design on a bugfix +saas lists the edited design.md section (its design approval snapshots design.md too)");
  const help8 = runIn(["help"]).out;
  const doc8 = require(path.join(path.dirname(CLI), "commands.js")).helpText();
  const after8 = (t) => { const a = t.indexOf("approve <feature> <phase>"), i = t.indexOf("impact <feature>"), m = t.indexOf("metrics [feature]"); return a !== -1 && i > a && m > i && m < t.indexOf("add-track <feature>"); };
  ok(after8(help8) && after8(doc8) && ["--phase", "--reopen", "--write"].every((x) => help8.includes(x) && doc8.includes(x)),
    "help and the command table list impact + metrics right after approve, with --phase / --reopen / --write");
  // --reopen never unticks a REMOVED criterion's tasks (retire lists them) — help said it unticks "the affected done tasks", full stop.
  const reopenDoc8 = (t) => { const i = t.indexOf("impact <feature>"); return t.slice(i, t.indexOf("metrics [feature]", i)).replace(/\s+/g, " "); };
  ok([help8, doc8].every((t) => /--reopen unticks the affected done tasks.*never a removed criterion's.*retire`? lists/.test(reopenDoc8(t))),
    "help and the command table: --reopen never unticks a removed criterion's tasks — retire lists them");

  // 1.46 (TRUST T2-7) the execution time on the CLI: the feature's `execution:` line after the lead times, the project's median
  // execution time on its own line after the median lead time line (the median of each feature's duration), `--json` = spec_metrics
  const t2p = path.join(tmp, "t2-cli");
  runIn(["init", "core", "--project", t2p]);
  const T0 = Date.parse("2026-03-01T00:00:00.000Z"), at = (h) => new Date(T0 + h * 3600000).toISOString();
  for (const [name, tasks, fin] of [["Exec a", 0.5, 1], ["Exec b", 1, 10], ["Exec c", 2, 3]]) {
    runIn(["create", name, "core", "--project", t2p]);
    const slug = name.toLowerCase().replace(" ", "-");
    fs.writeFileSync(path.join(t2p, ".specs", slug, ".state.json"), JSON.stringify({ lang: "en", tracks: ["core"], createdAt: at(0),
      approvals: { tasks: { at: at(tasks), by: "a" }, execution: { at: at(fin), by: "a" } },
      approvalHistory: [{ phase: "tasks", at: at(tasks), by: "a" }, { phase: "execution", at: at(fin), by: "a" }] }));
  }
  const t2f = runIn(["metrics", "exec-b", "--project", t2p]);
  const t2all = runIn(["metrics", "--project", t2p]);
  let t2j = null;
  try { t2j = JSON.parse(runIn(["metrics", "--json", "--project", t2p]).out); } catch { /* invalid JSON */ }
  const fLines = t2f.out.split(/\r?\n/);
  // (functions: on a tree without the strings or the key each fails here, never the file)
  all("1.46 TRUST T2-7: metrics <feature> prints the execution line after the lead times; metrics (project) prints the median execution time on its own line after the median lead time line — the median of each duration (1h, never 3h − 1h); --json = spec_metrics (got " +
    JSON.stringify([t2f.out.slice(0, 300), t2all.out.slice(0, 600)]) + ")", {
    featureLine: () => t2f.code === 0 && fLines[fLines.findIndex((l) => /^ {2}lead time from creation: /.test(l)) + 1] === MSG("en").metrics.execution("9h", false),
    // (fix round 1, R1-FINISH-05: the execution median on its own line after the lead times' — from the tasks approval, never
    // under the "from creation" head)
    medians: () => { const ls = t2all.out.split(/\r?\n/), at = ls.indexOf(MSG("en").metrics.medianLeads("tasks 1h"));
      return t2all.code === 0 && at >= 0 && ls[at + 1] === MSG("en").metrics.medianExecution("1h") && ls[at + 1] === "  median execution time: 1h from the tasks approval to finished"; },
    json: () => !!t2j && t2j.aggregates.executionHours.median === 1 && JSON.stringify(t2j) === JSON.stringify(S8.metrics(t2p)),
  });
  // (fix round 2, R2-REST-03 — RF1b) a project where no feature measured an execution time (one open after its tasks approval):
  // metrics prints its medians but no median execution time line (a line with no value)
  const t2n = path.join(tmp, "t2-cli-none");
  runIn(["init", "core", "--project", t2n]);
  runIn(["create", "Exec open", "core", "--project", t2n]);
  fs.writeFileSync(path.join(t2n, ".specs", "exec-open", ".state.json"), JSON.stringify({ lang: "en", tracks: ["core"], createdAt: at(0),
    approvals: { tasks: { at: at(1), by: "a" } }, approvalHistory: [{ phase: "tasks", at: at(1), by: "a" }] }));
  const t2none = runIn(["metrics", "--project", t2n]);
  all("1.46 TRUST T2-7 (fix round 2, R2-REST-03): metrics (project) with no feature that measured an execution time prints its medians and no median execution time line (got " +
    JSON.stringify(t2none.out.slice(0, 600)) + ")", {
    medians: () => t2none.code === 0 && t2none.out.includes(MSG("en").metrics.medianLeads("tasks 1h")),
    noExecution: () => !/median execution time/.test(t2none.out),
  });
};
