---
description: "Reports from the specs: the living catalog, drift since finish, metrics, release notes, exports; a client's report or video."
disable-model-invocation: true
argument-hint: "[catalog | drift | metrics | changelog | export | release <version> | demo] [feature] [--write] [--since …] [--md|…]"
allowed-tools: mcp__plugin_dev-spec-driven_spec-driven__spec_drift
---

Args: $ARGUMENTS — everything stays on this machine: nothing is sent anywhere.

- **catalog `[--write]`** — `spec_export {format: "catalog", write?}`: every feature and every AC with its status
  (superseded ones marked); `write` (re)generates `.specs/SPECS.md`. A criterion that replaces an older feature's carries
  `_Supersedes: <feature>/US-n.AC-m_`.
- **drift `[feature]`** — `spec_drift {name?}`, read-only (CLI `dev-spec drift`: exit 1 on drift or a stale baseline):
  each finished feature's implementing files changed, missing or now present since its finish; `unbaselined`,
  `reopened` and `stale` apart. The baseline only says that files changed: `/spec-review <feature> converge` (the drifted
  files passed) reads the code AC by AC. Then decide each drift with the user: the spec is wrong →
  `/spec-change <feature> impact`; the code is wrong → fix it (`/spec-bugfix`); harmless → finish again for a fresh baseline.
- **metrics `[feature] [--write]`** — `spec_metrics {name?, write?}`: lead times, rework, forced and batch approvals,
  change requests, evidence pass rate, velocity, the first-pass rate (as the controller's ledger states it), the review
  lessons by cause (the project's over archived features too, and the cause and file repeated in two features or more),
  the reverts after a finish (the CLI reads them from git); for the project, each check's measured time against its
  `_Budget:_` line (`friction`) and each METRIC reading across the finishes that recorded it (`measured`). `write` (with a
  name) creates `retro.md`, never over an existing one; its steering amendments — one line per lesson — are proposals for
  the user.
- **changelog `[--since <date|last|all>] [--milestone <name>] [--write]`** — `spec_export {format: "changelog", since?,
  milestone?, write?}`: Added, Changed and Fixed from the spec data; `write` → `.specs/RELEASE-NOTES.md` (a milestone's:
  `RELEASE-NOTES.<milestone>.md`).
- **export `[feature] [--md | --csv | --gherkin | --adr | --tracker jira|linear] [--write]`** — `spec_export {name?,
  format?, write?}`: one self-contained document (HTML by default) for people who don't read `.specs/` — or the
  traceability matrix (`csv`), Gherkin features, ADRs, a tracker import; `write` → `.specs/exports/`.
- **release `<version>`** — the report for the client, in plain words: this version · since the last report · since the
  beginning. `spec_export {format: "release", version, write: true}` drafts the notes from what shipped; you write each TODO, the
  user checks them, the same call makes the page. Read
  `${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/release-and-demo.md` first. No version: what each one told, and what
  shipped that none tells yet — propose the next version from it.
- **demo `[what to show]`** — a video of the running app for the client, made again by the same command after every change:
  write the steps file from what the user wants shown (agree on the story first), then
  `node "${CLAUDE_PLUGIN_ROOT}/cli/dev-spec.js" demo <steps.json> [--release <version>]` (same file → The demo video).

Without `write` each returns a preview: show it and offer to write. A generated file never replaces a hand-written one
(the result is then an error — tell the user). Respond in the user's language (EN / PT / ES).
