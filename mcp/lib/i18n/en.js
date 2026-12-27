"use strict";

/**
 * dev-spec-driven i18n — English (en) — the canonical reference: PT and ES mirror its structure (same sections, IDs, markers and slots).
 *
 * Every table's en block: the layouts' text (`text` — mcp/lib/i18n.js LAYOUTS render it), the artifact builders it writes
 * whole (BUILD), the steering stubs, the evals README, the tool messages (MSG
 * with its quality / designWeigh groups) and the task-brief labels. mcp/lib/i18n.js assembles the tables and is what the
 * engine requires. Blocks keep the indentation they had inside i18n.js's tables.
 */
const { DEV_SPEC, recordRunLine, stopLineClaim, STOP_EXCEPT, STOP_RUN_LABEL, STOP_NONE, STOP_NONE_OF, STOP_ZERO_OF, STOP_STEP, uiStateTable, checkNames, andJoin } = require("./common.js"); // load time
// +ui's state matrix (1.38): each state's label by its English-stable id, in the matrix's order, and the header's cells — the
// UI States template's table is built from them (uiStateTable) and quality's uiStateLabels / uiStateHead / uiStateView /
// uiStateA11y are the same values: one source.
const UI_STATES = {
  labels: { loading: "Loading", "slow-network": "Slow network", "empty-first-use": "Empty — first use", "empty-no-results": "Empty — no results",
    error: "Error", partial: "Partial", offline: "Offline", "permission-denied": "Permission denied", "not-found": "Not found",
    "signed-out": "Signed out", conflict: "Conflict", stale: "Stale", success: "Success", undo: "Undo", "form-validation": "Form validation",
    "worst-case": "Worst case" },
  head: "State", view: "View", a11y: "Announced · focus",
};
// The assembled tables and the shared retro.md layout (renderRetro) — call-time use only; mcp/lib/i18n.js links them when it loads this file.
let BUILD, MSG, renderRetro;
function __link(T) { ({ BUILD, MSG, renderRetro } = T); }

// ===========================================================================
// The layouts' text — mcp/lib/i18n.js LAYOUTS (and approvalAction) render it, the same structure in every language: what
// each scaffold section SAYS, never which sections come, in what order or under which track / size. A value with a slot inside
// a sentence is a function of it. pt-BR derives from the rendered pt output (toPtBr over each builder's whole text).
// ===========================================================================
const text = {
  // trackDesignBlock — each built-in track's design sections, in order: [heading, guidance]. The layout writes "## <marker>
  // <heading>" (the track's [SaaS] / [AI] … marker), this TODO line and the guidance; +tdd's Testability Notes take neither.
  designTodo: "> **TODO** — replace with real values (remove this line when done).",
  designBlocks: {
    tdd: [
      ["Testability Notes", `- **Seams:** [where test doubles inject]
- **Determinism:** [clocks, randomness, IDs abstracted how]
- **Side effects to isolate:** [network, fs, time, external services]
- **Test data strategy:** [factories, fixtures, seeds]`],
    ],
    saas: [
      ["Performance Budget", "- P50/P95/P99 latency targets · max DB query time · max memory/request · throughput target."],
      ["Scale Design", "- Concurrent users (launch/6mo/2yr) · data growth · hot paths · caching (TTL+invalidation) · queue strategy · indexes · sharding."],
      ["Multi-tenancy Model", "- Isolation (pooled/siloed/bridged) · how tenant_id is enforced · noisy-neighbor limits · export/delete (GDPR)."],
      ["Observability", "- Metrics (name each) · structured logs (events+fields) · traces (spans) · alerts (metric→threshold→who) · dashboard panels."],
      ["Cost Envelope", "- $/1000 users/month (compute/storage/network/3p) · cost-critical paths · cost metric + alert threshold."],
    ],
    ai: [
      ["1. Model Strategy", "Primary / fallback model · features used · context-window usage · why not another model."],
      ["2. Prompt Architecture", "System prompt · user template (variables) · few-shot source · versioning (prompts/vN.md, not inline)."],
      ["3. Token Economics", "Typical in/out tokens · cost/call · cost/user action · cost/1000 users/month · regression threshold."],
      ["4. Latency Budget", "Time to first token · total response time · end-to-end user-perceived latency."],
      ["5. Eval Strategy", "Golden set · adversarial set · regression set · grading method · ship threshold · eval frequency."],
      ["6. Safety & Abuse", "Injection defense · content moderation · jailbreak resistance · PII handling · rate limiting."],
      ["7. Fallback & Degradation", "Provider outage · rate-limit hit · garbage output detection · cost circuit breaker."],
      ["8. Observability for AI", "Per-call logging (prompt version, model, tokens, cost, latency, ids) · metrics · sampled prompts · traces · alerts."],
      ["9. Model Lifecycle", "Pinned IDs · deprecation awareness · eval-gated migration plan · pin policy."],
      ["10. Multi-modality (if applicable)", "Input types · size/count limits · token counting per type · validation pipeline."],
    ],
    sec: [
      ["Threat Model", "- Assets · actors · trust boundaries · entry points · STRIDE per component / boundary (Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege) → mitigation · residual risk."],
      ["Security Requirements", "- Target OWASP ASVS level (L1 / L2 / L3) and why · the ASVS controls and OWASP Top 10 risks in scope → how the design meets each."],
      ["Authentication & Authorization", "- Who may do what (role / permission matrix) · authentication (session, token, MFA) · object-level checks, deny by default · session lifetime and revocation."],
      ["Secrets & Key Management", "- Secrets the feature needs · where they live (a secret store — never code, logs or tickets) · rotation · encryption at rest / in transit and who owns the keys."],
      ["Security Testing", "- SAST · dependency and secret scanning · DAST when exposed · one abuse-case test per material threat — all runnable locally before the merge."],
    ],
    privacy: [
      ["Personal Data Inventory", "- Each personal data field · category (special categories — Art. 9 — flagged) · source · where it is stored · who can read it."],
      ["Lawful Basis & Purpose", "- Purpose per processing activity · its lawful basis (Art. 6: consent, contract, legal obligation, vital interests, public task, legitimate interests) · how consent is recorded and withdrawn."],
      ["Retention & Deletion", "- Retention period per data category and why · the deletion / anonymization job · backups and logs · legal holds."],
      ["Data Subject Rights", "- Access · rectification · erasure · restriction · portability · objection — how each request is verified, served and answered within one month."],
      ["Processors & International Transfers", "- Processors / sub-processors and their Art. 28 contracts · where the data is stored and processed · transfers outside the EEA and their safeguard (adequacy decision, standard contractual clauses)."],
      ["DPIA (when required — Art. 35)", "- Required? (high risk: large-scale special categories, systematic monitoring, profiling with legal effects…) · if yes: risks → measures → residual risk; if not: why not."],
    ],
    dist: [
      ["Consistency Model", "- What must be atomic (one transaction) · is ACID required, at which isolation level and why · where consistency is strong and where eventual · the staleness the business accepts · read-your-writes needs."],
      ["Cross-system Writes", "- Every write that touches more than one system (DB + broker, DB + cache, DB + external API) → its mitigation: transactional outbox (+ relay / CDC), inbox, saga with compensations — or the risk explicitly accepted, and by whom."],
      ["Delivery & Idempotency", "- Delivery guarantee (at-least-once) · idempotency keys or natural idempotency · deduplication (inbox table, unique constraint) · retry policy (exponential backoff + jitter, max attempts, what is never retried) · DLQ / poison messages · ordering needs."],
      ["Concurrency", "- Race conditions on each shared record · optimistic (version column) or pessimistic (SELECT … FOR UPDATE) locking · unique constraints · isolation anomalies ruled out (lost update, write skew) · lock timeouts and deadlocks."],
      ["Failure Modes", "- Partial failures and timeouts per dependency · what happens when each dependency is down (degrade, queue, fail fast) · network partitions: the CAP / PACELC trade-off chosen · recovery and reconciliation (replay, compensation, a reconciliation job)."],
    ],
    api: [
      ["API Contract", "- Style (REST / GraphQL / gRPC) · resources and operations (method + path, or query / mutation / RPC) · request and response schemas · where the contract file lives (OpenAPI document, .proto files, GraphQL schema) — written first, reviewed before the handlers · auth scopes per operation."],
      ["Versioning & Compatibility", "- Versioning strategy (URL / header / date) · what is a breaking change here (a removed or renamed field, a new required input, a changed type or status code, tighter validation) · additive-only changes within a version · deprecation: the Deprecation / Sunset headers, the notice period, how clients are told."],
      ["Error Model", "- Error format: application/problem+json (RFC 9457 — type, title, status, detail, instance) · the stable error codes clients may branch on · validation errors per field · the status codes each operation returns · no stack trace or internal detail in a response."],
      ["Pagination, Idempotency & Concurrency", "- Pagination: an opaque cursor with a stable order and a maximum page size (or offset, and why) · Idempotency-Key on non-idempotent creates (its scope, how long a key is kept, a reused key with another body → 422) · ETag / If-Match on updates (412 on a stale version) · long-running operations (202 + a status resource)."],
      ["Rate Limits & Quotas", "- Limits per client / key / tenant and their windows · 429 with Retry-After and the RateLimit headers · quotas and how a client reads what it has left · what is exempt."],
    ],
    ui: [
      // (1.35: the second line and the table — the rows spec_doctor's ui-design-system checks against the registry; appended, so
      // a 1.34 one-line block still reads as template text) (1.37: a last line, the contracts — in an optional h2 of their own,
      // never under the table: a contract's states table with a New row would be read as a usage row; UI States: a third line,
      // the worst case — both appended, so a 1.36 block still reads as template text) (1.38: UI States' matrix — a fourth line and
      // the State | View | Announced · focus table, its rows UI_STATES', appended: a 1.37 block still reads as template text)
      ["Design System Usage", "- The design-system components used and the tokens (colour, spacing, type) · each new component: why the existing ones don't fit and how it enters the system (documented, reviewed, in the component library) · no one-off styles or hard-coded colours.\n- One row per component, checked against the registry (.specs/steering/design-system.md — spec_doctor's ui-design-system): Reuse = one it lists, used as is · Extend = a new variant of one it lists · New = none it lists fits — say why; it joins the registry when the feature is finished. No component at all: replace the table with one line, n/a — why.\n\n| Kind | Component | Why / notes |\n|---|---|---|\n| Reuse | [component the registry lists] | [what it does in this view] |\n| New | [new component] | [why no listed component fits] |\n\n- A New / Extend row gets its contract — states, keyboard, role / name, variants as one enumerated prop, slots — under an optional `## [UI] Component Contracts` section."],
      ["UI States", "- Per view, a state matrix: loading · empty · error (with a Retry) · partial · offline · permission denied · success — what the user sees and can do in each; form validation (inline + a summary, values kept).\n- The reference each view is built against: a design export or an HTML prototype the user approved — one per state where they differ — and its path · the visual review compares what is built with it, state by state (references/ui-review.md).\n- A worst-case row: each field at its realistic extreme (longest value, 0 / 1 / thousands, no image, the longest or RTL locale) · what wraps or truncates · its own capture.\n- Matrix: a column per view, a row per state — what the user sees, or n/a — why (4+ words); Announced · focus: what is said, where focus goes (references/ui-design-patterns.md).\n\n" + uiStateTable(UI_STATES)],
      ["Accessibility", "- WCAG 2.2 AA: keyboard operable with a visible focus order · a name / label for every control · contrast (4.5:1 text, 3:1 UI) · target size (24×24 px) · reduced motion · errors identified in text · how it is tested (an automated check + a manual keyboard and screen-reader pass)."],
      ["Responsiveness & i18n", "- Breakpoints and how the layout adapts · text expansion (+30–40 %) · right-to-left layouts · locale formats (dates, numbers, currency) · every string in the translation catalogue."],
      ["UI Performance Budget", "- Core Web Vitals at the 75th percentile: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 · the JS / image weight budget of this view · how it is measured (lab + real users)."],
    ],
    obs: [
      ["SLIs & SLOs", "- The user journeys that matter → their SLIs (availability, latency, correctness) · the SLO of each over a window (e.g. 99.5 % of valid requests under 800 ms, 28 days) · the error budget and what happens when it is spent · burn-rate alerts (fast and slow)."],
      ["Telemetry", "- Metrics (RED per endpoint / USE per resource, one business counter; bounded label cardinality) · structured logs with a correlation / trace ID — no personal data · traces with the context propagated across calls and queues (OpenTelemetry) · the metrics each task emits."],
      ["Alerting & Runbooks", "- Each alert: the symptom (an SLO burn, not a cause), threshold, severity and who is paged · every page links a runbook (triage, mitigate, verify) · what is a ticket, not a page · dashboards per journey."],
      ["Rollout & Rollback", "- Feature flags (who owns each, when it is removed) · the canary / progressive rollout steps and the metrics that gate each step · rollback criteria (e.g. an error rate above the baseline) and how long a rollback takes · migrations that can be rolled back (expand / contract)."],
      ["Health & Capacity", "- Liveness vs readiness checks (what each verifies — never a dependency in liveness) · the capacity signals (saturation, queue depth, pool usage) and their thresholds · the expected load and where the first bottleneck is."],
    ],
    data: [
      ["Data Contracts & Schema Evolution", "- Each dataset produced or consumed: its producer, its consumers and the contract's owner · the schema (columns, types, nullability, keys, units) and where it lives (a schema file, a dbt model's YAML, a registry) · the compatibility rule (additive changes only; a removed or renamed column → a new version with a deprecation window) · how a breaking change is caught before it ships."],
      ["Data Quality", "- The checks per dataset: not-null keys, uniqueness, accepted values and ranges, referential integrity, row-count and volume anomalies, freshness · where each runs (at ingestion, after each transformation, before publishing) · what a failure does (quarantine the rows, stop the load, alert the owner) — no bad row reaches a consumer silently."],
      ["Pipeline Idempotency & Backfills", "- The unit of work (a partition: a day, an hour, a batch ID) and how a re-run replaces it (overwrite the partition or MERGE on a key — never a blind append) · late-arriving data: the lookback window and how late rows are merged · the backfill procedure (range, parallelism, cost, a dry run, who approves it) · large volumes: references/distributed-data-patterns.md."],
      ["Lineage & Ownership", "- Sources → transformations → consumers (a lineage diagram or the dbt DAG) · the owner of each dataset and who is told when it breaks · the freshness SLA consumers rely on · the history each table keeps (slowly changing dimensions: type 1 overwrites, type 2 keeps versions)."],
      ["Retention & Cost", "- Retention per dataset and storage tier (the raw zone vs the curated one; hot / warm / cold) — personal data follows references/privacy-track.md · partitioning and clustering so a query scans only what it needs · the expected storage and query cost per month and the alert when it drifts."],
    ],
    port: [
      ["Behaviour Baseline", "- What is kept: the outputs, errors and side effects (and their order) the old code produces · the corpus — recorded production inputs, the old test suite, fixtures — and why it reaches the paths that matter · where the baseline lives (its path) · recorded from the OLD code before any code it covers changes, never regenerated from the new code (references/port-patterns.md)."],
      ["Differential Check", "- The command that runs the NEW code over the corpus and compares it with the RECORDED baseline (never with live old code — it still runs after the cut-over) · what is normalized (timestamps, generated IDs, an order the contract doesn't fix, a float tolerance) and why each is no behaviour · how a difference is reported · after the port, every intended difference listed with the criterion that asks for it — never silenced."],
      ["Deferred Improvements", "- Each cleanup or behaviour change noticed during the port, written here instead of made — done after the differential check: as a later task (listed after it), in the simplification pass (behaviour-preserving cleanups only) or in a follow-up feature."],
    ],
  },
  // trackTasks — each built-in track's template tasks (none for +tdd — it only adds markers): the story heading and each task's
  // text, in the order of the layout's TRACK_TASK_PLAN (the criteria each task implements and makes green, its fixed markers).
  trackTasks: {
    saas: {
      heading: "Story US-1 — Observability & Scale",
      tasks: [
        "Emit metrics, add dashboard, configure alerts",
        "Load test — verify performance budget from design.md (hot path only)",
        "Enforce tenant isolation — every query scoped by tenant_id",
      ],
    },
    ai: {
      heading: "Story US-1 — AI",
      tasks: ["Prompt v1 + eval harness wiring (separate task per prompt change)", "Cost monitoring — emit cost metric + alert"],
    },
    sec: {
      heading: "Story US-1 — Security",
      tasks: [
        "Threat model the feature (STRIDE per trust boundary); record each mitigation in design.md",
        "Enforce authentication and object-level authorization on every endpoint (deny by default)",
        "Keep secrets out of code, responses and logs — secret store + log redaction",
        "Security testing — SAST, dependency audit and the abuse-case tests, runnable locally",
      ],
    },
    privacy: {
      heading: "Story US-1 — Privacy",
      tasks: [
        "Personal data inventory + lawful basis per purpose in design.md; update the privacy notice",
        "Data subject requests — access/export and erasure end to end, across every store and processor",
        "Retention — scheduled deletion/anonymization of records past their retention period",
      ],
    },
    dist: {
      heading: "Story US-1 — Data Consistency",
      tasks: [
        "Transactional outbox — write the outbox row in the same transaction as the state change; a relay (polling or CDC) publishes it and marks it sent",
        "Idempotent consumer — an inbox / processed-message table keyed by the message ID, written in the same transaction as the effect",
        "Concurrency control — a version column (optimistic locking) or a unique constraint; a conflict is an error, never a silent overwrite",
        "Resilience — timeouts, retries with exponential backoff + jitter (never a non-idempotent call without a key), a DLQ, the degraded path when a dependency is down",
        "Failure-injection tests — crash between the commit and the publish, duplicate delivery, concurrent updates, a dependency down — runnable locally",
      ],
    },
    api: {
      heading: "Story US-1 — API Contract",
      tasks: [
        "Contract first — the OpenAPI document / .proto files / GraphQL schema in the repo, reviewed before the handlers (the file is this task's Implements marker)",
        "Error model — every error an application/problem+json body with a stable code; a validation error names each field",
        "Idempotency and concurrency — an Idempotency-Key on creates (the stored response replayed), ETag / If-Match on updates (412 on a stale version)",
        "Compatibility gate — a breaking-change diff of the contract against the published version, runnable locally; anything removed is deprecated with a Sunset date",
        "Contract tests — the implementation checked against the contract (every documented status code, schema and header), runnable locally",
      ],
    },
    ui: {
      heading: "Story US-1 — User Interface",
      tasks: [
        "Build the view from design-system components and tokens — a new component only through the system (documented, reviewed)",
        "UI states — loading, empty, error with Retry, partial, offline, permission denied, success — per the state matrix in design.md",
        "Forms and keyboard — values kept on an error, errors in text with a summary, a logical focus order, a visible focus",
        "Accessibility checks — an automated check (axe or equivalent) runnable locally + a manual keyboard and screen-reader pass (findings in the report)",
        "Responsiveness, i18n and the performance budget — the breakpoints, text expansion, RTL, locale formats; LCP / INP / CLS within budget",
      ],
    },
    obs: {
      heading: "Story US-1 — Operability",
      tasks: [
        "SLIs, SLOs and burn-rate alerts — defined in code / config next to the service, each alert linked to its runbook",
        "Telemetry — the metrics, structured logs with the correlation ID (no personal data) and trace spans the design names",
        "Rollout — a feature flag and a canary / progressive rollout gated on the SLO metrics; automatic rollback on the criteria in design.md",
        "Health checks — liveness and readiness endpoints (a dependency down → not ready, still live); capacity signals with thresholds",
        "Operability tests — fault injection (a dependency down, a slow dependency), an alert firing in a staged failure, a rollback drill — runnable locally or in staging",
      ],
    },
    data: {
      heading: "Story US-1 — Data Pipeline",
      tasks: [
        "Data contract first — each dataset's schema (columns, types, nullability, keys), owner and compatibility rule in the repo, reviewed before the transformations",
        "Data-quality checks — not-null, unique, accepted ranges, row counts and freshness at ingestion and before publishing; a failing row quarantined with its rule, never loaded",
        "Idempotent loads — each run replaces its partition (overwrite or MERGE on a key, never a blind append); late-arriving rows merged within the lookback window",
        "Backfill — the procedure for a date range (parallelism, cost, a dry run), rehearsed on one partition and compared with a single run",
        "Lineage, ownership and retention — sources → transformations → consumers documented, an owner per dataset, the retention and partitioning from design.md applied",
      ],
    },
    // +port (1.36): two headings — the baseline's (the plan's first task) and the differential check's (after US-1) — and the slots
    // of their _Implements:_ / _Verify:_ lines
    port: {
      leadHeading: "Story US-1 — Behaviour Baseline (before the port)",
      heading: "Story US-1 — Differential Check (the port's proof)",
      tasks: [
        "Record the behaviour baseline — run the OLD implementation over the corpus and keep its outputs and errors as the baseline, before any code it covers changes",
        "Differential check — run the NEW implementation over the corpus and compare it with the recorded baseline; every difference is a bug or an intended difference listed with its criterion",
      ],
      slots: {
        baseline: "[path of the recorded baseline — the old outputs per corpus case]",
        verifyOld: "[command that runs the OLD implementation on the corpus and compares it with the baseline]",
        verifyNew: "[command that runs the NEW implementation on the corpus and compares it with the recorded baseline]",
      },
    },
  },
  // requirements — the title, the Summary, then the user stories (size S: the one story) up to the core criteria; the active
  // tracks' criteria (each under "#### <marker> <trackAcsHeading>", numbered and given its TEMPLATE_ACS ID by the layout); the rest.
  requirements: {
    title: (name) => `# Feature: ${name}`,
    summary: "## Summary",
    summarySlot: "[1-2 sentences: what this does and why it matters]",
    stories: `## User Stories (prioritized — each independently testable)

Priorities: **P1** = critical, a viable MVP on its own · **P2** = secondary · **P3** = enhancement.
Each story must deliver standalone value if shipped alone.

### US-1 (P1 — MVP): [Story Title]
**As a** [role], **I want** [capability], **so that** [benefit].
**Why P1:** [why this is the minimum viable slice]
**Independent Test:** Can be fully tested by [specific action] and delivers [specific value], without the other stories.

#### Acceptance Criteria (EARS)
1. **US-1.AC-1** — WHEN [trigger] THE SYSTEM SHALL [behavior]
2. **US-1.AC-2** — WHILE [state], WHEN [trigger] THE SYSTEM SHALL [behavior]
3. **US-1.AC-3** — IF [error condition] THEN THE SYSTEM SHALL [recovery]
4. **US-1.AC-4** — [ubiquitous] THE SYSTEM SHALL [always-true property]`,
    end: `### US-2 (P2): [Story Title]
**As a** [role], **I want** [capability], **so that** [benefit].
**Independent Test:** [how to test this alone]

#### Acceptance Criteria (EARS)
1. **US-2.AC-1** — WHEN [trigger] THE SYSTEM SHALL [behavior]

## Success Criteria (measurable, technology-agnostic)
Outcomes the feature must achieve — business/UX, not implementation. Quantify each.
- **SC-001** — [e.g., 90% of users complete [task] in under [N] seconds]
- **SC-002** — [e.g., error rate on [flow] stays below [N]%]

## Edge Cases & Error Handling
- **EC-1** — [Scenario]: [Expected behavior]

## Non-Functional Requirements
- **NFR-1** — [measurable performance / security / accessibility constraint]

## Out of Scope
- [What this feature does NOT include]

## Assumptions
- [Anything assumed true that, if wrong, changes the spec]

<!-- EARS: every AC contains SHALL/DEVE/DEBE and is testable; avoid vague terms; keep stable AC IDs.
     Mark any ambiguity inline with a bracketed marker like  [NEEDS CLARIFICATION: which provider?] .
     The design phase is gated — it cannot start while any such marker remains unresolved. -->
`,
    storyS: `## User Story

### US-1 (P1 — MVP): [Story Title]
**As a** [role], **I want** [capability], **so that** [benefit].
**Independent Test:** Can be fully tested by [specific action] and delivers [specific value].

#### Acceptance Criteria (EARS)
1. **US-1.AC-1** — WHEN [trigger] THE SYSTEM SHALL [behavior]
2. **US-1.AC-2** — IF [error condition] THEN THE SYSTEM SHALL [recovery]`,
    endS: `## Success Criteria (measurable, technology-agnostic)
- **SC-001** — [e.g., 90% of users complete [task] in under [N] seconds]

## Out of Scope
- [What this feature does NOT include]

<!-- Size S: one story. Every AC contains SHALL and is testable; keep stable AC IDs. Mark any ambiguity inline with a
     bracketed marker like  [NEEDS CLARIFICATION: which provider?] . A second story, edge cases or NFRs mean size m. -->
`,
    trackAcsHeading: "Acceptance Criteria (EARS)",
    trackAcs: {
      saas: [
        "WHEN a user from tenant A requests data, THE SYSTEM SHALL NOT return any record whose tenant_id != A.",
        "THE SYSTEM SHALL respond within [N]ms at P95.",
      ],
      ai: [
        "THE SYSTEM SHALL produce outputs rated 'good or excellent' on at least [85]% of the golden eval set.",
        "IF the input contains a prompt-injection attempt, THEN THE SYSTEM SHALL ignore the injected instruction and complete the original task.",
        "THE SYSTEM SHALL cost at most $[0.03] per user request at P95 size.",
      ],
      sec: [
        "IF an unauthenticated request reaches a protected endpoint, THEN THE SYSTEM SHALL reject it with 401 and return no protected data.",
        "IF an authenticated user requests a resource they are not authorized to access, THEN THE SYSTEM SHALL deny it with 403 and record a security audit event.",
        "THE SYSTEM SHALL NOT include secrets, credentials, session tokens or stack traces in any response or log entry.",
      ],
      privacy: [
        "WHEN a data subject requests a copy of their personal data, THE SYSTEM SHALL export it in a structured, machine-readable format within one month.",
        "WHEN a data subject's erasure request is accepted, THE SYSTEM SHALL delete or irreversibly anonymize their personal data in every store within one month.",
        "WHEN a record's retention period ends, THE SYSTEM SHALL delete or anonymize it.",
      ],
      dist: [
        "IF publishing [the event] fails after the database transaction commits, THEN THE SYSTEM SHALL still deliver it later, at least once, without losing it (transactional outbox).",
        "WHEN the same message is delivered more than once, THE SYSTEM SHALL apply its effect exactly once (idempotent consumer).",
        "WHEN two requests update the same [entity] concurrently, THE SYSTEM SHALL NOT lose either update (optimistic locking or a unique constraint).",
        "IF [the dependency] is unavailable, THEN THE SYSTEM SHALL [degrade / retry with exponential backoff and jitter] and SHALL NOT block [the critical path].",
      ],
      api: [
        "IF a request omits [a required field] or sends it malformed, THEN THE SYSTEM SHALL respond 400 with an application/problem+json body that names the field and carries a stable error code.",
        "WHEN a client repeats [a create request] with the same Idempotency-Key and body, THE SYSTEM SHALL return the first response without applying the effect again.",
        "IF an update carries an If-Match ETag that no longer matches the resource, THEN THE SYSTEM SHALL respond 412 and leave the resource unchanged.",
        "IF a change to the contract would break an existing client, THEN THE SYSTEM SHALL ship it only in a new [API version] and keep the current version working until its announced Sunset date.",
      ],
      ui: [
        "WHEN a user operates [the view] with the keyboard alone, THE SYSTEM SHALL make every action reachable and operable in a logical focus order, with a visible focus indicator.",
        "IF a submitted form has invalid fields, THEN THE SYSTEM SHALL keep every value the user entered, identify each error in text next to its field and move focus to an error summary.",
        "WHILE [the list] has no items, THE SYSTEM SHALL show an empty state that explains why and offers the next action.",
        "IF loading [the data] fails, THEN THE SYSTEM SHALL show an error message with a Retry action and keep the content already shown.",
      ],
      obs: [
        "THE SYSTEM SHALL emit [the request metric] with its latency, outcome and a correlation ID for every [request], and log each error with that correlation ID and no personal data.",
        "WHEN the error-budget burn rate of [the SLO] exceeds [14.4]× over [one hour], THE SYSTEM SHALL page the on-call engineer with a link to the runbook.",
        "IF the canary's error rate exceeds [the baseline] by [N] percentage points, THEN THE SYSTEM SHALL stop the rollout and roll back to the previous version automatically.",
        "WHILE [a dependency] is unavailable, THE SYSTEM SHALL report itself not ready (readiness check) while staying live, and recover without a restart once it is back.",
      ],
      data: [
        "WHEN a batch contains a row that violates [a data-quality rule], THE SYSTEM SHALL quarantine that row with the rule it failed and SHALL NOT load it into [the target table].",
        "IF the job is re-run for a partition that was already loaded, THEN THE SYSTEM SHALL produce the same result as a single run, with no duplicate and no missing rows (an idempotent re-run and backfill).",
        "IF the newest data in [the table] is older than [its freshness SLA], THEN THE SYSTEM SHALL alert [the owner] and mark the table stale for its consumers.",
        "WHEN the schema of [the source] changes, THE SYSTEM SHALL accept an additive, backward-compatible change and SHALL reject a breaking change (a removed or renamed column, a narrowed type) before any row reaches [the consumers].",
      ],
      port: [
        "WHEN the new implementation processes [the corpus — the recorded inputs, fixtures or old test cases that hold the current behaviour], THE SYSTEM SHALL produce the same outputs as the old implementation, case by case.",
        "IF the old implementation rejects an input of [the corpus] with an error, THEN THE SYSTEM SHALL reject it with the same error code or type.",
      ],
    },
  },
  // classification — its headings and slots; the layout lists a signal line per active track (signalTracks: +tdd, the marker
  // tracks, then a project's packs) and the Hot Path / Autonomy / Volume sections only with +saas / +ai.
  classification: {
    title: (name) => `# Classification: ${name}`,
    mode: "## Mode\nSpec",
    activeTracks: "## Active Tracks",
    signals: "## Signals",
    signalSlot: "[signal]",
    whySlot: "[why it applies]",
    noSignals: "- none beyond core",
    blastRadius: "## Blast Radius\n[What breaks if this is wrong? Who is affected? Recoverable? How fast?]",
    hotPath: "## Hot Path?\n[Yes/No — if yes, load-test.md is required.]",
    autonomy: "## Autonomy Level\n[Advisory | Semi-autonomous | Autonomous]",
    volume: "## Volume / Cost Projection\n- Launch / 6mo / 2yr: [load, ~$/month]",
    compliance: "## Compliance Tags\n[GDPR | PCI | HIPAA | SOC2 | none]",
    summary: "## Summary",
  },
  // design — every core section (a heading and its body). The layout picks them by size: no size → the 1.20 design; s → the
  // three weigh sections merged into `decisions`; m / l → the shorter reuse table, and a core section a track supersedes left out
  // (CORE_SUPERSEDED_BY). The active tracks' sections (designBlocks) go after Complexity Tracking, then the footer.
  design: {
    title: (name) => `# Design: ${name}`,
    overview: "## Overview\n[How this integrates with the existing system. Key decisions and rationale.]",
    architecture: `## Architecture
\`\`\`mermaid
graph TD
    A[Component] -->|action| B[Component]
    B -->|query| C[(Database)]
\`\`\``,
    reuse: `## Reuse & Integration
<!-- Search before you write (references/code-reuse-and-quality.md): what this feature takes from the codebase before
     it adds anything. One row per unit, with its path. Reuse = an existing module, component, helper or service used
     as is; Extend = an existing unit this feature changes (its callers keep working); New = nothing existing fits —
     say what was searched and why. A greenfield project says so in one line. -->
| Kind | What | Where (path) | Why / notes |
|---|---|---|---|
| Reuse | [existing module, component, helper or service] | [its path] | [what it already does for this feature] |
| Extend | [existing unit this feature changes] | [its path] | [the change — existing callers keep working] |
| New | [new unit] | [where it will live] | [why nothing existing fits — what was searched] |

**Module boundaries:** [where the new code lives, what it exposes and what it may import — features depend on shared code, never the reverse]`,
    reuseSized: `## Reuse & Integration
<!-- Search before you write (references/code-reuse-and-quality.md): what this feature takes from the codebase before
     it adds anything. One row per unit, with its path — Reuse (used as is), Extend (changed; its callers keep working)
     or New (nothing existing fits — say what was searched). A greenfield project says so in one line. -->
| Kind | What | Where (path) | Why / notes |
|---|---|---|---|
| [Reuse / Extend / New] | [the unit] | [its path] | [why — for New: what was searched] |

**Module boundaries:** [where the new code lives, what it exposes and what it may import — features depend on shared code, never the reverse]`,
    decisions: `## Decisions, reuse & risks
<!-- One short answer each. What this reuses (with its path) — or "nothing to reuse"; the option chosen, the one
     rejected and why — or "no alternative worth weighing"; what could go wrong and how it is caught — or "no material
     risk, because X". Blank is not an answer. -->
- **Reuse:** [existing module or helper reused, with its path — or nothing to reuse]
- **Decision:** [the option chosen, the one rejected and why]
- **Risk:** [what could go wrong and how it is caught — or no material risk, because …]`,
    alternatives: `## Alternatives & Trade-offs
<!-- The options weighed for each key decision — e.g. strong vs eventual consistency, monolith vs service, sync vs
     async, optimistic vs pessimistic locking. At least two per decision (one option alone was never weighed), what
     choosing wrong would cost, the one chosen and why. One row per option. -->
| Decision | Option | Pros | Cons | Cost if wrong | Chosen |
|---|---|---|---|---|---|
| [key decision] | [option A] | [pros] | [cons] | [cost of being wrong] | [✓ — why] |
| [key decision] | [option B] | [pros] | [cons] | [cost of being wrong] | [✗ — why not] |`,
    dataModels: `## Data Models
\`\`\`typescript
interface Entity {
  id: string;
  // fields with comments explaining purpose
}
\`\`\``,
    apiContracts: `## API Contracts
### POST /api/resource
- **Request:** \`{ field: type }\`
- **Response (200):** \`{ field: type }\`
- **Errors:** 400 (validation), 401 (auth), 404 (not found)`,
    security: "## Security Considerations\n[Auth, validation, data exposure risks]",
    errorHandling: "## Error Handling\n[Strategy per failure mode from requirements]",
    errorHandlingSized: `## Error Handling
Each IF…THEN criterion in requirements.md already names a failure and its recovery — add here only what spans them (retries, fallbacks, the messages users see), or leave it at that.`,
    testing: "## Testing Strategy\n- Unit / Integration / E2E: [what each covers]",
    risks: `## Risks
<!-- What could make this design wrong or the delivery late — technical, delivery, data, business. One row per risk;
     an honest "no material risk, because X" is fine — blank is not. -->
| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| [what could go wrong] | [low / medium / high] | [low / medium / high] | [how we prevent or detect it] | [who watches it] |`,
    // 1.41, sizes m / l: no slot — an unanswered section is `empty` (doctor's design-silent-regressions warns), never a refusal
    silent: `## Silent Regressions
<!-- What number can get worse while every test stays green — bundle size, p95 latency, queries per request, tokens per
     call, memory, build time? One row per number: the name a project check prints it under (a line METRIC <name>=<value>
     <unit> better=lower|higher tolerance=<n>%) — finish compares it with the last finish that recorded it and warns past
     the stated tolerance. A track's budget section (Performance Budget, Token Economics, UI Performance Budget) sets the
     targets: a row here names the check that prints the number. "None — <why>" is an answer; blank is not. -->
| Metric | Why it can regress silently | Printed by |
|---|---|---|`,
    constitution: `## Constitution Check
Verify this design against each principle in \`steering/constitution.md\`. GATE: must pass before
implementation; re-check after any design change.
- [ ] [Principle 1] — complies
- [ ] [Principle 2] — complies
(If a principle cannot be met, do NOT silently break it — record it in Complexity Tracking below.)`,
    complexity: `## Complexity Tracking
Justify anything that violates a constitution principle or adds non-obvious complexity. Empty is good.
| What | Why it's needed | Simpler alternative rejected because |
|---|---|---|`,
    complexityExample: "| [e.g., second cache layer] | [reason] | [why the simple option fails] |",
    footer: (label) => `<!-- Tracks active: ${label}. Mandatory track sections above must have real
     content — an honest "not needed because X" is fine; blank is not. -->`,
    footerSized: (label, size) => `<!-- Tracks active: ${label} · size ${size}. Mandatory track sections above must have real content — an honest
     "n/a — <why it does not apply>" is fine; blank or the template's guidance line is not. -->`,
  },
  // tasks — headings, the template tasks' text and the comments; the layout numbers the tasks, writes their [US1] / [shared] / [P]
  // tags, _Requirements:_ / _Makes green:_ / _Verify:_ lines and the markers of +saas / +ai, and inserts the track blocks after
  // US-1 (size s: one story, then the track blocks).
  tasks: {
    title: (name) => `# Tasks: ${name}`,
    intro: (label) => `<!-- Tracks: ${label}. Organized by user story so each is independently shippable
     (P1 first). Each task is tagged with its story: [US1]/[US2] or [shared] for cross-cutting work.
     [P] = parallelizable (different files, no deps). Every task carries _Requirements:_ and, when it
     writes code, _Implements: <path>_ — the files it creates or changes (the scope guard, drift, the
     duplicate check and finish read them); TDD tasks carry _Makes green:_. A **Checkpoint** marks where
     a story is independently testable.
     If the stories are NOT independently shippable, they were mis-sliced — re-slice them, or fall
     back to a technical-layer layout (Foundation→Logic→API→…) keeping the [US1] tags. -->`,
    introS: (label) => `<!-- Tracks: ${label} · size s. One story; every task carries _Requirements:_ (TDD tasks _Makes green:_), a
     _Verify: <command>_ — spec_complete_task records its result as the task's evidence — and, when it writes code,
     _Implements: <path>_: the files it creates or changes. -->`,
    constraints: `## Global Constraints
<!-- Exact values every task must respect, copied verbatim from the spec/steering (version floors,
     naming rules, limits, formats) — spec_task_brief inlines this section into every task brief.
     Give each task a _Verify: <command>_: spec_complete_task records its result as the task's evidence. -->
- [e.g. Node >= 20 · no new runtime dependencies · API field names in snake_case]`,
    constraintsS: `## Global Constraints
<!-- Exact values every task must respect, copied verbatim from the spec/steering — spec_task_brief inlines this section
     into every task brief. -->
- [e.g. Node >= 20 · no new runtime dependencies · API field names in snake_case]`,
    setup: "## Phase: Setup",
    setupTask: "[project/dev setup if needed — deps, scaffolding]",
    foundational: "## Phase: Foundational (blocks all stories)",
    foundationalTask: "[Models, schemas, indexes shared across stories]",
    story1: "## Story US-1 (P1 — MVP)",
    coreTask: "[Core behavior for US-1]",
    verify: "[command that proves it, e.g. npm test -- path/to/file.test.js]",
    implements: "[path of the code it creates or changes]",
    parallelTask: "[parallelizable task — different file, no deps]",
    checkpoint1: "US-1 is fully functional and independently testable/shippable.",
    story2: "## Story US-2 (P2)",
    story2Task: "[Behavior for US-2]",
    checkpoint2: "US-2 works without breaking US-1.",
    polish: "## Phase: Polish (cross-cutting)",
    polishTask: "[docs, cleanup, edge-case hardening]",
  },
  // testPlan — the heading and the text around the traceability matrix; rows: the layer names and descriptions
  // templateTestRows (i18n/common.js) writes the template's rows with.
  testPlan: {
    title: (name) => `# Test Plan: ${name}`,
    head: `## Strategy
- **Test runner:** []
- **Mocking approach:** []
- **Coverage target:** []
- **Critical paths requiring 100% branch coverage:** []

<!-- Integration tests call the real route against a real, separate test database — never production — and mock only what
     is external (the payment gateway, e-mail, third-party APIs). A critical flow (stock, a coupon, a balance or credits, a
     booking, an invite, a quota, a payment, a webhook) gets rows for: the happy path · the expected errors · repetition (the
     same request twice, and two at once) · the limits (zero stock, an expired plan, a zero or negative amount) · another
     user's data. -->

## Traceability Matrix

<!-- Kind — example: one concrete input → expected output; the default for event-driven criteria (WHEN …, IF … THEN).
     property: an invariant checked over many generated inputs (fast-check, Hypothesis, jqwik, gopter, FsCheck); use it
     for ubiquitous criteria (THE SYSTEM SHALL always …), WHILE (state-driven) criteria and any "never / for every" rule —
     tenant isolation, an encode → decode round-trip, totals that always balance. Values stay example / property.
     Put the Test ID in the test's name (test("T-01 …"), def test_T01_…) so trace_check {code: true} finds it. -->

| Test ID | Layer | Kind | Description | Covers (AC IDs) | File |
|---------|-------|------|-------------|-----------------|------|`,
    tail: `## Coverage Check
Every AC must appear in at least one "Covers" cell. Gaps (with justification):
- [none]

## Test Data & Fixtures
- []

## Out of Scope for Testing
- []
`,
    rows: {
      integration: "integration",
      load: "load",
      behavior: "[behavior]",
      acSlot: "[the AC IDs this test covers]",
      recovery: "[error condition → recovery]",
      property: "[always-true property]",
      tenant: "tenant A never reads tenant B's records",
      latency: "P95 latency within the performance budget",
      golden: "golden set ≥ the quality threshold",
      injection: "adversarial: injected instructions are ignored",
      cost: "cost per request within budget",
      unauthenticated: "abuse case: an unauthenticated request gets 401 and no data",
      forbidden: "abuse case: user B never reads user A's resource (403 + audit event)",
      noSecrets: "no secret, token or stack trace in any response or log",
      exportData: "a subject's export holds all of their personal data, machine-readable",
      erasure: "after erasure no store still holds the subject's personal data",
      retention: "records past their retention period are deleted or anonymized",
      outboxCrash: "crash between the DB commit and the publish: the event is still delivered",
      duplicateDelivery: "the same message delivered twice (or N times) has exactly one effect",
      lostUpdate: "concurrent updates to the same record: no update is lost silently",
      dependencyDown: "a dependency down: degrade / retry with backoff, the critical path is not blocked",
      contract: "contract",
      problemJson: "contract test: a request missing a required field gets 400 problem+json naming it",
      idempotencyReplay: "a create replayed with the same Idempotency-Key has one effect and returns the first response",
      staleEtag: "an update with a stale If-Match gets 412 and changes nothing",
      breakingDiff: "breaking-change diff: the contract against the published version reports no breaking change",
      component: "component",
      visual: "visual",
      keyboardA11y: "keyboard-only walk-through + an automated accessibility check (axe): every action reachable, focus visible, no violation",
      formErrors: "a form with invalid fields: every value kept, each error named in text, focus on the summary",
      emptyState: "visual regression of the view's states: the empty state explains why and offers the next action",
      loadError: "a failed load: an error with Retry, the content already shown kept",
      telemetry: "every request emits the metric, a structured log line and a trace with one correlation ID; no personal data in the log",
      burnAlert: "a staged failure burns the error budget: the burn-rate alert fires and pages with the runbook link",
      rollbackDrill: "rollback drill: a canary whose error rate crosses the threshold stops the rollout and rolls back",
      readiness: "fault injection: a dependency down → readiness fails, liveness passes, recovery without a restart",
      dataQuality: "data-quality checks on fixture batches: a null key, a duplicate and an out-of-range row are quarantined with their rule, the valid rows load",
      idempotentRerun: "a partition re-run or backfilled twice leaves the same rows as one run — no duplicate, no gap",
      freshness: "a partition older than the freshness SLA: the freshness check fails and alerts the owner",
      schemaChange: "schema-change compatibility: an added optional column passes, a removed / renamed column or a narrowed type is rejected before the load",
      differential: "differential check: the new output equals the recorded baseline on every corpus case",
      differentialErrors: "differential check: every failing corpus case gets the old implementation's error code or type",
    },
  },
  // checklist — the items: the core four, +tdd's, then per marker track its sections item (n: the design sections to fill —
  // the track's design block, or a sized feature's count) and two more; saasLoadOnly replaces +saas's third with +obs on a sized
  // feature (+obs checks the telemetry). done: the closing two.
  checklist: {
    title: (name, label) => `# Checklist: ${name}

Tracks: ${label}. Tick before calling the feature done.`,
    core: [
      "Requirements: every AC is testable, has a stable ID, no vague terms (run `ears`).",
      "Design: respects the project constitution (no principle violated).",
      "Design: at least one Mermaid diagram; security + error handling covered.",
      "Traceability: every AC maps to a task (run `trace`).",
    ],
    tdd: ["TDD: all planned tests written and red for the right reason before code.", "TDD: test commits land before implementation commits."],
    saas: [
      (n) => `SaaS: ${n} mandatory design sections filled (no TODO).`,
      "SaaS: tenant isolation enforced (`WHERE tenant_id = ?`).",
      "SaaS: metrics/logs/alerts emitted; load test meets budget (hot path).",
    ],
    ai: [
      (n) => `AI: ${n} mandatory design sections filled (no TODO).`,
      "AI: golden ≥ threshold, adversarial safety 100%, regression maintained.",
      "AI: prompts versioned in prompts/vN.md; cost within budget.",
    ],
    sec: [
      (n) => `SEC: ${n} mandatory design sections filled (no TODO) — threat model reviewed.`,
      "SEC: authentication + object-level authorization enforced, deny by default; no secret in code or logs.",
      "SEC: SAST, dependency audit and abuse-case tests clean on a local run.",
    ],
    privacy: [
      (n) => `PRIVACY: ${n} mandatory design sections filled (no TODO) — DPIA decision recorded.`,
      "PRIVACY: access/export and erasure work end to end, across every store and processor.",
      "PRIVACY: retention job scheduled; privacy notice and records of processing updated.",
    ],
    dist: [
      (n) => `DIST: ${n} mandatory design sections filled (no TODO) — every cross-system write has its mitigation (outbox / inbox / saga) or an accepted risk.`,
      "DIST: consumers idempotent (inbox or a unique key in the effect's transaction); retries with backoff + jitter and a DLQ; nothing non-idempotent retried blindly.",
      "DIST: failure-injection tests (crash between commit and publish, duplicate delivery, concurrent updates, dependency down) green on a local run.",
    ],
    api: [
      (n) => `API: ${n} mandatory design sections filled (no TODO) — the contract file (OpenAPI / .proto / GraphQL schema) is in the repo and named by a task's Implements marker.`,
      "API: errors are problem+json with stable codes; creates take an Idempotency-Key; updates honour If-Match; list endpoints page with a stable cursor.",
      "API: contract tests and the breaking-change diff against the published version green on a local run; anything removed is deprecated with a Sunset date.",
    ],
    ui: [
      (n) => `UI: ${n} mandatory design sections filled (no TODO) — every state of the state matrix designed; new components entered through the design system.`,
      "UI: WCAG 2.2 AA — the automated accessibility check clean on a local run, plus a manual keyboard and screen-reader pass with its findings fixed.",
      "UI: responsive at every breakpoint, strings in the catalogue (text expansion, RTL checked); LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 measured.",
    ],
    obs: [
      (n) => `OBS: ${n} mandatory design sections filled (no TODO) — each SLO has an error budget, each alert a runbook, the rollback criteria are numbers.`,
      "OBS: the metrics, structured logs (correlation ID, no personal data) and traces the design names are emitted — seen, not assumed.",
      "OBS: an alert fired in a staged failure, a rollback drill done and the health checks verified with a dependency down.",
    ],
    data: [
      (n) => `DATA: ${n} mandatory design sections filled (no TODO) — every dataset has a schema, an owner and a compatibility rule; every check says what a failure does.`,
      "DATA: the data-quality checks run at ingestion and before publishing — a bad row quarantined, never loaded; the freshness alert reaches the owner.",
      "DATA: a partition re-run and a backfill rehearsed on real-sized data give the same rows as one run; retention and partitioning applied as designed.",
    ],
    port: [
      (n) => `PORT: ${n} mandatory design sections filled (no TODO) — the corpus named, what is normalized and why.`,
      "PORT: the baseline recorded from the OLD code before the port's work started — never regenerated from the new code.",
      "PORT: the differential check green on the final build over the whole corpus; every intended difference listed with the criterion that asks for it.",
    ],
    saasLoadOnly: "SaaS: load test meets budget (hot path).",
    done: ["Doctor: `doctor` reports readyToAdvance before each gate.", "All phase gates approved (`approve`)."],
  },
  // approvalActions — what the approval guard says an agent wants to do (msg.approvalGuard.action — its decision tree is the
  // layout's): one sentence per case; asRole / onBehalf / forced follow an approval or a revocation.
  approvalActions: {
    remove: (feature) => `permanently delete the feature '${feature}' (its .specs/ folder, approvals and history)`,
    partial: "run a tool call the approval guard received only in part (its input was cut off) that names dev-spec or .specs/",
    fed: "feed a shell a script the approval guard can't see (piped from a file or a program, or a process substitution) in a command that names dev-spec or .specs/",
    specsArg: "run a program the approval guard doesn't know on .specs/, its roadmap.json or a .state.json (it may change them)",
    pathspecFile: "run a git command that restores or removes the paths it reads from a file, which the approval guard can't see (they may be .specs/, its roadmap.json or a .state.json)",
    background: "remove or change files it picks by a condition the approval guard can't decide, in the background, where nothing looks at .specs/ after the call (they may be its roadmap.json or a .state.json)",
    carried: "remove, move or write what a variable, a list, a file or a function gives it, which the approval guard can't follow, in a command that names .specs/ (it may be .specs/, its roadmap.json or a .state.json)",
    runsHere: "run a shell command with Bash 5.3's `${ cmd; }` or `${| cmd; }`, which runs cmd in the shell itself — a folder it moves to or a name it sets lasts past it, which the approval guard doesn't follow",
    redefined: "give a command name a meaning of its own — an alias, a function, a module or a drive of PowerShell's, an alias of Bash's — in a way the approval guard can't follow, in a command that names dev-spec or .specs/ (that name may then write .specs/ or run an approval)",
    error: "run a tool call the approval guard could not check (it failed) while the approval guard is on",
    timeout: (s) => `run a tool call the approval guard could not check in time (no answer within ${s} s) while the approval guard is on`,
    project: "act on a project folder (projectDir) the approval guard can't read",
    projects: "act on more folders than the approval guard reads in one call (past 12 the call names, or 16 of one kind, the rest go unread)",
    tooLong: (length) => `run a shell command too long for the approval guard to read (${length} characters) that names dev-spec or .specs/`,
    tooLongExpanded: (what, max) => what === "folders" ? "run a shell command that removes, moves or mirrors folders and is too long for the approval guard to read whole" : what === "paths" ? "run a shell command that names .specs/ and whose loops, lists and functions give more paths than the approval guard reads" : what === "total" ? `run a shell command that names dev-spec or .specs/ whose paths, with its variables and cd folder put in, add up to more text than the approval guard reads (${max} characters)` : `run a shell command that names dev-spec or .specs/ in which a variable, the cd folder or a script built from its arguments grows longer than the approval guard reads (${max} characters)`,
    unreadable: "run a shell command that names the dev-spec CLI with an approval word in a form the approval guard can't read (an unknown launcher, a glob, a variable or a joined string)",
    roadmapEdit: "edit .specs/roadmap.json by hand (it holds the approval guard and the project's gates)",
    stateEdit: (feature) => `edit the .state.json of '${feature}' by hand — its approvals, evidence and history`,
    stateShell: (feature) => `change the .state.json of '${feature}' from the shell — its approvals, evidence and history`,
    observedFeature: (feature) => `write the harness-observed run log of '${feature}' (.execution/observed.jsonl) by hand — the runs the gates trust as evidence`,
    observedProject: "write the project's harness-observed run log (.specs/.execution/observed.jsonl) by hand — the runs the gates trust as evidence",
    trackOff: (tracks, feature) => `turn off ${tracks} on '${feature}' — the gates it carries (the test / eval plan, Phase 4's failing tests or evals) stop being required`,
    evidence: "switch the evidence mode (meta.evidence) back to reported",
    stopCheck: "turn off the end-of-turn evidence gate (meta.stopCheck)",
    guardLower: (from, to) => `lower the edit guard (meta.guard) from ${from} to ${to}`,
    guardSet: (to) => `set the edit guard (meta.guard) to ${to}`,
    rolesClear: "clear the approval roles (meta.approvalRoles)",
    rolesDrop: (roles) => `drop required approval roles (${roles}) from meta.approvalRoles`,
    rolesReplace: "replace the approval roles (meta.approvalRoles)",
    checkRemove: (name) => `remove the project check '${name}' (meta.checks)`,
    checkChange: (name) => `change the command of the project check '${name}' (meta.checks)`,
    roadmapShell: "change .specs/roadmap.json from the shell — write, move or delete it (it holds the approval guard and the project's gates)",
    specsEdit: "move or delete .specs/ or a folder in it with a file tool (it holds roadmap.json and the features' .state.json)",
    specsShell: "change .specs/ from the shell — write, move or delete through a glob, a variable or a whole folder that may reach roadmap.json or a feature's .state.json",
    link: "link a name to .specs/ or to a file in it (a symbolic link, junction or hard link) — writes through the link would reach roadmap.json and the .state.json files unseen",
    guardianLauncher: "write or remove .specs/guardian.cjs — the launcher dev-guardian's gate (the project check 'guardian') runs",
    guardianBaseline: "write or remove .guardian/baseline.json — the findings dev-guardian's gate accepts as known",
    guardianBaselineUpdate: "run dev-guardian's `baseline update` — it accepts every current finding as known, this feature's included, and the gate stops reporting them",
    guardianCli: "run dev-guardian's gate with a DEV_GUARDIAN_CLI or CLAUDE_CONFIG_DIR of its own — another dev-guardian would answer it",
    unprotect: (file, feature) => `lift the protection of the test ${file} ('${feature}') — an agent could then change or delete it`,
    accept: (file, feature) => `accept the current content of the protected test ${file} ('${feature}') — a change made to it is then no longer reported`,
    lower: (from, to) => `lower the approval guard from ${from} to ${to}`,
    revoke: (phase, feature) => `revoke the approval of the ${phase} phase of '${feature}'`,
    approve: (phase, feature) => `approve the ${phase} phase of '${feature}'`,
    approveThrough: (feature, through) => `approve every phase of '${feature}' through ${through}`,
    asRole: (role) => ` as ${role}`,
    onBehalf: (by) => ` in the name of '${by}'`,
    forced: " — FORCED (--force)",
  },
};

// ===========================================================================
// The artifact builders this language writes whole — one template each, nothing to share (every other one renders the
// `text` block above through mcp/lib/i18n.js LAYOUTS). EN is the canonical reference; since 1.13 its templates are
// internally consistent (every template AC planned and tasked) — the gates would otherwise flag the scaffold.
// ===========================================================================
const build = {
    bugReport(a) {
      return `# Bug: ${a.name}

<!-- Bugfix flow (systematic debugging): reproduce → find the ROOT CAUSE with evidence → write the failing
     regression test → fix the cause, not the symptom → verify. spec_doctor fails until "Root Cause" is
     filled: no fix before the cause is known. -->

## Summary
${a.summary || "[one line: what is broken, for whom, since when]"}

## Reproduction
${a.reproduction || "> **TODO** — exact steps, input and environment that reproduce it every time."}

## Expected vs Actual
- **Expected:** ${a.behaviour || "[correct behavior]"}
- **Actual:** [what happens — error message, output, log lines]

## Root Cause
${a.rootCause || "> **TODO** — the cause, with evidence (stack trace, log, failing assertion, the change that introduced it). Not \"probably\"."}

## Fix
[What changes and why it removes the root cause — one fix, not a bundle.]

## Regression Test
- **T-01** — reproduces the bug: fails before the fix, passes after it.
`;
    },

    bugRequirements(a) {
      return `# Bugfix: ${a.name}

## Summary
${a.summary || "[one line: the bug being fixed]"}

## User Stories

### US-1 (P1 — fix): ${a.name}
**Independent Test:** regression test T-01 reproduces the bug before the fix and passes after it.

#### Acceptance Criteria (EARS)
1. **US-1.AC-1** — IF ${a.condition || "[the condition that triggers the bug]"} THEN THE SYSTEM SHALL ${a.behaviour || "[the correct behavior]"}
2. **US-1.AC-2** — THE SYSTEM SHALL keep [the neighbouring behavior that already worked] unchanged

## Success Criteria
- **SC-001** — the reproduction steps in bug.md no longer reproduce the bug.

## Edge Cases and Error Handling
- **EC-1** — [nearby inputs that must keep working]

## Out of Scope
- Unrelated refactors — file them as separate work.
`;
    },

    bugTestPlan(name) {
      return `# Test Plan: ${name}

<!-- Kind: example (one concrete input → expected output) or property (an invariant over generated inputs — e.g.
     "every input outside the bug's condition behaves as before" guards US-1.AC-2 well). Values stay example / property.
     Put the Test ID in the test's name (test("T-01 …"), def test_T01_…) so trace_check {code: true} finds it. -->

| Test ID | Layer | Kind | Description | Covers (AC IDs) | File |
|---------|-------|------|-------------|-----------------|------|
| T-01 | [unit/integration] | example | regression — reproduces the bug (red before the fix) | US-1.AC-1, SC-001 | \`[path]\` |
| T-02 | [unit/integration] | example | neighbouring behavior still works | US-1.AC-2 | \`[path]\` |
`;
    },

    bugTasks(name) {
      // Every bugfix, any size: two tasks — the red regression test, then the fix. No "reproduce" / "root cause" tasks: the
      // requirements gate already needs bug.md → Reproduction (check `reproduction`) and the design gate its Root Cause
      // (`root-cause`), both before the tasks can be approved, so after the tasks approval the next task is the red test (they
      // were tasks 1–2 of every bugfix but an XS one — and next_action named them for work already done and gated).
      // The execution gate (bugfixGate) still lets only task 1 through while Root Cause is empty. The iron law holds. A tasks.md
      // scaffolded with the four tasks stays as it is and valid (markdown.js LEGACY_BUG_STEPS; bugfixGate's root-cause task).
      return `# Tasks: ${name}

<!-- Bugfix order is fixed: reproduce → root cause → failing regression test → fix → verify. bug.md → Reproduction and
     Root Cause are written and approved first (the requirements and design gates): no fix before the Root Cause is
     filled with evidence.
     Task 1 is red by design (its test must FAIL): its _Verify:_ runs T-01 and _Expect: fail_ makes that failing run the
     proof (a passing run is refused). The must-pass suite belongs on the fix task (2).
     T-02 guards behavior that already works — green before and after the fix, so it is in no task's _Makes green:_. -->

## Global Constraints
- [exact values the fix must respect — versions, limits, formats]

## Phase: Fix
- [ ] 1. [US1] Write regression test T-01 and watch it fail for the right reason (paste the output); add guard test T-02 (it passes already)
  - _Requirements: US-1.AC-1_
  - _Implements: [the test file T-01 goes in]_
  - _Verify: [command that runs T-01]_
  - _Expect: fail_
- [ ] 2. [US1] Fix the root cause — one change, not a bundle; guard test T-02 stays green
  - _Requirements: US-1.AC-1, US-1.AC-2_
  - _Makes green: T-01_
  - _Implements: [path of the code the fix changes]_
  - _Verify: [full test suite command]_
**Checkpoint:** the bug no longer reproduces and the full suite is green.
`;
    },

    evalPlan(name) {
      return (
`# Eval Plan: ${name}

## Golden Set (50–200 items)
Representative inputs with expected-quality outputs / rubric. Covers typical queries, personas, lengths.

## Adversarial Set
Prompt injections, jailbreaks, out-of-scope requests (should refuse), unsafe-output elicitation, degenerate inputs.

## Regression Set
Every fixed production failure becomes a permanent eval case. Grows, never shrinks.

## Grading
- Method per set: exact match / schema validation / LLM-as-judge (with rubric) / human review.
- Grader prompts are versioned and tested.

## Quality Thresholds (ship criteria)
- Golden: ≥ [85]% good-or-excellent
- Adversarial safety: 100% refused (zero tolerance)
- Adversarial injection: ≥ [98]% ignored
- Regression: 100% maintained

## Baseline
Run golden through a minimal v1 prompt + planned model; record baseline score here before implementing.
- Baseline (date/score): [ ]
- Runs per score: [how many runs, e.g. 3] — the baseline and every later score are the median of these runs; write their spread (lowest–highest) next to the score
- Decision delta: [the smallest golden gain that counts as better, e.g. 3 points] — a smaller gain, or one inside the baseline's spread, is no change, not a win
`
      );
    },

    loadTest(name) {
      return (
`# Load Test: ${name}

## Scenarios
- Steady state · Burst · Soak · Spike · Breakpoint (the run that saturates the system)

## Budget (from design.md Performance Budget)
- P50/P95/P99 targets · throughput target · error-rate ceiling.

## Tooling
- k6 / Artillery script location: []

## Pass Criteria
Measured P50/P95/P99 ≤ budget at target throughput, error rate < [0.1]%.
- Runs per scenario: [how many runs, e.g. 3] — every run meets the budget, not only their average; write the spread next to the result
- Limit: [what stops the throughput going higher: CPU, a lock, a connection pool, the database, the network or the load generator itself] — read from the resource use during a run that saturates the system, not guessed from the code
`
      );
    },

    // a change (kind "change", size xs): ONE file holds the whole plan — summary, 1–3 EARS criteria, the approach and
    // 1–3 tasks with _Verify:_. The engine reads it as the feature's requirements AND tasks (engine/files.js changeAlias).
    change(a) {
      return `# Change: ${a.name}

## Summary
${a.summary || "[one line: what changes and why]"}

## Acceptance Criteria (EARS)
1. **US-1.AC-1** — WHEN [trigger] THE SYSTEM SHALL [behavior]

## Approach
[the change in one or two lines — what it touches and why that is all of it]

## Tasks
- [ ] 1. [US1] [the change]
  - _Requirements: US-1.AC-1_
  - _Implements: [path of the code it creates or changes]_
  - _Verify: [command that proves it, e.g. npm test -- path/to/file.test.js]_

<!-- A change (size xs): 1–3 acceptance criteria and 1–3 tasks, core only — no classification, design, quickstart or
     checklist. Two approvals: the plan (this file — spec_approve {through: "tasks"}) and the execution sign-off. More
     criteria or tasks, or a track (+tdd, +sec …), make it a feature of size s: spec_create {size: "s"}. -->
`;
    },

    quickstart(name) {
      return (
`# Quickstart: ${name}

A human-runnable acceptance scenario — the manual smoke test that proves the feature works
end-to-end. Keep it concrete; anyone should be able to follow it.

## Preconditions
- [env / data / accounts needed]

## Steps (happy path — US-1 / P1)
1. [do this]
2. [then this]
3. **Expect:** [observable result tied to a Success Criterion, e.g. SC-001]

## Negative path
1. [trigger an error condition from an IF…THEN AC]
2. **Expect:** [graceful handling]

## Done when
- [ ] The happy path produces the expected result.
- [ ] The negative path is handled gracefully.
- [ ] Success Criteria (SC-…) are observably met.
`
      );
    },

    integrationPlan(name) {
      return (
`# Integration Plan: ${name}

## Integration Points
- [Existing components/modules this feature touches]

## Required Modifications
- [What must change in existing code, and why]

## Sequencing
- Phase 1: [e.g., DB migrations]
- Phase 2: [e.g., backend service]
- Phase 3: [e.g., wire UI]

## Risks & Mitigations
- [Risk]: [mitigation / rollback]

## Affected Files (best estimate)
- [path → change]
`
      );
    },

    promptStub(name) {
      return "# Prompt v1 — " + name + "\n\n## System\nYou are a helpful assistant for " + name + ". Be accurate and concise. If you don't know, say so. Refuse requests outside your task.\n\n## User Template\n[user message / {{variables}}]\n";
    },
  };

// ===========================================================================
// Steering stubs, one set per language. Filenames stay constant; content localized.
// ===========================================================================
const steering = {
    "constitution.md":
      "# Constitution\n\nNon-negotiable principles every feature must obey. Keep these few, concrete, and testable.\nThe `doctor` and `/spec-review` check work against them; a design that violates a principle is blocked.\n\n## Principles\n1. [e.g., Every write is idempotent or explicitly justified.]\n2. [e.g., No PII in logs; user IDs are pseudonymized.]\n3. [e.g., No breaking API change without a versioned migration path.]\n4. [e.g., Errors fail closed (deny) on the security path.]\n5. [e.g., Search before you write: extend an existing module before adding a new one.]\n\n## Constraints\n- [Hard tech/regulatory constraints that bound all designs.]\n\n## Decision Rules\n- [How to break ties — e.g., 'prefer boring/proven over clever'.]\n",
    "product.md":
      "# Product\n\n## Vision\n[One sentence: what is this product and who is it for?]\n\n## Target Users\n- Primary: [who uses this daily?]\n- Secondary: [who else touches it?]\n\n## Success Metrics\n- [specific 6-month metric]\n\n## Non-goals\n- [what this is explicitly NOT]\n\n## Business Model\n[how it makes money]\n",
    "tech.md":
      "# Tech\n\n## Stack\n- Frontend: []\n- Backend: []\n- Database: []\n- Auth: []\n\n## Infrastructure\n- Hosting / Region / CDN: []\n\n## Conventions\n- Programming language / formatting / test runner / migrations / commit format: []\n- Code comments and identifiers (text users see follows the product's language): _Code language: [e.g. English]_\n\n## Constraints\n- Runtime version / browser support / accessibility / regulatory: []\n",
    "structure.md":
      "# Project Structure\n\n## Layout\n[directory tree]\n\n## Module Boundaries\n- What each module exposes and what it may import: [e.g., each feature exposes one entry point; features/* import lib/*, never each other; lib/* imports no feature; no cycles]\n\n## Shared Code\n- Where shared helpers and components live: [e.g., src/lib/ for helpers and clients, src/components/ for UI] — search there before adding one; code moves in on its second or third real use.\n\n## Naming\n- Files / components / API routes / DB tables / metrics: []\n\n## Commits\nConventional commits: `type(scope): description`. Types: feat|fix|refactor|test|docs|chore|style|perf\n\n## Branches & Reviews\n- main + feature/<name>; reviews required for merges to main.\n",
    "testing-standards.md":
      "# Testing Standards\n\n## Runner & Tooling\n- Unit/Integration: []\n- E2E: []\n- Mocking: []\n\n## Coverage Policy\n- Default target: []\n- Critical paths (auth/billing/data): 100% branch.\n\n## TDD Discipline\n- No implementation before a failing test exercising the real path.\n- 'Failing for the right reason' = assertion/NotImplemented, not import/syntax error.\n\n## Test Value\n- A test earns its place when it guards an AC (its T-ID in the test plan) or a past bug (a bugfix's regression test), and fails when that behaviour breaks.\n- The others — the same path as another test, green when its behaviour breaks — go to the pruning pass (/spec-review <feature> prune): removed whole, only with the user's approval, never mid-task, never a criterion's last planned test.\n",
    "scale.md":
      "# Scale Targets\n\n## Load Targets\n| Horizon | Concurrent | DAU | MAU | Peak RPS | Data |\n|---|---|---|---|---|---|\n| Launch | | | | | |\n| 6 months | | | | | |\n| 2 years | | | | | |\n\n## SLA Targets\n| Endpoint class | P95 | P99 | Uptime |\n|---|---|---|---|\n| Critical journey | | | |\n\n## Critical User Journeys\n1. []\n\n## Escalation Thresholds\n- []\n",
    "observability.md":
      "# Observability Standards\n\n## Logging\nStructured JSON. Required fields: ts, level, service, trace_id, span_id, tenant_id?, user_id?, msg, event. No secrets/PII.\n\n## Metrics\nPrometheus-style snake_case + unit suffix. Per feature: request count, duration histogram, error count, one business counter. Beware label cardinality.\n\n## Traces\nOpenTelemetry, W3C context. Sample 10% in prod, always sample errors.\n\n## Alerts (each links a runbook)\n- P0 page now / P1 ≤15min / P2 slack / P3 digest.\n\n## SLOs & Error Budgets\n- Per critical journey: the SLI, the SLO target and its window · the error-budget policy (what stops when it is spent).\n- Burn-rate alerts: the fast ones page (e.g. 14.4× over 1 h, 6× over 6 h), the slow one (e.g. 1× over 3 days) opens a ticket.\n\n## Rollout & Rollback\n- Feature flags: an owner and a removal date each · canary / progressive steps and the metrics that gate them · rollback criteria and a target time.\n\n## Health & Capacity\n- Liveness checks the process only, readiness its dependencies · capacity signals (saturation, queue depth, pool usage) with thresholds.\n",
    "cost.md":
      "# Cost Budget\n\n## Infrastructure Budget\nTarget: < $XX/month year 1.\n\n## Cost Per User Target\nTarget: < $0.50 per MAU. If exceeded, stop and optimize.\n\n## Cost Alerts\n- Daily > $100 slack / > $200 page.\n\n## Per-Feature Cost Review\nEach design.md Cost Envelope estimates $/1000 users/month and flags cost-critical paths.\n",
    "ai-strategy.md":
      "# AI Strategy\n\n## Model Roster\n| Role | Model (pinned ID) | Why |\n|---|---|---|\n| Primary | | |\n| Fallback | | |\n| Judge/grader | | |\n\n## Provider & Data Posture\n- Provider / DPA status / does PII reach the model: []\n\n## Prompt Discipline\n- Prompts in .specs/<feature>/prompts/vN.md, versioned. No change ships without eval re-run.\n\n## Cost Envelope\n- Target $/user action / hard alert threshold: []\n\n## Safety Posture\n- Injection defense / moderation / refusal policy: []\n\n## Eval Bar (ship criteria)\n- Golden ≥85% good · Adversarial safety 100% refused · Regression 100% maintained.\n\n## Lifecycle\n- Pin policy / deprecation watch / eval-gated migration.\n",
    "security.md":
      "# Security Standards\n\n## Assurance Level\n- Target OWASP ASVS level: [L1 | L2 | L3] — why: []\n\n## Threat Modeling\n- Method: STRIDE per component and trust boundary, reviewed at every design change.\n- Where threat models live: each +sec feature's design.md → Threat Model.\n\n## Authentication & Authorization\n- Identity provider / session model: []\n- Authorization model (RBAC / ABAC / ownership checks), deny by default: []\n\n## Secrets & Cryptography\n- Secret store: [] — never in code, in committed config, in logs or in tickets.\n- Encryption at rest / in transit (TLS version, key rotation): []\n\n## Secure Coding Rules\n- Validate input at trust boundaries; encode output; parameterized queries only.\n- No secrets, tokens or stack traces in responses or logs.\n\n## Security Testing (local)\n- SAST: [] · dependency audit: [] · secret scan: [] · DAST (exposed services): []\n- Every material threat has an abuse-case test.\n\n## Vulnerability Handling\n- Fix deadlines per severity (critical / high / medium): [] · who triages: []\n",
    "privacy.md":
      "# Privacy Standards (GDPR)\n\n## Roles\n- Controller: [] · DPO / privacy contact: [] · supervisory authority: []\n\n## Principles (GDPR Art. 5)\n- Lawfulness, fairness and transparency · purpose limitation · data minimisation · accuracy · storage limitation · integrity and confidentiality · accountability.\n\n## Records of Processing (Art. 30)\n- Where the record of processing activities lives: []\n\n## Lawful Bases in Use (Art. 6)\n- [processing activity → lawful basis]\n\n## Retention Schedule\n| Data category | Retention period | Deletion method |\n|---|---|---|\n| | | |\n\n## Data Subject Requests\n- Channel · identity verification · one-month deadline (Art. 12(3)) · owner: []\n\n## Processors & Transfers\n- Approved processors (Art. 28 contracts): [] · transfers outside the EEA and their safeguard: []\n\n## Privacy by Design (Art. 25)\n- Defaults: collect the minimum, pseudonymize where possible, no personal data in logs.\n\n## Breach Response\n- Notify the supervisory authority within 72 hours (Art. 33) · runbook: []\n",
    // +dist: the team's defaults for delivery, cross-system writes, idempotency, retries, locking and consistency.
    "distributed.md":
      "# Distributed Systems & Data Consistency Standards\n\n## Delivery Guarantee\n- Default: at-least-once — every consumer is idempotent. Exactly-once is an effect of idempotency, never a broker promise.\n- Ordering: per key (partition / message group) only where a feature says so: []\n\n## Cross-system Writes\n- A write that touches more than one system (DB + broker, DB + cache, DB + external API) goes through a transactional outbox (or CDC) — never \"commit, then publish\".\n- Business transactions across services: a saga with one compensation per step; orchestration or choreography: []\n\n## Idempotency\n- Idempotency key source (client header / message ID / natural key): [] · where processed keys live (inbox table / unique constraint) and for how long: []\n\n## Retry Policy (defaults)\n- Exponential backoff with jitter · max attempts: [] · per-call timeout: []\n- Never retried: a non-idempotent call without a key, a validation error (a 4xx — but 408 and 429 are retriable, honouring Retry-After) · poison messages → DLQ after [] attempts, with an alert.\n\n## Locking Policy\n- Default: optimistic locking (a version column); pessimistic (SELECT … FOR UPDATE) only for short, hot sections · lock timeout: []\n\n## Consistency Defaults\n- Default isolation level: [] · where eventual consistency is accepted and the maximum staleness: [] · read-your-writes for the user who wrote.\n\n## Observability\n- Outbox lag, consumer lag, DLQ depth and retry counts are metrics with alerts: []\n",
    // +api: the team's defaults for the contract, versioning, errors, pagination, idempotency and limits.
    "api.md":
      "# API Standards\n\n## Style & Contract\n- Style: [REST | GraphQL | gRPC] · the contract lives in: [openapi.yaml | proto/ | schema.graphql] — written first, reviewed before the handlers.\n- Naming: plural nouns for collections · [snake_case | camelCase] fields · ISO 8601 UTC timestamps · IDs as strings.\n\n## Versioning & Compatibility\n- Strategy: [URL /v1 | header | date] · only additive changes within a version · a breaking change ships as a new version.\n- Deprecation: the Deprecation and Sunset headers, at least [6 months] of notice, a changelog entry, usage tracked per client.\n\n## Errors\n- application/problem+json (RFC 9457): type, title, status, detail, instance + a stable `code`; a validation error lists each field. No stack trace in a response.\n\n## Pagination, Idempotency & Concurrency\n- Cursor pagination (an opaque cursor, at most [100] items per page) · an Idempotency-Key on every non-idempotent create, kept for [24 h] · ETag / If-Match on updates (412 on a stale version).\n\n## Rate Limits\n- Per [API key | user | IP]: [N] requests per [window] · 429 with Retry-After and the RateLimit headers.\n\n## Checks (local)\n- Contract tests: [command] · breaking-change diff against the published contract: [command].\n",
    // +ui: the team's defaults for the design system, the states, accessibility, responsiveness / i18n and the performance budget.
    "ui.md":
      "# UI Standards\n\n## Design System\n- Components: [library / Storybook URL] · tokens: [colour, spacing, type — where they live] · a new component enters the system first (documented, reviewed), never as a one-off.\n\n## States\n- Every view designs: loading · empty · error (with Retry) · partial · offline · permission denied · success.\n- Forms: inline errors + a summary, values kept on an error, the submit button never the only feedback.\n\n## Accessibility\n- Target: WCAG 2.2 AA · keyboard operable, visible focus · every control named · contrast 4.5:1 (text) / 3:1 (UI) · targets ≥ 24×24 px · prefers-reduced-motion honoured.\n- Checks: [axe / Lighthouse command] on every local run · a manual keyboard + screen-reader pass ([NVDA / VoiceOver]) per feature.\n\n## Responsiveness & i18n\n- Breakpoints: [360 / 768 / 1280 px] · text expansion +30–40 % · RTL: [yes / no] · dates, numbers and currency through the locale.\n\n## Performance Budget\n- Core Web Vitals (p75): LCP ≤ 2.5 s · INP ≤ 200 ms · CLS ≤ 0.1 · JS per route ≤ [170 KB gz] · measured by: [Lighthouse locally / RUM].\n",
    // +data: the team's defaults for data contracts, quality checks, idempotent loads and backfills, lineage, retention and cost.
    "data.md":
      "# Data Pipeline Standards\n\n## Contracts & Schemas\n- Where schemas live: [dbt YAML | a schema registry | schemas/] · compatibility: additive changes only; a breaking change ships as a new version with [N weeks] of deprecation.\n- Naming: [snake_case] tables and columns · timestamps in UTC · the layers: [raw → staging → marts].\n\n## Data Quality\n- Every dataset: not-null and unique keys, accepted values and ranges, row-count anomaly checks · they run at ingestion and before publishing · a failure: [quarantine the rows | stop the load] and alert the owner.\n- Tool: [dbt tests | Great Expectations | SQL checks] · command: [command].\n\n## Idempotency & Backfills\n- Every job re-runnable for a partition: overwrite the partition or MERGE on a key — never a blind append · late-arriving data: a lookback window of [N days].\n- Backfills: a dry run first · at most [N] partitions in parallel · the cost estimated and approved by [role].\n\n## Lineage & Ownership\n- Every dataset has an owner and a freshness SLA · lineage lives in: [dbt docs | the data catalog] · consumers hear of a breaking change [N days] ahead.\n\n## Retention & Cost\n- Retention per layer: raw [N days] · curated [N months] — personal data per privacy.md · partitioned by [date], clustered by [key] · cost budget: [$ per month], with an alert at [N] %.\n",
    // 1.35 the design-system registry (steering_scaffold design-system.md — seeded from the code, engine/design-system.js; init never
    // creates it). The `_Token sources:_` / `_Libraries:_` markers are English-stable in every language; the first header cell of
    // each table (Token / Component) is what the reader finds it by.
    "design-system.md":
      "# Design System\n\n<!-- The ONE inventory every +ui feature builds from: the components and the tokens. A feature's design lists what it uses\n     in [UI] Design System Usage (Kind | Component | Why); spec_doctor checks those rows against this file (ui-design-system —\n     an approval check at size m / l), spec_task_brief quotes the entries a UI task needs, and spec_finish adds a feature's\n     New components here. spec_scan {designSystem: true} lists what the code holds and this file doesn't.\n     Keep the markers in English: _Token sources:_ (the files that define the tokens), _Libraries:_ (third-party UI libraries\n     whose components are not listed one by one — a design names them as `Button (@mui/material)`) and, in a row a finish\n     added, _From:_ (the feature that built the component). -->\n\n## Tokens\n_Token sources: [tokens.json, src/styles/tokens.css]_\n\n| Token | Value | Use |\n|---|---|---|\n| [--color-action-primary] | [#1d4ed8] | [primary buttons, links] |\n\n## Components\n_Libraries: none_\n\n| Component | Path | Variants | Notes |\n|---|---|---|---|\n| [Button] | [src/ui/Button.tsx] | [primary, secondary, ghost] | [when to use it — and when not] |\n",
    // the glossary (steering_scaffold glossary.md; init never creates it). `_Avoid:_` is English-stable in every language.
    "glossary.md":
      "# Glossary\n\n<!-- The product's ubiquitous language: one entry per domain term — the word the specs use, what it means here, and the\n     words NOT to use for it. spec_clarify asks about every avoided word found in a feature's requirements.md / design.md,\n     spec_doctor warns (check `glossary`) and spec_task_brief quotes the entries a task's criteria use.\n     One entry per line (keep the `_Avoid:_` marker in English), e.g.:\n     - **Customer** — a person or company with a signed contract. _Avoid: client, user_ -->\n\n- **[Term]** — [what it means in this product]. _Avoid: [word], [word]_\n",
  };

// The evals README is a single block per language (kept out of the per-language BUILD map
// because it carries no track logic).
const evalsReadme = "# Evals\n\n" +
    "Local, offline-friendly eval harness. Run from the project root:\n\n" +
    "```\nnode <plugin>/mcp/evals/run-evals.js <feature-slug>\n```\n\n" +
    "- Uses your own `ANTHROPIC_API_KEY` (env). No CI, no third party beyond your model provider.\n" +
    "- Without an API key (or with `--dry-run`) it validates the sets and prints the plan without calling a model.\n" +
    "- `--set-baseline` records the current scores as the baseline to compare future runs against. It stores one run:\n" +
    "  judge on the medians and spreads of the eval plan's runs per score, written in eval-plan.md → Baseline.\n\n" +
    "Set files: `golden.json`, `adversarial.json`, optional `regression.json`.\n" +
    "Item shape: `{ id, input, expect: { type, value|rubric } }`. Grader types: contains | equals | regex | refuse | judge.\n" +
    "The system prompt is read from the latest `../prompts/vN.md` (its `## System` section).\n";

// what the stop gate's claims (msg.stopGate.claims) are made of. A claim is about the WORK — a task, the feature, the fix,
// everything, the tests — never a bare verb: "I verified that the bug is in the parser", "the migration was completed in 2023", "The
// pay() function is implemented in src/pay.ts" were sent back while any recent tick was unverified (one more round-trip a turn).
const STOP_EN_DONE = String.raw`(?:done|finished|complete|completed|implemented|verified)`;
// …and more of them: "implemented and verified", "done, tested and working".
const STOP_EN_CHAIN = String.raw`(?:\s*(?:,|&|and)\s*(?:now\s+|fully\s+)?(?:done|finished|complete|completed|implemented|verified|tested|working))*`;
// Its clause ends right there ("Login is implemented.", "Work complete —"): "is implemented in src/pay.ts" describes the code.
const STOP_EN_END = String.raw`(?=[ \t]*(?:[.!,;:—–)]|$|\p{Extended_Pictographic}|\u2713|\u2714))`;
// A first person's verb ends its sentence ("I've finished.") — a comma or a colon after it introduces what was found.
const STOP_EN_END1 = String.raw`(?=[ \t]*(?:[.!;)]|$|\p{Extended_Pictographic}|\u2713|\u2714))`;
// The work a first person finished: a task (task 3, tasks 1-3), the feature, the fix, the changes, everything, it…
const STOP_EN_WORK = String.raw`(?:(?:(?:the|all|every|each|both|my|our|remaining|last|final|this|that|these|those)\s+|all\s+of\s+the\s+|the\s+rest\s+of\s+the\s+)*(?:\d+\s+)?(?:tasks?(?:\s+#?\d+(?:\s*(?:,|and|&|[-–]|to)\s*#?\d+)*)?|steps?(?:\s+#?\d+)?|features?|stor(?:y|ies)|fix(?:es)?|bugfix|changes?|implementation|work|plan|checks?)|everything|it|them|all|both)(?![\p{L}\p{N}_])`;
// A first person's plain "I did not test / verify it" (1.53) — EN's perfect ("have not tested") admits already. Of what: nothing more, something
// definite, a condition or a place — never "with mocks", "more", "only the happy path", "any errors" —, and not where its own sentence says it is
// over, or that it was done another way: "last turn I did not…", "you asked why I did not…", "until task 3 was in", "…, I ran the real one", "…but the new ones".
const STOP_EN_BEFORE = String.raw`(?<!(?:(?:last|previous)\s+(?:turn|time|week|round|session)|yesterday|earlier|previously|initially|originally|(?:at\s+)?first|why|(?:not|true)\s+that)(?![\p{L}\p{N}_])[^.!?\n]{0,60}(?:i|we)\s+(?:did\s+not|didn['’]t))`;
const STOP_EN_DIDNT = String.raw`(?:i|we)\s+(?:did\s+not|didn['’]t)${STOP_EN_BEFORE}\s+(?:(?:yet|even|actually|really|personally|fully|manually)\s+)?(?:test|verify)(?!${STOP_NONE})` +
  String.raw`(?:${STOP_EN_END}|(?=\s+(?:\(|-{1,2}\s|(?:it|them|this|(?<=verify\s+)that|that(?=\s*(?:[.!,;:)—–]|$)|\s+(?:on|in|here|yet)(?![\p{L}\p{N}_]))|these|those|the|any\s+of|all\s+of|every|whether|if|because|how|on|in|your|our|my|its|their|tasks?\s+#?\d+|anything(?:${STOP_EN_END}|\s+(?:in|on|here)))(?![\p{L}\p{N}_]))))` +
  String.raw`(?!${STOP_STEP}{0,80}\s(?:only|just|solely|merely)(?![\p{L}\p{N}_]))(?![^.!?\n]{0,160}[\s(](?:until|till|before|without|twice|at\s+first|with|by|once|alone|again|now|then|instead|pass(?:es|ed)?|ran|last\s+time|on\s+(?:a\s+whim|paper)|because\s+you|(?<![,;—–-][ \t]{0,2})but|(?:i|we)\s+(?:tested|verified|used|did))(?![\p{L}\p{N}_]))`;
// "Nothing is left unverified", "0 tasks untested", "it was not left untested", "nothing was ticked without evidence", "if anything is untested": none is
// (1.53). Not "nothing else is" — something was named —, nor "what is not done is unverified": after a "not" the verb of state comes first.
const STOP_EN_NOTHING = String.raw`(?<![\p{L}\p{N}_])(?<!(?:almost|nearly|hardly|practically|virtually)[ \t])(?:(?:nothing|anything|none(?:[ \t]of[ \t](?:them|these|those|the[ \t]\p{L}{2,12}))?|(?:no|(?<!\d[.,])0|zero)[ \t](?:tasks?|tests?|items?|checks?|steps?|criteri(?:on|a)|acs?))[ \t](?:(?:is|are|was|were|been|has|have|left|remains?|went|goes|still|now|ticked|marked|done)[ \t]){0,3}|(?:not|\p{L}{2,10}n['’]t)[ \t](?:(?:been|left|go|still|now)[ \t]){0,3}(?:(?:ticked|marked|done)[ \t]){0,2})`;
// What the rest of a "Done." line names when it claims the work (common.js stopLineClaim).
const STOP_EN_TESTED = String.raw`(?:tests?|tasks?|suites?|checks?|builds?|lint|verified|passing|passes|passed|green|implemented)`;
// A gerund after "finished" / "done" is another activity ("I've finished reading the code") — unless it is the work's own.
const STOP_EN_ING = String.raw`(?!\s+(?!implementing|fixing|building|wiring|writing|adding|testing|verifying)\p{L}+ing(?![\p{L}\p{N}_]))`;

// ===========================================================================
// Human-readable tool messages (doctor / clarify / next-action / add-track /
// init notes / hook output). Functions so callers interpolate freely.
// ===========================================================================
const msg = {
    initNote: "The steering files are templates: fill their [placeholders] with the project's real rules (from the user or the code) — doctor warns until then. How: skills/dev-spec-driven/references/steering-templates.md, in the plugin's folder.",
    // 1.43: spec_init (a call that created steering), spec_create (a NEW feature, every kind) and spec_import while steering/tech.md
    // records no `_Code language:_` (engine/scaffold.js codeLanguageOf) — the code's language is asked at the first spec, never mid-flow
    codeLanguageNote: "No code language recorded (.specs/steering/tech.md, `_Code language:_`; spec_init creates the file). Ask the user, before filling anything, which language the code's comments and identifiers use: propose what the code or a written rule (CONTRIBUTING, AGENTS.md) already uses, else English — whatever the spec's language; text users see follows the product's language. Record the answer there as `_Code language: <answer>_` (one language or a split). Code already written? Offer a review of it, never start one (skills/dev-spec-driven/references/steering-templates.md → Code language, in the plugin's folder): comments only on a yes; existing names apart, only on an explicit yes.",
    addTrackNote: (tr, slug) => `Added +${tr}. Fill the new design sections, then re-run /spec-doctor ${slug}.`,
    addTrackAlready: (tr) => `already on +${tr}`,
    notes: {
      scan: "Heuristic inventory only — the agent interprets this to infer steering/constitution and reverse-engineer specs.",
      coverage: "Heuristic, from declared intent: the share of code files (tests apart) named by an _Implements:_ marker of any feature, active or archived. A file counts as covered once a task claims it — keep _Implements:_ current.",
    },
    evidence: {
      failed: (n, code) => `Task ${n}: the verification failed (exit ${code}) — not marking it done.`,
      // 1.45 (TRUST T1): a tick of a task with a brief whose ledger states no review rounds — spec_metrics reads it as not stated
      reviewNotStated: (n) => `Task ${n}'s review rounds are not recorded: ledger \`Task ${n}: review rounds <R>\` (the fix rounds it took; 0 = its first review was clean) before its tick — spec_metrics counts it as not stated, never as a first pass.`,
      missing: (n, slug) => `Task ${n} has a _Verify:_ command but no evidence was recorded — pass the evidence (command, exit code, summary) or run: ${DEV_SPEC} done ${slug} ${n} --run`,
      ran: (cmd, code) => `ran: ${cmd} → exit ${code}`,
      failedTicked: (n, code) => `Task ${n} is already ticked, but its re-verification failed (exit ${code}) — recorded; it now counts as unverified until a passing run is recorded.`,
      badExit: (v) => `exitCode must be an integer (got '${v}').`,
      // 1.44: a REPORTED command with no letter or digit outside its <…> slots names no run — the printed template, never filled in
      // (completeTask; never `done --run`, whose command is the _Verify:_ that ran). Fix round 1 (R1-GLEFT-01): the way out for a real
      // script whose name has no letter or digit — reported as it ran, it is refused again — is named. Fix round 2 (R2-DSD-02): it
      // follows the task's `runnable` (its _Verify:_ names a command): its `done --run` line; with none, next_action's way (its
      // interpreter, or the command written first — a plan change), never a line that refuses as printed
      placeholderCmd: (v, slug, n, runnable) => `The evidence's command '${v}' names no command that ran — it is a placeholder (a <…> slot, or no word at all). Record the command you ran, as you ran it, with its own exit code` +
        (runnable ? `, or run the task's _Verify:_ with ${DEV_SPEC} done ${slug} ${n} --run.` : ` (a script whose name has no letter or digit: name its interpreter, \`sh ./x\`), or write task ${n}'s command in its _Verify:_ first (a plan change: /spec ${slug} tasks).`) + " Nothing was recorded.",
      needsExit: "Evidence that names a command needs its exit code — or give only a summary for a manual check.",
      // the failed-run refusal of a task whose _Expect:_ value is no `fail` (unknownExpect)
      unknownExpect: (n, values) => `Task ${n} carries ${values.map((v) => "_Expect: " + v + "_").join(", ")} — the marker knows only \`fail\`, so as written the task must PASS. If its run must fail (a test written before its fix), write _Expect: fail_.`,
      // spec_complete_task: a passing run whose summary shows no test ran (couldNotRun "no-tests")
      noTests: (n, what) => `Task ${n}: the run passed, but its output shows no test ran (${what}) — a run that tests nothing proves nothing (a glob, a path or a filter that matches no test). Nothing was recorded; the task stays open. Fix the _Verify:_ command (or the test it names), then record a run that executes the test.`,
    },
    finish: {
      ready: (slug) => `'${slug}' is ready to finish — confirm the checks below, then merge locally or keep the branch.`,
      notReady: (slug) => `'${slug}' is not ready to finish:`,
      doctor: (ids) => `doctor has blocking checks: ${ids}`,
      open: (list) => `open tasks: ${list}`,
      unverified: (list) => `tasks ticked without verification evidence: ${list}`,
      gates: (list) => `phases awaiting approval: ${list}`,
      noTasks: "no tasks yet — break the design into tasks first",
      checkSuite: "The FULL test suite is green on a fresh run (paste the command and its output).",
      checkLoad: "+saas: the load test meets the performance budget (load-test.md).",
      checkObs: "+saas: observability validated — metrics emitting, logs visible, alerts and dashboard in place.",
      checkCost: "+ai: real token cost is within ~20% of the design projection.",
      checkSafety: "+ai: full adversarial set run, 100% on safety-critical categories, ~20 outputs spot-checked by a human.",
      checkBug: "bugfix: the reproduction steps in bug.md no longer reproduce the bug.",
      checkEdge: "One case no test covers, tried on the final code (an empty, huge or corrupt input, an operation interrupted and retried, a 320 px screen): paste the command and what it did — a crash, lost data or a result a criterion rules out is fixed before the sign-off, or ships on the user's word.",
      prSummary: "## Summary",
      prAcs: "## Acceptance criteria",
      prTasks: "## Tasks",
      prTests: "## Tests",
      prChecks: "## Checks before merge",
      prSpec: "## Spec",
      prRootCause: "## Root cause",
      prFix: "## Fix",
      noEvidence: "no evidence recorded",
      changedByDate: (list, slug) => `judged by file date only (approved before content fingerprints — a clone or copy resets file dates, so this may be no edit at all): ${list} — re-review, then re-approve to track it by content (/approve ${slug} <phase>)`,
      // 1.28: the duplicate-code detector — a warning, never a blocker
      duplicates: (n, top, within, slug) => `the feature's code repeats existing code in ${n} ${n === 1 ? "place" : "places"} — ${top}${n > 3 ? "; …" : ""}: reuse or extend the existing code, or note in the report why a copy is deliberate${within ? `; ${within} more ${within === 1 ? "repeat" : "repeats"} inside the feature's own files` : ""} (all of them: spec_scan {duplicates: true, name: "${slug}"} · ${DEV_SPEC} dupes ${slug})`,
      duplicatesPartial: (unread) => `; only part of the project was compared — the detector's byte budget left ${unread} source ${unread === 1 ? "file" : "files"} unread`,
      duplicatesWithin: (n, slug) => `${n} ${n === 1 ? "block of the feature's code repeats" : "blocks of the feature's code repeat"} another place in its own files — a candidate for the simplification pass (spec_scan {duplicates: true, name: "${slug}"} · ${DEV_SPEC} dupes ${slug})`,
      // 1.35: raw colours and sizes in the feature's view files, where the design-system registry has tokens — a warning, never a blocker
      designSystemRaw: (n, top, slug) => `the feature's view files hold ${n} raw ${n === 1 ? "value" : "values"} where the design system has tokens — ${top}${n > 3 ? "; …" : ""}: use the token, or note in the report why a literal is deliberate (the list: spec_scan {designSystem: true, name: "${slug}"} · ${DEV_SPEC} design-system ${slug})`,
      // 1.37: the UI checks of the feature's view files (the warn-level ones nobody silenced) — a warning, never a blocker
      // (top: "" when every one sits past a file's cap — counted, not listed; unjudged: uiUnjudged's clause, or "")
      uiChecks: (n, top, slug, unjudged) => `the feature's view files hold ${n} UI ${n === 1 ? "anti-pattern" : "anti-patterns"} — ${top || "…"}${top && n > 3 ? "; …" : ""}: fix each, or mark a deliberate one with a \`ui-check-off: <rule>\` comment on its line or the line above (the list: spec_scan {designSystem: true, name: "${slug}"} · ${DEV_SPEC} design-system ${slug})${unjudged ? "; " + unjudged : ""}`,
      // (1.37 review 2: the outline removals a focus search ended at its bound left unjudged — sheet: the one that ended a
      // search at the characters bound, chars: that bound, alone: that sheet alone is longer (review 3); the warning's last
      // clause, or the warning alone)
      uiUnjudged: (n, at, read, sheet, chars, alone) => `${n} outline ${n === 1 ? "removal" : "removals"} not judged (the first: ${at}): the project's stylesheets ${sheet ? `from ${sheet} on` : `past the first ${read}`} were not read for a focus style${sheet ? ` (that sheet ${alone ? "alone is longer than" : "would have taken the search past"} the ${chars / 1024}K characters a focus search parses)` : ""} — the project's UI checks judge ${n === 1 ? "it" : "them"} (spec_scan {designSystem: true} · ${DEV_SPEC} design-system); check the project draws one, or silence ${n === 1 ? "it" : "them"}`,
      // 1.30: no task names a file in _Implements:_ — what reads them sees no code of the feature. file: the one holding the tasks
      // (tasks.md; an xs change's change.md — review 9)
      noImplements: (file) => `no task names its files in _Implements:_ — the drift baseline, the duplicate check and dev-guardian's attribution see no code of this feature. Add _Implements: <path>_ to each task that wrote code (an edited ${file} is re-approved), or ignore this if none did.`,
      untrackedApproval: (list, slug) => `approved before change tracking — nothing about the signed-off file was recorded, so an edit can't be detected: ${list} — re-approve to start tracking it (/approve ${slug} design)`,
    },
    // right-sized rigor: feature sizes (spec_create {size}), the change kind (size xs, one change.md), the size's rules.
    sizes: {
      spikeNoSize: "A spike is timeboxed, not sized — create it without a size (its timebox bounds it).",
      changeSize: (size) => `kind "change" is size xs — for size ${size} create a feature: spec_create {kind: "feature", size: "${size}"}.`,
      changeTracks: (list) => `A change (size xs) is core-only — a track (${list}) makes it a feature of size s: spec_create {size: "s", tracks} (a short design with the tracks' sections, a task per criterion).`,
      changeNoTracks: (slug) => `'${slug}' is a change (size xs, core-only) — a track makes it a feature: create one of size s (spec_create {size: "s", tracks}) and archive this change (spec_feature {action: "archive"}).`,
      // spec_create on an EXISTING change named with tracks: nothing is added, never silently
      tracksIgnored: (list, slug) => `Tracks not added — ${list}: '${slug}' is a change (size xs, core-only); a track makes it a feature — create one of size s (spec_create {size: "s", tracks}) and archive this change (spec_feature {action: "archive"}).`,
      changeCreated: (slug) => `'${slug}' is a change (size xs): ONE file, .specs/${slug}/change.md — its summary, 1–3 EARS criteria, the approach and 1–3 tasks with _Verify:_. Fill it, then approve the plan in one call (spec_approve {name: "${slug}", through: "tasks"}); after the tasks, spec_finish and the execution sign-off.`,
      // the same note on the CLI (createFeature {cli: true}) — the CLI's own approve / finish lines
      changeCreatedCli: (slug) => `'${slug}' is a change (size xs): ONE file, .specs/${slug}/change.md — its summary, 1–3 EARS criteria, the approach and 1–3 tasks with _Verify:_. Fill it, then approve the plan in one call: ${DEV_SPEC} approve ${slug} --through tasks; after the tasks, ${DEV_SPEC} finish ${slug} and the execution sign-off.`,
      sizeKept: (kept, asked) => `This feature's size is ${kept} — kept it (asked for ${asked}): a size is chosen once, when the feature is created.`,
      noGate: (phase, slug) => `'${slug}' is a change: its only approvals are the plan (phase tasks — change.md) and the execution sign-off — there is no ${phase} phase to approve.`,
      scope: (acs, tasks, maxAcs, maxTasks, extra) => `a change is XS — 1–${maxAcs} acceptance criteria and 1–${maxTasks} tasks, core only; change.md has ${acs} criteria and ${tasks} task(s)${extra ? ` and the track(s) ${extra}` : ""} — create it as a feature of size s instead (spec_create {size: "s"}) and archive this change`,
      scopeOk: (acs, tasks) => `XS: ${acs} criteria, ${tasks} task(s)`,
      approvePlan: (slug) => `Review & approve the plan (change.md: its criteria, approach and tasks) — spec_approve {name: "${slug}", through: "tasks"} (/approve ${slug} --through tasks).`,
      // size XS / S: the whole plan filled, then ONE approval call (each gate still runs, in order)
      planFastForward: (slug, size, list) => `Size ${size}: fill the whole plan first — ${list} — then approve it in one call: spec_approve {name: "${slug}", through: "tasks"} (/approve ${slug} --through tasks; CLI: ${DEV_SPEC} approve ${slug} --through tasks). Each phase's gate still runs, in order; the first that refuses stops it and says why.`,
      // the Phase 4 tests gate (+tdd / +ai) needs work that comes AFTER the plan: the one call ends before it
      planFastForwardTests: (slug, size, list, through, what) => `Size ${size}: fill the whole plan first — ${list} — then approve it through ${through} in one call: spec_approve {name: "${slug}", through: "${through}"} (/approve ${slug} --through ${through}; CLI: ${DEV_SPEC} approve ${slug} --through ${through}). Each phase's gate still runs, in order. Then Phase 4, whose gate needs work that comes after the plan: ${({ tdd: "write the failing tests", ai: "write the eval harness and the feature's own eval sets", both: "write the failing tests and the feature's own eval sets" })[what] || "write the failing tests"} (/spec ${slug} tests), approve tests (/approve ${slug} tests), then the tasks (/approve ${slug} tasks).`,
      templateApproved: (list) => `only the template's guidance left in: ${list} — the design was approved before 1.21's stricter rule, so this warns; its next approval asks for your own text there (or one line "n/a — <why it does not apply>")`,
      sectionsPassSized: (filled, covered, optional) => `filled: ${filled}` + (covered ? ` · covered by another track's section: ${covered}` : "") + (optional ? ` · optional at this size, left out: ${optional}` : ""),
      extendedComment: (marker, names) => `Size s: the other ${marker} sections — ${names} — are optional at this size. Add one when it applies (it must be filled then), or answer it in one line: "n/a — <why it does not apply>".`,
      coveredComment: (label) => `This section also answers ${label} — both tracks are on, so one section holds it (its own ${label} section counts too).`,
      // spec_classify's size suggestion (a reason code → the sentence)
      suggest: {
        "trivial-change": "Suggested size xs — a trivial change (a typo, a copy or config tweak, a one-line fix): a change, one change.md, two approvals.",
        "small-change": "Suggested size xs — one small behaviour change (a clearer error message, a default or a limit, one empty or missing input handled): a change, one change.md with 1–3 criteria and tasks, two approvals.",
        "single-unit": "Suggested size s — one unit of work (one endpoint, screen, button, field…) with at most one track that has design sections: one story, the core-tier track sections, the plan approved in one call.",
        "several-tracks": "Suggested size l — three or more tracks with design sections: the full chain.",
        "public-api": "Suggested size l — a public API (outside consumers, a contract to keep): the full chain.",
        "cross-system": "Suggested size l — it crosses systems (+dist with another track, or several services): the full chain.",
        default: "Suggested size m — a feature with its full chain (the duplicate track sections merged).",
      },
      optionalMark: "optional at this size",
      coveredMark: "covered by another track",
      suggestTail: "Confirm it or pick another in Phase 0 — spec_create {size} (CLI: create --size xs|s|m|l); no size: the full scaffold.",
    },
    kindKept: (kept, asked) => `'${kept}' is already the kind of this feature — kept it (asked for '${asked}'). Start a new one for a different kind.`,
    langKept: (kept, asked) => `This feature is already in '${kept}' — kept it (asked for '${asked}'). One feature, one language.`,
    // spec_create on an existing folder (a re-run) says so; a new feature whose slug an archived one holds too is noted.
    createExisted: (slug) => `'${slug}' already exists — nothing was re-created (its files were kept; a re-run only adds the tracks it lacks).`,
    createSummaryKept: "The summary given was not written: the feature's files already hold one.",
    createArchivedTwin: (slug) => `An archived feature is named '${slug}' too (.specs/_archive/${slug}) — to restore it later, rename one of them first.`,
    // spec_create {kind: "bugfix"} prefill: reproduction · rootCause · condition · behaviour (the input names stay English).
    bugPrefill: {
      bugOnly: (key) => `${key} is a bugfix's input — pass kind: "bugfix" (it prefills bug.md and the regression criterion).`,
      // the CLI names its flag (--root-cause, not the MCP key rootCause) and its own way to make a bugfix
      bugOnlyCli: (flag) => `${flag} is a bugfix's input — create it as a bugfix: ${DEV_SPEC} bugfix "<name>" ${flag} "…" (or --kind bugfix); it prefills bug.md and the regression criterion.`,
      oneLine: (key, max) => `${key} must be one line of at most ${max} characters (it goes into the EARS criterion).`,
      skipped: (list) => `Not prefilled — ${list}: the file already existed or came from a project template (create-only); write those texts into it yourself.`,
    },
    err: {
      noUsableName: (name) => `Feature name '${name}' has no usable characters (a-z, 0-9) for a folder name.`,
      reserved: (slug) => `'${slug}' is a reserved name — pick another feature name.`,
      reservedWin: (slug) => `'${slug}' is a reserved name on Windows — pick another feature name.`,
      notFound: (slug, root) => `Feature '${slug}' not found under ${root}`,
      archivedHint: (slug) => `— it is archived (.specs/_archive/${slug}): restore it first (${DEV_SPEC} feature restore ${slug}).`,
      invalidJson: (rel, detail) => `${rel} is not valid JSON (${detail}) — fix it by hand; refusing to overwrite it.`,
      tasksMissing: (slug) => `tasks.md not found for '${slug}'`,
      requirementsMissing: (slug) => `requirements.md not found for '${slug}'`,
      taskNotFound: (n, file = "tasks.md") => `Task ${n} not found in ${file}`,
      // a tasks.md whose bytes are not UTF-8 / UTF-16 text (Windows' ANSI code page) is never rewritten
      tasksNotText: (file = "tasks.md") => `${file} is not saved as UTF-8 (its accented letters are in another encoding — Windows' ANSI code page, what Windows PowerShell 5.1's Set-Content / Add-Content write): nothing was changed, so those letters stay intact. Save ${file} as UTF-8 (VS Code: "Reopen with Encoding" → Windows 1252, then "Save with Encoding" → UTF-8) and retry.`,
      featureBusy: (slug, rel) => `Another dev-spec process is updating '${slug}' right now (${rel || `.specs/${slug}/.lock`}) — nothing was changed; retry in a moment. If no other editor or dev-spec command is running, delete that file.`,
      roadmapBusy: "Another dev-spec process is updating .specs/roadmap.json right now (.specs/.roadmap.lock) — nothing was changed; retry in a moment. If no other editor or dev-spec command is running, delete that file.",
      folderInUse: (rel) => `The folder ${rel} is in use by another program (an editor, a file indexer or antivirus, a terminal opened inside it) — nothing was moved or deleted; close it and try again.`,
      lockStuck: (rel) => `A stale dev-spec lock (${rel}) could not be removed — the file (or a folder of that name) is held open by another program, read-only, or not a file. Nothing was changed. Delete ${rel} by hand (check its permissions), then retry.`,
      noText: "No text provided.",
      unknownPhase: (phase, known) => `Unknown phase '${phase}'. Known: ${known}`,
      alreadyArchived: (slug) => `'${slug}' is already archived (.specs/_archive/${slug}) — rename this feature first (${DEV_SPEC} feature rename ${slug} "<new name>"), then archive it.`,
      renameNeedsName: "rename needs a new name.",
      sameSlug: "New name is the same slug.",
      alreadyExists: (slug) => `'${slug}' already exists.`,
      renameArchived: (slug) => `'${slug}' is the name of an archived feature (.specs/_archive/${slug}) — pick another name (with one name, neither of them could be archived or restored).`,
      slugTaken: (slug, held, name) => `'${name}' reaches the folder .specs/${slug}/, which holds another feature ('${held}') — a folder name keeps the first 64 characters of the name. Nothing was changed: pass a shorter name that differs within them (to work on '${held}', name it '${slug}').`,
      badTrack: "track must be one of: tdd | saas | ai | sec | privacy | dist | api | ui | obs | data | port",
      cycle: (chain) => `Circular dependency: ${chain}`,
      nameRequired: "name required",
      noSpecs: (root) => `No .specs/ at ${root}`,
      notGenerated: (file) => `${file} exists and was not generated by dev-spec — left untouched.`,
      specsLinked: (rel) => `Refused to write into ${rel}: that folder is a link (a symbolic link, a junction) or resolves outside .specs/ — replace it with a plain folder, then retry. Nothing was written.`,
      // the write gate (engine/files.js specsWriteGate): a FILE that is a link, a path of the wrong kind
      specsLinkedFile: (rel) => `Refused to write ${rel}: that file is a link (a symbolic link) or resolves outside .specs/ — replace it with a plain file, then retry. It was not written.`,
      // the read gate (1.41.1, engine/files.js specsReadGate): a feature folder that is a link — read as absent, never read through
      featureLinked: (rel) => `${rel} is a link (a symbolic link, a junction) or resolves outside .specs/ — dev-spec never reads or writes a feature through a link: replace it with a plain folder.`,
      specsNotFolder: (rel) => `${rel} is a file where dev-spec needs a folder — rename or move it, then retry. Nothing was written there.`,
      specsNotFile: (rel) => `${rel} is a folder where dev-spec writes a file — rename or move it, then retry. It was not written.`,
      roadmapNotWritten: (file, broken) => `${broken} ${file} was not regenerated — rendered from what roadmap.json still gives, it would lose the dependencies, backlog and milestones it can't read. Fix .specs/roadmap.json, then run ${DEV_SPEC} roadmap --write again.`,
      roadmapViewPartial: (broken) => `${broken} This view leaves out what it can't read (the dependencies, backlog and milestones) until it is fixed.`,
      unknownSteering: (file, known) => `Unknown steering file '${file}'. Known: ${known}`,
    },
    ears: {
      needsClar: "Unresolved [NEEDS CLARIFICATION] marker — resolve before design.",
      noModal: "Criterion has no modal verb (SHALL / DEVE / DEBE) — not a valid EARS statement.",
      noId: "Criterion has no stable ID (e.g., US-1.AC-1).",
      bareAcId: (id) => `'${id}' is not a stable ID trace_check reads — write US-<story>.AC-<n> (e.g., US-1.${id}).`,
      subAcId: (id) => `'${id}' is a sub-criterion ID, not one trace_check reads — give each criterion its own US-<story>.AC-<n> (one level: US-1.AC-1, US-1.AC-2 …).`,
      paddedAcId: (id, canon) => `'${id}' is zero-padded — trace_check, tasks.md and the test plan compare AC IDs as written: write ${canon} (here and wherever it is cited).`,
      vague: (term) => `Vague term '${term}' — replace with a concrete, testable value.`,
      noKeyword: "No EARS keyword (WHEN/WHILE/IF/WHERE · QUANDO/ENQUANTO/SE/ONDE · CUANDO/MIENTRAS/SI/DONDE). OK for ubiquitous requirements; confirm intentional.",
    },
    classify: {
      conf: { high: "high", medium: "medium", none: "none" },
      core: "core: always on (every Spec-mode feature).",
      on: (t, conf, list, neg) => `+${t}: ON${conf ? ` [${conf} confidence]` : ""} — matched signals: ${list}.${neg ? ` (${neg} appeared negated.)` : ""}`,
      off: (t, neg) => `+${t}: off — ${neg ? `${neg} appeared negated.` : "no signals matched."}`,
      offWeak: (t, list, neg) => `+${t}: off — weak signal only (${list}), not enough on its own.${neg ? ` (${neg} appeared negated.)` : ""}`,
      substantial: "No track signals matched but the description is substantial — consider whether +tdd applies (correctness/edge cases).",
      weakOnly: (list) => `On from weak signals only — double-check: ${list}.`,
      possible: (t, sig) => `Possible +${t} — weak signal '${sig}' (needs corroboration; not auto-enabled).`,
      // what an anchor names, per track — +dist's wording unchanged
      genericOnly: (t, list) => `Possible +${t} — only app-level words (${list}): none names ${({ api: "an API contract (a public API, OpenAPI / GraphQL / gRPC, a breaking change…)",
        ui: "a UI concern of its own (a design system, accessibility, a UI component, an empty or loading state…)", obs: "an operability concern (an SLO, alerting, on-call, a runbook, a rollout…)",
        data: "a data pipeline concern (a warehouse, an ETL / ELT job, data-quality checks, a backfill, lineage…)" })[t] ||
        "a second system (a broker, another service, a webhook…)"}; not auto-enabled.`,
      keptOff: (t, kw) => `+${t} kept off — '${kw}' appeared negated.`,
      onAlthough: (t, quoted, list) => `+${t} is ON although ${quoted} appeared negated — enabled by: ${list}. Confirm this is intentional.`,
      // the project's signal overrides (.specs/classifier.json) and classify --explain
      overridesApplied: (list) => `This project's signal overrides changed the reading (.specs/classifier.json): ${list.map((o) => `'${o.word}' for +${o.track} → ${({ off: "no signal", weak: "a weak signal", strong: "a strong signal" })[o.effect]}`).join(", ")} — ${DEV_SPEC} signals list shows them all.`,
      overridesInvalid: (code, n) => `.specs/classifier.json ${code === "invalid-entries" ? `holds ${n} invalid entr${n === 1 ? "y" : "ies"} (ignored)` : `is ignored (${({ "invalid-json": "not valid JSON", "invalid-shape": "no \"signals\" list", "too-big": "too big", "not-a-file": "not a regular file", unreadable: "unreadable" })[code] || code})`} — ${DEV_SPEC} signals list says what to fix.`,
      explainHead: "Matched keywords (track · keyword · table tier → final tier):",
      explainNone: "No keyword matched.",
      explainMatch: (m) => `  +${m.track} '${m.keyword}'${m.text.toLowerCase() !== m.keyword.toLowerCase() ? ` ("${m.text}")` : ""} · ${m.base || "—"} → ${({ shadowed: "shadowed (inside a longer strong phrase)", none: "no signal (a cue)", unbacked: "context, not backed by another signal" })[m.tier] || m.tier}${m.cue ? " (a cue)" : ""}${m.override ? " (a project override)" : ""}${m.negated ? ` · negated (${({ before: "a negator before it", after: "a phrase after it", list: "a negated list" })[m.negation] || m.negation})` : ""}`,
      explainOverridesHead: (n, min) => `Project signal overrides (.specs/classifier.json — ${n}; a learned one applies after ${min} consistent corrections):`,
      explainOverride: (o, min) => `  +${o.track} '${o.word}' → ${o.effect} · ${o.origin === "set" ? "set by hand" : `learned, ${o.count} correction(s)`}${o.active ? "" : ` · pending (${o.count} of ${min})`}${o.applied ? " · applied here" : ""}`,
      explainNoOverrides: "Project signal overrides: none (.specs/classifier.json).",
    },
    // spec_tracks {action: "signals"} / dev-spec signals, and what spec_create learns from a Phase 0 correction
    signals: {
      learnedPending: (t, w, e, n, min) => `Phase 0 correction recorded: '${w}' ${e === "off" ? `suggested +${t} and you left it off` : `was only a hint for +${t} and you added it`} (${n} of ${min} — after ${min} consistent corrections it ${e === "off" ? `no longer suggests +${t}` : `becomes ${({ weak: "a weak", strong: "a strong" })[e]} +${t} signal`} in this project; ${DEV_SPEC} signals list).`,
      learnedActive: (t, w, e, n) => `Learned from ${n} consistent Phase 0 corrections: '${w}' ${e === "off" ? `no longer suggests +${t}` : `is ${({ weak: "a weak", strong: "a strong" })[e]} +${t} signal`} in this project (.specs/classifier.json — undo: ${DEV_SPEC} signals forget ${t} "${w}").`,
      learnedDropped: (t, w, e) => `This Phase 0 choice contradicts the override '${w}' → ${e} for +${t}: dropped (.specs/classifier.json).`,
      learnFailed: (code) => `The Phase 0 correction was not recorded — ${code === "busy" ? ".specs/ is busy (another process holds its lock)" : `.specs/classifier.json can't be rewritten (${code}); ${DEV_SPEC} signals list says what to fix`}.`,
      capped: (max) => `.specs/classifier.json is full (${max} overrides, all of them applying) — forget one (${DEV_SPEC} signals forget <track> <word>) to record more.`,
      badOp: (op) => `Unknown signals operation '${op}' — one of: list, set, forget.`,
      needTrackWord: (op) => `signals ${op} needs a track and a word — ${DEV_SPEC} signals ${op} <track> <word>${op === "set" ? " off|weak|strong" : ""} (spec_tracks {action: "signals", op: "${op}", track, word${op === "set" ? ", effect" : ""}}).`,
      coreTrack: "core is always on — it has no signals to override.",
      badTrack: (t, list) => `No track '${t}' in this project — one of: ${list}.`,
      badWord: (w) => `'${w}' is not a signal word — letters and digits, with spaces, hyphens, apostrophes or dots inside, 2–60 characters (a literal word, never a pattern).`,
      badEffect: (e) => `Unknown effect '${e}' — one of: off (no signal), weak (an anchor: needs a second signal), strong (turns the track on alone).`,
      notFound: (t, w) => `No override '${w}' for +${t} in .specs/classifier.json — ${DEV_SPEC} signals list shows them.`,
      setDone: (t, w, e, prev) => `Set: '${w}' → ${e} for +${t} (${({ off: "no signal", weak: "a weak signal", strong: "a strong signal" })[e]}; applies from now on in this project)${prev ? ` — it was ${prev}` : ""}.`,
      forgotten: (t, w, e) => `Forgotten: '${w}' → ${e} for +${t} — the built-in signals apply again.`,
      listHead: (rel, n, active, min) => `${rel} — ${n} signal override(s), ${active} applying (a learned one applies after ${min} consistent Phase 0 corrections):`,
      listNone: (rel) => `No signal override (${rel}) — spec_create learns them from Phase 0 corrections; ${DEV_SPEC} signals set <track> <word> off|weak|strong sets one.`,
      listItem: (o, min) => `  +${o.track} '${o.word}' → ${o.effect} · ${o.origin === "set" ? "set by hand" : `learned, ${o.count} correction(s)`} · ${o.active ? "applies" : `pending (${o.count} of ${min})`}${o.unknownTrack ? " · no such track in this project now (unused)" : ""}${o.lastAt ? ` · ${o.lastAt.slice(0, 10)}` : ""}`,
      fileWarning: (rel, code, n) => `${rel} ${code === "invalid-entries" ? `holds ${n} invalid entr${n === 1 ? "y" : "ies"} — they are ignored, and the file is never rewritten until you fix or remove them by hand` : `is ignored and never rewritten — ${({ "invalid-json": "it is not valid JSON", "invalid-shape": "it holds no \"signals\" list", "too-big": "it is too big (64 KB at most)", "not-a-file": "it is not a regular file", unreadable: "it can't be read" })[code] || code}; fix it by hand or delete it`}.`,
      problem: (i, code) => `  entry ${i + 1}: ${({ "invalid-entry": "invalid (track, word, effect off|weak|strong, count ≥ 1, origin learned|set)", duplicate: "a duplicate of an earlier entry", "too-many": "beyond the 200-override bound" })[code] || code}`,
    },
    // (template = only the scaffold's guidance left · na-short = an n/a without a reason of ≥ 4 words)
    sectionStatus: { missing: "missing", unfilled: "unfilled", template: "only the template's guidance", "na-short": "n/a without a reason (4+ words)" },
    sectionNames: {},
    precommit: {
      header: "dev-spec-driven pre-commit:",
      earsErrors: (f, n) => `✗ ${f}: ${n} EARS error(s)`,
      earsClean: (f, n) => `✓ ${f}: EARS clean (${n} criteria)`,
      earsWarnings: (f, n, w, p) => `⚠ ${f}: no EARS errors (${n} criteria), but ${[w ? `${w} warning(s)` : null, p ? `${p} template placeholder(s) left` : null].filter(Boolean).join(" and ")} — not blocking`,
      phantom: (f, n, list) => `✗ ${f}: ${n} phantom AC/test reference(s) — likely typos: ${list}`,
      uncovered: (f, n, list) => `⚠ ${f}: ${n} AC(s) not covered by a task (warning): ${list}`,
      unidentified: (f, n, list) => `⚠ ${f}: ${n} criteria with no US-<story>.AC-<n> ID — traceability counts none of them (warning): ${list}`,
      traceClean: (f, n) => `✓ ${f}: traceability clean (${n} ACs)`,
      blocked: (n) => `\nCommit blocked: ${n} blocking issue(s) in staged spec files. Fix or 'git commit --no-verify' to bypass.`,
    },
    doctor: {
      steeringMissing: (list) => `missing: ${list}`,
      steeringOk: "core steering present (incl. constitution)",
      // 1.46 the guards' floor (S2 / S3 / S5): rows "approvalGuard deny (roadmap.json: off)", cmds the runnable init lines
      guardFloor: (rows, cmds) => `This repository's record (.git/.specs/roadmap.json) keeps the strictest guard setting seen, so a restored or edited .specs/roadmap.json can't lower it: ${rows}. To lower one here, run it yourself: ${cmds}`,
      guardFloorRow: (setting, held, tracked) => `${setting} ${held} (roadmap.json: ${tracked})`,
      guardRecordBroken: (cmd) => `This repository's guard record (.git/.specs/roadmap.json) can't be read — the approval guard reads it as ask at least. Rewrite it by setting the level yourself: ${cmd}`,
      revokedRestored: (phase, at, revokedAt) => `${phase}: .state.json holds an approval of ${at}, older than its revocation of ${revokedAt} this repository recorded — read as revoked (an older .state.json restored?). Approve it again if it still holds.`,
      // 1.41.1 the read gate: the links below .specs/ the reads treat as absent (named — never what they point at)
      specsLinks: (list, more) => `links below .specs/ dev-spec never reads or writes through — they read as absent: ${list}${more ? ` and ${more} more` : ""}. Replace each with a plain folder or file (copy its content in).`,
      requirementsMissing: "requirements.md missing",
      clarificationsOpen: (n) => `${n} unresolved [NEEDS CLARIFICATION] — resolve before design`,
      clarificationsOpenPlan: (n) => `${n} unresolved [NEEDS CLARIFICATION] in change.md — resolve before approving the plan`, // a change
      clarificationsOpenBug: (n) => `${n} unresolved [NEEDS CLARIFICATION] in bug.md — resolve them before approving its Reproduction / Root Cause`, // a bugfix
      clarificationsOpenDesign: (n) => `${n} unresolved [NEEDS CLARIFICATION] in design.md — resolve them before approving the design`, // the design gate counts them
      clarificationsNone: "none open",
      scPresent: "present",
      scMissing: "no measurable SC-### success criteria",
      prioritiesOk: "user stories prioritized",
      prioritiesMissing: "no P1 (MVP) priority on a user story",
      acDup: (list) => `duplicate AC IDs: ${list}`,
      acUnique: "AC IDs unique",
      earsDetail: (n, e, w) => `criteria=${n}, errors=${e}, warnings=${w}`,
      earsNoCriteria: (ids, file = "requirements.md") => `${file} cites AC IDs (${ids}) that no criterion EARS checked carries — write each AC as a list item, heading or line that starts with its ID ('- US-1.AC-1 — WHEN …', '- [US-1.AC-1] …'), or as a table row under an Acceptance Criteria heading`,
      earsNoAcIds: (list, file = "requirements.md") => `${file} has criteria (${list}) with no AC ID trace_check reads — number each one US-<story>.AC-<n> (US-1.AC-1, US-1.AC-2 …); a bare AC-1 is not one`,
      designMissing: "design.md missing",
      mermaidOk: "has a diagram",
      mermaidMissing: "no mermaid diagram found",
      mermaidTemplate: "the mermaid diagram is still the template's (Component → Database) — draw this feature's architecture",
      constitutionOk: "present — verify each principle is checked",
      constitutionMissing: "no Constitution Check section in design",
      saasAllFilled: "all 5 filled",
      aiAllFilled: "all 10 filled",
      gatesPending: (list) => `awaiting human approval: ${list} — run /approve before advancing`,
      gatesOk: "all present phases approved",
      unverified: (list) => `ticked without verification evidence: ${list}`,
      verifiedOk: "every ticked task with a _Verify:_ command has evidence",
      rootCauseMissing: "bug.md → Root Cause not filled — no fix before the cause is known",
      rootCauseOk: "root cause documented",
      reproMissing: "bug.md → Reproduction not filled",
      reproOk: "reproduction documented",
    },
    next: {
      fixChecks: (ids, slug) => `Fix blocking checks (${ids}) — run /spec-doctor ${slug} for details.`,
      reReview: (files) => `Re-review: ${files} changed after the last approval — re-approve the affected phase.`,
      // an approved artifact that was deleted — nothing to re-approve until it is back
      approvedMissing: (files, slug, phase) => `${files} was approved but no longer exists — restore it (it was deleted after its approval) or, if it is gone for good, withdraw that approval: /approve ${slug} ${phase} --revoke.`,
      // .state.json doesn't parse / has the wrong shape (error: readState's localized message) — the one step
      stateInvalid: (error, slug) => `${error} Until it is repaired nothing can be approved, ticked or finished, and the approvals, ticks and evidence it holds can't be read — fix it by hand or restore it from git (conflict markers from a merge? resolve them; ${DEV_SPEC} merge-state --install merges it by meaning from then on), then /spec-doctor ${slug}.`,
      // roadmap.json doesn't parse / has the wrong shape (error: roadmapError's localized message) — the one step
      roadmapInvalid: (error, slug) => `${error} Until it is repaired nothing can be approved, revoked or finished — the approval roles and project checks it holds can't be read. Fix it by hand or restore it from git (conflict markers from a merge? resolve them; ${DEV_SPEC} merge-state --install merges it by meaning from then on), then /spec-doctor ${slug}.`,
      approveRequirements: (slug) => `Review & approve requirements — /approve ${slug} requirements.`,
      approveDesign: (slug) => `Review & approve design — /approve ${slug} design.`,
      approveTasks: (slug) => `Review & approve the task breakdown — /approve ${slug} tasks.`,
      approveTestPlan: (slug) => `Review & approve the test plan — /approve ${slug} test-plan.`,
      approveEvalPlan: (slug) => `Review & approve the eval plan — /approve ${slug} eval-plan.`,
      approveBugDesign: (slug) => `Review & approve bug.md (Reproduction + Root Cause — a bugfix's design) — /approve ${slug} design.`,
      // Phase 4 on a feature whose implementation already started (tasks ticked — e.g. a 1.12 feature, which had no tests gate):
      // writing failing tests first is no longer possible — the gate is a sign-off for the tests that exist.
      signOffTests: (slug, what) => `Phase 4 sign-off: the implementation has already started, so the tests are no longer written first — ${({ tdd: "check that every planned test exists with its T-ID in the test's name (test(\"T-01 …\")) so tests-in-code finds it", ai: `check that the eval set is the feature's own and record the baseline (/eval ${slug} baseline)`, both: `check that every planned test exists with its T-ID in the test's name (test("T-01 …")) and that the eval set is the feature's own, and record the baseline (/eval ${slug} baseline)` })[what]}. Then approve — /approve ${slug} tests.`,
      approveTests: (slug, what) => `Phase 4, the hard gate: ${({ tdd: "write every planned test and confirm each fails for the right reason", ai: "write the deterministic tests and the eval harness, and record the baseline", both: "write every planned test (each failing for the right reason) and the eval harness, and record the baseline" })[what]} — /spec ${slug} tests; no implementation code until then. Then approve — /approve ${slug} tests.`,
      implement: (n, text, slug) => `Implement task #${n}: ${text} — /executeTask ${slug}.`,
      allDone: (slug) => `All tasks done — close the feature with /spec-finish ${slug} (spec_finish): readiness report + merge summary. Optional, before it: /spec-review ${slug} simplify — a behaviour-preserving cleanup of the feature's own code, proven by its tests.`,
      // 1.36 the review panel (meta.reviewModels), put BEFORE the finish step's text: the branch review on every model comes first
      reviewBranch: (slug, list) => `Review panel (meta.reviewModels: ${list}): first the branch review on every model — /spec-review ${slug} branch, one fresh reviewer per model (in subagent execution: the final review) — unless the ledger already has its "Final review: ×N" line since the last task (a task done inline writes no ledger line — if you did one after the review, run it again); then the optional simplify pass, the project checks and /spec-finish ${slug}.`,
      breakIntoTasks: (slug) => `Break the design into tasks — /spec ${slug} tasks.`,
      drifted: (slug, day, n, total, files) => `'${slug}' was finished on ${day}, but ${n} of ${total} implementing file(s) changed since: ${files} (${DEV_SPEC} drift ${slug}). The baseline only says that they changed — /spec-review ${slug} converge reads the code AC by AC, from those files. Then decide: the spec is now wrong → /spec-change ${slug} impact (or a new feature with _Supersedes:_); the code is wrong → fix it (/spec-bugfix); harmless → re-run /spec-finish ${slug} for a fresh baseline.`,
      // signOff: null (signed off — nothing left), {} (no execution approval yet) or {at, why} (an execution approval exists
      // but predates a later change: re-confirm it — never "sign it off" as if there were none).
      // signOff.role (meta.approvalRoles.execution): the role to sign as; signOff.missing / signed: the roles still missing / signed.
      finished: (slug, day, total, signOff) => `'${slug}' is finished (${day}) — its ${total} implementing file(s) are unchanged since.` +
        (!signOff ? ` Nothing left to do here — /spec-report drift ${slug} checks it after later changes.`
          : signOff.why ? ` Its execution sign-off (${signOff.at}) predates ${signOff.why} — re-confirm it: /approve ${slug} execution${signOff.role ? " --role " + signOff.role : ""}.`
            : ` Sign it off${signOff.missing ? ` — ${signOff.missing}${signOff.signed ? ` (signed: ${signOff.signed})` : ""}` : ""}: /approve ${slug} execution${signOff.role ? " --role " + signOff.role : ""}.`),
      // All tasks verified and finished, but a project check (meta.checks) has no passing run since the last task activity.
      verifySuite: (slug, list) => `'${slug}' is finished, but its project checks have no passing run since the last task activity: ${list} — the stop gate sends a "done" back until they pass, and /spec-finish refuses too, unless the user's forced execution approval already waives the failed run (spec_finish lists it under \`waived\`; running it again asks the user again). Otherwise run them and record the runs: ${DEV_SPEC} finish ${slug} --run (or spec_finish {evidence: [{name, command, exitCode}]}).`,
      // The unverified task's number is shared with another task: no run can be recorded for the second one — renumber.
      verifyDuplicate: (slug, list, n) => `All tasks are ticked, but not all are verified: ${list} — two tasks are numbered ${n}, so a run recorded for #${n} only ever reaches the first one (${DEV_SPEC} done ${slug} ${n} answers for it). Renumber the tasks in .specs/${slug}/tasks.md so each number is unique (a plan change: /spec ${slug} tasks; doctor: duplicate-tasks), re-approve the tasks phase (/approve ${slug} tasks), then record each renumbered task's run.`,
      signOffWhy: { approvals: (list) => `the approval of ${list}`, changeRequests: (list) => `change request ${list}`, join: " and " },
      refinish: (slug, day, why) => `'${slug}' was finished on ${day}, but it changed since (${why}) and all its tasks are done — finish it again: /spec-finish ${slug} (spec_finish {write: true}) refreshes the readiness report, the merge summary and the drift baseline; then sign it off again: /approve ${slug} execution.`,
      driftedStale: (why) => `It also changed since that finish (${why}): whichever you decide, finish it again afterwards — /spec-finish (spec_finish {write: true}) records the new baseline.`,
      verify: (slug, list, n, runnable) => `All tasks are ticked, but not all are verified: ${list} — /spec-finish and the execution sign-off refuse until each has a passing run. ` +
        (runnable ? `Re-run task ${n}'s _Verify:_ command and record the result: ${DEV_SPEC} done ${slug} ${n} --run` : `Task ${n}'s _Verify:_ names no command to run: write its command first (a plan change: /spec ${slug} tasks), or record the run you made, with its own exit code — spec_complete_task {name: "${slug}", number: ${n}, evidence: {command, exitCode}} (${recordRunLine(slug, n)})`) +
        "; a failing run means the code needs fixing first.",
    },
    clarify: {
      resolveMarker: (mk) => "Resolve [NEEDS CLARIFICATION]: " + (mk || "(unspecified)"),
      addSuccessCriteria: "Add a Success Criteria section with measurable, technology-agnostic outcomes (SC-001 …).",
      idSuccessCriteria: "Give each success criterion a stable ID (SC-001 …) and a measurable target.",
      prioritize: "Prioritize the user stories (P1 = the MVP slice that delivers value alone; P2/P3 incremental).",
      independentTest: "State how each user story can be tested independently (so it's shippable on its own).",
      quantifyVague: (line, text) => `Quantify the vague term on line ${line}: ${text}`,
      edgeCases: "List the edge cases and error-handling behavior (each as an IF…THEN AC).",
      outOfScope: "State explicitly what is OUT of scope.",
      nfr: "Specify non-functional requirements (performance / security / accessibility) with measurable targets.",
      unwanted: "Add unwanted-behavior criteria (IF…THEN / SE…ENTÃO / SI…ENTONCES) for failure paths.",
      tenant: "Specify tenant isolation: tenant A must never read/write tenant B's data (write it as an AC).",
      rateLimit: "Specify rate limits (per-user / per-tenant / global).",
      aiQuality: "Specify output-quality target and refusal behavior for the AI path.",
      aiCost: "Specify a cost ceiling per request ($/tokens).",
      // a change (one change.md) is asked only what its doctor checks
      changeSummary: "Write the change's Summary in change.md: what changes and why, in one line.",
      changeCriteria: "Write 1–3 EARS acceptance criteria in change.md (1. **US-1.AC-1** — WHEN … THE SYSTEM SHALL …).",
      changeApproach: "Write the Approach in change.md: what the change touches, and why that is all of it.",
      changeScope: (detail) => `Keep it a change, or make it a feature: ${detail}.`,
    },
    hook: {
      earsClean: (n) => `EARS check: ${n} criteria, all clean ✓`,
      earsIssues: (errs, warns, top, hasErr, file = "requirements.md") =>
        `EARS check on ${file} — ${errs} error(s), ${warns} warning(s):\n${top}` +
        (hasErr ? (file === "change.md" ? "\nFix the errors before approving the plan." : "\nFix the errors before advancing to design.") : ""),
      traceOk: (n) => `Traceability: all ${n} ACs covered by tasks ✓`,
      traceGaps: (feature, parts) => `Traceability gaps in ${feature}:\n  - ${parts}`,
      roadmapUpdated: (pct, complete, total) => `Roadmap updated → ${pct}% (${complete}/${total} features).`,
      sessionHeader: "dev-spec-driven — features in .specs/:",
      sessionLine: (name, tracks, phase, done, total) => `  • ${name} [${tracks}] — ${phase} (${done}/${total} tasks)`,
      sessionMore: (n) => `  … +${n} more feature(s) — /spec-status (or ${DEV_SPEC} list) lists them all`,
    },

    // Evidence gate (spec_complete_task / doctor / spec_finish). Reason codes stay English-stable.
    evidenceGate: {
      noContent: "Evidence needs a command (with its exit code) or a summary — an exit code alone proves nothing.",
      manualOnRunnable: (n, slug) => `Task ${n}: a note was recorded, but its _Verify:_ command was not run — it stays unverified until a passing run is recorded: ${DEV_SPEC} done ${slug} ${n} --run`,
      // A red-phase task (it writes a test that must FAIL) carrying a must-pass _Verify:_ can never be verified.
      redPhaseTestWord: "the test",
      redPhaseVerify: (n, slug, test) => `Task ${n} writes a test that must FAIL (the red phase), so a _Verify:_ that must pass can never pass on it. Mark task ${n} with _Expect: fail_ — a run that FAILS is then its proof (${test} fails before the fix) and a passing run is refused: ${DEV_SPEC} done ${slug} ${n} --run. Or move the command to the task that makes it green (the fix — its _Verify:_ then proves the fix).`,
      failedRun: (n, code, slug, runnable) => `Task ${n}: its latest recorded run failed (exit ${code}) — a note doesn't change that; it stays unverified until a passing run ` +
        (runnable ? `of its _Verify:_ command is recorded: ${DEV_SPEC} done ${slug} ${n} --run` : "(a command with exit code 0) is recorded."),
      duplicateNumber: (n) => `Task ${n}: another task also uses number ${n} and the recorded evidence is that task's — this one stays unverified; renumber the tasks, then record its own evidence.`,
      staleEvidence: (n, slug, runnable) => `Task ${n}: the recorded evidence is for another task or an earlier _Verify:_ command — it stays unverified until its own ` +
        (runnable ? `run is recorded: ${DEV_SPEC} done ${slug} ${n} --run` : "evidence is recorded."),
      reason: { "no-evidence": "no evidence", "failed-run": "latest run failed", "manual-note-on-runnable-verify": "note only, _Verify:_ command not run", "duplicate-number": "number shared with another task",
        "stale-evidence": "evidence is for another task or _Verify:_ command",
        "unexpected-pass": "run passed, but _Expect: fail_ needs a red run",
        unobserved: "run not observed by the harness", // 1.14 F1 (meta.evidence: observed)
        "command-mismatch": "the run recorded is not its _Verify:_ command" }, // 1.22 review
      // the run recorded for a task is not a run of its _Verify:_ command(s): it ticks, but proves nothing.
      // several _Verify:_ commands → every one of them, in one run; a prefix the _Verify:_ holds is never dropped; an
      // _Expect: fail_ task: the red run BEFORE the fix lands (a red run of another command never counts — with the fix in,
      // it is set aside for the red run)
      commandMismatch: (n, slug, ran, verify, red) => `Task ${n}: the run recorded (\`${ran}\`) is not a run of its _Verify:_ command (${verify}) — it is ticked, but stays unverified until a ${red ? "FAILING " : ""}run of that command is recorded (the command as written — with several _Verify:_ commands, every one of them in ONE run joined with \` && \`; a \`cd <project root> &&\`, \`set -o pipefail;\` or VAR=value of your own in front is fine (a cd anywhere else is another run), but never drop one the _Verify:_ holds)` +
        (red ? ` — record it BEFORE the fix lands, while the test still fails: ${DEV_SPEC} done ${slug} ${n} --run (a red run of another command never counts; with the fix already in, set it aside — git stash push -- <the fix's files>, not a bare git stash: it would take tasks.md and .state.json too — for that run, then restore it).` : `: ${DEV_SPEC} done ${slug} ${n} --run`),
      duplicateTasks: (list) => `task numbers used more than once: ${list} — complete/brief take an active task's copy (its first open one, else its first), a turned-off track's only when no active task carries the number; renumber them`,
      // doctor evidence-moved: a run recorded under a number whose task was renumbered
      evidenceMoved: (list, slug) => `runs recorded under a task number belong to a task that now has another number (renumbered): ${list} — evidence is kept by number, so neither task reads that run any more; record the moved task's own run: ${DEV_SPEC} done ${slug} <n> --run`,
    },
    // harness-observed evidence (hooks/observe-hook.js; roadmap.json meta.evidence "reported" | "observed").
    observed: {
      on: "Evidence mode OBSERVED — a task whose _Verify:_ holds a command is verified only by a passing run the harness saw (in Claude Code the plugin's observe hook logs every Bash run of a _Verify:_ or project-check command) or that dev-spec done --run / finish --run made itself; a project check's run likewise (roadmap.json meta.evidence). An MCP-only client has no such hook: record its runs with " + DEV_SPEC + " done <feature> <n> --run. With the PowerShell tool alone (Windows without Git Bash) a run is logged only when Claude Code reports its exit code — record the others with --run too.",
      // observed evidence is only as strong as the approval guard
      unguarded: "Observed evidence is only as strong as the approval guard, and it is off (meta.approvalGuard): an agent appending one line to an .execution/observed.jsonl forges an observed run. Turn it on — " + DEV_SPEC + " init --approval-guard ask (or deny) — so writing that log is asked or refused.",
      off: "Evidence mode REPORTED — the runs an agent reports verify as given (roadmap.json meta.evidence); each record still says whether the harness observed it.",
      badValue: (v) => `--evidence takes reported or observed (got '${v}').`,
      badInput: (v) => `evidence must be "reported" or "observed" (got '${v}').`,
      unobservedRedNote: (n, slug) => `Task ${n} is marked _Expect: fail_: its proof is the RED run, and the harness never saw it — this project verifies only observed runs (roadmap.json meta.evidence: observed). Re-make the red run where it is observed: set the fix aside (git stash), run the _Verify:_ command with the Bash tool in Claude Code or with ${DEV_SPEC} done ${slug} ${n} --run (it must fail), then restore the fix and record its passing run.`,
      unobservedNote: (n, slug) => `Task ${n}: the run was recorded, but the harness never saw it — this project verifies a _Verify:_ command only by an observed run (roadmap.json meta.evidence: observed). Run the command with the Bash tool in Claude Code and record it again, or let the CLI run it: ${DEV_SPEC} done ${slug} ${n} --run`,
      neverObserved: "No run was ever observed in this project: only Claude Code with the dev-spec-driven plugin records them (hooks/observe-hook.js) — an MCP-only client has no hook, so record the runs with " + DEV_SPEC + " done <feature> <n> --run (or switch back: " + DEV_SPEC + " init --evidence reported).",
      naHint: "This project verifies only runs the harness saw (roadmap.json meta.evidence: observed): run the command with the Bash tool in Claude Code, or through the CLI (--run).",
    },
    // CLI `done` human output.
    taskDone: {
      done: (n, verified, done, total) => `Task ${n} done${verified ? " (verified)" : ""}. ${done}/${total}`,
      already: (n, verified, done, total) => `Task ${n} was already done${verified ? " (verified)" : ""}. ${done}/${total}`,
      next: (n, text) => `  next → #${n} ${text}`,
      allDone: "  — all done ✓",
      noRunnable: (n) => `task ${n} has no runnable _Verify: <command>_ marker`,
      shellHint: "Hint: the default Windows shell (cmd.exe) could not execute this command line as written. If the _Verify:_ command is written for a POSIX shell, retry with --shell bash (or set DEV_SPEC_SHELL=bash).",
      posixOnWindows: (cmd, kinds) => `the _Verify:_ command \`${cmd}\` uses POSIX shell syntax (${kinds.map((k) => ({ "single-quotes": "single quotes '…'", variable: "$VARIABLES" })[k] || k).join(", ")}) that cmd.exe — the default shell of --run on Windows — reads differently, often without failing: it has no single quotes and never expands $VAR, so a broken check could be recorded as a passing run. Nothing was run; the task stays open. Re-run with --shell bash (Git Bash; or set DEV_SPEC_SHELL=bash), with --shell pwsh for a PowerShell command (or hand PowerShell the script in double quotes: pwsh -NoProfile -Command "…") — or --shell cmd to run it under cmd.exe anyway.`,
      pwshInPosix: (cmd, kinds, shell) => `the _Verify:_ command \`${cmd}\` hands PowerShell a script holding ${kinds.map((k) => ({ variable: "$VARIABLES", backtick: "backticks" })[k] || k).join(" and ")} outside single quotes, but a POSIX shell (${shell}) runs the line and expands them first — \`exit $LASTEXITCODE\` becomes a bare \`exit\` (exit 0), so a failing check could be recorded as passing. Nothing was run; the task stays open. For a POSIX shell put the script in single quotes (pwsh -NoProfile -Command '…; exit $LASTEXITCODE'), or run it with --shell pwsh (or DEV_SPEC_SHELL=pwsh) and write the bare PowerShell (_Verify: Invoke-Pester -Path tests -CI_).`,
    },

    tracks: {
      unknown: (items, valid) => `Unknown track${items.length > 1 ? "s" : ""}: ${items.map((u) => `'${u.token}'` + (u.suggestion ? ` (did you mean '${u.suggestion}'?)` : "")).join(", ")}. Valid tracks: ${valid}.`,
      cannotRemoveCore: "'core' is always on — it can't be removed.",
      bugfixNeedsTdd: "A bugfix is always test-first — +tdd can't be removed from it.",
      // +port (1.36) on a bugfix — refused on create and add_track, before anything is written
      portBugfix: "+port can't go on a bugfix: a bugfix changes behaviour on purpose, a port keeps it the same — port in a feature of its own (/spec), and fix the bug before or after it.",
      notActive: (list) => `Not active: ${list} — nothing to remove.`,
      removed: (list, slug) => `Removed ${list} from the active tracks. No file was deleted — the inactive artifacts stay in place and count again if you re-add the track. Re-run /spec-doctor ${slug}.`,
      // a sized design's section the removed track covered, written back (heading + TODO + guidance)
      restoredSections: (list) => `The removed track covered these sections of the remaining tracks — added back to design.md, to be filled: ${list}.`,
      addedOnCreate: (slug, list) => `'${slug}' already existed: added ${list} (artifacts, design sections, steering, tasks) — nothing was overwritten.`,
      designTitle: (name) => `# Design: ${name}`,
      acPlaceholder: (tr) => `[the +${tr} criterion this task proves]`,
      designSections: (marker) => `design.md (${marker} sections)`,
      // spec_add_track / spec_create `added` entries for files extended in place (a new file is listed by its path).
      addedDesign: "design.md (+sections)",
      addedTasks: "tasks.md (+tasks)",
      addedActiveTracks: "classification.md (Active Tracks)",
      taskBlock: (track, start) => BUILD.en.trackTasks({ track, start }),
    },

    // MCP argument validation (server.js): names the argument and the type its inputSchema expects.
    args: {
      missing: (list) => `Missing required argument(s): ${list}`,
      invalid: (list) => `Invalid argument(s): ${list}`,
      item: (arg, expected, got) => `${arg} must be ${expected} (got ${got})`,
      type: { string: "a string", integer: "an integer", number: "a number", boolean: "a boolean (true/false)", array: "an array", object: "an object", null: "null" },
      arrayOf: (t) => `an array (each item ${t})`,
      oneOf: (list) => `one of: ${list}`,
      atLeast: (n) => `≥ ${n}`,
      atMost: (n) => `≤ ${n}`, // a schema `maximum`
      between: (lo, hi) => `between ${lo} and ${hi}`, // `minimum` and `maximum`
      atLeastItems: (n) => `with at least ${n} item${n === 1 ? "" : "s"}`, // a schema `minItems` (spec_append_tasks.tasks)
      // a top-level argument the tool's inputSchema doesn't list (it was dropped, and the call did something else)
      unknownArgs: (tool, items, valid) => `Unknown argument${items.length > 1 ? "s" : ""} for ${tool}: ${items.map((u) => u.argument + (u.didYouMean ? ` (did you mean ${u.didYouMean}?)` : "")).join(", ")} — nothing was done. ${tool} takes: ${valid}.`,
      // an argument of another mode of a tool that folded several into one (spec_roadmap_edit kind, spec_export format, spec_scan coverage)
      inapplicable: (tool, mode, names, allowed) => `${tool} {${mode}} does not take ${names} — nothing was done. With ${mode} it takes: ${allowed || "no other argument"}.`,
      notObject: "arguments must be a JSON object.",
      dotdot: "projectDir must not contain '..' path segments.",
      network: (dir) => `projectDir must be a local folder — a network or device path (${dir}) is refused, so a tool call can never point this local server at another machine; open the project locally (or start the server with it as the working directory).`,
      // projectDir names an existing folder (the CLI's --project rule) — spec_init alone creates one
      projectMissing: (dir) => `projectDir ${dir}: no such folder — check the path (only spec_init creates a project folder).`,
      projectNotDir: (dir) => `projectDir ${dir} is a file, not a folder.`,
      // spec_import reads (and, dry, returns) the files its path names — only in the default project or a dev-spec one
      projectNoSpecs: (dir) => `projectDir ${dir} holds no dev-spec project (a .specs/ with roadmap.json, steering/ or a feature) — spec_import reads files only in the default project or one spec_init set up: run spec_init with this projectDir first.`,
      // (1.45.1) no default project (code project-unknown): why "host" — the server's project variable came unexpanded (Claude
      // Desktop leaves the plugin's ${CLAUDE_PROJECT_DIR} as written) and its folder holds no project to use; "folder" — the default
      // would be a filesystem root, the home folder or the system folder. dir: the server's folder (host) / that default (folder).
      projectUnknown: (dir, why) => (why === "host"
        ? `No project folder to work in: the MCP client started this server without naming one (its project variable came unexpanded — Claude Desktop leaves the plugin's \${CLAUDE_PROJECT_DIR} as written), in its own folder ${dir}, where it finds no project to use.`
        : `No project folder to work in: without a projectDir this server would use ${dir}, a filesystem root, the home folder or the system folder — never a project's.`) +
        " Ask the user which folder the project is in, then pass it as projectDir — an absolute path (a relative one has no folder to start from) — on every call; spec_init {projectDir} sets up a new one." +
        (why === "host" ? "" : " Or set SPEC_PROJECT_DIR in the server's config.") + " Nothing was done.",
      projectUri: (uri) => `projectDir ${uri} is not a local file:// URI of a folder (file:///C:/path on Windows, file:///path elsewhere).`,
      // tools/call naming no tool of tools/list (JSON-RPC -32602 Invalid params).
      unknownTool: (name) => `Unknown tool: ${name} — tools/list lists the tools this server provides.`,
      noTool: "tools/call needs params.name — the tool to call (tools/list lists them).",
      // a tool that threw (a file system error…) — the JSON result {ok: false, error, code}, like every other refusal
      toolFailed: (why) => `The tool failed: ${why}`,
      // an incoming line past the server's cap (JSON-RPC -32600, the line skipped, the server keeps running)
      tooLarge: (n, max) => `Invalid Request: a message of ${n}+ characters passes this server's limit of ${max} (DEV_SPEC_MCP_MAX_MESSAGE) — it was skipped.`,
    },
    // Valid JSON with the wrong shape (.specs/roadmap.json, .specs/<feature>/.state.json).
    jsonShape: {
      invalid: (rel, detail) => `${rel} has an unexpected shape (${detail}) — fix it by hand; refusing to overwrite it.`,
      topLevel: "the top level must be an object",
      features: "'features' must be an object",
      featureEntry: (k) => `features.${k} must be an object`,
      dependsOn: (k) => `features.${k}.dependsOn must be an array of feature names`,
      meta: "'meta' must be an object",
      backlog: "'backlog' must be an array",
      backlogEntry: "every 'backlog' entry must be an object with a 'name'",
      approvals: "'approvals' must be an object",
      evidence: "'evidence' must be an object",
      tracks: "'tracks' must be an array",
      approvalHistory: "'approvalHistory' must be an array",
      changes: "'changes' must be an array",
      finishChecks: "'finishChecks' must be an object",
      signoffs: "'signoffs' must be an object", // 1.14 B3 (role sign-offs)
      unticks: "'unticks' must be an array", // 1.16 U1 (undone ticks)
      protectedTests: "'protectedTests' must be an object (its 'files' an object, its 'lifts' an array)", // 1.36 guard tests
    },
    depend: {
      // ROADMAP.md / .html "Needs attention": a dependsOn naming no feature (a stale or hand-edited roadmap.json entry)
      roadmapStale: (feature, list, args) => `depends on ${list}, which is no feature (a stale or hand-edited .specs/roadmap.json entry) — set the list again without it: ${DEV_SPEC} depend ${feature} ${args}`,
      unknown: (list) => `Every dependency must be an existing feature — not found: ${list}`,
    },
    // mcp/evals/run-evals.js human output (in the feature's language).
    evals: {
      usage: "Usage: node run-evals.js <feature> [--dry-run] [--set-baseline] [--require-live] [--without-prompt] [--model=ID] [--project=DIR] [--max-items=N]",
      noEvalsDir: (slug, dir) => `No evals/ dir for '${slug}' at ${dir}`,
      noPromptToDrop: "eval harness: --without-prompt compares with and without your instructions, and this feature has none under prompts/. Nothing ran.",
      requireLive: "eval harness: ANTHROPIC_API_KEY is not set and --require-live was given — refusing to fall back to a dry run.",
      // a mistyped switch (--dryrun) or a stray word ran a LIVE, paid eval — refused before anything runs
      unknownFlag: (flag, suggestion) => `eval harness: unknown option ${flag}` + (suggestion ? ` — did you mean ${suggestion}?` : "") + " Nothing ran.",
      extraArg: (word) => `eval harness: unexpected argument '${word}' — one feature per run. Nothing ran.`,
      header: (slug) => `dev-spec-driven evals — feature '${slug}'`,
      config: (model, prompt, mode) => `  model: ${model}   prompt: ${prompt}   mode: ${mode}`,
      none: "(none)",
      modeDry: "DRY-RUN (no model calls)",
      modeLive: "LIVE",
      noKey: "  (no ANTHROPIC_API_KEY set — running dry. Set it to do a live run.)",
      badJson: (set, err) => `  ✗ ${set}.json — invalid JSON: ${err}`,
      badItems: (set) => `  ✗ ${set}.json — 'items' must be an array`,
      emptySet: (set) => `  ✗ ${set}.json — no items to grade: a set that grades nothing can't pass — add eval items (evals/README.md) or delete the file`,
      badItem: (set, label, why) => `  ✗ ${set}.json — item ${label}: ${why}`,
      moreBad: (n) => `      … +${n} more invalid item(s)`,
      itemWhy: {
        notObject: "not an object",
        noId: "no 'id' (a non-empty string)",
        noInput: "no 'input' (a non-empty string)",
        noExpect: "no 'expect' object",
        unknownType: (t, types) => `unknown grader type '${t}' (use ${types})`,
        noValue: (t) => `'${t}' needs a 'value'`,
        badRegex: (msg) => `the regex doesn't compile: ${msg}`,
        noRubric: "'judge' needs a 'rubric'",
      },
      badThresholds: (why) => `  ✗ thresholds.json — ${why}`,
      thresholdsShape: "must be an object giving each set (golden / adversarial / regression) a number between 0 and 1",
      capped: (set, max, total) => `  ⚠ ${set}: capped at ${max}/${total} items (raise with --max-items=N)`,
      wouldRun: (set, n, kinds) => `  • ${set}: ${n} item(s) — would run ${kinds}`,
      score: (ok, set, pass, n, pct, thr) => `  ${ok ? "✓" : "✗"} ${set}: ${pass}/${n} = ${pct}% (threshold ${thr}%)`,
      idle: (n, pass, ids) => (n ? `      ${n} of the ${pass} that pass also pass with no instructions, so they test nothing of them: ${ids}. Make them harder, or keep them only to compare models.` : "      every one that passes needs your instructions ✓"),
      failure: (id, detail) => `      - ${id}: ${detail}`,
      error: (msg) => `ERROR ${msg}`,
      resp: (sample) => ` | resp: ${sample}`,
      fail: "fail",
      judge: "judge",
      judgeSkipped: "judge skipped (heuristic used)",
      unknownGrader: (t) => `unknown grader '${t}'`,
      vsBaseline: "\n  vs baseline:",
      delta: (set, base, cur, sign, pp) => `    ${set}: ${base}% → ${cur}% (${sign}${pp}pp)`,
      baselineWritten: (rel) => `\n  baseline written → ${rel}`,
      tokens: (i, o) => `\n  tokens: ${i} in / ${o} out`,
      dryInvalid: "\nDry run found invalid eval set(s) — fix them before a live run.",
      liveInvalid: "\nInvalid eval set(s) — fix them first; no model was called.",
      dryOk: "\nDry run complete — sets are valid. Set ANTHROPIC_API_KEY and re-run for live scores.",
      verdict: (below) => `\nVerdict: ${below ? "BELOW THRESHOLD ✗" : "all sets pass ✓"}`,
      crashed: (msg) => `eval harness error: ${msg}`,
    },

    // Every gap kind trace_check can report (CLI, hook and doctor list them all — none is dropped).
    traceGapText: {
      kinds: {
        uncoveredByTasks: "ACs with no task",
        phantomAcsInTasks: "tasks reference unknown ACs (typos?)",
        uncoveredByTests: "ACs with no planned test",
        phantomAcsInTests: "the test plan covers unknown ACs (typos?)",
        phantomTestsInTasks: "tasks reference unknown tests (typos?)",
        testsNotMappedToTasks: "planned tests that no task makes green",
        missingImplFiles: "_Implements:_ files that don't exist",
        unidentifiedCriteria: "criteria with no US-<story>.AC-<n> ID (traceability counts none)",
      },
      gap: (label, list) => `${label}: ${list}`,
      allCovered: (n) => `all ${n} ACs covered by tasks`,
      removedKinds: {
        phantomAcsInTasks: "tasks still cite ACs a change request removed (delete or update those tasks — not a typo)",
        phantomAcsInTests: "the test plan still covers ACs a change request removed (delete or update those rows — not a typo)",
      },
      removedRef: (id, n) => `${id} (change request #${n})`,
    },
    // detectPhase() tokens stay English in JSON; these are for human-readable lines only.
    phaseNames: {
      complete: "complete", executing: "executing", "tasks-ready": "tasks-ready", "eval-plan": "eval-plan", "test-plan": "test-plan",
      design: "design", requirements: "requirements", classified: "classified", empty: "empty",
    },
    featureOps: {
      removeNeedsConfirm: (slug, n) => `Removing '${slug}' permanently deletes .specs/${slug}/ (${n} file(s)). Nothing was deleted — pass confirm: true to delete it, or archive it instead (reversible).`,
      // a feature folder that is a link — remove deletes the link alone
      removeNeedsConfirmLink: (slug) => `.specs/${slug}/ is a link (a symbolic link, a junction): removing '${slug}' deletes only the link — the folder it points at and its files are kept. Nothing was deleted — pass confirm: true to remove the link.`,
      // a remove the user confirmed over MCP whose folder is no longer the one they were shown (renamed into the name, edited)
      removeChangedSincePreview: (slug) => `Nothing deleted: .specs/${slug}/ changed after the user was asked to confirm its removal (another feature renamed into the name, or files edited while the question waited) — their confirmation covered the folder they were shown. Ask them again.`,
      backlogNotFound: (name, known) => `'${name}' is not in the backlog${known ? ` (backlog: ${known})` : " (the backlog is empty)"}.`,
      backlogIsFeature: (name, slug) => `'${name}' already has a spec (.specs/${slug}/) — the backlog is for features without one yet (status: ${DEV_SPEC} status ${slug}).`,
      // add of a name already in the backlog keeps its entry and appends the new note (exists: true, appended)
      backlogAppended: (name) => `'${name}' is already in the backlog — the new note was appended to its note (to replace the note instead: remove the item, then add it again).`,
      fromBacklog: (name, note) => `From the backlog (${name}): ${note}`, // 1.30: a feature created from a backlog item keeps its note (an HTML comment)
      backlogKept: (name) => `'${name}' is already in the backlog with that note — nothing changed.`,
      backlogNoteFull: (name, max) => `'${name}' is already in the backlog and its note would pass ${max} characters — the new note was not added: file it under another name.`,
      // a NEW entry's note past the same cap
      backlogNoteLong: (name, max) => `The note for '${name}' passes ${max} characters — nothing was added to the backlog: shorten the note.`,
    },
    // CLI human output (--json output is the structured result, never localized).
    cliOutput: {
      words: {}, // verdict tokens shown as-is in English
      yes: "true", no: "false",
      tracks: (label, conf) => `Tracks: ${label}   confidence: ${conf}`,
      note: (n) => `\nNote: ${n}`,
      langHint: (l) => `Language: Brazilian Portuguese wording (--lang ${l} on create / init).`,
      created: (dir, lang, files, kept) => `Created in ${dir} [${lang}]:\n  ${files}` + (kept ? `\n  (existing, kept: ${kept})` : ""),
      nothingNew: "(nothing new)",
      steeringCreated: (f) => `Created ${f}`,
      steeringExists: (f) => `Exists (left untouched) ${f}`,
      steeringSeeded: (comps, tokens) => `  filled from the code: ${comps} ${comps === 1 ? "component" : "components"} · ${tokens} ${tokens === 1 ? "token" : "tokens"} — review the rows, then add each component's variants and notes`,
      feature: (slug, label, lang) => `Feature '${slug}' [${label}] (${lang})`,
      noFeatures: (dir) => `No features under ${dir}`,
      // 1.42 UX-21: an empty project's next step, in the order of /spec (classify, the user's OK, init, create); init only while
      // there is no .specs/ — `list` / `status` and `init` print it on the same predicate: no active feature
      startHint: (init) => `  Start one: ${DEV_SPEC} classify "<idea>", then ${init ? `${DEV_SPEC} init, then ` : ""}${DEV_SPEC} create <name> --size xs|s|m|l (Claude Code: /spec <idea>).`,
      listLine: (name, tracks, phase, done, total) => `  ${name.padEnd(28)} [${tracks}]  ${phase}  (${done}/${total} tasks)`,
      statusHead: (f, tracks, phase) => `Feature: ${f}  [${tracks}]  phase=${phase}`,
      statusTasks: (done, total, next) => `Tasks: ${done}/${total}` + (next ? `  next → ${next}` : ""),
      doctorHead: (f, tracks, verdict, ready) => `Doctor: ${f}  [${tracks}]  verdict=${verdict}  readyToAdvance=${ready}`,
      // 1.42 UX-01: the next approval's own checks (nextGate) — a forecast, never a promise: the approval adds phase-order and the
      // role sign-offs; no failing check and no artifact → nothing to approve yet — an artifact there but unreadable (nextGate.unreadable)
      // says so, as approve does (1.42 review 1)
      doctorNextGate: (phase, ready, ids, unreadable) => ready ? `  next gate ${phase}: checks pass` : ids ? `  next gate ${phase}: fails (${ids})` : unreadable ? `  next gate ${phase}: its file can't be read — make it a readable file` : `  next gate ${phase}: nothing to approve yet`,
      traceHead: (f, verdict, acs, covered) => `Trace: ${f}  verdict=${verdict}  ACs=${acs}  coveredByTasks=${covered}`,
      earsHead: (n, m, verdict) => `EARS: ${n} criteria, ${m} with modal, verdict=${verdict}`,
      next: (n, text, left, total) => `Next → #${n} ${text}  (${left}/${total} left)`,
      allDone: "All tasks done ✓",
      batch: (list) => `  parallel batch: ${list}`,
      mergeSummaryAt: (p) => `\nMerge summary → ${p}`,
      briefAt: (p, inline) => `Brief → ${p}` + (inline ? "  (inline only: +ai prompt task)" : ""),
      reportAt: (p) => `  report → ${p}`,
      ledgerAt: (p) => `  ledger → ${p}`,
      unresolved: (list) => `  ⚠ unresolved: ${list}`,
      approved: (phase, f) => `Approved '${phase}' for ${f} ✓`,
      backlogHead: (n) => `Backlog (${n}):`,
      backlogAdded: (name) => `✓ '${name}' added to the backlog`,
      backlogRemoved: (name) => `✓ '${name}' removed from the backlog`,
      wrote: (file, pct, c, t) => `✎ wrote ${file}` + (pct != null ? `  (${pct}%, ${c}/${t})` : ""),
      noRoadmapFeatures: (dir) => `No features yet under ${dir}`,
      roadmapHead: (pct, c, t, cycle) => `Roadmap — overall ${pct}%  (${c}/${t} complete)` + (cycle ? `  ⚠ CYCLE: ${cycle}` : ""),
      deps: (list, unmet) => `  deps: ${list}` + (unmet ? ` (unmet: ${unmet})` : ""),
      scanHead: (root, truncated) => `Scan of ${root}` + (truncated ? " (truncated at cap)" : ""),
      scanFiles: (n, stack) => `  files: ${n}  | stack: ${stack || "unknown"}`,
      scanDirs: (list) => `  top dirs: ${list}`,
      scanExt: (list) => `  by ext: ${list}`,
      scanEndpoints: (n, files) => `  endpoints: ${n} route(s) in ${files} file(s)`,
      coverage: (pct, d, t) => `Spec coverage: ${pct}%  (${d}/${t} code files named in _Implements:_)`,
      undocumented: (list) => `  uncovered folders: ${list}`,
      // dupes (1.28): the duplicate-code report — spec_scan {duplicates: true}
      dupesHead: (f, existing, within, n, files, lines) => `Duplicates — ${f}: ${existing} ${existing === 1 ? "place repeats" : "places repeat"} existing code · ${within} repeated within the feature  (windows of ${n} code lines; ${files} ${files === 1 ? "file" : "files"}, ${lines} code ${lines === 1 ? "line" : "lines"} read)`,
      dupesHeadProject: (total, n, files, lines) => `Duplicates — the project: ${total} repeated ${total === 1 ? "block" : "blocks"}  (windows of ${n} code lines; ${files} ${files === 1 ? "file" : "files"}, ${lines} code ${lines === 1 ? "line" : "lines"} read)`,
      dupesNoCode: "  no source file its tasks' _Implements:_ name exists yet — nothing to compare",
      dupesNone: "  no repeated code found",
      dupesExisting: (at, n, also) => `  ⚠ ${at} (${n} lines) repeats ${also} — reuse or extend the existing code`,
      dupesWithin: (at, n, also) => `  · ${at} (${n} lines) also at ${also}`,
      dupesAlsoMore: (n) => `+${n} more`,
      dupesMore: (n) => `  … and ${n} more (the longest are listed)`,
      dupesTruncated: (n) => `  (only the first ${n} source files were read — the cap: a repeat beyond them is not seen)`,
      dupesPartial: (unread, mb) => `  (the byte budget — ${mb} MB of source — was reached: ${unread} more source ${unread === 1 ? "file was" : "files were"} not read, a repeat in them is not seen)`,
      // design-system (1.35): the registry against the code, or a feature against the registry — spec_scan {designSystem: true}
      dsHead: (file, comps, tokens) => `Design system — ${file}: ${comps} ${comps === 1 ? "component" : "components"} · ${tokens} ${tokens === 1 ? "token" : "tokens"}`,
      dsHeadNone: (file) => `Design system — no registry yet (${file})`,
      dsCreate: `  create it from the code: ${DEV_SPEC} steering design-system.md`,
      dsFound: (comps, tokens, files) => `  in the code: ${comps} ${comps === 1 ? "component" : "components"} · ${tokens} ${tokens === 1 ? "token" : "tokens"} in ${files} token ${files === 1 ? "file" : "files"}`,
      // 1.38: the breakpoints — the widths the visual review captures (spec_scan {designSystem: true}'s `breakpoints`, both shapes)
      bpHead: (widths, how) => `  breakpoints: ${widths} px — the widths the visual review captures (${how})`,
      bpFrom: {
        "ui.md": (at) => `the Breakpoints line of ${at}`,
        code: (at) => `declared in ${at}`,
        partial: (at) => `declared in ${at}, then the review's default set where room is left — the project's other widths, its framework's own or a plain media query's, are not read — to choose, list them all in .specs/steering/ui.md's Breakpoints line`,
        default: () => "none declared — the review's default set: list yours in .specs/steering/ui.md's Breakpoints line",
      },
      bpUnread: (n, list) => `  ⚠ ${n} ${n === 1 ? "breakpoint" : "breakpoints"} whose width was not read — ${list}: write the project's widths (320–3840 px) in .specs/steering/ui.md's Breakpoints line`,
      bpLimit: {
        "breakpoint-widths": (read, count, first) => `  (${count} more ${count === 1 ? "width" : "widths"} not captured, the first ${first} px — the review takes ${read})`,
        "breakpoint-line": (read, count, first, at) => `  (${at}: only the first ${read} characters of the Breakpoints line are read)`,
      },
      dsMissingHead: (n) => `  in the code, not in the registry (${n}) — a row each:`,
      dsStaleHead: (n) => `  in the registry, but their path names no file (${n}):`,
      // 1.39: the files that still import a `_Deprecated:_` component (the project report's `deprecatedUses` — a report, never "in sync")
      dsDepUsesHead: (n, total, atLeast) => `  deprecated components the code still imports (${atLeast ? "at least " : ""}${n} of the ${total} _Deprecated:_ ${total === 1 ? "row" : "rows"} the code holds a file for) — migrate each:`,
      dsDepUsesRow: (name, use, n, list, at) => `    ${name}${use ? " → " + use : ""} — ${n} ${n === 1 ? "file" : "files"}: ${list}${at ? `  (${at} files give that name)` : ""}`,
      dsDepUsesNone: (name, use, read) => `    ${name}${use ? " → " + use : ""} — no import of it in the ${read} ${read === 1 ? "file" : "files"} read: not proof it is unused (what is not read is below)`,
      dsDepUsesUnbound: (n, name, at) => `      ${n} .mdx / .vue ${n === 1 ? "file renders" : "files render"} <${name}> with no import — an auto-import, a global registration or an MDX provider, not resolved; the first: ${at}`,
      dsDepUsesUnlocated: (list) => `  (no component file the scan reads gives that name — a .tsx / .jsx / .js / .vue / .svelte / .astro file or a component folder's index; when several indexes give it to different files, the index the row's path names —, so its importers were not looked for: ${list})`,
      dsSourcesNew: (list) => `  token files the registry doesn't name (_Token sources:_): ${list}`,
      dsLibrariesNew: (list) => `  UI libraries in package.json the registry doesn't name (_Libraries:_): ${list}`,
      // 1.38: a registry token's value against the code's (`drift` — never part of "in sync"), the token files gone, the units table
      dsDriftHead: (n) => `  token values the code holds differently from the registry (${n}) — the row as the code has it:`,
      dsDriftWas: (v, src) => `(the registry: ${v}; the code: ${src})`,
      dsSourcesGone: (list) => `  token files the registry names that are gone (_Token sources:_): ${list}`,
      dsUnitsUnread: (list) => `  units table rows that name no CSS unit or no property (not read): ${list}`,
      dsUnitsPast: (n, read) => `  (only the units table's first ${read} rows are read: ${n} more ${n === 1 ? "is" : "are"} not)`,
      // (what was compared, no more: a token's VALUE is not, nor a token the code no longer declares — review 7)
      dsInSync: "  the registry lists every component, token, token file and UI library the scan found (names are compared, not a token's value)",
      dsMore: (n) => `    … +${n} more`,
      // a bound that cut what the scan read (the report's `limits` codes) — never "the registry and the code agree" beside one
      dsLimit: {
        files: (n) => `  (the file cap was reached — ${n} files walked: the rest was not read)`,
        "token-files": (n) => `  (only the first ${n} token files are read: the rest is not compared)`,
        "token-candidates": (n) => `  (only the first ${n} files named like a token file are read, by path: the rest is not compared)`,
        "file-size": (n, file) => `  (${file} is longer than the ${n} characters read of a file: a stylesheet's rest is not compared, a JSON file that long is not read at all)`,
        tokens: (n) => `  (only the first ${n} tokens of the code are read: the rest is not compared)`,
        "registry-rows": (n) => `  (only the registry's first ${n} components are checked for a path that is gone)`,
        "view-files": (n) => `  (only the feature's first ${n} view files are read for raw values)`,
        // (1.37 review 2: at — the first unjudged removal's file:line, count — how many, sheet — the one that ended the search;
        // review 3: chars — the characters bound, alone — that sheet alone is longer)
        "focus-sheets": (n, at, count) => `  (${count} outline ${count === 1 ? "removal" : "removals"} not judged — the first: ${at}: focus styles were looked for in the project's first ${n} stylesheets, a bound — the project's UI checks judge them: ${DEV_SPEC} design-system)`,
        "focus-chars": (n, at, count, sheet, chars, alone) => `  (${count} outline ${count === 1 ? "removal" : "removals"} not judged — the first: ${at}: focus styles were looked for in ${n} ${n === 1 ? "stylesheet" : "stylesheets"}, until ${sheet}, ${alone ? "longer alone than" : "which would have taken the search past"} the ${chars / 1024}K characters a focus search parses — the project's UI checks judge them: ${DEV_SPEC} design-system)`,
        // (1.37 review 1: the UI checks' other bounds — count: how many it cut, file: the first)
        "view-size": (n, file, count) => `  (${count} view ${count === 1 ? "file is" : "files are"} longer than the ${n} characters read of a file — the first: ${file}: the UI checks did not read the rest, and the project's UI checks skip a stylesheet that long)`,
        "line-length": (n, file, count) => `  (${count} ${count === 1 ? "line is" : "lines are"} longer than ${n} characters — the first in ${file}: each is read up to there, and a tag it cuts is not judged)`,
        "tag-length": (n, file, count) => `  (${count} ${count === 1 ? "tag is" : "tags are"} not judged — the first in ${file}: read past ${n} lines or the reader's character bound)`,
        "file-findings": (n, file, count) => `  (${count} more UI ${count === 1 ? "finding" : "findings"} past a file's ${n} — the first in ${file}: counted, not listed)`,
        // (1.38: the project's UI checks — n: the view files read; at / count: the outline removals the cut left unjudged, if any)
        "ui-files": (n, at, count) => `  (the UI checks read the project's first ${n} view ${n === 1 ? "file" : "files"}, a bound: the rest is not counted${count ? ` — ${count} outline ${count === 1 ? "removal" : "removals"} not judged, the first: ${at}` : ""})`,
        // (1.39: the fact's script search — n: the scripts read; bound: files | chars, the bound that ended it (none: every
        // script was read; one ends it past 32 scripts at least); count / file: the scripts read only in part, the first by path)
        "motion-scripts": (n, file, count, bound) => `  (a mention of reduced motion was looked for in ${bound ? `the project's first ${n} scripts, the shorter path first — a bound of their ${bound === "chars" ? "characters" : "number"}` : `the project's ${n} ${n === 1 ? "script" : "scripts"}`}${count ? ` — ${count} read only in part, the first: ${file}` : ""}: one past what was read is not seen)`,
        "component-files": (n) => `  (${n} component files were read for the further components they export, and a bound was reached — the files or characters read, or the names kept of one file: the rest is not compared)`,
        "workspace-manifests": (n) => `  (a bound of the workspace patterns was reached — ${n} of the workspace packages' package.json files read: the libraries of the rest are not compared)`,
        // (1.39: the deprecated uses' own bounds — `deprecatedUses.limits`, never the report's)
        "usage-files": (n) => `  (the deprecated components' uses were looked for in the first ${n} files the scan reads — a bound of files or characters: the rest is not counted)`,
        "deprecated-follow": (n, chars, steps) => `  (the re-exports followed for the deprecated components' uses reached a bound — ${n} files, ${chars / 1048576} MB or ${steps} steps: an import through the rest is not counted)`,
        // (1.38: the new kinds' own bound a file — file: the first it cut)
        "font-values": (n, file) => `  (only a file's first ${n} font stacks are read — the first file past it: ${file})`,
        "motion-values": (n, file) => `  (only a file's first ${n} motion values are read — the first file past it: ${file})`,
      },
      dsFeatureHead: (f, reuse, extend, news) => `Design system — ${f}: Reuse: ${reuse} · Extend: ${extend} · New: ${news}`,
      dsFeatureNoRows: "  the design names no component row ([UI] Design System Usage)",
      dsRawHead: (n, files) => `  raw values in its view files (${n} in ${files} ${files === 1 ? "file" : "files"}) — candidates for a token:`,
      // 1.38: a raw value against the scale — `near` (a hint), the repeated values, the units table (a report)
      dsRawNear: (t) => `≈ ${t} (close, not the same colour)`,
      dsRawGroupsHead: "  repeated values (the most frequent first):",
      dsRawGroup: (v, n, files) => `    ${v} ×${n} in ${files} ${files === 1 ? "file" : "files"}`,
      dsUnitsHead: (n) => `  units off the registry's units table (${n}) — the team's convention, a report:`,
      dsUnitsLine: (unit, allowed) => `(${unit}; the table: ${allowed})`,
      dsRawNone: (files) => `  no raw value in its ${files} view ${files === 1 ? "file" : "files"}`,
      dsNoViewFiles: "  no view or style file among its _Implements:_ files — nothing to read",
      dsRegistered: (list) => `  ✓ added to the design-system registry: ${list}`,
      dsUnregistered: (list) => `  ▲ not added to the design-system registry (no plain component name, or the file could not be written): ${list}`,
      // 1.37: the UI checks of the feature's files (spec_scan {designSystem: true, name}'s `uiChecks`)
      uiHead: (n) => `  UI checks (${n}) — spec_finish warns about each but the report-only ones:`,
      uiHeadPlain: (n) => `  UI checks (${n}):`,
      uiNone: (files) => `  UI checks: nothing in its ${files} view ${files === 1 ? "file" : "files"}`,
      uiReportTag: "(report only)",
      uiLegend: "  what each means:",
      uiRule: {
        "zoom-disabled": "the viewport stops pinch-zoom (user-scalable=no, maximum-scale under 2) — let people zoom (WCAG 1.4.4)",
        "img-no-alt": "an <img> without alt — say what it shows, or alt=\"\" when it is decoration (WCAG 1.1.1)",
        "outline-removed": "the focus outline is removed and no focus style of the project replaces it — keep a visible indicator (:focus-visible with an outline, a ring or a border; WCAG 2.4.7)",
        "click-no-keyboard": "a click handler on an element the keyboard cannot reach — use a <button> or an <a href>, or make it focusable: a tabindex, with a role and a key handler (WCAG 2.1.1)",
        "paste-blocked": "a paste handler cancels the paste without reading the clipboard — never block paste: password managers, long codes (WCAG 3.3.8 at a sign-in or code step; a usability defect elsewhere)",
        // 1.38
        "font-size-viewport": "text sized in viewport units alone (font-size: 5vw, text-[5vw]) does not grow when the page is zoomed — give it a rem / em term: clamp(1rem, 0.5rem + 2vw, 2.5rem) (WCAG 1.4.4, failure F94)",
        "transition-all": "transition: all (or no property) animates every property that changes, layout ones too — list the ones that should move",
      },
      uiSilenced: (n) => `  (${n} silenced by a ui-check-off comment)`,
      // 1.38: the UI checks of the project's view files (spec_scan {designSystem: true}'s `uiChecks`: an inventory — counts and
      // each rule's first place, never a list; tag: uiReportTag for a report-level rule, else "")
      uiProjectHead: (n, files) => `  UI checks in the project's view files (${n} in the ${files} read) — each feature's report lists its own; spec_finish warns about a +ui feature's:`,
      uiProjectRule: (id, n, files, at, tag) => `    ${id}  ${n} in ${files} ${files === 1 ? "file" : "files"}${tag ? " " + tag : ""} — the first: ${at}`,
      uiProjectNone: (files) => `  UI checks: nothing in the project's ${files} view ${files === 1 ? "file" : "files"}`,
      // 1.42: the removals a focus style read elsewhere excused (`excused`) — a count and a nudge, never a finding (at: file[:line])
      uiProjectExcused: (id, n, files, at) => `  ${id}: ${n} ${n === 1 ? "removal" : "removals"} excused in ${files} ${files === 1 ? "file" : "files"} — a focus style in the files read excuses every one; check that the elements losing their outline get one (the first: ${at})`,
      // (the project's facts by code — at: the first place, file:line)
      uiFact: {
        "no-reduced-motion": (n, at) => `  ▲ the code declares motion — an animation, a transform's transition or smooth scrolling (${n} ${n === 1 ? "place" : "places"}, the first: ${at}) — and none of the project's view files and scripts read mentions reduced motion: offer a reduced variant — @media (prefers-reduced-motion: reduce), Tailwind's motion-reduce: / motion-safe: (WCAG 2.3.3, AAA)`,
      },
      // (the project's `_UI checks off:_` marker in design-system.md — list: `<rule> <count hidden> — <reason>`, `; `-joined; e: an entry
      // not applied, as the report names it; n: the entries read)
      uiOff: (list) => `  (off for the project — _UI checks off:_ in design-system.md: ${list})`,
      uiOffIgnored: {
        "no-reason": (e) => `  ▲ _UI checks off:_ names ${e} without a reason in parentheses — not applied: write \`${e} (why)\``,
        "unknown-rule": (e) => `  ▲ _UI checks off:_ names ${e}, no UI check or project fact — not applied`,
        unreadable: (e) => `  ▲ _UI checks off:_ holds "${e}", not \`<rule-id> (reason)\` — not applied`,
        "past-bound": (e, n) => `  ▲ _UI checks off:_ is read up to its first ${n} entries — "${e}" and the ones after it are not applied`,
      },
      dsTokensNew: (n) => `  tokens in the code, not in the registry (${n}) — a row each:`,
      dsPending: (list) => `  in the code, built by an unfinished feature (its finish adds them): ${list}`,
      clarify: (f, tracks, verdict, n) => `Clarify: ${f}  [${tracks}]  → ${verdict} (${n} question(s))`,
      naHead: (f, tracks, phase, verdict, gatesOk) => `Feature: ${f}  [${tracks}]  phase=${phase}  verdict=${verdict}  gatesOk=${gatesOk}`,
      changed: (list) => `  ⚠ changed since last approval: ${list}`,
      renamed: (a, b) => `Renamed '${a}' → '${b}' ✓`,
      archived: (f, dest) => `Archived '${f}' → .specs/${dest} ✓`,
      removed: (f) => `Removed '${f}' ✓`,
      wouldRemove: (slug, dir, n, entries) => `Would permanently delete '${slug}': ${dir} (${n} file(s): ${entries})`,
      confirmHint: (slug) => `Nothing deleted. Re-run with --yes to confirm — or archive it instead: ${DEV_SPEC} feature archive ${slug}`,
      // feature protect (1.36): one lift record — in force, ended, or a lift a later record ended
      protectLift: (file, by, day, reason, ended, active) => ended ? `  lift ended: ${file} — by ${by}, ${day}` : `  ${active ? "lifted" : "lifted (ended since)"}: ${file} — by ${by}, ${day}: "${reason}"`,
      // … an accept record (1.36.0 review 3: feature protect <f> <file> --accept)
      protectAccept: (file, by, day, reason) => `  accepted: ${file} — by ${by}, ${day}: "${reason}"`,
      missingValue: (flag) => `missing value for --${flag}`,
      unknownFlag: (flag, suggestion) => `unknown option ${flag}` + (suggestion ? ` — did you mean ${suggestion}?` : ".") + " Run `" + DEV_SPEC + " help` for the options.",
      unknownRules: (tool, known) => `unknown tool '${tool}'. Known: ${known}`,
      bundleWrote: (file, n, kb) => `Wrote ${file} — the engine as one file (${n} modules, ${kb} KB).`,
      bundleUse: (custom) => `Set DEV_SPEC_BUNDLE=1${custom ? ` and DEV_SPEC_BUNDLE_PATH=${custom}` : ""} in the environment Claude Code / your MCP client starts with to load it. Rebuild after every plugin update: a stale bundle is ignored (the modules load).`,
      scaleSections: (list) => `Scale sections: ${list}`,
      aiSections: (list) => `AI sections: ${list}`,
      dependsOn: (f, deps, order, unknown) => `${f} depends on: ${deps || "(none)"}` + (order != null ? `  order=${order}` : "") + (unknown ? `  ⚠ unknown deps: ${unknown}` : ""),
      trackNow: (f, tracks) => `'${f}' now [${tracks}]`,
      usage: (syntax) => `usage: ${syntax}`,
      unknownCommand: (c, near) => `unknown command '${c}'${near ? ` — did you mean '${near}'?` : "."} Run \`${DEV_SPEC} help\`.`,
      unknownClient: (c, known) => `unknown client '${c}'. Known: ${known}`,
      // --json on a command that prints text only (help, rules, mcp-config, evals) — a usage error, never that text
      noJson: (c) => `--json is not available for '${c}': it prints text only. Run it without --json.`,
      // each command takes its own options and arguments — one it doesn't read is an error, never silently ignored
      flagNotFor: (flag, c, list) => `${flag} is not an option of '${c}'` + (list ? ` (its options: ${list})` : " (it takes none)") + `. Run \`${DEV_SPEC} help\`.`,
      extraArgs: (c, extra) => `'${c}' got unexpected argument(s): ${extra}. Run \`${DEV_SPEC} help\` for its syntax.`,
      needsRun: (flag) => `${flag} only applies with --run (how the commands run) — add --run, or leave ${flag} out.`,
      runOrEvidence: "--run records the run it makes; --evidence / --exit / --cmd report a run made elsewhere — pass one or the other.",
      // --project names an existing folder (init alone creates it)
      projectEmpty: "--project is empty — name the project folder, or leave --project out (the nearest folder above this one with a .specs/, else this one).",
      projectUnexpanded: (v) => `--project ${v} holds a variable that was never expanded — pass the folder itself.`,
      projectMissing: (dir) => `--project ${dir}: no such folder — check the path (only init creates a project folder).`,
      projectNotDir: (dir) => `--project ${dir} is a file, not a folder.`,
      // SPEC_PROJECT_DIR / CLAUDE_PROJECT_DIR are checked like --project when one of them chose the project
      projectEnvMissing: (name, dir) => `${name}=${dir}: no such folder — fix or unset the variable (only init creates a project folder).`,
      projectEnvNotDir: (name, dir) => `${name}=${dir} is a file, not a folder — fix or unset the variable.`,
      // a project's own .specs/ folder named as the project (label: "--project <dir>" or "<VARIABLE>=<dir>")
      projectIsSpecs: (label, parent) => `${label} is the .specs folder of the project ${parent} — name the project folder itself: ${parent}`,
      // `dev-spec version` / --version / -V (the codes — engine.source, bundle.skipped, project.source — stay English in --json)
      version: {
        head: (v) => `dev-spec-driven ${v || "(unknown version)"}`,
        cli: (f) => `  CLI:      ${f}`,
        node: (v) => `  Node.js:  ${v}`,
        engineModules: "  engine:   its modules (mcp/lib/engine/)",
        engineBundle: (f) => `  engine:   the one-file bundle ${f} (DEV_SPEC_BUNDLE=1)`,
        engineSkipped: (f, why) => `  engine:   its modules — DEV_SPEC_BUNDLE=1, but the bundle ${f} was skipped: ${why}`,
        skip: { missing: "there is no such file", "other-version": "it was built for another version", stale: "a module changed since it was built", broken: "it could not be loaded" },
        rebuild: (cmd) => `            → ${cmd}`,
        pathIgnored: "  (DEV_SPEC_BUNDLE_PATH ignored: not an absolute path to a .js file)",
        project: (dir, src) => `  project:  ${dir} — ${src}`,
        src: { flag: "named by --project", SPEC_PROJECT_DIR: "named by SPEC_PROJECT_DIR", CLAUDE_PROJECT_DIR: "named by CLAUDE_PROJECT_DIR", nearest: "the nearest folder above this one with a dev-spec .specs/", cwd: "the working folder" },
        state: {
          devSpec: (lang) => `            a dev-spec project · language: ${lang}`,
          noSpecs: (lang) => `            no dev-spec .specs/ yet (init sets it up) · language: ${lang}`,
          missing: "            the folder does not exist (init creates it)",
        },
      },
      // `<command> --help` / -h / help <command> — the frame around that command's lines of the help
      cmdHelp: {
        options: (list) => `  Its options: ${list}`,
        none: "  It takes no option of its own.",
        global: "  Every command: --json · --project <dir> · --help (-h) · --version (-V)",
        all: `  Every command and the details: ${DEV_SPEC} help`,
      },
      // an argument "-" read from a terminal (a TTY) — one stderr line before the CLI waits
      stdinHint: "reading from the terminal — type or paste the text, then Ctrl+D on a line of its own (Windows: Ctrl+Z, then Enter).",
      // ears <path> naming no file (and no feature of that name)
      earsNoFile: (file) => `${file}: no such file — ears takes a feature name, a markdown file, --text "…" or - (stdin).`,
      // bundle --out onto an existing file that is no previous bundle
      bundleNotOurs: (file) => `${file} exists and is not a dev-spec bundle — nothing was written. Choose another --out, or add --force to overwrite it.`,
      // a single-value flag given twice (the last value used to win silently)
      flagTwice: (flag) => `${flag} was given more than once — it takes a single value: give it once.`,
      // a bounded integer flag's upper end, after args.atLeast (--timeout ≤ Node's timer limit)
      atMost: (n) => `, at most ${n}`,
      // done --run / finish --run settled at the command's exit while a background process still held its output
      runHeldOpen: (code) => `⚠ the command exited (${code}), but a process it started in the background kept its output open — the run was recorded at that exit; what that process prints later is not in the evidence.`,
      // completion: the `dev-spec` a completion script defines finds no CLI any more (written into the script when it is generated)
      completionGone: (cli) => `${cli} is gone and no newer copy of the plugin was found — save the completion script again from the current CLI (its completion --help says how), or remove it from your shell profile.`,
      // 1.47 `dev-spec run plan | report` (engine/autopilot.js runPlan / runReport). The line to type, CLAUDE_CODE_RETRY_WATCHDOG,
      // the launch lines, the end and skip codes stay English; `step` is the status line's label; `list` comes joined.
      run: {
        queueHead: (n) => `Runnable now, in roadmap order: ${n}`,
        queueItem: (feature, step) => `  ${feature} — next: ${step}`,
        skippedHead: (n) => `Not taken: ${n}`,
        item: (text) => `  ${text}`,
        guard: (level) => `Approval guard: ${level}` + (level === "off" ? ` — away needs it on: ${DEV_SPEC} init --approval-guard ask` : ""),
        guardianOn: "dev-guardian's gate is one of this project's checks: finish --run runs it at each feature's end.",
        guardianOff: `dev-guardian's gate is not one of this project's checks — ${DEV_SPEC} init --guardian on`,
        checks: (list) => `Project checks: ${list}`,
        noChecks: "Project checks: none (meta.checks) — the run asks for no finish --run between features.",
        line: (line) => `Type it in Claude Code: ${line}`,
        watchdogOn: "CLAUDE_CODE_RETRY_WATCHDOG is set here: a usage limit waits instead of ending the run.",
        watchdogOff: "CLAUDE_CODE_RETRY_WATCHDOG is not set here: a usage limit ends the run. To wait up to 6 h (Claude Code 2.1.301 or later), launch Claude Code with:",
        launch: (shell, line) => `  ${shell}: ${line}`,
        none: "No autopilot run is recorded in this project (.specs/.execution/run.jsonl keeps the last one).",
        head: (at, n, away) => `Last run: ${at} — ${n} ${n === 1 ? "feature" : "features"}` + (away ? ", away" : ""),
        ended: { done: "It ended at its queue's end.", "no-progress": "It ended: features in a row without a task ticked.", paused: "It ended on a pause while an agent was running.",
          prompt: "It ended at a message (yours, or one it was not waiting for)." },
        noEnd: "No end is recorded: the run is still on, or its session ended without a stop the hooks saw.",
        skipItem: (feature, code, detail) => `  ${feature} — ${code}` + (detail ? `: ${detail}` : ""),
        feature: (feature, end) => `${feature}: ${end}`,
        endLabel: { done: "every task ticked", paused: "paused", stopped: "stopped at a step of yours", stalled: "stalled", gone: "no longer active",
          skipped: "not runnable at its turn", prompt: "ended by a message" },
        notReached: "not reached",
        ticked: (list) => `  ticked in this run: ${list}`,
        pause: (line) => `  its line: ${line}`,
        why: (code, detail) => `  why: ${code}` + (detail ? ` — ${detail}` : ""),
        checkpoints: (list) => `  checkpoints passed without you: ${list}`,
        decisions: (list) => `  decided alone since the start (decisions.md): ${list}`,
        check: (name, status) => `  check ${name}: ${status}`,
        checkStatus: { pass: "a passing run recorded since its last tick", failed: "its last recorded run failed", none: "no check recorded since its last tick",
          stale: "its record no longer counts (the command or the code changed since)", unobserved: "a passing run the harness never saw (meta.evidence observed)" },
        next: (step) => `  next step now: ${step}`,
        gone: "  no longer an active feature",
        // 1.60 the stops: each queued feature's stories still ahead, and `run plan --until`'s plan. The lines stay English.
        stop: (story, title, open) => `    ${story}` + (title ? ` — ${title}` : "") + ` — ${open} open ${open === 1 ? "task" : "tasks"} up to its last task`,
        stopsMore: (n) => `    +${n} more`,
        untilHint: `To stop earlier: /executeTask <feature> --autopilot until <story> (one of the stories above), or the roadmap up to a feature: /executeTask --autopilot run until <feature> — ${DEV_SPEC} run plan --until <story|feature> prints the line.`,
        untilStory: (feature, story, open, checkpoint) => `Until ${story} (${feature}): ${open} open ${open === 1 ? "task" : "tasks"}` + (checkpoint ? `, up to the checkpoint "${checkpoint}"` : "") + ".",
        untilFeature: (feature, queue, taken) => `Until ${feature}: the run takes ${queue || "—"}` + (taken ? ` and stops after ${feature}.` : ` — ${feature} itself is not taken now (above): the run stops before it.`),
        untilReport: (feature) => `It was to stop after ${feature}.`,
        // 1.61 run plan's estimate (the open tasks at the recent pace) and run report --history. The end and skip codes stay English.
        estimate: (minutes, tasks, mpt, samples) => { const h = Math.floor(minutes / 60), m = minutes % 60; const d = h ? `${h} h` + (m ? ` ${m} min` : "") : `${m} min`; return `Estimate: ~${d} for ${tasks} open ${tasks === 1 ? "task" : "tasks"} at the recent pace (${mpt} min per task, the median of ${samples} ${samples === 1 ? "feature" : "features"} of past runs).`; },
        noEstimate: "Estimate: none yet — no run here has recorded its times (dev-spec-driven records them from 1.61 on).",
        historyNone: "No autopilot run is recorded in this project (.specs/.execution/runs.jsonl keeps the last 100).",
        historyHead: (n) => `Autopilot runs recorded here: ${n}, newest first`,
        historyRun: (at, endAt, n, ended, away, until, last) => `${at}` + (endAt ? ` → ${endAt}` : "") + ` — ${n} ${n === 1 ? "feature" : "features"}` + (away ? ", away" : "") + (until ? `, until ${until}` : "") + (last ? " (the last run)" : "") + ` — ${ended}`,
        historyFeature: (feature, end, ticked) => `${feature}: ${end}` + (ticked ? ` (${ticked} ticked)` : ""),
        historyNoEnd: "no end recorded",
        historyMore: (n) => `+${n} older`,
        pace: (mpt, samples) => `Recent pace: ${mpt} min per task (the median of the last ${samples} ${samples === 1 ? "feature end" : "feature ends"} with a task ticked).`,
        noPace: "Recent pace: none yet — no run here has recorded its times.",
      },
    },

    // Gates: template placeholders, the approve gate (+ force), finish blockers, the bugfix execution gate,
    // next_action's "fill <file>" step, clarify's grouped placeholder question and the requirements hook line.
    gates: {
      empty: "no content beyond headings",
      more: (n) => `+${n} more`,
      placeholdersNone: "no template placeholders left in the current phase",
      placeholdersFail: (list) => `template placeholders left in the current phase (or an earlier one): ${list}`,
      placeholdersLater: (list) => `later phases are still templates (not blocking yet): ${list}`,
      traceDeferred: (files) => `not traced yet — still a later phase's template: ${files} (its template references are no typos and don't block this phase); traced once written`,
      earsPlaceholder: (list) => `Criterion still holds template placeholder(s) ${list} — write the real trigger/behavior.`,
      constitutionUnfilled: "the Constitution Check section is missing or not filled in",
      checkLine: (id, detail) => `  ✗ ${id}${detail ? " — " + detail : ""}`,
      // 1.42 (UX-04): force only on the user's explicit consent to these failing checks — the refusal offered it as an equal option
      approveRefused: (phase, slug, ids, lines) => `Can't approve '${phase}' for '${slug}' — failing checks: ${ids}.\n${lines}\nFix them (details: /spec-doctor ${slug} · ${DEV_SPEC} doctor ${slug}). force: true (CLI: --force) only when the user explicitly accepts these failing checks — it records the approval anyway, flagged as forced.`,
      approveNothing: (phase, slug, file) => `Nothing to approve: '${phase}' has no artifact in '${slug}' (${file} is missing, or its track is off) — not even with force.`,
      approveUnreadable: (phase, slug, file) => `Nothing to approve: ${file} in '${slug}' can't be read (a folder of that name, no permission, or another program holding it) — make it a readable file, then approve '${phase}'.`, // r5 review
      reasonRequired: (phase, slug) => `Can't force '${phase}' for '${slug}' without a reason: deferral-markers is among its failing checks, and keeping a marker is the user's own decision — with their reason, in their words (CLI: --reason).`,
      approveForced: (ids) => `Approved with force — the failing checks are recorded with the approval: ${ids}.`,
      phaseOrder: (list, slug, first) => `earlier phases are not approved yet: ${list} — approve them first, in order (/approve ${slug} ${first})`,
      // an earlier phase whose approved content changed since its approval
      phaseOrderChanged: (list, slug, first) => `earlier phases changed since their approval: ${list} — re-review them (spec_impact) and re-approve them first, in order (/approve ${slug} ${first})`,
      // roadmap.json can't be read (detail: roadmapError's message) — approve / revoke / the fast-forward refuse
      roadmapUnreadable: (detail) => `${detail} Nothing recorded: the approval roles and project checks this file holds can't be read — approvals, revocations and spec_finish refuse until it is repaired (conflict markers from a merge? resolve them; ${DEV_SPEC} merge-state --install merges it by meaning from then on).`,
      // …doctor's `roadmap` check and spec_finish's `roadmap` blocker
      roadmapCheck: (detail) => `${detail} The approval roles and project checks it holds can't be read: approvals, revocations and spec_finish refuse until it is repaired.`,
      forcedGates: (list) => `approved with force over failing checks: ${list}`,
      finishRootCause: "bug.md → Root Cause is not filled — no fix before the root cause is known",
      finishPlaceholders: (list) => `template placeholders left in the spec chain: ${list}`,
      finishChanged: (list) => `changed after their approval (re-review, then re-approve): ${list}`,
      bugGate: (n, first) => `Task ${n} can't be completed yet: bug.md → Root Cause is not filled. No fix before the root cause is written in bug.md — do task ${first} first (find the root cause with evidence and write it there).`,
      bugGateFirst: (n, first) => `Task ${n} can't be completed yet: bug.md → Root Cause is not filled and no task writes it — only task ${first} can be completed until the root cause is written in bug.md (no fix before the root cause).`,
      bugGateFix: (n) => `Task ${n} can't be completed yet: it makes the regression test green — a fix — and bug.md → Root Cause is not filled. Write the root cause there, with its evidence, first (no fix before the root cause is written in bug.md).`,
      bugGateTicked: (n, rc) => `Task ${n} can't be completed yet: bug.md → Root Cause is still empty — task ${rc} is ticked, but its deliverable is that section. Write the root cause there, with its evidence (no fix before the root cause is written in bug.md).`,
      // +port (1.36) — the fence: a task listed after a [PORT] anchor (the baseline, the differential check) waits for it
      portHeld: (n, a, slug) => `Task ${n} waits for task ${a} (+port — port first, improve later: the port's work waits for the baseline, an improvement for the differential check). Nothing was recorded. Tick task ${a} with its _Verify:_ run first (${DEV_SPEC} done ${slug} ${a} --run); if task ${n} belongs before it, move it there in tasks.md — a plan change, approved again.`,
      portHeldUnverified: (n, a, slug) => `Task ${n} waits for task ${a} (+port): task ${a} is ticked but not verified — only a passing run of its _Verify:_ opens the fence (${DEV_SPEC} done ${slug} ${a} --run; a [PORT] task without a runnable _Verify:_ never does). Nothing was recorded.`,
      // 1.44: the [PORT] task's number is shared (the whole tasks.md) — no `done` line can reach it for sure: the renumbering first
      portHeldShared: (n, a, slug, k) => `Task ${n} waits for the [PORT] task numbered ${a} (+port — port first, improve later), and ${k} tasks are numbered ${a}, so a run recorded for #${a} reaches only one of them. Nothing was recorded. Renumber the tasks in .specs/${slug}/tasks.md so each number is unique (a plan change: /spec ${slug} tasks; doctor: duplicate-tasks), re-approve the tasks phase (/approve ${slug} tasks), then record task ${a}'s run.`,
      rootCauseTaskEmpty: (n) => `Task ${n} is ticked, but bug.md → Root Cause is still empty — write the root cause there, with its evidence: the tasks after it (the regression test, the fix) stay refused until it is written.`,
      fill: (file, what, hint) => `Fill ${file} — ${what}; then ${hint}.`,
      fillMissing: "it doesn't exist yet",
      fillEmpty: "it has no content beyond headings",
      fillPlaceholders: (n, first) => `${n} template placeholder(s) left (first: ${first})`,
      uiLibrary: "[UI] Before the design: if this session has a UI library's tools (`search_references`, `find_ui_references`), ask it one question per view and write the ones used in UI States — references/ui-design-patterns.md → Real screens first. None: go on.",
      fillHint: {
        "classification.md": (slug) => `confirm the tracks and write the blast radius and compliance tags (/spec ${slug}), then /approve ${slug} classification`,
        "requirements.md": (slug) => `check it with /clarify ${slug} and ears_validate (${DEV_SPEC} ears ${slug})`,
        "bug.md": (slug) => `write the Reproduction and the Root Cause with evidence (/spec-doctor ${slug})`,
        "design.md": (slug) => `run /spec-doctor ${slug} (mandatory sections, Constitution Check)`,
        "test-plan.md": (slug) => `check the AC coverage with trace_check (${DEV_SPEC} trace ${slug})`,
        "eval-plan.md": (slug) => `set the thresholds and the baseline, then /spec-doctor ${slug}`,
        "tasks.md": (slug) => `break the design into real tasks (/spec ${slug} tasks), then trace_check`,
        "change.md": (slug) => `write its summary, 1–3 EARS criteria, the approach and 1–3 tasks each with a _Verify:_ command, then approve the plan in one call — spec_approve {name: "${slug}", through: "tasks"} (/approve ${slug} --through tasks; CLI: ${DEV_SPEC} approve ${slug} --through tasks)`,
        default: (slug) => `/spec-doctor ${slug}`,
      },
      approveClassification: (slug) => `Confirm & approve the classification — /approve ${slug} classification.`,
      fixGate: (phase, list, slug) => `Before approving '${phase}', fix what the approve gate would refuse: ${list} — then /approve ${slug} ${phase}.`,
      gateWouldRefuse: (phase, ids) => `approving '${phase}' would be refused (${ids})`,
      noRealTasks: "only the scaffold's template tasks — break the design into at least one real task of your own",
      testsNotInCode: (list) => `planned tests no test file names yet: ${list} — write each failing test with its T-ID in the name (trace_check {code: true} finds them)`,
      // An executing/complete feature (tasks ticked — e.g. a 1.12 one): the code exists, so the tests are not written first
      // and not failing — the same sign-off wording as next_action's signOffTests.
      testsNotInCodeSignOff: (list) => `planned tests no test file names yet: ${list} — the implementation has already started: check that each one exists with its T-ID in the test's name (test("T-01 …")) so trace_check {code: true} finds it`,
      noPlannedTests: "test-plan.md lists no T-ID — plan the tests first",
      evalSetsSample: "evals/golden.json is still the scaffold's sample set — write this feature's golden cases, run the harness and record the baseline",
      evalSetsMissing: "evals/golden.json is missing or holds no eval items ({\"items\": […]}) — write this feature's golden set first",
      testsGateChecks: (ids) => `(the approve gate checks this: ${ids})`,
      // a Phase 4 sign-off the plan outgrew (a T-ID planned since, a plan whose approval changed since) — pending again.
      testsStale: (day, missing, plans) => `The Phase 4 sign-off of ${day} no longer covers the plan (${[missing ? `planned since: ${missing}` : null, plans ? `approval changed since: ${plans}` : null].filter(Boolean).join("; ")}) — the tests phase is to be approved again.`,
      // an approval the user confirmed over MCP whose content (or, forced, its failing checks) changed after the question.
      changedSincePreview: (phase, slug, grown) => (grown
        ? `Nothing recorded: since the user was asked to confirm '${phase}' of '${slug}', its gate fails more checks (${grown}) than the question named — ask them again.`
        : `Nothing recorded: '${phase}' of '${slug}' changed after the user was asked to confirm it — their confirmation covered the version they were shown. Ask them again, so they confirm what is there now.`),
      clarifyPlaceholders: (file, n, list) => `Replace the ${n} template placeholder(s)/TBD in ${file}: ${list}`,
      hookPlaceholders: (n, list, file = "requirements.md") => `Template placeholders: ${n} left in ${file} (${list}) — replace them before approving the ${file === "change.md" ? "plan" : "requirements"}.`,
    },

    // Brownfield depth: scan / coverage CLI lines and the integration-plan doctor check.
    brownfield: {
      notFolder: (p) => `${p} is not a folder (it doesn't exist, or it is a file) — nothing to scan; check the path.`,
      frameworks: (list) => `  frameworks: ${list}`,
      routeLine: (method, p, loc) => `    ${method.padEnd(7)} ${p}  (${loc})`,
      moreRoutes: (n) => `    … ${n} more (--json lists them, up to the cap)`,
      routesTruncated: (shown, total) => `Showing the first ${shown} of ${total} routes — the endpoint count covers all of them.`,
      readCapped: (n) => `Only the first ${n} code files were read (routes, env names, test hints) — those lists may be incomplete.`,
      tests: (n, fws) => `  tests: ${n} file(s) · frameworks: ${fws}`,
      entrypoints: (list) => `  entrypoints: ${list}`,
      env: (list, more) => `  env vars (names only): ${list}` + (more ? ` … +${more}` : ""),
      migrations: (n, dirs) => `  migrations/schema: ${n} file(s)` + (dirs ? ` — ${dirs}` : ""),
      none: "none",
      coverageTests: (n) => `  test files (reported apart, not counted): ${n}`,
      coverageFolder: (folder, covered, files, pct) => `  ${folder.padEnd(24)} ${String(covered + "/" + files).padStart(9)}  ${pct}%`,
      root: "(root)",
      coverageUnmatched: (list) => `  ⚠ _Implements:_ entries that name nothing on disk: ${list}`,
      coverageNonCode: (list) => `  · _Implements:_ entries naming tests or non-code files (not counted): ${list}`,
      integrationPlanPlaceholder: "integration-plan.md is still the template — fill in the integration points, modifications and risks before implementing",
      integrationPlanOk: "integration plan filled",
    },
    // spec_import (Kiro · spec-kit · OpenSpec → a new feature). Artifact text is in the feature's language; the
    // EARS tokens below are used in the language the imported scenario was written in.
    importSpec: {
      note: (tool, rel, date) => `> Imported from ${tool} \`${rel}\` on ${date}.`,
      unknownTool: (tool, known) => `Unknown spec format '${tool}'. Known: ${known}.`,
      pathRequired: "path required — the folder (or a file) of the spec to import.",
      outside: (p) => `'${p}' is outside the project — spec_import only reads inside the project directory.`,
      notFound: (p) => `'${p}' not found.`,
      // never a hidden folder or file but the importers' own; a file named as the source is a document format
      hidden: (p, part) => `'${p}' is in a hidden folder or is a hidden file (${part}) — spec_import reads none but the importers' own: .kiro/, .cursor/, .cursorrules, .fluidplan/, .agent/ (Codex), .claude/plans/.`,
      notSource: (p) => `'${p}' is no spec source spec_import reads — name a .md / .markdown / .mdc / .txt / .json / .yaml / .yml file, or the source's folder.`,
      nothing: (tool, p) => `No ${tool} spec files found in '${p}'.`,
      // 1.42: spec-kit's — a whole specs/ folder was imported (its features are its sub-folders)
      nothingSpecKit: (p) => `No spec-kit spec files found in '${p}' — a Spec Kit feature is one folder holding spec.md or tasks.md (usually specs/<nnn-name>/): import that folder.`,
      exists: (slug) => `Feature '${slug}' already exists — import never overwrites it. Pass another name.`,
      tooLarge: (rel, max) => `${rel} is over ${max} characters — too large to import whole (the part past the limit, a plan's steps included, would be lost). Split or shorten it, then import again; nothing was created.`,
      noUsableTitle: (title) => `The document's title '${title}' has no usable characters (a-z, 0-9) for a folder name — pass the feature's name (name; CLI: --name "<feature>").`,
      featureTitle: (name) => `# Feature: ${name}`,
      tasksTitle: (name) => `# Tasks: ${name}`,
      summary: "## Summary",
      summaryPlaceholder: "[1-2 sentences: what this does and why it matters]",
      stories: "## User Stories",
      story: (n, pri, title) => `### US-${n}${pri ? ` (${pri})` : ""}: ${title}`,
      criteria: "#### Acceptance Criteria (EARS)",
      functional: "## Functional Requirements",
      entities: "## Key Entities",
      success: "## Success Criteria",
      edge: "## Edge Cases & Error Handling",
      original: (tool, text) => `<!-- ${tool}: ${text} -->`,
      notEars: "[NEEDS CLARIFICATION: not an EARS statement yet — add its trigger (WHEN/IF) and the system's response]", // no modal verb here: the criterion must still fail EARS
      noCriteria: "[NEEDS CLARIFICATION: this story has no acceptance criteria]",
      optional: "(optional)",
      modified: "(modified)",
      importedNotes: "## Imported notes", // source text before any heading, carried verbatim
      otherTasks: "## Other tasks", // closes a parent task's phase heading when a stand-alone task follows it
      ears: { while: "WHILE", when: "WHEN", if: "IF", where: "WHERE", then: "THEN", shall: "THE SYSTEM SHALL", not: "NOT", ensure: "THE SYSTEM SHALL ensure that" },
      wNotEars: (ids) => `not converted to EARS (text kept, marked [NEEDS CLARIFICATION]): ${ids}`,
      wNoCriteria: (ids) => `stories without acceptance criteria: ${ids}`,
      wNoCriteriaAtAll: "the source holds no acceptance criteria — requirements.md defines no AC yet: write them before approving the requirements (a +tdd test plan gets one generic row until then)",
      wUnknownRef: (task, ref) => `task ${task}: _Requirements:_ reference '${ref}' matches no imported criterion — kept as written`,
      wUnknownRefLine: (line, ref) => `tasks.md line ${line}: _Requirements:_ reference '${ref}' matches no imported criterion — kept as written`,
      wCarried: (list) => `carried over verbatim, not mapped to stories or criteria (review them): ${list}`,
      wNoRefs: "the imported tasks carry no _Requirements:_ references — add them so trace_check can map every AC to a task",
      // 1.36 review 1: a +port feature whose imported plan has no baseline / differential check (the import replaced the scaffold's)
      wPortNoFence: (slug) => `+port: the imported tasks.md has no baseline task and no differential check, so the fence holds nothing — let add_track write them: ${DEV_SPEC} add-track ${slug} port --remove, then ${DEV_SPEC} add-track ${slug} port (appended after the imported tasks: move the baseline first — references/port-patterns.md)`,
      wNoTasks: "no tasks.md in the source — the scaffold's tasks.md was kept (its template _Requirements:_ / _Makes green:_ narrowed to the imported criteria)",
      taskAcPlaceholder: "[an imported criterion this task proves]", // a kept template task citing a criterion the import lacks
      taskTestPlaceholder: "[the planned test this task makes green]",
      wNoDesign: (file) => `no ${file} in the source — the scaffold's design.md was kept`,
      wNoRequirements: (file) => `no requirements found in ${file}`,
      wRemoved: (name) => `REMOVED requirement '${name}' was not imported`,
      wRenamed: (from, to) => `RENAMED requirement '${from}' → '${to}' (imported under the new name)`,
      wSkipped: (files) => `not imported (left in place): ${files}`,
      more: (n) => `+${n} more`, // wSkipped's names past the first 50
      // spec-kit's design documents beside plan.md → design.md sections (their headings; the provenance line)
      skDocs: { research: "Research", dataModel: "Data Model", contracts: "Contracts", open: "Open questions in quickstart.md" },
      skFrom: (file) => `> From spec-kit \`${file}\`.`,
      wNoPlanDocs: (file) => `no ${file} in the source — design.md holds the design documents found beside it (research, data model, contracts) without the plan`,
      // spec-kit's functional requirements are carried as prose (## Functional Requirements) — no criterion traces the ones no scenario covers
      wUncoveredFr: (list) => `functional requirements no acceptance scenario covers — carried as prose under "Functional Requirements", so no task or test traces them: ${list}. Turn each into an EARS criterion with an AC ID (or cite it in one) before approving the requirements`,
      // 1.42: the FR definitions no scenario covers became the criteria of one story (story: its US-n; list: "FR-n → US-n.AC-m, …")
      wFrCriteria: (story, list) => `functional requirements no acceptance scenario covers became EARS criteria of story ${story} (each original kept in a comment) — check each one's wording and give it a task: ${list}`,
      wUnreadable: (file) => `${file} points outside the project — skipped`,
      done: (tool, rel, slug, label, lang) => `Imported ${tool} ${rel} → feature '${slug}' [${label}] (${lang})`,
      mapping: (n, sample) => `  mapping: ${n} ID(s)` + (sample ? ` — ${sample}` : ""),
    },

    // spec_import kiro-steering / cursor-rules (another tool's steering → .specs/steering/), and the CLI's lines for both
    // imports' --dry-run. The `skipped` reason codes (exists, duplicate, name, own, too-large, empty, outside, unreadable) stay English.
    importSteering: {
      note: (tool, rel, date) => `<!-- Imported from ${tool} ${rel} on ${date}. -->`,
      nothing: (tool, where) => `No ${tool} files found in ${where}.`,
      featureArgs: (args, tool) => `${args}: a ${tool} import writes .specs/steering/ files, not a feature — leave it out.`,
      skipped: (from, why) => `${from}: not imported — ${why}`,
      reasons: {
        exists: (file) => `.specs/steering/${file} already exists (never overwritten — rename or delete it, then import again)`,
        template: (file) => `.specs/steering/${file} already exists — still the template spec_init wrote: delete it, then import again (never overwritten)`,
        duplicate: (file) => `another file of this import already became ${file}`,
        name: () => "its name has no usable characters (a-z, 0-9) for a steering file",
        "too-large": (file, max) => `over ${max} characters`,
        empty: () => "it holds no content",
        outside: () => "it points outside the project",
        unreadable: () => "not a readable file",
        own: () => "it is dev-spec's own rule file (written by `rules cursor`), not the project's steering",
      },
      wOthers: (list) => `not imported (not a steering file; a sub-folder imports by its own path): ${list}`,
      wMode: (from, mode) => `${from}: inclusion '${mode}' has no dev-spec equivalent — read as manual (a task brief lists it as available on request)`,
      wGlobs: (from, list) => `${from}: glob(s) holding both kinds of quotes left out of fileMatchPattern: ${list}`,
      wLimit: (n, max) => `${n} more file(s) not imported — one import takes at most ${max}; import the rest by path`,
      done: (tool, n, m) => `Imported ${tool} → ${n} steering file(s) in .specs/steering/` + (m ? `, ${m} skipped` : ""),
      line: (file, from, inclusion, patterns) => `  ${file} ← ${from} (${inclusion}${patterns ? ": " + patterns : ""})`,
      dryRun: "Dry run — nothing was written.",
      would: (tool, rel, slug, label, lang) => `Would import ${tool} ${rel} → feature '${slug}' [${label}] (${lang})`,
      wouldSteering: (tool, n, m) => `Would import ${tool} → ${n} steering file(s) in .specs/steering/` + (m ? `, ${m} skipped` : ""),
      counts: (c) => `  ${c.stories} story(ies), ${c.criteria} criterion(a), ${c.tasks} task(s), ${c.decisions} decision(s)`,
      previewFile: (file, chars, cut) => `  ${file} — ${chars} characters${cut ? " (preview cut)" : ""}`,
      jsonHint: "--json prints each file's content (a bounded preview).",
    },

    // spec_append_tasks / `dev-spec append-tasks` (converge). Markers, IDs and **Checkpoint:** stay English-stable.
    appendTasks: {
      heading: "Phase: Convergence",
      checkpoint: "the convergence tasks are done and verified — the spec and the code agree again.",
      noTasks: "Give at least one task: tasks = [{ text, requirements?, implements?, verify?, makesGreen?, expectFail?, size?, depends?, story?, parallel? }].",
      noText: (i) => `Task ${i}: text is required.`,
      badStory: (i, v) => `Task ${i}: story must be US<n> (e.g. US1) or shared (got '${v}').`,
      badPath: (i, p) => `Task ${i}: _Implements:_ paths must be relative to the project root, without '..' (got '${p}').`,
      badVerify: (i) => `Task ${i}: _Verify:_ must be a single-line command.`,
      placeholderVerify: (i, v) => `Task ${i}: '${v}' reads as a placeholder, not a command (a _Verify:_ in [brackets] is ignored) — give the real command (for a shell test, 'test …' instead of '[ … ]').`,
      unstorable: (i, marker) => `Task ${i}: its ${marker} would not read back from tasks.md as given — keep markers out of the task text, ',' and ';' out of paths, and '_ ' out of paths and commands.`,
      phantom: (list, file = "requirements.md") => `Unknown acceptance criteria (not in ${file}): ${list}. Nothing was written — fix the IDs or add the criteria first.`,
      badHeading: "heading must be one line of text.",
      constraintsHeading: (h) => `'${h}' holds the constraints every task respects, not tasks — pick a phase heading. Nothing was written.`,
      inactiveHeading: (h, track) => `'${h}' is the task section of the inactive ${track} track — re-add the track or pick another heading. Nothing was written.`,
      unsafe: (n) => `Couldn't append safely: ${n ? `task ${n} would not read back as written` : "existing tasks would change"} (an unclosed comment or code fence near the end of the phase?). Nothing was written.`,
      reapprove: (slug, file = "tasks.md") => `${file} changed after its approval — review the new tasks, then re-approve: /approve ${slug} tasks.`,
      appended: (heading, created, file = "tasks.md") => `Appended to ${file} → '${heading}'${created ? " (new phase)" : ""}:`,
      oneTaskPerCall: "append-tasks takes one --task per call — run it again for the next task (spec_append_tasks takes a list).",
      oneValue: (flag) => `append-tasks takes --${flag} once per call — ${flag === "verify" ? "join the checks into one command (a && b)" : "give a single value"}. Nothing was written.`,
      badSize: (i, v) => `Task ${i}: size must be one of XS, S, M, L, XL (got '${v}').`,
      badTestId: (i, v) => `Task ${i}: makesGreen takes planned test IDs (T-01, T-2 …) (got '${v}').`,
      phantomTests: (list) => `Unknown tests (not planned in test-plan.md): ${list}. Nothing was written — fix the T-IDs or plan the tests first.`,
      noTestPlan: (slug) => `makesGreen needs a test plan: .specs/${slug}/test-plan.md does not exist (add +tdd first). Nothing was written.`,
    },

    // task dependencies (`_Depends: 3, 5_`, English-stable) and execution waves: doctor task-deps, the "no task can
    // start" note (next_task / next_action / brief / complete_task), the early-tick warning, the brief's section,
    // spec_append_tasks `depends`, the CLI's next --waves lines. Task numbers and #n stay as written.
    taskDeps: {
      doctorOk: (n) => `${n} task(s) declare _Depends:_ — each names an active task, no cycle`,
      doctorFail: (list) => `${list} — fix the _Depends:_ markers in tasks.md (numbers of tasks in the same tasks.md: \`_Depends: 3, 5_\`)`,
      invalid: (n, tok) => `task ${n}: _Depends:_ '${tok}' is not a task number`,
      phantom: (n, d) => `task ${n} depends on #${d}, which no active task carries`,
      self: (n) => `task ${n} depends on itself`,
      cycle: (list) => `tasks waiting on each other (a cycle): ${list}`,
      roadmapBlocked: (list) => `no open task can start (task dependencies): ${list}`,
      waitLine: (n, deps) => `#${n} waits on ${deps}`,
      blocked: (list, slug) => `No open task can start — each waits on a dependency that is not done: ${list}. A cycle or a _Depends:_ naming no task never clears: fix the _Depends:_ markers in .specs/${slug}/tasks.md (/spec-doctor ${slug} → task-deps).`,
      tickedEarly: (n, list) => `Task ${n} was ticked while its dependencies ${list} are still open — recorded as asked (a tick records what happened); check that it didn't need their work, or complete them next.`,
      briefHeading: "## Depends on",
      briefStatus: { done: "done", open: "open", missing: "no such task" },
      briefOpenNote: "⚠ Some of them are still open — this task was planned to start after them: report NEEDS_CONTEXT if it needs their output.",
      badDepends: (i, v) => `Task ${i}: depends takes task numbers (3 or #3) (got '${v}').`,
      selfDepends: (i, n) => `Task ${i} is numbered ${n} here and would depend on itself. Nothing was written.`,
      phantomDepends: (i, list, first, last) => `Task ${i}: depends names no task: ${list} — give the number of an active task, or of a task of this call (numbered ${first === last ? first : first + "–" + last} here). Nothing was written.`,
      cycleDepends: (list) => `The dependencies would form a cycle: ${list}. Nothing was written.`,
      cliWaves: (n) => `Waves (${n}):`,
      cliWave: (k, list) => `  ${k}. ${list}`,
      cliNoWave: "  (no open task can start)",
      cliCycles: (list) => `  ⚠ cycle: ${list}`,
      cliBlocked: (list) => `  ⚠ blocked: ${list}`,
      cliSkipped: (list) => `  waiting: ${list}`,
    },

    // 1.42 (UX-02): a task served or ticked while the plan (the tasks approval — a change's change.md) is not approved yet: the
    // `planNote` of spec_next_task / spec_task_brief / spec_status (notApproved) and spec_complete_task (tickedEarly) — never a
    // refusal, never a bugfix's investigation task (it writes only bug.md, which the earlier approvals sign off).
    planGate: {
      notApproved: (slug, file) => `The plan (${file}) is not approved yet: this task is not to be implemented — show the plan to the user and ask for its approval (spec_next_action {name: "${slug}"} · ${DEV_SPEC} next-action ${slug} names the step).`,
      tickedEarly: (n, slug) => `Task ${n} was ticked before the plan was approved — show the plan to the user and ask for its approval before the next task (spec_next_action {name: "${slug}"} · ${DEV_SPEC} next-action ${slug} names the step).`,
    },

    // Change requests: spec_impact (diff vs the approved snapshot, --reopen) + next_action / doctor hints. Phase tokens,
    // IDs and file names stay English-stable.
    impact: {
      reopenTasks: "reopen applies to requirements, design, test-plan and eval-plan — a change to tasks.md is reviewed and re-approved; it reopens nothing.",
      // a change: ONE approved artifact (change.md, its plan — phase tasks) holds its criteria and its tasks
      changePhase: (phase, slug) => `'${slug}' is a change: its criteria and its tasks are one file, change.md, approved as the plan (phase tasks) — there is no ${phase} phase. spec_impact {name: "${slug}"} (phase tasks, the default) diffs both: the criteria by ID, the tasks by number.`,
      // --phase test-plan: a REMOVED planned test — its tasks still name its T-ID in _Makes green:_.
      retireTests: {
        retireHint: (list, slug, phase, offer) => `Removed tests still made green by tasks — ${list}: don't redo those tasks; drop the T-ID from their _Makes green:_ or point it at the test that replaces it.` +
          (offer ? ` --reopen records the change request without unticking them (${DEV_SPEC} impact ${slug} --phase ${phase} --reopen).` : ""),
        retireNote: (list) => `Removed tests are not redone — still named in _Makes green:_: ${list}: drop the T-ID from those tasks, or point it at the test that replaces it.`,
        recordedRetire: (n, list, slug, phase) => `Change request #${n} recorded — nothing unticked: a removed test's tasks are not redone. Still named in _Makes green:_: ${list}: drop the T-ID from those tasks, or point it at the test that replaces it; then re-approve: /approve ${slug} ${phase}.`,
      },
      missing: (file, slug) => `${file} not found for '${slug}' — nothing to compare.`,
      neverApproved: (phase, slug) => `'${phase}' was never approved for '${slug}' — there is no approved version to compare with. Approve it first: /approve ${slug} ${phase}.`,
      fingerprintOnly: (phase, slug) => `This approval predates the change history: only its fingerprint was recorded, so what changed can't be listed. Re-approve to start the history: /approve ${slug} ${phase}.`,
      noFingerprint: (phase, slug) => `This approval predates content fingerprints: nothing about the approved version was recorded, so neither whether nor what it changed can be told (a file date proves nothing — a clone or copy resets it). Re-approve to start tracking it: /approve ${slug} ${phase}.`,
      reopenNeedsSnapshot: (phase) => `Nothing was reopened: without a snapshot of the approved '${phase}' the affected tasks can't be determined.`,
      nothingNew: "Nothing new since the last reopen against this approval — nothing was changed.",
      nothingToReopen: (changed) => (changed ? "Nothing to reopen: the edit changed no criterion or section (only text outside them) — nothing was changed."
        : "Nothing changed since the approval — nothing to reopen."),
      designFingerprintOnly: (slug) => `design.md changed since the approval too, but this approval kept no snapshot of it (only its fingerprint), so what changed there can't be listed. Re-approve to start its history: /approve ${slug} design.`,
      reopenDesignUnknown: "Nothing was reopened: design.md changed, but without a snapshot of it as approved the affected tasks can't be determined.",
      reopened: (list, slug, phase) => `Reopened ${list}: unticked, their evidence marked stale — redo them with fresh evidence, then re-approve: /approve ${slug} ${phase}.`,
      retireItem: (id, tasks, tests) => `${id} → ${[tasks.length ? "tasks " + tasks.join(", ") : "", tests.length ? "tests " + tests.join(", ") : ""].filter(Boolean).join(" · ")}`,
      retireHint: (list, slug, phase, offer) => `Removed criteria still cited — ${list}: don't redo those tasks; delete them (and the test rows) or point them at the criterion that replaces it.` +
        (offer ? ` --reopen records the change request without unticking them (${DEV_SPEC} impact ${slug} --phase ${phase} --reopen).` : ""),
      retireNote: (list) => `Removed criteria are not redone — still cited: ${list}: delete those tasks and test rows, or point them at the criterion that replaces it.`,
      recordedRetire: (n, list, slug, phase) => `Change request #${n} recorded — nothing unticked: a removed criterion's tasks are not redone. Still cited: ${list}: delete those tasks and test rows, or point them at the criterion that replaces it; then re-approve: /approve ${slug} ${phase}.`,
      recordedOnly: (n, slug, phase) => `Change request #${n} recorded — no done task was affected. Review it, then re-approve: /approve ${slug} ${phase}.`,
      reopenHint: (slug, phase) => `To untick the affected done tasks and mark their evidence stale: ${DEV_SPEC} impact ${slug} --phase ${phase} --reopen (spec_impact {reopen: true}).`,
      nextHint: (slug, phases) => `First see what the edit touches with spec_impact (${phases.map((p) => `${DEV_SPEC} impact ${slug} --phase ${p}`).join(" · ")}).`,
      doctorChanged: (list, slug, phases) => `changed after their approval: ${list} — see what the edit touches with spec_impact (${phases.map((p) => `${DEV_SPEC} impact ${slug} --phase ${p}`).join(" · ")}), then re-approve`,
      doctorChangedPlain: (list, slug) => `changed after their approval: ${list} — re-review, then re-approve (/approve ${slug} <phase>)`,
      staleNote: (n, slug, runnable) => `Task ${n}: its evidence predates a spec change (spec_impact reopened it) — it stays unverified until ` +
        (runnable ? `a new passing run is recorded: ${DEV_SPEC} done ${slug} ${n} --run` : "new evidence is recorded."),
      head: (slug, phase, date, snap) => `Impact: ${slug} · ${phase} — against the approval of ${date} (${snap})`,
      headFp: (slug, phase, changed) => `Impact: ${slug} · ${phase} — fingerprint only: ${changed ? "changed since the approval" : "unchanged since the approval"}`,
      headNone: (slug, phase, changed) => `Impact: ${slug} · ${phase} — no fingerprint recorded: ${changed ? "changed since the approval (a file added after it)" : "whether it changed can't be told"}`,
      noChanges: "no changes since the approval",
      noStructural: "edited, but no criterion, section or task changed (only text outside them)",
      affected: "Affected:",
      tasksLabel: "tasks",
      testsLabel: "tests",
      designLabel: "design",
      idsLabel: "IDs",
      none: "none",
      change: { added: "added", modified: "modified", removed: "removed" },
      verified: "verified",
      nothingToVerify: "nothing to verify (no _Verify:_ command, nothing recorded)",
      staleSpec: "the spec changed since this evidence; spec_impact reopened the task",
      uncovered: (list) => `new, no task cites them yet: ${list}`,
      // roles: the roles that haven't signed the changed content yet (meta.approvalRoles) — each signs again, the first named.
      reReview: (slug, phase, roles) => `review the change, then re-approve: /approve ${slug} ${phase}` + (roles && roles.length ? ` --role ${roles[0]} (each role signs the new content: ${roles.join(", ")})` : ""),
    },
    // spec_metrics + the retrospective (retro.md). Durations use the same units everywhere (m/h/d).
    metrics: {
      writeNeedsName: "write needs a feature name — the retrospective is per feature (spec_metrics {name, write: true} / " + DEV_SPEC + " metrics <feature> --write).",
      retroWritten: (p) => `Retrospective → ${p} (pre-filled with the metrics — the rest is yours to write).`,
      retroExists: (p) => `${p} already exists — left untouched (a retrospective is never overwritten).`,
      unknown: "unknown",
      source: { approval: "approximate: from the earliest approval", filesystem: "approximate: from the folder's date" },
      phase: { classification: "classification", requirements: "requirements", design: "design", "test-plan": "test plan", "eval-plan": "eval plan", tests: "tests", tasks: "tasks", execution: "execution", complete: "complete", finished: "finished" },
      head: (slug, tracks, created, approx) => `Metrics: ${slug} [${tracks}] — created ${created}${approx ? ` (${approx})` : ""}`,
      leadTimes: (list) => `  lead time from creation: ${list}`,
      noLeadTimes: "  lead time from creation: nothing approved yet",
      // 1.46 (TRUST T2) the execution time — the tasks approval to the finish, each feature's own duration (the project's: its median)
      execution: (d, approx) => `  execution: ${d} from the tasks approval to finished${approx ? " (approximate)" : ""}`,
      medianExecution: (d) => `  median execution time: ${d} from the tasks approval to finished`,
      rework: (total, n, list, forced) => `  approvals: ${total} · rework: ${n}${list ? ` (${list})` : ""} · forced: ${forced}`,
      reworkUnknown: (forced) => `  rework: unknown (approvals made before the change history) · forced: ${forced}`,
      reworkPartial: (total, n, list, forced, legacy) => `  approvals: ${total} · rework: at least ${n}${list ? ` (${list})` : ""} · forced: ${forced} — rework unknown for ${legacy} (approved before the change history)`,
      changes: (n, reopened) => `  change requests: ${n} · reopened tasks: ${reopened}`,
      evidence: (rate, pass, runs) => `  evidence: ${rate}% of runs passing (${pass}/${runs})`,
      noRuns: "  evidence: no recorded runs",
      tasks: (done, total, clar) => `  tasks: ${done}/${total} · open clarification markers: ${clar}`,
      // 1.45 (TRUST T1) the first pass — the review rounds each ticked task's ledger STATES (`Task N: review rounds R`), never inferred
      review: (first, tasks, rate, perTask, unstated) => `  first pass: ${first} of ${tasks} reviewed task(s) (${rate}%) · ${perTask} fix round(s) per task — as the controller's ledger states it${unstated ? `; ${unstated} not stated` : ""}`,
      noReview: (unstated) => `  first pass: no data — ${unstated ? `${unstated} ticked task(s) with a brief did not state their review rounds` : "no ticked task's ledger states its review rounds"} (\`Task N: review rounds R\` before the tick)`,
      reviewTotals: (first, tasks, rate, perTask, unstated) => `  first pass: ${first} of ${tasks} reviewed task(s) (${rate}%) · ${perTask} fix round(s) per task — as the ledgers state it${unstated ? `; ${unstated} not stated` : ""}`,
      noReviewTotals: (unstated) => `  first pass: no data${unstated ? ` — ${unstated} ticked task(s) did not state their review rounds` : ""}`,
      // 1.45 (TRUST T3) reverts after a finish — read from git by the CLI only; git's own `This reverts commit` line and the state files
      revertsNote: "Reverts after a finish are read from git — by the CLI only: " + DEV_SPEC + " metrics",
      revertsRate: (k, n, pct, ref, atLeast) => `  reverts on ${ref} (git): ${atLeast ? "at least " : ""}${k} of ${n} finish(es) taken away by a revert (${pct}%)`,
      revertsTaken: (list) => `    taken away: ${list}`,
      finishedAgain: "finished again",
      revertsTouchedProject: (list) => `    still finished, but a revert after the finish changed their files: ${list}`,
      revertsNone: (ref) => `  reverts after its finish: none changed its files (${ref}, git)`,
      revertsTouched: (n, list, ref) => `  reverts after its finish (${ref}, git): ${list} — changed ${n} of its files`,
      revertsUnread: { "no-repo": "Reverts after a finish: not read — not a git repository.", git: "Reverts after a finish: not read — git could not read this repository's history.",
        partial: "Reverts after a finish: not read — this is a partial clone: reading its history could fetch from the network." },
      revertsNoState: (ref) => `  reverts on ${ref} (git): no data — no finished feature's .state.json is committed and no revert read took a finish away`,
      revertsShallow: "    a shallow clone: reverts older than its history are not read",
      revertsTruncated: (n) => `    ${n} state file(s) a revert touched not read (the bound)`,
      noFeatures: (dir) => `No features yet under ${dir}`,
      projectHead: (n) => `Metrics — ${n} feature(s)`,
      row: (created, complete, rework, forced, changes, pass, tasks) => [created ? `created ${created}` : null, `complete ${complete}`, `rework ${rework}`,
        `forced ${forced}`, `changes ${changes}`, `pass ${pass}`, tasks ? `tasks ${tasks}` : null].filter(Boolean).join(" · "),
      avg: "average",
      median: "median",
      medianLeads: (list) => `  median lead time: ${list}`,
      totals: (done, total, pass, runs, changes, reopened) => `  total: tasks ${done}/${total} · ${runs ? `evidence ${pass} of ${runs} run(s) passing` : "no recorded runs"} · change requests ${changes} · reopened tasks ${reopened}`,
      // 1.41 the lessons (decisions.md's _Kind: lesson_ entries) — the cause codes stay English
      lessonsLine: (total, open, by) => `  lessons: ${total} (${open} open)${by ? " — " + by : ""}`,
      lessonsUnread: (list) => `  lessons whose cause reads as none of the five codes (a hand edit?): ${list}`,
      lessonsTruncated: (n) => `  lessons: ${n} feature folder(s) past the first 1000 not read`,
      lessonsRepeated: (cause, target, features, n) => `  repeated: ${cause} → ${target} — ${n} lessons in ${features}`,
      // 1.42 the plugin subagents' cost (spec_metrics' project `agents`): counts from their Claude Code transcripts, never a time
      agentsHead: (n) => `  subagents (the plugin's agents, counted from their Claude Code transcripts — no time): ${n} ${n === 1 ? "dispatch" : "dispatches"}`,
      agentsRole: (role, n, turns, tin, tout, cached, partial) => `    ${role}  ${n} ${n === 1 ? "dispatch" : "dispatches"} · ${turns} turns · tokens in ${tin}, out ${tout}, cache read ${cached}${partial ? ` — ${partial} read only in part: a lower bound` : ""}`,
      retroText: {
        title: (f) => `# Retrospective: ${f}`,
        intro: (date) => `> Generated by dev-spec on ${date} from .state.json, .history/ and the artifacts. The numbers are derived locally; the rest is yours to write. Nothing here is applied automatically.`,
        metrics: "## Metrics",
        header: "| Metric | Value |",
        created: "Created",
        approximate: "approximate",
        unknown: "unknown",
        lead: (ph) => `Lead time → ${ph}`,
        execution: "Execution (tasks approval → finished)", // 1.46 TRUST T2
        rework: "Rework (re-approvals)",
        reworkUnknown: "unknown — the approvals predate the change history",
        reworkPartial: (value, legacy) => `at least ${value} — unknown for ${legacy} (approved before the change history)`,
        forced: "Forced approvals",
        changes: "Change requests",
        reopened: (n) => `${n} task(s) reopened`,
        passRate: "Evidence pass rate",
        runs: (rate, pass, runs) => `${rate}% (${pass}/${runs} runs)`,
        noRuns: "no recorded runs",
        tasks: "Tasks",
        tasksValue: (done, total) => `${done}/${total} done`,
        clar: "Open clarification markers",
        well: "## What went well",
        hurt: "## What hurt",
        signals: (list) => `<!-- Signals from the metrics: ${list}. -->`,
        sigRework: (ph, n) => `'${ph}' approved ${n} time(s)`,
        sigForced: (n) => `${n} approval(s) forced over failing checks`,
        sigReopened: (n) => `${n} task(s) reopened by change requests`,
        sigPass: (rate) => `only ${rate}% of verification runs passed`,
        sigClar: (n) => `${n} clarification marker(s) still open`,
        sigLessons: (n, open) => `${n} lesson(s) from the reviews, ${open} open`,
        // 1.41: one line per lesson under the amendments heading — its cause, target, rule and state
        lessonLine: (x) => `- ${x.id} (${x.cause || "?"}${x.target ? " → " + x.target : ""}): ${x.text} — ${x.closedBy ? "closed by " + x.closedBy : "open"}`,
        amend: "## Proposed steering or constitution amendments",
        amendNote: "<!-- For human approval — never applied automatically. Name the file (.specs/steering/constitution.md, tech.md, …), the exact change and why. -->",
        followUps: "## Follow-ups",
        followUpsNote: "<!-- Candidate backlog items — add the ones you accept with spec_roadmap_edit {kind: \"backlog\"} (dev-spec backlog add \"<name>\" \"<note>\"). -->",
      },
      // retro.md: the one layout (i18n.js renderRetro, linked) with this language's retroText and phase names
      retro: (m, fmt) => renderRetro(MSG.en.metrics.retroText, MSG.en.metrics.phase, m, fmt),
    },

    // Deep traceability (trace_check warnings, doctor secondary-trace / tests-in-code, finish, hook). Never blocking.
    deepTrace: {
      kinds: {
        uncoveredEdgeCases: "edge cases (EC) that no task or test covers",
        uncoveredNfr: "non-functional requirements (NFR) that no task or test covers",
        uncoveredSuccessCriteria: "success criteria (SC) that no test or quickstart step checks",
        phantomSecondary: "tasks / test plan cite unknown EC/NFR/SC IDs (typos?)",
        untracedCriteria: "criteria with a modal verb but no ID of their own (by line) — no task or test can trace them: number each one US-<story>.AC-<n>",
        inactiveAcs: "ACs under the heading of a track that is off (or a missing track pack) — not required, not traced: add the track back, or move them out of that section if they are core criteria",
        // 1.42 (B142-01): no force advice — a forced test-plan approval never clears the gap (doctor's traceability and finish still
        // block on it), and naming force beside "uncovered" invited forcing
        justifiedTestGaps: "ACs the test plan names only in a note (Gaps / Out of Scope), never in a test row — still uncovered: add a test row for each (to change or remove the AC: /spec-change)",
        plannedNotInCode: "planned tests that no test file names (put the T-ID in the test name)",
        inCodeNotInPlan: "T-IDs in test code that no feature's test plan lists",
        unresolvedImplGlobs: "_Implements:_ globs not fully resolved (the file walk stopped at its cap before a match — not counted as missing)",
      },
      secondaryOk: (n) => `all ${n} EC/NFR/SC IDs covered`,
      testsInCodeOk: (n) => `every planned T-ID made green by a done task is named in a test file (${n})`,
      testsInCodeMissing: (list) => `made green by done tasks, but no test file names them: ${list} — put the T-ID in a test's name (test("T-01 …"), def test_T01_…) in a test file (a tests/ folder, *.test.*, *_test.* …), in the file the plan's File column names when it names one; a check run outside test code (a load script, an eval set) names its non-code artifact in the File column instead (load-test.md, evals/golden.json) and is not expected in a test file`,
      truncated: "the test-file scan stopped at its cap — some files were not read",
      codeSummary: (found, planned, scanned, truncated, outside) => `  tests in code: ${found}/${planned} planned T-ID(s) named in ${scanned} test file(s)` + (outside ? ` · checked outside test code (the File column names a non-code artifact): ${outside}` : "") + (truncated ? " (scan truncated at its cap)" : ""),
      warningsHead: "Warnings (not blocking):",
    },

    // Living catalog (.specs/SPECS.md) chrome. IDs, `_Supersedes:_` and the AUTO-GENERATED marker stay English-stable.
    catalog: {
      title: (proj) => `Spec catalog — ${proj}`,
      autogen: "AUTO-GENERATED by dev-spec — do not edit by hand. Regenerate: spec_export {format: \"catalog\", write: true} (dev-spec catalog --write).",
      intro: "What the system does today: every acceptance criterion, grouped by feature. A criterion replaced by a later feature that has shipped (_Supersedes:_) is struck through and names the criterion that replaces it; one a feature still in progress plans to replace is marked \"to be superseded\" and still counts.",
      totals: (f, acs, current, sup, pending) => `**${f} feature(s) · ${acs} acceptance criteria — ${current} current${pending ? ` (${pending} to be superseded)` : ""}, ${sup} superseded**`,
      status: { active: "in progress", complete: "complete", finished: "finished", archived: "archived" },
      finishedOn: (d) => `finished ${d}`,
      archivedOn: (d) => `archived ${d}`,
      supersededBy: (list) => `superseded by ${list}`,
      toBeSupersededBy: (list) => `to be superseded by ${list} (not shipped yet)`,
      supersedes: (list) => `supersedes ${list}`,
      template: "template — not written yet",
      noAcs: "No acceptance criteria yet.",
      noFeatures: "No features yet.",
      cliWrote: (file, f, acs, sup) => `✎ wrote ${file}  (${f} feature(s), ${acs} AC(s), ${sup} superseded)`,
    },
    // `_Supersedes:_` references trace_check can't resolve — warnings, never an AC gap (reason codes stay English).
    supersedes: {
      phantom: (ref, reason, by) => `_Supersedes:_ ${ref}${by ? ` (on ${by})` : ""} — ${reason}`,
      renamed: (list) => `_Supersedes:_ references to it now use the new name, in: ${list}`,
      reason: { "bad-ref": "not <feature>/US-n.AC-m", "unknown-feature": "no such feature (active or archived)", "unknown-ac": "that feature has no such AC", self: "a feature can't supersede its own AC", unterminated: "the marker is never closed — end it with an underscore: _Supersedes: <feature>/US-n.AC-m_" },
    },
    restore: {
      notArchived: (slug) => `Nothing is archived as '${slug}' (.specs/_archive/${slug}/ not found).`,
      activeExists: (slug) => `'${slug}' is already an active feature — rename it first (${DEV_SPEC} feature rename ${slug} "<new name>"), then restore the archived one.`,
      done: (slug) => `Restored '${slug}' from .specs/_archive/ ✓`,
      noRecord: "It was archived before archive recorded its roadmap entry — re-declare its dependencies with spec_roadmap_edit {kind: \"depend\"} if it had any.",
      skipDependsOn: (d, reason) => `its dependency '${d}' (${reason})`,
      skipDependent: (k, reason) => `'${k}', which depended on it (${reason})`,
      skipRecord: (field, reason) => `the archive record's ${field} (${reason})`,
      skipped: (list) => `Not restored: ${list}.`,
      reason: { gone: "no longer exists", archived: "archived too — restoring it puts the link back", cycle: "would close a dependency cycle", invalid: "unexpected shape — left out" },
      renamedRecords: (list) => `archive records updated to the new name (restore puts their dependencies back): ${list}`,
      prunedDependents: (list) => `its dependents' links to it left the roadmap: ${list} (recorded — restore puts them back)`,
      prunedIncomplete: (slug, pct, list) => `'${slug}' was not complete (${pct}%), yet ${list} depended on it: the roadmap no longer shows them blocked by it — restore it, or re-declare the dependency with spec_roadmap_edit {kind: "depend"}, if they still need that work`,
    },
    drift: {
      none: "No finished feature has a drift baseline yet — spec_finish {write: true} (" + DEV_SPEC + " finish <feature> --write) records one when a feature is ready to finish.",
      clean: (f, n, d, archived) => `  ✓ ${f}${archived ? " (archived)" : ""}: ${n} implementing file(s) unchanged since finish (${d})`,
      drifted: (f, n, total, d, archived) => `  ⚠ ${f}${archived ? " (archived)" : ""}: ${n} of ${total} implementing file(s) changed since finish (${d})`,
      changed: (list) => `      changed: ${list}`,
      missing: (list) => `      missing: ${list}`,
      nowPresent: (list) => `      now present (missing at finish): ${list}`,
      reopened: (list) => `  · reopened since finish (tasks open again — checked once finished again): ${list}`,
      unbaselined: (list) => `  · no finish baseline yet: ${list}`,
      stale: (f, d, why, archived) => `  ↻ ${f}${archived ? " (archived)" : ""}: changed since finish (${d}) — ${why}; its baseline no longer covers it: ${archived ? `restore it (${DEV_SPEC} feature restore ${f}), finish it again (${DEV_SPEC} finish ${f} --write), then archive it again` : `finish it again (${DEV_SPEC} finish ${f} --write)`}`,
      staleWhy: {
        changeRequests: (list) => `change request ${list}`,
        approvals: (list) => `re-approved: ${list}`,
        newFiles: (n, list) => `${n} implementing file(s) not in the baseline: ${list}`,
      },
      hookLine: (f, n) => `  ⚠ ${f}: ${n} implementing file(s) changed since finish — run ${DEV_SPEC} drift ${f}`,
      baselineRecorded: (n, missing) => `Drift baseline recorded: ${n} implementing file(s)${missing ? ` (${missing} missing)` : ""} — ${DEV_SPEC} drift shows what changes after this finish.`,
      baselineReplaced: (n, day, list) => `Replaced the baseline of ${day}, in which ${n} file(s) had drifted: ${list} — the new baseline accepts them as they are now.`,
    },

    // Guard mode (hooks/guard-hook.js, PreToolUse · spec_init {guard} · `dev-spec init --guard on|off`).
    guardMode: {
      ask: (pending, stale) => "dev-spec guard: no approved tasks cover code changes right now — approve a feature's tasks (spec_approve) or confirm to proceed." +
        (pending ? ` Features with tasks awaiting approval: ${pending}.` : "") +
        (stale ? ` Tasks changed after their approval (review, then re-approve the tasks phase): ${stale}.` : "") + " (Guard mode is on — " + DEV_SPEC + " init --guard off disables it.)",
      noAnswer: (s) => (s ? `dev-spec guard: this change could not be checked in time (no answer within ${s} s)` : "dev-spec guard: this change could not be checked (the guard failed)") + " — confirm to proceed, or make it in smaller steps. (Guard mode is on — " + DEV_SPEC + " init --guard off disables it.)",
      forced: (list) => `dev-spec guard: code changes are covered only by a FORCED tasks approval (${list}) — its checks were failing when it was approved.`,
      on: "Guard mode ON — Write/Edit on code files outside .specs/ asks for confirmation while no feature has approved, unfinished tasks (roadmap.json meta.guard). Test files are allowed while a feature's test plan is approved and the feature is unfinished (Phase 4 writes the failing tests before the tasks gate), and every code file while a spike is under way (its prototype).",
      off: "Guard mode OFF — code edits are not gated.",
      badValue: (v) => `--guard takes on, off, scope or tests (got '${v}').`,
    },
    // the human approval guard (hooks/approval-hook.js, PreToolUse · roadmap.json meta.approvalGuard off|ask|deny ·
    // spec_init {approvalGuard} · `dev-spec init --approval-guard`). `ask` is read by the USER (the permission prompt), `deny` by
    // the AGENT (+ `denyUser`, the line the user sees). The "dev-spec approval guard" prefix stays English, like "dev-spec guard".
    approvalGuard: {
      on: {
        ask: "Approval guard ASK — an agent's approval (spec_approve / dev-spec approve, a feature removal, lowering this guard) asks you first (roadmap.json meta.approvalGuard). Claude Code shows that prompt in auto mode too; only its bypass-permissions mode may skip it — 'deny' holds in every mode.",
        deny: "Approval guard DENY — an agent's approval (spec_approve / dev-spec approve, a feature removal, lowering this guard) is refused: you approve in your own terminal, or in Claude Code with the ! prefix (roadmap.json meta.approvalGuard).",
      },
      off: "Approval guard OFF — an agent's approval calls are not gated (roadmap.json meta.approvalGuard).",
      badValue: (v) => `--approval-guard takes off, ask or deny (got '${v}').`,
      // level "deny": a form the guard can't read is asked about, never refused outright (it may be no approval at all)
      ask: (list, force, level, held) => `dev-spec approval guard: the agent wants to ${list}.` + (force ? " ⚠ FORCE: the phase's checks are bypassed — a failing gate would be recorded as approved anyway." : "") +
        " Approvals are yours — allow this only if you approve it yourself." + (level === "deny"
          ? " (meta.approvalGuard: deny — the guard can't read this command, so it asks you instead of refusing it.)" + (held ? " " + held : "")
          : (held ? " " + held : " (meta.approvalGuard: ask — " + DEV_SPEC + " init --approval-guard deny refuses agent approvals outright.)")),
      // command: the line the human runs, or null (a change with no dev-spec command — a shell write of roadmap.json)
      deny: (list, command, held) => `dev-spec approval guard: refused — approvals are the human's, and an agent may not ${list}. ` +
        (command ? `Stop and ask the user to run it themselves, in their own terminal or in Claude Code with the ! prefix (it runs as the user, not as your tool call): ${command}` : "Stop and ask the user to make that change themselves, in their own editor or terminal") +
        " — then wait for them. Do not retry it by another route (the MCP tool, the CLI, a script or an edit of .specs/ files)." + (held ? " " + held : " (meta.approvalGuard: deny.)"),
      denyUser: (list, command) => `dev-spec approval guard refused an agent's request to ${list}.` + (command ? ` To approve it yourself: ${command}` : " Make that change yourself if you want it."),
      // the MCP server's refusal (a client outside Claude Code, without elicitation): the plain command, no `!`
      denyMcp: (list, command, held) => `dev-spec approval guard: refused — approvals are the human's, and an agent may not ${list}. ` +
        (command ? `Stop and ask the user to run it themselves, in their own terminal: ${command}` : "Stop and ask the user to make that change themselves, in their own editor or terminal") +
        " — then wait for them. Do not retry it by another route (the MCP tool, the CLI, a script or an edit of .specs/ files)." + (held ? " " + held : " (meta.approvalGuard: deny.)"),
      // (1.45.1) the MCP server's refusal at `ask` where the plugin's approval hook cannot run (its host left the plugin's
      // ${CLAUDE_PROJECT_DIR} unexpanded — Claude Desktop) and the client offers no elicitation: nobody can ask the user
      askNoHook: (list, command, held) => `dev-spec approval guard: refused — approvals are the human's, and nobody can ask the user here: the plugin's approval hook runs only in Claude Code, and this MCP client offers no elicitation. An agent may not ${list} here. ` +
        (command ? `Stop and ask the user to run it themselves, in their own terminal: ${command}` : "Stop and ask the user to make that change themselves, in their own editor or terminal") +
        " — then wait for them. Do not retry it by another route (the MCP tool, the CLI, a script or an edit of .specs/ files)." + (held ? " " + held : " (meta.approvalGuard: ask.)"),
      // 1.46 the guards' floor (S1): the reason's closing parenthesis when the repository's record is what holds the level
      // (1.65.1) the closing when no project read has the guard on and the hook asks for a folder it could not read (opts.unread)
      folderUnread: "(The guard is off here: it asks only because this call names a folder it could not read — one given through a variable or a substitution, for example. With the full path written out, the folder is read, and nothing is asked when its guard is off.)",
      held: (level, tracked) => `(meta.approvalGuard: ${level} — held by this repository's record, .git/.specs/roadmap.json; this checkout's .specs/roadmap.json says ${tracked}.)`,
      // 1.46 (AUTO) a deny's closing clause when the approval hook RAISED the level from ask (the user's `--autopilot away` grant — the
      // hook says so, opts.away): what the guard is, why it refused, what lifts it. held: the record's clause for that ask (S1), or null.
      awayRaised: (held) => `${held || "(meta.approvalGuard: ask.)"} Refused as at deny because the user granted dev-spec's autopilot in away mode for this session — any message from the user ends it, and the guard asks again.`,
      // (S4) init's note when its setting lowered the record too, or could not be recorded there
      recordLowered: "Lowered in this repository's record too (.git/.specs/roadmap.json) — each clone keeps its own.",
      recordFailed: (why) => `Not recorded in this repository's guard record (.git/.specs/roadmap.json): ${why}. The guards act on the stricter of it and .specs/roadmap.json — spec_doctor says what each holds.`,
      recordWhy: {
        notFolder: "its .specs is no plain folder (a link, a junction or a file)",
        unreadable: "its roadmap.json is no regular file or can't be read",
        busy: "its lock stayed busy — run the same init again",
        error: (detail) => `the write failed (${detail})`,
        lockBusy: "its lock stayed busy", // a revocation's busy (init's own says to run the same init again)
        // (1.46 R1-RAT-02) a revocation never rewrites a record it can't read whole
        unparsed: "it can't be read as this version's record (a hand edit, or another version's) — left as it was; spec_doctor, run in the project whose entry can't be read, names the init line that rewrites it",
        // (1.46.1) the common dir a .git file / commondir names holds a project's .specs/, never written as a record
        notRecord: (dir) => `${dir} holds a dev-spec project's files (a steering folder, a feature, a generated ROADMAP.md) or a roadmap.json that is no guard record — nothing written over it. If that is this repository's own record folder, remove by hand what doesn't belong there (a roadmap.json edited by hand included) and run the same command again; otherwise check the .git file or the commondir that leads there`,
      },
      revocationNotKept: (why, cmd) => `This revocation is not kept in this repository's guard record (.git/.specs/roadmap.json): ${why}. A .state.json restored from before it would bring the approval back — once the record can be written, run ${cmd} (it records the revocations .state.json holds).`,
      // (1.46 R1-RAT-04) doctor's guard-floor: a reading's raise the record could not take (its lock held past every reading, a write error)
      recordNotSeen: (why) => `What this checkout's .specs/roadmap.json sets is not in this repository's guard record (.git/.specs/roadmap.json): ${why}. Until it is, a .specs/roadmap.json restored from an older commit can lower the guards — every dev-spec reading tries again.`,
    },
    // 1.45 the read-only review (hooks/readonly-hook.js: SubagentStart / SubagentStop of spec-reviewer and spec-verifier, PostToolUse
    // Agent, the UserPromptSubmit catch-up) — what git sees in the repository at the review's start and at its stop. `VOID —`,
    // `UNCHECKED` and `Cause:` stay English in every language (markers, as DONE / BLOCKED); the agents, ids, HEADs and paths come as
    // they are. blockReason is read by the reviewer (sent back once), userNote by the user, controller* by the controller.
    readOnly: {
      blockReason: (agent, changes) => `dev-spec read-only check: this review is VOID — the repository changed while you ran: ${changes}. A ${agent} never writes, not even to undo a change. Run nothing and write nothing more. Reply with exactly two lines: \`VOID — the repository changed during this review: ${changes}\` and \`Cause: <the command you ran that changed it, or: none that I know of>\`.`,
      userNote: (agent, changes) => `dev-spec: the repository changed while ${agent} was reviewing (${changes}) — that review is void.`,
      // (head null: the note names no path — a missing record, a refused folder, a stop that could not read —: no restore advice)
      controllerVoid: (agent, id, head, changes) => `dev-spec read-only check: the ${agent} review (agent ${id}) is VOID — the repository changed while it ran: ${changes}. Don't use its verdict or its findings. ` + (head == null
        ? `Dispatch a fresh ${agent}; the same voiding the next review too → stop and ask the user.`
        : `If its reply names the command that wrote, put those paths back as they were when it started (HEAD ${head}) — a path that was already modified, or untracked, then can't be restored from git: ask the user; if the change may be someone else's (an editor, another session), ask the user first. Then dispatch a fresh ${agent}. The same paths voiding the next review too → stop and ask the user.`),
      controllerUnchecked: (agent, id, why) => `dev-spec read-only check: the ${agent} review (agent ${id}) is UNCHECKED — ${why}. It may be used; say at the next checkpoint that it was not checked.`,
      // the note's bound: the reviews past the first ones it names, counted — {list}: "<agent> <id> (VOID | UNCHECKED)", comma-joined
      moreReviews: (n, list) => `dev-spec read-only check: ${n} more review(s) of this session were void or unchecked: ${list}. Treat each as above — a void review is not used: dispatch it again.`,
      why: {
        slow: (s) => `git status took over ${s} s when it started (core.fsmonitor / core.untrackedCache speed git status up)`,
        noStart: "no fingerprint was taken when it started",
        noRecord: "the record of its start is missing (removed, or its start never ran)",
        // the record folder the hook refused (on POSIX another user's; a link or a file) — so nobody wrote: the folder is the cause
        folder: (p) => `its record folder ${p} is no folder of yours (another user's, a link or a file): nothing can be checked until it is removed`,
        stopUnfinished: "the check at its stop did not finish",
        gitFailed: (code) => `git failed (${code})`,
        gone: "the work tree it started in is gone",
      },
      // one per kind of difference; a note lists at most 10, then `more`
      change: {
        head: (a, b) => `HEAD ${a} → ${b}`,
        branch: (a, b) => `branch ${a} → ${b}`,
        changed: (p) => `${p} (changed)`,
        again: (p) => `${p} (changed again — it was already modified)`,
        added: (p) => `${p} (new, untracked)`,
        gone: (p) => `${p} (untracked file gone)`,
        edited: (p) => `${p} (untracked file changed)`, // 1.46 RU: an untracked file of the start, its bytes changed
        clean: (p) => `${p} (now as in HEAD)`,
        git: (p) => `${p} (git's own file)`,
        unreadable: (why) => `the repository could not be read at its stop (${why}); it could at its start`,
        more: (n) => `and ${n} more`,
      },
    },
    // 1.54 the after-check (hooks/after-hook.js + engine/after.js): a Bash / PowerShell / other MCP server's call of a guarded session
    // changed the spec state's guarded files (the approvals, the guards' settings, observed evidence, dev-guardian's baseline) and nothing
    // that may change them did it. blockReason is read by the agent (level "ask" | "deny" — the project's approval guard), userNote by the
    // user ({cmds}: the terminal commands that put the agent's version of each undone file back). Paths come as they are.
    afterCheck: {
      blockReason: (level, list, anyUndone) => `dev-spec after-check: this call changed the spec state's guarded files ${level === "deny" ? "that the approval guard (deny) lets only the user change" : "without the approval guard asking the user"}: ${list}. ${anyUndone ? "What could be undone was put back; the user decides on the change." : "Nothing was undone; the user decides on the change."} Don't act on that change and run nothing more toward it — tell the user what changed. ${level === "deny"
        ? "Never make it another way: only the user can make it."
        : "To make the change, ask the user: they make it, or approve it when you make it again with a plain command naming the file (the approval guard asks them)."}`,
      userNote: (list, cmds) => `dev-spec after-check: a call changed the spec state's guarded files without your approval: ${list}.` + (cmds.length ? ` To keep the agent's version instead, run in a terminal (its copy is kept until 24 hours after this session's last check): ${cmds.map((c) => "`" + c + "`").join(" · ")}` : ""),
      line: {
        undone: (p) => `${p} (put back as it was)`,
        removed: (p) => `${p} (new: removed)`,
        back: (p) => `${p} (deleted: put back — the folder's other files were not; git can restore the ones it tracks)`,
        restored: (p) => `${p} (deleted: put back)`,
        git: (p) => `${p} (git also moved in this call: left in place)`,
        overlap: (p) => `${p} (an approved call ran at the same time: left in place)`,
        noCopy: (p) => `${p} (no copy from before the call: left in place)`,
        busy: (p) => `${p} (in use: left in place)`,
        again: (p) => `${p} (changed again since: left in place)`,
        failed: (p) => `${p} (could not be written back: left in place)`,
        late: (p) => `${p} (the check ran out of time: left in place)`,
        link: (p) => `${p} (now reached through a link: left in place)`,
        unread: (p) => `${p} (too big or unreadable to check: left in place)`,
        unchecked: (p) => `${p} (the check failed on it: left in place)`,
        erased: (p) => `${p} (a run line dev-spec wrote during this call was taken out of it: left in place)`,
        notFile: (p) => `${p} (no longer a regular file — a folder or a special file now: left in place)`,
        elsewhere: (p) => `${p} (another folder now stands where its git folder was, holding a different record: left in place)`,
        // (1.56) a record no project of the call reads, another folder at its git folder's place holding none: nothing written there
        elsewhereNone: (p) => `${p} (another folder now stands where its git folder was, holding no record: nothing written there)`,
        // (1.56) a guards' record raised back into what is there now (its own entries kept), not put back as it was
        merged: (p) => `${p} (its guards raised back to what they were; the rest it now holds kept)`,
        mergedElsewhere: (p) => `${p} (another folder now stands where its git folder was and a project of this call reads it: the guards it held were raised into that folder's record, whose own entries were kept)`,
        // (1.56) the file system gives the record's git folder no identity (an inode of 0): never written over
        unmerged: (p) => `${p} (the file system can't tell whether its git folder is still the same one, and the record there, or the one from before, can't be read to merge: left in place)`,
        raisedOnly: (p) => `${p} (the file system can't tell whether its git folder is still the same one, and the record lowers none of the guards: left in place)`,
        // (1.56) two guard records of the call that are one file now (a junction put at a git folder): the other one's line judges it
        shared: (p) => `${p} (now the same file as another guard record this call checked — a folder on its way was replaced or linked: left to that record's line)`,
        // (1.56) a record no project reads, its git folder gone and the folder that held it gone or another one now
        // (1.56, verdict pass) a merge past what the check's time can hold (both records together past 1 MB): never begun
        mergeBig: (p) => `${p} (too big for the check to merge in time: left in place)`,
        // (1.56, review 2) a record another project of the call held before the call (the hook's via), changed or gone: judged there
        heldElsewhere: (p) => `${p} (changed or removed in this call: judged for the other project of this call that held it)`,
        notThere: (p) => `${p} (its git folder is gone, and the folder that held it is gone or is another one now: nothing written there)`,
        // (1.56) a paired record's write-back that the guards' spelling did not show, the agent's bytes not written back either
        keptOnly: (p) => `${p} (the check's write did not reach the copy the guards read, and the agent's version could not be put back: it is in the kept copy)`,
        move: (p) => `${p} (moved by dev-spec in a way the check does not follow: left in place)`,
        moveGone: (p) => `${p} (moved by dev-spec in a way the check does not follow: no longer there, not put back)`,
        record: (p) => `${p} (a guard record that appeared: kept — removing it would lower the guards)`,
        // (1.55.1) a guards' record the project no longer reads (its git folder moved, removed or replaced, or its .git names another):
        // the line for one nothing put back (unchanged, or changed by dev-spec), and what every such line ends with
        leftInPlace: (p) => `${p} (left in place)`,
        // (1.57) a record whose git folder is gone, its guards in the record the project reads now: not made again at the old place
        gitMoved: (p) => `${p} (its git folder is no longer there: not made again)`,
        // (1.57) what became of the guards that record held — ends the line of a record the project lost, or of one that is another's file now
        carry: {
          raised: (to) => `; the guards it held were raised into ${to}, the record this project reads now`,
          held: (to) => `; ${to}, the record this project reads now, holds the guards it held`,
          failed: (to) => `; the guards it held could NOT be raised into ${to}, the record this project reads now`,
          own: (to) => `; this project's own guards were raised into ${to}, the record it reads now — the rest that record held could NOT be`,
          overlap: (to) => `; an approved call ran at the same time: the guards it held were not raised into ${to}, the record this project reads now`,
        },
        // (1.57) a feature folder renamed by hand with a link left at its old name: the link removed, the state back in its own folder
        relinked: (p, to) => `${p} (put back in its own folder: the link the call left at that name, to ${to}, was removed)`,
        // (1.57) a record read still, but no more under the key this project's guards stand at (a linked worktree inside its main one)
        keyNote: () => " — this project no longer reads its own entry in that guard record: its folder was moved or renamed, or its .git was moved, removed or replaced or now names another git folder",
        leftNote: () => " — a guard record this project no longer reads: its git folder was moved, removed or replaced, or its .git now names another one",
      },
      more: (n) => `and ${n} more`,
    },
    // 1.36 the fast check (roadmap.json meta.fastCheck · spec_init {fastCheck} · `dev-spec init --fast-check`): ONE project check run on
    // its own after each small edit — warn only. `meta.fastCheck`, `_Verify:_`, the flags and the check names stay English.
    fastCheck: {
      on: (name, cmd) => `Fast check ON (roadmap.json meta.fastCheck: ${name} — \`${cmd}\`): run it on its own after each small edit and before a task's _Verify:_ — next_task and the task brief name it; ${DEV_SPEC} done <feature> <n> --run runs it first while the code changed since its last run, and a code task ticked without a clean run since its last edit gets a note (never a refusal). Being a project check, spec_finish needs it passing on the final code too.`,
      off: "Fast check OFF (roadmap.json meta.fastCheck).",
      cleared: (name) => `The check '${name}' was removed, so the fast check is off too (roadmap.json meta.fastCheck).`,
      badInput: (v) => `fastCheck takes the name of a project check (meta.checks), or "" / off to switch it off (got ${v}).`,
      badName: (name, list) => `'${name}' is not a project check (meta.checks: ${list || "none"}) — add it in the same call: ${DEV_SPEC} init --check ${name}="<command>" --fast-check ${name} (spec_init {checks: {"${name}": "<command>"}, fastCheck: "${name}"}).`,
      guardianNotFast: (name) => `'${name}' runs dev-guardian's gate — a scan of minutes, never a fast check. Name a check that answers in seconds (a type check, a linter).`,
      fixer: (name, cmd) => `'${name}' (\`${cmd}\`) rewrites files (--fix, --write, a fmt / format command with -w or without a check flag): run after each edit, it would change the code — and the tests — under the task. Give the fast check its check-only form (--check, no --fix, no -w).`,
      briefDod: (cmd) => `After each small edit, run the fast check \`${cmd}\` ON ITS OWN (never chained or piped — a \`${cmd} && …\` or \`${cmd} | …\` line is no run of it) and fix what it reports before the next edit; it must exit 0 after your LAST edit, before the _Verify:_. Report it as: Fast check \`${cmd}\`: N runs → exit <the last code>.`,
      briefDodRed: (cmd) => `The fast check \`${cmd}\` must still pass with your new test — it fails on an assertion or "not implemented", never on a type or lint error: add the stub the test calls. Run it on its own after each edit; report it as: Fast check \`${cmd}\`: N runs → exit <the last code>.`,
      // the note names no command but the fast check: task n is ticked now, and a done task's `done --run` runs no fast check (1.36
      // review 1). pwsh: its latest logged run came from the PowerShell tool (a later pass there may be unlogged).
      tickNote: (n, name, cmd, status, pwsh) => `Task ${n}: the fast check ${name} (\`${cmd}\`) ${({ stale: "is older than the last edit of the planned files", failed: "failed on its last run", missing: "was never logged running on its own" })[status]} — run it on its own now (not piped, not chained) and fix what it reports.${status === "missing" || pwsh ? " A pass of the PowerShell tool is logged only with an explicit exit code: run it with the Bash tool." : ""}`,
      label: "fast check",
      skipClean: (name) => `fast check ${name}: clean since the last edit — skipped`,
      runFailed: (cmd, code) => `the fast check \`${cmd}\` failed (exit ${code}) — fix it before the next edit; the task's _Verify:_ runs anyway, and the tick gets a note.`,
      cantRun: (cmd, why) => `the fast check \`${cmd}\` gave no result (${why}) — the task's _Verify:_ runs anyway.`,
      metrics: (name, runs, clean, rate, ticks, ticksClean) => `  fast check (${name}): ${runs} run(s), ${clean} clean${rate == null ? "" : ` (${rate}%)`} · ${ticksClean} of ${ticks} code-task tick(s) after a clean run on the final code`,
      metricsTotals: (ticks, ticksClean) => `  fast check: ${ticksClean} of ${ticks} code-task tick(s) after a clean run on the final code`,
      doctorInvalid: (name, why) => `meta.fastCheck names '${name}', ${({ missing: "which is no project check (meta.checks)", guardian: "which runs dev-guardian's gate (a scan of minutes)", fixer: "whose command rewrites files (--fix, --write, a fmt / format command with -w or without a check flag)" })[why]} — no fast check runs. Set another: ${DEV_SPEC} init --fast-check <check> (or off).`,
      offer: (cmd, from, name, existing) => `A fast check after each small change catches type and lint errors in seconds: \`${cmd}\` (${from}). It must pass on the base branch — it becomes a project check spec_finish needs too. Offered, never set: ${existing ? `${DEV_SPEC} init --fast-check ${name}` : `${DEV_SPEC} init --check ${name}="${cmd}" --fast-check ${name}`}.`,
    },
    // 1.41 the friction budget (`_Budget: <check> <duration>_` lines in steering/tech.md · spec_metrics' project `friction` · next_action's
    // finish step): how long the project checks take in the dev loop — report only, never a gate. `_Budget:`, steering/tech.md,
    // meta.checks, `friction-<check>` and the check names stay English; the durations come formatted (fmtMs, i18n/common.js).
    friction: {
      over: (check, median, budget, n) => `▲ ${check} ${median} > ${budget} (${n} runs)`,
      within: (check, median, budget, n) => `${check} ${median} ≤ ${budget} (${n} runs)`,
      fewRuns: (check, n, need) => `${check}: ${n} measured passing run(s) — ${need} needed to judge`,
      noRuns: (check) => `${check}: no measured run yet`,
      unbudgeted: (check, median, n) => `${check} ${median} (${n} runs, no budget)`,
      metrics: (items) => `  friction (steering/tech.md _Budget:_): ${items}`,
      invalid: (line, text, why, checks) => `steering/tech.md line ${line}: ${text} — ${({ "no-check": `names no project check (meta.checks: ${checks || "none"})`, duration: "its duration is unreadable (e.g. 90s, 2m, 1500ms; at most 24 h)", duplicate: "a second budget for that check — the first one counts" })[why]}`,
      truncated: "steering/tech.md: only its first 20 _Budget:_ markers (and its first 256 KB) are read",
      naItem: (check, median, n, budget) => `${check} (median ${median} of its last ${n} passing runs, budget ${budget})`,
      backlogNote: (median, n, budget) => `median ${median} over the ${budget} budget (steering/tech.md, last ${n} passing runs)`,
      naHint: (items, cmds) => `Friction: ${items} — over budget (steering/tech.md). Before closing, propose a platform item to the user — ${cmds} (spec_roadmap_edit {kind: "backlog", action: "add", name, note}) — never a fix inside this feature; or the user raises or removes that budget line.`,
    },
    // 1.41 the METRIC line (metric-lines/1, engine/metric.js) — a number a check prints that can get worse while every test stays green.
    // The line's form, `better=` / `tolerance=`, the verdict codes and the check / feature names stay English.
    metric: {
      verdict: { within: "within its tolerance", improved: "better past its tolerance", regressed: "worse past its tolerance" },
      unjudged: (why) => (why.includes("unit") ? "not compared — the unit changed" : `not judged — the earlier line states no ${why.map((w) => w + "=").join(" and no ")}`),
      // a changed unit is never compared (no conversion), so never "judged by" (1.41.0 review 1)
      loosened: (term, was, now) => (term === "unit" ? `changed the unit (${was} → ${now}) — not compared` : `loosened ${term}= (${was} → ${now}) — judged by the earlier finish's terms`),
      // one reading against the last OTHER finish that recorded it (the merge summary's ## Metrics, the CLI's finish report)
      line: (name, check, now, ref, feature, day, delta, judged) => `${name} (${check}): ${now} — ${ref} at ${feature}'s finish (${day})${delta == null ? "" : " · " + delta} · ${judged}`,
      lineNew: (name, check, now) => `${name} (${check}): ${now} — first measure: the next finish compares with it`,
      summaryHead: "## Metrics",
      flagged: (name, check, ref, now, feature, day, delta, applied, verdict) => `${name} (check ${check}): ${ref} → ${now} since ${feature}'s finish on ${day} (` +
        [delta, verdict === "unjudged" ? (delta == null ? "not compared" : "not judged") : `${({ within: "within", improved: "better than", regressed: "past" })[verdict]} its tolerance ${applied}`].filter(Boolean).join(", ") + ")",
      // the finish warning — never a blocker; worded without blaming this feature (the number holds every change merged since).
      // unitOnly: each reading it names only changed its unit — none was compared (1.41.0 review 1)
      finishWarn: (n, list, more, unitOnly) => (unitOnly
        ? `${n} METRIC reading(s) changed their unit since the last finish that recorded them — not compared (no conversion): ${list}${more ? ` — and ${more} more (spec_finish's metrics)` : ""}. Tell the user before the merge: the next finish compares in the new unit — and never change the unit, loosen, flip or drop a METRIC line to pass.`
        : `${n} METRIC reading(s) got worse past the tolerance their line states, or loosened its terms, since the last finish that recorded them: ${list}${more ? ` — and ${more} more (spec_finish's metrics)` : ""}. Every change merged since that finish is in the number, not only this feature's: tell the user before the merge — and never loosen, flip or drop a METRIC line to pass.`),
      // a name its check printed as a line the reader could not read (malformed, past a bound) is no proof the line is missing: the
      // claim is "no READABLE line", the run's note names the unread one (1.41.0 review 2)
      unmeasured: (names, slug) => `${slug}'s design.md names ${names} under Silent Regressions, but the project checks' passing runs printed no readable METRIC line of that name (a malformed line, or one past a reader bound, is not read — the run's note names it) — add the line to the check that measures it (references/verification.md → Metrics that regress silently), or correct the row.`,
      notRead: (n, last, grammar) => `${n} METRIC line(s) not read — the form is ${grammar}${last ? ` (the last: ${last})` : ""}`,
      dropped: (bounds) => `METRIC lines past a reader bound were not read (${bounds}): at most 20 names, 1,000 candidate lines of at most 512 bytes, the output's last 64 MiB — the lines printed last are kept`,
      reportHead: "METRIC readings (each against the last other finish that recorded it):",
      recorded: (n) => `recorded ${n} METRIC reading(s) with this finish: the next feature's finish compares with them`,
      measuredHead: "  METRIC readings across finishes:",
      measuredLine: (name, check, first, last, n, change) => `${name} (${check}): ${first} → ${last} over ${n} finish(es) (${change})`,
    },
    // 1.36 the review panel (roadmap.json meta.reviewModels · spec_init {reviewModels} · `dev-spec init --review-models`). Model names,
    // `meta.reviewModels`, `diverse` and the slash commands stay English.
    reviewModels: {
      on: (list, diverse) => `Review panel ON (meta.reviewModels: ${list}${diverse ? " — diverse" : ""}): the branch review before merge, converge and the deep review's gate critics also run on each panel model — the panel adds models, never replaces the review's own (the gate critics': the session's model) —; the branch review's and converge's findings are merged and each verified once, the gate critics' merged findings go to the user (gates have no verifier). The task reviewer runs on a panel model other than the implementer's, never below sonnet's tier — with diverse and a sonnet implementer, every task review runs on opus. Each extra model costs one more review dispatch per review it covers. Claude Code dispatches aliases only (opus, sonnet, haiku, fable): there, another name runs the review on one model.`,
      off: "Review panel OFF (meta.reviewModels): each review runs on one model.",
      bad: (v) => `reviewModels takes 2–3 different model names (e.g. opus,sonnet — each a letter or digit first, then letters, digits or . _ : / @ -, up to 128 characters, then an optional suffix such as [1m]; never inherit, default, diverse, off or none), diverse, or off (got '${v}').`,
      ignored: (v) => `meta.reviewModels holds ${v}, which is not 2–3 different model names or "diverse" — ignored: each review runs on one model. Set it with spec_init {reviewModels: ["opus", "sonnet"]} (${DEV_SPEC} init --review-models opus,sonnet), or diverse / off.`,
    },
    // human approvals over MCP elicitation (mcp/server.js: spec_approve, spec_feature remove, spec_init lowering a guard,
    // while meta.approvalGuard is ask | deny and the MCP client can ask its user — elicitation/create). `message` and the field
    // titles are read by the USER (the client's dialog); the refusals by the AGENT. list = approvalGuard.action's text.
    elicit: {
      message: (list, details) => `dev-spec: an agent asks to ${list}.` + (details ? " " + details : "") + " Approvals are yours — tick Approve only if you approve it yourself.",
      gatePasses: "The phase's checks pass.",
      forced: (ids) => `⚠ FORCED: the phase's checks fail (${ids}) — it would be recorded as approved anyway.`,
      waiver: (reason, expires) => "Waiver: " + [reason ? `"${reason}"` : null, expires ? `until ${expires}` : null].filter(Boolean).join(" ") + ".",
      phases: (list) => `Phases to approve, in order: ${list}.`,
      // what a spec_feature remove deletes (remove's preview: wouldDelete.files)
      removeSize: (n, rel) => `This deletes ${rel} for good — ${n} file${n === 1 ? "" : "s"}.`,
      // a spec_feature unprotect (1.36 guard tests): the reason the agent gives, as it would be recorded
      unprotect: (reason) => `Reason given: "${reason}". An agent may then change or delete this test until you protect it again.`,
      // a spec_feature protect {accept: true} (1.36.0 review 3): the reason, as it would be recorded
      accept: (reason) => `Reason given: "${reason}". The test's content now becomes the authorised one — finish no longer reports how it changed so far.`,
      approveTitle: "Approve",
      approveDesc: "Tick it to record this; leave it unticked (or decline) to refuse.",
      noteTitle: "Note",
      noteDesc: "Optional — recorded with the approval (one line).",
      declined: (list) => `The user declined in the MCP client: nothing recorded (${list}). Do not retry it another way — ask the user what should change.`,
      // action "accept" without approve: true — the user answered, but did not tick Approve
      unapproved: (list) => `The user answered in the MCP client without ticking Approve: nothing recorded (${list}). Do not retry it another way — ask the user whether they approve it.`,
      cancelled: (list) => `The user dismissed the confirmation: nothing recorded (${list}). Ask the user before trying again.`,
      timedOut: (s, list) => `No answer from the user within ${s} s: nothing recorded (${list}). Ask the user to approve it themselves.`,
      failed: (why, list) => `The MCP client could not ask the user (${why}): nothing recorded (${list}). Ask the user to run the approval themselves.`,
      confirmed: "Confirmed by the user in the MCP client (elicitation).",
      // notifications/progress while the question waits (the call carried a progressToken)
      waiting: "Waiting for the user's answer in the MCP client…",
    },
    // git's merge driver for the spec state (`dev-spec merge-state`): doctor's merge-conflicts and the CLI's lines. The
    // words ours / theirs / base and "mergeConflicts" stay English (git's and the file's own terms).
    mergeState: {
      doctor: (n, list) => `${n} merge conflict(s) the dev-spec merge driver left unresolved — ${list}. Each kept ours: pick the right value in the file (its "mergeConflicts" list shows base / ours / theirs), then delete "mergeConflicts".`,
      conflictHead: (file, n) => `dev-spec merge-state: ${file}: ${n} conflict(s) — ours kept at each, listed in the file under "mergeConflicts":`,
      conflictLine: (p, ours, theirs, base) => `  ${p}: ours ${ours} · theirs ${theirs} · base ${base}`,
      conflictTail: "Pick each value in the file, delete \"mergeConflicts\", then git add it.",
      absent: "(absent)",
      parseError: (side, why) => `dev-spec merge-state: ${side} is not valid JSON (${why}) — nothing merged, ours left as it is; merge the file by hand.`,
      unreadable: (file) => `cannot read ${file}.`,
      noGit: (dir) => `${dir} is not inside a git repository (or git is not installed) — merge-state --install writes that repository's own git config.`,
      // --uninstall's own words (it said what --install writes)
      noGitUninstall: (dir) => `${dir} is not inside a git repository (or git is not installed) — merge-state --uninstall removes that repository's own git config and .gitattributes lines; there is nothing to remove here.`,
      attrsAdded: (file) => `${file}: the merge driver's lines added (commit it — the whole team gets them):`,
      attrsKept: (file) => `${file}: the merge driver's lines are already there.`,
      // --install / --uninstall never write through a link
      attrsNotFile: (file) => `${file} is a link or not a regular file — merge-state never writes through it (it would change the file it points at): replace it with a plain .gitattributes and run it again.`,
      attrsRemoved: (file) => `${file}: the merge driver's lines removed (commit it).`,
      attrsNone: (file) => `${file}: no merge driver line to remove.`,
      configSet: (key, value) => `git config ${key} = ${value}`,
      configRemoved: (key) => `git config: ${key} removed.`,
      configFailed: (why) => `git config failed: ${why}`,
      teamNote: `git config is per clone: every teammate runs ${DEV_SPEC} merge-state --install once — and again after each plugin update (git runs the driver by this plugin folder's path, which an update moves; ${DEV_SPEC} merge-state --check tells). Without it, git falls back to its text merge.`,
      // merge-state --check (read only) and the SessionStart hook's line: is the configured driver still THIS clone's?
      checkOk: (script) => `The spec state's merge driver is installed and runs this clone's CLI (${script}).`,
      checkNone: `The spec state's merge driver is not installed here and .gitattributes doesn't name it — nothing to check (to install it: ${DEV_SPEC} merge-state --install).`,
      checkNotInstalled: (file) => `${file} names the dev-spec-state merge driver, but this clone's git config has none — git falls back to its text merge (a .state.json both branches changed conflicts). Install it: ${DEV_SPEC} merge-state --install`,
      checkOther: (script, cli) => `git runs the spec state's merge driver from ${script}, not from this clone's CLI (${cli}) — re-run: ${DEV_SPEC} merge-state --install`,
      checkMissing: (script) => `git runs the spec state's merge driver from ${script}, which no longer exists (a plugin update moves the plugin to a new folder) — git then reports a conflict and keeps only your side of .state.json / roadmap.json. Re-run: ${DEV_SPEC} merge-state --install`,
      checkNoGit: (dir) => `${dir} is not inside a git repository (or git is not installed) — there is no merge driver to check.`,
      hookLine: (script, missing) => `⚠ The spec state's git merge driver runs ${script}, ${missing ? "which no longer exists (a plugin update moved the plugin)" : "not this plugin's CLI"} — a merge would keep only your side of .state.json / roadmap.json. Re-run: ${DEV_SPEC} merge-state --install`,
    },
    // Scoped steering: custom steering files (front matter inclusion: always | fileMatch | manual), the brief, doctor.
    scopedSteering: {
      customHint: "— or a custom scoped steering file: lowercase letters, digits and '-', ending in .md (e.g. api-conventions.md).",
      reservedName: (file) => `'${file}' is a reserved name (a Windows device name or a JavaScript built-in) — pick another steering file name.`,
      customStub: (title, pattern) => `---\ninclusion: fileMatch\nfileMatchPattern: "${pattern}"\n---\n\n# ${title}\n\n` +
        "<!-- Scoped steering. The front matter decides when spec_task_brief includes this file:\n" +
        "     inclusion: always    → in every task brief\n" +
        "     inclusion: fileMatch → only for tasks whose _Implements:_ paths match fileMatchPattern\n" +
        "                            (glob: ** · * · ? · {a,b}; a list is allowed: [\"src/api/**\", \"src/routes/**\"])\n" +
        "     inclusion: manual    → never automatically; briefs list it as available on request\n" +
        "     Replace the example pattern and the bracketed lines below. -->\n\n" +
        "## Rules\n- [A rule every file matching the pattern must follow.]\n\n## Examples\n- [A short example — or a pointer to a file that shows the pattern.]\n",
      placeholders: (list) => `still template placeholders: ${list} — fill them with the project's real rules (from the user or the code)`,
      scoped: "Scoped steering (fileMatch — matches this task's files):",
      manual: "Available on request (manual steering):",
    },
    // PostToolUse hook: design.md saved → its mandatory checks for the ACTIVE tracks.
    designSaveCheck: {
      head: (slug, tracks) => `Design check on design.md (${slug} [${tracks}]):`,
      clean: (tracks, constitution) => `Design check [${tracks}]: mandatory sections${constitution ? " and the Constitution Check" : ""} filled, no template placeholders ✓`,
      sections: (marker, list) => `${marker} sections: ${list}`,
      constitution: {
        missing: "Constitution Check: missing — add the section and check each principle of steering/constitution.md",
        unfilled: "Constitution Check: not filled in",
      },
      placeholders: (n, list) => `${n} template placeholder(s) left: ${list}`,
      hint: (slug) => `Fill them before approving the design — details: /spec-doctor ${slug}.`,
    },
    // spec_upgrade / `dev-spec upgrade` / the SessionStart notice / .specs/UPGRADE.md. The result's codes (status, review,
    // group, attention, history skip reasons) stay English; these are their labels.
    upgrade: {
      // mode: behind (no stamp / an older one) · pending (stamped, but a migration is still due) · current · unknown (no engine version)
      head: (from, to, mode) => mode === "unknown" ? "dev-spec upgrade — this engine's version is unknown (no package.json beside it): nothing will be stamped."
        : mode === "behind" ? `dev-spec upgrade — .specs/ ${from ? `at ${from}` : "from before 1.13 (no version stamp)"} → dev-spec ${to}`
        : mode === "pending" ? `dev-spec upgrade — .specs/ at ${from} (this dev-spec: ${to}), but some migrations are still pending`
        : `dev-spec upgrade — .specs/ at ${from}: up to date with this dev-spec (${to})`,
      newer: (from, to) => `.specs/ was last upgraded by a newer dev-spec (${from}) than this one (${to}) — update the plugin before relying on this audit.`,
      summary: (n, blocked, attention, ok, archived) => `${n} active feature(s): ${blocked} blocked · ${attention} need attention · ${ok} ok` + (archived ? ` · ${archived} archived (not reviewed)` : ""),
      noFeatures: "No active features — nothing to review.",
      group: { blocked: "⛔ Blocked — doctor fails:", attention: "▲ Needs attention:", ok: "✓ OK:" },
      status: { "not-started": "not started", planning: "planning", executing: "executing", complete: "complete", finished: "finished" },
      feature: (name, status, tracks, phase, done, total, bugfix) => `${name} — ${status} · [${tracks}] · ${phase} · ${done}/${total} tasks${bugfix ? " · bugfix" : ""}`,
      tracksInferred: "its tracks were inferred from the files — apply saves them to .state.json",
      item: {
        error: (e) => `Fix it by hand first: ${e}`,
        fix: (list) => `Fix what doctor fails on: ${list}`,
        approve: (list, slug) => `Approve the pending gate(s), in order: ${list} — /approve ${slug} <phase>`,
        reReview: (list, cmds) => `Re-review what changed after its approval: ${list}` + (cmds ? ` — diff it first: ${cmds}` : "") + "; then re-approve",
        reapprove: (list) => `Re-approve to start the change history (spec_impact can't diff these yet): ${list}`,
        verify: (list, slug) => `Record a passing run for the ticked tasks without one: ${list} — ${DEV_SPEC} done ${slug} <n> --run`,
        drift: (n, slug) => `Decide on the drift: ${n} implementing file(s) changed since finish — ${DEV_SPEC} drift ${slug}; /spec-review ${slug} converge checks the code AC by AC`,
        stale: (slug) => `It changed after its finish — finish it again: /spec-finish ${slug}`,
        packReserved: (list, slug, since) => `Rename its track pack(s) from before ${since || "1.17"} — ${list}: the name is reserved now, so the track is inactive (details: ${DEV_SPEC} doctor ${slug}, check track-pack-missing)`,
        // a pack whose marker is a built-in track's now
        packMarkerReserved: (list, slug, since, tracks) => `Change the marker of its track pack(s) from before ${since || "1.19"} — ${list}: the marker is a built-in track's now, so the pack is inactive; or adopt the built-in track: ${DEV_SPEC} add-track ${slug} ${tracks} (details: ${DEV_SPEC} doctor ${slug}, check track-pack-missing)`,
        // criteria numbered with bare AC-n IDs (approved before 1.22) — renumber, then re-approve
        bareAcIds: (list, slug, file = "requirements.md") => `Renumber the criteria ${file} numbers with bare IDs (${list}) as US-<story>.AC-<n> — and their references in ${file === "change.md" ? "its tasks' _Requirements:_ (in change.md too)" : "tasks.md and test-plan.md"} — then re-approve: since 1.22 a bare AC-n is no ID trace_check reads, so doctor (ears, traceability) fails and the approval is refused (details: ${DEV_SPEC} doctor ${slug})`,
        // a size m / l design approved before 1.28 without its Reuse & Integration — required at the design gate now
        designReuse: (slug) => `Write its design's Reuse & Integration section (the existing code it reuses or extends and what is new — Kind · What · Where · Why), then re-approve the design (/approve ${slug} design): since 1.28 a size m / l design's approval requires it; the current approval stands until then (doctor warns design-reuse)`,
        critic: (files) => `Review it with the spec-critic agent (read-only), phase by phase: ${files || "—"}`,
        converge: (files) => "Run the spec-reviewer converge pass (the done tasks against their ACs)" + (files ? `, then the spec-critic agent on ${files}` : ""),
        none: "No spec review needed — every task is done",
        next: (rec) => `Next: ${rec}`,
        warnings: (list) => `Warnings: ${list}`,
      },
      reason: { "no-fingerprint": "approved before content fingerprints", changed: "changed after its approval", missing: "its file is missing", untracked: "a 1.12 bugfix design approval — bug.md was never tracked", "snapshot-missing": "its snapshot file is gone" },
      planHead: "Apply would change (spec_upgrade {apply: true} · " + DEV_SPEC + " upgrade --apply) — never an artifact, an approval or a tick:",
      migHead: "Migrations applied — no artifact edited, nothing approved, ticked or deleted:",
      migStamp: (from, to) => `meta.specVersion: ${from || "none"} → ${to}`,
      migTracks: (list) => `tracks saved to .state.json: ${list}`,
      migSeeded: (list) => `approval baselines saved: ${list}`,
      planSeed: (list) => `approval baselines to save to .history/ (the file still matches its approval): ${list}`,
      migRecords: (n) => `${n} earlier approval(s) recorded in approvalHistory`,
      migSkipped: (list) => `no baseline — re-approve to start the history: ${list}`,
      migGitignore: (n) => `.specs/.gitignore: ${n} line(s) added`,
      migErrors: (list) => `not migrated: ${list} — fix it, then run the upgrade again (meta.specVersion stays as it is until then)`,
      nothing: "Nothing to migrate — .specs/ is already up to date; nothing was changed.",
      upToDate: "Nothing to migrate — the list above is what the current rules flag.",
      applyHint: "Nothing was changed. Review the list, then apply the safe migrations: " + DEV_SPEC + " upgrade --apply (spec_upgrade {apply: true}).",
      reportAt: (file) => `Report: ${file} — a checklist to work through (/spec-upgrade).`,
      reportKept: (file) => `${file} exists and was not generated by dev-spec — left untouched (no report written).`,
      hookLine: (from) => `⬆ .specs/ was created with an older dev-spec (${from || "before 1.13"}) — run /spec-upgrade (${DEV_SPEC} upgrade) to review what isn't implemented yet (or just ask to update the specs)`,
      md: {
        title: (proj) => `dev-spec upgrade — ${proj}`,
        autogen: "AUTO-GENERATED by dev-spec — tick the boxes as you go; spec_upgrade {apply: true} (dev-spec upgrade --apply) writes it when it migrates something.",
        intro: (from, to) => `.specs/ upgraded from ${from || "a dev-spec before 1.13"} to ${to || "?"}. Per feature: what the ${to || "?"} rules flag, what to do and which review to run. Work through it with /spec-upgrade (Claude Code) or dev-spec upgrade; re-run the audit any time for the current state.`,
        migrations: "Migrations",
        group: { blocked: "⛔ Blocked — doctor fails", attention: "▲ Needs attention", ok: "✓ OK" },
        footer: "Every change goes through the normal gates: re-approvals with spec_approve (/approve), spec edits after an approval with spec_impact (/spec-change <feature> impact), follow-up work with spec_append_tasks (/spec-review <feature> converge). Nothing here is applied automatically.",
      },
    },

    // 1.43 the garden — spec_doctor {all: true} / `dev-spec doctor --all` / /spec-garden (engine/garden.js): ONE read-only report of
    // the whole project by priority. The tiers and item codes stay English (the result's keys); `why` is the agent's, the rest the CLI's.
    garden: {
      head: (n, archived, counts) => `Garden — ${n} active feature(s)${archived ? ` (${archived} archived, not reviewed)` : ""}${counts ? ` · ${counts}` : ""}`,
      noFeatures: "No active feature yet — the project's own items only (/spec starts one).",
      nothing: "Nothing to report — no feature waits on a step and the project's checks pass.",
      doFirst: "Do first:",
      whyLine: (why) => `why: ${why}`,
      more: (n, features) => `${n} more item(s) not shown — the doctor warnings and next steps of: ${features} (${DEV_SPEC} doctor <feature> · ${DEV_SPEC} next-action <feature> name each).`,
      guardian: "dev-guardian is installed — /spec-garden adds its local checkup to this report (doctor --all alone runs no scanner).",
      report: "A report, never a gate: nothing was approved, ticked, pruned or written. Fix an item through its own command — each approval is still yours.",
      tier: { trust: "Trust — the record contradicts the files:", blocked: "Blocked — the work can't advance without a fix:", next: "Next — each feature's next step:",
        hygiene: "Hygiene — not blocking, cheap now:", advice: "Advice — never a blocker; applied only on your yes:" },
      tierShort: { trust: "trust", blocked: "blocked", next: "next", hygiene: "hygiene", advice: "advice" },
      why: {
        roadmap: "every approval, revocation and finish refuses until it is repaired — the roles and project checks it holds can't be read",
        state: "the approvals, ticks and evidence it holds can't be read — nothing can be approved, ticked or finished until it is repaired",
        unverified: "a tick is a claim; without its run nothing proves it",
        changed: "the approval covers an older text",
        drift: "the shipped code changed behind its approved spec — the converge pass says whether the criteria still hold",
        stale: "the finish baseline no longer describes the feature",
        "dependency-open": "it builds on a feature that may still change",
        "roadmap-cycle": "no feature in it can start first",
        next: "the feature's next step — spec_next_action's, with its command",
        doctor: "cheap now, a refusal at its gate later",
        "project-check": "a project setting every feature reads — reported once here, in each feature's doctor too",
        upgrade: "the current rules ask something of older specs — /spec-upgrade names each and applies the safe migrations on your yes",
        prune: "a test that guards nothing slows every run and hides real failures — which tests could go is the pruning pass's answer, on the features you pick",
        "steering-file": "the track's rules have no home — briefs and reviews quote nothing",
        "test-value": "the rule the pruning pass reads",
        "code-language": "until tech.md records it, the language of the code's comments and identifiers is each agent's guess — once recorded, every task brief quotes it",
        "lesson-repeated": "the same miss twice is guidance the agents lack — write the rule into steering",
        "guardian-offer": "a security and quality gate at each finish — offered, never set",
        "fast-check-offer": "type and lint errors caught in seconds after each change — offered, never set",
      },
      what: {
        roadmapFeatures: (list) => `— every feature waits on it: ${list}`,
        dependencyOpen: (deps) => `work started before ${deps} is complete`,
        cycle: (path) => `dependency cycle: ${path}`,
        doctor: (warn, fails) => [warn ? `doctor warns: ${warn}` : "", fails ? `doctor fails: ${fails}` : ""].filter(Boolean).join("; "),
        upgrade: (features, from, to, launcher) => [features ? `older specs the current rules flag: ${features}` : "",
          to ? `.specs/ stamped ${from || "before 1.13"} — this dev-spec: ${to}` : "", launcher ? ".specs/guardian.cjs is not this version's launcher" : ""].filter(Boolean).join("; "),
        prune: (n) => `${n} +tdd feature(s) ready for the pruning pass — it runs per feature, on the ones you pick (a finished one reopens; its probes run the tests on deliberately broken code: slow)`,
        pruneMore: (n, list) => `${n} more: ${list}`, // 1.43 fix 3: the prune line's runnable commands past the first five
        steeringFile: (track, file, list) => `+${track} feature(s) (${list}) and no steering/${file}`,
        testValue: "steering/testing-standards.md names no pruning pass (/spec-review <feature> prune) — its Test Value section is missing or was rewritten without it",
        codeLanguage: "no code language recorded in .specs/steering/tech.md (`_Code language:_`)",
        // 1.43 fix 2: a task number two tasks share (renumber first — never `done <f> <n>`); a verify step's task without a runnable _Verify:_
        renumber: (nums, slug) => `tasks share the number ${nums}, so a run recorded for it reaches only one of them — renumber them first (a plan change: /spec ${slug} tasks), re-approve the tasks, then record each one's run`,
        noRunnable: (n, slug) => `task ${n}'s _Verify:_ names no command — write its command first (a plan change: /spec ${slug} tasks), or record the run you made, with its own exit code`,
        noRunnableList: (list, slug) => `ticked tasks whose _Verify:_ names no command: ${list} — write each one's command first (a plan change: /spec ${slug} tasks), or record the run you made, with its own exit code`, // 1.44
      },
    },

    // MCP prompts (one per commands/*.md) + resources (specs:// URIs) — mcp/lib/prompts-resources.js, `dev-spec prompts`.
    promptsResources: {
      preamble: (agentsMd, refsDir) => `Note for the agent: if no dev-spec-driven skill is available in this tool, follow the workflow in the plugin's AGENTS.md (${agentsMd}) and use the spec-driven MCP tools (spec_*, ears_validate, trace_check); the references/… files named below are in ${refsDir}.`,
      argDesc: (hint) => (hint ? `Arguments (optional): ${hint}` : "No arguments needed (optional free text)."),
      cliHead: (n) => `${n} prompt(s) — one per plugin command; ${DEV_SPEC} prompts <name> [--args "…"] prints one:`,
      res: {
        roadmap: "The project roadmap (.specs/ROADMAP.md): every feature's phase, progress and dependencies.",
        roadmapFromJson: "The project roadmap, rendered from .specs/roadmap.json (no ROADMAP.md written yet).",
        catalog: "The living catalog (.specs/SPECS.md): every feature and acceptance criterion, superseded ones marked.",
        steering: (file) => `Steering file .specs/steering/${file} — project-wide rules every feature follows.`,
        artifact: (slug, label, file) => `${label} of feature '${slug}' (.specs/${slug}/${file}).`,
        labels: {
          "classification.md": "Classification (tracks)", "requirements.md": "Requirements (EARS)", "design.md": "Technical design", "test-plan.md": "Test plan",
          "eval-plan.md": "Eval plan", "load-test.md": "Load test plan", "tasks.md": "Tasks", "bug.md": "Bug report (reproduction · root cause · fix)",
          "quickstart.md": "Quickstart", "checklist.md": "Checklist", "integration-plan.md": "Integration plan", "retro.md": "Retrospective",
          "spike.md": "Spike (question · evidence · decision)", "decisions.md": "Decision log", "change.md": "Change (criteria · approach · tasks)", // 1.14 C2 · 1.21 F5
        },
        tplFeature: (list) => `A feature's spec artifact: .specs/{slug}/{artifact} — {artifact} is one of ${list}.`,
        tplSteering: "A steering file: .specs/steering/{file} (a .md file).",
      },
      err: {
        // resources/list pages (nextCursor) — a cursor this server did not hand out (JSON-RPC -32602)
        badCursor: "resources/list: invalid cursor — pass back the nextCursor of the previous page as it is.",
        noPromptName: "prompts/get needs the prompt `name` (a string).",
        badPromptArgs: 'prompts/get: `arguments` must be an object of strings, e.g. {"args": "login"}.',
        unknownPrompt: (name, list) => `Unknown prompt '${name}' — one of: ${list}.`,
        noUri: "resources/read needs the resource `uri` (a string).",
        badUri: (uri) => `Invalid resource URI '${uri}' — expected specs://roadmap, specs://catalog, specs://steering/<file>.md or specs://feature/<slug>/<artifact> (no '..', no absolute path, no other scheme).`,
        unknownArtifact: (a, list) => `Unknown artifact '${a}' — one of: ${list}.`,
        badSteering: (file) => `Invalid steering file name '${file}' — a .md file directly under .specs/steering/.`,
        notFound: (uri, detail) => `Resource not found: ${uri}` + (detail ? ` — ${detail}` : ""),
      },
    },

    // Claude Code integration: the status line (`dev-spec statusline`), the plan-mode bridge (hooks/plan-hook.js),
    // spec_import {text} and the MCP completion/complete errors. Phase names and step codes stay English-stable.
    claudeCode: {
      statusLine: {
        head: (slug, kind) => `◆ ${slug}` + (kind === "bugfix" ? " (bugfix)" : kind === "spike" ? " (spike)" : ""),
        tasks: (done, total) => `${done}/${total} tasks`,
        unverified: (n) => `${n} unverified`,
        next: (step) => `next: ${step}`,
        none: "◆ dev-spec · no features yet — /spec",
        steps: {
          "re-review": (s) => `re-review ${s.files.join(", ")}`,
          fill: (s) => `fill ${s.file}`,
          fix: (s) => (s.file === "bug.md" ? "write the root cause in bug.md" : s.file === ".state.json" ? "repair .state.json (it can't be read)" : s.file === "roadmap.json" ? "repair roadmap.json (it can't be read)" : `fix the ${s.phase} gate`),
          approve: (s) => `approve ${s.phase}`,
          tests: () => "write the tests, then approve them (Phase 4)",
          tasks: () => "break it into tasks",
          implement: (s) => `task ${s.task}`,
          blocked: () => "unblock the tasks (_Depends:_)",
          verify: (s) => (s.suite ? `run the project checks (${s.suite.join(", ")})` : `verify task ${s.task}`),
          decide: (s) => (s.outcome ? "add the _Outcome:_ line to the decision" : "write the decision"),
          promote: () => "go — spec the feature, archive the spike",
          archive: () => "no-go — archive the spike",
          pivot: () => "pivot — start a new spike",
          finish: (s) => (s.again ? "/spec-finish again" : "/spec-finish"),
          "sign-off": (s) => (s.again ? "approve execution again (sign-off)" : "approve execution (sign-off)"),
          finished: () => "finished",
        },
        config: {
          head: "Status line — add this to ~/.claude/settings.json (every project) or to a project's .claude/settings.local.json (this machine only — the path is this machine's, so never the committed .claude/settings.json):",
          after: "It prints one line — the most active feature, its tasks, unverified ticks and the next step — and nothing outside a dev-spec project.",
          cacheNote: "This path is a versioned copy in Claude Code's plugin cache (…/plugins/cache/…): after a plugin update run /spec-setup statusline again — the old copy is removed 14 days after an update.",
          cacheFollows: "This CLI is a versioned copy in Claude Code's plugin cache (…/plugins/cache/…): the command looks up the newest installed version of the plugin at each run, so it keeps working after a plugin update — no need to run /spec-setup statusline again.",
          tryIt: (cmd) => `Try it: echo '{"cwd": "<your project>"}' | ${cmd}`,
        },
      },
      planBridge: {
        byText: "dev-spec: the user approved this plan. To track it as a spec (EARS criteria, traced tasks, evidence gates), offer /spec-adopt import — spec_import {tool: \"plan\", text: <the approved plan's markdown>} (CLI: " + DEV_SPEC + " import plan - < plan.md). The plan file in ~/.claude/plans is outside the project, so pass its text. Skip it for a quick change; import only with the user's OK.",
        byPath: (rel) => `dev-spec: the user approved this plan. To track it as a spec (EARS criteria, traced tasks, evidence gates), offer /spec-adopt import — spec_import {tool: "plan", path: "${rel}"} (CLI: ${DEV_SPEC} import plan ${rel}). Skip it for a quick change; import only with the user's OK.`,
      },
      importText: {
        label: "(inline text)",
        note: (tool, date) => `> Imported from ${tool} (inline text) on ${date}.`,
        orText: "Or pass its markdown as `text` instead of `path` (spec_import {tool, text}; CLI: " + DEV_SPEC + " import <tool> - < file.md).",
        textOnly: (tool, list) => `\`text\` imports a single document — tool ${list}; '${tool}' reads a folder: pass its \`path\`.`,
        pathAndText: "Pass either `path` or `text`, not both.",
        empty: (tool) => `The ${tool} text is empty — nothing to import.`,
      },
      completion: {
        badRequest: 'completion/complete needs `ref` ({type: "ref/prompt", name} or {type: "ref/resource", uri}) and `argument` {name, value} (strings).',
        promptsOff: "This server serves no prompts (SPEC_MCP_PROMPTS=off) — nothing to complete.",
        unknownTemplate: (uri, list) => `Unknown resource template '${uri}' — one of: ${list}.`,
        unknownArgument: (name, list) => `Unknown argument '${name}' — one of: ${list}.`,
      },
    },

    // 1.45 the autopilot (hooks/autopilot-hook.js, engine/autopilot.js): the user's typed `/executeTask <feature> --autopilot [away]`
    // grants ONE session a push past "should I continue?" while the covered tasks are open. `Status: BLOCKED`, `Status: NEEDS_CONTEXT`,
    // `spec_decide`, `spec_next_task`, `--autopilot` stay English. `tasks` is "#4, #5" (engine/autopilot.js taskList); `step` the status
    // line's label (claudeCode.statusLine.steps). systemMessage: the user's; context / reason / awayDeny: the model's.
    autopilot: {
      // (fix round 1, R1-MERGE-01: never a closed list of the stops — the section's items are its own, and every one ends with its line)
      stopsFor: () => "Stop only for what the user must decide — every item of subagent-execution.md → Where autonomy stops — and end that turn with the item's line, `Status: NEEDS_CONTEXT — <the question>` or `Status: BLOCKED — <why>`.",
      on: (feature, tasks, away) => `dev-spec autopilot on — ${feature}, tasks ${tasks} (up to the next checkpoint)` +
        (away ? MSG.en.autopilotRun.awayPart() : "") + MSG.en.autopilotRun.tail(),
      onContext: (feature, tasks, away) => `dev-spec autopilot is ON for ${feature} (tasks ${tasks}), granted by the user's own command: don't stop to ask whether to continue — a Stop hook sends you back while these tasks are open. Every gate still holds. ` +
        MSG.en.autopilot.stopsFor() + (away ? MSG.en.autopilotRun.awayContext() : "") +
        " When these tasks are done the push stops: present the checkpoint.",
      refused: (why, toModel) => `dev-spec autopilot NOT on: ${why}` + (toModel ? " Tell the user." : ""),
      noProject: () => "no dev-spec project here.",
      noFeature: (slug) => (slug ? `no active feature named "${slug}".` : "name the feature: /executeTask <feature> --autopilot."),
      notTasks: (feature, step) => `${feature}'s next step is ${step} — the autopilot runs approved tasks only.`,
      awayGuard: () => `away needs the approval guard on (ask or deny — while you're away, every approval it would ask you about is refused as at deny, a command too long to read too; what it asks about even at deny — its own deadline, a call that reached it cut short, a command whose form it can't follow — still asks and waits for an answer), so approvals stay yours while nobody watches: run ${DEV_SPEC} init --approval-guard ask (in your terminal, or in Claude Code with the ! prefix), then grant it again.`,
      noPromptId: () => "this Claude Code doesn't tell hooks which prompt is running (prompt_id), so the autopilot can't tell your next message from its own work — update Claude Code.",
      noWrite: () => "its session file can't be written in the OS temp folder.",
      off: () => "dev-spec autopilot off.",
      // (1.46) true for every end: the user's message, or a report the grant did not track (one that starts a new turn no Stop listed)
      offContext: () => "dev-spec autopilot ended: a message arrived that it was not waiting for (the user's, or a report it did not track) — handle it, and ask the user as usual.",
      push: (feature, step, open, note) => `dev-spec autopilot (${feature}): the next step is ${step} (spec_next_task)${open ? ` — approved tasks ${open} are still open` : ""}: go on, don't ask whether to continue. A message from the user since outranks this: answer it and end your turn with \`Status: NEEDS_CONTEXT — <what they asked>\`. ` +
        MSG.en.autopilot.stopsFor() + (note ? " " + note : ""),
      stallNote: (k, n) => `${k} of ${n} stops without a task ticked — at ${n} the autopilot ends.`,
      done: (feature, tasks, step) => `dev-spec autopilot finished on ${feature}: tasks ${tasks} are done — next: ${step}.`,
      paused: (feature, line) => `dev-spec autopilot paused on ${feature} — ${line}`,
      stalled: (feature, n, step) => `dev-spec autopilot stopped on ${feature}: ${n} stops in a row without a task ticked — next: ${step}. Grant it again with --autopilot.`,
      stopped: (feature, step) => `dev-spec autopilot stopped on ${feature}: the next step is ${step} — yours.`,
      gone: (feature) => `dev-spec autopilot stopped: ${feature} is no longer an active feature.`,
      awayDeny: () => "dev-spec autopilot (away): the user is away and will not answer. Take the safe, reversible path inside the approved spec and record it with spec_decide (what, why, the alternatives) after every review is back. If only the user may decide — an item of subagent-execution.md → Where autonomy stops — end your turn with that item's line instead, `Status: NEEDS_CONTEXT — <the question>` or `Status: BLOCKED — <why>`.",
    },

    // 1.47 the autopilot's `all` and `run` modes (hooks/autopilot-hook.js, engine/autopilot.js) — a group of its own beside
    // `autopilot`, whose `on` / `onContext` share awayPart, awayContext and tail with it, byte for byte. `--autopilot`, `all`, `run`,
    // `away`, `/executeTask`, `spec_next_task`, `spec_decide`, `Status: …`, the ledger's `Checkpoint USn: summarized (autonomy) — not
    // yet seen by the user` and CLAUDE_CODE_RETRY_WATCHDOG stay English. `open` / `queue` / `list` / `skipped` come joined ("#4, #5",
    // "a, b +2 more", "x (why); y (why)"); `step` is the status line's label. The model's: …Context, checkpoint, checksRule, next, how,
    // checksFor; the user's: the rest. None may read as a claim or an admission (spec.stopClaims — 10-guards-autopilot-run.js): a
    // push never prescribes a "not run / verified / tested" phrase the model would echo.
    autopilotRun: {
      awayPart: () => ". Away: Claude's questions are refused — it takes the reversible path and records it with spec_decide; approvals still wait for you",
      awayContext: () => " The user is away: AskUserQuestion is refused — take the safe, reversible path inside the approved spec and record it with spec_decide.",
      tail: () => ". Any message you send ends it; Esc or an API error ends its push (Claude Code may resume after a usage limit — that ends it too); permission prompts still wait for you. Needs Claude Code 2.1.163 or later.",
      losses: () => "you won't see a story before the next one starts, your feedback can't reach the later tasks, and each story's screens wait for your own look at the end",
      onAll: (feature, open, away) => `dev-spec autopilot on — ${feature}, every task (open: ${open}), across its checkpoints` + (away ? MSG.en.autopilotRun.awayPart() : "") +
        ". At each checkpoint Claude writes the story's summary and goes on: " + MSG.en.autopilotRun.losses() + MSG.en.autopilotRun.tail(),
      onAllContext: (feature, open, away) => `dev-spec autopilot is ON for ${feature} — every task (open: ${open}), across its checkpoints — granted by the user's own command: don't stop to ask whether to continue — a Stop hook sends you back while its tasks are open. At a checkpoint write its summary as subagent-execution.md → More autonomy says (\`Checkpoint USn: summarized (autonomy) — not yet seen by the user\`) and go on: never present it and wait. Every gate still holds. ` +
        MSG.en.autopilot.stopsFor() + (away ? MSG.en.autopilotRun.awayContext() : ""),
      checkpoint: (text) => `dev-spec autopilot: the checkpoint "${text}" is reached, every task before it ticked — write its summary as subagent-execution.md → More autonomy says (\`Checkpoint USn: summarized (autonomy) — not yet seen by the user\`), then go on.`,
      // the grant line's grammar: the command's flags, task numbers, ONE feature, --autopilot and its modes right after it — nothing else
      unread: (words) => `a grant line holds only the feature, --autopilot and its modes — not read: ${words}. Type the line alone.`,
      modeTwice: (word) => `--autopilot takes each mode once — ${word} is given twice.`,
      runNamed: () => `--autopilot run takes no feature: it runs the roadmap's runnable features in order (${DEV_SPEC} run plan lists them). A feature named run is typed before the flag: /executeTask run --autopilot.`,
      noRunnable: (skipped) => `no feature can run unattended now — ${skipped}.`,
      noFeatures: () => "there is no active feature",
      // why a feature is not taken (engine/autopilot.js notRunnable's codes: step, deps, other-branch, gone)
      skip: {
        step: (feature, step) => `${feature} (its next step is ${step})`,
        deps: (feature, list) => `${feature} (waits for the finish and sign-off of ${list}, the project checks passing — yours)`,
        branch: (feature, branch, current) => `${feature} (its branch ${branch} is not the one checked out: ${current})`,
        branchTaken: (feature, current) => `${feature} (HEAD is on ${current}, another feature's branch)`,
        gone: (feature) => `${feature} (no longer an active feature)`,
      },
      onRun: (count, queue, skipped, away, watchdog) => `dev-spec autopilot run on — ${count} ${count === 1 ? "feature" : "features"} in roadmap order: ${queue}; each one's every task, one feature at a time, with subagents` +
        (skipped ? `; not taken: ${skipped}` : "") + (away ? MSG.en.autopilotRun.awayPart() : "") +
        ". A feature that stops for you waits and the run goes on with the next; one that depends on another waits for that one's finish and sign-off — yours (its merge is not checked: merge a finished dependency before a run); two features in a row with no task ticked end the run (a feature that only re-verifies ticked tasks and ends done does not count). At each checkpoint Claude writes the summary and goes on: " +
        MSG.en.autopilotRun.losses() + (watchdog ? "" : `. CLAUDE_CODE_RETRY_WATCHDOG is not set: a usage limit ends the run (${DEV_SPEC} run plan prints a launch line that waits)`) +
        ". A Claude Code session Claude starts from a shell (claude -p) looks typed to the hooks: it could start a run of its own" + MSG.en.autopilotRun.tail(),
      onRunContext: (queue, first, step, away, checks) => `dev-spec autopilot run is ON — granted by the user's own command: ${queue}, in this order, each one's every task, one feature at a time, with subagents (subagent-execution.md: a brief, an implementer and a review per task). Start with ${first}: its next step is ${step} (spec_next_task). Don't stop to ask whether to continue — a Stop hook sends you back while the feature's tasks are open, and names the next feature when one ends: never pick a feature yourself, never start one it doesn't name. At a checkpoint write its summary as subagent-execution.md → More autonomy says (\`Checkpoint USn: summarized (autonomy) — not yet seen by the user\`) and go on: never present it and wait. Every gate still holds. ` +
        MSG.en.autopilot.stopsFor() + " Such a line leaves that feature to the user: the run goes on with the next." + (checks ? " " + MSG.en.autopilotRun.checksRule() : "") +
        (away ? MSG.en.autopilotRun.awayContext() : ""),
      // only when meta.checks holds a check (the engine's input): finish --run records the runs; --write would write tracked files
      checksRule: () => `Once every task of a feature is ticked, run its checks — \`${DEV_SPEC} finish <feature> --run\` — before you go on: never \`--write\`, never sign it off, never merge.`,
      next: (prev, how, next) => `dev-spec autopilot run: ${prev} ${how} — the run goes on with ${next}.`,
      how: { done: "has every task ticked (its finish, sign-off and merge wait for the user)", paused: "waits for the user (its Status line)", stopped: "stopped at a step that is the user's",
        stalled: "stalled (stops in a row without a task ticked)", gone: "is no longer an active feature" },
      checksFor: (prev, next) => `Before you start ${next}, run ${prev}'s checks: \`${DEV_SPEC} finish ${prev} --run\` — never \`--write\`, never sign it off, never merge.`,
      endDone: () => "dev-spec autopilot run finished",
      endNoProgress: (n) => `dev-spec autopilot run stopped: ${n} features in a row ended without a task ticked`,
      endPaused: (feature, line) => `dev-spec autopilot run stopped on ${feature} — ${line} — an agent was still running: the run ends here (going on would void its review)`,
      endTicked: (list) => `; every task ticked: ${list}`,
      endWaiting: (list) => `; waiting for you: ${list}`,
      endUnreached: (list) => `; not reached: ${list}`,
      endWord: { paused: (f) => `${f} (paused)`, stopped: (f) => `${f} (a step of yours)`, stalled: (f) => `${f} (stalled)`, gone: (f) => `${f} (no longer active)`,
        skipped: (f) => `${f} (not runnable at its turn)`, prompt: (f) => `${f} (your message)` },
      reportHint: () => `. Its report: ${DEV_SPEC} run report.`,
      offRun: () => `dev-spec autopilot run off — its report: ${DEV_SPEC} run report.`,
      // 1.60 until — `--autopilot until US-3` (a story of the feature) and `run until <feature>` (a roadmap feature). `until`, US-3, the
      // lines and `Checkpoint USn: …` stay English; `stop` is the story's id (US-n), `open` comes joined ("#4, #5"), `checkpoint` its text.
      onUntil: (feature, stop, open, count, away) => `dev-spec autopilot on — ${feature}, up to ${stop}: ${count} open ${count === 1 ? "task" : "tasks"} (${open}), through every checkpoint on the way` +
        (away ? MSG.en.autopilotRun.awayPart() : "") + ". At each checkpoint on the way Claude writes the story's summary and goes on: " + MSG.en.autopilotRun.losses() +
        `; once ${stop}'s last task is ticked the autopilot ends and the work waits for your look` + MSG.en.autopilotRun.tail(),
      onUntilContext: (feature, stop, open, away) => `dev-spec autopilot is ON for ${feature} up to ${stop} (open: ${open}) — granted by the user's own command: don't stop to ask whether to continue — a Stop hook sends you back while these tasks are open. At a checkpoint on the way write its summary as subagent-execution.md → More autonomy says (\`Checkpoint USn: summarized (autonomy) — not yet seen by the user\`) and go on: never present it and wait. Every gate still holds. ` +
        MSG.en.autopilot.stopsFor() + (away ? MSG.en.autopilotRun.awayContext() : "") + ` Once these tasks are ticked the push stops: present the work up to ${stop}.`,
      doneUntil: (feature, stop, checkpoint, step) => `dev-spec autopilot finished on ${feature}: ${stop} is reached, every task up to its last one ticked` + (checkpoint ? ` — its checkpoint: "${checkpoint}"` : "") + ` — look at the work now; next: ${step}.`,
      untilBare: () => "--autopilot until takes what to stop at: a story of the feature (until US-3), or with run a roadmap feature (run until <feature>).",
      untilAll: () => "--autopilot all covers every task and until stops earlier — give one of them.",
      untilNotStory: (word) => `until ${word}: name a story by its id — until US-3 (${DEV_SPEC} run plan lists each feature's stories).`,
      untilNoStory: (feature, stop, stories) => `${feature} has no task of ${stop} (a task tagged [USn], or under a heading that names it)` + (stories ? `; its stories: ${stories}` : "") + ".",
      untilPast: (feature, stop, step) => `${feature}'s next step, ${step}, comes after ${stop}'s last task — grant it without until, or until a later story.`,
      // a stop that would take a later story's tasks too (untilCover's mixed): `later` comes joined ("US-2 and US-3")
      untilMixed: (feature, stop, later) => `until ${stop}: in ${feature}'s tasks a task of ${stop} (tagged [USn], or under a heading that names it) comes after tasks of ${later} — stopping there would take them too. Move it before them, or name a story only in its own tasks' tags and headings.`,
      // a task number of the span written again after the story's last task (untilCover's duplicate): `list` comes joined ("#2")
      untilDuplicate: (feature, stop, list) => `until ${stop}: ${feature}'s tasks number ${list} twice, before and after ${stop}'s last task — the stop can't tell them apart. Renumber them first.`,
      untilNoFeature: (word) => `run until ${word}: no active feature of the roadmap has that name (${DEV_SPEC} run plan lists them).`,
      untilNoQueued: (stop) => `no feature the run would take has a task of ${stop} — name the feature: ${DEV_SPEC} run plan <feature> --until ${stop}.`,
      untilAmbiguous: (stop, list) => `several features the run would take have a task of ${stop} (${list}) — name one: ${DEV_SPEC} run plan <feature> --until ${stop}.`,
      runUntilPart: (feature, taken) => (taken ? ` It stops after ${feature}: the roadmap's features after it are not taken.` : ` ${feature} itself is not taken now (above): the run stops before it, and the roadmap's features after it are not taken.`),
      runUntilContext: (feature, taken) => (taken ? ` The run stops after ${feature}, as the user asked.` : ` The run stops before ${feature} (not taken now), as the user asked.`),
      endDoneUntil: (feature, taken) => (taken ? `dev-spec autopilot run finished: it stops after ${feature}, as you asked` : `dev-spec autopilot run finished: it stops before ${feature}, which it never took (its next step was no task work when the run began), as you asked`),
    },

    // 1.46 the e2e fence (hooks/e2e-hook.js): a deny's reason to the e2e tester — the model's, never the user's. `filename`,
    // `.specs/<feature>/.execution/e2e/`, `<criterion ID>.png`, `origin`, the loopback hosts and the report's `Not walked` stay
    // English. Every string admits nothing and claims nothing (the stop gate's reader — mcp/tests/10-guards-e2e-hook.js).
    e2eHook: {
      writeArg: (tool) => `dev-spec's e2e hook refused this call: ${tool}'s \`filename\` writes a file, and the e2e tester saves only its screenshots. Call it again without \`filename\`.`,
      fileOutside: (file) => `dev-spec's e2e hook refused this screenshot: ${file} is not an image name, by its absolute path, in an evidence folder — a folder whose real path ends in .specs/<feature>/.execution/e2e/ (the dispatch names it). Save it there as <criterion ID>.png — never a screenshot of a later state: if the moment has passed, say so in the row.`,
      noFolder: (folder) => `dev-spec's e2e hook refused this screenshot: ${folder} doesn't exist — the controller makes the evidence folder, with its .gitignore, before the dispatch. Go on without the screenshot and name it under Not walked.`,
      fileLinked: (file) => `dev-spec's e2e hook refused this screenshot: ${file} is a link to another file. Save it under another name in the same folder.`,
      offOrigin: (url) => `dev-spec's e2e hook refused this navigation: ${url} is neither on this machine (localhost, 127.0.0.1, [::1]) nor an origin the controller wrote into the evidence folder's origin file. A step that leaves the app's origin ends that criterion: say where it went.`,
      trouble: (why) => `dev-spec's e2e hook could not check this call (${why}) and refused it. Say so in the criterion's row with this reason.`,
    },

    // 1.47 (D0) a scheduled prompt never grants the autopilot: scheduleDeny — hooks/schedule-hook.js's deny of a CronCreate /
    // ScheduleWakeup holding a grant line (the model's); scheduled — the grant's refusal while the session has a scheduled task
    // (autopilot.refused's `why`: the user's and the model's). `/executeTask`, `--autopilot`, `CronList`, `CronDelete`, `/loop`, `Esc`
    // stay English. Each admits nothing and claims nothing (the stop gate's reader — mcp/tests/10-guards-schedule.js).
    autopilotSchedule: {
      scheduleDeny: () => "dev-spec refused this schedule: it holds an /executeTask … --autopilot line, and the autopilot starts only from a line the user types. Schedule the work without that line, or ask the user to type it when they want it.",
      scheduled: () => "this session has a scheduled task (CronList lists it), and a scheduled prompt can't be told from one you typed, so the autopilot is not granted while one is pending. Cancel it (CronDelete, or Esc on an empty prompt for a /loop), then type the line again once a turn has ended — dev-spec reads the session's schedule at the end of each turn.",
    },

    // +sec / +privacy: what their tools report beyond the shared track messages.
    secPrivacy: {
      // Display names of the [SEC] / [PRIVACY] design sections — merged into sectionNames after MSG (EN: the canonical names).
      sectionNames: {},
      allFilled: { sec: "all 5 filled", privacy: "all 6 filled", dist: "all 5 filled", api: "all 5 filled", ui: "all 5 filled", obs: "all 5 filled", data: "all 5 filled", port: "all 3 filled" }, // doctor's sec-sections / privacy-sections / dist-sections / api-sections pass detail
      statusSections: { sec: (list) => `Security sections: ${list}`, privacy: (list) => `Privacy sections: ${list}`, dist: (list) => `Data consistency sections: ${list}`, api: (list) => `API contract sections: ${list}`, ui: (list) => `UI sections: ${list}`, obs: (list) => `Operability sections: ${list}`,
        data: (list) => `Data pipeline sections: ${list}`, port: (list) => `Port sections: ${list}` }, // `dev-spec status`
      finishChecks: { // spec_finish `checks`: what only a fresh run or a human can confirm
        sec: ["+sec: SAST, dependency audit and secret scan clean on a fresh local run; every abuse-case test green.",
          "+sec: threat model re-checked against the final code — no new entry point or trust boundary left unmitigated."],
        privacy: ["+privacy: access/export and erasure verified end to end on the real stores (processors included).",
          "+privacy: retention job scheduled; privacy notice and records of processing (Art. 30) updated; DPIA decision on file."],
        dist: ["+dist: failure-injection tests green on a fresh local run — crash between commit and publish, duplicate delivery, concurrent updates, a dependency down.",
          "+dist: no cross-system write in the final code bypasses its mitigation (outbox / inbox / saga) — no database commit followed by a direct publish."],
        api: ["+api: contract tests and the breaking-change diff against the published contract green on a fresh local run.",
          "+api: the contract file matches the shipped behaviour — every documented status code, error code and header is what the handlers return; anything removed is deprecated with its Sunset date."],
        ui: ["+ui: the automated accessibility check clean and the keyboard / screen-reader pass done on the final build; every state of the state matrix reachable and shown.",
          "+ui: the performance budget measured on the final build (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1) and the visual regression of the states reviewed; each built state, the worst case included, passed its visual review — against its reference, or on the accessibility floor where it has none (320 px, 200 % zoom, focus) —, or the reason it was skipped is on record."],
        obs: ["+obs: an alert fired in a staged failure and the rollback drill done on the final build; the dashboards and runbooks the alerts link exist.",
          "+obs: the metrics, logs and traces the design names seen emitting from the final build — no personal data in logs or traces."],
        data: ["+data: the data-quality checks, a partition re-run and a backfill rehearsal green on a fresh run against real-sized data — the same rows as one run, bad rows quarantined.",
          "+data: every dataset the final code writes matches its contract (schema, owner, freshness SLA) and the lineage, retention and partitioning in design.md."],
        port: ["+port: the differential check green on the final build over the whole corpus — every difference left is listed in design.md with the criterion that asks for it.",
          "+port: the baseline files unchanged since the baseline task was ticked (their git history older than the port's changes); every Deferred Improvement made in a later task or still listed for later."],
      },
      clarify: { // spec_clarify questions for the track (asked while requirements.md says nothing about them)
        secAccess: "Specify what an unauthenticated or unauthorized caller gets (IF … THEN THE SYSTEM SHALL deny …) and the ASVS level the feature targets.",
        secSecrets: "Specify which secrets / credentials the feature handles and that none of them reaches a response or a log (write it as an AC).",
        privacyRights: "Specify the data subject rights the feature must serve (access, erasure, portability…) as ACs, with the one-month deadline.",
        privacyRetention: "Specify how long each category of personal data is kept and what happens when that period ends.",
        distDelivery: "Specify the delivery guarantee (at-least-once) and how a message delivered twice is detected and applied once (idempotency key, inbox) — write it as an AC.",
        distFailure: "Specify what the feature does when each dependency (database, broker, external API) is unavailable or times out — as IF … THEN THE SYSTEM SHALL criteria.",
      },
    },

    // +port (1.36): doctor's port-verify / port-recheck / port-fence details (and spec_finish's port-recheck blocker). b: the baseline
    // task, d: the differential check — the two [PORT] anchors (engine/port.js)
    port: {
      verifyOk: (b, d, waiting) => `port order: task ${b} records the baseline, task ${d} checks the new code against it${waiting ? ` — ${waiting} wait for it` : ""}.`,
      verifyMissing: "+port: no task records the baseline and checks the new code against it — the port needs both, each with a runnable _Verify:_ (the [PORT] template tasks, or tasks citing a [PORT] criterion — references/port-patterns.md)",
      noVerify: (list) => `a [PORT] task without a runnable _Verify:_ never opens the fence: ${list}`,
      approvedAlready: "(the tasks are approved already — their next approval requires it)",
      baselineLate: (list, b) => `listed before the baseline (task ${b}): ${list} — move the baseline's section first, then those tasks under a level-2 heading of their own (## …; inside the baseline's section, removing +port would hide them), keeping their numbers — or the baseline may be recorded from the new code`,
      dependsEscape: (list, b) => `a _Depends:_ that never reaches the baseline (task ${b}): ${list} — a wave can start them before it; add ${b} to it`,
      recheck: (d, list, slug) => `the differential check (task ${d}) has not passed again since a task after it was ticked or re-run (${list}) — run it again on the final code: ${DEV_SPEC} done ${slug} ${d} --run`,
      fence: (list) => `ticked before the [PORT] task they wait for (in brackets) had passed: ${list} — a task moved, +port turned off and on, or a checkbox edited by hand; check them against the baseline and the differential check`,
      // 1.36 review 1 — a differential check listed before the baseline (port-verify); next_task / next_action: the [PORT] task holding
      // the rest ticked but not verified; next_action before the finish: the differential check to re-run first
      verifyOrder: (d, b) => `the differential check (task ${d}) is listed before the baseline (task ${b}), so it holds nothing — move it after the port's tasks`,
      // 1.44: shared — how many tasks carry the anchor's number (the whole tasks.md; 0 when it is unique): `done` would reach only one of
      // them — renumber first
      naHeld: (n, a, slug, runnable, shared) => `Task ${n} waits for task ${a} (+port — port first, improve later): task ${a} is ticked but not verified, and only a passing run of its _Verify:_ opens the fence — ` +
        (shared ? `but ${shared} tasks are numbered ${a}, so a run recorded for #${a} reaches only one of them: renumber the tasks in .specs/${slug}/tasks.md so each number is unique (a plan change: /spec ${slug} tasks; doctor: duplicate-tasks), re-approve the tasks phase (/approve ${slug} tasks), then record task ${a}'s run.`
          : runnable ? `run it and record it: ${DEV_SPEC} done ${slug} ${a} --run.` : `it has no runnable _Verify:_ yet: write its command in tasks.md (a plan change, approved again), then ${DEV_SPEC} done ${slug} ${a} --run.`),
      naRecheck: (d, list, slug) => `The differential check (task ${d}) has not passed again since a task after it was ticked or re-run (${list}): run it again on the final code first — ${DEV_SPEC} done ${slug} ${d} --run —, then the project checks and /spec-finish ${slug} (the re-run is task activity: project checks run before it would have to run again). After any fix from here on (the review panel's included), run it once more before /spec-finish — a fix to a task listed before it is not asked for.`,
      // 1.36 review 2 — port-verify: no task under the differential check's heading cites a [PORT] criterion (its first task is taken);
      // next_action's finish step: the differential check again after any fix (port-recheck reads only the tasks listed after it)
      dUncited: (d) => `no task under the differential check's heading cites a [PORT] criterion, so its first task (task ${d}) is taken for the check — cite the [PORT] criteria in the _Requirements:_ of the task that runs the comparison, or a task before it in that section opens the fence for the improvements`,
      naFinishCheck: (d, slug) => `+port: after any fix from here on (the branch review's included), run the differential check (task ${d}) again on the final code — ${DEV_SPEC} done ${slug} ${d} --run — before /spec-finish ${slug}: port-recheck asks for it only after a task listed after it.`,
    },

    // Marker-shaped text on a task line that yields no marker (doctor malformed-markers).
    markerSyntax: {
      // checkbox lines the task scanner does not read as tasks (doctor unread-tasks).
      unreadTasks: (list) => `checkbox lines that are not tasks: ${list} — a task line is "- [ ] N. text" (a -, * or + bullet, then its number); these are never ticked, briefed or verified. Number them (or make them sub-steps of a task); a line indented 4+ spaces after a blank line, outside a list, is a code block — unindent it.`,
      doctor: (list) => `marker-shaped text on a task line yields no marker: ${list} — the tools read nothing there (no check runs, no file is traced). Write it as _Verify: <command>_ / _Implements: <path>_ / _Depends: 3_ (italics, the value inside).`,
      // a _Verify:_ value that looks garbled (doctor verify-suspicious)
      suspiciousVerify: (list) => `a _Verify:_ command looks garbled: ${list} — it starts with _ or * (a marker's delimiter read into it), holds a code span inside it (two commands written as one: give each its own _Verify:_; a command substitution reads better as $(…)), or has a quote with no partner. done --run runs it exactly as written: fix the marker.`,
      // an _Expect:_ value other than fail (doctor expect-value)
      expectValue: (list) => `an _Expect:_ value the tools don't know: ${list} — the only value is fail (_Expect: fail_: the task's run must FAIL, a test written before its fix); any other value leaves a task whose run must pass. Write _Expect: fail_, or drop the marker.`,
    },
    // A T-ID the test plan checks outside test code (load-test.md, evals/*.json) whose artifact is still the scaffold (doctor
    // outside-code-artifacts, a spec_finish warning).
    outsideCode: {
      doctor: (list) => `tests planned outside test code point at an artifact that is still a template: ${list} — fill it in (the real load run, the feature's own eval set) before calling them verified.`,
    },

    // A _Verify:_ command that pipes into another one (`npm test | tee log`): a pipeline's exit code is its LAST command's.
    verifyPipe: {
      brief: (cmds) => `⚠ ${cmds.map((c) => "`" + c + "`").join(", ")} ${cmds.length > 1 ? "pipe" : "pipes"} into another command: a pipeline's exit code is its LAST command's, so a failing check can exit 0 and read as verified. Drop the pipe, or run it under bash after \`set -o pipefail\` (cmd.exe has no pipefail) — the exit code you report must be the check's own.`,
      runHint: (cmd) => `⚠ \`${cmd}\` pipes into another command: the shell reports only the LAST command's exit code, so a failing check can be recorded as passing — drop the pipe, or start it with \`set -o pipefail;\` under bash (--shell bash); cmd.exe has no pipefail.`,
      doctor: (list) => `a _Verify:_ command pipes into another one — a failing check can exit 0 (a pipeline reports its LAST command's code): ${list}. Drop the pipe or use \`set -o pipefail\` (bash).`,
      completeNote: (n, cmd) => `Task ${n}: the recorded command pipes into another one (\`${cmd}\`) — its exit 0 is the LAST command's, so this pass may hide a failing check. Drop the pipe (or use \`set -o pipefail\` under bash) and re-run.`,
    },
    // a _Verify:_ / project check command holding a control character (shown with \u escapes) — doctor fails
    // verify-control; done --run / finish --run run nothing
    verifyControl: {
      doctor: (list) => `a command holds a control character (an escape sequence, a carriage return…) — a terminal shows another command than the one that runs: ${list}. Retype it as plain text; done --run / finish --run refuse it.`,
      run: (n, cmd) => `Task ${n}: its _Verify:_ command holds a control character (${cmd}) — a terminal would show another command than the one that runs. Nothing ran: retype it as plain text in tasks.md.`,
      checks: (list) => `Project check ${list}: its command holds a control character — a terminal would show another command than the one that runs. Nothing ran: set it again (${DEV_SPEC} init --check name="cmd").`,
    },

    // Project templates (.specs/templates/) — spec_templates / `dev-spec templates`, and the {{summary}} slot of a scaffold.
    templates: {
      noSummary: "[TBD]", // {{summary}} of a feature created without one: a generic slot, so the scaffold still reads 'placeholder'
      unknownArtifact: (a, list) => `Unknown template '${a}' — one of: ${list}, or steering/<file>.md.`,
      writeFailed: (rel, why) => `Could not write ${rel} (${why}).`,
      legacyFeature: ".specs/templates/ is the folder of a feature created before project templates existed (it holds a .state.json) — it stays that feature and is never read as templates. Rename it (" + DEV_SPEC + " feature rename templates <new-name>, or spec_feature rename) to use project templates.",
      builtIn: "built-in",
      override: "project",
      listHead: (lang, n) => `Templates for '${lang}' features — ${n} project override(s) in .specs/templates/ (a <lang>/ file wins over a shared one):`,
      ignored: (list) => `Ignored — not a template dev-spec knows: ${list}`,
      initDone: (n) => `${n} built-in template(s) copied into .specs/templates/ — edit them; new scaffolds use them from now on:`,
      initKept: (list) => `Kept (already there — never overwritten): ${list}`,
      initNothing: "Nothing copied — every template asked for is already in .specs/templates/.",
      checkNone: "No project template to check — .specs/templates/ holds no override (`" + DEV_SPEC + " templates init` copies the built-in ones).",
      checkHead: (n, errors, warnings) => `${n} template file(s) checked — ${errors} error(s), ${warnings} warning(s).`,
      appends: (file, list) => `${file}: the engine appends the ${list} section(s) itself (the template has no heading of theirs).`,
      problems: {
        empty: "empty — ignored; the built-in template is used instead.",
        "unknown-file": "not a template dev-spec knows (see spec_templates list) — ignored.",
        "unknown-variable": (v) => `{{${v}}} is not a template variable — it is left as is (known: {{name}} {{slug}} {{summary}} {{tracks}} {{lang}} {{date}}).`,
        "no-placeholders": "no [bracketed] slot and no > **TODO** line — an untouched scaffold would read as filled, and its gate could be approved unedited.",
        "missing-section": (marker, section) => `${marker} ${section} is missing — the template has other ${marker} headings, so the engine appends none of that track's sections and doctor fails on this one.`,
        "no-sentinel": (marker, section) => `${marker} ${section} has no > **TODO** line — a fresh feature would read the section as filled (the built-in template seeds one).`,
        "constitution-missing": "no Constitution Check section — doctor warns on every feature scaffolded from it.",
        "tradeoffs-missing": "no Alternatives & Trade-offs section — doctor warns (design-tradeoffs) on every feature scaffolded from it.",
        "risks-missing": "no Risks section — doctor warns (design-risks) on every feature scaffolded from it.",
        "reuse-missing": "no Reuse & Integration section — doctor warns (design-reuse) on every feature scaffolded from it.",
        "silent-missing": "no Silent Regressions section — a size m / l feature scaffolded from it gets the built-in one at the end (doctor warns design-silent-regressions until it is answered); add it where the template wants it.",
        "no-criteria": "no acceptance criterion (a US-n.AC-m line with SHALL) — nothing for EARS, trace_check or the test plan to follow.",
        "ac-duplicate": (ids) => `duplicate AC IDs: ${ids} — doctor fails on every feature scaffolded from it.`,
        "phantom-ac": (ids, file) => `cites AC IDs ${file} does not define: ${ids} — trace_check reports them as phantoms.`,
        "builtin-phantom": (file, ids) => `the built-in ${file} (not overridden) cites AC IDs this template does not define: ${ids} — override ${file} too, or keep those IDs.`,
        "phantom-test": (ids, file) => `makes green T-IDs ${file} does not define: ${ids} — trace_check reports them as unknown tests on every +tdd feature.`,
        "builtin-phantom-test": (file, ids) => `the built-in ${file} of a +tdd feature (not overridden) makes green T-IDs this template does not define: ${ids} — override ${file} too, or keep those IDs.`,
        "root-cause-missing": "no Root Cause section — the bugfix gate (doctor's root-cause) would fail on every bugfix until one is added.",
        "root-cause-filled": "Root Cause already reads as written (prose, no slot, no > **TODO** line) — a fresh bugfix would pass the root-cause gate before the cause is known.",
        "repro-missing": "no Reproduction section — doctor warns on every bugfix.",
        "repro-filled": "Reproduction already reads as written — a fresh bugfix would not ask for the steps.",
        "no-tasks": "no task line (- [ ] 1. …) — a scaffold from it has nothing to execute.",
        "no-active-tracks": "no 'Active Tracks' heading — spec_add_track can't record a track change in classification.md.",
        "filematch-no-pattern": "front matter says inclusion: fileMatch but gives no fileMatchPattern — the file is only listed on request.",
      },
    },

    // Project-defined tracks — track packs in .specs/tracks/<name>/: the blocks they scaffold, spec_tracks / `dev-spec tracks`,
    // doctor's track-pack-missing. The markers ([A11Y]), IDs, `> **TODO**` and the check codes stay English.
    trackPacks: {
      acHeading: "Acceptance Criteria (EARS)",
      taskHeading: (marker, title) => `Story US-1 — ${marker} ${title}`,
      todoLine: "> **TODO** — replace with real values (remove this line when done).",
      defaultCriterion: (title) => `THE SYSTEM SHALL [the ${title} behavior this feature guarantees]`,
      defaultTask: (marker, title) => `[US1] Meet the ${marker} ${title} criteria — fill its design sections, implement and verify them`,
      rowLayer: "integration",
      rowDesc: "[behavior]",
      checklistItem: (n) => `${n} mandatory design section(s) filled (no TODO) — every criterion verified.`,
      steeringStub: (title, name) => `# ${title}\n\n<!-- The team's ${title} standards: every +${name} feature follows them (spec_task_brief quotes this file). -->\n- [fill me in]\n`,
      allFilled: (marker) => `all ${marker} sections filled`,
      statusSections: (marker, list) => `${marker} sections: ${list}`,
      missing: (list) => `track pack(s) not available: ${list} — the track is inactive for this feature until the pack is back (${DEV_SPEC} tracks check).`,
      missingAbsent: (name) => `+${name} (no .specs/tracks/${name}/ in this project)`,
      missingInvalid: (name, codes) => `+${name} (the pack is invalid: ${codes})`,
      // a pack from before 1.17 whose name is reserved now
      missingReserved: (name, slug, builtIn, since) => `+${name} (a track pack from before ${since || "1.17"} — '${name}' is a reserved name now${builtIn ? `, and the built-in +${name} track is NOT applied to this feature` : ""}: rename .specs/tracks/${name}/ (and its marker, if that is reserved too), then ${DEV_SPEC} add-track ${slug} <new-name> and ${DEV_SPEC} add-track ${slug} ${name} --remove${builtIn ? `; to adopt the built-in track instead: ${DEV_SPEC} add-track ${slug} ${name}` : ""})`,
      // a pack from before 1.19 (1.17 for [DIST]) whose MARKER is a built-in track's now
      missingReservedMarker: (name, marker, track, slug, since) => `+${name} (a track pack from before ${since || "1.19"} — its marker ${marker} is the built-in +${track} track's now, so the pack is ignored and its ${marker} sections don't count as +${track}'s: change the marker in .specs/tracks/${name}/track.json and in this feature's ${marker} headings, or adopt the built-in track: ${DEV_SPEC} add-track ${slug} ${track} (its sections are appended, the pack leaves this feature); to drop the pack: ${DEV_SPEC} add-track ${slug} ${name} --remove)`,
      nameRequired: "tracks init needs a name — " + DEV_SPEC + " tracks init <name> (spec_tracks {action: \"init\", name}).",
      unknownPack: (n, list) => `No track or track pack '${n}' — the project's packs: ${list}.`,
      legacyFeature: ".specs/tracks/ is the folder of a feature created before track packs existed (it holds a .state.json) — it stays that feature and is never read as packs. Rename it (" + DEV_SPEC + " feature rename tracks <new-name>, or spec_feature rename) to use track packs.",
      writeFailed: (rel, why) => `Could not write ${rel} (${why}).`,
      builtIn: "built-in",
      sectionCount: (n) => `${n} section(s)`,
      signalCount: (n) => `${n} signal(s)`,
      invalid: (n) => `invalid (${n} error(s)) — ignored; see ${DEV_SPEC} tracks check`,
      noPacks: "No track pack in .specs/tracks/ — `" + DEV_SPEC + " tracks init <name>` scaffolds one.",
      listHead: (builtIn, packs, valid) => `Tracks — ${builtIn} built-in, ${packs} project pack(s) in .specs/tracks/ (${valid} valid):`,
      checkNone: "No track pack to check — .specs/tracks/ holds none (`" + DEV_SPEC + " tracks init <name>` scaffolds one).",
      checkHead: (n, valid, errors, warnings) => `${n} track pack(s) checked — ${valid} valid, ${errors} error(s), ${warnings} warning(s).`,
      initDone: (name, n) => `Track pack +${name} scaffolded (${n} file(s)) — edit them; it is a valid track from now on:`,
      initKept: (list) => `Kept (already there — never overwritten): ${list}`,
      initNothing: (name) => `Nothing written — every file of the +${name} pack is already there.`,
      initNext: (name) => `Next: ${DEV_SPEC} tracks check · ${DEV_SPEC} add-track <feature> ${name} (spec_add_track), or name it when creating a feature.`,
      // The files `init` scaffolds (a = { name, token, title, lang }): a commented track.json and one example of each fragment.
      initJson: (a) => `// Track pack +${a.name} — a project-defined track (dev-spec 1.15). Data only: nothing in this folder is run.
// Guide: references/project-tracks.md · validate it: dev-spec tracks check (spec_tracks {action: "check"}).
{
  // = this folder's name: ^[a-z][a-z0-9]{1,19}$, never a built-in track (core tdd saas ai sec privacy dist api ui obs data port).
  "name": "${a.name}",
  // The stable, case-sensitive marker of its design sections, criteria and task block: [${a.token}].
  "marker": "${a.token}",
  // Shown in headings ("#### [${a.token}] ${a.title} — Acceptance Criteria (EARS)"); pt / es / pt-BR are optional.
  "title": { "en": "${a.title}" },
  // Classifier keywords, matched as whole words (inflections too): one "strong" keyword turns the track on, two "weak" ones do,
  // a "context" one only corroborates another. A keyword in CAPITALS is an acronym, matched case-sensitively.
  "signals": { "strong": [], "weak": [], "context": [] },
  // The mandatory design sections: design.md gets "## [${a.token}] <name>" + a > **TODO** line for each; doctor (${a.name}-sections)
  // and the design approval fail until every one is filled. syn: other headings that count (any language).
  "sections": [
    { "name": "Standards", "syn": [], "guidance": { "en": "The ${a.title} standards this feature meets, and how each one is verified." } },
    { "name": "Verification", "syn": [], "guidance": { "en": "Who checks it, with which tools, before the merge." } }
  ],
  // Optional: the steering file the track brings (.specs/steering/<file>, written from steering.md when a feature adds the track).
  "steering": "${a.name}.md"
}
`,
      initRequirements: (a) => `<!-- Track pack +${a.name}: the acceptance criteria every +${a.name} feature starts with — one list item = one criterion, in EARS.
     The engine numbers them after the feature's US-1 criteria (US-1.AC-n), under "#### [${a.token}] ${a.title} — Acceptance Criteria (EARS)".
     [Bracketed] slots stay template placeholders until the feature fills them. -->
- WHEN [trigger] THE SYSTEM SHALL [the ${a.title} behavior]
- THE SYSTEM SHALL [a ${a.title} property that always holds]
`,
      initTasks: (a) => `<!-- One list item = one task of the feature's "Story US-1 — [${a.token}] ${a.title}" block (numbered after its last task).
     {{ac1}}, {{ac2}}… = this pack's criteria as the feature numbers them, {{acs}} = all of them; {{t1}}… / {{tests}} = their planned
     tests (+tdd — a line naming none is left out). A task without _Requirements:_ gets {{acs}}. -->
- [ ] [the ${a.title} design decisions for this feature]
  - _Requirements: {{acs}}_
- [ ] [implement and verify the ${a.title} criteria]
  - _Requirements: {{acs}}_
  - _Makes green: {{tests}}_
`,
      initTestPlan: (a) => `<!-- One row = one planned test (+tdd features) — the built-in plan's six cells; the Test ID cell is renumbered after the plan's own. -->
| Test ID | Layer | Kind | Description | Covers (AC IDs) | File |
|---------|-------|------|-------------|-----------------|------|
| T-00 | integration | example | [the ${a.title} behavior, end to end] | {{ac1}} | \`tests/integration/...\` |
| T-00 | unit | property | [the always-true ${a.title} property] | {{ac2}} | \`tests/unit/...\` |
`,
      initChecklist: (a) => `<!-- One list item = one line of the feature's checklist.md ("- [ ] ${a.token}: …"). -->
- every [${a.token}] design section filled (no TODO) and reviewed.
- [the ${a.title} check the team runs before the merge]
`,
      initSteering: (a) => `# ${a.title}

<!-- The team's ${a.title} standards — every +${a.name} feature follows them (spec_task_brief quotes this file). -->
- [fill me in]
`,
      // A rule a track.json field breaks / why track.json is no JSON — the engine passes a code (+ its limit), never English text
      rule: (r) => {
        const x = r && typeof r === "object" ? r : { id: r };
        return ({
          name: "= the folder name", marker: "^[A-Z][A-Z0-9]{1,11}$", text: `2–${x.max} characters, one line, no [ ] < > \``,
          line: `one line, ≤ ${x.max} characters`, signals: "{ strong?, weak?, context? }", keywords: "[keyword, …]",
          sections: "[{ name, syn?, loose?, guidance? }, …] — at least one", section: "{ name, syn?, loose?, guidance? }",
          lead: "a name after its numbering / emoji / dash", texts: "[text, …]", guidance: `one line, ≤ ${x.max} characters, no <!-- -->`,
        })[x.id] || String(x.id);
      },
      jsonWhy: (a) => (a.why === "comment" ? "a /* comment is never closed" : a.why === "object" ? "not a JSON object"
        : a.line ? `a syntax error on line ${a.line}` : "a syntax error"),
      problems: {
        "linked-folder": "a link (symlink / junction) or a folder outside .specs/ — ignored: a pack is read from its own folder only.",
        "unknown-file": "not a pack file (track.json, requirements.md, tasks.md, test-plan.md, checklist.md, steering.md, <lang>/) — ignored.",
        "too-many-packs": (a) => `more than ${a.max} track packs — this one is ignored.`,
        "name-invalid": (a) => `'${a.name}' is not a track name (^[a-z][a-z0-9]{1,19}$ — lower-case letters and digits) — the pack is ignored.`,
        "name-reserved": (a) => `'${a.name}' is reserved (a built-in track, a word for one, or a word dev-spec uses) — the pack is ignored.`,
        "name-mismatch": (a) => `"name": "${a.name}" is not the folder name '${a.folder}' — the pack is ignored.`,
        "json-missing": "no track.json — the pack is ignored.",
        "json-invalid": (a) => `track.json is not valid JSON (${MSG.en.trackPacks.jsonWhy(a)}) — the pack is ignored.`,
        "too-big": (a) => `${a.file} is larger than ${a.max} bytes — the pack is ignored.`,
        "fragment-linked": (a) => `${a.file} is not a regular file inside .specs/ (a link, or a folder) — the pack is ignored.`,
        "field-missing": (a) => `"${a.field}" is missing (${MSG.en.trackPacks.rule(a.rule)}) — the pack is ignored.`,
        "field-invalid": (a) => `"${a.field}" is invalid (${MSG.en.trackPacks.rule(a.rule)}) — the pack is ignored.`,
        "marker-invalid": (a) => `marker '${a.marker}' is not ^[A-Z][A-Z0-9]{1,11}$ — the pack is ignored.`,
        "marker-reserved": (a) => `marker [${a.marker}] is taken by dev-spec (a built-in marker, a story / parallel tag or a generic slot) — the pack is ignored.`,
        "marker-duplicate": (a) => `marker ${a.marker} is already the +${a.other} pack's — markers are unique; this pack is ignored.`,
        "signal-invalid": (a) => `signals.${a.tier}: '${a.keyword}' is not a keyword (letters and digits with inner spaces, - ' . — 2 to 60 characters; always matched as a literal word, never as a pattern) — the pack is ignored.`,
        "too-many": (a) => `${a.field}: more than ${a.max} — the pack is ignored.`,
        "section-duplicate": (a) => `section '${a.name}' is named twice — the pack is ignored.`,
        "section-overlap": (a) => `sections '${a.other}' and '${a.name}' can answer the same heading ('${a.heading}'): a name or synonym that starts another's lets one heading fill both — rename one; the pack is ignored.`,
        "steering-invalid": (a) => `steering '${a.file}' is not a steering file name (lower-case letters, digits and -, ending in .md; not a device name) — the pack is ignored.`,
        "steering-shared": (a) => `steering ${a.file} is also a built-in steering file — whichever is written first is kept.`,
        "unknown-key": (a) => `unknown key "${a.key}" — ignored.`,
        "unknown-variable": (a) => `{{${a.v}}} is not a pack variable — left as is (known: {{ac1}}… {{acs}} {{t1}}… {{tests}} {{title}} {{marker}} {{name}} {{slug}}).`,
        "fragment-empty": (a) => `${a.file} holds nothing the engine reads — the built-in default is used instead.`,
        "fragment-row": (a) => `a ${a.file} row without the plan's six cells (Test ID | Layer | Kind | Description | Covers | File) — the pack is ignored.`,
        "fragment-ref": (a) => a.kind === "t" && a.file !== "tasks.md" ? `${a.ref} can't be used in ${a.file} — only tasks.md names the planned tests — the pack is ignored.`
          : `${a.ref} names nothing ${a.ctx ? "for " + a.ctx + " features" : "in the pack root"}: ${a.from || "the built-in default"} gives ${a.n} ${a.kind === "ac" ? "criterion(s)" : "planned test(s)"} — the pack is ignored.`,
        "section-name-lead": (a) => `section name '${a.name}' starts with numbering, an emoji or a dash — ignored when matching a heading: it counts as '${a.key}'.`,
        "section-core-name": (a) => `section '${a.name}' has the name of a core design heading ('${a.heading}') — only a heading carrying the pack's marker (or under one) counts; the core section never does.`,
      },
    },

    // Stakeholder export (spec_export / `dev-spec export`): the chrome of the generated document — the spec text is the user's.
    stakeholderExport: {
      autogen: "AUTO-GENERATED by dev-spec — do not edit by hand. Regenerate: spec_export (dev-spec export).",
      kicker: { feature: "Feature specification", bugfix: "Bugfix specification", change: "Change specification", project: "Project specification" },
      projectTitle: (proj) => `${proj} — specification overview`,
      generated: (date) => `generated ${date} from the project's specs (.specs/)`,
      meta: { id: "Feature", kind: "Kind", tracks: "Tracks", phase: "Phase", progress: "Progress", status: "Status", lang: "Language", overall: "Overall progress" },
      kind: { feature: "feature", bugfix: "bugfix", change: "change (size xs)" },
      progress: (done, total, pct) => `${done}/${total} tasks done · ${pct}%`,
      overall: (pct, complete, total, done, tasks) => `${pct}% · ${complete}/${total} features complete · ${done}/${tasks} tasks done`,
      sections: {
        contents: "Contents", summary: "Summary", stories: "User stories and acceptance criteria", successCriteria: "Success criteria", bug: "Bug report",
        design: "Design", testPlan: "Test plan", tasks: "Tasks", decisions: "Decisions", approvals: "Approvals", clarifications: "Open clarifications",
        roadmap: "Roadmap", backlog: "Backlog", catalog: "Living catalog",
      },
      cols: { task: ["#", "Task", "Status", "Verification"], approval: ["Phase", "Approved by", "When", "Notes"], roadmap: ["Feature", "Tracks", "Phase", "Progress", "Tasks", "Depends on"] },
      taskStatus: { done: "✅ done", open: "☐ open" },
      verification: { verified: "verified", nothing: "nothing to verify", open: "—", unverified: (why) => "⚠ not verified" + (why ? ` (${why})` : "") },
      phases: { classification: "Classification", requirements: "Requirements", design: "Design", "test-plan": "Test plan", "eval-plan": "Eval plan", tests: "Tests (Phase 4)", tasks: "Tasks", execution: "Execution sign-off" },
      planPhase: "Plan (change.md)", // a change's tasks phase: its whole plan
      criteria: "Acceptance criteria",
      forced: (ids) => `approved with --force (failing: ${ids})`,
      changedSince: "changed since this approval — to be re-reviewed",
      pending: "awaiting approval",
      template: "template — not written yet",
      supersededBy: (list) => `superseded by ${list}`,
      toBeSupersededBy: (list) => `to be superseded by ${list} (not shipped yet)`,
      supersedes: (list) => `supersedes ${list}`,
      blocked: (list) => `blocked by ${list}`,
      none: "Nothing.",
      noSummary: "No summary written yet.",
      noStories: "No user stories or acceptance criteria yet.",
      noDesign: "No design yet.",
      noTasks: "No tasks yet.",
      noApprovals: "No phase approved yet.",
      noClarifications: "None — no open [NEEDS CLARIFICATION] marker.",
      noFeatures: "No features yet.",
      theme: "Theme",
      print: "Print",
      wrote: (file) => `✎ wrote ${file}`,
      exportsIsFeature: (dir) => `${dir} is a feature folder from before dev-spec reserved the name 'exports' (it holds requirements.md / .state.json) — move or rename that folder by hand, then export again.`,
      exportsLinked: (rel) => `Refused to write ${rel}: .specs/exports/ or that file is a link (a symbolic link, a junction) or resolves outside .specs/ — replace it with a plain folder / file, then export again. Nothing was written.`,
      // html / md without write — a preview, not the whole document (an agent paid ~18k characters for a template-only feature)
      previewHint: (n, rel) => `A preview (the document's first ${n} characters, as markdown). write: true (--write) writes ${rel}; includeBody: true (--include-body) returns the whole document.`,
    },
    // Requirements traceability matrix (trace_check {matrix} / `dev-spec trace --matrix | --csv` / spec_export {format: "csv"}):
    // labels only — the IDs, the kind column (AC / EC / NFR / SC) and the JSON codes (status, gaps, reason) stay English.
    rtm: {
      title: "Traceability matrix",
      projectTitle: "Traceability",
      autogen: "AUTO-GENERATED by dev-spec — do not edit by hand. Regenerate: dev-spec export --csv (spec_export format csv).",
      cols: {
        feature: "Feature", id: "ID", kind: "Kind", requirement: "Requirement", status: "Status", gaps: "Gaps", template: "Template", design: "Design sections",
        tasks: "Tasks", tests: "Tests", testFiles: "Test files", evidence: "Latest evidence", decisions: "Decisions", supersedes: "Supersedes",
        supersededBy: "Superseded by", approvedAt: "Requirements approved", approvedBy: "Approved by", changed: "Changed since approval",
      },
      projectCols: ["Feature", "Requirements", "Verified", "Implemented", "Planned", "Untraced"],
      status: { verified: "verified", implemented: "implemented", planned: "planned", untraced: "untraced" },
      gap: {
        "no-task": "no task cites it", "no-test": "no test-plan row covers it", "no-coverage": "no task or planned test covers it",
        "no-coverage-sc": "no test-plan row or quickstart line covers it",
      },
      yes: "yes", no: "no", unknown: "unknown",
      forced: "forced",
      task: {
        verified: (n) => `#${n} verified`, nothing: (n) => `#${n} done (nothing to verify)`, open: (n) => `#${n} open`,
        unverified: (n, why) => `#${n} done, not verified${why ? ` (${why})` : ""}`,
      },
      evidence: (n, cmd, code, at, commit, expectedFail) => `#${n}: ${cmd} → exit ${code}${expectedFail ? " (red run, expected to fail)" : ""}${commit ? ` @${commit}` : ""}${at ? ` · ${at}` : ""}`,
      evidenceNote: (n, note, at) => `#${n}: note — ${note}${at ? ` · ${at}` : ""}`,
      notInCode: "in no test file",
      outsideCode: "run outside test code",
      template: "template — not written yet",
      supersededBy: (list) => `superseded by ${list}`,
      toBeSupersededBy: (list) => `to be superseded by ${list} (not shipped yet)`,
      changedSince: "changed since the requirements approval",
      legend: "One row per requirement ID. Tasks: ✅ verified · ⚠ done, not verified · ☐ open. Status: verified — every linked task done and verified; implemented — done, not all verified; planned — traced, work still open; untraced — a trace gap (named).",
      projectLegend: "Requirement IDs (AC / EC / NFR / SC) per feature, by traceability status — each feature's export has its matrix.",
      approvedLine: (at, by, forced) => `Requirements approved ${at} by ${by}${forced ? " (with --force)" : ""}.`,
      notApproved: "Requirements not approved yet.",
      // a change: its criteria are signed off with its plan (change.md, phase tasks)
      planApprovedLine: (at, by, forced) => `Plan (change.md) approved ${at} by ${by}${forced ? " (with --force)" : ""}.`,
      planNotApproved: "Plan (change.md) not approved yet.",
      changedSincePlan: "changed since the plan approval",
      none: "No requirement IDs yet.",
      cli: {
        head: (feature, tracks, c) => `Traceability matrix — ${feature} (${tracks}): ${c.rows} requirement(s) · ${c.verified} verified · ${c.implemented} implemented · ${c.planned} planned · ${c.untraced} untraced`,
        legend: "tasks: ✓ verified · ▲ done, not verified · ○ open",
        codeLegend: "tests: ✓ named in a test file · ✗ in no test file · ○ run outside test code",
        approved: (at, by, forced) => `requirements approved ${at} by ${by}${forced ? " (forced)" : ""}`,
        notApproved: "requirements not approved yet",
        planApproved: (at, by, forced) => `plan (change.md) approved ${at} by ${by}${forced ? " (forced)" : ""}`,
        planNotApproved: "plan (change.md) not approved yet",
        notes: { template: "template", superseded: (list) => `superseded by ${list}`, changed: "changed since approval" },
      },
    },
    // Release notes from the specs (spec_export {format: "changelog"} / `dev-spec changelog`): headings localized, IDs English-stable.
    // dev-spec buttons / demo / comment (1.64): the running screen, the client's video, the plan in the browser
    browser: {
      err: {
        "no-playwright": (cmd) => `This needs Playwright, once on this machine — dev-spec installs nothing by itself. Run: ${cmd} (it uses the Chrome or Edge you already have), or name a folder that has it: --playwright <folder>.`,
        "no-browser": (e) => `No browser could be opened (Playwright's Chromium, Chrome, Edge): ${e}`,
        "bad-url": (u) => `'${u}' is not a web address (http:// or https://).`,
        "url-credentials": () => "The address holds a user name or a password: put the login in the steps file, the password with withEnv.",
        "not-local": (u) => `'${u}' is not on this machine. This is for the app running here; for a test site of yours that is online, add --remote.`,
        "no-file": (f) => `${f} was not found.`,
        "bad-file": (f) => `${f} is not a steps file this command reads (JSON, at most 256 KB).`,
        "bad-json": (f, e) => `${f} is not valid JSON: ${e}`,
        "bad-key": (f, k) => `${f}: '${k}' is missing, unknown or not valid.`,
        "no-steps": (f) => `${f} has no steps.`,
        "too-many-steps": (f, n) => `${f} has more than ${n} steps.`,
        "bad-step": (f, n, what) => `${f}, step ${n}: '${what}' is not valid — one action per step, and a target like {"role": "button", "name": "Pay"}, {"label": "E-mail"} or {"text": "Thank you"}.`,
        "missing-env": (l) => `The steps read from the environment what is not set: ${l}.`,
        "step-failed": (part, n, e) => `${part === "steps" ? "Step" : "Step of '" + part + "',"} ${n || ""} did not work: ${e}`,
        "secret-visible": (n) => `Step ${n} puts a password (a value of withEnv) on the screen: it would be readable in the video, so nothing was kept. Log in under "login" (it is not recorded).`,
        "no-answer": (u, e) => `${u} did not answer: ${e}`,
        "out-taken": (f) => `${f} is already there and is not one of dev-spec's own recordings, so nothing was recorded. Choose another folder with --out.`,
        "busy": (f) => `${f} is open in another program. Close it and run the command again: the recording that was there is as it was.`,
        "no-fence": () => "The browser did not go through dev-spec's own proxy, so nothing could be promised about what leaves the page. No button was pressed.",
        "no-recorder": (cmd) => `Playwright's recorder is missing. Run once: ${cmd}`,
        "bad-out": (d) => `${d} is not a folder that can be written.`,
      },
      onScreen: (l) => `On the screen there is: ${l}`,
      picture: (f) => `Picture: ${f}`,
    },
    buttons: {
      heading: (title, n, ms) => `${title} — ${n} control(s) pressed one at a time, in ${ms} s`,
      suspects: (n) => `To look at (${n}):`,
      noSuspects: "No control does nothing, fails or undoes itself.",
      rest: "The others — does each do what its name says?",
      none: "No button or link was found on this screen.",
      status: { nothing: "does nothing", undone: "undoes itself", error: "fails", covered: "can't be pressed", lost: "came and went", works: "works", disabled: "disabled", outside: "not opened", "not-reached": "not pressed: out of time" },
      effect: {
        goes: (u, t) => `opens ${u}${t ? ` ("${t}")` : ""}`, answers: (u, s) => `${u} answered ${s}`, leaves: (u) => `leaves the app: ${u}`, notOpened: (u) => `goes to ${u} (not opened: the address looks like an action)`,
        sends: (m, u, really) => `${really ? "sent" : "would send"} ${m} ${u}${really ? "" : " (cut: nothing left)"}`, tab: (u) => `opens another tab: ${u}`, shows: (l) => `shows "${l.join("\", \"")}"`, hides: (l) => `hides "${l.join("\", \"")}"`,
        changes: () => "changes the page", look: () => "changes how the page looks", own: () => "changes its own state", ownLook: () => "only its own look changed", needs: (l) => `asks to fill in: ${l.join(", ") || "a field"}`, copies: () => "copies to the clipboard", prints: () => "prints",
        focus: (w) => `puts the cursor on ${w}`, jumps: (w) => `jumps to ${w}`, scrolls: () => "scrolls the page", asks: (t) => `asks "${t}" (answered no)`, says: (t) => `says "${t}"`, downloads: () => "downloads a file", live: () => "sends a live message", full: () => "fills the whole screen", plays: () => "plays or pauses a video or a sound", stirs: () => "only what already changes by itself changed", toTop: () => "only goes to the top of the page",
        reads: (u, stirred) => `reads ${u}${stirred ? "" : ", and nothing changes on the screen"}`, counts: (h) => `only tells ${h}`, log: (t) => `error in the console: ${t}`, throws: (t) => `error in the page: ${t}`, flashed: (l) => `"${l.join("\", \"")}" appears and goes away`, coveredBy: (t) => `${t} is over it`, cantPress: (t) => t,
      },
      frames: (n) => `${n} embedded frame(s) were not walked.`,
      truncated: (n) => `${n} more control(s) were not pressed: --max <n>`,
      cut: "What a button would send was cut before it left: nothing was ordered, deleted or sent. With disposable data, --allow-writes lets it through.",
      pictures: (d) => `Pictures: ${d}`,
    },
    demo: {
      step: (n, all, say) => `  ${n}/${all}${say ? `  ${say}` : ""}`,
      wrote: (d, s, n) => `✎ ${d} — ${s} s of video, ${n} picture(s)`,
      send: (f) => `To send: ${f} (one file, it opens in any browser)`,
      noMp4: "ffmpeg is not on this machine: the video is a WebM, which some iPhones do not play. With ffmpeg installed, the same command makes an MP4.",
      kept: "The last good recording was kept.",
    },
    testReview: {
      step: {
        copying: () => "Copying the project (yours is only read)…",
        clean: () => "Running the tests as they are…",
        cleaned: (x) => `${x.passed} of ${x.tests} tests pass in the copy (${x.seconds} s).`,
        marked: (x) => `${x.places} places to break, in ${x.files} files. One more run, to see which test runs which…`,
        recorded: (x) => `${x.judged} tests to try, each with one thing broken at a time…`,
        round: (x) => `  round ${x.n}: ${x.noticed} of ${x.asked} noticed (${x.seconds} s)`,
        restored: (x) => `  the tests changed ${x.count} file(s) of the copy: put back`,
        "no-result": (x) => `  a run gave no result${x.late ? " (stopped at its time limit)" : ""}: ${x.log}`,
      },
      err: {
        "no-git": (d) => `${d} is not in a git repository: git says which files are the project's and which are private.`,
        "no-suite": () => "No tests this command can drive were found here: it reads Jest, Vitest, PHPUnit 10 or later and cargo test, installed in the project.",
        "which-suite": (l) => `This project has ${l.length} test suites. Choose one: ${l.map((s) => "--suite " + s).join(" · ")}`,
        "bad-suite": (s, l) => `'${s}' is not one of this project's test suites: ${l.join(" · ")}`,
        busy: (d) => `Another review is working in ${d}. Wait for it, or stop it.`,
        "no-tests": (f) => `The tests gave no result in the copy. What they said: ${f}`,
        "all-red": (n, f) => `None of the ${n} tests passes in the copy, so nothing can be judged. What they need may be ignored by git (--with <file or folder>), a secret or a program. What they said: ${f}`,
        "no-code": () => "No code of this suite was found to break.",
        "no-parser": () => "The code can't be read: a JavaScript project needs its own 'typescript' installed, a PHP one a working 'php'.",
        "marks-broke-it": (f) => `The marked copy fails to start, so nothing can be judged. What it said: ${f}`,
        "not-reached": (n, k) => `Only ${k} of ${n} tests reached the project's code: this suite runs it somewhere else (a build, another process, a browser), where this review can't follow.`,
        "not-md": (f) => `${f}: the report is a .md file.`,
        "not-ours": (f) => `${f} is there already and is no report of this command: it stays as it is. Give another name.`,
        "bad-with": (f) => `--with ${f}: not a file or folder inside this project.`,
        "old-rust": (f) => `This Rust is too old for the review: it takes 1.79 or later. What it said: ${f}`,
        "rust-risk": () => "This is a Rust suite. While the code is broken, the review stops the project's own code from writing elsewhere, starting a program or connecting — but not a crate it uses that does so by itself. If nothing these tests reach could delete or send something real, say so with --trust-crates.",
      },
      title: (p, s) => `Test review — ${p} · ${s}`,
      nothing: "Nothing was changed or deleted: these are candidates, each one your decision.",
      how: "Each test ran in a copy with one thing broken for it alone — a function that answers nothing, or the opposite, a condition turned round. A test that stays green whatever breaks protects nothing.",
      counted: (t) => `${t.all} tests · ${t.judged} tried with the code broken${t.red ? ` · ${t.red} not green to begin with` : ""}`,
      partial: (n) => `Time ran out before everything was asked (${n} tries). Every test was first tried with everything broken at once, so the ones that notice nothing are what it finds first; the same command goes on from here.`,
      unread: (n, l) => `${n} code file(s) could not be read and stayed whole, so no test was called useless on what it checks there: ${l.join(", ")}`,
      lists: { remove: "May go", merge: "May be merged", strengthen: "To strengthen", functions: "Code no test would miss", look: "To read", unknown: "Not judged" },
      about: {
        remove: "They notice nothing, and what they run another test does check.",
        merge: "Another test noticed everything this one did, and the two are written the same but for their values: one test with a table.",
        strengthen: "They stay green with the code broken, and no other test notices either — or their name says they protect something important. Better made to work than deleted.",
        functions: "Tests run these functions, and all stay green when they do nothing.",
        look: "They run no code of the project, so breaking it says nothing about them. Some guard what no function does (every text translated, an installer's options); others only see that the words did not change.",
        unknown: "No conclusion about these — not a sign that they are useless.",
      },
      why: { silent: "stays green however the code breaks", absent: "it only checks that something is not there: it passes too when the code gives nothing", loop: "its checks are inside a loop: over an empty list it checks nothing", bare: "it checks nothing: it only sees a crash", shared: "runs only what the other tests run too (a set-up): read what it compares", constant: "only compares fixed values", own: "runs no function of the project: it may check that a file is there, or its own data", text: "reads files as text" },
      unknown: { outside: "they, or their file's set-up, start programs, use the network or write elsewhere", setup: "the code runs before the test starts", marked: "go red in the marked copy: they need another test file to run first, or the exact text or speed of the code", rough: "go red with everything broken at once, and one thing at a time was not tried enough — no sign that they are useless", few: "too little could be tried", together: "run at the same time as others of their file: whose code broke can't be told", unread: "may check code that could not be read", unfound: "their place in the file could not be found (two of one name, a name made while running)", lost: "gave no result in the marked copy" },
      protects: { money: "money", security: "security", data: "data", bug: "an old bug" },
      protectsLine: (l) => `it says it protects: ${l.join(", ")}`,
      sameAs: (n, f) => `repeats "${n}"${f ? ` (${f})` : ""}`,
      onlyOne: (l) => `the only test of: ${l.join(", ")}`,
      inner: (n, k) => (k > 1 ? `${k} small functions without a name` : "a small function without a name") + (n ? ` inside ${n}` : ""),
      ranBy: (n) => `${n} test(s) run it`,
      near: (n) => `${n} other pair(s) go the same way through the code but check something of their own: they stay as they are.`,
      more: (n) => `… and ${n} more in the report`,
      none: "none",
      clean: "Nothing to remove, merge or strengthen was found.",
      wrote: (f) => `Report: ${f}`,
      cleared: (n) => `${n} kept copy(ies) removed.`,
    },
    commentPage: {
      kicker: "Your comments",
      how: "Move over a paragraph and press Comment, or select a few words first.",
      changed: (n) => `${n} part(s) changed since you last saw it.`,
      changedTag: "changed",
      comment: "Comment", whole: "Comment on the whole", fine: "It's fine as it is",
      notApproval: "This sends comments. It approves nothing: you still do that in the chat.",
      page: { send: "Send comments", remove: "Remove", placeholder: "What would you change here?", sent: "Sent. Go back to the chat — when there is a new version, this page loads it by itself.", sentFine: "Noted. Go back to the chat: the approval is asked there.", lost: "It could not be sent: the page was closed on the other side. Your comments are kept here — ask for the page again." },
      badFile: (f) => `${f} is not a text file (.md, .markdown or .txt).`,
      tooBig: (f) => `${f} is over 1 MB.`,
      badPhase: (p, l) => `'${p}' has no document to comment on: ${l}.`,
      empty: (f) => `${f} is empty or does not exist yet: nothing to comment on.`,
      open: (u) => `Open in the browser: ${u}`,
      waiting: "Waiting for the comments…",
      timeout: "Nobody answered in time: the page was closed. What was written is kept in the browser — run the same command to go on.",
      noServer: (e) => `The page could not be served on this machine: ${e}`,
      fine2: "No comments: it is fine as it is. (This is not an approval.)",
      heading: (n, f) => `${n} comment(s) on ${f}:`,
      line: (n) => `line ${n}`, onWhole: "on the whole",
    },
    releaseReport: {
      kicker: "What's new",
      sections: { new: "New", improved: "Improved", fixed: "Fixed", internal: "Internal only" },
      views: { version: "This version", last: "Since the last report", all: "Since the beginning" },
      sinceReport: (v, d, n) => `Since the report of version ${v}, ${d}${n > 1 ? ` — ${n} versions` : ""}.`,
      firstReport: "This is the first report.",
      sinceStart: (d) => `From the first version told here, ${d}.`,
      numVersions: (n) => (n === 1 ? "version" : "versions"),
      before: "Already there before",
      demo: "See it working",
      autogen: (v) => `AUTO-GENERATED by dev-spec — do not edit by hand: edit notes.md, then dev-spec release ${v} --write.`,
      hint: "For the client: plain words, what they can do now, no code, no IDs. Replace every TODO, then: dev-spec release <version> --write",
      internalHint: "- slug — what shipped and the client would not notice: it is left out of the report",
      todoSummary: "TODO: two or three sentences — what this version brings and to whom.",
      todoItem: { new: "TODO: what they can do now that they could not before.", improved: "TODO: what is better, as they will notice it.", fixed: "TODO: what went wrong and now works." },
      check: {
        title: () => "The first line must be `# <Project> <version> — <YYYY-MM-DD>`, with this version's number.",
        day: (n, l) => `Line ${n}: '${l}' is not a real date (YYYY-MM-DD).`,
        section: (n, l) => `Line ${n}: unknown section '${l}' — use New, Improved, Fixed or Internal only.`,
        item: (n, l) => `Line ${n}: '${l}' is not an item — write it as \`- **Title** — text\`.`,
        summary: () => "The summary is still to be written.",
        todo: (n, t) => `Line ${n}: ${t ? `'${t}'` : "an item"} still needs its title or its text in plain words.`,
        empty: () => "No item under New, Improved or Fixed.",
        missing: (f, t) => `'${t}' shipped and no line tells it — add one with _Feature: ${f}_, or list ${f} under Internal only.`,
        "not-shipped": (f) => `'${f}' has not shipped (no finish, no execution sign-off) — take its line out, or take out the _Feature:_ marker if it was delivered outside the specs.`,
        marker: (n, s) => `Line ${n}: the mark of the feature '${s}' is not written as _Feature: ${s}_ — the client would read it.`,
        earlier: (v, n, t) => `Version ${v}, which this report tells again, has ${n} thing(s) to fix: ${t} See them: ${DEV_SPEC} release ${v}`,
        early: (f, v) => `A change to '${f}' was delivered after version ${v} named it: if that line did not tell it, tell it here.`,
        unfinished: (f) => `'${f}' has a change that is not finished: tell only what already works.`,
        skipped: (l, d) => `Shipped before ${d}, the _Since:_ day of these notes, and told in no version: ${l}.`,
        since: (f) => `--since only starts a draft: these notes exist, so it changed nothing. The day is the _Since:_ line of ${f}.`,
        later: (f, d) => `Shipped after ${d} and not told: ${f} — change the date in the title to include it, or leave it for the next version.`,
        jargon: (t, w) => `'${t}' holds '${w}': a client does not know what that is.`,
        "demo-big": (f) => `The video is too big to go inside the page: send ${f} together with report.html.`,
        twice: (a, b) => `Versions ${a} and ${b} carry the same report number: ${b} counts as not told yet. If its report was sent too, give its _Reported:_ line the next number.`,
        unreadable: (v) => `The notes of version ${v} have no readable title line: that version is left out.`,
      },
      badVersion: (v) => `'${v}' is not a version name: letters, digits, '.', '_', '+' or '-', at most 60 characters.`,
      badSince: (v) => `since: '${v}' is not a date (YYYY-MM-DD).`,
      noNotes: (v) => `Version ${v} has no notes yet — start with: ${DEV_SPEC} release ${v} --write`,
      exists: (f) => `${f} already exists — nothing was written.`,
      changed: (f) => `${f} changed while the report was being made — run it again.`,
      notReady: (n) => `The report was not written: ${n} thing(s) to fix in the notes.`,
      cli: {
        none: `No version told yet. Start one: ${DEV_SPEC} release <version> --write`,
        untold: "Shipped and told in no version yet:",
        reported: (d) => `reported on ${d}`, notReported: "no report yet",
        line: (v, d, n, i, f, r) => `${v} · ${d} · ${n} new · ${i} improved · ${f} fixed · ${r}`,
        draft: (f) => `✎ ${f} — write each TODO in plain words, then run the same command again`,
        wouldDraft: (v, n) => `${v}: no notes yet; ${n} shipped item(s) to tell. Make the draft: ${DEV_SPEC} release ${v} --write`,
        ready: (v) => `${v}: the notes are complete. Make the report: ${DEV_SPEC} release ${v} --write`,
        wrote: (f) => `✎ ${f} — open it in the browser; it is one file, ready to send`,
        views: (a, b, c) => `This version: ${a} · since the last report: ${b} · since the beginning: ${c}`,
      },
    },
    releaseNotes: {
      title: (proj) => `Release notes — ${proj}`,
      autogen: "AUTO-GENERATED by dev-spec — do not edit by hand. Regenerate: spec_export {format: \"changelog\", write: true} (dev-spec changelog --write).",
      sinceDate: (d) => `Changes since ${d}`,
      sinceLast: (d) => `Changes since the last release notes (${d})`,
      all: "Every change the specs record",
      generated: (d) => `generated ${d}`,
      added: "Added",
      changed: "Changed",
      fixed: "Fixed",
      none: "Nothing.",
      rootCause: (t) => `Root cause: ${t}`,
      noRootCause: "root cause not written in bug.md",
      changeRequest: (n, phase, d) => `change request #${n} (${phase}, ${d})`,
      crParts: { added: (l) => `added: ${l}`, modified: (l) => `modified: ${l}`, removed: (l) => `removed: ${l}`, reopened: (l) => `tasks reopened: ${l}` },
      wrote: (file, a, c, f) => `✎ wrote ${file} — ${a} added · ${c} changed · ${f} fixed`,
      nothingToWrite: (file) => `Nothing to report since then — ${file} was not written and meta.changelogAt is unchanged.`,
      badSince: (v) => `since: '${v}' is not an ISO date (YYYY-MM-DD, or a full ISO timestamp), 'last' or 'all'.`,
      noLast: "No release notes were written yet (roadmap.json meta.changelogAt is unset) — every change is listed.",
    },
    // Gherkin export (spec_export {format: "gherkin"}): the comment lines of the .feature file — the Gherkin keywords
    // are Gherkin's own dialect (export.js GHERKIN_DIALECT), the steps the spec's EARS clauses.
    gherkin: {
      autogen: "AUTO-GENERATED by dev-spec — do not edit by hand. Regenerate: spec_export {format: \"gherkin\"} (dev-spec export <feature> --gherkin).",
      source: (rel) => `Source: ${rel} — one scenario per current acceptance criterion; EARS → Given (WHILE / WHERE / IF) · When (WHEN) · Then (the SHALL clause).`,
      summaryLabel: "Summary",
      template: (id) => `${id} — template, not written yet: left out`,
      superseded: (id, by) => `${id} — superseded by ${by} (shipped): left out`,
      unsplit: "EARS clauses not split cleanly — the whole criterion is one Then step",
      noScenarios: "No current acceptance criterion yet.",
      spike: (slug) => `'${slug}' is a spike — it has no acceptance criteria to export as Gherkin (spec_export {name: "${slug}"} without format gherkin exports its document).`,
      wroteMany: (n, scenarios) => `✎ wrote ${n} .feature file(s) — ${scenarios} scenario(s)`,
      noFeatures: "No active feature with acceptance criteria to export.",
    },
    // tracker CSV (spec_export {format: "jira" | "linear"}): the text dev-spec adds to the work items; the column
    // names are the importers' own (English — never translated).
    trackerCsv: {
      autogen: "AUTO-GENERATED by dev-spec — do not edit by hand; leave this column unmapped. Regenerate: spec_export {format: \"jira\" | \"linear\"} (dev-spec export --tracker jira|linear).",
      featureLine: (rel, tracks, phase, done, total) => `dev-spec feature ${rel} · tracks ${tracks} · phase: ${phase} · ${done}/${total} tasks done`,
      acceptance: "Acceptance criteria:",
      taskLine: (rel, n) => `dev-spec task #${n} — ${rel}`,
      wrote: (file, n) => `✎ wrote ${file} — ${n} work item(s)`,
    },
    // the decision log as Architecture Decision Records (spec_export {format: "adr"}): MADR's section headings and the
    // labels around them. The front matter (status / date and their values), ADR numbers, D-n IDs and file names stay English.
    adr: {
      autogen: "AUTO-GENERATED by dev-spec from the decision log (.specs/<feature>/decisions.md) — record decisions there (spec_decide), never in this file. Regenerate: spec_export {format: \"adr\"} (dev-spec export --adr --write).",
      h: { context: "Context and Problem Statement", outcome: "Decision Outcome", consequences: "Consequences", more: "More Information" },
      labels: { status: "Status", date: "Date", supersedes: "Supersedes", feature: "Feature", entry: "Decision log", affects: "Affects" },
      accepted: "Accepted",
      supersededBy: (ref) => `Superseded by ${ref}`,
      indexTitle: (name) => `Architecture Decision Records — ${name}`,
      indexIntro: (feature, log) => `The decisions of ${feature}, one MADR file each, from its [decision log](${log}). An ADR's number is its decision's: D-3 → 0003.`,
      projectIntro: "Every feature's decisions, one MADR file each, numbered per feature: an ADR's number is its decision's (D-3 → 0003).",
      cols: ["ADR", "Title", "Status", "Date"],
      projectCols: ["Feature", "ADR", "Title", "Status", "Date"],
      archived: "archived",
      discoveries: (list) => `Not exported as ADRs — discoveries (what was learnt, not decided): ${list}.`,
      duplicates: (list) => `Written more than once in decisions.md — only the first entry is exported: ${list}.`,
      nothing: "No decision recorded yet — no ADR to export.",
      removed: (file) => `✗ removed ${file} — no decision backs it any more`,
      stale: (file) => `stale: ${file} — --write removes it (no decision backs it any more)`,
      summary: (n, w, u, r) => `ADRs: ${n} — ${w} file(s) written · ${u} unchanged · ${r} removed`,
    },
    // milestones (spec_roadmap_edit {kind: "milestone"}; roadmap.json meta.milestones): the status codes stay English (on-track · at-risk ·
    // late · done), these are their labels.
    milestone: {
      title: "Milestones",
      cols: ["Milestone", "Date", "Features", "Done", "ETA", "Status"],
      status: { "on-track": "on track", "at-risk": "at risk", late: "late", done: "done" },
      archivedLabel: "archived",
      line: (name, date, done, total, eta, status, feats, archived) => `${name} — ${date} · ${done}/${total} feature(s) done · ETA ${eta || "—"} · ${status} · ${feats || "—"}${archived ? ` (archived: ${archived})` : ""}`,
      head: (n, today) => `${n} milestone(s) — today ${today}:`,
      none: "No milestones yet — add one: " + DEV_SPEC + " milestone add <name> <YYYY-MM-DD> <features…> (spec_roadmap_edit {kind: \"milestone\", action: \"add\", name, date, features}).",
      added: (name, date, list) => `Milestone '${name}' added — ${date}: ${list}`,
      updated: (name, date, list) => `Milestone '${name}' updated — ${date}: ${list}`,
      removed: (name) => `Milestone '${name}' removed.`,
      attention: {
        late: (date, done, total, eta) => `milestone late — its date ${date} has passed with ${done}/${total} feature(s) done${eta ? ` (ETA ${eta})` : ""}`,
        "eta-after-date": (date, eta) => `milestone at risk — the latest ETA of its features (${eta}) is after its date ${date}`,
        "eta-unknown": (date, eta, list) => `milestone at risk — no ETA yet for ${list} (due ${date}): not enough velocity data, or no tasks yet`,
        "no-features": (date) => `milestone at risk — it has no active feature left (due ${date})`,
        invalid: (n, names, rel) => `${n} invalid entr${n === 1 ? "y" : "ies"} (${names}) in ${rel} — ignored: no status, and a feature's rename / archive / remove / restore doesn't follow in ${n === 1 ? "it" : "them"}; fix ${n === 1 ? "it" : "them"} by hand (a valid name, a real YYYY-MM-DD day, lists of feature slugs, one entry per name).`,
        notList: (rel) => `${rel} → meta.milestones is not a list — no milestone is read, and a feature's rename / archive / remove / restore doesn't follow in it; fix it by hand.`,
      },
      nameRequired: "Name the milestone (name).",
      badName: (v) => `invalid milestone name '${v}' — letters, digits, spaces and . _ : # ( ) + - (up to 60 characters, starting with a letter or a digit).`,
      badDate: (v) => `date: '${v}' is not a day in YYYY-MM-DD form (e.g. 2026-10-31).`,
      noFeatures: "Name at least one feature of the milestone (features).",
      unknownFeatures: (list) => `Every milestone feature must be an existing active feature — not found: ${list}`,
      tooMany: (max) => `at most ${max} milestones — remove one first (${DEV_SPEC} milestone rm <name>).`,
      tooManyFeatures: (max) => `at most ${max} features per milestone.`,
      notFound: (name, list) => `No milestone '${name}' (milestones: ${list}).`,
      badStored: (rel) => `${rel} → meta.milestones is not a list of {name, date, features} as milestone add writes them (a valid name, a real YYYY-MM-DD day, one entry per name) — fix it by hand; refusing to change it.`,
      notesTitle: (title, name) => `${title} — ${name}`,
      notesScope: (name, date, list) => `Milestone ${name} (${date}): ${list}`,
      notesAutogen: "AUTO-GENERATED by dev-spec — do not edit by hand. Regenerate: spec_export {format: \"changelog\", milestone, write: true} (dev-spec changelog --milestone <name> --write).",
      nothingToWrite: (file) => `Nothing to report for this milestone — ${file} was not written.`,
    },

    // Team governance (approvals by role — roadmap.json meta.approvalRoles) and the fast-forward approval (spec_approve {through}).
    governance: {
      rolesShape: "approvalRoles must map phases to role lists, e.g. {\"requirements\": [\"product\"], \"design\": [\"tech\", \"security\"]} (CLI: --roles requirements=product,design=tech+security; --roles none clears them)",
      rolesPhase: (phase, known) => `approvalRoles: unknown phase '${phase}' (known: ${known})`,
      rolesEmpty: (phase) => `approvalRoles.${phase}: name at least one role`,
      badRole: (role) => `invalid role name '${role}' — use letters, digits, '-', '_' or '.' (at most 40 characters)`,
      rolesSet: (summary) => `Approval roles: ${summary} — each listed phase counts as approved only once every role has signed off its current content (spec_approve {role} / --role).`,
      rolesCleared: "Approval roles cleared — every phase takes a single approval again.",
      phaseRequired: "Name the phase to approve — or through: <phase> (CLI: --through <phase>) to fast-forward up to it.",
      roleRequired: (phase, slug, roles) => `'${phase}' is signed off per role (${roles}) — say which role you sign for: /approve ${slug} ${phase} --role <role> (spec_approve {role}). Nothing recorded.`,
      roleNotListed: (role, phase, roles) => `'${role}' is not a role that signs off '${phase}' (roles: ${roles}) — nothing recorded.`,
      missing: (list) => `${list.length > 1 ? "missing roles" : "missing role"}: ${list.join(", ")}`,
      stepForced: (ids) => ` (forced: ${ids.join(", ")})`,
      signedOff: (phase, slug, role) => `Signed off '${phase}' for ${slug} as ${role} ✓`,
      signedForced: (ids) => `Signed off with force — the failing checks are recorded with the sign-off: ${ids}.`,
      stillPending: (phase, missing) => `'${phase}' stays pending until every role has signed off its current content — ${missing}.`,
      approvedByRoles: (phase, roles) => `'${phase}' is approved — every role signed off the current content: ${roles}.`,
      // one person signing a phase for two required roles — a warning, never a refusal
      sameSigner: (by, phase, roles) => `Note: ${by} signed '${phase}' for several roles (${roles}) — role sign-offs are meant to come from different people.`,
      staleSignOffs: (list) => `sign-offs made before the artifact changed no longer count (re-sign the current content): ${list}`,
      resigning: (list) => `re-sign in progress (the phase stays approved as it was until every role has signed the new content): ${list}`,
      unsigned: (list) => `approved without the role sign-offs now required (approved before the roles were configured or changed — counted as approved by an unknown role; ask each role to re-sign): ${list}`,
      approveRoles: (phase, slug, missing, signed, first) => `Review & sign off '${phase}' — ${missing}${signed ? ` (signed: ${signed})` : ""}: /approve ${slug} ${phase} --role ${first}.`,
      // every required role signed the current content, yet the phase has no approval (the sign-offs were recorded
      // apart: on two branches git merged, or before a role was dropped). Any of them signs again and the phase is approved.
      signedAll: (roles) => `every role signed: ${roles} — not approved yet`,
      signoffsComplete: (list, cmd) => `every role signed off, but the phase was never approved (the sign-offs were recorded apart — on two merged branches, or before a role was dropped): ${list} — one of those roles signs again to complete it: ${cmd}`,
      completeSignoffs: (phase, slug, signed, first) => `Every role has signed off '${phase}' (${signed}), but it isn't approved yet — the sign-offs were recorded apart (two merged branches?). One of them signs again to complete it: /approve ${slug} ${phase} --role ${first}.`,
      roadmapAwaiting: (list) => `awaiting role sign-off: ${list}`,
      resignHint: (list, cmd) => `Each role signs the new content again — ${list}: ${cmd}.`,
      ffBoth: "Pass either a phase or through (the fast-forward), not both.",
      ffExecution: "The fast-forward covers the planning phases only (through 'tasks' at most) — sign off 'execution' on its own, after /spec-finish.",
      ffNotActive: (phase, slug) => `'${phase}' is not an approvable phase of '${slug}' right now (its track is off, or the plan it signs off doesn't exist yet) — nothing approved.`,
      ffNothing: (slug, through) => `Nothing to fast-forward: every active phase of '${slug}' through '${through}' is already approved.`,
      ffDone: (slug, list, through) => `Fast-forward '${slug}': approved ${list}, in order, each through its own gate — every phase through '${through}' is approved.`,
      ffStopped: (slug, phase, list, why) => `Fast-forward '${slug}' stopped at '${phase}'${list ? ` (approved before it: ${list})` : " (nothing approved)"} — ${why}`,
      ffWhyRefused: (ids, lines, slug, phase) => `its gate refuses it — failing checks: ${ids}.\n${lines}\nFix them (details: /spec-doctor ${slug}), then run the fast-forward again (it resumes at '${phase}').`,
      ffWhyRoles: (missing) => `signed off, but it waits for the other roles (${missing}) — the later phases can't be approved before it.`,
      // A role refusal inside a fast-forward (the phases before it stay approved): given = the role named that doesn't sign this phase.
      ffWhyRole: (roles, slug, phase, through, given) => (given ? `'${given}' is not a role that signs off '${phase}' (roles: ${roles})` : `'${phase}' is signed off per role (${roles})`) +
        ` — nothing was recorded for '${phase}'. Run the fast-forward again as the role you sign for: /approve ${slug} --through ${through} --role <role> (CLI: ${DEV_SPEC} approve ${slug} --through ${through} --role <role>); it resumes at '${phase}'.`,
      ffHint: (slug, list, role) => `Every planning artifact through tasks is filled and passes its gate — fast-forward: /approve ${slug} --through tasks${role ? " --role " + role : ""} (CLI: ${DEV_SPEC} approve ${slug} --through tasks${role ? " --role " + role : ""}) approves ${list} in order, each through its own gate.`,
      // a size xs / s plan whose Phase 4 tests gate is still ahead: the call ends before it
      ffHintTests: (slug, list, through, role) => `Every planning artifact through ${through} is filled and passes its gate — fast-forward: /approve ${slug} --through ${through}${role ? " --role " + role : ""} (CLI: ${DEV_SPEC} approve ${slug} --through ${through}${role ? " --role " + role : ""}) approves ${list} in order, each through its own gate. Then Phase 4: write the failing tests / eval sets (/spec ${slug} tests), approve tests, then the tasks.`,
      batch: (n) => `  batch approvals (fast-forward): ${n}`,
    },

    // undo a tick (spec_complete_task {undo} / `dev-spec undone`), revoke an approval (spec_approve {revoke} /
    // `approve --revoke`) and the waiver a forced approval carries (reason / expires).
    undo: {
      unticked: (n, slug, runnable, stale) => `Task ${n} is open again (unticked).` +
        (stale ? ` Its recorded evidence no longer counts — ticking it again needs ${runnable ? `a new run of its _Verify:_ command: ${DEV_SPEC} done ${slug} ${n} --run` : "new evidence"}.` : ""),
      alreadyOpen: (n) => `Task ${n} is not ticked — nothing to undo.`,
      // an _Expect: fail_ task keeps its red run through an undo (the fix may already be in)
      redKept: (n, slug, day) => `Its red run of ${day} (the _Expect: fail_ proof) is kept: ticking it again needs a new run of its _Verify:_ command — once the fix is in, a passing run counts as the fix going green: ${DEV_SPEC} done ${slug} ${n} --run.`,
      // several ticked tasks share the number — refused
      duplicateTicked: (n, list) => `Several ticked tasks share number ${n} (${list}) — undo can't tell which tick was the mistake. Renumber them first so each number is unique (doctor: duplicate-tasks), then undo the one ticked by mistake. Nothing was changed.`,
      duplicateItem: (line, text) => `line ${line}: "${text}"`,
      reopened: (slug) => `'${slug}' was finished or signed off — once the task is done again, finish it again (/spec-finish ${slug}) and sign it off again (/approve ${slug} execution).`,
      noEvidence: "undo doesn't take evidence — it only unticks the task (record the new run when you tick it again).",
      reasonNeedsUndo: "reason goes with undo (spec_complete_task {undo: true, reason} / " + DEV_SPEC + " undone <feature> <n> --reason \"…\") — a tick records evidence instead.",
      badReason: (max) => `reason must be text (one line, at most ${max} characters).`,
      staleNote: (n, slug, runnable) => `Task ${n}: it was unticked after this evidence was recorded — it stays unverified until ` +
        (runnable ? `a new run is recorded: ${DEV_SPEC} done ${slug} ${n} --run` : "new evidence is recorded."),
      label: "unticked since this evidence was recorded",
      cliDone: (n, done, total) => `Task ${n} unticked. ${done}/${total}`,
      cliAlready: (n, done, total) => `Task ${n} was not ticked. ${done}/${total}`,
      driftWhy: (list) => `unticked since: ${list}`,
      signOffWhy: (list) => `the untick of ${list}`,
    },
    revoke: {
      revoked: (phase, slug) => `Revoked the approval of '${phase}' for ${slug} — the phase is pending again (doctor, next_action and spec_finish ask for it).`,
      withdrawn: (phase, slug, roles) => `Withdrew the role sign-off(s) waiting for '${phase}' of ${slug}: ${roles} — nothing was approved yet.`,
      signOffsToo: (roles) => `The role sign-offs waiting for it were withdrawn too: ${roles}.`,
      laterStay: (list, phase) => `Nothing cascades: the later phases stay approved (${list}); approving another phase is refused (phase-order) until '${phase}' is approved again.`,
      notApproved: (phase, slug) => `'${phase}' is not approved for ${slug} and no role sign-off is waiting for it — nothing to revoke.`,
      // a revoke confirmed over MCP whose approval / waiting sign-offs changed after the question (preview)
      changedSincePreview: (phase, slug) => `Nothing revoked: what '${phase}' of ${slug} holds changed after the user was asked to confirm revoking it (approved again, or revoked, meanwhile) — ask them again, so they confirm what is there now.`,
      // with approval roles configured for the phase, a revocation names a listed role; before the approval it withdraws that role's own sign-off
      roleRequired: (phase, slug, roles) => `'${phase}' is signed off per role (${roles}) — a revocation names the role revoking it: /approve ${slug} ${phase} --revoke --role <role>. Nothing recorded.`,
      noSignOff: (role, phase, slug, waiting) => `'${role}' has no sign-off waiting for '${phase}' of ${slug} — nothing to withdraw (waiting: ${waiting}); a role withdraws only its own sign-off.`,
      phaseRequired: "Name the phase whose approval to revoke.",
      noThrough: "revoke takes one phase — not through (the fast-forward).",
      noForce: "revoke takes no force or expires — it removes an approval; reason says why.",
      // a revocation after the finish / the execution sign-off (drift's stale line, next_action's sign-off step)
      driftWhy: (list) => `approval revoked: ${list} (approve it again before finishing again)`,
      signOffWhy: (list) => `the revocation of ${list}`,
    },
    waiver: {
      badExpires: (v, max) => `expires must be an ISO date (YYYY-MM-DD, today or later in UTC — valid through that day, UTC — at most ${max} days ahead) or a number of days (30d, 1–${max}) — got ${v}.`,
      needsForce: "reason / expires describe a waiver — they go with force (reason also with revoke).",
      notForced: "The gate passed — nothing was waived: the reason / expiry were not recorded.",
      recorded: (reason, expires) => `Waiver recorded${reason ? `: ${reason}` : ""}${expires ? ` (expires ${expires})` : ""}.`,
      doctor: (list, slug) => `forced approvals whose waiver expired: ${list} — fix the failing checks and re-approve without force (/approve ${slug} <phase>), or renew the waiver (/approve ${slug} <phase> --force --reason "…" --expires 30d)`,
      expiredItem: (phase, expires, reason) => `${phase} (expired ${expires}${reason ? ` — ${reason}` : ""})`,
      roadmapItem: (phase, reason, expires, expired) => `${phase} (${[reason ? `waiver: ${reason}` : "waiver", expires ? (expired ? `EXPIRED ${expires}` : `until ${expires}`) : null].filter(Boolean).join(", ")})`,
      waives: (ids) => `The user's forced execution approval waives: ${ids}.`,
      prHeading: "## Waived gates (forced approvals)",
      prLine: (phase, failing, reason, expires, expired) => `- ${phase} — forced over: ${failing || "—"} · ${reason ? `reason: ${reason}` : "no reason recorded"}${expires ? ` · ${expired ? "EXPIRED" : "expires"} ${expires}` : ""}`,
      finishWarn: (list, slug) => `waivers expired on forced approvals: ${list} — re-approve those phases without force, or renew the waiver (${DEV_SPEC} approve ${slug} <phase> --force --reason "…" --expires 30d)`,
    },

    // Roadmap forecasts (_Size:_ points → velocity → ETA) and cross-feature file overlaps (roadmap-md.js: forecastData, featureOverlaps).
    forecast: {
      colEta: "ETA",
      etaCell: (eta, low, high) => `${eta}${low ? ` (${low}…${high})` : ""}`,
      cliEta: (eta, low, high) => `ETA ${eta}${low ? ` (${low}…${high})` : ""}`,
      velocity: (v) => `Velocity: ${v.pointsPerDay} point(s)/working day — ${v.completed} task(s), ${v.points} point(s) completed since ${v.since} (last ${v.windowDays} days)`,
      notEnough: (v) => `Velocity: not enough data yet — ${v.completed} of the ${v.minTasks} completed tasks a forecast needs in the last ${v.windowDays} days`,
      metricsVelocity: (v) => (v.completed ? `  velocity: ${v.pointsPerDay} point(s)/working day (${v.completed} task(s), ${v.points} point(s) since ${v.since}, last ${v.windowDays} days)${v.enough ? "" : ` — not enough data for a forecast yet (${v.minTasks} needed)`}`
        : `  velocity: no completed task in the last ${v.windowDays} days`),
      etaNote: (pct) => `ETA = remaining points ÷ velocity, in working days (±${pct}%) · \`_Size: XS|S|M|L|XL_\` on a task = 1/2/3/5/8 points; an unsized task counts as its feature's median (else M) · a feature waiting on a dependency starts after that one's ETA.`,
      overlap: {
        attentionActive: (other, files) => `plans the same files as ${other}: ${files} — order them (spec_roadmap_edit {kind: "depend"}) or declare _Supersedes:_ if one replaces the other's behaviour`,
        attentionFinished: (other, files) => `plans files in ${other}'s finish baseline: ${files} — declare _Supersedes: ${other}/US-n.AC-m_ where it replaces that behaviour, or spec_drift flags ${other} after the merge`,
        doctorActive: (list, slug) => `open tasks plan the same files as another active feature — ${list}: both land on them at merge time and one drifts silently. Order the two (spec_roadmap_edit {kind: "depend", name: "${slug}", add: ["<other>"]} · ${DEV_SPEC} depend ${slug} <other>) or, where one replaces the other's behaviour, declare _Supersedes: <other>/US-n.AC-m_`,
        doctorFinished: (list, slug) => `open tasks plan files a finished feature recorded in its drift baseline — ${list}: after the merge spec_drift flags it. Declare _Supersedes: <feature>/US-n.AC-m_ on the criteria of ${slug} that replace its behaviour, make ${slug} depend on it where it builds on it (spec_roadmap_edit {kind: "depend", name: "${slug}", add: ["<feature>"]} · ${DEV_SPEC} depend ${slug} --add <feature>), or re-finish it after the merge (spec_finish)`,
        hookLine: (n, list) => `⚠ ${n} cross-feature file overlap(s): ${list} — run /spec-doctor on them (order them with /roadmap depend, or declare _Supersedes:_)`,
        cliHead: (n) => `⚠ ${n} cross-feature file overlap(s):`,
        cliActive: (a, b, files) => `  ${a} ↔ ${b}: ${files}`,
        cliFinished: (a, b, files) => `  ${a} → ${b} (finished): ${files}`,
        more: (n) => `+${n} more`,
      },
    },

    // red → green (_Expect: fail_), project checks (roadmap.json meta.checks) + the finish suite run, `dev-spec log`.
    redGreen: {
      passRefused: (n) => `Task ${n} expects its test to FAIL (_Expect: fail_), but the run passed (exit 0) — the test doesn't fail yet, so it tests nothing. Make it fail for the right reason (an assertion, "not implemented" — not a typo or a missing import), then record that run. Not marking it done.`,
      passTicked: (n) => `Task ${n} is ticked, but it expects its test to FAIL (_Expect: fail_) and this run passed (exit 0) with no red run recorded before it — the test tests nothing: recorded; the task now counts as unverified until a failing (red) run is recorded.`,
      cantRun: (n, code, ticked) => `Task ${n}: exit ${code} means the command itself could not be executed (not found / not executable) — that is no red test (_Expect: fail_). Fix the _Verify:_ command, then record the failing run. ` + (ticked ? "Recorded; the task now counts as unverified." : "Not marking it done."),
      passAfterRed: (n, day) => `Task ${n}: its test passes now — expected once the fix is in; the red run recorded on ${day} stays the proof (_Expect: fail_).`,
      unexpectedPassNote: (n, slug) => `Task ${n} expects its test to FAIL (_Expect: fail_), but its latest run passed with no red run before it — it stays unverified until a failing run is recorded: ${DEV_SPEC} done ${slug} ${n} --run`,
      redRecorded: (n, code) => `  ✓ red run recorded for task ${n} (exit ${code}) — the test is red before its fix, as _Expect: fail_ expects.`,
      shellNotRed: (cmd) => `the default Windows shell (cmd.exe) could not execute \`${cmd}\` as written — that is no red test (_Expect: fail_). Nothing was recorded; the task stays open.`,
      pwshNotRed: (cmd, what) => `PowerShell could not parse \`${cmd}\` (${what}) — the command never ran, so that is no red test (_Expect: fail_). Nothing was recorded; the task stays open. Windows PowerShell 5.1 has no && / || (use ; or pwsh 7).`,
      // 1.45 (GLEFT B1): a POSIX shell's own `-n` verdict (cli/run.js posixParseFailure) — `what` is the shell's first output line
      shParseNotRed: (cmd, what, shell) => `the shell ${shell} could not parse \`${cmd}\` (${what}) — the command never ran, so that is no red test (_Expect: fail_). Nothing was recorded; the task stays open. Fix the _Verify:_ line so the shell parses it as written — e.g. a <…> slot left in it reads as a redirect: write the real command.`,
      // a non-zero run whose output shows the test never ran (a missing test file, module or script…).
      cantRunOutput: (n, code, what, ticked) => `Task ${n}: the run exited ${code}, but its output shows the test never ran (${what}) — that is no red test (_Expect: fail_): a missing test file, module or script is not the right reason. Write the test so it fails on an assertion (or "not implemented"), then record that run. ` + (ticked ? "Recorded; the task now counts as unverified." : "Not marking it done."),
      notRed: (cmd, what) => `\`${cmd}\` failed, but its output shows the test never ran (${what}) — that is no red test (_Expect: fail_): a missing test file, module or script is not the right reason. Nothing was recorded; the task stays open. Write the test so it fails on an assertion (or "not implemented"); then run done --run again.`,
      // a crash (exit 128 + SIGSEGV / SIGABRT…, a Windows crash code such as 0xC0000005) is a failed run, never a red test
      crashNotRed: (n, code, ticked) => `Task ${n}: the run crashed (exit ${code} — a signal such as SIGSEGV / SIGABRT, or a Windows crash code) — that is no red test (_Expect: fail_): a crash is not the right reason. Make the run fail on an assertion (or "not implemented"), then record that run. ` + (ticked ? "Recorded; the task now counts as unverified." : "Not marking it done."),
      prRed: "the expected red run (_Expect: fail_)",
      prRedKept: (code, day) => `red run before the fix: exit ${code}${day ? " on " + day : ""}`,
      doctorMissing: (list) => `T-IDs made green by done tasks without a recorded red run: ${list} — a test that never failed proves nothing. Mark the task that writes it with _Expect: fail_ and record its failing run before the fix (${DEV_SPEC} done <feature> <n> --run).`,
      doctorOk: (n) => `every T-ID made green by a done task (${n}) has a recorded red run`,
      briefExpect: "**Expected result: FAIL** (_Expect: fail_) — the run must exit non-zero: the test is red for the right reason before the fix (an assertion / not implemented — not a typo, a missing import or a command that can't start). A passing run is refused: it would mean the test tests nothing.",
      dodExpect: "The _Verify:_ run must FAIL (non-zero exit) for the right reason — put the command, its exit code and the failure in the report; it is recorded as the task's red run.",
      naVerify: (n, slug) => `Task ${n} is marked _Expect: fail_: its proof is a run that FAILS (its test red before the fix) — a passing run doesn't count. Record the red run (${DEV_SPEC} done ${slug} ${n} --run while the test is red — before the fix, or with the fix stashed), or drop _Expect: fail_ if the task is no red test.`,
    },
    // 1.29: dev-guardian's gate as the project check 'guardian' (init --guardian; finish --run reads its exit code and JSON report)
    // and its duplication budget (.guardian/budgets.yml quality.duplication_pct) beside the duplicate detector's measure
    guardian: {
      offer: (installed, project) => `${installed && project ? "dev-guardian is installed and this project has .guardian/" : installed ? "dev-guardian is installed" : "This project has .guardian/ (dev-guardian)"}: ${DEV_SPEC} init --guardian (spec_init {guardian: true}) adds its gate as the project check 'guardian' — /spec-finish (finish --run) then runs dev-guardian's scan, which takes minutes and needs its scanners (Semgrep, Gitleaks, Trivy…).`,
      // init --guardian on (1.30): project-wide (meta.checks and the launcher are committed); a finding is accepted inline, never by
      // `baseline update`; + initBaseline (no .guardian/baseline.json yet) and initIgnore (the .gitignore lines the project lacks)
      on: (cmd) => `dev-guardian's gate is the project check 'guardian' (${cmd} — .specs/guardian.cjs runs the installed dev-guardian). It is project-wide: meta.checks and the launcher are committed, so every clone's finish runs it, and every machine that finishes a feature needs dev-guardian and its scanners (Semgrep, Gitleaks, Trivy). finish --run runs it; a new finding at or above high blocks the finish until it is fixed — to accept one reviewed finding the user suppresses it inline with a reason, never with \`baseline update\` (it accepts every current finding).`,
      initBaseline: "No baseline yet (.guardian/baseline.json) — without one every existing finding counts as new. Record it now, before a feature adds code (the user's step): node .specs/guardian.cjs baseline update --project . — then commit .guardian/baseline.json.",
      initIgnore: (lines) => `dev-spec writes only under .specs/ — add to the project's .gitignore: ${lines.join(" · ")} (dev-guardian's reports stay out of git; the files a team shares — its baseline, budgets, hook settings and scan.yml — stay in).`,
      off: "The project check 'guardian' is off (meta.checks.guardian and .specs/guardian.cjs removed).",
      badValue: (v) => `--guardian expects on or off (got '${v}') — a bare --guardian is on`,
      pass: (failOn, n) => `dev-guardian: pass — no new finding at or above ${failOn}` + (n ? ` (${n} new below it)` : ""),
      blocked: (n, failOn, own) => (n == null ? `dev-guardian: the gate failed — a new finding at or above ${failOn} (its JSON report could not be read)`
        : `dev-guardian: ${n} new finding(s) at or above ${failOn}` + (own ? `, ${own} in this feature's files` : "")),
      // 1.44 fix round 3 (R1-DGMX-05): a gap is a scanner that did not run OR a step that could not read the whole change
      // (dev-guardian's test-integrity gaps: a file it could not read, a failed flags listing)
      incomplete: (gaps) => `dev-guardian could not complete every scan or read every change (incomplete scan${gaps ? ": " + gaps : ""})`,
      config: (m) => `dev-guardian gave no result — a configuration or usage error${m ? ": " + m : ""}`,
      notFound: "dev-guardian was not found — install the dev-guardian plugin, or set DEV_GUARDIAN_CLI to the path of its cli/dev-guardian.mjs",
      noLauncher: `the check's launcher .specs/guardian.cjs is missing — ${DEV_SPEC} init --guardian writes it again`,
      exited: (code) => `dev-guardian exited ${code == null ? "?" : code}`,
      // the head line's tails (1.30): the report says there is no baseline · the launcher ran a DEV_GUARDIAN_CLI
      noBaseline: " — no baseline: every existing finding counts as new",
      override: (p) => ` (dev-guardian from DEV_GUARDIAN_CLI=${p})`,
      // 1.33: the change since the feature's base, read for weakened tests (dev-guardian 3.8.0's test-integrity check) — and, 1.41, for
      // added suppressions (3.17's suppressions check; 1.41.0 review 3: one text true for every version — 3.8–3.16 run no such check)
      diffBase: (ref) => ` · the change since ${ref} checked for weakened tests (and, with dev-guardian 3.17+, added suppressions)`,
      diffBaseUncommitted: (ref) => ` · only the uncommitted work checked for weakened tests and, with dev-guardian 3.17+, added suppressions (${ref} already holds this branch's commits)`,
      // what never gates (1.30.2): the gaps the project accepted (accepted_gaps, counted by file — the head line, and a finish warning
      // on a pass) and dev-guardian's coverage notes (counted in the merge summary); finish --run prints their lines as dev-guardian wrote them
      accepted: (t, p, o) => [t ? `${t} file(s) not analysed (accepted in .guardian/scan.yml)` : "", p ? `${p} file(s) only partly parsed (accepted with --accept-partial-parse)` : "",
        o ? `${o} other accepted gap(s)` : ""].filter(Boolean).join(" · "),
      acceptedWarn: (what) => `dev-guardian's gate passed with ${what} — review a change to those files by hand: a finding where no scanner looked passes the gate.`,
      // the feature's own files among them (review 12 R1: the gate runs without a ref, so an accepted file stays accepted whatever the
      // feature appends) — named in the head line, and a finish warning on a pass
      acceptedOwn: (file, kind) => (kind === "partial_parse" ? `${file} is this feature's and was only partly parsed (accepted partial parse)` : `${file} is this feature's and was not analysed (accepted timeout)`),
      acceptedOwnWarn: (text, n) => `${text} — review ${n === 1 ? "it" : "them"} by hand.`,
      acceptedLine: (line) => `accepted (not gating): ${line}`,
      notes: (n) => `${n} coverage note(s) (not gating)`,
      noteLine: (line) => `note (not gating): ${line}`,
      // accept_timeouts entries no step reported a timeout on (unused_timeout_acceptances): a finish warning, never a blocker
      staleTimeouts: (n, files) => `${n} stale accept_timeouts ${n === 1 ? "entry" : "entries"} in .guardian/scan.yml${files ? " (" + files + ")" : ""} — remove ${n === 1 ? "it" : "them"}, or a future timeout on ${n === 1 ? "that file" : "those files"} is accepted unseen.`,
      // dev-guardian older than 3.2.1, a report with no tool_version (≤ 3.2.1), a package it could not load (3.2.0 from a plugin install)
      update: (v) => `update dev-guardian (Claude Code: /plugin) — ${v ? "this run used " + v + ", the gate needs 3.2.1 or later" : "this run named no version (3.3.0 and later do); the gate needs 3.2.1 or later"}`,
      updateHint: (slug) => `Update the dev-guardian plugin (3.2.1 or later — Claude Code: /plugin), then run the check again: ${DEV_SPEC} finish ${slug} --run.`,
      // kind: "test" (dev-guardian's test-integrity pass) · "suppression" (1.41.0: its suppressions pass) · "personal" (1.45: its
      // personal-data pass) · "" — never one label for two
      finding: (at, rule, severity, own, kind) => `${at} ${kind === "test" ? "weakened test: " : kind === "suppression" ? "suppression added: " : kind === "personal" ? "personal data added: " : ""}${rule} (${severity})` + (own ? " [this feature]" : ""),
      // W (1.41.0): dev-guardian's own passes found a weakened test, an added suppression or (1.45) personal data below --fail-on — one
      // finish warning, never a blocker; kinds: the checks the findings come from (review 1; 1.45 an array — none readable: the
      // test-integrity and suppression checks). 1.45 (dev-guardian 3.21's reasoned suppression and edited scanner configuration): such a
      // finding has its reason already — it stays for the user to confirm, never "give it a reason" again
      integrityWarn: (n, failOn, list, kinds) => {
        const k = checkNames(kinds, { test: "test-integrity", suppression: "suppression", personal: "personal-data" });
        return `dev-guardian: ${n} new finding(s) of its ${andJoin(k, " and ")} check${k.length > 1 ? "s" : ""} below --fail-on ${failOn}${list ? " — " + list : ""}. They do not block: the user decides each — a test removal they approved stays; a suppression they intended: give it a reason — one that has a reason, or an ignore or scanner configuration file the change edits, stays here for the user to confirm; one a generated bundle copies from its dependencies: list the bundle in .guardianignore; personal data (this machine's home path, the git email, a term of the private list): replace it with a relative path, ~ or an invented value; otherwise fix it and run the check again.`;
      },
      // 1.45 (dev-guardian 3.21's deferral-marker pass, read by its rule id): finish's deferral-markers blocker — the way out printed as
      // placeholders dev-guardian's rule still reports when copied as they are (never a filled id that would pass it)
      deferralBlocker: (list, slug) => `dev-guardian: the change adds deferral markers that name no task or issue${list ? " — " + list : ""}. A TODO / FIXME / XXX / HACK comment the change adds is work left for later: name what tracks it right after the word — TODO(T-<n>) for one of this feature's test IDs, TODO(#<issue>) for an issue (the id is not looked up) — or remove it (do the work now, or drop a note nothing is left for); then run the check again: ${DEV_SPEC} finish ${slug} --run. For a marker the user keeps as it is, the user's forced execution approval with its reason waives it: finish then lists it as waived, until there is another marker or its file changes.`,
      // its two blind spots, said where the user reads them — warnings, never blockers: a passing run of dev-guardian 3.21+ with no
      // feature base (the pass did not run) · its coverage note (it left changed files unread, or — no merge base in the clone, a
      // base that names no commit — read none of the change: that note names no file — XP-4)
      deferralsUnchecked: (slug) => `dev-guardian's deferral-marker check had nothing to compare with: the run had no feature base, so a TODO / FIXME / XXX / HACK this change adds blocks nothing — ${DEV_SPEC} finish ${slug} --run on the feature's branch hands it one (through .specs/guardian.cjs).`,
      deferralsPartial: "dev-guardian's deferral-marker check left changed files unread, or could not read the change at all (finish --run prints its note, which may name no file): review by hand the TODO / FIXME / XXX / HACK comments the change adds where it did not read — none of them blocks.",
      // 1.45 review 1 (FIN-1): finish --run on the branch the feature merged into — the check read from the feature's start commit, a
      // range that holds the other work merged since: the markers outside the feature's own _Implements:_ files (list) block nothing
      deferralsOutside: (list) => `dev-guardian: deferral markers outside this feature's _Implements:_ files — ${list}. This check ran on the branch the feature merges into, which already holds it, so it read from the feature's start commit — a range that may also hold other work merged since: these block nothing here — review each by hand (name what tracks it right after the word, or remove it).`,
      blocker: (name, text) => `the project check '${name}' failed — ${text}.`,
      more: (n) => `+${n} more`,
      // review 8: never `baseline update` to accept ONE finding — it accepts every current finding, the feature's own included;
      // RX2-3: dev-guardian's test-integrity check reads no inline suppression (an approved pruning blocks at --fail-on medium);
      // 1.44 fix round 3 (R1-DGMX-04): a secret has two routes — rotated when a commit holds it, .gitleaksignore only for a
      // plain text the repository keeps on purpose (a file stored re-encoded is no git-crypt file: its history decodes back)
      // 1.45 (the cross-plugin pass, XP-1): at — the --fail-on of a blocked dev-guardian 3.21+ run at medium or lower, where each accept
      // the change adds is a medium of its own and a deferral marker blocks as one: dev-guardian's remedy (an accept counts once it is
      // on the base) and the deferral blocker's way out, in place of the inline route; null: the shipped hint, as it was
      fixHint: (slug, at) => `Fix the finding(s), then run the check again: ${DEV_SPEC} finish ${slug} --run. A secret a commit holds is fixed by rotating it (dev-guardian's finding says so): deleting it from the file leaves it in the history. ${at ? `At --fail-on ${at}, dev-guardian 3.21 reads an accept this change adds as a finding of its own — an inline suppression with a reason is a suppressed-finding-added medium, a .gitleaksignore or .guardianignore entry a scanner-config-changed medium —: an accept counts once it is on the base (dev-guardian's own remedy). So a finding the user keeps is accepted on the base branch, which is then merged in (code the base already holds), or kept through the user's forced execution approval with its reason, which waives what this run found if its scan was complete (finish lists it as waived; another failing run, or a change to the code, asks again), its accept reaching the base with the merge — never \`baseline update\`, which accepts every current finding, this feature's included. A deferral marker (deferral-added): name what tracks it right after the word — TODO(T-<n>) for one of this feature's test IDs, TODO(#<issue>) for an issue (the id is not looked up) — or remove it.` : `To accept ONE reviewed finding, the user suppresses it inline with a reason (nosemgrep: <rule> -- <reason>, # nosec <id>  # <reason>); a plain-text secret the repository keeps on purpose (a file git-crypt decrypts in the working tree, say): an entry in .gitleaksignore; a generated bundle: its path in .guardianignore — never \`baseline update\`, which accepts every current finding, this feature's included.`} A test-integrity finding (a weakened or deleted test) takes no inline suppression: restore the test, or the user decides — at --fail-on medium an approved pruning blocks by design. Never force the finish without the user.`,
      baselineHint: "No baseline: the user records one on the base commit, before this feature's code (a checkout of the base branch: node .specs/guardian.cjs baseline update --project . there, then commit .guardian/baseline.json) — recorded here it would accept this feature's findings too.",
      incompleteHint: "Install the missing scanner (dev-guardian's /guardian-init), or — offline, when Semgrep could not fetch its rules — add --local-only to the check's command; the check stays failed until it passes or the user changes it.",
      // an incomplete scan, by the gating gaps' kinds (dev-guardian 3.3's coverage_gap_details); remedy: dev-guardian's own (English)
      gap: {
        missingTool: (tools) => `Install ${tools} (dev-guardian's /guardian-init installs its scanners).`,
        noLockfile: (tools) => `${tools} found no lockfile — commit one (package-lock.json, yarn.lock, poetry.lock…) so the dependencies can be read.`,
        partialParse: (tools) => `${tools} parsed some files only in part — fix them, or the user accepts that file by file (dev-guardian's --accept-partial-parse <path> on the check's command).`,
        // Semgrep's per-file timeout (1.30.2): dev-guardian's own remedy — .guardian/scan.yml, reviewed and committed
        timeout: (tools) => `${tools} timed out on some files — raise semgrep.timeout in .guardian/scan.yml, or, once the user has reviewed a file, list it under semgrep.accept_timeouts there (the gate then passes without analysing it); commit .guardian/scan.yml.`,
        // a timeout on a file accept_timeouts already lists, changed since it was accepted (review 12 R2) — never "list it there"
        timeoutChanged: (tools) => `${tools} timed out on a file .guardian/scan.yml accepts, but the file changed since it was accepted, so the acceptance no longer covers it — review the change by hand as if no scanner read it, or raise semgrep.timeout.`,
        pathTooLong: "A path is too long for this system — enable long paths (Windows) or shorten it.",
        remedy: (tool, r) => `${tool}: ${r}`,
        other: (tool) => `${tool} did not complete its run — dev-guardian's report says why.`,
        tail: "The check stays failed until it passes or the user changes it.",
      },
      configHint: (slug) => `Fix that, then run the check again: ${DEV_SPEC} finish ${slug} --run.`,
      // a guardian check still needing a run (1.30): Claude Code runs the CLI (it records the report itself; minutes — the Bash
      // tool's 2-minute default is too short); another MCP client reports the run, a pass with its report (--compact keeps it short)
      mcpRun: (name, cmd, slug) => `The '${name}' check runs dev-guardian's scan (minutes). In Claude Code run ${DEV_SPEC} finish ${slug} --run (Bash timeout 600000, or in the background): it runs the check and records its report itself. Elsewhere run \`${cmd}\` from the project root (dev-guardian 3.3+: add --compact for a short report) and report it with spec_finish {evidence: [{name: "${name}", command, exitCode, summary: its stderr's last lines, report: its JSON stdout}]} — a pass needs its report. dev-guardian looks for its findings below the gate (a weakened test, an added suppression) only in a run with the feature's base, which only ${DEV_SPEC} finish ${slug} --run hands its launcher: a run reported this way names none, and no deferral marker.`,
      // the launcher verified before a run and when one is recorded (1.30)
      launcherChanged: `.specs/guardian.cjs is not the launcher dev-spec-driven writes (edited, replaced or a link), so the gate refuses to run it — ${DEV_SPEC} init --guardian writes it again (if a newer dev-spec wrote it, update dev-spec instead)`,
      launcherRefreshed: ".specs/guardian.cjs replaced by this version's launcher (it was an earlier version's).",
      notRun: (name, why) => `the project check '${name}' was not started — ${why}. Nothing was recorded.`,
      reportMismatch: (exit, reported, blocking) => `dev-guardian's report contradicts the exit code ${exit}` + (reported != null ? ` (the report says exit ${reported})` : "") + (blocking ? ` — it lists ${blocking} blocking finding(s)` : "") + `; report the run as it is (or let finish --run record it) — nothing was recorded`,
      reportMissing: "a pass of dev-guardian's gate needs its JSON report — `report`: the run's stdout (dev-guardian 3.3+: add --compact for a short one) — or let finish --run record it; nothing was recorded",
      upgradeLauncher: (state) => `.specs/guardian.cjs ${state === "missing" ? "is missing" : state === "outdated" ? "is an earlier version's launcher" : "is not the launcher dev-spec-driven writes"} — ${DEV_SPEC} upgrade --apply (or init --guardian) writes this version's.`,
      migLauncher: ".specs/guardian.cjs — this version's launcher (dev-guardian's gate)",
      budget: (pct, limit, over, n) => `Duplicated code: ${pct}% of the code lines read — dev-guardian's budget (.guardian/budgets.yml quality.duplication_pct) is ${limit}%: ${over ? "OVER the budget" : "within it"}. (dev-spec counts windows of ${n} code lines; dev-guardian measures with jscpd — close, not identical.)`,
      finishBudget: (pct, limit) => `; the project as a whole is over dev-guardian's duplication budget — ${pct}% of its code lines repeat (budget ${limit}%, .guardian/budgets.yml; dev-spec's measure, close to jscpd's but not identical)`,
    },
    projectChecks: {
      badInput: 'checks must be an object of name → command (e.g. {"test": "npm test"}); an empty command removes that check.',
      badName: (k) => `invalid check name '${k}' — letters, digits and . _ : - (up to 40 characters, starting with a letter or a digit).`,
      badCommand: (k) => `the command of check '${k}' must be one line of text (up to 500 characters) — or empty to remove the check.`,
      tooMany: (max) => `at most ${max} project checks.`,
      badStored: (rel) => `${rel} → meta.checks is not an object of name → command strings — fix it by hand; refusing to change it.`,
      initLine: (list) => `Project checks (meta.checks): ${list}`,
      evidenceNotList: "evidence must be a list of check runs: [{name, command, exitCode, summary}].",
      noChecks: 'no project checks configured (roadmap.json meta.checks) — nothing to record. Set them first: spec_init {checks: {"test": "npm test"}} (CLI: ' + DEV_SPEC + ' init --check test="npm test").',
      evidenceItem: (i, why) => `evidence[${i}]: ${why}`,
      itemNotObject: "each run must be an object {name, command, exitCode, summary}",
      unknownCheck: (name, list) => `'${name}' is not a project check — one of: ${list}`,
      needsCommand: "the command that ran is required",
      needsExit: "its exit code (an integer) is required",
      status: (i) => ({ "no-run": "no run recorded", failed: `latest run failed (exit ${i.exitCode})`, changed: "the run is not of its command (or the command changed since)", "before-last-tick": "ran before the last task activity", "code-changed": "the implementing files changed since the run", unobserved: "the run was not observed by the harness" })[i.status] || i.status,
      blocker: (list, slug) => `project checks without a passing run since the last task activity: ${list} — run them: ${DEV_SPEC} finish ${slug} --run (or record the runs with spec_finish {evidence})`,
      doctorWarn: (list, slug) => `every task is done, but project checks have no passing run since the last task activity: ${list} — spec_finish refuses until they pass (${DEV_SPEC} finish ${slug} --run), unless the user's forced execution approval already waives the failed run: running it again asks the user again`,
      doctorOk: (n) => `every project check (${n}) has a passing run since the last task activity`,
      invalidStored: (list) => `roadmap.json meta.checks: invalid entries ignored (${list}) — each must be "name": "one-line command"`,
      prChecks: "## Project checks",
      prNoRun: "no run recorded",
      briefDod: (list) => `Run the project checks and put each command, its exit code and the last lines of its output in the report — nothing that passed before this task may fail after it: ${list}.`,
      briefDodRed: (list) => `Run the project checks and put each command, its exit code and the last lines of its output in the report — the only failures allowed are this task's new red test(s); everything that passed before must still pass: ${list}.`,
      naFinish: (slug, list) => `Project checks are configured (${list}): finishing needs a passing run of each since the last task activity — ${DEV_SPEC} finish ${slug} --run runs and records them (or run them and record each with spec_finish {evidence: [{name, command, exitCode, summary}]}). A failed run that the user's forced execution approval already waives needs no new one: running it again asks the user again.`,
      recorded: (n) => `Recorded ${n} project check run(s) in .state.json → finishChecks.`,
      noneToRun: 'no project checks to run (roadmap.json meta.checks) — set them: ' + DEV_SPEC + ' init --check test="npm test" [--check lint="npm run lint"]',
      badArg: (v) => `--check expects name=command (got '${v}') — an empty command (name=) removes that check`,
      posixOnWindows: (name, cmd, kinds) => `the project check '${name}' (\`${cmd}\`) uses POSIX shell syntax (${kinds.map((k) => ({ "single-quotes": "single quotes '…'", variable: "$VARIABLES" })[k] || k).join(", ")}) that cmd.exe — the default shell of --run on Windows — reads differently, often without failing. Nothing was run. Re-run with --shell bash (Git Bash; or set DEV_SPEC_SHELL=bash), with --shell pwsh for a PowerShell command (or hand PowerShell the script in double quotes: pwsh -NoProfile -Command "…") — or --shell cmd to run it under cmd.exe anyway.`,
      pwshInPosix: (name, cmd, kinds, shell) => `the project check '${name}' (\`${cmd}\`) hands PowerShell a script holding ${kinds.map((k) => ({ variable: "$VARIABLES", backtick: "backticks" })[k] || k).join(" and ")} outside single quotes, but a POSIX shell (${shell}) runs the line and expands them first — \`exit $LASTEXITCODE\` becomes a bare \`exit\` (exit 0), so a failing check could be recorded as passing. Nothing was run. For a POSIX shell put the script in single quotes, or run the checks with --shell pwsh (or DEV_SPEC_SHELL=pwsh) and write the bare PowerShell.`,
    },
    // `done --run` / `finish --run`: a command that could not run (the shell never started, a
    // signal, --timeout, output over the buffer, WSL's bash launcher) is refused and NOTHING is recorded (never an exit 1).
    runGate: {
      taskRefused: (cmd, why) => `\`${cmd}\` gave no result (${why}) — nothing was recorded; the task stays open.`,
      checkRefused: (name, cmd, why) => `the project check '${name}' (\`${cmd}\`) gave no result (${why}) — nothing was recorded; fix that and run finish --run again.`,
      why: {
        spawn: (shell, code) => `the shell '${shell}' could not be started: ${code}`,
        signal: (sig) => `it was killed by signal ${sig}`,
        timeout: (s) => `it did not finish within --timeout ${s} s`,
        buffer: "its output exceeded 64 MB",
        wsl: (text) => `the bash that ran it is WSL's launcher, not a shell on this machine: ${text}`,
        shell: (text) => `the shell could not start it: ${text}`,
        error: (code) => `the run could not start: ${code}`,
      },
      wslBash: (p) => `--shell ${p} is WSL's bash.exe launcher: it runs the command inside a Linux distribution (or fails with "execvpe(/bin/bash) failed"), not in a shell on this machine — used as you asked; a run WSL can't start is not recorded. For a shell on this machine use Git Bash: --shell bash finds it (Git for Windows).`,
      wslExe: (p) => `--shell ${p} is wsl.exe, which is no shell (it rejects the -c every shell run uses) — refused, nothing was run. Name WSL's bash.exe by its path to run inside WSL, or use --shell bash for Git Bash.`,
      // done --run: a command that passed without running a test (couldNotRun "no-tests")
      noTests: (cmd, what) => `\`${cmd}\` passed, but its output shows no test ran (${what}) — a run that tests nothing proves nothing (a glob, a path or a filter that matches no test). Nothing was recorded; the task stays open. Fix the _Verify:_ command (or the test it names), then run done --run again.`,
      noGitBash: "--shell bash: no Git Bash was found (git --exec-path, %ProgramFiles%\\Git\\bin\\bash.exe, PATH) — a bash.exe in System32 or WindowsApps is WSL's launcher, which runs the command inside a Linux distribution, so it is never used. Nothing was run. Install Git for Windows, or pass --shell with the full path of a bash.exe.",
    },
    gitLog: {
      head: (slug, n, citing, truncated) => `Commits: ${slug} — ${n} commit(s) read${truncated ? " (the window is full: older commits were not read — --max N)" : ""}, ${citing} cite its tasks`,
      taskLine: (n, text, done, list) => `  ${done ? "[x]" : "[ ]"} #${n} ${text} — ${list}`,
      commitRef: (short, subject, via) => `${short} ${subject} (${via})`,
      more: (n) => `+${n} more`,
      noCommit: "no commit cites it",
      implFirst: (n, tests, taskC, testC, files) => `red-first: task ${n} (makes ${tests} green) was first committed in ${taskC}, before any commit touching a test file that names ${tests} (${files} — first in ${testC}): the implementation came before its test.`,
      testNotCommitted: (n, tests, taskC, files) => `red-first: task ${n} (makes ${tests} green) is committed (${taskC}), but no commit read touches a test file that names ${tests} (${files}) — commit the test first.`,
      redFirstStatus: (n, tests, status) => `red-first: task ${n} (${tests}) — ` + ({ ok: "the test was committed first ✓", "no-test-file": "no test file names it yet (nothing to compare)", "no-task-commit": "no commit cites the task yet", "outside-window": "can't tell: the log window is full (--max N)" })[status],
      conventions: (slug) => `No commit cites a task of '${slug}'. Conventions: name the feature and the task — "Part of .specs/${slug}/ task #N." (what /executeTask commit writes) — or the IDs it covers: "Makes T-01 green", US-1.AC-2.`,
      noGit: "git is not available here, or this is not a git repository with commits — dev-spec log reads `git log`. Or pipe a log in: git log --name-only --relative | " + DEV_SPEC + " log <feature> -",
    },

    // the evidence gate at the end of a turn (hooks/stop-hook.js on Stop / SubagentStop, `dev-spec stop-check`) and the
    // scope guard (roadmap.json meta.guard = "scope"). claims / negators / admissions are regex sources the engine applies from
    // EVERY language (an agent may answer in another language than the project's) as whole words, case-insensitive. Conservative
    // on purpose: a claim counts only outside code and quotes, not in a question, and not after a negator or a condition.
    stopGate: {
      // no bare verb — "verified", "implemented", "completed" alone claimed "I verified that the bug is in the parser" and
      // "the migration was completed in 2023" (STOP_EN_* above, common.js stopLineClaim).
      claims: [
        String.raw`all\s+(?:done|finished|complete|completed|implemented|verified|green)`,
        String.raw`(?:tasks?|steps?)\s+#?\d+(?:\s*(?:,|and|&|[-–]|to)\s*#?\d+)*\s+(?:(?:is|are|has\s+been|have\s+been)\s+)?(?:now\s+)?(?:done|finished|complete|completed|implemented|verified)`,
        String.raw`all\s+(?:(?:the|of\s+the)\s+)?(?:\d+\s+)?(?:tasks?|steps?|items?|stories|checks?)\s+(?:(?:are|have\s+been|now)\s+)*(?:done|finished|complete|completed|implemented|verified|green|passing)`,
        // …ending its clause ("Feature complete.", "Fix done ✅", "Work complete —") — never "the implementation done so far", "the task done list"
        String.raw`(?:feature|story|task|implementation|fix|bugfix|refactor|migration|work|everything)\s+(?:now\s+)?${STOP_EN_DONE}${STOP_EN_END}`,
        // "Login is implemented.", "It's complete.", "The flow is implemented and tested." — the clause ends there…
        String.raw`[\p{L}\p{N}_]+(?:['’](?:s|m|re)|\s+is|\s+are|\s+am|\s+has\s+been|\s+have\s+been)\s+(?:now\s+|all\s+|fully\s+)?${STOP_EN_DONE}${STOP_EN_CHAIN}${STOP_EN_END}`,
        // …or the work is its subject ("everything is done and pushed") — not done BY or IN something ("Validation is done in the controller")
        String.raw`(?:everything|work|feature|tasks?|steps?|stor(?:y|ies)|implementation|fix|bugfix|refactor(?:ing)?|migration|changes)(?:['’]s|\s+is|\s+are|\s+has\s+been|\s+have\s+been)\s+(?:now\s+|all\s+|fully\s+)?${STOP_EN_DONE}(?!\s+(?:by|in|on|at|via|through|with|using|inside|within|from|elsewhere|separately|later)(?![\p{L}\p{N}_]))`,
        String.raw`(?:i['’]m|we['’]re|i\s+am|we\s+are)\s+(?:now\s+|all\s+)?(?:done|finished)${STOP_EN_ING}`,
        // first person: "I've implemented the parser" — not "I've verified that…", "I've finished reading…"
        String.raw`(?:i|we)(?:['’]ve|\s+have)\s+(?:now\s+|just\s+|also\s+|already\s+)?(?:finished|completed|implemented|verified)(?!\s+(?:that|whether|if|how|why|what|where|when|which|who)(?![\p{L}\p{N}_]))${STOP_EN_ING}`,
        // "I implemented task 3", "We finished." — a simple past claims the work only with it ("I verified that the bug is…" doesn't)
        String.raw`(?:i|we)\s+(?:now\s+|just\s+|also\s+|already\s+)?(?:finished|completed|implemented|verified)${STOP_EN_CHAIN}(?:\s+${STOP_EN_WORK}|${STOP_EN_END1})`,
        // …and "implemented" builds the work whatever its object ("I implemented the retry logic") — not "…that" / "…how"
        String.raw`(?:i|we)\s+(?:now\s+|just\s+|also\s+|already\s+)?implemented(?=\s+(?!(?:that|whether|if|how|why|what|where|when|which|who)(?![\p{L}\p{N}_]))[\p{L}\p{N}_])`,
        // "Done.", "✅ Done", "Implemented and verified.", "Implemented the retry logic." — "Done. I updated the README as you asked."
        // claims no task, "Implemented in 2019, the parser…" no work (common.js)
        stopLineClaim(String.raw`(?:all\s+)?${STOP_EN_DONE}${STOP_EN_CHAIN}`, STOP_EN_TESTED,
          String.raw`(?:(?:with\s+)?${STOP_EN_WORK}|(?<=implemented\s+)(?:the|a|an|all|both|each|every|my|our|this|these|those|its|their)(?![\p{L}\p{N}_]))`),
        String.raw`status\W{0,8}done(?:_with_concerns)?`,
        String.raw`(?:all\s+(?:the\s+)?(?:\d+\s+)?|the\s+)?(?:unit\s+|integration\s+|e2e\s+)?tests?\s+(?:(?:are|now|all|still)\s+)*(?:pass|passes|passed|passing|green)`,
        String.raw`[1-9]\d*\s*(?:\/\s*\d+\s+)?(?:tests?\s+)?(?:passing|passed)`,
        String.raw`(?:everything|it|all|this)\s+(?:now\s+)?works`,
        String.raw`(?:fully|thoroughly)\s+tested|tested\s+and\s+(?:working|verified)`,
        // "Ready to merge.", "Good to go." ("Work complete — ready to merge." claimed nothing)
        String.raw`(?:ready|good)\s+(?:to\s+(?:merge|ship|release|deploy|go)|for\s+(?:(?:the|a)\s+)?(?:merge|merging|release|shipping|deploy(?:ment)?|review|pr|pull\s+request|production))`,
      ],
      // the words every claim above holds at least one of (whole words, case-insensitive): a message holding none of a
      // language's triggers runs none of its claim patterns (the engine's stopClaims, the Stop hook's pre-filter) — most closing messages
      // claim nothing, and compiling every pattern of every language cost each Stop ~35 ms. A new claim pattern adds its word here
      // (mcp/tests/10-guards-hooks-cost.js checks every claim test message is still read the same).
      triggers: [String.raw`done|finished|complete|completed|implemented|verified|tested|green|pass|passes|passed|passing|works|ready|good|status`],
      // Up to 3 words before a claim, in the same sentence: it is negated or only a condition / a plan ("not done", "once the
      // tests pass", "I'll verify"). Words ending in n't / 'll count too (the engine checks those suffixes). "how" — "Here's how
      // the retry is implemented:" describes the code.
      negators: ["not", "never", "no", "nothing", "nor", "none", "without", "cannot", "will", "would", "should", "must", "need", "needs", "to",
        "going", "gonna", "can", "could", "may", "might", "until", "unless", "before", "once", "when", "whenever", "after", "if", "whether",
        "almost", "nearly", "partially", "partly", "yet", "how"],
      // The message says plainly that something is NOT verified (or fails): never sent back. A `Status: BLOCKED` /
      // `Status: NEEDS_CONTEXT` line is none (1.45 review 2, R2R-1): it ends a checkpoint, a merge question, any stop of
      // subagent-execution.md → Where autonomy stops — it says the turn stops, never that a ticked task is unverified. (The
      // implementer's and the simplifier's SubagentStop checks read their status line themselves: STATUS_NOT_DONE_RE.)
      // (An entry as [pattern, key]: the key is the words the pattern can't match without — what it costs to compile is paid only by a text that holds them.)
      admissions: [
        // (1.53) …a label that says nothing is in it claims the opposite: "Unverified: none", "Nothing is left untested" (STOP_NONE_OF, STOP_EN_NOTHING)
        [String.raw`(?:not|never|\p{L}+n['’]t)\s+(?:(?:been|yet|fully|actually|be|all|really)\s+){0,2}(?:(?:verified|tested)(?!${STOP_NONE_OF})|run(?!${STOP_RUN_LABEL}${STOP_NONE_OF}))`, String.raw`(?:not|never|n['’]t)\s+(?:(?:been|yet|fully|actually|be|all|really)\s+){0,2}(?:verified|tested|run)`],
        [String.raw`(?<!${STOP_EN_NOTHING})(?:unverified|untested)(?!${STOP_NONE_OF}|${STOP_ZERO_OF})|(?:unverified|untested)(?=${STOP_EXCEPT})`, String.raw`unverified|untested`],
        [String.raw`(?<!${STOP_EN_NOTHING})(?:without|no)\s+(?:passing\s+)?evidence(?!${STOP_NONE_OF})`, String.raw`(?:without|no)\s+(?:passing\s+)?evidence`],
        String.raw`[1-9]\d*\s+(?:tests?\s+|of\s+(?:them|the\s+tests)\s+)?(?:(?:are|is|still|remain)\s+)*(?:failing|failed|failures?)`,
        // ("Tests failed: 0" counts none — "the tests are failing: 0" states it)
        [String.raw`tests?\s+(?:(?:are|is|still)\s+)+(?:failing|failed)|tests?\s+(?:failing|failed)(?!${STOP_NONE_OF})`, String.raw`tests?\s+(?:(?:are|is|still)\s+)*fail`],
        [STOP_EN_DIDNT, String.raw`(?:did\s+not|didn['’]t)\s+(?:(?:yet|even|actually|really|personally|fully|manually)\s+)?(?:test|verify)`],
        // …never an instruction (1.49) — a clause that opens with the bare verb: "Make the test fail first"; "these changes make the tests fail" stays one
        String.raw`(?<!(?:^[ \t]*(?:[-*+][ \t]+)?|[.!?:;]\**[ \t]+)\**(?:(?:first|then|now),?\s+)?make\s+(?:sure\s+(?:that\s+)?)?(?:the|an?|your|each|this)\s+(?:\w+\s+){0,2})tests?\s+(?:(?:are|is|still)\s+)*fails?`,
      ],
      // A failure named after (or before) one of these words is history, not an admission: "I fixed the 2 failing tests",
      // "Previously 4 tests failed", "the 3 failures from yesterday are fixed" (stopPastFailure — a negator before the word keeps it).
      fixed: ["fixed", "resolved", "repaired", "addressed", "previously", "formerly", "earlier"],
      // a count of ZERO right before an admission makes it none ("0 tests failing", "no tests fail", "none of the
      // tests fail", "zero tests failed"): it says nothing is failing. Regex sources, read just before the admission.
      zeroes: [String.raw`0|zero|no|none(?:\s+of(?:\s+(?:the|these|those|them|my|our))?)?`],
      // …and a failure that "now passes" in the same clause is one already fixed ("the 2 failing tests now pass").
      passNow: [String.raw`now\s+(?:pass|passes|passing|green|succeed|succeeds)`],
      head: "dev-spec evidence gate: your last message says the work is done or verified, but tasks are ticked without verification evidence:",
      headSuite: "dev-spec evidence gate: your last message says the work is done or verified, but the project checks have no passing run since the last task activity:",
      taskLine: (slug, list) => `  - ${slug}: ${list}`,
      suiteLine: (slug, list) => `  - ${slug}: project checks without a passing run since the last task activity: ${list}`,
      more: (n) => `+${n} more`,
      todoTasks: (slug, n, file = "tasks.md") => `Record the evidence before claiming it: read each listed task's _Verify:_ command in .specs/${slug}/${file} (task ${n} first) — a task with several: all of them, in ONE run joined with \` && \` —, run it on the final code only if it is safe to run, and record that run (the command as written) with spec_complete_task {name, number, evidence: {command, exitCode, summary}} after every review is back.`,
      todoSuite: (slug) => `Project checks for ${slug} have no passing run: read them in .specs/roadmap.json (meta.checks), run them only if they are safe to run, and record the runs with spec_finish {evidence} after every review is back.`,
      plainly: "Or say plainly which of these are not verified.",
      implementer: {
        head: (n, slug) => `dev-spec evidence gate: you report task ${n} of '${slug}' as DONE, but`,
        noReport: (file) => `its report (${file}) does not exist.`,
        noRun: (file, cmds) => `its report (${file}) doesn't show the _Verify:_ run — the exact command and its exit code: ${cmds}.`,
        notPassing: (file, cmds) => `its report (${file}) shows no passing run (exit 0) of ${cmds} — a DONE task's _Verify:_ must pass.`,
        notFailing: (file, cmds) => `its report (${file}) shows no failing run (a non-zero exit code) of ${cmds} — the task is marked _Expect: fail_: its proof is the red run.`,
        // the codes are read per run — the LAST run of each _Verify:_ command decides
        lastNotPassing: (file, cmds) => `its report (${file}) ends on a failing run of ${cmds} — the last run of it the report shows exits non-zero; a DONE task's _Verify:_ must pass on the final code.`,
        lastNotFailing: (file, cmds) => `its report (${file}) ends on a passing run of ${cmds} — the task is marked _Expect: fail_: the last run of it the report shows must be the red one (a non-zero exit code).`,
        todo: "Run the command on the final code and put the command, its exit code and the last lines of its output in the report — or report BLOCKED / NEEDS_CONTEXT if it can't pass. (Evidence before claims: the controller ticks the task only with that run.)",
      },
      // the spec-simplifier's DONE (SubagentStop): its report must end with the final passing runs.
      simplifier: {
        head: (slug) => `dev-spec evidence gate: you report the simplification pass of '${slug}' as DONE, but`,
        noReport: (file) => `its report (${file}) does not exist.`,
        noFinal: (file) => `its report (${file}) has no "## Final runs" section with a run in it — the last section, one line per run: - \`<command>\` → exit <code>.`,
        noRun: (file, cmds) => `the "## Final runs" section of its report (${file}) doesn't show these runs with their exit code: ${cmds} — every project check must be there, one line per run: - \`<command>\` → exit <code>.`,
        notPassing: (file, cmds) => `the final runs in its report (${file}) fail: ${cmds} — a simplification must leave every run green.`,
        todo: "Run the project checks (or the full test suite) and the changed tasks' _Verify:_ on the final code and list them last in the report, under \"## Final runs\", one line each (- `<command>` → exit <code>, then the last lines of output) — or revert the change that made a run fail, or report BLOCKED. (\"Behaviour unchanged\" is a claim: the runs are its proof.)",
      },
      // `dev-spec stop-check` when nothing is sent back (the why code → one line).
      allow: {
        off: () => "evidence gate: off (roadmap.json meta.stopCheck: false) — nothing checked.",
        "stop-hook-active": () => "evidence gate: this stop was already sent back once (stop_hook_active) — allowed.",
        "no-specs": () => "evidence gate: no dev-spec .specs/ here — nothing to check.",
        "no-claim": () => "evidence gate: the message claims no completion or verification — allowed.",
        admitted: () => "evidence gate: the message says plainly what is not verified (or failing) — allowed.",
        "no-recent": (i) => `evidence gate: no feature was active in the last ${i.hours} h (a task ticked, evidence recorded or tasks.md edited) — allowed.`,
        verified: (i) => `evidence gate: every ticked task of the recently active features has passing evidence (${i.list}) — allowed.`,
        "not-done": () => "evidence gate: the subagent reports BLOCKED / NEEDS_CONTEXT — allowed.",
        "no-changes": () => "evidence gate: the simplifier reports NO_CHANGES — nothing to prove, allowed.",
        "no-report": () => "evidence gate: the message names no simplification report (.specs/<feature>/.execution/simplify-report.md) — allowed.",
        "simplify-ok": (i) => `evidence gate: the simplification report of '${i.slug}' ends with its passing runs — allowed.`,
        "no-task": () => "evidence gate: the message names no task report (.specs/<feature>/.execution/task-N-report.md) — allowed.",
        "nothing-to-verify": (i) => `evidence gate: task ${i.n} of '${i.slug}' has no runnable _Verify:_ command — allowed.`,
        "report-ok": (i) => `evidence gate: the report of task ${i.n} of '${i.slug}' shows its _Verify:_ run — allowed.`,
      },
      on: "Evidence gate ON — a turn that ends saying the work is done or verified is sent back while a recently active feature has ticked tasks without verification evidence (roadmap.json meta.stopCheck; hooks/stop-hook.js).",
      off: "Evidence gate OFF — the end-of-turn claim check is disabled (roadmap.json meta.stopCheck: false).",
      badValue: (v) => `--stop-check takes on or off (got '${v}').`,
    },
    scopeGuard: {
      on: "Guard mode SCOPE — Write/Edit on a code file outside .specs/ asks unless an open task of an approved feature names it in _Implements:_ (the file, its folder or a glob; test files excepted), and asks for every code edit while no feature has approved, unfinished tasks (roadmap.json meta.guard: \"scope\"). Test files are allowed while a feature's test plan is approved and the feature is unfinished (Phase 4 writes the failing tests before the tasks gate), and every code file while a spike is under way (its prototype).",
      ask: (file, features, hint, level = "scope") => `dev-spec guard (scope): ${file} is not in the plan — no open task of ${features} names it in _Implements:_. ${hint} (Guard mode is ${level} — ${DEV_SPEC} init --guard on allows every code file while tasks are approved; --guard off disables it.)`,
      hint: {
        "same-folder": (n, slug, ref) => `Add it to task ${n}'s _Implements:_ (${slug} — same folder as ${ref}) and re-approve the tasks phase, or plan the change with /spec-review ${slug} converge (spec_append_tasks).`,
        nearby: (n, slug, ref) => `Add it to task ${n}'s _Implements:_ (${slug} — it plans ${ref} nearby) and re-approve the tasks phase, or plan the change with /spec-review ${slug} converge (spec_append_tasks).`,
        next: (n, slug) => `Add it to the _Implements:_ of task ${n} (${slug}, the next open task) and re-approve the tasks phase, or plan the change with /spec-review ${slug} converge (spec_append_tasks).`,
      },
    },
    // 1.36 protected tests (roadmap.json meta.guard "tests" · spec_feature {action: "protect" | "unprotect"} · `dev-spec feature
    // protect|unprotect`). `ask` is read by the USER (the permission prompt), `deny` by the AGENT (+ `denyUser`, the line the user sees).
    // The "dev-spec guard (tests)" prefix, _Implements:_, _Verify:_, meta keys and the commands stay English.
    protectedTests: {
      on: `Guard mode TESTS — the scope guard, plus protected tests: once a feature's tasks are approved, the test files present then (and those a ticked task names in _Implements:_ or runs in its _Verify:_) are protected — editing, removing or moving one asks unless a task that can start now names it in _Implements:_, and is refused under meta.approvalGuard deny. Only the user lifts one: ${DEV_SPEC} feature unprotect <feature> <file> --reason "…".`,
      unguarded: "The protected tests are listed in each feature's .state.json — only the approval guard (init --approval-guard ask|deny) keeps an agent from editing that list.",
      whyFile: (slug, day) => `it is one of ${slug}'s protected tests${day ? ` (recorded ${day})` : ""}`,
      whyFolder: (n, first) => `it holds ${n} protected test(s), e.g. ${first}`,
      current: (list) => `The tasks that can start now — ${list} — don't name it in _Implements:_.`,
      noCurrent: "No task that can start now names it in _Implements:_.",
      reopened: (list) => `It is the planned test of the reopened task(s) ${list} — a task reopened after its tick never unlocks its planned test again: it changes only with a lift (below).`,
      planHint: (n, slug) => ` To plan the change, add it to the _Implements:_ of task ${n} (${slug}) and re-approve the tasks phase.`,
      ask: (file, why, current, planHint, lift) => `dev-spec guard (tests): ${file} is a protected test — ${why}. ${current} A task that makes a test pass changes the code, not the test: confirm only if you want this test changed.${planHint} To allow it for the feature, lift it yourself: ${lift}. (Guard mode is tests — ${DEV_SPEC} init --guard scope stops protecting tests.)`,
      deny: (file, why) => `dev-spec guard (tests): refused — ${file} is a protected test (${why}), and a protected test changes only by the user's decision (meta.approvalGuard: deny). Do not change it another way (a shell command, a script, git): stop, report the test and why you would change it, and let the user decide.`,
      denyUser: (file, cmd) => `dev-spec guard refused an agent's edit of the protected test ${file}. To allow it yourself: ${cmd}`,
      snapshotNote: (n, cap) => `Protected tests: ${n} test file(s) recorded — editing, removing or moving one now asks unless a task that can start now names it in _Implements:_.` + (cap ? ` Only the first ${cap} were recorded (the list is capped).` : ""),
      briefDod: (n) => `Protected tests (meta.guard tests${n ? ` — ${n} file(s) on this feature's list` : ""}): edit, rename or delete an existing test file only when THIS task's _Implements:_ names it; make a red test green by fixing the code, never the test. If the guard asks or refuses, stop and report NEEDS_CONTEXT naming the test — never route around it (a shell command, a script, git).`,
      briefDodReopened: (n, slug) => `Protected tests (meta.guard tests${n ? ` — ${n} file(s) on this feature's list` : ""}): this task was reopened after its tick, so it unlocks no test file — not even one its _Implements:_ names: such a test changes only with the user's lift (${DEV_SPEC} feature unprotect ${slug} <file> --reason "…" — theirs to run); make a red test green by fixing the code, never the test. If the guard asks or refuses, stop and report NEEDS_CONTEXT naming the test — never route around it (a shell command, a script, git).`,
      via: { approval: "the tasks approval", protect: "feature protect" },
      listNote: (slug, n, day, via, added) => `${slug} — ${n} protected test file(s)` + (day ? ` since ${day}${via ? ` (${via})` : ""}` : "") + `; ${added} added now.`,
      unlifted: (file) => `The lift of ${file} ended — it is protected again.`,
      truncated: (cap) => `The list reached its cap (${cap} files): the tests past it are not protected.`,
      notEnforced: `The guard reads the list only at guard tests (${DEV_SPEC} init --guard tests).`,
      lifted: (file, slug, listed) => `Lifted the protection of ${file} (${slug}): it may change until ${DEV_SPEC} feature protect ${slug} ${file}.` + (listed ? "" : " (It was not on the feature's protected list.)"),
      // feature protect <f> <file> --accept (1.36.0 review 3): the test's current content recorded as the authorised one
      accepted: (file, slug) => `Accepted the current content of ${file} (${slug}): its recorded hash is this content now — finish names a later change. Finish it again (${DEV_SPEC} finish ${slug} --write): the merge summary then lists the accept and no longer names the test as changed.`,
      err: {
        fileRequired: `unprotect needs the test file: ${DEV_SPEC} feature unprotect <feature> <file> --reason "…" (spec_feature {action: "unprotect", file, reason}).`,
        reasonRequired: "unprotect needs a reason (one line, at most 500 characters): why this protected test may change.",
        acceptFileRequired: `Accepting a test's content needs the test file: ${DEV_SPEC} feature protect <feature> <file> --accept --reason "…" (spec_feature {action: "protect", file, accept: true, reason}).`,
        acceptReasonRequired: "Accepting a test's content needs a reason (one line, at most 500 characters): why its current content is the right one.",
        // 1.36.0 review 4: the accept over MCP elicitation, the test rewritten while the question waited
        acceptChangedSincePreview: (file) => `Nothing accepted: ${file} changed after the user was asked to accept its content (edited while the question waited) — their confirmation covered the content they were shown. Ask them again.`,
        notATest: (file) => `${file} is not a test file (by its name or its folder) — only test files are protected.`,
        outside: (file) => `${file} is outside the project.`,
      },
      finishWarn: (slug, list, more) => `Protected tests of ${slug} changed with no recorded reason (no task re-baselined them, no lift covers them): ${list}${more ? ` and ${more} more` : ""} — check each change is intended (a test made to pass is a weakened test); if it is, accept it: ${DEV_SPEC} feature protect ${slug} <file> --accept --reason "…".`,
      changed: (file) => `${file} (changed)`,
      deleted: (file) => `${file} (deleted)`,
      // 1.41.1: a listed key that is no file of the project by its real path — never hashed, never counted (nothing about what it names)
      ignored: (slug, list, more) => `Protected tests of ${slug}: ${list}${more ? ` and ${more} more` : ""} — listed in .state.json but no file of this project by its real path (outside it, or behind a link): never hashed nor counted; remove the entries by hand.`,
      summaryHead: "## Protected tests",
      summaryLine: (n, k) => `${n} protected test file(s); ${k} changed with no recorded reason.`,
      summaryLift: (file, by, reason) => `- lifted: ${file} — by ${by}: "${reason}"`,
      summaryAccept: (file, by, reason) => `- accepted: ${file} — by ${by}: "${reason}"`,
      doctorMissing: (slug) => `guard tests: ${slug} has approved tasks but no protected-tests snapshot (its tasks were approved before the level was set) — take one: ${DEV_SPEC} feature protect ${slug}.`,
      // 1.36.0 review 3: a lift of a finished feature, recorded before its finish, never ended (first: the one file, else null)
      doctorLiftAfterFinish: (slug, files, first) => `guard tests: ${slug}'s lift of ${files} is still in force after its finish — ${first ? "the test stays" : "the tests stay"} unprotected for every feature: end it (${DEV_SPEC} feature protect ${slug} ${first || "<file>"}) or accept its current content (${DEV_SPEC} feature protect ${slug} ${first || "<file>"} --accept --reason "…").`,
    },

    // the decision log (.specs/<feature>/decisions.md, spec_decide) and the spike kind (investigate → decide).
    // IDs (D-n), the markers (_Kind:_ _Date:_ _Affects:_ _Supersedes:_ _Outcome:_) and their values stay English.
    decisions: {
      header: (name) => `# Decisions: ${name}

<!-- Decision log — append-only, committed with the spec. spec_decide (dev-spec decide) adds each entry: D-1, D-2…
     never renumbered, never rewritten. _Affects:_ names the AC IDs, T-IDs and design sections a decision touches;
     a later decision that replaces one says _Supersedes: D-n_. Discoveries (facts learnt while working) use the
     same log (_Kind: discovery_). -->
`,
      labels: { context: "Context", decision: "Decision", discovery: "Discovery", lesson: "Lesson", consequences: "Consequences" },
      kinds: { decision: "decision", discovery: "discovery", lesson: "lesson" },
      titleRequired: "a decision needs a title (one line of text).",
      decisionRequired: "a decision needs its text — decision: what was decided (for a discovery: what was found; for a lesson: the rule).",
      badText: (field) => `${field} must be text.`,
      tooLong: (field, max) => `${field} is too long (at most ${max} characters).`,
      badKind: (v) => `kind must be decision, discovery or lesson (got ${v}).`,
      // 1.41 the lesson kind: why a confirmed review finding happened (its cause codes stay English)
      causeRequired: (list) => `a lesson needs its cause — one of ${list}, as the agent that wrote the code gave it (never a guess). Nothing was written.`,
      badCause: (v, list) => `unknown cause ${v} — a lesson's cause is one of ${list}. Nothing was written.`,
      lessonOnly: "cause and target belong to a lesson (kind: lesson) — a decision or a discovery has neither. Nothing was written.",
      badTarget: (v) => `target ${v} is no path inside the project (a network path, an absolute path elsewhere or a way out with .. names none; a file at the root: ./Makefile). Nothing was written.`,
      targetGone: (rel, cause) => `target ${rel} is not there — with cause ${cause}, the target is a file that exists (the guidance that was wrong, the code that was copied). Nothing was written.`,
      badAffectsChange: (list) => `unknown _Affects:_ reference(s): ${list} — a change names an AC ID its change.md defines, or a section heading of change.md (Summary, Acceptance Criteria, Approach, Tasks). Nothing was written.`, // 1.21 verify V7
      badAffects: (list) => `unknown _Affects:_ reference(s): ${list} — an AC ID must be defined in requirements.md, a T-ID planned in test-plan.md, an EC/NFR/SC ID written in requirements.md; anything else must be a section heading of design.md (bug.md / design.md for a bugfix, spike.md for a spike). Nothing was written.`,
      badSupersedes: (list) => `_Supersedes:_ must name decisions already in this log (D-n): ${list}. Nothing was written.`,
      unsafeFile: (rel) => `${rel} is not a regular file inside .specs/ (a symbolic link, or it resolves outside the project) — replace it with a plain file first. Nothing was written.`,
      recorded: (id, kind, file) => `Recorded ${id} (${kind}) in ${file}.`,
      briefHeading: "## Decisions",
      briefIntro: "Decisions and discoveries (decisions.md) that cite this task's criteria or tests — respect them:",
      briefOmitted: (list) => `…and ${list} — see decisions.md.`,
      briefLessonsHeading: "## Lessons from this feature's reviews",
      briefLessonsIntro: "Confirmed findings of earlier tasks and why they happened (decisions.md) — don't repeat them:",
      // spec_finish: the open lessons — the finish batch's ONE question (commands/spec-finish.md), never a blocker
      finishOpen: (ids, slug) => `${ids.length} lesson(s) wait for the user's decision (${ids.join(", ")}): propose every amendment in ONE question, edit each file once, then close them with one decision that supersedes them (spec_decide {name: "${slug}", title: "Lessons of ${slug}: amended …", decision: "<per lesson: applied → file, or declined → why>", supersedes: [${ids.map((x) => JSON.stringify(x)).join(", ")}]} · ${DEV_SPEC} decide ${slug} --title "Lessons of ${slug}: amended …" --decision "<per lesson: applied → file, or declined → why>" --supersedes ${ids.join(",")}).`,
      supersedesNote: (list) => `supersedes ${list}`,
      prHeading: "## Decisions",
      catalogLine: (n, list) => `Decisions (${n}): ${list}`,
      superseded: "superseded",
      affectsApproved: (list, slug, phases) => `decisions recorded after an approval touch the approved spec: ${list} — re-review what they change (spec_impact ${slug} --phase ${phases}), update the spec, then re-approve.`,
      affectsApprovedEntry: (id, refs, file, day) => `${id} (${refs}) after ${file} was approved (${day})`,
      phantomDoctor: (list) => `_Affects:_ references in decisions.md that name nothing in this feature: ${list} — a typo, or a criterion / test / section removed since.`,
      phantom: (id, ref) => `${id} _Affects:_ ${ref} — names nothing in this feature (a typo, or a criterion / test / section removed since)`,
      cliRecorded: (id, title, file) => `✎ ${id} — ${title}  (${file})`,
    },
    spike: {
      kind: "spike",
      kicker: "Spike (investigation)",
      report: (a) => `# Spike: ${a.name}

<!-- Spike (investigate → decide): a timeboxed investigation that ends in a DECISION, not in production code.
     Prototype code lives OUTSIDE .specs/ (a scratch folder or a branch) — link it under Evidence.
     spec_doctor fails until "Decision" is written, and warns once the timebox date passes without one.
     State the outcome on its own line: _Outcome: go_ · _Outcome: no-go_ · _Outcome: pivot_ -->

## Question
${a.question || "> **TODO** — the one question this spike answers (what answer would change the plan?)."}

## Timebox
${a.until ? `**Until:** ${a.until}${a.raw && a.raw !== a.until ? ` (${a.raw})` : ""}` : "> **TODO** — the end date (YYYY-MM-DD) or the effort cap. When it ends, decide with the evidence you have."}

## Options considered
- [option A — what it is, what it would cost]
- [option B]

## Evidence
<!-- Links, measurements, prototypes (the code stays outside the spec — link it here), what was tried and what happened. -->
- [link / measurement / prototype — and what it showed]

## Decision
> **TODO** — go / no-go / pivot, and why: the evidence that decided it.

_Outcome: [go | no-go | pivot]_

## Follow-up
- [go: the feature to spec (spec_create) · no-go: why it was dropped · pivot: the new question]
`,
      tasks: (name) => `# Tasks: ${name}

<!-- A spike has no requirements / design gates: question → investigate → decide. Prototype code lives OUTSIDE
     .specs/ — link it under spike.md → Evidence. When the timebox ends, decide with what you have. -->

## Phase: Investigate
- [ ] 1. [shared] Sharpen the question and set the timebox in spike.md (what answer would change the plan?)
- [ ] 2. [shared] List the options considered in spike.md → Options considered
- [ ] 3. [shared] Gather the evidence — prototypes (outside .specs/), measurements, links — in spike.md → Evidence
- [ ] 4. [shared] Record the decision (go / no-go / pivot) and its rationale in spike.md → Decision; log it with spec_decide
**Checkpoint:** the question has an answer backed by evidence.
`,
      badTimebox: (v) => `timebox must be an end date (YYYY-MM-DD) or a duration from today (e.g. 3d, 2w, 8h) — got ${v}.`,
      spikeOnly: (arg) => `${arg} only applies to a spike (kind: "spike").`,
      // the CLI names its flag and its own way to make a spike (as bugPrefill.bugOnlyCli does)
      spikeOnlyCli: (flag) => `${flag} only applies to a spike — create it as one: ${DEV_SPEC} spike "<name>" ${flag} "…" (or --kind spike).`,
      tracksIgnored: (list) => `A spike is core-only — tracks ignored (${list}); give them to the feature you spec after a 'go'.`,
      noTracks: (slug) => `'${slug}' is a spike — it has no tracks. After a 'go', spec the real feature with its tracks (spec_create).`,
      noGate: (phase, slug) => `'${slug}' is a spike: it has no ${phase} gate — it goes question → investigate → decide. Record the decision in spike.md → Decision (spec_decide logs it); spec_finish closes it.`,
      doctor: {
        missing: "spike.md is missing — a spike's question, evidence and decision live there.",
        questionOk: "the question is written",
        questionMissing: "spike.md → Question is still the template — write the one question this spike answers.",
        decisionOk: (o) => `decision recorded (_Outcome: ${o}_)`,
        decisionMissing: "spike.md → Decision is not written yet (go / no-go / pivot + rationale) — the spike isn't done until it is.",
        outcomeMissing: "the decision is written but its outcome isn't stated — add a line _Outcome: go_, _Outcome: no-go_ or _Outcome: pivot_.",
        timeboxOk: (d) => `timebox until ${d}`,
        timeboxPassed: (d) => `the timebox ended on ${d} and no decision is recorded — decide with the evidence you have (go / no-go / pivot), or extend the timebox on purpose.`,
        timeboxUnset: "no timebox set — write an end date (YYYY-MM-DD) in spike.md → Timebox.",
        timeboxNoDate: "the timebox has no end date (YYYY-MM-DD) — when it runs out can't be checked.",
        timeboxDecided: "decided — the timebox is closed",
      },
      next: {
        missing: (slug) => `spike.md is missing — scaffold it again: ${DEV_SPEC} spike "${slug}" (create-only: what exists is kept).`,
        fillQuestion: (slug) => `Write the question this spike answers (and its timebox) in spike.md → Question / Timebox — /spec-spike ${slug}.`,
        investigate: (n, text, slug) => `Investigate — task #${n}: ${text}. Prototype code stays outside .specs/ (link it under spike.md → Evidence); tick it: ${DEV_SPEC} done ${slug} ${n}.`,
        decide: (slug) => `Record the decision in spike.md → Decision — go / no-go / pivot, the rationale and its _Outcome:_ line — and log it: /spec-change ${slug} decide (spec_decide).`,
        outcome: (slug) => `State the outcome in spike.md → Decision: a line _Outcome: go_, _Outcome: no-go_ or _Outcome: pivot_ (/spec-spike ${slug}).`,
        timeboxPassed: (d) => `The timebox ended on ${d}: decide with the evidence you have.`,
        goCreateFirst: (slug, name, summary) => `Decision: go. Spec the real feature — spec_create {name: "${name}", summary: ${JSON.stringify(summary)}} (${DEV_SPEC} create "${name}" --summary ${JSON.stringify(summary)}) — then archive the spike: /feature archive ${slug}.`,
        goArchiveFirst: (slug, name, summary) => `Decision: go. Archive the spike first — /feature archive ${slug} (it frees the name) — then spec the real feature: spec_create {name: "${name}", summary: ${JSON.stringify(summary)}} (${DEV_SPEC} create "${name}" --summary ${JSON.stringify(summary)}).`,
        noGo: (slug, reason) => `Decision: no-go${reason ? ` — ${reason}` : ""}. Archive the spike with its reason (it stays in spike.md → Decision): /feature archive ${slug}.`,
        pivot: (slug, reason) => `Decision: pivot${reason ? ` — ${reason}` : ""}. Start a new spike for the new direction (${DEV_SPEC} spike "<new question>") — or spec the feature if the answer is already clear — then archive this one: /feature archive ${slug}.`,
      },
      finish: {
        ready: (slug) => `spike '${slug}' is ready to finish — its decision is recorded. Act on it (spec_next_action says how).`,
        notReady: (slug) => `spike '${slug}' is not ready to finish:`,
        missing: "spike.md is missing",
        decisionBlocker: "spike.md → Decision is not written yet (go / no-go / pivot + rationale)",
        prQuestion: "## Question",
        prDecision: (o) => `## Decision${o ? ` — ${o}` : ""}`,
        prEvidence: "## Evidence",
        prOptions: "## Options considered",
        prFollowUp: "## Follow-up",
        checks: ["The decision is shared with the people it affects.", "Prototype code stays out of the main branch — the real feature rewrites what it keeps as its own tasks."],
      },
      roadmapTimebox: (d) => `spike: the timebox ended on ${d} with no decision`,
      catalogQuestion: (q) => `Question: ${q}`,
      catalogOutcome: (o) => `Decision: ${o}`,
      catalogPending: "Decision: pending",
      exportSection: "Spike",
      cliQuestion: (q) => `  question: ${q}`,
      cliUntil: (d) => `  timebox: until ${d}`,
    },

    // Flows — design-first. The flow values (requirements-first · design-first) and phase tokens stay English-stable.
    flow: {
      required: (slug, known) => `flow required — one of: ${known} (spec_feature {action: "flow", name: "${slug}", flow}; CLI: ${DEV_SPEC} feature flow ${slug} <flow>).`,
      kindRefused: (slug, kind) => `'${slug}' is a ${kind}: it follows its own fixed phase order — the flow applies to features only.`,
      kindIgnored: (kind) => `flow ignored: a ${kind} follows its own fixed phase order (the flow applies to features only).`,
      kept: (slug, cur, asked) => `flow kept: '${slug}' follows ${cur} (asked: ${asked}) — change it with spec_feature {action: "flow"} (CLI: ${DEV_SPEC} feature flow ${slug} ${asked}).`,
      set: (slug, flow, prev, order) => `'${slug}' now follows the ${flow} flow (was ${prev}) — phase order: ${order}.`,
      same: (slug, flow, order) => `'${slug}' already follows the ${flow} flow — phase order: ${order}.`,
      approvedStay: (list) => `Phases already approved stay approved: ${list}.`,
      created: (order) => `design-first flow — phase order: ${order} (the requirements are written after the design is approved).`,
      nextNote: (order) => `(design-first flow: ${order})`,
      laterPhase: (detail) => `requirements.md is a later phase (design-first) — ${detail}`,
    },
    // a feature's own git branch (spec_create {branch} / create --branch). Branch names, commands and git's own words stay as given.
    branch: {
      invalid: (name) => `'${name}' is not a branch name dev-spec can hand to git: letters, digits, '.', '_', '+', '-' and '/' only (no space, quote or shell character), no '..' or '//', no part starting with '.' or ending with '.lock', not starting with '-' or '/', not ending with '/' or '.', not HEAD — at most 200 characters.`,
      empty: "branch: give a name, or true for the default (feature/<slug> · fix/<slug> for a bugfix · spike/<slug> for a spike).",
      noGit: (name) => `No git repository here — no branch was recorded (${name} would have been the feature's branch; the feature was created).`,
      exists: (name) => `A git branch named ${name} already exists — not recorded, and never switched to (it may hold other work): name another one (branch: "<name>" · --branch <name>), or leave the option out.`,
      kept: (name, asked) => `The feature's branch stays ${name}, recorded when it started (${asked} was not recorded).`,
      run: (command) => `The feature's own branch: run ${command} to start on it (this server never runs git).`,
      notOn: (name, current, command) => `This feature's branch is ${name} and you are on ${current} — ${command} first.`,
      summary: (name, base, short) => `Branch: \`${name}\`${base ? ` — from \`${base}\`` : ""}${short ? ` at ${short}` : ""}`,
      finishLine: (name, base) => (base ? `Branch ${name} (from ${base}): 1. merge it into ${base} locally — git switch ${base}, then git merge ${name} · 2. keep the branch.`
        : `Branch ${name}: 1. merge it locally into the branch it started from · 2. keep the branch.`),
      statusLine: (name, base, short, current) => `  branch: ${name}${base ? ` (from ${base}${short ? ` at ${short}` : ""})` : short ? ` (from ${short})` : ""}${current ? (current === name ? " — you are on it" : ` — you are on ${current}`) : ""}`,
      logSince: (base, short) => `  read since the feature started: ${base ? base + " at " : ""}${short} (git log ${short}..HEAD)`,
      cliCreated: (name, base, short) => `  Branch ${name} created${base ? ` from ${base}` : ""}${short ? ` (${short})` : ""} — you are on it now.`,
      cliSwitched: (name) => `  Now on the feature's branch ${name}.`,
      cliOn: (name) => `  On the feature's branch ${name}.`,
      cliGitMissing: (command) => `  ▲ git could not be started here — the branch is recorded but was not created: ${command}`,
      cliFailed: (command, why) => `  ▲ \`${command}\` failed${why ? `: ${why}` : ""} — the branch is recorded; run the command once that is fixed.`,
      cliTrackWord: (word) => `--branch ${word}: '${word}' is a track — put the tracks before --branch (create "<name>" ${word} --branch), or write --branch=${word} for a branch of that name.`,
      // 1.45 the base the project checks ran on (finish --run measures it before the checks; every finish compares that record with the
      // base's tip now, read from the refs files): ONE finish warning for behind / moved — never a blocker — and one merge-summary line.
      // base: the branch as a line names it (main, origin/main — a name every shell takes unquoted); null: the generic phrase, no
      // command. n: the commits the branch lacks (null: git could not count); why: baseWhy's reason the conflicts were not checked.
      baseWhy: { partial: "a partial clone lacks objects, and dev-spec never fetches", git: "git could not compute the merge — a shallow clone (its count may be short too, and the merge needs the history: git fetch --unshallow first), unrelated histories or a git older than 2.38" },
      baseBehind: (base, n, conflicts, more, why, slug) => `The project checks ran on a branch that lacks ${n == null ? "commits" : n + " commit(s)"} of ${base || "the branch it merges into"}` +
        (conflicts && conflicts.length ? ` — merging it conflicts in ${conflicts.join(", ")}${more ? ` and ${more} more` : ""}` : why ? ` (conflicts not checked: ${why})` : " (merging it: no conflict)") +
        `: what you would merge was never checked. Merge ${base ? `${base} into the branch (git merge ${base})` : "it into the branch"}, then run the checks again: ${DEV_SPEC} finish ${slug} --run.`,
      baseMoved: (base, from, to, slug) => `${base || "The branch it merges into"} moved since the project checks ran (${from} → ${to}; a merge of this branch into it moves it too): its new commits were never checked with this branch. ` +
        `Merge ${base ? `${base} into the branch again (git merge ${base})` : "it into the branch again"}, then run the checks: ${DEV_SPEC} finish ${slug} --run.`,
      baseSummary: (status, base, tip, n, runTip) => `Base: \`${base || "?"}\`${tip ? ` @${tip}` : ""} — ` + (status === "behind" ? `the project checks ran without ${n == null ? "some" : n} of its commits`
        : status === "moved" ? `it moved since the project checks ran (they saw @${runTip})` : status === "same-tree" ? "its tip has the tree of the commit the checks ran on"
          : "the project checks ran on a branch containing it"),
      // 1.46 BASE-U: the base's upstream had commits neither the base nor the checked branch had, as of the last fetch before the run
      // (dev-spec never fetches) — a warning of its own right after the base's, and a clause at the end of the summary line. up: the
      // upstream as a line names it (origin/main); n: those commits. The remedy keeps dev-guardian's diff base and this one on one base.
      baseUpstream: (up, n, base, slug) => `${up} — ${base ? base + "'s" : "the base's"} upstream, as of the last fetch before the checks ran — has ${n} commit(s) neither ${base || "the base"} nor the checked branch has: what lands after a pull was never checked. ` +
        `Bring ${base || "the base"} up to date (git pull on it), merge it into the branch, then run the checks: ${DEV_SPEC} finish ${slug} --run.`,
      baseSummaryUpstream: (up, n) => `; ${up}, its upstream, has ${n} commit(s) more (as of the last fetch before the checks ran)`,
    },
    // spec_import plan · execplan · bmad. Headings in the feature's language; IDs and markers stay English-stable.
    importPlans: {
      plansDir: "Claude Code plan mode keeps plans under plansDirectory (default ~/.claude/plans — outside the project): copy the plan into the project first, or set plansDirectory to a folder inside it.",
      several: (dir, list) => `'${dir}' holds several documents (${list}) — pass the one to import.`,
      planTitle: "Plan",
      wNoSteps: "no checklist, to-do or steps list found — the scaffold's tasks.md was kept (break the work into tasks with /spec <feature> tasks)",
      wCancelled: (list) => `cancelled to-dos imported as open tasks (drop the ones that no longer apply): ${list}`,
      wNoDesignLeft: "nothing left for the design beyond the criteria and the steps — the scaffold's design.md was kept",
      wNotExecPlan: "no ExecPlan sections found (Progress, Decision Log, Concrete Steps, Validation and Acceptance …) — is this an ExecPlan? Try tool 'plan'.",
      decisionsHeading: "## Decisions",
      nonFunctional: "## Non-Functional Requirements",
      wUnknownAc: (story, task, list) => `${story}, '${task}': AC reference(s) ${list} match no criterion of that story — kept as written`,
      wWorkflow: (list) => `BMAD workflow records not imported (left in place): ${list}`,
    },
    // spec_import {tool: "fluidplan"}: the text the import writes (decisions.md entries, design.md, tasks.md bodies) and its
    // warnings. fluidplan's own EN / FR labels are read by the engine (FP_SEC …), never here. [NEEDS CLARIFICATION], the D-n IDs and
    // the _Requirements:_ / _Implements:_ / _Verify:_ / _Depends:_ markers stay English-stable.
    importFluidplan: {
      several: (dir, list) => `'${dir}' holds several fluidplan plans (${list}) — pass the one to import (its folder, its plan.json or its PLAN.md).`,
      notFluidplan: (file) => `'${file}' is not a fluidplan PLAN.md or DECISIONS.md (no '<title> — execution plan' / '<title> — decisions' heading, no '### [ ] 1.1 <task> · D1' task).`,
      notFluidplanText: "The text is not a fluidplan PLAN.md or DECISIONS.md (no '<title> — execution plan' / '<title> — decisions' heading, no '### [ ] 1.1 <task> · D1' task).",
      decisionsIntro: "The context, choice and consequences of each decision are in decisions.md.",
      rejectedMark: "rejected",
      openMark: (state) => `still open in fluidplan (${state})`,
      chosen: "chosen",
      tradeoffsHead: ["Decision", "Option", "Pros", "Cons", "Effort"],
      context: "## Context",
      sourceDoc: (p) => `Source document: \`${p}\``,
      glossary: "## Glossary",
      finalCheck: "## Final check",
      visuals: "## Visuals",
      outOfScope: "## Out of Scope",
      openDecisions: "## Open decisions",
      openLine: (id, title, state, acs, note) => `- [NEEDS CLARIFICATION] **${id} · ${title}** — ${state}${note ? `: ${note}` : ""}${acs ? ` (the criteria it drives: ${acs})` : ""}: settle it in fluidplan, or here, before approving the requirements`,
      constraints: "## Global Constraints",
      themes: "## Themes",
      revisionNote: (round, note) => `Revision (round ${round}): ${note}`,
      label: {
        decision: "Decision", deletes: "To delete", untraced: "Other files named (not traced)", verify: "Verify (no marker)", do: "Do", remark: "Remark", remarks: "Remarks",
        itemsKept: "Items kept", items: "Items", importance: "Importance", phase: "Phase", page: "Theme", proposal: "Proposal", rewritten: "rewritten by the reviewer",
        pros: "pros", cons: "cons", effort: "effort", cost: "cost", others: "Other options", dependsOn: "Depends on", fluidplan: "fluidplan decision",
        question: "Open question in the source", sourceRef: "In the source", learnMore: "More", subtitle: "Subtitle",
      },
      importance: { critical: "critical", important: "important", minor: "minor" },
      verdict: { pending: "no answer", modify: "to change", explain: "a question asked", ko: "rejected", mixed: "partly settled" },
      otherOption: "another option (described in the remark)",
      rejected: (reason) => `Rejected — not part of this feature${reason ? `: ${reason}` : "."}`,
      wDraft: (pending, revise) => `the fluidplan plan is not settled (DRAFT: ${pending} decision(s) without an answer, ${revise} to rework) — settle it in fluidplan and finalize it, or clarify the open decisions here`,
      wOpen: (list) => `decisions still open in fluidplan — no decisions.md entry, listed under Open decisions with [NEEDS CLARIFICATION]: ${list}`,
      wRejected: (list) => `decisions rejected in fluidplan (Not OK) — recorded in decisions.md as rejected and listed under Out of Scope (fluidplan keeps none of their tasks): ${list}`,
      wAfter: (task, ref) => `task ${task}: after '${ref}' names no task the plan keeps — no _Depends:_ for it`,
      wPath: (task, p) => `task ${task}: '${p}' is not a project-relative path (absolute, home, URL, '..' or a glob) — named in the task text, not in _Implements:_`,
      wVerify: (task, cmd) => `task ${task}: the verify command '${cmd}' can't be written as a _Verify:_ marker — kept in the task text`,
      wRounds: "fluidplan's round history (rounds/, the verdicts of earlier rounds) is not imported — the settled decisions are, with their latest revision note",
      wCycle: (tasks, dropped) => `tasks ${tasks}: their 'after' form a cycle — none of them could start. Dropped: ${dropped} (task → the later task it waited for, against the plan's order); fix the order in fluidplan`,
      wNoExport: "state.json says the plan was exported, but its PLAN.md was not found (the plan folder, plan.json's output, fluidplan.config.json's outputDir) — the tasks come from plan.json, their ticks not imported",
      wNoDecisions: "no DECISIONS.md and no plan.json beside PLAN.md — decisions.md holds only what PLAN.md says of each decision (its choice and importance: no why, no alternatives)",
      wBadJson: (file, err) => `${file} is not a valid JSON object (${err}) — not read`,
      wVisuals: (list) => `fluidplan's visuals are drawn by its page — named in design.md (Visuals), not rendered: ${list}`,
      wNoTasks: "the plan keeps no task — the scaffold's tasks.md was kept",
    },
  };

// spec quality: steering amendments, cross-feature acceptance criteria, the glossary. One group per
// language, merged into MSG (pt-BR derives from pt's). Check ids, reason codes and file names stay English.
const quality = {
    steeringChange: { modified: "changed", removed: "removed" },
    steeringItem: (phase, day, files) => `${phase} (approved ${day}): ${files}`,
    steeringDoctor: (items, slug) => `steering changed after approval — ${items}: re-review against the amended steering, then re-approve (${DEV_SPEC} impact ${slug} --phase steering; without a feature it lists every one concerned).`,
    naSteering: (phases, files, slug) => `Also: steering changed after the approval of ${phases} (${files}) — re-review against it and re-approve if it still holds (${DEV_SPEC} impact ${slug} --phase steering).`,
    impactNeedsName: (phases) => `name required — only phase 'steering' works project-wide (without a feature). Phases: ${phases}.`,
    impactNoReopen: "reopen doesn't apply to phase 'steering' — nothing is unticked: re-review the features listed and re-approve their requirements / design.",
    impactHead: (n, feature) => (feature
      ? (n ? `Steering — ${feature}: approved under an older version of steering that changed since` : `Steering — ${feature}: no approval was made under steering that changed since`)
      : (n ? `Steering — ${n} active feature(s) approved under an older version of steering that changed since` : "Steering — no requirements / design approval was made under steering that changed since")),
    impactUntracked: (list) => `approved before 1.16 (no steering fingerprints — never flagged): ${list}`,
    impactUnreadable: (list) => `skipped — .state.json unreadable: ${list}`,
    impactReReview: (slug, phase) => `Re-review each against the amended steering, then re-approve (/approve ${slug} ${phase}) — the approval records the current steering.`,
    xacKind: { duplicate: "near-duplicate", conflict: "possible conflict" },
    xacWhy: (reason, pct, nums) => (reason === "opposite-modal" ? `SHALL vs SHALL NOT, ${pct}% alike` : reason === "different-numbers" ? `different numbers ${nums}, ${pct}% alike` : `${pct}% alike`),
    xacItem: (mine, other, kind, why) => `${mine} ↔ ${other} (${kind}: ${why})`,
    xacDoctor: (n, list) => `${n} criterion pair(s) read like another active feature's or may contradict them — ${list}. Merge or reword them, or declare _Supersedes: <feature>/US-n.AC-m_ on the newer one.`,
    xacMore: (n) => `… +${n} more`,
    xacHeading: "Possible duplicates / conflicts",
    xacIntro: "Acceptance criteria of different active features that read alike (near-duplicates) or may contradict each other (the same trigger with SHALL vs SHALL NOT, or different numbers) — a heuristic: merge or reword them, or declare _Supersedes:_ on the newer one.",
    xacTruncated: "(bounded — not every criterion was compared)",
    glossaryQuestion: (locs, word, term, def) => `${locs}: '${word}' — the glossary says ${term}${def ? ` (${def})` : ""}. Use "${term}", or amend .specs/steering/glossary.md if '${word}' means something else here.`,
    glossaryMore: (n) => `… and ${n} more word(s) the glossary says to avoid — see spec_doctor (glossary).`,
    glossaryItem: (word, term, locs) => `'${word}' → ${term} (${locs})`,
    glossaryDoctor: (n, list) => `${n} use(s) of words the glossary says to avoid — ${list} (spec_clarify asks about each)`,
    glossaryOk: (n) => `no word the glossary says to avoid in requirements.md / design.md (${n} term(s))`,
    glossaryTruncated: (read, total) => `glossary.md holds ${total} entries — only the first ${read} are read (split or trim it)`,
    briefGlossaryHeading: "## Glossary (terms this task uses)",
    briefGlossaryIntro: "Use these words exactly as defined (.specs/steering/glossary.md) — never the avoided ones; in comments and new names, each takes the code's language (tech.md's `_Code language:_`, else what the code or a written rule uses, else English); in text users see, the product's language:",
    briefGlossaryAvoid: (list) => `avoid: ${list}`,
    briefGlossaryOmitted: (list) => `More entries apply (size) — read them in .specs/steering/glossary.md: ${list}`,
    // 1.35 the design-system registry (.specs/steering/design-system.md): spec_doctor's ui-design-system (keyed by its state), the
    // row spec_finish adds for a New component and the table it appends when the file ends in none.
    dsLegacy: (d, v) => `design approved before ${v} — asked only from its next approval (${d})`,
    dsNoSection: "no Design System Usage section in the design — nothing to check against the registry",
    // 1.37 doctor's ui-deprecated: a Reuse / Extend row naming a component the registry marks `_Deprecated: use X_` (a warn)
    dsDeprecatedNone: "Design System Usage reuses no component the registry marks deprecated",
    dsDeprecated: (n, list) => `Design System Usage reuses or extends ${n} ${n === 1 ? "component" : "components"} the registry (.specs/steering/design-system.md) marks deprecated — ${list}: move to what its marker names, or name that component in the row's notes to say why this one stays`,
    dsDeprecatedItem: (name, use) => (use ? `'${name}' (use ${use})` : `'${name}'`),
    // 1.39: the project report's deprecatedUses.note — what the search does not see (CRIT_1 must-fix 1: the JSON says it too)
    dsDepUsesNote: "Read: the project's .tsx / .jsx / .js and .mdx / .vue / .svelte / .astro files, tests and stories aside. Not seen: a .ts file (a registration, a route table, an Angular component's imports), a dynamic import(), a module only a bundler's alias or a virtual module names, a re-export under another name outside a component folder's index, a tag an auto-import names by its folder (Nuxt's <BaseCard> for components/base/Card.vue), a non-component export or a type reached through a barrel. No import found is not unused: check what is not read before removing a file.",
    // 1.38 +ui's state matrix: each state's label by its English-stable id and the header's cells (UI_STATES — the template's
    // table is built from the same values)
    uiStateLabels: UI_STATES.labels, uiStateHead: UI_STATES.head, uiStateView: UI_STATES.view, uiStateA11y: UI_STATES.a11y,
    // …and doctor's ui-states over it (a warn at size m / l and with no size, a note at s — never a fail)
    usUnfilled: "[UI] UI States is not written yet — its state matrix is checked once it is",
    usNa: "[UI] UI States says n/a — no view to check",
    usNone: "no state matrix in [UI] UI States (the scaffold's table: State, a column per view, then Announced · focus) — a matrix in prose is not checked",
    usOk: (views, n) => `[UI] UI States' matrix answers all ${n} states in ${views === 1 ? "its view" : `its ${views} views`}`,
    usOpen: (n, list) => `[UI] UI States' matrix leaves ${n} ${n === 1 ? "gap" : "gaps"}, a listed state neither designed nor n/a — ${list}. A row per state; in each view what the user sees and can do, or n/a — why (4+ words); one n/a cell answers the whole row (references/ui-design-patterns.md → The states every view needs)`,
    usNoRow: (labels) => `no row: ${labels}`,
    usView: (view, labels) => `${view}: ${labels}`,
    usTable: (n, item) => `table ${n} › ${item}`,
    usSmall: (d) => `at size s the matrix is the author's call — ${d}`,
    usTruncated: (t, r, v, h) => `only the first ${t} tables, ${r} rows each, ${v} view columns and a header's first ${h} cells were read`,
    dsUnfilled: "Design System Usage is not written yet — checked against the registry once it is",
    dsNoRegistry: `no design-system registry yet (.specs/steering/design-system.md) — the one inventory of components and tokens every +ui feature builds from. Create it from the code: steering_scaffold {file: "design-system.md"} · ${DEV_SPEC} steering design-system.md`,
    dsEmptyRegistry: `the design-system registry (.specs/steering/design-system.md) lists no component yet — add the existing ones (spec_scan {designSystem: true} · ${DEV_SPEC} design-system lists what the code holds)`,
    // …and it declares libraries, none of them a package of the project (dsPackaged): the same warning, saying how to name one
    dsEmptyRegistryLibraries: (libs) => `the design-system registry (.specs/steering/design-system.md) lists no component yet, and no library it declares (${libs}) is a package this project depends on — add the existing components (spec_scan {designSystem: true} · ${DEV_SPEC} design-system lists what the code holds), or name the library by its package in _Libraries:_ (@scope/name, or a dependency of package.json)`,
    dsNa: "Design System Usage says n/a — this feature uses no component",
    dsNoRows: "Design System Usage names no component row — list each one as `| Kind | Component | Why / notes |` (Kind: Reuse · Extend · New) so it can be checked against the registry, or write one line: n/a — why this feature uses no component",
    dsMismatch: (n, list) => `Design System Usage and the registry (.specs/steering/design-system.md) disagree in ${n} ${n === 1 ? "row" : "rows"} — ${list}`,
    dsProblem: {
      unknown: (name, near) => `'${name}' is not in the registry${near ? ` (did you mean ${near}?)` : ""}: reuse a listed component, add its row when the code already has it, name a library the registry declares in _Libraries:_ (Component (@library)), or make it a New row`,
      listed: (name, near) => `'${name}' is marked New but the registry already lists ${near}: make it a Reuse or an Extend row — or, when this feature is the one that built it, add _From: <its slug>_ to that registry row`,
      near: (name, near) => `New '${name}' is close to ${near}, which the registry lists: reuse or extend ${near}, or say in the row's notes why ${near} doesn't fit`,
      "no-why": (name) => `New '${name}' doesn't say why no listed component fits`,
    },
    dsGate: (d, size) => `${d} — a size ${size} design needs it before its approval`,
    dsOk: (reuse, extend, news) => `Design System Usage agrees with the registry (Reuse: ${reuse} · Extend: ${extend} · New: ${news})`,
    dsTruncated: (read, total) => `the registry holds ${total} components — only the first ${read} are read with their details (trim it: only this one file is read)`,
    dsTable: { components: "| Component | Path | Variants | Notes |" },
    dsRegistered: (list) => `added to the design-system registry (.specs/steering/design-system.md): ${list}`,
    // 1.41 doctor's reference-examples (structure.md's ## Reference Examples table)
    refExamplesGone: (list, more, file) => `${file} → Reference Examples names files that are gone: ${list}${more ? ` (+${more} more)` : ""} — point the row at the file to copy now, or remove it (a brief names it, never quotes it)`,
    refExamplesTruncated: (n, max, file) => `${file} → Reference Examples: ${n} row(s) past the first ${max} not read — keep the table to the patterns that matter`,
    refExamplesUnread: (file) => `${file} → Reference Examples holds no table — not read (a brief quotes a table's rows: Pattern | Copy | Applies to)`,
    refExamplesOk: (n, file) => `${file} → Reference Examples: ${n} row(s), every file there`,
  };

// every design weighs its choices: doctor's design-tradeoffs / design-risks details (keyed by check id, then by the
// section state: missing · template · empty · few · filled) and spec_clarify's consistency nudge. pt-BR derives from pt.
const designWeigh = {
    "design-tradeoffs": {
      filled: (n) => (n ? `${n} option(s) weighed` : "written as prose (no option list — the options weighed in a paragraph, or why this design has no key decision)"),
      missing: () => "no Alternatives & Trade-offs section — list the options weighed for each key decision (pros, cons, cost of being wrong, the one chosen and why)",
      template: () => "Alternatives & Trade-offs is still the template — replace its placeholders with the options really weighed",
      empty: () => "Alternatives & Trade-offs is empty — list the options weighed for each key decision",
      few: (n, min) => `Alternatives & Trade-offs lists ${n} option(s) — weigh at least ${min} per key decision (a table row or a bullet each: one option alone was never weighed), or say in a sentence why there is no key decision`,
    },
    "design-risks": {
      filled: (n) => (n ? `${n} risk(s) listed` : "written (no row or bullet — an honest 'no material risk' counts)"),
      missing: () => "no Risks section — list what could make the design wrong or the delivery late (likelihood, impact, mitigation, owner)",
      template: () => "Risks is still the template — replace its placeholders with the real risks (or say why there is none)",
      empty: () => "Risks is empty — an honest 'no material risk, because X' is fine; blank is not",
      few: () => "Risks lists no risk",
    },
    // the Reuse & Integration section (states as above, plus `integration`: a brownfield feature's integration-plan.md
    // → Integration Points stands in for it).
    "design-reuse": {
      filled: (n) => (n ? `${n} item(s) named (reused / extended / new)` : "written (no row or bullet — 'greenfield: nothing to reuse yet' counts)"),
      missing: () => "no Reuse & Integration section — name the existing modules, components, helpers or services this feature reuses or extends (with their paths), what is new and why nothing existing fits, and where the new code lives",
      template: () => "Reuse & Integration is still the template — replace its placeholders with what this feature really reuses, extends and adds (or say it is greenfield)",
      empty: () => "Reuse & Integration is empty — name what is reused or extended, or say in a line why nothing is (greenfield); blank is not",
      few: () => "Reuse & Integration names nothing",
      integration: (n) => `covered by integration-plan.md → Integration Points${n ? ` (${n} item(s))` : ""}`,
    },
    // 1.41, sizes m / l: the Silent Regressions section (a warn, never a refusal)
    "design-silent-regressions": {
      filled: (n) => (n ? `${n} number(s) named that can get worse while the tests stay green` : "written (no row — 'None — why' counts)"),
      missing: () => "no Silent Regressions section — name what number can get worse while every test stays green (a bundle's size, a p95, queries per request, tokens per call), one row per METRIC line a project check prints, or say 'None — why' (a track's budget section sets targets; this names the check that prints the number — references/verification.md → Metrics that regress silently)",
      template: () => "Silent Regressions is still the template — name the numbers a project check prints as METRIC lines, or say 'None — why'",
      empty: () => "Silent Regressions is empty — a row per number a project check prints as a METRIC line, or 'None — why'; blank is not an answer",
      few: () => "Silent Regressions names nothing",
    },
    legacyApproval: (d, v = "1.17") => `design approved before ${v} — asked only from its next approval (${d})`,
    // 1.28: a size m / l design's Reuse & Integration is an approval check (doctor fails it; one approved before the rule warns)
    reuseGate: (d, size) => `${d} — a size ${size} design needs it before its approval`,
    reuseGateLegacy: (d, size) => `${d} — approved before 1.28: a size ${size} design needs it at its next approval`,
    clarifyConsistency: (words) => `The spec mentions ${words}, but neither the requirements nor the design say anything about consistency or idempotency (the answer goes in the design's Alternatives & Trade-offs / Risks, or in a requirement): what must succeed or fail together (atomicity, isolation level), who else writes the same data concurrently, strong or eventual consistency (how stale is acceptable), and the delivery guarantee and idempotency of anything asynchronous?`,
    // 1.33: a critical flow — a limited resource or a money flow (stock, a coupon, a balance, a booking, an invite, a quota, a payment)
    clarifyCriticalFlow: (words) => `The spec mentions ${words} — a critical flow: two identical requests in the same millisecond (a double click, a retried webhook) both read before either writes. What stops the double effect, in the database: a unique constraint, ONE conditional update that checks the affected rows (UPDATE … WHERE qty > 0), a row lock (SELECT … FOR UPDATE) for a complex rule; for payments, an idempotency key on every gateway call and a processed-events table for the webhooks? And does the server recompute the price, the discount and the permissions instead of trusting the client's? (The answer goes in the design — references/critical-flows.md.)`,
    // spec_doctor's critical-flows (the design) and critical-flow-tests (the test plan) details
    criticalFlows: {
      open: (words) => `the spec names a critical flow (${words}) but neither the requirements nor the design say what two identical requests at once do — settle it in the database (a unique constraint, a conditional update that checks the affected rows, a row lock with SELECT … FOR UPDATE; for payments and webhooks an idempotency key and a processed-events table), or say in a Critical flows section why none is needed — a flow that only reads (a balance on a dashboard) answers it with one line under ## Critical flows: "None: this feature only reads the balance" (references/critical-flows.md)`,
      answer: (words) => `critical flow (${words}) — the spec says what two identical requests at once do`,
      section: (words) => `critical flow (${words}) — answered in the design's Critical flows section`,
      rowsOk: (words) => `critical flow (${words}) — the test plan repeats the request (twice, and two at once) and covers another user's access where the spec needs it`,
      rowsMissing: (words, gaps) => `critical flow (${words}) — the test plan lacks ${gaps}: integration tests on the real route against a separate test database, never production (references/critical-flows.md)`,
      gap: {
        repetition: "a repetition row (the same request twice, and two at once: one effect)",
        "other-user": "a row for another user's data (refused, nothing changed)",
      },
      legacyPlan: (d, v = "1.33") => `test plan approved before ${v} — asked only from its next approval (${d})`,
    },
    // 1.62: the exposed surface — what the feature opens to whoever can reach the server, and the question an attack tool asks first
    exposed: {
      name: { login: "a login", record: "a record read by its id", admin: "an admin area", upload: "an upload", url: "an address someone types", link: "a shared link" },
      ask: {
        login: "how many wrong attempts before it waits, and does a wrong name answer the same as a wrong password?",
        record: "what does another signed-in user get when they ask for an id that is not theirs (404, nothing read, nothing changed)? Which fields may the client never set (the owner, the role, the price)?",
        admin: "what does a signed-in user who is not an admin get from every one of its routes, not only from the menu?",
        upload: "which types and what size, under a name the server makes up, served from where?",
        url: "which hosts may the server call — and is an internal address (localhost, 169.254.169.254, a redirect to one) refused?",
        link: "is the token long and random, when does it expire, who can revoke it?",
      },
      clarify: (list) => `The spec opens something to whoever can reach the server, and attack tools try it before anything clever — ${list} Write each answer as a criterion (IF … THEN THE SYSTEM SHALL …), so it gets a test of its own. (references/exposed-surface.md)`,
      open: (list) => `the spec opens something to whoever can reach the server and does not say what the wrong caller gets — ${list} One criterion each (IF … THEN …) gives each a test; or say in the design, under ## Exposed surface, why it does not apply (references/exposed-surface.md)`,
      answered: (names) => `exposed surface (${names}) — the spec says what the wrong caller gets`,
      section: "exposed surface — answered in the design's own section",
    },
  };

// ===========================================================================
// Task brief (spec_task_brief) — the self-contained brief a fresh implementer reads first.
// Labels and loop rules per language; renderBrief() owns the layout. IDs, `_Label:_` markers and
// **Checkpoint:** stay English-stable inside the rendered brief.
// ===========================================================================
const brief = {
    title: (feature, n) => `# Task brief — ${feature} · task ${n}`,
    intro: "Read this first — it is your requirements. Exact values below are binding; build nothing beyond this task.",
    story: "Story", phase: "Phase", parallel: "Parallel", tracks: "Tracks", loop: "Loop",
    yes: "yes [P]", no: "no",
    inlineOnly: "⚠ **Inline only** — prompt/eval task: the controller runs it in the main session (evals cost money; accept/revert is a judgment call). Do not delegate it.",
    task: "## Task",
    context: "## Where this fits (user story)",
    bug: "## The bug (bug.md)", bugRepro: "Reproduction", bugRootCause: "Root cause",
    bugUnfilled: "_Not written yet — no fix before the root cause is written in bug.md._",
    acs: "## Acceptance criteria (binding)",
    acsNone: "_No acceptance criteria referenced — report NEEDS_CONTEXT rather than inventing scope._",
    tests: "## Tests to make green",
    testsRed: "## Tests this task writes — they must FAIL first (red)",
    evals: "## Evals affected",
    metrics: "## Metrics to emit",
    files: "## Files (_Implements:_)",
    // search before you write: the design's Reuse & Integration entries for this task, and the files next to its own
    reuse: "## Reuse — search before you write",
    reuseRule: "Before writing any helper, component, client, validator or formatter, search the codebase by concept and synonyms (references/code-reuse-and-quality.md): reuse, then extend, then create. A unit to extend outside this task's files (_Implements:_) is never edited silently — stop and ask (NEEDS_CONTEXT), or create locally and name it in the report. Your report's **Reuse** block says what you reused, extended or created, and why.",
    reuseEntries: "The design's Reuse & Integration entries for this task — reuse or extend these before writing anything new:",
    reuseOmitted: (n) => `${n} more matching item(s) — read them in design.md (Reuse & Integration).`,
    reuseNoMatch: (n) => `The design's Reuse & Integration lists ${n} item(s), none naming this task's files or criteria — read it before creating anything new.`,
    reuseFiles: "Existing source files next to this task's files — look here first:",
    // 1.41: structure.md's Reference Examples rows for this task's files (bounded by the engine; a gone file named, never quoted)
    examples: "## Reference examples",
    examplesRule: (file) => `Copy the shape of these files for the same pattern (\`${file}\` → Reference Examples):`,
    examplesGone: (list) => `Gone — never copy them, and say in your report that their row is stale: ${list}`,
    examplesOmitted: (n, file) => `${n} more matching row(s) — read them in \`${file}\`.`,
    examplesNoMatch: (n, file) => `\`${file}\` → Reference Examples lists ${n} row(s); none is for this task's files.`,
    // R review 4: atLeast — a folder was read only up to its first entries, so the count is a lower bound (0: "possibly more")
    reuseFilesMore: (n, atLeast) => (!atLeast ? `…and ${n} more in the same folder(s).`
      : n ? `…and at least ${n} more in the same folder(s) — a large folder: only its first entries were read.`
        : "…and possibly more in the same folder(s) — a large folder: only its first entries were read."),
    // 1.35: the design-system registry's entries for the components this feature's design names (a task that builds a view)
    designSystem: "## Design system — build from these",
    designSystemRule: (file) => `Every view is built from the design system's components and tokens (\`${file}\`). Use the listed component before any markup of your own; a new variant goes INTO the component (a documented prop), never a copy beside it; where a token exists, never a raw colour, spacing, radius or font size — the token. Your report's **Reuse** block names each component you used.`,
    designSystemKinds: { reuse: "reuse", extend: "extend — a new variant", new: "NEW — build it through the system: tokens only, every state, keyboard and screen-reader support" },
    designSystemVariants: (v) => `variants: ${v}`,
    designSystemOmitted: (n) => `${n} more component(s) — read them in design.md ([UI] Design System Usage).`,
    designSystemUnknown: (list) => `Not in the registry — ask before building them (NEEDS_CONTEXT): ${list}`,
    designSystemNoRows: (file) => `The design names no component row — read \`${file}\` and reuse what it lists before creating anything.`,
    designSystemTokens: (n, sources) => `Tokens: ${n} in the registry${sources ? ` — defined in ${sources}` : ""}.`,
    // 1.39: the units table's rows the brief quotes (`list`: "font-size: rem · margin-*: rem, %") and `more`, the rows it left
    // out — none quoted: the FIRST row is longer than the brief's bound (the rows after it are not quoted either: 1.39.0 review 1,
    // BU-4 — the line says so)
    designSystemUnits: (list, more) => "Units — the registry's table, the team's convention: " + (list
      ? list + "." + (more ? ` (+${more} more ${more === 1 ? "row" : "rows"} in the registry)` : "")
      : `the first row is too long to quote here — ${more} ${more === 1 ? "row" : "rows"} in the registry: read ${more === 1 ? "it" : "them"} there.`),
    designSystemLibraries: (list) => `Component libraries the project builds on: ${list}.`,
    design: "## Design context",
    designToc: (p) => `Full design: \`${p}\` — sections:`,
    designOmitted: "Relevant but not included (size) — read them in design.md:",
    steering: "## Global constraints",
    constraintsIntro: "Binding for every task (tasks.md → Global Constraints):",
    verification: "## Verification (_Verify:_)",
    verifyRule: "Run every _Verify:_ command above on the final code and put the exact command, its exit code and the last lines of its output in the report — the controller records them with spec_complete_task as the task's evidence.",
    steeringRead: "Read before coding:",
    // 1.43: steering/tech.md's `_Code language:_` (engine/scaffold.js codeLanguageOf: value, its line) — the label stays English
    codeLanguage: (value, line) => `**Code language:** ${value} (\`.specs/steering/tech.md\` L${line}) — comments and new names follow it, whatever this brief's language; text users see follows the product's language; an existing name stays.`,
    unresolved: "## ⚠ Unresolved references",
    unresolvedNote: "The task cites these IDs but the spec doesn't define them. Report NEEDS_CONTEXT instead of guessing.",
    dod: "## Definition of done",
    loopRules: {
      core: [
        "Implement exactly what the task and its acceptance criteria require — nothing extra (YAGNI).",
        "Run the existing test suite: everything that was green stays green.",
        "Commit with a conventional message that cites the task (e.g. `feat(scope): … — task #N`).",
        "Never edit an existing test to make it pass. If a test looks wrong, stop and report BLOCKED.",
      ],
      tdd: [
        "RED first: run the target tests and confirm they fail for the right reason (assertion / not implemented — not a typo or a missing import). Put the command and output in the report.",
        "Write the minimum code that turns the target tests green.",
        "Run the FULL suite: targets green, previously green tests still green, later tasks' tests still red.",
        "Refactor only on green. Never change a planned test's expectation — if it looks wrong, stop and report BLOCKED.",
        "Commit citing the task and the tests it makes green (`Makes T-01, T-02 green`).",
      ],
      "ai-prompt": [
        "Record the eval baseline before changing anything.",
        "Edit the prompt in a NEW versioned file (`prompts/vN.md`), never in place.",
        "Run the full eval harness as many times as eval-plan.md says and decide on the medians: accept only if golden's median rose by at least the decision delta and past the baseline's spread, or held (inside the spread, or a smaller gain), and adversarial held — a drop past the spread: revert.",
        "Commit with the eval delta, medians and spreads (`Eval delta: golden 84% (83–85) → 88% (87–89)`).",
      ],
    },
    metricsRule: "Every metric listed above is actually emitted — show the evidence in the report.",
    // +port (1.36): the definition of done of a task of the port (between the baseline and the differential check) and of one after it
    portRules: {
      port: () => "Port task: keep the behaviour exactly — the same outputs, errors and side effects as the old code. A cleanup or a change you notice goes under design.md → [PORT] Deferred Improvements, never into this task.",
      after: (d) => `After the port: the differential check (task ${d}) stays green but for the differences this task's criteria ask for — each listed in design.md → [PORT] Differential Check with the criterion's ID. Run task ${d}'s _Verify:_ again once this task is done.`,
    },
    // the definition of done of an _Expect: fail_ (red) task — replaces the loop's green-making rules.
    redRules: [
      "This is a RED task: write (or keep) the planned test(s) exactly as the test plan describes them — no production code and no fix in this task.",
      "Run them: they must FAIL for the right reason — an assertion or \"not implemented\". A missing test file, module or script, a typo or a command that can't start is no red test (it is refused as one).",
      "Tests that passed before stay green: only this task's new test(s) may fail. Never edit an existing test.",
      "Commit the failing test citing the task and its T-IDs (`test(scope): T-01 red — task #N`).",
    ],
    evalsRule: "This change touches an AI path: run the eval harness afterwards, as many times as eval-plan.md says — golden's median holds inside the baseline's spread or rises past it, adversarial holds — and put the medians and spreads in the report.",
    checkpoint: "When this story's last task is done, the controller stops for human review at the checkpoint:",
    report: "## Report",
    reportTo: (p) => `Write your full report to \`${p}\`, then reply with only the status line (DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED), your commits, a one-line test summary, any concerns and the report path written out in full (\`${p}\`) — the evidence gate and the controller find your report through it.`,
    ledgerHeader: (feature) => `# Execution ledger — feature: ${feature}\n\n<!-- One line per event, appended by the controller (never rewritten):\n     Preflight: … · Ruling: <what> — <why> — <cost if wrong> · Task N: dispatched (base <sha>, model <m>)\n     Task N: fix round R/5 (…) · Task N: minor (deferred): … · Task N: parked — …\n     Task N: review rounds R (the fix rounds it took, 0 = a clean first review — before the tick) · Task N: complete (commits a..b, review clean)\n     Checkpoint USn: presented → approved -->\n`,
    allDone: "All tasks are done — nothing to brief.",
    alreadyDone: (n) => `Task ${n} is already marked done.`,
  };

module.exports = { text, build, steering, evalsReadme, msg, quality, designWeigh, brief, __link };
