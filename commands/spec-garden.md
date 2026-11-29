---
description: A global check of everything — features, roadmap, lessons, steering, dev-guardian — by priority; fixes only on your yes.
disable-model-invocation: true
argument-hint: "[--quick]"
allowed-tools: mcp__plugin_dev-spec-driven_spec-driven__spec_doctor
---

Args: $ARGUMENTS — the protocol in detail: `${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/workflows.md` → The garden.

1. **Report — read-only for the specs and the code** (dev-guardian records its own scans under `.guardian/`). `spec_doctor
   {all: true}` (CLI `node "${CLAUDE_PLUGIN_ROOT}/cli/dev-spec.js" doctor --all`). In the same message, when its
   `guardian.installed`: dev-guardian's checkup, LOCAL — `health_status {project_path}` (its last scan, hooks, selftest
   warnings), its open findings (the `guardian://findings/open` resource: severity first, with `total`;
   `guardian://findings/by-severity/{level}` counts one level) and, unless `--quick`, `scan_secrets {project_path}` (never
   `verify_live`) and `scan_sast {project_path, local_only: true}` — not on a .NET or Go project (`detect_stack`): its restore
   reaches NuGet / the Go proxy, so there it joins the offered checkup below. Semgrep skipped under `local_only` (no project
   rules) is a gap to report — the registry run is the offered checkup, never a retry (no `init_project`, never `local_only`
   dropped); Semgrep not installed and Docker there: `scan_sast` pulls its image from the Docker registry — say so. Without its
   MCP tools: print the result's `guardian.status` line (its CLI's `status --project .`). Never `auto_fix`. A scanner that did
   not run is a gap, never 0 findings.
2. **Show** the `doFirst` items, then one list per tier — trust · blocked · next · hygiene · advice — each item: what (its
   facts), why (`kinds`), the exact command; when the list was cut, say `more` (its features — `doctor <f>` and `next-action <f>`
   name the rest). dev-guardian's findings join the tiers: critical / high → trust (at most 5, the count of the rest,
   `/guardian-status` for all) · medium → hygiene · low / info → advice; none read (no scan yet, its tools absent, an error):
   say "dev-guardian: no findings read — <why>", never a clean line. Offer one more advice item, run only on the user's yes:
   dev-guardian's full checkup — `audit_executive` + `bug_hunt`: the Semgrep registry (with metrics), Trivy's database, npm /
   PyPI / NuGet, and it runs the project's own code (pip-audit's virtualenv, a .NET restore / build, its ESLint); minutes.
   Advice is never a blocker.
3. **Ask which to fix** — item numbers, a tier, "the do-first", or a batch. Each goes through its own command and gate. A batch
   yes covers edits and runs; an approval (`spec_approve`), a removal, a pruning and a protected test's accept each still need
   the user's yes for THAT one. A batch yes never starts dev-guardian's full (networked) checkup, its gate (`init --guardian`),
   the pruning pass (the user names the features) or `/spec-adopt code-language`'s review / rewrite of the existing code
   (identifier renames: an explicit yes of their own). Show an edit to steering or an artifact before writing it. The `prune`
   item names the features the pruning pass can run on — which tests could go is that pass's answer, on the features the user
   picks (`/spec-review <feature> prune`: its candidates, probes and verdicts). dev-guardian's findings: `/guardian-fix
   <fingerprint>`, on a yes — its `--verify` re-runs the scanner that found it, which may reach the network as the full checkup
   does: say so, its own yes.
4. **Then** `spec_doctor {all: true}` again — what is left (dev-guardian is not run again).

Respond in the user's language (EN / PT / ES).
