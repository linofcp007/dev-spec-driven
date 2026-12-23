# Feature lifecycle — catalog, drift, archive, upgrade, decisions, spikes, forecasts, the roadmap

Maintainer notes, one topic of the map in [CLAUDE.md](../../CLAUDE.md) — the index and the hard constraints.
What happens to a feature after its tasks: the catalog, `_Supersedes:_`, the finish baseline and drift, archive /
restore, a feature's git branch, spec_upgrade, decisions and spikes, forecasts, the generated roadmap files. The rules come
first; how they came to be — the releases and review findings — is in History at the end.

## Catalog, drift, restore
- **`SPECS.md` is generated** (`spec_export {format: "catalog", write}`, `maybeRefreshCatalog()`) behind the `RE_AUTOGEN` /
  `isGeneratedOrAbsent()` guard — a hand-written one is never overwritten; once it exists, every roadmap refresh refreshes it
  (Roadmap files).
- **`_Supersedes: <feature>/US-n.AC-m[, …]_`** on a criterion (its line, a sub-line or its table row) marks the older AC
  replaced. `stripSupersedes()` runs before own-AC extraction, so the foreign ID is never this feature's AC; an unresolvable one
  is `phantomSupersedes`, never a gap.
- **Only a SHIPPED declarer retires an AC** (`featureShipped()`: finished or execution signed off — the release notes' rule). A
  draft's declaration is `supersedePending: true` — "to be superseded by … (not shipped yet)", still current (`totals` pending ⊂
  current; `counts.supersedePending`); a retired AC names only its shipped declarers. A shipped feature counts only the
  declarations of its requirements snapshot approved at or before its latest ship (`shippedSupersedeKeys()`; no snapshot → all);
  one archived without shipping declares nothing and its ACs are not current. `supersededByIndex()` (`.live`, `.liveBy`) and
  `catalogData()` (`supLiveBy`) share the rule. Trace reads none of it: a retired AC needs a planned test like any other
  (markdown-and-trace.md → What trace_check counts, History 1.41.0).
- **Drift baseline:** `spec_finish {write}` on a READY feature records `.state.json → finished` `{at, files: {rel: sha1|null}}`
  over its `_Implements:_` files (folders expanded, inside the project). `fileHash()` reads `FILE_HASH_CHUNK` (1 MiB) pieces
  (`readSync`), CRLF-normalized across pieces — never a whole-file read; mcp/tests/12-lifecycle.js pins its digests.
  1.41: + `metrics` [{check, name, value, unit?, better?, tolerance?}] — the METRIC readings of the project checks' passing runs
  (none: no key); the next feature's finish compares each (check, name) with the latest OTHER folder's record by `finished.at`,
  archived folders included (tasks-and-evidence.md → Metrics that regress silently). A re-finish replaces the record whole.
- **`spec_drift`** hashes only those files. Open tasks → `reopened`; changed since its finish (`staleFinish()`) → `stale` (CLI
  exit 1; the catalog says `complete`), yet still hashed: a drifted file gives verdict `drift` — a stale baseline never hides a
  change. An unreadable state is `error`. SessionStart: one line per drifted ACTIVE feature, bounded by `DRIFT_MAX_FILES`.
  A hash says only THAT a file changed: next_action's `drift` step and the upgrade audit name the converge pass, which says
  whether the ACs still hold (the reviewer's converge mode, given the drifted files).
- **The catalog's `finished`** is finish's: ticks verified (`verificationStatus`), nothing changed BY CONTENT since approval
  (`changedSinceApproval` minus `byDate`), no new `_Implements:_` file (walked last; `baselineFiles(…, known)` skips the realpath
  check for known files — the whole cost). An ARCHIVED feature is never walked for new files: its stale line says restore →
  finish → archive; `existingFeature`'s not-found error names an archived twin (`err.archivedHint`).
- **Archive → restore:** archive writes `archived: {at, entry, dependents}` into the archived `.state.json` BEFORE pruning
  roadmap.json; restore re-adds the entry and the dependents' `dependsOn` in place (live features; a now-circular edge is skipped
  and reported). An edge to a feature archived too moves into its record (reason `archived`, else `gone`) — either restore order
  rebuilds it. The result has `dependentsPruned`, plus `incompleteDependency: true` and a warning `note` for an incomplete
  feature. `rename` rewrites archived records (`renamePlan()`).
- **Never through a link:** a linked (or escaping) `_archive/` or `_archive/<slug>` is refused by the write gate (conventions.md →
  The write gate: `ensureDir(_archive)`, the restore's `_archive/<slug>/.lock`) — `linked: true`, nothing moved; a `_archive`
  FILE → `wrongKind`.
- **One slug active AND archived:** archive (`err.alreadyArchived`) and restore (`restore.activeExists`) refuse, naming the
  runnable `feature rename`; a rename onto an archived slug is refused (`err.renameArchived`, `archivedName: true`). `spec_create`
  of a new feature with an archived twin's slug is allowed and says so (`archivedTwin: true`, `createArchivedTwin`).

## A feature's own git branch
- **The record** (`create` / `bugfix` / `spike --branch`, `spec_create {branch}`): `.state.json → branch` = `{name, base, commit,
  at}` — `base` the branch HEAD named (null when detached), `commit` HEAD's (null without one), `at` = `createdAt` or the later
  re-run's time; no key unless recorded. `featureBranchRecord()` (state.js) is THE reader — an unusable name reads as none.
- **The name** (`branchInput()`, scaffold.js): `true` → `defaultBranchName(kind, slug)` (`feature/`, `fix/` for a bugfix,
  `spike/`); a string → itself, trimmed; `false` → none. `branchNameOk()` (state.js): letters, digits, `.` `_` `+` `-` `/` only —
  the command is handed out UNQUOTED, one line for sh, PowerShell and cmd.exe — then git's check-ref-format rules, ≤ 200
  characters; `branch.invalid` / `branch.empty` refuse before any write.
- **The engine never runs git.** `gitRepoFacts()` (state.js) reads the repository's files: the nearest `.git` (a worktree's
  gitdir and `commondir` via `gitDirsOf()`), HEAD, loose and packed refs; a reftable repository reads as unknown. The CLI passes
  git's own answer instead: `createFeature`'s `opts.git` = `{repo, base, commit, current, exists(name)}` from cli/git.js
  `branchFacts` (undefined when git can't run → the files).
- **`planBranch()`:** no repository (`reason: "no-git"`) or a branch of that name that EXISTS (`reason: "exists"` — it may hold
  other work: never adopted or switched onto) → not recorded, no command. Else recorded with `command` (`git switch -c <name>`)
  and `args` (run without a shell). A re-run keeps the record (`kept: true`; another name is only noted) and hands out `git
  switch [-c] <name>` unless HEAD is on it; a feature without one gets it (`storeFeatureBranch`, under the feature lock). Over
  MCP the `note` says to run it (`branch.run`).
- **The CLI** (cli/commands.js): `branchGitFacts`, the engine, then `branchSwitch` runs `branch.args` through cli/git.js `gitRun`
  (+ `switched` / `created` / `current` / `error`), only onto a branch it creates or the feature's own. **Exit 1 whenever the
  feature does not end up on its branch** (no repository, the name taken, no git, `git switch` refused); the feature and the
  record stay, so a re-run retries. `--branch` takes an OPTIONAL value (conventions.md → CLI arguments); a track word as its spaced value
  (`create x --branch tdd`) is refused as ambiguous.
- **The readers:** `spec_status` / `spec_next_action` / `spec_finish` carry `branch` (`branchView()`: + `current`, `exists`).
  next_action appends `branch.notOn` while HEAD is elsewhere and the phase is open — the step never changes. finish adds
  `branch.summary` and, ready, the two local options (`finishBranchLine`; a base no shell takes unquoted is left out); a spike's
  summary has no line. `finish --run` reads it for dev-guardian's diff base (1.33: `base`, else `commit` — tasks-and-evidence.md
  → Project checks) and (1.45) for the base the checks ran on. Drift and the hooks never read the record.
- **Two rules over the one reader (1.45).** `guardianDiffBase(state, git)` (guardian.js) picks the ref dev-guardian DIFFS from:
  it may be a commit (the start commit when the base already contains HEAD), it follows origin/HEAD. `featureBase(state, facts)`
  (state.js, pure, through the facade) picks the BRANCH the feature is merged into, which moves: the record's `base` as
  `refs/heads/<base>` (a usable name, not the feature's own branch, git resolves it) — also while HEAD is on it, so a `finish --run`
  on main after the merge reads `current` —; else, while HEAD is on another branch than the default (guardianDiffBase's
  condition), the default — the LOCAL `refs/heads/<x>` when it resolves (spec-finish's option 1 is `git switch <base>`, then `git
  merge`), else origin's remote-tracking ref; else null. Never a `gone` marker: a base that no longer resolves falls to the default.
  Whenever guardianDiffBase answers `from: "base"`, featureBase names the same ref (12-lifecycle-branch E2 pins the parity). The
  two can name different commits by design: a base containing HEAD (guardianDiffBase falls back to the start commit, featureBase
  reads `current` — or, 1.46, `same-tree` when a merge commit of the checked tree sits on top: `finish --run` on the branch after a
  `--no-ff` merge into main), and no record on a non-default branch (origin's default vs the local one — a local main behind origin: `git
  pull` it first).
- **The base's tip from the files (1.45).** `gitRefSha(commonDir, ref)` (state.js) reads `refs/heads/*` and `refs/remotes/*` — the
  LOOSE file first (git writes a moved ref loose and leaves the stale packed line), else its packed-refs line; (1.46 BASE-S) a
  loose `ref:` symref is followed as git follows it — git's spellings (`ref:` then blanks or tabs or none, a CRLF ending; a
  spelling git refuses, a blank before `ref:`, reads null, and so does `ref:` then a newline, which git follows: equal to git
  or null, never another sha — cli 12-lifecycle-branch-base BASE-S, 1.46 fix round 1), the target through the SAME rule (refs/heads|remotes, `branchNameOk`: never a path out of the refs, never refs/tags), at most git's
  SYMREF_MAXDEPTH (5 ref files read: 4 symrefs, then the sha; a cycle or a deeper chain → null, as git refuses it); packed-refs
  never hold a symref. A ref holding `..` or any other shape reads null, so does a reftable repository
  (`gitRepoFacts().reftable`). `gitHeadsSha` is `gitRefSha(…, "refs/heads/" + name)` — so `gitRepoFacts().commit` follows a
  symref branch too. `gitRepoFacts()` also returns `{commonDir, reftable}`; finishFeature reads the facts once
  (lazily: only a branch record or an onBase record needs them) and hands them to branchView and the base standing. The CLI's
  differential (cli/tests/12-lifecycle-branch-base C9c, 1.46 BASE-S) holds `gitRefSha === git rev-parse` for a loose ref, a packed-only
  one, a loose ref over a stale packed one, a packed refs/remotes ref, a symbolic branch, a 2-hop chain, a symref to a packed-only
  ref, the three `ref:` spellings, 4 symrefs and a linked worktree's commondir — and null where git answers a refs/tags target
  or refuses 5 symrefs (equal or null, never another sha).
- **The log range:** `dev-spec log` reads `git log <commit>..HEAD` (an unknown commit → the whole log; `since`,
  `branch.logSince`); `taskCommits` cuts a handed-in log (`spec_log`, `log -`) at the recorded commit when `opts.since` is
  undefined (the CLI passes its range, or `null`), so every surface gives the same result.
- **Merging it** (conventions.md → Merging the spec state): the EARLIER record wins (`mergeBranchRecord`).

## Upgrade — `meta.specVersion` and `spec_upgrade`
- **The engine's version:** `engineVersion()` reads `package.json` at the clone's root (three levels above
  `engine/upgrade.js`) once; unreadable or not x.y.z → `null` — nothing stamped, no notice, never a guess. `compareSemver()`
  compares numerically (1.9.0 < 1.13.0), a pre-release before its release — never as strings.
- **`roadmap.json → meta.specVersion`** (`stampOf()`) = the version that last created or upgraded the project.
  `stampSpecVersion()` writes it under the roadmap lock, never lowers it, never over a broken roadmap.json. Writers: `spec_init` /
  `spec_create` only when the project had NO feature, active or archived (`featureDirs()`, counted before any write), and
  `spec_upgrade {apply}`, last, once every feature migrated — a new project never gets the notice, a legacy one is never stamped
  by init or a create. SessionStart adds ONE line (`msg.upgrade.hookLine`) while `specVersionStatus().behind`.
- **The audit** (`specUpgrade`, read-only, ACTIVE features; archived ones counted) reuses the engine's verdicts: `specDoctor`
  once (`nextAction(…, {doctor})`), `verificationStatus`, `changedSinceApproval`, `baselineDrift` / `staleFinish`; one test-code
  walk per call (`traceTestCode()` takes a lazy `scan`). Stable codes, never localized: `status` not-started · planning ·
  executing · complete · finished, `review` critic · converge · none, `group` blocked · attention · ok, the `attention` codes,
  the skip `reason`s. `lines` and UPGRADE.md are in the PROJECT language (`upgradeLines()` / `renderUpgradeMd()` over
  `upgradeItems()`).
- **Bare AC-n IDs** (`AC-1`) fail doctor's `ears` / `traceability`; the audit lists them (`bareAcIds` via `criteriaBareIds()`, a
  change's change.md too; `criteriaFile`; attention `bare-ac-ids`) with `upgrade.item.bareAcIds`: renumber to
  US-<story>.AC-<n> with their references, then re-approve. The audit edits no spec.
- **A size m / l design approved before 1.28** (no `reuseGate` stamp) whose Reuse & Integration is missing or unfilled
  (doctor's `design-reuse` warns): `designReuseDue`, attention `design-reuse`, `upgrade.item.designReuse` — write the section,
  then re-approve the design. The approval stands; nothing is migrated (quality.md → Reuse & Integration).
- **dev-guardian's gate offered (1.29)** — a project-level attention item, not a feature's: `guardianOffer` (the result) when
  dev-guardian is installed or the project has `.guardian/` and no check runs its gate — `upgradeLines()` prints it under the
  summary (`▲`), UPGRADE.md as a `- [ ]` line. Never set by `apply` (the user runs `init --guardian`); finish then runs it like
  any project check, its verdict read from its exit code and JSON report (tasks-and-evidence.md → Project checks).
  **Its launcher (1.30):** a guardian check runs `.specs/guardian.cjs` and it is not this version's (an earlier version's, edited,
  missing — `guardianLauncherAudit`) → `guardianLauncher`, a second project line (`▲` / `- [ ]`) and `plan.guardianLauncher`;
  `apply` writes this version's (`migrations.guardianLauncher: "written"` — rewriting it to the engine's own text is always safe).
- **The migrations** (`apply: true`) never edit an artifact, approve, tick, untick or delete. Per feature, under its lock,
  `upgradePlan()` → `applyUpgradePlan()` writes `.state.json` once: `tracks` when absent (a malformed list left alone);
  approvals missing from `approvalHistory` as `legacy` records (`legacyRecord()`, as `approvePhase` seeds); for a snapshot-less
  approval whose fingerprint still matches (`fingerprintMatches`, a bugfix's `designFingerprint`), the artifact via
  `writeSnapshot()` (the next free `.history/<phase>@<n>.md`, never a renumber), stamped `seededAt`. Skips: `no-fingerprint`,
  `changed`, `missing`, `untracked` (a legacy bugfix design approval without `file`), `snapshot-missing`. Then
  `.specs/.gitignore` (`missingIgnoreLines()`, before any lock), the stamp, a roadmap refresh, the re-audit and UPGRADE.md
  (`isGeneratedOrAbsent`). **Idempotent:** UPGRADE.md has no date and is written only when something migrated
  (`migrations.changed: false` otherwise). CLI `dev-spec upgrade [--apply] [--json]` exits 1 on an error (no .specs/, a broken
  roadmap.json, a feature not migrated).

## The garden — `spec_doctor {all: true}` (1.43)
ONE read-only report of the whole project by priority (engine/garden.js, the lazy tier; `dev-spec doctor --all`; the user's
`/spec-garden` adds dev-guardian's local checkup — commands/spec-garden.md, `references/workflows.md` → The garden).
- **It reads the upgrade audit.** `auditFeature(projectDir, s, ctx)` (upgrade.js) → `{audit, next}`: spec_upgrade's entry for the
  feature (`upgradeFeature` is its `audit`, byte for byte) and the next_action result it computed on the way — doctor once per
  feature with ONE shared test-code walk (`ctx.scan`), never a traceability matrix. Then the project-scoped doctor checks once
  (`projectChecksReport()` — gates-and-approvals.md → Gates, the `project` field), `roadmapReport()` (the view; skipped while
  roadmap.json can't be read), the lessons (`lessonsBlock()` over `walkFeatureStates()`: archived folders too, never
  `metrics()`), `specVersionStatus()`, `guardianLauncherAudit(…, false)`, `guardianOffer()`, `fastCheckOffer()`. Archived features
  are counted, never audited.
- **Items.** `{tier, code, feature?, …facts, command?, file?}` — five tiers (`GARDEN_TIERS`), 19 stable codes in tier order
  (`GARDEN_CODES`; `code-language`, advice: an active feature and tech.md records no `_Code language:_` — `codeLanguageOf()`,
  scaffold.js, so the stub's slot is no answer — `/spec-adopt code-language`). A feature's `next` item is tiered by its step (`GARDEN_STEP_TIER` — every literal step code the engine
  assigns has its entry, a test reads them from the sources; an unknown step reads as blocked); a trust fact the step does not
  name gets its own item (`unverified`, `changed`, `drift`, `stale`), the step that names it none. A broken roadmap.json folds
  every feature's fix step into ONE `roadmap` item; a finished feature with nothing left has no item. next_action's result
  carries what the labels and commands need: `task` (implement / verify), `signOff` (the finished step's sign-off due), `role`
  (the role the PENDING phase's own /approve names — approve: the first missing, or the one that signs again; finished: the
  sign-off's; a fast-forward's is `fastForward.role`, `role` absent when only a later phase is governed) and, on a verify step,
  `runnable: false` (no runnable _Verify:_) / `held: true` (+port's held anchor: its plan change first, `/spec <f> tasks`) — the
  item copies both. A task with no runnable _Verify:_ (not held): `i18n.recordRunLine` — `done <f> <n> --cmd "<the command
  you ran>" --exit <its exit code>`, ONE writer for the item and next_action's recommendation in every language: as printed it
  refuses (`--exit` must be an integer; a shell reads `<` as a redirection) and records nothing, never a pre-filled passing
  run (1.43 fix 2). A task number two tasks share — in the WHOLE tasks.md, a turned-off track's tasks included, the set
  doctor's duplicate-tasks reads (tasks.js `sharedTaskNumbers(dir)` over `duplicateTaskNumbers`, the input — moved from
  garden.js in 1.44, ONE function the garden's items, +port's held note and its gate call; next_action's verify step keys
  its renumbering on the same function over the same bytes, `ctx.blocksAll` — 1.43 fix 3): the verify step carries `renumber`
  and `/spec <f> tasks`; the `unverified` item carries `renumber` (the shared numbers, under the renumbering text) and keeps
  every other task's reason under its own line — its command the first unique number's, `/spec <f> tasks` only when every
  unverified number is shared; no item prints `done <f> <n>` for a shared number (`done` reaches one copy: resolveTask — an
  active one first, the first open one). The first unique number's command follows ITS task's runnable fact (1.44): `done
  <f> <n> --run` when its block (the whole tasks.md) has a runnable `_Verify:_` (`noRunnableNumbers`: `taskMarkers` drops a
  `[slot]` — portSchedule's `runnable`, the verify step's and `done --run`'s commands read the same), else the run made by hand,
  `i18n.recordRunLine` (next_action's writer — `done <f> <n> --run` refused it as printed, "no runnable _Verify:_": a dead end);
  such an entry is a copy carrying `runnable: false` — a UNIQUE number only (a shared number's copies may differ: "some copy is
  manual" is no fact of the entry, and its line is the renumbering) — and the audit's own entries are never mutated. The label
  files those under `garden.what.noRunnableList` ("write each one's command first … or record the run you made"), the runnable
  ones under the upgrade audit's `done <f> <n> --run` text, the group of the task the command names first, the shared ones
  last. A +port anchor without a runnable `_Verify:_` in the list gets the run made by hand like any manual task: that run
  clears the trust fact, never the fence (the `next` item names the plan change once the fence holds). +port's held anchor
  answers before the verify step (tasksStep), and since 1.44 with the renumbering too when its number is shared
  (port.js `heldNote` — tasks-and-evidence.md → Duplicates and renumbering), so the garden and next_action agree there.
  Each command is next_action's own: the test's
  command differential holds it CONTAINED in the recommendation with a boundary (never followed by more of the word or by a
  flag) — prose may follow, so it cannot see a dropped trailing word —, and its exact pins hold the WHOLE line, one per step
  shape the fixtures reach; four on purpose (fill, a fix with a refused gate, the held plan change, a spike). `prune` carries
  `commands`, one `/spec-review <f> prune` per named feature (the user picks; a finished one reopens) and no `command` — the
  CLI report prints the first five (`PRUNE_LINES`) and names the rest, "N more: <features>" (1.43 fix 3); its label carries
  the COUNT (`garden.what.prune(n)`, 1.44), so each feature is named once;
  `test-value`'s is the steering check's `/spec-setup`. `guardian` = `{installed, gate, status?, dashboard?}` — dev-guardian's
  runnable `status --project .` / `dashboard --project .` lines (read-only, no network), from the CLI the engine found. A
  `.specs` that is no folder answers as no .specs/.
- **Order and bound.** Tier → code → the feature's audit status (executing · complete · finished · planning · not-started) →
  slug; `tiers` counts every item; `GARDEN_ITEMS_MAX` (120) cuts only the feature doctor items, then the next-tier next items,
  from the bottom — never a trust / blocked / project item — and `more` says what (count, `byCode`, `features`); the bound is
  an engine option for the tests (`garden(dir, {max})`), never an argument. `doFirst`: the first five outside advice. `kinds`:
  each present code's `why` in the PROJECT language; the CLI's report is `gardenLines(r)` (the result carries no line).
- **A report, never a gate:** it writes nothing (the harness snapshots .specs/ around it, readOnlyHint), the CLI exits 0 once
  it is printed (1 without .specs/). Cost: linear, ≈ the upgrade audit's (≈ 0.1–0.2 s per active feature on real specs).

## Decisions and spikes
- **`decisions.md`** (committed; `.execution/` is scratch): a localized header, then entries `## D-<n> — <title>` with the
  markers `_Kind: decision | discovery | lesson_` (a lesson: below), `_Date:_` and the optional `_Affects:_` / `_Supersedes: D-m_`, then **Context** /
  **Decision** (or **Discovery**) / **Consequences** (localized; any EN/PT/ES label read). IDs and markers are English-stable,
  read only between the heading and the first label; HTML comments and fenced code never hold an entry.
- **`spec_decide`** appends under the feature lock after the highest D-n, the existing bytes untouched (BOM, CRLF kept); title ≤
  200, texts ≤ 20 000 characters.
- **`appendSpecText()` (decisions.js) is THE append of every spec writer** (spec_decide, spec_add_track,
  `restoreCoveredSections`, the importer): a code fence left open at the end is closed first, else the addition lands inside it,
  reads as missing and is written again. `appendTasks` (tasks.js) inserts inside a phase instead. "Open at the end" is the
  gate's reading: the fence pass, `decisionLog` and `decisionTargets` read comments through `blankHtmlComments`, built on
  `commentLines` (1.43 B5 — markdown-and-trace.md → Fences, code blocks and HTML comments), so a ``` inside a closed comment
  is an open fence to all of them and a `<!--` in a fenced example is text. **Limits (stated, not fixed):** (1) a base ending
  in an UNCLOSED `<!--` followed by an addition that holds its own `<!-- … -->` — the addition's `-->` closes the old opener
  and hides what lies between; no closer fixes it without touching the user's bytes (a `-->` of ours hides their text after
  the opener — the gate gets quieter; escaping our block's comments shows template guidance as text). (2) A decisions.md
  hand-edited into those shapes BEFORE 1.43 (a ``` inside a closed comment, a fenced `<!-- …` before a real comment, with
  entries after it) reads its later entries as code now — the gate's readers already did — so the next spec_decide may
  reuse a number. There is no allocation guard on purpose: a fence-blind scan for `## D-n` headings would take a fenced
  `## D-999999` example, allocate D-1000000 — past `RE_DECISION_HEAD_START`'s `\d{1,6}`, which reads it as nothing — and
  reissue it forever. (3) A comment opened after text on its line and closed right before a fence marker (`See the example
  <!-- old` / `-->```js` / `code`): the gate's `stripHtmlComments` JOINS the opener's line with the closer's (`See the example
  ```js` — no fence) while `blankHtmlComments` projects line for line (a ```js at the margin — an open fence), so the append
  adds a closer the gate reads as an OPENER and the addition (a question, a track section) is hidden from clarify, doctor and
  the design gate. Older than 1.43 (1.42 reads it the same way); no real spec file in this shape (R1-DSDBL-01: 11,438 read); a
  fix would teach the projection the join — a new mechanism, not built. Its same-line twin (1.44): the comment opened at the
  margin (`<!-- old` / `-->```js`, or a one-line `<!-- x -->` with the ticks right after it) — the gate's readers and the
  projection agree (a fence), only `commentLines` reads none after the `-->`, so the closer the append adds is an opener to
  the placeholder scan alone and the addition's placeholders go unasked there. 0 of 23,071 real spec files hold either
  shape; 05-markdown-readers' B5 row pins both by name.
- **`_Affects:_`** must name an AC, a planned T-ID, an EC/NFR/SC ID or a design heading (bug.md for a bugfix, spike.md for a
  spike) — else `unknownAffects`, nothing written. A heading holding "," / ";" ("Decisions, reuse & risks") is split OUTSIDE
  backtick spans (`affectPieces()`, `splitRefs()`), written `quoted` (`quoteRef`), and a piece naming nothing joins the next ones
  (≤ `AFFECTS_JOIN_MAX`) — `affectsRefs()` for spec_decide, `entryRefs()` for a logged entry.
- **`_Supersedes:_ D-n`** names existing entries; a superseded entry is retired (skipped by the brief and
  `decision-affects-approved`, marked in the catalog).
- **Readers:** the brief (bounded), finish's merge summary, spec_export and the catalog, trace_check (`phantomAffects`, warnings),
  doctor (`decision-affects`; `decision-affects-approved` for a decision recorded AFTER the approval it names), the ADR export
  (`exportAdr`: ADR number = D-number, so the log never renumbers — templates-imports-exports.md → Exports and planning).
- **The lesson kind (1.41)** — why a confirmed review finding happened, as the agent that wrote the code gave it (the loop:
  references/subagent-execution.md → 7b). `spec_decide {kind: "lesson", cause, target?}` (CLI `decide <f> --kind lesson --cause
  <code> [--target <path>]`): `cause` one of `LESSON_CAUSES` (`guidance-missing` · `guidance-wrong` · `example-copied` ·
  `tool-friction` · `model-error` — an enum in the schema since 1.63, the refusal lists them: `causeRequired`, `badCause`); `cause` /
  `target` on another kind → `lessonOnly`; `target` decided on its TEXT (`lessonTarget`: backticks dropped, a control character
  or a line terminator — U+2028 / U+2029 too, `RE_LINE_TERMINATOR`: the marker reader ends the line there — none, then
  quality.js `projectPath` — `badTarget`) and, for `guidance-wrong` / `example-copied` (`LESSON_TARGET_THERE`: the
  wrong line, the copied file exist by definition), `onDisk` (`targetGone`) — stored as its project path, a root-level name with
  no `/` and no `.` in its `./` form (`lessonTargetForm`: `./Makefile` — the result's `target` is what the file holds, and
  every reader shows it so: finish's `lessons`, the brief, the merge summary, the retro, `repeated`). The entry: markers
  Kind · Date · `_Cause:_` · `_Target:_` · Affects · Supersedes, the paragraph labelled **Lesson** / **Lição** / **Lección**
  (`labels.lesson`). The reader takes `_Cause:_` / `_Target:_` (`RE_LESSON_MARKER_HEAD`) and the label (`RE_LESSON_LABEL`)
  ONLY inside an entry whose `_Kind: lesson_` came first — a decision's `**Lesson:**` paragraph or `_Cause:_` line stays its
  text, as 1.40 read it; `safeSpecText(s, lesson)` escapes them only in a lesson's own text. A later entry's `_Supersedes:_`
  CLOSES a lesson. **Who reads it:** `lessonView` (finish's `lessons` {open, closed, unread} + ONE warning — the last, never a
  blocker, ending with the closing call that runs: `spec_decide {name, title, decision, supersedes}` with placeholders and the
  `decide … --supersedes` CLI line), `briefLessons` (the brief's Lessons part: open ones, newest first, `BRIEF_LESSONS_MAX` 5 within
  `BRIEF_LESSONS_CHARS` 1,200), `lessonCounts` / `projectLessons` (spec_metrics — below), the retro (one amendments line each).
  **Who leaves it out:** briefDecisions (never quoted twice), `decision-affects-approved` (a lesson changes nothing the spec
  says), the ADR export (`excluded` reason `lesson`) and the catalog (`catalogDecisions`' `count` is the items it lists — every
  entry before 1.41) — and both leave out a decision whose `_Supersedes:_` are
  all lessons (`lessonCloses`: the finish batch's closing entry, reason `lesson-close`); one superseding a lesson AND a
  decision is a decision. The merge summary keeps every entry (a lesson's cause → target in its meta, a closed one struck
  through). A hand-written cause outside the codes is `unread`: listed, never counted under a cause.
- **spec_metrics' lessons (1.41).** A feature's `lessons` {total, open, byCause (`LESSON_CAUSES` order, read causes only),
  unread} only when it has one. The project's comes from the metrics blocks' ONE walk (`lessonsBlock` → `projectLessons`; finish.js
  `metricsBlocks` → metric.js `walkFeatureStates` — tasks-and-evidence.md → spec_metrics' ONE walk) over every folder,
  ACTIVE and ARCHIVED (`featureDirs`; at most `LESSON_FEATURES_MAX` 1,000 read, `truncated` the rest): + `unread` [{feature, id,
  archived?}] and `repeated` [{cause, target, features, lessons}] — one (cause, target) in two features or more, the target
  as its project path (`./x` = `x`, the group showing a root-level name in its `./` form; a bare word a hand edit wrote —
  `none`, `Makefile` — is no path: a doubt, never grouped; case-folded where the file system folds case) and only OUTSIDE
  `.specs/` (tested folded too: a steering file is every rule's home — "money → tech.md" and "logging → tech.md" are two
  lessons); no target never repeats. A folder the walk reads keeps its `view`: the walk runs BEFORE the features' own
  metrics and `viewOf(dir)` hands an active folder's to
  that feature's (`featureMetrics(…, lv)`), one read of each decisions.md — a COUNT (12-lifecycle-lessons: lessons in an active
  and an archived feature make exactly the fs calls of a twin without them, each decisions.md read once, cached or not).
  **No state key:** the entry is the record (why: conventions.md → History, Merging the spec state, 1.41.0).
- **Spike kind** (`kind: "spike"`, `question`, `timebox` `YYYY-MM-DD` | `3d`): spike.md (Question · Timebox · Options considered ·
  Evidence · Decision + `_Outcome: go | no-go | pivot_` · Follow-up; `SPIKE_SYN`; `_Outcome:_` also reads PT/ES and yes/no) +
  investigation tasks; core-only, no gates (`gateWalk`, `pendingGateList`, `chainArtifacts` empty; approve takes only the
  execution sign-off; add_track refuses it). `spikeDoctor`: the decision FAILs until written with prose (the `_Outcome:_` line
  alone is no rationale); the timebox warns once past. next_action: investigate → decide → go (spec the real feature from it,
  archive the spike) · no-go (archive) · pivot (a new spike). finish: decided + every task ticked, no suite / evidence gates.
  detectPhase: requirements → tasks-ready → executing → complete. Roadmap (🔬, timebox attention), catalog, export and resources
  know it; the changelog never lists one; prototype code lives outside `.specs/`.

## Forecasts and cross-feature overlap
- **Sizes:** `_Size: XS|S|M|L|XL_` (English-stable, never in fenced code) = 1/2/3/5/8 points (`SIZE_POINTS`); an unsized task
  counts as its feature's median sized task, else M.
- **Ticks:** `completeTask` (tasks.js) records `ticks[n]` = ISO in its one `.state.json` write BEFORE the tick (a non-object
  `ticks` is left alone). No tick time → the first passing evidence run, else the record's time (`taskCompletedAt`); a box
  ticked by hand never counts.
- **Velocity** = points per WORKING day (Mon–Fri, LOCAL days — conventions.md → Calendar dates) over the last
  `FORECAST_WINDOW_DAYS` (28), from the window's first completion through today; per feature once it has `FORECAST_MIN_TASKS` (3)
  completions. The project rate counts ARCHIVED features' completions (`archivedCompletions()`; an archived folder whose mtime
  predates the window is skipped unread, unless `opts.now` is fixed).
- **ETA** = open points ÷ velocity, in working days from today or from the day after each unfinished dependency's ETA,
  ±`FORECAST_SPREAD` (25%). None → `eta: null` + a stable `reason` (`not-enough-data` · `no-tasks` · `dependency` · `cycle` ·
  `done`). Pure reads of tasks.md + .state.json.
- **Every dependency cycle:** `findCycles()` (state.js, iterative Tarjan) → roadmap()'s `cycles` (one path each; `cycle` = the
  first), one ROADMAP line each, the CLI's extras in `roadmapTailLines`; `forecastData()` gives every member reason `cycle`.
  `findCycle` stays the refusal's check (depend, restore).
- **A dependency done but not signed off** is phase `complete` (detectPhase): its dependents are unblocked (a test pins it).
- **Overlaps** (`featureOverlaps()`): ACTIVE features whose OPEN tasks plan the same files (`implementsKey`; folders and globs
  cover what they hold), or a file a FINISHED feature's baseline holds — never between features ordered by a dependency
  (transitively) or one superseding the other. Bounded (`OVERLAP_MAX_KEYS` 500, `OVERLAP_MAX_GLOB_CHECKS`, `OVERLAP_MAX_PAIRS`
  50), text reads only — SessionStart runs it; doctor warns `cross-feature-overlap`.
- **The walk's cost:** doctor runs `featureOverlaps(…, {only})` only when an OPEN task has an `_Implements:_`; without a feature
  list it reads `overlapFeatures()` (name, complete or not — `spikePhase` for a spike —, dependsOn), never detectPhase's planning
  chain (mcp/tests/12-lifecycle-write-gate.js "I-I3"). No cache across calls (Roadmap files).

## Roadmap files and dependencies
- **Generated roadmap files carry the `AUTO-GENERATED by dev-spec` marker (EN/PT/ES, `RE_AUTOGEN`)**: `writeRoadmapMd/Html`
  never overwrite a file without it (the hooks run in every project); `spec_roadmap` reports a refused ROADMAP.md as an error.
  `SPECS.md`, `UPGRADE.md`, `RELEASE-NOTES.md` and `.specs/exports/*` share the family (`isGeneratedOrAbsent()`). The chrome
  language is `meta.roadmapLang`, else `meta.lang` (only `spec_init` sets it).
- **Roadmap files are generated, never hand-edited:** `ROADMAP.md` by default (Mermaid); `ROADMAP.html` opt-in (`html:true`),
  self-contained and **offline** — no external URL (a test asserts it). `roadmapData()` computes, `renderRoadmapMd` /
  `renderRoadmapHtml` render; `maybeRefreshRoadmap` (every mutator) rewrites MD + an existing HTML + an existing SPECS.md,
  best-effort.
- **A broken roadmap.json** (`roadmapError()`) is read as its sanitized copy and never rendered: `writeRoadmapFile()` refuses
  (`broken: true`, `err.roadmapNotWritten`), keeping the last good file; `roadmapReport {write}` is an error (CLI exit 1), its
  view a warning (`err.roadmapViewPartial`).
- **`spec_roadmap_edit {kind: "depend"}`**: `dependsOn` REPLACES the list (`[]` / `--clear`), `add` / `remove` edit it, `name`
  alone is a read; every dependency must exist.
- **The row cache:** `roadmapRow()` results are cached in process (`ROW_CACHE`, ≤ 500 — for the MCP server), keyed on every
  input's stats (each feature-folder entry's size, mtime, ctime, inode — `.execution/`, the lock and temp files skipped —,
  roadmap.json, steering / templates / tracks) plus the row's `f` and overlaps — a row that reads a new input must add it to the
  key. git's racy rule: a stamp within `ROW_OPTS.racyMs` (3 s) of now is never trusted; a date-dependent row (a spike, a waiver)
  is never stored. `taskMarkerSpans` (frozen, shared) and `taskMarkers` (copies) are memoized. mcp/tests/08-tasks.js compares
  cached and fresh output byte for byte.
- **No file content is cached across calls**, on purpose: `withReadCache` reads each file once per call (~1 ms an open on
  Windows), and a cross-call cache would serve a same-tick, same-size rewrite stale — the files approvals fingerprint.
- **A hand edit refreshes them ONCE A TURN.** The PostToolUse save hook only lints and stamps
  `.specs/.execution/roadmap-stale` (`markRoadmapStale()`, git-ignored with `.execution/`; a save of `ROADMAP.*` or the root
  SPECS.md / UPGRADE.md stamps nothing). `refreshStaleRoadmap()` runs at the **Stop / SubagentStop hook** (AFTER the gate, unless
  it sends the turn back — 1.42 perf-3: the refresh no longer delays a block; that turn's next stop carries `stop_hook_active`, is
  never sent back and refreshes; a gate that throws refreshes too; the engine loaded only for a stamped project), **SessionStart**,
  **every engine mutation** (the stamp cleared first — a save meanwhile stamps again) and the **pre-commit check**
  (hooks/precommit-check.js, which re-adds a STAGED generated file). mcp/tests/10-guards-guard-downs.js ("I-I1") covers each,
  10-guards-stop-gate.js ("perf-3") the block that keeps the stamp.
- **The lag is safe:** at most one turn, and nothing decides from these files — approvals fingerprint a feature's own artifacts
  (`textFingerprint`), every verdict computes from the specs, and the project probe (mcp/lib/probe.js `isDevSpecProject`) reads
  only ROADMAP.md's marker. The `specs://roadmap` / `specs://catalog` resources serve `staleGeneratedText()` while stamped. Still
  stale: a commit inside the turn without the pre-commit check, a stamp in a project the session never stops in, and — a known
  limit — a refresh killed mid-way (the hook's timeout, a headless session's teardown): `maybeRefreshRoadmap` clears the stamp
  FIRST, so ROADMAP.md stays stale with no stamp until the next mutation or save.
- **The backlog:** `roadmap.json` `backlog: [{name,note}]`, one line each (`flatText()`); `spec_create`, restore and a rename
  onto the name drop the item — and return it with its note, `removedFromBacklog: [{name, note}]` (1.30); a NEW feature created
  from it keeps the note as an HTML comment under its first artifact's title (`backlogNoteInto`: bug.md, requirements.md,
  change.md or the spike's file — `<!-- From the backlog (<name>): <note> -->`, inert; `backlogNote` names the file), so a
  guardian-improve seed's current → target metrics reach the spec. Adding a name already there APPENDS the note (` · `), never
  replaces it: two candidates filed under one name must both survive (1.19 R review 5); a tool that re-measures one item
  replaces its note by `rm`, then `add` — dev-guardian's guardian-improve does (review 8 C9 — the append note says how).
  An ACTIVE feature's name is refused (`backlogIsFeature`). `remove` is a documented alias of `rm`
  on both surfaces — the engine and the `spec_roadmap_edit {kind: "backlog"}` enum (and the legacy `spec_backlog`) accept it
  (`BACKLOG_ACTIONS`).
- **What reaches ROADMAP.* from roadmap.json:** `dependsOn` is only shape-checked. Mermaid edges join EXISTING features only,
  ids prefixed (`mid()` → `f_<slug>`: `end`, `graph`, `subgraph` are keywords), labels without a raw quote (`mlabel`); elsewhere
  `depShown()`. A dependency no active feature answers to is a "Needs attention" line (`depend.roadmapStale`, with the `depend`
  command that resets the list) — still unmet. The next task is read through `readContained` (a linked tasks.md reads as
  absent); every display cut goes through `cutText()` (never half a surrogate pair). `spec_import` refreshes once, after its
  files (`createFeature` with `refresh: false`).

## Reverts after a finish (1.45)
spec_metrics' `reverts` (engine/metric.js `revertsBlock`, on the metrics blocks' ONE walk; a finished feature's own scope:
`featureReverts`). The engine runs no git: the CLI's `metrics` hands `git` (cli/git.js `revertFacts` → `{log, show, stateFiles}` |
null — operations.js `internal: {cli: ["git"]}`); over MCP the answer is `reverts: null` + `revertsNote` (the runnable CLI line), the
`log` precedent (the CLI reads git where MCP can't). Keyed on inputs, never a name match (batuta's `Revert … <slug>` subject match
hits `api` in "fix the api timeout"):
- **A revert** = a commit of HEAD's history whose message holds git's own `This reverts commit <7–64 hex>` at a line start —
  written by git's sequencer untranslated (no `_()`; this machine's git has no catalogs, so that rests on the source). The log is
  ONE call, memoized: `LOG_ARGS` (the `log` command's list, moved to cli/git.js) + `-F --grep=This reverts commit ` + `HEAD` — git's
  grep is the superset, the engine's line rule decides (a hand-typed `Revert …` subject is none). Read by THE one git-log reader,
  `parseGitLog` (its 5,000 commits).
- **α — a finish taken away (the rate).** For each revert R and each feature state file it changed (`featureOfStatePath`: the
  layout's two levels with isFeatureFolder's own name rule, `featureNameRule` — factored, never copied; steering never, templates /
  exports / tracks holding a state yes): the identities (createdAt, else the slug) whose state holds `finished` at `R^1`, minus those
  holding it among R's state files at R (`show` = `cat-file blob <rev>:./<rel>`). A rename, an archive, a restore keep their
  createdAt: not taken; a planning-only revert has no finish to take; a reverted re-finish (a change request) keeps the older
  finish: not taken (stated). Each identity counts ONCE (the newest revert named); one finished in the tree now is marked
  `finishedAgain` — a `Reapply`, a redo — and stays in the count (the design excluded it: a delivered-then-pulled feature vanished
  from the rate — a reading that hides an event needs the user's choice).
- **The denominator** = the walk's finished identities whose `.state.json` git tracks at HEAD (`stateFiles`: one `ls-files -z` with
  two `:(glob)` pathspecs, relative to the project) ∪ the taken ones (from history — the revert's own diff saw their state). A team
  that ignores `.specs/*/.state.json` can never have a finish taken away: no tracked state and none taken → `rate: null`, `reason:
  "no-state"`, "no data", never "0 of N". (The design's `ls-files --error-unmatch -- .specs` read HEAD after the event: the only
  feature reverted read "no data", and an ignored state with a tracked steering read "0 of 1" — CRITIQUE-TRUST c5 / c6.)
- **β — still finished, a revert after it changed its files.** `revertsTouching(reverts, finished.at, files)` — ONE predicate: the
  reverts whose author date (the medium format's `Date:`) is after `finished.at` and whose paths meet the feature's baseline keys
  (`FOLD_CASE`). Listed per feature (project `touched` [{feature, archived, reverts, files}], a feature's own `reverts.touched`),
  never counted: another feature's revert of a shared file is still a true line. No cancellation — a Revert and its `Reapply` are two
  lines (git names the second itself).
- **Bounds and limits, said where they bite:** `REVERT_SHOWS` 100 `show` calls (two per state file: 50 files) — a cost bar, not a
  security read; past it `truncated` (the files not read) and the rate reads "at least" (so does parseGitLog's cap); a shallow clone
  (`<commonDir>/shallow`, gitShallow — files only) says its older reverts are unread; only HEAD's history (the ref is named:
  `gitRepoFacts().current`, else HEAD); a hand-made undo carries no git line (the drift item still shows it); a code-only revert
  is β, never α (an ancestry read is backlog, C1); a cherry-picked revert keeping an older author date may be missed; a revert
  that reaches the branch through a SQUASH merge is not read — git's squash message carries its line indented, and an indented
  line has its own namesake (a squashed feature branch holding a work-in-progress revert); with no other finished feature
  that project reads "no data", which is why the no-state line names both halves ("no finished feature's .state.json is
  committed and no revert read took a finish away", R1-TRUST-01).
- **Both surfaces where nothing can be read.** No repository by its files (`gitDirsOf`) → `reverts: null` + the no-repository note
  on MCP AND the CLI (the 02-mcp-server-tools parity row holds there, git never asked); the CLI with git failing (`revertFacts`
  null, `log()` / `stateFiles()` null) → null + the git note — a repository with no commit yet too (`git log HEAD` fails on an
  unborn HEAD: there is no history to read; R1-TRUST-04, stated). In a repository the CLI's `--json` carries what MCP can't read.
- **The CLI lines** (`revertsLines`): the rate on the ref, the features taken away (the finished-again mark), the still-finished ones
  a later revert changed, the truncated / shallow notes — before the measured lines, which stay the last; a feature's: its touched
  reverts or the none line. The retro (`metrics <f> --write`) never reads `reverts`: the same bytes with or without git
  (cli/tests/12-lifecycle-reverts.js). The garden (`doctor --all`) does not read git: a revert of a finished feature's code is its
  drift item there, on both surfaces (T3b, cut: one call must not answer twice).
- **Cost** (Windows 11, git 2.56): the one log on 1,658 commits ≈ 160–180 ms; 5,000 commits 88 ms, 50,000 504 ms (the grep costs
  the walk); `rev-parse` once per `metrics`; `show` ~40 ms each, 0–2 per state file a revert touched; MCP 0. Tests count calls
  (mcp/tests/12-lifecycle-reverts.js's fake git), never a time.

## History
How the rules above came to be, section by section — grep a release (`1.21.1`) or a finding id (`M8`, `r6 B3`) here.

### Decisions (1.63, measured in use)
- 86 of 1,283 `spec_decide` calls in 21 days were refused, each one made again: 32 for a title of 201–277 characters
  (`DECISION_TITLE_MAX` 200 → 300; over 1,926 real titles the longest is 277), 40 for a sentence in `cause` or a `cause` on a decision
  — the schema said only "string". It now lists `LESSON_CAUSES` and says the two fields are a lesson's.

### Catalog, drift, restore
- **1.13** — `SPECS.md` became a generated catalog guarded like the roadmap; `_Supersedes:_`; the finish drift baseline and
  `spec_drift`; archive → restore through the archive record. Fixes of the release: a stale baseline still hashes its recorded
  files (a new file under an implemented folder made another file's drift vanish, and the re-finish accepted it); the catalog's
  `finished` matches next_action / finish (`baselineFiles` skips the realpath check for recorded files); drift never walks an
  archived feature, its stale line says restore first and a not-found archived name says so; archive names the dependents it
  unblocks. A feature approved before 1.13 has no requirements snapshot, so all its `_Supersedes:_` declarations are trusted. The
  section also held Guard mode (now claude-code-integration.md) and Scoped steering (templates-imports-exports.md).
- **1.14** — an edge to a feature archived too goes to that feature's archive record, so restore brings it back in either order
  (it was dropped as "gone" for good).
- **1.15** — only a SHIPPED declaring feature retires the older AC (`featureShipped()`); a draft's declaration became
  `supersedePending`, and `shippedSupersedeKeys()` keeps a change request's declaration pending until the feature ships again.
- **1.22 review** — `fileHash()` read whole files with `readFileSync().toString("latin1")`, which returned null at 512 MiB (recorded
  "missing", then "unchanged" forever) and held every file twice in memory; it reads 1 MiB pieces now, with the old digests
  (the test checks pieces of 1–64 bytes against the old function).
- **1.23 review 5** — one slug active AND archived: each refusal advised the other's refused step ("archive it", "Remove it there
  first", with no command for either); both now name the rename, and a rename onto an archived slug is refused, so rename no
  longer makes that state. `spec_create` of an archived twin says so (`archivedTwin`).
- **1.24 r6** — an archive into a `.specs/_archive/` that was a link moved the whole feature there, and restore pulled any folder
  the link's target held into .specs/; both refused by the write gate since.
- **1.31** — a drift asked the user to decide (spec wrong · code wrong · harmless) from hashes that only say a file changed:
  next_action's `drift` step (`next.drifted`) and the upgrade audit's drift line (`upgrade.item.drift`) now name
  `/spec-review <f> converge`, which reads the code AC by AC from the drifted files (from google/elephant-goldfish-model's
  semantic drift report).
- **1.41.0** — `finished.metrics`: the drift baseline also carries the finish's METRIC readings, the reference of the next feature's
  comparison. No project baseline file nor roadmap key (every finish would write one: parallel branches conflict where the merge
  driver isn't installed) — the reference is "the latest other finish", read across the folders. "A retired AC
  (`supersededByIndex().live`) needs no planned test" in trace: built in review 1, reverted in review 2 (an AC id is keyed by
  folder + id, so a namesake feature or a reused id was accepted silently); the retired-AC pruning was cut to the backlog
  (markdown-and-trace.md → History → Readers, 1.41.0).

### A feature's own git branch
- **1.25** — `create --branch` / `spec_create {branch}`: the record, the name rules, the engine reading the repository as files,
  the CLI's switch and exit 1, the readers and the merge rule. A feature without a branch kept the 1.24 state byte for byte.
- **1.25.1 review 7** — `spec_log` / `log -` read the whole text they were given, so "the same result as `dev-spec log --json`"
  did not hold; `taskCommits` now cuts a handed-in log at the recorded commit.
- **1.27** — the CLI became one command table (cli/main.js, cli/commands.js, cli/run.js) with one git runner, cli/git.js `gitRun`;
  the branch facts are its `branchFacts`. `createFeature` takes an options object (git's facts are `opts.git`).
- **1.33** — a new reader: `finish --run` takes the recorded `base` (else `commit`) as dev-guardian's diff base.
- **1.45** — the base the checks ran on (batuta's "integrate with today's base", the cut form): `featureBase` beside
  guardianDiffBase (two rules over the one reader, the parity pinned), `gitRefSha` generalizing `gitHeadsSha` to refs/remotes, and
  `gitRepoFacts` returning the common dir. The designed trial worktree (`finish --run --trial`) was deferred on evidence (no
  ignored files → false fails, an editable install → false passes; a per-project preparation config to reopen it), and so were
  `unchecked` for MCP-reported runs (a warning its own remedy could not clear), the upstream-ahead note, the `merged` status and
  following a symbolic branch ref.
- **1.46 (TLB)** — the three come back on new evidence: the base's upstream ahead (BASE-U; tasks-and-evidence.md → The base the
  checks ran on), the `merged` status as `same-tree` (the tree property, never 1.45's predicate, whose namesake — uncommitted work
  at main's old commit — still reads behind; renamed because guardianDiffBase's `merged` is true in the complementary case), and
  gitRefSha following symrefs (a rename transition — `main` a symref to a real `master` — read no `moved`).

### Upgrade
- **1.12** — a bugfix's design approval recorded no `file`; the migrations skip it as `untracked`.
- **1.13** — `meta.specVersion`, the SessionStart notice and `spec_upgrade` (the read-only audit, the safe migrations,
  UPGRADE.md).
- **1.22 review 2** — doctor's `ears` / `traceability` started failing a feature approved before 1.22 with bare `AC-1`, `AC-2`
  criteria; the audit lists them (`bareAcIds`) with the renumber item.
- **1.28** — the m / l Reuse & Integration gate: a design approved before it is listed (`designReuseDue`, attention
  `design-reuse`), never failed or migrated. **1.22 review 3** — a change has no tasks.md / test-plan.md:
  the item names its tasks' `_Requirements:_` in change.md.
- **1.29** — the dev-guardian offer (`guardianOffer`): the audit's first project-level item.
- **1.30** — the gate's launcher (`guardianLauncher`): 1.30's launcher differs from 1.29's, which the gate would refuse until
  rewritten — the audit says so and `apply` writes it (finish --run also replaces a known earlier version's itself).

### The garden
- **1.43 (GARDEN)** — one global check, built on what exists: the upgrade audit (`auditFeature` split out of
  `upgradeFeature`, spec_upgrade byte-identical on 16 projects against 1.42), next_action's own step and command per
  feature, and the registry's `project` field (gates-and-approvals.md → Gates) instead of a second list of project checks.
  The critique's "16 codes" was a miscount of its own list: 18 shipped (INT's made 19). next_action gained `signOff`:
  reading the state in the garden would have been a second reader of the finished step's rule. `steering-file` /
  `test-value` key on present AND readable — a FOLDER named testing-standards.md gave no item at all (the mutation pass's
  one survivor). Cut: G5's `prunable` (the ruling read at feature level: one item names the +tdd features ready, the prune
  reviewer runs only on the ones the user picks) and G7 (the classifier re-run, METRIC regressions, the dg router row).
  dev-guardian's part is the command's, never the engine's, and local by default (the owner's ruling). A command of its own,
  not `/spec-doctor --all`: the fold would load the garden's protocol into every per-feature doctor run.
- **1.43 (INT)** — the 19th code, `code-language`: `codeLanguageOf()`'s null, never a marker test of its own (the stub's slot
  is no answer). Fix round 1: active features only (R1-MERGE-03 — archived ones are history, the next spec_create asks
  anyway); a tech.md whose only template line left is the slot gives two items, one command clears both (R1-MERGE-01).
- **1.43 fix round 1** — next_action gained `role` / `runnable` / `held` (a governed phase's `--role`, a verify step with no
  runnable `_Verify:_`, +port's held anchor), which the items copy; the "verbatim command" claim was scoped to what the
  differential holds (contained in the recommendation, with a boundary); the cap's `more` names what it hides by code and
  feature (GPROSE-03); `guardian.status` — dev-guardian's read-only CLI line —; a `.specs` that is no folder answers as no
  .specs/; the command names only dev-guardian's local reads outside its one offer (GPROSE-01 … -09).
- **1.43 fix round 2** — R1-XPLUG-01 (HIGH): "not a .NET or Go project" was decided with `detect_stack`, whose triggers are
  not scan_sast's, so a cloned repo's MSBuild target could run under a command that promised local: scan_sast left the
  default and became its own offered item (copying its triggers into the prose would be a second reader of dev-guardian's
  rule). R1-XPLUG-02 / -03: `/guardian-status` left the command (its fallback calls risk_score → CISA KEV / FIRST EPSS);
  "all of them" points at `guardian://findings/by-severity/…` or the `dashboard --project .` line. R2-GARDEN-01 (HIGH, fix
  1's): the non-runnable verify item printed `--exit 0`, a pre-filled passing run — `recordRunLine`, ONE writer for the item
  and next_action, refuses as printed. R2-GARDEN-02: the differential cannot hold whole lines from prose, so exact pins per
  step shape beside it. R2-GARDEN-03: the dev-guardian guard denies by pattern, not by three spellings. R2-GARDEN-04: a task
  number two active tasks share names the renumbering (`duplicateTaskNumbers`, the input). R2-GARDEN-07: one prune line per
  feature.
- **1.43 fix round 3** — R3-GARDEN-01 (fix 2's): the `unverified` item became `/spec <f> tasks` WHOLE once any of its numbers
  was shared, so a unique task's failing run and its `done <f> <n> --run` line left the report (the ruling was "no `done` line
  for THAT number"): the shared numbers go under the renumbering text, every other task keeps its reason and `done` line, the
  command is the first unique number's. R3-GARDEN-05: the shared numbers were the ACTIVE tasks' while `done` (resolveTask) and
  doctor's duplicate-tasks read the whole tasks.md — a turned-off track's open "2." beside a core "2." got `done <f> 2 --run`;
  the garden and next_action's verify step read the whole file (`ctx.blocksAll`), never quieter (the active blocks are a
  subset; 475 real tasks files repeat no number in either view). R3-GARDEN-04: fix 2's "the renumbering next_action names
  holds on every shape" held on the verify step only — +port's held anchor answers first (`naHeld`), so next_action loops on
  a held anchor with a shared number ("Task n waits for task n") while the garden names the renumbering: stated, backlog, as
  is resolveTask's first open copy (older). R3-GARDEN-08: the prune line named every ready feature twice (a 71-feature
  project's: 2,299 → 5,687 characters) — the CLI prints five lines (`PRUNE_LINES`), then "N more: <features>"; `commands`
  keeps them all. The command's prose: the age the source clause gives is said to be dev-guardian's newest scan of any kind
  (health_status's last scan), never the age of the scans the findings were read from (R3-GARDEN-03); Go's toolchain
  download and cgo compile named, as dev-guardian's SECURITY.md lists them (-07); the dev-guardian guard runs over
  workflows.md → The garden and the /spec-garden rows of workflows.md / tooling-reference.md too (the protocol the command
  defers to could take a networked default back with every test green — R3-GARDEN-02), in any case, hyphenated, a bare
  skill name, a quoted subcommand (-06) — it denies the spellings it lists, never "any".
- **1.44 (GLEFT)** — the 1.43 leftovers. The `unverified` item of a task with no runnable `_Verify:_` named `done <f> <n>
  --run`, which refuses "no runnable _Verify:_" (fix 3 keyed the command on the number only): the run made by hand
  (`recordRunLine`), `runnable: false` on unique numbers only (the design dropped that condition; the critique kept it — a
  false fact under the field the `next` item uses for "what `done --run` would run"), the label's own group, the commanded
  one first. R3-GARDEN-04's stated limit closed: ONE held-note writer (port.js `heldNote`) names the renumbering for a shared
  anchor — and so does the fence's refusal (`gates.portHeldShared`) —, the garden's `sharedTaskNumbers` moved to tasks.js so
  every site calls one function. resolveTask's first open copy closed too: an active copy first (tasks-and-evidence.md →
  Tasks: ONE scanner). The prune label is the count (each feature named once — a 69-feature project's line 4,417 → 2,373
  characters on the real corpus). Cut: the tick's / spec_impact's / undo's own `done <f> <n> --run` notes for a shared number
  (a stated limit — tasks-and-evidence.md → Duplicates and renumbering; 0 of 226 real features repeat a number), the verify
  step through `sharedTaskNumbers(dir)` (the same function over the same bytes: a re-read for nothing).

### Decisions and spikes
- **1.14** — `decisions.md`, `spec_decide` and the spike kind.
- **1.22 review** — `_Affects:_` naming a heading that holds "," / ";" (the size-S "Decisions, reuse & risks" and its PT / ES
  twins, "[API] Pagination, Idempotency & Concurrency") was split into pieces that named nothing; the quoted references and the
  joining of pieces (`AFFECTS_JOIN_MAX`).
- **1.23 review 5** — a `decisions.md` ending inside an open code fence got its entry written unreadable and the D-n handed out
  again; add_track's sections landed inside an open fence, read "missing", and a re-add wrote them twice. `appendSpecText()`
  became the one append of every spec writer.
- **1.25** — the ADR export (`spec_export {format: "adr"}`).
- **1.41.0** — the lesson kind (ITEM_S1 / CRIT_S1 of the gardening round), a third kind in the committed log rather than a
  state key or a project `lessons.md` (every branch would append to it: every merge would conflict). CRIT_S1's must-fixes
  built: a lesson-closing decision is no ADR / catalog row (its probe: a "Lessons of billing" ADR, status accepted, on every
  feature with lessons); briefDecisions skips lessons (one lesson citing the task's T-ID was quoted in both parts, charged to
  both budgets); the label and the markers read only inside a lesson entry (a `**Lesson:**` line in an existing entry would
  have re-segmented it — its Decision and Consequences shifted, its ADR rewritten); `repeated` only outside `.specs/`. Cut:
  `repeated` in finish, with the design's last-closed and since fields (cross-feature data is project metrics'), a cause enum in the schema (+156
  tools/list characters against the round's 235 reserve — the string form, +64), the `causes` display names (the codes print as
  codes), the header's extra sentence. **1.40 garbles a lesson:** it reads `_Kind: lesson_` as a decision, its
  `_Cause:_` / `_Target:_` lines become the Decision text (body fallback) and the `**Lesson:**` paragraph joins Context — an
  older engine exports it as an ADR (the CHANGELOG says so). Review 1: `repeated` never grouped a root-level extensionless file
  (`./Makefile` was stored `Makefile`, which projectPath refuses — R1-L-1: the WRITER keeps the `./` form; a reader guessing
  `./` before a bare word grouped a hand-written `_Target: none_` too, so none guesses) and counted `.SPECS/` where case folds
  (R1-L-7); a U+2028 target was written and read back as none (R1-L-6); the finish warning's closing call lacked the title
  and decision spec_decide requires, and had no CLI line (R1-L-9); fixtures for the mutants 1.41.0 left alive (M18 one
  feature, M13 the overflowing brief budget, M6 the key's fold, M7 / M26 the backticks — R1-L-4). Review 2: two assertions for
  the fix's own survivors (R2-L-4 — N2, the `./` form on a `/` alone: `package.json` was written `./package.json`; N4, the
  targetGone refusal naming the bare `Makefile`).
- **1.43 B5** — `appendSpecText`'s fence pass, `decisionLog` and `decisionTargets` read comments comment-first, the gate
  fence-first: a plan.md ending `<!--` / ``` / `-->` got no closer and the imported question sat in the gate's open fence. The
  design's one-line fix (the append alone through `stripHtmlComments`) was measured to make spec_decide hand out D-2 twice in
  that shape — `decisionLog` was the fourth reader the design's differential did not read. `blankHtmlComments` rebuilt on
  `commentLines`; the two limits above (the unclosed base, a pre-1.43 hand-edited log) stated, the allocation guard refused.
- **1.44** — limit 3's same-line twin stated (the design's 14-shape differential asked `commentLines` itself, which 1.43's
  harness never did): a margin `<!--` closed right before fence ticks. No mechanism for limits 1 / 3 / the twin — the one
  that aligns them rewires five readers at once, for 0 of 23,071 real spec files; the B5 row's known disagreements make the
  next change to any of them visible.

### Forecasts and cross-feature overlap
- **1.14** — sizes, tick times, velocity, ETAs and the cross-feature overlaps. Tasks ticked before 1.14 have no tick time (the
  evidence fallback).
- **1.22 review** — doctor ran the overlap walk for every feature; now only with an open `_Implements:_` task (30 features × 40
  tasks, a feature with none: doctor 236 → 64 ms, next_action 336 → 96 ms, spec_finish 257 → 75 ms).
- **1.24 r6 G3** — archiving a feature shipped this week wiped the velocity (roadmap, spec_metrics) and turned every other
  feature's ETA into `not-enough-data`; the project rate counts archived completions (`archivedCompletions()`).
- **1.24 r6 G6** — only `findCycle`'s first cycle got reason `cycle` (a → a hid b ↔ c), and a member the walk met second was
  overwritten with `dependency`; `findCycles()` reports every cycle (`cycles`; `cycle` stays the first).
- **1.24 review 6 (G-I6)** — a dependency done but not signed off was checked: it needs nothing (a test pins it).
- **1.24 r6 I-I3** — the overlap walk went through detectPhase's planning chain for every feature; `overlapFeatures()` reads
  only what it uses (the same pairs — the review's overlap-exp.js). featureOverlaps warm, per call, at 10 / 52 / ~150 features:
  9 / 45 / 126 → 6 / 20 / 55 ms; fresh processes (p50 of 11): SessionStart 390 → 342 ms, `dev-spec doctor` 477 → 410,
  `dev-spec next-action` 383 → 288 at 150.
- **1.25.1 review 7** — velocity days are LOCAL calendar days; they were UTC days (a task ticked at 00:30 in Lisbon counted the
  day before).

### Roadmap files and dependencies
- **1.13** — a bare `dev-spec depend <f>` cleared the deps; `name` alone became a read.
- **1.14** — backlog names and notes are one line (`flatText()`: a line break became a heading in ROADMAP.md); a name an active
  feature holds is refused. **1.14 full review (S7)** — `backlog remove` became a documented alias of `rm` on both surfaces.
- **1.22 review** — every tick recomputed every feature's row (30 features × 40 tasks: 313 ms a tick against 13.8 without the
  refresh); `ROW_CACHE` and the memoized marker readers: a tick with its refresh ~185 → ~65 ms (no refresh ~10), roadmapData ~180
  → ~58, a one-shot `done` / tasks.md save ~470 → ~440.
- **1.23 review 5** — a broken roadmap.json rendered from its sanitized copy lost every dependency, backlog item and milestone
  from ROADMAP.md while `roadmap --write` exited 0; `writeRoadmapFile()` refuses since. What reaches ROADMAP.* was hardened: a slug
  `end` / `graph` / `subgraph` broke the Mermaid graph (`mid()`), a tasks.md linked outside `.specs/` had its lines copied into the
  committed file (`readContained`), an emoji cut at the boundary wrote U+FFFD (`cutText()`).
- **1.23.1** — a refresh measured (Windows 11, 86 features): ~400 ms for one import, one create or one `roadmap --write` alike —
  the four reads per feature, 381 opens, no file twice; the scan itself ~60 ms. A cross-call file cache was rejected (the rule
  above).
- **1.24 r6** — restore and a rename onto a backlog name drop the backlog item too, like `spec_create`.
- **1.30 (review 8 C10)** — the dropped item's note came back: create returned names only and wrote nothing of the note, so a
  guardian-improve seed's targets were lost at the first `create`. C9 (a re-added name appends contradictory metrics) is kept
  as designed — the replacing tool removes, then adds.
- **1.24 r6 I-I1** — the save hook refreshed ROADMAP.md + SPECS.md on every Write / Edit of a spec file — a one-shot process, no
  `ROW_CACHE`, ~75 % of the hook; it now leaves the stamp, and the "Roadmap updated → N%" line (`hook.roadmapUpdated`) went with
  the refresh. Measured (p50 of 11 fresh processes, Windows 11, Node 24; 10 / 52 / ~150 features): a tasks.md save 243 / 384 /
  661 → 169 / 172 / 182 ms, requirements.md 232 / 352 / 645 → 134 / 136 / 158, design.md 219 / 337 / 626 → 148 / 148 / 149,
  classification.md 215 / 350 / 628 → 118 / 132 / 129; the Stop hook that refreshes (once a turn) 163 / 164 / 168 → 251 / 383 /
  652, without a stamp unchanged; SessionStart unchanged.
- **1.27** — one dev-spec project probe (mcp/lib/probe.js `isDevSpecProject`) for the hooks, the status line, the CLI and the
  engine; a generated ROADMAP.md is one of its signals.
- **1.42 (perf-3, DS-PERF)** — the Stop hook refreshed BEFORE its gate, whatever it said: a block waited for the refresh (1.2–2 s
  at 200 features) and could be pushed past the hook's timeout. It decides first now and refreshes only when the turn ends
  there (the gate's whole body inside one `try`, so a throw anywhere still refreshes). Rejected in design: an async refresh entry —
  its two premises were false (refreshes run outside every lock; a killed one leaves no stamp, `maybeRefreshRoadmap` clears it
  first) and it opened a lost-update race with the next turn's mutation.

### Reverts after a finish
- **1.45 (TRUST T3, batuta's revert rate)** — batuta counts subjects starting `Revert` that contain the feature's name over 90 days
  (a namesake match: `api` hits "fix the api timeout"); dsd reads git's own revert line and the engine's own state files instead.
  The critique cut three pieces of the design: the `reapplied` exclusion became a mark (a reverted-then-reapplied or redone feature
  read "0 of 1"), the tracked check became per feature (`ls-files --error-unmatch -- .specs` read the tree the revert LEFT: the only
  feature reverted read "no data", an ignored state file with a tracked steering read "0 of 1"), and β lost its active-revert
  cancellation (a multi-commit `--no-commit` revert writes ONE `This reverts commit` line for two targets — its input was
  incomplete). T3b — the garden naming the revert, CLI only — was cut by the owner: `doctor --all --json` would have answered
  `spec_doctor {all: true}` differently for the same arguments, and the drift item already flags the feature. The new LAZY module
  became functions in metric.js (the module of spec_metrics' blocks). No time window, no ancestry (C1 / C2: backlog).
