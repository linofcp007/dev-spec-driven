"use strict";
// Spec quality on the CLI — steering amendments, cross-feature criteria, the glossary.

const fs = require("fs");
const path = require("path");
const MSG = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js")).msg; // a message checked against its i18n entry, not a pinned sentence (1.30)

exports.run = ({ ok, all: allOf, run, runIn, tmp, CLI, require, __dirname }) => {
  const SQ = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const js = (v) => JSON.stringify(v);
  const q = path.join(tmp, "p16q-proj");
  const r = (args) => runIn([...args, "--project", q]);
  const reqOf = (slug, body) => fs.writeFileSync(path.join(q, ".specs", slug, "requirements.md"), "# Feature: " + slug + "\n\n### US-1 (P1): Story\n#### Acceptance Criteria (EARS)\n" + body);
  const constitution = path.join(q, ".specs", "steering", "constitution.md");
  SQ.initProject(q, ["core"], "en");
  fs.writeFileSync(constitution, "# Constitution\n\n1. Every write is idempotent.\n");
  ["Alpha", "Beta"].forEach((n) => SQ.createFeature(q, n, ["core"], "x", undefined, "en"));
  reqOf("alpha", "1. **US-1.AC-1** — WHEN a login fails 5 times THE SYSTEM SHALL lock the account for 15 minutes\n2. **US-1.AC-2** — WHEN a client pays THE SYSTEM SHALL email the receipt\n");
  reqOf("beta", "1. **US-1.AC-1** — WHEN a login fails 3 times THE SYSTEM SHALL lock the account for 15 minutes\n");
  for (const f of ["alpha", "beta"]) for (const ph of ["classification", "requirements", "design"]) r(["approve", f, ph, "--force"]);

  // Q1 — steering amendments: impact --phase steering (no feature = every active one), doctor, next-action.
  fs.writeFileSync(constitution, "# Constitution\n\n1. Every write is idempotent.\n2. No PII in logs.\n");
  const all = r(["impact", "--phase", "steering"]);
  const one = r(["impact", "beta", "--phase", "steering", "--json"]);
  let oneJ = null;
  try { oneJ = JSON.parse(one.out); } catch { /* stays null */ }
  const noName = r(["impact"]);
  const reo = r(["impact", "alpha", "--phase", "steering", "--reopen"]);
  ok(all.code === 0 && /^Steering — 2 active feature\(s\) approved under an older version of steering that changed since\n {2}alpha — requirements \(approved \d{4}-\d\d-\d\d\): constitution\.md \(changed\); design/.test(all.out) &&
    /\n {2}beta — requirements/.test(all.out) && /\n {2}→ Re-review each against the amended steering, then re-approve \(\/approve alpha requirements\)/.test(all.out) &&
    one.code === 0 && oneJ && js(oneJ) === js(SQ.impactReport(q, "beta", { phase: "steering" })) && oneJ.scope === "feature" && oneJ.features[0].approvals.length === 2 &&
    noName.code === 1 && /usage: dev-spec impact <feature> .* · dev-spec impact \[feature\] --phase steering/.test(noName.out) &&
    reo.code === 1 && String(reo.out).includes(MSG("en").quality.impactNoReopen),
    "1.16 Q1 CLI: impact --phase steering lists every active feature approved under changed steering (exit 0); <f> --json = spec_impact's result; impact without a feature is a usage error, --reopen is refused (exit 1) (got " + js(all.out.slice(0, 300)) + ")");
  const doc = r(["doctor", "alpha"]);
  const na = r(["next-action", "alpha"]);
  ok(/\n {2}▲ steering-changed-since-approval — steering changed after approval — requirements \(approved \d{4}-\d\d-\d\d\): constitution\.md \(changed\)/.test(doc.out) &&
    /Also: steering changed after the approval of requirements, design \(constitution\.md\) — re-review against it and re-approve if it still holds \(node "[^"]*dev-spec\.js" impact alpha --phase steering\)\./.test(na.out),
    "1.16 Q1 CLI: doctor prints the steering-changed-since-approval warning; next-action adds the re-review hint (got " + js(na.out.slice(0, 400)) + ")");

  // Q2 — cross-feature criteria: catalog section, doctor warning, --json = spec_catalog.
  const cat = r(["catalog"]);
  let catJ = null;
  try { catJ = JSON.parse(r(["catalog", "--json"]).out); } catch { /* stays null */ }
  const docB = r(["doctor", "beta"]);
  ok(/\n## ⚠ Possible duplicates \/ conflicts\n/.test(cat.out) && /- ⚡ alpha\/US-1\.AC-1 ↔ beta\/US-1\.AC-1 \(possible conflict: different numbers 5\/15 ↔ 3\/15, 100% alike\)/.test(cat.out) &&
    catJ && js(catJ.crossAcs) === js(SQ.catalog(q).crossAcs) && catJ.crossAcs.pairs.length === 1 &&
    /\n {2}▲ cross-feature-acs — 1 criterion pair\(s\) read like another active feature's or may contradict them — US-1\.AC-1 ↔ alpha\/US-1\.AC-1/.test(docB.out),
    "1.16 Q2 CLI: catalog prints the 'Possible duplicates / conflicts' section; --json carries crossAcs (= spec_catalog); doctor warns cross-feature-acs from the feature's side (got " + js(docB.out.match(/cross-feature-acs.*/) || "") + ")");

  // Q3 — glossary: steering glossary.md (EN / PT), clarify's questions, the brief's section, doctor's count.
  const sg = r(["steering", "glossary.md"]);
  const gfile = path.join(q, ".specs", "steering", "glossary.md");
  const stubOk = fs.existsSync(gfile) && /^# Glossary\n/.test(fs.readFileSync(gfile, "utf8"));
  fs.writeFileSync(gfile, "# Glossary\n\n- **Customer** — a person or company with a signed contract. _Avoid: client, user_\n");
  fs.writeFileSync(path.join(q, ".specs", "alpha", "tasks.md"), "# Tasks\n\n- [ ] 1. Charge the customer\n  - _Requirements: US-1.AC-2_\n");
  const cl = r(["clarify", "alpha"]);
  const br = r(["brief", "alpha", "1"]);
  const dg = r(["doctor", "alpha"]);
  const qp = path.join(tmp, "p16q-pt");
  SQ.initProject(qp, ["core"], "pt");
  const sgPt = runIn(["steering", "glossary.md", "--project", qp]);
  ok(sg.code === 0 && stubOk && /\d+\. requirements\.md:6: 'client' — the glossary says Customer \(a person or company with a signed contract\)\. Use "Customer"/.test(cl.out) &&
    /\n## Glossary \(terms this task uses\)\n.*\n- \*\*Customer\*\* — a person or company with a signed contract _\(avoid: client, user\)_\n/.test(br.out) &&
    /\n {2}▲ glossary — 1 use\(s\) of words the glossary says to avoid — 'client' → Customer \(requirements\.md:6\)/.test(dg.out) &&
    sgPt.code === 0 && /^# Glossário\n/.test(fs.readFileSync(path.join(qp, ".specs", "steering", "glossary.md"), "utf8")),
    "1.16 Q3 CLI: steering glossary.md writes the stub (PT with --project in a PT project); clarify asks about the avoided word with file:line; brief quotes the entry; doctor warns glossary (got " + js([cl.out.slice(-300), dg.out.match(/glossary —.*/)]) + ")");
  const help = runIn(["help"]).out;
  const doc0 = require(path.join(path.dirname(CLI), "commands.js")).helpText();
  ok(/impact \[feature\] --phase steering/.test(help) && /impact \[feature\] --phase steering/.test(doc0) && /glossary\.md/.test(help) && /glossary\.md/.test(doc0),
    "1.16 Q CLI: help and the command table document `impact [feature] --phase steering` and the glossary.md steering template");
  // 1.16 Q review 6: a glossary past 300 entries says so — clarify prints the note, --json carries glossaryTruncated.
  let big = "# Glossary\n\n- **Customer** — a person or company with a signed contract. _Avoid: client, user_\n";
  for (let i = 0; i < 304; i++) big += `- **Term${i}** — definition ${i}. _Avoid: zzword${i}_\n`;
  fs.writeFileSync(gfile, big);
  const clBig = r(["clarify", "alpha"]);
  let clBigJ = null;
  try { clBigJ = JSON.parse(r(["clarify", "alpha", "--json"]).out); } catch { /* stays null */ }
  ok(/\n {2}⚠ glossary\.md holds 305 entries — only the first 300 are read/.test(clBig.out) && /'client' — the glossary says Customer/.test(clBig.out) &&
    clBigJ && js(clBigJ.glossaryTruncated) === js({ read: 300, total: 305 }),
    "1.16 Q review 6 CLI: clarify prints the glossary-truncated note (the first 300 of 305 entries read) and --json carries glossaryTruncated (got " + js(clBig.out.slice(-240)) + ")");

  // 1.43 the code's language: init (when it creates steering) and create print codeLanguageNote while tech.md records no
  // `_Code language:_` — after the note, in the project's / feature's language; once recorded, neither does, and the brief's human
  // output opens its Global constraints with the Code language line. --json = the engine's result.
  {
    const cp = path.join(tmp, "p143-code-lang");
    const rc = (args) => runIn([...args, "--project", cp]);
    const init = rc(["init", "--lang", "pt"]);
    const cr = rc(["create", "Faturas", "--summary", "x"]);
    const crJ = (() => { try { return JSON.parse(rc(["create", "Recibos", "--summary", "x", "--json"]).out); } catch { return null; } })();
    const tech = path.join(cp, ".specs", "steering", "tech.md");
    fs.writeFileSync(tech, fs.readFileSync(tech, "utf8").replace(/_Code language: \[[^\]]*\]_/, "_Code language: inglês_"));
    const line = fs.readFileSync(tech, "utf8").split("\n").findIndex((l) => l.includes("_Code language: inglês_")) + 1;
    const cr2 = rc(["create", "Notas", "--summary", "x"]);
    fs.writeFileSync(path.join(cp, ".specs", "notas", "tasks.md"), "# Tarefas\n\n- [ ] 1. Fazer\n  - _Implements: src/a.js_\n");
    const br = rc(["brief", "notas", "1"]);
    const NOTE = String(MSG("pt").codeLanguageNote || "(none before 1.43)"); // (a sentinel before 1.43: the row fails, never throws)
    allOf("1.43 code language CLI: init (creating steering) and create print codeLanguageNote (PT) while tech.md records none, create --json carries it; recorded → create prints none and the brief opens its Global constraints with `**Code language:** inglês (…tech.md L<n>)` (got " +
      js({ init: init.out.slice(-200), cr: cr.out.slice(-160), cr2: cr2.out, line: (br.out.match(/\*\*Code language:\*\*[^\n]*/) || [])[0] }) + ")", {
      init: init.code === 0 && init.out.includes("\n  " + NOTE + "\n") && init.out.indexOf(MSG("pt").initNote) < init.out.indexOf(NOTE),
      create: cr.code === 0 && cr.out.includes("\n  " + NOTE),
      json: !!crJ && crJ.codeLanguageNote === NOTE,
      recorded: cr2.code === 0 && !cr2.out.includes("Code language") && !cr2.out.includes(NOTE.slice(0, 30)),
      brief: br.code === 0 && line > 0 && br.out.includes("## Restrições globais\n**Code language:** inglês (`.specs/steering/tech.md` L" + line + ") — "),
    });
  }

  // 1.43 INT: `import` prints codeLanguageNote as create does (spec_import carries createFeature's note — MCP and --json already had it):
  // a plan imported as a NEW feature while tech.md records no `_Code language:_`, a dry run too; once recorded, none.
  {
    const ip = path.join(tmp, "p143-code-lang-import");
    const ri = (args) => runIn([...args, "--project", ip]);
    const plan = (t) => "# " + t + "\n\n## Passos\n\n- [ ] Fazer uma coisa\n";
    ri(["init", "--lang", "pt"]);
    const imp = ri(["import", "plan", "--text", plan("Importado")]);
    const dry = ri(["import", "plan", "--text", plan("Ensaio"), "--dry-run"]);
    const impJ = (() => { try { return JSON.parse(ri(["import", "plan", "--text", plan("Em JSON"), "--json"]).out); } catch { return null; } })();
    const tech = path.join(ip, ".specs", "steering", "tech.md");
    fs.writeFileSync(tech, fs.readFileSync(tech, "utf8").replace(/_Code language: \[[^\]]*\]_/, "_Code language: inglês_"));
    const imp2 = ri(["import", "plan", "--text", plan("Depois")]);
    const NOTE = String(MSG("pt").codeLanguageNote || "(none before 1.43)");
    allOf("1.43 code language CLI: import (a plan as a NEW feature, PT) prints codeLanguageNote after its own lines while tech.md records none — a dry run too, --json carries it —; recorded → none (got " +
      js({ imp: imp.out.slice(-160), dry: dry.out.slice(-200), json: !!impJ && !!impJ.codeLanguageNote, imp2: imp2.out.slice(-120) }) + ")", {
      import: imp.code === 0 && imp.out.includes("\n  " + NOTE + "\n") && imp.out.indexOf("importado") < imp.out.indexOf(NOTE),
      dryRun: dry.code === 0 && dry.out.includes("\n  " + NOTE + "\n") && !fs.existsSync(path.join(ip, ".specs", "ensaio")),
      json: !!impJ && impJ.ok === true && impJ.codeLanguageNote === NOTE,
      recorded: imp2.code === 0 && /'depois'/.test(imp2.out) && !imp2.out.includes(NOTE.slice(0, 30)),
    });
  }
};
