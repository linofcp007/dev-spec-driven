"use strict";

/**
 * dev-spec-driven engine — evidence and verification.
 * The evidence gate (ONE verdict: taskVerification), run records, the shells `done --run` uses, red → green
 * (_Expect: fail_), harness-observed runs (observed.jsonl), the project's check commands and git-linked evidence.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const path = require("path");
const i18n = require("../i18n.js");
// The observe hook's pre-filter, which observeRun repeats: ONE copy, the probe's (the hook runs it before the engine loads).
const { observedNorm, observedBodies } = require("../probe.js");
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let featureBranchRecord, specWrite, activeTasks, baselineFiles, cleanTaskText, codeSpan, detectTracks, duplicateTaskNumbers, errs, existingFeature,
  extractAcIds, extractTestIds, featureDirs, featureLang, fileHash, FOLD_CASE, headRest, isBacktickUnit,
  isDirSafe, isNetworkPath, isObj, loadRoadmap, normalizeLang, oneLine, planIdText, projectLang, PROTO_KEYS, readIfExists, readRoadmap, realPathLoose,
  readState, roadmapPath, specsRoot, statePath, stripEnds, taskBlocks, taskMarkers, taskProse, timeOf, tKey, toPosix,
  traceTestCode, withRoadmapLock, writeFileAtomic, writeIfAbsent, writeRoadmap, taskPeerStamps, gitDirsOf, specsReadBlocked, specsStat;
let dayOf; // core.js — the local calendar date (today / dayOf)
let isGuardianCheck, guardianRecord, guardianStderr, guardianText, guardianRefusal, guardianStored, guardianCompact; // guardian.js — dev-guardian's gate: which check runs it, its run read (finish --run's stderr as it reads it), its verdict, what is refused / stored, --compact
let fastCheckCandidates; // scan.js — 1.36: what the root manifests suggest as the fast check (fastCheckOffer)
let recordTiming; // friction.js — 1.41: a measured run of a project check → its timings line (observeRun forwards a run's ms)
let runMetricsOf, metricResultFields; // metric.js — 1.41: the METRIC lines of a CLI run's output, and what a result says of them
let branchNameOk, RE_GIT_SHA, gitRefSha, cleanLine; // state.js / guardian.js — 1.45: a run's onBase validated, the base's tip now (baseStanding)
let withLockFile, logLockOf; // files.js — 1.57: a log's lock
let guardFloor, setFloor; // guards.js — 1.46 the guards' floor: evidence observed kept by the repository's record
function __link(E) { ({ withLockFile, logLockOf, guardFloor, setFloor, branchNameOk, RE_GIT_SHA, gitRefSha, cleanLine, recordTiming, runMetricsOf, metricResultFields, fastCheckCandidates, dayOf, isGuardianCheck, guardianRecord, guardianStderr, guardianText, guardianRefusal, guardianStored, guardianCompact, featureBranchRecord, specWrite, activeTasks, baselineFiles, cleanTaskText, codeSpan, detectTracks, duplicateTaskNumbers, errs,
  existingFeature, extractAcIds, extractTestIds, featureDirs, featureLang, fileHash, FOLD_CASE, headRest,
  isBacktickUnit, isDirSafe, isNetworkPath, isObj, loadRoadmap, normalizeLang, oneLine, planIdText, projectLang, PROTO_KEYS, realPathLoose,
  readIfExists, readRoadmap, readState, roadmapPath, specsRoot, statePath, stripEnds, taskBlocks, taskMarkers,
  taskProse, timeOf, tKey, toPosix, traceTestCode, withRoadmapLock, writeFileAtomic, writeIfAbsent, writeRoadmap, taskPeerStamps, gitDirsOf,
  specsReadBlocked, specsStat } = E); }

// Verification evidence (verification-before-completion): a task that declares _Verify: <command>_ is only
// trustworthy when its result was recorded. Evidence lives in .state.json → evidence[<task number>].
// 1.44: a REPORTED command (spec_complete_task / `done --cmd`) with no letter or digit left once every <…> group is out names no
// run — the printed `<the command you ran>`, `"<x>"`, `<a> && <b>`, `…`, `...`, `:` —, never `npm test`, `sort <in.txt`,
// `<in.txt sort >out.txt`, `go test ./...`, `测试`, `./123` (a letter or a digit outside the group; \p{L} / \p{N}: any script).
// completeTask asks it, never for `done --run` (ranBy "cli": the command is the _Verify:_ it ran).
const placeholderCommand = (c) => !/[\p{L}\p{N}]/u.test(String(c).replace(/<[^<>]*>/g, ""));
function normalizeEvidence(ev) {
  if (ev == null || ev === "") return null;
  if (typeof ev === "string") return ev.trim() ? { summary: ev.slice(0, 2000), manual: true } : null;
  if (typeof ev !== "object") return null;
  const out = {};
  // Kept up to OBSERVED_MAX_COMMAND (cut at 500, a faithful report of a long _Verify:_ — or of the ` && ` join of a
  // task's commands — was compared truncated and read command-mismatch); still bounded, like the observed log's commands.
  if (ev.command != null && String(ev.command).trim()) out.command = String(ev.command).slice(0, OBSERVED_MAX_COMMAND);
  if (ev.exitCode != null && ev.exitCode !== "") {
    const raw = String(ev.exitCode).trim();
    if (!/^-?\d+$/.test(raw)) return { error: "badExit", value: raw };
    out.exitCode = parseInt(raw, 10);
  }
  if (ev.summary != null && String(ev.summary).trim()) out.summary = String(ev.summary).slice(0, 2000);
  Object.assign(out, gitEvidence(ev)); // the commit the run was made on (+ dirty) — `done --run` fills it; a malformed value is dropped
  if (out.command && out.exitCode == null) return { error: "needsExit" };
  // A bare exit code proves nothing ({exitCode: 0} used to verify a task on its own).
  if (!out.command && !out.summary) return out.exitCode != null ? { error: "noContent" } : null;
  // "exit 0" with no command is a claim, not a run: it stays a note, so it can't clear a recorded failed run
  // (a non-zero one is still refused and recorded — erring toward "not verified").
  if (!out.command && out.exitCode === 0) delete out.exitCode;
  if (out.exitCode == null) out.manual = true; // a human-attested check (no command was run)
  return out;
}
// Why a task is NOT verified — a stable reason code (null = verified):
//   no-evidence · failed-run (the latest recorded run failed; only a later PASSING run clears it) ·
//   manual-note-on-runnable-verify (the task's _Verify:_ holds a command, but only a note was given) ·
//   duplicate-number · stale-evidence · command-mismatch (the passing run — an _Expect: fail_ task's red run — is
//   not a run of the task's _Verify:_ command; see taskEvidenceIssue / runProvesVerify).
// `runnable` = the task's _Verify:_ is a real command (not a [bracketed placeholder/manual note]): then
// only {command, exitCode: 0} verifies it. A check with no command may be attested by a summary. An exit
// code only proves a RUNNABLE _Verify:_ next to the command that produced it (a v1.12 record could hold a bare
// {exitCode: 0}). A task with no runnable _Verify:_ is outside the run gate — with no record at all it passes —
// so the v1.12 bare {exitCode: 0} (1.12's "done (verified)") passes there too: legacy evidence must never leave
// a task worse off than none (it used to block spec_finish, and neither a note nor --run could clear it).
function evidenceIssue(e, runnable, expectFail) {
  if (!e || typeof e !== "object" || Array.isArray(e)) return "no-evidence";
  // spec_impact --reopen: the spec this record proved changed — only a new run (or, without a runnable _Verify:_, a new note) clears it.
  if (e.stale === true) return "stale-evidence";
  if (expectFail) return expectFailIssue(e, runnable); // _Expect: fail_: a red run is the proof, a pass is unexpected-pass
  if (e.exitCode != null && e.exitCode !== 0) return "failed-run";
  if (runnable) return e.command && e.exitCode === 0 ? null : "manual-note-on-runnable-verify";
  return e.exitCode === 0 || !!e.summary ? null : "no-evidence";
}
// WHICH command a run proves. The reported command was never compared with the task's _Verify:_ (nor a finish
// run's with its project check): `{command: "echo hello", exitCode: 0}` verified a task whose _Verify:_ is `npm test`. A run
// proves a task's runnable _Verify:_ only when it runs EVERY one of its commands (one of two proved both — `done
// --run` runs them all, joined with ` && `, and that is how a run of several is recorded), each compared as proofSteps()
// reads it, in the folder the _Verify:_ runs it in (proofCommands), and nothing else; the CLI's own run (`done
// --run` / `finish --run` — observed "cli": it ran the commands itself) always counts. Anything else ticks but stays
// unverified — reason `command-mismatch` (a finish run of another command reads `changed`).
// proofSteps(cmd): the command with its whitespace folded and a code span or quotes around the WHOLE command dropped, then
// `\` read as `/` and the quotes around a plain argument dropped — `node --test tests\x.test.js`, `node --test
// "tests/x.test.js"` and `node --test tests/x.test.js` are one command (a Windows report of the _Verify:_ read as another one,
// and an _Expect: fail_ task's red run then proved nothing) —, split at ` && ` outside quotes into STEPS: a `cd <dir>`
// (cmd.exe's `cd /d` too; the folder without its quotes), a `set … -o pipefail`, or a command with its leading NAME=value
// assignments apart and a trailing `2>&1` dropped (a `cd <dir>;` / `set -o pipefail;` at a step's start is a step of its own).
// a command substitution — a backtick span or `$(…)` — is never split, unquoted or stripped inside (flatCommand
// dropped every backtick first: ``cd `: && npm test` `` read as `cd :` and a `npm test`, though bash runs npm test inside the
// substitution and the run's exit code is cd's).
// Spellings that run the same command read as one:
//   - quotes: a quoted word whose content holds none of $ ` \ ! " ' means the same in single or double quotes (bash and
//     PowerShell): `node -e 'process.exit(0)'` is `node -e "process.exit(0)"` (unquotePlainArgs writes it double-quoted);
//   - spacing: `&&`, `||`, `;` and a pipe read the same however they are spaced (`npm run build&&npm test`) — proofOps;
//   - `./`: dropped from the start of a word that names a path below the folder (`./tests/x.test.js` is `tests/x.test.js`,
//     `./scripts/test.sh` runs the file `scripts/test.sh` runs) — never from a word with no other `/` (`./gradlew` runs the
//     folder's program, `gradlew` one on the PATH) nor from Go's `./...` pattern;
//   - npm: `npm run test`, `npm run-script test`, `npm t` and `npm tst` are `npm test` (npm's own aliases);
//   - folders: cmd.exe's `chdir`, `pushd` / `popd`, PowerShell's `Set-Location` / `sl` / `Push-Location` / `Pop-Location`
//     (with `-Path` / `-LiteralPath`) move like `cd` (proofCommands keeps the pushd stack).
const RE_PLAIN_ARG = /^[A-Za-z0-9_.\/\\:@%+,=-]+$/; // an argument that means the same quoted or not
const RE_QUOTE_SAFE = /^[^$`\\!"']*$/; // a quoted text that reads the same in single and double quotes
const RE_PROOF_CD = /^(cd|chdir|pushd|sl|set-location|push-location)\s+(?:\/d\s+|-(?:literal)?path\s+|-lp\s+)?("[^"]*"|'[^']*'|[^\s;&|"']+)\s*(?:;\s*|$)/i;
const RE_PROOF_POPD = /^(?:popd|pop-location)\s*(?:;\s*|$)/i;
const RE_NPM_TEST = /^npm (?:run(?:-script)? test|t|tst)(?= |$)/;
const RE_PROOF_PIPEFAIL = /^set\s+(?:-[A-Za-z]+\s+){0,4}-[A-Za-z]*o\s+pipefail\s*(?:;\s*|$)/;
const RE_PROOF_ENV = /^([A-Za-z_][A-Za-z0-9_]*)=("[^"]*"|'[^']*'|[^\s"'`;&|]*)\s+/;
const PROOF_MAX_STEPS = 200; // a run of more steps proves nothing (bounded matching)
const PROOF_MAX_KEYS = 12; // distinct _Verify:_ commands a run is matched against, at most
// A command substitution starts at s[i]: a backtick, or `$(`.
const proofSubstAt = (s, i) => s[i] === "`" || (s[i] === "$" && s[i + 1] === "(");
// Where the substitution starting at s[i] ends — a backtick span at its closing backtick, `$(` at its balanced `)` (quoted
// strings and backtick spans inside skipped) — the index after it; the end of s when it never closes. Linear.
function proofSubstEnd(s, i) {
  if (s[i] === "`") { const e = s.indexOf("`", i + 1); return e < 0 ? s.length : e + 1; }
  let depth = 0;
  for (let k = i + 1; k < s.length; k++) {
    const c = s[k];
    if (c === "'" || c === '"' || c === "`") { const e = s.indexOf(c, k + 1); if (e < 0) return s.length; k = e; continue; }
    if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return k + 1;
  }
  return s.length;
}
// `"x"` / `'x'` → x when x is a plain argument (RE_PLAIN_ARG), → `"x"` when x reads the same in either quotes (RE_QUOTE_SAFE) — a
// left-to-right scan (a quote inside another one is kept; a substitution is copied whole), linear. Run before
// `\` is read as `/` (a backslash inside the quotes is what tells the two quotes apart).
function unquotePlainArgs(s) {
  let out = "", i = 0;
  while (i < s.length) {
    const c = s[i];
    if (proofSubstAt(s, i)) { const e = proofSubstEnd(s, i); out += s.slice(i, e); i = e; continue; }
    if (c !== '"' && c !== "'") { out += c; i++; continue; }
    const j = s.indexOf(c, i + 1);
    if (j === -1) { out += s.slice(i); break; }
    const inner = s.slice(i + 1, j);
    out += RE_PLAIN_ARG.test(inner) ? inner : RE_QUOTE_SAFE.test(inner) ? '"' + inner + '"' : s.slice(i, j + 1);
    i = j + 1;
  }
  return out;
}
// the shell's operators in one spelling, outside quotes and substitutions: ` && `, ` || `, ` | ` and `; ` (a
// trailing `;` keeps no space), however the run spaced them; and a leading `./` dropped from a word that names a path below the
// folder (see RE_PLAIN_ARG's note). s: whitespace already folded to single spaces. Linear (a word is read at most twice).
function proofOps(s) {
  let out = "", q = "", space = false, afterOp = false;
  const emit = (t) => { if (space) out += " "; space = false; afterOp = false; out += t; };
  const op = (t, spaced) => { out += spaced ? " " + t + " " : t; space = !spaced; afterOp = true; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { out += c; if (c === q) q = ""; continue; }
    if (proofSubstAt(s, i)) { const e = proofSubstEnd(s, i); emit(s.slice(i, e)); i = e - 1; continue; }
    if (c === " ") { if (!afterOp) space = true; continue; }
    if (c === "&" && s[i + 1] === "&") { space = false; op("&&", true); i++; continue; }
    if (c === "|" && s[i + 1] === "|") { space = false; op("||", true); i++; continue; }
    if (c === "|" && s[i - 1] !== ">" && s[i + 1] !== "&") { space = false; op("|", true); continue; }
    if (c === ";") { space = false; op(";", false); continue; }
    if (c === "." && s[i + 1] === "/" && (i === 0 || /[ ;&|(]/.test(s[i - 1]))) {
      let e = i + 2;
      while (e < s.length && !/[ ;&|"'`()]/.test(s[e])) e++;
      const w = s.slice(i + 2, e);
      if (w.includes("/") && !w.includes("...")) { i++; continue; } // `./` dropped (the loop steps past the `/`)
    }
    if (c === '"' || c === "'") q = c;
    emit(c);
  }
  return out;
}
// s split at ` && ` outside quotes and substitutions (linear).
function splitAndSteps(s) {
  const parts = [];
  let q = "", from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q !== "'" && proofSubstAt(s, i)) { i = proofSubstEnd(s, i) - 1; continue; } // (inside double quotes too)
    if (q) { if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === " " && s.startsWith(" && ", i)) { parts.push(s.slice(from, i)); from = i + 4; i += 3; }
  }
  parts.push(s.slice(from));
  return parts.map((p) => p.trim());
}
const proofDir = (d) => { const u = /^(["'])([\s\S]*)\1$/.exec(d); return u ? u[2] : d; };
// The command without a markdown code span around the whole of it (`` `npm test` ``, ``` ``npm test`` ```) — linear (a regex
// with a back-reference to a run of backticks backtracks quadratically on a run of backticks).
function proofUnwrapCode(s) {
  let k = 0;
  while (k < s.length && s[k] === "`") k++;
  if (!k || s.length < 2 * k + 1) return s;
  for (let j = 1; j <= k; j++) if (s[s.length - j] !== "`") return s;
  const inner = s.slice(k, s.length - k);
  return inner.includes("`") ? s : inner.trim();
}
function proofSteps(cmd) {
  let s = proofUnwrapCode(String(cmd == null ? "" : cmd).replace(/\s+/g, " ").trim());
  const q = /^(["'])([\s\S]*)\1$/.exec(s);
  if (q && !q[2].includes(q[1])) s = q[2].trim(); // quotes around the WHOLE command
  s = proofOps(unquotePlainArgs(s).split(String.fromCharCode(92)).join("/")); // quotes read before `\` is `/`; operators
  const steps = [];
  for (let part of splitAndSteps(s)) {
    const env = [];
    for (let guard = 0; part && guard < 64; guard++) { // each step shortens part
      let m;
      if (!env.length && (m = RE_PROOF_CD.exec(part))) { steps.push({ t: "cd", dir: proofDir(m[2]), push: /^(?:pushd|push-location)$/i.test(m[1]) }); part = part.slice(m[0].length).trim(); continue; }
      if (!env.length && (m = RE_PROOF_POPD.exec(part))) { steps.push({ t: "popd" }); part = part.slice(m[0].length).trim(); continue; }
      if (!env.length && (m = RE_PROOF_PIPEFAIL.exec(part))) { steps.push({ t: "pf" }); part = part.slice(m[0].length).trim(); continue; }
      if ((m = RE_PROOF_ENV.exec(part))) { env.push([m[1], m[2]]); part = part.slice(m[0].length).trim(); continue; }
      break;
    }
    const body = part.replace(/\s+2>&1$/, "").trim().replace(RE_NPM_TEST, "npm test"); // npm's own aliases of `npm test`
    if (body) steps.push({ t: "cmd", env, body });
    else if (env.length) steps.push({ t: "cmd", env: [], body: env.map(([k, v]) => k + "=" + v).join(" ") }); // only assignments: a command of its own
  }
  return steps;
}
// the FOLDER each command runs in. `cd` folders were compared as text: `cd C:/…/proj/packages/web && npm test` and
// `cd ./packages/web && npm test` were no run of `cd packages/web && npm test` (the absolute form a regression), and a run's own
// cd was passed over wherever it went: `cd ../other-project && npm test` proved `npm test`, `cd .. && cd packages/web && npm
// test` proved `cd packages/web && npm test`. Now both sides are walked from the project root (`base` — proofBase; without one,
// from a start folder that no absolute path equals), each `cd` resolved in order (`..` and `.` folded; Git Bash's /c/… is C:/…
// under a Windows root; case folded where the file system folds it — a Windows root, else FOLD_CASE), and every command is
// compared in the folder it runs in — the project root for a _Verify:_ with no cd, so a run's own cd counts only when it ends
// at the project root (or, for a _Verify:_ with a cd, in that same folder). A folder the matcher can't know (a variable, `~`,
// `-`, a glob, a substitution) is an opaque token, equal only to the same token; one starting with `#` (bash reads the rest of
// the line as a comment: `cd # && npm test` never runs npm test) is no folder at all — nothing after it matches.
// A folder: { drive: null (relative to the start) | "" (POSIX root) | "C:" | "//" (UNC) | "?<token>" (opaque), segs: [names] }.
function parseProofDir(d, win) {
  let s = d;
  if (win) { const g = /^\/([A-Za-z])(?=\/|$)/.exec(s); if (g) s = g[1] + ":" + s.slice(2); } // Git Bash: /c/x → C:/x
  const m = /^([A-Za-z]):(?:\/|$)/.exec(s);
  if (m) return { drive: m[1].toUpperCase() + ":", parts: s.slice(2).split("/") };
  if (s.startsWith("//")) return { drive: "//", parts: s.slice(2).split("/") };
  if (s.startsWith("/")) return { drive: "", parts: s.slice(1).split("/") };
  return { drive: null, parts: s.split("/") };
}
// cur's segs are extended IN PLACE (a copy per `cd` was quadratic on a long chain) — callers pass a folder they own.
function joinProofDir(cur, parts) {
  const segs = cur.segs;
  for (const p of parts) {
    if (!p || p === ".") continue;
    if (p !== "..") { segs.push(p); continue; }
    if (segs.length && segs[segs.length - 1] !== "..") segs.pop();
    else if (cur.drive === null) segs.push(".."); // above the start (an absolute path stops at its root)
  }
  return { drive: cur.drive, segs };
}
const RE_PROOF_OPAQUE_DIR = /^[~$%-]|[`*?{}]|\$[({A-Za-z_]|%[^%\s]+%/; // a home, a variable, the previous folder, a glob, a substitution
function cdInto(cur, dir, win) {
  if (!cur || !dir || dir[0] === "#") return null; // `cd #`: bash's comment — the rest of the line never runs
  if (RE_PROOF_OPAQUE_DIR.test(dir)) return { drive: "?" + dir, segs: [] };
  if (/^[A-Za-z]:$/.test(dir)) return { drive: "?" + dir.toUpperCase(), segs: [] }; // cmd.exe `cd /d C:`: that drive's own current folder
  const p = parseProofDir(dir, win);
  return joinProofDir(p.drive === null ? cur : { drive: p.drive, segs: [] }, p.parts);
}
// The project root a run is walked from: an absolute path (a record's `root` stamp may be another machine's — never resolved
// here), else resolved on this machine → a folder, or null (none given).
function proofBase(root) {
  if (typeof root !== "string" || !root.trim()) return null;
  const BS = String.fromCharCode(92);
  let s = root.trim().split(BS).join("/");
  if (!/^(?:[A-Za-z]:\/|\/)/.test(s)) s = path.resolve(root).split(BS).join("/");
  const p = parseProofDir(s, false);
  return p.drive === null ? null : joinProofDir({ drive: p.drive, segs: [] }, p.parts);
}
// A folder as one comparable string: "./a/b" inside the base (or, with no base, relative to the start), else the absolute path.
function proofFolderKey(cur, base, fold) {
  if (!cur) return null;
  const f = fold ? (x) => x.toLowerCase() : (x) => x;
  const inside = cur.drive !== null && base && f(cur.drive) === f(base.drive) && base.segs.length <= cur.segs.length &&
    base.segs.every((s, i) => f(s) === f(cur.segs[i]));
  return f(inside ? "./" + cur.segs.slice(base.segs.length).join("/") : (cur.drive === null ? "./" : cur.drive + "/") + cur.segs.join("/"));
}
// steps (proofSteps) → the commands they run: [{ env, body, at: the folder key (null: no folder — nothing matches it), pf: a
// `set -o pipefail` ran before it }], walked from base.
function proofCommands(steps, base) {
  const win = !!base && (base.drive === "//" || /^[A-Z]:$/.test(base.drive));
  const fold = win || FOLD_CASE;
  let cur = base ? { drive: base.drive, segs: base.segs.slice() } : { drive: null, segs: [] };
  let pf = false, at; // the folder key, computed once per folder
  const out = [];
  const pushed = []; // pushd / Push-Location's stack (a copy of each folder left — cdInto extends a folder in place)
  for (const s of steps) {
    if (s.t === "cd" && s.push) pushed.push(cur && { drive: cur.drive, segs: cur.segs.slice() });
    if (s.t === "popd") { cur = pushed.length ? pushed.pop() : null; at = undefined; continue; } // an empty stack: popd fails
    if (s.t === "cd") { cur = cdInto(cur, s.dir, win); at = undefined; continue; }
    if (s.t === "pf") { pf = true; continue; }
    if (at === undefined) at = proofFolderKey(cur, base, fold);
    out.push({ env: s.env, body: s.body, at, pf });
  }
  return out;
}
// The run's command r is the _Verify:_'s command v: the same command in the same folder, with every assignment the _Verify:_
// makes (the run may add its own: `CI=1 npm test` runs `npm test`; `npm test` does not run `NODE_ENV=production npm test`) and
// the pipefail it sets (the run may set its own).
function proofCommandIs(r, v) {
  return r.at !== null && r.at === v.at && r.body === v.body && (!v.pf || r.pf) &&
    v.env.every(([k, val]) => r.env.some(([k2, val2]) => k2 === k && val2 === val));
}
// The run's commands cover EVERY _Verify:_ command (each one a whole key, matched in sequence, so a _Verify:_ that itself
// holds ` && ` stays one key; any order, a key may repeat) and nothing else (its own cd / pipefail steps are no commands: they
// only set the folder and the pipefail of the commands after them). A key with no command (a _Verify:_ that is only a `cd`)
// is matched by no run. Every way through is tried (a forward walk over (position, keys covered) — n × 2^k × k at most).
function commandsCoverVerify(run, keys) {
  if (!keys.length) return true;
  const n = run.length, size = 1 << keys.length, full = size - 1;
  if (!n || n > PROOF_MAX_STEPS || keys.length > PROOF_MAX_KEYS || keys.some((k) => !k.length || k.length > n)) return false;
  const at = []; // at[i]: the keys whose commands start at run command i
  for (let i = 0; i < n; i++) at.push(keys.map((v, k) => k).filter((k) => i + keys[k].length <= n && keys[k].every((c, j) => proofCommandIs(run[i + j], c))));
  const reach = new Uint8Array((n + 1) * size); // reach[i * size + mask]: run commands 0..i-1 read, covering the keys in mask
  reach[0] = 1;
  for (let i = 0; i < n; i++) {
    for (let mask = 0; mask < size; mask++) {
      if (!reach[i * size + mask]) continue;
      for (const k of at[i]) reach[(i + keys[k].length) * size + (mask | (1 << k))] = 1;
    }
  }
  return reach[n * size + full] === 1;
}
// a command no shell runs as written: a `&&`, `||`, `|` or `|&` with no command after it (`npm test &&`,
// `npm test |`) or none before it (`&& npm test`, `a; || b`), or right after another one (`a && && b`, `a | ; b`). proofSteps drops
// the empty step, so a REPORTED `npm test &&` read as a run of `npm test`: runProvesVerify now refuses it (it proves no _Verify:_).
// Quotes and substitutions are skipped whole (a quote left open hides the rest — cmd.exe runs `node -e "x`: no verdict on quoting
// here); a `;` alone (leading, trailing, doubled) is accepted — PowerShell and cmd.exe take it; `\&` / `\|` / `\;` are literal. Linear.
function proofIncomplete(cmd) {
  const s = String(cmd == null ? "" : cmd);
  let lead = true, pending = null, q = ""; // lead: no command read in this statement yet; pending: an operator waiting for one
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = ""; continue; }
    if (c === " " || c === "\t" || c === "\n" || c === "\r") continue;
    if (proofSubstAt(s, i)) { i = proofSubstEnd(s, i) - 1; lead = false; pending = null; continue; }
    if (c === String.fromCharCode(92) && /[&|;]/.test(s[i + 1] || "")) { i++; lead = false; pending = null; continue; }
    let op = null;
    if ((c === "&" && s[i + 1] === "&") || (c === "|" && s[i + 1] === "|")) op = c + c;
    else if (c === "|" && s[i + 1] === "&") op = "|&";
    else if (c === "|" && s[i - 1] !== ">") op = "|";
    if (op) { if (lead || pending) return true; pending = op; i += op.length - 1; continue; }
    if (c === ";") { if (pending) return true; lead = true; continue; }
    if (c === '"' || c === "'") q = c;
    lead = false;
    pending = null;
  }
  return pending !== null;
}
// Does run r prove `verify` — the task's runnable _Verify:_ values (every one of them), or [a project check's command]? root:
// the project folder both are walked from — the run's own `root` stamp first (runRootStamp: the folder it was recorded from,
// maybe on another machine or in a git worktree of the project), else the given one (the project's), else none (an absolute
// `cd` then never reads as the root).
// A command or _Verify:_ value longer than PROOF_MAX_CHARS is never matched (no real command is that long — runs are stored
// up to 4,000 characters): the matcher is linear, but on a slow machine 1 MB of hostile text still costs seconds.
const PROOF_MAX_CHARS = 64 * 1024;
function runProvesVerify(r, verify, root) {
  if (!isRecord(r) || typeof r.command !== "string") return false;
  if (r.observed === "cli") return true; // `done --run` / `finish --run` ran exactly those commands
  if (r.command.length > PROOF_MAX_CHARS || (verify || []).some((v) => typeof v === "string" && v.length > PROOF_MAX_CHARS)) return false;
  if (proofIncomplete(r.command)) return false; // `npm test &&` is no run of `npm test` (proofIncomplete)
  const base = proofBase(typeof r.root === "string" && r.root ? r.root : root);
  const keys = [];
  const known = new Set();
  for (const v of verify || []) {
    const st = proofSteps(v);
    if (!st.length) continue;
    if (st.length > PROOF_MAX_STEPS) return false; // no run of at most PROOF_MAX_STEPS steps holds it
    const cmds = proofCommands(st, base), key = JSON.stringify(cmds);
    if (!known.has(key)) { known.add(key); keys.push(cmds); }
  }
  const steps = proofSteps(r.command);
  return steps.length <= PROOF_MAX_STEPS && commandsCoverVerify(proofCommands(steps, base), keys);
}
// Evidence is keyed by task NUMBER and stamped with its task: `task` (the text) and `verify` (the task's
// runnable _Verify:_ command(s) when it was recorded). A stamped record counts only while that _Verify:_ is
// unchanged — an edited command's old run proves nothing, a plain title edit keeps it. A record made while
// the number was shared by several tasks (`shared`) must match the title too, for good: ticking the second
// "3." never borrows the first one's run, not even once the doctor's duplicate-tasks warn got them
// renumbered. An unstamped (v1.12) record counts while the number is unique.
const taskStamp = (block) => String(block.text || "").slice(0, 500);
const verifyStamp = (block) => taskMarkers(block).verify.join("\n").slice(0, 1000);
const isRecord = (v) => v != null && typeof v === "object" && !Array.isArray(v);
// evidence[n] is the latest record; `others` keeps the records of the other tasks that share(d) number n.
function evidenceRecords(slot) {
  return isRecord(slot) ? [slot, ...(Array.isArray(slot.others) ? slot.others.filter(isRecord) : [])] : [];
}
// the fallback (a record of this number stamped with another text: a title edit) never takes a record stamped with
// the text of ANOTHER block of the same tasks.md (taskPeerStamps — the blocks of the read `block` came from): that task was
// renumbered, and the record is its run. Inserting a task at the top and renumbering the list handed the old task 1's passing
// `npm test` to the new task 1 (same _Verify:_) — ticked with no evidence, it read verified. A pure title edit leaves no block
// with the old text, so it keeps its record. completeTask, storeEvidence, the untick and every verdict read through here.
function ownRecord(slot, block, dup) {
  if (!isRecord(slot)) return dup ? undefined : slot;
  const text = taskStamp(block), verify = verifyStamp(block);
  const fits = (r) => r.verify == null || r.verify === verify;
  const recs = evidenceRecords(slot);
  const exact = recs.find((r) => r.task === text && fits(r));
  if (exact || dup) return exact;
  const peers = taskPeerStamps(block);
  const moved = (r) => !!peers && typeof r.task === "string" && peers.has(r.task); // (r.task !== text here)
  return recs.find((r) => !r.shared && fits(r) && (r === slot || r.task != null) && !moved(r));
}
// doctor `evidence-moved`: records a renumbering left under a number that is no longer their task's — stamped with
// the text of a block of ANOTHER number and of no block of their own number (blocks: the active tasks). Neither task reads such
// a record any more (ownRecord), so the moved task needs a new run. → [{ from, to, text }] (one per record), by number.
function movedEvidence(blocks, evidence) {
  if (!isRecord(evidence)) return [];
  const byStamp = new Map(); // a task stamp → the numbers of the blocks carrying it
  for (const b of blocks || []) {
    const s = taskStamp(b);
    const l = byStamp.get(s);
    if (!l) byStamp.set(s, [b.number]);
    else if (!l.includes(b.number)) l.push(b.number);
  }
  const out = [];
  for (const key of Object.keys(evidence)) {
    if (!/^\d{1,15}$/.test(key)) continue;
    const n = parseInt(key, 10);
    for (const r of evidenceRecords(evidence[key])) {
      const nums = typeof r.task === "string" ? byStamp.get(r.task) : null;
      if (nums && !nums.includes(n)) out.push({ from: n, to: nums[0], text: r.task });
    }
  }
  return out.sort((a, b) => a.from - b.from || a.to - b.to);
}
function ownEvidence(evidence, block, dup) {
  return ownRecord(evidence[String(block.number)], block, dup);
}
function taskEvidenceIssue(evidence, block, dup, root) {
  const e = ownEvidence(evidence, block, dup);
  const verify = taskMarkers(block).verify;
  const xf = expectsFail(block);
  const reason = evidenceIssue(e, verify.length > 0, xf);
  // the run that proves a runnable _Verify:_ must BE a run of its commands (runProvesVerify) — `echo hello` with
  // exit 0 verified a task whose _Verify:_ is `npm test`. It ticks, but stays unverified: command-mismatch. An _Expect: fail_
  // task: its red proof (redProof — a red run of its _Verify:_, or, once a passing run of the _Verify:_ is the latest, the red
  // run it carries of any command recorded before the command rule: review 2's grandfathering, narrowed by review 3 to runs
  // without the cmdRule stamp). Its latest run a pass (of another command) with no such red proof
  // is still unexpected-pass — a red run of another command carried forward (recordEvidence) doesn't change that.
  // upgrade safety: a record whose latest run predates the rule (preRuleRun: no cmdRule stamp — recorded by a dev-spec
  // older than 1.22) keeps the verdict it had then: any command with exit 0 (an _Expect: fail_ task: any red run on record)
  // proves it. Judging it now turned tasks an earlier release verified (`npx jest x` for `_Verify: npm test -- x`, a Windows
  // path) unverified after a plugin update, and blocked /spec-finish; only runs recorded under the rule are held to it.
  if (reason === null && verify.length && !preRuleRun(e) && !(xf ? redProof(e, verify, e, root) : runProvesVerify(e, verify, root))) return xf && e.exitCode === 0 ? "unexpected-pass" : "command-mismatch";
  if (reason !== "no-evidence" || e !== undefined || !evidenceRecords(evidence[String(block.number)]).length) return reason;
  // The number HAS records, none of them this task's: another task shares the number (duplicate-number), or
  // they are for an earlier _Verify:_ command / a task that held the number before a renumbering.
  return dup ? "duplicate-number" : "stale-evidence";
}
// The evidence gate's verdict for one task → { reason, nothingToVerify }: `reason` a stable code, or null (verified). The
// ONE rule behind every public `verified` (spec_complete_task, spec_status, spec_impact's per-task `evidence`) and every
// unverified list (doctor, spec_finish, ROADMAP.md): a task with no runnable _Verify:_ is outside the run gate, so nothing
// recorded for THIS task (a duplicated number's record may be the other's) — or a record that proves nothing — is no
// worse than no record, and passes (`nothingToVerify`: nothing was run or attested, so no surface calls it a check); only
// its own failed run or stale record counts against it. (spec_complete_task used to answer verified:false with no reason
// for such a task while doctor, finish and the roadmap passed it.)
// mode: the project's evidenceMode — "observed" verifies a runnable _Verify:_ only when the run that proves it was
// observed by the harness or made by the CLI (observedProof), else reason `unobserved`; "reported" / absent: today's rule.
// the rule's `root` (evidenceRule: the project folder) is the folder a run's `cd`s are resolved from (runProvesVerify).
function taskVerification(evidence, block, dup, mode) {
  const rule = typeof mode === "string" ? { mode } : mode || {}; // evidenceRule(): { mode, since, root }
  if (taskMarkers(block).verify.length) {
    const reason = taskEvidenceIssue(evidence, block, dup, rule.root);
    if (reason || rule.mode !== "observed" || observedProof(ownEvidence(evidence, block, dup), expectsFail(block), rule.since, taskMarkers(block).verify, rule.root)) return { reason, nothingToVerify: false };
    return { reason: "unobserved", nothingToVerify: false };
  }
  const reason = ownEvidence(evidence, block, dup) == null ? "no-evidence" : taskEvidenceIssue(evidence, block, dup, rule.root);
  return reason === "no-evidence" ? { reason: null, nothingToVerify: true } : { reason, nothingToVerify: false };
}
// evidence[n] stays the LATEST RUN {command, exitCode, summary, at} (the v1.12 shape) plus `history`, its
// last EVIDENCE_HISTORY runs (oldest dropped) for pass-rate metrics, and the stamps. A note after a run is
// attached as `note` — it never overwrites (or clears) the run's result. A v1.12 bare {exitCode: 0} (no command)
// was a claim, not a run: a note after it becomes the record's summary (attaching it as `note` left it unreadable).
const EVIDENCE_HISTORY = 5;
const EVIDENCE_OTHERS = 5;
function recordEvidence(prev, ev, at, stamp, verify, root) {
  const p = isRecord(prev) ? prev : null;
  const pRun = p && p.exitCode != null;
  const stamped = (r) => { const o = { ...r, ...stamp }; if (!stamp.shared) delete o.shared; delete o.others; return o; };
  if (ev.exitCode == null) {
    const claim = pRun && p.exitCode === 0 && !p.command; // v1.12 bare exit 0: the note replaces it
    const rec = stamped(pRun && !claim ? { ...p, note: ev.summary, noteAt: at } : { ...ev, at });
    if (stamp.verify) return rec; // a note never clears a stale run of a runnable _Verify:_ (only a new run does)
    delete rec.stale; // no runnable _Verify:_: a new note IS the re-check after a spec change (or an undo)
    delete rec.staleBy;
    return rec;
  }
  let hist = p && Array.isArray(p.history) ? p.history.filter((h) => h && typeof h === "object") : [];
  if (!hist.length && pRun) hist = [runOf(p)]; // a v1.12 record: its run seeds the history
  // every run recorded from now on is stamped `cmdRule` (CMD_RULE) — it was recorded under the command rule (runProvesVerify),
  // so redProof never grandfathers it as a red proof of another command.
  const run = runOf({ ...ev, at, cmdRule: CMD_RULE });
  const rec = { ...run, history: hist.concat([run]).slice(-EVIDENCE_HISTORY) };
  // 1.41: the METRIC readings of `done --run`'s passing commands (completeTask's, never a caller's) — on the LATEST run only, never in
  // its history (20 names × 6 copies a record); a later run without them leaves none.
  if (Array.isArray(ev.metrics) && ev.metrics.length) rec.metrics = ev.metrics;
  // an _Expect: fail_ task's red run stays its proof (`red`) when a later run passes — its fix made the test green.
  // (verify — the task's _Verify:_ values: the red run of THAT command, never a red run of another one — unless
  // this run is a passing run of the _Verify:_ and the red run on record predates the command rule: redProof's grandfathering).
  // with none of the _Verify:_, such a pre-rule red run of another command is carried forward too (an exit 127 in
  // between dropped it, and the fix's passing run was then refused again); a red run recorded under the rule (cmdRule)
  // of another command is never carried — it can never prove anything.
  const keep = ev.keepRed === true ? redProof(p, verify, ev, root) || legacyRedRun(p) : null;
  if (keep) rec.red = keep;
  return stamped(rec);
}
// evidence[n] after a run/note for `block`: its own record, updated, becomes the latest; every OTHER task's
// record under that number is kept in `others` (newest first, bounded) — never discarded, so a renumbering
// can't hand one task's passing run to the other, nor lose the other's failed run.
// verifyRan (`done --run`): the verify stamp of the commands that RAN (read before the run), not of tasks.md now.
// root: the project folder (runProvesVerify's).
function storeEvidence(slot, block, dup, ev, at, verifyRan, root) {
  const own = ownRecord(slot, block, dup);
  const stamp = { task: taskStamp(block), verify: typeof verifyRan === "string" ? verifyRan : verifyStamp(block) };
  if (dup) stamp.shared = true;
  const rec = recordEvidence(own, ev, at, stamp, taskMarkers(block).verify, root);
  const others = evidenceRecords(slot).filter((r) => r !== own).map(({ others: _nested, ...r }) => r).slice(0, EVIDENCE_OTHERS);
  return others.length ? { ...rec, others } : rec;
}
function runOf(e) {
  const r = {};
  // expected: "fail" (_Expect: fail_), commit / dirty (the git state `done --run` saw); observed (true | false | "cli": the
  // harness — or the CLI itself — saw the run); absent on older records. cmdRule (recorded under the command
  // rule — never grandfathered by redProof) and root (the project folder its absolute `cd`s are read against — runRootStamp).
  // fast (1.36): the fast check at a code task's tick {check, status, runs, clean} — completeTask's, never a caller's (metrics).
  // review (1.45): the review rounds the ledger states at the tick {rounds} — completeTask's too (ledgerReview; spec_metrics' first pass).
  for (const k of ["command", "exitCode", "summary", "at", "expected", "commit", "dirty", "observed", "cmdRule", "root", "fast", "review"]) if (e[k] != null) r[k] = e[k];
  return r;
}
function stateEvidence(projectDir, slug) {
  const e = readState(projectDir, slug).evidence;
  return isRecord(e) ? e : {};
}
// Ticked tasks that are not verified: every task whose _Verify:_ holds a command, and any task with a
// recorded run (a failed run stays a failure until a passing one). One entry per task number.
function verificationStatus(projectDir, slug, dir) {
  // A removed track's tasks stay on disk but are inactive — not a verification gap (same view as status/finish).
  const blocks = taskBlocks(activeTasks(readIfExists(path.join(dir, "tasks.md")) || "", detectTracks(dir)) || "");
  const evidence = stateEvidence(projectDir, slug);
  const withVerify = blocks.filter((b) => taskMarkers(b).verify.length);
  const dups = new Set(duplicateTaskNumbers(blocks));
  const mode = evidenceRule(projectDir); // meta.evidence "observed" — an unobserved run verifies nothing
  const unverifiedDetail = [];
  for (const b of blocks) {
    if (!b.done || unverifiedDetail.some((d) => d.number === b.number)) continue;
    const { reason } = taskVerification(evidence, b, dups.has(b.number), mode); // the rule every `verified` shares
    // specChanged: the task's OWN record was marked stale by spec_impact --reopen (same code, a more precise label).
    if (reason) unverifiedDetail.push({ number: b.number, reason, ...(specChangedSince(evidence, b, dups.has(b.number), reason) ? { specChanged: true } : {}),
      ...(untickedSince(evidence, b, dups.has(b.number), reason) ? { unticked: true } : {}) }); // unticked since the record
  }
  return { withVerify: withVerify.length, evidence, unverified: unverifiedDetail.map((d) => d.number), unverifiedDetail };
}
// What `done --run` records of a run's output: the last 3 lines that report counts (`node --test` prints
// "ℹ pass 5" / "ℹ fail 0" before trailing noise, so a plain tail lost them) plus the last lines — deduped,
// in output order, capped at ~max chars (plain lines are dropped before count lines). A count line has a
// NUMBER next to the keyword ("5 passing", "tests: 3", "# fail 0"): failure details like "✖ failing tests:"
// also say "fail"/"test" and would otherwise push the real counts out. Whitespace before the number, so a
// stack frame's "test_runner/test:960:18" (file:line) is not "test: 960".
const RE_COUNT_KW = "(?:tests?|pass(?:ed|es|ing)?|fail(?:ed|s|ing|ures?)?|ok|errors?)";
const RE_COUNT_LINE = new RegExp(`(?<![\\p{L}\\p{N}_])(?:\\d+\\s*${RE_COUNT_KW}|${RE_COUNT_KW}:?\\s+\\d+)(?![\\p{L}_])`, "iu");
// terminal colour codes: PowerShell 7 (and Pester under it) colours its output even when it is captured
// ("\e[91m[-] T-01 …\e[0m", "\e[97mTests Passed: 0, \e[0m\e[91mFailed: 1"), and so do runners forced to (FORCE_COLOR). They
// are dropped before a run is summarized or read for could-not-run phrases: CSI sequences (ESC [ … final byte) and OSC ones
// (ESC ] … BEL / ESC \). Built from char codes — never a raw control character (or its escape through an editor) in source.
const ESC = String.fromCharCode(27), BEL = String.fromCharCode(7);
const RE_ANSI = new RegExp(ESC + "\\[[0-9;?]*[ -/]*[@-~]|" + ESC + "\\][^" + BEL + ESC + "]{0,2000}(?:" + BEL + "|" + ESC + "\\\\)?", "g");
const stripAnsi = (s) => (s.indexOf(ESC) === -1 ? s : s.replace(RE_ANSI, ""));
// a test file that doesn't parse: the caret line and the "SyntaxError:" line under it (CANT_RUN_OUTPUT's caret frame)
// are kept like the assertion line below, so the stored summary still reads could-not-run (completeTask and cantRunRecord re-read
// it); a caret line longer than a summary line keeps its caret (its padding dropped).
const RE_CARET_LINE = /^[ \t#]{0,400}\^{1,400}$/;
const RE_SYNTAX_ERROR_LINE = /^[ \t#]{0,8}SyntaxError: /;
function summarizeRunOutput(output, max = 500) {
  const lines = stripAnsi(String(output || "")).split(/\r?\n/).map((l) => { const t = l.trimEnd(); return t.length > 200 && /^[ \t#]*\^+$/.test(t) ? t.trim() : t.slice(0, 200); })
    .filter((l) => l.trim());
  const frameAt = lines.findIndex((l, i) => i > 0 && RE_SYNTAX_ERROR_LINE.test(l) && RE_CARET_LINE.test(lines[i - 1]));
  const frame = frameAt > 0 && !RE_ASSERTION_RAN.test(lines.join("\n")) ? [frameAt - 1, frameAt] : [];
  // (Pester's "a block / file failed before its tests" lines — RE_PESTER_NOT_RUN — are kept like count lines, so a
  // recorded summary still shows the test never ran)
  const counts = lines.map((l, i) => (RE_COUNT_LINE.test(l) || RE_PESTER_NOT_RUN.test(l) ? i : -1)).filter((i) => i >= 0).slice(-3);
  // a run whose output shows a test RAN keeps that sign in its summary: a mixed Pester run (one block's
  // BeforeAll failed — its NOT_RUN line kept above —, another block's test failed on an assertion) was summarized without the
  // "[-] Greeter.T-01 … 99ms" line, and the stored summary then read "never ran" (the red proof refused, recorded as a failed
  // run). The first line RE_ASSERTION_RAN reads (line by line) joins the kept lines whenever they don't show a run already.
  const shows = (idxs) => { const t = idxs.map((i) => lines[i]).join("\n"); return RE_ASSERTION_RAN.test(t) || pesterRan(t); };
  let keepAt = -1;
  const base = [...new Set([...counts, ...lines.map((_, i) => i).slice(-5)])];
  if (!shows(base)) keepAt = lines.findIndex((l) => RE_ASSERTION_RAN.test(l));
  const idx = [...new Set([...base, ...(keepAt >= 0 ? [keepAt] : []), ...frame])].sort((a, b) => a - b);
  const seen = new Set();
  const kept = (i) => i === keepAt || frame.includes(i);
  const picked = idx.reverse().filter((i) => (frame.includes(i) || !seen.has(lines[i])) && seen.add(lines[i])).reverse()
    .map((i) => ({ text: lines[i], count: counts.includes(i) || kept(i), keep: kept(i) }));
  const size = () => picked.reduce((s, p) => s + p.text.length + 1, -1);
  while (picked.length > 1 && size() > max) {
    const plain = picked.findIndex((p) => !p.count);
    const count = picked.findIndex((p) => !p.keep);
    picked.splice(plain !== -1 ? plain : count !== -1 ? count : 0, 1);
  }
  return picked.map((p) => p.text).join("\n").slice(0, max);
}
// POSIX-only shell syntax in a _Verify:_ command that cmd.exe — the default shell of `dev-spec done --run` on Windows —
// reads differently, often WITHOUT failing: cmd.exe has no single quotes (`node -e 'process.exit(1)'` evaluates a string
// literal and exits 0) and never expands `$VAR` / `${…}` / `$(…)`. Quote state is tracked the way cmd.exe does it (every
// `"` toggles), so an apostrophe inside double quotes, or a lone one (`it's`), is not a single-quoted string.
// → the stable codes found, in order: "single-quotes" | "variable" ([] = nothing POSIX-only).
// A failure cmd.exe itself reported — the command line never ran as written — the only case where `done --run`'s
// "--shell bash" hint helps (POSIX quoting / $VAR is refused before anything runs): an unknown command (exit 9009,
// "… is not recognized as an internal or external command"), a syntax error cmd.exe raised ("The syntax of the command is
// incorrect", "… was unexpected at this time"), a path it could not resolve ("The system cannot find the path specified").
// EN / PT / ES Windows wording. A check that ran and failed (`node tests/x.js` → exit 1) is none: it printed the hint on
// every failed run. cmd.exe writes these in the console's OEM code page (850 on a PT / ES Windows) and the CLI
// decodes a run's output as UTF-8, so each accented letter arrives as U+FFFD — every accented class takes it too: a PT
// Windows' "O sistema não conseguiu localizar o caminho especificado" never matched (an _Expect: fail_ task was ticked on it).
const RE_CMD_SHELL_FAILURE = new RegExp([
  "is not recognized as an internal or external command", "n[ãa\uFFFD]o [ée\uFFFD] reconhecido como (?:um )?comando interno", "no se reconoce como (?:un )?comando interno",
  "the syntax of the command is incorrect", "a sintaxe do comando est[áa\uFFFD] incorreta", "la sintaxis del comando no es correcta",
  "was unexpected at this time", "n[ãa\uFFFD]o era esperad[oa] (?:nesta altura|neste momento)", "era inesperad[oa] neste momento", "no se esperaba en este momento",
  "cannot find the path specified", "n[ãa\uFFFD]o (?:pode|consegue|conseguiu) (?:encontrar|localizar) o caminho especificado", "no puede (?:encontrar|hallar) la ruta especificada",
  "the filename, directory name, or volume label syntax is incorrect",
  // the same message on a PT-PT / PT-BR / ES Windows, read between its fixed ends (a bounded gap). Both word
  // orders Windows ships — "A sintaxe do nome …" and "O nome …, … ou a sintaxe da etiqueta …" (ES: "El nombre de archivo, el
  // nombre de directorio o la sintaxis de la etiqueta del volumen no son correctos", as Spanish Windows prints it) — and its
  // verb forms (está / é / estão / são, no es / no son), old PT-PT spelling (incorrecta) and OEM-decoded accents (U+FFFD).
  "(?:a sintaxe do nome d[eo] (?:ficheiro|arquivo)|o nome d[eo] (?:ficheiro|arquivo),)[^\\n]{0,160}?volume[^\\n]{0,24}?(?:est[áa�]|est[ãa�]o|[ée�]|s[ãa�]o) incorrec?t[oa]s?",
  "(?:la sintaxis del nombre del? archivo|el nombre del? archivo,)[^\\n]{0,160}?volumen no (?:es|son) correct[oa]s?",
].join("|"), "i");
function windowsShellFailure(output, code) {
  return code === 9009 || RE_CMD_SHELL_FAILURE.test(String(output == null ? "" : output).slice(0, 200000));
}
// the shell `dev-spec done --run` / `finish --run` runs a command with. requested: --shell / DEV_SPEC_SHELL
// ("" = the platform default: cmd.exe on Windows, /bin/sh elsewhere). On Windows a bare `bash` resolves to Git Bash — never
// to WSL's launcher (C:\Windows\System32\bash.exe, …\WindowsApps\bash.exe): PATH lists it first from PowerShell / cmd, and it
// runs the command inside a Linux distribution or fails ("execvpe(/bin/bash) failed", exit 1 for every command — a passing
// check recorded as failed, a bogus red run). Candidates, in order: git --exec-path's install (<git>/mingw64/libexec/git-core
// → <git>/bin/bash.exe, then usr/bin), %ProgramFiles% / %ProgramW6432% / %ProgramFiles(x86)% / %LOCALAPPDATA%\Programs \Git\bin,
// then the first bash.exe on PATH that is not WSL's (MSYS2, Cygwin). An EXPLICIT path is the user's choice and is used as
// given — WSL's launcher too (running the checks inside a Linux distribution on purpose), flagged `wsl: true`; a run WSL's
// relay fails is still could-not-run (couldNotRunOutput kind `wsl`: nothing recorded). 1.14 refused that path (`wsl-bash`).
// Pure: the CLI passes what it knows (opts.gitExecPath — git's own output —, opts.env, opts.exists, opts.platform); the engine
// never runs a command or git. → { shell: true | "<shell>", cmd: <cmd.exe runs it>, resolved?: true, wsl?: true } |
// { error: "no-git-bash" }
const RE_WSL_LAUNCHER_DIR = /[\\/](?:system32|syswow64|sysnative|windowsapps)[\\/][^\\/]*$/i;
function isWslLauncher(p) {
  const s = String(p == null ? "" : p).trim().replace(/^"|"$/g, "");
  return /^(?:bash|wsl)(?:\.exe)?$/i.test(path.win32.basename(s)) && RE_WSL_LAUNCHER_DIR.test(s);
}
// PowerShell as the run shell (`--shell pwsh` / `powershell`, a path to either, DEV_SPEC_SHELL=pwsh). Node's shell
// option would run `<shell> -c "<cmd>"` — pwsh 7 and Windows PowerShell 5.1 both accept it — but that loads the user's
// profile (slow; it may print, prompt or change the folder). The result carries `pwsh: true` and `args`: the CLI runs
// `<shell> -NoProfile -NonInteractive -Command <cmd>` itself — the command ONE argument, quoted by Node's Windows rules, which
// PowerShell reads back intact. The exit code is the script's (`exit 3` → 3; a last command that failed → 1; `exit
// $LASTEXITCODE` passes a native program's own code on).
const PWSH_RUN_ARGS = ["-NoProfile", "-NonInteractive", "-Command"];
const RE_PWSH_PROGRAM = /^(?:pwsh|powershell)(?:\.exe)?$/i;
const isPwshShell = (p) => RE_PWSH_PROGRAM.test(path.win32.basename(String(p == null ? "" : p).trim().replace(/^"|"$/g, "")));
const pwshShell = (shell) => ({ shell, cmd: false, pwsh: true, args: PWSH_RUN_ARGS.slice() });
// a POSIX shell runs the command (`posix: true`): the default /bin/sh off Windows, bash / sh / zsh / dash /
// ksh / fish… named or by path, Git Bash, WSL's bash. It expands `$…` outside single quotes BEFORE a pwsh program sees its
// script (posixPwshScript): `pwsh -Command "…; exit $LASTEXITCODE"` became a bare `exit` → 0 — a failing check recorded passed.
const isPosixShellName = (p) => POSIX_SHELLS.has(path.win32.basename(String(p == null ? "" : p).trim().replace(/^"|"$/g, "")).toLowerCase().replace(/\.exe$/, ""));
const withPosix = (res) => (res.shell === true || isPosixShellName(res.shell) ? { ...res, posix: true } : res);
function resolveRunShell(requested, opts = {}) {
  const platform = opts.platform || process.platform;
  const req = typeof requested === "string" ? requested.trim() : "";
  if (platform !== "win32") return req && isPwshShell(req) ? pwshShell(req.replace(/^"(.*)"$/, "$1")) : withPosix({ shell: req || true, cmd: false });
  if (!req) return { shell: true, cmd: true }; // Node's default there: %ComSpec% (cmd.exe)
  if (/^(?:.*[\\/])?cmd(?:\.exe)?$/i.test(req)) return { shell: req, cmd: true }; // --shell cmd / a ComSpec path: cmd.exe anyway
  // wsl.exe is no shell: Node runs `<shell> -c "<cmd>"` and wsl.exe rejects -c (exit 4294967295 — a bogus failed run, or a
  // fake red proof) — refused, a bare `wsl` too. Only WSL's bash.exe, named by its path, is used as given.
  if (/^(?:.*[\\/])?wsl(?:\.exe)?$/i.test(req.replace(/^"|"$/g, ""))) return { error: "wsl-exe", path: req };
  if (/[\\/]/.test(req)) {
    const shell = req.replace(/^"(.*)"$/, "$1"); // a quoted path: the quotes are no part of it (spawn would miss the file)
    if (isPwshShell(shell)) return pwshShell(shell);
    return withPosix(isWslLauncher(shell) ? { shell, cmd: false, wsl: true } : { shell, cmd: false });
  }
  if (isPwshShell(req)) return pwshShell(req); // pwsh / powershell(.exe): found on PATH
  if (!/^bash(?:\.exe)?$/i.test(req)) return withPosix({ shell: req, cmd: false }); // sh, zsh…: as given
  const env = opts.env || process.env;
  const envOf = (k) => { const hit = Object.keys(env).find((x) => x.toLowerCase() === k.toLowerCase()); return hit ? String(env[hit] || "") : ""; };
  const exists = opts.exists || ((p) => { try { return fs.statSync(p).isFile(); } catch { return false; } });
  const W = path.win32;
  const cands = [];
  const git = typeof opts.gitExecPath === "string" ? opts.gitExecPath.trim() : "";
  if (/^[A-Za-z]:[\\/]/.test(git)) { const top = W.resolve(git, "..", "..", ".."); cands.push(W.join(top, "bin", "bash.exe"), W.join(top, "usr", "bin", "bash.exe")); }
  for (const k of ["ProgramFiles", "ProgramW6432", "ProgramFiles(x86)"]) if (envOf(k)) cands.push(W.join(envOf(k), "Git", "bin", "bash.exe"));
  if (envOf("LOCALAPPDATA")) cands.push(W.join(envOf("LOCALAPPDATA"), "Programs", "Git", "bin", "bash.exe"));
  for (const d of envOf("PATH").split(";").slice(0, 200)) { const dir = d.trim().replace(/^"|"$/g, ""); if (dir) cands.push(W.join(dir, "bash.exe")); }
  for (const c of cands) if (!isWslLauncher(c) && exists(c)) return { shell: c, cmd: false, resolved: true, posix: true };
  return { error: "no-git-bash" };
}
// a PowerShell program's own script is PowerShell, not POSIX: `$` inside a double-quoted word of it is never flagged
// (`pwsh -NoProfile -Command "Invoke-Pester ./tests -CI; exit $LASTEXITCODE"` was refused as "variable"). cmd.exe hands such a
// word to the program intact — it expands no `$`, and `;` / `&` inside quotes are no separators to it. The script is every
// word after -Command / -c (any abbreviation, `-` or `/`), -CommandWithArgs / -cwa or -EncodedCommand of pwsh / powershell
// (.exe, any path) in PROGRAM position (the first word of a command: cmd.exe's `&` `|` `(` `)` and line breaks outside quotes
// start another), and Windows PowerShell's first positional argument (powershell.exe's default parameter is -Command; its
// value options — -ExecutionPolicy Bypass… — skipped). Still flagged: a single-quoted string outside double quotes
// (`pwsh -c 'Invoke-Pester'`: cmd.exe splits it and PowerShell evaluates a string literal — exit 0), a `$` outside double
// quotes, and the arguments after -File or pwsh's positional script path: PowerShell passes them to the script as literal
// strings, so a `$` there was written for the CALLING shell (which, under cmd.exe, expands nothing) — --shell pwsh runs them.
const PWSH_VALUE_OPTS = ["executionpolicy", "windowstyle", "version", "inputformat", "outputformat", "configurationname", "configurationfile",
  "psconsolefile", "workingdirectory", "settingsfile", "custompipename"];
const PWSH_VALUE_ALIASES = new Set(["ep", "ex", "if", "of", "wd", "v", "w", "o", "inp", "out"]);
const RE_PWSH_COMMAND_OPT = /^c(?:o(?:m(?:m(?:a(?:n(?:d)?)?)?)?)?)?$|^c(?:ommandwithargs|wa)$/; // what shellScript() reads as -Command, + -CommandWithArgs
function pwshOption(word) { // → "script" (the rest is the script) | "file" | "value" (takes the next word) | null (a switch)
  const o = word.slice(1).toLowerCase();
  if (!o) return null;
  if (RE_PWSH_COMMAND_OPT.test(o) || o === "ec" || "encodedcommand".startsWith(o)) return "script";
  if ("file".startsWith(o)) return "file";
  return PWSH_VALUE_ALIASES.has(o) || (o.length >= 3 && PWSH_VALUE_OPTS.some((n) => n.startsWith(o))) ? "value" : null;
}
// Which words of ONE command are a PowerShell program's script — fed word by word by both lexers below (cmd.exe's and a POSIX
// shell's): starts(c) at a word's first character says whether that word belongs to the script; ends(word, inScript) at its
// end (its text, quotes dropped) moves the state: the program (the first word — a POSIX `VAR=value` prefix and a wrapper with
// its options skipped: wrapperStep), then pwsh's options (pwshOption) up to -Command & co; reset() at a new command.
function pwshTracker() {
  let n = 0, ps = null, script = false, skipValue = false, wrap = {};
  return {
    starts: (c) => script || (!!ps && ps.win && n > 0 && !skipValue && c !== "-" && c !== "/"), // powershell.exe's positional command
    ends(word, inScript) {
      if (n === 0) {
        if (wrapperStep(wrap, word)) return; // not the program yet
        const prog = word.replace(/^@/, "").split(/[\\/]/).pop();
        n++;
        ps = RE_PWSH_PROGRAM.test(prog) ? { win: /^powershell/i.test(prog) } : null;
        return;
      }
      n++;
      if (!ps || script) return;
      if (inScript) script = true;
      else if (skipValue) skipValue = false;
      else if (/^[-/]/.test(word)) {
        const k = pwshOption(word);
        if (k === "script") script = true;
        else if (k === "file") ps = null; // the script's arguments: literal strings
        else if (k === "value") skipValue = true;
      } else ps = null; // pwsh's positional argument is -File's script path
    },
    reset() { n = 0; ps = null; script = false; skipValue = false; wrap = {}; },
  };
}
// a word before the program: a `VAR=value` assignment, a wrapper that runs the rest of the line (env, exec,
// command, nohup, time, busybox, wsl, sudo, doas, nice, ionice, timeout, setsid, stdbuf — the approval guard's list minus its
// launchers), a wrapper's option (its value too: `sudo -u root`, `nice -n 10`, `timeout -s KILL`) or positional (`timeout 60`).
// st: the caller's state object ({} per command). → true when the word is no program. shellScript and pwshTracker share it.
const WRAPPER_OPTION_VALUES = new Map(Object.entries({
  env: ["-u", "-C", "--unset", "--chdir"], wsl: ["-d", "-u", "--distribution", "--user", "--cd"], exec: ["-a"],
  sudo: ["-u", "-g", "-p", "-C", "-D", "-r", "-t", "-U", "-T", "-R", "-h", "--user", "--group", "--prompt", "--close-from", "--chdir", "--role", "--type",
    "--other-user", "--command-timeout", "--chroot", "--host"],
  doas: ["-u", "-C"], nice: ["-n", "--adjustment"], ionice: ["-c", "-n", "-p", "--class", "--classdata", "--pid"],
  timeout: ["-k", "-s", "--kill-after", "--signal"], stdbuf: ["-i", "-o", "-e", "--input", "--output", "--error"], time: ["-f", "-o", "--format", "--output"],
}));
const WRAPPER_POSITIONALS = new Map([["timeout", 1]]);
function wrapperStep(st, word) {
  const w = String(word);
  if (st.value) { st.value = false; return true; }
  if (st.wrapper && w.startsWith("-") && w !== "-") {
    const eq = w.indexOf("=");
    if (eq < 0 && (WRAPPER_OPTION_VALUES.get(st.wrapper) || []).includes(w)) st.value = true;
    return true;
  }
  if (st.wrapper && st.positional > 0) { st.positional--; return true; }
  if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) return true;
  const base = w.replace(/^@/, "").replace(/["']/g, "").split(/[\\/]/).pop().toLowerCase().replace(/\.exe$/, "");
  if (SHELL_WRAPPERS.has(base)) { st.wrapper = base; st.positional = WRAPPER_POSITIONALS.get(base) || 0; return true; }
  return false;
}
function posixShellSyntax(cmd) {
  const s = String(cmd == null ? "" : cmd);
  const found = new Set();
  let dq = false, sq = false;
  // The command being read — only to find a PowerShell program's script (pwshTracker).
  const t = pwshTracker();
  let word = "", inWord = false, wordScript = false;
  const endWord = () => { if (!inWord) return; inWord = false; t.ends(word, wordScript); };
  const endCommand = () => { endWord(); t.reset(); };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!dq && !sq) {
      if (c === " " || c === "\t") { endWord(); continue; }
      if (c === "&" || c === "|" || c === "(" || c === ")" || c === "\n" || c === "\r") { endCommand(); continue; }
    }
    if (!inWord) { inWord = true; word = ""; wordScript = t.starts(c); }
    if (c === '"' && !sq) dq = !dq;
    else if (c === "'" && !dq) { sq = !sq; if (!sq) found.add("single-quotes"); }
    else if (c === "^" && !dq && !sq && i + 1 < s.length) { word += s[++i]; } // cmd.exe's escape: the next character is literal
    else {
      if (c === "$" && !sq && /[A-Za-z_{(]/.test(s[i + 1] || "") && !(dq && wordScript)) found.add("variable");
      word += c;
    }
  }
  endCommand();
  return ["single-quotes", "variable"].filter((k) => found.has(k));
}
// the mirror for a POSIX shell (resolveRunShell's `posix`: /bin/sh off Windows, bash, Git Bash…): it expands
// `$…` and backticks OUTSIDE single quotes — inside double quotes too — before a pwsh / powershell program gets its script, so
// `pwsh -NoProfile -Command "npm test; exit $LASTEXITCODE"` ran `npm test; exit ` (exit 0: a failing check recorded as passed)
// and `$_` / `$x` vanished. → the stable codes found in such a script ("variable" | "backtick"; [] = nothing): refused before
// anything runs. A POSIX shell reads the single-quoted script as written (`pwsh -Command 'Invoke-Pester -CI; exit
// $LASTEXITCODE'`), and --shell pwsh takes the bare script. A `\$` / `\`` escape is literal; words outside the script
// (`pwsh -File build.ps1 "$HOME"`) are the calling shell's own. The lexer: `;` `&` `|` `(` `)` and line breaks outside quotes
// end a command, single quotes are literal, a backslash escapes the next character (inside double quotes only $ ` " \ and a
// line break).
// a redirection outside quotes (`> "$OUT"`, `2>&1`, `< in`) and its target are the outer shell's, never the
// script's; a `#` starting a word outside quotes comments out the rest of the line; a POSIX shell's own `-c` script (`bash -c
// "pwsh -c \"$x\""` — the value lexShell / shellScript read) is analysed in turn, up to 3 levels.
const POSIX_DQ_ESCAPES = new Set(["$", "`", '"', String.fromCharCode(92), "\n"]);
function posixPwshScript(cmd) {
  return ["variable", "backtick"].filter((k) => posixPwshScan(String(cmd == null ? "" : cmd), 0).has(k));
}
function posixPwshScan(s, depth) {
  const found = new Set();
  const BS = String.fromCharCode(92);
  let dq = false, sq = false;
  const t = pwshTracker();
  let word = "", inWord = false, wordScript = false, redirect = false, target = false;
  const endWord = () => {
    if (!inWord) return;
    inWord = false;
    if (target) { target = false; return; } // a redirection's target: the outer shell's word
    t.ends(word, wordScript);
  };
  const endCommand = () => { endWord(); t.reset(); redirect = false; target = false; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (sq) { if (c === "'") sq = false; else word += c; continue; } // single quotes: every character literal
    if (!dq) {
      if (c === " " || c === "\t") { endWord(); continue; }
      if (c === ">" || c === "<" || (c === "&" && s[i + 1] === ">")) { // a redirection: its operator (>> 2>&1 >| << &>) and then its target word
        if (inWord && /^\d{1,9}$/.test(word)) inWord = false; // `2>…`: the file-descriptor number is the operator's, no word
        endWord();
        while (i + 1 < s.length && /[<>&|]/.test(s[i + 1])) i++;
        redirect = true;
        continue;
      }
      if (c === ";" || c === "&" || c === "|" || c === "(" || c === ")" || c === "\n" || c === "\r") { endCommand(); continue; }
      if (c === "#" && !inWord) { while (i + 1 < s.length && s[i + 1] !== "\n" && s[i + 1] !== "\r") i++; continue; } // a comment
    }
    if (!inWord) { inWord = true; word = ""; target = redirect; redirect = false; wordScript = !target && t.starts(c); }
    if (c === BS && i + 1 < s.length && (!dq || POSIX_DQ_ESCAPES.has(s[i + 1]))) { word += s[++i]; continue; } // escaped: literal
    if (c === "'" && !dq) { sq = true; continue; }
    if (c === '"') { dq = !dq; continue; }
    if (wordScript && c === "$" && /[A-Za-z0-9_{(?$!#@*-]/.test(s[i + 1] || "")) found.add("variable");
    if (wordScript && c === "`") found.add("backtick");
    word += c;
  }
  endCommand();
  if (depth < 3 && /(?:^|[\\/\s;&|(])(?:sh|bash|zsh|dash|ksh|mksh|ash|fish)(?:\.exe)?\s/i.test(s)) {
    // a POSIX shell's -c script, as that shell reads it: every simple command of the line (lexShell's words)
    let words = [];
    const check = () => { const sc = words.length ? shellScript(words) : null; words = []; if (sc && sc.kind === "posix") posixPwshScan(sc.script, depth + 1).forEach((k) => found.add(k)); };
    for (const tok of lexShell(s)) { if (tok.t === "w") words.push(tok); else check(); }
    check();
  }
  return found;
}
// A _Verify:_ command that PIPES into another one (`npm test | tee log`, `pytest | grep passed`): a pipeline's exit code is
// its LAST command's, so a failing check exits 0 and would be recorded as a passing run. → true for an unquoted single `|`
// (`|&` too); never `||` (or), a `|` inside '…' / "…", an escaped one (`\|`, cmd.exe's `^|`), the `>|` redirection, or one
// inside $(…) / `…` (a substitution's status is not the command's).
// what used to be false negatives:
// - pipefail counts only when a `set -o pipefail` (`set -eo pipefail`, `set -euo pipefail`, `set -e -o pipefail` …) RUNS
//   BEFORE the pipe, or the shell is started with `-o pipefail`. The bare word anywhere (`set +o pipefail; …`, `tee
//   pipefail.log`, a trailing `# pipefail later`) switched the check off.
// - a pipeline inside the SCRIPT handed to a shell is still a pipeline: `bash -c "npm test | tee log"`, `sh -c 'pytest |
//   tee out'`, `pwsh -Command "…|…"`, `cmd /c "…|…"` (analysed recursively, with that shell's own pipefail).
// - `"C:\Program Files\" | more`: inside "…", `\"` after a Windows path (a literal backslash before it, or a bare drive /
//   %VAR% / . / ..) is that path's last backslash plus the CLOSING quote (cmd.exe has no backslash escapes) — read as an
//   escaped quote it swallowed the pipe into a string that never closed.
function verifyPipeMasked(cmd) {
  return pipeMaskedIn(String(cmd == null ? "" : cmd), false, "posix", 0);
}
const POSIX_SHELLS = new Set(["sh", "bash", "zsh", "dash", "ksh", "mksh", "ash", "fish"]);
const PWSH_SHELLS = new Set(["pwsh", "powershell"]);
const SHELL_WRAPPERS = new Set(["env", "command", "exec", "nohup", "time", "busybox", "wsl", "sudo", "doas", "nice", "ionice", "timeout", "setsid", "stdbuf"]);
// Split a command line into words and operators the way a shell reads it — enough to find pipes, `set` and shell scripts.
// A word keeps its unquoted value `v` and its spelling as written (`raw`, quotes and escapes included — programName reads it).
function lexShell(s) {
  const toks = [];
  let w = null, raw = "";
  const put = (ch, r) => { if (w === null) { w = ""; raw = ""; } w += ch; raw += r == null ? ch : r; };
  const end = () => { if (w !== null) toks.push({ t: "w", v: w, raw }); w = null; };
  const op = (v) => { end(); toks.push({ t: "op", v }); };
  // $(…) — balanced parentheses, quotes inside honoured; returns the index after its ")" (or the end).
  const skipSubst = (i) => {
    let depth = 0;
    for (let k = i; k < s.length; k++) {
      const c = s[k];
      if (c === "\\") { k++; continue; }
      if (c === "'") { const e = s.indexOf("'", k + 1); k = e < 0 ? s.length : e; continue; }
      if (c === '"') { let e = k + 1; while (e < s.length && s[e] !== '"') e += s[e] === "\\" ? 2 : 1; k = e; continue; }
      if (c === "(") depth++;
      else if (c === ")" && --depth === 0) return k + 1;
    }
    return s.length;
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === " " || c === "\t") { end(); continue; }
    if (c === "\n" || c === "\r") { op("\n"); continue; }
    if (c === "\\" || c === "^") { put(i + 1 < s.length ? s[i + 1] : c, s.slice(i, i + 2)); i++; continue; } // POSIX \x · cmd.exe ^x
    if (c === "'") { const e = s.indexOf("'", i + 1); const stop = e < 0 ? s.length : e; put(s.slice(i + 1, stop), s.slice(i, stop + 1)); i = stop; continue; }
    if (c === '"') {
      let k = i + 1, val = "", literalBs = false;
      for (; k < s.length && s[k] !== '"'; k++) {
        if (s[k] === "\\" && k + 1 < s.length) {
          const n = s[k + 1];
          // a Windows path's last "\" + the closing quote. The prefix test is bounded (C:, %VAR%, . and .. are short): re-testing
          // the whole value at every \" made one long _Verify:_ quadratic.
          if (n === '"' && (literalBs || (val.length <= 260 && /^(?:[A-Za-z]:|%[^%\s]+%|\.{1,2})$/.test(val)))) { val += "\\"; k++; break; }
          if (n === '"' || n === "\\" || n === "$" || n === "`") { val += n; k++; continue; }
          literalBs = true; val += "\\"; continue;
        }
        if (s[k] === "$" && s[k + 1] === "(") { const e = skipSubst(k + 1); val += s.slice(k, e); k = e - 1; continue; }
        val += s[k];
      }
      put(val, s.slice(i, Math.min(k + 1, s.length)));
      i = k;
      continue;
    }
    if (c === "`") { const e = s.indexOf("`", i + 1); const stop = e < 0 ? s.length : e; put(s.slice(i, stop + 1)); i = stop; continue; }
    if (c === "$" && s[i + 1] === "(") { const e = skipSubst(i + 1); put(s.slice(i, e)); i = e - 1; continue; }
    if (c === "|") {
      if (s[i - 1] === ">") { put(c); continue; } // `>|` — a redirection, not a pipe
      if (s[i + 1] === "|") { op("||"); i++; continue; }
      if (s[i + 1] === "&") i++; // `|&` pipes stderr too
      op("|");
      continue;
    }
    if (c === "&") {
      if (s[i - 1] === ">" || s[i - 1] === "<" || s[i + 1] === ">") { put(c); continue; } // 2>&1 · >&2 · &>file
      if (s[i + 1] === "&") { op("&&"); i++; continue; }
      op("&");
      continue;
    }
    if (c === ";" || c === "(" || c === ")") { op(c); continue; }
    put(c);
  }
  end();
  return toks;
}
// The program a command's words run, as a lower-case basename without .exe (quotes and the path dropped — read from the raw
// spelling: an unquoted `C:\Windows\System32\cmd.exe` has no backslashes left in its POSIX value).
const programName = (tok) => (tok ? tok.raw : "").replace(/["']/g, "").split(/[\\/]/).pop().toLowerCase().replace(/\.exe$/, "");
// `set -o pipefail` → true, `set +o pipefail` → false, anything else → null.
function setPipefail(words) {
  if (!words.length || words[0].v !== "set") return null;
  let res = null;
  for (let k = 1; k < words.length - 1; k++) {
    const w = words[k].v;
    if (words[k + 1].v !== "pipefail") continue;
    if (/^-[A-Za-z]*o$/.test(w)) res = true;
    else if (/^\+[A-Za-z]*o$/.test(w)) res = false;
  }
  return res;
}
// A shell started with a script (`bash -c "<script>"`, `pwsh -Command <script>`, `cmd /c <script>`) → { script, kind,
// pipefail } (a POSIX shell's own `-o pipefail`), else null.
function shellScript(words) {
  let i = 0;
  const wrap = {}; // skip `VAR=value`, a wrapper (env, exec, sudo, timeout 60…) and its options (wrapperStep)
  for (; i < words.length; i++) if (!wrapperStep(wrap, SHELL_WRAPPERS.has(programName(words[i])) ? programName(words[i]) : words[i].v)) break;
  if (i >= words.length) return null;
  const prog = programName(words[i]);
  const rest = words.slice(i + 1).map((t) => t.v);
  if (POSIX_SHELLS.has(prog)) {
    let pipefail = false, c = false;
    for (let k = 0; k < rest.length; k++) {
      const a = rest[k];
      if (a === "--") return c && k + 1 < rest.length ? { script: rest[k + 1], kind: "posix", pipefail } : null;
      if (!/^[-+]/.test(a) || a === "-" || a === "+") return c ? { script: a, kind: "posix", pipefail } : null;
      if (/^[-+][A-Za-z]*[oO]$/.test(a)) { // -o / +o / -eo … take the next word (an option name)
        if (/o$/.test(a) && rest[k + 1] === "pipefail") pipefail = a[0] === "-";
        if (/^-[A-Za-z]*c/.test(a)) c = true;
        k++;
        continue;
      }
      if ((/^-[A-Za-z]*$/.test(a) && a.includes("c")) || a === "--command") c = true; // /^-[A-Za-z]*c[A-Za-z]*$/ (quadratic) — fish spells it --command too
    }
    return null;
  }
  if (PWSH_SHELLS.has(prog)) {
    const k = rest.findIndex((a) => /^[-/]c(?:o(?:m(?:m(?:a(?:n(?:d)?)?)?)?)?)?$/i.test(a));
    return k >= 0 && k + 1 < rest.length ? { script: rest.slice(k + 1).join(" "), kind: "pwsh", pipefail: false } : null;
  }
  if (prog === "cmd") {
    const k = rest.findIndex((a) => /^\/[ck]$/i.test(a));
    return k >= 0 && k + 1 < rest.length ? { script: rest.slice(k + 1).join(" "), kind: "cmd", pipefail: false } : null;
  }
  return null;
}
function pipeMaskedIn(s, pipefailAtStart, kind, depth) {
  if (depth > 4) return false; // a script inside a script inside a script… — enough
  let pf = pipefailAtStart;
  const scopes = []; // ( … ) subshells: pipefail set inside one ends with it
  let words = [];
  // Runs at the end of every simple command: `set` changes pipefail (POSIX shells only), a shell script is analysed on its own.
  const finish = () => {
    if (!words.length) return false;
    const set = kind === "posix" ? setPipefail(words) : null;
    if (set !== null) pf = set;
    const sc = shellScript(words);
    words = [];
    return !!sc && pipeMaskedIn(sc.script, sc.pipefail, sc.kind, depth + 1);
  };
  for (const t of lexShell(s)) {
    if (t.t === "w") { words.push(t); continue; }
    if (finish()) return true;
    if (t.v === "|" && !pf) return true;
    if (t.v === "(") scopes.push(pf);
    else if (t.v === ")" && scopes.length) pf = scopes.pop();
  }
  return finish();
}
// The runnable _Verify:_ commands of a block that pipe (verifyPipeMasked) — brief, doctor and `done --run` name them.
function verifyPipes(block) {
  return taskMarkers(block).verify.filter(verifyPipeMasked);
}
// a command holding a control character (an ESC / OSC sequence, a lone CR, a backspace… — every C0 but tab,
// DEL, every C1): a terminal shows something else than what runs — a cloned tasks.md could print `$ npm test` while `done --run`
// ran another command. `done --run` / `finish --run` refuse such a _Verify:_ / project check (nothing runs), spec_init refuses
// such a check (validCheckCmd), doctor fails `verify-control`. Built from char codes (never a raw control character in the source).
const RE_CMD_CONTROL = new RegExp("[" + String.fromCharCode(0) + "-" + String.fromCharCode(8) + String.fromCharCode(10) + "-" +
  String.fromCharCode(31) + String.fromCharCode(0x7f) + "-" + String.fromCharCode(0x9f) + "]");
const RE_CMD_CONTROL_ALL = new RegExp(RE_CMD_CONTROL.source, "g");
const commandHasControl = (c) => RE_CMD_CONTROL.test(String(c));
// The command with its control characters shown as \u escapes — how a message names it (never the raw bytes).
const controlVisible = (c) => String(c).replace(RE_CMD_CONTROL_ALL, (ch) => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"));
// The _Verify:_ commands of a block holding one.
function verifyControls(block) {
  return taskMarkers(block).verify.filter(commandHasControl);
}

// ---------------------------------------------------------------------------
// evidence: red → green (_Expect: fail_), the project's check commands (roadmap.json meta.checks) with a recorded
// full-suite run at finish, and git-linked evidence. The engine never runs a command nor git: `dev-spec done --run` /
// `finish --run` execute, `dev-spec log` feeds `git log` text to taskCommits() — an agent can pass the same text.
// ---------------------------------------------------------------------------

// _Expect: fail_ — an English-stable task marker, its value kept whole like _Verify:_: the task's run must FAIL (a test
// written before its fix). Only `fail` (any case, backticks dropped) sets it; any other value leaves a must-pass task.
function expectsFail(block) {
  return !!block && taskMarkers(block).expect.some((v) => /^fail$/i.test(stripEnds(v, isBacktickUnit).trim()));
}
// the _Expect:_ values of a task that are no `fail` (the only value the marker knows): `_Expect: failure_`, `red`,
// PT `falha` left a must-pass task, silently — its red run was refused as a plain failed run. → [values] (backticks dropped):
// doctor expect-value names them, and completeTask's failed-run refusal too (unknownExpect, stable).
function unknownExpectValues(block) {
  return !block ? [] : taskMarkers(block).expect.map((v) => stripEnds(v, isBacktickUnit).trim()).filter((v) => v && !/^fail$/i.test(v));
}
// Exit codes of a shell that could not run the command at all — never a red test: 126 (not executable), 127 (command not
// found, POSIX shells), 9009 (cmd.exe: "… is not recognized as an internal or external command").
const CANT_RUN_EXIT = new Set([126, 127, 9009]);
// the OUTPUT of a run that never exercised the check, whatever its exit code: the shell or its
// launcher could not start it (`wsl`: WSL's bash.exe relay with no Linux distribution / no /bin/bash; `spawn`: a spawn error
// Node reported), or the test runner found nothing to run (`test`: a missing test file, module or script, no test collected).
// Such a run is no red test — the brief says so: "not a missing file or import" — so on an _Expect: fail_ task it is
// refused (`done --run` records nothing, spec_complete_task refuses a run whose summary shows it). Conservative: literal
// phrases of the runners' own messages, every pattern linear (bounded classes, no nested quantifier), over ≤ 200 000 chars.
const CANT_RUN_OUTPUT = [
  ["wsl", /<\d>WSL \(\d+[^)\n]{0,40}\) ERROR:[^\n]{0,200}/, "wsl relay"], // "<3>WSL (10 - Relay) ERROR: CreateProcessCommon:818: execvpe(/bin/bash) failed…"
  ["wsl", /execvpe\([^)\n]{0,300}\) failed[^\n]{0,120}/, "wsl execvpe"],
  ["wsl", /Windows Subsystem for Linux (?:has no installed distributions|is not installed|must be updated)[^\n]{0,120}/i, "wsl not installed"],
  ["spawn", /\bspawn(?:Sync)? [^\n]{1,300} (?:ENOENT|EACCES|ENOEXEC)\b/, "node spawn"], // Node: the shell itself could not be started
  ["test", /^[ \t]*Could not find '[^'\n]{1,400}'/m, "node --test missing file"], // node --test <missing file>
  ["test", /\bCannot find module '[^'\n]{1,400}'/, "node missing module"], // node / jest / ts: a module the test loads doesn't exist
  ["test", /\bERR_MODULE_NOT_FOUND\b/, "node ESM missing module"],
  ["test", /can't open file '[^'\n]{1,400}': \[Errno 2\]/, "python missing file"], // python <missing file>
  ["test", /\bModuleNotFoundError: No module named\b[^\n]{0,200}/, "python missing import"],
  ["test", /\bERROR: file or directory not found: [^\n]{0,300}/, "pytest missing path"], // pytest <missing path>
  ["test", /\bno tests ran in \d/, "pytest nothing collected"], // pytest: nothing collected (exit 5)
  ["test", /\bNo tests found, exiting with code \d/, "jest no tests"], // jest
  ["test", /\bNo test files found\b[^\n]{0,200}/i, "vitest / mocha no test files"], // vitest / mocha
  // Playwright Test (exit 1 in each): a file, a folder or a `-g` name that matches nothing; a browser that is not installed
  // (its own, or the Chrome / Edge of `channel`); the app its config starts that never came up, or whose port is taken; the app
  // not running at all. The last one prints the test's code around the line, `expect(` in it (RE_GOTO_REFUSED, below).
  ["test", /^[ \t]*Error: No tests found\.(?=\s|$)/m, "Playwright no tests"],
  ["test", /\bbrowserType\.launch: (?:Executable doesn't exist at|[^\n']{1,40} distribution '[^'\n]{1,60}' is not found at)[^\n]{0,200}/, "Playwright no browser"],
  ["test", /^[ \t]*Error: [^\n]{1,300}\bconfig\.webServer\b[^\n]{0,80}/m, "Playwright web server"],
  ["test", /\bpage\.goto: (?:net::ERR_CONNECTION_REFUSED|NS_ERROR_CONNECTION_REFUSED|Could(?: not|n't) connect to)\b[^\n]{0,200}/, "Playwright app not running"],
  ["test", /\bMissing script: [^\n]{0,120}/, "npm missing script"], // npm run / npm test without that script
  ["test", /\bNo rule to make target [^\n]{0,200}/, "make missing target"], // make <missing target>
  ["test", /\bnpm (?:ERR!|error) (?:code )?ENOENT\b/, "npm no package.json"], // npm with no package.json
  // PowerShell — the command is unknown (Invoke-Pester without Pester installed, a typo): pwsh 7 "…is not recognized
  // as a name of a cmdlet", Windows PowerShell 5.1 "…as the name of a cmdlet" (its console wraps long lines, so blanks between
  // the words), pwsh's pt-BR / es wording ("não é reconhecido como um nome de um cmdlet", "no se reconoce como nombre de un
  // cmdlet"); a module that isn't installed; the execution policy refusing a script (and an unsigned one); a script path
  // pwsh / powershell can't find; Pester 5+ finding no test file. A test that RAN and failed on such an error — the function
  // under test doesn't exist yet: "[-] Get-Greeting.T-01 … 12ms" then "The term 'Get-Greeting' is not recognized" — stays
  // red (RE_ASSERTION_RAN / pesterRan below). Every blank run between words is followed by a literal (`de\s+
  // (?:um\s+)?\s*cmdlet` — two blank runs meeting — took 58 s on 200,000 blanks). An accented class takes U+FFFD too
  // (Windows PowerShell 5.1 writes in the OEM code page, decoded as UTF-8 — see RE_CMD_SHELL_FAILURE).
  ["test", /(?:['"][^'"\r\n]{1,200}['"]\s+)?(?:is\s+not\s+recognized\s+as\s+(?:a|the)\s+name\s+of\s+a|n[ãa\uFFFD]o\s+[ée\uFFFD]\s+reconhecido\s+como\s+(?:um\s+)?nome\s+de(?:\s+um)?|no\s+se\s+reconoce\s+como\s+(?:el\s+)?nombre\s+de(?:\s+un)?)\s+cmdlet\b/i, "pwsh unknown command"],
  ["test", /\bThe\s+specified\s+module\s+['"][^'"\r\n]{1,300}['"]\s+was\s+not\s+loaded\b|\bO\s+m[óo\uFFFD]dulo\s+especificado\s+['"][^'"\r\n]{1,300}['"]\s+n[ãa\uFFFD]o\s+foi\s+carregado\b|\bNo\s+se\s+carg[óo\uFFFD]\s+el\s+m[óo\uFFFD]dulo\s+especificado\s+['"][^'"\r\n]{1,300}['"]/i, "pwsh module not loaded"],
  ["test", /\bcannot\s+be\s+loaded\s+because\s+running\s+scripts\s+is\s+disabled\s+on\s+this\s+system\b|\bporque\s+a\s+execu[çc\uFFFD][ãa\uFFFD]o\s+de\s+scripts\s+(?:est[áa\uFFFD]|foi)\s+(?:desabilitad|desativad)[ao]\s+neste\s+sistema\b|\bporque\s+la\s+ejecuci[óo\uFFFD]n\s+de\s+scripts\s+est[áa\uFFFD]\s+deshabilitada\s+en\s+este\s+sistema\b|\bis\s+not\s+digitally\s+signed\.\s+You\s+cannot\s+run\s+this\s+script\b/i, "pwsh execution policy"],
  ["test", /\bThe\s+argument\s+['"][^'"\r\n]{1,400}['"]\s+(?:is\s+not\s+recognized\s+as\s+(?:the|a)\s+name\s+of\s+a\s+script\s+file|to\s+the\s+-File\s+parameter\s+does\s+not\s+exist)\b/i, "pwsh -File path"],
  ["test", /\bNo test files were found and no scriptblocks were provided\b/, "Pester no test files"], // Pester 5 / 6: no *.Tests.ps1 under the path
  // a runner that is not there, or a project that is none (each was recorded as an _Expect: fail_ task's red proof):
  // `python -m <runner>` without it ("<python>: No module named pytest" — a test's own import is ModuleNotFoundError above), PHP's
  // missing script (vendor/bin/phpunit before composer install), npm / npx's unknown package (E404) or bin, dash's script it can't
  // open (`sh <missing>.sh`, exit 2), go without a module, cargo without a manifest, dotnet without a project, ruby's missing
  // library, maven without a POM. Literal phrases, each quantifier bounded.
  ["test", /\bpython[0-9.]{0,8}(?:\.exe)?: No module named [^\n]{1,200}/i, "python -m missing module"],
  ["test", /\bCould not open input file: [^\n]{1,300}/, "php missing script"],
  ["test", /\bnpm (?:ERR!|error) (?:code )?E404\b/, "npm E404"],
  ["test", /\bcould not determine executable to run\b/, "npx no executable"],
  ["test", /\b(?:sh|dash): \d{1,9}: (?:cannot|Can't) open [^\n]{1,300}/, "dash cannot open"],
  ["test", /\bgo: cannot find main module\b[^\n]{0,200}/, "go no main module"],
  ["test", /\bgo\.mod file not found in current directory or any parent directory\b/, "go no go.mod"],
  ["test", /\bcould not find `Cargo\.toml` in [^\n]{0,300}/, "cargo no Cargo.toml"],
  ["test", /\berror MSB100[39]: [^\n]{0,200}/, "dotnet no project"],
  ["test", /\bcannot load such file -- [^\n]{1,300}/, "ruby cannot load"],
  ["test", /\bthere is no POM in this directory\b[^\n]{0,200}/, "maven no POM"],
  // a test file that doesn't parse: the compiler's caret frame, then "SyntaxError:" (node — CJS and ESM —, python), as
  // node --test shows it under either reporter (each line "# "-prefixed in TAP). A SyntaxError a test RAN into (JSON.parse in the
  // code under test) has no caret frame — still red. pytest says a test file failed to import / parse as a collection error.
  ["test", /^[ \t#]{0,400}\^{1,400}[ \t]{0,40}\r?\n(?:[ \t#]{0,8}\r?\n)?[ \t#]{0,8}SyntaxError: [^\r\n]{0,200}/m, "syntax error (caret frame)"],
  ["test", /\bInterrupted: \d{1,9} errors? during collection\b/, "pytest collection error"],
];
// → null | { kind: "wsl" | "spawn" | "test", text: "<the matched text, ≤ 160 chars>" }. NUL bytes are dropped first (the WSL
// launcher writes UTF-16).
// Output that shows tests RAN and an assertion failed ("not ok 1", AssertionError, pytest's "E   assert", jest's
// "Expected:" / expect(…)): a genuine red run, even when its message quotes a runner phrase ("expected: Cannot find module
// 'foo-plugin'") — the `test` kind never applies to it.
// Pester's shapes too: a failed TEST line "[-] Get-Greeting.T-01 greets by name 12ms (9ms|3ms)" (Pester 3–6; never
// a block's "[-] Error occurred in Describe block …" / "[-] Discovery in … failed" / "[-] <file> failed with:"), "Expected
// 'Hello, Ana', but got 'Hello'." / "Expected strings to be the same, but they were different." / Pester 3's "Expected string
// length 10 but was 5.", and "But was:" (Pester, NUnit). Every quantifier next to another one is bounded.
// node --test's FILE-level `not ok 1 - tests/x.test.js` (the subtest named after a .js / .mjs / .cjs / .ts / .mts /
// .cts / .jsx / .tsx file: it failed outside any test — a missing import, a syntax error) is no assertion that ran: under the TAP
// reporter (Node 18–22's default when piped) such a broken file was the red proof, under the spec reporter could-not-run. A test
// whose own name ends in such a file name reads the same (a known limit).
const RE_ASSERTION_RAN = /^[ \t]*not ok \d{1,9}(?!\d)(?! - [^\r\n]{0,500}\.[cm]?[jt]sx?[ \t]*$)|\bAssertionError\b|^[ \t]*E[ \t]{2,}assert\b|\bexpect\(|^[ \t]*(?:Expected|Received|But was):|^[ \t]*\[-\] (?!Error occurred in |Discovery in )[^\r\n]{1,500}? \d{1,9}(?:\.\d{1,6})?m?s(?: \([^\r\n)]{0,40}\))?[ \t]{0,40}$|\bExpected [^\r\n]{1,400}?,? but (?:got|was|they were|no exception)\b/m;
// Pester's summary ("Tests Passed: 0, Failed: 1" — Pester 4–6; Pester 3: "Passed: 0 Failed: 1") counts a test whose block never
// ran as failed too — a BeforeAll that failed on a module that isn't there, a test file that doesn't parse. RE_PESTER_NOT_RUN
// is how Pester says so: "Container failed: N" (Pester 5+, a file's top-level BeforeAll or its discovery), "BeforeAll \
// AfterAll failed: N" and "[-] Describe <name> failed" / "[-] Context <name> failed" (Pester 5+, a block's BeforeAll —
// no "Container failed" there), "[-] Discovery in … failed" (a file that doesn't parse), Pester 3 / 4's "[-]
// Error occurred in Describe block" / "… in test script '…'". Then the count proves no assertion — and without any sign a
// test ran (RE_ASSERTION_RAN's "[-] <test> 12ms"…), such a line alone shows the run never exercised the test (couldNotRunOutput).
const RE_PESTER_FAILED = /^[ \t]*(?:Tests Passed: \d{1,9}, |Passed: \d{1,9} )Failed: [1-9]/m;
const RE_PESTER_NOT_RUN = /^[ \t]*(?:Container failed: [1-9]|BeforeAll \\ AfterAll failed: [1-9]|\[-\] (?:Error occurred in |Discovery in )[^\r\n]{0,300}|\[-\] (?:Describe|Context) [^\r\n]{1,500}? failed[ \t]{0,40}$)/m;
// Playwright prints the lines around the one that failed: `    > 4 |   await page.goto("/");`, and `expect(` two lines below it is code nobody
// ran. Where the app refused the connection those lines are left out before asking whether an assertion ran; another test's own failed
// assertion ("Error: expect(locator).toHaveValue(expected) failed") stands outside them, and the run stays red.
const RE_GOTO_REFUSED = CANT_RUN_OUTPUT.find((row) => row[2] === "Playwright app not running")[1];
const RE_CODE_FRAME = /^[ \t]{0,40}(?:>[ \t]{0,8})?\d{1,6} \|[^\r\n]*/gm;
const pesterRan = (s) => RE_PESTER_FAILED.test(s) && !RE_PESTER_NOT_RUN.test(s);
function couldNotRunOutput(output) {
  const s = stripAnsi(String(output == null ? "" : output).slice(0, 200000).replace(/\u0000/g, ""));
  if (!s.trim()) return null;
  const ran = RE_ASSERTION_RAN.test(RE_GOTO_REFUSED.test(s) ? s.replace(RE_CODE_FRAME, "") : s) || pesterRan(s);
  const one = (m) => m[0].trim().replace(/\s+/g, " ").slice(0, 160);
  for (const [kind, re] of CANT_RUN_OUTPUT) {
    if (kind === "test" && ran) continue;
    const m = s.match(re);
    if (m) return { kind, text: one(m) };
  }
  const nr = ran ? null : s.match(RE_PESTER_NOT_RUN); // a Pester block / file that failed before its tests, and no test that ran
  return nr ? { kind: "test", text: one(nr) } : null;
}
// a PASS that ran no test: a glob, a path or a filter that matched nothing proves nothing (node --test exits 0
// with "tests 0"). The runners' own words: node --test "ℹ tests 0" / "# tests 0", go "[no tests to run]" / "[no test files]", cargo
// "running 0 tests", mocha "0 passing", jest "No tests found", pytest "no tests ran" / "collected 0 items", vitest "No test files
// found", unittest "Ran 0 tests", Pester "Tests Passed: 0, Failed: 0", RSpec "0 examples, 0 failures", PHPUnit "No tests
// executed!", dotnet "No test is available", Maven "Tests run: 0, Failures: 0". Never when the output shows a test ran
// (RE_TESTS_RAN: a non-zero count, a passing test line, a go package that ran — "[no test files]" for one package next to a
// package that ran is a run) or an assertion did. `done --run` refuses such a pass, nothing recorded; spec_complete_task too when
// the summary shows it (couldNotRun "no-tests", stable). Literal phrases, every quantifier bounded, linear on 200 KB.
const VACUOUS_OUTPUT = [
  ["node --test", /^[ \t]*(?:ℹ|#)[ \t]{1,4}tests 0[ \t]*$/m],
  ["go test", /^[^\r\n]{0,300}\[no (?:tests to run|test files)\][ \t]*$/m],
  ["cargo test", /^[ \t]*running 0 tests[ \t]*$/m],
  ["mocha", /^[ \t]*0 passing\b[^\r\n]{0,40}/m],
  ["jest", /\bNo tests found\b[^\r\n]{0,120}/],
  ["pytest", /\bno tests ran\b[^\r\n]{0,60}|\bcollected 0 items\b/],
  ["vitest", /\bNo test files found\b[^\r\n]{0,120}/],
  ["unittest", /^Ran 0 tests in [^\r\n]{0,40}/m],
  ["Pester", /^[ \t]*(?:Tests Passed: 0, Failed: 0\b|Passed: 0 Failed: 0\b)[^\r\n]{0,80}/m],
  ["RSpec", /^[ \t]*0 examples, 0 failures\b/m],
  ["PHPUnit", /\bNo tests executed!/],
  ["dotnet test", /\bNo test is available in [^\r\n]{0,200}|\bNo test matches the given testcase filter\b[^\r\n]{0,120}/],
  ["Maven", /\bTests run: 0, Failures: 0\b[^\r\n]{0,60}/],
];
const RE_TESTS_RAN = /^[ \t]*(?:ℹ|#)[ \t]{1,4}(?:tests|pass|fail) [1-9]|^[ \t]*[1-9]\d{0,8} (?:passing|failing)\b|^[ \t]*running [1-9]\d{0,8} tests?\b|\bcollected [1-9]\d{0,8} items?\b|\b[1-9]\d{0,8} passed\b|\bTests run: [1-9]|\b(?:Tests )?Passed:[ \t]{1,8}[1-9]|^Ran [1-9]\d{0,8} tests? in |^[ \t]*[1-9]\d{0,8} examples?, |^(?:=== RUN|--- (?:PASS|FAIL)):? |^ok[ \t]+\S{1,300}[ \t]+(?:\(cached\)|\d{1,9}(?:\.\d{1,9})?m?s)(?![^\r\n]{0,200}\[no tests to run\])|^[ \t]*ok \d{1,9}\b|^[ \t]*✔ /m;
function vacuousRun(output) {
  const s = stripAnsi(String(output == null ? "" : output).slice(0, 200000).split(String.fromCharCode(0)).join(""));
  if (!s.trim() || RE_TESTS_RAN.test(s) || RE_ASSERTION_RAN.test(s)) return null;
  for (const [runner, re] of VACUOUS_OUTPUT) {
    const m = s.match(re);
    if (m) return { runner, text: m[0].trim().replace(/\s+/g, " ").slice(0, 160) };
  }
  return null;
}
// PowerShell's OWN parse error: the -Command script never ran (Windows PowerShell 5.1 has no `&&` / `||`: "The
// token '&&' is not a valid statement separator in this version.", its "+ CategoryInfo : ParserError:" and
// FullyQualifiedErrorId; pwsh 7's "ParserError:" block — "Unexpected token ')' in expression or statement.", "Missing closing
// '}' in …"). The pwsh counterpart of windowsShellFailure: the CLI asks it only when PowerShell runs the line (--shell pwsh /
// powershell, or a pwsh / powershell program in it — runsPwsh) and an _Expect: fail_ run failed; never when a test RAN (a
// Pester test that asserts on a parser message stays red). → null | { text }
const RE_PWSH_PARSE_FAILURE = /^[ \t]*(?:\+[ \t]{0,20}CategoryInfo[ \t]{0,40}:[ \t]{0,8})?ParserError:|\bis not a valid statement separator\b|\bFullyQualifiedErrorId[ \t]{0,40}:[ \t]{0,8}(?:InvalidEndOfLine|UnexpectedToken|MissingEndCurlyBrace|MissingEndParenthesisIn[A-Za-z]{0,40}|MissingEndSquareBracket|TerminatorExpectedAtEndOfString|ExpectedExpression|ExpectedValueExpression|MissingExpressionAfter[A-Za-z]{0,40})\b|\bUnexpected token '[^'\r\n]{1,80}' in expression or statement\b|\bMissing closing '[^'\r\n]{1,4}' in\b/m;
function pwshParseFailure(output) {
  const s = stripAnsi(String(output == null ? "" : output).slice(0, 200000).replace(/\u0000/g, ""));
  if (!s.trim() || RE_ASSERTION_RAN.test(s) || pesterRan(s)) return null;
  const m = s.match(RE_PWSH_PARSE_FAILURE);
  if (!m) return null;
  // the line the parser named (5.1: "The token '&&' is not a valid…"), else the match itself
  const sep = s.match(/[^\r\n]{0,120}\bis not a valid statement separator\b[^\r\n]{0,40}|\bUnexpected token '[^'\r\n]{1,80}' in expression or statement\b|\bMissing closing '[^'\r\n]{1,4}' in [^\r\n]{0,60}/);
  return { text: (sep ? sep[0] : m[0]).trim().replace(/\s+/g, " ").slice(0, 160) };
}
// Does the command line run a PowerShell program (pwsh / powershell, any path) in program position? (lexShell's words; a
// `VAR=value` prefix or a wrapper with its options skipped — wrapperStep: env, exec, sudo -u root, timeout 60 …)
function runsPwsh(cmd) {
  let first = true, wrap = {};
  for (const t of lexShell(String(cmd == null ? "" : cmd))) {
    if (t.t === "op") { first = true; wrap = {}; continue; }
    if (!first) continue;
    if (wrapperStep(wrap, SHELL_WRAPPERS.has(programName(t)) ? programName(t) : t.v)) continue;
    if (PWSH_SHELLS.has(programName(t))) return true;
    first = false;
  }
  return false;
}
// A recorded run that could not run at all: a could-not-run exit code, or a non-zero one whose output (summary) shows it.
function cantRunRecord(r) {
  if (!isRecord(r) || typeof r.command !== "string" || r.command.trim() === "" || !Number.isInteger(r.exitCode)) return false;
  return CANT_RUN_EXIT.has(r.exitCode) || (r.exitCode !== 0 && !!couldNotRunOutput(r.summary));
}
// the exit code of a run that CRASHED: a POSIX shell reports a child killed by SIGILL / SIGABRT / SIGBUS / SIGFPE /
// SIGSEGV as 128 + the signal (132 · 134 · 135 · 136 · 139), Windows as an NTSTATUS — access violation, stack buffer overrun,
// stack overflow, illegal instruction, integer divide by zero, a breakpoint — read as an unsigned or a signed 32-bit number.
// A crash is a failed run (a re-check that crashes leaves the task unverified) but never a red test — it didn't fail for the
// right reason: an _Expect: fail_ task's red proof refuses it (a segfault used to count as the test written first).
const CRASH_EXIT = new Set([132, 134, 135, 136, 139,
  ...[0xC0000005, 0xC0000409, 0xC00000FD, 0xC000001D, 0xC0000094, 0x80000003].flatMap((c) => [c, c - 0x100000000])]);
function crashExit(code) { return Number.isInteger(code) && CRASH_EXIT.has(code); }
// A run that proves a red test: a command that ran and exited non-zero (not a could-not-run code or output, not a crash).
function isRedRun(r) {
  return isRecord(r) && typeof r.command === "string" && r.command.trim() !== "" && Number.isInteger(r.exitCode) && r.exitCode !== 0 && !cantRunRecord(r) &&
    !crashExit(r.exitCode);
}
// The red proof a record holds: its latest run, or `red` — the red run kept when a later run passed (recordEvidence). A
// stale record (spec_impact --reopen: the spec it proved changed) proves nothing any more. One an UNDO made stale (staleBy
// "undo") keeps its red run: unticking changed neither the spec nor the test, and once the fix is in that red
// run can't be made again — the task was stuck on unexpected-pass for good. The record itself still reads stale-evidence
// (evidenceIssue checks `stale` first), so a re-tick needs a new run: a pass is then the fix going green (expectFailRun's
// passAfterRed), and the red run is carried into the new record as `red`. Callers pass the task's OWN record (ownEvidence /
// ownRecord), which an edited _Verify:_ no longer matches — its red run proves nothing for the new command.
// the task's runnable _Verify:_ values — given, a red run of ANOTHER command proves nothing (runProvesVerify).
// pass (grandfathering, as observedProof's R2): a passing run of the _Verify:_ itself (runProvesVerify — the CLI's
// "cli" stamp too) — the record's own latest run, or the run being recorded; given, a red run on record of another command that
// was recorded BEFORE the command rule existed counts (only one without the `cmdRule` stamp recordEvidence puts on
// every run since — `npm test -- tests/other.test.js` or `false` with exit 1, then the passing run of the _Verify:_, verified a
// task with no red run of its own test). A pre-rule red run reported in another form than the _Verify:_ (`tests\x.test.js`,
// `--test-reporter=tap`) left the task stuck once the fix was in — its passing `done --run` was refused as unexpected-pass,
// and the only way out was reverting the fix.
// root: the project folder the runs' `cd`s are resolved from (runProvesVerify).
function redProof(e, verify, pass, root) {
  if (!isRecord(e) || (e.stale === true && e.staleBy !== "undo")) return null;
  const red = (r) => isRedRun(r) && (!verify || runProvesVerify(r, verify, root));
  if (red(e)) return runOf(e);
  if (red(e.red)) return runOf(e.red);
  if (!verify || !isRecord(pass) || pass.exitCode !== 0 || !runProvesVerify(pass, verify, root)) return null;
  return legacyRedRun(e);
}
// the version of the command rule a run was recorded under (recordEvidence stamps `cmdRule` on every run); a run
// without it predates the rule (redProof's grandfathering, recordEvidence's carry-forward). Never taken from a caller
// (normalizeEvidence copies no such field).
const CMD_RULE = 1;
// a run recorded BEFORE the command rule (no cmdRule stamp): its verdict is the pre-1.22 one, any command proves it
// (taskEvidenceIssue, observedProof, suiteStatus — upgrade safety). Only the runs recordEvidence / recordFinishChecks stamp are
// judged by runProvesVerify.
const preRuleRun = (r) => isRecord(r) && r.cmdRule == null;
// The red run of ANY command a record holds (its latest run, else the red run it carries) that was recorded BEFORE the command
// rule (no cmdRule) — what redProof grandfathers once the _Verify:_ itself passes. A stale record (not an undo's) holds none.
function legacyRedRun(e) {
  if (!isRecord(e) || (e.stale === true && e.staleBy !== "undo")) return null;
  const legacy = (r) => isRedRun(r) && r.cmdRule == null;
  return legacy(e) ? runOf(e) : legacy(e.red) ? runOf(e.red) : null;
}
// evidenceIssue() for an _Expect: fail_ task: verified by a red run {command, exitCode ≠ 0} (or the red run kept after the
// fix made it pass); a passing run with no red run before it is `unexpected-pass` (the test doesn't fail: it tests nothing
// yet); a could-not-run exit is a failed run; a note never proves a runnable _Verify:_; without one a note attests.
function expectFailIssue(e, runnable) {
  // A could-not-run latest run is a failed re-check even while the red run it carries forward stays on record (so the
  // pass after the fix is still accepted as the green one).
  // a could-not-run OUTPUT too (a missing test file…). And a CRASH (crashExit — exit 139, an
  // access violation): a re-run that segfaulted fell through to the red run carried forward and the task stayed verified.
  const cantRun = cantRunRecord(e) || (typeof e.command === "string" && e.command.trim() !== "" && crashExit(e.exitCode));
  if (!cantRun && redProof(e)) return null; // (taskEvidenceIssue then asks whether that red run is one of the _Verify:_ commands)
  if (e.command && e.exitCode === 0) return "unexpected-pass";
  if (e.command && e.exitCode != null) return "failed-run";
  if (runnable) return "manual-note-on-runnable-verify";
  return e.exitCode === 0 || !!e.summary ? null : "no-evidence";
}
// completeTask's reading of one run on an _Expect: fail_ task (prev = the task's own record before it): `refused` — a pass
// with no red run of this _Verify:_ on record, or a command that could not run; `red` — this run is the red proof;
// `passAfterRed` — a pass once the red run is on record (the fix made the test green: the red run stays the proof).
// the task's _Verify:_ values — a red run of ANOTHER command still ticks (it is no could-not-run run) but
// is no red proof (`red` false: the red run already on record is carried forward), and only a red run of the _Verify:_ itself
// makes a later pass "the fix going green" — or a red run of any command recorded before the command rule (
// no cmdRule stamp), when this pass is a run of the _Verify:_ itself (redProof's grandfathering).
function expectFailRun(ev, prev, verify, root) {
  const run = !!ev && ev.exitCode != null && !!ev.command;
  const before = redProof(prev, verify, ev, root);
  const red = run && isRedRun(ev);
  const pass = run && ev.exitCode === 0;
  return { refused: run && (pass ? !before : !red), red: red && (!verify || runProvesVerify(ev, verify, root)), passAfterRed: pass && before ? before : null };
}
function expectFailRefusal(n, ev, ticked, lng) {
  const X = i18n.msg(lng).redGreen;
  if (ev.exitCode === 0) return { ok: false, recorded: true, expected: "fail", unexpectedPass: true, error: ticked ? X.passTicked(n) : X.passRefused(n) };
  // couldNotRun (stable): "exit-code" (126 / 127 / 9009) · "output" (its summary shows the test never ran —
  // a missing test file, module or script, no test collected, a shell that could not start).
  const out = !CANT_RUN_EXIT.has(ev.exitCode) ? couldNotRunOutput(ev.summary) : null;
  if (out) return { ok: false, recorded: true, expected: "fail", couldNotRun: "output", error: X.cantRunOutput(n, ev.exitCode, out.text, ticked) };
  // a crash (crashExit) ran and failed — recorded as a failed run, refused as the red proof ("crash", stable)
  if (crashExit(ev.exitCode)) return { ok: false, recorded: true, expected: "fail", couldNotRun: "crash", error: X.crashNotRed(n, ev.exitCode, ticked) };
  return { ok: false, recorded: true, expected: "fail", couldNotRun: "exit-code", error: X.cantRun(n, ev.exitCode, ticked) };
}
function expectFailResult(res, xf, n, lng) {
  res.expected = "fail"; // stable: the task carries _Expect: fail_
  if (xf.red) res.redRecorded = true; // this call recorded the red run
  if (xf.passAfterRed) res.note = [res.note, i18n.msg(lng).redGreen.passAfterRed(n, dayOf(xf.passAfterRed.at) || "?")].filter(Boolean).join(" ");
}
// red-green (doctor, +tdd): the T-IDs DONE tasks make green (_Makes green:_) against those an _Expect: fail_ task citing
// them (anywhere in its own text / markers) has a red run recorded for (its own record: same _Verify:_, not stale).
function redGreenGaps(blocks, evidence, root) {
  const dups = new Set(duplicateTaskNumbers(blocks));
  const greened = new Map();
  for (const b of blocks) if (b.done) for (const id of extractTestIds(taskMarkers(b)["makes green"].join(" "))) if (!greened.has(tKey(id.slice(2)))) greened.set(tKey(id.slice(2)), id);
  const proven = new Set();
  for (const b of blocks) {
    const own = ownEvidence(evidence, b, dups.has(b.number));
    // (a record whose latest run predates the command rule is read by the pre-1.22 rule — any red run on record)
    if (!expectsFail(b) || !redProof(own, preRuleRun(own) ? null : taskMarkers(b).verify, own, root)) continue;
    for (const id of extractTestIds(taskProse(b).join(" "))) proven.add(tKey(id.slice(2)));
  }
  return { greened: [...greened.values()], missing: [...greened].filter(([k]) => !proven.has(k)).map(([, id]) => id) };
}

// The git state a run was made on (read-only, by `done --run` / `finish --run`): commit = a hex sha, dirty = uncommitted
// changes outside .specs/. Context, not proof: a malformed value is dropped, never an error.
function gitEvidence(ev) {
  const out = {};
  if (ev && typeof ev.commit === "string" && /^[0-9a-f]{4,40}$/i.test(ev.commit.trim())) out.commit = ev.commit.trim().toLowerCase();
  if (out.commit && typeof ev.dirty === "boolean") out.dirty = ev.dirty;
  return out;
}

// ---------------------------------------------------------------------------
// harness-observed evidence. In Claude Code the plugin's hooks/observe-hook.js (PostToolUse and PostToolUseFailure,
// matcher Bash) sees every Bash run: a run of a task's runnable _Verify:_ command (or the " && " join of a task's commands) or
// of a project check (roadmap.json meta.checks) is appended — one JSON line {command, exitCode, at, event, session, tool?} — to a
// git-ignored, size-bounded log: .specs/<feature>/.execution/observed.jsonl for a task's command, .specs/.execution/
// observed.jsonl for a project check's (a dot folder is never a feature; both .execution/ folders ignore themselves).
// spec_complete_task / `done` and spec_finish {evidence} stamp every reported run `observed: true | false` from that log
// (observedRun: the LATEST observed run of the same command, within OBSERVED_WINDOW_MS, has the same exit code); `done --run`
// / `finish --run` ran the command themselves → `observed: "cli"` (counts as observed). The stamp is context by default
// (roadmap.json meta.evidence "reported", today's rule); with meta.evidence "observed" (opt-in) a runnable _Verify:_ is
// verified only by an observed run — reason `unobserved`, through taskVerification (the one verdict) — and a project check's
// passing run counts only when observed (suiteChecks status `unobserved`). The engine never runs a command.
// ---------------------------------------------------------------------------
const OBSERVED_LOG = "observed.jsonl";
const OBSERVED_MAX_BYTES = 64 * 1024; // a log past this keeps its newest lines, up to half of it
const OBSERVED_WINDOW_MS = 24 * 3600 * 1000; // an observed run counts for this long
const OBSERVED_MAX_COMMAND = 4000; // a longer Bash command is never logged (no _Verify:_ / check command is that long)
const OBSERVED_MAX_FEATURES = 200; // feature folders an observed run is matched against, at most
const EVIDENCE_MODES = ["reported", "observed"];
// roadmap.json meta.evidence → "observed" | "reported" (absent or anything else: reported — the default, today's rule).
// Fails CLOSED: a roadmap.json that doesn't parse (one stray byte appended) keeps "observed" when its raw text says so — it
// used to read as "reported", and a single write switched the rule off (feature review R1).
function evidenceMode(projectDir) {
  const f = guardFloor(projectDir); // 1.46: observed kept by the repository's record (a restored roadmap.json can't lower it)
  return f && f.evidence === "observed" ? "observed" : evidenceTracked(projectDir);
}
function evidenceTracked(projectDir) {
  const l = loadRoadmap(projectDir);
  if (l.parseError) return /"evidence"\s*:\s*"observed"/.test(readIfExists(roadmapPath(projectDir)) || "") ? "observed" : "reported";
  return isObj(l.rm.meta) && l.rm.meta.evidence === "observed" ? "observed" : "reported";
}
// When the project switched to "observed" (roadmap.json meta.evidenceSince, ms) — null when unknown. A red proof recorded
// before it is grandfathered (observedProof).
function evidenceSince(projectDir) {
  const l = loadRoadmap(projectDir);
  return !l.parseError && isObj(l.rm.meta) ? timeOf(l.rm.meta.evidenceSince) : null;
}
// The rule taskVerification applies: { mode, since } (a bare mode string is accepted too).
// (+ root — the project folder, the one runProvesVerify resolves a run's `cd`s from)
function evidenceRule(projectDir) {
  const mode = evidenceMode(projectDir);
  return mode === "observed" ? { mode, since: evidenceSince(projectDir), root: projectDir } : { mode, root: projectDir };
}
// spec_init {evidence} / `init --evidence`: "reported" | "observed" (case-insensitive) → the mode; anything else → undefined.
function evidenceModeInput(v) {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  return EVIDENCE_MODES.includes(s) ? s : undefined;
}
// Inside initProject's roadmap lock: no write of roadmap.json when the tracked mode doesn't change; 1.46 the repository's record set
// to it too (guards.js setFloor — a lowering included: the user's own init) → setFloor's answer (init's note).
function setEvidenceMode(projectDir, mode) {
  const rm = readRoadmap(projectDir);
  rm.meta = isObj(rm.meta) ? rm.meta : {};
  if (!(rm.meta.evidence === mode || (mode === "reported" && rm.meta.evidence === undefined))) {
    rm.meta.evidence = mode;
    if (mode === "observed") rm.meta.evidenceSince = new Date().toISOString(); // the switch — red proofs before it are grandfathered
    else delete rm.meta.evidenceSince;
    writeRoadmap(projectDir, rm);
  }
  return setFloor(projectDir, { evidence: mode });
}
// The log a feature's task runs (slug) or the project checks' runs (slug null) go to — null when the feature doesn't exist.
function observedLogFile(projectDir, slug) {
  if (slug == null) return path.join(specsRoot(projectDir), ".execution", OBSERVED_LOG);
  const f = existingFeature(projectDir, slug);
  return f.ok ? path.join(f.dir, ".execution", OBSERVED_LOG) : null;
}
// The log's entries, oldest first (malformed lines skipped; at most the newest 4 × OBSERVED_MAX_BYTES read).
const observedRecord = (e) => typeof e.command === "string" && Number.isInteger(e.exitCode) && typeof e.at === "string";
function readObservedLog(file) {
  return readLogTail(file, 4 * OBSERVED_MAX_BYTES).records.filter(observedRecord);
}
// One line as readObservedLog takes it (a record with a command, an integer exit code and a time) — what a trim keeps of a log
function observedLineOk(line) {
  let e;
  try { e = JSON.parse(line); } catch { return false; }
  return isRecord(e) && observedRecord(e);
}
// A git-ignored .execution/ JSON-lines log (observed.jsonl, 1.41 friction's timings.jsonl), its newest `max` bytes at most → { records
// (the lines that parse to an object, oldest first), read (the bytes read) } — no file: none.
function readLogTail(file, max) {
  let text = "", read = 0;
  let fd;
  if (specsReadBlocked(file)) return { records: [], read }; // the read gate (1.41.1): a linked log is none (never counted as runs)
  try {
    fd = fs.openSync(file, "r");
    const size = fs.fstatSync(fd).size;
    const len = Math.min(size, max);
    const buf = Buffer.alloc(len);
    read = fs.readSync(fd, buf, 0, len, size - len);
    text = buf.toString("utf8", 0, read);
    if (len < size) text = text.slice(text.indexOf("\n") + 1); // started mid-line
  } catch {
    return { records: [], read };
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* closed */ }
  }
  const records = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (isRecord(e)) records.push(e);
  }
  return { records, read };
}
// Did the harness observe this run? → { observed: boolean, at? } — true when the LATEST observed run of the command within
// OBSERVED_WINDOW_MS exited with this code (a report of exit 0 after an observed exit 1 is not what the harness saw). slug: the
// feature's log; null: the project checks' log.
// opts.expected: the commands the run must be one of — the task's _Verify:_ values, or [the check's command]; a
// reported run of another command (another task's or check's, which the harness may well have seen) is never observed here.
// ONE matcher on both sides: the logged run that counts is the latest one that is itself a run of the expected
// commands (runProvesVerify, from the project root — what the matcher accepts in reported mode: `node --test tests\x.test.js`,
// `npm test && npm run build` for [build, test], `CI=1 npm run lint`), never only one spelled the same as the report — those read
// `unobserved` in observed mode while reported mode verified them. With no `expected`, the reported command itself is what the
// logged run must be a run of. A passing report also counts when each expected command's latest logged run passed (a join run
// as separate Bash calls), or — for a command of several plain ` && ` steps — each step's.
// The reported command loses a leading `cd <project root> &&` as the hook's log does (stripCdPrefix — the same function; the
// roots: the project, the project holding the process's cwd, the run's own `root` stamp — a worktree's —, plus opts.roots).
function observedRun(projectDir, slug, command, exitCode, opts = {}) {
  const reported = String(command == null ? "" : command);
  const expected = Array.isArray(opts.expected) && opts.expected.length ? opts.expected : null;
  if (expected && !runProvesVerify({ command: reported, root: opts.root }, expected, projectDir)) return { observed: false };
  const roots = [projectDir, specsProjectOf(process.cwd()), ...(typeof opts.root === "string" && opts.root ? [opts.root] : []), ...(Array.isArray(opts.roots) ? opts.roots : [])];
  const key = observedKey(stripCdPrefix(reported, roots, typeof opts.cwd === "string" && opts.cwd ? opts.cwd : projectDir));
  const code = typeof exitCode === "number" ? exitCode : /^\s*-?\d+\s*$/.test(String(exitCode)) ? parseInt(String(exitCode), 10) : NaN;
  if (!key || !Number.isInteger(code)) return { observed: false };
  const file = observedLogFile(projectDir, slug);
  if (!file) return { observed: false };
  const now = Number.isFinite(opts.now) ? opts.now : Date.now();
  // opts.after (ms) — the task's own latest recorded run: a logged run no newer than it is not the reported run (the
  // harness saw an EARLIER one — a pass logged before the failure on record stamped a later, un-run pass report observed)
  const after = Number.isFinite(opts.after) ? opts.after : -Infinity;
  const entries = readObservedLog(file).filter((e) => { const t = Date.parse(e.at); return Number.isFinite(t) && t > after && t >= now - OBSERVED_WINDOW_MS && t <= now + 5 * 60 * 1000; });
  const want = expected || [key];
  const latest = (list) => { for (let i = entries.length - 1; i >= 0; i--) if (runProvesVerify({ command: entries[i].command }, list, projectDir)) return entries[i]; return null; };
  const hit = latest(want);
  if (hit) return hit.exitCode === code ? { observed: true, at: hit.at } : { observed: false, latestExitCode: hit.exitCode };
  if (code !== 0) return { observed: false };
  // a passing report: each expected command's own latest logged run passed — or, for one of several plain ` && ` steps (no cd, no
  // pipefail), each step's (a _Verify:_ that holds ` && `, run step by step)
  const passAt = (v, deep) => {
    const h = latest([v]);
    if (h) return h.exitCode === 0 ? h.at : null;
    const parts = deep ? proofPlainParts(v) : null;
    if (!parts) return null;
    const ats = parts.map((p) => passAt(p, false));
    return ats.every(Boolean) ? ats.sort().pop() : null;
  };
  const ats = want.map((v) => passAt(v, true));
  return ats.every(Boolean) ? { observed: true, at: ats.sort().pop() } : { observed: false };
}
// The plain ` && ` steps of a command — each one a command with no cd / pipefail around it — as commands of their own; null when
// it holds one step only, or any cd / pipefail (a step's folder would then not be the root's).
function proofPlainParts(cmd) {
  const steps = proofSteps(cmd);
  if (steps.length < 2 || steps.length > PROOF_MAX_STEPS || !steps.every((s) => s.t === "cmd")) return null;
  return steps.map((s) => [...s.env.map(([k, v]) => k + "=" + v), s.body].join(" "));
}
// A command as the log stores it: whitespace runs folded (backticks are kept — a substitution is no plain text).
const observedKey = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
// Was any run ever observed in this project (a log with an entry, project or active feature)? The "MCP-only client" note.
function observedAny(projectDir) {
  const files = [observedLogFile(projectDir, null), ...featureDirs(projectDir).filter((f) => !f.archived).slice(0, OBSERVED_MAX_FEATURES)
    .map((f) => path.join(f.dir, ".execution", OBSERVED_LOG))];
  return files.some((f) => { const st = specsStat(f); return !!st && st.size > 0; }); // through the read gate
}
// The stamp of a reported run: "cli" when the CLI ran it itself (`done --run`, `finish --run`), else what the log says about a
// run of the EXPECTED command (expected: the task's _Verify:_ values / [the check's command] — observedRun).
// after (ms): the task's own latest recorded run — only a run logged after it is this report's (observedRun).
function observedStamp(projectDir, slug, ev, ranBy, expected, after) {
  if (!ev || typeof ev.command !== "string" || !ev.command.trim() || !Number.isInteger(ev.exitCode)) return undefined;
  return ranBy === "cli" ? "cli" : observedRun(projectDir, slug, ev.command, ev.exitCode, { expected, root: ev.root, after }).observed;
}
// `cd <dir> && <cmd>` (or `;`) → <cmd> when <dir> — resolved from cwd; Git Bash's /c/… read as C:/… on Windows —
// is one of `roots` (project folders); any other folder keeps the whole command (another run, which then matches nothing).
// ONE function for both sides: the observe hook's log (observeRun: the project AND the project holding the run's cwd — a
// subagent in a git worktree logs `cd <worktree> && npm test` in the main project's log too) and the reported run's lookup
// (observedRun) — the hook used to strip it while the lookup didn't, so reporting the exact command that ran read unobserved.
// (cmd.exe's `cd /d` / `chdir` / `pushd` and PowerShell's `Set-Location` / `sl` / `Push-Location` [-Path] too)
const RE_CD_STRIP = /^(?:cd|chdir|pushd|sl|set-location|push-location)\s+(?:\/d\s+|-(?:literal)?path\s+|-lp\s+)?(?:"([^"]*)"|'([^']*)'|([^\s;&|]+))\s*(?:&&|;)\s*([\s\S]+)$/i;
function stripCdPrefix(cmd, roots, cwd) {
  const s = String(cmd == null ? "" : cmd).trim();
  const m = RE_CD_STRIP.exec(s);
  if (!m) return s;
  let target = m[1] != null ? m[1] : m[2] != null ? m[2] : m[3];
  if (process.platform === "win32") target = target.replace(/^\/([a-zA-Z])(?=\/|$)/, (_, d) => d + ":");
  const norm = (p) => {
    const r = path.resolve(p).replace(/[\\/]+$/, "");
    return process.platform === "win32" || process.platform === "darwin" ? r.toLowerCase() : r;
  };
  const list = (Array.isArray(roots) ? roots : [roots]).filter((r) => typeof r === "string" && r.trim()).map(norm);
  if (!list.length) return s;
  const at = norm(path.resolve(typeof cwd === "string" && cwd ? cwd : list[0], target));
  return list.includes(at) ? m[4].trim() : s;
}
// the project root a recorded run's ABSOLUTE `cd`s are read against, stamped on the run (`root`) when its command
// holds one, so the verdict is the same on another machine (the path is the recording machine's) and after a worktree is
// gone: the project folder — or, when the run's first absolute cd lands in a git worktree of the SAME repository (the same
// common git dir) that holds this feature's folder (a subagent's run in its worktree, `cd <worktree> && npm test`), that
// worktree. Any other folder stays foreign. No absolute cd → no stamp (relative folders read the same everywhere).
// → the folder, or undefined. Read only (a few stats; a network path is never stat'ed).
function runRootStamp(command, projectDir, slug) {
  if (typeof command !== "string" || typeof projectDir !== "string" || !projectDir) return undefined;
  const cd = proofSteps(command).find((s) => s.t === "cd" && /^(?:[A-Za-z]:(?:\/|$)|\/)/.test(s.dir));
  if (!cd) return undefined;
  const pdir = path.resolve(projectDir);
  let d = cd.dir;
  if (process.platform === "win32") d = d.replace(/^\/([A-Za-z])(?=\/|$)/, (_, x) => x + ":"); // Git Bash: /c/x → C:/x
  if (isNetworkPath(d)) return pdir;
  const at = path.resolve(d);
  const within = (base, p) => { const rel = path.relative(base, p); return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel)) ? rel : null; };
  // (real paths: git writes a worktree's gitdir in its long form, a folder may be named by its 8.3 short form — FIXTUR~1)
  const key = (p) => { let r = p; try { r = fs.realpathSync.native(p); } catch { /* as given */ } return FOLD_CASE ? r.toLowerCase() : r; };
  // a git worktree of the SAME repository holding the feature's folder, whose project the run's cd lands in → its root, or null
  const worktree = () => {
    if (typeof slug !== "string" || !slug) return null;
    const wt = specsProjectOf(at);
    if (!wt || !isDirSafe(path.join(wt, ".specs", slug))) return null;
    const a = gitCommonDir(wt), b = gitCommonDir(pdir);
    return a && b && key(a) === key(b) ? wt : null;
  };
  // a worktree INSIDE the project (`.claude/worktrees/<name>`, `.worktrees/<name>`) is its own root — the cd was read as
  // a folder of the main project, so `cd <repo>/.claude/worktrees/agent-1 && npm test` read command-mismatch for `_Verify: npm test_`.
  if (within(pdir, at) !== null) {
    const wt = at === pdir ? null : worktree();
    return wt && key(wt) !== key(pdir) ? wt : pdir;
  }
  // the project under another spelling (an 8.3 short name, a link): the stamp is the root as the RUN spells it, so its cds read inside
  // (realPathLoose: the folder the run went to may be gone — or never existed — by now)
  const rp = realPathLoose(pdir), ra = realPathLoose(at), relReal = rp && ra ? within(rp, ra) : null;
  if (relReal !== null) return relReal ? path.resolve(at, ...relReal.split(path.sep).map(() => "..")) : at;
  return worktree() || pdir;
}
// The repository's common git dir for a folder (fs only): the nearest `.git` up from it — a folder, or a worktree's `.git` FILE
// (`gitdir: <path>`) whose `commondir` names the main one (state.js gitDirsOf) → a path, or null.
function gitCommonDir(dir) {
  const g = gitDirsOf(dir);
  return g ? g.commonDir : null;
}
// The nearest folder at or above dir that holds a .specs/ folder (≤ 12 levels; a network path is never stat'ed) — or null.
function specsProjectOf(dir) {
  if (typeof dir !== "string" || !dir || isNetworkPath(dir)) return null;
  let d = path.resolve(dir);
  for (let i = 0; i < 12; i++) {
    if (isDirSafe(path.join(d, ".specs"))) return d;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return null;
}
// meta.evidence "observed": the run that proves a runnable _Verify:_ — the latest passing run, or an _Expect: fail_ task's red
// proof — was observed by the harness (true) or made by the CLI itself ("cli").
// An _Expect: fail_ task whose red proof was recorded BEFORE the project switched to "observed" (since) counts once the fix's
// passing run of it was observed: re-making the red run would mean breaking the fixed code again (feature review R2 — the task
// stayed unobserved for good and the note sent the user round in circles).
// the task's _Verify:_ values — only an observed run OF one of them proves it (an observed run of another
// task's command — or another check's — proves nothing here).
// a run recorded before the command rule (preRuleRun) is read as it was then — any observed run of any command; a record
// whose latest run predates the rule is judged as a whole by the pre-1.22 rule (its red proof: any red run on record).
function observedProof(e, expectFail, since, verify, root) {
  const v = preRuleRun(e) ? null : verify;
  const seen = (r) => isRecord(r) && (r.observed === true || r.observed === "cli") && (!v || preRuleRun(r) || runProvesVerify(r, v, root));
  const run = expectFail ? redProof(e, v, e, root) : e;
  if (seen(run)) return true;
  return !!(expectFail && since != null && isRecord(run) && timeOf(run.at) != null && timeOf(run.at) < since && seen(e) && e.exitCode === 0);
}
// (the cheap text test run before a tasks.md is parsed — observedNorm / observedBodies, the run's command bodies as no matcher reading
// tells apart, a SUPERSET of runProvesVerify — is probe.js's: the observe hook runs the same one before the engine loads.)
// hooks/observe-hook.js, once its cheap text pre-filter found the command's bodies in a tasks.md or meta.checks: one log line per
// target the run belongs to — each non-archived feature with a task the run is a run of (runProvesVerify, the matcher
// the verdict uses — one of its runnable _Verify:_ commands, or all of them joined in any order; `node --test tests\x.test.js`,
// `npm test && npm run build`, `CI=1 npm run lint` were logged nowhere: the log took only the _Verify:_ as written or its in-order
// join), and the project log when it is a run of a project check. Never creates a feature folder (a feature renamed or removed
// meanwhile stays gone), never throws. run: {command, exitCode, event?, session?, at?, cwd?, roots?, tool?, ms?} → { recorded: [{feature |
// null, file}] } (+ timed: [check names] when run.ms is given — 1.41, recordTiming)
// A leading `cd <dir> &&` is stripped when <dir> (from run.cwd) is this project or one of run.roots — the hook passes every
// project the run belongs to (a worktree's and the main one): stripCdPrefix, the same function observedRun applies. The line keeps
// the command with its whitespace folded (observedKey — backticks kept).
function observeRun(projectDir, run) {
  const pdir = path.resolve(projectDir);
  const root = specsRoot(pdir);
  const roots = [pdir, ...(run && Array.isArray(run.roots) ? run.roots : [])];
  const key = observedKey(stripCdPrefix(run && run.command, roots, run && typeof run.cwd === "string" && run.cwd ? run.cwd : pdir));
  const code = run && Number.isInteger(run.exitCode) ? run.exitCode : null;
  if (!key || key.length > OBSERVED_MAX_COMMAND || code == null || !isDirSafe(root)) return { recorded: [] };
  const bodies = observedBodies(key);
  if (!bodies.length) return { recorded: [] };
  const mentions = (text) => { const t = observedNorm(text); return bodies.every((b) => t.includes(b)); };
  // (or ONE plain ` && ` step of a value — observedRun's step-by-step fallback (proofPlainParts) looks them up, and they
  // were never logged: `_Verify: npm run build && npm test_` run as two Bash calls read unobserved while reported mode verified it)
  const proves = (list) => runProvesVerify({ command: key }, list, pdir) ||
    (list.length === 1 && (proofPlainParts(list[0]) || []).some((p) => runProvesVerify({ command: key }, [p], pdir)));
  const entry = { command: key, exitCode: code, at: typeof run.at === "string" && Number.isFinite(Date.parse(run.at)) ? run.at : new Date().toISOString() };
  if (typeof run.event === "string" && run.event) entry.event = run.event.slice(0, 40);
  if (typeof run.session === "string" && run.session) entry.session = run.session.slice(0, 200);
  // the tool that ran it, when the hook names one — the PowerShell tool's (its passes are logged only with an explicit exit code: the
  // fast check's note says so, 1.36 review 1 FC-6)
  if (typeof run.tool === "string" && run.tool) entry.tool = run.tool.slice(0, 40);
  const targets = [];
  for (const f of featureDirs(pdir).filter((x) => !x.archived).slice(0, OBSERVED_MAX_FEATURES)) {
    const text = readIfExists(path.join(f.dir, "tasks.md"));
    if (!text || !mentions(text)) continue; // the cheap text check first
    const ran = taskBlocks(text).some((b) => { const v = taskMarkers(b).verify; return v.length > 0 && (v.some((c) => proves([c])) || (v.length > 1 && proves(v))); });
    if (ran) targets.push({ feature: f.slug, dir: path.join(f.dir, ".execution") });
  }
  if (projectChecks(pdir).checks.some((c) => mentions(c.command) && proves([c.command]))) targets.push({ feature: null, dir: path.join(root, ".execution") });
  const recorded = [];
  for (const t of targets) {
    const file = appendObserved(t.dir, entry);
    if (file) recorded.push({ feature: t.feature, file: toPosix(path.relative(pdir, file)) });
  }
  // 1.41 the friction budget: a MEASURED run (run.ms — done --run's clock, the hook's duration_ms) of a project check is timed too, in
  // .specs/.execution/timings.jsonl — never on the observed line (`entry` above is 1.40's, byte for byte): engine/friction.js
  if (run.ms === undefined) return { recorded };
  return { recorded, timed: recordTiming(pdir, { ...run, by: run.event === "cli" ? "cli" : "hook" }).timed };
}
const appendObserved = (exDir, entry) => appendLog(exDir, OBSERVED_LOG, entry, trimObservedLog);
const LOG_LOCK_WAIT_MS = 1500;
// ONE appender for the git-ignored .execution/ logs (observed.jsonl; 1.41 friction's timings.jsonl — after an MCP-only user's
// first `finish --run` it is the FIRST file of .specs/.execution/: the folder must ignore itself before it). → the file, or null.
function appendLog(exDir, name, entry, trim) {
  try {
    if (!isDirSafe(path.dirname(exDir))) return null; // the feature folder (or .specs/) must exist — never recreated here
    writeIfAbsent(path.join(exDir, ".gitignore"), "*\n"); // .execution/ (created through the write gate) ignores itself
    const file = path.join(exDir, name);
    // (1.57) under the log's own lock (files.js logLockOf), the after-check's undo of a log too: an append or a trim that fell between an
    // undo's reading and its write was lost, a trim beside another hook's append dropped its line, and the check read a line journaled but
    // not yet written as one taken out. Busy past a second and a half, or no lock to be had: appended without it, as before — a run is
    // never left out for a lock
    let ran = false;
    const add = () => {
      ran = true;
      if (!isDirSafe(path.dirname(exDir))) return null; // (the folder moved away meanwhile)
      specWrite(file, JSON.stringify(entry) + "\n", { append: true }); // never appended through a link
      trim(file);
      return file;
    };
    const done = withLockFile(logLockOf(file), add, { waitMs: LOG_LOCK_WAIT_MS, onBusy: () => undefined, onRefused: () => undefined });
    return ran ? done : add();
  } catch {
    return null;
  }
}
// Bounded: past OBSERVED_MAX_BYTES the log keeps its newest lines, up to half of that (replaced atomically). A hook appending without the
// lock (appendLog: it was busy) while one trims can lose a line — the run then reads unobserved and is simply run again.
function trimObservedLog(file) {
  const st = specsStat(file); // through the read gate (a linked log: none — never trimmed, never read)
  if (!st || st.size <= OBSERVED_MAX_BYTES) return;
  const keep = [];
  let bytes = 0;
  const entries = readObservedLog(file);
  for (let i = entries.length - 1; i >= 0; i--) {
    const line = JSON.stringify(entries[i]) + "\n";
    if (bytes + Buffer.byteLength(line) > OBSERVED_MAX_BYTES / 2) break;
    keep.unshift(line);
    bytes += Buffer.byteLength(line);
  }
  writeFileAtomic(file, keep.join(""));
}
// The feature's last task activity (ms): the last tick completeTask stamped (lastTickAt) or the newest recorded task run. A
// box ticked by hand in tasks.md leaves no time; null = nothing known (then any passing check run counts). A stamp in the
// future is ignored, as the stop gate's stopActivity does: a .state.json committed from a machine with a
// fast clock made every check run "before the last task activity" until that time had passed.
function lastTaskActivity(state) {
  let best = null;
  const horizon = Date.now() + 5 * 60 * 1000; // clock skew tolerated
  const see = (v) => { const t = typeof v === "string" ? Date.parse(v) : NaN; if (Number.isFinite(t) && t <= horizon && (best == null || t > best)) best = t; };
  see(state.lastTickAt);
  for (const slot of Object.values(isRecord(state.evidence) ? state.evidence : {})) {
    for (const r of evidenceRecords(slot)) {
      if (r.exitCode != null) see(r.at);
      (Array.isArray(r.history) ? r.history : []).forEach((h) => { if (isRecord(h)) see(h.at); });
    }
  }
  return best;
}

// roadmap.json → meta.checks: named project commands ({"test": "npm test", "lint": "npm run lint"}). A name is letters,
// digits and . _ : - (≤ 40, never a prototype key); a command one line of ≤ 500 characters.
const CHECK_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,39}$/;
const CHECKS_MAX = 20;
const validCheckName = (k) => typeof k === "string" && CHECK_NAME_RE.test(k) && !PROTO_KEYS.has(k.toLowerCase());
const validCheckCmd = (v) => typeof v === "string" && v.trim() !== "" && !/[\r\n]/.test(v) && !commandHasControl(v) && v.trim().length <= 500; // no control character
// → { checks: [{name, command}] (stored order), invalid: [names of malformed entries — ignored], unsafe: [the stored ones whose
// command holds a control character — finish --run runs nothing while one is there, doctor fails verify-control] }
function projectChecks(projectDir) {
  const l = loadRoadmap(projectDir);
  const raw = !l.parseError && isObj(l.rm.meta) ? l.rm.meta.checks : undefined;
  if (raw === undefined) return { checks: [], invalid: [], unsafe: [] };
  if (!isObj(raw)) return { checks: [], invalid: ["meta.checks"], unsafe: [] };
  const checks = [], invalid = [], unsafe = [];
  for (const [name, cmd] of Object.entries(raw)) (validCheckName(name) && validCheckCmd(cmd) ? checks.push({ name, command: cmd.trim() }) : invalid.push(name));
  for (const [name, cmd] of Object.entries(raw)) if (typeof cmd === "string" && commandHasControl(cmd)) unsafe.push(name);
  return { checks, invalid, unsafe };
}
// spec_init {checks} / `init --check name=cmd`: {name: command} adds or replaces those checks, an empty command (or null)
// removes one, the others are kept. → null (not given) · { set, remove } · { error } — validated before anything is written.
function checksInput(input, lng) {
  if (input === undefined || input === null) return null;
  const P = i18n.msg(normalizeLang(lng)).projectChecks;
  if (!isObj(input)) return { error: P.badInput };
  const set = {}, remove = [];
  for (const [k, v] of Object.entries(input)) {
    if (!validCheckName(k)) return { error: P.badName(k) };
    if (v == null || (typeof v === "string" && v.trim() === "")) { remove.push(k); continue; }
    if (!validCheckCmd(v)) return { error: P.badCommand(k) };
    set[k] = v.trim();
  }
  return { set, remove };
}
// Under the roadmap lock, before any write of initProject: the merged meta.checks (nc.merged) or the refusal — a stored
// meta.checks that is not an object of strings is reported, never "repaired"; more than CHECKS_MAX checks is refused.
function checksPlanError(projectDir, nc) {
  const l = loadRoadmap(projectDir);
  const lng = projectLang(projectDir);
  const P = i18n.msg(lng).projectChecks;
  const raw = isObj(l.rm.meta) ? l.rm.meta.checks : undefined;
  if (raw !== undefined && !(isObj(raw) && Object.values(raw).every((v) => typeof v === "string"))) return P.badStored(l.rel);
  const merged = { ...(raw || {}) };
  for (const k of nc.remove) delete merged[k];
  Object.assign(merged, nc.set);
  if (Object.keys(merged).length > CHECKS_MAX) return P.tooMany(CHECKS_MAX);
  nc.merged = merged;
  return null;
}
function writeChecks(projectDir, nc) {
  return withRoadmapLock(projectDir, () => {
    const rm = readRoadmap(projectDir);
    rm.meta = isObj(rm.meta) ? rm.meta : {};
    if (JSON.stringify(rm.meta.checks || {}) === JSON.stringify(nc.merged)) return { ok: true }; // unchanged: no write
    if (Object.keys(nc.merged).length) rm.meta.checks = nc.merged;
    else delete rm.meta.checks;
    writeRoadmap(projectDir, rm);
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// 1.36 — the fast check (roadmap.json meta.fastCheck, warn only): the name of ONE project check (meta.checks) an agent runs on
// its own after each small edit — a type check, a linter that answers in seconds. Set by spec_init {fastCheck} / `init
// --fast-check <name|off>` (validated under the roadmap lock against the checks merged in the SAME call: fastPlan); next_task
// and the brief name it; `done --run` runs it first while it isn't clean; a code task's tick is judged by the project log's
// latest run of it against the dates of the feature's planned files (fastCheckStatus) — a note, never a refusal (a file date
// only ever warns). Being a meta.checks entry it is a finish check too (suite-evidence): the gate on the final code.
// ---------------------------------------------------------------------------
// A command that REWRITES files is never a fast check: run after each edit it would change the code — and the tests — under the
// task. The rule, word by word (a heuristic — the docs say it as such): a `--fix` (`--fix=…`) or `--write` word, or a formatter —
// a `*fmt` / `*format` program or subcommand (gofmt, cargo fmt, ruff format, dotnet format, clang-format; never a flag, an `@alias`
// or a check- / lint-named script: check-fmt, check:fmt, fmt:check, lint:format) — with a `-w` word (write: `gofmt -l -w`), or with
// no check word: a check flag (--check / -check / --check-…, -l, -d, -n, --diff, --dry-run, --verify-no-changes, --lint,
// --validate, --test, --exit-code, --output=none) or its `lint` subcommand (`swift format lint`). 1.36 review 1 (FC-4 / T3):
// `gofmt -l`, `shfmt -d`, `make check-fmt`, `dune build @fmt` were refused, `ruff format .`, `dotnet format`, `clang-format -i`
// accepted. 1.36 review 2 (FC2-1): the widened formatter set refused check-only forms (`swiftformat --lint`, `dart format
// --output=none`, `clang-format -n`, `elm-format --validate`, `buf format --exit-code`, `npm run lint:format`), and `-l` let
// `gofmt -l -w` / `shfmt -l -w` through. 1.36 review 3 (PF3-4): the check, lint and -w words are read in the formatter's own simple
// command (split on && / || / ; / |) — `cargo fmt && git diff --exit-code` was accepted, `gofmt -l . | grep -v -w vendor` refused —, and
// `lint` is the formatter program's own subcommand. 1.36 review 4 (PF4-2): a runner list (make / just / task) missed every other target
// runner (`gmake fmt lint`, `pants fmt lint ::`, `npm run fmt lint`) — `lint` counts only as swift-format's own subcommand (`swift format
// lint`, `swift-format lint`); any other `fmt lint` is refused, the documented default ("give its check form"). A `$(… | …)` before the
// check flag splits the formatter's command at its `|`: the documented limit (put the check flag first).
const RE_FIXER_FLAG = /(?<![\w-])--(?:fix|write)(?![\w-])/;
const RE_FORMATTER = /(?<![\w./@-])(?<!(?:check|lint)[:_-])(?!-|(?:check|lint)[-_:])[\w-]*(?:fmt|format)(?![\w:.-])/i;
const RE_CHECK_FLAG = /(?<![\w-])(?:--?check(?:-[\w-]+)?|-[ldn]|--diff|--dry-run|--verify-no-changes|--lint|--validate|--test|--exit-code|--output=none)(?![\w-])/;
const RE_LINT_MODE = /(?:^|[\s/])swift(?:-format|\s+format)\s+lint(?![\w:.-])/i; // swift-format's own lint subcommand, nothing else
const RE_WRITE_WORD = /(?<![\w-])-w(?![\w-])/; // beside a formatter: it writes, whatever check flag stands beside it
const fixerSegment = (seg) => RE_FORMATTER.test(seg) && (RE_WRITE_WORD.test(seg) || !(RE_CHECK_FLAG.test(seg) || RE_LINT_MODE.test(seg)));
const fixerCommand = (cmd) => RE_FIXER_FLAG.test(cmd) || String(cmd).split(/&&|[;|]/).some(fixerSegment);
const FAST_SKEW_MS = 5 * 60 * 1000; // a log entry or a file date further ahead is ignored (another machine's clock)
// roadmap.json meta.fastCheck → null (none set) · { name, command } · { invalid: the stored value, why: "missing" | "guardian" |
// "fixer" } — a name no valid check carries, dev-guardian's gate, a command that rewrites files: no fast check runs (doctor warns
// `fast-check`). A roadmap.json that doesn't parse reads as no meta: none.
function fastCheckOf(projectDir) {
  const l = loadRoadmap(projectDir);
  const raw = !l.parseError && isObj(l.rm.meta) ? l.rm.meta.fastCheck : undefined;
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string") return { invalid: String(JSON.stringify(raw)).slice(0, 80), why: "missing" };
  const c = projectChecks(projectDir).checks.find((x) => x.name === raw);
  const why = !c ? "missing" : isGuardianCheck(c.name, c.command) ? "guardian" : fixerCommand(c.command) ? "fixer" : null;
  return why ? { invalid: raw.slice(0, 80), why } : { name: c.name, command: c.command };
}
// spec_init {fastCheck} / `init --fast-check <name|off>` → undefined (not given) · { off } ("", off, none — a check named off or
// none can't be the fast check) · { name } · { error } (not a string: the MCP schema refuses one first).
function fastCheckInput(v, lng) {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string") return { error: i18n.msg(normalizeLang(lng)).fastCheck.badInput(String(v)) };
  const s = v.trim();
  return s === "" || /^(?:off|none)$/i.test(s) ? { off: true } : { name: s };
}
// Under initProject's roadmap lock, after checksPlanError (nc.merged: the checks as this call leaves them) — what this call does to
// meta.fastCheck → { error } · { write: undefined (nothing) | null (delete it) | <name>, cleared? (the stored name whose check this
// call removed) }. A name given must be a valid check after the merge, never dev-guardian's gate nor a command that rewrites
// files; the stored one is checked again when this call replaces its check's command, and goes when this call removes its check.
function fastPlan(projectDir, nc, fc, lng) {
  const F = i18n.msg(lng).fastCheck;
  const l = loadRoadmap(projectDir);
  const meta = isObj(l.rm.meta) ? l.rm.meta : {};
  const stored = typeof meta.fastCheck === "string" && meta.fastCheck ? meta.fastCheck : null;
  const checks = nc ? nc.merged : isObj(meta.checks) ? meta.checks : {};
  const has = (k) => Object.prototype.hasOwnProperty.call(checks, k) && validCheckName(k) && validCheckCmd(checks[k]);
  if (fc && fc.off) return { write: null };
  if (fc) {
    if (!has(fc.name)) return { error: F.badName(fc.name, Object.keys(checks).filter(has).join(", ")) };
  } else if (!stored || !nc) return { write: undefined };
  else if (!has(stored)) return nc.remove.includes(stored) ? { write: null, cleared: stored } : { write: undefined };
  else if (!Object.prototype.hasOwnProperty.call(nc.set, stored)) return { write: undefined };
  const name = fc ? fc.name : stored;
  const cmd = checks[name].trim();
  if (isGuardianCheck(name, cmd)) return { error: F.guardianNotFast(name) };
  if (fixerCommand(cmd)) return { error: F.fixer(name, cmd) };
  return { write: fc ? name : undefined };
}
// Inside initProject's roadmap lock: null deletes meta.fastCheck, a name sets it — no write when nothing changes.
function setFastCheck(projectDir, name) {
  const rm = readRoadmap(projectDir);
  rm.meta = isObj(rm.meta) ? rm.meta : {};
  if (name === null ? rm.meta.fastCheck === undefined : rm.meta.fastCheck === name) return;
  if (name === null) delete rm.meta.fastCheck;
  else rm.meta.fastCheck = name;
  writeRoadmap(projectDir, rm);
}
// A task the fast check judges: a CODE task — its _Implements:_ names a file (taskMarkers drops the template's [slot]) — of a
// feature that is no spike. Any other task carries no `fastCheck` (next_task, the brief, complete_task).
const fastTask = (block, state) => !!block && !(isRecord(state) && state.kind === "spike") && taskMarkers(block).implements.length > 0;
// The fast check at a code task → null (no valid fast check, or not a code task) · { check, command, status, runs, clean, at?,
// partial?, pwsh? }.
// status (stable): clean · stale (a planned file is newer than its latest run) · failed (its latest run failed) · missing (no run
// of it in the project log) · unknown (no harness log at all — an MCP-only client: no note). Its latest run: the project log's
// newest entry that runs the fast command (runProvesVerify — the check as ONE command: `tsc && npm test` is no run of it; > 5 min
// ahead ignored); its edits: the newest date of the feature's planned files (baselineFiles of the active tasks — the set
// suiteCodeStamp hashes, bounded; a missing file or one dated > 5 min ahead ignored) and of the task's OWN _Implements:_ files,
// always — past that set's cap (1.36 review 1 FC-1: BASELINE_CAP keeps the first files in task order, so a later task's own file
// fell outside it and its edit read clean). partial (stable): the planned set stopped at its cap — no other status, no note.
// pwsh: its latest run came from Claude Code's PowerShell tool, whose passes are logged only with an explicit exit code (the
// observe hook marks those runs `tool`) — the note says so (FC-6). runs / clean: its runs since the feature's previous tick (else
// its tasks approval, else its creation) — what a tick records on its run (`fast`) for metrics.
function fastCheckStatus(projectDir, dir, block, state) {
  const fc = fastCheckOf(projectDir);
  if (!fc || fc.invalid !== undefined || !fastTask(block, state)) return null;
  const horizon = Date.now() + FAST_SKEW_MS;
  const seen = new Map(); // a log repeats its commands: each one matched once
  const isFast = (cmd) => { if (!seen.has(cmd)) seen.set(cmd, runProvesVerify({ command: cmd }, [fc.command], projectDir)); return seen.get(cmd); };
  const runs = [];
  for (const e of readObservedLog(observedLogFile(projectDir, null))) {
    const t = Date.parse(e.at);
    if (Number.isFinite(t) && t <= horizon && isFast(e.command)) runs.push({ t, exitCode: e.exitCode, at: e.at, pwsh: e.tool === "PowerShell" });
  }
  let last = null;
  for (const r of runs) if (!last || r.t >= last.t) last = r;
  const root = path.resolve(projectDir);
  let edited = -Infinity;
  const date = (rel) => { try { const m = fs.statSync(path.resolve(root, rel)).mtimeMs; if (m <= horizon && m > edited) edited = m; } catch { /* missing: no edit */ } };
  const planned = baselineFiles(root, activeTasks(readIfExists(path.join(dir, "tasks.md")) || "", detectTracks(dir)) || "");
  planned.files.forEach(date);
  // the task's own files: the planned walk's are KNOWN (no second realpath check) and dated once — a big glob's own walk is the
  // call's memoized one (globFiles, the folder listings) — 1.36 review 2 FC2-3: a second walk doubled the brief on a big glob
  const fold = FOLD_CASE ? (s) => s.toLowerCase() : (s) => s;
  const known = new Set(planned.files.map(fold));
  const own = baselineFiles(root, taskMarkers(block).implements.map((p) => stripEnds(p.trim(), isBacktickUnit).trim()), undefined, known); // implementsRefs' reading
  own.files.forEach((rel) => { if (!known.has(fold(rel))) date(rel); });
  const partial = planned.truncated; // (a task's own folder past the cap is part of the planned set: cut there too)
  const status = !last ? (observedAny(projectDir) ? "missing" : "unknown") : last.t < edited ? "stale" : last.exitCode === 0 ? "clean" : "failed";
  const st = isRecord(state) ? state : {};
  const ap = isObj(st.approvals) && isObj(st.approvals.tasks) ? timeOf(st.approvals.tasks.at) : null;
  const since = Math.max(timeOf(st.lastTickAt) || -Infinity, ap || -Infinity);
  const from = since > -Infinity ? since : timeOf(st.createdAt) || -Infinity;
  const win = runs.filter((r) => r.t > from);
  return { check: fc.name, command: fc.command, status, runs: win.length, clean: win.filter((r) => r.exitCode === 0).length, ...(last ? { at: last.at } : {}),
    ...(partial ? { partial: true } : {}), ...(last && last.pwsh ? { pwsh: true } : {}) };
}
// init / spec_upgrade, while no fast check is set: the first candidate the project's root manifests suggest (scan.js
// fastCheckCandidates) → { name, command, from, note } | null — offered, never set (it must pass on the base branch: it becomes a
// finish check). Its name: a check that already runs that command, else the candidate's when free, else "fast" / "fastcheck".
function fastCheckOffer(projectDir, lng) {
  const l = loadRoadmap(projectDir);
  if (l.parseError || (isObj(l.rm.meta) && l.rm.meta.fastCheck != null && l.rm.meta.fastCheck !== "")) return null;
  const cand = fastCheckCandidates(projectDir)[0];
  if (!cand) return null;
  const checks = projectChecks(projectDir).checks;
  const same = checks.find((c) => c.command === cand.command);
  const name = same ? same.name : [cand.name, "fast", "fastcheck"].find((n) => !checks.some((c) => c.name === n));
  if (!name) return null;
  return { name, command: cand.command, from: cand.from, note: i18n.msg(lng).fastCheck.offer(cand.command, cand.from, name, !!same) };
}

const GUARDIAN_STDERR_MAX = 64 * 1024; // the raw stderr finish --run hands a guardian check's reading (its last characters)
// The command a check's run must prove: its meta.checks command — for dev-guardian's gate, or that command with --compact
// (guardianCompact: the short report an agent can pass over MCP) when that is what ran.
function checkProof(name, command, run, projectDir) {
  const compact = guardianCompact(name, command);
  return compact && runProvesVerify(run, [compact], projectDir) ? compact : command;
}
// spec_finish {evidence: [{name, command, exitCode, summary}]} — the project checks' runs as the agent (or `finish --run`)
// ran them, validated all-or-nothing, then recorded in .state.json → finishChecks[name]: the latest run {command, exitCode,
// summary, at, commit?, dirty?} stamped `check` (the meta.checks command it ran for — an edited command makes it `changed`)
// plus a short history. A failed run is recorded too (it stays a blocker). → { recorded } | { error }
// ranBy "cli": `finish --run` ran the checks itself — each run is stamped observed: "cli"; otherwise the harness's
// project-check log says whether it saw each run (observed: true | false).
// runStart (`finish --run` only, ranBy "cli"): { at, code } taken BEFORE the checks ran (runStartStamp) — the run's
// `at` is when it started and its `code` stamp the implementing files as they were then, so an edit made while a long suite ran
// reads code-changed (it used to be stamped after the run: tested); its `check` stamp is the command that ran.
function recordFinishChecks(projectDir, slug, dir, evidence, lng, ranBy, runStart) {
  const P = i18n.msg(lng).projectChecks;
  const start = ranBy === "cli" ? runStartOf(runStart) : null;
  if (!Array.isArray(evidence)) return { error: P.evidenceNotList };
  if (!evidence.length) return { recorded: [] };
  const { checks } = projectChecks(projectDir);
  if (!checks.length) return { error: P.noChecks };
  const byName = new Map(checks.map((c) => [c.name, c.command]));
  const runs = [];
  for (let i = 0; i < evidence.length; i++) {
    const it = evidence[i];
    const bad = (why) => ({ error: P.evidenceItem(i, why) });
    if (!isObj(it)) return bad(P.itemNotObject);
    if (typeof it.name !== "string" || !byName.has(it.name)) return bad(P.unknownCheck(String(it.name), checks.map((c) => c.name).join(", ")));
    if (typeof it.command !== "string" || !it.command.trim()) return bad(P.needsCommand);
    const code = it.exitCode == null ? "" : String(it.exitCode).trim();
    if (!/^-?\d+$/.test(code)) return bad(P.needsExit);
    const run = { command: it.command.trim().slice(0, OBSERVED_MAX_COMMAND), exitCode: parseInt(code, 10), ...gitEvidence(it) }; // (never cut before it is compared)
    const root = runRootStamp(run.command, projectDir, slug); // the folder its absolute cds are read against
    if (root) run.root = root;
    // an observed run of THIS check's command (a guardian check's: or its --compact twin, when that is what ran — guardianCompact)
    run.observed = observedStamp(projectDir, null, run, ranBy, [checkProof(it.name, byName.get(it.name), run, projectDir)]);
    if (typeof it.summary === "string" && it.summary.trim()) run.summary = it.summary.slice(0, 2000);
    // 1.29: dev-guardian's gate — its exit code and JSON report (`report`, its stdout; never stored) read into a summary; its own
    // message read from the output: finish --run's raw stderr (`stderr`, CLI only, never stored — the summary's last lines lost
    // node's "Cannot find module" and dev-guardian's "error: …"), else the summary (stderr's last lines, over MCP).
    // 1.30: a run it must not vouch for is refused, all-or-nothing (guardianRefusal: launcher-changed · no-launcher ·
    // report-mismatch · report-missing) — nothing is recorded.
    // (1.45 review 1, FIN-3: past the bound, the launcher's announcements from stderr's first lines first — guardianStderr)
    const output = ranBy === "cli" && typeof it.stderr === "string" ? guardianStderr(it.stderr, GUARDIAN_STDERR_MAX) : typeof it.summary === "string" ? it.summary : "";
    const guardian = isGuardianCheck(it.name, byName.get(it.name))
      ? guardianRecord(projectDir, dir, byName.get(it.name), run.exitCode, typeof it.report === "string" ? it.report : null, output,
        ranBy === "cli" && it.diffBaseUncommitted === true, ranBy === "cli" && it.diffBaseMerged === true) : null; // (1.33: finish --run's own word — the base it passed contains HEAD; FIN-1: its start commit went because the base holds HEAD)
    const refused = guardian ? guardianRefusal(guardian, lng) : null;
    if (refused) return { error: P.evidenceItem(i, refused.why), code: refused.code };
    // 1.41: the METRIC lines of a PASSING run's whole output — `finish --run` only (ranBy "cli": `output`, never stored; MCP can't pass
    // it — nested keys are validated), never dev-guardian's gate (its output is a scan report)
    const read = ranBy === "cli" && !guardian && run.exitCode === 0 && (typeof it.output === "string" || Array.isArray(it.output)) ? runMetricsOf(it.output) : null;
    // 1.45: how HEAD stood against the branch the feature merges into when finish --run started (cli/run.js — never from MCP: the
    // schema refuses the key, and the engine keeps it from a CLI run only, as diffBaseUncommitted) — validated (onBaseOf), else none
    const base = ranBy === "cli" ? onBaseOf(it.onBase) : null;
    // (a CLI run's `check` is the command it ran — meta.checks when it started; edited meanwhile, the run reads `changed`)
    runs.push({ name: it.name, check: start ? run.command : byName.get(it.name), run, guardian, read, base });
  }
  const state = readState(projectDir, slug);
  if (state.invalid) return { error: state.invalid };
  const at = start ? start.at : new Date().toISOString();
  const fc = isObj(state.finishChecks) ? state.finishChecks : {};
  // each run is stamped `code` — a hash of the feature's implementing files as they are now (the set the
  // finish baseline records); code edited after the run makes it `code-changed`. No stamp when the walk was capped.
  // `finish --run` passes the stamp taken BEFORE the checks ran.
  const code = start ? start.code : suiteCodeStamp(projectDir, dir);
  for (const r of runs) {
    const prev = Object.prototype.hasOwnProperty.call(fc, r.name) && isRecord(fc[r.name]) ? fc[r.name] : null;
    const run = runOf({ ...r.run, at, cmdRule: CMD_RULE }); // recorded under the command rule (suiteStatus judges it by it)
    const hist = prev && prev.check === r.check && Array.isArray(prev.history) ? prev.history.filter(isRecord) : [];
    fc[r.name] = { ...run, check: r.check, ...(code ? { code } : {}), ...(r.guardian ? { guardian: guardianStored(r.guardian) } : {}),
      ...(r.read && r.read.stored.length ? { metrics: r.read.stored } : {}), ...(r.base ? { onBase: r.base } : {}), // metrics, onBase: the latest run's only
      history: hist.concat([run]).slice(-EVIDENCE_HISTORY) };
  }
  state.finishChecks = fc;
  writeFileAtomic(statePath(dir), JSON.stringify(state, null, 2) + "\n");
  // the observed stamp: suiteChecks[].observed · a guardian check's verdict (stable): here and in suiteChecks[].guardian · 1.41: metrics
  // (the count read), metricsMalformed / metricsLastMalformed / metricsDropped (what the reader could not read)
  return { recorded: runs.map((r) => Object.assign({ name: r.name, exitCode: r.run.exitCode }, r.guardian ? { guardian: r.guardian.verdict } : {}, r.read ? metricResultFields(r.read.read, true) : {})) };
}
// Each project check's standing (spec_finish's suite-evidence blocker, doctor's warn): pass — its latest run exited 0, for
// the command meta.checks names now, at or after the feature's last task activity · no-run · failed · changed (meta.checks'
// command changed since the run, or the run is of another command) · before-last-tick · code-changed (the run's `code` stamp no longer matches
// the feature's implementing files — code edited after the checks ran; a run recorded without a stamp keeps the older rule).
// dir: the feature folder (the stamp is only compared with it). → { items, missing (not pass), invalid, lastActivity }
// · unobserved (only with roadmap.json meta.evidence "observed": a passing run the harness never saw — observed is
// neither true nor "cli").
// judgeFailed (1.48 — spec_finish alone asks): a `failed` item is `current: true` while a PASS of that same run would count now (no tick
// and no edit of the implementing files since, observed where that is asked). The exit code is judged first, so a failed run never turns
// stale by itself: without this a forced execution approval would cover code nobody ran anything on (guardian.js failedRunFacts). The
// other readers do not ask: the answer hashes the implementing files.
function suiteStatus(projectDir, state, dir, judgeFailed) {
  const { checks, invalid } = projectChecks(projectDir);
  const observedOnly = evidenceMode(projectDir) === "observed";
  const last = lastTaskActivity(state);
  const fc = isObj(state.finishChecks) ? state.finishChecks : {};
  let codeNow; // computed once, only when a stamped run needs it: a passing one (judgeFailed: a failed one too)
  const codeChanged = (r) => {
    if (!dir || typeof r.code !== "string") return false;
    if (codeNow === undefined) codeNow = suiteCodeStamp(projectDir, dir);
    return codeNow != null && codeNow !== r.code;
  };
  const items = checks.map(({ name, command }) => {
    const r = Object.prototype.hasOwnProperty.call(fc, name) && isRecord(fc[name]) ? fc[name] : null;
    if (!r || typeof r.command !== "string" || !Number.isInteger(r.exitCode)) return { name, command, status: "no-run" };
    const it = { name, command, exitCode: r.exitCode, at: typeof r.at === "string" ? r.at : null, ranCommand: r.command, ...runOf({ summary: r.summary, ...gitEvidence(r) }) };
    if (r.observed === true || r.observed === false || r.observed === "cli") it.observed = r.observed; // 1.14 F1
    if (isRecord(r.guardian) && typeof r.guardian.verdict === "string") it.guardian = r.guardian; // 1.29: dev-guardian's verdict
    const base = onBaseOf(r.onBase); // 1.45: read through the one validator again — a hand edit, a record merged in
    if (base) it.onBase = base;
    const t = Date.parse(r.at);
    // changed: meta.checks' command changed since the run — or the run was of ANOTHER command (runProvesVerify:
    // `{name: "test", command: "echo ok"}` made check test pass); a run recorded before that rule (no cmdRule stamp —
    // preRuleRun) keeps the pre-1.22 reading (its `check` stamp alone), as a task's run does
    // counts: how a pass of this run reads now
    const counts = () => (last != null && !(Number.isFinite(t) && t >= last) ? "before-last-tick" : codeChanged(r) ? "code-changed"
      : observedOnly && r.observed !== true && r.observed !== "cli" ? "unobserved" : "pass");
    it.status = r.check !== command || (!preRuleRun(r) && !runProvesVerify(r, [checkProof(name, command, r, projectDir)], projectDir)) ? "changed" : r.exitCode !== 0 ? "failed" : counts();
    if (judgeFailed && it.status === "failed" && counts() === "pass") it.current = true;
    return it;
  });
  return { items, missing: items.filter((i) => i.status !== "pass"), invalid, lastActivity: last != null ? new Date(last).toISOString() : null };
}
// 1.45 — the base the project checks ran on. A finish --run evidence item's `onBase` (cli/run.js: engine featureBase's ref + cli/git.js
// baseCompare's facts, measured before the first check) → what finish keeps, or null: the ONE validator, on write (recordFinishChecks)
// and on every read (suiteStatus — a hand edit, a record a merge brought in). ref: refs/heads/<x> or refs/remotes/<x>, x a usable
// branch name (no `..`: never a path out of the refs) · tip, head: full commit ids · behind: an integer ≥ 0, or null (git could not
// count) · conflicts?: strings, each one inert line (guardian.js cleanLine, ≤ 300 characters) — past BASE_CONFLICTS_MAX the rest are
// counted · conflictsMore?: an integer ≥ 0 · unknown?: "partial" (a clone that may fetch lazily: no trial merge) | "git" (git could not
// compute it). Anything else → null: the run reads as measured nowhere. 1.46, two optional fields whose bad value drops the FIELD and
// keeps the record (never quieter than the same record without it): upstream?: {ref: refs/remotes/<x> (x a usable branch name),
// beyond: an integer ≥ 0} (BASE-U) · sameTree?: true only (BASE-M — the base's tip had the checked HEAD's tree).
const BASE_CONFLICTS_MAX = 20;
const BASE_UNKNOWN = ["partial", "git"];
const RE_BASE_REF = /^refs\/(?:heads|remotes)\/(.+)$/;
const RE_UPSTREAM_REF = /^refs\/remotes\/(.+)$/;
function onBaseOf(v) {
  if (!isRecord(v)) return null;
  const m = typeof v.ref === "string" ? RE_BASE_REF.exec(v.ref) : null;
  if (!m || !branchNameOk(m[1])) return null;
  const sha = (x) => typeof x === "string" && RE_GIT_SHA.test(x);
  if (!sha(v.tip) || !sha(v.head) || !(v.behind === null || (Number.isSafeInteger(v.behind) && v.behind >= 0))) return null;
  if (v.conflicts !== undefined && !(Array.isArray(v.conflicts) && v.conflicts.every((x) => typeof x === "string"))) return null;
  if (v.conflictsMore !== undefined && !(Number.isSafeInteger(v.conflictsMore) && v.conflictsMore >= 0)) return null;
  if (v.unknown !== undefined && !BASE_UNKNOWN.includes(v.unknown)) return null;
  const out = { ref: v.ref, tip: v.tip, head: v.head, behind: v.behind };
  const names = (v.conflicts || []).map((x) => cleanLine(x, 300)).filter(Boolean);
  const more = (v.conflictsMore || 0) + Math.max(0, names.length - BASE_CONFLICTS_MAX);
  if (names.length) out.conflicts = names.slice(0, BASE_CONFLICTS_MAX);
  if (more) out.conflictsMore = more;
  if (v.unknown !== undefined) out.unknown = v.unknown;
  const up = isRecord(v.upstream) && typeof v.upstream.ref === "string" ? RE_UPSTREAM_REF.exec(v.upstream.ref) : null;
  if (up && branchNameOk(up[1]) && Number.isSafeInteger(v.upstream.beyond) && v.upstream.beyond >= 0) out.upstream = { ref: v.upstream.ref, beyond: v.upstream.beyond };
  if (v.sameTree === true) out.sameTree = true;
  return out;
}
// finish's base standing (1.45): the PASSING items' onBase records (a failing check is the suite-evidence blocker already — and, 1.48,
// `failedToo`: that blocker waived, every item's: the feature is merged on those runs) against the base's tip NOW, read from the refs
// files (state.js gitRefSha in the common dir finish's one walk found — repoFacts, a value or a function giving it, read only when a
// record exists; null on a reftable repository or an unreadable ref). → null (no such record) |
// { status, ref, tip, runTip, behind, conflicts, conflictsMore, unknown, upstream } — status (stable): behind (a record has behind > 0
// or null and no sameTree: the largest known count is kept, with its conflicts and its unknown) · moved (else: the tip now is readable
// and is neither a record's tip nor that record's head — the feature's own fast-forward into its base makes the tip the checked head:
// not moved; over EVERY record, a sameTree one too) · same-tree (1.46 BASE-M, else: a record whose base tip had the checked HEAD's
// tree — what lands is the checked tree; quiet like current) · current (else). tip: the base's tip now (null: unreadable), runTip:
// the one the run saw; upstream (1.46 BASE-U): the record's {ref, beyond} | null. (`same-tree` is a statement about CONTENT; the
// namesake guardian.js guardianDiffBase's `merged` — HEAD on a base that holds it — is about WHERE the run was: another rule, kept apart.)
function baseStanding(items, repoFacts, failedToo) {
  const recs = (items || []).filter((i) => i && (i.status === "pass" || failedToo) && isRecord(i.onBase)).map((i) => i.onBase);
  if (!recs.length) return null;
  const facts = typeof repoFacts === "function" ? repoFacts() : repoFacts;
  const dir = isRecord(facts) && !facts.reftable && typeof facts.commonDir === "string" ? facts.commonDir : null;
  const seen = new Map();
  const now = (ref) => { if (!seen.has(ref)) seen.set(ref, dir ? gitRefSha(dir, ref) : null); return seen.get(ref); };
  const view = (r, status) => ({ status, ref: r.ref, tip: now(r.ref), runTip: r.tip, behind: r.behind, conflicts: r.conflicts || [],
    conflictsMore: r.conflictsMore || 0, unknown: r.unknown || null, upstream: r.upstream || null });
  const behind = recs.filter((r) => !r.sameTree && (r.behind === null || r.behind > 0));
  if (behind.length) {
    const known = behind.filter((r) => r.behind !== null);
    return view(known.length ? known.reduce((a, b) => (b.behind > a.behind ? b : a)) : behind[0], "behind");
  }
  const moved = recs.find((r) => { const t = now(r.ref); return t != null && t !== r.tip && t !== r.head; });
  if (moved) return view(moved, "moved");
  const same = recs.find((r) => r.sameTree);
  return view(same || recs[0], same ? "same-tree" : "current");
}
// The code a project check run tested: one sha1 over the feature's implementing files — the ACTIVE tasks'
// _Implements:_ set the finish baseline records (baselineFiles: files, folders expanded, globs, inside the project, bounded),
// each file's CRLF-normalized content hash (fileHash; a missing file counts as missing). null when the walk was capped (a
// partial set proves nothing) — the run is then judged by the older rule alone.
function suiteCodeStamp(projectDir, dir) {
  const root = path.resolve(projectDir);
  const tasksText = activeTasks(readIfExists(path.join(dir, "tasks.md")) || "", detectTracks(dir)) || "";
  const { files, truncated } = baselineFiles(root, tasksText);
  if (truncated) return null;
  const h = require("crypto").createHash("sha1");
  for (const rel of files.slice().sort()) h.update(rel + "\u0000" + (fileHash(path.resolve(root, rel)) || "-") + "\n");
  return h.digest("hex");
}
// the stamps of a CLI run taken BEFORE it runs (`done --run` / `finish --run`): { ok, at (now, ISO), code (the
// feature's suiteCodeStamp, or null when the walk was capped) }. They were taken after the run, so an edit made while a long
// run went on read as tested (a code stamp of the edited files; a later `at`).
function runStartStamp(projectDir, name) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  return { ok: true, at: new Date().toISOString(), code: suiteCodeStamp(projectDir, f.dir) };
}
// A runStart the CLI hands back → { at, code } — at: an ISO time not in the future (5 min of skew tolerated), else null (the
// caller's own clock is used).
function runStartOf(rs) {
  if (!isRecord(rs) || typeof rs.at !== "string") return null;
  const t = Date.parse(rs.at);
  if (!Number.isFinite(t) || t > Date.now() + 5 * 60 * 1000) return null;
  return { at: new Date(t).toISOString(), code: typeof rs.code === "string" && /^[0-9a-f]{40}$/.test(rs.code) ? rs.code : null };
}
// "test (latest run failed (exit 1)), guardian (dev-guardian: 2 new finding(s) at or above high — …)" — a failed guardian check
// reads its verdict.
function suiteLabel(items, lng) {
  const P = i18n.msg(lng).projectChecks;
  return items.map((i) => `${i.name} (${i.status === "failed" && isRecord(i.guardian) ? guardianText(i.guardian, lng) : P.status(i)})`).join(", ");
}
// "@1a2b3c4" (+ "-dirty", as git describe writes it) for a run recorded with its commit — the merge summary's evidence tail.
function commitTag(r) {
  return isRecord(r) && typeof r.commit === "string" && r.commit ? "@" + r.commit + (r.dirty === true ? "-dirty" : "") : "";
}
// The merge summary's "Project checks" section: each check with its latest recorded run (or none) and, unless it passes, why.
function suiteSummaryLines(items, lng) {
  const P = i18n.msg(lng).projectChecks;
  return [P.prChecks, ...items.map((i) => {
    const said = isRecord(i.guardian) ? guardianText(i.guardian, lng, true) : oneLine(i.summary); // a guardian check: its verdict (+ its notes, counted)
    const run = i.status === "no-run" ? P.prNoRun : [codeSpan(i.ranCommand || i.command) + " → exit " + i.exitCode, said, commitTag(i)].filter(Boolean).join(" · ");
    return `- ${i.name}: ${run}` + (i.status !== "pass" && i.status !== "no-run" ? ` (${P.status(i)})` : "");
  })];
}
// spec_doctor's B5 checks — warns only: red-green (+tdd, once a task that makes a T-ID green is done) and suite-evidence
// (meta.checks set and every active task done: the finish blocker, shown before finish).
function b5DoctorChecks(projectDir, slug, dir, tracks, lng) {
  const out = [];
  const X = i18n.msg(lng);
  const blocks = taskBlocks(activeTasks(readIfExists(path.join(dir, "tasks.md")) || "", tracks) || "");
  const state = readState(projectDir, slug);
  if (tracks.includes("tdd")) {
    const rg = redGreenGaps(blocks, isRecord(state.evidence) ? state.evidence : {}, projectDir);
    if (rg.greened.length) out.push({ id: "red-green", status: rg.missing.length ? "warn" : "pass", detail: rg.missing.length ? X.redGreen.doctorMissing(rg.missing.join(", ")) : X.redGreen.doctorOk(rg.greened.length) });
  }
  if (blocks.length && blocks.every((b) => b.done)) {
    const s = suiteStatus(projectDir, state, dir);
    if (s.items.length) out.push({ id: "suite-evidence", status: s.missing.length ? "warn" : "pass", detail: s.missing.length ? X.projectChecks.doctorWarn(suiteLabel(s.missing, lng), slug) : X.projectChecks.doctorOk(s.items.length) });
  }
  return out;
}

// `git log` text → commits, newest first as git prints them: { hash, short, date, author, subject, message, files }. Reads
// git's default ("medium") format — `git log --name-only` (or --name-status; with --relative the paths are project-relative)
// — and, when no "commit <sha>" header is present, `git log --oneline` lines (no files then). At most GITLOG_MAX_COMMITS.
const GITLOG_MAX_COMMITS = 5000;
function parseGitLog(text) {
  const lines = String(text == null ? "" : text).replace(/^\uFEFF/, "").split(/\r?\n/);
  const RE_HEAD = /^commit ([0-9a-f]{4,64})(?:\s|$)/i;
  const commits = [];
  const mk = (hash, subject) => ({ hash: hash.toLowerCase(), short: hash.slice(0, 7).toLowerCase(), date: null, author: null, subject, message: subject, files: [] });
  if (!lines.some((l) => RE_HEAD.test(l))) {
    for (const l of lines) {
      const m = l.match(/^([0-9a-f]{4,64})\s+(\S.*)$/i);
      if (m && commits.length < GITLOG_MAX_COMMITS) commits.push(mk(m[1], m[2].trim()));
    }
    return commits;
  }
  let cur = null, part = null, msg = [];
  const close = () => { if (cur) { cur.message = msg.join("\n").trim(); cur.subject = (msg.find((x) => x.trim()) || "").trim(); } };
  for (const l of lines) {
    const h = l.match(RE_HEAD);
    if (h) {
      close();
      cur = null;
      if (commits.length >= GITLOG_MAX_COMMITS) break;
      cur = mk(h[1], "");
      commits.push(cur);
      msg = [];
      part = "head";
      continue;
    }
    if (!cur) continue;
    if (part === "head") {
      if (!l.trim()) { part = "msg"; continue; }
      const kv = headRest(l, /^([A-Za-z][\w-]*):/, false); // /^([A-Za-z][\w-]*):\s*(.*)$/ (headRest: 1.17 H)
      if (kv && /^author$/i.test(kv[1])) cur.author = kv[2].trim();
      else if (kv && /^(?:author)?date$/i.test(kv[1])) cur.date = kv[2].trim();
      continue;
    }
    if (part === "msg" && /^ {4}/.test(l)) { msg.push(l.slice(4)); continue; }
    if (!l.trim()) continue;
    part = "files"; // --name-only "path" · --name-status "M\tpath" / "R100\told\tnew"
    const ns = l.match(/^[ACDMRTUXB]\d*\t(.+)$/);
    let file = (ns ? ns[1].split("\t").pop() : l).trim();
    if (/^".*"$/.test(file)) file = file.slice(1, -1);
    cur.files.push(file.replace(/\\/g, "/").replace(/^(?:\.\/)+/, ""));
  }
  close();
  return commits;
}
// `dev-spec log <feature>` (the CLI feeds it `git log` output; an agent can pass the same text): the commits whose message
// cites each ACTIVE task, plus — +tdd — a red-first check. Conventions (what /spec-commit writes: "Part of .specs/<feature>/
// task #N." · "Makes T-01, T-02 green."): a message cites task N when it names the feature — its slug as a word:
// `.specs/<slug>/`, `feat(<slug>):` … — AND "task #N" / "task N" / "#N" (PT "tarefa N", ES "tarea N"); it cites every task
// whose own text / markers name one of its T-IDs (T-01 = T-1) or AC IDs (US-1.AC-2) — unless the message names another
// feature and not this one (IDs restart in every feature). Red-first: a task with _Makes green: T-xx_ whose first commit
// citing it (by number or by one of those T-IDs) is OLDER than the first commit touching a test file that names T-xx (the
// trace --code scan of this feature's plan) — or when no commit read touches one — gets a warning. opts.max: the window the
// log was read with (a full window means older commits were not read: an order that can't be known is `outside-window`).
function taskCommits(projectDir, name, logText, opts = {}) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  const { slug, dir } = f;
  const tasksText = readIfExists(path.join(dir, "tasks.md"));
  if (tasksText == null) return { ok: false, error: errs(projectDir, slug).tasksMissing(slug) };
  const lng = featureLang(projectDir, slug);
  const G = i18n.msg(lng).gitLog;
  const tracks = detectTracks(dir);
  const blocks = taskBlocks(activeTasks(tasksText, tracks) || "");
  const commits = parseGitLog(logText);
  // a feature started on its own branch (create --branch) recorded the commit it started from, and the CLI reads
  // `git log <commit>..HEAD` — a log handed in (spec_log {gitLog}, `log <f> -`) is read the same way: cut at that commit when it holds
  // it (it and every commit after it in the newest-first list are older work), and labelled `since` either way (spec_log's description
  // names the range). opts.since: what the CLI read — {base, commit} the range, null the whole log on purpose (git no longer knows it).
  let since = isObj(opts.since) && typeof opts.since.commit === "string" && opts.since.commit ? { base: typeof opts.since.base === "string" ? opts.since.base : null, commit: opts.since.commit } : null;
  if (opts.since === undefined) {
    const rec = featureBranchRecord(readState(projectDir, slug));
    if (rec && rec.commit) {
      since = { base: rec.base, commit: rec.commit };
      const at = commits.findIndex((c) => c.hash.length >= 7 && (rec.commit.startsWith(c.hash) || c.hash.startsWith(rec.commit)));
      if (at !== -1) commits.splice(at);
    }
  }
  const truncated = commits.length >= GITLOG_MAX_COMMITS || (Number.isInteger(opts.max) && commits.length >= opts.max); // the parser's cap is a window too
  const wordRe = (s) => new RegExp("(?<![\\p{L}\\p{N}_-])" + s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\p{N}_-])", "iu");
  const self = wordRe(slug);
  const others = featureDirs(projectDir).map((d) => d.slug).filter((s) => s !== slug).map(wordRe);
  const RE_NUM = /(?<![\p{L}\p{N}_])(?:tasks?|tarefas?|tareas?)\s*(?:#\s*)?(\d+)(?!\d)|(?<![\p{L}\p{N}_#&/])#(\d+)(?!\d)/giu; // \s*(?:#\s*)?: \s*#?\s* was quadratic on a blank run
  const info = blocks.map((b) => {
    const prose = taskProse(b).join(" ");
    return { b, tids: new Map([...extractTestIds(prose)].map((id) => [tKey(id.slice(2)), id])), acs: extractAcIds(prose),
      green: [...extractTestIds(taskMarkers(b)["makes green"].join(" "))], commits: [] };
  });
  let citing = 0;
  commits.forEach((c, idx) => {
    const text = c.message || c.subject;
    const mine = self.test(text);
    const foreign = !mine && others.some((re) => re.test(text));
    const nums = new Set(mine ? [...text.matchAll(RE_NUM)].map((m) => parseInt(m[1] || m[2], 10)) : []);
    const tids = new Set(foreign ? [] : [...extractTestIds(text)].map((id) => tKey(id.slice(2))));
    const acs = foreign ? new Set() : extractAcIds(text);
    let cites = false;
    for (const t of info) {
      const byNumber = nums.has(t.b.number);
      const tkeys = [...t.tids.keys()].filter((k) => tids.has(k));
      const acIds = [...t.acs].filter((a) => acs.has(a));
      if (!byNumber && !tkeys.length && !acIds.length) continue;
      t.commits.push({ idx, byNumber, tkeys, via: [...(byNumber ? ["#" + t.b.number] : []), ...tkeys.map((k) => t.tids.get(k)), ...acIds] });
      cites = true;
    }
    if (cites) citing++;
  });
  const ref = (i) => (i < 0 ? null : { hash: commits[i].hash, short: commits[i].short, subject: commits[i].subject, date: commits[i].date });
  // Red-first (+tdd): test files are found once, by the trace --code scan of this feature's plan.
  const redFirst = [];
  let testFiles = null;
  const fold = (s) => (FOLD_CASE ? s.toLowerCase() : s);
  for (const t of tracks.includes("tdd") ? info.filter((x) => x.green.length) : []) {
    if (!testFiles) {
      const tc = traceTestCode(projectDir, dir, planIdText(readIfExists(path.join(dir, "test-plan.md")) || ""), new Set(), opts.scan);
      testFiles = new Map(Object.entries(tc.testsInCode).map(([id, files]) => [tKey(id.slice(2)), files]));
    }
    const keys = t.green.map((id) => tKey(id.slice(2)));
    const files = [...new Set(keys.flatMap((k) => testFiles.get(k) || []))];
    const strong = t.commits.filter((c) => c.byNumber || c.tkeys.some((k) => keys.includes(k)));
    const first = strong.length ? Math.max(...strong.map((c) => c.idx)) : -1; // newest first: the oldest has the highest index
    const want = new Set(files.map(fold));
    let testIdx = -1;
    commits.forEach((c, i) => { if (c.files.some((p) => want.has(fold(p)))) testIdx = i; });
    // A full window hides the older commits: the first commit of either side may be older than what was read — no order is known.
    const status = !files.length ? "no-test-file" : first < 0 ? "no-task-commit" : truncated ? "outside-window" : testIdx < 0 ? "test-not-committed" : first > testIdx ? "impl-first" : "ok";
    redFirst.push({ task: t.b.number, tests: t.green, status, taskCommit: ref(first), testCommit: ref(testIdx), testFiles: files });
  }
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  const lines = [G.head(slug, commits.length, citing, truncated)];
  // since {base, commit} — the log read from the feature's start (`git log <commit>..HEAD`: its branch record), above
  if (since) lines.push(i18n.msg(lng).branch.logSince(since.base, since.commit.slice(0, 7)));
  for (const t of info) {
    const list = t.commits.slice(0, 5).map((c) => G.commitRef(commits[c.idx].short, cut(commits[c.idx].subject, 60), c.via.join(", ")));
    if (t.commits.length > 5) list.push(G.more(t.commits.length - 5));
    lines.push(G.taskLine(t.b.number, cut(cleanTaskText(t.b.text), 60), t.b.done, list.length ? list.join("; ") : G.noCommit));
  }
  const warnings = [];
  for (const r of redFirst) {
    const tests = r.tests.join(", ");
    const files = r.testFiles.slice(0, 3).join(", ");
    if (r.status === "impl-first") warnings.push(G.implFirst(r.task, tests, r.taskCommit.short, r.testCommit.short, files));
    else if (r.status === "test-not-committed") warnings.push(G.testNotCommitted(r.task, tests, r.taskCommit.short, files));
    else lines.push("  · " + G.redFirstStatus(r.task, tests, r.status));
  }
  warnings.forEach((w) => lines.push("  ▲ " + w));
  if (!citing) lines.push(G.conventions(slug));
  return {
    ok: true, feature: slug, lang: lng, commits: commits.length, truncated, citing, ...(since ? { since } : {}),
    tasks: info.map((t) => ({ number: t.b.number, text: t.b.text, done: t.b.done,
      commits: t.commits.map((c) => ({ hash: commits[c.idx].hash, short: commits[c.idx].short, subject: commits[c.idx].subject, date: commits[c.idx].date, via: c.via })) })),
    redFirst, warnings, lines,
  };
}
// "#1, #3 (latest run failed)" — localized reasons for doctor / spec_finish (no-evidence needs none).
function unverifiedLabel(vs, lang) {
  const R = i18n.msg(lang).evidenceGate.reason;
  const label = (d) => (d.specChanged ? i18n.msg(lang).impact.staleSpec : d.unticked ? i18n.msg(lang).undo.label : R[d.reason] || d.reason);
  return vs.unverifiedDetail.map((d) => "#" + d.number + (d.reason === "no-evidence" ? "" : ` (${label(d)})`)).join(", ");
}
// stale-evidence because the spec changed (spec_impact --reopen marked this task's own record), not because the
// record belongs to another task / an earlier _Verify:_ — the reason code stays stale-evidence either way.
function specChangedSince(evidence, block, dup, reason) {
  if (reason !== "stale-evidence") return false;
  const own = ownEvidence(evidence, block, dup);
  return isRecord(own) && own.stale === true && own.staleBy !== "undo";
}
// stale-evidence because the task was unticked after this record (spec_complete_task {undo}: staleBy "undo") — the
// same code, its own label (undo.label): a re-tick needs a new run.
function untickedSince(evidence, block, dup, reason) {
  if (reason !== "stale-evidence") return false;
  const own = ownEvidence(evidence, block, dup);
  return isRecord(own) && own.stale === true && own.staleBy === "undo";
}

module.exports = { normalizeEvidence, placeholderCommand, taskStamp, isRecord, evidenceRecords, ownRecord, movedEvidence, ownEvidence,
  taskVerification, EVIDENCE_HISTORY, EVIDENCE_OTHERS, storeEvidence, stateEvidence, verificationStatus, RE_ANSI,
  summarizeRunOutput, windowsShellFailure, isWslLauncher, isPwshShell, resolveRunShell, pwshOption, posixShellSyntax,
  posixPwshScript, verifyPipeMasked, commandHasControl, controlVisible, verifyControls, verifyPipes, expectsFail,
  unknownExpectValues, CANT_RUN_OUTPUT, RE_ASSERTION_RAN, RE_PESTER_FAILED, RE_PESTER_NOT_RUN, pesterRan, couldNotRunOutput,
  vacuousRun, RE_PWSH_PARSE_FAILURE, pwshParseFailure, runsPwsh, crashExit, isRedRun, redProof, expectFailRun,
  expectFailRefusal, expectFailResult, gitEvidence, OBSERVED_MAX_BYTES, evidenceMode, evidenceTracked, evidenceRule, evidenceModeInput,
  setEvidenceMode, observedRun, observedAny, observedStamp, stripCdPrefix, runRootStamp, proofIncomplete, runProvesVerify,
  observeRun, observedNorm, observedBodies, projectChecks, checksInput, checksPlanError, writeChecks, recordFinishChecks,
  appendLog, readLogTail, validCheckName, // 1.41 friction.js: the one appender and tail reader of the .execution/ logs, a check-shaped name
  validCheckCmd, observedLineOk, // 1.54 after.js: a project check's command as projectChecks reads it, an observed line as the trim keeps it
  fastCheckOf, fastCheckInput, fastPlan, setFastCheck, fastCheckStatus, fastCheckOffer, fixerCommand, // 1.36 the fast check (meta.fastCheck)
  suiteStatus, runStartStamp, runStartOf, suiteLabel, commitTag, suiteSummaryLines, b5DoctorChecks, parseGitLog, taskCommits,
  unverifiedLabel, specChangedSince, untickedSince,
  onBaseOf, baseStanding, // 1.45 the base the project checks ran on: a run's onBase validated, finish's standing
  __link };
