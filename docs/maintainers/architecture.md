# Architecture — layout, the module rule, config paths

Maintainer notes, one topic of the map in [CLAUDE.md](../../CLAUDE.md) — the index and the hard constraints.
The full layout, how the engine's modules load and link, the build, and where each config file points. The rules come
first; how they came to be — the releases and review findings — is in History at the end.

## Layout
```
.claude-plugin/plugin.json     manifest (skills, commands, mcpServers; NO hooks key — CLAUDE.md → Gotchas) · marketplace.json
mcp/servers.json               registers the `spec-driven` stdio server (plugin.json → mcpServers; NOT a root .mcp.json — Config paths)
skills/dev-spec-driven/SKILL.md the workflow — the decision-time rules, ≤ 15,360 bytes
skills/.../references/          read on demand — index.md lists every file; tool-catalog.md · track-checklists.md · workflows.md
                               hold what SKILL.md points to; tooling-reference.md every tool and doctor check id
commands/*.md                  23 slash commands (only /spec and /spec-bugfix model-invocable) — also the MCP prompts
agents/*.md                    7 subagents: `dev-spec-driven:spec-implementer` / `dev-spec-driven:spec-reviewer` (+ simplify
                               mode) / `dev-spec-driven:spec-verifier` (one finding) / `dev-spec-driven:spec-critic` (--deep:
                               gate / naive modes; a brief's pre-flight) /
                               `dev-spec-driven:spec-simplifier` / `dev-spec-driven:spec-ui-reviewer` (a +ui task's visual review) /
                               `dev-spec-driven:spec-e2e-tester` (the e2e pass: each criterion walked in a browser)
evals/                         plugin evals for `claude plugin eval` (maintainer-side): triggering / negative cases and behavioural
                               ones (<case>/case.yaml + fixture.sh, built from evals/fixtures/ with this plugin's CLI); evals/README.md
                               · evals/e2e-real/ (1.46, no case): the kit that runs the e2e pass against a real Playwright MCP
                               and replays the shipped hooks/e2e-hook.js on what it logged — its README
mcp/server.js                  MCP stdio (JSON-RPC 2.0, newline-delimited), argument validation, every tools/call through the
                               operations table (`runTool`), the approval guard over MCP elicitation (its one async path)
mcp/lib/spec.js                the engine's FACADE — every surface requires it; each operation in ONE read-cache scope, the
                               mutators under the feature lock; the modules, or a current bundle with DEV_SPEC_BUNDLE=1
mcp/lib/operations.js          THE operations table (`OPERATIONS`): each operation's MCP tool, CLI commands, arguments and engine
                               call; requires nothing (mcp.md → The operations)
mcp/lib/probe.js               THE dev-spec project rule (`isDevSpecProject`) and the walks — Node core only: the hooks, the status
                               line, shell completion and the engine's `isDevSpecDir` (claude-code-integration.md); and the guards'
                               shared readings — the approval pre-filter, the guarded files, the MCP file tools, the observe pre-filter;
                               the CLI's switches (CLI_SWITCHES) and the did-you-mean (closestName), read before the engine loads;
                               1.46: the guards' floor (the walk to every repository's common dir, the record's ONE parse) and
                               another MCP server's path arguments (every string, a file: URL read two ways)
mcp/lib/latin1-scan.js         the stop gate's claim scan on a one-byte projection of a wide text (`latin1Text`) — Node core only
mcp/lib/spec.bundle.js         GIT-IGNORED, built on demand (dev-spec bundle): the engine + i18n in ONE file (The build)
mcp/lib/engine/                ALL domain logic, one module per concern (The module rule):
  index.js · ctx.js            the loader (MODULES → the namespace E → __link(E); LAZY on first use) · CTX, the shared per-call state
  core.js                      linear text scans, own-key lookup, globs, the _Implements:_ readers, calendar dates (today, dayOf)
  files.js                     paths, the write gate (create-only / atomic writes) and the read gate (1.41.1), JSON reads, the read
                               cache, readFileHead, projectFileReal (a project file by its real path),
                               path containment, the feature / roadmap locks, folder moves, resolveProjectDir
  state.js                     languages, the feature resolver, .state.json (stateData, its one read: a revoked approval cut),
                               PHASES, fingerprints, roadmap.json and its writers, RE_AUTOGEN; the 3-way merge behind git's merge
                               driver (mergeStateJson / mergeStateText)
  markdown.js                  comments, fences, headings, sections, AC / T-ID readers; the placeholder corpus
  corpus.generated.json        GENERATED (npm run build, committed): the built-in placeholder corpus (The build)
  tracks.js · classify.js      the track registries + SIGNALS (the classifier's data) · the Phase 0 classifier (CUE_KINDS…)
  packs.js · templates.js      track packs (.specs/tracks/) · project templates (.specs/templates/)
  scaffold.js                  spec_init, spec_create, skeletons, steering stubs, spec_add_track, scoped steering, amendments
  tasks.js                     the tasks.md scanner (taskBlocks), markers, _Depends:_ + waves, next / complete / append, the brief
  port.js                      +port's fence (1.36): the two [PORT] anchors, the gate complete / brief apply, port-verify, the re-check
  evidence.js                  the evidence gate (taskVerification), run shells, red → green, observed runs, project checks
  metric.js                    the METRIC line (1.41): its reader and judge, finish's comparison, spec_metrics' one walk + `measured`
  guardian.js                  dev-guardian's gate (the check `guardian`): the launcher, the CLI lookup, the verdict, its guard rules
  friction.js                  the friction budget (1.41): tech.md's _Budget:_ lines, timings.jsonl, spec_metrics' friction, the hint
  agents.js                    the plugin subagents' cost (1.42): agents.jsonl (counts per dispatch), spec_metrics' project `agents`
  trace.js                     criterion blocks, the EARS linter, trace_check, the traceability matrix
  gates.js                     the gate walk, pending gates, flows, detectPhase; spec_approve; .history/, spec_impact
  doctor.js                    the check registry (DOCTOR_CHECKS, GATES, approvalChecks), spec_doctor, next_action, status,
                               the status line, the plan-mode bridge, isDevSpecDir, the DEV_SPEC_* defaults
  quality.js                   cross-feature ACs, glossary, trade-offs / risks / reuse, the constraint nudge, spec_clarify;
                               1.41: structure.md's Reference Examples, projectPath / onDisk (design-system.js links them)
  exposed.js                   1.62: what a feature opens to whoever reaches the server — its surfaces, their answers, clarify's
                               nudge and doctor's warn (quality.md → The exposed surface)
  finish.js                    spec_finish, drift, remove / rename / archive / restore, _Supersedes:_, SPECS.md, metrics
  roadmap-md.js · decisions.js ROADMAP.md / .html, forecasts, overlaps · decisions.md, the ADR export, spikes, lessons (1.41)
  export.js                    spec_export (markdown, HTML, Gherkin, CSV, changelog), milestones
  guards.js                    guard mode, the stop gate and its claim scan, the guards' levels (CLI_SWITCHES: probe.js);
                               1.46: the guards' floor — the record's writers (raiseFloor / setFloor / recordRevocation) and readers
  approval.js                  1.53 (out of guards.js, as four of the six below): the approval guard's decision over a payload, the shell command
                               followed through its cds, variables and child shells, the edit guard's shell targets
  shell-lex.js · shell-git.js  the guard's words (launchers, shells, writers, readers), the glob matcher, the shell lexer · a path as the
                               file system reads it, git's pathspecs
  shell-files.js               what a shell command writes, removes, moves or links to, in Bash, PowerShell and cmd.exe
  shell-folders.js             1.52: the folders a command takes whole, the projects in them
  shell-values.js              1.53: what a command's words stand for — a substitution's output, what read / set -- / printf -v / several names /
                               a cmdlet set, a program in a variable, a function's arguments — for the folders' reading and the next one
  shell-reach.js               1.53: the spec state a command reaches by those values, and by the items of a listing handed on; per project
  shell-more.js                1.57: the third reading beside those two — the folder of an item, an expansion's operator, what functions, blocks and
                               lists of commands print, a name set again in a branch, PowerShell's other ways to run a block for each item
                               (the proof a clean-up of one plain folder needs is in shell-folders.js: plainFolder)
  shell-carried.js             1.58: a path of .specs/ a command hands on in a way no reading follows (asked about: "carried"); and what is not
                               asked about: git held in a name, a file check
  ps-reads.js                  1.58: does a PowerShell command only read (onlyReads)? a small parser of its own, the whole text or a no — checked
                               against PowerShell's by scripts/ps-reads-check.js; and a text as PowerShell takes it, for the lexer to read too (psPlain)
  bash-plain.js                1.58: a Bash text as Bash takes it, in the parts it runs (bashPlain), for the lexer to read too — checked against
                               Bash 5.2 and 5.3 by scripts/shell-lex-check.js
  left-out.js                  1.58: a command without the tests that only leave items out of it (withoutLeftOut: find's, grep -v's,
                               Where-Object's) where what it lists and does can't be the state's, for the approval guard to judge instead — checked against the shells by
                               scripts/left-out-check.js
  protect.js                   1.36 guard tests' protected tests: the snapshot, the tick record, the edit decision, protect / unprotect, finish's check
  upgrade.js · scan.js         spec_upgrade · the brownfield scan, coverage, the ONE notion of code / test file (isCodeFile)
  dupes.js                     the duplicate-code detector (duplicationReport, duplicateRuns): spec_scan {duplicates}, finish — LAZY
  design-values.js             1.38: a raw value against the project's scale (tokenScale, judgeRaw, groupKey), a registry token's
                               value against the code's (tokenDrift), the units table's readers (offUnit, unitRows) — pure, no fs:
                               design-system.js calls it — LAZY (quality.md → Design-system registry)
  design-system.js             the design system against the code (designSystemReport, designSystemSeed, designSystemFinish):
                               spec_scan {designSystem}, the seeded registry, finish; settle's follow (followOf, 1.39 — a second
                               instance for deprecatedWatch) — LAZY (the registry's reader: quality.js)
  ui-checks.js                 the UI checks (1.37: uiChecksOf, uiChecksReport, uiFinishChecks, uiFocusPass; 1.38: uiProjectPass, uiOff): a
                               +ui feature's anti-patterns — the feature report's `uiChecks`, finish's warning; the project inventory
                               (design-system.js uiProject reads, the opt-in pass), the `_UI checks off:_` marker — LAZY (quality.md → UI checks)
  breakpoints.js               1.38: the widths the visual review captures (breakpointWatch — the token walk's observer —,
                               breakpointsReport): ui.md's line, Tailwind 4's `@theme` and a Sass map (1.39), else `@custom-media`
                               (1.40), the default set; spec_scan {designSystem}'s report alone — LAZY (quality.md → Design-system
                               registry, Breakpoints)
  garden.js                    1.43 the garden (garden, gardenLines): spec_doctor {all: true} / doctor --all — the whole project by
                               priority, read-only, over the upgrade audit (auditFeature) — LAZY (lifecycle.md → The garden)
  autopilot.js                 1.45 the autopilot (autopilotGrant, autopilotStep, autopilotPause): what hooks/autopilot-hook.js asks
                               the engine — a typed grant's check, one Stop's push or end, the agent's Status pause; hook-only, no
                               tool, no CLI command, no write — LAZY (claude-code-integration.md → Hooks and commands)
  after.js                     1.54 the after-check (afterCheck): what hooks/after-hook.js asks once a guarded call changed a guarded
                               file — each change judged (the write journal, the asked marker, git's verdict), undone under the
                               engine's locks, the report worded; hook-only — LAZY (claude-code-integration.md → The after-check)
  release.js                   1.64 the client's report of a version (releaseReport), the demo's folder and page (releaseFolder,
                               demoHtml) — LAZY (templates-imports-exports.md → The release report)
  comment-page.js              1.64 an artifact as a page to comment on (commentDoc, commentHtml, commentMemo, commentResult), served by
                               cli/comment.js — LAZY (templates-imports-exports.md → The comment page)
  import/                      spec_import: index.js · common.js · kiro · speckit · openspec · plan · bmad · fluidplan · steering —
                               LAZY (the tool lists IMPORT_TOOLS / STEERING_IMPORT_TOOLS: scaffold.js)
mcp/lib/i18n.js · i18n/        the localized content: the facade (the tables, LAYOUTS — the structure every language shares)
                               + en.js · pt.js · es.js (each language's `text`) · common.js · pt-br.js (the derivation)
mcp/lib/prompts-resources.js   MCP prompts (= commands/*.md) + specs:// resources (read-only, confined)
mcp/evals/run-evals.js         local eval harness (ANTHROPIC_API_KEY; --dry-run offline)
mcp/test.js · mcp/tests/       the MCP suite: entry point + NN-<area>[-<topic>].js files + harness.js (testing.md → The suites) +
                               after-check-kit.js (what the two after-check files share)
cli/dev-spec.js                the CLI's entry point alone (`bin`, every printed CLI line, git's merge driver, the status line)
cli/main.js                    main(argv, io) → the exit code: the parser, the shared checks, the dispatch, `c.call`; no exit
cli/commands.js                THE command table (`COMMANDS`): options, arguments, completion, help, handler — everything else
                               derives from it (conventions.md → The CLI); `mcpConfigBlocks()`
cli/run.js · cli/git.js        done --run / finish --run (`execCommand`, `runVerdict`) · every git call (`gitRun`)
cli/browser.js                 1.64 the user's Playwright, found and never installed; the steps file; the address rule
cli/fence.js                   1.64 the proxy each walked page of `buttons` goes through: nothing a press would send leaves it
cli/test-review.js             1.65 `test-review` — test-review/ (copy · mark-js, mark.php, mark-rust · rust-ways · probe.cjs, .php, .rs · runners, results-jest · plan ·
                               lists · report: test-review.md)
cli/buttons.js · cli/demo.js   1.64 `buttons <url>` · `demo <steps.json>` (templates-imports-exports.md → The browser commands)
cli/comment.js                 1.64 `comment`: the loopback server of engine/comment-page.js's page
cli/completion.js · completion/ shell completion (+ the hidden `__complete`, before the engine loads) and the status line's
                               pre-check · the bash / zsh / fish / PowerShell templates (conventions.md → Shell completion)
cli/test-cli.js · cli/tests/   the CLI suite: entry point + NN-<area>-<topic>.js files + harness.js
scripts/                       build.js (npm run build; --check; --bundle) · test-runner.js (--only, --list) · test-docker.js ·
                               release-counts.js (npm run release:counts — the test totals CLAUDE.md and the CHANGELOG state) ·
                               ps-reads-check.js + .ps1 (ps-reads.js against PowerShell's own parser) · left-out-check.js (left-out.js against
                               the shells themselves) · shell-lex-check.js + .ps1 (the lexer, the same)
hooks/hooks.json               UserPromptSubmit → prompt-hook.js · PreToolUse → guard-hook.js
                               (Write|Edit|NotebookEdit|Bash|PowerShell|Monitor) + approval-hook.js (approval tools, shells,
                               Write / Edit / NotebookEdit, other MCP servers' file tools) + autopilot-hook.js (AskUserQuestion) +
                               e2e-hook.js (the e2e tester's 26 browser tools — probe.js e2eHookMatcher) +
                               schedule-hook.js (CronCreate|ScheduleWakeup, 1.47) + after-hook.js (Bash|PowerShell|other MCP
                               servers' tools, 1.54: the snapshot) ·
                               PostToolUse → spec-hook.js (Write|Edit|NotebookEdit, 1.55) + observe-hook.js (Bash|PowerShell, async) + plan-hook.js
                               (ExitPlanMode) + readonly-hook.js (Agent|Task) + after-hook.js (the same as before, synchronous) ·
                               PostToolUseFailure → observe-hook.js + after-hook.js ·
                               SessionStart → spec-hook.js · Stop + SubagentStop (^(dev-spec-driven:)?spec-(implementer|
                               simplifier)$) → stop-hook.js, then (the seven plugin agents, async) → observe-hook.js, then
                               (reviewer|verifier) → readonly-hook.js · SubagentStart (reviewer|verifier) → readonly-hook.js —
                               every entry found by its hook file, never its place (claude-code-integration.md)
hooks/*-hook.js                guard (opt-in guard mode) · approval (opt-in human approval guard) · observe (logs _Verify:_ /
                               check runs and a plugin agent's counts, prints nothing) · spec (save checks + SessionStart
                               lines) · stop (stale roadmap refresh, then the evidence gate) · plan (the plan-mode bridge) ·
                               prompt (UserPromptSubmit: ONE process asking the read-only and autopilot branches' onPrompt) ·
                               autopilot (1.45: the autopilot — the user's grant, the Stop push, away's denied questions) ·
                               readonly (1.45: the read-only review —
                               a reviewer / verifier whose repository changed is VOID) · e2e (1.46: the e2e fence — the
                               tester's screenshot folder and typed navigation; denies on its own trouble) · after (1.54: the
                               after-check — a guarded session's call that changed the spec state's guarded files without the
                               engine or the user's approval is undone) —
                               each exports its decide(raw, opts), run as a process only as the main module (the tests call it
                               in-process: hookIn)
hooks/hook-utils.js            what the hooks share before the engine loads (the runner — runHook / finish, runByDeadline for the two guards —, probe.js
                               re-exported on first use, the claim pre-filter, 1.54 the hooks' temp-folder store and the asked marker…)
hooks/precommit-check.js       optional git pre-commit validator (a stale ROADMAP.* / SPECS.md refreshed and re-staged)
hooks/stop-claims.generated.json GENERATED (npm run build, committed): the stop gate's claim patterns, the Stop hook's pre-filter
AGENTS.md · GEMINI.md · .cursor/ .windsurf/ .github/copilot-instructions.md   rule files for other tools · INTEGRATIONS.md
```

## The module rule
(The first half of **Three surfaces over ONE engine** — the engine-first rule and MCP / CLI parity — is in CLAUDE.md.)

The engine is plain CommonJS modules, one per concern, behind two facades: `spec.js` (the public object — the
`withReadCache` wrap of every function, the `featureLocked` mutators) and `i18n.js`. `mcp/lib/engine/index.js` loads
`MODULES` in order, merges every export into the namespace `E` (a name defined twice throws), then calls each module's
`__link(E)`. Inside the engine:
- **Load time — a DAG.** A name a module needs while it LOADS (a table or regex built from another module's constant —
  `RE_HEADING_LEAD` from `MARKER_TRACKS`, `featureLocked(setFeatureFlow)`, `C3_PARSERS`) comes from a destructured `require()`
  of its owner, marked `// load time`, whatever their order in `MODULES`. These requires form a DAG — a cycle would hand out a
  half-built `module.exports`.
- **Call time — any direction.** Every other name from another module is a bare `let` at the module's top, assigned by
  `__link(E)` once every module has loaded; call sites keep their bare names. Never read one while the module loads (it is
  `undefined` until `__link`). The `let` list and the `__link` destructure name exactly the same names, each exported by some
  module, never the parameter itself (`({ …, E } = E)` leaves the module's `E` undefined — and `E` IS a name, trace.js's
  word-boundary fragment); a module's private cache is a `let` WITH an initializer (`= null`), so it never reads as a link.
- **Exports — only what crosses the module's boundary.** `module.exports` lists the names something OUTSIDE the module
  uses: another module (its links or a load-time require), the facade, a surface (server.js, prompts-resources.js,
  operations.js, the CLI, the hooks, scripts/ — build.js renders from `E` —, the eval harness) or a test reaching an internal
  through `require("./lib/engine/index.js")`. Everything else is a private top-level `function` / `const`. To call another
  module's helper: export it from its owner, add it to your `let` list and `__link`; when its last outside user goes, drop the
  export (and the unused link). An export kept without an outside use goes into `EXPORT_ALLOW` with its reason (none today).
- **Shared mutable state is `CTX` (`engine/ctx.js`):** ONE object, mutated in place, never re-bound (a destructured copy goes
  stale) — what one engine call scopes (`CTX.READ_CACHE`, `CTX.GLOB_CACHE`, `CTX.XAC_MEMO`, `CTX.TEMPLATE_SCOPE_ROOT`,
  `CTX.TEMPLATE_MEMO`, `CTX.PACK_MEMO`, `CTX.GHOST_MARKERS`, reset by `withReadCache`; `CTX.BUILTIN_CORPUS_BUILD`). A module's
  own lazy caches (`TEMPLATE_SETS`, `PACK_CACHE`, `KW_RE`, `ENGINE_VERSION`…) stay private; a `let` another module reads moves
  into `CTX`.
- **A new module** goes into `MODULES` (or, one no hook needs, `LAZY` — below). `__dirname` in a module is `mcp/lib/engine/` (the clone's root is three levels up —
  `approvalGuardDecision`'s CLI path, `engineVersion`'s package.json). Every `mcp/lib` source requires only Node core or a
  relative file.
- **The lazy tier (1.30.1) — the second way to reach a name.** `LAZY` lists the modules no hook and no frequent call needs —
  dupes.js, design-values.js (1.38), design-system.js (1.35), ui-checks.js (1.37), breakpoints.js (1.38), garden.js (1.43),
  autopilot.js (1.45: only a granted session's hook asks it), after.js (1.54: only a guarded call that changed a guarded file) and
  import/ (~15 ms of every engine load until then) —, loaded on
  the first call of one of `LAZY_ENTRIES` (`duplicateRuns`, `duplicationReport`, `designSystemReport`, `designSystemSeed`,
  `designSystemFinish`, `importSpec`, `planPaths`, `garden`, `gardenLines`, `autopilotGrant`, `autopilotStep`,
  `autopilotPause`, `afterCheck`): the tier's functions an eager module links or the facade
  takes. Until then `E` holds a STUB of each (a function of the same name that loads the tier, then calls the real one), so the
  eager modules and the facade keep the ordinary `__link` / destructure — the stub IS the name they link. `loadLazyTier()`
  requires the tier's modules in order, merges their exports into the tier's own namespace (`E`'s names, every tier export, the
  real entries in place of the stubs; another name defined twice throws) and calls each tier module's `__link` with it. Inside the
  tier the rule above holds as ever (load-time requires among the tier and of eager modules, `// load time`; the rest linked).
  The rules: an eager module never requires a tier module, and links only an ENTRY of it (a name linked before the tier loads
  stays undefined) — a helper both sides need lives in an eager module (`inertOutsideCode`: markdown.js); a constant read while
  the surfaces load (a tool list) too (`IMPORT_TOOLS` / `STEERING_IMPORT_TOOLS`: scaffold.js); an entry is a FUNCTION. `E`'s keys
  never change: a tier name other than an entry is reached through `E.loadLazyTier()` (non-enumerable; the tests reaching an
  importer's internal). A new tier module goes into `LAZY`; a tier function the eager world calls joins `LAZY_ENTRIES`. The
  bundle is unchanged: its registry resolves the loader's requires at call time.
- **Checked from the sources** (mcp/tests/16-conventions.js, no parser): "1.18 module rule" — the `let` lists, the links (a tier
  module's in the tier's namespace; an eager module linking a tier name that is no entry is named), the load-time graph
  (acyclic, every engine → engine / i18n → i18n require marked, none from outside the tier into it), `MODULES` + `LAZY` = the
  files, every eager one loaded; "1.30.1 lazy tier" — each entry a function of exactly one tier module, stubbed in `E` and used
  outside the tier, no other tier name in `E`, and a fresh process running every hook's `decide()` and the common calls loads no
  tier module, the first entry call all of them;
  "1.27 module boundaries" — (a) every linked name is used, (b) every export is used outside its module, (c) every facade key
  is read by a surface or a test and every engine name the facade takes is used.
- **Beside the engine:** a zero-dependency module a process needs WITHOUT the engine (~100 ms to load) lives in `mcp/lib/`
  and requires only Node core — `probe.js` (hook / status-line pre-checks; files.js, doctor.js and guards.js require it too),
  `latin1-scan.js` (the claim scan; guards.js loads it on first use), `operations.js` (requires nothing: the surfaces hand it
  the facade). The two the engine requires are its helpers: the bundle holds them (`ENGINE_HELPERS` in scripts/build.js —
  a new one goes there); operations.js, which no engine module requires, it doesn't.
- **Few, cohesive files.** Every hook and CLI call is a fresh process that loads the whole engine, and on Windows each file
  costs ~0.65 ms before any compile (the open is the expensive part): 41 modules loaded with the engine (+ dupes.js, design-values.js,
  design-system.js, ui-checks.js, breakpoints.js, garden.js, autopilot.js, after.js, release.js, comment-page.js and 9 in import/, the lazy tier) of a few hundred to a few thousand lines, never one per helper. Add to
  the module of the concept; a new file must earn its load cost. The facade's first line enables Node's compile cache (`module.enableCompileCache()`, Node ≥ 22.8; `NODE_COMPILE_CACHE`,
  `NODE_DISABLE_COMPILE_CACHE=1`): it saves the compile of large modules but costs a cache-file read per module — a tiny module
  loads SLOWER with it. Measure by interleaving the variants in fresh processes, p50 + spread — never one run. On a slow file
  system the answer is the bundle (The build), never fewer, larger modules.
- **i18n** has the same shape: `i18n/en.js` / `pt.js` / `es.js` require `i18n/common.js` at load time and reach `BUILD` / `MSG`
  through `__link`. A language's file loads on the FIRST read of any table's entry for it (`loadLocale`) — a process pays only
  for the languages it speaks — so engine code needing a text of EVERY language reads the pre-generated corpus, never each
  language's table (`trackTaskHeadings` → `builtinTaskHeadings`). pt-BR is derived from pt on first use
  (`defineDerivedLocale`; `i18n/pt-br.js` loads only then — `ptbr()`); a group of raw entries (MSG `stopGate`, the claim
  patterns) is derived entry by entry, so the stop gate reads pt-BR's patterns without toPtBr.

## The build — the committed corpus, the on-demand bundle, and when to rebuild
`scripts/build.js` (Node core only):
- **`npm run build`** writes two COMMITTED files — the placeholder corpus `mcp/lib/engine/corpus.generated.json` and
  `hooks/stop-claims.generated.json` (the Stop hook's claim pre-filter: guards.js `stopClaimFilter()`, stamped with the sizes
  of `STOP_FILTER_SOURCES` — tasks-and-evidence.md → End-of-turn evidence gate). `npm run check` exits 1 while either is stale.
  Deterministic (sorted, no dates, LF; a CRLF / BOM checkout hashes the same) and version-free: the corpus is stamped
  `sources`, a sha1 over `CORPUS_SOURCES`, so a release that changes no source leaves both byte-identical. Both are
  `linguist-generated=true`. Never hand-edit; on a merge conflict take either side and rebuild.
- **When to rebuild:** after changing a file of `CORPUS_SOURCES` — `mcp/lib/i18n.js`, `mcp/lib/i18n/*.js`, `engine/core.js`,
  `markdown.js`, `packs.js`, `tasks.js`, `tracks.js` — or of `STOP_FILTER_SOURCES` (those i18n files and `engine/guards.js`);
  never for package.json's version alone. mcp/test.js ("1.20 build") fails with "run npm run build" until it is committed;
  meanwhile the runtime only goes slower.
- **The corpus** — the built-in placeholder sets (`templateSets()`, `templateSetsBr()`, `templateTaskSet()`, `bugStepSet()`),
  the built-in tracks' task headings in every language (`taskHeadings`) and every other all-language set a gate asks about
  (`steeringStubs` — hashes, `isSteeringStub()`; `diagrams` — `templateDiagramSet()`; `sectionLines` / `sectionLinesBr` —
  `sectionTemplateLines()`; `bugSlots` — `bugTemplateSlots()`; `templateReqs` — `builtinTemplateReqs()`, whose criteria
  quality.js `builtinTemplateAcs` reads live; `stopGate` — `builtinStopGate()`, the stop gate's lists of every language,
  `i18n.stopGateLists()`, which guards.js `stopPatterns` reads; `uiStateNames` — `uiStateNames()`, 1.38: +ui's state labels
  and the state matrix's a11y header cell of every language, `<id>\t<label>` lines, the header's id `a11y` — the one list read
  whole, by doctor's ui-states; `glossLines` — `builtinGlossLines()`, 1.42 perf-8: per base language, the visible lines of every
  built-in requirements / design / change / bugfix text in RENDER order (`renderGlossLines()` — never sorted: the first of two equal
  patterns wins), which quality.js `glossBuiltinLines` keys — pt-BR through `toPtBr` where it is used; rendered, they cost 90–100 ms
  a language in each fresh process that reached the glossary check or a critical flow; +~94 KB of the file, 171,822 → 265,485
  bytes, ~+0.15 ms of `JSON.parse` warm). The build renders it once (`renderCorpusData()`). **The rule for a new set:**
  an engine set built from EVERY language's texts belongs here — a process loads only the languages it speaks
  (mcp/tests/16-conventions-build.js "I-I2" asserts an English doctor / next_action / done / finish / catalog / stop gate loads no pt.js,
  es.js or pt-br.js). A new builder or artifact goes into `templateCorpus()`, then rebuild. The per-project part (the
  project's templates and packs — `projectTemplateHas`, `packCorpusSets`) stays per call. Only `.has()` is asked of the sets
  (`uiStateNames` aside).
- **The corpus is trusted only for the engine the process LOADED.** markdown.js stats every source as it loads
  (`LOADED_STATS`: size, mtime, ctime); the first placeholder question hashes them and trusts the file only while every stat
  is unchanged; a language file loaded later that changed drops it (`onLocaleLoad` → `localeLoaded`). So the long-lived MCP
  server under a `git pull` / `npm run build` keeps rendering from the code it runs. A missing, broken or stale file → it
  renders, never a wrong answer, only a slower one (`builtinCorpusSource()`: `file` · `bundle` · `render`). An edit keeping a
  source's size, mtime AND ctime is the accepted limit. `CORPUS_SOURCES` is proven with V8 coverage: a render that starts to
  depend on another mcp/lib file makes the test name it.
- **`dev-spec bundle [--out <file.js>]`** (or `npm run build:bundle`) writes the one-file engine, by default
  `mcp/lib/spec.bundle.js` — **git-ignored, never committed** (megabytes, stale after every engine change, a conflict on every
  merge, for an opt-in gain on slow file systems). The user builds it after each plugin update. It replaces an existing file
  only if that is a previous bundle (its `// GENERATED by scripts/build.js --bundle` header) or with `--force`
  (`cliOutput.bundleNotOurs`). Each engine and i18n module and the engine's helpers (49 files in 1.38: `engine/**`, `i18n.js`,
  `i18n/*`, probe.js, latin1-scan.js — `bundledFiles()`) is its source VERBATIM inside a function run by a small registry
  (`moduleRegistry()`, emitted with `Function.prototype.toString`); `load(root)` keeps every module's ORIGINAL `__filename` /
  `__dirname`; a relative require resolves in the registry (else Node's loader at its original path), a bare one goes to
  Node — the load order, the DAG and `__link` are unchanged. Every module must start `"use strict";` (the build refuses it
  otherwise). The corpus rides inside (`module.bundle`). The bundle keeps its version stamp.
- **Which engine loads (`loadEngine()`):** the modules, unless `DEV_SPEC_BUNDLE=1` (`1` / `true` / `yes` / `on`;
  `DEV_SPEC_BUNDLE_PATH` — an absolute `.js` path, else ignored — names another file) AND the bundle is current: its version is
  package.json's and every module still has its built size and mtime (one `stat` each, no read). Missing, broken, stale or
  another version → the modules, silently; `spec.engineSource` records which and why, and `dev-spec version` shows it. An
  edit that keeps a module's size AND mtime is undetectable — rebuild after editing, or leave DEV_SPEC_BUNDLE unset. Build it
  where it runs (a bind mount may see other mtime precision: the bundle is then ignored).
- **Tests.** `libSources()` leaves `spec.bundle.js` out (the guards read scripts/build.js, where the registry is written).
  Both suites run on the modules (the harnesses drop every `DEV_SPEC_*` — testing.md → Hermetic chains) and BUILD a bundle
  into tmp: mcp/tests/16-conventions-build.js ("1.20 bundle" — the namespace, the corpus, the paths, every staleness case,
  the MCP server byte for byte) and cli/tests/16-conventions-bundle.js (one CLI + hooks session on the modules and on the
  bundle: the same output, exit codes and `.specs/` tree).

## Config paths: committable (relative) vs. host-installed (absolute)
Two distribution targets, never conflated:
- **In-repo dotfiles are committable and portable** — relative / workspace-relative, never a machine path:
  - `mcp/servers.json` (plugin.json → `mcpServers`) → `${CLAUDE_PLUGIN_ROOT}/mcp/server.js`, env `SPEC_PROJECT_DIR`,
    `SPEC_MCP_PROMPTS=off`, `SPEC_MCP_APPROVAL_HOOK=on`. Only `command` / `args` / `env`: Claude Code substitutes `${…}` there
    only and documents no `cwd` (the server skips an unexpanded `${VAR}` — resolveProjectDir; since 1.45.1 a host that left it
    unexpanded — Claude Desktop — named no project and gets no approval hand-off: mcp.md → projectDir and Human approvals). NEVER
    a root `.mcp.json`: opened as a normal project, this repo's root `.mcp.json` is a *project* server where
    `${CLAUDE_PLUGIN_ROOT}` is undefined.
  - `.vscode/mcp.json` → `${workspaceFolder}/mcp/server.js`; `.cursor/mcp.json`, `.gemini/settings.json` → `mcp/server.js`.
    `.vscode/mcp.json` is the one tracked file under `.vscode/` (`.vscode/*` then `!.vscode/mcp.json` — ignore by contents, not
    the dir, or git can't re-include it).
- **A USER's own project needs absolute paths**, generated on demand, never committed: `node cli/dev-spec.js mcp-config
  <client>` (`claude-desktop|claude-code|cursor|windsurf|vscode|gemini|codex|generic|all`) prints a config with the path
  resolved from `__dirname` (`mcpConfigBlocks()` in `cli/commands.js`); `integrations/*` carry the literal
  `/ABSOLUTE/PATH/TO/dev-spec-driven/…` placeholder. (There is **no** `install_host_context` symbol.)
- **Rule files the same way:** `node cli/dev-spec.js rules <cursor|windsurf|copilot|gemini|agents>` prints that tool's rule
  file with its bare `cli/dev-spec.js`, `mcp/server.js`, `AGENTS.md`, `skills/dev-spec-driven/…` and `references/…` paths made
  absolute. So the committed rule files keep those paths BARE (no `<clone>/` prefix), keep the "Paths in this file point into
  the dev-spec-driven clone" note true in the copy, and never talk about "the repo" — a test asserts all three.

## History
How the rules above came to be, section by section — grep a release (`1.21.1`) or a finding id (`r6 B8`) here.

### Layout
- **v1.11** — the MCP registration moved from a root `.mcp.json` to `mcp/servers.json` (see Config paths).
- **1.16 / 1.17 / 1.19** — what quality.js and scaffold.js hold arrived as 1.16 Q1 (steering amendments), Q2 (cross-feature
  ACs), Q3 (the glossary), 1.17 A1 (design trade-offs / risks), A2 (the constraint nudge), 1.19 R1 (reuse) and R2 (the
  brief's Reuse section) — quality.md.
- **1.17 H** — the linear text scans now in core.js. **1.18** — the engine, one file until then, split into modules behind
  the facade `mcp/lib/spec.js` (the same keys as ever).
- **1.20** — the classifier's data became tracks.js `SIGNALS` with classify.js; packs.js; the build (corpus, bundle).
- **1.21** — SKILL.md capped at ~5,000 words, with tool-catalog.md · track-checklists.md · workflows.md beside it (F3).
  F1a: the semantic merge of the spec state behind git's merge driver. F1b: the approval guard over MCP elicitation.
- **1.21.1** — readFileHead (bounded reads for the code scans); the scan's one notion of code and of a test file.
- **1.22** — `dev-spec-driven:spec-simplifier` and the reviewer's simplify mode (/spec-review simplify).
- **1.24** — hooks/hook-utils.js. **r6 I-I1:** any spec save stamps ROADMAP.* / SPECS.md stale. **r6 I-I4:**
  hooks/stop-claims.generated.json.
- **1.25** — shell completion (cli/completion.js, cli/completion/), import/steering.js, the ADR export of decisions.md.
- **1.25.1 review 7** — the guard hook also guards shell writes (Bash / PowerShell / Monitor); the approval hook also
  matches NotebookEdit and another MCP server's file tools.
- **1.26** — the 55 commands folded into 22 (extending.md → The 1.26 command set); the reviewer's verify mode became
  `dev-spec-driven:spec-verifier`.
- **1.27** — mcp/lib/probe.js (one dev-spec project rule for every surface), mcp/lib/latin1-scan.js, mcp/lib/operations.js;
  the CLI split from one file into cli/dev-spec.js (the entry point alone, 44 lines), cli/main.js, cli/commands.js (the
  command table), cli/run.js, cli/git.js; the doctor check registry (`DOCTOR_CHECKS` / `GATES`, approvalChecks moved into
  doctor.js); the shared i18n layouts (`LAYOUTS`).
- **1.28** — engine/dupes.js, the duplicate-code detector (quality.md → Duplicate-code detector): a concern of its own (23
  modules), read by spec_scan {duplicates}, `dev-spec dupes`, spec_finish and the tests over the plugin's own sources.
- **1.36** — engine/protect.js, guard tests' protected tests (tasks-and-evidence.md → Protected tests): eager (the guard hook's
  guardCheck reads it on every edit at level tests), kept out of guards.js (3,000+ lines) — guards.js only calls it (25 modules
  with port.js, the other 1.36 module — The module rule, below).
- **1.53** — guards.js had grown to ~6,000 lines: Semgrep's slowest rule took ~7 s on it alone, and on a loaded machine the
  file passed its time limit, which left dev-guardian's scan partial. The approval guard's decision and the shell reading behind it are five
  modules now (approval.js, shell-lex.js, shell-git.js, shell-files.js, shell-folders.js), moved line for line: no rule takes more than ~2 s on
  one of them. guards.js keeps the edit guard, the levels and the floor, and the stop gate (hooks/stop-claims.generated.json is stamped with it).
  The eager count was 33 with them; loading them costs a fresh process nothing measurable (p50 of 81 in turns, Windows: 177.3 → 177.6 ms).
- **1.53** — shell-values.js and shell-reach.js (claude-code-integration.md → The spec state reached by its words' values): concerns of their
  own, between approval.js and shell-folders.js in what they call, eager as both are (the approval hook reads them on every shell command that
  names the spec state or takes a folder). The eager count is 35; a fresh process takes 4 ms more (p50 of 101 in turns, Windows: 180.7 → 184.7 ms).
- **1.57** — shell-more.js (claude-code-integration.md → The third reading): the shapes 1.53's reading stated as its limits, beside the two
  readings before it, on a state of its own and only where the text has one of those shapes. Eager, as the files it reads with are; the eager
  count is 36.
- **1.58** — shell-carried.js (claude-code-integration.md → What a command carries .specs/ by): which names, files and functions of a command hold a
  path no reading gives a text for, and the closed lists behind the questions the guard no longer asks. ps-reads.js, the parser one of them needs, is a file of its own: it must not
  lean on the guard's lexer. left-out.js, the same for what a command only leaves out: two small readers, of Bash and of PowerShell, and no call of the engine's.
  All three eager, as the files they are read with are. bash-plain.js (review 3), what shell-lex.js reads a Bash text a second time by, the same: no lexer of its own
  may lean on the one it corrects. Eager, as shell-lex.js is; the eager count is 40.
- **1.54** — engine/after.js, the after-check's judge (claude-code-integration.md → The after-check): LAZY — only a guarded session's call
  that changed a guarded file reaches it, through hooks/after-hook.js; every other engine load pays nothing. Its shared rules (the journal's
  place, a file's key, a guarded file's digest) and dev-guardian's gate rule (`guardianGuardOn`, moved from guardian.js) live in probe.js: the
  engine's journal writer (files.js) and the hook read them without the engine. The hooks' temp-folder store (the read-only check's since 1.45)
  moved into hook-utils.js, where the after-check's store and the approval hook's asked marker use it too.
- **1.36.0 review 2** — the eager count (Few, cohesive files) and the entry above still said 24, protect.js alone: 25 with
  port.js; mcp/tests/17-docs-identifiers.js now holds the eager count to engine/index.js `MODULES`, as it holds README's tree.
- **1.37** — engine/ui-checks.js, the UI checks (quality.md → UI checks): LAZY after design-system.js — only the feature
  report and finish read it, never a hook — and a module of its own rather than ~500 more lines in design-system.js (3,400).
  16-conventions' lazy-tier test now counts `LAZY`'s own files rather than a list of names.
- **1.38.0** — engine/breakpoints.js, the widths the visual review captures (quality.md → Design-system registry,
  Breakpoints): LAZY after ui-checks.js — only spec_scan {designSystem}'s report reads it, through design-system.js, never a hook,
  finish or the seed — a concern of its own (~150 lines: ui.md's line, Tailwind 4's `@theme` through the token walk's
  observer, the report). The load-cost line above names it; the Layout tree and CLAUDE.md's LAZY list are the release's docs
  pass (written there, with design-values.js — below).
- **1.40.0** (chain B) — no module: the `@custom-media` reader (`mediaEdges`, its statement record, the fallback in
  `codeBreakpoints`) stays in breakpoints.js, through the same observer — the walk's own `statement` events, no second walk.
- **1.38.0** (chain T) — engine/design-values.js, what a raw value is against the project's own scale and a registry token's
  value against the code's (quality.md → Design-system registry, Raw values against the scale, Token values): LAZY before
  design-system.js, its one caller; pure — no fs, no require, nothing linked —: the colour maths (OKLab), font stacks,
  motion's times and easings, the groups' key, drift's same-notation rule and the units table's readers, ~290 lines that
  are a concern of their own rather than more of design-system.js (3,500). With breakpoints.js the bundle holds 49 files
  (47 in 1.37; The build).
- **1.38** (chain P) — no module: the project's UI checks live where their parts do — the READ (`uiProject`, the opt-in pass
  after scanCode, and `uiViewFile`, the one view-reader predicate) in design-system.js, the COUNTS (`uiProjectPass`) and the
  marker's ids (`uiOff`, `UI_FACTS`) in ui-checks.js, the marker's reader (`dsChecksOff`) in quality.js, which names no rule
  id. design-system.js exports `uiProject` for one test (a truncated walk's scan).
- **1.41.0** (the gardening round) — two eager modules, 27 with the engine (the load-cost line above; README's trees say 32 with
  the lazy ones). **engine/metric.js**, the METRIC line (tasks-and-evidence.md → Metrics that regress silently): after evidence.js
  in `MODULES` — the CLI's run paths and the tick call it, and the lazy tier loads all its modules at once (a lazy metric.js
  would cost more); a metric-free run reaches no more than the reader's first `lastIndexOf`. It links what it reads
  (featureDirs, stateFromFile, the weigh reader, isGuardianCheck); evidence.js, tasks.js and finish.js link its entries, and it
  holds spec_metrics' one walk (`walkFeatureStates`) the lessons ride too. **engine/friction.js**, the friction budget
  (tasks-and-evidence.md → Project checks, The friction budget): after guardian.js (CRIT_X D8.8) — observeRun, which the observe
  hook runs, calls its `recordTiming` on every measured run of a project check, and next_action / spec_metrics read it; ~200
  lines kept out of evidence.js (2,200+). It reuses evidence.js's one appender and tail reader (`appendLog`, `readLogTail` —
  observed.jsonl's, generalized) and tasks.js's marker span reader under its own label (`labelMarkerSpans`). No module for the
  lessons (decisions.js) or Reference Examples (quality.js): `projectPath` and `onDisk` moved verbatim from the lazy
  design-system.js into the eager quality.js, which both read (quality.md → History, Reference examples).
- **1.42 —** S9: one eager module, 28 with the engine (README's trees: 33). **engine/agents.js**, the plugin subagents' cost
  (tasks-and-evidence.md → Subagent-driven execution): after friction.js — the observe hook's SubagentStop records through it
  (its `recordAgentRun`; the transcript itself is read in the hook, never by the engine: a path outside the project) and
  spec_metrics reads it (`agentCosts`, `agentLines`, linked by finish.js). It reuses evidence.js's one appender and tail reader,
  as friction.js does; a module of its own rather than ~120 more lines in friction.js, whose rule (a check's measured time
  against a budget) it does not share.
- **1.46** — no module (35 with the lazy ones, as in 1.45). One hook file, hooks/e2e-hook.js (the e2e fence: PreToolUse on the
  tester's 26 browser tool names, probe.js `e2eHookMatcher`), and one maintainer kit, evals/e2e-real/ (no eval case). The
  guards' floor lives where its parts do: the walk, the record's ONE parse and the floor (`gitSites`, `siteRecordRead`,
  `ratchetFloorOf`) in probe.js, read by the hooks before the engine loads and by the engine; its writers (`raiseFloor`,
  `setFloor`, `recordRevocation`, through `writeSite`) and the engine's readers (`approvalGuardState`, `guardFloor`,
  `ratchetedMeta`) in guards.js; `stateData` in state.js — THE read of a `.state.json`, which cuts an approval the record
  revoked (16-conventions.js refuses a raw read elsewhere). X-1's reading of another MCP server's arguments
  (`mcpPathArgs`, `nodeFileUrlPath`) is probe.js's too; `url` (its `fileURLToPath`) joins the Node core the zero-dependency
  rule lists.
- **1.47 (D0)** — no module. One hook file, hooks/schedule-hook.js (the schedule fence: PreToolUse on CronCreate and
  ScheduleWakeup); the schedule record and the grant's check are autopilot-hook.js's (`noteSchedules`, `scheduledPending`), the
  Stop hook calls the first. `rawLangOf` (a fence deny's language) moved from e2e-hook.js to hook-utils.js: both fences read it.

### The module rule
- **1.36** — engine/port.js, +port's fence (the anchors, the gate tasks.js applies, doctor's port-* checks, finish's re-check):
  a concern of its own rather than ~200 more lines in tasks.js / doctor.js, which link its six entries at call time.
- **1.18** — the split and the rule (load-time DAG, `__link(E)`, `CTX`). Measured (Windows, Node 24, p50 of 40 interleaved
  fresh processes; 1.17 → the first split → with the compile cache and the lazy pt-BR): guard hook 220 → 260 → 238 ms,
  `dev-spec status` 211 → 243 → 224, SessionStart 345 → 380 → 364, the stop hook on a "done" claim 252 → 284 → 231. The
  compile cache: ~1.4 MB for the engine, one file per module; 36 one-line files load in 51 ms with it against 23 ms without;
  the first process after an update writes it (45–60 ms, once). The stop gate's first pt-BR claim scan compiles the word
  maps: ~17 ms. Per-file cost on Windows ~0.65 ms (stat, realpath, open + read).
- **1.22 review** — rendering the built-in tracks' task headings loaded pt.js, es.js and pt-BR into every English `list`
  (50–65 ms): they moved into the corpus.
- **1.27** — exports only what crosses a module's boundary: `E` went from 2,083 names (1,214 of them exported and used only
  inside their own module) to ~860; 80 facade keys are read only by tests. probe.js, latin1-scan.js and operations.js
  joined mcp/lib beside the engine.
- **1.30** — dev-guardian's gate left evidence.js for its own module, guardian.js (~250 lines then; the cross-plugin contract —
  the launcher, the report reader, the verdict, the guard rules — has one home; one more file, ~0.65 ms per load).
- **1.30 (review 8, ds-maint finding 8 — measured, not done)** — the near-leaf tier no hook uses, loaded in every engine load
  (median of 21 fresh processes, the rest already loaded, compile cache on): dupes.js 1.9 ms, import/ 13.9 ms of ~75–100 ms. Not
  made lazy: dupes.js alone isn't worth a mechanism, and import/ is no leaf — trace.js links `inertOutsideCode` from
  import/common.js and the facade reads `IMPORT_TOOLS` / `STEERING_IMPORT_TOOLS` while it loads — so a lazy tier needs a second
  way to reach a name (call-time getters on `E`, the facade's entries defined after its wrap loop), the helper moved to a core
  module, and the "1.18 module rule" checks taught both. Worth it only alongside other work on index.js / spec.js.
- **1.30.1** — the lazy tier, done (The lazy tier): `inertOutsideCode` moved to markdown.js, the tool lists to scaffold.js, and the
  second way to reach a name is a call-time STUB per entry in `E` (no getter: the eager modules' `__link` and the facade's
  destructure read every name at once, and a getter would load the tier right there). Measured (Windows 11, Node 26, median of
  21 interleaved fresh processes, a loaded machine; 1.30.0 → 1.30.1): `require(spec.js)` in-process 102.9 → 86.3 ms; the process
  166 → 146; each hook on a payload taking its engine path — guard 195 → 167, approval 187 → 161, a spec save 202 → 189,
  SessionStart 203 → 187, observe 177 → 160, stop 253 → 246, plan 180 → 161 (a second set on a quieter machine: 97.6 → 80.2 ms
  in-process, every hook 12–29 ms faster). The Stop hook's engine path stays the slowest: ~60 ms of it is stopClaims, which loads
  every language's file to build the claim patterns.
- **1.43** — garden.js joins the lazy tier (`LAZY_ENTRIES` + `garden`, `gardenLines`; Layout names it): the garden runs only on
  `spec_doctor {all: true}` / `doctor --all`, never in a hook, so no eager load pays for it. Its links are bare `let` +
  `__link` like every lazy module's.
- **1.64** — release.js and comment-page.js join the lazy tier (`LAZY_ENTRIES` + `releaseReport`, `releaseFolder`, `demoHtml`,
  `commentDoc`, `commentHtml`, `commentMemo`, `commentResult`): the CLI's `release`, `demo` and `comment` and spec_export {format:
  "release"} alone ask them, never a hook.
- **1.45** — autopilot.js joins the lazy tier (`LAZY_ENTRIES` + `autopilotGrant`, `autopilotStep`, `autopilotPause`; 35
  modules in README's trees): a hook asks it, but only in a session the user granted the autopilot — without a grant the
  prompt, Stop and AskUserQuestion hooks make one lstat and load no mcp/lib module for it (10-guards-hooks-cost.js counts
  them), so no eager load pays for it. The docs pass named it in Layout and here (the chain had left both lists without it);
  Layout also names the seventh agent (spec-e2e-tester), the three new hook files (prompt, autopilot, readonly) and
  hooks.json's entries, each found by its hook file, never its place.

### The build
- **1.19 → 1.20** — rendering the corpus (1,165 texts plus pt-BR's twins: ~200 ms) was the largest slice of a hook or CLI
  call (1.19's SessionStart ~20 % slower than 1.18's for it); 1.20 renders it at build time and adds the opt-in bundle.
- **1.20 review** — a long-lived process (the MCP server) under which `git pull` / `npm run build` rewrote the sources AND the
  corpus trusted the new file for old code: the trust became the sources hash checked against the stats taken at load.
- **1.20 measured** (p50 of interleaved fresh processes, a 6-feature EN / PT / ES project; base → the corpus file → + the
  bundle). Windows, Node 24: SessionStart 431 → 301 → 304 ms (CPU 608 → 311 → 296); a cold `require(spec.js)` 180 → 173 → 126 ms
  (the bundle without the compile cache: slower than the modules). Docker Desktop bind mount, node:24-alpine: `require`
  637 → 692 → 238 ms, SessionStart 1,278 → 914 → 557 ms (the staleness check ~96 ms of it — 38 stats then, ~1 ms natively);
  node:18-alpine 742 → 665 → 367 and 1,353 → 1,073 → 697 ms. Rendering in-process ~95 ms (templateSets) + ~90 ms
  (templateSetsBr) + ~15 ms (templateTaskSet); reading the file ~2 ms. The bundle: 2.7 MB.
- **1.24 r6 I-I2 (review 6 finding I1)** — the other all-language sets (steering stubs, diagrams, section lines, bug slots,
  template requirements) joined the corpus: rendered on first use they loaded every language into English processes. The
  file grew from ~45 KB to ~129 KB (~0.8 ms to read). Measured (p50 of 11, a 52-feature English project, Windows 11, Node 24):
  doctor 423 → 339 ms, next-action 362 → 287, finish 382 → 314, catalog 364 → 296; status unchanged (214).
- **1.24 r6 I-I4** — the stop-claim filter, built with the corpus.
- **1.24 r6 B8** — `dev-spec bundle --out src/app.js` overwrote the user's file: now only a previous bundle, or `--force`.
  **1.24 r6 B-I1** — `spec.engineSource` records which engine loaded and why a bundle was skipped.
- **1.26** — no version in either generated file: until 1.25.1 both carried package.json's version, so every release
  rewrote them unchanged (and the runtime refused a current file stamped with another version). V8 coverage shows
  `engineVersion()`'s upgrade.js is outside the render, so the sources hash says everything the version could.
- **1.27** — the bundle holds the engine's helpers, probe.js and latin1-scan.js (41 files): a bundle without them loaded
  them from disk at their original path, outside the bundle's staleness stamp.
- **1.30.1** — the stop gate's lists (`stopGate`) joined the corpus: built from every language's table, they loaded pt.js, es.js
  and pt-br.js into every English Stop hook. Measured (median of 21 interleaved fresh processes, Windows 11, Node 26): the Stop
  hook on a claim 204.6 → 188.7 ms; the corpus grew from ~129 KB to ~152 KB.
- **1.42 (perf-8, DS-PERF)** — `glossLines` joined the corpus: the glossary check's built-in template lines rendered ~146 texts a
  language in each fresh process (636 builder calls for the four languages; −90–100 ms a language — measured by the critic in
  fresh processes; pt-BR keeps its ~88 ms of `toPtBr`). No hook reaches it: the one-shot CLI doctor / next / finish / clarify /
  approve and an MCP server's first such call. Its visible-lines rule moved with it (`glossVisibleLines`, ONE copy in markdown.js,
  quality.js's project templates read through it); quality.js keeps the keying and rebuilds a language's patterns when the corpus
  is dropped mid-process (it keys them on the lines array it got).
- **1.38.0** — `uiStateNames` joined the corpus (CRIT_4 must-fix 6): doctor's ui-states recognises a state-matrix row by a
  label of ANY language, and rendered, those labels loaded pt.js, es.js and pt-br.js into every English doctor of a +ui
  feature. The first list read whole rather than asked `.has()` (`<id>\t<label>` lines); `CORPUS_KEYS` holds it, so a corpus
  without it renders, and `localeLoaded` drops it with the rest (two 16-conventions-build fixtures); the corpus grew by ~1.5 KB.

### Config paths
- **v1.11** — `mcp/servers.json` replaced the root `.mcp.json` (CONNECTION_CLOSED in every maintainer session).
- **1.21** — `SPEC_MCP_APPROVAL_HOOK=on` in the plugin's registration.
- **1.23 review 5** — the `"cwd": "${CLAUDE_PROJECT_DIR}"` it carried was dropped: ignored by Claude Code, and honoured
  unexpanded it would have stopped the server from starting.
