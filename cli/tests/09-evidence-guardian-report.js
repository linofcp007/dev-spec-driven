"use strict";
// dev-guardian 3.4.0's report keys through finish --run (1.30.2 review 11 / 12) — accepted timeouts, notes, a listed file that changed, the feature's own file accepted — and 3.17's below-gate test-integrity and suppression findings (1.41.0 W).

const path = require("path");
const MSG = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js")).msg; // a message checked against its i18n entry, not a pinned sentence (1.30)
const { kit } = require("./09-evidence-guardian.js");

// review 11 / 12, W — rows of 09-evidence-guardian.js until 1.59, moved verbatim; the kit (the CLI, the fake dev-guardian, a
// project) is that file's.
exports.run = async ({ all, runIn, spawnAsync, tmp, require, __dirname }) => {
  const { S, js, json, CMD, cli, finishRun, CHANGED, project, stateOf, env } = kit({ runIn, spawnAsync, tmp, require, __dirname });

  // 1.30.2 (review 11): dev-guardian 3.4.0's keys through finish --run — a pass with an accepted per-file timeout prints how many files
  // were not analysed, the accepted line once (not once per scan step) and the notes, warns (▲, never ✗), and the merge summary counts
  // the notes; nothing of the report's own lines is stored. A Semgrep timeout's hint is the scan.yml remedy; the tracked .guardian/
  // output gets dev-guardian's remedy, once.
  {
    const x = project("dg-fin-340", "en");
    S.initProject(x.p, [], undefined, { guardian: true });
    const G = MSG("en").guardian;
    const ACC1 = G.accepted(1, 0, 0);
    const rA = await finishRun(x.p, x.slug, env(0, { FAKE_V34: "accepted" }), ["--include-body"]);
    const st = stateOf(x).finishChecks.guardian;
    const rT = await finishRun(x.p, x.slug, env(2, { FAKE_V34: "timeout" }));
    const rG = await finishRun(x.p, x.slug, env(2, { FAKE_V34: "gout" }));
    // 3.4.0's accepted_gap_details read before lines the line reader can't parse; two unused acceptances
    const rDet = await finishRun(x.p, x.slug, env(0, { FAKE_V34: "acceptedDetails" }));
    const stDet = stateOf(x).finishChecks.guardian;
    const lines = rA.out.split("\n");
    const goutRemedy = G.gap.remedy("semgrep", "Stop tracking the named files (`git rm --cached <file>`) and move any code they hold out of .guardian/");
    all("1.30.2 review 11: finish --run with dev-guardian 3.4.0's keys — an accepted timeout: the pass says '1 file(s) not analysed (accepted in .guardian/scan.yml)', prints the accepted line once and the 2 distinct notes, warns (never blocks) — and on the unused acceptance —, the merge summary counts the notes; the stored verdict keeps the counts only; a Semgrep timeout → the scan.yml remedy; the tracked .guardian/ output → dev-guardian's remedy once; 3.4.0's accepted_gap_details counted where its lines are of an unknown wording, its two stale acceptances warned (got " +
      js([lines.slice(0, 6), lines.filter((l) => /▲|✗|^- guardian/.test(l)), st && st.guardian, rT.out.split("\n").filter((l) => /✗/.test(l)), rG.out.split("\n").filter((l) => /✗/.test(l)),
        rDet.out.split("\n").filter((l) => /dev-guardian:|▲/.test(l)), stDet && stDet.guardian]) + ")", {
      head: lines.some((l) => l.startsWith("  dev-guardian: pass — no new finding at or above high (dev-guardian from DEV_GUARDIAN_CLI=") && l.endsWith("dev-guardian.mjs) · " + ACC1)),
      lines: lines.filter((l) => l.startsWith("    " + G.acceptedLine(""))).length === 1 && lines.includes("    " + G.acceptedLine("security_scan_full: semgrep timed out on src/big.js — accepted (.guardian/scan.yml semgrep.accept_timeouts)")) &&
        lines.filter((l) => l.startsWith("    " + G.noteLine(""))).length === 2 && lines.includes("    " + G.noteLine("baseline: 1 entry could not be read and is no longer suppressed")),
      warned: lines.includes("  ▲ " + G.acceptedWarn(ACC1)) && lines.includes("  ▲ " + G.staleTimeouts(1, "src/gone.js")) && !/✗ the project check 'guardian'/.test(rA.out),
      details: rDet.out.split("\n").some((l) => l.startsWith("  dev-guardian: pass — no new finding at or above high (dev-guardian from DEV_GUARDIAN_CLI=") && l.endsWith("dev-guardian.mjs) · " + ACC1)) &&
        rDet.out.includes("  ▲ " + G.staleTimeouts(2, "src/gone.js, src/old.js") + "\n") && !/✗ the project check 'guardian'/.test(rDet.out) &&
        !!stDet && stDet.guardian.tool === "3.4.0" && js(stDet.guardian.accepted) === js({ timeout: 1, parse: 0, other: 0 }) && js(stDet.guardian.staleTimeouts) === js({ count: 2, files: ["src/gone.js", "src/old.js"] }),
      summary: lines.some((l) => l.startsWith("- guardian: `" + CMD + "` → exit 0 · dev-guardian: pass") && l.includes(" · " + ACC1) && l.endsWith(" · " + G.notes(2))),
      stored: !!st && st.exitCode === 0 && js(st.guardian.accepted) === js({ timeout: 1, parse: 0, other: 0 }) && st.guardian.notes === 2 && !("acceptedLines" in st.guardian) && !("noteLines" in st.guardian),
      timeout: rT.out.includes(G.gap.timeout("semgrep")) && !/guardianignore/.test(rT.out),
      gout: rG.out.split(goutRemedy).length === 2,
    });
    // review 12: R1 — the accepted file is the feature's own (src/login.js, its _Implements:_): named in finish --run's head line and a
    // warning (▲, never ✗); R2 — a listed file that changed since: the gap line printed whole, the timeoutChanged hint, never "list it there"
    const rO = await finishRun(x.p, x.slug, env(0, { FAKE_V34: "acceptedOwn" }));
    const stO = stateOf(x).finishChecks.guardian;
    const rC = await finishRun(x.p, x.slug, env(2, { FAKE_V34: "changedWording" }));
    const rF = await finishRun(x.p, x.slug, env(2, { FAKE_V34: "changed" }));
    const stF = stateOf(x).finishChecks.guardian;
    const OWN1 = G.acceptedOwn("src/login.js", "file_timeout");
    all("1.30.2 review 12: finish --run — an accepted file of the feature's own named in the head line and warned (never blocked), stored as acceptedOwn; a listed file that changed since — dev-guardian's final entry (cause accepted_file_changed): the timeoutChanged hint + its remedy; a report without the cause (its wording): the whole gap line ('… but changed since BASE …') and the timeoutChanged hint, never the accept_timeouts one (got " +
      js([rO.out.split("\n").filter((l) => /dev-guardian:|▲|✗ the project check/.test(l)), stO && stO.guardian, rC.out.split("\n").filter((l) => /dev-guardian could not|✗ the project check/.test(l)),
        rF.out.split("\n").filter((l) => /dev-guardian could not|✗ the project check/.test(l)), stF && stF.guardian]) + ")", {
      ownHead: rO.out.split("\n").some((l) => l.startsWith("  dev-guardian: pass — no new finding at or above high (dev-guardian from DEV_GUARDIAN_CLI=") && l.endsWith("dev-guardian.mjs) · " + ACC1 + " · " + OWN1)),
      ownWarned: rO.out.includes("  ▲ src/login.js is this feature's and was not analysed (accepted timeout) — review it by hand.\n") && !/✗ the project check 'guardian'/.test(rO.out),
      ownStored: !!stO && js(stO.guardian.acceptedOwn) === js({ count: 1, files: [{ file: "src/login.js", kind: "file_timeout" }] }),
      changedWhole: /\n {2}dev-guardian could not complete every scan or read every change \(incomplete scan:[^\n]*listed in \.guardian\/scan\.yml semgrep\.accept_timeouts, but changed since BASE: an acceptance covers a file only as it was at the ref — review the change as if no SAST ran on it, or raise semgrep\.timeout;/.test(rC.out),
      changedHint: rC.out.includes(G.gap.timeoutChanged("semgrep")) && !rC.out.includes(G.gap.timeout("semgrep")) && !rC.out.includes("after review list the file"),
      cause: rF.out.includes(G.gap.timeoutChanged("semgrep") + " " + G.gap.remedy("semgrep", CHANGED.remedy) + " " + G.gap.tail) && !rF.out.includes(G.gap.timeout("semgrep")) &&
        rF.out.includes("listed in .guardian/scan.yml semgrep.accept_timeouts, but changed since BASE: …") && !!stF && stF.exitCode === 2 &&
        js(stF.guardian.gapDetails) === js([{ tool: "semgrep", kind: "file_timeout", remedy: CHANGED.remedy, changed: true }]) && !("accepted" in stF.guardian),
    });
    // 1.41.0 W (CRIT_X D7): dev-guardian 3.17's test-integrity and suppression findings below the gate through finish --run — ONE ▲
    // warning (never ✗), each finding labelled by its pass; stored; `finish --json` (the MCP result's shape) carries the same warning
    const rW = await finishRun(x.p, x.slug, env(0, { FAKE_V34: "integrity" }));
    const stW = stateOf(x).finishChecks.guardian;
    const jW = json(cli(x.p, ["finish", x.slug, "--json"]).out);
    const WARN = G.integrityWarn(2, "high", G.finding("tests/b.test.js:9", "test-skipped", "medium", false, "test") + ", " + G.finding("src/c.py:4", "scanner-suppression-added", "low", false, "suppression"));
    all("1.41.0 W: finish --run with dev-guardian 3.17's below-gate test-integrity and suppression findings — one ▲ warning, each labelled by its pass, never ✗; stored as testIntegrity; finish --json carries the same warning (got " +
      js([rW.out.split("\n").filter((l) => /dev-guardian|▲|✗ the project check/.test(l)), stW && stW.guardian, jW && jW.warnings]) + ")", {
      printed: rW.out.includes("  ▲ " + WARN + "\n") && rW.out.split("\n").filter((l) => l.includes("of its test-integrity and suppression checks")).length === 1 && !/✗ the project check 'guardian'/.test(rW.out) &&
        /tests\/b\.test\.js:9 weakened test: test-skipped \(medium\), src\/c\.py:4 suppression added: scanner-suppression-added \(low\)/.test(WARN),
      stored: !!stW && stW.exitCode === 0 && js(stW.guardian.testIntegrity) === js({ count: 2, top: [{ severity: "medium", rule: "test-skipped", file: "tests/b.test.js", line: 9, kind: "test" },
        { severity: "low", rule: "scanner-suppression-added", file: "src/c.py", line: 4, kind: "suppression" }], kinds: ["test", "suppression"] }), // (kinds: review 1, R1-PZ-5)
      json: !!jW && (jW.warnings || []).filter((w) => w === WARN).length === 1 && !(jW.blockers || []).some((b) => /weakened|suppression/.test(b)),
    });
  }
};
