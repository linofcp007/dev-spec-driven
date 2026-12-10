# The MCP server — tools, capabilities, arguments, protocol

Maintainer notes, one topic of the map in [CLAUDE.md](../../CLAUDE.md) — the index and the hard constraints.
What the server advertises and validates, and how it frames messages. The rules come first; how they came to be — the
releases and review findings — is in History at the end.

## MCP tools
The logic is the engine's (`mcp/lib/engine/`, behind `mcp/lib/spec.js`); `mcp/server.js` advertises the tools — 32, the
`tool`s of the operations table, 30 listed in plugin mode — and runs each through that table (`mcp/test.js` asserts the
count; a `tools/list` handshake lists them).
- **Local file operations only**: `.specs/`, or a read-only codebase scan (brownfield, `trace --code`, import) — no network,
  no command, no git. Scaffolders never overwrite a file; mutators edit only what they own (checkboxes, appended tasks, track
  sections and decisions, `.state.json` / `roadmap.json`, the generated files — `ROADMAP.*`, `SPECS.md`, `UPGRADE.md`,
  `RELEASE-NOTES.md`, `.specs/exports/*` — and copied templates), never spec prose. Cross-feature dependencies are
  cycle-checked and must name existing features.
- **The observed-run log** (`.execution/observed.jsonl`): only `hooks/observe-hook.js` writes it (`observeRun()`); no tool
  accepts an `observed` stamp from its caller.

### The description budget
`tools/list` is paid in context on every session. A description holds what a model needs to CHOOSE and CALL the tool —
purpose, when vs a neighbour, the key arguments, the rules an agent must act on (evidence before claims, approvals are the
user's, never force without consent, what a refusal means): ≤ 2,500 characters, one line, English; never a catalogue the
result carries (check ids, keys, reason codes), version history or a long example (`references/tooling-reference.md` holds
those). `mcp/tests/02-mcp-server.js` caps the whole list at `TOOLS_LIST_CAP` (45,000 since 1.36 — the 1.26 size + ~3% was 44,500;
History —, the CLI path counted as `dev-spec`); a new setting's argument takes its trimmed form (no property description
where an enum or the description's settings sentence says it); `mcp/tests/harness.js` and 17-docs pin some sentences (spec_complete_task's, spec_finish's,
spec_approve's). Every tool shares `PROJECT_DIR` but `spec_init` (`PROJECT_DIR_INIT`: how the folder is chosen); track
names share `TRACK_ITEM`.

### The operations
`OPERATIONS` (`mcp/lib/operations.js` — Node core only, requiring nothing: each surface hands it the facade) is ONE table
both surfaces run through, so a tool and its CLI command are the SAME call: one entry per engine operation (43, asserted by
`mcp/tests/02-mcp-server-tools.js`). The file's header documents the fields — `id`, `tool` (several operations of one tool
told apart by a `mode` or a `when(args)` test), `legacy`, `cli`, `engine`, `args` (`mcp`, `cli` / `pos`, `type`, `join`,
`cmd`, `parsed`, `modes`, `required`), `internal`, `cliOnly`, `call(S, dir, o)`: THE engine call, written once.
- **runTool has no dispatch of its own**: `forTool(name, args)` picks the operation, `run(op, spec, dir, "mcp", read, own)`
  reads its options by the shared rule (`options()`: a switch is true only when given true) and makes the call; runTool
  itself reads only `projectDir`. The CLI does the same through `c.call(id, given)` (cli/main.js). An option the operation
  doesn't declare is thrown. The CLI's options themselves derive from the table (1.30, `cliOptions(command)`: the args' `cli`
  flags in the table's order, then `cliOnly` — conventions.md → The CLI is one table and one call).
- `createFeature` / `completeTask` take an options object; their positional forms still work (told apart by type —
  `featureLocked` reads either).
- **A call may opt into what the engine's default leaves out** (1.38): `design-system`'s call passes `{uiPass: true}` beside
  `name` — the project report's UI-checks inventory (quality.md → UI checks → The project inventory) — while the engine's
  default runs none, so the suites' direct `designSystemReport(` calls keep their result and timings. Such an option is
  never an argument (no `args` entry: neither surface can turn it off) and both surfaces get it through the one call.
- **Parity is structural**: `mcp/tests/02-mcp-server-tools.js` (every tool and alias runs an operation, every argument mapped
  and typed, server.js calls no operation's engine function, each operation on twin projects answers MCP and the CLI alike)
  and `cli/tests/02-surfaces-parity.js` (every command runs one through `c.call` or is a known non-operation, every flag is
  mapped, no handler calls the facade itself).

### Folded tools
`spec_list` → `spec_status` without `name` (`listFeatures`); `spec_backlog` / `spec_depend` / `spec_milestone` →
`spec_roadmap_edit {kind}` (destructive: rm, dependsOn replaces; `spec_roadmap` stays the reader + ROADMAP.md writer);
`spec_catalog` / `spec_changelog` → `spec_export {format}`, running `catalog()` / `changelog()` — the very calls of `dev-spec
catalog` / `changelog --json`; `spec_coverage` → `spec_scan {coverage: true}`. The CLI keeps its commands (list, backlog,
depend, milestone, catalog, changelog, coverage); each mode is an operation. `spec_scan {duplicates: true}` (1.28) is a mode
of its own — the duplicate detector, `dev-spec dupes` — never a tool of its own (quality.md → Duplicate-code detector).

### Hidden aliases
`LEGACY_TOOLS` (server.js) keeps the seven old names callable: a call's arguments are checked against the OLD schema
(`toolDef()`: an old caller gets its old refusals), translated (`translateLegacy`), and the new tool runs and answers. Never
listed, never completed, no operation of their own — each is in the `legacy` of the operation it lands on;
`mcp/tests/02-mcp-server-tools.js` asserts alias = new tool = its operation's call. The reply is the old one too:
`spec_catalog` / `spec_changelog` translate to `includeBody: write !== true` — their 1.25.1 replies carried the markdown unless
writing (Lean replies leave it out of the NEW tool's only).

### Arguments by mode
`ARG_MODES` (server.js) is derived from the table (`argModes()`): a mode — of `kind`, `format` (default html) or `coverage`
(default false) — takes its operation's MCP arguments (export's `includeBody`: html / md only). Another mode's argument is
refused before anything runs: `inapplicable-arguments` (`inapplicable` [names]; `args.inapplicable` names what the mode
takes). A mode's `required` (depend → `name`) are `missing-arguments`; the mode key and `projectDir` go everywhere.
- **A second key (1.28).** A tool's operations may be picked by more than one key: the PRIMARY one (the fallback entry's, else
  the first's) and others — `spec_scan {duplicates: true}` beside `coverage`. `forTool()` / `argMode()` try the other keys
  first: given one of its values, its mode runs (`ARG_MODES[tool].alt` {key: {modes, required?}}, the primary's shape). A mode
  key given a value that picks no mode of its own (`coverage: false` beside `duplicates: true`, `duplicates: false`) is no
  other mode's argument; `coverage: true` beside `duplicates: true` is (`inapplicable` [coverage]).
- **A third key (1.35).** `spec_scan {designSystem: true}` is another `alt` entry (`argModes()` keeps one per key); it takes
  `name` only, and beside `duplicates: true` the first in the table's order is picked — the other key is then `inapplicable`
  (nothing runs).
- **spec_doctor's `all` (1.43, the garden).** `spec_doctor {all: true}` runs `garden()` (CLI `doctor --all` — the flag is the
  operation's `cliOnly`: no engine option takes it); without `all` (its fallback, false) the feature's doctor, whose `name` is
  that mode's `required` — the tool-level `required` went with it, so `spec_doctor {}` still refuses `missing-arguments` [name]
  and a forgetful agent never gets a project report. `all: true` takes no other argument (`name` beside it: `inapplicable`). A
  mode of an existing tool, never a tool of its own (~900 characters of tools/list): its description pays one sentence.

### Plugin mode's list
With `SPEC_MCP_APPROVAL_HOOK=on` (mcp/servers.json — the Claude Code plugin) `tools/list` omits `PLUGIN_UNLISTED`:
`spec_stop_check` (the Stop hook decides it) and `spec_log` (the CLI reads git). Both still answer `tools/call`.

### Lean replies
A result never carries its human rendering beside the same data: `spec_export` html / md without `write` returns `{bytes,
preview, truncated, hint}` (the first `EXPORT_PREVIEW_CHARS` of the markdown rendering) unless `includeBody: true`; catalog /
changelog leave their markdown out unless `includeBody`; `spec_upgrade` / `spec_templates` carry no `lines`
(`upgradeLines(r)` / `templatesLines(r)` render the CLI's report). The engine's default (the option omitted) keeps the
document for code callers; both surfaces pass the option (the CLI's `bodyWanted()`), so `--json` stays the MCP result.

## Capabilities
`initialize` advertises `tools`, `prompts`, `resources` (no `listChanged`, no `subscribe`) and `completions`; the logic is
`mcp/lib/prompts-resources.js`. `SPEC_MCP_PROMPTS=off|0|false|no` drops prompts (`prompts/*` → -32601) — mcp/servers.json
sets it for the plugin, whose slash commands are the same files (Claude Code would list each twice).
- **Prompts** = `commands/*.md`, read at runtime (a new command is a new prompt): the file name, its front-matter
  `description`, one optional `args` from `argument-hint` (front matter parsed by hand: BOM / CRLF, quotes, block scalars).
  `prompts/get` replaces `$ARGUMENTS` by split/join (`$&` stays literal) and `${CLAUDE_PLUGIN_ROOT}` by this clone, after a
  one-line localized preamble. CLI: `dev-spec prompts`.
- **Resources**: `specs://roadmap`, `specs://catalog`, `specs://steering/<file>`, `specs://feature/<slug>/<artifact>` (an
  ACTIVE feature's `RESOURCE_ARTIFACTS` — add a new artifact there). `resources/list` pages by `RESOURCE_PAGE` (500) with an
  opaque `nextCursor` (base64url of `o:<offset>`; another form → -32602). `resources/read` parses the URI segment by segment
  (percent-decoded; `..`, separators, `:`, control characters refused — never a URL parser, which resolves `feature/../x`),
  resolves features via `resolveFeature` / `existingFeature`, reads allowlisted names only, never through a symlink /
  junction out of `.specs/` (lstat + realpath).
- **Completions**: feature slugs for a prompt's one-word feature `args`; the values of `{slug}`, `{artifact}`, `{file}`.
- **Errors**: a bad prompt, URI or completion ref → -32602; a well-formed URI naming nothing → -32002 (`data.uri`). No
  projectDir in these requests: the default project (Protocol → the default project from roots), in its language. With NO
  default project (1.45.1 — Argument validation → projectDir) nothing of the server's folder is read: `resources/list` is
  EMPTY (review R5: clients list on their own, and Claude Desktop marks a server whose listing errs stale and reconnects it);
  `resources/read` and `completion/complete`, which name something of the project, answer -32602 with the `project-unknown`
  message (`data.code`, + `data.uri` for a read); prompts and the resource templates — the plugin's own text — answer in
  English, no project's language read.

## Human approvals over MCP elicitation
A guardrail on the approve paths, like the approval hook — not a sandbox.
- **What is asked.** While `meta.approvalGuard` is `ask` or `deny`, a client that declares `capabilities.elicitation` in form
  mode (`clientElicits`: `{}` or `{form: {…}}`, not `{url: {…}}` alone) is asked (`elicitation/create`) before an AGENT's
  approval runs — the calls the approval hook guards, by the same `spec.approvalGuardDecision()`: `spec_approve` (approve,
  revoke, `through`, force / waiver), `spec_feature` remove, `spec_feature` unprotect (1.36 — a protected test's lift) and
  protect `{accept: true}` (1.36.0 review 3 — a protected test's content accepted), `spec_init` lowering a protection,
  `spec_add_track {remove: true}` dropping +tdd / +ai.
- **`approvalPolicy()`** (server.js): nothing is asked with the guard off, for a projectDir runTool refuses, or at `ask` under
  `SPEC_MCP_APPROVAL_HOOK=on` (the plugin's hook asks — never twice); `deny` holds even there (a call that reaches the server
  got past no hook). Without elicitation `ask` runs and `deny` refuses (`humanRequired: true`; `command`, with `{plain:
  true}`, is the runnable line WITHOUT Claude Code's `! ` prefix). The level is the effective one (1.46): `spec.approvalGuardState`
  — the stricter of `.specs/roadmap.json` and the repository's record (claude-code-integration.md → The floor) —, the meta a
  change is judged against is `approvalMeta()` → `spec.ratchetedMeta` (an agent's `spec_init {guard: false}` after a rollback
  judged against what the guards hold), and a refusal whose level the record holds closes with `approvalGuard.held`.
- **The hand-off holds only where the hook can run (1.45.1, security).** Claude Code fills the plugin's `SPEC_PROJECT_DIR`
  (`${CLAUDE_PROJECT_DIR}`) with the session's folder, an absolute path (observed: claude 2.1.335, `C:/…/proj`, and
  `CLAUDE_PROJECT_DIR` the same folder); a host that leaves it — or `CLAUDE_PROJECT_DIR` — as anything that is no absolute
  path (`HOOK_ABSENT`: present and, trimmed, not `path.isAbsolute` — blank, a variable reference such as `${CLAUDE_PROJECT_DIR}` /
  `$NAME` / `%NAME%`, "undefined", "null", a relative or `~` path) is not Claude Code and runs none of the plugin's hooks
  (Claude Desktop leaves it unexpanded: the agent's approval at `ask` ran unasked). An absolute folder whose name holds `${` or
  `%…%` (`C:\work\50%off%sale`) is a folder: the hand-off holds (review R2 — 1.45.1's first form read any such substring as
  unexpanded and asked twice in Claude Code). There `approvalPolicy()` takes the server's own
  path: elicitation when the client has it; without it `ask` is refused like `deny` — `approvalGuard: "ask"`, `humanRequired`,
  the plain `command`, `approvalGuard.askNoHook` (nobody can ask the user here). An ABSENT variable is not this shape: a
  config the user wrote with `SPEC_MCP_APPROVAL_HOOK=on` and no `SPEC_PROJECT_DIR` keeps the hand-off (the 1.21 / 1.22 rows).
  `HOOK_ABSENT` is its own predicate, never the default-project rule's (`noDefaultProject`).
- **The question** (`msg.elicit`, the feature's language): the action `summary`, naming the slug the engine resolves
  (`opts.resolveFeature`), never the raw argument, plus the gate from a **dry run** (`spec.approvePhase(…, {dryRun: true})` —
  gates-and-approvals.md → the dry run); a remove's says how much it deletes (`elicit.removeSize`). A gate that refuses
  anyway, an error or a fast-forward with nothing to do is answered as it is — NOBODY is asked. An unprotect (1.36) is checked by
  its own dry run first (`spec_feature {…, dryRun}`: a test file inside the project, a reason — `reason-required` / `not-a-test` /
  … answer as they are) and its question quotes the reason the engine would record (one line, ≤ 200 characters shown —
  `elicit.unprotect`); an approve records the lift with `confirmed`. An accept (protect `{accept: true}`, 1.36.0 review 3) takes
  the same path — its dry run carries `accept: true` and the file's `hash`, passed back as `preview` {hash}: a test rewritten
  while the question waits is refused `changed-since-preview` (1.36.0 review 4) —, its question `elicit.accept`.
  `requestedSchema`: `approve` (boolean, default false, required) + `note` (≤ 500).
- **Only `action: "accept"` with `content.approve === true` runs the call**, recording `confirmation` {via: "elicitation",
  at, note?} as `confirmed` (`confirmationOf()`, gates.js — never a tool argument) and passing `preview`, what the dry run
  judged: content edited, another approval recorded, an unnamed check failing or other facts to waive (1.48) by then records
  nothing (`changed-since-preview`). A remove's preview is its folder's `featureFolderFingerprint()` (identity kept across a
  rename, every entry), compared under the folder's lock (`removeFeatureLocked`).
- **Any other answer** — decline, cancel, accept without approve (`elicit.unapproved`), a client error, none within
  `DEV_SPEC_ELICIT_TIMEOUT_MS` (5 min, ≤ 1 h) — is `{ok: false, declined: true, …}`, nothing recorded. `confirmed` goes only
  on a result that isn't `ok: false`.
- **Cancellation**: the waiting call is an `inflight` entry; the client's `notifications/cancelled` withdraws its question,
  records nothing and gets NO reply (MCP). **Progress**: a call with `_meta.progressToken` gets `notifications/progress`
  (`elicit.waiting`) every `PROGRESS_EVERY_MS` (10 s) while it waits.
- **Known limit — `SPEC_MCP_APPROVAL_HOOK=on` at `ask`** (documented, not changed): if the hook doesn't run IN Claude Code
  (`disableAllHooks`, a managed policy, a hook that failed open) the call runs unasked — eliciting would ask twice where it
  did (no hook→server stamp tells them apart). For a guard that holds with hooks disabled: `approvalGuard: deny`. The
  hand-off holds only where the project variable came as an absolute folder (above); a host that leaves it unexpanded, empty
  or as other text is no longer this limit. A hookless host that fills it with an absolute folder still is — a hand-written
  config copying the plugin's `SPEC_MCP_APPROVAL_HOOK=on` beside a real `SPEC_PROJECT_DIR`, or a future Claude Desktop that
  resolves `${CLAUDE_PROJECT_DIR}` per chat without running hooks (its log says the desktop bridge has no project yet).

## Argument validation
`tools/call` arguments are checked against the tool's advertised `inputSchema` (an alias: its old one) before anything runs —
over the SCHEMA's keys, never the caller's (`__proto__` is ignored); an absent or `null` value is "not given". In order:
1. **`arguments` not an object** → `invalid-arguments`.
2. **Folding** (`foldEnumArgs`): the enums the engine case-folds (`phase`, `lang`, `kind`, `action`) are trimmed + lowercased
   to their member, a `lang` alias canonicalized (the CLI passes `Design` / `PT` straight through); `spec_import`'s `tool`
   stays exact (`EXACT_ENUMS`). A schema `type` is ONE string, never a list (some clients reject one): a boolean becomes
   `"on"` / `"off"` for an on / off enum (spec_init `guard`), `"true"` / `"false"` for a `BOOL_STRING_ARGS` string
   (`spec_create {branch}`).
3. **Unknown arguments** (`unknownArgs`) — a misspelt key must never change what the call does: refused, with a did-you-mean
   (`ARG_ALIASES` — feature → name, task → number… — else `spec.closestName`: optimal-string-alignment, ≤ max(1, ⌊length /
   3⌋) edits, the CLI's flag rule, suggestTrack's too), before the required check (`nmae` reads as unknown with its fix).
   Nested keys too, by path (`tasks[0].verfy`), unless `additionalProperties` (spec_init `checks`). Every `mcp` argument of a
   tool's operations must be in its schema (02-mcp-server.js checks the table).
4. **Required** (`missingArgs`): `required` (a blank string is not given, except `EMPTY_OK`), nested ones by path
   (`evidence[0].command`), a `REQUIRED_ONE_OF` group (spec_import: `path` or `text`, `unless` a steering tool —
   `spec.STEERING_IMPORT_TOOLS`) and the mode's.
5. **Types** (`invalidArgs`): `integer` = a *safe* integer (`1.9` / `1e21` never become task 1), `enum`, `minimum`, `maximum`
   (`spec_next_task.max` ≤ 8), `minItems`, items, nested properties. A task `number` has `minimum: 0` (next serves a
   hand-written task 0); the engine refuses the CLI's raw words alike (`msg(lang).args` — conventions.md → CLI boolean
   switches).
6. **The mode** (an alias translated first): `inapplicable-arguments` (Arguments by mode).
7. **projectDir** (below). The engine validates the rest (track names, AC IDs, paths).

### projectDir
`projectDirArg` reads it with no fs call first (`parseProjectDir`, over `HOOK_UTILS.parseProjectDir` / `fileUriToPath` of
hooks/hook-utils.js — the approval hook's own parser):
- **Not given** — absent, blank, an unexpanded variable (`spec.unexpandedVar`: any `${`, a leading `$NAME`, `%NAME%`) → the
  client's root when roots gave the default project, else left out — unless there is NO default project (1.45.1,
  `noDefaultProject()`): refused `project-unknown` before anything runs (the message, in English — no project, no language —,
  tells the model to ask the user for the folder and pass it as an absolute projectDir on every call). No default project:
  no usable SPEC_PROJECT_DIR / CLAUDE_PROJECT_DIR, no root, and the folder the engine resolves from the cwd (the nearest
  dev-spec project at or above it, else the cwd) is no dev-spec project that is no filesystem root / home / system folder
  (`spec.notProjectFolder`, probe.js) — while (`host`) a project variable came unexpanded (Claude Desktop leaves the plugin's
  `${CLAUDE_PROJECT_DIR}` as written and starts the server in its own folder: `C:\Windows\System32`, `/` on macOS) or
  (`folder`) that folder is a root, the home or the system folder (a hand-written config without the env; a project an
  older version scaffolded there is never worked on silently). An ordinary cwd with no variable left unexpanded is the default,
  as before — a BLANK variable is not set, never `host` (a config that writes `"SPEC_PROJECT_DIR": ""`; review R4's row).
  `initialize` says it once in its instructions (only then — no roots declared). The system folder is `%SystemRoot%` /
  `%windir%` from the server's env; with neither (a host that scrubs the env) it is `C:\Windows` (review R6 — a Windows
  installed on another drive is then not seen). Not an app's install folder (no property tells one apart): the plugin is
  covered by `host` wherever its host starts it.
- **Refused before ANY fs call**: a `..` segment (`project-dotdot`); a network or device path (`isNetworkPath`:
  `\\host\share`, `//host/share`, `\\?\UNC\…`, `\\.\UNC\…`) or a `file://` URI naming a host (`project-network`) — no SMB
  connection to a host a call names; `\\?\C:\…` and `\\wsl$` / `\\wsl.localhost` are local; a `file://` URI that is no local
  folder (`project-uri`).
- A local `file://` URI is its path; a relative path resolves from the client's root (when roots chose the default) or the
  server's folder — with no default project and no root, it has nothing to resolve from: `project-unknown` (1.45.1; `~/…` is
  absolute). The folder must EXIST, like the CLI's `--project`: `project-missing` (only `spec_init` creates one),
  `project-not-dir`. The default projectDir and the CLI are not restricted.
- **spec_import** returns what it reads, so an explicit projectDir that isn't the default project (`sameFolder`) must hold a
  dev-spec `.specs/` (`spec.isDevSpecDir`, `SPECS_REQUIRED`), else `project-no-specs` (templates-imports-exports.md →
  spec_import stays inside the project) — as the `initialize` instructions say ("Everything is local: writes stay in the
  project's .specs/ (and .specs/ in the git common dir), reads inside the project …" — 1.46 named the one write outside it:
  the repository's record, the guards' floor, claude-code-integration.md → The floor; 02-mcp-server.js pins the sentence). The
  record is `<git common dir>/.specs/roadmap.json`: the project's own `.git/.specs/` in a plain clone, the main checkout's
  `.git/.specs/` in a linked worktree, the superproject's `.git/modules/<name>/.specs/` in a submodule — so the sentence names
  the common dir, never `.git/` (1.46 fix round 1, R1-PROSE-09: 2 bytes shorter than its first wording, within S6's +38 B).

### Stable codes
An argument error is the tool's JSON `{ok: false, error, code, …}` (`argError`, `isError: true`): `unknown-argument`
(+ `unknown` [{argument, didYouMean?}]) · `missing-arguments` (+ `missing`) · `invalid-arguments` (+ `invalid`, the paths) ·
`inapplicable-arguments` · `project-dotdot` · `project-network` · `project-uri` · `project-missing` · `project-not-dir` ·
`project-no-specs` · `project-unknown` (1.45.1). Callers branch on the code (English); the message is in the project language. The feature resolver's
refusals carry `feature-not-found` · `feature-name-invalid` · `feature-name-reserved` · `feature-linked` (1.41.1: the
name reaches a feature folder that is a link — `linked: true`, `path`), on every tool and the CLI's `--json`.
An argument the ENGINE refuses (the CLI hands it the raw word the schema would have refused over MCP — depend's order, a
backlog action, impact's phase, a task number) answers in the validator's words with the same code (`invalid-arguments` +
`invalid`); `spec_approve` without a phase is `missing-arguments` [phase] on both surfaces (the CLI no longer stops it as
`usage`). A blank `name` on spec_status lists, as `status "  "` does; an empty `text` beside a feature lints the feature, as
`ears <f> --text ""` does.
- **A tool that THROWS** answers JSON too: `toolFailure()` → `args.toolFailed`, the error's code (e.g. ENOTDIR).
- **Compact results**: the result text is `JSON.stringify(out)`, unindented (`toolReply`) — indentation was ~22% of what an
  agent pays per reply; clients parse JSON, nothing reads the layout.

## Protocol
- **Framing.** Newline-delimited JSON over stdio. Input splits on `\n` ONLY (a `StringDecoder` keeps multibyte characters
  whole; a trailing `\r` is dropped) — never `readline`: it also splits on U+2028 / U+2029, legal raw in JSON strings, and
  cut a request in two; replies escape both (`frame()`). Past `MAX_MESSAGE` characters (32 MiB; `DEV_SPEC_MCP_MAX_MESSAGE`,
  ≥ 1024) a message gets -32600 once (`args.tooLarge`) and the rest of its line is skipped. On stdin close the server exits
  after its flush.
- **`initialize`** echoes a supported `protocolVersion` (`SUPPORTED_PROTOCOLS`: 2024-11-05 … 2025-11-25), else the latest;
  default `2024-11-05`. Its instructions name spec_next_action as the "where am I / what now?" call (spec_status {} for the
  features) and state the approval loop — per phase the artifact, spec_doctor, spec_approve on the user's explicit yes —, the
  one place a client without the skill reads it; the prompts they name are prompts/list's (a test parses them). They are paid
  in every session: no catalogue there.
- **Messages.** No `id` member = a notification: no reply, no tool run. An `id` that isn't a string or an integer → -32600
  (id null); no string `method` → -32600, except a client's response (`result` / `error`), ignored whatever its id. A batch
  gets ONE array; malformed input -32600 / -32700; an unknown method -32601; an unknown tool -32602 (`args.unknownTool`).
- **Server-initiated requests** (an approval waiting for the user, a request waiting for the client's roots): `clientRequest()`
  writes `{id: "dev-spec-<n>", …}` straight to stdout (never into a batch) and keeps its handler in `serverRequests`; the
  client's response settles it, as do a timeout and `cancel()` (sending `notifications/cancelled`, unless a `late` handler —
  roots/list's — keeps listening). Other requests are answered meanwhile; a late reply goes where its request came from
  (`sendTo(sink, …)`), and a batch's array waits for all of it (`onLine`).
- **The default project from roots.** With no usable SPEC_PROJECT_DIR / CLAUDE_PROJECT_DIR (`envDirSet`), a client that
  declares `capabilities.roots` is asked `roots/list` ONCE, on the first `NEEDS_PROJECT` request (`rootsPending()`,
  `deferUntil()`). Its first LOCAL `file://` root (`fileUriToPath`: no host but localhost, no `..`, a drive on Windows) is
  `rootsDir`: the projectDir of a call without one, the base of a relative one, the project of resources / prompts /
  completions (`defaultProjectDir()`). No usable root, an error or no answer within `ROOTS_TIMEOUT_MS` (5 s;
  `DEV_SPEC_ROOTS_TIMEOUT_MS`, ≤ 60 s) → the cwd until `roots/list_changed`, though a later answer still counts unless another
  ask started since (`rootsGen`) — unless that cwd gives no default project (1.45.1: Argument validation → projectDir,
  `project-unknown`). The engine's `resolveProjectDir` is untouched.
- **The feature-lock wait.** The engine is synchronous, so a call waiting for a lock another LIVE process holds
  (conventions.md → the locks) freezes the whole server: the server sets `DEV_SPEC_LOCK_WAIT_MS` to `MCP_LOCK_WAIT_MS` (2 s)
  unless the user set it (the engine reads it per acquisition, `lockWaitMs`), then answers the usual busy refusal (`busy:
  true`). The CLI and the hooks keep 10 s.

## History
How the rules above came to be, section by section — grep a release (`1.21.1`) or a finding id (`M8`, `r6 B3`) here.

### MCP tools
- **1.14 F1** — the observed-run log: only the observe hook writes `.execution/observed.jsonl`, so no tool can forge an
  `observed` stamp.
- **1.23** — the description budget: `tools/list` had grown to ~124k characters (~31k tokens); descriptions cut to what it
  takes to choose and call the tool brought it to 76k.
- **1.24 r6 A5** — `projectDir` described on every tool (`PROJECT_DIR_INIT` for spec_init, the shared `PROJECT_DIR`
  elsewhere).
- **1.26 (the context diet)** — 38 tools / 75,909 characters → 32 / ~43,000; `TOOLS_LIST_CAP` set at that size + ~3%. Seven
  tools folded into modes of four (spec_list, spec_backlog, spec_depend, spec_milestone, spec_catalog, spec_changelog,
  spec_coverage), each kept callable as a hidden alias checked against its old schema; `ARG_MODES` added; plugin mode stopped
  listing `spec_stop_check` / `spec_log` (~2k characters every session). Lean replies: a template-only feature's HTML export
  was ~18.5k characters per call (now a preview unless `includeBody`); spec_upgrade / spec_templates dropped their `lines`.
- **1.27** — the operations table (`mcp/lib/operations.js`, 40 entries) both surfaces run through: runTool lost its own
  dispatch, the CLI's handlers call `c.call(id, given)`, `ARG_MODES` is derived from it (`argModes()`); `createFeature` /
  `completeTask` take an options object; the structural parity tests (`mcp/tests/02-mcp-server-tools.js`,
  `cli/tests/02-surfaces-parity.js`).
- **1.28** — `spec_scan {duplicates: true, name?, minLines?, tests?}`, the 41st operation (`dupes`), a mode on a second key
  (`alt`) — ~490 characters of tools/list (+ spec_doctor naming the m / l Reuse gate), ~200 of them paid back by trimming
  other descriptions (43,272 → 43,611).
- **1.29** — `spec_init {guardian}` and spec_finish's evidence `report` (dev-guardian's gate, ~260 characters) paid back in full
  by trimming spec_scan's, spec_import's, spec_tracks', spec_roadmap_edit's and spec_export's descriptions: still 43,611.
- **1.30 review 8 (ds-engine 6)** — the hidden aliases `spec_catalog` / `spec_changelog` had lost their document: 1.26's lean
  replies made `spec_export` leave the markdown out unless `includeBody`, and the aliases (whose old schema has no `includeBody`)
  translated without it — "the old names still work" held for the call, not the reply. They translate to `includeBody: write !==
  true` now.
- **1.35** — `spec_scan {designSystem: true, name?}`, the 42nd operation (`design-system`), a mode on spec_scan's third key;
  steering_scaffold names design-system.md and spec_finish says it writes the registry. ~520 characters of tools/list, not
  paid back (about 44,100 of the 44,500 cap): the next argument trims wording first.
- **1.38** (chain P) — `design-system`'s call opts into the project's UI-checks inventory (`{uiPass: true}`), an engine
  option no argument exposes: the 204 direct `designSystemReport(` calls of the suites (81 of them timing checks) stay on
  the engine's default, no pass (CRIT_X D4 — the alternative, a `{uiPass: false}` seam in every timed call, was the design's).
  tools/list: 0 characters.
- **1.36** — four opt-in settings, each in its trimmed form: `TOOLS_LIST_CAP` 44,500 → 45,000. The review panel's
  `spec_init {reviewModels}` is a bare `{type: "array", items: {type: "string"}}` plus "`reviewModels` (2–3 review models,
  diverse or [])" in the settings sentence: +109 characters (44,123 → 44,232); the design's described property was +214.
  The fast check's `spec_init {fastCheck}` is a bare `{type: "string"}` plus "`fastCheck` (a check run after each edit)": +73
  (44,232 → 44,305); the design's two described properties (with a block-mode gate, cut) were ~+160.
  The protected tests (guard tests): `spec_init {guard}` gains `tests` in its enum and "tests = scope + protected tests" in its
  description; `spec_feature` gains `protect` / `unprotect`, bare `file` / `reason` properties and one clause: +227 (44,305 →
  44,532); the design's described properties were ~+507.
  +port: 85 characters — `port` in `TRACK_ITEM` (spec_init, spec_create, spec_import) and in spec_classify's /
  spec_add_track's lists, and "+port: one after an unverified [PORT] task" folded into spec_complete_task's bugfix
  sentence (no sentence of its own).
- **1.36.0 review 3** — the accept: `spec_feature` gains a bare `accept: {type: "boolean"}` and "or protect it with `accept`
  — its current content authorised —," in its protect / unprotect clause: +93 (44,617 → 44,710), under the 45,000 cap.
- **1.41.0** — the lesson kind (the gardening round's one tools/list spend, its reserve 235): `spec_decide`'s kind enum +
  `lesson`, its now-redundant description dropped (the enum says it), bare `cause` / `target` strings (the refusal lists the
  five codes — an enum was +156) and "(a decision, a discovery or a lesson — a finding's `cause` and `target` file)": +64
  (44,701 → 44,765). The round's other items — the friction budget, METRIC lines, W, the pruning pass, Reference Examples —
  spend 0 here: their prose lives in the references (verification.md, subagent-execution.md, tooling-reference.md).
- **1.42 (UX-01, UX-20)** — spec_doctor no longer "decides whether a feature can advance a phase" (`readyToAdvance` is no fail
  anywhere, a later phase's included; the next approval's own checks are `nextGate`): −18; spec_next_task picks "by section,
  then by number", not "in number order": +11 — 44,765 → 44,758 of 45,000. Dropping `PROJECT_DIR`'s description (−961, the
  1.24 r6 A5 row) was cut: no chain of the round needed the room. SKILL.md 15,260 → 15,256 of 15,360 (UX-01 −14, UX-16 +10).
- **1.43 (the garden)** — `spec_doctor {all: true}`, a mode of an existing tool (a tool of its own was ~900 characters of
  tools/list): one sentence of description beside trims, +33 as the test counts (44,806 → 44,839 of 45,000; the cap
  unchanged). The flag is the garden operation's `cliOnly` (`--all`), not an `args` entry: a tool's mode key is no
  operation's argument (spec_scan's `coverage` / `duplicates` / `designSystem` aren't), so argModes() needed no special case.
  The tool-level `required` moved into the feature mode, so `spec_doctor {}` still refuses and a forgetful agent never gets
  a project report. 42 → 43 operations (02-mcp-server-tools.js).

### Capabilities
- **1.14** — no longer tools-only: prompts (`commands/*.md`) and the `specs://` resources.
- **1.16** — `completions {}` (completion/complete).
- **1.23** — `resources/list` in pages (`RESOURCE_PAGE`, `nextCursor`); until then a hard cap of 500, the rest reachable only
  through the templates.

### Human approvals over MCP elicitation
- **1.21 F1b** — introduced: a client that can elicit is asked before an agent's approval runs, previewed by a dry run, the
  answer recorded as `confirmed`; without elicitation `ask` runs as before and `deny` refuses.
- **1.21 review A4** — the `deny` refusal's `command` became the plain line (`{plain: true}`): the `! ` prefix is Claude
  Code's, unrunnable in PowerShell / cmd.exe; the Claude Code hook keeps its `!` form.
- **1.21 review A6** — `confirmed` only on a result that isn't `ok: false` (a fast-forward a later gate stopped carried it;
  the phases it approved carry their own `confirmed` in .state.json); an accept without approve got its own text instead of
  "declined".
- **1.22 review** — at `deny`, `SPEC_MCP_APPROVAL_HOOK=on` no longer waves the call through (one that reaches the server got
  past no hook: disableAllHooks, a managed policy, a hook that failed open); the confirmation carries the dry run's `preview`,
  so content edited while the question waited is never recorded as approved.
- **1.23** — the question (and `command`) name the slug the engine resolves, never the raw argument; `spec_feature` remove is
  previewed with a folder fingerprint — the confirmation used to delete a feature renamed into the name while the question
  waited; cancellation — the call used to keep waiting and record the approval of a call the client had given up on (a client
  tool-call timeout shorter than the 5-minute question); progress notifications while a question waits.
- **1.24 review 6** — `spec_add_track {remove: true}` turning +tdd / +ai off is asked like any approval (the gates they
  carry); a revoke is previewed (`approvedAt` / `withdrawn`), so an approval recorded meanwhile is not revoked in its place.
- **1.24 r6 A-I8** — a remove's question says how much it deletes (`elicit.removeSize`).
- **1.25.1 review 7** — the Known limit (`SPEC_MCP_APPROVAL_HOOK=on` at `ask` with the hook not running) documented, not
  changed: eliciting there would ask twice without a hook→server handshake.
- **1.36** — `spec_feature` unprotect (a protected test's lift, guard tests) is asked like a removal, after its own dry run (a
  refusal anyway asks nobody); its question quotes the reason; the internals `confirmation` and `dryRun` joined spec_feature's.
- **1.36.0 review 3** — spec_feature protect `{accept: true}` (the accept: a protected test's current content re-baselined) is
  asked the same way — the dry run first, `elicit.accept`.
- **1.36.0 review 4** — the accept recorded the test's content at the answer, not the one the question was about: its dry run's
  hash is the `preview` now (changed-since-preview, as approve and remove).
- **1.45.1 (security, the Claude Desktop report)** — `SPEC_MCP_APPROVAL_HOOK=on` handed `ask` to Claude Code's approval hook in
  every host: Claude Desktop installs the plugin, runs none of its hooks, offers no elicitation and leaves `${CLAUDE_PROJECT_DIR}`
  unexpanded — an agent's approval at `ask` ran unasked there. `HOOK_ABSENT` (the project variable present and no absolute
  path) takes the server's own path; `ask` without elicitation is refused (`askNoHook`). The listing (`PLUGIN_UNLISTED`)
  is unchanged: Desktop still lists 30 tools. Review 1: the first form (blank, or any `${` / `%NAME%` substring) asked twice in
  Claude Code for a real folder named `50%off%sale` (R2) and kept the hand-off for "undefined" / "null" / relative text (R3) —
  now "not an absolute path", one property for both.
- **1.46 RATCHET** — `approvalPolicy()` read `approvalGuardLevel` and `approvalMeta()` the tracked roadmap.json, so after a
  rollback the server judged an agent's `spec_init` lowering against the rolled-back file. Both read the floor now
  (`approvalGuardState`, `ratchetedMeta`), the refusals (`deny`, `denyMcp`, `askNoHook`) take the record's `held` clause, and
  the `initialize` instructions name the one write outside the project (Argument validation → spec_import; 02-mcp-server.js
  pins the sentence, +36 bytes).

### Argument validation
- **1.12** — the MCP accepted `Design` / `PT`; `foldEnumArgs` keeps it so.
- **1.14** — `guard` gained `scope` and became a string enum; the pre-1.14 `guard: true` keeps working through the boolean →
  `"on"` / `"off"` fold.
- **1.22 review** — a task `number` got `minimum: 0`: `-1` read "must be an integer", and refusing 0 looped next → complete.
- **1.23** — a tool that throws answers JSON (`toolFailure()`; it was the bare text `ERROR: <message>`); the CLI refuses an
  unknown flag.
- **1.23 review L14** — projectDir must exist, like the CLI's `--project`: spec_create into a mistyped path built the whole
  tree there, the list (`spec_status` without name, then spec_list) on a file answered `{exists: false}`, a `file://`
  projectDir ended in ENOENT.
- **1.24 r6 A1** — unknown arguments refused. They were ignored, and a misspelt key changed what the call did:
  `spec_approve {revoked: true}` RE-APPROVED changed content, `spec_task_brief {task: 3}` briefed the next task,
  `spec_export {feature}` exported the whole project.
- **1.24 r6 A2 / A3** — projectDir read without any fs call; a network path refused before any (an SMB connection to a host
  a call names, a hang on an unreachable one); an unexpanded variable is any `${` / leading `$NAME` / `%NAME%` — only a whole
  `${VAR}` was caught, so with roots `$HOME` / `${workspaceFolder}/` went to the server's cwd; a relative projectDir resolves
  from the client's root — it went to the server's cwd, and `.` from Claude Desktop scaffolded the app folder.
- **1.24 r6 A5** — `maximum` checked (`spec_next_task.max` ≤ 8, the message "between 1 and 8").
- **1.24 r6 A-I2** — every argument error carries a stable `code`.
- **1.24 r6 A-I1** — compact results: on a realistic feature (core +tdd +saas +sec — spec_doctor, spec_status,
  spec_task_brief, spec_next_action, trace_check {matrix}, the list, spec_roadmap, spec_create {includeBody}) the replies went
  from 40,529 to 31,435 characters (−22%; trace_check −42%, spec_status −32%; create's embedded markdown barely changed).
- **1.25** — `REQUIRED_ONE_OF`'s `unless` (a steering import defaults its path); `BOOL_STRING_ARGS` for `spec_create
  {branch}`.
- **1.25.1 review 7** — nested unknown keys refused (`verfy` appended a task with no `_Verify:_`, which then ticked "verified,
  nothing to verify"; `evidence[0].sumary` dropped the summary); nested required keys (`evidence: [{}]` reached the engine as
  "'undefined' is not a project check"); `minItems` (`tasks: []` appended nothing); projectDir parsing moved to
  hooks/hook-utils.js and shared with the approval hook, which read a `file://` URI as a relative folder and let an approval
  of that project through; spec_import needs a dev-spec project behind an explicit projectDir — `{projectDir: "<home>/.aws",
  path: "credentials"}` returned the credentials; the `initialize` instructions corrected (the old "All file ops are local to
  the project's .specs/ directory" was not true of the scans and the import); the feature resolver's refusals got their codes
  (they were `{ok: false, error}` alone).
- **1.26** — `inapplicable-arguments` (Arguments by mode): another mode's argument used to be another tool's, an unknown one.
- **1.30 review 8 (ds-engine 8)** — the edges where the CLI's `--json` and MCP differed: `status "   "` refused
  (`feature-name-invalid`) where spec_status listed; `ears login --text ""` answered "No text provided." where ears_validate
  linted the feature; `depend --order abc` / `1.5`, `backlog frobnicate` and `impact --phase nope` refused with no code (impact
  in words of its own); `approve login` was `usage` on the CLI and code-less over MCP.
- **1.45.1 (the Claude Desktop report)** — `project-unknown`: Desktop starts a plugin's server in its own folder
  (`C:\Windows\System32` for the MSIX app — elevated under the built-in Administrator, so the writes succeeded —, `/` on
  macOS), sends no roots and leaves `${CLAUDE_PROJECT_DIR}` unexpanded: `spec_init` / `spec_create` without a projectDir
  scaffolded `.specs/` in System32, and a relative projectDir resolved there. The report's rule took a dev-spec project at
  the cwd as the default whatever its folder; 1.45.1 also refuses one at a root / home / system folder (one an older version
  scaffolded in System32 would have been worked on silently). resources/read and completions answer the same refusal;
  resources/list is empty (review R5: an error there made Desktop mark the server stale). Review R6: with no SystemRoot /
  windir in the env, the system folder is C:\Windows. Not changed: the CLI (user-driven), the hooks, the tool list and its
  descriptions (the refusal and the instructions' one conditional sentence carry it).

### Protocol
- **1.21 F1b** — the first server-initiated request (`elicitation/create`): the server answers other requests while one
  waits, and a batch's array waits for its late replies.
- **1.23** — `2025-11-25` supported; `MAX_MESSAGE` (a line growing past it grew until the process died); notifications that
  change state (`cancelled`, `roots/list_changed`); the default project from roots — without SPEC_PROJECT_DIR /
  CLAUDE_PROJECT_DIR it was the server's cwd, an app or home folder where spec_init scaffolded `.specs/`.
- **1.24 r6 A2** — the unexpanded-variable rule widened for a call relying on the roots (Argument validation above).
- **1.24 r6 A6** — the feature-lock wait: a call waiting for another process's lock (a CLI `done`, another editor's server)
  froze the whole server — pings, every tool, a pending approval's reply — for `DEV_SPEC_LOCK_WAIT_MS` (10 s); the server now
  waits `MCP_LOCK_WAIT_MS` (2 s), where the client retrying beats a frozen server.
- **1.25.1 review 7** — a `roots/list` timeout no longer cancels the request: a later answer was dropped and the cwd stayed
  the default for the session (`late` handler, `rootsGen`).
- **1.42 (UX-03)** — the instructions said "spec_create …, then spec_status / spec_next_task / spec_complete_task to drive
  execution", skipping the approval loop a skill-less client never reads elsewhere, and named `spec-impact`, a prompt folded
  into `spec-change` in 1.26. The loop in its tightened form (+120 characters per session: spec_approve's description already
  carries the consent rule) and the spec_status pointer; llms-install.md's rule-file step is no longer "(Optional)".
- **1.45.1** — with no default project and no roots declared (Claude Desktop), `initialize`'s instructions end with one
  sentence: ask the user for the folder and pass it as projectDir on every call. Paid only in that host; Claude Code's
  instructions are unchanged.
