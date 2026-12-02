<!-- This is a static instructions file read by GitHub Copilot. It is NOT a GitHub Action / workflow
     and runs nothing: no CI, no cost (dev-spec-driven itself ships no .github/workflows/). -->

> Paths in this file point into the dev-spec-driven clone. `node cli/dev-spec.js rules copilot` prints this file with those paths made absolute — the copy to use in your own project (re-run it if the clone moves).

# dev-spec-driven (Copilot instructions)

When the task is non-trivial, follow the spec-driven workflow in `AGENTS.md` (repo root):

- **Classify first** into composable tracks: `core` (always) plus `+tdd` (correctness/hard-to-undo),
  `+saas` (multi-tenant/scale/hot-path), `+ai` (LLM output quality), `+sec` (auth, secrets, attack surface),
  `+privacy` (personal data — GDPR / RGPD), `+dist` (writes across systems — outbox, idempotency, concurrency),
  `+api` (an API contract — versioning, breaking changes, problem+json errors),
  `+ui` (user-facing UI — design system, UI states, WCAG 2.2 AA accessibility),
  `+obs` (operability — SLOs, alerting and runbooks, safe rollout and rollback),
  `+data` (data pipelines — data contracts, quality checks, idempotent re-runs and backfills, lineage),
  `+port` (port first, improve later — the old behaviour recorded as a baseline, a differential check before any improvement). Tracks combine.
- Run the approval-gated pipeline, with the user approving each phase: requirements (EARS, stable AC IDs) → design (with the mandatory
  +saas/+ai/+sec/+privacy/+dist/+api/+ui/+obs/+data/+port sections filled) → test/eval plan → failing tests / eval harness → tasks (traceable) →
  execute (red-green-refactor or prompt-iteration per track).
- Use the local engine for mechanical steps (zero-dependency, no CI):
  `node cli/dev-spec.js classify|init|create|next-action|doctor|trace|ears|next|brief|done|impact|append-tasks|decide|finish|stop-check|evals`
  (full list: `node cli/dev-spec.js help`).
  Below, `dev-spec <command>` stands for `node cli/dev-spec.js <command>` (a bare `dev-spec` works only when it is on
  PATH).
  The `spec-driven` MCP server (VS Code agent mode, `.vscode/mcp.json`) exposes the same operations, and the plugin's
  commands as MCP prompts (`/` in Copilot Chat).
- Artifacts go in `.specs/<feature>/`. Keep AC IDs and task markers stable. Every task carries
  `_Requirements:_` and `_Verify: <command>_`, and `_Implements: <path>_` when it writes code (the files it creates or changes). Run `dev-spec doctor`
  before advancing a phase; fix what its next gate refuses (a later phase's fail waits).
- Approvals are the user's: run `dev-spec approve <feature> <phase>` only after their explicit yes for that phase — it
  refuses while the phase's checks fail; `--force` only when the user explicitly accepts the failing checks (it stays
  flagged).
- A task whose `_Verify:_` names a runnable command is verified only by a recorded run of it — a passing one, or
  a failing one on an `_Expect: fail_` task (`dev-spec done <feature> <n> --run`); if you can't run it, don't tick:
  ask for its output. After editing an approved spec, run `dev-spec impact <feature>`.
  Before saying a task or feature is done, run `dev-spec stop-check --message "…"` (exit 1 = unverified ticks; over
  MCP: `spec_stop_check {message}`, `block: true`).
- **No GitHub Actions / no paid CI / no pull requests** — tests, load tests, and evals run locally when
  chosen; integrate by merging locally.
- **Respond in the user's language** (EN/PT/ES — European or Brazilian Portuguese), including artifact prose. EARS
  keywords work in all of them (`SHALL`/`DEVE`/`DEBE`, `WHEN`/`QUANDO`/`CUANDO`). Code comments and names follow
  `.specs/steering/tech.md`'s `_Code language:_`, else the code's own, else English — whatever the spec's language;
  text users see follows the product.
