# Tooling reference

Read on demand from `SKILL.md`. The workflow itself lives in `SKILL.md`; this file holds the lookup
tables.

## MCP tools (`spec-driven` server — 32 tools)

All tools are local file operations on `.specs/` (or a read-only scan of the codebase); none hit the network.
They scaffold and check — they never overwrite your files. Arguments are validated against each tool's
input schema (a wrong type or unknown value is refused with a clear message) — and so is an argument the schema doesn't
list (1.24: `revoked` for `revoke` used to be dropped silently; now nothing runs and the reply names the right one). An
argument error carries a stable `code`: `unknown-argument` (`unknown` [{argument, didYouMean}]) · `missing-arguments`
(`missing`) · `invalid-arguments` (`invalid`) · `project-dotdot` · `project-network` · `project-uri` · `project-missing` ·
`project-not-dir`. `projectDir` names an EXISTING folder (only `spec_init` creates one), as a path or a local `file://` URI;
not given (or a variable the client left unexpanded, `${workspaceFolder}`, `$HOME`, `%CD%`), the server's project is used —
`SPEC_PROJECT_DIR` / `CLAUDE_PROJECT_DIR`, else the client's first root (MCP roots), else the nearest folder with a `.specs/`
at or above its working folder, else that folder; a relative one resolves from the client's root when roots chose the default.
Results are compact JSON. The older tool names — `spec_list` (= `spec_status` without `name`), `spec_backlog` / `spec_depend` /
`spec_milestone` (= `spec_roadmap_edit {kind}`), `spec_catalog` / `spec_changelog` (= `spec_export {format}`), `spec_coverage`
(= `spec_scan {coverage: true}`) — still answer a call as hidden aliases (never listed). In Claude Code plugin mode `spec_stop_check`
and `spec_log` are not listed (the Stop hook and the CLI do their job); both stay callable.

| Tool | Use it for |
|---|---|
| `spec_classify` | Phase 0 — seed the track recommendation (core +tdd +saas +ai +sec +privacy +dist +api +ui +obs +data +port) from a description (keyword heuristic, strong / weak / corroborating signals, negation-aware — a negation reaches every item of a coordinated list); the project's signal overrides (`.specs/classifier.json`, 1.21) apply and are named (`overrides`); `explain: true` lists every match; `lang` is the language it read (`pt` for any Portuguese), `langHint: "pt-BR"` (1.24) says the wording is Brazilian — pass `lang: "pt-BR"` to spec_init / spec_create |
| `spec_init` | Scaffold `.specs/steering/` for the active tracks; `lang` sets the project default; opt-in `guard` (`"on"` / `"off"` / `"scope"` / `"tests"` — 1.36: scope plus protected tests, `protectedTestsWarning` while `approvalGuard` is off), `stopCheck` (the end-of-turn evidence gate, on by default), `checks` (the project's named check commands), `guardian` (`true`: dev-guardian's gate as the check `guardian`, run by `.specs/guardian.cjs` — offered in `guardianOffer` when dev-guardian is installed or `.guardian/` exists, never set on its own; `false` removes it), `approvalRoles` (phase → roles), `evidence` (`"reported"` default / `"observed"` — only runs the harness saw, or the CLI made, verify a runnable `_Verify:_`) `approvalGuard` (`"off"` / `"ask"` / `"deny"` — an agent's approval asks the user or is refused), `fastCheck` (1.36 — the name of the project check run on its own after each small edit, a type check; `""` off; checked against this call's `checks`, never dev-guardian's gate nor a command that rewrites files; offered in `fastCheckOffer` from the root manifests, never set; a stored name no fast check reads is ignored, with a `fastCheckNote` — `references/verification.md` → The fast check) and `reviewModels` (1.36 — the review panel: 2–3 model names, `["diverse"]` = opus + sonnet, `[]` off; the branch / final review, converge and the gate critics run once per model — `references/subagent-execution.md` → Review on more than one model; a stored value that doesn't read is ignored, with a `reviewModelsNote`) — each stored in `roadmap.json → meta` and always reported back |
| `steering_scaffold` | Create one steering file from its template (incl. `security.md`, `privacy.md`, `distributed.md`, `api.md`, `ui.md`, `data.md`, and `glossary.md` — the terms to use and the words to avoid, `_Avoid:_` — and `design-system.md`, the registry of components and tokens every +ui feature builds from, written from the code: `seeded` {components, tokens}) — or a custom scoped one (`api-conventions.md`, front matter `inclusion: always / fileMatch / manual`) |
| `spec_templates` | The team's own scaffolds in `.specs/templates/`: `list` (built-in vs project per artifact) · `init` (copy the built-in ones to edit) · `check` (validate them) |
| `spec_tracks` | The team's own tracks (1.15): packs in `.specs/tracks/<name>/` — `list` (built-in + packs, valid or not) · `init <name>` (a commented example pack) · `check` (stable codes, verdict) — see `references/project-tracks.md`; `signals` (1.21) — the classifier's signal overrides of this project (`op` list / set / forget; learned by `spec_create` from Phase 0 corrections, applied after 2 consistent ones) |
| `spec_create` | Scaffold a feature for its tracks (tracks + lang persisted in `.state.json`; with `tracks` AND a `summary`, a choice that differs from the summary's classification is recorded as a Phase 0 correction — `signalOverrides`); `kind: "bugfix"` → the bugfix flow, `kind: "spike"` (+ `question`, `timebox`) → a spike; `size` (1.21: xs · s · m · l — xs = `kind: "change"`, one `change.md`; s = one story, merged weigh sections, core-tier track sections; m / l = the full chain, duplicate track sections merged — `references/phase-guide.md` → Sizes); `brownfield: true` → + `integration-plan.md`; `flow: "design-first"`; `branch: "true"` (a boolean is read as its word) or a name (1.25) → the feature's own git branch (`feature/<slug>`, `fix/<slug>` for a bugfix, `spike/<slug>`), recorded in `.state.json → branch` {name, base, commit, at} — read from the repository's files — with `branch.command` / `args` (`git switch -c <name>`) for you to run (the server runs no git); a branch of that name that exists, or no repository → nothing recorded (`branch.reason` exists / no-git); a re-run keeps the recorded branch |
| `spec_import` | Import a Kiro / spec-kit / OpenSpec spec, a plan (Claude Code plan mode / Cursor), a Codex ExecPlan, BMAD docs or a fluidplan plan (path inside the project — or, for a plan / ExecPlan / fluidplan PLAN.md, its markdown as `text`: plan mode keeps plans in `~/.claude/plans`) as a NEW feature — IDs remapped (`mapping`), `counts`, `warnings` listed, source untouched; a fluidplan plan's settled decisions → `decisions.md`; what a spec-kit folder holds beyond what the import reads is named (`not imported`, 50 names then `+N more`), its FRs no scenario covers become one story's EARS criteria and its `quickstart.md` the feature's (1.42). 1.25: `kiro-steering` (`.kiro/steering/*.md`, front matter kept) / `cursor-rules` (`.cursor/rules/*.mdc` — `alwaysApply` → always, `globs` → fileMatch, else manual — and `.cursorrules`) → `.specs/steering/<name>.md` files, `path` optional, an existing file never overwritten (`skipped` with its `reason`); `dryRun: true` → the whole import, nothing written: the same answer + `preview` (each file, bounded) |
| `spec_status` without `name` | List all features with track set, phase, and task progress; none yet and a core steering file missing → `steeringMissing` (1.42 — `spec_init` is still due) |
| `spec_status` | One feature: kind (feature / bugfix / spike / change), flow, phase, artifacts, tasks (with `verified`), each active track's sections present vs filled (`secSections`, `privacySections`, `distSections` …), eval state; `branch` (1.25 — a feature started with `spec_create {branch}`: the record + `current`, the branch HEAD is on, and `exists`); while the plan (the tasks approval — a change's change.md) is not approved (1.42): `tasks.planApproved: false`, and `tasks.planNote` while a task is next (never a bugfix's investigation task) |
| `spec_next_action` | "You are here → do this next": one `step`, phase by phase (re-review → for the first unapproved phase: fill → fix → approve, the next phase only after that approval → fix → implement → verify → finish → finished / drift; a spike: fill → implement → decide → promote / archive / pivot) + `changedSinceApproval`; suggests the fast-forward (`/approve <feature> --through tasks`) when every planning artifact passes its gate; a feature on its own branch (`branch`) while HEAD is on another and work is left: the recommendation adds `git switch <name>` first; `reviewPanel` {models} (1.36, doctor's) — with a review panel the finish step's recommendation starts with the branch review on every model; a project check over its `_Budget:_` (1.41): the finish step's recommendation ends with the platform item to propose (`dev-spec backlog add "friction-<check>" …`) and `friction` {over: [{check, medianMs, budgetMs, runs}]}, until the backlog or a feature answers to that name |
| `ears_validate` | Lint criteria: modal verb, stable IDs, vague words, placeholders — issue `code`s `no-modal` · `no-id` · `vague` · `placeholder` · `no-keyword` · `needs-clarification` · `padded-id` (a zero-padded `US-1.AC-01` — IDs are compared as written: write `US-1.AC-1`) |
| `spec_clarify` | Requirement ambiguities/gaps before design (markers, placeholders with file:line, missing sections, IF…THEN, track gaps — tenant isolation, AI quality/cost, access denial, secrets, data subject rights, retention; with a glossary, every avoided word used — `glossary`; queues / events / concurrency / transactions named (two concepts, or one strong phrase; never the template's words) while neither requirements.md nor design.md states a consistency model, delivery guarantee or idempotency — one question, `nudges` `consistency-unstated`; a critical flow — stock, a coupon, a balance or credits, a booking, an invite, a quota, a payment, ONE word is enough (not with +dist / +api where their Concurrency / Pagination, Idempotency & Concurrency section asks it — at size s those are left out, so it asks) — while neither states a database rule for two identical requests at once (a unique constraint, a conditional update checking the affected rows, a row lock, an idempotency key) nor a design `## Critical flows` section — one question, `nudges` `critical-flow-unstated`; a surface opened to whoever reaches the server — a login, a record read by its id, an admin area, an upload, a typed URL, a shared link (not with +sec) — whose question the spec leaves unanswered — one question, `nudges` `exposed-surface-unstated` {signals, surfaces}; both may be asked) |
| `trace_check` | AC ↔ task ↔ test gaps (the verdict — a test-plan ROW covers an AC, never a Gaps / Out of Scope note; a removed track's criteria are not required) + warnings for EC/NFR/SC, `justifiedTestGaps` (+tdd: uncovered ACs the plan names only in such a note — still gaps), `untracedCriteria` (criteria with a modal verb but no ID beside US-n.AC-m ones, by line), `phantomSupersedes` and `phantomAffects`; `code: true` scans test files for T-IDs; `matrix: true` adds the requirements traceability matrix (one row per AC / EC / NFR / SC — `status` verified · implemented · planned · untraced, `gaps` no-task · no-test · no-coverage, linked tasks + evidence, tests, design, decisions, supersedes, changed since approval; informational, never the verdict) |
| `spec_doctor` | One health-check → `readyToAdvance` and `nextGate` (the checks are listed below); `size` when the feature has one (the deep review picks its reviewers by it); `reviewPanel` {models} (1.36) while `meta.reviewModels` names 2–3 models — none for an xs change or a spike: the reviews that run once per model. **`all: true`** (no name, 1.43 — the garden, `/spec-garden`): every active feature and the project in ONE read-only report by priority — `items` (tier `trust` · `blocked` · `next` · `hygiene` · `advice`, a stable `code`, the facts, `command` / `file`; the pruning item `commands`, one per feature), `kinds` (each code's `why`, once), `doFirst` (the first five outside advice), `tiers` (the counts), `guardian` {installed, gate, status, dashboard — dev-guardian's CLI lines, read-only}, `more` (past 120 items: the doctor and next-step items cut, by code and feature) |
| `spec_approve` | Record a phase approval — a GATE: refused while that phase's checks fail; `force: true` records it as forced; saves a `.history/` snapshot; `role` signs off as a role (`meta.approvalRoles`); `through` fast-forwards every active phase up to it, each through its own gate; with `force`, `reason` + `expires` (YYYY-MM-DD or `30d`) record the approval's `waiver` (doctor `waiver-expired` once it lapses, ROADMAP.md and the merge summary show it) — a reason is required over `deferral-markers` (`reason-required`); `revoke: true` (+ `reason`) removes the phase's approval and its waiting role sign-offs — history record `revoked: true`, never a cascade (`laterApproved` stay approved; the phase is pending again); on a role-governed phase it names a listed `role`, and before the approval withdraws only that role's sign-off |
| `spec_impact` | What an edit after approval touches (vs the approved snapshot): ACs/sections/tasks; `reopen: true` unticks the affected done tasks and marks their evidence stale — never a removed criterion's tasks: `retire` [{id, tasks, tests}] lists them to delete or repoint; `phase: "steering"` (no name = every active feature) lists the approvals made under steering that changed since (read-only) |
| `spec_decide` | Append one entry to the decision log `decisions.md` (`D-n`, `_Kind:_`, `_Date:_`, `_Affects:_` validated against the feature, `_Supersedes:_`) — append-only; `kind: "lesson"` (1.41) records why a confirmed review finding happened: `cause` — one of `guidance-missing` · `guidance-wrong` · `example-copied` · `tool-friction` · `model-error`, required (`causeRequired` / `badCause`) — and `target`, a project path decided on its text before any fs call (`badTarget`), which must exist for `guidance-wrong` / `example-copied` (`targetGone`); `cause` / `target` on another kind → `lessonOnly`, nothing written. Its `_Cause:_` / `_Target:_` markers and `**Lesson:**` label are read only inside a lesson; it is open until a later entry supersedes it; neither a lesson nor an entry that only closes lessons is an ADR or a catalog row (`excluded` reasons `lesson` / `lesson-close`) |
| `spec_next_task` | The next task — the first open one whose `_Depends:_` are all done (`skipped` / `blocked` `[{number, waitsOn}]` when dependencies are in play; `next: null` + a note when none can start); `batch: true` → + the `[P]` tasks that can run beside it; `waves: true` → the execution waves of every open task + `cycles` + `blocked`; a code next task with a fast check set (`meta.fastCheck`) → `fastCheck` {check, command}; the plan not approved yet (1.42 — phase `tasks`, a change's change.md; never a spike) → `planApproved: false`, and with a task served `planNote` ("not to be implemented — show the plan and ask for its approval"; never for a bugfix's investigation task: it names `bug.md`, carries no `_Implements:_` / `_Makes green:_` / `_Verify:_`) — its own key, never `note`; nothing on an approved plan; +port (1.36): a task the `[PORT]` fence holds is never next — passed over, `gated: "port-order"` + `heldBy` [n]; none left to start while that anchor is ticked but not verified → `next: null` + a note naming its run; its `batch` never adds a task the fence holds |
| `spec_task_brief` | Self-contained brief for one task (ACs + tests resolved, design context, a Reuse section — the design's Reuse & Integration entries for the task and the source files next to its own —, scoped steering, decisions, project checks, `_Expect: fail_`, pipe warnings, its `_Depends:_` and where each stands, DoD); default = the next task by `spec_next_task`'s rule; `write: true` → `.specs/<feature>/.execution/`; `preflight: true` (size m / l or none, never a spike) → the critic's brief-mode pre-flight before the dispatch; `uiReview: true` (the same sizes, a +ui task) → the visual review against the design's reference (`references/ui-review.md`); a task that builds a view reads the design's `[UI]` sections whatever criterion it proves (1.37 — within the design budget, a section past it named); in a project with a design-system registry it also gets a **Design system** part — the registry's entry of each component the design names and (1.39) the registry's units table, its first rows within 400 characters, then how many more (a registry holding only the table gets the part too) — and `designSystem` {file, components, unknown, tokens, and with a units table `units` {`rows` [{props, units}], `more`} (1.39)}; an open code task with a fast check set → `fastCheck` {check, command, status} and its definition-of-done line (run it alone after each small edit); an open task at guard level `tests` → `protectedTests` (the feature's protected test files, a count) and its definition-of-done line (an existing test changes only when the task's `_Implements:_` names it); a +port task (1.36): `gated` / `gateError` / `heldBy` when the fence holds it (`done --run` runs nothing), `portRole` (`port` · `after`) + `differential` (the differential check's number) and the port rule in its DoD; (1.41) a **Reference examples** part — `.specs/steering/structure.md`'s `## Reference Examples` rows whose Applies-to glob matches the task's files (no glob: whose Copy file shares a target's folder; an Applies-to folder needs `/**`), at most 6 within 1,200 characters, a gone file named, never quoted; one file per Copy cell — two files are two rows (a cell naming several anyway is quoted as written, never judged; a note after the one path — `path (note)` or `path — note` — is no second file, whatever it names: the path is judged, the cell quoted as written; a `,` or `;` note makes the cell a list, which is never judged) — `examples` {file, quoted [{pattern, copy, appliesTo, `asWritten` on a list or annotated cell, or one whose path reading keeps a backtick}], gone, omitted, total}; a **Lessons** part — the feature's open lessons, newest first, at most 5 within 1,200 characters (never in its Decisions part too) — `lessons` {quoted, omitted}; with `write: true`, `refs.examples` {quoted, gone, total} and `refs.lessons` {quoted, omitted}; (1.42) the plan not approved yet → `planApproved: false` and, for an open task, `planNote` (as `spec_next_task`; kept with `write: true` — the brief's text is unchanged) |
| `spec_complete_task` | The only way to tick task N, with `evidence {command, exitCode, summary}` — a failed run is recorded and refuses the tick; a runnable `_Verify:_` counts as verified only with `{command, exitCode: 0}` of its `_Verify:_` command (a run of another command ticks it unverified: `command-mismatch`); an `_Expect: fail_` task needs a failing run (a pass → `unexpectedPass`; a run that never reached the test — exit 126/127/9009, a missing test file or module, a test file that doesn't parse — → `couldNotRun`); a passing run whose summary shows no test ran ("tests 0", go "[no tests to run]"…) → `couldNotRun: "no-tests"`, nothing recorded; a reported command with no letter or digit outside its `<…>` slots (the printed `--cmd "<the command you ran>"`, `…`) → refused whatever its exit code (`placeholderCmd`, which names the task's `done --run` line on a runnable `_Verify:_`, else `sh ./x` or its command written first), nothing recorded — never on `done --run` (1.44); a failed run of a task whose `_Expect:_` value is not `fail` names it (`unknownExpect`); a piped command → `pipeMasked`; every run stamped `observed` (true / false; `"cli"` for `done --run`) — with `meta.evidence: "observed"` an unobserved run leaves it unverified (`unobserved`); a task ticked before its `_Depends:_` → `waitsOn` + a note (never refused); +port (1.36): a task listed after a `[PORT]` anchor — the baseline, the differential check — that is not ticked AND verified is refused before anything is recorded (`gated: "port-order"`, `heldBy` [n]; never `waitsOn`); `undo: true` (+ `reason`) unticks it — its evidence turns stale (`staleBy: "undo"`, a re-tick needs a new run), `ticks[n]` dropped, `.state.json → unticks` {n, at, reason}; a tick at guard level `tests` records the task's exact `_Implements:_` test files (re-baselined at the task's FIRST tick only — a re-tick keeps the recorded hash, so finish names an edit made while it was open) and its `_Verify:_` test files in `protectedTests`; ticking a code task with a fast check set (`meta.fastCheck`) → `fastCheck` {check, status: clean · stale · failed · missing · unknown, runs, clean} — a note unless clean or unknown, never a refusal; `done --run` (1.41): its passing commands' METRIC lines → `metrics` [{name, value, text, unit, better, tolerance {amount, percent, text}} — each `text` the number as its line printed it, what the judge compares], stored on the run and never judged (+ `metricsMalformed` / `metricsLastMalformed`, `metricsDropped`); a tick while the plan is not approved (1.42) → `beforeApproval: true` and `planNote` (a bugfix's investigation task's tick: the `next` task's planNote, as `spec_next_task` gives it — none when that one is an investigation task too; never a refusal, never on an `alreadyDone` re-check) |
| `spec_append_tasks` | Converge: append new tasks under "Phase: Convergence" (existing tasks never renumbered; each task may carry `_Requirements:_`, `_Makes green:_`, `_Implements:_`, `_Verify:_`, `_Expect: fail_`, `_Size:_`, `_Depends:_`; unknown AC IDs, unplanned T-IDs, or a `depends` naming no task / closing a cycle refuse the call; `needsReapproval`) |
| `spec_finish` | Close a feature: blockers (incl. `suite-evidence` with project checks) + warnings + fresh checks + a merge summary from the spec chain; `evidence` records the project checks you ran; `write: true` on a ready feature records the drift baseline; a feature on its own branch: `branch` {name, base, commit}, a line in the merge summary, and the ready `message` names the two local options with it; code that repeats existing code (the duplicate detector over its `_Implements:_` files) is a warning, never a blocker — `duplicates` {existing, within, top: the 3 longest}; a +ui feature of a project with a design-system registry: `designSystem` {raw, registered, unregistered} — a warning for the raw colours / sizes in its view files when the registry holds tokens or names token files, and a READY written finish adds the design's New components to the registry (`registered`, each row with `_From: <feature>_`); with or without a registry (1.37), the warn-level UI checks of its view files nobody silenced: one warning, never a blocker, and `designSystem.uiChecks` {total, byRule, top: the first 3 — `rule`, `file`, `line`, `value`, limits: the report's} — also when a focus search left an outline removal unjudged (its warning: that count and the first place) — (without a registry `designSystem` holds no `raw` and empty `registered` / `unregistered`); guard level `tests`: the feature's protected tests hashed again — `protectedTests` {count, unexplained [{file, status: changed · deleted}], lifted [{file, by, at, reason}], accepted [{file, by, at, reason}] — this feature's accepts since its last finish}, a warning for a change no recorded hash and no lift in force explains (never a blocker; its line accepts the change) and a "Protected tests" block in the merge summary; a run of the check `guardian` (its JSON stdout as the evidence's `report`) is read into `suiteChecks[].guardian` {verdict: pass · blocked · incomplete · config · not-found · no-launcher · exit, blocking, own, top — the feature's files first; 1.41: `testIntegrity` {count, top ≤ 3: [{severity, rule, file, line, kind: test · suppression}]} — the new findings of dev-guardian's own test-integrity and (3.17+) suppressions checks below `--fail-on`: ONE warning, never a blocker, each labelled by its check}; 1.41: the METRIC lines of each project check's passing run (`finish --run` reads them; `recordedChecks[].metrics` counts them) → `metrics` [{check, name, value, text, unit, better, tolerance, verdict: new · within · improved · regressed · unjudged, why, loosened, delta, applied, reference: {feature, at, value, text, unit, better, tolerance} — the latest OTHER finish that recorded that (check, name)}] — one warning for a reading worse past a stated tolerance or a loosened line, never a blocker, and a `## Metrics` block in the merge summary; `metricsUnmeasured` — the design's Silent Regressions names no passing run printed as a readable METRIC line (a malformed line, or one past a reader bound, is not read — the run's note names it), said only once every check's latest run is `finish --run`'s; a ready written finish records them (`finished.metrics`, `baseline.metrics`); (1.41) a feature with a lesson: `lessons` {open [{id, title, cause, target, affects}], closed [{id, title, cause, target, closedBy}], unread} — the open ones are ONE warning, the last, never a blocker: `/spec-finish`'s one batched question, then one decision superseding them closes them; (1.45) dev-guardian 3.21's new deferral markers below the gate are the blocker `deferral-markers` (`suiteChecks[].guardian.deferrals` {count, top}), its personal-data findings W's (`kind: personal`); (1.46) with dev-guardian 3.22+, a finding below the gate from a pass its verdict declares (`diff_passes`) that dev-spec does not know yet is W's too, `kind` the pass's own name; `baseCheck` {status: behind · moved · same-tree · current, ref, tip, runTip, behind, conflicts, conflictsMore, unknown, upstream (1.46: {ref, beyond} \| null — the base's upstream commits neither the base nor the checked branch had, as of the last fetch)} — the base the checks ran on, measured by `finish --run`: one warning for behind / moved, and (1.46) one for an upstream ahead, never while moved — never a blocker, and a `Base:` line in the merge summary; (1.48) `waived` [{id, detail, reason, expires?}] — the blockers the user's forced execution approval waives (`deferral-markers`, a failed run's `suite-evidence`): not in `blockers`, named in the `message` |
| `spec_drift` | Implementing files of finished features changed / missing / now present since the finish baseline |
| `spec_stop_check` | The end-of-turn evidence gate for MCP-only clients (= the Stop hook, `stop-check --json`): `message` → `block` + `reason` when it claims done / verified while recently active features have unverified ticks (or project checks without a passing run); `why` otherwise; `agent: "spec-implementer"` checks the task report, `agent: "spec-simplifier"` the simplification report |
| `spec_log` | Git-linked evidence from `gitLog` — the `git log --name-only --relative` text the client passes (the server never runs git): the commits citing each task + the +tdd red-first check (= `log <f> - --json`); `max` = the window it was read with; a feature on its own branch (spec_status `branch`): `git log <branch.commit>..HEAD --name-only --relative`, as `dev-spec log` reads it — a fuller log is cut at that commit (`since`) |
| `spec_metrics` | Lead times, the execution time (1.46 — `executionTime` {hours, approximate?} \| null per feature: the tasks phase's first approval to the finish; the project's `aggregates.executionHours`), rework, forced and batch approvals, change requests, evidence pass rate, velocity, the fast check (`fastCheck` {check, runs, clean, cleanRate, ticks, ticksClean} per feature — the tasks ticked now, never an `unknown` tick; the project's `fastTicks` / `fastTicksClean`); the first pass (1.45 — `review` {source: "ledger", tasks, firstPass, rate, rounds, perTask, unreported} per feature, as the controller's ledger states it: the `Task N: review rounds R` line each tick read — `references/subagent-execution.md` §8 —; null with none, "no data", never 0; the project's `totals.firstPassRate` … `reviewUnreported`, `aggregates.firstPassRate`); reverts after a finish (1.45 — CLI only, from git: `reverts` {ref, rate {taken, finished, pct, atLeast} \| null + `reason`, `taken` [{feature, revert, finishedAgain}], `touched` — still finished, a later revert changed their files —, `truncated`, `shallow`}; a finished feature's own `touched`; over MCP or outside a repository `reverts: null` + `revertsNote`); the project's `friction` (1.41 — each project check's measured time against its `_Budget:_` line in steering/tech.md: {checks: [{check, budgetMs, runs, medianMs, minMs, maxMs, status}], invalid}, null with none — `references/verification.md` → The friction budget); the project's `agents` (1.42 — Claude Code only: what the plugin's agents cost, counted from their own transcripts by the observe hook into the git-ignored `.specs/.execution/agents.jsonl` — {dispatches, roles: {<agent>: {dispatches, turns, tools, tokens: {in, out, cacheRead, cacheWrite}, truncated, models}}}, one record per dispatch, never a time or a feature; null with none, an MCP-only host records none); the project's `measured` (1.41) [{check, name, unit, better, finishes, first, last, change, changePct, series ≤ 10, otherUnit?}] — each METRIC reading across the finishes that recorded it; `write: true` (with `name`) → `retro.md` (never overwritten — 1.41: its amendments section starts from the lessons); (1.41) `lessons` {total, open, byCause, unread} on a feature with one, and the project's over active AND archived folders + `unread` [{feature, id}] and `repeated` [{cause, target, features, lessons}] — one (cause, target) in two features or more, the target outside `.specs/` (a steering file never repeats) |
| `spec_export {format: "catalog"}` | The living catalog: every feature + AC (superseded ones marked), spikes, decisions, possible duplicate / conflicting criteria across active features (`crossAcs`); `write: true` → `.specs/SPECS.md` (AUTO-GENERATED) |
| `spec_export` | Stakeholder export: one offline, printable HTML (or `md`) document of a feature or the whole project (with a traceability-matrix section / per-feature counts) — without `write` a markdown `preview` (≤ 1,500 characters, `bytes`, `hint`; the whole document with `includeBody: true`); `format: "catalog"` / `"changelog"` → the living catalog / the release notes (their rows below); `format: "csv"` → the traceability matrix as RFC 4180 CSV (formula-safe, UTF-8 BOM, the AUTO-GENERATED marker as its last record); `format: "gherkin"` (1.16) → a Gherkin `.feature` per feature: one Scenario per current acceptance criterion (tags `@US-n.AC-m`, its planned `@T-xx`, the track markers), the EARS clauses as Given (WHILE / WHERE / IF) · When (WHEN) · Then (the SHALL response, verbatim) — a criterion that can't be split cleanly is one Then step with its whole text (`unsplit`); template and shipped-superseded criteria left out with a comment; PT / ES in Gherkin's own dialect (`# language: pt` / `es`); `format: "jira"` · `"linear"` (1.16) → a CSV for the tracker's importer (feature → stories → tasks by `[USn]`; Jira: Work item ID · Work type · Summary · Description · Status · Parent · Labels…; Linear: ID · Title · Description · Status · Estimate · Labels · Parent issue; the marker is the last header cell); `format: "adr"` (1.25) → the decision log as Architecture Decision Records: one MADR file per decision (front matter `status` accepted · superseded by ADR-NNNN and `date`, then Context and Problem Statement · Decision Outcome · Consequences · More Information — only the sections the log has text for, nothing invented; localized headings), `.specs/exports/adr/<feature>/NNNN-<title>.md` + `index.md` — the ADR number IS the decision's D-number (stable: a new decision never renumbers the others), discoveries left out (`excluded`), superseded ↔ supersedes linked, links back to the feature, its log entry and each `_Affects:_` reference; no `name` = every feature's (archived ones under `adr/_archive/`) + `adr/index.md`; without `write`: `documents` (+ `stale`), with it `written` · `unchanged` (a re-run writes nothing) · `removed` (the generated files no decision backs any more — never a hand-written one); `write: true` → `.specs/exports/` (`<feature>.rtm.csv` / `project.rtm.csv` for csv, `<feature>.feature`, `<feature>.<tracker>.csv` / `project.<tracker>.csv`, `adr/<feature>/…`) |
| `spec_export {format: "changelog"}` | Release notes from the specs (Added · Changed · Fixed) since `since` (default: the last written notes); `write: true` → `.specs/RELEASE-NOTES.md`; `milestone` → only that milestone's features (`since` defaults to `all`; `write` → `.specs/RELEASE-NOTES.<milestone>.md`, `meta.changelogAt` untouched) |
| `spec_add_track` | Escalate a feature to +tdd/+saas/+ai/+sec/+privacy/+dist/+api/+ui/+obs/+data/+port (additive, never overwrites); `remove: true` takes a track off without deleting files |
| `spec_feature` | archive (reversible) · restore · rename (deps follow) · flow (`design-first` / `requirements-first`) · remove (destructive — needs `confirm: true`) · 1.36 guard tests: `protect` (the test files present now join the feature's protected tests — add-only, never re-hashing one; one another feature lists joins with the hash that feature recorded; with `file` — an existing one read by its real path —: that file's lift ends; with `file` + `accept: true` + `reason` — the user's decision, like unprotect — its current content becomes the recorded one, its lift ends, an accept record keeps the reason; asked over MCP elicitation, a test rewritten while the question waits is refused, `changed-since-preview`) → `protectedTests` {at, via, count, added, truncated?}, `lifts` [{file, at, by, reason, active · revoked · accepted}], `unlifted`, `accepted` {file, at, by, reason, accepted, confirmed?} · `unprotect` (`file` + `reason` — one line, required; the user's decision: the approval guard asks or refuses an agent's call; a lift lasts until protect `file`) → `lifted` {file, at, by, reason, confirmed?}, `listed`; refusals carry `code` `file-required` · `reason-required` · `not-a-test` · `outside-project` |
| `spec_roadmap` | Multi-feature roadmap (%, blocked, cycles, velocity + ETA forecasts, cross-feature overlaps, needs attention); `write: true` → `.specs/ROADMAP.md` (+ `html: true`), `lang` = chrome language |
| `spec_roadmap_edit {kind: "depend"}` | Show / replace (`dependsOn`) / edit (`add`, `remove`) dependencies and `order` — existing features only, cycles rejected |
| `spec_roadmap_edit {kind: "milestone"}` | Milestones (`meta.milestones`): `add` (name, date YYYY-MM-DD, existing active features — an existing name is updated) · `rm` · `list`; each judged against its features' ETAs → `on-track` · `at-risk` (`eta-after-date` · `eta-unknown` · `no-features`) · `late` · `done`; ROADMAP.md shows a Milestones table and lists late / at-risk ones under Needs attention; rename / remove / archive (→ `archived`, restore puts it back) of a feature follow |
| `spec_roadmap_edit {kind: "backlog"}` | Planned-but-unspecced features (shown in ROADMAP.md) |
| `spec_scan` | Brownfield inventory: stack, frameworks, routes (method + path + file:line), tests, entrypoints, env var names, migrations |
| `spec_scan {coverage: true}` | Brownfield: share of code files named in any `_Implements:_` marker, per folder, + unmatched markers |
| `spec_scan {duplicates: true}` | Repeated code (1.28): windows of `minLines` (default 6, 4–100) code lines — comments, blank, brace-only and import lines left out, string contents kept — hashed across the project's source files (the scan's corpus; test files only with `tests: true`; generated, minified and > 512 KB files skipped). With `name`: the runs of the feature's `_Implements:_` files that repeat code elsewhere (`existing`) or inside the feature (`within`); without: the project's top duplicates. → `duplicates` [{kind, file, from, to, lines (code lines), also [{file, from, to}]}] (the 20 longest, `existing` first), `counts` {existing, within}, `total`, `scanned` {files, lines}, `skipped` {large, generated}, `truncated` (past 5,000 files; a feature's own files are always read); without `name`, when `.guardian/budgets.yml` sets `quality.duplication_pct`, `budget` {limit, measured — the project's duplicated share of its code lines, over, note} (dev-guardian measures with jscpd: close, not identical). Candidates for the review, never verdicts |
| `spec_scan {designSystem: true}` | The design-system registry `.specs/steering/design-system.md` against the code (1.35), read-only. Without `name`: `registry` {file, exists, components, tokens}, `found` {components, tokens — counts —, sources, libraries: what the code holds}, `missing` (components in the code the registry doesn't list — the CLI prints each as a row to paste), `pending` (components an unfinished feature's design declares New — its finish adds them), `stale` (rows naming a code file of the project that is gone — never a package, an alias, prose or `n/a`, a path without an extension, a root-level file, a path whose first folder is gone, nor a row that also names a file that is there), `newTokens` (tokens in the code the registry doesn't list), `newSources` / `newLibraries`, `drift` (1.38 — a registry token the code declares with another value in the same notation: `name`, `registry`, `code`, `source`, `kind` color · quantity; a name the code declares with two values or more is not compared), `gone` (1.38 — the `_Token sources:_` files that no longer exist), `unitsTable` (1.38 — the registry's units table read: `rows`, `unread`, `past`; null without one; its units column is the one whose header starts with Units, else — 1.39 — the first holding the word, `Allowed units`), `inSync` (the registry lists every component, token, token file and library the scan found — names: a token's value is `drift`'s, beside it, never in it, and `gone` and the units table never change it either; a token the code no longer declares is not reported; `pending` components are outside it — an unfinished feature adds them at its finish), `uiChecks` (1.38 — the project's UI checks, an inventory: `read` — the view files read —, `total`, `silenced`, `byRule`, `rules` {id: `level`, `files`, `file`, `line` — the first place}, `excused` (1.42 — the outline removals a focus style read elsewhere excused: {`outline-removed`: `count`, `files`, `file`, `line`}; never in `total` / `byRule` / `rules`; a count to check, not a finding), `facts` [{`code` no-reduced-motion — WCAG 2.3.3, said only when no view read was cut, taken back by a script's mention (1.39) —, `count`, `file`, `line`}], `limits` — its own, never the report's: `ui-files` (5,000 view files / 32 MB, with the outline removals it left unjudged: `count`, the first `file` / `line`), `view-size`, `line-length`, `tag-length` (with `count` and the first `file`), `motion-scripts` (1.39 — the fact's script search, 2,000 scripts / 8 MB: `read`, `bound` files · chars when one ended it, `count` and the first `file` of the scripts read only in part) —; counts, never a list, never a finish warning; the tool and the CLI ask for it, the engine's default runs none), and `deprecatedUses` (1.39 — only while the registry marks a row `_Deprecated:_`, a report: `rows` — each row the code holds a component file for, the rows still imported first, then those only rendered with no import, each group in the registry's order: `name`, `use` (its replacement as doctor names it), `paths` (its component files, the first 3 — a namesake's too) / `pathsTotal`, `files` (the files that still import it, the first 3 by path) / `filesTotal`, `unbound` (the .mdx / .vue files that render it with no import) and `unboundAt` (the first) —, `rowsTotal`, `unlocated` (the rows whose name no component file the scan reads gives — a .tsx / .jsx / .js / .vue / .svelte / .astro file or a component folder's index, the one the row's path names when several give it to different files: a library's, an Angular or a Blade one) / `unlocatedTotal`, `read` (the files it read), `limits` — its own: `files` and `component-files` (the report's cuts, repeated here), `usage-files` (the project's files read for what they import, 5,000 / 32 MB: `read`), `deprecated-follow` (the re-exports followed, 2,000 files / 8 MB / 100,000 steps: `read`, `chars`, `count`) —, `note` (localized: what it does not see — no import found is not unused); never the report's `limits`, `truncated` or `inSync`). With `name`: the feature's `[UI] Design System Usage` rows against the registry (`feature`, `usage`, `problems` — doctor's `ui-design-system` findings), the raw values in its view / style files (`raw`: `file`, `line`, `kind` color · size · font · motion, `value`, and `token` — the scale's token the value IS, a colour in any notation — or `near` {`token`, `delta`}, a colour close to one: a hint; `counts` {`color`, `size`, `font` / `motion` — only when the scale holds such a token}, `total`; 1.38 `groups` — the values read twice or more: `kind`, `value`, `count`, `files`, `at`, `token` / `near` —, `groupsTotal`; `units` — the declarations off the registry's units table (1.39: a negative length too, `-8px`, and a Tailwind arbitrary size in any unit, `text-[2vw]`): `findings` [{`file`, `line`, `property`, `value`, `unit`, `allowed`}], `total`, `byProperty`; null without a table), its `viewFiles`, its `newComponents` (name, path, registered), and its UI checks (1.37) — `uiChecks` {findings (`rule`: zoom-disabled · img-no-alt · outline-removed · click-no-keyboard · paste-blocked · font-size-viewport, `level` warn; transition-all, `level` report — `file`, `line`, `value`), `total`, `byRule`, `silenced` (a `ui-check-off: <rule>` comment), `off` / `offIgnored` (1.38 — only when design-system.md's `_UI checks off: <rule-id> (reason)_` holds an entry, the inventory's too: [{`rule`, `reason`, `count` — the findings it hid}] · [{`entry`, `why` no-reason · unknown-rule · unreadable · past-bound, `read`}]), `limits` (`view-files`; with `count` and the first `file`: `view-size`, `line-length`, `tag-length`, `file-findings`; `focus-sheets`, `focus-chars` — with the outline removals they left unjudged: `count`, the first `file` / `line`, focus-chars' `sheet`, `chars` — the bound — and `alone`)}. `missing`, `pending`, `stale`, `newTokens`, `drift`, `raw`, `groups`, `units.findings` and `uiChecks.findings` hold their first 50, with a total beside each (`missingTotal`, `pendingTotal`, `staleTotal`, `newTokensTotal`, `driftTotal`, `total`, `groupsTotal`). Both shapes carry `scanned` {files}, `limits` — the bounds that CUT what was read (one that cut nothing is not said), `[{code, read, file?}]`: `files` (the walk's 20,000) · `token-files` (20 sources) · `token-candidates` (100 files named like a token file read to find them) · `file-size` (a token file longer than 256K characters: `file`, the first one) — these four in both shapes — · `tokens` (1,000) · `registry-rows` (500) · `component-files` (1,000 component files / 4 MB read for the further components they export, 500 names a file) · `workspace-manifests` (100 workspace `package.json` files, a bound of the workspace patterns, or what is declared and not followed — a pattern, a `rush.json` that is no JSON, a third level of nested workspaces — `read`: the manifests read, 0 too) — the project's — · `view-files` (200, a feature's; its report also has `viewFiles`) · `font-values` / `motion-values` (1.38, a feature's — a file's first 200 font stacks / motion values: `file`, the first it cut) — and `truncated` (one cut something: the report is then never `inSync`); both end in `breakpoints` (1.38 — the widths the visual review captures: `widths` — at most 6, 320 first —, `from` ui.md · code · default (ui.md: its `- Breakpoints:` line up to the first `·` no length follows — 1.39: a no-break space after the `·` continues the list as a blank does; the stub's `[…]` slot is not read, but widths written inside the brackets that open the value are, and any other bracket is an aside; code: Tailwind 4's `--breakpoint-*` in a top-level `@theme`, and — 1.39 — a top-level Sass map whose name ends in `breakpoints`, `$grid-breakpoints`, in a .scss sheet the scan reads, a plain assignment over a `!default` one, `map-merge` or a variable unread; and — 1.40 — only when neither gives a width, the width edges of a top-level `@custom-media` rule, `(max-width: 767px)` is 768, a rule it cannot read unread), `partial` — a Tailwind 4 theme that keeps Tailwind's own five, or (1.40) an `@custom-media` alias list: the source's widths first, then (1.39) the default set fills the places left, 768 · 1024 · 1440 · 390 —, `at` — the source's first place —, `unread` — the first 5 values not read, with their place —, `unreadTotal`, `limits` — its own, never the report's: `breakpoint-widths` (the source's own widths past 6 — never a default one), `breakpoint-line`). What the scan reads and what it doesn't: `references/ui-code-scan.md`. CLI: `dev-spec design-system [feature]` |
| `spec_upgrade` | After a plugin update: audit every active feature against the current rules (status, doctor fails/warns, pending gates, changed since approval, approvals without history, unverified tasks, drift, next step, `review` critic / converge / none, grouped blocked · attention · ok; `guardianOffer` when dev-guardian is installed or `.guardian/` exists and no check runs its gate); `apply: true` saves inferred tracks, seeds pre-1.13 approval baselines (`.history/`), completes `.specs/.gitignore`, stamps `roadmap.json → meta.specVersion` and writes `.specs/UPGRADE.md`; (1.46) with the approval guard on, the guards' record keeps the full revocations made before 1.46 (`migrations.revocationsKept`) — never edits an artifact, approves or ticks |

### `spec_doctor` checks (stable ids)

Each check is pass / warn / fail; `readyToAdvance` means no fail anywhere (a later phase's included); `nextGate`
{phase, ready, failing, missingRoles} is the next approval's own checks — fix what it refuses (the approval itself also
refuses `phase-order`: an earlier phase changed since its approval).

- **Fail when broken:** `requirements` (missing) · `ears` (a criterion without a modal verb, requirements.md
  defining an AC ID that no linted criterion carries — an AC is linted as a list item, heading or line led by its ID, `[ID]` /
  `(ID)` too, or a table row under an Acceptance Criteria heading — or criteria with no `US-n.AC-m` ID — a bare `AC-1` is none) · `clarifications` (open
  `[NEEDS CLARIFICATION]`) · `ac-uniqueness` (an AC ID defined twice — a list or checkbox item, a heading, a table row or a
  line led by it; compared by number, `US-1.AC-01` = `US-1.AC-1`) · `placeholders` (template text in the current or an earlier phase's
  artifact; a later phase's only warns) · `design` (missing) · `saas-sections` / `ai-sections` / `sec-sections` /
  `privacy-sections` / `dist-sections` / `api-sections` / `ui-sections` / `obs-sections` / `data-sections` / `port-sections` / `<pack>-sections` (an active track's mandatory design section missing, empty, still holding its `> **TODO**`
  sentinel, holding only a placeholder word or mark — TBD, TODO, …, `-`, "Pending" — or — 1.21 — nothing but the template's guidance line (a warn on a design approved before); a sized feature: an
  extended section may be absent at size s or answered `n/a — <reason of 4+ words>`, a section another active track covers counts) ·
  `change-scope` (a change: 1–3 criteria, 1–3 tasks, core only) · `traceability` (every gap kind with its IDs; the kinds a later phase's still-template file would cause
  are deferred as a warn; a warn too for modal criteria with no ID beside US-n.AC-m ones — `untracedCriteria`) · `task-deps` (only when some task declares `_Depends:_`: a value that is no task number, a
  number no active task carries, a self-dependency, a cycle — the tasks approval refuses on it) · `verify-control` (1.25.1: a
  `_Verify:_` or a stored project check holding a control character — an escape sequence, a lone carriage return — named with
  it escaped: a terminal would show another command than the one that runs; `done --run` / `finish --run` run nothing) · `port-verify` (1.36, +port at size m / l: the
  baseline task and the differential check, each with a runnable `_Verify:_`, and no task listed before the baseline — the tasks approval refuses
  without them; a warn at s / no size, and for a `_Depends:_` that never reaches the baseline or a differential check's heading where no task cites a
  `[PORT]` criterion — references/port-patterns.md) · bugfix `root-cause` ·
  spike `spike` (spike.md missing) / `question` / `decision` · `merge-conflicts` (a `mergeConflicts` list the git merge driver left in the feature's
  `.state.json` or in `roadmap.json` — pick each value, delete the list) · `state` (the feature's `.state.json` is not
  valid JSON or has the wrong shape — next_action's one step is to repair it, spec_finish blocks on it) · `roadmap`
  (`.specs/roadmap.json` is not valid JSON — e.g. a text merge's conflict markers — or has the wrong shape: the approval
  roles and project checks it holds can't be read, so approve / revoke / the fast-forward refuse (code `roadmap-invalid`),
  spec_finish blocks on `roadmap` and next_action's one step is to repair it — every doctor reports it).
- **Warn:** `port-recheck` (1.36, +port: the differential check last passed before a task listed after it was ticked — run it
  again, `done <f> <n> --run`; spec_finish blocks on it) · `port-fence` (1.36: a task ticked before the [PORT] task it waits for had
  passed — a task moved, +port off and on, a checkbox edited by hand) · `guard-floor` (1.46 — the repository's record,
  `.git/.specs/roadmap.json`, holds a guard setting stricter than `.specs/roadmap.json` — a restored or edited file: the guards act on
  the record's; each row names the `init` line that lowers it, the user's own — or the record can't be read: the approval guard reads
  ask at least) · `revoked-restored` (1.46 — `.state.json` holds an approval older than a revocation the record kept: an older file
  restored; the phase reads as revoked — approve it again if it still holds) · `observed-unguarded` (1.25.1 — `meta.evidence` is `observed` while `meta.approvalGuard` is off: one line appended to an
  `.execution/observed.jsonl` forges an observed run, which only the approval guard asks about or refuses) · `fast-check` (1.36 —
  `meta.fastCheck` names no project check, dev-guardian's gate or a command that rewrites files: no fast check runs) ·
  `protected-tests` (1.36 — guard tests, a feature with approved, open tasks: no protected-tests snapshot — its tasks were approved
  before the level was set; `feature protect <f>` takes one —, a snapshot cut at its 2,000-file cap, or `meta.approvalGuard` off:
  the list lives in `.state.json`, which only the approval guard keeps agents from editing; any feature with a finish recorded,
  open tasks or not: a lift of its own recorded before that finish and still in force — end it, `feature protect <f> <file>`, or
  accept the content, `--accept --reason "…"`) ·
  `steering` (core files missing, or files still holding template placeholders) · `specs-links` (1.41.1 — each link below
  `.specs/` — a linked feature folder, `steering/`, `_archive/`, a symlinked spec file — that dev-spec reads as absent and never
  writes through, named, never what it points at; replace it with a plain folder or file) · `success-criteria` ·
  `priorities` · `mermaid` (no mermaid code block outside comments, or only the template's own diagram) ·
  `constitution-check` (a `## Constitution Check` section with written content — the design gate's reader; a mention in a
  comment or a "TBD" is none) · `design-tradeoffs` (the design's Alternatives & Trade-offs missing,
  empty, still the template, or fewer than 2 options) · `design-risks` (its Risks section missing, empty or still the
  template) · `design-reuse` (its Reuse & Integration section missing, empty or still the template — a brownfield
  feature's filled `integration-plan.md` → Integration Points counts; the three warn, a bugfix and a spike are exempt, and
  a design approved before the check existed — 1.17 for the first two, 1.19 for reuse — is never flagged; 1.28: for a
  plain feature of size **m / l** `design-reuse` FAILS and the design approval refuses it — forceable with the user's
  consent; a design approved before 1.28 keeps the warning and `spec_upgrade` lists it, attention `design-reuse`) ·
  `design-silent-regressions` (1.41 — a plain feature of size **m / l** only: its Silent Regressions section missing, empty or
  still the template — one row per METRIC line a project check prints, or "None — why"; a warn, never a refusal nor an
  upgrade to-do; a design approved before 1.41 is not asked) ·
  `ui-design-system` (1.35 — a +ui feature's `[UI] Design System Usage` rows, `Kind | Component | Why`, against the registry
  `.specs/steering/design-system.md`: a Reuse / Extend row naming a component the registry doesn't list, a New row already
  listed (unless that row says `_From: <this feature>_`), one whose name is a listed one's with an affix or an edit away, or
  one without a reason; a section with no row to check; no registry yet, or one that lists no component and declares no library that is one (a
  `package.json` dependency, a scoped package) — a warn that says how to create or fill it. A warn, and for
  a plain feature of size **m / l** a FAIL the design approval refuses; a design approved before 1.35 is never flagged, and
  one approved under the check and unchanged since only warns when the registry changes afterwards;
  `references/ui-design-patterns.md` → The registry) ·
  `ui-deprecated` (1.37 — a Reuse / Extend row naming a component the registry marks `_Deprecated: use X_`, naming its
  replacement; silent when the row's notes name that replacement in the registry's letter case; a New row is not asked. A
  warn only — never a fail, never an approval check —, run while the registry holds such a row and never on a finished
  feature; `spec_upgrade` lists it) ·
  `ui-states` (1.38 — a +ui feature's `[UI] UI States` matrix, the scaffold's table recognised by its `Announced · focus`
  header cell in any language (looked for in a header's first 64 cells — 1.39: past them the table is none, the detail naming that bound), every such table of the section: a listed state with no row, or a view column — between `State` and that cell — whose cell says neither what the
  user sees nor `n/a — <why, 4+ words>` (an n/a alone among a row's view cells answers its row); the a11y column and the
  ones after it are not judged, a matrix in prose is not checked. A warn at size m / l and with no size, a note at s — never a fail, never an approval check, never on a finished
  feature; `spec_upgrade` lists it, an advisory warn) ·
  `reference-examples` (1.41 — project-level, like `steering`: `.specs/steering/structure.md`'s `## Reference Examples` table —
  Pattern · Copy · Applies to, PT Exemplos de Referência, ES Ejemplos de Referencia —: a Copy file that is gone, a project path
  with an extension whose first folder is there (the first 6 named; a cell naming several files is never judged), or rows past
  the first 30 not read; a pass that says a section without a table is not read; no entry without the section. Never a fail,
  never an approval check; lean and full agree; read once per call; `spec_upgrade` lists it, never as an attention item) ·
  `critical-flows` (1.33 — a plain feature whose spec names a critical flow, stock / a coupon / a balance / a booking / a
  payment…, while neither the requirements nor the design state the database rule for two identical requests at once nor a
  `## Critical flows` section — a read-only flow answers it with one line there; not with +dist / +api unless size s leaves
  their owning section out, never a bugfix, a spike or a change; `references/critical-flows.md`) ·
  `critical-flow-tests` (1.33 — the same feature's test plan — its own rows, never the scaffold's — has no row for the same
  request twice / two at once (a bare retry is no repetition), or — when
  the spec is about users' own data — none for another user's access; both warn, and an approval made before 1.33 is never
  flagged) · `exposed-surface` (1.62 — a designed plain feature without +sec whose spec opens a login, a record read
  by its id, an admin area, an upload, an address someone types or a shared link and never says what the wrong caller gets;
  each is closed by its own answer, best a criterion, or all by a `## Exposed surface` section; a warn, and a design approved
  before 1.62 is never flagged; `references/exposed-surface.md`) · `test-plan` / `eval-plan` · `secondary-trace` (EC / NFR / SC) ·
  `supersedes` (`_Supersedes:_` references that resolve to nothing) · `tests-in-code` (+tdd: T-IDs made green by done
  tasks that no test file names) · `verification` (ticked tasks without passing evidence, with the reason — `unobserved`
  too under `meta.evidence: "observed"`) ·
  `red-green` (+tdd: T-IDs made green with no recorded red run of an `_Expect: fail_` task) · `suite-evidence`
  (project checks without a passing run since the last task activity — or run before the implementing files changed —
  once every task is done) · `duplicate-tasks` · `unread-tasks` (checkbox lines the task scanner does not read as tasks —
  an ordered-list `1. [ ] text`, an unnumbered `- [ ] text` outside every task, one in an indented code block) · `verify-pipes` (a `_Verify:_` that pipes) · `malformed-markers`
  (text on a task line shaped like a marker that yields none — `**Verify:** …`, a bare `Verify:`, an empty `_Verify:_` with
  its value written after it — so nothing runs or is
  traced) · `verify-suspicious` (a `_Verify:_` value that looks garbled: it starts with `_` / `*`, holds a code span inside
  it, or has a quote with no partner) · `expect-value` (an `_Expect:_` value other than `fail` — `failure`, `red`: the task
  stays must-pass) · `evidence-moved` (a run recorded under a task number whose task was renumbered — `#1 → #2`: neither
  task reads it; record the moved task's own run) · `outside-code-artifacts` (+tdd: a test planned outside test code — `load-test.md`, an eval set — whose
  artifact is still the scaffold once a done task makes it green or every task is done; `spec_finish` repeats it as a
  warning) · `integration-plan` (brownfield template unfilled) · bugfix
  `reproduction` · `changed-since-approval` (names the `spec_impact` phases to diff) · `decision-affects` (phantom
  `_Affects:_`) · `decision-affects-approved` (a decision recorded after the approval of what it affects) ·
  `cross-feature-overlap` (another active feature's open tasks plan the same files) · `cross-feature-acs` (a criterion
  that reads like another active feature's, or may contradict it: SHALL vs SHALL NOT, different numbers) ·
  `steering-changed-since-approval` (a steering file that governed the requirements / design approval changed or was
  removed since — `steeringChanged`; approvals before 1.16 never) · `glossary` (words the glossary says to avoid, used in
  requirements.md / design.md) · spike `timebox` (past its date with no decision) · `waiver-expired` (a forced approval still standing whose
  waiver's `expires` date has passed) · `track-pack-missing` (a project track pack the feature uses is gone — its
  `.specs/tracks/<name>/` folder deleted, the pack now invalid, or its name or marker now a built-in track's: that track is
  inactive for the feature until the pack is back — `dev-spec tracks check` says why).
- **`approval-gates`** — pending phases (every phase whose artifact exists, a bugfix's `design` on `bug.md`, Phase 4
  `tests` on +tdd / +ai once its plan exists or was approved — again once its sign-off no longer covers the plan: a T-ID
  planned since, or a plan re-approved with other content —, a phase still missing a role's sign-off), forced approvals with their
  failing checks, and what the next gate's checks refuse (`nextGate {phase, ready, failing, missingRoles}`; `unreadable` when its
  file is there but can't be read).

## MCP prompts and resources (other MCP clients)

Besides the tools, the server advertises **prompts**, **resources** and **completions** (`capabilities: {tools, prompts,
resources, completions}`, none of them `listChanged`), so a client that is not Claude Code still gets the plugin's commands
and can read the specs:

- **Prompts** — one per `commands/*.md`, read at runtime: name = the file name (`spec-doctor`, `spec-finish`…),
  description = its front-matter description, one optional `args` argument (from `argument-hint`). `prompts/get` returns
  the command's body with `$ARGUMENTS` replaced, after one line telling an agent without the dev-spec-driven skill to
  follow `AGENTS.md` and where `references/` lives. In MCP clients they show up as slash commands.
  **In Claude Code** the plugin's own slash commands are these files, so `mcp/servers.json` sets
  `SPEC_MCP_PROMPTS=off` for the plugin's server (no duplicate `/mcp__…` entries); the resources stay.
- **Resources** — read-only, confined to `.specs/`: `specs://roadmap` (ROADMAP.md, else rendered from roadmap.json),
  `specs://catalog` (SPECS.md), `specs://steering/<file>`, and `specs://feature/<slug>/<artifact>` for the allowlisted
  artifacts of each active feature (classification, requirements, design, test-plan, eval-plan, load-test, tasks, bug,
  quickstart, checklist, integration-plan, retro, spike, decisions, change). Templates: `specs://feature/{slug}/{artifact}`,
  `specs://steering/{file}`. The list comes in pages of 500 (`nextCursor` while there are more); `..`, absolute paths,
  other schemes and links out of `.specs/` are refused.
- **The project** — `SPEC_PROJECT_DIR`, else `CLAUDE_PROJECT_DIR`; else, when the client declares MCP `roots` (VS Code
  does), its first local `file://` root; else the server's working directory. A tool's own `projectDir` always wins.
  No default project (1.45.1) when the host left the plugin's `${CLAUDE_PROJECT_DIR}` unexpanded (Claude Desktop) or that
  folder is a filesystem root, the home or the system folder — unless the working directory sits in a dev-spec project
  elsewhere: a call without an absolute `projectDir` is then refused `project-unknown` (ask the user for the folder), a
  resource read and a completion answer the same, and the resource list is empty. In Claude Desktop pass `projectDir` on
  every call, or set `SPEC_PROJECT_DIR` in a hand-written config's `env`.
- **Completions** (`completion/complete`, 1.16) — a prompt whose argument names a feature (`[feature name]`, `[feature] …`)
  completes its first word to the active features' slugs; `specs://feature/{slug}/{artifact}` completes `{slug}` and
  `{artifact}` (the artifacts the feature in `context.arguments.slug` has, else every allowlisted one) and
  `specs://steering/{file}` completes `{file}` — prefix matches first, then substring matches, at most 100 values (`total`,
  `hasMore`). An unknown prompt, template or argument name is `-32602`; with `SPEC_MCP_PROMPTS=off` a `ref/prompt` is too.
- **Tool annotations** (1.16) — every tool carries MCP `annotations`: `readOnlyHint: true` only for the tools no
  argument can make write (status, doctor, trace, ears, classify, list, next task / action, clarify, scan, coverage,
  drift), `destructiveHint: true` only on `spec_feature` (remove), `idempotentHint` where a repeat changes nothing more,
  `openWorldHint: false` everywhere. Hints only — the engine enforces its own rules.
- **CLI parity:** `dev-spec prompts` lists them; `dev-spec prompts <name> [--args "…"]` prints one rendered as
  `prompts/get` returns it.

## CLI (`dev-spec`, same engine, same behaviour)

`node cli/dev-spec.js <command>` from the plugin clone (or `dev-spec` on PATH — only after `npm link`; a plugin install
has none). `dev-spec …` below is the CLI's NAME: a line you hand the user is the runnable one the tools print, `node
"<clone>/cli/dev-spec.js" …` with the path resolved (1.21 — every engine, hook and tool message prints it that way;
the command files write `node "${CLAUDE_PLUGIN_ROOT}/cli/dev-spec.js" …`; a committed file — ROADMAP.md, SPECS.md,
UPGRADE.md, the exports, retro.md — keeps `dev-spec`, never a machine path). `--json` prints the structured
result — a refused operation too (`{ok: false, error, …}` on stdout, exit 1, as the MCP tool returns it), and a usage
error or an unexpected failure (`{ok: false, error[, code]}`); human output is localized. The project: `--project <dir>`
(an existing folder — only `init` creates one) > `SPEC_PROJECT_DIR` > `CLAUDE_PROJECT_DIR` > the nearest folder at or above
the working one that holds a dev-spec `.specs/` (run from a subfolder, the CLI works in the project above) > the working
folder; the MCP server resolves its default the same way. A `SPEC_PROJECT_DIR` / `CLAUDE_PROJECT_DIR` that chose the project
is checked like `--project` (a missing folder — `init` aside — or a file is refused, naming the variable), and a project's own
`.specs/` folder is never taken for the project. A path argument (`scan`, `ears`, `import`) is relative to the
project when it was named, else to the working folder. Each command takes its own options and arguments — another option,
one argument too many, or a single-value flag given twice (only `--add` / `--rm`, `--check`, `--req` / `--implements` /
`--makes-green` / `--depends` and `--affects` / `--supersedes` repeat) is a usage error; `<command> --help` (or `-h`, or
`help <command>`) prints that command's part of the help and its options. `version` (or `--version` / `-V`)
prints the version, the CLI's path, the engine it runs on (its modules, or the bundle — and why a requested bundle was
skipped), the project, which input chose it and its language. A reader that closes the output early (`| head`) ends it
quietly. Switches take `--x` or `--x=true|false`
(any other value is an error) — so do the eval harness's (`--dry-run`, `--set-baseline`, `--require-live`, `--without-prompt`), which
`evals` forwards wherever they stand (an unknown one is refused, exit 2; `evals --help` prints its usage). `doctor` (FAIL), `trace` (gaps), `ears` (errors) and `drift` (drift, a stale baseline or an
unreadable state) exit 1, so they are scriptable; so do `templates check` (an error), `finish` (not ready),
`decide` (an unknown `_Affects:_`) and `stop-check` (the turn would be sent back); `upgrade` exits 0 with its report,
1 only on an error.

```
classify "<description>" [--name n] [--explain]
init [tracks...] [--lang] [--guard on|off|scope|tests] [--stop-check on|off] [--check name="cmd" …] [--roles phase=role+role,… | none]
     [--evidence reported|observed] [--approval-guard off|ask|deny] [--fast-check <check>|off] [--review-models a,b[,c]|diverse|off]
steering <file> [--lang]                 templates [list|init|check] [artifact] [--lang]
tracks [list|init <name>|check] [name] [--lang]
signals [list | set <track> <word> off|weak|strong | forget <track> <word>] [--lang]
create "<name>" [tracks...] [--summary] [--kind feature|bugfix|spike|change] [--size xs|s|m|l] [--lang] [--brownfield] [--flow design-first]
       [--branch [<name>]]               (bugfix / spike take --branch too)
bugfix "<name>" [--summary]              spike "<name>" [--question "…"] [--timebox YYYY-MM-DD|3d]
import <kiro|spec-kit|openspec|plan|execplan|bmad|fluidplan> <path> [--name n] [--lang] [--tracks …] [--dry-run]
import <plan|execplan|fluidplan> - | --text "<markdown>"   (the document from stdin / inline — a plan outside the project)
import <kiro-steering|cursor-rules> [path] [--dry-run]   (Kiro steering / Cursor rules → .specs/steering/; never over a file)
list · status [feature]                  doctor <feature> · clarify <feature>
ears <feature|path> | --text "…" | -     trace <feature> [--code] [--matrix | --csv]
next <feature> [--batch] [--max N] [--waves]    brief <feature> [n] [--write] [--include-brief]
done <feature> <n> [--run [--shell bash|pwsh] [--timeout <s>] | --evidence "…" --exit N --cmd "…"]
approve <feature> <phase> [--by NAME] [--role ROLE] [--force [--reason "…"] [--expires YYYY-MM-DD|Nd]]
approve <feature> <phase> --revoke [--reason "…"]     undone <feature> <n> [--reason "…"]
approve <feature> --through <phase> [--role ROLE] [--force]
impact <feature> [--phase requirements|design|test-plan|eval-plan|tasks] [--reopen]    impact [feature] --phase steering
decide <feature> --title "…" --decision "…" [--context "…"] [--consequences "…"] [--affects ids,…] [--supersedes D-n] [--discovery]
next-action|na <feature>                 finish <feature> [--write] [--include-body] [--run [--shell bash|pwsh] [--timeout <s>]]
append-tasks <feature> --task "…" [--req ids] [--implements paths] [--verify "cmd"] [--makes-green T-01,…] [--expect-fail]
             [--size XS|S|M|L|XL] [--depends 3,5] [--story US1|shared] [--parallel] [--heading "…"]
metrics [feature] [--write]              catalog [--write] · drift [feature] · upgrade [--apply]
export [feature] [--md | --csv | --gherkin | --adr | --tracker jira|linear] [--write]
changelog [--since <ISO date|last|all>] [--milestone <name>] [--write]
release [version] [--since <YYYY-MM-DD>] [--write]                   (the client's report of a version — references/release-and-demo.md)
demo <steps.json> [--out <folder> | --release <version>] [--playwright <folder>] [--remote] [--show]
buttons <url> [--steps <file.json>] [--out <folder>] [--max N] [--timeout <s>] [--playwright <folder>] [--allow-writes] [--remote] [--show]
test-review [--suite <name>] [--only <test file>] [--minutes N] [--workers N] [--args "…"] [--with <file or folder>] [--trust-crates] [--out <report.md>] [--keep | --clear]
comment <feature> [phase] | --file <path.md> [--timeout <s>] [--no-open]   (BROWSER=none: never open one)
milestone [add <name> <YYYY-MM-DD> <features…> | rm <name> | list]
log <feature> [--max N] [-]              stop-check [--message "…" | -] [--agent <type>]
add-track <feature> <track...> [--remove]
feature <remove|archive|rename|restore> <name> [new] [--yes]     feature flow <name> <requirements-first|design-first>
feature protect <name> [<file>|--file <f>] [--accept --reason "…"]   (guard tests)
feature unprotect <name> <file>|--file <f> --reason "…"   (guard tests)
roadmap [--write] [--html] [--lang]      depend <feature> [deps...] [--add x] [--rm x] [--clear] [--order N]
backlog [add|rm|remove <name> [note]]    scan [path] [--cap N] · coverage · dupes [feature] [--min-lines N] [--tests]
design-system [feature]
evals <feature> [--dry-run ...]          mcp-config [client] · rules <cursor|windsurf|copilot|gemini|agents>
prompts [name] [--args "…"]              statusline [--print-config]
merge-state --install | --uninstall | --check [--project <dir>]     merge-state <base> <ours> <theirs> [<path>]   (git's merge driver)
bundle [--out <file.js>] [--force]       version (or --version / -V)
completion <powershell|bash|zsh|fish>    (the shell's completion script on stdout — INSTALL.md → Shell completion)
```

**A feature on its own git branch (1.25 — `create --branch [<name>]`, `spec_create {branch}`).** The default name is
`feature/<slug>` (`fix/<slug>` for a bugfix, `spike/<slug>` for a spike); a name given is validated (git's rules, and only
letters, digits, `.` `_` `+` `-` `/` — the command is handed out unquoted) before anything is written. The CLI reads git
first (inside a work tree? the branch HEAD names and its commit — the base), the engine records `.state.json → branch`
{name, base, commit, at}, then the CLI runs `git switch -c <name>`. Never onto a branch that already exists: one of that
name is not recorded and not switched to (pick another name). Outside a repository, with the name taken, git missing or
`git switch` failing, the feature is created all the same and **the exit code is 1** (the record stays when git failed —
the line names the command to run); 0 once you are on the feature's branch. Put tracks before `--branch` (`create x tdd
--branch`) — `--branch tdd` is refused as ambiguous; `--branch=<name>` always names it. A re-run keeps the recorded branch
and switches onto it. Over MCP the server only records it and returns `branch.command` — the agent runs it. The readers:
`status` (the branch, where HEAD is), `next-action` (switch first when HEAD is elsewhere), `finish` (the merge summary
and the two local options name it), `log` (only the commits since the recorded base commit — `<commit>..HEAD`).

**Shell completion.** `completion <shell>` prints a script for PowerShell (5.1 and 7), bash, zsh or fish — built from the
CLI's own tables (each command's flags, the values known for a flag or an argument: languages, tracks, phases, flows,
sizes, import formats…), so a new command, flag or value completes without touching it. Feature names come from the
project's `.specs/` on Tab through a hidden `__complete features|archived [--project <dir>]` that never loads the engine
(about Node's startup). Without a `dev-spec` on PATH the script also defines `dev-spec` (running this CLI with `node`); in a
plugin's versioned folder it follows a plugin update to the newest installed version — save it again for the new commands
and flags. Install lines: `completion --help` and INSTALL.md.

**Teams — git's merge driver for the spec state.** `merge-state --install` writes `.gitattributes` (commit it) and this
clone's git config (`merge.dev-spec-state.driver`; every teammate runs it once). Git then runs `merge-state %O %A %B %P` on
`.specs/**/.state.json` and `.specs/roadmap.json` whenever both branches changed one: approvals, ticks, evidence (the
latest run per task, histories merged), the approval history, change requests, sign-offs, backlog, dependencies,
milestones and checks of both branches are united — a revocation wins over an older approval, and a run one branch made
before the other branch reopened (spec_impact --reopen) or unticked that task is stale in the result (a new run is needed). A
real conflict (a setting both branches changed differently, e.g. `meta.lang`, or dependencies whose edges from the two
branches close a cycle — ours is kept at the edge that closes it) exits 1 and stays valid JSON: ours is kept, the file lists each one
under `mergeConflicts` (base / ours / theirs) and `spec_doctor` fails `merge-conflicts` until you pick the values and
delete the list. `ROADMAP.md` / `SPECS.md` keep ours (regenerated on the next write). `--uninstall` removes both.
**Re-run `merge-state --install` after each plugin update:** the git config names the CLI by its path, and a plugin update
moves the versioned plugin folder — a driver whose script is gone makes git report a conflict and keep only ours (a
`git add` then drops theirs). `merge-state --check` (read-only) exits 1 when the configured driver runs another or a
missing script, or when `.gitattributes` names the driver and the clone has none; the SessionStart hook adds one line
while it points at a missing script or another copy.

**Approvals over MCP (other clients).** With `meta.approvalGuard` `ask` / `deny`, the MCP server itself guards an agent's
`spec_approve` (approve, revoke, fast-forward, force), `spec_feature` remove, unprotect (a protected test's lift) and protect
`{accept: true}` (a protected test's content accepted), and a `spec_init` that lowers a protection:
a client that supports MCP **elicitation** gets an `elicitation/create` question for its user (the action, the gate —
forced checks, the waiver —, an Approve box and a note); only an explicit approve records it, with `confirmed {via:
"elicitation", at, note}`, and only the version the question showed — an artifact edited while the user decided (or,
forced, a gate failing more checks, or another run or marker to waive) → `changedSincePreview: true`, nothing recorded:
ask again; decline, cancel or no answer within 5 min (`DEV_SPEC_ELICIT_TIMEOUT_MS`) → `declined: true`, nothing recorded.
Without elicitation `ask` runs as before and `deny` is refused (`humanRequired: true` + the `command`). The Claude Code
plugin's server leaves `ask` to the approval hook (`SPEC_MCP_APPROVAL_HOOK=on` in `mcp/servers.json`); a `deny`-level call
that still reaches it got past no hook and is guarded as above. Where the plugin runs outside Claude Code (its
`${CLAUDE_PROJECT_DIR}` arrives as anything but an absolute folder — unexpanded in Claude Desktop, empty, other text)
there is no hook: `ask` is asked through elicitation, or without it refused with the `command` (1.45.1).

`done --run` runs the task's own `_Verify:_` command(s) from the project root and records the evidence (with the git
commit and whether the tree was dirty, when git is available) — on a code task with a fast check (`meta.fastCheck`), that project check
first while it isn't clean since the last edit (logged in the project's observed log; a failure only warns); `finish --run` runs the project checks
(`meta.checks`) and records them — the only CLI commands that execute anything from your spec. On Windows
`--shell bash` is Git Bash, never WSL's `bash.exe` launcher (named by its path, WSL is used as given); `--shell pwsh` /
`powershell` (or `DEV_SPEC_SHELL=pwsh`) runs the command as PowerShell (`-NoProfile -NonInteractive -Command`) — the portable
choice; under cmd.exe a `pwsh -NoProfile -Command "…"` `_Verify:_` runs as written (its `$` is PowerShell's — never refused as
POSIX syntax), while a POSIX shell (`/bin/sh`, `--shell bash`) takes the single-quoted script (it would expand a double-quoted
`$LASTEXITCODE` to nothing — refused before anything runs; `references/verification.md` → PowerShell); a run that could not happen (no shell, a signal,
`--timeout <seconds>` expired — at most 2147483 —, output over 64 MB) records nothing, and neither does a `done --run` that passed
without running a test (`couldNotRun: "no-tests"`); a run ends when its command exits (a background process it started, such as a
dev server, holds nothing up beyond a 2 s drain — a note says so). `log` reads `git log`
(read-only; `-` reads a log from stdin) and lists per task the commits that cite it, plus the +tdd red-first check.
`done --run` / `finish --run` runs are stamped `observed: "cli"` (they count as observed under `init --evidence
observed`). `next --waves` prints the execution waves (+ cycles, blocked tasks); `trace --matrix` prints the requirements
traceability matrix as a table and `trace --csv` as CSV on stdout (data only — `export <f> --csv --write` writes the
file with a BOM and the marker record; the exit code stays trace's). `stop-check` prints the Stop hook's decision for a
closing message (MCP: `spec_stop_check`; `log`'s MCP twin is `spec_log`, fed the `git log` text). `undone` unticks a task —
its evidence turns stale, so a re-tick needs a new run. `statusline` prints one line for Claude Code's status bar (the
feature with work under way, its tasks, unverified ticks and the next step, in the project language; nothing outside a
dev-spec project; exit 0 always; it reads the session JSON on stdin and walks up from its folder to the nearest
`.specs/`) — `--print-config` prints the `settings.json` `statusLine` entry with this clone's absolute path
(`/spec-setup statusline` installs it). `rules <tool>` prints a rule file with this
clone's absolute paths, to paste into another project; `mcp-config <client>` prints a ready MCP config.

## Hooks (Claude Code, local — silent on their own errors, but the three that enforce: the approval guard asks, the e2e fence and the schedule fence deny)

| Hook | Event | What it does |
|---|---|---|
| `hooks/guard-hook.js` | PreToolUse (Write/Edit/NotebookEdit, Bash/PowerShell/Monitor) | Only with guard mode on: asks before an edit to a code file outside `.specs/` — a Write / Edit, or (1.25.1) each code file a shell command writes (`sed -i`, a redirect, `tee`, `cp`, `Set-Content`…; reads, test runs, builds and git never prompt), the nearest `.specs/` above the file counting too (a monorepo's package) — while no feature has approved, unfinished tasks — except a test file while a feature has an approved test plan and is unfinished (Phase 4 writes the failing tests first) and any code edit while an active spike exists (its prototype); with `guard: "scope"`, once tasks are approved, also for a code file no open task names in `_Implements:_` (test files excepted — the reason names the likely task or `/spec-review <feature> converge`); with `guard: "tests"` (1.36), also for a PROTECTED test (the tests present at the feature's tasks approval, the ones a tick recorded — `.specs/<f>/tests/` too) unless a task that can start now names it exactly in `_Implements:_` or a lift is in force — refused under `meta.approvalGuard: deny` (the user sees the `feature unprotect` line); every target of a shell command is checked and the strictest answer wins; (1.52) with the guard on, a check that fails or takes more than 6 seconds asks instead of letting the edit through; silent otherwise |
| `hooks/approval-hook.js` | PreToolUse (`Bash`, `PowerShell`, `Monitor`, `Write` / `Edit` / `NotebookEdit`, `spec_approve` / `spec_feature` / `spec_init` / `spec_add_track` under any MCP prefix, and (1.46) every other MCP server's tool — dev-spec's own plugin server's excepted) | Only with `meta.approvalGuard` `ask` / `deny` (`init --approval-guard`): an agent's `spec_approve`, `spec_feature` remove with `confirm`, `dev-spec approve` / `feature remove --yes` / `feature unprotect` / `feature protect … --accept` (1.36: `spec_feature` unprotect / protect `{accept: true}` too) through the Bash, PowerShell or Monitor tool (also inside `bash -c` / `cmd /c` / `pwsh -Command` / `-EncodedCommand`, after PowerShell's `--%`), turning +tdd / +ai off (`spec_add_track {remove}` / `add-track --remove`), a hand or shell edit of `.specs/roadmap.json`, a feature's `.state.json` (also by `dev-spec merge-state` or git's `checkout` / `restore` / `merge-file` / `rm` / `mv`) or a harness-observed log (`.execution/observed.jsonl`) — 1.25.1: also through a glob, a brace expansion, a variable, a whole folder — (1.52) the project's own, or one above it, removed, moved or mirrored over —, an extractor or a link to `.specs/`, text fed to a shell (`echo … | bash`, `bash <(…)`), another MCP server's tool naming one in any argument (1.46: a screenshot's `filename` too, at any key and depth) —, or lowering the guard → `ask` (a permission prompt naming the feature, phase, role and `--force`; Claude Code shows it in auto mode too, only bypass-permissions mode may skip it) or `deny` (refused; the user sees the `! node <clone>/cli/dev-spec.js …` command to run). In a session the user granted `--autopilot away` (1.46), every approval the guard would ask about is refused as at `deny` — nobody is there to answer it —, a command too long to read too; what the hook asks about even at `deny` — its own deadline, a call that reached it cut short, a command whose form it can't follow — still asks and waits for an answer (the user's, or whatever answers the session's asks). A command naming the CLI with an approval word in a form the guard can't read always asks; one too long to read is treated as an approval. Silent otherwise — a shell command naming neither dev-spec, `.specs` nor a guarded file is never read further, but (1.52) for the folders a removal or a move takes; it stops accidents and casual workarounds, not a determined agent with a shell (an inline or written script) — a guardrail, not a sandbox |
| `hooks/after-hook.js` | PreToolUse + PostToolUse + PostToolUseFailure (`Bash`, `PowerShell`, every other MCP server's tool — dev-spec's own plugin server's excepted) | The after-check (1.54), only where `meta.approvalGuard` is `ask` / `deny` (the repository's guard record counts): before such a call, a copy of the spec state's guarded files the engine reads — `roadmap.json`, each feature's `.state.json` and `.execution/observed.jsonl` (archived ones too), the project's observed log, dev-guardian's launcher and baseline while a check runs its gate, the repository's guard record — and git's own state, read from its files; after it, a change that neither the engine (its write journal, `.specs/.execution/writes.jsonl`), git nor a call the user approved made is put back under the engine's locks, the agent's version kept in the OS temp folder (`dev-spec-after/`, on POSIX `dev-spec-after-<uid>/`, swept after 24 h); the agent is told what changed and to tell the user (`decision: "block"`; a failed call: `additionalContext`) and the user gets the list and the terminal command that keeps the agent's version. Where git moved in the same call (a commit, a merge, a stash) it reports and undoes nothing. Not checked: a background call, a project the call does not name, a network folder. Silent outside a guarded project |
| `hooks/e2e-hook.js` | PreToolUse (the e2e tester's 26 browser tools: the Playwright MCP's 13 page tools under `mcp__playwright__` and `mcp__plugin_playwright_playwright__`) | The e2e fence (1.46), on the `spec-e2e-tester`'s calls only — every other session's or agent's browser call exits before it reads anything: a `filename` only on `browser_take_screenshot`, and only an image (`.png`, `.jpg`) by its absolute local path straight into an existing folder whose real path ends in `.specs/<feature>/.execution/e2e/` — any project's (a link to another folder is read where it leads; the image itself never a link; no network path); a typed `browser_navigate` only to this machine (`localhost`, `127.0.0.1`, `[::1]`) or an origin the controller wrote into an evidence folder's `origin` file. It denies, never asks; on its own trouble it denies too. A speed bump on typed navigation, not a boundary: a click or page JavaScript leaves the origin |
| `hooks/schedule-hook.js` | PreToolUse (`CronCreate`, `ScheduleWakeup`) | The schedule fence (1.47): a scheduled prompt never grants the autopilot, so a schedule holding an `/executeTask … --autopilot` (or `/dsx`) grant line — in any field, key or line of its input — is denied when it is made, with the reason in the project's language; a schedule without one passes untouched. It denies, never asks; on its own trouble it denies too. The grant keeps its own rule whatever a fire's text: a session with a scheduled task pending (the Stop hook records the session's `session_crons`) refuses every grant line, the user's typed one included — cancel the task (CronDelete, or Esc on an empty prompt for a `/loop`), then type the line again once a turn has ended |
| `hooks/spec-hook.js` | PostToolUse (Write/Edit) | On save: `requirements.md` → EARS lint + placeholders; `tasks.md` → traceability (+ EC/NFR/SC warnings); `design.md` → every active track's mandatory sections (`[SaaS]` `[AI]` `[SEC]` `[PRIVACY]` `[DIST]` `[API]` `[UI]` `[OBS]` `[DATA]` `[PORT]`, and a track pack's), Constitution Check, placeholders; any spec file → marks `ROADMAP.md` / `SPECS.md` stale (a stamp in `.specs/.execution/`, refreshed once at the end of the turn). Skips `.execution/` and `.specs/templates/` |
| `hooks/spec-hook.js` | SessionStart | Refreshes a stale `ROADMAP.md` / `SPECS.md` (a session that ended before its Stop hook), then one status line per feature (at most 20, the most relevant — then one "+N more — /spec-status" line), plus one line per finished feature whose implementing files drifted, one line when features' open tasks plan the same files (cross-feature overlap), one line while `.specs/` comes from an older dev-spec (`meta.specVersion` absent or older — run `/spec-upgrade`), and one line when `.gitattributes` names the spec state's merge driver but git config runs it from a missing script or another copy (re-run `merge-state --install` after a plugin update — read as text, no git process) |
| `hooks/observe-hook.js` | PostToolUse + PostToolUseFailure (Bash, PowerShell) | Logs a Bash (or PowerShell, with an explicit exit code) run of a task's runnable `_Verify:_` command (or its `&&` join) or of a `meta.checks` command — `{command, exitCode, at, event, session}`, plus `tool: "PowerShell"` on a PowerShell run (a failure there is always logged, a pass only with its exit code) — to `.specs/<feature>/.execution/observed.jsonl` / `.specs/.execution/observed.jsonl` (git-ignored, ≤ 64 KB); interrupted or backgrounded runs are skipped. The engine then stamps each reported run `observed: true / false`. Prints nothing |
| `hooks/stop-hook.js` | Stop | First refreshes `ROADMAP.md` / `SPECS.md` when the turn's spec saves left them stale (once a turn); then the end-of-turn evidence gate: when the closing message claims done / verified (EN/PT/ES) while a feature active in the last hours has ticked tasks without passing evidence (or, all tasks done, project checks without a passing run), sends the turn back with the reason; never twice in a row; off with `meta.stopCheck: false`. Then, in a session the user granted the autopilot, the push (or the autopilot's end: done, paused on a `Status: BLOCKED` / `NEEDS_CONTEXT` line, 3 stops without a task ticked, the next step yours) |
| `hooks/plan-hook.js` | PostToolUse (`ExitPlanMode`) | The plan-mode bridge: when the user approves a plan in a dev-spec project, one line of context suggests `/spec-adopt import` of it (`spec_import {tool: "plan", text}` — or `{path}` when the plan file is inside the project); never imports by itself, silent elsewhere |
| `hooks/stop-hook.js` | SubagentStop (`spec-implementer`, `spec-simplifier`) | An implementer's DONE for a task with a runnable `_Verify:_` needs its report (`task-N-report.md`, named in the reply) to carry each `_Verify:_` command and the exit code the task needs (exit 0; a non-zero exit for an `_Expect: fail_` task); a simplifier's DONE needs `simplify-report.md` to end with a `## Final runs` section in which every run exits 0 and every project check is one of the runs — else the stop is sent back |
| `hooks/observe-hook.js` | SubagentStop (the seven plugin agents, `spec-critic` … `spec-verifier`; async) | Records what a finished plugin agent cost: its assistant turns, tool calls, tokens (in, out, cache read, cache write) and model, counted from the agent's OWN transcript (never the parent session's; a regular file only, read up to 32 MB — past that the counts are a lower bound, `truncated`), as one line of counts in the git-ignored `.specs/.execution/agents.jsonl` — never the transcript's text (`spec_metrics`' project `agents`). Prints nothing |
| `hooks/prompt-hook.js` | UserPromptSubmit (every prompt) | ONE process for the hooks that read the user's prompt: it asks the read-only review's branch, then the autopilot's (`onPrompt` in `readonly-hook.js` / `autopilot-hook.js`), and joins their notes, the read-only one first; a branch's trouble is its silence. Never blocks a prompt; a payload past 4 MB gets no note. Prints nothing while neither branch has something to say |
| `hooks/autopilot-hook.js` | UserPromptSubmit (through `prompt-hook.js`), PreToolUse (`AskUserQuestion`), Stop (through `stop-hook.js`) | The autopilot (Claude Code 2.1.163+): the user's own typed `/executeTask <feature> --autopilot [away]` (or `/dsx`) grants this session — a file in the OS temp folder, never in `.specs/` — a push past "should I continue?" while the approved tasks up to the next `**Checkpoint:**` are open; any other message of the user's ends it (an agent's report carries it over). With `away` (needs `meta.approvalGuard` ask or deny; at ask the approval hook refuses an approval while away, as at deny) Claude's questions are refused: it takes the reversible path and records it with `spec_decide`. 1.47: `--autopilot all` covers every task of the feature, across its checkpoints; `/executeTask --autopilot run [away]` (no feature) the roadmap's runnable features, one at a time, its last run recorded in the git-ignored `.specs/.execution/run.jsonl` (`dev-spec run plan | report`); a line with any other word is refused. Every end rings the terminal (`terminalSequence`, OSC 9) and leaves the end notice, the end's text alone in the OS temp folder (written before the grant is removed; any prompt of the session removes it). It removes a human question and enforces nothing: on any trouble it stays silent and never pushes |
| `hooks/readonly-hook.js` | SubagentStart, SubagentStop (`spec-reviewer`, `spec-verifier`), PostToolUse (`Agent`, `Task`), and the prompt process's read-only branch | The read-only review (1.45): what git sees in the repository — HEAD, the branch, the index, every changed or untracked path, the bytes of each modified tracked file and each untracked one, git's own config, info/ and hooks files — taken when a reviewer or verifier starts and again when it stops. A difference voids that review: the agent is sent back once to reply `VOID — …` and `Cause: …`, the user is told, and the controller gets a note not to use it (at the dispatch's completion, or with a background one's `<task-notification>`). A repository git can't read at the start (or past 3.5 s) → UNCHECKED; at the stop after a good start → VOID; untracked files whose bytes the start can't read within its 3.5 s → their names only. The record lives in the OS temp folder (`dev-spec-readonly/`, on POSIX `dev-spec-readonly-<uid>/` — one per user —, swept after 24 h), never in `.specs/`; a record folder that is not the user's voids the review, naming it. Silent outside a dev-spec project, without git, and for every other agent |

`hooks/precommit-check.js` is an optional git pre-commit validator (staged EARS errors, phantom references; a stale `ROADMAP.md` /
`SPECS.md` is refreshed first, and staged again when it was staged). The
evidence rules behind the Stop hooks: `references/verification.md`.

**Your defaults (environment variables, 1.16)** — fallbacks only; a project's own `roadmap.json` meta always wins:
`DEV_SPEC_DEFAULT_LANG` (the language a NEW project gets when `spec_init` / its first `spec_create` names none — seeded into
`meta.lang`), `DEV_SPEC_STOP_CHECK` (the Stop gate while `meta.stopCheck` is unset), `DEV_SPEC_GUARD_DEFAULT` (`off` / `on` /
`scope` / `tests` while `meta.guard` is unset). In Claude Code: the `env` block of `settings.json`, which reaches the hooks, the MCP
server and the Bash tool alike; elsewhere the shell or the MCP config's `env`. An empty, invalid or unexpanded value changes
nothing. `spec_init` reports the values a variable decides in `userDefaults`.

## Directory structure

All artifacts live in `.specs/` at the project root:

```
project-root/
└── .specs/
    ├── roadmap.json              # order + dependencies + backlog + meta (lang, roadmapLang, guard, stopCheck, evidence, approvalGuard, checks, approvalRoles, reviewModels, fastCheck, changelogAt, specVersion, milestones)
    ├── ROADMAP.md  (ROADMAP.html)   # generated — never hand-edit
    ├── SPECS.md                  # generated living catalog (spec_export {format: "catalog"} write) — never hand-edit
    ├── RELEASE-NOTES.md          # generated release notes (spec_export {format: "changelog"} write) — never hand-edit
    ├── UPGRADE.md                # generated upgrade checklist (spec_upgrade apply) — tick its boxes as you go
    ├── exports/                  # generated stakeholder documents (spec_export write)
    │   └── releases/<version>/   # notes.md (written by hand, committed) → report.html, demo.* (git-ignored) — spec_export {format: "release"}
    ├── templates/                # the team's own scaffolds (spec_templates) — <artifact>.md, <lang>/, steering/
    ├── tracks/                   # the team's own tracks (spec_tracks) — <name>/track.json + fragments, <lang>/
    ├── classifier.json           # the classifier's signal overrides (spec_tracks signals) — learned from Phase 0 corrections; commit it
    ├── .gitignore                # ignores the transient files (.lock, .roadmap.lock, *.reclaim, a killed process's *.tmp, .removing-*/ tombstones) — commit it
    ├── steering/                 # shared project context (created per active tracks)
    │   ├── constitution.md       # core (always) — non-negotiable principles
    │   ├── product.md  tech.md  structure.md        # core (always)
    │   ├── testing-standards.md                      # +tdd
    │   ├── scale.md  observability.md  cost.md       # +saas (observability.md: +obs too)
    │   ├── ai-strategy.md                            # +ai
    │   ├── security.md                               # +sec
    │   ├── privacy.md                                # +privacy
    │   ├── distributed.md                            # +dist
    │   ├── api.md                                    # +api
    │   ├── ui.md                                     # +ui
    │   ├── data.md                                   # +data
    │   └── <custom>.md           # scoped steering (front matter inclusion: always | fileMatch | manual)
    ├── _archive/<feature>/       # archived features (spec_feature archive / restore)
    └── [feature-name]/
        ├── classification.md     # mode + active tracks + signals + blast radius
        ├── requirements.md       # EARS, stable IDs (US-1.AC-1, SC-001, EC-1, NFR-1)
        ├── design.md             # base sections + the active tracks' mandatory sections
        ├── integration-plan.md   # brownfield (spec_create brownfield: true)
        ├── test-plan.md          # +tdd (Kind column: example | property)
        ├── tests/                # +tdd — failing tests live/index here
        ├── eval-plan.md          # +ai — golden / adversarial / regression sets
        ├── prompts/  evals/      # +ai — versioned prompts + eval sets (JSON) + graders
        ├── load-test.md          # +saas hot path
        ├── quickstart.md         # human-runnable acceptance scenario (manual smoke test)
        ├── checklist.md          # track-aware quality checklist
        ├── tasks.md              # story-organized, traceable plan ([P] = parallelizable, _Verify:_ = proof)
        ├── decisions.md          # the decision log (spec_decide) — append-only, committed
        ├── bug.md                # bugfix flow only — reproduction · root cause · fix (its design approval)
        ├── spike.md              # spike only — question · timebox · options · evidence · decision
        ├── change.md             # change only (size xs) — the whole plan: summary · 1–3 EARS criteria · approach · tasks
        ├── retro.md              # spec_metrics write — the retrospective (never overwritten)
        ├── .history/             # approval snapshots <phase>@<n>.md — commit them with the spec
        └── .execution/           # self-ignoring workspace (briefs, reports, ledger, merge-summary.md)
```

`.specs/<feature>/.state.json` records the feature's language, its track set, `kind` (bugfix / spike / change), `size` (1.21, when given) and `flow`
(design-first), `createdAt`, the latest approval per phase (with a content fingerprint, and `forced` + `failing` for a
forced one, `roles` when signed by roles), pending role `signoffs`, `approvalHistory`, the change requests
(`changes`), verification evidence (`evidence[<task>]`: latest run + history, a red run kept as `red`), when each task
was ticked (`ticks`, `lastTickAt`), the recorded project-check runs (`finishChecks`), the finish baseline (`finished`)
and, once archived, the `archived` record restore uses. Change management in depth: `references/change-management.md`.

## Roadmap generation

**Always-current roadmap overview.** The default is **`.specs/ROADMAP.md`** (git-friendly, keeps
the Mermaid dependency graph): a progress bar, feature table (with an ETA column), dependency graph, "needs
attention", and a backlog of planned-but-unspecced features. **An optional self-contained `.specs/ROADMAP.html`**
(`html: true` / `--html`) renders the same as a brand-styled page (Pro Digital Key palette, offline,
light/dark toggle defaulting to the system theme). It's kept up to date automatically: the engine
regenerates it on every mutation (`spec_create`, `spec_complete_task`, `spec_approve`, `spec_roadmap_edit {kind: "depend"}`,
`spec_roadmap_edit {kind: "backlog"}`, `spec_impact` reopen, `spec_feature`…); a spec file you (or the agent) hand-edit in Claude Code marks it stale and the
Stop hook regenerates it once, at the end of the turn (SessionStart, the next mutation and the optional pre-commit check too —
the pre-commit check stages it again when it was staged).
As a backstop, call `spec_roadmap` with `write: true` (CLI: `dev-spec roadmap --write [--html]`). **Pass the
user's language** (`lang` / `--lang pt`) so the roadmap chrome matches — it's stored and reused on
auto-refresh. Track future work with `spec_roadmap_edit {kind: "backlog"}` (`/roadmap backlog add "name"`). The files are
auto-generated — never hand-edit them. Spikes are listed apart (🔬, with their timebox).

**Forecasts.** A task's `_Size: XS|S|M|L|XL_` marker is worth 1 / 2 / 3 / 5 / 8 points (an unsized task counts as its
feature's median, else M). `velocity` = points completed per working day (Mon–Fri) over the last 28 days, from when
`spec_complete_task` ticked each task. Each feature's `forecast` = its open points ÷ velocity (its own once it has 3
completions in the window, else the project's) → an `eta` with a ±25% `range`, starting after any unfinished
dependency's ETA — or `eta: null` with a `reason` (`not-enough-data`, `no-tasks`, `dependency`, `cycle`, `done`).
`spec_metrics` reports the same velocity.

**Cross-feature overlaps.** Two active features whose OPEN tasks plan the same files (`_Implements:_`; a folder covers
the files under it), or an active feature planning files a finished feature recorded in its drift baseline, collide at
merge time — unless a dependency orders them or `_Supersedes:_` declares it. They are listed in `overlaps`, under
"needs attention", in a SessionStart line and as doctor's `cross-feature-overlap` warning: order them with
`spec_roadmap_edit {kind: "depend"}`, or re-plan the files.

"Needs attention" lists, per feature: unmet dependencies, open clarifications, unfilled track sections
(every active track's — `[SaaS]` / `[AI]` / `[SEC]` / `[PRIVACY]` / `[DIST]` / `[API]` / `[UI]` / `[OBS]` / `[DATA]` / `[PORT]` — and a track pack's), template placeholders in the current phase, artifacts changed since their
approval, forced approvals, missing role sign-offs, overlaps, a spike past its timebox, and ticked tasks without a
passing run — each named with its reason, as `spec_doctor` gives it (`#1 (latest run failed), #2 (note only,
_Verify:_ command not run), #3`; no label = no run recorded).

A `ROADMAP.md`/`ROADMAP.html` that dev-spec did **not** generate (no `AUTO-GENERATED by dev-spec`
marker) is never overwritten. `lang` on `spec_roadmap` sets only the roadmap chrome language
(`meta.roadmapLang`); the project language (`meta.lang`) is set by `spec_init`.

## Command reference

`/spec` and `/spec-bugfix` are the model's too; every other command is the user's to type (the model calls the tool it
wraps). Subcommands and flags are listed in each command's `argument-hint` and body.

| Command | Phase | What it does |
|---|---|---|
| `/spec [idea \| feature] [phase]` | entry · 0–5 | Start or resume a feature — mode, tracks and size (`spec_classify`), then the phase named or the one `spec_next_action` names: requirements, design, test / eval plan, failing tests, tasks |
| `/spec-bugfix` | bugfix | Reproduce → root cause (with evidence) → approval → failing regression test (`_Expect: fail_`) → fix → verify (uses `spec_create {kind: "bugfix"}`) |
| `/spec-spike` | 0 | A timeboxed investigation that ends in a decision (go / no-go / pivot) (uses `spec_create {kind: "spike"}`) |
| `/clarify [--grill]` | 1 | Requirement ambiguities / gaps before design (`spec_clarify`); `--grill` interrogates one question at a time and folds the answers into requirements.md |
| `/approve [phase \| --through p] [--force \| --revoke]` | gate | The user's sign-off: refused while the phase's checks fail; `--through` fast-forwards the filled phases, each through its own gate; `--force` (`--reason` / `--expires` = its waiver), `--role`, `--revoke` (uses `spec_approve`) |
| `/spec-doctor [--deep]` | gate | Health-check a feature: readyToAdvance + gate status (`spec_doctor`); `--deep` adds fresh reviewers: the `spec-critic` (gate mode), a cold read at m / l or no size, a second critic at l — triaged (`references/critic-review.md`) |
| `/executeTask [n] [--subagents] \| commit` | 6 | Implement: core / red-green-refactor / prompt-iteration per task; `--subagents` → a pre-flight of the brief (m / l or no size), implementer, the visual review on a +ui task, reviewer (+ a verifier per finding) per task (uses `spec_task_brief`); `commit` writes the spec-referencing commit message (format below) |
| `/spec-review branch \| converge \| simplify \| prune \| e2e \| buttons \| tests \| comment \| feedback \| prompt` | 6 · close | `buttons <url>`: every button of a running screen pressed once (`references/button-walk.md`) · `tests`: which tests would go red if the code broke (`references/test-review.md`) · `comment`: the user comments on an artifact in the browser · `branch`: the track-aware local pre-merge review against the full chain, the written rules and the history of rewritten lines, each finding verified (80+) · `converge`: the whole feature AC by AC → approved follow-up tasks (`spec_append_tasks`) · `simplify`: optional behaviour-preserving cleanups of the feature's own lines, one commit each, proven by the tests · `prune`: optional — the tests that no longer earn their place (probed same-path / no-kill pairs, never a criterion's last planned test), each removal the user's, recorded through spec_impact's `retire` and, at guard level tests, the protected-test accept · `e2e`: optional — every criterion walked in the running app by a fresh tester through a Playwright MCP the user added, a FAIL confirmed by a second tester before it costs a task; it ticks nothing and records no run · `feedback`: review comments against the spec · `prompt` (+ai): a prompt change gated on eval / cost / version |
| `/spec-finish` | close | Blockers + warnings + fresh checks + a merge summary from the spec chain; then merge locally / keep (uses `spec_finish`) |
| `/spec-change impact \| decide \| track ±x` | change | `impact`: what an edit after approval touches, `--reopen` with the user's OK, then re-approve (`spec_impact`) · `decide`: a D-n entry in decisions.md (`spec_decide`) · `track +x` / `-x`: add a track, additive, or take one off without deleting files (`spec_add_track`) |
| `/spec-status` | any | Mode, tracks, phase, task / test / eval state (uses `spec_status`) |
| `/roadmap [--write \| --html] \| depend \| backlog \| milestone` | any | The roadmap: %, deps, blocked, cycles, ETA, overlaps, needs attention → `.specs/ROADMAP.md` (`spec_roadmap`) · `depend`: dependencies and order, cycle-checked · `backlog`: planned-but-unspecced features · `milestone`: target dates vs ETAs (`spec_roadmap_edit {kind}`) |
| `/feature` | any | Archive / restore / rename / remove a feature, deps kept consistent; `flow` switches design-first; remove needs `confirm: true` (CLI `--yes`) (uses `spec_feature`) |
| `/spec-report catalog \| drift \| metrics \| changelog \| export \| release \| demo` | after | `release <version>`: the client's report, in plain words · `demo`: a captioned video of the running app (`references/release-and-demo.md`) · The living catalog → `.specs/SPECS.md` · drift since finish · metrics and retro · release notes → `.specs/RELEASE-NOTES.md` · the stakeholder export (HTML / md, `--csv`, `--gherkin`, `--tracker jira \| linear`, `--adr`) (`spec_export`, `spec_drift`, `spec_metrics`) |
| `/spec-adopt scan \| reverse \| coverage \| import` | brownfield | Inventory an existing codebase (`spec_scan`), reverse-engineer steering + specs, spec coverage via `_Implements:_` (`spec_scan {coverage: true}`), import a Kiro / spec-kit / OpenSpec spec, a plan, a Codex ExecPlan, BMAD docs, a fluidplan plan — or Kiro steering / Cursor rules (`spec_import`; `--dry-run` writes nothing) |
| `/spec-setup init \| guard \| statusline \| superpowers \| templates \| tracks` | setup | `.specs/steering/` for the tracks (`spec_init`: `--lang`, `--check`, `--roles`, `--stop-check`, `--fast-check`, `--review-models`) · guard mode on / off / scope / tests (`spec_init {guard}`) · the Claude Code status line (`dev-spec statusline`) · the superpowers precedence block in CLAUDE.md · the team's scaffolds in `.specs/templates/` (`spec_templates`) · the team's track packs in `.specs/tracks/<name>/` (`spec_tracks`) |
| `/spec-upgrade` | setup | After a plugin update: audit `.specs/` against the new rules, apply the safe migrations after an OK, then the critic / converge reviews it recommends (uses `spec_upgrade`) |
| `/spec-garden [--quick]` | any | A global check by priority — every feature's next step and what its record contradicts, the roadmap, the project's checks, steering, lessons (`spec_doctor {all: true}`) — plus dev-guardian's local checkup when installed (its SAST pass and its full checkup offered, each on the user's own yes); fixes only on the user's yes, each through its own command and gate |
| `/eval run \| baseline \| migrate` | +ai | Run the local eval harness (golden / adversarial / regression) with your API key, record a baseline, migrate to another model only on an equal-or-better eval |
| `/spec-tour` | entry | A guided ~10-minute tour on the user's own repo: one tiny real change through every gate, then keep / archive / remove it |

**Aliases:** `/ds` → `/spec` · `/dsx` → `/executeTask` · `/dss` → `/spec-status`. (As a plugin, all commands are
namespaced, e.g. `/dev-spec-driven:spec-doctor`. The `spec-` prefix on `/spec-setup`, `/spec-status` and
`/spec-doctor` keeps them from colliding with Claude Code's built-in `/init`, `/status` and `/doctor`. Other MCP clients
get the same commands as MCP prompts.)

## Commit messages (`/executeTask commit`)

Conventional commits whose body references the spec chain:

```
feat(billing): implement webhook signature verification

Part of .specs/billing-webhooks/ task #3.
Makes T-05, T-06 green.            # +tdd
Eval delta: golden 84% (83–85) → 88% (87–89).   # +ai: medians and spreads of the plan's runs
Emits metric webhook_verify_duration_ms.   # +saas
```

Types: feat | fix | refactor | test | docs | chore | style | perf. Phase-4 commits use `test:`. Written this way,
`dev-spec log <feature>` maps every commit back to its task ("task #N" with the feature name, or the T- / AC IDs it
names) and, on +tdd, flags an implementation committed before its test (the red-first check). A feature started on its
own branch (`create --branch`) is read from the commit it started on (`git log <commit>..HEAD` — `since` in the result).
