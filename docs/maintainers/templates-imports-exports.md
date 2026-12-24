# Project templates, scoped steering, imports and exports

Maintainer notes, one topic of the map in [CLAUDE.md](../../CLAUDE.md) — the index and the hard constraints.
`.specs/templates/`, steering front matter, the `spec_import` sources, and every export (HTML / md / CSV, Gherkin,
trackers, ADRs, release notes, milestones). The rules come first; how they came to be — the releases and review findings —
is in History at the end.

## Project templates — `.specs/templates/`
- **Resolution:** `.specs/templates/<lang>/<artifact>.md`, then `.specs/templates/<artifact>.md`, then the built-in i18n
  builder (`templateOverride()`); a pt-BR feature reads `pt-BR/`, then `pt/` (`templateLangChain()`).
- **Only allowlisted names are read:** `TEMPLATE_ARTIFACTS` (the phase artifacts, the bug and spike variants, `change`) and
  `steering/<file>.md` (a known stub or a name steering_scaffold accepts). Every path is built from the allowlist and
  `LANGS`, never from a caller's string; at most three levels, no dot files. **Below `.specs/` the gates decide** (1.42 R4 —
  conventions.md → The read gate / The write gate): a linked templates/, `<lang>/` or steering/ folder, or a linked template
  file, reads absent, and `templates init` / `tracks init` answer the write gate's refusal (`gateRefusal`: `linked` / `wrongKind`,
  the folder's path); a linked `.specs/` itself is read and written like its features (its overrides used, its starters
  written there). Files are read BOM-stripped, LF; a whitespace-only one is ignored.
- **Who uses them:** `createFeature` (so `spec_import` too), `applyTracks`, `initProject`, `scaffoldSteeringFile` — all
  create-only (`writeIfAbsent`), naming the templates used (`templates`). A sized feature's built-in scaffold follows its
  size; a project template is written as it says — one sized exception: an m / l feature's design from a template without
  Silent Regressions gets the built-in section at the end, before the track blocks (`withTrackBlocks`' `opts.size`, 1.41.0
  review 1 — quality.md → Spec quality, Silent Regressions).
- **Variables** (case-insensitive, inner spaces allowed): `{{name}}` `{{slug}}` `{{summary}}` `{{tracks}}` `{{lang}}`
  `{{date}}`; an unknown one stays as is; no summary → the language's generic slot (`[TBD]`, `[a definir]`,
  `[por definir]`), still a placeholder. Steering: name and slug are the project folder's, tracks init's; a spike's
  summary is its question.
- **The summary is written through `safeSpecText`** wherever a scaffold holds it, as are the bug prefill and the spike
  question: a raw `<!--` pairs with the scaffold's closing EARS-guidance `-->` and hides every criterion. `createFeature`
  classifies the RAW text (`writtenSummary` is only what is written).
- **Track blocks — ONE rule for an overridden design / requirements / tasks / test-plan:** each active track's built-in
  block is appended as spec_add_track appends it (`trackDesignBlock`, `trackTaskBlock`, `trackRequirementsBlock` and
  `trackTestRowsBlock` numbered after the template's own IDs, from `trackIdMap`) — UNLESS the template already carries the
  track (its marker on a real heading, the localized Testability Notes, its task-block heading; a test plan citing its
  criteria). Every other artifact, the bugfix and spike variants included, is written as the template says. A task block of
  TWO sections (+port, 1.36 — its baseline, then its differential check) puts its first one BEFORE the template's first task
  section (`splitLeadSection` / `beforeFirstTaskSection`: before the OUTERMOST level-2 heading holding the first task — a `##
  Phase` over `### Story` headings —; appended when no level-2 heading holds it — tasks right under the title, Kiro's layout, or
  a level-1 heading closing an earlier `##` —, where put before them it would take the template's tasks in: doctor's
  `port-verify` then FAILS baselineLate at size m / l — the tasks approval refuses the plan until the baseline's section is
  moved first and the template's tasks put under a level-2 heading of their own, keeping their numbers (`port.baselineLate`
  says so; moved INTO the baseline's section they went with it when +port was removed — 1.36.0 review 3; renumbered, a ticked
  task lost its run — review 4) — and warns at s / no size:
  gates-and-approvals.md → Right-sized rigor) and appends the rest: nothing changes the code the baseline covers before it is
  recorded. Its tasks keep the numbers after the template's own; where it goes before them, next_task serves the baseline
  first (tasks order is by section in file order) — appended, the template's tasks come first until it is moved. spec_add_track
  (`applyTracks`) inserts the lead section the same way while NO task of tasks.md is ticked (`beforeFirstTaskSection(…, orNull)`:
  null where no level-2 section holds the first task — the whole block then appended, after a code block left open at the end
  is closed; inserted in the file's own line ends), and appends the whole block once one is (1.36.0 review 3).
- **Placeholder corpus:** `projectTemplateSets()` adds the templates' bracket texts, code-span slots and task lines (bug.md's
  join `bugTemplateSlots()`), so an untouched custom scaffold reads placeholder to doctor, approve and next_action. Scoped
  to the engine call's
  `.specs/` (`TEMPLATE_SCOPE_ROOT`, set by `specsRoot()`), memoized per call, dropped on a write under `templates/`
  (`forgetCached`), parses cached by content (`TEMPLATE_PARSE_CACHE`). A slot holding a variable matches through a LINEAR
  wildcard (`templateWildcard`) — never a regex built from template text.
- **Reserved slugs:** `RESERVED_SLUGS` (`steering`, `exports`, `templates`, `tracks`) are refused for a new feature
  (`resolveFeature`). **Legacy exception** (`reservedSlug(name, root)`): a `templates/`, `exports/` or `tracks/` folder
  holding a `.state.json` is a feature made before its name was reserved and stays one; a legacy `templates/` is never
  read as templates (`templateFileList()` returns nothing, `spec_templates` refuses with `legacyFeature: true`, the
  PostToolUse hook and the pre-commit check treat it as a feature).
- **`check`** applies the current rules (track sections and their `> **TODO**`, EARS and AC / T-IDs across the trio,
  bug.md's Root Cause slot, unknown variables, slot-less chain templates, empty or stray files) →
  `{file, line?, code, severity, message}` + verdict pass | warn | fail; the CLI exits 1 on an error.

## Scoped steering
- **Front matter** (`steeringFrontMatter()`, Kiro-compatible): `inclusion: always | fileMatch | manual` +
  `fileMatchPattern` (string or list). None → the brief's default files (constitution / tech / structure + the active
  tracks' files) count as `always`, others stay out; no `inclusion` → `always`; an unknown mode (Kiro's `auto`) →
  `manual` — listed, never injected silently.
- **The brief:** `briefSteering()` quotes a matching `fileMatch` file's body (front matter and guidance comments stripped,
  within `BRIEF_STEERING_BUDGET`) and lists the `manual` ones. `steeringGlobMatch()` is linear with capped brace
  expansion — never a backtracking regex.
- **Custom names** (`steering_scaffold`): `^[a-z0-9][a-z0-9-]{0,62}\.md$`, never a Windows device name or a prototype key.
  Doctor's `steering` check warns about files still templates, with the remedy (the project's real rules, from the user or
  the code — an agent never invents them); spec_init's `note` says the same to every client (1.42: no longer "the skill fills
  them" — an MCP client has none), and the CLI prints it when init created files.
- **A seeded stub (1.35)** — `design-system.md` is the one known stub whose built-in text depends on the project:
  `scaffoldSteeringFile` writes it with the code's components and tokens in place of its slot rows (`designSystemSeed`, the
  lazy tier; `seeded` {components, tokens}) — a project template for the file still wins, and the scan runs only when the
  file isn't there yet (quality.md → Design-system registry).
- **Imported steering** (Import sources → Steering sources) is real content, read like any file here — never a template.
- **The code's language (1.43)** — tech.md's `_Code language: <value>_` marker (English-stable; the stub's line label is
  translated and says text users see follows the product's language). `codeLanguageOf()` (scaffold.js) reads the FIRST marker
  on a visible line (labelMarkerSpans over scanTaskLines, the `_Budget:_` grammar) whose value is not empty and whose LINE has
  no placeholder by `placeholderReport` — the steering check's predicate on the steering check's input, so "not recorded"
  matches doctor's template reading (15-quality-code-language.js CL10, a differential: the bare `[]` / `[…]` slots read as
  written by both; the empty marker, an indented-code line and a `[TBD]` after a ``` inside a closed comment are stricter —
  scanTaskLines closes the comment first, commentLines reads the fence first —, while that comment shape with a value is
  recorded from a line doctor reads as fenced code: both read it as written) — flattened, cut at 200 characters, through the
  read gate, whatever the front matter says. **Stated limit (the one wrong-way shape, not fixed):** a `-->` only inside a code
  span after a `<!--` on the marker's line (`_Code language: English_ <!-- [TBD] `-->``) — scanTaskLines closes the comment
  there and hides the `[TBD]`, commentLines needs a closer outside code and counts it, so the value is recorded while doctor
  lists tech.md as a template (a contrived shape: a closer only inside backticks). Never parsed or judged: the value is quoted. While none
  is recorded, `codeLanguageNote` (one string) comes with spec_init when it created steering (initNote's rule), spec_create
  for a NEW feature of every kind (never a re-run — a track added mid-execution) and spec_import; the CLI prints it after the
  note. spec_task_brief's Global constraints open with the `**Code language:**` line whatever tech.md's inclusion mode (no
  line while none is recorded — the implementer's rule carries the default). No result key, no gate, no feature doctor
  check, no next_action step; the garden (`spec_doctor {all: true}`) reads it too — its `code-language` advice item while an
  active feature exists and none is recorded (lifecycle.md → The garden).
  **The prose around it (1.44).** The user's precedence for comments AND identifiers is what the user asks → the project's own
  convention → English, whatever the spec's language; text users see that lives in code follows the product. The brief's glossary
  part (`quality.briefGlossaryIntro`, EN / PT / ES — pt-BR derived) says "use these words exactly", then that in comments and
  new names each term takes the code's language — tech.md's `_Code language:_`, else what the code or a written rule uses
  (the precedence's second step, as codeLanguageNote proposes it), else English (the default chain sits there because the
  brief has no Code language line while none is recorded) —, then that in text users see it takes the product's language:
  the glossary's words as defined only when the product speaks the glossary's language (a PT glossary in an English product:
  the label is "Issue invoice", never "Emitir fatura" — 1.44 fix round 1, R1-LANGX-01; while none is recorded that clause is
  the brief's only word on product text). Comments and new names, never "in code": that reached text users see (a UI label of
  a Portuguese product written "Issue invoice" by a client with no plugin agent) — 15-quality-code-language.js CL15, per
  language. Every block of naming advice P8's four phrasings read (the agents' naming lines, code-reuse-and-quality.md →
  Naming and its checklist, steering-templates.md's glossary line — a naming sentence worded otherwise is not read) names the
  code's language in the same block, never only to negate it (17-docs-shipped-texts.js P8: the set of blocks pinned per
  text); code-reuse-and-quality.md's "One word per concept" is about the prose terms (a code name follows the code's
  language). No shipped text, text the engine writes or message states the spec's language as an EXCLUSION, only the
  non-exclusion form ("whatever the spec's language" — 17-docs-shipped-texts.js P7'): its dynamic reading renders every
  message with four-argument probes (the 5th-or-later-argument limit stated in its comment), its static half (1.45) reads every
  i18n source file as its literals render, pt through toPtBr — a union; what neither reads is a phrase split by any expression
  (an interpolation, a ternary, a variable, a call) or assembled from two message keys. SKILL.md: code comments and names follow what the user asks (set it in `tech.md`'s `_Code language:_`) — an
  action on the one line's value, in the file loaded every time —, and steering-templates.md → Precedence: a later ask from the user wins over the
  line, which is changed first, so every brief, the simplifier and the reviewer follow it (no ruling path: a one-off ask
  becomes a scoped exception in the free text) — never a second line (below). The
  five rule files (cli/commands.js `RULE_FILES`) and /spec-tour end the clause with "; text users see follows the product.";
  AGENTS.md pays inside its Language block. `rules agents` fits 16 KiB (half of Codex's 32 KiB default: the rest is the user's
  own instructions) at a 110-character clone path, 16,346 / 16,384 (cli 02 UX-01; 100 until 1.44 fix round 1, R1-LANGX-08: a
  plugin install under a `CLAUDE_CONFIG_DIR` account is 102 characters long and printed 16,401) — paid by step 6's Close bullet,
  which no longer cites code-reuse-and-quality.md (subagent-execution.md, which it cites, does; one clone-path copy fewer, 14).
  **Stated limits:** a later ask reaches another tool's agent (its tool puts the user's direct instruction above the rule file)
  but persists only if that agent records it — the rule files carry no later-ask clause (38 bytes left at 110 characters);
  the proper-name carve-out (*Multibanco*, *Pix*, *NIF* keep their own) is only in code-reuse-and-quality.md → Naming, not in
  the brief (taking the code's language for a new name does not forbid keeping one — reopen with a real case); a tech.md
  whose front matter says `inclusion: always` is governed (`STEERING_GOVERNED`), so recording an ask re-flags
  `steering-changed-since-approval` (a warning) on the active features — the general amending rule; a later ask recorded as
  a SECOND `_Code language:_` line (appended under `## Conventions` instead of changing the first) is ignored — the reader
  takes the first with a value, the brief keeps quoting the old one, and neither doctor nor the garden says so
  (steering-templates.md → Precedence says to change the line; 1.44 fix round 1, R1-LANGX-06: no mechanism; 1.45: SKILL.md
  says "set it in", the one line's value — "record it in" read as add-a-line).

## Import sources and the brownfield scan
- **The tools** — `spec_import {tool}`, one exact enum on both surfaces: `kiro`, `spec-kit`, `openspec`, `plan`,
  `execplan`, `bmad`, `fluidplan` make a feature; `kiro-steering`, `cursor-rules` steering files. A feature import is
  always a NEW feature, the source only read, with a mapping, warnings, `counts`, the localized "Imported from" note and
  tracks auto-classified unless given; nothing is dropped silently (unmapped text goes to design.md or requirements.md,
  or into a warning). The design-first flow: gates-and-approvals.md → Flows.
- **`spec_import` stays inside the project.** `importSourceAt()` (import/index.js, shared by the steering import): the
  path must resolve inside `projectDir` lexically (nothing outside is even stat'ed), then by real path; it is only read.
  No hidden segment (`importHiddenPart`, also by real path) except an importer's own folder as the first segment
  (`IMPORT_DOT_ROOTS`) and `.claude/plans/`; a FOLDER of the source is listed through `src.list(dir)` and a path's kind read
  through `src.kind(p)`, both by real path (1.41.1: spec-kit's `contracts/`, OpenSpec's `specs/`, BMAD's `docs/` linked out of the
  project were listed — their names reached the warnings): a folder whose real path leaves the project lists nothing, one
  `wUnreadable` names the folder (fluidplan's `realInside` is the same rule); a source FILE must be a document (`IMPORT_SOURCE_EXT`), every file a
  parser reads a known kind (`IMPORT_READ_EXT`, else `wUnreadable`). Codes: `import-outside`, `import-not-found`,
  `import-hidden`, `import-not-source`. Over MCP an explicit non-default `projectDir` must hold a dev-spec `.specs/` (`project-no-specs`,
  mcp.md → Argument validation); the CLI gets the engine's rules only.
- **The import cap:** `IMPORT_MAX_BYTES` (2 MiB) counts CHARACTERS after decoding. Inline text or any file a parser reads
  over it refuses the WHOLE import (`tooLarge: true`, `importSpec.tooLarge`) — never a silent cut. A file over 3 × the
  cap (a text holds ≥ 1 character per 3 bytes) is refused from its stat, unread.
- **What an import writes:** the name is one line (`flatText`) and comment-inert (`specNameText`; a title's `<!--` is
  escaped before its slug is taken); every requirements.md line is comment-inert (`commentInert`, `inertBlock`); the
  track design and task blocks follow the body through `appendSpecText` (an open fence closed first); an archived twin
  slug is a warning (`createArchivedTwin`); the roadmap is refreshed ONCE, at the end (createFeature's
  `{ refresh: false }`). A source's tasks.md replaces the scaffold's plan, and with it a built-in marker track's template tasks
  (only a track pack's are re-added): for +port, an imported plan with no anchor (port.js `portAnchored`) warns
  `importSpec.wPortNoFence` — the fence holds nothing, and add_track adds nothing to a track already on (its way: `add-track
  <f> port --remove`, then `add-track <f> port`).
- **No usable title** (a parser's `nameHint` slugifying to nothing, `# Добавить тёмную тему`) → its `nameFallback` (the
  file's stem, the folder, fp.id); inline text has none → `importSpec.noUsableTitle`.
- **Dry run** (`dryRun: true`, CLI `--dry-run`): `importRun` inside `withDryRun` (conventions.md → The dry-run sink) — the
  same reads, refusals and rendering, nothing written (`isDryRun()` also skips `maybeRefreshRoadmap`). `dryRunResult` =
  the real result or refusal + `dryRun: true` + a `preview` of the files under `dir` (first-write order, no dot files,
  each ≤ `DRY_RUN_FILE_CHARS` cut at a line end, ≤ `DRY_RUN_TOTAL_CHARS` in all). mcp/tests/13-imports-steering.js compares
  it with the real import, file by file.

### The sources
- **`plan`** — a Claude Code plan-mode file (its default plansDirectory, `~/.claude/plans`, is outside the project: the
  refusal says to copy it in) or a Cursor `.cursor/plans/*.plan.md`. Goal and acceptance bullets → US-1's criteria (EARS
  as written, else `[NEEDS CLARIFICATION]`); a command-only bullet, even with a trailing "and expect …" (PT, ES too —
  `planCommandOnly()`), stays in design.md. Tasks, state kept: checklists, else Cursor todos, else a Steps or
  Implementation section (Approach only alone), else the sub-headings. Named paths → `_Implements:_` (`planPaths()`: no
  URL, absolute or home path, `..`, alias, glob; `:line` and `#L10` dropped; a bare name needs a `PLAN_FILE_EXT`
  extension — scan.js's code and test ones minus `PLAN_EXT_AMBIGUOUS`, whose `conf.d` or `args.cmd` need a folder — or a
  docs, config or data one). A folder holding several plans is refused.
- **`execplan`** — a Codex PLANS.md: Validation and Acceptance → criteria; Progress and Concrete Steps → tasks
  (deduplicated); a check command → `_Verify:_` (`planCommand`) with its leading `cd <dir> &&` KEPT — the runner reads the
  command after it, and without it `done --run` runs at the root; Decision Log → design.md `## Decisions`; Purpose →
  summary; living sections → design.md.
- **`bmad`** — the PRD (`docs/prd.md`, sharded `docs/prd/`, v6 `_bmad-output/planning-artifacts/`): FR and NFR lines →
  FR-n, NFR-n; stories (a story file wins over the PRD's copy) → US-n with their ACs; Tasks and Subtasks → `[USn]` tasks,
  `(AC: 1, 3)` → `_Requirements:_` (an uncited nested unit inherits its parent's); architecture and Dev Notes →
  design.md. One story file imports one story.
- **`spec-kit`** — scenarios: numbered items, else bullets only under an explicit "Acceptance Scenarios" label. The
  folder's number is stripped once: `001-` or Spec Kit's `--timestamp` `YYYYMMDD-HHMMSS-`.
  `specKitTaskMarkers()` adds the `_Requirements:_` and `_Implements:_` sub-lines a task lacks: its `[USn]` tag, then a
  /converge ref (`convergeRef()`: from the line's end, the token after "per" — `US<n>[/AC<m>]`, `FR-n`, `SC-n` — when the
  gap type is absent or one of `CONVERGE_COVERS`, an inclusion list: `unrequested` or an unknown type claims nothing).
  `specKitDesignDocs()` appends research.md, data-model.md and contracts/ to plan.md under localized, demoted headings
  (`importSpec.skDocs`, `demoteMd`); a non-markdown contract is fenced (`SPECKIT_CONTRACT_EXT`, its fence one longer than
  its longest backtick run, by a loop); at most `SPECKIT_CONTRACTS_MAX` contracts, two levels deep, the rest — a deeper
  folder too — named in the "not imported" warning; no plan.md → `wNoPlanDocs`. quickstart.md is the feature's
  quickstart.md (`model.quickstart`, our title line): trace reads an SC's coverage there — it replaces a project template's
  quickstart as requirements / design / tasks are replaced (the test plan keeps the team's), and an SC named only there no
  longer draws doctor's `secondary-trace` warn about design.md. No gate reads quickstart.md, so each `[NEEDS
  CLARIFICATION]` `clarificationMarkers` reads in the SOURCE quickstart (one in its title too, which ours replaces) is also
  one design.md line, under `skDocs.open`
  (the design gate's clarifications check counts it, as when the quickstart was a design.md section — resolved in both):
  after the design the import writes, appended as every spec writer appends (`appendSpecText`: a plan.md or design document
  ending inside an open code block has it closed first — joined raw, the section was code to every reader), else after the
  scaffold's design.md, which is kept (`scaffoldDesignAppend`; never a design.md of those lines alone — once resolved it
  would hold nothing, and the template's placeholders no longer refused — except beside a plan.md with no body (only its
  title and / or a comment; an empty one too) and no design document, a design to import that holds nothing: its design.md
  is the title, the note (and the comment) and the section, and the gate refuses on phase-order and the constitution check once
  they are resolved, as the empty design.md it gave before did).
  plan.md: `specKitPlanMarkers()` turns a `**Field**:` value that opens with a bare NEEDS CLARIFICATION into
  `[NEEDS CLARIFICATION: Field]` (the tail kept after it) unless a letter or a digit follows the blanks (`RE_PLAN_PROSE`:
  prose) — `.`, `(…)`, `,`, `?`, `;`, `/TBD` and the dashes are the marker —, on a line `codeBlockLines` / `commentLines`
  call content — a field research.md resolved still reads open (fail closed).
  **FRs:** `specKitFrCriteria()` — a definition item (`RE_FR_DEF`, the id ending there: FR-1.1 / FR-001a define nothing; the
  first item per id) that `frCovered()` (the ONE coverage rule: a scenario cites it — `citesFr` — or holds every content
  word) says no scenario covers becomes an EARS criterion (`earsThen` "en", `(FR-n)` appended) of ONE synthetic story,
  title `importSpec.functional`, numbered past every story's number and every one a source text names — keyed on the
  inputs: `RE_US_CITE` over each text the parser reads → `model.citedStory` —, so no reference the source wrote names it (a
  ceiling past the safe integers converts nothing: the FRs stay prose, named). A definition's nested list and lazy
  continuation lines fold into its one criterion (mdListItems' text, kept whole in the `<!-- spec-kit: … -->` line) — the
  stated limit. `model.frKeys` (a Set per FR) → importRun's `frRefs`: a task's `FR-n` resolves to the criteria holding it,
  for every importer, else `wUnknownRef`. `refs()` (every importer) passes a `US-n.AC-m` through as written: one naming no
  imported criterion — a stale `US-2.AC-1` — is trace's phantom, and the tasks gate refuses it ("unknown ACs (typos?)");
  it never names the synthetic story's criteria, numbered past it. What stays prose gets the parent's `wUncoveredFr` (`uncoveredFrs` over the lines left). `counts.stories` counts the synthetic story. **What the
  import leaves:** `specKitLeft()` names
  every entry of the folder but a hidden one, a `SPECKIT_KNOWN` name and the case twin of one whose read / listing reached
  it (the decision follows the read); the exact-name rule hides a known name of the wrong kind (a FOLDER plan.md, a FILE
  contracts). The one `wSkipped` writer shows `IMPORT_SKIPPED_SHOWN` names, then `importSpec.more`.
- **`fluidplan`** — `.fluidplan/<id>/` (plan.json, PLAN.md, DECISIONS.md, also at the `output` / `outputDir` paths —
  `fpConfig`) or PLAN.md inline; the finalized PLAN.md and DECISIONS.md win, plan.json and answers.json fill in or stand
  alone (`fpFromPlanJson`). Pages → stories, acceptance → criteria, files → `_Implements:_` (a delete → "To delete"),
  commands → `_Verify:_`, after → `_Depends:_` (cycle edges dropped, `wCycle`); settled decisions → decisions.md
  (`decisionEntryLines`) and design.md, rejected → Out of Scope, open or `mixed` → "Open decisions" with
  `[NEEDS CLARIFICATION]`; working rules → Global Constraints, a page intro no story carries → `## Themes`. A plans
  folder counts only when its real path is inside the project. Pinned to fluidplan 755d1b2 (2026-09-26).
- **Imported text is written inert:** one value, one line; marker look-alikes and AC, T, EC, NFR, SC IDs escaped
  (`fpInert` — `_Verify\:`, `US-7\.AC-1`), inside code spans too; comment delimiters neutralized; heading, task and
  checkpoint escapes per line, an unclosed fence closed (`fpLine`, `fpProse`) — only fluidplan's `verify` field makes a
  `_Verify:_`. A comment inside an inline code span stays as written (`inertOutsideCode`) only in requirements.md prose;
  design.md, decisions.md (the code-span-blind `blankHtmlComments` reads it), tasks.md and the name escape it everywhere.
  Every pattern is linear (`FP_LINE_MAX`, `sortGroup` = Kahn + a min-heap). Never write a raw U+2028 / U+2029 (nor its
  `\u` escape through the Edit tool) — build it (`FP_LS_PS`). Exports undo the escapes: `expInline` (`RE_MD_ESCAPE`),
  `mdPlainText()` (Gherkin, the CSVs, the HTML `<title>`).

### Steering sources
- **Where:** `importSteering` (import/steering.js) writes `.specs/steering/<name>.md`, no feature. `path` is optional
  (`STEERING_IMPORT_TOOLS`: server.js's `REQUIRED_ONE_OF` `unless`, the CLI's usage) — none → the
  `STEERING_IMPORT_DEFAULTS` that exist; a folder → its top-level `.md` (Cursor: `.mdc`, `.md`) files, the rest named
  (`wOthers`); `name` and `tracks` are refused (`featureArgs`). The file name is the stem slugified
  (`steeringTargetName`, `customSteeringError`'s rule).
- **Kiro:** front matter kept verbatim, else `inclusion: always` written in (Kiro's default; without it dev-spec would
  leave the file out of every brief); `auto` → `wMode`. **Cursor:** `ruleFrontMatter()` reads leniently (`globs: *.ts`
  is no YAML): `alwaysApply: true` → always; `globs` → fileMatch (`cursorGlobs`: a folder-less glob → `**/` + it, as
  Cursor matches at any depth; quoted in the quote kind it lacks — `globQuoted`; holding both → left out, `wGlobs`); else
  manual. `.cursorrules` → `cursorrules.md`; the plugin's own `dev-spec-driven.mdc` is skipped (`own`).
- **Create-only:** one provenance comment after the front matter (`importSteering.note`); `existsRaw` then
  `writeIfAbsent` — an existing file is skipped (`exists`, plus `template: true` for an init stub: delete it, import
  again). Other skips: `duplicate`, `empty`, `too-large` (also `STEERING_IMPORT_MAX_CHARS` per call), `outside`,
  `unreadable`, `name`; at most `STEERING_IMPORT_MAX_FILES` per call (`wLimit`); a linked `.specs/steering/` is refused
  (`linkedSpecsFolder`).

### The brownfield scan and coverage
engine/scan.js — area 13 of the suites.
- **The cap counts code:** `walkProject(…, {counts, gitignore})` counts toward `cap` (scan 5000, coverage `COVERAGE_CAP`)
  only code (`isCodeFile`, not a fixture) and the scan's manifests; every other file is still visited, and
  `WALK_ENTRY_CAP` ends a huge tree. `truncated` = a counted file (past the entry cap, any entry) was left unvisited
  (`filesScanned`, `codeFilesCounted`).
  The other walks (globs, trace, finish) pass no `counts`.
- **Generated folders** (`gitignoreRules()`): only the root `.gitignore`'s PLAIN directory patterns (names, anchoring
  slashes, simple classes like `[Bb]in/`, case folded where the file system folds it) skip a folder; wildcards, escapes and
  negated classes are ignored — a pattern read wrongly would hide code. A nested folder whose own `.gitignore` ignores
  everything (`gitignoresAll`) is skipped too; never a built-in `bin`; `testdata/` is a fixture (`isTestFixture`).
- **Negations:** a root pattern a negation could re-include is not applied (`gitignoreNegationReincludes()`: the
  negation's LAST name, `/**` reading as any, against the pattern's — a DP exact for classes; line order ignored); a
  nested `.gitignore`'s negations switch it off for that subtree only (`folderGitignore`, `reincluded(text)`,
  `gitignoreOffMerge` — a new set per folder). Past `GITIGNORE_MAX_NEGATIONS`, `GITIGNORE_NESTED_MAX`, the one
  `GITIGNORE_NEGATION_BUDGET` or `GITIGNORE_MAX_CHARS`, every root pattern goes off below (`GITIGNORE_ALL_OFF`).
- **Read as Git reads it:** `gitignoreLines` skips a BOM and drops only TRAILING unescaped spaces (never a trim);
  `gitignoreHead` reads UTF-16 (PowerShell 5.1's `echo lib/ > .gitignore`) as no pattern; a root file over
  `GITIGNORE_MAX_CHARS` applies none; the ignore-all test reads `GITIGNORE_ALL_HEAD` + 1 characters. Known limit:
  `toLowerCase` folding, while Git's `core.ignorecase` folds ASCII only.
- **Manifests and entrypoints:** the root manifest only as a file or an inside link (`projectFileInside`); nested ones
  (`NESTED_MANIFESTS`, never under a `MANIFEST_FIXTURE_DIRS` folder such as docs or examples) name the stack, the first
  `NESTED_MANIFEST_CAP` give frameworks and test runners; only the root package.json gives entrypoints. Never a test file
  (`isTestFile`); `@SpringBootApplication` only in a `.java` or `.kt` source; a package.json with no dependency is
  "node". ASP.NET `[controller]` and `[action]` are resolved (`aspActionName`). 1.36: `fastCheckCandidates()` reads the ROOT
  manifests the same way (`projectFileInside`, a head — no walk) for the fast check's offer: a package.json typecheck script
  (the lockfile's runner, never one that rewrites files), tsconfig.json → `npx tsc --noEmit` only with typescript in
  dependencies / devDependencies, Cargo.toml, go.mod, `[tool.ruff]` / ruff.toml, `[tool.mypy]` / mypy.ini — never a lint script
  (tasks-and-evidence.md → The fast check).
- **Edges:** a projectDir that is no folder → `brownfield.notFolder` (CLI exit 1). coverage binary-searches keys sorted
  once per call (`implementsTargets(…, sorted)`, `keysWithPrefix`).

## Stakeholder export and release notes
- **`spec_export`** with `write` → `.specs/exports/<slug>.<html|md>` (csv: `<slug>.rtm.csv`, markdown-and-trace.md →
  Requirements traceability matrix); the project's `project.<fmt>`, a feature slugged `project` `project.feature.<fmt>`;
  the `RE_AUTOGEN` marker. Without `write` and `includeBody` (the MCP default), html and md return a markdown preview
  (`EXPORT_PREVIEW_CHARS`, `bytes`, `hint`).
- **Never over a hand-written file** (`isGeneratedOrAbsent()`) **and never through a link:** `specsWriteContained()`
  (engine/files.js) refuses, before any read or write, a `.specs/exports/` or document that is a link or resolves outside
  the real `.specs/`, in every format (`stakeholderExport.exportsLinked`).
- **The document:** a feature in its language, the project in the project's. The HTML is offline by construction: a
  zero-dep renderer (`expInline`) escapes EVERY text run (`htmlEsc`), links only http(s) and mailto, shows an image as its
  alt text and loads no font, script or stylesheet URL (a test asserts it). "Changed since" approvals go by content
  fingerprint only — a file date is no evidence. A change exports as itself (`planPhase` gives its approval row); a story
  written as its own `## US-n` section appears once.
- **Release notes** (`format: "changelog"`) read the spec data only — no model, no git log. Added: features shipped since
  `since` (a finish `{write}` baseline or the completing execution sign-off — a role's `partial` is none), with their
  user-story ACs (template criteria left out), never twice. Changed: the changes shipped (`changed.changes`), ACs
  superseded by a feature shipped since and change requests since, with the current text. Fixed: bugfixes and their root
  cause. Never a spike. `since`: an ISO date (00:00 UTC) or timestamp, `last` (default: `meta.changelogAt`, everything
  while unset) or `all`. `write` → `.specs/RELEASE-NOTES.md` (never over a hand-written one) and stamps
  `meta.changelogAt`, under the roadmap lock; nothing to report → nothing written or stamped (`note`).

## The client and the screens (1.64)
Four commands for people, not for the model's chain. Two are pages (the release report, the comment page), two drive a browser.

### The release report
- `spec_export {format: "release", version?, since?, write?}` = `dev-spec release` (engine/release.js). **notes.md is the only record** —
  `.specs/exports/releases/<version>/notes.md`, hand-written, committed; no key in roadmap.json (no merge-driver rule to add).
  `_Since:_` and `_Reported:_` are English-stable markers; `report.html` and `demo*` are git-ignored
  (`releases/.gitignore`): the report travels as a file, the state travels in git.
- **What must be told** (`untold`): whatever `changelogData` says shipped and NO version's notes name — by name, never by a time
  window (a feature shipped on the day of a release would be told twice or never, and one shipped before the last version and
  forgotten there was never asked for again). A change made after a feature shipped is told by delivery (`changeTold`).
  `_Since:_` is written only when the user gave a day, holds for the later versions too (`sinceOf`: the nearest one; `all` ends it).
- **A report is refused** (`problems`) for a TODO, a shipped feature no line tells, a named slug that has not shipped, a broken title
  line, an unknown section — in this version's notes or in an earlier one's (`earlier`), which its page tells again. A word with
  IDs or code in it is a warning only, and so is a change delivered after the version that named it (`early`: only its writer knows
  whether that line told it; said until a report is made that could have). "Since the last report" = the versions after the newest
  earlier one reported before this one: its `_Reported: <day> (<n>)_` has a lower number; writing a version again never changes its
  own views. A number found twice is a copied line: the later version was told to nobody yet, and the `twice` warning names both.
- A version of `Internal only` lines alone has no report of its own and is on no page; it never holds the next one back.
- Versions sort by `compareVersions` (natural, a pre-release before its version), never by folder name.
- The page: EXPORT_CSS + its own; every text through `expInline` / `htmlEsc`; its CSP loads nothing. The video goes inside as a data:
  URI up to `DEMO_MAX` (24 MB), else beside it. Without JavaScript the three views follow each other.

### The comment page
- `dev-spec comment <feature> [phase]` · `--file` — engine/comment-page.js (the blocks, the page, what comes back), cli/comment.js (the
  server). CLI only: an MCP call can't wait half an hour. **It approves nothing**, and its page says so.
- **The server**: 127.0.0.1 alone, a random 128-bit token in the path, the `Host` header its own (DNS rebinding), a POST only with its
  own `Origin` and JSON, a body bound, a nonce CSP. What the page posts names a block by its number: the line, the section and
  the file are the engine's own, never the page's, and a quoted passage is kept only when that block says it (`quoted`). Control,
  bidi and invisible characters are taken out of what was typed: the model reads only what the user can see.
- **Rounds**: `.execution/comment-<phase>.json` keeps the port, the token and the hashes the reader last saw; the next run listens
  there again, the open tab reloads by itself, changed blocks are marked, and no second tab opens. Drafts live in the page's
  localStorage until sent.

### The browser commands
- cli/browser.js: **Playwright is the user's, found and never installed** — `--playwright` / `DEV_SPEC_PLAYWRIGHT` (that one alone),
  `~/.dev-spec/browser`, the project LAST (its node_modules may be someone else's code). The machine's Chrome or Edge serve when Playwright
  has no browser. Loopback unless `--remote`; no credentials in an address. A steps file is data, checked whole before a browser starts;
  `withEnv` keeps a password out of it.
- `buttons` (cli/buttons.js): **nothing a press would send may leave.** Every walked page has its own proxy on this machine
  (cli/fence.js, `gate()`): open while the page loads, held from the press on (not GET / HEAD / OPTIONS, a WebSocket message, a GET that
  acts, a redirect to another site → reported and never forwarded), shut before the page closes. **A rule inside the browser is not enough**: the
  1.64 review sent 41 writes past `context.route` — a worker, a shared worker, a beacon as the page or a popup closes, a request parked
  until its context closed, a redirect to `/logout`. Never go back to `route` alone, and never let a page run whose traffic the gate
  has not seen (`no-fence`). https is opened with a certificate made in memory for the walk (`makeCert`: DER by hand, no dependency);
  the real server's is still checked, except on loopback. WebRTC gets no way out but the proxy (`LAUNCH`).
  cli/tests/14-buttons.js reads the server's own log. The rule is a property of the request, never a list of button names.
- What a press did is judged against the idle page, watched for `LOOKS × LOOK_MS`: what changes by itself is learnt **by element and by
  kind** (`self`, `grows`, `sizes`), never with what it holds — a banner that marks the page's root once left every working button
  "does nothing". What the page sends by itself is learnt too (`W.asks`: a ping, a poll). **The press always wins over what was learnt**:
  nothing else runs while the page answers the event, so what changes then (`byPress`, `filled`) and what is sent within 60 ms
  (`soon`) is the press's — "Next slide" of a carousel that turns by itself, a "Sync now" that uses the poll's address. Two things
  do get in between, and are the page's: a frame or a timer asked for before the press (`requestAnimationFrame`, `setTimeout` and
  `setInterval` are wrapped) and a press the page makes itself (`isTrusted`).
- The pressed control's own focus is nothing (`refocused`); a link to `#` is nothing unless its name says "top" (`isTop`). A review, never
  a gate: exit 0 whenever it ran.
- **Secrets** (`secretsOf`, `mask`, `shownOn` in cli/browser.js): a `withEnv` value is masked in every answer, and no picture is kept while
  a password is on the screen.
- `demo` (cli/demo.js): one pass, no rehearsal (a second walk orders twice). A failed step keeps the last good recording; its picture goes
  to the temporary folder. It replaces only what its own last recording made (`ownFiles` — demo.json with our `schema`), all of it
  or none (`swapIn`), and says so before a browser starts (`out-taken`, `busy`). `withEnv` in a recorded step only into a password
  field, and the screen is searched for it every 200 ms: seen, the recording is thrown away (`secret-visible`). The overlay is a closed shadow root styled through the CSSOM, so a strict CSP
  lets it through. ffmpeg from PATH only (`fromPathOnly`).

## Exports and planning
- **Formats** — `EXPORT_FORMATS`: html, md, csv, gherkin, jira, linear, adr, catalog, changelog, release (server.js reads the
  facade's copy); catalog and changelog return what `dev-spec catalog` and `dev-spec changelog` do.
- **ADR** (`format: "adr"`, CLI `--adr`; `exportAdr()` in engine/decisions.js, beside the log): one MADR 4 file per
  decision, `.specs/exports/adr/<slug>/NNNN-<title>.md` and an `index.md`; no name → every feature's (archived ones under
  `adr/_archive/<slug>/`) and `adr/index.md`.
  - **The number IS the D-number, per feature** (D-3 → 0003, ≥ 4 digits): the log is append-only, so no number moves —
    only a hand-deleted LAST entry lets spec_decide reuse one. Never a global sequence: it shifts with every removed
    feature and interleaved merge, and a stable one needs a registry to merge. The title part is
    `slugify(mdPlainText(title))` cut to `ADR_SLUG_MAX`: a retitle renames the file.
  - **Content:** front matter `status` (accepted, superseded by ADR-NNNN, superseded) and `date` (the log's day),
    English-stable; then only the localized MADR sections the log has text for, linking the feature, the log entry and
    each `_Affects:_` target (`resolveAffect`). A discovery is no ADR, nor (1.41) a lesson or an entry that only closes
    lessons (`excluded`: `discovery`, `lesson`, `lesson-close`, `duplicate-id`, `unsafe-file` — a linked decisions.md is never
    read, `readContained`; lifecycle.md → Decisions and spikes). User text is inert where it sits in our
    structure (`adrLabel`, `mdCell`, `adrInert`, `adrBlock`). No run date: a re-run is byte-identical.
  - **Write**, all-or-nothing: the legacy `exports` feature, a linked target or scope (`specsWriteContained`) or an
    unmarked same-named file (`isGeneratedOrAbsent`, `skipped: true`) refuses it all; unchanged text is not rewritten;
    `adrStaleFiles()` (marked `RE_ADR_NAME` or index.md files no longer produced) are removed (`removeSpecFile`,
    `removeEmptySpecDir`, never above `adr/`). A feature export touches only its folder. Without `write`: `documents`,
    `stale`.
- **Gherkin** (`gherkinFeature()`; T-IDs and supersession from `buildTraceMatrix`): `# language:` first (pt-BR → pt), the
  marker as a `#` comment; the tracks and `@bugfix` as Feature tags; one Scenario per current AC, tagged with its ID,
  T-IDs and track; template and shipped-retired ACs left out with a comment, a draft's pending supersession kept with
  one. A named spike is refused (`spike: true`); no name → one `.feature` per active feature, all-or-nothing.
  - **`earsSteps(raw, lang)` is THE splitter and never drops a character:** WHILE, WHERE, IF → Given; WHEN → When; the
    SHALL response → Then; quoted and code spans never split; only English and the feature's own keywords count; what
    can't split cleanly is one `Then` (`unsplit`). `ghStripEmphasis()` drops only PAIRED emphasis runs (linear; `2**n`,
    `a_b_c` stay). A fuzz test (mcp/test.js "1.16 E review m5") checks no character is lost.
  - **Dialect keywords are Gherkin tokens:** `GHERKIN_DIALECT` in `engine/export.js`, not i18n — EVERY en, pt and es
    keyword of gherkin-languages.json (compare with cucumber/gherkin when adding a language; never vendor it);
    `ghRiskyLine()` labels a summary line that starts with one.
- **Tracker CSV** (`trackerRecords()`, `trackerCsv()`; the matrix's `csvCell` and `csvRecord`): Jira columns Work item ID
  (the row number), Work type, Summary, Description, Status, Parent (the FIRST record with that key), one Labels column
  per label; Linear columns ID, Title, Description, Status, Estimate, Labels, Parent issue, with local keys `<slug>`,
  `<slug>/US-n`, `<slug>/#n` (a repeat `<slug>/#n (2)` — every key unique); parents first. The marker is the LAST
  HEADER CELL — a trailing record would become a work item.
- **Milestones** — roadmap.json `meta.milestones` (`spec_roadmap_edit {kind: "milestone"}`, `dev-spec milestone`),
  under the roadmap lock.
  - **Stored entries:** `milestoneStore()` keeps only what add could write (`RE_MILESTONE_NAME`, a real day, slug lists,
    one per identity, ≤ 50 × 200 features); add and rm refuse a malformed list, readers take its valid entries; a stored
    value still goes through `cell()` or `htmlEsc()`. An unparsable roadmap.json → `roadmapError()`.
  - **Identity** is `milestoneKey()` (NFKC, lower-case, Latin accents folded, separator runs → '-', other letters, marks
    and '+' kept — never the slug: "C" ≠ "C++"); the file is `milestoneFileKey()` (the slug when it equals the key, else
    plus 8 hex of its sha1). A features list splits on commas only, a single string on whitespace too. Re-adding a name
    replaces its date and features; its `archived` list loses the slugs listed again.
  - **Status:** `milestoneStatuses()` → `on-track`, `at-risk` (`eta-after-date`, `eta-unknown`, `no-features`), `late`,
    `done`.
  - **Following the features:** `milestonesFollow()` (from `pruneRoadmapRefsLocked` and restore) edits each VALID entry
    in place — an archived feature moves to `archived` — and leaves invalid ones as they are, reported
    (`milestonesInvalid` {count, names, notList?}, `milestoneInvalidInfo()`, the "Needs attention" line —
    `milestone.attention.invalid` / `notList`).
  - **Release notes:** `{format: "changelog", milestone}` → its features and archived ones, `since` = `all`,
    `RELEASE-NOTES.<milestoneFileKey>.md`, `meta.changelogAt` untouched (`changelogData(…, only)`).
- **CLI flags of this area:** switches `revoke`, `print-config`, `gherkin`, `adr`, `dry-run` (`CLI_SWITCHES`, mcp/lib/probe.js); value
  flags `reason`, `expires`, `text`, `tracker`, `milestone`.

## History
How the rules above came to be, section by section — grep a release (`1.21.1`) or a finding id (`M8`, `r6 B3`) here.

### Project templates
- **1.36** — a two-section track block (+port) splits: its lead section before the template's first task section, the
  rest appended (a template's tasks.md had the baseline after Polish, so baseline-first was lost for every project with one).
- **1.36.0 review 1 (PORT-3)** — the lead section went before the NEAREST heading of level ≥ 2 above the first task, else
  before the task itself: a Kiro-like template (tasks under the title) had all its tasks under the baseline's heading, a `##
  Phase` / `### Story` one its first phase's — removing +port hid them, and spec_import fitted their `_Requirements:_` to the
  `[PORT]` criteria. Now the outermost level-2 section, else appended.
- **1.36.0 review 2 (P2-1)** — appended, the baseline came after a Kiro / `###`-only template's tasks: the fence held none of the
  port's work and the plan was approved at size m with a doctor warn. The insertion is unchanged; `port-verify`'s approval probe
  refuses that order at m / l (gates-and-approvals.md).
- **1.36.0 review 3** — PF3-1: spec_add_track appended +port's block whole, so on a core feature whose tasks.md was still the
  built-in scaffold (the documented flow: create once, add +port later) the baseline came after Setup … Polish — review 2's
  probe refused the engine's own scaffold at m / l, and at s the fence held nothing. `applyTracks` now splits the block like
  `withTrackBlocks` while no task of tasks.md is ticked (the whole block appended once one is: baselineLate warns / the gate).
  PF3-2: the move baselineLate asked for ("move the baseline first") put a Kiro / `###`-only template's tasks inside the
  baseline's section — removing +port then hid them, review 1's PORT-3 hazard; its text (and port-patterns.md) now names the
  safe move: the baseline's section first, the template's tasks under a level-2 heading of their own, renumbered.
- **1.36.0 review 4 (PF4-1)** — review 3's "renumbered in file order" was a step the safe move never needs (next_task serves
  the plan by section, in file order, then by number) and, after a tick (add-track +port on a ticked plan), it moved the
  ticked task's run and tick record to another task (both keyed by number: unverified, doctor `evidence-moved`). The text
  says "keeping their numbers" now (EN / PT / ES, port-patterns.md).
- **1.14** — `.specs/templates/` introduced: a team's own scaffolds over the built-in i18n ones. `templates` and `exports`
  became reserved slugs; a feature created before 1.14 under either name stays a feature (the legacy exception).
- **1.15** — `tracks` joined `RESERVED_SLUGS` (the project's track packs), with the same exception.
- **1.21 F5** — `change` joined `TEMPLATE_ARTIFACTS` (a change's one file, kind change, size xs); a sized feature's built-in
  scaffold follows its size, while a project template is written as it says, its missing track blocks appended whole.
- **1.22 review** — the summary goes through `safeSpecText` (requirements.md, classification.md, change.md, bug.md, the
  bug requirements): its `<!--` paired with the scaffold's closing EARS-guidance `-->` and hid every criterion
  (placeholders 30 → 0, trace 5 ACs → 0, EARS 0 criteria).
- **1.41.0** (review 1, R1-MF-3) — the first sized section a project template gains: an m / l design from a template without
  Silent Regressions (templates init's own copy among them) gets the built-in one, through the track blocks' append; before,
  doctor warned `missing` on every such feature while templates check passed (quality.md's History, 1.41.0).
- **1.42 —** R4: under a linked `.specs/` (a supported layout: both gates exempt `.specs` itself) every template override was
  dropped silently (`source: "built-in"`, not even `ignored`) and `templates init` / `tracks init` were refused "outside the
  project" — a project-real compare from 1.14, before either gate, that repeated the gates below `.specs/` and added that one
  wrong refusal (track packs already compared with the real `.specs/`). Deleted (readTemplateFile's two realpaths per template,
  files.js's project-real write check, the two "outside the project" strings): the gates decide, and a refused starter is the
  write gate's localized answer — also in place of a raw "(ESPECSLINK)" for a link inside the project. `checkTemplates`'
  built-in-copy test (`sameText`) trims with `trimEnd()`: its `/\s+$/` was quadratic on a long blank run inside a template
  (24 s at 150 K blanks; 14-templates.js, a same-work bound).

### Scoped steering
- **1.13** — scoped steering: Kiro-compatible front matter, fileMatch bodies quoted into the brief, `manual` files listed.
  Before it every default file was always in the brief — why one without front matter still counts as `always`. First
  written under "Catalog, drift, restore, guard, steering" (lifecycle.md), then moved here.
- **1.25** — steering imported from Kiro / Cursor; the steering logic itself was left untouched.
- **1.42 (UX-09)** — the CLI never printed spec_init's note, whose text told MCP clients a skill would fill the stubs: reworded
  for every surface (the how-to kept, by its place in the plugin), printed when files were created; doctor's steering detail
  gained the remedy. The offer of a test check was cut — `"test": "jest --watch"` never exits, and npm's default test script
  fails by construction.
- **1.43 (LANG) — the code's language.** The marker is keyed on its LINE, doctor's own input: keyed on the value, the bare
  `[]` slots read as written by one reader and as a template by the other (CRITIQUE-LANG F1), hence the differential
  (15-quality-code-language.js CL10). The note comes at a NEW feature only (F5 — init's rule: never a re-run that adds a
  track), the brief's line whatever tech.md's inclusion mode (F11 — a `manual` tech.md still binds the code); no result key,
  no gate, no operations-table change. INT: `dev-spec import` prints the note too, CL10 gained the ``` inside a closed
  comment once DSDBL's B5 made both readers agree, and the garden's `code-language` item (lifecycle.md → History, The
  garden). Fix round 1 (R1-LANG-05, -07): the one wrong-way shape (a `-->` only inside a code span) is stated, not fixed —
  no reader changed; the stricter cases are listed above.
- **1.44 (LANGX) — the code-language leftovers.** LANG-09: "names from the domain and the glossary" (seven places, the brief's
  glossary intro among them — a namesake R1-LANG-09 had not listed, the one every implementer reads first, in the spec's
  language) never named the code's language, so a Portuguese glossary gave `fatura` in English code. The design's intro said
  "in code, each is named in the code's language", which reached UI labels while none is recorded (the brief then carries no
  product-text clause): CRITIQUE-LANGX scoped it to comments and new names. SKILL.md's "kept in" became "record it in" (the
  "change the line first" instruction lived only in a reference the controller does not reread mid-feature, so the next brief
  quoted the old marker and the simplifier back-translated the user's comments); "(`langHint`)" was dropped to pay for it
  (spec_classify's description names the field). The rule files gained the product-text clause (a marker written without the
  stub's label left their reader with nothing); AGENTS.md's prose list "(EN, PT-PT, PT-BR, ES)" was dropped (its `--lang` list
  names the four). The docs guard P7 moved to 17-docs-shipped-texts.js over `shippedTexts()` and every rendered message
  (R2-LANG-02), its coverage a count (≤ 4 unrendered: a 0.99 ratio would have hidden 10). Cut, with the reason: the widened sweep
  over every shipped text (P1'', it fired on 10 of 10 correct sentences and missed the plain violation), the union of two shape
  lists, the rule files' later-ask clause, proper names in the brief; L9, the none-recorded line, hintLine, the reader's
  pre-filter / bound and L11–L15 stay cut (fresh numbers, no new evidence).
- **1.44 fix round 1 (R1-LANGX-01 … -08)** — the brief's glossary intro carved out comments and new names and left text users
  see under "use these words exactly", and four texts stated that as the rule ("text users see … still uses the glossary's
  words"): a Portuguese team's English product got the label "Emitir fatura" while none was recorded (the brief's only word on
  product text). The owner's ruling: the intro also says text users see takes the product's language, in the shortest
  wording that keeps both halves; the four claims corrected, CL15 pins the half per language. Its default chain named "the
  code around it" where the precedence and codeLanguageNote name the code or a written rule (R1-LANGX-05). P7' read two of
  i18n.js's exports by name, so the steering stubs and templates the engine writes — tech.md's stub states the rule in every
  language — went unread: it reads `templateCorpus()` too (the engine's own render of what it scaffolds, per language);
  its grammar took "the spec's" only (no " language" without the 's, no plural): widened, pinned by a hit / no-hit table; pD1's
  four-argument probes never reached a 5th argument's text (R1-MERGE-01: naHeld's `shared`, 20 older functions): padded to 9,
  `arity` ≥ every declared one. P8's `seen ≥ 5` was a slack (1.40's lesson): the set is pinned per text, and a negated mention
  ("(never the code language)") does not count. "One word per concept" tied the code's name to the spec's word: scoped
  (R1-LANGX-07). A second `_Code language:_` line: a stated limit, no mechanism (R1-LANGX-06). `rules agents` printed 16,401
  bytes at this machine's own `CLAUDE_CONFIG_DIR` install path (102 characters): the bound moved to 110 characters, paid by
  one clone-path copy (step 6 no longer cites code-reuse-and-quality.md — subagent-execution.md does): 16,346 / 16,384.
- **1.44 fix round 2 (R2-DSD-01, -04, -05, the backlog item)** — the padding repeated each shape's last value, so a 5th
  argument was truthy whenever the 4th was: naHeld's runnable branch, uiUnjudged's "would have taken the search past" and 7
  more functions went unread (30 EN phrase trigrams). The probes are the UNION — pD1's four shapes as they were, then their
  padded copies (never quieter than either reading) —; `arity` reads the padded half, a `reach` sentinel both. AGENTS.md's
  trim had left subagent-execution.md's simplification section without the link it was said to carry: it links
  code-reuse-and-quality.md → The simplification pass (the inline method). The grammars take the other connectors (WIDE:
  "rather than / instead of", "em vez do / da", "en lugar / vez del / de la", ES's feature noun; P8 refuses "whatever /
  regardless of the" before the mention) — phrasings, one pattern edit each; "never the language of the spec", a typographic
  ’ and "the specification's" stay stated limits. The implementer's and simplifier's fallback names the written-rule step
  ("what the code or a written rule uses", as codeLanguageNote and the brief's intro do).
- **1.44 fix round 3 (R3-DSD-01 / 02)** — the padding (fix 1) and the union (fix 2) above are removed: each moved P7''s blind
  spot, so P7' went back to pD1's four-argument probes, its 5th-or-later-argument limit stated with its counts and
  `port.naHeld`'s renumbering branch given a row of its own (testing.md → History, 1.44 fix round 3).
- **1.45 (R1-LANGX-06, the smallest form)** — SKILL.md's "record it in `tech.md`'s `_Code language:_`" read as add-a-line, and a
  second marker line is ignored (the reader takes the first with a value): it says "set it in" — the one line's value, a first
  ask filling the stub's placeholder, a later one changing it (−3 B; R1-LANGX-06's "change it in" saved nothing). Pinned by
  17-docs' code-language P1 row (`rule`). Cut, with the reason: a doctor warning or a brief note for two differing markers — a
  new mechanism for 0 of 16 real tech.md files.
- **1.45 (DSDL-1, P7''s 5th-argument limit)** — a STATIC half beside the dynamic rows, which stay byte for byte (a union, never
  quieter than 1.44 by construction): WIDE over every `.js` of `mcp/lib/i18n/` (readdir) read as literals render (adjacent
  concatenations joined, escaped quotes unescaped, `\n` / `\t` / `\r` a blank), pt through toPtBr. A dynamic reading sees a
  branch only if some argument shape reaches it, and no finite shape list reaches every branch (the 1.44 padding and union lost
  three rounds): every branch's literal text is in the source. The critique's cut: `read` an exact presence check of each base
  language's file (no size floor), the stated miss widened to any expression (7 spots in en / pt / es put an article right
  before a `+ (` or a `${…?`), the ternary pinned in `MISS`. Review 3's P1alone (uiUnjudged's 6th argument), which survived
  1.44, is killed (testing.md → History, 1.45).

### Import sources and the brownfield scan
- **1.36.0 review 1 (PORT-7)** — a +port import of a source with tasks.md had no baseline, no differential check and no
  `[PORT]` criterion (as +data has no `[DATA]` one — the existing pattern for built-in marker tracks), so no fence, and only
  doctor's `port-verify` warned: `wPortNoFence` (a warning only; the plan stays the source's).
- **1.14** — `spec_import`, with the same guarantees for every source. The section ("Import sources and flows") also held
  the design-first Flows, since moved to gates-and-approvals.md → Flows.
- **1.17 (F)** — the `fluidplan` source, read at fluidplan 755d1b2 (EN / FR labels). **1.17 F review** — the plan's text is
  written inert (one line per value, marker / ID / comment escapes, fences closed): plan text could otherwise forge a
  marker, an ID or a `_Verify:_`.
- **1.21.1** — `PLAN_FILE_EXT` grew to every `CODE_EXT` / test-only extension of engine/scan.js (`.psm1`, `.bats`, `.go`…),
  minus `PLAN_EXT_AMBIGUOUS` (d, s, v, f, t, m, r, el, re, sc, cmd): `conf.d`, `this.el`, `color.r`, `args.cmd`, `obj.m` are
  object fields, not files.
- **1.22 review** — a plan's command-only bullet with a trailing "and expect …" / "e esperar …" / "y esperar …" stays in
  design.md; a BMAD nested unit citing no AC inherits its parent's; spec-kit bullets count as scenarios only under an
  "Acceptance Scenarios" label, as kiro.js reads its criteria; a title that slugifies to nothing falls back to the
  parser's `nameFallback`. The brownfield scan and coverage got their rules (engine/scan.js): the cap counts code
  (`WALK_ENTRY_CAP` 200,000 entries), generated folders from the root .gitignore, manifests, ASP.NET tokens (the "Async"
  suffix dropped), the binary-searched folder lookup.
- **1.22 review 2** — gitignore negations: the Python template's `lib/` with `!frontend/src/lib/` hid a SvelteKit app's
  `frontend/src/lib/*.ts` (coverage 4 → 2 code files, its `_Implements:_` "non-code"); Visual Studio's
  `!**/[Pp]ackages/build/` must keep `[Bb]in/` applied. Nested manifests under docs / examples: a Node app's Sphinx
  `docs/requirements.txt`, Jekyll `docs/Gemfile` and `examples/flask-client/` made its stack "python (flask)" and "ruby".
- **1.22 review 3** — nested negations: only the root .gitignore's were read, so root `lib/` with `frontend/.gitignore`'s
  `!src/lib/` (Git tracks frontend/src/lib/api.ts) still hid it; `backend/lib/` must stay hidden.
- **1.22 review 4** — `execplan` keeps a leading `cd <dir> &&`: dropping it imported `cd packages/web && npm test` as
  `_Verify: npm test_`, which `done --run` ran at the root and the natural run read command-mismatch. Gitignore read as
  Git reads it: `!frontend/src/**` was read as `src`, so root `lib/` kept hiding frontend/src/lib/; a leading BOM hid a
  nested file's first-line negation; a trim turned `  lib/` / `lib/\t` / ` *` into patterns Git never applies; a UTF-16
  file; a root file over the cap ended mid-line (`srcgen/` read as `src`) and a negation past it was never weighed; `*` +
  4 KB of comments + `!keep.ts` read as ignore-all. Known limit kept: `Äpp/` hides `äpp/`, `[@-Z]` folds to `[@-z]`.
- **1.23 review 5** — the import cap: a source over `IMPORT_MAX_BYTES` was cut silently (a plan's Steps past the cut
  dropped, the scaffold's tasks kept with a "no steps list found" note); now the whole import is refused, and 2.1 MB of
  CJK text under the cap imports whole. What an import writes: a line break in the name opened a heading in every file's
  title (`flatText`); a design ending inside a ```mermaid had the track sections written into it (`appendSpecText`); an
  archived twin became a warning; the roadmap rendered every feature twice per import (`{ refresh: false }`).
- **1.24 r6 (G4)** — a GIVEN name's `<!--` opened a comment in every imported file's title: `specNameText`.
- **1.24 r6 (G-I1 / G-I3)** — spec-kit: `specKitTaskMarkers()` (the imported sample read every criterion uncovered) and
  `specKitDesignDocs()` (research.md, data-model.md, contracts/, quickstart.md had been skipped with a "not imported"
  warning; `SPECKIT_CONTRACTS_MAX` = 30).
- **1.25** — the steering tools `kiro-steering` · `cursor-rules` (import/steering.js), sharing `importSourceAt()`; the dry
  run (`DRY_RUN_FILE_CHARS` 4,000, `DRY_RUN_TOTAL_CHARS` 24,000); `counts` on every result.
- **1.25.1 (review 7)** — `spec_import {projectDir: "<home>/.aws", tool: "plan", path: "credentials", dryRun: true}`
  returned the credentials in its `preview`: hidden paths and non-documents are refused, and over MCP a foreign projectDir
  must hold a `.specs/`. Scan: `tests/app.py` was a "python" entrypoint (`entryKind` reaches depth 2); any code file naming
  `@SpringBootApplication` (a JS string, a Python comment) was a "spring boot" one; a package.json with no dependency read
  "node ()".
- **1.42 — spec-kit, brought to Spec Kit 1.4** (v1.4.5's templates and commands read). The import warned for the FRs no
  scenario covers (not every FR: one a scenario's words hold was always accepted) and left them prose; `_Requirements: FR-n_`
  passed refs() unchecked while trace ignored it — SK-03 converts exactly those FRs, decided per definition item (a second
  reader of the id, as first drafted, garbled `**FR-1.1**:` into a criterion and silenced `FR-001a`: one reader, one rule). A
  `--timestamp` folder slugged as `101500-photo-albums` (SK-04; a `nameFallback` change would have done nothing: the folder
  name IS the hint). quickstart.md went into design.md and left the template, so doctor read "SC-001 no test or quickstart
  step" (SK-05). plan.md's bare NEEDS CLARIFICATION passed the design gate (SK-06). /converge's `per <ref>` tasks had no
  marker (SK-07, an inclusion list: an exclusion of `unrequested` alone fails open on any type Spec Kit adds). A deep
  `contracts/v1/schemas/`, `checklists/`, a note were dropped with no warning (SK-01). The `specs/` refusal says what a
  feature folder is (SK-10). Linear and throw-free: a contract's `t.replace(/\s+$/, "")` (39 s at 200,000 blanks) and its
  `Math.max(...runs)` (RangeError at 300,000 backtick runs) — CRI-1; the FR line's and the task line's regexes (a blank run
  meeting a U+2028: ~34 s at 200,000) and the citation pattern built from the id ("Regular expression too large" past ~50,000
  digits) — CRI-2, each scan checked equal to its regex on every short line. Cut, prose instead: copying `checklists/` into
  checklist.md (no reader of it), a `spec-kit-memory` steering tool (a per-tool hidden folder in the read gate for one file;
  the copy path works end to end — brownfield.md), stripping tasks.md's front matter (a fourth front-matter reader for a
  cosmetic stray heading), the Q→A log as decisions, the bug / assess extensions, a synthetic trade-offs section, test-plan
  Covers cells from `[USn]`, a shared fence / comment line walker (one user left).
- **1.42 fix 1 (review 1)** — SK-05 took quickstart.md out of design.md and asked only who READS quickstart.md (trace), never
  which gate its content left: an open `[NEEDS CLARIFICATION]` there passed the design gate — now one design.md line each
  (R1-IMP-1; with no design to import they follow the kept scaffold's: a first draft wrote a design.md of those lines alone,
  which held nothing once they were resolved — the template's placeholders no longer refused). The synthetic FR story took
  max(printed) + 1 and refs() returned null for `US-<its n>.AC-m`, which importTasks then KEPT — a stale ID became coverage of
  the FR criterion under a warning saying it matched nothing: the number is keyed on the inputs (every story number a source
  text names), so a stale ID is the phantom it was on main again (R1-IMP-2). Tried and reverted in the same round: dropping
  a `US-n.AC-m` of a story the import lacks, with a warning — it made the tasks gate PASS a task citing a valid AC beside a
  stale one (the "typos?" refusal lost) and changed every importer; a finding is never closed by an accept.
  SK-06's inclusion list of tails (`:` `-` `–` `—`) left `.`, `(…)`, `,`, `?`, `;`, `/TBD` bare while three texts
  promised every value: the rule is now what prose has — a letter or digit after the blanks (R1-IMP-3, the reviewer's M13).
  frKeys' includes() over a growing list was the round's one superlinear part (40,000 scenarios citing one FR: ~800 M
  compares) — a Set per FR. The clarification-words rule of `frCovered()` gained its row (M16, older).
- **1.42 fix 2 (review 2)** — the quickstart's open-questions section was joined raw after plan.md and the design documents
  (while the scaffold-kept path appended it with `appendSpecText`): one ending inside an open code block swallowed it and the
  design gate counted none — the promise fix 1 made was false on that shape. It goes on with the writer every spec append
  uses (R2-IMP-1). A quickstart of only its title with a question got its row (R2-IMP-4); the "never those lines alone" claim
  names the empty plan.md it does not hold for (R2-IMP-2); brownfield.md says which values stay bare (a letter or a digit
  after them, R2-IMP-6); R1-IMP-4's row is titled by what it pins (the type, the size, the order — not the cost, R2-IMP-3).
- **1.42 fix 3 (review 3)** — the exception was still a narrowing by name: importRun drops plan.md's first `# ` heading, so a
  plan.md of only its title, only an HTML comment, or both gives the same design.md as an empty one (title, note, the comment,
  the section) and the same refusals once resolved (phase-order, the constitution check). The sentence says it by property: a
  plan.md with no body and no design document (R3-TESTS-03). Prose only, the importer unchanged.

### Stakeholder export and release notes
- **1.14** — `spec_export`: one offline HTML / md document (roadmap palette, light / dark + toggle, print rules).
  **1.14 F5** — `format: "csv"`, the traceability matrix (`<slug>.rtm.csv`), with `csvCell` / `csvRecord` (the tracker
  CSV reuses them).
- **1.21 review C5** — a change exported as a feature; it exports as itself (the project export lists its criteria, not
  stories).
- **1.22 review** — never through a link: `specsWriteContained()` before any read or write under `.specs/exports/`.
- **1.24 r6 G-I10** — the changes shipped since `since` were listed under Added as new features; they are under Changed.
- **1.26** — html / md without `write` return a preview of `EXPORT_PREVIEW_CHARS` (1,500): an 18.5k-character HTML for a
  template-only feature landed in the agent's context on every call.

### Exports and planning
- **1.16 E** — Gherkin (E1), the Jira / Linear tracker CSV (E2) and milestones; with them the CLI switches `revoke` (U2),
  `print-config` (C1) and `gherkin`. **1.16 E review m5** — Gherkin's emphasis: `2**n` / `a_b_c` / `2*3*4` and code spans
  kept, `*WHEN*` / `_WHEN_` read as the keyword, a leading `(` kept; the fuzz test checks no character is lost.
- **1.16.0** — milestones were filed by slug, which collapsed "Sprint α" / "Sprint β" and "C" / "C++"; identity became
  `milestoneKey()`, and `milestoneFileKey()` keeps a 1.16.0 name's file when its slug equals the key.
- **1.16 verify NEW-1** — one hand-edit typo in meta.milestones stopped every entry from following a rename / archive:
  `milestonesFollow` edits each valid entry and reports the invalid ones (`milestonesInvalid`).
- **1.25** — the ADR export (`format: "adr"`, CLI `--adr`), numbered by D-number rather than a global sequence (the
  reasons are in the rules); `ADR_SLUG_MAX` = 60.
- **1.26** — `catalog` and `changelog` became `spec_export` formats (`EXPORT_FORMATS`); this note listed the formats only up
  to `adr` until the 1.27 restructure.
