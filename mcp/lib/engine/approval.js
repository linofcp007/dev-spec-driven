"use strict";

/**
 * dev-spec-driven engine — the approval guard's decision over one PreToolUse payload (approvalGuardDecision, pure):
 * an agent's approval or guard-down action, through the CLI, an MCP tool, an edit or a shell command followed through its cds, variables
 * and child shells (shellApprovalActions), and the edit guard's shell targets (shellWriteTargets).
 * Split out of guards.js in 1.53, line for line (a file Semgrep reads within its time limit).
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const path = require("path");
const i18n = require("../i18n.js");
const { CLI_SWITCHES, approvalPlain, isGitWord, RE_APPROVAL_MCP, mcpPathArgs: approvalPathArgs, isMcpFileTool, trimSlashEnd, editTargets: approvalEditTargets,
  RE_APPROVAL_VERB } = require("../probe.js"); // load time
const { countReads } = require("./shell-lex.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let APPROVAL_GATED_TRACKS, shellCommandWords, approvalCandidateOn, approvalReadBefore, ownSegs, programAt, APPROVAL_SHELL_DEPTH, APPROVAL_SHELLS,
  approvalShellMode, RE_BASH_GROUP_WORD, APPROVAL_COMMAND_MAX, APPROVAL_STDIN_RUNTIMES, APPROVAL_WRAPPERS, APPROVAL_OPTION_VALUES, isDevSpecWord,
  APPROVAL_SHELL_TOOLS, APPROVAL_ASK_WHYS, APPROVAL_EDIT_TOOLS, RE_APPROVAL_VAR_WORD, devSpecGlob, APPROVAL_TEXT_PROGRAMS; // shell-lex.js
let lowersApprovalGuard, approvalGuardInput, guardInput; // guards.js
let approvalGuardedFile, approvalProgram, devSpecWordAt, specsWriteActions, leadFolder; // shell-git.js
let shellWork, APPROVAL_CHILD_SEG, shellSegOps, cmdBare, cmdIfWords, sameWords, cmdGluedShell, psAssignForms, psAssigned, psGluedAssign, shellBuilt,
  SHELL_VAR, shellVarText, shellVarNames, shellLoopText, braceExpand, braceAny, SHELL_ANY, shellPathFacts, psListHeld, psLoopList, RE_PS_GROUP_HEAD,
  psStrings, cmdFor, cmdChain, psParams, SHORT_DISK_PATHS, APPROVAL_CHILD_WORK, APPROVAL_TRACK_WORK, shellDown, shellGlob; // shell-files.js
let wholeWords, RE_SAME_SHELL, noteTested, noteWhole, RE_AWAY, foldTexts, holdWhole, listedWhole, wholeCd, shellOpPaths, shellFolderHolds, removedFolders,
  wholeTakes, readingsOf; // shell-folders.js
let psListed, markOf; // shell-folders.js · shell-values.js
let arrayGiven, psSpelled, heldScripts, noteValues, bashSpelled, definitions, calledBody, keepNames, noteKin, noteFlow; // shell-values.js
let reachTakes, listedItems, ownBounds; // shell-reach.js
let byMore, NESTED, opArguments, noteWas, noteBranch, enterBranches, leaveBranches; // shell-more.js
let noteCarried, isLoose, heldCli, onlyChecks, spokenIn, saysItself; // shell-carried.js
let bashRunsHere; // bash-plain.js
let cdLooked; // shell-folders.js
let psDriveValue; // shell-values.js
let onlyReads; // ps-reads.js
let withoutLeftOut; // left-out.js
let isObj, userDefaults, approvalRolesFrom, own, validateApprovalRoles, checksInput, parseApprovalRolesText, guardianChecks, evidenceModeInput, pwshOption,
  GUARDIAN_COMMAND, guardianShellActions, guardianGuardFilter, normalizeLang;
function __link(E) { ({ psDriveValue, cdLooked, bashRunsHere, noteCarried, isLoose, onlyReads, withoutLeftOut, heldCli, onlyChecks, spokenIn, saysItself, byMore, NESTED, opArguments, noteWas, noteBranch, enterBranches, leaveBranches, arrayGiven, psListed, heldScripts, markOf, psSpelled, noteValues, bashSpelled, definitions, calledBody, keepNames, noteKin, noteFlow, ownBounds, reachTakes, listedItems, APPROVAL_GATED_TRACKS, shellCommandWords, approvalCandidateOn, approvalReadBefore, ownSegs, programAt, APPROVAL_SHELL_DEPTH, APPROVAL_SHELLS,
  approvalShellMode, RE_BASH_GROUP_WORD, APPROVAL_COMMAND_MAX, APPROVAL_STDIN_RUNTIMES, APPROVAL_WRAPPERS, APPROVAL_OPTION_VALUES, isDevSpecWord,
  APPROVAL_SHELL_TOOLS, APPROVAL_ASK_WHYS, APPROVAL_EDIT_TOOLS, RE_APPROVAL_VAR_WORD, devSpecGlob, APPROVAL_TEXT_PROGRAMS, lowersApprovalGuard,
  approvalGuardInput, guardInput, approvalGuardedFile, approvalProgram, devSpecWordAt, specsWriteActions, leadFolder, shellWork, APPROVAL_CHILD_SEG, shellSegOps,
  cmdBare, cmdIfWords, sameWords, cmdGluedShell, psAssignForms, psAssigned, psGluedAssign, shellBuilt, SHELL_VAR, shellVarText, shellVarNames,
  shellLoopText, braceExpand, braceAny, SHELL_ANY, shellPathFacts, psListHeld, psLoopList, RE_PS_GROUP_HEAD, psStrings, cmdFor, cmdChain, psParams,
  SHORT_DISK_PATHS, APPROVAL_CHILD_WORK, APPROVAL_TRACK_WORK, shellDown, shellGlob, wholeWords, RE_SAME_SHELL, noteTested, noteWhole, RE_AWAY, foldTexts,
  holdWhole, listedWhole, wholeCd, shellOpPaths, shellFolderHolds, removedFolders, wholeTakes, readingsOf, isObj, userDefaults, approvalRolesFrom, own,
  validateApprovalRoles, checksInput, parseApprovalRolesText, guardianChecks, evidenceModeInput, pwshOption, GUARDIAN_COMMAND, guardianShellActions,
  guardianGuardFilter, normalizeLang } = E); }

const approvalStr = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
const approvalTruthy = (v) => v === true || (typeof v === "string" && !/^(?:false|0|no|off)$/i.test(v.trim()));
// Track words (`tdd`, `+ai`, 'sec,tdd', '+sec +AI' — spec_add_track's `track`, add-track's positionals and --tracks) → the gated ones
// among them (APPROVAL_GATED_TRACKS), in the order given, once each.
function approvalGatedTracks(list) {
  const out = [];
  for (const v of list) for (const t of String(v == null ? "" : v).split(/[\s,]+/)) {
    const n = t.replace(/^\+/, "").toLowerCase();
    if (APPROVAL_GATED_TRACKS.includes(n) && !out.includes(n)) out.push(n);
  }
  return out;
}
// The edit guard's strength (meta.guard), weakest first: off < on < scope < tests (1.36: tests — scope plus protected tests).
const GUARD_LEVELS = [false, true, "scope", "tests"];
const guardRank = (g) => Math.max(0, GUARD_LEVELS.indexOf(g));
const guardName = (g) => (g === "scope" || g === "tests" ? g : g === true ? "on" : "off");
// spec_init / `init` settings → the GUARD-DOWN actions among them (what weakens a protection the approval guard stands for;
// raising or adding is never one). ch = { approvalGuard, evidence, stopCheck, guard, roles (a validated map), checks ({name:
// command | ""}) } — the values the call would set; meta = the project's roadmap.json meta, or undefined when it can't be read
// (then every change that COULD weaken counts — fail closed).
function initGuardDowns(ch, level, meta) {
  const known = isObj(meta);
  const m = known ? meta : {};
  const out = [];
  if (ch.approvalGuard && lowersApprovalGuard(ch.approvalGuard, level)) out.push({ setting: "approvalGuard", from: level, to: ch.approvalGuard });
  if (ch.evidence === "reported" && (!known || m.evidence === "observed")) out.push({ setting: "evidence", from: known ? "observed" : null, to: "reported" });
  if (ch.stopCheck === false && (!known || m.stopCheck !== false)) out.push({ setting: "stopCheck", from: known ? "on" : null, to: "off" });
  if (ch.guard !== undefined) {
    // the EFFECTIVE level (1.36): meta.guard, else the user's DEV_SPEC_GUARD_DEFAULT — `init --guard scope` under a default of tests
    // lowers it as surely as from a meta.guard of tests
    const cur = !known ? null : m.guard === undefined ? userDefaults().guard || false : GUARD_LEVELS.includes(m.guard) ? m.guard : false;
    if (cur === null ? ch.guard !== "tests" : guardRank(ch.guard) < guardRank(cur)) out.push({ setting: "guard", from: cur === null ? null : guardName(cur), to: guardName(ch.guard) });
  }
  if (ch.roles) {
    const cur = known ? approvalRolesFrom(m.approvalRoles) : null;
    const removed = cur ? Object.entries(cur).flatMap(([ph, rs]) => rs.filter((r) => !(own(ch.roles, ph) ? ch.roles[ph] : []).includes(r)).map((r) => ph + "=" + r)) : null;
    if (!cur || removed.length) out.push({ setting: "roles", to: ch.roles, removed });
  }
  if (ch.checks) {
    for (const [name, command] of Object.entries(ch.checks)) {
      const cur = !known ? null : isObj(m.checks) && own(m.checks, name) && typeof m.checks[name] === "string" ? m.checks[name] : undefined;
      if (command === "" ? cur !== undefined : cur === null || (typeof cur === "string" && cur.trim() !== command.trim())) out.push({ setting: "check", name, to: command === "" ? null : command });
    }
  }
  return out.map((a) => Object.assign({ kind: "guard-down" }, a));
}
// spec_init {approvalRoles} / {checks} → what they would set (the engine's own validation — a refused value changes nothing).
function initRolesInput(v) {
  if (v === undefined || v === null) return undefined;
  const r = validateApprovalRoles(v, "en");
  return r.ok ? r.map : undefined;
}
function initChecksInput(v) {
  const nc = checksInput(v, "en");
  if (!nc || nc.error) return undefined;
  const out = {};
  for (const k of nc.remove) out[k] = "";
  return Object.assign(out, nc.set);
}
const GUARD_SETTINGS = ["approval-guard", "evidence", "guard", "stop-check", "roles", "guardian"]; // (init's options that may lower a guard; the first two take a value: none behind them is PowerShell's `--approval-guard (…)`)
// The words after the CLI's script → the approvals / guard-down actions it would record ([] = none). Read twice: with the CLI's
// value flags (a `--flag` that is no switch takes the next word), then with every flag as a switch — `approve` is found either way.
function cliApprovalAction(args, level, meta) {
  for (const valueFlags of [true, false]) {
    const pos = [];
    const fl = Object.create(null);
    const checkVals = []; // --check is repeatable (init --check name=cmd)
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === "--") { pos.push(...args.slice(i + 1)); break; }
      const m = /^--([A-Za-z][\w-]*)(?:=([\s\S]*))?$/.exec(a);
      if (!m) { pos.push(a); continue; }
      const k = m[1].toLowerCase();
      if (m[2] !== undefined) fl[k] = m[2];
      else if (valueFlags && !CLI_SWITCHES.has(k) && args[i + 1] !== undefined && !/^--[A-Za-z]/.test(args[i + 1])) fl[k] = args[++i];
      else fl[k] = true;
      if (k === "check") checkVals.push(fl[k]);
    }
    if (approvalTruthy(fl.help)) return []; // `<command> --help` prints the help and runs nothing
    const cmd = String(pos[0] || "").toLowerCase();
    const base = { source: "cli", project: approvalStr(fl.project) };
    if (cmd === "approve") {
      return [Object.assign({ kind: "approve", feature: approvalStr(pos[1]), phase: approvalStr(pos[2]), through: approvalStr(fl.through),
        role: approvalStr(fl.role), by: approvalStr(fl.by), force: approvalTruthy(fl.force) }, approvalExtras(approvalTruthy(fl.revoke), fl.reason, fl.expires), base)];
    }
    // `feature remove <name>` without --yes only previews what it would delete.
    if (cmd === "feature" && String(pos[1] || "").toLowerCase() === "remove" && approvalTruthy(fl.yes)) return [Object.assign({ kind: "remove", feature: approvalStr(pos[2]) }, base)];
    // `feature unprotect <name> <file> --reason "…"` (1.36 guard tests): lifting a protected test's protection is the user's decision;
    // so is `feature protect <name> <file> --accept --reason "…"` (1.36.0 review 3): accepting its current content
    const sub = cmd === "feature" ? String(pos[1] || "").toLowerCase() : "";
    if (sub === "unprotect" || (sub === "protect" && fl.accept !== undefined && approvalTruthy(fl.accept))) {
      return [Object.assign({ kind: "guard-down", setting: sub === "unprotect" ? "unprotect" : "accept", feature: approvalStr(pos[2]),
        file: approvalStr(pos[3] !== undefined ? pos[3] : fl.file), reason: approvalStr(fl.reason) }, base)];
    }
    // `merge-state <base> <ours> <theirs> [<path>]` — git's merge driver — writes its merge into <ours>: run by an
    // agent on a .state.json (its approvals) or on .specs/roadmap.json (this guard), it is a hand edit of them. Git runs the driver
    // inside `git merge` on its own temp files (never through the Bash tool); --install / --uninstall / --check write no state.
    if (cmd === "merge-state" && pos.length >= 4 && fl.install === undefined && fl.uninstall === undefined && fl.check === undefined) {
      const h = approvalGuardedFile(pos[2]);
      if (h && h.setting !== "observed") return [Object.assign({ kind: "guard-down", setting: h.setting }, h.setting === "state" ? { feature: h.feature || null } : {}, base)];
    }
    // `add-track <feature> <track…> --remove` turning off +tdd / +ai drops the gates they carry.
    if (cmd === "add-track" && approvalTruthy(fl.remove)) {
      const tracks = approvalGatedTracks(pos.slice(2).concat(typeof fl.tracks === "string" ? [fl.tracks] : []));
      if (tracks.length) return [Object.assign({ kind: "guard-down", setting: "track", feature: approvalStr(pos[1]), tracks }, base)];
    }
    if (cmd === "init") {
      const onOff = (v) => { const s = typeof v === "string" ? v.trim().toLowerCase() : ""; return ["on", "true", "yes", "1"].includes(s) ? true : ["off", "false", "no", "0"].includes(s) ? false : s === "scope" ? "scope" : undefined; };
      const rolesText = typeof fl.roles === "string" ? parseApprovalRolesText(fl.roles, "en") : undefined;
      // A --check without name= makes the CLI stop before anything is written: no check changes then. --guardian [on|off] (a bare
      // one is on — 1.29) adds / removes the check `guardian` on top: removing it, or replacing another command there, is a guard-down.
      const checkMap = checkVals.length && checkVals.every((v) => typeof v === "string" && v.indexOf("=") > 0)
        ? Object.fromEntries(checkVals.map((v) => [v.slice(0, v.indexOf("=")).trim(), v.slice(v.indexOf("=") + 1)])) : undefined;
      const gv = fl.guardian === true ? true : onOff(fl.guardian);
      const checks = initChecksInput(guardianChecks(checkMap, gv === true || gv === false ? gv : undefined));
      const stop = onOff(fl["stop-check"]);
      const acts = initGuardDowns({ approvalGuard: approvalGuardInput(fl["approval-guard"]), evidence: evidenceModeInput(fl.evidence),
        stopCheck: stop === false ? false : undefined, guard: onOff(fl.guard), roles: rolesText && !rolesText.error ? initRolesInput(rolesText) : undefined, checks }, level, meta);
      if (acts.length) return acts.map((a) => Object.assign(a, base));
      // (1.58) a guard's setting the text does not give — `--approval-guard $L`, `--guard "$(cat f)"`, `init $O` —: the user is asked
      const unread = (v) => typeof v === "string" && (v === "" || /\$[\w{(@*#?!]|`|%\w+%|^@[A-Za-z_]/.test(v));
      if (valueFlags && (GUARD_SETTINGS.some((k, i) => unread(fl[k]) || (i < 2 && fl[k] === true)) || checkVals.some((v) => unread(v) && !v.includes("=")) || pos.slice(1).some(unread))) return [{ kind: "unreadable", why: "unparsed", source: "shell" }];
    }
  }
  return [];
}
// Every approval / guard-down action a shell command runs (each simple command; the scripts of bash -c / cmd /c / pwsh -Command
// …, of a heredoc / here-string fed to a shell; a write to .specs/roadmap.json).
// + the UNQUOTED forms — `cmd /c node cli\dev-spec.js approve …`, `pwsh -Command node cli/dev-spec.js approve …`
// (the words after cmd's /c /k /r or pwsh / powershell's -Command / -c, joined: restScript), `Start-Process node -ArgumentList
// 'cli/dev-spec.js','approve',…` (startProcessLine), `find … -exec node cli/dev-spec.js approve … ;` (findExecActions), and the
// wrappers winpty / flock (+ `flock … -c "…"`, `script -c "…"`) — all allowed at deny before. One simple command's nested
// actions are deduplicated (a quoted script is read both as a word and as the joined rest).
// ctx — { vars, cwd } — carries what the command set before each simple command (a variable assigned, a `cd`) into
// the reading of its paths, and `collect` (shellWriteTargets — the edit guard) receives every file operation, nested scripts included
// (read whatever they name). Text fed to a shell as its script (a pipe, a process substitution, xargs → sh -c) is read as that shell's
// script when it is visible, else it is unreadable (why "fed": ask). PowerShell's `node <cli> @('approve', …)`: the array's elements.
// (1.51) what a reading tracks, in one word: it changes when a cd, a variable, a loop, a read or a function changed it (setN: shellTrack's
// set / loop count their writes) — the first reading notes (kids) a child that changed it, and only then is the command read a second time
const shellStateSig = (c) => JSON.stringify([c.cwd, !!c.lost, c.setN || 0, c.unseen ? c.unseen.size : 0, c.defs ? c.defs.size : 0]);
// (1.51) a copy of what a reading tracks (cwd, variables, …), for the second reading alone — charged to ITS work count (review 1,
// R1-PRE-09: 2 an entry against its own bound, APPROVAL_CHILD_WORK — about what an entry copied costs beside a segment read); null past it
function shellStateCopy(c) {
  shellStateCopy.reads++; // (the copies asked for — a count, in-process only: none past the second reading's bound)
  if (c.workOut || !shellWork(c, 2 * (Object.keys(c.vars).length + (c.unseen ? c.unseen.size : 0)))) return null; // (past the bound: no count either)
  const dict = (o) => o && Object.assign(Object.create(null), o), set = (x) => x && new Set(x);
  return { cwd: c.cwd, lost: c.lost, vars: dict(c.vars), unseen: set(c.unseen), arrays: dict(c.arrays), defs: set(c.defs), loops: dict(c.loops), ...(c.wholes ? { folds: dict(c.folds), tested: dict(c.tested), kin: dict(c.kin), outs: set(c.outs), lists: set(c.lists), dirs: c.dirs && c.dirs.slice(), prev: c.prev, args: c.args, cwds: c.cwds, alias: dict(c.alias), splat: dict(c.splat), carry: c.carry && new Map(c.carry) } : {}) };
}
countReads(shellStateCopy);
const RE_PS_MADE = /(?:\[(?:[\w.]+\.)?scriptblock\]::create|\.(?:newscriptblock|invokescript|addscript))$/i;
const RE_ASIDE = /^(?:nohup|setsid|start-(?:thread)?job|sajb|start-process|saps|start)$/; // (1.57: what runs on behind the call)
function shellApprovalActions(command, level, depth, mode, meta, ctx) {
  const out = [];
  const c = ctx || { vars: Object.create(null), cwd: "" };
  const values = c.wholes && c.wholes.values; // (1.53: the pass that reads what the words stand for)
  if (values) command = definitions(mode === "ps" ? psSpelled(String(command), c) : mode === "bash" ? bashSpelled(String(command), c) : String(command), mode, c); // (1.53)
  const segs = shellCommandWords(command, mode, !c.collect);
  if (values && segs.tooDeep) c.wholes.reachOver = true; // (nested deeper than the lexer reads)
  const more = byMore(c), branch0 = more ? enterBranches(c) : null; // (1.57: the third reading)
  const namesCli = /dev-?spec/i.test(approvalPlain(command));
  // (review 4) a script read inside the command — `bash -c '…'`, eval's text, what a shell is fed — where Bash 5.3 runs a command in the shell itself, as at the top
  // — a here-document a shell is fed too, which the lexer reads in place (`bash <<'EOF'` …)
  // — and, in either shell, a command name given a meaning no reading follows (redefines)
  if (!c.wholes && !c.collect && redefines(command, mode, segs)) out.push({ kind: "unreadable", why: "redefined", source: "shell" });
  // (review 5) a script read inside the command in the whole reading too — its value put in (`x=': ${ cd .specs; }; …'; eval "$x"`) —, and an
  // unquoted here-document's body as the shell it feeds gets it: `\$` a `$` (`bash <<EOF` + `: \${ cd .specs; }`)
  const fedRuns = (d) => typeof d.body === "string" && (bashRunsHere(d.body) || (!d.quoted && d.body.includes("\\$") && bashRunsHere(d.body.replace(/\\([$`\\])/g, "$1"))));
  // … and (review 5) one a value holds or a text builds, where the text reads text again (eval, source, a shell): `x=': ${ cd .specs; }'; eval "$x"`,
  // `D='$'; bash -c ": $D{ cd .specs; }"`, `printf ': \x24{ cd .specs; }' | bash` — Bash 5.3's opener anywhere, written, after a name or as an escape
  const heldRuns = depth === 0 && !c.wholes && RE_RUNS_HELD.test(String(command)) && RE_REREADS.test(approvalPlain(String(command))) && /\.specs|dev-?spec/i.test(approvalPlain(String(command)));
  if (mode === "bash" && !c.collect && (heldRuns || (depth > 0 && bashRunsHere(String(command))) || (!c.wholes && segs.some((s) => s.stdinShell === "bash" && (s.docs || []).some(fedRuns))))) out.push({ kind: "unreadable", why: "runsHere", source: "shell" });
  // (1.51) a reading added on the same text again: from a copy of the state the first one started in (s0), no file-system question at all
  // (a short name by its rule alone, no folder kept for the decision's end), on the work the first had (w0) — then the state and the work
  // that one left (w1: past the bound it is too long, refused, as before)
  const stateOf = () => ({ cwd: c.cwd, lost: c.lost, vars: c.vars, unseen: c.unseen, arrays: c.arrays, defs: c.defs, loops: c.loops, disk: c.disk, moreDisk: c.moreDisk, later: c.later, laterMore: c.laterMore, produced: c.produced });
  const copyOf = (o) => Object.assign(o, { vars: o.vars && Object.assign(Object.create(null), o.vars), unseen: o.unseen && new Set(o.unseen), arrays: o.arrays && Object.assign(Object.create(null), o.arrays), defs: o.defs && new Set(o.defs), loops: o.loops && Object.assign(Object.create(null), o.loops) });
  // (1.53: what the folders' reading spent on bounds of their own too — ownBounds)
  const spentOf = () => (c.wholes && c.wholes.spent ? { ...c.wholes.spent } : null);
  const again = (s0, w0, p0, f) => { const end = stateOf(), w1 = c.work || 0, p1 = spentOf(); Object.assign(c, s0, { disk: null, moreDisk: null, later: null, laterMore: null, work: w0 }); if (p1) c.wholes.spent = p0 || {}; f(); c.work = w1; if (p1) c.wholes.spent = p1; Object.assign(c, end); };
  // (review 1, R1-PS-06) or a script that names a cmd.exe for loop's variable whose value is held (a `cmd /c` in its body): woken by
  // that value — the reading puts it in where it is removed (shellLoopText); nothing is read or spent here but the names
  const loopHeld = (script) => !!c.loops && [...new Set(String(script).match(/%%?(?:~[a-z]*)?[a-z](?![\w%])/gi) || [])].some((v) => { const k = "cmd:%" + v.slice(-1).toLowerCase(); return own(c.loops, k) && approvalCandidateOn(c.loops[k], c.win); });
  const want = (script) => !!script && (c.collect || c.wholes ? true : approvalCandidateOn(script, c.win) || loopHeld(script));
  // A nested script's actions. (1.49) Those only the wider pre-check takes (approvalReadBefore says no) were not read before: what one sets —
  // its cd, its variables — must not change how the REST of the command is read, so each gets a copy of the state (counted, with its text, toward
  // the work bound: past it the command is too long, whatever else is read) — and no file-system read: a short name is read by its rule alone
  // (review 2: a folder that never answers held up what the text after it refuses).
  const readScript = (script, m, apart) => {
    const go = () => shellApprovalActions(script, level, depth + 1, m, meta, c);
    if (c.collect) return go();
    if (c.wholes) { // (1.52) what eval, source and iex run is this shell's own; any other script's cd and variables stay in it
      const same = c.same, back = same ? null : shellStateCopy(c);
      if (login) { c.cwd = ""; c.lost = true; }
      const acts = go();
      if (back) Object.assign(c, back);
      c.same = same;
      return acts;
    }
    if (c.own && !c.div) return []; // (review 1, R1-PRE-09) the second reading before it parts from the first: the first's actions, no effect
    // (1.51) the first reading reads it on the shared state as before and notes (kids) that it changed what is tracked; the second
    // reads it as another process's — what it sets stays in it, the state put back after
    if (!apart && approvalReadBefore(script, c.win)) {
      if (!c.own) { const s0 = shellStateSig(c), acts = go(); if (shellStateSig(c) !== s0) kid(depth ? c.seg0 : c.seg0 + 1); return acts; }
      const back = shellStateCopy(c), acts = go(); if (back) Object.assign(c, back); return acts;
    }
    const { cwd, lost, vars, unseen, arrays, defs, disk, moreDisk, loops } = c;
    if (!shellWork(c, script.length + 4 * (Object.keys(vars).length + (unseen ? unseen.size : 0)))) return []; // (an entry copied costs about what 4 characters read do)
    const dict = (o) => o && Object.assign(Object.create(null), o), set = (s) => s && new Set(s);
    Object.assign(c, { vars: dict(vars), unseen: set(unseen), arrays: dict(arrays), defs: set(defs), disk: null, moreDisk: null, loops: dict(loops) });
    const acts = go();
    Object.assign(c, { cwd, lost, vars, unseen, arrays, defs, disk, moreDisk, loops });
    return acts;
  };
  // (FX2) the tool's whole command is ONE simple command starting with `git` — no other statement, pipeline, subshell or group around
  // it (gitPathspecs' exact: the redo's restore); and whether the command names git anywhere (shellOpActions' maybe-git "args")
  if (depth === 0 && segs.length === 1 && /^git[ \t]/.test(String(command).trim())) segs[0].single = true;
  if (!c.gitWord) c.gitWord = segs.some((s) => s.some((w) => isGitWord(String(w))));
  if (mode === "ps" && !c.gitListed) c.gitListed = segs.some((s) => { const k = programAt(s, s.raw || s); return s.some((w, i) => (isGitWord(String(w)) && (i !== k || (s.quoted || []).includes(i))) || (String(w).includes(",") && String(w).split(",").some(isGitWord))); }); // (1.58: a list's element)
  // (review 1, R1-PRE-09) the first reading notes where the second parts from it (kidAt: the first top-level segment the second must read —
  // after the child that changed what is tracked, at a heredoc stdin sources); before it the second reads the same state, so its actions
  // are the first's: it tracks the state there (its children entered and left) and reads nothing (div: past kidAt)
  const kid = (from) => { c.kids = true; if (!(c.kidAt <= from)) c.kidAt = from; };
  const afar0 = c.afar, aside0 = c.aside; // (1.52)
  let login = false;
  const stack = []; // (1.51) the second reading: the children it is inside, outermost first, each with the state before it (what is left at its end is never read: a nested script's own copy puts the state back)
  let fedSig = null; // (1.51) the first reading: the state at the start of a child's segment
  // (review 2, R2-PS-03 / 04) a cmd.exe script is read once more as cmd.exe runs it (cmdForPut, cmdCaretBlanks) — the first reading's alone
  // (not the edit guard's, not the second reading's, not that one's own): from the folder it started in; subs: each simple command's span
  // and its text with a held for variable put in
  const src = String(command), cmdRe = mode === "cmd" && !c.collect && !c.own && !c.frozen ? { cwd: c.cwd, lost: c.lost, work: c.work || 0, subs: [] } : null;
  const note = (words) => { c.segsNow = segs; noteBranch(words, mode, c); }; // (1.57: each simple command once)
  const starts = segs.filter((s) => s.anew).map(() => shellStateCopy(c)), starts0 = starts.length > 0; // (1.58: the text read again, from where it starts)
  segs.forEach((words, si) => {
    let raw = words.raw || words;
    if (words.anew) Object.assign(c, starts.shift());
    if (depth === 0) c.seg0 = si;
    if (!c.collect && !c.own) { if (fedSig !== null && shellStateSig(c) !== fedSig) kid(depth ? c.seg0 : si); fedSig = words.fed ? shellStateSig(c) : null; if (words.srcFed) kid(c.seg0); }
    if (c.own && depth === 0 && !c.div && !(si < c.kidAt)) c.div = true;
    // (1.51) the first reading reads a heredoc the shell sources as the parent did (an unquoted one's substitutions, lexed apart before
    // the body: shellLexList's heredocBodies); the second, whole. (Review 2, R2-PRE-07: none of the body's own segments — a pipeline
    // element of it, marked as another process's, was read here on the shared state, which the parent never read)
    if (!c.collect && !c.own && words.srcFed) return;
    if (c.own && c.workOut) return; // (review 1, R1-PRE-09) the second reading past a bound: too long, refused — it reads no more
    if (!c.collect && c.own && (words.fed || stack.length)) {
      // (review 1, R1-PRE-01) its marks, innermost first, up to the innermost one the stack holds (onStack: where — the stack is an
      // outermost-first chain of marks): those are entered, the stack's others left — each mark walked once while it is entered
      const fresh = [];
      let f = words.fed;
      for (; f && !(f.onStack < stack.length && stack[f.onStack].fed === f); f = f.up) { fresh.push(f); ownSegs.reads++; }
      const keep = f ? f.onStack + 1 : 0;
      while (stack.length > keep) { Object.assign(c, stack.pop().state); }
      if (more) note(words); // (an `else` or a `;` before a pipeline's first command is none of that pipeline's)
      for (let d = fresh.length - 1; d >= 0; d--) { const back = shellStateCopy(c); if (!back) break; fresh[d].onStack = stack.length; stack.push({ fed: fresh[d], state: back }); }
    }
    if (c.wholes) { c.segsNow = segs; c.afar = afar0; c.aside = aside0 || words.aside || words.slice(0, programAt(words, raw) + 1).some((w) => RE_ASIDE.test(approvalProgram(w))); if (values) noteFlow(words, mode, c, depth); if (more) note(words); words = wholeWords(words, mode, c, segs[si + 1]); raw = words.raw; c.same = RE_SAME_SHELL.test(approvalProgram(words[programAt(words, raw)] || "")); } // (1.52)
    shellTrack(words.track || words, words.track ? words.track.raw : raw, mode, c, segs[si + 1]);
    if (values) { noteValues(words, mode, c, segs[si + 1]); noteCarried(words, mode, c); } // (1.53) · (1.58)
    if (cmdRe && words.span && !words.openParen && c.loops) {
      const t = src.slice(words.span[0], words.span[1]), v = t.includes("%") ? cmdForPut(t, c.loops) : t;
      if (v !== t) cmdRe.subs.push(words.span[0], words.span[1], v);
    }
    // (review 1, R1-PRE-09) the second reading: nothing read before it parts from the first; past it each segment costs its own work
    if (c.own && (!c.div || !shellWork(c, APPROVAL_CHILD_SEG))) return;
    const at = c.wholes ? -1 : devSpecWordAt(words, raw);
    if (!c.wholes) for (const read of approvalShellReaders()) out.push(...read(words, programAt(words, raw), at, c)); // another concern's (dev-guardian's, 1.30)
    if (at >= 0) {
      let args = words.slice(at + 1);
      if (mode === "ps" && args.length && args[args.length - 1] === "@" && segs[si + 1]) {
        args = args.slice(0, -1).concat(segs[si + 1].join(" ").split(",").map((x) => x.trim()).filter(Boolean));
      }
      out.push(...cliApprovalAction(args, level, meta));
    }
    // the CLI fed to a JavaScript runtime on stdin — `cat cli/dev-spec.js | node - approve …`,
    // `node - approve … < cli/dev-spec.js` — when the command names the CLI somewhere.
    const sa = at < 0 && namesCli ? stdinScriptAt(words, raw) : -1;
    if (sa >= 0) out.push(...cliApprovalAction(words.slice(sa + 1), level, meta));
    if (c.wholes) { // (1.53: what it does itself comes before what it says of an item — `if rm "$f"; then …`)
      c.segsNow = segs;
      noteTested(words, mode, c);
      noteWhole(words, raw, mode, c, segs[si + 1]);
    }
    else if (c.collect) for (const o of shellSegOps(words, raw, mode, segs[si + 1])) c.collect(o, o.unix ? "bash" : mode, c);
    else {
      c.lead = c.proof && depth === 0 && si === 0 ? leadFolder(command, words, mode, c.win) : null; // (1.57)
      out.push(...specsWriteActions(words, raw, c, mode, segs[si + 1]));
      c.lead = null;
    }
    // (1.52) a script another machine's shell runs (a container's, a cluster's, a host's): not this disk
    // (wsl's, or another user's: its own home folder — a login shell's starts there, a folder no text gives)
    if (c.wholes) {
      const k = programAt(words, raw), by = words.slice(0, k + 1).map((w) => approvalProgram(w)), p = by[k] || "", as = by.includes("sudo") ? words.slice(0, k) : [], su = /^(?:su|runuser)$/.test(p);
      if (RE_AWAY.test(p)) return;
      login = su ? words.slice(k + 1).some((w) => /^(?:-|-l|--login)$/.test(w)) : as.some((w) => /^(?:-[A-Za-z]*i|--login)$/.test(w));
      c.afar = afar0 || su || by.includes("wsl") || as.some((w) => /^(?:-[A-Za-z]*[uiH]|--(?:user|login|set-home)(?:=.*)?)$/.test(w));
    }
    if (depth - (c.calls || 0) >= (more ? NESTED : APPROVAL_SHELL_DEPTH)) { // (1.53: a function's own calls have a bound of their own, calledBody)
      if (more && words.some((w) => APPROVAL_SHELLS.has(approvalProgram(w)) || RE_SAME_SHELL.test(approvalProgram(w)))) c.wholes.reachOver = c.wholes.deep = true; // (1.57)
      return;
    }
    // (1.53) a function or a script block called: its body once more with the arguments given — what it sets lasts (but a Bash one's `local`
    // names, and a PowerShell one's variables other than new names: they are its scope's)
    const call = values ? calledBody(words, mode, c) : null;
    if (call) {
      const { f } = call, was = { args: c.args, same: c.same, calls: c.calls }, vars = mode === "ps" ? Object.assign({}, c.vars) : null, folds = more && vars ? Object.assign({}, c.folds) : null, back = call.locals && call.locals.length ? keepNames(c, call.locals, mode) : null;
      c.same = true; c.calls = (c.calls || 0) + 1; f.deep = (f.deep || 0) + 1;
      ownBounds(c, "calls", () => { call.bind(c); shellApprovalActions(call.body, level, depth + 1, mode, meta, c); });
      Object.assign(c, was); c.segsNow = segs; f.deep--;
      if (vars) Object.assign(c.vars, vars);
      if (folds) Object.assign(c.folds || (c.folds = Object.create(null)), folds); // (1.57)
      if (back) back();
    }
    const nested = [], seen = new Set();
    const add = (acts) => { for (const a of acts) { const k = JSON.stringify(a); if (!seen.has(k)) { seen.add(k); nested.push(a); } } };
    const lex = (script, m) => { if (want(script)) add(readScript(script, m)); };
    const fed = shellFedScript(words, raw);
    if (fed && fed.script != null) lex(fed.script, fed.mode);
    else if (fed && fed.unknown && !c.collect) add([{ kind: "unreadable", why: "fed", source: "shell" }]);
    // (review 1, R1-PS-06) cmd.exe's shell behind an `@` or an `if` condition: its script, read as the program's is
    const bare = mode === "cmd" && at < 0 && !c.collect ? cmdBare(words) : null, bk = bare ? programAt(bare, bare) : -1;
    const brest = bk >= 0 ? restScript(bare, bare, bk, approvalProgram(bare[bk]), true) : null;
    if (brest) lex(brest.script, brest.mode);
    // (review 3, R3-PS-01) …and each word after such a shell with a blank, its script — as the loop below reads the words after a shell (a
    // quoted line: `@cmd /c "…"`), once: none that loop reads (looped)
    let looped = null;
    const after = (ws, k) => {
      const sp = k >= 0 ? approvalProgram(ws[k]) : "";
      if (!APPROVAL_SHELLS.has(sp)) return;
      if (!looped) { looped = new Set(); for (let j = 0, sh = false; j < (at >= 0 ? at : words.length); j++) { if (sh && /\s/.test(words[j])) looped.add(words[j]); if (APPROVAL_SHELLS.has(approvalProgram(words[j]))) sh = true; } }
      for (const w of ws.slice(k + 1)) if (/\s/.test(w) && !looped.has(w) && want(w)) { looped.add(w); add(readScript(w, approvalShellMode(sp))); }
    };
    after(bare, bk);
    // (review 2, R2-PS-01) …and behind an `if` condition as cmd.exe reads it (cmdIfWords), where that is another command
    const iw = mode === "cmd" && at < 0 && !c.collect ? cmdIfWords(words) : null, ik = iw && !sameWords(iw, bare) ? programAt(iw, iw) : -1;
    const irest = ik >= 0 ? restScript(iw, iw, ik, approvalProgram(iw[ik]), true) : null;
    if (irest) lex(irest.script, irest.mode);
    after(iw, ik);
    // (review 2, R2-PRE-06) a shell's name glued to its switches (cmdGluedShell), as cmd.exe ends the name — here, behind an `@` or an
    // `if` condition, and as the program below
    const glue = (ws, k) => { const g = k >= 0 && mode === "cmd" && !c.collect ? cmdGluedShell(ws, k, words) : null, r = g ? restScript(g, g, k, approvalProgram(g[k]), true) : null; if (r) lex(r.script, r.mode); if (g) after(g, k); };
    glue(bare, bk); glue(iw, ik);
    const end = at >= 0 ? at : words.length;
    const prog = at >= 0 ? -1 : programAt(words, raw);
    let shell = null, posix = false;
    for (let j = 0; j < end; j++) {
      if (shell && /\s/.test(words[j]) && want(words[j])) {
        const was = c.args;
        if (more && posix && words[j - 1] === "-c") c.args = raw.slice(j + 2, end); // (1.57: what a -c script is given, behind its name)
        add(readScript(words[j], shell));
        c.args = was;
      }
      // `sh -c 'node "$0" approve x tasks' cli/dev-spec.js` — a POSIX shell's -c script with its positional
      // parameters ($0 … $9, "$@", $*) taken from the words after it, then read as a script.
      // (1.57: `${1%/*}`, `${1:-x}`; its text as it is written: a default in it is for the names it has there)
      if (more && posix && words[j] === "-c" && j + 1 < end) { const given = raw.slice(j + 2, end), s0 = segs[si][segs[si].indexOf("-c") + 1] || words[j + 1], s1 = opArguments(s0, given.concat(c.found && words.pipeFrom && !given.some((w) => w.includes("{}")) ? ["{}"] : [])); if (s1 !== words[j + 1]) lex(withPositionals(s1, given, c), "bash"); }
      if (posix && words[j] === "-c" && j + 1 < end && /\$(?:[0-9@*]|\{[0-9@*]\})/.test(words[j + 1])) lex(withPositionals(words[j + 1], raw.slice(j + 2, end).concat(values && c.found && words.pipeFrom && !words.slice(0, end).some((w) => w.includes("{}")) ? ["{}"] : []), c), "bash"); // (1.53: under xargs, what it reads)
      const p = approvalProgram(words[j]);
      if (APPROVAL_SHELLS.has(p)) { shell = approvalShellMode(p); posix = APPROVAL_POSIX_SHELLS.has(p); }
      // the unquoted forms only where the word RUNS — the program (after launchers) or a find -exec's command: `echo cmd /c …` is text
      // (PowerShell's `start` is Start-Process — programAt reads it as cmd.exe's launcher and points past it)
      const psStart = p === "start" && mode === "ps" && words.slice(0, j).every((x) => x === "");
      if (j !== prog && !psStart && !/^-(?:exec|execdir|ok|okdir)$/.test(words[j - 1] || "")) continue;
      const rest = restScript(words, raw, j, p, !c.collect);
      glue(words, j);
      // (1.51) cmd.exe given a line that starts with a quote and has words after its LAST quote strips the two and runs the rest
      const q = rest && rest.mode === "cmd" && rest.script[0] === '"' && !c.collect ? rest.script.lastIndexOf('"') : -1;
      const s0 = q > 0 && rest.script.slice(q + 1).trim() ? copyOf(stateOf()) : null, w0 = c.work || 0, p0 = s0 && spentOf();
      if (rest) lex(rest.script, rest.mode);
      if (c.wholes && p === "eval" && !words.slice(j + 1).some((w) => /\s/.test(w))) { lex(words.slice(j + 1).join(" "), "bash"); if (values && c.folds && j + 2 === end) for (const t of heldScripts(words[j + 1], mode, c)) lex(t, "bash"); } // (1.52: with no quotes)
      // (1.53) a script of one word with no blank in it: `iex "[IO.File]::Delete('…')"`, `bash -c '>x'`
      // (…or one held in a variable: `bash -c "$C"`, `iex $c`)
      else if (values && APPROVAL_SHELLS.has(p) && p !== "cmd") for (const w of words.slice(j + 1, end)) if (/[(>]/.test(w) && !/\s/.test(w)) lex(w, approvalShellMode(p)); else for (const t of heldScripts(w, mode, c)) lex(t, approvalShellMode(p));
      if (s0) again(s0, w0, p0, () => lex(rest.script.slice(1, q) + rest.script.slice(q + 1), "cmd"));
      if (APPROVAL_START_PROCESS.has(p) && (p !== "start" || mode === "ps")) {
        // (FX1) -WorkingDirectory: the started line runs in a folder this reading doesn't follow (scoped to that line)
        const away = words.slice(j + 1).some((w) => /^-(?:wo[a-z]*|wd):?$/i.test(w));
        const was = c.lost;
        if (away) c.lost = true;
        lex(startProcessLine(words, raw, j, segs[si + 1], segs.slice(si + 1, si + 5)), "cmd");
        if (away) c.lost = was;
      }
    }
    // (1.50) the shell a PowerShell assignment starts (its output taken): the script it is given
    // (review 1, R1-PS-04) an assignment with a blank on one side of its operator or in its left side: read as its glued spelling (af)
    const af = mode === "ps" && !c.collect ? psAssignForms(words) : null, aw = af ? af.glued : words;
    const rhs = mode === "ps" ? psAssigned(words, raw, !c.collect) || (af && psAssigned(aw, aw, true)) : null, rk = rhs ? programAt(rhs, rhs.raw) : -1;
    const assigned = rk >= 0 ? restScript(rhs, rhs.raw, rk, approvalProgram(rhs[rk]), !c.collect) : null; // (review 1, R1-PRE-05: glued as spaced)
    if (assigned && !c.collect && !words.includes(assigned.script) && want(assigned.script)) add(readScript(assigned.script, assigned.mode, true));
    // (review 2, R2-GUARD-05) glued to the assignment (`$o=cmd /c "…"`, `$o=bash -c '…'`) the shell is no word of its own: the words after
    // it read as the loop below reads them after a shell (a word with blanks, a script), on a copy of the state
    const glued = rk >= 0 && psGluedAssign(String(aw[0] || "")); // (review 2, R2-PS-02: behind a type of any depth too)
    const rp = glued && String(aw[0]).length > glued.length ? approvalProgram(rhs[rk]) : null;
    if (rp && APPROVAL_SHELLS.has(rp) && !c.collect) for (const w of rhs.slice(rk + 1)) if (/\s/.test(w) && want(w)) add(readScript(w, approvalShellMode(rp), true));
    add(findExecActions(words, raw, level, meta));
    // (1.58) a PowerShell script made from a text — `[scriptblock]::Create('…')`, `.NewScriptBlock('…')`, `.AddScript('…')` —: read where it is made
    if (mode === "ps" && !c.collect && words.openParen && segs[si + 1] && RE_PS_MADE.test(words[words.length - 1])) for (const w of segs[si + 1]) if (/[\s(>]/.test(w) && want(w)) add(readScript(w, "ps"));
    // (1.58, review 3's verdict) …and a function given its body as a text through the function: drive (`${function:gc} = '…'`, `Set-Item function:gc -Value '…'`)
    if (mode === "ps" && !c.collect) { const f = psDriveValue(words, segs, "function"); if (f && want(f.value)) add(readScript(f.value, "ps")); }
    if (words.stdinShell) for (const h of words.herestrings || []) if (want(h)) add(readScript(h, words.stdinShell));
    out.push(...nested);
  });
  if (c.wholes) { c.afar = afar0; c.aside = aside0; }
  if (more) leaveBranches(c, branch0);
  if (values && stack.length) Object.assign(c, stack[0].state); // (1.53: a ( … ) at its end — a function's body is read in the caller's own state)
  // (review 2) …the script once more as cmd.exe runs it, where that is another text: no file-system question (a short name by its rule
  // alone, no folder kept for the decision's end), every value but the folder as the first reading left it (frozen: shellTrackCd), on the
  // work the first had — then the work it left (past the bound — or past APPROVAL_COMMAND_MAX of text — too long: refused, as before)
  if (cmdRe && !c.workOut) {
    let t = "", at = 0, sub = cmdRe.subs;
    for (let i = 0; i < sub.length; i += 3) { if (sub[i] < at) continue; t += src.slice(at, sub[i]) + sub[i + 2]; at = sub[i + 1]; if (!shellBuilt(c, t.length)) return out; }
    t += src.slice(at);
    if (t.includes("^")) t = cmdCaretBlanks(t);
    if (t !== src && shellBuilt(c, t.length)) {
      const end = { cwd: c.cwd, lost: c.lost, disk: c.disk, moreDisk: c.moreDisk, later: c.later, laterMore: c.laterMore, kids: c.kids, kidAt: c.kidAt }, w1 = c.work || 0;
      Object.assign(c, { cwd: cmdRe.cwd, lost: cmdRe.lost, disk: null, moreDisk: null, later: null, laterMore: null, work: cmdRe.work, frozen: true });
      out.push(...shellApprovalActions(t, level, depth, mode, meta, c));
      Object.assign(c, end, { work: w1, frozen: false });
    }
  }
  // (1.58) a text read again as its shell takes it: what both readings find, once
  if (starts0) { const seen = new Set(); return out.filter((x) => { const k = JSON.stringify(x); return !seen.has(k) && seen.add(k); }); }
  return out;
}
// (1.51) the blanks PowerShell (5.1 and 7) splits words at beside a space and a tab: .NET's white space but the line ends; cmd.exe also at
// U+180E (each run for real). The approval reading's lexer takes each as a blank (shellCommandWords' uni); the edit guard's reads as before.
const RE_UNI_BLANK = /[\v\f\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/, RE_CMD_UNI_BLANK = /[\v\f\u0085\u00a0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/;
// What a simple command sets for the ones after it (ctx): a variable (`D=.specs`, `export D=…`, `set D=…` — cmd.exe, `$d = '.specs'` —
// PowerShell; its value with the variables known so far put in) and the folder a `cd` / `pushd` / `Set-Location` moves to (relative to
// the previous one; `cd` alone, `cd -`, `popd`: forgotten). Text only, nothing evaluated. nextSeg: the lexer's next simple command (a
// Bash array's elements: `A=(git checkout)`).
function shellTrack(words, raw, mode, ctx, nextSeg) {
  if (!ctx || !words.length) return;
  if (ctx.frozen) return shellTrackCd(words, raw, mode, ctx);
  // (a value put in counts toward the command's read — shellVarText's ctx: `A=$A$A` doubles) — (FX2, review 2 R2G-4) a value the
  // reading cannot read is UNSEEN (ctx.unseen — git's pathspec reading puts it in followed by SHELL_VAR: it covers): a command
  // substitution's output (its text is left out of the word — `X=$(echo .)` read as "" made `-- $X` no path), a Bash array (its elements:
  // ctx.arrays — maybe-git reads them), a loop's or `read`'s variable, PowerShell's `$x = (…)`, `$x = <a command>` (an unquoted word: a
  // command's output), a value of several words, one built from an unseen one. The value's text is kept as it was read (every other
  // reading — the shell paths, the edit guard — reads it as before).
  const unseen = ctx.unseen || (ctx.unseen = new Set());
  const set = (name, value, hidden, printed) => {
    const k = String(name).replace(/^env:/i, "").toLowerCase(), held = ctx.wholes && mode === "bash" ? foldTexts(String(value), mode, ctx) : null;
    noteWas(mode, k, ctx); // (1.57)
    ctx.setN = (ctx.setN || 0) + 1;
    const told = !!(ctx.wholes && ctx.wholes.values) && noteKin(k, String(value), mode, ctx); // (1.53)
    ctx.vars[k] = ctx.wholes && hidden && !value ? SHELL_VAR : shellVarText(String(value), ctx.vars, ctx); // (1.52: an output never read is no empty text)
    if (ctx.loops) delete ctx.loops[mode + ":" + k];
    if (ctx.folds) delete ctx.folds[mode + ":" + k]; // (1.52)
    if (hidden || shellVarNames(String(value)).some((n) => unseen.has(n))) unseen.add(k); else unseen.delete(k);
    if (ctx.wholes) { // (1.52) a value that names a loop's variable: held, as its own are; one a command gives in a loop: a test of it tests the item
      const outs = ctx.outs || (ctx.outs = new Set());
      if (told || ((hidden || printed) && (ctx.wholes.values ? ctx.looped || ctx.args || ctx.found : ctx.folds))) outs.add(k); else outs.delete(k);
      if (mode === "bash") { if (held === null) ctx.wholes.over = "texts"; else if (held.length) ctx.folds["bash:=" + k] = held.map((x) => shellVarText(x, ctx.vars, ctx, true)); else if (ctx.folds) delete ctx.folds["bash:=" + k]; }
    }
  };
  // a loop's variable: out of sight — and (1.50: ctx.loops, a reading added) the first of the values written there a remover is stopped at
  const loop = (name, list) => {
    // (1.52: read before what the name held is gone, then its value alone out of sight)
    if (ctx.wholes) { const n = name.toLowerCase(); noteWas(mode, n, ctx); unseen.add(n); hold(mode + ":" + n, list); if (ctx.folds) delete ctx.folds[mode + ":=" + n]; ctx.vars[n] = SHELL_VAR; return; }
    ctx.setN = (ctx.setN || 0) + 1; unseen.add(name.toLowerCase()); if (ctx.loops) delete ctx.loops[mode + ":=" + name.toLowerCase()]; hold(mode + ":" + name.toLowerCase(), list); };
  // (1.51) key: a loop's (mode:name) or a list a variable takes (mode:=name — its own: an assignment never drops what a loop holds)
  const hold = (key, list, add) => {
    if (ctx.collect) return; // (the edit guard's run: it reads no loop, and spends none of the work bound on one — review 1, R1-REST-01)
    ctx.setN = (ctx.setN || 0) + 1; // (1.51, review 1 R1-PRE-07) a write to what is tracked: the state's word changes (shellStateSig)
    // each value with its variables put in first, then split — a list a variable holds is the loop's list too (review 1, R1-GUARD-09); (1.51)
    // and what a variable holding a list holds (hold: psListHeld, below); (review 3, R3-PS-02) a cmd.exe loop's held variable too (a nested for)
    if (ctx.wholes) { holdWhole(key, list, add, mode, ctx); return; } // (1.52)
    const each = list.flatMap((w) => { const t = shellVarText(w.trim(), ctx.vars, ctx, true), l = (mode === "ps" || mode === "cmd") && ctx.loops ? shellLoopText(w.trim(), ctx, mode) : null; return (mode === "ps" ? t.split(",") : t.split(/\s+/).flatMap((x) => { const e = braceExpand(x, 32, true); return e.over ? e.concat(braceAny(x, SHELL_ANY, true)) : e; })).concat(l === null ? [] : [l]); }); // (1.51) a sequence's words; past the bound, each group as any text too
    const hit = each.map((w) => w.trim()).find((w) => { const f = shellPathFacts(w, mode); return f.guarded || f.dir || f.may || (f.specs >= 0 && f.folder); });
    if (ctx.loops && !add) delete ctx.loops[key]; // (add: a reading ADDED keeps what the one before held)
    if (hit !== undefined) (ctx.loops || (ctx.loops = Object.create(null)))[key] = hit;
  };
  const subst = words.subst || [], quoted = words.quoted || [];
  let m, fl, fw;
  if (mode === "ps") {
    // the value word's index (0: glued to the name, `$x='.'`); a literal: quoted, a number, a variable — anything else runs (a command)
    const lit = (i, v) => quoted.includes(i) || /^[\d.]+$/.test(v) || /^\$/.test(v);
    const held = psListHeld(words); // (1.51) read with the values before this assignment (a loop's variable given its own value)
    if (held) { noteWas(mode, held.name, ctx); hold(mode + ":=" + held.name.toLowerCase(), held.list, held.add); } // (review 2, R2-PS-05: `+=` adds)
    // (review 1, R1-PS-05) a blank on one side of the operator or in the left side: the list of its glued spelling, ADDED
    const af = psAssignForms(words), ah = af && psListHeld(af.glued);
    if (ah && ah.list.length) hold(mode + ":=" + ah.name.replace(/^env:/i, "").toLowerCase(), ah.list, true); // (`$env:x`: keyed as set() keys it)
    if ((m = /^\$([A-Za-z_][\w:]*)=([\s\S]*)$/.exec(words[0]))) {
      const i = m[2] !== "" ? 0 : 1, v = m[2] !== "" ? m[2] : words[1];
      set(m[1], v || "", v === undefined || subst.includes(i) || words.length > i + 1 || !lit(i, v));
    } else if ((m = /^\$([A-Za-z_][\w:]*)$/.exec(words[0])) && words[1] === "=") {
      set(m[1], words[2] || "", words.length !== 3 || subst.includes(2) || !lit(2, words[2]));
    } else if ((m = /^\$([A-Za-z_]\w*)$/.exec(words[0])) && /^in$/i.test(words[1] || "")) { // foreach ($x in …)
      // (1.52: what a command there gives, a listing's items — but one another command filters)
      const l = psLoopList(words), at = ctx.wholes && !l.length ? (words.length > 2 && !(words.length === 3 && words.openParen && RE_PS_GROUP_HEAD.test(words[2])) ? words.slice(2) : words.openParen ? nextSeg : null) : null;
      if (at && at !== nextSeg) Object.assign(at, { raw: (words.raw || words).slice(2), quoted: quoted.filter((i) => i > 1).map((i) => i - 2), openParen: words.openParen, list: words.list, from: words.from, depth: words.depth, lex: words.lex, cont: words.cont });
      const after = at && (at === nextSeg ? ctx.segsNow && ctx.segsNow[nextSeg.idx + 1] : nextSeg);
      // (1.53: and as listedItems gives them, its filters read)
      const mark = ctx.wholes && ctx.wholes.values && !l.length ? [psListed(words, 2, null, ctx)].filter((t) => t !== SHELL_VAR) : [];
      loop(m[1], (at && !(after && after.pipeFrom) ? listedWhole(at, mode, ctx, true).filter(([, o]) => !o.except || !o.except.length).map(([t]) => t) : l).concat(mark));
    }
    else if (/^(?:%|foreach|foreach-object)$/i.test(words[0]) && words.pipeFrom) loop("_", ctx.wholes ? listedWhole(words.pipeFrom, mode, ctx).filter(([, l]) => !l.except || !l.except.length).map(([t]) => t).concat(ctx.wholes.values ? [markOf(listedItems(words.pipeFrom, mode, ctx, words.brace || 0), ctx)].filter((t) => t !== SHELL_VAR) : []) : psStrings(words.pipeFrom));
    // (1.51) the elements of a list a variable takes (spaced, over lines, in @( … ) / ( … ), behind a type): held as a loop's are — read where
    // it is removed (ctx.loops), never put in ctx.vars: every other reading keeps the parent's value
  } else {
    const lead = /^(?:export|declare|local|readonly|typeset|set)$/i.test(words[0]) ? 1 : 0;
    if (lead || /^[A-Za-z_]\w*=/.test(words[0])) {
      words.forEach((w, i) => {
        if (i < lead || !(m = /^([A-Za-z_]\w*)=([\s\S]*)$/.exec(w))) return;
        // (a Bash array, `A=(git checkout)`: the lexer ends the word at `(` — its elements are the next simple command)
        const array = m[2] === "" && i === words.length - 1 && !!words.openParen;
        if (array) noteWas(mode, m[1], ctx); // (1.57)
        if (array) (ctx.arrays || (ctx.arrays = Object.create(null)))[m[1].toLowerCase()] = (words.arrayMore && own(ctx.arrays, m[1].toLowerCase()) ? ctx.arrays[m[1].toLowerCase()] + " " : "") + (arrayGiven(words, ctx) || (nextSeg ? nextSeg.join(" ") : "")); // (arrayMore, 1.52: `A+=( … )`)
        set(m[1], m[2], subst.includes(i) || array, (words.printed || []).includes(i));
      });
    }
    // a loop's variable, `read`'s, getopts' (`for X in . ; do git checkout -- "$X"; done` after `X=src`): the value is out of sight —
    // unseen only (the text tracked so far, or none, stays what every other reading reads)
    if (/^(?:for|select)$/.test(words[0]) && /^[A-Za-z_]\w*$/.test(words[1] || "")) loop(words[1], words.slice(3));
    // (1.52) a loop inside another one's body, on its line (`do for x in …`)
    else if (ctx.wholes && mode === "bash" && RE_BASH_GROUP_WORD.test(words[0]) && (fl = words.findIndex((w) => !RE_BASH_GROUP_WORD.test(w))) > 0 && /^(?:for|select)$/.test(words[fl]) && /^[A-Za-z_]\w*$/.test(words[fl + 1] || "")) loop(words[fl + 1], words.slice(fl + 3));
    // (1.51) cmd.exe's `for [/d | /r [folder] | /l | /f "…"] %x in ( … ) do …`: %x holds each word of the ( … ) — /r: below the folder it walks
    // (review 1, R1-PS-06: behind a `do`, an `@` or an `if` condition too — a nested for —; its list split at `;` as at `,` and `=`)
    // (review 2, R2-PS-01) behind an `if` condition as cmd.exe reads it too (cmdIfWords: fw) — the approval guard's reading alone
    else if (mode === "cmd" && ((fl = cmdFor(fw = words)) >= 0 || (!ctx.collect && (fw = cmdIfWords(words)) && (fl = cmdFor(fw)) >= 0)) && words.openParen && nextSeg && /^in$/i.test(fw[fw.length - 1]) && (m = /^%%?([A-Za-z])$/.exec(fw[fw.length - 2] || ""))) {
      const r = fw.findIndex((w, i) => i > fl && /^\/r$/i.test(w)), d = r > 0 && r + 1 < fw.length - 2 ? fw[r + 1] : ".";
      loop("%" + m[1], (cmdChain(nextSeg) || nextSeg).flatMap((w) => w.split(/[,;=]/)).filter(Boolean).map((w) => (r > 0 ? d + "/" + SHELL_ANY + "/" + w : w)));
    }
    else if (/^(?:read|mapfile|readarray)$/.test(words[0])) for (const w of words.slice(1)) { if (/^[A-Za-z_]\w*$/.test(w)) unseen.add(w.toLowerCase()); }
    else if (words[0] === "getopts" && /^[A-Za-z_]\w*$/.test(words[2] || "")) unseen.add(words[2].toLowerCase());
  }
  // (FX1, R1G-3) the names the command defines — a function (`g() { … }`, `function g`) or an alias (`alias g=git`, PowerShell's
  // Set-Alias / New-Alias; FX2, R2G-5: PowerShell's providers, `${function:g} = { … }`, `New-Item -Path function:g …`, `alias:g`): a
  // call of one may run git (shellOpActions' maybe-git)
  const def = (n) => { if (n) (ctx.defs || (ctx.defs = new Set())).add(String(n).replace(/\(\)$/, "").toLowerCase()); };
  if (words.length === 1 && words.openParen && /^[A-Za-z_][\w.:-]*$/.test(words[0])) def(words[0]);
  else if (/^function$/i.test(words[0])) def(words[1]);
  else if (/^alias$/i.test(words[0])) for (const w of words.slice(1)) { const a = /^([^=\s]+)=/.exec(w); if (a) def(a[1]); }
  else if (/^(?:set-alias|new-alias|sal|nal)$/i.test(words[0])) {
    const ps = psParams(words, 1);
    def(ps.named.name && ps.named.name.i !== undefined ? words[ps.named.name.i] : ps.named.name && ps.named.name.text || words[ps.pos[0]]);
  }
  if (mode === "ps") for (const w of words) { const f = /^\$?\{?(?:function|alias):([^\s\\/:{}]+)\}?$/i.exec(String(w)); if (f) def(f[1]); } // (1.58: `$alias:g`, `${function:g}` too)
  shellTrackCd(words, raw, mode, ctx);
}
// (the folder a simple command moves to — (review 2) alone in a cmd.exe script's reading once more: ctx.frozen, every other value as the
// first reading left it)
function shellTrackCd(words, raw, mode, ctx) {
  const k = programAt(words, raw);
  const p = k >= 0 ? approvalProgram(words[k]) : "";
  if (ctx.wholes) { wholeCd(words, k, p, mode, ctx); return; } // (1.52)
  // (FX1, review 1 R1G-1) where git runs must be certain for a root to count (gitRoots): ctx.lost — the command moved the shell's folder
  // to one this reading can't follow: eval / source / `.` / iex running text, popd, a cd to a variable, a substitution, `~`, `-`,
  // nothing (a PowerShell ( … ) target: the lexer cuts it off), or an option of Set-Location's other than -Path / -LiteralPath
  // (`-StackName x ..`: the folder word is not the one read)
  const lose = () => { ctx.cwd = ""; ctx.lost = true; };
  if (/^(?:eval|source|\.|iex|invoke-expression)$/.test(p) && k + 1 < words.length) ctx.lost = true;
  if (/^(?:popd|pop-location)$/.test(p)) { lose(); return; }
  if (!/^(?:cd|chdir|pushd|sl|set-location|push-location)$/.test(p)) return;
  const ti = words.findIndex((w, i) => i > k && !/^-[A-Za-z]|^\/\/?d$/i.test(w)); // past cmd's /d (Git Bash's //d), PowerShell's -Path / -LiteralPath
  const t = ti >= 0 ? words[ti] : undefined;
  const dir0 = t === undefined ? "" : shellVarText(t, ctx.vars, ctx), dir = mode === "bash" ? cdLooked(dir0, words, k, ctx) : dir0;
  const odd = words.slice(k + 1).some((w) => (mode === "ps" ? /^-[A-Za-z]/.test(w) && !/^-(?:path|literalpath|lp|passthru)$/i.test(w) : false));
  if (!dir || dir === "-" || /^~/.test(dir) || dir.includes(SHELL_VAR) || (words.subst || []).includes(ti) || odd) { lose(); return; }
  const cwd = cdJoin(ctx.cwd, dir);
  if (shellBuilt(ctx, cwd.length)) ctx.cwd = cwd; else lose();
}
// (Review 2, R2-PS-03 / 04) A cmd.exe script as cmd.exe runs it, for the approval guard's reading once more (shellApprovalActions): a for
// variable whose value is held put in, in a simple command's own source (cmdForPut — quoted outside quotes where the value needs it),
// then each caret before a blank outside quotes dropped (cmdCaretBlanks: that blank splits words — a program's, one beside a quote).
// One pass each; the text unchanged where there is nothing to do. A variable is put in whatever follows it (`%xname`, `%x%`, `%~xname`:
// cmd.exe puts it in — run for real): a plain `%x`; after `%~`, the letter after the longest run of modifiers if it is a variable, else the
// run's own last letter that is one (cmd.exe's choice among the variables it knows: one a loop holds stands for any — read louder). A
// modifier's value is read as the value itself.
const RE_CMD_FOR_REF = /%%?(?:~([adfnpstxz]*)([a-z]?)|([a-z]))/iy;
function cmdForPut(t, loops) {
  let o = "", at = 0;
  const held = (x) => own(loops, "cmd:%" + x.toLowerCase()) ? loops["cmd:%" + x.toLowerCase()] : null;
  for (let i = 0, q = false; i < t.length; i++) {
    if (t[i] === '"') q = !q;
    else if (t[i] === "^" && !q && t[i + 1] === '"') i++; // (an escaped quote opens nothing; `^%d` is the variable still: cmd.exe puts it in after the carets)
    else if (t[i] === "%") {
      RE_CMD_FOR_REF.lastIndex = i;
      const m = RE_CMD_FOR_REF.exec(t), run = m && !m[3] ? m[1] + m[2] : "";
      let v = m && m[3] ? held(m[3]) : null, n = m ? m[0].length : 0; // (n: the reference's length)
      for (let k = run.length - 1; k >= 0 && v === null; k--) { v = held(run[k]); n = m[0].length - run.length + k + 1; }
      if (v === null) continue;
      o += t.slice(at, i) + (q || !/[\s"&|<>^(),;=]/.test(v) ? v : '"' + v + '"');
      i += n - 1; at = i + 1;
    }
  }
  return at ? o + t.slice(at) : t;
}
function cmdCaretBlanks(t) {
  let o = "", at = 0;
  for (let i = 0, q = false; i < t.length; i++) { // (a quote read across a line end, as the lexer reads it)
    if (t[i] === '"') q = !q;
    else if (t[i] === "^" && !q) { const n = t[i + 1] || ""; if (n === " " || n === "\t" || RE_CMD_UNI_BLANK.test(n)) { o += t.slice(at, i); at = i + 1; } else if (n === '"') { o += t.slice(at, i); at = i + 2; } i++; }
  }
  return at ? o + t.slice(at) : t;
}
// The folder a cd moves to (ctx.cwd): `dir` under `cwd` (an absolute one alone), normalized as every path after it is read
// (approvalPathText: both separators as `/`, then path.posix.normalize — normalizing the folder first reads each path as before), so
// `cd pkg && … && cd ..` ×300 keeps it short (1.41.1 review 2, R2H-F2: it grew by `/..` each time and every path after it read it
// again). Only a text holding a `.` / `..` segment is rewritten; any other is kept as written.
function cdJoin(cwd, dir) {
  const text = /^(?:[\\/]|[A-Za-z]:)/.test(dir) || !cwd ? dir : cwd + "/" + dir;
  return /(?:^|[\\/])\.\.?(?=[\\/]|$)/.test(text) ? path.posix.normalize(text.split("\\").join("/")) : text;
}
// Text fed to a shell as its script — the simple command is a shell with no script of its own reading stdin (bash /
// sh -s / no operand, cmd without /c, pwsh / powershell without -Command / -File or with `-Command -`, `iex` / Invoke-Expression without
// an argument, xargs feeding `sh -c` its script) or `source` / `.` / a shell running a process substitution (`bash <(…)`). → { script,
// mode } when the text is visible (piped from echo / printf / Write-Output / a PowerShell string / a heredoc to cat, or such a process
// substitution), { unknown: true } when it isn't (`cat x | bash`, `curl … | sh`, `bash < file`), null when nothing is fed.
function shellFedScript(words, raw) {
  const k = programAt(words, raw);
  if (k < 0) return null;
  const p = approvalProgram(words[k]);
  const procs = words.procs || [];
  const mode = p === "cmd" ? "cmd" : /^(?:pwsh|powershell|iex|invoke-expression)$/.test(p) ? "ps" : "bash";
  const fromProc = (pr) => { const t = shellProcText(pr.text); return t == null ? { unknown: true } : { script: t, mode }; };
  if (p === "source" || p === ".") {
    const pr = procs.find((x) => x.at === k + 1 && !x.out);
    if (pr) return fromProc(pr);
    if (!/^(?:\/dev\/stdin|-|\/dev\/fd\/0|\/proc\/self\/fd\/0)$/.test(words[k + 1] || "")) return null;
  } else if (APPROVAL_POSIX_SHELLS.has(p) || p === "fish") {
    let operand = -1, cAt = -1, sFlag = false, dash = false;
    for (let i = k + 1; i < words.length; i++) {
      const w = words[i];
      if (w === "-") { dash = true; break; }
      if (w === "--") { operand = i + 1 < words.length ? i + 1 : -1; break; }
      if (/^-[A-Za-z]+$/.test(w)) { if (w.includes("c")) { cAt = i; break; } if (w.includes("s")) sFlag = true; continue; }
      if (/^[-+]o$/.test(w) || w === "--rcfile" || w === "--init-file") { i++; continue; }
      if (/^(?:--|\+)/.test(w)) continue;
      operand = i;
      break;
    }
    if (cAt >= 0) {
      // xargs / parallel hand `sh -c` its script: the -c ends the command, or its script is the replace string ({} — or -I's)
      const under = words.slice(0, k).some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w)));
      const script = words[cAt + 1];
      const repl = words.slice(0, k).map((w, i, a) => (/^-(?:I|i|-replace)$/.test(a[i - 1] || "") ? w : null)).filter(Boolean);
      if (!under || (script !== undefined && !/\{\}/.test(script) && !repl.some((r) => script.includes(r)))) return null;
    } else if (!dash && !sFlag && operand >= 0) {
      const pr = procs.find((x) => x.at === operand && !x.out);
      return pr ? fromProc(pr) : null; // a script file
    }
  } else if (p === "cmd") {
    if (restScript(words, raw, k, "cmd")) return null;
  } else if (p === "pwsh" || p === "powershell") {
    const r = restScript(words, raw, k, p);
    if (r && r.script.trim() !== "-") return null;
    if (!r) {
      for (let i = k + 1; i < words.length; i++) {
        const w = words[i];
        if (!/^[-/]/.test(w)) return null; // pwsh's positional is -File
        const o = pwshOption(w);
        if (o === "file") { if (words[i + 1] !== "-") return null; break; }
        if (o === "value") i++;
      }
    }
  } else if (p === "iex" || p === "invoke-expression") {
    if (words.length > k + 1) return null; // a script argument: read as the shell's word
  } else return null;
  const pr = procs.find((x) => x.stdin);
  if (pr) return fromProc(pr);
  if ((words.docs || []).length || (words.herestrings || []).length) return null; // a heredoc / here-string: read where the lexer meets it
  if (words.pipeFrom) { const t = shellProducedText(words.pipeFrom); return t == null ? { unknown: true } : { script: t, mode }; }
  return words.stdinRedir ? { unknown: true } : null;
}
// The text a simple command prints, when it can be read from the command itself — echo / print / Write-Output / write (its words;
// escapes read as `echo -e` would), printf (its format with the arguments put in), cat (or nothing) with a heredoc / here-string, a
// PowerShell string expression ('…', '…' + '…') — else null.
function shellProducedText(seg) {
  const words = seg, raw = seg.raw || seg;
  const k = programAt(words, raw);
  const docs = (seg.docs || []).map((h) => h.body).filter((b) => typeof b === "string").concat(seg.herestrings || []);
  const p = k >= 0 ? approvalProgram(words[k]) : "";
  const unesc = (t) => t.replace(/\\(n|t|r|\\)/g, (m, e) => ({ n: "\n", t: "\t", r: "\r", "\\": "\\" })[e]);
  if (docs.length && (k < 0 || (p === "cat" && words.slice(k + 1).every((w) => w === "-")))) return docs.join("\n");
  if (k < 0) return null;
  if (k === 0 && (/\s/.test(words[0]) || words[1] === "+")) return words.filter((w) => w !== "+").join(words[1] === "+" ? "" : " "); // a PowerShell string
  if (/^(?:echo|echo\.|print|write-output|write)$/.test(p)) {
    let i = k + 1;
    while (i < words.length && /^-[neE]+$/.test(words[i])) i++;
    return unesc(words.slice(i).join(" "));
  }
  if (p === "printf") {
    const args = words.slice(k + 1);
    if (args[0] === "--") args.shift();
    if (args[0] === "-v") return null; // printf -v VAR: prints nothing
    const fmt = args.shift() || "";
    const text = fmt.replace(/%(?:[-+ #0]*\d*(?:\.\d+)?)([sbqdiouxXcfeEgG%])/g, (m, c) => (c === "%" ? "%" : args.length ? args.shift() : ""));
    return unesc(text) + (args.length ? " " + args.join(" ") : "");
  }
  return null;
}
// A process substitution's text → the text it prints (every simple command in it prints visible text — shellProducedText), or null.
function shellProcText(text) {
  const segs = shellCommandWords(text, "bash");
  if (!segs.length) return "";
  const parts = segs.map(shellProducedText);
  return parts.some((x) => x == null) ? null : parts.join("\n");
}
// the edit guard on the shell (hooks/guard-hook.js, Bash / PowerShell / Monitor): the files a command writes, removes,
// replaces or copies into (shellSegOps — the approval guard's own reader; nested scripts read too), as it names them (relative to its
// cwd — and, after a `cd` in the command, to that folder too), `~` expanded; a path that starts with an unknown variable is left out
// ($TMP/x.ts); on win32 (`win`, the platform's by default) a path is also read with Win32's trailing dots / spaces dropped. Bounded: 64
// paths. guardCheck decides which are code.
function shellWriteTargets(command, mode, win = process.platform === "win32") {
  const out = [];
  const ctx = { vars: Object.create(null), cwd: "", win: win === true, collect: (o, m, c) => { for (const p of shellOpPaths(o, m, c)) if (out.length < 64) out.push(p); } };
  shellApprovalActions(String(command == null ? "" : command).slice(0, APPROVAL_COMMAND_MAX), "deny", 0, mode === "ps" ? "ps" : "bash", {}, ctx);
  return [...new Set(out)];
}
// A word of a joined script: one holding whitespace is quoted again ("C:\My Tools\cli\dev-spec.js"), so the script keeps its words.
const joinScriptWords = (list) => list.map((w) => (/\s/.test(w) && !w.includes('"') ? '"' + w + '"' : w)).join(" ");
// the POSIX shells whose `-c script arg0 arg1 …` hands the script its positional parameters.
const APPROVAL_POSIX_SHELLS = new Set(["bash", "sh", "zsh", "dash", "ksh"]);
// A -c script with $0 … $9, ${N}, "$@" / $@ / $* replaced by the words after it (arg0 is $0), each quoted when it holds whitespace.
// ctx: the script it builds is bounded as tracking's values are (shellBuilt — 1.41.1 review 2, R2H-F4: `sh -c '$1'×16,000 … x <30 K>`
// built 480 M characters): past the read limit nothing is put in any more, the script reads as "" and the command is too long.
function withPositionals(script, args, ctx) {
  const q = (w) => joinScriptWords([w]);
  const rest = joinScriptWords(args.slice(1));
  const s0 = String(script);
  let size = s0.length, over = false;
  const fail = () => { over = true; shellBuilt(ctx || {}, APPROVAL_COMMAND_MAX + 1); return ""; };
  const put = (m, v) => {
    if (over) return "";
    size += v.length - m.length;
    return size > APPROVAL_COMMAND_MAX ? fail() : v;
  };
  // (`rest` was a replacement STRING — $$ $& $` $' read in it: the same text, built piece by piece within the bound)
  const expand = (m, offset, str) => {
    if (!rest.includes("$")) return rest;
    let o = "";
    for (const t of rest.match(/\$[$&`']|[^$]+|\$/g)) {
      const piece = t === "$$" ? "$" : t === "$&" ? m : t === "$`" ? str.slice(0, offset) : t === "$'" ? str.slice(offset + m.length) : t;
      if (size + o.length + piece.length > APPROVAL_COMMAND_MAX) return null;
      o += piece;
    }
    return o;
  };
  const out = s0.replace(/"\$(?:@|\{@\})"|\$(?:@|\*|\{[@*]\})/g, (m, offset, str) => { if (over) return ""; const v = expand(m, offset, str); return v === null ? fail() : put(m, v); })
    .replace(/"?\$(?:([0-9])|\{([0-9])\})"?/g, (m, a, b) => { const v = args[Number(a !== undefined ? a : b)]; return put(m, v === undefined ? "" : q(v)); });
  return over ? "" : out;
}
// The index of a JavaScript runtime's stdin script marker in a simple command (`node - approve …`: the `-`; `node < cli/dev-spec.js`:
// the runtime itself, no arguments), after launchers / env assignments and the runtime's options — or -1.
function stdinScriptAt(words, raw) {
  let runtime = null;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!runtime) {
      if (w === "" || /^[A-Za-z_]\w*=/.test(w)) continue;
      const p = approvalProgram(w);
      if (APPROVAL_STDIN_RUNTIMES.has(p)) { runtime = p; continue; }
      if (APPROVAL_WRAPPERS.has(p) || w.startsWith("-")) continue;
      return -1;
    }
    if (w === "-") return i;
    if (w.startsWith("-")) { const vals = APPROVAL_OPTION_VALUES.get(runtime); if (vals && vals.has(w)) i++; continue; }
    return -1; // the runtime runs a script file (devSpecWordAt's business)
  }
  return runtime && (words.redirs || []).some((t) => isDevSpecWord(t)) ? words.length - 1 : -1;
}
// powershell -EncodedCommand / -ec / -e <base64 of UTF-16LE> → the script, or null (not base64, or past APPROVAL_COMMAND_MAX).
function decodePwshEncoded(word) {
  const b = String(word || "").trim();
  if (!b || b.length > APPROVAL_COMMAND_MAX * 2 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b)) return null;
  try { return Buffer.from(b, "base64").toString("utf16le"); } catch { return null; }
}
// cmd's /c /k /r — or pwsh / powershell's -Command / -c (any abbreviation, `-` or `/`), -CommandWithArgs, -EncodedCommand
// (pwshOption), Windows PowerShell's first positional (its default is -Command; pwsh 7's is -File: none) — at words[j] (program
// p): the rest of the words is the script, joined (the raw words: a Windows path keeps its backslashes). → { script, mode } | null
// (1.51) RE_CMD_GLUED_SWITCHES: cmd.exe's other switches glued before its /c /k /r (`/q`, `/d`, `/v:on`, …) — taken off, as spaced
const RE_CMD_GLUED_SWITCHES = /^(?:\/\/?(?![ckr])[a-z](?::[^/\s"]*)?)+(?=\/\/?[ckr])/i;
function restScript(words, raw, j, p, glued) {
  if (p === "cmd") {
    // (`cmd //c …`: Git Bash's spelling of /c — MSYS turns // into /)
    for (let k = j + 1; k < words.length && /^\//.test(words[k]); k++) {
      // (1.51, review 1 R1-PRE-05) switches glued before /c (`/q/c`, `/d/c…`): read as the same switches spaced (the approval reading)
      const lead = (x) => { const m = glued && RE_CMD_GLUED_SWITCHES.exec(x); return m ? x.slice(m[0].length) : x; };
      const w = lead(words[k]), r = lead(String(raw[k]));
      if (/^\/\/?[ckr]$/i.test(w)) return k + 1 < words.length ? { script: joinScriptWords(raw.slice(k + 1)), mode: "cmd" } : null;
      // (1.51) the script glued to the switch (`/c"…"`, `/cdel …`): cmd reads it so
      const g = glued && /^(\/\/?[ckr])(?=.)/i.exec(r); // (the approval guard's reading alone)
      if (g) return { script: [r.slice(g[1].length)].concat(joinScriptWords(raw.slice(k + 1)) || []).join(" "), mode: "cmd" };
    }
    return null;
  }
  if (p !== "pwsh" && p !== "powershell") return null;
  for (let k = j + 1; k < words.length; k++) {
    const w = words[k];
    if (/^[-/]/.test(w)) {
      const o = pwshOption(w);
      // -EncodedCommand (-ec, -e…): its value is the script, base64 of UTF-16LE — decoded and read
      const opt = w.slice(1).toLowerCase();
      if (o === "script" && (opt === "ec" || (opt[0] === "e" && "encodedcommand".startsWith(opt)))) {
        const s = k + 1 < words.length ? decodePwshEncoded(raw[k + 1]) : null;
        return s ? { script: s, mode: "ps" } : null;
      }
      if (o === "script") return k + 1 < words.length ? { script: joinScriptWords(raw.slice(k + 1)), mode: "ps" } : null;
      if (o === "file") return null;
      if (o === "value") k++;
      continue;
    }
    return p === "powershell" ? { script: joinScriptWords(raw.slice(k)), mode: "ps" } : null;
  }
  return null;
}
// Start-Process (saps; PowerShell's `start`) at words[j] → the command line it starts: -FilePath (or the first positional) and
// -ArgumentList / -Args (or the second positional) — a string, a comma list ('a','b' — the lexer joins it as a,b), or an
// @( … ) / ( … ) array (the lexer's next segment) — joined with spaces, as PowerShell hands them to the process. Or null.
const APPROVAL_START_PROCESS = new Set(["start-process", "saps", "start"]);
const START_PROCESS_VALUES = ["credential", "workingdirectory", "redirectstandarderror", "redirectstandardinput", "redirectstandardoutput",
  "windowstyle", "verb", "environment"];
function startProcessLine(words, raw, j, nextSeg, later) {
  let file = null, args = null, argsFlag = false, pos = 0, wd = null, out = null, err = null;
  // (review 5) a comma list spaced after its commas is several words (`'/o', 'a', 'b'`): one value while a word ends with, or the next starts with, a comma
  const commaList = (k) => { let v = raw[k], e = k; while (e + 1 < words.length && (/,$/.test(String(raw[e])) || /^,/.test(String(raw[e + 1])))) v += raw[++e]; return [v, e]; };
  for (let k = j + 1; k < words.length; k++) {
    const w = words[k];
    if (/^-[A-Za-z]/.test(w)) {
      // (review 6) a parameter's value glued to it: `-FilePath:sort.exe`, `-ArgumentList:'…'`, `-RedirectStandardOutput:.specs\roadmap.json`
      const g = /^-([A-Za-z]+):([\s\S]+)$/.exec(String(raw[k] != null ? raw[k] : w)), n = (g ? g[1] : w.slice(1)).toLowerCase().replace(/:$/, "");
      const value = () => (g ? g[2] : raw[++k] != null ? raw[k] : null);
      if (n === "path" || n === "pspath" || (n.length >= 1 && "filepath".startsWith(n))) file = value();
      else if (n === "args" || (n.length >= 1 && "argumentlist".startsWith(n))) { argsFlag = true; if (g) args = g[2]; else if (raw[k + 1] != null) [args, k] = commaList(k + 1); else { args = null; k++; } }
      // (review 6) what Start-Process itself writes, whatever it starts, and the folder it starts it in
      else if (n === "rso" || (n.length >= 17 && "redirectstandardoutput".startsWith(n))) out = value();
      else if (n === "rse" || (n.length >= 17 && "redirectstandarderror".startsWith(n))) err = value();
      else if (n === "wd" || (n.length >= 2 && "workingdirectory".startsWith(n))) wd = value();
      else if (["rsi"].includes(n) || (n.length >= 3 && START_PROCESS_VALUES.some((v) => v.startsWith(n)))) value();
      continue;
    }
    if (pos === 0) file = raw[k];
    else if (pos === 1) { [args, k] = commaList(k); argsFlag = true; }
    pos++;
  }
  if (!file) return null;
  if (argsFlag && (args == null || args === "@") && nextSeg) args = (nextSeg.raw || nextSeg).join(",");
  // (review 6) a list that goes on in the simple commands after this one: a newline after a comma, a `( … )` item (the lexer's own commands)
  for (let i = 0; argsFlag && args != null && later && i < Math.min(later.length, 4); i++) {
    const r = (later[i].raw || later[i]).map(String);
    if (!(/,$/.test(String(args)) || /^,/.test(r[0] || ""))) break;
    let e = 0;
    args += r[0];
    while (e + 1 < r.length && (/,$/.test(r[e]) || /^,/.test(r[e + 1]))) args += r[++e];
  }
  const list = args == null ? [] : String(args).split(",").map((a) => a.trim()).filter(Boolean);
  const line = joinScriptWords([file]) + (list.length ? " " + list.join(" ") : "") + (out ? " > " + joinScriptWords([out]) : "") + (err ? " 2> " + joinScriptWords([err]) : "");
  return (wd ? "cd /d " + joinScriptWords([wd]) + " & " : "") + line;
}
// find … -exec / -execdir / -ok / -okdir <command> … ; (or +) → the actions of each such command (the CLI in its program position).
function findExecActions(words, raw, level, meta) {
  const k0 = programAt(words, raw);
  if (k0 < 0 || approvalProgram(words[k0]) !== "find") return [];
  const out = [];
  for (let k = k0 + 1; k < words.length; k++) {
    if (!/^-(?:exec|execdir|ok|okdir)$/.test(words[k])) continue;
    let e = k + 1;
    while (e < words.length && words[e] !== ";" && words[e] !== "+") e++;
    const sub = words.slice(k + 1, e), subRaw = raw.slice(k + 1, e);
    const at = devSpecWordAt(sub, subRaw);
    if (at >= 0) out.push(...cliApprovalAction(sub.slice(at + 1), level, meta));
    k = e;
  }
  return out;
}
// a revocation (revoke: true — the same gate as an approval: the approval record is the human's) and a waiver's reason /
// expiry (carried into the command the human runs) → the extra fields of an "approve" action (none when absent).
function approvalExtras(revoke, reason, expires) {
  const out = {};
  if (revoke) out.revoke = true;
  if (approvalStr(reason)) out.reason = approvalStr(reason);
  if (approvalStr(expires)) out.expires = approvalStr(expires);
  return out;
}
function mcpApprovalAction(tool, ti, level, meta) {
  const base = { source: "mcp", project: approvalStr(ti.projectDir) };
  if (tool === "spec_approve") {
    return [Object.assign({ kind: "approve", feature: approvalStr(ti.name), phase: approvalStr(ti.phase), through: approvalStr(ti.through),
      role: approvalStr(ti.role), by: approvalStr(ti.by), force: ti.force === true }, approvalExtras(ti.revoke === true, ti.reason, ti.expires), base)];
  }
  // spec_feature remove without confirm: true only previews what it would delete; archive / rename / restore / flow / protect aren't
  // approvals. unprotect (1.36 guard tests) lifts a protected test's protection, protect with accept: true (1.36.0 review 3) accepts its
  // current content: the user's decisions.
  if (tool === "spec_feature") {
    const act = String(approvalStr(ti.action) || "").toLowerCase();
    if (act === "remove" && ti.confirm === true) return [Object.assign({ kind: "remove", feature: approvalStr(ti.name) }, base)];
    // (the file the engine lifts: `file`, else `newName` — manageFeature's `opts.file ?? arg`; 1.36.0 review 1: the question named none)
    if (act === "unprotect" || (act === "protect" && ti.accept === true)) {
      return [Object.assign({ kind: "guard-down", setting: act === "unprotect" ? "unprotect" : "accept", feature: approvalStr(ti.name), file: approvalStr(ti.file != null ? ti.file : ti.newName), reason: approvalStr(ti.reason) }, base)];
    }
    return [];
  }
  // spec_add_track {remove: true} turning off +tdd / +ai (the gates they carry); adding a track is never one.
  if (tool === "spec_add_track") {
    // (`track`: the schema's string; an array, or a `tracks` key, read too — a superset)
    const tracks = ti.remove === true ? approvalGatedTracks([].concat(ti.track == null ? [] : ti.track, ti.tracks == null ? [] : ti.tracks)) : [];
    return tracks.length ? [Object.assign({ kind: "guard-down", setting: "track", feature: approvalStr(ti.name), tracks }, base)] : [];
  }
  // spec_init: only what LOWERS a protection (the approval guard, the evidence mode, roles, project checks, the stop gate, the edit guard).
  return initGuardDowns({ approvalGuard: approvalGuardInput(ti.approvalGuard), evidence: evidenceModeInput(ti.evidence), stopCheck: ti.stopCheck === false ? false : undefined,
    guard: guardInput(ti.guard), roles: initRolesInput(ti.approvalRoles), checks: initChecksInput(guardianChecks(ti.checks, ti.guardian)) }, level, meta).map((a) => Object.assign(a, base));
}
// The command the human runs instead (`! node "<clone>/cli/dev-spec.js" approve <f> <phase> …`), or null when there is none (a
// shell write of roadmap.json). A value from the agent's call goes in only when it is plainly safe to paste into bash / PowerShell
// (else a <placeholder>): no quote, $, backtick, backslash or !.
function approvalCommand(a, cli) {
  const safe = (v, re) => (typeof v === "string" && re.test(v) ? v : null);
  const word = (v, ph) => safe(v, /^[\p{L}\p{N}_.-]{1,80}$/u) || ph;
  const name = (v) => { const s = safe(v, /^[\p{L}\p{N} _.@+,-]{1,120}$/u); return s ? (/\s/.test(s) ? '"' + s + '"' : s) : "<feature>"; };
  if (a.kind === "unreadable") return null; // a command the guard can't read: there is no CLI line to suggest
  const words = [i18n.cliPrefix(cli)]; // `node "<cli>"`, quoted like every runnable CLI line (i18n/common.js cliQuote)
  if (a.kind === "remove") words.push("feature", "remove", name(a.feature), "--yes");
  else if (a.kind === "guard-down") {
    // a write / edit of the file itself (or of the harness-observed log — evidence is recorded by the harness, never by hand):
    // the user makes it
    if (a.setting === "roadmap" || a.setting === "state" || a.setting === "observed" || a.setting === "specs" || a.setting === "link" ||
      String(a.setting).startsWith("guardian-")) return null; // (dev-guardian's launcher, baseline, baseline update — 1.30)
    if (a.setting === "track") words.push("add-track", name(a.feature), ...(Array.isArray(a.tracks) ? a.tracks : []).map((t) => word(t, "<track>")), "--remove");
    else if (a.setting === "evidence") words.push("init", "--evidence", "reported");
    else if (a.setting === "stopCheck") words.push("init", "--stop-check", "off");
    else if (a.setting === "guard") words.push("init", "--guard", ["on", "scope", "tests"].includes(a.to) ? a.to : "off"); // the level asked for (1.36: scope printed off)
    else if (a.setting === "unprotect" || a.setting === "accept") { // 1.36 guard tests: the lift (1.36.0 review 3: or the accept), its
      // file and reason only when plainly safe to paste
      const file = safe(typeof a.file === "string" ? a.file.replace(/\\/g, "/") : a.file, /^[\p{L}\p{N} _.@+,:/()~-]{1,400}$/u);
      words.push("feature", a.setting === "accept" ? "protect" : "unprotect", name(a.feature), file ? (/[^\p{L}\p{N}_.@+,:/~-]/u.test(file) ? '"' + file + '"' : file) : "<file>",
        ...(a.setting === "accept" ? ["--accept"] : []), "--reason", "\"" + (safe(a.reason, /^[\p{L}\p{N} _.,:;@+()/-]{1,200}$/u) || "<reason>") + "\"");
    }
    else if (a.setting === "roles") {
      const map = isObj(a.to) ? a.to : {};
      words.push("init", "--roles", Object.keys(map).length ? '"' + Object.entries(map).map(([p, r]) => p + "=" + r.join("+")).join(",") + '"' : "none");
    } else if (a.setting === "check" && a.name === "guardian" && (a.to == null || a.to === GUARDIAN_COMMAND)) {
      words.push("init", "--guardian", a.to == null ? "off" : "on"); // dev-guardian's gate (1.29)
    } else if (a.setting === "check") {
      const n = safe(a.name, /^[A-Za-z0-9][A-Za-z0-9._:-]{0,39}$/) || "<name>";
      words.push("init", "--check", '"' + n + "=" + (a.to == null ? "" : safe(a.to, /^[\p{L}\p{N} _.@+,:/=-]{1,200}$/u) || "<command>") + '"');
    } else words.push("init", "--approval-guard", a.to);
  } else {
    words.push("approve", name(a.feature));
    if (a.through) words.push("--through", word(a.through, "<phase>"));
    else words.push(word(a.phase, "<phase>"));
    if (a.role) words.push("--role", word(a.role, "<role>"));
    if (a.revoke) words.push("--revoke"); // the human revokes — never an approve line in its place
    else if (a.force) words.push("--force");
    // the reason (a waiver's, a revocation's) and the expiry go in only when plainly safe to paste, else a placeholder
    if (a.reason) words.push("--reason", "\"" + (safe(a.reason, /^[\p{L}\p{N} _.,:;@+()/-]{1,200}$/u) || "<reason>") + "\"");
    if (a.expires && !a.revoke) words.push("--expires", word(a.expires, "<YYYY-MM-DD>"));
  }
  const proj = a.project ? safe(a.project.replace(/\\/g, "/"),/^[\p{L}\p{N} _.@+,:/()~-]{1,400}$/u) : null;
  if (proj) words.push("--project", '"' + proj + '"');
  return words.join(" ");
}

// The approval guard's decision for ONE tool call (the PreToolUse payload: tool_name + tool_input) at `level` ("off" | "ask" |
// "deny" — the project's meta.approvalGuard, read by the caller). Pure. → { decision: "allow" | "ask" | "deny", why, level, … };
// why (stable): off · no-payload · not-pre-tool-use · not-an-approval · approval. On an approval: `actions` [{kind: approve |
// remove | guard-down, source: mcp | cli | shell, feature, phase, through, role, by, force, setting (guard-down: approvalGuard |
// evidence | roles | check | stopCheck | guard | roadmap), from, to, name, removed, project}], `force`, `command` (what the human
// runs, `!`-prefixed — opts.plain: without the `!`, for the MCP server; null when there is none), `reason` (localized — opts.lang:
// the user reads it for ask, the agent for deny) and, for deny, `userNote` (the line the user sees). opts.cli: the CLI path shown (default: this clone's cli/dev-spec.js);
// opts.meta: the project's roadmap.json meta (what a spec_init / `init` change is compared with — absent: unknown, fail closed).
// opts.held / opts.away (1.46, the approval hook's facts about the level): the repository's record holds it; the user's away grant
// raised it from ask to deny — each only changes the reason's closing words.
// opts.later (1.49, the approval hook's): false — leave out what only the file system can tell (the answer's `later`: true where there is).
// opts.proof (1.57, the approval hook's): true — ask the disk for the proof a clean-up's folder is plain; open in the answer: a refusal, or an ask, that only such
// a proof would take back, not asked for or not given.
// opts.resolveFeature (the MCP server): name → the slug the engine resolves it to, or null; a resolved action shows (and
// its command names) that slug, never the raw argument — slugify drops text in other scripts, which must not reach the question.
// Another concern's guard-down rules — the hook points, each list naming the readers its owner exports (linked; dev-guardian's gate,
// guardian.js, 1.30): approvalShellReaders — one simple command's words → its guard-downs (shellApprovalActions, per command: (words,
// prog, devSpecAt, ctx) → actions — `baseline update`, a DEV_GUARDIAN_CLI= its command sets); approvalActionFilters — the call's actions
// and meta → the ones that apply (dev-guardian's rules guard nothing while no check runs its gate). Its guarded files are probe.js
// guardedFileOf's (the hook reads them too), its pre-filter word probe.js APPROVAL_CANDIDATE_TESTS'. Every reader stays linear.
const approvalShellReaders = () => [guardianShellActions];
const approvalActionFilters = () => [guardianGuardFilter];
function approvalGuardDecision(payload, level, opts = {}) {
  const lvl = approvalGuardInput(level) || "off";
  const allow = (why, extra) => Object.assign({ decision: "allow", why, level: lvl }, extra);
  if (lvl === "off") return allow("off");
  if (!isObj(payload)) return allow("no-payload");
  const event = payload.hook_event_name || payload.hookEventName;
  if (event && event !== "PreToolUse") return allow("not-pre-tool-use");
  const tool = typeof payload.tool_name === "string" ? payload.tool_name : typeof payload.toolName === "string" ? payload.toolName : "";
  const ti = isObj(payload.tool_input) ? payload.tool_input : isObj(payload.toolInput) ? payload.toolInput : {};
  const meta = isObj(opts.meta) ? opts.meta : undefined;
  // win32: a path is also read as Windows reads it — an 8.3 alias of a guarded name, a trailing dot / space (opts.win: the platform's
  // by default; tests read the other one)
  const win = opts.win === undefined ? process.platform === "win32" : opts.win === true;
  // other concerns' rules over a reader's actions (approvalActionFilters — dev-guardian's: its rules guard nothing without its check),
  // applied AS EACH READER RETURNS, before its own fallback: an action a filter drops never stands in for what the call would have been
  // without it — the shell's unparsed ask, the next guarded path of an edit (review 9: `dev-guardian baseline update; eval node <cli>
  // approve …` and an MCP move of .guardian/baseline.json onto .specs/roadmap.json went from ask / deny to allow without the check).
  const keep = (list) => approvalActionFilters().reduce((l, filter) => filter(l, meta), list);
  // (1.57) the one plain folder a clean-up empties (shell-git.js leadFolder): opts.proof — the hook, once it holds the refusal the text gives — asks the disk for
  // the proof that it holds nothing of a .specs/; not asked, or not given, the refusal stands and the answer says so (open)
  const held0 = opts.memo && typeof opts.memo === "object" ? opts.memo : {}, proof = { ask: opts.proof === true, open: false, given: held0.given || (held0.given = new Map()) };
  let actions = [], laterLeft = false; // laterLeft: an ask with folders still to ask the file system about (the hook's second round)
  const m = RE_APPROVAL_MCP.exec(tool);
  // 1.46 (AUTO) opts.away === true: the approval hook RAISED this level from ask to deny (the user's away grant — its fact, never read
  // back from a level). The actions are read at the level the project HAS (ask — R1-HOOKS-01: an `init --approval-guard ask` there is a
  // no-op, never "a lowering from deny"), the decision taken at the raised one.
  const raised = opts.away === true && lvl === "deny";
  const readLvl = raised ? "ask" : lvl;
  // the approval hook got the payload only in part (stdin still open at its 2 s safety net) and that part names
  // dev-spec, .specs/ or an approval tool — what the call does can't be read: ask (never allowed, never refused).
  if (opts.partial === true) actions = [{ kind: "unreadable", why: "partial", source: "hook" }];
  else if (m) actions = mcpApprovalAction(m[1], ti, readLvl, meta);
  else if (APPROVAL_SHELL_TOOLS.has(tool) && typeof ti.command === "string") {
    const mode = tool === "PowerShell" ? "ps" : "bash"; // Monitor runs its command in the Bash tool's shell
    const head = ti.command.slice(0, APPROVAL_COMMAND_MAX);
    if (isObj(opts.whole)) { /* (1.52) its folders alone (below): the rest was read in the hook's rounds before */ }
    else if (ti.command.length > APPROVAL_COMMAND_MAX && approvalCandidateOn(ti.command.slice(APPROVAL_COMMAND_MAX - 64), win)) {
      // past the read limit nothing was seen — an approval after the first 64 KB went through at deny. A
      // command whose unread tail names dev-spec (or .specs) is refused / asked as unreadable; an unread tail that names neither
      // runs nothing of dev-spec's, and the head is read as before.
      actions = [{ kind: "unreadable", why: "too-long", length: ti.command.length, source: "shell" }];
    } else if (approvalCandidateOn(head, win)) {
      // ctx: the payload's cwd (a relative path's folder for Windows' reading of it) and that reading's disk budget
      // (1.45) project: the folder whose guard judges the call (opts.project — the approval hook's candidate): where a git pathspec
      // resolves to, and the -C folder of the one command whose exclude counts (gitCovers, gitRedoExact)
      const ctx = { vars: Object.create(null), cwd: "", win, base: payload.cwd, disk: { left: SHORT_DISK_PATHS }, moreDisk: { left: SHORT_DISK_PATHS }, later: new Map(), laterMore: new Map(), proof, text: head,
        project: typeof opts.project === "string" && opts.project.trim() ? opts.project.trim() : null };
      actions = keep(shellApprovalActions(head, readLvl, 0, mode, meta, ctx));
      // (1.51) a script another process runs keeps its cd and variables: where a child changed what the reading tracks (kids) and the
      // reading refused nothing, the command read once more so, ADDED — its own work count, no file-system question, its folders queued
      // after the first's; past its bound, too long as the first reading would be
      // (review 1, R1-PRE-09) once a project: the hook's later rounds (the same command, project and level — opts.memo, the hook's for that
      // project) take back what it gave in the first — its actions, the folders it queued (by key: those new, those added to) and its bound
      if (ctx.kids && !ctx.tooLong && actions.every((x) => x.kind === "unreadable" && APPROVAL_ASK_WHYS.includes(x.why))) {
        const memo = opts.memo && typeof opts.memo === "object" ? opts.memo : {}, key = JSON.stringify([head, mode, readLvl, win, ctx.project]), lm = ctx.laterMore;
        if (memo.key !== key) {
          const before = new Map([...lm].map(([d, g]) => [d, g.length]));
          const own = { vars: Object.create(null), cwd: "", win, base: payload.cwd, disk: null, moreDisk: null, later: lm, laterMore: lm, proof,
            project: ctx.project, own: true, workMax: APPROVAL_CHILD_WORK, kidAt: ctx.kidAt, text: head };
          const acts = keep(shellApprovalActions(head, readLvl, 0, mode, meta, own));
          Object.assign(memo, { key, acts, queued: [...lm].map(([d, g]) => [d, g.slice(before.get(d) || 0)]).filter(([, g]) => g.length), tooLong: own.tooLong, out: !!own.workOut });
        } else for (const [d, g] of memo.queued) { if (lm.has(d)) lm.get(d).push(...g); else lm.set(d, g.slice()); }
        actions = actions.concat(memo.acts);
        if (memo.tooLong && !ctx.tooLong) { ctx.tooLong = memo.tooLong; if (memo.out) ctx.workMax = APPROVAL_CHILD_WORK; }
      }
      // (1.58) a PowerShell command whose every step only reads: naming .specs/ for a program the guard does not know — the `=` of an assignment above all — asks nothing
      if (actions.length && actions.every((a) => a.why === "specs-arg") && onlyReads(head, mode)) actions = [];
      // (1.41.1, review 1 S1-F3 / review 2 R2H-F2) what its tracking builds passed the read limit, or what its paths are read with passed
      // the work bound (shellBuilt / shellWork — `A=$A$A`, `sh -c '$1'…`): too long to read, as a command past the limit is — refused
      // at deny; every variable after it was read as unknown. `expanded` names which, `length` the bound it passed (the reason says it).
      if (ctx.tooLong) actions.push({ kind: "unreadable", why: "too-long", expanded: ctx.tooLong, length: ctx.tooLong === "total" ? ctx.workMax || APPROVAL_TRACK_WORK : APPROVAL_COMMAND_MAX, source: "shell" });
      // fail closed: the CLI named with an approval word, in a form the lexer can't follow (a launcher it doesn't
      // know, a string built by concatenation, a glob, a variable) — the user is asked instead of the call being allowed.
      if (!actions.length && approvalUnparsed(head, mode)) {
        // (1.58) the CLI held in a variable the text sets once (`CLI=…/dev-spec.js; node "$CLI" status x`): read with it where the name stands
        const held = heldCli(head, mode), own = { vars: Object.create(null), cwd: "", win, base: payload.cwd, disk: null, moreDisk: null, later: null, laterMore: null, project: ctx.project, text: held };
        const acts = held ? keep(shellApprovalActions(held, readLvl, 0, mode, meta, own)) : [];
        actions = acts.length && !own.tooLong ? acts : [{ kind: "unreadable", why: "unparsed", source: "shell" }];
      }
      // (1.58, review 3's verdict) …and where Bash 5.3 runs a command in the shell itself — `${ cmd; }`, `${| cmd; }`: a folder it moves to, a name it sets, its
      // REPLY last past it, and no reading follows them (`echo x >> ${ cd .specs; echo roadmap.json; }`)
      if (!actions.length && mode === "bash" && bashRunsHere(head)) actions.push({ kind: "unreadable", why: "runsHere", source: "shell" });
      // (1.49) last, and only where nothing else stops the call: the folders of a recursive delete the file system has to tell (one that
      // never answers — a dead mount — must not hold up a refusal the text already gives: Human approval guard → The deadline)
      // opts.later false (the hook, with more than one project to ask): not yet — the answer says there is one to come back for
      // (1.50, review 2: R2-GUARD-01) and where everything before only asks: a refusal they give is ADDED — 1.50's readings ask where
      // 1.49's saw nothing (a path a command's output names, cmd.exe's lists), and that ask had taken the parent's deny's place
      // (1.50, review 3: R3-GUARD-03) 1.50's added readings' folders (ctx.laterMore) after the parent's: opts.later "first" (the hook's
      // second round) asks the parent's alone and says whether any are left; otherwise all, the parent's first (the hook's third)
      const asks = !actions.length || actions.every((a) => a.kind === "unreadable" && APPROVAL_ASK_WHYS.includes(a.why));
      const ordered = opts.later === "first" ? [...ctx.later] : [...ctx.later, ...ctx.laterMore];
      const left = opts.later === false ? ctx.later.size + ctx.laterMore.size : opts.later === "first" ? ctx.laterMore.size : 0;
      let held = false;
      if (asks && opts.later !== false) for (const [dir, got] of ordered) { const kept = keep(got); if (kept.length && shellFolderHolds(dir, ctx)) { actions = actions.concat(kept); held = true; break; } }
      if (asks && !held && left) { if (!actions.length) return allow("later", { later: true }); laterLeft = true; }
    }
  } else if (APPROVAL_EDIT_TOOLS.has(tool) && (typeof ti.file_path === "string" || typeof ti.notebook_path === "string")) {
    // a hand edit of .specs/roadmap.json or of a feature's .state.json (its approvals, evidence, history); 
    // of a harness-observed log, the path read as the file system reads it — `./`, `..`, a stream, an 8.3 short name — and
    // through a link to .specs/ (the real path of its folder).
    actions = approvalEditActions([typeof ti.file_path === "string" ? ti.file_path : ti.notebook_path], payload.cwd, false, keep, win);
  } else if (/^mcp__./.test(tool)) {
    // (1.46 X-1) ANY other MCP tool — each string of its arguments, at any key and depth, read as an Edit's path (approvalPathArgs:
    // no key list, no bound); a guarded FILE it names is the call's guard-down whatever the tool's name says (a Playwright screenshot's
    // `filename` on .specs/roadmap.json). The covering reading — a move / rename / delete of .specs/ itself, of a folder or a glob under
    // it (dev-guardian's .guardian/ too) — stays with the file tools by their verb (isMcpFileTool): for every tool it refused 35 of 228
    // real calls naming .specs/ text, files only none.
    actions = approvalEditActions(approvalPathArgs(ti, opts.uriPath), payload.cwd, isMcpFileTool(tool) && /(?:move|rename|delete|remove|unlink)/i.test(tool.replace(/^mcp__.+__/, "")), keep, win);
  }
  // (1.52) …and, where nothing refused the call, the folders it removes, moves or mirrors over whole: does one take this project's .specs/ with
  // it? opts.whole: what removedFolders read (the hook reads the command once for every project), false: not asked (its rounds before);
  // opts.sub: a project found in one of those folders — only a folder that takes it counts, nothing the reading could not follow
  if (opts.whole !== false && APPROVAL_SHELL_TOOLS.has(tool) && typeof ti.command === "string" && actions.every((a) => a.kind === "unreadable" && APPROVAL_ASK_WHYS.includes(a.why))) {
    const W = isObj(opts.whole) ? opts.whole : removedFolders(ti.command, tool === "PowerShell" ? "ps" : "bash", payload.cwd, win);
    // (1.57) opts.part: "older" — the readings of 1.53 alone —, "more" — what 1.57's adds: the hook judges every project by the first before any by the second —; none: both
    const P = opts.project || payload.cwd, disk = opts.later !== false, sub = opts.sub === true, took = W ? wholeTakes(W, P, disk, sub, opts.part) : false;
    // (1.53) …and the state's own files and folders, by what its words stand for
    const got = { later: false, maybe: 0 }, open = W && (W.open || (W.open = new Map())); // (open: by project, what 1.53's reading leaves undecided)
    let reached = [];
    if (W && took !== true) for (const R of readingsOf(W, P, sub, opts.part)) {
      const r = R === W || reached.length ? null : reachTakes(R, P, disk, sub, keep);
      if (!r) continue;
      reached = keep(r.acts);
      got.later = got.later || r.later;
      if (R.more) got.maybe = r.maybe || 0; else open.set(P, r.maybe || 0);
    }
    // (undecided for the one, decided by the other — where that read all of it —: decided)
    if (W && !W.next && !W.told) got.maybe = Math.max(got.maybe, open.get(P) || 0);
    if (reached.length) actions = actions.concat(reached);
    else if (got.later && took !== "later") { if (!actions.length) return allow("later", { later: true }); laterLeft = true; }
    if (took === "later" && !reached.length) { if (!actions.length) return allow("later", { later: true }); laterLeft = true; }
    else if (took && took !== "later") actions = actions.concat(keep([took === true ? shellDown("specs") : { kind: "unreadable", why: "too-long", expanded: "folders", length: APPROVAL_COMMAND_MAX, source: "shell" }]));
    // (1.57) what a condition the text does not decide may take, above .specs/: the after-check looks at the files once the call is over — in the
    // background, or under Monitor, or where the command itself leaves it running (2), it runs on and nothing looks: the user is asked
    else if (got.maybe > (tool === "Monitor" || ti.run_in_background === true ? 0 : 1) && !actions.length && !sub) actions.push({ kind: "unreadable", why: "background", source: "shell" });
    // (1.58) …and what it hands .specs/ to in a way no reading follows
    if (!actions.length && W && !sub && opts.part !== "older" && isLoose(W, P)) actions.push({ kind: "unreadable", why: "carried", source: "shell" });
  }
  actions = keep(actions); // (every reader's list filtered already: a no-op but for the MCP approval tools' and the partial payload's)
  if (opts.projectUnreadable === true && actions.length) actions.push({ kind: "unreadable", why: "project", source: "mcp" });
  if (!actions.length) return allow("not-an-approval", { tool });
  // (1.58) …but for what the command only leaves out (left-out.js): the same command without it, which does more, let through → this one too. (The hook asks so itself, once its rounds are over)
  if (opts.less !== true && opts.later === undefined && opts.whole === undefined && APPROVAL_SHELL_TOOLS.has(tool) && typeof ti.command === "string") {
    const less = withoutLeftOut(ti.command, tool === "PowerShell" ? "ps" : "bash");
    if (less !== null && approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { ...ti, command: less }, cwd: payload.cwd }, level, { ...opts, less: true, memo: undefined }).decision === "allow") return allow("left-out", { tool });
  }
  if (typeof opts.resolveFeature === "function") {
    actions = actions.map((a) => {
      if (typeof a.feature !== "string" || !a.feature) return a;
      let slug = null;
      try { slug = opts.resolveFeature(a.feature); } catch { slug = null; }
      return typeof slug === "string" && slug ? Object.assign({}, a, { feature: slug }) : a;
    });
  }
  const A = i18n.msg(normalizeLang(opts.lang || "en")).approvalGuard;
  // Shown as text (the prompt, the agent's context): one line each, bounded.
  const show = (v) => (v == null ? v : (() => { const s = String(v).replace(/[\u0000-\u001f\u007f]+/g, " "); return s.length > 80 ? s.slice(0, 79) + "…" : s; })());
  const list = actions.map((a) => A.action(Object.assign({}, a, { feature: show(a.feature), phase: show(a.phase), through: show(a.through), role: show(a.role), by: show(a.by),
    name: show(a.name), removed: Array.isArray(a.removed) ? a.removed.map(show) : a.removed, file: show(a.file), reason: show(a.reason) })));
  const text = [...new Set(list)].join("; ");
  const force = actions.some((a) => a.force);
  const cli = typeof opts.cli === "string" && opts.cli ? opts.cli : i18n.DEV_SPEC_SCRIPT;
  const commands = [...new Set(actions.map((a) => approvalCommand(a, cli)).filter(Boolean))];
  // opts.plain (the MCP server, for a client outside Claude Code): the command as a plain runnable line, without
  // Claude Code's `!` prefix (a PowerShell or cmd.exe user can't run `! node …`), and a deny reason that never mentions it.
  const plain = opts.plain === true;
  const command = commands.length ? (plain ? "" : "! ") + commands.join(" && ") : null;
  // summary: the actions as one localized line — what the MCP server's elicitation asks the user about.
  // A command the guard could not follow (why: "unparsed") is never refused outright — it may be no approval at all: ask.
  // (a script fed to a shell out of sight, an unknown program run on .specs/ files, the hook's own failure — the same)
  const decision = actions.every((a) => a.kind === "unreadable" && APPROVAL_ASK_WHYS.includes(a.why)) ? "ask" : lvl;
  // 1.46 opts.held = { level, tracked }: the repository's record is what holds the level — the reason's closing parenthesis says so (S1)
  // 1.46 (AUTO) raised (above): the reason then says what the guard is (ask, the record's clause for it) and why it refused (awayRaised),
  // never "meta.approvalGuard: deny"; an ask (a command it can't read) reads as at ask.
  // (1.65.1) opts.unread: the hook asks with every guard it read off, for a folder it could not read — the closing says that, not `ask`
  const held = opts.unread === true ? A.folderUnread : approvalHeldText(A, opts.held, raised ? "ask" : lvl);
  const closing = raised ? A.awayRaised(held) : held;
  const res = { decision, why: "approval", level: lvl, tool, actions, force, command, summary: text,
    reason: decision === "deny" ? (plain ? A.denyMcp(text, command, closing) : A.deny(text, command, closing)) : A.ask(text, force, raised ? "ask" : lvl, held) };
  if (decision === "deny") res.userNote = A.denyUser(text, command);
  if (laterLeft && decision === "ask") res.later = true;
  if (proof.open) res.open = true;
  return res;
}
// { level, tracked } (approvalGuardState's, held) → the localized clause, else null — only for the level the call is judged at (a
// level raised past the record's for another reason is not the record's doing)
function approvalHeldText(A, h, lvl) {
  const level = isObj(h) ? approvalGuardInput(h.level) : undefined, tracked = isObj(h) ? approvalGuardInput(h.tracked) : undefined;
  return level && tracked && level !== tracked && level === lvl ? A.held(level, tracked) : null;
}
// The project folder of a .specs/ (or dev-guardian's .guardian/) path (the folder holding it) — the project an edit of its roadmap.json /
// .state.json / baseline acts on: the text before the first `.specs` / `.guardian` followed by a separator, its trailing separators taken
// off (one pass — `^(.*?)[\\/]*\.specs` rescanned a run of separators at each step), else null.
function approvalSpecsProject(fp) {
  const t = String(fp);
  const m = /\.(?:specs|guardian)[\\/]/i.exec(t);
  return m ? trimSlashEnd(t.slice(0, m.index)) || null : null;
}
// Edited paths (a Write / Edit / NotebookEdit target, an MCP file tool's path arguments) → the guard-down actions: the first one that is
// .specs/roadmap.json, a .state.json, an observed log or a dev-guardian file (as the file system reads it — approvalEditTargets); with
// `whole` (a move / rename / delete tool) also .specs/ itself, a folder or a glob under it (not an .execution/ folder, a lock), and
// .guardian/ itself (or a glob that may be its baseline). `keep` (approvalGuardDecision's filters) runs on each hit before it is the
// answer: a hit it drops (a dev-guardian file without the check) never hides what comes after it — the reading goes on as if that
// path were not guarded (the whole-folder reading of the same path, the next target, the next path).
function approvalEditActions(paths, cwd, whole, keep = (l) => l, win = process.platform === "win32") {
  for (const p of paths) {
    for (const t of approvalEditTargets(p, cwd, win)) {
      const h = approvalGuardedFile(t);
      if (h) {
        const hit = keep([Object.assign({ kind: "guard-down", setting: h.setting, source: "edit" }, h.setting === "roadmap" ? {} : { feature: h.feature || null }, { project: approvalSpecsProject(t) })]);
        if (hit.length) return hit;
      }
      if (!whole) continue;
      const f = shellPathFacts(t, "ps");
      if ((f.dir || (f.specs >= 0 && (f.folder || f.may))) && !f.execution && !f.lock) return [{ kind: "guard-down", setting: "specs", source: "edit", project: approvalSpecsProject(t + "/") }];
      if (f.guardianHit) {
        const hit = keep([{ kind: "guard-down", setting: "guardian-baseline", source: "edit", project: approvalSpecsProject(t + "/") }]);
        if (hit.length) return hit;
      }
    }
  }
  return [];
}
// (An MCP tool's arguments → the strings that may be paths: approvalPathArgs, probe.js mcpPathArgs — the approval hook's reading too.)
// fail closed — a shell command that names the CLI (dev-spec, a glob that may be it, a string joined from pieces)
// together with an approval word, in a simple command whose program is no text-only program (echo, git, grep, cat…), or a
// JavaScript runtime whose script is a substitution / variable — when the lexer found no action in it. → true: ask the user.
const RE_PS_STOP_AFTER_CLI = /dev-?spec[^\s|;]*\s+--%(?=\s|$)/i;
// The words after the CLI at words[at] → true when its subcommand (the first word after its --flags and their values) can't be read:
// "" (a substitution), a variable, a positional parameter, a word holding $( or a backtick, a PowerShell @splat — or no subcommand at
// all where one may come at run time (xargs / parallel feed it; a PowerShell ( ) expression ends the lexer's simple command).
function cliSubcommandUnread(words, at, mode) {
  let i = at + 1;
  for (; i < words.length; i++) {
    const w = words[i];
    if (w === "--") { i++; break; }
    const m = /^--([A-Za-z][\w-]*)(=[\s\S]*)?$/.exec(w);
    if (!m) break;
    if (m[2] === undefined && !CLI_SWITCHES.has(m[1].toLowerCase()) && i + 1 < words.length) i++;
  }
  const sub = words[i];
  if (sub === undefined) return mode === "ps" || words.slice(0, at).some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w)));
  return sub === "" || RE_APPROVAL_VAR_WORD.test(sub) || /^\$(?:[@*#?!0-9]|\{[@*#0-9])/.test(sub) || /\$\(|`/.test(sub) || (mode === "ps" && /^@(?:[A-Za-z_]|$)/.test(sub));
}
// in Bash the CLI's subcommand word is a glob or a brace expansion (`{approve,}`, `appro?e`, `app[r]ove`,
// `appro{v,}e`) that may expand to a subcommand the guard stands on — the shell expands it (a glob, when a file of that name exists),
// the guard can't know to what: unreadable, whatever approval word the text holds.
const CLI_GUARDED_COMMANDS = ["approve", "feature", "init", "add-track", "merge-state"];
function cliSubcommandGlob(words, at) {
  let i = at + 1;
  for (; i < words.length; i++) {
    const m = /^--([A-Za-z][\w-]*)(=[\s\S]*)?$/.exec(words[i]);
    if (!m) break;
    if (m[2] === undefined && !CLI_SWITCHES.has(m[1].toLowerCase()) && i + 1 < words.length) i++;
  }
  const sub = words[i];
  if (typeof sub !== "string" || !/[*?[{]/.test(sub)) return false;
  const alts = braceExpand(sub, 32, true);
  return alts.over || alts.some((x) => {
    if (!/[*?[]/.test(x)) return CLI_GUARDED_COMMANDS.includes(x.toLowerCase());
    const may = shellGlob(x, "bash");
    return !may || CLI_GUARDED_COMMANDS.some((c) => may(c));
  });
}
const RE_VERBS = new RegExp(RE_APPROVAL_VERB.source, "gi");
// (1.58, review 4) A command name given a meaning of its own in a way no reading follows, in a text that names dev-spec or .specs/ — PowerShell: an alias or a
// function given by a cmdlet, a module, a drive or a provider's path (`Set-Alias sls node`, `$alias:sls='Add-Content'`, `${function:Get-Content} = …`,
// `Set-Item -PSPath Alias::sls …`, `New-Module`, `New-PSDrive -PSProvider Alias`), or a function under a cmdlet's name (`function Select-String {…}; sls …`:
// the built-in alias reaches it); Bash: an alias where aliases are on (`shopt -s expand_aliases`). Asked about (why "redefined"): the readings follow a
// plain `function name {…}` and a Set-Alias to a file cmdlet, never all the ways PowerShell gives a name. Each simple command's words, not the text: a pattern
// or a here-document that only holds such a word is no definition (a PowerShell script nested in a command is read where it is read, shellApprovalActions) —
// but a cmdlet that writes an item or moves the location and an alias: / function: path in the same text are (`Set-Item ('alias:' + 'sls') …`,
// `Set-Location alias:; Set-Item sls …`), and so is a name taken away (review 4's mutants: `Remove-Item alias:sort; sort /o …` is Windows' sort.exe then,
// `Remove-Alias`, `Remove-Module`), a module imported (`Import-Module ./m.psm1`) or the provider's API (`$ExecutionContext.InvokeProvider`)
const RE_PS_DEFINER = /^(?:set-alias|sal|new-alias|nal|import-alias|ipal|remove-alias|new-module|nmo|import-module|ipmo|remove-module|rmo|new-psdrive|ndr|mount)$/i;
const RE_PS_DEFINER_FULL = /^(?:(?:set|new|import|remove)-alias|(?:new|import|remove)-module|new-psdrive)$/i; // (the definer's name, held: `$a = 'Set-Alias'; & $a …`)
const RE_PS_DEFINER_NAME = /[=(,'"\\](?:(?:set|new|import|remove)-alias|(?:new|import|remove)-module|new-psdrive)$/i; // (… and glued: `$a='Set-Alias'`)
// (review 5) what PowerShell 5.1's and 7's built-in aliases stand for (`Get-Alias` on both, measured): a function under one of these names is reached by the
// alias too (`function Sort-Object {…}; sort …`), where the readings follow a call by the function's own name only
const PS_ALIAS_TARGETS = new Set((
  "add-content add-pssnapin clear-content clear-history clear-host clear-item clear-itemproperty clear-variable compare-object connect-pssession " +
  "convert-path convertfrom-string copy-item copy-itemproperty disable-psbreakpoint disconnect-pssession enable-psbreakpoint enter-pssession " +
  "exit-pssession export-alias export-csv export-pssession foreach-object format-custom format-hex format-list format-table format-wide get-alias " +
  "get-childitem get-command get-content get-error get-history get-item get-itemproperty get-itempropertyvalue get-job get-location get-member " +
  "get-module get-process get-psbreakpoint get-pscallstack get-psdrive get-pssession get-pssnapin get-service get-unique get-variable get-wmiobject " +
  "group-object help import-alias import-csv import-module import-pssession invoke-command invoke-expression invoke-history invoke-item " +
  "invoke-restmethod invoke-webrequest invoke-wmimethod measure-object mkdir move-item move-itemproperty new-alias new-item new-module new-psdrive " +
  "new-pssession new-pssessionconfigurationfile new-variable out-gridview out-host out-printer pop-location powershell_ise.exe push-location receive-job " +
  "receive-pssession remove-item remove-itemproperty remove-job remove-module remove-psbreakpoint remove-psdrive remove-pssession remove-pssnapin " +
  "remove-variable remove-wmiobject rename-item rename-itemproperty resolve-path resume-job select-object select-string set-alias set-content set-item " +
  "set-itemproperty set-location set-psbreakpoint set-variable set-wmiinstance show-command sort-object start-job start-process start-service " +
  "start-sleep stop-job stop-process stop-service suspend-job tee-object trace-command wait-job where-object write-output"
).split(" "));
// (review 5) … and a definer, a provider's path or a lookup action anywhere in a text that runs a text or a file (`iex 'Remove-Item alias:sort'`,
// `[scriptblock]::Create('Set-Alias …')`, `$a='sal'; & $a …`, `$ExecutionContext.InvokeCommand.PostCommandLookupAction = {…}`): the nested
// script is read where it is read, but on its own text it names neither dev-spec nor .specs/. (review 6) The words alone too — `alias`, `function`
// (`iex ('Remove-Item {0}:sort' -f 'alias')`) —, never a module's prefix before them (a `\` is no word character: a run of dots made that part
// quadratic); a text that runs: iex, a script block made from text (`GetScriptBlock`, `AddScript`), Invoke-Command, or `&` / `.` before a value,
// a `( … )` or a script file (`&$a`, `. .\x.ps1`) — never before a program by its name (`git add . && …`, `& npm run build`), nor another process
// (pwsh, a job: what it defines stays there). (review 7) Before review 6 any `.` / `&` and a space counted: on the command's own text (its plain
// one has neither quotes nor `\`) a path counts again, quoted or not (`. '.\a b.ps1'`, `& .\a` — a script by a path with no `.ps1` —,
// `&"$PWD\a.ps1"`): a program by its bare name stays out, and so does code a here-string holds (`(&std::fs::read(…".specs/…`, `&'static`)
const RE_PS_DEFINER_ANY = /(?:^|[^\w-])(?:set-alias|sal|new-alias|nal|import-alias|ipal|remove-alias|new-module|nmo|import-module|ipmo|remove-module|rmo|new-psdrive|ndr|mount|alias)(?![\w-])|(?:^|[^\w-])(?:function|filter|workflow)(?![\w-])(?![ \t]+[\w:.-]+[ \t]*[({])/i;
const RE_PS_RUNS_TEXT = /scriptblock|invokescript|addscript|\b(?:iex|invoke-expression|invoke-command|icm)\b|(?:^|[;\s({|=])[.&][ \t]*(?:[$(]|[^\s;|&=({]*\.ps[dm]?1(?![\w.]))/i; // (review 7: a script's name ends where the next `=` / `&` / `(` could begin one — `[^\s;|]*` ran to the text's end from each: `=&` x 30000, 1.7 s)
const RE_PS_RUNS_PATH = /(?:^|[;\s({|=])(?:&[ \t]*|\.[ \t]+)(?:(['"])[^'"\n]*?(?:[\\/]|\.ps[dm]?1\b)|[\w.:~$-]*[\\/])/i;
// (review 6) a lookup action, a member of InvokeCommand named by a value (`$ExecutionContext.InvokeCommand.$n = {…}`) and a module a script takes
// in (`using module .\m.psm1`). (review 7) The action's name anywhere, as before review 6: its setter (`.set_PostCommandLookupAction({…})`) and a
// property table (`.psobject.Properties['PostCommandLookupAction'].Value = …`) set it with no `=` after the name — its name in a search
// (`rg PostCommandLookupAction docs`) is a question again
const RE_PS_LOOKUP = /PostCommandLookupAction|PreCommandLookupAction|CommandNotFoundAction|\bInvokeCommand\s*\.\s*[$(]|(?:^|[;\n{])[ \t]*using[ \t]+module\b/i;
const RE_PS_PROVIDER = /^(?:[\w.]+\\)?(?:alias|function)::?/i, RE_PS_PROVIDER_SET = /\$\{?\s*(?:[\w.]+\\)?(?:alias|function):[^\s=;}]*\}?\s*=(?!=)/i;
const RE_PS_DRIVE_WRITERS = /^(?:set-item|si|new-item|ni|set-content|sc|add-content|ac|copy-item|copy|cp|cpi|rename-item|ren|rni|move-item|mi|move|mv|clear-item|cli|remove-item|ri|rm|rmdir|del|erase|rd|push-location|pushd|set-location|sl|cd|chdir)$/i;
// (review 5) Bash: an alias defined in any spelling — `\alias`, `"alias"`, `alias --`, eval's text, BASH_ALIASES, a name that holds the word —,
// whether aliases are on or not: what turns them on is no closed list (`shopt -s expand_alias''es`, `set -o posix`, `sh -c`, `bash --posix`, `-i`)
// (review 6) — and an alias given a value's text (`alias "$v"`, `alias "$@"`); never a word that ends in `=` before it (`DG_FORM=alias X=y` sets two names), nor a name on the next line (a newline ends the command: `echo "## alias"` then `X=y`)
const RE_BASH_ALIAS = /(?:^|[\s;&|(){}])alias(?:[ \t]+-\S*)*[ \t]+(?:[^\s=;&|]+=|[^\s;&|]*\$)|BASH_ALIASES/;
// (review 5) a name that holds the word, used after it (`a=alias; $a ls='rm -f'`) — (review 7) two passes, never a back-reference to the text's
// end from each `X=alias`: with `=` out of the rule above's lead (review 6) nothing matched first, and `a=alias ` x 8000 took a scan per name
function bashAliasHeld(t) {
  const first = new Map();
  for (const m of t.matchAll(/\b([A-Za-z_]\w*)=alias\b/g)) if (!first.has(m[1])) first.set(m[1], m.index);
  if (first.size) for (const m of t.matchAll(/\$\{?([A-Za-z_]\w*)/g)) if (first.get(m[1]) < m.index) return true;
  return false;
}
// (review 6) a text that reads a file or a text again — `.` / source, eval, a shell (`bash a.sh`, `-c`), BASH_ENV / ENV, `--rcfile`: there every
// here-document's body and here-string counts — a shell by a path too (`/bin/bash a.sh`) —, and the text itself (`cat > a.sh <<'E'` … `. ./a.sh`, `eval "$(cat <<'E' …)"`, `read x <<'E'; eval "$x"`)
const RE_BASH_REREAD = /(?:^|[\s;&|(`{/])(?:source|eval|(?:ba|z|da|k|mk)?sh)(?=[\s;&|)]|$)|(?:^|[;&|(`{\n])[ \t]*\.(?=[ \t])|\b(?:BASH_)?ENV=/; // (`--rcfile` needs a shell's name: read already; BASH_ENV, a script run by its #! line too)
const RE_RUNS_HELD = /\$\{[\s|]|\$\{?[A-Za-z_]\w*\}?\{[\s|]|\\(?:x24|0?44|u0024|U00000024)\{[\s|]/, RE_REREADS = /(?:^|[\s;&|(`])(?:eval|source|\.|(?:ba|z|da|k)?sh)(?=\s|$)/; // (review 5, the runsHere push)
// (review 6) a function a text defines, read the way a simple command's is (below): under the name of a command one of PowerShell's built-in
// aliases stands for, a name the guard reads as harmless (review 7) or a name no reading keeps — `iex 'function Get-Content { Remove-Item @args }'`
// (a nested text that names no .specs/ is not read)
const RE_PS_DEF_ANY = /(?:^|[^\w-])(?:function|filter|workflow)[ \t]+([\w:.-]+)[ \t]*[({]/gi;
function psDefinesTarget(text) {
  for (const m of String(text).matchAll(RE_PS_DEF_ANY)) if (!/^[\w-]+$/.test(m[1]) || PS_ALIAS_TARGETS.has(m[1].toLowerCase()) || APPROVAL_TEXT_PROGRAMS.has(m[1].toLowerCase())) return true; // (a scope's prefix is a name no reading keeps)
  return false;
}
function redefines(command, mode, segs) {
  const text = String(command);
  const plain = approvalPlain(text);
  if (!/\.specs|dev-?spec|guardian/i.test(plain)) return false; // (review 5: dev-guardian's files are guarded too)
  // (Bash: the words the lexer reads — a quoted word, eval's or -c's text, a here-document a shell is fed — never a body written to a file)
  if (mode === "bash") {
    const words = approvalPlain(segs.map((s) => s.join(" ")).join("\n")), again = RE_BASH_REREAD.test(words); // (the commands' own words: never a body written to a file)
    const read = approvalPlain(segs.map((s) => [...s, ...(again || s.stdinShell ? [...(s.herestrings || []), ...(s.docs || []).map((d) => String(d.body || ""))] : [])].join(" ")).join("\n"));
    return RE_BASH_ALIAS.test(read) || bashAliasHeld(read);
  }
  if (mode !== "ps") return false;
  if (RE_PS_PROVIDER_SET.test(text) || (/invokeprovider/i.test(text) && /(?:alias|function):/i.test(text))) return true; // (`$alias:sls='Add-Content'`, `${function:Get-Content} = …`)
  if (RE_PS_LOOKUP.test(plain) || ((RE_PS_RUNS_TEXT.test(plain) || RE_PS_RUNS_PATH.test(text)) && (RE_PS_DEFINER_ANY.test(plain) || psDefinesTarget(plain)))) return true;
  let writes = false, drive = false;
  const bare = (w) => String(w || "").replace(/^[\w.]+\\/, ""); // (review 5: `Microsoft.PowerShell.Utility\Set-Alias`)
  for (const s of segs) {
    let k = programAt(s, s.raw || s);
    // (review 5) an assignment's command: `$null = sal …`, `$x = Remove-Item alias:sort`
    while (k >= 0 && k + 1 < s.length && (s[k] === "=" || (/^\$/.test(String(s[k])) && /^[-+*/%?]?\??=$/.test(String(s[k + 1]))))) k += s[k] === "=" ? 1 : 2;
    if (k >= 0 && /^[.&]$/.test(s[k])) k++; // (`. Set-Alias …`, `& Set-Alias …`)
    const p = k >= 0 ? bare(s[k]) : "", name = String(s[k + 1] || "").split(/[({]/)[0], next = name.replace(/^(?:global|script|local|private):/i, "").toLowerCase();
    if (RE_PS_DEFINER.test(p) || s.some((w, j) => RE_PS_DEFINER_NAME.test(String(w)) || ((RE_PS_DEFINER_FULL.test(bare(w)) || RE_PS_DEFINER.test(String(w))) && /=$/.test(String(s[j - 1] || ""))))) return true;
    // (a function under the name of a command one of PowerShell's built-in aliases stands for — the alias reaches it —, or a name the
    // definitions' reader keeps no body for: `function sort.exe {…}`, `function global:grep {…}` — review 5; a workflow, PowerShell 5.1's — review 6.
    // (review 7) And a name the guard reads as harmless (`APPROVAL_TEXT_PROGRAMS`): review 6 took it out — a call by the function's own name is
    // followed through its body —, but a body that passes its arguments on is not (`function head { Remove-Item @args }; head .specs\roadmap.json`)
    if (/^(?:function|filter|workflow)$/i.test(p) && (APPROVAL_TEXT_PROGRAMS.has(next) || PS_ALIAS_TARGETS.has(next) || (name && !/^[\w-]+$/.test(name)))) return true;
    writes = writes || RE_PS_DRIVE_WRITERS.test(p);
    drive = drive || s.some((w) => RE_PS_PROVIDER.test(String(w)));
  }
  return writes && drive;
}
function approvalUnparsed(command, mode) {
  if (mode === "bash") {
    for (const words of shellCommandWords(command, mode)) {
      const at = devSpecWordAt(words, words.raw || words);
      if (at >= 0 && cliSubcommandGlob(words, at)) return true;
    }
  }
  const plain = approvalPlain(command);
  // the approval word in the plain text — a ${X:-approve} / ${X:=…} default too — or in the raw text (`printf 'approve\nalpha'`)
  if (!RE_APPROVAL_VERB.test(plain.replace(/:[-=+?]/g, " ")) && !RE_APPROVAL_VERB.test(String(command))) return false;
  const verbs = (t) => (t.match(RE_VERBS) || []).map((x) => x.replace(/^[^\w-]/, "").toLowerCase());
  if ([plain.replace(/:[-=+?]/g, " "), String(command)].every((t) => onlyChecks(verbs(t), shellCommandWords(command, mode)))) return false; // (1.58)
  const mentions = (list) => list.some((w) => /dev-?spec/i.test(w) || devSpecGlob(w)) || /dev-?spec/i.test(list.join("").replace(/\+/g, ""));
  // (review 4: the name as the shell gives it — a word the lexer decoded, `$'cli/dev\x2dspec.js'`, a glob `cli/dev-sp?c.js`, a text fed through a
  // here-string or a here-document, its line continuations gone, the name written out — never a glob there, nor its words joined: a script's `/**`
  // or `*` is no CLI — but where what the text prints is run, a glob of it too, `$(cat <<< "node cli/dev-sp?c.js approve …")` —, not the plain text alone)
  const segs = shellCommandWords(command, mode), fed = (s) => (s.herestrings || []).concat((s.docs || []).map((d) => String(d.body || ""))).map((x) => String(x).replace(/\\\r?\n/g, ""));
  const spoken = mode === "bash" ? spokenIn(segs) : new Set(); // (1.58: `$(echo node cli approve x tasks)`)
  const runs = (s) => spoken.has(s) || (mode === "bash" && saysItself(s, 0, segs));
  const fedNames = (s) => fed(s).some((x) => /dev-?spec/i.test(x) || (runs(s) && x.split(/\s+/).some((w) => devSpecGlob(w))));
  const named0 = /dev-?spec/i.test(plain), named = named0 || segs.some((s) => mentions(s) || fedNames(s)); // (review 6: a glob counts wherever it stands — review 5 narrowed it to a command that runs, which in PowerShell is none)
  for (const words of segs) {
    const raw = words.raw || words;
    const at = devSpecWordAt(words, raw);
    if (at >= 0) {
      // the CLI where it runs, its subcommand a value the guard can't read — a variable (`A=approve; node cli $A`,
      // PowerShell's `$s`), a substitution (`$(echo approve)`, backticks, `"$(printf approve)"`), `"$@"` / `${args[@]}`, a PowerShell
      // ( ) expression or @splat, or nothing at all under xargs (`echo approve a b | xargs node cli`): ask.
      if (cliSubcommandUnread(words, at, mode)) return true;
      // PowerShell's --% right after the CLI: the rest reaches it raw — the lexer found no action in it, yet the text holds an
      // approval word (`node cli --% status "x" approve`): ask.
      if (mode === "ps" && RE_PS_STOP_AFTER_CLI.test(command)) return true;
      // the CLI read where it runs (`dev-spec status x`, `approve a b --help`, a preview): the lexer's answer stands
      continue;
    }
    if (named0 && stdinScriptAt(words, raw) >= 0) continue;
    const k = programAt(words, raw);
    const p = k >= 0 ? approvalProgram(words[k]) : "";
    if (mentions(words.concat(raw, words.redirs || [])) && (!APPROVAL_TEXT_PROGRAMS.has(p) || spoken.has(words))) return true;
    // (review 3's verdict) … what it prints from a here-string or a here-document: `$(cat <<< "node cli approve x tasks")`
    if (spoken.has(words) && fedNames(words)) return true;
    // (review 4) …or one whose program a substitution gives, fed such a text: `"$(echo bash)" <<< "node cli approve x tasks"`
    if (mode === "bash" && named && saysItself(words, 0, segs) && fedNames(words)) return true;
    // `node $(echo cli/dev-spec.js) approve …`, `node $p approve …` ($p = 'cli/dev-spec.js'): the script is a substitution or a variable
    if (named) {
      const r = words.findIndex((w) => APPROVAL_STDIN_RUNTIMES.has(approvalProgram(w)) || approvalProgram(w) === "deno");
      if (r >= 0 && r + 1 < words.length && (words[r + 1] === "" || RE_APPROVAL_VAR_WORD.test(words[r + 1]))) return true;
    }
  }
  return false;
}

module.exports = { GUARD_LEVELS, guardRank, shellStateCopy, shellTrack, shellApprovalActions, shellProducedText, RE_UNI_BLANK, RE_CMD_UNI_BLANK, cdJoin, shellWriteTargets, decodePwshEncoded,
  approvalCommand, approvalGuardDecision, initGuardDowns, __link }; // (initGuardDowns: 1.54 — the after-check judges two metas with it)
