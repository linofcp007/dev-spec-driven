# Improvement specs — the metric is the acceptance criterion

An *improvement spec* is a feature whose goal is not new behaviour but better internals: raise
coverage, split an oversized module, kill duplication, drop a complexity hotspot. These usually
arrive from `dev-guardian`'s `/guardian-improve`, which hands over metric-anchored seeds. This file
defines how to spec them so the loop closes with proof.

## The rule

**An improvement spec's success criterion is a re-measurable metric delta — nothing vaguer.**

"Clean up the checkout module" is not a spec; it can't be verified. "No function over 60 lines in
`checkout`, and branch coverage ≥ 45%" is — the same measurement that found the problem re-measures
it at the end. If nothing can verify "done", it isn't an improvement spec; it's a wish.

**The target numbers are per project, not universal.** Don't hardcode 60 / 45 from this doc — those
are illustrations. Where `dev-guardian` measures the metric, the threshold lives in the project's
`.guardian/budgets.yml` — and only these keys exist there: `quality.duplication_pct` (jscpd's
duplicated-lines %, project-wide), `quality.complexity` (the highest per-function cyclomatic
complexity — radon, Python only), and `perf.lcp_ms` · `perf.inp_ms` · `perf.cls` · `perf.tbt_ms` ·
`perf.bundle_size_kb` (Lighthouse, through `perf_check`). dev-guardian has **no** budget for file or
function size, nor for test coverage: take those thresholds from the project's own lint config (e.g.
ESLint `max-lines` / `max-lines-per-function`) and its test runner's coverage threshold, re-measure with
those tools, and never say dev-guardian's gate checks them. When no absolute threshold exists, make
the target relative to the baseline ("improve by X%", "no worse than today"). A Rust crate, a React
app and a billing service will each have different sane numbers.

## Writing the requirements

Turn each target into EARS acceptance criteria, phrased against the metric, and add a hard behaviour
guard so "cleaner" never means "broken". Give them the same stable `US-n.AC-m` IDs as any other spec:
`trace_check`, the tasks' `_Requirements:_` and the approval gates follow only those — a bare `AC-1`
is no ID to them: EARS flags it (`no-id`), and while no criterion carries a `US-n.AC-m` ID `trace_check`, `spec_doctor`
and the requirements approval fail (`unidentifiedCriteria`). Keep the baseline/target note as a sub-line of its criterion:

```markdown
# Feature: Refactor checkout module

## User Stories

### US-1 (P1 — MVP): A checkout module the team can change safely
**As a** maintainer, **I want** `checkout` small and covered, **so that** changes stop breaking it.

#### Acceptance Criteria (EARS)
1. **US-1.AC-1** — WHEN the refactor starts, THE SYSTEM SHALL first have characterization tests that
   capture the current observable behaviour of `checkout` (+tdd), so later steps can prove nothing changed.
2. **US-1.AC-2** — WHEN the `checkout` module is built, THE SYSTEM SHALL contain no file over 300 lines
   and no function over 60 lines.
   (Baseline: 1 file @ 912 lines, 3 functions > 60. Target: 0 / 0.)
3. **US-1.AC-3** — WHEN the test suite runs, THE SYSTEM SHALL reach a branch coverage of `checkout` ≥ 45%.
   (Baseline: 24%. Target: ≥ 45%.)
4. **US-1.AC-4** — _(when the improvement is speed)_ WHEN load-tested at the expected rate, THE SYSTEM
   SHALL keep the p95 latency of `/api/checkout` ≤ 400ms and the JS bundle ≤ 250KB.
   (Baseline: p95 820ms, bundle 310KB. The bundle target from `.guardian/budgets.yml` → `perf.bundle_size_kb`
   when set — Lighthouse's page weight; the p95 from the project's load test, e.g. k6 — no budgets.yml key holds it.)
5. **US-1.AC-5** — _(when the improvement is systemic security)_ WHEN any query in `orders` is built,
   THE SYSTEM SHALL use parameterized statements (0 raw-string SQL), with 0 injection findings from
   `scan_sast` in the module.
6. **US-1.AC-6** — _(when the improvement is deletion)_ WHEN the dead-code scan runs (`knip` / `vulture`
   / `deadcode` / `cargo-udeps` per stack), THE SYSTEM SHALL report 0 unused exports in `<module>`,
   with every removed symbol proven unreachable (no reflection / dynamic route / public API /
   feature-flag caller — verified by grill) before deletion.
7. **US-1.AC-7** — _(mandatory)_ WHEN the refactor is done, THE SYSTEM SHALL keep its observable
   behaviour unchanged: all existing tests and the characterization tests of US-1.AC-1 stay green.
```

Pick only the criteria that fit the improvement (US-1.AC-1 and US-1.AC-7 always):
- **Speed** (US-1.AC-4): only for a path *measured* over budget — profile first, never speculative.
  Each candidate speed-up is an experiment first (`/spec-spike`, one worktree per candidate, dev-guardian's
  guardian-performance skill, its experiment protocol); a win kept beyond the runs' spread becomes this spec, its METRIC line the
  baseline — never a claimed "N× faster" without the before / after numbers.
- **Security** (US-1.AC-5): only for *systemic* hardening. A live critical/high vuln is not an
  improvement spec — it blocks and is fixed via guardian-review/leak/panic. Don't backlog an active
  vulnerability.
- **Deletion** (US-1.AC-6): if reachability is uncertain, deprecate (mark + log + one cycle) instead of
  deleting.

## Track and flow

- **Track:** usually `core`; add **+tdd** whenever behaviour must be pinned before moving code
  (almost always, for refactors). The red-green here is: write characterization tests → refactor →
  tests still green.
- **A refactor that moves behaviour** (to another language, framework or module layout — a port, a rewrite): turn on
  **+port** too. Its `[PORT]` criteria (`US-1.AC-36` / `37`) are this file's US-1.AC-1 and US-1.AC-7 made checkable — the same
  outputs and errors on a named corpus — and its fence holds every cleanup until the differential check passes
  (`references/port-patterns.md`).
- **Grill first:** before touching the code, grill the requirements (`spec_clarify`, the user's
  `/clarify --grill` — or `/guardian-grill` on the current module) so you understand the branches you're about to
  move. Fold that Shared Understanding into the requirements — it's free RFC.
- **Exit = re-measure:** the feature is done when the measurement re-runs and shows the target deltas
  met — `dev-guardian`'s gate, `quality_check` and `perf_check` for what they measure (with the project
  check `guardian` set, `/spec-finish` runs the gate itself), the project's own lint / coverage tools for
  the rest. Record the before/after in the spec's completion note so the improvement is auditable.

## The loop this belongs to

```
guardian gate (measure)  →  /guardian-improve (seed specs)  →  /clarify --grill (understand)
        ↑                                                              │
        └──────────────  re-run gate (prove the delta)  ←── execute ───┘
```

Keep improvement specs small — one module or one metric per spec. A spec you can't re-measure in one
gate run is too big.
