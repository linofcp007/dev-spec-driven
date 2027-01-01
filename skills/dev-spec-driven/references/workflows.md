# Supporting workflows, after-approval work and local automation

The user's commands beside the main pipeline (Phase 0 → 6 in `SKILL.md`), what they do and where their depth lives. Sizes:
`references/phase-guide.md` → Sizes.

## Supporting workflows — the user's commands

Only `/spec` and `/spec-bugfix` are yours to start; every command below is the user's to type. Offer one when it
helps, and do the work yourself through the tool it wraps (named in each row).

| Command | What it does | Reference |
|---|---|---|
| `/spec-bugfix` | A defect as a light spec (`spec_create {kind:"bugfix"}` — prefill `reproduction`, `rootCause`, `condition`, `behaviour`; `includeBody` returns the scaffolds): `bug.md` + a one-story `IF … THEN THE SYSTEM SHALL …` requirement + regression test plan. Reproduction + root cause, then STOP for the `bug.md` approval; `spec_doctor` fails, the design approval is refused and the fix task is refused until the root cause is written with evidence; after the tasks approval the next task is the regression test. The regression test (`_Expect: fail_`) is seen red before the fix — no shell? ask the user for the run, never a subagent hunting for one. After three failed fixes, question the design. | `references/bugfix.md` |
| `/spec-spike` | A question → a decision (`kind: "spike"`): `spike.md`, timebox, go / no-go / pivot; `go` seeds the real feature. | `references/design-first.md` |
| `/clarify [--grill]` | `spec_clarify`: the requirements' gaps before design; `--grill` interrogates one question at a time (a recommended answer each, the decision tree, then the constraints round) and folds the answers into `requirements.md`. | `references/phase-guide.md` |
| `/approve` | The user's sign-off of a phase (`spec_approve {name, phase}`): `--through <phase>` fast-forwards every filled phase, each through its own gate; `--force` (with `--reason` / `--expires`, a waiver) records it over failing checks; `--role` signs as a role; `--revoke` withdraws one. You never run it: you call `spec_approve` on the user's explicit yes. | `references/change-management.md` |
| `/spec-doctor [--deep]` | `spec_doctor`'s verdict; `--deep` adds fresh reviewers — the `spec-critic` agent, a cold read at m / l or no size — and triages their findings (`references/critic-review.md`). | `references/tooling-reference.md` |
| `/spec-review simplify` | Optional, every task done, BEFORE finishing: behaviour-preserving cleanups of the lines the feature's branch added or changed — the deferred minor smells first —, one commit each, the covering tests after each change and the project checks at the end; never a test, a contract, a dependency or code the feature didn't write. The pass is reviewed (the reviewer's simplify mode) and a confirmed finding is reverted, never repaired; each changed task's `_Verify:_` is re-recorded. With subagents it dispatches the `spec-simplifier` agent (its SubagentStop gate wants a `## Final runs` section in its report with every run passing). With guard mode on, each edit of the pass asks the user. | `references/code-reuse-and-quality.md` |
| `/spec-review prune` | Optional, a +tdd feature with every task done (or a finished one, which reopens): the tests that no longer earn their place — a same-path / no-kill pair the reviewer proposes and you probe (a tracked, clean file only, restored from a hash-checked copy, each test alone; no shell, no probe), never a criterion's last planned test; a test of an AC a shipped feature retired is never pruned (it needs a `/spec-change` on its feature). The reviewer's prune mode gives each a verdict; the user approves each pruning; the rows leave the plan (spec_impact `retire`), the tests are removed whole and a changed protected test is accepted with its reason; then test-plan, tests and tasks are approved again, unforced (every criterion keeps a planned test). | `references/subagent-execution.md` |
| `/spec-review e2e` | Optional, every task done, after every review is back: each row of `trace_check {name, matrix: true}` walked in the running app by a fresh `spec-e2e-tester` through a Playwright MCP the user added (its page tools by exact name, nothing else) — PASS, FAIL, NOT TESTED or BLOCKED per criterion, with its steps and a screenshot in `.execution/e2e/`; a FAIL confirmed by a second tester becomes a proposed task on the user's yes — where the project runs browser tests, a test made from its steps first, then the fix. No such server, no running app or no subagent tool → skipped, never a pass. It ticks nothing and records no run. | `references/subagent-execution.md` |
| `/spec-review branch` | Local pre-merge review gated by tracks: spec compliance + constitution · +tdd red-first history, every AC tested · +saas tenant isolation (`WHERE tenant_id = ?`), observability, hot-path cost · +ai eval delta in the commit / merge summary, versioned prompts, PII-to-model · +sec / +privacy / +dist / +api / +ui / +obs / +data / +port sections honoured · security · the project's written rules (constitution, `CLAUDE.md` / `AGENTS.md`, code comments — quoted) · the history of rewritten lines (a fix undone, a bugfix's root cause back). Each Critical / Important finding is verified before it is reported (a `spec-verifier` per finding): only a confidence of 80+ is reported as a finding, the rest listed as unconfirmed. With a review panel (`meta.reviewModels`), fresh final-mode reviewers instead — the most capable model plus each panel model not already it —, their findings merged, each verified once. | `references/subagent-execution.md` |
| `/spec-review buttons` | Every button and link of a running screen pressed once, on any app (`dev-spec buttons <url>`): the ones that do nothing, fail or undo themselves first, then each name against what it did; what a press would send is cut before it leaves. | `references/button-walk.md` |
| `/spec-review tests` | Which tests would go red if the code broke, on any git project (`dev-spec test-review`): in a copy, each test runs with one thing broken for it alone → may go · may be merged · to strengthen · to read. It deletes nothing; each change is the user's yes. | `references/test-review.md` |
| `/spec-review comment` | The user comments on an artifact in their own browser (`dev-spec comment <feature> [phase]`): the command waits and returns each comment with its line; the open page loads the next version with the changes marked. Never an approval. | — |
| `/spec-review converge` | The whole feature AC by AC against the code (the reviewer's converge mode) → the follow-up tasks the user approves, appended with `spec_append_tasks`. | `references/subagent-execution.md` |
| `/spec-review feedback` | Every review comment judged against the spec: fix AC violations, send spec changes back to their phase, push back on out-of-scope asks citing `Out of Scope`, ask about unclear ones. | `references/review-feedback.md` |
| `/spec-review prompt` (+ai) | Prompt changes are blocked without eval results (golden's median better or held against the baseline's spread, adversarial held, version bumped, cost delta noted). | `references/eval-suite-patterns.md` |
| `/eval run · useless · baseline · migrate` (+ai) | The local eval harness (golden / adversarial / regression, the user's API key; `--dry-run` offline; `useless`: the items that pass with no instructions too); a model migration is eval-gated only: run the current sets on the new model, switch only if equal-or-better (or tune the prompt to recover), record it in Model Lifecycle — never migrate blind. | `references/eval-suite-patterns.md` · `references/model-provider-guide.md` |
| `/spec-finish` | `spec_finish`: blockers (doctor fails, open tasks, tasks without a passing run, project checks without a passing run since the last tick, pending approvals, artifacts changed since approval, placeholders, a missing root cause) and warnings (among them the code the feature repeats from elsewhere — reuse it or say why the copy is deliberate —, and on a +ui feature the raw colours / sizes where the design system has tokens), the checks to run fresh (`--run` runs the project checks), a merge title + summary built from the spec chain, and the drift baseline (a ready written finish of a +ui feature also adds its New components to the registry `.specs/steering/design-system.md`). With the project check `guardian` on (opt-in, the user's request), finish runs dev-guardian's gate too (`references/verification.md`). A green run is evidence, not the sign-off: ask for an explicit yes on `execution` before `spec_approve`. The user then merges locally or keeps the branch — no pull requests, no CI; never merge or push on your own. | `references/verification.md` |
| `/spec-change impact · decide · track ±x` | `spec_impact` (change requests), `spec_decide` (the decision log), `spec_add_track` (escalate a feature to +tdd/+saas/+ai/+sec/+privacy/+dist/+api/+ui/+obs/+data/+port, additive, never overwrites; `remove: true` takes a track off without deleting files). | `references/change-management.md` |
| `/spec-report release · demo` | For the client: a version's report in plain words (`spec_export {format: "release"}`) and a captioned video of the running app (`dev-spec demo`). | `references/release-and-demo.md` |
| `/spec-report catalog · drift · metrics · changelog · export` | The living catalog, drift since finish, metrics + retro, release notes, the stakeholder export (`spec_export`, `spec_drift`, `spec_metrics`). | `references/change-management.md` |
| `/spec-upgrade` | After a plugin update: `spec_upgrade` audits every active feature against the current rules (status, what doctor flags, next step; review `critic` before any task is ticked, `converge` mid-execution; an m / l design approved without its Reuse & Integration — `design-reuse`: write it, re-approve the design; `guardianOffer` when dev-guardian is installed — offer its gate, never set it); with an OK, `apply` saves inferred tracks, seeds pre-1.13 approval baselines, stamps `meta.specVersion` and writes `.specs/UPGRADE.md` — never edits a spec. | `references/change-management.md` |
| `/spec-garden [--quick]` | A global check of the whole project by priority — `spec_doctor {all: true}`, plus dev-guardian's local checkup when installed; fixes only on the user's yes. | below → The garden |
| `/spec-adopt scan · reverse · coverage · import` | Brownfield: inventory the codebase (`spec_scan`), reverse-engineer steering and specs, measure coverage (`spec_scan {coverage: true}`); import a Kiro / spec-kit / OpenSpec spec, a Claude Code or Cursor plan, a Codex ExecPlan or BMAD docs → a NEW feature (`spec_import`: IDs remapped, `mapping` + `warnings` shown; then Phase 0 track confirmation and the normal gates) — Kiro steering / Cursor rules → `.specs/steering/` files (never over an existing one); `dryRun` shows it all, writes nothing. | `references/brownfield.md` |
| `/spec-setup init · guard · statusline · superpowers · templates · tracks` | `spec_init` (steering, `lang`, project checks, roles; `guardian: true` — dev-guardian's gate as the project check `guardian`, only on the user's request); guard mode (`spec_init {guard}`: in Claude Code a PreToolUse hook asks before a code edit while no feature has approved, unfinished tasks — a test file during Phase 4 and an active spike's prototype excepted; `scope` also asks for a code file no open task names in `_Implements:_`); the status line; with superpowers installed, a marked precedence block in CLAUDE.md (after an OK; `--remove` takes it out; never disables superpowers); the team's own scaffolds in `.specs/templates/` (`spec_templates`: list · init · check; the engine still appends each track's sections) and tracks in `.specs/tracks/<name>/` (`spec_tracks`: list · init · check; a valid pack is a marker track everywhere, a bad one is ignored). | `references/tooling-reference.md` · `references/steering-templates.md` · `references/project-tracks.md` |
| `/spec-tour` | A guided ~10-minute tour: one tiny real change on the user's repo through every gate, then keep / archive / remove it. | — |
| `/executeTask commit` | Conventional commit referencing the task (`Part of .specs/<feature>/ task #N.`), `Makes T-xx green`, the eval delta and emitted metrics; Phase-4 commits use `test:`. `dev-spec log <feature>` reads them back per task (+tdd: the red-first check). | `references/tooling-reference.md` |
| `/feature` | Archive (reversible, preferred) · restore · rename (deps follow) · flow (design-first) · remove (destructive: needs `confirm: true` / `--yes`, confirm with the user first) — `spec_feature`. | `references/tooling-reference.md` |
| `/roadmap · depend · backlog · milestone` | Order and dependencies between features (cycles rejected), %, blocked status, ETA from velocity (`_Size:_`), features whose open tasks plan the same files, planned-but-unspecced work, milestones (a target date for a set of features: on-track · at-risk · late · done) — `spec_roadmap`, `spec_roadmap_edit`. Don't start a feature whose dependencies aren't met without saying so. `.specs/ROADMAP.md` is regenerated automatically — never hand-edit it. | `references/tooling-reference.md` |
| `/spec-status` | Mode, tracks, phase, task progress, test/eval state, section completeness (`spec_status`; without a name, every feature). | — |

**Commands:** entry `/spec` (alias `/ds`), execute `/executeTask` (`/dsx`), status `/spec-status` (`/dss`), onboarding
`/spec-tour`; as a plugin every command is namespaced (`/dev-spec-driven:spec-doctor`); other MCP clients get them as
MCP prompts. Full table: `references/tooling-reference.md`.

## The garden — /spec-garden

ONE read-only report of everything, by priority: `spec_doctor {all: true}` (CLI `doctor --all`, exit 0 once printed — a
report, never a gate; `doctor <feature>` and `finish` stay the gates). Per item: what (its facts), why (`kinds`, once per
code), the exact command.

- **Tiers, in order.** **trust** — the record contradicts the files: a roadmap.json or .state.json that can't be read, a tick
  without its run, an approved artifact edited since, a finished feature's drift or stale finish · **blocked** — work started
  ahead of its dependency, a cycle, a step whose gate refuses · **next** — each feature's next step (spec_next_action's, its
  command), features in flight first · **hygiene** — each feature's doctor warnings, the project's own checks (once — the
  doctor repeats them per feature), what `/spec-upgrade` would apply or name · **advice** — never a blocker: the +tdd features
  the pruning pass can run on (it runs per feature; a finished one reopens), a track's steering file missing, a
  testing-standards.md naming no pruning pass, no code language recorded in tech.md while an active feature exists (an
  archived-only project gets none; `/spec-adopt code-language`), a lesson repeated in two features, dev-guardian's gate and
  the fast check offered. `doFirst`: the first five outside advice. A tech.md whose only template line left is the
  code-language slot shows two items — the steering check (hygiene) and the code-language advice: `/spec-adopt
  code-language` clears both. A revert after a finish shows as that feature's drift (the garden reads no git); `dev-spec
  metrics` names the revert.
- **The bound.** At most 120 items: past it the cut takes only what a feature's own command names again — the feature doctor
  items first, then the next steps from the bottom of the list (the features not started first) — never a trust or blocked
  item, never a project item; `more` names how many, by code, and the features (`doctor <f>` / `next-action <f>` list each).
  Past 120 trust / blocked / project items nothing is cut.
- **Cost.** About 0.1–0.2 s per active feature on real specs (86 features: ≈ 15 s — the MCP server answers nothing else
  meanwhile; spec_upgrade's audit costs the same). 0 features: the project's own items (its steering); 1: its next step.
- **dev-guardian, local by default** (the command runs it, the engine never does; dev-guardian records its own scans under
  `.guardian/`): `health_status` (its last scan, hooks, selftest warnings), its open findings (`guardian://findings/open`,
  with `--quick` too — dev-guardian's history, never a fresh check: the report names its source, "dev-guardian's last scans:
  …", and the age of dev-guardian's newest scan of any kind (health_status's last scan), and says "no findings read" when
  the resource read another folder, or none while a scan exists here) and,
  unless `--quick`, `scan_secrets` (never `verify_live`). Without its MCP tools: the result's `guardian.status` line (its
  CLI's read-only status). The test review (`/spec-review tests`), on a yes of its own: it runs the project's tests many times in a copy and deletes nothing. Two offered items, each run only on the user's own yes, never a batch's: a local SAST pass
  (`scan_sast {local_only: true}` — on a .NET solution / project file it restores and builds the project: its MSBuild code,
  its NuGet feeds; on Go it loads the modules through `go list`: module downloads, a newer Go toolchain the go.mod names,
  the C compiler over cgo files; Semgrep needs project rules or it is skipped; a missing Semgrep may pull a Docker image)
  and its full checkup (`audit_executive` + `bug_hunt`: the Semgrep registry, Trivy's database, the package registries —
  and it runs the project's own code: pip-audit's virtualenv, a .NET restore / build, its ESLint). Semgrep skipped under `local_only` (no project rules) is a gap, never retried with the registry. Its findings join
  the tiers: critical / high → trust (at most 5 + the count; all of them, each with its fingerprint:
  `guardian://findings/by-severity/critical` and `…/high`, or the result's `guardian.dashboard` line — its CLI's `dashboard
  --project .`), medium → hygiene, low / info → advice; none read → "dev-guardian: no findings read — <why>", never a clean
  line. A scanner that did not run is a gap, never 0 findings.
- **Then the user picks** — numbers, a tier, the do-first or a batch; each item through its own command and gate. A batch yes
  covers edits and runs, never an approval, a removal, a pruning or a protected test's accept: each needs its own yes. A batch
  yes never starts dev-guardian's SAST pass or its full (networked) checkup, the test review, its gate (`init --guardian`), the pruning pass
  (the user names the features) or `/spec-adopt code-language`'s review / rewrite of the existing code (identifier renames: an
  explicit yes of their own). Show an edit to steering or an artifact before writing it. A dev-guardian finding:
  `/guardian-fix <fingerprint>` on a yes (its `--verify` re-scan may reach the network and run the project's code — its
  ESLint, a .NET build, pip-audit's virtualenv: say so, its own yes).
- **Pruning on the features the user picks.** The report names the features ready for the pass, one line each; which tests
  could go is the pruning pass's answer, on the features you pick — `/spec-review <feature> prune` (its candidates, the probes
  on broken code, the verdicts; a finished feature is reopened by it; `references/subagent-execution.md` → The pruning pass).
  The report runs no probe.
- **Then** `spec_doctor {all: true}` again: what is left.

## After approval: changes, decisions, drift, metrics

- **Change request (`spec_impact`).** Every approval saves a snapshot (`.history/<phase>@<n>.md`) and joins
  `approvalHistory`. An approved artifact edited later is flagged everywhere (`changed-since-approval`;
  `next_action` → re-review; `spec_finish` blocks). `spec_impact` diffs it against the snapshot — ACs (by ID),
  design sections or tasks — and lists the tasks, tests and design sections each change reaches. Show that to the
  user; only with their OK, `reopen: true` unticks the affected done tasks, marks their evidence stale and records
  the change request (`state.changes`) — a REMOVED criterion's tasks are never redone: `retire` lists them (and
  their test rows) to delete or repoint. Then update what the change reaches and re-approve (a new snapshot).
  **Steering amendments:** requirements / design approvals record the steering that governed them (constitution, the
  tracks' files, `always` / matching `fileMatch` ones); once one changes, doctor warns
  `steering-changed-since-approval` and `spec_impact {phase: "steering"}` (no name = every feature) lists who to
  re-review and re-approve.
- **Decisions (`spec_decide`).** A decision or discovery made while planning or implementing goes to
  `decisions.md` (`D-n`, `_Affects: US-1.AC-2, T-03, <design section>_`, append-only — supersede, never rewrite).
  Briefs, the merge summary, the export and the catalog show it; doctor warns when one lands after the approval of
  what it affects.
- **Superseding.** A later feature that replaces an earlier criterion marks its new AC
  `_Supersedes: <feature>/US-n.AC-m_` instead of rewriting finished specs; the catalog (`spec_export {format:
  "catalog"}`) keeps `.specs/SPECS.md` (every feature and AC) current. A criterion that reads like another active
  feature's, or may contradict it (SHALL vs SHALL NOT, different numbers), is flagged by doctor (`cross-feature-acs`)
  and the catalog — merge, reword or declare `_Supersedes:_`.
- **Drift (`spec_drift`).** `spec_finish {write: true}` on a ready feature hashes every `_Implements:_` file;
  `spec_drift` (and a session-start line) reports what changed since. Decide with the user: update the spec
  (`spec_impact`, or a new feature with `_Supersedes:_`), fix the code, or accept and re-baseline.
- **Metrics & retro (`spec_metrics`).** Lead times, rework, forced approvals, change requests, evidence pass rate,
  velocity, the fast check's clean runs and ticks (`meta.fastCheck`), the first-pass rate (as the controller's ledger states
  it — `Task N: review rounds R` before each tick), the reverts after a finish (the CLI reads git: the finishes a revert took
  away, the finished features a later revert changed); `--write` drafts `retro.md` after finish — its steering/constitution amendments are proposals, never applied.
- **Stakeholders.** `spec_export` — an offline, printable HTML/md document (`--gherkin`: `.feature` files, steps = the
  EARS clauses; `--tracker jira|linear`: an import CSV; `--adr`: the decision log as MADR files, ADR number = D-n);
  `spec_export {format: "changelog"}` — release notes (Added · Changed · Fixed), `--milestone`; `{format: "release"}` — the client's report of a version.
- **Archive, don't delete.** `spec_feature` archive is reversible (`restore` puts the roadmap deps back).

Depth: `references/change-management.md`.

## Local automation, not CI

Saving `requirements.md` lints EARS and placeholders, `tasks.md` checks traceability, `design.md` the active tracks'
mandatory sections and the Constitution Check; session start prints feature status, drifted finished features,
cross-feature file overlaps and an outdated `.specs/`; guard mode asks before code edits while no feature has approved,
unfinished tasks (Phase 4 test files and spike prototypes excepted); the Stop / SubagentStop evidence gate sends back a
"done" without passing evidence; the optional `pre-commit` validator blocks staged EARS errors / phantom refs. Hand
security/quality to **dev-guardian** (`/guardian-review`, `/guardian-scan`) and UI work to **ui-ux-pro-max** when
present — route to them, don't duplicate them.
