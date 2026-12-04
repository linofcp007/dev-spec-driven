"use strict";
// The guards' floor (1.46 RATCHET) through the CLI — init's notes when its setting lowered the repository's record too (each clone keeps
// its own), `init --json` reporting the effective level after a rollback, and doctor's guard-floor check (human and --json). The engine's
// rows (rollbacks, revocations, the walk, the hooks) are mcp/tests/10-guards-ratchet.js.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const MSG = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js")).msg; // a message checked against its i18n entry

exports.run = ({ ok, all, skip, runIn, tmp }) => {
  const js = JSON.stringify;
  const BASE = path.join(tmp, "ratchet-cli");
  const HOME = path.join(BASE, "home");
  fs.mkdirSync(HOME, { recursive: true });
  const CFG = path.join(HOME, "none.gitconfig");
  fs.writeFileSync(CFG, "");
  const ENV = (() => {
    const e = {};
    for (const [k, v] of Object.entries(process.env)) if (!/^GIT_/i.test(k) && k !== "CLAUDE_PROJECT_DIR" && k !== "SPEC_PROJECT_DIR") e[k] = v;
    return { ...e, GIT_CONFIG_GLOBAL: CFG, GIT_CONFIG_NOSYSTEM: "1", HOME, USERPROFILE: HOME, XDG_CONFIG_HOME: HOME, GIT_TERMINAL_PROMPT: "0",
      GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "dev@example.com" };
  })();
  const git = (cwd, ...a) => spawnSync("git", a, { cwd, env: ENV, encoding: "utf8", windowsHide: true });
  if (git(BASE, "--version").status !== 0) {
    skip("1.46 RATCHET (CLI): init's record notes and doctor's guard-floor", "no git on this machine");
    return;
  }
  const jsonOf = (r) => { try { return JSON.parse(r.out); } catch { return null; } };
  // a repository holding a project committed with every guard off, then init deny / tests / observed (the record) and the rollback
  const rolledBack = (name, lang) => {
    const p = path.join(BASE, name);
    fs.mkdirSync(p, { recursive: true });
    git(p, "init", "-q");
    runIn(["init", "core", "--lang", lang, "--project", p]);
    runIn(["create", "Alpha", "core", "--project", p]);
    git(p, "add", "-A");
    git(p, "commit", "-qm", "base");
    const up = runIn(["init", "--approval-guard", "deny", "--guard", "tests", "--evidence", "observed", "--project", p]);
    git(p, "checkout", "--", ".specs/roadmap.json");
    return { p, up };
  };

  // EN: after the rollback `init --json` reports the effective level (deny, the record's), doctor's guard-floor names the three settings
  // with the init lines (human output and --json); the user's own init lowering them prints the record note on each
  const en = rolledBack("en", "en");
  const st = jsonOf(runIn(["init", "--json", "--project", en.p]));
  const docJ = jsonOf(runIn(["doctor", "alpha", "--json", "--project", en.p]));
  const gf = docJ && Array.isArray(docJ.checks) ? docJ.checks.find((c) => c.id === "guard-floor") : null;
  const doc = runIn(["doctor", "alpha", "--project", en.p]);
  const low = runIn(["init", "--approval-guard", "off", "--guard", "off", "--evidence", "reported", "--project", en.p]);
  const LOWERED = MSG("en").approvalGuard.recordLowered;
  all("1.46 RATCHET (CLI): after `git checkout -- .specs/roadmap.json`, init --json reports approvalGuard deny / guard tests / evidence observed (the record's); doctor's guard-floor warns with the three settings and the init lines (--json and the human report); the user's init off / off / reported prints the record note three times (got " +
    js({ up: en.up.code, st: st && [st.approvalGuard, st.guard, st.evidence], gf, doc: doc.out.includes("roadmap.json: off"), low: [low.code, low.out.split(LOWERED).length - 1] }) + ")", {
    "init --json: the effective levels": () => !!st && st.approvalGuard === "deny" && st.guard === "tests" && st.evidence === "observed",
    "doctor --json: guard-floor warns": () => !!gf && gf.status === "warn" && gf.detail.includes("approvalGuard deny (roadmap.json: off)") && gf.detail.includes(" init --approval-guard off"),
    "the human report names it": () => doc.out.includes("approvalGuard deny (roadmap.json: off)"),
    "the lowering: three notes": () => low.code === 0 && low.out.split(LOWERED).length - 1 === 3,
    "lowered": () => (jsonOf(runIn(["init", "--json", "--project", en.p])) || {}).approvalGuard === "off",
  });

  // PT: the note in the project's language
  const pt = rolledBack("pt", "pt");
  const lowPt = runIn(["init", "--approval-guard", "off", "--project", pt.p]);
  ok(lowPt.code === 0 && lowPt.out.includes(MSG("pt").approvalGuard.recordLowered) && !lowPt.out.includes(LOWERED),
    "1.46 RATCHET (CLI): the record note in the project's language (PT) (got " + js(lowPt.out.trim().split(/\r?\n/).slice(-2)) + ")");

  // A revocation the record could not keep (.git/.specs planted as a file) is said by `approve --revoke` — W2's reporter, the revocation's
  // own note: why, and `upgrade --apply` (departure 8 overruled: never silent)
  const rv = path.join(BASE, "revoke");
  fs.mkdirSync(rv, { recursive: true });
  git(rv, "init", "-q");
  runIn(["init", "core", "--lang", "en", "--approval-guard", "deny", "--project", rv]);
  runIn(["create", "Alpha", "core", "--project", rv]);
  const appr = runIn(["approve", "alpha", "requirements", "--force", "--project", rv]);
  const specsDir = path.join(rv, ".git", ".specs");
  fs.rmSync(specsDir, { recursive: true, force: true });
  fs.writeFileSync(specsDir, "planted");
  const rev = runIn(["approve", "alpha", "requirements", "--revoke", "--project", rv]);
  const AG = MSG("en").approvalGuard;
  const head = AG.revocationNotKept(AG.recordWhy.notFolder, "\u0000").split("\u0000")[0];
  all("1.46 RATCHET (CLI): `approve --revoke` whose revocation the record could not keep (.git/.specs a file) prints the revocation's note — why, and upgrade --apply (got " +
    js({ appr: appr.code, rev: rev.code, out: rev.out.trim().split(/\r?\n/).slice(-2) }) + ")", {
    "the approval": () => appr.code === 0,
    "the revoke stands": () => rev.code === 0,
    "said, with why and the remedy": () => rev.out.includes(head) && /upgrade --apply/.test(rev.out),
  });
};
