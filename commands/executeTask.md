---
description: Implement a feature's next task (or task N) with evidence; --subagents adds an implementer + reviewer per task.
disable-model-invocation: true
argument-hint: "[feature | task number] [--subagents] [--autopilot [all|run] [until <story|feature>] [away]] | commit [note]"
---

Use the **dev-spec-driven** skill, Phase 6 (Execute). Target: $ARGUMENTS

**Inline (default).**
1. `spec_next_task` — the first open task whose `_Depends:_` tasks are all done, or the number given. A `skipped` or
   `blocked` task means its dependencies first or a wrong plan (`spec_doctor` → `task-deps`) — never tick around it.
2. The loop per track: core implement-and-test; +ai prompt iteration gated on the eval delta, in a new `prompts/vN.md`;
   +tdd the **micro-cycle** — one behaviour at a time: the test first, watch it fail for the right reason, the minimal
   code, refactor only on green; code written before its test is deleted and redone. The micro-cycle's
   red flags for a NEW behaviour's test (a pass on its first run, a failure you can't explain) spare a guard test, a
   characterization test of existing code and a T-ID an earlier task already turned green: they pass at once by design —
   never make them fail artificially.
3. **Search before you write** — reuse, else extend, else create: the design's Reuse & Integration, then the codebase by
   concept and synonyms. Stay inside the task's `_Implements:_` files: a unit elsewhere is a plan change
   (`spec_append_tasks`; the scope guard asks) — never edit an existing test your task's `_Implements:_` doesn't name
   (`guard tests` protects them) —, and a refactor you notice is filed, not done —
   `spec_roadmap_edit {kind: "backlog", action: "add", name: "refactor-<topic>", note: "refactor: <smell> in <files>"}`.
4. **A +ui task that changes what renders** (size m / l or none): once its `_Verify:_` is green, the visual review — the
   build captured beside the design's reference, state by state, judged by `dev-spec-driven:spec-ui-reviewer` from the
   images alone (`${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/ui-review.md`); fix its Blockers, and the
   Majors a fresh reviewer confirms, before the tick; after a fix round, a verdict pass on what was found. No reference:
   the floor alone (`ui-review.md` → 1) — never "matches the design"; no capture tool or no subagent tool: say it was
   skipped — never that it passed.
5. **Evidence before claims** — run the task's `_Verify:_` fresh and tick with `spec_complete_task {name, number,
   evidence: {command, exitCode, summary}}`: the `_Verify:_` command itself (several: all of them joined with ` && `). A
   non-zero exit refuses the tick (an `_Expect: fail_` task is proven by its red run); a note alone leaves a runnable
   `_Verify:_` unverified. Or `node "${CLAUDE_PLUGIN_ROOT}/cli/dev-spec.js" done <feature> <n> --run` — with a fast check
   (`meta.fastCheck`: next_task's and the brief's `fastCheck`, run alone after each small edit) it runs that first while it isn't clean.

**Can't run the `_Verify:_` yourself?** Don't tick — name the command and ask the user to run it and paste the output (or
the line above); never send a subagent to look for a shell. A wrong tick: `spec_complete_task {name, number, undo: true,
reason}`.

**`--subagents`** — `${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/subagent-execution.md`: its preconditions
(doctor ready, tasks approved, not on the default branch, `trace_check` passing, baseline green), then per task
`spec_task_brief {write: true}` → on `preflight: true` its pre-flight (`dev-spec-driven:spec-critic`, `Mode: brief`; the
decisions it finds settled before the dispatch) → `dev-spec-driven:spec-implementer` → on `uiReview: true` the visual
review (`dev-spec-driven:spec-ui-reviewer`; its Blockers, and the Majors a fresh reviewer confirms, are fixed first) →
`dev-spec-driven:spec-reviewer` (with the duplicate detector's file — subagent-execution.md §4; each Critical / Important
finding and each ❌ checked first by one `dev-spec-driven:spec-verifier` per finding — 80 or more opens a fix round; a new
unit that is a duplicate in the existing codebase is Important) → `spec_complete_task` after a clean review. Stop at every
`**Checkpoint:**` (past it only on the user's word); `inlineOnly` tasks run inline; `spec_next_task {waves: true}`
plans parallel waves. The final review starts from `spec_scan {duplicates: true, name}`: its `existing` runs are the
reviewer's candidate findings, verified like any other — and, on a +ui feature of a project with a design-system registry,
from `spec_scan {designSystem: true, name}`: its `problems` and `raw` values are candidates too.

**`--autopilot [all|run] [away]`** (Claude Code 2.1.163 or later; the user's own typed line grants it — you never turn it on yourself; the
feature is named — none with `run`: `/executeTask <feature> --autopilot`): a Stop hook sends you back while the approved tasks up to the next
`**Checkpoint:**` are open (with `all` or `run`, every task) — don't stop to ask whether to continue. End every stop the user must decide
(`subagent-execution.md` → Where autonomy stops) with a line `Status: NEEDS_CONTEXT — <the question>` or `Status: BLOCKED —
<why>`: the autopilot pauses on it. Only a ticked task counts as progress — 3 stops without one end it (under `run`, that feature: the run goes on with the next). `away` (the approval
guard on; at ask it refuses approvals): AskUserQuestion is refused — take the reversible path and record it with `spec_decide`.
Any message of the user's ends it. `all` (`/executeTask <feature> --autopilot all`) covers every task of the feature, across its
checkpoints (each summarized, not presented — what that loses: `subagent-execution.md` → More autonomy); `run`
(`/executeTask --autopilot run`, no feature) runs the roadmap's runnable features one at a time (`subagent-execution.md` →
The autopilot). `until` sets where it stops: `/executeTask <feature> --autopilot until US-3` runs the feature's tasks up to US-3's last
one and none after (the checkpoints on the way summarized, as under `all`; refused when another story's tasks sit
before that last one);
`/executeTask --autopilot run until <feature>` runs the queue up to that feature. `dev-spec run plan [<feature>] --until
<story|feature>` prints what it would take and the line to type. The line holds only the command's flags, task numbers, the
feature and these words (the word after `until` too) — any other word refuses it; a feature named `all`, `run`, `until` or
`away` goes before the flag (`/executeTask run --autopilot`). Asked in words ("work alone until the Google login works"):
find the ONE story or feature they mean (`subagent-execution.md` → The autopilot) and give them its line — never type it.

**`commit [note]`** — draft a conventional commit (`type(scope): summary`) whose body cites the chain: `Part of
.specs/<feature>/ task #N.`, `Makes T-xx green` (+tdd), the eval delta (+ai); Phase 4 tests and a red regression test in
their own `test:` commit. Commit only if the user asked.

After the last task: `/spec-review <feature> converge` if you doubt an AC is delivered, optionally
`/spec-review <feature> simplify`, then `/spec-finish`. Blocked? Pause and discuss — never improvise outside the design.
Respond in the user's language (EN / PT / ES).
