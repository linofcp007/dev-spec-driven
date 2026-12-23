# Bugfix flow (systematic debugging)

`/spec-bugfix` — or `spec_create {kind: "bugfix"}` / `dev-spec bugfix "<name>"` — scaffolds a light spec
for a defect: `bug.md` (reproduction · expected vs actual · **root cause** · fix · regression test), a
one-story `requirements.md` whose criterion is the corrected behaviour as `IF … THEN THE SYSTEM SHALL …`,
a regression test plan (`T-01` reproduces the bug, `T-02` guards the neighbouring behaviour) and two
tasks — the failing regression test, then the fix (the reproduction and the root cause are written in `bug.md` and
gated by its approvals, not tasks). It sits between Vibe (no discipline) and a full Spec (too heavy for one defect), and
it is not Bounded mode either: Bounded (a short design in chat for a contained change to an existing flow)
has no reproduction, root cause or regression test — a real defect needs all three.
Adapted from the `systematic-debugging` skill of [obra/superpowers](https://github.com/obra/superpowers) (MIT).

**Prefill what you already know (1.21)** — in the same `spec_create` call, not by reading the four scaffolds back and
rewriting them: `reproduction` → `bug.md → Reproduction`, `rootCause` → `bug.md → Root Cause` (only once you have
the evidence), `condition` / `behaviour` → `US-1.AC-1` (`IF <condition> THEN THE SYSTEM SHALL <behaviour>`, localized;
`behaviour` also fills `bug.md → Expected`). CLI: `--reproduction`, `--root-cause`, `--condition`, `--behaviour`. A
text left out stays a slot; `prefilled` / `prefillSkipped` say where each landed (an existing file or a project
template is never touched). `includeBody: true` returns every created scaffold (`bodies`), so what's left is edited
without a Read. The gates don't change: a prefilled Root Cause counts only as real prose (no slot, no `> **TODO**`,
not only `[brackets]`), and the human still approves `bug.md` before any fix.

## The iron law

**No fix before the root cause is known.** `spec_doctor` fails the `root-cause` check until
`bug.md → Root Cause` holds real content — the cause *with evidence*, never "probably". A symptom fix
that makes the error go away without explaining it is a new bug waiting. A root cause that shows a gap in the guidance,
a bad example that was copied or a tool that pushed the code there is also a lesson (`spec_decide {kind: "lesson", cause,
target}` — `references/subagent-execution.md` → 7b), amended once at the finish.

**And no fix before the human approved that root cause.** "Fix this" / "corrige isto" / "arréglalo" asks for the
outcome — it is **not** an approval of the root cause you found, of the test plan or of the tasks. After writing the
reproduction and the root cause, **stop**: present them (the evidence, the one-line cause, the fix you propose, the
regression test that will prove it) and ask for the approvals. Nothing under the product code changes in that turn.

The engine enforces it at every step, not only in doctor:

- **Approvals.** A bugfix has no design of its own: `bug.md` stands in for it. The **requirements** gate checks
  `bug.md → Reproduction`; the **design** approval signs off `bug.md` (and any track sections in `design.md`) and
  is refused until `Root Cause` is filled. It is pending like any other gate (`pendingGates` looks for `bug.md`,
  not a `design.md`), so `spec_next_action` asks for it, `gatesOk` counts it and `spec_finish` blocks without it.
  Its snapshot and fingerprint are `bug.md`'s, so an edit to the root cause after approval shows up as
  `changed-since-approval` and in `spec_impact --phase design` (sections keyed `bug.md: Root Cause`). A bugfix has
  no Phase 4 (`tests`) gate: its failing regression test is task 1. Once the user has reviewed `bug.md`, the test
  plan and the tasks and says go, `spec_approve {through: "tasks"}` records requirements → design →
  test-plan → tasks in one call, each through its own gate.
- **Execution gate.** While `Root Cause` is unfilled (a design approval forced over it, or the section emptied
  since), `spec_complete_task` (and `dev-spec done --run`, which then runs nothing) **refuses the fix** — every task
  after task 1, the regression test — with nothing recorded and nothing ticked. A tasks.md that has a task writing
  the root cause (the first task naming `bug.md` and the root cause that carries no `_Makes green:_` / `_Verify:_` —
  task 2 of a bugfix scaffolded with four tasks) moves the line there: every task after it is refused instead. That
  task itself can be ticked, but while `Root Cause` is still empty the result carries `rootCausePending: true` and a
  note, and a later task's refusal says the section is still empty (never "do task 2 first" for a task already ticked).
- **Finish.** `spec_finish` blocks on an unwritten root cause; the merge summary quotes the Root Cause and Fix.

## The four phases

Phases 1 and 2 are written in `bug.md` and signed off by the requirements and design approvals — no task stands for
them; phases 3 and 4 are the two scaffolded tasks, so after the tasks approval `spec_next_action` names task 1, the
regression test. (A bugfix scaffolded before this had four tasks — 1 reproduce, 2 root cause, 3 the red test, 4 the
fix; it stays valid as it is: tick 1 and 2 with a note, `dev-spec done <f> 1 --evidence "…"`, once `bug.md` holds them.)

1. **Reproduce** (`bug.md → Reproduction`). Read the error completely — message, stack trace, line numbers. Find the
   exact steps / input / environment that trigger it *every time*. Can't reproduce? Gather more data (logs,
   inputs, versions); don't guess. Check what changed recently (`git log`, dependency bumps, config).
   Write the steps in `bug.md → Reproduction` — the requirements approval checks it.
2. **Root cause** (`bug.md → Root Cause`). Trace the bad value backwards to where it originates. In a multi-component
   path (API → service → DB, build → package → deploy), instrument each boundary once and run it, so the
   evidence shows WHERE it breaks before you theorise WHY. Tag every instrument line `DEBUG-<slug>` (`<slug>` is
   the bugfix's folder name — in its log text or a comment beside it), so its removal is one search. Compare with
   a working example of the same pattern in the codebase and list every difference. Form ONE hypothesis ("X is the cause because Y"),
   test it with the smallest possible change, and keep the evidence. Fill `bug.md → Root Cause` — the design
   approval is refused until it is.

   **→ Gate: STOP here.** Fill the criterion (`US-1.AC-1`: the real condition and the correct behaviour), the test
   plan's File column and the tasks' `_Verify:_` commands, run `spec_doctor` (fix what each gate up to tasks refuses —
   `nextGate` is only the first), and present the reproduction, the root cause and its evidence for the approvals
   (requirements, design = `bug.md`, test-plan, tasks). Wait for the yes.
3. **Failing regression test** (task 1). Write `T-01` so it reproduces the bug and watch it fail *for the
   right reason* (the wrong behaviour, not a typo or a missing import). The scaffold marks task 1 **`_Expect: fail_`**
   with a `_Verify: [command that runs T-01]_` slot — fill in the real command (and add guard test `T-02`):
   its failing run is then the recorded proof (`node "<clone>/cli/dev-spec.js" done <f> 1 --run` while the test
   fails — the line the tool's note prints, path resolved; a passing run is
   refused — `unexpected-pass`, the test doesn't reproduce the bug yet; so is a failure whose output shows the test
   never ran, such as a missing test file or module — `couldNotRun`). Paste the red output in the report. This
   is the proof the fix fixes *this* bug. **No shell to run it?** Ask the user to run the test and paste the output
   — don't write the fix on a red you haven't seen, and don't send a subagent (or a tool search) to find a shell:
   stop and ask.
4. **Fix** (task 2). One change that removes the root cause — not a bundle of "while I'm here"
   improvements. Remove the instrumentation before task 2's run: `git grep -n --untracked -E
   'DEBUG-<slug>([^[:alnum:]_-]|$)' -- ':(exclude,glob)**/.specs/**'` prints nothing (`--untracked`: a file you created
   while tracing is searched too; the boundary keeps a longer slug's tags, `DEBUG-<slug>-…` — another bugfix's —, out; the
   pathspec leaves out every folder named `.specs`, a code folder of that name too — `bug.md`'s quoted evidence is no
   instrument line, so it stays; it finds only the tagged lines — an untagged one stays, so tag every one). Run `T-01`,
   `T-02` and the full suite (`_Verify:_` records the evidence). Consider defence in depth: should the invalid value also
   be rejected at the boundary where it entered?

**Checkpoint:** the reproduction steps no longer reproduce the bug, the full suite is green and that `git grep -n
--untracked -E 'DEBUG-<slug>([^[:alnum:]_-]|$)' -- ':(exclude,glob)**/.specs/**'` prints nothing. Close with
`/spec-finish` — the merge summary carries the root cause and the fix from `bug.md`.

`T-02` guards behaviour that already works, so it passes before the fix too: it sits in no task's `_Makes green:_`
(only `T-01` does, on task 2 — the fix), so doctor's `red-green` check asks no red run for it. Never make a guard test fail
artificially — and never list it under `_Makes green:_`, or `red-green` will (rightly) ask for a red run it can't have.

## A security bug

The same four phases, with the attack as the reproduction:

- **Reproduce with the attack itself** — the exact request: who sends it, with which session, what comes back. Against a
  local or test instance the user owns, never production and never a real person's account or data. A leaked secret is
  replaced first, before any of this: the fix does not take back what was read.
- **`T-01` is the attack**, on the real route: user B asks for A's record, the eleventh password, the extra `role`. It asserts
  the answer AND that nothing changed. Red while the hole is open.
- **The root cause is the missing rule, not the one request** ("the query does not name the owner", not "order 41 was
  readable"). Say it without naming the file, then **look for the same cause everywhere else** — every route that reads by an
  id, every caller of that helper — and put the table in `bug.md` (place · same cause? · why). Siblings with the same cause go
  into this fix, each with its row in the test plan; three or more ask for one guard that makes it impossible.
- **Run the attack again at the end**, and one variation of it (another method, another id, no session), before the finish.

## When a fix doesn't work

Stop and return to phase 1 with what you learned. After **three** failed fixes, stop fixing: each fix
revealing a new problem somewhere else is the signature of a wrong architecture or a wrong mental model,
not bad luck. Say so to the human and discuss before attempt four.

## Red flags — stop and go back to phase 1

| Thought | Reality |
|---|---|
| "Quick fix now, investigate later" | "Later" never comes, and the quick fix hides the evidence. |
| "Just try changing X and see" | That's guessing. Form a hypothesis you can state and test. |
| "It's probably Y, let me fix that" | "Probably" isn't a root cause. Find the evidence. |
| "The user said 'fix it', so the root cause is approved" | "Fix it" asks for the outcome. Present the root cause and wait for the `bug.md` approval. |
| "Several changes at once will be faster" | You won't know which one worked — or which one broke something else. |
| "The test is hard to write, I'll verify manually" | Then the bug can come back silently. The regression test IS the fix's proof. |
| "I can't run the test here, I'll write the fix anyway" | An unseen red proves nothing. Ask the user to run it. |
| "One more fix attempt" (after two failed) | After three, question the design, not the line. |

## If the bug is bigger than it looked

A bug whose fix needs a design decision, a new interface or several stories is a feature in disguise.
Say so, and escalate: turn it into a Spec-mode feature (`/spec`), keep `bug.md` as its context, and
reuse the regression test as the first planned test.
