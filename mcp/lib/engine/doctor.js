"use strict";

/**
 * dev-spec-driven engine — spec_doctor, spec_next_action, spec_status (one feature, or every one) and the status line.
 * The one health check that decides "ready to advance?", "you are here → do this next", the design.md save check;
 * introspection, the Claude Code status line (`dev-spec statusline`), the plan-mode bridge (hooks/plan-hook.js) and the
 * user's DEV_SPEC_* defaults.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const path = require("path");
const i18n = require("../i18n.js");
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let expandHome, projectChecks, verifyControls, controlVisible, acDuplicates, activeDesign, activeTasks, approvalRolesOf,
  approveStepExtras, artifactReport, artifactState, b5DoctorChecks, baselineDrift, bugSectionFilled, chainPlaceholders,
  changedSinceApproval, checkPhaseIndex, clarificationMarkers, cleanTaskText, CONSTITUTION_SYN, crossAcDoctorDetail,
  crossFeatureAcs, decisionDoctorChecks, designReuseGated, designWeighChecks, detectPhase, detectTracks,
  duplicateTaskNumbers, earsUnlinted, earsUnidentified, shortIdList, earsValidate, evidenceRule, executionSignOffStale, existingFeature, expectsFail,
  extractSection, extractTestIds, featureDirs, featureFlow, featureLang, featureOverlaps, flowOrderText, flowPhaseIndex,
  FOLD_CASE, gateArtifacts, gateWalk, glossaryEntries, glossaryHits, guardInput, hasPriority, hasSuccessCriteria,
  headingHasMarker, isDirSafe, isFeatureFolder, isInsideDir, isNetworkPath, isObj, isRecord, isSpikeDir, isTestCodePath,
  legacyPackName, legacyPackMarkerTrack, loadRoadmap, malformedMarkers, mermaidState, mergeConflictsCheck, missingPackTracks, packReservedSince, normalizeLang, outsideCodeTemplates,
  overlapDoctorDetail, own, packOf, packRegistry, packTitle, packTracks, parseTasks, pendingGateList, PHASE_FILE,
  phaseActive, phaseContent, phaseFile, PHASES, placeholderSummary, planFileScopes, planIdText, projectLang,
  RE_CODE_TID, readFileHead, readIfExists, readJson, readRoadmap, readState, realRootOf, redPhaseHint,
  REPRO_SYN, reReviewRoles, reservedSlug, roadmapError, roleGateView, roleSignOffs, ROOT_CAUSE_SYN,
  safeReaddir, SAMPLE_GOLDEN, SCAN_IGNORE, SCAN_READ_BYTES, secondaryDefinitions, sectionFilled,
  signOffWhyText, snapshotPhases, specsRoot, SPIKE_FILE, spikeDoctor, spikeInfo, spikeNextAction, staleFinish,
  staleFinishText, stateEvidence, statePath, steeringChanges, steeringChangeText, steeringPlaceholders, stopActivity,
  suiteGuardianHint, suiteLabel, suiteStatus, supersedesWarnings, taskBlocks, taskDepsBlockedNote, taskDepsCheck, taskMarkers,
  taskSchedule, taskVerification, tKey, toPosix, TRACE_PLAN_KINDS, TRACE_SECONDARY_KINDS, TRACE_TASK_KINDS,
  TRACE_VERDICT_KINDS, traceCheck, traceGapLines, traceGaps, traceWarningLines,
  trackLabel, trackMarker, unreadTasksDetail, unverifiedLabel, VALID_TRACKS, verificationStatus, verifyPipes,
  waiverExpiredCheck, withinRoot, withRoadmapLock, writeRoadmap,
  featureSize, trackSectionReport, sectionVerdict,
  isChangeDir, changeScope, changeViews, criteriaText, CHANGE_FILE, planFastForwardEnd, approvalsInForce, testsStaleText,
  suspiciousVerify, worktreeProject, stateFromFile, roadmapGovernanceCheck, movedEvidence, unknownExpectValues, withoutTaskMarkers,
  branchView, evidenceMode, approvalGuardLevel; // branchView: 1.25 (create --branch); the last two: 1.25.1 (observed-unguarded)
let isPlaceholderTask, finishFeature, ghostMarkers; // the check registry (the tasks gate, the execution gate, its live views)
let criticalFlowState, criticalFlowCheck; // quality.js — the critical-flow warns (1.33)
let exposedState, exposedCheck; // exposed.js — the exposed-surface warn (1.62)
let designSystemRegistry, designSystemCheck, designSystemGated, designSystemDeprecatedCheck; // quality.js — the design-system registry's checks (1.35; 1.37 ui-deprecated)
let uiStatesCheck; // quality.js — 1.38 ui-states, [UI] UI States' state matrix
let referenceExamplesCheck; // quality.js — 1.41 reference-examples, structure.md's Reference Examples table
let portOn, portPlanCheck, portPlanProbe, portRunChecks, portSchedule, portRecheckNext, portCheckNumber, heldNote; // port.js — +port's fence (1.36; portSchedule, portRecheckNext: review 1; portCheckNumber: review 2)
let dayOf; // core.js — the local calendar date (today / dayOf)
let reviewModelsSetting; // guards.js — the review panel's models (1.36, meta.reviewModels)
let fastCheckOf; // evidence.js — the fast check (1.36, meta.fastCheck): doctor's fast-check warn
let approvalGuardState, guardTracked, guardFloor, evidenceTracked, floorRecordNote; // guards.js · evidence.js — 1.46 the guards' floor (guard-floor; W2's reporter)
let guardLevel, protectedTestsDoctor; // guards.js · protect.js — 1.36 guard tests: doctor's protected-tests warn
let PROBE_IO; // files.js — the engine's view of the disk for the project probe (isDevSpecDir)
let frictionHint; // friction.js — 1.41 the friction budget: next_action's finish-step hint (a platform item for a check over its budget)
let existsRaw, entryAt, specsStat; // files.js — the read gate (1.41.1)
let projectFileReal; // files.js — R3 (1.41.1): a project file by its real path
let readDirCached, specsReadBlocked, seedParts; // files.js — the read gate (1.41.1): specs-links, the listing's seed
let planGateFields; // tasks.js — 1.42 (UX-02): spec_status's tasks.planApproved / planNote, next_task's own fields
let stateData; // state.js — 1.46 THE read of a .state.json (the revocations the repository's record keeps)
function __link(E) { ({ approvalGuardState, guardTracked, guardFloor, evidenceTracked, floorRecordNote, stateData, planGateFields, readDirCached, specsReadBlocked, seedParts, projectFileReal, existsRaw, entryAt, specsStat, frictionHint, referenceExamplesCheck, dayOf, PROBE_IO, expandHome, projectChecks, verifyControls, controlVisible, acDuplicates, activeDesign, activeTasks,
  approvalRolesOf, approveStepExtras, artifactReport, artifactState, b5DoctorChecks, baselineDrift, bugSectionFilled,
  chainPlaceholders, changedSinceApproval, checkPhaseIndex, clarificationMarkers, cleanTaskText, CONSTITUTION_SYN,
  crossAcDoctorDetail, crossFeatureAcs, decisionDoctorChecks, designReuseGated, designWeighChecks, detectPhase,
  detectTracks, duplicateTaskNumbers, earsUnlinted, earsUnidentified, shortIdList, earsValidate, evidenceRule, executionSignOffStale, existingFeature,
  expectsFail, extractSection, extractTestIds, featureDirs, featureFlow, featureLang, featureOverlaps, flowOrderText,
  flowPhaseIndex, FOLD_CASE, gateArtifacts, gateWalk, glossaryEntries, glossaryHits, guardInput, hasPriority,
  hasSuccessCriteria, headingHasMarker, isDirSafe, isFeatureFolder, isInsideDir, isNetworkPath, isObj, isRecord,
  isSpikeDir, isTestCodePath, legacyPackName, legacyPackMarkerTrack, loadRoadmap, malformedMarkers, mermaidState, mergeConflictsCheck, missingPackTracks, packReservedSince, normalizeLang,
  outsideCodeTemplates, overlapDoctorDetail, own, packOf, packRegistry, packTitle, packTracks, parseTasks,
  pendingGateList, PHASE_FILE, phaseActive, phaseContent, phaseFile, PHASES, placeholderSummary, planFileScopes,
  planIdText, projectLang, RE_CODE_TID, readFileHead, readIfExists, readJson, readRoadmap, readState,
  realRootOf, redPhaseHint, REPRO_SYN, reReviewRoles, reservedSlug, roadmapError, roleGateView, roleSignOffs,
  ROOT_CAUSE_SYN, safeReaddir, SAMPLE_GOLDEN, SCAN_IGNORE, SCAN_READ_BYTES, secondaryDefinitions,
  sectionFilled, signOffWhyText, snapshotPhases, specsRoot, SPIKE_FILE, spikeDoctor, spikeInfo,
  spikeNextAction, staleFinish, staleFinishText, stateEvidence, statePath, steeringChanges, steeringChangeText,
  steeringPlaceholders, stopActivity, suiteGuardianHint, suiteLabel, suiteStatus, supersedesWarnings, taskBlocks, taskDepsBlockedNote,
  taskDepsCheck, taskMarkers, taskSchedule, taskVerification, tKey, toPosix, TRACE_PLAN_KINDS, TRACE_SECONDARY_KINDS,
  TRACE_TASK_KINDS, TRACE_VERDICT_KINDS, traceCheck, traceGapLines, traceGaps, traceWarningLines,
  trackLabel, trackMarker, unreadTasksDetail, unverifiedLabel, VALID_TRACKS, verificationStatus,
  verifyPipes, waiverExpiredCheck, withinRoot, withRoadmapLock, writeRoadmap,
  featureSize, trackSectionReport, sectionVerdict,
  isChangeDir, changeScope, changeViews, criteriaText, CHANGE_FILE, planFastForwardEnd, approvalsInForce, testsStaleText,
  suspiciousVerify, worktreeProject, stateFromFile, roadmapGovernanceCheck, movedEvidence, unknownExpectValues, withoutTaskMarkers,
  branchView, evidenceMode, approvalGuardLevel, isPlaceholderTask, finishFeature, ghostMarkers, criticalFlowState, criticalFlowCheck, exposedState, exposedCheck,
  designSystemRegistry, designSystemCheck, designSystemGated, designSystemDeprecatedCheck, uiStatesCheck, reviewModelsSetting, fastCheckOf, guardLevel, protectedTestsDoctor,
  portOn, portPlanCheck, portPlanProbe, portRunChecks, portSchedule, portRecheckNext, portCheckNumber, heldNote } = E); }

// What the PostToolUse hook reports when design.md is saved: the design's mandatory checks for the feature's ACTIVE
// tracks — [SaaS]/[AI] sections missing or unfilled, the Constitution Check (not for a bugfix: bug.md's Root Cause
// replaces the design) and template placeholders — as structured fields plus a short localized `text`.
function designSaveCheck(projectDir, name) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  const design = readIfExists(path.join(f.dir, "design.md"));
  const lng = featureLang(projectDir, f.slug);
  const fm = i18n.msg(lng);
  const D = fm.designSaveCheck;
  if (design == null) return { ok: false, error: fm.doctor.designMissing };
  const tracks = detectTracks(f.dir);
  const kind = readState(projectDir, f.slug).kind || "feature";
  const label = (s) => `${fm.sectionNames[s.section] || s.section}:${fm.sectionStatus[s.status] || s.status}`;
  const sections = [];
  // the size's rules (tiers, overlaps) and the stricter filled rule; a section holding only the template's guidance
  // is listed even on an approved design (the hook informs — doctor warns there, a new approval refuses).
  const size = featureSize(f.dir);
  for (const [tr, marker, rows] of trackSectionReport(design, tracks, { size, lang: lng })) {
    const bad = rows.filter((s) => sectionVerdict(s, { size }) !== "pass");
    if (bad.length) sections.push({ track: tr, marker, sections: bad });
  }
  let constitution = null; // null = not checked (bugfix)
  let weigh = null; // {tradeoffs, risks} = designWeighState's status codes (null for a bugfix) — notes, never unclean
  let reuse = null; // the Reuse & Integration section's state (null for a bugfix) — a note, never unclean
  let designSystem = null; // a +ui feature's ui-design-system state (null: not one) — a note, never unclean (1.35)
  const notes = [];
  if (kind !== "bugfix") {
    const active = activeDesign(design, tracks);
    constitution = constitutionState(active); // the doctor's constitution-check and the design approval read the same
    const wc = designWeighChecks(active, lng, { integrationPlan: readIfExists(path.join(f.dir, "integration-plan.md")) });
    weigh = { tradeoffs: wc[0].state, risks: wc[1].state };
    reuse = wc[2].state;
    // A section still holding its template slots is the placeholders line's; missing / empty / too few options get a ▲ note.
    for (const c of wc) if (c.status === "warn" && c.state !== "template") notes.push("  ▲ " + c.detail);
    // 1.35: a +ui design's usage rows against the design-system registry — the rows that disagree (or none to check) as a ▲
    // note, right where the file was saved; a missing registry is doctor's to say, not every save's.
    if (kind === "feature" && tracks.includes("ui")) {
      const ds = designSystemCheck(active, lng, { registry: designSystemRegistry(f.root), slug: f.slug });
      designSystem = ds.state;
      if (ds.status === "warn" && (ds.state === "mismatch" || ds.state === "no-rows")) notes.push("  ▲ " + ds.detail);
    }
  }
  const placeholders = artifactReport(f.dir, "design.md", tracks, design).items;
  const clean = !sections.length && constitution !== "missing" && constitution !== "unfilled" && !placeholders.length;
  const lines = [];
  sections.forEach((s) => lines.push("  - " + D.sections(s.marker, s.sections.map(label).join("; "))));
  if (constitution === "missing" || constitution === "unfilled") lines.push("  - " + D.constitution[constitution]);
  if (placeholders.length) {
    const short = (t) => (t.length > 40 ? t.slice(0, 39) + "…" : t);
    lines.push("  - " + D.placeholders(placeholders.length, placeholders.slice(0, 3).map((p) => `L${p.line} ${short(p.text)}`).join(", ") +
      (placeholders.length > 3 ? ", " + fm.gates.more(placeholders.length - 3) : "")));
  }
  const text = clean ? [D.clean(trackLabel(tracks), constitution != null), ...notes].join("\n") : [D.head(f.slug, trackLabel(tracks)), ...lines, ...notes, D.hint(f.slug)].join("\n");
  return { ok: true, feature: f.slug, tracks: trackLabel(tracks), kind, sections, constitution, weigh, reuse, ...(designSystem ? { designSystem } : {}), placeholders, clean, text };
}

// the user's defaults, the environment variables DEV_SPEC_<KEY>, read as FALLBACKS only: a project's own roadmap.json
// meta always wins, and a variable that is unset, empty, unexpanded (`${X}`) or not a valid value changes nothing (today's
// behaviour). Set in Claude Code's settings.json `env` block they reach the hooks, the MCP server and the CLI alike (and any
// other tool's MCP config `env`, or a shell). Deliberately NOT plugin.json `userConfig`: it opens a configuration dialog on every
// install / enable, and an older Claude Code that validates option fields strictly would refuse to load the plugin.
// Keys: DEFAULT_LANG (the language a NEW project gets — newProjectLang), STOP_CHECK (the end-of-turn evidence gate while
// meta.stopCheck is unset), GUARD_DEFAULT (off | on | scope | tests while meta.guard is unset). hooks/guard-hook.js and
// hooks/stop-hook.js read the same variables raw (their cheap pre-checks).
function userOptionRaw(key) {
  for (const name of ["DEV_SPEC_" + key]) {
    const v = process.env[name];
    const s = typeof v === "string" ? v.trim() : "";
    if (s && !/^\$\{[^}]*\}$/.test(s)) return s;
  }
  return null;
}
const boolWord = (s) => (/^(?:true|on|yes|1)$/i.test(s) ? true : /^(?:false|off|no|0)$/i.test(s) ? false : undefined);
// → { lang?, stopCheck?, guard? } — only the options that are set to a valid value.
function userDefaults() {
  const out = {};
  const l = userOptionRaw("DEFAULT_LANG");
  const c = l ? i18n.canonicalLang(l) : null;
  if (c && i18n.LANGS.includes(c)) out.lang = c;
  const s = userOptionRaw("STOP_CHECK");
  if (s && boolWord(s) !== undefined) out.stopCheck = boolWord(s);
  const g = userOptionRaw("GUARD_DEFAULT");
  const gv = g ? (boolWord(g) !== undefined ? boolWord(g) : guardInput(g)) : undefined;
  if (gv !== undefined) out.guard = gv;
  return out;
}
// The user's default language for a NEW project: only while roadmap.json names no language (meta.lang) and the project has no
// feature yet (active or archived) — an existing project keeps the language it was written in. → lang | undefined
function newProjectLang(projectDir) {
  const d = userDefaults().lang;
  if (!d) return undefined;
  const l = loadRoadmap(projectDir);
  if (l.parseError) return undefined;
  const cur = isObj(l.rm.meta) ? l.rm.meta.lang : undefined;
  if (typeof cur === "string" && cur.trim()) return undefined;
  return featureDirs(projectDir).length ? undefined : d;
}
// The settings of a project that its user's options decide right now (meta leaves them unset) — spec_init reports them as
// `userDefaults` {lang?, stopCheck?, guard?}; opts.lang: the language this call seeded from the user's option.
function userDefaultsApplied(projectDir, opts = {}) {
  const d = userDefaults();
  const l = loadRoadmap(projectDir);
  const meta = l.parseError ? null : isObj(l.rm.meta) ? l.rm.meta : {}; // an unreadable roadmap.json: the options decide nothing
  const out = {};
  if (opts.lang) out.lang = opts.lang;
  if (meta && d.stopCheck !== undefined && typeof meta.stopCheck !== "boolean") out.stopCheck = d.stopCheck;
  if (meta && d.guard !== undefined && meta.guard === undefined) out.guard = d.guard;
  return out;
}
// meta.lang := lang, under the roadmap lock, only while it is still unset (spec_create's first feature with the user's default).
function seedProjectLang(projectDir, lang) {
  return withRoadmapLock(projectDir, () => {
    if (roadmapError(projectDir)) return false;
    const rm = readRoadmap(projectDir);
    rm.meta = isObj(rm.meta) ? rm.meta : {};
    if (typeof rm.meta.lang === "string" && rm.meta.lang.trim()) return false;
    rm.meta.lang = normalizeLang(lang);
    writeRoadmap(projectDir, rm);
    return true;
  }, () => false);
}

// ---------------------------------------------------------------------------
// Introspection: list / status / tasks
// ---------------------------------------------------------------------------

function listFeatures(projectDir) {
  const root = specsRoot(projectDir);
  if (!fs.existsSync(root)) return { specsDir: root, exists: false, features: [] };
  const top = fs.readdirSync(root, { withFileTypes: true });
  seedParts(root, top); // what the listing proved, the read gate doesn't ask again (each feature folder's lstat and real path)
  const dirs = top.filter((d) => d.isDirectory());
  const entries = dirs.filter((d) => isFeatureFolder(d.name, root));
  // Visible, non-addressable folders are named (so a hand-made "My Feature/" can be renamed), never listed.
  const ignored = dirs.filter((d) => !isFeatureFolder(d.name, root) && !/^[._]/.test(d.name) && !reservedSlug(d.name, root)).map((d) => d.name);
  const features = entries.map((d) => {
    const dir = path.join(root, d.name);
    const tracks = detectTracks(dir);
    const tasks = parseTasks(activeTasks(readIfExists(path.join(dir, "tasks.md")), tracks));
    const done = tasks.filter((t) => t.done).length;
    const row = {
      name: d.name,
      kind: readState(projectDir, d.name).kind || "feature",
      tracks: trackLabel(tracks),
      phase: detectPhase(dir, tracks),
      tasks: tasks.length,
      tasksDone: done,
    };
    if (featureFlow(dir) === "design-first") row.flow = "design-first"; // C3 (only then — the default row is unchanged)
    return row;
  });
  const res = { specsDir: root, exists: true, features };
  if (ignored.length) res.ignored = ignored;
  // 1.42 review 1 (R1-SURF-07): no feature yet and a core steering file missing (the doctor `steering` check's own predicate) —
  // the start hint's `init` step is still due (a .specs/ another command made holds no steering)
  if (!features.length) {
    const missing = CORE_STEERING.filter((f) => !existsRaw(path.join(root, "steering", f)));
    if (missing.length) res.steeringMissing = missing;
  }
  return res;
}

function statusFeature(projectDir, name) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  const { slug, dir } = f;
  const tracks = detectTracks(dir);
  const artifacts = fs
    .readdirSync(dir, { withFileTypes: true })
    .map((d) => d.name + (d.isDirectory() ? "/" : ""));
  const tasksText = activeTasks(readIfExists(path.join(dir, "tasks.md")), tracks); // inactive-track tasks are not counted
  const tasks = parseTasks(tasksText);
  const done = tasks.filter((t) => t.done).length;
  // Judged per task BLOCK (its own _Verify:_, its own record), never per number: a duplicated number must
  // not lend one task's run or _Verify:_ to the other. Same order as parseTasks (stable sort by number).
  const blocks = taskBlocks(tasksText || "");
  const dups = new Set(duplicateTaskNumbers(blocks));
  const evidence = stateEvidence(projectDir, slug);
  const mode = evidenceRule(projectDir); // meta.evidence "observed" — an unobserved run verifies nothing
  // next_task's rule (_Depends:_ all done) — never a task +port's fence holds (portSchedule; 1.36 review 2, P2-3)
  const next = portSchedule(dir, readState(projectDir, slug).kind, tracks, blocks, evidence, mode).sch.next;
  const list = blocks.map((b) => {
    const v = taskVerification(evidence, b, dups.has(b.number), mode); // doctor's rule — never a second opinion
    return { number: b.number, done: b.done, parallel: b.parallel, story: b.story, text: b.text, verified: !v.reason, ...(v.nothingToVerify ? { nothingToVerify: true } : {}) };
  }).sort((a, b) => a.number - b.number);

  // Mandatory-section completeness — headings matched by EN/PT/ES synonym. `filled` uses the SAME rule as
  // doctor (sectionState: no `> **TODO**` sentinel, non-empty body): status used to show ✓ for sections doctor
  // called unfilled.
  const design = readIfExists(path.join(dir, "design.md")) || "";
  // the size's rules (an optional extended section at S, a section another active track covers) and the stricter filled
  // rule (the template's guidance alone is not filled). A sized feature's rows also carry `status` (+ `tier`, `by`).
  const size = featureSize(dir);
  const report = trackSectionReport(design, tracks, { size, lang: featureLang(projectDir, slug) });
  // (an unsized row carries its `status` too — status said "unfilled" where doctor said "only the template's
  // guidance"; `tier` / `by` stay a sized feature's)
  const sectionView = (st) => st.map((s) => Object.assign({ section: s.section, present: s.status !== "missing" && s.status !== "covered", filled: sectionVerdict(s, { size }) === "pass" && (s.status !== "missing" || !!size), status: s.status },
    size ? { tier: s.tier, ...(s.by ? { by: s.by } : {}) } : {}));
  const rowsOf = (tr) => (report.find(([t]) => t === tr) || [])[2] || [];
  let scaleSections = null;
  if (tracks.includes("saas")) scaleSections = sectionView(rowsOf("saas"));
  let aiSections = null;
  if (tracks.includes("ai")) {
    aiSections = { hasEvalPlan: existsRaw(path.join(dir, "eval-plan.md")), promptVersions: safeReaddir(path.join(dir, "prompts")).filter((f) => /\.md$/.test(f)),
      designHasAiSections: headingHasMarker(design, "[AI]"), sections: sectionView(rowsOf("ai")) };
  }
  // +sec / +privacy: the same view as the scale sections (null while the track is off).
  const trackView = (tr) => (tracks.includes(tr) ? sectionView(rowsOf(tr)) : null);
  // The active track packs: { <name>: { marker, title, sections } } — present only when the feature has one.
  const packSections = {};
  for (const tr of packTracks()) {
    if (tracks.includes(tr)) packSections[tr] = { marker: trackMarker(tr), title: packTitle(packOf(tr), featureLang(projectDir, slug)), sections: sectionView(rowsOf(tr)) };
  }
  const missingPacks = missingPackTracks(dir);

  const st = readState(projectDir, slug);
  const kind = st.kind || "feature";
  const branch = branchView(projectDir, st); // the feature's own git branch (create --branch) — and where HEAD is now
  // 1.42 (UX-02): the plan not approved yet — tasks.planApproved: false, and tasks.planNote while a task is next (never a bugfix's
  // investigation task); nothing on an approved plan (the tasks object as before)
  const planGate = planGateFields(st, next, slug, featureLang(projectDir, slug));
  return {
    ok: true,
    feature: slug,
    kind, // feature | bugfix | spike (the same field spec_status rows carry)
    ...(branch ? { branch } : {}), // { name, base, commit, at, current, exists } — only for a feature started on its own branch
    flow: featureFlow(dir, kind), // requirements-first | design-first (a bugfix / spike is always requirements-first)
    tracks: trackLabel(tracks),
    phase: detectPhase(dir, tracks),
    artifacts,
    tasks: { total: tasks.length, done, next: next ? { number: next.number, text: next.text } : null, list, ...planGate },
    scaleSections,
    aiSections,
    secSections: trackView("sec"),
    privacySections: trackView("privacy"),
    distSections: trackView("dist"), // 1.17 D
    apiSections: trackView("api"), // 1.19 T
    uiSections: trackView("ui"),
    obsSections: trackView("obs"),
    dataSections: trackView("data"), // 1.21 F4
    portSections: trackView("port"), // 1.36
    ...(Object.keys(packSections).length ? { packSections } : {}),
    ...(missingPacks.length ? { missingPacks } : {}), // saved track packs the project lacks now (inactive — doctor: track-pack-missing)
  };
}

// ---------------------------------------------------------------------------
// spec_next_action — "you are here → do this next" + what changed since approval
// ---------------------------------------------------------------------------

// The doctor runs first (lean: the verdict and the failing checks only); the feature's tracks, phase, .state.json, language, size,
// flow and gate walk are read from the context its checks judged, never computed again. opts.doctor: this feature's specDoctor()
// result, already computed in the same call (spec_upgrade) — never run twice (the context is then built here). The step is the
// first of NEXT_STEPS (below) whose `when` holds.
function nextAction(projectDir, name, opts = {}) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  if (isSpikeDir(f.dir)) return withBranchStep(projectDir, f.slug, readState(projectDir, f.slug), spikeNextAction(projectDir, f, opts)); // 1.14 C2 (+ 1.25 its branch)
  const { slug, dir } = f;
  const run = opts.doctor && opts.doctor.ok ? { res: opts.doctor, ctx: doctorContext(projectDir, name, f) } : doctorRun(projectDir, name, { lean: true });
  const doc = run.res, ctx = run.ctx;
  const { tracks, phase, state: st } = ctx;
  // a .state.json that doesn't parse (a git text merge's conflict markers, a truncated write) or has the wrong shape
  // holds the approvals, ticks and evidence: read as empty, every gate looked pending and the step said "approve" — which every
  // mutator refuses on that very file (a loop). The one step is to repair it; doctor fails `state`, finish blocks on it.
  if (st.invalid) {
    return { ok: true, feature: slug, tracks: trackLabel(tracks), phase, verdict: doc.verdict, gatesOk: false, pendingGates: [], changedSinceApproval: [],
      step: "fix", stateInvalid: true, recommendation: ctx.fm.next.stateInvalid(st.invalid, slug) };
  }
  // the approvals in force — a Phase 4 sign-off the plan outgrew (a T-ID planned since, a plan re-approved since)
  // is pending again (testsSignOffStale)
  const approvals = ctx.inForce;
  // An approved artifact whose content changed after ITS OWN approval needs re-review (shared with finish/roadmap).
  const changed = changedSinceApproval(dir, approvals, tracks, st.kind);

  const { lang: lng, fm, kind } = ctx;
  const nx = fm.next;
  const G = fm.gates;
  // roadmap.json that can't be read holds the approval roles and project checks — every approval, revocation and
  // finish refuses on it, so the one step is to repair it (it recommended a role-less /spec-ff the approval would have taken alone)
  const roadmapBad = roadmapError(projectDir);
  if (roadmapBad) {
    return { ok: true, feature: slug, tracks: trackLabel(tracks), phase, verdict: doc.verdict, gatesOk: doc.gatesOk, pendingGates: doc.pendingGates || [],
      changedSinceApproval: changed, step: "fix", roadmapInvalid: true, recommendation: nx.roadmapInvalid(roadmapBad, slug) };
  }
  // the first active phase not approved yet, its artifact still to fill (open) or the checks its approval would refuse on (refused)
  const pending = ctx.walk.find((ph) => !approvals[ph]) || null;
  let open = null;
  let refused = null;
  // size XS / S: the plan is filled WHOLE, then approved in one call (spec_approve {through: "tasks"} — each gate still
  // runs, in order): the fill step names every planning artifact through tasks still a template, from the first pending phase on.
  const size = ctx.size;
  const planFf = (size === "xs" || size === "s") && kind !== "spike";
  // where the plan's one call ends — tasks, or the planning phase before a Phase 4 tests gate still ahead
  // (its gate needs the written failing tests / eval sets: a call through tasks stopped there every time)
  const ffEnd = planFf ? planFastForwardEnd(dir, tracks, kind, pending) || "tasks" : "tasks";
  let planOpen = [];
  if (pending) {
    if (planFf) {
      const walk0 = ctx.walk;
      const upto = walk0.indexOf("tasks") >= 0 ? walk0.indexOf("tasks") : walk0.length - 1;
      planOpen = walk0.slice(walk0.indexOf(pending), upto + 1).filter((ph) => !approvals[ph])
        .flatMap((ph) => gateArtifacts(dir, tracks, kind, ph)).map((file) => artifactReport(dir, file, tracks)).filter((r) => r.state !== "filled");
    }
    open = gateArtifacts(dir, tracks, kind, pending).map((file) => artifactReport(dir, file, tracks)).find((r) => r.state !== "filled") || null;
    if (!open) {
      // doctor already ran this gate's own checks when it is its first pending gate (nextGate) — the tests gate scans the
      // test code, so it is never run twice.
      const g = doc.nextGate && doc.nextGate.phase === pending ? { checks: doc.nextGate.failing } : approvalChecks(projectDir, slug, dir, pending, tracks, kind, lng);
      if (g.checks.length) refused = g.checks;
      else if (planFf && planOpen.length) open = planOpen[0]; // the rest of the plan before the one approval call
    }
  }
  const flow = ctx.flow; // the phase scale of the feature's flow (design-first: design 1, requirements 2)
  const cur = flowPhaseIndex(phase, flow);
  const fails = doc.ok ? doc.checks.filter((c) => c.status === "fail" && checkPhaseIndex(c.id, flow) <= cur) : [];
  // Phase 4 names what it asks for: failing tests (+tdd), the eval harness + baseline (+ai), or both.
  const plans = [tracks.includes("tdd") && existsRaw(path.join(dir, "test-plan.md")), tracks.includes("ai") && existsRaw(path.join(dir, "eval-plan.md"))];
  const testsWhat = plans[0] && plans[1] ? "both" : plans[1] ? "ai" : "tdd";
  // Once tasks are ticked (executing / complete — e.g. a 1.12 feature, which had no tests gate) the code exists: "write
  // every test and confirm it fails … no implementation code until then" is impossible. The gate is then a sign-off for
  // the tests that exist (T-IDs in test names, the feature's own eval set + baseline) — the same gate, reworded.
  const testsSignOff = phase === "executing" || phase === "complete";
  const approveMsg = { classification: G.approveClassification, requirements: nx.approveRequirements,
    design: st.kind === "bugfix" ? nx.approveBugDesign : nx.approveDesign, "test-plan": nx.approveTestPlan, "eval-plan": nx.approveEvalPlan,
    tests: (s) => (testsSignOff ? nx.signOffTests(s, testsWhat) : nx.approveTests(s, testsWhat)), tasks: kind === "change" ? fm.sizes.approvePlan : nx.approveTasks };
  // Re-review now only what can be re-approved now: an artifact of a phase AFTER the first pending gate waits for that gate
  // (approve refuses it on phase-order — next_action looped "re-review tasks.md" → refused → "re-review tasks.md"); the
  // chain reaches it again once the earlier gate is approved.
  const walk = ctx.walk;
  const phaseOfFile = (file) => Object.keys(PHASE_FILE).find((ph) => phaseFile(ph, kind) === file) || (file === "design.md" ? "design" : null);
  const reReviewNow = pending ? changed.filter((file) => { const i = walk.indexOf(phaseOfFile(file)); return i === -1 || i <= walk.indexOf(pending); }) : changed;
  // the call's context, and what its step sets — the step and its recommendation, and the extras the result carries
  const x = { projectDir, slug, dir, doc, ctx, st, tracks, kind, lng, fm, nx, G, approvals, pending, open, refused, size, planFf, ffEnd, planOpen,
    fails, testsWhat, approveMsg, walk, phaseOfFile, reReviewNow,
    // Phase 4 pending again because its sign-off no longer covers the plan — said before what the phase asks for
    testsStale: pending === "tests" ? testsStaleText(dir, tracks, st.approvals, lng) : null,
    step: undefined, recommendation: undefined,
    gateFix: false,
    impactPhases: [],
    finishedDrift: null,
    staleBaseline: null,
    approveExtras: null, // {missingRoles?, fastForward?} of the approve step
    reReviewRefused: null, // the re-review phase whose approve gate would refuse (refusedGate names it)
    finishedRoles: null, // the roles still to sign the execution phase off (finished step)
    finishedComplete: false, // every execution role signed, yet no approval (finished step)
    suiteMissing: null, // the project checks without a passing run since the last task activity (verify step, finished)
    depsBlocked: null, // [{number, waitsOn}] — open tasks, none can start (fix step)
    missingApproved: [], // approved artifacts that are gone (re-review step)
    friction: null, // 1.41 {over: [{check, medianMs, budgetMs, runs}]} — the finish step's friction-budget hint (friction.js frictionHint)
    task: null, // 1.43 the task number an implement / verify step names (the garden's label and command — the status line's `task`)
    signOff: null, // 1.43 the finished step's sign-off still due — "missing" (no execution approval yet) | "stale" (one older than a change); null: none
    role: null, // 1.43 fix 1: the role the PENDING phase's own /approve names (approve: the first missing / the one that re-signs; finished: the sign-off's) — a fast-forward's is fastForward.role
    runnable: true, // 1.43 fix 1: false — the verify step's task has no runnable _Verify:_ (what `done --run` would run)
    held: false, // 1.43 fix 1: the verify step is +port's held anchor (nothing else can start until its run passes)
  };
  NEXT_STEPS.find((s) => s.when(x)).run(x);

  const step = x.step;
  const res = { ok: true, feature: slug, tracks: trackLabel(tracks), phase, verdict: doc.verdict,
    gatesOk: doc.gatesOk, pendingGates: doc.pendingGates || [], changedSinceApproval: changed, step, recommendation: x.recommendation };
  if (x.finishedDrift) res.drift = x.finishedDrift; // stable: {finishedAt, files, changed, missing, nowPresent, drifted}
  if (x.staleBaseline) res.staleBaseline = x.staleBaseline; // stable: {finishedAt, since: [{kind, n | phase, at}], newFiles}
  if (x.open) res.file = x.open.file;
  if (x.gateFix) res.refusedGate = { phase: x.reReviewRefused || pending, failing: x.refused.map((c) => c.id) }; // stable ids to branch on
  if (x.finishedRoles) res.missingRoles = x.finishedRoles; // the execution sign-off's roles still to sign (finished step)
  if (x.suiteMissing) res.suite = x.suiteMissing; // stable: [{name, status}] — the project checks the verify step asks to run
  if (x.depsBlocked) res.blocked = x.depsBlocked; // stable — the open tasks and the dependencies each waits on
  if (x.impactPhases.length) res.impact = { tool: "spec_impact", phases: x.impactPhases }; // what to run before re-approval
  if (x.missingApproved.length) res.missingApproved = x.missingApproved; // stable — approved artifacts that no longer exist
  if (x.friction) res.friction = x.friction; // 1.41 (stable keys): {over: [{check, medianMs, budgetMs, runs}]} — the finish step's platform item
  if (x.task != null) res.task = x.task; // 1.43 (stable): the task an implement / verify step names
  if (x.signOff) res.signOff = x.signOff; // 1.43 (stable): the finished step's sign-off still due — "missing" | "stale"
  if (x.role) res.role = x.role; // 1.43 (stable): the role the pending phase's own /approve names (a phase signed off per role; a fast-forward's: fastForward.role)
  if (!x.runnable) res.runnable = false; // 1.43 (stable): the verify step's task has no runnable _Verify:_ — `done --run` runs nothing
  if (x.held) res.held = true; // 1.43 (stable): the verify step is +port's held anchor (its plan change first when not runnable)
  if (doc.reviewPanel) res.reviewPanel = doc.reviewPanel; // 1.36 (stable): the lean doctor's, never computed again
  const extras = x.approveExtras;
  if (extras && extras.missingRoles) res.missingRoles = extras.missingRoles; // stable — the roles to sign
  if ((extras && extras.signoffsComplete) || x.finishedComplete) res.signoffsComplete = true; // stable — every role signed, one re-signs to approve
  if (extras && extras.fastForward) res.fastForward = extras.fastForward; // {through, phases, role}
  // size XS / S — the one approval call the plan ends with, named from the start (the fill step)
  if (!res.fastForward && planFf && pending && step === "fill" && walk.includes(ffEnd)) {
    res.fastForward = { through: ffEnd, phases: walk.slice(walk.indexOf(pending), walk.indexOf(ffEnd) + 1).filter((ph) => !approvals[ph]), role: null };
  }
  // steering amended after the requirements / design approval — a re-review hint added to whatever the step is, never a
  // step (or a block) of its own; re-approving the phase records the current steering.
  if (Array.isArray(doc.steeringChanged) && doc.steeringChanged.length) {
    res.steeringChanged = doc.steeringChanged;
    res.recommendation += " " + fm.quality.naSteering(doc.steeringChanged.map((c) => c.phase).join(", "),
      [...new Set(doc.steeringChanged.flatMap((c) => c.files.map((y) => y.file)))].join(", "), slug);
  }
  if (flow === "design-first") { // stable `flow`; the order is named while the design / requirements gates are the open ones
    res.flow = flow;
    if (["fill", "fix", "approve"].includes(step) && (pending === "design" || pending === "requirements")) res.recommendation += " " + fm.flow.nextNote(flowOrderText(dir, tracks, flow));
  }
  return withBranchStep(projectDir, slug, st, res);
}

// NEXT_STEPS — next_action's steps (1.30: the shape of DOCTOR_CHECKS), in the order they are tried: the first whose `when(x)` holds
// answers, its `run(x)` setting x.step, x.recommendation and the extras its step names (x: nextAction's context). Phase by phase
// (SKILL.md: each phase is presented for approval before the next one starts), so a brand-new feature is told to write its
// classification — never the design before the requirements are approved, and never to fix the checks of phases it hasn't reached:
// (1) an artifact changed since its approval → re-review; (2) the FIRST active phase not approved yet (gateWalk: the chain's order,
// execution apart, `tests` once due) — its artifact missing / still a template → fill it; else the checks its approval runs failing →
// fix them (named — never an approval the gate would refuse); else → approve it. Only that approval opens the next phase; (3) every
// phase approved: failing checks of the current phase (or an earlier one — e.g. a forced approval) → fix; (4) the next task, and
// after the last one FINISH_STEPS.
const NEXT_STEPS = [
  { id: "re-review", when: (x) => x.reReviewNow.length > 0, run: reReviewStep },
  { id: "fill", when: (x) => !!x.open, run: fillStep },
  { id: "fix-gate", when: (x) => !!(x.pending && x.approveMsg[x.pending] && x.refused), run: fixGateStep },
  { id: "approve", when: (x) => !!(x.pending && x.approveMsg[x.pending]), run: approveStep },
  { id: "fix", when: (x) => x.fails.length > 0, run: (x) => { x.step = "fix"; x.recommendation = x.nx.fixChecks(x.fails.map((c) => c.id).join(", "), x.slug); } },
  { id: "tasks", when: () => true, run: tasksStep },
];
// (5) all tasks done (step "finish"): a ticked task without passing evidence → verify it (spec_finish would refuse), else +port's
// differential check not passed again since a task after it → verify (re-run it — before the project checks: the re-run is task
// activity, so checks run first would run twice), else drift since a finish → decide, else spec_finish again (its baseline is stale),
// else — finished — project checks without a passing run since the last task activity → verify (res.suite), else finished. The first
// whose `when(x, fin)` holds; none: finish it.
const FINISH_STEPS = [
  { id: "verify", when: (x, f) => f.vs.unverified.length > 0, run: verifyStep },
  { id: "recheck", when: (x, f) => !!f.recheck, run: (x, f) => { x.step = "verify"; x.task = f.recheck.d; x.recommendation = f.recheck.text; } },
  { id: "drift", when: (x, f) => !!(f.dr && f.dr.drifted), run: driftStep },
  { id: "refinish", when: (x, f) => !!f.stale, run: refinishStep },
  { id: "verify-suite", when: (x, f) => !!(f.fin && f.suiteGap.length), run: verifySuiteStep },
  { id: "finished", when: (x, f) => !!f.fin, run: finishedStep },
];

function reReviewStep(x) {
  const { nx, G, fm, slug, dir, st, kind, lng, walk, phaseOfFile, reReviewNow } = x;
  x.step = "re-review";
  // an approved artifact that is gone can't be re-reviewed nor re-approved (nothing to approve) — restore it, or
  // withdraw its approval (revoke: the phase then waits for a new file, and the Phase 4 gate a test plan opened follows it).
  // (one that can't be read — a folder of that name, no permission — is gone the same way: restore the file)
  x.missingApproved = reReviewNow.filter((file) => readIfExists(path.join(dir, file)) == null);
  const present = reReviewNow.filter((file) => !x.missingApproved.includes(file));
  x.recommendation = [present.length ? nx.reReview(present.join(", ")) : null,
    x.missingApproved.length ? nx.approvedMissing(x.missingApproved.join(", "), slug, phaseOfFile(x.missingApproved[0]) || "design") : null].filter(Boolean).join(" ");
  // Never "re-approve" what the approve gate would refuse (an edit added a [NEEDS CLARIFICATION], a placeholder…): it
  // looped re-review → refused → re-review. The first changed phase whose gate fails is named with its failing checks
  // (refusedGate, as the fix step) — fix them, then re-approve.
  for (const ph of walk.filter((p) => reReviewNow.some((file) => phaseOfFile(file) === p))) {
    const g = approvalChecks(x.projectDir, slug, dir, ph, x.tracks, kind, lng);
    if (!g.artifact || !g.checks.length) continue;
    x.refused = g.checks;
    x.reReviewRefused = ph;
    x.gateFix = true;
    x.recommendation += " " + G.fixGate(ph, g.checks.map((c) => c.id + (c.detail ? ` (${c.detail})` : "")).join("; "), slug);
    break;
  }
  // An approval with a snapshot: spec_impact lists what the edit touches (tasks, tests, design) — before re-approving.
  x.impactPhases = snapshotPhases(dir, st, reReviewNow);
  if (x.impactPhases.length) x.recommendation += " " + fm.impact.nextHint(slug, x.impactPhases);
  const resign = reReviewRoles(x.projectDir, dir, st, reReviewNow.map(phaseOfFile), kind, slug, lng); // each role signs again
  if (resign) x.recommendation += " " + resign;
}
function fillStep(x) {
  const { open, G, fm, slug } = x;
  x.step = "fill";
  const first = open.items.length ? open.items[0].text : "";
  const what = open.state === "missing" ? G.fillMissing : open.empty && !open.items.length ? G.fillEmpty
    : G.fillPlaceholders(open.items.length, `L${open.items[0].line} ${first.length > 48 ? first.slice(0, 47) + "…" : first}`);
  x.recommendation = G.fill(open.file, what, (G.fillHint[open.file] || G.fillHint.default)(slug));
  // (1.63) a view about to be designed: real screens first, where the session has a UI library's tools (a session without one skips it)
  if (x.tracks.includes("ui") && [open.file, ...(x.planFf ? x.planOpen.map((r) => r.file) : [])].includes("design.md")) x.recommendation += " " + G.uiLibrary;
  // size XS / S (a change's own hint says it already): the whole plan, then one approval call
  if (x.planFf && x.kind !== "change") {
    const files = [...new Set([open.file, ...x.planOpen.map((r) => r.file)])];
    x.recommendation += " " + (x.ffEnd === "tasks" ? fm.sizes.planFastForward(slug, x.size, files.join(", "))
      : fm.sizes.planFastForwardTests(slug, x.size, files.join(", "), x.ffEnd, x.testsWhat));
  }
}
// Never recommend an approval the approve gate would refuse (it looped: "approve X" → refused → "approve X"…): name what it
// would fail on instead — classification.md placeholders, missing SC-### / P1 lines…
function fixGateStep(x) {
  const { pending, refused, G, slug } = x;
  x.step = "fix";
  x.gateFix = true;
  const ids = refused.map((c) => c.id + (c.detail ? ` (${c.detail})` : "")).join("; ");
  // Phase 4: what its gate refuses on (planned tests not in the test code, the sample eval set) IS the work the phase
  // asks for — name that work (/writeTests), then what the gate checks.
  x.recommendation = pending === "tests" ? x.approveMsg.tests(slug) + " " + G.testsGateChecks(refused.map((c) => c.id).join(", ")) : G.fixGate(pending, ids, slug);
  if (x.testsStale) x.recommendation = x.testsStale + " " + x.recommendation; // why Phase 4 is asked for again
}
function approveStep(x) {
  const { pending, slug } = x;
  x.step = "approve";
  x.recommendation = x.approveMsg[pending](slug);
  if (x.testsStale) x.recommendation = x.testsStale + " " + x.recommendation;
  // the roles still to sign off this phase (the role to sign as), and the fast-forward when every gate through tasks passes.
  const extras = x.approveExtras = approveStepExtras(x.projectDir, slug, x.dir, x.st, x.tracks, x.kind, pending, x.doc, x.lng);
  if (extras.role) x.role = extras.role;
  // Phase 4's own wording says what the phase asks for (the tests / eval harness) — the role step is added to it there.
  if (extras.text) x.recommendation = pending === "tests" ? x.recommendation + " " + extras.text : extras.text;
  if (extras.hint) x.recommendation += " " + extras.hint;
}
// (4) the next task — open tasks none of which can start: fix the dependencies; none at all: break the plan into tasks; all done:
// finish (FINISH_STEPS), and the project checks' hint
function tasksStep(x) {
  const { ctx, nx, slug, lng, st } = x;
  const activeText = ctx.tasksActive;
  const tasks = parseTasks(activeText);
  const blocks = taskBlocks(activeText || "");
  // the next task whose _Depends:_ are all done — never one +port's fence holds (portSchedule, spec_next_task's rule)
  const { sch, held } = portSchedule(x.dir, x.kind, x.tracks, blocks, st.evidence, evidenceRule(x.projectDir));
  const next = sch.next;
  // 1.36 review 1: nothing else can start while the [PORT] task holding the rest is ticked but not verified — its run opens the fence
  // (the step named the held task: implement → refused → implement)
  if (!next && held && held.ticked) {
    x.step = "verify";
    x.task = held.anchor;
    x.held = true;
    x.runnable = held.runnable;
    x.recommendation = heldNote(x.dir, held, slug, lng);
    return;
  }
  // Open tasks, none of which can start (a cycle, a _Depends:_ naming no task): fix the dependencies — never "finish".
  const stuck = !next && tasks.some((t) => !t.done);
  x.step = next ? "implement" : stuck ? "fix" : tasks.length ? "finish" : "tasks";
  if (next) x.task = next.number;
  x.recommendation = next
    ? nx.implement(next.number, cleanTaskText(next.text), slug)
    : stuck ? taskDepsBlockedNote(sch, slug, lng) : (tasks.length ? nx.allDone(slug) : nx.breakIntoTasks(slug));
  if (stuck) x.depsBlocked = sch.blocked.length ? sch.blocked : sch.skipped;
  if (x.step !== "finish") return;
  const stale = staleFinish(x.projectDir, st, activeText || "");
  const fin = isObj(st.finished) && isObj(st.finished.files) ? st.finished : null;
  // The recorded files are hashed whether or not the baseline is stale: a stale baseline (a change request, a
  // re-approval, a new implementing file under a folder _Implements:_ names) still records them, and a re-finish would
  // accept their drift. Skipping the hash when stale hid a changed file behind "finish it again" — adding one more file
  // made the drift warning go away.
  let dr = null;
  if (fin) {
    const root = path.resolve(x.projectDir);
    dr = baselineDrift(root, realRootOf(root), fin);
    x.finishedDrift = { finishedAt: typeof fin.at === "string" ? fin.at : null, files: Object.keys(fin.files).length, changed: dr.changed, missing: dr.missing, nowPresent: dr.nowPresent, drifted: dr.drifted };
  }
  if (stale) x.staleBaseline = stale;
  // Every task ticked, but not every tick verified: spec_finish and the execution sign-off refuse on exactly these
  // (verificationStatus) — never "close the feature" / "finished, nothing left to do" while a latest run failed or a
  // runnable _Verify:_ was never run (that looped: next_action → /spec-finish → refused → next_action …).
  const vs = ctx.vs;
  const f = { activeText, stale, fin, dr, vs, day: (fin && dayOf(fin.at)) || "?", suiteGap: fin && !vs.unverified.length ? ctx.suite.missing : [],
    // +port: spec_finish's port-recheck blocker pending → { d, text } (1.36 review 1)
    recheck: portOn(x.kind, x.tracks) ? portRecheckNext(blocks, ctx.reqs, vs.evidence, st.ticks, evidenceRule(x.projectDir), lng, slug) : null };
  const s = FINISH_STEPS.find((e) => e.when(x, f));
  if (s) s.run(x, f);
  // 1.36 a review panel (meta.reviewModels): the branch review on every model comes FIRST — before the optional simplify pass and
  // the project checks' runs (a fix round after them makes those runs stale) — at the first finish and a re-finish (the step stays
  // "finish" only then: verify / drift / finished set their own). A hint added to the step, never a step of its own.
  if (x.step === "finish" && x.doc.reviewPanel) x.recommendation = nx.reviewBranch(slug, x.doc.reviewPanel.models.join(", ")) + " " + x.recommendation;
  // 1.36 review 2 (P2-2): +port — the differential check again on the final code after any fix from here on (the branch review's
  // included): port-recheck reads only the tasks listed after it, so a fix to the port's own tasks is never asked for. A hint.
  const dNum = x.step === "finish" && portOn(x.kind, x.tracks) ? portCheckNumber(blocks, ctx.reqs) : null;
  if (dNum != null) x.recommendation += " " + i18n.msg(lng).port.naFinishCheck(dNum, slug);
  // with project checks configured (meta.checks), a plain /spec-finish is refused until each has a passing
  // run since the last task activity (or on the code as it is now: Ga3's code-changed) — say how to run and record them
  // (dev-spec finish <f> --run / spec_finish {evidence}); also on `drift`, whose "harmless → re-finish" needs that run.
  if ((x.step === "finish" || x.step === "drift") && !st.invalid) {
    const suite = ctx.suite;
    if (suite.missing.length) x.recommendation += " " + i18n.msg(lng).projectChecks.naFinish(slug, suiteLabel(suite.missing, lng)) + suiteGuardianHint(suite.missing, slug, lng);
  }
  // 1.41 the friction budget — the LAST hint, at the finish step only (a feature's close is the cross-cutting moment; never `implement`:
  // no per-task nag): a budgeted check over its budget (steering/tech.md) that no backlog item or feature answers to as friction-<check>
  // → propose that platform item to the user (frictionHint; res.friction). Without meta.checks or a _Budget:_ line it reads nothing more.
  if (x.step === "finish") {
    const fh = frictionHint(x.projectDir, lng);
    if (fh) { x.recommendation += " " + fh.text; x.friction = { over: fh.over }; }
  }
}
function verifyStep(x, f) {
  const { nx, slug, lng } = x, vs = f.vs;
  x.step = "verify";
  const n = vs.unverified[0];
  x.task = n;
  const blocks = taskBlocks(f.activeText || "");
  const blk = blocks.find((b) => b.number === n && b.done);
  const runnable = !!blk && taskMarkers(blk).verify.some((c) => !/^\[.*\]$/.test(c.trim())); // what `done --run` would run
  const detail = (vs.unverifiedDetail || []).find((d) => d.number === n);
  // A number two tasks share: `done N` resolves to ONE copy (resolveTask: an active one first, the first open one; else it answers
  // alreadyDone), so no re-run can ever verify the other one — it looped "re-run task N" forever. The way out is renumbering
  // (doctor: duplicate-tasks).
  // Keyed on the tasks, never on the reason code alone (1.43 fix 2, R2-GARDEN-04: a repeated number whose first copy has a failing
  // run of its own named `done --run`, which reaches whichever copy is open or first) — the WHOLE tasks.md, a turned-off track's
  // tasks included, as doctor's duplicate-tasks reads it (1.43 fix 3, R3-GARDEN-05). The garden keys its items on the same input
  // (tasks.js sharedTaskNumbers — engine/garden.js); +port's held anchor answers before this step (tasksStep) with the renumbering
  // too (port.js heldNote, 1.44).
  if (duplicateTaskNumbers(x.ctx.blocksAll).includes(n)) { x.recommendation = nx.verifyDuplicate(slug, unverifiedLabel(vs, lng), n); return; }
  x.runnable = runnable;
  x.recommendation = nx.verify(slug, unverifiedLabel(vs, lng), n, runnable);
  if (detail && detail.reason === "unobserved") x.recommendation += " " + i18n.msg(lng).observed.naHint; // 1.14 F1 (meta.evidence "observed")
  // A red-phase task can't pass its own must-pass _Verify:_: re-running it is no way out — say how to fix the task.
  const red = redPhaseHint(blk, slug, lng);
  if (red) x.recommendation += " " + red;
  if (expectsFail(blk)) x.recommendation += " " + i18n.msg(lng).redGreen.naVerify(n, slug); // its proof is a FAILING run, not a passing one
}
// Drift since the finish → decide (change-management §7) before any re-baseline — a stale baseline included: it also needs
// finishing again, after that decision.
function driftStep(x, f) {
  const { nx, slug, lng } = x, dr = f.dr;
  x.step = "drift";
  x.recommendation = nx.drifted(slug, f.day, dr.changed.length + dr.missing.length + dr.nowPresent.length, x.finishedDrift.files, [...dr.changed, ...dr.missing, ...dr.nowPresent].slice(0, 5).join(", "));
  if (f.stale) x.recommendation += " " + nx.driftedStale(staleFinishText(f.stale, lng));
}
// Finished once, then changed (a change request, a re-approval, a new implementing file) and done again: finish it AGAIN — a
// fresh readiness report, merge summary and baseline — then the execution sign-off again. The step stays "finish";
// staleBaseline says why.
function refinishStep(x, f) {
  x.recommendation = x.nx.refinish(x.slug, dayOf(f.stale.finishedAt) || "?", staleFinishText(f.stale, x.lng));
}
// Finished, but a project check (meta.checks) has no passing run since the last task activity (a task re-run after the finish, a
// check whose command changed…): spec_finish refuses on it, doctor warns, the stop gate sends a "done" back — never "finished —
// nothing left to do". Any status but pass counts (suiteStatus().missing).
function verifySuiteStep(x, f) {
  const { nx, slug, lng } = x;
  x.step = "verify";
  x.suiteMissing = f.suiteGap.map((i) => ({ name: i.name, status: i.status }));
  x.recommendation = nx.verifySuite(slug, suiteLabel(f.suiteGap, lng)) + suiteGuardianHint(f.suiteGap, slug, lng); // + dev-guardian's gate (1.29)
}
// Already finished (spec_finish {write} recorded the baseline): not "close the feature" again. The sign-off, if the execution
// phase isn't approved yet (or its approval predates a change), or nothing left to do.
function finishedStep(x, f) {
  const { nx, fm, slug, dir, st, kind, lng, approvals } = x;
  x.step = "finished";
  // No execution approval → sign it off; one that predates a later change (an upgraded feature's new tests sign-off,
  // a change request) → re-confirm it, naming what came after — never "missing" when it exists.
  const exAt = isRecord(approvals.execution) && typeof approvals.execution.at === "string" ? approvals.execution.at : null;
  const signOff = !approvals.execution ? {} : executionSignOffStale(st) ? { at: dayOf(exAt) || "?", why: signOffWhyText(st, lng) } : null;
  if (signOff) x.signOff = signOff.why ? "stale" : "missing";
  // With roadmap.json meta.approvalRoles.execution the sign-off is per role (a role-less /approve is refused): name
  // the roles still missing and the one to sign as. A stale sign-off is renewed by every role signing again (a role's
  // sign-off older than the change no longer counts — roleSignOffs): the role named is the first one still missing.
  const exRoles = approvalRolesOf(x.projectDir).execution || [];
  if (signOff && exRoles.length) {
    if (!approvals.execution) {
      const v = roleSignOffs(st, "execution", exRoles, phaseContent(dir, "execution", kind));
      const all = !v.missing.length && v.signed.length > 0; // every role signed, no approval — one re-signs
      x.finishedRoles = all ? null : v.missing;
      if (all) x.finishedComplete = true;
      Object.assign(signOff, { role: v.missing[0] || v.signed[0] || exRoles[0], missing: all ? fm.governance.signedAll(v.signed.join(", ")) : v.missing.length ? fm.governance.missing(v.missing) : null,
        signed: all ? "" : v.signed.join(", ") });
    } else signOff.role = roleSignOffs(st, "execution", exRoles, phaseContent(dir, "execution", kind)).missing[0] || exRoles[0];
    x.role = signOff.role;
  }
  x.recommendation = nx.finished(slug, f.day, x.finishedDrift.files, signOff);
}
// next_action names the feature's own git branch (create --branch): `branch` {name, base, commit, at, current, exists}, and —
// while there is work left (the phase isn't complete) and HEAD is on ANOTHER branch — the switch first, appended to the step's
// recommendation (`git switch <name>`; `-c` when the branch is not there yet). The step itself is unchanged. → res
function withBranchStep(projectDir, slug, st, res) {
  const bv = res && res.ok !== false ? branchView(projectDir, st) : null;
  if (!bv) return res;
  res.branch = bv;
  if (bv.current && bv.current !== bv.name && res.phase !== "complete" && typeof res.recommendation === "string") {
    res.recommendation += " " + i18n.msg(featureLang(projectDir, slug)).branch.notOn(bv.name, bv.current, "git switch " + (bv.exists === false ? "-c " : "") + bv.name);
  }
  return res;
}

// ---------------------------------------------------------------------------
// The check registry — every check spec_doctor runs and every check an approval gate runs, each defined ONCE
// ---------------------------------------------------------------------------

// The context a doctor run or an approval gate judges, built once per call: the feature (projectDir, name, slug, dir, root), its
// tracks, kind and language (fm: its messages; m: fm.doctor; G: fm.gates) — the caller's when it has them (approvalChecks: as
// approvePhase computed them) — and, on first use, each artifact's text (c.read: one read per file) and the views CHECK_VIEWS derives
// from them (c.<view>). A `live` view reads the active text of the tracks, whose inactive lines include the markers of the missing
// track packs noted so far in the call (ghostMarkers — a cross-feature read such as traceCheck's _Supersedes:_, featureOverlaps or
// crossFeatureAcs may note another feature's): it is kept while those markers are the ones it was computed under, so every reader
// sees what computing it at its own point gives. Every other view is computed once and kept for the call.
function checkContext(base) {
  const fm = i18n.msg(base.lang);
  return Object.assign(Object.create(CONTEXT_PROTO), { fm, m: fm.doctor, G: fm.gates }, base,
    { memo: { texts: new Map(), once: new Map(), live: new Map(), epoch: ghostEpoch() } });
}
// The missing track packs' markers noted so far in this call, as one key.
const ghostEpoch = () => { const g = ghostMarkers(); return g.length ? g.map(([n, m]) => n + "=" + m).join("\n") : ""; };
// The context of spec_doctor (and of next_action, which reads it): the feature's tracks, language and .state.json, in that order.
// opts: specDoctor's ({scan, lean}).
function doctorContext(projectDir, name, f, opts = {}) {
  const tracks = detectTracks(f.dir);
  const lang = featureLang(projectDir, name);
  const state = readState(projectDir, f.slug);
  return checkContext({ projectDir, name, slug: f.slug, dir: f.dir, root: f.root, tracks, lang, state, kind: state.kind || "feature",
    approvals: state.approvals || {}, scan: opts.scan, lean: !!opts.lean });
}
// What the checks derive from the artifacts — each computed on first use (see checkContext).
const CHECK_VIEWS = {
  isChange: { fn: (c) => isChangeDir(c.dir) },
  phase: { fn: (c) => detectPhase(c.dir, c.tracks) },
  size: { fn: (c) => featureSize(c.dir) },
  flow: { fn: (c) => featureFlow(c.dir, c.kind) },
  walk: { fn: (c) => gateWalk(c.dir, c.tracks, c.kind) },
  // the chain's template placeholders on the feature's phase: blocking (its artifact and every earlier one) · later (a later phase's)
  ph: { fn: (c) => chainPlaceholders(c.dir, c.tracks, c.kind, c.phase) },
  laterFiles: { fn: (c) => c.ph.later.map((r) => r.file) },
  // the criteria — a change's: its change.md WITHOUT the task blocks (a task's _Requirements:_ defines nothing)
  reqs: { fn: (c) => { const t = c.read("requirements.md"); return t != null && c.isChange ? changeViews(t).criteria : t; } },
  reqsActive: { fn: (c) => activeDesign(c.reqs, c.tracks) },
  ears: { fn: (c) => earsFacts(c.reqs, c.lang, c.dir) },
  designActive: { fn: (c) => activeDesign(c.read("design.md"), c.tracks) },
  sections: { fn: (c) => trackSectionReport(c.read("design.md"), c.tracks, { size: c.size, lang: c.lang }) },
  missingPacks: { fn: (c) => missingPackTracks(c.dir) },
  glossary: { fn: (c) => glossaryEntries(c.root) },
  // .specs/steering/design-system.md (null: none) — an approval's context carries no root
  designSystem: { fn: (c) => designSystemRegistry(c.root || specsRoot(c.projectDir)) },
  // the active tasks (a removed track's are inactive) and their blocks; every task block, active or not
  tasksActive: { live: true, fn: (c) => activeTasks(c.read("tasks.md") || "", c.tracks) || "" },
  blocks: { live: true, fn: (c) => taskBlocks(c.tasksActive) },
  blocksAll: { fn: (c) => taskBlocks(c.read("tasks.md") || "") },
  // T-IDs that DONE tasks claim to make green (+tdd) → the trace scans the test code too (once per call)
  greenDone: { fn: (c) => {
    const out = new Set();
    for (const b of c.tracks.includes("tdd") ? c.blocks : []) if (b.done) for (const id of extractTestIds(taskMarkers(b)["makes green"].join(" "))) out.add(id);
    return out;
  } },
  trace: { fn: (c) => traceCheck(c.projectDir, c.name, c.greenDone.size ? { code: true, scan: c.scan } : {}) },
  secondaryLines: { fn: (c) => traceWarningLines(c.trace, c.lang, TRACE_SECONDARY_KINDS) },
  // (the active requirements, as trace_check)
  secondaryDefined: { fn: (c) => secondaryDefinitions(activeDesign(criteriaText(c.dir) || "", c.tracks)).defined.size },
  supersedesLines: { fn: (c) => supersedesWarnings(c.trace, c.lang) },
  // T-IDs made green by DONE tasks that test-plan.md plans (a test planned outside test code — a load run, an eval set — has evidence
  // of its own) → claimed, and those no test file names → missing
  greenClaims: { fn: (c) => {
    const key = (id) => tKey(id.slice(2)); // T-1 in a task names T-01 in the plan
    const code = c.trace.code;
    const planKeys = new Set([...extractTestIds(planIdText(c.read("test-plan.md") || ""))].map(key));
    const notInCode = new Set(code.plannedNotInCode.map(key));
    const outsideCode = new Set(code.plannedOutsideCode.map(key));
    const claimed = [...c.greenDone].filter((id) => planKeys.has(key(id)) && !outsideCode.has(key(id)));
    return { claimed, missing: claimed.filter((id) => notInCode.has(key(id))) };
  } },
  vs: { live: true, fn: (c) => verificationStatus(c.projectDir, c.slug, c.dir) },
  movedEvidence: { fn: (c) => movedEvidence(c.blocks, c.vs.evidence) },
  outsideTemplates: { fn: (c) => outsideCodeTemplates(c.projectDir, c.dir, c.tracks, c.greenDone) },
  suite: { live: true, fn: (c) => suiteStatus(c.projectDir, c.state, c.dir) },
  // a pair needs one of this feature's OPEN active tasks to plan a file (_Implements:_) — without one, the
  // whole roadmap walk (every feature's tasks, the finished baselines) could only answer "none"
  overlapPairs: { fn: (c) => (c.blocks.some((b) => !b.done && taskMarkers(b).implements.length > 0) ? featureOverlaps(c.projectDir, undefined, { only: c.slug }).pairs : []) },
  // the approvals in force — a Phase 4 sign-off the plan outgrew is pending again (testsSignOffStale)
  inForce: { fn: (c) => approvalsInForce(c.dir, c.tracks, c.approvals) },
  changedArts: { fn: (c) => changedSinceApproval(c.dir, c.approvals, c.tracks, c.kind) },
  steeringChanged: { fn: (c) => steeringChanges(c.root, c.approvals, c.dir, c.tracks) },
  gates: { fn: (c) => approvalGatesView(c) },
  // an approval gate's own views
  reqsFullActive: { fn: (c) => activeDesign(c.read("requirements.md"), c.tracks) },
  planCrit: { fn: (c) => changeViews(c.read(CHANGE_FILE)).criteria },
  planEars: { fn: (c) => earsFacts(c.planCrit, c.lang, c.dir) },
  gateTrace: { fn: (c) => traceCheck(c.projectDir, c.slug) },
  testsTdd: { fn: (c) => c.tracks.includes("tdd") && c.exists("test-plan.md") },
  testsAi: { fn: (c) => c.tracks.includes("ai") && c.exists("eval-plan.md") },
  // 1.33: the critical flows the user's text names (stock, a coupon, a balance, a booking, a payment…) and whether it answers them —
  // null when not asked (a bugfix, a change; +dist / +api own it where their section is scaffolded); { signals: [] } when it names none
  critical: { fn: (c) => criticalFlowState(c.projectDir, c.tracks, c.kind, c.lang, { reqs: c.read("requirements.md") || "", design: c.read("design.md") || "", size: c.size }) },
  // 1.62: the surfaces the user's text opens (a login, a record by its id, an admin area, an upload, a typed URL, a shared link) and
  // the ones whose question the spec leaves unanswered — null when not asked (a bugfix, a change; +sec owns it)
  exposed: { fn: (c) => exposedState(c.projectDir, c.tracks, c.kind, c.lang, { reqs: c.read("requirements.md") || "", design: c.read("design.md") || "" }) },
};
// a critical flow named (critical-flows / critical-flow-tests apply)
const criticalNamed = (c) => !!c.critical && c.critical.signals.length > 0;
// Every context's methods and views (its memos are its own: c.memo).
const CONTEXT_PROTO = {
  read(file) { const t = this.memo.texts; if (!t.has(file)) t.set(file, readIfExists(path.join(this.dir, file))); return t.get(file); },
  // present AND readable (a folder of that name, no permission, a file another program holds is no artifact to judge)
  exists(file) { return existsRaw(path.join(this.dir, file)) && this.read(file) != null; },
};
for (const [key, view] of Object.entries(CHECK_VIEWS)) {
  Object.defineProperty(CONTEXT_PROTO, key, { enumerable: true, get() {
    const s = this.memo;
    let memo = s.once;
    if (view.live) {
      const e = ghostEpoch();
      if (e !== s.epoch) { s.live = new Map(); s.epoch = e; }
      memo = s.live;
    }
    if (!memo.has(key)) memo.set(key, view.fn(this));
    return memo.get(key);
  } });
}
// Approval gates — a real gate, not advice: every phase whose artifact exists but isn't approved, in the chain's order (PHASES) —
// phaseFile(), so a bugfix's design gate is due on bug.md (its Root Cause) — or, for `tests` (Phase 4, no artifact), once
// testsGateDue() says the plan it implements exists. → { pending, forced, rv, testsStale, shown, next }
//   forced  a forced approval (approve --force over failing checks): recorded, but it stays visible as a warn;
//   rv      1.14 B3 — approvals by role: the roles each pending phase still waits for, stale / missing sign-offs. The execution
//           sign-off joins them once a finish is recorded (spec_finish {write}) and it isn't approved yet — only for the roles view
//           (pendingRoles, the approval-gates line): `pending` stays the planning chain, which spec_finish's blockers read (the
//           sign-off comes after the finish, never a blocker of it). A stale Phase 4 sign-off lends no role a current sign-off.
//   testsStale  why `tests` is pending again — only while it IS pending (a test plan deleted, then its approval revoked,
//           leaves the stale sign-off with nothing to approve: "approve tests" answers "Nothing to approve");
//   next    the first pending gate — the one next_action recommends — run through the approve gate itself, stricter than these checks
//           (success criteria / priorities are warns here, classification.md isn't in the chain): doctor, next_action and approve agree.
function approvalGatesView(c) {
  const approvals = c.approvals;
  const pending = pendingGateList(c.dir, c.tracks, c.kind, approvals);
  const forced = PHASES.filter((ph) => phaseActive(ph, c.tracks) && approvals[ph] && approvals[ph].forced);
  const execDue = !approvals.execution && isRecord(c.state.finished);
  const inForce = c.inForce;
  const rv = roleGateView(c.projectDir, c.dir, inForce === approvals ? c.state : Object.assign({}, c.state, { approvals: inForce }), execDue ? pending.concat("execution") : pending, c.tracks, c.kind, c.lang);
  const testsStale = inForce === approvals || !pending.includes("tests") ? null : testsStaleText(c.dir, c.tracks, approvals, c.lang);
  const shown = rv.pending.execution ? pending.concat("execution") : pending;
  let next = null;
  if (pending.length) {
    const g = approvalChecks(c.projectDir, c.slug, c.dir, pending[0], c.tracks, c.kind, c.lang);
    // unreadable (stable): its file is there but can't be read — a folder of that name, no permission, a lock (approve says so);
    // never "nothing to approve yet" (1.42 review 1, R1-SURF-03)
    next = { phase: pending[0], ready: g.artifact && !g.checks.length, failing: g.checks, ...(g.unreadable ? { unreadable: true } : {}) };
    if (rv.pending[pending[0]]) next.missingRoles = rv.pending[pending[0]].missing;
    if (rv.pending[pending[0]] && rv.pending[pending[0]].signoffsComplete) next.signoffsComplete = true; // re-sign to complete
  }
  return { pending, forced, rv, testsStale, shown, next };
}

// One EARS reading of a criteria text: the lint (earsValidate), its errors and warnings, and the two ways AC IDs and criteria miss
// each other — unlinted (AC IDs trace_check counts, none linted: 1.14 full review Pa2) and unidentified() (criteria linted, no AC ID
// trace_check reads: 1.22 review — read on first use).
function earsFacts(text, lang, dir) {
  const ev = earsValidate(text, lang);
  const issues = ev.issues || [];
  let unidentified;
  return { ev, errs: issues.filter((i) => i.severity === "error"), nWarn: issues.filter((i) => i.severity === "warn").length,
    nCrit: ev.summary ? ev.summary.criteriaDetected : 0, unlinted: earsUnlinted(text, ev, dir),
    unidentified: () => (unidentified === undefined ? (unidentified = earsUnidentified(text, ev, dir)) : unidentified) };
}
// The approval's EARS conditions, in order: no lint error (the first three named), no AC ID left unlinted, no criterion without one.
function earsGate(c, e, file) {
  const u = e.unidentified();
  return [[!e.errs.length, e.errs.slice(0, 3).map((i) => `L${i.line} ${i.msg}`).join("; ")], [!e.unlinted, e.unlinted ? c.m.earsNoCriteria(e.unlinted, file) : ""],
    [!u, u ? c.m.earsNoAcIds(shortIdList(u), file) : ""]];
}
// +ai's eval sets as Phase 4 signs them off (approvalChecks, the status line): evals/golden.json a set of the feature's own — not
// empty, not the scaffold's sample. → { ok, sample }
function evalSetsState(dir) {
  const golden = readJson(path.join(dir, "evals", "golden.json"));
  const items = golden.data && Array.isArray(golden.data.items) ? golden.data.items : null;
  const sample = items && JSON.stringify(golden.data) === JSON.stringify(JSON.parse(SAMPLE_GOLDEN));
  return { ok: !!(items && items.length) && !sample, sample };
}
// "Constitution Check" over the active design: missing (no heading of its own) · unfilled (comments never count, "TBD" is no answer —
// sectionFilled) · filled. The doctor's constitution-check, the design approval and the design.md save check read it.
function constitutionState(designActive) {
  return extractSection(designActive, CONSTITUTION_SYN) == null ? "missing" : sectionFilled(designActive, CONSTITUTION_SYN) ? "filled" : "unfilled";
}
const hasReqs = (c) => c.reqs != null;
const isBugfix = (c) => c.kind === "bugfix";
const designed = (c) => c.read("design.md") != null && c.kind !== "bugfix";
// 1.35: the design was approved cleanly under ui-design-system — its `designSystem` stamp, the check not among a forced
// approval's failing ones — and design.md is as approved: what it says was judged against the registry of that day.
const designSystemSettled = (c) => {
  const a = c.approvals && c.approvals.design;
  return isRecord(a) && a.designSystem === true && !(Array.isArray(a.failing) && a.failing.includes("ui-design-system")) && !c.changedArts.includes("design.md");
};
// a plain +ui feature's design, no later phase's template: what the registry's checks read (ui-design-system, ui-deprecated)
const uiDesigned = (c) => designed(c) && c.kind === "feature" && c.tracks.includes("ui") && !c.laterFiles.includes("design.md");
const reproFilled = (c) => bugSectionFilled(c.read("bug.md"), REPRO_SYN);
const rootCauseFilled = (c) => bugSectionFilled(c.read("bug.md"), ROOT_CAUSE_SYN);
const sectionLabel = (c, s) => `${c.fm.sectionNames[s.section] || s.section}:${c.fm.sectionStatus[s.status] || s.status}`;
// C3 (design-first): while requirements.md is still a LATER phase's template (the design is being written), its own checks (EARS,
// open questions, duplicate IDs) inform instead of failing the design — they gate the requirements approval as ever.
const laterReqs = (c, v) => (v.status === "fail" && c.laterFiles.includes("requirements.md") ? { status: "warn", detail: c.fm.flow.laterPhase(v.detail) } : v);
const traceGapDetail = (c, tr, kinds) => traceGapLines({ ...Object.fromEntries(kinds.map((k) => [k, tr[k] || []])), removedAcs: tr.removedAcs }, c.lang).join("; ");
const TASK_GAP_KINDS = ["uncoveredByTasks", "phantomAcsInTasks", "phantomTestsInTasks"];
// The active task blocks a marker check flags: [{ number, values }] (values: what `pick` finds in the block, none = not flagged).
const flagged = (c, pick) => c.blocks.map((b) => ({ number: b.number, values: pick(b) })).filter((x) => x.values.length);
const quoted = (list) => list.map((v) => "«" + v + "»").join(", ");
const CORE_STEERING = ["constitution.md", "product.md", "tech.md", "structure.md"];

const protectOpen = (c) => !!c.approvals.tasks && c.blocks.some((b) => !b.done); // protected-tests: approved, open tasks
// specs-links (1.41.1): the entries below .specs/ the read gate reads as absent — .specs/'s own children, steering/'s and _archive/'s,
// and the feature folder's (`dir`, SPECS_LINKS_DEPTH levels) — each a `.specs/…` path, sorted, at most SPECS_LINKS_MAX. A listing's
// link entry is confirmed by the gate's lstat (a cloud-file placeholder lists as one on Windows), a folder by the gate (its real
// path); a regular file can't redirect. Listings through readDirCached: the ones doctor reads anyway.
const SPECS_LINKS_SHOWN = 12, SPECS_LINKS_MAX = 200, SPECS_LINKS_DEPTH = 3;
function specsLinks(root, dir) {
  const out = new Set();
  const scan = (d, depth) => {
    for (const e of readDirCached(d) || []) {
      if (out.size >= SPECS_LINKS_MAX) return;
      if (!e.isSymbolicLink() && !e.isDirectory()) continue;
      const p = path.join(d, e.name);
      if (specsReadBlocked(p)) out.add(".specs/" + toPosix(path.relative(root, p)));
      else if (depth > 0 && e.isDirectory()) scan(p, depth - 1);
    }
  };
  scan(root, 0);
  for (const sub of ["steering", "_archive"]) if (!specsReadBlocked(path.join(root, sub))) scan(path.join(root, sub), 0);
  if (dir && !specsReadBlocked(dir)) scan(dir, SPECS_LINKS_DEPTH);
  return [...out].sort();
}

// 1.46 guard-floor's verdict: a record that can't be read (S3 — the init line that rewrites it, at the level the guards act on: never
// lower, R1-RAT-03), else this reading's raise that could not be written (its lock held past every reading, a write error — W2's
// reporter, R1-RAT-04), else the settings the record holds above the tracked ones (each with the init line that lowers it, the user's
// own), else nothing.
function guardFloorDoctor(projectDir, M, lng) {
  const st = approvalGuardState(projectDir);
  const f = guardFloor(projectDir);
  if (f && f.broken) return { status: "warn", detail: M.guardRecordBroken(i18n.DEV_SPEC + " init --approval-guard " + st.level) };
  if (st.raised && st.raised.ok === false) return { status: "warn", detail: floorRecordNote(st.raised, lng, "raise").trim() };
  if (!f) return null;
  const gName = (g) => (g === true ? "on" : g === false ? "off" : g);
  const rows = [], cmds = [];
  if (st.held) { rows.push(M.guardFloorRow("approvalGuard", st.level, st.tracked)); cmds.push(i18n.DEV_SPEC + " init --approval-guard " + st.tracked); }
  const gt = guardTracked(projectDir);
  if (f.guard !== undefined && PROBE.ladderRank("guard", f.guard) > PROBE.ladderRank("guard", gt)) { rows.push(M.guardFloorRow("guard", gName(f.guard), gName(gt))); cmds.push(i18n.DEV_SPEC + " init --guard " + gName(gt)); }
  const et = evidenceTracked(projectDir);
  if (f.evidence === "observed" && et !== "observed") { rows.push(M.guardFloorRow("evidence", "observed", et)); cmds.push(i18n.DEV_SPEC + " init --evidence " + et); }
  return rows.length ? { status: "warn", detail: M.guardFloor(rows.join(", "), cmds.join(" · ")) } : null;
}
// DOCTOR_CHECKS — every check spec_doctor runs and every check a phase's approval runs, ONE entry each, in the doctor's order:
//   id         its stable id (an entry emitting several lists them in `emits`; `family` matches a family — a track pack's
//              <name>-sections);
//   phase      the chain position next_action ranks its failure by (CHECK_PHASE, on PHASE_INDEX's scale — none: the current phase);
//   applies    (c) → does spec_doctor run it on this feature (absent: always);
//   run        (c) → its verdict {status, detail} (null: nothing to report), or [{id, status, detail}] for an entry that emits several;
//              none: an approval-only check;
//   gate       what approving a phase requires of it: probes by name — the phase's, else `all` — each (c) → [[ok, detail, id?], …],
//              the first failing condition of an id counts; GATES says which probes a phase runs, in which order;
//   last       run after every other entry, its result kept at its place (cross-feature-acs: the lean doctor skips it once the
//              verdict is already warn or fail — it can't change it);
//   warnsOnly  the doctor only warns where the approval refuses (the status line's re-check of a forced approval leaves it out);
//   project    (1.43) its `applies` / `run` read no feature input — only { projectDir, root, lang, fm, m, lean, checks }: the garden
//              (spec_doctor {all: true}) runs it ONCE over a project context (projectChecksReport — a project without a feature still
//              reports it). The doctor itself never reads the field: it runs every entry per feature, as ever.
// specDoctor runs the entries in order over ONE context; approvalChecks runs GATES[phase] over a context of its own; nextAction reads
// the doctor's context. A new check = one entry here (+ its probe and its place in GATES when an approval requires it).
const DOCTOR_CHECKS = [
  // .state.json that doesn't parse or has the wrong shape (readState's `invalid`, localized) — every mutator refuses on it,
  // and the approvals, ticks and evidence it holds can't be read: a FAIL naming the file, never "awaiting approval: <every phase>".
  { id: "state", applies: (c) => !!c.state.invalid, run: (c) => ({ status: "fail", detail: c.state.invalid }) },
  // roadmap.json that doesn't parse or has the wrong shape — the approval roles and project checks it holds are
  // unknown (read as none, they failed open): approve / revoke / spec_finish refuse on it, so doctor FAILS naming it
  { id: "roadmap", project: true, run: (c) => roadmapGovernanceCheck(c.projectDir, c.lang) },
  // observed evidence (meta.evidence) is only as strong as the approval guard — with it off, one line appended to
  // an .execution/observed.jsonl forges an observed run: a warn naming the fix
  // 1.46 the guards' floor (S2 / S3): a setting this repository's record (.git/.specs/roadmap.json) holds above what .specs/roadmap.json
  // tracks — a restore, a pulled or hand-edited lowering: held, per clone, until the user's own init lowers it — or a record that can't
  // be read (the approval guard reads it as ask at least). The reading itself records what it sees (approvalGuardState raises).
  { id: "guard-floor", project: true, run: (c) => guardFloorDoctor(c.projectDir, c.m, c.lang) },
  // 1.46 (S5): an approval .state.json holds that a revocation this repository recorded is later than — read as revoked (state.js
  // stateData → revocationCut): an older .state.json restored
  { id: "revoked-restored", applies: (c) => isObj(c.state) && Array.isArray(c.state.revocationCut) && c.state.revocationCut.length > 0,
    run: (c) => ({ status: "warn", detail: c.state.revocationCut.map((r) => c.m.revokedRestored(r.phase, r.at, r.revokedAt)).join(" ") }) },
  { id: "observed-unguarded", project: true, applies: (c) => evidenceMode(c.projectDir) === "observed" && approvalGuardLevel(c.projectDir) === "off",
    run: (c) => ({ status: "warn", detail: c.fm.observed.unguarded }) },
  // 1.36: meta.fastCheck names no valid check (a hand edit, its check renamed), dev-guardian's gate or a command that rewrites files —
  // no fast check runs: a project setting, so its own entry (one line, never one per feature's evidence)
  { id: "fast-check", project: true, run: (c) => { const f = fastCheckOf(c.projectDir); return f && f.invalid !== undefined ? { status: "warn", detail: c.fm.fastCheck.doctorInvalid(f.invalid, f.why) } : null; } },
  // 1.36 guard tests: a feature with approved, open tasks at level tests and no snapshot (feature protect takes one), a truncated one,
  // or the approval guard off (the list lives in .state.json, which only that guard keeps agents from editing); a feature with a finish
  // recorded: a lift of its own recorded before that finish and still in force (1.36.0 review 3)
  { id: "protected-tests", applies: (c) => guardLevel(c.projectDir) === "tests" && (protectOpen(c) || (isObj(c.state) && isObj(c.state.finished))),
    run: (c) => protectedTestsDoctor(c.projectDir, c.slug, c.state, c.lang, protectOpen(c)) },
  // Steering: present is not enough — a steering file that is still its template steers nothing (named, with its count).
  { id: "steering", project: true, run: (c) => {
    const missing = CORE_STEERING.filter((f) => !existsRaw(path.join(c.root, "steering", f)));
    const stub = steeringPlaceholders(c.root);
    const issues = [missing.length ? c.m.steeringMissing(missing.join(", ")) : null,
      stub.length ? c.fm.scopedSteering.placeholders(stub.map((s) => s.file + (s.placeholders ? ` (${s.placeholders})` : "")).join(", ")) : null].filter(Boolean);
    return { status: issues.length ? "warn" : "pass", detail: issues.join("; ") || c.m.steeringOk };
  } },
  // 1.41.1 the read gate: each link below .specs/ the reads treat as ABSENT — a linked steering/ or feature folder, a file link in this
  // feature's folder, in steering/ or at .specs/'s root — named (never what it points at), so nothing a user relied on goes silent. A warn.
  { id: "specs-links", run: (c) => {
    const links = specsLinks(c.root, c.dir);
    return links.length ? { status: "warn", detail: c.m.specsLinks(links.slice(0, SPECS_LINKS_SHOWN).join(", "), Math.max(0, links.length - SPECS_LINKS_SHOWN)) } : null;
  } },
  // 1.41: structure.md's ## Reference Examples table (the brief quotes its rows for a task's files) — a warn for a Copy file that is
  // gone or rows past the read; a pass that says a section without a table is not read; nothing without the section. Project-level,
  // like steering. Computed last, under cross-feature-acs' rule: the lean doctor (next_action's, finish's) skips it once another check
  // already warns or fails — it only warns, so the verdict can't change: lean and full agree.
  { id: "reference-examples", project: true, last: true, applies: (c) => !(c.lean && c.checks.some((x) => x.status !== "pass")),
    run: (c) => referenceExamplesCheck(c.projectDir, c.lang) },
  // the glossary (.specs/steering/glossary.md): words it says to avoid used in requirements.md / design.md — a warn with the
  // count (spec_clarify asks about each). Only when the glossary lists an avoided word: no glossary, no check.
  { id: "glossary", phase: 1, applies: (c) => !!c.glossary && (c.glossary.truncated || c.glossary.entries.some((e) => e.avoid.length)), run: (c) => {
    const Q = c.fm.quality, gloss = c.glossary;
    const gh = glossaryHits(c.dir, gloss, { projectDir: c.projectDir, lang: c.lang });
    const items = gh.slice(0, 6).map((h) => Q.glossaryItem(h.word, h.term, h.locations.join(", ")));
    if (gh.length > 6) items.push(Q.xacMore(gh.length - 6));
    // Past GLOSSARY_MAX_ENTRIES the rest of the glossary is never read — said, never silent (a warn).
    const cut = gloss.truncated ? Q.glossaryTruncated(gloss.entries.length, gloss.total) : null;
    return { status: gh.length || cut ? "warn" : "pass",
      detail: [gh.length ? Q.glossaryDoctor(gh.reduce((a, h) => a + h.count, 0), items.join("; ")) : cut ? null : Q.glossaryOk(gloss.entries.length), cut].filter(Boolean).join("; ") };
  } },
  // Requirements + EARS. Zero criteria is not a pass — an empty requirements.md must not read as "EARS clean". And requirements.md
  // whose AC IDs trace_check counts while EARS linted none of them fails: nothing was checked. The mirror
  // criteria linted, but no AC ID trace_check reads (bare AC-1 IDs, or none) — it traced 0 ACs.
  { id: "requirements", phase: 1, applies: (c) => c.reqs == null, run: (c) => ({ status: "fail", detail: c.m.requirementsMissing }) },
  { id: "ears", phase: 1, applies: hasReqs, run: (c) => {
    const e = c.ears, file = c.isChange ? CHANGE_FILE : undefined;
    const unidentified = e.unlinted ? null : e.unidentified();
    return laterReqs(c, { status: e.errs.length || e.unlinted || unidentified ? "fail" : e.nCrit === 0 ? "warn" : "pass",
      detail: e.unlinted ? c.m.earsNoCriteria(e.unlinted, file) : unidentified ? c.m.earsNoAcIds(shortIdList(unidentified), file) : c.m.earsDetail(e.nCrit, e.errs.length, e.nWarn) });
  }, gate: {
    requirements: (c) => earsGate(c, earsFacts(c.read("requirements.md"), c.lang, c.dir)),
    tasks: (c) => earsGate(c, c.planEars, CHANGE_FILE), // a change's plan: change.md's criteria
  } },
  // Clarifications gate — design is blocked while any [NEEDS CLARIFICATION] remains. A bugfix's bug.md (its Reproduction and
  // Root Cause — what its requirements / design gates sign off) counts too, and design.md's own (the design gate refuses on them:
  // doctor passed "none open" while the approval refused) — while design.md is still a LATER phase's draft, they WARN (named).
  { id: "clarifications", phase: 1, applies: hasReqs, run: (c) => {
    const markers = clarificationMarkers(c.read("requirements.md"));
    const bug = c.kind === "bugfix" ? clarificationMarkers(c.read("bug.md") || "") : [];
    const v = laterReqs(c, { status: markers.length || bug.length ? "fail" : "pass", detail: markers.length || bug.length
      ? [markers.length ? (c.isChange ? c.m.clarificationsOpenPlan : c.m.clarificationsOpen)(markers.length) : null, bug.length ? c.m.clarificationsOpenBug(bug.length) : null].filter(Boolean).join("; ")
      : c.m.clarificationsNone }); // a change has no design
    const design = clarificationMarkers(c.read("design.md") || "");
    if (!design.length) return v;
    const d = c.m.clarificationsOpenDesign(design.length);
    // design.md still a later phase's draft (it holds placeholders — a +tdd / +api import is half content, half a track's
    // template): its questions WARN, named — never "none open" while the design gate refuses on them (1.43 B6) — and never fail
    // the requirements phase (the 1.30 review 8 rule); a fail stays a fail
    if (c.laterFiles.includes("design.md")) return v.status === "fail" ? { ...v, detail: v.detail + "; " + d } : { status: "warn", detail: v.status === "warn" ? v.detail + "; " + d : d };
    return { status: "fail", detail: v.status === "pass" ? d : v.detail + "; " + d };
  }, gate: {
    // the requirements and, for a bugfix, bug.md → Reproduction (an open question there is no reproduction)
    requirements: (c) => {
      const mk = [...clarificationMarkers(c.read("requirements.md")), ...(c.kind === "bugfix" ? clarificationMarkers(extractSection(c.read("bug.md") || "", REPRO_SYN) || "") : [])];
      return [[!mk.length, c.m.clarificationsOpen(mk.length)]];
    },
    // the design's own, the requirements' — not for a design-first design (approved BEFORE they are written) — and a bugfix's
    // bug.md, which IS its design ("Root Cause: probably X [NEEDS CLARIFICATION: …]" was approved, the gate read design.md)
    design: (c) => {
      const req = c.flow === "design-first" ? [] : clarificationMarkers(c.read("requirements.md") || "");
      const bug = c.kind === "bugfix" ? clarificationMarkers(c.read("bug.md") || "") : [];
      const mk = [...req, ...bug, ...clarificationMarkers(c.read("design.md") || "")];
      return [[!mk.length, bug.length && mk.length === bug.length ? c.m.clarificationsOpenBug(mk.length) : c.m.clarificationsOpen(mk.length)]];
    },
    tasks: (c) => { const mk = clarificationMarkers(c.read(CHANGE_FILE)); return [[!mk.length, c.m.clarificationsOpenPlan(mk.length)]]; }, // (no design before)
  } },
  // Spec-Kit-style structure — only REAL lines count: the template's P1 legend and placeholder SC-001 don't. (a change — one
  // change.md, 1–3 criteria — has no stories to prioritize nor success criteria of its own: its scope check instead.)
  { id: "success-criteria", phase: 1, warnsOnly: true, applies: (c) => hasReqs(c) && !c.isChange,
    run: (c) => (hasSuccessCriteria(c.reqsActive) ? { status: "pass", detail: c.m.scPresent } : { status: "warn", detail: c.m.scMissing }),
    gate: { requirements: (c) => [[hasSuccessCriteria(c.reqsFullActive), c.m.scMissing]] } },
  { id: "priorities", phase: 1, warnsOnly: true, applies: (c) => hasReqs(c) && !c.isChange,
    run: (c) => (hasPriority(c.reqsActive) ? { status: "pass", detail: c.m.prioritiesOk } : { status: "warn", detail: c.m.prioritiesMissing }),
    gate: { requirements: (c) => [[hasPriority(c.reqsFullActive), c.m.prioritiesMissing]] } },
  // a change stays XS: 1–3 criteria, 1–3 tasks, core only (changeScope).
  { id: "change-scope", phase: 1, applies: (c) => hasReqs(c) && c.isChange,
    run: (c) => { const sc = changeScope(c.dir, c.tracks, c.lang); return { status: sc.ok ? "pass" : "fail", detail: sc.detail }; },
    gate: { tasks: (c) => { const sc = changeScope(c.dir, c.tracks, c.lang); return [[sc.ok, sc.detail]]; } } },
  // Folded analyze: AC ID uniqueness (duplicate IDs = a real spec bug)
  { id: "ac-uniqueness", phase: 1, applies: hasReqs, run: (c) => {
    const dups = acDuplicates(c.reqs);
    return laterReqs(c, { status: dups.length ? "fail" : "pass", detail: dups.length ? c.m.acDup(dups.join(", ")) : c.m.acUnique });
  }, gate: {
    requirements: (c) => { const dups = acDuplicates(c.read("requirements.md")); return [[!dups.length, c.m.acDup(dups.join(", "))]]; },
    tasks: (c) => { const dups = acDuplicates(c.planCrit); return [[!dups.length, c.m.acDup(dups.join(", "))]]; },
  } },
  // Bugfix (systematic debugging): bug.md replaces design.md, and the root cause gates the fix. A bug-report slot left in a section is
  // not filled either (quoted [evidence] is). The requirements gate needs the Reproduction, the design gate (bug.md) both (an
  // edit since the requirements approval emptied it).
  { id: "reproduction", phase: 1, warnsOnly: true, applies: isBugfix,
    run: (c) => (reproFilled(c) ? { status: "pass", detail: c.m.reproOk } : { status: "warn", detail: c.m.reproMissing }),
    gate: { all: (c) => [[reproFilled(c), c.m.reproMissing]] } },
  { id: "root-cause", phase: 2, applies: isBugfix,
    run: (c) => (rootCauseFilled(c) ? { status: "pass", detail: c.m.rootCauseOk } : { status: "fail", detail: c.m.rootCauseMissing }),
    gate: { design: (c) => [[rootCauseFilled(c), c.m.rootCauseMissing]] } },
  // Template placeholders: the current phase's artifact and every earlier one must be real content — an untouched scaffold used to pass
  // with readyToAdvance=true. A later phase's template is informational (warn) only. An approval: its own artifact (all) and — tasks —
  // one real task beyond the scaffold's verbatim track tasks (realTasks: isPlaceholderTask, detectPhase's "tasks-ready" rule).
  { id: "placeholders", run: (c) => {
    const ph = c.ph, G = c.G;
    return { status: ph.blocking.length ? "fail" : ph.later.length ? "warn" : "pass", detail: ph.blocking.length ? G.placeholdersFail(placeholderSummary(ph.blocking, c.lang))
      : ph.later.length ? G.placeholdersLater(ph.later.map((r) => `${r.file} (${r.items.length || G.empty})`).join(", ")) : G.placeholdersNone };
  }, gate: {
    all: (c) => { const r = artifactReport(c.dir, c.gateFile, c.tracks); return [[r.state !== "placeholder", placeholderSummary([r], c.lang)]]; },
    realTasks: (c) => [[parseTasks(c.kind === "change" ? c.read(CHANGE_FILE) : c.tasksActive).some((t) => !isPlaceholderTask(t.text)), c.G.noRealTasks]],
  } },
  // Design + Mermaid + Constitution Check (a change has no design)
  { id: "design", phase: 2, applies: (c) => c.read("design.md") == null && c.kind !== "bugfix" && c.kind !== "change", run: (c) => ({ status: "fail", detail: c.m.designMissing }) },
  // a mermaid fence (``` or ~~~) outside comments, and not the scaffold's own diagram — while design.md is still a LATER
  // phase's template the template diagram is no news (the placeholders check says so), as for the weigh checks
  { id: "mermaid", phase: 2, applies: designed, run: (c) => {
    const diagram = mermaidState(c.read("design.md")), later = c.laterFiles.includes("design.md");
    return { status: diagram === "present" || (diagram === "template" && later) ? "pass" : "warn",
      detail: diagram === "missing" ? c.m.mermaidMissing : diagram === "template" && !later ? c.m.mermaidTemplate : c.m.mermaidOk };
  } },
  // the design gate's reader — sectionFilled over the active design (a heading of its own, comments never count,
  // "TBD" is no answer): a "Constitution Check" only named in an HTML comment (or a section saying TBD) passed here while the design
  // approval refused it.
  { id: "constitution-check", phase: 2, warnsOnly: true, applies: designed, run: (c) => {
    const s = constitutionState(c.designActive);
    return s === "filled" ? { status: "pass", detail: c.m.constitutionOk } : { status: "warn", detail: s === "missing" ? c.m.constitutionMissing : c.G.constitutionUnfilled };
  }, gate: { design: (c) => [[constitutionState(c.designActive) === "filled", c.G.constitutionUnfilled]] } },
  // design-tradeoffs / design-risks, design-reuse: warns. Not while design.md is still a LATER phase's template (nothing is being
  // designed yet — the placeholders check already says so). A design approved before a check existed (its approval lacks that check's
  // stamp — `weigh` 1.17, `reuse` 1.19) is never flagged by it: a pass with a note (A review 3). A brownfield feature's filled
  // integration-plan.md → Integration Points answers a missing / empty Reuse & Integration section. 1.28: for a plain feature of size
  // m / l (designReuseGated) the Reuse & Integration section is an approval check of the design — design-reuse FAILS there (the gate
  // refuses it: `design-weigh:reuse`), unless the design was approved before the rule (no `reuseGate` stamp: the warning it had).
  // 1.41: at m / l (the same `gate`) also design-silent-regressions — a WARN only (never in a gate), a design approved without the
  // `silent` stamp passes with a note.
  { id: "design-weigh", emits: ["design-tradeoffs", "design-risks", "design-reuse", "design-silent-regressions"], phase: 2, applies: (c) => designed(c) && !c.laterFiles.includes("design.md"),
    run: (c) => designWeighChecks(c.designActive, c.lang, { approval: c.approvals && c.approvals.design, integrationPlan: c.read("integration-plan.md"),
      gate: designReuseGated(c.kind, c.size) ? c.size : null }),
    gate: { reuse: (c) => {
      if (!designReuseGated(c.kind, c.size)) return [];
      const r = designWeighChecks(c.designActive, c.lang, { integrationPlan: c.read("integration-plan.md"), gate: c.size })[2]; // the approval being made: never legacy
      return [[r.status === "pass", r.detail, "design-reuse"]];
    } } },
  // 1.33 critical flows: the user's text names a limited resource or a money flow (stock, a coupon, a balance, a booking, an invite, a
  // quota, a payment) and neither the requirements nor the design say what two identical requests at once do — a unique
  // constraint, a conditional update checking the affected rows, a row lock, an idempotency key — nor a Critical flows section why
  // none is needed. A WARN, never an approval check; a plain feature only (not with +dist / +api — their sections ask it), not while
  // design.md is still a later phase's template; a design approved before 1.33 (no `critical` stamp) passes with a note.
  { id: "critical-flows", phase: 2, applies: (c) => designed(c) && !c.laterFiles.includes("design.md") && criticalNamed(c),
    run: (c) => criticalFlowCheck("design", c.critical, c.lang, { approval: c.approvals && c.approvals.design }) },
  // 1.62 the exposed surface: the user's text opens something to whoever reaches the server and says nothing about the one who should
  // not get it (another user, the tenth wrong password, a 4 GB file, an internal address). A WARN, never an approval check; the
  // same skips as critical-flows; a design approved before 1.62 (no `exposed` stamp) passes with a note.
  { id: "exposed-surface", phase: 2, applies: (c) => designed(c) && !c.laterFiles.includes("design.md") && !!c.exposed && c.exposed.open.length + c.exposed.answered.length > 0,
    run: (c) => exposedCheck(c.exposed, c.lang, c.approvals && c.approvals.design) },
  // Mandatory sections — `<track>-sections` per active marker track (a track pack's too). The size's rules (tiers,
  // overlaps) and the stricter filled rule: a section holding nothing but the template's guidance lines fails — a WARN on a design
  // approved already (never a phase failed retroactively; its next approval asks — the approval holds every NEW one to it).
  { id: "<track>-sections", family: /-sections$/, phase: 2, emits: ["saas-sections", "ai-sections", "sec-sections", "privacy-sections", "dist-sections",
    "api-sections", "ui-sections", "obs-sections", "data-sections", "port-sections"], applies: (c) => c.read("design.md") != null, run: (c) => {
    const allFilled = { saas: c.m.saasAllFilled, ai: c.m.aiAllFilled, ...c.fm.secPrivacy.allFilled };
    const size = c.size, approved = isRecord(c.approvals.design), S = c.fm.sizes;
    return c.sections.map(([tr, mark, rows]) => {
      const bad = rows.filter((s) => sectionVerdict(s, { size, approved }) === "fail");
      const soft = rows.filter((s) => sectionVerdict(s, { size, approved }) === "warn");
      const okText = Object.prototype.hasOwnProperty.call(allFilled, tr) ? allFilled[tr] : c.fm.trackPacks.allFilled(mark); // a track pack's
      const sizedText = size ? S.sectionsPassSized(rows.filter((s) => s.status === "filled" || s.status === "na").length, rows.filter((s) => s.status === "covered").length,
        rows.filter((s) => s.status === "missing").length) : null;
      return { id: tr + "-sections", status: bad.length ? "fail" : soft.length ? "warn" : "pass", detail: bad.length ? bad.map((s) => sectionLabel(c, s)).join("; ")
        : soft.length ? S.templateApproved(soft.map((s) => sectionLabel(c, s)).join("; ")) : sizedText || okText };
    });
  }, gate: {
    design: (c) => (c.read("design.md") == null ? [] : c.sections.map(([tr, , rows]) => {
      const bad = rows.filter((s) => sectionVerdict(s, { size: c.size }) !== "pass");
      return [!bad.length, bad.map((s) => sectionLabel(c, s)).join("; "), tr + "-sections"];
    })),
  } },
  // 1.35 the design-system registry (.specs/steering/design-system.md): a +ui feature's [UI] Design System Usage rows — Kind |
  // Component | Why — against the ONE inventory every feature builds from: a Reuse / Extend names a component it lists (or one of
  // a declared library), a New is not listed already, is not a listed one's near-copy and says why none fits. A WARN — and an
  // approval check of a plain feature of size m / l (designSystemGated, the Reuse & Integration rule): doctor fails there and
  // the design gate refuses. No registry yet: a warn naming how to create it, never a fail. A design approved before 1.35 (no
  // `designSystem` stamp) passes with a note; not while design.md is still a later phase's template. The registry moves on after
  // an approval — a finish adds rows, a team renames a component —, so a design cleanly approved under the check and unchanged
  // since (designSystemSettled) only WARNS: a phase signed off is never failed by another feature's finish. The gate stays
  // strict: an edited design is re-approved against the registry of the day.
  { id: "ui-design-system", phase: 2, applies: uiDesigned,
    run: (c) => designSystemCheck(c.designActive, c.lang, { registry: c.designSystem, approval: c.approvals && c.approvals.design, slug: c.slug,
      gate: designSystemGated(c.kind, c.size) && !designSystemSettled(c) ? c.size : null }),
    gate: { design: (c) => {
      if (!c.tracks.includes("ui") || !designSystemGated(c.kind, c.size)) return [];
      const r = designSystemCheck(c.designActive, c.lang, { registry: c.designSystem, gate: c.size, slug: c.slug }); // the approval being made: never legacy
      return [[r.status !== "fail", r.detail]];
    } } },
  // 1.37 a Reuse / Extend row naming a component the registry marks `_Deprecated: use X_` (quality.js designSystemDeprecatedCheck):
  // a WARN naming the replacement, silent when the row's notes name it. Only while the registry holds such a row, and never on a
  // finished feature (what it signed off and built is history; an archived one never reaches doctor). Never a fail, never in
  // GATES, no stamp — it is about the registry of today, not a rule an approval was held to: spec_upgrade lists it (warnings).
  { id: "ui-deprecated", phase: 2, applies: (c) => uiDesigned(c) && !isRecord(c.state.finished) && !!c.designSystem && c.designSystem.deprecated.size > 0,
    run: (c) => designSystemDeprecatedCheck(c.designActive, c.lang, { registry: c.designSystem }) },
  // 1.38 [UI] UI States' state matrix (quality.js uiStatesCheck) — the scaffold's own table, recognised by its a11y header cell: a
  // listed state with no row, or a view whose cell is neither what the user sees nor `n/a — why`, WARNS at size m / l and with no
  // size, is a note at s. Never a fail, never in GATES, no stamp (no design before 1.38 holds the anchored header), never on a
  // finished feature; spec_upgrade lists it, an advisory warn (no `warnings` attention).
  { id: "ui-states", phase: 2, applies: (c) => uiDesigned(c) && !isRecord(c.state.finished),
    run: (c) => uiStatesCheck(c.designActive, c.lang, { size: c.size }) },
  // 1.36 +port (engine/port.js): the fence the plan draws — the baseline and the differential check, each with a runnable _Verify:_ (a
  // FAIL at size m / l, where the tasks approval refuses it — designReuseGated —, unless the tasks are approved already; a warn at s / no
  // size); a task listed before the baseline, a _Depends:_ that never reaches it (warns). Not while tasks.md is a later phase's template.
  // The anchors read the whole requirements.md (trackAcIds picks the [PORT] lines), as complete_task and spec_finish do.
  { id: "port-verify", phase: 5, applies: (c) => portOn(c.kind, c.tracks) && c.exists("tasks.md") && !c.laterFiles.includes("tasks.md"),
    run: (c) => portPlanCheck(c.blocks, c.reqs, c.kind, c.size, isRecord(c.approvals.tasks), c.lang),
    gate: { tasks: (c) => portPlanProbe(c.blocks, c.reqs, c.kind, c.tracks, c.size, c.lang) } },
  // … once tasks are ticked: the differential check not run again since the improvements were ticked (port-recheck — spec_finish
  // blocks on it), a task ticked before the [PORT] task it waits for had passed (port-fence). Warns.
  { id: "port-runs", emits: ["port-recheck", "port-fence"], phase: 6, applies: (c) => portOn(c.kind, c.tracks) && c.blocks.some((b) => b.done),
    run: (c) => portRunChecks(c.blocks, c.reqs, c.vs.evidence, c.state.ticks, evidenceRule(c.projectDir), c.lang, c.slug) },
  // a saved track pack the project no longer has (its folder deleted, or the pack now invalid) — the track is inactive.
  { id: "track-pack-missing", applies: (c) => c.missingPacks.length > 0, run: (c) => {
    const reg = packRegistry(), st = stateData(c.dir).data, K = c.fm.trackPacks;
    return { status: "warn", detail: K.missing(c.missingPacks.map((n) => {
      // a pre-1.17 pack whose name is reserved now — why, and the way out (for 'dist': the built-in track is NOT on)
      if (legacyPackName(st, n)) return K.missingReserved(n, c.slug, VALID_TRACKS.includes(n), packReservedSince(n));
      // a pack whose marker is a built-in track's now ('webui' with [UI]) — why, and the two ways out
      const bt = legacyPackMarkerTrack(st, n);
      if (bt) return K.missingReservedMarker(n, st.packMarkers[n], bt, c.slug, packReservedSince(bt));
      const e = reg.entries.find((x) => x.name === n);
      return e ? K.missingInvalid(n, [...new Set(reg.problems.filter((x) => x.pack === n && x.severity === "error").map((x) => x.code))].join(", ") || "invalid") : K.missingAbsent(n);
    }).join("; ")) };
  } },
  // tdd / ai: the test plan / the eval plan present
  { id: "test-plan", phase: 3, applies: (c) => c.tracks.includes("tdd"), run: (c) => ({ status: existsRaw(path.join(c.dir, "test-plan.md")) ? "pass" : "warn", detail: "" }) },
  // 1.33: the test plan of a critical flow — a row for the same request twice / two at once and, when the spec is about users' own
  // data or permissions, one for another user's access. A WARN (never the test-plan gate); the same skips as critical-flows, not
  // while test-plan.md is still a later phase's template; a plan approved before 1.33 (no `critical` stamp) passes with a note.
  { id: "critical-flow-tests", phase: 3, applies: (c) => c.tracks.includes("tdd") && c.kind === "feature" && c.exists("test-plan.md") &&
    !c.laterFiles.includes("test-plan.md") && criticalNamed(c),
  run: (c) => criticalFlowCheck("test-plan", c.critical, c.lang, { approval: c.approvals && c.approvals["test-plan"], plan: c.read("test-plan.md"), projectDir: c.projectDir,
    feature: { dir: c.dir, slug: c.slug, tracks: c.tracks, createdAt: c.state.createdAt } }) },
  { id: "eval-plan", phase: 4, applies: (c) => c.tracks.includes("ai"), run: (c) => ({ status: existsRaw(path.join(c.dir, "eval-plan.md")) ? "pass" : "warn", detail: "" }) },
  // Traceability — every failing kind named with its IDs. Scoped like the placeholders check: a LATER phase's artifact that is still its
  // template (tasks.md / test-plan.md at the requirements or design gate) is not traced yet — its template rows (_Requirements:
  // US-1.AC-3…_, T-04 → US-1.AC-4) are no typos and no gap of the phase being judged: the gap kinds that read it are deferred (a warn).
  // Only the verdict's own kinds fail (testsNotMappedToTasks is listed, never failing — trace_check's verdict rule). An approval: the
  // test plan covers every AC and names none that doesn't exist; the tasks the same.
  { id: "traceability", phase: 5, applies: (c) => c.trace.ok, run: (c) => {
    const tr = c.trace, laterFiles = c.laterFiles;
    const deferKinds = new Set([
      ...(laterFiles.includes("tasks.md") ? TRACE_TASK_KINDS : []),
      ...(laterFiles.includes("test-plan.md") ? TRACE_PLAN_KINDS : []),
      // design-first — requirements.md is a LATER phase's template at the design gate: its template ACs are no gap yet (the checks
      // involving the requirements run once they are written).
      ...(laterFiles.includes("requirements.md") ? [...TRACE_TASK_KINDS, ...TRACE_PLAN_KINDS, "unidentifiedCriteria"].filter((k) => k !== "missingImplFiles") : []),
    ]);
    const kept = Object.fromEntries(Object.entries(tr).filter(([k]) => !deferKinds.has(k)));
    // the uncovered ACs the test plan names only in a note (Gaps / Out of Scope) — said beside the gap, never
    // coverage … and the modal criteria with no stable ID beside US-n.AC-m ones (untracedCriteria): a warn — nothing can trace them
    const untracedLines = laterFiles.includes("requirements.md") ? [] : traceWarningLines(tr, c.lang, ["untracedCriteria"]);
    // … and the ACs an inactive track section holds (inactiveAcs): named in the detail, never a warn by themselves
    const gapLines = [...traceGapLines(kept, c.lang), ...(deferKinds.has("uncoveredByTests") ? [] : traceWarningLines(tr, c.lang, ["justifiedTestGaps"])), ...untracedLines,
      ...traceWarningLines(tr, c.lang, ["inactiveAcs"])];
    const failing = traceGaps(kept).some((g) => TRACE_VERDICT_KINDS.has(g.kind));
    const deferred = traceGaps(tr).some((g) => deferKinds.has(g.kind) && TRACE_VERDICT_KINDS.has(g.kind));
    const deferredFiles = laterFiles.filter((x) => x === "tasks.md" || x === "test-plan.md" || x === "requirements.md").join(", "); // + requirements.md (design-first)
    if (failing) return { status: "fail", detail: gapLines.join("; ") };
    if (deferred) return { status: "warn", detail: [c.G.traceDeferred(deferredFiles), ...gapLines].join("; ") };
    return { status: untracedLines.length ? "warn" : "pass", detail: [c.fm.traceGapText.allCovered(tr.totalAcs), ...gapLines].join("; ") };
  }, gate: {
    "test-plan": (c) => { const tr = c.gateTrace; return [[!(tr.uncoveredByTests || []).length && !(tr.phantomAcsInTests || []).length, traceGapDetail(c, tr, ["uncoveredByTests", "phantomAcsInTests"])]]; },
    tasks: (c) => { const tr = c.gateTrace; return [[TASK_GAP_KINDS.every((k) => !(tr[k] || []).length), traceGapDetail(c, tr, TASK_GAP_KINDS)]]; },
  } },
  // Secondary IDs (EC / NFR / SC): a warn, never a fail — only when requirements.md defines or the chain cites one.
  { id: "secondary-trace", applies: (c) => c.trace.ok && (c.secondaryLines.length > 0 || c.secondaryDefined > 0),
    run: (c) => (c.secondaryLines.length ? { status: "warn", detail: c.secondaryLines.join("; ") } : { status: "pass", detail: c.fm.deepTrace.secondaryOk(c.secondaryDefined) }) },
  // `_Supersedes:_` references that resolve to nothing (a typo, a removed feature): trace_check's warnings, surfaced here too — until
  // fixed, the living catalog shows the AC they meant to replace as current. Never a fail.
  { id: "supersedes", applies: (c) => c.trace.ok && c.supersedesLines.length > 0, run: (c) => ({ status: "warn", detail: c.supersedesLines.join("; ") }) },
  // T-IDs made green by DONE tasks must be named by some test file (planned ones only — a phantom T-ID is a trace gap already); open
  // tasks' tests may legitimately not exist yet. Approving Phase 4 (+tdd): EVERY planned T-ID named by a test file (SKILL Phase 4: the
  // T-ID in each failing test's name) — trace_check's own code scan, so a row scoped to a test path counts only there; once tasks are
  // ticked (executing / complete) the code exists: the refusal is worded as next_action's sign-off, never "write each failing test".
  { id: "tests-in-code", applies: (c) => c.trace.ok && !!c.trace.code && c.greenClaims.claimed.length > 0, run: (c) => {
    const { claimed, missing } = c.greenClaims, D = c.fm.deepTrace;
    const tail = c.trace.code.truncated ? " (" + D.truncated + ")" : "";
    return { status: missing.length ? "warn" : "pass", detail: (missing.length ? D.testsInCodeMissing(missing.join(", ")) : D.testsInCodeOk(claimed.length)) + tail };
  }, gate: {
    tests: (c) => {
      const planned = extractTestIds(planIdText(c.read("test-plan.md") || "")).size;
      const tr = planned ? traceCheck(c.projectDir, c.slug, { code: true }) : null;
      const missing = tr && tr.ok && tr.code ? tr.code.plannedNotInCode : [];
      const started = missing.length && ["executing", "complete"].includes(detectPhase(c.dir, c.tracks));
      return [[planned > 0 && !missing.length, planned ? (started ? c.G.testsNotInCodeSignOff : c.G.testsNotInCode)(missing.join(", ")) : c.G.noPlannedTests]];
    },
  } },
  // Approving Phase 4 (+ai): the harness runs this feature's eval sets — evals/golden.json a set of its own, not the scaffold's sample.
  { id: "eval-sets", gate: { tests: (c) => { const e = evalSetsState(c.dir); return [[e.ok, e.sample ? c.G.evalSetsSample : c.G.evalSetsMissing]]; } } },
  // Verification evidence: ticked tasks without a passing run (a _Verify:_ command that was never run, only noted, or whose latest run
  // failed).
  { id: "verification", phase: 6, applies: (c) => c.vs.withVerify || Object.keys(c.vs.evidence).length,
    run: (c) => (c.vs.unverified.length ? { status: "warn", detail: c.m.unverified(unverifiedLabel(c.vs, c.lang)) } : { status: "pass", detail: c.m.verifiedOk }) },
  // a record a renumbering left under a number that is no longer its task's (stamped with the text of a task that now has
  // another number): neither task reads it any more (ownRecord), so the moved task needs a new run. A warn.
  { id: "evidence-moved", phase: 6, applies: (c) => c.movedEvidence.length > 0, run: (c) => {
    const moved = c.movedEvidence;
    const item = (x) => "#" + x.from + " → #" + x.to + " «" + cleanTaskText(withoutTaskMarkers(x.text)).replace(/\s+/g, " ").trim().slice(0, 60) + "»";
    return { status: "warn", detail: c.fm.evidenceGate.evidenceMoved(moved.slice(0, 8).map(item).join(", ") + (moved.length > 8 ? " " + c.G.more(moved.length - 8) : ""), c.slug) };
  } },
  // B5 (warns): red-green — T-IDs made green with no recorded red run of an _Expect: fail_ task; suite-evidence — the project checks
  // (meta.checks) without a passing run since the last task activity, once every task is done (finish blocks on it).
  { id: "evidence-runs", emits: ["red-green", "suite-evidence"], run: (c) => b5DoctorChecks(c.projectDir, c.slug, c.dir, c.tracks, c.lang) },
  // Duplicated task numbers: complete / brief resolve to the first OPEN one — an active task's before a turned-off track's (1.44) —,
  // but humans read them as one task.
  { id: "duplicate-tasks", phase: 5, applies: (c) => duplicateTaskNumbers(c.blocksAll).length > 0,
    run: (c) => ({ status: "warn", detail: c.fm.evidenceGate.duplicateTasks(duplicateTaskNumbers(c.blocksAll).map((n) => "#" + n).join(", ")) }) },
  // checkbox lines the task scanner doesn't read (`1. [ ] text`, an unnumbered `- [ ] text` outside a task): never
  // ticked, briefed or verified — a tasks.md written that way read as zero tasks, silently. A warn naming the lines.
  { id: "unread-tasks", applies: (c) => !!unreadTasksDetail(c.read("tasks.md") || ""), run: (c) => ({ status: "warn", detail: c.fm.markerSyntax.unreadTasks(unreadTasksDetail(c.read("tasks.md") || "")) }) },
  // `_Depends:_` that name no (active) task, a task depending on itself, a cycle: a fail (the tasks approval refuses on it) —
  // only when some task declares _Depends:_. Active tasks only (a removed track's tasks are inactive).
  { id: "task-deps", phase: 5, run: (c) => taskDepsCheck(c.blocks, c.lang), gate: {
    tasks: (c) => { const deps = taskDepsCheck(c.kind === "change" ? taskBlocks(c.read(CHANGE_FILE) || "") : c.blocks, c.lang); return deps ? [[deps.status !== "fail", deps.detail]] : []; },
  } },
  // A _Verify:_ that pipes into another command (`npm test | tee log`) reports the pipeline's LAST exit code: a failing check exits 0
  // and its run reads as verified. A warn.
  { id: "verify-pipes", phase: 5, applies: (c) => flagged(c, verifyPipes).length > 0,
    run: (c) => ({ status: "warn", detail: c.fm.verifyPipe.doctor(flagged(c, verifyPipes).map((p) => "#" + p.number + " " + p.values.map((x) => "`" + x + "`").join(", ")).join("; ")) }) },
  // a _Verify:_ (or a stored project check) holding a control character (an ESC / OSC sequence, a lone CR…): a
  // terminal shows another command than the one that runs — a cloned tasks.md could print `$ npm test` while done --run ran something
  // else. done --run / finish --run refuse it; a FAIL here, the command named with its control characters escaped.
  { id: "verify-control", phase: 5, applies: (c) => flagged(c, verifyControls).length > 0 || (projectChecks(c.projectDir).unsafe || []).length > 0,
    run: (c) => ({ status: "fail", detail: c.fm.verifyControl.doctor(flagged(c, verifyControls).map((p) => "#" + p.number + " " + p.values.map((x) => "`" + controlVisible(x) + "`").join(", "))
      .concat((projectChecks(c.projectDir).unsafe || []).map((n) => "meta.checks." + n)).join("; ")) }) },
  // marker-shaped text that yields no marker (`**Verify:** npm test`, `Verify: npm test`): the tools read nothing
  // there — no check runs, no file is traced. A warn.
  { id: "malformed-markers", phase: 5, applies: (c) => malformedMarkers(c.blocks).length > 0,
    run: (c) => ({ status: "warn", detail: c.fm.markerSyntax.doctor(malformedMarkers(c.blocks).map((o) => "#" + o.number + " (" + o.labels.map((l) => l + ":").join(", ") + ")").join("; ")) }) },
  // a _Verify:_ value that looks garbled (a delimiter read into it, a code span inside it, a quote with no partner): `done
  // --run` runs it exactly as written. A warn.
  { id: "verify-suspicious", phase: 5, applies: (c) => suspiciousVerify(c.blocks).length > 0,
    run: (c) => ({ status: "warn", detail: c.fm.markerSyntax.suspiciousVerify(suspiciousVerify(c.blocks).map((o) => "#" + o.number + " " + quoted(o.values)).join("; ")) }) },
  // an _Expect:_ value other than fail (failure, red, PT falha): the task stays must-pass, silently. A warn.
  { id: "expect-value", phase: 5, applies: (c) => flagged(c, unknownExpectValues).length > 0, run: (c) => {
    const odd = flagged(c, unknownExpectValues);
    return { status: "warn", detail: c.fm.markerSyntax.expectValue(odd.slice(0, 8).map((o) => "#" + o.number + " " + quoted(o.values)).join("; ") + (odd.length > 8 ? " " + c.G.more(odd.length - 8) : "")) };
  } },
  // a test planned outside test code (load-test.md, evals/*.json) whose artifact is still the scaffold, once that
  // test is due (a done task makes it green, or every task is done). A warn; spec_finish repeats it.
  { id: "outside-code-artifacts", phase: 6, applies: (c) => c.outsideTemplates.length > 0,
    run: (c) => ({ status: "warn", detail: c.fm.outsideCode.doctor(c.outsideTemplates.map((o) => o.id + " → " + o.file).join(", ")) }) },
  // cross-feature file overlap (featureOverlaps): this feature's open tasks plan files another active feature's open tasks
  // plan too, or files a finished feature recorded in its drift baseline — a warn, only when there is one.
  { id: "cross-feature-overlap", applies: (c) => c.overlapPairs.length > 0, run: (c) => ({ status: "warn", detail: overlapDoctorDetail(c.overlapPairs, c.slug, c.lang) }) },
  // cross-feature acceptance criteria: this feature's criteria that read like another active feature's (near-duplicate) or
  // may contradict them (same trigger, SHALL vs SHALL NOT or different numbers) — a warn, only when there is a pair. A plain feature's.
  // Computed last and kept here: a caller that reads only the failing checks and the verdict (opts.lean — next_action's and
  // spec_finish's own doctor) skips it once another check already warns or fails — the verdict can't change.
  { id: "cross-feature-acs", phase: 1, last: true, applies: (c) => c.kind === "feature" && !(c.lean && c.checks.some((x) => x.status !== "pass")), run: (c) => {
    const xac = crossFeatureAcs(c.projectDir, { only: c.slug }).pairs;
    return xac.length ? { status: "warn", detail: crossAcDoctorDetail(xac, c.slug, c.lang) } : null;
  } },
  // Brownfield: an integration plan that is still the template (only when the feature has one).
  { id: "integration-plan", applies: (c) => existsRaw(path.join(c.dir, "integration-plan.md")), run: (c) => (artifactState({ file: path.join(c.dir, "integration-plan.md") }) === "filled"
    ? { status: "pass", detail: c.fm.brownfield.integrationPlanOk } : { status: "warn", detail: c.fm.brownfield.integrationPlanPlaceholder }) },
  // Artifacts edited after THEIR approval (next_action / finish / roadmap's view): re-review, then re-approve — spec_impact lists what
  // the edit touches when the approval has a snapshot (one `impact --phase` command per phase with one: next_action's hint).
  { id: "changed-since-approval", applies: (c) => c.changedArts.length > 0, run: (c) => {
    const changed = c.changedArts.join(", "), impactPhases = snapshotPhases(c.dir, c.state, c.changedArts);
    return { status: "warn", detail: impactPhases.length ? c.fm.impact.doctorChanged(changed, c.slug, impactPhases) : c.fm.impact.doctorChangedPlain(changed, c.slug) };
  } },
  // a steering file that governed the requirements / design approval changed (or was removed) since: re-review, then
  // re-approve (which records the current steering). A warn; approvals made before 1.16 (no steering fingerprints) never.
  { id: "steering-changed-since-approval", phase: 2, applies: (c) => c.steeringChanged.length > 0,
    run: (c) => ({ status: "warn", detail: c.fm.quality.steeringDoctor(steeringChangeText(c.steeringChanged, c.lang), c.slug) }) },
  // The approval gates (approvalGatesView): the pending ones (with the roles they wait for), what the first one's approval would
  // refuse on, the forced approvals (with the checks each failed), why Phase 4 is asked for again, the role notes. Warn, so quality
  // fails still dominate the verdict.
  { id: "approval-gates", run: (c) => {
    const g = c.gates, approvals = c.approvals;
    return { status: g.shown.length || g.forced.length || g.rv.notes.length ? "warn" : "pass",
      detail: [g.shown.length ? c.m.gatesPending(g.shown.map(g.rv.label).join(", ")) : null,
        g.next && g.next.failing.length ? c.G.gateWouldRefuse(g.next.phase, g.next.failing.map((x) => x.id).join(", ")) : null,
        g.forced.length ? c.G.forcedGates(g.forced.map((p) => p + (Array.isArray(approvals[p].failing) && approvals[p].failing.length ? ` (${approvals[p].failing.join(", ")})` : "")).join(", ")) : null,
        g.testsStale, ...g.rv.notes].filter(Boolean).join("; ") || c.m.gatesOk };
  } },
  // warns: decisions.md — phantom _Affects:_ references, a decision recorded after the approval of what it affects.
  { id: "decisions", emits: ["decision-affects", "decision-affects-approved"], run: (c) => decisionDoctorChecks(c.projectDir, c.slug, c.dir, c.state, c.kind, c.lang, c.trace) },
  // a forced approval whose waiver expired
  { id: "waiver-expired", run: (c) => waiverExpiredCheck(c.approvals, c.tracks, c.slug, c.lang) },
  // conflicts the merge driver left unresolved (a fail)
  { id: "merge-conflicts", run: (c) => mergeConflictsCheck(c.projectDir, c.slug, c.state, c.lang) },
];
const CHECK_BY_ID = new Map(DOCTOR_CHECKS.map((e) => [e.id, e]));
// The phase each check belongs to (PHASE_INDEX scale) — next_action only puts the current phase's failures (and earlier ones) first. A
// check without one (placeholders: it only fails for the current phase or an earlier one) counts as current; a track pack's
// `<name>-sections` is a design check, as the built-in tracks' are (checkPhaseIndex).
const CHECK_PHASE = {};
for (const e of DOCTOR_CHECKS) if (e.phase) for (const id of e.emits || [e.id]) CHECK_PHASE[id] = e.phase;
// Approve-gate checks the doctor only WARNS about (warnsOnly — success-criteria, priorities, reproduction, constitution-check): a forced
// approval failing only these is no `fix` for next_action, so none for the status line either.
const STATUS_DOCTOR_WARNS = new Set(DOCTOR_CHECKS.filter((e) => e.warnsOnly).map((e) => e.id));

// spec_doctor's checks over its context, in the registry's order → [{ id, status, detail }]
function runDoctorChecks(c) {
  const checks = (c.checks = []);
  const last = [];
  const results = (e, v) => (v == null ? [] : Array.isArray(v) ? v : [{ id: e.id, ...v }]).map((x) => ({ id: x.id, status: x.status, detail: x.detail }));
  for (const e of DOCTOR_CHECKS) {
    if (!e.run) continue; // an approval-only check
    if (e.last) { last.push([e, checks.length]); continue; }
    if (!e.applies || e.applies(c)) checks.push(...results(e, e.run(c)));
  }
  let shift = 0;
  for (const [e, at] of last) {
    if (e.applies && !e.applies(c)) continue;
    const out = results(e, e.run(c));
    checks.splice(at + shift, 0, ...out);
    shift += out.length;
  }
  return checks;
}
// 1.43 the garden (engine/garden.js): the project-scoped entries (`project: true`) run ONCE, in the registry's order, over a project
// context — no feature at all (a project without one still reports its steering), the project's language — never once per feature.
// → [{ id, status, detail }] (an entry with nothing to report gives nothing). specDoctor is unchanged: it runs them per feature too.
function projectChecksReport(projectDir, lang) {
  const fm = i18n.msg(lang);
  const c = { projectDir, root: specsRoot(projectDir), lang, fm, m: fm.doctor, lean: false, checks: [] };
  const out = [];
  for (const e of DOCTOR_CHECKS) {
    if (!e.project || !e.run || (e.applies && !e.applies(c))) continue;
    const v = e.run(c);
    for (const x of v == null ? [] : Array.isArray(v) ? v : [{ id: e.id, ...v }]) out.push({ id: x.id, status: x.status, detail: x.detail });
  }
  return out;
}

// What approving each phase requires (approvalChecks): the artifact it signs off — missing or unreadable, there is nothing to approve
// (an error even with force) — and the registry's probes it runs, in order: "id" (that entry's probe named after the phase, else its
// `all`) or "id:probe". A phase not listed requires nothing; the execution sign-off runs spec_finish's blockers instead.
const GATES = {
  classification: { artifact: (c) => ({ file: "classification.md", missing: !c.exists("classification.md") }), probes: () => ["placeholders"] },
  requirements: { artifact: (c) => ({ file: "requirements.md", missing: !c.exists("requirements.md") }),
    probes: (c) => ["ears", "placeholders", "clarifications", "success-criteria", "priorities", "ac-uniqueness", ...(c.kind === "bugfix" ? ["reproduction"] : [])] },
  // A bugfix has no design of its own: its Root Cause stands in for it — and the gate signs off bug.md, so it checks what doctor checks
  // there too: its Reproduction and its placeholders (bugPlaceholders: the report's own slots, `> **TODO**`; quoted
  // evidence such as [object Object] stays content). design.md, while it holds active track sections, keeps its sections' rule.
  design: { artifact: (c) => (c.kind === "bugfix" ? { file: "bug.md", missing: !c.exists("bug.md") } : { file: "design.md", missing: c.read("design.md") == null }),
    probes: (c) => (c.kind === "bugfix" ? ["root-cause", "reproduction", "placeholders"] : ["placeholders", "constitution-check", "design-weigh:reuse"]).concat("<track>-sections", "ui-design-system", "clarifications") },
  "test-plan": { artifact: (c) => ({ file: "test-plan.md", missing: !phaseActive("test-plan", c.tracks) || !c.exists("test-plan.md") }), probes: () => ["placeholders", "traceability"] },
  "eval-plan": { artifact: (c) => ({ file: "eval-plan.md", missing: !phaseActive("eval-plan", c.tracks) || !c.exists("eval-plan.md") }), probes: () => ["placeholders"] },
  // the plan of a change: ONE file holds its criteria and its tasks, one gate checks both
  tasks: { artifact: (c) => (c.kind === "change" ? { file: CHANGE_FILE, missing: !c.exists(CHANGE_FILE) } : { file: "tasks.md", missing: !c.exists("tasks.md") }),
    probes: (c) => (c.kind === "change" ? ["ears", "placeholders", "clarifications", "ac-uniqueness", "placeholders:realTasks", "change-scope", "traceability", "task-deps"]
      : ["placeholders", "placeholders:realTasks", "traceability", "port-verify", "task-deps"]) },
  // Phase 4 has no artifact of its own: it signs off the failing tests (+tdd) / the eval harness (+ai) that implement an active plan —
  // nothing to approve without one (a core-only feature has no Phase 4).
  tests: { artifact: (c) => ({ file: c.tracks.includes("ai") && !c.tracks.includes("tdd") ? "eval-plan.md" : "test-plan.md", missing: !phaseActive("tests", c.tracks) || (!c.testsTdd && !c.testsAi) }),
    probes: (c) => [...(c.testsTdd ? ["tests-in-code"] : []), ...(c.testsAi ? ["eval-sets"] : [])] },
  // The sign-off after a READY finish (commands/spec-finish.md): spec_finish's blockers are its failing checks — open or unverified
  // tasks, pending gates, edits after approval, placeholders, a bugfix's missing root cause.
  execution: { blockers: (c) => { const fin = finishFeature(c.projectDir, c.slug, { gateOnly: true }); return fin.ok ? fin.checks : []; } },
};

// What approving `phase` requires (the same checks doctor runs, scoped to that phase — GATES). → { artifact, file, checks } where
// `checks` lists only the FAILING ones as { id, detail } (execution: + `facts`, 1.48 — {<blocker id>: what a forced approval waives});
// artifact=false = nothing to approve (the file is missing, or its track is off; `unreadable`: it exists but can't be read) — an
// error even with force.
function approvalChecks(projectDir, slug, dir, phase, tracks, kind, lang) {
  const c = checkContext({ projectDir, name: slug, slug, dir, tracks, kind, lang });
  const checks = [];
  if (!own(GATES, phase)) return { artifact: true, checks };
  const gate = GATES[phase];
  const need = (id, ok, detail) => { if (!ok && !checks.some((x) => x.id === id)) checks.push({ id, detail }); };
  if (gate.blockers) {
    const facts = {};
    for (const x of gate.blockers(c)) { need(x.id, false, x.detail); if (x.facts) facts[x.id] = x.facts; }
    return { artifact: true, checks, facts };
  }
  const art = gate.artifact(c);
  if (art.missing) return { artifact: false, file: art.file, checks, ...(entryAt(path.join(dir, art.file)) ? { unreadable: true } : {}) };
  c.gateFile = art.file;
  for (const ref of gate.probes(c)) {
    const [id, name] = ref.split(":");
    if (checks.some((x) => x.id === id)) continue; // that id already refuses — its first failing condition counts
    const e = CHECK_BY_ID.get(id);
    for (const [ok, detail, cid] of (e.gate[name || phase] || e.gate.all)(c)) need(cid || id, ok, detail);
  }
  return { artifact: true, checks };
}

// ---------------------------------------------------------------------------
// spec_doctor — one health-check that decides "ready to advance?"
// ---------------------------------------------------------------------------

// opts.scan: a scanTestCode() result to reuse for the tests-in-code check (spec_finish walks the project once). opts.lean: the
// caller reads only the failing checks and the verdict — the warn-only cross-feature-acs check is skipped once the verdict is
// already warn / fail.
function specDoctor(projectDir, name, opts = {}) {
  return doctorRun(projectDir, name, opts).res;
}
// specDoctor's run → { res, ctx }: its result, and the context its checks judged (null for a spike or a feature that isn't there) —
// nextAction reads it instead of computing the same things again.
function doctorRun(projectDir, name, opts = {}) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { res: { ok: false, error: f.error, code: f.code }, ctx: null };
  if (isSpikeDir(f.dir)) return { res: spikeDoctor(projectDir, f), ctx: null }; // 1.14 C2
  const c = doctorContext(projectDir, name, f, opts);
  const checks = runDoctorChecks(c);
  const g = c.gates;
  const fails = checks.filter((x) => x.status === "fail");
  const warns = checks.filter((x) => x.status === "warn");
  const res = {
    ok: true,
    feature: c.slug,
    tracks: trackLabel(c.tracks),
    phase: c.phase,
    approvals: c.approvals,
    pendingGates: g.pending,
    forcedGates: g.forced,
    nextGate: g.next,
    gatesOk: g.pending.length === 0,
    checks,
    summary: { pass: checks.filter((x) => x.status === "pass").length, warn: warns.length, fail: fails.length },
    readyToAdvance: fails.length === 0,
    verdict: fails.length ? "fail" : warns.length ? "warn" : "pass",
  };
  if (c.size) res.size = c.size; // 1.31: the deep review picks its reviewers by size (references/critic-review.md); absent = no size
  const panel = reviewPanel(c);
  if (panel) res.reviewPanel = panel; // 1.36 (stable): {models} — the reviews that run once per model; absent = one model each
  // only when the project has approval roles: {phase: {required, signed, missing, stale}} per pending phase that needs
  // roles, and {phase: [roles]} per approved phase lacking a role now required.
  if (g.rv.any) Object.assign(res, { pendingRoles: g.rv.pending, unsignedRoles: g.rv.unsigned });
  if (c.flow === "design-first") res.flow = "design-first"; // C3 (only then: the default flow's result is unchanged)
  if (c.steeringChanged.length) res.steeringChanged = c.steeringChanged; // 1.16 Q1 (stable): [{phase, approvedAt, files: [{file, change}]}]
  return { res, ctx: c };
}
// 1.36 the review panel (roadmap.json meta.reviewModels — guards.js reviewModelsSetting): {models} when the project names 2–3 models,
// for every feature but an xs one (a change: right-sized rigor — critic-review.md's xs row reviews nothing by default). The engine
// dispatches nothing: the controller runs the branch / final review, the gate critics and converge once per model
// (references/subagent-execution.md → Review on more than one model). A spike never gets here (spikeDoctor).
function reviewPanel(c) {
  const { models } = reviewModelsSetting(c.projectDir);
  return models.length && c.size !== "xs" ? { models } : null;
}

// ---------------------------------------------------------------------------
// Claude Code integration: the status line (`dev-spec statusline`) and the plan-mode bridge (hooks/plan-hook.js).
// The user's DEV_SPEC_* defaults (userDefaults) live beside guardLevel / stopCheckEnabled, which read them.
// ---------------------------------------------------------------------------

const STATUS_MAX_FEATURES = 200; // feature folders a status line reads, at most (sorted by name)
const STATUS_MAX_UP = 40; // folders walked up from a status line's cwd looking for a dev-spec .specs/
const STATUS_TEST_FILES = 20; // test files the status line reads for Phase 4's gate, at most (statusTestsGate)
// (STATUS_DOCTOR_WARNS, the approve-gate checks the doctor only warns about, is derived from the check registry's `warnsOnly`.)
// A folder whose .specs/ dev-spec owns: roadmap.json, steering/, a generated ROADMAP.md (a v1.8-era project) or a feature folder (no
// "." prefix) with its .state.json or classification.md — THE rule, mcp/lib/probe.js isDevSpecProject (the hooks, the status
// line's probe and the CLI's completion read the same one), here through the engine's reads (files.js PROBE_IO: a dry run's folders
// seen as made — the resolver's walk, files.js nearestProject, reads the same).
const PROBE = require("../probe.js");
function isDevSpecDir(dir) {
  return PROBE.isDevSpecProject(dir, PROBE_IO);
}
// The project a status line is about: the nearest folder at or above one of the candidate folders (in order) that holds a
// dev-spec .specs/ — a few stats per level, never a walk down. Unusable candidates (empty, an unexpanded `${VAR}`, a network
// path — isNetworkPath, skipped before any fs call) are skipped. A folder found in a git worktree is the same
// folder in the checkout of another candidate of the same repository (Claude Code's workspace.project_dir — where the MCP server
// writes), else in the main checkout, when that one is dev-spec's (worktreeProject — the hooks' rule).
// → the project folder | null
function statusLineProject(candidates) {
  const seen = new Set();
  const list = Array.isArray(candidates) ? candidates : [];
  for (const c of list) {
    if (typeof c !== "string" || !c.trim() || /^\$\{[^}]*\}$/.test(c.trim()) || c.length > 4096 || isNetworkPath(c)) continue;
    let dir = path.resolve(expandHome(c.trim())); // a leading ~ is the home folder
    for (let i = 0; i < STATUS_MAX_UP; i++) {
      const key = FOLD_CASE ? dir.toLowerCase() : dir;
      if (seen.has(key)) break;
      seen.add(key);
      if (isDevSpecDir(dir)) return worktreeProject(dir, list);
      const up = path.dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  return null;
}
// The latest activity of a feature for the status line (ms): what the engine recorded (ticks, evidence, approvals, creation,
// finish) and the dates of .state.json / tasks.md — a status line shows what is being worked on, so a file date counts here.
function statusActivity(dir, st) {
  let best = stopActivity(st) || 0;
  const see = (v) => { const t = typeof v === "string" ? Date.parse(v) : NaN; if (Number.isFinite(t) && t > best) best = t; };
  see(st.createdAt);
  if (isObj(st.approvals)) Object.values(st.approvals).forEach((a) => isObj(a) && see(a.at));
  if (isObj(st.finished)) see(st.finished.at);
  for (const f of [statePath(dir), path.join(dir, "tasks.md")]) {
    const st = specsStat(f); // through the read gate (1.41.1)
    if (st && st.mtimeMs > best) best = st.mtimeMs;
  }
  return best;
}
// Phase 4's gate for the status line, kept cheap (approvalChecks' `tests` case runs trace_check's code scan — a walk of the
// whole project): +ai's eval-sets check is the gate's own (one read of evals/golden.json); +tdd's tests-in-code is answered only
// when it can be proven without the walk — no planned T-ID (the gate refuses: noPlannedTests), or every planned T-ID found in a
// test FILE its own plan row names (read directly: at most STATUS_TEST_FILES files, inside the project, never through a hidden or
// ignored folder the scan skips, never a link) or checked outside test code. Anything else is unknown. → "pass" | "fail" | "unknown"
// reads (an array, optional): each test file it looks at is pushed there — read or missing (the status line's render cache signs them:
// a test written or changed outside .specs/ shows at the next render, 1.30.1).
function statusTestsGate(pdir, dir, tracks, reads) {
  const tdd = tracks.includes("tdd") && existsRaw(path.join(dir, "test-plan.md"));
  const ai = tracks.includes("ai") && existsRaw(path.join(dir, "eval-plan.md"));
  if (ai && !evalSetsState(dir).ok) return "fail";
  if (!tdd) return "pass";
  const planText = planIdText(readIfExists(path.join(dir, "test-plan.md")) || "");
  const planned = [...new Set([...extractTestIds(planText)].map((id) => tKey(id.slice(2))))];
  if (!planned.length) return "fail";
  const { scopes, outside } = planFileScopes(planText);
  const root = path.resolve(pdir);
  const read = new Map(); // project-relative file → the T-ID keys it names (null: not a file the scan would read)
  let rootReal = null; // (1.41.1) the project's real path, read once: a plan's file is read by ITS real path (projectFileReal)
  const keysOf = (p) => {
    const rel = toPosix(p).replace(/^\.\/+/, "");
    if (read.has(rel)) return read.get(rel);
    let keys = null;
    const abs = path.resolve(root, rel);
    const segs = toPosix(path.relative(root, abs)).split("/");
    if (read.size < STATUS_TEST_FILES && withinRoot(root, abs) && !segs.slice(0, -1).some((s) => s.startsWith(".") || SCAN_IGNORE.has(s)) &&
      !SCAN_IGNORE.has(segs[segs.length - 1]) && isTestCodePath(segs.join("/")) &&
      projectFileReal(root, rootReal || (rootReal = realRootOf(root)), segs.join("/"))) { // never through a junction out of the project
      if (Array.isArray(reads)) reads.push(abs);
      try {
        if (fs.lstatSync(abs).isFile()) {
          const head = readFileHead(abs, SCAN_READ_BYTES); // the first SCAN_READ_BYTES characters, one bounded read
          if (head != null) {
            keys = new Set();
            for (const m of head.matchAll(RE_CODE_TID)) keys.add(tKey(m[1] || m[2] || m[3]));
          }
        }
      } catch { keys = null; }
    }
    read.set(rel, keys);
    return keys;
  };
  for (const k of planned) {
    if (outside.has(k)) continue;
    const files = (scopes.get(k) || []).filter((p) => !p.endsWith("/") && path.posix.extname(p));
    if (!files.some((p) => { const ks = keysOf(p); return !!ks && ks.has(k); })) return "unknown";
  }
  return "pass";
}
// The step the status line names — spec_next_action's order, kept cheap (a status line runs after every assistant message; it
// never runs the doctor, trace_check's code scan or the drift hash):
//   spike: fill spike.md (its question) → the next investigation task → blocked (none can start) → decide (the decision, then its
//     _Outcome:_ line) → promote (go) · archive (no-go) · pivot — next_action's own spike steps;
//   re-review (an artifact changed since its approval, as far as the first pending phase) → the first unapproved phase: fill its
//     artifact / fix (its approve gate's checks) / approve — Phase 4 (tests) through statusTestsGate: approve · fix · tests (not
//     known cheaply: write the tests, then approve them);
//   every phase approved: a FORCED approval whose gate still fails (approvalChecks re-run for the forced phases — next_action's
//     doctor step for a forced approval), or a bugfix whose bug.md → Root Cause is still empty (the doctor's root-cause failure; the
//     bugfix gate refuses every task after the one that writes it) → fix;
//   tasks: none → tasks · the next startable one (+port: never one its fence holds) → implement · none startable → blocked (+port: the
//     [PORT] task holding the rest ticked but not verified → verify it);
//   every task done: a tick not verified → verify · +port's differential check not passed again since a task after it → verify it ·
//     no finish baseline → finish · a baseline older than a change (staleFinish,
//     state only — the _Implements:_ walk skipped) → finish (again) · a project check without a passing run since the last task
//     activity (suiteStatus without the code hash) → verify · the execution sign-off missing or older than a change → sign-off ·
//     else finished — the drift of the recorded files is NOT checked (next_action's `drift`), so the line never says "clean".
// → { step, … } with stable step codes: re-review · fill · fix · approve · tests · tasks · implement · blocked · verify · decide ·
// promote · archive · pivot · finish · sign-off · finished. The parity with spec_next_action's `step` (mcp/tests/11-claude-code.js
// "1.16 C review (parity)"):
// blocked → fix; tests → fix | approve; sign-off / finished → finished; every other code is next_action's own — and any end state
// (finish · verify of the checks · sign-off · finished) may be next_action's `drift`.
function statusNext(pdir, f, kind, lng, unverified, reads) { // reads: statusLine's opts.reads
  const st = f.st;
  if (st.invalid) return { step: "fix", file: ".state.json" }; // next_action's step — repair the state file first
  if (roadmapError(pdir)) return { step: "fix", file: "roadmap.json" }; // …and roadmap.json (its roles / checks)
  const approvals = approvalsInForce(f.dir, f.tracks, isObj(st.approvals) ? st.approvals : {}); // a stale tests sign-off is pending
  const open = f.blocks.filter((b) => !b.done);
  if (kind === "spike") {
    const si = spikeInfo(f.dir);
    if (!si.questionFilled) return { step: "fill", file: SPIKE_FILE };
    const nx = taskSchedule(f.blocks).next;
    if (nx) return { step: "implement", task: nx.number };
    if (open.length) return { step: "blocked" };
    if (!si.decisionFilled) return { step: "decide" };
    if (!si.outcome) return { step: "decide", outcome: true };
    return { step: si.outcome === "go" ? "promote" : si.outcome === "no-go" ? "archive" : "pivot", outcome: si.outcome };
  }
  const walk = gateWalk(f.dir, f.tracks, kind);
  const pending = walk.find((ph) => !approvals[ph]) || null;
  const phaseOfFile = (file) => Object.keys(PHASE_FILE).find((ph) => phaseFile(ph, kind) === file) || (file === "design.md" ? "design" : null);
  const changed = changedSinceApproval(f.dir, approvals, f.tracks, kind)
    .filter((file) => { if (!pending) return true; const i = walk.indexOf(phaseOfFile(file)); return i === -1 || i <= walk.indexOf(pending); });
  if (changed.length) return { step: "re-review", files: changed };
  if (pending) {
    const art = gateArtifacts(f.dir, f.tracks, kind, pending).map((file) => artifactReport(f.dir, file, f.tracks)).find((r) => r.state !== "filled");
    if (art) return { step: "fill", file: art.file, phase: pending };
    if (pending === "tests") {
      const g = statusTestsGate(pdir, f.dir, f.tracks, reads);
      return g === "pass" ? { step: "approve", phase: "tests" } : g === "fail" ? { step: "fix", phase: "tests" } : { step: "tests" };
    }
    const g = approvalChecks(pdir, f.slug, f.dir, pending, f.tracks, kind, lng);
    return g.checks.length ? { step: "fix", phase: pending, failing: g.checks.map((c) => c.id) } : { step: "approve", phase: pending };
  }
  // Every phase approved. A forced approval (force: true — recorded with the checks it failed) is re-checked: while its gate still
  // fails on a check the DOCTOR fails too, next_action's doctor step says fix (never Phase 4's: its tests-in-code is a doctor
  // warning, and its gate scans the code). The gate is stricter than the doctor on a few checks (STATUS_DOCTOR_WARNS), and its
  // clarifications count design.md's markers where the doctor reads requirements.md's only (+ a bugfix's bug.md).
  const doctorMarkers = () => clarificationMarkers(readIfExists(path.join(f.dir, "requirements.md")) || "").length > 0 ||
    (kind === "bugfix" && clarificationMarkers(readIfExists(path.join(f.dir, "bug.md")) || "").length > 0);
  for (const ph of walk) {
    if (ph === "tests" || !isRecord(approvals[ph]) || approvals[ph].forced !== true) continue;
    const failing = approvalChecks(pdir, f.slug, f.dir, ph, f.tracks, kind, lng).checks.map((c) => c.id).filter((id) => !STATUS_DOCTOR_WARNS.has(id) &&
      (id !== "clarifications" || doctorMarkers()));
    if (failing.length) return { step: "fix", phase: ph, failing, ...(failing.includes("root-cause") ? { file: "bug.md" } : {}) };
  }
  // A bugfix: no fix before its root cause — bug.md → Root Cause empty fails the doctor (root-cause) and the bugfix gate refuses
  // every task after the one that writes it (one read of bug.md).
  if (kind === "bugfix" && !bugSectionFilled(readIfExists(path.join(f.dir, "bug.md")), ROOT_CAUSE_SYN)) {
    return { step: "fix", phase: "design", failing: ["root-cause"], file: "bug.md" };
  }
  if (!f.blocks.length) return { step: "tasks" };
  if (open.length) {
    // never a task +port's fence holds — the [PORT] task holding the rest ticked but not verified: verify it (next_action's step)
    const { sch, held } = portSchedule(f.dir, kind, f.tracks, f.blocks, st.evidence, evidenceRule(pdir));
    return sch.next ? { step: "implement", task: sch.next.number } : held && held.ticked ? { step: "verify", task: held.anchor } : { step: "blocked" };
  }
  if (unverified.length) return { step: "verify", task: unverified[0] };
  // +port: the differential check not passed again since a task after it (spec_finish's port-recheck) → re-run it first (next_action's)
  const rc = portOn(kind, f.tracks) ? portRecheckNext(f.blocks, readIfExists(path.join(f.dir, "requirements.md")), st.evidence, st.ticks, evidenceRule(pdir), lng, f.slug) : null;
  if (rc) return { step: "verify", task: rc.d };
  const fin = isObj(st.finished) && isObj(st.finished.files) ? st.finished : null;
  if (!fin) return { step: "finish" };
  if (staleFinish(pdir, st, "", { newFiles: false })) return { step: "finish", again: true };
  const suite = suiteStatus(pdir, st, null).missing; // no `dir`: the code-changed hash is skipped (state and roadmap.json only)
  if (suite.length) return { step: "verify", suite: suite.map((i) => i.name) };
  if (!isRecord(approvals.execution)) return { step: "sign-off" };
  if (executionSignOffStale(st)) return { step: "sign-off", again: true };
  return { step: "finished" };
}
// `dev-spec statusline` — ONE short line about the project for Claude Code's status line (settings.json "statusLine"), e.g.
// "◆ billing · 4/9 tasks · 1 unverified · next: approve tasks", in the project language. The feature shown: the most recently
// active one with work under way (some tasks done, some open), else the most recently active one. Read-only and bounded: each
// active feature's .state.json + tasks.md (at most STATUS_MAX_FEATURES), then the chosen feature's evidence and the step
// statusNext names. opts: { columns — the line is cut to that width; reads — an array: every path OUTSIDE .specs/ the line depends on is
// pushed there (Phase 4's test files — statusTestsGate; nothing else the cheap step's answer depends on lies outside: a gate and the
// finish step read the spec and state files — a gate's trace stats `_Implements:_` files, but no approval check reads that gap) — the
// CLI's render cache signs them; feature (1.45, the autopilot's — engine/autopilot.js) — a feature folder's name: only that feature's
// row, never the line's pick, and the result carries its task blocks too (`blocks`: the ones its step was read from) }. → { ok, found,
// project, lang, feature, kind, tasks, unverified, next, features, line }; found false (line "") when there is no .specs/.
function statusLine(projectDir, opts = {}) {
  const pdir = path.resolve(projectDir);
  const root = specsRoot(pdir);
  if (!isDirSafe(root)) return { ok: true, found: false, project: pdir, line: "" };
  const lng = projectLang(pdir);
  const SL = i18n.msg(lng).claudeCode.statusLine;
  const rows = [];
  const named = typeof opts.feature === "string";
  const names = safeReaddir(root).filter((x) => isFeatureFolder(x, root)).sort();
  for (const n of named ? names.filter((x) => x === opts.feature) : names.slice(0, STATUS_MAX_FEATURES)) {
    const dir = path.join(root, n);
    if (!isDirSafe(dir)) continue;
    const st = stateFromFile(pdir, statePath(dir)); // readState's shape check: `invalid` (statusNext's fix step)
    const tracks = detectTracks(dir);
    const blocks = taskBlocks(activeTasks(readIfExists(path.join(dir, "tasks.md")) || "", tracks) || "");
    const done = blocks.filter((b) => b.done).length;
    rows.push({ slug: n, dir, st, tracks, blocks, done, total: blocks.length, at: statusActivity(dir, st) });
  }
  const clip = (s) => {
    const cols = Number.isSafeInteger(opts.columns) && opts.columns >= 20 ? opts.columns : 0;
    const cps = [...s];
    return cols && cps.length > cols ? cps.slice(0, cols - 1).join("") + "…" : s;
  };
  if (!rows.length) return { ok: true, found: true, project: pdir, lang: lng, feature: null, features: 0, line: clip(SL.none) };
  const executing = rows.filter((r) => r.done > 0 && r.done < r.total);
  const f = (executing.length ? executing : rows).slice().sort((a, b) => b.at - a.at || (a.slug < b.slug ? -1 : 1))[0];
  const kind = typeof f.st.kind === "string" ? f.st.kind : "feature";
  const unverified = f.done ? verificationStatus(pdir, f.slug, f.dir).unverified : [];
  let next = null;
  try { next = statusNext(pdir, f, kind, lng, unverified, Array.isArray(opts.reads) ? opts.reads : null); } catch { next = null; } // a status line never fails on one feature's files
  const stepText = next && own(SL.steps, next.step) ? SL.steps[next.step](next) : null;
  const parts = [SL.head(f.slug, kind)];
  if (f.total) parts.push(SL.tasks(f.done, f.total));
  if (unverified.length) parts.push(SL.unverified(unverified.length));
  if (stepText) parts.push(SL.next(stepText));
  return { ok: true, found: true, project: pdir, lang: lng, feature: f.slug, kind, tasks: { done: f.done, total: f.total },
    unverified: unverified.length, next, features: rows.length, line: clip(parts.join(" · ")), ...(named ? { blocks: f.blocks } : {}) };
}

// The plan-mode bridge (hooks/plan-hook.js, PostToolUse on ExitPlanMode): the plan the user just approved can become a spec —
// one line of context for the agent suggesting /spec-import (spec_import {tool: "plan", text} — or {path} when the plan file
// is inside the project). The payload shape is read defensively (tool_input.plan, a planFilePath / filePath in the input or the
// response); nothing is read from disk. → { hint, lang, planFile, inProject, hasText } | null (not an ExitPlanMode payload)
function planBridge(projectDir, payload) {
  if (!isObj(payload) || (payload.tool_name || payload.toolName) !== "ExitPlanMode") return null;
  const ti = isObj(payload.tool_input) ? payload.tool_input : isObj(payload.toolInput) ? payload.toolInput : {};
  const tr = isObj(payload.tool_response) ? payload.tool_response : isObj(payload.toolResponse) ? payload.toolResponse : {};
  const usable = (v) => typeof v === "string" && v.trim() && v.length <= 4096 && !/[\u0000-\u001f]/.test(v);
  const hasText = [ti.plan, tr.plan].some((v) => typeof v === "string" && v.trim() !== "");
  const file = [ti.planFilePath, ti.plan_file_path, tr.planFilePath, tr.plan_file_path, tr.filePath].find(usable) || null;
  const pdir = path.resolve(projectDir);
  const lng = projectLang(pdir);
  const P = i18n.msg(lng).claudeCode.planBridge;
  let rel = null;
  if (file) {
    const abs = path.resolve(pdir, file.trim());
    if (isInsideDir(pdir, abs) && !toPosix(path.relative(pdir, abs)).split("/").includes(".specs")) rel = toPosix(path.relative(pdir, abs));
  }
  return { hint: rel ? P.byPath(rel) : P.byText, lang: lng, planFile: file, inProject: !!rel, hasText };
}

module.exports = { designSaveCheck, userDefaults, newProjectLang, userDefaultsApplied, seedProjectLang, listFeatures,
  statusFeature, nextAction, specDoctor, isDevSpecDir, statusLineProject, statusLine, planBridge,
  approvalChecks, CHECK_PHASE, DOCTOR_CHECKS, GATES, projectChecksReport, __link }; // the check registry (DOCTOR_CHECKS, GATES: read by mcp/tests/06-gates-registry.js and 17-docs-flows.js; 1.43 the garden: projectChecksReport)
