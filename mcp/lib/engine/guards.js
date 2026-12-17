"use strict";

/**
 * dev-spec-driven engine — the edit guard, the stop gate and the human approval guard.
 * Guard mode (meta.guard: on | scope | tests — hooks/guard-hook.js; tests' protected tests: protect.js), the end-of-turn stop gate (hooks/stop-hook.js: a "done"
 * claim with unverified recent ticks is sent back) and the human approval guard (meta.approvalGuard — hooks/
 * approval-hook.js: a pure decision over one PreToolUse payload, with its shell lexer). The lexer reads CLI_SWITCHES (the CLI's
 * boolean switches) from mcp/lib/probe.js, where the CLI reads it before the engine loads (1.30); the facade's is this module's export.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const i18n = require("../i18n.js");
// guardTargetPath(p, win?): a Write / Edit target as the Windows file system reads it — an NTFS stream suffix on the last segment
// dropped (`a.ts::$DATA` IS a.ts), Git Bash's `/c/…` read as `C:/…` (both were read as no code / outside the project and allowed with
// the guard on). approvalEditTargets(fp, cwd, win?): the paths the file system reads a target as — resolved (`./`, `..`, a stream
// suffix taken out) plus its real path on every platform (an 8.3 short name, a folder linked to .specs/); never a disk call on a
// network path. ONE reading, the project probe's (mcp/lib/probe.js fsTargetPath / editTargets — the cases there): the approval hook's
// pre-check reads the same functions before the engine loads.
const { fsTargetPath: guardTargetPath, editTargets: approvalEditTargets } = require("../probe.js");
// The guards' shared readings (probe.js — the hooks read the same ones before the engine loads, every one linear in its input): the
// approval pre-filter (approvalPlain, approvalCommandMayBe, RE_APPROVAL_VERB), the guarded files by path (guardedFileOf), another MCP server's
// file tools and their path arguments (isMcpFileTool, mcpPathArgs), a trailing-separator trim (trimSlashEnd), git's writers by
// pathspec (GIT_PATHSPEC_WRITERS — the pre-filter's list, 1.45), git's options that take a value and the commands git ships (FX1:
// GIT_VALUE_OPTIONS, GIT_COMMANDS — one list each, the pre-filter's too).
const { approvalPlain, approvalMayBe, approvalCommandMayBe, gitTickWrite, RE_APPROVAL_VERB, guardedFileOf, isMcpFileTool, mcpPathArgs: approvalPathArgs, trimSlashEnd,
  RE_APPROVAL_MCP, GIT_PATHSPEC_WRITERS, GIT_VALUE_OPTIONS, GIT_COMMANDS, isGitWord, CLI_SWITCHES } = require("../probe.js"); // CLI_SWITCHES: the CLI's boolean switches — the lexer's (one list, the CLI's too)
// Windows' own readings of a path (1.30.1, probe.js — the edit tools' reading above walks the same way): an 8.3 alias of a guarded name
// (mayShortName / shortNamesRead — the rule; longPath — through the file system), Win32's trailing dots and spaces (winPathTrim).
const { mayShortName, mayShortOf, shortAliasesOf, mayShortIn, shortNamesRead, winPathTrim, longPath, realPathLoose, projectsIn, wholeCommandMayBe, folderOpStarts } = require("../probe.js"); // load time
// 1.46 the guards' floor (probe.js — the hooks read the same, before the engine loads): the repositories holding a project (gitSites), a
// site's record read raw (siteRecordRead), THE parse of an entry and the max over the sites (ratchetFloorOf), the ladders' order.
const { ladderRank, gitSites, siteRecordRead, ratchetEntryOf, ratchetFloorOf, ratchetMeta, RATCHET_LADDERS, specsHoldProject } = require("../probe.js"); // load time
const { CTX } = require("./ctx.js"); // load time — the read-cache scope the floor's reading is memoized in
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let activeTasks, approvalRolesFrom, checksInput, guardianChecks, GUARDIAN_COMMAND, detectTracks, evidenceModeInput, evidenceRecords, existingFeature,
  expectsFail, featureDirs, featureLang, FOLD_CASE, globMatcher, guessLang,
  implementsRel, insideDirAlias, isCodeFile, isDevSpecDir, isDirSafe, isFeatureFolder, isImplementsGlob, isObj, isRecord,
  isTestFile, loadRoadmap, normalizeLang, own, parseApprovalRolesText, projectChecks, projectLang, readIfExists, readRoadmap, readState, replaceHtmlCommentSpans, resolveTask, taskInactiveLines, roadmapPath, safeReaddir, specsRoot, spikeInfo,
  statePath, suiteLabel, suiteStatus, taskBlocks, taskMarkers, taskSchedule, toPosix, userDefaults,
  validateApprovalRoles, verificationStatus, withRoadmapLock, writeRoadmap, phaseFile, withFeatureLock, writeFileAtomic, pwshOption,
  decodeText, isNetworkPath, runProvesVerify, withinRoot;
let approvedContentSame, proofIncomplete; // gates.js (the guard's stale tasks approval) · evidence.js (an incomplete command runs nothing)
let folderHoldsCode; // scan.js — a folder a command removes or moves as a whole, read for code (the edit guard)
let builtinStopGate; // markdown.js — the stop gate's lists of every language from the corpus (stopPatterns)
let guardianShellActions, guardianGuardFilter; // guardian.js — dev-guardian's gate rules (1.30), read through the hook points below
let protectedTestDecision; // protect.js — 1.36 guard tests: an edit of a protected test (guardCheck)
let existsRaw, specsReadBlocked; // files.js — the read gate (1.41.1): a linked roadmap.json is a gone one; a linked report is none
let readCacheKey, withLockFile, ensureDir, ROADMAP_LOCK_FILE, stateData, mergeTime; // files.js · state.js — 1.46 the guards' floor
function __link(E) { ({ readCacheKey, withLockFile, ensureDir, ROADMAP_LOCK_FILE, stateData, mergeTime, existsRaw, specsReadBlocked,protectedTestDecision, builtinStopGate, folderHoldsCode, guardianShellActions, guardianGuardFilter, approvedContentSame, proofIncomplete, activeTasks, approvalRolesFrom, checksInput, guardianChecks, GUARDIAN_COMMAND, detectTracks, evidenceModeInput, evidenceRecords,
  existingFeature, expectsFail, featureDirs, featureLang, FOLD_CASE, globMatcher,
  guessLang, implementsRel, insideDirAlias, isCodeFile, isDevSpecDir, isDirSafe, isFeatureFolder, isImplementsGlob, isObj, isRecord,
  isTestFile, loadRoadmap, normalizeLang, own, parseApprovalRolesText, projectChecks, projectLang, readIfExists, readRoadmap, readState, replaceHtmlCommentSpans, resolveTask, taskInactiveLines, roadmapPath, safeReaddir, specsRoot, spikeInfo,
  statePath, suiteLabel, suiteStatus, taskBlocks, taskMarkers, taskSchedule, toPosix, userDefaults,
  validateApprovalRoles, verificationStatus, withRoadmapLock, writeRoadmap, phaseFile, withFeatureLock, writeFileAtomic, pwshOption,
  decodeText, isNetworkPath, runProvesVerify, withinRoot } = E); }

// roadmap.json meta.guard — the opt-in guard mode read by hooks/guard-hook.js (PreToolUse): true, or "scope" (the
// stricter level, guardLevel()).
function guardEnabled(projectDir) {
  return guardLevel(projectDir) !== false;
}

// The guard's decision for ONE code edit (hooks/guard-hook.js). Cheap by design — it runs before every Write/Edit
// while the guard is on: roadmap.json plus each feature's .state.json and tasks.md, never a repo walk.
//   allow: guard off · the file is outside the project · inside .specs/ · not code (isCodeFile — CODE_EXT, the ONE list
//          of code the scan, coverage and the test-code scan read too: a broad list of languages — C++ .cc/.hpp, .mts/.cts,
//          Scala, Dart, Elixir, PowerShell, shell and Windows batch, SQL, Kotlin script, CUDA, Fortran, shaders, code-bearing
//          templates… — plus a test-only file where it is a test: a .bats suite, Perl's t/*.t;
//          notebooks count as code — NotebookEdit only edits them. Docs, config, data (a PowerShell .psd1), markup and
//          styles are not code) ·
//          some non-archived feature has an approved tasks phase and open
//          tasks (a FORCED approval still counts, with a `note` saying so) · an active spike — undecided or with open tasks, its
//          timebox not passed; never at the scope level once tasks are approved —
//          (why "spike": its prototype work; a spike has no tasks gate, so it is never "awaiting approval") · a TEST file while
//          a feature has an approved test plan and is unfinished (why "tests-phase": Phase 4 writes the failing tests before
//          the tasks can be approved);
//   ask:   otherwise, with a localized `reason` (project language).
// An approval covers only the tasks.md it signed off: when it carries a fingerprint and tasks.md no longer matches
// it (tasks appended or edited after approval — ticking boxes is not an edit), the feature is `stale`, not covering:
// "an approved spec that changed is not approved". An approval without a fingerprint (older state) still counts. "Changed" is
// next_action's and finish's own test (approvedContentSame, gates.js): trailing whitespace, final blank lines or a
// "\r\r\n" file normalized to LF are no edit.
// meta.guard "scope": once tasks are approved, a code file must also be in the plan — scopeGuardDecision.
// meta.guard "tests" (1.36): scope, plus protected tests (protect.js protectedTestDecision) — read from every unfinished feature that
// holds a list, BEFORE the stale / tests-phase / spike answers; a test under .specs/<feature>/tests/ is one too (no "specs" allow), and a
// target with a glob in ANY segment reaches it even when it is no code (1.36.0 review 2: `rm -rf tes?/unit` passed as not-code).
// A FOLDER holding code is a code target too (guardFolderCode): `rm -rf src`, `Remove-Item -Recurse src`, `find src -delete`, `mv src
// old`, `rm -rf src/*` remove or move the code in it (review 8 C14: they passed while `sed -i src/util.js` asked).
// Each feature's tasks.md is parsed ONCE per call (its active blocks — the protected tests' and the scope guard's reading).
function guardCheck(projectDir, filePath, cwd) {
  const pdir = path.resolve(projectDir);
  const level = guardLevel(pdir);
  if (!level) return { guard: false, decision: "allow", why: "off" };
  const G = i18n.msg(projectLang(pdir)).guardMode;
  const allow = (why, extra) => Object.assign({ guard: true, decision: "allow", why }, extra);
  if (typeof filePath !== "string" || !filePath.trim()) return allow("no-file");
  // Inside the project as text or through an alias of it (8.3 short name, junction, symlink — they were "outside" and
  // allowed), spelled under pdir from here on. The path as the file system reads it first (guardTargetPath — 
  // `a.ts::$DATA` and Git Bash's `/c/…` were allowed as no code / outside).
  let abs = insideDirAlias(pdir, path.resolve(cwd ? path.resolve(pdir, guardTargetPath(cwd)) : pdir, guardTargetPath(filePath)));
  if (!abs) return allow("outside");
  // An 8.3 short name inside (1.30.1, win32): the file it names as the file system reads it — `src/MAIN~1.JAV` IS src/Main.java (code),
  // `SPECS~1/x.ts` IS .specs/x.ts. Only the real path (never the 8.3 rule: that reading would ALLOW more here); a name nothing on disk
  // answers is the file a write would make — literally that name.
  if (process.platform === "win32" && /~\d/.test(path.relative(pdir, abs))) {
    const real = realPathLoose(abs, SHORT_DISK_UP);
    const inside = real ? insideDirAlias(pdir, real) : null;
    if (inside) abs = inside;
  }
  // Case-folded where the filesystem folds case: `.SPECS/x.ts` IS the spec folder on Windows/macOS.
  const rel = toPosix(path.relative(pdir, abs));
  // guard tests: a feature's own failing tests (.specs/<feature>/tests/) are protected tests too — never waved through as "specs"
  const specsTest = level === "tests" && /^\.specs\/[^/]+\/tests(?:\/|$)/.test(FOLD_CASE ? rel.toLowerCase() : rel);
  if (!specsTest && rel.split("/").some((s) => (FOLD_CASE ? s.toLowerCase() : s) === ".specs")) return allow("specs");
  const notCode = !isCodeFile(rel) && !guardFolderCode(pdir, abs);
  // tests: a target with a glob in ANY segment goes to the protected-test decision first — guardFolderCode reads a glob in the last
  // segment only, so `rm -rf tes?/unit`, `rm -rf packages/*/test` were no code and passed silently (1.36.0 review 2); none: not-code below
  if (notCode && !(level === "tests" && /[*?[]/.test(rel))) return allow(specsTest ? "specs" : "not-code");
  const root = specsRoot(pdir);
  const covering = [], forced = [], pending = [], stale = [], spikes = [], testing = [];
  const texts = new Map(); // feature → tasks.md, for a feature with open tasks
  const blocksOf = new Map(); // feature → its active task blocks (parsed once: the scope guard and the protected tests read them)
  const states = new Map(); // feature → its .state.json as read (guard tests: the protected lists, the lifts)
  for (const name of safeReaddir(root).sort()) {
    if (!isFeatureFolder(name, root)) continue; // _archive, steering, dot folders are not features
    const dir = path.join(root, name);
    const st = stateData(dir).data; // 1.46: through the one reader (the revocations the record keeps)
    states.set(name, st);
    const approvals = isObj(st) && isObj(st.approvals) ? st.approvals : {};
    const tasksText = readIfExists(path.join(dir, "tasks.md"));
    const tasks = tasksText == null ? [] : taskBlocks(activeTasks(tasksText, detectTracks(dir)) || "");
    blocksOf.set(name, tasks);
    const unfinished = !tasks.length || tasks.some((t) => !t.done);
    // A spike has no tasks gate (question → investigate → decide): while it is undecided or has open investigation tasks its
    // prototype work is covered — never listed as "awaiting approval" (approve refuses a spike's tasks phase).
    // Not once its timebox has passed undecided: an abandoned spike must not switch the guard off for the whole project.
    if (isObj(st) && st.kind === "spike") {
      const si = spikeInfo(dir);
      if ((tasks.some((t) => !t.done) || !si.decisionFilled) && !si.timeboxPassed) spikes.push(name);
      continue;
    }
    // Phase 4 (+tdd): an approved test plan, the feature not finished — the failing tests are written BEFORE the tasks can be
    // approved (next_action refuses the tasks approval until the tests gate passes), so test files are covered then.
    if (approvals["test-plan"] && unfinished) testing.push(name);
    if (tasksText == null || !tasks.some((t) => !t.done)) continue; // complete (or no tasks)
    texts.set(name, tasksText);
    const ap = approvals.tasks || null;
    if (!ap) pending.push(name);
    else if (isObj(ap) && typeof ap.fingerprint === "string" && ap.fingerprint && !approvedContentSame(dir, "tasks", ap, tasksText)) stale.push(name);
    else if (isObj(ap) && ap.forced) forced.push(name);
    else covering.push(name);
  }
  // tests: a protected test asks (deny under meta.approvalGuard deny) unless a task that can start now of a covering / forced feature
  // names it exactly, or a lift is in force — its list read from EVERY feature with open tasks (a stale or pending one too) or with no
  // finish recorded (1.36.0 review 1: its tasks all ticked, before finish, the test was an ordinary ask — under deny too)
  if (level === "tests") {
    const holders = [...states.keys()].filter((n) => texts.has(n) || !(isObj(states.get(n)) && isObj(states.get(n).finished)));
    const pt = protectedTestDecision(pdir, abs, rel, { holders, unlockers: covering.concat(forced), blocks: blocksOf, states });
    if (pt) return pt;
  }
  if (notCode) return allow(specsTest ? "specs" : "not-code");
  if (specsTest) return allow("specs");
  // scope / tests: the plan is every approved feature's open tasks (a forced approval's too — noted when it is the only cover, as below).
  if ((level === "scope" || level === "tests") && (covering.length || forced.length)) {
    // A spike never overrides the approved features' plan here: scope's point is that code outside it asks.
    return scopeGuardDecision(pdir, abs, covering.concat(forced), blocksOf, allow, covering.length ? {} : { forced, note: G.forced(forced.join(", ")) }, level);
  }
  if (covering.length) return allow("approved", { covering });
  if (forced.length) return allow("forced", { covering: forced, forced, note: G.forced(forced.join(", ")) });
  if (spikes.length) return allow("spike", { covering: spikes, spikes });
  if (testing.length && isTestFile(rel)) return allow("tests-phase", { covering: testing });
  const list = (xs) => xs.slice(0, 3).join(", ") + (xs.length > 3 ? ", …" : "");
  return { guard: true, decision: "ask", why: "no-approved-tasks", pending, stale, reason: G.ask(list(pending), list(stale)) };
}
// An edit target that is no code file by its name: is it a folder holding code (scan.js folderHoldsCode — bounded, links not followed,
// node_modules / dist / build… not code), or a glob in its last segment (`rm -rf src/*`) matching a code file or such a folder? A glob
// higher up (`rm -rf */lib`) is not read (a known limit — at level tests guardCheck still sends it to the protected-test decision); a
// network path is never read (no SMB connection to a host the agent named).
const GUARD_GLOB_ENTRIES = 200; // a glob's matches read, at most (past it: may hold code)
function guardFolderCode(pdir, abs) {
  if (isNetworkPath(abs)) return false;
  const base = path.basename(abs);
  if (!/[*?[]/.test(base)) {
    let st = null;
    try { st = fs.lstatSync(abs); } catch { st = null; }
    return !!st && st.isDirectory() && folderHoldsCode(pdir, [abs]);
  }
  const parent = path.dirname(abs);
  if (/[*?[]/.test(parent)) return false;
  let entries;
  try { entries = fs.readdirSync(parent, { withFileTypes: true }); } catch { return false; }
  const match = globMatcher(base);
  const dirs = [];
  for (const e of entries) {
    if (!match(e.name) || e.isSymbolicLink()) continue;
    if (dirs.length >= GUARD_GLOB_ENTRIES) return true;
    const p = path.join(parent, e.name);
    if (e.isDirectory()) dirs.push(p);
    else if (e.isFile() && isCodeFile(toPosix(path.relative(pdir, p)))) return true;
  }
  return folderHoldsCode(pdir, dirs);
}

// ---------------------------------------------------------------------------
// the session's project, worktree-aware. The MCP server is pinned to SPEC_PROJECT_DIR = CLAUDE_PROJECT_DIR (the
// folder Claude Code started in) and writes approvals / ticks / evidence there; the hooks used the payload's cwd first — in a git
// worktree (EnterWorktree, a subagent cd'd into `.claude/worktrees/<n>` or a sibling checkout) that is the worktree's own copy of
// .specs/, so the edit guard asked although the tasks were approved, the stop gate read no activity, and the SubagentStop gate looked
// for a report the controller had the implementer write in the main checkout. One resolver for the hooks and the status line.
// ---------------------------------------------------------------------------
const SESSION_MAX_UP = 40; // folders walked up from a hook's cwd looking for a dev-spec .specs/ (the status line's STATUS_MAX_UP)
const sessionUsable = (v) => typeof v === "string" && !!v.trim() && !/^\$\{[^}]*\}$/.test(v.trim()) && v.length <= 4096;
// Two folders are one: the same text (case folded where the file system folds it), else the same real path — an 8.3 short name, a
// link (git writes a worktree's gitdir / commondir with the long names). Never a network path's real path (no SMB connection).
function sessionSame(a, b) {
  if (!a || !b) return false;
  const x = path.resolve(a), y = path.resolve(b);
  if (FOLD_CASE ? x.toLowerCase() === y.toLowerCase() : x === y) return true;
  if (isNetworkPath(x) || isNetworkPath(y)) return false;
  try {
    const rx = fs.realpathSync.native(x), ry = fs.realpathSync.native(y);
    return FOLD_CASE ? rx.toLowerCase() === ry.toLowerCase() : rx === ry;
  } catch { return false; }
}
// The git checkout holding dir — the nearest .git at or above it → { top, commonDir, linked } (linked: a `git worktree add`
// checkout: a .git FILE whose git dir has a commondir; a submodule's .git file has none — no worktree), or null (no git, a network
// path — never stat'ed, a .git that can't be read). At most ~2 small reads. An older walk than probe.js gitSites (the floor's): the .git
// file and commondir read with a plain readFileSync, 64 levels (R1-RAT-06).
function gitCheckoutOf(dir) {
  if (!sessionUsable(dir) || isNetworkPath(dir)) return null;
  let d = path.resolve(dir);
  for (let k = 0; k < 64; k++) {
    const dotGit = path.join(d, ".git");
    let st = null;
    try { st = fs.statSync(dotGit); } catch { st = null; }
    if (st && st.isDirectory()) return { top: d, commonDir: dotGit, linked: false };
    if (st && st.isFile()) {
      let m = null;
      try { m = /^gitdir:[ \t]*(.+?)[ \t]*$/m.exec(fs.readFileSync(dotGit, "utf8").slice(0, 4096)); } catch { m = null; }
      if (!m) return null;
      const gitDir = path.resolve(d, m[1]);
      let common = null;
      try { common = path.resolve(gitDir, fs.readFileSync(path.join(gitDir, "commondir"), "utf8").trim()); } catch { common = null; }
      return common ? { top: d, commonDir: common, linked: true } : { top: d, commonDir: gitDir, linked: false };
    }
    if (st) return null;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return null;
}
// near — a folder holding a dev-spec .specs/ — → the same folder in the checkout the session's state lives in: when near lies in
// another checkout of the same repository as an anchor (CLAUDE_PROJECT_DIR / SPEC_PROJECT_DIR / the status line's project_dir — where
// the MCP server writes), its counterpart in the anchor's checkout; else, near in a linked worktree, its counterpart in the main
// checkout — when that counterpart holds a dev-spec .specs/. Otherwise near itself (an unrelated project, a nested project of a
// monorepo, no git).
function worktreeProject(near, anchors) {
  const w = gitCheckoutOf(near);
  if (!w) return near;
  const rel = path.relative(w.top, path.resolve(near));
  for (const a of Array.isArray(anchors) ? anchors : []) {
    if (!sessionUsable(a) || isNetworkPath(a)) continue;
    const wa = gitCheckoutOf(a);
    if (!wa || sessionSame(wa.top, w.top) || !sessionSame(wa.commonDir, w.commonDir)) continue;
    const m = path.join(wa.top, rel);
    if (isDevSpecDir(m)) return m;
  }
  if (w.linked && path.basename(w.commonDir).toLowerCase() === ".git") {
    const main = path.dirname(w.commonDir);
    const m = path.join(main, rel);
    if (!sessionSame(main, w.top) && isDevSpecDir(m)) return m;
  }
  return near;
}
// The project a hook reads, and the folder its payload's paths are relative to. opts: { cwd (the payload's), anchors
// ([CLAUDE_PROJECT_DIR, SPEC_PROJECT_DIR]) }. The nearest folder at or above cwd holding a dev-spec .specs/ (≤ SESSION_MAX_UP levels —
// a cd'd subfolder too —, never above an anchor that holds cwd: a dev-spec folder ABOVE the session's own is another project; a
// network cwd is the user's own folder: only itself is looked at, never walked up nor mapped), mapped by worktreeProject; with
// none, the first anchor that is a dev-spec project.
// → { project (where the .specs/ state lives), root (the checkout folder of the payload's paths), worktree (root ≠ project) } | null
function sessionProject(opts = {}) {
  const anchors = (Array.isArray(opts.anchors) ? opts.anchors : []).filter(sessionUsable).map((v) => path.resolve(v.trim()));
  let near = null;
  if (sessionUsable(opts.cwd)) {
    const c = opts.cwd.trim();
    if (isNetworkPath(c)) near = isDevSpecDir(c) ? path.resolve(c) : null;
    else {
      let d = path.resolve(c);
      const stop = anchors.find((a) => !isNetworkPath(a) && withinRoot(a, d));
      for (let i = 0; i < SESSION_MAX_UP; i++) {
        if (isDevSpecDir(d)) { near = d; break; }
        const up = path.dirname(d);
        // at the anchor (by text, as withinRoot read it — no real-path calls in the walk): never above it
        if (up === d || (stop && path.relative(stop, d) === "")) break;
        d = up;
      }
    }
  }
  if (near) {
    const project = isNetworkPath(near) ? near : worktreeProject(near, anchors);
    return { project, root: near, worktree: !sessionSame(project, near) };
  }
  for (const a of anchors) if (isDevSpecDir(a)) return { project: a, root: a, worktree: false };
  return null;
}
// A payload path (absolute, or relative to cwd) → the same file in the session's project: a file in the worktree's checkout
// (session.root) is spelled under session.project. Anything else stays as it is (resolved).
function sessionPath(session, p, cwd) {
  if (typeof p !== "string" || !p.trim()) return p;
  const base = sessionUsable(cwd) ? path.resolve(guardTargetPath(cwd)) : session && session.root ? session.root : process.cwd();
  const abs = path.resolve(base, guardTargetPath(p));
  if (!session || !session.worktree || !withinRoot(session.root, abs)) return abs;
  return path.join(session.project, path.relative(session.root, abs));
}

// roadmap.json meta.guard ← on (spec_init {guard} / `dev-spec init --guard on|off`): no write of roadmap.json when it holds it already;
// 1.46 the repository's record set to it too (setFloor — a lowering included) → { ok, record } (record: setFloor's answer, init's note).
function setGuard(projectDir, on) {
  return withRoadmapLock(projectDir, () => {
    const rm = readRoadmap(projectDir);
    if (!(isObj(rm.meta) && rm.meta.guard === on)) {
      rm.meta = isObj(rm.meta) ? rm.meta : {};
      rm.meta.guard = on;
      writeRoadmap(projectDir, rm);
    }
    return { ok: true, record: setFloor(projectDir, { guard: on }) };
  });
}

// ---------------------------------------------------------------------------
// the human approval guard (roadmap.json meta.approvalGuard: off | ask | deny; hooks/approval-hook.js, PreToolUse).
// An approval is the human's act, yet an agent can call spec_approve (force included) or run `dev-spec approve` itself. With the
// guard on, an AGENT's approval — the spec_approve MCP tool under any server prefix, spec_feature {action: "remove", confirm: true},
// `dev-spec approve …` / `dev-spec feature remove … --yes` run through the Bash / PowerShell tool (also inside `bash -c "…"`,
// `cmd /c "…"`, `pwsh -Command "…"`, `$( … )`, a heredoc fed to a shell) — or a GUARD-DOWN action: lowering this guard
// (spec_init {approvalGuard} / `init --approval-guard`), weakening what it stands for (spec_init / `init`: evidence observed →
// reported, clearing or dropping approval roles, removing or changing a project check, turning the stop gate or the edit guard
// down) or a shell command writing .specs/roadmap.json — asks the user (ask: a permission prompt) or is refused with the command
// the human runs (deny: in their own terminal, or with Claude Code's `!` prefix). Raising or adding stays allowed. A guardrail
// against accidents and casual workarounds, not a sandbox: an inline or written script, a variable set by an earlier tool call can
// still reach .specs/ files (docs/maintainers/claude-code-integration.md → Known limits).
// approvalGuardDecision is PURE (reads nothing): the hook reads the level and meta (one raw read of roadmap.json) and passes them in.
// ---------------------------------------------------------------------------

const APPROVAL_GUARD_LEVELS = ["off", "ask", "deny"]; // in order: a later level is stricter
// The approve-shaped MCP tools, under any server prefix (Claude Code: mcp__plugin_dev-spec-driven_spec-driven__spec_approve;
// a project server: mcp__spec-driven__spec_approve; any name a user registered the server under) or bare: probe.js RE_APPROVAL_MCP
// (spec_approve, spec_feature, spec_init and — 1.24 review 6 — spec_add_track), the approval hook's and hooks.json's list too.
// The tools that run a shell command (tool_input.command). Monitor — it runs its command in the Bash tool's
// shell (with the Bash permission rules), and `node cli/dev-spec.js approve …` through it went past a deny-level guard.
const APPROVAL_SHELL_TOOLS = new Set(["Bash", "PowerShell", "Monitor"]);
// the file-editing tools — a hand edit of a feature's approvals (.specs/**/.state.json) or of .specs/roadmap.json
// (the guard's own level, the project's gates) is a guard-down action like a shell write of it. MultiEdit: an older tool name.
const APPROVAL_EDIT_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]); // NotebookEdit (notebook_path): 1.25.1
// (1.46 X-1) every other MCP tool — whatever its name says: each string of its arguments (probe.js mcpPathArgs, no key list, no
// bound) is read as an Edit's path, guarded FILES only; another server's file tools by the verb in the tool's name (filesystem's
// write_file / move_file, Desktop Commander's edit_block … — probe.js isMcpFileTool over MCP_FILE_VERBS; dev-spec's own tools — spec_*,
// steering_scaffold, ears_validate, trace_check — never one) also cover .specs/ as a folder (a move / delete of it).
// The `unreadable` reasons that ask at both levels (never refused outright — it may be no approval at all): a form the lexer can't
// follow, a partial payload, a script fed to a shell out of sight, an unknown program run on .specs/ files, the hook's own
// failure past its pre-check, a projectDir the hook can't read. (The hook's deadline — why "timeout", 1.41.1 — is the hook's own ask:
// it never reaches a decision here.)
const APPROVAL_ASK_WHYS = ["unparsed", "partial", "fed", "specs-arg", "pathspec-file", "error", "project"];
// (The guarded files — .specs/roadmap.json, a .state.json below .specs/ and a harness-observed run log: hooks/observe-hook.js appends
// the runs Claude Code SAW to .specs/<f>/.execution/observed.jsonl, .specs/.execution/observed.jsonl for a project check, and an agent
// writing it forges observed evidence — are probe.js guardedFileOf's, read on the path's segments.)
// the tracks that carry a gate of their own — +tdd (test-plan, Phase 4's failing tests), +ai (eval-plan, the eval
// harness): turning one off drops that gate (gates.js phaseActive). No other built-in track or a pack adds a phase.
const APPROVAL_GATED_TRACKS = ["tdd", "ai"];
const APPROVAL_COMMAND_MAX = 64 * 1024; // characters of a shell command read (the hook's payload may be anything)
const APPROVAL_SHELL_DEPTH = 3; // nested scripts (bash -c "cmd /c \"…\"") read at most this deep
const RE_BASH_GROUP_WORD = /^(?:if|then|else|elif|do|while|until|!|time)$/; // (1.51) a Bash ( … ) after one of these is a subshell too
const APPROVAL_LEX_DEPTH = 32; // $( … ) / `…` / heredoc scripts lexed at most this deep (deeper: read as a plain subshell)
// Words that may come before the CLI's script in the same simple command (a launcher, an env assignment, an option, a timeout, a
// shell keyword — `! node … approve`, the very line the deny reason suggests, run by the agent itself is still an approval).
const APPROVAL_WRAPPERS = new Set(["node", "nodejs", "bun", "deno", "npx", "bunx", "pnpx", "npm", "pnpm", "yarn", "sudo", "doas", "env", "nohup",
  "time", "exec", "command", "call", "start", "timeout", "nice", "ionice", "setsid", "stdbuf", "wsl", "xargs", "!", "if", "then", "else", "elif",
  "do", "while", "until", "winpty", "flock", // winpty, flock: 1.22 review
  // tracers, output buffers, bash's builtin / coproc, the TypeScript runners, nodemon, GNU parallel
  "strace", "ltrace", "unbuffer", "chronic", "builtin", "coproc", "tsx", "ts-node", "nodemon", "parallel", "valgrind", "caffeinate", "catchsegv"]);
// Wrappers whose first N plain words are theirs, not the program: flock <lockfile> <command>.
const APPROVAL_POSITIONALS = new Map([["flock", 1]]);
// Launchers that run a package's bin through a subcommand only: npm exec / npm x, pnpm dlx / pnpm exec, yarn dlx / yarn exec,
// bun x / bun run, deno run (`yarn dev-spec …` — the CLI named directly — is found as it is). Any other subcommand runs no bin.
const APPROVAL_SUBCOMMANDS = new Map([["npm", ["exec", "x"]], ["pnpm", ["dlx", "exec"]], ["yarn", ["dlx", "exec"]], ["bun", ["x", "run"]], ["deno", ["run"]]]);
// The launchers' options that take the NEXT word as their value (`sudo -u bob`, `exec -a name`, `node -r ./hook.js`); any other
// option is a switch (a value glued with = or attached — `-ubob` — is part of the option word).
const APPROVAL_OPTION_VALUES = new Map(Object.entries({
  sudo: "-u -g -p -C -D -r -t -U -T -R -h --user --group --prompt --close-from --chdir --role --type --other-user --command-timeout --chroot --host",
  doas: "-u -C",
  exec: "-a",
  env: "-u -C --unset --chdir",
  node: "-r --require --import --loader --experimental-loader -C --conditions --title --env-file --input-type --inspect-port --redirect-warnings --openssl-config --icu-data-dir --diagnostic-dir --report-dir",
  bun: "-r --preload --cwd -c --config --env-file --tsconfig-override",
  deno: "-c --config --import-map --location --seed --cert --env-file --lock -L --log-level",
  npx: "-p --package -c --call --cache --userconfig -w --workspace --prefix",
  npm: "-p --package -c --call --cache --userconfig -w --workspace --prefix -C",
  pnpm: "-C --dir --filter -F --package",
  yarn: "--cwd -p --package",
  timeout: "-s -k --signal --kill-after",
  nice: "-n --adjustment",
  ionice: "-c -n -p --class --classdata --pid",
  time: "-f -o --format --output",
  stdbuf: "-i -o -e --input --output --error",
  xargs: "-I -n -P -L -d -E -s -a --max-args --max-procs --delimiter --arg-file --max-lines --max-chars --eof --replace",
  wsl: "-d -u --distribution --user --cd --shell-type",
  flock: "-w --wait --timeout -E --conflict-exit-code -c --command", // -c: its script, read as one (APPROVAL_SHELLS)
  strace: "-o -e -p -s -u -E -P -I -b -S -X -a --output --signal --trace --attach --user --env", // 1.23 review 5
  ltrace: "-o -e -p -s -u -n -a -l --output --library",
  nodemon: "-x --exec -w --watch -e --ext -i --ignore -d --delay --signal --config",
  "ts-node": "-r --require -P --project -C --compiler -O --compiler-options -I --ignore --cwd",
  tsx: "--tsconfig --env-file -r --require --import",
}).map(([p, list]) => [p, new Set(list.split(" "))]));
APPROVAL_OPTION_VALUES.set("nodejs", APPROVAL_OPTION_VALUES.get("node"));
APPROVAL_OPTION_VALUES.set("pnpx", APPROVAL_OPTION_VALUES.get("npx"));
// Programs whose quoted argument is itself a script: bash -c "…", cmd /c "…", pwsh -Command "…", eval "…", Start-Process … "…",
// env -S "…", npx -c "…" — read in that program's syntax (cmd → cmd.exe, the PowerShell ones → PowerShell, the rest → Bash).
const APPROVAL_SHELLS = new Set(["bash", "sh", "zsh", "dash", "ksh", "fish", "cmd", "powershell", "pwsh", "eval", "iex", "invoke-expression",
  "start-process", "wsl", "su", "watch", "env", "npx", "pnpx", "npm", "pnpm", "yarn", "flock", "script", // flock / script -c "…": 1.22 review
  "trap"]); // trap '…' EXIT: 1.23 review 5
const APPROVAL_PS_SHELLS = new Set(["powershell", "pwsh", "iex", "invoke-expression", "start-process"]);
// The shells that run a heredoc / here-string fed to them as their script (`bash <<'EOF' … EOF`, `sh <<< "…"`).
const APPROVAL_STDIN_SHELLS = new Set(["bash", "sh", "zsh", "dash", "ksh", "fish", "cmd", "powershell", "pwsh", "wsl", "su"]);
const approvalShellMode = (prog) => (prog === "cmd" ? "cmd" : APPROVAL_PS_SHELLS.has(prog) ? "ps" : "bash");
const RE_DEVSPEC_WORD = /(?:^|[\\/])dev-spec(?:\.(?:[cm]?js|cmd|ps1|exe))?$/i;
// The guard's ONE glob matcher (devSpecGlob, shellSegReader, cliSubcommandGlob): a glob — * ? [set] [!set] [^set], an unclosed `[`
// itself — → (name) => does it match the WHOLE name?, or null: a set no RegExp reads (a range out of order, `[z-a]`). Never a RegExp
// built from the glob: a `*` per character made a run of `[^/\\]*` / `[\s\S]*` that a name it fails backtracked C(n + k, k) ways
// (1.41.1: `cli/` + 18 stars + `x approve; node … approve` took the approval hook past its 10 s timeout, and a hook past its timeout
// lets the call through). Building it is ONE pass over the glob, with no RegExp: each `[` looks for its `]` only while one is left
// after it (lastIndexOf, once — a run of `[` with none was a scan from each of them, quadratic: review 1 of 1.41.1, S1-F2), and a set's
// validity is read by hand (globSetValid). A name is then matched by a dynamic program over (token, position), linear in the tokens
// it reaches: each `?`, set or literal takes ONE code unit, so a glob that takes more than the name holds fails it at once (`consume`),
// and the program stops when no position is left alive — a name of n code units reads at most 2n + 2 tokens, whatever the glob's
// length; the token list is built on the first name that needs it (a set-heavy 48 K segment against `.specs` builds none: S1-F1). Each
// `?`, set and literal is the one-character RegExp the old builder made of it, made when the program first reaches it (`i`: case folded
// as RegExp folds it), so it matches what it matched. opts: star / any — the one-character RegExp `*` covers and `?` is; wild —
// characters that are a `*` too (SHELL_VAR, SHELL_ANY); noDot — a name starting with `.` never matches (Bash, dotglob off: the old
// `(?!\.)`). Stars in a row are one.
const GLOB_LITERALS = new Map(); // a literal character → its one-character RegExp (≤ one per UTF-16 code unit)
const GLOB_ANY = { any: true }; // globMayName's `?` token
const globOne = (src) => new RegExp("^" + src + "$", "i");
// A set's body glob[from, to) — a leading ! / ^ its negation — as the old builder's class read it: `\` and `]` were escaped, so it holds
// no escape of its own, and the RegExp grammar's ranges are code units: an atom, `-`, an atom (not the last two) is a range, invalid
// when it runs backwards. (10-guards-hooks-cost.js checks this reading against V8's on every body of up to 5 of the characters that
// matter.)
function globSetValid(glob, from, to) {
  let j = from + (glob[from] === "!" || glob[from] === "^" ? 1 : 0);
  while (j < to) {
    if (j + 2 < to && glob.charCodeAt(j + 1) === 45) {
      if (glob.charCodeAt(j) > glob.charCodeAt(j + 2)) return false;
      j += 3;
    } else j++;
  }
  return true;
}
// (globMayName.reads / shellPathFacts.reads — not enumerable, in-process only: the globs read and the paths read, the count
// 10-guards-hooks-cost.js keeps to see each segment's glob read once per path, never once per name asked)
const countReads = (fn) => Object.defineProperty(fn, "reads", { value: 0, writable: true, enumerable: false });
function globMayName(glob, opts) {
  globMayName.reads++;
  const isStar = (c) => c === "*" || (!!opts.wild && opts.wild.includes(c));
  const lastClose = glob.lastIndexOf("]");
  const setEnd = (i) => (glob[i] === "[" && i + 2 <= lastClose ? glob.indexOf("]", i + 2) : -1);
  let consume = 0; // the code units the glob takes at least
  for (let i = 0; i < glob.length; i++) {
    if (isStar(glob[i])) continue;
    const end = setEnd(i);
    if (end >= 0) {
      if (!globSetValid(glob, i + 1, end)) return null;
      i = end;
    }
    consume++;
  }
  let toks = null; // null: a star; "?" the any one; a one-character string a literal; else { set, re } — a set's class source
  const tokens = () => {
    const out = [];
    for (let i = 0; i < glob.length; i++) {
      const c = glob[i];
      if (isStar(c)) { if (out[out.length - 1] !== null) out.push(null); continue; }
      const end = setEnd(i);
      if (end >= 0) { out.push({ set: "[" + glob.slice(i + 1, end).replace(/^[!^]/, "^").replace(/[\\\]]/g, "\\$&") + "]", re: null }); i = end; }
      else out.push(c === "?" ? GLOB_ANY : c);
    }
    return out;
  };
  const test = (t, x) => {
    if (t === GLOB_ANY) return opts.any.test(x);
    if (typeof t === "string") {
      let re = GLOB_LITERALS.get(t);
      if (!re) GLOB_LITERALS.set(t, (re = globOne(t.replace(/[.+^${}()|[\\]/g, "\\$&")))); // (an unclosed `[`: itself)
      return re.test(x);
    }
    return (t.re || (t.re = globOne(t.set))).test(x);
  };
  return (name) => {
    const s = String(name), n = s.length;
    if (consume > n || (opts.noDot && s[0] === ".")) return false;
    if (!toks) toks = tokens();
    let cur = new Uint8Array(n + 1);
    cur[0] = 1;
    for (const t of toks) {
      const nxt = new Uint8Array(n + 1);
      let live = 0;
      for (let j = 0; j <= n; j++) {
        nxt[j] = t === null ? (cur[j] || (j > 0 && nxt[j - 1] && opts.star.test(s[j - 1])) ? 1 : 0) : j > 0 && cur[j - 1] && test(t, s[j - 1]) ? 1 : 0;
        live |= nxt[j];
      }
      if (!live) return false;
      cur = nxt;
    }
    return cur[n] === 1;
  };
}
countReads(globMayName);
// a glob that names the CLI's script (`node cli/dev-sp?c.js approve …` — the shell expands it) — its last
// path segment, read as a glob (* ? [set]), matches one of the script's names. Bounded: a word over 200 characters is no glob here.
const DEVSPEC_NAMES = ["dev-spec", "dev-spec.js", "dev-spec.cjs", "dev-spec.mjs", "dev-spec.cmd", "dev-spec.ps1", "dev-spec.exe"];
const DEVSPEC_GLOB = { star: /^[^/\\]$/, any: /^.$/ }; // `*` never crosses a separator; `?` is RegExp's `.`
function devSpecGlob(word) {
  const w = String(word);
  if (w.length > 200 || !/[*?[]/.test(w)) return false;
  const may = globMayName(w.replace(/^.*[\\/]/, ""), DEVSPEC_GLOB);
  return !!may && DEVSPEC_NAMES.some((n) => may(n));
}
const isDevSpecWord = (w) => RE_DEVSPEC_WORD.test(w) || devSpecGlob(w);
// A word that is only a substitution or a variable ($(which node), `…`, $NODE, ${NODE}, $env:NODE, %NODE%): an unknown launcher.
const RE_APPROVAL_VAR_WORD = /^(?:\$(?:\{[^{}]*\}|[A-Za-z_][\w:]*)|%\w+%)$/;
// …except cmd.exe named through its variable: `& $env:ComSpec /c "…"`, `%ComSpec% /c …`.
const RE_COMSPEC_WORD = /^(?:\$env:comspec|\$\{env:comspec\}|%comspec%)$/i;
// A shell command can run the CLI or write .specs/roadmap.json only if it names dev-spec or .specs — read with quotes, escapes and
// line continuations taken out (`dev\-spec`, `d'e'v-spec`, `dev`-spec`), PowerShell's / JavaScript's string joints too
// (`"cli/dev" + "-spec.js"`). Or a glob together with an approval word: the glob may name the CLI. The
// hook's own pre-check is the same test.
// or the files the guard stands on by name (`find . -name roadmap.json -delete`), or a glob / brace expansion that
// may name .specs (`.s*/road*.json`, `.spec?/…`) or stand beside a writer / remover (PowerShell's `Remove-Item * -Recurse` reaches
// .specs/). ONE test, the approval hook's pre-check too: probe.js approvalCommandMayBe (APPROVAL_CANDIDATE_TESTS, on the plain text) —
// a linear scan: the dot-glob regex it replaced rescanned a run of `=.=.…` from every start, and a hook past its timeout lets the call
// through (review 8). The hook adds any encoded-looking pwsh call (a superset); here the decoded script is read.
// …and a PowerShell -EncodedCommand / -ec / -e value whose decoded script names dev-spec (`powershell -enc <base64>`).
const RE_PWSH_ENCODED = /(?:^|\s)[-/]e[a-z]*\s+([A-Za-z0-9+/]{8,}={0,2})(?=\s|$)/gi;
const approvalCandidate = (text) => approvalCommandMayBe(text) || approvalEncodedMayBe(text, approvalCommandMayBe);
const approvalEncodedMayBe = (text, test) => {
  const t = approvalPlain(text);
  if (!/powershell|pwsh/i.test(t)) return false;
  let n = 0;
  for (const m of t.matchAll(RE_PWSH_ENCODED)) {
    if (++n > 8) break;
    const s = decodePwshEncoded(m[1]);
    if (s && test(s)) return true;
  }
  return false;
};
// …as a decision reads a path on `win` (approvalGuardDecision's opts.win — the platform's by default, where approvalMayBe's own 8.3
// test already holds): an 8.3 alias of a guarded name makes it a candidate there too.
const approvalCandidateOn = (text, win) => approvalCandidate(text) || (win === true && mayShortIn(approvalPlain(text)));
// …and the test before 1.49: a nested script only the wider one takes is read all the same, but leaves nothing behind (shellApprovalActions).
const approvalReadBefore = (text, win) => {
  const t = approvalPlain(text);
  return approvalMayBe(t) || gitTickWrite(text) || (win === true && mayShortName(t)) || approvalEncodedMayBe(text, (s) => approvalMayBe(approvalPlain(s)));
};
// fail closed: the programs whose arguments are only text or files read — a simple command run by one of
// them never runs the CLI (`echo dev-spec approve x`, `git commit -m "…approve…"`, `grep -r "dev-spec.js approve" .`).
const APPROVAL_TEXT_PROGRAMS = new Set(["echo", "printf", "print", "git", "gh", "grep", "egrep", "fgrep", "rg", "ag", "ack", "findstr",
  "select-string", "sls", "cat", "type", "gc", "get-content", "less", "more", "head", "tail", "bat", "write-host", "write-output",
  "write-error", "write-verbose", "write-warning", "out-host", "man", "which", "where", "whereis", "ls", "dir", "gci", "get-childitem",
  "tree", "code", "vim", "vi", "nvim", "nano", "notepad", "emacs", "wc", "diff", "cmp", "jq", "sort", "uniq", "touch", "test", "[",
  "true", "false", ":", "read", "curl", "wget", "stat", "file", "realpath", "readlink", "basename",
  "dirname", "test-path", "resolve-path", "get-item", "gi", "measure-object", "format-list", "fl", "format-table", "ft"]);
// The JavaScript runtimes that read their script from stdin with `-` (`cat cli/dev-spec.js | node - approve …`).
const APPROVAL_STDIN_RUNTIMES = new Set(["node", "nodejs", "bun"]);
// .specs/ itself as a path (a folder a remover / mover / git restore names).
const RE_SPECS_DIR = /(?:^|[\\/])\.specs[\\/]*$/i;
// The programs whose operands are written (each one) — + sponge, dos2unix / unix2dos (in place), the PowerShell
// file cmdlets read by their parameters (shellSegOps).
const APPROVAL_WRITERS_ANY = new Set(["tee", "truncate", "rm", "unlink", "shred", "del", "erase", "remove-item", "ri", "set-content", "sc",
  "add-content", "ac", "out-file", "clear-content", "clc", "new-item", "ni", "mv", "move", "move-item", "mi", "ren", "rename", "rename-item",
  "rni", "dd", "sponge", "dos2unix", "unix2dos", "tee-object", "export-csv", "epcsv", "export-clixml"]);
// Deleting .specs/ or moving it away takes roadmap.json with it (the guard reads a missing file as off).
const APPROVAL_REMOVERS = new Set(["rm", "rmdir", "rd", "del", "erase", "remove-item", "ri", "unlink"]);
const APPROVAL_MOVERS = new Set(["mv", "move", "move-item", "mi", "ren", "rename", "rename-item", "rni"]);
const APPROVAL_WRITERS_TARGET =new Set(["cp", "copy", "copy-item", "cpi", "install", "ln", "rsync", "xcopy", "robocopy", "scp"]); // the LAST path is written
const APPROVAL_WRITERS_INPLACE = new Set(["sed", "perl", "ruby"]); // with -i / --in-place
// the other programs that write the files they name — editors run with their commands (ed, ex, vim -c …), awk -i
// inplace, the downloaders' output files (curl -o, wget -O / -P), the archivers' extraction folders and members (tar -x -C, unzip -d,
// 7z x -o, Expand-Archive), patch, sort -o, uniq's output, iconv -o, xxd's output, zip's archive — and the link makers (ln, mklink,
// New-Item -ItemType SymbolicLink / Junction / HardLink, subst, junction, fsutil hardlink, mount --bind).
const APPROVAL_WRITERS_OTHER = new Set(["ed", "red", "ex", "vi", "vim", "nvim", "view", "awk", "gawk", "mawk", "nawk", "curl", "wget", "tar", "bsdtar",
  "unzip", "7z", "7za", "7zr", "expand-archive", "patch", "sort", "uniq", "iconv", "xxd", "zip", "base64", "mklink", "subst", "junction", "fsutil",
  "mount", "git", "find", "cd", "chdir", "pushd", "popd", "sl", "set-location", "push-location", "pop-location"]);
// fail closed: the programs known to only READ the files they name (beyond the text-only ones) — interpreters (their
// inline scripts are a known limit), JSON / text tools, checksums, PowerShell's readers. Any OTHER program run on .specs/ itself,
// roadmap.json, a .state.json or an observed log — a glob or a variable that may be one — asks (`unreadable`, why "specs-arg").
const APPROVAL_READERS = new Set(["node", "nodejs", "bun", "deno", "python", "python3", "py", "pypy", "pypy3", "php", "lua", "jq", "yq", "gojq", "jless",
  "fx", "cut", "tr", "od", "hexdump", "md5sum", "sha1sum", "sha224sum", "sha256sum", "sha384sum", "sha512sum", "shasum", "cksum", "b2sum", "md5",
  "nl", "column", "fold", "fmt", "strings", "tac", "rev", "paste", "join", "comm", "expand", "unexpand", "pr", "look", "split", "csplit", "du", "df",
  "open", "xdg-open", "explorer", "start", "invoke-item", "ii", "certutil", "npm", "npx", "pnpm", "yarn", "make", "for", "in", "case", "select",
  "do", "done", "esac", "while", "until", "if", "then", "else", "elif", "fi", "function", "return", "exit", "export", "declare", "local", "readonly",
  "typeset", "set", "unset", "shift", "wait", "sleep", "chmod", "chown", "attrib", "icacls", "touch", "mkdir", "md"]);
const RE_PS_READER = /^(?:get|select|where|foreach|measure|format|out-string|out-null|out-host|write|convertfrom|convertto|test|resolve|join|split|compare|sort|group|import|show|find|search|read|wait|trace|start-sleep)(?:-|$)|^[%?]$/;

// "off" | "ask" | "deny" (any case, trimmed), else undefined — spec_init {approvalGuard} / `init --approval-guard`.
function approvalGuardInput(v) {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  return APPROVAL_GUARD_LEVELS.includes(s) ? s : undefined;
}
// A roadmap.json that exists but doesn't parse keeps the strictest meta.approvalGuard its raw text names (fail closed: appending
// a byte to the file must not switch the guard off). Linear: one literal key, no nested quantifier. NULs are taken out first:
// a BOM-less UTF-16 file read as UTF-8 is that text with a NUL after each ASCII character.
const RE_RAW_APPROVAL_GUARD = /"approvalGuard"\s*:\s*"\s*(ask|deny)\s*"/gi;
function rawApprovalGuard(text) {
  let lvl = 0;
  for (const m of String(text || "").replace(/\0/g, "").matchAll(RE_RAW_APPROVAL_GUARD)) lvl = Math.max(lvl, APPROVAL_GUARD_LEVELS.indexOf(m[1].toLowerCase()));
  return APPROVAL_GUARD_LEVELS[lvl];
}
// roadmap.json meta.approvalGuard as THIS CHECKOUT tracks it → "off" | "ask" | "deny" (anything else, or no roadmap.json: off; a broken
// one: what its text names — rawApprovalGuard; a .specs/ whose roadmap.json is gone: ask). The hook reads it raw the same way. The
// guards act on approvalGuardLevel (below): the stricter of this and the repository's record.
function approvalGuardTracked(projectDir) {
  const l = loadRoadmap(projectDir);
  if (l.parseError) return rawApprovalGuard(readIfExists(roadmapPath(projectDir)));
  if (approvalRoadmapGone(projectDir)) return "ask";
  return (isObj(l.rm.meta) && approvalGuardInput(l.rm.meta.approvalGuard)) || "off";
}
// 1.46 THE level the approval guard acts on (autopilot, doctor, protect, scaffold, the server, the SessionStart hook) → "off" | "ask" |
// "deny": the stricter of the tracked level and the project's floor (guardFloor — a .specs/roadmap.json restored from an older commit
// can't lower it). Reading it records what it sees (raiseFloor).
function approvalGuardLevel(projectDir) {
  return approvalGuardState(projectDir).level;
}
// → { level, tracked, held, raised } — held: the repository's record is what keeps the level above the tracked one (the reason says so,
// S1); raised: this reading's raise (raiseFloor's answer — undefined when it had nothing to record; { ok: false, why } a write that failed,
// doctor's guard-floor says it).
function approvalGuardState(projectDir) {
  const tracked = approvalGuardTracked(projectDir);
  const raised = raiseFloor(projectDir);
  const f = guardFloor(projectDir);
  const fr = f ? ladderRank("approvalGuard", f.approvalGuard) : -1;
  const level = fr > APPROVAL_GUARD_LEVELS.indexOf(tracked) ? APPROVAL_GUARD_LEVELS[fr] : tracked;
  return { level, tracked, held: level !== tracked, raised };
}
// a .specs/ holding features (a feature folder with its .state.json) but no roadmap.json — every engine write that
// makes a feature writes roadmap.json, so it was deleted (a route the guard didn't see, or by hand): the approval guard's level is
// unknown, and it FAILS CLOSED at ask (the hook reads it the same way) until roadmap.json is back. (The engine's next roadmap write
// recreates it with the default meta — off: deleting it from the shell is itself a guard-down.)
function approvalRoadmapGone(projectDir) {
  // (1.41.1) through the read gate: a roadmap.json that is a link is GONE (fail closed at ask — it reads as absent, so its meta would
  // read as off), and a feature's linked .state.json holds no feature (hooks/approval-hook.js roadmapGone reads both the same way)
  const root = specsRoot(projectDir);
  if (existsRaw(path.join(root, "roadmap.json"))) return false;
  return safeReaddir(root).some((n) => !n.startsWith(".") && existsRaw(path.join(root, n, ".state.json")));
}
// Inside initProject's roadmap lock: roadmap.json written when it doesn't hold the level already; 1.46 the repository's record set to
// it too (setFloor — a lowering included: the user's own init lowers, per clone) → setFloor's answer (init's note).
function setApprovalGuard(projectDir, level) {
  const rm = readRoadmap(projectDir);
  rm.meta = isObj(rm.meta) ? rm.meta : {};
  if ((approvalGuardInput(rm.meta.approvalGuard) || "off") !== level) {
    rm.meta.approvalGuard = level;
    writeRoadmap(projectDir, rm);
  }
  return setFloor(projectDir, { approvalGuard: level });
}
const lowersApprovalGuard = (to, level) => APPROVAL_GUARD_LEVELS.indexOf(to) < APPROVAL_GUARD_LEVELS.indexOf(level);

// ---------------------------------------------------------------------------
// 1.46 the guards' floor. A .specs/roadmap.json rolled back by git (a reset, a branch switch, a stash, an older commit checked out) or
// restored by hand lowered the guards: each repository now keeps, per project, the strictest approvalGuard / guard / evidence it has
// seen, and the full revocations made at ask / deny, in a record git never writes — <its common git dir>/.specs/roadmap.json (probe.js
// gitSites / ratchetEntryOf: the floor's walk and THE parse, the hooks' too). The guards act on the stricter of the tracked value and the
// floor; with the approval guard on (ask / deny) only the user's own `init` lowers it (setFloor), per clone — at off nothing judges an
// agent's init (R1-RAT-07). Readers: approvalGuardLevel (above), guardLevel, evidence.js evidenceMode,
// state.js stateData (the revocations). Writers: raiseFloor (a reading records what it sees), setFloor (init's settings), recordRevocation
// (gates.js revoke). docs/maintainers/claude-code-integration.md → The floor.
// ---------------------------------------------------------------------------
// The walk, each site's record and the floor, read once per read-cache scope (an engine call): every .state.json read asks the floor.
const FLOOR_MEMO = "\u0000ratchet-";
function floorMemo(kind, p, make) {
  const c = CTX.READ_CACHE;
  if (!c) return make();
  const k = FLOOR_MEMO + kind + ":" + readCacheKey(p);
  if (c.has(k)) return c.get(k);
  const v = make();
  c.set(k, v);
  return v;
}
const floorSites = (dir) => floorMemo("sites", dir, () => gitSites(dir));
const floorRecord = (commonDir) => floorMemo("record", commonDir, () => siteRecordRead(commonDir));
// → null | { approvalGuard?, guard?, evidence?, revoked: [maps], broken? } (probe.js ratchetFloorOf: the max over every repository the
// project lies in; a broken walk or record reads as ask at least and never drops another site's values). Never mutate the answer.
function guardFloor(projectDir) {
  const dir = path.resolve(String(projectDir || "."));
  return floorMemo("floor", dir, () => ratchetFloorOf(floorSites(dir), floorRecord));
}
// A record written: this scope's floors and records are read again (the walk stands).
function forgetFloor() {
  const c = CTX.READ_CACHE;
  if (!c) return;
  for (const k of [...c.keys()]) if (typeof k === "string" && k.startsWith(FLOOR_MEMO) && !k.startsWith(FLOOR_MEMO + "sites:")) c.delete(k);
}
// A roadmap.json meta (the approval hook's raw reading, the server's) with each ladder setting at the stricter of it and the floor (probe.js
// ratchetMeta: the tracked guard read as its EFFECTIVE value, the user's DEV_SPEC_GUARD_DEFAULT where meta.guard is unset) — what
// initGuardDowns judges a change against: an agent's init --guard off after a rollback is still a guard-down. Unknown stays unknown.
function ratchetedMeta(projectDir, meta) {
  return ratchetMeta(meta, guardFloor(projectDir), userDefaults().guard);
}
// The tracked meta's EXPLICIT ladder values — a roadmap.json that parses and holds them (1.46 W3: never a fail-closed reading — a broken
// or deleted roadmap.json read as ask is no level anyone set) → { approvalGuard?, guard?, evidence? }.
function trackedLadder(projectDir) {
  const l = loadRoadmap(projectDir);
  const m = !l.parseError && isObj(l.rm.meta) ? l.rm.meta : null;
  const out = {};
  if (!m) return out;
  const ag = approvalGuardInput(m.approvalGuard);
  if (ag) out.approvalGuard = ag;
  if (own(m, "guard") && ladderRank("guard", m.guard) >= 0) out.guard = m.guard;
  if (own(m, "evidence") && ladderRank("evidence", m.evidence) >= 0) out.evidence = m.evidence;
  return out;
}
// A reading records what it sees: each tracked value stricter than the floor raises the project's entry at the NEAREST repository (by
// "seen"). Best effort and never in the way: the record's lock is tried without waiting (busy: the next reading does it), a broken record
// is never rewritten, a value at the bottom of its ladder is never recorded (a project that never turned a guard on has no record).
// → writeFloor's answer (undefined: nothing to record) — approvalGuardState hands it to doctor's guard-floor (a lock held past every
// reading — planted — keeps the record unwritten: said there, never silent).
function raiseFloor(projectDir) {
  if (CTX.DRY_RUN) return undefined;
  const t = trackedLadder(projectDir);
  const keys = Object.keys(t);
  if (!keys.length) return undefined;
  const f = guardFloor(projectDir);
  const patch = {};
  for (const k of keys) if (ladderRank(k, t[k]) > 0 && ladderRank(k, t[k]) > ladderRank(k, f ? f[k] : undefined)) patch[k] = t[k];
  return Object.keys(patch).length ? writeFloor(projectDir, patch, "raise") : undefined;
}
// init's settings (setApprovalGuard, setGuard, evidence.js setEvidenceMode): the values as given — lower or higher — at every repository
// holding an entry for the project plus the nearest, the record's lock WAITED for (inside the project's roadmap lock: the order is
// always the project's, then the record's). No record is started for a value at the bottom of its ladder. → undefined (nothing to
// record) | { ok: true, lowered? } | { ok: false, why } (init's note says it: S4).
function setFloor(projectDir, patch) {
  if (CTX.DRY_RUN) return undefined;
  return writeFloor(projectDir, patch, "set");
}
// gates.js revoke: a FULL revocation of a phase, kept by the record when the approval guard is on (ask / deny) — a .state.json restored
// from before it reads the phase as revoked (state.js revocationCut). The record's lock is waited for. → as setFloor.
function recordRevocation(projectDir, slug, phase, at) {
  if (CTX.DRY_RUN || typeof slug !== "string" || !slug || typeof phase !== "string" || !phase) return undefined;
  if (approvalGuardLevel(projectDir) === "off") return undefined;
  return writeFloor(projectDir, {}, "set", { slug, phase, at });
}
// W2's reporter — ONE rule for the record's writes: setFloor's, recordRevocation's or raiseFloor's answer → "" | " " + its note in lng. A
// write that failed is said with why (init's S4 notes; a revocation not kept — a .state.json restored later would bring the approval back,
// so it is never silent; a reading's raise not recorded — doctor's guard-floor); init's lowering is said too. kind: true — the answer is a
// revocation's; "raise" — a reading's (busy: the lock, never init's "run the same init again").
function floorRecordNote(r, lng, kind) {
  if (!r) return "";
  const AG = i18n.msg(lng).approvalGuard;
  if (r.ok !== false) return r.lowered ? " " + AG.recordLowered : "";
  const w = own(AG.recordWhy, r.why) ? AG.recordWhy[r.why] : null; // error / notRecord name their detail (1.46.1: the folder)
  const why = typeof w === "function" ? w(r.detail || "") : kind && r.why === "busy" ? AG.recordWhy.lockBusy : w || r.why;
  return " " + (kind === "raise" ? AG.recordNotSeen(why) : kind ? AG.revocationNotKept(why, i18n.DEV_SPEC + " upgrade --apply") : AG.recordFailed(why));
}
// mode "raise" (the nearest site, each value only up, the lock tried once) | "set" (the sites holding an entry plus the nearest, the
// values as given, the lock waited for); revoke: { slug, phase, at } merged into the entry's revoked map (a later time kept).
function writeFloor(projectDir, patch, mode, revoke) {
  const dir = path.resolve(String(projectDir || "."));
  const S = floorSites(dir);
  if (!S.sites.length) return undefined; // no repository: nothing to record (a stated limit — no git, no floor)
  const raise = mode === "raise";
  const bottom = Object.keys(patch).every((k) => ladderRank(k, patch[k]) <= 0) && !revoke;
  let targets;
  if (raise) targets = [S.sites[0]];
  else {
    targets = S.sites.filter((s, i) => i === 0 || siteHoldsEntry(s));
    if (bottom && !siteHoldsEntry(S.sites[0])) targets = targets.slice(1);
  }
  if (!targets.length) return undefined;
  let res = { ok: true };
  for (const s of targets) {
    const r = writeSite(s, patch, mode, revoke);
    if (!r.ok && res.ok) res = Object.assign({}, r, res.lowered ? { lowered: true } : {});
    else if (r.lowered) res.lowered = true;
    if (r.changed) res.changed = true;
  }
  forgetFloor();
  return res;
}
// A record's text THE parse (probe.js ratchetEntryOf) reads WHOLE — the project's own key and every entry it holds, none broken (text
// that doesn't parse, another version's shape, an entry that is no object or holds an approvalGuard off its ladder) → what a revocation
// may rewrite (1.46 R1-RAT-02: a rewrite from {} dropped the broken text's deny and every other project's entry). Each entry is read on
// its own text: one pass over the record.
function recordWhole(text, key) {
  const mine = ratchetEntryOf(text, key);
  if (mine && mine.broken) return false;
  const j = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text); // (parses: ratchetEntryOf read its shape)
  return Object.keys(j.ratchet.projects).every((k) => { const e = ratchetEntryOf(JSON.stringify({ ratchet: { projects: { [k]: j.ratchet.projects[k] } } }), k); return !(e && e.broken); });
}
// The site's record holds an entry for the project (or can't be read: a broken record is one a set rewrites).
function siteHoldsEntry(s) {
  const r = siteRecordRead(s.commonDir);
  return r === "broken" || (r !== "none" && ratchetEntryOf(r.text, s.key) !== null);
}
// The record of one site ← the project's entry changed. → { ok: true, changed?, lowered? } | { ok: false, why: "notFolder" (its .specs
// is no plain folder, or a link appeared on its real path before the write) | "notRecord" (its .specs is a project's, or its
// roadmap.json parses holding no ratchet object — 1.46.1; detail: that .specs folder's real path, which the note names) |
// "unreadable" (its roadmap.json is no regular file or can't be read) | "broken" (a raise met a record that doesn't parse) | "unparsed"
// (a revocation met one it can't read whole — recordWhole) | "busy" (its lock) | "error", detail? }
// (1.46.1) The site's common dir is wherever a `.git` file's gitdir and that gitdir's commondir lead — files an agent can make in any
// folder, so it may name another project. <commonDir>/.specs is a project's, never the record's → the refusal's why, else null: a
// project's content besides roadmap.json (probe.js specsHoldProject — THE project rule's other clauses) → notRecord; a roadmap.json that
// parses with no ratchet object (a project's roadmap, or a hand edit of one) → what each mode answers for a record of another shape — a
// raise "broken", a revocation "unparsed" (their own rules below), a set notRecord. Text that doesn't parse is still rewritten by a set
// (by design: doctor's remedy for a broken record is the user's init). Asked before anything is made there and again under the lock.
function notRecordWhy(commonDir, raise, revoke) {
  if (specsHoldProject(path.join(commonDir, ".specs"))) return "notRecord";
  const r = siteRecordRead(commonDir);
  if (r === "none" || r === "broken") return null;
  let j;
  try { j = JSON.parse(r.text.charCodeAt(0) === 0xfeff ? r.text.slice(1) : r.text); } catch { return null; }
  if (isObj(j) && isObj(j.ratchet)) return null;
  return raise ? "broken" : revoke ? "unparsed" : "notRecord";
}
function writeSite(site, patch, mode, revoke) {
  const raise = mode === "raise";
  // (1.46.1 R1461-01) the site pinned to its REAL path once — every check, the lock and the write on it, never again through a link the
  // walk met (a junction in the commondir's path, flipped after the check, sent the write into another project's .specs/) — and that
  // path read again right before the write: a link made on it since → refused (notFolder). Stated: a folder swapped in the instant
  // between that last reading and the temp file's open.
  let real;
  try { real = fs.realpathSync.native(site.commonDir); } catch (e) { return { ok: false, why: "error", detail: String(e && e.message || e) }; }
  const s = Object.assign({}, site, { commonDir: real });
  const specs = path.join(real, ".specs");
  const fold = (p) => (FOLD_CASE ? p.toLowerCase() : p);
  const stillPinned = () => { try { return fold(fs.realpathSync.native(specs)) === fold(specs); } catch { return false; } };
  const notRecord = (why) => (why === "notRecord" ? { ok: false, why, detail: specs } : { ok: false, why });
  // never through a .specs that is no plain folder (1.46 W2: a link / junction / file planted there) — nor a set: refused, said
  let st = null;
  try { st = fs.lstatSync(specs); } catch { st = null; }
  if (st && (st.isSymbolicLink() || !st.isDirectory())) return { ok: false, why: "notFolder" };
  const pre = st ? notRecordWhy(s.commonDir, raise, revoke) : null; // (1.46.1) no lock, no .gitignore made in a project's .specs
  if (pre) return notRecord(pre);
  try { ensureDir(specs); } catch (e) { return { ok: false, why: "error", detail: String(e && e.message || e) }; }
  const fail = (why) => () => ({ ok: false, why });
  return withLockFile(path.join(specs, ROADMAP_LOCK_FILE), () => {
    const nr = notRecordWhy(s.commonDir, raise, revoke); // (1.46.1, under the lock: as it is now)
    if (nr) return notRecord(nr);
    const r = siteRecordRead(s.commonDir); // under the lock: the record as it is now (no memo)
    if (r === "broken") return { ok: false, why: raise ? "broken" : "unreadable" };
    let rec = null, whole = true;
    if (r !== "none") {
      const e = ratchetEntryOf(r.text, s.key);
      if (e && e.broken && raise) return { ok: false, why: "broken" }; // a raise never rewrites a broken record
      whole = raise || recordWhole(r.text, s.key); // (a raise holds the meta whatever it reads)
      // (1.46 R1-RAT-02) nor a revocation one it can't read whole — left byte for byte; the revoke stands, said "not kept"
      if (revoke && !whole) return { ok: false, why: "unparsed" };
      try { rec = JSON.parse(r.text.charCodeAt(0) === 0xfeff ? r.text.slice(1) : r.text); } catch { rec = null; }
    }
    // a set (init's, the user's own) rewrites a record that doesn't parse (by design) and its own entry; a set and a raise carry every
    // other project's entry as it is, whatever its shape (1.46 fix round 1 for a raise, fix round 2 — R2-GUARD-03 — for a set: dropping
    // another project's broken entry made its reading quieter after a rollback — broken → none)
    rec = isObj(rec) ? rec : {};
    const ratchet = isObj(rec.ratchet) ? rec.ratchet : {};
    const projects = Object.create(null);
    if (isObj(ratchet.projects)) for (const k of Object.keys(ratchet.projects)) projects[k] = ratchet.projects[k];
    const cur = own(projects, s.key) && isObj(projects[s.key]) ? projects[s.key] : {};
    const next = Object.assign({}, cur);
    let changed = false, lowered = false, levels = false;
    for (const k of Object.keys(patch)) {
      const v = patch[k], was = own(next, k) ? next[k] : undefined;
      const rv = ladderRank(k, v), rw = ladderRank(k, was);
      if (rv < 0 || (raise ? rv <= rw : rv === rw && was !== undefined)) continue;
      if (rw > rv) lowered = true;
      next[k] = v;
      changed = levels = true;
    }
    if (revoke) {
      const all = isObj(next.revoked) ? Object.assign(Object.create(null), next.revoked) : Object.create(null);
      const mine = own(all, revoke.slug) && isObj(all[revoke.slug]) ? Object.assign({}, all[revoke.slug]) : {};
      if (!own(mine, revoke.phase) || mergeTime(revoke.at) > mergeTime(mine[revoke.phase])) {
        mine[revoke.phase] = revoke.at;
        all[revoke.slug] = mine;
        next.revoked = all;
        changed = true;
      }
    }
    if (!changed) return { ok: true };
    next.at = new Date().toISOString();
    if (levels) next.by = raise ? "seen" : "set";
    projects[s.key] = next;
    // the record's own meta.approvalGuard: the strictest of its entries — what judges a command aimed at the record itself; a raise never
    // lowers it, nor a set while the record AS WRITTEN still holds an entry it can't read whole (a broken entry reads as the strictest
    // level the whole text names, this meta included — R2-GUARD-03: a set in another project wrote it down from deny to ask; fix round 3,
    // R3-DSD-07: the project's own broken entry, rewritten by this set, no longer holds it)
    const held = raise || (!whole && Object.keys(projects).some((k) => { const e = ratchetEntryOf(JSON.stringify({ ratchet: { projects: { [k]: projects[k] } } }), k); return !!(e && e.broken); }));
    let top = held && isObj(rec.meta) ? Math.max(0, ladderRank("approvalGuard", rec.meta.approvalGuard)) : 0;
    for (const k of Object.keys(projects)) if (isObj(projects[k])) top = Math.max(top, ladderRank("approvalGuard", projects[k].approvalGuard));
    rec.meta = Object.assign(isObj(rec.meta) ? rec.meta : {}, { approvalGuard: APPROVAL_GUARD_LEVELS[top] });
    rec.ratchet = Object.assign(ratchet, { v: 1, projects });
    if (!stillPinned()) return { ok: false, why: "notFolder" }; // (1.46.1 R1461-01) a link made on the pinned path since the checks
    try { writeFileAtomic(path.join(specs, "roadmap.json"), JSON.stringify(rec, null, 2) + "\n"); } catch (e) {
      return { ok: false, why: "error", detail: String(e && e.message || e) };
    }
    return lowered ? { ok: true, changed: true, lowered: true } : { ok: true, changed: true };
  }, { waitMs: raise ? 0 : undefined, onBusy: fail("busy"), onRefused: fail("notFolder") });
}

// $'…' (Bash ANSI-C quoting): the escape after the backslash at s[k] → { text, end } (end: the index after it). Bounded reads.
const ANSI_C_ESCAPES = { a: "\x07", b: "\b", e: "\x1b", E: "\x1b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v", "\\": "\\", "'": "'", '"': '"', "?": "?" };
function ansiCEscape(s, k) {
  const c = s[k];
  if (c === undefined) return { text: "\\", end: k };
  if (own(ANSI_C_ESCAPES, c)) return { text: ANSI_C_ESCAPES[c], end: k + 1 };
  let m;
  if (c === "x" && (m = /^[0-9A-Fa-f]{1,2}/.exec(s.slice(k + 1, k + 3)))) return { text: String.fromCharCode(parseInt(m[0], 16)), end: k + 1 + m[0].length };
  if ((c === "u" || c === "U") && (m = (c === "u" ? /^[0-9A-Fa-f]{1,4}/ : /^[0-9A-Fa-f]{1,8}/).exec(s.slice(k + 1, k + 9)))) {
    const cp = parseInt(m[0], 16);
    return { text: cp <= 0x10ffff ? String.fromCodePoint(cp) : "", end: k + 1 + m[0].length };
  }
  if ((m = /^[0-7]{1,3}/.exec(s.slice(k, k + 3)))) return { text: String.fromCharCode(parseInt(m[0], 8) & 0xff), end: k + m[0].length };
  if (c === "c" && k + 1 < s.length) return { text: String.fromCharCode(s.charCodeAt(k + 1) & 0x1f), end: k + 2 };
  return { text: "\\" + c, end: k + 1 };
}
const PS_ESCAPES = { 0: "\0", a: "\x07", b: "\b", e: "\x1b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v" }; // "`n" in a PowerShell string

// A shell command → its simple commands: each a list of words (quotes and escapes removed) carrying `raw` (the same words with a
// Bash backslash kept — `node C:\x\cli\dev-spec.js` names the CLI in either spelling), `redirs` (the targets of its redirections,
// never words: `>log node cli/dev-spec.js approve …` still runs the CLI) and `herestrings` (`<<< "…"` words). `mode` = the shell
// that reads it (the tool: Bash / PowerShell; a nested script: its program's):
//  bash — '…' literal; "…" escapes \ " $ ` and a newline; $'…' ANSI-C escapes; outside quotes \x is x and \⏎ continues the line;
//         $( … ) and `…` are commands of their own (also inside "…" and an unquoted heredoc); a heredoc body (<<WORD, <<-WORD,
//         <<'WORD', <<"WORD", up to its terminator line) is data — read only for its $( ) / `…` when WORD is unquoted, or as a
//         whole script when the command is a shell (`bash <<'EOF'`); # at the start of a word starts a comment.
//  ps   — PowerShell: '…' literal ('' is a quote); in "…" and outside quotes the backtick escapes (`⏎ continues the line), "" is
//         a quote; $( … ) is a command; @'…'@ / @"…"@ here-strings are data ($( ) read in @"…"@); # and <# … #> are comments.
//  cmd  — cmd.exe: "…" literal, ^ escapes outside quotes (^⏎ continues the line), no ' quoting.
// Separators outside quotes: newline ; & | ( ) { }. One pass: a substitution is read by a nested call that returns where it ended
// (a backtick body at most twice), bounded by APPROVAL_LEX_DEPTH; nothing is evaluated.
function shellCommandWords(cmd, mode, uni) {
  const segs = [];
  segs.uni = uni === true; // (1.51) the approval reading: a blank only PowerShell / cmd.exe split words at is a blank (RE_UNI_BLANK)
  segs.edit = uni === false; // (the edit guard's reading — shellApprovalActions with collect: a heredoc a shell sources read as in 1.50)
  shellLexList(String(cmd), 0, mode === "ps" || mode === "cmd" ? mode : "bash", segs, false, 0);
  // (1.50) openList → listNext: the simple command that may be the rest of this one's list (psLists)
  segs.forEach((sg, i) => { if (sg.openList && segs[i + 1]) { sg.listNext = segs[i + 1]; segs[i + 1].listTail = true; segs[i + 1].listPrev = sg; } });
  // (1.50) cmd.exe's `;` → semiNext: the words after it; a ( … ) → the simple commands in it (psGroup: from, the list, its depth), and
  // each of those its innermost one (groupOf)
  segs.forEach((sg, i) => { if (sg.semi && segs[i + 1]) { sg.semiNext = segs[i + 1]; segs[i + 1].semiTail = true; } });
  const open = Object.create(null);
  segs.forEach((sg, i) => {
    const st = open[sg.lex] || (open[sg.lex] = []);
    // (1.51) the first simple command after a ( … ) closed, in its opener's statement — not piped, no statement end between (low) — is that
    // command's rest (cont / contOf: a path in parentheses with the parameters after it — the lexer starts a simple command after the `)`)
    while (st.length && !(sg.depth > st[st.length - 1].depth)) { const o = st.pop(); if (sg.depth === o.depth && !(sg.low <= o.depth) && !sg.pipeFrom) { o.cont = sg; sg.contOf = o; } }
    if (st.length) sg.groupOf = st[st.length - 1];
    if (sg.openParen) { sg.list = segs; sg.from = i + 1; st.push(sg); }
  });
  return segs;
}
// The first word that is the program run (after launchers, their options and values, env assignments, timeouts, shell keywords,
// an unknown substitution / variable) → its index, or -1. A launcher that needs a subcommand (npm exec) returns the word that
// stands where the subcommand should be when it is another one (`npm run …` → "run": no bin run).
function programAt(words, raw) {
  let prog = null, sub = null, positional = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (RE_COMSPEC_WORD.test(w) && !positional && !sub) return i; // cmd.exe through its variable (approvalProgram reads it as cmd)
    if (w === "" || RE_APPROVAL_VAR_WORD.test(w)) continue;
    if (w.startsWith("-")) {
      const vals = prog ? APPROVAL_OPTION_VALUES.get(prog) : null;
      if (vals && vals.has(w)) i++;
      continue;
    }
    if (positional > 0) { positional--; continue; } // flock's lock file
    if (sub) {
      const need = sub;
      sub = null;
      if (need.includes(w.toLowerCase())) continue;
      return i;
    }
    if (/^[A-Za-z_]\w*=/.test(w) || /^\d+(?:\.\d+)?[smhd]?$/.test(w)) continue;
    const p = approvalProgram(w);
    if (APPROVAL_WRAPPERS.has(p) && !isDevSpecWord(w) && !isDevSpecWord((raw && raw[i]) || "")) {
      prog = p;
      sub = APPROVAL_SUBCOMMANDS.get(p) || null;
      positional = APPROVAL_POSITIONALS.get(p) || 0;
      continue;
    }
    return i;
  }
  return -1;
}
// A simple command's shell (the program, when it is one that runs a heredoc / here-string fed to it) → its lexer mode, else null.
function stdinShellMode(words, raw, edit) {
  const k = programAt(words, raw);
  const p = k >= 0 ? approvalProgram(words[k]) : "";
  // (1.51) `source /dev/stdin` / `. /dev/stdin`: the shell itself runs what it is fed (what it sets lasts) — not in the edit guard's
  // reading, which reads it as 1.50 did (review 1, R1-PRE-02: an unquoted heredoc's substitutions, below)
  if (!edit && (p === "source" || p === ".") && /^(?:\/dev\/stdin|\/dev\/fd\/0|\/proc\/self\/fd\/0)$/.test(words[k + 1] || "")) return "bash";
  return APPROVAL_STDIN_SHELLS.has(p) ? approvalShellMode(p) : null;
}
// (1.52, for removedFolders alone) a substitution whose output is the folder the command runs in, or a variable's value — and a word with each
// substitution's output put in its place (outs: position, text, …): SHELL_VAR where it is out of sight
const RE_HERE_COMMAND = /^\s*\(?\s*(?:pwd(?:\s+-[LPW])?|get-location|gl|\$\{?pwd\}?)\s*\)?(?:\.(?:provider)?path)?\s*$/i;
const RE_VAR_ALONE = /^\s*\$[A-Za-z_]\w*(?:\.\w+)?\s*$/;
const RE_RM_DEEP = /^-(?!-)\w*r|^--r/i, RE_RM_VAR = /^[$%][^\/\\]*$/; // (1.52) a recursive rm's switch; a word that is a variable, no path behind it
const outsIn = (w, outs) => { let out = "", at = 0; for (let i = 0; i < outs.length; i += 2) { out += w.slice(at, outs[i]) + outs[i + 1]; at = outs[i]; } return out + w.slice(at); };
// The lexer (see shellCommandWords): reads s from `start` — to its end, or, inSub, to the `)` closing a `$(` (its index is
// returned) — pushing every simple command it finds (nested ones too) into segs.
function shellLexList(s, start, mode, segs, inSub, depth) {
  const bash = mode === "bash", ps = mode === "ps", cmdm = mode === "cmd";
  let words = [], raws = [], redirs = [], herestrings = [], segDocs = [], writes = [], procs = [], stdinRedir = false;
  let cur = "", raw = "", has = false, quoted = false, redir = null, paren = 0, arith = 0, groups = []; // arith: the paren level inside (( … )); groups: (1.51) where each ( … ) began
  // (1.50, review 2; review 3, R3-GUARD-02) the lowest paren level a statement ENDED at since the last simple command (seg.low): a line
  // end, ; & { } — never a `)` alone (`Copy-Item @('x.json') ('.specs\roadmap.json')`: one statement)
  let low = Infinity;
  // (FX1) subIn: the word being read holds a command substitution — $( … ), `…`, <( … ) — whose output is out of sight (its text is
  // left out of the word); substAt: the indexes of such words in this simple command (seg.subst — git's pathspec reading); (FX2)
  // quotedAt: the words with a quoted part (seg.quoted — PowerShell: an unquoted value after `$x =` is a command, its output unseen)
  // (1.52) outs: where each stands in the word, and what is known of its output — wholeAt: those words' texts with it (seg.whole)
  let subIn = false, substAt = [], quotedAt = [], outs = [], wholeAt = null;
  const ran = (body) => { subIn = true; outs.push(cur.length, body.length > 64 ? SHELL_VAR : RE_HERE_COMMAND.test(body) ? "$PWD" : RE_VAR_ALONE.test(body) ? body.trim() : SHELL_VAR); };
  // the pipeline — the simple command a `|` feeds (pipeIn: the one before it, lastSeg: the last one this list ended)
  let pipeIn = null, lastSeg = null;
  let comma = false; // (1.50) PowerShell: a comma was the last thing read but blanks, line ends and comments — a list goes on in the next line
  // (review 2, R2-PS-01 / 03 / 04) cmd.exe: where the word being read starts (wAt) and the simple command's source, its first word's
  // start to its last word's end (segAt … segEnd, a redirection's target too) — seg.span, seg.src: read again as cmd.exe reads it
  let wAt = 0, segAt = -1, segEnd = -1;
  const heredocs = []; // bash: bodies waiting for the next newline — { delim, strip, quoted, shell, body }
  // (review 2, R2-PRE-03) Bash's compound commands this list opened and has not closed — `{ … }`, if … fi, case … esac, a loop: cmp,
  // { k: kind, at: first segment, own: another process runs it (a pipe feeds it, coproc) }, cmpN its count by kind — and closed: the
  // first segment of the one that just closed, until a command, `;`, `&`, `||` or a line end. A pipe or a single `&` after it makes
  // every command of it another process's, as a pipe feeding it does (ownSegs), not the last one alone. caseEnd: a `)` ended the
  // segment (a case pattern's, where a case is the innermost compound — its words are no command)
  const cmp = [], cmpN = Object.create(null);
  let closed = null, caseEnd = null;
  const cmpOpen = (k, at, own) => { cmp.push({ k, at, own }); cmpN[k] = (cmpN[k] || 0) + 1; };
  // a closer ends its kind's innermost compound and any left open inside it (each marked where another process runs it)
  const cmpClose = (k) => {
    if (!cmpN[k]) return;
    let r;
    do { r = cmp.pop(); cmpN[r.k]--; if (r.own) ownSegs(segs, r.at, mode); } while (r.k !== k);
    closed = r.at;
  };
  // the compounds a simple command opens: its leading reserved words (`if`, `! while`, `then case`, coproc's: another process's), or
  // the one it closes; a command coproc runs is another process's too. A reserved word is a plain one: no quote (seg.quoted, its
  // indices in order — walked once) nor escape in it
  const cmpSeg = (seg) => {
    const pat = caseEnd === ")" && cmp.length && cmp[cmp.length - 1].k === "case";
    caseEnd = null;
    if (!bash || !seg.length || pat) return;
    closed = null;
    const q = seg.quoted || [];
    let qi = 0;
    const plain = (j) => { while (qi < q.length && q[qi] < j) qi++; return seg.raw[j] === seg[j] && q[qi] !== j; };
    if (/^(?:fi|done|esac)$/.test(seg[0]) && plain(0)) { cmpClose(seg[0] === "fi" ? "if" : seg[0] === "esac" ? "case" : "do"); return; }
    let own = !!seg.pipeFrom, co = false;
    for (let j = 0; j < seg.length; j++) {
      const w = plain(j) ? seg[j] : "";
      if (/^(?:if|while|until)$/.test(w)) cmpOpen(w === "if" ? "if" : "do", seg.idx, own || co);
      else if (/^(?:case|for|select)$/.test(w)) return cmpOpen(w === "case" ? "case" : "do", seg.idx, own || co);
      else if (w === "coproc") co = true;
      else if (!RE_BASH_GROUP_WORD.test(w) && !((w === "-p" || w === "--") && seg[j - 1] === "time")) { if (co) ownSegs(segs, seg.idx, mode); return; }
    }
  };
  // do the words before a `(` / `{` leave it where a command starts — reserved words that start a list, time's -p, coproc and its
  // name (own: a coprocess), function and its name — or null
  const cmdPos = (ws) => {
    let own = false;
    for (let j = 0; j < ws.length; j++) {
      const w = ws[j], last = j === ws.length - 1;
      if (RE_BASH_GROUP_WORD.test(w) || ((w === "-p" || w === "--") && ws[j - 1] === "time") || (w === "function" && !j)) continue;
      if (w === "coproc") { own = true; continue; }
      if (!(last && (ws[j - 1] === "coproc" || (ws[j - 1] === "function" && j === 1)) && /^[\w-]+$/.test(w))) return null;
    }
    return { own };
  };
  const add = (t, r) => { cur += t; raw += r === undefined ? t : r; has = true; };
  const endWord = () => {
    if (has) {
      if (redir === "<<" || redir === "<<-") { const h = { delim: cur, strip: redir === "<<-", quoted, shell: null, body: null }; heredocs.push(h); segDocs.push(h); }
      else if (redir && redir.startsWith("<<<")) herestrings.push(cur);
      else if (redir) {
        redirs.push(cur, raw);
        // an OUTPUT redirection's target (> >> >| &> 2> *> <>) is written; `2>&1` / `>&-` duplicate or close a descriptor
        if (redir.includes(">")) { if (!(/&$/.test(redir) && /^(?:\d+|-)?$/.test(cur))) writes.push(cur, raw); }
        else stdinRedir = true; // `< file`: the command reads its stdin from a file
      }
      else { words.push(cur); raws.push(raw); if (subIn) { substAt.push(words.length - 1); (wholeAt || (wholeAt = new Map())).set(words.length - 1, outsIn(cur, outs)); } if (quoted) quotedAt.push(words.length - 1); }
      if (cmdm) { if (segAt < 0) segAt = wAt; segEnd = i; }
      redir = null;
    }
    cur = ""; raw = ""; has = false; quoted = false; subIn = false;
    if (outs.length) outs = [];
  };
  const endSeg = () => {
    endWord();
    redir = null;
    if (words.length || redirs.length || herestrings.length) {
      const seg = words;
      seg.raw = raws;
      seg.redirs = redirs;
      seg.herestrings = herestrings;
      const sh = segDocs.length || herestrings.length ? stdinShellMode(words, raws, segs.edit) : null;
      // (1.51) `source /dev/stdin <<EOF`: the shell itself runs the body — its own script, never another process's
      const own = !!sh && /^(?:source|\.)$/.test(approvalProgram(words[programAt(words, raws)] || ""));
      for (const h of segDocs) { h.shell = sh; h.own = own; }
      seg.stdinShell = sh;
      // what the reader of writes and of fed scripts needs — the output redirections' targets, the heredocs (their
      // bodies once read), the process substitutions <( … ) / >( … ) among the words, a `< file` stdin, and the command a `|` feeds in
      seg.writes = writes;
      seg.docs = segDocs;
      seg.procs = procs;
      seg.stdinRedir = stdinRedir;
      seg.subst = substAt;
      seg.whole = wholeAt;
      seg.quoted = quotedAt;
      seg.pipeFrom = pipeIn;
      seg.depth = paren; // (1.50) how many ( … ) it stands in (psGroup) — counted in its own lexer: lex, the substitution's level
      seg.lex = depth;
      // (1.50, review 2: R2-GUARD-07) and the lowest level a statement ended at since the simple command before it: a ( … ) closed, its
      // statement ended and another ( … ) opened (`… @('dist')⏎(Get-Content .specs\roadmap.json)`) is out of the first one's group
      seg.low = low;
      low = Infinity;
      pipeIn = null;
      lastSeg = seg;
      seg.idx = segs.length;
      if (cmdm && segAt >= 0) { seg.span = [segAt, segEnd]; seg.src = s; }
      segs.push(seg);
      // (review 1, R1-PRE-08) a Bash pipeline's element runs in a subshell: the command a pipe feeds is another process's (ownSegs)
      if (bash && seg.pipeFrom) ownSegs(segs, seg.idx, mode);
      cmpSeg(seg);
    } else caseEnd = null;
    words = []; raws = []; redirs = []; herestrings = []; segDocs = []; writes = []; procs = []; stdinRedir = false; substAt = []; quotedAt = []; wholeAt = null; segAt = segEnd = -1;
    return segs.length ? segs[segs.length - 1] : null;
  };
  // A `$(` whose text starts at `from` → its nested command list; returns the index of its `)` (or the end), -1 past the depth bound.
  const subst = (from) => { if (depth >= APPROVAL_LEX_DEPTH) return -1; const at = segs.length, end = shellLexList(s, from, mode, segs, true, depth + 1); ownSegs(segs, at, mode); return end; };
  // A Bash `…` substitution opening at s[at] → the index of its closing backtick (or the end); its body is lexed as a script.
  const backtick = (at) => {
    if (depth >= APPROVAL_LEX_DEPTH) return -1;
    let k = at + 1;
    while (k < s.length && s[k] !== "`") k += s[k] === "\\" ? 2 : 1;
    k = Math.min(k, s.length);
    const from = segs.length; // (review 1, R1-PRE-08) a backtick substitution runs in a subshell, as $( … ) does
    shellLexList(s.slice(at + 1, k), 0, mode, segs, false, depth + 1);
    ownSegs(segs, from, mode);
    return k;
  };
  // After a newline: the pending heredoc bodies, in order → the index where the command text resumes.
  const heredocBodies = (pos) => {
    for (const h of heredocs.splice(0)) {
      let p = pos, end = s.length, next = s.length;
      while (p < s.length) {
        let e = s.indexOf("\n", p);
        if (e < 0) e = s.length;
        let line = s.slice(p, e);
        if (line.endsWith("\r")) line = line.slice(0, -1);
        if ((h.strip ? line.replace(/^\t+/, "") : line) === h.delim) { end = p; next = Math.min(e + 1, s.length); break; }
        p = e + 1;
      }
      h.body = s.slice(pos, end); // kept — `cat <<'EOF' | bash` feeds it to a shell
      if (depth < APPROVAL_LEX_DEPTH && end > pos) {
        const body = h.body;
        // `bash <<'EOF'`: the body IS the script — (1.51) another process's: its segments marked (`fed`, the outermost body's), so what it
        // sets (a cd, a variable) stays in it (shellApprovalActions)
        // (review 1, R1-PRE-02) a heredoc the shell sources: its unquoted body's substitutions run first, as any heredoc's (1.50's
        // reading — the first reading's), then the body as the shell's own script (srcFed — the second reading's)
        if (h.shell && h.own && !h.quoted) shellSubstitutionsIn(body, "bash", segs, depth + 1);
        if (h.shell) { const from = segs.length; shellLexList(body, 0, h.shell, segs, false, depth + 1); if (!h.own) ownSegs(segs, from, "bash"); else { const own = { quoted: h.quoted }; for (let k = from; k < segs.length; k++) segs[k].srcFed = own; } }
        else if (!h.quoted) shellSubstitutionsIn(body, "bash", segs, depth + 1); // unquoted: its $( ) / `…` run
      }
      pos = next;
    }
    return pos;
  };
  let i = start;
  for (; i < s.length; i++) {
    const c = s[i], n = s[i + 1];
    if (cmdm && !has) wAt = i;
    if (comma && !" \t\r\n#".includes(c)) comma = false;
    if (c === "'" && !cmdm) { // single quotes: literal ('' is a quote in PowerShell)
      quoted = true; has = true;
      let j = i + 1;
      for (; j < s.length; j++) {
        if (s[j] === "'") { if (ps && s[j + 1] === "'") { add("'"); j++; continue; } break; }
        add(s[j]);
      }
      i = j;
      continue;
    }
    if (bash && c === "$" && n === "'") { // $'…' ANSI-C
      quoted = true; has = true;
      let j = i + 2;
      while (j < s.length && s[j] !== "'") {
        if (s[j] === "\\") { const e = ansiCEscape(s, j + 1); add(e.text); j = Math.max(e.end, j + 1); }
        else add(s[j++]);
      }
      i = j;
      continue;
    }
    if (c === '"' || (bash && c === "$" && n === '"')) { // double quotes ($"…" is Bash's locale string)
      quoted = true; has = true;
      let j = c === "$" ? i + 2 : i + 1;
      for (; j < s.length; j++) {
        const d = s[j];
        if (d === '"') { if (ps && s[j + 1] === '"') { add('"'); j++; continue; } break; }
        if (bash && d === "\\") {
          if (s[j + 1] === "\n") { j++; continue; }
          if (s[j + 1] === "\r" && s[j + 2] === "\n") { j += 2; continue; }
          if (j + 1 < s.length && "\"\\$`".includes(s[j + 1])) { add(s[++j]); continue; }
        }
        if (ps && d === "`" && j + 1 < s.length) { j++; add(own(PS_ESCAPES, s[j]) ? PS_ESCAPES[s[j]] : s[j]); continue; }
        if (!cmdm && d === "$" && s[j + 1] === "(") { const e = subst(j + 2); if (e >= 0) { ran(s.slice(j + 2, e)); j = e; continue; } }
        if (bash && d === "`") { const e = backtick(j); if (e >= 0) { ran(s.slice(j + 1, e)); j = e; continue; } }
        add(d);
      }
      i = j;
      continue;
    }
    if (bash && c === "\\") { // \x is x (raw keeps the backslash), \⏎ continues the line
      if (n === "\n") { i++; continue; }
      if (n === "\r" && s[i + 2] === "\n") { i += 2; continue; }
      if (n !== undefined) { add(n, "\\" + n); quoted = true; i++; continue; }
      add("\\");
      continue;
    }
    if ((ps && c === "`") || (cmdm && c === "^")) { // PowerShell's / cmd.exe's escape character
      if (n === "\n") { i++; continue; }
      if (n === "\r" && s[i + 2] === "\n") { i += 2; continue; }
      if (n !== undefined) { add(n); i++; }
      continue;
    }
    if (bash && c === "$" && n === "{") { // ${…}: part of the word ({ } are no separators inside it)
      let k = i + 2, lvl = 1;
      for (; k < s.length && lvl; k++) { if (s[k] === "{") lvl++; else if (s[k] === "}") lvl--; }
      const body = s.slice(i, k);
      add(body);
      if (/\$\(|`/.test(body) && depth < APPROVAL_LEX_DEPTH) shellSubstitutionsIn(body.slice(2), "bash", segs, depth + 1);
      i = k - 1;
      continue;
    }
    if (!cmdm && c === "$" && n === "(") { // $( … ): a command of its own; its output is part of this word
      const e = subst(i + 2);
      if (e >= 0) { has = true; ran(s.slice(i + 2, e)); i = e; continue; }
      endSeg(); paren++; groups.push(-1); i++;
      continue;
    }
    if (bash && c === "`") {
      const e = backtick(i);
      if (e >= 0) { has = true; ran(s.slice(i + 1, e)); i = e; continue; }
      endSeg();
      continue;
    }
    if (ps && c === "@" && (n === "'" || n === '"')) { // @'…'@ / @"…"@ here-string: data (a @"…"@ runs its $( ))
      const m = /^[ \t]*\r?\n/.exec(s.slice(i + 2, i + 66));
      if (m) {
        const bodyStart = i + 2 + m[0].length;
        const k = s.indexOf("\n" + n + "@", bodyStart - 1);
        const bodyEnd = k < 0 ? s.length : k;
        if (n === '"' && depth < APPROVAL_LEX_DEPTH && bodyEnd > bodyStart) shellSubstitutionsIn(s.slice(bodyStart, bodyEnd), "ps", segs, depth + 1);
        quoted = true; has = true;
        i = k < 0 ? s.length : k + 2;
        continue;
      }
    }
    if (ps && c === "<" && n === "#") { // <# … #> block comment
      endWord();
      const k = s.indexOf("#>", i + 2);
      i = (k < 0 ? s.length : k + 2) - 1;
      continue;
    }
    if (ps && c === "-" && !has && n === "-" && s[i + 2] === "%" && (i + 3 >= s.length || " \t\r\n|".includes(s[i + 3]))) {
      // PowerShell's stop-parsing token. The rest of the line — to a newline or a `|` outside "…" — goes to the
      // program as it is written: split at blanks, "…" grouping (the quotes dropped); ' ; $ ( ` are plain characters there. The
      // token itself is PowerShell's, never an argument (`node <cli> --% approve …` runs `approve`).
      let j = i + 3, w = "", any = false, inQ = false;
      const flush = () => { if (any) { words.push(w); raws.push(w); } w = ""; any = false; };
      for (; j < s.length; j++) {
        const d = s[j];
        if (d === "\n" || (d === "\r" && s[j + 1] === "\n") || (d === "|" && !inQ)) break;
        if (d === '"') { inQ = !inQ; any = true; continue; }
        if ((d === " " || d === "\t") && !inQ) { flush(); continue; }
        w += d; any = true;
      }
      flush();
      i = j - 1;
      continue;
    }
    if (!cmdm && c === "#" && !has) { // a comment runs to the end of the line
      const k = s.indexOf("\n", i);
      i = (k < 0 ? s.length : k) - 1;
      continue;
    }
    if (c === "\n" || c === "\r") {
      const sg = endSeg();
      closed = null;
      if (comma && sg) sg.openList = true;
      if (paren < low) low = paren;
      if (c === "\n" && heredocs.length) i = heredocBodies(i + 1) - 1;
      continue;
    }
    if (c === " " || c === "\t" || (segs.uni && !bash && (cmdm ? RE_CMD_UNI_BLANK : RE_UNI_BLANK).test(c))) { endWord(); continue; }
    if (bash && c === "&" && n === ">") continue; // &> / &>>: the redirection below
    if (bash && (c === "<" || c === ">") && n === "(") { // <( … ) / >( … ): a process substitution
      // its commands are read as a nested list (they run), and the seg keeps its text — `bash <(echo '…')`,
      // `source <(…)` run that text as a script. It stands as a word ("") or as a redirection's target (`bash < <(…)`).
      const at = redir ? -1 : (endWord(), words.length);
      const e = subst(i + 2);
      if (e < 0) { endWord(); continue; }
      procs.push({ at, text: s.slice(i + 2, e), out: c === ">", stdin: !!redir && !redir.includes(">") });
      has = true; ran(""); i = e;
      continue;
    }
    if (bash && c === "<" && n === "<" && s[i + 2] !== "<" && arith && paren >= arith) { add("<<"); i++; continue; } // (( 1 << 2 )): a shift, no heredoc
    if (c === "<" || c === ">") { // a redirection: its target is no word of the command
      let op = "";
      if (has && !quoted && (ps ? /^(?:\d+|\*)$/ : /^\d+$/).test(cur)) { op = cur; cur = ""; raw = ""; has = false; } else endWord();
      let k;
      if (c === "<" && n === "<" && s[i + 2] === "<") { op += "<<<"; k = i + 3; }
      else if (bash && c === "<" && n === "<") { op = s[i + 2] === "-" ? "<<-" : "<<"; k = i + op.length; }
      else {
        op += c;
        k = i + 1;
        if (c === "<" && s[k] === ">") { op += ">"; k++; } // <> opens the file for reading AND writing
        else if (s[k] === c) { op += c; k++; }
        else if (c === ">" && s[k] === "|") { op += "|"; k++; }
        if (s[k] === "&") { op += "&"; k++; }
      }
      redir = op;
      i = k - 1;
      continue;
    }
    if (c === "(") {
      // a simple command ended by `(` — its next one is a ( … ) argument list (PowerShell: `New-Object X('…')`)
      const had = words.length > 0 || has;
      // (review 1, R1-PRE-08) after a reserved word that starts a command list (if, then, do, …): a subshell too — (review 2, R2-PRE-03)
      // after any run of them, time's -p, coproc and its name
      const kw = bash && had && !!cmdPos(has ? words.concat(cur) : words);
      const sg = endSeg();
      if (had && sg) sg.openParen = true;
      groups.push((!had || kw) && n !== "(" ? segs.length : -1); // (a Bash subshell: another process — ownSegs at its `)`)
      paren++; if (n === "(" && !arith) arith = paren + 1;
      continue;
    }
    if (c === ")") {
      if (inSub && paren === 0) { endSeg(); return i; }
      if (!paren) caseEnd = ")";
      endSeg();
      const at = paren ? groups.pop() : -1;
      if (at >= 0) ownSegs(segs, at, mode);
      if (paren) paren--;
      if (paren < arith) arith = 0;
      continue;
    }
    // in Bash `{` / `}` are reserved words only standing alone (`{ cmd; }`); inside a word they are brace expansion
    // (`{approve,}`, `{.specs,x}/roadmap.json`, find's `{}`) — the word keeps them (it was cut there: `{approve,} …` read as no CLI call).
    if (bash && (c === "{" || c === "}") && (has || (n !== undefined && !/[\s;&|)]/.test(n)))) { add(c); continue; }
    if (c === "|") { // a pipe feeds the next simple command (`||` is no pipe; `|&` pipes stderr too)
      endSeg();
      if (n === "|") { i++; pipeIn = null; closed = null; continue; }
      if (bash && n === "&") i++;
      pipeIn = lastSeg;
      // (review 1, R1-PRE-08) the element the pipe takes from: a subshell — (review 2, R2-PRE-03) a compound one whole
      if (bash && lastSeg) ownSegs(segs, closed !== null ? closed : lastSeg.idx, mode);
      closed = null;
      continue;
    }
    if (";&{}".includes(c)) {
      const had = words.length > 0 || has;
      // (review 2, R2-PRE-03) a `{` where a command starts opens a group; a `}` standing first closes one (elsewhere both are words)
      const pos = bash && c === "{" ? (had ? cmdPos(has ? words.concat(cur) : words) : { own: false }) : null;
      const sg = endSeg();
      if (cmdm && c === ";" && had && sg) sg.semi = true; // (1.50) cmd.exe: a separator of words too, as a blank is (cmdChain)
      if (pos) cmpOpen("{", segs.length, pos.own || (had ? !!(sg && sg.pipeFrom) : pipeIn !== null));
      else if (bash && c === "}" && !had) cmpClose("{");
      // (review 1, R1-PRE-08) Bash: the command a single `&` ends runs in the background — a subshell (`&&` is no such end); (review 2,
      // R2-PRE-03) a compound one whole
      if (bash && c === "&" && n !== "&" && s[i - 1] !== "&" && (closed !== null || (had && sg))) ownSegs(segs, closed !== null ? closed : sg.idx, mode);
      if (c === ";" || c === "&") { pipeIn = null; closed = null; }
      if (paren < low) low = paren;
      continue;
    }
    if (ps && c === ",") comma = true;
    add(c);
  }
  endSeg();
  return s.length;
}
// The $( … ) / `…` substitutions inside data that a shell still expands (an unquoted heredoc body, a PowerShell @"…"@ here-string,
// a ${…} expansion) → their commands, pushed into segs. Everything else in it is text.
// (1.51) a Bash substitution runs in a subshell: its commands' segments marked as another process's (`fed`, one mark each, an outer
// mark kept) — what they set stays in them (shellApprovalActions); PowerShell's $( … ) runs in the same process. (Review 1, R1-PRE-01)
// A range a call marked keeps its mark and its end on its first segment (ownTop / ownEnd — every segment in it shares that mark's top
// from then on): the next call links that top once and goes past the range, so nested groups cost each segment once, not once a level
// (ownSegs.reads — not enumerable, in-process only: the segments and marks walked, here and in the second reading's walk; a count
// 10-guards-hooks-cost.js keeps linear in the nesting)
function ownSegs(segs, at, mode) {
  if (mode !== "bash" || at >= segs.length) return;
  const own = {}, end = segs.length;
  for (let j = at; j < end;) {
    ownSegs.reads++;
    const sg = segs[j], past = sg.ownEnd > j ? sg.ownEnd : 0;
    let f = past ? sg.ownTop : sg.fed;
    if (!f) { sg.fed = own; j++; continue; }
    while (f.up) { f = f.up; ownSegs.reads++; }
    if (f !== own) f.up = own;
    j = past || j + 1;
  }
  segs[at].ownTop = own; segs[at].ownEnd = end;
}
countReads(ownSegs);
function shellSubstitutionsIn(t, mode, segs, depth) {
  if (depth >= APPROVAL_LEX_DEPTH) return;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if ((mode === "bash" && c === "\\") || (mode === "ps" && c === "`")) { i++; continue; }
    if (c === "$" && t[i + 1] === "(") { const at = segs.length; i = shellLexList(t, i + 2, mode, segs, true, depth + 1); ownSegs(segs, at, mode); continue; }
    if (mode === "bash" && c === "`") {
      let k = i + 1;
      while (k < t.length && t[k] !== "`") k += t[k] === "\\" ? 2 : 1;
      k = Math.min(k, t.length);
      const from = segs.length; // (review 1, R1-PRE-08: a subshell, as $( … ))
      shellLexList(t.slice(i + 1, k), 0, mode, segs, false, depth + 1);
      ownSegs(segs, from, mode);
      i = k;
    }
  }
}
const approvalProgram = (w) => (RE_COMSPEC_WORD.test(w) ? "cmd" : w.replace(/^.*[\\/]/, "").toLowerCase().replace(/\.exe$/, ""));
// The index of the CLI's script in a simple command, when it is the program run (after launchers / env assignments / options) —
// never an argument of another program (`echo dev-spec approve x`, `git commit -m "…"`): -1.
function devSpecWordAt(words, raw) {
  const k = programAt(words, raw);
  return k >= 0 && (isDevSpecWord(words[k]) || isDevSpecWord((raw && raw[k]) || "")) ? k : -1;
}
// a path as the file system reads it, for the guarded-file tests: a writer's option prefix (of=, -Path:,
// -Destination:) dropped, an NTFS stream suffix and Git Bash's /c/ read as Windows reads them (guardTargetPath), `\` as `/`, the
// `.` / `..` segments folded (`.specs/./roadmap.json`, `.specs/alpha/../roadmap.json` — written through, read past the guard).
function approvalPathText(w) {
  const s = guardTargetPath(String(w).replace(/^(?:of=|-(?:path|literalpath|filepath|destination)[:=])/i, "")).replace(/\\/g, "/");
  if (!s) return s;
  const n = path.posix.normalize(s);
  return n === "." ? "" : n;
}
// The files the approval guard stands on → { setting, feature? } | null for a path: .specs/roadmap.json ("roadmap": the guard and the
// project's gates), a feature's .state.json ("state": its approvals, evidence, history) and a harness-observed run
// log ("observed": .specs/<f>/.execution/observed.jsonl, or the project's .specs/.execution/observed.jsonl — feature null).
// (probe.js guardedFileOf — the approval hook's reading too, one pass over the segments).
function approvalGuardedFile(p) {
  const t = approvalPathText(p);
  return t ? guardedFileOf(t) : null;
}
// A folder a whole-folder writer (git checkout / restore -- <dir>) rewrites: .specs/ itself (roadmap.json with it) or a feature's
// folder (its .state.json) → { setting, feature? } | null. Files (an extension: ROADMAP.md, roadmap.json) and dot folders aren't one.
function approvalGuardedDir(p) {
  const t = approvalPathText(p);
  if (RE_SPECS_DIR.test(t)) return { setting: "roadmap" };
  const m = /(?:^|\/)\.specs\/([^/]+)\/?$/i.exec(t);
  return m && !/^\./.test(m[1]) && !/\.(?:md|json|jsonl|html?|ya?ml|txt)$/i.test(m[1]) ? { setting: "state", feature: m[1] } : null;
}
// git's subcommands that rewrite files of the work tree they name (`git checkout HEAD~1 -- .specs/roadmap.json`
// brought back an older roadmap.json — approvalGuard off): checkout / restore (unless --staged alone: the index only) / merge-file
// (its first file, unless -p) / rm (unless --cached) / mv. → the words they write. Read-only git (diff, log, show, add, commit…), and
// the forms whose files can't be known from the command (apply, stash pop, reset --hard, a branch switch), name nothing. (FX1, R1G-6)
// checkout-index writes the files it names (all of them with -a, those read from stdin with --stdin; --temp writes temporary files);
// a subcommand git doesn't ship (GIT_COMMANDS — an alias, `-c alias.co=checkout co`, an add-on) may be any of them: its words are
// read as a writer's (`unknownSub`).
// form (gitPathspecs', 1.45): filled with { sub, args, opts — git's own option words before the subcommand —, writer — this form writes
// the work tree by its operands } when the subcommand is one of the writers below; the words returned are the same either way.
function gitWriteTargets(words, k, form) {
  let i = k + 1;
  while (i < words.length && words[i].startsWith("-")) { if (GIT_VALUE_OPTIONS.has(words[i])) i++; i++; }
  const sub = String(words[i] || "").toLowerCase();
  const args = words.slice(i + 1);
  const writes = (r) => { if (form) Object.assign(form, { sub, args, opts: words.slice(k + 1, i), writer: true }); return r; };
  const has = (...xs) => args.some((a) => xs.some((x) => a === x || a.startsWith(x + "=")));
  // the non-option words (`--` ends the options; the options in `vals` take the next word)
  const plain = (vals) => {
    const r = [];
    for (let j = 0, dd = false; j < args.length; j++) {
      const a = args[j];
      if (dd) { r.push(a); continue; }
      if (a === "--") { dd = true; continue; }
      if (a.startsWith("-")) { if (vals.includes(a)) j++; continue; }
      r.push(a);
    }
    return r;
  };
  if (sub === "checkout") return writes(plain(["-b", "-B", "--orphan", "--conflict", "--pathspec-from-file"]));
  if (sub === "restore") return has("--staged", "-S") && !has("--worktree", "-W") ? [] : writes(plain(["-s", "--source", "--pathspec-from-file"]));
  if (sub === "merge-file") return has("-p", "--stdout") ? [] : writes(plain(["-L"]).slice(0, 1));
  if (sub === "rm") return has("--cached") ? [] : writes(plain(["--pathspec-from-file"]));
  if (sub === "mv") return writes(plain([]));
  // `git clean -fdx .specs` deletes the untracked files it names (unless -n / --dry-run); `git stash push -- .specs`
  // puts them back to HEAD (a pathspec — the other stash forms name no file: a known limit)
  if (sub === "clean") return has("-n", "--dry-run") || args.some((a) => /^-[A-Za-z]*n/.test(a) && !a.startsWith("--")) ? [] : writes(plain(["-e", "--exclude"]));
  if (sub === "stash" && /^(?:push|save|-)/.test(String(args[0] || "-"))) return writes(plain(["-m", "--message", "--pathspec-from-file"]).filter((a) => a !== "push" && a !== "save"));
  if (sub === "checkout-index") return has("--temp") ? [] : writes(plain(["--stage"]));
  if (sub && !GIT_COMMANDS.has(sub)) { const r = writes(plain([])); form && (form.unknownSub = true); return r; }
  return [];
}
// --- git's pathspecs, read as git reads them (1.45 GUARD-CHECKOUT) ---------------------------------------------------------------
// The words above are read as SHELL paths (gitWriteTargets → shellOpActions): a pathspec that covers .specs/ without naming it passed
// the approval guard at deny — `git checkout HEAD~1 -- .` (`.`, `:/`, `..` name no segment), `-- '*.json'` (git's `*` matches a leading
// dot and crosses folders, Bash's does neither), `-- ':!src'` (only excludes: git adds the whole tree), `-- ':(literal).specs/roadmap.json'`
// (magic is part of no segment) — and rewrote roadmap.json (the guard itself) and every .state.json to an older commit's. This reading is
// ADDED to that one (shellOpActions' "pathspec" operation — never in its place: no call it denied is allowed now).
// THE PROPERTY (FX1, review 1 — the owner's ruling): uncertain ⇒ covering. A word this reading cannot reduce to a CERTAIN set of paths
// under a CERTAIN root counts as covering .specs/ — never dropped, never read as harmless: a variable or substitution it can't put in,
// `~`, a PowerShell splat / array / ( … ) argument, a backslash in a glob (git's escape on POSIX, a separator to Git for Windows), a word
// past Bash's brace bound, the words xargs hands it, a subcommand git doesn't ship or one held in a variable / `$@` / a splat (FX2,
// R2G-5); and EVERY include when git's folder is uncertain (gitRoots: a cd / popd / eval / source / env -C the tracker could not follow, a
// -C or work tree it can't put in, --git-dir / GIT_DIR). An exclude counts in ONE command only (FX2, the owner's ruling: gitRedoExact).
// A git writer BY PATHSPEC (probe.js GIT_PATHSPEC_WRITERS — checkout, restore, rm, clean, stash push, checkout-index; or a subcommand git
// doesn't ship; the forms gitWriteTargets reads as no work-tree write stay none) → { op: "pathspec", sub, readings, fromFile, dirs, tree,
// gitDir, chdir, fed, openArg, whole, subHeld, exact } | null: readings — the pathspec lists git may read (a checkout without `--`: its
// first operand as the tree-ish, and as a pathspec too — both are read; a word a substitution built ends in SHELL_VAR — seg.subst);
// fromFile — `--pathspec-from-file`; dirs — the -C folders, in order; tree — the work tree (`--work-tree`, `-c core.worktree=`, a
// GIT_WORK_TREE assignment before git); gitDir — `--git-dir` / GIT_DIR; chdir — a launcher's folder option before git (`env -C`,
// `sudo -D`, `wsl --cd`); fed — xargs / parallel hand it words; openArg — PowerShell: an argument that is a ( … ) expression (the lexer
// ends the simple command there, so what follows is out of sight too); whole — checkout-index's -a / --stdin / --prefix (every file of
// the index, paths read from stdin, a prefix put before each); subHeld — the subcommand word is a variable, a substitution, `$@` or a
// PowerShell splat (`git "$@"`, `git "${A[@]}"`, `git @a`: git's words are out of sight); exact — the -C folder when the WHOLE command is
// LOOP's printed redo restore, word for word (seg.single: one simple command, nothing before or around it — shellApprovalActions).
// LOOP's printed redo restore (subagent-execution.md §7, round 3) after `git -C <the project folder>`: the one command whose exclude
// counts — `git -C "<P>" restore --source=BASE --staged --worktree -- . ":(exclude).specs"` (mcp/tests/10-guards-guard-downs.js T-L1g
// reads it from the reference). null: the -C folder (gitRedoExact compares it with the project's); BASE: a revision — no `:` (a tree
// path), nothing out of sight.
const REDO_RESTORE_WORDS = [null, "restore", /^--source=[^\s:\u0001\u0002]+$/, "--staged", "--worktree", "--", ".", ":(exclude).specs"];
function gitPathspecs(words, k, mode) {
  const form = {};
  const marked = (words.subst || []).length ? words.map((w, i) => (words.subst.includes(i) ? String(w) + SHELL_VAR : w)) : words;
  const operands = gitWriteTargets(marked, k, form);
  if (!form.writer || !(GIT_PATHSPEC_WRITERS.has(form.sub) || form.unknownSub)) return null;
  const dirs = [];
  let tree = null, gitDir = false;
  const opts = form.opts;
  for (let i = 0; i < opts.length; i++) {
    const w = opts[i], next = i + 1 < opts.length ? opts[i + 1] : null;
    if (w === "-C") { if (next !== null) dirs.push(next); i++; }
    else if (w === "--work-tree") { if (next !== null) tree = next; i++; }
    else if (w.startsWith("--work-tree=")) tree = w.slice(12);
    else if (w === "--git-dir" || w.startsWith("--git-dir=")) { gitDir = true; if (w === "--git-dir") i++; }
    else if (w === "-c") { if (next !== null && /^core\.worktree=/i.test(next)) tree = next.slice(14); i++; }
    else if (GIT_VALUE_OPTIONS.has(w)) i++;
  }
  const before = marked.slice(0, k);
  for (const w of before) { const m = /^GIT_WORK_TREE=([\s\S]*)$/i.exec(w); if (m) tree = m[1]; else if (/^GIT_DIR=/i.test(w)) gitDir = true; }
  const args = form.args;
  const has = (re) => args.some((a) => re.test(a));
  const dd = args.indexOf("--");
  const readings = form.sub !== "checkout" ? [operands] : dd >= 0 ? [args.slice(dd + 1)] : [operands.slice(1), operands];
  const fromFile = has(/^--pathspec-from-file(?:=|$)/);
  const whole = form.sub === "checkout-index" && has(/^(?:--all|-[A-Za-z]*a[A-Za-z]*|--stdin|--prefix(?:=[\s\S]*)?)$/);
  const chdir = before.some((w) => /^(?:-C|-D|--chdir|--cd|--cwd)(?:=|$)/.test(w));
  const fed = before.some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w)));
  const openArg = mode === "ps" && !!words.openParen;
  const subHeld = /[$%\u0001]/.test(form.sub) || (mode === "ps" && form.sub.startsWith("@"));
  const W = REDO_RESTORE_WORDS;
  const exact = words.single === true && k === 0 && words.length === W.length + 2 && words[0] === "git" && words[1] === "-C" &&
    W.every((x, i) => x === null || (x instanceof RegExp ? x.test(words[i + 2]) : words[i + 2] === x)) &&
    !(words.subst || []).length && !(words.writes || []).length && !(words.redirs || []).length && !(words.herestrings || []).length &&
    !(words.procs || []).length && !words.pipeFrom && !words.openParen ? words[2] : null;
  return { op: "pathspec", sub: form.sub, readings, fromFile, dirs, tree, gitDir, chdir, fed, openArg, whole, subHeld, exact };
}
// One pathspec word → { path, magic (it carried any), exclude, top, literal, glob, icase, attr, unknown }: the long form
// `:(<magic>,…)<path>` (git's names, exactly — any other, or no closing parenthesis, is `unknown`) and the short one `:<signature>[:]<path>`
// (`/` top, `!` and `^` exclude; the path starts at the first other character).
const GIT_MAGIC_WORDS = new Set(["top", "literal", "glob", "icase", "exclude"]);
function gitPathspecMagic(w) {
  const s = String(w);
  const m = { path: s, magic: false, exclude: false, top: false, literal: false, glob: false, icase: false, attr: false, unknown: false };
  if (s[0] !== ":") return m;
  m.magic = true;
  if (s[1] === "(") {
    const end = s.indexOf(")", 2);
    if (end < 0) return Object.assign(m, { unknown: true, path: s.slice(2) });
    for (const word of s.slice(2, end).split(",")) {
      if (GIT_MAGIC_WORDS.has(word)) m[word] = true;
      else if (word.startsWith("attr:")) m.attr = true;
      else m.unknown = true;
    }
    m.path = s.slice(end + 1);
    return m;
  }
  let i = 1;
  for (; i < s.length && s[i] !== ":"; i++) {
    if (s[i] === "/") m.top = true;
    else if (s[i] === "!" || s[i] === "^") m.exclude = true;
    else break;
  }
  m.path = s.slice(i + (s[i] === ":" ? 1 : 0));
  return m;
}
// A folder text as these readings compare it: Windows' reading on win (Git Bash's /c/, a stream suffix — guardTargetPath), `/` for `\`,
// `.` / `..` folded, no trailing `/` (a root keeps its own).
const gitPosix = (s, win) => { const n = path.posix.normalize(guardTargetPath(String(s), win).replace(/\\/g, "/")); return n.length > 1 && n.endsWith("/") && !/^[A-Za-z]:\/$/.test(n) ? n.slice(0, -1) : n; };
const gitAbs = (t) => /^(?:[A-Za-z]:)?\//.test(t);
const gitJoin = (g, t, win) => gitPosix(gitAbs(gitPosix(t, win)) ? t : g + "/" + t, win);
// a is b or a folder above it (case folded: a false match only makes a path cover — an exclude counts by gitRedoExact's text alone)
const gitAtOrAbove = (a, b) => { const x = a.toLowerCase().replace(/\/$/, ""), y = b.toLowerCase(); return y === x || y.startsWith(x + "/"); };
const gitDotDots = (t) => t !== "" && t.split("/").every((x) => x === "..");
// A pathspec's path as the shell reading reads it (approvalPathText: `.` / `..` folded, `\` as `/`), its trailing `/` taken off (a root
// keeps its own): `./` is "" as `.` is, `../` is `..`.
const gitSpecText = (p) => { const t = approvalPathText(p); return t === "./" ? "" : t.length > 1 && t.endsWith("/") && !/^[A-Za-z]:\/$/.test(t) ? t.replace(/\/+$/, "") : t; };
// A pathspec's texts as git may read them (R1G-2): a backslash is a separator to Git for Windows (the text as written — the readings
// above turn it into `/`) and git's escape everywhere else (each `\c` is `c`: `'*/roadmap.js\on'` is `*/roadmap.json` on Linux).
const gitTexts = (p) => (p.includes("\\") ? [p, p.replace(/\\([\s\S])/g, (m, c) => c)] : [p]);
// Where git resolves the pathspecs (R1G-1 / -5 / -8) → { roots }: the folders it resolves them from, absolute and CERTAIN ([] when the
// payload names no absolute cwd: no root reading, the reading as from the project's folder only), or null when one is uncertain — every
// include then covers. Uncertain: a cd the tracker could not follow (ctx.lost — a variable, a substitution, `~`, `-`, popd, eval /
// source, a PowerShell ( … ) target), a launcher's folder option (o.chdir), a -C or a work tree holding a variable, --git-dir / GIT_DIR
// (that repository's core.worktree may point anywhere); the last absolute `-C` makes it certain again. A work tree adds its own root
// (from outside it git reads the pathspecs from its top; from inside, from the folder it runs in — both are read). (FX2, the owner's
// ruling: no root is "outside the project for certain" — `.` covers from any folder, as from the project's: R2G-1.)
function gitRoots(o, ctx) {
  const none = { roots: null };
  const known = (s) => typeof s === "string" && !!s && !s.includes(SHELL_VAR) && !s.startsWith("~");
  if (!ctx || typeof ctx.base !== "string" || !ctx.base.trim()) return { roots: [] };
  if (!known(ctx.base)) return none;
  let g = gitPosix(ctx.base, ctx.win);
  if (!gitAbs(g)) return { roots: [] };
  let certain = !ctx.lost && !o.chdir;
  if (ctx.cwd) g = gitJoin(g, ctx.cwd, ctx.win);
  for (const d of o.dirs) {
    const t = shellVarText(d, ctx.vars, ctx, false, true);
    if (!known(t)) { certain = false; continue; }
    if (gitAbs(gitPosix(t, ctx.win))) certain = true;
    g = gitJoin(g, t, ctx.win);
  }
  const vars = ctx.vars || {};
  if (!certain || o.gitDir || own(vars, "git_dir")) return none;
  const tree = o.tree !== null && o.tree !== undefined ? o.tree : own(vars, "git_work_tree") ? vars.git_work_tree : null;
  if (tree !== null) {
    // (an exported GIT_WORK_TREE is its value itself: unseen when the reading could not read it)
    const fromVar = o.tree === null || o.tree === undefined;
    const t = shellVarText(String(tree), vars, ctx, false, true) + (fromVar && ctx.unseen && ctx.unseen.has("git_work_tree") ? SHELL_VAR : "");
    return known(t) ? { roots: [g, gitJoin(g, t, ctx.win)] } : none;
  }
  return { roots: [g] };
}
// The guarded files' paths below a project folder r ("" — the folder the command runs in — or an absolute project folder + "/"): may a
// glob of literal head `head` and literal tail `tail` (git's `*`, `?` and sets match a leading dot and cross folders) match one?
// roadmap.json (a fixed path), a .state.json at any depth below .specs/, an observed log (.execution/observed.jsonl). Case folded.
// (An empty tail is a suffix of each: `*`, `.s*`, `[.]specs/*` may match.)
function gitGlobMayGuard(head, tail, r) {
  const h = head.toLowerCase(), t = tail.toLowerCase(), specs = r.toLowerCase() + ".specs/";
  if (!(specs.startsWith(h) || h.startsWith(specs))) return false;
  return (specs + "roadmap.json").endsWith(t) || "/.state.json".endsWith(t) || t.endsWith("/.state.json") ||
    "/.execution/observed.jsonl".endsWith(t) || t.endsWith("/.execution/observed.jsonl") || (specs + ".execution/observed.jsonl").endsWith(t);
}
// May this include (a non-exclude pathspec) reach .specs/? An uncertain word (the property above) or an uncertain root: yes. Else each
// text git may read (gitTexts) — from the folder the command runs in (the critic's reading — every cwd a project folder, a superset:
// `.` covers from a subfolder and from another repository too: FX2, R2G-1 — git there may be the project's own work tree) and, with the
// project known (opts.project), from each root (`git -C .. checkout <old> -- proj`, `cd .. && … -- proj`, `-- /abs/proj`,
// `-- 'pkg/*.json'` above it, a work tree). An unknown magic word covers (fail closed), and so does `""` (git refuses an empty pathspec
// — FX2, R2G-4: never read as no path).
function gitCovers(s, root, ctx, mode) {
  if (s.unknown) return true;
  const p = s.path;
  if (p.includes(SHELL_VAR) || p.startsWith("~") || (mode === "ps" && p.startsWith("@")) || (p.includes("\\") && /[*?[]/.test(p))) return true;
  if (!root.roots) return true;
  return gitTexts(p).some((x) => gitCoversText(x, s, root, ctx));
}
function gitCoversText(p, s, root, ctx) {
  const t = gitSpecText(p);
  const base = ctx && typeof ctx.base === "string" && ctx.base && !ctx.base.includes(SHELL_VAR) ? gitPosix(ctx.base, ctx.win) : null;
  const R = ctx && typeof ctx.project === "string" && ctx.project ? gitPosix(ctx.project, ctx.win) : null;
  const roots = root.roots;
  const glob = !s.literal ? t.search(/[*?[]/) : -1;
  if (glob < 0) {
    // from the repository's top, which may be any folder at or above the project: the whole tree, or segments that are a run of the
    // project folder's
    if (s.top) return t === "" || gitDotDots(t) || (!!R && ("/" + R.toLowerCase() + "/").includes("/" + t.toLowerCase() + "/"));
    if (t === "" || gitDotDots(t)) return true; // `.`, `./`, `:/`, `:(top)`, `..`, `../..`, `""`
    if (gitAbs(t) && base && gitAtOrAbove(t, base)) return true; // the cwd or a folder above it
    return !!R && roots.some((g) => gitAtOrAbove(gitJoin(g, t, ctx.win), R));
  }
  const last = Math.max(t.lastIndexOf("*"), t.lastIndexOf("?"), t.lastIndexOf("["), t.lastIndexOf("]"));
  const head = t.slice(0, glob), tail = t.slice(last + 1);
  // from an unknown top, a head that climbs (`../*.json` from a subfolder), an absolute one without the cwd: the tail alone
  if (s.top || /^\.\.(?:\/|$)/.test(head) || (gitAbs(head) && !base)) return gitGlobMayGuard("", tail, "");
  if (gitGlobMayGuard(head, tail, "")) return true; // as from the project's folder
  if (gitAbs(head)) { const a = gitHeadAbs("", head, ctx.win); return gitGlobMayGuard(a, tail, gitSlash(base)) || (!!R && gitGlobMayGuard(a, tail, gitSlash(R))); }
  return !!R && roots.some((g) => gitGlobMayGuard(gitHeadAbs(g, head, ctx.win), tail, gitSlash(R)));
}
// A glob's literal head from git's folder g ("" — the head is absolute): its folders resolved, the partial name after them kept as written.
const gitSlash = (x) => (x.endsWith("/") ? x : x + "/");
function gitHeadAbs(g, head, win) {
  const cut = head.lastIndexOf("/") + 1;
  const dir = head.slice(0, cut);
  return gitSlash(dir ? gitJoin(g, dir, win) : g) + head.slice(cut);
}
// THE ONE COMMAND WHOSE EXCLUDE COUNTS (FX2, the owner's ruling — review 2's R2G-3: every reading of "where git runs" that let an
// exclude count was defeated by a folder move it did not see): LOOP's printed redo restore, `git -C "<the project folder>" restore
// --source=BASE --staged --worktree -- . ":(exclude).specs"`, as the WHOLE command (gitPathspecs' exact: one simple command, those words,
// nothing out of sight) and its -C the project's absolute path — the same text (both separators and the case folded on Windows; Git
// Bash's `/c/…` read as `C:/…` in Bash only — PowerShell hands git `/c/…` as written), no `.` / `..` / empty segment, no variable,
// glob, brace or leading `~`. Any other command holding an exclude reads as if the exclude were absent: denied at deny, the user runs it
// (`!`). (An 8.3 name, a link or another spelling of the project is another text: refused — never another folder accepted.)
function gitRedoExact(o, ctx, mode) {
  if (!o.exact || !ctx || typeof ctx.project !== "string" || !ctx.project) return false;
  const canon = (s, bashWin) => {
    let t = String(s);
    if (/[\u0001\u0002$`*?[\]{}%]/.test(t) || t.startsWith("~")) return null; // (an 8.3 name's `~1` inside is the folder's own)
    if (ctx.win) t = t.replace(/\\/g, "/");
    if (bashWin && ctx.win && /^\/[A-Za-z](?:\/|$)/.test(t)) t = t[1] + ":" + t.slice(2);
    t = t.replace(/\/+$/, ""); // (a root folder is no project's: it reads as no absolute path below)
    // (a `.` / `..` / empty segment needs no refusal of its own: the project's path is resolved, so a text holding one is never its)
    if (!/^(?:[A-Za-z]:[\\/]|\/)/.test(t)) return null;
    return ctx.win ? t.toLowerCase() : t;
  };
  const a = canon(o.exact, mode === "bash"), b = canon(ctx.project, false);
  return a !== null && a === b;
}
// The "pathspec" operation's actions (shellOpActions): `--pathspec-from-file` → unreadable (pathspec-file: asks at both levels — R1G-11);
// each include's magic path read as the shell path it names (`:(literal).specs/roadmap.json` IS .specs/roadmap.json — the git reading of
// shellOpActions, under each -C too), and each literal include as the path it is from every root (a work tree's: `git --work-tree=.specs
// … -- roadmap.json` IS .specs/roadmap.json — R1G-8); words handed to git out of sight (o.fed, o.openArg, o.whole, o.subHeld), a word past
// the brace bound (R1G-4), a reading whose includes may cover .specs/ (gitCovers), that holds only excludes (git adds the whole tree, from
// its top) or a bare `git clean` (the folder it runs in, whatever `-e` keeps: FX2, R2G-6) → `specs` — unless the command is the redo's
// restore (gitRedoExact).
function gitPathspecActions(o, mode, ctx) {
  const out = [];
  if (o.fromFile) out.push({ kind: "unreadable", why: "pathspec-file", source: "shell" });
  const root = gitRoots(o, ctx);
  const cdir = o.dirs.length ? o.dirs.reduce((a, d) => cdJoin(a, d), "") : null;
  const redo = gitRedoExact(o, ctx, mode);
  let cover = !!(o.fed || o.openArg || o.whole || o.subHeld);
  for (const reading of o.readings) {
    // each word as git receives it: the command's variables put in, Bash's brace expansion (`{.,src}` is `.` and `src`; past its bound
    // the word is uncertain), a PowerShell variable holding a list (`$a = 'src','.'` — each element is an argument; a literal `src,.`
    // or `'a,b'` is one: probed with pwsh 7 — the value as written is read too)
    // (FX2) a variable whose value the reading could not read is put in as uncertain (shellVarText's unseen: it covers); a LITERAL empty
    // word (`''`, `""` — no variable, no substitution) is no path: git refuses an empty pathspec
    const words = [];
    for (const w of reading) {
      if (w === "") continue;
      const t = shellVarText(w, ctx && ctx.vars, ctx, true, true);
      const list = mode === "bash" ? braceExpand(t, 32, true) : mode === "ps" && String(w).includes("$") && t.includes(",") ? [t].concat(t.split(",").filter(Boolean)) : [t];
      if (list.over) cover = true;
      words.push(...list);
    }
    const specs = words.map((w) => gitPathspecMagic(w));
    const inc = specs.filter((s) => !s.exclude);
    const named = inc.filter((s) => s.magic && !s.unknown && s.path && !s.path.includes(SHELL_VAR)).map((s) => s.path);
    if (named.length) for (const a of shellOpActions({ op: "git", paths: named.map((p) => [p, p]).concat(cdir ? named.map((p) => [cdir + "/" + p, cdir + "/" + p]) : []) }, mode, ctx)) out.push(a);
    if (root.roots && root.roots.length) {
      const abs = [];
      for (const s of inc) {
        if (s.unknown || s.top || s.path.includes(SHELL_VAR) || /[*?[]/.test(s.path) || s.path.startsWith("~")) continue;
        for (const x of gitTexts(s.path)) for (const g of root.roots) abs.push(gitJoin(g, gitSpecText(x), ctx.win));
      }
      if (abs.length) out.push(...shellOpActions({ op: "git", paths: [...new Set(abs)].map((p) => [p, p]) }, mode, ctx));
    }
    const onlyExcludes = specs.length > 0 && !inc.length;
    const incs = o.sub === "clean" && !specs.length ? [gitPathspecMagic(".")] : inc;
    const covering = incs.filter((s) => gitCovers(s, root, ctx, mode));
    if (onlyExcludes || (covering.length && !redo)) cover = true;
  }
  if (cover) out.push(shellDown("specs"));
  return out;
}
// A simple command that writes a file the approval guard stands on → its guard-down actions ([] = none): .specs/roadmap.json (
// where the approval guard lives) and a feature's .state.json and a harness-observed log — a redirection to it (> >>
// >| &> 2> *>), a writer naming it (tee, Set-Content, Out-File, Add-Content, rm / Remove-Item, mv / Move-Item / ren, truncate, dd
// of=…), sed / perl -i on it, cp / Copy-Item / ln / install onto it (the last path, a -Destination / -t value, or a folder receiving
// a file of that name), deleting or moving .specs/ away (roadmap.json with it), and git's in-place writers (gitWriteTargets). Reading
// it (cat, jq, git show, cp FROM it) is no write. The paths are read as the file system reads them (approvalPathText).
// read ONCE for both guards (shellSegOps → shellOpActions here; shellOpPaths for the edit guard's code files) — and
// beyond the exact paths: a target that is a glob, a brace expansion or a variable (`.specs/road*.json`, `.spec?/…`, `{.specs,x}/…`,
// `D=.specs; cp t $D/roadmap.json`), a remover / mover on a folder or glob under .specs/ (`rm -rf .specs/<feature>`, `rm -rf .specs/*`,
// `find .specs … -delete`, `git clean … .specs`), the extractors and copiers into .specs/ (rsync, tar -C, unzip -d, robocopy, xcopy, cp
// -r), the editors and downloaders (ed, ex, vim, awk -i inplace, curl -o, wget -O, sponge…), a link to .specs/ (ln -s, mklink, New-Item
// -ItemType Junction…), PowerShell's file cmdlets by their parameters and the [IO.File] methods, a target fed by a pipe (`gci .specs
// -Filter roadmap.json | Remove-Item`, `find … | xargs rm`), and — fail closed — a program the guard doesn't know run on .specs/,
// roadmap.json or a .state.json (`unreadable`, why "specs-arg": ask). ctx: { vars (assigned earlier in the command), cwd (an earlier cd) }.
function specsWriteActions(words, raw, ctx, mode, nextSeg) {
  const m = mode === "ps" || mode === "cmd" ? mode : "bash";
  const out = new Map(); // (each action once, as it comes — never spread into a call: a command can hold more than a call takes)
  for (const o of shellSegOps(words, raw || words, m, nextSeg)) for (const a of shellOpActions(o, m, ctx)) out.set(JSON.stringify(a), a);
  return [...out.values()];
}

// --- the shell's file operations ---------------------------------------------------------------------------
const SHELL_VAR = "\u0001"; // in a path: a variable left unresolved ($X, ${X}, $env:X, %X%) — it may hold anything but is never read as .specs
const SHELL_ANY = "\u0002"; // in a path: any chain of folders, dot folders included (find descends into .specs/, a recursive listing)
const GUARDED_NAMES = ["roadmap.json", ".state.json", "observed.jsonl"];
// dev-guardian's settings (guardian.js — guarded only while a check runs the gate: guardianGuardFilter)
const isGuardianSetting = (h) => !!h && /^guardian-/.test(String(h.setting || ""));
const RE_SHELL_WILD = /[*?[\u0001\u0002]/;
// What tracking may build, and what it may make the readers read again (1.41.1; review 1 S1-F3, review 2 R2H-F2 / F4). ctx (a reading's —
// approvalGuardDecision's, shellWriteTargets'): ctx.tooLong — the approval guard's `too-long`, the first bound passed — is "value": a
// text tracking BUILDS past APPROVAL_COMMAND_MAX, the read limit (a variable's value, a word with its variables put in, the cd folder,
// a `-c` script with its positional parameters: `A=$A$A` doubles — 21 doublings of 8 characters are 16 M) — that reference reads as
// SHELL_VAR (a value stops growing there; the other variables keep being read: `D=tests` after it, as the edit guard needs), or
// "total": the text the PATHS are read with past APPROVAL_TRACK_WORK (each value put in a path word, each cd folder put before a
// relative one — what the path readers read again) — every variable reads as SHELL_VAR from then on (ctx.workOut). An assignment costs
// the work of copying its value only: `FLAGS="$FLAGS --x"` ×500 builds 12 K and reads nothing (review 2: counting every re-read
// against the read limit refused monorepo commands of 3–4 K). APPROVAL_TRACK_WORK, measured (claude-code-integration.md → Human
// approval guard): ~0.3 µs a character through the path readers on Windows 11 — 2 M is ≤ 1 s at the bound, under the hook's deadline.
const APPROVAL_TRACK_WORK = 2 * 1024 * 1024;
// (1.51, review 1 R1-PRE-09) the second reading's own bound (its ctx.workMax — the state copies it makes at each child, the paths it reads
// again): past it the command is too long, refused, and that reading stops. It runs in every project's every round where the first
// refused nothing — 12 projects, up to 3 rounds each: measured (claude-code-integration.md → Human approval guard), a few ms a reading
const APPROVAL_CHILD_WORK = 256 * 1024, APPROVAL_CHILD_SEG = 64; // (a segment the second reading reads, charged as 64 characters read)
// A word with the variables the same command assigned put in (`D=.specs; … $D/roadmap.json`), any other one marked SHELL_VAR. inPath:
// a path word (the work budget too). unseen (FX2, git's pathspec and root readings): a variable whose value the reading could not
// read (ctx.unseen — shellTrack) is put in followed by SHELL_VAR — uncertain, it covers.
const RE_SHELL_VAR_REF = /\$\{(?:env:)?([A-Za-z_]\w*)\}|\$\{[^{}]*\}|\$(?:env:)?([A-Za-z_]\w*)|\$[0-9@*#?$!]|%([A-Za-z_]\w*)%/gi;
function shellVarText(w, vars, ctx, inPath, unseen) {
  const s = String(w);
  let size = s.length;
  return s.replace(RE_SHELL_VAR_REF, (m, a, b, c) => {
    const k = String(a || b || c || "").toLowerCase();
    if (!(k && vars && own(vars, k)) || (ctx && ctx.workOut)) return SHELL_VAR;
    const v = vars[k];
    size += v.length - m.length;
    if (!shellBuilt(ctx, size) || (inPath && !shellWork(ctx, v.length))) return SHELL_VAR;
    return unseen && ctx && ctx.unseen && ctx.unseen.has(k) ? v + SHELL_VAR : v;
  });
}
// The variable names a text refers to (lowercased; shellVarText's references — one pass).
const shellVarNames = (s) => [...String(s).matchAll(RE_SHELL_VAR_REF)].map((m) => String(m[1] || m[2] || m[3] || "").toLowerCase()).filter(Boolean);
// ctx's bounds: a text of `size` characters built → may it be? n more characters for the path readers → may they be? (no ctx: no
// bound — a reading without tracking builds nothing)
function shellBuilt(ctx, size) {
  if (!ctx || size <= APPROVAL_COMMAND_MAX) return true;
  if (!ctx.tooLong) ctx.tooLong = "value";
  return false;
}
function shellWork(ctx, n) {
  if (!ctx) return true;
  ctx.work = (ctx.work || 0) + n; // (it only grows: once past the bound, every later call is past it too)
  if (ctx.work <= (ctx.workMax || APPROVAL_TRACK_WORK)) return true;
  ctx.workOut = true;
  if (!ctx.tooLong) ctx.tooLong = "total";
  return false;
}
// Bash's brace expansion of a word (`{.specs,x}/roadmap.json`, `roadmap.json{,}`, `appro{v,}e`) → its words (at most `cap`); a group
// without a comma — or after a `$` — stays as it is. (FX1, review 1 R1G-4) Past the bound the rest is NEVER dropped in silence: the list
// says so (`.over`) and each reader reads the word as uncertain — git's pathspecs as covering, a shell path also with every group as any
// text (braceAny), a CLI subcommand as a guarded one, the edit guard's target also with every group as a glob (FX2, R2G-9). One budget for the whole expansion: the search stops at the bound (it built every
// group's alternatives first — 2^n calls: 22 groups took 5 s).
// (1.51) seq: the approval guard's readings — Bash's sequence expressions too (`{a..c}`, `{1..3}`, `{z..a..2}`): their words ADDED to
// the ones above (a second pass, the same budget), which keep each sequence as written; the edit guard's reading and quality.js pass none
const RE_BRACE_SEQ = /^(?:(-?\d{1,9})\.\.(-?\d{1,9})|([A-Za-z])\.\.([A-Za-z]))(?:\.\.(-?\d{1,9}))?$/;
const RE_BRACE_SEQ_IN = /\{(?:-?\d{1,9}\.\.-?\d{1,9}|[A-Za-z]\.\.[A-Za-z])(?:\.\.-?\d{1,9})?\}/;
function braceExpand(s, cap = 32, seq = false) {
  const out = [];
  const budget = { left: cap, over: false };
  braceInto(String(s), out, budget);
  if (seq && RE_BRACE_SEQ_IN.test(String(s))) braceInto(String(s), out, budget, true);
  if (budget.over) out.over = true;
  return out;
}
// A sequence's words — integers (zero-padded as Bash pads them) or the characters between two letters — at most n + 1 (past the
// budget braceInto marks the list over), or null where the group is none
function braceSeq(body, n) {
  const m = RE_BRACE_SEQ.exec(body);
  if (!m) return null;
  const num = m[1] !== undefined, a = num ? Number(m[1]) : m[3].charCodeAt(0), z = num ? Number(m[2]) : m[4].charCodeAt(0);
  const step = (Math.abs(Number(m[5])) || 1) * (a <= z ? 1 : -1), pad = num && /^-?0\d/.test(m[1] + " " + m[2]) ? Math.max(m[1].length, m[2].length) : 0;
  const out = [];
  for (let v = a; (step > 0 ? v <= z : v >= z) && out.length <= n; v += step) out.push(num ? String(v).padStart(pad, "0") : String.fromCharCode(v));
  return out;
}
function braceInto(s, out, b, seq) {
  braceExpand.reads++; // (the calls, a count: mcp/tests/10-guards-hooks-cost.js — linear in the groups)
  let depth = 0, open = -1;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "{" && s[i - 1] !== "$") { if (depth++ === 0) open = i; }
    else if (c === "}" && depth && --depth === 0) {
      const body = s.slice(open + 1, i);
      let parts = [];
      for (let j = 0, d = 0, from = 0; j <= body.length; j++) {
        if (j === body.length || (body[j] === "," && d === 0)) { parts.push(body.slice(from, j)); from = j + 1; }
        else if (body[j] === "{") d++;
        else if (body[j] === "}" && d) d--;
      }
      if (parts.length < 2 && !(seq && (parts = braceSeq(body, b.left)))) continue;
      for (const part of parts) { if (b.over) return; braceInto(s.slice(0, open) + part + s.slice(i + 1), out, b, seq); }
      return;
    }
  }
  if (b.left <= 0) { b.over = true; return; }
  b.left--;
  out.push(s);
}
// A word with each brace group (one braceExpand would expand) as any text — three SHELL_ANY segments (a group may hold separators:
// `{…,.specs/roadmap.json}`; three reach the deepest guarded name, an observed log): the superset of its alternatives past the bound.
countReads(braceExpand);
function braceAny(s, any = SHELL_ANY + "/" + SHELL_ANY + "/" + SHELL_ANY, seq = false) {
  let out = "", depth = 0, open = -1, from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "{" && s[i - 1] !== "$") { if (depth++ === 0) open = i; }
    else if (c === "}" && depth && --depth === 0) {
      let comma = false;
      for (let j = open + 1, d = 0; j < i && !comma; j++) { if (s[j] === "{") d++; else if (s[j] === "}" && d) d--; else if (s[j] === "," && d === 0) comma = true; }
      const sq = !comma && seq && RE_BRACE_SEQ.exec(s.slice(open + 1, i)); // (a sequence's words hold no separator — but a letter range over `\`: one name)
      if (comma || sq) { out += s.slice(from, open) + (sq && !(sq[3] && (sq[3] < "\\") !== (sq[4] < "\\")) ? "*" : any); from = i + 1; }
    }
  }
  return out + s.slice(from);
}
// One path segment read as a glob → (name) => may it be that name? (case folded — a superset where the file system keeps case), or
// null (globMayName: never a RegExp built from the glob). Bash (dotglob off): a leading * ? [ never matches a dot; PowerShell /
// cmd.exe wildcards do. SHELL_VAR / SHELL_ANY match anything.
const SHELL_GLOB = { star: /^[\s\S]$/, any: /^[\s\S]$/, wild: SHELL_VAR + SHELL_ANY };
const SHELL_GLOB_BASH_LEAD = { ...SHELL_GLOB, noDot: true };
const shellGlob = (seg, mode) => globMayName(seg, mode === "bash" && /^[*?[]/.test(seg) ? SHELL_GLOB_BASH_LEAD : SHELL_GLOB);
// May the segment be a name? → (name, varOk) => boolean: a plain one equals it (case folded); a glob may match it (read ONCE, on the
// first name a glob is asked — shellPathFacts asks a segment up to ten names: S1-F1); a variable never stands for .specs (varOk false).
// (1.50, review 3: R3-GUARD-06) a glob segment's answers by name, kept (SEG_MAY: SEG_MAY_MAX segments of up to SEG_MAY_LEN characters,
// then emptied): a list re-read whole asks the same filter (`*.tmp`) the same names once per folder — the matcher's runs were most of
// the reading's time.
const SEG_MAY = new Map(), SEG_MAY_MAX = 4096, SEG_MAY_LEN = 256;
function shellSegReader(seg, mode) {
  const wild = RE_SHELL_WILD.test(seg);
  const plain = wild ? null : seg.toLowerCase(), hasVar = wild && seg.includes(SHELL_VAR);
  let may, memo = null; // the glob's matcher once read (null: a set no RegExp reads); its answers so far
  if (wild && seg.length <= SEG_MAY_LEN) {
    const k = mode + "\u0000" + seg;
    memo = SEG_MAY.get(k);
    if (!memo) { if (SEG_MAY.size >= SEG_MAY_MAX) SEG_MAY.clear(); SEG_MAY.set(k, (memo = new Map())); }
  }
  return (name, varOk) => {
    if (!wild) return plain === name;
    if (!varOk && hasVar) return false;
    const known = memo ? memo.get(name) : undefined;
    if (known !== undefined) return known;
    if (may === undefined) may = shellGlob(seg, mode);
    // (1.51) cmd.exe's wildcards are Windows' own file search: an 8.3 alias of the name matches too (`got` stays a boolean: SEG_MAY keeps it)
    const got = !!may && (may(name) || (mode === "cmd" && shortAliasesOf(name).some(may)));
    if (memo) memo.set(name, got);
    return got;
  };
}
// A path (its variables already put in) → what it may name: { text, wild, specs (the first segment that is or may be .specs, else -1),
// dir (it is — or may be — .specs itself), guarded (approvalGuardedFile: an exact path — dev-spec's own), guardianFile (dev-guardian's
// launcher or baseline, exactly), may (it may be roadmap.json, a .state.json or an observed log there), name (its last segment may be
// one of those names, wherever it lies), guardianSelf / guardianHit (.guardian/ itself / or its baseline, a glob too), folder (it may be
// a folder: no extension), execution (inside an .execution/ folder), lock (a lock file) }.
// dev-guardian's files are a fact of their OWN, never `guarded` (review 9): its actions count only while a check runs the gate
// (guardianGuardFilter drops them), so every reading takes them as an action ADDED to what the path is without them — `git restore
// .specs/guardian.cjs` stays a feature folder's restore (approvalGuardedDir) as in 1.29, the launcher's guard-down beside it.
// (1.51) A path's facts kept by shell and text (SHELL_FACTS: the first SHELL_FACTS_MAX texts of up to SEG_MAY_LEN characters, never
// emptied — past the bound a new text is made each time and the kept ones are still served: an emptied memo re-read in the same order
// made every text again, review 1 R1-REST-01; never changed by a reader). shellPathFactsOf is pure in its two parameters (and the
// process's platform): a new input joins the key. The approval hook reads one command once per candidate project and round — 12
// projects read its paths 12 to 36 times.
const SHELL_FACTS = new Map(), SHELL_FACTS_MAX = 65536;
function shellPathFacts(t0, mode) {
  shellPathFacts.reads++;
  const k = t0.length <= SEG_MAY_LEN ? mode + "\u0000" + t0 : null, kept = k && SHELL_FACTS.get(k);
  if (kept) return kept;
  const f = shellPathFactsOf(t0, mode);
  if (k && SHELL_FACTS.size < SHELL_FACTS_MAX) SHELL_FACTS.set(k, f);
  return f;
}
function shellPathFactsOf(t0, mode) {
  shellPathFactsOf.reads++;
  const t = approvalPathText(t0);
  const segs = t.split("/").filter(Boolean);
  const n = segs.length;
  const wild = RE_SHELL_WILD.test(t);
  const readers = [];
  const segCould = (i, name, varOk) => (readers[i] || (readers[i] = shellSegReader(segs[i], mode)))(name, varOk);
  let specs = -1;
  for (let i = 0; i < n && specs < 0; i++) if (segCould(i, ".specs", false)) specs = i;
  const last = n ? segs[n - 1] : "";
  const could = (name) => n > 0 && segCould(n - 1, name, true);
  // (1.51) segment i may be that folder — not only the first segment that may be .specs (a wildcard folder may come before it)
  const at = (i, dir) => i >= 0 && segCould(i, dir, false);
  const found = wild ? null : approvalGuardedFile(t);
  // (1.30.1) a glob that may be dev-guardian's launcher — `.specs/guard*.cjs`, `.specs/*.cjs`, `.s*/guardian.cjs`: Bash expands it to the
  // file when it exists (its baseline's glob is guardianHit below, since review 9)
  const launcherGlob = wild && specs >= 0 && at(n - 2, ".specs") && could("guardian.cjs") ? { setting: "guardian-launcher" } : null;
  const guardianFile = isGuardianSetting(found) ? found : launcherGlob;
  const guarded = isGuardianSetting(found) ? null : found;
  // (1.51: an ANY before the last segment stands for `.specs/<feature>/.execution` too — a chain of folders counted as one segment)
  const may = !!guarded || (wild && specs >= 0 && ((at(n - 2, ".specs") && could("roadmap.json")) || (specs < n - 1 && could(".state.json")) ||
    ((specs < n - 2 || segs[n - 2] === SHELL_ANY) && segCould(n - 2, ".execution", true) && could("observed.jsonl")))) ||
    // a guarded name in a folder an unknown variable names (`$DIR/roadmap.json`, `$F/.state.json`): it may be there — fail closed
    (n >= 2 && !RE_SHELL_WILD.test(last) && segs.slice(0, -1).some((s) => s.includes(SHELL_VAR)) && GUARDED_NAMES.includes(last.toLowerCase()));
  const tail = wild ? last.replace(/^[\s\S]*[*?\]\u0001\u0002]/, "") : last;
  // dev-guardian's baseline folder (1.30, review 9): the first segment that is — or may be — .guardian; guardianSelf, the path IS it;
  // guardianHit, the path is it or may be its baseline.json (an entry directly in it, a glob too: `.guardian/*`) — what replacing,
  // removing or filling the folder reaches (`rm -rf .guardian`, `cp -r evil/. .guardian/`, `git checkout -- .guardian`)
  let gi = -1;
  for (let i = 0; i < n && gi < 0; i++) if (segCould(i, ".guardian", false)) gi = i;
  const guardianSelf = gi >= 0 && at(n - 1, ".guardian");
  const guardianHit = guardianSelf || (gi >= 0 && at(n - 2, ".guardian") && could("baseline.json"));
  return { text: t, wild, specs, dir: specs >= 0 && at(n - 1, ".specs"), guarded, guardianFile, may, name: GUARDED_NAMES.some(could), guardianSelf, guardianHit,
    folder: wild ? !/\.[A-Za-z0-9]{1,10}$/.test(tail) : !/^[^.][\s\S]*\.[A-Za-z0-9]{1,10}$/.test(last),
    execution: specs >= 0 && segs.slice(specs + 1).some((s) => s.toLowerCase() === ".execution"), lock: !wild && /\.lock$/i.test(last) };
}
countReads(shellPathFacts);
countReads(shellPathFactsOf);
// A path word → its readings: each brace expansion (Bash), as written and — after a `cd` earlier in the same command — under that folder;
// on win32 (ctx.win) each also as Windows reads it (shellWinReading: an 8.3 alias, a trailing dot / space).
function shellPathReadings(w, mode, ctx, removed) {
  const t = shellVarText(w, ctx && ctx.vars, ctx, true);
  const out = [];
  const alts = mode === "bash" ? braceExpand(t, 32, true) : [t];
  // (1.50) read by their text alone, beside the rest: past Bash's bound, each group as one segment (a name at a fixed depth behind it); the
  // elements of a list a PowerShell variable holds; what a loop's variable may hold (ctx.loops), where it is removed
  const added = alts.over ? [braceAny(t, SHELL_ANY, true)] : mode === "ps" && t !== w && t.includes(",") ? t.split(",").map((x) => x.trim()).filter(Boolean) : [];
  const held = removed && ctx && ctx.loops ? shellLoopText(w, ctx, mode) : null;
  if (held !== null) added.push(...(mode === "bash" ? braceExpand(held, 32, true) : [held]));
  const disk = ctx && ctx.disk, all = alts.over ? alts.concat(braceAny(t, undefined, true)) : alts;
  for (const [i, a] of all.concat(added).entries()) {
    if (ctx && i === all.length) ctx.disk = null;
    const texts = [a];
    // (the cd folder put before it counts toward the command's read: `cd <60 K>; cp a b; cp a b; …` read it again for every path)
    if (ctx && ctx.cwd && !/^(?:[\\/~]|[A-Za-z]:|\u0001)/.test(a) && shellWork(ctx, ctx.cwd.length + 1)) texts.push(ctx.cwd + "/" + a);
    for (const x of texts) {
      out.push(shellPathFacts(x, mode));
      const wr = shellWinReading(x, ctx);
      if (wr !== null) out.push(shellPathFacts(wr, mode));
    }
  }
  if (ctx) ctx.disk = disk;
  return out;
}
// (1.50) A word with the loop variables it names put in (shellTrack's loop), or null where it names none — a loop of its shell (mode):
// Bash's `d` is not PowerShell's `$d` (review 1, R1-GUARD-11).
function shellLoopText(w0, ctx, mode) {
  let size = w0.length, held = false;
  // (1.51) cmd.exe's for variable: %x (%%x in a batch file, %~nx with its modifiers)
  const w = mode !== "cmd" ? w0 : w0.replace(/%%?(?:~[a-z]*)?([a-z])(?![\w%])/gi, (m, a) => { const v = ctx.loops["cmd:%" + a.toLowerCase()]; if (v === undefined || !shellWork(ctx, v.length)) return m; held = true; return v; });
  const t = w.replace(RE_SHELL_VAR_REF, (m, a, b, c) => {
    const n = String(a || b || c || "").toLowerCase(), k = mode + (own(ctx.loops, mode + ":" + n) ? ":" : ":=") + n; // (1.51: a loop's, else a list's)
    if (!own(ctx.loops, k) || !n) return m;
    const v = ctx.loops[k];
    size += v.length;
    if (!shellBuilt(ctx, size) || !shellWork(ctx, v.length)) return m;
    held = true;
    return v;
  });
  return held ? shellVarText(t, ctx.vars, ctx, true) : null;
}
// A shell path as Windows reads it, when that differs from its text (ctx.win — the approval guard's on win32; null otherwise): Win32's
// trailing dots / spaces dropped (winPathTrim — cmd.exe and PowerShell write `.specs\roadmap.json.` as roadmap.json), and each 8.3 alias
// of a guarded name (`SPECS~1`, `GUARDI~1/BASELI~1.JSO`) read as its long name — through the file system when the path is local
// (longPath: the real path of its deepest existing folder, ≤ SHORT_DISK_UP levels — an alias the volume made is expanded, a real folder
// that merely looks like one stays itself), at most SHORT_DISK_PATHS paths a call (ctx.disk; as many again for the readings 1.48 added:
// ctx.moreDisk); else, or past that, by the 8.3 rule (fail closed: a missing SPECS~1 is read as .specs). Never a disk call on a network path, nor on one an unknown variable / glob leads.
const SHORT_DISK_PATHS = 32;
const SHORT_DISK_UP = 8;
function shellWinReading(x, ctx) {
  if (!ctx || !ctx.win) return null;
  const t = winPathTrim(x);
  if (!mayShortName(t)) return t !== x ? t : null;
  const abs = /^(?:[\\/]|[A-Za-z]:)/.test(t);
  const base = abs ? "" : sessionUsable(ctx.base) && !isNetworkPath(ctx.base) ? path.resolve(guardTargetPath(ctx.base)) : null;
  if (base !== null && !/^[\u0001\u0002*?[]/.test(t) && !isNetworkPath(t) && ctx.disk && ctx.disk.left > 0) {
    ctx.disk.left--;
    let long = null;
    // (Windows' separators either way — the same reading wherever it runs: on win32 `/` and `\` are one, elsewhere only `/` would split)
    const wt = guardTargetPath(t).replace(/\\/g, "/");
    try { long = longPath(abs ? path.resolve(wt) : path.resolve(base, wt), true, SHORT_DISK_UP); } catch { long = null; }
    if (long) return long;
  }
  const s = shortNamesRead(t);
  return s !== x ? s : null;
}
// The operands of a POSIX-style command from words[from] → { pos: [indices], val: {option: {i} | {text}}, flags: [words] }: `--` ends the
// options, `--x=v` carries its value, an option in `takes` takes the next word; `slash` (cmd.exe, robocopy, xcopy): `/x` is an option —
// `//x` too, Git Bash's spelling of it (MSYS turns a leading // into /, as restScript reads `cmd //c`; fix round 2, R2-GUARD-02: `//H`
// read as an operand shifted mklink's link and target); a RegExp (1.48): the words it matches are the options.
function shellOperands(words, from, takes, slash) {
  const pos = [], val = Object.create(null), flags = [];
  for (let i = from, dd = false; i < words.length; i++) {
    const w = words[i];
    const opt = !dd && w.length > 1 && (w[0] === "-" || (slash && (slash === true ? /^\/\/?(?:[A-Za-z?]{1,3}|[A-Z]{2,})(?::\S*)?$/ : slash).test(w)));
    if (!opt) { pos.push(i); continue; }
    if (w === "--") { dd = true; continue; }
    const eq = /^(--?[A-Za-z][\w-]*)=([\s\S]*)$/.exec(w);
    if (eq) { val[eq[1]] = { text: eq[2] }; continue; }
    flags.push(w);
    if (takes && takes.has(w) && i + 1 < words.length) val[w] = { i: ++i };
  }
  return { pos, val, flags };
}
const shellTakes = (list) => new Set(list.split(" "));
const SHELL_TAKES = {
  cp: shellTakes("-t --target-directory -S --suffix"), mv: shellTakes("-t --target-directory -S --suffix"), ln: shellTakes("-t --target-directory -S --suffix"),
  install: shellTakes("-t --target-directory -S --suffix -m --mode -o --owner -g --group"), scp: shellTakes("-P -i -o -F -c -l -S -J"),
  rsync: shellTakes("-e --rsh --rsync-path --exclude --include --filter -f --exclude-from --include-from --files-from --log-file --partial-dir --temp-dir -T --backup-dir --suffix --chmod --chown --link-dest --compare-dest --copy-dest -B --block-size --max-size --min-size --timeout --port --password-file --out-format --iconv --bwlimit --info --debug -M --remote-option"),
  truncate: shellTakes("-s --size -r --reference"), shred: shellTakes("-n --iterations -s --size --random-source"),
  sed: shellTakes("-e -f --expression --file -l --line-length"), perl: shellTakes("-e -E -I -M -m"), ruby: shellTakes("-e -r -I -C -E"),
  awk: shellTakes("-f -v -F -i -e -l -E --include --source --load --file --assign --field-separator"),
  editor: shellTakes("-c --cmd -S -u -U -i -T -w -W -t -q"), unzip: shellTakes("-d -P -I -O"), zip: shellTakes("-b -n -t -tt -x -i -O --out"),
  patch: shellTakes("-p -i --input -o --output -d --directory -r --reject-file -B --prefix -D --ifdef -F --fuzz -V -z --suffix -Y --basename-prefix"),
  uniq: shellTakes("-f -s -w --skip-fields --skip-chars --check-chars"), mount: shellTakes("-o -t -L -U"),
};
// PowerShell: the aliases of the file cmdlets (in the PowerShell tool, `rm` IS Remove-Item), and the switch parameters among the ones
// they take (any other parameter takes the next word).
const PS_FILE_ALIASES = { rm: "remove-item", del: "remove-item", erase: "remove-item", rd: "remove-item", rmdir: "remove-item", ri: "remove-item",
  cp: "copy-item", copy: "copy-item", cpi: "copy-item", mv: "move-item", move: "move-item", mi: "move-item", ren: "rename-item", rni: "rename-item",
  ni: "new-item", sc: "set-content", ac: "add-content", clc: "clear-content", tee: "tee-object", epcsv: "export-csv" };
const PS_FILE_CMDLETS = new Set(["remove-item", "copy-item", "move-item", "rename-item", "new-item", "set-content", "add-content", "clear-content",
  "out-file", "tee-object", "export-csv", "export-clixml", "expand-archive"]);
const PS_SWITCHES = new Set(["recurse", "force", "confirm", "whatif", "passthru", "nonewline", "append", "noclobber", "container", "asbytestream",
  "verbose", "debug", "usetransaction", "wait", "r", "fo"]);
const RE_PS_SHORT_SWITCH = /^(?:re|cf|wi|vb|db)$/; // (1.50) their other short names: read as switches by the added reading alone
// A PowerShell command's parameters from words[from] → { named: {name: {i} | {text} | {sw} | {missing}}, pos: [indices] }. `-Name:value`
// carries its value; a parameter whose value is a ( … ) expression ends the lexer's simple command (missing).
function psParams(words, from, short) {
  const named = Object.create(null), pos = [];
  for (let i = from; i < words.length; i++) {
    const m = /^-([A-Za-z][\w-]*)(?::([\s\S]*))?$/.exec(words[i]);
    if (!m) { pos.push(i); continue; }
    const n = m[1].toLowerCase();
    const isSwitch = PS_SWITCHES.has(n) || (short && RE_PS_SHORT_SWITCH.test(n)) || (n.length >= 3 && [...PS_SWITCHES].some((s) => s.startsWith(n)));
    if (m[2]) named[n] = { text: m[2] };
    else if (isSwitch && m[2] === undefined) named[n] = { sw: true };
    else if (i + 1 < words.length && /^-[A-Za-z]/.test(words[i + 1])) named[n] = { sw: true }; // followed by another parameter
    else named[n] = i + 1 < words.length ? { i: ++i } : { missing: true };
  }
  return { named, pos };
}
// (1.50) A list may have blanks around its commas and go on in the next lines (`dist, src,⏎ .specs`): those words as one argument (a word
// that ends in a comma, or starts with one, and its neighbour) → { words, raw }, or null where there is no such list. One pass over the
// lines it goes on in, for the first of them alone (listTail).
function psLists(words, raw, k) {
  const out = { words: [], raw: [] };
  let last = "", joined = false;
  const take = (w, r) => {
    const i = out.words.length - 1;
    if (i > k && (last.endsWith(",") || w.startsWith(","))) { out.words[i] += w; out.raw[i] += r; joined = true; } else { out.words.push(w); out.raw.push(r); }
    last = w;
  };
  for (let sg = words, rw = raw || words; sg; sg = words.listTail ? null : sg.listNext, rw = sg && (sg.raw || sg)) sg.forEach((w, i) => take(w, rw[i]));
  return joined ? out : null;
}
// cmd.exe's own commands that take files: a comma or an equals sign separates their words. (PowerShell hands git each element of a list.)
const CMD_LISTS = /^(?:del|erase|rd|rmdir|copy|move|ren|rename|mklink)$/;
const RE_NET_FILE = /^\[(?:system\.)?io\.(file|directory)\]::(\w+)$/i;
// find's options that take the next word (its producer side: `find .specs -maxdepth 1 -name roadmap.json`), Get-ChildItem's too.
const RE_FIND_VALUE = /^-(?:maxdepth|mindepth|type|newer|anewer|cnewer|size|[acm]time|[acm]min|user|group|uid|gid|perm|regextype|printf|fstype|links|inum|samefile|depth|exclude|attributes|d)$/i;
const RE_NAME_FILTER = /^-(?:i?name|i?path|i?wholename|i?regex|filter|include|fi|inc)$/i;
// The paths a command lists (the producer of a pipe — `find .specs -name roadmap.json`, `gci .specs -Filter roadmap.json`, `echo …`):
// each named folder, with a name filter below it (directly and deeper — SHELL_ANY). (1.50) PowerShell's listing: a list of names, each
// one beside the list as written — out.produced, read by the text alone (review 2, R2-REST-01: read with the list as written, its
// 8.3-looking names spent the short-name reads a later path through a link needed) — past PRODUCED_PAIRS folder × name pairs, or past
// PRODUCED_ALL in the command (review 2, R2-GUARD-02: a statement's bound alone, 64 K of them took 6 s), any name (`*`).
const PRODUCED_PAIRS = 200, PRODUCED_ALL = 2000;
function shellProducedPaths(seg, alt) {
  const words = seg, raw = seg.raw || seg;
  const k = programAt(words, raw);
  if (k < 0) return [];
  // (review 2, R2-PRE-04) the program by its name, as the other readings take it (approvalProgram: a folder, `.exe`, a module dropped)
  const prog = approvalProgram(words[k]);
  // (review 2, R2-PRE-02) addf: the names 1.51 ADDED to find's (a leading dot, any name), read apart on a budget of their own
  const paths = [], filters = [], addf = [], names = [], listing = /^(?:get-childitem|gci|ls|dir)$/.test(prog), list = (w) => (listing && w.includes(",") ? w.split(",").map((x) => x.trim()).filter(Boolean) : []);
  const listedSelf = []; // (1.50) what follows -d: a depth, or (ls -d) the folder itself
  // (1.51) PowerShell's own -Filter is Windows' file search (fsFilters: read again as cmd.exe reads a wildcard, an 8.3 alias too). A
  // listing's -Path stays a name filter, as in 1.49 (review 1, R1-PS-01: read as the folder where a -Filter word stood anywhere in the
  // segment — another parameter's value too — it let a recursive removal of a feature's folder through)
  const fsFilters = [];
  const pathDirs = []; // (review 3, R3-PS-03) a listing's -Path values: its folders for a writer in place (out.pathAll), beside the filter reading
  let pathLast = -1, pathN = 0; // (the index of its list's last word so far; how many -Path filters)
  // (review 1, R1-PRE-03) find's path tests with a wildcard, not negated (fneg: each open group's, fnot: a ! / -not before the test):
  // [test, pattern] — read as find matches them too (below), ADDED to 1.50's reading of the test as a name filter; any other test as before
  const find = prog === "find", fnm = [], fneg = [false];
  let fnot = false, fexpr = false, fstarts = 0, alts = false;
  for (let i = k + 1; i < words.length; i++) {
    const w = words[i];
    // (review 2, R2-PRE-01) find's starts are the words before its expression (the options GNU and BSD take before them — -H -L -P, -D
    // and its value, -O, -E -X -d -s -x — end none); with none, `.` is one (GNU, busybox) beside any word an unread option's value put
    // among the folders — the second reading's (alt: below), as -D's value and -d / -depth with none are
    if (find && !fexpr && /^[-(!)]/.test(w)) { if (w === "-D") { alts = true; if (alt) { i++; continue; } } else if (!/^-(?:[HLPEXdsx]|O\d*)$/.test(w)) fexpr = true; }
    if (find && /^(?:!|-not|\(|\))$/.test(w)) { if (w === "(") fneg.push(fneg[fneg.length - 1] !== fnot); else if (w === ")" && fneg.length > 1) fneg.pop(); fnot = /^(?:!|-not)$/.test(w); continue; }
    const neg = fneg[fneg.length - 1] !== fnot;
    fnot = false;
    if (find && !neg && /^-i?(?:path|wholename)$/i.test(w) && RE_SHELL_WILD.test(words[i + 1] || "")) { fnm.push([w, words[++i]]); filters.push(words[i]); continue; }
    if (RE_NAME_FILTER.test(w) && i + 1 < words.length) {
      if (/^-fi(?:lter)?$/i.test(w)) fsFilters.push(words[i + 1]);
      if (listing && /^-path$/i.test(w)) { pathN++; pathDirs.push(words[i + 1]); pathLast = i + 1; }
      filters.push(words[++i]); names.push(...list(words[i]));
      // (1.51) find's name matches a leading dot with a wildcard; its whole-path test or regex with one, any name below
      if (find) { if (/name$/i.test(w)) addf.push(...findDotNames(words[i])); if (!/name$/i.test(w) && (/regex/i.test(w) || RE_SHELL_WILD.test(words[i]))) addf.push("*", ".*"); }
      continue;
    }
    if (/^-(?:path|literalpath|lp)$/i.test(w) && i + 1 < words.length) { paths.push(words[++i]); continue; }
    // (review 2, R2-PRE-01) find's -d and -depth take no value in GNU, BSD (-d) or busybox; FreeBSD's -depth takes one where a number
    // follows (its own test: a digit after a sign): 1.50 read the next word as their value whatever it was — read so (below), then once
    // more with none (alt), the union of the two readings
    if (find && /^-d(?:epth)?$/i.test(w)) {
      alts = true;
      if (alt) { if (/^-depth$/i.test(w) && /^[+-]?\d/.test(words[i + 1] || "")) i++; continue; }
    }
    if (/^[-(!)]/.test(w)) { if (RE_FIND_VALUE.test(w) && ++i < words.length && w === "-d") listedSelf.push(words[i]); continue; }
    paths.push(w);
    if (!fexpr) fstarts++;
    // (review 3, R3-PS-03) a -Path list going on past its first word, however its commas are spaced
    if (pathLast === i - 1 && (String(words[i - 1]).endsWith(",") || w.startsWith(","))) { pathDirs.push(w); pathLast = i; }
  }
  const noStart = find && !fstarts && paths.length > 0;
  if (alt && noStart) paths.push(".");
  if (!paths.length) paths.push(".");
  // (review 2, R2-PRE-02) each folder with each name, directly and deeper (1.50's), read as crossActions reads a product: out.cross; the
  // names find's tests add, out.crossMore
  const out = filters.length ? [] : paths.slice();
  if (filters.length) out.cross = { dirs: paths, names: filters };
  if (addf.length) out.crossMore = { dirs: paths, names: addf };
  // (review 1, R1-PRE-03) a path test with a wildcard as find matches it, ADDED: the pattern as the path it names, and each name below its
  // leading folder its last name may be (out.under) — never every name below the start. (R1-PRE-04) What find prints reached with no name
  // test met: every name below each start (out.all, allNames — as PowerShell's recursive listing with no filter; findListsAll)
  // (review 2, R2-PRE-02: past FIND_PAIRS, any name below — underAny)
  if (fnm.length) { out.push(...fnm.map(([, p]) => p)); out.under = findPathsUnder(fnm, paths); if (!out.under) out.underAny = true; }
  if (find && findListsAll(words, k + 1)) { out.all = paths.map((p) => p + "/*"); out.allNames = true; out.deep = true; }
  if (find && !alt && (alts || noStart)) out.alt = true; // (review 2, R2-PRE-01: read once more — shellOpActions' piped)
  if (names.length) out.produced = { dirs: paths, names }; // (read as shellOpActions' `produced`: the pairs bound there, the command's too)
  // (review 1, R1-PS-03: unbounded, 450 folders × 450 filters took a shipped refusal to the hook's deadline) past PRODUCED_PAIRS folder ×
  // filter pairs in the statement, any name in each folder (louder)
  const ff = paths.length * fsFilters.length > PRODUCED_PAIRS ? ["*"] : fsFilters;
  if (fsFilters.length) out.fsFiltered = paths.flatMap((p) => ff.flatMap((f) => [p + "/" + f, p + "/" + SHELL_ANY + "/" + f]));
  // (1.51) a listing's filter keeps what a path's last-name wildcard matches (a filter on a folder's `*`): each name in that
  // folder too (out.matched — by the text alone; past PRODUCED_PAIRS folder × name pairs, any name in each folder)
  if (listing) {
    const wd = paths.filter((p) => RE_SHELL_WILD.test(p.slice(dirPart(p).length))).map(dirPart), fn = filters.flatMap((f) => f.split(",")).map((f) => f.trim());
    out.matched = wd.length * fn.length > PRODUCED_PAIRS ? wd.map((d) => d + "*") : wd.flatMap((d) => fn.map((f) => d + f));
  }
  // (1.49) PowerShell's listing, recursive, no filter: below — the first path's names (and the second in it: -Path, -Filter by position) are
  // taken in every folder under it. A folder a variable names is not judged
  if (!filters.length && listing && words.slice(k + 1).some((w) => /^-(?:s|r|dep)/i.test(w))) {
    let n = 0, first = paths[0]; // (`dist, build`: one list, however its commas are spaced)
    while (n + 1 < paths.length && (first.endsWith(",") || paths[n + 1].startsWith(","))) first += paths[++n];
    const second = paths[n + 1];
    // (a first word that ends in a folder — `.`, `src\` — names no file itself, where the second is a wildcard: that name in it alone)
    const inIt = (p) => RE_SHELL_WILD.test(second) && /(?:^|[\\/])\.{0,2}$/.test(p);
    out.below = first.split(",").filter(Boolean).flatMap((p) => (!second ? [p] : inIt(p) ? [p + "/" + second] : [p, p + "/" + second])).filter((p) => !p.includes("$"));
  }
  out.self = listedSelf;
  // (1.50) with no filter at all (no word with a wildcard: by position it is one), recursive or not: everything in each folder it names
  // (a folder a variable names is not judged, as below)
  if (!filters.length && listing && !paths.some((p) => RE_SHELL_WILD.test(p))) out.all = paths.flatMap((p) => p.split(",")).map((p) => p.trim()).filter((p) => p && !p.includes("$")).map((p) => p + "/*");
  // (review 3, R3-PS-03) its -Path folders, for a writer in place alone, as a positional folder's out.all (no other filter; none a wildcard or
  // a variable names): out.pathAll, recursive or not (out.pathDeep)
  const pathList = filters.length > pathN ? [] : pathDirs.flatMap((p) => p.split(",")).map((p) => p.trim()).filter((p) => p && !p.includes("$") && !RE_SHELL_WILD.test(p));
  if (pathList.length) { out.pathAll = pathList.map((p) => p + "/*"); out.pathDeep = words.slice(k + 1).some((w) => /^-(?:s|r|dep)/i.test(w)); }
  // (review 1, R1-PRE-04) Bash's ls / dir with a switch that shows every name (dot names too): every name in each folder, as PowerShell's
  if (out.all && /^(?:ls|dir)$/.test(prog) && words.some((w, j) => j > k && /^(?:-[A-Za-z0-9]*a[A-Za-z0-9]*|--all|--almost-all)$/i.test(w))) out.allNames = true;
  return out;
}
// (review 1, R1-PRE-04) Does find print a name reached with no name test met in its branch (from: its words after the program)? Its
// -print / -print0 / -printf / -ls, or — with no action — the whole expression's implicit print; a negated test, an or and a group read as
// findFileOps reads its delete (a test's value skipped, an -exec's command too)
function findListsAll(words, from) {
  const fr = [{ named: false, all: true }];
  let not = false, acted = false, bare = false;
  for (let i = from; i < words.length; i++) {
    const w = words[i];
    if (/^-i?(?:name|path|wholename|regex|lname)$/.test(w)) { i++; if (!not) fr[fr.length - 1].named = true; not = false; continue; }
    if (w === "!" || w === "-not") { not = true; continue; }
    if (w === "(") fr.push({ named: false, all: true, neg: not });
    else if (w === ")" && fr.length > 1) { const f = fr.pop(); if (f.all && f.named && !f.neg) fr[fr.length - 1].named = true; }
    else if (/^(?:-o|-or|,)$/.test(w)) { const f = fr[fr.length - 1]; f.all = f.all && f.named; f.named = false; }
    else if (/^-(?:print0?|printf|ls)$/.test(w)) { acted = true; if (!fr.some((f) => f.named)) bare = true; if (w === "-printf") i++; }
    else if (/^-(?:delete|f?print0?|fprintf|fls|quit)$/.test(w)) { acted = true; if (/^-f/.test(w)) i += w === "-fprintf" ? 2 : 1; }
    else if (/^-(?:exec|execdir|ok|okdir)$/.test(w)) { acted = true; while (i + 1 < words.length && words[i + 1] !== ";" && words[i + 1] !== "+") i++; i++; }
    else if (/^-(?:maxdepth|mindepth|x?type|newer\w*|[acm]newer|size|[acm]time|[acm]min|used|user|group|uid|gid|perm|regextype|fstype|links|inum|samefile|context)$/.test(w)) i++;
    not = false;
  }
  return bare || (!acted && !(fr[0].all && fr[0].named));
}
// (1.50) The strings a PowerShell pipeline starts with (`'dist', '.specs' | …`, `$paths | …`), each element: [] where a command does;
// an `@( … )` it starts with, every element of it. (Review 3, R3-GUARD-01) the list whole AND the line the pipe takes: a list whose first
// line is a command (`Write-Output dist,⏎'.specs' | …`) still has its last line's strings — the whole list alone read none of them.
const psStrings = (sg) => {
  const g = sg.groupOf && sg.groupOf.length === 1 && sg.groupOf[0] === "@" ? psGroup(sg.groupOf) : null, all = psListWhole(sg);
  const lit = (l) => ((l.quoted || []).includes(0) || /^\$/.test(l[0] || "") ? [...l] : []);
  return lit(all).concat(all !== sg ? lit(sg) : [], g || []).flatMap((w) => w.split(",")).map((w) => w.trim()).filter(Boolean);
};
// (1.50, review 2: R2-GUARD-03) a list over several lines, whole, from any of its lines: the simple command its first line is (listPrev)
// and every line that goes on (listNext) — words, raw and quoted as one; the segment itself where it is no list's line. (A pipe or a
// loop takes the line a list ENDS on: read from there alone, `'.specs',⏎'dist' | Remove-Item` was a removal of dist.)
function psListWhole(sg) {
  let h = sg;
  while (h.listPrev) h = h.listPrev;
  if (h === sg && !sg.listNext) return sg;
  const w = [], r = [], q = [];
  for (let s = h; s; s = s.listNext) {
    const rw = s.raw || s;
    for (const i of s.quoted || []) q.push(w.length + i);
    s.forEach((x, i) => { w.push(x); r.push(rw[i]); });
  }
  w.raw = r; w.quoted = q;
  return w;
}
// (1.50) The list a PowerShell foreach runs over (words: `$x in …`): literal names — quoted strings, variables, an @( … ) / ( … ) of them;
// [] where a command stands there (its output is no list of its words).
const psLoopList = (words) => {
  if (words.openParen && (words.length === 2 || (words.length === 3 && RE_PS_GROUP_HEAD.test(words[2])))) {
    const first = words.list && words.list[words.from];
    return first && ((first.quoted || []).includes(0) || /^\$/.test(first[0] || "")) ? psGroup(words) : [];
  }
  const all = psListWhole(words); // (review 2, R2-GUARD-03: its next lines too)
  return (all.quoted || []).includes(2) || /^\$/.test(all[2] || "") ? all.slice(2) : [];
};
// (1.51) What may stand before a ( … ) list: `@`, a type (`[string[]]`, `[string[]]@`) or nothing.
const RE_PS_GROUP_HEAD = /^(?:\[(?:[^[\]\s]|\[[^[\]\s]*\])*\])*@?$/; // (a type holds one level of brackets: `[string[]]`, `[List[int]]`)
// (1.51) A PowerShell assignment of a list — spaced (`$a = 'x', 'y'`), over several lines, in @( … ) / ( … ), behind a type (`[string[]]$a
// = …`, `$a = [string[]]( … )`), glued to its `=` too: { name, list — its literal elements, as psLoopList reads a loop's } or null.
// (Review 2, R2-PS-05) a value added — `+=`, glued or spaced, a loop's value added in its body too —: add, kept beside what the name held
function psListHeld(words) {
  const m = /^(?:\[(?:[^[\]\s]|\[[^[\]\s]*\])*\])*\$([A-Za-z_][\w:]*)(\+?=|)([\s\S]*)$/.exec(String(words[0] || ""));
  if (!m || (!m[2] && (m[3] || !/^\+?=$/.test(String(words[1] || ""))))) return null;
  const add = (m[2] || words[1]) === "+=";
  if (!m[2]) return { name: m[1], list: psLoopList(words), add };
  const f = words.openParen && words.length === 1 && RE_PS_GROUP_HEAD.test(m[3]) ? words.list[words.from] : null;
  if (f) return { name: m[1], list: (f.quoted || []).includes(0) || /^\$/.test(f[0] || "") ? psGroup(words) : [], add };
  return { name: m[1], list: (words.quoted || []).includes(0) || /^\$/.test(m[3]) ? [m[3]].concat(psListWhole(words).slice(1)) : [], add };
}
// (1.50) The words of the ( … ) a simple command's words end at (open: that command): every line and statement in it, to its closing
// parenthesis — or, past PS_GROUP_WORDS read in the command (all its groups together: a group in a group is read again), [SHELL_ANY]: any.
const PS_GROUP_WORDS = 65536;
function psGroup(open) {
  const segs = open.list, out = [];
  if (!segs) return out;
  if (segs.groupLeft === undefined) segs.groupLeft = PS_GROUP_WORDS;
  for (let j = open.from; j < segs.length && (segs[j].lex !== open.lex || (segs[j].depth > open.depth && !(segs[j].low <= open.depth))); j++) {
    if (segs[j].lex !== open.lex) continue; // a substitution's own commands: not elements of the list
    segs.groupLeft -= segs[j].length + 1;
    if (segs.groupLeft < 0) return [SHELL_ANY];
    out.push(...segs[j]);
  }
  return out;
}
// (1.51) A simple command whose ( … ) argument goes on after its `)` (open.cont): its words with the group in its place — its literal
// elements, a Join-Path's path, any folder for another command's output (any: SHELL_ANY; else none — openParen: the remover's filter
// takes any folder, as psFileOps reads a command's output) — then the words after it.
function psContWords(open, any) {
  const g = open.list[open.from], gk = g && open.cont !== g ? programAt(g, g.raw || g) : -1;
  const mid = gk < 0 ? [] : open.here && RE_HERE_COMMAND.test(g.slice(gk).join(" ")) ? ["$PWD"] : (g.quoted || []).includes(0) || /^\$/.test(g[0] || "") ? [psGroup(open).join("")] : approvalProgram(g[gk]) === "join-path" ? [g.slice(gk + 1).filter((w) => !/^-/.test(w)).join("/")] : any ? [SHELL_ANY] : [];
  const w = open.concat(mid, open.cont);
  w.raw = w.slice(); w.openParen = true;
  return w;
}
// (Review 1, R1-PS-06) cmd.exe's `if [/i] [not] <condition> <command>` — `exist` / `defined` / `errorlevel` / `cmdextversion` and a
// word, or a comparison (`a==b` glued or spaced, or EQU … GEQ): the index of its command's first word, or -1.
function cmdIfCommand(words, i) {
  let j = i + 1;
  if (/^\/i$/i.test(String(words[j] || ""))) j++;
  if (/^not$/i.test(String(words[j] || ""))) j++;
  const w = String(words[j] || ""), n = String(words[j + 1] || ""), eq = w.indexOf("==");
  if (/^(?:exist|defined|errorlevel|cmdextversion)$/i.test(w)) j += 2;
  else if (eq > 0) j += eq + 2 < w.length ? 1 : 2;
  else if (n.startsWith("==")) j += n === "==" ? 3 : 2;
  else if (/^(?:equ|neq|lss|leq|gtr|geq)$/i.test(n)) j += 3;
  else return -1;
  return j < words.length ? j : -1;
}
// (1.51; review 1, R1-PS-02 / 06) A cmd.exe simple command with each `@` (echo off) and each `if` condition before its program taken
// out, in one pass (`@if exist x @rd …` → `rd …`), or null where it has none.
function cmdBare(words) {
  const sp = [];
  let i = 0, changed = false;
  for (; i < words.length; i++) {
    const w = String(words[i]).replace(/^@+/, ""), c = /^if$/i.test(w) ? cmdIfCommand(words, i) : -1;
    if (w !== String(words[i]) || c > 0) changed = true;
    if (c > 0) { i = c - 1; continue; }
    if (!w && words[i] !== "") continue; // (a lone `@` is no word: as an empty one each took a variable's place — vias, a copy each)
    sp.push(w);
    if (w && !w.startsWith("-") && !APPROVAL_WRAPPERS.has(approvalProgram(w))) { i++; break; }
  }
  if (!changed) return null;
  const out = sp.concat(words.slice(i));
  for (const key of ["semi", "semiNext", "semiTail"]) out[key] = words[key];
  out.bareRead = true;
  return out;
}
// (Review 1, R1-PS-06) cmd.exe's `for` behind a for body's `do`, an `@` or an `if` condition (a nested for): its word's index, or -1.
function cmdFor(words) {
  for (let i = 0; i < words.length; i++) {
    const w = String(words[i]).replace(/^@+/, ""), c = /^if$/i.test(w) ? cmdIfCommand(words, i) : -1;
    if (c > 0) { i = c - 1; continue; }
    if (/^for$/i.test(w)) return i;
    if (w && !/^do$/i.test(w)) return -1;
  }
  return -1;
}
// (Review 2, R2-PS-01) cmd.exe's `@`s and `if` conditions as cmd.exe reads them, on the simple command's source (seg.span): delimiters
// a blank, `,`, `;`, `=`; `/i` before `not`; a keyword (exist, defined, errorlevel, cmdextversion) and one word; `a==b` — its right side
// ends at a blank, `,` or `;`, never at `=` —; or a comparison word (EQU … GEQ) between two words; a quote keeps its delimiters, a caret
// outside quotes the next character (a for body's `do`, an `else` before them). The command after them, lexed again (its words, ADDED
// to cmdBare's reading), or null: no `if`, a condition it cannot read, no command. One pass over the source, kept on the segment.
function cmdIfWords(seg) {
  if (!seg.span || seg.bareRead) return null;
  if (seg.ifWords !== undefined) return seg.ifWords;
  const s = seg.src, end = seg.span[1], D = (ch, eq) => ch === " " || ch === "\t" || ch === "," || ch === ";" || (eq && ch === "=") || RE_CMD_UNI_BLANK.test(ch);
  let p = seg.span[0], ifs = 0, bad = false;
  const skip = (eq) => { while (p < end && D(s[p], eq)) p++; };
  const tok = (eq) => { const a = p; for (let q = false; p < end; p++) { if (s[p] === '"') q = !q; else if (!q && s[p] === "^") p++; else if (!q && D(s[p], eq)) break; } p = Math.min(p, end); return s.slice(a, p).toLowerCase(); };
  const kw = (w) => { const ok = s.slice(p, p + w.length).toLowerCase() === w && p + w.length < end && D(s[p + w.length], true); if (ok) { p += w.length; skip(true); } return ok; };
  for (;;) {
    skip(true);
    while (s[p] === "@" && p < end) { p++; skip(true); }
    if (kw("do") || kw("else")) continue; // (a for body's, an else's: the command after it)
    if (!kw("if")) break;
    ifs++;
    kw("/i"); kw("not");
    const t1 = tok(true);
    if (/^(?:exist|defined|errorlevel|cmdextversion)$/.test(t1)) { skip(true); bad = !tok(true); }
    else if (skip(false), s.startsWith("==", p)) { p += 2; skip(true); bad = !t1 || !tok(false); }
    else { skip(true); bad = !t1 || !/^(?:equ|neq|lss|leq|gtr|geq)$/.test(tok(true)) || (skip(true), !tok(true)); }
    if (bad) break;
  }
  let out = null;
  if (ifs && !bad && p < end) {
    out = shellCommandWords(s.slice(p, end), "cmd", true)[0] || null;
    if (out) { for (const key of ["semi", "semiNext", "semiTail", "openParen"]) out[key] = seg[key]; out.bareRead = true; }
  }
  return (seg.ifWords = out);
}
const sameWords = (a, b) => !!a && !!b && a.length === b.length && a.every((w, i) => w === b[i]);
// (Review 2, R2-PRE-06) cmd.exe ends a program's name at a `/` where no backslash comes before it (`cmd/c …`, `cmd.exe/q/c …`,
// `powershell/c …` — each run for real; a path's `\…\cmd.exe/c` is no such name): a program word so whose first part is a shell → the
// words with it split there (its switches one word: restScript reads them glued), or null. (Review 3, R3-PS-01) a word with a blank (a
// quote in it) where the simple command's source (seg) holds the name and its `/` outside quotes at a word's start (`cmd/c"…"`; a quoted
// `"cmd/c …"` runs nothing — run for real)
function cmdGluedShell(words, j, seg) {
  const w = String(words[j] || ""), s = w.indexOf("/");
  if (s <= 0 || w.slice(0, s).includes("\\") || !APPROVAL_SHELLS.has(approvalProgram(w.slice(0, s))) || (/\s/.test(w) && !cmdNameBare(seg, w.slice(0, s + 1)))) return null;
  return words.slice(0, j).concat([w.slice(0, s), w.slice(s)], words.slice(j + 1));
}
// (a word's letters as cmd.exe takes them — quoted or not, a caret's next one as itself —, the name's `/` outside quotes: `"cmd"/c`,
// `c^md/c` and `cmd^/c` end the name there, `cmd"/c …"` does not — each run for real)
const cmdNameBare = (seg, pre) => {
  if (!seg || !seg.span) return false;
  const s = seg.src, n = pre.toLowerCase();
  for (let i = seg.span[0], q = false, w = ""; i < seg.span[1]; i++) {
    if (s[i] === '"') { q = !q; continue; }
    if (!q && /[\s,;=@(]/.test(s[i])) { w = ""; continue; }
    const c = !q && s[i] === "^" ? s[++i] || "" : s[i];
    w = w !== null && w.length < n.length ? w + c.toLowerCase() : null;
    if (w === n && !q) return true;
  }
  return false;
};
// (1.50) cmd.exe's words over its `;`s (semiNext), from the first simple command of them alone: the words, or null where none follows.
function cmdChain(words) {
  if (!words.semi || words.semiTail) return null;
  const out = words.slice(), q = [...(words.quoted || [])]; // (review 1, R1-PS-07: which words were quoted, each segment's)
  for (let sg = words.semiNext; sg; sg = sg.semi ? sg.semiNext : null) { for (const i of sg.quoted || []) q.push(out.length + i); out.push(...sg); }
  out.quoted = q;
  return out;
}
// A path's folder part — up to its last / or \ (one pass: /[^\\/]*$/ rescanned a separator-free run from each of its characters — 64 K
// of them took 3.5 s, review 1 of 1.41.1's sweep).
const dirPart = (s) => { const t = String(s); return t.slice(0, Math.max(t.lastIndexOf("/"), t.lastIndexOf("\\")) + 1); };
// A PowerShell assignment's left side and operator glued to what it assigns (`$o=…`; review 3, R3-GUARD-05: its other spellings —
// `$a,$b=`, `[string]$o=`, `$h.x=`, `$a[0]=` —, `??=` too): the part of the word up to its value. (`${o}=`: the lexer cuts a word at a
// brace — the stated limit of a variable in braces)
const RE_PS_GLUED_ASSIGN = /^(?:\[(?:[^[\]\s]|\[[^[\]\s]*\])*\])*\$[\w:]+(?:\[[^\]]*\]|\.\w+)*(?:,\$[\w:]+)*(?:[-+*/%]|\?\?)?=(?!=)/;
// (review 3, R3-PS-07) 1.50's: its types hold no bracket — the edit guard's reading of an assignment's command (shellSegOps)
const RE_PS_GLUED_ASSIGN_150 = /^(?:\[[^\]\s]*\])*\$[\w:]+(?:\[[^\]]*\]|\.\w+)*(?:,\$[\w:]+)*(?:[-+*/%]|\?\?)?=(?!=)/;
// (Review 2, R2-PS-02) The types a word starts with, each counted to its closing bracket at any depth (a generic of generics — the regex
// reads one level of nesting): their length, 0 for none (an unclosed one, a blank inside: not a type). One pass.
const psTypeLen = (s) => {
  let p = 0;
  while (s[p] === "[") {
    let d = 0, q = p;
    for (; q < s.length; q++) { if (s[q] === "[") d++; else if (s[q] === "]" && --d === 0) break; else if (/\s/.test(s[q])) return p; }
    if (q >= s.length) return p;
    p = q + 1;
  }
  return p;
};
const RE_PS_ASSIGN_REST = /^\$[\w:]+(?:\[[^\]]*\]|\.\w+)*(?:,\$[\w:]+)*(?:[-+*/%]|\?\?)?=(?!=)/, RE_PS_LEFT_VARS = /^\$[\w:]+(?:\[[^\]]*\]|\.\w+)*(?:,\$[\w:]+)*$/;
// RE_PS_GLUED_ASSIGN's match (the left side and operator), else the same behind types of any depth (psTypeLen): its text, or null
const psGluedAssign = (s) => { const m = RE_PS_GLUED_ASSIGN.exec(s); if (m) return m[0]; const t = psTypeLen(s), r = t ? RE_PS_ASSIGN_REST.exec(s.slice(t)) : null; return r ? s.slice(0, t) + r[0] : null; };
// The command a PowerShell assignment runs (its right side, as a simple command of its own), or null.
// (review 2, R2-PS-02 / R2-REST-05) wide — the approval reading's: glued behind a type of any depth too, and spaced behind types or with
// several names (`[T] $x = v`, `$a,$b = v` — psAssignForms' spaced spelling); the edit guard's reading as before (re: the glued regex)
function psAssigned(words, raw, wide, re = RE_PS_GLUED_ASSIGN) {
  const w0 = String(words[0] || ""), m0 = wide ? psGluedAssign(w0) : re.exec(w0), m = m0 && (wide ? m0 : m0[0]), g = m && w0.length > m.length ? [m, w0.slice(m.length)] : null;
  let t = 0;
  while (wide && t < words.length && String(words[t]).startsWith("[") && psTypeLen(String(words[t])) === String(words[t]).length) t++;
  const left = wide && (t > 0 || String(words[t] || "").includes(",")) && RE_PS_LEFT_VARS.test(String(words[t] || "")) && /^(?:[-+*/%]|\?\?)?=$/.test(String(words[t + 1] || "")) && words.length > t + 2 ? t + 2 : -1;
  const from = g ? 0 : RE_APPROVAL_VAR_WORD.test(String(words[0] || "")) && /^[-+*/%]?=$/.test(String(words[1] || "")) && words.length > 2 ? 2 : left;
  if (from < 0) return null;
  const shift = (list) => (list || []).filter((i) => i >= from).map((i) => i - from);
  const rhs = (g ? [g[1]] : []).concat(words.slice(g ? 1 : from));
  rhs.raw = (g ? [g[1]] : []).concat((raw || words).slice(g ? 1 : from));
  rhs.subst = shift(words.subst); rhs.quoted = shift(words.quoted); rhs.openParen = words.openParen;
  return rhs;
}
// (Review 1, R1-PS-04 / 05) A PowerShell assignment whose left side and operator span words — a blank on one side of the operator or
// inside the left side (`$x =v`, `$x= v`, `[T] $x=v`, `$a, $b =v`, `$x +=v`) — read in its two whole spellings: { glued — the left side,
// the operator and the value one word, as RE_PS_GLUED_ASSIGN reads it —, spaced — the type, the variable, the operator and the value
// each a word }; null for a word glued whole or `$x = v` (read as written), and for no assignment.
// (review 2, R2-PS-02) its first PS_ASSIGN_WORDS words joined one at a time, as before; past them — or behind a type of any depth — the
// statement's words joined once, read once (psGluedAssign): no count of words passes it in silence (a longer left side went through where
// its spaced spelling was refused)
const PS_ASSIGN_WORDS = 16;
function psAssignForms(words) {
  if (words.asgRead || !/^[[$]/.test(String(words[0] || ""))) return null;
  let c = "", m = null, j = 0;
  for (; j < words.length && j < PS_ASSIGN_WORDS; j++) { c += words[j]; if ((m = RE_PS_GLUED_ASSIGN.exec(c))) break; }
  if (!m) {
    const all = psGluedAssign(words.join(""));
    if (!all) return null;
    for (j = 0, c = ""; c.length < all.length; j++) c += words[j];
    j--; m = [all];
  }
  const tail = c.length === m[0].length, op = /(?:[-+*/%]|\?\?)?=$/.exec(m[0])[0], v = tail ? j + 1 : j;
  if ((j === 0 && !tail) || v >= words.length || (j === 1 && tail && words[1] === op && RE_APPROVAL_VAR_WORD.test(String(words[0])))) return null;
  const lhs = m[0].slice(0, -op.length), tl = psTypeLen(lhs), val = tail ? String(words[v]) : c.slice(m[0].length), side = [lhs, lhs.slice(0, tl), lhs.slice(tl)];
  const make = (head) => {
    const f = head.concat(words.slice(v + 1)), n = head.length - 1, at = (list) => (list || []).flatMap((i) => (i > v ? [i - v + n] : i === v ? [n] : []));
    f.quoted = at(words.quoted); f.subst = at(words.subst); f.asgRead = true;
    for (const key of ["openParen", "list", "from", "lex", "depth", "listNext", "listPrev"]) if (words[key] !== undefined) f[key] = words[key];
    return f;
  };
  return { get glued() { return make([m[0] + val]); }, get spaced() { return make((side[1] ? [side[1]] : []).concat(side[2], op, val)); } }; // (each made where read)
}
// A simple command → its file operations: [{ op, paths: [[cooked, raw]], sources?, recursive?, archive?, kind?, producer? }] — op: write
// (its content), replace (removed or replaced as a whole: rm, a move's source, an extracted member, git's restores — op git), into (a
// folder receiving files: the sources, or everything — archive), link (the target a link is made to), piped (the targets come from the
// pipe: kind write | replace), unknown (an argument of a program the guard doesn't know). nextSeg: the lexer's next simple command (a
// PowerShell ( … ) argument — `-Destination (Join-Path .specs roadmap.json)`, `[IO.File]::WriteAllText('…', …)`).
function shellSegOps(words, raw, mode, nextSeg) {
  const ops = [];
  const pair = (i) => [words[i], (raw && raw[i]) || words[i]];
  const vpair = (v) => (!v ? null : v.i !== undefined ? pair(v.i) : v.text !== undefined ? [v.text, v.text] : null);
  const W = words.writes || [];
  for (let i = 0; i < W.length; i += 2) ops.push({ op: "write", paths: [[W[i], W[i + 1]]] });
  const net = mode === "ps" ? words.findIndex((w) => RE_NET_FILE.test(w)) : -1;
  if (net >= 0) return ops.concat(netFileOps(RE_NET_FILE.exec(words[net]), nextSeg));
  // (FX2 — the namesake of maybe-git's psAssign below: a PowerShell assignment RUNS its right side — `$null = git restore -s <old> -W
  // -S -- .`, `$out = git checkout <old> -- .` restored roadmap.json at deny on every tree) its command, read as a simple command of
  // its own, is ADDED to this reading (`$x = <value>` glued too: `$x=git …`)
  if (mode === "ps") {
    // (review 3, R3-PS-07) where 1.50's regex (RE_PS_GLUED_ASSIGN_150) splits the word otherwise — or not at all: a type holding brackets —
    // the wider split is the approval guard's alone (approval), and 1.50's is read after it, the edit guard's as in 1.50
    const rhs = psAssigned(words, raw), r150 = psAssigned(words, raw, false, RE_PS_GLUED_ASSIGN_150), same = sameWords(rhs, r150);
    if (rhs) ops.push(...shellSegOps(rhs, rhs.raw, mode, nextSeg).map((o) => (same ? o : { ...o, approval: true })));
    if (r150 && !same) ops.push(...shellSegOps(r150, r150.raw, mode, nextSeg));
    // (review 2, R2-PS-02 / R2-REST-05) behind a type of any depth, or spaced behind types or several names: by the text alone
    const rw = rhs ? null : psAssigned(words, raw, true);
    if (rw) ops.push(...shellSegOps(rw, rw.raw, mode, nextSeg).map((o) => ({ ...o, more: "text" })));
    // (review 1, R1-PS-04) a blank on one side of the operator or in the left side: read once more spaced, by the text alone
    const af = psAssignForms(words), sp = af && af.spaced;
    if (sp) ops.push(...shellSegOps(sp, sp.slice(), mode, nextSeg).map((o) => ({ ...o, more: "text" })));
  }
  const k = programAt(words, raw);
  if (k < 0) return ops;
  let p = approvalProgram(words[k]);
  const vias = [];
  const psAssign = mode === "ps" && (/^[-+*/%]?=$/.test(String(words[1] || "")) || RE_PS_GLUED_ASSIGN.test(String(words[0] || "")));
  if (!psAssign) for (let i = 0; i < k; i++) if (words[i] === "" || RE_APPROVAL_VAR_WORD.test(words[i]) || (words.subst || []).includes(i)) vias.push({ via: words[i], subst: (words.subst || []).includes(i), rest: words.slice(i + 1) });
  if (vias.length) ops.vias = vias;
  const gitOf = (from) => { const gw = ["git"].concat(words.slice(from)); return gitWriteTargets(gw, 0); };
  // (1.49) "$G rm": a program of its own too (read as one below) — git's only where the variable's value is git (writer: false)
  if (vias.length && p === "rm") ops.push({ op: "maybe-git", kind: "var", vias, writer: false, targets: gitOf(k) });
  if (mode === "ps" && own(PS_FILE_ALIASES, p)) p = PS_FILE_ALIASES[p];
  const xargs = words.slice(0, k).some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w)));
  const piped = (kind, report, deep, below) => { if (words.pipeFrom) ops.push({ op: "piped", kind, producer: words.pipeFrom, report, deep, below }); };
  const posOf = (o) => o.pos.filter((i) => !(xargs && /^(?:\{\}|%|@)$/.test(words[i])));
  const slash = mode !== "bash";
  // (1.50) PowerShell's file cmdlets, git run by PowerShell and cmd.exe's own commands are read once more with the lists their words are (a
  // comma separates; for cmd.exe an equals sign too): ADDED to the reading of the words as they come, by the text alone (more: "text")
  const lists = mode === "ps" ? psLists(words, raw, k) : null, text = (list) => list.map((o) => ({ ...o, more: "text" }));
  if (PS_FILE_CMDLETS.has(p)) {
    const l = lists || { words, raw }, again = lists || words.openParen || words.some((w) => RE_PS_SHORT_SWITCH.test(w.slice(1)));
    // (1.51) a ( … ) path with the parameters written after its `)` (cont): read as one command, by the text alone
    const c = words.cont, cw = c ? psContWords(words, false) : null;
    if (cw) ops.push(...text(psFileOps(p, cw, cw.raw, k, c.openParen ? c.list[c.from] : null, () => {}, true, c.openParen ? c : null)));
    return ops.concat(psFileOps(p, words, raw, k, nextSeg, piped), again ? text(psFileOps(p, l.words, l.raw, k, nextSeg, () => {}, true, words.openParen ? words : null)) : []);
  }
  // (1.50, review 2: R2-GUARD-04) one with its switches glued on (`rd/s/q`, `del/q`): read once more spaced out, its lists too — its
  // program the word's first part (the reading of the word whole takes its last)
  // (review 3, R3-GUARD-07: a word with a blank — a quoted program word, `"del/s/q ..\x\*.json"` — is no glued switch: its blank part was
  // read as a path of its own)
  if (mode === "cmd" && /^[^/]+\/./.test(String(words[k])) && !/\s/.test(String(words[k])) && CMD_LISTS.test(String(words[k]).toLowerCase().replace(/\/.*$/, ""))) {
    const parts = String(words[k]).split(/(?=\/)/), sp = words.slice(0, k).concat(parts, words.slice(k + 1));
    for (const key of ["semi", "semiNext", "semiTail"]) sp[key] = words[key];
    ops.push(...text(shellSegOps(sp, sp.slice(), mode, nextSeg)));
  }
  // (1.51) cmd.exe's command behind its `@` (echo off, a for body's command too) — and (review 1, R1-PS-06) behind `if [/i] [not]
  // <condition>` — read once more without them (cmdBare: every `@` and every condition before the program, in one pass; that re-read
  // reads none again — review 1, R1-PS-02: one re-read of the whole segment per `@` was quadratic)
  const bare = mode === "cmd" && !words.bareRead ? cmdBare(words) : null;
  if (bare) ops.push(...text(shellSegOps(bare, bare.slice(), mode, nextSeg)));
  // (review 2, R2-PS-01) and behind each `if` condition as cmd.exe reads it (cmdIfWords: `"%d"==""` glued, `,` `;` `=` between its
  // words) where that is another command — ADDED, by the text
  const iw = mode === "cmd" ? cmdIfWords(words) : null;
  if (iw && !sameWords(iw, bare)) ops.push(...text(shellSegOps(iw, iw.slice(), mode, nextSeg)));
  const cmdList = mode === "cmd" && CMD_LISTS.test(p);
  const chain = cmdList ? cmdChain(words) : null;
  const cut = lists && p === "git" ? lists.words : chain || (cmdList ? words : []), re = lists ? /,/ : /[,;=]/; // (1.51: `;` — an escaped one, `^;`)
  // (review 1, R1-PS-07) and an escaped blank in a word no quote made: cmd.exe's own commands split their words there too
  const qs = new Set(cut.quoted || []), sep = (n) => (mode === "cmd" && !cut.cutDone && !qs.has(n) ? /[,;=\s]/ : re);
  if (chain || cut.some((w, n) => n > k && sep(n).test(w))) {
    const each = cut.flatMap((w, n) => (n > k ? w.split(sep(n)).filter(Boolean) : [w]));
    each.cutDone = true; // (its words split once: a quoted one's blank is no separator there)
    ops.push(...text(shellSegOps(each, each.slice(), mode, nextSeg)));
  }
  if (p === "dd") { for (let i = k + 1; i < words.length; i++) if (/^of=/i.test(words[i])) ops.push({ op: "write", paths: [pair(i)] }); return ops; }
  if (["tee", "truncate", "shred", "sponge", "dos2unix", "unix2dos"].includes(p)) {
    const pos = posOf(shellOperands(words, k + 1, SHELL_TAKES[p]));
    if (pos.length) ops.push({ op: "write", paths: pos.map(pair) }); else if (xargs) piped("write");
    return ops;
  }
  if (["rm", "unlink", "rmdir", "del", "erase", "rd"].includes(p)) {
    const pos = posOf(shellOperands(words, k + 1, null, slash));
    const treed = words.slice(k + 1).some((w) => /^\/(?:\S*\/)?s(?:\/|$)/i.test(w)), files = p === "del" || p === "erase";
    // (1.52, removedFolders) deep: the folders named go with what they hold — a delete of files alone, or with no recursion, takes none;
    // a word that is a variable alone may be the switch ("var": noteWhole reads what it holds)
    const deep = treed || (p === "rm" && (words.slice(k + 1).some((w) => RE_RM_DEEP.test(w)) || (words.slice(k + 1).some((w) => RE_RM_VAR.test(w)) && "var")));
    if (pos.length) ops.push({ op: "replace", paths: pos.map(pair), deep }); else if (xargs) piped("replace", false, deep);
    // (1.48) cmd.exe's recursive delete takes each name it is given in every folder below the one named too
    if (files && treed) ops.push({ op: "under", paths: pos.map(pair) });
    return ops;
  }
  if (["mv", "move", "cp", "install", "scp", "copy", "ln"].includes(p)) {
    const o = shellOperands(words, k + 1, SHELL_TAKES[p === "move" ? "mv" : p === "copy" ? "cp" : p], slash);
    const t = o.val["-t"] || o.val["--target-directory"];
    const pos = posOf(o);
    const dest = t ? vpair(t) : pos.length > 1 ? pair(pos[pos.length - 1]) : null;
    const src = (t || pos.length < 2 ? pos : pos.slice(0, -1)).map(pair);
    const recursive = p === "mv" || p === "move" || o.flags.some((f) => /^-[A-Za-z]*[rRa]/.test(f) && !f.startsWith("--")) || o.flags.some((f) => /^--(?:recursive|archive)$/.test(f));
    if (p === "ln") { if (src.length) ops.push({ op: "link", paths: src }); }
    else if ((p === "mv" || p === "move") && src.length) ops.push({ op: "replace", paths: src, deep: true });
    if (dest) ops.push({ op: "write", paths: [dest] }, { op: "into", paths: [dest], sources: src, recursive, contents: p === "copy" }); // (cmd's copy of a folder takes its files)
    else if (!pos.length && xargs && p !== "ln") piped(p === "mv" || p === "move" ? "replace" : "write", false, p === "mv" || p === "move");
    return ops;
  }
  if (p === "ren" || p === "rename") {
    const pos = shellOperands(words, k + 1, null, slash).pos;
    if (mode === "cmd" && pos.length >= 2) {
      const dir = dirPart(words[pos[0]]), rdir = dirPart(pair(pos[0])[1]);
      ops.push({ op: "replace", paths: [pair(pos[0])], deep: true }, { op: "write", paths: [[dir + words[pos[1]], rdir + words[pos[1]]]] });
    } else if (pos.length) ops.push({ op: "replace", paths: pos.map(pair) }); // rename <expression | from to> <files…>: superset
    return ops;
  }
  if (p === "rsync") {
    const pos = shellOperands(words, k + 1, SHELL_TAKES.rsync, false).pos, dest = pos.length > 1 && pair(pos[pos.length - 1]);
    if (dest) ops.push({ op: "write", paths: [dest] }, { op: "into", paths: [dest], sources: pos.slice(0, -1).map(pair), recursive: true, contents: true });
    if (dest) ops.push(...rsyncWhole(words, k, pos.slice(0, -1).map((j) => words[j]), words[pos[pos.length - 1]], mode)); // (1.52)
    return ops;
  }
  if (p === "xcopy" || p === "robocopy") return ops.concat(winCopyOps(p, words, k, mode, pair));
  if (p === "mklink" || p === "junction") { // mklink [/D|/H|/J] <link> <target>
    const pos = shellOperands(words, k + 1, null, true).pos;
    if (pos.length >= 2) ops.push({ op: "write", paths: [pair(pos[0])] }, { op: "link", paths: [pair(pos[1])] });
    return ops;
  }
  if (p === "subst") { const pos = shellOperands(words, k + 1, null, true).pos; if (pos.length >= 2) ops.push({ op: "link", paths: [pair(pos[1])] }); return ops; }
  if (p === "fsutil") { // fsutil hardlink create <new> <existing>
    if (/^hardlink$/i.test(words[k + 1] || "") && /^create$/i.test(words[k + 2] || "") && words.length > k + 4) ops.push({ op: "write", paths: [pair(k + 3)] }, { op: "link", paths: [pair(k + 4)] });
    return ops;
  }
  if (p === "mount") {
    const o = shellOperands(words, k + 1, SHELL_TAKES.mount);
    if (o.flags.some((f) => /^(?:--r?bind|-B)$/.test(f)) && o.pos.length >= 2) ops.push({ op: "link", paths: [pair(o.pos[0])] }, { op: "write", paths: [pair(o.pos[1])] });
    return ops;
  }
  if (p === "sed" || p === "perl" || p === "ruby") {
    const o = shellOperands(words, k + 1, SHELL_TAKES[p]);
    const inplace = o.flags.some((f) => (p === "sed" ? /^-[nrEsuz]*i/ : /^-[pnlaws0]*i/).test(f)) || o.flags.concat(Object.keys(o.val)).some((f) => /^--in-place/.test(f));
    if (!inplace) return ops;
    const script = Object.keys(o.val).some((x) => /^(?:-e|-E|-f|--expression|--file)$/.test(x));
    const files = posOf(o).slice(script ? 0 : 1);
    if (files.length) ops.push({ op: "write", paths: files.map(pair) }); else if (xargs) piped("write");
    return ops;
  }
  if (["awk", "gawk", "mawk", "nawk"].includes(p)) {
    const o = shellOperands(words, k + 1, SHELL_TAKES.awk);
    const inc = ["-i", "--include"].map((x) => vpair(o.val[x])).filter(Boolean).map((x) => x[0]);
    if (!inc.some((v) => /^inplace$/i.test(v)) && !o.flags.some((f) => /^-iinplace$/i.test(f))) return ops;
    const prog = ["-f", "--file", "-e", "--source", "-E"].some((x) => o.val[x]);
    const files = (prog ? o.pos : o.pos.slice(1)).filter((i) => !/^[A-Za-z_]\w*=/.test(words[i]));
    if (files.length) ops.push({ op: "write", paths: files.map(pair) });
    return ops;
  }
  if (["ed", "red", "ex", "vi", "vim", "nvim", "view"].includes(p)) {
    const pos = shellOperands(words, k + 1, SHELL_TAKES.editor).pos.filter((i) => !words[i].startsWith("+"));
    if (pos.length) ops.push({ op: "write", paths: pos.map(pair) });
    return ops;
  }
  if (p === "curl" || p === "wget") {
    const long = p === "curl" ? /^--(output|dump-header|cookie-jar|trace|trace-ascii|stderr|etag-save|libcurl|output-dir)(?:=([\s\S]*))?$/
      : /^--(output-document|output-file|append-output|directory-prefix)(?:=([\s\S]*))?$/;
    const short = p === "curl" ? /^-([A-Za-z]*?)([oDc])([\s\S]*)$/ : /^-([A-Za-z]*?)([OoaP])([\s\S]*)$/;
    for (let i = k + 1; i < words.length; i++) {
      const w = words[i];
      let m = long.exec(w), dir = false, v = null;
      if (m) { dir = /dir/.test(m[1]); v = m[2] !== undefined ? [m[2], m[2]] : i + 1 < words.length ? pair(++i) : null; }
      else if (!w.startsWith("--") && (m = short.exec(w))) { dir = m[2] === "P"; v = m[3] ? [m[3], m[3]] : i + 1 < words.length ? pair(++i) : null; }
      if (v) ops.push(dir ? { op: "into", paths: [v], archive: true } : { op: "write", paths: [v] });
    }
    return ops;
  }
  if (p === "tar" || p === "bsdtar") return ops.concat(tarOps(words, k, pair));
  if (p === "unzip") {
    const o = shellOperands(words, k + 1, SHELL_TAKES.unzip);
    const d = vpair(o.val["-d"]) || (o.flags.map((f) => /^-d(.+)$/.exec(f)).filter(Boolean).map((m) => [m[1], m[1]])[0]);
    if (d) ops.push({ op: "into", paths: [d], archive: true });
    if (o.pos.length > 1) ops.push({ op: "replace", paths: o.pos.slice(1).map(pair) });
    return ops;
  }
  if (p === "7z" || p === "7za" || p === "7zr") {
    const cmd = String(words[k + 1] || "").toLowerCase();
    const o = shellOperands(words, k + 2, null);
    if (cmd === "x" || cmd === "e") {
      for (const f of o.flags) { const m = /^-o([\s\S]+)$/.exec(f); if (m) ops.push({ op: "into", paths: [[m[1], m[1]]], archive: true }); }
      if (o.pos.length > 1) ops.push({ op: "replace", paths: o.pos.slice(1).map(pair) });
    } else if (["a", "u", "d", "rn"].includes(cmd) && o.pos.length) ops.push({ op: "write", paths: [pair(o.pos[0])] });
    return ops;
  }
  if (p === "zip") {
    const o = shellOperands(words, k + 1, SHELL_TAKES.zip);
    const out = vpair(o.val["-O"]) || vpair(o.val["--out"]);
    if (out) ops.push({ op: "write", paths: [out] }); else if (o.pos.length) ops.push({ op: "write", paths: [pair(o.pos[0])] });
    return ops;
  }
  if (p === "patch") {
    const o = shellOperands(words, k + 1, SHELL_TAKES.patch);
    for (const x of ["-o", "--output", "-r", "--reject-file"]) { const v = vpair(o.val[x]); if (v) ops.push({ op: "write", paths: [v] }); }
    if (o.pos.length) ops.push({ op: "write", paths: [pair(o.pos[0])] });
    return ops;
  }
  if ((p === "sort" || p === "iconv" || p === "base64") && mode !== "ps") {
    for (let i = k + 1; i < words.length; i++) {
      const m = /^(?:-o|--output)(?:=?([\s\S]+))?$/.exec(words[i]);
      if (m) { const v = m[1] ? [m[1], m[1]] : i + 1 < words.length ? pair(++i) : null; if (v) ops.push({ op: "write", paths: [v] }); }
    }
    return ops;
  }
  if (p === "uniq" || p === "xxd") { const pos = shellOperands(words, k + 1, SHELL_TAKES.uniq).pos; if (pos.length >= 2) ops.push({ op: "write", paths: [pair(pos[1])] }); return ops; }
  if (p === "git") {
    let dir = null;
    for (let i = k + 1; i < words.length && words[i].startsWith("-"); i++) if (words[i] === "-C" && i + 1 < words.length) dir = words[++i]; else if (GIT_VALUE_OPTIONS.has(words[i])) i++;
    const targets = gitWriteTargets(words, k);
    if (targets.length) ops.push({ op: "git", paths: targets.map((t) => [t, t]).concat(dir ? targets.map((t) => [dir + "/" + t, dir + "/" + t]) : []) });
    // (1.45) the same words read as git reads its pathspecs — added to the shell reading above, never in its place
    const ps = gitPathspecs(words, k, mode);
    if (ps) ops.push(ps);
    return ops;
  }
  if (p === "find") return ops.concat(findFileOps(words, raw, k, pair));
  if (!shellKnownProgram(p, words[k], raw[k], mode)) {
    const args = [];
    for (let i = k + 1; i < words.length; i++) {
      const w = words[i].replace(/^-{1,2}[A-Za-z][\w-]*[=:]/, "");
      if (w && !w.startsWith("-") && !/\s/.test(w)) args.push([w, String(raw[i] || w).replace(/^-{1,2}[A-Za-z][\w-]*[=:]/, "")]);
    }
    // its ( … ) argument list too (PowerShell: `New-Object IO.StreamWriter('.specs/roadmap.json')`)
    if (words.openParen && nextSeg) for (const x of nextSeg.join(" ").split(",")) { const w = x.trim(); if (w && !/\s/.test(w)) args.push([w, w]); }
    if (args.length) ops.push({ op: "unknown", paths: args });
  }
  // (FX1, R1G-3; FX2, R2G-5) git run through something this reading can't see as git — git or its words held in what the command
  // defines is UNCERTAIN: a git writer read so covers (shellOpActions' maybe-git). "var": a variable or substitution where the program
  // stands (programAt reads past it: `G=git; $G checkout -- .`, `"$(which git)" restore .`, `G="env git"; $G checkout …`,
  // `G=(git checkout); "${G[@]}" HEAD~1 -- .`, PowerShell's `& $g checkout …`) — its value decides; "name": a name the command defines
  // (a function, an alias, a PowerShell provider: `g(){ git "$@"; }; g checkout -- .` — ctx.defs) before a writer word; "args": a writer
  // word where the program stands in a command that names git (`& (Get-Command git) checkout HEAD~1 -- .` — the lexer ends the call at
  // the parenthesis: git's words are a simple command of their own).
  // (every variable / substitution word programAt read past — the first may be git, `$G $S -- .`; the last, `sudo -u $U $G checkout`;
  // a PowerShell assignment, `$x = git show …`, runs no variable)
  // (vias, gitOf: above)
  const writerWord = (w) => GIT_PATHSPEC_WRITERS.has(String(w || "").toLowerCase());
  const known = shellKnownProgram(p, words[k], raw[k], mode);
  if (vias.length) ops.push({ op: "maybe-git", kind: "var", vias, writer: writerWord(p), targets: gitOf(k) });
  else if (writerWord(p) && !known) ops.push({ op: "maybe-git", kind: "args", targets: gitOf(k) });
  else if (writerWord(words[k + 1]) && !known) ops.push({ op: "maybe-git", kind: "name", name: p, targets: gitOf(k + 1) });
  return ops;
}
// (1.48) Windows' own copiers (xcopy, robocopy) read their words themselves, whatever shell starts them: a wildcard takes dotfiles
// (native), a word that starts with a slash or a dash is a switch, the value after a switch's colon a file it may write (a log), a mirror
// deletes in the destination, a move at the source. Their operands are read twice and BOTH readings count: the one before 1.48, whole
// (no reading is taken away), and one with every slash word a switch (the first takes a long one for an operand, which
// shifts the destination; in Git Bash a // word only — a one-slash word may be a path there). `more`: the approval guard's own reading —
// the edit guard keeps the one before 1.48 (shellOpPaths).
function winCopyOps(p, words, k, mode, pair) {
  const ops = [];
  const value = (w) => String(w).replace(/^(?:\/{1,2}|-)[A-Za-z]\w*\+?:/, "");
  for (let i = k + 1; i < words.length; i++) if (value(words[i]) !== words[i]) ops.push({ op: "write", paths: [pair(i).map(value)], more: true });
  const switches = new Set(words.slice(k + 1).map((w) => (/^(?:\/{1,2}|-)([a-z]+)$/i.exec(w) || ["", ""])[1].toLowerCase()));
  const has = (...names) => names.some((x) => switches.has(x));
  // (1.52) the folders /xd leaves where they are: by a name, a wildcard, a full path (a relative one is none of them: run for real)
  const keeps = [], left = new Set(); // (left: the words /xd and /xf take — no file it names)
  for (let i = k + 1, on = ""; i < words.length; i++) { const m = /^(?:\/{1,2}|-)([a-z]+)(?::|$)/i.exec(words[i]); if (m) on = m[1].toLowerCase(); else if (on === "xd" || on === "xf") { left.add(i); if (on === "xd") keeps.push(words[i]); } }
  const shipped = shellOperands(words, k + 1, SHELL_TAKES.rsync, true).pos;
  const wide = shellOperands(words, k + 1, null, mode === "bash" ? /^\/\// : /^\//).pos;
  // (1.49) and, in Git Bash with its path conversion off, a one-slash word is handed over as it is: one with no second slash (before a
  // colon) is a switch. "text": no file-system read of its own — out of either bound it would take what a later path needs
  const bare = mode === "bash" ? shellOperands(words, k + 1, null, /^\/{1,2}[^/:]+(?::|$)/).pos : wide;
  for (const pos of bare.join() === wide.join() ? [shipped, wide] : [shipped, wide, bare]) {
    if (pos.length < 2) continue;
    const src = pair(pos[0]), dest = pair(pos[1]), more = pos === bare && pos !== wide ? "text" : pos === wide;
    if (p === "xcopy") ops.push({ op: "write", paths: [dest], more });
    // (robocopy: the files named — those the first reading put in the same folder are read once — and, unless a literal name stands right
    // after the destination, every file: after a switch a word may be that switch's value, a variable may hold switches alone)
    const read = new Set(more && pos[1] === shipped[1] ? shipped : []);
    const files = pos.slice(2).filter((j) => !read.has(j)).map(pair);
    if (pos[2] !== pos[1] + 1 || /[$%@]/.test(words[pos[2]])) files.push(["*", "*"]);
    ops.push({ op: "into", paths: [dest], sources: p === "xcopy" ? [src] : files, recursive: has("s", "e", "mir"), contents: p === "xcopy", native: true, more });
    // (1.52) a move takes the folders below with /s, /e or /mir alone (or in a variable), and the files it names alone where it names some:
    // the state's own among them (held)
    const some = words.slice(k + 1).some((w) => /[$%]/.test(w)), dry = has("l"), tree = has("s", "e", "mir"), inFiles = pos.slice(2).filter((j) => !left.has(j)).map((j) => words[j]), all = inFiles.every((w) => /^\*(?:\.\*)?$/.test(w)), held = inFiles.some((w) => nameTakes(w, "roadmap.json") || nameTakes(w, ".state.json"));
    // — and a mirror empties its folder of what the source has not (run for real) with one of those, or with no file named; /xx: nothing
    const o = { more: more || true, through: true, keeps, from: words[pos[0]], links: !has("xj", "xjd", "sl", "sj") };
    if (has("mir", "purge")) ops.push({ op: "replace", paths: [dest], ...o, deep: !dry && !has("xx") && (some || tree || all) });
    if (has("mov", "move")) ops.push({ op: "replace", paths: [src], ...o, moves: true, deep: !dry && (some || (tree && (all || held))) });
  }
  return ops;
}
// A program the approval guard knows what it does with the files it names (a reader, a writer read above, a shell, a launcher, the CLI).
function shellKnownProgram(p, word, rawWord, mode) {
  return APPROVAL_TEXT_PROGRAMS.has(p) || APPROVAL_READERS.has(p) || APPROVAL_WRITERS_ANY.has(p) || APPROVAL_REMOVERS.has(p) || APPROVAL_MOVERS.has(p) ||
    APPROVAL_WRITERS_TARGET.has(p) || APPROVAL_WRITERS_INPLACE.has(p) || APPROVAL_WRITERS_OTHER.has(p) || APPROVAL_SHELLS.has(p) ||
    APPROVAL_WRAPPERS.has(p) || APPROVAL_STDIN_SHELLS.has(p) || PS_FILE_CMDLETS.has(p) || RE_PS_READER.test(p) || p === "source" || p === "." ||
    p === "[[" || p === "]]" || isDevSpecWord(word) || isDevSpecWord(rawWord || "");
}
// tar: the mode (x — extract; c r u A — write the archive) and its value letters (f C T X K N g b F H L V, in the order they come) in the
// first word (old style: `xzf b.tar`) or a -bundle; --extract / --get, --create …, -C / --directory, -f / --file. → its operations: the
// extraction folder (into, archive) and the members named (replace); the archive written in a writing mode.
function tarOps(words, k, pair) {
  const ops = [], dirs = [], members = [];
  let extract = false, create = false, archive = null;
  const VAL = "fCTXKNgbFHLV";
  for (let i = k + 1; i < words.length; i++) {
    const w = words[i];
    let m;
    if ((m = /^--(extract|get|create|append|update|catenate|concatenate|directory|file)(?:=([\s\S]*))?$/.exec(w))) {
      if (m[1] === "extract" || m[1] === "get") extract = true;
      else if (m[1] === "directory" || m[1] === "file") { const v = m[2] !== undefined ? [m[2], m[2]] : i + 1 < words.length ? pair(++i) : null; if (v) (m[1] === "file" ? (archive = v) : dirs.push(v)); }
      else create = true;
      continue;
    }
    const bundle = /^-[A-Za-z]+$/.test(w) ? w.slice(1) : i === k + 1 && /^[A-Za-z]{1,8}$/.test(w) && /[xtcruA]/.test(w) ? w : null;
    if (bundle) {
      for (const c of bundle) {
        if (c === "x") extract = true;
        else if ("cruA".includes(c)) create = true;
        if (VAL.includes(c) && i + 1 < words.length) { const v = pair(++i); if (c === "f") archive = v; else if (c === "C") dirs.push(v); }
      }
      continue;
    }
    if (w.startsWith("-")) continue;
    members.push(pair(i));
  }
  if (extract) { if (dirs.length) ops.push({ op: "into", paths: dirs, archive: true }); if (members.length) ops.push({ op: "replace", paths: members }); }
  if (create && archive) ops.push({ op: "write", paths: [archive] });
  return ops;
}
// find: the starting points (before the expression) and its name tests; -delete, or -exec / -execdir / -ok a remover, a mover, a writer
// or a shell → those paths (each start with each name, directly and deeper) are replaced / written; -fprint / -fls FILE writes FILE.
// (1.51) a find name whose first character is a wildcard → the same name read with the leading dot it may match (`*x` → `.*x`, and `x`
// itself when it starts with a dot; `?x` → `.x`; `[…]x` → `.x`) — find's fnmatch has no dot rule, the shell's glob reading has; [] if none
function findDotNames(n) {
  const r = n.replace(/^\*+/, ""), out = r !== n ? ["." + n] : [];
  if (r !== n && r[0] === ".") out.push(r); else if (r[0] === "?") out.push("." + r.slice(1)); else if (/^\[[^\]]*\]/.test(r)) out.push("." + r.replace(/^\[[^\]]*\]/, ""));
  return out;
}
// (Review 1, R1-PRE-03) find's path test (-path, -ipath, -wholename) holding a wildcard, as its fnmatch reads it — a `*` or a `?` takes
// a slash and a leading dot: the names its last name may be (`*` and what follows its last wildcard) below the pattern's leading literal
// folder — below each start where it has none, or where the test ignores case — as `under` paths (a test with no wildcard: none).
// (Review 2, R2-PRE-02) Of every such test ([test, pattern]), each path once — a name below every start once, not once a test (starts ×
// tests: 600 × 600 built 360,000 of them) — in the order the tests give them; null past FIND_PAIRS starts × names, both more than one (the
// caller: any name below)
function findPathsUnder(tests, starts) {
  const S = (starts.length ? starts : ["."]).map((s) => s.replace(/\/*$/, "/")), each = [], names = new Set();
  for (const [test, pat] of tests) {
    const i = pat.search(/[*?[]/);
    if (i < 0) continue;
    const last = pat.slice(pat.lastIndexOf("/") + 1), name = /[*?[\]]/.test(last) ? "*" + last.replace(/^[\s\S]*[*?\]]/, "") : last;
    const lead = /^-i/.test(test) ? "" : pat.slice(0, pat.lastIndexOf("/", i) + 1);
    if (lead) each.push(lead + name);
    else if (!names.has(name)) { names.add(name); each.push(null, name); }
  }
  if (S.length > 1 && names.size > 1 && S.length * names.size > FIND_PAIRS) return null;
  const out = [];
  for (let j = 0; j < each.length; j++) if (each[j] !== null) out.push(each[j]); else { const n = each[++j]; for (const d of S) out.push(d + n); }
  return out;
}
// (review 2, R2-PRE-02) The pairs a reading of folders × names reads (find's starts × tests, a listing's folders × filters) past which,
// where both are more than one, it reads any name (refused) — never the product of two long lists
const FIND_PAIRS = 2000;
// An operation on each folder × name: its paths — `d/n`, `d/ANY/n`, folder by folder (1.50's) — built where a reader takes them whole (the
// edit guard's shellOpPaths); the approval guard reads `cross` (crossActions)
function crossOp(o, dirs, names) {
  let built = null;
  Object.defineProperty(o, "paths", { enumerable: true, configurable: true, get: () => built || (built = dirs.flatMap((s) => names.flatMap((n) => [s + "/" + n, s + "/" + SHELL_ANY + "/" + n])).map((t) => [t, t])) });
  o.cross = { dirs, names };
  return o;
}
function findFileOps(words, raw, k, pair) {
  const ops = [];
  let i = k + 1;
  while (i < words.length && /^-(?:[HLP]|D|O\d*)$/.test(words[i])) i += words[i] === "-D" ? 2 : 1;
  const starts = [];
  for (; i < words.length && !/^[-(!,)]/.test(words[i]); i++) starts.push(words[i]);
  const names = [];
  let kind = null;
  // (1.51) find's own delete: is a name test met before it in every branch that reaches it? `fr` — one frame per open group, the root
  // first: `named` (its current branch passed a name test), `all` (each closed branch did), `neg` (the group is negated); `bare` — a
  // delete reached with no name test; `pathy` — a test of the whole path, which matches below a folder of another name
  const fr = [{ named: false, all: true }], pt = []; // pt: the path tests — [index in names, the test, negated]
  let del = false, bare = false, pathy = false, not = false, bareExec = null;
  for (; i < words.length; i++) {
    const w = words[i];
    if (/^-i?(?:name|path|wholename)$/.test(w) && i + 1 < words.length) {
      names.push(words[++i]);
      if (!/name$/.test(w) || /whole/.test(w)) { pathy = true; pt.push([names.length - 1, w, (fr.filter((f) => f.neg).length + not) % 2 === 1]); }
      if (!not) fr[fr.length - 1].named = true;
      not = false; continue;
    }
    if (/^-(?:fprint0?|fls|fprintf)$/.test(w) && i + 1 < words.length) { ops.push({ op: "write", paths: [pair(++i)] }); if (w === "-fprintf") i++; continue; }
    if (w === "!" || w === "-not") { not = true; continue; }
    if (w === "(") fr.push({ named: false, all: true, neg: not });
    else if (w === ")" && fr.length > 1) { const f = fr.pop(); if (f.all && f.named && !f.neg) fr[fr.length - 1].named = true; }
    else if (/^(?:-o|-or|,)$/.test(w)) { const f = fr[fr.length - 1]; f.all = f.all && f.named; f.named = false; }
    else if (/^-i?regex$/.test(w)) pathy = true;
    not = false;
    if (w === "-delete") { del = true; if (!fr.some((f) => f.named)) bare = true; continue; }
    if (/^-(?:exec|execdir|ok|okdir)$/.test(w)) {
      let e = i + 1;
      while (e < words.length && words[e] !== ";" && words[e] !== "+") e++;
      const sub = words.slice(i + 1, e), subRaw = (raw || words).slice(i + 1, e);
      const sk = programAt(sub, subRaw);
      const sp = sk >= 0 ? approvalProgram(sub[sk]) : "";
      if (APPROVAL_REMOVERS.has(sp) || APPROVAL_MOVERS.has(sp) || APPROVAL_SHELLS.has(sp)) kind = "replace";
      else if (!kind && (APPROVAL_WRITERS_ANY.has(sp) || APPROVAL_WRITERS_INPLACE.has(sp) || APPROVAL_WRITERS_TARGET.has(sp) || APPROVAL_WRITERS_OTHER.has(sp))) kind = "write";
      // (1.51) a command run with no name test met before it: on every file below, as find's own delete is
      if (kind && !fr.some((f) => f.named)) bareExec = bareExec === "replace" ? bareExec : kind;
      i = e;
    }
  }
  // (a delete after a plain name test in every branch removes files of that name and empty folders — find unlinks a file, rmdir's a
  // folder: GNU, BSD and busybox alike — so it reads as a write of those names; any other delete as the parent's replace)
  if (del && kind !== "replace") kind = bare || pathy ? "replace" : "write";
  if (!kind) return ops;
  const S = starts.length ? starts : ["."];
  const wild = pt.filter(([j, , neg]) => !neg && RE_SHELL_WILD.test(names[j]));
  // (review 2, R2-PRE-02) each start with each name, directly and deeper — read by the approval guard as crossActions reads a product
  ops.push(names.length ? crossOp({ op: kind }, S, names) : { op: kind, paths: S.map((t) => [t, t]) });
  if (wild.length) {
    // (review 1, R1-PRE-03) the approval guard reads a path test with a wildcard, not negated, as find matches it too — ADDED to 1.50's
    // reading above (each test a name below every start): the pattern as the path it names from here (find prints its starts' paths) and
    // every name below its leading folder that its last name may be (under, asked at the decision's end after the parent's folders) —
    // (review 2, R2-PRE-02) past FIND_PAIRS of those, any name below (refused)
    ops.push({ op: kind, approval: true, paths: wild.map(([j]) => [names[j], names[j]]) });
    const under = findPathsUnder(wild.map(([j, t]) => [t, names[j]]), starts);
    if (!under) ops.push({ op: kind, approval: true, paths: [[S[0] + "/" + SHELL_ANY + "/*", S[0] + "/" + SHELL_ANY + "/*"]] });
    else if (under.length) ops.push({ op: "under", kind, late: true, paths: [under] });
  }
  // (1.51) find matches a leading dot with a wildcard (fnmatch with no FNM_PERIOD): a name that starts with one, ADDED once more
  // with that dot (the approval reading alone: more — review 2, R2-PRE-02: a product read as crossActions reads one, on its own budget)
  const dots = names.flatMap(findDotNames);
  if (dots.length) ops.push(crossOp({ op: kind, more: "text", added: true }, S, dots));
  // (a delete reached with no name test: every name in every folder below each start — read as a listing with no filter is (`under`:
  // a start that holds the project, or may — the file system asked at the decision's end, after the parent's folders)
  if (bare || bareExec) ops.push({ op: "under", kind: bare ? "replace" : bareExec, late: true, paths: [(starts.length ? starts : ["."]).map((s) => s + "/*")] });
  return ops;
}
// PowerShell's file cmdlets, read by their parameters (unique prefixes and aliases included): the paths they remove, write, move or
// link to; a value given as a `( … )` expression is the next simple command — Join-Path is read, any other one is unknown.
function psFileOps(p, words, raw, k, nextSeg, piped, again, open) {
  const ops = [];
  const { named, pos } = psParams(words, k + 1, again);
  const split = (pr) => { const a = String(pr[0]).split(","), b = String(pr[1]).split(","); return a.map((x, j) => [x.trim(), (b.length === a.length ? b[j] : x).trim()]).filter((x) => x[0]); };
  const exprPath = () => {
    if (!nextSeg) return [];
    // (1.50, the added reading) a ( … ) that holds a list of strings or variables, not a command: each element
    if (again && open && ((nextSeg.quoted || []).includes(0) || /^\$/.test(nextSeg[0] || ""))) return elements();
    const nk = programAt(nextSeg, nextSeg.raw || nextSeg);
    if (nk >= 0 && approvalProgram(nextSeg[nk]) === "join-path") {
      const parts = nextSeg.slice(nk + 1).filter((w) => !/^-/.test(w));
      return parts.length ? [[parts.join("/"), parts.join("/")]] : [];
    }
    if (words.here && nk >= 0 && RE_HERE_COMMAND.test(nextSeg.slice(nk).join(" "))) return [["$PWD", "$PWD"]]; // (1.52, removedFolders)
    ops.push({ op: "unknown", paths: nextSeg.filter((w) => !/^-/.test(w) && !/\s/.test(w)).map((w) => [w, w]) });
    return [];
  };
  const get = (...names) => {
    const out = [];
    for (const [k2, v] of Object.entries(named)) {
      if (!names.some((n) => n === k2 || (k2.length >= 3 && n.startsWith(k2)))) continue;
      if (v.i !== undefined) out.push(...(open && words[v.i] === "@" ? elements() : split([words[v.i], (raw && raw[v.i]) || words[v.i]])));
      else if (v.text !== undefined) out.push(...(open && v.text === "@" ? elements() : split([v.text, v.text]))); // (review 2, R2-GUARD-06: -Path:@( … ))
      else if (v.missing) out.push(...exprPath());
    }
    return out;
  };
  const at = (j) => (pos[j] === undefined ? [] : open && words[pos[j]] === "@" ? elements() : split([words[pos[j]], (raw && raw[pos[j]]) || words[pos[j]]]));
  // (1.50) open — the words end at a parenthesis: `@( … )`, its elements; a ( … ) where the path stands by position
  const elements = () => (nextSeg || []).concat(psGroup(open)).flatMap((w) => w.split(",")).map((w) => w.trim()).filter(Boolean).map((w) => [w, w]);
  const path0 = get("path", "literalpath", "lp", "pspath", "filepath", "fullname").concat(at(0));
  if (!path0.length && open && p !== "copy-item") path0.push(...exprPath());
  const dry = named.whatif ? !/^\$?false$/i.test(named.whatif.text || "") : !!named.wi; // (1.52: -WhatIf does nothing)
  // (1.52, removedFolders) only / except: a remover's and a mover's own filters
  const filters = () => { const only = get("include", "filter", "fi").concat(named.i && named.i.i !== undefined ? split([words[named.i.i], words[named.i.i]]) : []).map((n) => n[0]); return { only: only.length ? only : null, except: get("exclude").map((n) => n[0]) }; };
  if (p === "remove-item") {
    // (1.52, removedFolders) deep: with -Recurse, or a word that may hold it
    const deep = !dry && (Object.entries(named).some(([n, v]) => "recurse".startsWith(n) && !/^\$?false$/i.test(v.text || "")) || words.slice(k + 1).some((w) => /^@[A-Za-z_]/.test(w))); // (@name: switches a table holds)
    const below = get("include").map((n) => n[0]); // (with -Recurse: each such name at any depth below a folder it is given — run for real, 5.1 and 7)
    if (path0.length) ops.push({ op: "replace", paths: path0, deep, below, ...filters() }); else piped("replace", false, deep, below);
    // (1.50) with -Recurse, the names its own filter takes in every folder below the ones it is given
    const names = Object.keys(named).some((n) => "recurse".startsWith(n)) ? get("include", "filter", "fi") : [];
    // — read by the text alone, as a listing of them is (each name in each folder and at any depth below it: no file-system read;
    // past PRODUCED_PAIRS pairs, or PRODUCED_ALL in the command, any name — shellOpActions' `produced`)
    // (a folder a command's output names — `(Get-Location)` —: any folder)
    const dirs = path0.length ? path0 : words.openParen ? [[SHELL_ANY, SHELL_ANY]] : [];
    if (names.length && dirs.length) ops.push({ op: "replace", more: "text", paths: [], produced: { dirs: dirs.map((d) => d[0]), names: names.map((n) => n[0]) } });
  }
  else if (["set-content", "add-content", "clear-content", "out-file", "tee-object", "export-csv", "export-clixml"].includes(p)) {
    if (path0.length) ops.push({ op: "write", paths: path0 }); else piped("write", !p.endsWith("-content")); // (1.49: the others take no path from the pipe — a report)
  } else if (p === "new-item") {
    const names = get("name");
    let items = path0.length ? path0 : names.length ? [[".", "."]] : [];
    if (names.length) items = items.flatMap((d) => names.map((n) => [d[0] + "/" + n[0], d[1] + "/" + n[1]]));
    if (items.length) ops.push({ op: "write", paths: items });
    if (/symbolic|junction|hard/i.test(get("itemtype", "type").map((x) => x[0]).join(" "))) { const t = get("value", "target"); if (t.length) ops.push({ op: "link", paths: t }); }
  } else if (p === "copy-item" || p === "move-item") {
    const dest = get("destination").concat(at(1));
    if (!dest.length && open && pos.length === 1) dest.push(...exprPath());
    const recursive = p === "move-item" || Object.keys(named).some((n) => n === "r" || (n.length >= 3 && "recurse".startsWith(n)));
    if (p === "move-item") { if (path0.length) ops.push({ op: "replace", paths: path0, deep: !dry, ...filters() }); else piped("replace", false, !dry); }
    if (dest.length) ops.push({ op: "write", paths: dest }, { op: "into", paths: dest, sources: path0.length ? path0 : [["*", "*"]], recursive });
  } else if (p === "rename-item") {
    const nn = get("newname").concat(at(1));
    if (path0.length) ops.push({ op: "replace", paths: path0, deep: !dry }); else piped("replace", false, !dry);
    for (const src of path0.length ? path0 : [["", ""]]) {
      const d0 = dirPart(src[0]), d1 = dirPart(src[1]);
      for (const n of nn) ops.push({ op: "write", paths: [[d0 + n[0], d1 + n[1]]] });
    }
  } else if (p === "expand-archive") {
    const d = get("destinationpath").concat(at(1));
    if (d.length) ops.push({ op: "into", paths: d, archive: true });
  }
  return ops;
}
// [IO.File]:: / [IO.Directory]:: methods (PowerShell): their arguments are the next simple command (`('.specs/roadmap.json', '{}')`).
function netFileOps(m, nextSeg) {
  const args = nextSeg ? nextSeg.join(" ").split(",").map((x) => x.trim()).filter(Boolean).map((x) => [x, x]) : [];
  const kind = m[1].toLowerCase(), meth = m[2].toLowerCase();
  if (!args.length) return [];
  if (meth === "delete") return [{ op: "replace", paths: [args[0]], deep: kind === "directory" }];
  if (meth === "move") return [{ op: "replace", paths: [args[0]], deep: kind === "directory" }].concat(args[1] ? [{ op: "write", paths: [args[1]] }, { op: "into", paths: [args[1]], sources: [args[0]], recursive: true }] : []);
  if (meth === "copy") return args[1] ? [{ op: "write", paths: [args[1]] }] : [];
  if (meth === "replace") return [{ op: "replace", paths: [args[0]] }].concat(args[1] ? [{ op: "write", paths: args.slice(1, 3) }] : []);
  if (meth === "createsymboliclink") return [{ op: "write", paths: [args[0]] }].concat(args[1] ? [{ op: "link", paths: [args[1]] }] : []);
  if (/^(?:write|append|create|open|set|encrypt|decrypt)/.test(meth) && kind === "file") return [{ op: "write", paths: [args[0]] }];
  if (/^(?:read|exists|get|enumerate)/.test(meth)) return [];
  return [{ op: "unknown", paths: args }];
}
// One file operation → the approval guard's actions ([] = none): a guarded file written, removed, replaced or received (its setting —
// roadmap, state, observed), .specs/ itself removed or moved away (roadmap), any other glob / folder / variable write or removal that may
// reach them (setting "specs"), a link made to .specs/ or under it ("link"), an unknown program run on them (unreadable "specs-arg").
// What stays allowed: reading, writing a spec document (no guarded name), anything inside an .execution/ folder but the observed log,
// a lock file.
const shellDown = (setting, extra) => Object.assign({ kind: "guard-down", setting, source: "shell" }, extra || {});
const shellHit = (h) => shellDown(h.setting, h.setting === "roadmap" ? {} : { feature: h.feature || null });
// dev-guardian's own: its launcher / baseline written, replaced, received, linked to or handed to an unknown program (guardianFile — an
// action ADDED to the path's other reading, never one in its place: shellPathFacts), its baseline folder replaced, removed or filled as a
// whole (guardianHit — review 9: `.guardian/` as a destination went unguarded). Counted only while a check runs the gate (1.30).
const guardianFolderDown = () => shellDown("guardian-baseline");
const guardianDowns = (f) => (f.guardianFile ? [shellHit(f.guardianFile)] : f.guardianHit ? [guardianFolderDown()] : []);
// (review 2, R2-PRE-01 / 02) a reading 1.51 ADDED, run on bounds of its own as large as the reading's — the work (a cd folder or a value
// read again), the produced pairs — and no file-system read (8.3 names by their rule): the command's left as they were; past its own
// work bound, too long (refused)
function ownWork(ctx, fn) {
  if (!ctx) return fn();
  const keep = { work: ctx.work, workOut: ctx.workOut, tooLong: ctx.tooLong, produced: ctx.produced, disk: ctx.disk, moreDisk: ctx.moreDisk };
  Object.assign(ctx, { work: 0, workOut: false, produced: 0, disk: null, moreDisk: null });
  try { return fn(); } finally { const past = ctx.workOut; Object.assign(ctx, keep); if (past && !ctx.workOut) { ctx.workOut = true; if (!ctx.tooLong) ctx.tooLong = "total"; } }
}
// (review 2, R2-PRE-02) A product — find's starts × names, a listing's folders × filters (o.cross: { dirs, names }) — each pair read as `d/n`
// and `d/ANY/n`, folder by folder, as 1.50 read it. Folders whose paths read alike are read once, the first of them: the same text before
// their last name (key — each of its folders `.`, `..` or plain), that name plain (ASCII letters, digits and `_ . + -`, one dot first at
// most, no dot last; never .specs, .guardian, .execution or .git — no `~`: no 8.3 alias), a cd folder with no such folder, wildcard,
// variable, brace or `~` either, and no name an 8.3 alias where Windows reads it (each such path spends a file-system read). The others
// are charged the first's work: the command's read is 1.50's. Past FIND_PAIRS pairs of the folders read, both more than one, any name
// (refused). A reading 1.51 ADDED (o.added) runs on bounds of its own (ownWork)
const crossSeg = (g) => /^\.?[A-Za-z0-9_](?:[A-Za-z0-9_.+-]*[A-Za-z0-9_+-])?$/.test(g) && !/^\.(?:specs|guardian|execution|git)$/i.test(g);
const crossCwd = (t) => !/[*?[\u0001\u0002$%`~{}]/.test(t) && !t.split(/[\\/]+/).some((g) => /^\.(?:specs|guardian|execution|git)$/i.test(g.replace(/[. ]+$/, "")));
function crossActions(o, mode, ctx) {
  const { dirs, names } = o.cross, out = [], cwd = ctx && typeof ctx.cwd === "string" ? ctx.cwd : "";
  const flat = crossCwd(cwd) && !(ctx && ctx.win && names.some(mayShortName));
  const keyOf = (d0) => {
    const d = d0.replace(/\/+$/, ""), j = d.lastIndexOf("/") + 1, key = d.slice(0, j);
    if (!flat || !crossSeg(d.slice(j))) return null;
    return key.replace(/^(?:[A-Za-z]:)?\//, "").split("/").slice(0, -1).every((g) => g === "." || g === ".." || crossSeg(g)) ? key : null;
  };
  const keys = dirs.map(keyOf), reads = new Set(keys.filter((k) => k !== null)).size + keys.filter((k) => k === null).length;
  // (past the bound one folder is enough: any name below it is refused, whatever the folder)
  const over = reads > 1 && names.length > 1 && reads * names.length > FIND_PAIRS, first = new Map();
  if (over) return shellOpActions({ op: o.op, more: o.more, paths: [[dirs[0] + "/" + SHELL_ANY + "/*", dirs[0] + "/" + SHELL_ANY + "/*"]] }, mode, ctx);
  const read = () => {
    for (const [i, d] of dirs.entries()) {
      const key = keys[i];
      if (key !== null && first.has(key)) { if (ctx && !o.added) shellWork(ctx, first.get(key)); continue; }
      const w0 = ctx ? ctx.work || 0 : 0;
      for (const a of shellOpActions({ op: o.op, more: o.more, paths: names.flatMap((n) => [[d + "/" + n, d + "/" + n], [d + "/" + SHELL_ANY + "/" + n, d + "/" + SHELL_ANY + "/" + n]]) }, mode, ctx)) out.push(a);
      if (key !== null) first.set(key, (ctx ? ctx.work || 0 : 0) - w0);
    }
    return out;
  };
  return o.added ? ownWork(ctx, read) : read();
}
function shellOpActions(o, mode, ctx) {
  // (1.48, review 2) a reading ADDED to the one before (`more`) asks the file system out of a bound of its own (ctx.moreDisk): out of the
  // command's it took what a later path needed — 8 xcopies, then a path through a link to .specs/. The same ctx, never a clone (tooLong)
  const bound = o.more === "text" ? null : ctx && ctx.moreDisk;
  if (o.more && ctx && ctx.disk !== bound) {
    const own = ctx.disk;
    ctx.disk = bound;
    try { return shellOpActions(o, mode, ctx); } finally { ctx.disk = own; }
  }
  // (1.50) a filter's names in each folder and at any depth below it (a remover's own, a listing's split list): PRODUCED_PAIRS a statement,
  // PRODUCED_ALL a command (ctx.produced, the pairs read so far) — past either, any name in each folder (review 2, R2-GUARD-02)
  if (o.produced) {
    const { dirs, names } = o.produced, n = dirs.length * names.length;
    const each = n > PRODUCED_PAIRS || (ctx && (ctx.produced || 0) + n > PRODUCED_ALL) ? ["*"] : names;
    if (ctx) ctx.produced = (ctx.produced || 0) + dirs.length * each.length;
    return shellOpActions({ op: o.op, more: o.more, paths: [dirs.flatMap((d) => each.flatMap((f) => [d + "/" + f, d + "/" + SHELL_ANY + "/" + f]))] }, mode, ctx);
  }
  if (o.cross) return crossActions(o, mode, ctx); // (review 2, R2-PRE-02)
  const out = [];
  if (o.op === "pathspec") return gitPathspecActions(o, mode, ctx); // (1.45) git's pathspecs, as git reads them
  if (o.op === "maybe-git") {
    // (FX1; FX2, R2G-5) git held in what the command defines: a git writer read so is uncertain — it covers (its -C, its options, its
    // pathspecs may be anywhere in the value: `G="git -C .."; $G restore …`). name: a name the command defines (ctx.defs); args: the
    // command names git; var: the variable's value (a scalar, an array's elements — `${G[@]}`) holds a git word and, with the words after
    // it, makes a git writer — or it is out of sight (unassigned, a substitution, marked unseen) and a writer word follows it. A value
    // that is another program (`G=echo`) runs no git.
    let git = false;
    if (o.kind === "name") git = !!(ctx && ctx.defs && ctx.defs.has(o.name));
    else if (o.kind === "args") git = !!(ctx && ctx.gitWord);
    else {
      const vars = (ctx && ctx.vars) || {}, arrays = (ctx && ctx.arrays) || {};
      git = o.vias.some((v) => {
        const nm = v.subst ? null : (/^(?:\$\{?(?:env:)?([A-Za-z_]\w*)(?:\[[^\]]*\])?\}?|%([A-Za-z_]\w*)%)$/i.exec(String(v.via)) || []).slice(1).find(Boolean);
        const name = nm ? nm.toLowerCase() : null;
        const value = !name || (ctx && ctx.workOut) ? null : own(arrays, name) ? String(arrays[name]) : own(vars, name) ? String(vars[name]) : null;
        const vw = value === null ? [] : value.split(SHELL_VAR).join(" ").trim().split(/\s+/).filter(Boolean);
        if (vw.some((w) => isGitWord(w))) {
          const gw = vw.concat(v.rest);
          const g = programAt(gw, gw);
          return g >= 0 && approvalProgram(gw[g]) === "git" && !!gitPathspecs(gw, g, mode);
        }
        return (value === null || value.includes(SHELL_VAR) || !!(ctx && ctx.unseen && ctx.unseen.has(name))) && o.writer;
      });
    }
    if (!git) return out;
    return shellOpActions({ op: "git", paths: o.targets.map((t) => [t, t]) }, mode, ctx).concat([shellDown("specs")]);
  }
  if (o.op === "piped") {
    const listed = shellProducedPaths(o.producer, o.alt), also = (listed.self || []).concat(listed.matched || [], mode === "ps" ? psStrings(o.producer) : []);
    if (also.length) out.push(...shellOpActions({ op: o.kind, paths: [also], more: "text" }, mode, ctx));
    if (listed.produced) out.push(...shellOpActions({ op: o.kind, paths: [], more: "text", produced: listed.produced }, mode, ctx));
    // (review 2, R2-PRE-02) each folder with each name (1.50's), and the names find's tests add on a budget of their own: crossActions
    if (listed.cross) out.push(...crossActions({ op: o.kind, cross: listed.cross }, mode, ctx));
    if (listed.crossMore) out.push(...crossActions({ op: o.kind, more: "text", added: true, cross: listed.crossMore }, mode, ctx));
    for (const t of listed) out.push(...shellOpActions({ op: o.kind, paths: [[t, t]] }, mode, ctx));
    if (mode === "ps" && listed.below && !o.report) out.push(...shellOpActions({ op: "under", paths: [listed.below] }, mode, ctx));
    if ((mode === "ps" || listed.allNames) && listed.all && o.kind === "replace") out.push(...shellOpActions({ op: "under", kind: "replace", late: true, paths: [listed.all] }, mode, ctx));
    // (review 1, R1-PRE-04) every file find lists below a folder, written in place (sed -i, truncate, …): written in every folder below
    // (review 2, R2-PS-06) and every item a PowerShell listing with no filter hands a cmdlet that writes or empties the paths it is given
    // (Set-Content, Add-Content, Clear-Content — not a report's file: o.report): a recursive one's in every folder below, as find's (asked
    // at the decision's end, after the parent's); any other's, each name in each folder it lists (by the text alone)
    const psw = mode === "ps" && !o.report && listed.all && o.kind === "write";
    if ((listed.deep || (psw && listed.below)) && listed.all && o.kind === "write") out.push(...shellOpActions({ op: "under", kind: "write", late: true, paths: [listed.all] }, mode, ctx));
    else if (psw) out.push(...shellOpActions({ op: "write", more: "text", paths: [listed.all] }, mode, ctx));
    const pathLists = [listed]; // (review 3, R3-PS-03: the listings whose -Path folders a writer in place is read on, below)
    // (1.51, review 1 R1-PRE-03) find's path test with a wildcard: the names below its folder (asked at the decision's end, after the parent's)
    if (listed.under && !o.report) out.push(...shellOpActions({ op: "under", kind: o.kind, late: true, paths: [listed.under] }, mode, ctx));
    if (listed.underAny && !o.report) out.push(...shellOpActions({ op: o.kind, paths: [[SHELL_ANY + "/*", SHELL_ANY + "/*"]] }, mode, ctx)); // (review 2, R2-PRE-02)
    // (1.51) a listing's own -Filter once more as Windows' file search reads it (Windows PowerShell's: an 8.3 alias too) — ADDED, by the text
    if (mode === "ps" && listed.fsFiltered) out.push(...shellOpActions({ op: o.kind, more: "text", paths: [listed.fsFiltered] }, "cmd", ctx));
    // (review 2, R2-GUARD-03) a listing whose list goes on over lines (`Get-ChildItem .specs,⏎dist | …` — the pipe takes its last line):
    // read whole once more, by the text alone
    // (1.51) and a listing whose ( … ) folder has its parameters after the `)` (contOf), read as one command — by the text alone too
    for (const whole of mode === "ps" ? [psListWhole(o.producer), o.producer.contOf && psContWords(o.producer.contOf, true)] : []) {
      if (!whole || whole === o.producer) continue;
      const wl = shellProducedPaths(whole), t = [...wl, ...(wl.self || []), ...(wl.matched || [])];
      if (t.length) out.push(...shellOpActions({ op: o.kind, paths: [t], more: "text" }, mode, ctx));
      if (wl.cross) out.push(...crossActions({ op: o.kind, more: "text", cross: wl.cross }, mode, ctx));
      if (wl.crossMore) out.push(...crossActions({ op: o.kind, more: "text", added: true, cross: wl.crossMore }, mode, ctx));
      if (wl.produced) out.push(...shellOpActions({ op: o.kind, paths: [], more: "text", produced: wl.produced }, mode, ctx));
      if (wl.below && !o.report) out.push(...shellOpActions({ op: "under", late: true, paths: [wl.below] }, mode, ctx));
      if (wl.all && (o.kind === "replace" || (o.kind === "write" && !o.report && wl.below))) out.push(...shellOpActions({ op: "under", kind: o.kind, late: true, paths: [wl.all] }, mode, ctx)); // (R2-PS-06: a writer in place too)
      else if (wl.all && o.kind === "write" && !o.report) out.push(...shellOpActions({ op: "write", more: "text", paths: [wl.all] }, mode, ctx));
      if (wl.fsFiltered) out.push(...shellOpActions({ op: o.kind, more: "text", paths: [wl.fsFiltered] }, "cmd", ctx)); // (1.51) the same, whole
      pathLists.push(wl);
    }
    // (review 3, R3-PS-03) the folders a listing's -Path names (a filter above, as since review 1), written in place: read as the same folders
    // given by position — ADDED after every reading above, the whole list's too
    for (const l of mode === "ps" && !o.report && o.kind === "write" ? pathLists : []) if (l.pathAll) out.push(...shellOpActions(l.pathDeep ? { op: "under", kind: "write", late: true, paths: [l.pathAll] } : { op: "write", more: "text", paths: [l.pathAll] }, mode, ctx));
    // (review 2, R2-PRE-01) find's -d / -depth with no value, -D with its own, `.` its start where it names none: the listing read once
    // more so — ADDED after it, on a budget of its own, no file-system read (ownWork)
    if (listed.alt) for (const a of ownWork(ctx, () => shellOpActions({ ...o, alt: true }, mode, ctx))) out.push(a);
    return out;
  }
  if (o.op === "under") {
    // (1.48) a name deleted in every folder below one that may hold .specs/: read as that name written in .specs/ and in any folder of it
    // (a write's reading: only a name that is — or may be — a guarded file's counts, whatever else the delete takes there; an 8.3 name by
    // its rule alone — no `disk`: the reads the command may make are its own paths')
    // (1.50) kind: what is done to it (PowerShell's remover takes a folder of that name whole); a folder a wildcard names: as it is written,
    // and the one above it
    for (const t of new Set(o.paths.flat())) {
      const v = shellVarText(t, ctx && ctx.vars, ctx, true), dir = dirPart(v), name = v.slice(dir.length), wild = dir.search(/[*?[]/);
      const whole = shellHoldsSpecs(dir, ctx), at = wild < 0 || whole === true ? whole : shellHoldsSpecs(dirPart(dir.slice(0, wild)), ctx);
      const got = at && shellOpActions({ op: o.kind || "write", paths: [[".specs/" + name, ".specs/" + SHELL_ANY + "/" + name]] }, "cmd", ctx && { win: ctx.win, base: ctx.base });
      // (1.49) a folder for the file system to tell: kept for the decision's end (ctx.later), SHORT_DISK_PATHS of them; past that, it may
      // (1.50, review 3: R3-GUARD-03) a reading 1.50 ADDED (more, late) keeps its own (ctx.laterMore), asked after the parent's — and in
      // the hook after every project's: a folder of its own that never answers held a refusal 1.49 gave (a dead link, then a sibling's)
      if (!got || !got.length) continue;
      const lm = ((o.more || o.late) && ctx.laterMore) || ctx.later;
      if (at !== true && lm.has(at)) lm.get(at).push(...got);
      else if (at === true || lm.size >= SHORT_DISK_PATHS) out.push(...got);
      else lm.set(at, got);
    }
    return out;
  }
  for (const pr of o.paths || []) {
    for (const f of [...new Set(pr)].flatMap((t) => shellPathReadings(t, mode, ctx, o.op === "replace"))) {
      if (o.op === "write") {
        if (f.guarded) out.push(shellHit(f.guarded));
        else if (f.may) out.push(shellDown("specs"));
        out.push(...guardianDowns(f));
      } else if (o.op === "replace" || o.op === "git") {
        const h = f.guarded || (o.op === "git" && !f.wild ? approvalGuardedDir(f.text) : null);
        if (h) out.push(shellHit(h));
        else if (f.dir && !f.wild) out.push(shellDown("roadmap"));
        else if (f.specs >= 0 && !f.execution && !f.lock && (f.may || f.folder || f.dir)) out.push(shellDown("specs"));
        out.push(...guardianDowns(f));
      } else if (o.op === "into") {
        // (a destination that reads as a file — an extension, no glob — is the write above, not a folder receiving files)
        // .specs/ or a folder under it; or dev-guardian's .guardian/ itself (its baseline.json lands directly in it)
        const specsDest = f.specs >= 0 || f.dir;
        if ((!specsDest && !f.guardianSelf) || f.execution || (!f.folder && !f.wild && !/[\\/]$/.test(pr[0]))) continue;
        if (o.archive) { out.push(specsDest ? shellDown("specs") : guardianFolderDown()); continue; }
        for (const sp of o.sources || []) {
          const base = trimSlashEnd(shellVarText(sp[0], ctx && ctx.vars, ctx, true));
          const names = [base.replace(/^[\s\S]*[\\/]/, "") || "*"], asFolder = !!o.contents && shellPathFacts(base, mode).folder;
          // xcopy / robocopy / rsync copy a folder's CONTENTS — (1.49) whatever its name, where the command says it is one: a separator after
          // it, xcopy's /s /e (that reading by its text alone: no file-system read a later path needs)
          if (o.contents && (asFolder || /[\\/]$/.test(sp[0]) || (o.native && o.recursive && !RE_SHELL_WILD.test(base)))) names.push("*");
          // (the destination's reading already holds its cd; Windows' reading of the name landing there — BASELI~1.JSO — too)
          const into = ctx ? { win: ctx.win, base: ctx.base, disk: ctx.disk } : null;
          for (const [n, name] of names.entries()) {
            // (native, 1.48: a Windows program reads its own wildcards — a leading one takes a dotfile, whatever shell started it)
            const modes = o.native && mode === "bash" && RE_SHELL_WILD.test(name) ? ["bash", "cmd"] : [mode];
            const disk = into && (n && !asFolder ? null : into.disk);
            for (const sf of modes.flatMap((m) => shellPathReadings(f.text + "/" + name, m, into && { ...into, disk: disk && m !== mode ? ctx.moreDisk : disk }))) {
              // (the destination is read again for each reading of each name: it counts toward the command's read, as a cd folder does)
              if (!shellWork(ctx, f.text.length + 1)) return out;
              if (sf.guarded) out.push(shellHit(sf.guarded));
              else if (specsDest && (sf.may || (o.recursive && sf.folder))) out.push(shellDown("specs"));
              if (sf.guardianFile) out.push(shellHit(sf.guardianFile));
              else if (!specsDest && sf.guardianHit) out.push(guardianFolderDown());
            }
          }
        }
      } else if (o.op === "link") {
        // a link made to .specs/ or under it, or to one of the files the guard stands on
        if (f.specs >= 0 || f.guarded) out.push(shellDown("link"));
        out.push(...guardianDowns(f));
      } else if (o.op === "unknown") {
        // (dev-guardian's launcher / baseline: their own guard-down — never "unreadable" for them alone, so nothing asks without the check)
        if (f.guarded || f.dir || f.may || (!f.wild && f.name)) out.push({ kind: "unreadable", why: "specs-arg", source: "shell" });
        out.push(...guardianDowns(f));
      }
    }
  }
  return out;
}
// ---- (1.52) the folders a command takes whole ------------------------------------------------------------------------------------
// A folder removed, moved or mirrored over takes the .specs/ it holds, and no word of the command names it. Read apart from everything
// above, and after it: the command once more, as the second reading takes it (own: what a child shell sets stays in it), each word with the
// folder variables put in (wholeHere), the loops' values (foldTexts), Bash's braces, where each cd goes (wholeCd) — and, of every operation
// that takes a folder with what it holds (deep), that folder. removedFolders reads the text alone, once a command, and knows no project;
// wholeTakes says whether one of the folders is a given project's or one above it, by its text, then by its real path; wholeProjects finds
// the projects they hold on the disk (the hook: a session whose own folder has none). Its bounds are its own: WHOLE_TEXTS path texts a
// command, the tracking's work — past one, the session's guarded project refuses.
const WHOLE_TEXTS = 16384, FOLD_TEXTS = 4096, FOLD_WORK = 262144, WHOLE_FOLDERS = 256, WHOLE_READS = 2048, FIND_STEPS = 262144;
const RE_AWAY = /^(?:docker|podman|nerdctl|docker-compose|podman-compose|kubectl|oc|ssh|plink|lxc|multipass|vagrant|adb)$/;
const RE_PACKAGE_RUN = /^(?:\S+ )*(?:npm|pnpm|yarn|bun)(?: (?!(?:exec|dlx|x)(?= |$))\S+)*$/;
const RE_SAME_SHELL = /^(?:eval|source|\.|iex|invoke-expression)$/;
function removedFolders(command, mode, base, win = process.platform === "win32") {
  const text = String(command == null ? "" : command), from = typeof base === "string" && base.trim() ? gitPosix(base.trim(), win) : "";
  if (!gitAbs(from) || !(wholeCommandMayBe(text) || approvalEncodedMayBe(text, wholeCommandMayBe))) return null;
  const W = { folders: new Map(), left: WHOLE_TEXTS, work: FOLD_WORK, over: null, dots: false, lost: [], lists: new Map(), win, from };
  const ctx = { vars: Object.create(null), cwd: "", win, base, disk: null, moreDisk: null, later: null, laterMore: null, project: null, own: true, kidAt: 0, wholes: W };
  // (past the read limit: only a command there that starts with such an operation — a long text that names one is a document)
  if (text.length > APPROVAL_COMMAND_MAX && folderOpStarts(text.slice(APPROVAL_COMMAND_MAX - 64), mode === "ps")) W.over = "length";
  shellApprovalActions(text.slice(0, APPROVAL_COMMAND_MAX), "deny", 0, mode, {}, ctx);
  if (ctx.tooLong && !W.over) W.over = ctx.tooLong;
  return W.folders.size || W.dots || W.lost.length || W.over ? W : null;
}
// where the command is, absolute (SHELL_VAR: after a cd that could not be followed), and a text with the folder variables every shell holds
// put in — that folder, the home folder —, where the command sets none of that name
const wholeAt = (ctx) => (ctx.lost ? SHELL_VAR : ctx.cwd ? gitJoin(ctx.wholes.from, ctx.cwd, ctx.win) : ctx.wholes.from);
// (the home folder: not this user's in a script wsl, or another user's shell, runs)
const homeOf = (ctx) => (ctx.afar ? SHELL_VAR : os.homedir());
const RE_PWD_PATH = /\$\{?PWD\}?\.(?:Provider)?Path\b/gi, RE_TRIM_REF = /\$\{([A-Za-z_]\w*)%{1,2}\/\}/g, RE_ELSE_REF = /\$\{([A-Za-z_]\w*):?[-=]([^{}]+)\}/g;
const isHere = (k) => /^(?:pwd|oldpwd|home|userprofile)$/.test(k);
function wholeHere(w, ctx) {
  const s = String(w), has = (k) => own(ctx.vars, k) || (ctx.unseen && ctx.unseen.has(k));
  if (!/[$%]/.test(s)) return s;
  // (`${d%/}`: the same folder; `${X:-dist}`: what it is where the command sets no X)
  return s.replace(RE_PWD_PATH, () => "$PWD").replace(RE_TRIM_REF, (m, n) => "${" + n + "}").replace(RE_ELSE_REF, (m, n, d) => (has(n.toLowerCase()) || isHere(n.toLowerCase()) ? "${" + n + "}" : d)).replace(RE_SHELL_VAR_REF, (m, a, b, c) => {
    const k = String(a || b || c || "").toLowerCase();
    if (!k || has(k)) return m;
    if (k === "oldpwd") return ctx.prev ? wholeAt({ ...ctx.prev, wholes: ctx.wholes, win: ctx.win }) : m;
    return k === "pwd" || (c && k === "cd") ? wholeAt(ctx) : isHere(k) ? homeOf(ctx) : m;
  });
}
// A simple command's words so, each substitution's output in its place where it is known (seg.whole: the folder it runs in, a variable).
// Bash: an unquoted variable or an array's elements as the words they are, what `+=` adds put after what the name held. PowerShell: the ( … )
// the words end at put in as text (psParts) and the words after it. A word that is nothing known at all stays empty, as the reading above
// has it. track: an assignment as `name = value`, for what it sets alone (shellTrack) — the command at its right side still runs.
const RE_BASH_ARRAY = /^\$\{([A-Za-z_]\w*)\[[@*]\]\}$/, RE_BASH_VAR = /^\$(?:\{([A-Za-z_]\w*)\}|([A-Za-z_]\w*))$/;
const RE_PS_INLINE = /^(?:cd|chdir|pushd|sl|set-location|push-location|test-path|robocopy|xcopy|get-childitem|gci|ls|dir)$/;
function wholeWords(words, mode, ctx, next) {
  const quoted = new Set(words.quoted || []), subst = new Set(words.subst || []), rw = words.raw || words, set = (w, q) => ({ w, r: w, q, s: false });
  const put = (w, i) => { const t = wholeHere(words.whole && words.whole.has(i) ? words.whole.get(i) : w, ctx); return t === SHELL_VAR ? "" : t; };
  let list = words.map((w, i) => ({ w: put(w, i), r: put(rw[i], i), q: quoted.has(i), s: subst.has(i) })), done = false, track = null;
  if (mode === "ps") {
    const a = psWholeSet(words, list, ctx, next), k = programAt(words, rw), p = k >= 0 ? approvalProgram(words[k]) : "";
    if (a) track = a.map((w, i) => set(w, i === 2 && !w.includes(SHELL_VAR)));
    else if (words.openParen && k >= 0 && (PS_FILE_CMDLETS.has(PS_FILE_ALIASES[p] || p) || RE_PS_INLINE.test(p) || RE_PRINTS_PATHS.test(p))) { list = psParts(words, 0, ctx, 0).map((x, i) => (i < words.length - 1 ? list[i] : { ...x, r: x.w, s: false })); done = true; }
  } else if (mode === "bash") {
    const from = list.findIndex((x) => !RE_BASH_GROUP_WORD.test(x.w));
    if (from > 0 && /^[A-Za-z_]\w*\+?=/.test(list[from].w)) list = list.slice(from);
    list = list.flatMap((x) => {
      const add = /^([A-Za-z_]\w*)\+=([\s\S]*)$/.exec(x.w), n = add && add[1].toLowerCase(), m = RE_BASH_ARRAY.exec(x.w), v = !x.q && RE_BASH_VAR.exec(x.w), k = String((m && m[1]) || (v && (v[1] || v[2])) || "").toLowerCase();
      if (add) return [{ ...x, w: add[1] + "=" + (own(ctx.vars, n) && !(ctx.arrays && own(ctx.arrays, n)) ? ctx.vars[n] : "") + add[2], more: true }];
      const t = m ? ctx.arrays && own(ctx.arrays, k) && ctx.arrays[k] : v && own(ctx.vars, k) ? ctx.vars[k] : null;
      return !t || t.includes(SHELL_VAR) || !shellBuilt(ctx, t.length) || !shellWork(ctx, t.length) ? [x] : t.split(/\s+/).filter(Boolean).map((w) => set(wholeHere(w, ctx), false));
    });
  }
  if (mode === "bash") { // (xargs' own placeholder, `-I %`: read as `{}` — in a switch of the command's it stays)
    const x = list.findIndex((e) => /^(?:xargs|parallel)$/.test(approvalProgram(e.w))), k = x < 0 ? -1 : programAt(list.map((e) => e.w), list.map((e) => e.r));
    for (let i = x + 1; x >= 0 && i < (k > x ? k : list.length); i++) {
      const m = /^(-I|--replace=)([\s\S]*)$/.exec(list[i].w), v = m ? m[2] || (m[1] === "-I" && list[i + 1] ? list[i + 1].w : "") : "";
      if (!v || v === "{}") continue;
      list = list.map((e, j) => (j < i || (e.w[0] === "-" && j !== i) ? e : { ...e, w: e.w.split(v).join("{}"), r: e.r.split(v).join("{}") }));
      break;
    }
  }
  if (mode === "cmd") { // (cmd.exe's `start`, with its title and switches: the command it starts)
    const i = list.findIndex((x) => x.w && !/^(?:do|@)$/i.test(x.w));
    let j = i + 1;
    if (i >= 0 && /^@?start$/i.test(list[i].w)) { if (j < list.length && list[j].q) j++; while (j < list.length && /^\/[a-z]+$/i.test(list[j].w)) j += /^\/d$/i.test(list[j].w) ? 2 : 1; list.splice(i, Math.min(j, list.length) - i); }
  }
  if (mode !== "bash") { // (PowerShell's and cmd.exe's `cd..`, `cd\`)
    const i = list.findIndex((x) => x.w && !/^(?:do|@)$/i.test(x.w)), m = i >= 0 && /^(@?(?:cd|chdir))([\\/.][\s\S]*)$/i.exec(list[i].w);
    if (m) list.splice(i, 1, set(m[1], false), set(m[2], true));
  }
  const make = (l, o) => Object.assign([], words, { length: 0 }, l.map((x) => x.w), { raw: l.map((x) => x.r), quoted: l.flatMap((x, i) => (x.q ? [i] : [])), subst: l.flatMap((x, i) => (x.s && (!x.w || x.w.includes(SHELL_VAR)) ? [i] : [])), here: true }, o);
  const alone = { openParen: false, cont: null, listNext: null, listPrev: null };
  return make(list, { ...(done ? alone : {}), arrayMore: list.some((x) => x.more), track: track && make(track, alone) });
}
// The words of a PowerShell simple command from word i on, each { w, q } — w its text, q: a literal —, the ( … ) it opens as one, what stands
// after it behind that: a literal or a variable, a list of them, texts joined by `+`, the folder it runs in, a path Join-Path puts together or
// a cmdlet hands back. SHELL_VAR: any other expression, any other command's output, a method's
function psParts(seg0, i, ctx, deep) {
  const seg = seg0.listNext && !seg0.openParen ? psListWhole(seg0) : seg0, q = new Set(seg.quoted || []), out = [];
  for (; i < seg.length; i++) { const w = wholeHere(seg.whole && seg.whole.has(i) ? seg.whole.get(i) : seg[i], ctx), last = out[out.length - 1]; if (last && (last.w.endsWith(",") || w[0] === ",")) { last.w += w; last.q = last.q || q.has(i); } else out.push({ w, q: q.has(i) }); }
  if (!seg.openParen) return out;
  const last = out[out.length - 1], open = last && !last.q ? last.w : null;
  if (open && /^[$[].*[.:]\w+$/.test(open)) last.w = SHELL_VAR; // (a method)
  else {
    const name = open && /^(-[A-Za-z]+:)@?$/.exec(open);
    if (name) last.w = name[1]; else if (open !== null && RE_PS_GROUP_HEAD.test(open)) out.pop();
    const t = deep > 8 ? SHELL_VAR : psGroupText(seg, ctx, deep + 1);
    if (name) last.w += t; else if (open && open.endsWith(",")) last.w += t; else out.push({ w: t, q: true });
  }
  return seg.cont && deep <= 8 ? psAfter(out, psParts(seg.cont, 0, ctx, deep + 1)) : out;
}
// (what stands after a ( … ): a member of what it gives first — a path's own, else out of sight; `..\x` is the next word)
function psAfter(out, rest) {
  if (rest[0] && !rest[0].q && /^\.[A-Za-z]\w*(?![\w\\/])/.test(rest[0].w)) { if (!/^\.(?:(?:Provider)?Path|FullName)$/i.test(rest[0].w)) out[out.length - 1].w = SHELL_VAR; rest.shift(); }
  return out.concat(rest);
}
function psGroupText(open, ctx, deep) {
  const all = psGroup(open), g = open.list[open.from];
  if (!all.length) return "";
  let end = open.from;
  for (; end < open.list.length && open.list[end].lex === open.lex && open.list[end].depth > open.depth && (end === open.from || !(open.list[end].low <= open.depth)); end++) if (open.list[end].pipeFrom || !shellWork(ctx, 1)) return SHELL_VAR;
  // (a list over several lines, each its own simple command: every element)
  if (!g.openParen && all.length > g.length && ((g.quoted || []).includes(0) || /^\$/.test(g[0] || ""))) return all.map((w) => wholeHere(w, ctx).replace(/^,|,$/g, "")).join(",");
  // (a ( … ) that starts with another one: the lexer starts at the innermost — then what stands after each)
  let parts = psParts(g, 0, ctx, deep), d = g.depth - 1;
  for (let j = open.from + 1; j < end && d > open.depth; j++) if (open.list[j].depth === d) { parts = psAfter([{ w: psWholeText(parts, ctx), q: true }], psParts(open.list[j], 0, ctx, deep)); d--; }
  return psWholeText(parts, ctx);
}
function psWholeText(parts, ctx) {
  const f = parts[0], p = f && !f.q && !/^[$\d.,~\\/\u0001]/.test(f.w) && !gitAbs(gitPosix(f.w, ctx.win)) ? approvalProgram(f.w) : "", args = parts.slice(1).filter((x) => x.q || !/^-/.test(x.w)).map((x) => x.w);
  if (!f) return "";
  if (p) return p === "join-path" ? args.join("/") || SHELL_VAR : RE_HERE_COMMAND.test(f.w) && parts.length === 1 ? wholeAt(ctx) : RE_PRINTS_PATHS.test(p) && args.length ? args.join(",") : SHELL_VAR;
  return parts.length % 2 && parts.every((x, i) => (i % 2 ? !x.q && x.w === "+" : true)) ? parts.filter((x, i) => !(i % 2)).map((x) => x.w).join("") : SHELL_VAR;
}
// A PowerShell assignment → [name, its operator, its value as text]; null: none. (`+=` on a text adds to it; on a list: an element more.)
function psWholeSet(words, list, ctx, next) {
  const m = /^(?:\[(?:[^[\]\s]|\[[^[\]\s]*\])*\])*(\$[A-Za-z_][\w:]*)(\+?=(?!=)|)([\s\S]*)$/.exec(list[0] ? list[0].w : ""), op = m && (m[2] || (m[3] ? "" : String(words[1] || "")));
  if (!m || !/^\+?=$/.test(op)) return null;
  const seg = Object.assign([], words), at = m[2] ? (m[3] ? 0 : 1) : 2, name = m[1].slice(1).replace(/^env:/i, "").toLowerCase(), lists = ctx.lists || (ctx.lists = new Set());
  if (m[2]) seg[0] = m[3];
  const array = !!words.openParen && /@$/.test(String(words[words.length - 1])), v = next && next.pipeFrom === words ? SHELL_VAR : psWholeText(psParts(seg, at, ctx, 0), ctx), many = array || v.includes(",");
  if (op === "+=") return own(ctx.vars, name) && !lists.has(name) && !many ? [m[1], "=", ctx.vars[name] + v] : [m[1], op, v];
  if (many) lists.add(name); else lists.delete(name);
  return [m[1], op, v];
}
// A loop's values (shellTrack's hold): every one, for the word that names it — with the loops outside it put in. (Bash splits what a
// variable put in, never a word as it is written: `for f in *\ *`.)
function holdWhole(key, list, add, mode, ctx) {
  const all = ctx.folds || (ctx.folds = Object.create(null)), each = [];
  for (const w of list) {
    const held = foldTexts(w.trim(), mode, ctx);
    if (held === null) { ctx.wholes.over = "texts"; return; }
    for (const h of held.length ? held : [w.trim()]) { const t = shellVarText(wholeHere(h, ctx), ctx.vars, ctx, true); for (const x of mode === "ps" ? t.split(",") : w.includes("$") ? t.split(/\s+/) : [t]) each.push(x.trim()); }
  }
  ctx.setN = (ctx.setN || 0) + 1;
  if (add && all[key]) { for (const w of each) all[key].push(w); return; }
  all[key] = each;
  if (ctx.tested) delete ctx.tested[key];
}
// A condition on a loop's item in the loop's body (`[ -f "$f" ]`, `case $d in`, `if ($_.Name -in …)`, cmd.exe's `if`), or on what a command
// in it gave: which of the items goes is out of sight from there on, so those a wildcard or a listing gave say nothing any more (foldTexts;
// `{}`: ctx.found) — names written out still do. A test that the item is there, or a folder, is none.
const RE_PS_TEST = /^-(?:not|is|isnot|[ic]?(?:eq|ne|in|notin|like|notlike|match|notmatch|contains|notcontains|gt|lt|ge|le))$/i;
const RE_PS_ITEM = /^\$[\w:]+(?:\.(?:PSIsContainer|Exists|FullName|Name|Path|PSPath))?$/i, RE_BASH_ITEM = /^(?:\$\{?\w+\}?|\{\})[\\/]*$/;
function noteTested(words, mode, ctx) {
  const was = ctx.cond, free = words.filter((w, i) => !(words.quoted || []).includes(i)), last = String(words[words.length - 1] || "");
  ctx.cond = mode === "ps" && words.openParen && /^(?:if|elseif|while|until|switch)$/i.test(last) ? last.toLowerCase() : null;
  if (!ctx.folds && !ctx.found) return;
  let part = words, test;
  if (mode === "ps") {
    const tp = approvalProgram(words[0] || "") === "test-path", args = words.slice(1).filter((w) => !/^-/.test(w));
    test = free.some((w) => RE_PS_TEST.test(w)) || /^!/.test(words[0] || "") || was === "switch" || (words.openParen && words.length === 1 && /^\$[\w:]+\.\w+(?:\.\w+)*$/.test(last)) || (was && words.length === 1 && !RE_PS_ITEM.test(words[0])) || (tp && (args.length !== 1 || !RE_PS_ITEM.test(args[0])));
  } else if (mode === "cmd") {
    const i = words.findIndex((w) => /^@?if$/i.test(w)), j = i < 0 ? -1 : cmdIfCommand(words, i);
    part = words.slice(i + 1, j < 0 ? words.length : j);
    test = i >= 0 && !(part.length === 2 && /^exist$/i.test(part[0]) && /^%%?(?:~[a-z]*)?[a-z][\\/.]*$/i.test(part[1]));
  } else {
    let i = 0, cond = false;
    for (; RE_BASH_GROUP_WORD.test(words[i]); i++) if (/^(?:if|elif|while|until|!)$/.test(words[i])) cond = true;
    const p = String(words[i] || ""), bracket = /^(?:\[\[?|test)$/.test(p), args = words.slice(i + 1).filter((w) => !/^\]\]?$/.test(w));
    test = (cond || bracket || p === "case" || /^(?:[ef]?grep|rg|diff|cmp|expr)$/.test(approvalProgram(p))) && !(bracket && (args.length === 1 || (args.length === 2 && /^-[adenrswx]$/.test(args[0]))) && RE_BASH_ITEM.test(args[args.length - 1]));
  }
  if (!test) return;
  if (ctx.found && part.some((w) => w.includes("{}"))) ctx.found = [];
  if (!ctx.folds) return;
  const names = new Set(part.flatMap((w) => (mode === "cmd" ? [...w.matchAll(/%%?(?:~[a-z]*)?([a-z])(?![\w%])/gi)].map((m) => "%" + m[1].toLowerCase()) : shellVarNames(w)))), any = (words.subst || []).length > 0 || (ctx.outs && [...names].some((n) => ctx.outs.has(n)));
  for (const k of Object.keys(ctx.folds)) if (k.startsWith(mode + ":") && (any || names.has(k.slice(mode.length + 1).replace(/^=/, "")))) (ctx.tested || (ctx.tested = Object.create(null)))[k] = true;
}
// A word with each value of the loop variables it names put in: [] where it names none, null past FOLD_TEXTS texts, or past what is left
const RE_ITEM_PATH = /\.(?:FullName|(?:Provider)?Path|PSPath|ToString\(\))/iy, RE_ITEM_NAME = /\.(?:PSChild|Base)?Name(?!\w)/iy;
function foldTexts(w, mode, ctx) {
  const parts = [];
  let at = 0;
  if (ctx.folds) for (const m of w.matchAll(mode === "cmd" ? /%%?(?:~[a-z]*)?([a-z])(?![\w%])|\$\{?([A-Za-z_]\w*)\}?/gi : RE_SHELL_VAR_REF)) {
    const n = String(m[1] || m[2] || m[3] || "").toLowerCase(), keys = mode === "cmd" && m[1] ? ["cmd:%" + n] : ["bash:" + n, "bash:=" + n, "ps:" + n, "ps:=" + n], k = n && keys.find((x) => own(ctx.folds, x));
    if (!k) continue;
    parts.push(w.slice(at, m.index), ctx.tested && ctx.tested[k] ? ctx.folds[k].filter((v) => !RE_SHELL_WILD.test(v)) : ctx.folds[k]);
    at = RE_ITEM_PATH.lastIndex = m.index + m[0].length;
    if (mode === "ps" && RE_ITEM_PATH.test(w)) at = RE_ITEM_PATH.lastIndex;
    else if (mode === "ps") { // (its name alone: the last of its path's)
      RE_ITEM_NAME.lastIndex = at;
      if (RE_ITEM_NAME.test(w)) { at = RE_ITEM_NAME.lastIndex; parts.push(parts.pop().map((v) => trimSlashEnd(v).replace(/^[\s\S]*[\\/]/, ""))); }
    }
  }
  if (!parts.length) return [];
  let list = [""];
  for (const p of parts) {
    if (typeof p === "string") list = list.map((x) => x + p);
    else if (list.length * p.length > Math.min(FOLD_TEXTS, ctx.wholes.left)) return null;
    else list = list.flatMap((x) => p.map((v) => x + v));
  }
  if ((ctx.wholes.work -= list.length) < 0) return null; // (every word's values count, whoever reads them)
  return list.map((x) => x + w.slice(at));
}
// Where a cd goes (shellTrackCd's, for this reading): home, the folder before (`cd -`), pushd's folders; a folder no text gives: lost, until
// an absolute one. What source and eval run is read (or runs a script of its own): the folder stays
function wholeCd(words, k, p, mode, ctx) {
  const was = { cwd: ctx.cwd, lost: ctx.lost }, lose = () => { ctx.cwd = ""; ctx.lost = true; };
  if (/^(?:popd|pop-location)$/.test(p)) { const d = ctx.dirs && ctx.dirs.pop(); if (d) Object.assign(ctx, d); ctx.prev = was; return; }
  if (!/^(?:cd|chdir|pushd|sl|set-location|push-location)$/.test(p)) return;
  const ti = words.findIndex((w, i) => i > k && !/^-[A-Za-z]|^--$|^\/\/?d$/i.test(w));
  if (ti < 0 && mode !== "bash") return;
  if (/^pu/.test(p)) (ctx.dirs || (ctx.dirs = [])).push(was);
  const t = ti < 0 ? "~" : words[ti], odd = mode === "ps" && words.slice(k + 1).some((w) => /^-[A-Za-z]/.test(w) && !/^-(?:path|literalpath|lp|passthru)$/i.test(w));
  const dir = shellVarText(/^~(?=$|[\\/])/.test(t) ? homeOf(ctx) + t.slice(1) : t, ctx.vars, ctx);
  if (dir === "-" && ctx.prev) Object.assign(ctx, ctx.prev);
  else if (!dir || dir === "-" || dir[0] === "~" || dir.includes(SHELL_VAR) || (words.subst || []).includes(ti) || odd) lose();
  else if (gitAbs(gitPosix(dir, ctx.win))) { ctx.cwd = dir; ctx.lost = false; }
  else if (!ctx.lost) { const cwd = cdJoin(ctx.cwd, dir); if (shellBuilt(ctx, cwd.length)) ctx.cwd = cwd; else lose(); }
  ctx.prev = was;
}
// The folders a simple command takes whole. (A variable before it, its value known: where that is the program run — `G=echo; $G rm …` —, none.)
function noteWhole(words, raw, mode, ctx, next) {
  const k = programAt(words, raw), m = mode === "ps" || mode === "cmd" ? mode : "bash";
  if (k >= 0 && approvalProgram(words[k]) === "find") { for (const [t, o] of findWhole(words, raw, k, m, ctx)) takeWhole(t, o, m, ctx); return; }
  // (a package manager's own `rm`, `remove`: a package of package.json's)
  if (RE_PACKAGE_RUN.test(words.slice(0, Math.max(k, 0)).map(approvalProgram).join(" "))) return;
  if (words.pipeFrom && words.slice(0, k + 1).some((w) => /^(?:xargs|parallel)$/.test(approvalProgram(w)))) ctx.found = listedWhole(words.pipeFrom, m, ctx); // (its {}: an item it reads)
  const ops = shellSegOps(words, raw, m, next && wholeWords(next, m, ctx));
  const known = words.map((w, i) => { const v = i < k && /^\$\{?([A-Za-z_]\w*)\}?$/.exec(w), t = v && own(ctx.vars, v[1].toLowerCase()) ? ctx.vars[v[1].toLowerCase()].trim() : ""; return t && !t.includes(SHELL_VAR) ? t : w; });
  if (known.some((w, i) => w !== words[i]) && programAt(known, known) !== k) return;
  const flag = (w) => { const held = foldTexts(w, m, ctx); return !held || (held.length ? held : [w]).some((x) => { const t = shellVarText(x, ctx.vars, ctx); return t.includes(SHELL_VAR) || t.split(/\s+/).some((y) => RE_RM_DEEP.test(y)); }); };
  const take = (t, l, o) => { takeWhole(t, l, m, ctx); for (const n of o.below || []) takeWhole(t + "/" + SHELL_ANY + "/" + n, { except: o.except }, m, ctx); };
  for (const o of ops) {
    if (o.deep === "var") o.deep = words.slice(k + 1).some((w) => RE_RM_VAR.test(w) && flag(w));
    if (o.op === "piped" && o.kind === "replace") { for (const [t, l] of listedWhole(o.producer, m, ctx)) if (!l.bare && (o.deep || l.find)) take(t, l.find && !o.deep ? { ...l, find: { ...l.find, files: true } } : l, o); }
    else if (o.op === "replace" || o.op === "whole") for (const t of new Set((o.takes || o.paths).flat())) if (o.deep || (ctx.found && itemIn(t))) take(t, o, o);
  }
}
// One of those folders, as the command names it (t0): with its loops' values, its variables, its braces and `~` put in, from where the
// command runs. o — through: what is behind a link goes (a mirror's destination, a robocopy move's source); only / except: the names the
// operation's own filters take and leave; keeps, from, moves: the folders /xd
// leaves where they are, the source, a move; links: gone through where robocopy meets one; rules, shown, pre: rsync's; all: dot names too
function takeWhole(t0, o, mode, ctx) {
  const W = ctx.wholes, win = ctx.win, held = W.over ? null : foldTexts(String(t0), mode, ctx), keeps = o.keeps && o.keeps.length ? o.keeps : null, F = o.find;
  // (robocopy's source: an extra folder it has too is gone through, not removed)
  const from = (keeps || o.shown) && o.from ? gitPosix(shellVarText(wholeHere(o.from, ctx), ctx.vars, ctx), win) : SHELL_VAR, src = from.includes(SHELL_VAR) || (ctx.lost && !gitAbs(from)) ? null : gitAbs(from) ? from : gitJoin(wholeAt(ctx), from, win);
  if (held === null) { W.over = W.over || "texts"; return; }
  // (one rule list for every source of a command: its number in the key, never its text once a source)
  const names = keeps && keeps.map((n) => gitPosix(trimSlashEnd(n), win).toLowerCase()), except = o.except && o.except.length ? o.except : null;
  const idOf = (l) => { if (l && !W.lists.has(l)) W.lists.set(l, W.lists.size + 1); return l ? W.lists.get(l) : 0; };
  for (const v0 of [String(t0), ...held]) {
    const v = shellVarText(wholeHere(v0, ctx), ctx.vars, ctx, true), alts = mode === "bash" ? braceExpand(v, 32, true) : [v];
    for (const a0 of alts.over ? alts.concat(braceAny(v, undefined, true)) : alts) {
      if (--W.left < 0 || !shellWork(ctx, ctx.cwd.length + 1)) { W.over = "texts"; return; }
      const a = /^~(?=$|[\\/])/.test(a0) ? homeOf(ctx) + a0.slice(1) : win ? a0.replace(/^[\\/]{2}[?.][\\/](?=[A-Za-z]:)/, "") : a0;
      if (!a || a.includes(SHELL_VAR) || a[0] === "~") continue;
      const at = ctx.found && itemIn(a); // (an item find or a listing hands this command)
      if (at) {
        const items = ctx.found;
        ctx.found = null;
        for (const [s, l] of items) if (l.find) takeWhole(at.pre + s, { ...l, find: { ...l.find, tail: at.tail, files: !o.deep, px: at.pre ? s : null } }, mode, ctx); else if (o.deep && (at.pre || !l.bare)) takeWhole(at.pre + s + at.post, at.tail.length ? { through: o.through } : l, mode, ctx);
        ctx.found = items;
        continue;
      }
      const x = !win ? a : (mode !== "bash" && /^[\\/](?![\\/])/.test(a) && /^[A-Za-z]:/.test(W.from) ? W.from.slice(0, 2) : "") + winPathTrim(a), abs = gitAbs(gitPosix(x, win)), dots = /^\.{1,2}(?:[\\/]+\.{1,2})*[\\/]*$/.test(x);
      // (after a cd to a folder no text gives: the folder it runs in, or one above it, may be the project's — any other name is another's)
      if (ctx.lost && !abs) { if (dots && F) W.lost.push({ find: F, px: F.px || a, x }); else if (dots) W.dots = true; continue; }
      const g = abs ? gitPosix(x, win) : gitJoin(wholeAt(ctx), x, win), j = g.lastIndexOf("/"), wild = RE_SHELL_WILD.test(x), fixed = wild ? wildFolder(g, x) : g;
      const through = !!o.through || dots || /[\\/]\.?$/.test(a), more = o.only || (o.except && o.except.length) || keeps || o.rules || o.links || o.all;
      const e = { g, x, wild, through, fixed, rest: wild ? g.slice(trimSlashEnd(fixed).length + 1) : "", up: g.slice(0, j) || "/", last: g.slice(j + 1), dot: wild && (mode !== "bash" || !!o.all || /^[.[]/.test(g.slice(j + 1))) };
      if (F) { Object.assign(e, { find: F, px: F.px || a }); W.folders.set(g + "\n" + JSON.stringify([e.px, F.f.id, F.act, F.files, F.tail]), e); continue; }
      if (more) Object.assign(e, { only: o.only || null, except, rules: o.rules && o.rules.length ? o.rules : null, shown: o.shown || null, pre: o.pre, links: !!o.links, moves: !!o.moves, src, keeps: names });
      W.folders.set(g + "\n" + through + (more ? JSON.stringify([idOf(e.only), idOf(e.except), idOf(e.keeps), idOf(e.rules), idOf(e.shown), e.pre, e.links, e.moves, e.src, e.dot]) : ""), e);
    }
  }
}
// May a name be one a wildcard takes (`*`, `?`; a `[set]`: any one character)? Case folded, a leading dot too: a superset of each shell's
const nameTakes = (p0, s0) => { const p = p0.toLowerCase(), s = s0.toLowerCase(); return p === s || globRun([...p.replace(/\[[^\]]*\]/g, "?")], [...s], "*", (x, y) => x === "?" || x === y); };
// …and does it surely (a name left out by it stays: a `[set]` says nothing sure)
const nameKeeps = (p, s) => !p.includes("[") && nameTakes(p, s);
// (one pass, back to the last star alone: no regex)
function globRun(P, S, star, same) {
  let p = 0, s = 0, back = -1, from = 0;
  while (s < S.length) {
    if (p < P.length && P[p] === star) { back = p++; from = s; } else if (p < P.length && same(P[p], S[s])) { p++; s++; } else if (back >= 0) { p = back + 1; s = ++from; } else return false;
  }
  while (p < P.length && P[p] === star) p++;
  return p === P.length;
}
// The folder before a wildcard path's first name with one (g: the path x resolved): x's own names counted from it — a folder above may have
// a bracket in its name —, g's where a `..` follows it.
function wildFolder(g, x) {
  const tail = x.slice(dirPart(x.slice(0, x.search(/[*?[\u0002]/))).length).split(/[\\/]+/).filter((n) => n && n !== "."), G = g.split("/");
  const d = tail.includes("..") ? trimSlashEnd(dirPart(g.slice(0, g.search(/[*?[\u0002]/)))) : G.slice(0, Math.max(G.length - tail.length, 1)).join("/");
  return d.includes("/") ? d : d + "/"; // (a root: "/", "C:/")
}
// What a command prints, handed on to one that takes folders whole: the folder it runs in, the paths it is given (echo, Get-Item, …), the
// items a listing lists, what find finds. Any other command's output is out of sight: nothing. → [text, the listing's filters] each
const RE_LISTING = /^(?:get-childitem|gci|ls|dir)$/;
const RE_PRINTS_PATHS = /^(?:echo|printf|print|write-output|write|get-item|gi|resolve-path|rvpa|convert-path|realpath|readlink)$/;
function listedWhole(seg0, mode, ctx, alone) {
  // (PowerShell: the last thing in a ( … ) before the pipe — a method's arguments say nothing, a command's belong to it)
  const up = mode === "ps" && !alone && ctx.segsNow ? ctx.segsNow[seg0.idx - 1] : null;
  // (… and a member of what a ( … ) gives: a path's own, else out of sight)
  if (up && up.lex === seg0.lex && up.depth > seg0.depth && seg0.length === 1 && /^\.[A-Za-z]\w*$/.test(seg0[0])) return /^\.(?:(?:Provider)?Path|FullName)$/i.test(seg0[0]) ? listedWhole(up, mode, ctx) : [];
  if (up && up.openParen && up.lex === seg0.lex && up.depth < seg0.depth) {
    const w = String(up[up.length - 1] || ""), i = programAt(up, up.raw || up), c = i >= 0 && !(up.quoted || []).includes(i) && !/^[$@.\d,-]/.test(up[i]) ? approvalProgram(up[i]) : "";
    if (/[.:]\w+$/.test(w) && /^[$.[]/.test(w)) return [];
    if (c) return listedWhole(up, mode, ctx);
  }
  const seg = mode === "ps" ? psListWhole(seg0) : seg0, words = wholeWords(seg, mode, ctx), raw = words.raw, k = programAt(words, raw), prog = k >= 0 ? approvalProgram(words[k]) : "", args = words.slice(k + 1);
  const plain = (l, o = {}) => [...new Set(l)].map((t) => [t, o]);
  if (k >= 0 && RE_HERE_COMMAND.test(seg.slice(k).join(" "))) return plain([wholeAt(ctx)]);
  if (prog === "find") return findWhole(words, raw, k, mode, ctx, true);
  // (a package manager's own `ls`: its output is no listing of this folder)
  if (words.slice(0, Math.max(k, 0)).some((w) => /^(?:npm|npx|pnpm|pnpx|yarn|bun|bunx|deno)$/.test(approvalProgram(w)))) return [];
  const listing = RE_LISTING.test(prog), all = { all: args.some((w) => /^(?:-[A-Za-z0-9]*a[A-Za-z0-9]*|--all|--almost-all)$/i.test(w)) };
  // (PowerShell: a literal, a variable, a list of them, by themselves — what a command, or a { … } of the pipeline's, gives is out of sight)
  if (!listing && !RE_PRINTS_PATHS.test(prog)) { const t = mode === "ps" ? psWholeText(psParts(seg0, 0, ctx, 0), ctx) : SHELL_VAR; return plain(t.includes(SHELL_VAR) ? [] : t.split(",").map((x) => x.trim()).filter(Boolean)); }
  const given = args.filter((w) => !/^-/.test(w));
  // (ls given a folder prints the bare names in it: a text that puts them somewhere takes any name there — `x/{}` —, the names alone are no path)
  if (mode !== "ps") return !listing || args.some((w) => /^(?:-[A-Za-z0-9]*d[A-Za-z0-9]*|--directory)$/.test(w)) ? plain(given) : !given.length ? plain(["*"], all) : plain(given.filter((w) => RE_SHELL_WILD.test(w))).concat(given.some((w) => !RE_SHELL_WILD.test(w)) ? [["*", { bare: true, ...all }]] : []);
  const l = psLists(words, raw, k) || { words }, { named, pos } = psParams(l.words, k + 1), list = (t) => String(t).split(",").map((x) => x.trim()).filter(Boolean);
  // (a switch of the listing's own takes no value: the word after it stands by position)
  for (const [n, v] of Object.entries(named)) if (v.i !== undefined && (/^(?:file|a[fdhrs])$/.test(n) || (n.length > 1 && ["directory", "hidden", "readonly", "system", "name"].some((x) => x.startsWith(n))))) { pos.push(v.i); named[n] = { sw: true }; }
  pos.sort((a, b) => a - b);
  const get = (...names) => Object.entries(named).filter(([n]) => names.some((x) => x === n || ((n.length >= 2 || x === "include") && x.startsWith(n)))).flatMap(([, v]) => (v.i !== undefined ? list(l.words[v.i]) : v.text !== undefined ? list(v.text) : []));
  const paths = get("path", "literalpath", "lp", "pspath").concat(pos.length ? list(l.words[pos[0]]) : []);
  if (!listing) return plain(paths.concat(pos.slice(1).flatMap((i) => list(l.words[i]))));
  if (Object.keys(named).some((n) => n === "file" || n === "af")) return []; // (files alone)
  const names = get("filter", "include").concat(pos.length > 1 ? list(l.words[pos[1]]) : []), deep = Object.keys(named).some((n) => "recurse".startsWith(n) || "depth".startsWith(n));
  const out = (paths.length ? paths : ["."]).flatMap((d) => (RE_SHELL_WILD.test(d) ? [d] : []).concat((names.length ? names : RE_SHELL_WILD.test(d) ? [] : ["*"]).flatMap((n) => (deep ? [d + "/" + n, d + "/" + SHELL_ANY + "/" + n] : [d + "/" + n]))));
  return plain(out, { except: get("exclude"), only: names.length ? names : null });
}
// find's expression as find reads it, from words[i] → { expr, max, min, depth }; null: nested past FIND_DEPTH. A node: ["and" | "or" |
// "list", nodes], ["not", node], ["name" | "path", pattern, case folded], ["type", letters], ["regex", globs that take what it does — null: not read], ["empty"], ["prune"], ["do", what it does —
// an -exec by its place —], ["is", 0 | 1 | 2] (no, maybe — a test this reading does not know —, yes). execs: each -exec's own command.
const FIND_DEPTH = 64;
function findExpr(words, i) {
  const f = { expr: null, max: Infinity, min: 0, depth: false, execs: [] }, stop = /^(?:-o|-or|,|\))$/;
  let at = i, acts = false, deep = false, ext = false;
  const num = (v, d) => (/^\d+$/.test(v || "") ? Number(v) : d);
  const all = (d, kind, sep, part) => { const l = [part(d)]; while (at < words.length && sep.test(words[at])) { at++; l.push(part(d)); } return [kind, l]; };
  const and = (d) => { const l = []; while (at < words.length && !stop.test(words[at])) if (/^-(?:a|and)$/.test(words[at])) at++; else l.push(prim(d)); return ["and", l]; };
  const list = (d) => all(d, "list", /^,$/, (x) => all(x, "or", /^-(?:o|or)$/, and));
  const prim = (d) => {
    const w = words[at++], t = /^-(i?)(name|path|wholename)$/.exec(w);
    if (d > FIND_DEPTH) { deep = true; at = words.length; return ["is", 1]; }
    if (w === "(") { const e = list(d + 1); if (words[at] === ")") at++; return e; }
    if (w === "!" || w === "-not") return at < words.length ? ["not", prim(d + 1)] : ["is", 1];
    if (t) return [t[2] === "name" ? "name" : "path", words[at++] || "", !!t[1]];
    if (w === "-type" || w === "-xtype") return ["type", words[at++] || ""];
    if (w === "-empty" || w === "-prune") return [w.slice(1)];
    if (w === "-maxdepth") { f.max = num(words[at++], Infinity); return ["is", 2]; }
    if (w === "-mindepth") { f.min = num(words[at++], 0); return ["is", 2]; }
    if (w === "-delete") { acts = f.depth = true; return ["do", "delete"]; }
    if (/^-(?:exec|ok)(?:dir)?$/.test(w)) {
      const from = at;
      while (at < words.length && words[at] !== ";" && !(words[at] === "+" && words[at - 1] === "{}")) at++;
      acts = true;
      f.execs.push([from, at++]);
      return ["do", f.execs.length - 1];
    }
    if (/^-(?:print0?|ls|fls|fprint0?|printf|fprintf)$/.test(w)) { acts = true; at += /^-(?:fls|fprint0?|printf)$/.test(w) ? 1 : w === "-fprintf" ? 2 : 0; return /^-print/.test(w) ? ["do", "print"] : ["is", 2]; }
    if (/^-(?:depth|d)$/.test(w)) { f.depth = true; return ["is", 2]; }
    if (/^-(?:true|noleaf|mount|xdev|follow|daystart|warn|nowarn)$/.test(w)) return ["is", 2];
    if (w === "-false") return ["is", 0];
    if (w === "-regextype") ext = true;
    if (/^-i?regex$/.test(w)) return ["regex", regexGlobs(words[at++] || "", ext)];
    if (RE_FIND_VALUE.test(w) || /^-i?lname$/.test(w)) at++;
    return ["is", 1];
  };
  const l = [];
  while (at < words.length) { l.push(list(0)); if (at < words.length) at++; } // (a ")" that closes nothing)
  f.expr = acts ? ["list", l] : ["and", [["list", l.length ? l : [["is", 2]]], ["do", "print"]]];
  return deep ? null : f;
}
// A `-regex` of find as globs that take at least what it does (`*`: any text); null: past REGEX_GLOBS of them, or what this does not read.
// ext: a -regextype was given (groups and `|` with no backslash)
const REGEX_GLOBS = 64;
function regexGlobs(re, ext) {
  const T = re.match(/\\[\s\S]|\[\^?\]?[^\]]*\]|[\s\S]/g) || [], open = ext ? "(" : "\\(", shut = ext ? ")" : "\\)", or = ext ? "|" : "\\|";
  let i = 0, bad = false;
  const alts = (d) => {
    const all = [];
    let cur = [""];
    for (; i < T.length && !(d && T[i] === shut); i++) {
      const t = T[i];
      if (t === or) { all.push(...cur); cur = [""]; continue; }
      let one;
      if (t === open) { i++; one = d > 8 ? ["*"] : alts(d + 1); } else if (t === "^" || t === "$") continue; else one = [t === "." || t[0] === "[" && t.length > 1 ? "?" : t.length === 1 ? t : /^\\[.\\/*+?()[\]{}|^$-]$/.test(t) ? t[1] : "*"];
      if (/^(?:[*+?{]|\\[+?{])$/.test(T[i + 1] || "")) { if (/\{$/.test(T[i + 1])) bad = true; i++; one = ["*"]; }
      if (cur.length * one.length > REGEX_GLOBS) { bad = true; return ["*"]; }
      cur = cur.flatMap((x) => one.map((y) => x + y));
    }
    return all.concat(cur);
  };
  const out = alts(0);
  return bad || out.length > REGEX_GLOBS ? null : out;
}
// Does find hand the action act (an -exec's place, a list of them, "delete", "print") a folder on the way from its start down to the
// project's .specs/ (below: the names there), or a file in it? px: the start as it prints it. A folder it may hand on counts; a file, only
// where every test says so (its age and its size are out of sight). bounded: what is left of the decision's work; past it, yes.
function findReaches(e, below, px, W) {
  const { f, act, files, tail: after } = e.find, is = (x) => (Array.isArray(act) ? act.includes(x) : act === x);
  // (a name a variable no text gives takes none, as a folder it names is not judged)
  const glob = (pat, s, fold) => (/[\\$%]/.test(pat) ? 1 : !nameTakes(pat, s) ? 0 : !pat.includes("[") && (fold || globRun([...pat], [...s], "*", (x, y) => x === "?" || x === y)) ? 2 : 1);
  const run = (n, at, reach) => {
    if (--W.steps < 0) return 1;
    const [kind, a, b] = n;
    if (kind === "and") { let v = 2; for (const c of a) { v = Math.min(v, run(c, at, Math.min(reach, v))); if (!v) return 0; } return v; }
    if (kind === "or") { let v = 0; for (const c of a) { v = Math.max(v, run(c, at, v ? 1 : reach)); if (v === 2) return 2; } return v; }
    if (kind === "list") { let v = 2; for (const c of a) v = run(c, at, reach); return v; }
    if (kind === "not") return 2 - run(a, at, reach);
    if (kind === "is") return a;
    if (kind === "name") return glob(a, at.name, b);
    if (kind === "path") return glob(a, at.p, b);
    if (kind === "regex") return !a || a.some((g) => nameTakes(g, at.p)) ? 1 : 0;
    if (kind === "type") return /[$%\u0001]/.test(a) ? 1 : a.split(",").includes(at.file ? "f" : "d") ? 2 : 0;
    if (kind === "empty") return 0;
    if (kind === "prune") { if (reach === 2) at.prune = true; return 2; }
    if (is(a)) at.hit = Math.max(at.hit, reach);
    return typeof a === "number" ? 1 : 2; // (an -exec is a test too: its command's own verdict)
  };
  for (const tail of [["roadmap.json"], ["_", ".state.json"]]) {
    const names = below.concat(tail);
    let p = px;
    for (let d = 0; d <= names.length && d <= f.max; d++) {
      if (d) p += (p.endsWith("/") ? "" : "/") + names[d - 1];
      if (d < f.min) continue;
      const file = d === names.length, at = { p, name: d ? names[d - 1] : trimSlashEnd(px).replace(/^[\s\S]*\//, "") || "/", file, hit: 0, prune: false };
      run(f.expr, at, 2);
      if (W.steps < 0) return true;
      // (rm and mv refuse `.` and `..`; a delete of a folder that holds something fails: its files went before it)
      const rest = names.slice(d), takes = file ? !after.length : act !== "delete" && !files && after.length <= rest.length && after.every((n, j) => nameTakes(n, rest[j])) && (after.length || d || !/(?:^|\/)\.{1,2}\/*$/.test(px));
      if (at.hit >= (file ? 2 : 1) && takes) return true;
      if (at.prune && !f.depth) break;
    }
  }
  return false;
}
// What find hands on that takes folders whole: its own delete, an -exec's remover or mover — {} and the folders of a name in it, or a path
// of its own —, a shell's script (its {}: read where the script is, ctx.found); pipe: what it prints. → [text, options] each. Read once for
// every value of the loops its words name, the variables known put in.
function findWhole(words, raw, k, mode, ctx, pipe) {
  const out = [], found = [], args = words.slice(k + 1), held = args.some((w) => /[$%]/.test(w)) ? foldTexts(args.join("\u0000"), mode, ctx) : [];
  if (held === null) { ctx.wholes.over = "texts"; return out; }
  for (const t of held.length ? held : [null]) {
    const l = (t === null ? args : t.split("\u0000")).map((w) => (/[$%]/.test(w) ? shellVarText(w, ctx.vars, ctx, true) : w));
    if (!shellWork(ctx, l.length)) break;
    findOne(l, l.map((w, i) => (w === args[i] ? raw[k + 1 + i] : w)), mode, ctx, pipe, out, found);
  }
  if (!pipe) ctx.found = found;
  return out;
}
function findOne(words, raw, mode, ctx, pipe, out, found) {
  const starts = [], W = ctx.wholes;
  let i = 0;
  while (i < words.length && /^-(?:[HLP]|D|O\d*)$/.test(words[i])) i += words[i] === "-D" ? 2 : 1;
  for (; i < words.length && !/^[-(!,)]/.test(words[i]); i++) starts.push(words[i]);
  const f = findExpr(words, i);
  if (!f) { W.over = "texts"; return; }
  f.id = W.finds = (W.finds || 0) + 1;
  const hand = (act, o, pre = "", to = out) => { for (const s of starts.length ? starts : ["."]) { if (--W.left < 0) { W.over = "texts"; return; } to.push([pre + s, { through: true, find: { f, act, files: false, tail: [], px: pre ? s : null, ...o } }]); } };
  if (pipe) { hand("print"); return; }
  hand("delete");
  const shells = [];
  for (const [n, [a, b]] of f.execs.entries()) {
    const sub = words.slice(a, b), sk = programAt(sub, raw.slice(a, b)), sp = sk >= 0 ? approvalProgram(sub[sk]) : "";
    if (APPROVAL_SHELLS.has(sp)) { shells.push(n); continue; }
    for (const o of shellSegOps(sub, raw.slice(a, b), mode)) {
      if (o.op !== "replace") continue;
      for (const t of new Set(o.paths.flat())) { const at = itemIn(t); if (at) hand(n, { files: !o.deep, tail: at.tail }, at.pre); else if (o.deep) out.push([t, o]); }
    }
  }
  if (shells.length) hand(shells, {}, "", found);
}
// A text that names the item a command is handed (`{}`, `{}/node_modules`, `./{}`) → what stands before it, after it, the names after it;
// null: another text
function itemIn(t) {
  const m = /^([^{}]*)\{\}(?=$|[\\/])/.exec(t), post = m ? t.slice(m[0].length) : "";
  return m && { pre: m[1], post, tail: post.split(/[\\/]+/).filter((n) => n && n !== ".") };
}
// What rsync takes whole — run for real: a delete (with -r, -a or -d; never a dry run) empties the folder it mirrors: the destination, or the
// one of the source's own name in it where the source ends in no separator (-R: of the source's whole path); --remove-source-files, the
// source. Its rules may keep the project's state there (rules; pre: that folder as the rules name it; shown: what of its source, from, it sends).
function rsyncWhole(words, k, srcs, dest, mode) {
  const args = words.slice(k + 1), has = (long, short) => args.some((w) => long.test(w) || (short && short.test(w)));
  const del = has(/^--del(?!ay|ete-missing)/), gone = has(/^--remove-source-files$/), some = has(/[$%]/);
  if ((!del && !gone) || has(/^--(?:dry-run|list-only)$/, /^-[^-efBTM@]*n/) || !(some || has(/^--(?:recursive|archive|dirs)$/, /^-[^-efBTM@]*[rad]/))) return [];
  const rel = has(/^--relative$/, /^-[^-efBTM@]*R/), whole = (s) => /(?:^|[\\/:])\.{0,2}$|[$%\u0001][^\\/]*$/.test(s);
  const name = (s) => (whole(s) ? "" : rel ? s.replace(/^[\s\S]*\/\.\//, "") : s.slice(Math.max(dirPart(s).length, s.lastIndexOf(":") + 1)));
  const op = (t, s, more) => ({ op: "whole", paths: [], takes: [t], deep: true, through: true, pre: name(s).split(/[\\/]+/).filter((n) => n && n !== "."), ...more }), shown = rsyncRules(words, k, mode, false);
  const rules = del ? rsyncRules(words, k, mode, true) : [];
  return (del ? srcs.map((s) => op(name(s) ? dest + "/" + name(s) : dest, s, { rules, shown, from: s })) : []).concat(gone ? srcs.map((s) => op(s, s, { rules: shown })) : []);
}
// rsync's filter rules, in their order: [keeps, pattern] — what it deletes (del) is kept by an exclude or a protect, what it removes at the
// source by an exclude; an include lets go; a rule not read (a file of rules, a modifier): anything may be let go from there on
function rsyncRules(words, k, mode, del) {
  const quoted = new Set(words.quoted || []), all = words.includes("--delete-excluded"), out = [];
  for (let i = k + 1; i < words.length; i++) {
    const m = /^(--exclude|--include|--filter|-f|--include-from|--exclude-from|--files-from)(?:=([\s\S]*))?$/.exec(words[i]) || /^(-f)([\s\S]+)$/.exec(words[i]);
    if (!m) continue;
    const at = m[2] === undefined ? ++i : i, text = m[2] === undefined ? words[i] || "" : m[2];
    for (const v of mode === "bash" && !quoted.has(at) ? braceExpand(text) : [text]) {
      const r = m[1] === "--exclude" ? ["", "-", v] : m[1] === "--include" ? ["", "+", v] : /^(?:--filter|-f)$/.test(m[1]) ? /^([-+PRHS]|exclude|include|protect|risk|hide|show)[ _]([\s\S]*)$/.exec(v) : null, t = r ? r[1][0].toLowerCase() : "";
      if (!r || /[$%\u0001]/.test(r[2])) { out.push([false, "**"]); return out; }
      if (t === "-" || t === "e") { if (!del || !all) out.push([true, r[2]]); } else if (t === "+" || t === "i") out.push([false, r[2]]);
      else if (del ? t === "p" || t === "r" : t === "h" || t === "s") out.push([t === "p" || t === "h", r[2]]);
    }
  }
  return out;
}
// Does a rule keep the file at path names (from the mirrored folder down)? The first rule that takes a folder on the way, or the file, says: a
// kept folder keeps what it holds — but one the source sends too: rsync goes into it, and each name there has its own answer (sent: does it,
// down to the nth name — true, false, "disk": the disk says). Sure alone keeps (a `[set]` says nothing); an include that may take it lets it go.
// → true, false, "disk"
const rsyncSays = (rules, names, n) => { const r = rules.find(([keep, p]) => { const t = rsyncTakes(p, names.slice(0, n), n < names.length); return keep ? t === 2 : t > 0; }); return !!r && r[0]; };
function rsyncKept(rules, names, sent) {
  let may = false;
  for (let n = 1; n <= names.length; n++) {
    if (!rsyncSays(rules, names, n)) continue;
    const s = n < names.length && sent(n);
    if (!s) return true;
    if (s === "disk") may = "disk";
  }
  return may;
}
// Does a pattern of rsync take this path? 2 yes, 1 maybe, 0 no. A leading slash: from the mirrored folder; another slash, or `**`: the
// path's last names; none: its last name. `*` stops at a slash, `**` does not; a trailing slash: folders alone; `/**`: all in the folder; `/***`: the folder too.
// (the name `_`: some feature's — any name with no dot first may be it.)
function rsyncTakes(p0, names, folder) {
  let p = p0, below = 0;
  if (p.endsWith("/***")) { p = p.slice(0, -4); below = 2; } else if (p.endsWith("/**")) { p = p.slice(0, -3); below = 1; } else if (p.endsWith("/")) { if (!folder) return 0; p = p.slice(0, -1); }
  const root = p[0] === "/", sure = p.includes("[") ? 1 : 2;
  p = p.replace(/^\/|^\*\*\//, "");
  const same = (x, y) => x === "?" || x === y, glob = (a, b) => globRun([...a.replace(/\[[^\]]*\]/g, "?")], [...b], "*", same), P = p.split("/");
  for (let n = below ? 1 : names.length; n <= names.length - (below === 1 ? 1 : 0); n++) {
    const path1 = names.slice(0, n);
    if (p.includes("**")) { if (p === "**") return 2; if (glob(p, path1.join("/")) || (!root && path1.some((x, j) => glob(p, path1.slice(j).join("/"))))) return 1; continue; }
    const tail = root ? path1 : path1.slice(-P.length);
    if (tail.length === P.length && tail.every((x, j) => (x === "_" && P[j][0] !== ".") || glob(P[j], x))) return tail.every((x, j) => glob(P[j], x)) ? sure : 1;
  }
  return 0;
}
// Is one of the folders read (W) this project's, or one above it? true; "over" — past a bound of the reading; "later": the disk may say so
// (disk false); false. By the text first; then by the real path: only a name one of the project's folders has — or an 8.3 name one of them
// may have, a wildcard that takes one — can be it, and the folder that holds it is read once for every name in it (WHOLE_FOLDERS of those;
// past that, it may be). A link removed goes alone — but what robocopy's mirror or move finds behind one in its folder goes (links) —, so a
// name in the project's own folder is none above it; through: the folder behind the link. sub: a project found in one of the folders — what
// the reading could not follow says nothing of it.
function wholeTakes(W, project, disk, sub) {
  const win = W.win, R = typeof project === "string" ? gitPosix(project.trim(), win) : "", fold = (s) => (win ? s.toLowerCase() : s), asks = [];
  if (!gitAbs(R) || R.includes(SHELL_VAR)) return false;
  if (!sub && (W.over || W.dots)) return W.dots || W.over === "texts" ? true : "over";
  const split = (s) => s.split("/").filter(Boolean), names = split(R), same = new Set(names.map(fold)), unknown = (n) => /[$%\u0001]/.test(n);
  // what the operation leaves where it is, from its folder G down to the project's .specs/: rsync's rules say (rules); the folders /xd names
  // (keeps: names, full paths) — a move leaves each it meets; a mirror goes into each folder its source has too ("disk": the disk says
  // so), a full path of its destination's there says nothing, and one the source has not stays by its name or that path, else goes whole
  const left = (e, G, N) => {
    const C = N.slice(G.length).concat(".specs");
    if (e.rules) {
      // (a source no text gives, another machine's: not asked)
      // (a step of the decision's work for each rule asked; past it, nothing stays)
      if ((W.steps -= 2 * (C.length + e.pre.length + 2) * e.rules.length) < 0) return false;
      const sent = (P) => (n) => { if (!e.src) return false; if ((W.steps -= n * e.shown.length) < 0) return true; for (let i = 1; i <= n; i++) if (rsyncSays(e.shown, P, i)) return false; if (!disk) return "disk"; W.steps -= 64; return W.steps < 0 || fs.existsSync(e.src + "/" + P.slice(e.pre.length, n).join("/")); };
      const kept = [["roadmap.json"], ["_", ".state.json"]].map((t) => rsyncKept(e.rules, e.pre.concat(C, t), sent(e.pre.concat(C, t))));
      return kept.every((k) => k === true) || (kept.every(Boolean) && "disk");
    }
    // (its destination as the command gives it: G may be that folder's real path)
    const from = split(e.src || ""), to = split(e.g), full = (D, j) => e.keeps.some((x) => x.includes("/") && x.replace(/^\/+/, "") === D.concat(C.slice(0, j + 1)).join("/").toLowerCase()), named = (j) => e.keeps.some((x) => !x.includes("/") && nameKeeps(x, C[j]));
    const i = C.findIndex((n, j) => named(j) || full(G, j) || full(to, j) || (e.src && full(from, j)));
    if (i < 0 || e.moves) return i >= 0;
    if (!e.src || !disk) return e.src ? "disk" : !i;
    for (let j = 0; j < C.length; j++) {
      if (named(j)) return true;
      const has = (W.steps -= 64) < 0 || fs.existsSync(e.src + "/" + C.slice(0, j + 1).join("/"));
      if (has ? full(from, j) : full(G, j) || full(to, j)) return true;
      if (!has) return false;
    }
    return false;
  };
  // (g, e's folder or wildcard path, is the project's N or one above it, and what its operation leaves is neither; below a listing of every
  // depth, find, or a wildcard that takes dot names: its .specs/ too)
  const hits = (e, g, N) => {
    const G = split(g), T = e.find || e.all || (e.wild && (e.dot || e.rest.includes(SHELL_ANY))) ? N.concat(".specs") : N;
    let may = false;
    for (let n = e.wild ? T.length : G.length; n >= (e.wild ? 1 : G.length); n--) {
      if (n > T.length || !globRun(G, T.slice(0, n), SHELL_ANY, e.wild ? (a, b) => nameTakes(a, b) || (win && a.includes("~") && mayShortOf(a, b)) : (a, b) => a.toLowerCase() === b.toLowerCase())) continue;
      if ((W.steps -= (e.only || []).length + (e.except || []).length) < 0) return true; // (past the bound the filters are not asked)
      const last = T[n - 1] || "", px = !e.find || !e.wild ? e.px : dirPart(e.px.slice(0, e.px.search(/[*?[\u0002]/))) + T.slice(split(e.fixed).length, n).join("/");
      if (!(e.find ? n < T.length && findReaches(e, T.slice(n), px, W) : !(e.only && !e.only.some((o) => unknown(o) || nameTakes(o, last) || (!e.wild && nameTakes(o, e.x)))) && !(e.except && e.except.some((o) => nameKeeps(o, last))))) continue;
      const stays = !e.wild && (e.rules || e.keeps) ? left(e, G, N) : false;
      if (!stays) return true;
      may = may || stays === "disk";
    }
    return may && "disk";
  };
  if (W.steps === undefined) W.steps = FIND_STEPS;
  if (!sub && W.lost.some((e) => hits(e, gitPosix(R + "/" + e.x, win), names))) return true;
  for (const e of W.folders.values()) {
    const h = hits(e, e.g, names);
    if (h === true) return W.steps >= 0 || !sub;
    // (its own filters leave the project, by the names its path has: nothing for the disk to say — but of an 8.3 name, or a link in it)
    if (!h && !e.wild && !e.find && !e.links && !e.last.includes("~") && gitAtOrAbove(e.g, R)) continue;
    // (on Windows a path with no drive is Git Bash's own root's, or a share: its text alone — takeWhole puts PowerShell's and cmd.exe's on a drive)
    if (!(win && e.g[0] === "/") && (e.through || e.wild || fold(e.up) !== fold(R))) asks.push(e);
  }
  if (!asks.length || !disk) return asks.length ? "later" : false;
  const real = (d) => { try { return gitPosix(longPath(path.resolve(win ? winPathTrim(d) : d), win, SHORT_DISK_UP) || d, win); } catch { return d; } }, read = new Map();
  const there = (d) => { if (!read.has(d)) read.set(d, real(d)); return read.get(d); }, own2 = split(real(R));
  for (const n of own2) same.add(fold(n));
  for (const e of asks) {
    const under = (d) => trimSlashEnd(d) + "/" + (e.wild ? e.rest : e.last), short = !e.wild && win && own2.some((n) => mayShortOf(e.last, n));
    if (e.wild ? !hits({ ...e, find: null, only: null, except: null }, SHELL_ANY + "/" + e.rest, own2) : !e.through && !short && !same.has(fold(e.last))) continue;
    const p = e.wild ? under(there(e.fixed)) : e.through || short ? there(e.g) : under(there(e.up));
    if (hits(e, p, own2) === true || (e.links && linksIn(W, e).some((l) => hits({ ...e, keeps: null }, there(l), own2) === true)) || read.size > WHOLE_FOLDERS) return W.steps >= 0 || !sub;
  }
  // a wildcard path that goes through a link — one named after the wildcard, or one the wildcard takes: the folders it names on the disk
  for (const e of asks) {
    if (!e.wild) continue;
    for (const [d, at] of throughLinks(W, e, real)) {
      const px = e.find && dirPart(e.px.slice(0, e.px.search(/[*?[\u0002]/))) + d.slice(trimSlashEnd(e.fixed).length + 1);
      if (hits({ ...e, wild: false, all: e.dot || e.rest.includes(SHELL_ANY), px }, at, own2) === true) return W.steps >= 0 || !sub;
    }
    if (e.behind.over && !sub) return true;
  }
  return false;
}
// The links directly in a folder robocopy mirrors or moves, and in its @scope folders (a workspace's, in node_modules): it goes through them
function linksIn(W, e) {
  const key = e.g.toLowerCase(), all = W.links || (W.links = new Map());
  if (all.has(key)) return all.get(key);
  const out = [], list = (d, deep) => { try { for (const x of fs.readdirSync(d, { withFileTypes: true })) if (out.length >= WHOLE_FOLDERS / 2) return; else if (x.isSymbolicLink()) { if (!(e.keeps || []).some((n) => nameKeeps(n, x.name))) out.push(d + "/" + x.name); } else if (deep && x.name[0] === "@") list(d + "/" + x.name, false); } catch { /* none */ } };
  list(e.g, true);
  all.set(key, out);
  return out;
}
// The folders a wildcard path names on the disk — visit(folder, it goes through a link, emptied: a wildcard takes the .specs/ in it) —, as
// the shells follow it: through each link it names or takes but the last, which goes alone (e.through: through that one too). SHELL_ANY:
// three folders down, node_modules and .git left out, through links where a name is looked for below it: what cmd.exe's `for /r` and PowerShell's
// -Include and -Filter do (run for real, 5.1 and 7) — with `*` the link itself goes first. b.left: the folders it may read;
// b.links: say which go through a link (an eighth of a read for each name asked).
function wildWalk(e, b, visit) {
  const inside = (d) => { if (--b.left < 0) return []; try { return fs.readdirSync(d + "/", { withFileTypes: true }).filter((x) => x.isDirectory() || x.isSymbolicLink()); } catch { return []; } };
  const isLink = (d) => { if (!b.links) return false; b.left -= 1 / 8; try { return fs.lstatSync(d).isSymbolicLink(); } catch { return false; } };
  const walk = (d, rest, down, linked) => {
    if (b.left < 0) return;
    if (!rest.length) return visit(d, linked, false);
    const [n, ...more] = rest, alone = !more.length && !e.through, named = more.length && more[0] !== "*";
    if (n === SHELL_ANY) { walk(d, more, 2, linked); if (down > 0) for (const c of inside(d)) if ((named || !c.isSymbolicLink()) && c.name !== "node_modules" && c.name !== ".git") walk(d + "/" + c.name, rest, down - 1, linked || c.isSymbolicLink()); }
    else if (!RE_SHELL_WILD.test(n)) walk(d + "/" + n, more, 2, linked || (!alone && isLink(d + "/" + n)));
    else { if (!more.length && nameTakes(n, ".specs")) visit(d, linked, true); for (const c of inside(d)) if (nameTakes(n, c.name) && !(alone && c.isSymbolicLink())) walk(d + "/" + c.name, more, 2, linked || c.isSymbolicLink()); }
  };
  walk(trimSlashEnd(e.fixed), e.rest.split("/").filter(Boolean), 2, false);
}
// Those that go through a link, each with its real path — the last name of a link left alone as it is —, read once a command (W.linkReads: its
// reads, WHOLE_READS); over: past them, in a path of so many names (with none of every depth), one of them may be the project's
function throughLinks(W, e, real) {
  if (e.behind) return e.behind;
  const out = e.behind = [], N = e.rest.split("/").filter(Boolean), b = W.linkReads || (W.linkReads = { left: WHOLE_READS, links: true });
  if (!N.slice(0, e.through ? N.length : -1).some((n, i) => n !== SHELL_ANY || N[i + 1] !== "*")) return out;
  wildWalk(e, b, (d, linked, emptied) => {
    if (linked && --b.left >= 0) out.push([d, emptied ? real(d) + "/.specs" : e.through ? real(d) : trimSlashEnd(real(dirPart(d))) + d.slice(d.lastIndexOf("/"))]);
  });
  out.over = b.left < 0 && !N.includes(SHELL_ANY);
  return out;
}
// The dev-spec projects on the disk in the folders read: each folder itself, those directly in it (probe.js projectsIn), and those a
// wildcard path names (wildWalk), the project a wildcard empties too. WHOLE_READS folders read; the rest unseen. (Each folder is asked
// with a slash after it: "C:" alone is the folder the process runs in.)
function wholeProjects(W) {
  const out = new Map(), b = { left: WHOLE_READS };
  const put = (d) => { b.left--; for (const p of projectsIn(d + "/")) out.set(W.win ? p.toLowerCase() : p, p); };
  for (const e of W.folders.values()) {
    if (e.wild || e.find) wildWalk(e.wild ? e : { fixed: e.g, rest: SHELL_ANY }, b, put); else if (b.left >= 0) put(trimSlashEnd(e.g));
    if (e.links) for (const l of linksIn(W, e)) put(l);
  }
  return [...out.values()];
}
// (1.48) May the folder a command names ("": the one it runs in) hold the project's .specs/ — it is the project's, one above it, or one
// in .specs/ — or the guards' record, in a .git/ folder's .specs/? Uncertain, it may: no project or no folder known, a cd the tracker
// could not follow (gitRoots' null), another kind of absolute path (a share, a drive's root), the work bound passed (shellWork: the cd
// folder is read again for each name). A folder an unknown variable names is not judged (the shell paths' own rule). gitRoots gets where
// the command runs alone, none of its variables: git's own (GIT_WORK_TREE) say nothing of it, and a long one would be read again for
// each name. (1.49) true, false, or — where the caller keeps some for later — the folder whose text does not say it: the file system may.
function shellHoldsSpecs(dir0, ctx) {
  const dir = ctx && ctx.win ? winPathTrim(dir0) : dir0; // (1.49) as Windows reads it: no trailing dot, no stream
  if (dir.includes(SHELL_VAR)) return false;
  if (!ctx || !ctx.project || typeof ctx.cwd !== "string" || !shellWork(ctx, ctx.cwd.length + 1)) return true;
  const { roots } = gitRoots({ dirs: dir ? [dir] : [], tree: null }, { base: ctx.base, cwd: ctx.cwd, lost: ctx.lost, win: ctx.win });
  const g = roots && roots[0];
  return !g || specsFolder(g, gitPosix(ctx.project, ctx.win)) || (ctx.later ? g : false);
}
const specsFolder = (g, R) => (g[0] === "/") !== (R[0] === "/") || gitAtOrAbove(g, R) || gitAtOrAbove(R + "/.specs", g) || /\/\.git(?:\/|$)/i.test(g);
// (1.49) The folder g by its real path (an 8.3 name, a link, Windows' trailing dot): as its text is read; or with a .specs/ in it (a
// sub-project) or in its .git/ (a main checkout: the guards' record). On Windows a path without its drive (a share: gitPosix's one slash)
// is its text alone: never a connection to a host the command names.
function shellFolderHolds(g, ctx) {
  if (ctx.win && g[0] === "/") return false;
  const real = (d) => { try { return gitPosix(longPath(path.resolve(ctx.win ? winPathTrim(d) : d), ctx.win, SHORT_DISK_UP) || d, ctx.win); } catch { return d; } };
  const at = real(g);
  return specsFolder(at, real(ctx.project)) || [".specs", ".git/.specs"].some((x) => fs.existsSync(at + "/" + x));
}
// The paths of an operation that a code edit is (the edit guard — shellWriteTargets): written, replaced, received (the sources' names
// in the folder). Variables put in; one standing first ($TMP/x.ts) — anywhere — is left out. git's restores are not read here: the edit
// guard leaves git to the user (`git checkout -- src/a.ts`, a stash, a merge — no prompt on git).
function shellOpPaths(o, mode, ctx) {
  if (o.more || o.approval || !["write", "replace", "into"].includes(o.op)) return []; // (more, 1.48 — approval, 1.51: the approval guard's own reading)
  const out = [];
  const read = (t) => {
    const v = shellVarText(t, ctx && ctx.vars, ctx, true);
    // (FX2, review 2 R2G-9) past Bash's brace bound the word is uncertain: also read with each group as a glob (`*` — a target with a
    // glob reaches every protected test it may match, guardCheck), never its alternatives past the bound dropped
    const alts = mode === "bash" ? braceExpand(v) : [v];
    for (const a of alts.over ? alts.concat(braceAny(v).split(SHELL_ANY + "/" + SHELL_ANY + "/" + SHELL_ANY).join("*")) : alts) {
      if (!a || a.startsWith(SHELL_VAR) || /^(?:\/dev\/|\$null$|nul$|con$)/i.test(a)) continue;
      const h0 = (/^~(?=$|[\\/])/.test(a) ? os.homedir() + a.slice(1) : a).split(SHELL_VAR).join("_").split(SHELL_ANY).join("_");
      // (1.30.1, win32 — ctx.win) also as Win32 reads it: PowerShell's `Set-Content src\a.ts. x` writes src\a.ts (the 8.3 short names:
      // guardCheck reads each target's real path)
      for (const h of ctx && ctx.win && winPathTrim(h0) !== h0 ? [h0, winPathTrim(h0)] : [h0]) {
        out.push(h);
        if (ctx && ctx.cwd && !/^(?:[\\/~]|[A-Za-z]:)/.test(h) && shellWork(ctx, ctx.cwd.length + 1)) out.push(ctx.cwd + "/" + h);
      }
    }
  };
  for (const pr of o.paths || []) {
    if (o.op !== "into") { read(pr[0]); continue; }
    for (const sp of o.sources || []) { const name = trimSlashEnd(sp[0]).replace(/^[\s\S]*[\\/]/, ""); if (name && !/[*?]/.test(name)) read(trimSlashEnd(pr[0]) + "/" + name); }
  }
  return out;
}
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
  return { cwd: c.cwd, lost: c.lost, vars: dict(c.vars), unseen: set(c.unseen), arrays: dict(c.arrays), defs: set(c.defs), loops: dict(c.loops), ...(c.wholes ? { folds: dict(c.folds), tested: dict(c.tested), outs: set(c.outs), lists: set(c.lists), dirs: c.dirs && c.dirs.slice(), prev: c.prev } : {}) };
}
countReads(shellStateCopy);
function shellApprovalActions(command, level, depth, mode, meta, ctx) {
  const out = [];
  const c = ctx || { vars: Object.create(null), cwd: "" };
  const segs = shellCommandWords(command, mode, !c.collect);
  const namesCli = /dev-?spec/i.test(approvalPlain(command));
  // (1.51) a reading added on the same text again: from a copy of the state the first one started in (s0), no file-system question at all
  // (a short name by its rule alone, no folder kept for the decision's end), on the work the first had (w0) — then the state and the work
  // that one left (w1: past the bound it is too long, refused, as before)
  const stateOf = () => ({ cwd: c.cwd, lost: c.lost, vars: c.vars, unseen: c.unseen, arrays: c.arrays, defs: c.defs, loops: c.loops, disk: c.disk, moreDisk: c.moreDisk, later: c.later, laterMore: c.laterMore, produced: c.produced });
  const copyOf = (o) => Object.assign(o, { vars: o.vars && Object.assign(Object.create(null), o.vars), unseen: o.unseen && new Set(o.unseen), arrays: o.arrays && Object.assign(Object.create(null), o.arrays), defs: o.defs && new Set(o.defs), loops: o.loops && Object.assign(Object.create(null), o.loops) });
  const again = (s0, w0, f) => { const end = stateOf(), w1 = c.work || 0; Object.assign(c, s0, { disk: null, moreDisk: null, later: null, laterMore: null, work: w0 }); f(); c.work = w1; Object.assign(c, end); };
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
  // (review 1, R1-PRE-09) the first reading notes where the second parts from it (kidAt: the first top-level segment the second must read —
  // after the child that changed what is tracked, at a heredoc stdin sources); before it the second reads the same state, so its actions
  // are the first's: it tracks the state there (its children entered and left) and reads nothing (div: past kidAt)
  const kid = (from) => { c.kids = true; if (!(c.kidAt <= from)) c.kidAt = from; };
  const afar0 = c.afar; // (1.52)
  let login = false;
  const stack = []; // (1.51) the second reading: the children it is inside, outermost first, each with the state before it (what is left at its end is never read: a nested script's own copy puts the state back)
  let fedSig = null; // (1.51) the first reading: the state at the start of a child's segment
  // (review 2, R2-PS-03 / 04) a cmd.exe script is read once more as cmd.exe runs it (cmdForPut, cmdCaretBlanks) — the first reading's alone
  // (not the edit guard's, not the second reading's, not that one's own): from the folder it started in; subs: each simple command's span
  // and its text with a held for variable put in
  const src = String(command), cmdRe = mode === "cmd" && !c.collect && !c.own && !c.frozen ? { cwd: c.cwd, lost: c.lost, work: c.work || 0, subs: [] } : null;
  segs.forEach((words, si) => {
    let raw = words.raw || words;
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
      while (stack.length > keep) Object.assign(c, stack.pop().state);
      for (let d = fresh.length - 1; d >= 0; d--) { const back = shellStateCopy(c); if (!back) break; fresh[d].onStack = stack.length; stack.push({ fed: fresh[d], state: back }); }
    }
    if (c.wholes) { c.afar = afar0; words = wholeWords(words, mode, c, segs[si + 1]); raw = words.raw; c.same = RE_SAME_SHELL.test(approvalProgram(words[programAt(words, raw)] || "")); } // (1.52)
    shellTrack(words.track || words, words.track ? words.track.raw : raw, mode, c, segs[si + 1]);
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
    if (c.wholes) { c.segsNow = segs; noteTested(words, mode, c); noteWhole(words, raw, mode, c, segs[si + 1]); }
    else if (c.collect) for (const o of shellSegOps(words, raw, mode, segs[si + 1])) c.collect(o, mode, c);
    else out.push(...specsWriteActions(words, raw, c, mode, segs[si + 1]));
    // (1.52) a script another machine's shell runs (a container's, a cluster's, a host's): not this disk
    // (wsl's, or another user's: its own home folder — a login shell's starts there, a folder no text gives)
    if (c.wholes) {
      const k = programAt(words, raw), by = words.slice(0, k + 1).map((w) => approvalProgram(w)), p = by[k] || "", as = by.includes("sudo") ? words.slice(0, k) : [], su = /^(?:su|runuser)$/.test(p);
      if (RE_AWAY.test(p)) return;
      login = su ? words.slice(k + 1).some((w) => /^(?:-|-l|--login)$/.test(w)) : as.some((w) => /^(?:-[A-Za-z]*i|--login)$/.test(w));
      c.afar = afar0 || su || by.includes("wsl") || as.some((w) => /^(?:-[A-Za-z]*[uiH]|--(?:user|login|set-home)(?:=.*)?)$/.test(w));
    }
    if (depth >= APPROVAL_SHELL_DEPTH) return;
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
      if (shell && /\s/.test(words[j]) && want(words[j])) add(readScript(words[j], shell));
      // `sh -c 'node "$0" approve x tasks' cli/dev-spec.js` — a POSIX shell's -c script with its positional
      // parameters ($0 … $9, "$@", $*) taken from the words after it, then read as a script.
      if (posix && words[j] === "-c" && j + 1 < end && /\$(?:[0-9@*]|\{[0-9@*]\})/.test(words[j + 1])) lex(withPositionals(words[j + 1], raw.slice(j + 2, end), c), "bash");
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
      const s0 = q > 0 && rest.script.slice(q + 1).trim() ? copyOf(stateOf()) : null, w0 = c.work || 0;
      if (rest) lex(rest.script, rest.mode);
      if (c.wholes && p === "eval" && !words.slice(j + 1).some((w) => /\s/.test(w))) lex(words.slice(j + 1).join(" "), "bash"); // (1.52: with no quotes)
      if (s0) again(s0, w0, () => lex(rest.script.slice(1, q) + rest.script.slice(q + 1), "cmd"));
      if (APPROVAL_START_PROCESS.has(p) && (p !== "start" || mode === "ps")) {
        // (FX1) -WorkingDirectory: the started line runs in a folder this reading doesn't follow (scoped to that line)
        const away = words.slice(j + 1).some((w) => /^-(?:wo[a-z]*|wd):?$/i.test(w));
        const was = c.lost;
        if (away) c.lost = true;
        lex(startProcessLine(words, raw, j, segs[si + 1]), "cmd");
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
    if (words.stdinShell) for (const h of words.herestrings || []) if (want(h)) add(readScript(h, words.stdinShell));
    out.push(...nested);
  });
  if (c.wholes) c.afar = afar0;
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
  const set = (name, value, hidden) => {
    const k = String(name).replace(/^env:/i, "").toLowerCase(), held = ctx.wholes && mode === "bash" ? foldTexts(String(value), mode, ctx) : null;
    ctx.setN = (ctx.setN || 0) + 1;
    ctx.vars[k] = ctx.wholes && hidden && !value ? SHELL_VAR : shellVarText(String(value), ctx.vars, ctx); // (1.52: an output never read is no empty text)
    if (ctx.loops) delete ctx.loops[mode + ":" + k];
    if (ctx.folds) delete ctx.folds[mode + ":" + k]; // (1.52)
    if (hidden || shellVarNames(String(value)).some((n) => unseen.has(n))) unseen.add(k); else unseen.delete(k);
    if (ctx.wholes) { // (1.52) a value that names a loop's variable: held, as its own are; one a command gives in a loop: a test of it tests the item
      const outs = ctx.outs || (ctx.outs = new Set());
      if (hidden && ctx.folds) outs.add(k); else outs.delete(k);
      if (mode === "bash") { if (held === null) ctx.wholes.over = "texts"; else if (held.length) ctx.folds["bash:=" + k] = held.map((x) => shellVarText(x, ctx.vars, ctx, true)); else if (ctx.folds) delete ctx.folds["bash:=" + k]; }
    }
  };
  // a loop's variable: out of sight — and (1.50: ctx.loops, a reading added) the first of the values written there a remover is stopped at
  const loop = (name, list) => {
    // (1.52: read before what the name held is gone, then its value alone out of sight)
    if (ctx.wholes) { const n = name.toLowerCase(); unseen.add(n); hold(mode + ":" + n, list); if (ctx.folds) delete ctx.folds[mode + ":=" + n]; ctx.vars[n] = SHELL_VAR; return; }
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
    if (held) hold(mode + ":=" + held.name.toLowerCase(), held.list, held.add); // (review 2, R2-PS-05: `+=` adds)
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
      loop(m[1], at && !(after && after.pipeFrom) ? listedWhole(at, mode, ctx, true).filter(([, o]) => !o.except || !o.except.length).map(([t]) => t) : l);
    }
    else if (/^(?:%|foreach|foreach-object)$/i.test(words[0]) && words.pipeFrom) loop("_", ctx.wholes ? listedWhole(words.pipeFrom, mode, ctx).filter(([, l]) => !l.except || !l.except.length).map(([t]) => t) : psStrings(words.pipeFrom));
    // (1.51) the elements of a list a variable takes (spaced, over lines, in @( … ) / ( … ), behind a type): held as a loop's are — read where
    // it is removed (ctx.loops), never put in ctx.vars: every other reading keeps the parent's value
  } else {
    const lead = /^(?:export|declare|local|readonly|typeset|set)$/i.test(words[0]) ? 1 : 0;
    if (lead || /^[A-Za-z_]\w*=/.test(words[0])) {
      words.forEach((w, i) => {
        if (i < lead || !(m = /^([A-Za-z_]\w*)=([\s\S]*)$/.exec(w))) return;
        // (a Bash array, `A=(git checkout)`: the lexer ends the word at `(` — its elements are the next simple command)
        const array = m[2] === "" && i === words.length - 1 && !!words.openParen;
        if (array) (ctx.arrays || (ctx.arrays = Object.create(null)))[m[1].toLowerCase()] = (words.arrayMore && own(ctx.arrays, m[1].toLowerCase()) ? ctx.arrays[m[1].toLowerCase()] + " " : "") + (nextSeg ? nextSeg.join(" ") : ""); // (arrayMore, 1.52: `A+=( … )`)
        set(m[1], m[2], subst.includes(i) || array);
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
  if (mode === "ps") for (const w of words) { const f = /^(?:function|alias):([^\s\\/:]+)$/i.exec(String(w)); if (f) def(f[1]); }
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
  const dir = t === undefined ? "" : shellVarText(t, ctx.vars, ctx);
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
function startProcessLine(words, raw, j, nextSeg) {
  let file = null, args = null, argsFlag = false, pos = 0;
  for (let k = j + 1; k < words.length; k++) {
    const w = words[k];
    if (/^-[A-Za-z]/.test(w)) {
      const n = w.slice(1).toLowerCase().replace(/:$/, "");
      if (n === "path" || n === "pspath" || (n.length >= 1 && "filepath".startsWith(n))) file = raw[++k] != null ? raw[k] : null;
      else if (n === "args" || (n.length >= 1 && "argumentlist".startsWith(n))) { argsFlag = true; args = raw[++k] != null ? raw[k] : null; }
      else if (["rse", "rsi", "rso", "wd"].includes(n) || (n.length >= 3 && START_PROCESS_VALUES.some((v) => v.startsWith(n)))) k++;
      continue;
    }
    if (pos === 0) file = raw[k];
    else if (pos === 1) { args = raw[k]; argsFlag = true; }
    pos++;
  }
  if (!file) return null;
  if (argsFlag && (args == null || args === "@") && nextSeg) args = (nextSeg.raw || nextSeg).join(",");
  const list = args == null ? [] : String(args).split(",").map((a) => a.trim()).filter(Boolean);
  return joinScriptWords([file]) + (list.length ? " " + list.join(" ") : "");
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
      const ctx = { vars: Object.create(null), cwd: "", win, base: payload.cwd, disk: { left: SHORT_DISK_PATHS }, moreDisk: { left: SHORT_DISK_PATHS }, later: new Map(), laterMore: new Map(),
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
          const own = { vars: Object.create(null), cwd: "", win, base: payload.cwd, disk: null, moreDisk: null, later: lm, laterMore: lm,
            project: ctx.project, own: true, workMax: APPROVAL_CHILD_WORK, kidAt: ctx.kidAt };
          const acts = keep(shellApprovalActions(head, readLvl, 0, mode, meta, own));
          Object.assign(memo, { key, acts, queued: [...lm].map(([d, g]) => [d, g.slice(before.get(d) || 0)]).filter(([, g]) => g.length), tooLong: own.tooLong, out: !!own.workOut });
        } else for (const [d, g] of memo.queued) { if (lm.has(d)) lm.get(d).push(...g); else lm.set(d, g.slice()); }
        actions = actions.concat(memo.acts);
        if (memo.tooLong && !ctx.tooLong) { ctx.tooLong = memo.tooLong; if (memo.out) ctx.workMax = APPROVAL_CHILD_WORK; }
      }
      // (1.41.1, review 1 S1-F3 / review 2 R2H-F2) what its tracking builds passed the read limit, or what its paths are read with passed
      // the work bound (shellBuilt / shellWork — `A=$A$A`, `sh -c '$1'…`): too long to read, as a command past the limit is — refused
      // at deny; every variable after it was read as unknown. `expanded` names which, `length` the bound it passed (the reason says it).
      if (ctx.tooLong) actions.push({ kind: "unreadable", why: "too-long", expanded: ctx.tooLong, length: ctx.tooLong === "total" ? ctx.workMax || APPROVAL_TRACK_WORK : APPROVAL_COMMAND_MAX, source: "shell" });
      // fail closed: the CLI named with an approval word, in a form the lexer can't follow (a launcher it doesn't
      // know, a string built by concatenation, a glob, a variable) — the user is asked instead of the call being allowed.
      if (!actions.length && approvalUnparsed(head, mode)) actions = [{ kind: "unreadable", why: "unparsed", source: "shell" }];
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
    const took = W ? wholeTakes(W, opts.project || payload.cwd, opts.later !== false, opts.sub === true) : false;
    if (took === "later") { if (!actions.length) return allow("later", { later: true }); laterLeft = true; }
    else if (took) actions = actions.concat(keep([took === true ? shellDown("specs") : { kind: "unreadable", why: "too-long", expanded: "folders", length: APPROVAL_COMMAND_MAX, source: "shell" }]));
  }
  actions = keep(actions); // (every reader's list filtered already: a no-op but for the MCP approval tools' and the partial payload's)
  if (opts.projectUnreadable === true && actions.length) actions.push({ kind: "unreadable", why: "project", source: "mcp" });
  if (!actions.length) return allow("not-an-approval", { tool });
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
  const held = approvalHeldText(A, opts.held, raised ? "ask" : lvl);
  const closing = raised ? A.awayRaised(held) : held;
  const res = { decision, why: "approval", level: lvl, tool, actions, force, command, summary: text,
    reason: decision === "deny" ? (plain ? A.denyMcp(text, command, closing) : A.deny(text, command, closing)) : A.ask(text, force, raised ? "ask" : lvl, held) };
  if (decision === "deny") res.userNote = A.denyUser(text, command);
  if (laterLeft && decision === "ask") res.later = true;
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
  const mentions = (list) => list.some((w) => /dev-?spec/i.test(w) || devSpecGlob(w)) || /dev-?spec/i.test(list.join("").replace(/\+/g, ""));
  const named = /dev-?spec/i.test(plain);
  for (const words of shellCommandWords(command, mode)) {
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
    if (named && stdinScriptAt(words, raw) >= 0) continue;
    const k = programAt(words, raw);
    const p = k >= 0 ? approvalProgram(words[k]) : "";
    if (mentions(words.concat(raw, words.redirs || [])) && !APPROVAL_TEXT_PROGRAMS.has(p)) return true;
    // `node $(echo cli/dev-spec.js) approve …`, `node $p approve …` ($p = 'cli/dev-spec.js'): the script is a substitution or a variable
    if (named) {
      const r = words.findIndex((w) => APPROVAL_STDIN_RUNTIMES.has(approvalProgram(w)) || approvalProgram(w) === "deno");
      if (r >= 0 && r + 1 < words.length && (words[r + 1] === "" || RE_APPROVAL_VAR_WORD.test(words[r + 1]))) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// "evidence before claims" at the END OF A TURN (hooks/stop-hook.js on Stop / SubagentStop; `dev-spec stop-check`)
// and the scope guard (roadmap.json meta.guard = "scope": a code edit no open task plans in _Implements:_ asks).
// ---------------------------------------------------------------------------

const STOP_RECENT_HOURS = 4; // "recently active": a task ticked, evidence recorded or tasks.md edited (lastEditAt) within these hours
const STOP_MESSAGE_MAX = 20000; // the message's LAST characters are read (the claim sits in the closing lines)
const STOP_MAX_FEATURES = 50; // recently active features checked, at most — the most recent first (bounded: the hook runs at the end of every turn)
const STOP_TASKS_SHOWN = 8; // task numbers listed per feature in the reason
const STOP_REPORT_MAX = 256 * 1024; // bytes of an implementer's report read
const STOP_WINDOW = 3; // words before a claim, in its sentence, looked at for a negator / condition

// roadmap.json meta.guard → false | true | "scope" | "tests" (anything else: off); unset → the user's GUARD_DEFAULT, else off.
// The user's default applies to a dev-spec project only (isDevSpecDir): roadmap.json without meta.guard, or no roadmap.json in a
// .specs/ dev-spec owns (steering/, a generated ROADMAP.md or a feature folder with its .state.json or classification.md — a project
// made before roadmap.json) — never a folder
// without one, nor another tool's .specs/. A roadmap.json that exists but doesn't parse: off (the guard never acts on a file it
// can't read). hooks/guard-hook.js reads the same values raw, with the same rule.
// 1.46: the stricter of that and the project's floor (guardFloor — a valid site's guard counts beside a broken one, F9).
function guardLevel(projectDir) {
  const t = guardTracked(projectDir);
  const f = guardFloor(projectDir);
  return f && f.guard !== undefined && guardRank(f.guard) > guardRank(t) ? f.guard : t;
}
function guardTracked(projectDir) {
  const l = loadRoadmap(projectDir);
  if (l.parseError) return false;
  const g = isObj(l.rm.meta) ? l.rm.meta.guard : undefined;
  if (g === undefined) {
    const d = userDefaults().guard;
    return d && GUARD_LEVELS.includes(d) && isDevSpecDir(path.resolve(projectDir)) ? d : false;
  }
  return g !== false && GUARD_LEVELS.includes(g) ? g : false;
}
// spec_init {guard} / `init --guard`: true | "on" → true, false | "off" → false, "scope" → "scope", "tests" → "tests" (strings
// case-insensitive); anything else → undefined (unchanged).
function guardInput(v) {
  if (v === true || v === false) return v;
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  return s === "on" ? true : s === "off" ? false : s === "scope" || s === "tests" ? s : undefined;
}
// roadmap.json meta.stopCheck — the evidence gate is ON unless it is exactly false (spec_init {stopCheck} / `init --stop-check`);
// not a boolean (unset) → the user's STOP_CHECK option, else on. An unreadable roadmap.json: the user's option too, else
// on (the gate itself never blocks on a file it can't read) — DEV_SPEC_STOP_CHECK=off was ignored while the file didn't parse.
function stopCheckEnabled(projectDir) {
  const l = loadRoadmap(projectDir);
  if (l.parseError) return userDefaults().stopCheck !== false;
  const v = isObj(l.rm.meta) ? l.rm.meta.stopCheck : undefined;
  if (typeof v === "boolean") return v;
  return userDefaults().stopCheck !== false;
}
// Inside initProject's roadmap lock. ON is the default (absent = on): no write when the effective value doesn't change — with or
// without the user's STOP_CHECK option (an explicit on / off where that option decides pins it for the project).
function setStopCheck(projectDir, on) {
  const rm = readRoadmap(projectDir);
  rm.meta = isObj(rm.meta) ? rm.meta : {};
  if (rm.meta.stopCheck === on) return;
  if (rm.meta.stopCheck === undefined && on === true && userDefaults().stopCheck !== false) return;
  rm.meta.stopCheck = on;
  writeRoadmap(projectDir, rm);
}

// 1.36 — the review panel (roadmap.json meta.reviewModels, opt-in): the models the feature-wide reviews run once each on
// (references/subagent-execution.md → Review on more than one model). Advisory — nothing enforces it, so no guard-down: the
// engine dispatches nothing; doctor / next_action carry `reviewPanel` {models} (doctor.js reviewPanel), the controller branches on it.
const REVIEW_DIVERSE = Object.freeze(["opus", "sonnet"]); // "diverse": the most capable + the standard tier (Claude Code aliases)
const REVIEW_MODELS_MAX = 3;
// a model name by its SHAPE, never a list of known names (they go stale; other hosts take full IDs): up to 128 characters — a Bedrock
// inference-profile ARN —, a leading letter or digit (never a flag's dash), an optional `[1m]`-style suffix
const RE_MODEL_NAME = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,127}(?:\[[A-Za-z0-9]{1,8}\])?$/;
const REVIEW_RESERVED = new Set(["inherit", "default", "diverse", "off", "none"]); // directives, never a model
// spec_init {reviewModels} (an array) / `init --review-models` (a word: "opus,sonnet", "diverse", "off") → undefined (not given) |
// {off} | {diverse} | {models} | {error} — 2–3 distinct names (compared case-insensitively), stored as given. The CLI word's names
// are its runs between commas / spaces (a stray separator at either end is no empty name — 1.36.0 review 1); a word with none is
// refused, as before. A refused array is echoed as JSON: ["opus,sonnet"] must not print like the example it breaks.
function reviewModelsInput(v, lang) {
  if (v === undefined || v === null) return undefined;
  const list = Array.isArray(v) ? v : typeof v === "string" ? v.match(/[^\s,]+/g) : null;
  const bad = () => ({ error: i18n.msg(normalizeLang(lang)).reviewModels.bad(Array.isArray(v) ? JSON.stringify(v) : String(v)) });
  if (!list || list.some((w) => typeof w !== "string")) return bad();
  const low = list.map((w) => w.toLowerCase());
  if (!list.length || (list.length === 1 && (low[0] === "off" || low[0] === "none"))) return { off: true };
  if (list.length === 1 && low[0] === "diverse") return { diverse: true };
  if (list.length < 2 || list.length > REVIEW_MODELS_MAX || new Set(low).size !== list.length ||
    low.some((w) => REVIEW_RESERVED.has(w)) || !list.every((w) => RE_MODEL_NAME.test(w))) return bad();
  return { models: list.slice() };
}
// roadmap.json meta.reviewModels → { models: [] | [2–3 names], diverse, invalid? } — "diverse" (or ["diverse"]) is REVIEW_DIVERSE;
// [] / ["off"] no panel. A value that doesn't read is no panel either (`invalid`: init says it is ignored) — never a roadmap shape
// error, which would refuse every write over an advisory setting. A roadmap.json that doesn't parse reads as no meta: no panel.
function reviewModelsSetting(projectDir) {
  const raw = (loadRoadmap(projectDir).rm.meta || {}).reviewModels;
  if (raw === undefined) return { models: [], diverse: false };
  const r = raw === "diverse" ? { diverse: true } : Array.isArray(raw) ? reviewModelsInput(raw) : { error: true };
  if (r.diverse) return { models: REVIEW_DIVERSE.slice(), diverse: true };
  if (r.models) return { models: r.models, diverse: false };
  return r.off ? { models: [], diverse: false } : { models: [], diverse: false, invalid: raw };
}
// Inside initProject's roadmap lock: off deletes the key, diverse stores the word (a later release may change the pair), else the
// list as given — no write when nothing changes.
function setReviewModels(projectDir, r) {
  const rm = readRoadmap(projectDir);
  rm.meta = isObj(rm.meta) ? rm.meta : {};
  const next = r.off ? undefined : r.diverse ? "diverse" : r.models;
  if (JSON.stringify(rm.meta.reviewModels) === JSON.stringify(next)) return;
  if (next === undefined) delete rm.meta.reviewModels;
  else rm.meta.reviewModels = next;
  writeRoadmap(projectDir, rm);
}

// The claim patterns of every language (i18n stopGate.claims / negators / admissions / fixed), compiled once: whole words
// (unicode boundaries — JS \b never matched "concluído"), case-insensitive, ^/$ per line. Each claim pattern keeps the base
// languages that list it (pt-BR is pt): the two negators the languages disagree on are read by language (stopNegates).
// the claim scan's parts the Stop hook's pre-filter reuses before the engine loads — scripts/build.js writes them, with
// every language's claim patterns (stopClaimSources), into hooks/stop-claims.generated.json (stopClaimFilter).
const STOP_WORD = Object.freeze({ pre: "(?<![\\p{L}\\p{N}_])(?:", post: ")(?![\\p{L}\\p{N}_])", flags: "gimu" });
// A claim pattern { source, flags, langs, re } whose RegExp is built on its first use: a message runs only the patterns of
// the languages it triggers (~18 of ~47), and each RegExp built parses its Unicode property classes (~0.2 ms).
function stopLazyPattern(source, flags, langs) {
  let re = null;
  return { source, flags, langs, get re() { return re || (re = new RegExp(source, flags)); } };
}
let STOP_PATTERNS = null;
function stopPatterns() {
  if (STOP_PATTERNS) return STOP_PATTERNS;
  // every language's lists (i18n.stopGateLists): from the trusted corpus (markdown.js builtinStopGate — no language file loads), else
  // built from the tables (it loads pt.js, es.js and pt-BR: ~20 ms of an English Stop hook)
  const g = builtinStopGate() || i18n.stopGateLists();
  // each base language's trigger words (i18n stopGate.triggers; pt-BR's are pt's): a claim pattern of a language runs only
  // when the text holds one of its triggers — every pattern holds one, so the answer is the same, and a message that triggers no
  // language compiles none of the ~47 patterns (~35 ms of the first stopClaims in a process).
  // triggers / admissions: built on first use too (a text scanned as its one-byte projection runs rewritten copies of them)
  let trig = null, adm = null;
  STOP_PATTERNS = {
    claims: g.claims.map((c) => stopLazyPattern(STOP_WORD.pre + c.source + STOP_WORD.post, STOP_WORD.flags, new Set(c.langs))),
    triggerSources: new Map(g.triggers.map(([b, src]) => [b, STOP_WORD.pre + src + STOP_WORD.post])), // flags "iu"
    get triggers() { return trig || (trig = new Map([...this.triggerSources].map(([b, src]) => [b, new RegExp(src, "iu")]))); },
    admissionSources: g.admissions.map((src) => STOP_WORD.pre + src + STOP_WORD.post), // flags STOP_WORD.flags
    get admissions() { return adm || (adm = this.admissionSources.map((src) => new RegExp(src, STOP_WORD.flags))); },
    negators: new Set(g.negators.map((w) => w.toLowerCase())),
    fixed: new Set(g.fixed.map((w) => w.toLowerCase())),
    // a zero count right before an admission ("0 tests failing", "none of the tests fail") — read on the few
    // characters before it, so `\s+$` anchors it to the admission; "now pass(es)" after a failure in its clause (fixed).
    zero: new RegExp("(?<![\\p{L}\\p{N}_])(?:" + g.zeroes.join("|") + ")\\s+$", "iu"),
    passNow: new RegExp("(?<![\\p{L}\\p{N}_])(?:" + g.passNow.join("|") + ")(?![\\p{L}\\p{N}_])", "iu"),
  };
  return STOP_PATTERNS;
}
// Where the clause holding position `i` starts: after the last line / sentence break, or a colon or a dash ("No problem — task
// 2 is done": the "no" belongs to another clause). → the index of the break (−1: the text's start)
// Only the few words before i matter (STOP_WINDOW / 4): the look-back is bounded, so every hit costs O(1) — slicing the whole
// text before each hit made a long message of admissions quadratic (20 KB of "was 2 failing": half a second).
const STOP_CLAUSE_SPAN = 400;
function stopClauseStart(text, i) {
  const lo = Math.max(0, i - STOP_CLAUSE_SPAN);
  const before = text.slice(lo, i);
  const k = Math.max(...["\n", ".", "!", "?", ";", ":", "—", "–", " - "].map((c) => before.lastIndexOf(c)));
  return k < 0 ? lo - 1 : lo + k;
}
// ES "no" before a verb, a clitic or "todo" is a negation ("no está terminado", "no se ha completado", "no todo está hecho");
// PT "no" (em + o) comes before a noun ("a correção no módulo").
const RE_ES_NO_NEXT = /^(?:est[áa]n?|estaba|estaban|es|son|era|eran|fue|fueron|ha|han|he|hemos|has|había|habían|hay|se|lo|la|los|las|le|les|me|te|nos|queda|quedan|quedó|quedaron|funciona|funcionan|pasa|pasan|puede|pueden|tiene|tienen|debe|deben|todo|todos|todas|del|todavía|aún)$/u;
// ES reflexive "se" before an auxiliary or a preterite ("se ha completado", "se han implementado", "se completó") — PT "se" (if)
// is never followed by those (PT writes "há", with the accent).
const RE_ES_SE_NEXT = /^(?:ha|han|has|he|hemos|había|habían|hubo|fue|fueron|queda|quedan|quedó|quedaron|\p{L}{3,}ó|\p{L}{3,}(?:aron|ieron))$/u;
// Is words[i] a negator for a claim that reads as `langs` (its pattern's languages and those of any other pattern matching at the
// same place — "está terminado" is PT and ES) in a message guessed as `lang`? Pooled across languages, except the two words they
// disagree on: "no" (EN / ES: not; PT: em + o) and "se" (PT: if; ES: the reflexive pronoun).
function stopNegates(words, i, langs, lang) {
  const w = words[i];
  if (/n['’]t$/.test(w) || /['’]ll$/.test(w)) return true;
  if (!stopPatterns().negators.has(w)) return false;
  const next = words[i + 1] || "";
  if (w === "no") return lang !== "pt" && (langs.has("en") || (langs.has("es") && (i === words.length - 2 || RE_ES_NO_NEXT.test(next))));
  if (w === "se") return lang !== "es" && langs.has("pt") && !RE_ES_SE_NEXT.test(next);
  return true;
}
// Does a failure the message names (an admission at [start, end)) describe what was already FIXED — "I fixed the 2 failing
// tests", "Previously 4 tests failed", "the 3 failures from yesterday are fixed"? A fixed-word (i18n stopGate.fixed: fixing
// verbs and "previously" — never an auxiliary like "was" / "had", which any honest "2 tests failed and I was unable to fix
// them" holds) among the 4 words before it in its clause, or the 4 words after it before the clause ends — and no negator
// anywhere in that window ("I haven't fixed the 2 failing tests", "the 3 failing tests were not fixed").
// …or a "now pass(es)" (i18n stopGate.passNow) after it in its clause with no negator before it ("Fixed the bug;
// the 2 failing tests now pass" — the `;` cut the fixed word off, and it read as an admission).
function stopPastFailure(text, start, end, wordsOf) {
  const P = stopPatterns();
  const neg = (w) => P.negators.has(w) || /n['’]t$/.test(w);
  const before = wordsOf(text.slice(stopClauseStart(text, start) + 1, start)).slice(-4).map((w) => w.toLowerCase());
  const tail = (text.slice(end, end + STOP_CLAUSE_SPAN).match(/^[^\n.!?;:,—–]*/) || [""])[0];
  const after = wordsOf(tail).slice(0, 4).map((w) => w.toLowerCase());
  const fixedIn = (ws) => ws.some((w) => P.fixed.has(w)) && !ws.some(neg);
  const now = P.passNow.exec(tail);
  return fixedIn(before) || fixedIn(after) || (!!now && !wordsOf(tail.slice(0, now.index)).some((w) => neg(w.toLowerCase())));
}
// is the admission at `start` counted as ZERO ("0 tests failing", "no tests fail", "none of the tests fail", PT
// "nenhum teste falha", ES "ninguna prueba falla")? A zero word (i18n stopGate.zeroes) right before it in its clause.
function stopZeroCount(text, start) {
  const from = Math.max(stopClauseStart(text, start) + 1, start - 60);
  return stopPatterns().zero.test(text.slice(from, start));
}
// The message as prose: its last STOP_MESSAGE_MAX characters without fenced code, inline code, HTML comments and quoted
// lines (> …) — a pasted command output or a quoted instruction claims nothing.
// (?=(…))\2: the fence opener taken whole, never backtracked (a line of 20,000 backticks was quadratic); the comments by
// replaceHtmlCommentSpans (/<!--[\s\S]*?-->/g rescanned the rest from each unclosed "<!--"). The regexes are constants: the Stop
// hook's pre-filter (hooks/hook-utils.js claimProse) runs the same ones from hooks/stop-claims.generated.json.
const RE_STOP_FENCE = /(^|\n)[ \t]*(?=(`{3,}|~{3,}))\2[^\n]*\n[\s\S]*?(?:\n[ \t]*\2[^\n]*(?=\n|$)|$)/g;
const RE_STOP_CODE = /`[^`\n]*`/g;
const RE_STOP_QUOTE = /^[ \t]*>/;
// Emphasis is no word (1.51): "**não corri** os testes", "the tests **pass**" read as they do without it, the claims and the admissions
// alike. Every asterisk goes, and a run of two underscores or more (one underscore stays: `_Verify:_` names a check). Taken out of the
// prose (after its code spans and quoted lines) before any pattern runs: stopClaims, and the Stop hook's pre-filter with the same regex.
const RE_STOP_EMPHASIS = /\*+|_{2,}/g;
const stopPlain = (prose) => prose.replace(RE_STOP_EMPHASIS, "");
function stopProse(message) {
  const s = String(message == null ? "" : message).replace(/\r\n?/g, "\n");
  const unfenced = s.slice(-STOP_MESSAGE_MAX).replace(RE_STOP_FENCE, "$1");
  return replaceHtmlCommentSpans(unfenced, () => " ")
    .replace(RE_STOP_CODE, " ")
    .split("\n").filter((l) => !RE_STOP_QUOTE.test(l)).join("\n");
}
// every language's claim patterns (i18n stopGate.claims; pt-BR's are pt's plus its own), once each, in
// stopPatterns' order.
function stopClaimSources() {
  return [...new Set(i18n.LANGS.flatMap((l) => (i18n.msg(l).stopGate || {}).claims || []))];
}
// What the Stop hook's claim pre-filter needs to decide "no claim" before the engine loads (scripts/build.js →
// hooks/stop-claims.generated.json): the claim patterns, the word wrapper stopPatterns compiles them with, and stopProse's
// tail length and regexes. The hook answers "maybe" whenever any pattern matches the prose — a superset of stopClaims' claim
// (negations and questions stay the engine's to judge). `triggers` — per base language, its trigger words (`source`) and
// the indexes in `claims` of its patterns: the hook compiles only the patterns of the languages whose triggers the prose holds
// (none → no claim), as stopClaims runs them.
function stopClaimFilter() {
  const re = (r) => ({ source: r.source, flags: r.flags });
  const claims = stopClaimSources();
  const triggers = i18n.BASE_LANGS.map((b) => {
    const ls = i18n.LANGS.filter((l) => i18n.baseLang(l) === b);
    const source = ls.flatMap((l) => (i18n.msg(l).stopGate || {}).triggers || []).filter((s, i, a) => a.indexOf(s) === i).join("|");
    const mine = new Set(ls.flatMap((l) => (i18n.msg(l).stopGate || {}).claims || []));
    return { lang: b, source, claims: claims.map((c, i) => (mine.has(c) ? i : -1)).filter((i) => i >= 0) };
  });
  // A language without triggers: its patterns always run — no trigger group may then gate them (the hook reads `triggers` only whole).
  return { word: { ...STOP_WORD }, prose: { max: STOP_MESSAGE_MAX, fence: re(RE_STOP_FENCE), code: re(RE_STOP_CODE), quote: re(RE_STOP_QUOTE), emphasis: re(RE_STOP_EMPHASIS) },
    claims, ...(triggers.every((t) => t.source) ? { triggers } : {}) };
}
// The mcp/lib files that make that filter (the patterns, the wrapper, the prose) — the generated file stamps their sizes, and the
// hook takes it only while every size still matches (else: the engine decides, as before). No version: a release that
// changes none of these files leaves the generated file as it was.
const STOP_FILTER_SOURCES = ["i18n.js", "i18n/common.js", "i18n/en.js", "i18n/es.js", "i18n/pt-br.js", "i18n/pt.js", "engine/guards.js"];
// the claim scan on a one-byte text (mcp/lib/latin1-scan.js). V8 compiles a regex for a one-byte and for a two-byte subject
// apart, and the two-byte code of the patterns' [\p{L}\p{N}_] boundaries is large: one em dash, curly quote or emoji in the closing
// message made stopClaims ~120 ms slower (one-byte ~18 ms, Node 26 on Windows). Such a text is scanned as its exact one-byte
// projection with the patterns rewritten once for it (an index map leads every match back); a text without a character past U+00FF
// as a one-byte copy (a prose cut from a two-byte message — a wide character inside a code fence — stays two-byte in V8).
let STOP_LATIN1 = undefined; // { L1, table, P: the rewritten patterns } | null (a pattern the rewrite can't read: the text as it is)
function stopLatin1() {
  if (STOP_LATIN1 !== undefined) return STOP_LATIN1;
  const P = stopPatterns();
  const L1 = require("../latin1-scan.js");
  const table = L1.latin1Table([...P.claims.map((c) => c.source), ...P.triggerSources.values(), ...P.admissionSources]);
  if (!table) return (STOP_LATIN1 = null);
  const re = (src, flags) => new RegExp(L1.latin1Pattern(src, table), flags);
  const claims = P.claims.map((c) => stopLazyPattern(L1.latin1Pattern(c.source, table), c.flags, c.langs)); // built on first use, as P's
  const triggers = new Map([...P.triggerSources].map(([b, src]) => [b, re(src, "iu")]));
  const admissions = P.admissionSources.map((src) => re(src, STOP_WORD.flags));
  STOP_LATIN1 = { L1, table, P: { claims, triggers, admissions, zero: P.zero, passNow: P.passNow, negators: P.negators, fixed: P.fixed } };
  return STOP_LATIN1;
}
// The prose → { text: what the regexes of `P` scan, orig: the text indexes refer to (for the clause, negation and question reads),
// at: projected index → orig index (null: the same), P }. plain (tests): the prose as it is, with the patterns as written.
function stopScan(prose, plain) {
  const P = stopPatterns();
  if (plain) return { text: prose, orig: prose, at: null, P };
  if (!/[^\x00-\xff]/.test(prose)) { const one = Buffer.from(prose, "latin1").toString("latin1"); return { text: one, orig: one, at: null, P }; }
  const l1 = stopLatin1();
  const pr = l1 ? l1.L1.latin1Text(prose, l1.table) : null;
  return pr ? { text: pr.text, orig: prose, at: pr.at, P: l1.P } : { text: prose, orig: prose, at: null, P };
}
// Does the message claim the work is done / verified? → { claim, admitted, claims: [matched text] }. A match does not count
// when a negator or condition sits up to STOP_WINDOW words before it in the same clause ("not done", "once the tests
// pass", "I'll verify"; words ending in n't / 'll too; a colon or a dash starts a new clause; "no" / "se" read by language —
// stopNegates), nor when its sentence is a question. `admitted`: the message says plainly that something is NOT verified or
// fails ("task 3 is not verified", "2 failing") — the honest answer is never sent back — unless that failure is one already
// fixed ("I fixed the 2 failing tests", stopPastFailure).
// opts.allPatterns (tests): run every claim pattern, whatever the triggers say — the answer must be the same. opts.plain (tests): scan
// the prose as it is, never its one-byte projection (stopScan) — the answer must be the same.
function stopClaims(message, opts = {}) {
  const scan = stopScan(stopPlain(stopProse(message)), opts.plain === true);
  const P = scan.P, text = scan.orig; // the patterns run on scan.text; what follows reads the prose itself
  const pos = (k) => (scan.at ? scan.at[k] : k); // a scanned index → the prose's
  const lang = guessLang(text); // decides "no" (a PT text: em + o) and "se" (an ES text: reflexive) — see stopNegates
  const found = [];
  const wordsOf = (s) => s.split(/[^\p{L}\p{N}_'’]+/u).filter(Boolean);
  const hits = [];
  // only the patterns of a language whose trigger words the text holds (a language without triggers: always).
  const hot = new Map();
  const runs = (langs) => opts.allPatterns === true || [...langs].some((l) => {
    if (!hot.has(l)) { const t = P.triggers.get(l); hot.set(l, !t || t.test(scan.text)); }
    return hot.get(l);
  });
  for (const c of P.claims) {
    if (!runs(c.langs)) continue;
    c.re.lastIndex = 0;
    let m;
    while ((m = c.re.exec(scan.text)) !== null) {
      if (m[0] === "") { c.re.lastIndex++; continue; }
      const start = pos(m.index), end = pos(m.index + m[0].length);
      hits.push({ start, end, text: text.slice(start, end), langs: c.langs });
    }
  }
  const langsAt = new Map(); // the languages every claim starting at an index reads as
  for (const h of hits) { const s = langsAt.get(h.start) || new Set(); h.langs.forEach((l) => s.add(l)); langsAt.set(h.start, s); }
  for (const h of hits) {
    // The words before it in its clause, and the claim's own first word ("Nothing is done", "None of the tests pass" match
    // from their subject on).
    const words = wordsOf(text.slice(stopClauseStart(text, h.start) + 1, h.start)).slice(-STOP_WINDOW).concat(wordsOf(h.text).slice(0, 1)).map((w) => w.toLowerCase());
    if (words.some((w, i) => stopNegates(words, i, langsAt.get(h.start), lang))) continue;
    const tail = text.slice(h.end, h.end + 2000).match(/^[^\n.!?]*([.!?]?)/); // bounded: a sentence ends well before that
    if (tail && tail[1] === "?") continue; // a question claims nothing
    if (found.length < 10) found.push(h.text.trim());
  }
  // An admission counts unless it names a failure already fixed ("I fixed the 2 failing tests", "Previously 4 tests failed",
  // "the 2 failing tests now pass") or a count of zero ("0 tests failing", "none of the tests fail" — those
  // were read as admissions and the gate stayed silent on "All tasks done. 0 tests failing.").
  const admitted = P.admissions.some((re) => {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(scan.text)) !== null) {
      if (m[0] === "") { re.lastIndex++; continue; }
      const start = pos(m.index);
      if (stopZeroCount(text, start)) continue;
      if (!stopPastFailure(text, start, pos(m.index + m[0].length), wordsOf)) return true;
    }
    return false;
  });
  return { claim: found.length > 0, admitted, claims: [...new Set(found)] };
}
// The feature's last activity (ms, or null): lastTickAt, every ticks[n], every evidence record's run / note time (history and
// the records kept aside under `others` included) — only what the engine RECORDED. Never a file date: a fresh clone stamps
// every tasks.md "now", and a repo someone else wrote then made the gate fire on unrelated work and hand the agent that repo's
// _Verify:_ commands. A stamp in the future (a committed .state.json can hold any date) is ignored.
// + lastEditAt — tasks.md / change.md saved through the Write / Edit tool (recordSpecEdit, the PostToolUse spec-hook):
// a box ticked by hand never counted, so "All tasks done" after hand ticks read `no-recent`.
function stopActivity(state) {
  let best = null;
  const horizon = Date.now() + 5 * 60 * 1000; // clock skew tolerated
  const see = (v) => { const t = typeof v === "string" ? Date.parse(v) : NaN; if (Number.isFinite(t) && t <= horizon && (best == null || t > best)) best = t; };
  see(state.lastTickAt);
  see(state.lastEditAt);
  if (isRecord(state.ticks)) Object.values(state.ticks).forEach(see);
  for (const slot of Object.values(isRecord(state.evidence) ? state.evidence : {})) {
    for (const r of evidenceRecords(slot)) {
      see(r.at);
      see(r.noteAt);
      (Array.isArray(r.history) ? r.history : []).forEach((h) => { if (isRecord(h)) see(h.at); });
    }
  }
  return best;
}
// a feature's tasks.md (a change's change.md) saved through the Write / Edit tool is activity the stop gate sees:
// hooks/spec-hook.js (PostToolUse) stamps `lastEditAt` in the feature's .state.json — under its lock, with a short wait (a hook
// has 10 s; busy → nothing stamped, never an error). What the engine RECORDS, never a file date (a fresh clone stamps every file
// "now"). git's merge driver keeps the later stamp (state.js). → { ok: true, feature, at } | { ok: false, … }
const SPEC_EDIT_LOCK_WAIT_MS = 2000;
function recordSpecEdit(projectDir, name) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  return withFeatureLock(f.dir, () => {
    const state = readState(projectDir, f.slug);
    if (state.invalid) return { ok: false, error: state.invalid }; // never "repaired"
    const at = new Date().toISOString();
    state.lastEditAt = at;
    writeFileAtomic(statePath(f.dir), JSON.stringify(state, null, 2));
    return { ok: true, feature: f.slug, at };
  }, { waitMs: SPEC_EDIT_LOCK_WAIT_MS, onBusy: () => ({ ok: false, busy: true }) });
}
// One unverified task as the reason lists it: "#3 (latest run failed)".
function stopTaskLabel(d, lng) {
  const M = i18n.msg(lng);
  const why = d.specChanged ? M.impact.staleSpec : d.unticked ? M.undo.label : M.evidenceGate.reason[d.reason] || d.reason;
  return "#" + d.number + ` (${why})`;
}
// The evidence gate at the end of a turn — hooks/stop-hook.js (Stop / SubagentStop) and `dev-spec stop-check`. It sends the
// turn back ({block: true, reason}) ONLY when (a) the message claims the work is done or verified (stopClaims — conservative;
// never when it says plainly what is not verified) AND (b) a feature active in the last STOP_RECENT_HOURS has ticked tasks
// verificationStatus reports unverified (a failed run, a note on a runnable _Verify:_, stale evidence, an unexpected pass,
// no evidence for a runnable _Verify:_…) or, every active task done, project checks without a passing run since the last
// task activity (suiteStatus). opts: { message, agent (the subagent type — a spec-implementer is checked on its REPORT: it
// never ticks tasks; a spec-simplifier on its simplification report), stopHookActive (the hook already sent this
// stop back once: never twice in a row) }. The reason is in the project language (a subagent's: its feature's). Read-only and bounded; a feature whose .state.json is unreadable
// is skipped — the gate never blocks on its own trouble.
// → { ok, block, why, lang, claims, features: [{feature, unverified: [{number, reason}], suite: [{name, status}]}], reason? }
function stopCheck(projectDir, opts = {}) {
  const pdir = path.resolve(projectDir);
  const lng = projectLang(pdir);
  const res = (block, why, extra) => Object.assign({ ok: true, block, why, lang: lng, claims: [], features: [] }, extra);
  if (opts.stopHookActive === true) return res(false, "stop-hook-active");
  const root = specsRoot(pdir);
  if (!isDirSafe(root)) return res(false, "no-specs");
  if (!stopCheckEnabled(pdir)) return res(false, "off");
  const cl = stopClaims(opts.message);
  const agent = typeof opts.agent === "string" ? opts.agent.trim() : "";
  if (agent && /(?:^|:)spec-implementer$/i.test(agent)) return implementerStopCheck(pdir, String(opts.message == null ? "" : opts.message), cl, res);
  if (agent && /(?:^|:)spec-simplifier$/i.test(agent)) return simplifierStopCheck(pdir, String(opts.message == null ? "" : opts.message), cl, res);
  if (!cl.claim) return res(false, "no-claim");
  if (cl.admitted) return res(false, "admitted", { claims: cl.claims });
  const since = Date.now() - STOP_RECENT_HOURS * 3600 * 1000;
  const features = [];
  const clean = [];
  // the activity of EVERY non-archived feature (one .state.json read each — cheap), then the STOP_MAX_FEATURES most
  // recently active are checked (verificationStatus / suiteStatus — the costly part), in folder order. The cap used to apply
  // to the folders first: the 51st feature alphabetically ("zeta", ticked a minute ago) was never looked at — `no-recent`.
  const recent = [];
  featureDirs(pdir).filter((x) => !x.archived).forEach((f, order) => {
    const state = readState(pdir, f.slug);
    if (state.invalid) return; // unreadable state: never block on it (doctor reports it)
    const last = stopActivity(state);
    if (last != null && last >= since) recent.push({ f, state, last, order });
  });
  const checked = recent.sort((a, b) => b.last - a.last || a.order - b.order).slice(0, STOP_MAX_FEATURES).sort((a, b) => a.order - b.order);
  for (const { f, state } of checked) {
    const tasksFile = path.join(f.dir, "tasks.md");
    const tracks = detectTracks(f.dir);
    const blocks = taskBlocks(activeTasks(readIfExists(tasksFile) || "", tracks) || "");
    const vs = verificationStatus(pdir, f.slug, f.dir);
    // A spike has no project-check gate anywhere (spec_finish, doctor and next_action close it on its decision): never here either.
    const suite = state.kind !== "spike" && blocks.length && blocks.every((b) => b.done) ? suiteStatus(pdir, state, f.dir).missing : [];
    if (!vs.unverifiedDetail.length && !suite.length) { clean.push(f.slug); continue; }
    features.push({ feature: f.slug, unverified: vs.unverifiedDetail, suite, file: phaseFile("tasks", state.kind) }); // a change's tasks are in change.md
  }
  if (!features.length) return res(false, clean.length ? "verified" : "no-recent", { claims: cl.claims, verifiedFeatures: clean });
  const S = i18n.msg(lng).stopGate;
  // The head says what is missing: ticked tasks without evidence, or — when only project checks are listed — the checks' runs.
  const lines = [features.some((f) => f.unverified.length) ? S.head : S.headSuite];
  for (const f of features) {
    if (f.unverified.length) {
      const shown = f.unverified.slice(0, STOP_TASKS_SHOWN).map((d) => stopTaskLabel(d, lng));
      lines.push(S.taskLine(f.feature, shown.join(", ") + (f.unverified.length > shown.length ? ", " + S.more(f.unverified.length - shown.length) : "")));
    }
    if (f.suite.length) lines.push(S.suiteLine(f.feature, suiteLabel(f.suite, lng)));
  }
  const firstTasks = features.find((f) => f.unverified.length);
  if (firstTasks) lines.push(S.todoTasks(firstTasks.feature, firstTasks.unverified[0].number, firstTasks.file));
  const firstSuite = features.find((f) => f.suite.length);
  if (firstSuite) lines.push(S.todoSuite(firstSuite.feature));
  lines.push(S.plainly);
  return res(true, "unverified", {
    claims: cl.claims,
    features: features.map((f) => ({ feature: f.feature, unverified: f.unverified.map((d) => ({ number: d.number, reason: d.reason, ...(d.specChanged ? { specChanged: true } : {}), ...(d.unticked ? { unticked: true } : {}) })),
      suite: f.suite.map((s) => ({ name: s.name, status: s.status })) })),
    reason: lines.join("\n"),
  });
}
// A subagent's status as the gates read it: its prose (stopProse) with a status TOKEN in inline code unwrapped first — only
// on a line that starts with "Status" ("**Status:** `DONE`" is a status, not code) — while every other code span still
// drops out ("`order.status === "blocked"`" or "with status `blocked`" in a commit line is no status; 1.22 reviews 2–3).
const statusProse = (message) => stopProse(String(message).replace(/^([ \t>*_#+-]*status\W{0,8})`\s*(done_with_concerns|done|blocked|needs_context|no_changes)\s*`/gim, "$1$2"));
const STATUS_DONE_RE = /(?<![\p{L}_])status\W{0,8}done(?:_with_concerns)?(?![\p{L}_])/iu;
const STATUS_NOT_DONE_RE = /(?<![\p{L}_])status\W{0,8}(?:blocked|needs_context)(?![\p{L}_])/iu;
// A spec-implementer's stop (SubagentStop): it never ticks tasks (the controller does, after review), so its gate is its
// REPORT — reporting DONE (or DONE_WITH_CONCERNS) for a task whose _Verify:_ holds a runnable command needs the report file
// (.specs/<feature>/.execution/task-N-report.md, named in the reply as the protocol asks) to carry each command and an exit
// code. BLOCKED / NEEDS_CONTEXT, no report path in the reply, or no runnable _Verify:_ → allowed.
function implementerStopCheck(pdir, message, cl, res) {
  // a status in backticks (`DONE`) is a status too — it used to read as no claim and skip the report
  const prose = statusProse(message);
  if (STATUS_NOT_DONE_RE.test(prose)) return res(false, "not-done");
  if (!cl.claim && !STATUS_DONE_RE.test(prose)) return res(false, "no-claim");
  // the LAST task-N-report.md path the reply names (a report wins over a brief) — "Task 2 builds on task 1 (see
  // …/task-1-report.md). Report: …/task-2-report.md" was checked against task 1's report and passed.
  const tailText = message.slice(-STOP_MESSAGE_MAX);
  const paths = [...tailText.matchAll(/\.specs[\\/]+([^\\/\s`'"()<>]+)[\\/]+\.execution[\\/]+task-(\d+)-(report|brief)\.md/gi)];
  const m = paths.filter((x) => x[3].toLowerCase() === "report").pop() || paths.pop();
  if (!m) return res(false, "no-task", { claims: cl.claims });
  const f = existingFeature(pdir, m[1]);
  if (!f.ok) return res(false, "no-task", { claims: cl.claims });
  const lng = featureLang(pdir, f.slug);
  const n = parseInt(m[2], 10);
  const stopText = readIfExists(path.join(f.dir, "tasks.md")) || "";
  // done's resolver (1.44: an active copy first — taskInactiveLines; one detectTracks read, only once a claim and a report path were found)
  const task = resolveTask(taskBlocks(stopText), n, taskInactiveLines(stopText, detectTracks(f.dir)));
  const verify = task ? taskMarkers(task).verify : [];
  const info = { claims: cl.claims, lang: lng, feature: f.slug, task: n };
  if (!verify.length) return res(false, "nothing-to-verify", info);
  const file = stopReportFile(pdir, path.join(f.dir, ".execution", `task-${n}-report.md`), tailText, m.index, `task-${n}-report.md`);
  const rel = toPosix(path.relative(pdir, file));
  const report = readStopReport(file);
  const X = i18n.msg(lng).stopGate.implementer;
  const flat = flatReport;
  let problem = null;
  if (report == null) problem = X.noReport(rel);
  else {
    const body = flat(report);
    // a _Verify:_ command is shown when the report holds its text, or a command it writes (a code span) that
    // IS a run of it by the evidence gate's matcher (runProvesVerify: `tests\x.test.js` = `tests/x.test.js`, quotes, a ` && ` join
    // of the task's commands) — the raw text compare bounced `node --test tests/login.test.js` for `_Verify: node --test tests\login.test.js_`.
    const spans = reportCommandSpans(report);
    const missing = verify.filter((c) => !body.includes(flat(c)) && !spans.some((s) => runProvesVerify({ command: s }, [c], pdir) || runProvesVerify({ command: s }, verify, pdir)));
    const list = (xs) => xs.map((c) => "`" + c + "`").join(", ");
    // the exit code must be the one the task needs — a must-pass _Verify:_ an exit 0 ("Status: DONE … exit
    // code: 1" was allowed), an _Expect: fail_ one a non-zero exit (its red run). Read per run — the codes of
    // each _Verify:_ command's OWN runs (verifyRunCodes), its LAST run deciding: any exit 0 anywhere passed "Ran `npm test` → exit
    // code: 1 … Ran `npm run lint` → exit code: 0". A +tdd report may show the red run and then the green one (the last is green).
    const xf = expectsFail(task);
    const per = verifyRunCodes(report, verify, pdir);
    const unrun = verify.filter((c, i) => !per[i].length);
    const wrong = verify.filter((c, i) => per[i].length && (xf ? per[i][per[i].length - 1] === 0 : per[i][per[i].length - 1] !== 0));
    const earlier = wrong.some((c) => { const k = per[verify.indexOf(c)]; return xf ? k.some((x) => x !== 0) : k.includes(0); }); // the right code, then the wrong one
    if (missing.length || unrun.length) problem = X.noRun(rel, list(missing.length ? missing : unrun));
    else if (wrong.length) problem = (xf ? (earlier ? X.lastNotFailing : X.notFailing) : (earlier ? X.lastNotPassing : X.notPassing))(rel, list(wrong));
  }
  if (!problem) return res(false, "report-ok", info);
  return res(true, "implementer-evidence", { ...info, report: rel, reason: [X.head(n, f.slug) + " " + problem, X.todo].join("\n") });
}
// the report file a subagent's reply names. `own`: the project's copy (.specs/<f>/.execution/<name>); `text` /
// `at`: the reply (its tail) and where the `.specs…` path it names starts. When that path is written out absolute — the controller
// hands the implementer the report path in the MAIN checkout (subagent-execution.md, parallel mode), or a subagent in a worktree
// writes its own copy — the file it names is read when it lies in the project or in another checkout of the project's repository
// (`git worktree`: the same common git dir) and exists; else the project's copy. A path elsewhere is never read.
function stopReportFile(pdir, own, text, at, name) {
  const lineStart = text.lastIndexOf("\n", at - 1) + 1;
  const head = text.slice(lineStart, at);
  const named = text.slice(at).match(/^\.specs[\\/]+[^\\/\s`'"()<>]+[\\/]+\.execution[\\/]+/i);
  if (!named || head.length > 4096) return own;
  let repo; // the project's git common dir, read once (undefined: not yet)
  for (let j = 0; j < head.length; j++) {
    if (j > 0 && !/[\s`'"(<:=*>]/.test(head[j - 1])) continue;
    if (!/^(?:[A-Za-z]:[\\/]|[\\/])/.test(head.slice(j))) continue;
    const prefix = head.slice(j);
    if (isNetworkPath(prefix)) continue;
    const dir = path.resolve(guardTargetPath(prefix));
    let inRepo = sessionSame(dir, pdir);
    if (!inRepo) {
      if (repo === undefined) { const g = gitCheckoutOf(pdir); repo = g ? g.commonDir : null; }
      const g = repo ? gitCheckoutOf(dir) : null;
      inRepo = !!g && sessionSame(g.commonDir, repo);
    }
    if (!inRepo) continue;
    const file = path.join(dir, named[0], name);
    if (fs.existsSync(file)) return file;
  }
  return own;
}
// the exit codes of each _Verify:_ command's OWN runs in an implementer's report, in order → [[codes of verify[0]'s
// runs], [verify[1]'s], …]. Every other command a report shows (`npm run lint` → exit 0) has codes of its own: "Ran `npm test` → exit
// code: 1 … Ran `npm run lint` → exit code: 0" passed as a green task (any exit 0 anywhere counted). Read line by line (the report as
// written, each line's backticks dropped): a MENTION is a code span — a run of the _Verify:_ commands it proves by the evidence
// gate's matcher (runProvesVerify: one of them, or a ` && ` join of all), else another command — or a _Verify:_ command's own text
// on the line (`$ npm test`, a transcript); an exit code (reportExitCodes) belongs to the last mention before it on its line, else
// to the first one after it there ("exit 0 for `npm test`"), else to the last mention of the lines above (an output block under
// its command). A syntactically incomplete span (`npm test &&` — proofIncomplete) runs nothing it names. Bounded: the report is
// already ≤ STOP_REPORT_MAX; ≤ 500 spans of ≤ 4000 characters are matched, as reportCommandSpans.
function verifyRunCodes(report, verify, pdir) {
  const per = verify.map(() => []);
  const flatV = verify.map(flatReport);
  const words = flatV.map((v) => (v ? new RegExp("(?<![\\w-])" + v.split(" ").map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[ \\t]+") + "(?![\\w-])", "g") : null));
  const proves = (cmd) => {
    if (proofIncomplete(cmd)) return [];
    const all = runProvesVerify({ command: cmd }, verify, pdir);
    return verify.map((c, i) => i).filter((i) => all || flatReport(cmd) === flatV[i] || runProvesVerify({ command: cmd }, [verify[i]], pdir));
  };
  let current = null; // the verify indices the codes below belong to ([] = another command), null = none named yet
  let spansSeen = 0;
  for (const raw of String(report).split(/\r?\n/)) {
    const marks = []; // { at, to, prov: [verify indices] }
    let text = "", k = 0;
    for (const m of raw.matchAll(/``\s?([^`\n]+?)\s?``|`([^`\n]+)`/g)) {
      text += raw.slice(k, m.index).replace(/`/g, "");
      const cmd = (m[1] !== undefined ? m[1] : m[2]).trim();
      const at = text.length;
      text += cmd;
      k = m.index + m[0].length;
      // (a span that is an exit code itself — "`exit 0`", "exit code: `1`" — is no command)
      const codeSpan = /^-?\d+$/.test(cmd) || reportExitCodes(cmd).some((x) => x.index === 0);
      if (cmd && !codeSpan && cmd.length <= 4000 && spansSeen++ < 500) marks.push({ at, to: text.length, prov: proves(cmd) });
    }
    text += raw.slice(k).replace(/`/g, "");
    words.forEach((re, i) => {
      if (!re) return;
      re.lastIndex = 0;
      for (let w; (w = re.exec(text));) if (!marks.some((x) => w.index >= x.at && w.index < x.to)) marks.push({ at: w.index, to: w.index + w[0].length, prov: [i] });
    });
    marks.sort((a, b) => a.at - b.at);
    for (const c of reportExitCodes(text)) {
      if (marks.some((x) => c.index >= x.at && c.index < x.to)) continue; // inside a command (`node -e "process.exit(0)"`): no code
      let owner = null;
      for (const x of marks) if (x.at < c.index) owner = x;
      if (!owner) owner = marks.find((x) => x.at > c.index) || null;
      for (const i of owner ? owner.prov : current || []) per[i].push(c.code);
    }
    if (marks.length) current = marks[marks.length - 1].prov;
  }
  return per;
}
// The commands a report writes in code spans (`…` or ``…``) — what the implementer's gate matches against a _Verify:_.
// Bounded: at most 500 spans, each ≤ 4000 characters (the evidence gate's command limit).
function reportCommandSpans(report) {
  const out = [];
  for (const m of String(report).matchAll(/``\s?([^`\n]+?)\s?``|`([^`\n]+)`/g)) {
    const s = (m[1] !== undefined ? m[1] : m[2]).trim();
    if (s && s.length <= 4000) out.push(s);
    if (out.length >= 500) break;
  }
  return out;
}
// A subagent's report, at most STOP_REPORT_MAX bytes of it (null when it can't be read) — the stop gates read one file
// each: the implementer's from its start, the simplifier's from its END (`tail`), where its final runs are. A
// UTF-16 report (a BOM — Windows PowerShell 5.1's `>` / Out-File write one) is decoded as such (decodeText), its tail read from an
// even offset so the code units stay aligned; a leading BOM is dropped.
function readStopReport(file, tail) {
  if (specsReadBlocked(file)) return null; // the read gate (1.41.1): a linked report is none — the gate says it is missing
  try {
    const fd = fs.openSync(file, "r");
    try {
      const size = fs.fstatSync(fd).size;
      const bom = Buffer.alloc(2);
      const bn = size >= 2 ? fs.readSync(fd, bom, 0, 2, 0) : 0;
      const le = bn === 2 && bom[0] === 0xff && bom[1] === 0xfe, be = bn === 2 && bom[0] === 0xfe && bom[1] === 0xff;
      let len = Math.min(STOP_REPORT_MAX, size), pos = tail ? size - len : 0;
      if ((le || be) && pos % 2) { pos++; len--; }
      const buf = Buffer.alloc(len);
      const n = fs.readSync(fd, buf, 0, len, pos);
      let text;
      if (pos === 0) text = decodeText(buf, n); // the BOM, when there is one, is in the buffer
      else if (le) text = buf.toString("utf16le", 0, n - (n % 2));
      else if (be) text = Buffer.from(buf.subarray(0, n - (n % 2))).swap16().toString("utf16le");
      else text = buf.toString("utf8", 0, n);
      return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    } finally { fs.closeSync(fd); }
  } catch { return null; }
}
// A report or a command as the gates compare them: backticks dropped, whitespace runs collapsed.
const flatReport = (s) => s.replace(/`/g, "").replace(/\s+/g, " ").trim();
// The exit codes a (flattened) report writes out, in order, with where each sits: "exit 0", "exit code: 1", "exitCode 0",
// "exited with code 0", "exit status 2", PT "código de saída 0", ES "código de salida 0".
function reportExitCodes(body) {
  return [...body.matchAll(/(?<![\p{L}_])(?:exit(?:ed)?(?:\s+with)?(?:[\s_-]*(?:code|status))?|c[óo]digo\s+de\s+(?:sa[íi]da|salida))\W{0,4}(-?\d+)/giu)]
    .map((x) => ({ code: parseInt(x[1], 10), index: x.index }));
}
// The runs a simplification report proves its claim with: everything after its LAST "## Final runs" heading (a heading at
// the margin, any level; English-stable like a marker — PT "Execuções finais" / ES "Ejecuciones finales" are read too) to
// the END of the file — the section is the report's last, so nothing after it ends it: a "# pass 212" output line can't,
// and a revert round written below it without a new heading still counts. A run is ONE line at the margin: an optional
// bullet, the command in backticks (``double`` when it holds one), then its exit code — "- `npm test` → exit 0 (212
// passing)" — or an indented bullet with both (a run nested under a group). Other indented lines are output and fenced
// blocks (counted from the heading — the read window may start inside one) are skipped, so a code quoted in output never
// counts, and a command that starts with a check's (`npm test -- t/x.test.js`) is another command. Text reads have
// limits — a run pasted only inside a fenced transcript is not seen; spec_finish's code-changed is the hard gate.
// → null without such a heading, else [{command (flattened), code (null: the line names none)}] — a command's last line wins.
function finalRuns(report) {
  const lines = report.split(/\r?\n/);
  let start = -1;
  lines.forEach((s, i) => { if (/^#{1,6}\s*(?:final runs|execu[çc][õo]es finais|ejecuciones finales)(?![\p{L}])/iu.test(s)) start = i; });
  if (start < 0) return null;
  const runs = new Map();
  let fence = false;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^\s{0,3}(?:`{3,}|~{3,})/.test(lines[i])) { fence = !fence; continue; }
    if (fence) continue;
    const m = lines[i].match(/^(\s*)((?:[-*+]|\d+[.)])\s+)?(?:``\s?(.+?)\s?``|`([^`]+)`)(.*)$/);
    if (!m) continue;
    const code = (reportExitCodes(flatReport(m[5]))[0] || {}).code;
    // indented, only a bullet + a command + its exit code is a run (one nested under a group bullet — a failing one
    // was skipped as output); any other indented line is output
    if (m[1] && !(m[2] && code !== undefined)) continue;
    const command = flatReport(m[3] !== undefined ? m[3] : m[4]);
    runs.delete(command);
    runs.set(command, code === undefined ? null : code);
  }
  return [...runs].map(([command, code]) => ({ command, code }));
}
// a spec-simplifier's stop (SubagentStop): it rewrites code that is already reviewed and verified, so its DONE (or
// DONE_WITH_CONCERNS) needs its report (.specs/<feature>/.execution/simplify-report.md, named in the reply) to END with the
// proof — a "## Final runs" section (finalRuns) where every run exits 0 and, with project checks (meta.checks), each check's
// command is one of them. A baseline run higher up never stands in, a failed run never hides behind a later passing one,
// and a run line without its exit code is no proof. BLOCKED / NEEDS_CONTEXT / NO_CHANGES, no claim, or no report path in
// the reply → allowed.
function simplifierStopCheck(pdir, message, cl, res) {
  const prose = statusProse(message);
  if (STATUS_NOT_DONE_RE.test(prose)) return res(false, "not-done");
  if (/(?<![\p{L}_])status\W{0,8}no_changes(?![\p{L}_])/iu.test(prose)) return res(false, "no-changes");
  if (!cl.claim && !STATUS_DONE_RE.test(prose)) return res(false, "no-claim");
  const tailText = message.slice(-STOP_MESSAGE_MAX);
  const m = tailText.match(/\.specs[\\/]+([^\\/\s`'"()<>]+)[\\/]+\.execution[\\/]+simplify-report\.md/i);
  if (!m) return res(false, "no-report", { claims: cl.claims });
  const f = existingFeature(pdir, m[1]);
  if (!f.ok) return res(false, "no-report", { claims: cl.claims });
  const lng = featureLang(pdir, f.slug);
  const info = { claims: cl.claims, lang: lng, feature: f.slug };
  const file = stopReportFile(pdir, path.join(f.dir, ".execution", "simplify-report.md"), tailText, m.index, "simplify-report.md");
  const rel = toPosix(path.relative(pdir, file));
  const report = readStopReport(file, true);
  const X = i18n.msg(lng).stopGate.simplifier;
  const checks = [...new Set(projectChecks(pdir).checks.map((c) => flatReport(c.command)))];
  let problem = null;
  if (report == null) problem = X.noReport(rel);
  else {
    const runs = finalRuns(report);
    if (!runs || !runs.length) problem = X.noFinal(rel);
    else {
      const list = (a) => a.map((c) => "`" + c + "`").join(", ");
      // a check's run is the run line that IS a run of its command by the evidence gate's matcher
      // (runProvesVerify — `\` vs `/`, quotes, spacing), the same text first; the last such line wins (finalRuns keeps each
      // command's last line, in order). A longer command (`npm test -- t/x.test.js`) is still another run.
      const runOf = (c) => {
        let hit = null;
        for (const r of runs) if (r.command === c || runProvesVerify({ command: r.command }, [c], pdir)) hit = r;
        return hit;
      };
      const proven = new Set();
      const unrun = checks.filter((c) => { const r = runOf(c); if (r) proven.add(r); return !r || r.code == null; })
        .concat(runs.filter((r) => r.code == null && !proven.has(r)).map((r) => r.command));
      const failing = runs.filter((r) => r.code != null && r.code !== 0).map((r) => r.command);
      if (unrun.length) problem = X.noRun(rel, list(unrun));
      else if (failing.length) problem = X.notPassing(rel, list(failing));
    }
  }
  if (!problem) return res(false, "simplify-ok", info);
  return res(true, "simplifier-evidence", { ...info, report: rel, reason: [X.head(f.slug) + " " + problem, X.todo].join("\n") });
}

// The scope guard's decision for a code file once some feature has approved, unfinished tasks (guardCheck, level "scope"):
// allowed when an OPEN task of one of those features names it in _Implements:_ — the file itself (implementsKey: anchors,
// backticks, ./ and case where the file system folds it dropped), a folder above it, or a glob matching it — and for a test
// file (tests are planned by T-ID in test-plan.md, not in _Implements:_ — at level tests a PROTECTED test was decided before, in
// guardCheck); otherwise "ask", naming the likely task: one that plans a file in the same folder, else the nearest folder, else the
// next open task. Text reads only. blocksOf: each feature's active task blocks (guardCheck parsed them); level: "scope" | "tests".
function scopeGuardDecision(pdir, abs, features, blocksOf, allow, extra, level) {
  const rel = toPosix(path.relative(pdir, abs));
  const fold = (s) => (FOLD_CASE ? s.toLowerCase() : s);
  const key = fold(rel);
  if (isTestFile(rel)) return allow("test-file", { level, covering: features, ...extra });
  const usable = (k) => !!k && k !== "." && !/^\[.*\]$/.test(k) && !/^(?:tbd|todo|n\/?a|none|-+|…|\.{3})$/i.test(k) && !k.split("/").includes("..");
  const open = [];
  let scheduled = null; // the first feature's next task by next_task's rule (_Depends:_ all done)
  for (const name of features) {
    const blocks = blocksOf.get(name) || [];
    const sn = scheduled ? null : taskSchedule(blocks).next;
    if (sn) scheduled = { feature: name, number: sn.number };
    for (const b of blocks) {
      if (b.done) continue;
      const refs = [];
      for (const ref of taskMarkers(b).implements) {
        let r = implementsRel(ref);
        if (path.isAbsolute(r)) { const a = insideDirAlias(pdir, path.resolve(r)); r = a ? toPosix(path.relative(pdir, a)) : ""; } // an alias of the project counts
        if (usable(r)) refs.push({ rel: r, key: fold(r), glob: isImplementsGlob(r) });
      }
      open.push({ feature: name, number: b.number, refs });
    }
  }
  const covers = (r) => (r.glob ? globMatcher(r.key)(key) : r.key === key || key.startsWith(r.key + "/"));
  const hit = open.find((t) => t.refs.some(covers));
  if (hit) return allow("in-scope", { level, covering: features, task: { feature: hit.feature, number: hit.number }, ...extra });
  // The likely task: a planned file (or a glob's literal folders) in the same folder, else the longest shared folder prefix.
  const globBase = (k) => { const parts = k.split("/"), lit = []; for (let i = 0; i < parts.length - 1 && !/[*?{]/.test(parts[i]); i++) lit.push(parts[i]); return lit.join("/") || "."; };
  const folderOf = (r) => (r.glob ? globBase(r.key) : path.posix.dirname(r.key));
  const fileDir = path.posix.dirname(key);
  const shared = (a) => { const x = a === "." ? [] : a.split("/"), y = fileDir === "." ? [] : fileDir.split("/"); let i = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; return i; };
  let likely = null;
  for (const t of open) {
    for (const r of t.refs) {
      const d = folderOf(r);
      const score = d === fileDir ? Infinity : shared(d);
      if (score > 0 && (!likely || score > likely.score)) likely = { t, r, score };
    }
  }
  const S = i18n.msg(projectLang(pdir)).scopeGuard;
  const next = (scheduled && open.find((t) => t.feature === scheduled.feature && t.number === scheduled.number)) || open[0] || null;
  const hint = likely ? S.hint[likely.score === Infinity ? "same-folder" : "nearby"](likely.t.number, likely.t.feature, likely.r.rel)
    : next ? S.hint.next(next.number, next.feature) : "";
  const pick = likely ? likely.t : next;
  const list = (xs) => xs.slice(0, 3).join(", ") + (xs.length > 3 ? ", …" : "");
  return { guard: true, level, decision: "ask", why: "out-of-scope", file: rel, covering: features,
    ...(pick ? { likely: { feature: pick.feature, number: pick.number, via: likely ? (likely.score === Infinity ? "same-folder" : "nearby") : "next" } } : {}),
    ...(extra.forced ? { forced: extra.forced } : {}),
    reason: S.ask(rel, list(features), hint, level).replace(/ {2,}/g, " ") + (extra.note ? " " + extra.note : "") };
}

module.exports = { guardEnabled, guardCheck, setGuard, APPROVAL_GUARD_LEVELS, APPROVAL_SHELL_TOOLS, CLI_SWITCHES,
  approvalCandidate, APPROVAL_WRITERS_ANY, APPROVAL_REMOVERS, APPROVAL_MOVERS, APPROVAL_WRITERS_TARGET,
  APPROVAL_WRITERS_INPLACE, approvalGuardInput, rawApprovalGuard, approvalGuardLevel, setApprovalGuard, shellCommandWords,
  approvalGuardState, guardTracked, guardFloor, setFloor, recordRevocation, floorRecordNote, ratchetedMeta, // 1.46 the guards' floor
  approvalGuardDecision, removedFolders, wholeProjects, // 1.52 (the hook: the folders a command takes whole, the projects in them)
  STOP_RECENT_HOURS, guardLevel, guardInput, stopCheckEnabled, setStopCheck, stopProse, stopPlain,
  reviewModelsInput, reviewModelsSetting, setReviewModels, // 1.36 the review panel (meta.reviewModels)
  stopClaimSources, STOP_FILTER_SOURCES, stopClaimFilter, stopClaims, stopActivity, recordSpecEdit, stopCheck, devSpecGlob, shellGlob,
  globMayName, DEVSPEC_GLOB, // 1.41.1 the guard's one glob matcher (its devSpecGlob reading — tested where no CLI name reaches it)
  shellPathFacts, // 1.41.1 fix round 1: its `reads` beside globMayName's (each segment's glob read once per path)
  shellPathFactsOf, SHELL_FACTS, SHELL_FACTS_MAX, // 1.51: the readings made (not kept), the memo (a test empties it) and its bound
  ownSegs, shellStateCopy, // 1.51 review 1: their reads (the marks walked, the copies asked for — counts the cost rows keep)
  SEG_MAY, SEG_MAY_MAX, // 1.50 review 3: a glob segment's answers kept, and their bound (its row: never past it)
  shellHoldsSpecs, // 1.48 (tested with a reading's ctx no caller makes: one that says nothing of the folder it runs in)
  guardTargetPath, SESSION_MAX_UP, worktreeProject, sessionProject, sessionPath, sessionSame, readStopReport, approvalEditTargets,
  approvalCommand, // 1.36 guard tests: the lift line a protected test's ask names (protect.js) — the approval guard's own builder
  // the shell's file operations, fed scripts, MCP file tools, the edit guard on the shell
  APPROVAL_WRITERS_OTHER, braceExpand, PS_FILE_ALIASES, PS_FILE_CMDLETS, shellWriteTargets,
  statusProse, STATUS_NOT_DONE_RE, STOP_MESSAGE_MAX, // 1.45 the autopilot's pause (engine/autopilot.js) — a broader reading of these, never the gates'
  __link };
