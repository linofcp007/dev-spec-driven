# Reference index — which file when

Read on demand — never preload everything. `SKILL.md` names the file a phase needs at the point it needs it; this is
the whole library.

**Workflow and tooling**
- `references/phase-guide.md` — the detail behind SKILL.md's pipeline: the sizes, `.specs/` and steering, what each phase's artifact
  holds, the steps, the Phase 4 gate, the task markers, what to present at a gate, `spec_next_action`'s order
- `references/tool-catalog.md` — which MCP tool when (start · gates · execute · change · project), the runnable CLI line
- `references/tooling-reference.md` — the MCP tools, prompts + resources, the CLI, the hooks, doctor checks, command
  table, annotated `.specs/` tree, roadmap, commit format
- `references/workflows.md` — the supporting commands (bugfix, spike, finish, impact, upgrade, import, templates,
  guard, review, commit, roadmap…), after-approval work (change requests, decisions, superseding, drift, metrics,
  exports) and the local automation
- `references/track-checklists.md` — per active track: the acceptance criteria to consider, the mandatory design
  sections, the test / eval plan additions, the task markers and the "done" checks before finishing
- `references/classification-matrix.md` — Phase 0: the decision procedure, each track's "turn it on if" table, the
  `classification.md` format; worked examples: `references/classification-examples-saas.md` /
  `references/classification-examples-ai.md`
- `references/project-tracks.md` — a team's own track pack in `.specs/tracks/<name>/`

**Modes and flows**
- `references/brownfield.md` — adopting SDD in an existing codebase (scan → constitution → reverse-specs → integration)
  + importing Kiro / spec-kit / OpenSpec specs, plans, Codex ExecPlans and BMAD docs
- `references/design-first.md` — the design-first phase order and spikes (investigate → decide)
- `references/bugfix.md` — systematic debugging as a light spec (reproduce → root cause → approval → red regression
  test → fix), the prefill of `spec_create {kind: "bugfix"}`
- `references/improvement-specs.md` — internal-improvement work (the metric delta is the acceptance criterion)
- `references/change-management.md` — after approval: snapshots + approval history, `spec_impact` + reopen, decisions,
  `_Supersedes:_`, the catalog, drift, archive/restore, metrics, roles + fast-forward, export + release notes, upgrading

**Writing the spec**
- `references/ears-guide.md` — full EARS syntax, all 5 patterns
- `references/steering-templates.md` — all 17 steering-file templates (incl. `distributed.md`, `api.md`, `ui.md`, `data.md`,
  the optional `glossary.md` and the design-system registry `design-system.md`), scoped steering (front matter inclusion modes), project templates in `.specs/templates/`
- `references/example-spec.md` — end-to-end example, `core +tdd` auth · `references/example-spec-combined.md` —
  `core +tdd +saas +ai`
- `references/critical-flows.md` — a critical flow (stock, coupons, balance / credits, bookings, invites, quotas,
  payments, webhooks): each read-decide-write settled in the database (unique constraint → conditional update → row lock),
  webhooks, idempotency keys, server-side prices, the "twice" and "two at once" integration tests
- `references/exposed-surface.md` — what a stranger can reach without +sec (a login, a record read by its id, an admin area,
  an upload, an address someone types, a shared link): the question, the pattern and the test of each, the two-user test

**Executing and verifying**
- `references/verification.md` — evidence before claims: the gate, `_Verify:_`, `_Expect: fail_`, reason codes, pipes,
  project checks, the Stop gate, what to do without a shell
- `references/subagent-execution.md` — Phase 6 with subagents: brief → implementer → reviewer → verify the findings →
  fix loop, ledger, checkpoints, the SubagentStop gate, the simplification pass, the e2e pass (every criterion walked in a
  browser), model selection, converge mode, review on more than one model (`meta.reviewModels`)
- `references/test-patterns.md` — naming, T-IDs in test names, `_Expect: fail_`, AAA, table-driven and property-based
  tests, the micro-cycle, anti-patterns
- `references/code-reuse-and-quality.md` — search before you write, reuse / extend / create, module boundaries, code
  smells, the simplification pass, the refactor backlog
- `references/ui-review.md` — the visual review of a +ui task: the reference per view, capturing the same state on both
  sides, the image-only reviewer, INVALID → recapture, the floor without a reference (320 px, 200 % zoom, focus), the
  worst-case capture, the fix loop, the verdict pass after a fix, what to capture per view (each state at one width, the
  worst case at every breakpoint)
- `references/button-walk.md` — every button and link of a running screen pressed once (`dev-spec buttons`): the steps file, reading
  the suspects, where the cause usually is, what it can't see
- `references/test-review.md` — which tests would go red if the code broke (`dev-spec test-review`): running it, reading its lists (may go ·
  may be merged · to strengthen · to read), what never to delete, evals that prove nothing
- `references/critic-review.md` — the deep review before a gate: who reviews by size (the critic, a cold read, two
  critics at l), keeping reviewers fresh, the triage (fix · contest · ask), the one re-audit
- `references/review-feedback.md` — handling review comments against the spec · `references/red-flags.md` — the
  rationalizations that precede skipping each phase

**For the client**
- `references/release-and-demo.md` — the report of a version in plain words (this version · since the last report · since the
  beginning) and the demo video of the running app: writing the notes, the steps file, what to look at before sending

**Per track**
- +saas: `references/scale-design-template.md` (the 5 sections, filled) · `references/saas-patterns.md` (caching,
  queues, rate limiting, idempotency, multi-tenancy) · `references/load-testing-patterns.md` (k6/Artillery)
- +ai: `references/mandatory-ai-design-sections.md` (the 10 sections, filled) · `references/eval-suite-patterns.md` ·
  `references/prompt-engineering-patterns.md` · `references/ai-cost-modeling.md` · `references/ai-safety-patterns.md` ·
  `references/model-provider-guide.md`
- +sec: `references/security-track.md` (STRIDE, ASVS, OWASP Top 10, abuse cases, local security testing)
- +privacy: `references/privacy-track.md` (GDPR / RGPD sections, data subject rights, retention, DPIA — not legal advice)
- +dist: `references/distributed-data-patterns.md` (dual writes, outbox / inbox, sagas, retries, idempotency, isolation
  levels, locking, CAP / PACELC)
- +api: `references/api-design-patterns.md` (versioning, breaking changes, problem+json, pagination, idempotency, ETag,
  rate limits, contract tests)
- +ui: `references/ui-design-patterns.md` (real screens first, design system first and its registry `.specs/steering/design-system.md`,
  component contracts, UI states and the worst case, forms and interaction details, motion, how each state is
  announced and where focus goes, WCAG 2.2 AA and how to test it, i18n, performance budgets) ·
  `references/ui-code-scan.md` (what `spec_scan {designSystem}` reads in the code and what it doesn't, the UI checks it
  runs on a feature's files and the project's, switching one off, raw values against the scale, token drift, the units
  table) · `references/ui-responsive.md` (the project's breakpoints and the lines to paste, layouts
  without breakpoints, fluid type, which unit for what, viewport units, reflow at 320 px, zoom and text size, touch
  targets and pointers, safe areas, images, tables, orientation, inputs)
- +obs: `references/observability-patterns.md` (SLOs and burn-rate alerts, telemetry, runbooks, feature flags,
  progressive delivery, operability tests)
- +data: `references/data-pipeline-patterns.md` (data contracts and schema evolution, quality checks and quarantine,
  idempotent loads, backfills, late-arriving data, partitioning, facts / dimensions / SCD types, lineage, freshness SLAs,
  retention and cost, testing pipelines)
- +port: `references/port-patterns.md` (port first, improve later: the corpus, the baseline recorded from the old code, the
  differential check and its normalizations, intended differences, the fence `spec_complete_task` keeps, cut-over)
