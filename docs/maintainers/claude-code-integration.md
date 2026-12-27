# Claude Code integration — hooks, guards, commands, status line

Maintainer notes, one topic of the map in [CLAUDE.md](../../CLAUDE.md) — the index and the hard constraints.
The hook rules, guard mode (edit guard), the human approval guard, the status line, user defaults, MCP annotations and
the plan-mode bridge. The rules come first; how they came to be — the releases and review findings — is in History at the
end. The hooks.json rule is in CLAUDE.md; the scope guard's, in tasks-and-evidence.md → End-of-turn evidence gate and scope
guard. A hook's process I/O and folder lookups follow conventions.md — flush stdout before exiting (never `process.exit()`
right after a write), a feature's folder through `resolveFeature()` / `existingFeature()`.

## Hooks and commands
- **The working agents list `Bash, PowerShell`.** spec-implementer, spec-simplifier, spec-reviewer and spec-verifier run
  `_Verify:_`, `git diff` or a test, and the shell tool differs by platform (Windows without Git Bash has only PowerShell). An
  unresolved `tools:` entry is dropped (only an all-unresolved list blocks the launch), so naming both is safe; the names are
  the exact strings of permission rules and hook matchers. spec-critic has no shell (read-only). spec-verifier reports no run,
  so the stop gate's SubagentStop matcher leaves it out (`^(dev-spec-driven:)?spec-(implementer|simplifier)$`); the second
  SubagentStop entry, the observe hook's cost recorder (1.42), takes all seven (its alternation is agents/*.md's stems — a property
  in mcp/tests/09-evidence-agents.js, so a new agent fails there until the matcher names it). Descriptions stay ≤ ~250
  characters — what the agent does and when, never "see the agent body" (the dispatcher sees only the description). The critic
  runs on `model: inherit` (one judgment-heavy dispatch per gate), the agents dispatched in bulk on `sonnet` — but the UI
  reviewer (1.32), which inherits too: a judgment on images, one dispatch per UI task.
- **Fresh reviewers: `omitClaudeMd: true` (1.31)** on spec-critic and spec-verifier (and, 1.32, spec-ui-reviewer: `tools: Read,
  Glob`, images in, no shell — the controller captures) — they start without the user / project /
  local CLAUDE.md files (Claude Code 2.1.271+; an older version ignores the key and they load them as before). A reviewer
  that judges an artifact or a finding must not inherit the author's context; a rule it needs is in the steering or read
  from its file — the verifier's question 5, and the critic's brief mode, which reads the project's CLAUDE.md files the
  implementer loads (the root one with its `@` imports, `.claude/CLAUDE.md`, `CLAUDE.local.md`, those in the folders of
  the files the brief names) with its Read tool. The
  implementer, the simplifier and the reviewer keep CLAUDE.md: they write or judge code against the project's
  conventions. mcp/tests/17-docs.js holds both sides.
- **The e2e tester's tools: an exact list that fails closed (1.45).** spec-e2e-tester (`omitClaudeMd: true`, `model: sonnet`)
  names the Playwright MCP's 13 page tools (navigate, navigate_back, snapshot, click, type, press_key, select_option, hover,
  handle_dialog, wait_for, take_screenshot, console_messages, evaluate) under its two server names — `mcp__playwright__…` (a
  server the user added as `playwright`) and `mcp__plugin_playwright_playwright__…` (the official plugin) — and nothing else:
  no file tool, no shell, no server-level grant, no `disallowedTools`. A plugin agent cannot bring its own server (Claude
  Code ignores a plugin agent's mcpServers key), so the browser is always the user's. An entry Claude Code can't resolve is
  dropped and a list that resolves to nothing refuses the dispatch ("spawned with zero tools", probed on 2.1.292 with a fake
  server): no browser server, no tester — never one that "tests" by reading code. A server-level `mcp__playwright` would also
  take a namesake server's tools (executeautomation's registers as `playwright`: a local file into a page, writes anywhere)
  and every node-side tool a later Playwright MCP adds, so each new page tool is a reviewed decision (17-docs.js pins the
  set). The price: the declared names print in every session's agent listing (≈ 1.4 KB). What the list cannot fence, the e2e
  fence (next) narrows, and the pass's "What it can't see" says (17-docs.js pins each): page JavaScript reaches any origin the
  server allows (`--allowed-origins` is no security boundary; `--isolated` is the profile, not an origin setting), and a
  server started with `--extension` or `--cdp-endpoint` drives the user's own browser and sign-ins. **Run against
  @playwright/mcp 0.0.86 (1.46):** three `claude -p` walks of a local app, 75 tester calls — a screenshot lands where an
  absolute `filename` points; a relative one is resolved against the server's FIRST root (or a call's `_meta.cwd`), never the
  session's cwd; the storage clearing works; an element is its `target` (`ref` in the servers before June 2026).
- **The e2e fence — `hooks/e2e-hook.js` (1.46).** One PreToolUse entry, the last, on exactly the tester's 26 names: its
  matcher is probe.js `e2eHookMatcher()` (built from `E2E_SERVERS` × `E2E_PAGE_TOOLS`, the lists 17-docs.js reads for the
  tester's `tools:` line), exec form, timeout 10, NO `onFailure` key (below). In order:
  - **R-pre:** `agent_type` is the tester (`RE_E2E_TESTER`: the plugin's agent or a user's copy — the house form of the
    SubagentStart / SubagentStop matchers), else silent BEFORE probe.js or i18n loads: Claude Code's matcher can't see
    `agent_type`, so every call of the 13 tools in any session pays one node start (+~52 ms measured, ≈ +5 s per 100 calls of a
    Playwright-heavy session) and nothing more. A payload that doesn't parse (cut short by runHook's 2 s safety net) is denied
    when its text names the tester (the payload puts `agent_type` before `tool_input`), silent otherwise.
  - **R-file:** a `filename` (the server WRITES that file — 4 of the 13 tools take one) only on `browser_take_screenshot`, and
    only an image name by its ABSOLUTE local path (a drive path on Windows, `/…` elsewhere): absolute makes the hook's target
    the server's whatever its base; a network path is refused before any file-system call (a realpath of `\\host\share\…` opens
    an SMB connection from the hook, NTLM included — the design's form lived ≥ 15 s on one). Then the folder must EXIST
    (`realpathSync.native`: a missing one the server would make itself, with no `.gitignore`) and its real path end
    `.specs/<feature>/.execution/e2e` (a feature folder with no leading dot), and the image be no link and no hard link.
  - **R-origin:** a typed `browser_navigate` only to http(s) on this machine (probe.js `isLoopbackUrl`: localhost, `[::1]`,
    127.x.y.z by the PARSED host — WHATWG reads `127.1` and `2130706433` as 127.0.0.1) or to an origin the controller wrote:
    every `<project>/.specs/<feature>/.execution/e2e/origin` of `sessionProjects` (no dot folder; a regular file by lstat, ≤ 4
    KB, its trimmed text ONE http(s) URL; every feature read — 98 ms at 1,000 —, only off loopback). With no absolute cwd off
    loopback: `trouble`. The scheme is checked on both sides, never left to the origin match: WHATWG gives a `blob:` URL its
    inner origin, so `blob:https://<written origin>/…` would match one (a row each, in the case table).
  - **Fail mode:** it denies, never asks or allows (Claude Code takes the stricter answer beside the approval guard's).
    Everything past R-pre runs in ONE try that denies (`trouble`, its code quoted): load-bearing, because runHook turns a throw
    into an ALLOW (hook-utils.js) — 10-guards-e2e-hook.js injects one. A hook that cannot start, exits with an error, or runs
    past its 10 s lets the call through (Claude Code reads it as a non-blocking error) — the approval hook's own known limit; a
    network path is refused before any file-system call, so the one known stall (an SMB open) never starts. No `onFailure`:
    dsd's floor, Claude Code 2.1.139, is not proven to strip an unknown hook key, and a validator that rejects it drops the
    whole entry (2.1.292 does so for a bad `timeout`); the key comes back only when the floor reaches a version that reads it.
    The reason is in the project's raw `meta.lang`, read on a deny only; English when i18n can't load (`fallbackReason`, pinned
    to i18n's `trouble`).
  - **What it is not:** a speed bump on TYPED navigation, never a boundary — a click, page JavaScript or
    `browser_navigate_back` leaves the origin; any local port is this machine; an `origin` file holds whatever its writer put
    there (the controller, a main-session browser call whose output is a bare URL, a file force-added to git). The main
    session's and other agents' browser calls are not its own; hooks off or no `agent_type` → nothing fenced; a server started
    with `--allow-unrestricted-file-access` writes outside its roots.
  - **Why no closed list of the tools' arguments:** a key list breaks on the server's normal releases — a Feb 2026 table
    (`element, ref, …`) would have refused every `target` from June, a June one every `scale` from October: twice in 9 months,
    each until a dsd release, for users on `@latest`. Every write capability the server added came as `filename` on another
    tool, which R-file catches; a write argument under another name is the stated limit. 10-guards-e2e-hook.js keeps the
    recorded 0.0.86 schemas as the maintainer's tripwire (re-record, then classify each new key), never as a rule. **Why no
    transcript-read origin** (the dispatch's first URL): Claude Code's `subagents/agent-<id>.jsonl` layout is undocumented, and
    its exact-origin match allowed `blob:` of the app's origin. **Why no in-hook deadline:** every read is synchronous — a timer
    cannot preempt it, and a kernel SMB open outlives one. Deferred: agent-scoped hooks in the tester's own front matter (the
    main session would pay nothing; reopen with one `claude -p` showing a plugin agent's `hooks:` run) and a PostToolUse check
    of the server's reported page URL after a click or evaluate (reopen on a walk that left the app).
- **A model per dispatch — the review panel (1.36).** An agent's frontmatter `model:` is its default; the Agent tool's
  per-invocation `model` wins over it (then `CLAUDE_CODE_SUBAGENT_MODEL`, then the parent's) and takes an ALIAS only (`opus`,
  `sonnet`, `haiku`, `fable`). The review panel (`meta.reviewModels`, tasks-and-evidence.md → Subagent-driven execution) is
  that parameter, once per model, and nothing else: the agents' files stay unaware of it (their independence). It collapses
  to one model, invisibly to the engine, under `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` (no `model` parameter), a mod whose
  `agent.spawn` hook sets the model, an `availableModels` allowlist substitution, or an `opus` alias whose family the
  provider can't tell (`ANTHROPIC_DEFAULT_OPUS_MODEL`); a full model ID can't be passed. So the controller ledgers the models
  it REQUESTED, never "ran on" (`references/subagent-execution.md` → Review on more than one model).
- **One dev-spec project rule — `mcp/lib/probe.js`.** Node core only, never the engine; every surface asks it — the hooks
  (lazily, past each one's pre-filter), hooks/hook-utils.js (it re-exports the readers), the CLI's engine-free paths
  (cli/completion.js `statusProbe` / `resolveProject`) and the engine: doctor.js `isDevSpecDir` IS `probe.isDevSpecProject`
  through the engine's reads (`PROBE_IO`: a dry run's folders), so files.js `nearestProject` (`probe.nearestProject` over
  those reads), `statusLineProject`, `guardLevel`'s user default, the server's `SPECS_REQUIRED` check and guards.js
  `sessionProject` (its walk asks `isDevSpecDir`) agree with the hooks by construction. Never copy the rule or a walk. **The rule** (`isDevSpecProject(dir)`): `<dir>/.specs` holds roadmap.json, a
  `steering/` folder, a ROADMAP.md dev-spec generated (`RE_AUTOGEN` in its first 4,000 characters — all a v1.8-era project has;
  mcp/tests/01-core.js keeps one), or a feature folder (no `.` prefix) with a `.state.json` or a `classification.md` — the
  cheapest check first (no `.specs/`: one stat). **The walks:** `nearestDevSpec(start, {maxUp})` (≤ `SESSION_MAX_UP` = 40),
  `nearestSpecs` (any `.specs/`), `nearestProject` (the CLI's resolver: the folder itself with any `.specs/`, else the nearest
  dev-spec one above, ≤ `PROJECT_MAX_UP` = 64); a network path is never walked (`isNetwork` — files.js `isNetworkPath`,
  `unexpandedVar` and `expandHome` ARE the probe's functions, as guards.js `guardTargetPath` / `approvalEditTargets` are its
  `fsTargetPath` / `editTargets`: one implementation each). **The
  session:** `sessionProjects({cwd, anchors})` — the nearest
  dev-spec project at or above the payload cwd, then each anchor (`sessionAnchors()`: CLAUDE_PROJECT_DIR, SPEC_PROJECT_DIR) that
  is one: every hook's raw pre-check (`[]` exactly when `spec.sessionProject` finds nothing). mcp/tests/10-guards-probe.js checks
  every caller agrees on 12 layouts and none keeps a copy. ~1.4 ms to require from a hook: keep it one small file.
- **Hooks exit 0 and stay cheap.** Every hook exits 0 on any error or irrelevant event, emits at most one JSON object, has
  a 10 s timeout, acts only on a `.specs/` dev-spec owns (another tool's gets no SessionStart block either) and loads the engine
  (~100 ms) only past a raw pre-check. **The spec hook** (PostToolUse Write|Edit|NotebookEdit — 1.55: it also ends an approved edit's asked marker, hook-utils `endAsked`) lints the save — requirements.md: EARS +
  placeholders; tasks.md: trace gaps + EC/NFR/SC warnings; design.md: `designSaveCheck()` — and stamps a tasks.md / change.md
  save in `.state.json lastEditAt` (`recordSpecEdit()`, the stop gate's activity); it skips `/.execution/`, `.specs/templates/`
  and `.specs/tracks/` (unless the folder holds a `.state.json`) and generated files (mcp/tests/10-guards-stop-gate.js). Its project
  is the nearest folder named `.specs` above the saved file, by text (`findProjectDir`): a project below a folder named `.specs`, a
  session started in a subfolder or a sibling checkout keep their lint and their `lastEditAt` stamp (12-lifecycle-read-gate-root.js);
  a save through a link named `.specs` below `.specs/` is the known limit (conventions.md → The read gate). It never
  refreshes ROADMAP.md / SPECS.md: a save leaves `.specs/.execution/roadmap-stale` (`markRoadmapStale`) for the Stop /
  SubagentStop hook to refresh at the end of the turn — after its gate, and not on a turn it sends back (1.42: that turn's next
  stop refreshes; lifecycle.md → Roadmap files). **SessionStart** fires in every session of
  every project (the plugin is user-wide), so `sessionMayBeDevSpec()` runs the raw probe first — a superset of what
  `sessionProject()` can pick; it prints ≤ `SESSION_MAX_FEATURES` = 20 feature lines, then "+N more"
  (mcp/tests/10-guards-hooks-cost.js). Its timeout is 20 s (1.63; every other entry's 10), and its two project-wide extras — the
  drift and the overlap lines, both asked for on demand too — start only within `EXTRAS_BUDGET_MS` = 5 s of the hook's start:
  past its timeout the hook says NOTHING, and the feature lines are what a compacted session needs back
  (mcp/tests/08-tasks-memo.js). **The Stop hook** ends before the engine loads when the closing message holds no claim
  pattern (hooks/stop-claims.generated.json; tasks-and-evidence.md → End-of-turn evidence gate). **The observe hook** prints
  nothing (1.41: it passes the payload's `duration_ms` on — a project check's run is timed in `.specs/.execution/timings.jsonl`,
  tasks-and-evidence.md → The friction budget; past the same pre-filter, nothing more is read); **the approval hook** only a
  permission decision, and only with `meta.approvalGuard` on; **the e2e fence** only a deny, and only on the tester's calls;
  **the schedule fence** (1.47) only a deny, and only on a schedule holding a grant line. Three hooks answer on their OWN
  trouble instead of going silent — the approval hook (an ask), the e2e fence and the schedule fence (a deny): each enforces a
  property (Each hook's fail mode, below).
- **The observe hook's SubagentStop entry — the plugin agents' cost (1.42 S9-c).** hooks.json's SubagentStop entry for the observe
  hook (beside the stop gate's and, 1.45, the read-only review's — every test finds an entry by its hook file), matcher
  `^(dev-spec-driven:)?spec-(critic|e2e-tester|implementer|reviewer|simplifier|ui-reviewer|verifier)$`, exec form, `"async": true`. Its
  branch in `decide` comes before the Bash test: `agent_type` and `agent_transcript_path` non-blank (an older payload records
  nothing; never `transcript_path` — the PARENT session's, which would credit the whole session to one agent), a dev-spec project
  (`probe.sessionProjects`, then `spec.sessionProject`: a worktree's copy maps to the checkout; ONE record per dispatch), then the
  read, then the engine: `spec.recordAgentRun` judges the role and every count (tasks-and-evidence.md → Subagent cost). The reader
  (`agentRunOf`, exported) stays in the hook — the engine reads nothing outside the project: an lstat, then probe.js
  `openRegular`; at most `TRANSCRIPT_MAX` (32 MB — the largest of 4,440 local dev-spec agent transcripts is 26.8 MB) in 1 MB
  chunks split on the newline byte (a line carried whole across a chunk's end), past it `truncated`. The id is the transcript's
  file name without `.jsonl` — the one id source (the payload's `agent_id` is never read: one dispatch keyed two ways would count
  twice). No assistant turn read, or a payload past the hook's 4 MB `MAX_INPUT` (a final message that long): nothing recorded. **Async:** as the Bash entries — its timeout isn't enforced and `claude -p` may kill it at teardown, so a headless
  session's last dispatch can go unrecorded; and because nothing kills it, it never opens a FIFO (the POSIX rows of
  mcp/tests/10-guards-hooks-cost.js "S9-c").
- **hooks.json's entries are found by their hook file, never by their place (1.45).** Claude Code runs an event's hooks in
  parallel, so a position is never a rule: each event keeps its order (the gate, then the observe hook, then the read-only
  review's), and every reader finds its entry by its script (mcp/tests/10-guards.js, 09-evidence-agents.js). The 1.45 entries:
  UserPromptSubmit (no matcher) → `prompt-hook.js`; PreToolUse `^AskUserQuestion$` → `autopilot-hook.js`; PostToolUse
  `^(Agent|Task)$`, SubagentStart and SubagentStop `^(dev-spec-driven:)?spec-(reviewer|verifier)$` → `readonly-hook.js` — exec
  form, timeout 10, no `async` key (10-guards-hooks-cost.js refuses one even as `false`). 1.46: PreToolUse
  `^mcp__(playwright|plugin_playwright_playwright)__browser_(navigate|…|evaluate)$` → `e2e-hook.js` (the e2e fence, above; no
  `onFailure` key anywhere in hooks.json — 10-guards-e2e-hook.js). 1.47: PreToolUse `^(CronCreate|ScheduleWakeup)$` →
  `schedule-hook.js` (The schedule rule, below; no other PreToolUse hook takes either name — no new stated pair; 10-guards.js
  "1.47 (D0)"). 1.54: PreToolUse, PostToolUse and PostToolUseFailure `^(Bash|PowerShell|mcp__(?!plugin_dev-spec-driven_spec-driven__).+)$`
  → `after-hook.js` (The after-check, below), its PreToolUse entry right after the approval hook's. **The blocking hooks answer disjoint
  names** — a property, 10-guards.js "1.45 (D0)": per event, two entries of different hook files whose hook can block (every
  entry that is not `async` — an async hook's answer is never waited for) answer no common tool or agent, read as Claude Code
  matches (a matcher of letters, digits, `_`, `-` and `|` is a list of exact names, any other a regex, none takes every name)
  over the names the event's matchers spell out. So no agent gets both the evidence gate (implementer | simplifier) and the
  read-only review (reviewer | verifier), and AskUserQuestion reaches neither the edit guard nor the approval hook; a new
  blocking SubagentStop hook on the e2e tester passes, one on the reviewer fails. The overlaps kept on purpose, each with its
  reason and a witness name in the test (the pair must still answer that name): the edit guard × the approval hook on the shell
  and edit tools (witness `Bash`) — both ask the human; and, 1.46, the approval hook × the e2e fence on the tester's 26 browser
  tools (witness `mcp__playwright__browser_take_screenshot`: X-1 sends every other MCP server's tool to the approval hook) — the
  fence denies, the approval guard asks or denies; and, 1.54, the after-check's PreToolUse beside the edit guard, the approval hook
  and the e2e fence (witnesses `Bash`, `Bash`, the screenshot tool) — it answers nothing before a call (a snapshot; 10-guards-after-check.js
  holds its silence). Claude Code answers the call with the stricter decision (deny over ask over
  allow), and no hook of either pair ever allows, so they never contradict; 10-guards-e2e-hook.js runs one call through both at
  `ask` and `deny` (a screenshot the fence allows meets no approval ask, one at a guarded file is refused).
- **One UserPromptSubmit process — `hooks/prompt-hook.js` (1.45).** The autopilot (the grant, its end, the carry-over at a
  `<task-notification>`) and the read-only review (a void review's note, the catch-up at every prompt) both read the user's
  prompt: one entry, one process, a neutral dispatcher, each feature's code in its own file. Each branch exports
  `onPrompt(payload)` → `{systemMessage?, additionalContext?}` or null and runs its own one-stat pre-filter before anything
  heavier; the dispatcher asks `readonly-hook.js` then `autopilot-hook.js`, each in its own try (a branch that throws is silent,
  the other's answer kept), and joins the systemMessages, then the additionalContexts, each `\n\n`-joined — the read-only note
  first (a void review outranks). Another event, a malformed payload or nothing to say → null; it never answers `decision` (a
  UserPromptSubmit block would refuse the user's own prompt). Past 4 MB of payload (`MAX_INPUT`: a `<task-notification>` turn
  carries the subagent's report) it reads `""` — no note that prompt: the autopilot's carry-over is lost and its grant ends at
  Stop (the safe side), the read-only note waits for the next prompt. Why one process: the same wall time as two entries
  (Claude Code runs them in parallel) at half the starts, a possibly MB-sized payload read once, the answers' order fixed in one
  place. Its fast path — nothing to say — loads 0 mcp/lib modules (10-guards-hooks-cost.js counts them in a fresh process); the
  integration's prototype of it (the branches' one lstat and one stat included; Windows 11, Node 26, 21 interleaved runs)
  measured 52.7 ms median against `node -e 0`'s 41.5 — the price of each hook a Bash call already pays. `autopilot-hook.js`
  stays a process of its own for PreToolUse AskUserQuestion (the autopilot's Stop hook branch asks its `grantOf` / `stopAnswer`);
  `readonly-hook.js` is the process for SubagentStart, its SubagentStop entry and PostToolUse (Agent|Task) — the read-only
  review (below); nobody else edits the dispatcher.
- **Each hook's fail mode, stated once (1.45).** A hook that can block never blocks on its own trouble; one that ENFORCES a
  property fails closed — on a deadline (the approval hook) or on any trouble past its pre-filter (1.46, the e2e fence; 1.47,
  the schedule fence).
  - guard-hook (PreToolUse) — enforces the edit guard: Guard mode.
  - approval-hook (PreToolUse) — enforces human approvals: fails CLOSED on its deadline (Human approval guard → The deadline).
    Its away raise (1.46): any trouble reading the grant → no raise, the levels as read — never looser than without it (Human
    approval guard → Away at ask).
  - e2e-hook (PreToolUse, the tester's 26 tools) — enforces the tester's fence: not the tester → silent, before probe.js or
    i18n loads; the tester's call, or a payload that doesn't parse naming it → any trouble DENIES (`trouble`). Cannot start,
    exits with an error or passes its 10 s → the call runs (no `onFailure`: The e2e fence, above).
  - schedule-hook (PreToolUse CronCreate | ScheduleWakeup, 1.47) — enforces "no schedule carries a grant line": a payload
    holding neither `--autopilot` nor a JSON `\u` escape → silent, nothing parsed; past that pre-filter any trouble DENIES (a
    payload past 4 MB or cut by the 2 s safety net, one that doesn't parse, a throw). Cannot start, exits with an error or passes
    its 10 s → the call runs; the grant's own schedule rule still holds then (The schedule rule, below).
  - stop-hook's schedule record (Stop, 1.47 — `noteSchedules`, first, before the gate) — records; never blocks: its throw is
    caught and the gate runs as before; a record it can't make leaves a scheduled grant line read as typed (stated).
  - stop-hook's gate (Stop, its SubagentStop entry) — can block: never on its own trouble (fail open); under an autopilot grant
    a record of its answer that can't be written leaves the shipped reading (`stop_hook_active`), never silence.
  - stop-hook's push (Stop, the autopilot) — sends the turn on: never on its own trouble (a gate that threw, a counter not
    written → no push).
  - autopilot-hook (PreToolUse AskUserQuestion) and the dispatcher's autopilot branch — remove a human question, enforce
    nothing: fail OPEN (any trouble → silent, the question reaches the human; no grant → no autopilot). Its grant's schedule
    check (1.47) errs the same way — toward no grant: a record it can't read (anything but ENOENT) refuses the line.
  - readonly-hook (SubagentStart, SubagentStop, PostToolUse, the dispatcher's read-only branch) — enforces "the review read a
    fixed tree": the start's trouble is the repository's (unchecked, never a block); the stop's trouble after a good start is
    the review's (void — closed on the verdict; a missing record is void; 1.46 F5: a record folder removed mid-review is
    re-created at the stop to leave its VOID); untracked files' bytes the start can't read within its budget → their names
    only (1.46 RU: the degrade, as 1.45 — never unchecked); a malformed payload or a throw at the start is silent; its block
    fires once (`stop_hook_active`).
  - after-hook (PreToolUse, PostToolUse, PostToolUseFailure, 1.54) — enforces "the spec state changes through the engine or the
    user": it runs after the call, so it never blocks one; its own trouble (a malformed payload, a store it cannot write, a throw) is
    silence — nothing checked, never a block (The after-check, below). A restore it cannot make safely (the lock held, the file
    changed again, no copy, its own copy of the agent's version not written) leaves the file and says so.
  - prompt-hook (UserPromptSubmit) — never blocks a prompt; a branch's trouble is its silence.
  - observe-hook (async), spec-hook, plan-hook — record or note; never block.
- **The after-check (1.54) — `hooks/after-hook.js`, engine/after.js (the lazy tier).** The approval guard reads a call's TEXT; a
  spelling it does not read (an inline script, a program the agent wrote, a value it cannot follow — its stated limits) still reaches
  the spec state. The after-check looks at the FILES, before and after each `Bash`, `PowerShell` and other MCP server's call (dev-spec's
  own MCP tools are the engine: journaled, the approval-shaped ones guarded on their own), in a session where a project the call may
  act on has the approval guard at `ask` or `deny`.
  - **Before (PreToolUse, its own entry right after the approval hook's — Claude Code runs them in parallel, the call waits for both):**
    the projects are hook-utils.js `approvalProjects` (the approval hook's set: the session's, the ones the command or the MCP input
    names), local folders only, each with approval-hook.js `rawLevel` (the tracked level raised by the guards' record) ≥ ask. Per
    project the guarded files the engine reads: `.specs/roadmap.json`, `.specs/.execution/observed.jsonl`, each feature folder's (no
    `.` or `_` prefix; and `_archive/`'s) `.state.json` and `.execution/observed.jsonl`, dev-guardian's launcher and baseline while a
    check runs its gate (probe.js `guardianGuardOn`, decided once before the call and kept for the walk after it), and each repository's
    guards' record (`<common dir>/.specs/roadmap.json`, probe.js `gitSites`). Per file: its lstat signature (size, mtime, ctime,
    inode; a link or a folder is its kind — the read gate reads it as absent), its digest (probe.js `stateDigest`: a JSON file's
    parsed value, an observed log's line digests — a formatter, CRLF, a BOM, UTF-16 is no change) and a copy of its bytes
    (`blobs/<sha256>`, ≤ 8 MB each, ≤ 256 MB a session; past either, none — such a change is reported, never undone; read back only
    when its bytes still hash to that name and give the digest the snapshot recorded — after-hook.js's blob reader, after.js `copyOf`: a
    blob planted in the store is no copy); past 32 MB the
    signature alone (after the call such a file — or one the walk cannot open — is `unread`: read once more by the judge, 1.55, else reported); a file with a link on its way (`linkOnWay`: a folder below the project's .specs/, from `<common dir>/.specs` on
    for a record, `.guardian/` for the baseline — one lstat per folder a walk, before the file is looked at: nothing past a link is read) is the link's kind: the engine's read gate reads what lies
    below it as absent, its record reader a linked `<common dir>/.specs` as broken. Per repository its git facts, from files (HEAD and the commit it resolves to — a 40- or 64-hex id, else none —,
    MERGE_HEAD, CHERRY_PICK_HEAD, REVERT_HEAD and REBASE_HEAD — an operation at work; ORIG_HEAD and AUTO_MERGE are what one leaves
    behind, and a call can write them by hand: no sign of one —, rebase-merge/ and rebase-apply/, index.lock and HEAD.lock, the stash,
    a reftable repository's `tables.list` signatures; a reflog's growth is no move). All of it in `<tool_use_id>.pre.json`, written whole. A file whose signature is the one
    the session's last snapshot read (`last.json`: the previous checked call's, taken by this plugin copy — its `root`; a plugin update
    reads everything again) is not read again: its digest and copy are reused (`look`'s `last`; 1.55 review 1, never an entry carried into
    that snapshot — `ct`: its digest is a carried "before", not a read of the file now). A snapshot no PostToolUse took for an
    hour (the call declined, denied by a hook or a rule, cancelled) is swept by a later call's. No snapshot (so no check):
    `run_in_background`, no session or tool_use_id, no guarded project. It prints nothing.
  - **After (PostToolUse / PostToolUseFailure, synchronous — its block must be read):** no snapshot → one lstat and out, no engine.
    Else the snapshot is read and kept as `last.json` (a call the user moved to the background — `backgroundTaskId` / `backgroundedByUser`
    — goes unchecked), the call's asked marker read and stamped with its end, and — only when the call changed something — the asked
    markers of EVERY session under the base whose span meets the call's kept as overlaps (a change another session's user approved while this call ran is theirs) — in the call's own session
    only those of a tool the after-check sees (`c`), of another agent (`a`, the payload's `agent_id`: a subagent's calls run beside
    the main thread's) or of Monitor (`bg`: it runs on in the background) — such a marker, which nothing ends, only when its ask was
    raised during the call (an approved Edit a minute before it is no call beside it), 1.55: a Write / Edit / NotebookEdit's by its span
    once its PostToolUse stamped its end (below), and for the one file it writes (`f`) —, the same walk made again (no copies), a file
    whose signature moved compared by digest — 1.55: a file the walk before read under one key and the walk after under another that is
    the same file reached through another spelling (after-hook.js `sameFiles`) is one change, never one gone and one added whose undo would
    remove it: a project file only where the two keys differ in letter case alone (`FOLD_CASE`: a feature folder renamed by hand in case
    alone), the one added key so spelled, no link where the gone spelling differs (a junction left at a feature's old name — or at a case
    variant of it, in a case-sensitive folder — is another place); the guards' record only with an added record in the same folder
    (the folder's own device and inode, through links — never its path's text: the gitdir a `.git` file names respelled — letter case, a
    junction, a link, an 8.3 name, an SMB path to the same folder: its path is git's text, not a listing), any one so reached (a record's
    name is fixed: the same directory entry, which the put back reaches); both the same regular file now (device and inode as bigints; an inode of 0
    pairs nothing). 1.55.1: a record's change carries the spelling the walk after read (`as`) and a write-back is read once more through
    it, under the record's lock (after.js `undo`; records only — a project file pairs by its folded path, an observed log takes appends
    under no lock): a copy there that does not show what was written — a shadow copy or a cloned volume repeating the folder's and the
    file's identity pairs another file — puts the file written back as the agent left it and is `failed`, never put back. Review 3: identity alone let a hard link under a new feature's name take a pairing (a forged state accepted, the
    guards' record removed) and a junction at the old name hide a hand move; review 1's spelling rule had let the respelled record go; review 4: "the one added record of that identity" was forced into none by a decoy — a hard link of
    the record in a git folder above the project — and the respelled record, lowered in place, was kept (the guards off after a switch):
    the pairing asks for the same folder, never for uniqueness alone; review 5: the real path's text differs for an SMB spelling of the
    same folder (`\\localhost\c$\…`), so that record was kept lowered — the folder's identity instead, and no uniqueness at all: a
    second spelling of the same folder (a `.git` file above the project naming it) would force none, and a missed pair is the dangerous
    side for a record (the lowered one kept);
    an entry carried from an earlier call (`ct`) is read after the call whatever its signature (review 2: a lock
    released during the call moves no size, time or inode — skipped, the carried "before" never met the file); an observed log whose signature moved and whose digest did not is still handed to the
    engine (`same`: a line appended in the call and taken out again leaves the lines as they were). Where a repository's git facts moved AND its HEAD resolves to another commit than before (both ids known: a reftable
    repository has none, its changes are `moved`), git itself is asked (cli/git.js `gitRun`, one `cat-file --batch`, its input as bytes,
    its timeout the check's time left — ≤ 4 s, not run under 250 ms):
    a file is placed by its real path through its nearest folder that is there (a feature folder git removed, the project reached by an
    8.3 or a junction spelling); a changed file that holds what the new HEAD names (a gone one: the new HEAD has none AND the old one
    held a blob there — a file git never held is no removal of git's), HEAD on a commit whose committer time is older than the snapshot
    (less 2 s for two clocks), never the guards' record (no commit holds it), is git's own
    (`accepted` — a switch, a checkout, a reset to an older commit; rolled-back guards stay held by the record, Human approval guard);
    anything else there is `moved` (a stash; a commit made in the call whose tree does not hold what the file holds). A reset or a
    checkout that leaves HEAD where it was, a stash apply (the stash ref stays; a pop drops it: moved) and a hand-written ORIG_HEAD
    move no fact: what they change is the call's own (undone, the agent's version kept — 10-guards-after-check.js "GIT2"). Then the
    engine, once:
    `spec.afterCheck` (engine/after.js).
  - **The judge** (per change — 1.55: every project's changes in one queue, the unread ones last, a judge that throws reports its file —
    `unchecked`, "the check failed on it" — and never the whole check; `passages` / `replay` throwing reports every feature file the call
    changed the same way, after.js `replayFailed`, review 1): an asked call covering the project (`dirs` names it, or `all`) → accepted; git's own → accepted; a file
    now reached through a link → reported (`link`: nothing is written through one); 1.55, a folder, a FIFO or a device now at its place →
    reported (`notFile`: an undo's read could wait on a FIFO for ever — dev-guardian's baseline lies outside the read gate's .specs/ —, its
    write fail on a folder; the engine's byte reads open regular files only, files.js `readBytes` through probe.js `openRegular`); 1.55,
    a file the walk could not read (`unread`: past 32 MB, locked) — after the asked call's and git's verdicts, which win (review 1: an
    unread file git moved or an approved call covered is that verdict, never carried) — read once more through one open — whole up to 64 MB (after.js
    `UNREAD_MAX`; the engine reads a state of any size, so a forgery padded past the walk's bound is in force) and only while the check's
    time left holds its judging (`UNREAD_MS_PER_MB`, 75: a digest, the approval class's parse and the undo's compare, dense JSON measured
    ~18 ms/MB a pass) —, then judged as any change (its raw hash kept: the undo's compare parses it no second time; the same digest as
    before is accepted only where no move of the call touched the place, neither followed nor unfollowed — review 2: a state moved onto a
    place written back to its old bytes and padded past the walk's bound went unjudged); still unread →
    reported, and what the snapshot before that call read of it is CARRIED (after-hook.js `carry.json`: its digest, copy and that snapshot's
    time): the next snapshot that cannot read it either takes them as its "before" (`ct` → the change's `since`, the journal window from
    then), one that reads it drops the carry, as does any other verdict on it, a snapshot that does not hold the file (another project's call,
    the feature archived or removed) and an hour since the read (`PRE_STALE_MS`; carry.json is rewritten at each snapshot — review 1) — so a lock or a permission taken away in one call and
    given back in the next is judged against the state before the first (a carried "before" the engine moved since: `move`, reported;
    after an approved call nothing is carried); an observed log (not one a move followed: below) by
    its lines, compared by digest (after.js `logJudged`): the log now is a BASE followed by new lines — the base the old log
    whole, or else what a trim wrote: the latest whole-file write (`h`) by a writer that may — never a move's entry (`m`: it carries the
    file as it is) — whose digest is one of the log's prefix digests (probe.js `logPrefixDigests`), its lines the NEWEST the engine's reader
    takes of the old log and the appends journaled before it, in their order, only a line the reader drops left out (evidence.js
    `observedLineOk`, readObservedLog's own test; evidence.js trimObservedLog keeps exactly that); each new line takes one journaled append
    (an `a`) by a writer that may (the hook, the MCP server, the CLI's own run — a `done --run`'s; a script's in the call's session not),
    an append from before the snapshot only past the old log's copies of that line (a replay of an old line is no new one), and the new
    lines in the journal's order (the reader takes the last line as the latest run: two runs swapped are no appends'); else the
    restore: the old log plus the kept lines in the journal's order when the base was the old log whole (a created log with none kept:
    removed), the old log otherwise. 1.55: a trim lacking an append journaled before it passes over that append only when the file the
    trim replaced held it (its `r` — one of the prefix digests of the old log and those appends — counts past it: the append raced the
    trim, evidence.js trimObservedLog's admitted race); one it did not hold was taken out before the trim (no trim's). And each append a
    writer that may journaled during the call whose line the log lacks — past the trim, if any, and not already in the old log (an append
    journaled after the snapshot's time that landed before the walk read the log) — was taken out: `erased`, reported (the journal holds
    the line's digest, never its text: nothing to write back), the same for a log whose lines are as before (`same` — 1.55 review 1, a
    `same` log at a move's place is replayed like any other); a log found erased is read once more after 25 ms, the journal brought up to
    date (after.js `ERASED_SETTLE_MS`: the observe hook's append journaled but not yet landed; in a passage only with its journal unchanged). Stated false report: a line dev-spec lost
    itself — its write failed after its entry, a trim journaled before it dropped it — reads as taken out. Each verdict reads the file's bytes first, then brings the journal up to date (`journalTail`: every write those bytes hold
    was journaled before it was made — a write that landed during the check is judged with its entry). Any other change: a
    CHAIN of journaled writes (`chainOf`) — from the latest entry that wrote what the file holds now (`null`: gone), each entry's `r`
    (what it replaced) the digest an earlier one wrote, back to what the snapshot saw; an edit the journal never saw breaks it, even when
    a later engine write read it and carried it (a CLI command in the same call). A change at a place a move of the call touched is the
    replay's (below): followed, or reported (`move`). Each link's writer passes `writerOk` — the MCP server's, a hook's or a restore's (`mcp` /
    `hook` / `after`) accepted; the merge driver's (`driver`) only where git moved; a write with no session (a terminal outside Claude
    Code) or another session's accepted; one made in the call's own session accepted unless it is APPROVAL-CLASS (`approvalClass`:
    in a `.state.json` an approval or sign-off added or re-stamped, an approval-history record that is no revocation, of an approval
    not in force before (spec_upgrade's records document ones in force), the protected tests lowered (`protectionLowered`: a listed file
    dropped, its hash changed with no first tick in the same write — protectOnTick re-baselines at a task's FIRST tick —, a lift or an
    accept added, a lift record dropped; 1.55 (B-F6), a file added with a hash none of the project's other live features recorded for it
    before the call where one lists it, nor the feature's own list did (a case variant of a listed file where case folds) — finish reads
    the union, so that hash would explain an edit of the test; after.js `othersRecorded`: each other live state read once, a changed or
    removed one from its copy, an added one left out, one with no copy or a regular file it cannot read making the answer unknown (an
    added file then counts); the engine itself copies another feature's hash (protect.js `recordedHashOf` — 1.55, a re-tick's new planned
    test too) and only a first tick records the content now; other files added and a `protect <file>` record ending a lift are no
    lowering), a gated track dropped (the tracks as state.js `savedTracks` reads them),
    the state gone or unreadable; in roadmap.json a guard-down between the two metas, each read as the engine reads it (the level through
    guards.js `approvalGuardInput` — trimmed, any case —, the stop gate through the user's option when the value is no boolean, observed
    evidence's `evidenceSince` moved later or newly set — evidence.js `observedProof` grandfathers an older red proof, a project check as
    evidence.js reads one — `validCheckName` / `validCheckCmd`: only a check valid before can be lowered, and one made invalid is dropped) and the rest as
    approval.js `initGuardDowns` reads one, from the before meta's OWN level — never the one the guards' record holds above it (a branch
    made before the guard was on names none: the record keeps the level whatever the file says); in the guards' record a setting lowered,
    a revocation dropped or moved earlier (state.js `revocationCut` cuts by time); the launcher never;
    the baseline always).
  - **The replay (1.55; 1.54 paired a clean passage only and reported every other shape) — after.js `passages` / `replay`, read before
    any undo.** files.js `journalMove` journals each guarded file a folder move takes, gone at the old place and its content at the new,
    each entry naming the other end's key (`m`) — a move to a `.`-named place (remove's tombstone) only as gone at the old place: a
    removal — and, 1.55, `journalVoid` a move it then could not make (the folder busy past the retries): `{v: <the key it was to go to>}` at
    each place it was to leave, `{v: true}` for a removal. A void CANCELS what it names wherever it sits in the journal (after.js
    `cancelled`, memoized per journal array: the last move out at its place to that key and the move in that out wrote just before it, or
    the last removal there — review 3: a move another agent's MCP server journaled within the skew before the snapshot and voided after it
    explained a state deleted by hand, and one voided before it too): no chain counts a cancelled entry (`live`), no replay follows it.
    Per journal, the places a move or a void that names none of the call touched (the keys with an uncancelled
    `m` or `v` since the snapshot, no skew — every other change is the plain judge's: a removal, a creation, a write is a chain at its own
    place) are REPLAYED in the journal's order: each file the snapshot saw there, and each one the call creates there (a creation `r: null`
    or a log's first append at an empty place), is a TOKEN followed from place to place — a move out puts it in transit, the move in
    that names that out lands it (an empty place only), a removal ends it;
    so a round trip, a place left and filled again, a folder moved twice, a move then a removal, a feature created then moved all have
    an end: the place it holds now, or removed. A step the replay cannot place — a move in from nowhere or onto a filled place, a move out
    of or a removal at an empty one, a creation on a filled one, any other write to an empty one, an end the disk does not hold, a move
    left halfway, a removal whose first place another file fills now, a move out taking what ANOTHER changed file held before the call
    (critique A M3: two features swapped by hand between engine moves keep every place filled — followed, each state would be written
    into the other's folder; keyed on the other file's digest before the call, so a partner edited by hand first is no swap to it: both
    places get their state from before the call, the documents stay swapped — review 1, stated) — makes every place a token that touched it touched UNFOLLOWED: reported (`move`), never undone; so does (review 1) a token that ends
    at another place than its first where the walk saw no change (nothing there to judge: its first place's change went unjudged). A place
    no move of the call made touched (only a void that names none) goes back to the plain judge. A move recorded as not made that the disk
    says happened anyway (or was made by hand right after) is no move of the call: plain writes, a folder renamed by hand — put back where
    it was, removed where it went (review 3 took out review 1's `hard` report and review 2's narrowing of it: each round it turned undos
    into reports, then kept a forged state after a refused move retried — a refused move is what an agent can cause: a file held open in
    the folder, a folder it cannot write). A feature's log is followed only where its folder's `.state.json`
    was followed through the same folders from the same step on and ended the same way (an append journals no `r`). Each followed
    change gets its token: where it ends (`arr`) it is judged; the place it left (`dep`) is the move's, accepted; where it began, ended
    by a removal (`rm`), judged as the removal. The verdict, once per token (`passageVerdict`): a state file along a chain through
    every place it held (its entries there between its move in — the first place: the snapshot less the skew — and its move out, a cancelled
    one left out), each move in writing what the move out before it replaced, no other move, each link a writer that may under the
    approval class of the whole passage; an observed log by its lines over those windows; the journal rotated since the replay read it:
    `again`, reported. Failed: put back where it ends (or began, removed) AS IT WAS before the call (`back` where it arrived: the old place
    is never made again) — a token the call created removed (`fresh`: nothing of it existed before the call). The rest of a change is the
    call's own: reported where git moved (never the guards' record: git never writes it — undone even then, or a git move beside it would
    keep a lowered guard), where an asked call ran beside it (1.55: a Write / Edit / NotebookEdit's marker only for the file it writes, or
    any place a followed file passed), or where no copy of what it replaced was kept — otherwise undone (10-guards-after-check.js "MOVE",
    "MOVE2", "R3", "B155").
  - **The undo:** under the engine's lock for that file (the feature's `.lock`, else the `.specs/` roadmap lock; the baseline: its
    project's), waiting 2 s at most and never past the check's deadline (`busy`: left in place, said — a lock found busy is not waited
    for again in the same check); compare-and-swap — the file still has the digest the check saw and no journal entry has come since the
    check began (`again` — read from where the check's last read of that journal ended, whole lines only; both files again when it was
    rotated or replaced meanwhile: another identity, or shorter; the current journal is read before the rotated one, so a rotation
    between the two reads repeats entries, never hides them); the agent's version kept first in `<store>/<session>/kept/<tool_use_id>/`
    (not kept → `failed`, never undone without it; 1.55: the session's kept copies ≤ 512 MB, after-hook.js `KEPT_MAX` — past it nothing more
    is kept, so nothing more undone; 1.56: a copy no item names after the check — an undo that failed once it was kept, a write refused or a
    paired write-back that did not reach the spelling the guards read — is removed, after-hook.js `pruneKept`: the file still holds those
    bytes; one whose write-back failed too stays named, after.js `keptStays`, with its command and its own line, `keptOnly`: the file
    holds the one from before — review 1, "left in place" said it held the agent's; nothing put back, so the reason says so — review 2); then the copy written back
    (writeFileAtomic) or an added file removed, as the writer `after`. No undo begins past the deadline — 7 s from the hook's start (after-hook.js `AFTER_BUDGET_MS`; its process's start,
    as the 10 s timeout counts): what is left is reported `late`. A feature folder the call removed gets its `.state.json` and observed
    log back, never its documents (the line says so, and that git can restore the ones it tracks — only when the folder is gone; 1.55 cut
    putting them back from git's index: a new write path for what `git restore` already does).
  - **The report:** PostToolUse `decision: "block"` + `reason` (the agent: what changed, not to act on it, to ask the user — at `deny`,
    never another way — the agent carries on with it: `decision: "block"` on PostToolUse ends no turn; a live Claude Code 2.1.335 run told
    the user and stopped) and `systemMessage` (the user: the same list and, for each undone file, the terminal command that
    puts the agent's version back — `cp` / `rm`, and on Windows `Copy-Item` / `Remove-Item` too; a terminal, because whether Claude
    Code's `!` runs hooks is not documented; the note says the copy lasts until 24 h after the session's last check — the sweep). PostToolUseFailure takes only `hookSpecificOutput.additionalContext` (the hooks
    reference's Decision control) — the reason goes there. Ten files a report, then "and N more"; i18n `afterCheck`, in the language
    of the first project with a change shown.
  - **The journal — engine/files.js `journalWrite`.** Every write primitive journals a guarded file's write BEFORE it writes —
    writeFileAtomic and writeIfAbsent (`h`: the new content's digest), specWrite's appends (one `a` per line), removeSpecFile (`h:
    null`), renameDirSync's folder move (`journalMove`: gone at its origin, the content where it goes, each naming the other end's key, `m`) — one JSON line `{p (probe.js fileKey: the
    nearest existing folder's real path + the rest, case-folded on Windows and macOS — by platform, not by file system: stated), h | a, r?, t (ms), w, c?}` — `r` on a
    whole-file entry: what it replaced, the file's digest just before the write (`journalPrior`: null absent, `?` there but unreadable) — in the nearest
    `.specs/.execution/writes.jsonl` (the guards' record's: `<common dir>/.specs/.execution/`; `.execution/` ignores itself),
    O_APPEND, rotated past 512 KB to `writes.old.jsonl` (both read). `w` is the process's: `globalThis[Symbol.for(
    "dev-spec-driven.journalWriter")]`, set by mcp/server.js (`mcp`), cli/main.js (`cli` — the CLI, an in-process `main()` too), hook-utils.js (`hook`, unless set
    first), the restore (`after`) and `journalMergedState` (`driver`: the CLI's `merge-state` names the work-tree file git then
    writes); unset — a script requiring the facade — `lib`. `c` is `CLAUDE_CODE_SESSION_ID` when `CLAUDECODE=1`. A dry run journals
    nothing; a journal that can't be written never fails the write (that write is then judged as unjournaled).
  - **The asked marker:** approval-hook.js `settled` — runByDeadline's main thread, after the answer is known, never changing it:
    an ask (the worker's, the deadline's, an engine failure's) writes `<store>/<session>/<tool_use_id>.asked` `{t, dirs, all, c, a?, bg?, f?}`
    — `dirs` the projects the worker judged (its `onAsked`), `all` when it said none, `c` the tool is one the after-check sees
    (hook-utils.js `afterChecked` — the hooks.json matcher, read the same way: its PostToolUse ends the marker; another tool's never
    does), `a` the subagent it is made in (the payload's `agent_id`; none on the main thread), `bg` a Monitor, `f` (1.55) a Write / Edit /
    NotebookEdit's file as journal keys (hook-utils.js `askedFiles`: the path's readings — probe.js editTargets — and, a link, its target;
    a path it cannot read — a payload past the parse limit whose path holds a backslash, its JSON escape — none: every file of its
    projects). 1.55: spec-hook.js's PostToolUse (matcher `Write|Edit|NotebookEdit`) stamps such a marker's `end` (hook-utils.js
    `endAsked` — only for a path the approval hook's raw pre-check reads as maybe guarded, hook-utils.js `RE_EDIT_MAYBE`, moved there from
    approval-hook.js; then one lstat when there is none — review 1), so it counts beside another agent's call by its span. A marker of a tool the after-check
    never sees counts never beside its own agent's calls (they run one after another) — but a Monitor's (`bg`), when its ask was raised
    during that call —; beside another's, by its span once ended, else
    only when its ask was raised during that call (a declined one, a Monitor — 1.55 kept Monitor's 1.54 rule: an own agent's Monitor counting
    beside its calls would turn every change for 11 minutes into a report).
    A deny is never marked (the call does not run). The markers are read only as regular files (after-hook.js `readMarker`, probe.js
    `readRegularText` — review 1: a FIFO there stalled the check). An unended marker (a declined ask) counts 11 minutes, Bash's longest run.
  - **The store:** hook-utils.js `afterBase()` — `os.tmpdir()/dev-spec-after/` (on POSIX `dev-spec-after-<uid>/`), the read-only
    check's rules (`storeBase`, `ownDir`, `writeStoreFile`, `sweepStore`: one base per user, 0700, this user's, written whole, session
    folders last written more than 24 h ago swept at each snapshot); `DEV_SPEC_TEST_AFTER_DIR` (absolute) in the tests.
  - **Cost:** the snapshot runs beside the approval hook (the call waits for the slower); an unguarded session's call: the projects'
    raw level reads and no engine (10-guards-after-check.js "COST"), a PostToolUse with no snapshot one lstat. A check with changes
    loads the engine (~200 ms) and, where git moved, one git process. The walk after the call reads only a file whose signature moved (or is `coarse`, 1.58: a time of whole seconds — FAT);
    each walk resolves a folder's real path once (probe.js `fileKey`'s memo) and checks the blob folder once; the walk before it reads
    only a file whose signature the session's last snapshot did not read (the copies' total carried with it). Measured (Windows 11,
    Node 26, interleaved medians, the machine under other load; `node -e 0` = 1): the approval hook 1.3, an unguarded Pre 1.5, a Post
    with no snapshot 1.3; a guarded Pre 1.7 with 10 features and 2.4 with 100 (a session's later calls: every guarded file lstat'd, one
    read only where its signature moved — before the reuse 2.0 and 3.8, every state file read and digested, which a session's first call,
    the first after a plugin update and each file whose signature moved still cost), its Post with nothing
    changed 1.6 and 2.2 (one lstat per folder on the way: the link check).
  - **Limits (classes, stated in the CHANGELOG):** the journal and the store are plain files — a call that also writes the journal in
    the engine's format, or removes or rewrites the hook's own snapshot, is not caught (no secret survives between two hook
    processes) — and so are git's facts and the hook files: a call that runs a hook file by hand journals as the hook, one that runs the
    CLI with the session's environment removed (`CLAUDECODE` unset, another session id) as a write from outside the session, both
    accepted; a store the hook cannot use (the temp base not this user's, not writable) turns the check off and says nothing; git's moves are reported, never undone, and a state committed in the same call is git's to the check only when HEAD
    is older than the call — by the commit's own committer time, which git takes from its caller, and a commit made in an earlier
    call that this one checks out, merges or resets to is git's own: what a commit holds is never judged; a background call; a project the call does not name; a network folder; the spec documents (requirements,
    design, tasks: the gates' own checks read them); an editor's change during a guarded call — the permission prompt's wait
    included: the snapshot is taken before it — is undone like the agent's (kept, the command handed over); an MCP server started before the update, or a CLI older than 1.54 (an old printed line naming the
    previous version's folder), writes no journal: its writes during a checked call are undone, and a folder it moves gets its state files
    back where they were, not its documents;
    a payload past 64 MB (after-hook.js MAX_PAYLOAD, the approval hook's too) is not held, so not checked — before the call the approval
    hook asks about it at either level, after it (a call's output past 64 MB) it is dropped unread: that call goes unchecked, unsaid;
    the keys fold case by platform (Windows, macOS), not by file system: a case-sensitive folder there, or a case-insensitive one
    elsewhere, can join or split two files' entries; the same agent's calls are taken to run one after another (Claude Code runs a turn's
    writing tools in order): an approved Edit or Write the same agent ran beside a checked call would count for nothing in its check; the
    walks before and after the call have no time limit of their own (the hook's 10 s timeout only: a project with very many features can
    run it out of time — that call unchecked, unsaid); a call with no PostToolUse (declined, denied by a hook or a deny rule, cancelled) is not checked, and one running
    past an hour loses its snapshot to the sweep; a check cut short (Esc during the hook, its 10 s timeout) leaves the rest unchecked and
    unsaid, and past 7 s no undo begins (`late`); a change that keeps a file's size, times and inode exactly is unseen (the signature —
    on Windows a process can set a file's times; a file whose time is a whole second, as FAT counts them, is read again whatever its
    signature: `coarse`, 1.58), and the reuse carries that blind spot across calls; a folder on the way turned into a link is reported, never put back; after a declined ask, a change in
    that project by another checked call within 11 minutes — this session's or another's — is reported, never undone; a protected test's
    hash changed in the same write as a task's first tick is no lowering; Monitor's commands, like a background call's, are not checked;
    a kept copy lasts until 24 h after its session's last check (the kept copies ≤ 512 MB a session, ≤ 64 MB a file); an approved call's
    marker counts 11 minutes from its ask (`end`: its PostToolUse, which a call run in the background never has) — a call approved and
    running longer (a Monitor, a background or slow-approved call) has what it changes after that undone as the checked call's, kept; a
    Monitor whose ask came before a checked call and that writes during it is undone the same way (only an ask during the call counts);
    an approved Write / Edit's end lands a little after its write (spec-hook's spawn): a check reading the markers in between counts it by
    its ask alone, and one that fails (PostToolUseFailure) or is declined gets no end; a payload slower than the hook runner's 2 s to
    arrive is not checked, unsaid. 1.55, the replay follows what the journal places: a step it cannot place leaves the feature reported,
    never undone — a hand move between engine moves, an observe hook's append landing at a log's old place
    while the CLI moves its feature (1.54 accepted that one), a repeated move entry (a rotation between the journal's two reads repeats
    entries); two features swapped by hand between engine moves: the one an engine move touched reported, the other — no move of its own —
    put back as in 1.54, into the folder the swap gave it (its documents the other's), and both put back by place when the other was
    edited by hand first (the documents swapped); an MCP removal the user approved after a CLI move in
    the same call is put back (older in the plain judge: a CLI tick, then that removal); a feature folder's documents are never put back. A feature folder renamed by hand in case alone while its state is unreadable keeps its carry (1.57, after-hook.js `carryInto`: the one held path that differs in case alone and is the same file by device and inode, where the file system folds case; lost with the old spelling before). A move recorded as not made that happened anyway is a hand rename (above); the engine's lock moved with it leaves the new place `busy` (reported), and an engine move of that folder on in the same call is a step from an empty place: that end reported, the first put back — and (1.57, afterCheck's last pass) the state at that end removed when it is the very one put back (the same digest: one state, as the copy a folder renamed by hand leaves) — and only where EVERY file of the call that held that content and is gone was put back (review 1: two features holding one content, a copied folder or a run line logged for both: the only copy of the one moved on was removed); edited on the way, it is left, reported — two copies of the state. The guards' record moved or replaced with its git folder — by git (`git init --separate-git-dir`), by hand, or a `.git` file pointed at another git folder (a copy or a hard link of the record there) — is the new place's added record: kept, reported (`record`: a record only raises the guards, so after.js never removes one), a lowering written into it in the same call reported, never undone as such (1.46: a replaced git folder's record is the new place's) — but (1.57) **the floor follows the project**: the guards the lost record held are raised into the record the project reads now, `carry` below; the old place's record is one the project no longer reads (1.55.1, `left`: no record the walk after looked at — after-hook.js walk's `recs`; 1.56, review 2: the snapshot keeps each project's too — is it by path or by its git folder's identity, device and inode through links, and no pairing took it). Record changes that are one file now (after-hook.js `entryKey`: the real path of the nearest folder there after the call as the file system spells it — links, junctions and 8.3 names resolved, each name in its own case — and the rest of the path as spelled; 1.56, review 2: never the folded path, which made two git folders differing in case alone in a case-sensitive folder one file; review 3: never a folder's identity alone either — ReFS / Dev Drive file ids are not unique and a cloned volume repeats them, so two folders could be one and the walk drop a record with no line; the walk's own dedupe reads it too; 1.57: a record that APPEARED and is another project's judged change by an SMB spelling of a local folder — the same folder, file, size and times to the nanosecond, `entryNow` — is that change's, no second line; two projects that read it by two spellings before the call keep a line each, both put back — the second undo finds it put back already: done, not `changed again since`) are judged once (1.56): an added one another project's walk before held (`held`: J's `.git` pointed at I's git folder) is that project's record seen from here — dropped where a line judges that record (a `via` note is none: review 3, a project joining the repository lost its line beside a linked worktree's note) (1.55.1: a second line, `a guard record that appeared: kept`, beside the first one's put back), kept and said so where it is alone (a project that joins a repository in the call, its record untouched — review 1: the first cut dropped it, no line at all); of the rest, among those that would write it (`writes`: never a change through a link, a folder there, one no project reads, one left as it was, a note — a file the walk could not read is one: the engine reads it again, up to 64 MB, and writes it; review 3: left out, two such changes on one file were both judged and the second met "changed again since" — review 2: a linked record made the owner, or an untouched one leaving none, kept a record lowered in place) the one in its own git folder (`same`) is judged and the others get `shared` (reported, left to its line; 1.57: the guards it held then raised into that one file — its `into` — a junction put at a git folder, a nested project's `.git` linked to the outer one's: review 1, I's record written over J's and J's put back then `changed again since`, an outer repository's entry for another project lost); with none in its own folder, the first is the one judged (1.57: merged into the file there, never written over it; before, none was and every line named another). A record another project's walk held (the first naming it: a main worktree listed before its linked one) that this project looked at before and no longer reads gets its note on this project's line too (after-hook.js `via`, from the snapshot's `recs`; after.js: `left in place` as it was, else `heldElsewhere` — the change itself judged on the holder's line; review 2: the linked worktree listed after its main worktree lost its floor and no line said so). A record the walk after did not find at its place — `left` (this project no longer reads it: per project — review 1, taken over every project of the call it hid the note of the one that lost the record, and gave no line at all where the record was untouched), or read through another spelling — is looked at again where it is by the walk's own rule (no link from its git folder on: a linked `.specs` there is `link` whatever lies behind it, reported, nothing written through it — review 2: one with nothing behind it was "gone" and written through, older; 1.56: for one no project of the call reads, `unreadAll`, its git folder itself too — a link or a junction left at its name leads wherever the agent pointed it, and the undo made a `.specs/roadmap.json` there; a file at its name is none: `could not be written back`) and judged there by the plain rules. Such a record whose git folder is gone is made again at its old place only where the folder that held it is the one before (1.56, review 1: the snapshot keeps that folder's identity too, `gp`; a junction put at it led the undo into whatever it pointed at — `notThere`, reported, nothing made). A record whose git folder is another folder than before (the snapshot keeps each record's git folder identity, `g`) — a link at the old name to another repository's git folder, another git folder moved into the name, a copy put in its place —: where no project of the call reads it, that folder's (after-hook.js `elsewhere`): reported, never written over (review 2: another repository's record was overwritten with this one, its guards fallen), nor written into when it holds none (1.56, `elsewhereNone`: 1.55.1 made this record there). Where a project still reads it (1.56; 1.55.1 reported it, the guards left low) — and wherever the folder's identity can't be told (`sameFolder` null — an inode of 0: some SMB servers, overlay / NFS cases; 1.55.1 wrote over it; 1.57, `"maybe"` too: A folder's identity, below) — it is merged into, never written over (after-hook.js `merge`, after.js `recordRaised`): the entries from before raised into it, each setting at the stricter (probe.js `ladderRank`), each revocation at the later time, an entry it lacks added whole, its own entries, fields and keys kept, its `meta.approvalGuard` never lowered (`merged`, `mergedElsewhere`); holding nothing past the one before (`holdsAll` from it to the one before, its meta no stricter) where the folder may still be the same one (no identity), the one before is written back byte for byte (`put back as it was`) — never over another folder's record (`other`: always merged into — review 1, the first cut wrote I's record over J's there); lowering nothing, or either record without a record's shape, left in place and reported (`elsewhere` / `raisedOnly` / `unmerged`) — but (1.57) one that is no record any more and holds nothing to keep (`emptyRecord`: an empty file, `{}`, `[]`, a record's skeleton — never text that does not parse: review 1, a comma too many), naming no stricter level than the one before, is the one before again where the folder may be the same one, while a project's own roadmap.json or another tool's file stays —: both need only the shape (`shaped`: review 1, a junk entry beside the merged ones left the record lowered where 1.55.1 put it back; review 2, the one before needing to be whole did the same where it could have been written back) — its entries the guards read broken are kept, at that reading's level at least (an entry of the one before: replaced by an object at that level, then raised), the meta at the strictest level any entry reads; what it writes is checked by the guards' own reading of both texts (after.js `holdsAll`, probe.js `ratchetReader`: one parse of each text, its broken level found once and its byte order mark rule the guards' — review 2: a parse per entry was quadratic, and an agent's 3000 entries outran the hook's 10 s with nothing said; an entry read broken holds only where the other names no edit guard, evidence mode or revocation), never assumed, and it is written compact (review 2: indented, 22 KB of nesting became 63 MB). It runs on at most 4 MB of both records together (1.57; 1 MB in 1.56), with the check's time left for their size (after.js `MERGE_MAX`, `MERGE_MS_PER_MB`, `noMerge`: some six passes over every entry, 0.1 – 0.45 s/MB measured — verdict pass, a record padded with 1.5 M entries took 12 s and the hook was killed at 10 s with nothing said; a real record is a few KB): past it, the one before is put back whole where the folder may be the same one (1.57: what it pads is the agent's, its version kept), another folder's record left in place and reported (`mergeBig`, or `late`). It is written by probe.js `jsonText` (1.57), as writeSite's: JSON.stringify's own text, built with a stack of its own where Node 18 – 24's recurses past its depth (some 4000 levels; 1.56 left such a record in place). A feature's revocations that are no map revoke nothing (state.js `revocationCut`): both readings skip them (review 2: one holding null threw — `the check failed on it`, the record left lowered). The merge writes into another repository's record only where the project reads it now (shared keys — two repositories' top-level projects are both `.` — then rise with it: the safe side, said by `mergedElsewhere`). A record in a git folder known to be the same is put back byte for byte, as before. None there where a project reads the path, the record is written back as before (`rm -rf .git && git init`: the new folder gets it back). Otherwise: lowered in place it is put back (it stays in force for whoever still reads it — the main worktree of a linked worktree whose `.git` was repointed, another project of the call; review 1: kept lowered before, `changed again since`), as it was it is accepted (`same`, after an approved call's `asked`). Its line says what happened and then adds `leftNote` (never in its place — review 1: a first design's labels replaced `could not be written back` and the put back of a shared record): `left in place` for one nothing touched, written back — into a re-made `<old>/.specs/` where git moved the folder away (writeFileAtomic makes the folders) —, `could not be written back` where `.git` became a file (engine review 4, L2: the first wording said a copy was always written). Beside a call the user approved nothing is said, as before. The same for a `.git` file that named its git folder through a link, rewritten to name it directly with the link removed in the same call (the gone spelling no longer resolves: no pairing — older, engine review 4, L3). A feature renamed by hand with a link left at its old name: its new name's state removed and, 1.57, the link removed too — the link alone (files.js `removeLinkEntry`), only where it leads to another folder of the same `.specs/` or of its `_archive/` (`linkedFeature`, asked again under the lock; the link is the call's: the snapshot read a plain folder there) — and the state written back in a folder of its own (`relinked`; before: no state in either place, fail-closed); left: a write that fails after the link is gone leaves an empty folder there, and the commands that bring the agent's version back don't make the link again (the line names where it led); a link to anything else, or at a case variant of the name in a case-sensitive folder of Windows (one journal key for both), is as before: nothing written through it, the agent's version kept.
    **The floor follows the project (1.57, after.js `carry`, `settle`).** A record the project of the call no longer reads (`left`, and a `via` note's), or one that is now one file with another's (`shared`), names `into`: the record the project reads NOW through the same `.git` (after-hook.js `intoNow`: the walks' `sites`, each record with the folder holding the `.git` that leads to it). Its guards are raised into that record — guards.js `raiseRecord`, the same door writeSite writes through (`onRecord`: the path pinned, never through a link, never a project's `.specs`, the record's lock) — by `recordRaised` with `other`: never over what is there, never lower; none there: the record is made, its text the one before. After every undo of the check (an undo may be of that very file; a change the carry makes is journaled `after`), never in a call the user approved (beside another one they approved: not raised, and said — `overlap`), nothing for a record that held no guard. Revocations go with the rest, by feature name: another repository's approval of a feature of that name, older than the revocation, has to be given again (review 1, stated). The line then ends with what became of them (`afterCheck.carry`: raised / held / failed). A record whose git folder is gone (`gitGone`) is judged last: its guards carried, it is not made again at the old place, where nothing would read it (`gitMoved`); not carried, it is, as before — and so where another project of the call lost it too and has its guards nowhere, or it lay in the `.git` folder of a work tree with nothing there now (review 3: a main worktree whose `.git` was deleted, its linked one pointed elsewhere, the main one in the call or not: `git init` there found no record; review 5 left out a folder that itself moved to where the guards are, a repository made bare — review 6: the same `git init`, the same fall, so it is made again there too). That raise is of the whole record, for every project it names — but not where another project that lost it had its guards lowered in it by a call the user approved for that one: there every entry but that project's is raised (review 5: none was, and a project of that repository no one named in the call lost its guards). A project's key where its folder isn't there when the walk asks (`gitSites`): the real path of what is above it, so the folder an undo makes again below one renamed in letter case, or turned to a link, is read by the key it has then (review 5, older) — and, after those sites, the path as given (`typed`), the key its entry was written under: by the first alone every hook read a level of 0 for as long as the folder was missing (review 6, HIGH). In the snapshot's `sites` such a one is `y: 1`; the walk after the call counts it only where the snapshot did — a project this call took away may be made again by the check, and no longer reads it then. Lost that way (`y` in `lostBy`), it is raised only where the record held no readable entry under the project's real key before the call: that one is the later word (the user's `init` after the rename lowers it, the older entry stays as it was). **Each project's own floor is then held by its OUTCOME (review 3, after.js `settle`, run once, after the undos and the raises):** the hook lists every place — a record and the project's key there — the project read before the call and reads no more (`lostBy`), whatever took it away: its `.git` moved, removed, replaced or pointed elsewhere, its folder renamed (in letter case too) or moved with a link left, its `.specs/` moved aside for the call, or two of these at once. What those entries held — the strictest of them all — is in force in what it reads now, or its own entry is raised into a record it reads that takes it, under its key there: the one the same `.git` leads to now, by the same key, first (its own path's key, never the `.` every worktree of a repository reads), then the nearest, the place of a project whose lowering the user approved last (the next one where one can't take it). A `.git` that names the same folder another way leaves the record the one it was (`oneRecord`, by the folder's identity). One rule on the result: a case for each way to lose one (reviews 1 and 2) let two lost together fall between them. A project can read one record by two keys: a linked worktree inside its main one (`<main>/.claude/worktrees/w1`, where Claude Code makes them) reads it as `.` through its own `.git` and by its path through the main one's, where it holds no entry. Its line: the record's, where it reads it no more; else one of its own ending in `keyNote`, only where something had to be raised. Only where the project is not gone (`projectGone`, asked after the undos, which put its files back — asked before them, `.specs/` moved aside in the same call as the folder made it one: deny to off, and nothing said, review 4): an empty folder (a submodule git emptied; a lone `.git` that holds no HEAD, the one this check made for its record), a file or nothing at its path (a clone deleted, a worktree removed) gets no entry in the repository above and no line of its own — an empty one keeps its entry in a record it read before, by the key it has now (review 5: emptied and moved with a link in one call, filled again in the next: deny to off). Anything else there counts as the project: a copy put in its place without its `.specs/` takes it back in the next call. Each record is read from its copy once a check (`recordBefore`), each read and merge asked against the time left (`timeToRead`, `noMerge`; review 4: own entries padded to a few MB, read again for each project, ran the hook past its 10 s). The look whether the new git folder's `.specs/` is a project's is bounded (`RAISE_SCAN_MS`; review 3: 100,000 folders planted there ran the hook past its 10 s). An old record the guards read as damaged can't be raised whole: the project's own level, as that reading gives it, is, and the line says the rest could not be (`own`); one with no copy kept (past 8 MB) is `failed`, said; one too big to merge too, its size asked before the record's door reads it whole (review 2: 90 MB there ran the hook past its 10 s, and nothing was said). A raise keeps no copy of the record it wrote into: it only adds. By design: two repositories' top-level projects share the key `.`, so another repository's record rises with it — the safe side.
    **A folder's identity (after-hook.js `folderId`, `sameFolder`; 1.57).** Device, inode and birth time → `true` (all three), `false` (another inode: another folder), `"maybe"` (the same inode, its birth time another or none) or `null` (no inode). An inode alone is given out again as soon as its folder is gone (Linux, ext4 / overlayfs: a copy put where `rm -rf .git` had been got the same one 19 – 20 times of 20, and the record was written over it as the folder's own); but another birth time does not make another folder (review 1: overlayfs gives a folder of an image's lower layer a new one at its first write, BSD's utimes moves it; 9p — a Windows drive in WSL or Docker Desktop — gives none). So `"maybe"` counts as the folder it was everywhere but in the write (`like`): the record there is merged into, a copy's own entries kept, and where there is nothing to merge the one before goes back whole, as 1.56 did by the inode alone. Windows: the file id alone, from 2^48 on (NTFS: a sequence number in it; a name made again within seconds takes the old one's birth time); read unsigned (`idOf`: from 2^63 on Node's bigint stats give it negative), 0 and all ones are none; below (FAT, exFAT: a directory slot), `"maybe"`. Two folders at ONE moment are compared by device and inode alone (`hereId`).
    A file past 64 MB, one the check's time left cannot judge, or one still locked is reported, and so is one already past 32 MB at the
    snapshot (no copy from before: only one that crossed 32 MB in the call is judged); its "before" is carried to the next call
    only after such a report, so an editor's change made in between while the file stays unreadable at the next snapshot is undone as that
    call's (kept). B-F6's rule reads the other features' lists from before the call: a hash another feature's first tick re-baselined
    earlier in the same call, then copied by another engine write, is put back (kept); it leaves out the judged feature's own ends by
    place (a swap between features by the CLI hides the other's list from it); a restore revives an archived feature's hashes and lifts
    into finish's union (no file added: nothing seen); a first tick in the same write — a `ticks` key a forged write can add too —
    exempts the write's added and changed files, as it does a changed hash. A process a call starts detached that writes after the call
    returns is never judged: the next call's snapshot takes what it wrote as its "before" (the after-check covers a spelling the approval
    guard lets through only for writes that land before the call returns). 1.57: an observed log is appended
    to and trimmed under a lock of its own (`<log>.lock`, files.js `logLockOf`, evidence.js `appendLog`), which an undo of it takes inside the
    feature's (one busy past its wait, or that can't be made: under the feature's alone, as before — review 2; the waits on busy locks share one budget of 2 s and the guards' records are judged first — review 3: four logs locked took the check's time and a record lowered in the same call was left so), a line called taken out is read
    again under it (`settled`), and one that answered `changed again since` is judged once more; left: a hook that finds that lock busy past
    1.5 s appends without it (a run is never left out for a lock), and can still lose to an undo or a trim then. The journal is rotated by
    one process at a time (`<journal>.lock`, never waited for: conventions.md → JSON state); a trim that loses another writer's append is accepted only where the file it replaced held that append
    (else the log is put back as before the call, the agent's version kept); a run line taken out is reported, never written back (the
    journal holds its digest, not its text); and two writers' appends landing in the other order than journaled are put back in the
    journal's order (both lines kept — the reader takes the last as the latest run).
- **The autopilot (1.45) — `hooks/autopilot-hook.js`, engine/autopilot.js (the lazy tier).** "Don't stop to ask whether to
  continue" as a hook, granted by the USER's typed line only: `/executeTask <feature> --autopilot [away]` (or `/dsx`, the
  `dev-spec-driven:` prefix too) STARTING the prompt, the whole word `--autopilot`, the feature named (its first argument that is
  no flag and no number — none: refused). The command is user-only and the model has no prompt box of its own — yet a command it
  runs can post a prompt into its OWN session, which reaches UserPromptSubmit as a typed line and grants (stated: The schedule
  rule → Limits) — and a prompt it SCHEDULES (CronCreate; measured on Claude Code 2.1.335, the 1.47 round's design), which fires as a UserPromptSubmit holding
  the line verbatim with no origin field, never grants (1.47: The schedule rule, below). **The grant** (`onPrompt`, prompt-hook.js's branch): `spec.autopilotGrant` — the feature exists, its
  next step is task work (implement or verify a task: `statusLine {feature}`, that feature's row — the step is the status line's
  reading, never a copy, never the line's pick), the covered set ONE section (1.47: without a mode word — `all` / `run` below; tasks.js `section`: counted by `**Checkpoint:**`
  lines, so two sections that share a checkpoint's text stay two), away only with the approval guard on (1.46: refused only when
  `approvalGuardLevel` — the effective level, the one reader — is `off`; at `ask` the approval hook raises the away session's asks
  to deny, The raise below: a deny holds in every mode, while an `ask` can be answered by a PermissionRequest hook,
  `--permission-prompt-tool` or an SDK host's permission callback with nobody watching) — then a session file, `sessionFlagFile("autopilot", session_id)` in the OS temp folder (never `.specs/`, roadmap.json or a
  commit: no teammate, clone or other session sees it), written whole (an exclusive `.<pid>.tmp` twin renamed over it), holding
  `{v: 1, project, feature, away, tasks, prompt (the turn's prompt_id), bg, best, stops, last, lang, at}`; read back only as this
  account's (POSIX), ≤ 64 KB, through the probe's regular-file reader. A grant line ends the old grant first. **The end**: any
  other prompt removes it (`off` to the user and the model) — but a `<task-notification>` whose FIRST `<task-id>` is an agent a
  hold stop recorded (`bg`, that Stop's `background_tasks` ids), which carries it over (`prompt` = the new prompt_id), and (1.46,
  A1) a `<task-notification>` carrying the grant's OWN prompt_id — a background agent that finishes while the turn runs reports
  mid-turn with that turn's prompt_id (measured below) —, a report, not the human: kept, nothing written. `carriedOver` keys on two
  inputs, the prompt's start and its prompt_id, so the human's end holds twice: a message typed mid-turn has the same prompt_id but
  no notification at the start; a notification of an agent no hold recorded, under a new prompt_id, starts a turn no Stop listed
  (ended). The model's context at an end (`offContext`) is true for both: a message it was not waiting for — the user's, or a
  report it did not track (1.45 said "the user wrote"). And a Stop or PreToolUse payload of another prompt_id removes it too
  (`grantOf`): the end holds twice, without the prompt hook.
  **The push** (stop-hook.js, Stop only, after the gate — only when the gate is silent and did not throw): the agent's
  `Status: BLOCKED | NEEDS_CONTEXT` line pauses it FIRST, whatever runs (`autopilotPause`: `STATUS_NOT_DONE_RE` on the raw tail OR
  on `statusProse` of it — a union broader than the gates' reading: a code span, a quote and a comment-split token pause, wrong
  only toward the human; the implementer and simplifier gates keep their own predicate, which a broader reading would make
  QUIETER — and the evidence gate reads the line as no admission, 1.45 review 2, R2R-1: a done claim with a tick lacking evidence
  that ends with its Status line is sent back first, `last: "gate"`, and the pause comes at the next stop); no
  `last_assistant_message` or `background_tasks` not an array → silent; an agent running (`type === "subagent"` or
  a non-blank `agent_type` — a property, never a type list; a shell or a monitor never holds) → silent, its id recorded; then
  `spec.autopilotStep`: a covered task next → the push (`hookSpecificOutput.additionalContext`, never a block — a version that
  ignores it just ends the turn), else the end (`done` · `stopped` · `gone`, a systemMessage). **Progress is a COUNT**: a
  covered task ticked past the most ever ticked (`best` — an untick and the same re-tick is none); 3 push stops without one →
  `stalled` (`AUTOPILOT_STALL_STOPS`; Claude Code's own cap, 8, resets on every tool call). Never a file signature: the observe
  hook logs every `_Verify:_` run, failed ones too, so a failing-verify loop would look like progress forever. The counter is
  WRITTEN before the push is sent: unwritten → no push. **The gate under a grant (F1, measured on a real Claude Code):** after a
  Stop-hook continuation every later stop of the turn carries `stop_hook_active: true`, so the gate's "never twice in a row"
  would silence it for the rest of an autopilot run. Under a grant it reads its OWN last answer (`last`): after `push` it runs
  again; its block is recorded first (`last: "gate"`), and a record that fails (a folder at the temp twin, the grant held open
  by another process — a background shell can — or a throw) leaves the SHIPPED reading: the block stands unless the payload's
  own `stop_hook_active` is true. So the gate is never quieter than without a grant (lesson 3, by construction: the shipped
  answer is still there to fall back on — the gate's answer was computed fine, only its record failed) and never sends a stop
  back twice in a row (the next stop carries `stop_hook_active`; its push can't write its counter either). Without a grant
  nothing changes. **The stops are the reference's, never a list** (fix round 1): `stopsFor` (in the grant's context and every
  push) and `awayDeny` name `subagent-execution.md` → Where autonomy stops and its `Status:` line, and every item of that
  section ends with its own (17-docs.js: a property over the section — each item's line pauses the autopilot — and no count or
  list in the texts); AUTO's six-kind list had left out the round's thrash and void-twice stops. **Away** (`decide`, PreToolUse `^AskUserQuestion$`): a deny with the reason in
  the grant's language, only for an away grant of this turn; i18n.js alone, no engine. It removes a human question and enforces
  nothing: it fails open. **The raise** (1.46, B1 — `awayRaise(payload)`, exported for hooks/approval-hook.js): is an away grant
  on in this SESSION? No prompt_id compare and never a removal: the approval hook ENFORCES (it fails closed), so it never reads the
  grant through `grantOf`, the fail-open reader whose mismatch removes it — the design did, and a background agent of the launch
  turn, still carrying that turn's prompt_id after a carry-over, ended the autopilot without a word at a plain `.specs` read and
  got `ask` where the raise was due. One owner of the format (`readGrant`), two predicates for two rules whose safe sides are
  opposite: the question's deny errs toward the human (held to the turn, `decide` unchanged), the raise toward strict (by the
  session: a human prompt a hook missed raises one turn more; the Stop's `grantOf` then removes it). What the approval hook does
  with it: Human approval guard → Away at ask. **The refresh** of stale roadmap files waits while an agent runs (`agentRuns(payload)`, the same
  property): a tracked ROADMAP.md rewritten under a background review voids it. **The cost** (every session of every project:
  the plugin is user-wide): without a grant the prompt, the Stop and the AskUserQuestion processes touch the grant's path with
  ONE lstat (after one sha1) and load no mcp/lib module for it, and (1.47) the prompt unlinks the session's end notice — one
  sha1 and ONE unlink more, nothing else (10-guards-hooks-cost.js counts them); a granted session's stops
  load the engine and the lazy tier; `awayRaise` without a grant is the same one lstat; the schedule rule's own (1.47) is in its
  bullet, below. **Limits, stated:** a scheduled prompt — The schedule rule's own limits (1.47; 1.46.1 stated that one granted);
  Claude Code 2.1.163
  or later (Stop `additionalContext`; `background_tasks` 2.1.145) — below it the grant says "on" and nothing pushes; it never
  restarts a turn (Esc fires no Stop;
  an API error fires StopFailure, which no hook continues; "Continue automatically at usage limit" may resume the session, and
  that prompt ends the grant); it answers no permission prompt; only ticks count as progress (code-only work stalls after 3
  stops); a report that starts a new turn no Stop listed — an agent that finished while the turn's last message was written (no
  tool boundary left), a scheduled task — ends the grant (A3's launch record, the one way to keep it, is cut: a new mechanism for a
  rare end toward the human); a user who types or pastes text starting with `<task-notification>` mid-turn (a report followed by
  their own words too — Claude Code joins only one sender's queued messages) keeps the grant, their own act, which loosens no
  gate (1.51: Claude Code 2.1.335 sends UserPromptSubmit with the same fields for a typed prompt and a task notification — no
  `source`, tried 2026-12-13 —, so the grant still reads the prompt's text); a message from another of the user's sessions ends it, and never grants (1.47, measured on 2.1.335 — the 1.47 round's
  B0.1, two `claude -p` sessions: a peer's SendMessage fires a UserPromptSubmit STARTING `<cross-session-message from=…>`, its
  text inside, so a grant line it carries is no grant line; SendMessage is not fenced); two plugins' same-named command: in `-p` (2.1.335) the bare name resolves to neither, and the typed line still grants (read
  as typed — UserPromptExpansion, which names the plugin-scoped command, is not used: it runs after UserPromptSubmit since 2.1.299
  and its version floor is unknown); the agent sees the session id in its shell's environment and could forge a grant — a
  section grant gains it nothing, but since 1.47 a forged `all` or `run` grant (the file names its own `mode` and queue) makes
  the Stop hook push across checkpoints and features with texts that say "granted by the user": no ENFORCED gate is loosened
  (approvals, the evidence gate, the guards, finish's blockers), a checkpoint is a prose stop and the run's record is a report,
  never evidence (stated; no binding is built — the prompt_id is in the transcript, no secret stands between the model and a
  hook) — or delete or rewrite its session's grant file, which gives the approval guard's `ask` back for that session (stated: a
  guardrail, not a sandbox); under away the approval hook's deadline still asks, and so does
  whatever the engine answers `ask` at deny too; every candidate project at ask the call may act on is raised. **Measured on
  Claude Code 2.1.335** (round 1.46, stream-json, an SDK host — the 1.45 checks owed in an interactive session): a message sent
  while a tool runs fires UserPromptSubmit at the next tool boundary with the running turn's `prompt_id` — it ends the grant; a
  background agent that finishes while the turn runs reports through UserPromptSubmit with that same `prompt_id` — a report, the
  grant kept (1.46); an auto-compaction keeps the `prompt_id` and fires no UserPromptSubmit — the grant survives it; a manual
  `/compact` fires no UserPromptSubmit and no Stop — it neither ends nor touches a grant; AskUserQuestion exists only where a host
  answers questions, and its PreToolUse payload carries the turn's `prompt_id`; a subagent's calls carry its parent turn's
  `prompt_id` while that turn runs (after it ended: unmeasured — nothing depends on it, the raise reads the session's grant).
  Unmeasured: the terminal UI's own queue (the CHANGELOG's `mid_turn` OpenTelemetry event says the same). **`/goal`** (Claude Code 2.1.139) is the general form; dsd's adds the engine's condition (the status line's step, not
  a model judging the transcript), the agent's `Status:` pause, the tick-keyed stall limit and away mode — don't run both (two
  pushers), and the push's wording stays unlike a goal's (2.1.328 fixed a goal ending early on another hook's same-worded
  result). Rows: mcp/tests/10-guards-autopilot.js.
- **The schedule rule (1.47, D0) — a scheduled prompt never grants: `hooks/schedule-hook.js`, autopilot-hook.js
  `noteSchedules` / `scheduledPending`.** What Claude Code does (measured on 2.1.335, the 1.47 round): a scheduled task
  (CronCreate, ScheduleWakeup, `/loop`) fires as a UserPromptSubmit with NO origin field — its text the tool's verbatim (M2b: a
  CronCreate of `/executeTask demo --autopilot away` granted) or one the harness composes (P1: `<<autonomous-loop-dynamic>>`; P3:
  `<<loop.md-dynamic>>`, loop.md's text MID-prompt). So no reading of the fired text can tell a fire from the user's line (H1);
  the rule keys on the SESSION. Two parts:
  - **The property (the grant):** a session with a scheduled task pending grants nothing. Every Stop payload carries
    `session_crons` — the session's tasks, `[]` when none (documented; every probe of the round) — and the Stop hook records it
    FIRST, before the gate, in any project or none (a schedule made before `dev-spec init` fires after it): a non-empty list
    makes `sessionFlagFile("autopilot-sched", session_id)` in the OS temp folder by ONE exclusive create (`wx`, 0600: presence
    is the record — nothing is written into it, so nothing is written through a link planted there); `[]` removes it; a Stop
    without the key (an older Claude Code) leaves it as it was. A grant line ends the session's old grant first, then ONE lstat
    of the record: there (a file, a folder, a link — presence) or unreadable (anything but ENOENT) → refused with
    `autopilotSchedule.scheduled` through the refusal's frame, to the user and the model. The user's own typed line is refused
    too while a task is pending (the stated over-refusal: the text says to cancel it — CronDelete, or Esc on an empty prompt for
    a `/loop` — and type the line once a turn has ended).
  - **The fence (the early word):** `hooks/schedule-hook.js`, PreToolUse `^(CronCreate|ScheduleWakeup)$`, on the e2e fence's
    pattern: a payload holding neither `--autopilot` nor a JSON `\u` escape is silent before anything else loads (Claude Code
    serializes the input with JSON.stringify, so the flag appears literally or not at all but through a `\u` escape; the escape
    test reads a backslash run of odd length, so a `C:\\users` path parses nothing); past it, ONE try — the payload parsed (a
    failure denies), every string walked, values AND keys, at any depth, under any name, each read whole and line by line (by
    `\n`, grantLine's own line, and by every terminator) through autopilot-hook.js `grantLine` (the grant's reading, never a
    copy) — any grant line → deny with `autopilotSchedule.scheduleDeny` (the project's raw `meta.lang`, hook-utils `rawLangOf`,
    the e2e fence's reader moved there; English when i18n can't load, pinned to i18n's text). No project probe (H4). The model
    learns it when it schedules, not at 3 a.m.; the property holds whatever text a fire carries.
  **Cost** (counts, 10-guards-hooks-cost.js "1.47 (D0)"): a Stop as Claude Code sends it now (`[]`) adds one sha1 and ONE unlink
  of the record, one listing a task ONE exclusive open, one without the key nothing — the Stop still loads only probe.js; a prompt
  with no grant line never reads the record, a grant line ONE lstat; the fence on a plain schedule loads neither autopilot-hook.js
  nor any mcp/lib module. **Limits, stated:** a background shell the model starts can delete the record (or forge a grant file —
  the autopilot's own "a guardrail, not a sandbox"); after a `/loop` cancelled with Esc no Stop runs, so the next grant line is
  refused once more; a turn that ends without a Stop (Esc, an API error) before its task fires leaves no record; a resumed
  session whose temp record was cleaned; a kept-tasks file written by hand; a new process the model starts (`claude -p`) is a
  new session with its own grant line; a command the model runs can also post a prompt into its OWN session — it reaches
  UserPromptSubmit as a typed line, no field tells it apart, and a grant line there grants (1.47 review 1, R1-FENCE-01: an older
  class — 1.45's section grant —, 1.47's `all` / `run` widen it; its reach is a forged grant's: the model can write the grant
  file itself); before Claude Code 2.1.328 a Code Mode script's output reached UserPromptSubmit as a prompt the same way
  (R1-FENCE-04, unmeasured); Desktop and cloud scheduled tasks start sessions of their own; the fence and the record let the call through when their process can't start or
  passes its 10 s (no `onFailure`); the record (0 bytes) stays in the OS temp folder after the session. A peer session's
  SendMessage is framed (B0.1, the autopilot's limits above). Rows: mcp/tests/10-guards-schedule.js.
- **The autopilot's grammar, `all` and `run`, its record and its end (1.47).** Rows: mcp/tests/10-guards-autopilot-run.js
  (`dev-spec run`: cli/tests/10-guards-run.js).
  - **The grant line's grammar** (`grantLine` → `{feature, away, mode, all, until, untilBare, unread, twice}`): the line holds
    only the command's flags, task numbers, ONE feature, `--autopilot` and the mode words RIGHT after it — `all` · `run` ·
    `until <word>` · `away`, each once, any order (1.60: `until` takes the NEXT word whatever it is — none, or a `--` flag, is
    `untilBare`, refused; the mode is `run` over `until` over `all`).
    Any other word refuses the line (`unread`: named back, the first 8, each ≤ 40 characters, no control character — a question
    quoting the flag never grants), as do a mode twice, `run` with a feature (`runNamed`), `all` with none and `all` with
    `until` (`untilAll`: all covers every task, until stops before). A feature named
    `all`, `run`, `until` or `away` is typed before the flag (`/executeTask run --autopilot`: the feature `run`, one section). The plain
    1.46 line grants as before, its file's shape unchanged (no `mode`, `section`, `run`, `subagents` key); a 1.46 line with an
    extra word is now refused (the safe side).
  - **`all`** (`/executeTask <feature> --autopilot all [away]`): the grant covers EVERY task of the feature (`coverOf`, mode
    all — the ticked ones too, so a ticked task's verify step stays covered) and records `mode: "all"`, `section` (the section of
    the last push's next task). A push that moves FORWARD from that section past sections whose every task is ticked and whose
    `**Checkpoint:**` closes them names each, in file order (`crossed` → `autopilotRun.checkpoint`: write its summary as More
    autonomy says, then on — several in one turn each); going back, or past a section with a task open, names none (under
    `_Depends:_` a section passed, gone back past, is named again the next time — stated; and a verify step moving into the next
    section names checkpoints whose tasks were all ticked before the grant — stated: knowing it for `all` needs a `was` of its
    own on the grant, a new field for a LOW, fix round 1's follow-up). The grant's texts say what each
    checkpoint costs (the user sees no story before the next starts, their feedback reaches no later task, the screens wait for
    their look at the end); the full list is subagent-execution.md → More autonomy's. Texts in the feature's language.
  - **`run`** (`/executeTask --autopilot run [away]`, no feature): the queue is `autopilotPlan`'s — the active features, in
    roadmap order, whose next step is task work, whose every dependency is FINISHED (statusNext's `finished`: its finish recorded
    and signed off, never its tasks' 100 %) or archived — its MERGE is not read (the engine runs no git): a dependency finished
    on a branch never merged lets its dependent run on a base without its code (stated, 1.47 review 1, R1-RUN-02) — and whose
    commits land on their own recorded branch (checked out) or on none a feature owns (HEAD is not another feature's recorded
    branch). The branch is read from the SESSION's checkout (`sessionCheckout`, 1.47 review 1, R1-RUN-01): the session's working
    folder (the payload's `cwd`; `run plan`'s working folder) when it lies in the project's repository (the same common git dir,
    guards.js `sessionSame` — worktreeProject's own test), so a linked worktree reads its OWN HEAD while the hooks map its .specs/
    to the main checkout's; else the project folder. A detached HEAD or a reftable repository reads as no branch: a feature with
    no record is queued (stated, R1-RUN-03). Each other one is skipped with its code (`step` · `deps` · `other-branch` · `gone`) and
    named in the grant. The queue is FIXED at the grant (a feature made runnable after it is never taken; a boundary only
    removes: the next feature not runnable any more is skipped, recorded with why). One feature at a time, every task,
    `subagents: true` (the grant's record of the run's mode — informational, read by nothing: R1-RUN-04). A feature ends at `done` · `stopped` · `stalled` · `gone` · `paused` (its `Status:` line with no agent
    running: that feature waits for the user and the run goes on with the next); the push names the next feature, after the
    checkpoints the ending one passed since the last push (`crossed` from the grant's `section`, R1-RUN-06) — only in the
    sections the run ticked a task in (`ticked`: its covered tasks done now and not in `was`, featureReport's rule), so a section
    ticked before the run took the feature (a verify only) is never named "not yet seen by the user". A pause
    while an agent runs — or a payload that can't tell (`background_tasks` not an array) — ENDS the run: the next feature's
    edits would void that agent's review. Two features in a row ending with no task ticked end it (`no-progress`: the grant's
    `run.noTick`, whatever their end; a tick resets it, and so does a feature that only re-verifies ticked tasks and ends done —
    its every covered task in the grant's `was`, its END `done` (its next step no task work: the last verify moved it on, or a
    step of the user's such as a re-review — the end is read, never a count of verified tasks: R3-RUN-01): R1-RUN-08, narrowed by
    review 2's R2-RUNFIX-01 — while its other ends count like a feature with no tick, so a queue of stalls still ends). A verify
    is no tick (stated, review 3's R3-RUN-02, older — the section grant's stall does the same): the stall count reads ticks only,
    so a feature whose ticked tasks are re-verified one per turn stalls at its third Stop, and two such features in a row end a
    run (`no-progress`). A message ends it (`prompt`, the UserPromptSubmit's off path); the
    queue's end is `done`. The grant file adds `mode: "run"`, `section`, `subagents: true` and `run: {id (= at), queue, i, noTick,
    was, ends}` — `validGrant` checks each (a `run` grant without its `run` is no grant). With `meta.checks` the run's context
    and each next push say to run the feature's checks when its tasks are ticked (`finish <feature> --run` — never `--write`,
    never a sign-off, never a merge); without them neither says it. The retry watchdog is read from the UserPromptSubmit hook's
    environment: when `CLAUDE_CODE_RETRY_WATCHDOG` is not on — read as Claude Code reads it, an environment boolean (1, true,
    yes, on; trimmed, any case): `watchdogOn`, the one reading, the hook's grant and `run plan` hand it the raw value — the grant
    says a usage limit ends the run and names `dev-spec run plan`, which prints the per-launch lines — POSIX a prefix (that
    process only), PowerShell set inside a `try` and both removed in its `finally` (`$env:` would stay set for the window, every
    later `claude` there waiting silently; the `finally` runs on Claude Code's exit, Ctrl+C included); the 6 h cap needs Claude
    Code 2.1.301 or later — never a settings.json `env` edit, which would make every session wait silently at a limit. The run's texts are in the PROJECT's language (it spans features).
  - **`until` — the stop (1.60).** Rows: mcp/tests/10-guards-autopilot-until.js (`run plan --until`: cli/tests/10-guards-run.js).
    `/executeTask <feature> --autopilot until US-3 [away]`: the word is a story id (`storyNumber`: `US-3`, `us3`, `US3`, any
    case; anything else → `untilNotStory`, the word named back through `recText`, ≤ 40 characters). The story's tasks are the
    tasks tagged `[US3]` — the tag decides, whatever the heading names (review 3's fuzz) — and the untagged or `[shared]` ones
    under a heading naming it (`storyIndex`, read once per file — `headingStories`: `US-?(\d{1,6})` not
    followed by a digit, so US-1 never matches US-12); none → `untilNoStory`, naming the stories the file has. Its STOP is its
    LAST task in the file (`storyStop`; 1.60 review 1 — a section's end took more: the shipped template puts a marker track's
    `## Story US-1 — Security` block right after US-1's checkpoint, in US-2's section), its checkpoint the one right after that
    task (`closingCheckpoint`: none when the stop falls mid-section) and the first heading naming it the title. A LATER story
    inside — one with a task of its OWN in the span (not also this story's), the first of them after this story's first (a
    heading that only mentions US-1 after US-2's tasks, a US-1 task placed after US-3's; review 3: a shared "Setup (US-1, US-2)"
    makes neither story earlier, and a task under a heading naming US-1 AND US-2 is US-1's own) — refuses it (`untilMixed`, code
    `until-mixed`): a stop there would take that story too — a refusal, never a wider grant. So does a task number of the span
    written again after it (`untilDuplicate`, `until-duplicate`; review 3): the grant keys tasks by number, and doctor's
    `duplicate-tasks` is only a warning.
    The grant is `all`'s over the tasks up to the stop (`untilCover`: the covered tasks, ticked ones too) — a feature whose next
    step lies PAST the stop is refused (`untilPast`) — and records `mode: "until"`, `until: "US-3"`, `section`; the push is
    `all`'s (`crossed` names each checkpoint passed) and when every covered task is ticked the end is `doneUntil`, naming the
    checkpoint right after the last covered task when one closes it there: the user is back for that story.
    `/executeTask --autopilot run until <feature> [away]`: the
    word is a feature slug (`untilNoFeature` when no active roadmap feature has it); `planUntil` cuts the queue AND the skipped
    list at the target's roadmap index — a feature after it is neither taken nor named; the target itself not runnable → the
    queue before it, the target among the skipped with its code (the grant's message and context add `runUntilPart` /
    `runUntilContext`, each given whether the target is TAKEN: not taken, they say the run stops before it). The grant's
    `run.until` and the record's `start.until` keep it; the queue's end is `endDoneUntil` (taken: the run's queue holds the
    target — else "stops before it, which it never took"). `validGrant`: `until` is a string exactly when the mode is `until`
    (a run keeps it in `run`). `dev-spec run plan` lists each queued feature's stops (`featureStops`: the stories still ahead —
    whose last task is not behind the next task, a mixed one left out —, their name — `storyName`: requirements.md's
    `### US-n (P1): <name>` without the id and priority, else the tasks.md heading naming it —, the open tasks up to the stop
    and its checkpoint; the first 30 printed) and, with `--until <story|feature>`, the stop's plan and the line to type
    (`/executeTask <feature> --autopilot until US-3` — printed even when the run's queue is empty: it grants its feature
    alone). With `<feature>` named the word is a story of it; without, a story id that no roadmap feature has as its slug reads
    as a story — of the ONE queued feature that has it still ahead (`storiesAhead`; several → `until-ambiguous`) — and any
    other word as a roadmap feature; an empty word → `untilBare`. The semantic reading ("until the Google login works") is the model's, never the engine's: the reference
    (subagent-execution.md → The autopilot) says to map the words to ONE story or feature from `run plan`'s stops, ask when two
    fit, and give the user the line — the grant stays the user's typed line. Stated (review 1): a story task whose
    `_Depends:_` points past the story's last task puts the next step past the stop — `untilPast` and no stop in `run plan`,
    the safe side; `run until` takes the roadmap name exactly, case and all (`Order-Notes` → `untilNoFeature`), while a feature
    named before the flag is read through the slug — a refusal, never a wider grant.
  - **One run per project at a time (stated, 1.59).** engine/autopilot.js holds no claim and no lock: two sessions granted
    `run` on one project read the same queue and can take the same unbranched feature. The three READMEs say so; a run claim
    waits for a real parallel use (the 2026-12-21 audit found no run.jsonl in any project). A notifier's contract's last
    clause — a run that goes on rewrites the grant, another lstat identity — is pinned in 10-guards-autopilot-run.js (1.59,
    the in-place-write mutant killed).
  - **The record** — `.specs/.execution/run.jsonl` (the folder ignores itself), the LAST run only: the grant's `start` line
    truncates it (`writeFileAtomic`), `feature-end` and `end` lines append through the write gate (git-ignored, so a line written
    while an agent runs — the run's end at its pause — voids no review). Its keys are fixed (`RUN_KEYS`; frozen in mcp/tests/fixtures/run-record.v2.jsonl — v1, the 1.47–1.60 lines without an end's
    time, is still read: cli/tests/10-guards-run.js reports one): `start {run, at, session (sha256 of
    the session id, 16 hex), mode, away, lang, queue, skipped, decisions, until?}` · `feature-end {run, at (1.61: when it was
    written, a UTC instant — runStep's one `now` per stop), feature, code, line?, why?, ticked, decisions}` · `end {run, at, code}`. A report anyone can write, never evidence: `runReport` checks every value it shows
    (control characters out, lengths cut — by code points, `cutPoints`, as the pause line and a checkpoint's text a push names:
    never half a surrogate pair, NOTICE-3's class —, counts as counts). `dev-spec run plan | report` (CLI-only — cli/tests/02-surfaces-
    parity.js NOT_OPERATIONS): the plan — queue, skips, the approval guard, the checks and dev-guardian's gate, the line to type,
    the watchdog (from a linked worktree the plan reads THAT worktree's `.specs/` — the CLI's project folder is the nearest — while
    the hooks read the main checkout's, guards.js worktreeProject: when the two copies differ the plan is not the run's queue, and
    `--project <the main checkout>` makes them agree — stated, review 2's R2-RUNFIX-02); the report — each feature's end, its ticks, the checkpoints passed unseen (a section the run ticked into, every
    task of it ticked now, a checkpoint closing it), the decisions past the start's count, each check's standing, its next step.
  - **The history (1.61)** — `.specs/.execution/runs.jsonl`: one summary line per EARLIER run — `{run, at, endAt, mode, away,
    until?, end, features: [{feature, end, ticked (a count), at}]}` (`historyEntry`'s key order) —, written when the next run
    starts (`keepRun`, inside `autopilotRecord`'s start, before the truncation: the record's run if it is another run than the one
    starting; the file rewritten whole through `writeFileAtomic`, the last `RUN_HISTORY_MAX` = 100 kept, a run already there
    replaced). A summary is `runReport`'s reading of the lines (a feature's FIRST end counts) and is read back the same way: every
    value checked (`recText` cuts, a time only a UTC instant, a count only a count, ≤ 200 features). `runHistory` (`dev-spec run
    report --history`, CLI-only) lists every run newest first — the history's, then the record's own (`last: true`) — and the
    pace. **The pace** (`runPace`): for each feature end with a time and a tick, the minutes since the run's boundary before it
    (its start, or the end line before it — features run one after the other) over the tasks it ticked; the median of the newest
    `PACE_SAMPLES` (20); a line with no time breaks the chain (the next span would hold two features), a feature with no tick is no
    sample but still a boundary, over a day per task (`PACE_TASK_MAX_MIN`) is no pace. **The estimate** in `runPlan`: the open
    tasks the run would take — a story's stop: its cover's (`until.open`); else each queued feature's (`coverOf(…, "all").open`)
    — × the pace, rounded → `{tasks, minutesPerTask, minutes, samples}` | null; the plan prints it, or "none yet". Rows:
    mcp/tests/10-guards-autopilot-history.js (cli/tests/10-guards-run.js `run report --history`).
  - **The end** — every end the Stop answers (`done`, `stopped`, `stalled`, `paused`, `gone`, a run's end) adds
    `terminalSequence`: ESC `]9;` + its text without a C0 / DEL / C1 character, ≤ 200 characters, + BEL (built with
    `String.fromCharCode`); it shows only where the terminal reads OSC 9 — never in the VS Code extension, `-p`, the SDK or a
    background session; it is unmeasured in a real terminal, Windows Terminal included (stated). And it writes the **end notice**, `sessionFlagFile("autopilot-end", session_id)` in the OS temp folder:
    the same cleaned text alone, ≤ 1024 bytes (cut at a character's edge, `…`), written whole (an exclusive `.<pid>.tmp` twin
    renamed over it, mode 0600) — a file any notifier may read, DSD names no reader. It is written BEFORE the grant is removed:
    during the Stop one of the two files exists at every instant, so a reader that sees neither knows no end is coming. Any
    prompt of the session removes it FIRST, one unlink, before anything of that prompt could write a new one (the user is back:
    it is moot) — but a prompt past 4 MB reaches the hooks as nothing, so it leaves the notice (stated, NOTICE-2). Its name and the grant's share h = sha1(the session id as given — never trimmed)'s first 16 hex, pinned on two
    fixed ids. Best effort: a notice not written is a bell not rung, never an end not made. A push rings nothing. A notice no reader
    took stays in the OS temp folder until that session's next prompt or the suites' runner's sweep (stated, NOTICE-6), which
    removes notices and grants untouched for 7 h — past the watchdog's 6 h wait, so a run waiting on a usage limit is never ended
    by a test run (scripts/test-runner.js AUTOPILOT_LEFTOVER_MS, R1-RUN-07).
  - **Stated:** a forged `all` / `run` grant (above); a checkpoint's summary is the model's prose — DSD records that it passed,
    not that the summary is good; a Claude Code session Claude starts from a shell (`claude -p`, `--bg`) looks typed to the hooks
    and could start a run of its own (the grant says so) — with `run` that residue is the whole roadmap; Desktop tasks and cloud
    routines likewise; a usage limit ends the run unless the watchdog is set at launch (auto-continue ends it too: its prompt is a
    message); Esc, an API error or a closed terminal ends it (no Stop continues); a dependent never runs in the same run as its
    dependency (its finish and sign-off are the user's) — and a dependency finished but never merged lets it run, on a base
    without its code (merge a finished dependency before a run: `run plan` lists the queue first); a feature on another branch waits; the record is the last run's,
    git-ignored, not evidence.
- **The read-only check (1.45) — `hooks/readonly-hook.js`.** A spec-reviewer or spec-verifier never writes; the hook proves it
  with what git sees, never with the agent's word (lesson 14: a property, not a sentence). The rules (mcp/tests/
  10-guards-readonly.js; the counts in 10-guards-hooks-cost.js, the role property in 09-evidence-agents.js):
  - **What Claude Code does (observed, 2.1.292 / the autopilot's run log).** SubagentStart runs before the agent's first turn
    with `agent_id` and `agent_type`, cannot block, carries no `agent_transcript_path`, and fires again on a SendMessage resume
    with the SAME `agent_id`. SubagentStop has the same `agent_id`; `{decision: "block", reason}` runs the subagent again, and
    the next stop carries `stop_hook_active: true`. PostToolUse(Agent) fires after a FOREGROUND dispatch's last SubagentStop with
    `tool_response {status: "completed", agentId, agentType}` — its `additionalContext` reaches the parent; for a BACKGROUND one
    (the default since Claude Code 2.1.232; an SDK host has no foreground) it fires at the launch (`async_launched`) and nothing
    fires at the completion but the next UserPromptSubmit, whose prompt starts `<task-notification>\n<task-id>ID</task-id>` —
    ID is the `agent_id`. So the controller's channel is two hook decisions: PostToolUse (keyed by `tool_response.agentId`,
    never `tool_input.subagent_type` — the model's text, matched case- and separator-insensitively since 2.1.140) and the
    dispatcher's `onPrompt` branch (every verdict of the session not yet said, plus each `<task-id>` of the prompt's first 64 KB
    whose record has none: its stop never finished → VOID). Never "dispatch reviewers in the foreground" — unfollowable in an SDK
    host, and a hook denying a background dispatch would lock reviews out there. A background review's `<task-notification>`
    delivered MID-TURN fires its own UserPromptSubmit with the running `prompt_id` (observed in `claude -p` on 2.1.335, at the
    next tool result's boundary — its note reached the model then; interactive unmeasured), so the note is said with the
    notification, whenever Claude Code delivers it; until the main thread's current tool calls return, it waits (a running
    `npm test` delays it: the reference's "in a wave, tick after every running review is back" covers that window).
  - **The key is `agent_id`**, the one key all three events share (SubagentStart has no transcript path). The observe hook's
    "the payload's agent_id is never read" is about ITS record (keyed by the transcript's name, so a dispatch is never counted
    twice); the transcript is `agent-<agent_id>.jsonl`, so the two agree. `^[\w-]{1,64}$` (it names a file), else nothing.
  - **The roles are a property** (09-evidence-agents.js RS8): the agents/*.md stems whose `tools:` hold a tool of the edit
    guard's matcher (PreToolUse, guard-hook.js's entry — dsd's definition of "a tool that writes the project's files", Monitor
    included) minus the evidence gate's roles (SubagentStop, stop-hook.js's entry) == the SubagentStart / SubagentStop matcher
    == the hook's `RO_ROLES` (re-checked on every payload). No description is read (a reword would drop an agent). An agent with
    no tool the edit guard watches (the critic, the ui-reviewer, the e2e tester) is out; a new agent with a shell fails the pin
    until the matcher names it; a new writer role joins the evidence gate first. Limit: an MCP file-writing tool given to a reviewer is not counted.
  - **The fingerprint**, all in the hook (the format's only reader): `rev-parse --show-toplevel` with `--git-path` config,
    config.worktree, info and hooks (2 s), then `status --porcelain=v2 -z -uall --branch --no-ahead-behind` in that root with the
    time left; GIT_OPTIONAL_LOCKS=0 (cli/git.js gitEnv: the hook never writes the index); cli/git.js `gitRun` with its
    `opts.timeout`. HEAD (`branch.oid`), the branch (`branch.head`), every entry line by path (index oids, modes, renames,
    unmerged entries, each untracked file — `-uall`: `-unormal` hides a new file in an already-untracked folder), a sha1 of the
    work-tree bytes of every tracked path whose work tree differs from the index (an lstat first: a link → its target, a folder
    → `dir`, past 32 MB → size + mtime + ctime), and git's own files — `config`, `config.worktree` (what `git sparse-checkout`
    enables: `git config --worktree core.fsmonitor …` changes no byte of `.git/config`), every entry of `info/` and of the hooks
    folder (core.hooksPath followed), and where each resolves (a --git-path is relative to the folder git ran in: resolved
    against its real path, so an 8.3 or linked cwd at the start names each file as git's root does at the stop). LAST (1.46 RU),
    the same content key of each untracked file (the `?` entries: what git ignores is never listed, never read), in the time
    the start's budget has left — all or nothing: past it the start keeps names only (no `untracked` key, never UNCHECKED: a
    degraded start is 1.45's, and adds no note — the owner's ruling); the stop reads the start's set alone (a new untracked path
    is `added` already; after a degraded start it reads none) and, past `STOP_MS`, is unfinished → VOID. A start's untracked
    file whose bytes differ at the stop → `edited` (`readOnly.change.edited`). A partial map was cut: every stop after a
    degraded start would re-hash its prefix (~3.4 s at 7,000 files). Never compared: `branch.upstream` / `branch.ab` (a fetch is
    someone else's state). Maps are null-prototype (a path named `__proto__` is a path). No count bound (lesson 9) — a time
    budget instead.
  - **The fail rule** (lesson 13, both halves). The START's trouble is the repository's: git failing in a repository →
    `unchecked: gitFailed`; past `START_MS` (3.5 s, half the stop's) → `unchecked: slow` (its remedy named: core.fsmonitor /
    core.untrackedCache) — what that bound hides: a repository whose fingerprint takes longer is never checked (measured: 40,000
    files 0.27–0.48 s alone, ~1.1 s each with 4 at once); no dev-spec project, no git (ENOENT) or no repository (no `.git` at or
    above the cwd, no GIT_DIR — read only on a failed start, to keep "not ours" silent) → `out`. The record is written FIRST
    (`pending`), so a start killed past that reads UNCHECKED. The STOP's trouble after a good start is the review's: any git
    failure, the tree gone, past `STOP_MS` (7 s) → VOID (`unreadable`); no record → VOID (a reviewer deleting its record, or a
    refused folder: fail closed — a refused one is named, `why.folder` with its path, so the user can act: nobody wrote; 1.46
    F5: a record folder removed mid-review — a temp cleaner, a reviewer's `rm` — is re-created at the stop with the start's
    own checks, never through a link, so its VOID record is there for the controller's note: 1.45 blocked and the note said
    nothing); `pending` / `unchecked` → UNCHECKED with no git; `out` → silent. A throw at the start is silent;
    one at the stop leaves no verdict, which a note reads as VOID. The block fires once: the first VOID stop answers `{decision:
    "block", reason, systemMessage}`; any later stop (`stop_hook_active`, or a void record) never blocks and stores the END
    state's changes; void is sticky (a reviewer "restoring" in between judged changed code). A resume's SubagentStart replaces the
    record (each segment judged on its own) but keeps a verdict not yet said (`prior`). Opts `clock` / `gitRun` are for in-process
    callers only — no test knob in this hook's environment.
  - **The record** — `os.tmpdir()/dev-spec-readonly/<sha1(session_id), 16 hex>/<agent_id>.json` (its state) and
    `<agent_id>.fp.json` (the start's fingerprint), hook-owned raw fs (as `sessionFlagFile` and the status-line cache), never
    under `.specs/`: a committed `.specs/.execution` file or link would refuse it, and it would sit in the scratch the
    fingerprint ignores. POSIX: the base is `dev-spec-readonly-<uid>/` — one per user (fix round 1: a POSIX temp folder is
    shared, so ONE fixed name let another account's folder — another user's, or this one's under sudo — void every review of
    this user's, honest or planted); the folders 0700 and this user's (`lstat().uid === getuid()`; a refused folder → no record
    → VOID naming it). Windows' temp folder is per user: the fixed name. Each start sweeps the session folders older than 24 h —
    one readdir of the base, never of the temp folder itself. No engine module, no facade export; the facade loads only to word a void / unchecked note in the project's language
    (i18n `readOnly`; `VOID —`, `UNCHECKED`, `Cause:` English-stable). The notes word at most 10 changes then count the rest
    (every one compared), and a prompt's note words 3 reviews then names the rest by id — every record read and removed.
  - **What is scratch is git's own ignore rules** — `.specs/<feature>/.execution/` ignores itself — never a name list here;
    `.specs/` is NOT excluded (a reviewer editing tasks.md voids its review): cli/git.js `gitState`'s `:(exclude).specs` is the
    evidence rule's, and one predicate never serves two rules. So the controller's own writes during a review void it (a tick,
    a spec save, the Stop hook's roadmap refresh): `references/subagent-execution.md` → "A void review is no review" makes
    writing nothing while one runs the controller's rule — a false void costs one redispatch, never a clean read. The texts the
    plugin itself sends that tell the controller to write a tracked file say so too (fix round 1): the evidence gate's "record
    that run with spec_complete_task" and its project checks' `spec_finish {evidence}`, and the away deny's `spec_decide` — each
    "after every review is back" (the §5.1 grep row of 10-guards-readonly.js reads them in every language). A rare one
    stays: the observe hook recreating a feature's `.execution/.gitignore` a user had deleted, mid-review. RO does not follow
    `meta.stopCheck` (one switch, one rule) and has no switch (C4 cut: a recurring false void goes to the user — the
    repeated-void stop).
  - **Cost** (per dispatch, never a test time): 2 git at the start — one `rev-parse`, one `status` — and the same 2 at the stop
    (~0.3–0.6 s on 40,000 files, the subagent's start and end wait for them); one hook process per Agent call of ANY subagent
    type (its pre-filter: one stat of the record, 0 mcp/lib modules); one stat per prompt in the dispatcher. tools/list, SKILL.md, the agent caps and `rules agents`: 0 bytes.
    1.46 RU adds one sha1 per untracked file at each end (the stop: the start's set), ≈ 0.45 ms per file per end (the hook
    process, Windows 11 with Defender on, ~2 KB files): 240 untracked files → +0.1 s, 2,000 → +0.9 s, 5,000 → +2.4 s; from
    ~7,000 the start spends its whole 3.5 s and keeps names only — at that edge the outcome flips between runs with the
    machine's load (what the bound hides, said once). 23 of 32 surveyed repositories hold no untracked file (0 reads).
  - **It cannot see** a write git ignores (the scratch by design, but also `.env`, `node_modules/`, build output) or outside the
    start tree (another worktree, another repository, the home folder, the temp folder); a change undone before the stop; a
    write git calls no change (`touch`, assume-unchanged / skip-worktree files, inside an already-dirty submodule); untracked
    files' bytes past the start's 3.5 s (names only — `untracked` absent from the fp); a nested repository (one untracked folder
    entry: an edit inside it); a file locked against reading at both ends (Windows: it compares as `unreadable`, so an edit by
    its lock holder is unseen — a lock taken or released mid-review voids); refs other than HEAD (C3), the global and system
    config, an include target outside `.git`, `.git/modules/*`; a path that is not valid UTF-8 (POSIX: compared by its line
    only); who wrote (parallel reviews all void, so does a concurrent user or controller write — and, 1.46, a program that keeps
    rewriting an untracked file: an IDE's workspace file, a swap file, a dev server's log or database voids every review it
    overlaps, where 1.45 read it clean; the remedy said to users is git's ignore rules); a reviewer rewriting its own record —
    one JSON write (`state: "out"`), or removing it and replaying its start through the hook, reads clean (no secret survives
    between two hook processes; a removed FOLDER is re-created at the stop and reads VOID, 1.46); a background review whose
    stop hook was killed and whose id never reaches a prompt; an inline review or another MCP client (no subagent, no hook).
    Windows: git lists the files behind an untracked junction, so their bytes are compared — and read — wherever they live (a
    retarget is judged by those bytes); a POSIX link is `link:<target>`. The fp holds a sha1 of each untracked file (an
    unignored `.env` too) in the user's 0700 temp folder, the exposure 1.45's tracked hashes had; a cloud placeholder (OneDrive
    Files On-Demand) among them is downloaded by the start's read — a sync read no deadline cuts; past the hook's 10 s the start
    is killed after `pending` → UNCHECKED, never clean (unmeasured). Older, the louder side: a `<task-id>` quoted anywhere in a
    prompt's first 64 KB (another agent's report, a paste) reads a still-running review as "its stop never finished" → VOID.
    The stop's own `git status` runs what git's config says (a planted `core.fsmonitor` runs once more before the VOID) — with
    the reviewer's own privileges, which its shell already had.
- **A project someone else prepared (1.62).** A folder can bring its own `.git/config`, git hooks and `.specs/`. The rule: no
  hook of hooks.json and no reading command runs anything it names; `--run` runs the `_Verify:_` lines and the checks, printing
  each first (cli/run.js), and the user is told to read them before the first one (references/verification.md → A `.specs/`
  someone else prepared). cli/tests/10-guards-hostile-project.js holds it: it sets every git trap (core.fsmonitor, a clean
  filter, textconv, an external diff, a merge driver, git's own hooks), runs EVERY entry of hooks.json — a new entry without a
  payload fails the row — and the reading commands, and looks at what ran. Two paths did before 1.62: `spec_metrics`' `ls-files`
  ran `core.fsmonitor`, and a missing object was FETCHED by the command a promisor remote names
  (`remote.<n>.uploadpack`) — by `metrics` and, with nobody asking, by the after-check's `cat-file` once a Bash call had moved
  HEAD. Now the after-check reads with `LAZY_OFF` (cli/git.js: GIT_NO_LAZY_FETCH for git 2.44+, GIT_ALLOW_PROTOCOL=none for any
  git): the object reads as missing, so it reports the change. `metrics` asks `mayFetch` first (a partial clone by its config) and
  reads no history there — with LAZY_OFF alone it took a missing state file for "no revert took a finish away" (the review's M1).
  Two more were older and Windows-only. A bare program name is looked for in the start folder BEFORE the PATH, so a `git.exe` at a
  repository's root (a plain clone carries one) ran: `fromPathOnly` (cli/git.js) sets `NoDefaultCurrentDirectoryInExePath` on this
  process around the start alone — libuv reads the CALLER's environment; left set, a `_Verify:_` would not find its own `gradlew` —,
  precommit-check.js for its whole run. A new start of a bare name goes through it. And a `.git` file or a commondir naming
  `//host/share` had every hook ask that host (Windows may send NTLM with it): probe.js `foreignShare` (this computer's own drive as a share is no other host: 1.55 R4FIX pairs a record by it), read by gitSites and
  guards.js gitCheckoutOf before any call on the path; the folder's own share (a mapped drive's too) is still followed. **Stated:** the read-only review's check runs `git status` — the config's
  fsmonitor and clean filter with it —, as the reviewer it watches does a moment later; blanking a repository's own filters
  would read git-crypt's and a local git-lfs's files as changed, and a submodule's config is out of reach. `dev-spec log` still
  fetches in a treeless clone, on the user's command.
- **The claim scan runs on a one-byte text** (mcp/lib/latin1-scan.js, loaded only for a prose past U+00FF; guards.js
  `stopScan`, hook-utils `claimScan`): V8 compiles a regex for one-byte and two-byte subjects apart, and the two-byte code of
  the patterns' `[\p{L}\p{N}_]` boundaries is large. `latin1Text` projects the prose to one Latin-1 character per code point (an
  index map leads matches back); `latin1Table` / `latin1Pattern` rewrite the patterns once to answer as on the original (the
  mapping: the module's header). A form the rewrite can't read (another property, `\P{…}`, a range past ASCII) → the text as it
  is: slower, never different. The hook's trigger regexes read the prose as it is. mcp/tests/10-guards-stop-scan.js checks
  3,000+ wide messages against `stopClaims(m, {plain: true})`.
- **Every hook runs in exec form** — `{"type": "command", "command": "node", "args": ["${CLAUDE_PLUGIN_ROOT}/hooks/<x>.js"],
  "timeout": 10}`: Claude Code spawns `node` directly, no shell, `${CLAUDE_PLUGIN_ROOT}` substituted into each `args` element as
  a plain string (spaces need no quoting; code.claude.com/docs/en/hooks → Exec form and shell form). Shell form runs `sh -c`
  (Git Bash or PowerShell on Windows) at 2–7× the cost, three hooks per Write / Edit or Bash call. **Minimum Claude Code
  2.1.139** (hook `args`): an older one runs a bare `node` — every hook silently off; INSTALL.md and the three READMEs'
  Requirements state it. Never go back to shell form; a new hook takes the same shape (mcp/tests/10-guards-hooks-cost.js checks
  every entry).
- **Which project a hook reads: `sessionProject({cwd, anchors})`** (engine/guards.js, on the facade). The MCP server works in
  `SPEC_PROJECT_DIR` = `${CLAUDE_PROJECT_DIR}` and records approvals, ticks and evidence THERE, while the payload `cwd` may be a
  git worktree (EnterWorktree, `.claude/worktrees/<n>`, a sibling checkout) with its own `.specs/` copy. The resolver: the
  nearest dev-spec folder at or above `cwd` (each level asked `isDevSpecDir`; ≤ `SESSION_MAX_UP` levels; never above an anchor that holds `cwd`; a
  network cwd only itself), then `worktreeProject(near, anchors)`: `gitCheckoutOf()` reads the nearest `.git` (a FILE: `gitdir:`
  → `commondir` → `linked`; a submodule's has no commondir); near in another checkout of an anchor's repository (the status
  line's `workspace.project_dir` too) → the same folder there; else near in a linked worktree → the same folder in the main
  checkout — when that one is dev-spec's. Folders compare by text, then real path (`sessionSame()`: 8.3 vs long names). Nothing
  near → the first dev-spec anchor. → `{project, root, worktree}`; `sessionPath(s, p, cwd)` spells a payload path under
  `project`. The hooks run `probe.sessionProjects` first (mcp/tests/10-guards-guard-downs.js), then ask the engine; the spec hook
  stamps a worktree's tasks.md save in the mapped project, SessionStart reports it, `statusLineProject()` maps the same way.
- **A hook IS its decision — `decide(raw, opts)`, exported.** Each hooks/*-hook.js exports `decide(raw, {timedOut})` → the ONE
  object its process prints (a permission decision, additionalContext, a block) or null (silent); it never writes stdout or exits,
  and reads the process's environment and working folder as the engine does. The file runs as a hook only as the main module
  (`if (require.main === module) runHook(decide, …)`), so a test calls it in-process — mcp/tests/harness.js `hookIn(file, {input,
  env, cwd, timedOut})`, spawnSync's shape, the environment and folder applied for the call and restored like cli/main.js `main`
  (testing.md → The harnesses). Exports beside `decide`: a hook's pre-filter where a test checks it (the approval hook's
  `candidate`, the edit guard's `mayWrite` / `pathWords`, the Stop hook's `mayClaim`).
- **Every hook runs on ONE runner — hook-utils.js `runHook(decide, {maxInput})` and `finish(obj?)`.** It reads the payload from
  stdin asynchronously (never `fs.readFileSync(0)`), runs `decide(raw, {timedOut})` once — at stdin's end or from the 2 s safety net
  (`SAFETY_NET_MS`; `timedOut` true: the approval hook's `partial` path) — and finishes with its answer; it turns an exception or a
  stdin error into a silent exit 0 (past its pre-check the approval hook catches its own and asks), feeds a terminal stdin `"{}"`
  and, past `maxInput` characters (the observe and plan hooks, 4 MB; the approval hook, 64 M), drains the rest and hands `decide` `""`
  and `{tooBig: true}` (the approval hook then asks, 1.41.1). A `decide` may answer with a promise (the
  approval hook's worker): `finish` runs with what it resolves to, a rejection silent. `finish` prints at
  most one JSON object and exits in the write's callback (conventions.md → Flush stdout before exiting). `payloadOf(raw)` is the
  payload object or null (not JSON, or no object: the hook exits), `eventOf(p)` its event name — the approval hook alone parses its
  own (a partial payload asks). A hook keeps only its decision: its pre-filter still runs first in its `decide`, and hook-utils.js
  loads nothing heavier when required — the probe comes through `probe()` on first use (requiring hook-utils.js: ~0.7 ms over an
  empty module; every fast path within the run-to-run spread of 1.27.0's — 1.27.1 History).
- **Every scan a hook runs on payload text is LINEAR.** A PreToolUse hook that runs past its timeout doesn't block the call
  (code.claude.com/docs/en/hooks), so a super-linear pattern is a way past the guard: no run class that holds its own start
  delimiter (`(?:^|[=,(])\.[^\s/]*[*?]` rescans `=.=.…` from every start — 120 K characters took the approval hook 16.7 s), no
  `[\\/]+$`-style tail, no nested quantifier over a path's segments — read the delimiter-free runs once (probe.js `dotGlob`, the
  edit guard's `pathWords`), split first (`mayWrite`'s `find … -delete`), walk segments or the text by hand (`guardedFileOf`,
  `trimSlashEnd`). mcp/tests/10-guards-hooks-cost.js times each reader by SHAPE (16 K vs 64 K characters of a hostile input: ≤ 8×)
  and the report's 120 K payload through the hook process. The engine's lexer and readers past the pre-filter read ≤
  `APPROVAL_COMMAND_MAX` (64 K) and stay linear (review 8 swept them: ~0.1–0.2 s at the cap; 1.41.1's sweep found and replaced
  `/[^\\/]*$/` — a separator-free run rescanned from each character: `dirPart` — and two `/[\\/]+$/` trims: `trimSlashEnd`). The
  approval hook adds a net under them (Human approval guard → The deadline): a reader that turns slow is asked about, never let
  through — but a prompt at deny is still a regression, so the readers stay linear.
- **What the hooks share before the engine loads — `hooks/hook-utils.js`** (not a hook; Node core and probe.js only, the
  probe loaded on first use): the runner above, `probe()`, the probe's readers (`readJson`, `textOf` …: a UTF-16 BOM decides,
  else UTF-8 — files.js `decodeText`; Windows PowerShell 5.1 writes UTF-16, and a UTF-8-only reader sees the guards "off"; the
  server's `approvalMeta` decodes the same way), the probe's `editTargets` / `fsTargetPath`, `approvalProjects` (Human approval
  guard), `sessionFlagFile` (`dev-spec-<kind>-<sha1(session_id)>.flag` in the
  OS temp folder), `claimProse` / `claimScan` / `claimMatch` (the Stop hook's pre-filter) and `parseProjectDir(v, base)` /
  `fileUriToPath` / `unexpandedVar` — ONE reading of an MCP tool's projectDir (`{none}` · `{dir}` · `{code: project-dotdot |
  project-network | project-uri}`), which **mcp/server.js** requires too (`HOOK_UTILS`, its `RE_DOTDOT` included). mcp/tests/
  10-guards-guard-downs.js and 10-guards-shell-writes.js check they agree with the engine's. **A hook's raw read below `.specs/`
  opens a REGULAR file only (1.42)** — probe.js `readRegularJson` (roadmap.json in the guard, Stop and observe hooks, each
  `.state.json` of the Stop pre-filter), observe-hook `readTasksText` (an lstat, then `openRegular`): a link, a FIFO, a device, a
  folder or an lstat that throws is no file, as the engine's read gate reads it, and each hook keeps its own no-file answer (the
  guard: the user's default; the Stop gate: the user's option; the observe hook: no checks, change.md) — a FIFO tasks.md held
  every Bash call's async observe hook in one open for the rest of the session (mcp/tests/10-guards-hooks-cost.js "B142-13").
  Known limit: a regular roadmap.json holding valid JSON that is no object (`null`, `[]`) turns the guard hook's pre-filter off,
  while the engine reads it as no `meta` and applies the user's `DEV_SPEC_GUARD_DEFAULT` — looser than its engine, no escalation:
  whoever can write that file can write `meta.guard: false`, which turns the engine's guard off too (both trees, 1.41.2 and 1.42).
  The observe hook's SubagentStop reader opens an agent's transcript (outside the project) by the same rule — an lstat, then
  `openRegular` —, never a copy of `readRegularJson`'s body (it reads in chunks).
- **What the hooks and the engine both read — mcp/lib/probe.js, ONE copy** (never a renamed copy in a hook: the 8-line duplication
  guard can't see one — review 8): the approval pre-filter (`approvalCommandMayBe`, the one test of a command as it came —
  `approvalMayBe` over `APPROVAL_CANDIDATE_TESTS` on its plain text (`approvalPlain`), `gitTickWrite`, and (1.49) the text once more
  with its backslashes as blanks: a separator taken out joins two words —, `RE_APPROVAL_VERB`; the engine's `approvalCandidate` adds
  a PowerShell `-EncodedCommand`'s decoded script, the hook passes any encoded-looking call on), the guarded files by path (`guardedFileOf`, `specsParentOf`), dev-spec's approval-shaped tools
  (`RE_APPROVAL_MCP`), every other MCP server's tool (`approvalHookMatcher()` — hooks.json's matcher: every `mcp__` tool but those of
  `OWN_MCP_PREFIX`, 1.46 X-1 — and `mcpPathArgs`, its input's strings), the file tools by their verb (`MCP_FILE_VERBS` →
  `isMcpFileTool`: the engine's covering split and the hook's early exit), the observe pre-filter (`observedNorm` / `observedBodies`),
  and (1.46) the guards' floor (`RATCHET_LADDERS`, `ladderRank`, `gitSites`, `siteRecordRead`, `ratchetEntryOf`, `ratchetFloorOf`,
  `ratchetFloorRaw`, `userGuardDefault`, `ratchetMeta` — Human approval guard → The floor). guards.js
  and evidence.js require them at load, the hooks through `probe()`. A guard-down another module reads in a command it names
  (dev-guardian's, engine/guardian.js) adds its test to `APPROVAL_CANDIDATE_TESTS` and its file to `guardedFileOf`: the hook's pre-filter
  and the engine's stay one.
- **Commands never reuse a Claude Code built-in name** (`/init`, `/status`, `/doctor`, `/commit`, `/review`): one that could
  collide takes the `spec-` prefix (`/spec-setup`, `/spec-status`, `/spec-doctor`, `/spec-review`).
- **23 commands, 2 of them model-invocable.** Model-invocable skill and command descriptions share ONE budget across all
  plugins (1 % of the context window; on overflow descriptions drop). So the phase commands live in `/spec`, the rest are
  umbrella commands with subcommands (extending.md has the old → new table), and every command but `/spec` and `/spec-bugfix`
  sets `disable-model-invocation: true`: its description leaves the model's context, the user still types it, Claude can't run
  it. The model-visible listing (those two + the skill's) stays ≤ 1,500 characters, each description ≤ 125, one English line
  (the multilingual triggers live in SKILL.md) — mcp/tests/10-guards-guard-downs.js. A model-invocable command never tells the model
  to RUN a user-only one (17-docs-identifiers: "record it with `spec_approve`", never "with /approve"). prompts-resources.js
  `parseFrontMatter` ignores the key (the D4 strict-YAML check accepts it); the MCP prompts serve every command.
- **Lean bodies.** A command routes (its subcommands), names the ONE tool call (or CLI line) per subcommand, and states the few
  rules that matter (show the verdict, approvals are the user's, evidence before claims); catalogues — check ids, result keys,
  flag lists — live in the tool results and `references/`, named by the full
  `${CLAUDE_PLUGIN_ROOT}/skills/dev-spec-driven/references/<file>.md` path (an MCP prompt resolves it too; 17-docs P9 fails a
  bare `references/…`). Only `/spec`, `/spec-bugfix`, `/executeTask`, `/spec-review` and `/spec-tour` say "use the
  dev-spec-driven skill"; the self-contained ones don't pull SKILL.md in.
- **`allowed-tools` on the read-only commands** — `/spec-status` and `/dss` (`spec_status`, `spec_next_action`),
  `/spec-doctor` and `/spec-report` (`spec_drift`) grant their tools for the invoking turn by plugin name
  (`mcp__plugin_dev-spec-driven_spec-driven__<tool>`, comma-separated). Only a tool no argument makes write (`readOnlyHint`
  true): `/roadmap`'s `spec_roadmap` and `/spec-report`'s `spec_metrics` write with `write` and ask like any writer
  (mcp/tests/10-guards-guard-downs.js reads every command's list against tools/list). `claude
  plugin validate` (2.1.292) doesn't parse a command's front matter: it checks none of this.
- **The aliases follow the full command.** `/ds`, `/dss`, `/dsx` read and follow
  `${CLAUDE_PLUGIN_ROOT}/commands/<spec | spec-status | executeTask>.md` with their arguments (Claude Code substitutes the
  variable in a command's body; `getPrompt()` does for an MCP client), so an alias never drifts; each keeps a short fallback of
  the rules that matter (/dsx: `_Depends:_`, the micro-cycle, the scope rule, evidence).

## Guard mode
- **`roadmap.json → meta.guard`** (`spec_init {guard}` / `init --guard on|off|scope|tests`; `"scope"` — tasks-and-evidence.md →
  End-of-turn evidence gate and scope guard; `"tests"` — scope plus protected tests, tasks-and-evidence.md → Protected tests;
  the ladder off < on < scope < tests is approval.js `GUARD_LEVELS`). `hooks/guard-hook.js` (PreToolUse `Write|Edit|NotebookEdit|Bash|PowerShell|Monitor`;
  a MultiEdit payload is read too) is silent unless the guard is on (off costs one raw JSON read); `guardCheck()` reads
  roadmap.json + each feature's `.state.json` / tasks.md, never a repo walk. Before it knows the guard is on its own errors never block:
  a malformed payload, a broken roadmap.json, any exception → exit 0.
- **Its deadline (1.52)** is the approval hook's (Human approval guard → The deadline): one runner for both, hook-utils.js
  `runByDeadline({ file, mark, needs, decide, failed })`. The main thread runs `needs` — the payload's pre-check and `guardedIn`, the
  session's own projects before any folder a path names —, so an unguarded project, or a call that writes no file, starts no worker;
  `decide` runs in the worker, and no answer by 6 s, an error, an out-of-memory, an exit without an answer or a worker that cannot
  start ASKS (`guardMode.noAnswer`, the project's language). Until 1.52 such an edit went through: 1.42 had cut "a deadline that asks on
  slowness alone" because it would have answered from a PARTIAL plan (a protected test an unread feature holds, allowed) — this one
  never answers from one: it asks whatever was read. What stays silent: trouble before the guard is known to be on (the session's
  folders or its roadmap.json never answering). With the guard on an edit costs about 20–80 ms more (the worker's start; 11 runs each,
  Windows), with it off about 10.
- **Shell writes are edits.** A command passes the pre-filter only with an output redirection, a writer's name or `find` with a
  writing action (`mayWrite`: `RE_SHELL_WRITE`, then each simple command's first `find` and its `-delete` / `-exec`… after it;
  reads, test runs, builds and git exit there), then `spec.shellWriteTargets(command, mode)` — the approval guard's reader
  (`shellSegOps`; git's restores and a path starting with an unknown variable left out) — sends each file through `guardCheck`.
  **The candidate projects** add the nearest dev-spec `.specs/` above the edited file (`pathWords`: ≤ 8 path-like words of the
  command's first 64 K; never a network path): at a monorepo's root, `packages/app/.specs` guards `packages/app/src/a.ts` — the
  engine checks the session's project AND `sessionProject({cwd: dirname(file)})`, the first ask wins.
- **A folder holding code is code** (`guardFolderCode`, review 8 C14 — `rm -rf src` passed while `sed -i src/util.js` asked): a
  target that is no code file by its name but a folder (lstat, never a link) is a code edit when scan.js `folderHoldsCode` finds a
  code file in it — breadth first, ≤ `FOLDER_CODE_ENTRIES` (2,000) entries (past them: it may — ask), links never followed, the scan's
  ignored folders (`SCAN_IGNORE`: node_modules, dist, build, .git, .specs…) neither entered nor code themselves (`rm -rf
  node_modules` asks nothing). A glob in the target's last segment (`rm -rf src/*`) reads the folder's entries it matches (≤
  `GUARD_GLOB_ENTRIES`); a glob higher up is not read (at level tests such a target still reaches the protected-test decision —
  Level tests below). So every removal / move spelling the guard reads — rm -r, rmdir /s and rd /s
  (cmd), Remove-Item -Recurse and PowerShell's rm, find … -delete, mv / Move-Item — asks for a code folder as for a code file. A
  network path is never read. git stays the user's — the edit guard reads no git command: `git rm -r src` asks nothing, as
  `git rm src/a.ts` and `git checkout -- src/a.ts` don't.
- **"Code" is `isCodeFile(rel)`** (engine/scan.js), ONE notion the guard, the brownfield scan, `spec_scan {coverage: true}` and
  the test-code scan share: `CODE_EXT` (a broad list) plus `TEST_EXTRA_EXT` (`.bats`, Perl's `.t`) on a file that IS a test
  (`isTestFile`: `t/basic.t` yes, `notes.t` no; 1.38: `__mocks__/`, `__fixtures__/`, Cypress's `*.cy.ts` — test files at the
  scope level and in Phase 4); `GUARD_CODE_EXT` = both (trace's `plannedOutsideCode`, the reuse check). The
  scans set test fixtures apart (`isTestFixture`: a `.sql` / `.ipynb` in a test folder not named like a test, all of
  `testdata/`; the test-code scan still reads one a test plan's File column names); the guard doesn't. It is an allow-list —
  docs say "a broad list of languages", never "any source file"; add a language to `CODE_EXT` (+ the guard test in
  mcp/tests/16-conventions.js, and `RE_TEST_NAME` + the `isTestFile` matrix in mcp/tests/13-imports.js when its tests have a
  naming convention). Docs, config, data (`.psd1`), markup and styles stay silent.
- **When it asks.** A code edit outside `.specs/` while no non-archived feature holds approved, unfinished tasks →
  `permissionDecision: "ask"`. A forced tasks approval counts, with a `systemMessage` note ONCE per session (a marker per
  `session_id` in the OS temp folder). A phase awaiting a role's sign-off is not approved. Exceptions, at both levels: a TEST file
  while an unfinished feature has an approved test plan (why `tests-phase`), and any code edit while an ACTIVE spike exists
  (undecided or with open tasks, within its timebox — why `spike`, field `spikes`; at `scope` it never overrides the approved
  features' plan). A tasks approval whose content no longer matches tasks.md is `stale` and covers nothing; one without a
  fingerprint counts; "changed" is next_action's `approvedContentSame` (gates-and-approvals.md → Approval fingerprints).
- **Level tests (1.36)** — `guardCheck` asks engine/protect.js `protectedTestDecision` FIRST, before the stale / tests-phase /
  spike / scope answers: a target on the list of any feature with open tasks (a stale or pending one too) or with no finish
  recorded (its tasks all ticked) asks — `why` `protected-test`, `level` `tests` — unless a task that can start now of a covering
  or forced feature names it exactly in `_Implements:_` (never a reopened task with a tick record — the ask then says the test is a
  reopened task's planned test, which needs a lift) or a lift is in force (until a `protect <file>` record — 1.36.0 review 3: its
  feature's tasks or finish no longer matter). The target as the file
  system reads it: an existing one by its real path (a link, a junction, the on-disk case), a glob in ANY segment (`tes?/`, `*/`,
  `[t]est/`) — a folder target too: a target with a glob skips guardCheck's not-code allow at this level (`rm -rf tes?/unit`,
  `packages/*/test` — `guardFolderCode` reads the last segment only) and is not-code after the decision when no protected test
  matches —, a case variant of a listed file by folded membership (tasks-and-evidence.md → Protected tests → The decision);
  **deny** when `meta.approvalGuard` is deny (the edit guard's only refusal — the project declared the human's decisions the
  human's): `reason` for the agent (don't route around it), `userNote` for the user (the `!` lift line — naming the feature
  being worked on). `.specs/<feature>/tests/` is guarded there (never `allow("specs")`); a non-protected
  target goes on to the scope rule, whose answers carry the real `level`. **The hook** reads every target of a call and prints the STRICTEST
  answer — deny > a protected test's ask > any other ask (the first ask won: an out-of-scope file first hid the protected one)
  — with `systemMessage: userNote` on a deny; its raw pre-check reads `meta.guard === "tests"` and `DEV_SPEC_GUARD_DEFAULT=tests`.
  Each feature's tasks.md is parsed once per call (`blocksOf`, shared by the scope and protected-test readings). **git stays the
  user's**: no git reading at this level either — finish's hash check names what a git command changed.
- **One read-cache scope per project per hook event (1.42 perf-1).** The hook first lists every (project, path) check — target by
  target, the session's project then the file's own (`seen`), every engine call but `guardCheck` made then, outside any scope —, runs
  each project's checks inside ONE `spec.withReadCache` (in the order the projects first appear), and folds the results in the
  checks' own order (the strictest wins, the first among equals, the first note) — the object the per-target loop printed. Each
  feature's tasks.md / `.state.json` is read once per project per event, and parsed once per process (the task-blocks memo,
  tasks-and-evidence.md → Tasks: ONE scanner): a 16-file `sed -i` on 200 features read 6,400 files (6.8–7.4 s in-process), now 400
  (0.70–0.83 s; 40 features 1.4–2.3 s → 0.15–0.18 s). **Per project, never one scope over two:** a scope's gate root comes from the
  OUTERMOST project it recorded (files.js `gateRootOf`) and its template / pack memo from the call's project — on ordinary layouts
  the answers are the same, but a package below a folder NAMED `.specs` (`vendor/.specs/pkg`) would read its own linked `.specs/` as
  a refused deeper part under the root's scope. guardCheck, guards.js and the facade are unchanged. A decision past the deadline asks (1.52, above).
- **Inside / outside the project** is decided on real paths too (`insideDirAlias()`: an 8.3 name, a junction or symlink to the
  project is inside), never for a NETWORK path (`isNetworkPath`): its realpath would open an SMB connection to a host the agent
  named — `networkPathInside()` decides on the text (inside only under root's own `\\host\share\…`), so a project on a share
  stays guarded. On win32 the target is read as the file system reads it (`guardTargetPath(p, win)`: `a.ts::$DATA` IS a.ts;
  `/c/…` is `C:/…`; an inside target holding `~<digit>` through its real path — `src/MAIN~1.JAV` IS src/Main.java — and a shell
  target also as Win32 trims it: Human approval guard → Windows' own readings). The session's own folders (payload `cwd`, the anchors) are Claude Code's / the user's: hooks use a network
  cwd, never walk up the share or realpath it; the save hook skips a network `.specs/` file outside them.

## Human approval guard
- **`roadmap.json → meta.approvalGuard`** = `off` (default, absent) | `ask` | `deny` (`APPROVAL_GUARD_LEVELS`, in order).
  `spec_init {approvalGuard}` / `init --approval-guard off|ask|deny` (else a localized CLI error; `approvalGuardInput()` →
  undefined leaves it unchanged); written under the roadmap lock, never when unchanged; the result reports `approvalGuard` (+
  `approvalGuardNote`).
- **The hook** `hooks/approval-hook.js` (PreToolUse, anchored matcher = probe.js `approvalHookMatcher()`:
  `Bash|PowerShell|Monitor|Write|Edit|NotebookEdit`, `(mcp__.+__)?(spec_approve|spec_feature|spec_init|spec_add_track)`, and (1.46
  X-1) EVERY other MCP tool, `mcp__(?!plugin_dev-spec-driven_spec-driven__).+` — any server's, whatever its name says: a tool with no
  file verb in its name wrote roadmap.json through a path argument (Playwright's `browser_take_screenshot {filename:
  ".specs/roadmap.json"}`), and the verb list let another server's `spec_write_file` through by its `spec_` head. dev-spec's own
  server is left out for its cost, not because it is trusted: its writes go through the engine's write gate (`steering_scaffold
  {file: "../roadmap.json"}` is refused); a dev-spec server you register by hand pays the cost. `OWN_MCP_PREFIX` is pinned against
  plugin.json's name and mcp/servers.json's key (a rename can only make the exclusion stop excluding); mcp/tests/10-guards.js checks
  hooks.json holds the built matcher). Monitor runs its command in the Bash tool's shell. A call that can't be an approval exits
  before any file read (the hook's `candidate()` — hook-utils.js's, which approvalProjects also runs on the unread tail past 64 KB:
  one predicate, 1.45 review 3 R3G-4 — is the probe's `approvalCommandMayBe` — the engine's `approvalCandidate`, a superset: a
  command naming `dev-spec`, `.specs` or a guarded file; a path naming `.specs`, a `~N` short name or a guarded file —
  `RE_EDIT_MAYBE`); else ONE raw roadmap.json read per candidate project, and only then the engine — EACH candidate with the
  guard on judges the call with its own level and meta (its checks: dev-guardian's files are guarded only where a check runs the
  gate), the strictest level's first, the strictest ANSWER wins (`permissionDecision`, + `systemMessage` for deny). One meta for
  every project (the strictest level's) let an outer project at deny without the check drop a nested one's dev-guardian files
  (review 9). Its own trouble before that point exits 0; past it, an engine failure ASKS (`failClosed`).
- **The deadline: the hook decides by a deadline, not by Claude Code's timeout (1.41.1).** A PreToolUse hook past Claude Code's timeout
  lets the call through, so every slow reader was a way past the guard (R1 and review 1's S1-F1 / F2 / F3). As a process, the hook's
  MAIN thread (hook-utils.js `runByDeadline` since 1.52, the edit guard's too) arms a timer at the process's start (`DEADLINE_MS` = 6 s from `process.uptime()`'s origin), reads stdin (≤ `MAX_PAYLOAD`
  = 64 M characters: past it the payload is not held — `runHook` drains it — and the hook asks, why `partial`, whatever the level) and
  runs the pre-check alone (`needsDecision` = decide's `preCheck`, text only: a call that can't be an approval exits silent, no worker,
  nothing read from disk; a payload past `MAX_INPUT` = 16 M is never parsed on the main thread — the worker decides on it WHOLE, as on
  a small one: review 2, R2H-F3 — round 1 read its head as a partial payload, the session's projects only, so an oversized Write of
  ANOTHER guarded project's roadmap.json went through). Everything else —
  the candidate projects, their roadmap.json, the engine, the decision — runs in a `worker_threads` worker (this same file, its
  `workerData` marked) with `resourceLimits` (`WORKER_LIMITS`: 512 MB old space). A payload is held more than once: the main
  thread's string, the worker's copy (`workerData` is cloned, never shared) and the worker's parse. The peak RSS is about 5
  bytes a character (about 10 for two-byte text): 345–373 MB at 60 M characters, 588–639 MB two-byte (Linux / Windows, the hook
  as a process, 1.44). `WORKER_LIMITS` bounds the worker's heap alone, never the main thread's string. `decide` is unchanged
  and still exported for the in-process tests (`onLevel`: the worker tells the main thread the strictest level and the project's language before it loads the
  engine). No answer by the deadline (why `timeout`, its own sentence), a worker error or out-of-memory, an exit without an answer, a
  worker that could not start (why `error`): ask, in the project's language once the worker named it — silent once the worker said
  level 0, no project the call may act on guarded (R2H-F7). The margin, measured on
  Windows 11 (the hook as a process, a project at deny, 20–25 runs): idle — a normal approve 294 ms (p50) / 402 ms (max), the answer
  past the deadline (a busy worker: the reason's i18n load, the write, the exit) 91 / 131 ms, the spawn to the process's start 35 / 47
  ms; with four test suites running (both suites of two checkouts, `--jobs 6` each) — 1,253 / 2,324 ms, 339 / 1,116 ms, 127 / 642
  ms. So a legitimate decision stays ≥ 2.5× under the deadline and hooks.json's 10 s leaves 4 s for ≤ 1.8 s measured past it; the
  timeout stays 10 s. Idle, interleaved against the parent (25 runs each), the worker costs a candidate nothing measurable (an
  approve 173 vs 177 ms: the main thread no longer loads the engine); a call that can't be an approval pays only requiring
  `worker_threads` (~1.5 ms); a Write whose path passes the text pre-check but is no guarded file (a `~1` short name in it) now
  starts a worker to read its real path: +18 ms.
  `DEV_SPEC_TEST_APPROVAL_DEADLINE_MS` LOWERS both hooks' deadline (tests: the hermetic chains keep `DEV_SPEC_TEST_*`; a higher or malformed
  value is the default). **A worker held in a native call (1.50):** Node joins its workers at exit, so one inside ONE
  native call that never returns kept the process alive past Claude Code's timeout, and the call went through (review 2, R2H-F1: a
  FIFO named roadmap.json under a folder a command `cd`s into; a link to a network share that never answers: 21 s). Past the deadline
  the worker is terminated, then — it ended, or `STUCK_MS` (0.5 s) passed — the answer is written, and on the process's `exit` a worker
  still there has the process end itself (SIGKILL, TerminateProcess on Windows): the same case is an ask at 6.6 s, before hooks.json's
  10 s. The exit code is then not 0; Claude Code (2.1.335, tried on Windows: a hook that printed its answer and killed itself) goes by
  the JSON it printed, deny and ask alike — silent (level 0) it is a hook error that blocks nothing. Its documentation says so: a
  PreToolUse hook that exits with another code than 0 or 2 but prints JSON that passes validation is decided by that JSON (hooks.json
  sets no `onFailure`; read 2026-12-11, review 2: R2-REST-03). It says nothing of a hook ended by a signal. On Windows Claude Code
  reads the answer only once the process exits — a hook that prints its answer and stays alive, stdout closed or not, is timed out and
  the call runs — so the self-kill is what makes the answer count (1.51, measured on 2.1.335). (1.51) Tried on Linux in containers
  (Node 18, 22, 26; a worker held in a native call — a FIFO's open, a blocking read, a blocking child): the hook asks at the deadline
  + 0.5 s and its process ends by SIGKILL; Claude Code on Linux and macOS is untried. A wait the system will not end even for a
  killed process keeps the hook alive past the timeout — Claude Code's timeout then decides, as before (read, not tried here: Linux's
  NFS client waits are killable since 2.6.25, LWN 288056; some other kernel waits are not). `STUCK_MS` is exported and pinned
  (0 < it ≤ 1 s, the margin `T − D − STUCK_MS ≥ 3 s`; review 1, R1-REST-06). The readers before the engine still open a
  file only when its lstat says a regular one — rawLevel's roadmap.json, the rule's ROADMAP.md head (probe.js `head`) —, and an lstat
  that THROWS reads as no file, never opened (review 3, R3H-F3: through `\\wsl.localhost\` a Linux FIFO's lstat throws EISDIR, and
  win32 has no `O_NONBLOCK`, so the open waited for a writer — round 2 opened on a throw, and the process ended at 10.3 s); then
  `openRegular` opens with `O_NONBLOCK` where the platform has it and judges the fd's own `fstat` (a swap after the lstat: answered on
  POSIX; on win32 a swap to a FIFO between the lstat and the open is a race: the deadline's ask). The engine's read gate reads none below
  `.specs/` (files.js — conventions.md → The read gate); what is left is the process failing to start in 10 s. **What the deadline answers by choice (review 3, the owner's ruling):** a command BUILT to be slow for the guard's readers —
  brace expansions over a long tracked value (R3H-F1: `rm -f $A{a,b}{c,d}{e,f}{g,h}{i,j}` ×18 / ×36 after `A=$A$A` ×13: under both
  tracking bounds, read 32–128 times over the work charged), a very long `cd` fold (R3H-F2: `cd x/..` ×6,900 under a 57 K folder, each
  one folding it again) — can make the hook answer `ask` at the deadline instead of `deny`. Never silent, never past the timeout: the
  prompt shows, and the human refuses it. The tracking bounds and `cdJoin` are not tuned again to turn such shapes into too-long.
  mcp/tests/10-guards-hooks-cost.js drives each path through the process (a `-r` preload counts the workers and makes the worker
  slow, out of memory, throw, exit, print, hold after its level-0 report or sit in a native call; a FOLDER named roadmap.json in a candidate project with
  features asks — gone —; on POSIX a FIFO roadmap.json / ROADMAP.md under a cd target is answered and the process ends well before T;
  an lstat that throws — stubbed, EISDIR — opens neither file; the three hostile shapes above, at once: ask or deny, ended before T − 3 s).
- **The candidate projects** (hook-utils.js `approvalProjects`, ≤ 12 the call names, then the session's own — always kept) follow
  where the CLI acts: the folders the call names (MCP `projectDir`, the edited file's project, `--project`, `SPEC_PROJECT_DIR=` /
  `$env:` assignments), each `cd` / `Set-Location` target (chained and from cwd alone; cmd's `/d` skipped, spelled `//d` from Git
  Bash too; a cd or an assignment right after the quote that opens a script — `cmd /c "cd …"`, `bash -c '…'`, `pwsh -c "…"` — read
  as well: fix round 3, R3-DSD-01 / -02), the folder holding each `.specs/` /
  `.guardian/` a command's word names (quoted or bare, an `--opt=` prefix off, ≤ 16 — `cp evil sub/.specs/guardian.cjs` from the
  folder above acts on `sub/`'s files: review 9), the folder a word sets for the program after it — git's `-C` / `--work-tree[=]`,
  a `GIT_WORK_TREE=` assignment, a launcher's `--chdir` (≤ 16, each read as a cd target: `git -C app checkout <old> -- .` from a
  monorepo's root acts on app/'s files — 1.45 FX1, R1G-5; past any of these bounds, or the 12, a folder went unread: the list says so
  — `truncated` — and the hook asks whatever the read ones answer (1.51: a wider second reading was weighed and cut — under the
  bounds the reader resolves some folder words to another folder than the shell does, and past a bound this ask is what covers
  them), why `projects`: a decoy list before `git -C app` pushed app/ out;
  FX2, review 2 R2G-2: the `.specs/` bound counts spellings — 16 of ONE folder fill it, so a new folder past it is `truncated` too —
  and so is a command longer than the 64 KB read whose unread tail the hook's own pre-check passes — `candidate()`, its backtick
  writer test included: review 3, R3G-4 —, the tail the engine's too-long rule reads) —
  and the payload `cwd` through `probe.nearestProject`, then the anchors — text
  only, a superset (an extra candidate only makes the answer stricter). (FX2, R2G-7) A cd target or a `-C` / `--work-tree` / `--chdir`
  / `GIT_WORK_TREE` value the reader cannot place — a variable, a substitution, a backtick, `%X%`, a PowerShell `( … )` — is
  `unplaced`: the hook runs the engine at `ask` at least instead of returning before it (`D=app; git -C $D checkout <old> -- .` from a
  monorepo's root, no project there), and the engine — which reads that folder as uncertain — asks only where it finds a guard-down
  (never a blind ask: one asked about 150 of the 4,001 legit git commands harvested from the owner's sessions, `cd "$X"` mostly).
  **A cd target through a variable the command itself sets is read** (1.65.1, `cdValues`: `SP="…"; cd "$SP/x"` answers as the path
  written out does — a `-C "$X"` is not read). Only a CERTAIN value counts, else the target stays `unplaced`: (a) the command's first
  statements, while each is only assignments (`export` too) or a cd, ended by `;`, a line or `&&` (after `cd … &&` an assignment holds
  only to that list's end: the cd may fail; a list left half read with a lone `&` after it holds nothing: the `&` takes it all to
  another shell); (b) past them, in Bash alone, a name the rest of the command writes nowhere but as `$NAME` / `${NAME}`, with no
  `eval` / `source` / `.`, and not inside a here-document or single quotes still open. A name a shell gives a meaning of its own
  (`RE_SHELLS_OWN`), a `CDPATH`, `$X:h`, `$X[1]`, a bare value Bash would split or glob, and in PowerShell a second piece after a string
  are not certain. On win32 a POSIX path that is no drive's (`/tmp`) stays unplaced. **Before widening it, compare with the real shells**:
  random harmless commands, the `cd` replaced by a function that prints its argument — that found the `&&` list sent to the background
  and PowerShell's `"$a"/x` (two arguments), which every hand-written row had missed. **A word of a Bash command that starts with
  `/c/` is the drive's folder** (`worded`: a cd, `-C`, `--project`, a `.specs/` word); before, Node read it as `C:\c\…` and a project
  at deny reached that way went unread. An ask made with every guard read off (`s.unread`: unplaced, truncated, an unreadable projectDir)
  closes with `folderUnread` — the guard is off, the folder could not be read — never with `meta.approvalGuard: ask`.
  `unplaced` is those spellings only (`unreadable()`): a folder word the SHELL joins from quoted pieces or expands from a brace —
  `git -C ap"p" …`, `a''pp`, `{app,}`, PowerShell `@('app')` — is read as the literal text (another, nonexistent folder: no project,
  not unplaced) — Known limits (review 3, R3G-3, older than the round). The session's own folders are read on a share too; a network path
  the AGENT names only on a share the session is on; none is walked up. An MCP `projectDir` goes through `parseProjectDir`
  (relative: from `CLAUDE_PROJECT_DIR`, `SPEC_PROJECT_DIR` and the cwd, each a candidate); a `file://` URI that is no local path
  asks at least (`opts.projectUnreadable`, why `project`); `..` and network values still go to `approvalProjects` (the server
  refuses them).
- **The edited path as the file system reads it** (`approvalEditTargets` = the probe's `editTargets`, which hook-utils
  re-exports for the hook): resolved against the
  payload cwd (`.` / `..` folded), `guardTargetPath()` on win32, and its real path on every platform (`longPath`: the real path of
  its deepest existing folder, ≤ `EDIT_MAX_UP` = 16 levels up, + the rest — never a network path's) — an 8.3 name (`ROADMA~1.JSO`,
  `SPECS~1/newfeat/.state.json`: a folder Write makes), a folder linked to `.specs/` (`sx/roadmap.json`). On win32 also Windows' own
  readings (below): the 8.3 rule on what nothing on disk answers, Win32's trailing dot / space (`roadmap.json.` — Node keeps it, a
  Python or .NET MCP file tool writes roadmap.json). Every reading counts.
- **Windows' own readings of a path (1.30.1)** — probe.js, ONE copy for the hooks and the engine; on win32 only (`win`: the platform's,
  `approvalGuardDecision`'s `opts.win` / `shellWriteTargets`' third argument for tests — Linux and macOS have neither: `SPECS~1` and
  `roadmap.json.` are other names there). **8.3 short names:** NTFS gives every non-8.3 name an alias (`.specs` SPECS~1, `.guardian`
  GUARDI~1, `baseline.json` BASELI~1.JSO, dev-guardian's CLI DEV-GU~1.MJS) that every program opens. `shortNameOf(seg)` — the rule over
  `SHORT_NAME_LONGS` (the guarded files, `.specs` / `.guardian` / `.execution`, dev-guardian's CLI): `<base>~<N>[.<ext>]`, base 1–6
  characters starting the long name's (dots but the last and a leading run dropped, upper case) or, past four collisions, its first 2 +
  4 hex (`SP1A2B~1`), ext its first 3 — fail closed (an alias of a missing file may be made for it). `mayShortName(text)` is the
  pre-filters' superset for a path (the hook's `partial`, hook-utils `approvalProjects` through `shortDirAt` / `specsParentOf`:
  `cp evil sub/SPECS~1/guardian.cjs` makes sub/ a candidate); a COMMAND's adds `mayShortIn` (1.49: `approvalCommandMayBe` on win32,
  the engine's `approvalCandidateOn`) — the same rule wherever the alias stands, since the plain text glues it to the word before its
  separator. `APPROVAL_CANDIDATE_TESTS` keeps `mayShortName`: `approvalReadBefore` goes by it (R1-HOOK-01).
  Never `mayShortIn` on a path: it would spend the command's 32 file-system reads on names that are no alias. **Win32's trimming** (`winPathTrim`): a segment ending in
  one period loses it (`.specs.\x`), the last segment its trailing periods and spaces (cmd.exe, PowerShell and native programs write
  `.specs\roadmap.json.` as roadmap.json; Node and Git Bash keep the name), and NTFS reads a folder segment's stream designation as the
  folder (`.specs::$INDEX_ALLOCATION\roadmap.json` IS .specs\roadmap.json — cmd.exe, .NET, Node): an inner segment's `:<stream>` is
  dropped (a drive's `C:` kept; the last segment's is `guardTargetPath`'s). **The shell reading** (shell-files.js `shellWinReading`, a third
  reading in `shellPathReadings`, the `into` names too): the trim, then each alias through the file system for a local path (`longPath`
  from the payload cwd, ≤ `SHORT_DISK_UP` = 8 levels, ≤ `SHORT_DISK_PATHS` = 32 paths a call — `ctx.disk`; an alias the volume made
  expands, a folder that merely looks like one — `spe cs` holding SPECS~1 — stays itself), else (a network path, a variable or glob
  first, past the budget, nothing on disk) by the rule. dev-guardian's CLI or launcher in program position by its alias
  (`guardianShellActions`). **The edit guard** (`guardCheck`): a target inside the project holding a `~<digit>` is read through its real
  path only — never the rule, which would ALLOW more there (`src/MAIN~1.JAV` IS src/Main.java: code; `SPECS~1/x.ts` IS .specs/x.ts);
  its shell targets also as Win32 trims them (`Set-Content src\a.ts. x` writes src\a.ts). mcp/tests/10-guards-shell-writes.js pairs
  each Windows spelling with its long-name twin (ask / deny, the check on / off; win: false allowed), 10-guards-hooks-cost.js times
  every new reader by shape.
- **A missing or broken roadmap.json fails closed.** A dev-spec `.specs/` holding a feature (with its `.state.json`) but no
  roadmap.json — every feature-making write writes it, so it was deleted — reads as `ask` (`approvalGuardLevel` →
  `approvalRoadmapGone()`; the hook's `rawLevel` → `roadmapGone()`; meta unknown, so every weakening init change counts); without
  a feature, off. Deleting it from the shell is itself a guard-down; this covers a deletion the guard didn't see. A roadmap.json
  that is a LINK is a deleted one (1.41.1 — the read gate never reads through it, conventions.md → The read gate): the engine's
  `approvalRoadmapGone` reads roadmap.json and each feature's `.state.json` through `existsRaw`, the hook's `rawLevel` lstats it and
  its `roadmapGone` counts no linked `.state.json` — ask on both sides, never its target's off. A roadmap.json
  that doesn't parse keeps the strictest `"approvalGuard"` its raw text names (NULs taken out: a BOM-less UTF-16 file).
- **The floor (1.46 RATCHET).** A `.specs/roadmap.json` restored by git (a reset, a branch switch, a stash, `git apply`, an archive,
  an older commit checked out) or by hand lowered the guards with the file. Each repository now keeps, per project, the strictest
  `approvalGuard` / `guard` / `evidence` it has seen — and the FULL revocations made at ask / deny — in a record git never writes,
  `<its common git dir>/.specs/roadmap.json` = `{ meta: { approvalGuard: <the strictest of its entries> }, ratchet: { v: 1, projects:
  { <key>: { approvalGuard, guard, evidence, at, by: "seen" | "set", revoked: { <feature>: { <phase>: <at> } } } } } }`; key: the
  project's REAL path relative to its work tree's top (`"."` at the top). Every guard acts on the stricter of the tracked value and
  the floor; with the approval guard on (ask / deny) only the user's own `init` lowers it, per clone (a lowering pulled from a teammate
  holds until each clone's init). At `off` nothing judges an agent's `init`: it lowers the edit guard and the evidence mode the
  record holds, as it lowered roadmap.json before (the guards are only as strong as the approval guard).
  - *The walk* (probe.js `gitSites` — the floor's, and state.js `gitDirsOf`'s: its nearest site; guards.js `gitCheckoutOf`, the
    older walk of `sessionProject` / `worktreeProject` / `stopReportFile`, is another — a plain read of the `.git` file and
    `commondir`, 64 levels): from the folder's real path to the root
    with NO count bound; a `.git` folder holding HEAD is a site (one without HEAD is skipped, as git skips it); a `.git` FILE is read
    as a regular file only for its `gitdir:` (a folder holding HEAD), then that gitdir's `commondir` (regular file; absent → the
    gitdir) — a linked worktree's and a submodule's record is its common dir's. A `.git` that is there and leads to no repository (a
    gitfile naming nothing, a commondir naming no folder, a FIFO) sets `broken`. Every site counts: a decoy `.git` made between a
    project and its top only ADDS a site (W1). A folder that isn't there is walked by two spellings (1.57): the real path of what is above
    it, then the path as given, where they differ (`sitesAbove`; the second's sites last, `typed`). `nearestBroken` makes `gitDirsOf` answer none, as git refuses that folder.
  - *THE parse* (probe.js `siteRecordRead` → `ratchetEntryOf`; the hooks' `ratchetFloorRaw` and the engine's `guardFloor` both run
    `ratchetFloorOf` over them): a `.specs` there that is no plain folder (a link, a junction, a file — W2), a record that is no
    regular file, can't be read, doesn't parse or holds an entry of another shape → broken: the approval guard reads ask at least,
    the strictest level its text names (`"approvalGuard": "deny"` in garbage → deny); the edit guard and the evidence mode keep
    what the valid sites hold (a broken site never drops another's values). Entries are read as OWN keys (a project in a folder
    named `constructor`). The values are read as the engine reads them (`ladderRank`: approvalGuard trimmed, any case).
  - *Readers:* `approvalGuardLevel` / `approvalGuardState` (`{ level, tracked, held }`), `guardLevel`, evidence.js `evidenceMode`,
    the approval hook's `rawLevel` and the meta a change is judged against (`ratchetMeta` — against the EFFECTIVE tracked guard: a
    floor of scope never replaces a `DEV_SPEC_GUARD_DEFAULT` of tests), the guard hook's `guardOn`, the server's `approvalPolicy` /
    `approvalMeta`, state.js `stateData` (below). The engine's floor is memoized per read scope (`floorMemo`: one walk, one read of
    each record and one floor per engine call — 10-guards-ratchet.js counts it); a record write forgets the scope's floors.
  - *Writers:* `raiseFloor` — every `approvalGuardLevel` reading records what it sees (by `"seen"`): only EXPLICIT values of a
    roadmap.json that parses (W3: a fail-closed reading — deleted: ask, conflicted text naming deny — is no level anyone set), only
    up, at the NEAREST site, the record's lock tried once (busy: the next reading does it), a record that doesn't parse never
    rewritten — one that does: the project's own entry written, every other entry carried as it is whatever its shape, the record's
    meta never lowered (a broken entry reads as the strictest level the whole text names) —, a value at the bottom of its ladder never
    recorded (a project that never turned a guard on has no record). SessionStart
    is such a reading (spec-hook.js). Its answer is `approvalGuardState`'s `raised`: a write that failed (the lock held past every
    reading — planted —, a write error) is said by doctor's `guard-floor` (W2's reporter, kind `"raise"`: `recordNotSeen` — the lock
    busy, never init's "run the same init again"). `setFloor` — init's settings (`setApprovalGuard`, `setGuard`, `setEvidenceMode`), lower or
    higher, by `"set"`, at every site holding an entry for the project plus the nearest; the lock WAITED for; a record that doesn't
    parse rewritten (by design); in one that does, the project's own entry written (one that is no object started afresh) and every other
    entry carried as it is whatever its shape — the record's meta not lowered while the record AS WRITTEN still holds an entry it
    can't read whole (fix round 2, R2-GUARD-03; fix round 3, R3-DSD-07: judged after this set's own entry — the project's own broken
    entry, rewritten, releases it, so its own init, a second one and web's own init in a monorepo lower the meta as for a sound entry;
    another project's broken entry the set carries holds it, and so does a ghost one — a key no project answers to any more, which
    doctor names nowhere: the meta, what judges a command aimed at the record itself, stays at the strictest it held); no record
    started for a bottom value. The init note says what
    the record did (S4: lowered there too — each clone keeps its own — or not recorded, and why). `recordRevocation` — gates.js
    revoke of a full approval at an effective ask / deny (never at off, never a partial sign-off withdrawal), the lock waited for,
    the later time kept, a record it can't read WHOLE never rewritten (`recordWhole`: THE parse reads the project's own key and
    every entry, none broken — text that doesn't parse, another version's shape, an entry that is no object: `unparsed`, the record
    left byte for byte; a rewrite from `{}` dropped the broken text's deny and every other project's entry — R1-RAT-02); spec_upgrade
    `{apply}` seeds the latest full revocation per phase from each feature's `approvalHistory` (`migrations.revocationsKept`) —
    never a read path. A revocation write that fails is said like init's (W2's reporter, `floorRecordNote` — one rule for the
    record's writes): the revoke stands and its message ends with `revocationNotKept` (why, and `upgrade --apply`); a failed seed is
    an apply error of its feature. A dry run writes no record. Lock order: the project's roadmap lock, then the
    record's (`.git/.specs/.roadmap.lock`, conventions.md → The locks).
  - *W4 — never into a project's `.specs/` (1.46.1, dev-guardian 3.22's scan).* The site's common dir is wherever a `.git`
    file's gitdir and that gitdir's `commondir` lead — files an agent can make in any folder (the hooks judge neither), so it
    may name another project: a set rewrote B's tracked `roadmap.json` (deny → off) and a raise wrote a record into a B
    whose `roadmap.json` was gone (ask → off). guards.js `notRecordWhy`, asked by `writeSite` BEFORE anything is made there
    (no `.specs`, lock or `.gitignore`) and again under the lock: a `.specs/` holding a project's content besides its
    `roadmap.json` — probe.js `specsHoldProject`, THE project rule's other clauses (steering/, a generated ROADMAP.md, a feature
    folder), split out of `isDevSpecProject`; never the whole rule, whose `roadmap.json` is the record itself — → `notRecord`;
    a `roadmap.json` that parses with no `ratchet` object (a project's roadmap, or a hand edit of one) → what each mode answers
    for a record of another shape: a raise `broken`, a revocation `unparsed`, a set `notRecord`. Text that doesn't parse is
    still rewritten by a set (by design — doctor's S3 remedy). The refusal's note names the folder (`notRecord(dir)`, its real
    path — R1461-03 / -04: the same refusal meets this repository's own record folder when a hand edit, or a `steering/` made in
    it, put a project's content there, and the note says what to remove). **Pinned (fix round, R1461-01):** `writeSite` takes the
    site's real path ONCE (`fs.realpathSync.native` of the common dir) — every check, the lock and the write on it, never again
    through a link the walk met: a junction in the commondir's path, switched to B after the checks, had sent the write into B
    (races won within a second, with commands both hooks allow) — and reads `.specs`' real path again right before the write: a
    link made on that path since → `notFolder`. The reading side is unchanged: a planted site only ADDS one (W1), and a project's
    `roadmap.json` read there is a broken record (ask at least).
  - *Revocations* (state.js `stateData(dir)`, THE read of a feature's `.state.json` — every engine reader goes through it, a source
    guard in 16-conventions.js refuses a raw `readJson(statePath(…))` elsewhere): an approval of a phase a revocation the record
    keeps is LATER than (`revokedLater`, the merge driver's own predicate — the same millisecond keeps it) is cut from `approvals`
    and named in the non-enumerable `revocationCut` (doctor's `revoked-restored`, S5). Active features only.
  - *What says it:* the approval reasons close with `held` (S1: `(meta.approvalGuard: deny — held by this repository's record, …;
    this checkout's .specs/roadmap.json says off.)`) when the record is what raised the level the call is judged at; doctor's
    `guard-floor` (S2: each setting held above the tracked one with the `init` line that lowers it, the user's own; S3: a record
    that can't be read, with the `init` line that rewrites it at the level the guards act on — never the tracked one a rollback left
    lower, R1-RAT-03; a reading's raise the record could not take, `recordNotSeen`); the server's instructions name
    `.specs/` in the git common dir. The record IS a `.specs/roadmap.json`: every reading of the
    guarded name covers it, judged at its own `meta.approvalGuard` (a session elsewhere running `rm -f <abs>/.git/.specs/roadmap.json`
    is refused at deny).
  - *Stated (claude-code-integration's honest list, INSTALL.md):* (a) the record removed through a reader hole the list below
    states (an inline script, a variable set earlier), then a rollback; (b) the git dir — or the `.git` file / `commondir` pointing
    to it — removed or replaced, then a rollback (the record goes with it; a `.git` file rewritten to name nothing reads broken: ask);
    (c) no git, no record (a network path is never walked either); (d) the first-run window — a project guarded before 1.46 that no
    engine reading or SessionStart has seen since the update (its roadmap.json's level is recorded by its first reading), a
    `.git/.specs` planted before the first record write (ask, not deny; init says "not recorded"), and the record's lock held past
    every reading (planted — R1-RAT-04): every reading tries it once and records nothing — doctor's `guard-floor` says so
    (`recordNotSeen`), init and a revocation say "not recorded" / "not kept" (the lock busy), SessionStart's context says nothing
    (no new guard rule: the hook still judges only the record itself there); (e) per clone; (f) other
    spec state rolled back at the same level: ticks, evidence, the protected-test list and its lifts, partial sign-off withdrawals,
    `checks` / `approvalRoles` / `stopCheck` (not ratcheted); (g) a sub-project folder renamed or moved (a case-only rename too):
    its key is its path, so its entry stays under the old one and the folder's `.specs/roadmap.json` is read afresh — one rolled
    back before or with the rename lowers the guards (R1-RAT-01; Q2: no refusal of `mv`); (h) X-1's list over other servers' tools (below);
    (i) W4's leftover: a `.specs/` holding no steering, no generated ROADMAP.md and no active feature (archived ones are not
    counted — R1461-02) and a `roadmap.json` that doesn't parse reads as a damaged record, which a set rewrites by design; (j) the
    pinned path's own window: a folder of it swapped for a link (renamed aside, a link in its place) in the instant between
    `writeSite`'s last reading of `.specs`' real path and its temp file's open still sends the write there (0 of 4,000 attempts in
    the fix round's races — a guardrail, not a sandbox); (k) W1's write side: a `.git` planted in a sub-project before its guard
    goes on takes the sub-project's record writes (the nearest site) — removed later, the record it held is no longer read and the
    tracked level alone holds (R1461-05); (l) a project's content in this repository's own record folder (`.git/.specs/steering/`,
    made by hand or by an agent the hooks allow) stops the record's writes there until it is removed — loud: init, a revocation
    and doctor's `guard-floor` say so, naming the folder (R1461-04). `GIT_DIR` / `core.worktree` from the environment are not read (files only, no git). At `off`
    revocations are not recorded and an agent's `init` is not judged (above).
- **Away at ask (1.46 AUTO, B1).** In a session the user granted `/executeTask <feature> --autopilot away` (hooks/autopilot-hook.js),
  every ask this hook would give is raised to deny: an ask can be answered while nobody watches — a PermissionRequest hook,
  `--permission-prompt-tool`, an SDK host's callback — and a PreToolUse deny ends the call before any of them. ONE block in `decide`,
  after FX1 / FX2's line and before `onLevel`: while some candidate's level (or `s.level`) is ask, `awayRaise(payload)` — the
  session's grant, no prompt_id compare, never removed (Hooks and commands → the autopilot, The raise) — and, if on, every level at
  ask → deny, `s.level` too, each raised level marked `away`. The order is the one reader of the effective level: `rawLevel` (the
  tracked level and the floor, max) → `levelsOf` → `strictest` → FX1 / FX2 (≥ ask) → the raise → `onLevel` (the worker reports
  the raised level; `knownOf` words the deadline's ask at ask when it was raised) → the engine, judging at deny with `away: true`
  (the hook's FACT, item 8 — never read back from a level: a deny at meta deny says deny, an away grant or not). A raised deny's
  reason never closes with `(meta.approvalGuard: deny.)` — false for a user who checks the roadmap —: `awayRaised(held)` says the
  guard is ask (`held`'s record clause for ask when the record holds it, else `(meta.approvalGuard: ask.)`), refused as at deny
  because of the user's away grant, and that any message from the user ends it (the grant line's own words) — one i18n key, en /
  pt / es (pt-BR derived), in the lesson-16 admission table (the model reads that reason). An ask under away (a command the
  guard can't read) reads as at ask; the user note is unchanged. Stricter only: an off stays off (an off candidate beside an ask one is never judged), a deny stays deny;
  FX1 / FX2's ask is raised too; every candidate project at ask is raised, not only the strictest (each judges with its own meta) —
  no path compare between the grant's project and the candidates (a namesake-prone compare avoided). In memory, per call: nothing
  is written. Away itself is granted at ask or deny and refused only at the EFFECTIVE off (engine/autopilot.js reads
  `approvalGuardLevel`, the floor included: a project tracked off whose record holds ask can go away, and is raised). The cost:
  read only past the pre-check and while some level is ask — without a grant ONE lstat on its path, nothing else; none at off, at
  deny alone or for a call the pre-check drops (10-guards-hooks-cost.js, both threads counted); +1 module, hooks/autopilot-hook.js
  (no mcp/lib module). Its fail mode: any throw → no raise — the levels as read, never looser than without it. Stated: deleting
  or rewriting the session's grant file gives `ask` back for that session (the agent sees the session id in its environment — a
  guardrail, not a sandbox); a forged away grant only makes the guard stricter; the deadline still asks; whatever the engine
  answers ask at deny too (a command whose form it can't follow, a payload cut short) still asks — answered by whatever answers
  the session's asks; a command too long to read takes the level (`too-long`), so away refuses it (awayGuard says both — fix
  round 2, R2-REST-01). Rows: 10-guards-autopilot.js (B1, H1 — a
  parallel wave after a carry-over —, two projects / FX2, the raised reason, B1-floor / B1-off, B1-order).
- **`approvalGuardDecision(payload, level, {lang, cli?})`** — PURE → `{decision: allow | ask | deny, why, level, …}`; `why`
  (stable): `off` · `no-payload` · `not-pre-tool-use` · `not-an-approval` · `approval`. An approval adds `actions` (`kind`:
  approve | remove | guard-down | unreadable, with `source`, `feature`, `phase`, `role`, `by`, `force`, `project` …), `force`,
  `command` (the human's, `!`-prefixed), `reason` (`approvalGuard.ask` / `approvalGuard.deny`) and, for deny, `userNote`. Judged
  against `opts.meta`; raising, adding or a no-op is allowed. It counts `spec_approve` under ANY MCP prefix; `spec_feature
  {action: "remove", confirm: true}`; `spec_init {approvalGuard}` LOWERING it; through Bash / PowerShell / Monitor
  (`APPROVAL_SHELL_TOOLS`) `dev-spec approve …`, `feature remove … --yes`, `init --approval-guard <lower>` (`--help` runs
  nothing); and the guard-down actions.
- **Guard-down actions** (`kind: "guard-down"`, `setting`: approvalGuard · evidence · roles · check · stopCheck · guard · roadmap
  · state · observed · track · specs · link · unprotect · accept): lowering the guard or weakening what it protects —
  evidence observed → reported, approval roles cleared or a required one dropped, a project check removed or changed, the
  stop gate off, the edit guard lowered (`GUARD_LEVELS` off < on < scope < tests, 1.36 — judged against the EFFECTIVE level:
  `meta.guard`, else the user's
  `DEV_SPEC_GUARD_DEFAULT`; meta unknown: every level but tests counts; the human's line is `init --guard <the level asked for>`
  — it printed `off` for scope), **track removal** — `spec_add_track {remove: true}` (`RE_APPROVAL_MCP`) / `add-track … --remove` turning off +tdd
  or +ai (`APPROVAL_GATED_TRACKS`: they carry a phase; +sec / +saas / a pack stay allowed) — and, 1.36, **a protected test's lift**
  — `spec_feature {action: "unprotect"}` / `feature unprotect <f> <file> --reason …` (setting `unprotect`, `file` and `reason`
  shown one line, bounded — `show()`; i18n.js `approvalAction` has its own sentence; the line `feature unprotect <f> <file>
  --reason "<reason>"`, each value only when plainly safe to paste; probe.js `RE_APPROVAL_VERB` holds `unprotect` and `--remove`,
  so a globbed CLI path running either is a candidate) — and, 1.36.0 review 3, **a protected test's accept** — `spec_feature
  {action: "protect", accept: true}` / `feature protect <f> <file> --accept --reason …` (setting `accept`, its own sentence, the
  line `feature protect <f> <file> --accept --reason "<reason>"`; `--accept` a CLI switch and in `RE_APPROVAL_VERB`). A plain
  `feature protect` raises: never one. **The guarded files** (probe.js
  `guardedFileOf`, read on the path's segments) — `.specs/roadmap.json`, `.specs/**/.state.json`, `.specs/**/.execution/observed.jsonl`
  (a forged line would make a run "observed") — written through Write / Edit / MultiEdit / NotebookEdit (`APPROVAL_EDIT_TOOLS`), a
  shell writer or an MCP file tool: `command: null` (the user makes that change), `project` the folder above `.specs/`
  (`approvalSpecsProject()`). `dev-spec merge-state … <ours>` onto a state file is one too (git runs the driver itself, never
  through the Bash tool).
- **dev-guardian's gate (1.30, review 8)** — its rules live in engine/guardian.js, read through the guards' hook points: approval.js
  `approvalShellReaders()` (per simple command — `guardianShellActions`, given `programAt`) and `approvalActionFilters()`
  (`guardianGuardFilter`); its two files are probe.js `guardedFileOf`'s (the approval hook reads them before the engine loads), its
  pre-filter word probe.js `APPROVAL_CANDIDATE_TESTS`'. Two one-liners stay where they are: `shellOpActions`' unknown program — the
  two files' own guard-down, never "unreadable", so nothing asks without the check — and `approvalCommand` (no command for them).
  With a check running the gate (`guardianGuardOn(meta)`; meta unknown → yes, fail closed), these are guard-downs (`command: null`
  — the user makes them): an agent's write of `.specs/guardian.cjs` (`guardian-launcher` — code the gate runs) or
  `.guardian/baseline.json` (`guardian-baseline` — what it accepts as known), through every writer above (`approvalGuardedFile` →
  `guardedFileOf`); an agent-run `baseline update` of the launcher or of dev-guardian's own CLI in program position
  (`guardian-baseline-update` — it accepts every current finding, the feature's included); a gate run — the launcher, or
  `dev-spec finish … --run` — under a `DEV_GUARDIAN_CLI` / `CLAUDE_CONFIG_DIR` the command sets (`guardian-cli`: a prefix
  assignment, or one an earlier command set — `ctx.vars`). Without the check they are dropped (`guardianGuardFilter`). The
  pre-filters let them through: `guardian` in `APPROVAL_CANDIDATE_TESTS` (the engine's and the hook's), `.guardian` and the two
  names in the hook's `RE_EDIT_MAYBE` / `RE_MCP_MAYBE`, `.guardian/` paths in its `RE_GUARDED_DIR` and `specsParentOf`.
  **`.guardian/` as a whole** is the baseline's guard-down too (`guardian-baseline`, review 9 — like `.specs/`'s): a folder
  destination (`cp … .guardian/`, `cp -r evil/. .guardian/`, `rsync`, `Copy-Item`, `tar -C .guardian`), removed, moved onto,
  replaced by git or a link (`rm -rf .guardian`, `mv evil .guardian`, `git checkout HEAD~1 -- .guardian`), an MCP move / delete of
  it — `shellPathFacts`' `guardianSelf` / `guardianHit` (the folder itself, or an entry that may be its baseline: `.guardian/*`),
  `approvalEditActions`' whole-folder reading; `budgets.yml`, `reports/` and reads stay allowed.
  **A filter never stands in for a fallback** (review 9 — `dev-guardian baseline update; eval node <cli> approve …` was ALLOWED
  without the check, 1.29.1 asked): `approvalGuardDecision` runs `approvalActionFilters()` as EACH reader returns — before the
  shell's `approvalUnparsed` fallback, on each edit / MCP hit before it is the answer (a dropped hit lets the reading go on: the
  next path, the whole-folder reading) — and dev-guardian's file is a fact of its own in `shellPathFacts` (`guardianFile`, never
  `guarded`): each operation ADDS its action to the path's 1.29 reading (`git restore .specs/guardian.cjs` stays a feature
  folder's restore). So without the check every call decides as the same call without its dev-guardian part; a new filter keeps
  that rule (mcp/tests/09-evidence-guardian.js pairs each call with its twin). A glob onto either file is its write too (the
  baseline's: `guardianHit`, review 9; the launcher's — `.specs/guard*.cjs`, `.s*/guardian.cjs` — `shellPathFacts`' `launcherGlob`, 1.30.1).
  Known limits: dev-guardian's own MCP tool `set_baseline` (not in the hook's matcher: dev-guardian's side) and a variable exported out of the
  command's sight; for the launcher, its verification before every run is the backstop.
- **The shell lexer** (`shellCommandWords(cmd, mode)`: one linear pass, nothing evaluated, ≤ `APPROVAL_LEX_DEPTH` = 32 deep)
  reads the tool's shell — `bash` (`\x`, `$'…'`; `raw` keeps backslashes for Windows paths), `ps` (the backtick escape, `@'…'@`,
  `<# #>`), `cmd` (`^`). `{` / `}` separate only standing alone (inside a word they are brace expansion). Redirections go to
  `redirs`. Heredoc bodies are data unless fed to a shell. PowerShell's unquoted `--%` hands the rest of the line to the program
  as written; the token is never a word.
- **Where the CLI runs.** `devSpecWordAt()`: the CLI's script (`dev-spec`, `dev-spec.js` / `.cmd` / `.ps1` …, any path, or a
  glob of its name — `devSpecGlob()`, only with an approval word) counts in PROGRAM position only — after launchers and shell
  keywords (`APPROVAL_WRAPPERS`), env assignments, options — never as an argument (`echo dev-spec approve x`). `programAt()`
  skips launchers' value options (`APPROVAL_OPTION_VALUES`, `APPROVAL_POSITIONALS`), takes npm / pnpm / yarn / bun / deno only
  through a run subcommand (`APPROVAL_SUBCOMMANDS`) and `$env:ComSpec` as cmd (`RE_COMSPEC_WORD`); the CLI fed on stdin counts
  (`stdinScriptAt()`). `cliApprovalAction()` reads its words with `CLI_SWITCHES` (a non-switch `--flag` takes the next word),
  then with every flag a switch — `CLI_SWITCHES` (mcp/lib/probe.js, `spec.CLI_SWITCHES`) is the ONE list of CLI boolean switches (conventions.md → CLI boolean
  switches): a CLI-only switch would shift this reading.
- **Nested scripts.** A word holding whitespace and `dev-spec` after an `APPROVAL_SHELLS` program is lexed in turn, ≤
  `APPROVAL_SHELL_DEPTH` = 3, reading ≤ `APPROVAL_COMMAND_MAX` (64 K) characters. Where cmd / pwsh RUNS, the words after `/c` /
  `-Command` (any abbreviation, `pwshOption()`; Windows PowerShell's first positional too — pwsh 7's is -File) are joined
  (`restScript()`) and lexed as its script; `Start-Process` →
  -FilePath + -ArgumentList (`startProcessLine()`); `find -exec` → its command (`findExecActions()`); `sh -c 'script' arg0 …`
  with `$0` / `"$@"` put in (`withPositionals()`); `-EncodedCommand` decoded (`decodePwshEncoded()`).
- **Text fed to a shell** (`shellFedScript()`): the lexer links a command to the one a `|` feeds it (`seg.pipeFrom`) and keeps
  heredoc bodies (`h.body`) and process substitutions (`seg.procs`). For a shell reading stdin (bash with no script, cmd
  without `/c`, pwsh `-Command -`, a bare `iex`, `xargs … sh -c`), `source` / `.`, or a process substitution, VISIBLE fed text
  (`shellProducedText()`: echo / printf / Write-Output, a heredoc) is read as its script — `echo "node <cli> approve …" | bash`
  is the approval; any other (`cat run.sh | bash`, `curl … | sh`) in a command naming dev-spec / .specs is `unreadable` why
  `fed`. PowerShell's `node <cli> @('approve', …)`: the elements are the CLI's arguments (a variable among them: unreadable).
- **One reader of a simple command's file operations** (`shellSegOps()` → `shellOpActions()` here, `shellOpPaths()` for the
  edit guard). Ops: `write` · `replace` (rm, a move's source, an extracted member) · `git` (`gitWriteTargets()`: checkout,
  restore, merge-file, rm, mv, clean, `stash push -- <paths>` — not their read-only forms) · `pathspec` (1.45: the same writers'
  operands as git reads them — Git's pathspecs, below) · `into` (a folder receiving files) · `under` (1.48: a name deleted at any
  depth — Windows' file commands, below) ·
  `link` (the TARGET a link is made to) · `piped` (`find … | xargs rm`) · `unknown`. Programs are read by their options
  (`APPROVAL_WRITERS_ANY` / `_INPLACE` / `_TARGET` / `_OTHER`, `APPROVAL_REMOVERS`, `APPROVAL_MOVERS`, `PS_FILE_CMDLETS` by
  `psParams`), output redirections only (`seg.writes`), and `[IO.File]::` methods. Each path is read (`shellPathReadings()`)
  with the same command's variables (`shellTrack()`), after its `cd`, through brace expansion (`braceExpand()`) and as a glob
  (`shellGlob()`: Bash's leading `*` never matches a dot, PowerShell's / cmd's do; an unknown variable `SHELL_VAR` matches
  anything but never `.specs`; `SHELL_ANY` matches dot folders) → `shellPathFacts()`, which reads each segment's glob once for
  every name it asks (`shellSegReader`). **Every glob the guard reads goes through ONE matcher, `globMayName()`** (shellGlob,
  `devSpecGlob()`, `cliSubcommandGlob()`; 1.41.1) — never a RegExp built from the glob (a `*` per character backtracked C(n + k, k)
  ways on a name it fails: 18 stars took the approval hook past its timeout). Reading the glob is ONE pass with no RegExp: a `[`
  looks for its `]` only while one is left after it (`lastIndexOf`, once — an `indexOf` from every `[` of a run with none was
  quadratic, S1-F2) and a set's validity is read by hand (`globSetValid`: the old builder's class holds no escape of its own, so the
  grammar's ranges are code units). A name is matched by a dynamic program over (token, position) that reads at most 2n + 2 tokens
  for a name of n code units: each `?`, set and literal takes one, so a glob taking more than the name holds fails it at once — a
  set-heavy 48 K segment against `.specs` builds no token and no RegExp (S1-F1: each set's RegExp was built per call, per name, per
  reading). Each `?`, set and literal is the one-character RegExp the old builder made of it, made when the program first reaches it,
  so case folding, `[!…]` / `[^…]`, an unclosed `[` and a set no RegExp reads (null: `[z-a]`) answer as before;
  mcp/tests/10-guards-hooks-cost.js runs the old builders as the oracle (and the validity reading against V8 on every set body of up
  to 5 of the characters it turns on). core.js `globMatcher` can't carry it: its `*` / `?` stop at `/` alone, it folds case by
  `FOLD_CASE`, has no sets and reads `**` across folders. **What tracking builds, and what it makes the path readers read, is bounded**
  (1.41.1: review 1 S1-F3, review 2 R2H-F2 / F4). `shellBuilt`: a text tracking BUILDS — a variable's value, a word with its variables
  put in, the cd folder (`cdJoin`: `.` dropped and `..` folded into the plain segment before it, as `path.posix.normalize` reads every
  path after it — the same facts, and `cd pkg && … && cd ..` ×300 no longer grows by `/..` each time), a `-c` script with its
  positional parameters put in (`withPositionals`, its replacement-string reading of `$$`, `$&`, `$'` and the backtick form kept, built
  piece by piece) —
  past `APPROVAL_COMMAND_MAX` (64 K) is `too-long`, `expanded: "value"` (`A=$A$A` doubles: 21 doublings of 8 characters are 16 M;
  `sh -c '$1'`×16,000 with a 30 K argument built 480 M). `shellWork`: the text the PATHS are read with — each value put in a path
  word, each cd folder put before a relative one, (1.48) the folder a copy's files land in, again for each — past
  `APPROVAL_TRACK_WORK` (2 M; measured ~0.3 µs a character through the path readers on Windows 11, so ≤ 0.6 s at the bound for a
  word read once: a brace expansion reads it up to 32 times, uncharged — a shape built on that asks at the deadline, Human
  approval guard → The deadline) is `too-long`, `expanded: "total"`. An assignment copies its value and reads nothing (a 32 K
  value copied by 10,000 assignments: 0.2 s), so it costs no work: round 1 counted every re-read against the 64 K read limit and
  refused monorepo commands of 3–4 K (`FLAGS="$FLAGS --x"` ×76, a `cd ../next` chain ×80). Either is denied at deny, as a command
  past the limit — never only an unknown variable (`$D/..` of a long `.specs/…` value would miss the removal of .specs); the
  reason names the first bound passed (`tooLongExpanded(what, max)`). Past the value bound only that reference reads as unknown
  (the value stops growing there; `D=tests` after a doubling is still read), past the work bound every variable does
  (`ctx.workOut`). mcp/tests/10-guards-hooks-cost.js pins 19 legit monorepo / CI / PowerShell commands (3–28 K) to ed680c92's four
  decisions and the edit guard's targets, the hostile shapes to too-long, and the work bound from both sides (2,080 × 1,008
  characters read, 2,081 not). The edit guard shares the bounds: on the legit corpus it reports exactly ed680c92's targets, and
  after a value past the bound it still reads the other variables (a test write through `$D` after a doubling ×14 is kept); past
  the WORK bound (hostile shapes only) its variables read as unknown and a path starting with one is left out — its fail-open
  policy, unchanged. Actions: an exact guarded file → its setting; `.specs/` removed / moved → `roadmap`; a write that may hit a
  guarded file, or a removal / move / extraction / recursive copy on `.specs/` or under it (`rm -rf .specs/*`) → **`specs`**; a
  link to `.specs/` or under it → **`link`**. Allowed: spec documents, `.execution/` (but the observed log), lock files, read-only
  git. **Fail closed:** a program `shellKnownProgram()` doesn't know (not text-only, `APPROVAL_READERS`, a writer, a shell, a
  launcher or the CLI) run on `.specs/` or a guarded file is `unreadable` why `specs-arg` (`npx prettier --write
  .specs/roadmap.json`). mcp/tests/10-guards-shell-writes.js holds 33 legitimate commands that stay allowed;
  mcp/tests/10-guards-hooks.js checks the hook's `candidate()` constants match the engine's.
- **Windows' file commands (1.48 WIN).** THE RULE: xcopy, robocopy and cmd's copy and del are read as Windows reads them,
  whatever shell starts them — a wildcard or a folder takes dotfiles, a word starting with `/` or `-` is a switch and its
  `:value` a file, a mirror or a move deletes, a recursive delete covers its name at any depth; what cannot be told is read the
  widest way (but for a copier's word that may be a path in Git Bash, read as that path: stated). **Every reading is ADDED to
  the one before 1.48, never in its place** (`winCopyOps()` keeps that operand reading whole and reads the words once more with
  every slash word a switch): no reading is taken away. A piece that REPLACES or drops one (in the lexer, in a pattern both
  guards share) is what made the guard quieter each time on the way: don't. And **a reading added spends what the readings
  share** (review 1): the folder a copy's files land in, read again for each, counts toward `shellWork`; the recursive delete's
  reading in `.specs/` takes none of the command's file-system reads of short names (no `disk`: their rule alone, fail closed); a
  copier's `more` ops, and cmd's reading of its wildcards, take theirs out of a second 32 (`ctx.moreDisk`, swapped in on the SAME
  ctx — a clone would lose its `tooLong`), so a path the command names later finds what it found in 1.47.
  A copy into a brace list of folders counts each reading of each name toward `shellWork` (1.49; each name once before): past it too
  long, refused; very long names still reach the deadline first. `native` on
  an `into` op: the program reads its own wildcards, so in Git Bash a wildcard name is read as cmd's too. `more`: the approval
  guard's own reading — the edit guard keeps the one before (`shellOpPaths`: one predicate for two rules would give it switch
  values as targets). A file filter of robocopy's counts as one only when a literal name stands right after the destination
  (after a switch a word may be that switch's value, a variable may hold switches alone); else every file lands. `under` (cmd's
  recursive delete): each name read as written in `.specs/` and in any folder of it — a write's reading, so only a name that is
  or may be a guarded file's counts — when the folder it is deleted from may hold `.specs/`: `shellHoldsSpecs()`, on
  `gitRoots()`'s reading of where the command runs (every cd the tracker could follow taken as done) — the project's, above it,
  inside `.specs/`; uncertain (no folder or project known, a cd it could not follow, another kind of absolute path, the work
  bound passed) it may, and so may any `.git/` folder (the guards' record is below the project's, or its main checkout's); a
  folder an unknown variable names is not judged, as in every shell path. That folder's text counts toward `shellWork` for each
  name, and none of the command's variables reach `gitRoots` there: git's own say nothing of it. Refusals ordinary work may
  meet, accepted (10-guards-shell-writes.js, the E rows, each with its reason): a folder or an extensionless file copied into a
  feature's folder, a purge of one or a move out of one, a robocopy filter after its switches, a recursive delete of a name that
  may be a guarded file after a cd the guard can't follow. Stated with them (review 1): that delete inside an `.execution/`
  folder — the guard's rule lets the rest of the folder go, but the observed log is there, and a narrowing is an accept —, a
  copy of a file whose name starts with a dot (xcopy, cmd's copy) or holds a variable's sign (robocopy), and a delete after a
  sourced script or an `eval`, as after a cd not followed.
  **1.49 SHELL** — five readings more. **A recursive delete's folder by its real path** (`shellFolderHolds()`: a short name, a link,
  Windows' trailing dot — and a `.specs/`, or a main checkout's `.git/.specs`, the folder itself holds: a sub-project, a worktree's
  main), asked **LAST and only where nothing else stops the call, in any project it may act on** (`ctx.later`, read at the end of
  `approvalGuardDecision`; `opts.later: false` leaves it out — the hook reads the text for every candidate project first, then asks in
  a second round): a folder that never answers (a link to a dead share) must not hold up a refusal the text already gives — asked at
  once, or at the end of EACH project's reading, the hook ran past Claude Code's timeout and a command 1.48 refused went through.
  SHORT_DISK_PATHS (32) folders a command, each once, only for a name a guarded file may have (a name only dev-guardian's filter
  drops never stands for the others of its folder); past them it may hold `.specs/`: refused. Never a file-system call on a folder NAMED
  as a share (its text alone; a mapped drive or a link to one is asked). **A recursive PowerShell listing handed to a remover or a
  writer of what it lists** is `under` (`shellProducedPaths`' `below`, its first path a comma list however spaced; a word that ends in a folder — `.`, `src\` — beside a wildcard names no file itself; a folder a variable
  names is not judged; a report — Out-File, Export-Csv — takes no path from the pipe). **Git held in a variable** runs its `rm` (only
  where the value is known to be git; whatever the file, as the pathspec reading). **A copied folder with a dot in its name** is a folder
  where the command says so (a separator after it, xcopy's recursion; that name's reading by its text alone). **A Windows copier in Git
  Bash with its path conversion off**: its words read a third time, a one-slash word a switch (`more: "text"`, on every operation it
  adds: no file-system read of its own). **No accept**: find's clean-up of node_modules was one, a closed list of words, until review 1
  ran four namesakes of it for real (R1-SHELL-01). Cut by the critic, stated: two wider accepts of find's and the listing's (14
  shapes run for real deleted the spec state), a cd in a subshell (4 everyday commands of 84 newly refused; 1.51 PRE reads it
  as the subshell's own in a second reading, ADDED).
  **1.50 SHELL** — the LISTS. PowerShell's comma lists, spaced or over several lines, were read up to their first comma: a removal of
  `a, b` was one of `a`, so `.specs` second in it went silent at deny, on every release (the hook as a process, run for real on
  PowerShell 7 and 5.1). Every reading below is ADDED to the shipped one and, where it names paths of its own, marked `more: "text"` —
  read by the text alone (a listing's names split from its filter too, `out.produced` — review 2, R2-REST-01: read with the list as
  written, their 8.3-looking names spent the short-name reads a later path through a link needed), but the folders a recursive delete
  of theirs reaches — the listing with no filter (`out.all`), a list re-read whole, cmd.exe's lists and glued switches — which the file
  system is asked about at the decision's end (`under`, as 1.49's readings of a folder; a test counts the calls — review 1, R1-REST-04 /
  R1-GUARD-07), in a map of their own (`ctx.laterMore`, an op's `more` or `late`), after 1.49's (`ctx.later`; see **An ask leaves no
  folder unasked** below):
  - **`psLists()`** — the words of a list as one argument, its next lines too (the lexer's `comma` → `openList` → `listNext`; a line that goes
    on is read from its first alone, `listTail`: one pass) for the file cmdlets and PowerShell's git (a native program gets an unspaced
    list as ONE argument: not split); `@( … )` elements and a `( … )` by position or holding a list (`psFileOps`' `open`: `elements()`,
    `exprPath()`) — over every line and statement in it (**`psGroup()`**: the lexer's `depth` per simple command and `groupOf` / `from`,
    a substitution's own commands skipped by their lexer level `lex`; past `PS_GROUP_WORDS` words read in the command, a group in a group
    read again, `[SHELL_ANY]` — review 1, R1-REST-02 / R1-GUARD-08; a group ends where its statement does: the lexer's `low`, the
    lowest level a statement ended at — a line end, `;`, `&`, `{`, `}` — since the simple command before: a `( … )` in a later statement
    is its own, review 2, R2-GUARD-07; one after another in the same statement is the command's next argument — `Copy-Item @('x.json')
    ('.specs\roadmap.json')`, review 3, R3-GUARD-02: review 2's `low` was the level a `)` left, and cut it); the strings a pipeline
    starts with (`psStrings`, an `@( … )`'s whole group) and a `foreach`'s list, over all their lines (**`psListWhole()`**: from the
    list's head, `listPrev`, through `listNext` — review 2, R2-GUARD-03: read from their last line alone; `psStrings` reads the line the
    pipe takes too — review 3, R3-GUARD-01: a list whose first line is a command, `Write-Output dist,⏎'.specs' | % {…}`, gave no
    string whole); a list a variable holds; an `@( … )` after a parameter and a colon (`-Path:@(…)`, R2-GUARD-06); **cmd.exe's own
    commands** (`CMD_LISTS`, its switches glued on too — `rd/s/q`: the word split at its slashes and read again as if written apart,
    review 2, R2-GUARD-04: the fix round read the last switch as the program; a word with a blank is no glued switch — a quoted
    program word, review 3, R3-GUARD-07; the pre-check's remover word may end at a `/` — `RE_APPROVAL_WRITE_WORD`, review 3,
    R3-GUARD-04: `cmd /c "del/s/q *.json"` never woke the guard, on 1.49 either; a comma, an equals sign, and a `;` — the lexer's
    `semi` → `semiNext`, `cmdChain()` from the head alone, `semiTail`: one pass; R1-REST-03).
    The switches' short names (`-re`, `-cf`…) are switches in this reading alone: in the shipped one they take a word, and changing it
    there was quieter in 8 of 60,000 generated commands.
  - **PowerShell's remover with -Recurse and a filter of its own** is read as a listing with that filter is: each name in each folder and
    at any depth below (`d/n`, `d/SHELL_ANY/n`, `replace`, by the text alone — review 1: its first form, `under`, asked the file system
    and missed a project nested deeper, R1-REST-04 / 05); past `PRODUCED_PAIRS` (200) folder × name pairs in a statement, or
    `PRODUCED_ALL` (2,000) in the command (`ctx.produced`), any name; a folder a command's output names (`(Get-Location)`), any folder.
    A listing's split filter names are bounded the same way, beside the list as written (R1-GUARD-04: 300 folders × 1,500 names took
    8.9 s). The pairs are made where they are judged (`produced` → `shellOpActions`), one group of alternatives a statement: review 2,
    R2-GUARD-02 — one group a path and the statement's bound alone took 6 to 12 s over 64 K of statements, past the hook's deadline
    (deny became ask); the command's bound matters only with names apart (the same name twice is one path — the hostile rows
    must use distinct names, or the bound has no row). 64 K of statements now decide in 0.1–0.4 s in process, under 1 s through
    the hook with one project (the parent: 0.05–0.35 s). A glob segment's answers are kept by name (`SEG_MAY` in `shellSegReader`:
    up to 4,096 segments of up to 256 characters, then emptied — a long-lived MCP server reads too; a longer one is read once per path
    as before, S1-F1's row): a list re-read whole asked the same `*.tmp` the same names once per folder (review 3, R3-GUARD-06: 3 to 5
    times the parent; with 12 candidate projects, the hook's bound by `cd`, a 64 K command of 40-line lists passed the deadline —
    6.1–6.4 s, ask). Through the hook with 12 projects now: that command 4.0 s (the parent 1.5 s), all deny; the parent's own worst,
    a spaced one-line list, 3.5 s (the parent 6.1 s, ask). Stated, older: the hook reads the command once per project and round, so a
    long enough command over enough projects still passes the deadline — it is then asked, never let through. (1.51) A path's facts
    are kept per hook process by shell and text (`SHELL_FACTS` in `shellPathFacts`: the first 65,536 texts of up to 256 characters,
    never emptied — past the bound a new text is made each time and the kept ones are still served; `shellPathFactsOf` is the
    reading, pure in its two parameters and the process's platform — a new input joins the key, and a row pins its arity): the heavy
    12-project rows (memo-measure, on the merged release after review 1 and again after review 3: the same counts) make 1.4–32
    times fewer readings than 1.50 (1.50's made / 1.51's, per row: Windows 2.0–32, Linux 1.4–32) and take 0.84–1.08 of its time
    on Windows where every project judges the command (0.18–0.37 where the first refuses it as too long), 0.93–1.57 on Linux
    (two runs; the heaviest, gciDense3, asked once in five at the deadline in the second, 1.50 never there) — 1.51's readings
    ask up to twice the texts (1.6–2.0 times on the rows whose asks grew), and past the bound the memo does not pay all of them
    back; a command with no reuse pays the memo (memo full, one project, near 64 K: +66–81 ms Windows, +127–168 ms Linux), and
    1.51's other new readings up to +0.21 s (1.72 times, Linux) there. The memo stops adding at its bound (review 1, R1-REST-01): it was emptied there, and on
    the release the cmd-mode re-read of a filtered listing roughly doubles the texts — the worst rows hold 69–96 K distinct ones,
    and where 12 projects judge such a command the emptied memo re-read them in the same order and made every one again. Through
    the hook on Windows those rows are refused as too long in the first project, so there the bound is a safety net; on Linux all
    12 projects judge them and the bound decides: 270,390 made of 1,089,712 asked (1.50: 548,184), 1.18–1.35 of 1.50's time. The
    rows the memo serves whole stay under it; the asks of some doubled (1.6–1.9 times), the others' did not change. At most
    +44 MB (+77 MB with two-byte texts) in the 512 MB worker. Each project still judges the command (the 8.3 readings, the
    folders' file-system questions, the engine call).
  - **A listing with no filter at all** hands on everything in each folder (`out.all`, a remover's alone; a folder a variable names is not
    judged, as `below` — R1-GUARD-05); `ls -d`'s word is the folder itself.
  - **A shell a PowerShell assignment starts** has its script read, on a copy of the state (`readScript`'s `apart`: its cd is not the command's);
    `=` with no blank around it too (the assignment is then one word, `$o=cmd` — review 2, R2-GUARD-05), in every spelling of the
    left side `RE_PS_GLUED_ASSIGN` reads: `$a,$b=`, `[void]$o=`, `$h.x=`, `$a[0]=`, `??=` (review 3, R3-GUARD-05: review 2 read
    `$name=` alone); with a blank on one side of the `=` too — 1.51 SHELL below. `${o}=` is the stated limit of a variable in braces:
    the lexer cuts a PowerShell word at a brace.
  - **A loop's names** (Bash `for` / `select`, PowerShell `foreach`, `%` over strings — `ctx.loops`: the first a remover is refused
    for) at the variable's uses in a REMOVAL alone: for a write too, 14 real commands of 166,601 were newly refused, all ordinary edits.
    Each value has its variables put in before it is split (R1-GUARD-09); a PowerShell `foreach` reads literal names only (`psLoopList`:
    quoted, a variable, an `@( … )` / `( … )` of them — a listing's output is no list of its words, R1-GUARD-06); a loop is its shell's
    (`ctx.loops` keyed `mode:name`: Bash's `d` is not PowerShell's `$d`, R1-GUARD-11); the edit guard's run reads no loop
    (`ctx.collect`: it spent the shared work bound there, and a target after it was dropped — R1-REST-01).
  - **No accept.** The first draft read a listing's `-Path <word>` as its folder (cleaning `*.tmp` under `-Path src` is refused); review 1
    cut it: with recursion and no filter PowerShell searches a leaf it cannot find in every folder below (R1-GUARD-01: `-Path <a
    feature>` emptied `.specs/<feature>`), Windows PowerShell's `-Filter` matches the 8.3 names (R1-GUARD-03: `*.jso`), and a junction
    moved deny to ask (12). `-Path` is find's test again, as in 1.49: no reading of 1.50 is quieter than 1.49's.
  Of 168,591 real commands one answer changed (a folder made below a feature's, its last name a variable: now the same as with `-Path`).
  **An ask leaves no folder unasked** (review 2, R2-GUARD-01 — HIGH, the round's own: 1.50's added readings ask where 1.49 was silent,
  and an ask returned before `ctx.later` was read, so a removal in a project beside this one, refused by 1.49, was only asked about;
  the fuzz found 84 such rows). The engine asks the folders after an ask made of unreadable parts too (`APPROVAL_ASK_WHYS`); with
  `later: false` it returns that ask marked `later`, and the hook's second round asks them (`approval-hook.js`: a round goes on unless
  deny, or no project has folders left). **1.49's folders first** (review 3, R3-GUARD-03 — HIGH, the round's own: an added reading's
  folder went into `ctx.later` ahead of 1.49's, and a link to a share that never answers held a sibling project's deny, 0.2 s on 1.49,
  until the deadline: ask): the added readings keep theirs in `ctx.laterMore`, asked after `ctx.later`; the hook asks in three rounds
  — `later: false` (the text), `"first"` (1.49's folders, every project; marked `later` when added ones are left), `true` (all of
  them, 1.49's first again: the mutant that skipped them there answered the same). A folder only an added reading asks about, that
  never answers, holds an ask up to the deadline where 1.49 was silent; it no longer holds a refusal 1.49 gave.
  Stated, older (review 3): a command line cmd.exe is given in quotes with more words after the quotes — cmd.exe strips the outer
  quotes and runs the whole line — is read without those words, spaced or glued, as in 1.49 (review 2's tree refused the glued form
  only by splitting the blank word at its slashes, R3-GUARD-07; the fuzz's 3 rows quieter than that tree are this class). (1.51: read
  after a spaced `/c` — 1.51 SHELL below — and after one it is glued to — 1.51 PRE.)
  Stated, louder (review 2): the loop and filter readings spend the shared work bound, so a very long command of many loops or filters
  is refused as too long sooner (R2-GUARD-10); cmd.exe's `;` chain read across a `&` or `|`, and a remover's `-Include *` refused, as
  every name (R2-GUARD-12).
  **1.51 FALSE** — WINDOWS' OWN FILE SEARCH, and the folder after a wildcard folder. Windows' file search (cmd.exe's wildcards, Windows
  PowerShell 5.1's `-Filter`, the native copiers) matches a wildcard against a name's 8.3 alias as well as its long name; PowerShell's
  path wildcards, `-Include` and PowerShell 7's `-Filter` match long names only. A wildcard that matched only a guarded file's alias
  removed it with no refusal at deny (real runs on both editions; older, unstated). Every reading here is louder only:
  - **cmd.exe's wildcards** — `shellSegReader`, in cmd mode, also tries the name's aliases (probe.js `shortAliasesOf`: the sequential
    `<base 6>~1` … `~9` of each `SHORT_NAME_LONGS` name). Keyed by the mode alone — never `ctx.win` or the edition, so
    `shellPathFactsOf` stays pure in its two parameters (the path-facts memo above). Its answer stays a boolean: `SEG_MAY` keeps it, and
    a non-boolean, read back as a miss, compiled the glob once per path (R3-GUARD-06's count row). Not in PowerShell mode: quieter on
    nothing there, and 3 false asks in 170,666 real commands (regex text read as a path segment).
  - **A listing's own `-Filter`** (`fsFilters` → `out.fsFiltered` in `shellProducedPaths`) is read once more in cmd mode, ADDED after
    the parent's readings (`more: "text"`: no file-system call), the list over lines too (`psListWhole`). The guard cannot tell the
    editions apart, so PowerShell 7 is refused too where only an alias would match (no real command of the corpus). Past
    `PRODUCED_PAIRS` folder × filter pairs in the statement, any name in each folder, as `out.matched` (review 1, R1-PS-03 — HIGH, the
    round's own: unbounded, 450 folders × 450 filters doubled the parent's own pairs in cmd mode, 4.4 times its time, and took a
    shipped refusal to the hook's deadline; a count row: two paths a folder past the bound, refused).
  - **The observed log at any depth** — a `SHELL_ANY` right before the last segment may be `.specs/<feature>/.execution` (one ANY
    stands for a chain of folders but counts as one segment).
  - **A `.specs` or `.guardian` folder after a wildcard folder** — `specs` is the FIRST segment that may be `.specs`, and the roadmap,
    launcher, folder and dev-guardian tests compared that index; with a wildcard folder first the literal `.specs` after it was missed.
    They ask the segment itself now (`at(i, dir)`).
  - **Reverted: a listing's `-Path` read as its folder beside a `-Filter` of its own** (`byFolder`, for 1.50's stated false refusal —
    review 1, R1-PS-01, HIGH, the round's own). Its test looked for a `-Filter` word anywhere in the segment: another parameter's value
    spelled so, or a filter with no name, made the listing's folder a name PowerShell never searches below, and a recursive removal of a
    feature's folder went through at deny. Its kill rule took it out: `-Path` is a name filter again, as in 1.49 and 1.50 (1.50's pins
    are back; rows pin the refusal beside those namesakes).
  Of 170,666 real commands three answers changed, all louder and right. Cost (engine, in-process, 64 KB hostile commands, Windows, the
  same command on 1.50): 0.8–1.0 times on cmd.exe's wildcards, a listing's own `-Filter` and wildcard-folder paths, 1.3–1.5 times on a
  listing of 300–450 folders with as many `-Filter` values (2–3 s on both: the parent's own pairs). Stated, louder (review 1,
  R1-PS-09): a cmd.exe wildcard that may match a guarded name's alias is refused in any folder (`tmp\s*`): the guard does not know
  what a folder holds. Cut, stated: a `*`
  between blanks in a PowerShell expression read as a multiplication (the critic ran three namesake classes for real — a multiple
  assignment, an assignment glued to a command, words after a `}` — and each deleted the spec state). Stated, older: the hashed 8.3
  alias (past four names that share a prefix); a native copier run on the project's folder as a whole and cmd's `for` lists (1.48's
  classes); a filtered listing of another folder, and a wildcard removal of a folder's entries (the guard does not look inside a
  folder); a remover held in a PowerShell variable; words after a `)` read as a command of their own; long chains of assignments asked
  at the deadline; a project nested more than one level below a removed folder.
  **1.51 SHELL** — the readings 1.50 stated it lacked, each ADDED to the shipped one (a union) and read by the text alone: none asks
  the file system or keeps a folder for the decision's end.
  - **A list a PowerShell variable takes** (`psListHeld()`: spaced, over several lines, in `@( … )` / `( … )`, behind a type, glued to
    its `=`) is held as a loop's list is, under a key of its own (`ctx.loops` `mode:=name`; a loop's stays `mode:name`, and a loop
    clears the list's key — a loop over other names after a list asks, as in 1.50), read where the variable is removed
    (`shellLoopText`: a loop's value first, else the list's) and never put in `ctx.vars` (every other reading keeps the parent's value).
    It is read BEFORE the assignment's other readings, with the values before it: a loop's variable given its own value, a copy or a
    string of it keeps the loop's value; `hold()` reads each element through `shellLoopText` too. The critique caught the first draft
    quieter than 1.50 — one key for both, so a typed reassignment inside a loop dropped the loop's value (the round's own HIGH; a row
    pins 1.50's refusal). A loop's list behind a type is read (`RE_PS_GROUP_HEAD`: `@`, a type with one level of brackets, both or
    nothing).
  - **A blank only cmd.exe and PowerShell split words at** — .NET's white space but the line ends: VT, FF, U+0085, U+00A0, U+1680,
    U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000, and for cmd.exe U+180E too (each run for real on PowerShell 7, 5.1 and
    cmd.exe; none of them splits at U+001C–U+001F, U+200B or U+FEFF) — is a blank to the approval reading's lexer
    (`shellCommandWords(cmd, mode, uni)` → `segs.uni`; `RE_UNI_BLANK` / `RE_CMD_UNI_BLANK`), in PowerShell and cmd.exe words only
    (Bash splits at none; a nested script gets it through `shellApprovalActions`). One pass: the design read the whole command a
    second time with each such blank a space, and on a 64 K command through 11 candidate projects that took a shipped refusal past
    the hook's deadline (ask at 6.1 s in 5 runs of 5; 1.50: deny in 3.2–4.7 s) — cut for the lexer form, whose reads are the same
    command's with a space (a cost row counts them). Quieter than 1.50 only where 1.50 read such a word whole: the answer is then the
    one 1.50 gives the command with a space (296 of 296 replayed rows). The edit guard (`shellWriteTargets`, `c.collect`) reads as
    before: stated.
  - **A ( … ) path with its parameters after the `)`** (the lexer starts a simple command after the `)`): `shellCommandWords` links the
    first simple command after a group closed, in its opener's statement and not piped (`cont` / `contOf`), and `psContWords()` reads
    the two as one command — the group's literal elements, a Join-Path's path, any folder for another command's output — for the file
    cmdlets (`shellSegOps`) and for a listing piped into a remover (`shellOpActions`' whole re-read); glued on too. It spends the
    shared `groupLeft` (louder past it). A Join-Path whose own part is a group of its own (another command's output, a variable in
    parentheses) ends its path at that group: not read (stated, older — review 1, R1-PS-08; read as any folder there, the engine
    refused everyday removals the hook's pre-check never wakes — the pre-filter property).
  - **A listing's filter on a folder's last-name wildcard** (`shellProducedPaths`' `out.matched`): each filter name in each such folder;
    past `PRODUCED_PAIRS` folder × name pairs in the statement, any name in each folder (louder, its own bound — a cost row).
  - **cmd.exe's for loop** (`shellTrack`: `for [/d | /r [folder] | /l | /f "…"] %x in ( … ) do …`, behind a body's `do`, an `@` or an
    `if` condition too — `cmdFor`, a nested for) holds each word of its list, split at blanks, `,`, `;` and `=` (`cmdChain`), in
    `ctx.loops` (`cmd:%x`; `/r`: below the folder it walks), read at `%x`, `%%x` and `%~fx` (`shellLoopText`; review 3, R3-PS-02: in
    a nested for's list too, as `hold()` reads a PowerShell list's — the outer variable went unread there; on the shared work
    bound, too long past it, no file-system question); a script a body's
    `cmd /c` runs is woken by a held variable's value (`loopHeld`: nothing is read or spent there but the names). **A command after
    `@`s and `if` conditions** (`if [/i] [not]` `exist` / `defined` / `errorlevel` / `cmdextversion` and a word, or a comparison glued
    or spaced — `cmdIfCommand`), in a loop's body or not, is read once more without them, its shell's script too (`cmdBare`: all of
    them in one pass, a lone `@` no word; that re-read reads none again — review 1, R1-PS-02: one recursive re-read of the whole
    segment per `@` was quadratic, a run of them took the hook to its deadline, and lone `@`s as empty words each copied the rest; a
    count row and a time ratio pin both). Review 2 (R2-PS-01): `cmdIfWords` reads the `@`s and `if` conditions once more on the
    simple command's own source (`seg.span` / `seg.src`, kept by the lexer for cmd.exe) as cmd.exe does — delimiters a blank, `,`,
    `;` and `=`; `/i` before `not`; a keyword and one word; `a==b`, whose right side ends at a blank, `,` or `;` but never at `=`;
    a comparison word between two words; a quote keeps its delimiters, a caret outside quotes the next character — and the command
    after them is read too, its shell's script and a for header behind it included (ADDED, one pass, kept on the segment).
    **An escaped `;` or blank** between names separates them (`/[,;=\s]/` in a word no quote made — review 1, R1-PS-07: `cmdChain`
    carries each segment's quoted words). Review 2 (R2-PS-03 / 04): the script is read once more as cmd.exe runs it where that is
    another text — a held loop variable put in each simple command's source (`cmdForPut`, quoted outside quotes where its value
    needs it; a variable whatever follows it, as cmd.exe puts it in — `%xname`, `%x%`, `%~xname`, run for real —: a plain `%x`;
    after `%~`, the letter after the longest run of modifiers if it is a variable, else the run's own last letter that is one —
    cmd.exe's choice among the variables it knows, one a loop holds standing for any, louder —; a modifier's value read as the
    value itself, louder where it gives another path), then each caret before a blank outside quotes dropped (`cmdCaretBlanks`;
    review 3, R3-PS-04: an escaped quote dropped with its caret — cmd.exe opens no quote at `^"`, so an `&` after it runs another
    command; louder, stated: a path between escaped quotes with a blank in it is read as its words apart)
    —: from the folder it started in, no file-system question, every value but the folder as the first reading left it
    (`ctx.frozen`: `shellTrackCd` alone), on the first reading's work; its text past `APPROVAL_COMMAND_MAX` is too long
    (refused). A loop's variable so reaches
    git, a child shell's script and a `cd` / `pushd`; an escaped blank splits a program's word and one beside a quote. Louder,
    stated: an `if` comparison's right side with an escaped blank is read as ended there (cmd.exe keeps the blank in it). Stated,
    louder (R1-PS-09): `for /r` over a folder is refused where a guarded name may be below it, and (review 2, R2-PS-07) `for /d` over a
    wildcard folder, behind `if exist` too or (review 3) with its variable in a nested for's list. **A quoted line with words
    after its last quote** is read again without the first and the last quote (`again()`: from a copy of the state the first
    reading started in, with no file-system question — `disk`, `later`, `laterMore` null —, on the work the first reading had, then
    the state and the work that one left). The design asked the file system in that re-read and queued its folders in `laterMore`
    mid-command, ahead of the later statements' (the R3-GUARD-03 class): cut. A line glued to its `/c`: 1.51 PRE below.
  - **A PowerShell assignment whose type holds a bracket** (an array or a generic type) glued to the command it runs:
    `RE_PS_GLUED_ASSIGN`'s type takes one level of nested brackets (older: 1.50 let it through at deny; the spaced forms were read);
    review 2 (R2-PS-02 / R2-REST-01): any depth in the approval reading — `psTypeLen` counts each type to its closing bracket,
    `psGluedAssign` reads the left side behind it (`psAssigned(…, wide)`; the edit guard's reading as before). Review 3, R3-PS-07:
    the one-level regex split words 1.50's did not split, and missed one 1.50's split (`[a[b]$x=`) — the edit guard then answered
    otherwise than 1.50; `shellSegOps` reads 1.50's split (`RE_PS_GLUED_ASSIGN_150`) as the edit guard's and, where the two
    differ, the wider one as the approval guard's alone (`approval`).
  - **A PowerShell assignment with a blank on one side of its operator or inside its left side** (`$x =v`, `$x= v`, `[T] $x=v`,
    `$a, $b =v`, `$x +=v` — review 1, R1-PS-04 / 05, older: each went through where its spaced spelling was refused): `psAssignForms`
    joins its first `PS_ASSIGN_WORDS` (16) words up to the operator and, past them (review 2, R2-PS-02: a longer left side went
    through where its spaced spelling was refused), the statement's words joined once and read once (`psGluedAssign`) — no count of
    words passes it in silence; `shellSegOps` reads the statement once more spaced (by the text alone) — a spaced left side with
    types before its first name or several names and no type too, the file command its value runs (`psAssigned(…, wide)`,
    review 2, R2-REST-05; stated, older — review 3, R3-REST-01: a type before a later name, an attribute and a name in braces
    are not read there, glued or spaced) —,
    `shellApprovalActions` the shell it starts from the glued spelling, `shellTrack` the value or list from the glued spelling,
    ADDED to what the name held (`hold(…, add)`; review 2, R2-PS-05: `psListHeld` reads a list's `+=`, glued or spaced, a loop's
    body's too). Each spelling is made only where it is read (the first draft read the glued one in `shellSegOps` too: nothing the
    spaced one missed, a third reading); a count row pins one spaced reading. Cost (1.53): the readings of one statement are walked by
    `psRightSides`, each place in it read once and each argument read once, so a chain costs its length whatever its spelling. An
    edit there keeps four things: a reading is skipped only where its right side, marked the same, has the same program, arguments and
    variables before it (`says`); the statement's OWN spaced spelling is never skipped (it alone holds its list's next lines and
    groups); operations come from the innermost reading out (the first one seen gives the reason); nothing is kept from one project to
    the next (an operation is changed where it is read). Rows: "1.53 (R3-PS-08)", the paths read and the answers. Not followed
    (stated, older — R3G-2): a scope prefix and the values of a multiple assignment.
  Cut: a script block's arguments read as an unknown program's (asked — false asks at deny of commands that only read, a part of the
  class only, the round's costliest reading; 1.50's script-block limit stays). Stated (Known limits): two paths each in its own
  parentheses given by position, a path built by a subexpression or by a Join-Path from a group of its own; a loop's or a list's
  value carried into a variable through another command's output; a PowerShell variable's value, or a loop's, put into the
  double-quoted script of a child shell it starts (older — review 2, R2-PS-08); the quoted line's re-read looks for no project
  inside a folder it removes in (a third queue after `laterMore` would, at the decision's end — deferred); the edit guard's
  blanks; a recursive listing with no filter of a folder that does not exist (PowerShell searches every folder below for that
  name). Louder: a listing's pairs past the bound, any name; many lists a variable takes spend the work bound (too long). Of
  67,392 real commands none answered differently.

  **1.51 PRE** — what a command reaches beyond its own words, each reading ADDED to the shipped one (a union). The critique cut the
  design's two quieter parts (below) and the owner ruled on three answers.
  - **The pre-check** (probe.js `approvalCommandMayBe(raw, win)`, the hook's `candidate(c, win)`; `win` the platform's reading unless a
    test names one) also wakes a file operation whose names may be none of the command's words (`fileOpMayReach`): find's own
    `-delete` and `-exec` / `-ok`; a pipe into a remover, a mover or a content writer, through xargs too (`RE_PIPE_INTO`); a remover's
    own `-Filter` / `-Include` beside a file-operation word; a file-operation word glued to a brace, a sign, cmd.exe's `@` or its `/c`
    where the command holds a wildcard (`RE_OP_GLUED`); and the command read once more with each U+0085 / U+180E a space
    (`RE_SHELL_BLANK_X`: JavaScript's `\s` takes neither; the lexer's own reading of them is 1.51 SHELL's). Review 1 (R1-PRE-05 /
    06): a remover anywhere in a command a pipe feeds — behind a wrapper, a group, a folder, `|&`, `.exe` (`RE_PIPE_TARGET`) — and an
    in-place writer there (sed / perl / ruby with a switch group holding `i`, or `--in-place`); cmd.exe's switches
    glued before its `/c` (`RE_OP_GLUED`); and the re-read with its backslashes spaced (`RE_APART`) asks `fileOpMayReach` too (a
    remover named with its module). Review 2 (R2-REST-03): the in-place writer is read by `pipeWriterMayReach`, each segment a pipe
    feeds once (`RE_PIPE_SEG`) — its first sed / perl / ruby word, then a switch after it — where one regex retried its lazy scan from
    each program word of a segment (×16 a size, 8 s at 256 K; the cost rows read 16 K against 64 K); (R2-PRE-05) the same segment's
    first xargs / parallel word, then a writer that takes the names it hands on (tee, cp, install, scp — the engine reads them so when
    they have no operand of their own), and the command read once more with each `$'…'` decoded as the lexer's `ansiCEscape` does
    (`ansiCText`; once — `decoded`: a decoded text is not decoded again). In `approvalCommandMayBe`
    alone: `approvalReadBefore`, which picks the nested scripts read ahead, goes by `approvalMayBe` as before. It closes 1.49's and
    1.50's "the pre-check goes by the command's words" for those shapes (R2-REST-02: a remover's own filter by a feature's name alone,
    a listing with no filter of the project's own folder — a Bash one read by the engine since review 1, below). The edit guard is
    untouched.
  - **find, as find matches** (`findFileOps`, and `shellProducedPaths` for a listing): a name test's leading wildcard
    matches a leading dot (`findDotNames` — fnmatch has no dot rule: `*x` read as `.*x` too, `?x` and `[…]x` as `.x`), ADDED as a
    text-only write; a regex reaches any name below (`pathy`); a delete or an `-exec` reached with no name test met in
    its branch (the `fr` frames read a negation, an or and a group) is read as a listing with no filter of each start (`under`, its
    folder asked at the decision's end after the parent's). Review 1 (R1-PRE-03): a path test with a wildcard, not negated, is read as
    find matches it (fnmatch with no FNM_PATHNAME: a `*` crosses a slash and a leading dot) — the path it names, as a shell path, and
    the names below its leading folder (`findPathsUnder`: its last name, a wildcard's text from the last wildcard on; each start for
    `-ipath` / `-iwholename` and for a pattern that starts with a wildcard — review 2, R2-PRE-02: each path once, a name below every
    start once, not once a test, 600 × 600 built 360,000; past `FIND_PAIRS`, 2,000 starts × names with both more than one, null:
    any name below, refused — `underAny`, find's own op `S[0]/ANY/*`), an `under` op asked late — ADDED to 1.50's reading of
    the test (that pattern as a name below every start), which stays: never in its place (a project a level below a confined path
    test's folder is refused by it alone, `find packages -path 'packages/*' | xargs rm -rf`). The added path's op is marked
    (`approval`: `shellOpPaths` skips it); a literal or negated path test is read as before (that path below every start). In a
    listing (`shellProducedPaths`) the same: `fnm` beside the name filter, with find's negations tracked (`fneg`). (R1-PRE-04) A
    Bash listing of every name — find with no name test met in every branch (`findListsAll`), `ls -a` / `-A` — hands a remover
    every name below (`allNames`), find's an in-place writer too (`deep`): the PowerShell listings' reading, which the Bash ones
    lacked. (Review 2, R2-PS-06: the PowerShell listings lacked it for an in-place writer — `Set-Content`, `Add-Content`,
    `Clear-Content`, never a report's file, `o.report` —: a recursive one with no filter (`out.below`) now hands it every name
    below, an `under` write asked late as find's; any other, each name in each folder it lists, by the text alone; the same in a
    listing's whole re-read. A folder a variable or a loop names is not judged — `out.all` / `out.below` leave it out, as for every
    such reading —: stated, older. Review 3, R3-PS-03: a listing's `-Path` folders were never read so — `-Path` is a name filter
    since review 1, whose cross reading hands a remover each name but an in-place writer nothing. `out.pathAll` / `out.pathDeep`:
    the `-Path` words, a comma-joined list's next ones too (`pathLast`, one pass), with no other filter, no wildcard and no
    variable, read as the same folders given by position, ADDED after every reading above, the whole list's too (`pathLists`) —
    never in place of the filter reading; a wildcard path lists what it matches, not what is in it — run for real on 7.6 and 5.1.)
    The owner's ruling (C1): a delete after a plain name test in every branch is a WRITE of those names — find unlinks a file
    and rmdir's a folder (GNU, BSD and busybox alike), so a non-empty folder of that name stays — an answer quieter than 1.50, shipped
    only with `findDotNames` (alone it let a wildcard name of a feature's state file through: the critique's HIGH B). Review 2
    (R2-PRE-02): 1.50's product — find's starts × names, a listing's folders × filters — is an op's `cross` (`crossOp`: the edit
    guard's `paths` built when read, as 1.50's), read by `crossActions`, each pair `d/n` and `d/ANY/n` folder by folder as 1.50 read
    it; folders whose paths read alike — the same text before their last name, its folders `.`, `..` or plain, that name plain
    (`crossSeg`: ASCII letters, digits and `_ . + -`, no special folder), a cd folder with no wildcard, variable, brace, `~` or special
    folder (`crossCwd`), no 8.3 name where Windows reads it — are read once, the first, the others charged its work (the command's
    work as 1.50's: after a 60-character cd, past about 17,000 pairs, too long — find's own delete too, which 1.50's hook never read,
    stated); folders read apart past `FIND_PAIRS` pairs, both more than one, read as one folder's any name (refused, stated). The
    leading-dot names 1.51 adds (`addf` → `crossMore`, find's `dots` op: `added`) run on bounds of their own (`ownWork`: the work,
    the produced pairs, no file-system read): they spent the command's, and a many-start delete after an absolute cd was refused as
    too long. Through the hook (Windows): 600 × 600 to 2,000 × 2,000 starts × names, 1.50 2.5–6.2 s (asked at the deadline from
    about 1,000 to 1,400; from about 1,500 asked in 2.4–3 s, short of it), now 0.25–0.55 s in 1 or 12 projects; a find delete 1.50's hook never read, now read in 0.2–0.4 s (the CHANGELOG's
    one-project figure). (R2-PRE-01, older) find's `-d` / `-depth` take no value (GNU, BSD, busybox; FreeBSD's `-depth n` takes a number): 1.50
    read the next word as their value, and a listing is still read so first; then once more (`alt`, under `ownWork`) with none,
    `-D`'s value skipped and `.` a start where find names none before its expression (`fstarts`) — the union. (R2-PRE-04) A listing
    producer is named by `approvalProgram` (its folder, `.exe`, a module dropped): `/usr/bin/find`, `find.exe`, a module's cmdlet.
  - **Bash's brace sequences** (`braceExpand(s, cap, seq)`, `braceSeq`, `RE_BRACE_SEQ`): letters or integers, either way, a step, Bash's
    zero padding — the approval guard's readings alone (the edit guard and quality.js pass no `seq`); `braceAny` reads a sequence as
    `*` past the bound (a letter range across `\` keeps `SHELL_ANY`), and a loop's list past it adds each group as any text.
  - **A script another process runs keeps its own cd and variables.** The design read each child as its own and was quieter than 1.50
    where a child's change was all that refused (the critique's HIGH A): cut to a SECOND reading. The lexer marks a Bash subshell (a
    `( … )` after a reserved word too: `RE_BASH_GROUP_WORD`; review 2, R2-PRE-03 — after any run of them, time's `-p`, coproc and its
    name: `cmdPos`), a substitution (a backtick one too, in a heredoc's or a quoted text as
    well), a heredoc fed to a shell, a pipeline's elements and a command a single `&` ends as another process's (`ownSegs` →
    `seg.fed`, nested through `up`; review 1, R1-PRE-08 — an and-or list sent to the background is marked by its last command
    alone, stated). (R2-PRE-03) A compound — `{ … }`, if … fi, a loop, case … esac — whole: `shellLexList` keeps the open ones (`cmp`,
    `cmpOpen` / `cmpClose`: a closer pops to its kind's innermost, marking each `own` one it pops — a pipe fed it, or coproc runs it)
    and `closed`, the first segment of the one that just closed, until a command, `;`, `&`, `||` or a line end: a pipe or a single `&`
    after it marks from there; coproc's simple command is marked too. A case pattern (a segment a `)` ends where a case is innermost)
    is no command; a reserved word is a plain one (no quote — `seg.quoted` — nor escape). The marks are linear (a count row). (R1-PRE-01) `ownSegs` is linear: a range keeps its mark and end on its first segment (`ownTop` / `ownEnd`) and the
    next call links that mark once and jumps past it, and the second reading's walk goes up from a segment's mark only to the
    innermost one its stack holds (`onStack`) — `ownSegs.reads` counts both walks, `shellStateCopy.reads` the copies (the cost rows).
    The first reading reads them on the shared state as before and notes (`ctx.kids`) where one changed what it tracks
    (`shellStateSig`: the folder, `lost`, the writes `set`, `loop` and `hold` — a list a variable holds, R1-PRE-07 — count in
    `ctx.setN`, `unseen`, the functions), and from which top-level segment the second reading must read (`kidAt`: the one after such a
    child; the one holding a nested script where a child inside it did; the one a heredoc stdin sources is in) — before it the second
    reading tracks the state and reads nothing (`div`), so a command is read twice only from its first such child on (R1-PRE-09).
    Where it refused nothing (only the
    `APPROVAL_ASK_WHYS` asks), the command is read again with `own: true` — each child's state copied on entry and put back at its end
    (`shellStateCopy`, charged to that reading's own work count; one still open at the command's end is not put back — nothing reads
    the state after it, the mutation pass's one equivalent mutant), no file-system question (`disk: null`), its folders queued after the
    first's (`laterMore`); past its own bound, `APPROVAL_CHILD_WORK` (256 K, its `ctx.workMax`: 64 a segment it reads past `kidAt` —
    `APPROVAL_CHILD_SEG` —, 2 an entry it copies, the paths it reads), it is too long, refused at deny, the reason naming that bound,
    and it reads no more. The approval hook keeps that reading's result a project across its three rounds (`opts.memo`, `j.memo`: its
    actions and the folders it queued, put in `laterMore` again each round; keyed by the command, the shell, the level, the platform's
    reading and the project). `source /dev/stdin` / `. /dev/stdin` fed a heredoc or a
    here-string is the shell's own script (`srcFed`): the first reading reads it as the parent did (review 2, R2-PRE-07: none of the
    body's own segments — an element of a pipeline in it, marked as another process's, was read on the shared state), the second
    whole; the edit guard
    reads it as 1.50 did (`segs.edit`: `stdinShellMode` gives its reading no shell, and an unquoted body's substitutions are its
    writes — R1-PRE-02).
  - **cmd.exe's script glued to `/c`** (`restScript(…, glued)`: `/c"…"`, `/cdel …`, Git Bash's `//c`) is read as cmd.exe runs it — a
    quoted line with words after its last quote too, through 1.51 SHELL's re-read — the approval reading alone; and switches glued
    before `/c` (`/q/c`, `/d/c"…"`, `/v:on/c`: `RE_CMD_GLUED_SWITCHES`, R1-PRE-05) are read as the same switches spaced, a PowerShell
    assignment's command too (`psAssigned`). Review 2 (R2-PRE-06): a shell's name glued to its switches inside a cmd.exe script
    (`cmdGluedShell`: cmd.exe ends a program's name at a `/` no backslash comes before — run for real; PowerShell runs no such name,
    nor cmd.exe a path's `\…\cmd.exe/c` or a quoted one) is read as the shell, behind an `@` or an `if` condition too. Review 3
    (R3-PS-01): a word with a blank — a quoted script glued on, `cmd/c"…"` — is split too where the simple command's source holds
    the name as cmd.exe takes a word's letters (quoted or not, a caret's next one as itself) with its `/` outside quotes
    (`cmdNameBare`: `"cmd"/c`, `c^md/c`, `cmd^/c` run the shell, `cmd"/c …"` and `"cmd/c …"` do not — run for real); and each word
    with a blank after a shell behind an `@` or an `if` condition, or glued, is read as its script (`after()`), as the main loop
    reads the words after a shell — once (`looped`), on the shared state as the spaced form is.
  Measured on the critique's cut: of 171,415 distinct real commands two answers change — a silent one now refused, a command that
  really appends to a `.state.json` (find's dot rule), and a refusal that keeps its deny with one setting fewer (C1); 139 newly woken
  by the pre-check, all still silent; the engine's time over them 13.1 s → 12.2 s. Run for real (GNU and busybox find): of 252
  dot-name removals the parent let 106 through, this none; of 54 path-test removals 30, none; of C1's 1,296 rows the 468 answered
  differently held 8 that remove state, none let through. No fuzz row quieter than the parent on three seeds; the edit guard's 24,420
  readings identical. Cost (ms): 200 variables and 800 substitutions 22.8 → 79.3 (3.5×; 36 project readings ≈ 2.9 s, inside the
  hook's 6 s — at 18 KB only: review 1, R1-PRE-09, found a 37 KB command through 12 projects, 120 variables and 4,000 child groups,
  that 1.50 denied in 2.3–2.8 s and the round's head asked about at the 6 s deadline; with `kidAt`, `APPROVAL_CHILD_WORK` and the hook's memo it is denied in
  0.5–1.2 s, 1.50 2.2–3.2 s on the same machine; just under the bound, about 2,000 child groups, up to about twice 1.50's time a
  project), a heredoc fed 400 lines 7.7 → 17.7, 2,000 plain words 2.6 → 2.1; a child that changes nothing is read once (a count
  row). The owner's rulings: 1.50's silent q12 / q35 (a recursive removal filtered by a bare name) are refused — the name may be a
  feature's folder in a project below; C1 ships with `findDotNames`; a child's cd before a removal it would have made harmless stays
  refused (q1–q4). Stated (Known limits): those two; the second reading asks the file system nothing (a short name there is read by
  its rule alone) and past its bound is too long; and two older holes the round found — a variable an `eval` sets is not read, and a
  function called in a child shell is read as if its cd (and, review 3 R3-PRE-04, its assignments) reached the caller. Review 1 stated: find's delete, `-exec` or listing with no
  name test whatever its other tests (`-empty`, `-size 0`, `-newer`, `-maxdepth 0`) and a path test that starts with a wildcard, that
  has no wildcard or that is negated, are refused at deny as every name or as that path below every start (R1-PRE-10); a listing or
  delete confined to one folder by a wildcard path test, piped into a remover or behind `-exec` or find's delete, is still refused
  by 1.50's reading (the coordinator's ruling: never quieter than 1.50); an and-or list sent to the background is read by
  its last command (R1-PRE-08); and, older (R1-PRE-11), a remover through a multi-call program or PowerShell's call
  operator where a pipe feeds it, a switch spelled with another dash, rsync's own deletions and the files xargs hands to a mover.
  Review 2 stated: older (R2-PRE-08), the names a listing the guard does not take for one prints — git's list of files, du, tree,
  fd, find writing its list to a file or searching a folder a variable names — or a listing handed through another command first
  (a filter, a sort, a loop over its lines), piped into a remover or a writer in place; behind xargs, a writer given operands of
  its own or a replace string, dd's output and a link made by force (a class: each is a new reading of a producer or a writer);
  and R2-PRE-02's two bounds — `FIND_PAIRS` (refused) and the work after a long cd (too long).
- **Git's pathspecs, read as git reads them (1.45 GUARD-CHECKOUT; FX1 — review 1's R1G-1..13; FX2 — review 2's R2G-1..10).** The `git` op above reads each
  operand as a SHELL path, and a pathspec that covers `.specs/` without naming it passed at deny — `.`, `:/`, `..`, `*.json` (git's
  `*` matches a leading dot and crosses folders, Bash's does neither), only excludes (git adds the whole tree), a bare `git clean`,
  pathspec magic (`:(literal).specs/roadmap.json` is no `.specs` segment) — and rewrote roadmap.json and every `.state.json` to an
  older commit's. A second operation, `pathspec` (`gitPathspecs()` → `gitPathspecActions()`), reads the same writers (probe.js
  `GIT_PATHSPEC_WRITERS`: checkout, restore, rm, clean, stash push, checkout-index — and a subcommand git doesn't ship, below; the
  forms `gitWriteTargets()` reads as no work-tree write stay none; `gitWriteTargets(words, k, form)` fills `form` for it) and is
  ADDED to the shell reading, never in its place: nothing denied before is allowed (an exclude word holding a `.specs` segment —
  `:^./.specs` — or PowerShell's wildcard reading of `**` still refuses). **THE PROPERTY (FX1, the owner's ruling): uncertain ⇒
  covering** — a word the reader cannot reduce to a CERTAIN set of paths under a CERTAIN root counts as covering `.specs/` (deny at
  deny, ask at ask), never dropped, never read as harmless. Review 1 found the first reader claiming more than it held: an exclude
  honoured after a cd it could not follow, a backslash read as a separator where git reads an escape, a pre-filter that dropped
  covering words the engine refused, words past the brace bound dropped, `-C` not read by the hook. Review 2 found fix 1's three new
  ACCEPTS each defeated by a namesake (an "outside" folder whose repository's work tree is the project, `-e .specs` negated by a later
  `-e '!.specs'`, a substitution's value read as `""`) and the exclude honoured after folder moves no reader follows — the owner's
  ruling (FX2, lesson 5): the accepts come out, and the exclude counts in ONE command, the redo's own (below).
  **The pre-filter** (`gitPathspecWrite`, one more `APPROVAL_CANDIDATE_TESTS` entry — the hook's and the engine's gate; its property,
  pinned by a row over every guard-test literal: a command it drops holds no guard-down for the engine): git is a word ENDING in
  `git` / `git.exe` (approvalPlain takes a Windows path's backslashes out) but no variable and no `….git` name; words split at blanks
  and commas (PowerShell's `-ArgumentList` lists); the subcommand is git's first word that is no option nor a `GIT_VALUE_OPTIONS`
  value — a writer, or one outside `GIT_COMMANDS` (the commands git 2.56 ships: an alias never shadows one, so anything else may be
  an alias or an add-on); a writer word first or second in a simple command stands for git run through a name when the text holds a
  git word at all, and through a variable whatever it holds — a variable word anywhere before a writer word (`$G checkout`, `env $G
  checkout`, PowerShell's `& $g checkout`: the lexers drop the `&`), or first or second in a simple command when the text holds a git
  word (`G=git; $G $S -- .`; a PowerShell `$x = …` assignment is none — FX2, R2G-5). With it, anywhere in the command, a covering word:
  `.` / `..`-led, absolute, `:`-led, a glob or brace character, `--pathspec-from-file`, a `..` / `$` / `@` anywhere in it (an
  assignment's value too), an `xargs` / `parallel` word, or a parenthesis or brace in the text — or the subcommand is `clean` / `checkout-index`;
  and a backtick anywhere in the RAW text beside a writer (`gitTickWrite`, the hook's pre-check and the engine's approvalCandidate both:
  approvalPlain drops every backtick — PowerShell's escape — so `git checkout HEAD~1 -- \`pwd\`` lost its covering word on every tree:
  FX2, found by R2G-8's row).
  **Each pathspec as git receives it:** the command's variables put in; a word a command substitution built ends in `SHELL_VAR` (the
  lexer marks it: `seg.subst` — `"$(pwd)"` reads as "" and `.$(true)` as `.` otherwise); a variable whose value the reading cannot
  read is UNSEEN (`ctx.unseen`, FX2 — R2G-4: `X=$(echo .)` read as "" made `-- $X` no path) — a value a substitution or backtick
  built, a Bash array (its elements kept in `ctx.arrays` for maybe-git), a loop's / `read`'s / getopts' variable, PowerShell's `$x =
  (…)`, `$x = <a command>` (an unquoted value: a command's output — the lexer's `seg.quoted` says which words held a quote), a value of
  several words, one built from an unseen one — and git's pathspec and root readings put it in followed by `SHELL_VAR` (it covers);
  its text is kept as tracked, so every other reading (the shell paths, the edit guard) reads it exactly as before; Bash's brace expansion (`{.,src}` is `.`
  and `src`; past `braceExpand`'s bound of 32 the list says so — `.over` — and the word covers: R1G-4; its search stops at the bound
  — it built every group's alternatives first, 2^n calls); a PowerShell variable holding a list (`$a = 'src','.'`) as its elements
  (a literal `src,.` or `'a,b'` is ONE argument — probed with pwsh 7); a PowerShell `( … )` / `@( … )` argument ends the lexer's
  simple command there, so what follows is unseen: covering (R1G-7). **The magic** (`gitPathspecMagic`): the long form
  `:(top,literal,glob,icase,exclude,attr:…)` by git's names exactly — any other word, or no `)`, is `unknown` and covers — and the
  short one (`/` top, `!` / `^` exclude, an optional `:`); an include's magic path is also read as the shell path it names (under
  each `-C` too). **Uncertain words** (`gitCovers`) cover: a variable or substitution the command doesn't assign (a loop's `"$f"`
  too — the reader doesn't read loops), an unseen one, `~`, a PowerShell splat `@a`, a backslash in a glob, a value that is `""`
  (FX2: read as `.`, R1's reading); only a LITERAL empty word (`''`, `""` — no variable, no substitution) is no path (git 2.16+ refuses
  an empty pathspec; the text pre-filter cannot see it either). A backslash is read both ways (`gitTexts`): a separator (Git for Windows) and git's escape elsewhere
  (`'*/roadmap.js\on'` is `*/roadmap.json` on Linux — R1G-2). **Where git resolves them** (`gitRoots` → `{ roots }`): the
  payload cwd, the command's tracked `cd`, each `-C` (the last absolute one resets it), a work tree (`--work-tree`, `-c
  core.worktree=`, a `GIT_WORK_TREE` assignment — before git or exported earlier) as a root of its own (both read: git resolves from
  the work tree's top when it runs outside it — `git --work-tree=.specs … -- roadmap.json` IS .specs/roadmap.json, read through the
  shell reading as each literal include's path from every root: R1G-8). UNCERTAIN — every include covers — when the shell's folder
  is lost (`ctx.lost`: a cd to a variable, a substitution, `~`, `-` or nothing, popd, eval / source / `.` / iex running text, a
  PowerShell `( … )` target, a Set-Location option other than -Path / -LiteralPath), a launcher moved it for this command
  (`env -C`, `sudo -D`, `wsl --cd`; Start-Process `-WorkingDirectory`, scoped to the line it starts), a `-C` or work tree holds a
  variable (an unseen one too), or `--git-dir` / `GIT_DIR` is set (that repository's core.worktree may point anywhere). **Covering:** a path that is
  `.` / `./` / `:/` / `:(top)` or `..` segments only; an absolute path at or above the payload cwd; a glob whose literal head may lead
  to `.specs/` (or climbs with `..`) and whose literal tail may end roadmap.json, a `.state.json` at any depth or an observed log
  (`gitGlobMayGuard`, case folded) — each read as from the folder the command runs in, a superset (`.` covers from `src/` too, and
  from another repository or worktree: FX2, R2G-1 — git there may have the project as its work tree);
  and, with the project known (`approvalGuardDecision`'s `opts.project` — the hook passes each candidate's), from each root: the
  project folder or one above it (`git -C .. checkout <old> -- proj`, `-- ../proj`), a top path that is a run of the project
  folder's segments, a glob head leading to its `.specs/` (`'proj/*.json'` from above). Only excludes cover as the whole tree does
  (from git's top); a bare clean as `.` from where it runs, whatever `-e` says (FX2, R2G-6: R1G-10's `-e .specs` keep came out — a later
  `-e '!.specs'` re-includes it); checkout-index's `-a` / `--stdin` / `--prefix`, words xargs hands in, a subcommand git doesn't ship
  with a covering word (its words also read as a writer's: R1G-6), a subcommand held in a variable, `$@` or a splat (`git "$@"`, `git
  "${A[@]}"`, `git @a`: `subHeld`, FX2 — R2G-5) cover. **No folder is "outside for certain"** (FX2, the owner's ruling — R2G-1: FX1's
  on-disk "outside" check, removed, read the folder, never the repository git discovers from it): `git -C ../lib checkout -- .` in another
  repository or worktree reads as from the project's folder (R1's reading) — refused at deny; the user runs it (`!`).
  **An exclude counts in ONE command** (`gitRedoExact` — FX2, the owner's ruling; review 2's R2G-3: every reading of "nothing moved the
  shell" lost to a move it did not see — PowerShell's `cd..` function, `$null = Set-Location ..`, `$ExecutionContext…SetLocation`, a
  DEBUG trap, an alias run on a later line): LOOP's printed redo restore, `git -C "<the project folder>" restore --source=BASE
  --staged --worktree -- . ":(exclude).specs"` (subagent-execution.md §7; `REDO_RESTORE_WORDS`), as the WHOLE command — one simple
  command starting with `git` at the tool's top level (`seg.single`: no other statement, pipeline, subshell, group, `&&` / `;`,
  redirection or substitution), those words exactly (BASE a revision: no `:` tree path, nothing out of sight) — and its `-C` the
  project's absolute path by its TEXT: the same characters (Windows folds the case and both separators; Git Bash's `/c/…` reads as
  `C:/…` in Bash only — PowerShell hands git `/c/…` as written, another folder), no `.` / `..` / empty segment, no variable, glob,
  brace or leading `~` (an 8.3 name, a link or another spelling of the project is another text: refused, never another folder
  accepted). It stays allowed from the project and from `src/` (the shell's folder never matters to it); every other command holding an
  exclude reads as if the exclude were absent — the plain `git restore … -- . ':(exclude).specs'`, `:!.specs`, magic variants, `-C ..`,
  `-s` for `--source`, `":/"`, the redo after a `cd` or with anything else in the call — refused at deny; the user runs it (`!`).
  **Git through another name** (R1G-3, shellSegOps' `maybe-git`): a variable or substitution where the
  program stands (programAt reads past it: `G=git; $G checkout -- .`, `"$(which git)" restore .`), a function or alias the command
  defines (`ctx.defs`: `g() {…}`, `function g`, `alias g=git`, Set-Alias / New-Alias; FX2: PowerShell's providers — `${function:g} =
  { … }`, `New-Item -Path function:g …`, `alias:g`) called with a writer subcommand, or a writer word standing as the program in a command
  that names git (`& (Get-Command git) checkout …`: the lexer ends the call at the parenthesis). FX2 (R2G-5, the owner's ruling): git or
  its words held in what the command defines is UNCERTAIN — such a git writer covers outright (its `-C`, options and pathspecs may be
  anywhere in the value). A variable decides by its value: every variable programAt read past is tried (`$G $S -- .`: the first;
  `sudo -u $U $G checkout`: the last) — a value holding a git word (a launcher before it too: `G="env git"`, `G="git -C .."`, an
  array's elements — `G=(git checkout); "${G[@]}" HEAD~1 -- .`) is read with the words after it, and covers when that makes a git
  writer; a value out of sight (unassigned, a substitution, unseen) covers before a writer word; a value that is another program
  (`G=echo`) runs no git; a PowerShell assignment, `$x = …`, runs no variable — but it RUNS its right side: `$null = git restore -s
  <old> -W -S -- .`, `$out = git checkout <old> -- .` (and `$x=git …` glued) restored roadmap.json at deny on every tree, so its
  command is read as a simple command of its own, ADDED to the reading of the whole (FX2: the namesake of that exclusion; the
  pre-filter reads a `$x=` value as a git word too). **`--pathspec-from-file`** on a git writer is `unreadable` why `pathspec-file` (asks at
  both levels: its paths are out of sight; its own sentence — R1G-11, `approvalAction`). The other actions reuse `specs` / `roadmap` /
  `state`. Its cost (measured, the hook as a process, Windows 11): a git command the pre-filter used to drop, 58 ms p50; made a
  candidate, 84 ms with the guard off, 176 ms at deny — paid only by a git writer with a covering-shaped word (FX2 reads no file:
  FX1's on-disk outside check — a stat, an lstat, two realpaths — is gone). mcp/tests/10-guards-guard-downs.js holds the rows (Bash
  and PowerShell quoting, each FX1 row read with win false and true), the hook in process and as a process, the pre-filter
  property, and a **differential against git** (lesson 7): `git ls-files` (the pathspec machinery checkout and restore use) on 122
  pathspec lists in a repository holding only guarded files — from the project, from src/, under `-C ..`, after a cd, the review's
  backslash and climbing shapes as THIS platform's git reads them (the Linux suites run it on POSIX git; FX1 ran it on git 2.39 in
  WSL: every backslash shape reached a guarded file there and was refused; FX2 added `.spec\s/roadmap.json`) — whatever git reaches,
  the reader refuses; the one honoured exclude form, read as the redo's whole command, reaches nothing; 10-guards-hooks-cost.js counts the paths read on N and 2N pathspec words and braceExpand's calls on
  20 / 40 / 60 groups (linear).
- **MCP tools' path arguments** (1.46 X-1 — `approvalEditActions()` / `approvalPathArgs()` = probe.js `mcpPathArgs`, the hook's
  reading too): EVERY string of the input at any key and depth, and every key (a map of path → content), trimmed, is read as an Edit's
  path — a `file:` URL twice (FX1-X1, R1-MCPX1-02), a union never quieter than either: as the hook reads it (`fileUriToPath`:
  `file://`, no query, no fragment) and as Node's `url.fileURLToPath` reads it (`nodeFileUrlPath` — what a Node MCP server writing the
  argument opens: a query, a fragment, any %-encoding, `%2e%2e`, `file:/C:/…`, `file:C:/…`, a `C|` drive, a tab or line break anywhere,
  leading control characters; a URL it refuses adds nothing). The main thread's pre-check never parses a URL (Node's reader throws on
  `file:a` on win32: a million such strings kept it 12.7 s, past Claude Code's 10 s timeout — a fail-open): a JSON text holding a
  `file:` scheme (`RE_FILE_URL_TEXT`, its escaped tabs / line breaks allowed) is read as the readers decode a path (`fileUrlText`:
  those escapes dropped, an escaped backslash `\\` kept whole as JSON reads it — fix round 2, R2-GUARD-01: the `\r` of `\\roadmap…`
  was dropped with its `r`, so a backslash separator before roadmap.json named nothing —, then every %-escape decoded by one native
  `unescape` — %XX of any byte and %uXXXX, more than the readers decode, never less — a superset of the names they can give, two
  native passes, no JS call per character: R2-GUARD-05, a callback per %-escape cost the main thread ~2 s at MAX_INPUT;
  10-guards-hooks-cost.js counts 0 callbacks and 2 passes there) and goes on to the worker when that names .specs / .guardian / a
  guarded name. No key-name list, no count, depth, length or line-break bound (lesson 9: a key no
  list knew, a value nested five deep, a 4,583-character `x/../` path and one holding a line break each wrote roadmap.json — Node
  resolves them lexically); walked with a stack of its own (a payload nested past the call stack is read whole). Its cost
  (FX1-X1, R1-MCPX1-01): the decision runs inside ONE file-system memo (probe.js `withFsMemo` — the hook's walk and the engine's):
  the strings once each, a string's readings kept, every realpath made once, and a folder asked about a SECOND distinct name listed
  once (`folderState`). A name in a folder that isn't there costs nothing more; a name in a folder whose real path and entries name
  neither .specs nor .guardian, and whose links (≤ `FOLDER_ODD_MAX` = 32 entries neither file nor folder) lead nowhere guarded, is
  composed from the folder's real path with no call of its own (on win32 its text by the 8.3 rule beside it). A name keeps its own
  call when it may be an 8.3 alias (`RE_MAY_83`: ≤ 8 + 3 characters — a hand-set alias may be any such name) in a folder that is or
  holds .specs / .guardian, or sits in a folder with a link into them, with more than 32 links, or that the hook can't list. So N
  strings under one folder cost O(N) string work and O(distinct folders) fs calls (10,000 sheet cells: 12 calls, were 40,018 —
  10-guards-hooks-cost.js counts them; 10-guards-mcp-args.js holds every hostile shape to the same answer with each folder of its path
  listed first). The links' bound is a cost guard: past it the names get their own calls (the parent's read), never a skipped one.
  What still costs: N short names (`1234`, `Q3.TXT`) in a folder holding `.specs/` keep one realpath each (30,000: 2.2 s here); a
  payload past the 6 s deadline is ASKED whatever the level — with no dev-spec project too (the worker posts the level only after
  its walk). Files only for a tool whose name holds no file verb (a folder it names, prose naming
  `.specs/` paths: nothing); a tool named with a file verb (`isMcpFileTool`, from `MCP_FILE_VERBS` — never a dev-spec-named tool
  under any prefix) that moves / renames / deletes / removes / unlinks is also judged on `.specs/` itself or a folder under it.
  There is no verb test: a read tool naming a guarded file is refused at deny like a write (the stated friction). A tool without a
  file verb naming no guarded file returns at the hook's early exit, before any level or the engine (the e2e walk's screenshots into
  `.specs/<F>/.execution/e2e/`): 10-guards-mcp-args.js holds it to the answers the hook gives without it (`DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT=1`,
  tests only, takes it out) over 31 shapes, and pins its one difference (FX1-X1, R1-MCPX1-04): the exit also skips FX1's ask for a
  call naming more project folders than `approvalProjects` reads (12, `truncated`) — 13 projects' evidence folders and no guarded
  file are silent with the exit, asked without it. 10-guards-hooks-cost.js counts what such calls cost (naming nothing, a `file:`
  URL naming nothing guarded too: no worker; the screenshot: one worker, no engine module). The pre-check's `JSON.stringify` of the input throws past ~10,000 levels on Node 22: the call goes on to
  the worker, never silent.
- **Unreadable actions** (`kind: "unreadable"`, no command). `too-long` — past `APPROVAL_COMMAND_MAX`, its unread tail naming
  dev-spec or `.specs` — takes the guard's level. Every other why (`APPROVAL_ASK_WHYS`: unparsed, partial, fed, specs-arg, carried, runsHere, redefined (1.58),
  pathspec-file, background, error, project) ASKS at both levels — it may be no approval: never refused, never allowed. `unparsed` (`approvalUnparsed()`):
  no action found, yet the plain text (`approvalPlain()`) holds an approval word (`RE_APPROVAL_VERB`) and a command names the CLI
  under a program that is not text-only (`APPROVAL_TEXT_PROGRAMS`) or runs it through a variable / substitution / alias; the CLI
  with an unreadable subcommand (`cliSubcommandUnread()`) beside an approval word; `--%` right after the CLI
  (`RE_PS_STOP_AFTER_CLI`); a subcommand glob / brace that may expand to a guarded one (`cliSubcommandGlob()`,
  `CLI_GUARDED_COMMANDS`: `appro?e` asks, `st?tus` doesn't). `partial`: the hook's 2 s stdin safety net fired, the payload
  doesn't parse, and its text names dev-spec, `.specs`, dev-guardian (`guardian` — `RE_PARTIAL`, review 9) or an approval tool
  while a project the session may be in has the guard on.
- **ask** → `permissionDecision: "ask"`: the reason names the feature, phase(s), role, `by` and, loudly, `--force`; Claude Code
  shows it in auto mode too (only bypass-permissions skips it; dontAsk refuses it). **deny** (auto mode included): the reason
  tells the agent
  approvals are the human's; the user's `systemMessage` carries `! node "<clone>/cli/dev-spec.js" approve <f> <phase> [--role r]
  [--force]` (`approvalCommand()`: an agent's value only when plainly safe to paste, else a `<placeholder>`; the agent running
  that line is still an approval).
- **Outside Claude Code the MCP server enforces it** (mcp.md → Human approvals over MCP elicitation): the same
  `approvalGuardDecision()` runs in server.js for spec_approve / spec_feature / spec_init — with elicitation the client asks
  (only an explicit approve records it, as `confirmed`); without, `ask` runs and `deny` is refused with the command (`{plain:
  true}`: no `!`). `mcp/servers.json` sets `SPEC_MCP_APPROVAL_HOOK=on`: in Claude Code the hook is the only gate. (1.45.1,
  security) Only where the hook can run: a host that leaves the plugin's `${CLAUDE_PROJECT_DIR}` as anything but an absolute
  folder — unexpanded (Claude Desktop: it installs the plugin but runs none of its hooks), empty, other text — gets the
  server's own path, and `ask` without elicitation is
  refused there with the command (mcp.md → Human approvals over MCP elicitation, `HOOK_ABSENT`).
- **The threat model — say it as it is, in every doc:** the approval and edit guards stop ACCIDENTS and CASUAL WORKAROUNDS, not
  a determined agent with a shell. They read each tool call as text — nothing runs — and ask whenever a command names dev-spec,
  `.specs/` or a guarded file in a form they can't follow; `deny` refuses in auto mode too, but a session with hooks disabled (or
  bypass-permissions, for `ask`) runs no gate. Docs never say a guard "holds in every mode" / "can't be bypassed".
- **A folder taken whole (1.52).** A removal, a move, a rename or a mirror of the project's own folder, or of one above it, takes the
  `.specs/` it holds, and no word of the command names that: it passed at deny (older). It is **a reading of its own, after the others —
  never a rule added to them** (review 1: the first build widened the pre-check every older rule stands behind, so sessions that never
  used dev-spec were asked about clean-ups, and a guarded package below refused its neighbours'). Three steps, each with its own bounds:
  - **Wake** — probe.js `wholeCommandMayBe`, beside `approvalCommandMayBe`, never in it: approval-hook.js `preCheck` returns `older` and
    `whole` apart, and a command only `whole` takes runs none of the older rules (no truncated / unplaced ask either). With no guarded
    project in the call, hook-utils.js `nearGuarded` looks, from every folder a word names, for a guarded one — `NEAR_READS` folders,
    `NEAR_CDS` cds — and the engine loads only then, or where the command puts a path together (`RE_SETS_NAME`, `RE_BUILDS`,
    `RE_ENCODED`, both kinds of quotes, a blank behind a backslash: text it cannot read as folders — review 3: a folder with a blank in
    its name was never found; every guard fixture needs one). Names after a wildcard's are looked for in each
    folder it may take. It must stay a superset of what the engine refuses: after a change to either, compare the two over the tests'
    texts (1,965 pairs, 400 refusals, none missed) and on random paths over a real tree, with links and without (48,000: 1,774
    refusals, one of them missed — a `..` after a wildcard that takes nothing there, so nothing goes).
  - **Read** — shell-folders.js `removedFolders(command, mode, base)` → the folders taken, once a command: no project, no file system. The same
    lexer and tracker in a mode of their own (`ctx.wholes`: a child shell's cd and variables stay in it, `eval` / `source` / `iex` are this
    shell's), with where each cd goes (`wholeCd`: home, `popd`, `cd -`; a folder no text gives is LOST until an absolute one — then only
    `.` and `..` count), the folder and home variables (`wholeHere`), an output that is the current folder (`seg.whole`), each value of
    the loops (`foldTexts`), braces, wildcards. `wholeWords` gives each simple command's words for this reading alone: Bash's unquoted
    variables, arrays and `+=`, PowerShell's ( … ) as the text it gives (`psParts` / `psWholeText`: literals, lists, `+`, Join-Path —
    any other expression is unknown), cmd.exe's `start`, xargs' own placeholder. What a pipe hands on (`listedWhole`): a literal, a variable
    or a list standing alone, and a listing's items; a string inside a stage's script block or a method's arguments is no folder (review 3:
    `Where-Object` conditions were read as one). `foreach` reads what the command in its list gives the same way; `.Name` of an item is
    the last part of its path. A condition on a loop's item (`noteTested`) leaves which items go out of
    sight: from there on only the names written out count, never those a wildcard or a listing gave — a test that the item is there, or
    a folder, is none. A script another user's shell runs has no home folder here (`ctx.afar`), one another machine's or a container's
    shell runs is not read (`RE_AWAY`).
    An operation says what it takes (`deep`: recursion given, not a dry run; `through`: the folder BEHIND a link; `only` / `except`: the
    remover's or the listing's filters; `rules` / `pre`: rsync's, the first that takes the path deciding, down to the state's files;
    `keeps` / `src` / `moves`: robocopy's /xd). Both tools go into a folder their source has too, whatever keeps it at the destination
    alone — rsync's protect, robocopy's full path of the destination's —, so what stays depends on the source: the disk says ("disk"),
    and a source no text gives, or another machine's, is not asked. Compared with rsync on 5,000 random rule sets (2,587 took the state) and with
    robocopy on 1,200 random calls (451), each run for real on throwaway folders: never quieter (earlier rounds had found 4 and 31
    silences: repeat it after a change there).
    (`links`: robocopy goes through the links it meets.) Past a bound (`WHOLE_TEXTS`, `FOLD_TEXTS`, `FOLD_WORK` — every value a word puts
    in, whoever reads it —, the tracking's work; `FIND_STEPS`, the decision's: find's tests, rsync's rules, a remover's filters) the
    session's guarded project refuses, and nothing is said of a project below. Past the read limit only a command that starts with
    such an operation there does (`folderOpStarts`, case as its shell writes it: a document's "Move the …" is prose), with a reason of its
    own (`tooLongExpanded("folders")`).
  - **Judge** — `wholeTakes(W, project, disk, sub)`, through `approvalGuardDecision`'s `opts.whole`: at or above the project →
    `shellDown("specs")`. The hook asks for the guarded projects of the call by the text, then by the disk (the real path once, then only
    folders whose name could be one of its path's, `WHOLE_FOLDERS` of them), then for the projects `wholeProjects(W)` finds on the disk in
    those folders, each by its own level (`sub`: what was not read says nothing of them). An engine failure asks at the strictest level known.
  - **find is evaluated, not approximated:** `findExpr` parses its expression, `findReaches` walks from the start down to the project's
    `.specs/` and asks at each folder, and at a file in it, whether the action is reached — yes, no, maybe (a test it does not know: a
    maybe counts for a folder, never for a file; `-prune` only where sure; `-regex` as globs that take at least as much). Compared with
    GNU find on 2,400 random expressions: quieter only where its optimizer reorders two actions (one of them).
  - **A wildcard path is followed through links on the disk** (`wildWalk`, `throughLinks`): the project is known by its real path, so a name
    after a wildcard that is a link, or a link the wildcard takes, was matched by neither text (found by the suite on a Linux image whose
    temp folder is a link; macOS's `/tmp` and `/var` are). The folders such a path names are listed, those reached through a link
    compared by their real path — the last name left as it is: a link removed goes alone, unless a separator follows it —, read once a
    command (`WHOLE_READS`; past it the session's project refuses, but for a listing of every depth). A listing of every depth
    (SHELL_ANY) goes through links only where a name is looked for below it, as PowerShell's (`-Include`, a wildcard path's `-Filter`) and
    cmd.exe's `for /r` were seen to (5.1 and 7, run for real); with `*`, or none, the link itself goes first, and `rd /s`, `del /s` and find
    never go through one — a clean-up of `node_modules` with workspace links in it must say nothing. `Remove-Item -Recurse -Include` takes its names at any depth (`below`).
    Compared with Bash on random trees with links, each command run for real in a container: 6,000 commands, 1,494 took the state, none missed for the session's own
    project; for another's, only past the one folder below that the limits name.
  - Held by 10-guards-whole-reading.js (texts alone, both platforms' readings), 10-guards-whole-folder.js (the hook, links, 8.3 names,
    sessions that must be asked nothing, costs as counts). 1.51's readings unchanged on 60,184 of them; 3,496 real commands: none
    answered differently; 1,187 everyday commands from 8 folders: none quieter, the louder ones all on a folder that holds a guarded
    project. **Cost** (the hook as a process, Windows): `rm` / `mv` about 45 ms more with no guard, about 150 ms with one; a removing `find` from the
    top of a tree of 2,400 folders 1.5 s more in a session with no guarded project (`NEAR_READS`, then `WHOLE_READS` folders).
  - **What it leaves out, by class:** a folder that an unknown variable or another command's output names — a listing a variable holds
    too —, Bash's extended patterns and its short names for the folder before; a listing another command filters on the way to the
    remover; in a loop, the items a wildcard or a listing gave once a condition in the body tests them (`noteTested`), or where the
    listing has an exclusion; a project more than one folder below the one taken (a wildcard's, name by name; find's and a recursive
    listing's, three); links deeper than the folder robocopy mirrors and its package scopes; files find picks by age or size, or by a
    name no text gives, files a listing finds by their own names behind a link; inline scripts; a shell on another machine or in a container, whatever folder it shares; git's own commands that
    move or remove a folder or a worktree, and removers by other names; a path whose `..` follows a link; in a session with no guarded
    project, a search past the deadline before one is found (silent there). Refused on purpose: a worktree or a fixture folder that holds
    a guarded project, removed by a file command — everything in it moved or renamed item by item too. Refused though it may not be
    the folder taken: what PowerShell remoting runs (its script block is read as this machine's), an rsync whose rules stand in a file
    (`--exclude-from`: not read, so they keep nothing), a name one of the project's folders has removed from more than `WHOLE_FOLDERS`
    folders in one command.
- **The spec state reached by its words' values, or by a listing (1.53).** The older readings take a path as it is WRITTEN, with the plain
  variables of the tracker put in. What a word stands for otherwise — a loop's value after a `cd` or inside a longer word, what another
  command prints, what a child shell or a function is handed, PowerShell's other ways to set a name or to put a text together, a program
  or a script a variable holds — and what a listing hands on through its filters passed at deny, on the state's files and its folders
  (older: 158 of the 194 refused cases the third review counted in mcp/tests/10-guards-state-reach.js were let through by 1.52; a brace list
  after a variable was one it already refused). **It is a union, after the others**: it runs in the folders' reading (1.52, above), only
  where nothing before it refused, and adds refusals alone — no accept of an older rule changed.
  - **Two passes, not one** (shell-folders.js `removedFolders` → `readFolders`). The first is 1.52's reading on a tracker of its own, as it was,
    for the commands 1.52 read (`folderOp`); the second (`W.values`, `byValues(ctx)`) knows what the words stand for; what either says holds.
    The first draft was one pass, and the first review found five commands 1.52 refused that it let through: a value it KNEW replaced a
    text 1.52 had judged as unknown, and one bound ran out earlier. So **an added reading never shares the older one's state: a better
    value can make an older rule quieter.** A refactor here is held by a comparison of the first pass with 1.52's whole answer, not of the
    verdicts. `dropAlike` then takes from the second what both read alike, so the file system is asked once (an entry with `cuts`
    stays the second's); without it the costs doubled (a count row).
  - **Wake.** The hook reads a command so where it names the spec state (`approvalCandidateOn` → `W.names`), takes a folder
    (`wholeCommandMayBe`, as before), or lists something AND writes to what a name holds (probe.js `listedWriteMayBe`: a write at a value
    beside no listing, `git log > "$OUT"`, is no reason to read more). A session with no guarded project pays for none of it
    (approval-hook.js `takes`).
  - **Values** — shell-values.js. `noteValues` runs after `shellTrack`, so its answer stands: Bash's `read` (a here-string, a pipe, what feeds
    its loop), `mapfile` (a here-string or here-document too), `set --` / `shift`, `printf -v`; PowerShell's several names, chains,
    attributes, the variable and alias cmdlets, a splat's table; cmd.exe's `for /f` over a command. `printedText` is what a substitution's
    last command prints — each read once while the outermost one is. `definitions` keeps the bodies of functions and parameter blocks, and
    `calledBody` reads a body again with a call's arguments, in the folder of the call: only one that does something to a file, itself or through another it
    calls (`doesFile`), on a budget of its own (`BODIES_TEXT`). What the body sets lasts, but for the names it keeps to itself: a Bash function's `local` ones (`keepNames`:
    `local d=$1` in one called with the folder made a later, harmless `$d` refused), a PowerShell one's. `putVar` holds a PowerShell list as the
    values of its name, whatever set it. After a `cd` to a loop's value the folder the command stands in is a MARK (`hereText`, `ctx.cwds`): `$PWD`, a
    listing without a path and a relative `cd` start from each. The tracker's names have no case, Bash's do: `bashSpelled`
    renames the second spelling of a name before the text is read (`D` beside `d`: `D__1`), so each keeps its own value; a name the shell sets itself
    (HOME, PWD…) keeps its own, and a text that names PowerShell is left as it is. (Until the verdict pass the two held each other's values, under two
    bounds: a removal of one refused for the other, and out of memory on a chain. **Telling two things apart where they come in beats a
    union that needs bounds.**)
  - **A listing is a value** (`MARK`, `markOf`): its items — each with the filters it went through (`cuts`) — stand in a text as one mark,
    which a variable, a loop, a substitution or a ( … ) hands on as any text. `listedItems` (shell-reach.js) walks the pipe back to the command
    that lists: grep's, `Where-Object`'s and `Select-Object`'s filters are EVALUATED on the item (2 goes on, 1 the text does not say, 0
    does not); a count (head, -First) may keep any of them; what changes the text (`cut`, `awk`) leaves "some name of those". `dirname` / `basename` work on each
    item. The bare names `ls` prints are no path from here (`l.bare`), and an item no longer whole is judged as a file, never as the folder
    (`isFiltered`): `ls .specs | xargs -I{} … backup/{}` was refused for both. A search's set of characters, a word boundary or more
    alternatives than `RE_TEXTS` is a MAYBE (a class by its name, `RE_CLASS`, had been read as "never").
  - **What a condition chooses** (shell-values.js, the sections "What a condition chooses", "What is known of the items where a command runs" and
    "The way a script runs") — ONE rule, for Bash and PowerShell, for `if`, `case`, `[[ ]]`, `&&` / `||`, a loop's condition and the end of a pipe: a condition
    that names an item — a loop's, an argument, a name that comes from one (`noteKin`, `ctx.kin`) or that holds what a command said of one (`ctx.outs`,
    `$?`) — says something of it, and that is a pair: where the condition holds, where it does not (`asks`).
    - *A question the text does not answer* is OPEN on both sides: above `.specs/` it says nothing, inside it counts (Judge). It lasts past its `fi` or its
      list, whatever way is taken: a name set there may say which item it was. What a substitution asks is open in the text too (`n=$(grep -c x "$f")`); what
      a process of its own asks — a ( … ), a `{ … }` behind a pipe — only by how that went (`shut`).
    - *A test of one operand on the item itself* (`says`): `-f` a file | a folder, `-d` a folder | a file, `-x` what may run | a file, `-L` / `-h` / `-z` some |
      nothing, any other nothing | some (a state file is there, is read and is not empty; it is no link). What is known is two levels, one for a file and one for a
      folder — it is, it may be, it is not —, in bits such that two things known are their bits together and what two ways have in common the bits of both: a file that is
      "a folder" or "empty" is at most a maybe (one bit each, `[ -f "$f" ] && [ -s "$f" ] || rm "$f"` was refused).
    - *What asks nothing about the item* leaves it whole: a test of another name, how many a list has, a command whose result says nothing of it
      (`RE_NO_QUESTION`), a counter (`n=$((n+1))`), `if cp …`, `|| exit` / `|| echo` (`RE_LEAVES`), a file command before `||`.
    - *How long it holds: the way the script runs* (`noteFlow`, before each command is read). A state is what is known of each item where a command runs
      (bits, by the item's place); null, nothing runs there. Each list keeps two — where it went well so far, where it did not —, `&&` goes on with the one and
      `||` with the other, and where two ways meet (the end of a list, `fi`) only what BOTH know is left (`meet`; OPEN stays if either has it). So `continue`, `exit`
      and `return` need no rule: their way is null, and the other's knowledge is what is left. Frames (`ctx.flow`): the text, an `if`, a loop, a `case` (each pattern
      begins as the `case` did: `seg.pattern`), a { … } or ( … ) (`seg.scope`) — a function's definition runs nothing. A command that does not ask does not
      fail either (`weak`). `continue` leaves only a loop of its own process. Values are never edited in place: a place keeps what stood there (`base`) and a
      text for each thing known of it (`putKnown`); a value set anew since is another place (`isKnown`).
    - *`[[ … ]]` is ONE command* whose sides the lexer gives as commands (it splits at `&&`, `||` and a parenthesis): a frame of its own (`test`), where `&&` binds
      before `||` (`nextStep`, `alt`) as it does not in a list, a `( … )` is no process, and a `!` before it turns the whole. Each side is asked as a `[ … ]` is (`fl.mid`);
      what follows a group with no operator goes on with it (`fl.tail`: the `]]`, the rest of a pattern such as `\.(a|b)$`).
    - *A substitution's commands run where the command that holds them stands* — `[ -L "$f" ] && continue; n=$(wc -l < "$f")` —, and the lexer gives them
      BEFORE it: at the first of them the holder takes its turn (`turn`), each level on a flow of its own (`flowOf`), and is not turned again when its own segment comes. PowerShell's `$( … )` the same.
    - *PowerShell* (`psFlow`): what is known lasts, but in a `catch` — it runs for some of the items its `try` named, to its end — and in the block behind a
      count kept in the loop (`$i++`, `ctx.counts`). One side of an `-and` / `-or` is read as a condition of its own.
    - *Where the condition ends* (`inTest`): at its own `then` / `do`, where PowerShell's block opens — and never at one a substitution in it runs (the lexer
      gives a substitution's commands before the command that holds them).
    - *The order in approval.js*: `noteFlow`, then what the command asks (`noteTested`), then its operations (`noteWhole`). What it asks stands in the result of
      its frame (`f.res`), so it holds from the NEXT command on: the command that is itself the condition works on the items as they were. cmd.exe's `if … del …` is one
      command, so there it holds at once.
    - *What it costs*: each choice is charged as eight characters of text (`shellWork`), what is known of one value is worked out once, and the names of a `try` are
      read once however many `catch`es or outer `try`s follow. A choice made again is not added again (`choose`'s `cut`): without that a name tested 130 times ran out of
      `MARK_CUTS` and the removal behind it was let through.
    The first design knew a list of condition forms: the first verdict pass found everyday loops refused in four classes beside it (**ask what the shell asks,
    not how it is spelled**). The second marked the items for good: the second pass found it wrong both ways — a `-f` in an `if` still held after the `fi`, the
    `else` was read as the `then`. The third turned one mark round at each `else`: a question asked under it left the mark behind (11 of 1,476 random loops inside
    `.specs/`). The fourth, this one, is the ordinary way to read a program, and its answers were right at once. **When a patch of a rule needs a patch, look for the
    known form of the problem.**
  - **Git's own pathspecs** (`gitSpec`): `git ls-files` with magic — exclusion, top, glob, literal, icase, a folder alone — as a filter on its items,
    equal to the real git on 2,500 random lists; a word of magic it does not know excludes or takes a MAYBE.
  - **Judge** — `noteReach` records each operation's target: one that names `.specs/` or `.guardian/` goes through `shellOpActions`, so the
    accepts are the older ones; a wildcard's and a listing's items wait for the project (`reachTakes`), compared by name with the state the
    project HAS (`stateOf`: roadmap.json, each feature's .state.json and observed log, dev-guardian's launcher and baseline where its check is set, the folders holding them).
    A MAYBE counts only where the listing starts in `.specs/` itself: in the project's root a filter the text does not decide says nothing —
    it is what a clean-up looks like. No disk read where no state file's name can fit (`mayName`).
  - **Its bounds are its own** (`ownBounds`: `REACH_TEXTS`, `REACH_WORK`, a project's `REACH_STEPS`; `MARK_ITEMS` / `MARK_CUTS` / `MARKS_HELD`,
    `LISTS_DEEP`, `PRINTS_DEEP`, `ITEMS_DEEP`, `BLOCKS_DEEP`, `ITEMS_STEPS` (stages walked in one command), `RE_TEXTS` (a pattern's alternatives, twice for each optional character) / `RE_LONG`,
    `RENAMED_TEXT`, `KIN` / `CHOSEN`, `ARGS_HELD` / `ARGS_TEXT`, `FNS_MAX`, `CALLS_DEEP` (a function called in a function: no nested script,
    so `APPROVAL_SHELL_DEPTH` does not count it; one that calls itself is read `CALLS_AGAIN` times),
    `BODIES_TEXT`; and nesting past the lexer's own depth, `segs.tooDeep`): what it spends is never taken from the folders' reading. Past one (`W.reachOver`) the command is too long to read
    (`tooLongExpanded("paths")`) — only where it names the spec state at all. Each was found by timing hostile shapes on both versions at 4, 16
    and 64 K, not by the suite: listings in one another read again at each level (7 s at 4 K; open ones filled the stack), a listing filtered from
    itself doubling its items, a substitution read several times a level, two spellings of a name each holding the other (out of memory:
    **whatever feeds two values into each other needs a bound of its own**). **And compare the TIME of each real command, not its answer
    alone:** a read-only `find` was recorded as a folder that may go, and its folders walked for projects: 4 ms → 7 s, past the deadline,
    an ask, on two commands of 196,718 (a `find` counts with a delete of its own now: `f.deletes` — 1.52 did the same beside a remover).
  - **Held against the real shells.** 13,658 random commands (Bash 5.2 and PowerShell 7 in containers, each run for real on a throwaway project):
    4,827 changed the state; 1.52 missed 2,864 of them, this reading 16 — each in the limits below —, and it is never quieter than 1.52 on them.
    196,718 commands of real sessions at deny: 16 answers changed — 13 real writes to a .state.json or roadmap.json, 3 where a variable hands a
    removal's text to a script (1.52 refused the same text written there) —, none a thrown error, the whole in four fifths of 1.52's time. Repeat both after a change here (the generators are not in the repository: a list of verbs × ways to name × listings × filters).
    The random generators only reach what their author thought of: the three reviews wrote some 290 commands by hand and found 17 classes
    the 13,658 had not. Then the mutation pass: **each living mutant was run over every command list of the round, and where nothing told it
    apart a command was written for it** — that found five classes more and three false refusals the reviews had missed
    (mcp/tests/fixtures/state-reach.json holds all of them, with what must say nothing beside them). **And a verdict pass by a reader who had seen none
    of it** found four classes of everyday commands refused that 5,139 listed and 13,658 random ones had not shown — a condition in a
    Bash loop, one on an item's property in PowerShell, git's exclusions, two names that differ in case —: the batteries had been written to find what passes, and
    what is refused wrongly needs a battery of its own (a clean-up loop × each way to choose). The fix went to a second reader who had not seen the
    code either: some 1,000 commands written by hand and 7,000 random ones, and five classes more, in both directions, all in the section the fix had
    added. **A fix that adds a mechanism is new code: it needs the fresh reader again, not the old list again.** A cost battery of the new shapes alone
    (each repeated to 64 KB) then found two quadratic costs and one thrown error that no list of commands had. And the oracle that settled it: 21,500 random
    loops whose body chooses (`if` / `elif` / `else`, lists, groups, `case`, functions, `catch`), each run for real in Bash 5.2 or PowerShell 7 — every one that
    changed the state from inside `.specs/` is refused, and from above it every one but those whose question the text does not answer.
    **Then the mutants again, on the new section**: 138 of 256 lived on the fixture. Each was run over the round's 20,650 listed commands, and where none told it
    apart a command was looked for. Some thirty conditions changed no answer and are gone; the rest have their rows — and one mutant showed a real hole no reader
    and no random loop had: a removal in a substitution was judged by what was known BEFORE its line, wrong both ways (the generators put nothing in a `$( … )`; 16,000
    loops that do, run for real, agree now). Two of the conditions taken out had to come back: one kept only a COST bounded (the cut made again, above), the other
    only a row of the fixture knew. **A condition without effect on every list is dead code only once the fixture, the batteries AND long repeats of it say so.**
    And one check needs no oracle: the same loop laid out on one line and on several must get the same answer.
    **The last 18 living mutants were worth more than the 120 before them.** A command written by hand for each showed five classes no list had: the second side of a
    `[[ a && b ]]` (an everyday clean-up refused — and, read flat, a removal let through), a removal in a PowerShell `$( … )` behind a `catch`, a function that calls
    another or that names a file of the folder it is called in, and two ways that meet (above). 14,000 more loops with those shapes, run for real, then found that `[[ ]]` has a precedence of its own. A generator finds
    what its templates hold: **when a class turns up by hand, put it in the generator before fixing it.** 51,500 loops in all; what still passes inside `.specs/` is a name
    set again in a branch (a stated limit). Of 260 mutants in the end seven live, each looked at: two guard a cost (quadratic without them), three are the same
    program written otherwise, two defend against text the lexer should never give.
  - **What it leaves out, by class:** a list that goes through a file; inline scripts (as everywhere); a program it does not know
    given such a path (the older `specs-arg` ask covers a path it names); the string methods of a value and a property read on plain text; a
    listing another program rewrites (`sed` but for the folder of an item, `awk`) into names; above `.specs/`, files chosen by a condition the text does not decide — in the
    loop, by their content, by git's status or attributes, by a pattern's undecided part or (PowerShell) by size or date (asked about where no check looks after the call:
    The third reading, below); cmd.exe's delayed variables; a shell on another machine; a link to
    `.specs/` under another name; `git mv` of a listing, of `.` or of a wildcard; Bash names reached by another name (`${!n}`, `declare -n`), associative
    arrays and fields split by `IFS=`. Refused though harmless: a clean-up that leaves `.specs/` out by
    find's or PowerShell's exclusion (1.52's reading has none; git's is read); a loop whose removal hangs on a program's own verdict
    (`node check.js "$f" && rm "$f"`: to the reading any program before `&&` may be a step of the work); an item chosen before a loop and asked about in it; in `.specs/` itself, a loop whose condition takes the documents alone;
    a relative removal or rename from inside a feature's folder, as its whole path is; a converter or an in-place edit over everything git
    tracks (it does write the state).
- **The third reading (1.57) — engine/shell-more.js.** What 1.53 stated as its limits, read the same way and held the same way: after the two above, on a
  state of its own (`W.third`; `byMore(ctx)` asks whether this is the one), and only where the text has a shape neither of them reads (`moreShapes`, one pass of each
  pattern) or a path that climbs past its drive (`W.climbed`). It adds to the union: it takes nothing away from the two before it.
  - **When:** made once (`W.next`, `moreFolders`), after those two have judged every project of the call and every one found below the folders they name, and refused none: the hook's two parts, `opts.part` "older" then
    "more" (`readingsOf`). No project, no time and no budget of theirs is spent on it; where it runs out of its own, what they said stands.
  - **The two before it are 1.56's, line by line (review 2).** They run through the same functions, so a changed line of shell-*.js is one of three things: behind `byMore(ctx)` / `W.more`; a record only this reading, or
    the background's question, takes up (`aside`, `muted`, `prints`, `climbed`, `walked`); or an operation put BEHIND the parent's (`o.unix`, which `segOps` takes out of their folders). Four answers had got weaker through a line all
    three share — the format a file finder prints in, a listing's key that left out the folders a loop goes to, a budget two readings drew on, a climb past the drive's root — and no row of this reading's could see it. **An
    edit there asks first which readings reach the line**, and is checked by the parent's engine and this one side by side: their two readings compared entry by entry over the corpora, not by the verdicts alone.
  - **What it reads:** an expansion's operator, on each value a name holds, on a listing's items and on a script's own arguments (`opRefs`, `opArguments`: tokens and a matcher of its own, never a
    regex built of the text); the folder of an item (`up`: `dirname`, find's own format — with the text behind it —, Split-Path, the members that are the folder above, a `sed` that cuts the last name) with
    the filters after it, each asked of the folder it stands behind (`upCuts`: pairs, how many folders up follow the filter; a test of that folder written in a branch is not one: the folder stays); a value printed and read again, the item still known (`heldText`); what a function, a
    held block, several commands in a substitution or a block an assignment takes its value from print (`givenBy`: the commands in their order on a copy of the state; `goesOut` — never one sent to nothing,
    `seg.muted`); Bash's other spellings of a function's body and of a loop over the arguments (`bashForms`); PowerShell's other ways to run a block or a method for each item (`callForms`); a held block where it is
    called, with what its names hold there; an argument's default, and some of the arguments; what `xargs` hands on behind operands of the command's own, and the files a git command names; names apart by case where the text names PowerShell; scripts `NESTED` deep (8; the two before it stop at `APPROVAL_SHELL_DEPTH`); a `cd` to a folder a listing gives; and the
    program a word stands for (`heldProgram`) where a switch comes right behind it — the two before it take any `-word` there for an operator of PowerShell's: `RE_PS_OPERATOR` is the language's own list —, behind its
    dot operator, or handed back by a command's look-up.
  - **A name set again in a branch** (`noteBranch`): where the branch ends the name may hold what it held before, or what any side left. Which command a side begins and ends with is the whole question, and each of these was
    wrong once: a name given what a statement's blocks print is set where the STATEMENT ends (`givesName`, `open.given`: the blocks still see the old value); a list's side is as long as the group behind it (the
    record stands where the command before the operator does); an assignment in front of a command is that command's alone (`k: "one"`); what one command of a list set may stay where the next does not run (`t.sets`); a side that ends in a plain `exit` hands nothing on (`endsHere`, `r.out`) — only where that
    ends the script itself: no pipe, no list, no subshell, no function. `note(words)` runs before a pipeline's or a group's own state is entered, or its `else` is noted there.
  - **A text cut off what a wildcard gave** (`cutOff`: a loop over the archives, the folder of each) is a condition, not a bare wildcard: the name with the cut text must be on the disk (`.disk`: asked late, after
    the names that need no disk). A text cut once goes on under a name of its own with its `kin`, so that a second cut still knows it for a wildcard's (review 2: an ordinary loop over archives was refused at the second).
  - **What 1.51's list still had** (loops after a `cd`, joined values, a remover in a variable, PowerShell's left sides, `+=` on texts) was already read by 1.53: 52 commands of those classes run for
    real, two let through — both the switch right behind the held program, above. Found by running the old list, not by reading the code.
  - **A project below the folder a listing starts in** (`reachStarts`, `wholeProjects`): looked for at most `NEAR_DEEP` folders down and only where the listing may name its state. A word of no known text starts no
    walk (`l.nowhere`). `NEAR_READS` (512) is for EVERY question to the disk: a folder read is one, a look at whether a subfolder holds a project an eighth — review 1b counted some 30,000 looks behind the reads
    alone. A root one of the two before it walked is not walked again under another spelling (`W.walked`). `removedFolders` reads the text alone, as before.
  - **One budget** (`W.shared`, `REACH_STEPS`) for the whole decision: the third reading's questions, and any of a project that only the walk above found, are paid from it; the two before it keep a budget per project, as
    before 1.57, and are never asked again on what this one left. The same listing taken the same way twice, in the same folders, is one entry (`alikeKey(true)`, `W.ins`: the key says the folders a loop goes to). A copy of a name's record in a branch, a segment read for what it prints and an operator's passes are charged to `shellWork` BEFORE they run.
    **Past any of these bounds, and past the folders whose files the disk is asked for (`WHOLE_FOLDERS`: there the two before it refuse a command that may, as they always did), this reading says nothing of its own:
    undecided, never a refusal** — what the two before it say stands. One exception: scripts nested past `NESTED` in a command that names the spec
    state are refused as too long (`W.deep`) — there the two before it read nothing at all, and nobody writes such a command by hand.
  - **Undecided, above `.specs/`:** a filter the text does not decide takes the state's own files alone, and the after-check puts those back — in a call that has ended. Where nothing looks after the call it asks
    (`approvalActions.background`, at both levels): a background call, Monitor, and a clean-up the command itself leaves running (`seg.aside`, `e.aside` → `maybe` 2: the list before a single `&`, a job's block, a
    launcher that detaches). Never in the foreground, where it is what a clean-up looks like; never for a file nothing guards (`keep`). Where the third reading read all of the command (`W.told`) its undecided
    items alone count: the second marks an item undecided that the third can tell. A content search that leaves the spec folder out by its own option, named literally and never taken back by a later one, is not
    asked about (`leavesSpecs`, `leftOut`; a pattern that says where it starts counts in the project's folder alone). Asked about though harmless: the same exclusion made by a later stage of the pipe, a `[[ … ]]` or a
    `case` in the loop, or the side of an `-and` the text decides.
  - **A path that climbs past its drive** is at the drive's root (`fsPosix`, `fsJoin`, `cdUnder` — this reading's alone; the two before it, and git's own, keep `gitPosix`): it lost the drive and named nothing. One climb past the
    root says as much as a thousand, so this reading keeps no more of them than three times the depth it started at. The two before it still write each one out, for every path after it, as in 1.56: some thousands
    in one command reach the hook's deadline there (asked) — older, left as it was with the rest of those two.
  - **PowerShell's short names of the system's programs** (`PS_UNIX`: a remover, a mover, a copier with switches bundled as Unix does): on Linux and macOS they are the system's own. The same words are read as that program's too —
    added to the cmdlet's reading, its wildcards as Bash opens them.
  - **What it leaves out, by class.** Let through: a cut whose count is worked out (arithmetic, a name, a length); the operators that quote or describe a value; a name whose text is
    rewritten, joined or cut by a program or a method but for its folder and its last name; a search by content whose result's FOLDER is taken; what a file finder runs with operands beside
    its placeholder; xargs with no command, or with its list from a file the command does not write; a program looked up by a variable no text gives; an item's own folder object held in a name, objects grouped, a value chosen by PowerShell 7's
    ternary; the name kept by a resolved alias' own member; a job known to be one only by a word behind its block; a launcher's argument list, for an undecided clean-up; a `%` block's or a remote block's output where a
    group, a function or a name holds it; the classes 1.53's list keeps. A name's value is still a text: what a program computes is out of sight. Refused though harmless: a value tested before its use (the branch that would
    have removed the project is not taken: the test is not read); a side that ends in `return`, `throw`, `break` or `continue`, or in an `exit` inside a function or a group (its values are taken to flow on); a name
    unset before its default is read, or not exported to the child shell that reads it; a PowerShell function's parameter or variable that shares an outer name; a branch that always runs, read as one that may not (both
    sides of a list that each set the name); the first folder cut off a loop's path where it has no such file.
  - Held by 10-guards-state-more.js and its fixture, each row run for real in a container, both ways.
- **What a command carries .specs/ by (1.58) — engine/shell-carried.js.** The three readings follow a value where they can say its text. This asks only where they can't: the command names `.specs/` (or dev-guardian's
  folder), hands that text to a name, a table, a file or a function, and a step that removes, moves or writes takes what came of it, with no text of its own. Nothing is refused for it: it asks, at both levels (`carried`, in
  `APPROVAL_ASK_WHYS`), and only where nothing else is said of the command.
  - **What carries it** (`noteCarried`, each simple command before its operations are read): `ctx.carry`, a name → the path that was named. Bash's setters, an associative array's elements, `read` / `mapfile`, a loop's name; PowerShell's
    assignments, hash tables, a list's own adders; a file the command writes such a text to and reads again (`W.files`: a file outlives the child shell that writes it, a name does not — `shellStateCopy` copies `carry`); what a
    pipe, a here-string or a file feeds a function of the command's own that takes it as names and does something to a file that is not its own log (`calledFile`, `RE_FED`, `RE_OWN_FILE`); what a here-string or a document gives xargs; a remover's
    `$(cat list)`; Bash's `IFS`. A name given a value anew holds that alone. A table is followed by its entries (`W.members`): one written out that holds another path is not asked about; one set by a name no text gives opens the whole table.
  - **Only a program that prints names hands one on** (`NAMERS`): what a reader says of a document is not a path. A count of it hands on nothing, nor does a filter for a word a printed text does not hold (`keptWord`), a
    statement sent to a file, a block that is only timed, or a held block (read where it is called). What `find` is told to leave out (`RE_LEFT_OUT`) and a list `grep -v` drops are not handed on either. A file a
    program reads, where a word before the one taken for the program may be the program itself (a substitution's, a name's: `"$(echo cat)" f`, `$x f` — `programAt` steps over them), is read from that word on (review 3's verdict).
  - **A name below another folder is there, not here** (`elsewhere`): `"$T/$d"` with `T=$(mktemp -d)` copies `.specs` to a temp folder and removes the copy. Skipped where no text gives the folder AND neither its name nor what gave it its value says
    it may be this one (`RE_HERE`: pwd, root, repo, project, toplevel…).
  - **Where it counts** (`notePath`, `isLoose`): the operation's word got no text from the readings; the carried path is the project's own (a path written from its drive or root: by its text); what stands before the name may lead to `.specs/`; and
    for a file written or copied by its name, what is known of its END may be a state file's (`mayEnd`) — a report named by a date below `.execution/` is not asked about, nor is a Bash name with an ending of its own (`$b.html`).
  - **Read since 1.58, so refused, not asked about:** a climb from a file finder's own placeholder (`climbs`), extended globs where the text turns them on (`asGlob`; a negated group that names `.specs` alone in its part of the path keeps it, and stays as it is; GLOBIGNORE the same, `takesDots`), a wildcard once a shell option lets it take dot names (`W.dotted`; both in
    the third reading, so the disk says what is there), text PowerShell makes a script of (`RE_PS_MADE`), git in a list's element or a table's member (`part`, `held`: only where the command GIVES git by a value — quoted, an operand, in a list, `ctx.gitListed` —, never because a `git status` stands elsewhere: `& $dn.Source clean` is dotnet's; what stands
    behind it is then read as git's own words, so a branch switch stays a branch switch), the file git's own options write (`gitOutputs`: `--output`, `archive -o`,
    `bundle create`), a path cast to a .NET writer and a file class held in a variable (`RE_NET_CAST`, `RE_NET_HELD`), the file Windows' `sort /o` / `/output` writes (review 4: any `sort` but
    PowerShell's, which is Sort-Object — there `sort.exe` only; review 5, measured on the real sort.exe: any prefix of `/output` in any case, `/ou`, `/OUT` — it refuses `/o:file` and `-o` —, and `//o`,
    which Git Bash's MSYS hands it as `/o`; in PowerShell a path to it too, `C:\Windows\System32\sort`, run as the program; in Bash any `sort` — GNU's on Git Bash's own PATH, whose `/o` is a file it reads,
    but which one runs is the PATH's to say (review 6: `PATH=/c/Windows/System32:$PATH`, `hash -p …/sort.exe sort`, SysWOW64, `MSYS_NO_PATHCONV=1` each write on 5.3;
    review 5's narrowing to a word that names Windows' sort let them all through) — a cautious union, as is GNU's `-o` read for PowerShell's `sort.exe`; a path to
    GNU's own sort (`/usr/bin/sort`, `/bin/sort`) is GNU's). A Start-Process comma list
    spaced after its commas (`-ArgumentList '/o', '.specs\roadmap.json', 'x.json'`) is one value (review 5: it was cut at the first word). Review 6: in PowerShell
    sort.exe's `( … )` / `@( … )` values are read as xcopy's are (`RE_PS_INLINE` takes `sort`), a switch held in a value counts as one (`$o='/o'; sort.exe $o …` —
    any `$` word there, a cautious union), and an item keeps no comma of its list (`.specs\roadmap.json, x.json`); `startProcessLine` reads a value glued to its
    parameter (`-FilePath:sort.exe`, `-ArgumentList:'…'`), a list that goes on after a newline or in a `( … )` item (the next simple commands, four at most),
    `-WorkingDirectory` (the line it gives starts `cd /d "<folder>" &`, which the cmd reading follows), and the files Start-Process itself writes, whatever it
    starts: `-RedirectStandardOutput` / `-RSO` and `-RedirectStandardError` / `-RSE` (a `>` / `2>` on that line). Not followed (limits): `[Diagnostics.Process]::Start`,
    a program's path computed (`(gcm sort.exe).Source`). And asked about: `init` with a guard's setting the text does not give (`GUARD_SETTINGS` in approval.js).
  - **Questions no longer asked** — each an accept, so each rests on a closed list, and anything off it keeps the question. Two review rounds found nineteen ways through the first versions: a list of the words it knew, then a grammar over the
    guard's own lexer. What holds now:
    - **A PowerShell command that only reads: `onlyReads`, engine/ps-reads.js — a parser of its own.** It takes the WHOLE text, from the first character to the last, as a small part of the language: cmdlets that list, read, filter, format or print,
      their parameters by name, a closed list of types, static members and text methods, simple assignments, `if` / `foreach` / `for` / `while`, strings, git's reading subcommands with their words written out. A character no rule takes is a no, so it
      refuses a great deal that only reads (here-strings, functions, a backtick, a value among git's words): the fixture's `asked` rows. **Never read it through shell-lex.js** — that one leaves what it splits otherwise than
      PowerShell does, harmless where a step is looked for, a hole where every step must be known.
    - **Its proof is PowerShell's own parser:** `node scripts/ps-reads-check.js` puts the fixture's commands together wrong, millions of times, and has PowerShell 5.1 and 7 judge every one the reader takes. Run it after ANY change there; the suite runs
      a small, fixed part. It proves how a text is SPLIT, not that a name on a list only reads: to add one, ask what it does with a block, a file object, a value held in a variable, and what program has that name on Linux (`sort -o`).
    - **`git` held whole in a Bash name** set once, with `add`, `commit`, or a read whose words are written out (`heldGit`): only where nothing in the text may give the name, or `git`, another meaning (`RE_MOVES`: the shell's own commands that do, as words
      anywhere, a message's included — asked about then, as before; `RE_MOVES_BY_OPTION`: `printf` whose first word is no format written out, `wait` with any word, `set` with more than -e, -u, -x). And a property behind the list (review 3: `printf -vG` went
      past a list that knew `printf -v`): with quotes and backslashes taken out, the name stands bare — not behind a `$` — once, where it is set. Whatever else gives it a value has to say it (`read G`, `compgen -V G`, `-vG`). PowerShell has no such accept.
    - **The CLI held in a name** (`heldCli`): the text is read again with the CLI in its place, so an approval behind it is refused at `deny` as the plain one is. Where none shows, the question stays (a first version took it back where every use looked
      plain, and the path travelled by `$_`, a `tee`, a substitution).
    - A file check (`onlyChecks`); a PowerShell value with an operator behind it, which runs nothing (`RE_PS_OPERATOR`).
    - **What a command only leaves out: `withoutLeftOut`, engine/left-out.js.** A negated test of `find` (`-not -path './.specs/*'`, a `-prune -o` at the head), a `grep -v .specs` between `find` and xargs, a Where-Object step with such a
      test: each only takes items away. Two things have to hold, and the second is the guard's own answer: (1) from the text alone, what is listed has a name written out that nothing of the state has (`find -name '*.log'`, `gci -Filter *.log`:
      `otherName` — not `*.md`, `*.json`, `*.jso`, the folders' own names, nor what else the engine and dev-guardian write there: `*.lock`, `*.html`, `*.csv`, `*.yml`, `*.db` and its `-shm` / `-wal`, `*.sarif`, and their 8.3 endings `*.loc`, `*.yam`, `*.sar`, `*.db-` (review 3's verdict; review 4: `-Filter` matches a short name too —
      `*.db-` no reading reaches today, since `RE_PARAM` reads no `-` in a `-Filter`'s value and the whole is refused, which its mutant showing no change confirms; the word holds the day one is read —;
      a write's `.tmp` is no record: taken away, the write fails and leaves the record as it was); or `.DS_Store`, `Thumbs.db`, `desktop.ini`), and what is done to each item is on a closed list that touches that item alone (`itemsAlone`: a reader, `rm` without -r, `gzip`,
      `touch`, `chmod`, `dos2unix`, `sed`'s `s` alone; `Remove-Item` without -Recurse, or that inside a `ForEach-Object`) — so whatever the test says, no file of the state stands behind it; (2) the same command without the test, which does all this one
      does and more, is let through (`opts.less`; the engine's own call, and the hook's `judge`, where the first answer stands until the second is in). **Never (2) alone** (review 3): a command is let through too where the guard can't read
      what it does, and the name of the state in the test was all that made it ask — `find src -name specs | grep -v specs | xargs git clean -fdx`, a `ForEach-Object` that writes with a .NET method, `command eval 'find() { … }'`. Nor anything
      that may give `find`, `grep`, `Where-Object` another meaning (`MOVES`, `HEADS`, `RE_PS_MOVES`, and `psPlain`'s no). **Never turn it into "the test keeps .specs safe":** `find . -not -path './.specs/*' -delete` stays refused.
    - **Which word is a test must be known for sure,** so it too reads by a subset of its own: a Bash text whole, a PowerShell one up to the step; a spelling it does not take leaves the command as it was (the fixture's `kept` texts). **Its proof is the
      shell:** `node scripts/left-out-check.js` puts commands together at random, runs each and the one without for real, with a `rm`, a `sed` and a `Remove-Item` that only print what they are given: no file of the state may be among it, and
      what the first does has to be among what the second does. Run it after ANY change there. It found what reading did not: a `-n` or `-c` of a grep between (it goes by place or by how many), `-exec … {} +` piped on, `-print0` with no `-0`
      behind it, a PowerShell line that starts with `|`.
    - **A text read as its shell reads it (review 3) — `psPlain` (ps-reads.js) and `bashPlain` (engine/bash-plain.js).** Where shell-lex.js splits a text otherwise than the shell does, the shell may run an approval the lexer took for data. Each
      gives the text again as its shell takes it, and shellCommandWords lexes that FIRST, then the text as it is (`anew`: each reading from the state the command starts in — shellApprovalActions puts it back; what both find, once): a reading added,
      none taken away, so where one of them is wrong the other's answer still stands, and every pass, nested scripts included, has both. PowerShell: typographic quotes and dashes, a lone CR, `<#` / `#` / `@'` glued to a word, a string's `$( )`
      ended by counting its parentheses, `$$(`, `${…}`, `--%` however spelled; and (review 6, `psVersions`) what one PowerShell decodes and the other does not, each a
      text of its own: the lexer reads 7's escapes, 5.1 knows no `` `e `` (`node "cli\d`ev-spec.js"` runs the CLI there) and 7 alone decodes `` `u{…} ``; and a dot-source
      of a program read as `&` (`. xcopy …`, `. sort.exe /o …`: the lexer keeps the `.` as the program). Cost: a text of many `. x` is read twice (72,000 characters,
      1.3 s → 2.5 s), and the glued readings run on each version that may differ (four versions at most). Bash: a list `x=( … )` with what no list takes, after which Bash goes on with the NEXT line (the text is cut into the parts it runs; inside a `$( )` too); a sum
      `(( ))` / `$(( ))` / Bash's older `$[ ]` (review 3's verdict), where `#`, `<<` and `>` open nothing, gone through, not over (a `$( )` in it runs; each place blanked once, a sum in a sum lying within it: 190 of them around 60,000
      characters cost 2.9 s and a gigabyte before), and a `$((` that is none, a text read up to its `)`; in `${ … }`: a `{`, a quote that holds a `}` (written `_`s: the lexer counts braces
      only), a `<(` / `>(`, which runs (written `$(`, which the lexer follows there), a brace of a command in a substitution in it; `$$` before a brace; a CR, an NBSP or another blank Bash takes for a letter, a backslash before a CR; a
      name's `[ … ]`, one word; a `case` in a substitution, whose pattern's `)` closes no `$(` (written `;`); back-ticks, walked, and `\``, a substitution in them; here-document bodies with a substitution; and Bash 5.3's `${ cmd; }` /
      `${| cmd; }`, which RUN what is in them (Git for Windows ships 5.3) — a second reading, for an older Bash has no such word, and a third where one stands in double quotes: 5.3 reads the quotes in it in a way of its own
      (its `'` written `_`). **Their proof is the shells:** `node scripts/shell-lex-check.js` makes texts at random around one approval and has the shell say whether it runs it (PowerShell's parser; Bash runs the text with a `node`
      in its PATH that only says it was called — use a container, and one with Bash 5.3 too), then wants the guard not silent on any of those; `--nest 2` puts each construct of a list inside each other one, around texts a
      misread line hides — at random, one seldom lands inside another (one text in 180,000 found `<(` in `${ … }`; the nested texts, 210 of 50,000). Every class above is one they found on 1.57's lexer, each shown failing there first. It found one more, of another kind: a command whose words `$(echo …)` prints (`spokenIn`, shell-carried.js — asked about: an
      approval's `unparsed`, a path of `.specs/` `carried`). `saysItself` looks past what may come to nothing (`$x`, `""`, `$@`, `"$1"`, `$*`), a wrapper and its options and their values (`nice -n 1`, `timeout -s KILL 5`, `exec -a x`), and reads
      what a here-string or here-document gives it to print; an element of a list (`x=( $(ls .specs) )`) is a value (review 3's verdict: it had asked about those) — a command's word only where the list's
      name runs after it (review 4: `"${x[@]}"`, `eval "${x[*]}"`; `runNames` / `lastRuns`, one pass a reading — and the lexer's `groupOf` ends where a statement ended at the list's level or below, so
      `x=( … ); ( $(…) )` is a subshell, not an element); and a substitution in `"…"` alone is ONE word (`seg.substBare`: the words with one outside double quotes), a program's or a script's name, never its
      arguments — `node "$(cygpath -w "$TEMP/x.mjs")"` runs a script as `node "$TEMP/x.mjs"` does (the real commands found it: six of them had become questions) — but only where it is the command's one
      substitution, of one command, and nothing feeds the command a text (review 4: `"$(echo node)" $(echo cli/… approve …)`, `"$(echo bash)" -c "$(…)"`, `"$(echo bash)" <<< "…"` hand the quoted program its
      words; the first narrowing let them through), or, for what the command hands on (`noteCarried`'s `forState`), behind a script runner where no substitution stands outside `"…"`; never after an option
      (`node -e "$(cat f)"`). A program that reads a text as code — eval, a shell given -c, a shell or `.` / source fed a text or a `<( … )` — runs what its substitutions print, quoted or not (`rereads`).
      `spokenIn` takes too what a name holds that a substitution gave, where the name runs after it (`x=$(echo node cli …); $x`, `eval "$x"`) — or (review 5, `runsLater`) where the name is read at all after it
      (`$x`, `${x…}`, `${!x}`, a word `x` or `…=x`, in a word, a here-string or a here-document) and, after it too, a command's program word holds a `$` or is eval, source, `.`, a shell or a function the text
      defines: the value may run there under another name, in ways no list closes (`y=$x; $y`, `declare -n r=x`, `printf -v`, `read … <<< "$x"`, `set -- $x; "$@"`, `${!n}`, `for c in "$x"`, `: ${y:=$x}`). And
      `rereads` takes a function the text defines given a substitution (`f() { "$@"; }; f $(…)`), a substitution right after any program's `-c` / `--command` (flock, script, su), and a command whose `|` feeds a
      shell reading its standard input (`echo "$(…)" | sh`). Not followed (limits): a language of the program's own (awk's `system()`, `trap`'s text, `mapfile` then a run), `xargs -I{} sh -c {}`.
      `approvalUnparsed`'s `named` reads the lexed words (a decoded
      `$'…\x2d…'`, a glob) and what a here-string or a here-document feeds a command: the name written out — never a glob there, nor its words joined (a script's `/**` or `*` is no CLI: that made three real
      commands questions) — but a glob where what the text prints is run (`$(cat <<< "node cli/dev-sp?c.js approve …")`), and a glob that may stand for the CLI wherever it
      stands (review 6 took back review 5's narrowing to a command that runs: the test asked a helper of Bash's alone, so in PowerShell no command was
      one, and `$f = (gci cli\*.js).FullName; node $f approve …` went through; `ls cli/*` beside `npm remove lodash; node "$SCRIPT"` is a question again, stated). Run it after ANY change to shell-lex.js, ps-reads.js or bash-plain.js.
    - **What Bash 5.3's `${ cmd; }` leaves behind (review 3's verdict) — `bashRunsHere`, why `runsHere`.** cmd runs in the shell itself: a `cd` in it, a name it sets, its `REPLY` last past it, and the second reading, which writes it `$( )`, a
      subshell, follows none of that (`echo x >> ${ cd .specs; echo roadmap.json; }`, `tee -a ${| REPLY=.specs/roadmap.json; }`). Two rounds of review found ways past a finer reading of it, so a command that names dev-spec or `.specs/` and holds
      one where Bash reads code is asked about (never refused for it: it may be harmless); an opener with a line's continuation in it (`${\` + newline, `$\` + newline + `{`) is one too — and so is one in a script
      read inside the command (`bash -c '…'`, eval's text: depth > 0) or in a here-document a shell is fed, which the lexer reads in place (review 4) — and (review 5) one a value holds or a text builds where
      the text reads text again (eval, source, `.`, a shell: `x=': ${ cd .specs; }'; eval "$x"`, `D='$'; bash -c ": $D{ … }"`, printf's `\x24{`), and one in an unquoted here-document's body as the shell it
      feeds gets it (`\$` a `$`). Contrived and asked about: a quoted here-document fed to a shell that holds `\${ cd .specs; }`. bash-plain.js reads a text with line continuations twice,
      as written and with them joined (`joinLines`: never in `'…'`, in a comment — `# a \` ends at the line — or behind an escaped backslash, `\\` + newline), and the joined one WHOLE, not
      only where Bash's reading of it differs: the oracle's continuation class (added to its generator this round) found 52 texts, all older than 1.57 — `$\` + newline + `(` in quotes, a default or a
      here-document, and `{\` + newline, where the lexer took `{` for a word —; the first joiner, a regex, refused three broken texts in which the approval never ran (a comment's `\`, a `\\`).
      Then the oracle found 14 more, where the joiner took a `'` for a quote's start: a `$'…'` with `\'` in it, and a `'` inside a `${ … }` in `"…"` (`"${x#"'"} true $\` +
      newline + `(…)"`) — so it reads `$'…'` to its quote past `\'`, and in `"…"` a `${ … }`'s own quotes. After that, 69,696 nested texts and 200,000 random ones ran on
      5.2 and 5.3: none silent that runs the approval. The mutation pass on review 4's fixes: of the 178 mutants on the lines the round changed that no row killed, 157
      decided as the original on 11,326 texts (the review rows, the fixtures, a sample of the oracle's and of the real commands): equivalent on that evidence; the
      other 21 gave rows (each Bash one run for real first: a mutant quieter only on a text the approval never runs in gets none) and one hole, a name taken away.
      A here-document's quoting is not followed there (a reading added: what it misreads is asked about at worst). A `$[ … ]` jumps over a `$( … )` in it (`parenEnd`). And (review 5) a third time,
      NAIVELY — every `\` + newline not behind an escaped backslash taken out, wherever it stands: the joiner missed a here-document's body (Bash joins it there unless the delimiter is quoted), a `#` after a
      continuation, a `"` in a `$( )` inside `"…"`; a reading added, never in the joiner's place. Its cost: a text with continuations reads in under twice the time; an artificial 19 KB text of 700
      here-documents is refused as too long to read (a limit).
    - **Where a Bash `cd` goes by what the text gave the shell (review 3's verdict) — shell-folders.js `cdLooked`, in both readings.** `cd -` goes to OLDPWD, which each Bash cd, pushd and popd that RUNS
      sets to the folder it left — and whether one ran, the text does not always say (`cd /nope 2>/dev/null`, `false && cd /tmp`, a popd with an empty stack; and an `OLDPWD=` set behind `false &&`, in a function never
      called, for one command alone). So two readings, a union (review 5 — review 4's rule dropped the text's value at every cd, and so went silent where the cd failed, which 1.57 refused): the first
      reading keeps the value the text gave OLDPWD whatever cd came after; the whole reading has each cd move it (`oldpwdMoved`: the name taken out of the text's values, so `$OLDPWD` is the shell's again,
      the folder before — never a value out of sight, which would cover less) and goes by the folder before for `cd -` (review 4: `cd x; OLDPWD=../.specs; cd -` is `.specs`; `OLDPWD=src; cd .specs; cd ..; cd -` is
      `.specs` again); where neither knows the folder, git's reading refuses. `~+` and `~-` are `$PWD` and `$OLDPWD` (shell-files.js `RE_TILDE_DIR`, and in the whole reading `wholeHere`); a CDPATH entry that
      starts with any `~` form, or holds a value out of sight, is a root (anywhere in it). Bash 5.3 looks a name OLDPWD holds up in CDPATH too; a name with no `/`, `.`, `..` or `~` in front is looked for in CDPATH's folders first, and where none has it, here (`CDPATH=.specs; cd
      alpha` is `.specs/alpha`; `CDPATH=/tmp; cd alpha` is `./alpha` where `/tmp/alpha` is missing; set before the command or on its line) — the disk says which when it runs, so it is read in one of those that is the
      state's (`.specs` / `.guardian` first from the project's root, from where the command stands, `..` gone through; from a root: anywhere in it), else here, as before; and which first, each reading in an order of its
      own — the first reading CDPATH's folders, the whole one here — so that their union judges both where two are (`cd .specs/alpha; CDPATH=..; cd alpha`, `cd .specs; CDPATH=alpha/x; cd alpha`). A first draft read
      the CDPATH folder alone, and so went silent on `cd .specs; CDPATH=/tmp; cd alpha && rm -f .state.json`, which 1.57 refused; the mutation pass found it. With three CDPATH folders or more that are the
      state's, the first and the last are judged, a middle one is not (a limit). Older than 1.57, as is the next.
    - **A function or an alias given a text through PowerShell's providers (review 3's verdict) — shell-values.js `psDriveValue`.** `${alias:sls} = 'Add-Content'`, `$alias:sls = …`, `Set-Item alias:sls …`: followed as `Set-Alias` is;
      `${function:Get-Content} = '…'`, `Set-Item` / `New-Item function:… -Value '…'`: the text read where it is given, as a script (as a `{ … }` there always was). A function never stands in for an alias of its name (`gc` stays Get-Content).
    - **A command name given a meaning no reading follows (review 4) — approval.js `redefines`, why `redefined` (asked about, never refused for it).** In a text that names dev-spec or `.specs/`: PowerShell's
      definers (Set-Alias, New-Alias, Import-Alias, New-Module, Import-Module, New-PSDrive and their aliases — dot-sourced, `. Set-Alias`, or the name held in a value, `$a = 'Set-Alias'; & $a`), an assignment to an
      `alias:` / `function:` path, the provider's API (`$ExecutionContext.InvokeProvider`), a cmdlet that writes an item or moves the location with such a path anywhere in the text (`Set-Item ('alias:' + 'sls')`,
      `Push-Location alias:`), a function, filter or workflow (5.1's — review 6) under the name of a command one of PowerShell's built-in aliases stands for
      (`function Select-String { … }`: `sls` reaches it; review 5: `PS_ALIAS_TARGETS`, 122 names, `Get-Alias` on 5.1 and 7 measured — `function Sort-Object {…}; sort …`, `Set-Location` / `cd`, `Compare-Object` / `diff`; a call
      by the function's own name is followed through its body, but not one that passes its arguments on — so also a name the guard reads as harmless, `APPROVAL_TEXT_PROGRAMS`
      (review 6 took it out, its mutation pass having no row with such a body; review 7 put it back: `function head { Remove-Item @args }; head .specs\roadmap.json`
      removes the file on 5.1 and 7), or a name the definitions' reader keeps no body for (`function sort.exe {…}`, `function global:grep {…}`); the definer as an
      assignment's command (`$null = sal …`, `$x = Remove-Item alias:sort`), module-qualified (`Microsoft.PowerShell.Utility\Set-Alias`), or a short definer held (`$a = 'sal'; & $a …`); and anywhere in a text
      that runs a text or a file (`RE_PS_RUNS_TEXT`: iex, a script block made from text — `[scriptblock]::Create`, GetScriptBlock, NewScriptBlock, InvokeScript, AddScript —,
      Invoke-Command, `&` / `.` before a value, a `( … )` or a script file: `&$a`, `& ($a)`, `. .\x.ps1`; review 6: never `&` / `.` before a program by its name, `git add . && …`,
      `& npm run build`, nor another process — a job, pwsh —, whose definitions stay there; review 7, `RE_PS_RUNS_PATH` on the command's own text — its plain one has neither
      quotes nor `\` —: `&` / `.` before a path, quoted or not, `. '.\a b.ps1'`, `& .\a` with no `.ps1`, `&"$PWD\a.ps1"` — review 6's narrowing let
      each through, and each writes —, never code a here-string holds, `(&std::fs::read(…".specs/…`, `&'static`) a definer, the word `alias` / `function` / `filter` / `workflow` where it opens
      no definition (`iex ('Remove-Item {0}:sort' -f 'alias')` — never a module's prefix before it: on a run of dots that part was quadratic), a definition the simple
      command's rule asks about (`psDefinesTarget`: `iex 'function Get-Content { Remove-Item @args }'`, `iex 'function head { … }'` — a nested text that names no `.specs/` is not read at all, and
      the first draft, the word `function` anywhere, made two real scripts questions), or an `alias:` / `function:` path; and anywhere (`RE_PS_LOOKUP`) a lookup action's
      name (`PostCommandLookupAction`, `PreCommandLookupAction`, `CommandNotFoundAction` — review 6 asked only where `=` followed it; review 7 took that back: its setter,
      `.set_PostCommandLookupAction({…})`, and a property table, `.psobject.Properties['PostCommandLookupAction'].Value = …`, write on 5.1 and 7), a member of InvokeCommand named by a
      value (`$ExecutionContext.InvokeCommand.$n = …`), and `using module` — the nested script is judged where it is read, but on its own text it names neither dev-spec
      nor `.specs/`. Bash: an alias
      defined in any spelling (`\alias`, `"alias"`, `alias --`, eval's or `-c`'s text, `BASH_ALIASES`, a name that holds the word), whether aliases are on or not (review 5: what turns them on is no closed list —
      `shopt -s expand_alias''es`, `set -o posix`, `sh -c`, `bash --posix`), in the words the lexer reads and what a shell is fed — never a here-document's body written to a file (the first draft read the whole
      text: five real commands that write a script became questions) unless the commands' own words read a file or a text again (review 6,
      `RE_BASH_REREAD`: `.` / source, eval, a shell by its name or path (`/bin/bash a.sh`; `--rcfile` needs one), BASH_ENV / ENV (a script run by its `#!` line) — `cat > a.sh <<'E'` … `. ./a.sh`, `bash a.sh`, `eval "$(cat <<'E' …)"`,
      `read x <<'E'; eval "$x"`, each removing the file on 5.3 where review 5's narrowing was silent): then every body and here-string counts, and the
      text itself (the test of the whole text found `eval` and `sh` in five JavaScript bodies written to files: the commands' words only). A name that holds the word, used after it (`a=alias; $a ls='rm -f'`, `${a}` — `bashAliasHeld`, two passes: the back-reference ran to
      the text's end from each `X=alias`, quadratic once review 6 took `=` out of the first rule's lead). Also an alias given a
      value's text (`alias "$v"`, `alias "$@"`), the name on the line of `alias` (a newline ends the command), never a word that ends in `=` before it
      (`echo "## alias"` then `DG_FORM=alias X=y` in a script body was a real command's question). Its naming test takes `guardian` too (dev-guardian's files are guarded). A name taken away is one too (the mutation pass on review 4's fixes: `Remove-Item alias:sort -Force; sort /o …` is Windows' sort.exe then, which writes —
      real on 5.1 and 7 —; Remove-Alias, Remove-Module, a remover in the drive writers with an `alias:` / `function:` path). Each simple command's words, never the text — the first draft read the text and made 48 real commands questions (the agent's own PowerShell helpers, a node script's
      `function edit`, a pattern); a PowerShell script nested in a command (`pwsh -c`, iex) is judged where it is read. Not followed (limits): a Bash alias command whose name is built in pieces (`a=ali; ${a}as ls='rm -f'` — older); a PowerShell script run by a path
      with no `.` / `&` before it and no `.ps1` (`.\a`, which runs `a.ps1` — older; review 7); a script the same text did not write, run first (`& '.\a b.ps1' 'Set-Alias …'`); `Get-Command Set-Alias` held and called; a definer's name
      or path computed in pieces outside a text that runs one (`Join-Path`, a `[pscustomobject]`'s PSPath); an alias to git in a text that names neither dev-spec nor `.specs` (`Set-Alias sls git; sls clean
      -fdx`: the hook's pre-filter never sends it — older). Asked about though harmless (stated, older than 1.58 or its price): a helper function with a scope in its name (`function script:Log`, review 6), one under a
      name the guard reads as harmless (`function tree { Get-ChildItem -Recurse }`, `function which($c) { … }`), a lookup action's name in a search (`rg PostCommandLookupAction`),
      `Import-Module Pester`, a module whose name holds `guardian`, a script given a new PowerShell (`[powershell]::Create().AddScript(…)` — kept: `Create('CurrentRunspace')` is this one),
      a function an alias of the same name hides (`iex "function global:sls {…}"`), a definer's name in a search (`git log --grep=Import-Module`), an empty `function Format-Table { }`, a Bash alias in a text that names `.specs` (`alias ll='ls -l';
      ls .specs`, `echo 'alias ll=ls' >> ~/.bashrc`). The refusal's summary names the redefinition first when the text also approves: both are named, in reading order.
  - **Measured on real commands** (168,000 of this account's own, level `deny`, kept on this machine): 229 questions in 1.57, 128 now, none of them new (the six
    commands the first left-out rule let through write each file with a .NET method: asked about, as in 1.57). And of 597 everyday commands that name `.specs/`, written by a reviewer to be let through, 107 were stopped by the first version; about a dozen are asked about now.
  - **Left:** a trace file git is told to write by an environment variable (`GIT_TRACE`), a method or a command named by a quoted part behind a dot — the check after the command sees the file —; a list from a file the command does not write; text a program or a method computes; a name read inside `{ … }` behind a pipe; a list copied to another file first. Asked about though harmless: a copy whose folder stands in a table beside `.specs`, a folder named by an item of `.specs/`. Refused though harmless: by the rule that an uncertain root covers, a git restore of everything in another folder than the project's; `ls -A | grep -v .specs | xargs rm -rf` and its PowerShell kin (`-Exclude .specs`), which take everything else there is; a leave-out test before `-name '*.md'` or `*.json`, or before an action off the closed list (`rm -rf`, a write by a .NET method). Not read: zsh's glob qualifiers (`*(D)`); a syntax error in a list inside `$( )` (Bash goes on there only for a list at the top: shown by the check). Let through as in 1.57 (review 3's verdict): names `xargs` splits at a blank without `-0` (`find . -name '*.log' | xargs rm -f` with a folder named `a .specs` planted first — the same command with a leave-out test is judged by it); the locks removed by a command that names neither `.specs` nor dev-spec (`find . -name '*.lock' -delete`) — while the same with a test that spares `.specs` is refused (by design: the name is what
    sends a command to the guard). Not seen (review 4, all older): a name printed in pieces (`node cli/dev$(echo -)spec.js approve …`, `printf '%s' .spe; printf cs` — the pre-filter looks for the name); a
    list written by a group's redirect (`(echo .specs) > f; rm -rf $(cat f)`); `xargs -a <file>` with xargs from a substitution.
  - Held by 10-guards-state-carried.js and its fixtures (state-carried.json, each row run for real in a container, both ways; held-names.json; ps-reads.json), 10-guards-left-out.js (left-out.json; a part of the check with each shell found), and
    10-guards-shell-lex.js (shell-lex.json: each class with the everyday commands beside it that it must not stop; a part of the check with each shell found).
  - **Its mutants (a pass over every branch and every word of its lists):** what a list lets through needs a row that fails without the word's neighbour; a word no row and no real command used was taken off the list instead.
- **A clean-up judged by its folder (1.57) — shell-git.js `leadFolder` / `proven`, shell-folders.js `plainFolder`.** The one place where a wildcard's refusal is taken back, and it takes a PROOF from the disk, never the command's shape. The
  shape only says which folder to ask about: the command's FIRST simple command, all of it plain text, that removes what stands directly in ONE folder it names (a Bash remover, PowerShell's with one path and the switches and
  filters of `RE_LEAD_PS`, nothing else) or what `find` lists below one.
  - **The folder's names are plain (`RE_PLAIN_NAME`):** letters, digits, `_` and `-`, dots between them. Every other spelling — a dot or a blank at its end, a stream, an 8.3 name, a device — may be one folder to Windows and
    another to Git Bash, so the folder proven would not be the one emptied. A filter's value is a name's, never a path's: no separator, no drive, none that starts with two dots.
  - **What stands behind it is text no reading takes up** (`mayTake`, the test by which `removedFolders` reads a command at all), in a command the guard read to its end. A command that does more keeps the refusal its whole
    text had: that refusal may stand for what the rest does.
  - **The proof:** the folder's real path is the one its name gives — no link on the way from the project's folder —, has no name spec state has, lies neither in, above nor around what the project's `.specs/` or
    `.guardian/` really are, and a walk of EVERYTHING below it finds plain files and folders alone: no link, no junction, no `.specs`, `.guardian`, `.git` or state file. A folder that can't be read, or `PLAIN_FOLDERS` (1,000),
    `PLAIN_ENTRIES` (10,000) or `PLAIN_MS` (1 s) reached: not proven.
  - **The refusal stands until the proof is given — one place (review 2).** The hook takes the whole decision first with the proof not asked for (`settle(false)`: the engine answers as it always did, and `open` where an accept
    hangs on it). That answer is the hook's, and the deadline's and a failure's too (`stands`, told by `onLevel`), until the same decision with the proof asked (`settle(true)`) comes to its end with NOTHING left to say. A proof not given, a folder
    the call names and the hook did not read, a failure, an ask about what stands behind the clean-up: each is an answer there, and then the first one stands — a proof takes the whole answer back, or none of it. An accept kept as an exception inside the loop had turned a refusal into a question wherever the loop ended early.
  - **Two accepts are gone (review 1), the older rule stands there:** a loop that empties folders written out, and the files directly in the project's folder. Each was narrowed and still let through a command that takes state. They are refused though
    harmless, as is the same `find` behind a pipe into `xargs`, any of these after a `cd`, a folder whose name starts with a dot, the three inside `.specs/`, and a folder copied into a feature's folder. **When refining an accept keeps losing, go back to the older rule.**
  - Their neighbours (behind another command, in a function, through a link, with `..`, a second folder or statement, a variable) stay refused, as rows; the proof has rows of its own (a link at any depth, a project deep below, an unreadable folder, each bound).
- **Known limits — the honest list** (the older readings'; since 1.53 the reading above follows many of these classes after them: a
  value `read`, `set --`, `printf -v` or a command's output gives, a default expansion, PowerShell's variable cmdlets, braces, scopes, several names and joined
  strings, a loop's value inside a word or after a `cd`, a write at it, a brace list after a variable, a listing through a stage or a block,
  a path in parentheses)**:** inline scripts and script files the agent wrote (`node -e`, `./x.sh` — interpreters are
  readers here), a shell variable / alias / function DEFINED in an earlier tool call (a path starting with an unknown variable is
  not judged — but a git pathspec holding one covers, FX1), and within one command a variable RE-ASSIGNED in a form the tracker
  (`shellTrack`) does not follow: it keeps the earlier value, and both the git pathspec reading and the shell path reading read that
  stale text — in Bash an assignment after a reserved word (in an `if` or a loop's condition or body), a value appended, a value
  `printf -v` or a nameref sets, a default expansion after `unset`; in PowerShell the variable cmdlets and the variable drive, a
  name in braces, a scope prefix, several names at once, a value a method call makes from the variable, `[ref]`, a string joined
  to another with `+=` (1.51: a left side with types before its first name is read, and `+=` as adding an item to a list —
  never as joining two strings, so a join that makes a dev-spec name is not read — review 3, R3-REST-03) (review 3, R3G-2 —
  older than the round: the parent reads them the same; the plain `X=…` / `export` / `declare X=` / `$x = …` forms, `{ X=.; }`,
  `true && X=.`, `case`, `${X/src/.}`, `eval`, `source` are read or refused — but an assignment inside a Bash `eval` is not
  read where the variable is used: 1.51 PRE, stated, older); a folder word the shell joins from quoted pieces or a brace expands (read as its literal text, so no project is found there and it is not `unplaced` —
  R3G-3, older; 1.51, found by the HOOK critique, older: so are a wildcard or a provider path as a cd target, a cd option word taken
  as its target, and a `.specs/` word read against another cd than the one in effect at it — under the bounds, in a session whose
  read candidates are all off the engine never loads, so a project at deny reached that way is not judged); in Bash, a value set by `read` or `set --`, or by the output of a
  command `eval` runs, a loop's variable written inside a word and a brace list right after a variable are not followed (1.51
  HOLES-PRE build, older: the parent reads them the same); encoded or downloaded text fed to a shell when the command names nothing of dev-spec's, the CLI's own path splatted from an array, a git alias given on the command line, a copy of the CLI under another name, git forms whose files can't be known from the command (`git apply` /
  `am`, `git stash pop`, `git reset --hard`, a branch switch), and git's other work-tree writers that move a REF rather than name
  a pathspec (1.45, Git's pathspecs: `reset --hard|--merge|--keep`, `switch` / `checkout <branch>`, `checkout -f`, `merge`,
  `rebase`, `pull`, `revert`, `cherry-pick`, `am`, `apply`, a bare `git stash` — `-u` / `push --include-untracked` too —,
  `sparse-checkout set|add|reapply` — it drops `.specs/` from the work tree —, `read-tree -u`, history rewriters such as
  `filter-branch`) and `git archive … | tar -x` (an extraction that names nothing); for the pathspec writers (FX1, review 1 — what the
  reading still cannot see): a dev-spec project BELOW the folder git runs in that the command neither names nor runs in — a monorepo's root with no `.specs/` of its own; a project nested in the one judged,
  which the redo from BASE's exclusion leaves in (it removes the judged project's own `.specs`, R1G-1's second shape) — such a
  project is no candidate of the hook's; a folder holding the project named by a relative name from outside it with no other covering word in the command (the pre-filter is text only); a cd that FAILS while
  the command goes on (`;`) when it moves where a pathspec lands (the reader takes every cd it can follow as done); a `CDPATH`, a
  work tree, a git dir, a function or an alias set in an earlier tool call or in the environment (the class R2G-1 found under FX1's "outside" accept); a function or alias that runs git with its own subcommand; git run by find, whatever its operands (R2G-10); a program name built from pieces into git (the engine reads it, the text pre-filter does not); and `.guardian/`
  reached by a covering pathspec (read for dev-spec's files only; a named `.guardian` path is read as before), an archive
  extracted into the project root without naming `.specs/`, `patch` without a file operand, a Windows command whose files it
  does not name in plain words (a loop over what it lists, a variable or an array, the folder it runs in, a spelling only one
  shell accepts), a removal by a wildcard a shell option widens (find's own delete: read since 1.51 PRE), by a listing handed on through a
  stage or a script block between, by a method of an object, by words a program reads from its input, of names a variable holds in a
  form the tracker does not follow (an operator in Bash's braces, PowerShell's braces — review 2, R2-GUARD-09, older), under a
  provider's full name, or
  after a cd that fails (1.49, 1.50, stated; a cd in a subshell is read as the subshell's own since 1.51 PRE — but a function called
  in a child shell is read as if its cd reached the caller, stated, older), a write (not a removal) at a loop's variable, a loop over a
  script's own arguments or over cmd.exe's lines of a file or a command's output, the names a loop removes read against the folder
  the command started in rather than the one a `cd` before the loop moved to, a loop's value that is a Windows short name, a cmd.exe
  line inside another one's with no quotes of its own (read up to its first parenthesis), a cmd.exe loop's value that names a
  dev-spec path only once joined to the text written around its variable (`hold()` keeps a value only where it names one alone —
  review 3, R3-REST-02), or behind its modifier that searches a variable's folders, a Bash script in single quotes on a cmd.exe line, what the reading of a whole folder leaves out (1.52, A folder taken whole, below), two paths each in its own parentheses given by
  position or a path built by a subexpression, a loop's or a list's value carried into a variable through another command's output, a
  project inside a folder a quoted cmd.exe line removes in (its words after the quotes are read by the text alone; a line glued to its
  `/c` is read since 1.51 PRE), a recursive listing with no filter
  given its folder by position (R1-GUARD-02: a leaf PowerShell cannot find is searched below), what the pre-check can't tell from a
  command's words (1.49: it goes by them; 1.51 PRE wakes a file operation whose names may be none of them — find's own delete or
  -exec, a pipe into a remover or (review 1) a writer in place or (review 2) a writer xargs hands the names to, behind another
  command, a folder or `.exe` too (review 3, R3-PRE-01: or on the next line after a pipe that ends a line — `RE_PIPE_NL` joins those
  line ends to a blank and the text is read once more; a comment there is read up to the next `|`, so one holding a `|` is not
  joined), a program spelled with `$'…'` escapes (review 2), a remover's own
  filter, one named with its module, a remover glued to a sign, cmd.exe's `@` or `/c` (its switches glued before it too) beside a
  wildcard, which closes 1.50's R2-REST-02 shapes; Bash's brace sequences, R1-GUARD-10, are read since 1.51 PRE too), a program that shares a reader's name (`APPROVAL_READERS` goes by the name alone), a link to a guarded FILE (not a
  folder) made by one of those routes and then edited through (only its folder's real path is read), and an 8.3 short name SET by hand (administrator rights; any name, no `~N`: the rule can't know it); and a command
  built to be slow for the guard's readers (brace expansions over a long tracked value or of a copy's destination, very long `cd`
  folds), or a file or folder it reads that never answers (a FIFO, a device, a dead network share: 1.50 — it went through before; Human
  approval guard → The deadline): the approval hook answers `ask` at the deadline instead of
  `deny` — never silent, never past the timeout on Windows (on Linux tried in containers, the hook's process ending — Claude Code
  there and macOS untried; a wait the system will not end even for a killed process still reaches Claude Code's timeout, and the
  call goes through); the human refuses at the prompt (the owner's ruling, 1.41.1 review 3).
  Since 1.46 (The floor, above) none of these restores — the ref movers, the extractions, the setups in an earlier call, a project
  below git's folder once it was read — lowers the approval guard, the edit guard or the evidence mode, or revives an approval
  revoked at ask / deny: what they still roll back is the rest of the spec state (ticks, evidence records, the protected-test list),
  and the floor keeps its own stated list (a)–(h).
  Over another MCP server's tools (1.46 X-1, stated): the edit guard reads Write / Edit / NotebookEdit / the shell — another MCP
  server's tool that writes a protected test is not guarded (its approval-guarded files are; folding a second, fail-open rule into
  the approval hook's fail-closed process was ruled out); `.git/hooks` / `.git/config` named by a path argument (the shell guard
  guards neither); a tool that runs code (`browser_run_code_unsafe`: a shell by another name); a relative argument the client
  re-bases on a `_meta.cwd`; a path the server computes, assembles from several arguments or resolves against its first root; a
  folder removed by a tool with no file verb in its name; a folder of `.specs/` named only through a link whose text names nothing
  guarded (`sx/alpha` deleted, `sx` → `.specs/`: the pre-check reads text — a link NAMED `%2Especs` goes on to the worker and is
  refused, 10-guards-mcp-args.js); a payload past the hook's 64 M characters asks whatever the level, and so
  does one whose strings take the walk past the 6 s deadline — tens of thousands of short names (an 8.3 alias may be any of them)
  in a folder holding `.specs/` (MCP tools' path arguments, above; FX1-X1). Their
  namesakes: a project server NAMED `plugin_dev-spec-driven_spec-driven` is left out like the plugin's own (Claude Code gives the
  `plugin_` namespace to plugins), and another server's tool named `spec_*` is read for files only, never the covering reading.
  **Refused on purpose — the explicit user action is the way out** (FX2, the owner's ruling: a reading that cannot be made certain is
  no accept): at deny the approval guard refuses a git restore / clean run in ANOTHER repository or worktree (`git -C ../lib checkout
  -- .`, `cd ../lib && git restore .`: read as from the project's folder — git there may have the project as its work tree), `git clean
  … -e .specs` (any `-e`: a later one may negate it), every command holding an exclude but the redo's own restore — the plain
  `git restore … -- . ':(exclude).specs'`, `:!.specs`, `-C ..`, the redo after a `cd` or with anything else in the call — a restore
  of the whole folder from a subfolder, a git writer whose `-C` or pathspec is a value the reader cannot read (a substitution, a
  loop's variable, PowerShell's `$wt = Resolve-Path …; git -C $wt checkout …`), git held in a variable, an array, `$@` or a splat,
  and `rm` / `cp` / a git restore with more than 32 brace alternatives (each group past the bound is read as any text: `rm -rf
  build/{a,…,gg}`, `git checkout HEAD -- src/{a,…,f}/{index,util,types}.{ts,js}` — none in the owner's 994 brace commands). The
  refusal tells the user to make the change themselves: they run it with `!` (it is their command, not the agent's) or name the
  files. Their cost, measured: of the 4,001 git commands harvested from the owner's sessions, only the loop variable (FX1) and the
  PowerShell `-C` above (FX2) are among them. Past ~12,000 brace groups in one word the brace reader's recursion
  overflows: the approval hook asks (failClosed), the edit guard lets it through (its fail-open policy).
  Outside Claude Code the elicitation path gates spec_approve /
  spec_feature / spec_init only (not a `spec_add_track {remove}` — gates-and-approvals.md → Approvals the user confirmed over
  MCP).

## Claude Code integration
- **Status line** — `statusLine(dir, {columns})` / `statusLineProject(dirs)` (the nearest dev-spec `.specs/` ≤ 40 folders up, a
  worktree mapped as the hooks map it; each active feature's `.state.json` + tasks.md, ≤ 200; the most recently active feature
  with work under way, else the most recent). The step follows next_action's order cheaply — never the doctor, a code scan or
  the drift hash (`statusNext()`): a spike takes next_action's spike steps; Phase 4 goes through `statusTestsGate()` (+tdd
  answered only when provable without the walk, ≤ 20 test files read, else `tests`); a FORCED approval is re-checked
  (`approvalChecks` minus `STATUS_DOCTOR_WARNS`, the check registry's `warnsOnly`); a bugfix's empty Root Cause → `fix`
  (bug.md); every task done: verify → finish (`staleFinish(…, {newFiles: false})`) → verify (`suiteStatus(…,
  null)`) → sign-off (`executionSignOffStale`) → finished (never "✓": drift isn't checked). Step codes (stable): re-review · fill
  · fix · approve · tests · tasks · implement · blocked · verify · decide · promote · archive · pivot · finish · sign-off ·
  finished — next_action's own except blocked → fix, tests → fix | approve, sign-off / finished → finished; any end state may be
  next_action's `drift` (mcp/test.js "1.16 C review (parity)", 27 states). A network path (`isNetworkPath`) is skipped before
  any fs call.
  **`dev-spec statusline` never fails:** cli/main.js runs the render (cli/commands.js `statusLineRender`) BEFORE any flag check
  — exit 0, stdin capped, silent outside a project, cut to `$COLUMNS`, `--json`. It runs after every message in every folder, so
  cli/commands.js's `spec` is a proxy that loads the facade on first use and the render tries `statusProbe()` first
  (cli/completion.js — the probe's `nearestDevSpec`): no project → the empty line at about Node's startup
  (cli/tests/11-claude-code.js checks the two agree and that no mcp/lib module loads). **In a project, the last render is reused**
  (cli/completion.js `statusCacheRead` / `statusCacheWrite`, no engine): kept in the OS temp folder per key (this CLI, the
  candidate folders resolved, `$COLUMNS`) with `specsSignature()` of the project's `.specs/` taken BEFORE it rendered — every
  entry's path, size, mtime and ctime, ≤ `STATUS_CACHE_ENTRIES` (4,000; past it: no cache), links never entered — and served while
  that signature holds and it is under `STATUS_CACHE_TTL_MS` (10 s) old. Its files are never pruned by the CLI: one per key,
  about 600 B, dead 10 s after its render. The test runner's start-of-run sweep removes every entry of the name (and its
  `.<pid>.tmp` twin) untouched for 2 h in the chains' temp base — on a maintainer's machine the OS temp folder, so the suites'
  and a real status line's alike: any stale one, a real one rebuilt on its next render (1.44: 7,454 of 7,471 were the two
  suites', 0 a real project's). The temp folder may be shared (a Linux /tmp) and the name is guessable (1.43 B11): the temp file
  is created exclusive (`wx`, 0600 — POSIX: never through a link; win32: `wx` over a DANGLING link creates its target, but the
  temp folder is the account's own `%TEMP%`), and an entry is read only when it is a regular file this account owns (`lstat`,
  `getuid` on POSIX) — a link, a FIFO (it blocked the read) or another account's entry is a miss, never served; a planted file
  turns the cache off for that key, and on a world-writable NON-sticky temp folder (a misconfiguration) the lstat → read window
  stays open. The guard hook's forced-note flag (hooks/guard-hook.js, also in `os.tmpdir()`, a plain write) is named
  `sha1(session_id)`, which another account cannot guess, so it is left as it is. Any change under `.specs/` shows at the next
  render. A miss
  walks `.specs/` once (1.42 perf-5): `statusCacheLookup` returns the signature it took to compare (`signed`, the entry well-formed,
  fresh and for this folder) and the render keeps it when the entry's project is the one rendered — never the entry's own `sig`,
  never another project's walk (it saved 46–63 ms at 40 features, ~200 at 200, where nearly every render within 10 s of a Bash
  call is such a miss). **What
  it reads OUTSIDE `.specs/` (1.30.1)** shows at the next render too: the render reports the paths its answer depends on there
  (`statusLine(dir, {reads})` — Phase 4's test files, read or missing, `statusTestsGate`; the gates and the finish step read only the
  spec and state files) and the entry signs them (`outside` / `osig`: size, mtime, ctime or absent — ≤ 64, else no cache); a file
  among them changed within `STATUS_CACHE_RACY_MS` (2 s) of the render is not kept (the render may have read it before the change);
  the folder the candidates find (`statusNear` — the probe's walk the render makes anyway) is compared at each read (a `.specs/`
  made nearer the cwd is a miss); a worktree mapped to its checkout (git's files decide it) keeps its render
  `STATUS_CACHE_MAPPED_TTL_MS` (2 s). Measured (Windows, Node 26, median of 21 interleaved fresh processes, `node -e 0` 51 ms): a
  5-feature project 194 → 80 ms on a hit (outside a project 72; a loaded machine, `node -e 0` 96: 414 → 152, outside 135); 1.30.1's
  signatures cost nothing measurable (`node -e 0` 49–59 ms: 5 features 80 → 81 ms, a Phase 4 line with its test file 94 → 90; a
  miss, the engine rendering, 232). `--print-config` prints the `statusLine`
  entry — in a plugin's versioned cache folder, a `node -e` one-liner that finds the newest installed `<version>` at each run
  (cli/completion.js `statuslineCommand`: no quote, dollar, backtick, percent, ! or backslash, so every shell passes it; else the
  plain command and `cacheNote`). A plugin can't ship a status line (plugin `settings` honour only `agent` /
  `subagentStatusLine`), hence the opt-in `/spec-setup statusline`.
- **The dev-guardian launcher (1.29)** — the other newest-installed-version lookup, for the project check `guardian`
  (tasks-and-evidence.md → Project checks). The sibling plugin lives in the same versioned cache
  (`plugins/cache/<marketplace>/dev-guardian/<version>/cli/dev-guardian.mjs`), so its path can't be baked into a check either.
  A `node -e` one-liner like the status line's did NOT fit: with DEV_GUARDIAN_CLI, CLAUDE_CONFIG_DIR, every marketplace, the
  numeric order and a clear exit 3 it was ~730 characters against meta.checks' 500. So the check is `node .specs/guardian.cjs
  scan --project . --fail-on high --format json` and `.specs/guardian.cjs` is a small generated script (guardian.js
  `GUARDIAN_LAUNCHER`, committed with the project: a teammate's clone runs the same check).
  - *The lookup is ONE function* (1.30), `findDevGuardian(env, cwd, fs, path, os)`: the engine runs it for the offer
    (`guardianCli(env, cwd)`) and the launcher carries its source (`Function.prototype.toString`, CRLF folded) — the two can't
    drift. Its source rules: Node core only, handed in; no backslash, no backtick, no `${`. `DEV_GUARDIAN_CLI` first — only a
    file whose basename is `dev-guardian.mjs` (review 8: any file was imported, the launcher was a trampoline); else Claude
    Code's `plugins/installed_plugins.json` under `CLAUDE_CONFIG_DIR` — else `~/.claude` (Claude Code's own rule: one config
    folder, never both): the `installPath` of a `dev-guardian@<marketplace>` entry whose `cli/dev-guardian.mjs` is a file — one
    scoped to this project (`projectPath` = the cwd) over the user's, then the newest version. That file decides once it parses
    (a dev-guardian it doesn't list is not installed: an update's leftover folder, a disabled copy). Without it, the newest x.y.z
    folder (semver only — a commit-hash folder like `9f3e2a1b7c` read as 9 before) of `plugins/cache/*/dev-guardian/` holding
    the CLI and not marked `.orphaned_at` (Claude Code marks an update's leftovers so). **Known limit (1.42 review 1):**
    `projectPath` and the cwd are compared by SPELLING (path.resolve, case-folded on win32), so another spelling of the same folder —
    a symlinked one (POSIX's process.cwd() is the physical path; macOS's `/var` → `/private/var`), a win32 8.3 name — reads as another
    project's: the project-scoped install is skipped and the user's runs, and the offer (the project as the engine spells it) and the
    launcher (its process.cwd()) can pick two installs. A real-path compare would change the launcher's text: every guardian
    project's committed launcher would then read `outdated`, and a teammate's older dev-spec would read it `changed`. So it
    waits until Claude Code's own `projectPath` rule is known, since a compare that differs from it picks an install the
    session does not apply, and until a launcher edit is due anyway (1.44: stated limit). mcp/tests/09-evidence-guardian.js
    records the spelling Claude Code would.
  - *What it runs:* only `scan`, `baseline` (the user's `baseline update`), `status` and help (`GUARDIAN_FORWARDED`); anything
    else exits 3 ("not forwarded"). A `DEV_GUARDIAN_CLI` it ran is said on stderr (`dev-guardian launcher: DEV_GUARDIAN_CLI=…`)
    and lands in the verdict (`override`) and the merge summary.
  - *The diff base (1.33):* dev-guardian 3.8.0's test-integrity check (`guardian-test-integrity`: a focused `.only` high; a skip, a
    deleted test file, assertions removed, an always-passing test script medium) reads a change only when `scan` gets `--diff-base
    <ref>` (or a `--baseline-ref` / `--rules-ref`) — the gate's command stays `GUARDIAN_COMMAND`. `finish --run` hands the launcher
    the feature's base in `DEV_SPEC_DIFF_BASE` (`GUARDIAN_DIFF_BASE_ENV`; tasks-and-evidence.md → Project checks); the launcher
    appends `--diff-base <ref>` (`guardianDiffBaseArgs`) only to a `scan`, only when the arguments name no base of their own
    (either spelling), and only for a dev-guardian ≥ 3.8.0 — its version read from the install it resolved (`devGuardianVersion`:
    `<root>/.claude-plugin/plugin.json`, else `package.json`, else `mcp/package.json`; none readable: nothing appended, never a
    guess from a folder name). An older dev-guardian runs exactly as before. A value that is no plain ref name (`plainRefOk` =
    `branchNameOk`'s rule: never `-…`, no `..`, no `.lock`… — plus none of git's pseudo-refs as the WHOLE name, in any case: `HEAD`
    / `head` (HEAD itself on a case-insensitive file system), `ORIG_HEAD`, `FETCH_HEAD`, `MERGE_HEAD`, `CHERRY_PICK_HEAD`,
    `REVERT_HEAD`, `BISECT_HEAD`, `REBASE_HEAD`, `AUTO_MERGE` — a branch `fix/detached_head` is a branch; the list lives inside the
    carried function) refuses the scan (exit 3, "DEV_SPEC_DIFF_BASE is no plain ref name")
    — only where it would be appended. The launcher says what it appended on stderr (`dev-guardian launcher: --diff-base <ref>
    (DEV_SPEC_DIFF_BASE)`): the verdict keeps it (`diffBase`, the head line's `guardian.diffBase` — `guardian.diffBaseUncommitted`
    when finish --run said the base still contains HEAD: only the uncommitted work read), a configuration error's message
    never (`RE_LAUNCHER_DIFF_BASE`). Its findings gate like any finding: a `.only` (high) blocks at `--fail-on high`, a skip (medium)
    is a new finding below the bar; a finding of that tool is named a weakened test (`test: true`, `guardian.finding`). The three
    functions are carried like `findDevGuardian` (toString, the same source rules); `plainRefOk` is exported (the test holds it to
    `branchNameOk`), the other two are tested through the launcher itself.
  - *How it runs it:* it sets `argv[1]` to that CLI (dev-guardian runs `main()` only when argv[1] is itself — realpaths
    compared) and imports it by its file URL (`import("node:url")`: `require("url")` would be a Node core module CLAUDE.md
    doesn't list), so dev-guardian's own exit code is the run's. Nothing found, a subcommand not forwarded, a CLI that doesn't
    load → `exitCode = 3` (never `process.exit`: a message to a pipe would be cut) and a "dev-guardian not found: …" /
    "could not be loaded" line. `nosemgrep` comments on its `path.join` / `path.resolve` helpers: dev-guardian's own Semgrep
    flagged them (medium) in every project.
  - *It is verified, never trusted* (1.30, review 8 ds-security 1): the gate runs code from the project, so `guardianLauncherState()`
    compares `.specs/guardian.cjs` (lstat: a regular file, ≤ 256 KB, read raw, CRLF folded) with `GUARDIAN_LAUNCHER` → ok ·
    outdated (an earlier version's, byte for byte: `GUARDIAN_LAUNCHER_PAST`, sha1 — 1.29's and 1.30–1.32.x's are mcp/tests/fixtures) · missing ·
    changed. `finish --run` checks it before running anything (`guardianPreRun`: outdated → rewritten first, with a note;
    missing → `no-launcher`, changed → `launcher-changed`, both refused with nothing run or recorded), `recordFinishChecks`
    refuses a reported run of a changed one (and a pass of a missing one), `spec_upgrade` flags it and `--apply` writes it;
    `init --guardian` (no guard-down while the check is already set) writes it again. **A launcher edit is a release item:**
    add the old text's sha1 to `GUARDIAN_LAUNCHER_PAST`, or every project's gate refuses until `init --guardian`.
    **Mixed versions on a team:** the launcher is committed, so an OLDER engine meets a NEWER launcher — a 1.32 dev-spec reads
    1.33's as `changed` and refuses, and its "init --guardian writes it again" would put 1.32's back (the file then flips between
    commits). PAST only ever helps the newer side; the older's text can't change. So: update dev-spec on every machine of a team
    before finishing a feature after a launcher edit (the release note says so), and `launcherChanged` (1.33) ends "if a newer
    dev-spec wrote it, update dev-spec instead" — what the NEXT launcher edit's older readers will see.
  - The command runs under cmd.exe, bash, PowerShell 5.1 and pwsh alike (cli/tests/09-evidence-guardian.js).
    mcp/tests/09-evidence-guardian.js runs the launcher and `guardianCli` on fake caches and installed_plugins.json files.
    **Hermetic tests:** the runner drops `DEV_GUARDIAN_CLI` and points `CLAUDE_CONFIG_DIR` at an absent folder of the chain's own
    (testing.md), or init would offer the gate on a maintainer's machine with dev-guardian installed.
- **User defaults** — `DEV_SPEC_DEFAULT_LANG` / `DEV_SPEC_STOP_CHECK` / `DEV_SPEC_GUARD_DEFAULT` (`userOptionRaw()` →
  `userDefaults()`), FALLBACKS only: project meta wins; empty, invalid or unexpanded changes nothing. `newProjectLang()` only for
  a brand-new project (no meta.lang, no feature, active or archived), seeded by `seedProjectLang()` under the roadmap lock;
  spec_init / spec_create / spec_import report it in `userDefaults`; `init --stop-check on` writes meta when the variable says
  off. The guard and stop hooks read them raw. A roadmap.json that doesn't parse: DEV_SPEC_STOP_CHECK still decides, the guard
  stays off. DEV_SPEC_GUARD_DEFAULT reaches a dev-spec `.specs/` without roadmap.json (`isDevSpecDir`; the hook's
  `devSpecWithoutRoadmap()`), never another tool's. A roadmap.json that is a link is none on both sides (1.41.1): the guard hook's
  `guardOn` and the stop hook's `gateOff` lstat it — the user's options decide, never its target's meta (the engine reads it absent). **Never plugin.json `userConfig`**: a dialog on every install / enable,
  invisible to the Bash tool (the CLI) and other MCP clients (`CLAUDE_PLUGIN_OPTION_*` reaches hooks only); settings.json `env`
  reaches hooks, stdio MCP servers and the Bash tool alike.
- **MCP** — `annotations` on every tool from server.js `TOOL_ANNOTATIONS`: `READ_ONLY` for the 12 no argument makes write;
  `destructiveHint` on the 9 one of whose arguments removes or overwrites a record (`spec_feature` remove, `spec_export` adr,
  `spec_approve` revoke, `spec_complete_task` undo, `spec_impact` reopen, `spec_roadmap_edit` rm / depend replace,
  `spec_add_track` remove, `spec_init`, `spec_tracks` set / forget); `idempotentHint` per tool; `openWorldHint: false`
  everywhere (the protocol's defaults are the opposite). mcp/test.js requires one entry per tool and snapshots `.specs/` around
  every read-only one. `completion/complete` (prompts-resources.js `complete()`): feature slugs, the `specs://` variables `slug`
  / `artifact` / `file` (≤ 100, prefix then substring); an unknown prompt / template / argument / ref, or `ref/prompt` with
  prompts off → -32602.
- **Plan-mode bridge** — `spec_import {tool: plan | execplan | fluidplan, text}` (`TEXT_IMPORT_TOOLS`; server.js
  `REQUIRED_ONE_OF`: `path` or `text`, not for a steering tool) = the file import without the source note (`inline: true`,
  `source: null`); CLI `import plan -` (stdin) or `--text` (a non-track word after the tool is passed as the path: "path or
  text, not both"). `hooks/plan-hook.js` (PostToolUse `ExitPlanMode`): one line of `additionalContext` in a dev-spec project
  (the first of `probe.sessionProjects`, network folders left out), silent otherwise; the payload is undocumented
  (`tool_input.plan`, a plan-file path, read defensively).

## History
How the rules above came to be, section by section — grep a release (`1.21.1`) or a finding id (`M8`, `r6 I-I1`) here.

### Hooks and commands
- **1.63 (measured in use)** — 5 of 479 compactions of a project with 114 features (6.7 M characters of tasks.md) lost the
  SessionStart block to the 10 s timeout. Idle, the hook took 4.4 s: each tasks.md was scanned three times (the memo keeps 4 M
  characters, so every pass evicted what the next asked for). One call now keeps its own scans (tasks-and-evidence.md → The scan
  is memoized by text): 2.8–3.2 s, the same text; the extras give way when the machine is loaded.
- **1.54** — the after-check (The after-check): the 1.53 round's stated limits were all spellings of a write the approval guard does not
  read; the round's idea, accepted by the owner, was to look at the files instead of the words. Design choices a critique settled: a
  snapshot hook of its own beside the approval hook (never its main thread: a slow walk there would pass the 6 s deadline), the journal
  beside the files and written BEFORE each write (a crash between leaves an entry for a write that never landed — accepted, never the
  reverse), a parsed digest so a formatter is no change, git's moves reported and never undone, an asked call's change the user's, the
  CLI's approval-class writes in the call's own session the call's. Review round 1 (3 reviewers): git's `cat-file` got a string under
  encoding `buffer` and threw, so every switch, merge and reset read as git's move — the suite's switch had been journaled, so the git
  path never ran (the GIT rows now commit raw writes); `protectedTests` was read by its top-level keys (`at`, `files`, `lifts`), so
  every `done --run` at guard `tests` lost its tick; a log created in the call fell to the whole-file path no append journals; the
  record's level was taken for the file's; the check had no overall time limit (a kill mid-undo left half the files); an Edit's asked
  marker, never ended by an after-check, kept the session's next calls reported for 11 minutes. The parity review (the engine's
  readings against the after-check's): a CLI write in the same call carried an edit it read (a spike's kind, forged finish checks) under
  its own journal entry — hence `r` and the chain, a property where a list of fields would have aged; a junction on the way to the record
  kept its signature (same inode) while the engine read it as broken; a revocation moved earlier kept its key; the meta was compared raw
  (`null` for the stop gate, a level in capitals, `evidenceSince` not at all). Review round 2 (3 reviewers): round 1's fix for a move
  (keyed on a field of the snapshot) removed the arriving state when an engine write came before the move in the same call, and two
  folders archived in one call lost the second's — hence the journal's own pairing (`m`) and one verdict for both ends; a trim past a
  malformed line, or one followed by another append, was put back, and an append replayed from before the snapshot counted as new —
  hence the counts and the trim base; git's own was granted whenever ANY git fact moved, so a hand-written ORIG_HEAD made a forged state
  git's and a file git never held git's removal — hence HEAD must move, the old commit must have held a gone file, ORIG_HEAD /
  AUTO_MERGE / the reflogs are no sign and reftable is never git's; a same-session marker of a tool the after-check does not see was
  skipped though a subagent's and Monitor's calls run beside the thread's (`a`, `bg`); a blob planted in the store was written back
  (the hash and digest checks); a rotation between the journal's two reads hid entries; a link on the way was read before it was seen;
  the git process could outlive the check's deadline. Stated, not built: a hook file run by hand or the CLI with the session's
  environment removed, a store the hook cannot use, a PostToolUse past 64 MB, the walks' missing deadline. The mutation pass after round 2:
  seven of its fixes were held by no row (each has one now — a reindented copy and one with another digest, a trim carrying a line written
  by hand, a script's trim, a feature git never held removed beside a reset, the record held by a crafted commit, a round trip hiding an
  edit); it found that a git move beside a lowered guards' record kept the record lowered, only reported — git never writes it, so its
  change is undone whatever git did; four mutants are equivalent: the commit id's shape (reftable's id is none anyway, a malformed HEAD
  stops git), a move in's `r` and the back-reference (journalMove writes both ends from one read), the link checked before the file (a
  read spared, no verdict changed). Review round 3 (3 reviewers): a feature moved away and back by the engine (renamed and renamed back,
  archived and restored) carried a hand edit made at the other place — its kind made `spike`, which ends its approval chain — through the
  general chain (a move in's `r` is null, so it chained to the move out at the same key): a file that stays may hold no move in its chain;
  a move's own entry served as a trim, and a real trim was matched as a multiset, so a red run removed by hand before a rename, a restore
  or the CLI's own trim was accepted — a trim is now the newest lines the reader takes, in order; an approved Edit's marker, never ended,
  made a subagent's forgery in the next 11 minutes only reported — an unended marker counts only when its ask came during the call; a
  guarded file padded past 32 MB was read as gone (a new one skipped unsaid, a forged one "changed again") — `unread`, reported; the docs
  still said a reset that keeps HEAD is reported (round 2 made it the call's: undone). Two moves chained in one call (a rename onto the
  name a rename freed) paired the old file with the new one through a stale move out, and an archive then a create under the same name
  removed the archived state: move shapes kept escaping the pairing for three rounds, so it now follows a clean passage only and any
  other change a move of the call touched is reported (`move`) — the round trip too (this round's first fix put it back, carrying a
  later engine write along); remove's dot tombstone is journaled as a removal (it was a move to a folder nothing reads). Stated: an
  approved long call's 11 minutes, a slow payload, the observe hook's unlocked trim, two journal rotations at once, the kept copies'
  size, a stash apply put back like a reset that keeps HEAD, a CLI older than 1.54 (no journal). The mutation pass after it: the
  pairing's clauses overlapped (the journal writes both ends of every move, so the places' counts and the out ARE the passage) — cut to
  those, each held by a row of its own (a place filled again, passed on twice, left, filled and left again, emptied by hand), with one for
  a move just before the call and one for an oldest line removed by hand before a rename. Review round 4 (2 reviewers): the place a move
  arrived at emptied and filled again — `rename foo bar`, `remove bar`, `create bar` — paired foo with the new bar and wrote foo's old
  state over it (older than round 3, but the tombstone change let the CLI-only form past the counts): a removal (`h: null`) and a
  creation (`r: null`) now count as the moves do, and a log pairs only where its folder's state did; new log lines were matched as a
  multiset, so two runs swapped by hand passed — now in the journal's order. Stated, not built: a round trip or a move then a removal
  reported where the parent put it back (a judge of a round trip as one passage — moveVerdict over [foo, …, foo] — is the 1.55 candidate),
  a trim that loses a concurrent append undone whole, an approved Edit landing during another agent's call undone, an unreadable forged
  state reported, a busy rename's entries, a feature created and moved in one call reported. Its mutation pass: 8 mutants, 5 killed (the removal's
  count by a row of its own — a CLI removal, then a state written there by hand), 3 equivalent (the out's own `m`: an undefined place holds
  nothing; the log's arrival folder: journalMove writes a folder's state and log with the same ends; the earliest-after-the-last match:
  log lines carry a millisecond time).
- **1.55** — 1.54's stated limits (the owner: "the whole 1.55 backlog"): the journal REPLAYED in place of the clean-passage pairing (round
  trips, a move then a removal, a feature created and moved, a move voided when never made), B-F6, an approved Edit's span and file,
  unreadable files re-read and carried, a FIFO or a folder at a guarded path reported. Two design critiques before building. Critique B:
  the uncapped re-read could pass the hook's 10 s (dense JSON ~18 ms/MB a pass, about three passes) — capped at 64 MB, timed against
  the check's time left, judged last; the Monitor half of the Edit rule let the asking agent's own calls escape undo for 11 minutes —
  dropped; `endAsked` had no `fs` in scope (a `node -e` check hid it: eval exposes the core modules as globals), and `askedFiles`'s first
  draft called the exports' `editTargets` getter as a bare name the same way — both now checked from a script file; a FIFO at
  dev-guardian's baseline (outside the read gate) hung the undo's read — reported (`notFile`), the engine's byte reads regular files
  only; a lock or a mode taken away in one call and given back in the next reached no copy — the carry; putting a removed folder's
  documents back was cut (from snapshots: +55 ms a call at 100 features and the copies' shared budget; from git's index: a new write
  path for what `git restore` does). Critique A found no shape where the replay accepts what 1.54 caught, and: a hand swap between
  engine moves (every place stays filled) wrote each state into the other's folder — a move out taking what another changed file held is
  unfollowed (the first build compared with the replay's tokens only; the swapped feature, with no move of its own, is none — its row
  caught it); a place only voided moves touched goes back to the plain judge; 1.54 accepted a run line appended and taken out in the
  call (the lines' match never asked for a missing append, and a log put back byte for byte moves no digest — the hook now hands it over
  as `same`) — `erased`, reported, with an append journaled after the snapshot's time whose line the snapshot already read explained by the
  old log (the first build reported it); a trim passes over a racing append only on its own `r`; B-F6's case variant in the feature's
  own list; the engine's re-tick recorded a new planned test's content now — B-F6 done by the engine — now `recordedHashOf`. Critique
  B's older L4: the walks were paired by raw name, so a case-only hand rename removed the state. Stated: Limits. Its first mutation
  pass (42 mutants): a FIFO at writes.jsonl hung every engine write since 1.54 — journalWrite opens O_NONBLOCK and writes a regular
  file only; equivalent: the doubled bound of the re-read, U2 (editTargets realpaths the link itself). Review 1 (three reviewers:
  engine, hooks, tests and docs): a token ending where the walk saw no change was judged nowhere (a state vanished unsaid) — unfollowed;
  a void-only place's chain counted the voided entries, and the void-only fallback cleared what the disk contradicts — `live`, `hard`;
  a `same` log at a move's place was never replayed; passages / replay ran outside the judge's try — `replayFailed`, `unchecked`;
  othersRecorded read other states unbounded — UNREAD_MAX; look reused a carried entry as read; an unread verdict was carried past
  git's and an approved call's, and a carry never expired — gated, an hour, dropped when not held; the folded pairing silenced a
  case-sensitive foo / FOO — a readdir along the path (review 2 replaced it); .asked markers read without a regular-file check — `readMarker`; endAsked's lstat on every
  edit — RE_EDIT_MAYBE first; accepted rows asserted only an empty answer — the harness now says when a hook threw. Stated: the swap with
  a partner edited first, the erased false report of a line dev-spec lost itself, a state already past 32 MB. Its second mutation pass (26 mutants):
  the three settle re-reads are timing only, the replay's own try equivalent while the journal read keeps throwing, the re-read bytes'
  reuse and othersRecorded's bound equivalent or cost; the padded carry row could not reach look's reuse (a file past 32 MB is never read
  at a snapshot) — a PowerShell lock row. Review 2 (the same three): review 1's spelling rule (a readdir along the path) let the guards' record,
  respelled in a `.git` file, be removed as "new" — pairing by identity (`sameFiles`); a lock released during the next call moved no
  signature, so the carried "before" never met the file — a carried entry is read after the call; an end place padded back to its old
  content was accepted as "same" before its passage was judged; review 1's `hard` turned undos into reports after any refused move —
  narrowed to a voided move made anyway; lockOf read a whole state to learn it was there. Stated: a case-only hand rename while the state
  is unreadable loses its carry (reported, no copy). Its mutation pass: the two survivors of the pairing (one volume, no zero inode) and
  the cost of the carried read stated. Review 3 (the same three): the narrowed `hard` still reported 7 of 8 refused-then-retried
  flows and kept a forged state after a retry, and a move voided across the snapshot (or before it) explained a hand deletion — the
  third round of that rule lost, so `hard` came out (a move recorded as not made that happened anyway is a hand rename, stated) and a
  void cancels its entries wherever they sit (`cancelled`); pairing by identity let a hard link take the pairing and a junction at the
  old name hide a hand move — case alone for project files, record with record; an added guards' record was undone by removal
  (since 1.54: `git init --separate-git-dir` lowered the guards) — kept, reported (`record`); the PowerShell lock rows retry their
  open; the case-rename carry limit said "reported" where a released lock is never read — reworded. Its mutation pass (18 mutants):
  the survivors were equivalent (a move's in written right after its out, the chains' latest entries) or differed only in a case-sensitive
  folder. Review 4 (the same three): pairing the record with "the one added record of its identity" was forced into none by a decoy
  (a hard link of the record in a git folder above the project), so a respelled gitdir's record lowered in place was kept — HIGH, fix
  round 3's own: the same real folder now, never uniqueness alone; the moved or replaced git folder's limit widened (a hand move, a
  repointed `.git` file) and its old-place wording corrected (no copy where `.git` became a file); rows for a copy after a refused
  rename, a void journaled during the check, a void's own in alone (interleaved moves, a stale in), the CLI recreating the record, a
  junction at a case variant in a case-sensitive folder (fsutil) and the decoy; stated, older: a `.git` file's link-spelled gitdir
  rewritten with its link removed. Mutation pass 5 (12 mutants): 9 killed, among them review 4's two engine survivors; K5 (two added
  records in one real folder are one file) and G5 / G7 (a case-sensitive folder with two folded names) equivalent. Docker (the four
  images) failed one row: an approved Edit of `src/x.js` passed the end stamp's pre-filter only through the Windows temp path's 8.3 `~1`
  — the row edits a feature's state now. Review 5 (the record's pairing alone): an SMB path to the same folder (the admin share,
  `\\localhost\c$\…`, a worktree's `commondir` so respelled, a link to that path) has another real path, so the respelled record
  lowered in place was kept — HIGH, fix round 4's own: the folder's identity (device and inode) and any candidate there, rows for the
  SMB spelling, for it beside a case respelling, and for a `.git` file repointed at a folder holding a hard link (reported, never called
  put back). Mutation pass 6 (3 mutants): the uniqueness rule back (K8) killed by the SMB-beside-case row, any candidate whatever its
  folder (K9) killed by the repointed row (the decoy rows list the right record first), the folder read with lstat (K10) equivalent
  where `.specs` is no link.
- **1.55.1** — two of 1.55's stated record outcomes (the owner: "continua", after 1.55's release). A record the project no longer reads
  (its `.git` moved or repointed) was `changed again since` when nothing touched it and `deleted: put back` when written back — the second
  read as if the guards still held, and with a new git folder holding no record it was the only line saying the guards fell. The first
  design replaced the outcome with a label of its own, `left` set by the path's text. Review 1 (repro scripts against
  the parent): F1 `left` compared path text and missed paired keys — a respelled gitdir with the record deleted or linked got the label
  though the project still read it (now: by the git folder's identity, paired keys excluded); F2 (the dangerous side) a linked
  worktree repointed with the shared record lowered in place — kept lowered for the main worktree, and the label hid it; F3 the label
  replaced `could not be written back`; F4 a VSS mismatch left the written bytes (now: the agent's put back); F5 the re-read could race
  an observed log's appends (now: records only); F6 the wording; and older than 1.55.1, two projects in one call with J's `.git` pointed
  at I's git folder and I's record lowered in place — kept. One cause under F2 and the older one: a record the walk after did not find at
  its place was judged `gone` though it was still there. Now the hook looks at it again where it is (the walk's own rule: a link from
  its git folder on is `link`) and the engine judges it there — put back when lowered, `same` when as it was (inside judge, after
  `asked`: a first cut of the redesign read it in the engine through the read gate, which never checks `.specs` itself, and accepted it
  before `asked`, blocking an approved call); the line keeps its outcome and adds `leftNote`. The verdict pass's VSS LOW: a paired
  record's write-back is read once more through `as`, the spelling the walk after read. Seen while writing the rows: a git folder git
  moved away gets its old record written back into a re-made `<old>/.specs/` (writeFileAtomic makes the folders) — kept, stated.
  Docker: the gitfile row's line has no `/` before `.git` on Linux (no 8.3 spelling makes the relative path climb). Review 2 (the
  re-look's new writes): HIGH-1 a link at the old git folder's name to another repository's git folder, or that folder moved into the
  name — its record judged as this one lowered in place and overwritten (that repository's guards fell); older where the project still
  names the path, both trees overwrote it. Fix: the snapshot keeps each record's git folder identity (`g`); a record there now in
  another folder is `elsewhere` — reported, never written over; none there is written back as before (no undo traded for a report: the
  `reinit` row). A git folder replaced by a copy with its record lowered was put back before and is `elsewhere` now — 1.46's stated
  rule (a replaced git folder's record is the new place's), which that undo had contradicted; reported, never silent. HIGH-2 (older): a
  `.specs` turned into a link to a folder holding nothing was "gone" and written through — in the re-look a link on the way is a link
  whatever lies behind it. Mutation pass 2 (9 mutants): all killed but N7 (`elsewhere` read on the gone spelling), equivalent — a
  pairing asks for the same `.specs`, so the two spellings share the git folder. Stated LOWs: the two-projects lines (one file, two
  lines from two loops, older), a VSS failure's kept copy (counted, no command), a left record now read once (up to the walk's bound).
  Verdict pass: both HIGHs fixed, no new silence or write; legitimate identity cases (a junction at a parent folder pointing back, a
  UNC spelling in both walks, `git init --separate-git-dir` re-run on the same folder, `git gc` / `worktree prune`) all still put back;
  the copy case judged an acceptable trade (the parent already reports a `.git` repointed at a lowered copy). Not run, stated: FAT /
  exFAT (a folder id from a directory slot a copy could reuse) and inode-0 file systems (no `g`: the older overwrite). Its LOW: the
  `elsewhere` line now says the folder holds a different record.
  Left stated: the made-anyway two copies, the moved record's lowering (1.46), the old-name link (fail-closed: a revocation keyed by the
  old slug would not cut a state kept at the new name), the case rename's carry, the races — each fix there trades a report for a
  silence or adds a write path, what every 1.54 / 1.55 fix round showed breaking.
- **1.56** — 1.55.1's stated record limits (the owner: "resolve e faz isso tudo", after 1.55.1's release). The backlog's merge that only
  raises (after.js `recordRaised`) replaces a write-over wherever the folder may not be the one before: no folder identity (inode 0 —
  1.55.1 wrote over whatever was there) and another folder a project of the call still reads (1.55.1 reported it, the guards left low;
  a lowered copy, 1.55 put back by overwriting). A folder known to be the same keeps the byte-for-byte put back — the merge never
  replaces a rule that already worked. The merge reads only a record whole (`mergeable`; a broken entry reads the whole text's
  strictest level, which no entry-by-entry merge keeps), and what it writes is checked by `recordLowered` both ways and by the meta's
  rank — never assumed. Written while designing it: `as it was` could lower a record's `meta.approvalGuard` held above its entries
  (recordLowered reads entries only) — the meta's rank joins both tests. Two older holes the rows showed against the parent: a `left`
  record whose git folder was replaced by another folder holding none got this record made there, and a link or junction at the git
  folder's own name was not on the re-look's way (stop: the git folder), so the undo made a `.specs/roadmap.json` in the empty folder
  it led to — now `elsewhereNone` and `link`. The first cut counted any non-folder there as a link (`linkOnWay`), which turned
  `git init --separate-git-dir`'s `.git` file into "now reached through a link": only a symbolic link or junction counts at that name.
  The two-projects lines: the record judged once where the walk before put it, the other project's key no record that appeared, and
  `left` read over every project of the call. The VSS kept copy: a generic rule after the check (after-hook.js `pruneKept`) — a copy
  no item names goes — rather than a branch for one failure, so a refused write (the Windows read-only row) is covered too. Decided,
  kept and stated: a git folder git moved away still gets its record re-made at the old place (nothing reads it until a `git init`
  there, which then has it); 1.46's limit (a record lowered at a new git folder is the new place's) — fixing it means the floor
  following the project into whatever git folder it reads, keys remapped, a new write path. The 1.55 open items re-weighed: each is a
  report or fail-closed today (the made-anyway two copies, the old-name link, the case rename's carry, the races) — none a silence, each
  fix a new path through the replay.
  Review 1 (two reviewers, 2 HIGH, 3 MEDIUM, 3 LOW, one root under both HIGHs): **(a)** `left` taken over every project of the call hid
  the note of the project that lost the record — none at all where the record was untouched (two worktrees of one repository, the linked
  one repointed): per project again, the call-wide reading (`unreadAll`) kept for what may be written. **(b)** after a junction put at a
  git folder (or a nested project's `.git` linked to the outer one's), two records of the snapshot are one file: the merge wrote I's
  record over J's and J's own put back met "changed again since"; in the nested case the outer repository's entry for another project
  was lost — record changes grouped by file key, judged once (the one in its own folder; the rest `shared`), the "appeared" line of a
  record another project held dropped only where that project has a line (the first cut's drop silenced a project that joins a
  repository, record untouched — the parent's "appeared: kept"). **(c)** `as it was` over another folder's record wrote this one over
  it, labelled "put back as it was": `other` always merges. **(d)** the merge refused a record now with a junk entry beside the merged
  ones (`mergeable` on both sides): unmerged, where 1.55.1 put it back — the record now needs only the shape, its broken entries kept at
  their reading's level, the result checked by `holdsAll` (the guards' own reader both ways; `recordLowered` counts any broken entry as
  lowered) — and the meta follows a broken entry's level, so a key named twice (JSON keeps the last) can't leave the text naming a weaker
  one. **(e)** older: a record no project reads, its git folder's parent replaced by a junction to an empty folder, was made behind it —
  `gp`, `notThere`. **(f)** the double failure's line said "left in place" over a file holding the check's write — `keptOnly`. A
  record lowered in place in its own git folder is still put back byte for byte (row `sameEdited`).
  Review 2 (two reviewers, 5 HIGH, 3 MEDIUM, 3 LOW; repro scripts against the branch and the parent): **(a)** the merge parsed the whole
  text once per entry (`ratchetEntryOf` in a loop over keys): 3000 entries an agent adds outran the hook's 10 s and Claude Code killed
  it — no line, the guards left low. probe.js `ratchetReader` reads a text once (its broken level found once, lazily); the engine's
  merge, `recordLowered` and `holdsAll` take readers. A row times 10000 entries against parsing the same text (a yardstick on the same
  machine: under 100 parses and 150 ms; 64 s on review 1's code, 55 ms now). **(b)** the group's owner was the first `same` change even
  when it was a link (a nested project's `.git/.specs` made a junction to the outer one's: the outer record left lowered), and an
  untouched `left` change in a group with no `same` one made every change `shared`: only the changes that would write the record are
  grouped (`writes`). **(c)** the file key folded case where the file system does — a case-sensitive folder (fsutil) holding
  `repo.git` and `REPO.git` made two records one: the walk dropped the second (older than 1.56) and the grouping left one to the other's
  line. The key is now the nearest folder's identity and the rest as spelled (`entryKey`, the walk's dedupe and the grouping); an
  inode of 0 falls back to `fileKey` (the verdict pass replaced the identity by the unfolded real path — below). **(d)** older, which the CHANGELOG had called fixed: the projects in the other order (the main
  worktree first) — the linked worktree's snapshot never held the record, so it got no note: the snapshot keeps each project's
  records (`recs`) and a project that loses one another project held gets a `via` line. **(e)** engine: a revocation map holding null
  (or an own `__proto__` null) threw in `recordLowered`; deep nesting overflowed the indented write; a double byte order mark read
  "can't be read" by the engine and read by the guards; a record before with an entry that is no object left the record lowered where
  writing the one before back was safe — readers both sides, `shaped` only, compact output. Kept: a record now `{}` or `[]` stays
  `unmerged` (no shape to merge into; the guards read it broken, ask at least). **(f)** LOW: `mergedElsewhere` said "this project reads
  it" beside the note "no longer reads" (now "a project of this call"), `keptOnly` counted as undone ("What could be undone was put
  back" over a file nothing was put back into), and the merge began past the check's deadline (now `late`, as an undo). A fuzz of
  ~650k record pairs found no weaker output and no prototype pollution.
  Verdict pass (two fresh reviewers on the fix round, the repros rerun on both trees; review 2's findings confirmed fixed): **(a)** HIGH —
  `writes` left out a change the walk could not read, but the engine reads such a file again (up to 64 MB) and writes it: a record two
  projects share, lowered and padded past 32 MB, got both changes judged and the second "changed again since", the record left lowered
  (row `unreadGroup`). **(b)** the identity key itself: two folders reporting one dev:ino (ReFS / Dev Drive ids are not guaranteed
  unique, a cloned volume repeats them) would be one file — the walk dropping a record with no line, the dangerous side. The case
  finding only needed the real path unfolded (realpath.native spells each name in its own case), which never merges two folders; the
  SMB spelling of a local folder stays a second line (1.55.1's stated limit; the R4FIX `case+unc` row again expects it). **(c)** LOW —
  a `via` note counted as the holder's line, so a project joining the repository lost its "appeared: kept" line (row
  `viaBesideAdded`). Mutation pass 2 (26 mutants on the round's code): 19 killed, 3 more by rows added for them (a broken entry against
  an edit guard, an earlier revocation, a record before with no shape — each reached only with `other`, where `asWas` does not decide
  first); left: the tail folded (records' tails are fixed, other names come from the listing), the via filter of `gitVerdicts` (a
  record never takes git's accept), a null revocation in the record before reaching `recordLowered` (only through a journaled write;
  a throw there is reported), and the merge's deadline (a cost guard: an undo past it is `late` anyway). The engine's half: **(d)** HIGH —
  the quadratic was gone but some eight linear passes remained: 1.5 M junk entries (17.5 MB, under the walk's 32 MB) took 12 – 25 s and
  the hook was killed with nothing said (1.55.1 reported the case in 3.7 s: `elsewhere`, left low) — the merge's bound and time rule
  (`MERGE_MAX`, `MERGE_MS_PER_MB`, `mergeBig`; the repro now answers in 2.3 s). **(e)** MEDIUM — compact output fixed deep values on Node
  26 only: Node 18 – 24's JSON.stringify recurses and throws past ~4250 – 7000 levels, `the check failed on it` — caught inside the
  merge (null: `unmerged` / `elsewhere`, left in place and reported); the deep row expects either by what this Node can write (Docker
  runs 18 – 24). With the catch, the mutant that drops the record before's shape test is equivalent (a throw caught, `unmerged`). The
  fuzz (430 000 merges, B and C both hostile, Node 26 and 22) and a `recordLowered` differential (215 000 pairs) found nothing.
  Mutation pass 3 (the follow-up rows and the bound): every one killed — the walk's and the grouping's key back to the folded one
  (`caseOne`, `caseMoved`), an unread change kept out of `writes` (`unreadGroup`), a note standing for a line (`viaBesideAdded`), the
  bound dropped (U-20), the time rule dropped (U-21, a record under the bound with 300 ms left: added for it) — but the catch dropped,
  which only Node 18 – 24 can kill (Node 26 writes the deep row: the Docker run's deep row is its kill).
- **1.57** — what 1.55 and 1.56 stated of the after-check (the owner: everything left in the backlog). **(a)** 1.46's limit, a git folder
  replaced drops its record: kept through three rounds as "a new write path, keys remapped". No key moves — the project's path to its work
  tree's top is the same through the same `.git` —, so the record it read before and the one it reads now are paired by the folder holding
  that `.git` (`sites`), and the write path exists already: `raiseRecord`, writeSite's door split out as `onRecord`. After the undos, not
  in them: an undo may be of the same file (two records made one). **(b)** The inode: `rm -rf .git` then a copy in its place read as the
  same folder on Linux (19 – 20 of 20 runs in the Node 18 / 22 / 26 images and on a volume; tmpfs and NTFS 0 of 20) and the old record
  was written over the copy's — older, seen while measuring; hence the birth time (19 – 20 of 20 fresh Linux folders
  have the two equal), and a FAT slot id told apart, untested on a real FAT volume — and review 1 below: a birth time tells only one way.
  **(c)** The record's own `meta.approvalGuard` was outside `recordLowered`: the CLI's own write lowering it alone, entries intact,
  was accepted. **(d)** A value nested past some 4000 levels: `jsonText`; writeSite too, whose indented text grew with the square of the
  depth. **(e)** Two copies of a state after a move recorded as not made, the link left at a feature's old name, the case rename's carry,
  the races (an append or a trim beside an undo, two rotations, the 25 ms settle): each a lock or one check more, no new
  token in the replay. The link: only one to another folder of the same `.specs/`, removed as a link, asked again under the lock.
  **(f)** Kept by design: two lines for a hard link (two directory entries, two files to every reader), another repository's entries
  rising where the project now reads its record.
  Review 1, the engine (1 HIGH, 3 MEDIUM, 6 LOW; 1.7 M fuzzed record pairs found no lowering): **(g)** HIGH — the last pass matched the
  removed copy by content alone, so of two features holding one content it could remove the only copy: every gone file that held it must
  have been put back. **(h)** The carry read the record's text as bytes again, one BOM fewer than the guards: "holds the guards it held"
  over a record they read as broken. **(i)** Text that does not parse counted as "nothing to keep". **(j)** Counting the record's meta
  undid a session's revocation where the meta stood above the entries: writeSite now lowers it only with the project's own approval guard.
  **(k)** The logs' first lock was the feature's: a run waited behind a rename and was lost with the folder, and the lock's housekeeping
  made a `.specs/.gitignore` — a lock of the log's own. **(l)** A `.git` that comes to be in another folder was not followed.
  Review 1, the hook (3 HIGH, 5 MEDIUM, 5 LOW; the real hook over a matrix of 43 git flows on both trees, NTFS, ext4, a real overlay lower
  layer and 9p): **(m)** HIGH — the first birth-time rule made a folder of an image's lower layer another one at its first write (a record
  emptied there left in place, one whose git folder was deleted never made again); **(n)** HIGH — where there is no birth time a record
  made another file's was left: both now `"maybe"`, above. **(o)** HIGH, older — the nested worktree (`lostKey`). **(p)** A test row that
  called a deep record unwritable on Node 18 – 24; the second judging of a log met its own millisecond (17 of 40 runs on Node 22: `checkAt`
  is the next one); a folder deleted with its project got an entry in the repository above.
  Review 2, a verdict pass on those fixes (3 HIGH, 3 MEDIUM, 4 LOW; the same matrix, 41 flows more, a real overlay with `xino`):
  **(q)** HIGH — a padded record in the new git folder (the carry asked its size only after the door had read it whole, three times).
  **(r)** HIGH — (g) counted the files gone alone: a place filled again in the same call lost its content too. **(s)** HIGH — an inode of
  2^63 on had no identity in the new pattern, so a foreign folder got the record. **(t)** The key changed under the same `.git`; two
  keys of one record, the stricter one lost; `.specs/` moved aside (the rule of (p)'s last item keyed on it). **(u)** The link at a
  feature's old name undid a rename dev-spec itself had made: never where the journal's last move there is one into it. **(v)** A lock of
  the log's left behind kept a forged line in place.
  Review 3, a verdict pass on those (2 HIGH, 5 MEDIUM, 2 LOW; some 80 flows and a fuzz of 3,500 random topologies): **(w)** HIGH, older —
  two keys lost in one call (a nested worktree's `.git` removed and its folder renamed): deny to off, nothing said. Each lost key had been
  an attribute of one record change, the second overwriting the first: `settle`, a rule on the outcome, replaced both loops. With it: a
  stricter entry under the key the project reads no more, said "raised"; a main worktree's record not made again; a key lost in a record past
  8 MB, silent. **(x)** HIGH — the folders planted in the new git folder's `.specs/`. **(y)** The log's lock waits: one budget, records
  first. **(z)** (u) also kept a hand rename onto a name dev-spec had just freed, and (r) removed the state dev-spec had moved from there. A
  project emptied or replaced by a link to another repository got an entry in that one. Fuzzed again after: no silent fall in some 900.
  Review 4, a verdict pass on those (2 HIGH, 2 MEDIUM, 6 LOW; some 3,800 fuzzed cases): HIGH — `.specs/` moved aside in the same call as the
  folder, a link left: "is it still at its place" was asked before the undos (`projectGone` asks after them). HIGH — `settle` had no bound of
  its own. MEDIUM — the main worktree's record lost where the linked one alone is in the call. LOW — a raise of 3.7 MB on said not made; a
  `.git` respelled beside a record past 8 MB, said lost; an own entry raised under `.`; an approved lowering raised back by another
  project's carry. Two lessons: a question about the project's state is asked after the undos, and a new step brings its own bounds.
  Review 5, a verdict pass on those (no level lower than 1.56.0's anywhere; 2,423 fuzzed cases on the tip, 400 renames): HIGH, older — the
  key of a folder that isn't there was the path as typed (`gitSites`): made again by the undo below one renamed in letter case, or turned to
  a link, the project read its record by another — silent in 1.56.0, said "raised" after review 4. The rest LOW to MEDIUM: the approved
  sibling, the emptied folder, the repository made bare.
  Review 6, on those fixes (1 HIGH, 1 MEDIUM, 3 LOW; eight matrices of some 400 cases, 4,500 fuzzed on Windows and 4,900 on Linux): HIGH,
  from review 5's first fix — a missing folder was read by its new key ALONE, and its entry is under the old: the guard off for as long
  as it was missing, below a folder renamed in letter case or turned to a link (both keys now). MEDIUM, from its second — the strictest of a
  record's entries asked by a spread of them all: past some 120,000 it threw, and the whole check said nothing (a carry that throws is now
  that record's failure alone). LOW — the repository made bare (review 5's fix taken out); a new `.git` alone in the folder read as emptied;
  two records one file after the call, where the first project's "before" was taken for both and the line said raised what another's entry
  held. The lesson again: a reading replaced by a better one drops what the old one saw — add it, or prove nothing read the old. Its verdict
  pass on the two keys (17 flows of several calls, 17 unreadable or looping paths, 4,605 fuzzed cases on Linux): ship, but for one MEDIUM on
  the strict side — the user's approved lowering under the new key was raised back by the older entry when the folder went and came back (`y`
  above). Stated: an `init` run while the folder is missing writes nothing under its new key at `off`, so the older entry is raised when it is
  back; another project made at the old path takes the old one's entry — both said.
  Stated: a project folder moved inside its repository with no link left starts with no entry at its new path (the record's keys are paths);
  a `.git` pointed at nothing in one call (read at `ask`, said) and at another git folder in the next (nothing before it to hold); a forged
  state behind a link left at the old name of a feature dev-spec renamed in the same call is reported, left; a tracked file is put back where the
  project's path leads, through a link the call put there — and where the project's path is itself a link, turned in the call to another
  project, the undo puts the old one's files over the new one's, states the agent did not touch among them (review 4, older: their versions
  stay in the kept copies; told from a folder swapped for a doctored copy by nothing the check can see); a clone deleted with a file left
  behind, or with another folder made at its path, gets an entry in the repository above, which a project made there later reads (the safe
  side); a project's folder made again outside its repository, through a link, reads no record (its line says so); some chains of three
  moves in one call leave a state in its kept copy alone, said.
- **1.57, the guard's text** — 1.53's stated limits, after the after-check (1.54) had made the first question of each "does the after-check already put this back?". Triage ran every class for real before anything was
  written: what loses a state file alone, in a call that ends, was left to the after-check; what loses a feature's documents, a project the call does not name, or runs in the background was built.
  Two things were found by a run and by no list: the program held in a name with a switch right behind it (above), and the chain of climbs, whose cost a profile put in one line (taken back out of the two older readings by review 2's rule).
  - **Review 1** — three HIGHs, all in the accept for a clean-up: the PowerShell side took a second path, an automatic variable and a statement behind the first for the one folder it had judged; a link or a guarded project deep below the folder
    was never looked for. Two of the three accepts went back to the older rule, the third got its proof from the disk (above). The readings' misses were variations of shapes the notes claimed: a body in parentheses, a one-line loop over the
    arguments, a name given again for one command alone, a filter between two folders taken of an item.
  - **Review 1b (honest use, cost)** — seven MEDIUMs, each a false refusal or a cost this reading had ADDED: a name given what a block prints kept its old value too; a branch ended after the first command of the group behind a list; a text cut off a
    wildcard's item was read as the bare wildcard; a side that ends the script handed its value on; 30,000 looks at the disk behind a budget of 512 reads, and refusals past a bound where these notes said "undecided" — two claims that did not
    hold, both corrected above; four quadratic costs. **A new reading's bounds are its own promise: count every question to the disk, not the kind that was slow when it was written.**
  - **Review 2** — six HIGHs. Four were one mistake: a line the parent's two readings share, changed for the third (above). Two were in the accept: a filter whose value is a path, and the exception that outlived the loop it was
    made in; with them the folder named two ways. One MEDIUM: the second cut off a wildcard's text. Answered by giving the two older readings back their own lines, by one place for the accept, and by taking shapes out of it;
    a corpus of some 60,000 commands then found one more, a clean-up with a loop behind it, which is why the rest must be text nothing reads, and 56,000 random ones another: an unknown program behind the
    clean-up, whose own ask had taken the refusal's place. Stated, not built: a value tested before its use.
  - **Review 3 (the verdict pass, on the whole)** — no HIGH, no MEDIUM; some 260,000 verdicts against 1.56's with no weaker one but the clean-ups the disk proves, 993 of those accepted run for real in three shells. One LOW, fixed: the proof
    did not know dev-guardian's `baseline.json`, the one file the guards stand on it missed (another project's `.guardian/` a link into the folder). Stated: a text of fourteen climbs and a listing walks the drive from its root —
    2 s, 4.5 s the first time on a cold disk —, and archives looked for one by one in a project of thousands of folders cost 1.4 s; past the hook's time the answer is to ask, never to let by.
  - **The mutation pass** — 321 mutants over all of the round's code, each killed on the tree that shipped: 214 by the fixture's rows, the rest by the rows of 10-guards-state-more.js and 10-guards-whole-reading.js. What no row told apart got a row or was
    taken out (a dozen conditions another line already held). Asking "which row would see this?" found one false refusal nobody had reported: past the folders the disk is asked about, the third reading refused a command that may, as the two
    before it do — an ordinary loop over some hundreds of folders.
- **v1.8** — projects of that era hold only a generated ROADMAP.md (no roadmap.json, steering/ or `.state.json`); the save hook
  served them, hence the `RE_AUTOGEN` marker in the project rule.
- **v1.11** — `/init`, `/status`, `/doctor` and `/commit` collided with the built-ins (a bare `/doctor` ran Claude Code's while
  our own messages said "run /doctor"); they became `/spec-init`, `/spec-status`, `/spec-doctor`, `/spec-commit`.
- **1.14** — the observe hook (harness-observed evidence). Since then a feature folder named `templates` (made before 1.14
  reserved the name) is still a feature to the save hook.
- **1.15** — `.specs/tracks/` (track packs) skipped by the save hook, with the same exception as `.specs/templates/`.
- **1.22 review** — the save hook loaded the engine on every Write / Edit anywhere; now only past the plain path check (173 →
  68 ms median per edit, `node -e 0` ≈ 61 ms). tasks.md / change.md saves stamp `lastEditAt` (`recordSpecEdit()`).
- **1.23 review 5 (M12)** — the working agents named Bash alone, leaving them shell-less on a PowerShell-only Windows (they could
  only answer NEEDS_CONTEXT).
- **1.23 review 5 (M8)** — `sessionProject()`: the hooks read the payload `cwd`, in a git worktree its own copy of `.specs/` — the
  edit guard asked though the tasks were approved, the stop gate saw no activity, the SubagentStop gate looked for the report
  where the implementer hadn't written it.
- **1.24** — the 55 command descriptions cut from 11,013 characters to 5,530; a real session still listed 15 dev-spec commands
  with no description.
- **1.24 review 6** — hooks/hook-utils.js. **C3 / A4:** a UTF-16 roadmap.json / .state.json (Windows PowerShell 5.1) read as
  UTF-8 by the approval, guard and stop hooks — the approval and edit guards read "off", the stop gate saw no activity (the engine
  and the CLI enforced them); the server's `approvalMeta` refused an unchanged spec_init setting on a UTF-16 roadmap.json at deny
  as a guard-down (meta unknown). **C-I9:** the aliases became readers of their full command (they had drifted).
- **1.24 r6 I-I1** — the save hook stopped refreshing ROADMAP.md / SPECS.md: ~75 % of it was the refresh (272 / 423 / 725 ms a
  save at 10 / 50 / 150 features → ~130–180 ms).
- **1.24 r6 I-I4** — the Stop hook's claim pre-filter (hooks/stop-claims.generated.json).
- **1.24 r6 (I2)** — the observe hook's walk stopped at 12 levels: a `_Verify:_` run deeper below a nested project was never
  logged.
- **1.25.1 review 7** — SessionStart probes before the engine loads (median of 15, Windows: a repository without `.specs/` 145 →
  56 ms, `node -e 0` 54; a dev-spec project unchanged, ~178 ms). **Exec form** for every hook — measured on Windows 11 (median of
  15, the observe hook on an irrelevant Bash call): exec 57 ms · Git Bash 98 · Windows PowerShell 5.1 395 · pwsh 7 348; the
  minimum Claude Code became 2.1.139 (released 2026-05-11: "Added hook `args: string[]` field (exec form)…"; `claude plugin
  validate` 2.1.295 checks the schema). **finding 5:** `parseProjectDir` / `fileUriToPath` / `unexpandedVar` in hook-utils.js,
  shared with mcp/server.js — the hook read a `file:///…/projA` as a relative folder while the server accepted it, so
  `spec_approve {projectDir: "file:///…", force: true}` went through at ask.
- **1.26 — the context diet** — the 55 commands folded into 22 (the phase commands into `/spec`; the umbrella names keep the
  prefix — `/spec-setup`, `/spec-review`) and `disable-model-invocation: true` on all but `/spec` and `/spec-bugfix`: the
  model-visible listing went to 776 characters (5,718 before: 46 commands' 4,707 + the skill's 1,011). spec-verifier split from
  the reviewer's verify mode, so each per-finding dispatch loads ~3 KB instead of the reviewer's whole prompt (and an inherited
  Opus would have multiplied the cost of N parallel verifiers: `sonnet`).
- **1.27 — one project rule** — until 1.26 there were four variants (the engine's `isDevSpecDir`; the stop / plan hooks' — +
  classification.md and dot folders; the observe / spec hooks' — + a generated ROADMAP.md; the guard's `devSpecWithoutRoadmap`)
  and two walk-ups (the guard's and hook-utils' `nearestSpecs` took the nearest `.specs/` of ANY tool; the stop hook's
  `nearestDevSpec` the nearest dev-spec one): a `.specs/` holding only a classified feature was a project to the Stop and observe
  hooks but not to the edit guard or the status line, and another tool's `.specs/` in a monorepo package hid the dev-spec project
  above it from the guard. mcp/lib/probe.js replaced them; the readers moved there from hook-utils.js; the guard and stop hooks'
  cruder `/^[\\/]{2}/` network test (it read `\\?\C:\…` and `\\wsl$\` as network) gave way to `isNetwork`. Cost: ~1.4 ms to
  require it from a hook (a one-line module: ~0.6); every hook's fast path stayed where 1.26 had it (median of 21 and 31
  interleaved fresh processes, time in the process, Windows, Node 26: 0–4 ms apart, inside the run-to-run spread; bare node
  27 ms, the fast paths 31–47 ms either way).
- **1.27 — the claim scan on a one-byte text** — one em dash, curly quote or emoji in a closing message cost stopClaims ~110 ms
  and the pre-filter ~30 ms more, and a wide character only inside a code fence left the prose two-byte too. guessLang still
  reads the prose itself (its INF lookahead names “ — ~8 ms on a wide text, once a process). Measured (the Stop hook in a project
  with an unverified tick, median of 21 interleaved fresh processes, Windows, Node 26): a claim with an em dash 344 → 273 ms,
  with an emoji 339 → 277 (an ASCII claim 245 → 249); a triggered message without a claim, with an em dash, 84 → 74; no trigger
  word 51 → 50. The CLI left cli/dev-spec.js (now a 44-line entry point) for cli/main.js, cli/commands.js, cli/run.js and
  cli/git.js.
- **1.27.1 — one runner** — the six hooks each carried their own stdin reader, once-guards, safety net, `finish()`, payload parse
  and catch (13 % of the hooks' code lines were duplicated, 0 after): hook-utils.js `runHook` / `finish` / `payloadOf` / `eventOf`
  / `probe()`; hook-utils.js loads the probe on first use. Measured (Windows, Node 26, a loaded machine; 31 rounds of fresh
  processes, 1.27.0 and 1.27.1 copied side by side, their order alternating): every fast path's median within ±5 ms of 1.27.0's
  (a p25–p75 spread of 20–50 ms; time in the process 35–55 ms either way, `node -e 0` 30), the engine paths too (SessionStart
  in a project 230 → 208 ms, a Stop claim 287 → 247, ExitPlanMode 174 → 165 — noise, not a gain); requiring hook-utils.js
  costs ~0.7 ms over an empty module. The engine's `isNetworkPath`, `unexpandedVar`, `expandHome`, `guardTargetPath` and `approvalEditTargets` became
  the probe's functions (they had been copies).
- **1.30 (review 8)** — **ds-security finding 3:** the approval hook's dot-glob pre-filter (and the engine's copy of it), the edit
  guard's path-word regex and its `find … -delete` branch, the guarded-file regexes, the hook's `.specs`-parent regex and the
  trailing-separator trims rescanned a run from every start: `echo =.=.…` (120 K characters) ran the approval hook 16.7 s against
  its 10 s timeout, so the guard-down behind it went through (exp4 / exp9 of the report: the regex alone 3.5 s at 64 K; the guard
  hook 4.1 s on an 80 K command outside any project). Every scan is linear (the rule above): at 64 K the dot glob 2.8 s → under 1 ms,
  the path words ~2 s → under 1 ms; a sweep of every regex the hooks run on payload text, and of the engine's lexer at its 64 K cap
  (pumped with ~80 token pairs), found no other super-linear one (the lexer: ~0.1–0.2 s at the cap). **ds-maint finding 1:** every
  hook exports `decide()`; the MCP suite's hook tests run in-process (`hookIn`), real processes kept for stdin, the safety net,
  oversized payloads, preloads and timing. **finding 4:** renamed copies the duplication guard couldn't see — the observe hook's
  pre-filter, the approval hook's MCP path reader, verb list, approval-tool and guarded-file regexes, server.js's `RE_DOTDOT` — are
  probe.js's / hook-utils.js's one copy; hooks.json's verbs (`[Ww]rite`) were case-sensitive, so `mcp__x__FILE_WRITE` never reached
  the hook: the matcher is built from `MCP_FILE_VERBS`.
- **1.30 review 8** — `allowed-tools` pre-approved two writers (`/roadmap`'s `spec_roadmap`, `/spec-report`'s `spec_metrics`,
  both writing with `write`) although the 1.26 rule was read-only tools only: dropped, and a test reads every command's list
  against tools/list's `readOnlyHint`.
- **1.31** — `omitClaudeMd: true` on spec-critic and spec-verifier (google/elephant-goldfish-model's reviewer isolation): a
  fresh subagent had no conversation, but every CLAUDE.md file still loaded — the author's context in the reviewer's.
- **1.32** — a sixth agent, spec-ui-reviewer (Shopify's Helix UI gate): the visual review needs a reviewer that sees only the
  images, so it is no mode of the code reviewer (which keeps CLAUDE.md and reads the diff).
- **1.36** — the review panel dispatches the same agents with a `model` each; no agent file, hook or matcher changed (the
  SubagentStop matcher still gates the implementer and the simplifier only — a reviewer reports no run).
- **1.36.0 review 1 (FC-6)** — the observe hook passes `tool` for a PowerShell run (the line gains `"tool": "PowerShell"`; a
  Bash run's line is unchanged): the PowerShell tool's passes are logged only with an explicit exit code while its failures
  always are, so the fast check read "failed on its last run" after an unlogged pass — its note now says why
  (tasks-and-evidence.md → The fast check).
- **1.41.0** (the gardening round) — the observe hook passes the payload's `duration_ms` (PostToolUse and PostToolUseFailure,
  optional: "tool execution time in milliseconds, excludes permission-prompt and hook time") as `ms`; a project check's run gets
  a timings line (the friction budget). Nothing reaches the new code before the pre-filter: 10-guards-hooks-cost is unchanged.
  No hook, matcher or agent tool list changed: spec-reviewer gained a prune mode (its description +9 characters, 222 of ~250)
  and spec-implementer a fix round's `### Causes` block and the METRIC-line rule — prose (tasks-and-evidence.md → Subagent-driven
  execution).
- **1.42 (B142-13)** — the hooks' raw readers below `.specs/` took the approval hook's 1.41.1 rule (a regular file only; probe.js
  `readRegularJson`): a FIFO roadmap.json held the guard and Stop hooks to their timeout, and a FIFO tasks.md left one async observe
  hook blocked in its open per Bash call (Claude Code never kills an async hook). Where absence relaxes, checked site by site: a
  folder / FIFO / link roadmap.json in the guard is the user's default (the parent: off for a folder, a hang then a pass for a
  FIFO; a link took the user's default since 1.41.1 — review 1, R1-PERF-3), in the Stop gate
  the user's option (equal for a folder); a link / FIFO `.state.json` is no activity and a non-regular tasks.md sends the observe
  hook to change.md — the engine reads all of them absent, so the pre-filters stay supersets. 12-lifecycle-read-gate.js's tracer
  exempts `recentActivity`, `mentioned` and `readTasksText` no more.
- **1.42 (S9-c)** — the observe hook's SubagentStop entry, the plugin agents' cost recorder (engine/agents.js came first, S9-b).
  The design read the transcript in the engine; the critic moved it to the hook (the engine never reads a path outside the
  project) and cut time and feature attribution (tasks-and-evidence.md → History). Built on the integrated branch after B142-13,
  whose regular-file rule it uses ([INT-8], [INT-12]: an async hook is never killed, so the reader opens no FIFO). One finding of
  the build's own count-only probe: Claude Code writes an API error it reports as an assistant line of its own (`<synthetic>`,
  `isApiErrorMessage`, zero usage — 392 of 1,149,180 lines in 8,676 local subagent transcripts, every one so marked, the last line
  of 12 of 4,440 dev-spec ones), so the reader counts it neither as a turn nor as the model (the engine would have left the model
  out). Rows: 10-guards-hooks.js (the reader, decide, a linked transcript, the worktree), 10-guards-hooks-cost.js (the async pin,
  the POSIX FIFO and swap rows), 10-guards-probe.js (the engine-load row), 12-lifecycle-read-gate-scope.js (the scope),
  12-lifecycle-read-gate.js (the maze's linked `.execution/`), 09-evidence-agents.js (the matcher property).
- **1.43** — 23 commands: `/spec-garden` (user-typed, `disable-model-invocation: true`, `allowed-tools` spec_doctor only), a
  command of its own rather than `/spec-doctor --all` — the fold would load the garden's protocol, dev-guardian's checkup
  included, into every per-feature doctor run; the user asked for one command. Nothing is added to the shared listing budget.
- **1.45 (D0)** — hooks.json's 1.45 text in one change (10 entries → 15, 8 hook files → 11), before the features that fill it
  (the autopilot, the read-only review), so their chains edit their own files only. The tests read entries by place
  (`PreToolUse[0]` as the guard, `Stop[0]` / `SubagentStop[0]` as the gate, the observe recorder as "the second entry"): a new
  entry put first would have passed them on the wrong one — they find each by its hook file now. AUTO's and RO's designs each
  wanted a UserPromptSubmit entry; the integration composed them in one neutral dispatcher (`prompt-hook.js`), not in either
  feature's file. The disjointness property was asked as "pairwise disjoint"; the shipped edit guard and approval hook overlap on
  every shell and edit tool by design, so it allows that one pair, with its reason, and fails a stale allowance.
- **1.45 (E2E)** — a seventh agent, spec-e2e-tester (batuta's tester), and the e2e pass. The design gave it `Read, Glob`, the
  server-level `mcp__playwright` and a deny list of three node-side tools; its critic cut that to the exact page-tool list: the
  deny list was already stale (Microsoft's README names `browser_run_code_unsafe`), a namesake server registers under the same
  name with file-upload and write-anywhere tools, and `Read` beside untrusted page text and off-origin navigation was an
  exfiltration path. A SubagentStop check "no PASS without its screenshot" (M4) is deferred to 1.46: it keys on the reply's
  table (an output) and reads another product's argument; 1.46 also gets ONE fail-closed PreToolUse hook on the tester's
  browser inputs (the origin, the screenshot's folder), the one property that turns both prose rules into decisions. Review 1
  (R1-PROSE-01 / -03 / -04 / -05): the critique asked for three unfenced limits in the pass and its cut text kept one — the
  pass now names the screenshot's write reach and page JavaScript's origin reach, reads `--isolated` as the profile it is,
  says it was not yet run against a real browser server, and 17-docs.js pins the tester's one-origin rule by its own words.
- **1.45 (AUTO)** — the autopilot fills D0's placeholder. Its design keyed the stall limit on a signature of the feature's files
  (`.state.json`, tasks.md, `.execution/` entries); the critique found the observe hook appends every `_Verify:_` run there, so a
  failing loop never stalled — progress became a tick count with `best`. A real `claude -p` run showed `stop_hook_active` stays
  true for the rest of a turn after one continuation, tool calls included: the gate keyed on it would have gone silent after the
  first push (F1) — under a grant it reads its own last answer. Cut from the design: `all` (crossing checkpoints, to a later
  round: 1.47), `off`, the `commit` refusal, the feature inferred from the status line, the per-Stop permission-mode check (away with
  `ask` outside bypass mode), and one shared status-token reader for the gates and the pause — one predicate for two rules whose safe
  sides are opposite.
- **1.45 fix round 1 (the hooks)** — R1-HOOKS-1 (HIGH): under a grant, a gate's record that could not be written silenced the
  gate on a turn's FIRST stop — the stop where the shipped gate blocks a false "done" (a model's background shell holding the
  grant open with FileShare.Read was enough on Windows): the design had read "a gate in trouble never blocks" onto a gate whose
  answer was fine, so it now keeps the shipped reading. R1-HOOKS-2: one fixed read-only base name in a shared POSIX /tmp let
  another account's folder void every review of this user's — the base carries the uid, a refused folder is named. R1-MERGE-01:
  the autopilot's stop list, written before LG's and RO's stops existed, missed both — the texts now name the section, never a list.
- **1.46 (AUTO)** — the checks 1.45 owed in an interactive session, measured on Claude Code 2.1.335 (three stream-json runs, an SDK
  host): each 1.45 assumption held or erred toward the human, but one fact was worse than stated — a background agent that
  finishes while the turn runs reports MID-TURN with the running turn's prompt_id, and 1.45 ended the grant there telling the model
  "the user wrote" (reproduced on 1.45.1: the autopilot died at the first agent that finished mid-turn). A1 keys the report on its
  two inputs. Cut from the design: a second end message for an untracked report (A2) — its branch reused the carry-over's
  predicate to pick a message (one predicate for two rules) and its text was false for a verifier the grant saw start and for a
  pasted notification; one reworded `offContext` true for every end replaced it. A3 (a launch record for the last-message window)
  cut by the owner; UserPromptExpansion cut a second time (it runs after UserPromptSubmit, floor unknown, and the namesake it
  would close does not arise in `-p`). Away at `ask` (B1): the design read the grant for the approval hook through `grantOf`,
  whose prompt_id mismatch REMOVES it — an enforcing, fail-closed hook reading through the fail-open, destructive reader; its
  critique replayed a parallel wave on the prototype (the second agent's approval after the first one's carry-over got `ask` and
  ended the autopilot silently) and cut the reader to `awayRaise` (by session, never removing). The raise landed after GUARD's
  floor, in the one order of the effective level (the floor in `rawLevel` → FX1 / FX2 → the raise → `onLevel`); its read gated on
  "some level is ask" (the integration text had it ungated; the critique's cost row needs none at off, at deny alone, for a dropped
  call — the same decisions, only ask levels are raised). The mutation pass found the mixed sets the single-project rows missed:
  an off candidate beside an ask one (raising from 0 judged it at deny) and FX2's ask with no project at ask (the gate's `s.level`
  half) — each has its row. The raised deny first shipped the deny reason as is, closing `(meta.approvalGuard: deny.)` while the
  roadmap said ask; the owner ruled it false for a user who checks (item 8): the hook passes the raise as a fact (`away`) and the
  reason closes with one clause, `awayRaised` — the deny at meta deny unchanged.
- **1.46 (E2E)** — the e2e pass's first run against a real browser server (@playwright/mcp 0.0.86, three `claude -p` walks): run 1's
  dispatch said "measure via browser_evaluate" and the tester passed a response time (the tester's rule now holds "whatever the
  dispatch says", and the dispatch never says how to check); run 1's relative folder made the server create `.execution/` with no
  `.gitignore`. The design's fence read the dispatch's first URL from the tester's transcript, a closed list of every argument, an
  in-hook deadline and `"onFailure": "block"`; its critic cut it to the four rules above — the transcript layout is undocumented
  and allowed `blob:`, the closed list breaks on the server's cadence, a timer can't preempt a synchronous read, and the network
  filename the design realpathed opened an SMB connection. The integration left `onFailure` out (the floor not proven to strip
  it). The `filename` rule's absolute-only form costs run 1's four relative screenshots: the dispatch names the folder's absolute
  path. Once GUARD's X-1 sent every other MCP server's tool to the approval hook, D0 met the approval × e2e overlap: kept, with
  a witness per pair (the 1.45 row checked `Bash` for every pair, which the browser names never hold). The mutation pass found
  one gap the list had called equivalent: WHATWG gives a `blob:` URL its inner origin, so the scheme check stays in the hook.
- **1.46 (RO)** — 1.45 kept untracked files by name only, so a reviewer's formatter over a feature's still-untracked files read
  clean: the fingerprint now hashes them last, all or nothing inside the start's 3.5 s (a partial map would cost every stop
  after a degraded start its prefix again; an early-exit predictor would be a new bound that hides), and the stop reads the
  start's set alone. F5: a record folder removed mid-review lost the controller's note (`mine` was false) — the stop re-creates
  it. The critique's changes: the controllerVoid clause (an untracked path, like an already modified one, can't be restored from
  git — "as at HEAD" read as "delete it"), the prose remedy for programs that rewrite untracked files (git-ignore them),
  event-keyed test clocks (a per-call clock depended on how many hook samples `git init` writes: 14 on Windows / trixie, 13 on
  bookworm / alpine), RU4 counted under the folder's real path (an 8.3 alias counts 0 on both sides), the link-retarget row, and
  two guards with no effect deleted (`only.filter` at the stop, `a.untracked &&` in compare) — with a third the same way (b's
  untracked keys are a's by construction). "Mid-turn too" stayed out of the user-facing prose (one `-p` run); the tamper-proof
  record, the first-pass signal from RO's records, C1 / C2 / C4 / C6 / C7 / C8 / C8′ were cut again, C3 stated, C5 waits for a
  real void whose `Cause:` names a probe or scratch write.
- **1.47 (D0)** — 1.46.1 stated that a prompt the model scheduled could grant the autopilot; the 1.47 round measured it (M2b:
  a CronCreate of the grant line fired and granted, no origin field) and the harness's own framings (P1, P3: sentinels, loop.md's
  text mid-prompt), so the design's text test (a fired prompt that starts with the line) was cut for a property of the session
  (H1): a pending task — the Stop's `session_crons` — refuses every grant line. The fence came from the e2e fence's pattern and
  kept its fail mode; the critique's design read `tool_input.prompt` only, the integration walks every string and key (a field
  Claude Code adds or renames), splits lines both ways (grantLine reads to the next `\n`; a `\r` or U+2028 ends a line for a
  reader that splits on every terminator) and adds the `\u` disjunct to the pre-filter (JSON can spell the flag only that way
  too) — its escaped-backslash test keeps a Windows path from parsing every call. The record is presence made by one exclusive
  create: the design's temp-twin-and-rename let a planted twin block the write. No sweep of old records in the test runner: one
  older than its age bound could be a live session's, and removing it fails open. B0.1 (whether a peer's message could carry a
  grant line) took one run of two `claude -p` sessions: framed, so SendMessage stays out of the fence. `rawLangOf` moved from the
  e2e fence to hook-utils (one reader for both fences' language; the duplication guard).
- **1.47 (the run)** — `all`, `run`, the last run's record and the end's bell and notice. The design's grammar read the mode words
  anywhere and granted a question that quoted the flag; the critique made it strict (any other word refuses — `/executeTask demo
  --autopilot please`, granted by 1.46, is refused). Its run went on to the next feature over a pause while a review agent still
  ran (the next feature's edits would void it): such a pause ends the run. Its "pause with no tick ends / a stall ends" became
  one predicate, two features in a row with no tick; its dependency rule (`percent === 100`) became statusNext's `finished`. Cut
  from it: the cycle rule (a dependency must be finished first, so a cycle can never run out of order), the `checkpoint` /
  `feature-start` / `halt` events, the head and ref movement, a run history and its trim, `run report --all`, `--write` in the
  checks sentence (it writes tracked steering), the settings.json watchdog snippet. The integration found the checkpoint rule
  named only the section left — a turn ticking two sections' tasks named one — and named a section on a step back: it names
  every section a push moves forward past, whole. The end notice's order (written before the grant goes) and its removal at any
  prompt came from a notifier's reading: a Stop-time reader that sees neither file knows no end is coming.
- **1.61 (the run history)** — the user's ask (2026-12-22): every run kept and how long a run should take. 1.47 had cut "a run
  history and its trim, `run report --all`" for scope, not on a finding. Built: an end line's time, `runs.jsonl` (written at the
  NEXT start, so a run that never wrote its end is kept too), `run report --history`, the pace and the plan's estimate. The
  record's format moved to v2 (the fixture); v1 lines still read (no time: no pace from them).

### Guard mode
- **1.13** — guard mode (`meta.guard`, `hooks/guard-hook.js`), first written up with the catalog / drift / restore notes.
- **1.14** — the stricter `"scope"` level.
- **1.16 verify NEW-3** — a network Write target's realpath opened an SMB connection to the host the agent named before the
  permission prompt (a hang, NTLM on Windows): `networkPathInside()` decides on the text.
- **1.21.1** — ONE notion of code (`isCodeFile`): the scan's `CODE_EXT` had been a short list and the guard kept its own broad one
  — a PowerShell project scanned empty and its tests gate never passed. **1.21.1 review:** a `.sql` / `.ipynb` in a test folder
  not named like a test is a fixture. **review 2 / 3:** the test-code scan still reads a fixture a test plan's File column names
  (the file, or the folder directly holding it).
- **1.22 review** — every file under `testdata/` is a fixture.
- **1.23 review 5** — MultiEdit, a tool Claude Code no longer has, left the matcher (its payload is still read). **L21:** an NTFS
  stream suffix and Git Bash's `/c/…` were read as no code / outside and allowed — `guardTargetPath()`.
- **1.24 review 6 (C-I8)** — the forced-approval note was printed on every code edit; now once per session.
- **1.25.1** — "changed" became next_action's `approvedContentSame` (trailing spaces, final blank lines, a "\r\r\n" file
  normalized to LF keep the approval covering). **review 7, finding 8:** the shell tools — `sed -i src/a.ts`, `cat > src/a.ts
  <<EOF`, `Set-Content src\a.ts`, `tee`, `cp x src/a.ts` — edited code with no prompt. **finding 9:** at a monorepo's root, a
  guarded package's `.specs/` didn't guard its files.
- **1.27** — the edited file's candidate is the nearest DEV-SPEC `.specs/` (the probe); a network cwd is never walked up the
  share, as the engine's sessionProject (the observe hook's walk had climbed to the share root).
- **1.30 (review 8, integration C14)** — `rm -rf src` passed both plugins' guards (dev-guardian only warned) while `sed -i
  src/util.js` asked: a folder holding code is a code target (`guardFolderCode` / scan.js `folderHoldsCode`), for every removal and
  move spelling the guard reads.
- **1.30.1** — on win32 `echo x > src/MAIN~1.JAV` (or a Write there) edited src/Main.java as no code (`.JAV`) and PowerShell's
  `Set-Content src\a.ts. x` wrote src\a.ts as no code: a target holding `~<digit>` is read through its real path, a shell target also
  as Win32 trims it (Human approval guard → Windows' own readings).
- **1.36** — level tests (scope + protected tests, engine/protect.js): the decision before the stale / tests-phase / spike answers,
  deny under `meta.approvalGuard: deny` (the edit guard's first refusal, + `userNote`), `.specs/<feature>/tests/` out of the "specs"
  allow; the hook now reads EVERY target and prints the strictest answer (the first ask won — `sed -i src/out.ts test/a.test.js`
  showed the scope ask and the protected test went through on a yes); tasks.md parsed once per call. The design's git readings
  (`git rm` / `checkout --` / `restore` of a protected test) were cut before shipping: git stays the user's, finish names the result.
- **1.36.0 review 1** — level tests read only the last segment for a glob and named a file by `isTestFile` on its text path:
  `sed -i … tes?/auth.test.js`, `rm [t]est/…`, `cart.TEST.js` and an edit through a junction passed at deny. The target is read
  by its real path, a glob anywhere, folded membership; the lists of a feature whose tasks are all ticked count until its finish
  (the generic ask had answered, under deny too).
- **1.36.0 review 2** — a FOLDER target with a glob above its last segment (`rm -rf tes?/unit`, `*/unit`, `packages/*/test`) was no
  code for `guardFolderCode` (it reads the last segment only) and left by the not-code allow before the protected-test decision ran:
  at level tests a target with a glob anywhere skips that early allow (and is not-code after the decision when no protected test
  matches). The lift line named the first holder by folder name — an old feature all ticked, never finished, whose lift never
  ended: it names an unlocker that lists the file, else the first unlocker, else a holder with open tasks.
- **1.36.0 review 3** — a lift is in force until a `protect <file>` record again (round 2's open-tasks rule made the line's last
  fallback — a feature with every task ticked — record a lift that was never in force: the user looped); the lift line keeps its
  order (tasks-and-evidence.md → Protected tests, History).
- **1.36.0 review 4** — the lift line's last fallback (no open task anywhere) is the holder listing the file with the latest tick,
  no longer the first by folder name (an old all-ticked feature, whose lift then stood unseen).
- **1.38.0** (chain P) — `isTestFile`'s three test-harness conventions reach the guard: a `__mocks__/` / `__fixtures__/` file and a
  Cypress `*.cy.<script>` are test files — allowed at the scope level (`test-file`) and in Phase 4 (`tests-phase`), protected at
  level tests (markdown-and-trace.md → Test code and file reads, the blast radius).
- **1.42 (perf-1, DS-PERF)** — the hook called `guardCheck` once per (target, project), each in a read-cache scope of its own: every
  feature's tasks.md and `.state.json` read again per target (a 16-file `sed -i` on 200 features: 6,400 reads, ~13 s as a process —
  past the 10 s timeout, so the edit passed with no guard answer). One scope per project now, the fold unchanged; hook-only (guards.js,
  the facade and i18n untouched). Cut in critique: an engine-side check of many targets on one plan (with the scope and the
  task-blocks memo, 16 targets already cost ~the 1-target time + ~20 ms each at 200 features) and a 6 s deadline that asked (a
  policy change for a fail-open hook, and a partial plan would silently allow a protected test) — reopen with a real edit past 3 s. The equivalence
  property drives the review's legit commands, the monorepo / CI corpus (moved, verbatim, into mcp/tests/guard-commands.js) and
  the controller's package and `dupes --json` writes ([INT-3]) through both folds. A scope over two projects is equivalent on
  ordinary layouts (its mutant survives; the doc line above says where it is not).

### Human approval guard
- **1.14 F2** — the human approval guard (`meta.approvalGuard`, `hooks/approval-hook.js`, `approvalGuardDecision()`); the lexer
  and the guard-down actions came with the feature's review.
- **1.21 F1b** — the MCP server enforces the same decision outside Claude Code (elicitation). **1.21 review A4:** `{plain: true}`
  — a runnable line without Claude Code's `!`, a deny reason that doesn't mention it.
- **1.22 review — the unquoted forms** (all allowed at deny before): cmd's `/c` and pwsh's `-Command` words lexed as a script
  (`cmd /c node cli\dev-spec.js approve alpha tasks`), `Start-Process` / `saps` / `start`, `find -exec`, `winpty` and `flock` as
  launchers, `flock -c` / `script -c` scripts.
- **1.23 review 5** — **Monitor** joined the matcher (an approval through it went past a deny-level guard); a Write / Edit of
  roadmap.json or a `.state.json` became a guard-down; `unparsed` (fail closed) and `too-long` (an approval after the first 64 KB
  went through at deny); more forms allowed at deny before — `cmd //c`, `$env:ComSpec` / `%ComSpec%`, the launchers strace …
  catchsegv (**L20**), `sh -c` positionals, `powershell -EncodedCommand`, the CLI fed to `node -`, globs (`devSpecGlob`), `trap
  '…' EXIT`. These notes had said auto mode may skip an "ask"; it can't (code.claude.com permission-modes / hooks).
- **1.24** — +tdd / +ai turned off became a guard-down; a Write / Edit of a harness-observed log too.
- **1.24 review 6** — **C4:** the hook checked only the payload `cwd` and the anchors while the CLI acts on `--project` >
  `SPEC_PROJECT_DIR` > `CLAUDE_PROJECT_DIR` > the nearest `.specs/` above its cwd — a session started in a subfolder, `cd "<P>" &&
  node … approve`, `SPEC_PROJECT_DIR=<P> node …` went through at deny: `approvalProjects`; a project on a share had no approval
  guard. **C5:** `.specs/./roadmap.json`, `.specs/alpha/../roadmap.json`, `roadmap.json::$DATA` and an 8.3 short name
  (`STATE~1.JSO`) went through: `editTargets`. **C7:** the CLI with an unreadable subcommand (`$(echo approve)`, `$A`, `"$@"`,
  xargs). **C1:** `node '<cli>' --% approve …` approved at deny (the lexer read `--%` as the subcommand; the PowerShell tool's own
  guidance suggests `--%`). **C-I10:** `partial` — a partial payload exited 0 (allowed). **E3:** track removal (`spec_add_track
  {remove}` into the matcher). **C2:** `merge-state` onto a state file. **C6:** a forged `observed.jsonl` line turned a reported
  run into a verified, observed one. `specsWriteActions()` (was roadmapWriteAction) read every shell writer on the three guarded
  files; `gitWriteTargets()`: `git checkout HEAD~1 -- .specs/roadmap.json` brought back a roadmap.json with the guard off.
  **A4:** NULs taken out of a BOM-less UTF-16 roadmap.json before its raw `"approvalGuard"` is read.
- **1.25.1 review 7** — **NotebookEdit** and other MCP servers' file tools joined the matcher (**finding 7** —
  `approvalEditActions()`). **finding 1:** text fed to a shell (`shellFedScript()`). **finding 2:** `{approve,}` was cut into
  three commands and read as no CLI call — braces inside a word stay in it; `cliSubcommandGlob()`. **findings 3 / 4:** ONE reader
  of a simple command's file operations (`shellSegOps()` — globs, variables, folders, extractors, links, `specs-arg`).
  **finding 4:** the edited path's real path on every platform (`ln -s .specs sx` then `Write sx/roadmap.json` went through).
  **finding 5:** the MCP `projectDir` read by the server's own parser. **finding 6:** an engine failure past the pre-check asks
  (`failClosed`; it exited 0 — allowed). A missing roadmap.json while features exist: decided, fail closed (ask).
  **finding 11:** the threat model, said as it is in every doc; the known limits listed.
- **1.27** — the candidate projects' `cd` targets go through `probe.nearestProject` (the folder itself with any `.specs/`, else
  the nearest dev-spec one above, ≤ 64 levels); it took the nearest `.specs/` of any tool, ≤ 40.
- **1.30 (review 8)** — dev-guardian's gate joined the guard: at deny, an agent overwrote `.specs/guardian.cjs` with a stub
  printing exit 0 (recorded as the CLI's own observed pass), ran `baseline update` or wrote `.guardian/baseline.json` to clear a
  failed gate, or pointed `DEV_GUARDIAN_CLI` at a stub — all allowed. Now guard-downs while a check runs the gate (rules in
  guardian.js, one-line hook points in guards.js).
- **1.30 (review 9)** — **HIGH:** a dev-guardian action switched the fail-closed fallback off: it made the action list non-empty,
  so `approvalUnparsed()` never ran, then `guardianGuardFilter` dropped it without the check — `dev-guardian baseline update; eval
  node <cli> approve … --force` (and the launcher's, a `DEV_GUARDIAN_CLI=` prefix, `X=approve; … $X`) went from 1.29.1's ask to
  allow; PowerShell's `…; iex "node <cli> approve …"` and an MCP move of `.guardian/baseline.json` onto `.specs/roadmap.json` from
  deny to allow (the first hit returned); `git restore .specs/guardian.cjs` lost its feature-folder reading. The filters run as each
  reader returns, dev-guardian's file is `guardianFile` (added, never in place). **MEDIUM:** `.guardian/` as a folder destination
  (`cp … .guardian/`, `rsync`, `mv evil .guardian`, `git checkout -- .guardian`, an MCP move) was unguarded with the check:
  `guardian-baseline` now. **3a:** a nested project's files named from the folder above (`cp evil sub/.specs/guardian.cjs`) were
  judged by the outer project alone: the folders a command's words name are candidates, each candidate judges with its own meta.
  **3c:** `RE_PARTIAL` names `guardian`. **3b:** 8.3 short names in shell commands — a known limit (listed).
- **1.30.1** — **3b closed:** on win32 `cp evil SPECS~1/guardian.cjs`, `cp x SPECS~1/roadmap.json`, `echo x > GUARDI~1/BASELI~1.JSO`,
  `node …/DEV-GU~1.MJS baseline update` were allowed at deny (a shell word read as text), and so were Win32's trailing dots —
  `Set-Content .specs\roadmap.json. x` (PowerShell 5.1 and 7, cmd.exe: roadmap.json written; checked on Windows 11) — and a Write of
  `SPECS~1/newfeat/.state.json` (editTargets read two levels: the new folder hid the alias). Windows' own readings (above): the 8.3
  rule, the trim, the deepest existing folder's real path — probe.js, one copy (files.js `realPathLoose` is the probe's now).
  **A glob onto dev-guardian's launcher** (`cp evil .specs/guard*.cjs`, `echo x > .specs/*.cjs`, `cp evil .s*/guardian.cjs`) was allowed at
  deny with the check — the known limit "a glob write onto either file", whose baseline half review 9 had closed (`guardianHit`):
  `launcherGlob`. **A folder's stream designation** (`cmd /c 'echo x> .specs::$INDEX_ALLOCATION\roadmap.json'`, .NET's
  `[IO.File]::WriteAllText` there) wrote roadmap.json past the guard at deny (the edit tools were caught through the real path):
  `winPathTrim` drops it.
- **1.36** — the guard ladder (`GUARD_LEVELS`, + tests): lowering from tests is a guard-down, judged against the EFFECTIVE level
  (`DEV_SPEC_GUARD_DEFAULT` while `meta.guard` is unset — an `init --guard scope` under a default of scope / tests read as a raise
  from off), and the human's line names the level asked for (`init --guard off` was printed for a lowering to scope). A protected
  test's lift (`spec_feature unprotect`, `feature unprotect`) is a guard-down with its own sentence (it fell through to "lower
  undefined → undefined") and its file and reason shown bounded; `RE_APPROVAL_VERB` gained `unprotect` and `--remove` (a globbed CLI
  path running `add-track … --remove` — an existing gap — was no candidate).
- **1.36.0 review 3** — a protected test's accept (`spec_feature {action: "protect", accept: true}`, `feature protect <f> <file>
  --accept`) is a guard-down (setting `accept`) on every path — MCP, elicitation, the CLI through a shell; `accept` joined
  `CLI_SWITCHES` (the hook's lexer must not read the file after it as its value) and `--accept` `RE_APPROVAL_VERB`.
- **1.41.1** — the guard's globs were RegExps built from the glob, a `*` → `[^/\\]*` (devSpecGlob) / `[\s\S]*` (shellGlobRe): a
  program word or a path segment of k stars and a letter, tested against the short fixed names, cost ~C(n + k, k) — 12 stars
  0.4 s, 16 stars 5 s, 18 past the hook's 10 s timeout, and a timed-out PreToolUse hook lets the call through (the approve after
  it went unguarded at deny). One matcher now, `globMayName()` (Human approval guard → One reader of a simple command's file
  operations); the hook at 40 stars answers deny at once (10-guards-hooks-cost.js, in a child process with a timeout).
- **1.41.1 review 1** — the same hook-timeout class through three more inputs. **S1-F1 (HIGH, introduced):** the new matcher read the
  WHOLE glob again on every name asked and built a RegExp for every set (V8 caches none of distinct sources): a set-heavy segment under
  brace expansion (`cd x; cp x .specs/{a,b}…*` and 16,000 distinct sets, 48 K) took the hook 10.7–17.9 s, twice the parent's 5–8 s — a deny it had
  answered went past the timeout. **S1-F2:** `indexOf("]")` from every `[` of a run with none — quadratic, under braces an 8 K command
  past the timeout (pre-existing). **S1-F3:** `A=$A$A` doubled a tracked value, read again by every path after it — 321 characters, 22 s
  (pre-existing). **S1-F4:** a 33 K-literal segment threw in the parent's RegExp (ask at deny), now deny. Fixed by reading the glob
  in one pass without a RegExp (the code units it takes, the validity by hand, a `]` looked for once), tokens and RegExps made only
  where a name reaches them, each segment read once per path (`shellSegReader`), and tracking's growth bounded (one count against
  the read limit: too-long — review 2 split it into `shellBuilt` / `shellWork`); the sweep replaced `/[^\\/]*$/` (Rename-Item of a 64 K name: 12.5 s) and `/[\\/]+$/` (a 64 K slash run copied into
  .specs/: 8 s), and bounded a long cd folder put before every path (54 K: 14 s). And the net the review proposed (its Q4): **the
  deadline** (Human approval guard → The deadline), the decision in a worker, ask past it.
- **1.41.1 review 2** — **R2H-F1 (HIGH, older):** a FIFO named roadmap.json under a folder a command `cd`s into kept the worker in
  one read; the main thread printed `ask` at 6 s, but Node joins its workers at exit, so the process outlived Claude Code's 10 s and
  the call went through (Linux; on Windows a WSL FIFO or `.specs` linked to `\\.\pipe\`). Sized by the threat model to a cheap
  hardening: rawLevel and the rule's ROADMAP.md head open only a regular file (`openRegular`) — on Linux; the WSL FIFO stayed open
  until review 3 (its lstat throws: rawLevel opened on a throw, the head had no lstat); the rest is a known limit. **R2H-F2
  (introduced by round 1):** the growth bound counted every re-read against the 64 K read limit and refused legit monorepo commands
  of 3–4 K: what tracking BUILDS is bounded now, the paths' reading by a measured work bound of its own, the cd folder folded.
  **R2H-F3 (introduced):** past 16 M the payload was read as a partial one (the session's projects only) — the worker decides on it
  whole. **R2H-F4 (older):** `withPositionals` built k × |argument| characters — bounded, too-long. **F5** the edit guard keeps
  ed680c92's targets on the legit corpus; **F6** the heap limit pinned as numbers; **F7** silent after a level-0 report.
- **1.41.1 review 3** — **R3H-F3 (MEDIUM, introduced by round 2):** rawLevel opened roadmap.json when its lstat THREW — through
  `\\wsl.localhost\` a Linux FIFO's lstat throws EISDIR and win32 opens with no `O_NONBLOCK`: ask at 6.2 s, the process ended at
  10.3 s, past the timeout. A throw now reads as gone, never opened; probe.js `head` takes the same lstat first (a FIFO ROADMAP.md:
  10 s → 36 ms). **R3H-F1 / F2 (HIGH / MEDIUM):** brace expansions over a long tracked value and a long `cd` fold read far more than
  the work charged — past the deadline, so the hook asked where 9966bffc refused. The owner's ruling: a command built to be slow for
  the guard's readers may ask at the deadline instead of deny (never silent, never past the timeout); the bounds and `cdJoin` are not
  tuned again — the shapes pinned to ask or deny by the deadline. **R3H-F4 (LOW):** the cd folder's own bound and pt's two
  too-long sentences pinned; a swap between the lstat and the open stays a documented race.
- **1.44** — B142-14, the payload held more than once (the main thread's string, the worker's clone, its parse), measured
  with the hook run as hooks.json runs it and `process.resourceUsage().maxRSS` at exit: 71 MB at 1 K characters, 373 MB at
  60 M, 639 MB at 60 M two-byte on Windows; 60 / 345 / 588 MB on Linux (Docker, Node 22). Stated (The deadline), no code:
  `WORKER_LIMITS` bounds only the worker's heap.
- **1.45 GUARD-CHECKOUT** — found by the round's LOOP designer and reproduced end to end by its critic (the hook as a process on a
  project at deny, then the real git run): `git checkout HEAD~1 -- .` passed silently and left roadmap.json without its
  `approvalGuard` — the 1.24 r6 C2 end state, by C2's own command respelled (`:(literal).specs/roadmap.json`, `:(top).specs`),
  and by the commonest restore an agent runs (`git checkout -- .` over an uncommitted approval). Two causes, one class: the
  pre-filter saw no dev-spec word, and the engine read each pathspec as a shell path (lesson 7: a second reader of git's format
  with no differential). Rated MEDIUM, HIGH-leaning; fixed in its own commits (Git's pathspecs). Two departures from the critique,
  each by probe: an exclude is matched with case (its "case-blind" honour would have allowed `:(exclude).SPECS`, which git keeps),
  and `[.]specs` stays allowed (git's wildcard pathspecs match whole paths: it reaches no file — `[.]specs/*` covers). The honour
  rule keys on the project (`opts.project`) as well as the critique's include condition: `git -C .. restore … -- .
  ":(exclude).specs"` matched the critique's wording and reaches `.specs/`.
- **1.45 FX1 (review 1, R1G-1..13)** — the first reader claimed more than it held (never looser than 1.44: the parent read no
  pathspec): seven HIGH shapes each restored roadmap.json at deny, end to end — an exclude honoured after a cd the tracker could not
  follow (it reset the folder to the payload cwd), a backslash read as a separator where Linux git reads an escape, a pre-filter that
  dropped `src/..`, `$'.'`, a Windows path to git, Start-Process and PowerShell arrays, the brace bound dropping the rest of a word
  (since 1.25.1 for every shell writer), `-C` unread by the hook, checkout-index and git aliases. The owner's ruling made one
  property of it — uncertain ⇒ covering — and a legit oracle came first (1.41.1's lesson): the guard tests' literals and 4,001 real
  git command shapes from the owner's session logs, judged with every candidate at deny. Built: the folder's certainty (`ctx.lost`,
  `ctx.moved`), an exclude only from an unmoved folder or an absolute last `-C` (stricter than the ruling's "a cd it could not
  follow": a FOLLOWED cd may fail — `cd ..; cd x; cd ../proj` — so none counts), the work tree as a root, the backslash read both
  ways, the lexer's substitution marks, braceExpand's `.over` and its linear search, the pre-filter property row, an on-disk "outside" check (gone in FX2) on the
  disk for R1G-9 (a text-only "outside" would take a link to the project for another folder), `pathspec-file`. Stated, not built:
  projects below git's folder that no candidate names (R1G-1's nested shape, R1G-5's root), a failing followed cd, loops, functions
  with their own subcommand, `archive | tar`, the ref movers (R1G-13). The legit cost, measured: none of the guard tests' 496 literals
  (each in Bash and PowerShell, both readings) the parent allows is refused; of the 4,001 harvested commands one more is (`for f in a b; do git checkout --conflict=diff3 --
  "$f"`: a loop's variable the reader does not reduce). Backlog (the owner, 1.46): a ratchet — an approval-guard level a file
  rollback cannot lower, recorded outside the project's tracked files — would end the git-restore class for good.
- **1.45 FX2 (review 2, R2G-1..10)** — FX1's three new accepts each had a namesake that lowered the guard or deleted `.specs/` (an
  "outside" folder whose repository's work tree is the project; `clean -e .specs` negated by `-e '!.specs'`; a substitution's value
  read as `""`), and the exclude was honoured after folder moves no reader follows (PowerShell's `cd..`, `$null = Set-Location ..`, a
  DEBUG trap, an alias). The owner's ruling (lesson 5 — a mechanism with new HIGHs in its next review: go back, and move the wrong
  shape into an explicit user action): the accepts came out (R1's reading), the exclude counts in LOOP's printed redo restore alone
  (`gitRedoExact`: the whole command, word for word, its `-C` the project's text), uncertain ⇒ covering everywhere else — an unseen
  value (`ctx.unseen`: kept beside the tracked text, so no other reading changed), git or its words held in what the command defines
  (maybe-git covers), the hook past each of its bounds (`truncated`) and on a folder it cannot place (`unplaced`: the engine judges —
  a blind ask, the first try, asked about 150 of the owner's 4,001 legit git commands). Found on the way: the pre-filter lost every
  backtick (`git checkout HEAD~1 -- \`pwd\`` passed at deny on every tree — `gitTickWrite`), and the property row read a copy of the
  hook's pre-check (it reads the hook's own now), and a PowerShell assignment's right side was never read as a command (`$null = git
  restore … -- .` passed at deny on every tree — the namesake of FX2's own "an assignment runs no variable"). Kept, a departure: a LITERAL empty pathspec is no path (git refuses it; the text
  pre-filter cannot see it); every `""` a variable or substitution gives covers. The legit oracle, both readings: the guard tests' 992
  literal rows and the 4,001 harvested commands — 0 looser than the parent; newly refused vs the parent: the FX1 loop variable and
  one PowerShell `git -C $wt checkout --detach …` whose `$wt` is `Resolve-Path`'s output (uncertain on purpose).
- **1.45 FX3 (review 3, R3G-1..7)** — the owner's stopping rule: a finding older than the round is stated, one the round made is fixed
  with the smallest change. R3G-1: the redo's restore is honoured only as a command of its own, and subagent-execution.md §7 now
  says so where the controller reads it ("run it ALONE, as its own tool call…"; T-L1 pins the clause, T-L1g both halves: the printed
  restore alone is allowed, chained with the commit / piped / redirected / after a cd / assigned it is refused). R3G-4: the 64 KB
  tail check reads with the hook's own `candidate()` (moved into hook-utils.js; approval-hook.js uses it) — one predicate, its
  backtick writer test included. R3G-5: getopts' row. R3G-6: a duplicated fragment. Stated (older): R3G-2 (a variable re-assigned
  in a form shellTrack does not follow keeps its stale value — Known limits names the forms; "within one command it is read" came
  out) and R3G-3 (`unreadable()`'s spellings are the limit of `unplaced`).
- **1.45.1 (security)** — Claude Desktop installs the plugin and runs none of its hooks: `SPEC_MCP_APPROVAL_HOOK=on` handed an
  agent's `ask`-level approval to a hook that was not there, and with no elicitation the call ran unasked. The server keeps the
  hand-off only where the plugin's `${CLAUDE_PROJECT_DIR}` came expanded (mcp.md → `HOOK_ABSENT`).
- **1.46 X-1** — the approval guard judged another MCP server's tool only by a file verb in its name and its path-named keys (3
  levels, ≤ 32 values): Playwright's `browser_take_screenshot {filename: ".specs/roadmap.json"}` wrote roadmap.json at deny, and so did
  a key no list knew (`out`), a value five deep, a 4,583-character path, a path holding a line break, and another server's
  `spec_write_file` (the matcher's dev-spec heads let it through). The matcher takes every MCP tool but dev-spec's own plugin
  server's (a cost choice: 85 % of the MCP calls in the owner's sessions); every string is read, unbounded; files only without a
  verb (covering for every tool refused 35 of the owner's 228 real MCP calls, files only 0); the hook's early exit keeps the e2e
  screenshots off the engine. The legit oracle (4,001 harvested and 1,686 literal commands, both sides) refused the same rows on the
  parent and with X-1. Its review 1 (FX1-X1): R1-MCPX1-02 (HIGH, older than X-1) — the hook read a `file://` URI only without a
  query or a fragment, Node's `fileURLToPath` reads both, any %-encoding, `%2e%2e`, `file:/C:`, `C|`: a screenshot named
  `file:///…/.specs/roadmap.json?v=1` was silent at deny; both readings now, the pre-check's too. R1-MCPX1-01 — every
  string read cost ~4 fs calls: a 50,000-cell sheet passed the deadline (an ask with no project at all); the decision's memo
  (above) makes it O(distinct folders) with no count bound. R1-MCPX1-04: "answers exactly as the engine does" was not true of the
  `truncated` ask — stated and pinned. R1-MCPX1-05 / -06: rows that kill the pre-check's `~\d` and `%2e` mutants (inside a `file:`
  URL a `%2e` is decoded by the pre-check's text reading anyway; the row is a link NAMED `%2Especs` — its namesake, a link named
  otherwise, is stated above) and the e2e fence's one-project and no-`path.resolve` mutants (the latter on POSIX).
- **1.46 RATCHET** — the guards lived in a tracked file: `git reset --hard`, a branch switch, `git stash`, an archive or an older
  `.specs/roadmap.json` put back lowered the approval guard, the edit guard and the evidence mode, and a restored `.state.json`
  revived a revoked approval — the 1.45 readers refused the forms they could see, never the ones that move a ref. The guards' floor
  (The floor, above) keeps the strictest settings each repository has seen, and the full revocations, in its common git dir.
  Its critique (W1–W3, R1) made the walk go on to the root (a decoy `.git` only adds a site), refused a `.specs` there that is no
  plain folder, recorded only explicit values of a parsed roadmap.json, and put the revocation cut in ONE `.state.json` reader
  (`stateData`: 24 raw reads in 12 files converted, a source guard). Every new row fails on the parent; the mutation list's 41
  mutants are all killed (M36 — a raise recording a bottom value — once T25 was added for it; M18, the FIFO commondir, in a Linux
  container).
- **1.46 fix round 1 (RATCHET, R1-HOOKS-01)** — review 1 found a revocation rewriting a record it couldn't parse from `{}` (the broken
  text's deny and every other entry dropped: a rollback then read off) — a revocation now leaves such a record byte for byte and says
  "not kept" (`recordWhole`, `unparsed`); doctor's S3 printing the TRACKED level as its rewrite (after a rollback: `off`, a lowering)
  — it names the level the guards act on; a lock planted in the record's folder keeping a project guarded before 1.46 unrecorded with
  nothing said — doctor's guard-floor says it (the raise's answer through W2's reporter; no new guard rule); and under the away grant
  the actions read at the raised level (a no-op `init --approval-guard ask` refused as "from deny to ask") — read at ask, decided at
  deny. Stated, not built: a sub-project renamed or moved (any command) starts a new key ((g) widened; no refusal of `mv`, Q2).
  Then (the coordinator's ruling on FX1-RAT's namesake): a READING's raise in one project dropped another project's entry that is no
  object, and recomputed the record's meta from the valid entries alone — that project's reading went broken → none (off after a
  rollback). A raise now carries every entry it does not own as it is and never lowers the record's meta (RB rows; a set — init — then
  still rewrote keeping the entries that are objects: fix round 2 made it carry them too).
- **1.46 fix round 2 (R2-GUARD, R2-REST)** — review 2 found two older HIGHs and the namesake of fix round 1's rule. The approval
  hook's main-thread `file:` decode (FX1-X1's) read an escaped backslash's second half and the letter after it as a JSON escape and
  dropped both, so a URL naming a guarded file through a backslash read as another name and the call passed the pre-check — the
  decode keeps `\\` whole (one regex pass,
  no callback) and decodes every %-escape with one native `unescape`, a superset of both readers' names again (R2-GUARD-01); its
  cost, a JS callback per escape (5.6 M on a 16 M payload), is COUNTED now — 0 callbacks, 2 passes (R2-GUARD-05). The shell
  reader took Git Bash's two-slash switch (`//H`, `//J`, `//Y`: MSYS turns a leading `//` into `/`) for an operand, shifting
  mklink's link and target and xcopy's source and destination — `shellOperands` reads `//x` as a switch, as `restScript` already
  read `cmd //c` (R2-GUARD-02; the legit oracle and a two-slash set: nothing newly refused). A SET — init in project A, the user's or
  the agent's raise / `--guard tests` the hook lets through — dropped project B's broken entry and recomputed the record's meta
  from the valid entries (B read off after a rollback): it now carries every entry it does not own and holds the meta while the
  record holds an entry it can't read whole (R2-GUARD-03, RS rows; a record that doesn't parse is still rewritten). Words: the
  `unparsed` note says spec_doctor names the init line when run in the project whose entry can't be read (R2-GUARD-04); awayGuard
  says a command too long to read is refused under away and what asks even at deny waits for an answer, whoever gives it
  (R2-REST-01). Rows only: the execution median's no-value guard, the symbolic-ref sentence, a refused record folder's VOID note
  (R2-REST-03 / -04 / -05). R2-REST-02 (the code-span class) went to the 1.47 backlog.
- **1.46 fix round 3 (R3-DSD, the last)** — review 3 found the namesakes of fix round 2's two-slash rule: three more readers test a
  switch's TEXT with one slash — xcopy's `/S` `/E` and robocopy's `/S` `/E` `/MIR` (the recursion: a copy into `.specs/` with a file
  filter went through at deny) and cmd's `cd /d` (the engine's cd tracker and hook-utils `RE_CD`: the folder a delete after it runs
  in, and the sibling project an approve runs in) — each reads an optional second slash, nothing else (R3-DSD-01). `RE_CD` /
  `RE_ENV_SET` missed a cd or an assignment right after the quote that opens a script (`cmd /c "cd ..\B && …"`): `"` and `'` joined
  their prefix sets — more candidates only (R3-DSD-02). Both older than the round; the reviewer verified both forms (legit oracle:
  0 diffs). Fix round 2's meta hold read the record AS READ, so the user's own init that rewrote its own broken entry, a second init
  and web's own init in a monorepo left the meta at deny with nothing broken any more (R3-DSD-07): the hold now reads the record as
  it will be written. Rows that kill review 3's two survivors: a `%5c` separator in the `file:` decode (N6) and lower-case `//h`
  `//j` `//y` (N4) (R3-DSD-08). Stated, no new rule: the Windows file-copy and delete commands review 3 found unread — a recursive
  delete, a copy log, a copy's own wildcard reading from Git Bash (R3-DSD-03 / -04 / -05, older: the 1.47 backlog reads the
  Windows file-writing commands as a class, uncertain ⇒ covering).
- **1.46.1 W4** — dev-guardian 3.22's baseline scan flagged writeSite's three writes (the record's `.specs`, its lock, the
  record): the triage reproduced a set and a raise writing a record into another project's `.specs/` through a planted `.git`
  file's gitdir `commondir`, both hooks silent. Fixed on the writer (The floor → W4) — the walk's commondir held to git's own
  shape (`objects/` + `refs/`) was not the rule: an agent makes those folders as easily. The garbage-only `.specs/` left (i).
  Its review (R1461) found the check bypassed by a check-then-write race — a junction in the commondir's path flipped after the
  check (6 of 6 runs won; a PowerShell junction loop beside `dev-spec init` in 1.2 s) → the pinned real path and the re-read
  before the write (0 of 4,000 attempts); the note names the folder (two LOWs the patch made: doctor's S3 remedy looped on a
  record of another shape, and a `steering/` in the record folder froze it with a note pointing elsewhere). A record under
  a name no project reads (`.specs/guard-record.json`) would end the class whatever the race; it was not taken in a patch: the
  record IS a `.specs/roadmap.json` so that every reading of the guarded name covers it (The floor → What says it).
- **1.48 WIN** — the Windows file commands 1.46 stated as limits (R3-DSD-03 / -04 / -05), and the dash switches its fix rounds'
  replay found, read as a class (Windows' file commands). The reading before stays whole under the new one: no reading is taken away,
  and a differential run on random commands against 1.47 checks it. Two of the design's pieces
  replaced a reading instead — a lexer change, a wider switch pattern both guards share — and were quieter at the hook: cut; so was
  the critic's own cut where it dropped xcopy's recursion (kept). The folder a recursive delete runs in is read again for each name:
  it pays the work bound, and is read without the command's variables (either way a refusal had become the deadline's ask). A
  folder copied into a feature's folder from Git Bash, a legit row of 1.46, is refused as from PowerShell (the owner's ruling).
  **Review 1:** the readings added spent two shared bounds, and there the guard WAS quieter — the second operand reading took a long
  destination past the deadline (deny → ask: R1-WINDOWS-01, its destination now pays the work bound), the delete's two took the
  file-system reads a later path needed (deny → silent: R1-WINDOWS-02, none now; no random command has a file system behind it, so no
  fuzz saw it). A delete in `.git/` reaches the guards' record (R1-WINDOWS-04). The two accepts the review offered — inside
  `.execution/`, a robocopy name with a variable's sign — were not taken: a fix round adds no accept to a guard. **Review 2:** the
  first fix closed the instance (the delete's reads), not the class — the copiers' second reading spent the same 32 (deny → silent
  again, R2-WIN-01): `ctx.moreDisk`. Ask of every reading ADDED what it spends of what the others share.
- **1.49 HOOK** — the pre-filter read a command with its backslashes taken out (`approvalPlain`: an escape inside a word), so a Windows
  short name after one no longer started a word and the command was dropped unread, silent at deny: `approvalCommandMayBe` tests the text
  once more with them as blanks, `mayShortIn` finds the name wherever it stands. **Review 1 (HIGH):** the wider test also gates the
  NESTED scripts, read on the command's own state: one 1.48 left unread (a regex with an escaped dot, `HEAD~1`) now moved the folder and
  the variables of the command around it, and a removal after it went silent. Such a script — `approvalReadBefore` says no — is read on
  a copy of the state (`readScript`): lesson again, what an added reading SPENDS. **Review 2 (HIGH):** that fix gave it file-system
  reads of its own, asked while the text was still being read — behind a link that never answers, what the text after it refuses came
  too late: none now, its short names by their rule alone. What an added reading spends is TIME too. Two of the engine's bounds with it: an operations list
  spread into a call threw past ~125,000 (the hook asked, at deny), a copy into a brace list of folders paid its destination once a name.
- **1.49 SHELL** — 1.48's leftovers as one piece (Windows' file commands → 1.49 SHELL). The design took back four refusals as false; run
  for real, two of its accepts let the spec state go, and its real-path question, asked at once, let a refused command through by time (a
  link to a dead share: 21 s). The critic's cut kept one accept, a closed list of words, and asked the file system last. **Review 1 (two
  HIGH):** the accept went the way of every other (a variable, a word an expansion splits, xargs, a project below node_modules): OUT, as
  the critic's own rule says; and "last" was last in one project's reading — with two guarded projects the first one's question held up
  the second one's refusal. What an added reading SPENDS, once more: the third reading's mirror and move took the second's reads.
- **1.50 SHELL, the stuck worker** — the round opened on two HIGHs 1.49 had stated (PowerShell's remover with its own filter, a network
  folder that never answers) and found a wider, older one while trying the first for real: PowerShell's lists (above). The first draft
  changed the shipped reading in two places (the short switches, a wildcard folder cut to the one above it): a fuzz with the round's own grammar
  (lists, loops, listings) caught both — an added reading is added, a word table included. And a worker Node joins at exit is ended
  with the process, its answer written. Review 1 (REST + GUARD, 23 findings): the one accept lost three classes in its first review
  (a leaf searched below, the 8.3 filter, a junction) — cut, back to 1.49's rule, as the stopping rule says; the loop's reading ran
  in the edit guard's run and spent its shared work bound (an added reading in a SHARED run spends: `ctx.collect` returns first); the
  remover's filter asked the file system and missed a nested project — read by its text, as the listing is. The fix round's own slips,
  caught before review 2: a row inserted before a line's `//` comment hid three rows behind it (the mutants survived — a surviving
  mutant is first a question about its row), and the hook's end of a stuck worker was nearly reverted on a recollection of Claude
  Code's documentation (JSON on exit 0 only) — this note's own record of a real try outranked it. Review 2 (REST 9 + GUARD 12) found
  two HIGHs the round made: an ASK an added reading gives is a decision too — it returned before the folders `ctx.later` keeps for the
  end, and a deny of 1.49 became an ask (R2-GUARD-01; ask what an added answer pre-empts, not only what it spends); a listing's split
  names spent the short-name reads (R2-REST-01). And two claims of the round that held for one shape: "over several lines" (a pipeline,
  a foreach and a listing read their last line alone, R2-GUARD-03) and "glued switches" (`rd/s/q` read `q` as the program,
  R2-GUARD-04). Its rows had been vacuous: a split count compared with itself, a list's answer with one name's — both refused for
  another reason; each row now fails on the tree before its fix. The fix round's own first draft added a command-wide pair bound
  whose row used one name repeated (two paths, the bound idle: the mutant survived) and a group-stack test no answer needed (32,000
  fuzzed commands the same without it: reverted).
  Review 3 (GUARD alone, on review 2's fix round) found three HIGHs that round made: the whole list read IN PLACE of the pipe's line
  (a list whose first line is a command gave no strings: R3-GUARD-01 — read both, never one for the other), a group's end at a `)`
  where a statement's end was meant (a second group of the same statement read by nothing: R3-GUARD-02 — name the boundary the rule
  is about, here the statement, not a character near it), and the added readings' folders asked BEFORE 1.49's (R3-GUARD-03 — an added
  reading that asks the file system must ask after the parent, in the hook after every project's). Older, made true: the pre-check
  never woke on a glued remover with a bare wildcard (R3-GUARD-04: the claim "glued on" held only for commands that named `.specs`),
  `$o=` was one spelling of the left side (R3-GUARD-05). Introduced, cured: the whole list's cost, mostly the same glob asked the same
  names per folder (R3-GUARD-06), a quoted word with a blank split as glued (R3-GUARD-07). The fix round's own drafts dropped a `|`
  and an after-a-comma condition from the statement's end (no row needed them: a `,` word ends the walk anyway), and a `${o}` branch
  of the assignment pattern the lexer never reaches.
- **1.53, a chain of assignments (R3-PS-08)** — one PowerShell command near 64 K made of one chain of typed assignments, judged for 12
  projects, met the hook's deadline under load (asked). The record blamed `psAssignForms` read per segment; a profile and counts did not:
  the time went to reading the words behind a link again at each link, as the arguments of a program the guard doesn't know (the square of
  the length), and, with the type apart or several names, to reading the same right side twice a link, twice more at each (4,544 paths for
  eight links; a chain of 400 characters took seconds, or overflowed the stack). `psRightSides` walks the readings instead of calling one
  inside the other: 66 paths for those eight links, a few more per link whatever the spelling. Through the hook on a loaded machine
  (medians of 7), 64 K for ONE project: no answer before (the worker ran out of memory or stack: asked), 0.7 s now; a short statement
  costs what it did. Stated limit: for 12 projects the same chain still takes about 6 s there — each project reads the command anew, at
  2–3 times an ordinary 64 K command — so it can still meet the deadline, and is asked.
  The one answer that can change is a refusal as too long (`too-long`) the repeats themselves caused, by spending a bound the whole
  decision shares: the statement is now read whole and answered for what it holds (with the bounds lifted in both, 3,200 long chains
  answer the same).
  Lessons: the first version was 1.5 times SLOWER on a script of short typed statements (time the ordinary command, not the worst one
  alone); the second one's skip rule let a removal through that 1.52 refused — the statement's own spaced spelling holds the next lines of
  its list, its right side does not — and 8,000 random commands, 14,831 harvested from the tests and 33 mutants had all missed it: a
  cross of every spelling of a link with every ending found it, and the same cross over the operations themselves one more. Sharing the
  readings between projects was not tried: removedFolders changes an operation it reads.

### Claude Code integration
- **1.16 C** — the status line (`dev-spec statusline`), user defaults, MCP annotations and the plan-mode bridge (`spec_import
  {text}`, `hooks/plan-hook.js`); its review fixes added `statusNext()`'s cheap gates and the parity test.
- **1.23 review 5** — the status line maps a git worktree to its checkout (`worktreeProject()`, as the hooks).
- **1.25** — `REQUIRED_ONE_OF` exempts a steering import from `path` / `text`.
- **1.25.1 review 7** — the status line loaded the whole engine in every folder (136–220 ms a render); the lazy facade and
  `statusProbe()` put the empty line at about Node's startup (~65 ms against ~140 ms, Windows). `--print-config` in a plugin's
  cache folder: the plain path broke at the first plugin update — `statuslineCommand`. `destructiveHint` had been on
  `spec_feature` alone: 11 tools then (backlog, milestone and depend were separate tools — `spec_roadmap_edit` since 1.26: 9
  now, and 12 read-only, not 14).
- **1.27** — `statusProbe()` is the probe's rule, not a copy of `isDevSpecDir`; the plan hook walks up through
  `probe.sessionProjects` (it looked at the cwd itself only). The render moved with the CLI split: cli/commands.js
  `statusLineRender`, run first by cli/main.js.
- **1.29** — the dev-guardian launcher, `.specs/guardian.cjs`: a generated script rather than the status line's `node -e`
  one-liner, which did not fit a project check's 500 characters.
- **1.30 (review 8)** — the launcher's lookup became one function the launcher carries (`findDevGuardian`); installed_plugins.json
  first (the cache's newest numeric folder ran an orphaned or another project's copy, and a commit-hash folder read as version 9);
  DEV_GUARDIAN_CLI only a `dev-guardian.mjs` and only the gate's subcommands forwarded (it imported any file with any arguments:
  `DEV_GUARDIAN_CLI=…/dev-spec.js node .specs/guardian.cjs approve … --force` recorded a forced approval at deny); the launcher
  verified before every run and recorded run (`launcher-changed`), an earlier version's replaced (`GUARDIAN_LAUNCHER_PAST`).
- **1.30 (review 8, ds-maint finding 5)** — the status line loaded the whole engine after every message in a project (+158 ms over
  `node -e 0`), its most frequent engine load: the render cache (Status line above).
- **1.33** — the diff base: dev-guardian 3.8.0's test-integrity check reads a change only with `--diff-base`, so `finish --run`
  passes the feature's base in `DEV_SPEC_DIFF_BASE` and the launcher appends the flag for a 3.8.0+ install (the command string
  unchanged: the 1.29 contract). A launcher edit: the 1.30–1.32.x text's sha1 joined `GUARDIAN_LAUNCHER_PAST`
  (`guardian-launcher-1.32.cjs`).
- **1.33 review 5** — `plainRefOk` let `head` / `ORIG_HEAD` / `FETCH_HEAD` through (`head` is HEAD on Windows): every pseudo-ref
  refused, any case. A 1.32 engine reads the 1.33 launcher as changed and its fix reinstalls 1.32's: the mixed-versions note above,
  the release note, and `launcherChanged` names a newer dev-spec from now on.
- **1.33 review 6** — review 5's suffix rule refused any branch ending in `_HEAD` (`fix/detached_head`): only git's pseudo-refs as
  whole names now. `launcherChanged`'s PT / ES aligned with EN's "instead" ("em vez disso", "en su lugar"). The diff base is never
  skipped (tasks-and-evidence.md → History).
- **1.30.1** — the cache's blind spot: for up to 10 s a change OUTSIDE `.specs/` the line reads didn't show (a Phase 4 test written —
  "write the tests" stayed; a `.specs/` made nearer the cwd; a worktree's mapping): the render reports its outside paths and the
  entry signs them, the probe's folder is compared at each read, a mapped render keeps 2 s.
- **1.42 (perf-5, DS-PERF)** — a status-line miss within the TTL walked `.specs/` twice (completion.js's compare, then commands.js
  before the render): `statusCacheLookup` hands its signature to the render (`statusCacheRead` is its `.r`). The other half of the
  item — signing a `.history/` folder by its listing instead of each snapshot — was cut: a hand edit inside a snapshot would show
  only after the TTL, narrowing "any change under `.specs/` shows at the next render" for −7 ms at mid size.
- **1.43 B11** — the status line's cache in a shared temp folder (a Linux `/tmp`): its name is guessable (`sha1([__filename,
  key])`), the write followed a link planted at its temp name (the link's target overwritten, the link renamed into place) and
  the read followed a link, blocked on a FIFO and served another account's entry, an OSC 8 escape included (probed, same
  account). Created exclusive (`wx`, 0600), read only as a regular file this account owns; cli/tests/11-claude-code.js rows
  (a)–(e) — (c)–(e) POSIX only, run in the Linux containers. Not done: a per-user cache folder (a new mechanism) and pruning
  (6,923 entries in this machine's `%TEMP%`, Oct → Nov: the backlog).
- **1.44** — the status-line cache's files: 7,471 in this machine's `%TEMP%`, 7,454 of them from both suites' temp projects
  (`cli-test-*` and `spec-test-*`), 17 from earlier rounds' probe folders, 0 from a real project. The test runner's
  start-of-run sweep (scripts/test-runner.js `sweepStaleTmp`) removes a regular file of the entry's name or its `.<pid>.tmp`
  twin untouched for 2 h — one lstat per matching name in the listing it already reads (the first run on this machine: about
  0.5 s, then a run's worth); cli/tests/16-conventions-runner.js pins the sweep (a count) and the name against
  `statusCacheFile`'s own output (`RE_STATUS_CACHE_LEFTOVER` is a second reader of it). Cut: a prune in the product (0 real
  entries; a readdir of the temp folder on the render path needs a new throttle mechanism), a sweep of the runner's times
  files. The paragraph's `specsSignature()` clause, split from "kept … per key" by 1.43 B11's text, is attached again. Fix
  round 1 (R1-DSDX-06): the sweep's scope as built — every entry of the name in the chains' temp base, the OS temp folder on a
  maintainer's machine, so a real status line's stale entry too (rebuilt on its next render); the twin's name has one writer,
  `statusCacheTmpFile` (R1-DSDX-04) — and fix round 2 holds statusCacheWrite to it (R2-DSD-03: a regular file planted at that
  name refuses the write, no entry kept).
- **1.44** — findDevGuardian's spelling compare (1.42 review 1) weighed again and kept: the real-path compare would rewrite
  every guardian project's committed launcher (`outdated`, a teammate's older dev-spec refusing it as `changed`), and how
  Claude Code itself matches a project-scoped install's `projectPath` is not known — a guessed copy of another tool's rule
  could pick an install the session does not apply. It needs both: Claude Code's rule observed, and a launcher edit due for
  another reason. The design's "loud either way" was false and is not stated: the verdict and the merge summary print
  dev-guardian's version only when it is older than `GUARDIAN_MIN_VERSION`, so a newer or slightly older install running in
  place of the scoped one is silent. On this machine: 4 projects carry the launcher, and the project-scoped installs sit at the
  home folder, at the user's version.
