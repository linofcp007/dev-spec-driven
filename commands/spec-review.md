---
description: Review a feature (branch, converge, simplification, feedback, a prompt change), a screen's buttons or the project's tests.
disable-model-invocation: true
argument-hint: "[feature] [branch | converge | simplify [--subagents] | prune | e2e | buttons <url> | tests | comment | feedback … | prompt]"
---

Use the **dev-spec-driven** skill, review loops. Args: $ARGUMENTS (default mode: `branch`). The protocols:
`${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/subagent-execution.md` (converge, verify, the simplification,
pruning and e2e passes).

**Duplicates first** (branch · converge · simplify): `spec_scan {duplicates: true, name}` — its `existing` runs go to the
reviewer as candidate findings, its `within` runs to the simplifier; each is verified like any finding (a repeat the spec
asks for, or one a report lists under "Duplicated on purpose", is none). A +ui feature of a project with a design-system
registry: `spec_scan {designSystem: true, name}` too — its `problems` and `raw` values go to the reviewer the same way.

**branch** — a local pre-merge review of `git diff <merge-base>..HEAD` (`git merge-base <base-branch> HEAD`; it reads
commits only — commit the feature's work before it) against the whole chain: spec compliance (the design, every AC); the
**Constitution** — `.specs/steering/constitution.md`, a break justified in the design's Complexity Tracking or sent back;
each active track's checks (`track-checklists.md` beside the protocols); security always; **Written rules** — the
`CLAUDE.md` / `AGENTS.md` files and the comments around the changed code, a break quoted with its file:line; **History** —
lines the branch rewrites (`git log -L` / `git blame`): a fixed bug
brought back is Critical. **Verify before you report.** Each Critical / Important finding: does it exist at HEAD, did
this branch introduce it, is it not what an AC or `decisions.md` asks for? Rate each 0–100: **0** not real or pre-existing ·
**25** might be real, unverified · **50** verified but minor · **75** verified and likely hit · **100** direct evidence.
With a subagent tool, write the diff to `.specs/<feature>/.execution/review.diff` and dispatch one
`dev-spec-driven:spec-verifier` per finding (the finding verbatim, the diff, the merge base and HEAD, the feature folder) —
in parallel; without one, check each yourself and say so. Report the findings rated 80 or more by severity, the rest one
line each under "Unconfirmed (below 80)", and ledger each 50–79 one `Final review: unconfirmed (NN): …` and each one refuted
as pre-existing or not in the diff with its `Exists at HEAD` line yes (checked yourself: your answers to the first two
questions, and none of intended, disproved by a run, silenced on purpose, no rule says so, nitpick applies)
`Final review: refuted (NN, <why>, real at HEAD): …` — residues `/spec-finish` files (`subagent-execution.md` → Closing;
any other refutation is none); then `trace_check {name}` (`matrix: true` for the traceability matrix).
**A review panel** (`spec_next_action {name}`'s `reviewPanel`) with a subagent tool: the reviewers are fresh — write the
package as above and dispatch, in one message, one final-mode `dev-spec-driven:spec-reviewer` on the most capable model and
one on each panel model not already it (`model` on each), instead of reviewing yourself; merge their findings, then verify
each merged finding once (`subagent-execution.md` → Review on more than one model). Ledger `Final review: ×N (requested …)`.
Without a subagent tool: review yourself as above, say there was no panel, and ledger `Final review: ×1 (requested …) —
inline, no panel`. The ledger: `.specs/<feature>/.execution/ledger.md` (no `.execution/` yet: create it with a
`.gitignore` holding `*`). A task done inline writes no ledger line — if you did one after the review, run it again.

**converge** — the feature AC by AC against the code: `spec_status` + `trace_check {name, code: true}` (+ on a finished
feature `spec_drift {name}`: its changed files go to the reviewer, the baseline only says that they changed), then
`dev-spec-driven:spec-reviewer` in converge mode (inline without subagents): per AC implemented (file:line)? tested
(T-ID)? → ✅ / ❌ / ⚠️, with proposed tasks (an ❌ checked by a `dev-spec-driven:spec-verifier` before it costs a task).
With a review panel: one converge reviewer per model beside its own — an AC is ✅ only when every model says ✅, every ❌
still verified, the tasks merged by AC and files.
A gap that needs another AC, design decision or test is no task:
`/spec-change <feature> impact`. After a drift, an ❌ the change didn't intend is a regression of a shipped AC
(`/spec-bugfix`, not a task); one it intended is a spec change. Append only the tasks the user approves —
`spec_append_tasks {name, tasks}` — then, on their yes, re-approve `tasks` with `spec_approve`.

**simplify [--subagents]** — optional, every task done, **before** `/spec-finish`: behaviour-preserving cleanups of the
lines the branch added or changed — never a test, a contract or code the feature didn't write (a smell there → the
backlog). The baseline green first; one change at a time, its covering tests, its own commit; a red test → undo it.
Don't run Claude Code's built-in `/simplify` inside the pass (it applies everything in one go). Under **guard mode** each
edit asks the user — say so first. `--subagents`: `dev-spec-driven:spec-simplifier`, under guard mode in the foreground
(`run_in_background: false`). The report, `.specs/<feature>/.execution/simplify-report.md`: `## Baseline` · `## Changes`
· `## Dropped` · `## Left alone` · `## Final runs` LAST — one line per run, `` - `<the exact command>` → exit 0 (212 passing) ``.
On a **+port** feature: only after the differential check is ticked, only Deferred Improvements that keep the behaviour, its
`_Verify:_` among the final runs.
Then a simplify-mode `spec-reviewer`, after an inline pass too: a confirmed finding is **reverted** (`git revert <sha>`),
never repaired; a revert that conflicts is aborted (`git revert --abort`) and stops the pass. Re-record each changed
task's `_Verify:_` (`node "${CLAUDE_PLUGIN_ROOT}/cli/dev-spec.js" done <feature> <n> --run`) and the project checks,
each under its `meta.checks` name (`… finish <feature> --run`) — never add checks just to record a run.
Never "behaviour unchanged" without the runs.

**prune** — optional, a +tdd feature with every task done (or a finished one, which then reopens): the tests that no longer
earn their place (`test-patterns.md` → Test value and pruning), removed only on the user's word. The map:
`trace_check {name, matrix: true, code: true}` (each row's `tests[].files`) — never a criterion's last planned test (an AC,
EC, NFR or SC left with none) nor an eval / load row; a test of an AC a shipped feature retired (`supersededBy` without
`supersedePending`) is never pruned: it fails once the superseding feature ships, so name it — it needs a `/spec-change` on
its own feature. Then a prune-mode `dev-spec-driven:spec-reviewer` (inline without a subagent tool): its `same-path` /
`no-kill` candidates with their probe requests, then prune (what still guards each criterion the test covers) · keep ·
strengthen per candidate. You run the probes — a tracked, clean file only, restored from a hash-checked copy, each test of
a pair run alone; no shell, no probe, so no pruning (`subagent-execution.md` → The pruning pass). The report:
`.specs/<feature>/.execution/prune-report.md`. Say the churn first (test-plan, then tests, then tasks — each unforced: every
criterion keeps a planned test; on a finished feature execution and a new finish too) and batch the feature's prunings. On the user's yes: the rows out of `test-plan.md`, `spec_impact {name, phase: "test-plan"}`'s
`retire` applied, a deleted file out of every done task's `_Implements:_`, each test removed whole, at guard level tests each
changed protected test accepted (`feature protect <feature> <file> --accept --reason "pruned: …"` — the record
dev-guardian's test-integrity finding is answered with; without guard tests that record is the test-plan re-approval),
then the re-approvals.

**e2e** — optional, every task done and every review back: each criterion of `trace_check {name, matrix: true}` walked
in the running app by a fresh `dev-spec-driven:spec-e2e-tester` through a Playwright MCP the user added, a FAIL confirmed
by a second tester before it costs a task (`subagent-execution.md` → The e2e pass) — where the project runs browser tests,
a test made from its steps comes first. No such server, no running app or no
subagent tool → say it was skipped, never a pass. It ticks no task and records no run. The dispatch names the app's URL
and the evidence folder's absolute path — made first, under an `.execution/` with a `.gitignore` holding `*`, the app's
URL in its `origin` file (dev-spec's e2e hook refuses a typed navigation anywhere else but this machine). It never says
how to check a criterion. If you can't read the e2e pass, say so and stop: never improvise one.

**buttons `<url>`** — every button and link of a running screen pressed once, on any app, with or without `.specs/`:
`node "${CLAUDE_PLUGIN_ROOT}/cli/dev-spec.js" buttons <url>` (nothing is sent). Read
`${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/button-walk.md` first: the suspects' cause in the code, the others' names
against what they did, the report in plain words. No Playwright → give the user the line it prints; never install it unasked.

**tests** — which tests would say something if the code broke, on any git project, with or without `.specs/`:
`node "${CLAUDE_PLUGIN_ROOT}/cli/dev-spec.js" test-review` (a copy; nothing is deleted). Read
`${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/test-review.md` first: say how long it takes, read the candidates before you show
them, and change a test only on the user's yes for it. One feature's tests against its plan: **prune**.

**comment `[phase]`** — the user comments on the plan in their own browser instead of quoting it in the chat:
`node "${CLAUDE_PLUGIN_ROOT}/cli/dev-spec.js" comment <feature> [phase] --json` in the background (it opens the page and ends when they
send; `--file <path.md>`: any document). Then each comment as in **feedback**: change the artifact or say why not, one by one, and run
it again — the open page loads the new version with what changed marked. `"decision": "fine"` is not an approval: ask for it in the chat,
as always.

**feedback `<comments>`** — read them all, verify each against the code and the spec
(`${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/review-feedback.md`): an AC violation → fix it, cite the AC ·
a spec change → take it to its phase · out of scope / YAGNI → push back citing the spec · quality → fix with a test · a
nit → if cheap · a rule for every later task → fix it here, then propose it as a steering amendment, written on the
user's OK · unclear → ask. One at a time, the covering tests after each, fresh evidence (`spec_complete_task`). Each
confirmed fix gets its cause as a lesson (`spec_decide {kind: "lesson", cause, target}`, never a guess — the finish
batch amends the guidance once). Reply with the change or the evidence, never performative agreement.

**prompt** (+ai) — a prompt change lands only with its eval delta (golden's median better or held against the
baseline's spread, adversarial held, regression intact), its cost delta and a bumped `prompts/vN.md`; without eval
results it waits for the harness (`/eval`).

Respond in the user's language (EN / PT / ES).
