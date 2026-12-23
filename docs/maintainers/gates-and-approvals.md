# Gates, approvals and change history

Maintainer notes, one topic of the map in [CLAUDE.md](../../CLAUDE.md) — the index and the hard constraints.
What an approval checks, the order next_action walks, what changes after an approval, roles, undo / revoke / waivers,
flows, feature sizes and the change kind, the bugfix kind. The rules come first; how they came to be — the releases and
review findings — is in History at the end.

## Gates — an approval is a gate, not a stamp
- **The check registry — a check is defined ONCE** (engine/doctor.js `DOCTOR_CHECKS`, in the doctor's order). An entry:
  `id` (stable; several in `emits`; `family` matches a pack's `<name>-sections`) · `phase` (next_action ranks a failure by it
  — `CHECK_PHASE` is derived; none = the current phase) · `applies(c)` / `run(c)` → `{status, detail}` or
  `[{id, status, detail}]` (no `run`: approval-only, `eval-sets`) · `gate` — probes by name (the phase's, else `all`), each
  `(c) → [[ok, detail, id?], …]`, an id's first failing condition counts · `last` (runs after the others, kept at its place:
  `cross-feature-acs`, which the lean doctor skips once the verdict is warn / fail) · `warnsOnly` (doctor warns where the
  approval refuses: success-criteria, priorities, reproduction, constitution-check = `STATUS_DOCTOR_WARNS` — a forced
  approval failing only these is no `fix` step) · `project` (1.43 — its `applies` / `run` read no feature input, only
  projectDir, root, lang, fm, m, lean, checks: the garden runs it ONCE over a project context, `projectChecksReport()` — a
  project without a feature still reports it; the doctor never reads the field. Today roadmap, guard-floor (1.46),
  observed-unguarded, fast-check, steering, reference-examples; mcp/tests/12-lifecycle-garden.js holds the property both ways over a throwing Proxy). **A new check = one entry** (+ its probe and its place in `GATES` when an
  approval requires it). mcp/tests/06-gates-registry.js: every id doctor emits and `approvalChecks` refuses on is
  registered, once (`phase-order` is approvePhase's own).
- **One context per call.** `specDoctor` (`doctorRun`) runs the entries over ONE `checkContext` (feature, tracks, kind,
  language, `.state.json`; each artifact read once, `c.read`; `CHECK_VIEWS` computed on first use). `nextAction` runs the
  lean doctor and reads its context (phase, size, flow, gate walk, approvals in force, active tasks, verification, project
  checks…) — never recomputes them; `approvalChecks` builds its own. **A `live` view** (the active tasks and their blocks,
  `vs`, `suite`) depends on the missing packs' markers noted so far in the call (`ghostMarkers` — traceCheck's
  `_Supersedes:_`, featureOverlaps or crossFeatureAcs may note another feature's): kept only while those are unchanged —
  why an approval never reuses the doctor's context.
- **`GATES` — what each approval runs, in order** (`approvalChecks`). First its artifact: missing, its track off, or
  unreadable (`c.exists` = present AND readable — a folder of that name, EACCES, EBUSY → `unreadable`) = nothing to approve,
  an error even with force (`gates.approveNothing` / `gates.approveUnreadable`). Then the probes (`id` or `id:probe`); a
  phase not listed requires nothing:

  | phase | probes, in order |
  |---|---|
  | classification | placeholders |
  | requirements | ears, placeholders, clarifications, success-criteria, priorities, ac-uniqueness (+ reproduction: a bugfix) |
  | design | placeholders, constitution-check, `design-weigh:reuse` (design-reuse — a size m / l plain feature's Reuse & Integration, 1.28; a bugfix signs off bug.md: root-cause, reproduction, placeholders), then `<track>-sections`, `ui-design-system` (1.35 — a size m / l +ui feature's Design System Usage rows against the registry), clarifications |
  | test-plan · eval-plan | placeholders, traceability · placeholders |
  | tests | `tests-in-code` (+tdd with test-plan.md: every planned T-ID named by a test file), `eval-sets` (+ai with eval-plan.md: evals/golden.json the feature's own, neither empty nor the sample) |
  | tasks | placeholders, `placeholders:realTasks` (a real task beyond the scaffold's), traceability, `port-verify` (1.36 — a size m / l +port feature's baseline and differential check, each with a runnable `_Verify:_`), task-deps; a change's plan (change.md): ears, placeholders, clarifications, ac-uniqueness, realTasks, change-scope, traceability, task-deps |
  | execution | spec_finish's blockers (`finishFeature(…, {gateOnly: true})`) |
- **Doctor agrees with the gates.** An approval check is also a doctor check that fails on what the approval refuses —
  `clarifications` counts requirements.md, a bugfix's bug.md AND design.md's own markers (`doctor.clarificationsOpenDesign`;
  the design gate refuses on them); while design.md is still a later phase's draft (`c.laterFiles` — it holds placeholders,
  as a +tdd / +api import's half-imported design does) its questions WARN, named, and never fail the requirements phase (1.30's
  rule; a fail stays a fail, its detail naming both). The status still depends on whether design.md holds other placeholders
  — core fails, +tdd warns, in the same phase on the same question: moving core to warn would make the gate's report quieter,
  moving +tdd to fail would undo the 1.30 ruling (1.43 B6).
- **Approve gate.** `approvePhase()` refuses (`refused`, `failing`, `checks`) while a check fails; `force:true` (`--force`)
  records it `forced: true` + the failing ids (doctor's `approval-gates` and the roadmap flag it; a clean re-approval
  replaces it). The refusal (`gates.approveRefused`) names `/spec-doctor` and the CLI's doctor line, and force only under a
  condition: when the user explicitly accepts these failing checks (1.42, UX-04 — never as an equal option). Before the gate: an invalid `.state.json` or unreadable `roadmap.json` refuses; a spike approves only
  `execution`, a change only `tasks` / `execution` (`sizes.noGate`).
- **Approval stamps — which later rules an approval is held to.** `approvePhase()` stamps every design approval `weigh`,
  `reuse`, `reuseGate`, `designSystem` (1.35), `silent` (1.41) and `exposed` (1.62), and every design AND test-plan approval `critical` (1.33), on
  `approvals[phase]` and its history record. A warn whose stamp an approval lacks passes with an "approved before X" note —
  design-tradeoffs / design-risks (`weigh`, 1.17), design-reuse (`reuse`, 1.19; `reuseGate`, 1.28: its m / l fail),
  design-silent-regressions (`silent`, 1.41 — quality.md → Silent Regressions),
  `critical-flows` / `critical-flow-tests` (`critical`, 1.33), `exposed-surface` (`exposed`, 1.62), `ui-design-system` (`designSystem`, 1.35 — quality.md →
  Design-system registry; this check reads a file OUTSIDE the feature, so a design approved cleanly under it and unchanged
  since only warns when the registry moves on — `designSystemSettled`): a finished feature is never asked to reopen what it signed off (quality.md →
  The stamp scheme, Critical flows). A new warn on an approved artifact → a new stamp key here. The two warns with none, on
  purpose: `ui-deprecated` (1.37 — quality.md → Design-system registry) reports the registry of TODAY, a component the team
  marked `_Deprecated:_` after the design's approval, never a rule the approval was held to — so it is never a fail, and it
  is not run once the feature has a finish recorded (what it built is history); `ui-states` (1.38 — quality.md → UI state
  matrix) judges only the matrix the 1.38 scaffold writes, recognised by a header cell no earlier design holds, so an older
  approval has nothing to be flagged for — a warn at m / l / no size, a note at s, never a fail, in no gate, not run after a
  finish either.
- **Phase order.** An EARLIER phase in `pendingGateList()` (phases with an artifact — a missing file never blocks forever),
  or an earlier approved phase whose content changed (`changedApprovedPhases()`: by content — never `byDate` or whitespace;
  a deleted approved artifact counts), adds the failing check `phase-order` (`gates.phaseOrder` / `phaseOrderChanged`) —
  refused unless forced; not for `execution`. `approveThrough` stops there (`stopReason: "refused"`); `fastForwardPlan`
  offers none while a changed approved phase lies at or before its end.
- **Governance read fail closed.** A `roadmap.json` that can't be read (`roadmapError()`: not JSON — a merge's conflict
  markers — or the wrong shape) is never "no roles, no checks": `governanceError()` → `{ok: false, roadmapInvalid: true,
  code: "roadmap-invalid"}` + `gates.roadmapUnreadable` from `approvePhase` (a dry run too), `approveThrough`,
  `revokeApproval`; spec_finish blocks on `roadmap`; both doctors fail `roadmap` (`roadmapGovernanceCheck()`); next_action's
  one step is `fix` + `roadmapInvalid`; `backlog` (list) refuses like milestone / depend. Ticking stays possible
  (evidenceMode reads its ONE flag fail-closed from the raw text; a nested map can't be read that way).
- **Placeholders — a lookup, never a guess from the shape.** `placeholderReport()` flags a bracket only when its normalized
  text (`placeholderKey()`: case, spacing, `…`/`...`) is one a scaffold writes — `templateSets()`, rendered from
  `templateCorpus()` by `npm run build` into `engine/corpus.generated.json` (at runtime when its stamp is stale —
  architecture.md → The build): every i18n builder, track combination and kind, `acPlaceholder` / `taskAcPlaceholder`, the
  steering / custom stubs, `[fill me in]` — plus `LEGACY_TEMPLATE_PLACEHOLDERS` (an older release's template texts its specs
  still hold), `isGenericSlot()` (TODO upper-case only — "todo" is a PT/ES word —, TBD, TBC, FIXME, `...`, `…`, a/por
  definir), the project's templates' slots (templates-imports-exports.md → Project templates) and `> **TODO**`. Any other
  bracket is content (`[free: 60, pro: 600]`). **Add or reword a template bracket → `npm run build`**; a NEW builder or
  artifact-writing message joins `templateCorpus()` (the test "every fresh scaffold artifact reads 'placeholder'" catches a
  miss). `artifactState()` = missing / placeholder / filled.
- **Brackets by place.** `[]` / `[ ]` (corpus key `""`) and `[...]` / `[…]` are slots only as a field's WHOLE value
  (`bracketPlaceholders()` → `wholeValueAt()`: after a list marker / checkbox / quote or a label's colon, a table cell, a
  " · " item) — never glued (`[]string`) or inside a sentence. `scanBrackets()` walks outermost first and descends into a
  non-placeholder group (a half-edited sentence still reports its `[N]`); it skips syntax (links, footnotes, callouts, wiki
  links, `x[0]`, checkboxes), stable tags / IDs, `[NEEDS CLARIFICATION]`, the legacy `[none beyond core]`, comments and
  fences; code spans are opaque except a template's code-span slot (`templateSets().code`) and a template slot that is an
  `_Implements:_` value in backticks (`implementsCodeSlots()`, review 9 — `` _Implements: `[path …]`_ `` passed the tasks gate).
- **Linear, always.** `RE_STABLE_BRACKET`'s list separator is `\s*(?:[,;/]\s*)?` (`\s*[,;/]?\s*` backtracks 2^k).
  `scanBrackets()` finds every closer in ONE stack pass (`bracketCloser()`) and walks an explicit stack — no recursion per
  nesting level; a group longer than `SLOT_MAX` (1,000) is keyed nowhere (only `isGenericSlot`'s `[TODO: …]` prefix is
  read); `hasProseOutsideBrackets()` is one pass (an open-`[` stack emptied per line + a difference array).
- **bug.md is evidence** (`bugPlaceholders()` — `artifactReport`, `bugSectionFilled()`): it quotes `[object Object]`,
  `[Error: …]`; a template text counts only as one of the report's slots (`bugTemplateSlots()`) or in a section with no prose
  outside brackets (`hasProseOutsideBrackets()`, which `bugSectionFilled()` also requires). That prose is
  `writtenContent()`'s — "TBD", "Pending." or "…" is not written; `sectionFilled()` (the Constitution Check gate) agrees.
- **`detectPhase()`**: `complete` / `executing` once tasks are ticked, `tasks-ready` once a real task exists, else the
  earliest still-template chain artifact (a fresh scaffold: `requirements`). Doctor's `placeholders` fails for the current
  and earlier phases, warns for later ones (`ears_validate`: code `placeholder`; the requirements.md hook never says "all
  clean" while one remains). `traceability` splits alike: gaps that read a LATER phase's template (`TRACE_TASK_KINDS` /
  `TRACE_PLAN_KINDS`) warn "not traced yet"; only `TRACE_VERDICT_KINDS` fail (testsNotMappedToTasks listed, never failing).
- **What an approval waits on: `nextGate`, never `readyToAdvance`** (1.42). `readyToAdvance` is no fail anywhere — every check,
  a later phase's included (a +sec feature's design sections fail at classification). `nextGate` {phase, ready, failing,
  missingRoles} is `approvalChecks` of the FIRST pending gate — the approval's own checks, a forecast: the approve call adds
  `phase-order` (an earlier phase changed since its approval, `changedApprovedPhases`, kept apart from `pending`) and the role
  sign-offs. `unreadable` (stable) when its file is there but can't be read (approvalChecks' own flag: a folder of that name, no
  permission, a lock — pendingGateList lists a phase whose entry exists). The CLI headline prints it (`cliOutput.doctorNextGate`:
  checks pass · fails (its ids) · its file can't be read, as approve says · nothing to approve yet); spec_doctor's description
  says "what the next gate's checks refuse", never what the approval would refuse.
  A sentence that sends an agent to doctor before an approval or a phase advance is to say "fix what its next gate refuses"
  — one that asks for several approvals at once (`spec_approve {through}`: /spec-tour, /spec-bugfix step 4, bugfix.md's
  gate, /approve's `--through`), "fix what each gate up to <the last one asked> refuses": `nextGate` is only the first pending gate, and the
  fast-forward stops at the first refusal after the user's yes —, and none may promise an approval on it. The guard
  (mcp/tests/17-docs-shipped-texts.js) holds only FOUR shapes to the next gate (`nextGate` or "next gate" in the same
  sentence), read in every shipped .md / .mdc (the rule files of other tools included), each cut into sentences — a
  paragraph, a list item or a table cell, split at ". " / "; "; a fenced line is read like any other: "run / use / call …
  doctor … before advancing / a phase advances / approving / an, each, the next, its approval"; "each / every phase
  boundary … run / use / call … doctor"; doctor followed directly by "first" or "before <one of those moments>" (only an
  inline `{…}` argument and a comma between); "doctor … then the user's approval" / "then ask (the user) for (its / their)
  approval". Another wording is not read: a pipeline ("→ `spec_doctor` →"), "`spec_doctor`, and — on the user's yes —
  approve", "doctor, then re-approve", words between doctor and "first", another language, a .js string (the MCP server's
  `initialize` instructions carry the clause by hand, pinned in mcp/tests/02-mcp-server.js — 1.43 B4). The seven such
  sentences review 2 found (/clarify, /spec-change, /spec-tour, /spec-bugfix step 4, bugfix.md's gate, AGENTS.md's
  pipeline, SKILL.md's phase line), plus change-management.md's loop (a code block's line, unread for its wording) and
  approve.md's `--through` clause (1.43 B7c — its "doctor first" sentence is read by the shapes for the next gate; the
  clause naming each gate up to the phase is not), carry the clause by hand, pinned one by one in the same file — a new
  sentence of another wording is not caught.
  `changedApprovedPhases` stays out of `nextGate`: next_action's
  re-review step and the fast-forward read it, and approvePhase adds `phase-order` itself.
- **`next_action` — the step order, phase by phase** (doctor shows the same gate as `nextGate`). One ordered registry, as the
  checks are (1.30): `NEXT_STEPS` (engine/doctor.js) — `{id, when(x), run(x)}`, the first whose `when` holds answers, `run`
  setting `x.step`, `x.recommendation` and the result's extras; after the last task `FINISH_STEPS` the same way (`when(x, f)`).
  `nextAction` builds `x` (the doctor's context, the pending gate, `open` / `refused`, the walk…) and the result from it. A new
  step = one entry at its place:
  1. an invalid `.state.json` (readState's `invalid`) is the ONE step, `fix` + `stateInvalid` (read as empty it would say
     "approve", which every mutator refuses: a loop); doctor fails `state`, spec_finish blocks on `state` first and reports
     nothing from the unknown approvals, statusNext answers `{step: fix, file: .state.json}`;
  2. an unreadable `roadmap.json`: `fix` + `roadmapInvalid` (statusNext `file: roadmap.json`);
  3. `re-review` an artifact changed since ITS approval and re-approvable now (a later phase's waits for the first pending
     gate); `impact` when a snapshot exists; `refusedGate` {phase, failing} when its gate would refuse. A DELETED approved
     artifact → `missingApproved`, restore it or revoke the approval (`next.approvedMissing`) — never "re-approve";
  4. the FIRST phase of `gateWalk()` not approved in force (`approvalsInForce()`; the flow's order, `execution` apart;
     `tests` once `testsGateDue()`; classification when its file exists): `fill` (a `gateArtifacts()` file missing / a
     template) → `fix` (`approvalChecks()` fail, `refusedGate` — never an approval that would be refused) → `approve`;
  5. `fix` — all approved, but doctor fails for the current or an earlier phase (`checkPhaseIndex`): a forced approval;
  6. `implement` (never a task +port's fence holds — `portSchedule`; none startable while the `[PORT]` task holding them is ticked
     but unverified → `verify` naming its run, `port.naHeld` through port.js `heldNote` — the renumbering when another task
     shares the anchor's number, 1.44) → `verify` (all ticked, one unverified — `verificationStatus()`) →
     `verify` (+port: the differential check not passed again since a task after it — FINISH_STEPS `recheck`, `port.naRecheck`:
     before the review panel's sentence and the project checks' hint, which stay on the finish step, so the checks run once) →
     `finish` (`tasks` when there are none; 1.41: a check over its `_Budget:_` ends its recommendation — the LAST hint,
     never on `verify` / `drift` / `finished` — and adds `friction {over}`: tasks-and-evidence.md → The friction budget).
- **After a finish** (`state.finished`): `finished` — asking for the `execution` sign-off (with roles: `missingRoles`,
  `--role <next>`; project checks without a passing run → `verify`, `suite`, `finish --run`) — or `drift`
  (`baselineDrift()`: {finishedAt, files, changed, missing, nowPresent, drifted}; a re-finish's `recordFinishBaseline()`
  returns `replaced`). The baseline is STALE (`staleFinish()`) once a change request or another phase's re-approval is newer
  than `finished.at`, or an active task's `_Implements:_` file isn't in it — **never a same-content re-approval**:
  `changesSince()` skips an approval whose `fingerprint` (+ `designFingerprint`) equals its phase's record in force then
  (`approvalInForceAt()`; `tests`, fingerprint-less, always counts) and a revocation of a phase back as it was. Stale → the
  step stays `finish` with `staleBaseline` {finishedAt, since, newFiles}, an older execution sign-off is asked again
  (`executionSignOffStale()`); with drift too → `drift` + `staleBaseline` (`nx.driftedStale`).
- **The review panel (1.36).** Every doctor result (the lean one too) carries `reviewPanel` {models} while `meta.reviewModels`
  names 2–3 models (doctor.js `reviewPanel`; none for an xs feature or a spike — tasks-and-evidence.md → Subagent-driven
  execution); next_action copies the lean doctor's, never computes it again, and its early returns (an invalid state or
  roadmap) carry none. At a `finish` step — the first one or a re-finish (`staleBaseline`) — the recommendation STARTS with
  `next.reviewBranch`: the branch review on every model before the step's own text, i.e. before the optional simplify pass
  and the project checks' line (a fix round from that review would make their runs stale). A hint on the step, never a
  step: verify / drift / finished set their own step and carry none, so nothing can loop; the controller's ledger line says
  whether the review ran — a `Final review: ×N` line since the last task (the engine reads no ledger); a task done inline
  writes no ledger line, so the hint says to run the review again after one.
- **finish blockers** (stable ids, in order — the `execution` approval refuses on exactly these): `state`, `roadmap` (never
  inside `doctor`), `doctor`, `root-cause`, `placeholders` (anywhere in the chain), `changed-since-approval` (by content),
  `tasks` (none), `open-tasks`, `verification`, `port-recheck` (1.36 — +port: the differential check not passed again since a task
  listed after it was ticked or re-run), `suite-evidence` (`meta.checks`), `deferral-markers` (1.45 — dev-guardian 3.21's
  deferral markers below the gate, right after suite-evidence; run ON a base that already holds HEAD, those in the feature's own
  `_Implements:_` files only, the rest a warning: tasks-and-evidence.md → Project checks), `approval-gates` (a
  phase missing a role's sign-off is pending); a spike: `spike`, `decision`, `open-tasks`. `warnings` never block (EC/NFR/SC,
  planned-not-in-code, legacy approvals missing a role, `outside-code-artifacts`, a file-date-only change, an expired
  waiver; 1.41: dev-guardian's own findings below the gate — W, one line, the last of dev-guardian's warnings
  (tasks-and-evidence.md → Project checks, dev-guardian's gate) —, then (1.45) the base the checks ran on — ONE warning for
  `behind` / `moved`, `baseCheck` — computed AFTER the gateOnly return (the execution gate reads no ref file; its blockers are
  unchanged), then a regressed or loosened METRIC reading and the
  Silent Regressions names no passing check printed as a readable line (tasks-and-evidence.md → Metrics that regress
  silently), and the open lessons — ONE warning, always the LAST, the field `lessons` only when the feature has one
  (lifecycle.md → Decisions and
  spikes). The finish batch of commands/spec-finish.md asks ONE question for the warnings that need the user, in that order —
  dev-guardian, test integrity, base, metrics, lessons —, then runs finish again; 12-lifecycle-lessons holds the engine's order
  and the prose's to each other). spec_metrics' `finished` = the earlier of the first execution approval and `state.finished.at`.
- **Bugfix execution gate (`bugfixGate()`).** While bug.md → Root Cause is unfilled, no task after the one that writes it
  (`rootCauseTaskIndex()`: names bug.md + a Root Cause synonym, no `_Makes green:_` / `_Verify:_`) can be ticked or given
  evidence — without one (the short form), none after task 1 (`bugGateFirst`); `done --run` refuses before running. A
  `_Makes green:_` task (the fix) is refused wherever it sits (`bugGate` / `bugGateTicked` name the root-cause task;
  `bugGateFix` when the fix is task 1). The root-cause task itself ticks with `rootCausePending: true` + a note; later
  refusals are then `bugGateTicked` ("the section is still empty").
- **+port's execution gate (1.36, engine/port.js `portTask`).** Port first, improve later — beside the bugfix gate, at the same two
  places (completeTask before anything is recorded, the brief so `done --run` runs nothing): the plan's two anchors, B (the
  first task under the track's lead template heading — the one naming Behaviour Baseline —, else the first task citing a `[PORT]`
  criterion, `trackAcIds`) and D (the last task under its other heading that cites a `[PORT]` criterion — a task written after the
  check in its section is never D —, else the first task under that heading, else the last citing task; a D listed before B
  counts as none, and `port-verify` names the order: `port.verifyOrder`). Every task listed after B (D included) waits for B,
  every task listed after D waits for D, nothing before B is held; B == D: everything after waits for it. An anchor opens the
  fence only ticked AND verified with a runnable `_Verify:_` (`evidenceView.open`: `taskMarkers` drops a `[slot]`; with one,
  `taskVerification`'s no-reason is a passing run of it — a note-only tick, and ANY tick of an anchor without a runnable
  `_Verify:_`, opens nothing: `gates.portHeldUnverified`; an anchor whose number another task shares — the whole tasks.md,
  `sharedTaskNumbers` —: `gates.portHeldShared`, the renumbering, 1.44). The refusal: `{gated: "port-order", heldBy: [n…],
  error}` — never `waitsOn` (a successful tick's `_Depends:_` key). `undo` is never gated; +port off: no gate. The brief adds `portRole` (`port`
  between B and D, `after` + `differential` past D) and its definition-of-done rule (`brief.portRules`). spec_next_task, next_action,
  the status line, complete_task's `next`, spec_status's next and the brief's default task never name a held task (`portSchedule`:
  taskSchedule with the held numbers passed over; next_task adds `gated` / `heldBy` when the first open task is held; its
  `batch` takes `portHeldNumbers` — the next task the open anchor itself included, 1.36.0 review 3 — the
  roadmap's row and `next --waves` still list them); nothing else startable while the anchor holding them is ticked but not
  verified → next_action's step `verify` naming its run (`port.naHeld` through ONE writer, `heldNote` — its plan change first
  when it has no runnable `_Verify:_`, the renumbering first when its number is shared, 1.44), the status line's `verify` of
  that anchor, the `note` of next_task, of complete_task and of the default brief.
  Read from the plan and
  .state.json alone: no state of its own. doctor's `port-recheck` / `port-fence` (warns) and finish's `port-recheck` blocker read
  the same anchors and the evidence `at` / `history` and `ticks` (`portRunState`): D's latest verifying run older than the latest
  tick or run of a done task after it (re-run D — a forced execution approval passes the execution gate over it, finish still
  naming it; next_action's step before the finish:
  FINISH_STEPS `recheck`); a done task after an anchor first ticked before that anchor first passed, while it never has, or with
  no record of when (a task moved, +port off and on, a checkbox by hand). The finish step adds `port.naFinishCheck` (D's re-run
  after any fix from there on — `portCheckNumber`, a plan with both anchors, D with a runnable `_Verify:_`: a verify-less D gets
  no line — 1.36.0 review 3). Known limits: the evidence history keeps 5 runs —
  once an anchor's is full its first pass is unknown (`anchorPass` → -Infinity: no task is flagged for its time, one with no
  record of when still is — re-running an anchor never flags honest work); the fence orders ticks, not edits; `port-recheck`
  counts only the tasks listed AFTER D — a fix to the port's own tasks after D's re-run (the review panel's branch review, the
  final review, the simplify pass) is never asked for: naRecheck and the finish step say to re-run D on the final code
  before /spec-finish, port-patterns.md says why.

## Approval fingerprints and pending gates
- **Content fingerprints.** An approval records its artifact's `textFingerprint` (tasks.md with checkboxes normalized):
  next_action compares each artifact with ITS OWN approval — a tick is progress, not an edit. CRLF and a leading BOM are
  encoding (`fingerprintText`: a "UTF-8 with BOM" re-save is no change); compare via `fingerprintMatches`, never `!==` (it
  accepts a fingerprint recorded over a BOM-prefixed file).
- **A whitespace-only edit is no change.** Next to `fingerprint` (its rule unchanged — recorded approvals stay valid) every
  approval, history record and role sign-off records `wsFingerprint` = sha1(`wsText`) (`designWsFingerprint`: a bugfix's
  design.md); `wsText()` drops each line's trailing whitespace and the final blank lines — linear, no regex over a run of
  spaces. The merge driver's rules carry the field.
- **ONE test: `approvedContentSame(dir, phase, appr, raw, design?)`** (gates.js): the fingerprint, else `wsFingerprint`,
  else `wsOnlyEdit()` (equal under `wsText()` to the approval's OWN `.history` snapshot — same `at` — while that still holds
  the approved content); neither recorded → the fingerprint decides. Every reader of a change since approval asks it:
  `changedSinceApproval`, spec_impact (its design.md too), the edit guard's `guardCheck`, the traceability matrix. Records
  compare by `sameApprovedContent` (finish.js — `planStampHolds`, `changesSince`, metrics' rework); role sign-offs by
  `sameContent()` (`phaseContent()` gives both fingerprints). **Never compare a fingerprint by hand.**
- **A deleted approved artifact is a change** (doctor, finish, roadmap, next_action's `missingApproved`), bug.md included —
  not a bugfix's design.md (only track sections — spec_impact's rule). Restore it, or `approve <f> <phase> --revoke`.
- **Pending gates** (`specDoctor` → `pendingGates`; next_action / finish / gatesOk read it) walk the flow's order: a phase is
  due once `phaseFile(ph, kind)` exists (a bugfix's `design` → `bug.md`); Phase 4 `tests` via `testsGateDue()` — +tdd's
  test-plan.md or +ai's eval-plan.md exists or was APPROVED (a deleted approved plan keeps it due; `approve tests` then
  answers nothing-to-approve, the tasks are refused on phase-order); never a bugfix. `phaseActive('tests')` = tdd||ai.
- **A `tests` approval covers the plan it was given:** `testsPlan` {tests: the T-IDs planned then, plans: {test-plan /
  eval-plan: that plan's approval fingerprint or null}} (`testsPlanStamp()`; the merge driver carries it).
  `testsSignOffStale()` → {at, missing, plans} once a T-ID planned NOW is missing (`tKey`: T-1 = T-01) or an active plan's
  approval holds other content (`planStampHolds`). A stale `tests` approval is no approval: **`approvalsInForce()`** (minus
  it) is what `pendingGateList`, next_action, `fastForwardPlan`, `approveThrough`, `statusNext`, doctor's role view and
  `recordRoleSignOff` read; doctor shows `gates.testsStale` (only while `tests` IS pending), finish blocks, the tasks can't
  be re-approved past it. No stamp → **never** flagged (the demo's api-keys keeps its legacy one).
- **Phase 4's wording:** `/spec <feature> tests` + what the gate checks; on an executing / complete feature
  `next.signOffTests` — a sign-off for the tests that exist, never "failing tests first".

## Change history
- **Approval history.** `approvals[phase]` is the latest; every approval is also appended to `approvalHistory` `{phase, at,
  by, fingerprint, forced?, failing?, snapshot, file?, designSnapshot?, designFingerprint?, testsPlan?, wsFingerprint?,
  designWsFingerprint?, …}` and its artifact saved to `.specs/<f>/.history/<phase>@<n>.md` (checkboxes normalized; never
  overwritten). An IDENTICAL re-approval shares the previous record's snapshot (`reuseSnapshot()`); `<n>` counts distinct
  paths. `.history/` is committed with the spec (**not** self-ignored). Pre-history approvals are seeded as `legacy`
  records on the next approval or revocation. `readState()` refuses a non-list `approvalHistory` / `changes`.
- A bugfix's design approval signs off **bug.md** (`file`), + `designFingerprint` and `<phase>@<n>.design.md` when a
  design.md exists; `spec_impact --phase design` diffs both.
- **`spec_impact`** diffs against the latest snapshot: requirements by stable ID (incl. SC/EC/NFR), design / eval-plan by
  `##` section, test-plan by T-ID row (`plannedTestEntries()`, cell by cell, reaching the tasks that make it green), tasks
  by number (`IMPACT_PHASES` — next_action's hint names the right `--phase`). `reopen` (all but tasks) unticks the affected
  DONE tasks, marks their evidence `stale`, appends the change request to `changes` (idempotent per snapshot); it never
  edits requirements.md / design.md. No snapshot → `fingerprint-only`; no fingerprint → `none`, `changed: null`. A REMOVED
  requirement is never redone: reopen skips the tasks only it reaches (and a design section's IDs requirements.md no longer
  defines); `retire` `[{id, tasks, tests}]` lists what still cites it (a removed T-ID: its `_Makes green:_` tasks,
  `impact.retireTests`). trace_check's `removedAcs` (from
  `changes[].removed`) makes `traceGapLines()` name the change request instead of "(typos?)" — still a gap.
- **A file date is never a finish blocker** (`changedSinceApproval(…, {detail: true})` → `{changed, byDate, untracked}`; a
  clone resets every mtime): a fingerprint-less approval shows a newer file in next_action / doctor / roadmap (`byDate`),
  finish only warns; a legacy bugfix design approval (no fingerprint, no `file`) is `untracked` — a finish warning; a
  design.md that exists now was created after it — a change.
- **spec_metrics** reads `.state.json`, `.history/` and the artifacts (`createdAt` from createFeature, else approximated);
  `write` creates `retro.md` (writeIfAbsent). `rework` skips a same-content re-approval (still in `approvalsTotal`); a fingerprint-less
  phase (tests) always counts. 1.36: `fastCheck` {check, runs, clean, cleanRate, ticks, ticksClean} per feature — from the
  snapshot a code task's tick stored on its run (`fast`), null without one; only the tasks ticked now, never an `unknown`
  snapshot (no harness log — 1.36 review 1) — and the project's `fastTicks` / `fastTicksClean`
  (ticks, never run sums: every feature's tick window reads the same project log). The fast check's own doctor warn,
  `fast-check` (a stored name no fast check reads), is a project-level registry entry like `observed-unguarded`
  (tasks-and-evidence.md → The fast check).
- **Test-plan scaffold:** `scaffoldTestPlan()` writes the template rows only while requirements.md holds exactly the
  template's AC IDs (`i18n.templateAcIds()`); else one generic row per real AC — none at all: one row whose Covers cell is
  a slot (`acSlot`). spec_import warns (`wNoCriteriaAtAll`), re-plans after writing the requirements, and fits a kept
  tasks.md with `fitTemplateTasks()`. A +saas / +ai track block (import, `trackTaskBlock()`, spec_add_track) keeps an ID
  only when `trackAcIds()` finds it defined AS that track's criterion — never by number.
- **`spec_append_tasks`** (converge) appends only: numbers after every number in use (tasks.md + leftover evidence / tick
  numbers — `nextTaskNumber()`), all-or-nothing validation (phantom ACs, non-relative paths, bad story, multi-line markers,
  inactive-track / Global Constraints headings), a read-back check that existing tasks are unchanged, CRLF / BOM / final
  newline kept; an approved list → `needsReapproval`. Per task: `requirements` / `implements` / `verify` / `story` /
  `parallel`, `makesGreen` (`T-1`, `t-01`, `T01`; planned in test-plan.md per `planIdText()`, else `phantomTests` /
  `noTestPlan`; stored as the plan spells it), `expectFail`, `size` (XS…XL, upper-cased — `badSize`); each marker must read
  back (`unstorable`). CLI `--makes-green` (repeatable, comma lists), `--expect-fail`, `--size`.

## Team governance — approvals by role and fast-forward
- **`meta.approvalRoles`** (roadmap.json) `{<phase>: [roles]}` — lower-cased, `^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,39}$`; `{}` /
  `--roles none` clears it; CLI `requirements=product,design=tech+security`. Unset: a given `role` is only recorded.
- **Sign-offs:** a listed phase needs `role` (`roleRequired` / `roleNotListed`). Each runs the gate (force → forced), joins
  `approvalHistory` with its `role` and waits in `signoffs[<phase>][<role>]` (`partial: true`, no snapshot); the last one
  writes `approvals[<phase>]` (`roles` {<role>: {by, at, fingerprint…}}) and the snapshot — only then is the phase approved
  for any reader. readState refuses a non-object `signoffs`.
- **Only a CURRENT sign-off counts** (`signOffOutdated()` in `roleSignOffs()` — the waiting sign-offs AND the in-force
  approval's role records; callers pass the FULL state): not one of older content (`phaseContent()`, whitespace aside), nor
  — tests, execution — one older than a change of the feature (`changesSince(state, at, phase)`: a change request, an
  untick, a revocation, another phase re-approved with other content).
- **The same signer** (`by`) for two required roles → recorded with `sameSigner {by, roles}` + `governance.sameSigner`.
- **Signed but not approved** (sign-offs the merge driver united — it never approves —, or a role dropped after the others
  signed): `signoffsComplete` (`pendingRoles[p]`, `nextGate`, next_action); one role signs again to complete it
  (conventions.md → Merging the spec state).
- spec_impact returns `missingRoles` (`--role <first>` on its re-approve line); a fast-forward stopped by a role error says
  what it approved (`ffWhyRole`).
- **Legacy rule:** a phase approved before its roles were required stays approved (never retroactively pending); doctor /
  finish ask each role to re-sign.
- **Fast-forward** (`through`; `approve --through`; `/approve <feature> --through <phase>`): the active phases in the flow's
  order from the first unapproved one to `through` (never `execution`), each through its gate, flagged `batch: true`
  (`metrics.batchApprovals`). Stops at the first refused gate (`ok: false`, `refused`, `stoppedAt`, `failing`, `checks`;
  earlier ones in `approved`) or a phase waiting for another role (`ok: true`, `complete: false`). `phase` is optional only
  with `through`; next_action suggests it once every planning artifact through tasks is filled and passes. **ROADMAP.md is
  refreshed ONCE**: each approvePhase gets the internal `noRefresh` (never a tool argument / CLI flag), and approveThrough
  refreshes when a phase wrote — a run stopped at a later gate too.

## Undo, revoke, waivers, MCP-only gates
- **Undo a tick** — `completeTask(…, {undo, reason})` → `untickTask` (`spec_complete_task {undo}` / `dev-spec undone <f> <n>
  [--reason]`), under the feature lock: the TICKED task of that number (several → `duplicateTicked` + `tasks`, nothing
  changed: renumber first). `.state.json` first (evidence `stale: true` + `staleBy: "undo"`; `ticks[n]` dropped unless
  another task of that number stays ticked; `unticks` [{n, at, reason?}]), then tasks.md (CRLF / BOM kept). Evidence with
  `undo`, or `reason` without it, is refused (CLI: `--evidence` / `--exit` / `--cmd` / `--run`); an open task →
  `alreadyOpen`. Never gated. `changesSince()` reads `unticks`: an older finish / execution sign-off is stale.
  `reasonInput()`: one line, ≤ 500 characters.
- **Undo and `_Expect: fail_`:** `redProof()` reads through `staleBy: "undo"` (never a plain `stale`) — once the fix is in,
  the red run can't be made again; the passing re-tick is the fix going green (`passAfterRed`, `red`; the undo answers
  `redKept: true`). An edited `_Verify:_` no longer matches (`ownRecord`); `spec_impact --reopen`'s stale needs a new red
  run; observed mode: `observedProof()` reads the kept red run's stamp.
- **Revoke** — `revokeApproval()` (`spec_approve {revoke, reason}` / `approve --revoke`) removes `approvals[p]` and
  `signoffs[p]`, appends `{phase, at, by, revoked: true, reason?, role?, roles?, approvedAt?, wasForced?, partial?,
  roleOnly?}` (no snapshot). With roles it names a listed role (`revoke.roleRequired` / `governance.roleNotListed`); before
  the approval it withdraws only THAT role's sign-off (`revoke.noSignOff`; `partial` + `roleOnly` — the merge driver
  withdraws only it). Never cascades (`laterApproved` stay; a later approval is refused on `phase-order`). Refused with
  force / expires / through, and on a phase neither approved nor waiting (`notApproved`).
- **Read approvalHistory through `isApprovalRecord()`** — never `partial !== true` alone. The approval guard treats a revoke
  as an approval action. `changesSince()` emits each newer revocation (`{kind: "revoke", phase, at}` — never `partial`,
  never `execution`, never a phase since re-approved with its earlier content): an older finish / execution sign-off is
  stale (drift `stale`, `revoke.driftWhy`; `revokedSinceList()` drops a phase re-approved since). The catalog's `finished`
  needs no pending gate
  (`pendingGateList`): SPECS.md reads ☑ complete.
- **A revocation outlives a restore (1.46 RATCHET).** A FULL revoke (never a role's partial one) at `ask` / `deny` calls
  `recordRevocation(projectDir, slug, phase, at)` (guards.js; at `off` it writes nothing): the repository's record,
  `<git common dir>/.specs/roadmap.json` → `ratchet.projects[<key>].revoked[slug][phase]` = the later of the kept time and
  `at`, under the record's lock (waited for, `DEV_SPEC_LOCK_WAIT_MS`). A record it can't read whole (guards.js `recordWhole` —
  text that doesn't parse, another version's shape, an entry that is no object) is never rewritten: left byte for byte, the write
  fails as `unparsed` (fix round 1, R1-RAT-02 — a rewrite from `{}` dropped the broken text's deny). A write that fails is SAID,
  never silent: the revoke itself stands and its `message` ends with `approvalGuard.revocationNotKept` — why (`recordWhy`:
  notFolder / unreadable / unparsed / `lockBusy` / error) and the remedy, `upgrade --apply` — through W2's reporter, guards.js
  `floorRecordNote` (init's S4 notes and doctor's guard-floor — a reading's raise not recorded — use it too: one rule for the
  record's writes).
  `stateData(dir)` (state.js — THE read of a `.state.json`; a source guard in 16-conventions.js keeps every other raw reader
  out) cuts each approval older than a kept revocation (`revokedLater` — the merge driver's predicate, `>`: an approval at
  the same millisecond is kept) and lists the cut in the non-enumerable `data.revocationCut` [{phase, at, revokedAt}]: every
  gate, the guards and next_action read the phase as revoked, and a writer that persists the state drops the approval for
  good. Doctor's `revoked-restored` (warn) names each cut. `spec_upgrade` apply seeds the record from the full revocations
  `approvalHistory` already holds (the latest per phase; `revocationsKept`; a seed the record can't take is an apply error of
  its feature in `migrations.errors`, with the same note — the version stamp waits for a re-run) — only apply writes it, never
  an audit.
  Re-approving the phase is the way back (its time is later than the kept one). The floor's walk, parse and writers:
  claude-code-integration.md → Human approval guard (The floor).
- **Waivers** — `force` + `reason` / `expires` (`waiverInput()`: `YYYY-MM-DD` from today in UTC — `waiver.badExpires` says
  so — up to `WAIVER_MAX_DAYS` (3650), or `Nd`) → `waiver {reason?, expires?}` on the approval, its record and role
  sign-offs; either without force is refused; a passing gate → `waiverIgnored`. Read via `waiverView` /
  `forcedApprovalList`: doctor's `waiver-expired` (both doctors), ROADMAP.md (EXPIRED), `spec_finish` `waivers` + a warning +
  the merge summary's "Waived gates". With roles the approval carries the STRICTEST counted waiver (`strictestWaiver()`: the
  earliest expiry, else the first — the completing sign-off's own included; each role's record keeps its own). Metrics count `revokedApprovals` and `untickedTasks`.
  **What finish waives (1.48):** two blockers, each a result the user saw — `deferral-markers`, and `suite-evidence` when it is
  failed runs — under a forced execution approval WITH a reason, while EVERY fact the blocker has now is one that approval
  recorded. The facts (guardian.js): a failed run is `"<check> @ <its at>"` (`failedRunFacts`), so any later run is a new one;
  the markers are their run's `deferralStamp` (`deferralFacts`: sha1 over each marker's file, line and its file's content,
  CRLF folded, in no order; a marker that can't be hashed → the run). They go `block(id, detail, facts)` → `approvalChecks`
  `{checks, facts}` → `approvals.execution.waives` = `{<blocker id>: [fact, …]}` (on the dry run and each role's sign-off too);
  finish compares after its gateOnly return → `waived [{id, detail, reason, expires?}]`, the ids in the ready `message`, and
  `blockers` without them — `readyToFinish`, the baseline and the registry follow `blockers`. Never waived: any other id (the
  spec, an approval, missing evidence — each has its own act), or anything under an approval that expired, is stale
  (`executionSignOffStale`) or holds no `waives` (given by 1.47 or earlier, or with no reason). A failed run is a fact only
  where a PASS of that same run would count now (`suiteStatus(…, judgeFailed)` → the item's `current`): `failed` outranks
  `code-changed`, so without it the approval would cover code nobody ran anything on. Every check with no pass must be one, and
  dev-guardian's must have named its findings with no gap (its exit 1 is also a crash, and outranks an incomplete scan).
  **The execution GATE (gateOnly) reads no waiver** — a plain re-approval would pass it clean and take the forced one's place.
  With roles `waives` stays only when every counted sign-off's is the same (`recordRoleSignOff`). Forcing over
  `deferral-markers` with no reason is refused (`reason-required`; an expiry is no reason) — and for the waiver alone
  (`reason-required`, `waives`) a reason with no letter or digit outside its `<…>` slots is none (the printed placeholder pasted
  as it is): `reasonInput()` is every approval's and takes it. **While `suite-evidence` is waived**, what a passing run would
  say is said of the failed one too (`failedToo`, finish.js's): the base's standing, the deferral check that had no base, the
  feature's own unread files — never "the gate passed with…" —, and the merge summary's `execution` line names what was kept
  (`deferralNames`, `suiteLabel`). A METRIC the waived run printed is neither compared nor recorded (a reading is a pass's).
- **Lifts of protected tests (1.36, guard tests)** sit beside waivers: a waiver records why a GATE was forced, a lift why ONE
  protected test may change — `spec_feature {action: "unprotect", file, reason}` / `feature unprotect` (`reason` required:
  `reasonInput()`; no expiry — it lasts until `feature protect <f> <file>` of any feature, whatever its own feature's tasks or
  finish), `{file, at, by, reason, confirmed?}` in `.state.json → protectedTests.lifts`, a guard-down of the approval guard,
  listed by `spec_finish` (`protectedTests.lifted`, the merge summary's "Protected tests" block). Beside it (1.36.0 review 3)
  the **accept** — `spec_feature {action: "protect", file, accept: true, reason}` / `feature protect <f> <file> --accept
  --reason …`: the user's decision that a test's CURRENT content is the right one (a guard-down too) — the hash re-baselined,
  the lift ended, an accept record `{file, at, by, reason, accepted: true, confirmed?}` kept beside the lifts
  (`protectedTests.accepted`, the merge summary). **The snapshot hook:** `approvePhase` records the feature's protected tests at its
  FIRST complete tasks approval at level tests — inside `if (!so || so.complete)`, before the one `writeFileAtomic` (a dry run
  returns earlier, a role's waiting sign-off takes none), from the walk the facade made before the lock (`opts.protectWalk` —
  `approveThrough` passes it to each phase), merged add-only into a list a `feature protect` began and marked via "approval"; a
  re-approval or a revoke + approve keeps the first (tasks-and-evidence.md → Protected tests).
- **MCP-only surfaces** — `spec_stop_check {message, agent?}` = `stopCheck()` (= `dev-spec stop-check --json`);
  `spec_log {name, gitLog, max?}` = `taskCommits()` over git log TEXT the client supplies — the server never runs a
  command (`dev-spec log` runs git itself; `log <f> - --max N` passes the window too). An empty `gitLog` / `message` is a value (`EMPTY_OK` — mcp.md → Argument validation).

## Approvals the user confirmed over MCP, and the dry run
- **`confirmed`** `{via: "elicitation", at, note?}` — set only by mcp/server.js once its user accepted an
  `elicitation/create` question (mcp.md → Human approvals over MCP elicitation), via `opts.confirmation`
  (`confirmationOf()`: other shapes ignored; the note one line, ≤ 500 characters); recorded on the approval, its history
  record, a waiting sign-off, a revocation, each phase of a fast-forward. No reader branches on it: the audit trail of WHO
  approved.
- **The dry run (`opts.dryRun`)** — approvePhase runs everything up to the write → `{ok: true, dryRun: true, feature, phase,
  failing, checks, fingerprint, designFingerprint?, role?, waiver?, waives?}` (revoke: `{dryRun, revoke: true, approvedAt,
  withdrawn}`; through: `{dryRun, chain, fingerprints: {<phase>: {fingerprint, designFingerprint?}}}` from `phaseContent()`
  — the phases it would walk); a refusal comes back unchanged. Server-only — its preview before asking (a refusing gate asks
  nobody); never a tool argument or CLI flag.
- **The preview (`opts.preview`)** — the server hands back what the dry run judged (`{fingerprint, designFingerprint?,
  failing, waives?}` / `{chain, fingerprints}`). The artifact is read ONCE: the fingerprint and the snapshot an approval
  records are that version. `previewMismatch()`: other content, or — forced — a newly failing check or other facts to waive
  (1.48) → `{ok: false, changedSincePreview: true, code: "changed-since-preview", newFailing?}` + `gates.changedSincePreview`,
  nothing written; a fast-forward checks the chain and every phase BEFORE approving any (then each phase again, stopReason
  `changed-since-preview`). A revocation's preview is `{approvedAt, withdrawn}` (server.js `elicitApproval`): changed since →
  `changedSincePreview` + `revoke.changedSincePreview`. `spec_feature` remove has its own (`removePreview`,
  `featureFolderFingerprint()` — mcp.md → Human approvals over MCP elicitation).
- **What the approval guard gates:** claude-code-integration.md → Human approval guard (the approvals, a removal, the init
  guard-downs, turning +tdd / +ai off, `dev-spec merge-state` and git's in-place writes under `.specs/`, any write of
  `.execution/observed.jsonl`). The MCP elicitation path (`approvalPolicy`, `APPROVAL_TOOLS`: spec_approve / spec_feature /
  spec_init / spec_add_track) asks about a `spec_add_track {remove}` of +tdd / +ai too (refused at `deny` when the client
  can't ask); the shell and git forms are the Claude Code hook's alone.

## Flows
- **Flows:** `.state.json → flow: "design-first"` (`spec_create {flow}` / `create --flow`; `spec_feature {action: "flow"}` /
  `feature flow <name> <flow>` — approved phases stay approved) orders the chain classification → design → requirements →
  test-plan / eval-plan → tests → tasks (`DESIGN_FIRST_PHASES`, `phaseOrder()`; `flowIndex()` swaps the requirements /
  design slots). Every reader of the order goes through it: `gateWalk` / `pendingGateList`, `detectPhase`,
  `chainArtifacts`, next_action's failing-check filter, the roadmap percent, spec_upgrade's status. A design-first design
  gate never reads the requirements; doctor defers AC traceability and their own checks while requirements.md is a later
  phase's template. Any kind
  but a plain feature ignores the flow (`flowOfState()`; spec_create says so, spec_feature refuses it).

## Right-sized rigor — sizes, the change kind, the stricter filled rule
A feature's **size** (xs · s · m · l) decides its scaffold and approvals. **No size = the unsized scaffolds byte for byte**
(mcp/tests/06-gates-sizes.js pins every no-size builder output's sha1; changed on purpose once — the bugfix tasks.md), no
size key, never assigned by `spec_upgrade`; the unsized gates too, **except the stricter filled rule** (Track sections,
below), which applies at every size. At EVERY size: EARS, trace, the evidence gate, the bugfix iron law, phase order, the
finish / execution gate, every track criterion scaffolded. What 1.41 added reads no size and is never a gate, but the m / l
design's Silent Regressions (below): the friction budget is project-level — spec_metrics' `friction` and next_action's
finish-step hint, only when a check is over its `_Budget:_` (tasks-and-evidence.md → The friction budget); a METRIC reading
and an open lesson are finish warnings only when a check printed one or a lesson was recorded — a feature with neither sees
nothing new at any size.
- **Input.** `spec_create {size}` / `create --size` (`sizeInput()`, case-folded; new features only — `sizes.sizeKept`);
  `.state.json → size` only when given (no merge-driver rule); `featureSize(dir)`. `spec_classify` suggests one, never
  applies it: `suggestedSize`, stable `sizeReason` (trivial-change · small-change · several-tracks · public-api ·
  cross-system · single-unit · default — `suggestSize()`, a deterministic EN / PT / ES reading of the request, never the
  track count alone; `sizeNote`). `small-change` (xs, no marker track — `SIZE_SMALL`): one small behaviour change (a
  clearer error message, a default / timeout / limit changed, one empty input handled).
- **xs = the change kind** (`kind: "change"`): ONE file, `change.md` (`i18n.change`: summary · 1–3 EARS criteria · approach
  · 1–3 tasks with `_Verify:_`; project template `change` — `TEMPLATE_ARTIFACTS`), core only. Refused before any write: a
  change with s / m / l, a sized spike, a change with a track (`sizes.changeSize` / `spikeNoSize` / `changeTracks`); an
  existing change named with tracks keeps its set (`tracksIgnored`); `spec_add_track` refuses a change.
- **The alias** (`changeAlias()`, files.js): a change's absent `requirements.md` / `tasks.md` ARE its change.md for
  `readIfExists`, `existsCached`, `readContained`, `writeFileAtomic` — every reader takes it unchanged. Raw
  `fs.existsSync` doesn't alias: use `phaseFile("tasks", "change")`.
- **A change's gates:** `gateWalk` = ["tasks"]; `approvePhase` takes only `tasks` (the plan) and `execution`; the plan gate
  (`GATES.tasks`' change list) adds **`change-scope`** (`changeScope()`: 1–3 criteria, 1–3 tasks, core only — never
  ratcheted silently: "create it as a feature of size s"), which doctor runs instead of design / SC / priorities. next_action:
  fill change.md → approve the plan (`sizes.approvePlan`, `spec_approve {through: "tasks"}`) → implement → finish.
  `phaseContent()` gives the plan ONE fingerprint (never its alias tasks.md as a second); `snapshotPhases` skips the
  bugfix-only design.md branch.
- **The two views:** `changeViews(text)` (tasks.js, over `scanTaskBlocks(text, ownLines)`) → `{criteria, tasks}`, line for
  line (the rest blanked); `criteriaText(dir)` / `tasksIdText(dir)`. Every reader of a change's criteria uses them (trace_check,
  `earsFeature`, doctor, `changeScope`, the plan gate, the matrix, the brief, spec_append_tasks, decisions, spec_impact,
  exports, the pre-commit validator via `spec.changeViews`): a task's text never defines an AC. Markers and placeholders
  read the whole file. spec_impact's default phase is `tasks` (another → `impact.changePhase`): criteria by ID, tasks by
  number, `--reopen` works.
- **Every surface names change.md** (the kind's file): exports / matrix (`stakeholderExport.kind.change`, `planPhase`,
  `rtm.planApprovedLine`), messages (`err.taskNotFound(n, file)`, `todoTasks(slug, n, file)`, `hook.earsIssues(…, file)`,
  `doctor.clarificationsOpenPlan`), `spec_decide --affects` (`decisionTargets`), `clarify()` (`clarifyChange()`: never
  stories, SC, P1, edge cases, NFRs or a track's questions), the hooks, the resources allowlist, the roadmap links.
- **s**: S variants of requirements / tasks / testPlan (one story: AC-1 WHEN + AC-2 IF…THEN — `SIZE_CORE_ACS` /
  `coreTemplateAcs()` —, + every track criterion; one core task), no classification.md, the three weigh sections merged
  into **Decisions, reuse & risks** (`WEIGH_MERGED_SYN`), each track's **core-tier** sections only (`sizeDesignText()`,
  `TRACK_SECTIONS` `tier`), per track only the template tasks that implement a criterion (`sizeTasksText()`). An XS bugfix:
  the plan in one call, the common short-form tasks.md.
- **+port's `port-verify`** (1.36) follows the same rule (`designReuseGated`): a FAIL at size m / l, where the tasks approval refuses
  it (`portPlanProbe`: the fence complete, then — 1.36.0 review 2 — no task listed before the baseline, `port.baselineLate`), unless
  the tasks are approved already (a warn + `port.approvedAlready`); a warn at s / no size. Its other warns (a `_Depends:_` that never
  reaches B, `port.dUncited`: no task under D's heading cites a `[PORT]` criterion) never refuse. A fresh built-in scaffold puts B
  first at every size, and so does spec_add_track +port while no task of tasks.md is ticked (1.36.0 review 3); a project tasks
  template with no level-2 heading over its first task gets B appended after them (templates-imports-exports.md), so its plan is
  refused at m / l until B's section is moved first and those tasks put under a level-2 heading of their own, keeping their
  numbers (the move `port.baselineLate` names — 1.36.0 review 4: renumbered, a ticked task's run went to another task). The
  execution gate (Bugfix and finish → +port's execution gate) holds at every size.
- **m / l**: the full chain — and the design's **Reuse & Integration is an approval check** (1.28, `designReuseGated`):
  doctor fails `design-reuse` and the design gate refuses it until the section names what is reused, extended or new; a
  design approved before 1.28 (no `reuseGate` stamp) keeps the warning (quality.md → Reuse & Integration). 1.41: the m / l design
  also gets `## Silent Regressions` (an empty table, no slot) and doctor WARNS `design-silent-regressions` until it is answered —
  never a refusal, never a gate (quality.md → Silent Regressions); s / xs / unsized / bugfix / spike / change get no such
  section and no such warn. At every size `CORE_SUPERSEDED_BY` (API Contracts / Error Handling under +api, Security
  Considerations under +sec, Testing Strategy under +tdd) drops the core section, Complexity Tracking has no example row,
  Reuse & Integration one, Error Handling points at the IF…THEN criteria, and `TRACK_OVERLAPS` / `TRACK_TASK_OVERLAPS`
  (tracks.js) write a section / task two tracks ask for once (with +obs the +saas telemetry line goes); **+api / +dist
  have no overlap entry** (`[API] Pagination, Idempotency & Concurrency` is about callers, the distributed track's Delivery
  & Idempotency about messages and locks). `spec_add_track` on a sized feature appends the size's blocks
  (`a.sectionCounts`). Removing a covering track restores the sections it covered whose verdict now fails — an optional
  extended one at size s stays out (`restoreCoveredSections()`, `tracks.restoredSections`).
- **The plan in one call** — at xs / s next_action's fill step names every planning artifact through `tasks` still a template
  (`sizes.planFastForward`) and returns `fastForward {through, phases, role: null}`; each gate runs. **It ends before
  Phase 4:** with `tests` due and ahead, `planFastForwardEnd()` makes `through` the last planning phase before it
  (test-plan / eval-plan — that gate needs the written tests / eval sets; `sizes.planFastForwardTests`); `approveStepExtras`
  tries `through: tasks` first, else that end (`governance.ffHintTests`).
- **Track sections — the gate** (markdown.js). `sectionState(design, sections, marker, {size, lang})` → missing · unfilled ·
  **template** (every visible line is a scaffolded track design block's — `sectionOwnLines()`: built-in EN / PT / ES,
  pt-BR's, the packs'; exact lines, bullet folded; fenced code is the user's — content lines count, fence lines don't; a pack
  line with `{{name}}` / `{{slug}}` is a LINEAR wildcard, `wildcardMatch`) · filled; sized also **na** (ONE line
  `n/a — <reason>`, ≥ `NA_REASON_WORDS` (4) words, `RE_NA_LEAD`) · **na-short**. `trackSectionReport()` adds **covered**
  (+ `by`; sized only). `sectionVerdict(row, {size, approved})`: filled / na / covered pass; missing fails (not an extended
  one at size s); **template fails a new approval, warns on a design approved already** (`sizes.templateApproved`);
  unfilled / na-short fail. All five readers go through the report: doctor `<track>-sections`, the design approval,
  `designSaveCheck`, `spec_status` (rows carry `status`), the roadmap.

## Bugfix and finish
- **`kind: "bugfix"`**: `createFeature` scaffolds `bug.md` + bug requirements / test plan / tasks (always +tdd); doctor
  swaps the design checks for `reproduction` (warn) and `root-cause` (**fail** until filled — the iron law, `bugfixGate()`
  at execution). **bug.md IS its design:** an open `[NEEDS CLARIFICATION]` there refuses the design gate
  (`doctor.clarificationsOpenBug`), one in its Reproduction the requirements gate; doctor and spec_clarify read it. The
  design gate checks `root-cause`, `reproduction` (`bugSectionFilled(REPRO_SYN)`) and `placeholders` (`bugPlaceholders()`:
  the report's slots, `> **TODO**`; quoted evidence stays content).
- **The tasks.md — the short form, every size:** `bugTasks(name, lang)` (one builder, no size): **1** the red regression test
  (`_Verify: [command that runs T-01]_` + `_Expect: fail_`, guard test T-02) and **2** the fix (`_Makes green: T-01_`, the
  must-pass suite) — reproduce and root cause are gated in bug.md. Root Cause empty (forced) → only task 1
  (`bugGateFirst`). **An existing four-task list stays valid and untouched** (no migration): its root-cause task still
  drives `bugfixGate()` / `rootCausePending`, and `LEGACY_BUG_STEPS` (markdown.js) join `renderBugSteps()` — the corpus's
  `bugSteps` — or detectPhase would call it `tasks-ready` before the requirements. mcp/tests/06-gates.js walks both forms;
  06-gates-sizes.js pins the builder's text.
- **Bugfix prefill** — `spec_create {kind: "bugfix", reproduction, rootCause, condition, behaviour}` (CLI `--reproduction`,
  `--root-cause`, `--condition`, `--behaviour`): `bugCreateInput()` validates BEFORE any write (condition / behaviour one
  line ≤ 500 characters, a leading IF / SE / SI, trailing THEN / ENTÃO / ENTONCES and leading THE SYSTEM SHALL / O SISTEMA
  DEVE / EL SISTEMA DEBE dropped; the others ≤ 20,000 via `safeSpecText`). Another kind → `bugPrefill.bugOnly` (CLI:
  `bugOnlyCli`; a spike's flags elsewhere: `spike.spikeOnlyCli`; a change's CLI lines: `sizes.changeCreatedCli`). It fills
  bug.md → Reproduction / Root Cause / Expected and US-1.AC-1 `IF <condition> THEN THE SYSTEM SHALL <behaviour>`; only in a
  file this call created from the built-in builder (`prefilled`, else `prefillSkipped`); no prefill = byte-identical. The
  gates are untouched. `includeBody: true` (`--include-body`) returns `bodies` (`createdBodies()`).
- **+port on a bugfix is refused** (1.36, `tracks.portBugfix` — createFeature and addTrack, before anything is written): a bugfix
  changes behaviour on purpose, a port keeps it.
- **`spec_finish`** writes a merge title + summary (`mergeTitle` / `mergeSummary`, `.execution/merge-summary.md`); it never
  merges, pushes or approves. `commitTitle(prefix, text)`: the line ≤ 72 (`COMMIT_TITLE_MAX`) while the prefix leaves the
  text ≥ 24, else the prefix + 24; `shortTitle()` cuts at the first sentence's last `,` `;` `—` `–` that fits (from a third
  of the budget), else at a word + `…` (the spike's `docs(<slug>): spike <outcome> — …` too); UTF-16 units, never a split
  surrogate pair (`cutAt()`). A green run is no `execution` sign-off: ask for an explicit yes. **No PRs:** local merge only —
  never steer users to open a PR or run CI (a test checks the command / skill / agent text). Its `checks` — what only a human
  or a fresh run confirms, the merge summary's "Checks before merge" box: the suite line, a bugfix's reproduction line, then
  (1.45 LOOP) **one case no test covers** (`finish.checkEdge`, ≤ 288 B: tried on the final code, the command and what it did
  pasted; a crash, lost data or a result a criterion rules out is fixed before the sign-off, or ships on the user's word) for
  every kind but a change (`kind: "change"` — xs; an xs BUGFIX keeps it beside its reproduction line) — a spike returns before
  them —, then the tracks' lines. Never a recorded run: nothing ticks from it and no command is printed (lesson 11); nothing
  checks that a case was tried — the unchecked box is in front of the user at the sign-off. `/spec-finish` step 2 runs it after
  every review is back, its files in the OS temp folder or `.specs/<feature>/.execution/`. (1.46 L3r, the pick) The case is the
  final review's: the final-mode reviewer NAMES one input or state the ACs imply that no test exercises (`### Edge case`: it, its
  AC, how to try it) and never runs it — its read-only shell rule unchanged (17-docs.js L3P-2 pins it), so the read-only
  fingerprint and the scratch folder need nothing; with a review panel, one per model, each tried. The controller ledgers
  ``Final review: edge case — `<the input or state>` (<AC>)`` (the pick, never a status word: "…, untested" would admit, R3R-1
  reads the ledger block; the pick in a code span — the admission reader skips code spans, and a real pick worded "an
  unverified email at sign-up" admits bare: R3R-1 fills the slot with such picks in en / pt / pt-BR / es, 1.46 fix round 1). The `### Edge case` section is none of the Output rule's three line kinds (a verdict, a finding with
  file:line, a check run) — Final mode asks for it by name; stated, no bytes spent. The run form (the reviewer tries it) is cut:
  the app decides where it writes.
- **Global Constraints** heading synonyms: `RE_GLOBAL_CONSTRAINTS` (EN/PT/ES); placeholder bullets are skipped when inlined
  into briefs. **Plugin evals:** testing.md (local only, never CI).

## History
How the rules above came to be, section by section — grep a release (`1.24`) or a finding id (`E4`, `C3`, `r5 review`)
here. "r5 review" is 1.23's fifth review.

### Gates
- **1.36** — `port-verify` (phase 5, the tasks gate at m / l) and `port-runs` (emits `port-recheck` / `port-fence`, phase 6) in the
  registry; `port-sections` among `<track>-sections`.
- **1.12.1 / 1.13** — 1.13 made an approval a gate, not a stamp. Its placeholder test guessed from a bracket's shape and
  refused user content (`[free: 60, pro: 600]`, `[admin, billing-manager, read only]`…), blocking upgraded, finished 1.12
  specs — it became a lookup of the scaffolds' own texts; `LEGACY_TEMPLATE_PLACEHOLDERS` holds the 1.12.1 templates'
  bracket texts, extracted once from `main:mcp/lib/i18n.js` (a 1.12 spec still holds them). 1.13's next_action filled the
  whole chain first and asked for the approvals at the end ("fill design.md" while the requirements were unapproved); it
  now walks phase by phase.
- **1.14** — the project's own templates' slots joined the corpus; `meta.checks` added the `suite-evidence` finish blocker.
- **1.22 review** — an approved artifact that was DELETED read as unchanged; next_action now lists it (`missingApproved`).
  A byte-identical re-approval or a role re-signing marked the finish baseline stale (drift `stale`, the execution sign-off
  stale): `changesSince()` skips same-content approvals. next_action looped on "close the feature with /spec-finish" and a
  re-finish replaced a drifted baseline silently (`recordFinishBaseline()` now returns `replaced`); it said "finished —
  nothing left to do" on an old baseline (`staleBaseline`).
- **1.23 r5 review** — an invalid `.state.json` read as empty listed every gate pending and said "approve", which every
  mutator refuses on that file: a loop — the ONE `fix` step, doctor's `state`, finish's `state` blocker. An artifact present
  but unreadable (a folder of that name, EACCES, EBUSY) threw a TypeError on the null text in approve, doctor, next_action
  and finish — now `unreadable` / `gates.approveUnreadable` (a `nothing()` helper flagged it until the 1.27 registry).
  **Review 5 (P5) — nesting:** `scanBrackets()` rescanned to the closer at each level and recursed once per level — a 24 KB
  line of nested `[a [a …]]` threw RangeError out of ears / doctor / approve / clarify; `hasProseOutsideBrackets()`'s
  repeated innermost-group removal was quadratic. Now one stack pass, an explicit stack of ranges, `SLOT_MAX`, a
  difference array.
- **1.24 review 6** — **E1:** a later phase was approved, one by one and by a fast-forward through it, while next_action said
  "re-review requirements" the whole time — a changed approved phase now counts for `phase-order`. **E4:** an unreadable
  roadmap.json read as "no roles, no checks": one person approved a role-governed phase alone (recorded complete), spec_finish
  and the execution sign-off passed with the project checks never run, next_action recommended a role-less /spec-ff and
  `backlog` printed "Backlog (0)", exit 0 — governance is read fail closed (finish's `roadmap` blocker comes first after
  `state`). **F4:** bug.md's "prose" became `writtenContent()`'s — a Root Cause "TBD" counted as written.
- **1.25.1** — `[]` / `[...]` became slots by their place only: "THE SYSTEM SHALL return HTTP 200 with an empty array []"
  and "… append [...]" were placeholders (EARS warned, doctor failed, the approval was refused). **Review 7:** tasks [the red
  test, the fix, "Document the root cause in bug.md"] let the fix tick first — the position rule alone (`pos <= rc`) allowed
  it; a fix that is task 1 got `bugGateFix`, since "only task 1 can be completed" named the very task refused.
- **1.27** — the check registry: spec_doctor's checks and the approval gates became ONE registry (49 `DOCTOR_CHECKS`
  entries + `GATES`, `approvalChecks` moved into it); next_action reads the doctor's context. The refactor kept every result
  byte-identical (doctor, every gate, next_action, finish, the status line, spec_upgrade). The `live` views exist because a
  cross-feature read can note another feature's missing-pack markers mid-call (the doctor's nextGate runs after
  featureOverlaps).
- **1.30 review 8 (ds-maint 10)** — `nextAction` (295 lines, ~48 branches) became the `NEXT_STEPS` / `FINISH_STEPS` registries,
  behaviour-preserving (the suites, and a differential of the old and new engine over 27 feature states — every step — alike).
- **1.30 review 8 (ds-engine 7)** — a `[NEEDS CLARIFICATION]` in design.md: doctor said `clarifications: pass — none open` and
  `readyToAdvance: true` while `approve design` refused on `clarifications` (only `approval-gates` mentioned it) — the doctor
  check read requirements.md and bug.md alone; it reads design.md too now.
- **1.33** — two registry entries with no probe (warns, never in `GATES`): `critical-flows` (phase 2) and
  `critical-flow-tests` (phase 3), over one context view (`critical`); `approvePhase` stamps `critical: true` on the design
  and test-plan approvals (and their records) so an approval made before 1.33 is never flagged (quality.md → Critical flows).
- **1.36** — doctor's `reviewPanel` {models} beside `size` (none for an xs feature or a spike) and next_action's finish-step
  hint. The design appended the hint after the step's text, i.e. after the simplify clause and the project checks' line: the
  order the protocol forbids (the simplify pass and the check runs come after the final review's fixes) — it is prepended. It
  also covered only the first finish; a re-finish (new work after a finish) needs the panel review as much.
- **1.36.0 review 2** (RP2-1) — the hint's exit "since the last task" could not be judged on inline work (no task line in the
  ledger): it is now "unless the ledger's latest `Final review: ×N` line names the current HEAD" — the line carries
  `@ <git rev-parse --short HEAD>` (tasks-and-evidence.md → History).
- **1.36.0 review 3** (D3-1) — the HEAD exit went back out: every commit after the line (the review's own fixes, each simplify
  commit, a `.specs/`-only commit) asked for the whole panel again, with no bound — against "nothing can loop". The exit is
  round 1's again ("since the last task"), and the inline gap is closed in prose: "a task done inline writes no ledger line —
  if you did one after the review, run it again" (tasks-and-evidence.md → History).
- **1.37** — `ui-deprecated`, the first warn on an approved artifact with no stamp: it reports a team edit to the registry
  after the approval, not a release's new rule, so there is nothing an older approval could have been held to (quality.md →
  History, Design-system registry); `ui-design-system` and it share one `applies` (`uiDesigned`).
- **1.38.0** — `ui-states`, the second warn with no stamp: the design (ITEM_4) stamped every design approval (a uiStates
  key, never built) and passed a design approved without it as legacy; once the critique anchored the matrix to the scaffold's 1.38 a11y header
  cell, no design approved before could be flagged, and the stamp, its history record and the legacy branch were cut
  (CRIT_4). Its `applies` is ui-deprecated's without the registry: `uiDesigned`, no finish recorded.
- **1.39.0** — the `uiStates` stamp stays cut, confirmed (DECISIONS, CRIT_3): ui-states' one 1.39 change, the header bound
  (`US_HEADER`, 64 cells — past them the table is no matrix, a pass that says the bound), only takes warns away, and BS-3,
  the one design that would have refused what 1.38 passed (a `TBD` / dash matrix read as template), was cut (quality.md →
  History → UI state matrix). No new warn on an approved artifact, so no new stamp key.
- **1.40.0** — the `uiStates` stamp cut a third time (ITEM_5 §2f, CRIT_5): it would protect one shape alone — a design
  approved under 1.39 whose matrix holds `TBD` / dashes / ticks, once BS-3 turned it into four approved-design warns — and
  BS-3 is cut again (those cells read `filled`, and ui-states already warns `open` on each at size m / l, a note at s); no 1.40 chain touched what
  ui-states reads (the corpus's `sectionLines` and `uiStateNames` byte-identical to 1.39.0's at every merge), so no new warn
  on an approved artifact and no stamp key (quality.md → History → Design-system registry, 1.40.0).
- **1.41.0** — one new warn on an approved artifact, so one new stamp: `design-silent-regressions`' `silent` (quality.md →
  Silent Regressions). Finish gained three warnings and no blocker — W (dev-guardian's own findings below the gate, which
  1.40 only counted in "(N new below it)"), the METRIC warning and the lessons' —, in the order the finish batch asks them
  (CRIT_X D8.3: dev-guardian, W, metrics, lessons); the merge pinned it against the prose (12-lifecycle-lessons).
- **1.42 —** UX-04: the refused approval read "Fix them (details: /spec-doctor …), or pass force: true … to record the approval
  anyway" — force as an equal option, with no consent condition. It now names the CLI's doctor line too and gives force only
  "when the user explicitly accepts these failing checks" (en / pt / es; pt-BR derived). Text only: every refusal's `code` /
  `failing` / check lines are unchanged (06-gates-approve-refusals). Cut from the same chain (CRITIQUE-GATES): UX-02 B (a
  template-task refusal — two downstream gates already stop a slot task, and its lowercased input disagreed with the
  placeholder gate's lookup), UX-02 C (a stamp of the ticks no approval covered — 2 of 2 real stamps were the documented investigation ticks), SK-P1
  (an open-checklist finish warning: 0 yield on 23 real checklists) and SK-P2's engine (0 within-feature pairs on 24 real
  features — spec-critic's "contradict or repeat" instead).
- **1.42 (UX-01)** — six texts (SKILL.md, AGENTS.md, the Cursor rule, /spec-doctor, /approve, phase-guide.md) and spec_doctor's
  description made `readyToAdvance` the decision key, holding a classification or requirements approval for a later phase's
  fail. They point at `nextGate` now; the designed "ready to approve" headline and "approve on `nextGate`" were reworded after a
  probe showed `nextGate.ready` beside a `phase-order` refusal (the demo, its tasks approval revoked, an approved criterion
  edited). No key changed; the gates are the same `approvalChecks`.
- **1.42 review 1 (R1-SURF-01, -03, -09)** — the guard that the texts sending an agent to doctor name the next gate read a list
  of seven files; GEMINI.md and the Copilot rule (`rules gemini` / `rules copilot` print them) still said "Run `dev-spec
  doctor` before advancing" and a CLI agent there held on a later phase's fail. Both got the Cursor rule's clause, and the guard
  reads every shipped sentence of that shape — which found /spec's phases line ("`spec_doctor`, then the user's approval") too.
  A next-gate file that is there but unreadable printed "nothing to approve yet" (pendingGateList lists a phase whose entry
  exists, so that form was reached only so): `nextGate.unreadable`, said as approve says it. spec_doctor's description said
  "what the next approval would refuse" — nextGate is the next gate's own checks (phase order and roles are the approval's).
- **1.42 review 2 (R2-TASKS-01)** — "every shipped sentence of that shape" was four wording shapes, while the doc and the
  row's label claimed every sentence sending an agent to doctor before an approval: /clarify ("`spec_doctor`, and — on the
  user's explicit yes — record the requirements approval"), /spec-change, /spec-tour, /spec-bugfix step 4 (four MCP prompts
  a skill-less client gets), bugfix.md's gate, AGENTS.md's and SKILL.md's phase pipelines and change-management.md's loop
  named no next gate. Each got the clause by hand and is pinned one by one; the claim and the label now say the four shapes
  (widening the reader was the other option — a new mechanism for a prose finding).
- **1.42 review 3 (R3-TASKS-01, -02)** — the clause was wrong where several approvals are asked at once: /spec-tour,
  /spec-bugfix step 4 and bugfix.md's gate present for `spec_approve {through: "tasks"}`, while `nextGate` is only the FIRST
  pending gate — requirements passed, the next gate read ready, bug.md's placeholders still failed the design gate, and the
  fast-forward stopped at design after the user's yes. Those three say "fix what each gate up to tasks refuses" (the rule
  above names the form). The narrowed claim described the shapes loosely: a fenced line IS read (change-management.md's loop is
  unread for its wording, not for its code block), the first / before shape takes doctor directly followed by the word, the
  boundary shape needs run / use / call, the "then" shape also reads "then ask for approval", and review 2 found seven
  sentences, not eight — the eighth was the fixer's. The doc and the row's label say the shapes as the reader reads them.
- **1.43 B4** — the MCP server's `initialize` instructions ("then per phase fill its artifact, spec_doctor, and spec_approve
  on the user's explicit yes"), the most widely delivered doctor-before-approval sentence, lacked the clause: "spec_doctor
  (fix what its next gate refuses)". A .js string the guard does not read — pinned by hand (02-mcp-server.js's UX-03 `loop`).
- **1.43 B6** — doctor's `clarifications` said "pass — none open" for a +tdd / +api spec-kit import whose quickstart question
  the design gate refused on: the 1.30 rule skipped design.md while it was "a later phase's template", and a design half
  imported content and half a track's template is one. The 1.30 intent (review 8, its 06-gates `early` key) was only that
  such a question must not FAIL the requirements-phase doctor: it WARNS now, named (`clarificationsOpenDesign`, no new
  string) — louder, never quieter; `early` re-pinned pass → warn, `readyEarly` pins the requirements phase's fails unchanged.
- **1.43 B7(c)** — /approve's first step said "show the verdict and its `nextGate`" while its `--through` asks for several
  gates at once (R3-TASKS-01's class, left out of 1.42's three): "(with `--through`, fix what each gate up to that phase
  refuses: `nextGate` is only the first)", pinned in 17-docs-shipped-texts.js beside the others.
- **1.43 (the garden)** — the registry's `project` field: which checks read no feature input is a property of each entry (its
  `applies` / `run` over a project context), never a second list in garden.js; the doctor never reads it
  (`projectChecksReport()` is its one reader), held both ways over a throwing Proxy and by a parity row (doctor, next_action
  and an approval's dry run answer the same with the field deleted). next_action's result gained `task`, `signOff`, `role`,
  `runnable` and `held` for the garden's items (lifecycle.md → The garden) — additive; in fix round 2 its verify step's
  non-runnable text names `recordRunLine` (never `--exit 0`) and the renumbering on `duplicateTaskNumbers`
  (tasks-and-evidence.md → History, Evidence).
- **1.44 (GLEFT)** — +port's held step: next_action's tasks step, next_task, the tick and the default brief wrote `naHeld`
  each (four callers of one string), and for an anchor whose number another task shares all four named `done <f> <a> --run`,
  which the fence refused naming the same line: ONE writer, `heldNote`, its `shared` branch first; the fence's refusal
  `portHeldShared` (tasks-and-evidence.md → Duplicates and renumbering). Fix round 1 (R1-GLEFT-05): both state the count of
  tasks carrying the anchor's number ("3 tasks are numbered 1"; `shared` is `sharedTaskNumbers(dir).get(a)`).
- **1.45** — two additions to finish, shared with dev-guardian 3.21. A blocker, `deferral-markers` (the owner's ruling: a new
  deferral marker "fails" — dsd's half; dev-guardian's review_pr verdict the other), right after `suite-evidence` and before the
  gateOnly return, so the execution gate refuses on it too; as for any blocker, a forced execution approval passes that gate
  over it (listed as a waived gate) while finish keeps naming it — `ready = blockers.length === 0` reads no waiver, so the
  merge is the user's own (1.46, XPLUG-R2-04: the owner kept finish strict, the texts say so — a Known limit; finish reads
  that approval since 1.48, its History bullet under Undo). And a warning, the base the checks ran on (`behind` / `moved`),
  between W and the metrics in the batch order, computed after the gateOnly return — a warning, not a blocker: its record is
  CLI-only, so a blocker would be cleared by any MCP report of a pass without the user's act, and `moved` would block every
  finish of a team repository each time main moves.

### Approval fingerprints and pending gates
- **1.12 / 1.13** — approvals before 1.13 have no `.history/` snapshot (the fingerprint alone decides); an upgraded 1.12
  feature (tasks ticked, no tests gate then) is why Phase 4 has the `next.signOffTests` wording.
- **1.22 review** — `changedSinceApproval()` skipped a missing file: deleting an approved test-plan.md and its T-IDs read as
  "nothing changed", the Phase 4 gate vanished and the tasks were approvable at once. A bugfix's `design` gate looked for
  design.md, so it was never asked for (now `phaseFile()`). Once the test plan gained a T-ID and was re-approved, the `tests`
  gate was never asked again (next_action said implement, doctor passed — while the gate failed tests-in-code): the
  `testsPlan` stamp, `testsSignOffStale()`, `approvalsInForce()`; an approval recorded before 1.22 has no stamp and is never
  flagged (the design's weigh / reuse rule). **1.22 review 2:** test-plan.md deleted and its approval revoked left a stale
  sign-off with nothing to approve — the note said "to be approved again" while `approve tests` answered "Nothing to
  approve".
- **1.23 r5 review** — a whitespace-only edit (an editor's "trim trailing whitespace" / "insert final newline", a formatter)
  needed a re-approval, every role re-signing, and blocked spec_finish while spec_impact listed nothing: `wsOnlyEdit()`
  against the approval's own snapshot.
- **1.24 review 6 (E6 / E-I5)** — the whitespace-insensitive fingerprint is RECORDED (`wsFingerprint`): a WAITING role
  sign-off has no snapshot, so an editor's trailing-whitespace trim after product signed made tech's sign-off "not complete"
  (r5's rule held for single approvals only). Records from before 1.24 have none: the fingerprint and the snapshot decide.
- **1.25.1 (review 7)** — ONE predicate, `approvedContentSame`: the edit guard's `guardCheck` compared the fingerprint alone —
  trailing spaces in tasks.md, or a "\r\r\n" file normalized to LF, made it ask "re-approve" while next_action and finish said
  unchanged; a test plan re-approved after a whitespace-only edit made the Phase 4 stamp stale (`planStampHolds` now asks
  `sameApprovedContent`).

### Change history
- **1.10 – 1.12** — approvals up to 1.10 (and 1.12 bugfix design approvals) carry no fingerprint: spec_impact `none`. A
  pre-1.11 approval is judged by its file date (`byDate`, kept in next_action / doctor / roadmap for 1.12 parity; finish
  only warns). A 1.12 bugfix design approval never tracked bug.md (`untracked`); 1.12 fingerprinted an existing design.md,
  so one that exists now was created after it.
- **1.13** — the change history: `approvalHistory`, `.history/<phase>@<n>.md`, spec_impact.
- **1.22 review** — history records carry `designFingerprint` (changesSince compares a re-approval with the record in force
  before it) and `testsPlan`.
- **1.23 r5 review** — 60 same-content re-approvals wrote 60 snapshot files: `reuseSnapshot()`; metrics' `rework` skips
  same-content re-approvals.
- **1.24 review 6** — `wsFingerprint` / `designWsFingerprint` on the records.
- **1.25.1** — a track's template tasks read `nextTaskNumber()` too (tracks.md).
- An ID-less import used to fail traceability on phantom template rows (hence the generic `acSlot` row); the template's
  US-1.AC-5…9 kept by number bound tenant isolation / the load test / the prompt task to an import's AC-5…8 and trace_check
  passed with those criteria implemented by nothing (hence `trackAcIds()`).

### Team governance
- **1.14** — approvals by role (`meta.approvalRoles`) and the fast-forward.
- **1.21 review A1** — sign-offs complete without an approval (branches the merge driver united): `signoffsComplete`.
- **1.22 review** — ROADMAP.md refreshed once per fast-forward: once per phase was 93% of an `approve --through tasks` on 30
  features × 40 tasks (1.2 s → 0.38 s for 6 phases).
- **1.23 r5 review** — a sign-off for a phase with no file (tests, execution) made before a change of the feature still
  counted: a tech sign-off made before an untick completed the approval once product signed — `signOffOutdated()`, callers
  pass the FULL state.
- **1.24 review 6** — a sign-off of the same content but whitespace counts (`wsFingerprint`).

### Undo, revoke, waivers, MCP-only gates
- **1.16 (U)** — undo a tick, revoke, waivers, the MCP-only surfaces.
- **1.22 review** — `changesSince()` no longer emits a revocation when the phase was approved again since with the content in
  force before (nothing changed).
- **1.23 r5 review** — revoke with roles: any role, or none, revoked a role-governed approval, and one role's revocation
  withdrew every waiting sign-off. Waivers: `YYYY-MM-DD` from "today" in UTC — west of UTC in the evening the user's today
  was refused; `waiver.badExpires` now says UTC.
- **1.24 review 6 (E7)** — with roles, the completing sign-off kept its own waiver (one with no expiry) and another role's
  expiring waiver was lost — doctor never warned `waiver-expired`, finish never said expired: `strictestWaiver()`.
- **1.36** — a protected test's lift (guard tests) joins the waivers as the user's recorded decision; the tasks approval takes
  the protected-tests snapshot (the walk outside the lock — the design walked under it, and a concurrent call answered busy).
- **1.36.0 review 1** — a `feature protect` before the tasks approval cancelled its snapshot (`at` read as "taken"): the via
  "approval" mark; a lift recorded before its feature's finish unprotected the test for every later feature: it ends with that
  finish.
- **1.36.0 review 2** — the lift /spec-finish's warning asks for is recorded AFTER the written finish, and one in a feature all
  ticked but never finished never ended: a lift counts only while its feature has open tasks and was recorded after that
  feature's last finish (its own finish counts all of its lifts) — tasks-and-evidence.md → Protected tests.
- **1.36.0 review 3** — both narrowings lost real cases (a lift recorded in the final review's window never in force, a dormant
  lift revived by one task line, a cycle-1 lift explaining a cycle-2 change): back to "a lift lasts until protect <file>", and
  the intended change finish warns about is recorded with the ACCEPT (a re-baseline), never a lift — tasks-and-evidence.md.
- **1.46 RATCHET (revocations)** — a `.state.json` restored from before a revoke (a reset, a stash, a hand copy) brought the
  approval back; the merge driver already let a revocation win by time, but only inside a merge. The repository's record now
  keeps each full revocation made at ask / deny, and `stateData` (the one reader every raw `JSON.parse` of a `.state.json`
  was converted to) cuts with the merge driver's own predicate. `>` rather than `>=`: an approval and a revocation stamped in
  the same millisecond keep the approval, as the merge driver does (a row pins it). At off no revocation is recorded (nothing guards the
  `.state.json` there either). Doctor's `guard-floor` joins the project-level entries. A revocation the record could not keep
  (its lock busy, a `.git/.specs` that is no folder, a write error) was first left silent — the revoke stands; the owner's
  ruling: a new protection never fails silently (a later rollback would bring the approval back with nothing said), and the
  record's two writes follow ONE rule — so it goes through init's W2 reporter (`floorRecordNote`) with its own text and remedy.
  Fix round 1 (R1-RAT-02): a revocation over a record that didn't parse (a hand edit, another version's shape) rewrote it from
  `{}` — the broken text's deny and every other project's entry gone, a rollback then read off; it now leaves a record it can't
  read whole as it was and says "not kept" (`unparsed`). Fix round 2 (R2-GUARD-04): when the entry it can't read is another
  project's, doctor in this project shows nothing — the note says spec_doctor names the init line when run in the project whose
  entry can't be read; and that init (a set) carries the other projects' entries as they are (R2-GUARD-03).
- **1.48 (FIN, XPLUG-R2-04)** — finish read no waiver: a marker or a red check the user had decided to keep left
  `readyToFinish` false for good (no baseline, the merge "the user's own"). The decision is the user's, so finish reads the
  forced execution approval — by FACTS: by the failing ids alone, one more marker or a rerun that fails again would be waived
  unseen. The critique's attacks on the first design set the two narrow rules: a red check forced over and the code rewritten
  after it still read `failed`, the same run (`current`); dev-guardian's exit 1 is `blocked` with a scanner missing, or with no
  report at all. Not built: a line on a blocker saying the approval does not waive it, a CLI line of it, an intersection of
  the roles' facts. Stated: code outside `_Implements:_` is not seen by a waived run, as by a pass; a check whose tool is
  missing (exit 127) is a failed run as any; a waiver that expires after the finish, or roles asked for after it, undo
  nothing; a file that holds a kept marker, edited for another reason, asks again; over a waived red check next_action still
  says `verify` and the stop gate still sends a done claim back (a waiver is no evidence). Review 1: the warnings that read
  `status === "pass"` were silent beside a waived run (R1-FINISH-01, -02: merged with no "behind", no "the deferral check had no
  base"; read only while it IS waived — a failing check nobody forced is the suite blocker's alone, three older rows), and three
  texts that name the refusal — next_action's verify step, doctor's `suite-evidence`, the finish step's note — sent the model to
  run the checks again, which undoes the waiver: they say the exception, and none suggests forcing (pinned). Stated: the METRIC
  of a waived run; a check dev-spec doesn't read as dev-guardian's (a wrapper under another name) is an ordinary failed check;
  an `_Implements:_` glob cut at the walk's cap has no code stamp, as under a pass; at `--fail-on medium` or lower the markers
  are blocking findings (`suite-evidence`), so a force with no reason is taken over them and waives nothing.

### Approvals the user confirmed over MCP, and the dry run
- **1.21 F1b** — `confirmed` and the dry run.
- **1.22 review** — the server waited up to minutes for the user, then approved whatever was on disk: an edit meanwhile was
  recorded as "confirmed via elicitation" — `opts.preview`, `previewMismatch()`.
- **1.23** — `spec_feature` remove's own preview (`removePreview`, `featureFolderFingerprint()`).
- **1.24 review 6** — a revocation's preview (`approvedAt`, `withdrawn`: another approval recorded while the user was asked
  would have been revoked in place of the one the question named); the approval-guard list as it stands (+tdd / +ai
  removal, the merge driver's and git's in-place writes, the observed log).

### Flows
- **1.14** — flows (`design-first`), moved here from templates-imports-exports.md's Import sources and flows.

### Right-sized rigor
- **1.20** — the friction audit measured a typo paying ~70% of a public API's slot cost.
- **1.21 F5** — sizes, the change kind, the stricter filled rule and the plan in one call (P3); Error Handling points at the
  IF…THEN criteria (P5 / P6); the XS bugfix's short form. No size = the 1.20 scaffolds byte for byte (06-gates-sizes.js
  pins the pre-1.21 track combinations' outputs); under the stricter rule a design approved before 1.21 only warns.
- **1.21 review** — **C1** the two views: read whole, change.md made a task's `_Requirements: US-1.AC-7_` a defined
  criterion and trace_check could never fail. **C2** a section answered by a ```json schema / OpenAPI ```yaml / ```mermaid
  diagram read "template" and failed an unsized design that passed in 1.20. **C3** a call through tasks stopped at `tests`
  every time: the plan's call ends before Phase 4. **C4** spec_impact on a change. **C5** exports and the matrix carry the
  real kind. **C6** pack guidance with `{{name}}` / `{{slug}}`, a linear wildcard. **C7** removing a covering track restores
  its sections. **C8** +api / +dist keep both sections (no overlap entry). **C9** an existing change named with tracks keeps
  its core-only set. **C10** `spec_status` rows carry `status` — the CLI status said "unfilled" where doctor said "only the
  template's guidance".
- **1.21 verify** — **V4** `phaseContent()` read tasks.md, change.md's alias, as a second `designFingerprint` no approval of a
  change records: every role sign-off of a change read stale (`signoffsComplete` never fired). **V6** `clarify()` asks what
  the kind / size's doctor asks. **V7** the save hook, doctor, the gherkin source, the tracker and `spec_decide --affects`
  name change.md.
- **1.25.1** — `small-change` joined `sizeReason`: "Return a clearer error message when the orders route gets an empty
  customer id" was m / default.
- **1.28** — a size m / l design's Reuse & Integration became a design-gate check (`design-weigh:reuse`; doctor fails it
  there), so doctor's verdict and the gate agree; s / xs / unsized / bugfix / spike / change keep the warning.
- **1.41.0** (the gardening round — "a cross-cutting cycle, never an extra gate per feature") — CRIT_X D9: sizes none / s see
  nothing new unless something happened (then the one finish question). The friction budget stays out of every size rule and
  gate; its designed doctor entry was cut — it warned every feature at every size. The m / l design's Silent Regressions is a
  WARN (DECISIONS: "a doctor warn until answered, never a refusal"), so unlike Reuse & Integration it joins no gate; its
  `silent` stamp only spares a design approved before 1.41.

### Bugfix and finish
- **v1.12** — the bugfix kind.
- **1.36** — +port's execution gate beside the bugfix gate, and `port-recheck` among the finish blockers (the owner's "improve
  later WITH an old-vs-new comparison"). The design's per-task flag (every task citing a `[PORT]` criterion its own anchor) let a
  port task that cites the preservation criterion tick before the baseline, and a verified-only-by-name anchor (`!b.done`) let an
  UNVERIFIED tick open the fence: two anchors, opened only by a verified tick. The refusal key is `heldBy` — `waitsOn` already
  meant a successful tick's open `_Depends:_`. Cut from the design: a scope-guard `port-order`, the simplifier's `port-open`, +port
  among `APPROVAL_GATED_TRACKS`, a requirements-gate `port-differential` (the scaffold writes the criteria, the placeholder gate
  refuses their slots, `port-verify` needs an anchor).
- **1.36.0 review 1** — PORT-1: a note ticked an anchor whose `_Verify:_` was still its slot (every fresh scaffold) or gone, and
  `taskVerification` passes a verify-less task on a note: the fence opened — `open` now needs a runnable `_Verify:_` (the
  `exitCode != null` the decision named is implied: with one, no reason means a passing run). PORT-2: the brief asks for D's re-run
  after each improvement, the 5-run history then dropped D's first pass and `port-fence` blamed honest work — a full history makes
  the first pass unknown (G / H and a flaky D: four failed re-runs, then a pass). PORT-4: D was the last task under its heading, so
  an improvement written after the check in its section became D and ticked before it — D is that heading's last task citing a
  `[PORT]` criterion. PORT-5: a differential check listed before the baseline inverted the fence. INT-2: next_task / next_action /
  the status line named a held task while an anchor was ticked unverified (implement → refused → implement) — `portSchedule`,
  the `verify` step. INT-3: next_action said "finish" while `port-recheck` was a certain blocker, and following it ran the project
  checks twice — FINISH_STEPS `recheck` before the finish step. Not changed: complete_task's `next` (taskSchedule's, the fence's
  refusal names the way out); a verify-less anchor's note tick still answers `verified: true` (the evidence rule), it only opens nothing.
- **1.36.0 review 2** — P2-1: review 1's PORT-3 appended the baseline after a project template's tasks when no level-2 heading held
  the first one (Kiro's tasks under the title, `###`-only sections) — the fence then held none of the port's work, and the plan
  was approved at size m with only a doctor warn. The insertion stays; `baselineLate` joined `portPlanProbe` at m / l (refused
  until the baseline comes first; a warn at s / no size and once approved). P2-3: complete_task's `next`, spec_status's next and
  the brief's default task now pass held tasks too (the roadmap's row: its blocked display reads `skipped`, not a one-line change).
  P2-4: with no task under D's heading citing a `[PORT]` criterion, its first task is D (a prep task there opened the fence) —
  `port.dUncited` warns; the fallback order is unchanged. P2-2: a known limit, not a rule change — `port-recheck` reads only the
  tasks after D, and INT-3's recheck step put D's re-run before the panel's branch review: a review fix in the port's own tasks
  was never compared again. naRecheck and the finish step (`port.naFinishCheck`) say to re-run D after any fix.
- **1.36.0 review 3** — PF3-1: review 2's probe refused the engine's own output — spec_add_track +port on a feature whose tasks.md
  was still the built-in scaffold appended B after Setup … Polish (at s the fence held nothing): `applyTracks` puts B's section
  first while no task is ticked (templates-imports-exports.md). PF3-2: the move baselineLate named put a Kiro / `###`-only
  template's tasks inside B's section (removing +port hid them; unrenumbered, next_task served B "held by" itself): the text names
  the safe move. PF3-3: the finish step's +port line named `done <f> <D> --run` for a D with no runnable `_Verify:_` (exit 1):
  `portCheckNumber` is null for it — port-recheck never reads such a D either. PF3-5: `next --batch` added a held task beside a
  `[P]` baseline that was itself the next task (no hold then): the batch takes `portHeldNumbers`.
- **1.36.0 review 4 (PF4-1)** — PF3-2's text also asked to renumber the moved tasks in file order: never needed once they sit under
  a level-2 heading of their own (B's section first is served first), and after a tick it detached the ticked task's run (keyed
  by number). The safe move keeps their numbers (templates-imports-exports.md).
- **1.21 F3** — the bugfix prefill (no prefill = byte-identical to 1.20) and `commitTitle()`. **1.21 review A5** — a cut
  split a surrogate pair and a lone surrogate landed in merge-summary.md: `cutAt()`.
- **1.21 F5 → 1.23.1** — 1.21 F5 introduced the short bugfix tasks.md for xs; 1.23.1 made it every size's (the XS and the
  default forms became identical; as tasks 1–2, reproduce / root cause made next_action say "Implement task #1: Reproduce
  the bug…" after the tasks approval, for work done and gated) and kept the four-task form valid.
- **1.23 r5 review** — bug.md is the design: a Root Cause "probably X [NEEDS CLARIFICATION: …]" was approved — the gate
  read design.md.
- **1.24 review 6 (E8)** — a bug.md with its slots left was approved while doctor failed `placeholders` on it, and an edit
  since the requirements approval could empty Reproduction: the design gate checks both. **1.24 r6 B9** — the CLI names a
  spike's `--question` / `--timebox` on another kind (`spike.spikeOnlyCli`) and a change's create lines
  (`sizes.changeCreatedCli`).
- **1.42 (S13) + review 1 (R1-TASKS-05)** — the root-cause instrumentation is tagged `DEBUG-<slug>` and gone before the fix's run.
  The first removal check, `git grep -n DEBUG-<slug>`, read tracked files only (a probe file made while tracing was missed) and
  matched a longer slug's tags (`DEBUG-login` found another bugfix's `DEBUG-login-crash`); `-w` does not help — git's word
  boundary treats the hyphen as one. It is `git grep -n --untracked -E 'DEBUG-<slug>([^[:alnum:]_-]|$)'` now, and
  /spec-bugfix's root-cause step (the MCP prompt too) tells the agent to tag. Prose only (17-docs pins both texts).
- **1.42 review 2 (R2-TASKS-02)** — `--untracked` also read the feature's own bug.md while it was uncommitted (`.specs/` is
  not git-ignored by default), and its Root Cause quotes the tagged output as the evidence the design approval signed off:
  "prints nothing" asked the agent to delete approved evidence (changed-since-approval, a finish blocker). The search leaves
  every `.specs/` folder out by pathspec, `-- ':(exclude,glob)**/.specs/**'`. The ruled `:(top,exclude).specs` was measured
  and not taken: it is anchored at the git root, so in a monorepo subproject (`app/.specs/`, run from `app/`) it still
  printed bug.md; the glob form leaves out a `.specs/` at any depth, from either folder (Git Bash, PowerShell 5.1 and 7 alike).
  17-docs RUNS the Checkpoint's command as written on both layouts. Known limit (older): `git grep` searches below the folder
  it runs in — from a subfolder of the project it misses the rest.
- **1.42 review 3 (R3-TASKS-03..05)** — the namesake of the new exclude: the glob leaves out EVERY folder named `.specs`, a
  code folder of that name too (`src/.specs/helper.js` is not searched; `src/.specs.js` and `src/x.specs/` still are) — both
  bugfix texts say so (prose; no new pathspec). /spec-bugfix step 6's code span broke right after `--`, so a line-by-line copy
  of the MCP prompt ran a complete command, the one without the pathspec: the command is on one line now (pinned). The run
  row read the developer's global git config (`grep.fullName`, `color.ui = always` changed the listed names): it isolates it
  as 09-evidence-guardian.js's git rows do — an empty `GIT_CONFIG_GLOBAL`, `HOME` and `XDG_CONFIG_HOME` in tmp.
- **1.45 LOOP (the edge case)** — batuta's approve step asks the orchestrator for one case its tester did not cover (corrupt
  data, an empty input, a narrow screen, a reload midway). Ported as ONE line of `spec_finish`'s `checks` (every surface and
  the merge summary's box the user reads at the sign-off), not a reviewer's run: the critique cut L3r (the final reviewer
  picking and running the case — +309 B of its last 468, and an untracked output it writes voids a read-only review). The
  string was cut from the design's 380 B to 288 (a merge summary is usable as the merge commit message); 06-gates.js and
  cli/tests/06-gates-sizes.js pin it (after the suite / reproduction line, the summary's box, PT / ES / pt-BR, none for an xs
  change or a spike).
- **1.46 (TLB, L3r, the pick)** — the case comes back from the final review on new evidence (CRITIQUE-TLB §3): the PICK alone
  widens nothing (the reviewer's read-only shell rule unchanged) and writes nothing, so RO's fingerprint is untouched. 123 B in
  Final mode ("Name one input or state the ACs imply that no test exercises … Never run it."), a duplicated sentence −96 B
  (net +27 B, 27,359 / 27,800). With a review panel, one case per model, each tried. The ledger line records the pick, never a
  status word ("…, untested" admits — measured); fix round 1 (R1-PROSE-01) put the pick in a code span, since a real pick such as
  "an unverified email at sign-up" admits bare. The run form stays cut: the app decides where it writes.
