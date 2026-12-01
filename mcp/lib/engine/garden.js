"use strict";

/**
 * dev-spec-driven engine — the garden (1.43): ONE read-only report of the whole project by priority — every active feature's next
 * step and what its record contradicts, the roadmap, the project's own checks, the lessons, steering and the offers — each item with
 * what (its facts), why (`kinds`, once per code) and the command that acts on it. spec_doctor {all: true} · `dev-spec doctor --all`
 * · /spec-garden (which adds dev-guardian's local checkup). A report, never a gate: it approves, ticks, prunes and writes nothing.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade) — the lazy tier (engine/index.js LAZY): no hook and no frequent call needs it.
 * docs/maintainers/lifecycle.md → The garden.
 */
const fs = require("fs");
const path = require("path");
const i18n = require("../i18n.js");
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let withReadCache, specsRoot, projectLang, errs, featureDirs, detectTracks, auditFeature, scanTestCode, projectChecksReport, DOCTOR_CHECKS,
  roadmapReport, lessonsBlock, walkFeatureStates, specVersionStatus, guardianLauncherAudit, guardianOffer, guardianCli, isGuardianCheck,
  projectChecks, fastCheckOffer, trackSteeringFiles, readIfExists, PHASE_FILE, phaseFile, unverifiedLabel, codeLanguageOf, isDirSafe,
  taskBlocks, sharedTaskNumbers, taskMarkers;
function __link(E) { ({ withReadCache, specsRoot, projectLang, errs, featureDirs, detectTracks, auditFeature, scanTestCode, projectChecksReport, DOCTOR_CHECKS,
  roadmapReport, lessonsBlock, walkFeatureStates, specVersionStatus, guardianLauncherAudit, guardianOffer, guardianCli, isGuardianCheck,
  projectChecks, fastCheckOffer, trackSteeringFiles, readIfExists, PHASE_FILE, phaseFile, unverifiedLabel, codeLanguageOf, isDirSafe,
  taskBlocks, sharedTaskNumbers, taskMarkers } = E); }

const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// The tiers, in order: what makes every later answer untrustworthy, what stops the flow, the ordinary next work, hygiene, advice.
const GARDEN_TIERS = ["trust", "blocked", "next", "hygiene", "advice"];
// Every item's stable code, in tier order — the sort's second key (a `next` item is tiered by its step: trust, blocked or next).
const GARDEN_CODES = ["roadmap", "state", "unverified", "changed", "drift", "stale", "dependency-open", "roadmap-cycle", "next",
  "doctor", "project-check", "upgrade", "prune", "steering-file", "test-value", "code-language", "lesson-repeated", "guardian-offer",
  "fast-check-offer"];
// The items shown at most (a reply's bound). Past it the cut takes only what a per-feature command names again — the feature doctor
// items first, then the next-tier `next` items, from the bottom (the not-started features first) — never a trust or blocked item
// and never a project-level one; `more` says how many, of which codes and features. opts.max (the tests' small fixture) only.
const GARDEN_ITEMS_MAX = 120;
const DO_FIRST = 5; // doFirst: the first items outside the advice tier
// Within a code, the features in flight first (finish what is started), then the slug.
const STATUS_RANK = { executing: 0, complete: 1, finished: 2, planning: 3, "not-started": 4 };
// next_action's step (every literal step code the engine emits — next_action's, a spike's and the status line's) → its tier, from
// the facts the step's result and the audit carry. A step this table doesn't know reads as blocked: loud, never a quiet "next".
const nextTier = () => "next";
const GARDEN_STEP_TIER = {
  "re-review": () => "trust", // an approved artifact changed since its approval
  drift: () => "trust", // a finished feature's files changed since its finish
  verify: (n) => (n.suite ? "next" : "trust"), // a tick without its passing run — or, finished, the project checks to run again
  finish: (n, a) => (a.drift && a.drift.stale ? "trust" : "next"), // finish again: the finish baseline no longer describes it
  fix: (n) => (n.stateInvalid || n.roadmapInvalid ? "trust" : "blocked"),
  blocked: () => "blocked",
  fill: nextTier, approve: nextTier, tests: nextTier, tasks: nextTier, implement: nextTier, "sign-off": nextTier, finished: nextTier,
  decide: nextTier, promote: nextTier, archive: nextTier, pivot: nextTier,
};
const gardenStepTier = (step, next, audit) => (hasOwn(GARDEN_STEP_TIER, step) ? GARDEN_STEP_TIER[step](next, audit) : "blocked");
// The phases `/spec <feature> <phase>` takes and `dev-spec impact --phase` diffs.
const SPEC_PHASES = new Set(["requirements", "design", "test-plan", "eval-plan", "tasks"]);
const phaseOfFile = (file, kind) => Object.keys(PHASE_FILE).find((ph) => phaseFile(ph, kind) === file) || null;
// A next item's command — the one next_action's recommendation names for its step (mcp/tests/12-lifecycle-garden.js holds every
// step the fixtures reach to it), with three on purpose: fill → the command that writes the artifact (the recommendation names what
// to run after it), fix → /spec-doctor (it names each failing check with its fix — never an approval for a blocked item), +port's held
// anchor without a runnable _Verify:_ → /spec <f> tasks (the plan change the recommendation names first). A spike: its own command
// for every step. A governed phase: the role next_action's `role` names (the first missing, or the one that re-signs). A verify
// step's task without a runnable _Verify:_ → the run the user made, recorded with ITS exit code (i18n.recordRunLine: refuses as
// printed — never a pre-filled passing run); a task number two tasks share (`dups`) → the renumbering, never `done <f> <n>`.
function stepCommand(f, kind, n, dups) {
  const D = i18n.DEV_SPEC;
  if (kind === "spike") return `/spec-spike ${f}`;
  const role = n.role ? " --role " + n.role : "";
  switch (n.step) {
    case "re-review": return n.impact && n.impact.phases.length ? `${D} impact ${f} --phase ${n.impact.phases[0]}` : `/spec-doctor ${f}`;
    case "drift": return `/spec-review ${f} converge`;
    case "verify":
      if (n.suite) return `${D} finish ${f} --run`;
      if (dups.has(n.task)) return `/spec ${f} tasks`;
      if (n.runnable === false) return n.held ? `/spec ${f} tasks` : i18n.recordRunLine(f, n.task);
      return `${D} done ${f} ${n.task} --run`;
    case "finish": return `/spec-finish ${f}`;
    case "blocked": return `${D} next ${f} --waves`;
    case "fill": { const ph = phaseOfFile(n.file, kind); return `/spec ${f}` + (ph && SPEC_PHASES.has(ph) ? " " + ph : ""); }
    case "approve": {
      const ff = n.fastForward;
      if (ff) return `/approve ${f} --through ${ff.through}` + (ff.role ? " --role " + ff.role : "");
      return `/approve ${f} ${n.pendingGates[0]}` + role;
    }
    case "tests": return `/spec ${f} tests`;
    case "tasks": return `/spec ${f} tasks`;
    case "implement": return `/executeTask ${f}`;
    case "sign-off": case "finished": return `/approve ${f} execution` + role;
    default: return `/spec-doctor ${f}`; // fix, and a step this table doesn't know
  }
}
// One feature's `next` item from its next_action result (null: a finished feature with nothing left — no step to take). dups: the
// task numbers two of its tasks share (the WHOLE tasks.md — sharedTaskNumbers).
function nextItem(f, audit, n, dups) {
  const step = n.step;
  if (step === "finished" && !n.signOff) return null;
  const it = { tier: gardenStepTier(step, n, audit), code: "next", feature: f, step };
  if (n.task != null) it.task = n.task;
  if (step === "verify" && !n.suite && dups.has(n.task)) it.renumber = [n.task]; // 1.43 fix 2: the renumbering first
  else if (n.runnable === false) it.runnable = false; // 1.43 fix 2: no runnable _Verify:_ (its label says what to do)
  if (n.held) it.held = true;
  if (step === "fill" && n.file) it.file = n.file;
  if (step === "approve" && n.pendingGates.length) it.phase = n.pendingGates[0];
  if (step === "fix") {
    if (n.refusedGate) Object.assign(it, { phase: n.refusedGate.phase, failing: n.refusedGate.failing });
    else if (n.blocked) it.blocked = n.blocked;
    else it.failing = audit.doctor.failing.map((c) => c.id);
  }
  if (step === "re-review") it.files = n.changedSinceApproval;
  if (step === "drift" && audit.drift) it.changed = audit.drift.changed.length + audit.drift.missing.length + audit.drift.nowPresent.length;
  if (n.suite) it.suite = n.suite.map((x) => x.name);
  if (n.signOff) it.signOff = n.signOff;
  if (step === "finish" && audit.drift && audit.drift.stale) it.again = true;
  if (n.outcome) it.outcome = n.outcome;
  it.command = stepCommand(f, audit.kind, n, dups);
  return it;
}
// dev-guardian's CLI, read-only, as a runnable line quoted like every DEV_SPEC line (i18n cliQuote; a path no quoting survives in both
// shells gets a placeholder): `status --project .` (open findings by severity, both deltas) and `dashboard --project .` (every open
// finding with its fingerprint, a page it writes under .guardian/) — no network either (dev-guardian's SECURITY.md).
function guardianCliLine(cli, sub) {
  const q = i18n.cliPrefix(cli);
  return (q.includes(String(cli).replace(/\\/g, "/")) ? q : 'node "<dev-guardian>/cli/dev-guardian.mjs"') + " " + sub + " --project .";
}
// The task numbers two of a feature's tasks share are tasks.js sharedTaskNumbers(dir) — the WHOLE tasks.md, as doctor's
// duplicate-tasks reads it (1.43 fix 3), +port's held note and its gate too (1.44) — so no item names `done <f> <n>` for such a number.
// The numbers whose block (the whole tasks.md) has no runnable _Verify:_ (taskMarkers drops a [slot] — portSchedule's `runnable`,
// next_action's verify step and `done --run`'s commands read the same): their run is the one made by hand (1.44). The read is the
// garden's cached one and the scan is memoized by text: no fs call.
function noRunnableNumbers(s) {
  return new Set(taskBlocks(readIfExists(path.join(s.dir, "tasks.md")) || "").filter((b) => !taskMarkers(b).verify.length).map((b) => b.number));
}
// The prune item's runnable lines the CLI report prints (`commands` keeps them all); the rest are named: "N more: <features>".
const PRUNE_LINES = 5;
// A project check's fix where its own detail names none.
const PROJECT_CHECK_FIX = { steering: { command: "/spec-setup" }, "reference-examples": { file: ".specs/steering/structure.md" } };
const TESTING_STANDARDS = "testing-standards.md";

// spec_doctor {all: true} / `dev-spec doctor --all`. → { ok, lang, features, archived, tiers, doFirst, items, kinds, guardian, more } |
// { ok: false, error } (no .specs/). Stable codes and tiers English; the texts (`kinds`, a project check's detail, the offers) in the
// PROJECT language. One read-cache scope, one walk of the test code (the doctors share it), no traceability matrix.
function garden(projectDir, opts = {}) {
  return withReadCache(() => gardenRun(projectDir, opts));
}
function gardenRun(projectDir, opts) {
  const root = specsRoot(projectDir);
  if (!isDirSafe(root)) return { ok: false, error: errs(projectDir).noSpecs(root) }; // a `.specs` FILE is no .specs/ either
  const lang = projectLang(projectDir);
  const G = i18n.msg(lang).garden;
  const dirs = featureDirs(projectDir);
  const active = dirs.filter((s) => !s.archived);
  let scanned;
  const ctx = { scan: () => scanned || (scanned = scanTestCode(projectDir)) }; // ONE walk of the test code, only when a doctor needs it
  const audits = active.map((s) => ({ s, tracks: detectTracks(s.dir), ...auditFeature(projectDir, s, ctx) }));
  const statusOf = new Map(audits.map((a) => [a.s.slug, a.audit.status]));
  const items = [], rank = new Map();
  const add = (it, slug) => { items.push(it); if (slug && STATUS_RANK[statusOf.get(slug)] !== undefined) rank.set(it, STATUS_RANK[statusOf.get(slug)]); };

  // The project's own checks — once (the doctor repeats them per feature). A roadmap.json that can't be read: ONE trust item (every
  // feature's next step is to repair it — folded here, never a fix item each).
  const projectIds = new Set(DOCTOR_CHECKS.filter((e) => e.project).flatMap((e) => e.emits || [e.id]));
  const pc = projectChecksReport(projectDir, lang);
  const roadmapBad = pc.find((x) => x.id === "roadmap" && x.status === "fail");
  if (roadmapBad) add({ tier: "trust", code: "roadmap", detail: roadmapBad.detail, features: active.map((s) => s.slug), file: ".specs/roadmap.json" });
  for (const x of pc) {
    if (x === roadmapBad || (x.status !== "warn" && x.status !== "fail")) continue;
    add(Object.assign({ tier: x.status === "fail" ? "blocked" : "hygiene", code: "project-check", check: x.id, detail: x.detail }, PROJECT_CHECK_FIX[x.id] || {}));
  }

  // Each feature: its next step, the trust facts that step does not name, its doctor's warnings and failures (a fix step names those).
  for (const { s, audit, next } of audits) {
    const f = s.slug;
    if (!next) { add({ tier: "trust", code: "state", feature: f, detail: audit.error, command: `/spec-doctor ${f}` }, f); continue; }
    const step = next.step;
    const dups = sharedTaskNumbers(s.dir);
    if (!next.roadmapInvalid) { const it = nextItem(f, audit, next, dups); if (it) add(it, f); }
    if (audit.unverified.length && !(step === "verify" && !next.suite)) {
      // a number two tasks share: `done <f> <n> --run` would tick (or re-run) whichever copy is open or first — the renumbering
      // (`renumber`); every other task keeps its `done` line: the command is the first unique number's (1.43 fix 3, R3-GARDEN-01) —
      // `--run` when its _Verify:_ names a command, else the run made by hand with ITS exit code (i18n.recordRunLine, next_action's
      // writer: it refuses as printed). 1.44: such a task's entry is a copy carrying `runnable: false` — a UNIQUE number only (a shared
      // number's copies may differ, and its line is the renumbering); the audit's own entries (spec_upgrade's) are never mutated.
      const shared = audit.unverified.map((t) => t.number).filter((n) => dups.has(n));
      const noRun = noRunnableNumbers(s);
      const tasks = audit.unverified.map((t) => (!dups.has(t.number) && noRun.has(t.number) ? Object.assign({}, t, { runnable: false }) : t));
      const own = tasks.filter((t) => !dups.has(t.number));
      add(Object.assign({ tier: "trust", code: "unverified", feature: f, tasks }, shared.length ? { renumber: shared } : {},
        { command: !own.length ? `/spec ${f} tasks` : own[0].runnable === false ? i18n.recordRunLine(f, own[0].number) : `${i18n.DEV_SPEC} done ${f} ${own[0].number} --run` }), f);
    }
    if (audit.changedSinceApproval.length && step !== "re-review") {
      const ph = phaseOfFile(audit.changedSinceApproval[0], audit.kind);
      add({ tier: "trust", code: "changed", feature: f, files: audit.changedSinceApproval,
        command: ph && SPEC_PHASES.has(ph) ? `${i18n.DEV_SPEC} impact ${f} --phase ${ph}` : `/spec-doctor ${f}` }, f);
    }
    const dr = audit.drift;
    if (dr && dr.drifted && step !== "drift") add({ tier: "trust", code: "drift", feature: f, changed: dr.changed.length + dr.missing.length + dr.nowPresent.length, command: `/spec-review ${f} converge` }, f);
    if (dr && dr.stale && step !== "finish" && step !== "drift") add({ tier: "trust", code: "stale", feature: f, command: `/spec-finish ${f}` }, f);
    const warn = audit.doctor.warnings.filter((id) => !projectIds.has(id));
    const fails = step === "fix" ? [] : audit.doctor.failing.map((c) => c.id).filter((id) => !projectIds.has(id));
    if (warn.length || fails.length) add({ tier: "hygiene", code: "doctor", feature: f, warn, fails, command: `/spec-doctor ${f}` }, f);
  }

  // The roadmap: work started ahead of its dependency, cycles (a broken roadmap.json has no dependencies to read: its item above).
  if (!roadmapBad) {
    const rm = roadmapReport(projectDir);
    for (const x of rm.features || []) {
      if (x.blocked && (x.phase === "executing" || x.phase === "complete")) add({ tier: "blocked", code: "dependency-open", feature: x.name, deps: x.unmetDeps, command: "/roadmap" }, x.name);
    }
    for (const c of rm.cycles || []) add({ tier: "blocked", code: "roadmap-cycle", cycle: c, command: "/roadmap" });
  }

  // Older specs: what /spec-upgrade applies or names (the audit above carries it) — ONE project item naming the features. The stamp
  // of a roadmap.json that can't be read is unknown, never "behind" (its own trust item says to repair it; spec_upgrade refuses it).
  const ver = roadmapBad ? null : specVersionStatus(projectDir);
  const launcher = !!guardianLauncherAudit(projectDir, lang, false);
  const older = audits.filter(({ audit: a }) => !a.error && (a.tracksPending || a.history.seed.length || a.history.skip.length || a.bareAcIds.length ||
    a.reservedPacks.length || a.reservedMarkers.length || a.designReuseDue)).map(({ s }) => s.slug);
  if (older.length || (ver && ver.behind) || launcher) {
    add(Object.assign({ tier: "hygiene", code: "upgrade", features: older }, ver && ver.behind ? { stamp: { from: ver.from, to: ver.to } } : {},
      launcher ? { launcher: true } : {}, { command: "/spec-upgrade" }));
  }

  // Advice — never a blocker. The +tdd features whose plan is done: the pruning pass can run there (which tests could go is that
  // pass's answer, on the features the user picks — its probes run tests on broken code).
  const ready = audits.filter(({ audit: a, tracks }) => !a.error && tracks.includes("tdd") && ((a.tasks.total > 0 && a.tasks.done === a.tasks.total) || a.status === "finished"))
    .map(({ s }) => s.slug);
  // (the pass runs per feature, on the ones the user picks: one runnable line per feature, `commands` — never one `command` a batch
  // would run; the text says a finished one reopens)
  if (ready.length) add({ tier: "advice", code: "prune", features: ready, commands: ready.map((f) => `/spec-review ${f} prune`) });
  // A track's steering file missing (its accessor: a track pack's too) — one item per track and file, the features named. Present means
  // present AND readable: a folder of that name, a link (the read gate) or a file that can't be read is no steering file.
  const steeringDir = path.join(root, "steering");
  const missing = new Map();
  for (const { s, tracks } of audits) {
    for (const t of tracks) for (const file of trackSteeringFiles(t)) {
      if (readIfExists(path.join(steeringDir, file)) != null) continue;
      const key = t + "\n" + file;
      (missing.get(key) || missing.set(key, { track: t, file, features: [] }).get(key)).features.push(s.slug);
    }
  }
  for (const m of missing.values()) add({ tier: "advice", code: "steering-file", track: m.track, file: m.file, features: m.features, command: `${i18n.DEV_SPEC} steering ${m.file}` });
  // testing-standards.md present and readable (else the steering-file item: its scaffold carries the rule — never both) with no line
  // naming the pruning pass —
  // ONE predicate: every language's template writes `/spec-review <feature> prune` in its Test Value section (a section rewritten
  // without the command reads as missing: one advice line, never a blocker).
  const tdd = audits.filter(({ tracks }) => tracks.includes("tdd")).map(({ s }) => s.slug);
  const text = tdd.length ? readIfExists(path.join(steeringDir, TESTING_STANDARDS)) : null;
  if (text != null && !text.split(/\r?\n/).some((l) => l.includes("/spec-review") && /\bprune\b/.test(l))) {
    add({ tier: "advice", code: "test-value", features: tdd, file: ".specs/steering/" + TESTING_STANDARDS, command: PROJECT_CHECK_FIX.steering.command }); // the steering check's
  }
  // No code language recorded (tech.md's `_Code language:_` — scaffold.js codeLanguageOf, "not recorded" as doctor reads the line: the
  // stub's slot is no answer) while an active feature exists: ONE project item; /spec-adopt code-language asks, records it, then offers
  // the review of the existing code.
  if (active.length && !codeLanguageOf(projectDir)) add({ tier: "advice", code: "code-language", file: ".specs/steering/tech.md", command: "/spec-adopt code-language" });
  // A lesson repeated — one (cause, target) in two features or more, active and archived (spec_metrics' one walk, its lessons block).
  const lb = lessonsBlock(projectDir);
  walkFeatureStates(projectDir, [lb.visit]);
  const lessons = lb.result();
  for (const g of (lessons && lessons.repeated) || []) {
    add({ tier: "advice", code: "lesson-repeated", cause: g.cause, target: g.target, features: g.features, lessons: g.lessons, command: "/spec-report metrics" });
  }
  const offer = guardianOffer(projectDir, lang);
  if (offer) add({ tier: "advice", code: "guardian-offer", text: offer, command: `${i18n.DEV_SPEC} init --guardian` });
  const fast = fastCheckOffer(projectDir, lang);
  if (fast) add({ tier: "advice", code: "fast-check-offer", check: fast.name, text: fast.note });

  // The order: tier → code → the feature's status → its slug. Then the cap, then doFirst and the codes' why.
  const key = (it) => [GARDEN_TIERS.indexOf(it.tier), GARDEN_CODES.indexOf(it.code), rank.has(it) ? rank.get(it) : -1];
  items.sort((a, b) => {
    const x = key(a), y = key(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
    const fa = a.feature || "", fb = b.feature || "";
    return fa < fb ? -1 : fa > fb ? 1 : 0;
  });
  const tiers = Object.fromEntries(GARDEN_TIERS.map((t) => [t, items.filter((it) => it.tier === t).length])); // ALL items, before the cap
  const max = Number.isSafeInteger(opts.max) && opts.max >= 0 ? opts.max : GARDEN_ITEMS_MAX;
  let over = items.length - max;
  const cut = new Set();
  const cutFrom = (pick) => { for (let i = items.length - 1; i >= 0 && over > 0; i--) if (!cut.has(items[i]) && pick(items[i])) { cut.add(items[i]); over--; } };
  cutFrom((it) => it.code === "doctor");
  cutFrom((it) => it.code === "next" && it.tier === "next");
  const shown = items.filter((it) => !cut.has(it));
  const more = { items: cut.size };
  if (cut.size) {
    const cutList = [...cut];
    more.byCode = { doctor: cutList.filter((it) => it.code === "doctor").length, next: cutList.filter((it) => it.code === "next").length };
    more.features = [...new Set(cutList.map((it) => it.feature))].sort();
  }
  const doFirst = shown.map((it, i) => [it, i]).filter(([it]) => it.tier !== "advice").slice(0, DO_FIRST).map(([, i]) => i);
  const kinds = {};
  for (const it of shown) if (!hasOwn(kinds, it.code)) kinds[it.code] = { why: G.why[it.code] };
  const dg = guardianCli(null, path.resolve(projectDir));
  const guardian = { installed: !!dg, gate: projectChecks(projectDir).checks.some((c) => isGuardianCheck(c.name, c.command)) };
  if (dg) Object.assign(guardian, { status: guardianCliLine(dg, "status"), dashboard: guardianCliLine(dg, "dashboard") });
  return { ok: true, lang, features: active.length, archived: dirs.length - active.length, tiers, doFirst, items: shown, kinds, guardian, more };
}

// ---------------------------------------------------------------------------
// The CLI's report of a garden() result (`dev-spec doctor --all`), in the result's (the project's) language — the result itself carries
// no rendered line (mcp.md → Lean replies). Each item: #n, its feature, what (rendered from its facts — the texts that already say it
// reused: the upgrade audit's, the status line's step labels, spec_metrics' repeated lesson), then its command; each code's why once.
// ---------------------------------------------------------------------------
function gardenWhat(it, lang) {
  const M = i18n.msg(lang), G = M.garden, U = M.upgrade.item;
  switch (it.code) {
    case "roadmap": return it.detail + (it.features.length ? " " + G.what.roadmapFeatures(it.features.join(", ")) : "");
    case "state": return it.detail;
    case "unverified": { // each task with its reason: a unique number under its `done` line — `--run`, or (1.44) the run made by hand
      // for a task with no runnable _Verify:_ —, a number two tasks share under the renumbering; the group of the task the command
      // names (the first unique number) first
      const own = it.tasks.filter((t) => !(it.renumber || []).includes(t.number)), shared = it.tasks.filter((t) => !own.includes(t));
      const runs = own.filter((t) => t.runnable !== false), byHand = own.filter((t) => t.runnable === false);
      const groups = [runs.length ? U.verify(unverifiedLabel({ unverifiedDetail: runs }, lang), it.feature) : "",
        byHand.length ? G.what.noRunnableList(unverifiedLabel({ unverifiedDetail: byHand }, lang), it.feature) : ""];
      if (own.length && own[0].runnable === false) groups.reverse();
      return groups.concat(shared.length ? G.what.renumber(unverifiedLabel({ unverifiedDetail: shared }, lang), it.feature) : "").filter(Boolean).join(" — ");
    }
    case "changed": return U.reReview(it.files.join(", "), it.command.startsWith(i18n.DEV_SPEC + " impact ") ? it.command : "");
    case "drift": return U.drift(it.changed, it.feature);
    case "stale": return U.stale(it.feature);
    case "next": return gardenStepLabel(it, lang);
    case "dependency-open": return G.what.dependencyOpen(it.deps.join(", "));
    case "roadmap-cycle": return G.what.cycle(it.cycle.join(" → "));
    case "doctor": return G.what.doctor(it.warn.join(", "), it.fails.join(", "));
    case "project-check": return `${it.check}: ${it.detail}`;
    case "upgrade": return G.what.upgrade(it.features.join(", "), it.stamp ? it.stamp.from : null, it.stamp ? it.stamp.to : null, !!it.launcher);
    case "prune": return G.what.prune(it.features.length); // the count (1.44): the commands and "N more: <features>" name each one, once
    case "steering-file": return G.what.steeringFile(it.track, it.file, it.features.join(", "));
    case "test-value": return G.what.testValue;
    case "code-language": return G.what.codeLanguage;
    case "lesson-repeated": return M.metrics.lessonsRepeated(it.cause, it.target, it.features.join(", "), it.lessons).trim();
    case "guardian-offer": case "fast-check-offer": return it.text;
    default: return it.code;
  }
}
// A next item's step, in the status line's own words (claudeCode.statusLine.steps) — drift and a fix without a gate in the audit's.
function gardenStepLabel(it, lang) {
  const M = i18n.msg(lang), SL = M.claudeCode.statusLine.steps;
  if (it.step === "drift") return M.upgrade.item.drift(it.changed || 0, it.feature);
  if (it.renumber) return M.garden.what.renumber(it.renumber.map((n) => "#" + n).join(", "), it.feature); // a number two tasks share
  if (it.step === "verify" && it.runnable === false && !it.held) return M.garden.what.noRunnable(it.task, it.feature); // never "verify task n"
  if (it.step === "finished") return SL["sign-off"]({ again: it.signOff === "stale" });
  if (it.step === "fix" && !it.phase) return it.blocked ? SL.blocked({}) : M.upgrade.item.fix((it.failing || []).join(", "));
  const facts = { files: it.files || [], file: it.file, phase: it.phase, task: it.task, suite: it.suite, outcome: it.outcome, again: !!it.again };
  const label = hasOwn(SL, it.step) ? SL[it.step](facts) : it.step;
  return it.step === "fix" && it.failing && it.failing.length ? `${label}: ${it.failing.join(", ")}` : label;
}
function gardenLines(r, lang = r.lang) {
  if (!r.ok) return [r.error];
  const G = i18n.msg(lang).garden;
  const counts = GARDEN_TIERS.filter((t) => r.tiers[t]).map((t) => `${G.tierShort[t]} ${r.tiers[t]}`).join(" · ");
  const out = [G.head(r.features, r.archived, counts)];
  if (!r.features) out.push(G.noFeatures);
  const line = (it, i) => {
    const what = gardenWhat(it, lang);
    const head = `#${i + 1} ` + (it.feature ? it.feature + " — " : "");
    if (it.command && what === it.command.split(" ")[0]) return head + it.command; // a label that is the command's head (/spec-finish)
    const act = it.command && !what.includes(it.command) ? " → " + it.command
      : it.commands ? " → " + it.commands.slice(0, PRUNE_LINES).join(" · ") + (it.commands.length > PRUNE_LINES // prune: one per feature, at most 5
        ? " · " + G.what.pruneMore(it.commands.length - PRUNE_LINES, it.features.slice(PRUNE_LINES).join(", ")) : "") // the rest named
      : !it.command && it.file && !what.includes(it.file) ? " → " + it.file : "";
    return head + what + act;
  };
  if (!r.items.length) out.push(G.nothing);
  if (r.doFirst.length) { out.push("", G.doFirst); for (const i of r.doFirst) out.push("  " + line(r.items[i], i)); }
  const why = new Set();
  for (const t of GARDEN_TIERS) {
    const list = r.items.map((it, i) => [it, i]).filter(([it]) => it.tier === t);
    if (!list.length) continue;
    out.push("", G.tier[t]);
    for (const [it, i] of list) {
      out.push("  " + line(it, i));
      if (!why.has(it.code) && r.kinds[it.code]) { why.add(it.code); out.push("      " + G.whyLine(r.kinds[it.code].why)); }
    }
  }
  if (r.more.items) out.push("", G.more(r.more.items, r.more.features.join(", ")));
  if (r.guardian.installed) out.push("", G.guardian);
  out.push("", G.report);
  return out;
}

module.exports = { garden, gardenLines, GARDEN_TIERS, GARDEN_CODES, GARDEN_STEP_TIER, gardenStepTier, GARDEN_ITEMS_MAX, __link };
