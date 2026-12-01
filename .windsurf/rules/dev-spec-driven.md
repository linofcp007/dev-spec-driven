---
trigger: model_decision
description: Spec-driven development with dev-spec-driven — use when planning or speccing a non-trivial feature before coding, fixing a bug with its root cause and a failing regression test first, or working in a project that has a .specs/ folder (EARS requirements, design, tasks, approval gates, evidence).
---

> Paths in this file point into the dev-spec-driven clone. `node cli/dev-spec.js rules windsurf` prints this file with those paths made absolute — the copy to use in your own project (re-run it if the clone moves).

# dev-spec-driven (Windsurf rule)

Follow the spec-driven workflow in `AGENTS.md` (repo root). Summary:

- Plan before coding for non-trivial work. Classify the feature into composable tracks
  (`core` always; add `+tdd`, `+saas`, `+ai`, `+sec`, `+privacy`, `+dist`, `+api`, `+ui`, `+obs`, `+data`, `+port` when warranted), then run requirements → design →
  (tests/evals) → tasks → execute, with user approval at each phase gate.
- Use the local engine for mechanical steps (zero-dependency, no CI):
  `node cli/dev-spec.js classify|init|create|next-action|doctor|trace|ears|next|brief|done|impact|append-tasks|decide|finish|stop-check|evals`
  (full list: `node cli/dev-spec.js help`).
  Below, `dev-spec <command>` stands for `node cli/dev-spec.js <command>` (a bare `dev-spec` works only when it is on
  PATH).
  The `spec-driven` MCP server exposes the same operations if configured.
- Artifacts live in `.specs/<feature>/`. Keep AC IDs (`US-1.AC-1`) and task markers stable. Every task carries
  `_Requirements:_` and `_Verify: <command>_`, and `_Implements: <path>_` when it writes code (the files it creates or changes).
- Mandatory +saas/+ai/+sec/+privacy/+dist/+api/+ui/+obs/+data/+port design sections must be filled (no leftover `> TODO`).
- Approvals are the user's: run `dev-spec approve <feature> <phase>` only after their explicit yes for that phase — it
  refuses while the phase's checks fail; `--force` only when the user explicitly accepts the failing checks (it stays
  flagged).
- A task whose `_Verify:_` names a runnable command is verified only by a recorded run of it — a passing one, or
  a failing one on an `_Expect: fail_` task (`dev-spec done <feature> <n> --run`); if you can't run it, don't tick:
  ask for its output. After editing an approved spec, run `dev-spec impact <feature>`.
  Before saying a task or feature is done, run `dev-spec stop-check --message "…"` (exit 1 = unverified ticks; over
  MCP: `spec_stop_check {message}`, `block: true`).
- No GitHub Actions / no paid CI / no pull requests — everything runs locally; integrate by merging locally.
- Respond in the user's language (EN/PT/ES — European or Brazilian Portuguese). EARS keywords work in all of them
  (`SHALL`/`DEVE`/`DEBE`). Code comments and names follow `.specs/steering/tech.md`'s `_Code language:_`, else
  the code's own, else English — whatever the spec's language; text users see follows the product.
