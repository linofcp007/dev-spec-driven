"use strict";

/**
 * dev-spec-driven engine — the edit guard, the guards' settings and floor, and the stop gate.
 * Guard mode (meta.guard: on | scope | tests — hooks/guard-hook.js; tests' protected tests: protect.js), the end-of-turn stop gate (hooks/stop-hook.js: a "done"
 * claim with unverified recent ticks is sent back), the approval guard's level and the guards' record (the floor, 1.46). The approval guard's
 * decision over a payload is approval.js's, and the shell reading behind it four modules' (1.53: the file had passed what Semgrep reads
 * within its time limit): shell-lex.js (its words, the lexer), shell-git.js (git's pathspecs), shell-files.js (what a command writes),
 * shell-folders.js (the folders it takes whole). CLI_SWITCHES (the CLI's boolean switches: mcp/lib/probe.js, where the CLI reads it before the
 * engine loads, 1.30) is this module's export.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const path = require("path");
const i18n = require("../i18n.js");
// guardTargetPath(p, win?): a Write / Edit target as the Windows file system reads it — an NTFS stream suffix on the last segment
// dropped (`a.ts::$DATA` IS a.ts), Git Bash's `/c/…` read as `C:/…` (both were read as no code / outside the project and allowed with
// the guard on). approvalEditTargets(fp, cwd, win?): the paths the file system reads a target as — resolved (`./`, `..`, a stream
// suffix taken out) plus its real path on every platform (an 8.3 short name, a folder linked to .specs/); never a disk call on a
// network path. ONE reading, the project probe's (mcp/lib/probe.js fsTargetPath / editTargets — the cases there): the approval hook's
// pre-check reads the same functions before the engine loads.
const { fsTargetPath: guardTargetPath, editTargets: approvalEditTargets } = require("../probe.js");
const { realPathLoose, foreignShare, CLI_SWITCHES } = require("../probe.js"); // load time
// 1.46 the guards' floor (probe.js — the hooks read the same, before the engine loads): the repositories holding a project (gitSites), a
// site's record read raw (siteRecordRead), THE parse of an entry and the max over the sites (ratchetFloorOf), the ladders' order.
const { ladderRank, gitSites, siteRecordRead, ratchetEntryOf, ratchetEntryBroken, ratchetReader, ratchetFloorOf, ratchetMeta, RATCHET_LADDERS, specsHoldProject, jsonText } = require("../probe.js"); // load time
const { CTX } = require("./ctx.js"); // load time — the read-cache scope the floor's reading is memoized in
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let projectLang, insideDirAlias, toPosix, FOLD_CASE, isCodeFile, specsRoot, safeReaddir, isFeatureFolder, stateData, isObj, readIfExists, taskBlocks,
  activeTasks, detectTracks, spikeInfo, approvedContentSame, protectedTestDecision, isTestFile, isNetworkPath, folderHoldsCode, globMatcher,
  isDevSpecDir, withinRoot, withRoadmapLock, readRoadmap, writeRoadmap, loadRoadmap, roadmapPath, existsRaw, readCacheKey, userDefaults, own, ensureDir,
  withLockFile, ROADMAP_LOCK_FILE, mergeTime, writeFileAtomic, normalizeLang, builtinStopGate, replaceHtmlCommentSpans, guessLang, isRecord,
  evidenceRecords, existingFeature, withFeatureLock, readState, statePath, isDirSafe, featureDirs, verificationStatus, suiteStatus, phaseFile,
  suiteLabel, featureLang, resolveTask, taskInactiveLines, taskMarkers, runProvesVerify, expectsFail, proofIncomplete, specsReadBlocked, decodeText,
  projectChecks, taskSchedule, implementsRel, isImplementsGlob;
// approvedContentSame: gates.js (the guard's stale tasks approval) · proofIncomplete: evidence.js (an incomplete command runs nothing) · folderHoldsCode:
// scan.js (a folder a command removes or moves as a whole, read for code) · builtinStopGate: markdown.js (the stop gate's lists of every language from the
// corpus) · protectedTestDecision: protect.js (1.36 guard tests) · existsRaw, specsReadBlocked: files.js, the read gate (1.41.1: a linked roadmap.json
// is a gone one; a linked report is none) · readCacheKey, withLockFile, ensureDir, ROADMAP_LOCK_FILE, stateData, mergeTime: files.js, state.js (the floor).
let SHORT_DISK_UP; // shell-files.js
let guardRank, GUARD_LEVELS; // approval.js
function __link(E) { ({ projectLang, insideDirAlias, toPosix, FOLD_CASE, isCodeFile, specsRoot, safeReaddir, isFeatureFolder, stateData, isObj, readIfExists, taskBlocks,
  activeTasks, detectTracks, spikeInfo, approvedContentSame, protectedTestDecision, isTestFile, isNetworkPath, folderHoldsCode, globMatcher,
  isDevSpecDir, withinRoot, withRoadmapLock, readRoadmap, writeRoadmap, loadRoadmap, roadmapPath, existsRaw, readCacheKey, userDefaults, own, ensureDir,
  withLockFile, ROADMAP_LOCK_FILE, mergeTime, writeFileAtomic, normalizeLang, builtinStopGate, replaceHtmlCommentSpans, guessLang, isRecord,
  evidenceRecords, existingFeature, withFeatureLock, readState, statePath, isDirSafe, featureDirs, verificationStatus, suiteStatus, phaseFile,
  suiteLabel, featureLang, resolveTask, taskInactiveLines, taskMarkers, runProvesVerify, expectsFail, proofIncomplete, specsReadBlocked, decodeText,
  projectChecks, taskSchedule, implementsRel, isImplementsGlob, SHORT_DISK_UP, guardRank, GUARD_LEVELS } = E); }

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
      if (foreignShare(gitDir, d)) return null; // (1.62)
      let common = null;
      try { common = path.resolve(gitDir, fs.readFileSync(path.join(gitDir, "commondir"), "utf8").trim()); } catch { common = null; }
      if (common && foreignShare(common, d)) return null;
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
// may rewrite (1.46 R1-RAT-02: a rewrite from {} dropped the broken text's deny and every other project's entry). One reading of the text
// (probe.js ratchetReader — 1.57: each entry was written out and parsed again, and a value nested thousands of levels deep threw there on
// Node 18 – 24: init failed with a stack overflow).
function recordWhole(text, key) {
  const read = ratchetReader(text);
  if (!read.shaped) return false;
  return [key, ...Object.keys(read.json.ratchet.projects)].every((k) => { const e = read(k); return !(e && e.broken); });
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
// until (the after-check's raise): the time this look may take — past it, it throws.
function notRecordWhy(commonDir, raise, revoke, until) {
  if (specsHoldProject(path.join(commonDir, ".specs"), undefined, until)) return "notRecord";
  const r = siteRecordRead(commonDir);
  if (r === "none" || r === "broken") return null;
  let j;
  try { j = JSON.parse(r.text.charCodeAt(0) === 0xfeff ? r.text.slice(1) : r.text); } catch { return null; }
  if (isObj(j) && isObj(j.ratchet)) return null;
  return raise ? "broken" : revoke ? "unparsed" : "notRecord";
}
// THE door to a site's record (writeSite's, and 1.57 raiseRecord's): the folder pinned, the refusals, the lock, and fn(r, write) under it
// — r: siteRecordRead's answer as it is now; write(text) → null | the refusal. raise / revoke: what notRecordWhy answers for.
function onRecord(commonDir, raise, revoke, waitMs, fn, until) {
  // (1.46.1 R1461-01) the site pinned to its REAL path once — every check, the lock and the write on it, never again through a link the
  // walk met (a junction in the commondir's path, flipped after the check, sent the write into another project's .specs/) — and that
  // path read again right before the write: a link made on it since → refused (notFolder). Stated: a folder swapped in the instant
  // between that last reading and the temp file's open.
  let real;
  try { real = fs.realpathSync.native(commonDir); } catch (e) { return { ok: false, why: "error", detail: String(e && e.message || e) }; }
  const specs = path.join(real, ".specs");
  const fold = (p) => (FOLD_CASE ? p.toLowerCase() : p);
  const stillPinned = () => { try { return fold(fs.realpathSync.native(specs)) === fold(specs); } catch { return false; } };
  const notRecord = (why) => (why === "notRecord" ? { ok: false, why, detail: specs } : { ok: false, why });
  // never through a .specs that is no plain folder (1.46 W2: a link / junction / file planted there) — nor a set: refused, said
  let st = null;
  try { st = fs.lstatSync(specs); } catch { st = null; }
  if (st && (st.isSymbolicLink() || !st.isDirectory())) return { ok: false, why: "notFolder" };
  const pre = st ? notRecordWhy(real, raise, revoke, until) : null; // (1.46.1) no lock, no .gitignore made in a project's .specs
  if (pre) return notRecord(pre);
  try { ensureDir(specs); } catch (e) { return { ok: false, why: "error", detail: String(e && e.message || e) }; }
  const fail = (why) => () => ({ ok: false, why });
  return withLockFile(path.join(specs, ROADMAP_LOCK_FILE), () => {
    const nr = notRecordWhy(real, raise, revoke, until); // (1.46.1, under the lock: as it is now)
    if (nr) return notRecord(nr);
    return fn(siteRecordRead(real), (text) => { // under the lock: the record as it is now (no memo)
      if (!stillPinned()) return { ok: false, why: "notFolder" }; // (1.46.1 R1461-01) a link made on the pinned path since the checks
      try { writeFileAtomic(path.join(specs, "roadmap.json"), text); return null; } catch (e) { return { ok: false, why: "error", detail: String(e && e.message || e) }; }
    });
  }, { waitMs, onBusy: fail("busy"), onRefused: fail("notFolder") });
}
function writeSite(s, patch, mode, revoke) {
  const raise = mode === "raise";
  return onRecord(s.commonDir, raise, revoke, raise ? 0 : undefined, (r, write) => {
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
    let changed = false, lowered = false, levels = false, guardDown = false;
    for (const k of Object.keys(patch)) {
      const v = patch[k], was = own(next, k) ? next[k] : undefined;
      const rv = ladderRank(k, v), rw = ladderRank(k, was);
      if (rv < 0 || (raise ? rv <= rw : rv === rw && was !== undefined)) continue;
      if (rw > rv) lowered = true;
      if (k === "approvalGuard" && (rw > rv || (own(projects, s.key) && ratchetEntryBroken(projects[s.key])))) guardDown = true; // (its own broken entry: read at the strictest)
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
    // (1.57) nor one that takes no approval guard down (a revocation, an edit guard raised): the meta held above its entries fell with it,
    // and the after-check, which counts the meta, put the record back without the revocation
    const held = raise || !guardDown || (!whole && Object.keys(projects).some((k) => ratchetEntryBroken(projects[k])));
    let top = held && isObj(rec.meta) ? Math.max(0, ladderRank("approvalGuard", rec.meta.approvalGuard)) : 0;
    for (const k of Object.keys(projects)) if (isObj(projects[k])) top = Math.max(top, ladderRank("approvalGuard", projects[k].approvalGuard));
    rec.meta = Object.assign(isObj(rec.meta) ? rec.meta : {}, { approvalGuard: APPROVAL_GUARD_LEVELS[top] });
    rec.ratchet = Object.assign(ratchet, { v: 1, projects });
    // (1.57) compact, whatever its depth (probe.js jsonText): indented, a value nested a thousand levels deep made 2 KB a 2 MB record
    return write(jsonText(rec) + "\n") || (lowered ? { ok: true, changed: true, lowered: true } : { ok: true, changed: true });
  });
}
// (1.57) The after-check's carry (engine/after.js): what another record held raised into the record of commonDir — raised(text now | null:
// none there) → the text to write | null (it holds all of it already) | undefined (it can't be raised into). Never through a link, never a
// project's .specs, never a record that can't be read (onRecord, as a raise). until: no look at that .specs past it (throws). → { ok: true,
// changed? } | { ok: false, why }
function raiseRecord(commonDir, raised, waitMs, until) {
  return onRecord(commonDir, true, null, waitMs, (r, write) => {
    const text = r === "broken" ? undefined : raised(r === "none" ? null : r.text);
    if (text === undefined) return { ok: false, why: "broken" };
    return text === null ? { ok: true } : write(text) || { ok: true, changed: true };
  }, until);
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
// …an admission's, whose labels and breaks make it ten times a claim's size (20–80 ms to compile) — key: the words it needs, what surrounds
// them left out: `in(text)` false → the pattern can't match, and is never built. No key: always true.
function stopAdmission(source, flags, key) {
  const p = stopLazyPattern(source, flags, null), words = key ? stopLazyPattern(key, "iu", null) : null;
  p.key = key;
  p.in = (text) => !words || words.re.test(text);
  return p;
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
  // triggers / admissions: built on first use too (a text scanned as its one-byte projection runs rewritten copies of them), an admission
  // only for a text that holds its key (stopAdmission; i18n stopGate.admissions [pattern, key])
  let trig = null;
  STOP_PATTERNS = {
    claims: g.claims.map((c) => stopLazyPattern(STOP_WORD.pre + c.source + STOP_WORD.post, STOP_WORD.flags, new Set(c.langs))),
    triggerSources: new Map(g.triggers.map(([b, src]) => [b, STOP_WORD.pre + src + STOP_WORD.post])), // flags "iu"
    get triggers() { return trig || (trig = new Map([...this.triggerSources].map(([b, src]) => [b, new RegExp(src, "iu")]))); },
    admissions: g.admissions.map((src, i) => stopAdmission(STOP_WORD.pre + src + STOP_WORD.post, STOP_WORD.flags, g.admissionKeys[i])),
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
// The message's tail without its fences and comments · a text without its quoted lines: stopProse's two ends, its code spans cut between them.
function stopBare(message) {
  const s = String(message == null ? "" : message).replace(/\r\n?/g, "\n");
  return replaceHtmlCommentSpans(s.slice(-STOP_MESSAGE_MAX).replace(RE_STOP_FENCE, "$1"), () => " ");
}
const stopUnquoted = (text) => text.split("\n").filter((l) => !RE_STOP_QUOTE.test(l)).join("\n");
const stopProse = (message) => stopUnquoted(stopBare(message).replace(RE_STOP_CODE, " "));
// The same prose as the ADMISSIONS read it (1.53): what the message still says. Text struck through (`~~I did not run the tests~~`) is
// withdrawn: out, with one of the blanks around it — a strike as GFM renders it: two tildes, no blank inside them, within one paragraph,
// row or list item; a run of three or more, or one with no partner, is text. And a code span glued to what stands before it leaves two
// blanks, as one written apart does: "não verifiquei`X`" noticed no X, its sentence does not end there. The claims, and the Stop hook's pre-filter, read
// stopProse: a claim struck through still claims.
const RE_STOP_SAID = /`[^`\n]*`|~{2,}|\n(?=[ \t]*(?:\n|$|[-+*>#|]|\d{1,9}[.)][ \t]))/g;
function stopSaid(bare) {
  const blank = (c) => c === undefined || /\s/.test(c);
  const out = []; // the pieces kept
  let at = 0, open = null; // the strike that may close: { n: the pieces before it, blank: a blank (or nothing) before it }
  for (const m of bare.matchAll(RE_STOP_SAID)) {
    const t = m[0], before = bare[m.index - 1];
    out.push(bare.slice(at, m.index));
    at = m.index + t.length;
    if (t === "\n") open = null;
    if (t[0] === "`") out.push(blank(before) ? " " : "  ");
    else if (t === "~~" && open && !blank(before)) {
      out.length = open.n;
      if (open.blank && (bare[at] === " " || bare[at] === "\t")) at++;
      open = null;
    } else {
      if (t === "~~" && !blank(bare[at])) open = { n: out.length, blank: blank(before) };
      out.push(t);
    }
  }
  return stopUnquoted(out.join("") + bare.slice(at));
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
  const table = L1.latin1Table([...P.claims.map((c) => c.source), ...P.triggerSources.values(), ...P.admissions.map((a) => a.source)]);
  if (!table) return (STOP_LATIN1 = null);
  const re = (src, flags) => new RegExp(L1.latin1Pattern(src, table), flags);
  const claims = P.claims.map((c) => stopLazyPattern(L1.latin1Pattern(c.source, table), c.flags, c.langs)); // built on first use, as P's
  const triggers = new Map([...P.triggerSources].map(([b, src]) => [b, re(src, "iu")]));
  const admissions = P.admissions.map((a) => stopAdmission(L1.latin1Pattern(a.source, table), a.flags, a.key)); // the key reads the prose itself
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
// opts.allPatterns (tests): run every claim pattern, whatever the triggers say, and every admission, whatever its key — the answer must be the same. opts.plain (tests): scan
// the prose as it is, never its one-byte projection (stopScan) — the answer must be the same.
function stopClaims(message, opts = {}) {
  const bare = stopBare(message), prose = stopPlain(stopUnquoted(bare.replace(RE_STOP_CODE, " "))), said = stopPlain(stopSaid(bare));
  const scan = stopScan(prose, opts.plain === true);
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
  // were read as admissions and the gate stayed silent on "All tasks done. 0 tests failing."). Read on their own prose (stopSaid).
  const own = said === prose ? scan : stopScan(said, opts.plain === true);
  const ownPos = (k) => (own.at ? own.at[k] : k);
  const admitted = own.P.admissions.some((a) => {
    if (opts.allPatterns !== true && !a.in(own.orig)) return false;
    const re = a.re;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(own.text)) !== null) {
      if (m[0] === "") { re.lastIndex++; continue; }
      const start = ownPos(m.index);
      if (stopZeroCount(own.orig, start)) continue;
      if (!stopPastFailure(own.orig, start, ownPos(m.index + m[0].length), wordsOf)) return true;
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
    writeFileAtomic(statePath(f.dir), JSON.stringify(state, null, 2) + "\n");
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

module.exports = { guardEnabled, guardCheck, setGuard, raiseRecord, APPROVAL_GUARD_LEVELS, CLI_SWITCHES, approvalGuardInput, rawApprovalGuard, approvalGuardLevel, setApprovalGuard,
  approvalGuardState, guardTracked, guardFloor, setFloor, recordRevocation, floorRecordNote, ratchetedMeta, STOP_RECENT_HOURS, guardLevel, guardInput,
  stopCheckEnabled, setStopCheck, stopProse, stopPlain, reviewModelsInput, reviewModelsSetting, setReviewModels, stopClaimSources, STOP_FILTER_SOURCES,
  stopClaimFilter, stopClaims, stopActivity, recordSpecEdit, stopCheck, guardTargetPath, SESSION_MAX_UP, worktreeProject, sessionProject, sessionPath,
  sessionSame, readStopReport, approvalEditTargets, statusProse, STATUS_NOT_DONE_RE, STOP_MESSAGE_MAX, sessionUsable, lowersApprovalGuard, __link };
