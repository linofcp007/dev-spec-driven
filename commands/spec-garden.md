---
description: A global check of everything — features, roadmap, lessons, steering, dev-guardian — by priority; fixes only on your yes.
disable-model-invocation: true
argument-hint: "[--quick]"
allowed-tools: mcp__plugin_dev-spec-driven_spec-driven__spec_doctor
---

Args: $ARGUMENTS — the protocol in detail: `${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/workflows.md` → The garden.

1. **Report — read-only.** `spec_doctor {all: true}` (CLI `node "${CLAUDE_PLUGIN_ROOT}/cli/dev-spec.js" doctor --all`). In the
   same message, when its `guardian.installed`: dev-guardian's checkup, LOCAL — `health_status {project_path}` (its last scans,
   deltas, baseline) and, unless `--quick`, `scan_secrets {project_path}` (never `verify_live`) and `scan_sast {project_path,
   local_only: true}` — not on a .NET or Go project (`detect_stack`): its restore reaches NuGet / the Go proxy, so there it joins
   the offered checkup below. Without its MCP tools: its CLI, `status --project .`. Never `auto_fix`. A scanner that did not run
   is a gap, never 0 findings.
2. **Show** the `doFirst` items, then one list per tier — trust · blocked · next · hygiene · advice — each item: what (its
   facts), why (`kinds`), the exact command; when the list was cut, say `more` (its features — `doctor <f>` and `next-action <f>`
   name the rest). dev-guardian's findings join the tiers: critical / high → trust (at most 5, the count of the rest,
   `/guardian-report` for all) · medium → hygiene · low / info → advice. Offer one more advice item, run only on the user's yes:
   dev-guardian's full checkup — `audit_executive` + `bug_hunt`: the Semgrep registry (with metrics), Trivy's database, npm /
   PyPI / NuGet; minutes. Advice is never a blocker.
3. **Ask which to fix** — item numbers, a tier, "the do-first", or a batch. Each goes through its own command and gate. A batch
   yes covers edits and runs; an approval (`spec_approve`), a removal, a pruning and a protected test's accept each still need
   the user's yes for THAT one. Show an edit to steering or an artifact before writing it. The `prune` item names the features
   the pruning pass can run on — which tests could go is that pass's answer, on the features the user picks
   (`/spec-review <feature> prune`: its candidates, probes and verdicts). dev-guardian's findings: `/guardian-fix`, on a yes.
4. **Then** `spec_doctor {all: true}` again — what is left (dev-guardian is not run again).

Respond in the user's language (EN / PT / ES).
