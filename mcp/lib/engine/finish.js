"use strict";

/**
 * dev-spec-driven engine — spec_finish, drift, the feature lifecycle, the catalog and metrics.
 * Close a feature LOCALLY (readiness + a merge summary from the spec chain — never a merge, push or pull request) and
 * the finish baseline spec_drift hashes; remove / rename / archive / restore (folder moves under the feature lock that
 * keep dependencies, _Supersedes:_ references and archive records consistent); _Supersedes:_ and .specs/SPECS.md;
 * spec_metrics (derived only from .state.json, .history/ and the artifacts).
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const path = require("path");
const i18n = require("../i18n.js");
const { TRACE_INFO_FIELDS } = require("./trace.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let acIndex, activeDesign, activeTasks, artifactReport, bugSectionFilled, catalogDecisions, chainArtifacts,
  changedSinceApproval, clarificationMarkers, cleanTaskText, commitTag, criterionBlocks, crossFeatureAcs,
  DECISIONS_FILE, decisionSummaryLines, detectPhase, detectTracks, duplicateTaskNumbers, ensureDir, enumArg, errs,
  evidenceRecords, existingFeature, expectsFail, extractAcIds, extractSection, extractTestIds, featureDirs, featureFlow,
  featureLang, featurePercent, featureShipped, featureVelocity, findCycle, FOLD_CASE, forcedApprovalList, forecastInput,
  globFiles, implementsPath, implementsRefs, invalidateReadCache, isApprovalRecord, isBacktickUnit,
  isDirSafe, isFeatureFolder, isGeneratedOrAbsent, isImplementsGlob, isInsideDir, isObj, isRecord, isRedRun,
  legacySlugify, listFeatures, locateFeatures, LOCK_FILE, maybeRefreshRoadmap, milestonesFollow, moveDirOrBusy,
  normalizeLang, ownEvidence, parseTasks, pendingGateList, PHASES, placeholderReport, placeholderSummary, planIdText,
  projectLang, pruneBacklog, RE_DEFINES_AC, RE_TODO_SENTINEL, readContained, readIfExists, readRoadmap, readState,
  recordFinishChecks, renderCrossAcsMd, resolveFeature, roadmapBusyResult, roadmapError, roleLabel, ROOT_CAUSE_SYN,
  safeReaddir, scanTestCode, setFeatureFlowLocked, shippedSupersedeKeys, slugify, specDoctor, specsRoot, spikeFinish,
  spikeInfo, stateFromFile, statePath, stripEnds, stripHtmlComments, suiteStatus, suiteSummaryLines,
  taskBlocks, taskMarkers, testIndex, toPosix, TRACE_SECONDARY_KINDS, traceCheck, traceWarningLines, trackLabel,
  unverifiedLabel, velocityOf, verificationStatus, waiverResult, waiverSummaryLines, walkProject, withMoveLock,
  withRoadmapLock, writeFileAtomic, writeIfAbsent, writeRoadmap, changeViews, removeLinkEntry, archivedCompletions,
  branchNameOk, branchView; // 1.25 (create --branch)
let existsRaw, specsStat, entryAt, specsReadBlocked, projectFileReal, realRootOf; // files.js — the read gate (1.41.1), the project file by real path
let duplicationReport; // dupes.js — the duplicate-code detector (1.28: finish's warning)
let designSystemFinish; // design-system.js — raw values in a +ui feature's view files, its New components into the registry (1.35), its UI checks (1.37)
let DESIGN_SYSTEM_FILE; // quality.js — the registry's file name (a rename follows its `_From:_` rows)
let suiteBlocker, guardianWarnings, deferralBlocker, deferralNames, deferralFacts, failedRunFacts, shortRef; // guardian.js — the suite blocker (with dev-guardian's gate: its verdict and what to do) · update dev-guardian, accepted gaps · 1.45: the deferral-markers blocker, a ref as a line names it · 1.48: the two waivable blockers' facts, the markers by name
let today, dayOf; // core.js — the local calendar date (today / dayOf)
let phaseFile; // state.js — the file a phase writes (tasks: an xs change's change.md)
let protectTests, protectedTestsFinish, protectedFinishWarning, protectedSummaryLines; // protect.js — 1.36 guard tests: protect / unprotect, finish's check
let portOn, portFinishRecheck, evidenceRule; // port.js — +port's re-check of the differential check (1.36) · evidence.js
let frictionStatus, frictionLines; // friction.js — 1.41 the friction budget: spec_metrics' project `friction` and its CLI lines
let agentCosts, agentLines; // agents.js — 1.42 the plugin subagents' cost: spec_metrics' project `agents` and its CLI lines
let finishMetrics, walkFeatureStates, measuredBlock, measuredLines; // metric.js — 1.41: the METRIC readings at finish, spec_metrics' walk
let baseStanding, suiteLabel, gitRepoFacts, featureBranchRecord; // evidence.js · state.js — 1.45 the base the project checks ran on (finish's standing), the checks as a line names them, the repository's files
let revertsBlock, featureReverts, revertsLines; // metric.js — 1.45 (TRUST T3): reverts after a finish (git, the CLI's)
let lessonView, lessonCounts, lessonsBlock; // decisions.js — 1.41 the lessons (finish's `lessons`, spec_metrics' counts and project block)
function __link(E) { ({ deferralBlocker, deferralNames, deferralFacts, failedRunFacts, shortRef, baseStanding, suiteLabel, gitRepoFacts, featureBranchRecord, revertsBlock, featureReverts, revertsLines, frictionStatus, frictionLines, agentCosts, agentLines, finishMetrics, walkFeatureStates, measuredBlock, measuredLines, lessonView, lessonCounts, lessonsBlock, protectTests, protectedTestsFinish, protectedFinishWarning, protectedSummaryLines, portOn, portFinishRecheck, evidenceRule,
  phaseFile, duplicationReport, designSystemFinish, DESIGN_SYSTEM_FILE, suiteBlocker, guardianWarnings, today, dayOf, acIndex, activeDesign, activeTasks, artifactReport, bugSectionFilled, catalogDecisions,
  chainArtifacts, changedSinceApproval, clarificationMarkers, cleanTaskText, commitTag, criterionBlocks,
  crossFeatureAcs, DECISIONS_FILE, decisionSummaryLines, detectPhase, detectTracks, duplicateTaskNumbers, ensureDir,
  enumArg, errs, evidenceRecords, existingFeature, expectsFail, extractAcIds, extractSection, extractTestIds, featureDirs,
  featureFlow, featureLang, featurePercent, featureShipped, featureVelocity, findCycle, FOLD_CASE, forcedApprovalList,
  forecastInput, globFiles, implementsPath, implementsRefs, invalidateReadCache, isApprovalRecord,
  isBacktickUnit, isDirSafe, isFeatureFolder, isGeneratedOrAbsent, isImplementsGlob, isInsideDir, isObj, isRecord,
  isRedRun, legacySlugify, listFeatures, locateFeatures, LOCK_FILE, maybeRefreshRoadmap, milestonesFollow,
  moveDirOrBusy, normalizeLang, ownEvidence, parseTasks, pendingGateList, PHASES, placeholderReport, placeholderSummary,
  planIdText, projectLang, pruneBacklog, RE_DEFINES_AC, RE_TODO_SENTINEL, readContained, readIfExists, readRoadmap,
  readState, recordFinishChecks, renderCrossAcsMd, resolveFeature, roadmapBusyResult, roadmapError, roleLabel,
  ROOT_CAUSE_SYN, safeReaddir, scanTestCode, setFeatureFlowLocked, shippedSupersedeKeys, slugify, specDoctor, specsRoot,
  spikeFinish, spikeInfo, stateFromFile, statePath, stripEnds, stripHtmlComments, suiteStatus,
  suiteSummaryLines, taskBlocks, taskMarkers, testIndex, toPosix, TRACE_SECONDARY_KINDS, traceCheck, traceWarningLines,
  trackLabel, unverifiedLabel, velocityOf, verificationStatus, waiverResult, waiverSummaryLines, walkProject,
  withMoveLock, withRoadmapLock, writeFileAtomic, writeIfAbsent, writeRoadmap, changeViews, removeLinkEntry, archivedCompletions,
  branchNameOk, branchView, existsRaw, specsStat, entryAt, specsReadBlocked, projectFileReal, realRootOf } = E); }

// ---------------------------------------------------------------------------
// spec_finish — close a feature LOCALLY: readiness report + a merge summary generated from the spec chain
// (no PRs, no CI — the owner's cost rule; the summary is the merge commit message)
// ---------------------------------------------------------------------------

// The first paragraph of a section (wrapped lines joined), or null for a placeholder / TODO sentinel.
function sectionFirstParagraph(md, synonyms) {
  const body = extractSection(md, synonyms);
  if (body == null) return null;
  const para = [];
  for (const l of stripHtmlComments(body).split(/\r?\n/).map((x) => x.trim())) {
    if (!l) { if (para.length) break; continue; }
    para.push(l);
  }
  const text = para.join(" ");
  return text && !/^\[.*\]$/.test(text) && !RE_TODO_SENTINEL.test(text) ? text : null;
}
// Markdown helpers for the merge summary: multi-line output collapsed to one line; a code span whose fence is
// longer than any backtick run inside it.
function oneLine(s) {
  return String(s || "").replace(/(?<!\s)\s*\r?\n\s*/g, " ⏎ ").trim(); // (?<!\s): a blank run is read from its start only
}
function codeSpan(s) {
  const text = oneLine(s);
  const longest = Math.max(0, ...(text.match(/`+/g) || []).map((r) => r.length));
  const fence = "`".repeat(longest + 1);
  return longest ? fence + " " + text + " " + fence : fence + text + fence;
}
// A commit title's text: the first sentence, at most `max` characters. Abbreviations like "e.g." / "i.e." / "p. ej." don't
// end a sentence. A longer sentence is cut at its LAST clause boundary that fits — a comma, a semicolon or a dash (— –) —
// and reads whole there (no ellipsis); only when no boundary leaves at least a third of the budget is it cut at a word
// boundary, with "…" (counted in `max`). The 1.19 eval run's merge title ran to ~90 characters, cut mid-clause.
// Lengths are UTF-16 units (an emoji counts two — the line is never longer in code points); a cut never splits a surrogate pair.
function shortTitle(text, max = 72) {
  const first = String(text || "").split(/(?<!\b(?:e\.g|i\.e|ex|etc|ej|vs|p)\.)(?<=[.!?])\s+(?=\p{Lu})/u)[0].trim();
  if (first.length <= max) return first.replace(/\.$/, "");
  const head = first.slice(0, max + 2); // bounded: the boundary scan never reads past the budget
  let clause = -1;
  for (const m of head.matchAll(/[,;]\s|\s[—–]/g)) if (m.index <= max && m.index >= max / 3) clause = m.index;
  if (clause > 0) return first.slice(0, clause).replace(/[,;:\s—–-]+$/, "");
  const cut = cutAt(first, max - 1);
  return cutAt(cut, Math.max(cut.lastIndexOf(" "), Math.floor(max / 2))).replace(/[,;:\s—–-]+$/, "") + "…";
}
// s cut at `end` — one unit earlier when `end` falls inside a surrogate pair (the word-boundary fallback cut an emoji
// in two and merge-summary.md got a lone high surrogate), and without a zero-width joiner left dangling at the end.
function cutAt(s, end) {
  const hi = (c) => c >= 0xd800 && c <= 0xdbff, lo = (c) => c >= 0xdc00 && c <= 0xdfff;
  let e = Math.max(0, Math.min(end, s.length));
  if (e > 0 && e < s.length && hi(s.charCodeAt(e - 1)) && lo(s.charCodeAt(e))) e--;
  let out = s.slice(0, e);
  while (out.length && out.charCodeAt(out.length - 1) === 0x200d) out = out.slice(0, -1);
  return out;
}
// The merge / commit title: `type(slug): ` + shortTitle — the whole line at most 72 characters (COMMIT_TITLE_MAX) whenever the
// prefix leaves the text at least 24; a longer prefix (a slug over 40 characters) keeps 24 for the text, so the line is
// prefix + up to 24 (a 60-character slug: up to 92).
const COMMIT_TITLE_MAX = 72;
function commitTitle(prefix, text) {
  return prefix + shortTitle(text, Math.max(24, COMMIT_TITLE_MAX - prefix.length));
}
// The merge summary of a finish (a feature's, a spike's — decisions.js spikeFinish): its body lines → { mergeSummary, summaryPath }.
// write: the derived file .execution/merge-summary.md (`# <mergeTitle>` + the body) is regenerated on every call, through the write
// gate, beside the folder's `*` .gitignore.
function mergeSummaryOf(dir, mergeTitle, body, write) {
  const mergeSummary = body.join("\n") + "\n";
  const exDir = path.join(dir, ".execution");
  const summaryPath = path.join(exDir, "merge-summary.md");
  if (write) {
    ensureDir(exDir);
    writeIfAbsent(path.join(exDir, ".gitignore"), "*\n");
    writeFileAtomic(summaryPath, "# " + mergeTitle + "\n\n" + mergeSummary);
  }
  return { mergeSummary, summaryPath };
}

// a ready feature started on its own branch: the two local options named with it (" Branch x (from main): 1. merge it into
// main locally — git switch main, then git merge x · 2. keep the branch."); a base no shell could take unquoted is not put in a
// command (the generic line). → "" without a branch.
function finishBranchLine(branch, lng) {
  if (!branch) return "";
  return " " + i18n.msg(lng).branch.finishLine(branch.name, branchNameOk(branch.base) ? branch.base : null);
}

function finishFeature(projectDir, name, opts = {}) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  const { slug, dir } = f;
  const lng = featureLang(projectDir, slug);
  const F = i18n.msg(lng).finish;
  const tracks = detectTracks(dir);
  // spec_finish {evidence} — the project checks' runs, recorded BEFORE the readiness is computed (the same call can make
  // the feature ready); all-or-nothing, under the feature lock.
  let recordedChecks = null;
  if (opts.evidence != null) {
    // ranBy "cli": `finish --run` (never from MCP) — with runStart {at, code}: the stamps taken BEFORE it ran
    const rc = recordFinishChecks(projectDir, slug, dir, opts.evidence, lng, opts.ranBy, opts.ranBy === "cli" ? opts.runStart : undefined);
    if (rc.error) return { ok: false, error: rc.error, ...(rc.code ? { code: rc.code } : {}) }; // 1.30: a refused guardian run names why (code)
    recordedChecks = rc.recorded;
  }
  const state = readState(projectDir, slug);
  const kind = state.kind || "feature";
  // the repository's FILES, read once — by branchView and (1.45) the base standing — and only when one of them needs them
  let repoFacts;
  const repo = () => (repoFacts !== undefined ? repoFacts : (repoFacts = gitRepoFacts(projectDir)));
  // the feature's own git branch (create --branch) — named in the result (`branch`) and in the merge summary
  const branch = opts.gateOnly || !featureBranchRecord(state) ? null : branchView(projectDir, state, repo());
  if (kind === "spike") { // ready once the decision is written
    const sr = spikeFinish(projectDir, f, opts, recordedChecks);
    if (branch && sr && sr.ok !== false) {
      sr.branch = branch;
      if (sr.readyToFinish) sr.message += finishBranchLine(branch, lng);
    }
    return sr;
  }
  // Deep traceability — WARNINGS, never blockers: uncovered / phantom EC·NFR·SC, and planned tests no test file names.
  // One walk of the test code (only when an active +tdd plan has T-IDs), shared with doctor's tests-in-code check.
  const scan = tracks.includes("tdd") && extractTestIds(planIdText(readIfExists(path.join(dir, "test-plan.md")) || "")).size ? scanTestCode(projectDir) : null;
  const tr = traceCheck(projectDir, slug, { ...(scan ? { code: true, scan } : {}), globCap: opts.globCap });
  const warnings = tr.ok ? traceWarningLines(tr, lng, [...TRACE_SECONDARY_KINDS, "plannedNotInCode"]) : [];
  const doc = specDoctor(projectDir, slug, { scan, lean: true }); // lean: finish reads the failing checks (never the cross-feature warn)
  const tasksText = activeTasks(readIfExists(path.join(dir, "tasks.md")) || "", tracks);
  const blocks = taskBlocks(tasksText);
  const open = blocks.filter((b) => !b.done).map((b) => b.number);
  const vs = verificationStatus(projectDir, slug, dir);
  const G = i18n.msg(lng).gates;
  // placeholders / root-cause get their own, more precise blockers below.
  // (`state` — .state.json unreadable — is its own blocker, first; the approvals it holds are unknown, so no pending gate
  // nor change since approval is reported from it: they read "every phase awaiting approval")
  const stateBad = !!state.invalid;
  const failing = doc.ok ? doc.checks.filter((c) => c.status === "fail" && c.id !== "placeholders" && c.id !== "root-cause" && c.id !== "state" && c.id !== "roadmap").map((c) => c.id) : [];
  // roadmap.json unreadable — its project checks (meta.checks: suite-evidence) and approval roles are unknown
  // (read as none, spec_finish was ready with the checks never run): its own blocker, like `state`
  const roadmapBad = doc.ok && Array.isArray(doc.checks) ? doc.checks.find((c) => c.id === "roadmap" && c.status === "fail") : null;
  const pendingGates = stateBad ? [] : doc.pendingGates || [];
  // What next_action flags must block finishing too: an artifact edited after its approval, a template placeholder
  // ANYWHERE in the chain, and — for a bugfix — an unwritten root cause. Only a change known by CONTENT blocks: a file date
  // (a pre-1.11 approval) is no evidence — every clone or copy resets it — and a pre-1.13 bugfix design approval never
  // tracked bug.md; both are warnings (re-approve to track them).
  const cs = changedSinceApproval(dir, state.approvals || {}, tracks, kind, { detail: true });
  const changed = stateBad ? [] : cs.changed.filter((x) => !cs.byDate.includes(x));
  if (cs.byDate.length) warnings.push(F.changedByDate(cs.byDate.join(", "), slug));
  if (cs.untracked.length) warnings.push(F.untrackedApproval(cs.untracked.map((u) => `${u.phase} (${u.file})`).join(", "), slug));
  // phases approved without the role sign-offs now required (approved before the roles) — a warning, never a blocker.
  const unsigned = doc.ok && isObj(doc.unsignedRoles) ? Object.entries(doc.unsignedRoles) : [];
  if (unsigned.length) warnings.push(i18n.msg(lng).governance.unsigned(unsigned.map(([p, l]) => `${p} (${l.join(", ")})`).join(", ")));
  // a test planned outside test code whose artifact (load-test.md, an eval set) is still the scaffold —
  // doctor's outside-code-artifacts warn, repeated here as a warning (never a blocker).
  const ocWarn = doc.ok && Array.isArray(doc.checks) ? doc.checks.find((c) => c.id === "outside-code-artifacts") : null;
  if (ocWarn) warnings.push(ocWarn.detail);
  // the forced approvals (each a waived gate, with its waiver when one was recorded) — the merge summary lists them,
  // an expired waiver is a warning (never a blocker; doctor warns waiver-expired).
  const forcedList = forcedApprovalList(state.approvals, tracks);
  const expiredW = forcedList.filter((x) => x.waiver && x.waiver.expired);
  if (expiredW.length) warnings.push(i18n.msg(lng).waiver.finishWarn(expiredW.map((x) => i18n.msg(lng).waiver.expiredItem(x.phase, x.waiver.expires, x.waiver.reason)).join(", "), slug));
  const leftovers = chainArtifacts(dir, tracks, kind).map((a) => artifactReport(dir, a.file, tracks)).filter((r) => r.state === "placeholder");
  const rootCauseMissing = kind === "bugfix" && !bugSectionFilled(readIfExists(path.join(dir, "bug.md")), ROOT_CAUSE_SYN);

  // Each blocker with a stable id: the approve gate of 'execution' refuses on exactly these (opts.gateOnly). 1.48: facts — what a forced
  // execution approval records that it saw (guardian.js: deferralFacts, failedRunFacts); a blocker raised with none is never waived.
  const blocked = [];
  const block = (id, detail, facts) => blocked.push({ id, detail, ...(facts && facts.length ? { facts } : {}) });
  if (stateBad) block("state", state.invalid); // r5 review (localized: readState's message — fix it by hand)
  if (roadmapBad) block("roadmap", roadmapBad.detail); // 1.24 review 6
  if (failing.length) block("doctor", F.doctor(failing.join(", ")));
  if (rootCauseMissing) block("root-cause", G.finishRootCause);
  if (leftovers.length) block("placeholders", G.finishPlaceholders(placeholderSummary(leftovers, lng)));
  if (changed.length) block("changed-since-approval", G.finishChanged(changed.join(", ")));
  if (!blocks.length) block("tasks", F.noTasks);
  if (open.length) block("open-tasks", F.open(open.map((n) => "#" + n).join(", ")));
  if (vs.unverified.length) block("verification", F.unverified(unverifiedLabel(vs, lng)));
  // +port (1.36): the differential check last passed before an improvement listed after it was ticked — the improvements were
  // never compared with the baseline (port.js; doctor warns port-recheck). Raised with no facts (a check nobody ran again): a forced
  // execution approval passes the execution gate over it, and finish keeps it.
  const portRecheck = portOn(kind, tracks) ? portFinishRecheck(blocks, readIfExists(path.join(dir, "requirements.md")), vs.evidence, state.ticks, evidenceRule(projectDir), lng, slug) : null;
  if (portRecheck) block("port-recheck", portRecheck);
  // meta.checks set → every check needs a passing run since the feature's last task activity (suiteStatus).
  const suite = suiteStatus(projectDir, state, dir, true);
  // (+ dev-guardian's gate: how to clear a failed one, or how to run and report it over MCP — 1.29)
  if (suite.missing.length) block("suite-evidence", suiteBlocker(suite.missing, slug, lng), failedRunFacts(suite.missing));
  // 1.45 (dev-guardian 3.21): deferral markers the change adds that name no task or issue, below the gate — the owner's "fails", a
  // blocker of its own right after suite-evidence (the execution gate refuses on it too); a marker the user keeps: a forced approval
  const deferred = deferralBlocker(suite.items, slug, lng);
  if (deferred) block("deferral-markers", deferred, deferralFacts(suite.items));
  if (suite.invalid.length) warnings.push(i18n.msg(lng).projectChecks.invalidStored(suite.invalid.join(", ")));
  if (pendingGates.length) block("approval-gates", F.gates(pendingGates.map((p) => roleLabel(doc.pendingRoles, p, lng)).join(", "))); // + the roles a phase waits for
  if (opts.gateOnly) return { ok: true, checks: blocked };
  // 1.48 (XPLUG-R2-04): the user's forced execution approval waives a blocker while EVERY fact it has now is one that approval recorded
  // (gates.js `waives`: never without a reason), it has not expired and nothing it signed off has changed since (executionSignOffStale)
  // — `waived`, not `blockers`. After the gateOnly return: the execution GATE reads no waiver — a plain re-approval would pass it clean
  // and take the forced one's place, with its reason and its expiry.
  const ex = forcedList.find((x) => x.phase === "execution");
  const given = ex && ex.waiver && !ex.waiver.expired && !executionSignOffStale(state) && isObj(state.approvals.execution.waives) ? state.approvals.execution.waives : {};
  const covered = (b) => !!b.facts && Array.isArray(given[b.id]) && b.facts.every((x) => given[b.id].includes(x));
  const waived = blocked.filter(covered).map((b) => ({ id: b.id, detail: b.detail, reason: ex.waiver.reason, ...(ex.waiver.expires ? { expires: ex.waiver.expires } : {}) }));
  const blockers = blocked.filter((b) => !covered(b)).map((b) => b.detail);
  // the failed runs waived: what a passing run would say of what it read and of its base is said of them too (below: the base)
  const failedToo = waived.some((w) => w.id === "suite-evidence");
  warnings.push(...guardianWarnings(suite.items, lng, slug, failedToo)); // 1.30: dev-guardian should be updated (older than 3.2.1, no version reported) · 1.30.2: a pass that left files the project accepted unread
  // 1.45 the base the project checks ran on: finish --run's onBase records (its passing runs) against the base's tip NOW, read from the
  // refs files — ONE warning for behind / moved, the batch's order (dev-guardian, W, base, upstream — 1.46 —, metrics, lessons), never a blocker
  // (readyToFinish ignores it), `baseCheck` and a merge-summary line. After the gateOnly return: the execution gate reads no ref file.
  const standing = baseStanding(suite.items, repo, failedToo);
  const B = i18n.msg(lng).branch;
  const baseName = standing && branchNameOk(shortRef(standing.ref)) ? shortRef(standing.ref) : null;
  const short = (sha) => (typeof sha === "string" ? sha.slice(0, 7) : null);
  if (standing && standing.status === "behind") {
    warnings.push(B.baseBehind(baseName, standing.behind, standing.conflicts, standing.conflictsMore, standing.unknown ? B.baseWhy[standing.unknown] : "", slug));
  } else if (standing && standing.status === "moved") warnings.push(B.baseMoved(baseName, short(standing.runTip), short(standing.tip), slug));
  // 1.46 BASE-U: the base's upstream has commits neither the base nor the checked branch had (as of the last fetch before the run) —
  // its own warning right after the base's, never a blocker. Not while `moved`: the record's upstream reading went stale with the base
  // (the user's own pull moves it), and the moved warning carries the remedy; the next finish --run reads the upstream again.
  const upstream = standing && standing.status !== "moved" && standing.upstream && standing.upstream.beyond > 0 ? standing.upstream : null;
  if (upstream) warnings.push(B.baseUpstream(shortRef(upstream.ref), upstream.beyond, baseName, slug));
  // 1.41 the METRIC readings (engine/metric.js): what the project checks' passing runs printed, each (check, name) against the latest
  // OTHER finish that recorded it — ONE warning for what got worse past a stated tolerance or loosened its terms, never a blocker
  // (readyToFinish ignores it); the design's Silent Regressions names no passing run printed, a warning too. Nothing printed: no walk.
  const fm = finishMetrics(projectDir, dir, state, suite, tracks, lng, slug);
  if (fm.warning) warnings.push(fm.warning);
  if (fm.unmeasuredWarning) warnings.push(fm.unmeasuredWarning);
  // 1.30: no task names a file in _Implements:_ — the drift baseline, the duplicate check (below), the scope guard and
  // dev-guardian's attribution then see no code of this feature, silently. A warning: a feature may write no code.
  // (the file to add them to: tasks.md, an xs change's change.md — phaseFile)
  if (blocks.length && !implementsRefs(tasksText).length) warnings.push(F.noImplements(phaseFile("tasks", kind)));
  // 1.28: the feature's code repeats code the project already has (the duplicate-code detector, its _Implements:_ files against the
  // rest) — a warning, never a blocker: how many places, the top 3 (`file:from-to ↔ file:from-to`) and the call listing them all;
  // the repeats inside the feature's own files only as a count. 1.29: with dev-guardian's duplication budget set
  // (.guardian/budgets.yml quality.duplication_pct — budget: true measures the whole project too), the warning says when the project
  // is over it. 1.30: a project past the detector's byte budget was compared in part — the warning says so (`partial`).
  const dup = duplicationReport(projectDir, { name: slug, budget: true });
  let duplicates = null;
  if (dup.ok && dup.total) {
    const top = dup.duplicates.filter((d) => d.kind === "existing").slice(0, 3);
    const pair = (d) => `${d.file}:${d.from}-${d.to} ↔ ${d.also[0].file}:${d.also[0].from}-${d.also[0].to}`;
    const over = dup.budget && dup.budget.over ? i18n.msg(lng).guardian.finishBudget(dup.budget.measured, dup.budget.limit) : "";
    const part = dup.partial ? F.duplicatesPartial(dup.partial.unread) : "";
    warnings.push((dup.counts.existing ? F.duplicates(dup.counts.existing, top.map(pair).join("; "), dup.counts.within, slug) : F.duplicatesWithin(dup.counts.within, slug)) + part + over);
    duplicates = Object.assign({ existing: dup.counts.existing, within: dup.counts.within, top }, dup.partial ? { partial: dup.partial } : {});
  }
  // 1.36 guard tests: the feature's protected tests hashed again — a change no recorded hash (a snapshot, a tick re-baseline of any live
  // feature) and no lift explains is a warning (git-free: every surface), never a blocker; the merge summary lists them.
  const protectedTests = protectedTestsFinish(projectDir, state, opts.protectHashes, slug); // (hashed before the lock: the facade's protectHashFirst)
  const ptWarn = protectedFinishWarning(protectedTests, slug, lng);
  if (ptWarn) warnings.push(ptWarn);

  // What only a human (or a fresh run) can confirm — the track-gated "done" checks.
  const checks = [F.checkSuite];
  if (kind === "bugfix") checks.push(F.checkBug);
  // (1.45 LOOP) one case no test covers, tried on the final code before the sign-off — every size but an xs change (a spike returned above)
  if (kind !== "change") checks.push(F.checkEdge);
  if (tracks.includes("saas")) checks.push(F.checkLoad, F.checkObs);
  if (tracks.includes("ai")) checks.push(F.checkCost, F.checkSafety);
  for (const tr of ["sec", "privacy", "dist", "api", "ui", "obs", "data", "port"]) if (tracks.includes(tr)) checks.push(...i18n.msg(lng).secPrivacy.finishChecks[tr]);

  // Merge summary from the spec chain (usable as the merge commit message).
  const reqs = readIfExists(path.join(dir, "requirements.md")) || "";
  const summary = sectionFirstParagraph(reqs, ["summary", "resumo", "resumen"]) || slug;
  const mergeTitle = commitTitle(`${kind === "bugfix" ? "fix" : "feat"}(${slug}): `, summary);
  const body = [F.prSummary, summary, ""];
  if (branch) body.push(i18n.msg(lng).branch.summary(branch.name, branch.base, branch.commit ? branch.commit.slice(0, 7) : null), ""); // 1.25
  if (kind === "bugfix") {
    const bug = readIfExists(path.join(dir, "bug.md")) || "";
    const rc = extractSection(bug, ROOT_CAUSE_SYN);
    const fix = extractSection(bug, ["fix", "correção", "correcao", "corrección", "correccion"]);
    // Only real content: an unfilled TODO sentinel or a [bracketed placeholder] stays out of the PR.
    const real = (x) => { const t = stripHtmlComments(x || "").trim(); return t && !RE_TODO_SENTINEL.test(t) && !/^\[[^\]]*\]$/.test(t) ? t : null; };
    if (real(rc)) body.push(F.prRootCause, real(rc), "");
    if (real(fix)) body.push(F.prFix, real(fix), "");
  }
  const acs = [...acIndex(reqs).values()];
  if (acs.length) body.push(F.prAcs, ...acs.map((a) => "- " + a.text), "");
  if (blocks.length) {
    body.push(F.prTasks);
    const dups = new Set(duplicateTaskNumbers(blocks));
    for (const b of blocks) {
      const ev = ownEvidence(vs.evidence, b, dups.has(b.number)); // never the other "N."'s run
      const hasVerify = taskMarkers(b).verify.length > 0;
      // A record with nothing to show (a v1.12 bare {exitCode: 0}) prints its exit code — never a dangling " — ".
      // an _Expect: fail_ task's red run is labelled as the EXPECTED failure (a bare "→ exit 1" read as a
      // failing check), and a passing re-run after the fix names the red run it keeps as the proof.
      const RG = i18n.msg(lng).redGreen;
      const redTag = ev && expectsFail(b) ? (isRedRun(ev) ? RG.prRed : ev.exitCode === 0 && isRedRun(ev.red) ? RG.prRedKept(ev.red.exitCode, dayOf(ev.red.at)) : "") : "";
      const shown = ev ? [ev.command ? codeSpan(ev.command) + (ev.exitCode != null ? " → exit " + ev.exitCode : "") + (redTag ? ` (${redTag})` : "") : ev.exitCode != null ? "exit " + ev.exitCode : "",
        oneLine(ev.summary), commitTag(ev)].filter(Boolean) : [];
      const tail = shown.length ? " — " + shown.join(" · ") : hasVerify ? " — " + F.noEvidence : "";
      body.push(`- [${b.done ? "x" : " "}] ${b.number}. ${cleanTaskText(b.text)}${tail}`);
    }
    body.push("");
  }
  if (suite.items.length) body.push(...suiteSummaryLines(suite.items, lng), ""); // the project checks' recorded runs
  // 1.45: which base the checks saw — the line the user reads before the sign-off, whatever the controller did with the warning
  if (standing) body.push(B.baseSummary(standing.status, baseName, short(standing.tip || standing.runTip), standing.behind, short(standing.runTip)) +
    (upstream ? B.baseSummaryUpstream(shortRef(upstream.ref), upstream.beyond) : ""), ""); // (1.46 BASE-U: the warning's condition)
  if (fm.items.length) body.push(...fm.summaryLines, ""); // 1.41: ## Metrics — each reading against the last other finish that recorded it
  const testIds = [...testIndex(readIfExists(path.join(dir, "test-plan.md")) || "").keys()];
  if (testIds.length) body.push(F.prTests, testIds.join(", "), "");
  const decLines = decisionSummaryLines(dir, lng); // decisions.md
  if (decLines.length) body.push(...decLines, "");
  // the waived gates; under the last, execution's, what finish waived by name (1.48): the blocker that named it is gone
  const kept = (id) => (id === "deferral-markers" ? deferralNames(suite.items, lng) : suiteLabel(suite.missing, lng));
  if (forcedList.length) body.push(...waiverSummaryLines(forcedList, lng), ...waived.map((w) => `  - ${w.id}: ${kept(w.id)}`), "");
  if (protectedTests) body.push(...protectedSummaryLines(protectedTests, lng), ""); // 1.36 guard tests: the list, what changed, the lifts
  body.push(F.prChecks, ...checks.map((c) => "- [ ] " + c), "");
  const specFiles = ["requirements.md", "change.md", "bug.md", "design.md", "test-plan.md", "eval-plan.md", "load-test.md", "tasks.md", DECISIONS_FILE] // a change's one file
    .filter((x) => existsRaw(path.join(dir, x)));
  body.push(F.prSpec, ...specFiles.map((x) => "- `.specs/" + slug + "/" + x + "`"));

  const write = !!opts.write;
  const { mergeSummary, summaryPath } = mergeSummaryOf(dir, mergeTitle, body, write);
  const ready = blockers.length === 0;
  // 1.35: a +ui feature of a project that keeps a design-system registry (.specs/steering/design-system.md) — the raw colours and
  // sizes in its view files, when the registry holds tokens (or names token files — else there is nothing to replace them
  // with): a warning, never a blocker (how many, the first 3 as `file:line value`, the call that lists them); and a READY
  // written finish adds the design's New components to the registry, so the next feature finds them there. 1.37: with or without
  // a registry, the UI checks of its view files — the warn-level ones nobody silenced: ONE warning, never a blocker, after the
  // raw values' (no registry: no `raw`, empty registered / unregistered). null for any other feature (nothing read).
  const ds = tracks.includes("ui") ? designSystemFinish(projectDir, slug, { write, ready }) : null;
  if (ds && ds.raw && ds.tokens && ds.raw.total) warnings.push(F.designSystemRaw(ds.raw.total, ds.raw.top.map((x) => `${x.file}:${x.line} ${x.value}`).join("; "), slug));
  // (top may be empty: a warn-level finding past a file's cap is counted, never listed — review 1 of 1.37; the outline removals
  // a focus search ended at its bound left unjudged are said, the warning's last clause or the warning alone — review 2 of 1.37:
  // a bound never hides a known candidate silently. The report's other bounds hide none: they stay in the report.)
  const pass = ds ? ds.uiChecks.limits.find((l) => l.code === "focus-sheets" || l.code === "focus-chars") : null;
  const unjudged = pass ? F.uiUnjudged(pass.count, pass.line ? pass.file + ":" + pass.line : pass.file, pass.read, pass.sheet, pass.chars, pass.alone) : "";
  if (ds && ds.uiChecks.total) warnings.push(F.uiChecks(ds.uiChecks.total, ds.uiChecks.top.map((x) => `${x.file}:${x.line} ${x.rule}`).join("; "), slug, unjudged));
  else if (unjudged) warnings.push(unjudged);
  // 1.41 the lessons (decisions.md's _Kind: lesson_ entries — why a confirmed review finding happened): the OPEN ones wait for the user's
  // decision — /spec-finish's ONE batched question, then one decision superseding them closes them. ONE warning, never a blocker, the
  // LAST one (the batch's order: dev-guardian, test integrity, base — 1.45 —, metrics, lessons); `lessons` only when the feature has one.
  const lessons = lessonView(dir);
  if (lessons && lessons.open.length) warnings.push(i18n.msg(lng).decisions.finishOpen(lessons.open.map((x) => x.id), slug));
  // A written finish of a READY feature is the drift baseline: a hash of every _Implements:_ file (spec_drift).
  // (+ 1.41: finished.metrics — the readings the next feature's finish compares with)
  const baseline = write && ready ? recordFinishBaseline(projectDir, slug, dir, tasksText, opts.globCap, fm.record) : null;
  const res = {
    ok: true,
    feature: slug,
    kind,
    tracks: trackLabel(tracks),
    readyToFinish: ready,
    message: ready ? F.ready(slug) + (waived.length ? " " + i18n.msg(lng).waiver.waives(waived.map((x) => x.id).join(", ")) : "") + finishBranchLine(branch, lng) : F.notReady(slug),
    blockers,
    ...(waived.length ? { waived } : {}), // 1.48: [{id, detail, reason, expires?}] — the blockers the user's forced execution approval waives
    warnings, // localized lines; readyToFinish ignores them
    openTasks: open,
    unverified: vs.unverified,
    pendingGates,
    changedSinceApproval: changed,
    placeholders: leftovers.map((r) => r.file),
    checks,
    mergeTitle,
    paths: { summary: summaryPath },
    wrote: write,
  };
  if (baseline) res.baseline = baseline;
  if (branch) res.branch = branch; // {name, base, commit, at, current, exists} — option 1 merges `name` into `base` locally
  if (forcedList.length) res.waivers = waiverResult(forcedList); // [{phase, failing, reason?, expires?, expired}]
  if (duplicates) res.duplicates = duplicates; // 1.28: {existing, within, top: the 3 longest existing repeats, partial? (1.30)} — spec_scan {duplicates: true} lists all
  if (protectedTests) res.protectedTests = protectedTests; // 1.36: {count, unexplained: [{file, status: changed | deleted}], lifted: [{file, by, at, reason}]}
  // 1.35: {raw: {total, counts: {color, size}, top} (a registry's alone), uiChecks? (1.37: {total, byRule, top, limits} — warn-level, when
  // there is one or a focus search left a removal unjudged), registered (New components this call added to the registry), unregistered (both [] without a registry), note? (the localized
  // line, when it added some)} — only when there is something to say; spec_scan {designSystem: true, name} lists them all
  if (ds && ((ds.raw && ds.raw.total) || ds.uiChecks.total || pass || ds.registered.length || ds.unregistered.length)) {
    res.designSystem = Object.assign(ds.raw ? { raw: ds.raw } : {}, ds.uiChecks.total || pass ? { uiChecks: ds.uiChecks } : {}, { registered: ds.registered, unregistered: ds.unregistered },
      ds.registered.length ? { note: i18n.msg(lng).quality.dsRegistered(ds.registered.join(", ")) } : {});
  }
  if (lessons) res.lessons = lessons; // 1.41: {open: [{id, title, cause, target, affects}], closed: [{id, title, cause, target, closedBy}], unread: [D-n]}
  if (suite.items.length) res.suiteChecks = suite.items; // [{name, command, status, exitCode?, at?, …}] — status is a stable code
  // 1.45 (stable keys): {status (behind · moved · same-tree — 1.46 — · current), ref, tip (the base's tip now, the refs files; null:
  // unreadable), runTip (the one the run saw), behind (null: git could not count), conflicts, conflictsMore, unknown (null · partial · git),
  // upstream (1.46: null · {ref, beyond} — the record's)} — finish --run's measure
  if (standing) res.baseCheck = standing;
  // 1.41 (stable): [{check, name, value, unit, better, tolerance, verdict (new · within · improved · regressed · unjudged), why, loosened,
  // delta, applied, reference: null | {feature, at (its finished.at), value, unit, better, tolerance}}] · the design's unmeasured names
  if (fm.items.length) res.metrics = fm.items;
  if (fm.unmeasured.length) res.metricsUnmeasured = fm.unmeasured;
  if (recordedChecks) res.recordedChecks = recordedChecks; // the runs this call recorded
  if (doc.ok && doc.pendingRoles) res.pendingRoles = doc.pendingRoles; // the roles each pending phase waits for
  if (opts.includeBody != null ? !!opts.includeBody : !write) res.mergeSummary = mergeSummary;
  return res;
}

// ---------------------------------------------------------------------------
// Metrics & retrospective — derived only from .state.json, .history/ and the artifacts (local, no cost).
// Legacy state never throws: what can't be derived is null.
// ---------------------------------------------------------------------------

// Every gated planning phase in PHASES order — Phase 4 ('tests', the hard gate since 1.13) included; a phase a feature
// doesn't have (or never approved) is null, so a core-only feature is unaffected.
const METRIC_PHASES = ["classification", "requirements", "design", "test-plan", "eval-plan", "tests", "tasks"];
const timeOf = (v) => { if (typeof v !== "string" && typeof v !== "number") return null; const t = new Date(v).getTime(); return Number.isFinite(t) && t > 0 ? t : null; };
const round1 = (x) => Math.round(x * 10) / 10;
const round2 = (x) => Math.round(x * 100) / 100;
const isoOf = (t) => (t == null ? null : new Date(t).toISOString());
// Lead time in hours (never negative: an approximate start may postdate a milestone).
const hoursFrom = (start, t) => (start == null || t == null ? null : round2(Math.max(0, t - start) / 3600000));

function featureMetrics(projectDir, slug, dir, lv) {
  const state = readState(projectDir, slug);
  const tracks = detectTracks(dir);
  const kind = state.kind || "feature";
  const approvals = isRecord(state.approvals) ? state.approvals : {};
  // A state whose shape was refused (readState drops a non-list approvalHistory) can't say how many approvals were
  // made: approvals/rework unknown (null). A missing history is an empty one (createFeature doesn't seed the key).
  const lost = !!state.invalid && !Array.isArray(state.approvalHistory);
  // A role sign-off that didn't complete its phase (`partial`) is no approval: not counted, never a lead time.
  const history = lost ? null : (Array.isArray(state.approvalHistory) ? state.approvalHistory : []).filter((h) => isApprovalRecord(h) && typeof h.phase === "string"); // + no revocation
  // Approvals made before the change history (a feature upgraded mid-flight): the `legacy` records approvePhase seeds,
  // and approved phases with no history entry at all (not re-approved since). Each is counted once (its latest
  // approval — earlier ones were overwritten), so their rework is unknown: `rework` is then a lower bound.
  const unseeded = history ? Object.keys(approvals).filter((ph) => isRecord(approvals[ph]) && !history.some((h) => h.phase === ph)) : [];
  const legacySet = new Set([...(history || []).filter((h) => h.legacy === true).map((h) => h.phase), ...unseeded]);
  const legacyPhases = history ? [...PHASES.filter((ph) => legacySet.has(ph)), ...[...legacySet].filter((ph) => !PHASES.includes(ph))] : null;
  // Start: createdAt (1.13+), else the earliest approval, else the folder's birth/modification time — approximate.
  let created = timeOf(state.createdAt);
  let createdSource = created != null ? "state" : null;
  if (created == null) {
    const seen = [...(history || []).map((h) => timeOf(h.at)), ...Object.values(approvals).map((a) => (isRecord(a) ? timeOf(a.at) : null))].filter((t) => t != null);
    if (seen.length) { created = Math.min(...seen); createdSource = "approval"; }
    else {
      const st = specsStat(dir); // the read gate
      if (st) { created = st.birthtimeMs > 0 ? st.birthtimeMs : st.mtimeMs > 0 ? st.mtimeMs : null; createdSource = created != null ? "filesystem" : null; }
    }
  }
  // First approval of each phase: the history; a phase approved only before 1.13 falls back to its (latest) approval —
  // approximate, like a seeded legacy record (the phase may have been approved earlier).
  // an approval of the SAME content as the phase's previous approval (fingerprint + designFingerprint — a role re-signing,
  // a fast-forward re-run, a revoke then re-approve) changed nothing: no rework. A phase without a fingerprint (tests) counts as before.
  // "the same content" is sameApprovedContent's — a re-approval after a whitespace-only edit (an editor's
  // trailing-whitespace trim: the same wsFingerprint) is no rework either.
  const first = {}, count = {}, lastRec = {};
  for (const h of history || []) {
    const t = timeOf(h.at);
    const fingerprinted = typeof h.fingerprint === "string" && !!h.fingerprint;
    if (!fingerprinted || !sameApprovedContent(h, lastRec[h.phase])) count[h.phase] = (count[h.phase] || 0) + 1;
    if (fingerprinted) lastRec[h.phase] = h;
    if (t != null && (first[h.phase] == null || t < first[h.phase].t)) first[h.phase] = { t, approximate: h.legacy === true };
  }
  for (const [ph, a] of Object.entries(approvals)) {
    const t = isRecord(a) ? timeOf(a.at) : null;
    if (t != null && !first[ph]) first[ph] = { t, approximate: true };
  }
  const leadTime = {};
  for (const ph of METRIC_PHASES) {
    leadTime[ph] = first[ph] ? { at: isoOf(first[ph].t), hours: hoursFrom(created, first[ph].t), ...(first[ph].approximate ? { approximate: true } : {}) } : null;
  }
  // Tasks: the active view (status's). Complete = every task done — when: the latest evidence recorded for them.
  const tasksText = readIfExists(path.join(dir, "tasks.md"));
  const active = parseTasks(activeTasks(tasksText, tracks));
  const done = active.filter((t) => t.done).length;
  const evidence = isRecord(state.evidence) ? state.evidence : {};
  leadTime.complete = null;
  if (active.length && done === active.length) {
    const stamps = [];
    let everyTask = true;
    for (const t of active) {
      const recs = evidenceRecords(evidence[String(t.number)]);
      if (!recs.length) everyTask = false;
      for (const r of recs) for (const k of ["at", "noteAt"]) { const x = timeOf(r[k]); if (x != null) stamps.push(x); }
    }
    let t = stamps.length ? Math.max(...stamps) : null;
    if (t == null) { const st = specsStat(path.join(dir, "tasks.md")); if (st) t = st.mtimeMs; }
    if (t != null) leadTime.complete = { at: isoOf(t), hours: hoursFrom(created, t), ...(!stamps.length || !everyTask ? { approximate: true } : {}) };
  }
  // Finished, when recorded: the earliest of the execution phase's first approval (gated on spec_finish's readiness since
  // a forced one is counted in forcedApprovals) and the finish spec_finish {write} records on a READY feature
  // (state.finished.at; finishedAt: an older spelling).
  const finishes = [first.execution ? first.execution.t : null, isRecord(state.finished) ? timeOf(state.finished.at) : null, timeOf(state.finishedAt)].filter((t) => t != null);
  const fin = finishes.length ? Math.min(...finishes) : null;
  leadTime.finished = fin != null ? { at: isoOf(fin), hours: hoursFrom(created, fin) } : null;
  // 1.46 (TRUST T2) the execution time: the tasks phase's first approval to the finish — its own duration per feature, so the project
  // takes the median of the durations (never the difference of two lead times' medians). null when either end is missing or the
  // finish precedes the tasks approval (a legacy / imported state: never a 0); approximate when either end is — a legacy tasks
  // approval, or a finish read only from an approximate execution approval.
  const finExact = [first.execution && !first.execution.approximate ? first.execution.t : null, isRecord(state.finished) ? timeOf(state.finished.at) : null, timeOf(state.finishedAt)];
  const executionTime = first.tasks && fin != null && fin >= first.tasks.t
    ? { hours: hoursFrom(first.tasks.t, fin), ...(first.tasks.approximate || !finExact.includes(fin) ? { approximate: true } : {}) } : null;
  // Rework: approvals of a phase beyond its first (history only — a pre-1.13 approval replaced its predecessor).
  // Nothing but legacy approvals (none made under the history): unknown, not 0.
  const known = history && (history.some((h) => h.legacy !== true) || !legacyPhases.length);
  const reworkByPhase = known ? Object.fromEntries(Object.entries(count).filter(([, n]) => n > 1).map(([ph, n]) => [ph, n - 1])) : null;
  const rework = reworkByPhase ? Object.values(reworkByPhase).reduce((s, n) => s + n, 0) : null;
  const forcedApprovals = history ? history.filter((h) => h.forced === true).length + unseeded.filter((ph) => approvals[ph].forced === true).length
    : Object.values(approvals).filter((a) => isRecord(a) && a.forced === true).length;
  // Evidence pass rate: passing runs / all recorded runs (evidence[n].history; a v1.12 record is its own single run).
  // The evidence gate's rules: a pass is {command, exitCode: 0} — a bare {exitCode: 0} (v1.12) proves nothing, so it
  // is no run at all — while any non-zero exit code is a failed run (the gate's failed-run), with or without a command.
  const exitOf = (h) => (h.exitCode == null ? null : Number(h.exitCode));
  // an _Expect: fail_ run (expected: "fail") passes when it FAILED as expected — its red run met the expectation.
  const isPass = (h) => !!h.command && (h.expected === "fail" ? isRedRun({ ...h, exitCode: exitOf(h) }) : exitOf(h) === 0);
  const isRun = (h) => isPass(h) || (exitOf(h) != null && (exitOf(h) !== 0 || (h.expected === "fail" && !!h.command))); // an unexpected pass is a failed run
  let runs = 0, passing = 0;
  for (const slot of Object.values(evidence)) {
    for (const r of evidenceRecords(slot)) {
      const list = (Array.isArray(r.history) && r.history.length ? r.history.filter(isRecord) : [r]).filter(isRun);
      runs += list.length;
      passing += list.filter(isPass).length;
    }
  }
  // 1.36 the fast check: each task's latest tick that recorded it (`fast` on its run — completeTask's) — its runs / clean runs since
  // the tick before, and whether it was clean on the final code. Per feature only: the project log's runs are every feature's.
  // 1.36 review 1 (FC-9 / INT-7): only a task ticked NOW (an undone tick is no tick), never an `unknown` one (no harness log —
  // an MCP-only client: the engine could not see the check, which is no tick without a clean run).
  const fast = { runs: 0, clean: 0, ticks: 0, ticksClean: 0, check: null, at: -Infinity };
  const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0); // a hand-edited count reads 0
  const tickedNow = new Set(active.filter((t) => t.done).map((t) => String(t.number)));
  for (const [n, slot] of Object.entries(evidence)) {
    if (!tickedNow.has(n)) continue;
    for (const r of evidenceRecords(slot)) {
      const s = [r, ...(Array.isArray(r.history) ? r.history.filter(isRecord).slice().reverse() : [])].find((h) => isRecord(h.fast));
      if (!s || s.fast.status === "unknown") continue;
      fast.ticks++;
      if (s.fast.status === "clean") fast.ticksClean++;
      fast.runs += nat(s.fast.runs);
      fast.clean += Math.min(nat(s.fast.clean), nat(s.fast.runs));
      const t = timeOf(s.at);
      if (typeof s.fast.check === "string" && (fast.check === null || (t != null && t > fast.at))) { fast.check = s.fast.check; fast.at = t == null ? fast.at : t; }
    }
  }
  // 1.45 (TRUST T1) the first pass: each task ticked NOW, its latest record carrying `review` (completeTask's — the rounds its ledger
  // stated at the tick, ledgerReview; never a caller's) — rounds a safe integer 0–99, else unreported (never nat(): a hand-edited
  // count is no 0). null: no ticked task carries one ("no data", never 0); rate / perTask null with no stated task.
  const rv = { tasks: 0, firstPass: 0, rounds: 0, unreported: 0, any: false };
  for (const [n, slot] of Object.entries(evidence)) {
    if (!tickedNow.has(n)) continue;
    for (const r of evidenceRecords(slot)) {
      const s = [r, ...(Array.isArray(r.history) ? r.history.filter(isRecord).slice().reverse() : [])].find((h) => isRecord(h.review));
      if (!s) continue;
      rv.any = true;
      const k = s.review.rounds;
      if (!(Number.isSafeInteger(k) && k >= 0 && k <= 99)) { rv.unreported++; continue; }
      rv.tasks++;
      rv.rounds += k;
      if (k === 0) rv.firstPass++;
    }
  }
  const review = rv.any ? { source: "ledger", tasks: rv.tasks, firstPass: rv.firstPass, rate: rv.tasks ? round1((rv.firstPass / rv.tasks) * 100) : null,
    rounds: rv.rounds, perTask: rv.tasks ? round2(rv.rounds / rv.tasks) : null, unreported: rv.unreported } : null;
  const changes = (state.changes || []).filter(isRecord);
  const reopened = changes.flatMap((c) => (Array.isArray(c.reopened) ? c.reopened : []));
  const openClarifications = chainArtifacts(dir, tracks, kind).reduce((s, a) => s + clarificationMarkers(readIfExists(path.join(dir, a.file)) || "").length, 0);
  const res = {
    feature: slug, kind, tracks: trackLabel(tracks), phase: detectPhase(dir, tracks),
    createdAt: isoOf(created), createdAtApproximate: createdSource !== "state", createdAtSource: createdSource,
    leadTime,
    executionTime, // 1.46 (stable): {hours, approximate?} | null
    approvalsTotal: history ? history.length + unseeded.length : null,
    rework, reworkByPhase, reworkLowerBound: rework != null && legacyPhases.length > 0, legacyPhases, forcedApprovals,
    batchApprovals: history ? history.filter((h) => h.batch === true).length : null, // approvals made by a fast-forward
    // approvals revoked (spec_approve {revoke} — a withdrawn role sign-off is none) and ticks undone (spec_complete_task {undo})
    revokedApprovals: lost ? null : (Array.isArray(state.approvalHistory) ? state.approvalHistory : []).filter((h) => isRecord(h) && h.revoked === true && h.partial !== true).length,
    untickedTasks: Array.isArray(state.unticks) ? state.unticks.length : 0,
    changeRequests: changes.length, reopenedTasks: reopened.length, reopenedTasksUnique: new Set(reopened).size,
    evidence: { runs, passing, passRate: runs ? round1((passing / runs) * 100) : null },
    // 1.36 (stable): null — no tick recorded the fast check (none set, or none since)
    fastCheck: fast.ticks ? { check: fast.check, runs: fast.runs, clean: fast.clean, cleanRate: fast.runs ? round1((fast.clean / fast.runs) * 100) : null,
      ticks: fast.ticks, ticksClean: fast.ticksClean } : null,
    // 1.45 (stable): {source: "ledger", tasks, firstPass, rate, rounds, perTask, unreported} | null — the controller's stated number
    review,
    tasks: { done, total: active.length },
    openClarifications,
  };
  // 1.41: the feature's lessons {total, open, byCause, unread} — only when it has one (lv: the project walk's read of this folder)
  const lessons = lessonCounts(lv === undefined ? lessonView(dir) : lv);
  if (lessons) res.lessons = lessons;
  if (state.invalid) res.warning = state.invalid; // the valid parts were used
  return res;
}

// avg / median of the numbers in a list (nulls = unknown, skipped).
function stats(values) {
  const v = values.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return { n: 0, avg: null, median: null };
  const mid = Math.floor(v.length / 2);
  return { n: v.length, avg: round2(v.reduce((s, x) => s + x, 0) / v.length), median: round2(v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2) };
}

// spec_metrics {name?, write?} / `dev-spec metrics [feature] [--write]`: one feature's metrics, or the project's (every
// feature + averages/medians). write (a feature only) creates .specs/<f>/retro.md from a localized template pre-filled
// with the metrics — create-only, never overwritten.
function metrics(projectDir, name, opts = {}) {
  const write = opts.write === true;
  if (name != null && String(name).trim() !== "") {
    const f = existingFeature(projectDir, name);
    if (!f.ok) return { ok: false, error: f.error, code: f.code };
    const lng = featureLang(projectDir, f.slug);
    const M = i18n.msg(lng).metrics;
    const res = { ok: true, scope: "feature", lang: lng, ...featureMetrics(projectDir, f.slug, f.dir) };
    res.velocity = featureVelocity(projectDir, f.slug, opts); // points / working day over the forecast window
    if (write) {
      const file = path.join(f.dir, "retro.md");
      const rel = path.relative(projectDir, file).split(path.sep).join("/");
      const lessonList = res.lessons ? lessonView(f.dir, { text: true }) : null; // 1.41: one line per lesson in the amendments section
      const written = writeIfAbsent(file, i18n.portableCli(M.retro(res, { dur: fmtHours, today: today(), day: dayOf, lessons: lessonList })));
      res.retro = { path: rel, written };
      res.note = written ? M.retroWritten(rel) : M.retroExists(rel);
    }
    // 1.45 (TRUST T3) a finished feature: the reverts after its finish that changed its baseline files (opts.git: the CLI's; null + a note
    // over MCP or without a repository) — added after the retro, which never reads it
    const fr = featureReverts(projectDir, { slug: f.slug, dir: f.dir, archived: false }, readState(projectDir, f.slug), opts.git, lng);
    if (fr) Object.assign(res, fr);
    return res;
  }
  const lng = projectLang(projectDir);
  if (write) return { ok: false, error: i18n.msg(lng).metrics.writeNeedsName };
  const list = listFeatures(projectDir);
  // 1.41: the project blocks — ONE walk of every feature folder, ACTIVE and ARCHIVED, its state read once (the read cache serves the
  // features' own reads below it); the lessons block's read of an active folder (its decisions.md) is handed on to that feature's metrics
  const blocks = metricsBlocks(projectDir, lng, opts.git);
  walkFeatureStates(projectDir, blocks.map((b) => b.visit));
  const lessonsRead = blocks.find((b) => b.key === "lessons");
  const features = list.features.map((x) => { const d = path.join(list.specsDir, x.name); return featureMetrics(projectDir, x.name, d, lessonsRead.viewOf(d)); });
  const col = (fn) => features.map(fn);
  const aggregates = {
    leadTimeHours: Object.fromEntries([...METRIC_PHASES, "complete", "finished"].map((ph) => [ph, stats(col((m) => (m.leadTime[ph] ? m.leadTime[ph].hours : null)))])),
    executionHours: stats(col((m) => (m.executionTime ? m.executionTime.hours : null))), // 1.46 T2: over the durations
    rework: stats(col((m) => m.rework)),
    forcedApprovals: stats(col((m) => m.forcedApprovals)),
    changeRequests: stats(col((m) => m.changeRequests)),
    reopenedTasks: stats(col((m) => m.reopenedTasks)),
    evidencePassRate: stats(col((m) => m.evidence.passRate)),
    firstPassRate: stats(col((m) => (m.review ? m.review.rate : null))), // 1.45: over the features with a stated task
    tasksDone: stats(col((m) => m.tasks.done)),
    tasksTotal: stats(col((m) => m.tasks.total)),
    openClarifications: stats(col((m) => m.openClarifications)),
  };
  const sum = (fn) => features.reduce((s, m) => s + (fn(m) || 0), 0);
  const runs = sum((m) => m.evidence.runs), passing = sum((m) => m.evidence.passing);
  const totals = { features: features.length, tasksDone: sum((m) => m.tasks.done), tasksTotal: sum((m) => m.tasks.total), forcedApprovals: sum((m) => m.forcedApprovals),
    batchApprovals: sum((m) => m.batchApprovals), // 1.14 B3
    changeRequests: sum((m) => m.changeRequests), reopenedTasks: sum((m) => m.reopenedTasks), openClarifications: sum((m) => m.openClarifications),
    evidenceRuns: runs, evidencePassing: passing, evidencePassRate: runs ? round1((passing / runs) * 100) : null,
    // 1.36: the code-task ticks that recorded the fast check, and those clean on the final code — counted per tick, never twice
    // (no project run sums: every feature's tick window reads the same project log)
    fastTicks: sum((m) => m.fastCheck && m.fastCheck.ticks), fastTicksClean: sum((m) => m.fastCheck && m.fastCheck.ticksClean) };
  // 1.45 (TRUST T1) the first pass over every feature's stated tasks — sum-based (a feature with one task weighs one task); null rates at 0
  const rvTasks = sum((m) => m.review && m.review.tasks), rvFirst = sum((m) => m.review && m.review.firstPass), rvRounds = sum((m) => m.review && m.review.rounds);
  Object.assign(totals, { reviewTasks: rvTasks, firstPassTasks: rvFirst, firstPassRate: rvTasks ? round1((rvFirst / rvTasks) * 100) : null, reviewRounds: rvRounds,
    roundsPerTask: rvTasks ? round2(rvRounds / rvTasks) : null, reviewUnreported: sum((m) => m.review && m.review.unreported) });
  // the project velocity (every feature's completions: the roadmap forecasts' rate — the archived ones' too)
  const now = (opts.now != null && timeOf(opts.now)) || Date.now();
  const velocity = velocityOf(list.features.flatMap((x) => forecastInput(projectDir, x.name).completions).concat(archivedCompletions(projectDir, now, opts.now != null)), now);
  // 1.41 the friction budget (project-level, never per feature): each project check's measured time against its steering/tech.md
  // budget — null with no budget, no unreadable budget line and no measured run (friction.js frictionStatus)
  // 1.42 the plugin subagents' cost (project-level like friction, never per feature): per role, the dispatches, turns, tool calls and
  // tokens the observe hook counted from their transcripts — null with no record (agents.js agentCosts; Claude Code only)
  const res = { ok: true, scope: "project", lang: lng, specsDir: list.specsDir, features, aggregates, totals, velocity, friction: frictionStatus(projectDir, lng),
    agents: agentCosts(projectDir) };
  // (a `fields` block sets its keys whatever they hold — reverts: null + revertsNote is an answer, never a missing key)
  for (const b of blocks) { const v = b.result(); if (b.fields) Object.assign(res, v); else if (v != null) res[b.key] = v; }
  return res;
}
// spec_metrics' project blocks (1.41): each { key, visit(fd {slug, dir, archived}, state), result() → the value of `key` in the
// project result, or null (no key) } — fed by ONE walk of every feature folder (metric.js walkFeatureStates: active, then archived,
// each state read once; none of them writes), made BEFORE the features' own metrics (the lessons block hands each active folder's
// read on to them — viewOf). M: `measured` (each METRIC reading across finishes); L: `lessons` (decisions.js lessonsBlock: every
// folder's lessons, `repeated`); R (1.45): `reverts` + `revertsNote` (metric.js revertsBlock: git's revert lines against the folders'
// finishes — git: the CLI's revertFacts, undefined over MCP; a `fields` block). A block of another concern is one more entry here, built
// by its own module (its lines: metricsLines, after measured's).
function metricsBlocks(projectDir, lng, git) {
  return [measuredBlock(projectDir, lng), lessonsBlock(projectDir, lng), revertsBlock(projectDir, git, lng)];
}

// 0.5 → "30m", 5 → "5h", 60 → "2.5d" (same units in EN/PT/ES); null → "—".
function fmtHours(h) {
  if (h == null) return "—";
  if (h < 1) return Math.round(h * 60) + "m";
  if (h < 48) return round1(h) + "h";
  return round1(h / 24) + "d";
}

// (1.41) the lessons lines of spec_metrics (a feature's or the project's block; none without lessons): the count by cause, the unread
// ones, the folders not read, then one line per repeated (cause, target) — the project's.
function lessonsLines(l, M) {
  if (!l) return [];
  const by = Object.entries(l.byCause).map(([c, n]) => c + " " + n).join(" · ");
  const unread = l.unread.map((u) => (typeof u === "string" ? u : (u.archived ? "_archive/" : "") + u.feature + " " + u.id));
  return [M.lessonsLine(l.total, l.open, by), ...(unread.length ? [M.lessonsUnread(unread.join(", "))] : []), ...(l.truncated ? [M.lessonsTruncated(l.truncated)] : []),
    ...(l.repeated || []).map((g) => M.lessonsRepeated(g.cause, g.target, g.features.join(", "), g.lessons))];
}
// Human-readable spec_metrics (CLI), in the feature's / project's language.
function metricsLines(r) {
  const M = i18n.msg(r.lang).metrics;
  const leads = (m) => [...METRIC_PHASES, "complete", "finished"].filter((ph) => m.leadTime[ph]).map((ph) => `${M.phase[ph] || ph} ${fmtHours(m.leadTime[ph].hours)}`);
  const pass = (e) => (e.runs ? `${e.passRate}%` : "—");
  if (r.scope === "feature") {
    const out = [M.head(r.feature, r.tracks, dayOf(r.createdAt) || M.unknown, r.createdAtApproximate ? M.source[r.createdAtSource] || M.unknown : null)];
    const l = leads(r);
    out.push(l.length ? M.leadTimes(l.join(" · ")) : M.noLeadTimes);
    if (r.executionTime) out.push(M.execution(fmtHours(r.executionTime.hours), !!r.executionTime.approximate)); // 1.46 T2
    const byPhase = r.reworkByPhase ? Object.entries(r.reworkByPhase).map(([ph, n]) => `${M.phase[ph] || ph} ${n}`).join(", ") : "";
    out.push(r.rework == null ? M.reworkUnknown(r.forcedApprovals)
      : r.reworkLowerBound ? M.reworkPartial(r.approvalsTotal, r.rework, byPhase, r.forcedApprovals, r.legacyPhases.map((ph) => M.phase[ph] || ph).join(", "))
        : M.rework(r.approvalsTotal, r.rework, byPhase, r.forcedApprovals));
    if (r.batchApprovals) out.push(i18n.msg(r.lang).governance.batch(r.batchApprovals)); // 1.14 B3
    out.push(M.changes(r.changeRequests, r.reopenedTasks));
    out.push(r.evidence.runs ? M.evidence(r.evidence.passRate, r.evidence.passing, r.evidence.runs) : M.noRuns);
    const fc = r.fastCheck; // 1.36
    if (fc) out.push(i18n.msg(r.lang).fastCheck.metrics(fc.check, fc.runs, fc.clean, fc.cleanRate, fc.ticks, fc.ticksClean));
    const rv = r.review; // 1.45: the first pass, as the ledger states it — "no data" said, never a 0
    out.push(rv && rv.tasks ? M.review(rv.firstPass, rv.tasks, rv.rate, rv.perTask, rv.unreported) : M.noReview(rv ? rv.unreported : 0));
    out.push(M.tasks(r.tasks.done, r.tasks.total, r.openClarifications));
    out.push(...lessonsLines(r.lessons, M)); // 1.41
    out.push(...revertsLines(r, r.lang)); // 1.45: a finished feature only
    if (r.velocity) out.push(i18n.msg(r.lang).forecast.metricsVelocity(r.velocity)); // 1.14 B4
    if (r.warning) out.push("  ⚠ " + r.warning);
    if (r.note) out.push(r.note);
    return out;
  }
  // 1.41: no active feature — the project blocks still print (an archived folder's lessons and readings; the JSON carries them)
  if (!r.features.length) return [M.noFeatures(r.specsDir), ...lessonsLines(r.lessons, M), ...frictionLines(r.friction, r.lang), ...agentLines(r.agents, r.lang), ...revertsLines(r, r.lang), ...measuredLines(r.measured, r.lang)];
  const out = [M.projectHead(r.features.length)];
  const w = Math.min(28, Math.max(8, ...r.features.map((m) => m.feature.length)));
  for (const m of r.features) {
    out.push("  " + m.feature.padEnd(w) + "  " + M.row(dayOf(m.createdAt) || "—", fmtHours(m.leadTime.complete && m.leadTime.complete.hours),
      m.rework == null ? "—" : m.rework + (m.reworkLowerBound ? "+" : ""), m.forcedApprovals, m.changeRequests, pass(m.evidence), `${m.tasks.done}/${m.tasks.total}`));
  }
  const A = r.aggregates;
  const num = (v, unit = "") => (v == null ? "—" : v + unit);
  for (const k of ["avg", "median"]) { // no tasks column here: an average "0.33/2" says less than the totals line
    out.push("  " + M[k].padEnd(w) + "  " + M.row("", fmtHours(A.leadTimeHours.complete[k]), num(A.rework[k]), num(A.forcedApprovals[k]),
      num(A.changeRequests[k]), num(A.evidencePassRate[k], "%"), null));
  }
  const reqLead = A.leadTimeHours.requirements, desLead = A.leadTimeHours.design, taskLead = A.leadTimeHours.tasks;
  const leadList = [["requirements", reqLead], ["design", desLead], ["tasks", taskLead]].filter(([, s]) => s.n).map(([ph, s]) => `${M.phase[ph]} ${fmtHours(s.median)}`);
  if (leadList.length) out.push(M.medianLeads(leadList.join(" · ")));
  // (1.46 T2: the execution time's median — the median of each feature's own duration, from the tasks approval: a line of its own,
  // never under the lead times' "from creation" head — fix round 1, R1-FINISH-05)
  if (A.executionHours && A.executionHours.n) out.push(M.medianExecution(fmtHours(A.executionHours.median)));
  out.push(M.totals(r.totals.tasksDone, r.totals.tasksTotal, r.totals.evidenceRuns ? `${r.totals.evidencePassRate}%` : "—", r.totals.evidenceRuns, r.totals.changeRequests, r.totals.reopenedTasks));
  if (r.totals.fastTicks) out.push(i18n.msg(r.lang).fastCheck.metricsTotals(r.totals.fastTicks, r.totals.fastTicksClean)); // 1.36
  const T = r.totals; // 1.45 the first pass over every feature's stated tasks
  out.push(T.reviewTasks ? M.reviewTotals(T.firstPassTasks, T.reviewTasks, T.firstPassRate, T.roundsPerTask, T.reviewUnreported) : M.noReviewTotals(T.reviewUnreported));
  out.push(...lessonsLines(r.lessons, M)); // 1.41: every feature folder's, archived ones too
  if (r.velocity) out.push(i18n.msg(r.lang).forecast.metricsVelocity(r.velocity)); // 1.14 B4
  out.push(...frictionLines(r.friction, r.lang)); // 1.41 the friction budget
  out.push(...agentLines(r.agents, r.lang)); // 1.42 the plugin subagents' cost
  out.push(...revertsLines(r, r.lang)); // 1.45: reverts after a finish (git — the CLI's)
  out.push(...measuredLines(r.measured, r.lang)); // 1.41: each METRIC reading across finishes (the creep view) — the last lines
  return out;
}

// ---------------------------------------------------------------------------
// Feature lifecycle — remove / rename / archive (keeps roadmap.json deps consistent)
// ---------------------------------------------------------------------------

// Drop a feature slug from roadmap.json: its own entry and any dependsOn that referenced it.
// archived: an archive — the feature moves to its milestones' `archived` list instead of leaving them (a remove
// drops it; a rename renames it). → milestonesFollow's { changed, invalid }.
function pruneRoadmapRefs(projectDir, slug, renameTo, archived) {
  return withRoadmapLock(projectDir, () => pruneRoadmapRefsLocked(projectDir, slug, renameTo, archived), (b) => { throw new Error(roadmapBusyResult(projectDir, b).error); });
}
// A lifecycle result's milestone fields: milestonesUpdated (the names changed) and milestonesInvalid ({ count, names, notList? }
// — stored entries left as they are).
const milestoneResult = (ms) => ({ ...(ms && ms.changed.length ? { milestonesUpdated: ms.changed } : {}), ...(ms && ms.invalid ? { milestonesInvalid: ms.invalid } : {}) });
function pruneRoadmapRefsLocked(projectDir, slug, renameTo, archived) {
  const rm = readRoadmap(projectDir);
  if (!rm || !rm.features) return { changed: [], invalid: null };
  if (renameTo) {
    if (rm.features[slug]) { rm.features[renameTo] = rm.features[slug]; delete rm.features[slug]; }
  } else {
    delete rm.features[slug];
  }
  for (const k of Object.keys(rm.features)) {
    const dep = rm.features[k].dependsOn;
    if (!Array.isArray(dep)) continue;
    rm.features[k].dependsOn = renameTo ? dep.map((d) => (d === slug ? renameTo : d)) : dep.filter((d) => d !== slug);
  }
  const milestones = milestonesFollow(rm, slug, renameTo ? "rename" : archived ? "archive" : "remove", renameTo); // 1.16 E3
  writeRoadmap(projectDir, rm);
  return milestones;
}

// remove / archive / rename / restore: the folder's lock (withMoveLock), then the roadmap lock around the move and the
// roadmap.json prune, the feature re-resolved under them (it may have moved meanwhile); the ROADMAP.md refresh after both.
// opts.preview (the MCP server only, never a tool argument): {fingerprint} of removePreview, the folder the user was asked
// about over elicitation; another folder under that name now, or the same one edited since, is refused (changedSincePreview).
function removeFeature(projectDir, name, opts = {}) {
  const f = existingFeature(projectDir, name);
  if (!f.ok && !f.linked) return { ok: false, error: f.error, code: f.code }; // a linked folder (1.41.1 feature-linked): below
  sweepTombstones(f.root);
  // a feature folder that is a LINK (a symbolic link, a junction): only the link goes — the folder it points at and
  // its files stay — under the roadmap lock alone: the feature lock would be created THROUGH the link (it was: a .lock left in the
  // target), and the write gate refuses that lock anyway.
  if (isLinkEntry(f.dir)) {
    const lr = withRoadmapLock(projectDir, () => removeLinkedFeatureLocked(projectDir, name, opts));
    if (lr.ok) maybeRefreshRoadmap(projectDir);
    return lr;
  }
  const res = withMoveLock(projectDir, f.dir, f.slug, null, () => withRoadmapLock(projectDir, () => removeFeatureLocked(projectDir, name, opts)));
  if (res.ok) maybeRefreshRoadmap(projectDir);
  return res;
}
// Is p a symbolic link / junction (lstat — never followed)?
function isLinkEntry(p) {
  try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; }
}
function removeLinkedFeatureLocked(projectDir, name, opts = {}) {
  const f = existingFeature(projectDir, name);
  if (!f.ok && !f.linked) return { ok: false, error: f.error, code: f.code };
  const { slug, dir } = f;
  const bad = roadmapError(projectDir);
  if (bad) return { ok: false, error: bad };
  if (!isLinkEntry(dir)) return { ok: false, busy: true, error: errs(projectDir, slug).featureBusy(slug) }; // replaced meanwhile: ask again
  if (opts.preview && typeof opts.preview.fingerprint === "string" && featureFolderFingerprint(dir) !== opts.preview.fingerprint) {
    return { ok: false, changedSincePreview: true, code: "changed-since-preview", feature: slug,
      error: i18n.msg(featureLang(projectDir, slug)).featureOps.removeChangedSincePreview(slug) };
  }
  invalidateReadCache(); // a folder entry removed: the per-call read cache can't follow it
  removeLinkEntry(dir); // the link alone — never what it points at
  const ms = pruneRoadmapRefs(projectDir, slug);
  return { ok: true, action: "remove", feature: slug, link: true, ...milestoneResult(ms) };
}
// The folder a remove would delete, as one sha1: its identity (device + inode / file ID + birth time — kept across a rename, so
// another feature renamed into this name differs) and every entry under it (relative path, size, mtime; lstat — a link is one
// entry, never followed; the feature's own .lock left out: the remove holds it). null when the folder can't be read. A feature
// folder that is itself a link: the link's identity and its target — what a remove deletes.
function featureFolderFingerprint(dir) {
  let st;
  try { st = fs.lstatSync(dir); } catch { return null; }
  if (st.isSymbolicLink()) {
    let to = "";
    try { to = fs.readlinkSync(dir); } catch { /* unreadable: the identity alone */ }
    return require("crypto").createHash("sha1").update(`link ${st.dev} ${st.ino} ${Math.floor(st.birthtimeMs)} ${to}`).digest("hex");
  }
  const rows = [`dir ${st.dev} ${st.ino} ${Math.floor(st.birthtimeMs)}`];
  const walk = (d, rel) => {
    for (const e of safeReaddir(d).sort()) {
      if (!rel && e === ".lock") continue;
      const r = rel ? rel + "/" + e : e;
      let s;
      try { s = fs.lstatSync(path.join(d, e)); } catch { continue; }
      if (s.isDirectory() && !s.isSymbolicLink()) { rows.push("d " + r); walk(path.join(d, e), r); }
      else rows.push((s.isSymbolicLink() ? "l " : "f ") + r + " " + s.size + " " + Math.floor(s.mtimeMs));
    }
  };
  walk(dir, "");
  return require("crypto").createHash("sha1").update(rows.join("\n")).digest("hex");
}
// A feature folder is removed in two steps: renamed to a dot TOMBSTONE (`.specs/.removing-<slug>-<token>/`, its .lock
// inside), then deleted there. fs.rmSync of the folder in place deleted its .lock early while the folder still existed: a
// waiter created a fresh lock in the half-deleted folder, got it, wrote into it — and the removed feature came back
// (.state.json, .history/) after an ok remove. Renamed first, the old path is gone at once: a waiter's lock create answers
// ENOENT and its re-resolve answers "not found". Dot folders are never features (list, roadmap, catalog, drift, hooks skip
// them) and the maintained .specs/.gitignore ignores `.removing-*/`; a tombstone left by a failed delete (a file held open on
// Windows) is swept by the next remove.
const TOMBSTONE_PREFIX = ".removing-";
const TOMBSTONE_SWEEP_AGE_MS = 60 * 1000; // younger: another process may still be deleting it
function sweepTombstones(root) {
  for (const n of safeReaddir(root)) {
    if (!n.startsWith(TOMBSTONE_PREFIX)) continue;
    const p = path.join(root, n);
    try {
      if (Date.now() - fs.lstatSync(p).mtimeMs < TOMBSTONE_SWEEP_AGE_MS) continue; // its own age: a link is never followed
      fs.rmSync(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 20 });
    } catch { /* best-effort: still held open — the next remove tries again */ }
  }
}
function removeFeatureLocked(projectDir, name, opts = {}) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  const { slug, dir, root } = f;
  const bad = roadmapError(projectDir);
  if (bad) return { ok: false, error: bad };
  // Under the folder's lock, so nothing changes it between this check and the move.
  if (opts.preview && typeof opts.preview.fingerprint === "string" && featureFolderFingerprint(dir) !== opts.preview.fingerprint) {
    return { ok: false, changedSincePreview: true, code: "changed-since-preview", feature: slug,
      error: i18n.msg(featureLang(projectDir, slug)).featureOps.removeChangedSincePreview(slug) };
  }
  invalidateReadCache(); // a folder moved or removed: the per-call read cache can't follow it
  const tomb = path.join(root, TOMBSTONE_PREFIX + slug + "-" + require("crypto").randomBytes(4).toString("hex"));
  const inUse = moveDirOrBusy(projectDir, slug, dir, tomb); // the folder (and its .lock, ours) leaves the feature path at once
  if (inUse) return inUse;
  try { fs.rmSync(tomb, { recursive: true, force: true, maxRetries: 3, retryDelay: 20 }); } catch { /* left as a tombstone: swept later */ }
  const ms = pruneRoadmapRefs(projectDir, slug);
  return { ok: true, action: "remove", feature: slug, ...milestoneResult(ms) }; // dropped from its milestones
}

function archiveFeature(projectDir, name) {
  const f = existingFeature(projectDir, name);
  if (!f.ok && !f.linked) return { ok: false, error: f.error, code: f.code }; // linked: the lock's refusal (withMoveLock)
  const res = withMoveLock(projectDir, f.dir, f.slug, null, (moved) => withRoadmapLock(projectDir, () => archiveFeatureLocked(projectDir, name, moved)));
  if (res.ok) maybeRefreshRoadmap(projectDir);
  return res;
}
function archiveFeatureLocked(projectDir, name, moved) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  const { slug, dir, root } = f;
  const bad = roadmapError(projectDir);
  if (bad) return { ok: false, error: bad };
  // restore needs what the prune below removes: it is recorded in the feature's own .state.json (a broken one is
  // refused like in every mutator — never rewritten).
  const state = readState(projectDir, slug);
  if (state.invalid) return { ok: false, error: state.invalid };
  const archRoot = path.join(root, "_archive");
  ensureDir(archRoot);
  const dest = path.join(archRoot, slug);
  if (entryAt(dest)) return { ok: false, error: errs(projectDir).alreadyArchived(slug) }; // an entry there, a link included, is taken
  const record = { at: new Date().toISOString(), ...archiveRecord(readRoadmap(projectDir), slug) };
  // What the prune does to the roadmap, said out loud: every feature that depended on this one stops being blocked by it —
  // silently turning a blocked feature into a ready one when the archived work was never finished (roadmap's rule: a dep
  // is met at 100%). Measured before the move, in the feature's own language.
  const tracks = detectTracks(dir);
  const tasks = parseTasks(activeTasks(readIfExists(path.join(dir, "tasks.md")), tracks));
  const percent = featurePercent(detectPhase(dir, tracks), tasks.filter((t) => t.done).length, tasks.length, featureFlow(dir)); // + the flow
  const R = i18n.msg(featureLang(projectDir, slug)).restore;
  invalidateReadCache(); // a folder moved or removed: the per-call read cache can't follow it
  const inUse = moveDirOrBusy(projectDir, slug, dir, dest);
  if (inUse) return inUse;
  moved(dest); // the lock went with the folder: released there once the archive is done
  writeFileAtomic(statePath(dest), JSON.stringify({ ...state, archived: record }, null, 2) + "\n");
  const ms = pruneRoadmapRefs(projectDir, slug, undefined, true); // archived features leave the active roadmap (milestones: → archived)
  const res = { ok: true, action: "archive", feature: slug, dest: path.join("_archive", slug), dependentsPruned: record.dependents.map((d) => d.feature) };
  Object.assign(res, milestoneResult(ms)); // 1.16 E3
  if (res.dependentsPruned.length) {
    const list = res.dependentsPruned.join(", ");
    if (percent < 100) res.incompleteDependency = true; // stable: those features now read as unblocked, the work isn't done
    res.note = percent < 100 ? R.prunedIncomplete(slug, percent, list) : R.prunedDependents(list);
  }
  return res;
}

function renameFeature(projectDir, name, newName) {
  if (newName == null || !String(newName).trim()) return { ok: false, error: errs(projectDir).renameNeedsName };
  const from = existingFeature(projectDir, name);
  if (!from.ok && !from.linked) return { ok: false, error: from.error, code: from.code }; // linked: the lock's refusal
  const res = withMoveLock(projectDir, from.dir, from.slug, null, (moved) => withRoadmapLock(projectDir, () => renameFeatureLocked(projectDir, name, newName, moved)));
  if (res.ok) maybeRefreshRoadmap(projectDir);
  return res;
}
function renameFeatureLocked(projectDir, name, newName, moved) {
  const from = existingFeature(projectDir, name);
  if (!from.ok) return { ok: false, error: from.error, code: from.code };
  const to = resolveFeature(projectDir, newName);
  if (!to.ok) return { ok: false, error: to.error, code: to.code };
  const oldSlug = from.slug;
  const newSlug = to.slug;
  if (newSlug === oldSlug) return { ok: false, error: errs(projectDir).sameSlug };
  const oldDir = from.dir;
  const newDir = to.dir;
  if (entryAt(newDir)) return { ok: false, error: errs(projectDir).alreadyExists(newSlug) }; // a link there is taken (a dangling one too)
  // never onto an ARCHIVED feature's slug: the two could then neither be archived (alreadyArchived) nor restored
  // (activeExists) without another rename — and the archived records naming that slug would read as this feature.
  if (entryAt(path.join(to.root, "_archive", newSlug))) return { ok: false, archivedName: true, error: errs(projectDir).renameArchived(newSlug) };
  const bad = roadmapError(projectDir);
  if (bad) return { ok: false, error: bad };
  // Every other reference to the feature follows it — planned while the old folder still resolves, written after the move.
  const plan = renamePlan(projectDir, oldDir, oldSlug, newSlug);
  if (plan.error) return { ok: false, error: plan.error };
  invalidateReadCache(); // a folder moved or removed: the per-call read cache can't follow it
  const inUse = moveDirOrBusy(projectDir, oldSlug, oldDir, newDir);
  if (inUse) return inUse;
  moved(newDir); // the lock went with the folder: released there once the rename is done
  const ms = pruneRoadmapRefs(projectDir, oldSlug, newSlug);
  for (const s of plan.supersedes) writeFileAtomic(s.file, s.text);
  for (const r of plan.records) writeFileAtomic(r.file, JSON.stringify(r.state, null, 2) + "\n");
  const origins = renameRegistryOrigin(to.root, oldSlug, newSlug); // 1.35: the design-system registry's `_From: <old>_` rows
  // the feature has a folder under the new name — a backlog item of that name is no longer planned-but-unspecced
  // (create and restore drop it the same way; it was listed twice in ROADMAP.md, under Features and under Backlog)
  const fromBacklog = pruneBacklog(projectDir, newSlug);
  const res = { ok: true, action: "rename", from: oldSlug, to: newSlug };
  if (fromBacklog.length) res.removedFromBacklog = fromBacklog;
  if (origins) res.designSystemUpdated = origins; // how many registry rows follow the feature
  Object.assign(res, milestoneResult(ms)); // 1.16 E3
  const where = (x) => (x.archived ? "_archive/" : "") + x.feature;
  const fm = i18n.msg(featureLang(projectDir, newSlug));
  const notes = [];
  if (plan.supersedes.length) {
    res.supersedesUpdated = plan.supersedes.map((s) => ({ feature: s.feature, archived: s.archived, refs: s.refs }));
    notes.push(fm.supersedes.renamed(plan.supersedes.map((s) => `${where(s)} (${s.refs})`).join(", ")));
  }
  if (plan.records.length) {
    res.archiveRecordsUpdated = plan.records.map((r) => r.feature);
    notes.push(fm.restore.renamedRecords(plan.records.map((r) => r.feature).join(", ")));
  }
  if (notes.length) res.note = notes.join(" · ");
  return res;
}

// 1.35 — a renamed feature keeps the components its finish added to the design-system registry: `_From: <old>_` in the rows of
// .specs/steering/design-system.md → the new slug (the marker is what keeps the feature's own `New` row New — quality.js
// designSystemFindings). Slugs are [a-z0-9-], so the pattern needs no escaping. Best-effort: a registry the write gate refuses
// is left as it is. → how many markers were rewritten.
function renameRegistryOrigin(root, oldSlug, newSlug) {
  const file = path.join(root, "steering", DESIGN_SYSTEM_FILE);
  const raw = readIfExists(file);
  if (raw == null || !/_From:/i.test(raw) || !/^[a-z0-9][a-z0-9-]*$/.test(oldSlug)) return 0;
  let n = 0;
  const text = raw.replace(new RegExp("_From:([ \\t]*)" + oldSlug + "_", "gi"), (m, sp) => { n++; return "_From:" + sp + newSlug + "_"; });
  if (!n) return 0;
  try { writeFileAtomic(file, text); } catch { return 0; }
  return n;
}

// What a rename rewrites besides roadmap.json, computed BEFORE the folder moves (the old slug must still resolve):
//   • `_Supersedes: <old>/US-n.AC-m_` in every OTHER feature's requirements.md (active and archived) → the new slug, so
//     the living catalog keeps striking the replaced ACs through (they turned phantom, and the auto-refreshed SPECS.md
//     listed the old and the new behaviour as current). Only real markers, never one in a comment or fenced code; the
//     edit is content, so an approved requirements.md shows as changed-since-approval (re-review, then re-approve).
//   • archived features' .state.json `archived` record (entry.dependsOn, dependents[].feature / .dependsOn) → the new
//     slug, so restore puts the dependency back instead of reporting the renamed feature as gone. A state file that
//     can't be read and names the old slug refuses the rename — never rewritten, never silently left stale.
// → { supersedes: [{ feature, archived, file, text, refs }], records: [{ feature, file, state }] } or { error }.
function renamePlan(projectDir, oldDir, oldSlug, newSlug) {
  const oldKey = dirKey(oldDir);
  const supersedes = [];
  const records = [];
  for (const fd of featureDirs(projectDir)) {
    if (dirKey(fd.dir) === oldKey) continue;
    const reqFile = path.join(fd.dir, "requirements.md");
    const raw = readIfExists(reqFile);
    if (raw != null && /_Supersedes:/i.test(raw)) {
      const upd = renameSupersedesRefs(projectDir, fd.dir, raw, oldKey, newSlug);
      if (upd.refs) supersedes.push({ feature: fd.slug, archived: fd.archived, file: reqFile, text: upd.text, refs: upd.refs });
    }
    if (!fd.archived) continue;
    const sf = statePath(fd.dir);
    if (!existsRaw(sf)) continue;
    const st = stateFromFile(projectDir, sf);
    if (st.invalid) {
      if ((readIfExists(sf) || "").includes(JSON.stringify(oldSlug))) return { error: st.invalid };
      continue;
    }
    const rec = isObj(st.archived) ? st.archived : null;
    if (!rec) continue;
    let changed = false;
    const swap = (list) => {
      if (!Array.isArray(list) || !list.includes(oldSlug)) return list;
      changed = true;
      return list.map((d) => (d === oldSlug ? newSlug : d));
    };
    if (isObj(rec.entry) && Array.isArray(rec.entry.dependsOn)) rec.entry.dependsOn = swap(rec.entry.dependsOn);
    for (const d of Array.isArray(rec.dependents) ? rec.dependents : []) {
      if (!isObj(d)) continue;
      if (d.feature === oldSlug) { d.feature = newSlug; changed = true; }
      if (Array.isArray(d.dependsOn)) d.dependsOn = swap(d.dependsOn);
    }
    if (changed) records.push({ feature: fd.slug, file: sf, state: st });
  }
  return { supersedes, records };
}
// requirements.md text with every real `_Supersedes:_` reference that resolves to the renamed folder (resolveSupersedes'
// rule: of the other folders the name reaches, the first holding the AC, else the first) pointed at `newSlug`.
function renameSupersedesRefs(projectDir, fromDir, raw, oldKey, newSlug) {
  const visible = new Map(criterionBlocks(raw).cleaned.map((c) => [c.line, c.text]));
  const fromKey = dirKey(fromDir);
  const acs = new Map();
  const acsOf = (dir) => {
    if (!acs.has(dir)) acs.set(dir, acIndex(readIfExists(path.join(dir, "requirements.md")) || ""));
    return acs.get(dir);
  };
  const hitsOld = (name, ac) => {
    const targets = locateFeatures(projectDir, name).filter((t) => dirKey(t.dir) !== fromKey);
    if (!targets.some((t) => dirKey(t.dir) === oldKey)) return false;
    return dirKey((targets.find((t) => acsOf(t.dir).has(ac)) || targets[0]).dir) === oldKey;
  };
  let refs = 0;
  const text = raw.replace(new RegExp(RE_SUPERSEDES_SRC, "gi"), (whole, value, offset) => {
    const line = (raw.slice(0, offset).match(/\n/g) || []).length + 1;
    if (!(visible.get(line) || "").includes("_Supersedes:")) return whole; // inside a comment or fenced code: no marker
    // (^|[,;])(\s*`?\s*)([^,;`/]+?)(\s*\/\s*)(US-…) with the lead taken whole ((?=(…))\2) and the name read up to its last
    // non-blank unit: the same references, without the cubic backtracking over a long blank run. (The old pattern
    // also read a lone blank before the '/' as a name — "" names no feature, so nothing was ever rewritten there.)
    const nv = value.replace(/(^|[,;])(?=(\s*`?\s*))\2([^,;`/\s](?:[^,;`/]*[^,;`/\s])?)(\s*\/\s*)(US-\d+\.AC-\d+)/g, (t, sep, lead, name, slash, ac) => {
      if (!hitsOld(name.trim(), ac)) return t;
      refs++;
      return sep + lead + newSlug + slash + ac;
    });
    return nv === value ? whole : whole.slice(0, whole.length - 1 - value.length) + nv + "_";
  });
  return { text, refs };
}

// What `remove` would delete, returned INSTEAD of deleting when the caller hasn't confirmed.
function removePreview(projectDir, name) {
  const f = existingFeature(projectDir, name);
  if (!f.ok && !f.linked) return { ok: false, error: f.error, code: f.code };
  // Same order as removeFeature: never preview (and promise) a delete that the confirmed call would refuse.
  const bad = roadmapError(projectDir);
  if (bad) return { ok: false, error: bad };
  // a feature folder that is a link — the remove deletes the link alone: nothing under it is counted (it used to
  // count the target's files as "would delete"), and the preview says so (`link: true`).
  if (isLinkEntry(f.dir)) {
    return { ok: false, needsConfirm: true, action: "remove", feature: f.slug, link: true, wouldDelete: { dir: f.dir, files: 0, entries: [], link: true },
      fingerprint: featureFolderFingerprint(f.dir), error: i18n.msg(featureLang(projectDir, f.slug)).featureOps.removeNeedsConfirmLink(f.slug) };
  }
  let files = 0;
  const walk = (d) => safeReaddir(d).forEach((e) => {
    const p = path.join(d, e);
    let st;
    // lstat, never stat: a symlink/junction is ONE entry, as for fs.rmSync — following it would count files
    // outside the feature (that the delete never touches) and recurse forever through a link loop.
    try { st = fs.lstatSync(p); } catch { return; }
    if (st.isDirectory() && !st.isSymbolicLink()) walk(p); else files++;
  });
  walk(f.dir);
  return {
    ok: false,
    needsConfirm: true,
    action: "remove",
    feature: f.slug,
    wouldDelete: { dir: f.dir, files, entries: safeReaddir(f.dir).sort() },
    fingerprint: featureFolderFingerprint(f.dir), // what the MCP server's question showed — removeFeature's opts.preview
    error: i18n.msg(featureLang(projectDir, f.slug)).featureOps.removeNeedsConfirm(f.slug, files),
  };
}

// The actions are spec_feature's enum, exactly — no hidden alias (a CLI-only `feature delete` used to remove a folder
// the MCP tool refused to, and the help never named it).
const FEATURE_ACTIONS = ["remove", "archive", "rename", "restore", "flow", "protect", "unprotect"];
function manageFeature(projectDir, action, name, arg, opts = {}) {
  // the MCP enum's refusal, in its words (the CLI passes its first word as typed); none is no action either
  const act = enumArg("action", FEATURE_ACTIONS, action == null ? "" : action, () => projectLang(projectDir), { blankGiven: true });
  if (act.error) return act;
  switch (act.value) {
    case "remove":
      // Deleting a spec folder can't be undone: without an explicit confirm (MCP confirm:true, CLI --yes)
      // nothing is deleted and the caller gets what WOULD be.
      if (opts.confirm !== true) return removePreview(projectDir, name);
      return removeFeature(projectDir, name, opts.preview ? { preview: opts.preview } : {}); // preview: the MCP server's question
    case "archive":
      return archiveFeature(projectDir, name);
    case "rename":
      return renameFeature(projectDir, name, arg);
    case "restore":
      return restoreFeature(projectDir, name);
    case "flow": // opts.flow (MCP `flow`), else the positional value (CLI `feature flow <name> <flow>`)
      return setFeatureFlowLocked(projectDir, name, opts.flow != null ? opts.flow : arg);
    case "protect": case "unprotect": // 1.36 guard tests (protect.js): opts.file (MCP `file`, CLI --file), else the CLI's third word;
      // protect's accept (1.36.0 review 3): the test's current content accepted — the user's decision (opts.preview {hash}: the
      // content the MCP server's question named, 1.36.0 review 4)
      return protectTests(projectDir, act.value, name, opts.file != null ? opts.file : arg, { accept: opts.accept, reason: opts.reason, confirmation: opts.confirmation, dryRun: opts.dryRun, preview: opts.preview });
  }
  return null; // (unreachable: enumArg answered every other value)
}

// ---------------------------------------------------------------------------
// Living catalog (.specs/SPECS.md) · _Supersedes:_ · restore · drift since finish
// ---------------------------------------------------------------------------

// `_Supersedes: <feature>/US-n.AC-m[, …]_` — English-stable, on a criterion of requirements.md (its line or a sub-line):
// that criterion replaces an AC of an earlier feature, active or archived. Read like the task markers: HTML comments
// and fenced code never count, the value runs to the first underscore followed by whitespace, punctuation or the end
// (requirements are prose: `…_.`, `(…_)`, `**…_**`, `…_|`) and is kept whole (then split on , / ;). The referenced ID
// is ANOTHER feature's — stripped before this feature's own AC IDs are read.
// A long list wraps like any criterion: a newline continues the value unless the next line is blank or opens a new
// list item / block (heading, quote, table row, rule, fence) — criterionBlocks' boundaries, so traceCheck (whole
// text), acIndex and supersedesMarkers (one criterion at a time, lines joined by "\n") all read the same marker.
const SUP_NL = "\\r?\\n(?![ \\t]*(?:\\r?\\n|$|(?:[-*+]|\\d+[.)])[ \\t]|#{1,6}[ \\t]|[>|]|```|~~~|(?:-{3,}|={3,}|\\*{3,})[ \\t]*(?:\\r?\\n|$)))";
// The value never runs into a second marker (an unclosed one before it stays unclosed).
// The blanks after the colon: all of them (the value starts at its first other unit) — or, only when that finds no closing
// "_", all but the last one when the next unit is that "_" (`_Supersedes: _`: a one-blank value). That is what
// `_Supersedes:[ \t]*(…+?)_` read, without rescanning the value from each of a long blank run's units.
const RE_SUPERSEDES_SRC = "_Supersedes:(?:[ \\t]*(?=[^ \\t])|[ \\t]*?(?=[ \\t]_))((?:(?!_Supersedes:)[^\\r\\n]|" + SUP_NL + ")+?)_(?=[\\s.,;:!?)\\]*`|'\"]|$)";
// Safety net: a marker never closed runs to the end of its criterion — its foreign ID must never become one of this
// feature's ACs; supersedesMarkers reports it (reason `unterminated`).
const RE_SUPERSEDES_OPEN_SRC = "_Supersedes:[ \\t]*((?:[^\\r\\n]|" + SUP_NL + ")*)";
function stripSupersedes(text) {
  return String(text || "").replace(new RegExp(RE_SUPERSEDES_SRC, "gi"), "").replace(new RegExp(RE_SUPERSEDES_OPEN_SRC, "gi"), "");
}
// A criterion block's lines joined by "\n" (criterionBlocks joins them with spaces, which would erase the line starts
// the wrap rule above reads). `byLine` = line number → its cleaned text; every cleaned line in the range is a part.
function blockLines(byLine, b) {
  const out = [];
  for (let l = b.line; l <= b.endLine; l++) if (byLine.has(l)) out.push({ line: l, text: byLine.get(l) });
  return out;
}
function lineMap(cleaned) {
  return new Map(cleaned.map((c) => [c.line, c.text]));
}
// The AC a criterion block defines (its leading ID, else the first own ID it names), or null.
function criterionAc(text) {
  const m = String(text || "").match(RE_DEFINES_AC);
  return m ? m[1] : [...extractAcIds(stripSupersedes(text))][0] || null;
}
// → [{ ref, feature, ac, by, line[, unterminated] }] — `by` = the AC of the criterion carrying the marker (null outside
// one); `line` = where the marker starts. Read per criterion, so a marker wrapped onto its next line is ONE marker.
// A table row is a block break for criterionBlocks, yet acIndex reads table-row ACs: there the row itself is it (and
// any other line outside a criterion is its own unit).
function supersedesMarkers(reqText) {
  const { cleaned, blocks } = criterionBlocks(reqText || "");
  const byLine = lineMap(cleaned);
  const inBlock = new Set();
  const units = blocks.map((b) => {
    const ls = blockLines(byLine, b);
    ls.forEach((l) => inBlock.add(l.line));
    return { ls, block: true };
  });
  for (const c of cleaned) if (!inBlock.has(c.line)) units.push({ ls: [c], block: false });
  const out = [];
  const fold = (s) => s.replace(/\s+/g, " ").trim();
  for (const u of units) {
    const text = u.ls.map((l) => l.text).join("\n");
    if (!/_Supersedes:/i.test(text)) continue;
    const by = u.block ? criterionAc(text) : text.startsWith("|") ? criterionAc(text) : null;
    const lineAt = (i) => u.ls[(text.slice(0, i).match(/\n/g) || []).length].line;
    const re = new RegExp(RE_SUPERSEDES_SRC, "gi");
    let m;
    while ((m = re.exec(text)) !== null) {
      for (const ref of m[1].split(/[,;]/).map((s) => stripEnds(fold(s), isBacktickUnit).trim()).filter(Boolean)) {
        const mm = ref.match(/^(.+?)\s*\/\s*(US-\d+\.AC-\d+)$/);
        out.push({ ref, feature: mm ? mm[1].trim() : null, ac: mm ? mm[2] : null, by, line: lineAt(m.index) });
      }
    }
    // Whatever opens and never closes, once the closed markers are blanked out (same length, so positions hold).
    const rest = text.replace(new RegExp(RE_SUPERSEDES_SRC, "gi"), (s) => s.replace(/[^\n]/g, " "));
    const reOpen = new RegExp(RE_SUPERSEDES_OPEN_SRC, "gi");
    while ((m = reOpen.exec(rest)) !== null) {
      out.push({ ref: fold(m[1]), feature: null, ac: null, by, line: lineAt(m.index), unterminated: true });
    }
  }
  return out.sort((a, b) => a.line - b.line);
}
// Folder identity for keys and comparisons: on a case-insensitive file system `.specs/Billing` IS `.specs/billing`.
const dirKey = (d) => (FOLD_CASE ? path.resolve(d).toLowerCase() : path.resolve(d));
// Markers → { valid: [{…, feature (slug), ac, archived, dir}], phantom: [{…, reason}] }. Reasons (English-stable):
// bad-ref (not <feature>/US-n.AC-m) · unterminated (no closing `_`) · unknown-feature (no active or archived folder) ·
// unknown-ac · self. `cache` (dir → acIndex) is shared across features by the catalog.
function resolveSupersedes(projectDir, fromDir, markers, cache) {
  const acsOf = (t) => {
    if (!cache.has(t.dir)) cache.set(t.dir, acIndex(readIfExists(path.join(t.dir, "requirements.md")) || ""));
    return cache.get(t.dir);
  };
  const valid = [];
  const phantom = [];
  for (const mk of markers) {
    const base = { ref: mk.ref, by: mk.by, line: mk.line };
    if (mk.unterminated) { phantom.push({ ...base, reason: "unterminated" }); continue; }
    if (!mk.feature || !mk.ac) { phantom.push({ ...base, reason: "bad-ref" }); continue; }
    const targets = locateFeatures(projectDir, mk.feature);
    if (!targets.length) { phantom.push({ ...base, feature: slugify(mk.feature), ac: mk.ac, reason: "unknown-feature" }); continue; }
    const others = targets.filter((t) => dirKey(t.dir) !== dirKey(fromDir));
    if (!others.length) { phantom.push({ ...base, feature: targets[0].slug, ac: mk.ac, reason: "self" }); continue; }
    const hit = others.find((t) => acsOf(t).has(mk.ac));
    if (!hit) { phantom.push({ ...base, feature: others[0].slug, ac: mk.ac, reason: "unknown-ac" }); continue; }
    valid.push({ ...base, feature: hit.slug, ac: mk.ac, archived: hit.archived, dir: hit.dir });
  }
  return { valid, phantom };
}
// trace_check's part: the declared replacements and the ones that resolve to nothing — warnings, never an AC gap.
function supersedesTrace(projectDir, dir, reqsRaw) {
  const r = resolveSupersedes(projectDir, dir, supersedesMarkers(reqsRaw), new Map());
  return { supersedes: r.valid.map(({ dir: _d, ...v }) => v), phantomSupersedes: r.phantom };
}
TRACE_INFO_FIELDS.add("supersedes").add("phantomSupersedes"); // informational, so traceGaps never lists them as gaps
// Localized "⚠" lines for a trace_check result's phantom _Supersedes:_ references (CLI).
function supersedesWarnings(tr, lang) {
  const W = i18n.msg(lang).supersedes;
  return (tr && Array.isArray(tr.phantomSupersedes) ? tr.phantomSupersedes : []).map((p) => W.phantom(p.ref, W.reason[p.reason] || p.reason, p.by));
}

// --- catalog ---

// One line of an AC for the catalog: whitespace folded, its own leading ID and the _Supersedes:_ marker dropped.
function acOneLine(text, id, max = 200) { // max: the length cap (spec_export shows the whole criterion: Infinity)
  // A sub-list bullet that only carried the marker ("… owner - _Supersedes: x/US-1.AC-3_") goes with it, and so do the
  // emphasis around it ("**_Supersedes: …_**"), the parentheses around it and the space before the punctuation after
  // it ("… days (_Supersedes: …_)." → "… days.").
  let s = String(text || "").replace(new RegExp("(?:(?:^|\\s)[-*+]\\s+)?(?:" + RE_SUPERSEDES_SRC + "|" + RE_SUPERSEDES_OPEN_SRC + ")", "gi"), "\u0000")
    .replace(/(\*\*|__|\*|~~)\s*\u0000\s*\1/g, "\u0000")
    .replace(/(?<!\s)\s*\(\s*\u0000\s*\)/g, "").replace(/(?<!\s)\s*\u0000\s*(?=[.,;:!?]|$)/g, "").replace(/\u0000/g, " ").replace(/\s+/g, " ").trim(); // (?<!\s): a blank run read from its start only
  if (s.startsWith("|")) s = s.split("|").map((c) => c.trim()).filter((c) => c && c.replace(/[*_`]/g, "") !== id).join(" — ");
  const esc = id.replace(/\./g, "\\.");
  s = s.replace(new RegExp("^(?:\\*\\*|__|\\*|_)?" + esc + "(?:\\*\\*|__|\\*|_)?\\s*(?:[—–:-]\\s*)?"), "").replace(new RegExp("\\s*\\(" + esc + "\\)"), "");
  if (s.length > max) s = s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
  return s || id;
}
function catalogData(projectDir) {
  const lang = projectLang(projectDir);
  const cache = new Map();
  const srcs = featureDirs(projectDir).map((s) => {
    const tracks = detectTracks(s.dir);
    const state = stateFromFile(projectDir, statePath(s.dir));
    const reqFull = readContained(projectDir, path.join(s.dir, "requirements.md")) || "";
    const reqRaw = state.kind === "change" ? changeViews(reqFull).criteria : reqFull; // a change's criteria: change.md without its task blocks
    return { ...s, tracks, phase: detectPhase(s.dir, tracks), reqRaw, state };
  });
  // Superseded ACs, keyed by the target folder (dirKey: case-folded where the file system is) + ID → the
  // "<feature>/<AC>" that replaces them. Only a SHIPPED declaring feature (featureShipped) retires the AC; one still in
  // flight marks it "to be superseded" (supersedePending) — the catalog says what the system does today; one archived
  // without ever shipping (abandoned) declares nothing.
  const supBy = new Map(); // key → every declarer (drafts included)
  const supLiveBy = new Map(); // key → the SHIPPED declarers — a declaration added after the ship waits (shippedSupersedeKeys)
  const push = (m, k, who) => { if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(who)) m.get(k).push(who); };
  for (const s of srcs) {
    s.sup = resolveSupersedes(projectDir, s.dir, supersedesMarkers(s.reqRaw), cache).valid;
    s.shipped = featureShipped(s.state);
    if (s.archived && !s.shipped) continue;
    const shippedKeys = s.shipped ? shippedSupersedeKeys(projectDir, s.dir, s.state, s.reqRaw, cache) : null;
    for (const v of s.sup) {
      const k = dirKey(v.dir) + "\n" + v.ac;
      const who = s.slug + (v.by ? "/" + v.by : "");
      push(supBy, k, who);
      if (s.shipped && (!shippedKeys || shippedKeys.has(k))) push(supLiveBy, k, who);
    }
  }
  const features = srcs.map((s) => {
    // A removed track's [SaaS]/[AI] criteria are inactive — not what the system does.
    const acs = [...acIndex(activeDesign(s.reqRaw, s.tracks)).values()].sort((a, b) => a.line - b.line).map((e) => {
      const o = { id: e.id, text: acOneLine(e.text, e.id) };
      if (placeholderReport(e.text).length) o.template = true;
      const key = dirKey(s.dir) + "\n" + e.id;
      if (supLiveBy.has(key)) o.supersededBy = supLiveBy.get(key); // retired: named by the shipped declarers only
      else if (supBy.has(key)) { o.supersededBy = supBy.get(key); o.supersedePending = true; } // a draft's plan
      const mine = s.sup.filter((v) => v.by === e.id).map((v) => v.feature + "/" + v.ac);
      if (mine.length) o.supersedes = mine;
      return o;
    });
    let fin = isObj(s.state.finished) && typeof s.state.finished.at === "string" ? s.state.finished.at : null;
    const arch = isObj(s.state.archived) && typeof s.state.archived.at === "string" ? s.state.archived.at : null;
    // Finished = complete with a CURRENT finish baseline, its artifacts as approved and every tick verified — what
    // next_action and spec_finish call finished, so SPECS.md never says ✅ while they say "finish it again" / "re-review".
    // It reads as complete until it is finished (verified, re-approved) again when: an artifact changed after its own
    // approval (changedSinceApproval, by CONTENT — a pre-1.11 approval judged by file date is no evidence, as in finish; an
    // unapproved criterion edit is not "what the system does today"), a ticked task's latest run failed / its _Verify:_
    // never ran (verificationStatus), or it changed since the finish (staleFinish: a change request or re-approval, then —
    // the cheap checks first, only for a feature still finished — an _Implements:_ file the baseline never recorded, the
    // bounded walk next_action and drift do). Nor while a gate is pending (pendingGateList — a revoked approval,
    // a phase that became due after the finish: next_action asks for the approval, spec_finish refuses) — existence checks only.
    if (fin && !s.archived && s.phase === "complete") {
      const appr = isObj(s.state.approvals) ? s.state.approvals : {};
      const cs = changedSinceApproval(s.dir, appr, s.tracks, s.state.kind, { detail: true });
      if (pendingGateList(s.dir, s.tracks, s.state.kind || "feature", appr).length ||
        cs.changed.some((x) => !cs.byDate.includes(x)) || verificationStatus(projectDir, s.slug, s.dir).unverified.length ||
        staleFinish(projectDir, s.state, "", { newFiles: false }) ||
        staleFinish(projectDir, s.state, activeTasks(readIfExists(path.join(s.dir, "tasks.md")) || "", s.tracks))) fin = null;
    }
    const status = s.archived ? "archived" : s.phase === "complete" ? (fin ? "finished" : "complete") : "active";
    const kind = s.state.kind === "bugfix" || s.state.kind === "spike" ? s.state.kind : "feature";
    const f = { feature: s.slug, kind, status, phase: s.phase, tracks: trackLabel(s.tracks), archived: s.archived, acs };
    if (fin) f.finishedAt = fin;
    if (arch && s.archived) f.archivedAt = arch;
    f.decisions = catalogDecisions(s.dir); // decisions.md — { count, items: [{ id, title, kind, supersededBy? }] }
    if (kind === "spike") { const si = spikeInfo(s.dir); f.spike = { question: si.question, outcome: si.outcome }; } // 1.14 C2
    return f;
  });
  const all = features.flatMap((f) => f.acs);
  const retired = (a) => a.supersededBy && !a.supersedePending;
  const superseded = all.filter(retired).length;
  // Current = what the system does today: neither retired by a shipped feature nor a criterion of an abandoned feature
  // (archived without ever shipping). A shipped feature archived to declutter still does what its criteria say. `pending`
  // (to be superseded) is a subset of current — the totals line reads "N current (P to be superseded), S superseded".
  const abandoned = new Set(srcs.filter((s) => s.archived && !s.shipped).map((s) => s.slug));
  const currentAcs = features.filter((f) => !abandoned.has(f.feature)).flatMap((f) => f.acs).filter((a) => !retired(a));
  const pending = currentAcs.filter((a) => a.supersedePending).length;
  const totals = { features: features.length, acs: all.length, current: currentAcs.length, superseded, pending };
  const data = { lang, features, totals };
  const xac = crossFeatureAcs(projectDir); // near-duplicate / conflicting criteria across the active features
  data.crossAcs = { pairs: xac.pairs, truncated: xac.truncated };
  data.markdown = renderCatalogMd(data, lang, path.basename(path.resolve(projectDir)));
  return data;
}
function renderCatalogMd(data, lang, proj) {
  const C = i18n.msg(lang).catalog;
  const P = i18n.msg(lang).phaseNames || {};
  const icon = { finished: "✅", complete: "☑", active: "🟡", archived: "🗄" };
  const code = (s) => "`" + s + "`";
  const t = data.totals;
  let md = `# ${C.title(proj)}\n\n<!-- ${C.autogen} -->\n\n> ${C.intro}\n\n${C.totals(t.features, t.acs, t.current, t.superseded, t.pending)}\n`;
  if (!data.features.length) md += `\n_${C.noFeatures}_\n`;
  for (const f of data.features) {
    const SP = i18n.msg(lang).spike; // a spike reads apart (its question + decision instead of ACs)
    md += `\n## ${icon[f.status]} ${f.feature} — ${C.status[f.status]}${f.status === "active" ? ` (${P[f.phase] || f.phase})` : ""}${f.kind === "spike" ? " · 🔬 " + SP.kind : ""}\n\n`;
    const meta = [f.tracks, f.finishedAt ? C.finishedOn(dayOf(f.finishedAt)) : null, f.archivedAt ? C.archivedOn(dayOf(f.archivedAt)) : null].filter(Boolean);
    md += `_${meta.join(" · ")}_\n\n`;
    const pre = [];
    if (f.spike) pre.push(`- ${SP.catalogQuestion(f.spike.question || "—")}`, `- ${f.spike.outcome ? SP.catalogOutcome(f.spike.outcome) : SP.catalogPending}`);
    if (f.decisions && f.decisions.count) {
      const D = i18n.msg(lang).decisions;
      pre.push(`- 📝 ${D.catalogLine(f.decisions.count, f.decisions.items.map((d) => (d.supersededBy ? `~~${d.id} ${d.title}~~` : `${d.id} ${d.title}`)).join(" · "))}`);
    }
    if (pre.length) md += pre.join("\n") + "\n" + (f.acs.length || !f.spike ? "\n" : "");
    if (!f.acs.length && !f.spike) md += `_${C.noAcs}_\n`;
    for (const a of f.acs) {
      const body = `**${a.id}** — ${a.text}`;
      let line = a.supersedePending ? `- ${body} — ${C.toBeSupersededBy(a.supersededBy.map(code).join(", "))}` // a draft's plan
        : a.supersededBy ? `- ~~${body}~~ — ${C.supersededBy(a.supersededBy.map(code).join(", "))}` : `- ${body}`;
      if (a.supersedes) line += ` _(${C.supersedes(a.supersedes.map(code).join(", "))})_`;
      if (a.template) line += ` _(${C.template})_`;
      md += line + "\n";
    }
  }
  return md + renderCrossAcsMd(data.crossAcs, lang); // 1.16 Q2 (only when there is a pair)
}
// spec_export {format: "catalog", write} / `dev-spec catalog [--write]`: the structure (+ markdown unless writing — and unless
// opts.includeBody is false, the MCP default: the structure carries the same data). Writing never replaces a same-named file
// dev-spec didn't generate (the roadmap's guard) — the result is then an error.
function catalog(projectDir, opts = {}) {
  const root = specsRoot(projectDir);
  const file = path.join(root, "SPECS.md");
  const data = catalogData(projectDir);
  const res = { ok: true, file, lang: data.lang, totals: data.totals, features: data.features, crossAcs: data.crossAcs, wrote: false };
  if (opts.write) {
    const E = i18n.msg(data.lang).err;
    if (!fs.existsSync(root)) return { ...res, ok: false, error: E.noSpecs(root) };
    if (!isGeneratedOrAbsent(file)) return { ...res, ok: false, skipped: true, error: E.notGenerated("SPECS.md") };
    writeFileAtomic(file, i18n.portableCli(data.markdown)); // committed: `dev-spec`, never a machine path
    res.wrote = true;
  } else if (opts.includeBody !== false) res.markdown = data.markdown;
  return res;
}
// Keep SPECS.md current after a mutation — only once it exists and carries the marker. Best-effort.
// → true when it rewrote the file (unchanged content is not rewritten: the hook runs this on every spec save).
function maybeRefreshCatalog(projectDir) {
  try {
    const file = path.join(specsRoot(projectDir), "SPECS.md");
    const cur = readIfExists(file);
    if (cur == null || !isGeneratedOrAbsent(file)) return false;
    const md = i18n.portableCli(catalogData(projectDir).markdown);
    if (md === cur) return false;
    writeFileAtomic(file, md);
    return true;
  } catch {
    return false; // best-effort
  }
}

// --- archive record → restore ---

// What archiving `slug` prunes from roadmap.json: its own entry and the dependsOn lists that name it (whole, so restore
// can put the name back where it was).
function archiveRecord(rm, slug) {
  const feats = rm.features || {};
  return {
    entry: isObj(feats[slug]) ? JSON.parse(JSON.stringify(feats[slug])) : null,
    dependents: Object.keys(feats).filter((k) => k !== slug && Array.isArray(feats[k].dependsOn) && feats[k].dependsOn.includes(slug))
      .map((k) => ({ feature: k, dependsOn: feats[k].dependsOn.slice() })),
  };
}
// `slug` back into a dependsOn list: after the dep that preceded it at archive time (if still there), else at its old index.
function reinsertDep(current, slug, original) {
  const idx = original.indexOf(slug);
  const prev = original.slice(0, Math.max(0, idx)).reverse().find((d) => current.includes(d));
  const at = prev != null ? current.indexOf(prev) + 1 : idx < 0 ? current.length : Math.min(idx, current.length);
  return [...current.slice(0, at), slug, ...current.slice(at)];
}
// The archived folder a name reaches (current or pre-1.11 slug) → { f, slug, from } or { error }.
function archivedFeature(projectDir, name) {
  const f = resolveFeature(projectDir, name);
  if (!f.ok) return { error: f.error };
  const archRoot = path.join(f.root, "_archive");
  // (1.41.1) a name behind a link (a linked _archive/, _archive/<slug> -> …) is found as it was: the restore's lock refuses it (linked)
  const slug = [slugify(name), legacySlugify(name)].find((s) => s && isFeatureFolder(s, archRoot) && (isDirSafe(path.join(archRoot, s)) || specsReadBlocked(path.join(archRoot, s))));
  if (!slug) return { error: i18n.msg(projectLang(projectDir)).restore.notArchived(f.slug) };
  return { f, slug, from: path.join(archRoot, slug) };
}
function restoreFeature(projectDir, name) {
  const a = archivedFeature(projectDir, name);
  if (a.error) return { ok: false, error: a.error };
  const res = withMoveLock(projectDir, a.from, a.slug, ".specs/_archive/" + a.slug + "/" + LOCK_FILE,
    (moved) => withRoadmapLock(projectDir, () => restoreFeatureLocked(projectDir, name, moved)));
  if (res.ok) maybeRefreshRoadmap(projectDir);
  return res;
}
function restoreFeatureLocked(projectDir, name, moved) {
  const a = archivedFeature(projectDir, name); // again, under the locks: it may have been restored meanwhile
  if (a.error) return { ok: false, error: a.error };
  const { f, slug, from } = a;
  const R0 = i18n.msg(projectLang(projectDir)).restore;
  const to = path.join(f.root, slug);
  if (entryAt(to)) return { ok: false, error: R0.activeExists(slug) };
  const bad = roadmapError(projectDir);
  if (bad) return { ok: false, error: bad };
  const st = stateFromFile(projectDir, statePath(from));
  if (st.invalid) return { ok: false, error: st.invalid };
  const R = i18n.msg(normalizeLang(st.lang || projectLang(projectDir))).restore;
  invalidateReadCache(); // a folder moved or removed: the per-call read cache can't follow it
  const inUse = moveDirOrBusy(projectDir, slug, from, to);
  if (inUse) return inUse;
  moved(to); // the lock went with the folder: released there once the restore is done

  const rec = isObj(st.archived) ? st.archived : null;
  const restored = { entry: false, dependsOn: [], dependents: [] };
  const skipped = [];
  if (rec) {
    const rm = readRoadmap(projectDir);
    // The record is hand-editable JSON and writeRoadmap only vets the file already on disk: every part that doesn't
    // have loadRoadmap's shape is left out (reported as `invalid`) so restore never writes a roadmap.json every other
    // mutator would then refuse.
    const invalid = (field) => skipped.push({ feature: slug, kind: "record", field, reason: "invalid" });
    // Only references to features that still exist come back (by their folder, as at archive time).
    const exists = (k) => typeof k === "string" && k !== slug && isFeatureFolder(k, f.root) && isDirSafe(path.join(f.root, k));
    // A reference to a feature that is ARCHIVED too (not gone) is handed to that feature's own archive record, so ITS
    // restore puts the edge back — in either order of archive → restore it used to be dropped as "gone" for good.
    const archRoot = path.join(f.root, "_archive");
    const others = new Map(); // archived slug → its state (null: unusable), written back below when handed an edge
    const handed = new Set();
    const archivedState = (k) => {
      if (typeof k !== "string" || k === slug || !isFeatureFolder(k, archRoot) || !isDirSafe(path.join(archRoot, k))) return null;
      if (!others.has(k)) {
        const o = stateFromFile(projectDir, statePath(path.join(archRoot, k)));
        others.set(k, o.invalid || !isObj(o.archived) ? null : o);
      }
      return others.get(k);
    };
    // `slug` depends on archived `d`: d's restore re-links it as one of its dependents.
    const handDependsOn = (d, original) => {
      const o = archivedState(d);
      if (!o) return false;
      const deps = Array.isArray(o.archived.dependents) ? o.archived.dependents : (o.archived.dependents = []);
      if (!deps.some((x) => isObj(x) && x.feature === slug)) deps.push({ feature: slug, dependsOn: original.slice() });
      handed.add(d);
      return true;
    };
    // Archived `k` depended on `slug`: k's restore brings the dependency back with its entry.
    const handDependent = (k, original) => {
      const o = archivedState(k);
      if (!o) return false;
      if (!isObj(o.archived.entry)) o.archived.entry = {};
      const cur = Array.isArray(o.archived.entry.dependsOn) ? o.archived.entry.dependsOn.filter((d) => typeof d === "string") : [];
      if (!cur.includes(slug)) o.archived.entry.dependsOn = reinsertDep(cur, slug, original);
      handed.add(k);
      return true;
    };
    if (rec.entry != null && !isObj(rec.entry)) invalid("entry");
    if (isObj(rec.entry) && !rm.features[slug]) {
      const entry = JSON.parse(JSON.stringify(rec.entry));
      if (entry.dependsOn !== undefined && !Array.isArray(entry.dependsOn)) { invalid("entry.dependsOn"); delete entry.dependsOn; }
      if (Array.isArray(entry.dependsOn)) {
        if (!entry.dependsOn.every((d) => typeof d === "string")) invalid("entry.dependsOn");
        const original = entry.dependsOn.filter((d) => typeof d === "string");
        entry.dependsOn = original.filter((d) => exists(d) ||
          (skipped.push({ feature: d, kind: "dependsOn", reason: handDependsOn(d, original) ? "archived" : "gone" }), false));
        restored.dependsOn = entry.dependsOn.slice();
      }
      rm.features[slug] = entry;
      restored.entry = true;
    }
    if (rec.dependents !== undefined && !Array.isArray(rec.dependents)) invalid("dependents");
    else if (Array.isArray(rec.dependents) && !rec.dependents.every((d) => isObj(d) && typeof d.feature === "string")) invalid("dependents");
    for (const dep of Array.isArray(rec.dependents) ? rec.dependents : []) {
      if (!isObj(dep) || typeof dep.feature !== "string") continue;
      const k = dep.feature;
      if (!exists(k)) {
        const original = Array.isArray(dep.dependsOn) ? dep.dependsOn.filter((d) => typeof d === "string") : [slug];
        skipped.push({ feature: k, kind: "dependent", reason: handDependent(k, original) ? "archived" : "gone" });
        continue;
      }
      const cur = rm.features[k] && Array.isArray(rm.features[k].dependsOn) ? rm.features[k].dependsOn : [];
      if (cur.includes(slug)) continue;
      const next = reinsertDep(cur, slug, Array.isArray(dep.dependsOn) ? dep.dependsOn.filter((d) => typeof d === "string") : [slug]);
      // A dependency declared since the archive may make the old edge circular: that one stays out (reported).
      const map = Object.create(null);
      for (const [key, v] of Object.entries(rm.features)) map[key] = (v.dependsOn || []).slice();
      map[k] = next;
      if (findCycle(map)) { skipped.push({ feature: k, kind: "dependent", reason: "cycle" }); continue; }
      rm.features[k] = { ...(rm.features[k] || {}), dependsOn: next };
      restored.dependents.push(k);
    }
    writeRoadmap(projectDir, rm);
    // under the roadmap lock, like every archive record write (rename's renamePlan, archive itself)
    for (const k of handed) writeFileAtomic(statePath(path.join(archRoot, k)), JSON.stringify(others.get(k), null, 2) + "\n");
    delete st.archived;
    writeFileAtomic(statePath(to), JSON.stringify(st, null, 2) + "\n");
  }
  let msInvalid = null;
  { // back into the milestones that kept it as archived (under the roadmap lock, like the edges above)
    const rmm = readRoadmap(projectDir);
    const ms = milestonesFollow(rmm, slug, "restore");
    if (ms.changed.length) { writeRoadmap(projectDir, rmm); restored.milestones = ms.changed; }
    msInvalid = ms.invalid; // invalid stored entries were left as they are
  }
  const fromBacklog = pruneBacklog(projectDir, slug); // the feature has a folder again, like createFeature
  const res = { ok: true, action: "restore", feature: slug, from: "_archive/" + slug, restored, skipped };
  if (msInvalid) res.milestonesInvalid = msInvalid;
  if (fromBacklog.length) res.removedFromBacklog = fromBacklog;
  const skipLine = (s) => s.kind === "record" ? R.skipRecord(s.field, R.reason[s.reason] || s.reason)
    : (s.kind === "dependsOn" ? R.skipDependsOn : R.skipDependent)(s.feature, R.reason[s.reason] || s.reason);
  const notes = [rec ? null : R.noRecord, skipped.length ? R.skipped(skipped.map(skipLine).join("; ")) : null].filter(Boolean);
  if (notes.length) res.note = notes.join(" ");
  return res;
}

// --- drift since finish ---

// Content hash of a file, CRLF-normalized on the raw bytes, or null (missing / not a file / unreadable): the sha1 of its bytes
// with each 0x0D that precedes a 0x0A dropped. Read in FILE_HASH_CHUNK pieces (readSync), never whole — the old
// readFileSync().toString("latin1") returned null for a file of 512 MiB or more (V8's string limit: recorded "missing", then
// "unchanged" forever) and held every file in memory twice (100 MiB: 270 MiB RSS per next_action). A CR ending a piece is
// carried to the next one (dropped there when it starts with LF). The digests are the old function's, byte for byte.
// chunk: the piece size (tests use tiny ones to put a CR on every boundary).
const FILE_HASH_CHUNK = 1 << 20;
const CR_BYTE = Buffer.from([0x0d]);
const CRLF_BYTES = Buffer.from([0x0d, 0x0a]);
function fileHash(abs, chunk = FILE_HASH_CHUNK) {
  let fd = null;
  try {
    if (specsReadBlocked(abs) || !fs.statSync(abs).isFile()) return null; // the read gate (1.41.1): never through a link below .specs/
    fd = fs.openSync(abs, "r");
    const h = require("crypto").createHash("sha1");
    const buf = Buffer.allocUnsafe(Math.max(1, Math.floor(chunk) || FILE_HASH_CHUNK));
    let carry = false; // the previous piece ended with a CR, not hashed yet
    for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) {
      if (carry && buf[0] !== 0x0a) h.update(CR_BYTE);
      carry = buf[n - 1] === 0x0d;
      const piece = buf.subarray(0, carry ? n - 1 : n);
      let from = 0;
      for (let k = piece.indexOf(CRLF_BYTES); k !== -1; k = piece.indexOf(CRLF_BYTES, from)) { h.update(piece.subarray(from, k)); from = k + 1; }
      h.update(piece.subarray(from));
    }
    if (carry) h.update(CR_BYTE);
    return h.digest("hex");
  } catch {
    return null;
  } finally {
    if (fd != null) try { fs.closeSync(fd); } catch { /* already closed */ }
  }
}
// (a project-relative path → its absolute path by its real path: files.js projectFileReal, 1.41.1 — it was projectFile here)
// The files a feature's _Implements:_ markers name, project-relative with forward slashes: a file (existing or not) or
// every file under a folder, or the files a glob matches now (globFiles — trace_check's reading) — only inside the
// project, at most BASELINE_CAP.
const BASELINE_CAP = 500;
// known: a Set of fold(rel) already recorded in a baseline (staleFinish) — those are counted without the realpath check
// (they were checked when recorded, and can never be "new"): the check is the whole cost of the walk, and the catalog
// runs it for every finished feature on each refresh.
// tasksText: a tasks.md text — or an array of _Implements:_ references already read (one task's own: the fast check, which dates
// them past this cap — 1.36 review 1).
function baselineFiles(projectDir, tasksText, globCap, known) {
  const root = path.resolve(projectDir);
  const rootReal = realRootOf(root);
  const fold = FOLD_CASE ? (s) => s.toLowerCase() : (s) => s;
  const out = new Map(); // fold(rel) → rel
  let truncated = false;
  const add = (rel) => {
    const k = fold(rel);
    if (out.has(k)) return;
    if (out.size >= BASELINE_CAP) { truncated = true; return; }
    if ((known && known.has(k)) || projectFileReal(root, rootReal, rel)) out.set(k, rel);
  };
  for (const ref of Array.isArray(tasksText) ? tasksText : implementsRefs(tasksText)) {
    const p = implementsPath(ref).replace(/^\.\//, "");
    if (!p) continue;
    if (isImplementsGlob(p)) {
      const g = globFiles(root, p, { cap: globCap || BASELINE_CAP * 20 });
      if (g.truncated) truncated = true; // the walk stopped at its cap: the glob's file list is incomplete
      for (const rel of g.files) add(rel);
      continue;
    }
    const abs = path.resolve(root, p);
    if (abs === root || !isInsideDir(root, abs)) continue;
    if (isDirSafe(abs)) { const pre = toPosix(path.relative(root, abs)); walkProject(abs, BASELINE_CAP + 1, (r) => add(pre + "/" + r)); }
    else add(toPosix(path.relative(root, abs)));
  }
  return { files: [...out.values()], truncated };
}
// state.finished = { at, files: { '<rel>': sha1 | null }, metrics? } — latest finish wins. metrics (1.41): the METRIC readings of the
// project checks' passing runs [{check, name, value, unit?, better?, tolerance?}] (finishMetrics' record) — none: no key.
function recordFinishBaseline(projectDir, slug, dir, tasksText, globCap, metrics) {
  const st = readState(projectDir, slug);
  if (st.invalid) return { recorded: false, error: st.invalid };
  const root = path.resolve(projectDir);
  // A re-finish over a DRIFTED baseline accepts the drift: say which files it was (replaced), never erase it silently.
  const before = isObj(st.finished) && isObj(st.finished.files) ? baselineDrift(root, realRootOf(root), st.finished) : null;
  const replaced = before && before.drifted ? { at: typeof st.finished.at === "string" ? st.finished.at : null,
    changed: before.changed, missing: before.missing, nowPresent: before.nowPresent } : null;
  const { files, truncated } = baselineFiles(root, tasksText, globCap);
  const map = {};
  for (const rel of files) map[rel] = fileHash(path.resolve(root, rel));
  const at = new Date().toISOString();
  // firstAt: when the feature was FIRST finished — a re-finish (a stale baseline, a change request) keeps it, so the release
  // notes never list a feature that already shipped as new again (spec_export {format: "changelog"}'s shipped-before test).
  const prevFin = isObj(st.finished) ? st.finished : null;
  const firstAt = prevFin && typeof prevFin.firstAt === "string" ? prevFin.firstAt : prevFin && typeof prevFin.at === "string" ? prevFin.at : null;
  st.finished = firstAt ? { at, firstAt, files: map } : { at, files: map };
  if (truncated) st.finished.truncated = true;
  if (Array.isArray(metrics) && metrics.length) st.finished.metrics = metrics;
  writeFileAtomic(statePath(dir), JSON.stringify(st, null, 2) + "\n");
  maybeRefreshCatalog(projectDir); // the feature now reads as finished
  const res = { recorded: true, at, files: files.length, missing: files.filter((r) => map[r] === null).length };
  if (truncated) res.truncated = true;
  if (st.finished.metrics) res.metrics = st.finished.metrics.length; // 1.41: the readings recorded
  if (replaced) res.replaced = replaced; // the drift this finish accepted: {at, changed, missing, nowPresent}
  return res;
}
// A finish baseline (state.finished) describes the feature as it was when it was finished. Work added or reopened AFTER
// it — a change request (spec_impact --reopen: state.changes[].at), a re-approval of any other phase (the tasks
// re-approved after append_tasks …), or an active task's _Implements:_ file the baseline never recorded — means the
// feature has to be finished AGAIN (spec_finish {write}: a fresh readiness report, merge summary and baseline) before
// drift or next_action's "nothing left to do" can speak for it. Once its tasks were done again, next_action said
// "finished — nothing left to do", drift kept hashing the old file list (a new implementing file was never checked) and
// the catalog kept calling it finished. tasksText: the ACTIVE tasks (what a finish records). opts.newFiles === false skips
// the _Implements:_ walk (state only): SessionStart's bounded drift check and the catalog, refreshed after every mutation.
// → null (no baseline, or still current) | { finishedAt, since: [{ kind: "change-request", n, at } | { kind: "approval",
// phase, at } | { kind: "untick", task, at } | { kind: "revoke", phase, at }], newFiles: [rel …] }
function staleFinish(projectDir, st, tasksText, opts = {}) {
  const fin = isObj(st.finished) && isObj(st.finished.files) ? st.finished : null;
  if (!fin) return null;
  const finAt = timeOf(fin.at);
  const since = finAt == null ? [] : changesSince(st, finAt, "execution");
  let newFiles = [];
  if (!fin.truncated && opts.newFiles !== false) {
    const fold = FOLD_CASE ? (s) => s.toLowerCase() : (s) => s;
    const had = new Set(Object.keys(fin.files).map(fold));
    const now = baselineFiles(projectDir, tasksText || "", undefined, had);
    if (!now.truncated) newFiles = now.files.filter((rel) => !had.has(fold(rel))); // a capped walk proves nothing about what is new
  }
  if (!since.length && !newFiles.length) return null;
  return { finishedAt: typeof fin.at === "string" ? fin.at : null, since, newFiles };
}
// What changed the spec after time t: change requests, and approvals of any phase but `except`.
// an approval newer than t that signed off the SAME content as the approval of its phase in force at t (a
// byte-identical re-approval, a role re-signing) changed nothing — it is skipped, and so is a revocation of that phase between
// the two (the phase is back as it was). Content = the fingerprint (+ designFingerprint): a phase without one (tests) always counts.
function changesSince(st, t, except) {
  const out = [];
  (Array.isArray(st.changes) ? st.changes : []).forEach((c, i) => {
    const at = isRecord(c) ? timeOf(c.at) : null;
    if (at != null && at > t) out.push({ kind: "change-request", n: i + 1, at: c.at });
  });
  const hist = Array.isArray(st.approvalHistory) ? st.approvalHistory : [];
  const unchanged = new Map(); // phase → the time of its re-approval that changed nothing
  for (const [phase, a] of Object.entries(isObj(st.approvals) ? st.approvals : {})) {
    const at = phase !== except && isRecord(a) ? timeOf(a.at) : null;
    if (at == null || at <= t) continue;
    if (sameApprovedContent(a, approvalInForceAt(hist, phase, t))) { unchanged.set(phase, at); continue; }
    out.push({ kind: "approval", phase, at: a.at });
  }
  // a task unticked after t (spec_complete_task {undo}) — the work was reopened: a finish or a sign-off older than it no
  // longer speaks for the feature once the task is done again.
  for (const u of Array.isArray(st.unticks) ? st.unticks : []) {
    const at = isRecord(u) && Number.isSafeInteger(u.n) ? timeOf(u.at) : null;
    if (at != null && at > t) out.push({ kind: "untick", task: u.n, at: u.at });
  }
  // an approval revoked after t (spec_approve {revoke}) — the phase is pending again, so a finish or a sign-off
  // older than it no longer speaks for the feature (the catalog kept calling it finished, drift said clean). Only a revocation
  // that removed an approval (a `partial` one withdrew waiting sign-offs: nothing was approved) and never of `except`.
  for (const h of hist) {
    const at = isRecord(h) && h.revoked === true && h.partial !== true && typeof h.phase === "string" && h.phase !== except ? timeOf(h.at) : null;
    if (at != null && at > t && !(unchanged.has(h.phase) && at < unchanged.get(h.phase))) out.push({ kind: "revoke", phase: h.phase, at: h.at });
  }
  return out;
}
// the approval record of `phase` in force at time t: its latest approval record (never a partial sign-off) at or
// before t, unless a revocation of that phase came after it (still at or before t). → the record | null
function approvalInForceAt(hist, phase, t) {
  let rec = null, recAt = -Infinity, revAt = -Infinity;
  for (const h of hist) {
    if (!isRecord(h) || h.phase !== phase || h.partial === true) continue;
    const at = timeOf(h.at);
    if (at == null || at > t) continue;
    if (h.revoked === true) { if (at >= revAt) revAt = at; }
    else if (at >= recAt) { rec = h; recAt = at; }
  }
  return rec && recAt > revAt ? rec : null;
}
// An approval and a history record signed off the same content: both fingerprinted, the same fingerprint and designFingerprint —
// or both carrying the whitespace-insensitive ones, equal: a re-approval after a whitespace-only edit changed nothing.
const sameApprovedContent = (a, rec) => isRecord(a) && isRecord(rec) && ((typeof a.fingerprint === "string" && !!a.fingerprint &&
  a.fingerprint === rec.fingerprint && (a.designFingerprint || null) === (rec.designFingerprint || null)) ||
  (typeof a.wsFingerprint === "string" && !!a.wsFingerprint && a.wsFingerprint === rec.wsFingerprint && (a.designWsFingerprint || null) === (rec.designWsFingerprint || null)));
// The phases revoked in `since` that no approval in it restores (a revoke then a re-approval reads "re-approved" alone).
function revokedSinceList(since) {
  const back = new Set(since.filter((x) => x.kind === "approval").map((x) => x.phase));
  return [...new Set(since.filter((x) => x.kind === "revoke" && !back.has(x.phase)).map((x) => x.phase))];
}
// The execution sign-off predates a change (a change request or a re-approval of another phase after it): it signed
// off a different feature — next_action asks for it again.
function executionSignOffStale(st) {
  const ex = isObj(st.approvals) && isRecord(st.approvals.execution) ? timeOf(st.approvals.execution.at) : null;
  return ex != null && changesSince(st, ex, "execution").length > 0;
}
// What came after the execution sign-off, localized: "the approval of tests and change request #2".
function signOffWhyText(st, lang) {
  const W = i18n.msg(lang).next.signOffWhy;
  const ex = isObj(st.approvals) && isRecord(st.approvals.execution) ? timeOf(st.approvals.execution.at) : null;
  const since = ex == null ? [] : changesSince(st, ex, "execution");
  const parts = [];
  const phases = [...new Set(since.filter((x) => x.kind === "approval").map((x) => x.phase))];
  if (phases.length) parts.push(W.approvals(phases.join(", ")));
  const crs = since.filter((x) => x.kind === "change-request").map((x) => "#" + x.n);
  if (crs.length) parts.push(W.changeRequests(crs.join(", ")));
  const un = [...new Set(since.filter((x) => x.kind === "untick").map((x) => "#" + x.task))]; // 1.16 U1
  if (un.length) parts.push(i18n.msg(lang).undo.signOffWhy(un.join(", ")));
  const rv = revokedSinceList(since); // 1.16 U review 3
  if (rv.length) parts.push(i18n.msg(lang).revoke.signOffWhy(rv.join(", ")));
  return parts.join(W.join);
}
// "change request #2, tasks re-approved, 1 implementing file not in the baseline (src/a.js)" — localized.
function staleFinishText(stale, lang) {
  const W = i18n.msg(lang).drift.staleWhy;
  const parts = [];
  const crs = stale.since.filter((x) => x.kind === "change-request").map((x) => "#" + x.n);
  if (crs.length) parts.push(W.changeRequests(crs.join(", ")));
  const phases = [...new Set(stale.since.filter((x) => x.kind === "approval").map((x) => x.phase))];
  if (phases.length) parts.push(W.approvals(phases.join(", ")));
  if (stale.newFiles.length) parts.push(W.newFiles(stale.newFiles.length, stale.newFiles.slice(0, 5).join(", ") + (stale.newFiles.length > 5 ? ", …" : "")));
  const un = [...new Set(stale.since.filter((x) => x.kind === "untick").map((x) => "#" + x.task))]; // 1.16 U1
  if (un.length) parts.push(i18n.msg(lang).undo.driftWhy(un.join(", ")));
  const rv = revokedSinceList(stale.since); // 1.16 U review 3
  if (rv.length) parts.push(i18n.msg(lang).revoke.driftWhy(rv.join(", ")));
  return parts.join("; ");
}
// spec_drift {name?} / `dev-spec drift [feature]`: per finished feature, the recorded files changed / missing / now
// present since the finish baseline. Only the recorded files are hashed. "Finished" here is phase complete AND a
// baseline (the catalog also needs it current and every tick verified): a baselined feature whose tasks are open again (append_tasks after finish) is
// `reopened`, listed apart and not hashed until it is finished again; one whose tasks are done again but changed since
// the finish (staleFinish) is `stale` — listed apart with why (verdict `stale` unless something drifted or a state file
// failed): finish it again. Its recorded files are still hashed: one that drifted puts the feature in `features` too
// (`stale: true`) and in `drifted` (verdict `drift`) — a stale baseline never hides a changed file (adding one file
// under a folder _Implements:_ names made the drift of another go unreported), and a re-finish would accept it. A state file that can't be read is an error (verdict `error` unless something
// drifted; a named feature that can't be read at all → ok:false), never "clean".
// opts.maxFiles / opts.maxBytes bound the work (SessionStart): over budget, nothing is hashed and the result says
// `skipped`. opts.activeOnly leaves archived features out (the SessionStart line is about the work in .specs/).
function drift(projectDir, name, opts = {}) {
  const root = path.resolve(projectDir);
  const named = name != null && String(name).trim() !== "";
  let sources;
  if (named) {
    const f = resolveFeature(projectDir, name);
    if (!f.ok) return { ok: false, error: f.error, code: f.code };
    // (1.41.1) a name that reaches a linked folder is feature-linked, as every reader answers it — never "not found" (locateFeatures
    // reads through the gate: the link is no folder there)
    const x = existingFeature(projectDir, name);
    if (x.linked) return { ok: false, linked: true, code: x.code, path: x.path, error: x.error };
    sources = locateFeatures(projectDir, name);
    if (!sources.length) return { ok: false, code: "feature-not-found", error: errs(projectDir).notFound(f.slug, f.root) };
  } else sources = featureDirs(projectDir);
  if (opts.activeOnly) sources = sources.filter((s) => !s.archived);
  const withBase = [];
  const unbaselined = [];
  const reopened = [];
  const stale = []; // [{ feature, archived, finishedAt, since, newFiles, why, drifted? }] — finished again needed (staleFinish)
  const errors = [];
  let lang = projectLang(projectDir);
  for (const s of sources) {
    const st = stateFromFile(projectDir, statePath(s.dir));
    if (named && typeof st.lang === "string") lang = normalizeLang(st.lang);
    if (st.invalid) { errors.push({ feature: s.slug, error: st.invalid }); continue; }
    if (!isObj(st.finished) || !isObj(st.finished.files)) { unbaselined.push(s.slug); continue; }
    const tracks = detectTracks(s.dir);
    if (detectPhase(s.dir, tracks) !== "complete") { reopened.push(s.slug); continue; }
    // Budgeted (SessionStart): the state-only check — no _Implements:_ walk before the hashing budget is even known. An
    // ARCHIVED feature is never walked either (the catalog's rule): it can't be finished again where it is, so a file
    // added later under a folder it once implemented kept drift at exit 1 for good, with a remedy (finish) that failed.
    // Its recorded files are still hashed, and a change request / re-approval newer than its baseline still makes it
    // stale — the CLI line then says to restore it first.
    const budgeted = opts.maxFiles != null || opts.maxBytes != null;
    const walk = !budgeted && !s.archived;
    const sf = staleFinish(projectDir, st, walk ? activeTasks(readIfExists(path.join(s.dir, "tasks.md")) || "", tracks) : "", { newFiles: walk });
    const staleEntry = sf ? { feature: s.slug, archived: s.archived, ...sf } : null;
    if (staleEntry) stale.push(staleEntry);
    withBase.push({ s, fin: st.finished, staleEntry });
  }
  if (named && errors.length && errors.length === sources.length) return { ok: false, error: errors[0].error, errors };
  const res = { ok: true, lang, features: [], drifted: [], unbaselined, reopened, stale, verdict: errors.length ? "error" : "clean" };
  for (const x of stale) x.why = staleFinishText(x, lang); // localized, for the CLI line
  if (errors.length) res.errors = errors;
  const recorded = withBase.reduce((n, x) => n + Object.keys(x.fin.files).length, 0);
  const rootReal = realRootOf(root);
  const over = () => {
    if (opts.maxFiles != null && recorded > opts.maxFiles) return true;
    if (opts.maxBytes == null) return false;
    let bytes = 0;
    for (const { fin } of withBase) for (const rel of Object.keys(fin.files)) {
      const abs = projectFileReal(root, rootReal, rel);
      try { if (abs) bytes += fs.statSync(abs).size; } catch { /* missing */ }
      if (bytes > opts.maxBytes) return true;
    }
    return false;
  };
  if (over()) return { ...res, skipped: true, recordedFiles: recorded, verdict: "skipped" };
  for (const { s, fin, staleEntry } of withBase) {
    const { unchanged, changed, missing, nowPresent, ignored } = baselineDrift(root, rootReal, fin);
    const d = { feature: s.slug, archived: s.archived, finishedAt: typeof fin.at === "string" ? fin.at : null, files: Object.keys(fin.files).length,
      unchanged, changed, missing, nowPresent, drifted: changed.length + missing.length + nowPresent.length > 0 };
    if (ignored.length) d.ignored = ignored;
    if (staleEntry) {
      staleEntry.drifted = d.drifted;
      if (!d.drifted) continue; // nothing recorded changed: listed in `stale` only (finish it again)
      d.stale = true;
    }
    res.features.push(d);
    if (d.drifted) res.drifted.push(s.slug);
  }
  if (res.drifted.length) res.verdict = "drift";
  else if (!errors.length && stale.length) res.verdict = "stale"; // not "clean": the baseline no longer covers the feature
  if (!res.features.length && !errors.length && !reopened.length && !stale.length) res.note = i18n.msg(lang).drift.none;
  return res;
}
// One finish baseline (state.finished) against the files now: the recorded files changed / missing / now present
// (missing at finish). Shared by spec_drift, next_action and a re-finish that replaces a drifted baseline.
function baselineDrift(root, rootReal, fin) {
  const changed = [], missing = [], nowPresent = [], ignored = [];
  let unchanged = 0;
  for (const [rel, was] of Object.entries(isObj(fin && fin.files) ? fin.files : {})) {
    const abs = projectFileReal(root, rootReal, rel);
    if (!abs || (was !== null && typeof was !== "string")) { ignored.push(rel); continue; }
    const now = fileHash(abs);
    if (was === null) { if (now === null) unchanged++; else nowPresent.push(rel); }
    else if (now === null) missing.push(rel);
    else if (now !== was) changed.push(rel);
    else unchanged++;
  }
  return { unchanged, changed, missing, nowPresent, ignored, drifted: changed.length + missing.length + nowPresent.length > 0 };
}

module.exports = { sectionFirstParagraph, oneLine, codeSpan, shortTitle, commitTitle, mergeSummaryOf, finishFeature, timeOf, round1, round2,
  stats, metrics, metricsLines, removeFeature, archiveFeature, renameFeature, manageFeature, stripSupersedes, blockLines,
  lineMap, supersedesMarkers, dirKey, resolveSupersedes, supersedesTrace, supersedesWarnings, acOneLine, catalogData,
  catalog, maybeRefreshCatalog, restoreFeature, fileHash, baselineFiles, recordFinishBaseline, staleFinish,
  changesSince, sameApprovedContent, executionSignOffStale, signOffWhyText, staleFinishText, drift, baselineDrift, __link };
