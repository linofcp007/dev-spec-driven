"use strict";
// dev-spec doctor --all (= spec_doctor {all: true}, 1.43 the garden) — the human report, --json, exit codes, the usage line, PT chrome.
// On copies of the demo project (examples/demo-project: two real features — api-keys executing, usage-metering a draft — and a
// testing-standards.md from before the Test Value section, the case every real +tdd project measured had).

const fs = require("fs");
const path = require("path");

exports.run = ({ all, runIn, tmp, require, __dirname }) => {
  const S = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const MSG = require(path.join(__dirname, "..", "mcp", "lib", "i18n.js")).msg;
  const G = (l) => MSG(l || "en").garden;
  const DEMO = path.join(__dirname, "..", "examples", "demo-project");
  const demo = (n) => { const p = path.join(tmp, "garden-" + n); fs.cpSync(DEMO, p, { recursive: true }); return p; };
  const p = demo("en");
  // an approved artifact edited since its approval: a trust item (the report still exits 0 — a report, never a gate)
  fs.appendFileSync(path.join(p, ".specs", "api-keys", "requirements.md"), "\nA note added after the approval.\n");
  const human = runIn(["doctor", "--all", "--project", p]);
  const json = runIn(["doctor", "--all", "--json", "--project", p]);
  const g = S.garden(p);
  let parsed = null;
  try { parsed = JSON.parse(json.out); } catch { parsed = null; }
  const lines = human.out.split(/\r?\n/);
  const empty = path.join(tmp, "garden-empty");
  fs.mkdirSync(empty);
  const none = runIn(["doctor", "--all", "--project", empty]);
  const both = runIn(["doctor", "api-keys", "--all", "--project", p]);
  const bare = runIn(["doctor", "--project", p]);
  const one = runIn(["doctor", "api-keys", "--project", p]);
  const pt = demo("pt");
  const rmF = path.join(pt, ".specs", "roadmap.json"), rm = JSON.parse(fs.readFileSync(rmF, "utf8"));
  rm.meta.lang = "pt";
  fs.writeFileSync(rmF, JSON.stringify(rm, null, 2));
  const ptOut = runIn(["doctor", "--all", "--project", pt]);
  const help = runIn(["help", "doctor"]);
  all("1.43 dev-spec doctor --all: the report (head with the tier counts, Do first, the tiers, each item's command, the closing line) exits 0 with a trust item in it; --json is spec_doctor {all: true}'s result; no .specs/ → exit 1; a feature beside --all → usage; `doctor` alone → usage naming --all; `doctor <feature>` unchanged; the chrome in the project's language; help names --all (got " +
    JSON.stringify({ code: human.code, head: lines[0], none: [none.code, none.out.slice(0, 80)], both: [both.code, both.out.trim()], bare: bare.out.trim(), pt: ptOut.out.split(/\r?\n/)[0] }) + ")", {
    exit0: () => human.code === 0 && g.items.some((it) => it.tier === "trust") && json.code === 0,
    head: () => lines[0].startsWith("Garden — 2 active feature(s) · trust 1") && lines.includes(G().doFirst) && lines.includes(G().tier.trust) && lines.includes(G().tier.advice),
    trust: () => lines.some((l) => /^  #1 api-keys — re-review requirements\.md → node ".*dev-spec\.js" impact api-keys --phase requirements$/.test(l)),
    testValue: () => g.items.some((it) => it.code === "test-value") && lines.some((l) => l.includes(G().what.testValue)),
    closing: () => lines.filter(Boolean).pop() === G().report,
    json: () => !!parsed && JSON.stringify(parsed) === JSON.stringify(g),
    noSpecs: () => none.code === 1,
    usageBoth: () => both.code === 1 && /usage: dev-spec doctor <feature> \| --all/.test(both.out),
    usageBare: () => bare.code === 1 && /usage: dev-spec doctor <feature> \| --all/.test(bare.out),
    feature: () => /api-keys/.test(one.out) && !/^Garden/.test(one.out),
    pt: () => ptOut.code === 0 && ptOut.out.startsWith("Jardim — 2 feature(s) ativa(s)") && ptOut.out.includes(G("pt").doFirst) && ptOut.out.includes(G("pt").report),
    help: () => /doctor <feature> \| --all {8}Health-check/.test(help.out) && /--all: the whole project by priority/.test(help.out) && /a report, never a gate: exit 0/.test(help.out),
  });
};
