# Changelog

All notable changes to **dev-spec-driven**. Format loosely follows Keep a Changelog;
this project versions the plugin as a whole.

## [1.66.0] — 2027-01-01

What a walk in the browser finds is not lost: it becomes a test that repeats it by itself.

### Added
- **The walk leaves a test.** `/spec-review <feature> e2e` walks each criterion in the running app. Where your project already runs
  browser tests (Playwright, Cypress, a script of yours), a failure a second tester confirms is now proposed as two tasks: first a test
  made from its steps, which has to fail for the reason the walk saw, then the fix, which has to make it pass. From then on your suite
  repeats that walk with no model. Where the project has no browser tests it installs nothing and proposes one task, as before. A
  criterion that passed leaves no test.

### Fixed
- **A Playwright run that tested nothing counted as the failing test.** A task that asks for a test written first was ticked when
  Playwright found no test at all ("Error: No tests found."), had no browser to open, or when the app was not running or its `webServer`
  never came up. Each is now refused with the reason, as with the other runners. A test that ran and failed still counts.

### Known limits
- A test that looks for a control by the wrong name fails too, and no rule can tell that from the bug: the instructions ask for the
  failure to be read before the fix.
- The wording of a browser test that never ran is known for Playwright, not for Cypress.

### Tests
- `node mcp/test.js` 4579 assertions (was 4576), `node cli/test-cli.js` 851 (was 851).

## [1.65.1] — 2026-12-27

With the approval guard off, dev-spec no longer stops to ask just because a command enters its folder through a variable.

### Fixed
- **A question nobody had asked for.** `SP="C:/scratch"; cd "$SP/copy" && … approve …` was asked about even in a project with the
  approval guard off: the guard did not read the folder behind `$SP`. It does now, when the same command says what the variable holds,
  and answers as it does for the path written out: nothing with the guard off, a question at `ask`, a refusal at `deny`. Bash and
  PowerShell. Where the value is not certain (a command's output, a condition, a loop, a value set again) it still asks.
- **The question said the guard was at `ask` when it was off.** It now says the guard is off, that it asks only because it could not read
  a folder, and that writing the full path avoids it.
- **`/c/Users/…` is read as `C:/Users/…`** in a Git Bash command. A project at `ask` or `deny` that a command reached by that spelling,
  from another folder, was not seen, and the call went through without a word.

### Known limits
- `git -C "$X"`, `--project "$X"` and a folder given by a command's output are not read: where the guard finds something to ask about
  there, it asks.

### Tests
- `node mcp/test.js` 4576 assertions (was 4570), `node cli/test-cli.js` 851 (was 851).

## [1.65.0] — 2026-12-25

Which tests are useless? Ask it in plain words. A test that never failed is not the answer — the question is whether it would.

### Added
- **The test review.** `dev-spec test-review` (`/spec-review tests`, or just "which tests are useless?") copies the project and runs each
  test with one thing broken for it alone: a function that answers nothing or something else, a condition turned round, a number one
  higher. It says which tests may go, which may be merged, which must be strengthened, which only a person can judge, and what code no
  test would miss. Two tests are "the same" only when they notice the same things, take the same way through the code and read the same but
  for their values. Any doubt takes a test out of "may go", and says which doubt. The ones that may be useless are tried first, so a big
  suite has its answer before the time is over. A test whose name or history says money, data, security
  or an old bug is never listed to go. Jest, Vitest, PHPUnit 10 or later, `cargo test` with Rust 1.79 or later; any git project, with or without `.specs/`. The report goes to `~/.dev-spec/test-review/`, in English, Portuguese or Spanish.
- **It touches nothing of yours.** Your project is only read. While the code is broken, a test can't write outside the copy, start a
  program or reach another machine, and neither can what it leaves running: a broken safeguard must not do for real what it exists to
  stop. The one that tries is listed as not judged. A WordPress plugin's site is copied, never linked. What git ignores stays out: `--with`
  takes along a file or a folder the tests need, a build for one. `--out` never writes over a file that is not one of its reports.
- **Evals that prove nothing.** `/eval <feature> useless` (`evals --without-prompt`) runs each item that passes once more with no
  instructions at all, and names the ones that pass again.
- `/spec-garden` offers the test review; `references/test-review.md` says how to read its lists and what never to delete.

### Known limits
- "May go" speaks of what it breaks: functions, answers, conditions, numbers. It does not break texts, SQL, styles or the order of
  things, so each candidate is read before it is proposed.
- A Vue template is not broken (its script is). Rust gives no "may be merged". A suite that runs the code somewhere else (a build, a
  browser) is refused with the reason.
- Tests with a database use it for real, one run at a time: give it one made for tests. A native module, a name lookup and, from PHP 8.5 on,
  its SOAP client are not stopped either. A PHPUnit test that asks for a process of its own is not judged.
- Rust: a crate that writes or connects by itself can't be stopped, so a `cargo test` suite needs `--trust-crates`. Where the code
  reaches out in a way its text can't show for sure, the tests that run it are not judged.

### Tests
- `node mcp/test.js` 4570 assertions (was 4569), `node cli/test-cli.js` 851 (was 806).

## [1.64.0] — 2026-12-24

For the people around the code: the one who tries the screen, the one who reads the plan, and the client. Four new commands, no
new dependency. The two that drive a browser use the Playwright you have, or tell you the one line that gets it.

### Added
- **Every button, pressed.** `dev-spec buttons <url>` (`/spec-review buttons <url>`) opens a running screen, presses each button and
  link on a fresh page, and says what each one did. The ones that do nothing, fail or undo themselves come first. It works on any app,
  with or without `.specs/`. What a press would send is stopped on your machine before it leaves, so an order or a deletion can't happen.
  `--steps` signs in first, `--out` keeps a picture of each suspect. `references/button-walk.md` says how to read the list.
- **Comments on the plan, in your browser.** `dev-spec comment <feature>` (`/spec-review <feature> comment`) shows the requirements, the
  design or the tasks as a page. You press a paragraph and write next to it, and Claude gets each comment with its line. After
  the changes, the open page loads the new version with what changed marked. It approves nothing: that stays in the chat.
- **A release report for the client.** `dev-spec release <version>` (`/spec-report release`, `spec_export {format: "release"}`) drafts the
  notes from what shipped. Once they are written, it makes one offline page with three views: this version, since the last
  report, since the beginning. It refuses the page while something that shipped is told by no version, or something that has not
  shipped is in the notes.
- **A demo video of the app.** `dev-spec demo <steps.json>` (`/spec-report demo`) records the running app doing what a short steps file
  says, with captions, and makes one file to send. With `--release <version>` the video goes inside that version's report. The same
  command makes it again after every change. `references/release-and-demo.md` covers both.

### Known limits
- The button walk watches a page for about six seconds before it starts, to learn what moves by itself. It presses each control once, from the page as it opens. What only shows after another press needs a `before` step in
  `--steps`. It can't see what a cut request would have done afterwards.
- A demo really presses the buttons: record it against test data. A password that shows on the screen throws the recording away, but
  one shown for less than about a fifth of a second, or letter by letter, can be missed: use a test account.
- Without `ffmpeg` the video is a WebM, which some phones don't play.
- The comment page is served on this machine alone: it is not a link to send to someone else.

### Tests
- `node mcp/test.js` 4569 assertions (was 4551), `node cli/test-cli.js` 806 (was 796).

## [1.63.0] — 2026-12-23

Found by reading three weeks of real use: what the plugin refused, what came too late and what nobody asked for. No new tool,
command, operation or dependency.

### Added
- **Real screens first.** When the next step is a +ui feature's `design.md`, `spec_next_action` says to ask the session's UI
  library one question per view, if there is one (`search_references`, `find_ui_references`). `references/ui-design-patterns.md` →
  Real screens first says how: three screens at most, what each one changes, and the project's own design system wins. It is
  never a gate, and a session without such a library goes on.

### Fixed
- **A big project could lose its context after a compaction.** The session-start hook scanned each `tasks.md` three times past
  4 million characters of them. A project with 114 features took 4.4 seconds, and more than the 10-second limit on a busy machine:
  the hook then said nothing at all. It now takes about 3 seconds, has 20, and leaves out its two optional lines (changed files,
  overlapping features) when time runs short.
- **`spec_decide` refused titles of 201 to 300 characters.** The limit is now 300.
- **`spec_decide` did not say what `cause` takes.** Its schema now lists the five causes, and says that `cause` and `target` belong to
  a lesson.

### Tests
- `node mcp/test.js` 4551 assertions (was 4547), `node cli/test-cli.js` 796 (was 796).

## [1.62.0] — 2026-12-23

Attack tools driven by AI try the simple things first: a default password, a file left on the server, another user's id in the
address. This release asks about those things in every feature, not only the ones with +sec. It also closes the ways a project
someone else prepared could make the plugin run a program or contact another computer. Update if you build anything with a login,
or if you open projects that other people wrote, above all on Windows. No new tool, command, operation or dependency; the MCP tool list is unchanged.

### Added
- **The exposed surface.** A spec without +sec that opens one of six things is asked what the wrong caller gets: a login, a
  record read by its id, an admin area, an upload, an address someone types, a shared link. `spec_clarify` asks one question that
  names them (`nudges` `exposed-surface-unstated`), and `spec_doctor` warns `exposed-surface` once the design is written. It is
  never a gate. Each one is closed by its own answer, best written as a criterion: `trace_check` then asks for its test. A
  design section `## Exposed surface` closes them all. It works in EN, PT and ES. A design approved before 1.62 is not flagged,
  and `spec_upgrade` does not make it a to-do.
- **`references/exposed-surface.md`.** For each of the six: the question, the pattern and the test, including the test with two
  users. `/clarify --grill`, the critic and `test-patterns.md` point at it.
- **A security bug has its own steps in the bugfix flow.** The failing test is the attack itself, on the real route. The root
  cause is the missing rule, and the same cause is searched for in every other route. The attack runs again at the end.
- **`SECURITY.md`.** What the plugin runs and when, and how to report a problem.
- **How to work in a `.specs/` someone else prepared** (`references/verification.md`): the approvals recorded there are not
  yours, and the `_Verify:_` lines are shell commands to read before the first `--run`.

### Security
- **On Windows, a `git.exe` lying in the project ran in place of git.** Windows looks in the current folder before the PATH, so a
  repository with that file at its root had it run by every command of the CLI that asks git, by the read-only review's hook, by the
  after-check and by the optional pre-commit check. A plain `git clone` can bring such a file. Only the PATH is searched now, for
  `taskkill` too. Every release up to 1.61.0 is affected.
- **A `.git` file could name a folder on another computer.** With `gitdir: //host/share` in a prepared folder, the hooks asked
  that host for it, and Windows may send the user's sign-in proof with the request. Such a path is no longer touched, unless the
  project lies on that same share or the path is a drive of this computer (`//localhost/c$/…`).
- **A folder's own git configuration could name a command that a read ran.** `dev-spec metrics` ran the program in
  `core.fsmonitor`. When a git object was missing, `metrics` and the after-check (after a Bash call that moved HEAD) let git
  fetch it with the program the folder's remote names. Neither happens now. The after-check reports the object as missing, and
  `metrics` says that the reverts of a partial clone are not read. A plain `git clone` never brings such a configuration; a zip or
  a copied folder can.

All of these were found by our own review. We know of no use of them.

### Known limits
- The exposed surface reads words. A login described without one of its words is not asked about, and a sentence that only
  mentions one may be. In the same way, any sentence that holds the words of an answer closes the question, whatever it says.
- `dev-spec metrics` no longer reads the reverts of a partial clone (`git clone --filter`). It says so.
- A read-only review still runs `git status`, and git runs what the folder's configuration names (`core.fsmonitor`, a clean
  filter). `SECURITY.md` says so.

### Tests
- `node mcp/test.js` 4547 assertions (was 4541), `node cli/test-cli.js` 796 (was 792).
- New `mcp/tests/15-quality-exposed.js`: each surface and each answer in EN / PT / ES, sentences that only mention one, the
  skips, the nudge, the warn with its stamp, the upgrade list and the guidance.
- New `cli/tests/10-guards-hostile-project.js`: a project whose git configuration, git hooks, checks and `_Verify:_` lines all
  leave a mark when they run. Every entry of `hooks.json` and the reading commands leave none. On Windows, also a planted `git.exe`
  and a `.git` file that names another host. It fails on 1.61.0.

## [1.61.0] — 2026-12-22

The autopilot's runs now leave a history, and `dev-spec run plan` says how long the next run should take. Update if you use the
autopilot. No new tool, command, operation or dependency; the MCP tool list is unchanged.

### Added
- **The run history.** When a run starts, the record of the run before it becomes one summary line of
  `.specs/.execution/runs.jsonl`: when it started and ended, its mode, away, its stop, how it ended, and each feature's end, the
  number of tasks it ticked and when. The last 100 runs are kept, the oldest dropped first. A run is kept once, even if its start
  is written again. The folder ignores itself, as before, so nothing of it is committed.
- **`dev-spec run report --history`.** It lists every run, newest first: the history's, then the record's own, marked as the last.
  Each run shows its start and end time, how it ended, away and its stop, and up to 8 features with their ends and ticks. It ends
  with the pace: the median minutes per ticked task over the newest 20 feature ends. `--json` gives the engine's `runHistory`.
- **The estimate in `dev-spec run plan`.** The plan multiplies the open tasks the run would take by that pace. A story's stop
  counts only its own tasks. With no past run that has times, the plan says it has no estimate yet. `--json` adds `estimate`:
  `{tasks, minutesPerTask, minutes, samples}`, or `null`.
- **A time on each end line.** The run's record (`run.jsonl`) now writes `at` on each feature's end and on the run's end. A
  record written by 1.60 or older still reads; its ends just have no time.

### Known limits
- The pace is this project's own, from its past runs, and the estimate is a guess. A feature end without a time breaks the chain
  of times, so the next end is not a sample. An end that ticked nothing is not a sample, and neither is more than a day per task.
- A run that never wrote its end, for example because the terminal was closed, shows no end in the history.
- The history is written when the next run starts. Until then, the last run is read from its record.

### Tests
- `node mcp/test.js` 4541 assertions (was 4536), `node cli/test-cli.js` 792 (was 791).
- New `mcp/tests/10-guards-autopilot-history.js` covers the history: keeping a run once, the bound of 100 runs, and the order. It
  also reads a hostile history line value by value and covers the pace (the median, the window of 20, a broken chain, an end
  with no tick, a day-long task, a 1.60 record) and the plan's estimate.
- `mcp/tests/10-guards-autopilot-run.js` compares the record with its new fixture, `run-record.v2.jsonl`; the v1 fixture is kept.
- `cli/tests/10-guards-run.js`: `run report --history` with no history, its lines and JSON, and the refusal of `run plan
  --history`; `run plan` prints the estimate line.
- **Mutation pass.** 17 mutants: 16 killed (one needed a new row: a second end line of a feature counts once), and one
  equivalent, where the day cap drops what the tick check would.

## [1.60.0] — 2026-12-22

The autopilot can now stop where you say: at a story, or after a roadmap feature. You can also ask for it in your own words.
Update if you use the autopilot. No new tool, command, operation or dependency; the MCP tool list is unchanged.

### Added
- **`--autopilot until US-3`.** `/executeTask <feature> --autopilot until US-3` runs the feature's tasks up to US-3's last task
  in tasks.md, and none after it, then stops for you. A task of US-3 is one tagged `[US3]` (the tag decides), or an
  untagged or `[shared]` one under a heading naming US-3; US-1 never matches US-12. The checkpoints on the way are summarized as under `all`, so you see those stories at the end. The end
  names the checkpoint right after that last task, when there is one. It is refused when:
  - the file has no task of that story (the refusal names the stories it has);
  - the feature is already past it;
  - `until` comes together with `all`;
  - a later story's own tasks sit before that last task, for example a heading that only mentions US-1 after US-2's tasks. A
    stop there would take that story too, so the refusal names it;
  - a task number before that last task is written again after it. The stop can't tell the two apart, so you renumber first.
- **`--autopilot run until <feature>`.** `/executeTask --autopilot run until <feature>` runs the roadmap's queue up to that
  feature and stops after it. The features after it are neither taken nor listed as skipped. If that feature can't run now, the
  run takes the ones before it, and both the grant and the run's end say it stops before that feature. The run's record keeps
  the stop, and `dev-spec run report` names it.
- **Stops in `dev-spec run plan`.** Under each queued feature, the plan lists the stories still ahead: each one's title, its open
  tasks up to its last one, and the checkpoint right after it. The title comes from requirements.md's `### US-n …` heading, else
  from tasks.md's heading. A story the autopilot would refuse is left out. `dev-spec run plan [<feature>] --until
  <story|feature>` prints that stop's plan and the line to type, even when the run's queue is empty, since a story's line grants
  its feature alone. `--json` gives the same as the engine's `runPlan`, with `stops` per queued feature and an `until` object.
- **Asking in words.** "Work alone until the totals per customer work" or "run the roadmap up to the order notes": the skill finds
  the ONE story or roadmap feature the words name, by its id or its title. If two fit, it asks which; if none, it lists them. It
  then gives you the line to type, explained in your words. It never types the line or starts the work, not even the first task,
  because the grant is your own typed line. The pointer opens Phase 6 of the skill, where it is read before any task starts.

### Changed
- The autopilot's grammar: the mode words after `--autopilot` are `all`, `run`, `until <word>` and `away`. A feature named
  `until` is typed before the flag, like one named `all`, `run` or `away`.
- `dev-spec run plan`'s help names the `--until` option. The usage error is now
  `dev-spec run plan [<feature>] [--until <story|feature>] | report`.

### Known limits
- The words are read by the model, never by the engine. The engine takes only a story id (`US-3`, `us3`) or a roadmap feature's
  name. A word that is both, such as a feature named `us-1`, reads as the feature unless a feature is named before `--until`.
- `run until` takes the roadmap name exactly, case included; `Order-Notes` is refused, not widened.
- A story task whose `_Depends:_` points past the story's last task puts the next step past the stop. The line is refused and
  the plan shows no stop for that story.
- `run plan` prints at most 30 stops per feature, then how many more.

### Tests
- `node mcp/test.js` 4536 assertions (was 4522), `node cli/test-cli.js` 791 (was 788).
- New `mcp/tests/10-guards-autopilot-until.js` covers the grammar, the grant and its file, the pushes and the end at the stop, and
  `run until`. It also covers `run plan`'s stops and `--until`, whose printed line grants what the plan shows. It checks the
  shipped template's layout first: with a marker track, US-1's track block sits after US-1's checkpoint, in US-2's section.
  Then it runs each shape the reviews found:
  - a heading that only mentions a story;
  - a shared first heading;
  - a task number written twice;
  - a `[US3]` task under US-1's heading;
  - a stop in the middle of a section;
  - a task left to verify.
- `cli/tests/10-guards-run.js`: `run plan --until`, the 30-stop cut, and the line printed when the run's queue is empty.
- `17-docs.js` pins the docs. `17-docs-evals.js` checks the premise of the two plain-until evals: the queue, the stops and the
  lines.
- **Evals.** `evals/behavior-until-story-pt` and `evals/behavior-until-feature-en` (tag `plain-until`) are each run twice.
  - First run: 0.00 and 0.33. The pointer was buried in the subagents paragraph, and the model began the tasks.
  - Third run: 1.00 and 1.00. All 4 runs gave the line and started nothing, and the judges were unanimous.
- **Mutation passes.** Three passes over the round, 50 mutants in all: every one that still applies is killed, but for two
  equivalent ones where the engine refuses what the hook would. A fuzz of
  688 random tasks.md files was checked against an independent oracle of the rule, with 0 issues:
  - the grant is never wider than 1.59's;
  - nothing is ticked past the stop;
  - the checkpoint named at the end is the one at the stop.

## [1.59.0] — 2026-12-21

A small round. In subagent execution, a fix that adds a new mechanism is now the controller's call. The autopilot run's limit is
written down, and the CLI suite is faster. Update if you use subagent execution. No new tool, command, operation or dependency; the
MCP tool list is unchanged.

### Changed
- **A fix narrows; a new mechanism is the controller's call.** In subagent execution the implementer is now told to fix a review
  finding by narrowing or deleting code. A new helper, cache, option or mechanism is for the controller to decide. Each fix round's
  ledger line ends with how much the task has grown since BASE, `+A/-D since BASE`, from `git diff --shortstat BASE HEAD`. That
  figure never stops anything. When a fix report names a new mechanism, the controller accepts it by name in the ledger or sends
  it back to be narrowed. In this project's own rounds, a fix that added a mechanism is how one fix broke the next round. The idea
  comes from tstack's sol-loop (MIT).
- **A speed-up is an experiment first.** The improvement specs reference now says to try each candidate speed-up as a spike, one
  worktree per candidate, measured before and after with the experiment protocol of dev-guardian's guardian-performance skill. Only
  a win larger than the runs' spread becomes an improvement spec, with its METRIC line as the baseline. A claim of "N× faster"
  needs the numbers before and after.
- **One autopilot run per project at a time.** The READMEs now say it: nothing stops two sessions that run
  `/executeTask --autopilot run` on the same project from taking the same feature.

### Measured, not built
- **A plain intake for people who can't code.** Four new behaviour evals, in EN, PT-PT, PT-BR and ES, ask for a feature the way
  someone who can't code would, such as card payments on the site or an app that keeps working without internet. Each checks four
  things: the agent starts the spec, writes nothing outside `.specs/`, names the risk the everyday words hide, and asks only
  questions a non-developer can answer. EN, ES and PT-BR passed both runs. PT-PT passed 0.75: one run did not name the risk of a
  card being charged twice, and in the other the spec was not started. Every run asked plain questions and wrote no code. The skill
  already translates, so no separate intake mode was built.

### Tests
- `node mcp/test.js` 4522 assertions (was 4520), `node cli/test-cli.js` 788.
- `10-guards-autopilot-run.js`: a notifier's contract, last clause. A run that goes on rewrites the grant as a new file
  renamed over the old one, so the file has another identity. Writing the grant in place fails the row.
- `17-docs.js` pins the implementer's "fix by narrowing" line, the ledger's `+A/-D since BASE` and where the controller's rule sits.
- **The CLI suite runs in about 56 s instead of 95 s.** Its two longest files, `12-lifecycle-branch.js` and `09-evidence-guardian.js`,
  are split by topic into six files each, with every row and assertion as it was. The 26 `finish --run`s of the first now run
  in-process, as the second's always did. This was a best-of-2 trial. Another candidate split only the first file and reached
  87 s. Both were measured against the base after a warm-up, in three rounds in rotating order, with 788 passed on every run.

## [1.58.0] — 2026-12-21

The approval guard asks fewer questions, and follows `.specs/` through more of what a command does with it. Update if you use the
approval guard (`ask` or `deny`). No new tool, command, operation or dependency; the MCP tool list is unchanged.

### Changed
- **The guard asks about less that only reads.** A PowerShell command that named `.specs/` through a variable was asked about even when
  every step of it only read: list, filter, format, count, print. It no longer is. The whole command must be plain enough for the guard
  to read to its end, and every step on a closed list; anything else keeps the question. Also no longer asked about: `git add` or
  `git commit` on `.specs/` in Bash with git itself held in a variable, and a file check (`node --check`, `prettier --check`) in a command
  that names the spec folder. On some 168,000 real commands from one machine, 229 questions became 128.
- **A command that only leaves `.specs/` out is judged by what it does to the rest.** `find . -name '*.log' -not -path './.specs/*' -delete` was
  refused because it names the folder it spares. It is now let through when two things hold. First, it names what it lists by an ending no file of
  the spec folder has, such as `*.log` or `*.tmp`, and it does no more to each item than remove, compress, touch, change the mode or edit it with `sed s///`.
  An ending counts as the spec folder's when a state file's short Windows name has it: `-Filter *.loc` also lists `.lock` files.
  Second, the same command without the test would be let through. The same goes for a `-prune` at the head of `find`, a `grep -v .specs` between
  `find` and `xargs`, and a `Where-Object` step after `Get-ChildItem -Filter *.log`. Anything else is judged as in 1.57.0.
- **An approval run through a variable is refused at `deny`.** With the CLI's path in a variable the guard could not tell what ran, so it
  asked, at `deny` too. It now puts the path where the variable stands and reads the command, so an approval is refused there like one
  written out, and asked about at `ask`. Where no approval shows, it still asks.

### Fixed
- **The guard reads a command as the shell does.** Some ways of writing a command made the guard and the shell split it differently, so
  the shell could run an approval that the guard took for text. In PowerShell these were quotes, comments and strings in unusual places.
  In Bash they were a broken list, after which Bash goes on with the next line, and `#` or `<<` inside arithmetic, the older `$[ … ]` too,
  with a `$( … )` inside it. They were also braces and quotes inside `${ … }`, a `<(` there, a `case` inside `$( … )`, back-ticks inside
  back-ticks, a carriage return or a non-breaking space where Bash sees a letter, and a backslash at the end of a line inside any of these:
  Bash joins such lines before it reads a word, inside quotes and here-documents too, but not in a comment. The guard now also reads
  each such text as its shell would, and once more with every such line joined, and refuses what any reading finds. This was
  checked against PowerShell's own parser and against Bash 5.2 and 5.3, on texts made at random and on each construct put inside
  each other one.
- **Bash 5.3's `${ command; }` is read, and asked about.** Bash 5.3 runs what stands inside `${ … }` when a blank follows the brace, and Git for Windows
  ships it. The guard took it for a value. It now reads the commands inside. What they leave behind, such as a `cd` or a variable they set,
  lasts past them, and the guard can't follow that. So a command that names `.specs/` or dev-spec and holds one is also asked about. The same
  goes for one inside a script that the command runs with `bash -c` or `eval`, or feeds to a shell as a here-document. It also goes for one
  kept in a variable or built from pieces (`D='$'`, `\x24`) where the command runs text again with `eval`, `source` or a shell.
- **A command printed by a substitution is asked about.** `$(echo node cli/dev-spec.js approve …)` runs the words `echo` prints, and the guard
  said nothing. It now asks, as it does for an approval whose words it can't read. The same goes for a path of `.specs/` given that way to `rm`,
  and for words printed behind `$@`, behind a wrapper's options (`nice -n 1`, `timeout 5`), or from a here-string. It also asks where the
  program itself is printed that way (`"$(echo node)" $(echo cli/dev-spec.js approve …)`), where `eval`, `bash -c` or `bash <<<` runs what a
  substitution prints, and where a variable filled by a substitution is run later (`x=$(echo node …); $x`). It also asks where such a
  variable is read again and a later command's program comes from a variable, eval, a shell or a function of the command's own, since the
  value can run there under another name (`y=$x; $y`, `set -- $x; "$@"`). The same goes for a function of the command's own given a
  substitution, a substitution after any program's `-c` (`flock`, `script`), and one piped into a shell. An array filled by
  `$(ls .specs)` is not asked about: its words are values, not a command, unless the command runs the array later (`"${x[@]}"`). Nor is
  a substitution in double quotes that is the command's only one, which is one word: `node "$(cygpath -w "$TEMP/x.mjs")"` runs a script,
  as `node "$TEMP/x.mjs"` does.
- **Git held in a variable is let through only where nothing else sets that variable.** `printf -vG …` could still give the variable
  another program. The variable's name must now appear on its own only where it is set.
- **The guard asks where a command hands `.specs/` on out of its sight.** A command could keep the folder's name in a table, in a value
  split at a separator, or in a file it wrote and read again, or pipe it into a function of its own, and then remove what came out. The
  guard said nothing. It now asks, at `ask` and at `deny`, when a step that removes, moves or writes takes a name the command filled
  from `.specs/`, also where the program that reads such a file comes from a variable or a substitution (`$x f | xargs rm -rf`). It says nothing about a step that only reads, a count, a copy in a temporary folder, or a report file whose
  name can't be a state file's.
- **`cd -` and `CDPATH` are followed.** `OLDPWD=.specs; cd -` and `CDPATH=.specs; cd alpha` moved a command into the spec folder while the
  guard thought it stayed where it was. The guard now follows them where the command sets them. Bash looks in the `CDPATH` folders
  first and falls back to the current one, so the guard judges the command in both, where both are in the spec folder, and
  otherwise in whichever one is. With dev-guardian's gate on, the same holds for `.guardian`:
  `CDPATH=.guardian; cd x && rm -f ../baseline.json` removed the baseline unseen. Each `cd` that runs sets `OLDPWD` again, but the text
  doesn't always say whether one ran (`cd /nope 2>/dev/null`, `false && cd /tmp`). So the guard judges `cd -` both ways: by the `OLDPWD`
  the command set, and by the folder before. `~+` and `~-`, the current folder and the one before, are followed too, in a path and in
  `CDPATH`. Where the guard can't tell which folder it is, it asks, and it refuses a git command there.
- **A PowerShell alias or function set through `alias:` or `function:` is read.** `$alias:sls = 'Add-Content'` and
  `${function:Get-Content} = '…'` turned a command that reads into one that writes, and the guard said nothing. They are now read like
  `Set-Alias` and a function written out.
- **A command name given a new meaning is asked about.** A name can turn a command the guard reads as harmless into one that writes or
  approves. Examples: `Set-Alias sls node`, `function Select-String { Add-Content @args }`, a module imported from a file the command just
  wrote, or, in Bash, an alias. The guard follows the plainest of these, but PowerShell has many more ways
  to give a name. So a command that names `.specs/`, dev-spec or dev-guardian and gives a name in one of them is now asked about. This covers PowerShell's
  `Set-Alias`, `New-Alias`, `Import-Alias`, `New-Module`, `Import-Module` and `New-PSDrive`, and writes to `alias:` and `function:`. Taking a name away counts too: once `Remove-Item alias:sort` has run, `sort` is Windows'
  `sort.exe`, and `sort /o` writes the file it names. So `Remove-Alias`, `Remove-Module` and a removal under `alias:` or `function:` are asked
  about as well. Also asked about: a function named after a command that one of PowerShell's built-in aliases runs (`function Sort-Object`,
  then `sort`), a function named after a command the guard takes to only read (`function head { Remove-Item @args }`), a function whose
  name the guard can't follow (`function sort.exe`, `function global:grep`), a definer behind `$x =` or a
  module's name (`Microsoft.PowerShell.Utility\Set-Alias`), one inside a text the command runs (`iex`, `[scriptblock]::Create`, `& $a`), a
  command lookup action however it is set, `using module`, a PowerShell 5.1 workflow, and a script run by a path, quoted or not (`. '.\a b.ps1'`, `& .\a`). In Bash, any alias is asked about, however it is written and whether or not aliases are switched on: Bash has more
  ways to switch them on than the guard can list. An alias in a here-document written to a file is not, unless the command then reads
  that file or text again (`. ./a.sh`, `bash a.sh`, `eval`).
- **More shapes are read, and refused at `deny`:** a path that climbs out of the folder `find` hands to a command; Bash's extended
  globs; a wildcard once a shell option lets it match names that start with a dot (the disk says whether `.specs/` is among them);
  a PowerShell script made from text written in the command; git kept in a list or a table; and the file Windows' `sort /o` writes. Windows'
  sort takes any start of `/output` (`/ou`, `/OUT`), and in Git Bash `//o` too. It is read where the command runs `sort.exe`, a path to it, or
  `sort` from cmd, and through `Start-Process` with a list of arguments, however the list is written (a value glued to its parameter, a list that goes on after a
  newline, an item in parentheses). In PowerShell, a switch held in a variable (`$o='/o'; sort.exe $o …`) and a path in parentheses
  (`sort.exe /o ('.specs\roadmap.json')`) are read too. In Bash any `sort` is read this way, since which sort runs depends
  on the `PATH`; a path to GNU's own sort (`/usr/bin/sort`) is not.
- **PowerShell 5.1 and 7 are both read.** They read some escapes differently: 5.1 has no `` `e ``, so `node "cli\d`ev-spec.js" approve …`
  runs the CLI there, and only 7 reads `` `u{…} ``. The guard now reads a command both ways. It also reads `. program …`, which runs the
  program as `&` does.
- **What `Start-Process` itself writes is guarded.** `-RedirectStandardOutput` and `-RedirectStandardError` (and their short forms) could
  write over a state file whatever program ran. They are now refused at `deny`, and `-WorkingDirectory` is followed.
- **PowerShell values are not taken for programs.** Joining or replacing in the output of a git command (`$out -join …`) was refused as if
  it ran git again. An operator behind a value runs nothing, and the guard now knows it.
- **The after-check sees a quick change on a FAT drive.** FAT counts a file's time in steps of two seconds. A state file
  rewritten at the same size within one step looked untouched, and the change went unseen. Files with such times are now read again after
  every command.
- **`init` with a guard's level in a variable is asked about.** `init --approval-guard $L` could lower the guard without a question, because the
  guard could not tell the level and said nothing. The same goes for `--guard`, `--evidence`, `--stop-check`, `--roles` and `--guardian`.
- **A file git writes by an option is guarded.** `git diff --output=<file>`, `git archive -o <file>` and `git bundle create <file>` could write
  over a state file. They are now refused at `deny`, like any other write. So is a state file opened by a cast to a .NET writer in PowerShell.

### Known limits
The 1.57.0 limits still hold, except where the items above change them.
- The guard still lets through a list read from a file the command did not write, and text that a program or a method computes. In a call
  that ends, the check after the command still puts back a state file lost this way.
- A command that takes everything but `.specs/` (`ls -A | grep -v .specs | xargs rm -rf`) is still refused at `deny`. So is one that leaves
  `.specs/` out of `*.md` or `*.json` files, or that removes folders whole (`rm -rf`).
- A git command that restores everything in another folder (`git checkout -- .` after a `cd`) is still refused at `deny`: the guard can't
  know from the text which repository that folder belongs to. So is removing a folder inside a feature's own folder.
- As in 1.57.0, the guard lets through names that `xargs` splits at a blank when it runs without `-0`, and a command that removes files by a
  pattern without naming `.specs/` (`find . -name '*.lock' -delete`).
- The guard looks only at commands that name `.specs/` or dev-spec. So an alias set in a command that names neither is not seen
  (`Set-Alias sls git; sls clean -fdx`). Nor is the CLI's name printed in pieces (`node cli/dev$(echo -)spec.js approve …`).
- Still let through: a list written to a file by a redirect on a group (`(echo .specs) > f`), then removed, and `xargs -a <file>` with
  `xargs` itself printed by a substitution.
- With three or more `CDPATH` folders inside the spec folder, the guard judges the first and the last.
- Not followed: a command that a program runs in a language of its own (`awk`'s `system()`, a `trap`), `xargs -I{} sh -c {}`, and a
  PowerShell definer whose name or path is computed outside a text the command runs (`Join-Path`). Nor is Windows' sort started by a .NET method (`[Diagnostics.Process]::Start`) or by a path the command computes, nor what a
  module a command takes in (`using module`) holds: that command is asked about.
- Asked about though harmless: a helper function with a scope in its name (`function script:Log`), `Import-Module Pester`, a module
  whose name holds `guardian`, a wildcard that may match the CLI's name in a command that runs a file (`ls cli/*; node "$F" …`), and a
  Bash alias in a command that names `.specs/` (`alias ll='ls -l'; ls .specs`). `sort.exe -o` in PowerShell and `sort /o` in Bash are
  refused, though Windows' sort refuses `-o` and Git Bash finds GNU's sort first, which reads `/o` as a file: which one runs depends on the
  `PATH`. Not followed: a Bash alias command whose name is built in pieces (`a=ali; ${a}as …`).

### Tests
- `node mcp/test.js` 4520 assertions (was 4321), `node cli/test-cli.js` 788.
- `10-guards-state-carried.js` (new) and its fixtures: each shape with its harmless neighbours, every command run for real in a container.
- `10-guards-left-out.js` (new), and `scripts/left-out-check.js` (new): commands put together at random run for real in Bash and PowerShell, each beside
  the one judged in its place, to show that one does no less.
- `scripts/ps-reads-check.js` (new): what the guard takes for a PowerShell command that only reads, judged by PowerShell's own parser, on
  millions of commands put together wrong. The suite runs a small part of it.
- `10-guards-shell-lex.js` (new), and `scripts/shell-lex-check.js` (new): texts made at random around an approval, which PowerShell's parser
  and Bash 5.2 and 5.3 say they run. The guard must not be silent on any of them. Over 700,000 texts, some 40,000 of which ran the
  approval, it was silent on none; nor on 69,696 made by putting each construct inside each other one, nor on 300,000 more made at
  random after the last fixes. The suite runs a small part of it.
- The after-check's tests were also run on a real FAT32 drive, which 1.57.0 had only simulated. The rows that need a link can't run there.

## [1.57.0] — 2026-12-20

The guards now follow a project to another git folder, and the after-check settles the cases 1.55 and 1.56 only reported. The approval
guard reads more of what a command's words stand for, and no longer refuses a clean-up of one plain folder that the disk proves
harmless. Update if you use the approval guard (`ask` or `deny`). No new tool, command, operation or dependency; the MCP tool list is unchanged.

### Changed
- **The guards follow the project to its new git folder.** Each repository's git folder keeps a record of the strictest guard settings
  it has seen. When a command moved or replaced the git folder, or pointed `.git` at another one, that record stayed behind, and the
  guards fell to the level in `.specs/roadmap.json`. The after-check now raises what the old record held into the record the project
  reads now. It only raises: that record's own entries stay, and nothing in it gets weaker. The report says whether the guards were
  raised, were already there, or could not be raised. A command you approved is left as it is. This also covers a repository above the
  project replaced by one in the project's own folder, or the other way round, and a project folder renamed in letter case, or moved with a
  link left at its old name, or several of these in one command. In these cases only this project's own guards are raised.
- **An old record is no longer made again where nothing reads it.** When git moved the git folder away, the check used to make the old
  folder again to hold the record. It no longer does, once the project's new record holds the guards. The exception is a project folder left
  with no `.git` at all: the record is still put back there, so that a later `git init` finds it.
- **An emptied record is put back.** A record emptied to nothing, `{}` or `[]` was left in place where the check could not tell whether the
  git folder was the same one. The record from before is now put back there. A file that holds something else, such as a project's own
  `roadmap.json` or text that doesn't parse, is still left alone.
- **Larger records are merged.** The limit is now 4 MB for both records together (it was 1 MB). Past it, where the git folder may be the
  same one, the record from before is put back whole instead of only being reported.

- **A clean-up of one plain folder is no longer refused when the disk proves it harmless.** Emptying a folder through a wildcard, or
  deleting what `find` lists below it, was refused at `deny` and asked about at `ask`, whatever the folder held: by its text alone, such a
  command can take any project's `.specs/`. The guard now looks at the folder. If everything below it is plain files and folders, with no
  link, no `.specs/`, `.guardian/` or `.git`, and no file the guards rely on, the command runs. The command must name the folder itself, inside the
  project, with a plain name. The clean-up must be its first step, with nothing behind it that the guard reads or would ask about. Where
  this can't be proved (a folder that can't be read, a very large one, a slow disk), the refusal stands as in 1.56.
- **A clean-up left running in the background is asked about, at `ask` and at `deny`.** Some commands remove or change files a filter picks,
  in a folder above `.specs/`, and their text doesn't say whether a state file is among them. The guard lets these run, because the
  check after the command puts a lost state file back. A command in the background, under Monitor, or one that leaves the clean-up
  running behind it has no such check, so the guard now asks first. It doesn't ask about a clean-up in a folder of its own, nor about
  one that leaves `.specs` out by name.

### Fixed
- **The guard follows more of what a command's words stand for.** A third reading follows much of what 1.53 listed as out of reach, after
  the two readings 1.56 had and in addition to them: the folder of an item in a loop or a listing; a value cut or replaced as it is used;
  what a function, a block or several commands in a substitution print; a name set again in a branch; PowerShell's other ways to run a
  block for each item; what `xargs` adds behind a command's own arguments; the files a git command lists; a folder a listing gives to
  `cd`; scripts nested up to eight deep; and a path that climbs past its drive. A listing that starts above the project is also followed
  into the projects a few folders below it. Nothing 1.56 stopped is let through, except the clean-up of one plain folder above.
- **The system's own `rm`, `cp`, `mv` and `tee` in PowerShell on Linux and macOS.** There these names are the system's programs, not
  PowerShell's, and take other switches. Both meanings are now read.
- **Scripts nested more than eight deep** are refused as too long to read, in a command that names the spec state. 1.56 read four levels
  and said nothing about the rest.
- **A git folder deleted and replaced by a copy is recognised on Linux.** Linux gives a new folder the number of the one just deleted,
  so the check took the copy for the original and wrote the old record over the copy's. It now compares the folders' creation times
  too. Where these differ or are missing, it raises the guards into the record that is there and keeps the rest of it. That includes
  Docker images with a repository inside, Windows drives seen from WSL or Docker, and FAT or exFAT drives.
- **A worktree inside its main repository keeps its guards.** Claude Code makes its worktrees there (`.claude/worktrees/`). When a command
  pointed such a worktree's `.git` elsewhere or removed it, its guards fell and the report said nothing. They are now raised into the
  record the worktree reads next, and the report says so.
- **A project folder put back by the check keeps its guards.** If a command deleted or renamed a project's folder, and also renamed a folder
  above it in letter case or left a link in its place, the check made the project's folder again but its guards fell, and the report said
  nothing about them. They are now raised for the path the project has then.
- **A record whose own approval level is lowered is put back**, also when the command line did it and no entry changed. That level
  decides whether a command aimed at the record itself is asked about.
- **Values nested thousands of levels deep no longer stop the record.** On Node 18 to 24 one such value in a record made every later
  write of it fail. On every version it could grow the file to many megabytes.
- **A feature renamed by hand, with a link left at its old name, keeps its state.** The check removed the state at the new name and
  could put nothing back through the link, so the feature had none. It now removes the link and puts the state back in its own folder.
  The documents stay where you moved them. A link that leads outside `.specs/` is not touched.
- **A revocation keeps a record's own level.** Revoking an approval, or raising the edit guard, could lower a record's own level when it
  stood above its entries. Only taking a project's approval guard down lowers it now.
- **No second copy of a feature's state.** If dev-spec was refused a rename, the folder was then renamed by hand and renamed again by
  dev-spec, the state ended up in two folders. The identical copy is now removed.
- **A state too big to read is still checked after its folder changes case.** A folder renamed in letter case alone lost what the check
  had kept for it.
- **The check no longer races the hooks that log test runs.** A run logged while the check was undoing a forged one could be lost, or
  stop the undo. A run still being written could be reported as taken out. Each log now has a lock that both take.
- **Two processes moving the write journal aside at once no longer lose part of it.** The check would then have undone changes dev-spec
  itself had made.
- **One line for a record reached by a network path.** A project that starts reading a local record through a network path in the same
  command no longer adds a second line for it, and two projects that already did are both reported as put back.

### Known limits
The 1.56.0 limits still hold, except where the items above change them.
- The merge can raise another repository's guards. This happens only when this project now reads that repository's git folder, because
  the two then share the record. It never lowers them. Revocations go with the guards: if that repository has a feature with the same
  name, an approval given there before the revocation has to be given again.
- Guards are not raised into a record too big to merge (4 MB for both), one in use for the whole check, or a git folder whose `.specs/` holds
  thousands of folders. The report says they could not be.
- The record knows a project by its path in the repository. A project folder moved to another path with no link left at the old one starts
  there with the guards its own `.specs/roadmap.json` sets.
- Guards are not raised while another command you approved runs in the same project. The report says so.
- If a command deletes a project inside another repository and leaves something at its path, the outer repository's record gets an entry
  for that path. A project made there later starts with those guards.
- If a command leaves a link in place of a folder above the project, and the link leads outside the repository, the project reads no record
  there. Its guards are those of its own `roadmap.json`. The report says it no longer reads the old record.
- If the folder above a missing project was renamed or turned into a link, the guards it had at its old path are raised again when the project
  is back. This also happens if you turned them off with `init` while the folder was missing, or if another project now stands at that path.
  The report says so; running `init` again lowers them for good.
- If a project's path is itself a link and a command turns it to another project, the check puts the first project's spec files over the
  second's. The second project's versions stay in the kept copies the report names.
- A record and its hard link are two files to the guards, so they get two lines.
- A run is logged without the lock if it stays busy for more than a second and a half. It can then still be lost to an undo.
- If the disk refuses the write after a link at a feature's old name was removed, an empty folder is left there. The report says the state
  could not be written back.
- The check on FAT drives is tested with simulated folder numbers, not on a real drive.
- The guard still lets through: text a program or a method computes (joined, reversed, taken from the middle, quoted, or built by an
  operator); a count worked out by arithmetic; extended globs; a name split by `IFS`; a script block made from text; a program looked up
  by a variable no text gives; a PowerShell function or filter that reads what a pipe feeds it; an item's folder object held in a name,
  grouped objects and PowerShell 7's ternary; a name a launcher hands to its child shell; associative arrays; `xargs` with no command, or
  with its list from a file or a here-string; `find`'s own placeholder for a folder, and what it runs with other operands beside the item.
  A state file of the project lost this way, in a call that ends, is put back by the check after the command. A feature's documents and
  another project's files are not.
- The guard still refuses, though harmless: a value tested before it is used, where the test rules the project out; a branch that always
  runs, read as one that may not; a function's own variable that shares a name with an outer one; a name that is not exported, read by
  a child shell.
- In the background, the guard still asks about a clean-up that leaves `.specs` out by a later step of the pipe, or by a test inside its loop.
- A clean-up is still refused behind another command, after a `cd`, through a variable, in a loop over several folders, or for the files
  directly in the project's folder.
- Some thousands of climbs in one command still reach the hook's deadline, and the guard then asks, as in 1.56.

### Tests
- `node mcp/test.js` 4321 assertions (was 4123), `node cli/test-cli.js` 788.
- `10-guards-after-check-record.js` (split out of `10-guards-after-check.js`): a record moved with its git folder to one that holds
  none, to one that holds its own, through a link, and from a nested project; a git folder put back on the same number with another
  creation time; the record's level lowered by the command line; a network path to a local folder, before and during the call; records
  that are none any more. `10-guards-after-check.js`: the link at the old name, the two copies of a state, the case rename, a run logged
  during an undo, before it and while it is written, and the journal's rotation. `10-guards-state-more.js` (new): the guard's third
  reading, the clean-up the disk proves and the ones it doesn't, and the background question. `10-guards-ratchet.js`: a record with a value nested
  8,000 levels deep.

## [1.56.0] — 2026-12-19

The after-check no longer overwrites a guards' record it can't be sure is this repository's, and it raises the guards back where 1.55.1
only reported them. Update if you use the approval guard (`ask` or `deny`). No new tool, command, operation or dependency; the MCP tool
list is unchanged.

### Changed
- **A record in a folder that may not be the one before is merged into, not written over.** Suppose a command puts another folder at
  the git folder's path: a copy, another repository's git folder moved into the name, or a link to one. If the project still reads
  that folder, the check now raises this project's guards into the record there. Each setting goes back up to at least what it was,
  each revocation keeps the later time, and the record's own entries stay. 1.55.1 reported this case and left the guards low. A copy
  whose record was lowered is another folder too, so its record is merged into and never overwritten. The report says that this
  project's guards were raised into that folder's record.
- **The same happens where the file system gives folders no identity.** On some network shares and overlay file systems the check
  can't tell whether the git folder is still the same one. 1.55.1 then wrote the old record over whatever was there. It now merges, and
  the report says "its guards raised back". If the record there holds nothing the old one lacked, the old one is written back exactly.
  A file it can't read as a record (for example a project's own `roadmap.json`) is left in place. A damaged entry beside the others
  does not stop the merge: it stays, at no lower a level than the guards read in it.

### Fixed
- **A record no project reads any more is never written into another folder.** When `.git` is pointed elsewhere and a different
  folder, or a link, takes the old git folder's place, 1.55.1 could make a `.specs/roadmap.json` there, even in an empty folder a
  link led to. It now reports the change and writes nothing there.
- **Nothing is made where the folder above a git folder was replaced.** If no project reads a record any more, its git folder is gone,
  and the folder that held it was replaced (by a link to an empty folder, say), the check used to make the record wherever that led.
  It now reports it and writes nothing.
- **One line per record.** When one command makes a second guarded project read the same record, the report gave that record two
  lines with opposite outcomes ("put back" and "kept"). It now gives one. A project that starts reading a record nothing changed still
  gets the line "a guard record that appeared: kept".
- **Two records that became one file are judged once.** A link put at one project's git folder, pointing to another's, makes two
  records one file. So does a nested repository's `.git` linked to the outer one's. The check could write one project's record over
  the other's and lose an entry. Now the record in its own git folder is put back. The other's line says it was left to that record.
  A record reached through a link, or one nothing changed, is never the one chosen, so a record lowered in place is always put back.
- **Folders whose names differ only in case are two folders.** Windows can make a folder case-sensitive, and then `repo.git` and
  `REPO.git` are two git folders. The check treated their records as one file, so it could miss a lowered record or leave it to the
  other's line. Records are now matched by their folder's real path as the file system spells it, without folding case.
- **A record with thousands of entries is checked in time.** The merge read the whole record once per entry. With a few thousand
  entries added by a command, the check ran past its 10 seconds and was stopped, with no report and the guards left low. It now reads
  each record once: 20,000 entries take well under a second. A record padded past 1 MB is not merged at all: the check reports it as
  too big to merge in time and leaves it in place, instead of being stopped with nothing said.
- **Damaged values no longer stop the check.** A revocation set to `null`, a value nested thousands of levels deep, or two byte order
  marks at the start made the check fail on the record, or write back a file much larger than the one it read. The record is now put
  back or merged, and written compactly. On Node 18 to 24 a value nested more than about 4,000 levels deep still can't be written, so
  that record is left in place and reported as one the check can't merge.
- **The project that loses a record always gets the note.** When a command points one project away from a record that another project
  still reads (for example a linked worktree's `.git`), the note that its guards may have fallen was missing. With the record untouched
  there was no line at all. This now holds in either order of the projects: 1.56's first cut missed the linked worktree when the main
  worktree was the session's working folder.
- **A copy kept for an undo that then failed is deleted.** The file still holds those bytes, so the copy is not needed. Before, it
  stayed and counted against the session's 512 MB of kept copies. If putting the agent's version back also fails, the copy stays. The
  line then says the file holds the version from before and the agent's version is in the kept copy, and the report no longer says
  that something was put back. It also gives the command that restores the agent's version.

### Known limits
The 1.55.1 limits still hold, except where the items above change them.
- The merge can raise another repository's guards. This happens only when this project now reads that repository's git folder,
  because the two share the record. Two repositories' top-level projects share an entry there.
- When git moves the folder away and nothing takes its place, the record is still written back at the old place. The check makes the
  folder's `.specs/` again to hold it, and nothing reads it until a git folder is made there again (`git init`).
- A record lowered at a new git folder in the same command is still reported, not put back (1.46's limit: replacing the git folder
  drops its record).
- Two projects that read the same record by paths the file system does not resolve to one folder still get two lines. Examples are a
  hard link, or a network path to a local folder.
- A record that is now `{}`, `[]` or another file that is not a record is left in place and reported where the folder may not be the
  one before. The guards read such a file as damaged, at `ask` at least.
- Where the folder may not be the one before, a record that can't be merged is left in place and reported. That is one past 1 MB
  together with the record before, and on Node 18 to 24 one holding a value nested thousands of levels deep.
- These 1.55 limits are left as they were: the two copies of a state made by a move recorded as not made, a link left at a feature's
  old name, the case rename's carry, and races with writers that take no lock. Each is a report, never a silent change.

### Tests
- `node mcp/test.js` 4123 assertions (was 4095), `node cli/test-cli.js` 788.
- `10-guards-after-check.js`: a copy with its record lowered, and one with an entry of its own (both merged into); another
  repository's weaker git folder moved into the name (merged into); `.git` pointed elsewhere with another folder holding no record, or
  a link to an empty folder, left at the old name (nothing written). A record lowered in its own git folder (put back as it was). The
  two-projects row checks for one line per record. A record handed to another project, and two worktrees of one repository, keep the
  note. A link put at one project's git folder to another's, and a nested repository linked to the outer one (lowered or removed): one
  put back, the other left to it. The folder above a git folder replaced by a link (nothing made). A project that joins a repository
  (the record that appeared). The merge on its own: raised back, written back as it was, left in place when it lowers nothing or
  isn't a record, an entry named `__proto__`, a stricter meta, damaged entries beside the merged ones, and a key named twice. The
  double failure's line. From review 2: the two worktrees in the other order, a link put at a `.specs` folder (nested, and between two
  projects in both orders), a record left untouched beside its new reader, two git folders differing only in case (Windows), the
  meta lowered alone, `null` revocations, two byte order marks, deep values, and the time 10,000 entries take. From the verdict pass:
  a record two projects share, too big for the first read, a project that starts reading a record beside a worktree's note, and a
  record padded past what the merge can do in time, or with too little time left for its size. Kept copies no item names are removed
  (never through a link), and on Windows a real undo refused by a read-only file leaves no copy behind.

## [1.55.1] — 2026-12-19

Fixes to how the after-check handles the guards' record when a command changes which git folder a project uses. If you use the
approval guard (`ask` or `deny`) with linked worktrees, or with several projects in one session, update. No new tool, command,
operation or dependency; the MCP tool list is unchanged.

### Fixed
- **A record lowered in place is put back when the same command repoints `.git`.** Suppose one command points a project's `.git` at
  another git folder and also lowers the record it used to read. In 1.55 the lowered record was kept and reported as "changed again
  since". Other readers still depend on that record: the main worktree of a linked worktree, or another guarded project in the same
  call. It is now read where it is and put back as it was.
- **The report says when a record is no longer the one this project reads.** This happens when a command moves, removes or replaces
  the project's git folder, or points its `.git` at another one. The line for the old record still says what happened to it ("left in
  place", "deleted: put back", "could not be written back"). It now adds that this project no longer reads that record. When the new
  git folder holds no record of its own, that line is what tells you the guards fell to the level in `.specs/roadmap.json`. A call
  you approved still reports nothing. A record the project still reads through another spelling of its folder gets no such note:
  letter case, a link, a short 8.3 name or a network path to the same folder.
- **Another repository's record is never overwritten.** Suppose a command puts a link at the project's git folder name that leads to
  another repository's git folder, or moves another git folder into that name. Before, that repository's record could be overwritten
  with this project's, and its guards fell. It is now reported as "another folder now stands where its git folder was, holding a
  different record", and nothing is written. This also holds when the project's `.git` still names that path. If no record is there
  (for example after `rm -rf .git` and `git init`), the record is written back as before.
- **A record whose `.specs` folder is now a link is reported, and nothing is written through the link,** even when the link leads to
  a folder that holds no record.
- **A record put back through another spelling of its folder is read again through the spelling the project uses.** If that copy did
  not change, the file that was written is returned to what the command left. The report then says the record could not be written
  back instead of "put back as it was". This happens only when two different folders carry the same volume and file identifiers, as
  a shadow copy or a cloned volume can, and setting that up needs an administrator.

### Known limits
The 1.55 limits still hold, except where the items below change them.
- When git moves the folder away, the record at the old place is still written back there. The check makes that folder's `.specs/`
  again to hold it, and nothing reads it. Where `.git` became a file, the report says the record could not be written back.
- A record lowered at the new place in the same command is still reported, not put back (1.46's limit: replacing the git folder drops
  its record). This now also covers a git folder replaced by a copy with its record lowered. 1.55 put that record back; 1.55.1 reports
  it, because the check cannot tell such a copy from another repository's git folder.
- When one command changes the same record for two projects, the report gives it two lines, one per project.
- These 1.55 limits are left as they were: the two copies of a state made by a move recorded as not made, a link left at a feature's
  old name, the case rename's carry, and races with writers that take no lock.

### Tests
- `node mcp/test.js` 4095 assertions (was 4077), `node cli/test-cli.js` 788 (was 788).
- `10-guards-after-check.js`: rows where `.git` is pointed at a git folder with no record, with the old record untouched (in a `deny`
  project), deleted, lowered in place, or behind a linked `.specs`, and the same in a call the user approved. Also: the record deleted
  where the project still reads it, directly or through another spelling of its folder; a `.git` folder turned into a `.git` file; a
  linked worktree; two projects in one call; and a record whose write-back reaches another file than the one read. Another
  repository's git folder at the old place, by a link or moved into the name, with and without the project still naming it; a
  `.specs` linked to an empty folder; `rm -rf .git` and `git init`; a copy with its record lowered. The rows for a moved and for a
  repointed git folder now check the old place's line.

## [1.55.0] — 2026-12-18

The after-check follows dev-spec's own folder moves to where they end, so it now puts back what 1.54 only reported. If you use the
approval guard (`ask` or `deny`), update. No new tool, command, operation or dependency; the MCP tool list is unchanged.

### Changed
- **Moves are followed, not just reported.** The after-check replays, in order, what dev-spec recorded about a command's folder moves.
  A feature can be renamed away and back, archived and restored, moved twice, moved and then removed, or created and moved in one
  command, and it is judged where it ends.
  - A change dev-spec made on the way is left alone.
  - An edit made by hand on the way is put back to the state from before the command. A feature the command created has its state
    file removed; its folder and documents stay.
  - A move dev-spec could not make (its folder busy) is now recorded as not made, so later changes to that feature are judged as usual.
- **A spec state file that grows past 32 MB during a command is now judged.** The check reads it again, whole, up to 64 MB, when it has
  time, and judges it like any other file. One already over 32 MB before the command has no copy from before: a change to it is still
  reported.
- **A file the check could not read after a command is judged on the next one.** It is reported, and the next command in the same
  session that makes it readable is judged against the state from before the first command: put back when that state was 8 MB or
  less, reported otherwise. That ends when the file is readable again before the next command, at any other verdict on it (an
  approved command beside it, git moving it), when the feature is archived or removed, when a command in another project comes first,
  or an hour after the first command.
- **An Edit or Write you approved now covers only the file it writes, and only while it runs.** Its end is now recorded. A change to
  another file by a command running at the same time is put back as usual.
- **A protected test's content can no longer be slipped in through another feature's list.** finish reads every live feature's
  protected tests together. The check now counts it as lowering the guard when a write adds a test with content that no feature
  recorded to another feature's list, or to the feature's own list under another letter case on Windows and macOS. When it re-ticks a
  task, dev-spec now records, for a test it adds, the content another feature recorded, as it already did for other added tests.
- **A run line missing from an observed-run log is now reported.** That is a line dev-spec wrote during the command that is gone
  afterwards; it used to pass without a word. A log trimmed while another run line was being added is left alone only when the file the
  trim replaced held that line.

### Fixed
- A FIFO or a device put where a guarded file was (dev-guardian's baseline among them) no longer stalls the check. It is reported and
  left in place, as a folder there already was. A FIFO put where dev-spec's write journal is no longer stalls a dev-spec write, the
  check's own included.
- If the check fails on one file, that file is reported as left in place ("the check failed on it") and the other files are still
  checked. A failure while it follows the moves reports, as left in place, every feature state file and run log the command changed in
  that project.
- A feature folder renamed by hand only in letter case, on Windows and macOS, no longer has its state removed by the check.
- The guards' record is no longer removed by the check when a command makes a worktree's `.git` file name the same git folder another
  way: in other letter case, through a junction or a link, or through an SMB path to it.
- The report for a removed feature folder now says that git can restore the documents it tracks.
- A spec state deleted by hand is now put back when a dev-spec move or removal of it failed around the command (another agent's,
  recorded as not made before the command, during it or after it began). The failed move's record used to explain the deletion.
- A guards' record that appears during a command is kept and reported, never removed: removing it lowered the guards. This happens when
  the git folder is moved, by git (`git init --separate-git-dir`) or by hand, or when a worktree's `.git` file is pointed at another git
  folder.

### Known limits
The 1.54 limits still hold, except where the items below change them.
- **What the check can't follow is reported, not put back:**
  - a folder moved by hand between two dev-spec moves;
  - a run line added while dev-spec moves that feature.
- **A move recorded as not made that happened anyway, or was made by hand right after,** is judged like a folder renamed by hand. The
  state is put back where it was and removed where the folder went, or reported there when dev-spec's own lock moved with the folder.
  The documents stay in the moved folder. If dev-spec then moves that folder on in the same command, the state there is reported, not
  put back, and the feature has two copies of its state.
- **When the git folder is moved or replaced** (by git with `git init --separate-git-dir`, by hand, or by pointing a worktree's `.git`
  file at another git folder), the guards' record at the new place is kept and reported. A record lowered in the same command is
  reported, not put back, and the guards follow it (1.46's limit: replacing the git folder drops its record). At the old place the
  check writes the record back where the folder still exists, though nothing reads it there. Where `.git` became a file, it says the
  record could not be written back. A record still at the old place is reported as "changed again since", even when nothing changed
  it. The same holds when a `.git` file that named its git folder through a link is rewritten to name it directly and the link is
  removed in the same command.
- **A feature renamed by hand with a link left at its old name** (or, in a case-sensitive folder on Windows, at a case variant of the
  name): the state at the new name is removed and nothing is written back through the link. The feature then has no state in either
  place; the agent's version is kept.
- **A feature folder renamed by hand in letter case alone while its state can't be read** loses what was carried. The state is judged
  again only when a later command changes it, and then reported with no copy from before. A lock that is simply released is never
  checked again.
- **Two features swapped by hand between dev-spec moves:** the state at the moved feature's path is reported and left in place. The
  other path gets its state from before the command, written into the folder the swap put there, with the first feature's documents,
  as in 1.54. If that other state was also edited by hand before the swap, both paths get their state from before the command, and
  the documents stay swapped.
- **A removal you approved over MCP after a dev-spec move in the same command** is put back. The agent's version is kept.
- **A feature folder's documents are never put back.** git can restore the ones it tracks.
- **Files the check can't read are reported:** one over 64 MB, one it has no time left to read, or one still locked. An editor's change
  made between two commands, while the file is still unreadable, is put back as the second command's change. The agent's version is
  kept.
- **The protected-test rule compares with the lists from before the command:**
  - A test re-baselined by another feature's first tick earlier in the same command, then copied by another dev-spec write, is put
    back. The agent's version is kept.
  - A restore brings back an archived feature's recorded content and lifts.
  - A first tick in the same write still explains that write's changes to protected tests. A forged write can add a first tick too.
- **A background process that writes after the command returns is never checked.** The next command takes what it wrote as its
  starting point. The after-check covers what the approval guard lets through only for writes that land before the command returns.
- **The end of an approved Edit or Write is recorded a moment after it writes.** A check that reads in between counts it from its
  question only. A failed or declined Edit or Write has no end. Monitor keeps 1.54's rule.
- **Run lines:**
  - A run line taken out is reported, never written back. dev-spec records each line's fingerprint, not its text.
  - A trim that drops another writer's run line it never read puts the log back as it was before the command. The agent's version is
    kept.
  - Two runs logged in the same instant are put back in the order dev-spec recorded them.
  - A run line dev-spec lost itself is reported as taken out: one whose write failed after dev-spec recorded it, one still being
    written when the check reads the log, or one dropped by a trim that dev-spec recorded before that line. Nothing is written back.
- **The agent's kept versions are limited to 512 MB per session.** Past that, nothing more is put back; the rest is reported.
- **The approval guard's reading of command text is unchanged.** Its 1.53 limits and false refusals still apply where the after-check
  doesn't reach: the spec documents, other projects, calls it doesn't check.

### Tests
- `node mcp/test.js` 4077 assertions (was 4053), `node cli/test-cli.js` 788 (was 788).
- `10-guards-after-check.js` gains the 1.55 rows: a move never made, a feature created and moved, a protected test's content through
  another feature's list, an approved Edit's end and file, a folder or FIFO at a guarded path, a file over 64 MB judged on the next
  command, a run line taken out, a trim's race, a hand swap between moves, a rename in letter case alone; and, from a mutation pass, the
  rows its survivors showed missing (a FIFO at the write journal, a carry ended, the kept copies' bound, a judge that throws, among
  them). From the five reviews and their mutation passes: a move or removal recorded as not made anywhere in the journal (before,
  across or during the check), a refused rename retried or a copy put where it was going, a link at a feature's old name (or at a case
  variant in a case-sensitive folder), and the guards' record respelled (letter case, a link, an SMB path), hard-linked, moved with its
  git folder, recreated by the CLI, beside a decoy record above the project or a repointed `.git` file. `10-guards-protected-tests.js`:
  a re-tick's added test.

## [1.54.0] — 2026-12-18

A check after each command now catches a change to the spec state that the approval guard could not read in the command's text. If
you use the approval guard (`ask` or `deny`), update. One new hook; no new tool, command, operation or dependency; the MCP tool list
is unchanged.

### Added
- **The after-check (`hooks/after-hook.js`).** The approval guard reads what a command SAYS before it runs, and its known limits list
  the spellings it cannot follow (a script the agent wrote, a program, a value it cannot trace). The after-check looks at the FILES:
  before each Bash, PowerShell or other MCP server's call in a project whose approval guard is at `ask` or `deny` (the repository's
  guards' record counts), it records the spec state's guarded files — each feature's `.state.json`, `roadmap.json`, the observed-run
  logs, the guards' record, dev-guardian's launcher and baseline when a check runs its gate — and compares them after the call.
  - A change that dev-spec's own tools made, that git made (a checkout, a merge, a reset to an older commit), or that the user approved
    when the approval guard asked about the call is left alone.
  - Any other change is put back as it was. The agent's version is kept, the agent is told what changed and to ask the user (at `deny`:
    that only the user can make it), and the user sees the list with the command that keeps the agent's version instead.
  - A change it cannot put back safely — git also moved in that call, an approved call ran at the same time (in any session), no copy
    from before, the file in use or changed again, the check out of time — is left in place and reported the same way.
  - A CLI or a script run inside the same Claude Code session that adds an approval or lowers a guard counts as the call's own; the
    CLI's other writes — a feature archived, restored or renamed among them — and anything run outside the session (a terminal, a
    teammate) are left alone.
- **The engine records its writes to the spec state** before it makes them, beside the files (`.specs/.execution/writes.jsonl`,
  ignored by git, rotated past 512 KB): which file, what it will hold, which part of dev-spec wrote it and, inside Claude Code, in which
  session. The after-check reads it to tell dev-spec's own writes from the call's.

### Fixed
- **The spec state's JSON files end with a line break**, as editors and formatters write them: a hand edit or a formatter no longer
  shows a one-line change at the end of `.state.json` or `roadmap.json`.

### Checked, unchanged
- The end-of-turn gate's quick filter, for a claim that names its subject after "then": 201,600 generated messages in English,
  Portuguese and Spanish, and none the gate would answer that the filter let pass.
- A PowerShell function named like a built-in alias that removes or moves the spec state: refused, as before.

### Known limits
- The after-check is no sandbox. Its records are plain files in the project and in the temp folder: a call that changes them as well as
  the spec state is not caught.
- Not checked: a call run in the background (by the agent or by the user; Monitor's too), a call Claude Code never reports as finished
  (declined, denied by a hook or a rule, cancelled) or that runs over an hour, a project the call does not name, a project on a network
  folder, and the spec documents themselves (requirements, design, tasks — their gates read them).
- A check cut short (Esc while it runs, or its 10-second limit) leaves the rest unchecked and says nothing. After 7 seconds it puts
  nothing more back and reports the rest.
- A change that keeps a file's size, times and identity exactly is not seen; on a file system with coarse file times (FAT, exFAT), a
  rewrite of the same size within the same second may not be seen either.
- A folder on the way to a guarded file that is turned into a link is reported, not put back.
- After the user declines a call the approval guard asked about, a change to that project by another command in the next 11 minutes is
  reported, not put back.
- A protected test's recorded content changed in the same write as a task's first tick is taken as that tick's.
- The agent's kept version lasts until a day after the session's last check.
- A feature dev-spec moved in a way the check does not follow — archived, restored and archived again in one command, moved away and
  back (renamed and renamed back, archived and restored), renamed onto a name another feature left in the same command, or archived
  and made again under its name — has its spec state reported and left as it is. So does a feature moved and then removed (its state
  stays gone; the approval guard asks about the removal command itself), one created and moved in the same command, and one whose move
  dev-spec could not make (its folder busy). A forged state carried by such a move stays in force, reported.
- A spec state file over 32 MB, or one that cannot be opened, is reported, never put back: a forged state behind it stays in force,
  reported, and the command that makes it readable again has no copy from before it.
- A call you approved counts as yours for 11 minutes from the question: one that runs longer (a Monitor, a background command) has what
  it changes after that put back when another checked command is running, and so does an approved Edit, Write or Monitor asked before
  that command started (the agent's version is kept, with its command).
- Rare races, each with the agent's version kept or the change reported: the observe hook's trim of a log against an undo, two journal
  rotations at once, a trim that loses another writer's run line (the whole log put back), two runs logged in the same instant (put back
  in the order dev-spec recorded them), a hook input slower than two seconds to arrive (not checked). The kept versions have no size
  limit of their own.
- A change that comes through git is left alone when HEAD moved to a commit dated before the call and the files then hold what that
  commit holds, however it was made. A commit's date is set by whoever makes it, so a commit made in the same call with an earlier date
  counts as git's too. git's other moves (a stash) are reported, never undone; so is a reftable repository's. A reset or checkout that
  leaves HEAD where it was, or a stash apply, is no git move to the check: what it changes in the spec state is put back, the agent's version kept.
  The repository's guards' record is put back even then: git never writes it.
- Its records and git's are files the call can write: a hook file run by hand, or dev-spec's CLI run with the Claude Code session's
  environment removed, writes as dev-spec. A temp folder the hook cannot use turns the check off without a word.
- An editor's change to a state file while a guarded call runs — while Claude Code waits for your permission too — is put back like
  the agent's (kept, with its command).
- A feature folder the call moved or removed without dev-spec gets its state files back where they were, not its documents.
- An MCP server started before the update records nothing, and neither does a dev-spec command run from the previous version's folder:
  a write it makes while a checked call runs is put back (a folder it moves gets its state files back where they were). Restart Claude
  Code after updating, and use the command lines the new version prints.
- A call whose input is over 64 MB is not checked; the approval guard asks the user about it instead. A call whose output is over
  64 MB is not checked either, and nothing says so.
- On Windows and macOS file names are compared ignoring case, elsewhere exactly, whatever the folder itself does.
- The same agent's calls are taken to run one after another: an Edit or Write you approved, run by that agent beside a checked command,
  does not count in that command's check.
- The record and comparison have no time limit of their own: in a project with very many features the hook can run out of time, and
  that call goes unchecked without a word.
- The approval guard's false refusals and costs that 1.53 stated are unchanged: the after-check catches what the guard misses, and
  the guard was not narrowed.
- What it costs, measured on Windows (as a multiple of starting Node alone): before each command in a guarded project, 1.7× with 10
  features and 2.4× with 100 (a session's later calls; its first call, the first after an update and a file that changed cost 2.0× and
  3.8×) — it runs beside the approval hook (1.3×), so the command waits for the slower; after it, 1.6× and 2.2×
  when nothing changed. Elsewhere, about the approval hook's own cost.

### Tests
- `node mcp/test.js` 4053 assertions (was 4026), `node cli/test-cli.js` 788 (was 788).
- New: `10-guards-after-check.js` — the record, the comparison, each kind of change judged, the restore's checks, git, the approval
  hook's record of an asked call, hooks.json, and no engine loaded for a call with nothing guarded.
- Test runs no longer see the Claude Code session they were started from (`CLAUDECODE`, `CLAUDE_CODE_SESSION_ID`).

## [1.53.0] — 2026-12-17

The approval guard now follows what a command's words stand for, the older gap its known limits had named since 1.48. If you rely
on it, update. No new tool, command, hook, operation or dependency; the MCP tool list is unchanged.

### Fixed
- **The approval guard let through a change to the spec state's files when no word of the command named them as written**, at `ask`
  and at `deny` (older). It now reads these ways of reaching them, in Bash, PowerShell and cmd.exe, whether the command removes, moves,
  packs, copies over or writes them:
  - a loop's value after a `cd` or inside a longer word, what is listed in a folder the loop itself goes into, and what another command
    prints;
  - a value set by other means than a plain assignment — Bash's builtins that read or set one, PowerShell's cmdlets, scopes, lists,
    several names at once, joined and formatted strings —, and an assigned command whose file list goes on over several lines;
  - a program or a short script held by a variable, and what a child shell, a function or a script block is handed;
  - what a listing hands on through its filters — by a pipe, to `xargs`, a loop, a variable or a pair of parentheses —, and in Bash the
    folder or the last name of each item. A filter by name or by path is read, git's own exclusions and
    patterns among them: a clean-up whose filters take only other files says nothing;
  - removers by other names: a trash, an archiver that deletes what it packs, a file object's own methods.

  A condition on the files it goes through (`if`, `&&`, `case`, a `catch`) is read for what it says of them, in each of its branches.

  It lets nothing through that 1.52 stopped for what it does — a command 1.52 refused only as too long to read may be read now — and answers a
  command that reads the specs or copies them to another folder as 1.52 did. Other spellings remain: see the known limits.
- **A read-only `find` beside a removal could keep the approval hook busy past its 6 seconds**, and the command was then asked about (1.52):
  a search that removes nothing no longer has its folders searched for projects.
- **A long chain of PowerShell assignments (`$a = $b = … = 'x'`) left the approval hook without an answer**, so it was asked about. A
  64 KB chain is answered in 0.7 s now, by what it does.
- **The end-of-turn gate sent back some honest answers and let others through:**
  - in Portuguese and Spanish, "não verifiquei o login" and "não testei — só li o código" (and their Spanish forms) now count as saying
    that something was not checked, and so does a plain "I did not test it" in English;
  - "Unverified: none", "Por verificar: nada" and "0 tasks unverified" no longer count as saying so, and neither does an admission
    that is struck through.

### Known limits
- What the approval guard's new reading leaves out, and lets through:
  - when the search starts above `.specs/`: files chosen by a condition in the loop's body, by what is in them, by git's status or
    attributes, by a set of characters, a word boundary or more than 64 alternatives in a pattern and, in PowerShell, by their size or date;
    and the folder of an item it found;
  - a `cd` into a folder that `find` gave, a destination that `xargs` adds at the end, and a loop's item that `echo` or `read` hands to another
    name;
  - in PowerShell, the folder of a listed item wherever the search starts, one item picked by its position, and what a function or an `if`
    gives back;
  - git's own move of a listing, of the whole folder or of a wildcard; a Bash name reached through another name, an associative array, and
    fields split by a separator of your own;
  - a name set again in a branch, or in the body of a function, and two Bash names that differ only in case in a command that also runs
    PowerShell: the last value written counts;
  - a list that goes through a file, inline scripts and script files, a value changed by a string's own methods or by an expansion's
    operator, a property read on plain text, and a listing that another program rewrites into other names;
  - cmd.exe's delayed variables, a shell on another machine, a link to `.specs/` that has another name, and scripts nested in one another
    more than a few levels deep;
  - a listing that goes through more than 64 filters, and a command too long or too nested for these readings that does not name the spec state.

  1.52's other known limits stand, except those on listings and on the removers named above.
- A command that names the spec state and is too long or too nested for these readings is refused at `deny`, as one too long for the
  older ones is.
- Refused as before, though it leaves the project's spec state alone:
  - a PowerShell removal or move of everything in a folder by a wildcard (`Remove-Item dist/* -Recurse`), a loop over a list of folders that
    lists and empties each, and a `find` that removes every `.json` below a folder: each may take another project's `.specs/`
    there. Name the folder itself instead;
  - a clean-up from the project's root that leaves `.specs/` out with an exclusion (`-not -path`, `-Exclude`). Name the folders to clean instead,
    or list them with git, whose exclusion is read (`git ls-files ':!.specs'`).
- Refused now, though it may be harmless:
  - a line-end converter or an in-place edit over everything git tracks, or over every `.json`: it rewrites the state files too. Leave
    `.specs/` out with git's own exclusion;
  - inside `.specs/`, a removal in a loop whose condition picks the documents alone, or asks what no whole state file answers with yes (is it
    empty, is it a link), and, in a session that stands in a feature's folder, the removal or rename of a folder by its relative name, as with
    its whole path;
  - an `rm` without `-r` in a loop whose listing names folders too, `.specs` among them, as `rm .specs` is: list the files alone (`-type f`);
  - a removal's text that a variable holds and hands to a script, as with the same text written there;
  - a loop over everything below the project's root that removes a file where a program of yours says so (`node check.js "$f" && rm "$f"`): the
    guard does not know what that program answers for the state files. Leave `.specs/` out of the listing with git's exclusion.
- A file command that loops over the state files to rewrite them is refused even when it only adds a line break at their end: the
  engine writes those files.
- Judged for many projects at once on a busy machine, a 64 KB chain of PowerShell assignments can still take the hook past its 6 seconds: it
  is asked about.
- The end-of-turn gate sends back once an admission that names a thing it does not know. After "Unverified:", a dash, an
  arrow or a code span still counts as an admission.
- What it costs, measured on Windows: a command that names the spec state takes about 11 ms longer to check with the approval guard
  on; other commands, nothing measurable.

### Tests
- `node mcp/test.js` 4026 assertions (was 3890), `node cli/test-cli.js` 788 (was 788).
- New: `10-guards-state-reach.js` — each class through the hook, the everyday commands that must say nothing, and what bounds it, with the
  reviews' own spellings as a fixture; the admissions in three languages, sent back beside let through; the assignment chains' cost, as counts.
- The commands were run for real: 13,658 random ones in Bash and PowerShell containers (4,827 changed the spec state: 1.52 missed
  2,864, 1.53 misses 16, all in the limits above), and 196,718 commands of real sessions judged by both versions (16 answered otherwise: 13 write to
  the state files, 3 hand a removal's text to a script).

### Docs
- The approval guard's code is in modules of its own, out of `guards.js`, which had grown too large for one of dev-guardian's scanners
  to read in time.

## [1.52.0] — 2026-12-17

Two gaps in the guards that 1.51 named in its known limits are closed. If you rely on either guard, update. No new tool,
command, hook, operation or dependency; the MCP tool list is unchanged.

### Fixed
- **The approval guard let through the removal of a whole folder that holds the spec state**, at `ask` and at `deny`: the
  project's own folder, or one above it, removed, moved, renamed or mirrored over, since no word of the command names
  `.specs/` (older). Each is read now, in Bash, PowerShell and cmd.exe:
  - by its path, after a `cd`, in a variable, a path the command puts together, a loop's list, a brace sequence or a wildcard,
    through a child shell or a wrapper, from the folder the command runs in, with a blank in its name however it is quoted, and
    where a listing names it — handed on by a pipe, to `xargs` or to a loop, whole or by its items' names;
  - by `find`, whose expression is followed as find follows it: the names it takes, those it leaves out or prunes, its depth;
  - by a name PowerShell's `Remove-Item` looks for at any depth (`-Recurse` with `-Include`);
  - by another name of the same folder: a link above it — one that a wildcard path names or takes too, and one below a listing
    that goes through links (PowerShell's with names to look for, cmd.exe's `for /r`) —, or a Windows short name. A link removed alone is not the folder it
    points to, and says nothing; a mirror over a link, or a removal written with a separator after the link's name, is, and so is
    a link robocopy meets in the folder it mirrors or moves;
  - a package with a spec of its own, from a repository root with none: each project in the folders the command takes is
    judged by that project's own guard level, and so is a project whose content a wildcard takes from outside it.

  It is a reading of its own: every other rule answers as in 1.51, and a folder that never used dev-spec is asked nothing. A
  dry run, a removal with no recursion, an rsync or robocopy that keeps `.specs/` by its own rules (read in their order, as each
  tool does), and clean-ups of other folders (`node_modules`, build output) say nothing.
- **An edit the edit guard could not check in time went through.** With guard mode on, a check that fails, or that has no
  answer after 6 seconds, now asks for confirmation and says why, in the project's language. Until now the edit went through
  when the check took longer than Claude Code waits for a hook (10 seconds) or ended in an error. Where the guard is off
  nothing changes.

### Known limits
- What the reading of a whole folder leaves out:
  - a folder that an unknown variable or another command's output names, a listing kept in a variable included, and Bash's
    extended patterns and short names for the folder before;
  - a listing that another command filters on its way to the remover, and in a loop the items that a wildcard or a listing gave
    once a condition in its body tests them, or where the listing leaves names out;
  - a project more than one folder below the one removed (three for `find` and a recursive listing), and links deeper than the
    folder robocopy mirrors and its package scopes;
  - files that `find` picks by age or size, or by a name no text gives, and files that a listing finds by their own names behind a link;
  - inline scripts and script files, and what a shell on another machine or in a container does to a folder it shares;
  - git's own commands that move or remove a folder or a worktree, and removers by other names; a path that goes up (`..`)
    through a link;
  - in a session where no project has the guard on, a search that takes more than 6 seconds.

  1.51's other known limits stand.
- A fixture, a worktree or any other folder that holds a project with the guard on is refused at `deny` too when a file
  command removes it, or moves or renames everything in it, on purpose: run it yourself, or turn that project's guard down first.
- Refused, though the project's folder may not be the one taken: a removal of a folder above it that PowerShell remoting runs on
  another machine, an rsync over it whose rules stand in a file, a command that removes a folder of the project's name from more
  than 256 different folders, a wildcard path that goes through more than 2,048 folders, and one over 64 KB that starts a removal or a move past that point.
- The edit guard stays silent on trouble before it knows that guard mode is on (a project folder that never answers).
- What it costs, measured on Windows: a command that removes or moves files takes about 45 ms longer to check with no guard
  on and about 150 ms longer with the approval guard on, a `find` that removes from the top of a tree of thousands of folders up to
  1.5 s longer; an edit with guard mode on, 20 to 80 ms longer.

### Tests
- `node mcp/test.js` 3890 assertions (was 3820), `node cli/test-cli.js` 788 (was 788).
- New: the whole folder through the hook (its forms, the packages, links, short names, the sessions and everyday commands
  that must say nothing, and what it costs, as counts) and by its text alone on both platforms (cds, variables, loops,
  conditions, rsync's and robocopy's rules, find's expression, listings); the edit guard's deadline (a late, failed, out-of-memory,
  exited or absent worker). Each fails on 1.51.0.
- The design-system cost rows read CPU time instead of the wall clock: one failed on a busy machine on time the process did
  not run. The mutants of what they guard still fail them. The UI checks' row failed in a container even so: one side of its ratio had
  started the read-ahead workers and the other had not. Both read without them now, and the reads are counted.
- `npm run test:docker` gives a suite an hour instead of 20 minutes: a run that was only slow was cut, with an empty log.

### Docs
- The maintainer notes name the guards' older known limits by class, with no command line for them.

## [1.51.0] — 2026-12-15

The approval guard reads many removals and overwrites of the spec state it let through at `ask` and at `deny`: most of them
were named in 1.50's known limits, some are older. If you rely on the guard, update. The end-of-turn gate reads a claim in
bold, and an honest answer in bold is no longer sent back; `spec_finish` reads a dev-guardian check over a sub-project in the
project's terms. No new tool, command, hook, operation or dependency; the MCP tool list is unchanged.

### Fixed
- **A removal or overwrite of the spec state could go through the approval guard** at `ask` and at `deny` in forms it did not
  read. Each is read now:
  - in PowerShell: a list a variable takes, spaced, over several lines, inside `@( … )` or `( … )`, behind a type or glued to
    its `=`, where the variable is removed; a loop's list behind a type; a loop's variable given its own value again, or copied;
    a path in parentheses with its parameters written after the `)` (not a Join-Path built from a group of its own: Known
    limits); a listing's filter, in every folder its path's last-name wildcard matches; an assignment whose type holds brackets
    (an array or a generic type, nested to any depth), glued to the command it runs — it went through where the same with blanks
    was refused; an assignment with a blank on one side of its `=` or inside its left side, however many words its left side
    has, read as its spaced spelling: the command it runs and the value it gives (older), and a left side with types before
    its first name, or with several names and no type, the file command its value runs (other left sides: Known limits); a
    value added to a list with `+=`, glued or spaced, in a loop too, read beside what the list held, as an item of it (older;
    a string it joins to another: Known limits); a listing of the folders it names (by position or after `-Path`), piped into
    a cmdlet that writes or empties the files it is given, each name it lists, every name below for a recursive one (older; a
    folder a variable names: Known limits);
  - in cmd.exe: its `for` loop variable, each word of its list split at blanks, `,`, `;` and `=` (below the folder `/r` walks),
    in a `for` (in its list too) or a `cmd /c` of a loop's body, and in `git`, a child shell's script and a `cd` or `pushd`
    before the body's next command, and written right before more of a name where its value alone names a dev-spec file or
    folder, its modifiers too (older; a value that names one only joined to that text: Known limits); a command after `@`,
    glued or spaced, or after an `if` condition in every spelling cmd.exe reads (its words apart by `,`, `;`, `=` or a tab, a
    comparison glued to quoted or empty sides, the comparison words), in a loop's body or not; an escaped `;` or blank between
    names, beside a quote or inside a program's name too, and an escaped quote, which opens none; a shell's name written right
    before its switches, as cmd.exe ends the name, a quoted script after them too (older); a quoted command line, spaced from
    `/c` or written right after it, with more words after its last quote or not, read as cmd.exe runs it;
  - in both: a blank that cmd.exe or PowerShell splits words at but that is no plain space (a Unicode space, a vertical tab, a
    form feed);
  - a file operation whose names are none of the command's words never reached the guard: find's own delete or `-exec`, a
    listing piped into a remover, into a writer in place or into a writer xargs hands the names to (behind another command, a
    folder or `.exe` too, or on the next line after the pipe), PowerShell's remover with a filter of its own or named with its module, a remover written right after
    a brace, a sign or cmd.exe's `@`, a program spelled with Bash's `$'…'` escapes, cmd.exe's switches written right before its
    `/c`, and a blank the hook's first check did not take for one (U+0085, U+180E);
  - find's tests, as find matches them: a name test's leading wildcard matches a leading dot; a path test with a wildcard
    matches across folders, a regex any name below; a delete or a command reached with no name test before it acts on every
    file; a Bash listing of every name (find with no name test, `ls -a` or `-A`, named with its folder or `.exe` too) handed to
    a remover, or find's to a writer in place, hands it every name below; and a find listing with `-depth` or `-d`, which 1.50
    read as taking the next word for their value (older), or that names no folder, which searches the current one;
  - Bash's brace sequences of letters or numbers, in either direction, in a loop's list too; past the bound of a word's
    alternatives, each group is read as any text;
  - a script another process runs (a child shell, a subshell — after `if`, `while`, `!`, `time` or `coproc` too, or several of
    them —, a command substitution in either spelling, a heredoc fed to a shell, a command, a group, an `if`, a loop or a `case`
    in a pipeline or sent to the background, a coprocess) keeps its own `cd`, variables and lists: where one changed them, the
    command is read a second time that way and what that reading refuses is added. A script a shell sources from its standard
    input is read as the shell's own (the edit guard reads it as 1.50 did).
- **The approval guard reads the 8.3 short names Windows' own file search matches.** cmd.exe's wildcards, and Windows
  PowerShell's `-Filter` of a listing handed to a remover, match a file's short name as well as its long one: a wildcard that
  matched only a dev-spec file's short name removed it with no refusal, even at deny (older). PowerShell's own path wildcards,
  which match long names only, are read as before.
- The observed log is read at any depth: a recursive search by its name, handed to a remover or to find's remover, removed it
  with no refusal (older).
- A path that reaches the project's `.specs` folder, or dev-guardian's, through a wildcard folder above it was not read as
  reaching it, even at deny (older).
- **The end-of-turn gate read a claim in bold as no claim** ("the tests **pass**"), in every language. Bold also hid the checks
  that keep a zero count from passing as an admission: on 1.50 a claim of finished work beside a bold zero count of failures
  was taken as an honest admission and the gate stayed silent, in all three languages. Emphasis is now taken out before the
  gate reads a closing message, so both are sent back: every answer is the one the same message gets without its emphasis. An
  honest answer in bold ("**não corri** os testes") is no longer sent back.
- In Portuguese and Spanish, "não corri nenhum dos testes" / "no ejecuté ninguna de las pruebas" (and after "testei" / "probé")
  name the checks, as "os testes" / "las pruebas" do.
- **A dev-guardian check over a sub-project** (`--project api`) names its findings from that folder; `spec_finish` compared them
  with the project's own files as written, so after a merge the feature's own deferral marker was a warning instead of the
  blocker. The findings are now read in the project's terms when the check's command has one plain shape: a program word or
  none, dev-guardian, `scan` and `--project <folder>` right after it, then plain words only (Known limits).
- The failed gate's own lists named one place and rule once per finding (dev-guardian gives one finding per kind of suppression
  on a line), and "+N more" counted those twins: each place and rule is named once, and "+N more" counts the others.

### Changed
- The approval hook keeps what it reads from a path, up to a bound, for every project after the first. On the slowest long
  commands measured (near 64 K, through 12 projects) it reads a path 1.4 to 32 times less often than 1.50 (2 to 32 times on
  Windows). That pays for 1.51's new readings on Windows, 0.84 to 1.08 of 1.50's time (0.18 to 0.37 for three that are
  refused as too long in the first project), and for part of them on Linux, 0.93 to 1.57 (two runs: the same reads, not the
  same times).
- A find delete after a plain name test in every branch is read as a write of that name, no longer as a removal of everything
  below: find removes a folder only when it is empty, so a feature's folder of that name stays. It ships with find's leading-dot
  reading above, without which it would let a dot file go.

### Tests
- `mcp/tests/10-guards-shell-writes.js`: the approval guard's new refusals, each answered otherwise by 1.50, in Windows' reading
  and in Linux's — PowerShell's held lists, Unicode blanks, `( … )` paths and filters on a wildcard folder, cmd.exe's loops,
  `@` and quoted lines, the 8.3 short names of cmd.exe's wildcards and of a listing's `-Filter`, the observed log at any depth,
  a `.specs` or dev-guardian folder after a wildcard folder, find's deletes and tests, piped and filtered removals, brace
  sequences, a child's `cd` and variables; what stays refused, asked, allowed or silent beside them (two of 1.50's silent rows
  now refused); a filtered listing given its folder by `-Path` still refused, beside a `-Filter` word that is another parameter's
  value or a filter with no name; PowerShell assignments with a blank by their `=`, past any count of words and behind nested
  types, values added and listings piped into a writer in place (folders after `-Path` too); cmd.exe's `if` conditions in every
  spelling, `;` lists, nested loops (an inner list on the outer variable too), escaped blanks beside quotes and escaped
  quotes, a loop's variable in git, a child shell or a `cd`, and a shell's name glued to its switches, a quoted script after
  them too; the edit guard's reading; the approval hook at `deny`; the readings by the text alone make no
  file-system call; the second reading's cost as counts, and the hook's rounds sharing it; find's folders × names and a
  compound in a pipeline, as counts.
- `mcp/tests/10-guards-guard-downs.js`: the hook's first check wakes the new shapes in both platforms' readings (a writer
  behind xargs, a `$'…'` word and a pipe that ends a line too).
- `mcp/tests/10-guards-hooks-cost.js`: a path's facts are read once across projects, kept by shell, never past their bound; a
  child that changes nothing is read once; what the new readings cost (counts: a run of `@`s or `if` conditions, a listing's
  `-Filter` past its bound, an assignment's spaced spelling), and a run of lone `@`s against glued ones (a ratio of times);
  the first check's reading of a pipe's writers and of `$'…'` words is linear.
- `mcp/tests/10-guards-stop-gate.js` + `fixtures/stop-emphasis.json`: honest answers with emphasis, their dishonest namesakes,
  claims in bold; the admission pin reads a message without its emphasis (`03-languages.js`).
- `mcp/tests/09-evidence-guardian.js`, `cli/tests/09-evidence-guardian.js`: a check over a sub-project in its one shape, and
  commands outside it (read from the project's root); each place and rule once.
- `mcp/tests/15-quality-design-system-workspaces.js`: the component-files row times CPU, not the clock (it failed under load);
  `mcp/tests/15-quality-ui-project.js`: the project UI pass's cost row too (it failed in a container beside another suite).
- `node mcp/test.js` 3820 assertions (was 3761), `node cli/test-cli.js` 788 (was 786).

### Known limits
- The approval guard still does not read every removal:
  - a name passed into a script block (as its arguments, through a pipe, or to a block a variable holds) is not followed into
    it; a loop's or a list's value carried into another variable through another command's output is not read where it is
    removed; two paths each in its own parentheses given by position, a path built by a subexpression, and a path a Join-Path
    builds from a group of its own (another command's output, a variable in parentheses) are not read (older); a PowerShell
    variable written in braces on the left of an assignment is not read as that variable's value, and a value given with a scope
    prefix or to several variables at once is not followed to where it is removed (older); the file command an assignment's
    value runs is not read where its left side has a type before a later name, an attribute or a name in braces, and a string
    joined to another with `+=` is read as a list's added item, not as the joined name (older); a PowerShell
    variable's value, or a loop's, is not put into the double-quoted script of a child shell it starts (older); a listing of a
    folder a variable or a loop names, piped into a cmdlet that writes or empties the files it is given, is not read as
    writing the names in it (older); a remover
    held in a PowerShell variable and called through it is not read as a remover; words after a `)` in a command, or on a list's
    next line, are read as a command of their own;
  - cmd.exe's loop over a file's lines or a command's output is not read; cmd.exe given a quoted command line with more words
    after the quotes is read by its text alone: a project inside a folder it removes in is not looked for; a cmd.exe command
    line inside another one's, with no quotes of its own, is read up to its first parenthesis; a cmd.exe loop's value that
    names a dev-spec file or folder only once joined to the text written around its variable, and its modifier that searches
    a variable's folders, are not read; a Bash script in single quotes on a cmd.exe line is not read (older);
  - the names a loop removes are read against the folder the command started in, not the one a `cd` before the loop moved
    to, in PowerShell, cmd.exe and Bash; a loop's value that is a Windows short name is not read by the short-name rule (older);
  - a recursive removal of a folder that holds a dev-spec project, the project's own folder or one above it, is not read as a
    removal of its spec state; a listing of that folder piped into a remover is (older);
  - in Bash, a variable set inside `eval`, by `read`, by `set --` or from the output of a command `eval` runs is not followed; a
    loop's variable written inside a word and a brace list right after a variable are not expanded; a function called in a
    child shell is read as if its `cd` and its assignments reached the caller (older); a list of commands joined by `&&` or
    `||` and sent to the background is read as if it ran in the shell itself;
  - a remover run through a multi-call program, through PowerShell's call operator where a pipe feeds it, or
    given a switch spelled with a dash other than `-`; rsync's own deletions; and the files xargs hands to a mover (older);
  - the names a listing the guard does not take for one prints (git's list of files, du, tree, fd, find writing its list to a
    file or searching a folder a variable names), or a listing handed through another command first (a filter, a sort, a loop
    over its lines), piped into a remover or a writer in place; behind xargs, a writer given operands of its own or a replace
    string, dd's output and a link made by force (older);
  - a recursive PowerShell listing with no filter, of a folder that does not exist, is read as that folder's listing:
    PowerShell then searches every folder below for that name;
  - a dev-spec project more than one level below a removed folder is not looked for; from a session where no project the
    command names has the guard on, neither is a project with the guard on that the command reaches through a folder word the
    shell reads differently from its text (a wildcard, a brace list, a provider path, an option of `cd`, a word read against
    another `cd` than its own), nor one inside a folder the command removes whole (older);
  - a short name in the hashed form Windows gives past four names that share a prefix is not read.
- A command whose child changes the folder or a variable is read a second time without asking the file system: a Windows short
  name there is read by its rule alone. That reading starts at the first child that changed something and has its own work
  bound (256 K: each command it reads after that child counts 64, each value of the state it copies counts 2, besides the paths
  it reads); past it the command is too long, and refused at deny — about 2,000 child groups after such a child, which 1.50
  read.
- The approval guard refuses a few more commands that reach nothing of dev-spec's:
  - a recursive removal by PowerShell's own filter of a bare name, or a listing filtered by one and piped into a remover, at
    deny in any folder: the name may be a feature's folder in a project below (1.50 let it through when the command named
    nothing else of dev-spec's); so is a find listing of a bare name piped into a remover through xargs, its `-depth` forms
    too, as the same find's `-exec` already was;
  - a filter that may match a dev-spec file's short name, in PowerShell 7 too: its `-Filter` never matches a short name, but
    the guard cannot tell it from Windows PowerShell 5.1's;
  - a listing piped into a remover whose filter names and wildcard folders, or whose folders and own `-Filter` values, make
    more than 200 pairs, read as every name in those folders; a very long command made of many loops, filters or lists a
    variable takes, or a cmd.exe script that its loops' values make longer than 64 K, as too long, sooner than 1.50;
  - a cmd.exe wildcard that may match the short name of a dev-spec file or folder, in any folder, cmd.exe's `for /r` over a
    folder, and its `for /d` over a wildcard folder, behind an `if exist` too or with its variable in a nested `for`'s list:
    the guard does not know what the folders below hold;
  - a cmd.exe `if` comparison whose right side holds an escaped blank, read as if that blank ended it (cmd.exe keeps the blank
    in that side);
  - a cmd.exe path between escaped quotes with a blank in it, read as its words apart: cmd.exe opens no quote at an escaped
    one, though the command it runs may take the path whole;
  - a cmd.exe loop's variable, with modifiers or not, read as the value its loop holds (a modifier may give another path): a
    command on it is asked about or refused as the same command with that value written out is;
  - a child shell's or subshell's `cd` or assignment followed by a removal that its change would have made harmless, as before:
    the second reading only adds refusals;
  - a filtered PowerShell listing of another folder handed to a remover, when its filter may name a dev-spec file or folder,
    and a removal of a folder's entries by a wildcard with `-Recurse` in PowerShell and cmd.exe, whose wildcard matches
    `.specs`: the guard does not look inside the folder, as before;
  - a `*` between blanks in a PowerShell expression is still read as a wildcard where the statement may name a dev-spec file,
    and asked about;
  - a filtered PowerShell listing whose folder is given by `-Path` and handed to a remover is still refused, as in 1.50;
  - find's own delete or `-exec` with no name test, whatever its other tests (empty files or folders, a size, newer than a
    marker), and a find listing of only its start (`-maxdepth 0`) piped into a remover: read as every name below;
  - a find path test that starts with a wildcard, read as every name below each start; one with `-ipath` or `-iwholename`,
    read with no leading folder; and one with no wildcard or behind a negation (`-path ./dist -prune`, `-not -path
    './.git/*'`), read as that path below every start (behind a negation, in a listing piped into a remover, as every name
    below);
  - a find listing or delete confined to one folder by a path test with a wildcard, piped into a remover or behind `-exec`,
    still refused as 1.50 refuses it; behind find's own delete, which 1.50 let through, refused too;
  - find's folders × names past 2,000 pairs, both more than one, where the folders are not plain names read alike (a wildcard,
    a variable, a sign) or the names are those of path tests with no leading folder: read as every name below;
  - find's own delete over many folders and names after a `cd` into a long folder name: each relative path read after it counts
    that name's length toward the work bound (about 17,000 pairs after a 60-character folder), past which the command is too
    long, as find's `-exec` already was in 1.50, which let the delete through.
- A very long command (near 64 K) that moves through many projects with `cd` can still take the approval hook past its deadline
  on a slow or busy machine (the heaviest measured reached it in some runs: 1.50 and 1.51 alike on a busy Windows machine,
  1.51 once in five on Linux, where 1.50 stayed under it): each project still judges the
  command, and one whose children change the folder or a variable is read a second time once for each project (up to about
  twice 1.50's time just under that reading's bound; past it, refused at once). It is then asked about, never let through. A
  long command that reaches one project only takes a little longer than in 1.50 (up to about 0.2 s, 1.7 times 1.50's time,
  near 64 K), but for a find delete over thousands of folders and names, which 1.50's hook let through unread: it is now read,
  in up to about 0.4 s near 48 K (0.55 s through 12 projects; Windows, measured). A very long chain of PowerShell
  assignments is asked about at the hook's deadline, at deny too.
- On Windows a command past 64 K, or with more than 16 `cd`s, that names a revision such as `HEAD~1` may still be asked about in
  a project with no guard on.
- The approval hook's own end when a read never returns was tried on Linux, in containers: it answers before Claude Code's
  timeout and its process ends. That Claude Code acts on that answer there is untried (it does on Windows), and macOS is
  untried. A read the operating system holds even against a kill can still keep the hook until Claude Code's timeout, and the
  call then goes through.
- The edit guard does not take a blank that only cmd.exe or PowerShell splits words at as a blank. It has no deadline of its
  own: a command that takes it longer than Claude Code's hook timeout to read goes through it, as in 1.50.
- The end-of-turn gate in Portuguese and Spanish still sends back once "não verifiquei" / "no verifiqué" followed by a thing of
  the product or by "nenhum dos testes": verificar also means "to notice", and nothing in the sentence tells the two apart.
  An asterisk, or a run of two or more underscores, that is not emphasis is taken out too, so the digits around one can join
  into one number and change what a count says; one underscore is not read as emphasis.
- A dev-guardian check over a sub-project is read in the project's terms in one shape only: the whole command a program word
  or none, dev-guardian's own word, `scan`, then `--project <folder>` or `--project=<folder>` right after it (the command's
  only word starting with `--project`), the folder plain (letters, digits, `-`, `_`, `.`, `/`), relative and with no `..`,
  and plain words after it — no quote, escape character, separator, redirection, glob, variable or comment. Any other check is
  read from the project's root, as before. A runner that starts dev-guardian in another folder than the check's, and a
  `--project` that is a link to the project itself, are still read as that folder below the project.

### Compatibility
- No tool argument changes. One key is added: an entry of a dev-guardian check's record (its `top` findings and its test-integrity
  ones), stored with a feature's finish checks and returned by `spec_finish` and `finish --json`, may carry an optional `times`
  count, the findings it stands for; earlier versions ignore it, and a record without it counts as one. No step is needed after
  the update. dev-guardian stays at 3.24.0.

## [1.50.0] — 2026-12-11

The approval guard reads PowerShell's lists, filters and loops, and the lists of Windows' own file commands: a removal
that named the spec state in a list could go through, even at `deny`. A network folder that never answers no longer lets
a call past the guard. No new tool, command, hook, operation or dependency; the MCP tool list is unchanged.

### Fixed
- **A removal, move or overwrite of the spec state named in a PowerShell list could go through** at `ask` and at `deny`:
  the guard did not read every name of it. A list is read whole now: its commas spaced or not, over several lines (into
  a pipeline or a loop too), inside `@( … )` or `( … )`, after a parameter and a colon, its names between `;`s too. So
  are the lists of Windows' own file commands (`del`, `rd`, `copy`, `move` and the like), their switches apart or glued
  on, their names apart by commas, semicolons, equals signs or blanks. If you rely on the guard and use PowerShell,
  update.
- **PowerShell's remover with a filter of its own** (`-Recurse` with `-Include` or `-Filter`) went through. It is read
  as a listing with the same filter is: a name that may be a guarded file's or a feature's folder, at any depth below the
  folder it is given, is refused.
- **A folder on a network drive that never answers** held the approval hook past Claude Code's timeout, and the call went
  through. The hook now answers before that 10-second timeout, in about 6.5 seconds.

### Changed
- **The approval guard reads more of what removes the spec state:** a path in parentheses, a listing with no filter piped
  into a remover, a shell whose output a PowerShell variable takes, the names a loop removes (a list a variable holds
  included), and a brace list in Bash past its size limit. What you may meet, with the guard at `ask` or `deny`:
  - a loop that removes the names it runs over, where one of them is `.specs/` or in it: leave that name out of the list;
  - a PowerShell listing with no filter piped into a remover, of a folder that holds the project (`-File` too): name the
    folder below it that you mean;
  - every `.json`, every name, or a name such as `bin`, removed everywhere below a folder by the remover's own filter:
    refused as the same filtered listing is since 1.49 — name the folder. A filter over a great many folders and names
    is read as every name.
- The guard's readings of a listing with no filter and of Windows' own file commands ask the file system, once the rest
  is read, whether a folder a recursive delete reaches holds a project, as 1.49's readings of a folder do. They ask after
  every folder 1.49's readings ask about, so a folder that never answers does not hold up a refusal 1.49 gave. Every other
  new reading goes by the command's text alone.

### Tests
- `mcp/tests/10-guards-shell-writes.js`: the new refusals, what stays refused and what stays silent beside them; that the
  readings by the text alone make no file-system call; that the edit guard keeps a target written after a loop; that a
  question the guard asks about one part of a command still lets the hook refuse another part; that the folders the new
  readings ask the file system about come after 1.49's; the time a remover's filter takes over thousands of statements.
  `mcp/tests/10-guards-hooks-cost.js`: a hook held in a call that never returns still answers, before Claude Code's timeout.
- `node mcp/test.js` 3761 assertions (was 3742), `node cli/test-cli.js` 786 (was 786).

### Known limits
- The approval guard still does not read every removal: one by `find`'s own delete; one whose names pass through a
  script block, another program or a loop of cmd.exe's; a list a variable holds over several lines; a variable or a
  loop's list given a type; a variable written in braces with an operator in Bash, or in braces in PowerShell; a loop
  over a script's own arguments; a parameter written after a path in parentheses; a recursive listing with no filter,
  its folder given by position; Bash's brace sequences; a separator only cmd.exe takes as one; a command line cmd.exe
  is given in quotes with more words after the quotes. It assumes every `cd` works.
- The guard wakes on a command's words: one that names neither `.specs`, a dev-spec file's name nor a wildcard is not read. A
  removal by the remover's own filter of a feature's folder by its name alone, or by a listing with no filter of the project's
  own folder, still goes through, as in 1.49.
- It refuses a few commands that reach nothing of dev-spec's: a removal of every `.json`, or of one name everywhere below
  a folder, by `find`, a filtered PowerShell listing or the remover's own filter, whatever the folder; the files of a
  project's own folder removed by a listing with no filter; a loop variable set inside another shell, read in the rest
  of the command; a very long command made of many loops or filters, as too long, sooner than 1.49; a few of cmd.exe's
  names after `&` or `|`, read as the command before them; a Windows command with its switches glued on (`del/q`), where
  the same command with blanks is refused.
- Cleaning a folder named by `-Path` with a filtered PowerShell listing piped into a remover (every `.tmp` under `src`,
  say) is still refused, as in 1.49.
- A very long command (near 64 K) that moves through many projects with `cd` can take the approval hook past its deadline,
  as in 1.49: the hook reads it once for each project. It is then asked about, never let through.
- The end-of-turn gate reads the plain form in Portuguese and Spanish: the words together, with no bold between them.
  Said another way ("nenhum dos testes", "não verifiquei o login"), the message is sent back once, as before.
- "Make the test fail" in a list whose lead-in says what fails ("Known issues:") is sent back.
- On Windows a command past 64 K, or with more than 16 `cd`s, that names a revision such as `HEAD~1` may be asked about in a
  project with no guard on.
- The approval hook ends itself when a read never returns, its answer written: Claude Code reads that answer on Windows
  (tried). On Linux and macOS this is untried, and a read the system itself holds (a hard network mount) can still keep
  the hook until Claude Code's timeout, and the call then goes through.

### Compatibility
- No key, tool argument, or stored state changes; no step is needed after the update. dev-guardian stays at 3.24.0.

## [1.49.0] — 2026-12-10

The end-of-turn evidence gate takes a plain "I did not run the tests" in Portuguese and Spanish as the honest answer it
is, as it already did in English. The approval guard reads more of what reaches the spec state on Windows, and
`spec_finish` names what each dev-guardian check found. No new tool, command, hook, operation or dependency; the MCP
tool list is unchanged.

### Changed
- **The end-of-turn gate: an honest first person passes in Portuguese and Spanish too.** "Não corri os testes", "Não
  testei o login", "No ejecuté las pruebas": a closing message that says so plainly lets the turn end, as "did not run"
  and "have not tested" do in English. Only the passive ("por verificar", "sin verificar") did before, and the honest
  sentence was sent back. What the same words say of something else is sent back as before: no defect noticed ("não
  verifiquei erros nos logs"), a risk not run, "not only…". As in English, the gate reads the message as a whole.
- **English "make the test fail" is an instruction, no admission**, where it opens a line, a bullet or a sentence: it let
  a "done" beside it pass.
- **The approval guard reads more on Windows and in PowerShell.** A recursive delete (cmd's, or by a wildcard) of a
  name that may be a guarded file's (every `.json`, `roadmap.*`) is refused also where its folder is the project's by
  another name (a short name, a link, a trailing dot), another project's or a sub-project's that has its own `.specs/`,
  or a worktree's main checkout.
  A recursive PowerShell listing piped into a remover, a removal by `git` held in a variable, a copied folder with a dot
  in its name and a Windows copier in Git Bash with path conversion off are read too. What you may meet, with the guard at
  `ask` or `deny`:
  - the recursive delete of every `.json` in a folder that holds a `.specs/` — a second clone, a sub-project: name a folder
    below it (`dist`, `obj`);
  - the same in more than 32 folders in one command, whatever they hold: split it;
  - a removal by `git` held in a variable, whatever the file it names: write `git rm`;
  - a recursive PowerShell listing of every `.json` in the project piped into a remover, with `-WhatIf` too: name the
    folder in its path (`dist\*.json`).

### Fixed
- **A Windows short name after a backslash reached the spec state unseen.** The approval hook's quick pre-check dropped
  the command before it was read, so nothing was asked even at `deny`; a command that stands after a backslash or on the
  line after a continuation could be dropped too. Both are read now.
- **A command with very many paths no longer makes the approval hook fail** (it asked, at `deny`), and a copy into a
  brace list of folders counts every path it reads: past the work bound it is refused as too long, instead of asked about
  at the hook's deadline.
- **A project with two dev-guardian checks**: `spec_finish`'s `deferral-markers` blocker, what a forced approval waives
  and the warnings on the change named the first check's alone; they name every check's.
- **A failed dev-guardian gate whose scan was incomplete too** is said to be both: the scanners that did not finish are
  named beside its findings (fixing the findings alone does not pass it).
- dev-guardian's findings below the gate: the same place and rule is named once, so it no longer takes more
  than one of the three places the warning names.

### Tests
- `mcp/tests/fixtures/stop-first-person.json` (new): 227 closing messages in Portuguese, Spanish and English — honest
  ones, what the same words say of something else, instructions, failures — judged by `mcp/tests/10-guards-stop-gate.js`.
- `mcp/tests/10-guards-guard-downs.js`: every short name of a guarded file, in 14 places, reaches the engine through the
  hook's pre-check. `mcp/tests/10-guards-hooks-cost.js`: the number of operations in a command, and the paths a copy into
  a brace list reads, as counts. `mcp/tests/10-guards-shell-writes.js`: the new refusals, what stays silent beside them,
  and the folders a recursive delete asks the file system about.
- `mcp/tests/09-evidence-guardian.js`, `mcp/tests/09-evidence-waivers.js`: two dev-guardian checks, a blocked gate with
  an incomplete scan.
- `node mcp/test.js` 3742 assertions (was 3720), `node cli/test-cli.js` 786 (was 786).

### Known limits
- The approval guard still does not read every removal, such as one by `find`'s or PowerShell's own filter. It assumes
  every `cd` works. It refuses a few commands that reach nothing of dev-spec's: a removal of every `.json` that `find` or
  a filtered PowerShell listing names, whatever the folder.
- The end-of-turn gate reads the plain form in Portuguese and Spanish: the words together, with no bold between them.
  Said another way ("nenhum dos testes", "não verifiquei o login"), the message is sent back once, as before.
- "Make the test fail" in a list whose lead-in says what fails ("Known issues:") is sent back.
- On Windows a command past 64 K, or with more than 16 `cd`s, that names a revision such as `HEAD~1` may be asked about in a
  project with no guard on.
- A folder on a network drive that never answers can still hold the approval hook past Claude Code's timeout, and the
  call then goes through.

### Compatibility
- **dev-guardian 3.24.0**, released with it: nothing here needs it. It gives one finding per kind of suppression on a
  line: `spec_finish` counts each, and its warning on those below the gate names the place once.
- No key, tool argument, or stored state changes; no step is needed after the update.

## [1.48.0] — 2026-12-10

`spec_finish` now reads the user's forced execution approval: the deferral marker or the failed check it was given over
is waived, so a feature the user decided to finish that way is no longer "not ready" for good. 30 of dev-spec's own
messages no longer read as an admission at the end-of-turn evidence gate, and the approval guard reads Windows' file
commands as a class. No new tool, command, hook, operation or dependency; the MCP tool list is unchanged.

### Added
- **`spec_finish` reads a forced execution approval.** A deferral marker, or a project check's failed run, that the user
  decided to keep used to leave the feature "not ready" for good: no drift baseline, and the merge left to the user
  alone. Now the user's forced execution approval **with its reason**
  (`/approve <feature> execution --force --reason "…"`) waives it: `spec_finish` is ready, lists it under `waived`
  (`{id, detail, reason, expires?}`) instead of `blockers`, its message names it, and the merge summary says what was
  kept. Over kept markers the roadmap's next feature may start in an autopilot run; **over a failed check it still waits,
  until the check passes**.
  - It waives **what it was given over, and nothing newer**: the failed runs the user saw, and the very markers they
    saw. Another failing run, a change to the code after it, another marker — or an edit of the file that holds one,
    once the check runs again —, a check that never ran, an expired or revoked approval, or a plan approved again with
    other content asks again.
  - Only those two blockers (`suite-evidence`'s failed runs, `deferral-markers`). Open tasks, missing approvals, a spec
    changed since its approval, +port's re-check… stay blockers: each has its own act.
  - dev-guardian's failed gate is waived only if its scan was complete and named its findings. A scanner that did not
    run, or a crash with no report, is something unknown — and then no other failed run beside it is waived either.
  - What a finish over a passing run warns about, one over a waived run says too: the base the checks ran on has moved,
    dev-guardian's deferral-marker check had nothing to compare with, it left files of the feature unread.
  - With roles, only what every sign-off waived, the same.
  - The approval guard (ask / deny) decides who may give it, as any approval; with the guard off, an agent's call is
    recorded too. Over MCP the user's confirmation covers the facts they were asked about: one more marker found
    meanwhile and nothing is recorded.

### Changed
- **30 of dev-spec's own messages no longer read as an admission at the end-of-turn evidence gate** (three more do so
  only when they speak of a ticked task). The gate lets a turn end when the closing message says plainly that something
  is not verified; it reads the whole message, so a line of dev-spec's own quoted in it counted as that admission. Some
  60 messages did, most of them in some languages and not in others ("dev-guardian could not run every scanner" in
  English only, "NÃO FOI VERIFICADA" in Portuguese only). The 30 say it in other words now: "could not complete every
  scan or read every change", "was not started", "NÃO FOI CONFERIDA"… — and a command stopped at its timeout, which did
  run, "gave no result (why)" in every language. The gate's own patterns are unchanged: nothing it sent back in 1.47
  passes now. **A message that says a ticked task lacks its proof still counts** as the honest admission it is (where
  its language read it as one); a project check that gave no result is not read as that admission.
- **The lines dev-spec asks for in a closing message admit nothing.** Without a subagent tool a review panel is ledgered
  `Final review: ×1 (requested …) — inline, no panel` (was "the panel was not run"), a visual review with no capture
  tool is "skipped", a residue nobody verified is labelled `no verify pass` (was `unverified`). A ledger already written
  keeps its lines; nothing reads the suffix.
- **The approval guard reads Windows' file commands as a class** (stated as a limit in 1.46). The Windows copiers, and
  cmd's copy and delete, are read as Windows reads them, from Git Bash too: a copier's own wildcards and folders
  (dotfiles included), its switches, the log a copy writes, a mirror or a move that deletes, a recursive delete of a
  guarded file's name where it may reach the project's `.specs/` or a `.git/` folder (the guards' record). What cannot
  be told is mostly read the widest way, and no reading of 1.47 is taken away; a command built to be slow is asked
  about at the hook's deadline, as before. The edit guard (`meta.guard`, protected tests) reads what it read. What you may meet, asked about or refused,
  with the approval guard at `ask` or `deny`:
  - **a whole folder copied into a feature's folder** with a Windows copier or cmd's copy (from Git Bash too now): name
    its files;
  - **one file whose name has no extension or starts with a dot** (`LICENSE`, `.prettierrc.json`), copied there with
    xcopy or cmd's copy — cmd's way to make an empty file too: copy it with the shell's own copy (`cp`, `Copy-Item`);
  - a robocopy into a feature's folder whose file names come after the switches (put the names before them), or hold
    `@`, `%` or `$`, which may be a variable's (copy that file with the shell's own copy);
  - a purge of a feature's folder, or a move of its files out of it;
  - cmd's recursive delete of a name that may be a guarded file's (every `.json`, every file) inside a feature's
    `.execution/` folder;
  - the same delete, in any folder, after a `cd` the guard can't follow (to a variable's or a command's folder, to `~`,
    or back from a `pushd`), a sourced script or an `eval`: name the folder by its full path.
- **Forcing the execution approval over deferral markers takes a reason** (`--reason`). Without one it is refused with
  the code `reason-required`, before the user is asked when it comes over MCP. An `--expires` alone is none, nor is a
  reason with no letter or digit outside `<…>`, such as the placeholder left as it was. Any other forced approval is
  taken with or without one, as before (without one it waives nothing in `spec_finish`).
- **The texts name the new way out**: the deferral blocker, dev-guardian's failed-gate hint (3.21+ at `--fail-on medium`
  or lower), `/spec-finish`, `/approve`, the CLI's help and the references; `/spec-finish` never proposes it.
  `spec_next_action`, `spec_doctor` and the finish step's note, which ask for a project check's run, say that a failed
  one may be waived already and that a new run asks the user again; `run plan`'s reason for a feature that waits for
  another says the project checks must pass.

### Fixed
- **A change with no merge base is no longer said to be checked.** Beside dev-guardian's "no merge base" gap (3.22 or
  later, in a clone that is not shallow), the verdict line still read "the change since main checked for weakened
  tests". Nothing was read against that base; the line no longer says it was.

### Tests
- `mcp/tests/09-evidence-waivers.js` (new, 15 rows): what a forced execution approval waives in `spec_finish` and what
  asks again, the execution gate that reads none of it, the reason, the roles, a hand-edited state, the written finish,
  the warnings and the texts beside it, the cost (as counts). `mcp/tests/07-approvals.js`: the confirmation over MCP
  covers the facts it was asked about. `cli/tests/07-approvals-undo-waivers.js`: the reason and the waiver on the
  command line.
- `mcp/tests/03-languages.js`: every message, brief and approval-guard sentence, in en / pt / pt-BR / es, goes through
  the gate's own reader. One that reads as an admission fails the suite with its key, its language and its words, unless
  the test's list says it may. `mcp/tests/10-guards-stop-gate.js`: so does every ledger line the skill, the commands or
  an agent prescribes in a code span.
- `mcp/tests/10-guards-shell-writes.js`: the Windows file commands refused and silent, at the engine and at the hook;
  what the edit guard reads of them; the folder a recursive delete runs in, read without saying where; the file-system
  reads such a delete, and a Windows copier, leave to the rest of their command. `mcp/tests/10-guards-hooks-cost.js`: how many paths they read,
  and the work bound.
- `mcp/tests/09-evidence-guardian.js`: the fixture of a change with no merge base holds dev-guardian 3.22's real words.
- Every new row fails on 1.47.0, but those that hold what stays as it was (what the guard leaves silent, the edit
  guard's targets, the costs) and the ones that test the admission row itself.
- `node mcp/test.js` 3720 assertions (was 3692), `node cli/test-cli.js` 786 (was 785).

### Known limits
- **What a waiver sees.** Code outside the tasks' `_Implements:_` files is not seen by a waived failed run, as it is not
  by a passing one; an `_Implements:_` glob past the file walk's cap leaves no record of the code, so neither sees a
  rewrite of its files.
- A check whose tool is missing (exit 127) is a failed run like any other: the user's reason waives it.
- dev-guardian's findings beside a scanner that did not run, or with no readable report, are never waived — of a check
  dev-spec reads as dev-guardian's (named `guardian`, or whose command runs its scan): a wrapper under another name is
  an ordinary failed check.
- A `METRIC` line a waived failed run printed is not read: neither compared with the last one nor recorded.
- With dev-guardian's gate at `--fail-on medium` or lower the markers are findings of the failed gate, not their own
  blocker: a force with no reason is taken over them, and waives nothing.
- A file that holds a kept marker, edited for another reason, asks again.
- A waiver that expires after the finish leaves the feature finished; roles required after it do not undo it (a warning,
  as for any approval).
- The end-of-turn gate still sends back a "done" while a waived check fails, and `spec_next_action` still says to run it
  (`verify`): a waiver is no evidence. A run recorded because they ask for one ends the waiver if it fails.
- Claude Code's own permission prompt (the approval hook) shows no facts; the question over MCP names the gate's failing
  check ids (`suite-evidence`, `deferral-markers`), not which check or marker.
- **The end-of-turn gate reads the whole closing message**, so an honest admission about one task lets a claim about
  another pass (since 1.14). A code span is one line between single backticks: what it quotes is neither a claim nor an
  admission; a span of two backticks or more is read as plain text.
- The lines that say a ticked task lacks its proof keep 1.47's reading, which differs by language: doctor's, finish's
  and ROADMAP.md's "sem evidência de verificação" / "sin evidencia de verificación" count, the English "without
  verification evidence" does not.
- A text composed at run time is not among the messages reworded: dev-guardian's own English gap lines ("X: did not
  run").
- **Windows commands.** One whose files it does not name in plain words (a loop over what it lists, a variable or an
  array, the folder it runs in, a spelling only one shell accepts or the guard cannot tell from a path), or one run on
  the project's folder as a whole, is still not read as a write of the guarded files.

### Upgrading from 1.47.0
- **New asks and refusals at `approvalGuard` ask / deny**: the Windows commands listed under Changed. The way out is the
  one named beside each, or run the command yourself, in your terminal or with Claude Code's `!` prefix.
- **A forced execution approval given with 1.47 or earlier waives nothing**: give it once more, with a reason.
- **A forced execution approval over deferral markers needs `--reason`**: a script that forces it without one is now
  refused.

### Compatibility
- **dev-guardian 3.23.0**, released with it: nothing here needs it, and `spec_finish` reads its verdict as it reads
  3.22's. With it, a suppression with a reason that hides several findings reaches `spec_finish` at the worst one's
  severity, capped at medium (3.22 kept the first one's).
- Keys, all additive: `spec_finish`'s `waived` and, on a project check's failed run that a waiver may cover,
  `suiteChecks[].current: true`; `spec_approve`'s refusal code `reason-required`; in `.state.json`, `waives` on a forced
  execution approval (and on a role's sign-off) and `deferralStamp` on a dev-guardian run with markers. No new tool
  argument.

## [1.47.0] — 2026-12-05

The autopilot runs a whole feature, or the roadmap's runnable features one after another, and says when it ends; a
scheduled prompt no longer grants it. One new CLI command (`dev-spec run plan | report`) and one new hook
(`hooks/schedule-hook.js`); no new MCP tool, operation or dependency.

### Added
- **`--autopilot all`** (`/executeTask <feature> --autopilot all`, `/dsx` the same): the autopilot covers every task of the
  feature, across its checkpoints — a More-autonomy grant through its last one, the user's typed line its word. Each push that
  moves past a section whose every task is ticked and that a `**Checkpoint:**` closes names that checkpoint (several in one
  turn, in file order): Claude writes its summary (`Checkpoint USn: summarized (autonomy) — not yet seen by the user`) and goes
  on. What a checkpoint passed this way loses is listed in full once (`references/subagent-execution.md` → More autonomy: the
  six losses); the grant's text says the short three.
- **`--autopilot run [away]`** (`/executeTask --autopilot run`, no feature): the roadmap's features that can run unattended, one
  at a time in roadmap order, every task of each, with subagents. Runnable = its next step is task work, every dependency is
  finished (its finish recorded and signed off — not merely 100 % ticked; its merge is not checked) or archived, and its commits
  land on its own branch or on no feature's — read in the session's own checkout (in a linked worktree, its branch). The queue is fixed at the grant (a feature made or approved later is never taken); at each feature's end
  the next one is checked again and skipped, with why, when it stopped being runnable. A feature that stops on a `Status:` line
  waits for the user and the run goes on with the next — but while one of Claude's agents still runs (or the Stop payload can't
  tell), that stop ends the run (never the next feature over a running review). The push to the next feature first names the
  checkpoints the last one passed since the previous push, in the sections the run ticked a task in — a section ticked before the
  run took the feature (a verify only) is never named: its summary was never the run's to write. Two features in a row that end with no task
  ticked end the run (a feature that only re-verifies ticked tasks and ends done does not count); any message of the user's ends it. With project checks (`meta.checks`) the run says to run each
  feature's checks once its tasks are ticked — `dev-spec finish <feature> --run`, never `--write`, never a sign-off, never a
  merge: each finish, sign-off and merge stays the user's. Unless `CLAUDE_CODE_RETRY_WATCHDOG` is on (1, true, yes or on —
  read as Claude Code reads it) the grant says a usage limit ends the run.
- **The last run's record**, `.specs/.execution/run.jsonl` (git-ignored): a `start` line (the run's id and time, a hash of
  the session id, its mode, away, language, queue, the features not taken with why, each queued feature's decisions count), a
  `feature-end` per feature (its end — done · paused with its line · stopped · stalled · gone · skipped with why · prompt —,
  the tasks it ticked, its decisions count) and an `end` (done · no-progress · paused · prompt). The next run's start replaces
  it. A report anyone can write — never evidence.
- **`dev-spec run plan | report`** (CLI only, `--json`): `run plan` shows what a run would take now — the queue with each
  feature's next step, each feature not taken with its reason, the approval guard, the project checks and whether
  dev-guardian's gate is one, the line to type (`/executeTask --autopilot run`, `… run away` with the guard on) and, when the
  retry watchdog is not on, the per-launch lines that wait up to 6 h at a usage limit (Claude Code 2.1.301 or later) — bash /
  zsh a prefix for that one process, PowerShell setting both variables inside a `try` and removing them in its `finally`, so
  the window keeps neither (never a settings.json edit). `run report` shows the last run: its end, each feature's end and pause line, the tasks it ticked, the
  checkpoints passed without the user, the decisions recorded alone since the start, each check's standing (a passing run
  recorded since its last tick · failed · none recorded since its last tick · no longer counts · unobserved) and its next step
  now. Both only read; human lines in the project's language.
- **The end's bell and the end notice.** Every end the Stop hook answers — a pause on a `Status:` line, the covered tasks done,
  stopped at a step of the user's, stalled, the feature gone, a run's end — now also sets `terminalSequence`: OSC 9 (ESC `]9;`
  + the end's text without a control character, ≤ 200 characters, + BEL), the terminal's notification where it reads OSC 9.
  And it writes the **end notice**, `<OS temp>/dev-spec-autopilot-end-<h>.flag` — h the same 16 hex as the grant's
  (`dev-spec-autopilot-<h>.flag`: sha1 of the session id as given) —: the end's text alone, cleaned, at most 1024 bytes (cut
  at a character's edge with "…"), written whole (an exclusive twin renamed over it), mode 0600 — a file any notifier may
  read. It is written **before** the grant is removed: during the Stop one of the two files exists at every instant, so a
  reader that sees neither knows no end is coming. **Any prompt of the session removes its end notice first** (one unlink,
  before anything of that prompt could write a new one): the user is back at the keyboard.

### Security
- **A scheduled prompt no longer grants the autopilot** (1.46.1's stated limit, closed). Claude Code fires a session's
  scheduled task — CronCreate, ScheduleWakeup, `/loop` — as an ordinary prompt with nothing that marks it as scheduled, so a
  task holding `/executeTask <feature> --autopilot` granted the autopilot as if the user had typed it (measured on Claude Code
  2.1.335). Two rules now:
  - **A session with a scheduled task pending grants nothing.** The Stop hook records, at the end of every turn, whether
    the session has a scheduled task (Claude Code's `session_crons`); while one is pending, an `/executeTask … --autopilot`
    line is refused — to the user and to Claude — whatever the fired text looks like, the user's own typed line included.
    To start the autopilot, cancel the task (`CronDelete`, or Esc on an empty prompt for a `/loop`) and type the line again
    once a turn has ended. A session with no scheduled task works as before.
  - **A schedule holding the line is refused when it is made.** A new hook, `hooks/schedule-hook.js` (PreToolUse on
    `CronCreate` and `ScheduleWakeup`), denies a schedule whose input holds an `/executeTask … --autopilot` (or `/dsx`)
    line — in any field, key or line —, with the reason in the project's language; any other schedule passes untouched. It
    fails closed: a schedule it can't read whole is denied.

### Changed
- **The autopilot's grant line reads a strict grammar** — one rule for every grant line, 1.46's plain one included: the first
  line's words are the command's flags, task numbers, ONE feature, `--autopilot` and the contiguous mode words right after it
  (`all`, `run`, `away` — each once, any order). Any other word refuses the line and is named back (the first 8, each ≤ 40
  characters): a question that quotes the flag grants nothing. A mode given twice, `run` with a feature and `all` with none
  are refused too. A feature named `all`, `run` or `away` is typed before the flag (`/executeTask run --autopilot`).
- A 1.45 / 1.46 grant in the OS temp folder reads unchanged (no mode = one section).

### Known limits
- **A forged grant crosses checkpoints.** 1.46's "a forged grant gains nothing" no longer holds for `all` / `run`: Claude can
  learn its session id and write a grant with `mode: "run"`; the Stop hook then pushes across checkpoints and features with
  texts that say "granted by the user". No enforced gate is loosened — approvals, the evidence gate, the guards, finish's
  blockers —; a checkpoint is a prose stop, and the run record is not evidence.
- The bell (OSC 9) shows only in an interactive terminal UI that reads it — never in the VS Code extension, `claude -p`, the
  SDK or a background session; there the end notice is what a notifier can read. It is unmeasured in a real terminal,
  Windows Terminal included.
- An end notice no notifier read stays in the OS temp folder until that session's next prompt; a prompt past 4 MB reaches
  the hooks as nothing, so it leaves the notice too.
- Esc, an API error, a closed terminal or Claude Code's auto-continue after a usage limit ends a run (with the retry watchdog
  set at launch, a usage limit waits instead, up to the cap the launch line sets — a cap Claude Code 2.1.301 or later reads).
- A feature never runs in the same run as a feature it depends on: the dependency must be finished — its finish and sign-off
  are the user's. Its merge is not checked: a dependency finished but not merged still lets its dependent run, on a base
  without its code — merge a finished dependency before a run (`run plan` lists the queue first).
- A feature whose recorded branch is not checked out (or while HEAD is on another feature's branch) waits. The branch is read
  in the session's own checkout; a detached HEAD or a reftable repository reads as no branch, so a feature with no branch
  record is queued there.
- From a linked worktree `run plan` reads that worktree's own `.specs/`, while the hooks read the project's (the main
  checkout's): when the two copies differ, the plan is not the run's queue — `run plan --project <the main checkout>` makes
  them agree.
- A verify is no tick: a feature whose ticked tasks are verified one per turn stalls at its third Stop (as a section grant did
  before 1.47), and two such features in a row end a run (`no-progress`).
- The run record is the last run's alone, git-ignored, a report: anyone can write it.
- Under `_Depends:_` a checkpoint passed and then gone back past is named again the next time the push passes it.
- Inside a feature (`all`, or a feature of a `run`), a push whose verify step moves into the next section names the
  checkpoints it passes even when their tasks were all ticked before the grant: Claude writes that checkpoint's summary
  again. At a feature's end in a run, only the sections the run ticked a task in are named.
- A `<task-notification>` (an agent's report) is a prompt too: it removes the session's end notice like the user's own message.
- While a scheduled task is pending, the user's own typed `/executeTask … --autopilot` line is refused too (a scheduled
  prompt can't be told from a typed one); the refusal says how to cancel the task.
- After a `/loop` cancelled with Esc no turn ends, so the next grant line is refused once more; type it again after a turn.
- The schedule record is a file in the OS temp folder: a background shell the agent starts can delete it (as it can the
  grant itself — a guardrail, not a sandbox); a turn that ends without a Stop (Esc, an API error) before its task fires, or a
  resumed session whose temp file was cleaned, leaves no record — the schedule hook still refused the line when it was made.
  A Claude Code whose Stop payload has no `session_crons` keeps no record either.
- A new process the agent starts (`claude -p`) is a new session with its own prompts. A command the agent runs can also post
  a prompt into its OWN session: it reaches the hooks as a typed line, so a grant line there grants the autopilot — an older
  class (1.45's grant too) that `all` and `run` widen; its reach is a forged grant's (above). Before Claude Code 2.1.328 a
  Code Mode script's output reached the hooks as a prompt the same way. Desktop and cloud scheduled tasks start sessions of
  their own; a kept-tasks file written by hand is not read.
- A hook that can't start or runs past its 10 s lets the call through (no `onFailure`); the grant's rule still holds then.
- A message from another of the user's sessions (SendMessage) arrives framed (`<cross-session-message …>`, measured on
  2.1.335), so it never grants and ends a running grant; SendMessage is not fenced.

### Upgrading from 1.46.1
- **A grant line with extra words is now refused** (`/executeTask demo --autopilot please`): type the line alone; the
  refusal names the words it did not read.
- **A session with a scheduled task pending** (a `/loop`, a CronCreate) refuses the grant line: cancel the task, then type
  the line once a turn has ended.

### Tests
- `mcp/tests/10-guards-autopilot-run.js` (new, 27 rows): the grammar (the engine's reading and the hook's refusals); `all`
  (every task, the checkpoints passed — two in one turn, forward only, named again under `_Depends:_`); the plan (task work,
  dependencies finished or archived — never 100 %, the branch rule); a bugfix with approved tasks runs (the kind never read);
  the run's grant, push to the next and record (the start replaces an earlier run's); the boundary (a pause while an agent
  runs or an unreadable payload ends the run; two no-tick features end it); the snapshot, the re-check (tasks edited, a
  dependency added after the grant) and a message's end; D5 and the watchdog sentences, conditional on their inputs; the
  refusals; the bell, the notice, the order (an fs proxy: the notice renamed in before the grant's unlink at a pause, a
  section's end and a run's end; on every kind of prompt the notice's unlink is the first call, once), the contract (the names
  pinned on `16df1e86-5bd9-41e3-9103-241b2b1595df` → `dev-spec-autopilot-c448625feaa107e6.flag` /
  `dev-spec-autopilot-end-c448625feaa107e6.flag`, the padded `" " + id` → `dev-spec-autopilot-f359612b4f038f45.flag` hashed as
  given, `NOTICE_MAX === 1024`: 1024 bytes written whole, 1025 cut to ≤ 1024); PT; every new text in en / pt / pt-BR / es read
  by `stopClaims` as neither a claim nor an admission. The record's keys frozen in `mcp/tests/fixtures/run-record.v1.jsonl`.
- `mcp/tests/10-guards-schedule.js` (new, 13 rows): the fence on the measured input and every spelling of the grant line
  (a nested field, a key, a second line, `\r`, U+2028, `\u`-escaped dashes), silent on the harness's `/loop` sentinels and on
  a mention; fail-closed past its pre-filter (past 4 MB, the 2 s safety net, unparsed, a throw); no project needed; the
  reason's language; as a process. The session rule: the measured fire replayed, keyed on the session (the `/loop` tick,
  an unframed line, the typed line), the record's life (`[]` clears it, an absent key keeps it, no project records), its
  safe side (a folder, an EPERM, a link never written through), the old grant ended first, the Stop gate unchanged; both
  texts admit and claim nothing in en / pt / pt-BR / es.
- `cli/tests/10-guards-run.js` (new, 7 rows): `run`'s usage; `run plan --json` = the engine's, its lines, read-only; `run
  report` on the fixture and on a hand-written record (control characters, unknown codes, a feature not reached, no end, none);
  pt / pt-BR / es.
- `mcp/tests/10-guards.js` "1.47 (D0)": the hooks.json entry, its two names exactly, no other PreToolUse hook on them.
- `mcp/tests/10-guards-hooks-cost.js`: the cost as counts — a prompt unlinks the end notice exactly once (a Stop and a
  question never touch it); a Stop adds one unlink of the schedule record (or one open), a grant line one lstat, a plain
  schedule loads nothing.
- `mcp/tests/10-guards-autopilot.js`, `mcp/tests/17-docs.js`, `cli/tests/16-conventions-runner.js` (the runner's sweep removes
  stale end notices too), `cli/tests/02-surfaces-parity.js` (`run` a CLI-only command), `mcp/tests/12-lifecycle-read-gate-scope.js`
  (`run plan | report` under the read gate). Every new row fails on 1.46.1.
- Review 1's rows (each fails on the review tree, but the no-notifier guard's row: it checks the test's own regex, so its
  proof is the mutation of that regex): the run in a linked worktree on a recorded branch — the grant, its boundary and `run
  plan` agree there and in the main checkout, another repository or none reads the project's branch (skipped without
  git); the watchdog's spellings through the hook, the engine and `run plan`; a Status line of 400 emoji (no U+FFFD in the
  notice, no lone surrogate in the message or the bell), and the same cut by code points of a checkpoint's text a push names
  and of the run report's strings; the boundary names only the checkpoints passed since the last push, in sections the run
  ticked a task in (a verify-only feature's none, a section ticked before the run none, a section a paused feature left open
  none); a verify-only feature that ends done breaks the no-tick row, one with some tasks ticked before still counts; a
  dependency at sign-off, a paused feature's push without the checks sentence, the roadmap's order; the PowerShell launch
  line's try / finally (run in PowerShell where there is one) and the POSIX prefix; the 1.47 strings' pt-BR renderings, and
  `03-languages`' tu-register pronoun lint (ti, teu, tua — a property); the no-notifier guard reading every name of the
  plugin and its command, the word operator free; `/executeTask` and `/dsx` saying where `all` / `run` differ from the plain
  grant; the runner's sweep keeping an autopilot file inside the watchdog's 6 h wait (7 h).
- Review 2's rows (`mcp/tests/10-guards-autopilot-run.js` 21 → 26). Failing on the review tree: a verify-only feature breaks
  the no-tick row only when it ends done — the review's sequences with nothing ticked or verified (n ordinary, v
  verify-only: nvnvnvn, vvvv) end at the second feature, a verify-only pause after a no-tick end is the second in a row
  (both ways: a verify-only feature done between two with no tick lets the run go on); the grant's exception clause in en /
  pt / pt-BR / es; the run plan's worktree limit in these Known limits (`17-docs`). Pinning what the review tree already
  does, each proven by the mutation it kills: review 1's text fixes (a dependency waits for its finish and sign-off, never
  its merge; the watchdog line's 2.1.301 — en / pt / pt-BR / es; in these Known limits a post into the agent's own session
  never called a new session, the bell unmeasured, the 2.1.301 cap); the pause line's cut at exactly its bound; the
  watchdog's value with a carriage return, a tab or a newline around it; a session started in a subfolder of a linked
  worktree (skipped without git); the no-notifier guard reading a wrapped name and the typographic hyphens.
- Review 3's rows (`mcp/tests/10-guards-autopilot-run.js` 26 → 27, `mcp/tests/17-docs.js` +2). Failing on the review tree:
  the grant's verify-only clause names the feature's end — the same token, done, in en / pt / pt-BR / es, never a
  verification as that end — and the comment above the predicate the same; these Known limits state a verify is no tick.
  The no-notifier guard reads every tracked text file (`git ls-files`, or a walk minus `.git` where git does not answer) but
  the test that holds the forms and this CHANGELOG, over a fixture tree (a dot folder's manifest, a root file, any
  extension; never `.git`, a binary or an untracked file — the last skipped without git): that reader lives in its test
  file, so its proof is the mutation of the reader (the folder list back, git never asked), not the review tree.
- `node mcp/test.js` 3692 assertions (was 3644), `node cli/test-cli.js` 785 (was 777).

## [1.46.1] — 2026-12-05

A security patch for 1.46.0's guard record, found by dev-guardian 3.22's scan of this repository. No new tool, command,
operation or dependency; the MCP tool list is unchanged.

### Security
- **The guards' record is no longer written into another dev-spec project's `.specs/`.** 1.46.0 keeps the record in the
  repository's common git dir, which it finds from git's own files in and above the project's folder. Where those files
  named another project's folder, an `init` in one project — or a plain reading of it — could rewrite the other project's
  tracked `.specs/roadmap.json` and lower its approval guard (`deny` to `off`), or write a record into a project whose
  `roadmap.json` was missing (`ask` to `off`). The record is now written only into a `.specs/` that holds none of a
  project's content (no `steering/`, no feature folder, no generated ROADMAP.md) and never over a `roadmap.json` that is
  not a record (JSON with no `ratchet` object). Both are checked before anything is created there and again under the
  record's lock, and the record's folder is pinned to its real path once: every check, the lock and the write run on it,
  and that path is read again right before the write — a link on the way, switched to another folder after the checks, no
  longer sends the write there (refused: `its .specs is no plain folder`). Refused, `init`'s note, `spec_doctor`'s
  `guard-floor` and a revocation's message say the setting was not recorded and why, naming the folder (`<folder> holds a
  dev-spec project's files … or a roadmap.json that is no guard record`). The other project's `roadmap.json` is left as it
  was.

### Known limits
- A `.specs/` folder holding no steering, no generated ROADMAP.md and no active feature (archived ones are not counted)
  and a `roadmap.json` that doesn't parse looks like a damaged record, which an `init` rewrites by design (`spec_doctor`'s
  remedy for one); an `init` elsewhere can still take it for the record.
- The record's folder is checked, then written, by path: a folder of that path swapped for a link (renamed aside, a link
  put in its place) in the instant between the last reading of its real path and the write still sends the write to the
  link's target — 0 of 4,000 attempts in the review's races, where a link switched after the check had won within a second.
  A guardrail, not a sandbox.
- A `.git` file planted in a sub-project before its approval guard goes on takes that sub-project's record writes (the
  nearest repository); deleted later, the record it held is no longer read, and the tracked level alone holds again.
- A project's content made inside this repository's own record folder (a `steering/` folder in `.git/.specs/`) stops the
  record's writes there until it is removed; `init`'s note names the folder.
- The autopilot (1.45) is granted by a line starting the prompt, and a prompt the agent schedules (Claude Code's
  CronCreate or `/loop`) arrives as one: a scheduled `/executeTask <feature> --autopilot` grants it. No gate is loosened
  (away mode only raises the approval guard, and the push keeps to the feature's covered tasks), but such a grant is not
  the user's own act.

### Upgrading from 1.46.0
- **A project's `.specs/roadmap.json` holding a `ratchet` key** was written by 1.46.0 as a guard record: compare its
  `meta.approvalGuard` with the committed one (`git diff .specs/roadmap.json`) and restore it if it was lowered.
- **If `init` now says "Not recorded … <folder> holds a dev-spec project's files"**, a `.git` file or a `commondir` file
  in or above the project names another project's folder as the repository's git dir — check it. If the folder is this
  repository's own record folder (`.git/.specs`), remove by hand what doesn't belong there and run the same `init` again.

### Tests
- `mcp/tests/10-guards-ratchet.js` W4: a `.git` file, and a `.git` folder, whose gitdir's `commondir` names an
  initialized project at `deny` — its `roadmap.json` byte for byte, its level kept, `init`'s note; a `.specs/` holding only
  a hand-made `roadmap.json` with no `ratchet` object — left as it was, nothing created beside it; a project whose
  `roadmap.json` was deleted — no record, `ask` stays `ask`, refused before its own held lock is tried (never `busy`); a
  `.specs/` given a `steering/` folder by another process while the `init` waited for its lock — refused under the lock;
  and a real repository's record folder holding the engine's own leftovers — still written. Each of the four mutations
  of the rule (no check before the lock, none under it, no `ratchet`-object rule, the whole project rule in its place)
  fails the row; the rows fail on 1.46.0.
- `mcp/tests/10-guards-ratchet.js` R1461-01: a junction in the commondir's path switched to an initialized project at
  `deny` the moment the record's temp file opens (injected) — that project byte for byte, the record written where the
  junction pointed at the check; a real folder of the pinned path swapped for a link to it under the lock (injected) —
  refused (`notFolder`). Removing the pinning or the re-read fails the row; the row fails on the first 1.46.1 commit.
- `node mcp/test.js` 3644 assertions (was 3641), `node cli/test-cli.js` 777 (was 777).

## [1.46.0] — 2026-12-05

The backlog round, shared with dev-guardian 3.22.0. Its lead item is the ratchet: a guard setting a file rollback can't
lower — each repository keeps the strictest guard settings it has seen, and the revocations, in a record git never writes.
Then the approval guard over every other MCP server's tool; a hook that fences the e2e tester's browser calls, and the e2e
pass's first run against a real browser server; away mode at `ask`; read-only reviews that compare untracked files'
bytes; the execution time in the metrics, an edge case from the final review and the base's upstream at finish; and,
with dev-guardian 3.22, finish naming every pass it declares. One new hook file (`hooks/e2e-hook.js`, one more hooks.json
entry; the approval hook's matcher now takes every other MCP server's tools); no new tool, command, operation, agent,
engine module or dependency (Node core's `url` is now used). The MCP tool list is unchanged (44,835 of 45,000), the
server's instructions +36 bytes, `spec-e2e-tester` +52 bytes (5,715 of 5,800), `spec-reviewer` +27 (27,359 of 27,800).

### Security
- **A `.specs/roadmap.json` rolled back by git no longer lowers the guards.** A `git reset`, a branch switch, a
  `git stash`, an older commit checked out or a hand-restored copy of `.specs/roadmap.json` turned the approval guard, the
  edit guard and observed evidence back to whatever that older file said — `off` included, with an agent's next
  `approve --force` then running unasked. Each repository now keeps, per project, the strictest approval guard, edit guard
  and evidence mode it has seen in a record git never writes, `.git/.specs/roadmap.json` (in the repository's common git
  dir: one record for a clone and all its linked worktrees, and one in each repository a project lies in — a submodule's
  and its superproject's). The engine, the CLI, the MCP server and the hooks act on the stricter of the two. With the
  approval guard on (`ask` or `deny`), only `init`, run by you, lowers a setting — in that clone only: a lowering pulled
  from a teammate holds until you run it too — and its note says "Lowered in this repository's record too". A record that
  can't be read (a hand edit, a `.git/.specs` that is a link or a file) reads as `ask` at least, never as off, and an
  `init` in another project of the same repository keeps it so. A project guarded before 1.46 is recorded by its first
  reading (any dev-spec call, or the session start in Claude Code); `spec_doctor` says when a reading could not record it
  (the record's lock held).
- **A revocation outlives a restored `.state.json`.** An approval revoked at `ask` or `deny` came back when an older
  `.state.json` was restored. The repository's record now keeps each full revocation, and an approval older than it reads
  as revoked everywhere — the gates, the guards, `next_action` (the merge driver's own rule: the later time wins).
  Approving the phase again is the way back. `spec_upgrade` apply records the revocations made before 1.46
  (`revocationsKept`). A revocation the record cannot keep (its lock busy, a `.git/.specs` that is no folder, a record it
  can't read whole — left as it was —, a write error) still stands, and is never silent: the revoke says so — and why —
  and that `upgrade --apply` records it once the record can be written; `spec_upgrade` apply reports a revocation it could
  not record as an error of its feature.
- **Another MCP server's tools reach the approval guard.** A tool of another MCP server could write or delete a file the
  approval guard stands on — `.specs/roadmap.json`, a feature's `.state.json`, a harness-observed run log, and
  dev-guardian's launcher or baseline where the project gates on its check — with no question at `ask` and no refusal at
  `deny`, unless its name held a file verb and the path sat in an argument the hook read. Every MCP tool but dev-spec's own
  server's now reaches the approval hook, and every string of its input — any key, any depth, any length — is read as a
  path, a `file:` URL both as the hook reads it and as Node's `url.fileURLToPath` does. A tool whose name holds no file
  verb is judged on the guarded files it names only (a browser screenshot or a folder argument stays silent); one with a
  file verb also on what it would move or delete (`.specs/` itself). dev-spec's own server is left out for its cost, not
  trusted: its writes go through the engine's write gate. An approved artifact (requirements.md, design.md, tasks.md)
  edited by such a tool is not this hook's: the engine's approval fingerprints catch it at the next gate, as for any edit.
  The reading is one pass over the file system: thousands of strings under one folder cost a few file-system calls, not
  thousands.
- **Git Bash's two-slash switches are read as switches.** Git Bash spells a Windows command's switch with two slashes, and
  the guards read such a switch as a file name or missed it, so a link, a copy or a `cd` through `cmd` spelled that way
  could reach the guarded files at `deny`. They are refused at `deny` and asked at `ask` now, as the same commands spelled
  with one slash.
- **A move to another project at the start of a quoted script is read.** A `cd`, or a `SPEC_PROJECT_DIR=` set, at the
  start of a script handed quoted to a shell was not read as a move to another project, so an agent's approval run there
  was judged at the session project's level only — not at all where that one's guard is off. The other project's level
  judges it too now.

### Added
- **A hook fences the e2e tester's browser calls (`hooks/e2e-hook.js`).** 1.45's tester tool list could not stop a
  screenshot's `filename` from writing anywhere the browser server allows, nor a typed navigation from leaving the app:
  both were the tester's instruction. A PreToolUse hook on the tester's 26 browser tool names (the Playwright MCP's 13
  page tools under its two server names) now refuses, for the tester's own calls:
  - a `filename` on any tool but the screenshot;
  - a screenshot anywhere but an image (`<criterion ID>.png`, `.jpg` / `.jpeg`) by its absolute local path, straight into
    an evidence folder that already exists — a folder whose real path ends in `.specs/<feature>/.execution/e2e/` (any
    project's: a junction or a link is read where it leads); a network path is refused before any file-system call, and
    an existing file there that is a link or a hard link is refused;
  - a typed navigation (`browser_navigate`) anywhere but http(s) on this machine (`localhost`, `127.x.y.z`, `[::1]`) or
    the origin the controller wrote into an evidence folder's `origin` file (a regular file holding one http(s) URL, never
    read through a link);
  - a call it can't check (a payload cut short, a file it can't read): it refuses rather than lets it through.

  The refusal names what it refused and why, in the project's language (EN / PT / ES), for the tester to put in the
  criterion's row. The main session's own browser calls and another agent's are let through untouched. What the fence is
  not: Known limits, below.
- **`evals/e2e-real/` — the real-browser kit (maintainers, local only).** Three scripts repeat 1.46's real run on your
  machine after a hook change or a new Playwright MCP: `mcp-client.js` talks to the browser server directly (its page
  tools' input keys, what a list of calls writes), `run.js` runs one `claude -p` with this checkout as the plugin under
  test and a logging plugin it writes into its own temp run folder, `replay.js` feeds the logged payloads to the shipped
  hook. It installs nothing and holds no recorded data; it is no plugin eval case.
- **`--autopilot away` works with the approval guard at `ask`, and refuses as at `deny` every approval the guard would ask
  you about while you are away**, a command too long to read too (what the hook asks about even at `deny` — its own
  deadline, a call that reached it cut short, a command whose form it can't follow — still asks and waits for an answer).
  Away needed `meta.approvalGuard: deny`; it is now refused only when the guard is off, and that refusal names
  `init --approval-guard ask`. In an away session, everything the approval guard would ask at `ask` — an approval, a
  guard-down, a hand or shell edit of the guarded files — is refused as at `deny`, so no permission hook,
  `--permission-prompt-tool` answerer or SDK callback can answer it while nobody watches; the agent records what it would
  have approved and you run it yourself. "Off" is the effective level: a project whose `.specs/roadmap.json` says off but
  whose repository's record holds ask can go away, and is raised. The raise only makes the guard stricter: a project at
  `off` stays silent, `deny` stays `deny`, and nothing is written; it costs one file check while some project the call may
  act on is at `ask`, none otherwise. The refusal says what happened: the guard is `ask`, refused as at `deny` because you
  granted away mode for this session, and any message from you ends it (the guard asks again) — never
  `meta.approvalGuard: deny`, which your roadmap does not say. A guard you set to `deny` still says `deny`, away or not
  (EN / PT / ES).
- **A read-only review sees an edit of an untracked file that was already there when it started.** The `spec-reviewer` /
  `spec-verifier` check kept untracked files by name only, so a review that changed the bytes of one — a formatter run
  over a feature's still-uncommitted files, a test rewriting an untracked fixture — read clean. The bytes of each untracked
  file are now compared too, and a change is named as `<path> (untracked file changed)`. They are read last, inside the
  3.5 s the review's start already had: past that budget the review keeps their names only, as 1.45 did (a new or removed
  untracked file still voids it).
- **The execution time in `metrics` and the retro.** Each finished feature now reports `executionTime` — the hours from
  the tasks phase's first approval to the finish, marked approximate when either end is (a legacy tasks approval, or a
  finish read only from an approximate execution approval); null when an end is missing or the finish came first.
  `metrics <feature>` prints `execution: 4h from the tasks approval to finished`, the project's medians gain a line of
  their own, `median execution time: 4h from the tasks approval to finished` (the median of each feature's own duration —
  the difference of two lead-time medians read almost twice as long on real projects; never under the `median lead time`
  head, which counts from creation), and `retro.md` gains an `Execution (tasks approval → finished)` row. In English,
  Portuguese and Spanish.
- **The final review names one edge case for `/spec-finish` to try.** The final-mode reviewer now names one input or
  state the acceptance criteria imply that no test exercises — a `### Edge case` section: the case, its criterion, how to
  try it — and never runs it (its read-only rule is unchanged). `/spec-finish` step 2 tries it on the final code (one per
  model with a review panel), and the ledger records the pick as ``Final review: edge case — `<the input or state>`
  (<AC>)`` — the case in a code span, so a pick like "an unverified email" never reads as an admission at the end-of-turn
  gate.
- **`finish --run` reads the base's upstream.** When the branch the feature merges into tracks a remote branch
  (`origin/main` for `main`), `finish --run` also counts that upstream's commits that neither the base nor the checked
  branch has, as of the last fetch before the checks ran (dev-spec never fetches). When there are any, `finish` warns —
  right after the base warning — "what lands after a pull was never checked", with the remedy (bring the base up to date
  with `git pull`, merge it into the branch, run the checks again), and the merge summary's `Base:` line says so.
  `baseCheck.upstream` (`{ref, beyond}` or null) is a new stable key. The note is not shown while the base `moved` (the
  moved warning already carries the remedy), and it is never a blocker.
- **finish names every pass dev-guardian 3.22 declares.** With dev-guardian 3.22 or later, its verdict lists the passes
  that read the change itself (`diff_passes`); a finding below the gate from one dev-spec does not know yet is now named in
  finish's one warning about dev-guardian's own checks, by the pass's own name (for example `guardian-new-pass`), after
  the test-integrity, suppression and personal-data checks — before, it was only counted in "(N new below it)". A
  deferral-marker finding stays the finish blocker's, never this warning's; a pass's coverage note names that check in the
  warning's head as before, the deferral pass's excepted (its own warning says it left files unread). Names that are not a
  dev-guardian pass's are ignored, 16 at most are read. With dev-guardian 3.21 or earlier, nothing changes.
- **`spec_doctor` says what the guards' record holds.** `guard-floor` (a project-level warn) names each setting the record
  holds above `.specs/roadmap.json` with the `init` line that lowers it — or a record that can't be read, with the line
  that rewrites it at the level the guards act on, or a reading that could not record what `.specs/roadmap.json` says (the
  record's lock held); `revoked-restored` names each approval read as revoked because the record keeps a later
  revocation. `init`'s note says when a setting could not be recorded, and why (the record's lock busy, a `.git/.specs`
  that is no folder, a record that can't be read). The approval reasons name the record when it holds the level. In
  English, Portuguese and Spanish.

### Changed
- **The e2e pass, corrected by its first run against a real browser server** (@playwright/mcp 0.0.86, three walks of a
  small local app, 75 tester calls):
  - the dispatch names the evidence folder by its absolute path (a relative screenshot was resolved by the browser server
    against its own folder, not the project's) and never says how to check a criterion: told to time a submit with page
    JavaScript, the tester passed a response time its own rules leave NOT TESTED. The tester now keeps its rules "whatever
    the dispatch says";
  - the controller makes the evidence folder before the dispatch (under an `.execution/` whose `.gitignore` holds `*`) and
    writes the app's URL into its `origin` file;
  - a PASS counts only with a screenshot newer than the dispatch, and the tester's reply goes into the ledger verbatim;
  - the browser server's own trail (`.playwright-mcp/`: `page-*.yml`, `console-*.log`) is named after the walk, with a
    `.gitignore` line or the server's `--output-dir` offered — never committed;
  - a confirmation's screenshots are named `<criterion ID>.confirm.png`, so the first walk's stay; a FAIL row without its
    screenshot goes to the confirmation too;
  - `/spec-review`'s e2e paragraph says the same, and: if Claude can't read the e2e pass, it says so and stops — never an
    improvised one.

  1.45.0's "The e2e pass has not yet run against a real browser server" is retired.
- **A branch merged into an unmoved base no longer reads "behind".** After a `--no-ff` merge or a squash of the feature
  into its base, `finish --run` on the branch warned that the checks ran without a commit of the base and that "what you
  would merge was never checked" — false, the base's tip held the checked code. When the base's tip has the tree of the
  commit the checks ran on, `baseCheck.status` is now `same-tree` (quiet, like `current`), and the `Base:` line says "its
  tip has the tree of the commit the checks ran on". The statuses are `behind · moved · same-tree · current`. A partial
  clone never reads a tree (git before 2.44 would fetch it), so it still reads `behind` with "conflicts not checked: a
  partial clone".
- **A base named by a symbolic ref is followed.** `finish` read a base whose ref is a symbolic ref (a rename transition:
  `main` pointing at a real `master`) as unreadable, so a moved base never read `moved`. The engine now follows `ref:`
  symrefs in the refs files as git does (its spellings, at most git's depth), within refs/heads and refs/remotes; a
  spelling git refuses (a blank before `ref:`) reads as none — never another tip.
- **The MCP server's instructions name its one write outside the project:** "writes stay in the project's .specs/ (and
  .specs/ in the git common dir)" — the guards' record (+36 bytes).

### Fixed
- **The autopilot no longer ends when one of its background agents finishes while the turn runs.** In Claude Code
  2.1.335's non-interactive runs (stream-json, an SDK host) such an agent's report arrives inside the running turn, with
  that turn's prompt id; 1.45 read it as your message, ended the autopilot and told the model "the user wrote". A report
  that starts the prompt with `<task-notification>` and carries the granted turn's own prompt id now keeps the grant. Your
  own message, mid-turn or between turns, still ends it. Measured on 2.1.335 (the checks 1.45 owed): a message you send
  while a tool runs reaches the hooks mid-turn and ends the autopilot; an automatic compaction keeps the turn going and the
  grant with it; a manual `/compact` neither ends nor touches it; AskUserQuestion exists only where something can answer
  questions; a subagent's calls carry its parent turn's prompt id while that turn runs. Not measured: the terminal's own
  message queue.
- **The model's note when the autopilot ends no longer claims you wrote.** An end can come from your message or from a
  report the autopilot did not track; the note now says so and tells the model to handle it and ask you as usual.
- **A review's VOID is no longer lost when its record folder disappears mid-review** (a temp-folder cleaner, a reviewer's
  own `rm`). The stop already sent the reviewer back, but Claude's note said nothing; the stop now re-creates the folder —
  with the start's own checks, never through a link — and the note says VOID.
- **The VOID note no longer asks to put an untracked file back "as it was at HEAD".** It now says that a path that was
  already modified, or untracked, when the review started can't be restored from git: ask the user (EN / PT / ES; the
  subagent-execution reference's "On VOID" line says the same). A VOID note that names nothing that moved — the record
  folder gone, a stop that did not finish — gives no restore advice and no "(HEAD ?)": it says to dispatch a fresh
  reviewer.
- **The Portuguese and Spanish base warnings no longer read as an admission at the Stop gate.** "nunca foi verificado",
  "conflitos não verificados" and "conflictos no verificados" in the base warnings made a closing message that quoted them
  read as admitting unverified work, so the end-of-turn gate stopped checking the done claims around them. They now read
  "ainda não passou pelas verificações" / "conflitos por confirmar" (PT) and "aún no ha pasado por las verificaciones" /
  "conflictos sin comprobar" (ES).

### Known limits
- The guards' record holds levels and revocations only: a restore can still roll back other spec state (ticks, evidence,
  the protected tests' list).
- No git, no record: a project outside a repository keeps none, nor does one on a network path (never walked).
- Removing or replacing the git dir (or the `.git` file of a worktree / submodule) drops its record — a fresh clone starts
  from `.specs/roadmap.json` again; a `.git` file naming no repository reads as `ask`.
- A project in a sub-folder is kept under that folder's path: renaming or moving the folder (a case-only rename too)
  leaves its entry behind, and its `.specs/roadmap.json` is read afresh — one rolled back before or with the rename lowers
  the guards again.
- At approval guard `off`, revocations are not recorded and nothing judges an agent's `init`: it can lower the edit guard
  and the evidence mode the record holds (the guards are only as strong as the approval guard).
- Over another MCP server's tools only the approval guard's files are guarded: the edit guard (protected tests) reads
  Write, Edit, NotebookEdit and the shell, not those tools.
- Another MCP server's call is read only when its text names `.specs`, `.guardian` or a guarded file: a feature folder it
  deletes through a link whose name says neither is not judged.
- A call of another MCP server too large for the approval hook to read within its 6-second deadline is asked, whatever the
  level, and with no dev-spec project too.
- Some Windows file-copy and delete commands run from Git Bash, cmd or PowerShell are not read as writes of the guarded
  files.
- **What the e2e fence is not:** a speed bump on typed navigation, never a boundary — a click, page JavaScript or going
  back can leave the app, any local port is this machine, anything that writes an `origin` file widens it, an evidence
  folder is any folder whose real path ends in `.specs/<feature>/.execution/e2e/` (another project's too), and a write
  argument a newer browser server names otherwise than `filename` is not seen. A hook that cannot start, exits with an
  error or runs past its 10 s lets the call through (Claude Code reads that as a non-blocking error); with hooks off, or a
  Claude Code that sends no `agent_type`, there is no fence. The pass is still never run on a server started with
  `--extension`, `--cdp-endpoint` or `--allow-unrestricted-file-access`.
- Away mode: text you type or paste that starts with `<task-notification>` keeps the grant (your own act); deleting or
  rewriting the session's grant file gives the approval guard's `ask` back for that session; under away the approval
  hook's deadline still asks, and so does whatever it asks at `deny` too (a command whose form it can't follow, a payload
  cut short) — answered by you or by whatever answers the session's asks (a permission hook, an SDK callback); every
  project at `ask` the call may act on is raised; a report that starts a new turn the autopilot never saw (an agent that
  finished while the last message was being written) still ends it.
- The base's upstream is read as of the last fetch before the checks ran; an upstream that is another local branch, a
  base named by a symbolic ref (git gives it no upstream) and the result a pull's merge would have are not read; a feature
  already merged into the upstream by someone else (pushed) still reads the note until the base is pulled — then
  `finish --run` reads `same-tree` when nothing else landed upstream, else `behind` with its warning (those commits were
  never checked).
- A forced execution approval passes the execution gate over a finish blocker and is listed as a waived gate, but finish
  keeps naming the blocker and is not ready (as before 1.46): the merge is then yours.

### Upgrading from 1.45.x
- **Your guard settings are now recorded in the repository's git folder.** The first dev-spec reading after the update
  (any call, or the session start in Claude Code) records each guarded project's settings in `.git/.specs/roadmap.json` —
  git never tracks it: nothing to commit, no `.gitignore` line. From then on a restored `.specs/roadmap.json` lowers
  nothing. To lower a setting, run `init` yourself, in your terminal or with Claude Code's `!` prefix (an agent's `init`
  below the record is a guard-down: asked at `ask`, refused at `deny`); its note says the record was lowered too. Each
  clone does it once: a lowering pulled from a teammate holds until you run it there. `spec_doctor`'s `guard-floor` names
  every setting the record holds above `.specs/roadmap.json`, with its `init` line.
- **Revocations: run `/spec-upgrade` (apply) once.** It records the revocations made before 1.46, so an older
  `.state.json` restored later can't bring those approvals back. An approval older than a revocation the record keeps
  reads as revoked (`spec_doctor`'s `revoked-restored` names it): approve the phase again if it still holds.
- **New asks and refusals at `approvalGuard` ask / deny.** Another MCP server's tool that names a guarded file — or, for a
  tool with a file verb, would move or delete `.specs/` — is asked at `ask` and refused at `deny`: the spec state is
  dev-spec's to write (its own tools and the CLI), and anything else on those files is yours to run. A Windows command
  spelled with Git Bash's two slashes, and an approval run in another project from a quoted script, are asked or refused
  as their plain spellings are: run such a command yourself (`!`).
- **Away at `ask` now refuses what would have asked** — approvals stay yours: run them yourself when you are back. Any
  message you send ends away mode.
- **The approval hook now starts on every call of another MCP server's tool**, in any session (about 77 ms a call; up to
  about 0.2 s when the call names a guarded file). Before, only a tool whose name held a file verb started it.
- **Every call of the 13 Playwright page tools starts one more short node process, in any session** (the e2e fence: about
  52 ms a call, 0.7–1.8 s a walk). A call that isn't the tester's exits before the hook loads anything.
- **The evidence folder must exist before the dispatch, and a staging host goes into its `origin` file.** A tester told a
  relative screenshot path, or a folder nobody made, now has its screenshots refused (it reports the reason in the row); a
  typed navigation off this machine to an origin no `origin` file names is refused.
- **A program that keeps rewriting an untracked file in the repository now voids every review it overlaps** — an IDE's
  workspace file, an editor's swap file, a dev server's log or database; 1.45 read those clean. Git-ignore such files:
  what git ignores is never compared.
- **Each review reads every untracked file at its start and at its stop** (none in most repositories): about 0.1 s for
  240 untracked files, 1 s for 2,000; from about 7,000 the start spends its whole 3.5 s and keeps their names only.
- **`finish --run` on a branch base runs one more git call** (two with an upstream), and one more when the branch is
  behind (the tree comparison, which saves the trial merge when the trees match). MCP and `finish` without `--run` read
  the record.

### Compatibility
- **dev-guardian 3.22.0** is what these need; with 3.21 or older, finish reads dev-guardian as 1.45 did:
  - finish's warning names a newer pass by its own name (`diff_passes`, Added above); with 3.21 such a finding is counted
    in "(N new below it)";
  - a `.guardianignore` line the feature adds no longer hides a deferral marker from finish's blocker: dev-guardian's
    deferral check skips a changed file only when the base's `.guardianignore` lists it too, so the marker blocks and the
    ignore edit stays its `scanner-config-changed` medium. A line already on the base counts, whoever committed it there,
    and covers whatever the change adds or moves under it (stated). With dev-guardian 3.21 the feature's own line still
    takes its files out of the check (stated, as in 1.45). dev-spec reads no ignore file itself;
  - a `@todo` / `\todo` doc tag the change adds at a comment's start, naming no task or issue, is a deferral marker too,
    and blocks the finish like a `TODO`; the blocker's text still names the four words;
  - a `.guardianignore` that lists itself no longer hides its own edit: finish's warning names it;
  - a branch that shares no commit with its base gets dev-guardian's new `no_merge_base` gap (exit 2): finish's `guardian`
    check fails with dev-guardian's remedy (base the change on the ref, or name the commit it was made from); dev-spec reads
    the new kind as `other`.
- `spec_metrics`' result may hold `executionTime` per feature (`{hours, approximate?}` or null) and
  `aggregates.executionHours`; `spec_finish`'s `baseCheck.status` may be `same-tree`, and `baseCheck.upstream` is `{ref,
  beyond}` or null; `spec_upgrade` apply's `migrations` may hold `revocationsKept`; `spec_doctor` has two new check ids,
  `guard-floor` and `revoked-restored` (stable keys, all additive). No tool argument, no new operation, command or MCP
  tool.

### Docs
- **verification.md: which `_Verify:_` lines parse but fail at run time, and what `done --run` records.** A `<…>` slot
  inside a word or followed by more words (`node test/<name>.test.js`) passes the parse check: under bash and cmd.exe its
  failure is recorded as the red run of an `_Expect: fail_` task, while under dash `done --run` refuses it as
  could-not-run ("cannot open"), nothing recorded. A bash-only expansion run by dash (`${x@Q}`: "Bad substitution") is
  recorded red too — read a red run's output before you trust it.
- **When a background review's note arrives: with its `<task-notification>`** (INSTALL.md, subagent-execution.md,
  tooling-reference.md), not "at the next prompt". Nothing changed in the hook: the note has always keyed on the
  notification.

### Tests
- `mcp/tests/10-guards-ratchet.js` (new) and `cli/tests/10-guards-ratchet.js` (new): the guards' record — `init`, a
  `git stash`, a rollback and a restored `.state.json` against it, the hooks and the MCP server on the stricter level, a
  linked worktree, a sub-folder project 70 levels deep, a decoy `.git`, a broken record of every shape (read as `ask` at
  least, never rewritten by a reading or a revocation), the record's lock held and waited for, revocations kept, cut and
  seeded by `spec_upgrade`, doctor's `guard-floor` (`init --json`, `doctor --json` and the human doctor in the CLI, EN /
  PT), a count of file-system calls per engine call, and every new string through the stop gate's admission reader.
  `16-conventions.js`: every engine read of a `.state.json` goes through the one reader that applies the revocations; `url`
  joins the Node core set.
- `mcp/tests/10-guards-mcp-args.js` (new): another MCP server's tool — every string at any depth and length, the hook's
  and Node's reading of a `file:` URL, the guarded files named exactly, one file-system memo per decision (counts, no
  bound). `10-guards-shell-writes.js` / `10-guards-guard-downs.js`: each two-slash spelling against its one-slash twin, and
  the move into another project inside a quoted script, at `ask` and `deny`.
- `mcp/tests/10-guards-e2e-hook.js` (new): the wiring (one entry on exactly the probe's matcher, exec form, a 10 s
  timeout, no `onFailure` key anywhere in hooks.json); an 84-row case table, each row by its decision AND its reason's code
  (relative, network, stream, trailing-dot and wrong-extension names, a junction, a symlink, a hard link, a folder named
  like an image, `.specs/roadmap.json`, `ws:` / `blob:` / `javascript:` URLs, a written origin on another port); the
  folder's 8.3 alias; the real run's 75 calls (71 allowed, its 4 relative screenshots refused); an injected throw and a
  lstat error refused; a call that isn't the tester's loads neither the probe nor i18n; the `origin` file's shapes; nothing
  the fence allows is a file the approval guard reads; the recorded 0.0.86 page-tool schemas as a tripwire; the reasons
  and the tester's new lines through the admission reader in EN / PT / pt-BR / ES; the kit holds scripts only and its
  replay runs the shipped hook. `10-guards.js` D0: the approval guard and the e2e fence answer the same 26 browser tool
  names, a pair kept on purpose; one call through both hooks at `ask` and `deny`: neither ever answers allow, a screenshot
  at `roadmap.json` or a `.state.json` is refused, and the main session's call still meets the approval guard.
- `mcp/tests/10-guards-autopilot.js`: the mid-turn report of the granted turn, the end's note in EN / PT / pt-BR / ES,
  away granted at `ask` and refused only at `off`, the approval hook's raise (an approval by the main agent, a subagent or
  the MCP tool, a guard-down and a hand edit refused under away at `ask`; no grant, `off`, `deny` and a read unchanged; the
  floor's raise), the raised refusal's text and a deny at `deny` still saying `deny`. `10-guards-hooks-cost.js`: the raise
  as counts in both of the hook's threads, and another server's call as counts (naming nothing guarded: no worker, only
  the probe loaded; its strings cost file-system calls per distinct folder, never per string).
- `mcp/tests/10-guards-readonly.js` "1.46 RO": an untracked file of the start edited five ways voids the review, the same
  bytes, a touch and an ignored file do not; the budget's edge (names only, never unchecked); the reads counted; the record
  folder removed mid-review → VOID, never written through a link; the VOID note's clause and the no-path note in EN / PT /
  pt-BR / ES.
- `mcp/tests/06-gates.js`, `12-lifecycle-branch.js` (both suites, real git) and `cli/tests/06-gates-impact-metrics.js`:
  the execution time, `same-tree`, the base's upstream on a team fixture (a bare origin, a mate's clone, a treeless
  clone) and the symbolic-ref differential; `10-guards-stop-gate.js`: every base line and the edge-case line filled with
  real picks, none admitting once in its code span.
- `mcp/tests/09-evidence-guardian.js`: W with dev-guardian 3.22's `diff_passes` (a pass dev-spec does not know, past 16,
  junk entries, the deferral rule kept out, 3.21's shape unchanged) and the deferral blocker and the `no_merge_base` gap
  through the admission reader in every language. `cli/tests/harness.js`: the approval-guard rows measure the hook's
  deadline answer again (3 samples), so a late hook on a loaded machine no longer throws and takes the file's later rows
  with it.
- `mcp/tests/17-docs.js`: the e2e pass's rewritten reference, the retired read-only limits, tooling-reference's approval
  row, the two `_Verify:_` statements and verification.md's sentences. Every new row that pins a fix failed on its parent
  (1.45.1, or the release branch before its fix round).
- `mcp/tests/10-guards-probe.js`: 1.45.1's case-fold row of `notProjectFolder` takes both sides from its folders' real
  paths — on the Docker run's linked temp folder (a case-sensitive file system) it compared the link with its target, on
  1.45.1 too. No code change.
- `node mcp/test.js` 3641 assertions (was 3523), `node cli/test-cli.js` 777 (was 768).

## [1.45.1] — 2026-12-03

A patch for the plugin in Claude Desktop. Desktop starts a plugin's MCP server in its own folder (`C:\Windows\System32` on
Windows, `/` on macOS), sends no MCP roots, cannot ask you through the client, leaves `${CLAUDE_PROJECT_DIR}` unexpanded
and runs none of the plugin's hooks. The server now refuses to work on that folder and tells the agent to ask you for the
project, and it no longer leaves an approval to a hook that is not there. No new tool, command, operation or dependency;
the MCP tool list is unchanged.

### Security
- **An agent's approval at `meta.approvalGuard: ask` no longer runs unasked where the plugin's approval hook cannot run.**
  The plugin's server left `ask`-level approvals (`spec_approve`, a feature removal, lowering a protection) to Claude
  Code's approval hook in every host, so in Claude Desktop, which runs no hook and offers no elicitation, they ran without
  a question. Where the plugin's `${CLAUDE_PROJECT_DIR}` arrives as anything but an absolute folder — unexpanded, empty, or
  text such as `undefined` (a host that is not Claude Code) —, the server now asks you through the client when it can, and
  otherwise refuses with the command you run yourself; `deny` refuses as before. In Claude Code nothing changes: the hook
  asks, even for a project folder whose name holds `%` or `${`.

### Fixed
- **Claude Desktop no longer scaffolds `.specs/` in its own folder.** `spec_init` / `spec_create` without a `projectDir`
  wrote `.specs/` into `C:\Windows\System32` (Desktop runs elevated under the built-in Administrator account; a standard
  account got `EPERM`), and a relative `projectDir` resolved there too. With no project known — the plugin's
  `${CLAUDE_PROJECT_DIR}` left unexpanded and no roots, or, without that variable, a server folder that is a filesystem
  root, your home folder or the system folder — a call without an absolute `projectDir` is refused (`code:
  "project-unknown"`), nothing runs, and the message tells the agent to ask you which folder the project is in and to pass
  it on every call. A `.specs/` already in such a folder is not used either. Reading a resource or a completion answers the
  same refusal, the resource list is empty, and prompts and the resource templates read nothing from that folder. A client
  that sends roots, a `SPEC_PROJECT_DIR` that names a folder (an empty one counts as not set), and a working folder inside a
  dev-spec project work as before; so does the CLI. On Windows the system folder is the one `SystemRoot` / `windir` name,
  else `C:\Windows`.

### Upgrading from 1.45.0
- **In Claude Desktop, name the project.** Each tool needs `projectDir`, an absolute path: tell the agent the folder at the
  start of a chat, or put that line in a Desktop Project's instructions. A hand-written `claude_desktop_config.json` can set
  `SPEC_PROJECT_DIR` in the server's `env` instead (INTEGRATIONS.md → Claude Desktop). Desktop keeps its own copy of the
  plugin: update it there to get this release.
- **At `approvalGuard: ask`, an agent's approval in Claude Desktop is refused** with the command to run in your own
  terminal (Security, above); in a client that offers elicitation you are asked instead.
- **A `.specs/` an earlier version wrote into Desktop's folder** (`C:\Windows\System32\.specs`) is never read or written
  again; nothing removes it — delete it yourself if it is there.

### Tests
- `mcp/tests/02-mcp-server.js`: the Desktop shape through a real stdio session (each tool call without, or with a relative,
  `projectDir` refused, nothing written; an absolute and a `~/…` one working; the instructions' sentence), the same env
  with roots and with the cwd inside a project, no env with a home, a root and a stand-in System32 cwd, a project already at
  the home folder (tools, resources, completions, prompts and templates), the message in EN / PT / ES / pt-BR.
  `07-approvals.js`: the hand-off rows — the project variable unexpanded (either one), empty, whitespace, `undefined`,
  `null` or relative, with and without elicitation, at `ask` and `deny`, and the Claude Code shape unchanged, a project
  folder named with `%…%` or `${…}` included. `10-guards-probe.js`: `notProjectFolder` (a root, the home folder,
  `%SystemRoot%` / `%windir%` and below — `C:\Windows` without either —, by real path and case-folded; never a sibling or
  an ordinary folder). An empty or whitespace `SPEC_PROJECT_DIR` with an ordinary working folder answers there. Every new row
  that pins a fix fails on 1.45.0.
- `node mcp/test.js` 3523 assertions (was 3513), `node cli/test-cli.js` 768 (was 768).

## [1.45.0] — 2026-12-03

The batuta round, shared with dev-guardian 3.21.0 — ideas from [batuta](https://github.com/giovani-junior-dev/batuta)
(MIT), each in the smallest form that delivers it: an autopilot that runs past "should I continue?" up to the next
checkpoint, reviewers that are read-only by a hook's check of the repository rather than by their word, an e2e pass that
walks each criterion in your running app, a stuck task redone from BASE, a finish that says how the branch stands
against its base, and the first-pass rate and the reverts after a finish in the metrics. With dev-guardian 3.21, a TODO /
FIXME / XXX / HACK the change adds that names no task or issue blocks the finish. First, a security fix: the approval
guard reads git's pathspecs as git does. One new agent (spec-e2e-tester, 7 in all), three new hook files (five more
hooks.json entries), one new engine module (35); no new tool, command, operation or dependency. The MCP tool list −4
characters (44,835 of 45,000), SKILL.md −4 bytes (15,328 of 15,360).

### Security
- **The approval guard reads git's pathspecs as git does, and refuses where it cannot tell.** It read each pathspec of a
  git command as a shell path, so a git command whose pathspec reached `.specs/` without naming it was not seen at `deny`
  — and it could put `roadmap.json` (the guard itself) and every feature's `.state.json` (approvals, evidence, history)
  back to an older commit's. The guard now reads git's pathspecs as git does and refuses where it cannot tell what a
  pathspec reaches or from which folder — on top of its earlier reading, so nothing it refused before is allowed. A test
  runs git's own matcher on the same pathspecs, on Windows and on Linux. The cost is paid only by a git restore whose
  pathspecs the guard reads this way (about 0.1 s more at `deny`, measured). What it now refuses, and the way out:
  Upgrading, below.
- **With dev-guardian 3.21, a change no longer accepts its own findings at finish's gate.** `finish --run`'s `guardian`
  check runs dev-guardian's `scan --diff-base`; dev-guardian 3.21 judges what the scanned tree accepts against the
  change's merge base, so an accept the change itself adds no longer hides that change's findings (dev-guardian's
  CHANGELOG has the details). dev-spec's side: finish's dev-guardian warning keeps a suppression that already has a
  reason, or an ignore or scanner configuration file the change edits (dev-guardian 3.21 reports both), "here for the
  user to confirm" — the reason is the change's own word, so the warning no longer asks for one again: you confirm it or
  not. At `--fail-on medium` or lower dev-guardian 3.21 reports each such accept as a medium that blocks, so the failed
  gate's hint no longer offers one there: it says an accept counts once it is on the base, and gives the deferral markers'
  way out. A `<check>: …` coverage note of any of its checks now keeps that check named in the warning's head (it was the
  suppressions check alone).

### Added
- **The autopilot: `/executeTask <feature> --autopilot` (or `/dsx`).** Your own typed line lets this session run past
  "should I continue?": when the agent's turn ends while the approved tasks up to the next `**Checkpoint:**` are still
  open, a Stop hook sends it back to the next one. Nothing else loosens. Every gate still runs, and the evidence gate still
  sends back a "done" with an unverified tick during an autopilot run — also when the session's grant file can't be
  written (the gate then answers as it does without the autopilot). Approvals, permission prompts and every stop you must
  decide stay yours: the agent ends those turns with a `Status: NEEDS_CONTEXT — …` or `Status: BLOCKED — …` line, and the
  autopilot pauses on it. It ends at the checkpoint (one grant covers one section), when you send any message, after 3
  stops in a row with no task ticked, or when the next step is yours (tasks.md edited since its approval, the feature
  archived). Each ending tells you why. An agent running in the background holds it, and that agent's report carries it
  into the next turn. The grant lives in a file in the OS temp folder, one per session — never in `.specs/` or
  roadmap.json, never committed, so no teammate, clone or other session sees it. It never restarts a turn by itself: Esc
  and an API error end its push, and a usage-limit auto-resume ends the grant. Claude Code only, 2.1.163 or later.
  Claude Code's own `/goal` (2.1.139) keeps a session working toward a condition a model judges from the transcript; the
  autopilot adds the engine's own condition (the tasks up to the checkpoint), the `Status:` pause, a stall limit counted
  in ticks and away mode. Don't run both.
- **`--autopilot away`: nobody to ask.** Claude's questions (AskUserQuestion) are refused. The agent takes the reversible
  path inside the approved spec, records it with `spec_decide`, and lists those decisions when it ends. Away needs the
  approval guard at deny (`init --approval-guard deny`): an `ask` can be answered by something other than you, so it is
  refused with that line to run.
- **Read-only reviews, checked by git, not by the agent's word.** The plugin's reviewer and verifier have a shell (they
  run `git diff` and tests), so "never edits the working tree" was a sentence in their prompts. It is now a hook decision:
  when a `spec-reviewer` or `spec-verifier` starts and when it stops, `hooks/readonly-hook.js` compares what git sees in
  the repository it started in — HEAD, the branch, the index, every changed or untracked path, the bytes of each modified
  tracked file, git's own config, info and hooks files. A difference voids that review: the agent is sent back once to
  reply `VOID — …` and `Cause: …`, you see a line saying so, and Claude is told not to use it — in the dispatch's result,
  or at the next prompt for a background dispatch (every verdict not yet said, and a review whose stop never finished
  read as VOID). The read-only roles are a property of the plugin's own files (the agents holding a tool the edit guard
  watches, minus the evidence gate's writers), never a list: an agent given a shell joins the check, and the critic, the
  UI reviewer and the e2e tester (no tool the edit guard watches) stay out. What git ignores is the scratch
  (`.execution/` ignores itself); `.specs/` itself is not excluded. Always on; no switch — `init --stop-check off` turns
  the evidence gates off, never this check. It cannot see a write git ignores (`.env`, `node_modules/`, build output) or
  outside the repository, a change undone before the agent stopped, an edit of an untracked file that already existed,
  refs other than HEAD, the global config, or who wrote; a reviewer that rewrites its own record reads clean. Inline
  reviews and other MCP clients have no subagent, so no hook: the rule is prose there.
- **A review void twice stops the run.** The same paths voiding two reviews of one task in a row is a new item of "Where
  autonomy stops" (`Status: NEEDS_CONTEXT — review void twice on task N (<paths>)`): something writes while reviews run,
  and you decide — a void review is used only on your explicit word. New ledger lines: `Task N: review void (<what
  changed>) → redispatched`, `Task N: review unchecked (<why>)`, `Task N: review void (<paths>) — used on the user's word`.
- **The e2e pass: each criterion walked in your running app, in a browser (`/spec-review <feature> e2e`).** With every
  task done and every review back, a fresh `dev-spec-driven:spec-e2e-tester` — the seventh plugin agent — walks each row
  of the feature's traceability matrix (its ACs, then the EC / NFR / SC rows — the score's denominator) through a
  Playwright MCP server you added, the way a user would: a clean start, the criterion's own trigger, its response read
  from the page, a screenshot, the console. Each criterion comes back PASS, FAIL (what the criterion says vs what it saw,
  with numbered steps), NOT TESTED (why: a response time, a login without a test account, a step that leaves the app's
  origin) or BLOCKED (the exact error). A FAIL is a claim: a second fresh tester confirms it before it costs anything, and
  a confirmed one becomes a proposed task on your yes. The score goes in the review ledger (`E2E: 9/11 pass · 1 fail
  (confirmed) · 1 unwalked` — the NOT TESTED rows count as `unwalked`, a word the end-of-turn evidence gate never reads as
  an admission) and is shown as ledgered with the merge summary at the `execution` sign-off; a confirmed FAIL you let ship
  is filed as a residue. It is offered once on a +ui feature at size m / l. The walk is a review, never evidence: it ticks
  no task and records no run (a Playwright test in the test plan stays a task's `_Verify:_`).
- **The tester can only drive the browser.** Its tools are the page tools (navigate, click, type, press a key, choose,
  hover, a dialog, wait, a snapshot, a screenshot, the console, page JavaScript) of a server registered as `playwright`
  or of the official `playwright` plugin — no file-reading tool, no shell, nothing else from that server. It sees the
  criteria and the screen, never the code; it starts without your CLAUDE.md. With no such server in the session, Claude
  Code refuses the dispatch and the pass is ledgered `skipped (no browser MCP)`, never a pass; the same with no running
  app. dev-spec installs nothing: you add the browser server yourself.
- **What the e2e pass says before it starts, and what it cannot see.** Each browser call may ask your permission unless
  you allow those tools; one tester at a time, in the foreground. The screenshots go to `.specs/<feature>/.execution/e2e/`
  (git-ignored), and `git status` before and after the walk names every file it changed (the app's data, a file the
  browser server wrote) — never committed. Never a real credential: a login needs the project's own test account. What
  the tester's tool list cannot fence: the screenshot's `filename` can write anywhere in the workspace your browser server
  allows (the evidence folder is the tester's rule), and page JavaScript (`browser_evaluate`) reaches any origin the
  server allows. The one-origin rule is the tester's instruction, not a fence — the origins the browser may reach are
  your server's settings (`--allowed-origins`, which its README calls no security boundary; `--isolated` is the browser
  profile, not an origin setting) —, and the pass is never run on a server started with `--extension` or
  `--cdp-endpoint`, which drives your own browser and sign-ins. Nothing checks that a PASS was really walked: open the
  screenshots; a PASS or FAIL row without its screenshot counts as NOT TESTED.
- **The e2e pass has not yet run against a real browser server.** The tester's wiring was proven against a stand-in MCP
  server; its walk on a real app with `@playwright/mcp` has not been run in this release — where the screenshots land,
  the storage clearing and the permission prompts are unverified until it is, and the pass says so.
- **Redo from BASE.** In subagent execution, a task whose second fix round still left a confirmed finding open is redone
  at round 3: the attempt is restored to the task's BASE by a forward commit (the project folder and `.specs/`'s exclusion
  in the command itself — the lessons, the ledger and the spec state stay; nothing is rewritten, so a pushed branch needs
  no force-push), then checked, and a fresh implementer one model tier up writes a different, simpler solution with every
  finding in hand; rounds 4–5 resume it. Once per task. The controller asks you first when anything else would go with
  the attempt (an uncommitted or untracked file, a commit that is not the task's, a task merged from a wave), and after
  the restore when a check finds something it could not bring back. The restore runs as a command of its own, exactly as
  printed (the approval guard honours its exclusion in that form only).
- **A finding the loop can't move stops the task.** NOT ADDRESSED for a second fix round in a row once the task had its
  redo (or went without one) → the controller stops and asks you ("Where autonomy stops", item 6: a spec change, a finding you think wrong, or
  one more try with your direction), its message ending `Status: BLOCKED — thrash on task N` — never another round, never
  the breaker.
- **One case no test covers, before the sign-off.** `spec_finish`'s checks — the CLI's `[ ]` lines and the merge
  summary's "Checks before merge" — hold a new line for every feature but an xs change and a spike: try one input or
  state no test exercises (an empty, huge or corrupt input, an operation interrupted and retried, a 320 px screen) on the
  final code and paste what it did; a crash, lost data or a result a criterion rules out is fixed before you sign off, or
  ships on your word. Nothing records or checks it: the box is in front of you at the sign-off.
- **The base the checks ran on.** Two features that passed alone can break together: `finish <feature> --run` records,
  with each run, how many commits of the base (the feature's recorded base, else the default branch) the branch lacks and
  which files a merge would conflict in (git's in-memory trial merge, the first 20 named). Every finish — CLI or
  `spec_finish` — compares that record with the base's tip now, read from the repository's files: ONE warning when the
  checks ran without commits of the base (`behind`, with the conflicting files) or before it moved (`moved`), a new
  `baseCheck` key (`status`: behind · moved · current) and a `Base:` line in the merge summary. Never a blocker. The remedy
  is your choice in `/spec-finish`'s batch: merge the base into the branch (`git merge <base>`) and run the checks again,
  or go on as it is. A clone that may fetch lazily (a partial clone, or a full clone that later fetched with `--filter`)
  is never trial-merged: the count stands, and "the conflicts not checked" says why. Stated limits
  (`references/verification.md` → The base the checks ran on): the local base is read (a main behind origin reads
  current: `git pull` it first), runs reported over MCP carry no base, a shallow clone may count short and its merge
  needs the history (`git fetch --unshallow` first — the warning says so), a reftable repository or a symbolic base ref
  says no `moved`, and the checks themselves run on the merged code only once you integrate it on the branch.
- **A new finish blocker with dev-guardian 3.21: deferral markers.** When the project's `guardian` check runs
  dev-guardian 3.21 or later on a feature's branch (`finish <feature> --run`), a `TODO` / `FIXME` / `XXX` / `HACK`
  comment the change adds that names no task or issue blocks the finish (`deferral-markers`, right after
  `suite-evidence`; the `execution` approval refuses on it too) — even below the gate's `--fail-on high`, where
  dev-guardian itself lets it pass. Name what tracks it right after the word — `TODO(T-<n>)` for one of the feature's
  test IDs, `TODO(#<issue>)` for an issue (the id is not looked up) — or remove it, then run the check again; a marker you
  keep goes through a forced execution approval with its reason. dev-guardian's push gate keeps its own `--fail-on`. The
  blocker needs a run with the feature's base: a passing 3.21 run without one (reported over MCP, or work on main with no
  branch record) says so in a warning instead, and so does a run whose deferral pass left changed files unread or could
  not read the change; neither blocks. Run on the branch the feature already merged into, with that branch checked out (`finish --run` then reads
  from the feature's start commit, a range that may also hold other work merged since), only a marker in the feature's
  own `_Implements:_` files blocks; the others are named in one warning (a feature whose tasks name no file: all of
  them). A fast-forward of that branch onto the feature is such a merge, whichever git command made it. Anywhere else,
  the feature's own branch included, every marker the range adds blocks.
- **dev-guardian 3.21's personal-data check in the finish warning.** A new finding of its personal-data pass below the
  gate (this machine's home path, the git email, a term of your private list) is named in dev-guardian's one finish
  warning, labelled "personal data added", beside weakened tests and added suppressions; the warning's head names every
  check its findings come from ("its test-integrity, suppression and personal-data checks").
- **The first-pass rate (`spec_metrics`, batuta's trust metric).** Per feature `review` {source: "ledger", tasks,
  firstPass, rate, rounds, perTask, unreported} — over the tasks ticked now whose tick read a `Task N: review rounds R`
  ledger line (Upgrading, below) —, and for the project the totals (first-pass tasks of the reviewed ones, the rate, fix
  rounds per task, how many did not state theirs) and the median rate across features. The line says where the number
  comes from: "as the controller's ledger states it". The reference's own round lines (`fix round 2/5`, `(round 3)`) can
  only raise the stated number, never replace it, and a sha after "fix round" is no round. With nothing stated the line
  says "no data", never 0. Stated: the number is the controller's word, not an observation; a task re-run five times
  after its tick reads "no data"; a task reopened and ticked again states its rounds again first, or keeps its first
  attempt's number.
- **Reverts after a finish (`dev-spec metrics`, read from git by the CLI).** The finishes a `git revert` took away — a
  feature whose `.state.json` held its finish before the revert and not after it (a rename or an archive is not one) —
  as a rate on the branch you are on: "1 of 4 finish(es) taken away by a revert (25%)", each feature named, marked
  "finished again" when it was re-landed or redone (still counted). Only git's own `This reverts commit` line marks a
  revert — a "Revert …" subject typed by hand is none, and no feature is matched by its name. A finished feature whose
  files a later revert changed is listed with that revert, never counted. `metrics <feature>` of a finished feature lists
  the reverts that changed its files. No data, never 0, when no finished feature's `.state.json` is committed; "at least"
  past the read bounds (50 state files a revert touched, 5,000 reverts); a shallow clone says its older reverts are
  unread. Over MCP the result says to run the CLI; the garden (`/spec-garden`) still shows such a feature as drift on
  both surfaces. Stated: only the current branch's history; a code-only revert is listed, never counted; a revert
  cherry-picked with an older author date may be missed, and one that reaches the branch through a squash merge is not
  read (git's squash message indents its `This reverts commit` line).

### Changed
- **One process reads your prompt for every feature that needs it.** The autopilot and the read-only review both read
  the user's prompt; `hooks/prompt-hook.js` is the one UserPromptSubmit process that asks each in turn and joins what
  they say — a void review's note first. A feature's trouble there is its silence, never a refused prompt: the hook never
  blocks a prompt, and a payload past 4 MB gets no note.
- **The evidence gate reads a `Status: NEEDS_CONTEXT` / `Status: BLOCKED` line as no admission.** A closing message that
  claims ticked work done is checked whatever Status line it ends with, unless that line's own words say something is not
  verified (an honest admission, as before, read for the whole message). Every stop you must decide now ends with one (a
  checkpoint's presentation, a merge question), and since 1.14 such a line kept the gate silent on the claims around it.
  A Status line alone still sends nothing back, and the autopilot still pauses on it.
- **Claude writes nothing tracked while a reviewer runs.** `references/subagent-execution.md` gains "A void review is no
  review" after §5 — the controller writes nothing outside `.specs/<feature>/.execution/` while a reviewer or verifier
  runs, what to do on VOID and UNCHECKED, what the check can't see; §6 says one write voids every verifier running; a
  parallel wave ticks after every running review is back. The evidence gate's reason ("record that run with
  spec_complete_task", the project checks' `spec_finish {evidence}`) and the autopilot's away deny (`spec_decide`) now say
  to write it after every review is back.
- **The review's record lives in the OS temp folder** (`dev-spec-readonly/`, one folder per session, cleared after 24 h;
  on POSIX `dev-spec-readonly-<uid>/`, one per user — a shared /tmp never lets another account's folder void your
  reviews —, 0700 and owned by you), never in `.specs/`. A record folder that is not yours voids the review and names
  that folder.
- **The task scanner numbers each section** (`section`, counted by `**Checkpoint:**` lines); two sections that share a
  checkpoint's text stay two. **`statusLine` takes `{feature}`**: it reads that feature's row, never the line's own pick
  (the autopilot's step).
- `spec-implementer`'s "fresh owner after a stuck loop" dispatch is now the redo from BASE (+2 bytes, 18,581 of 18,700).
  `/spec-finish` step 2 runs the edge case after every review is back, its files in the OS temp folder or
  `.specs/<feature>/.execution/`.
- `/spec-review`'s hint names `e2e`; `/spec-finish` shows the ledger's `E2E:` line with the merge summary, as a browser
  walk, never the sign-off. The plugin agents' cost record (`spec_metrics`' project `agents`) counts the tester's
  dispatches too.
- **`/spec-finish`'s batch** has the base's question between test integrity's and the metrics', and option 1 (merge
  locally) takes the base's merge first when it warned. **The MCP run hint says what a run reported over MCP misses:**
  dev-guardian's findings below the gate, and no deferral marker.
- **The `spec_metrics` description** names the first-pass rate and the CLI-only reverts (4 characters shorter).
  `references/subagent-execution.md` §8 ledgers the review rounds before the tick; the ledger example states Task 3's two
  rounds; only the tick reads the ledger.
- **SKILL.md: the code language is set in `tech.md`'s line.** "Code comments and names follow what the user asks (set it
  in `tech.md`'s `_Code language:_`)" — was "record it in", which read as adding a second line (the reader takes the first
  one with a value, so a second line was ignored). −3 bytes.

### Fixed
- **A POSIX shell's own parse error was recorded as a red test** (the 1.44 backlog): `_Verify: node <the test file>_`
  under bash or sh exits 2 with "syntax error near unexpected token" — the command never ran — and `done --run` ticked
  the `_Expect: fail_` task with "red run recorded". cmd.exe and PowerShell already had their twins. It is refused now
  (Upgrading, below), and the message names the shell, quotes its line and says to fix the `_Verify:_` line. Still
  stated: a red run you REPORT (`spec_complete_task`, `done --cmd`) is not parsed — nothing runs it there; a placeholder
  followed by more words (`node --test <the test file> --x`) parses and fails only at run time, as before.
- **A gated task's refusal named a line that met the gate** (the 1.44 stated limit): `spec_complete_task` and
  `done --cmd` answered a placeholder report or a vacuous pass before the task's own gate, so a bugfix's fix task before
  bug.md's Root Cause, or a task the +port fence holds, was offered its `done <feature> <n> --run` line (or "no tests
  ran"). The execution gates now answer first — the order `done --run` already had —, so the refusal names the real
  blocker. Only the message of a refused call changes; nothing is recorded either way.

### Upgrading from 1.44.x
- **Five more hook entries, one more process on every prompt and every Agent call.** hooks.json now runs
  `hooks/prompt-hook.js` on every prompt you type (and on every `<task-notification>` turn), `hooks/readonly-hook.js`
  after every Agent / Task call and when a `spec-reviewer` or `spec-verifier` starts and stops, and
  `hooks/autopilot-hook.js` before an `AskUserQuestion`. Each is a short `node` process in exec form (timeout 10 s); a
  prompt with nothing to say loads none of the engine. Without an autopilot grant, the prompt, Stop and AskUserQuestion
  hooks each make one more file check (one lstat in the OS temp folder) and load nothing more. A read-only review costs
  one `git rev-parse` and one `git status` when it starts and the same when it stops (≈ 0.3–0.6 s on 40,000 files,
  Windows). Like every dev-spec hook, they are user-wide: they run in every project, and stay silent outside a dev-spec
  one.
- **The autopilot needs Claude Code 2.1.163 or later** (the Stop hook's `additionalContext`). On an older one, the grant
  says "on" but nothing ever pushes. Away mode needs `approvalGuard` deny: at `ask` it is refused with the line to run.
- **A seventh plugin agent, listed in every Claude Code session.** `spec-e2e-tester` names the Playwright MCP's page
  tools one by one under its two server names, and Claude Code prints those names in the agent listing of every session
  — about 1.4 KB more per session (the six agents' listing was 1.9 KB). It is the price of a tester that cannot be given
  more than those tools.
- **The approval guard refuses more git restores (Security, above).** At `ask` and `deny`, a `git checkout`,
  `git restore`, `git rm`, `git clean`, `git stash push` or `git checkout-index` whose pathspec may reach `.specs/`
  without naming it is a guard-down, and so is one whose pathspec the guard cannot reduce to known paths in a known
  folder. Pathspecs read from a file (`--pathspec-from-file`) ask at both levels, and so does a call that names more
  folders than the approval hook reads. An everyday restore of your own files is unchanged (`git checkout -- src/a.ts`,
  `git restore --staged .`, a branch switch — unless git's `-C` is a value the guard cannot read, such as a command's
  output). Refused at `deny` too, on purpose: a restore of the whole folder from a subfolder, or in another repository or
  worktree (git there may have your project as its work tree) — run it yourself with `!`, or name the files. An
  exclusion of the project's own `.specs` counts in one command only, the redo from BASE's restore exactly as subagent
  execution prints it — `git -C "<project>" restore --source=<BASE> --staged --worktree -- . ":(exclude).specs"`, run as
  a command of its own; any other command holding an exclusion is read as if it had none.
- **A reviewer or verifier that changes the repository is void (Claude Code).** A change you, your editor or another
  session make while a review runs voids it too: Claude now writes nothing outside `.specs/<feature>/.execution/` while a
  reviewer runs, and ticks a wave's tasks once every review is back. A repository git can't read when the review starts,
  or that takes over 3.5 s to read, makes the review UNCHECKED — usable, said at the next checkpoint — never void and
  never silent. After a good start, a repository the stop can't read (git failing, the folder gone, past 7 s) is VOID.
- **ROADMAP.md / SPECS.md are not refreshed while an agent runs in the background.** The refresh waits for the next stop
  that ends the turn with nothing running, for SessionStart, or for the pre-commit check: a tracked file rewritten under
  a running review would have made that review read a moving tree.
- **`done --run` refuses a red run the shell could not parse.** On an `_Expect: fail_` task run under a POSIX shell
  (`/bin/sh` on Linux and macOS, `--shell bash` on Windows), a failing run whose line the shell itself cannot parse is no
  red proof any more: `done --run` asks the same shell to parse the line without running it (`-n`), and when it refuses,
  nothing on the line ran — the run is refused with `couldNotRun: "sh-parse"` (a new stable code) and nothing is
  recorded; the task stays open. The commonest case is a `_Verify:_` copied with its placeholder (`node <the test file>`:
  the shell reads `<` as a redirect), or an unclosed quote. Fix the `_Verify:_` line and run it again. A real failing
  test, a real `< in.txt` redirect and a must-pass task are recorded as before. When the shell cannot give that verdict
  (for example a `BASH_ENV` startup file that only parses once it runs), the run is recorded as in 1.44. A line that
  parses only with an option your startup file sets (a `shopt` in `BASH_ENV`) is refused too, although it is valid:
  report that run instead (`done <feature> <n> --evidence "<its failing output>" --cmd "<the line>" --exit <its exit
  code>` — a reported run is not parsed).
- **The deferral blocker needs dev-guardian 3.21 and a feature base** (Added, above): `finish --run` on the feature's
  branch gives it one; a run reported over MCP has none, and says so in a warning.
- **finish --run also measures the base.** Every `finish <feature> --run` now reads, before the checks, how the branch
  stands against the branch it merges into: a few read-only git calls (`rev-list --count`, one `git config` read and,
  when the branch is behind, `merge-tree --write-tree` — about 0.15 s on a 10k-file repository, plus the five reads of
  the repository's facts that ran only with a guardian check before, about 0.2 s; Windows, measured), on every run, also
  without a guardian check. The trial merge writes unreferenced objects git's own gc prunes, and runs the merge drivers
  `.gitattributes` names, as a merge would (each driver's own run on each file both sides changed is its cost — with a
  tracked `.specs/` and dev-spec's merge driver installed, one node process per state file both sides changed); no hook
  runs, and git fetches nothing.
- **Ledger each task's review rounds before its tick.** In subagent execution, write `Task N: review rounds R` in the
  ledger (`.specs/<feature>/.execution/ledger.md`) right before `spec_complete_task` — R is the fix rounds the task took,
  0 when its first review was clean (a ui fix round and a redo are rounds; a void review sent again and a finding parked
  with a ruling are none). The tick reads that line and keeps the number with the run, so spec_metrics can show the
  first-pass rate after the ledger is gone. A briefed task ticked without the line gets a `reviewNote` (the CLI's `done`
  prints it) and reads "not stated" — never a first pass. The ledger header of a new feature lists the line; an older
  ledger works as it is.
- **`dev-spec metrics --json` now carries what git says about reverts**, and its project result has two more keys over
  MCP too: `reverts: null` + `revertsNote` (the runnable CLI line). A script that compared the whole result of
  `metrics --json` with `spec_metrics` will see them differ inside a git repository; outside one both answer the same
  (`reverts: null` + "not a git repository").

### Compatibility
- **dev-guardian 3.21.0** is what the deferral blocker and its two warnings need: the blocker reads its `deferral-added`
  findings (its `--compact` report keeps every one of them — its side of the contract), and a passing run of 3.21 or
  later with no feature base, or a deferral pass that left changed files unread or could not read the change, is a
  warning. With dev-guardian 3.20 or
  older neither its deferral nor its personal-data pass runs: no blocker, no warning, nothing changes. Its merge-base
  reading of the accepts and the reasoned findings the finish warning keeps come with 3.21 too (Security, above); every
  dev-guardian name dev-spec cites is unchanged.
- `spec_finish`'s result may hold `baseCheck`; its `suiteChecks[].guardian` may hold `deferrals` / `deferralsOutside` /
  `deferralsNoted`. `spec_complete_task`'s may hold `review` / `reviewNote`; `spec_metrics`' holds `review` per feature,
  `totals.reviewTasks` … `reviewUnreported`, `aggregates.firstPassRate`, and `reverts` / `revertsNote` (stable keys, all
  additive). No tool argument, no new operation, command or MCP tool.

### Tests
- `mcp/tests/10-guards-guard-downs.js`: the approval guard's git pathspec rows (Bash and PowerShell quoting), the hook in
  process and as a process, and a differential against `git ls-files` on the same pathspec lists, read as the platform's
  git reads them and run on Linux git too; the uncertain ⇒ covering rows, each read with win32's and POSIX's reading; a
  restore in another repository with real folders; the hook from a monorepo's root past each of its bounds; the redo's
  own restore and its twins (alone: allowed; chained, piped, redirected, after a cd or assigned: refused); a pre-filter
  property over every guard-test literal. `10-guards-hooks-cost.js`: the pathspec reader's count row and Bash's brace
  expansion at its bound (both counts, never times).
- `mcp/tests/10-guards-autopilot.js` (new): the grant and its refusals, the end and the carry-over across a background
  report, the Stop's push and hold, the pause in every quoting, the endings (done, stopped, gone, stalled at the 3rd stop,
  an untick and the same re-tick no progress), the grant file's shapes, the refresh held while an agent runs, and away in
  EN / PT. `10-guards-hooks-cost.js`: without a grant, the prompt, Stop and AskUserQuestion processes touch the grant's
  path with exactly one lstat and load no mcp/lib module for it.
- `mcp/tests/10-guards-readonly.js` (new): every change shape git sees and what is no change, the second stop, the notes
  and their bounds, the fail rule, the budgets on an injected clock, resume / parallel / sessions, worktrees and a
  monorepo, git's own files, the record folder's sweep and POSIX owners, and a background review under the autopilot. The
  read-only roles as a property (`09-evidence-agents.js`); the counts (`10-guards-hooks-cost.js`: 2 git calls per start
  and stop, their arguments pinned, 0 mcp/lib modules and one stat on the fast paths). The hooks.json entries are found
  by their hook file, never by their place, and the hooks that can block answer disjoint tools and agents per event.
- `mcp/tests/17-docs.js`: the e2e tester's front matter (its exact tool set, no deny list, omitClaudeMd, sonnet), its
  rules, the pass and every place it is reached; the redo and thrash bullets; `unwalked` pinned.
  `10-guards-stop-gate.js`: every line prescribed for a closing or sign-off message (the ledger block, the `E2E:` lines,
  the tester's head, the finish's edge-case line in every language) admits nothing and is sent back after a done claim
  with an unverified tick; "Where autonomy stops" item by item. `06-gates.js` and `cli/tests/06-gates-sizes.js`: the
  edge-case line.
- `mcp/tests/12-lifecycle-branch.js` and `cli/tests/12-lifecycle-branch.js` (real git, isolated): the base check —
  behind → merge → current → moved, the ref files as git leaves them, 22 conflicting files, a blobless clone and a full
  clone that fetched with `--filter` (no fetch: the object count unchanged), the surface parity and the parity with
  dev-guardian's `--diff-base`. `09-evidence-guardian.js` (both suites): the deferral blocker and its warnings, the
  personal-data label in every language, the split on the base after a merge (`--no-ff`, a fast-forward, the feature's
  own branch, full ref names), with a fake dev-guardian 3.21; the mcp one also the failed gate's hint by dev-guardian
  version and `--fail-on`.
- `mcp/tests/09-evidence-review.js` (new): the ledger line read at the tick and stored on its run, the first-pass totals
  and median. `mcp/tests/12-lifecycle-reverts.js` (new, a fake git: the finishes a revert took away, counted once and
  marked when finished again, the tracked denominator, the bounds, a shallow clone, the git calls as counts) and
  `cli/tests/12-lifecycle-reverts.js` (new, real git, isolated).
- `cli/tests/09-evidence-done-run-posix.js` (new): `done --run` under `--shell bash` on Windows and `/bin/sh` on Linux —
  a line the shell cannot parse is refused (`sh-parse`) with nothing recorded; a real red, a real redirect, a must-pass
  task's parse error and the placeholder followed by more words keep 1.44's answer. `09-evidence.js`: the execution gates
  before the placeholder and vacuous-run refusals. `17-docs-shipped-texts.js`: the "never an exclusion of the spec's
  language" guard gains a static half over every `.js` of `mcp/lib/i18n/` (text behind a message's 5th or later argument
  is read now).
- `node mcp/test.js` 3513 assertions (was 3407), `node cli/test-cli.js` 768 (was 746).

## [1.44.0] — 2026-12-02

The follow-up round, shared with dev-guardian 3.20.0: the code-language convention reaches names and the text users see,
the garden and the verify surfaces no longer print a line that cannot run or that a placeholder turns into a pass, and two
engine leftovers of 1.43 are closed. A glossary's word is named in the code's language and a UI label follows the
product's; a later ask from you is recorded in `tech.md` and wins over the line. `done` takes an active task before a
turned-off track's, and a reported command made only of placeholders is refused. `spec_clarify` reads HTML comments as the
gate does, and `spec_templates` tells T-IDs apart by their digits. No new tool, command, hook, operation or dependency; the
MCP tool list is unchanged (44,839 of 45,000 characters), SKILL.md +12 bytes (15,332 of 15,360).

### Upgrading from 1.43.x
- **A reported command made only of placeholders is refused.** `spec_complete_task {evidence: {command, exitCode}}` and
  `done <feature> <n> --cmd "…" --exit N` refuse a command that has no letter or digit outside its `<…>` slots, whatever
  the exit code — `<the command you ran>`, `"<x>"`, `<a> && <b>`, `…`, `...`, `:` — with `evidence.placeholderCmd`, and
  nothing is recorded. Before, `--cmd "<the command you ran>" --exit 0` (the line next_action prints, with only the exit
  code filled in) cleared a failed manual walkthrough, and the task read as verified. A letter or a digit in any script
  makes a command (`sort <in.txt`, `测试`, `./123`, `./١٢٣`, `npm test -- <file>`), and `done --run` is never refused by
  this rule: its command is the `_Verify:_` that ran. The refusal names the way out that fits the task — its
  `done <feature> <n> --run` line when its `_Verify:_` names a command; when it names none (no marker, a `[manual: …]`),
  the script's interpreter or the command written first (a plan change) —, never a `--run` line for a task with no
  command to run (a gated task's line meets its gate: a stated limit, Fixed below). A script whose name is only emoji or
  punctuation (`./🚀`): report it with its interpreter (`sh ./🚀`), or run it with `done --run`.
- **`done <feature> <n>` takes an active task first.** When a turned-off track's open task and an active task share a
  number, `spec_complete_task`, `spec_task_brief {number}`, `done --run` and the implementer's stop gate now resolve to the
  active one, the task next_action names. They took the first open copy (1.43's stated limit), which ran and ticked the
  turned-off track's task, or refused every time when that task had no `_Verify:_`. Two active copies still resolve to the
  first open one, and an active copy that is done wins over a turned-off open one (`alreadyDone`). doctor's
  `duplicate-tasks` says so: "complete/brief take an active task's copy (its first open one, else its first), a turned-off
  track's only when no active task carries the number".
- **The garden's `unverified` item marks a task whose `_Verify:_` names no command:** its entry in `tasks` carries
  `runnable: false` (a number no other task shares), and the item's command is the run you record by hand,
  `done <feature> <n> --cmd "<the command you ran>" --exit <its exit code>` — the line next_action prints — where it was
  `done <feature> <n> --run`, which refused. Additive: every other key is unchanged.
- **spec_clarify may ask about a different set of TBDs:** its TBD question now reads HTML comments the way the gate does
  (Fixed, below). You may get a question you did not get before: a TBD below a `<!--` written inside a code span or a
  fenced example, or below a `<!--` whose only `-->` sits in a later code block. You may lose one, accepted by design —
  spec_clarify only advises (no approval gate, finish blocker or next_action step reads it), and the gate already reads
  these shapes so:
  - a TBD glued to a word across a comment (`x<!-- c -->TBD`, `TBD<!-- c -->s`) reads as rendered ("xTBD") and is no
    longer asked;
  - neither is a TBD after an HTML5 short comment `<!-->` / `<!--->` that follows a `<!--` written as text (in a code
    span or an example): the gate reads a comment opening there.

  None of the 23,984 .md files on the round's machine has either form.
- **The task brief's glossary part says more:** when the task uses a glossary term, its intro adds that in comments and
  new names each term takes the code's language, and in text users see the product's language (Changed, below). Nothing
  is refused and no approval is flagged.

### Changed
- **Names from the glossary follow the code's language.** A Portuguese glossary's *Fatura* is `invoice` in English code
  and `fatura` in Portuguese code; a proper name (*Multibanco*, *Pix*) keeps its own. The task brief's glossary intro says
  so in EN / PT / ES (pt-BR derived): "…; in comments and new names, each takes the code's language (tech.md's
  `_Code language:_`, else what the code or a written rule uses, else English); in text users see, the product's
  language". So does every other naming line: spec-implementer's self-review, spec-simplifier's renames, spec-reviewer's
  simplify check, `code-reuse-and-quality.md` → Naming (its "One word per concept" too: a concept's one name in the code is
  in the code's language) and its checklist, and `steering-templates.md`'s glossary line. With no code language recorded,
  spec-implementer and spec-simplifier fall back to "what the code or a written rule uses, else English" (was "the code
  around them"), as the brief and next_action say.
- **Text users see follows the product's language.** A UI label keeps the glossary's words as defined only when the
  product speaks the glossary's language (a Portuguese glossary in an English product: "Issue invoice", never "Emitir
  fatura"). The brief's glossary intro says it, and so do the rule files: AGENTS.md, GEMINI.md, Copilot, Cursor, Windsurf
  and `/spec-tour` end the code-language sentence with "; text users see follows the product.". AGENTS.md pays for it
  inside its Language block: the prose list "(EN, PT-PT, PT-BR, ES)" is gone, and the `--lang en|pt|pt-BR|es` list
  beside it still names all four.
- **A later ask from you wins over the recorded line.** SKILL.md § Language: "Code comments and names follow what the user
  asks (record it in `tech.md`'s `_Code language:_`), else the code's own, else English — whatever the spec's language;
  text users see follows the product." `steering-templates.md` → Precedence: change the line first, so every brief, the
  simplifier and the reviewer follow it; a scoped exception is free text (`English; billing/ comments Portuguese`). If
  `tech.md` has `inclusion: always` front matter, editing it flags `steering-changed-since-approval` on the active
  features — a warning, as any steering amendment. Stated limit: in another tool, a later ask lasts beyond the session only
  if that tool's agent records it in tech.md (the rule files carry no later-ask clause).
- **A second `_Code language:_` line is ignored** (a stated limit): only the first line with a value is read, and nothing
  warns. To change the recorded language, change the line (`steering-templates.md` → Precedence).
- SKILL.md § Language no longer says "(`langHint`)" (spec_classify's result and description still name the field, and so
  do phase-guide.md and tooling-reference.md). `subagent-execution.md` → The simplification pass links the inline method
  (`code-reuse-and-quality.md` → The simplification pass); tooling-reference.md's `spec_complete_task` row names the
  placeholder refusal.

### Compatibility
- **dev-guardian 3.20.0** needs no dev-spec change: `/spec-finish` relays its new coverage notes as it relays every one,
  never as a blocker (`note (not gating): <step>: …` — among them the files an index flag, assume-unchanged, skip-worktree
  or `core.ignoreStat`, hides from a step past the first 500 it reads, and the re-encoded files its secrets pass could
  not read from the working tree, over its size bounds or not on disk), its new gaps as gaps, and a key its secrets pass
  now reads in a file git stores re-encoded as a finding of its gate like any other; every dev-guardian name dev-spec
  cites is unchanged. Two of finish's texts now say more about them (Fixed, below): the fix hint names rotation, and the
  exit-2 line a step that could not read every change.

### Fixed
- **The garden named a command that could never run** for a ticked task whose `_Verify:_` names no command (a manual
  check) while the feature was mid-execution: `done <feature> <n> --run` refused with "no runnable _Verify:_". It now
  prints the run made by hand, the line next_action prints, and the CLI report lists such tasks under "ticked tasks whose
  _Verify:_ names no command: … write each one's command first, or record the run you made". The group of the task the
  command names comes first.
- **The printed "record the run you made" line could be half-filled into a pass** (Upgrading, above): a placeholder
  command is refused on both surfaces, and so is a placeholder red run of an `_Expect: fail_` task whose `_Verify:_` names
  no command. Still stated limits: a real-looking command that never ran is still recorded; a placeholder summary
  (`--evidence "<…>"`) is not refused, because "✓" is a real attestation; a reported redirect-wrapped command whose only
  word sits between a leading `<` and a `>` with nothing after it (`<in.txt sort >&-`) reads as a placeholder and is
  refused, like `./🚀` (0 of 3,367 real commands); and the refusal answers before the task's own gate, so a gated task (a
  bugfix's fix task before bug.md's Root Cause, a task the +port fence holds) is still offered its
  `done <feature> <n> --run` line — run as printed, that gate refuses it and names what to do first, and nothing is
  recorded either way.
- **+port: a held anchor whose number another task shares looped.** next_action, `spec_next_task`, the default task brief
  and the tick's note told you to run `done <feature> <n> --run` (1.43's stated limit): that line reaches the other open
  copy, which the fence holds, and the refusal named the same line. All four now name the renumbering (renumber the tasks
  so each number is unique, `/spec <feature> tasks`, approve the tasks again, then record the anchor's run), and so does
  the fence's refusal (`gates.portHeldShared`) for every task the anchor holds — each saying how many tasks carry the
  number ("3 tasks are numbered 1"). A copy in a turned-off track counts, as doctor's `duplicate-tasks` reads it. Still a
  stated limit: for a number two tasks share, the tick's own notes, `spec_impact --reopen`'s and undo's print
  `done <feature> <n> --run`; each leads, in one call, to a surface that names the renumbering, so nothing loops.
- **`done` ran and ticked a turned-off track's task** that shared its number with the active task next_action named
  (Upgrading, above). The implementer's stop gate reads the same task.
- **The prune line named every ready feature twice.** Its label now carries the count ("7 +tdd feature(s) ready for the
  pruning pass"); the commands and "N more: <features>" name each feature once. On a 69-feature project the line went from
  4,417 to 2,373 characters.
- **spec_clarify's TBD question reads HTML comments as the gate does.** A `<!--` written inside a code span ("Write
  `` `<!--` `` to open a comment"), one inside a fenced html example, or one whose only `-->` sits inside a later code
  block no longer hides the TBDs below it from the question; the gate already read those lines as prose. A TBD inside
  fenced code is still asked, and a CRLF file keeps its line numbers.
- **spec_templates' `phantom-test` check tells T-IDs apart by their digits**, as trace_check does (1.43's stated limit): a
  tasks template making green `T-9007199254740993` beside a test plan that defines only `T-9007199254740992` now gets the
  warning — the check read both as one number. `T-007` and `T-07` are still one test. Still by number (a stated limit):
  the next T-ID / `US-1.AC-n` a project template or a track pack hands out, which only matters past 2^53.
- **`dev-spec rules agents` printed more than 16 KiB from a long install path** — a plugin install under a custom
  `CLAUDE_CONFIG_DIR` is about 102 characters long. It fits 16 KiB (half of Codex's 32 KiB AGENTS.md default: the rest is
  your own instructions) up to a 110-character clone path, 16,346 bytes there: AGENTS.md's Close bullet no longer cites
  `code-reuse-and-quality.md` — `subagent-execution.md`, which it cites, links it.
- **finish's hint for a blocking secret named only the accept route** — an entry in `.gitleaksignore` (the git-crypt
  case) — and no rotation. It now says first that a secret a commit holds is fixed by rotating it (dev-guardian's finding
  says so): deleting it from the file leaves it in the history. `.gitleaksignore` stays the route for a plain-text secret
  the repository keeps on purpose, such as a file git-crypt decrypts in the working tree; a key dev-guardian 3.20 reads in
  a file git stores re-encoded is no such file, since its history decodes back to the key. `verification.md` says the
  same. EN / PT / ES.
- **An incomplete scan read as a scanner that did not run.** The exit-2 line now reads "dev-guardian could not run every
  scanner or read every change (incomplete scan: …)": dev-guardian's test-integrity gaps (a file it could not read, a
  failed flags listing) are a step that ran with a gap, and dev-guardian 3.20 adds two of them. `verification.md`'s exit-2
  gloss says so too. EN / PT / ES.

### Tests
- `mcp/tests/06-gates.js`: spec_clarify on the shapes where the TBD scan was quieter than the gate (asked at their line),
  on the glued and short-comment shapes (not asked: the accepted reading, as a row), on a TBD after a spaced comment and
  one in fenced code (asked), and on a CRLF twin (the same line). `mcp/tests/05-markdown-readers.js`: the 1.43 comment
  differential gains the gate's own comment reader and six shapes (17 in all), each known disagreement pinned by name
  with its stated limit. `mcp/tests/14-templates.js`: `phantom-test` past 2^53 (warned) and `T-007` against `T-07` (none).
- `mcp/tests/15-quality-code-language.js`: the brief's glossary intro in EN / PT / ES / pt-BR projects — the
  English-stable `_Code language:_` named, the scope and the chain, the product half, pt-BR derived.
  `mcp/tests/17-docs-shipped-texts.js`: every shipped block of naming advice names the code's language in the same block,
  never only to negate it, over an exact set of blocks; and the 1.43 "never an exclusion" guard, moved and widened — every
  shipped text (the READMEs and the maintainer notes included), every built-in template the engine writes (the steering
  stubs among them) and every rendered message in the four languages, each message function called with 03-languages'
  four probe arguments, through a grammar that takes the near forms; its coverage is a count (more than 1,000 function
  leaves per language, at most 4 unrendered, named). A stated limit: text behind a message's 5th or later argument is not
  rendered. 46 functions per language take such an argument; 21 in EN and 19 in PT / ES / pt-BR hold text there, 20 / 18
  of them already in 1.43. The one new 1.44 text among them, the +port held anchor's renumbering note, has a row of its
  own in every language. `17-docs.js` pins the new SKILL.md, tour, rule-file and Precedence sentences, and
  `verification.md`'s secret routes and exit-2 gloss; `cli/tests/02-surfaces-parity.js` computes `rules agents` at a
  110-character clone path.
- `mcp/tests/12-lifecycle-garden.js`: the by-hand command and `runnable: false` (unique numbers only; over every garden of
  the file, as a property), the held-shared anchors in the command differential, the prune label's count in every
  language. `06-gates-port-order.js`: a held anchor whose number is shared (three copies too) on all four surfaces and at
  the fence. `09-evidence.js`: the placeholder refusal (over MCP too), its red shape, the way out per task, the
  namesakes in other scripts (`测试`, `./١٢٣`, `./Ⅻ`) and `done --run`'s exemption. `08-tasks.js`: the active-first
  resolver, with a 36-variant differential and a +sec fixture for each caller. CLI rows for the refusal and the
  active-first `done --run`.
- `mcp/tests/09-evidence-guardian.js`: the fix hint's two secret routes and the incomplete scan's line, in EN / PT / ES /
  pt-BR; the CLI rows follow.
- `15-quality-design-system-read-ahead.js`: the read-ahead stall row pins the pool's wait on `AHEAD_STALL_MS` in the
  source, anchored, not only the constant (on Windows a 1,790 ms wait survived the 0.9 floor on 12 of 24 takes).
  `cli/tests/09-evidence-run-friction.js`: the `--timeout 1` row asserts that the refused check, whichever it is, is never
  timed and that every check run before it is (under load it had failed when `quick` itself was refused).
  `cli/tests/16-conventions-runner.js` and `11-claude-code.js`: the runner's sweep (below) as a count, its names checked
  against the status line's own, and the status line's write held to its temp name.
- The test runner (`scripts/test-runner.js`) now removes the status-line cache entries left in the temp folder the suites
  use (`dev-spec-statusline-<16 hex>.json` and their `.<pid>.tmp` twins) once untouched for 2 h. On a maintainer's machine
  that is the OS temp folder, so a real status line's stale entry goes too (an entry is dead 10 s after its render; the
  next render rebuilds it); 7,454 of the 7,471 such files on the round's machine were the suites' own. The CLI itself
  still never prunes them: one file per key, about 600 bytes.
- `node mcp/test.js` 3407 assertions (was 3396), `node cli/test-cli.js` 746 (was 742).

## [1.43.0] — 2026-11-29

The garden round, shared with dev-guardian 3.19.0: one global check of the whole project by priority (`/spec-garden`), the
language of the code's comments and names recorded once per project, and the 1.42 backlog — a spec writer and the gate
read HTML comments the same way, IDs past 2^53 stay apart, the closing commit shows what it left out, the status line's
cache is safe in a shared `/tmp`. The two new things only report: the garden is never a gate, and the code-language ask
refuses nothing. With dev-guardian installed, `/spec-garden` adds its checkup, local by default; its SAST pass and its full
networked checkup are offered, each on your own yes. One new command (user-typed), no new tool, hook or dependency; the
MCP tool list +33 characters (44,839 of 45,000), SKILL.md unchanged in size (15,320 of 15,360).

### Upgrading from 1.42.x
- **The next new feature asks which language the code uses.** While `.specs/steering/tech.md` records no
  `_Code language:_` line, `spec_create` (a new feature of every kind — never a re-run that adds a track), `spec_import`
  and a `spec_init` that created steering return `codeLanguageNote`; the CLI prints it after the feature's own lines
  (`create`, `bugfix`, `spike`, `import` — a dry run too) or after the steering note (`init`). Nothing is refused and no
  approved feature is flagged: a tech.md without front matter is not governed by the approval fingerprints. Record the line
  once (`/spec-adopt code-language` asks and writes it) and the note stops; until then the implementer keeps the code's
  own language, else English.
- **A fresh tech.md has 8 placeholders** (it had 7): the new `_Code language: [e.g. English]_` slot under Conventions,
  which doctor's `steering` warning counts until it is filled. EN's "Language /" line now reads "Programming language /".
- **`spec_doctor` takes `all: true`** (the garden, below). Its tool-level `required` moved into the feature mode:
  `spec_doctor {}` and `{all: false}` still refuse `missing-arguments` [name]; a `name` beside `all: true` is
  `inapplicable-arguments`.
- **`spec_next_action` carries `task`** (the task an `implement` / `verify` step names; a spike's investigate step too),
  **`signOff`** (`missing` | `stale` — the `finished` step's execution sign-off still due; absent when nothing is left),
  **`role`** (a phase signed off per role: the role the PENDING phase's own `/approve` names — the first one missing, or the
  one that signs again when every role signed apart; the finished step's sign-off, a stale one included; a fast-forward's
  is `fastForward.role`, so `role` is absent when only a later phase of the fast-forward is governed) **and, on a `verify`
  step, `runnable: false`** (its task has no runnable `_Verify:_`) **/ `held: true`** (+port's held anchor). All additive;
  every other key unchanged.
- **next_action's verify step, two texts.** A task whose `_Verify:_` names no command now says "write its command first (a
  plan change: `/spec <feature> tasks`), or record the run you made, with its own exit code" and names
  `evidence: {command, exitCode}` / `done <feature> <n> --cmd "<the command you ran>" --exit <its exit code>` — never a
  pre-filled `exitCode: 0` / `--exit 0` (as printed the line refuses: `--exit` must be an integer). And it names the
  renumbering whenever the task's number is shared by another task anywhere in `tasks.md` — a turned-off track's task
  included, as `done` and doctor's `duplicate-tasks` read it: it named `done <feature> <n> --run` when the first copy had a
  failing run of its own, which reaches whichever copy is open, else the first. Stated limits: +port's held anchor whose
  number another task shares still gets `done <feature> <n> --run` from next_action (the garden names the renumbering),
  and `done` itself still resolves a shared number to the first open copy, a turned-off track's included.
- **doctor's `clarifications` check warns where it said "pass — none open".** A `[NEEDS CLARIFICATION]` in a design.md
  that is still a later phase's draft (it holds placeholders — e.g. a +tdd or +api spec-kit import, half imported content
  and half a track's template) is named as a warning now, while the design gate refuses on it as before. A requirements
  phase's doctor still never fails on it (`readyToAdvance` unchanged).
- **A decisions.md hand-edited into an unusual comment shape before 1.43** (a ``` alone inside a closed `<!-- … -->`, or a
  fenced html example holding `<!-- …` before a real comment, with entries after it) reads its later entries as code — as
  clarify, doctor and the gates already did — and the next `spec_decide` may reuse a number there. The fix depends on the
  shape:
  - a ``` alone inside a closed comment — delete that ``` line (moved out of the comment it opens a code block wherever it
    lands);
  - a fenced html example holding `<!-- …` followed by a real comment — delete the lone ``` line an older dev-spec added
    after that comment (the example's own closing ``` stays). A 1.42 engine reads the fixed file as its first entry alone:
    do it once everyone on the project runs 1.43;
  - if 1.43 already decided there, also delete the lone ``` line right before the first `## D-n` heading whose number
    repeats one above it (1.43 added it), then give EACH heading whose number repeats one above it the next free number,
    in order (1.43 wrote those entries; after two decides there are two).

  Then every `## D-n` reads as a heading again (no code block in a Markdown preview) and the next `spec_decide` takes the
  number after the last.
- **23 slash commands:** `/spec-garden` is typed by you — never offered to the model, so the shared listing budget is
  unchanged.

### Added
- **The garden — one global check of everything, by priority:** `spec_doctor {all: true}` · `dev-spec doctor --all` ·
  `/spec-garden`. ONE read-only report of every active feature and of the project:
  - **five tiers** — trust (the record contradicts the files: a roadmap.json or .state.json that can't be read, a tick
    without its run, an approved artifact edited since, a finished feature's drift or stale finish) · blocked (work started
    ahead of its dependency, a dependency cycle, a step whose gate refuses) · next (each feature's next step, the features
    in flight first) · hygiene (each feature's doctor warnings and failures, the project's own checks reported ONCE, what
    `/spec-upgrade` would apply or name) · advice (never a blocker: the +tdd features the pruning pass can run on, a
    track's steering file missing, a `testing-standards.md` naming no pruning pass, no code language recorded while an
    active feature exists, a lesson repeated in two features, dev-guardian's gate and the fast check offered);
  - **each item** with its facts, its stable `code` (19) and the command that acts on it, or the file to edit. A feature's
    next step carries next_action's own command — a test holds each one contained in next_action's recommendation and pins
    the whole line of each step shape its fixtures reach —, four on purpose: filling an artifact → `/spec <feature>
    <phase>`; a refused gate → `/spec-doctor`; +port's held anchor with no runnable `_Verify:_` → `/spec <feature> tasks`
    (the plan change first); a spike → `/spec-spike`. A task with no runnable `_Verify:_` → `done <feature> <n> --cmd "<the
    command you ran>" --exit <its exit code>`, the line next_action prints, which refuses as printed — never a pre-filled
    passing run; a task number two tasks share → the renumbering (`/spec <feature> tasks`), never `done <feature> <n>` for
    that number — only that number: a tick without its run keeps every other task's reason and its `done <feature> <n>
    --run` line beside it; the pruning item → one `/spec-review <feature> prune` line per feature it names (the pass runs
    on the ones you pick; a finished feature is reopened by it), the CLI report printing the first five and naming the
    rest, "N more: <features>"; no code language recorded → `.specs/steering/tech.md` and `/spec-adopt code-language`,
    which asks, records your answer and then offers to review the code already written (an archived-only project gets no
    such item; a tech.md whose only template line left is that slot gives two items — the steering check and this one —
    and `/spec-adopt code-language` clears both);
  - `kinds`: each code's why, once, in the project's language; `doFirst`: the first five outside advice; `guardian`:
    whether dev-guardian is installed, its gate, and its runnable read-only `status --project .` and `dashboard --project .`
    lines;
  - **a bound that says what it hides:** at most 120 items — past it the feature doctor items are cut first, then the next
    steps from the bottom of the list (the features not started first), never a trust, blocked or project item; `more`
    names how many, by code, and the features (`doctor <feature>` / `next-action <feature>` list each);
  - **a report, never a gate:** it approves, ticks, prunes and writes nothing; `doctor --all` exits 0 once printed (1
    without `.specs/`, or when `.specs` is no folder). Cost: the upgrade audit's — about 0.1–0.2 s per active feature on
    real specs (one walk of the test code shared by every feature's doctor, no traceability matrix).
- **`/spec-garden [--quick]`:** the report, then you pick. With dev-guardian installed its checkup joins in, LOCAL by
  default on every path: `health_status` (its last scan, hooks, selftest warnings), its open findings read from its own
  history (`guardian://findings/open`, with `--quick` too — the report names their source, the scans the findings were
  read from, and the age of dev-guardian's newest scan of any kind, and says "dev-guardian: no findings read — <why>" when
  the resource read another folder, or none while a scan exists here) and, unless `--quick`, `scan_secrets` (never
  `verify_live`); without its MCP tools, the result's `guardian.status` line (its CLI's read-only `status`). Two more
  items are OFFERED, each run only on your own yes, never a batch's:
  - **a local SAST pass** (`scan_sast {local_only: true}`) — on a .NET solution / project file it restores and builds the
    project (its MSBuild code, its NuGet feeds), on Go it loads the modules through `go list` (module downloads, a newer Go
    toolchain the go.mod names, the C compiler over cgo files); Semgrep needs project rules or it is skipped; a missing
    Semgrep may pull a Docker image;
  - **dev-guardian's full checkup** (`audit_executive` + `bug_hunt`) — the Semgrep registry, Trivy's database, the package
    registries, and the project's own code: pip-audit's virtualenv, a .NET restore / build, its ESLint.

  Semgrep skipped under `local_only` is a gap to report, never retried with the registry. Outside those two offers the
  command (and `references/workflows.md` → The garden, the protocol it points at) names only dev-guardian's reads that
  make no request — every critical / high finding with its fingerprint (`guardian://findings/by-severity/critical` /
  `…/high`, or the result's `guardian.dashboard` line) — and a finding's fix, `/guardian-fix <fingerprint>`, on a yes (its
  `--verify` re-scan may reach the network and run the project's code — its ESLint, a .NET build, pip-audit's virtualenv:
  said, its own yes). dev-guardian's findings join the tiers (critical / high → trust, medium → hygiene, low / info →
  advice); a report that read none says so, never a clean line. Then you pick — numbers, a tier, the do-first or a batch —
  and each fix goes through its own command and gate: a batch yes never covers an approval, a removal, a pruning or a
  protected test's accept, and never starts dev-guardian's SAST pass or full checkup, its gate (`init --guardian`), the
  pruning pass or `/spec-adopt code-language`'s review / rewrite of the code. Pruning runs only on the features you pick
  (`/spec-review <feature> prune`); the report runs again at the end. `references/workflows.md` → The garden.
- **The code's language, recorded once.** A new line under tech.md's Conventions, `- Code comments and identifiers (text
  users see follows the product's language): _Code language: <value>_` (the label is localized, the marker never). The
  value is free text, quoted verbatim, never parsed (`English`, `comments Portuguese (pt-BR), identifiers English`). Which
  language: what you answer; else the convention the project already has (what its code, or a written rule such as
  CONTRIBUTING or AGENTS.md, uses); else English — whatever the spec's language, which never decides it (Portuguese specs
  over English code: English is proposed; a team whose code is Portuguese records Portuguese). Text users see that is
  written in code follows the product's language (Changed, below).
  - **The ask:** `codeLanguageNote` (EN / PT / ES; pt-BR derived) tells the agent to ask you before filling anything, to
    propose what the code or a written rule already uses, else English, and to record your answer; on code already
    written, to OFFER a review, never start one.
  - **The brief:** `spec_task_brief`'s Global constraints open with `**Code language:** <value> (.specs/steering/tech.md
    L<n>)`: comments and new names follow it whatever the brief's language; text users see follows the product's
    language; an existing name stays. The line is there whatever tech.md's front matter says (`manual`, a `fileMatch` that
    matches nothing); none while nothing is recorded.
  - **The reader** takes the first italic `_Code language: …_` marker on a visible line (outside fences, code spans and
    HTML comments) whose line holds no placeholder as doctor's steering check reads it, so "not recorded" and doctor's
    template warning agree on the same bytes; a bold `**Code language:**` label is not read; the value is cut at 200
    characters; a linked `.specs/steering/` reads as absent (the read gate).
- **`/spec-adopt code-language`** — the existing code against the recorded convention: a report first (the comments off it,
  per file; identifiers apart, with their kind, uses and tests), comments changed only on your yes (a comment a tool or a
  test reads, a license header and commented-out code stay byte-identical), identifiers only on an explicit yes per group,
  through a change of their own (`spec_create {kind: "change"}`), a public contract only with a migration path
  (`references/steering-templates.md` → Code language).

### Changed
- **Text users see that is written in code (UI labels, messages, notifications, i18n strings) is product content:** it
  follows the product's language, never the code convention — said in the stub's label, the note, the brief line,
  SKILL.md, the agents and the reference.
- **SKILL.md § Language** no longer says "mirror the user's language everywhere" (it read as code comments too): the
  conversation, the approvals and the artifacts follow you; code comments and names follow tech.md's `_Code language:_`,
  else the code's own, else English, whatever the spec's language. `/spec-tour` no longer says "Everything in the user's
  language" either.
- **The agents:** spec-implementer's Hard rules (comments and new names follow the marker — none: the code around them,
  else English —, whatever the brief's or the spec's language; an existing name stays), spec-simplifier translates a
  comment off it (a name, never), spec-reviewer counts a comment or new name off it as a Minor smell.
- **The rule files** (AGENTS.md, GEMINI.md, Copilot, Cursor, Windsurf) say code comments and names follow tech.md's
  `_Code language:_`, else the code's own, else English — whatever the spec's language. AGENTS.md's Language block was
  rewritten more compactly to pay for it (+4 bytes in all): `rules agents` still prints within 16 KiB at a 100-character
  clone path (16,366).
- **The spec's language is never an exclusion:** every text that states the rule says "whatever the spec's language" (the
  note in EN / PT / ES, SKILL.md, the implementer, the reference's Precedence, the rule files), so a team whose specs and
  code are both Portuguese reads its recorded `_Code language: Portuguese_` as allowed, never as "never the spec's".
- The demo project's tech.md records `_Code language: English_`.
- **Doctor checks that read no feature input are marked `project: true`** (roadmap, observed-unguarded, fast-check,
  steering, reference-examples): the garden runs them once, over the project — a project without a feature still reports
  its steering. `spec_doctor <feature>` is unchanged (it still runs them per feature).
- **dev-guardian's gate names the 3.19 remedies:** a blocked finish's hint and the below-the-gate warning name, beside an
  inline reasoned suppression, a `.gitleaksignore` entry for a secret (dev-guardian 3.19 reports a file git-crypt keeps in
  plain text on every scan) and `.guardianignore` for a generated bundle whose copied suppressions it now reads — en / pt /
  es; never `baseline update`.
- **The verifier's refutation reasons have an order** (intended · disproved by a run · silenced on purpose · no rule says
  so · nitpick · pre-existing · not in the diff) and it names the FIRST that applies: the same facts give one label, so a
  finding is filed as a residue, or dropped, the same way every time. `/spec-review branch`'s inline path names the order.

### Fixed
- **A spec writer and the gate read HTML comments the same way** on the shapes the round's differential holds.
  `appendSpecText` (every spec writer's append — spec_decide, spec_add_track, the importers), decisions.md's reader and
  `_Affects:_`'s design headings now read comments as clarify, doctor and the gates do (one comment reader): a spec-kit
  plan.md ending in `<!--` / ``` / `-->` no longer hides the imported quickstart question (and +tdd's track blocks) inside
  an open code block — doctor said none open and the design gate passed; a fenced html example holding `<!-- begin` before
  a real comment no longer gets a stray closing fence. Still stated limits: a design or plan ending in an UNCLOSED `<!--`
  before an appended block that holds its own comment, and (older than 1.43, unchanged) a comment opened after text on its
  line and closed right before a fence marker (`See the example <!-- old` / `-->```js`) — the gate reads the two lines as
  one, the append's fence pass does not, so an appended question there is still hidden.
- **doctor's clarifications check no longer says "pass — none open" while the design gate refuses** on a later-phase
  design.md's question (+tdd / +api imports): it warns, naming design.md.
- **The MCP server's instructions** (what every MCP client reads at connect) say "spec_doctor (fix what its next gate
  refuses)", as the shipped texts do.
- **Closing a feature (`/spec-finish`, references/subagent-execution.md → Closing):** the retro and catalog offers
  (`/spec-report metrics <feature> --write`, `/spec-report catalog --write`) come before the closing commit, which takes
  their files — offered after the merge, retro.md and SPECS.md were left uncommitted on the base. After the named
  `git add`, `git status --porcelain`'s remaining unstaged lines (a fix made during the finish, a file you wrote) are shown
  to you, and you decide to add them or leave them — a finish-time fix in a file the branch never touched no longer stays
  out of the merge silently; nothing is added without you. An untracked file the project does not ignore is asked about at
  each close until it is ignored or committed.
- **`/approve --through`** says to fix what each gate up to that phase refuses (`nextGate` is only the first).
- **T-IDs, AC IDs and EC / NFR / SC IDs past 2^53** are told apart by their digits in trace_check, doctor's traceability and
  `ac-uniqueness`, the task brief and spec_append_tasks: a 16-digit T-ID's brief quoted a neighbour's design section, and
  trace counted two planned tests as one; a 22-digit story tag was written `[US1.2345678901234568e+22]` by
  spec_append_tasks. Still by number (a stated limit): spec_templates' `phantom-test` check and the next T-ID / AC
  numbering of a project template or a track pack.
- **The status line's cache in a shared temp folder** (a Linux `/tmp`): written exclusive (`wx`) with mode 0600, and read
  only when it is a regular file this account owns — a link or a FIFO planted at its name, or another account's entry, is a
  miss (it overwrote a link's target and served a planted line, escape codes included).

### Tests
- `mcp/tests/12-lifecycle-garden.js` and `cli/tests/12-lifecycle-garden.js` (new): the garden's order, tiers, bound and
  `more`, its read-only tree, the CLI report; one walk of the test code for every feature's doctor (a count); the
  `project` field held both ways over a throwing Proxy, and doctor, next_action and an approval's dry run unchanged with it
  deleted; every step code the engine assigns has its tier; the command differential plus the exact command line of each
  step shape; the printed record-a-run line run verbatim refuses and records nothing (the garden and next_action); a
  repeated task number — anywhere in `tasks.md`, a turned-off track's task included — names the renumbering for that
  number alone, every other task keeping its reason and its `done` line; the prune line's bound (five, then "N more" in
  EN / PT / ES); the `code-language` item (none with no feature or archived ones only, the stub's slot is no answer, none
  once recorded, never in `doFirst`). A contract row holds the dev-guardian names `/spec-garden` calls, and a prose guard
  denies the spellings it lists of the other dev-guardian commands, skill names, CLI subcommands, tools, `--pr` /
  `--apply` / `verify_live` and resources — in any case, hyphenated, a bare `guardian-<x>` skill name, a quoted
  subcommand — outside the offered sentences, over the command AND `references/workflows.md` → The garden, and over the
  `/spec-garden` rows of workflows.md and tooling-reference.md (a prose guard holds names, not meaning).
- `mcp/tests/15-quality-code-language.js` (new, 12 rows — each fails on 1.42.0): the stub in four languages, the note's
  rules (init / create of every kind / import / re-runs), the reader's edges, the brief line in EN / PT / ES (a blank line
  after it) and under `manual` / `fileMatch`, the read gate, a differential against doctor's steering reading on the same
  bytes (every value shape, the four stub slots, a ``` inside a closed HTML comment), the pt-BR twins of the note and the
  garden's why, and a cross-chain row (a PT project: create's note, a brief without the line, the garden's item — all three
  change once `_Code language: English_` is recorded). `17-docs.js` +6 prose rows (no shipped text or message states the
  spec's language as an exclusion; no command file sweeps the user's language over everything);
  `cli/tests/15-quality-steering.js`: `import` prints the note (a dry run too, `--json` carries it), none once recorded.
- A spec writer's append against the four readers of what it writes (05-markdown-readers.js: 11 base shapes), the IDs past
  2^53 in every reader that keys them, the status line's cache rows (a link, a FIFO, another account's entry — POSIX ones in
  the Linux containers).
- The "read gate cost (counts)" row no longer flakes under load: the cross-feature criteria cache's racy window is a knob
  the row keeps cold (`XAC_OPTS.racyMs`), with an aged twin that fails without it on every run.
- `node mcp/test.js` 3396 assertions (was 3339), `node cli/test-cli.js` 742 (was 737).

## [1.42.0] — 2026-11-27

The "everything" round, shared with dev-guardian 3.18.0: the 1.41 / 1.42 backlog, what github/spec-kit and other
spec-driven workflows do better, and a sweep for speed, wording and robustness. A spec-kit import now keeps its functional
requirements traceable; the task surfaces say when the plan is not approved yet; a feature closes in one order and files
the open findings it ships with; the hooks stay fast on large projects; and the plugin's agents record what they cost.

### Upgrading from 1.41.x
- **A spec-kit import's tasks approval can now wait.** The FR-xxx no acceptance scenario covers become the EARS criteria of
  one more story, "Functional Requirements", and trace stays `gaps-found` until a task cites each of them — the import's
  own former advice, now checked. A feature imported before 1.42 is unchanged.
- **Task surfaces carry `planApproved: false` while the tasks approval is missing** (`spec_next_task`, `spec_task_brief`,
  `spec_status`, with a `planNote`; the CLI prints it on a ⚠ line, `brief` on stderr), and `spec_complete_task` marks a
  tick made before it (`beforeApproval`). Nothing is refused; an approved plan's results are unchanged; a bugfix's
  investigation tasks (they write only bug.md) are exempt.
- **hooks.json has 10 commands:** the observe hook's background SubagentStop entry comes second, after the stop gate's.
  Restart Claude Code after the update so it loads.

### Added
- **spec-kit import (Spec Kit 1.4's layout):**
  - the FRs no scenario covers (neither cites nor holds its words) become one story's EARS criteria, each ending `(FR-n)`
    (the original kept in a comment), numbered past every story number the source names; a warning lists FR → AC;
  - a task's `_Requirements: FR-n_` resolves to the criteria that hold that FR; on every importer (Kiro, OpenSpec, BMAD,
    plan, ExecPlan, fluidplan) an `FR-n` that resolves to no criterion is reported "matches no imported criterion — kept
    as written" (it passed silently and covered nothing);
  - Spec Kit's `/converge` tasks (`… per <ref> (missing | partial | contradicts)`) get `_Requirements:_`; `unrequested`
    and unknown gap types claim nothing;
  - `quickstart.md` becomes the feature's `quickstart.md` (trace reads SC coverage there), and each open
    `[NEEDS CLARIFICATION]` in it is one line of design.md ("Open questions in quickstart.md"), so the design approval
    waits for it — also when plan.md or a design document ends inside an unclosed code block;
  - a plan.md Technical Context value that opens with a bare `NEEDS CLARIFICATION` becomes
    `[NEEDS CLARIFICATION: <field>]`, which the design gate counts, unless a letter or a digit follows it (read as prose);
  - `--timestamp` folders (`YYYYMMDD-HHMMSS-<name>`) name the feature `<name>`; an import pointed at `specs/` itself says
    to import one feature folder; what a folder holds beyond what the import reads (`checklists/`, notes, deeper
    contract folders) is named in the "not imported" warning, and every importer's list shows 50 names, then "+N more".
- **The plugin's agents record what they cost (Claude Code).** When spec-implementer, spec-reviewer, spec-critic,
  spec-simplifier, spec-ui-reviewer or spec-verifier finishes, a background hook reads that agent's own transcript and
  appends one line of counts — assistant turns, tool calls, tokens (in, out, cache read, cache write) and the model — to
  the git-ignored `.specs/.execution/agents.jsonl`; `spec_metrics` (the project) adds them up per agent under `agents`,
  and `dev-spec metrics` prints them. Never a transcript's text, never the parent session's transcript; a transcript past
  32 MB is counted up to there and marked partial.
- **The closing files what ships open.** Subagent execution and `/spec-finish` file the open findings a feature ships with
  — a problem already there before the task, a finding parked as real, an unconfirmed finding or an out-of-task class the
  final review let ship — as one `residue-<feature>` backlog entry before the merge, instead of letting them vanish with
  `.execution/`. A verifier refutation is a residue only when refuted as pre-existing or not in the diff and found at HEAD
  (`refuted (NN, <why>, real at HEAD)`, the same line in `/spec-review branch`); closing a kept branch again files only
  the residues recorded after the last filing.
- `dev-spec` with no command prints a short overview (the first steps, every command, where the whole help is); `help`,
  `--help` and `-h` still print the full reference. A mistyped command names the closest one
  (`unknown command 'nxt' — did you mean 'next'?`, `didYouMean` in `--json`); nothing runs.
- doctor's headline ends with the next approval's own checks — `next gate <phase>: checks pass`, `fails (<ids>)`,
  `nothing to approve yet`, or that the gate's file cannot be read (`nextGate.unreadable`) — and the skill, the commands,
  the references and every rule file say to fix what that gate refuses rather than wait on `readyToAdvance` (which also
  counts later phases' checks); /spec-tour, /spec-bugfix and bugfix.md, which ask for several approvals at once, say to
  fix what each gate up to tasks refuses.
- `/spec` with no argument lists the features in flight (or resumes the only one); `list` / `status` on an empty project
  print the next step (classify → init → create), and keep the `init` step while a core steering file is missing — with no
  feature yet, `spec_status {}` names them (`steeringMissing`). `spec_init`'s result gains `activeFeatures`, and its
  steering note comes only when it created steering files.
- `spec_scan {designSystem: true}` / `dev-spec design-system` count the outline removals a focus style elsewhere excused
  (`excused`), with one CLI line asking to check those elements — report only, the verdict unchanged.
- `/spec-bugfix`: instrumentation added while tracing the root cause is tagged `DEBUG-<slug>`, and its removal is checked
  before the fix's run with `git grep -n --untracked -E 'DEBUG-<slug>([^[:alnum:]_-]|$)' -- ':(exclude,glob)**/.specs/**'`
  (new files too; every folder named `.specs` is left out, so bug.md's quoted evidence is no hit, and so is another
  bugfix's longer tag; also in a monorepo subproject).
- The task reviewer gets the duplicate detector's output for its task, in a file beside the review package, and never
  reads a capped result (`truncated` / `partial`) as "no duplicates"; a defect that comes back at another place during a
  task's fix rounds is fixed as a class across the task's files.
- `/spec-finish`'s finish batch offers a check (a test, or a lint rule as a project check) where code can show a lesson's
  rule, and files a `check-<topic>` backlog item when the shape still occurs.
- The spec critic flags an acceptance criterion that names an internal choice nobody would notice swapped (Minor), asks
  for each constitution principle in the design's Constitution Check, flags a task whose only proof is a project check
  (unless the criterion is that check's result), and ACs that repeat each other within the feature.

### Changed
- **A feature closes in one order:** the finish, the execution sign-off, the review loop's residues, then a commit of what
  the run and the closing wrote, then the switch and the merge. The commit first lists what is already staged
  (`git diff --cached --name-only`): a file staged before the closing would go into it, so you decide whether to unstage
  it (`git restore --staged <file>`) or commit it too. It then adds the feature's folder, `roadmap.json`, the generated
  roadmap files and, when the run wrote them, the design-system registry, an amended steering file, the
  `.specs/guardian.cjs` launcher `finish --run` refreshed and the lines the engine added to `.specs/.gitignore` (a path
  git ignores stays out). A file the run wrote is added whole, so an edit of yours in it is committed with it; an unstaged
  or untracked change of yours is not added, and git carries it across the switch. `/spec-finish`'s merge step names the
  branch to merge and no longer contradicts itself about fast-forwards.
- The task brief lists a steering file once when two active tracks name it (+saas and +obs: observability.md).
- A bugfix task that names a file it changes (`_Implements:_`) is no investigation task: it gets the plan note before the
  tasks approval; ticking an investigation task carries the note of the next task it serves.
- A refused approval offers `force` only when the user explicitly accepts the failing checks, and names the CLI doctor
  command; trace_check / doctor's `justifiedTestGaps` warning no longer suggests forcing the test-plan approval (a forced
  approval never cleared the gap) — add a test row, or `/spec-change` the criterion.
- An xs change's next step gives the CLI line for approving its plan.
- The MCP server's instructions state the approval loop (fill, spec_doctor, spec_approve on the user's explicit yes) and
  name only existing prompts; spec_next_task's description says it picks by section, then by number; spec_doctor's
  describes what the next gate's checks refuse.
- +port is in every list of the built-in tracks; SKILL.md says quickstart.md and checklist.md come with design.md (not with
  a change or a bugfix); the READMEs name the UI reviewer among the agents that start without your CLAUDE.md;
  llms-install.md's rule-file step is no longer optional.
- A project whose `.specs/` folder is a link (specs kept elsewhere) now uses its `.specs/templates/` overrides and its
  track packs, and `templates init` / `tracks init` write their starters there (the overrides were silently ignored and
  both commands refused). A link below `.specs/` is still never read nor written through; the refusal is the write gate's
  own localized message.
- The task reviewer reads a long review package in parts to its end, never through the shell; the visual reviewer's prompt
  is 80 bytes shorter per review.

### Performance
- The guard hook reads each feature's files once per project for a whole shell command instead of once per file it
  writes: a multi-file `sed -i` on a large project no longer runs past the hook's timeout (16 files on 200 features:
  ~7 s → ~0.8 s).
- The task scanner keeps up to 1,024 tasks.md texts (4 M characters) instead of 32: projects past 32 features no longer
  re-scan every tasks.md several times per roadmap refresh (40 features: 160 scans → 0 on a warm refresh, a tick 162 → 1).
- The Stop hook answers before it refreshes a stale ROADMAP.md / SPECS.md, and refreshes only when the turn ends there: a
  turn sent back is no longer delayed by the refresh (1.2–2 s at 200 features).
- The status line walks `.specs/` once, not twice, when its cached line is out of date (~50 ms at 40 features, ~200 ms
  at 200).
- The glossary check's built-in template lines come from the pre-generated corpus: 90–100 ms less per language in each
  fresh CLI / MCP process that reaches the glossary check or a critical flow (the corpus file grows ~94 KB).

### Fixed
- The guard, Stop and observe hooks open a roadmap.json, `.state.json` or tasks.md only when it is a regular file (as the
  approval hook since 1.41.1): a special file there no longer leaves a hook waiting, and a linked one is no longer read
  through.
- A spec-kit import with a very large contract, FR line or task line, or many acceptance scenarios citing one FR, could
  take tens of seconds or fail with an internal error; it is linear now. So are the protected-tests reader on a
  `_Verify:_` command with a very long run of punctuation and `templates check` on a template with a very long run of
  blanks.
- The task brief quotes a Reference Examples cell such as "`src/x.ts`, the handler" as written (no stray backtick).

### Tests
- A check that cannot run on a machine (no git, no PowerShell / zsh / fish, links not creatable) is reported as a skip — a
  `skip - …` line per check and one `# K skipped in F file(s)` line before the total — instead of counting as a pass; each
  machine's totals drop by its own skips. A source guard keeps constant-true `ok(…)` skips out of both suites.
- A second contract with dev-guardian, `metric-bytes.v1.json`: the bytes of a run's output and how each plugin reads them
  (dev-spec-driven reads stdout and stderr apart, each as UTF-8; dev-guardian's `metrics` reads a `2>&1` file), pinned by
  sha256 in both suites. No reading changed.
- Every agent prompt has a byte cap (`AGENT_CAPS` in mcp/tests/17-docs.js): the suite fails when one grows past its cap or
  a new agent has none.
- Cost checks that timed what is a count now count it; `done --run`'s timing rows are containments. The local pre-push gate
  can order its run by the pushing checkout's times (`DEV_SPEC_TEST_TIMES_ROOT`). `npm run test:docker` runs the newest
  default image with the temp folder behind a symlink (`--alias-tmp`: every image); seven `review-seat` plugin eval cases
  measure the task reviewer and the verifier.
- `node mcp/test.js` 3339 assertions (was 3225), `node cli/test-cli.js` 737 (was 723).

## [1.41.2] — 2026-11-27

dev-guardian's scan of the plugin now reads every one of its JavaScript files in full.

### Fixed
- **Semgrep parsed three engine files only in part** (`trace.js`, `scaffold.js`, `import/fluidplan.js`): a regular-expression
  literal holding `<!--` or `-->` reads, to its JavaScript parser, as an Annex B HTML-like comment, so nothing after it was
  scanned and the plugin's own dev-guardian scan stayed partial. All 23 such literals (10 engine files) now write the two
  hyphens as `-{2}` — each matches exactly what it matched, checked against the original on random texts — and CLAUDE.md
  says why. No behaviour change.

### Tests
- `node mcp/test.js` 3225 assertions (was 3225), `node cli/test-cli.js` 723 (was 723).

## [1.41.1] — 2026-11-27

A security patch from a full triage of dev-guardian 3.17's scan of this repository (629 findings: 600 false positives,
29 real, each settled against the code). The approval guard can no longer be run out of time, and nothing below `.specs/` is
read through a link. Nothing 1.41.0 passed on a project without links is refused, and ordinary commands answer as before.

### Fixed
- **The approval guard never lets a call through by running out of time.** Claude Code lets a tool call through when a
  PreToolUse hook passes its timeout, so a command that was slow for the guard to read went unguarded, even at `deny`. The
  approval hook now decides in a worker thread with a heap limit; with no decision by its deadline (6 s, under the hook's
  10 s timeout), or a worker that fails, runs out of memory or exits without an answer, the hook asks you. A call that
  cannot be an approval is decided in the hook itself and starts no worker; on an idle machine a call that may be one
  takes no measurable extra time. A tool payload over 64 M characters is not read: the hook asks. A command built to be
  slow for the guard's readers can still make it ask at the deadline instead of refuse — never silent, never past the timeout;
  you refuse at the prompt.
- **The readers that ran it out of time are fast again.** Globs in a command are matched by one matcher that builds no
  regular expression from them (it answers exactly what the old check answered), and what the guard tracks while it reads
  a command — a variable's value, the `cd` folder, a `sh -c` script with its arguments — is bounded: past 65,536 characters
  for one text, or 2,097,152 for all the path readings together, a command that names dev-spec or `.specs/` is refused at
  `deny` as a command too long to read already was (the reason says which limit). Monorepo build loops, `FLAGS="$FLAGS …"`
  appends, `cd pkg && … && cd ..` chains, CI scripts and long PowerShell scripts stay well under both.
- **The approval hook never opens a file that is not a regular file** (a FIFO or a device named `roadmap.json` /
  `ROADMAP.md`): it reads as a missing one, and the hook asks when that project holds features. So does a file whose type
  cannot be read (on Windows, a Linux FIFO under a WSL path) — it is never opened. Such a file made by a script where the
  guard does not look is listed among the guards' known limits.
- **Nothing below `.specs/` is read through a link.** Writes there have been refused since 1.24 when a folder or file on the
  way is a symbolic link or junction; reads still followed one, so a linked feature folder, `steering/` or spec file could
  have text from outside the project copied into next_task, the task brief, trace_check, the catalog, retro.md or a merge
  summary. Every read now goes through the write gate's own rule, and what lies behind a link — or an entry that is neither a
  file nor a folder — reads as absent. `.specs/` itself may still be a link.
- **Both gates stand on the project's own `.specs/`**, never on the nearest folder that merely has that name (a link named
  `.specs` deeper inside is refused like any other; a project below a folder called `.specs` has only its own specs checked;
  `.SPECS`, 8.3 and NTFS stream spellings are matched as the file system matches them; each project of a monorepo stands on
  its own). Every tool, command and resource, and the hooks' engine calls, record the project they work in.
- **A linked feature folder is reported as `feature-linked`, never "not found"** — by every reader that takes a feature name,
  `drift`, milestones, dependencies and `backlog add` included. Removing such a folder still removes the link alone, and the
  1.24 refusals and `linked: true` answers are unchanged.
- **Where absence could relax a guard, it fails closed:** a linked `roadmap.json` counts as a deleted one (the approval guard
  asks — engine, hook and MCP server alike —, the stop gate stays on, guard mode takes your default); a linked `.state.json`
  approves nothing; an approved artifact replaced by a link is "changed since approval".
- **Project files are read by their real path:** a protected-tests entry that is no file of the project is never hashed nor
  counted (finish names it); protecting or accepting a test through a junction out of the project is refused
  (`outside-project`); the status line, doctor and the spec-kit / OpenSpec / BMAD importers never read or list through a
  junction that leads out, and the importers' warnings no longer depend on what such a link points at. `ears <file>`, Tab
  completion and the CLI's language never read through a link below `.specs/`.

### Added
- **doctor `specs-links`** (a warn) names each link below `.specs/` that dev-spec now reads as absent — a linked feature
  folder, `steering/`, `_archive/`, a symlinked spec file — so nothing you relied on goes silent. Replace each with a plain
  folder or file.

### Changed
- `cli/run.js`: the inline suppression on the one call that runs a `_Verify:_` or project check now names both rules it covers
  and gives its reason on the line (dev-guardian 3.17 reads `nosemgrep: <id>[, <id>] -- <reason>`). The maintainer notes say
  where `--run`'s trust ends: a project check added, or a `_Verify:_` added or edited, is no guard-down; `done --run` /
  `finish --run` run what roadmap.json and tasks.md hold at that moment, and print each command before running it.

### Performance
- The link check costs at most one `lstat` per spec file read: a listing of `.specs/` already proves each plain folder it names,
  so a project-wide `drift` (the SessionStart check), the feature list, the status line and doctor pay no extra call per feature.

### Tests
- `node mcp/test.js` 3225 assertions (was 3156), `node cli/test-cli.js` 723 (was 719). New: mcp/tests/12-lifecycle-read-gate.js,
  -root.js, -scope.js (+ the CLI twin): every operation, resource, CLI command, hook and the MCP server driven on projects full
  of links under an fs tracer; each guard decision where absence would relax it; the gate's root; the counts.
  mcp/tests/10-guards-hooks-cost.js: the approval hook's deadline paths through the real process, the matcher against the old
  one (random and exhaustive tables), 19 real-shaped legit commands answering as 1.41.0, the hostile shapes as ratios.

## [1.41.0] — 2026-11-26

The gardening round — tending what agents write code in: the guidance they read (each confirmed review finding's cause
recorded as a lesson and folded back into the steering once, at the finish; Reference Examples to copy), the stakes with a
number (METRIC lines a project check prints, compared at every finish; a time budget for the checks themselves) and early
weeding (the tests that no longer earn their place, dev-guardian's own findings below its gate). Nothing 1.40.0 passed is
refused and nothing new blocks (at dev-guardian's default `--fail-on high`) — every new signal is a warning or a report,
and a feature where nothing happened (no lesson, no METRIC line, no budget, no table) sees nothing new; at size m / l the
design gains one section and one doctor warn. Released with dev-guardian 3.17.0, which reads the same METRIC line and
gives suppressions a check of their own (with an older dev-guardian the finish warning below names test-integrity
findings only). No new tool, command, hook or dependency; the MCP tool list +64 characters (44,765 of 45,000), SKILL.md
+93 bytes (15,260 of 15,360).

### Added
- **Lessons — why a confirmed review finding happened.** `spec_decide {kind: "lesson", cause, target}` (CLI
  `dev-spec decide <feature> --kind lesson --cause <code> [--target <path>]`) records it in `decisions.md`: one of five
  causes — `guidance-missing` · `guidance-wrong` · `example-copied` · `tool-friction` · `model-error` — and the file a fix
  changes (a project path; it must exist for `guidance-wrong` / `example-copied`). In subagent execution a fix round asks the
  implementer each finding's cause (its fix report's `### Causes`, never a guess); the controller checks the three a file
  can show before recording one, and a rule the user states at a checkpoint goes straight to steering, no lesson. Every
  later brief of the feature quotes its open lessons (at most 5, 1,200 characters); `spec_finish` lists them (`lessons`
  {open, closed, unread}) in ONE warning, the last, never a blocker, ending with the closing call (`spec_decide` and its
  `decide … --supersedes` CLI line, the title and decision as placeholders); `spec_metrics` counts them by cause, per
  feature and for the project over active AND archived features, with `repeated` — one cause and file in two features or
  more (a file outside `.specs/`); a retro's amendments start from them. `/spec-review feedback` records the cause of each
  confirmed fix too. A lesson, and the decision that only closes lessons, is neither an ADR nor a catalog row.
- **The finish batch — ONE question.** `/spec-finish` asks one question for every warning that needs the user, in this
  order: dev-guardian's, test integrity's, the metrics', the lessons'. Per lesson its amendment, grouped by target — a
  steering line (`constitution.md`, `tech.md` / `structure.md`, a track's file, `ui.md`'s Taste), a Reference Examples row
  naming the good file, a backlog item (`friction-<check>` for a check, else `platform-<topic>`), or, for a target in the
  feature's own folder, a spec change; per metric or finding what the user fixes or accepts. The answers are applied with
  each file edited once, one decision superseding the lessons closes them, and finish runs again. A guidance line ends
  with `<!-- lesson <feature> D-n, <date> -->` (+ ` · dev-guardian: <rule_id>` for a dev-guardian finding) and is not
  proposed when `AGENTS.md`, `CLAUDE.md` or a steering file already holds that key — dev-guardian 3.17's
  `/guardian-improve` writes the same key.
- **Reference Examples.** An optional `## Reference Examples` table in `.specs/steering/structure.md` — Pattern · Copy ·
  Applies to (PT `Exemplos de Referência`, ES `Ejemplos de Referencia`): the files agents copy the shape of. A task's brief
  quotes the rows for its files (an Applies-to glob that matches — a folder needs `/**` —, or the Copy file's own folder;
  at most 6, 1,200 characters; a gone file named, never quoted; one file per Copy cell — two files are two rows: a cell
  naming several paths anyway is quoted as written, never judged; a note after the one path — `path (note)` or
  `path — note` — is no second file, whatever it names: the path is judged, the cell quoted as written; a `,` or `;`
  note makes the cell a list, which is never judged); doctor's project-level `reference-examples` warns when a Copy file
  is gone or rows past the first 30 are not read — never a fail, never an approval check, never an upgrade to-do. The
  steering stub has no such section: a project without the table sees nothing.
- **METRIC lines — numbers that get worse while the tests stay green.** A project check prints
  `METRIC <name>=<number>[ <unit>][ better=lower|higher][ tolerance=<n>[%]]` (`metric-lines/1`, the line dev-guardian
  3.17's `metrics` command reads too); `dev-spec done <feature> <n> --run` and `dev-spec finish <feature> --run` read it
  from a passing run's whole output, stdout and stderr apart, a byte-order mark at a stream's start dropped (1,000
  candidate lines from the end, 20 names — a line past a bound is said; `finish --run` reads each check alone, under the
  CLI's 64 MB cap, so it never reaches the reader's 64 MiB bound; several `_Verify:_` commands of one `done --run` are
  read together and can reach it, and then `metricsDropped` says `readBytes`). Print a name on one stream: dev-guardian
  reads a `2>&1` capture in print order, dev-spec stderr after stdout. The tick prints and stores the readings, never
  judges. `spec_finish` compares each (check, name) with the latest OTHER feature's finish that
  recorded it, archived ones included: `metrics`, each with its verdict (`new` · `within` · `improved` · `regressed` ·
  `unjudged`) and `loosened` for a flipped or dropped `better=`, a raised or dropped tolerance or a changed unit (never
  compared) — ONE warning for a reading worse past its stated tolerance or a loosened line, worded as what it is (the
  number holds every change merged since, not only this feature's), never a blocker; `## Metrics` in the merge summary; a
  ready written finish records the readings (`finished.metrics`) for the next one. No defaults: a reading is judged only
  when the earlier line states both `better=` and `tolerance=`; the current line may only tighten them; values and
  tolerances compare as the exact decimals printed and show as printed (120 → 122.4 at 2 % is `within`); the delta and
  the applied tolerance print as numbers. `spec_metrics` (the project) lists each reading across the finishes
  (`measured`, the last 10). An MCP report carries none — the CLI reads the whole output.
- **Silent Regressions (size m / l).** The m / l design gets `## Silent Regressions` — one row per number (its METRIC name
  in a code span, the check that prints it) or "None — why". Doctor warns `design-silent-regressions` until it is
  answered — never a refusal, and a design approved before 1.41 is not asked; finish warns when no passing check printed a
  readable METRIC line of a name a row declares (a malformed line or one past a reader bound is not read; `metricsUnmeasured`,
  once `finish --run` ran every check); a project design template without the heading gives an m / l feature the built-in
  section at the end, and `templates check` warns `silent-missing` on it.
  Sizes s, xs and none get nothing new.
- **The friction budget (report only).** `_Budget: <check> <duration>_` lines in `.specs/steering/tech.md` (`ms` · `s` ·
  `m` / `min` · `h`; 1 ms – 24 h). `done --run` / `finish --run` (from the spawn to the command's exit) and Claude Code's
  observe hook (the tool's `duration_ms`) time each run of a check made as ONE command into the git-ignored
  `.specs/.execution/timings.jsonl` (this machine's; past 64 KB each check keeps its newest 10 passing runs).
  `spec_metrics` (the project) → `friction`: the median of a check's last 5 passing runs (3 needed) against its budget —
  `over` · `within` · `few-runs` · `no-runs` · `unbudgeted`, unreadable lines in `invalid` (a command in the check's
  place too). While a check is over, `spec_next_action`'s finish step ends with the platform item to propose
  (`dev-spec backlog add "friction-<check>" …`), until the backlog or a feature has that name. Never a gate, a refusal or
  a doctor entry; pick a budget ≥ 2× a quiet run.
- **The Test Value rule and an optional pruning pass (+tdd).** The testing-standards template of NEW +tdd projects (EN /
  PT / ES) says a test earns its place when it guards an AC or a past bug and fails when that behaviour breaks (adding it
  to an existing `testing-standards.md` re-reviews every +tdd feature it governed — add it between features);
  test-patterns.md holds the criteria (`same-path`, `no-kill`), the never-pruned list (a criterion's last planned test
  first) and "remove a test whole". `/spec-review <feature> prune`: the map from `trace_check {matrix, code}` (which
  criteria each test covers; a test of an AC a shipped feature retired is never pruned — it needs a `/spec-change` on its
  feature), the reviewer's prune mode (`same-path` / `no-kill` candidates, then prune · keep · strengthen; a prune names
  what still guards each criterion), probes only on a tracked, clean file restored from a hash-checked copy, each test of a
  pair run alone, no probe — and so no pruning — without a shell; each pruning approved by the user, recorded through
  spec_impact's `retire` and, at guard level tests, `feature protect --accept --reason "pruned: …"` (without guard tests
  the test-plan re-approval is the record dev-guardian's finding is answered with), then the re-approvals (unforced: every
  criterion keeps a planned test). No new tool argument.
- **dev-guardian's own findings below the gate.** finish names the new findings that do not block from dev-guardian's
  test-integrity check (`guardian-test-integrity`: a skip, a deleted test file, fewer assertions) and, with dev-guardian
  3.17, its suppressions check (`guardian-suppressions`: an added `nosemgrep`, `nosec`, `eslint-disable` … with no reason
  that names no rule, or a whole-file one with no reason even when it names its rules; one with a reason is only counted)
  in ONE warning, never a blocker — each labelled by its check (weakened
  test · suppression added), the first 3 by severity, the rest counted, the head naming only the checks they come from (and
  the suppressions check while a `guardian-suppressions: ` note says it left changed files unread); a finding the report
  lists as blocking is never one — and stores them as `finishChecks.guardian.testIntegrity` {count, top, kinds}; 1.40 only
  counted them in "(N new below it)". Both checks read the change since the feature's base, which only `finish --run` hands
  the launcher: a run reported over MCP names none (the MCP run hint says so), nor does a `--compact` report. The
  verdict's line says "the change since <base> checked for weakened tests (and, with dev-guardian 3.17+, added
  suppressions)" — one text, true for every version.

### Changed
- **finish's warnings:** the new ones come in the batch's order — dev-guardian's findings below the gate the last of
  dev-guardian's warnings, then the METRIC warnings, …, the lessons' the very last; every warning 1.40 gave keeps its place.
- `spec_decide`'s `kind` takes `lesson`, with `cause` and `target` (a `cause` / `target` on another kind is refused,
  nothing written); `decisions.md` entries of `_Kind: lesson_` carry `_Cause:_` / `_Target:_` and a **Lesson** / **Lição**
  / **Lección** paragraph, read only inside a lesson (a decision's own `**Lesson:**` paragraph reads as in 1.40).
- The catalog's decisions `count` is the items it lists, its decisions and discoveries (1.40: every entry).
- `dev-spec metrics` with no active feature still prints the project's lessons, friction and measured readings.
- The reviewers: spec-reviewer has a prune mode; a suppression the diff adds with no reason is a question, Important when it
  hides a security scanner (`nosemgrep`, Bandit's `nosec`, `gitleaks:allow`); a diff that loosens a METRIC line is
  Important. spec-implementer never loosens, flips, re-units or drops a METRIC line to pass.
- At a non-default `--fail-on medium` an approved test pruning blocks like any medium finding (dev-guardian reads no
  dev-spec approval; at the default `high` it never blocks).
- The references: verification.md (The friction budget, Metrics that regress silently, dev-guardian's findings below the
  gate, a pruning under dev-guardian's gate), subagent-execution.md (§7b Lessons, The pruning pass), test-patterns.md (Test
  value and pruning), steering-templates.md (friction budgets, Reference Examples), phase-guide.md (Silent Regressions),
  tooling-reference.md; `/spec-report metrics` names the lessons, the friction and the measured readings; the READMEs'
  `spec_decide` row and `/spec-review` modes.

### Fixed
- **The `# nosec` examples name the rule and the reason** — `# nosec <id>  # <reason>` (finish's hint EN / PT / ES,
  AGENTS.md, verification.md): the bare `# nosec` they showed silences every Bandit rule on its line.
- dev-guardian's report text (a finding's rule and file, in the blocker, the merge summary and the warnings) drops the bidi
  controls and the zero-width space (U+200B, U+200E–U+200F, U+202A–U+202E, U+2066–U+2069): a U+202E reordered the line.
  ZWNJ and ZWJ stay — they spell names (Persian, Indic, an emoji sequence). The feature's own files are compared the same
  way, so such a file is still `[this feature]`.
- The gate's `--fail-on` is the LAST one of the first part of the command that has one, as dev-guardian reads it (the
  command cut at `;` / `&&` / `|` / a line break: `cd . && <check> --fail-on medium` reads medium, a later `echo --fail-on
  low` is not read; a quoted one is not read, as in 1.40): 1.40 read the first, so `--fail-on low --fail-on high` said "no
  new finding at or above low".
- finish's hint for a blocked gate says a weakened or deleted test (dev-guardian's test-integrity check) takes no inline
  suppression: restore the test, or the user decides — at `--fail-on medium` an approved pruning blocks by design. It
  offered only the inline suppression.

### Compatibility
- **1.40 garbles a lesson:** an older engine reads `_Kind: lesson_` as a decision, its `_Cause:_` / `_Target:_` lines as
  the Decision text and the `**Lesson:**` paragraph as Context, and exports it — and the decision that closes it — as an
  ADR and a catalog row, closed or not. Update every machine that exports ADRs or the catalog before recording lessons.
- **A 1.40 tick or finish has no metrics:** its runs carry no readings and its finish no `finished.metrics`, so the first
  finish after the project adopts METRIC lines compares nothing (`new`). Git's merge driver of either version keeps the
  later run or finish whole — its readings, or none when that record came from 1.40; it needs no update.
- **Nothing migrates:** no `spec_upgrade` migration; a design approved before 1.41 is not asked for Silent Regressions; an
  existing `testing-standards.md` is left as it is; `timings.jsonl` is git-ignored, each machine's own.
- **dev-guardian:** the suppressions label needs dev-guardian 3.17.0; an older one (3.8+) gives its test-integrity findings
  only, labelled as weakened tests, and nothing else changes.

Designed for this round and cut, each by what it would have cost: a default tolerance (an absent one read as 0 warned on
46 % of unchanged benchmark pairs), METRIC readings over MCP (a summary is the reporter's text; the CLI reads the whole
output), a judgment at the tick (a walk of every feature per tick), the friction budget as a doctor entry or a size rule
(it would warn every feature at every size) and a per-run time in `.state.json` (a per-machine number churning a committed
file), an engine pruning pass with `_Pruned:_` markers (the matrix already holds the candidates; a prune task naming the
deleted file failed trace on 43 % of real test files), a `retired-ac` pruning criterion (pruning a retired AC's last test
needs a gate that honours the user's reasoned approval; the trace rule tried for it took a namesake's or a reused AC ID as
retired), a cause enum in the tool schema (+156 characters of the round's 235), and a slot in the Silent Regressions
scaffold (a placeholder would refuse every fresh m / l design).

**Cost.** A run without a METRIC line costs the reader one `lastIndexOf`; 64 MiB of output with one line reads in ~1× a
bare `lastIndexOf` of it (a split would be 6–9×), and a long coloured line is cleaned only as far as its 512-byte bound.
finish without a reading opens no other feature; with readings it opens each other feature's state once. `spec_metrics`
reads each feature's state and `decisions.md` once — the lessons ride the metrics' one walk. The findings below
dev-guardian's gate make no file-system call; `reference-examples` `lstat`s each Copy path's folders once per engine call
(spec_upgrade over 6 features as over 2), never lists one (the lean doctor skips it once another check warns); the timings
log is read once per engine call (at most 4 × 64 KB).

### Tests
- `node mcp/test.js` 3156 assertions (was 3014), `node cli/test-cli.js` 719 (was 707). New files by area: 09
  `09-evidence-friction.js` / `09-evidence-metrics.js` and their CLI twins `09-evidence-run-friction.js` /
  `09-evidence-run-metrics.js` (real children through `done --run` / `finish --run`), 12 `12-lifecycle-lessons.js`, 15
  `15-quality-reference-examples.js`; W in each suite's `09-evidence-guardian.js`. The METRIC contract is one fixture,
  `mcp/tests/fixtures/metric-lines.v1.json` (36 lines, 5 whole outputs, 21 judge cases — the reader passes all 62), byte
  for byte dev-guardian 3.17.0's, both suites pinning the same sha256. The new cost checks count where the property is a
  count — spec_metrics' one walk (each feature's state and `decisions.md` opened once; a twin without lessons makes the
  same calls), finish's lookup (one more open per other feature, none without a reading), the friction verdict's bytes
  read, W's none —, and time only the METRIC reader's CPU walk, as a ratio against a bare `lastIndexOf`. Each mutation
  list was written before its fixtures: the pruning pass and W 64 of 64, the friction budget 103 of 103, METRIC lines 115
  of 116 (the one left a cost guard, timed with and without it: 16.6 against 39.3 ms on 4 MiB), the lessons and Reference
  Examples 75 of 76 (one equivalent guard deleted), the merge's 6 of 6 (a second lessons walk, the temporary one back, the
  read not handed on, the warning order swapped three ways).

## [1.40.0] — 2026-11-23

The +ui track's fourth round over the code — every item 1.39 cut or left was designed again on fresh measurements, and the
few that held came in: `@custom-media` alias lists as a breakpoint source, more of a deprecated component's imports
counted, an `hsl()` value told from an `oklch()` / `oklab()` one of another colour, and a font size under a variant read as
Tailwind types it. Nothing 1.39.0 passed is refused — this release adds no refusal, no new limit code, marker or doctor
check — and what it judged stays judged but in two places, a colour pair now `near` and a viewport font size a keyword
size silences, where `finish`'s values move too (below). No new tool, command, hook or dependency; the MCP tool list and
SKILL.md are unchanged.

### Added
- **`@custom-media` alias lists give the breakpoints.** When no Tailwind 4 theme and no Sass map gives a width, the width
  edges of the top-level `@custom-media` rules in a stylesheet the scan reads become the widths the visual review captures
  (`from: code`): `min-width` gives its value, `max-width` one px past it (`(max-width: 767px)` is 768), a `width` range
  either way round, rem / em at 16 px. An alias list is never the whole set, so it is `partial` and the default set fills
  the places left — a lone `--md (min-width: 768px)` captures the default set itself. A rule it cannot read is listed as a
  value not read (`30ch`, `calc()`, an edge past 3840 px, a `)` with no `(`). Beside a theme or a map that gives a width the
  rules are never read, so every 1.39 result stands. A rule in a file the scan does not open by name (`media.css`), in a
  `<style>` block or a CSS module, a nested one or one written in upper case is not read; a rule whose `(` no `)` closes
  before its `;` is skipped. On 160 sampled stylesheets no set captures fewer layouts than 1.39's by count, but 20 lose one its
  default set hit (past six widths the narrowest five are kept), and most aliases are used nowhere — choose the widths in
  ui.md's Breakpoints line.

### Changed
- **The files that still import a deprecated component** (`deprecatedUses`) count more: a direct import of the file a
  component folder's index renames, for every row whose index renames it (`import VbenButton from './button.vue'`, which
  1.39 said it did not count) — unless that export also has a live row's name, its own or one an index gives it: the
  usual deprecation of a rename (`export { default as Button, default as OldButton }`) or cal.com's `export {
  AppleConnect as AppleCalendar }` while `AppleConnect` is a live row — a file that imports the export by the live name
  is not counted for the alias (by name: a legacy file of a live row's name is taken for that row);
  `import type X from` the row's own file (through a folder's index it still does not count);
  the row's path cell read as the stale-row check reads it — the index it names may stand beside another path, in
  backticks or as a link, and a cell naming two indexes locates the row by both. On 21 public repositories with every
  component marked: 7 more imports found, none lost. The rows only rendered with no import (`unbound`) now come after
  the imported ones and before the unused (Bootstrap lists all 20 within the first 50 rows, 15 before). The CLI's row says
  "(N files give that name)" (EN / PT / ES) — 1.39's "component files of that name" was false of an index's row.
- **A font size under a variant** now includes what Tailwind's own `text-[…]` types as a font size — a `percentage:` /
  `size:` / `absolute-size:` / `relative-size:` hint, or a CSS size keyword (`md:text-[x-large]`, `lg:text-[small]`,
  `md:text-[percentage:120%]`): like `md:text-lg`, it silences the file's bare `text-[…vw]` (`font-size-viewport`); a named
  colour (`[mediumseagreen]`) is none. Across 50,043 real view and style files of 722 repositories no finding moves.
- **The CLI's partial breakpoints line** (EN / PT / ES): "declared in X, then the review's default set where room is left
  — the project's other widths, its framework's own or a plain media query's, are not read"; 1.39's "what X adds to its
  framework's own" was false of an alias list.
- **The references**: ui-responsive.md names `@custom-media` (a source of its own, its places filled, the files never
  read); ui-code-scan.md the colour rule, the renamed file's direct import, the type-only default import and the row
  order; tooling-reference.md the `@custom-media` source, its `partial`, and `deprecatedUses`' row order.

### Fixed
- **An `hsl()` token is no longer the token of an `oklch()` / `oklab()` value of another colour.** The pair is the same
  colour only where their written roundings meet, or one paints the other at 8 bits (both ways) — 1.39 kept the 0.011
  ΔEOK alone for it, so Tailwind 4's zinc-900 `oklch(21% 0.006 285.885)`, a bluish grey, was shadcn's `hsl(0 0% 9%)`
  neutral; it is now `near`, and its own hex's HSL, `hsl(240 5.9% 10%)`, is still its token. Both ways: a channel written
  as zero (`0`, `0.00`, `0%`, `none` — whatever its decimals) is read at most at the precision of its L, so shadcn v4's
  neutral `oklch(0.205 0 0)` is no longer shadcn's legacy zinc `hsl(240 5.9% 10%)` (an L written at 2 decimals,
  `oklch(0.97 0 0)`, reads its zero at 0.005, as written; an integer L, `oklch(1 0 0)`, at 0.5: a tint within 0.011 of
  white stays its token).
  A `token` can only become `near` or a farther token's (0 of 240,000 same-source pairs lost); on 104 real projects 9
  rows move.

**`finish`'s values move twice**: its raw top rows carry the colour judgment above (`token` → `near` for such a pair), and
its UI warning loses a bare `text-[…vw]` in a file that also sizes text by a keyword or a hint under a variant (no real
file measured holds both).

Designed again for this release and cut again, each by what it would have cost (the next backlog): size families for raw
sizes (`token` alone — no judgment on the six common kits, nearly all from two apps, and a fifth of its rows name a token
another package of the monorepo declares), DESIGN.md as a token source (still alpha, with an open change to per-mode
values; read as the registry it would rename 1.39's tokens on 23 of 24 projects — export it to a token file as before),
motion off / nearest (108 of the 273 rows off a scale are a loop's period), Tailwind 3's `screens` (four new mechanisms for
a third of the configs — paste the line into ui.md), BS-3 (a `TBD` / dash matrix: ui-states already warns on each open
cell at size m / l), BS-4 (a split matrix and the gap it would hide are the same bytes), the Breakpoints line's notes (each
narrowing drops widths 1.39 reads), a markup file's template and `<style>` judged as one file for `font-size-viewport` (it hid
144 true findings in one real repository), Astro's `define:vars` (no verdict changes in 103 real blocks), `:is()` /
`:where()` / `:not()` / `:has()` focus selectors (1 of 4,026 candidates), a skipped stylesheet's focus styles (no case in
15 repositories), a feature report's focus search over every view file (it would hide true removals), a modality-scoped
focus removal (only one library's attribute name tells it from a page's: the inline `ui-check-off` stays the answer),
keeping scrollbars in the zoom capture, `width-viewport` as a rule (no syntax decides it), harness folders as test folders
(298 code files would become tests), a bound `:is` holding one literal (no verdict), the marker's list-item and bold
spellings (no public design-system.md holds a marker); in the deprecated uses, a located row's namesake an index gives (4
of 4 real cases not the row's component) and two index shapes (no file on 21 repositories).

**Cost.** The project report with the UI pass against 1.39.0, no registry (a fresh process per sample, interleaved with an
identical copy of 1.39.0 as a control, median of 4): shadcn-ui 0.99× · cal.com 1.45× (+850 ms), re-measured 0.96–0.98×
(1.39.0 itself moved from 1.9 to 3.4 s between runs) · vben 1.09× · mantine 0.86× · nuxt/ui 1.02× · Bootstrap 1.00× ·
Starlight 1.00× · taxonomy 0.95× · motion-primitives 0.96× · phanpy 1.09× · scottspence.com 1.11× (+26 ms) · syntax.fm
1.11× (1 ms); with every component marked `_Deprecated:_`: shadcn-ui 1.05× (+273 ms), cal.com 1.24×, re-measured
1.05–1.18×, vben 1.12× (+210 ms), the rest 0.92–1.09×. The feature report 0.90–1.18× (shadcn-ui +30 ms), `finish`
1.02–1.09×. The reduced-motion script search keeps its 2,000-script bound: where no view mentions reduced motion it costs
the scripts it opens — on a large tree, naive-ui (2,031 views, 1,108 scripts read), ×1.48 on Windows (1,032 against 696
ms), ×1.03 on Linux; at the bound +412 ms on Windows, +82–106 ms on Linux — accepted as said. A deprecated component's
renamed file imported directly: on a constructed tree of 100 indexes renaming 500 files and 2,000 pages importing them
(~9,800 imports 1.39 missed) 1.16–1.26× on Windows, 1.41–1.51× on Linux (+310–350 ms) — the pages it now reads are the
ones holding those findings. The `hsl()` / `oklch()` rule: +20–75 ms a feature report or a `finish` on a hostile scale
(100 `oklch()` values against 2,000 HSL tokens), ×1.12 over the 51,806 values of 104 real projects.

### Tests
- `node mcp/test.js` 3014 assertions (was 2983), `node cli/test-cli.js` 707 (was 705). The load-sensitive cost checks
  now count where the property is a count — a new helper, `fsCalls`, counts the file-system calls a call makes under a
  folder: the fast check's planned walk, the protected-tests cap, a glob target below level tests, a feature report over
  400 pages, and the deprecated uses' own parses (`deprecatedUses.parsed`, in-process only — never in a result); every
  ratio the audit rewrote (the scale's, the deprecated uses', each hostile UI input) is one interleaved pair under its
  own retry — older timing assertions stay outside it —, and the slowest cost file is split by topic. Each mutation
  list was written before its fixtures: the font size 41 of 41; the colours 37 of 37 (1.38's and 1.39's colour mutants
  replayed: 78 of 80 — one equivalent, one line deleted as dead); `@custom-media` 45 of 45; the deprecated uses 29 of 32
  (one line dead and deleted; one, 1.39's whole-cell strip, put back once review found it reachable; one cost guard timed
  with and without — counted since); the docs pass 21 of 21 (each new
  prose clause dropped in a copy fails its row, and so does each engine fact or counted check a row reads, mutated); every
  list replayed on the merged tree, 273 of 276 (each survivor also one on its own branch). Review 1's fixes: the
  deprecated uses 9 of 9, the colours 6 of 6, the counted checks' re-read and feature-report mutants killed.

## [1.39.0] — 2026-11-23

The +ui track's third round over the code: the files that still import a deprecated component, a Sass breakpoints map,
the units table read more widely and quoted in the task brief, and fewer false findings (a Vue dynamic component, a
reduced-motion mention in a script). Nothing 1.38.0 passed is refused — this release adds no refusal — and what it judged
stays judged but in a few places, now doubts: the reduced-motion fact, which any script's mention takes back (a comment's
or a test setup's too — said less, never more); a Vue `<component>` whose `is` is bound (even to a literal or a ternary)
or names a component (`is="MyCard"`); a state matrix whose `Announced · focus` cell lies past a header's 64th cell. No new
tool, command, hook or dependency; the MCP tool list and SKILL.md are unchanged.

### Added
- **The files that still import a deprecated component.** `spec_scan {designSystem: true}` / `dev-spec design-system` (no
  feature): while design-system.md marks a row `_Deprecated:_`, the report adds `deprecatedUses` — for each such row the
  code holds a component file for (the rows still imported first), the files that still import it (the first 3 by path,
  all counted), its replacement as
  doctor names it, its component files (a namesake's importers count too) and the .mdx / .vue files that render it with no
  import (an auto-import, a global registration, an MDX provider: counted apart, never resolved). A row named by its file
  is its module — any import of the file counts: renamed, default, type-only (`import type { … }`, `import type * as` —
  not a type-only default, `import type X from`), `require`, a non-component export
  (`buttonVariants`), a namespace's member, a Vue file with or without its extension, `X/index.vue` by its folder — and its
  components are followed through `export *` and a component folder's barrel; a component a file exports beside its own
  (`CardHeader` in `card.tsx`) counts by its name, and by a default import when it is the file's default export; a row
  whose name no component file gives is located by the component folders' indexes that give it (`export { default as
  VbenButton } from './button.vue'`, as the seed writes it) — when they give it to different files, a kit's parts
  (shadcn-svelte's `Content` in 31 indexes), only by the index the row's path names (the path cell read as one reference;
  the files an index's relative imports name — an alias's import names none, and one file an index passes on from another
  index's folder counts as two); a file importing the file an index
  renames (`import VbenButton from './button.vue'`) is not counted; `import type { … }` from a folder (`import type{ … }`
  too) binds no default. A row whose name no component file the scan reads gives — a .tsx / .jsx / .js / .vue / .svelte /
  .astro file or a component folder's index, the one the row's path names when several give it to different files — is
  listed as `unlocated` (a library's, an Angular `*.component.ts` — its importers are `.ts` files the scan does not read
  —, a Blade one). A localized `note` says what is not seen — a `.ts` file, a dynamic `import()`, a module only a
  bundler's alias or a virtual module names, a re-export under another name outside a component folder's index, a tag an
  auto-import names by its folder (Nuxt's `<BaseCard>`), a non-component export or a type through a barrel: no import
  found is not unused. Its own bounds are in its own `limits` (`usage-files`, `deprecated-follow`), never the report's
  `limits`, `truncated` or "in sync". The CLI prints it after the stale rows; its head counts every row the code holds a
  file for. The feature report, `finish`, doctor and the task brief are unchanged by it.
- **A Sass breakpoints map.** A top-level Sass map whose name ends in `breakpoints` (`$grid-breakpoints`, `$breakpoints`,
  an override in `@use … with (…)`) in a `.scss` sheet the scan reads now gives the widths the visual review captures
  (`from: code`) when ui.md's line gives none — a plain assignment over a `!default` one; a `map-merge`, a variable, an
  entry that is no length, or a `with` map another override follows is listed as a value not read, with its place. A map
  of maps (Bulma's, a hand-written `'small': (min-width: 767px)`) is neither read nor listed, and two `!default` maps of
  one name (a library copy beside your own) both count — write the widths in ui.md's line. A map in a file the scan does
  not open by name (`_config.scss`, `_settings.scss`) is still not read: paste the line into ui.md.
- **The task brief quotes the units table.** A UI task's Design system part quotes design-system.md's units table — its
  first rows within 400 characters, then how many more — a first row longer than that is said as the first, with the
  rows the registry holds; a registry holding only the table gets the part too.
  `spec_task_brief`'s result gains `designSystem.units` {rows, more}, only when the registry has a units table.

### Changed
- **The units table judges a negative length and a Tailwind size in any unit** — `margin: 0 -8px`, `margin-top: -.5em`,
  `-mt-[12px]`, `mt-[-12px]`, `text-[2vw]`, `py-[3pt]`, `rounded-[50%]`, which 1.38 skipped. Measured with
  steering-templates.md's example table over 52 public checkouts: additions only, no finding of 1.38 left (codecaine +278,
  mostly container and viewport units; pico +119; outline +66). Raw values against the scale are unchanged.
- **A units column is also found by a word of its header** (`| Property | Allowed units |`) when no header starts with
  Units / Unidades / Unidad — every 1.38 table reads the same. steering-templates.md says the column lists the units each
  property is ALLOWED (a column of units to avoid would read as allowed ones).
- **Breakpoints under a Tailwind 4 theme that keeps Tailwind's own widths** (`partial`): the theme's declared widths come
  first, and the default set fills the places left in the order 768 · 1024 · 1440 · 390 — shadcn v4, cal.com,
  shadcn-svelte and magicui now capture 320 · 768 · 1024 · 1440 · 1600 · 2000 (1.38 kept 390 and left 1600 out, said);
  `breakpoint-widths` counts and names only the theme's own widths. The CLI's partial line says so.
- **ui.md's Breakpoints line**: a no-break space (U+00A0 / U+202F) after a `·` continues the list as a blank does; widths
  written inside the stub's slot brackets (`[576 / 768 px] · text expansion`) are now read — the stub's own slot and any
  other bracket (an aside, `480 / 960 px [1200 in print]`) still are not.
- **doctor `ui-states`** looks for the matrix's `Announced · focus` cell in a header's first 64 cells; past them the table
  is no matrix and the detail names that bound, a header's first 64 cells (a 200,000-cell header now costs ~0.3× the
  section reader, 1.38's 2.1–2.8×).
- **The references**: ui-code-scan.md ends in "Deprecated components the code still imports"; ui-responsive.md names the
  Sass map and the partial fill; steering-templates.md the units column's header and the brief; tooling-reference.md names
  `deprecatedUses`, `motion-scripts` and `designSystem.units`. The READMEs (EN / PT / ES) name `deprecatedUses`.

### Fixed
- **`spec_scan {designSystem: true}` / `dev-spec design-system` no longer fail on a hostile stylesheet**: more than
  ~125,000 breakpoint values not read (1.38 too, from the same ~125,000 distinct Tailwind `--breakpoint-*`) threw
  "Maximum call stack size exceeded" and lost the whole report; they are counted (`unreadTotal`), the first five listed.
- **Vue's `<component :is>` is a component.** A bound `:is` / `v-bind:is` is no longer judged as an element — even one
  holding a literal or a ternary (`:is="href ? 'a' : 'div'"`: 1.38 judged its div branch) —, its own click handler and
  style attribute are not judged: vben's alert.vue loses two false click-no-keyboard findings, and they
  leave `finish`'s UI warning too (finish's VALUES move through this change alone). A static `is="div"` is judged as that
  element, `is="button"` is focusable. A `<div @click>` around a bound `<component :is>` still warns, as in 1.38.
- **The fact `no-reduced-motion`** is no longer said when one of the project's other scripts mentions reduced motion — a
  `.ts` hook, a styled-components global style, a test setup outside a test folder (`jest.setup.js`; a
  `playwright.config.ts`'s `reducedMotion` too, though it only emulates the preference for the tests), a comment: they are
  read only where the fact would be said, the shorter path first, to the first mention or 2,000 scripts / 8 MB; a mention
  takes the fact back, never adds one (outline's false fact goes — so can a true one: said less, never more). A new
  inventory limit, `motion-scripts`, says which bound ended the search or which scripts were read only in part — never
  the report's `limits`, `truncated` or "in sync". The CLI's fact line reads "view files and scripts".
- **`_UI checks off:_` accepts an id in a code span** (`` _UI checks off: `img-no-alt` (decorative)_ ``) — the docs' own
  spelling read `unreadable` in 1.38; a lone or doubled backtick still does.
- **ui-responsive.md's `100vw` note** said the visual review measures the sideways scroll; its captures hide scrollbars
  (`--hide-scrollbars`), so nothing measures it — the note now says to check an in-flow `100vw` box by hand, at a desktop
  size with scrollbars shown.

Designed for this release and cut, each with what it would have cost (the next backlog): size families for raw sizes
(`token` / `off` / nearest — no judgment on the six common shapes measured, nearly all from one app), DESIGN.md as a token
source (its spec is alpha and changed again this month: export it to a token file as before), motion off / nearest,
`@custom-media` (an alias list, not a set of widths: a lone `--md` would capture fewer widths than 1.38), Tailwind 3's
`screens`, BS-3 (a matrix of `TBD` / dashes read as template — it would have been the release's one new refusal), BS-4
(tables with the same views read as one matrix — it hides a real gap), a markup file's template and `<style>` judged as
one file for `font-size-viewport` (it hid three true findings), Astro's `define:vars`, `:is()` / `:where()` focus
selectors and a skipped stylesheet's focus styles (no case on real code), keeping scrollbars in the visual review's zoom
capture, `width-viewport` as a rule.

**Cost.** The project report with the UI pass against 1.38.0, on 20 public repositories, no registry (one process,
interleaved, median of 5): shadcn-ui 1.05× (+107 ms) · mantine 0.98× · cal.com 0.96× · outline 1.21× (+249 ms;
1.05–1.11× re-measured, the reduced-motion script search's ~+90–110 ms) · vben 0.93× · nuxt/ui 0.96× · shadcn-svelte
0.97× · Bootstrap 0.96× · tailwindcss.com 1.04× · taxonomy 1.12× (+17 ms) · motion-primitives 0.91× · sakai-vue 1.13×
(+6 ms) · Breeze 1.02× · Starlight 1.05× · Bulma 1.05× · Foundation 1.06× · open-props 1.03× · pico 0.94× · magicui
0.97× · astro-paper 1.06×; small trees' increments are at the measurement's noise. The reduced-motion script search,
where it runs, adds a few ms for tens of scripts and ~+100 ms at outline's 207th (it stops at the first mention); at its
2,000-script bound on a small UI it costs ~1.5–1.7× (+240–350 ms) — accepted as said. With a
`_Deprecated:_` row marked, the deprecated uses' read adds 1.00–1.18× on trees of 700 view files or more (every row
marked, up to 500: 1.04–1.43×) and, on smaller trees where the scan otherwise reads no script for its components, +25 to
+240 ms — up to ~2–2.8× a report of 30–250 ms (Starlight 1.8–2.8×); a marked row no file holds reads nothing. The feature
report's and `finish`'s cost are unchanged.

### Tests
- `node mcp/test.js` 2983 assertions, `node cli/test-cli.js` 705 (was 2911 / 698). Each mutation list was written before
  its fixtures: the deprecated uses 79 of 85 (an equivalent memory guard, the walk-cap repeat checked in a scratch run — its
  fixture needs 20,001 files —, four cost guards timed with and without); the UI checks 56 of 56; breakpoints and states
  75 of 75; the units table 49 of 49; the docs pass 28 of 28 (each new prose clause dropped in a copy fails its row); every
  list replayed on the merged tree, each mutant killed as on its own branch. Review 1's fixes: the deprecated uses 37 of
  37, breakpoints and units 28 of 28. Review 2's: the deprecated uses 16 of 18 (two equivalents — the indexes' loop
  bounds).

## [1.38.0] — 2026-11-22

The +ui track's second round over the code: the project's own UI checks beside each feature's, a raw value read against the
project's own scale, the widths the visual review captures, and a state matrix each design fills and doctor reads. No new
tool, command, hook or dependency.

### Added
- **The project's UI checks.** `spec_scan {designSystem: true}` / `dev-spec design-system` (no feature) now also run the UI
  checks over every view and style file of the project — an inventory, `uiChecks`: per rule the count, the files holding
  one and the first place; counts, never a list, and never a `finish` warning (each feature's report still lists its own).
  Bounds, in the inventory's own `limits`: 5,000 view files / 32 MB (`ui-files`), a file's first 256K (`view-size` — a
  stylesheet longer than that, a compiled bundle, is counted there, the first such file by path named, and not checked:
  its focus styles excuse nothing, so the inventory may warn of a removal a feature report excuses by them), a line's
  first 2,000 characters (`line-length`), a tag's 30 lines (`tag-length`). `outline-removed` keeps 1.37's rule at
  project scope — any focus style in any file read excuses every removal —, so the removals a feature report leaves unjudged past the project's first 48
  stylesheets are judged here, and that "not judged" clause of the feature report and of `finish` now points to it. A
  feature report still looks for a focus style in its own files and the project's stylesheets alone, so it may warn of a
  removal the inventory excuses by a focus style in another view file. Cost: the pass opens and parses every view and style
  file it checks, so it grows with the project's view and style text, not with 1.37's report. Measured on twelve public
  repositories, the project report with it is 1.25–2× 1.37's on large trees (vben, cal.com, shadcn-svelte, shadcn-ui:
  +0.4–1.5 s), 1.3–4× on mid-sized ones (taxonomy, Jetstream, Bootstrap, Breeze: +0.04–0.6 s) and 4–14× on small CSS / Vue
  trees whose 1.37 report read almost nothing (Bulma, open-props, sakai-vue, Foundation: +0.09–0.55 s). The pass itself
  stays near a bare read of the same files plus the checks in memory (0.8–1.5×). The read-ahead's worker threads now start
  only when the files left would take longer to open one by one than the threads take to start.
- **The project fact `no-reduced-motion` (WCAG 2.3.3, AAA).** The inventory says when the view files declare motion — an
  animation, a transform's transition, smooth scrolling — and none of them mentions reduced motion
  (`prefers-reduced-motion`, Tailwind's `motion-safe:` / `motion-reduce:`, `useReducedMotion`); never when a read was cut,
  and a mention only in a script is not seen.
- **`_UI checks off: <rule-id> (reason)_` in design-system.md.** A line of its own (not a list item nor bold; each id bare,
  never in a code span) switches a UI check or the project fact off for the whole project — the inventory, every feature
  report (`off`: the rule, its reason, the findings it hid) and so `finish`: counted, never listed. An entry with no
  reason in parentheses, an unknown id, another shape or one past the first 50 is not applied, and the report says why
  (`offIgnored`: `no-reason`, `unknown-rule`, `unreadable`, `past-bound`). A design-system.md created for it alone enrols the project in the registry; without one, the inline
  `ui-check-off:` comment silences one finding.
- **A new UI check, `font-size-viewport` (warn, WCAG 1.4.4, failure F94).** Text sized in viewport units alone
  (`font-size: 5vw`, `calc(1vw + 1vh)`, `text-[5vw]`) does not grow with zoom; a size with a rem / em term does. Judged only
  when certain: a stylesheet's size when that file sizes no text inside `@media`, `@container`, `@supports` or a Sass
  `@include`; an element's own `style` attribute, never a component's prop or a CSS-in-JS object (`sx`); a bare
  `text-[…vw]` when its file holds no size under a variant — a type-scale step or a length (`md:text-6xl`,
  `md:text-[2rem]`), never a colour, an alignment or a key of your own (`md:text-hero`: silence that one) — and a class
  list split over lines (`cn()`, `clsx()`, a cva base) reads as one. Neither the stylesheet's size nor the bare
  `text-[…vw]` is judged in a file read in part (past 256K, a line past 2,000 characters); an element's own `style`
  still is. An override in another file is not seen: `ui-check-off: font-size-viewport` silences that one.
- **Raw values against your own scale.** A feature's report (`spec_scan {designSystem: true, name}` /
  `dev-spec design-system <feature>`) reads each raw value against the project's scale — the registry's token rows, then
  the code's tokens the registry lacks. A colour names the token it IS (`token`; the nearest of several) in any notation —
  hex, rgb, hsl, oklab, oklch, `none` as 0 —: exact within a notation, within the pair's rounding across two (0.011 ΔEOK
  with an HSL side, 0.001 otherwise; an HSL token against a hex or rgb() by that rounding both ways — the hex in HSL
  rounds to the token's numbers, or the token paints the hex at 8 bits a channel: `#05787d` is `hsl(183 92% 25%)`,
  `#eeeff2` is `hsla(220, 14%, 94%, 1)`, `#18181b` is not `hsl(0 0% 9%)` — Tailwind's zinc hexes are not shadcn's
  neutral, in oklch or in hsl(); an oklch or oklab value against an HSL token is still judged within 0.011, so Tailwind
  4's oklch zinc reads as shadcn's hsl() neutral); `near` names the nearest token within 0.02 ΔEOK, a hint. A
  `font-family` stack is read against the registry rows' font tokens, a transition / animation time or easing (and
  Tailwind's `duration-[…]` / `delay-[…]` / `ease-[…]`) against the duration and easing tokens — each only when the scale
  holds one, each with its own per-file bound (`font-values` / `motion-values`); sizes stay raw. `groups` gathers the
  values read twice or more by what they are (`#1E40AF`, `rgb(30 64 175)` and `text-[#1e40af]` are one), the most
  frequent first. `finish` still counts colours and sizes alone.
- **Token values: `drift` and `gone`.** The project report lists each registry token the code declares with another value
  in the same notation (`drift` — a name the code declares with two values or more, a theme or a twin sheet, is never
  compared; every row is, past the reader's first 1,000 too) and the `_Token sources:_` files that no longer exist
  (`gone`). Neither changes "in sync", which still compares names.
- **A units table in design-system.md.** `| Property | Units |` (PT `| Propriedade | Unidades |`, ES
  `| Propiedad | Unidad |` — the units column's header starts with that word: `Allowed units` is not read; a row per
  property or `prefix-*`): the team's convention of which units each property takes. The feature report lists the
  declarations off it (`units`: file, line, property, value, unit, allowed — a negative length, `-8px` / `-mt-[12px]`,
  and a Tailwind size outside px / rem / em, `text-[2vw]`, are not judged), the project
  report the rows it could not read (`unitsTable`). A report only — never `finish`, doctor or the task brief — and no
  default table; a component's props table (`| Property | Type | Default |`) is none.
- **The project's breakpoints.** Both shapes of `spec_scan {designSystem: true}` / `dev-spec design-system [feature]` end
  in `breakpoints`, the widths the visual review captures: from `.specs/steering/ui.md`'s `- Breakpoints:` line — its
  first outside code and comments, when it gives a width of 320 px or more; its widths up to the first ` · ` that no length
  follows, so the list as the CLI prints it (`320 · 390 · 768 px`) reads whole; a value in brackets is the stub's slot, not
  read —, else Tailwind 4's `--breakpoint-*` in a top-level `@theme` (read during the token scan — no second walk; `partial`
  when the theme leaves Tailwind's own five in place: the default set joins), else 320 · 390 · 768 · 1024 · 1440. At
  most 6, 320 first — past six the narrowest five and the widest, the rest said (where the default set joins a theme's, a
  declared width may be one left out: list the widths in ui.md's line to choose them); a value not read is listed with
  its place; its bounds in its own `limits`, never the report's. Never computed by `finish`
  or the design-system seed.
- **doctor `ui-states`.** `[UI] UI States`' state matrix — the scaffold's table, recognised by its `Announced · focus`
  header cell in any language — warns when a listed state has no row (in each table: two matrices never share their
  rows) or a view's cell says neither what the user sees nor
  `n/a — <why, 4+ words>` (an n/a alone among a row's view cells answers it). A warn at size m / l and with no size, a
  note at s; never a fail, never an approval check, never on a finished feature; the a11y column is not judged, a matrix in
  prose is not checked. `spec_upgrade` lists it as an advisory warn. An English doctor reads every language's state labels
  from the generated corpus (a new key, `uiStateNames`) without loading the other languages.
- **Two references.** `references/ui-code-scan.md` — what the code scan reads and what it doesn't, and the UI checks
  (both moved whole from ui-design-patterns.md), with this release's scan prose; `references/ui-responsive.md` — the
  project's breakpoints and the lines to paste (Tailwind's defaults, Bootstrap 5's), container queries and intrinsic grids,
  fluid type with a rem term (the largest at most 2.5× the smallest), which unit for what, `100vw` and the classic
  scrollbar (and why nothing checks it), `100vh` on phones (`svh` / `dvh`), 2.5.8's exceptions, pointer and hover media,
  safe areas, images, tables at small widths, orientation (F97, F100), 400 % zoom, inputs on touch screens.

### Changed
- **+ui's `[UI] UI States` ends in the state matrix.** The template gains a `State | View | Announced · focus` table, one
  row per state — 16, the new ones Slow network, Not found, Conflict, Undo and Form validation —, appended so a 1.31–1.37
  design still reads as template. A table row's template key is now its non-empty cells: an untouched matrix with a view
  column added, the a11y column deleted, compact or no outer pipes still reads as template, so the m / l design gate
  refuses a UI States section left that way with nothing else written; once a line of the section is written (its TODO
  line gone), an untouched matrix passes the gate as a `TBD` / dash one does — doctor's `ui-states` warns about each open
  cell.
- **The state matrix's guide.** ui-design-patterns.md → The states every view needs lists the 16 states with how each is
  announced and where focus goes (4.1.3 status messages, one mechanism a row, 2.4.3, 2.4.11 not entirely hidden, 2.2.1 per
  W3C's new-mail example, 3.3.4's three ways for Undo), how to fill the matrix in design.md and what doctor's `ui-states`
  reads; each state's fixture asserts its announcement and focus. spec-critic, spec-reviewer, the track checklists and the
  index name each state's announcement and focus, and what each view changes per breakpoint.
- **The visual review captures states × widths** (`references/ui-review.md` §2): each designed state at one width (the
  reference's, else 320) and the worst case at every breakpoint, measured — never every state at every width, never a state
  answered n/a; each state reached through its data boundary; a view past 16 images split (its states, then its widths);
  announcements and focus asserted by fixtures, never judged from an image.
- **The task brief carries up to 6,000 characters of design** (was 4,000): a task that builds a view keeps the filled state
  matrix at 1–3 views; a section that still does not fit is named.
- **Test files: Cypress's `*.cy.<script>`, `__mocks__/` and `__fixtures__/`** are test files for every reader — the guard,
  protected tests, the scan and coverage, trace, the duplicate detector, the design-system scan, the UI checks. A
  Welsh-locale module named `*.cy.ts` reads as a test too.
- **The units and the scale reach the agents.** spec-implementer writes each property in the units the registry's units
  table gives; spec-reviewer reads a raw value's `near` as a hint, never the token's colour; track-checklists' +ui Phase 2
  asks a team with a units convention to declare it there.
- **The READMEs** (EN / PT / ES) name the project's UI checks, `_UI checks off:_`, the scale's token, the breakpoints and
  doctor's `ui-states`.
- **Under the hood.** Two lazy engine modules, `engine/design-values.js` (the scale, groups, drift, the units table's
  readers) and `engine/breakpoints.js`. A feature report walks each view file once for its raw values, its units and its
  UI checks (1.37 walked twice) — byte-identical results on 1,962 real view files and 15 feature reports.

### Fixed
- **A markup file's `<style>` blocks** (Vue, Svelte, Astro, HTML). A block's first rule carried its `<style …>` tag line in
  its prelude — a second block's, the first block's `</style>` too —, so an at-rule there — `@media print`, a
  `prefers-reduced-motion` block, a conditional block, `@keyframes` — was read as none since 1.37: outline-removed and
  transition-all false positives (and font-size-viewport's) on such a file. The tags are now read past — not Astro's
  `<style define:vars={{…}}>`, whose first at-rule still reads as a selector (silence what it gives).

The MCP tool list is 9 characters shorter (spec_scan's "raw colours / sizes" is now "raw values"); SKILL.md is unchanged.

### Tests
- `node mcp/test.js` 2911 assertions, `node cli/test-cli.js` 698 (was 2716 / 690). Each mutation list was written before
  its fixtures: the base 66 (64 at first, the two survivors given fixtures); the prose 101 of 101; doctor `ui-states` 50 of
  50; the breakpoints 76 of 76; the scale's final replay 121 of 125 (the survivors timed cost guards and an equivalent);
  the project pass 95 and two for the `<style>` fix (91 at first, three more once given fixtures, one dead line deleted,
  one equivalent); the docs pass 86 of 86. Review 1's fixes: the cost 17 of 17, the UI rules 34 (32 at first, a timed
  cost guard kept, a dead pre-test deleted), the scale 45 of 45, breakpoints and states 18 of 18, the docs 21 of 21. Every
  list replayed on the merged tree: each mutant killed as on its own branch. Review 2's fixes: the UI rules 29 of 29; the
  scale 20 of 21 (one equivalent: `<` / `<=` under the epsilon) and review 1's 45 replayed, 44 of 44 once its painted
  fixtures were replaced (one line dead); the breakpoints and states 21 of 22 (one equivalent: `>` / `>=` at exactly six
  widths). Review 3's two fixes (an rgb() with decimals taken at the 8 bits it paints; the blue channel pinned): 2 of 2.

## [1.37.0] — 2026-11-21

UI checks — what four public design-skill collections (designer-skills, Emil Kowalski's skills, Vercel's Web Interface
Guidelines, Impeccable) know about interfaces that is right whatever the taste, as checks and criteria over the +ui track the
plugin already had: a static scan for interface defects, a deprecated component in the registry, a visual review with no
reference, the worst case of each view, and the prose a view task reads. No new tool, command, hook or dependency.

- **UI checks: interface defects in a feature's own view and style files (warn only).** `spec_scan {designSystem: true,
  name}` / `dev-spec design-system <feature>` now also reads the feature's view and style files (JSX / TSX, Vue, Svelte,
  Astro, Angular templates, HTML, CSS / Sass / Less, styled-jsx and CSS-in-JS lines) for what is wrong whatever the taste —
  a `uiChecks` part: the first 50 findings (rule, level, file, line, value), the total, a count per rule, the silenced
  count and the checks' own `limits`. Five rules warn: `zoom-disabled` (a viewport `<meta>` or Next's viewport export that
  blocks zoom — WCAG 1.4.4), `img-no-alt` (a rendered `<img>` with no text alternative — 1.1.1), `outline-removed` (an
  outline removed on an element, `*`, `:focus` or under the element's own focus variant — a `focus-within:` or a `group-`
  / `peer-` / `has-` / `in-` one is a doubt, its bracket spelling too (`has-[:focus-visible]:`) — while neither the
  feature's files nor the project's first 48 stylesheets hold a focus style — one that draws: `box-shadow: none`, `focus:ring-0`, an `outline-offset` or an `@apply outline-none` is
  none; past that bound the removals are named, unjudged, in the report and in finish's warning — 2.4.7),
  `click-no-keyboard` (a click handler on an element the keyboard cannot reach — no `tabindex`; a role or a key handler
  alone is not enough — whose content holds text and no control or component — 2.1.1), `paste-blocked` (an inline paste
  handler that cancels — 3.3.8 at a sign-in or code step, a usability defect elsewhere); for a +ui feature they are one
  warning of `spec_finish` — never a blocker —, with or without a registry. `transition-all` is reported only (UI kits ship
  it). A comment `ui-check-off: <rule-id>` (a reason may follow) — `//`, `/* */` or `<!-- -->`, never a template engine's
  own — on the finding's line or the line above (a stylesheet's finding is on its declaration's line, a Tailwind class's on
  its class's line) silences it: counted, never listed; a linter's own suppression is not read. What a line reader cannot
  be sure of is never judged: a named paste handler (or one that hands its event on), a click whose content holds a
  control, a component (an icon or a text component too) or a slot, or no text (an icon or an image alone), a spread of
  props (Vue's `v-bind="$attrs"` too), a tag inside an attribute or a one-line template literal, Pug. Every bound a real
  file reaches says what it cut in `uiChecks.limits`, with a count (a line past 2,000 characters, an element's tag — or one
  naming a click or paste handler — or a click's content read past 30 lines, a file's 200 findings — still counted —, a
  file's 256K, the project's first 48 stylesheets read and 384K characters parsed for a focus style: that bound names the
  outline removals it left unjudged — and whether one sheet alone was longer —, and finish says so); hostile input runs
  within 3× plain JSX of the same size — a file whose every line is a finding up to ~4× (a 256K HTML file of an `<img>` a
  line: 4.0–4.3×), and a stylesheet within 3× of the CSS walk the registry already makes over it (on Node 18 that walk alone
  of a sheet of nothing but `{` is ~3× plain JSX). On the 2,591 view files of ten public UI repositories: 17 img-no-alt, 3
  zoom-disabled and 11 click-no-keyboard findings, all real; no outline-removed finding (each repository with a candidate
  also holds focus styles).
- **A registry component marked deprecated (`_Deprecated: use X_`).** A component row of `.specs/steering/design-system.md`
  may carry `_Deprecated_` or `_Deprecated` and its text after a punctuation mark (`_Deprecated: use X_`, `_Deprecated —
  use X_`; a word after it makes a note — `_Deprecated in favour of X_` retires nothing; English-stable, any case) in any
  cell after its name — it retires the whole component (a retired variant or prop is written without it); the replacement
  is the first other listed component, not deprecated itself, the text names by its name alone (`use Dialog`, not
  `Dialog.Root`) among its first 20 words. The marker is shown first in the row's notes, so a task brief quotes it whole —
  doctor reads the same rows (the first 500). doctor warns `ui-deprecated` (never a fail, no stamp) when a Reuse / Extend
  row of a feature's [UI] Design System Usage names a deprecated component — naming its replacement as the registry writes
  it, silent when the row's notes already name it so (`DataGrid`, not "the data grid"; a capitalised word reads as the name
  — write a component kept on purpose in a code span or a tag); a New row is not asked, nor a finished feature.
- **The visual review without a reference: the accessibility floor.** A view with no approved reference is no longer left
  unreviewed: spec-ui-reviewer judges it on the floor alone — three measured captures (320 px wide, text at 200 %, focus
  moved by keys only) through a tool that sets the viewport and records its width; four findings (reflow, lost content,
  focus, a visible defect), Major by default, only a measured reflow a Blocker; never "passed" nor "matches the design".
  finish's +ui check names the floor (320 px, 200 % zoom, focus).
- **The worst case of each view.** [UI] UI States gains a third line, a worst-case row: each field at its realistic extreme
  (longest value, 0 / 1 / thousands, no image, the longest or RTL locale), what wraps or truncates, and its own capture in
  the visual review. Appended to the template — a 1.31…1.36 block still reads as template.
- **A fix round's re-review is a verdict pass.** After a fix, a fresh reviewer rules each earlier finding RESOLVED / PARTIAL /
  OPEN and hunts only for regressions in the changed regions, so the rounds converge — a Blocker or Major it notices missed
  earlier enters the fix loop as a regression does; a full review in three named cases.
- **The component contract.** A New / Extend row of [UI] Design System Usage keeps its contract — interaction states,
  keyboard map, ARIA role and name, variants as one enumerated prop per axis, slots — under an optional `## [UI] Component
  Contracts` section (localized in PT / ES), never under the usage table. A task that builds a view now reads the [UI]
  design sections in its brief even when it proves a core criterion (within the brief's design budget, after the sections
  its IDs, files and metrics ask for; one that does not fit is named).
- **UI prose.** ui-design-patterns.md gains Motion (what it is for, durations as tokens, transform / opacity, reduced motion —
  no fixed duration, no taste rule), form and interaction details (unsaved edits, submit enabled until the request starts, the
  URL holds filter and tab state, tabular numerals, `translate="no"`), the worst case and an accessibility finding's fixed
  line (criterion, element, impact, fix); the user's stated taste goes to `ui.md` `## Taste` through the existing learning
  rule. Credits: Emil Kowalski (MIT), designer-skills (MIT), Vercel Web Interface Guidelines (MIT), Impeccable (Apache-2.0).
  The READMEs (EN / PT / ES) name the UI checks, `ui-check-off:`, `_Deprecated:_` and the accessibility floor.
- **Under the hood.** design-system.js's one line walk (`viewLines`, a generator: the raw-value reader still stops at its
  bound) and the one CSS block walk handing its structure to an observer (`styleTokens`) — byte-identical tokens on 2,493
  real stylesheets and raw values on 5,256 real view files against 1.36. The derived pt-BR says "gerenciador" where pt says
  "gestor" of software (a word rule).

The MCP tool list and SKILL.md are unchanged (+0 characters, +0 bytes): the UI checks ride on `spec_scan {designSystem}`,
doctor and finish.

### Tests
- `node mcp/test.js` 2716 assertions, `node cli/test-cli.js` 690 (was 2554 / 683). Each chain's mutation list was
  written before its fixtures: the base 21, 10 and 14 of 14; the UI checks 126 of 126 and 41 of 41 (one survivor kept on
  purpose — a cost guard under its bound); the registry and the brief 41, 20 and 3 of 3; the prose 117 of 117 and 18 of 18.
  Review 1's fixes: the UI checks 105 of 106 (a cost guard, timed) and 22 of 22, the registry and the brief 33 of 34 (one
  dead step deleted), the prose 30 of 30. Review 2's fixes: the UI checks 51 of 51 (review 1's lists run whole again: 99 of
  99 applicable, the follow-up's 22 of 22), the registry 16 of 16. Review 3's fixes: the UI checks 10 of 10, the
  focus-chars wording and the prose 26 of 26 (one survivor answered by a fixture: a sheet of exactly 384K read whole).

## [1.36.0] — 2026-11-18

Four habits that made AI-assisted rewrites hold up — tests the agent cannot alter, a fast check after each small change, a
port that keeps the behaviour before it improves anything, and a second reviewer on another model — each as an opt-in
setting or track over what the plugin already had. No new tool, command, hook or dependency.

- **Protected tests: tests the implementer cannot alter (`meta.guard: "tests"`).** A fourth guard level, `tests`
  (`init --guard tests`, `spec_init {guard: "tests"}`, `/spec-setup guard tests`, `DEV_SPEC_GUARD_DEFAULT=tests`): the
  scope guard plus protected tests. The test files present at a feature's first tasks approval (the features'
  `.specs/<feature>/tests/` first, its own first — a project past the cap still lists its failing tests; a `feature
  protect` run before the approval no longer cancels it) are recorded with a content hash in its `.state.json`, up to
  2,000; a task's first tick also records the test files it names in `_Implements:_` (their new content accepted) and
  those its `_Verify:_` runs — a test another feature already lists joins the snapshot, a `_Verify:_` record or a plain
  `feature protect` with the content that feature recorded, never its content now; an untick removes nothing, and a task reopened by an untick or a box unchecked by hand
  neither unlocks them again nor re-records them, so finish names an edit made meanwhile. A bugfix's task 1 now names its
  red test's file (`_Implements: [the test file T-01 goes in]_`): planned for task 1, protected from task 2, the fix. In
  Claude Code, editing, removing or moving a protected test asks while the feature that listed it is unfinished (its tasks
  all ticked too, until its finish), unless a task that can start now names that exact file in `_Implements:_` (a folder,
  a glob or `_Makes green:_` never does, nor a task +port's fence holds, nor a reopened one — the guard and the brief say
  its planned test needs your lift); refused under `meta.approvalGuard: deny`, with the command to allow it yourself.
  Shell writes count (rm, mv, sed -i, Remove-Item, Set-Content — files, folders, globs in any folder of the path); another
  case of a listed file's name (where the file system ignores case) and a path through a link or junction are the same
  file; with several targets the strictest answer applies. Only you lift a protection: `feature unprotect <feature>
  <file> --reason "…"` (`spec_feature {action: "unprotect"}` — a guard-down the approval guard asks or refuses;
  elicitation elsewhere); a lift lasts until `feature protect <feature> <file>` ends it, and the guard's line names the
  feature being worked on (with no open task anywhere, the one ticked last). Only you accept a protected test's new
  content: `feature protect <feature> <file> --accept --reason "…"` (`spec_feature {action: "protect", file, accept: true,
  reason}` — a guard-down too; asked over MCP elicitation, a test rewritten while the question waits is refused) records
  its current content as the authorised one, ends its lift and keeps the reason (the merge summary of every written finish
  of that work cycle shows it — /spec-finish writes the finish again after the accept); `feature protect` alone adds the
  tests present now (never re-recording one) or ends a lift — both read a path through a link or junction as the real
  file. On every surface, without git, finish re-hashes the
  list (outside the feature lock): a change no recorded hash and no lift explains is a warning — its line accepts the
  change — and a "Protected tests" block in the merge summary — never a blocker. doctor warns `protected-tests` (also
  about a lift still in force after its feature's finish); the brief gains a definition-of-done line; the merge driver
  merges the list file by file. Approval guard fixes on the way: lowering from `tests` counts as a guard-down, also from
  `DEV_SPEC_GUARD_DEFAULT`; the suggested command names the level asked for (a lowering to scope printed `init --guard
  off`); a globbed CLI path running `add-track … --remove`, `feature unprotect` or `feature protect --accept` is checked
  too; `spec_feature unprotect` with the file in `newName` names that file in its question. Not protected: tests in ignored,
  hidden or linked folders, outside the project folder or past the cap; new test-support files (conftest.py, setup files,
  mocks); an archived feature's list; a git command, a script or making a link is not read (an edit through a link is,
  unless spelled with a glob); a re-plan that renumbers the tasks (a tick is recorded by the task's number) — finish
  reports what it changed.
- **A fast check after each small change (`meta.fastCheck`, warn only).** `init --check typecheck="npx tsc --noEmit"
  --fast-check typecheck` (`spec_init {fastCheck}`) names one project check — a type check or a linter that answers in
  seconds; a name that is no check, dev-guardian's gate, or a command that rewrites files is refused before anything is
  written — a heuristic: a `--fix` / `--fix=…` / `--write` word, or a `fmt` / `format` program or subcommand (`gofmt`,
  `cargo fmt`, `ruff format`, `dotnet format`, `clang-format`) with a `-w` word (`gofmt -l -w`) or with no check word
  (`--check`, `-l`, `-d`, `-n`, `--diff`, `--dry-run`, `--verify-no-changes`, `--lint`, `--validate`, `--test`,
  `--exit-code`, `--output=none`, swift-format's own `lint` subcommand — `swift format lint`, `swift-format lint`; any
  other `fmt lint` (`make fmt lint`, `pants fmt lint ::`, `npm run fmt lint`) is refused; a check- or lint-named script is
  none — each read in the formatter's own simple command: `cargo fmt && git diff --exit-code` writes; a `$(… | …)` before
  the check flag splits it there — put the check flag first); a formatter known by another name (`black .`, `prettier -w`) is not recognized, and one whose bare form only reports
  (`biome format .`) is refused — give its check form. `spec_next_task` and the brief carry `fastCheck` for a code task,
  and the brief's definition of done gains the edit → run → fix loop (run it on its own — never chained or piped —, clean
  after the last edit, before the `_Verify:_`; a red task keeps it green with a stub). Ticking a code task judges it —
  the latest logged run of the fast command against the newest date of the feature's planned files — `fastCheck {check,
  status, runs, clean}` (clean · stale · failed · missing · unknown; `partial: true` past the 500-file planned-set cap,
  where the task's own `_Implements:_` files are still dated) and a note while it isn't clean — to run it on its own now;
  on a missing run, or a latest run from the PowerShell tool, that a PowerShell pass is logged only with an explicit exit
  code; never a refusal. `done <f> <n> --run` on an open code task runs it first while it isn't clean — or is clean only
  on a `partial` set —, logged at its start. `spec_metrics` adds its runs, clean rate and ticks after a clean run (tasks
  ticked now; a tick with no harness log is left out); doctor warns `fast-check`, and init says a stored
  `meta.fastCheck` that reads as no fast check is ignored; `init` and `spec_upgrade` offer one from the root manifests (a
  typecheck script, `npx tsc --noEmit` when typescript is a dependency, `cargo check`, `go vet ./...`, `ruff check .`,
  `mypy .`) and never set it. It stays a project check, so `/spec-finish` needs it green on the final code: choose one
  green on the base branch.
- **+port — port first, improve later.** A built-in marker track for a feature that carries existing behaviour into new
  code (another language or framework, a rewrite, a reimplementation behind the same interface). The scaffold: two `[PORT]`
  criteria — the old outputs on a named corpus, case by case (`US-1.AC-36`), the same error where the old code rejects an
  input (`US-1.AC-37`) —; three design sections (Behaviour Baseline, Differential Check, Deferred Improvements); the
  baseline task FIRST (recorded from the old code — before Setup, before the story at size s, before the outermost
  level-2 section holding a project template's first task, and so does `add-track port` while no task of tasks.md is
  ticked — appended when none holds it, tasks right under the title or under `###` headings only: at size m / l the tasks
  approval then refuses the plan until the baseline's section is moved first and those tasks put under a level-2 heading
  of their own, keeping their numbers)
  and the differential check after US-1's tasks (the new output against the RECORDED baseline, so it still runs after the
  cut-over). The fence: `spec_complete_task` (and `done --run`, which then runs nothing) refuses a task listed after the
  baseline until it is ticked AND verified, and a task listed after the differential check likewise — `gated:
  "port-order"`, `heldBy` [n]; a note-only tick opens nothing, nor any tick of a `[PORT]` task without a runnable
  `_Verify:_`, and `undo` is never gated. The differential check is the last task under its heading citing a `[PORT]`
  criterion — an improvement written after it in its section waits for it; one listed before the baseline holds nothing
  (port-verify names the order). The brief carries `heldBy`, `portRole`, `differential` and the port rule;
  `spec_next_task` (its `batch` too), `spec_next_action`, the status line, `spec_complete_task`'s `next`, `spec_status` and the brief's
  default task never name a held task (the roadmap and `next --waves` still list it) — with the baseline or the
  differential check ticked but not verified, the next step is its run (`next_task` carries `gated` / `heldBy`) —, and
  before the finish `spec_next_action` names the differential check's re-run first, so the project checks run once; its
  finish step asks for that run again after any fix (a differential check with a runnable `_Verify:_`) — the review
  panel's included: `port-recheck` counts only the tasks
  listed after the check. doctor: `port-verify` (both anchors with a runnable `_Verify:_` and no task listed before the
  baseline — a fail at m / l that the tasks approval refuses, a warn at s / no size; a `_Depends:_` that never reaches
  it; no task under the differential check's heading citing a `[PORT]` criterion), `port-recheck` (the differential check
  has not passed again since a task after it — the improvements — was ticked: spec_finish blocks until `done <f> <n>
  --run`, waivable by a forced execution approval) and `port-fence` (a task ticked before the `[PORT]` task it waits for
  had passed — past an anchor's 5 recorded runs, only a task with no record of when it was ticked). The classifier turns
  +port on only from a technique name (characterization tests, a golden master, the strangler fig, differential testing,
  a behaviour-preserving port or rewrite — EN / PT / ES); its verbs (port, rewrite, reimplement, migrate…) give at most a
  "Possible +port" note, never the track, never a lost xs size; a port number or an open / forwarded / TCP port (the words
  right around "port") and a schema migration are no signal — another mention of a port (a port field, the port of
  Lisbon) still gets the note. Refused on a bugfix; `port` / `PORT` are reserved pack names since 1.36; `spec_import` of a
  source with its own tasks.md warns when a +port feature's imported plan has no baseline and no differential check
  (`add-track <f> port --remove`, then `add-track <f> port`); new guide `references/port-patterns.md`. A differential of
  v1.35.4 against 1.36 over 71,368 inputs (the suites' logged classify inputs, the test-file literals, the evals, a
  50,880-frame sweep) changed no other track's reading.
- **Review on more than one model — the review panel (`meta.reviewModels`, opt-in).** `init --review-models
  opus,sonnet | diverse | off` (`spec_init {reviewModels}`; `diverse` = opus + sonnet; 2–3 names checked by shape — aliases,
  a `[1m]` suffix, a profile ARN up to 128 characters; the CLI word splits on commas and spaces, a stray separator at
  either end ignored —, `inherit` / `default` / `diverse` / `off` / `none` reserved). With it the branch review (the final
  review in subagent execution), converge and the deep review's gate critics also run on each panel model, each a fresh
  reviewer with an explicit `model`; the panel adds models and never replaces a review's own tier (the gate critics: the
  size table's, on the session's model, plus one on each panel model not already it). The code reviews' findings (branch
  / final, converge) are merged first, then each merged finding is verified once — agreement only ranks a finding first,
  there is no vote —; the gate critics' merged findings go to the user, with no verifier, as at every gate. With a panel,
  the one task reviewer runs on the first panel model other than the implementer's that is at least standard (never
  haiku; none → sonnet), at no extra dispatch — with `diverse` and a sonnet implementer, every task review runs on opus.
  `spec_doctor` / `spec_next_action` carry `reviewPanel: {models}` (none for an xs change or a spike), and next_action's
  finish step starts with the branch review on every model, before the optional simplify pass and the project checks. The
  ledger names the models REQUESTED, and every path writes a `Final review: ×N` line (`— the host ran one model` when the
  host collapsed the panel, `×1 … — inline, the panel was not run` without a subagent tool): the finish step's "unless
  the ledger already has it since the last task" exit, which /spec-finish names too — a task done inline writes no ledger
  line, so after one the review runs again. The branch review reads `merge-base..HEAD`: /spec-review and /spec-finish say
  to commit the feature's work before it. In Claude Code the Agent tool takes aliases only, and `CLAUDE_CODE_SUBAGENT_MODEL_FORCE`, a mod's
  `agent.spawn` hook or an allowlist substitution can run every reviewer on one model. The engine dispatches nothing and
  enforces nothing.

The MCP tool list grows by about 600 characters for the four settings, each in its trimmed form (`TOOLS_LIST_CAP` 44,500 →
45,000).

### Tests
- `node mcp/test.js` 2554 assertions, `node cli/test-cli.js` 683 (was 2431 / 663). Each item's mutation list was
  written before its fixtures and every mutant was caught (48, 78, 109 and 65; the two items' meeting point, 2 of 2); the
  review rounds' fix mutants too — round 1, 116 of 116; round 2, 73 of 73; round 3, 76 of 76; round 4, 46 of 46.

## [1.35.4] — 2026-11-16

What 1.35.3 left to add by hand, and what it cost. The code scan follows an import where the project's own tools send
it — the governing tsconfig's aliases, a workspace package's `exports` map, a barrel's re-exports —, reads the markup
files and the calls that render, and opens its files in parallel where an open is slow.

### Changed
- **A project's `tsconfig.json` / `jsconfig.json` is read for its aliases.** An import is followed through the config
  that governs its file — the nearest folder above it holding a `tsconfig.json`, else a `jsconfig.json` —, read the way
  TypeScript reads it: comments, trailing commas, a BOM; an exact key before any `*` pattern, then the longest prefix (a
  suffix too: `*.svg`); every target, relative to `baseUrl` when one is written, else to the folder of the config that
  wrote `paths`; `extends` (a path or a list, the later winning, the config's own options last; a child's `paths`
  replace its parent's; a package's config writes nothing of the project's), `${configDir}`; with no pattern that fits,
  a name of two segments or more below `baseUrl`. So Laravel's starter kits (`@/*` → `./resources/js/*`), an alias
  spelled like a scope (`@components/*`), Nx's library entries (`"@acme/ui": ["libs/ui/src/index.ts"]`, the library's
  folder), SvelteKit's generated `$lib` (on a checkout that ran `svelte-kit sync`) and a monorepo's `../../shared/src/*`
  now settle what the project renders. What the config adds never takes the guess's place. 100 config files are read
  in a scan at most, 32 `extends` entries from one config, 100 `*` patterns, 4 M characters of keys the configs give in
  a scan; a config past them, one with a key, a target, a `baseUrl` or an `extends` longer than 1,024 characters, or one
  this scan cannot read as TypeScript would (not JSON once its
  comments are out, a rooted path, one above the project, a link out of it) tells nothing — its folder keeps 1.35.3's
  reading, without a word —; a pattern's first 10 targets are kept. (1.35.3's review 3 had taken a first reading out:
  it took a `..` target as text, had no bound and fell short of TypeScript's rules — each is answered.)
- **A workspace package's `exports` map is read.** A subpath of a workspace package (`@ark-ui/react/dialog`) is also
  where its manifest's `exports` says, read as Node reads it: the subpath's own key (as written), else the pattern with
  the longest part before its `*`, then the longest key — the `*` standing for any text, `/` included; a key of two
  `*`s is none; every target a condition can lead to (`import`, `require`, `types`, `source`, Chakra's `dev` — up to
  `default`, and past it while the `default` may give nothing, as Node goes on), a list's entries up to the first Node
  takes (an object ends it when its `default` resolves and no branch before it may give `null` — a nested object or list
  that matches nothing gives nothing, so the `default` is still reached —, and so does a list that ends at a target);
  `null` excludes
  the subpath, never a shorter pattern instead; an `index` target is its folder. The 1.35.3 reading stays beside it (the
  subpath and the subpath below `src/`): the map only adds. A map of more than 500 keys or mixing subpaths with
  conditions is not read; a target nested deeper than 8, past a key's first 16, or longer than 1,024 characters once its
  `*`s are filled is not taken; maps are kept up to 4 MB of manifests, and 4 M characters of keys they give in a scan. A package's root entry (`main`, the map's `.`) is
  not read: a name is looked for in all of its folder, and the follow below starts at its `src/index` or `index`.
- **A re-export is followed to the file that declares the name** — through any script the import resolves to (a
  component folder's `index.ts` or not, a workspace package's `src/index`): `export { A, B as C, default as D } from`,
  `export * from`, `export * as NS from`, a name imported and exported again; a file's own `export { X } from` hides its
  stars, a star never passes a default; chains and cycles. The evidence goes to the declaring file's own name
  (`export { Root as Dialog }` and `<Dialog />` settle `Root`). Chakra's parts rendered as `<Card.Root>` through
  `@chakra-ui/react` → `export *` → `export * as Card from "./namespace"` → `CardRoot as Root` are found. The follow
  reads up to 2,000 files and 8 MB of its own and is charged 100,000 steps — every star and link looked at, a module it
  reaches, a name passed on, a candidate compared —; past them it ends without a word. Over-approximated knowingly, as a
  folder's files are: a name two stars pass on is followed into both, and a file reached through a star is followed
  through its own stars too (its own `export { X } from` hides them only where the query starts). A barrel's name for a
  binding it gives under more than one name, and that comes from a component file of the project, is that file's row
  (`import Root from "./card.svelte"; export { Root, Root as Card }`, shadcn-svelte's barrels, imported relatively or
  through `$lib/…`: `Card` stays, `Root` is no row of its own, whatever other app or file holds a `Card` too) — and
  when that file lost its own name to another (kits of generically named parts, `popover/root.tsx` beside
  `dialog/root.tsx`), its names given with `as` that the page renders stand for it where their name is free
  (`Popover`, `PopoverContent`); of two names it renders for one binding of a package's, the one given with `as` is
  kept (`Pane as ResizablePane`) — between different files the first one's row stands.
- **The markup files settle too.** An `.mdx`, `.vue`, `.svelte` or `.astro` file is read for what it renders — the
  components its script imports (MDX's top-level `import`, a Vue or Svelte `<script>` block's — `setup`, `lang="ts"` —,
  an Astro file's front matter) rendered in its markup (`<FadeIn>`, `<Card.Header>`, Vue's `<my-button>` as `MyButton`)
  — never in fenced code or an inline code span, a comment (`<!-- -->`, `{/* */}`), front matter, a `<style>`, a Vue
  block but its template, or an Astro `<script>` (a client script); a tag that closes itself on its line opens nothing
  (`<template #trailing />`, `<template v-if="count > 0" #x />`, Astro's `<script set:html={a > b ? x : y} />`: a tag
  ends at its first `>` outside quotes and `{…}` — one whose `/>` stands on a later line still opens). Read after every script file, within the same 5,000 files and 32 MB — so a docs site of MDX whose
  components come through its framework (Docusaurus's `@theme`) reads them for no row: about ×2 its report.
- **A call that renders a name is a render** — what a tag compiles to: React's `createElement(X, …)`
  (`React.createElement`, imported under any name, a `require("react")`), Preact's `h(X)` / `createElement(X)`, Vue's
  `h(X)` and `createVNode(X)`, and each library's `/jsx-runtime` / `/jsx-dev-runtime` `jsx` / `jsxs` / `jsxDEV` — when
  the function is the library's own. Its first argument is the type as written (`UI.Card`; `Ctx.Provider` is a
  provider's), with type arguments, on the line below when the call breaks after its `(`, a lower-case name too (a
  factory is given a value). Not a render: a function of the same name from elsewhere (`const h = …`, Vue 2's
  `render(h)`, `document.createElement`, `hastscript`'s `h`), `cloneElement(el)`, `memo(X)` / `forwardRef(fn)`.
- **Faster where an open is slow.** The scan's two long reads (the component files, the project's other files) are read
  ahead in worker threads (Node core) when their first 32 files average 200 µs an open or more — Windows with on-access
  antivirus takes about 0.65 ms a file, and a big project opens 5,000 —: the same bytes, decoded and cut the same way,
  in the same order; where opens are fast nothing changes. The workers run without the shell's `NODE_OPTIONS` (no
  preload of it reaches them); one that fails, or gives nothing for 2 s, leaves the rest to be read in sequence. The
  other files are viewed for what the search reads alone.
  On 19 public repositories, with all of the above read too, the project report takes ×0.3 to ×0.6 the time of
  1.35.3's on the big ones (gutenberg 6.9 → 3.3 s, mantine 6.1 → 1.9 s, mui 7.5 → 4.4 s, shadcn/ui 4.7 → 1.7 s, chakra
  3.6 → 1.0 s, primer 1.2 → 0.45 s — the corpus in all 43 → 20 s); a kit of `.svelte` / `.vue` files now reads them:
  shadcn-svelte 0.2 → 0.8 s, nuxt/ui 0.1 → 0.35 s.

On those 19 repositories 15 lists are unchanged; chakra-ui gains 261 rows (the parts above, its compositions' editor
controls rendered through its `compositions/*` alias, and six parts of toast's `.tsx` namespace under their short
names — `Root`, `Title`, `Description`… —, listed knowingly), ant-design loses `ConfigProvider.ConfigContext` (a context
its demos read through its own `"antd": ["./components/index.ts"]`), Laravel's Vue starter gains `Toaster` (through
`@/*` → `./resources/js/*`) and shadcn-svelte three parts of a namespace, listed knowingly (`Content`, `List`, `Trigger`
of `docs/src/lib/components/doc-tabs/index.ts`, as 1.35.3 lists the same shape in `.tsx`) — nine on a checkout that ran
`svelte-kit sync`, where `$lib` resolves (drawer's `NestedRoot` is its file's row, `DrawerNested`).

Still a row to add by hand: a component no file of the project renders where the reader sees it; a name rendered only
past a bound, or by a default import under another local name in a file that writes none of the names asked; an alias
written only in a config that `references` names (Vite's `tsconfig.app.json` beside a `tsconfig.json` that writes
none), in a package's config reached by a non-relative `extends` (Docusaurus's `@site/*`), in `package.json`'s
`imports` or in a bundler's own alias (`resolve.alias`) with no tsconfig mirror; a subpath whose map target re-exports
from elsewhere through CommonJS (`module.exports = require("./x")`); a name passed on under another name by a file
that is neither a component file nor a component folder's barrel, rendered only by files that write no name the search
asks; a component a markup file renders with no import (Nuxt's auto-imports, MDX components given through
`mdx-components.tsx`), a one-word lower-case Vue tag (`<card>`), a Pug template, a dynamic component (`<component
:is>`, `<svelte:component>`); a factory not imported from its library (`const e = React.createElement`, a global
`wp.element.createElement`, Vue 2's `render(h)`), a factory's first argument written with a cast (`X as Y`, `X!`) or in
parentheses, compiled CommonJS (`(0, _jsxRuntime.jsx)(X)`), and a candidate a
factory renders only in a `.ts` file when the project asks no weak name (reading every `.ts` file for it took a Vue
and a Svelte kit's report ×6 for no row). Still listed, knowingly: what 1.35.3 listed so, and a barrel's other name for
a binding it takes through another barrel (`import { Card } from "./card"` where `card/index.ts` re-exports
`card.tsx`: `export { Card, Card as Root }` lists `Root` — the import is asked of the module it names alone).

### Tests
- `node mcp/test.js` 2431 assertions, `node cli/test-cli.js` 663 (was 2369 / 663). The guard's 64 KB lexer bound
  is a ratio to the same case at 16 KB (the faster of two runs, 8× + 300 ms; linear is ×4), no longer an absolute 2 s that missed once under the
  pre-push gate's parallel run; the design-system scan's hostile lines, its renders project, review 3's four shapes and
  markers (1.35) and the guard's pre-filter readers are timed as ratios too — against twins of the same size measured
  at the same moment, or the fastest of up to five 16 K / 64 K runs — where absolute times missed under a full suite's
  load.

## [1.35.3] — 2026-11-15

What 1.35.2 left to add by hand, and what it listed knowingly. Both were what a reader of ONE file's text cannot know:
the code scan now asks the project's other files. A component is what the project renders; a helper is what it calls.

### Changed
- **What the project's files settle.** A name a component file exports that its declaration does not settle is a
  component when a file of the project RENDERS it — `<MotionBox />`, `<Card.Header>`, `<UI.Content />` through a
  namespace, `Press <Kbd /> to save` —, followed through the file's imports to the files the module may be: a relative
  path (the file, its folder's index, a file under a barrel's folder); a workspace package by its manifest's `name`
  (`@acme/design` in `packages/kit-internal/`, the root's own, a subpath below its `src/`: `@repo/ui/components/kit`;
  every folder named like it that bears the name — each of shadcn's templates holds a `@workspace/ui` —, never an
  example of the same name); `@/…`, `~/…`, `#…` and a path of two segments or more from each project root above the
  file (a folder with a `package.json`, `tsconfig.json` or `jsconfig.json`, and the project's own folder) and its
  `src/` / `app/` (`~/*` → `./app/*`, React Router's; `@/*` → `./app/*`, shadcn's React Router monorepo); a default import (`export default X`, `export { X as default }`, `export default function`, `module.exports = X`), a
  `require`. Any other module — another package, even one whose last segment is the project's folder
  (`@wordpress/components`, `@other/ui`) — settles nothing. So `motion(Box)`, `createComponent(config)`, `createSvgIcon(<path />, "Home")`, `createIcon({ … })`,
  `createField({ type }, fn)`, `contextConnect(Menu, "Menu")`, a class that renders through its imported base, `export
  const { Header } = Layout`, a part hung on an imported component (`Tabs.Panel = …`), a component of three parameters,
  one whose `<pre>` text at the margin ended its statement — each is read once the project renders it. The other way, a
  component taken on weaker grounds — a call, a function or a class with no JSX of its own, a part that stands on an
  import — is none when the project CALLS it and never renders it (`FormatPrice(3)`, a memoized renderer, `new
  Renderer()`; a story's or a test's call is no sign), gives it to `useContext` / React 19's `use` or provides it
  (`<StoreContext.Provider>` — a part named `Provider` is that part rendered), or reads a part as an object
  (`Button.Sizes.Large`; a component's static, `UI.Badge.displayName`, is none). A context is no component whatever the
  project does with it (`createContext(…)`, rendered as React 19's provider too). A component that shows it is one — JSX
  of its own, `forwardRef`, `memo`, `styled`, a class of React's — stays whatever the project does with it, and so does a
  top-level alias of an import (`const Dialog = DialogPrimitive.Root`: asked, it read thousands of files for nothing).
  The project's other script files are read for it — the ones that may hold JSX first —, 5,000 files and 32 MB; a file
  that writes none of the names asked is never parsed, and a `.ts` file is read only when there is a weak name to settle
  (it renders nothing). The search ends at that bound without a word, as the global stylesheets' does: what lies past it
  is a name its file's rules settle alone, 1.35.2's reading. A feature's report — `spec_finish`'s — reads none of it, nor
  the component files' exports: it never asked for them. On Windows a file costs about half a millisecond to read: on 17
  public repositories the project report took about ×1 to ×11 the time of 1.35.2's (primer: 75–100 → 600–1,100 ms;
  a big monorepo: 2 to 5 s more).
- **A call is a component when it is given a function that renders** — `observer(() => …)`, `loadable(() =>
  import(…))` — or a component's name first (a HOC's shape: `withContext(Ark.Arrow, "arrow", { defaultProps: { children:
  <Tip /> } })`). With neither, its JSX is an element handed over and it is no component — `mount(root, <App />)`,
  `createRoot(el).render(<App />)`, `createBrowserRouter(createRoutesFromElements(<Route />))` —, and a promise of a
  module (`import("./chart")`) is none either. A function is an arrow, `function` or a method's shorthand
  (`wrapElement(el) { … }`); a string first is an element factory's tag (`withContext("span", "indicator", {
  defaultProps: { children: <Icon /> } })`) — so `t("hint", { link: <a /> })` stays listed, knowingly.
- **Read too:** two parts on one line (`Card.Header = Header; Card.Body = Body;` — each asked of its own text),
  CommonJS (`exports.Badge = …`, `module.exports.Chip = …`, `module.exports = { Badge, Tag: Badge, Inline: (props) =>
  … }`), and a component folder's barrel (`index.ts`: a re-export under a name of its own — `export { Root as Dialog }
  from "@radix-ui/react-dialog"` — or a package's, settled by what the project renders; read apart from the component
  files' 1,000). A literal (a string, a number, an object) is never a name to settle.
- **A regular expression's backtick is the regex's** (`/`([^`]+)`/`, a Markdown reader's), so two of them no longer hide
  the declarations between them; and in minified code a string right after `return` / `case` is a string (`return'</b>'`
  made a component of a call).
- **Workspaces: a `!negation` takes its folders out** — in `package.json`, the folders the patterns before it give, as
  npm reads a list (a later pattern gives them back); in `pnpm-workspace.yaml`, wherever it is written, as pnpm reads
  one; a name, `*`, `**` (no folder too), a brace list; a workspace package's own for its folder; 200 alternatives,
  past them said; matched in linear time. A project that declares none is looked through one level down and, when
  that level holds no package at all, the next (`apps/web/package.json`) — a bound of that guess is never said —,
  unless its root is an app (`dependencies`: no guess, as before); a root that looks like a library (not `private`,
  with a `name`, `peerDependencies`, `main`, `module` or `exports` — `npm init` writes a `name` and a `main`) keeps the
  first level and never the second (its `examples/with-mui/` are not its kit). A workspace file that names nothing it
  can read keeps the one level.

Still a row to add by hand: a component no file of the project renders where the reader sees it — a kit whose apps live
in another repository; a name rendered only past the bound, or by a default import under another local name in a file
that writes none of the names asked; one rendered through a re-export outside a component folder's `index.ts`
(`export * as Tooltip from "./namespace"`, a `namespace.ts` of renamed re-exports), through a tsconfig `paths` alias
spelled like a scope (`@components/*`) or pointing elsewhere than a root's own folder, its `src/` or its `app/`
(Laravel's `./resources/js/*`) — a tsconfig's `paths` are not read — or a package's `exports` map, or only in `.mdx` / `.vue` /
`.svelte` files or with `React.createElement(X)`; one in a lower-case `.js` file or in a `.ts` file that is no
component folder's barrel, and a real component the project only calls. Still listed, knowingly: a helper, a part on
an imported name that is none, or a call whose function renders (`memoize((n) => <Icon />)`), while the project never
calls it nor reads it as an object; a top-level alias of an imported name that is none; a call given a string or a
capitalised name first whose JSX is an element handed over (`t("hint", { link: <a /> })`, `cloneElement(Base, { icon:
<Icon /> })`), one given a method beside an element (`extendTheme(base, { baseStyle(p) { … }, defaultProps: { icon:
<Info /> } })`), given an object with a `render`, or curried around an import (`configureStore(o)(Reducers)`); a class with a `render` that returns JSX the
project never constructs. A stray backtick in an element's text hides what stands up to the next one, and a template
inside another's `${ … }` over lines is read as code. Still not read among workspaces: a manifest three levels below a
root that declares none (two, when the first level holds a package), a folder beside the declared ones, a sub-folder of
a root that is an app itself.

### Tests
- `node mcp/test.js` 2369 assertions, `node cli/test-cli.js` 663 (was 2361 / 663).

## [1.35.2] — 2026-11-14

The limits 1.35.1 shipped saying, read. Its code scan named what it left for a row added by hand — a brace list,
`rush.json` and a nested workspace; a component wrapped by another function, a class with an imported base, a decorator,
an indented export, a compound part — and what it listed too much. Most of it is read now; what is left is what a reader
of one file's text cannot know, and it is said below.

### Changed
- **Workspaces: brace lists, `rush.json`, nested workspaces.** A brace list is expanded (`{apps,libs}/*`,
  `packages/{ui,core}-*`, a nested one; 20 patterns a list). `rush.json`'s `projects` are read, each `projectFolder` a
  folder named in full — with the comments and trailing commas Rush allows. A workspace package's own `workspaces`
  (Yarn's nested worktrees) are followed for its folder, two levels deep. A folder named in full no longer counts
  among the 50 patterns — those are the ones that are walked — and 1,000 of them are followed. What is declared and
  not read is still said (`limits`: `workspace-manifests`): a list of one (`{apps}/*`), a brace that never closes, a
  `rush.json` that is no JSON, a third level of nesting.
- **A component wrapped by another function is read when it shows what it wraps.** `observer(…)`, a HOC,
  `dynamic(…)`: a PascalCase const whose value is a call is a component when the call renders — its statement holds
  JSX: `observer(() => <div />)`, under another wrapper (`inject("store")(observer(() => …))`,
  `observer(forwardRef<HTMLInputElement, Props>(…))`), after another argument, on its line or below — or loads on
  demand (`dynamic(() => import("./chart"))`); when it is given a `render` that is defined and JSX
  (`createReactClass({ render: function () { … } })`); or when it is applied to a component: its last argument list
  is one name the file declares (`withRouter(Nav)`, `connect(mapState)(List)`, on a line of its own or with a cast
  after it too) — or, when the application is curried, imports (`withStyles(styles)(TableCell)`). `memoize(() => 1)`,
  `z.object({ … })`, `createContext(DefaultTheme)` and `observer(() => null)` show none of it and stay out — and so
  does a call whose LAST argument list — a later line may open it: `})((props) => …` — BEGINS with an object, a
  list or an element, whatever JSX it holds: a configuration (a table's columns, a router's routes) or an element
  handed over (`renderToString(<p />)`).
- **A class is a component by what it does.** Whatever it extends — an imported base class, a mixin —, a class with
  a `render` that is defined (a method, its brace below or its list over lines too; a field: `render = () => …`,
  `render = memoize(…)` — never a local `const render`) and JSX in its body is one. And a decorator no longer hides it: on the class's own
  line (`@observer export class X`, with arguments), after `export` / `export default`, or over the lines above.
- **A component's parts.** `Card.Header = CardHeader`, `Card.Body = (props) => …` and the capitalised keys of
  `Object.assign(Card, { Header, Body: CardBody })` — as a value, a statement or the default export; of every
  literal it is given after its first argument — are rows named `Card.Header`, under the name the component is
  exported by — an alias of it too (`export const Card = CardRoot;`: the parts hung on either).
  A design cites `Card.Header` (or `CardHeader`: the same key). An `Object.assign` with no such key
  (`Object.assign(ButtonRoot, { displayName: "Button" })`) is the component it is given, when the file declares it;
  one around a call (`Object.assign(contextConnect(Menu, "Menu"), { Item })`) is a component when a part of it is.
- **An indented `export` of a declaration is read** (a namespace's too), **React under another name**
  (`import * as R from "react"`: `R.forwardRef(…)`; a wrapper in parentheses that is cast), **and an alias of a name
  the file borrows or casts** (`const { Root } = DialogPrimitive; export const Dialog = Root;`, a `require`'s,
  `export const Typography = Origin as Compound;`).
- **Fewer non-components listed.** A PascalCase function is not a component when the file shows it: it takes a
  component (a HOC: `function WithTheme(Component)`), it takes three parameters, or the file CALLS it as a function
  (`FormatPrice(value)` — a component is rendered, never called) and it renders nothing itself (no JSX in it). An
  element in parentheses over lines (`const Logo = (` then `<svg />`), a function called at once
  (`(function () { … })()`) and the lines of a template literal (a code sample in a docs component) are none either.
  **A registry seeded by 1.35.1 will list the newly read components as missing**: paste the rows the report prints. A
  row it seeded for a helper is yours to delete — the report does not flag it.

Still a row to add by hand: a component made by a call that shows nothing — `createComponent(config)`, a single call
around a name the file only imports (`motion(Box)`) or around a cast (`withRouter(View as any)`), a call around a
component AND another argument that holds no JSX itself (`contextConnect(Menu, "Menu")`, `chakra(Box, { … })`), a
call given an object first — even one that holds JSX or a function after it (`createIcon({ path: <path /> })`,
`createField({ type: "text" }, (props) => …)`) —, an element first (`createSvgIcon(<path />, "Home")`), a class that renders only
through its imported base, parts hung on a component the file imports, two parts on one line, `export const {
Header, Content } = Layout;`, a component exported with `exports.X`, re-exported from a package under a new name,
kept in a barrel or a `.ts` file, or whose element holds text at the margin that begins with a letter or follows a
line that ends with `;` or `}` (the lines of a `<pre>`: the text ends its statement). And a
real component the rules take for a helper: one with three parameters, one whose first parameter is a capitalised
name, one the file calls as a function that holds no JSX of its own (a portal, a `createElement` one). Still listed,
knowingly: a PascalCase helper nothing tells apart (exported, with one or two lower-case parameters, and never called
in its own file — or called where the reader does not see a call: with type arguments, after `throw` / `yield` /
`export default`, inside a template); an alias or a part that stands on an
imported name that is no component (`Button.Sizes = Sizes`, an enum's member); a call that only looks like a
component's — its statement holds JSX and it is given no object first (`memoize((name) => <Icon />)`, a factory of
columns, `mount(root, <App />)`, `createRoot(el).render(<App />)`,
`createBrowserRouter(createRoutesFromElements(<Route />))`, `t("hint", { link: <a /> })`), given an object with a `render` method and JSX, around a component of the file
(`createContext(Button)`), curried around an import (`configureStore(options)(Reducers)`), an `Object.assign`
around a call with a capitalised key that stands on a component; a class that is no React component and has a
`render` that returns JSX. A file's template literals are told by its backticks: two stray ones — in two regular expressions, in an
element's text — hide what stands between them, and a template inside another's `${ … }` over lines is read as code; in minified
code a string right after a word (`return'…'`) is read from its closing quote. Still not read among workspaces: a
manifest two levels below a root that declares none, a folder beside the declared ones, a sub-folder of a root that is
an app itself; a `!negation` removes nothing.

### Tests
- `node mcp/test.js` 2361 assertions, `node cli/test-cli.js` 663 (was 2357 / 663).

## [1.35.1] — 2026-11-14

The design-system registry without its two known limits. 1.35.0 shipped saying what it did not read: a monorepo's
libraries (only the root `package.json` was read) and the further components a file exports (a file named one
component). Both are read now, and two cosmetics are gone.

### Changed
- **A monorepo's libraries are read.** The project's dependencies are its root `package.json` and its workspace
  packages': the folders it declares — `workspaces` in package.json (npm, Yarn, Bun), `packages` in
  `pnpm-workspace.yaml` or `lerna.json` (Lerna's default `packages/*` only when nothing declares a workspace); a
  name, a `*` within one, `**` two levels deep — never inside a folder that is a package itself: `apps/*`,
  `packages/ui-*`, `packages/**`, `tools/cli` — or, when it declares none and its root is no package of its own (its
  `package.json` has no `dependencies`), the folders one level down (`frontend/package.json` beside a Django app,
  `client/` beside a root that only holds tooling). So `steering_scaffold {file: "design-system.md"}` writes `_Libraries:_` in
  a monorepo, a library-only registry there is checked, and a size m design may write `antd Table` for `antd 5`
  when `apps/web` depends on antd. A `*` never matches a link, a dot folder or `node_modules`, and no pattern leaves
  the project. Bounded by what is read: 100 workspace manifests (a folder that is no package costs none), 50 patterns
  of 200 characters and 12 segments, 200 folders listed, 2,000 asked — the report says a bound that cut, and a
  declared pattern it does not follow (`limits`: `workspace-manifests`, with the manifests it did read). Still not
  read: a manifest two levels below a root that declares no workspace,
  a folder beside the declared ones, a sub-folder of a root that is an app itself (its `docs/` site), a brace list
  (`{apps,libs}/*`), `rush.json`, a workspace a workspace package declares; a `!negation` removes nothing.
- **A component file gives every component it exports.** A kit's `card.tsx` is Card, CardHeader, CardTitle,
  CardContent — each a row of the seed and of `spec_scan {designSystem: true}`, with the file's path, so a design that
  reuses `CardHeader` agrees with the registry. A `.tsx` / `.jsx` / `.js` / `.mjs` file is read for it (the first
  1,000 component files and 4 MB, the shorter path first, 500 names a file; the report says so past them —
  `limits`: `component-files`), and what tells a component is its declaration, never its name: an exported function,
  a class that extends React's `Component` / `PureComponent` (or a component class the file declares above it), or
  an exported const whose value is a function (an arrow, typed or generic, on its line or below it), one of React's
  wrappers (`forwardRef`, `memo`, `lazy`), a `styled` one, a context's `Provider` / `Consumer`, or another component
  under a new name — a name the file imports or declares, above or below (`= DialogPrimitive.Root`) — on its
  declaration, in an `export { … }` list or as the default. Not a type, a context, an object, a schema, `cva(…)`,
  any other call, a hook, a re-export (`export { X } from`, `export *`). Still a row to add by hand: a component
  wrapped by any other function (`observer(…)`, a HOC, `dynamic(…)`) or by React's under another name
  (`R.forwardRef`, a wrapper in parentheses that is cast), a class whose base class is imported or that has a
  decorator on its line, an alias of a name the file got by destructuring or `require`, one declared indented or as
  a compound part (`Card.Header = …`), exported with `exports.X`, re-exported from a package under a new name, or
  kept in a barrel (`components/index.tsx`) or a `.ts` file. A PascalCase helper function is
  taken for a component. A component with a file of its own keeps that file's path.
  **A registry seeded by 1.35.0 will list the further components as missing**: paste the rows the report prints. A
  feature's New component that its file exports beside the file's own is registered with its path at the finish.

### Fixed
- **A registry that ends in a commented-out table takes a finish's rows where they are read.** With `| … | -->` as
  the file's last line — or a table inside a code block left open — the New components were appended to the hidden
  table: the finish said "added", nothing read them, and every later finish added them again. They go into a new
  table after it; a comment of the visible table's own last row (`| Button | … | <!-- reviewed -->`) hides nothing.
- **A design that uses no component is not told to create a registry.** `n/a — <why>` in Design System Usage passes
  with no registry in the project; it was warned "no design-system registry yet".

### Tests
- `node mcp/test.js` 2357 assertions, `node cli/test-cli.js` 663 (was 2351 / 663).
- The fixtures shaped like a GitHub token (`ghp_…`) are plain fakes now, as the Stripe-shaped ones became before
  1.35.0 was pushed: a test fixture never imitates a real provider's key.

## [1.35.0] — 2026-11-13

One design system for every screen. Until now the +ui track asked each design to "use the design system" in prose, and
nothing checked it: two features could each build their own `Button`. The project now keeps one registry of its
components and tokens, and every +ui feature is checked against it.

### Added
- **The design-system registry, `.specs/steering/design-system.md`.** One file with two tables — the tokens (name,
  value, use) and the components (name, path, variants, notes) — and three markers: `_Token sources:_` (the files that
  define the tokens), `_Libraries:_` (third-party UI libraries whose components are not listed one by one — each named
  as the designs will cite it: `@mui/material` or `Material UI`; a note in parentheses that is its package or its
  acronym names it too, `Material UI (@mui/material)`, `Material UI (MUI)` — a package or a short name of it
  wherever a row names it; an acronym the name does not spell (`Lightning Design System (SLDS)`) and a framework
  (`Headless UI (react)`) only where a row cites it — in parentheses or brackets, after a dash, before a colon:
  `Button (SLDS)`, `Button [SLDS]`, `Button — SLDS`, `SLDS: Button` —; a version written as one, a range too, or a
  markdown link is dropped, `antd v5`, `antd ^5.21`, `[antd](https://ant.design)`; a name with a bare number is
  cited without it too — anywhere in a cell when the shorter name is two words, an acronym or the library's own
  package in the root `package.json`: a dependency of that name, one under a scope that begins with it, or the name
  joined to a framework's name, `ui` or `components` (`antd Table` for `antd 5`; `flowbite-react`, `evergreen-ui`,
  `carbon-components-svelte`). Else only where a row cites it: `Modal (Bootstrap)` for `Bootstrap 5` in a project
  whose root manifest does not hold the package — or say the short name yourself, `Bootstrap 5 (Bootstrap)`. The
  name of a framework taken from a bare number or a note (`React 19`, `Headless UI (react)`) cites only there too)
  and, in a component's row, `_From: <feature>_` (the feature that built it).
  `steering_scaffold {file: "design-system.md"}` / `dev-spec steering design-system.md` writes it **from the code**:
  - the components: React, Vue, Svelte and Astro files, Angular `*.component.ts` and PascalCase `.js` files under
    `components/`, `ui/`, `design-system/`…, never a test, a story, a `useX` / `use-x` hook, a helper or an entry
    file (`utils.tsx`, `main.tsx`, `config/index.tsx`), a barrel (`packages/ui/src/index.tsx`) or a file whose nearest
    such folder is a page folder (`components/pages/Home.tsx`). Under a component folder a name a framework uses
    elsewhere is a component's: `components/loading.tsx`, `layout/index.tsx` and Angular's `loading.component.ts` are
    Loading and Layout — except in a route segment of Next's app router (the project depends on `next` or holds a
    `next.config.*`): a folder
    between the `app/` that holds the root layout — also under a route group or a dynamic segment,
    `app/[locale]/layout.tsx` — and a `page.*` / `route.*` at or below it (`app/components/page.tsx` and the
    `loading.tsx` beside it are pages). `main` / `app` are entry files only right inside the component folder,
    `src/` looked through: `components/layout/main.tsx` is Main. One component per file, by the file's name: a
    further component a file exports (`CardHeader` of `card.tsx`) is not seeded — add its row by hand, or cite it
    as `Card (CardHeader)`;
  - the tokens of the token files: CSS custom properties, Sass and Less variables, JSON tokens, and the custom
    properties of a global stylesheet, five or more of them, wherever it lies (`app/globals.css`, `src/index.css`, a
    Django `static/` folder, a WordPress theme's `style.css`): every one in a sheet named `globals` / `global`; in
    one named `index`, `main`, `app`, `styles` / `style`, `base`, `root`, `site`, `application`,
    `tailwind`, `custom` or `input` — names a component's own sheet has too — those it declares for the whole
    page: on `:root`, `html`, `body`, in Tailwind's `@theme` or a theme plugin's `@plugin`, and in a block that
    overrides one of them (`.dark`). A block is such a theme when at least half of what it declares overrides them: a
    component rule that re-points one token beside its own variables is not (the threshold has two edges: a theme
    that adds more names of its own than it overrides is not read either — add those rows by hand —, and a rule of
    two variables that re-points one is). A component's own sheet declares on its
    own selector or on `:host` and is none; a twin that brings no name of its own (`main.min.css`, a second app's
    identical `globals.css`) is no further source — of identical sheets the likeliest name, then the root-most, then
    the first by path is the one, which may be a built copy (`public/css/app.css` beside `resources/css/app.css`):
    `_Token sources:_` is in sync when it names that one —; a global sheet under another name is not read — name
    it in `_Token sources:_`.
    A stylesheet named for its tokens, a `design-tokens.*` / `*.tokens.json` and a `tailwind.config.*` count anywhere;
    `theme.*` anywhere but under a folder — at any depth — that holds something else by that name (`store/`,
    `models/`, `server/`, `types/`, `hooks/`, `scripts/`…); a plain `tokens.*` only at the project's root or in a
    `styles/`, `theme/`, `design/`, `tokens/` or `ui/` folder (`src/auth/tokens.ts` and `src/tokens.ts` hold access
    tokens), the singular `token.json` never. A JS, TS or YAML token file (a Tailwind config, a `theme.ts`) is listed
    as a source, its values unread.
    **Only a design value is ever read out of a file**: a colour, a number with or without a unit, a keyword, a
    `{reference}`, a function whose arguments are design values themselves (`rgb()`, `var()`, `calc()`, `map-get()` —
    never `url()`), Sass arithmetic — alone or as a list. A name is no proof of what a file holds (a
    `deploy.tokens.json`, a `_variables.scss` with `$mapbox-token`): any other value — a font stack, a quoted string,
    free text, and so any credential that is one — is never printed or written; a stylesheet's token or a token of the
    design-tokens format is then listed by its name alone (so is a composite token — a shadow, a typography, a
    font-family list — and a declaration that goes on below its line), any other JSON leaf not at all. And a JSON file
    is read only when it SHOWS it is a design file — the design-tokens format (`$value`, with a `$type` — if it has
    one — of one word; or `value` beside a `type` that is a token type and no word any data holds, such as `time`) or
    a value that says design (a 3 / 6 / 8-digit hex or a functional colour, a length, a `{reference.path}`): a map of
    numbers keyed by something else is not read (nor a plain `{"spacing": {"sm": 4}}`: add its rows by hand).
    **A JSON key is printed too, so it is asked to be words**: letters, digits, or the two with at most two switches
    between them (`gray900`, `2xl`, `a11y`; a colour's own 6-digit hex is a name too), no word of 40 characters — a
    key shaped like a GUID, an API key, a hash or a JWT is left out with everything under it. A second layer, and not
    a guarantee: of keys shaped like an API key some still pass — keep credentials out of files named for tokens. A
    stylesheet's own identifiers are listed as written. Beneath a credential key
    (`…token`, `…secret`, `…password`, `api_key`…, and `pin` / `otp` / `passcode`) nothing but a literal that says
    design or a `{reference.path}` is listed, and a free string right under one (those last three aside, and never a
    token of the format) makes the whole file no token file;
  - the UI libraries of `package.json`.

  The result says how many it wrote (`seeded`: at most the 500 components and 1,000 tokens the registry is read
  with). A project template for the file is used as it is instead, and an
  existing file is never overwritten. EN / PT / pt-BR / ES.
- **`[UI] Design System Usage` is a table.** A new +ui design lists one row per component: `Kind | Component |
  Why / notes`, where Kind is Reuse (one the registry lists, used as is), Extend (a new variant of one it lists) or New
  (none it lists fits, and why). A library's component is written `TextField (@mui/material)`; several components may
  share a cell, separated outside the parentheses, each naming its library (`TextField (@mui/material, outlined),
  Dialog (@mui/material)`) — a component's name is what stands outside its parentheses. A row whose first cell is
  none of the three kinds (in EN, PT or ES) is no usage row: it is neither checked nor counted. The first 100 rows
  are read, and 4,000 characters of a cell. A feature that uses no component writes one line, `n/a — <why, in four
  words or more>`.
- **`spec_doctor` check `ui-design-system`.** It compares those rows with the registry and names each one that
  disagrees: a Reuse or Extend the registry doesn't list (with a "did you mean"), a New that is already listed, a New
  whose name is a listed one's with an affix or an edit away (`ButtonV2`, `NewButton`, `CustomCard`, `Buton` — unless
  its notes say why that component doesn't fit), a New without a reason, and a section with no row to check. It
  compares names: a new component under an unrelated name is the reviewer's to find. It is a warning; for a feature of
  **size m / l** it fails and **the design approval refuses it**, like Reuse & Integration (forceable with your
  consent). A project without a registry gets a warning that says how to create one, never a refusal — and so does
  one whose registry lists no component and declares no library that is one (a dependency of `package.json`, or a
  scoped package such as `@mui/material`): a registry that is library-only on purpose is checked like any other —
  name the library by its package for that (`@mui/material`, or `Material UI (@mui/material)`); a display name alone
  only warns, and the warning says which libraries it did not recognise.
  Saving design.md shows the disagreeing rows at once.
- **The task brief has a Design system part.** A task that builds a view gets the registry's entry of each component
  its design names (path, variants, notes), the New ones marked to build through the system, the names the registry
  doesn't list, and where the tokens live.
- **`spec_scan {designSystem: true}` / `dev-spec design-system [feature]`.** Read-only. Without a feature: the
  components and tokens the code holds and the registry doesn't (each as a row to paste; a component an unfinished
  feature declares New is listed apart — its finish adds it), the rows that name a code file of the project that is
  gone (a path with a blank or behind a markdown link is read; never "gone": a package such as `next/link`, an alias,
  prose or `n/a`, a path without a file extension, a root-level file, a path whose first folder no longer exists, a
  row that also names a file that is there), and the token files and UI libraries the registry doesn't name. With a
  feature: its rows against the registry and the **raw values** in its view files, each with its `file:line` (the
  first 50, with the total): a hex or `rgb()` colour — with the registry token of that colour when there is one —, a
  `margin: 13px` in a stylesheet, a `<style>` block (a `.vue` / `.svelte` / `.astro` / `.html` file's, styled-jsx's)
  or a CSS-in-JS template, a Tailwind `p-[13px]`. A size in a JSX `style={{…}}` object is not read, nor a token
  file — a source or its twin —, whole: a rule with a raw value written in the sheet that holds the tokens is not
  reported. A report that one
  of its bounds cut short (the 20,000-file walk, 20 token files, 100 files named like one, a token file longer than
  256K characters — named —, 1,000 tokens, the registry's first 500 rows, a feature's first 200 view files) names it
  in `limits` and never says the two are in sync; a bound that cut nothing is not said. In sync is said of NAMES — the
  registry lists every component, token, token file and UI library the scan found: a token whose value changed in the
  code, a token the code no longer declares and a token file that is gone are not reported.
- **`spec_finish` on a +ui feature of a project with a registry.** The raw values are a warning, never a blocker,
  when the registry holds tokens or names token files (otherwise there is nothing to replace them with). A READY
  written finish **adds the design's New components to the registry** — their path and `_From: <feature>_` —, so the
  next feature finds them there; that origin is what lets the feature's own design keep saying New, and a rename of
  the feature follows it.
- **The reviewers use it.** The implementer builds from the brief's part and reports a literal it keeps on purpose
  ("Raw values kept on purpose"); the final and converge reviews take the disagreeing rows and the raw values as
  candidate findings. `references/ui-design-patterns.md` has the whole loop under "The registry", with what the code
  scan reads and what it doesn't.

### Upgrade notes
- **Nothing is asked of work already approved.** A design approved before 1.35 is never flagged by `ui-design-system`,
  at any size; the check applies from a design's next approval. And a design approved under the check is never
  *failed* later because the registry moved on (a row renamed, another feature's finish): doctor warns, until the
  design itself is edited and approved again.
- **A +ui design not yet approved** gets a warning while the project has no registry
  (`dev-spec steering design-system.md` creates it). With one, the section must list its components as rows: a
  warning, and at size m / l the design approval refuses until it does. A design scaffolded by 1.34 holds the
  one-line section: add the table (`| Kind | Component | Why / notes |`).
- The registry is not part of an approval's fingerprint: adding a row never asks an approved feature to be re-reviewed.

### Tests
- `node mcp/test.js` 2351 assertions, `node cli/test-cli.js` 663 (was 2266 / 657).

## [1.34.1] — 2026-10-31

Test folders named in Portuguese or Spanish now hold tests.

### Fixed
- **A `testes/` or `pruebas/` folder is a test folder.** The plugin speaks Portuguese and Spanish, but its test-file rule
  knew only the English folder names (`test/`, `tests/`, `__tests__/`, `spec/`, `e2e/`). A Portuguese PowerShell project
  that keeps its runner in `Testes\Testes.*.ps1` (not Pester's `*.Tests.ps1`) had no test file at all:
  `trace_check {code: true}` read 0 files, every planned T-ID was "not in code", and the `tests` gate could only be
  forced. `teste/` and `testes/` (Portuguese) and `prueba/` and `pruebas/` (Spanish) now count, in any case, as a whole
  folder name only: `testemunho.js`, `contestes/` and `pruebasDeCarga/` stay code. The rule is the one the scan,
  coverage, the test-code scan, guard mode's tests phase and scope levels, the duplicate-code detector and the status
  line's tests gate share, so all of them see the same tests.

### Tests
- `node mcp/test.js` 2266 assertions, `node cli/test-cli.js` 657 (was 2264 / 657).

## [1.34.0] — 2026-10-28

A number needs its noise. The same prompt on the same eval set scores differently from run to run, and a load test can
pass by luck. The +ai rule "keep the new prompt if golden held or rose" was read from one run against one baseline run,
so a lucky draw could promote a prompt. Nothing in the references spoke of variance.

### Added
- **`eval-plan.md` (+ai) asks for the noise.** Two new lines under Baseline, in EN / PT / pt-BR / ES:
  - **Runs per score.** The baseline and every later score are the median of this many runs, with their spread
    (lowest–highest) written next to the score.
  - **Decision delta.** The smallest golden gain that counts as better. A smaller gain, or one inside the baseline's
    spread, is no change, not a win.

  Both are slots: the eval-plan approval refuses them until they are written, like the thresholds.
- **`load-test.md` (+saas) asks for the runs and the limit.**
  - **Runs per scenario.** Every run meets the budget, not only their average.
  - **Limit.** What stops the throughput going higher (CPU, a lock, a connection pool, the database, the network, the
    load generator itself), read from the resource use during a run that saturates the system, not guessed from the
    code. A steady run at a fixed rate is capped by that rate, so the scenarios list gains **Breakpoint** (the run
    that saturates the system).

### Changed
- **One rule for an eval score, everywhere.** Compare golden's median over the plan's runs with the baseline's median.
  Better: it rose by at least the decision delta and past the baseline's spread. Held: it stayed inside the spread,
  or rose by less than the decision delta. Worse: it dropped past the spread. The number of runs is fixed before
  running, never raised until a borderline result crosses.
- **The +ai prompt task** (SKILL.md) and **the task brief** (`spec_task_brief`: the prompt loop's definition of done
  and the eval rule of a task that touches an AI path, EN / PT / pt-BR / ES) run the harness as many times as the
  eval plan says, keep the prompt when golden is better or held and adversarial held, and record the medians and the
  spreads (`Eval delta: golden 84% (83–85) → 88% (87–89)`).
- **`/eval`** reports each set's median and spread over the plan's runs. `--set-baseline` still stores one run, and
  the harness prints its delta against it: the plan's Baseline holds the medians and spreads to judge on (the
  scaffolded `evals/README.md` says so too). A model
  migration compares medians of the same number of runs. **`/spec-review prompt`** reads "golden's median better or
  held", where it read "golden up".
- **`references/eval-suite-patterns.md`** has a new pitfall, "The new prompt scored 3 points higher": measure the noise
  once, score every candidate the same way with the response cache off, check that every run did the work. The merge
  gate blocks when golden's median drops past the baseline's spread (it read "drops > 2%"); a cache keeps a measured
  median, never the responses inside one measurement. **`references/load-testing-patterns.md`** adds the runs and the
  limit, and `references/verification.md`'s claims table a row for "better, faster, a higher score". The commit
  examples (`references/tooling-reference.md`, `references/track-checklists.md`) carry medians and spreads, and the
  demo project's load tests have the new lines.
- pt-BR writes "além de" for "para lá de" and "pool de conexões".

### Upgrade note
- An eval plan or a load test written before 1.34 has no such lines and is never flagged. Add them by hand to use the
  rule on a feature already planned.
- The bundled harness (`mcp/evals/run-evals.js`) still runs once per call: run it as many times as the plan says and
  write the median and the spread in the plan.

### Tests
- `node mcp/test.js` 2264 assertions, `node cli/test-cli.js` 657 (was 2263 / 657).

## [1.33.0] — 2026-10-28

Critical flows. A plain feature that redeems a coupon, books a slot or takes a payment never got asked what happens when
two identical requests arrive in the same millisecond, or when the payment webhook arrives twice. Those are the classic
failures of a vibe-coded app: a negative stock, a coupon used twice, a plan activated twice. Pair this release with
dev-guardian 3.8.0, released alongside, which detects weakened tests and trusting the client in the code.

### Added
- **The critical-flow question.** When the requirements or the design describe a read-decide-write flow — stock,
  coupons, a balance or credits, bookings, seats or slots, invites, quotas, checkout, payments, subscriptions — the
  spec has to say how the database keeps it right. One such word is enough; everyday senses (stock photos, photo
  credits, Vue slots, a credit-card field, a load balancer) are not. EN / PT / pt-BR / ES.
  - **`/clarify`** returns a new nudge, `critical-flow-unstated`, next to `consistency-unstated`.
  - **`spec_doctor` warns** `critical-flows` on the design until it answers. An answer is a database protection: a
    unique constraint, one conditional `UPDATE … WHERE` that checks the affected rows, `SELECT … FOR UPDATE`, a
    processed-events table keyed by the event id, an idempotency key. A read-only flow answers with one line under
    `## Critical flows`.
  - Skipped for a bugfix, a spike and a change, and with +dist or +api when their own concurrency section is in the
    design (from size m; at size s it isn't, so the question is asked).
- **A stricter test plan for critical flows.** `spec_doctor` warns `critical-flow-tests` until the plan has a row for
  the same request twice or two at once, and — when the spec is about users' own data — a row for another user's
  access. Rows the template wrote never count, and a bare "Retry" button is not repetition. The test plan's Strategy
  now says how: integration tests on the real route with a separate test database, mocks only for what is external.
- **`references/critical-flows.md`** — the recipes: the database first (constraint → conditional update → row lock;
  no Redis or queue unless the database can't), webhooks (signature on the raw body, a processed-events table,
  never rely on arrival order), idempotency keys on our gateway calls and our create endpoints, the server
  recomputing every price, discount and permission, and the tests that prove each.
- **The finish gate sees weakened tests.** With dev-guardian 3.8.0 or later, `finish --run` passes the feature's
  base, and dev-guardian reports a focused `.only` (blocking), a skipped or deleted test, removed assertions or a test
  script made to pass regardless. The merge summary names them ("weakened test"). An older dev-guardian runs exactly
  as before.

### Changed
- `spec-critic` checks critical flows (a database answer in the design, the rows in the test plan); the implementer's
  rule now reads "never skip, delete or weaken a test or an assertion to make it pass".
- Design and test-plan approvals record a `critical` stamp. Approvals made before 1.33 are never flagged by the new
  warns.
- pt-BR writes "cupom" and "cota".

### Upgrade note
- **Update dev-spec on every machine of a team before finishing a feature.** The project's `.specs/guardian.cjs`
  launcher changed: this version rewrites an older one by itself, but an older dev-spec reads the new launcher as
  changed and refuses the gate — and its suggested `init --guardian` would put the old launcher back.

### Tests
- `node mcp/test.js` 2263 assertions, `node cli/test-cli.js` 657 (was 2243 / 655).

## [1.32.2] — 2026-10-28

One more test that depended on where the repository is checked out. The plugin itself is unchanged.

### Fixed
- **A tool-description check failed in some checkout folders.** It looks for two sentences run together (`end.NEXT`).
  spec_complete_task's description carries the runnable CLI line with the plugin's own path, so a checkout in a folder
  named like `a.DFT…` failed it. The pre-push gate's temp worktree (`dev-spec-pre-push.<random>`) hit this when the
  random part began with three capitals. The check now reads the description without that quoted path. Both suites pass
  from a checkout in a folder named `a.DFTcheck`.

### Tests
- `node mcp/test.js` 2243 assertions, `node cli/test-cli.js` 655 (was 2243 / 655).

## [1.32.1] — 2026-10-27

The test suites, made safe and steady to run from a git hook. The plugin itself is unchanged.

### Fixed
- **A suite run from a git hook no longer acts on the repository.** git exports `GIT_DIR`, `GIT_WORK_TREE`,
  `GIT_INDEX_FILE` and the like to its hooks and to `git rebase --exec`'s command. Every test chain inherited them, so a
  test's `git init` / `git commit` in a temp repo of its own acted on the repository the suite was started from. The
  runner now drops every name `git rev-parse --local-env-vars` lists, on the git versions the Docker matrix runs too
  (git 2.39 adds `GIT_INTERNAL_SUPER_PREFIX`), as it already dropped the plugin's and Node's steering variables.
- **Two checks that failed only under load.** Both passed alone and failed now and then in a full parallel run.
  - The scan's budget over 300 nested `.gitignore` files took 11.3 s against its 10 s bound, and 1.4 s alone. It, and
    the hostile-`.gitignore` budget beside it, are measured once more on a timing-only miss, like the suites' other
    bounds.
  - The roadmap row cache's racy-window check counted cache hits under the default 3 s window. When two renders ended
    past the window, the file's stamp was rightly trusted and the check failed. It now freezes the clock and puts the
    window's edge between the hand-edited file's stamp and every other file's. Each render must then serve exactly the
    rows of the other two features, which also proves the per-file rule: the old check passed without it. A window
    holding every stamp must serve none. A project template rewritten with the same bytes, with the edge between it and
    every feature's files, must serve none either: the project-wide rule had no test before. The check also requires the
    default window to be wider than FAT's 2 s clock.

### Tests
- `node mcp/test.js` 2243 assertions, `node cli/test-cli.js` 655 (was 2243 / 654).

## [1.32.0] — 2026-10-25

A visual review gate for +ui work, and three smaller ideas, after Shopify's Helix (shopify.engineering/helix). A screen
can pass every test and still look nothing like its design. Until now no step compared the two.

### Added
- **The visual review of a +ui task.** Each state the task built is captured beside the view's reference, in the same
  state, viewport, theme and locale. A new agent, `spec-ui-reviewer`, sees only the two images, never the code. It
  starts without your CLAUDE.md and lists every difference with a severity and a place on screen ("header, right: the
  Save button").
  - **When:** on a +ui feature at size m / l or no size, for a task that proves a `[UI]` criterion, sits in the track's
    task block or names a view file (markup, a component, a stylesheet, a server template, an Android layout). It runs
    after the task's `_Verify:_` is green and before the code review; never on a red `_Expect: fail_` task.
    `spec_task_brief` returns `uiReview` to say so.
  - **Two images in different states** (one still loading, a dialog open in only one) are **INVALID**: both are captured
    again instead of failing the review.
  - **Blockers** are fix rounds, counted toward the task's 5. A **Major**, and at size l a difference only one of the
    two reviewers saw, is confirmed by a fresh reviewer first. A task is never ticked with one open.
  - **The reference is part of the approved design.** An implementer never edits it to make the review pass; a round
    whose diff touches it is sent back, and a reference that looks wrong goes to the user.
  - **Captures are files:** the project's own end-to-end setup or Storybook first, else headless Chrome or Edge. A
    browser tool that only shows the screen doesn't count, since the reviewer needs the files.
  - **It runs again** after any later fix round that changes what a reviewed view renders, including a fix for a code
    review finding.
  - **Never "passed" by default.** No reference, or no way to capture the screen, means the review did not run, and the
    checkpoint says so.
  - The protocol is the new `references/ui-review.md`. The +ui guide adds the reference to its design checklist, and
    suggests an HTML prototype the user approves when there is no design.
- **+ui's UI States section asks for the reference** each view is built against: a design export or an approved HTML
  prototype, and its path. It is a second line in the scaffold, so designs scaffolded before still read as template text.
- **More autonomy, on the user's word only.** The user can let subagent execution run past checkpoints ("go through US3",
  "run the rest overnight"). Every gate still runs, and a spec change still stops everything. At the checkpoint where
  it stops, every skipped checkpoint's summary is presented. The grant is a ledger line, never assumed; one found only in
  the ledger, from an earlier session, is asked again.
- **Learnings go to the steering.** Checkpoint feedback that holds for every later task ("money always as integer
  cents") is proposed as a steering amendment, so every later brief carries it. `/spec-review feedback` has a new class
  for it, **Project rule**.

### Changed
- **The skeleton first:** within a story, the first task builds the thinnest end-to-end path and each next task adds a
  layer, so a wrong early decision is still cheap to change. The critic's Readiness category checks it.
- **The critic's +ui check** asks for a reference per view. Without one, the visual review never runs.
- **The +ui finish check** names the visual review of each built state: passed, or why it was not run.

### Tests
- `node mcp/test.js` 2243 assertions, `node cli/test-cli.js` 654 (was 2240 / 654).

## [1.31.0] — 2026-10-25

Fresh reviewers, after google/elephant-goldfish-model (Apache-2.0). The session that wrote a spec knows why it says what it
says, so it can't see what the spec leaves out. A reviewer that starts with nothing can. 1.31 adds that kind of review
before a gate and before each subagent task, and asks the author to triage what comes back.

### Added
- **A cold read before a gate.** The spec critic has a `naive` mode. It reads the artifact and what the artifact links,
  and nothing else. It starts with **Understood as**: what is built, for whom, and why, in two or three sentences. Then it
  lists the terms never defined, the steps taken for granted, the vague mechanisms ("the system handles it") and the
  sentences two engineers would build differently. It checks the glossary and the steering before it flags a term.
- **The deep review, by size** (`/spec-doctor --deep`, and offered once per feature before the requirements approval at
  size m / l or no size — never at the classification gate). The reviewers depend on the size: at s the gate critic
  alone; at m or no size, the critic and a cold read; at l, two independent critics and a cold read. The cold read is
  only for `requirements.md`, `design.md` and `bug.md`. They are dispatched in one message, with none of the author's
  reasoning.
  - **The author triages every Blocking and Important finding.** Each one gets a call: **Fix** (with the exact edit),
    **Contest** (with the evidence; without it, it is a fix) or **Ask** (only the user can settle it). The user then answers
    one question: apply the fixes, go one by one, or leave it.
  - **One re-audit after the fixes, never two.** Whatever is still open goes to the user as it is.
  - The protocol is the new `references/critic-review.md`.
- **A pre-flight of each task brief** in subagent execution. Before the implementer is dispatched, the critic in `brief`
  mode reads only the brief, the files it names and the `CLAUDE.md` files the implementer loads. It lists every design decision
  the brief leaves open: a data shape, a signature or path to invent, a dependency to choose, an error case the criteria
  don't settle, a `_Verify:_` that can't run as written. The controller settles each one from the spec, rules on it, or
  sends it back to its phase. Before this, an open decision showed up only when the implementer came back NEEDS_CONTEXT,
  or never, when it chose alone.
  - `spec_task_brief` returns `preflight`: true at size m / l or no size, false for an xs change, size s, a spike, a +ai
    prompt task and a done task.
- **`spec_doctor` returns the feature's `size`** (no key when it has none). The deep review picks its reviewers by it.

### Changed
- **The critic and the verifier start without your CLAUDE.md** (`omitClaudeMd: true`, Claude Code 2.1.271 or later; older
  versions ignore it). The verifier reads a rule a finding cites from its file. The implementer, the simplifier and the
  reviewer keep the project's instructions.
- **The critic's gate checklist:**
  - **Readiness** at the plan gate: a task that leaves a design decision to the implementer is a finding.
  - **YAGNI:** it searches the code for each `New` row of the design's Reuse & Integration, and flags a cache, a queue,
    sharding or async processing with no measured need behind it.
  - **Completeness:** a change to stored data, a serialized format or a public contract with no migration or rollback path.
  - **Scope:** a design that treats a symptom instead of the cause.
  - No praise and no softening.
- **A drift points to the converge pass.** next_action's `drift` step, `/spec-report drift` and the upgrade audit said
  "decide: spec wrong, code wrong or harmless", from a baseline that only says a file changed. They now name
  `/spec-review <feature> converge`, which reads the code AC by AC starting from the drifted files. An AC it finds broken
  by a change nobody intended is a regression: `/spec-bugfix`, not a task appended to the finished feature; an intended
  one is a spec change. EN / PT / ES.

### Tests
- `node mcp/test.js` 2240 assertions, `node cli/test-cli.js` 654 (was 2238 / 654).

## [1.30.2] — 2026-10-14

dev-guardian 3.4.0's verdict, read in full. Pair it with dev-guardian 3.4.0, released alongside. Earlier dev-guardian
verdicts still read as before.

### Changed
- **A pass whose files no scanner analysed is no longer a plain pass.** These are files the project accepts in
  `.guardian/scan.yml`, such as a per-file Semgrep timeout.
  - The verdict says "N file(s) not analysed (accepted in .guardian/scan.yml)", in finish --run's output, the blocker
    label and the merge summary.
  - spec_finish warns, never blocks: review a change to those files by hand.
  - **The feature's own files are named:** "src/big.js is this feature's and was not analysed (accepted timeout)".
  - It reads dev-guardian 3.4's `accepted_gap_details` first, and dev-guardian 3.3's lines otherwise.
- **A changed accepted file has its own hint.** A file `accept_timeouts` lists but which changed since it was accepted
  (dev-guardian 3.4's `cause: "accepted_file_changed"`, an incomplete scan) gets "the acceptance no longer covers it —
  review the change by hand as if no scanner read it, or raise semgrep.timeout", followed by dev-guardian's own remedy.
- **A per-file Semgrep timeout's hint names `.guardian/scan.yml`:** raise `semgrep.timeout`, or list the reviewed file
  under `semgrep.accept_timeouts`. It used to say "run again / .guardianignore".
- **Stale `accept_timeouts` entries are a warning:** "N stale accept_timeouts entr(y/ies) in .guardian/scan.yml (…) —
  remove them, or a future timeout on that file is accepted unseen".
- **dev-guardian's coverage notes** (taint-analysis timeouts, never gating) are counted in the merge summary.
- **Coverage-gap lines are kept whole,** up to 1000 characters; "… but changed since BASE" was lost at 200.

### Fixed
- `init --guardian` names every `.gitignore` line dev-guardian's own block writes. `!**/.guardian/hooks-allowlist.json`
  and `!**/.guardian/scan.yml` were missing, so git ignored `.guardian/scan.yml` until dev-guardian wrote its own
  `.guardian/.gitignore`.

### Tests
- `node mcp/test.js` 2238 assertions, `node cli/test-cli.js` 654 (was 2234 / 652).

## [1.30.1] — 2026-10-14

Windows path spellings the guards did not read, and a faster engine, hooks and CLI.

### Security
- **The approval guard reads Windows' own spellings of a path in shell commands.** These were all allowed at deny:
  - **8.3 short names:** `cp evil SPECS~1/guardian.cjs`, `cp x SPECS~1/roadmap.json`, `echo x > GUARDI~1/BASELI~1.JSO`,
    `node …/DEV-GU~1.MJS baseline update`. This was a listed known limit.
  - **Trailing dots and spaces**, which Win32 drops: PowerShell and cmd.exe write `.specs\roadmap.json.` as `roadmap.json`.
  - **A folder's NTFS stream designation:** `.specs::$INDEX_ALLOCATION\roadmap.json` is written as `.specs\roadmap.json`.

  Each now decides like its long name, at ask and deny, with dev-guardian's check and without. An existing path is expanded
  through the file system; one that doesn't exist is read by the 8.3 rule, failing closed. Linux and macOS are unchanged:
  there these are other names.
- **A Write or MCP file tool into a new folder behind a short name** (`SPECS~1/newfeat/.state.json`) went through, because
  only two folder levels were read. The real path is now read from the deepest existing folder.
- **A glob onto dev-guardian's launcher** (`cp evil .specs/guard*.cjs`, `cp evil .s*/guardian.cjs`) counts as a write of the
  launcher when the guardian check is set.
- **Guard mode** asks for `echo x > src/MAIN~1.JAV` and PowerShell's `Set-Content src\a.ts. x`. Both used to be read as "no
  code".

### Changed
- **The engine loads faster.** The importers and the duplicate-code detector now load the first time they are used, not with
  every engine load. Engine load went 103 → 86 ms, and every hook's engine path is 8–29 ms faster: guard 195 → 167 ms, observe
  177 → 160 ms. Medians of 21 fresh processes, Windows 11, Node 26.
- **The Stop hook** no longer loads the Portuguese and Spanish tables in an English project: 205 → 189 ms on a closing
  message.
- **A CLI usage error no longer loads the engine.** `done`, `approve` or `trace` with no arguments: 228 → 108 ms. Across 256
  usage-error calls the engine now loads in 12 instead of 122, with byte-identical output.
- **The status line shows a change outside `.specs/` at the next render.** Before, a Phase 4 test file or a `.specs/` created
  nearer the cwd took up to 10 s to show. Cache hits cost the same.
- **SKILL.md is smaller:** 15,306 → 14,034 bytes, and it is loaded whole every time the skill fires. Lookup material moved to
  the references it already pointed to; every rule, Principle and routing line, and the description, are unchanged.

### Maintainers
- `mcp/lib/probe.js` holds Windows' readings of a path, in one copy (`shortNameOf`, `winPathTrim`, `realPathLoose`), and
  the ONE project resolver (`resolveProjectDir`).
- The lazy tier: `engine/index.js` has a `LAZY` list with named stand-ins until first use, and the module-rule checks
  understand it (architecture.md → The module rule). `inertOutsideCode` moved to markdown.js, the import tool lists to
  scaffold.js.
- The corpus carries the merged stop-gate lists (`i18n.stopGateLists()`).
- Test speed:
  - `handRoadmap()` / `cliIn()` in the MCP harness cut its summed time about 10 %.
  - 50 more whole-sentence pins now read their i18n entries; 35 remain on purpose.
  - A hook process that fails to start is reported, never a TypeError.
- The repository's `.gitignore` keeps dev-guardian's shared files (budgets.yml, hooks.config.json, hooks-allowlist.json,
  scan.yml), as dev-guardian 3.3 writes.

### Tests
- `node mcp/test.js` 2234 assertions, `node cli/test-cli.js` 652 (was 2227 / 650).

## [1.30.0] — 2026-10-13

Review 8 (security, engine, prose, maintainability and the dev-guardian integration) and review 9 (the merged release).
dev-guardian's finish gate is now verified rather than trusted, and the hooks can no longer be timed out. Pair it with
dev-guardian **3.3.0**, released alongside: its verdict carries `tool_version` and a kind and remedy for every coverage gap,
and 3.2.1 still works (with an "update dev-guardian" note).

### Security
- **The approval and edit guards can no longer be timed out.** A crafted command of about 120 K characters (`echo =.=.…`)
  kept the approval hook busy for 16.7 s, past its 10 s timeout, and Claude Code lets a timed-out PreToolUse hook's call
  through. Every scan a hook runs on a tool call's text is now linear: the approval pre-filter, the edit guard's path words
  and `find … -delete` check, the guarded-file checks and the trailing-slash trims. Shape tests (16 K vs 64 K hostile input)
  and an equivalence check against the old regexes on 20,000 random texts hold this.
- **A dev-guardian rule never stands in for the approval guard's fallback** (review 9). In 1.30's merged code, a command that
  began with a dev-guardian action (`dev-guardian baseline update; eval node … approve … --force`) skipped the "unreadable
  command" fallback and was allowed in projects without the guardian check. Filters now run as each reader returns, before
  the fallback, so every call decides like the same call without its dev-guardian part (tested in pairs). Without the check,
  `git checkout -- .specs/guardian.cjs` / `git restore` ask again, as in 1.29.1.
- **The gate's launcher is verified, never trusted.** `finish --run` checks `.specs/guardian.cjs` before it runs anything:
  - an edited, replaced or linked launcher is refused (`launcher-changed`), so nothing runs and nothing is recorded;
  - a missing one is refused as `no-launcher` (1.29 recorded it as "blocked");
  - a reported run of a changed launcher is refused too.

  The 1.29 launcher is recognised and replaced (`upgrade` flags it, `upgrade --apply` writes it), and `init --guardian`
  writes it again.
- **The launcher is no longer a trampoline.** `DEV_GUARDIAN_CLI` must name a file called `dev-guardian.mjs`. The launcher
  forwards only `scan`, `baseline`, `status` and help; anything else exits 3. An override it ran is named in the verdict and
  in the merge summary.
- **With the check set, more actions count as guard-downs** (ask or deny):
  - an agent-run `baseline update`;
  - an agent's write of `.specs/guardian.cjs` or `.guardian/baseline.json`;
  - `.guardian/` as a whole: copying into it, `rsync`, `tar -C`, moving onto it, removing it, a git restore, or an MCP move;
  - a gate run under its own `DEV_GUARDIAN_CLI=` or `CLAUDE_CONFIG_DIR=`.
- **A contradicted gate never passes.** A run whose JSON report disagrees with its exit code is refused
  (`report-mismatch`), and so is a pass with no readable report (`report-missing`). Report text can no longer inject lines
  into the merge summary or the blocker.
- **Nested projects are judged by their own guard.** A call naming another project's `.specs/` or `.guardian/` is judged
  with that project's level and meta, and the strictest answer wins.
- **Guard mode: removing a code folder asks.** `rm -rf src`, `rm -rf src/*`, `rmdir /s`, `rd /s`, `Remove-Item -Recurse`,
  `find src -delete` and `mv src old` now ask like editing a code file when the folder holds code. node_modules, dist, build,
  docs and empty folders stay silent.
- **Upper-case MCP file tools reach the approval hook.** Another server's `mcp__x__FILE_WRITE` never did, because the
  hooks.json matcher was case-sensitive.

### dev-guardian's finish gate
- **It finds the right dev-guardian.** It reads Claude Code's `installed_plugins.json` first, preferring a project-scoped
  install over the user's. Failing that, it searches the plugin cache by semver only: a commit-hash folder no longer reads as
  version 9, and `.orphaned_at` folders are skipped.
- **Never `baseline update` to accept one finding.** Every hint now says: fix it, or let the user suppress the ONE reviewed
  finding inline with a reason (`nosemgrep: <rule> -- <reason>`, `# nosec`). `baseline update` accepts every current
  finding, the feature's own included.
- **"No baseline" is said.** The head line and the blocker say "every existing finding counts as new" and how to record a
  baseline on the base commit. `init --guardian` says so at once, with the runnable `node .specs/guardian.cjs baseline update
  --project .`.
- **An incomplete scan says what to do, by kind.** dev-guardian 3.3's `coverage_gap_details` give the kind; dev-spec says
  "install" only for a missing tool, "commit a lockfile" for a missing lockfile, and so on, falling back to dev-guardian's
  own remedy.
- **"Update dev-guardian" is said** when its report names no version or one below 3.2.1, or when it can't load a package.
- **From Claude Code, run the gate with the CLI.** The blocker says to run `finish <feature> --run` with the Bash tool's
  `timeout: 600000` (or in the background), because the scan can outlast 2 minutes and its report 30,000 characters. Over
  another MCP client, a dev-guardian 3.3 `--compact` report is accepted.
- **`init --guardian`:**
  - It says the gate is project-wide: every machine that finishes needs dev-guardian and its scanners.
  - It says which `.gitignore` lines dev-guardian's outputs need; dev-spec never writes outside `.specs/`.
  - It is atomic.
- **Evidence:** `.guardian/reports/` no longer makes a run "dirty".
- **A feature created from a backlog item keeps its note.** `removedFromBacklog` is `[{name, note}]`, and the note lands as
  an HTML comment in the new spec, so a guardian-improve seed's metrics reach requirements.md.

### Changed
- **`_Implements:_` is part of every tasks template.** tasks.md, change.md (xs) and the bugfix's fix task carry an
  `_Implements: [path of the code it creates or changes]_` slot. The tasks approval refuses the slot left in, including one
  inside backticks. The duplicate check, the drift baseline, the scope guard, overlaps and dev-guardian's `[this feature]` all
  read it. Before, a filled xs change could finish with 0 implementing files and every one of those saw nothing. `finish` warns
  (never blocks) when no task names a file, and names change.md or tasks.md as the case may be.
- **The skill fires on more requests:** resuming a feature (where it stands, the next task), changing an approved spec, and
  a spike. Six triggering and three near-miss evals were added; `claude plugin eval` (triggering + negative, CLI 2.1.292,
  Windows): **21/21 cases at 1.0** (63 runs, $6.43).
- **The prose:**
  - SKILL.md, AGENTS.md and the Cursor / Windsurf / Copilot / Gemini rule files require `_Implements:_`.
  - An explicit `/spec` on a small change is Spec mode at size xs, never Vibe.
  - A security or quality review of a diff goes to dev-guardian's `guardian-review`, and spec conformance to `/spec-review`.
  - The bugfix flow offers dev-guardian's `bug_hunt`.
  - The phase guide holds the sizes, so a `/spec` start reads about 33K characters instead of 60K, and it says the m / l
    Reuse gate refuses the design approval.
- **Translations.** Brazilian Portuguese loses its European residue in the 1.28/1.29 strings. Spanish says "funcionalidad"
  for a feature and "fichero" for a file.
- **`/roadmap` and `/spec-report`** no longer pre-approve a tool that writes.
- **The status line** reuses its last render while nothing under `.specs/` changed (at most 10 s): 194 → 80 ms per render.
- **CLI help** (`help <cmd>`, `--help`, an unknown command or a mistyped flag) no longer loads the engine: about 165 → 80 ms.

### Fixed
- **The duplicate detector:**
  - It no longer reports multi-line import blocks (Go, TS/JS, Python, Rust, CommonJS) or notebooks.
  - It reads PHP `#` comments and JS/TS regex literals correctly.
  - It skips a file as generated only when the file carries a generator's header.
  - It reads at most 32 MiB of source and says when the result is partial (200 files × 500 KB: 634 MB → 280 MB).
- `budgets.yml` is read as dev-guardian reads it.
- The hidden aliases `spec_catalog` / `spec_changelog` return the document again.
- `spec_doctor`'s `clarifications` check agrees with the design approval.
- MCP and the CLI's `--json` answer the same on more edges: blank `status`, `ears --text ""`, bad enum values with
  `invalid-arguments`, and `approve` without a phase.
- In-process CLI calls run one at a time and no longer leak their environment or working folder.
- Counts read "1 file", "1 place", "1 block".

### Maintainers
- New engine module `engine/guardian.js` (24 modules). **A launcher edit is a release item:** add the old text's sha1 to
  `GUARDIAN_LAUNCHER_PAST`.
- `mcp/lib/probe.js` holds the ONE copy of the guards' shared readings, the CLI's switch list and its did-you-mean. Every
  hook exports `decide()`, and the MCP suite runs hook tests in-process (`hookIn`).
- `enumArg` is the one enum reader. `nextAction` runs a step registry (`NEXT_STEPS` / `FINISH_STEPS`). 37 commands take their
  options from `operations.js` `cliOptions()`.
- The test suites:
  - The runner drops `NODE_OPTIONS` and the other Node variables.
  - Every chain gets a neutral temp folder.
  - The times file is per checkout and pruned.
  - `runAsync` / `spawnAsync` run `--run` calls in-process, so the CLI suite is about 21 % faster.
  - The Docker matrix is 18 / 22 / 24 / 26.
  - `npm run release:counts` writes the totals below from a real run.

### Tests
- `node mcp/test.js` 2227 assertions, `node cli/test-cli.js` 650 (was 2191 / 639).

## [1.29.1] — 2026-10-12

### Changed
- **"Close the feature" reaches the skill.** The skill's description now names closing a finished feature — its checks,
  dev-guardian's gate included, then a local merge. Tested in a real Claude Code session with plain Portuguese ("A feature
  checkout está pronta. Fecha-a."): the agent reached `spec_finish`, ran dev-guardian's gate itself, recorded the failed
  run and refused to close on a SQL injection in the feature's file — but loaded the skill in only one of two runs (the
  other went straight to the tools). New triggering evals `trigger-finish-pt` / `-es`; the triggering + negative suite
  with `claude plugin eval` (CLI 2.1.292, Windows): **12/12 cases at 1.0** (36 runs, $3.64) — the two new cases fire 3/3,
  every near-miss (a trivial fix, `requirements.txt`, `eval()`, one LLM call, an unrelated question) stays silent.

### Tests
- `node mcp/test.js` 2191 assertions, `node cli/test-cli.js` 639 (unchanged — one assertion now also requires the
  description to name closing a feature).

## [1.29.0] — 2026-10-12

dev-guardian at the finish line. With dev-guardian (3.2.1+) installed, closing a feature can run its security and quality
gate as recorded evidence — not as an instruction the model may skip.

### Added
- **The `guardian` project check** — `dev-spec init --guardian` (`spec_init {guardian: true}`; `--guardian off` removes it)
  stores `node .specs/guardian.cjs scan --project . --fail-on high --format json` in `meta.checks`. `.specs/guardian.cjs` is a
  small generated launcher that runs the **newest installed dev-guardian** (`DEV_GUARDIAN_CLI` first, then the plugin
  cache's newest version), so the check survives updates of both plugins; it runs the same under bash, cmd.exe, Windows
  PowerShell and pwsh. Removing or replacing the check is a guard-down for the approval guard.
- **`/spec-finish` runs it** (`finish --run`): dev-guardian gates against `.guardian/baseline.json`, so only a **new**
  finding at or above high blocks the finish — historical debt never does. The blocker lists the findings with the
  **feature's own files first**, marked `[this feature]` (`src/checkout.js:4 github-pat (high) [this feature]`), and says
  how to proceed: fix it, or — only when you accept one — record that in dev-guardian (`dev-guardian baseline update`, or a
  suppression), never by forcing the finish. An incomplete scan (a scanner missing) and a configuration error are named as
  such and keep the check failed. Over MCP the agent runs the command and reports it with `spec_finish {evidence}` (its JSON
  report included); the verdict is the same on both surfaces.
- **The offer**: `init` and `spec_upgrade` notice dev-guardian (installed, or a `.guardian/` in the project) and offer
  `init --guardian` — never turned on by themselves (the scan takes minutes and needs its scanners).
- **dev-guardian's duplication budget**: with `quality.duplication_pct` in `.guardian/budgets.yml`, `dev-spec dupes` /
  `spec_scan {duplicates: true}` shows the project's duplicated-code share beside it (and says the two measures are close,
  not identical); `/spec-finish`'s duplicate warning mentions it when the project is over.
- **A cross-plugin contract**: a test holds the dev-spec names dev-guardian calls (`spec_roadmap_edit`, `spec_create`,
  `spec_init {guardian}`, `/spec`, `/clarify --grill`, `/spec-finish`, `init --guardian`, `backlog add`) to the LISTED
  surface; dev-guardian 3.2.0+ keeps the mirror test (3.2.1+ for the gate: 3.2.0's CLI could not run its scan from a
  plugin install). (dev-guardian ≤ 3.1 handed improvement seeds to `spec_backlog`, a
  hidden alias since 1.26 that Claude Code can't call — fixed on its side in 3.2.0.)

### Fixed
- `references/improvement-specs.md` named a `.guardian/perf-budget.yml` that doesn't exist and budget keys dev-guardian
  doesn't have; it now names the real `budgets.yml` keys and where size / coverage thresholds come from instead.

### Tests
- Test chains also drop `DEV_GUARDIAN_CLI` and point `CLAUDE_CONFIG_DIR` at an empty folder, so a maintainer's installed
  plugins never change results.
- `node mcp/test.js` 2191 assertions (was 2182), `node cli/test-cli.js` 639 (was 633).

## [1.28.0] — 2026-10-12

Reuse, checked by the engine. Until now "don't repeat existing code" was prose only — the implementer searches before it
writes, the reviewer calls a duplicate Important, the design's Reuse & Integration was a warning. 1.28 measures it.

### Added
- **The duplicate-code detector** — `spec_scan {duplicates: true, name?, minLines?, tests?}` · `dev-spec dupes [feature]
  [--min-lines N] [--tests] [--json]`. With a feature: the code its tasks' `_Implements:_` name, compared with the rest of
  the project — each place that repeats **existing** code (`file:from-to ↔ file:from-to`), and repeats **within** the
  feature's own files. Without one: the project's top repeated blocks. Language-agnostic: windows of `minLines` code lines
  (default 6, 4–100) with comments (C-like, `#`, `--`, markup, Lisp, …), blank, brace-only and import lines left out and
  string contents kept — a copy with renamed identifiers on its first line, other comments and another indentation is
  found; two blocks that differ only in their strings are not. Test files are left out unless `tests: true`; generated,
  minified and very large files are skipped; at most 5,000 files (`truncated`). This repository: ~0.1 s; a 5,000-file
  project: ~2 s.
- **`/spec-finish` warns** (never blocks) when the feature's code repeats existing code: how many places, the first three,
  and the call that lists them all; repeats inside the feature are counted and pointed at the simplification pass.
- **The review flow starts from it**: `/spec-review` (branch, converge, simplify) and `/executeTask --subagents`' final
  review run the detector first — its `existing` runs go to the reviewer as candidate findings, its `within` runs to the
  simplifier; each is still verified by `spec-verifier` before it costs a fix round, and a copy the spec asks for or the
  report lists under "Duplicated on purpose" is not a finding.

### Changed
- **Reuse & Integration is a gate for sizes m / l**: the design approval of an m / l feature is refused while its Reuse &
  Integration section is unfilled, and doctor's `design-reuse` fails there (forceable like every gate, with your consent).
  It stays a warning for xs / s, unsized features, bugfixes, spikes and changes. Approvals made before 1.28 are never failed
  retroactively; `spec_upgrade` lists the m / l features whose next design approval will need the section.
- The plugin's own duplication guard (1.27.1) now runs the engine's detector — one implementation; what it reports on the
  plugin's sources is only the two allowlisted link lists.

### Tests
- `node mcp/test.js` 2182 assertions (was 2171), `node cli/test-cli.js` 633 (was 631).

## [1.27.1] — 2026-10-12

The plugin's own repeated code, gone. Measured as lines inside a window of 6 normalized code lines that appears twice:
0.9% of the sources at 1.27.0 → 0.2% (the hooks 13.2% → 0%); what is left is deliberate (the module rule's link lists, the
code examples inside the PT / ES templates, two parsers' section loop).

### Changed (maintainers — behaviour unchanged)
- **One hook runner**: the six hooks share `hook-utils.js` `runHook(main)` / `finish()` (stdin, the 2 s safety net, a
  partial payload, flush-then-exit) instead of six copies; every pre-filter still runs before anything heavier loads.
- **One copy each**: the network-path test, `~` / `${VAR}` reading and the edit-target readers live in `mcp/lib/probe.js`
  (the engine and the hooks read them there); one merge-summary writer; one reading of a tool's `lang` option (it had three
  copies); one walk to a git repository; one impact diff; one create runner for `create` / `bugfix` / `spike`; one
  did-you-mean; one starter-write containment check.
- **A duplication guard**: `mcp/tests/16-conventions-duplication.js` fails when a block of 8 or more code lines appears
  twice across `mcp/lib`, the server, the CLI, the hooks and the scripts, naming both places; its allowlist states a reason
  per entry and fails when an entry no longer matches.

### Fixed
- The merge driver's check of a `.git` file it can't read now reads it as "no repository" instead of throwing.

### Tests
- `node mcp/test.js` 2171 assertions (was 2170), `node cli/test-cli.js` 631 (was 630).

## [1.27.0] — 2026-10-10

Structure, no new features. The seventh review's architecture pass found a split monolith: one 2,000-name global namespace,
a CLI that was a 1,329-line `switch`, CLI ↔ MCP parity kept by hand in comments, i18n builders copied three times, four
definitions of "is this a dev-spec project?", a 400-line doctor. Every result stays the same — each refactor was checked
against snapshots of its outputs (61,836 i18n renders, 20,648 approval-gate results, 744 CLI help/usage outputs) and the
two suites.

### Changed
- **The CLI is one command table and one call**: `cli/dev-spec.js` 2,676 → 44 lines (the entry point); `cli/commands.js`
  (52 commands: options, help, completion and handler in one entry — the help, the flag tables and the completion model are
  derived from it), `cli/main.js` `main(argv, io)`, `cli/run.js` (the `--run` executor and process-tree kill, unit-tested),
  `cli/git.js` (one git runner: `GIT_OPTIONAL_LOCKS=0`, `GIT_TERMINAL_PROMPT=0`, a 64 MB buffer, a 30 s timeout). The
  completion scripts list the same rows in the table's order (re-generate a saved one to get the new order).
- **One operations table** (`mcp/lib/operations.js`): 40 operations naming the MCP tool, the CLI command(s), the engine
  function and every argument ↔ flag ↔ option with its default; the server's 32-case dispatch is gone and the CLI runs its
  operations through it. `createFeature` and `completeTask` also take an options object.
- **One check registry**: `spec_doctor` (400 → 3 lines) and the approval gates read the same 49 check entries
  (`DOCTOR_CHECKS` / `GATES`); `next_action` reads the doctor's context instead of recomputing it (~9% faster on 40 features).
- **One dev-spec project rule** (`mcp/lib/probe.js`, zero-dependency): the hooks, the status line, the CLI's completion and
  the engine read it — a `.specs/` holding `roadmap.json`, `steering/`, a generated `ROADMAP.md` or a feature folder with its
  `.state.json` or `classification.md`. A `.specs/` holding only a classified feature is now a project everywhere (the guard
  and the status line didn't see it); the Stop and plan hooks no longer count dot folders.
- **The engine's module boundaries**: the shared namespace 2,083 → 856 names (each module exports only what crosses a
  boundary), 13 dead declarations and 26 unused links removed, and a test fails on a new unused export or link.
- **i18n**: nine builders (requirements, design, tasks, test plan, classification, checklist, the track blocks, the approval
  guard's action) are written once in `mcp/lib/i18n.js`; the locale files hold strings; one test checks the EN / PT / ES key
  trees, value kinds and function arities (2,800 keys).

### Performance
- **The Stop gate's two-byte cliff is gone**: a closing message with an em dash, a curly quote or an emoji made the claim
  scan ~110 ms slower (V8 compiles each regex again for two-byte strings); it now scans a one-byte projection with the same
  answers (checked on 3,023 messages) — the engine's scan 122 → 49 ms, a fenced one 145 → 19 ms.
- **The CLI suite runs ~3× faster**: 1,723 of its 1,970 CLI calls run in-process.

### Fixed
- At `approvalGuard: deny`, the prompt for a command the guard can't read (`{approve,}`, a glob, a fed script) said
  "meta.approvalGuard: ask — … init --approval-guard deny refuses agent approvals outright" in a project already at deny; it
  now names deny and says the guard asks because it can't read the command (EN / PT / ES; the hook's fail-closed prompt too).
  Found by the release's end-to-end run in Claude Code.

### Docs and tests (maintainers)
- The maintainer notes state the current rules first (~51% of the words) and keep each rule's history in a `## History`
  section at the end; the layout lists the 1.27 modules. ~2,430 release / review tags left the code comments.
- Test files are named by topic, not by review round (29 renamed or merged; area 18 is "cross-area").
- Two date checks compared the local calendar date with UTC and failed between the two midnights — fixed.

### Tests
- `node mcp/test.js` 2170 assertions (was 2146), `node cli/test-cli.js` 630 (was 615).

## [1.26.0] — 2026-10-09

The context diet. The seventh review measured what the plugin costs a session before it does any work: 15 of its commands
had lost their description in the user's own skill listing (the listing's budget is 1% of the context window, shared by
every installed plugin), `/spec <idea>` read ~24,000 tokens before writing a line, and tools/list was ~19,000 tokens. Every
rule stays; what the model loads shrinks. **Commands were renamed** — see "Upgrading" below.

### Changed
- **55 slash commands → 22**, and only `/spec` and `/spec-bugfix` are model-invocable — every other one is the user's to type
  (`disable-model-invocation`), so its description costs nothing in the listing: **5,718 → 776 characters** model-visible
  (with the skill's description). Command files 185 KB → 50 KB: each says what it routes to, the one tool call and the rules
  that matter; the catalogues live in the tool results and the references. Read-only commands pre-allow their read-only
  tools (`allowed-tools`). `/spec-tour` proposes size `xs` (one `change.md`, one plan approval) and passes the size it confirms.
- **The MCP surface: 38 tools / 75,909 characters → 32 / 43,316** (30 / 41,392 in the Claude Code plugin, where the hooks do
  `spec_stop_check`'s and `spec_log`'s job — they stay callable). `spec_list` → `spec_status` without a name;
  `spec_backlog` / `spec_depend` / `spec_milestone` → **`spec_roadmap_edit {kind}`**; `spec_catalog` / `spec_changelog` →
  `spec_export {format: "catalog" | "changelog"}`; `spec_coverage` → `spec_scan {coverage: true}`. **The old names still
  work** (hidden aliases, validated against their old schema). Descriptions keep the rules (evidence before claims, approvals
  are the user's) and drop the catalogues.
- **Lean replies**: `spec_export` without `write` returns `{bytes, preview, hint}` (pass `includeBody: true` for the
  document — a template-only feature's reply 25k → 3k characters); catalog / changelog carry their markdown only with
  `includeBody`; `spec_upgrade` and `spec_templates` carry no `lines` (the CLI renders its human output from the structure).
  The CLI's `--json` stays equal to the MCP result, so `export` / `catalog` / `changelog` take `--include-body` for the
  document.
- **SKILL.md 31.6 → 14.7 KB** (mode first, one table of phases, each rule once — the per-phase detail moved to
  `references/phase-guide.md`); its description 1,011 → 553 characters (intents, not trigger lists); the classification
  matrix 63.5 → 14.7 KB (the classifier's internals moved to the maintainer notes). Starting `/spec <idea>`: ~24,000 →
  ~6,000–8,000 tokens.
- **Agents**: a new **`spec-verifier`** (the reviewer's per-finding verify mode, now its own 3 KB agent); descriptions 2,586
  → 1,162 characters; `spec-critic` inherits the session's model.
- **AGENTS.md 36.4 → 13.4 KB** (Codex reads 32 KiB across all its AGENTS.md files); the Cursor and Windsurf rules are
  agent-requested instead of always on.
- **README**: English, 306 lines, quick start first (a size-xs change end to end in 5 minutes); `README.pt.md` and
  `README.es.md` in their own files; INSTALL.md 412 → 255 lines with a troubleshooting section. Release history lives here.

### Upgrading from 1.25 or earlier
- `/spec` absorbs `/next-action`, `/classify`, `/createSpec`, `/design`, `/testPlan`, `/evalPlan`, `/writeTests`,
  `/createTask` (`/spec [feature] [phase]`) · `/clarify [--grill]` absorbs `/grill` · `/approve --through` absorbs `/spec-ff`
  · `/executeTask commit` absorbs `/spec-commit` · `/roadmap depend | backlog | milestone` absorbs `/depend`, `/backlog`,
  `/spec-milestone` · `/spec-review branch | converge | simplify | feedback | prompt` absorbs `/prReview`, `/spec-converge`,
  `/spec-simplify`, `/spec-review-feedback`, `/promptReview` · `/spec-change impact | decide | track` absorbs `/spec-impact`,
  `/spec-decide`, `/add-track` · `/spec-report catalog | drift | metrics | changelog | export` · `/spec-adopt scan | reverse |
  coverage | import` · `/spec-setup init | guard | statusline | superpowers | templates | tracks` · `/eval run | baseline |
  migrate` absorbs `/migrateModel`. Unchanged: `/spec-bugfix`, `/ds`, `/dss`, `/dsx`, `/spec-doctor`, `/spec-status`,
  `/spec-finish`, `/spec-spike`, `/feature`, `/spec-upgrade`, `/spec-tour`.
- Update the installed plugin: `/plugin marketplace update dev-spec-driven-marketplace`.

### Tests and build (maintainers)
- **Hermetic test chains**: every chain runs in a fresh temp folder without the shell's steering variables
  (`SPEC_PROJECT_DIR`, `CLAUDE_PROJECT_DIR`, `DEV_SPEC_*`) — a `.specs/` or an exported variable in the maintainer's shell
  no longer changes results (it failed 125 + 205 assertions before).
- **`all()` / `eq()`**: a failing assertion names the condition that failed; 201 large conjunctions converted.
- Timing-bound checks measure once more on a miss; a hung chain is killed by a watchdog; a failed spawn under memory pressure
  is retried.
- The generated corpus and stop-claim filter carry no version stamp — a release no longer rewrites them; `npm run check`.

### Tests
- `node mcp/test.js` 2146 assertions (was 2132), `node cli/test-cli.js` 615 (was 610).

## [1.25.1] — 2026-10-09

The seventh review: eight read-only reviewers (security, MCP/CLI, hooks, two engine passes, prose, i18n/docs, architecture),
then six fix branches — 75 findings, each with a regression test. **Requires Claude Code 2.1.139+** (hooks run in exec form).

### Security
- **The approval guard reads what a shell is fed.** At `approvalGuard: ask / deny`, text piped into a shell
  (`echo "… approve …" | bash`, `bash <(…)`, `source <(…)`, `xargs … sh -c`, `iex`, PowerShell `@('approve',…)`) is read as
  that shell's script — a visible approval is denied, an invisible one (`curl … | sh`) asks. A subcommand that could expand to
  an approval (`{approve,}`, `appro?e`) asks.
- **Writes and removals under `.specs/` with globbed or indirect targets are a guard-down** (`.specs/roadmap.jso[n]`,
  `$D/roadmap.json`, `find … -delete`, `git clean`, `rm -rf .specs/*`, `rsync`, `tar -C`, `unzip -d`, `robocopy`, `sed -i`,
  `awk -i inplace`, PowerShell pipelines into `Remove-Item` / `Set-Content`, `[IO.File]::WriteAllText`…); an unknown program
  run on `.specs/`, `roadmap.json` or a `.state.json` asks; a `.specs/` holding features but no `roadmap.json` fails closed.
- **Links into `.specs/`** (`ln -s`, `mklink`, `New-Item -ItemType Junction|SymbolicLink`, `subst`) are a guard-down, and
  Write / Edit resolve the target folder's real path.
- **Another MCP server's file tools** (`mcp__*__write_file`, `edit_block`, `move_file`…) go through the approval guard when
  they name `.specs/`.
- **One `projectDir` parser** for the hook and the server: a `file://` URI no longer slips past the hook at `ask`; a leading
  `~` is the home folder on every surface (it created a folder named `~`).
- **The approval hook fails closed**: an engine error on a guarded project answers `ask` (it exited 0 — allow).
- **`spec_import` reads only the project's documents**: never a hidden folder (except `.kiro/`, `.cursor/`, `.fluidplan/`,
  `.agent/`, `.claude/plans/`), never a non-document, never another folder's files over MCP unless it is a dev-spec project
  (it returned any file on disk in its `preview`).
- **Misspelt nested MCP arguments are refused** at any depth with a did-you-mean (`tasks[0].verfy` wrote a task with no
  `_Verify:_` that then ticked as verified); nested `required` and `minItems` are enforced.
- **Terminal control characters** from spec text are stripped from the CLI's human output; `done --run` / `finish --run`
  refuse a command holding them, and doctor fails `verify-control` (a cloned tasks.md could show `$ npm test` while running
  something else).
- **Observed evidence warns when unguarded**: `init` and doctor (`observed-unguarded`) say observed mode is only as strong as
  the approval guard.
- `merge-state --install / --uninstall` never write through a linked `.gitattributes`; the eval harness's baseline goes through
  the `.specs/` write gate.
- **An honest threat model**: INSTALL, README, `/spec-guard` and the references now say the guards stop accidents and casual
  workarounds, not a determined agent with a shell, and list what still gets through.

### Fixed
- **Guard mode sees shell writes** (`sed -i`, `cat > src/a.ts`, `Set-Content`…) and a monorepo's nested `.specs/`.
- **A whitespace-only edit** of approved tasks no longer makes the guard, the traceability matrix, the tests sign-off or the
  rework count disagree with `next_action` (one `approvedContentSame` test for all of them).
- Tasks a track adds never reuse a removed task's number (and inherit its evidence or tick).
- An `_Expect: fail_` task whose re-run crashes is unverified; a dangling `npm test &&` proves nothing.
- The implementer's stop gate reads exit codes per run — a failing `_Verify:_` run next to a passing lint no longer passes.
- Mistyped task lines (`- [ ] 2 B`, `[~]`, a quoted task) are reported as unread instead of swallowed into the task above;
  setext phase headings are read; a bugfix's fix is gated before the root cause wherever it sits.
- `writeFileAtomic` fsyncs before the rename and never falls back to a truncating in-place write.
- **Calendar dates are the local date** (they were UTC: a write between 00:00 and 01:00 in Lisbon was dated the day before).
- A lock being released on Windows ("delete pending") is waited for, never refused as a link.
- **Readers**: an inactive track's marker hides a heading only when it leads it, and trace names what it hides
  (`inactiveAcs`); `[]` / `[...]` in a real criterion are no placeholder; pipe-less test-plan tables, a Test ID column that is
  not the first and `### T-01` entries are read; EARS reads setext headings; CR-only files read as lines; an annotated
  `_Implements:_` path is the path; spec-kit FRs no scenario covers are named; importers read setext headings; a pack's `\|`
  stays in its cell.
- **Classifier**: AI products (ChatGPT, Ollama, LangChain, Hugging Face, Bedrock, pgvector, Stable Diffusion…), training and
  prediction give +ai; everyday words no longer switch tracks on ("claude monet", "the mistral wind", "photo credits",
  "therapy session", "a cron expression helper"); "no more X" is a replacement, "without X … incomplete" keeps the track; a
  small change (a clearer error message, a changed default) is sized `xs` (`small-change`).
- [AI] Fallback & Degradation is no longer satisfied by an unrelated "Fallbacks" heading.
- **Scan**: Spring Boot entry points only in `.java` / `.kt`, test files are never entry points, "node" not "node ()".
- **Stop gate**: a claim must be about the work — "I verified that the bug is in the parser", "Done. I updated the README",
  "Concluí que…", "Listo, aquí tienes…" no longer cost an extra turn; "Work complete — ready to merge" is now caught.
- **MCP**: a late `roots/list` answer is used; `destructiveHint` is true on the 11 tools that remove or overwrite; every
  feature-resolver refusal carries a stable `code` (`feature-not-found`…); `spec_log` reads the range the CLI reads.
- **CLI**: `--json` usage errors carry stable codes; an unknown `-x` is refused; `next --max` is capped at 8 like MCP.
- **The status line** command printed by `--print-config` follows the newest installed plugin version (it broke on update).
- **pt-BR**: every track tag, European residue ("ligação", enclisis, "porque" asking why) and "começa por"; PT writes
  `{{variables}}`; ES says "fichero" for a file.

### Performance
- **Hooks run in exec form** (`"command": "node", "args": [...]`): no shell per spawn — 65 ms instead of 114 ms (Git Bash)
  or 441 ms (Windows PowerShell). **Requires Claude Code 2.1.139+.**
- The observe hook runs in the background (`async`); SessionStart and the status line probe for a dev-spec project before
  the engine loads (157 → 61 ms, 140 → 61 ms in a repo without one); the observe pre-filter skips placeholder `_Verify:_`.
- The traceability matrix builds its indexes once (2,800 stories: 5.5 s → 0.47 s).

### Docs
- The maintainer notes cite live identifiers (a test checks every backticked name), list all nine section tables, and drop
  `readline`; model-facing prose names `spec_approve` for approvals (`/approve` is the user's), `/grill` is self-contained,
  version archaeology is gone from SKILL.md and the commands.

### Tests
- `node mcp/test.js` 2132 assertions (was 2052), `node cli/test-cli.js` 610 (was 599).

## [1.25.0] — 2026-10-09

Five ideas from the sixth review's product pass: a git branch per feature (as spec-kit's `/specify` does), the decision
log as Architecture Decision Records, Kiro steering and Cursor rules brought along, a dry run for every import, and shell
completion for the CLI.

### Added
- **A git branch per feature** — `spec_create {branch}` / `dev-spec create|bugfix|spike --branch [<name>]` starts a
  feature on its own branch (`feature/<slug>`, `fix/<slug>`, `spike/<slug>`, or a name you give, validated before anything
  is written) and records it in `.state.json` with the branch and commit it started from. The CLI runs `git switch -c`;
  over MCP the tool returns `branch.command` for the agent to run — the engine never runs git (it reads `.git` as files).
  An existing branch of that name is never adopted or switched to; the CLI exits 1 when the feature doesn't end up on its
  branch (outside a repository, the name taken, git failing) — the feature is created all the same. `spec_status` and
  `spec_next_action` name the branch (next_action says to switch first when HEAD is elsewhere), `spec_finish` names it and
  its base in the merge summary and in the two local options, and `dev-spec log` reads only the commits since the feature's
  start (`<base>..HEAD`). The git merge driver keeps the earlier record.
- **The decision log as ADRs** — `spec_export {format: "adr"}` / `dev-spec export [feature] --adr [--write]` turns
  `decisions.md` into MADR files, one per decision: `.specs/exports/adr/<feature>/NNNN-<title>.md` plus an `index.md`. The
  ADR number is the decision's D-number, so numbers never reshuffle; superseded and superseding ADRs link to each other;
  discoveries are left out; headings follow the feature's language (EN / PT / pt-BR / ES). The project export covers every
  feature, archived ones included, plus `adr/index.md`. Re-running writes only what changed and removes the generated ADR
  files no decision backs any more; a hand-written file is never touched (one at a path the export writes refuses it all).
- **Kiro steering and Cursor rules** — `spec_import {tool: "kiro-steering" | "cursor-rules"}` / `dev-spec import
  kiro-steering|cursor-rules [path]` turn `.kiro/steering/*.md`, `.cursor/rules/*.mdc` and the legacy `.cursorrules` into
  `.specs/steering/` files with their inclusion mode: Kiro's front matter is kept (none → always); Cursor's
  `alwaysApply` → `inclusion: always`, `globs` → `fileMatch` + `fileMatchPattern` (a folder-less glob such as `*.ts`
  matches at any depth, as in Cursor), neither → `manual`. Task briefs follow them. An existing steering file is never overwritten: it is skipped with
  a reason — and when it is still `spec_init`'s untouched stub (Kiro's product / tech / structure), the message says to
  delete it and import again.
- **A dry run for every import** — `spec_import {dryRun: true}` / `dev-spec import … --dry-run` runs the whole import and
  writes nothing (no file, folder, lock or roadmap refresh), returning the real answer — the feature, its tracks, the
  warnings, every refusal a real import makes — plus a bounded preview of each file it would write. Every import result
  now carries `counts` (stories, criteria, tasks, decisions).
- **Shell completion** — `dev-spec completion <powershell|bash|zsh|fish>` prints a completion script built from the CLI's
  own tables: commands and aliases, each command's flags, the values known for a flag or argument (languages, tracks,
  phases, flows, sizes, import formats…) and the project's feature names — read from `.specs/` on Tab by a hidden lister
  that never loads the engine (about Node's startup time). Windows PowerShell 5.1 and 7, bash, zsh and fish. Without a
  `dev-spec` on PATH the script defines one, and after a plugin update it follows the newest installed version. Install
  lines: `dev-spec completion --help` and INSTALL.md.

### Fixed
- The 1.23 worktree guard test reused session `"s"`, so 1.24's once-a-session forced-approval note made it fail on every
  run after the first on a machine (a test defect, not the product's).

### Docs
- The tooling reference, the commands (`/spec-export`, `/spec-decide`, `/spec-import`, `/createSpec`, `/spec`,
  `/spec-finish`), SKILL.md, AGENTS.md, INSTALL.md (Shell completion), INTEGRATIONS.md and the maintainer notes cover each
  feature; extending.md says how to add a dry-runnable operation, a completion table entry and a string-or-switch tool
  argument. tools/list grew by ~660 characters to 75,936 — under its 76,000 budget, with little room left.

### Tests
- `node mcp/test.js` 2052 assertions (was 2018), `node cli/test-cli.js` 599 (was 573): each feature through the MCP tool and
  the CLI command — branch names and git in a real temp repository, ADR numbering, supersession, languages and stale-file
  removal, every steering mapping and skip reason, dry runs that leave the project byte-identical and match the real import
  file by file, and a completion script for each shell that names every command and flag (driven in Git Bash and Windows
  PowerShell 5.1; zsh and fish where installed).

## [1.24.0] — 2026-10-09

A sixth full review — nine areas (the MCP server, the CLI, the Claude Code hooks, tasks and evidence, gates and state,
markdown / trace / doctor, the classifier, lifecycle / imports / exports, languages and docs) plus a cross-cutting
performance and architecture pass: 75 findings, each reproduced first — 73 fixed, each with a regression test (two left
on purpose: see the end) — and the improvements they proposed: a classifier that finds the obvious +ai / +privacy / +sec
features, one write gate for everything under `.specs/`, an approval guard that reads more of what an agent can do,
evidence that no longer accepts a run that tested nothing, gates that read placeholders as placeholders, and spec saves
that no longer regenerate the roadmap on every edit.

### Changed
- **The classifier finds the obvious tracks.** On a 141-sentence EN / PT / ES corpus (now a test), recall went from
  11% / 0% / 3% to 100% for +ai / +privacy / +sec, with no false positive: speech-to-text, OCR, computer vision, `AI` /
  `IA` in capitals, agentic, Whisper, Llama; medical records, patient data, KYC, SSN, user location; card numbers,
  cardholder data, PCI, HMAC, password hashing, key rotation, impersonation, public share links (OAuth, Google login, file
  upload and roles as hints). A negation that states a requirement keeps its track: "No personal data is sent to the LLM
  provider", "No API keys are logged", "Reject requests without a valid token", "Users without MFA must not access…" (they
  turned +privacy / +sec off). `tenant` is as strong as `inquilino`, and a rental tenant (rent, landlord) is no SaaS tenant.
- **Placeholders are placeholders.** A section holding only TODO / TBD / … / `-` / "Pending" is unfilled — a track section,
  a bugfix's Root Cause (the iron law), the Constitution Check. Every criterion that defines an AC ID is EARS-checked
  (`- [US-1.AC-1] …` without SHALL passed the requirements gate), duplicate AC IDs are caught in every syntax, and test
  coverage comes only from test-plan entries: an AC named under the plan's Gaps or Out of Scope is untested
  (`justifiedTestGaps`), and the test-plan approval says so.
- **Gates.** Approving a phase is refused while an earlier approved phase was edited since its approval (/spec-ff stops
  there too). An unreadable roadmap.json (merge conflict markers) blocks approvals, revocations and finish and fails
  doctor's new `roadmap` check — the approval roles and project checks it holds no longer switch off silently. The bugfix
  design gate checks bug.md's Reproduction and leftover slots. Whitespace-only edits keep waiting role sign-offs. A
  role-signed forced approval carries the earliest-expiring waiver.
- **Evidence.** A pass that ran no tests (`tests 0`, `no tests to run`, `0 passing`, `No tests found`, `collected 0
  items`…) is refused (`couldNotRun: "no-tests"`). A missing runner, package or project (python -m, PHP, npx, dash, go,
  cargo, dotnet, ruby, maven, pytest collection) and a test file that doesn't parse are never an `_Expect: fail_` red
  proof. After a renumber a task no longer inherits another task's run (doctor `evidence-moved`). A task appended into an
  earlier phase is served before a later phase's tasks.
- **The approval guard reads more.** PowerShell's `--%`, `dev-spec merge-state` and git's in-place writers
  (checkout / restore / merge-file / rm / mv) of the state files, writes to the observed-run log, turning +tdd / +ai off
  (MCP elicitation too), a subcommand it can't read and a cut-off payload naming dev-spec now ask; it checks the project
  the CLI acts on (`cd` / `Set-Location` targets, `SPEC_PROJECT_DIR=`, the nearest `.specs/`, a network session) and the
  file a Write really hits (`./`, `..`, `::$DATA`, 8.3 names). A UTF-16 roadmap.json / .state.json (Windows PowerShell
  5.1) no longer switches the hooks off.
- **MCP.** A tool argument the tool doesn't take is refused (`unknown-argument`, with a did-you-mean) — `spec_approve
  {revoked: true}` used to re-approve; every argument error has a stable `code`; `projectDir` must name an existing folder
  (only `spec_init` creates one) and may be a `file://` URI; with client roots an unexpanded or relative `projectDir`
  resolves from the root. Results are compact JSON (~22% smaller). A feature lock held elsewhere waits 2 s, not 10.
- **CLI.** `SPEC_PROJECT_DIR` / `CLAUDE_PROJECT_DIR` are checked like `--project`, and a project's own `.specs/` is
  refused as the project; `done --run` / `finish --run` end when the command exits (a dev server it started no longer
  hangs them); a single-value flag given twice, and extra or contradictory arguments to `feature`, `merge-state`,
  `depend`, `stop-check`, are usage errors; `--timeout` is capped; `bundle --out` won't overwrite a foreign file.
- **Nothing is written through a link.** One write gate covers every writer under `.specs/`: a feature folder,
  `_archive/` or spec file that is a symlink or junction is refused (`linked: true`; remove deletes the link alone), and
  the wrong kind of path is a localized refusal instead of a raw EEXIST / ENOTDIR / EISDIR. A source guard keeps raw file
  writes out of the engine.
- **Faster where it runs most.** Saving a spec file in Claude Code no longer regenerates ROADMAP.md / SPECS.md: the hook
  leaves a stamp and they are refreshed once — at the end of the turn, at SessionStart, by the next spec change or by the
  pre-commit check (which re-stages them if they were staged); while stale, the `specs://roadmap` / `specs://catalog`
  resources render fresh text. A tasks.md save went from 252 / 372 / 630 ms to 163 / 171 / 174 ms at 10 / 52 / 150
  features. A turn whose closing message claims nothing ends in ~62 ms instead of ~165 (the Stop hook pre-filters the
  claims before loading the engine). An English project loads only the English texts: doctor, next-action and finish are
  20–40% faster. A spec save with nothing to lint prints nothing (it said "Roadmap updated").
- **Commands.** Descriptions are short English lines (11,013 → 5,530 characters — they overflowed Claude Code's shared
  listing, leaving 15 commands with no description); `/approve`, `/spec-ff`, `/spec-guard`, `/spec-statusline`,
  `/spec-superpowers`, `/spec-tour` and the `/ds` `/dss` `/dsx` aliases can only be started by the user, and the aliases
  follow their full command.

### Added
- `dev-spec version` (`--version`, `-V`): version, engine (modules or bundle, and why a bundle was skipped), the project
  and how it was chosen. Per-command help: `<cmd> --help`, `-h`, `help <cmd>`.
- `spec_classify` returns `langHint: "pt-BR"` for Brazilian wording (`lang` stays `pt`).
- Doctor: `roadmap` (fail), `evidence-moved`, `expect-value`; EARS `padded-id`; trace `justifiedTestGaps`,
  `untracedCriteria`; track packs `section-overlap`.
- spec-kit import: `[USn]` tags become `_Requirements:_`, task paths `_Implements:_`; research.md, data-model.md,
  contracts/ and quickstart.md land in design.md.
- Release notes list a shipped change under "Changed"; every dependency cycle is reported (`cycles`).

### Fixed
- **Merging the spec state.** The git merge driver kept the other branch's newer run of a task this branch had reopened
  or unticked — the evidence gate passed on a run older than the spec change; it is stale now. A dependency cycle formed
  by two branches is a conflict (exit 1).
- **Over MCP.** A revoke the user confirmed could revoke another approval recorded while they read the question.
- **Tasks.** `\r\r\n` line endings or a U+2028 in a task line hid the task (and gave its `_Verify:_` to another); an
  empty `_Verify:_` label with its command after it went unreported; markers in bold italics or before a quote / dash were
  not read; an `_Expect:_` value other than `fail` was ignored silently; node's file-level TAP failure counted as a test
  that ran.
- **Lifecycle.** Archiving a shipped feature wiped the project velocity and every ETA; a feature name with `<!--` hid
  its criteria; renaming onto a backlog item kept the item; `NEEDS CLARIFICATION` inside a code block blocked design;
  doctor's constitution check read comments; a removed track's criteria were still required by trace.
- **Hooks.** The observe hook stopped looking for the project 12 folders up (the others walk 40): a `_Verify:_` run from
  deeper was never logged. Two processes writing to `.specs/` at once could see a lock released mid-check refused as "a
  link".
- **CLI.** `… | head` crashed with an EPIPE stack; `--timeout 9999999` killed the run at once; four messages pointed at
  the wrong command or the MCP key.
- **Languages.** pt-BR says "revisado" and gives "tela" its article ("na tela"); PT "+N mais"; ES "funcionalidad" where
  "función" read as a code function.

### Docs
- Brazilian Portuguese is offered in the workflow (`lang: "pt-BR"`); `/classify` and SKILL.md pass the confirmed size
  (sizes s / xs have no classification gate). The Cursor, Windsurf, Copilot and Gemini rule files say approvals are the
  user's, `--force` only with their consent. INSTALL shows how to find a marketplace install's folder, and the
  pre-commit recipe says when that folder is gone. Stale counts in INTEGRATIONS.md fixed and held by a test; the README's
  CLI summary is complete; the Quick start offers `/spec-tour`. The maintainer notes cover every change above.

### Tests
- `node mcp/test.js` 2018 assertions (was 1897), `node cli/test-cli.js` 573 (was 550): a regression for every fix above,
  the classifier's recall corpus (141 texts) and negation set (56), a generated tasks.md scanner test (36 variants), one
  fixture per could-not-run runner, the source guard against raw file writes, and a check that an English process loads
  no other language. `16-conventions` is split in two (`16-conventions-build`), shortening the MCP suite's longest chain.

### Not changed (on purpose)
- Spanish keeps both "fichero" and "archivo": the template texts are also how the engine recognizes a section nobody
  filled in, so rewording ~100 of them would weaken that check on Spanish specs written before 1.24 — and "archivo"
  beside "archivar" / "archivada" (a feature's archive) reads ambiguously. A decision for later.
- The size heuristic still suggests size m by default and +tdd for small wording fixes ("Fix typo in the login page
  title"): the size is always confirmed by the user in Phase 0, and tuning it needs its own corpus.

## [1.23.1] — 2026-10-08

What 1.23.0 left open from the fifth review.

### Changed
- **Every bugfix scaffolds two tasks** — the failing regression test, then the fix. Reproducing the bug and finding its
  root cause stay in `bug.md`, gated by its requirements and design approvals, so after the tasks approval `next_action`
  points straight at the regression test (it said "Implement task #1: Reproduce the bug" for work already done and gated).
  Size xs no longer changes a bugfix's tasks.md (it still approves the plan in one call). Existing bugfix features keep
  their four-task tasks.md, unchanged and valid: nothing rewrites them, `spec_upgrade` doesn't flag them, and their
  root-cause task still gates the fix. The iron law is unchanged — while `bug.md → Root Cause` is empty, only the
  regression test can be completed.
- **SKILL.md is shorter** — 4,745 words / 33.7 KB in 1.22 → 4,277 / 30.6 KB: every rule stays; the detail lives in the
  references it points to.

### Fixed
- `done --run --shell cmd` on a Spanish Windows: cmd.exe's "El nombre de archivo, el nombre de directorio o la sintaxis de
  la etiqueta del volumen no son correctos" — the word order Spanish Windows prints — is cmd.exe's own failure, never an
  `_Expect: fail_` task's red run (1.23.0 read only the other order); the Portuguese forms with é / estão / são too.
- `spec_add_track` keeps a UTF-16 tasks.md in UTF-16 when it appends a track's tasks (it rewrote the file as UTF-8).
- An AC ID in requirements.md's `#` title — written from the feature's name — no longer counts as a required criterion.
- The approval hook's prompt names the feature the engine will act on (its slug), as the MCP server's question already
  did — never the agent's raw text.
- The demo's ROADMAP.html had missed the 1.16 milestone styles: regenerated, and now tested like its ROADMAP.md.

### Docs
- The maintainer notes say why the three working agents list both Bash and PowerShell (Claude Code: on a Windows without
  Git Bash, PowerShell is the only shell; an unavailable tool in the list is dropped) and what a roadmap refresh costs with
  many features (every file read once per call — no cross-call cache, on purpose: approvals fingerprint those files).

### Tests
- `node mcp/test.js` 1897 assertions (was 1892), `node cli/test-cli.js` 550 (was 549).

## [1.23.0] — 2026-10-08

A fifth full review — eight areas (the MCP server, the CLI, the Claude Code hooks, tasks and evidence, gates and state,
markdown / trace / classifier, lifecycle / imports / exports, i18n and docs), 68 findings, each reproduced before it was
fixed and each with a regression test — and the improvements it proposed: a 40% lighter tool list, a stricter CLI, an
approval guard that fails closed, hooks that understand git worktrees, approvals that survive whitespace edits and a
classifier with better recall.

### Changed
- **`tools/list` is 40% lighter** — the 38 tool descriptions went from ~124k to ~73k characters (about 31k → 18k tokens
  per session in clients that load every tool up front); no description is longer than 2,500 characters, and every rule
  an agent must follow (evidence before claims, approvals are the user's, what a refusal means) stays in it.
- **The CLI is strict.** Each command refuses an option or an extra argument it doesn't use: `approve f req --remove` no
  longer approves, `done f 3 4` no longer ticks task 3 alone, `--timeout` / `--shell` need `--run`, `--run` can't be mixed
  with `--evidence` / `--exit` / `--cmd`. `--project` must name an existing folder (only `init` creates one). With `--json`,
  usage errors and unexpected failures print `{ok: false, error}` on stdout too.
- **The default project is the nearest dev-spec `.specs/` above the working folder** (after `--project` /
  `SPEC_PROJECT_DIR` / `CLAUDE_PROJECT_DIR`; MCP: then the client's first workspace root): run from `src/`, the CLI and the
  server no longer start a second, nested `.specs/`. A variable left unexpanded (`${…}`, `$VAR`, `%VAR%`) is ignored.
- **The approval guard fails closed** — a command naming the CLI and an approval word in a form it can't follow (a joined
  string, a variable, an unknown launcher) asks you instead of passing. It also covers the `Monitor` tool, a hand edit of
  a `.state.json` or `.specs/roadmap.json` (Write / Edit), a command too long to read whose unread part names dev-spec, and
  more launchers (`cmd //c`, `$env:ComSpec`, `powershell -EncodedCommand`, `sh -c '…$0…'`, the CLI piped into `node -`,
  globs, strace / tsx / nodemon / parallel…). `pwsh -File x.ps1 node cli/dev-spec.js approve …` now asks.
- **Approvals survive whitespace** — trailing spaces or a final newline changed after an approval no longer need a
  re-approval (compared with the approval's own `.history` snapshot; existing approvals keep their fingerprints). An
  identical re-approval reuses its snapshot and no longer counts as rework.
- **trace_check counts only what tasks cite** — the task blocks, with another feature's `checkout/US-2.AC-1` removed: a
  stray note in tasks.md no longer covers an AC, and trace_check agrees with the traceability matrix. Sub-criterion IDs
  (`US-1.AC-1.2`) are flagged instead of merging into `US-1.AC-1`.
- **Markers read as markdown reads italics** — a `_Verify:_` whose command contains marker-like text goes in backticks.
- **Classifier recall** — +sec: password / senha / contraseña, SSO, OIDC, SAML, role-based access control; +ai: machine
  learning, deep learning; +api: "REST endpoint"; versions glued to a keyword (OAuth2, GPT4, TLS1.3, Claude3); short
  Portuguese / Spanish summaries are read in their own language ("Erro no pagamento" keeps +tdd). On 13,717 test inputs
  189 decisions changed, each one turning a track on.
- **`spec_import` refuses a source over 2 MiB** of text instead of cutting it (a plan's steps used to vanish).

### Added
- **MCP:** protocol 2025-11-25 (elicitation only for clients with form mode); the client's `roots` as the default project
  when no project folder is exported; `resources/list` in pages (`nextCursor`, no 500 cap); progress notifications while
  a question waits for the user; a 32 MiB message cap (`DEV_SPEC_MCP_MAX_MESSAGE`).
- **Doctor:** `state` (an unreadable `.state.json`), `verify-suspicious` (a `_Verify:_` starting with `_` / `*`, holding
  inline code or an unpaired quote), the mermaid template diagram left untouched.
- **EARS:** `THE <name> SHALL` (and `A API DEVE`, `LA API DEBE`) is the ubiquitous form.
- **Commands:** `npm run test` / `npm t` prove `npm test`; `chdir`, `pushd` / `popd`, `Set-Location`, `Push-Location` read
  as `cd`; quotes, unspaced `&&` / `||` / `;` / `|` and a leading `./` don't matter.
- **Approvals:** one person signing a phase for two roles is warned (`sameSigner`).

### Fixed
- **Paid evals by mistake.** `dev-spec evals --dry-run <feature>`, `evals <feature> --help` and a mistyped `--dryrun` ran a
  LIVE, paid eval: every flag now reaches the harness wherever it stands, and the harness refuses an unknown flag
  (did-you-mean), a value flag without its value and an extra word, and prints its usage on `--help`.
- **MCP.** A feature removal confirmed over elicitation deletes only the folder the user was shown (a rename while the
  question waited deleted another feature). A call the client cancels while its question waits records nothing. The
  question names the resolved slug, never the agent's raw text. A tool that throws answers the usual JSON
  (`ok: false`, a localized error, the error `code`).
- **Tasks and evidence.** A tasks.md in Windows' ANSI code page (Windows PowerShell 5.1's `Set-Content`) lost every accented
  letter on a tick: tick / untick change only the checkbox's byte, and an append is refused until the file is UTF-8; a
  UTF-16 tasks.md stays UTF-16. A title mentioning `_Verify:_` / `_Depends:_` became a bogus check or dependency. The task
  brief quoted US-1.AC-10's design section for US-1.AC-1 (T-1 for T-10). `done --run --timeout` killed only the shell on
  Windows (the whole tree now). A crashed run (abort, segfault, an access violation) was taken for an `_Expect: fail_`
  task's red proof. Several `_Verify:_` commands keep one output summary each. cmd.exe's Portuguese / Spanish
  "invalid file name" message is a failed run, not a red one.
- **Gates and state.** An unreadable `.state.json` (a merge's conflict markers) read as "nothing approved" and next_action
  looped on approve — doctor fails `state`, next_action says to repair it, finish blocks. A spec file that exists but can't
  be read crashed approve / doctor / next_action / finish. A bugfix's open `[NEEDS CLARIFICATION]` in bug.md now blocks its
  gates. A role's `tests` / `execution` sign-off older than a change no longer counts; revoking a per-role phase names its
  role. The git merge driver applies "a revocation wins by time" to its result and keeps every task's run records. The
  feature lock reclaims an earlier process's own-pid lock and a future-dated one, and never runs unlocked on Windows'
  EPERM. A waiver's `--expires` is a UTC day, and says so.
- **Markdown, trace, doctor.** A line of deeply nested brackets overflowed the stack in EARS, doctor, approve and clarify
  (linear now). A section commented out with `<!-- -->` counted as written; a TODO inside a comment or a code example
  marked one unfilled. Setext headings and headings indented up to three spaces are sections; one holding only
  sub-headings, a rule or an empty table is unfilled. An AC in an indented code block is no criterion. T-1 = T-01 in
  trace_check. Doctor's diagram check reads `~~~mermaid`, ignores one in a comment.
- **Lifecycle, imports, exports.** `spec_add_track` and `spec_import` appended the track sections inside a code block left
  open at the end of design.md (doctor still said "missing"; a second add wrote them twice). `spec_init`,
  `steering_scaffold`, `spec_create` and `spec_add_track` wrote through a linked `.specs/steering/` or feature folder; the
  export and ROADMAP copied a tasks.md linked outside `.specs/`. A feature name with line breaks injected headings and
  criteria. `spec_create` on an existing feature says so (`existed: true`); two long names sharing a folder after the
  64-character cut are refused, not merged. A slug both active and archived: archive / restore name the rename that
  unblocks them. ROADMAP.md's Mermaid graph links only existing features (a feature named `end` broke it) and lists stale
  dependencies under "Needs attention"; a broken roadmap.json never rewrites ROADMAP.md without its dependencies, backlog
  and milestones. Truncated text never cuts an emoji in half.
- **Claude Code integration.** In a git worktree the hooks and the status line read the checkout where the MCP server
  records approvals and ticks. The subagent stop gate reads the report at the path the subagent names, in UTF-16 too, and
  judges its runs by the command matcher (`tests/x.js` for `tests\x.js`, quoted or not). The edit guard reads
  `file::$DATA` and Git Bash `/c/…` paths. The three working agents can use the PowerShell tool (Windows without Git Bash).
  `mcp/servers.json` drops an undocumented `cwd`.
- **CLI.** stdin in UTF-16 (PowerShell's `>`) was misread — `ears -` passed with 0 criteria. `scan` / `ears` / `import` paths
  are relative to `--project` when given; `brief <f> ""` is refused; `merge-state --json` always prints its result.
- **Languages.** A track pack's problems are written in the project's language (the rule a field breaks and why
  track.json is no JSON were English text inside a Portuguese / Spanish message; a syntax error names its line). pt-BR:
  "aguardando", a symlink is a "link".

### Docs
- `/spec-ff` and the workflows reference: a size-s feature with +ai fast-forwards to `eval-plan` (`test-plan`, as written,
  was refused). Every list of the track markers names all nine. Claude Code's auto mode does show the approval guard's
  prompt (only bypass-permissions may skip it). How the project folder is chosen (CLI help, tooling reference,
  conventions). SKILL.md points to the references for the gates' and the evidence's details (4,745 → 4,526 words).
  The maintainer notes cover every change above.

### Tests
- `node mcp/test.js` 1892 assertions (was 1803), `node cli/test-cli.js` 549 (was 535): a regression for every finding
  above, including linear-time checks on nested brackets, the localized pack problems in four languages, a docs guard
  against stale marker lists and the +ai fast-forward prose, the tools/list size budget, and a SessionStart hook run from
  a folder holding another `.specs/`.

## [1.22.0] — 2026-10-08

Reviews you can trust, and an optional simplification pass before finishing. Both ideas come from Anthropic's
`code-review` and `code-simplifier` plugins (claude-plugins-official), rebuilt around the spec and the evidence gate:
local, no pull requests, no CI.

### Added
- **Every finding is verified before it costs a fix round.** The `spec-reviewer` agent rates each Critical / Important
  finding 0–100 and lists what is not a finding: a problem that was already there, one on lines the diff left alone,
  what an AC, the design or a decision asks for, what a green check already answers, a rule switched off on purpose, a
  nitpick. Its new **verify** mode takes ONE finding and judges it fresh — does it exist at HEAD, did this diff
  introduce it, is it intended, is it already answered? In `/executeTask --subagents` the controller sends every ❌ and
  Critical / Important finding to a verify pass (one cheap reviewer per finding, in parallel): **80+** opens a fix round,
  **50–79** is ledgered as unconfirmed (shown at the checkpoint, triaged by the final review), **under 50** is refuted.
  The facts the report or the diff settle (a missing run, a non-zero exit, a changed planned test) skip it. An ❌ comes
  back confirmed or refuted with the file:line that satisfies the AC — never unconfirmed: an AC with no code is never
  "pre-existing". A break the diff causes on lines it didn't touch (a caller of a contract it changed) is the diff's.
- **`/prReview` verifies before it reports** — the same questions per finding (a verify-mode reviewer each, or checked
  inline and labelled self-verified); only 80+ is reported as a finding, the rest listed as "Unconfirmed (below 80)".
- **Two review angles a diff-only read misses:** the project's written rules — the constitution, the `CLAUDE.md` /
  `AGENTS.md` of the touched directories, the comments around the changed code ("keep in sync with…"), each quoted with
  its file:line — and the history of the lines a change rewrites (`git log -L`, `git blame`): a fix there must survive,
  and a finished bugfix in `.specs/` whose tasks implement the file keeps its Root Cause away and its regression test
  unchanged. A fixed bug brought back is Critical.
- **`/spec-simplify`** (55 commands) — an optional pass after the last task and **before** `/spec-finish`:
  behaviour-preserving cleanups of the lines the feature's branch added or changed (the deferred minor smells first),
  one commit each, the covering tests after every change and the project checks at the end. Never a test, a contract, a
  dependency, a prompt file or code the feature didn't write. The pass is reviewed (the reviewer's new **simplify**
  mode), a confirmed finding is **reverted** (with the commits that build on it), never repaired, and each changed task's
  `_Verify:_` and the project checks are recorded again (a failing re-check makes the task unverified). With guard mode
  on, each edit of the pass asks the user — every task is done, so no open task covers it. Claude Code's built-in
  `/simplify` is not run inside the pass (it applies its cleanups in one go). next_action's "all tasks done" step
  mentions it.
- **The `spec-simplifier` agent** (4 plugin agents) does the pass under `--subagents`, and the SubagentStop gate now
  covers it (hooks.json matcher `^(dev-spec-driven:)?spec-(implementer|simplifier)$`): its DONE is sent back unless
  `.specs/<feature>/.execution/simplify-report.md` ends with a `## Final runs` section — everything after its last such
  heading, one line per run at the margin, ``- `<command>` → exit 0``, output indented below — in which every run passes
  and every project check is one of the runs (as a whole command: a longer one that starts with it, like a re-run
  `_Verify:_`, never stands in). A baseline run, a code quoted in output, a fenced block or a failed run followed by a
  passing one never pass it; the report is read from its end. `dev-spec
  stop-check --agent spec-simplifier` and `spec_stop_check {agent}` give the same decision (`why`: `simplify-ok` ·
  `simplifier-evidence` · `no-changes` · `no-report`; EN / PT / pt-BR / ES).

### Changed
- **A run proves a task only when it IS the task's `_Verify:_` command.** Any other command (`echo ok` for `npm test`, another
  test file, one of two `_Verify:_` commands alone, a `cd` into another folder) ticks the task but leaves it unverified —
  the new reason `command-mismatch` (EN / PT / ES). Spacing, quotes, `\` vs `/`, a trailing `2>&1`, your own `cd <project
  root> &&` / `set -o pipefail;` / `VAR=value` don't matter; a prefix the `_Verify:_` holds must be there. A project
  check's run is held to its `meta.checks` command the same way (`changed`). Runs recorded by an older dev-spec keep the
  verdict they had — a plugin update never turns a verified task unverified.
- **Criteria numbered with a bare `AC-1` are flagged** — EARS warns (`no-id`), trace_check reports them
  (`unidentifiedCriteria`), and doctor's `ears` check and the requirements / change-plan approvals fail instead of "all 0
  ACs covered". `/spec-upgrade` lists such features with the way out (renumber them US-<story>.AC-<n>, then re-approve).
- **Faster:** the spec-hook ~173 → ~68 ms per edit outside `.specs/`, the Stop hook ~235 → ~88 ms on an idle project, a
  tick with its ROADMAP.md refresh ~185 → ~65 ms (30 features × 40 tasks), the fast-forward ~1.2 → ~0.4 s, the pre-commit
  check ~238 → ~127 ms, an English `list` ~144 → ~66 ms.
- `references/subagent-execution.md`: step 6 "Verify the findings" before the fix loop (now step 7), the simplification
  pass before closing, the verify and simplifier rows in model selection, three new rationalizations; in parallel mode
  the controller creates each worktree from the recorded BASE (the Agent tool's isolation started from the default
  branch, without the earlier tasks). SKILL.md's subagent loop names the verify pass.
- `references/code-reuse-and-quality.md`: "The simplification pass" (the rules and why), a checklist item.
- The evidence gate's "not-done" line now says "the subagent" (it covers the simplifier too).
- Docs: AGENTS.md describes the approval guard over MCP too (elicitation asks the user, `deny` refuses); MCP-only
  clients call `spec_stop_check` before claiming done (INTEGRATIONS.md, the rule files, where `dev-spec <command>` is
  spelled out as the runnable `node cli/dev-spec.js <command>`); the agents cite paths a subagent or an MCP prompt can
  resolve; `/approve` and `/spec-doctor` list every check id the engine has; the Spanish README and command descriptions
  say "gate de evidencia" and "función".

### Fixed
- An implementer's "**Status:** `DONE`" (the status in backticks) read as no claim, so its report was never checked; a
  status token in inline code on the status line is read now — any other code span still isn't ("`order.status ===
  "blocked"`" or "with status `blocked`" in a commit line is no status).
- **Evidence and runs.** `done --run` / `finish --run` take a run's time and stamps BEFORE it runs (an edit made during a
  long run read as tested). Folders a run `cd`s into are resolved from the project root (`cd ../other-project && npm test`
  proved `npm test`; `cd ./packages/web` or an absolute path didn't prove `cd packages/web`); a `cd` into a git worktree of
  the project — beside it or inside it (`.claude/worktrees/<name>`) — is that worktree's root; `cd #` and a `cd` inside
  `$(…)` / backticks prove nothing. An `_Expect: fail_` task is never verified by a red run of another test file. Its note
  says to set the fix aside with `git stash push -- <the fix's files>` (a bare `git stash` also takes tasks.md and
  .state.json). On a Portuguese or Spanish Windows, `done --run --shell cmd` took cmd.exe's own failure ("O sistema não
  conseguiu localizar o caminho especificado", read from the console's code page) as a red run. Observed mode
  (`meta.evidence: observed`) sees every form reported mode accepts (`tests\x.test.js`, a reversed join, `CI=1 …`, the steps
  of a `_Verify:_` holding ` && ` run one by one). `* [ ]` / `+ [ ]` bullets are task lines; doctor warns about checkbox
  lines it can't read as tasks (`unread-tasks`). A task number is an integer ≥ 0 on every surface; `depend --order` a safe
  integer.
- **The stop gate** read "0 tests failing", "none of the tests fail" or "the 2 failing tests now pass" as admissions and
  stayed silent; tasks ticked by hand counted as no activity; only the first 50 features were read. The implementer's gate
  checked the FIRST task report its reply named, not the last.
- **The approval guard** let an approval through at `deny` behind an unquoted `cmd /c …`, `pwsh -Command …`, `Start-Process`,
  `find -exec`, `winpty`, `flock` or `script -c`; and `SPEC_MCP_APPROVAL_HOOK=on` waved a deny-level approval through the MCP
  server.
- **Gates and lifecycle.** The Phase 4 `tests` approval is pending again once a T-ID is planned after it or a plan is
  re-approved with other content. An approval over MCP elicitation records only what the user was shown (an edit meanwhile
  is refused: `changedSincePreview`). A deleted approved artifact counts as a change (next_action: restore or revoke). A
  re-approval of unchanged content after a finish no longer makes the finish stale. `_Affects:_` can name a heading holding
  "," or ";". Doctor names the stale tests sign-off only while `tests` is pending. Hashing a file over 512 MiB works.
- **Requirements and traceability.** A `<!--` in a feature's summary hid every criterion. `checkout/US-3.AC-2` written in
  prose is another feature's criterion, not a required one. A spec of NFR-n / EC-n / SC-n criteria alone passes the gates,
  and so does a criterion whose ID is not at its start (`… in 200 ms (NFR-1)`). Each criterion is judged by its own ID: one
  numbered `AC-1` is flagged even when it cites a US-n.AC-m, and an `AC-2` it only quotes (in `_Supersedes:_`, behind
  another feature's name, in a URL) is not its number. "clean" as a verb is no vague term. UTF-16 files (with a BOM) are
  read everywhere.
- **Classifier.** Two-factor / multi-factor authentication counts for +sec in Portuguese and Spanish too ("autenticação
  forte de dois fatores", "inicia sesión con doble factor"), and only as authentication: "depende de dois fatores", "a
  multi-factor risk model" or "a multi-factored discount" are no +sec signal. A track kept off with weak signals says so
  ("off — weak signal only"), never "no signals matched".
- **Brownfield scan and coverage.** The cap counts code files, not every file. Folders the ROOT `.gitignore` excludes are
  skipped as Git reads them — its negations and a nested `.gitignore`'s (`!frontend/src/lib/`, `!src/**`), a BOM, a UTF-16
  file (no pattern), leading blanks — and so are folders whose own `.gitignore` ignores everything; `testdata/` is fixtures.
  Nested manifests (monorepos) join the stack; docs / examples manifests don't; a root manifest linked outside the project
  is never read.
- **Imports and exports.** `spec_export {write}` never writes through a linked folder or document. spec-kit's bulleted
  scenarios, a title in a non-Latin script, BMAD subtasks (their parent's `(AC: n)`), "Run `npm test` and expect …" (no
  criterion), a plan step's `cd packages/web && npm test` (imported whole as the `_Verify:_`), and a bare `AC-1` in imported
  fluidplan prose are read correctly.
- **CLI.** `--json` on a text-only command (help, rules, mcp-config, evals) is a usage error; `evals` exits 1 when the
  harness never ran; `dev-spec rules agents` writes absolute paths.

### Tests
- `node mcp/test.js` 1803 assertions (was 1680), `node cli/test-cli.js` 535 (was 522): a regression for every review
  finding above, and the simplifier's SubagentStop gate — its `## Final runs` section: no report, a baseline only, a red
  run, a failed run hidden by a later passing one, a code quoted in output or in a fenced block, a check never run or
  without its code, a longer command starting with a check's, a check listed twice, a run nested under a group bullet,
  "# pass 212" output lines, a revert round with and without a new heading, a 256 KB report read from its end (also when
  the window starts inside a fence), a double-backtick command, a status in backticks vs a code span holding "blocked";
  NO_CHANGES / BLOCKED / no report path allowed; the hook's reason = the engine's; EN / PT / pt-BR / ES strings;
  `stop-check --agent spec-simplifier` in PT —, the hooks.json matcher, 4 agents and 55 commands, and the prose of the
  verify pass, the written rules and history, the simplify mode and the simplification pass.

## [1.21.1] — 2026-09-30

PowerShell projects — and every language outside the old short list — work end to end.

### Fixed
- **One list of languages everywhere.** `spec_scan`, `spec_coverage`, `trace_check {code}` and the Phase 4 tests gate now
  use the same broad list of languages as guard mode. A PowerShell, shell, SQL, Lua, R, Perl, Erlang / Elixir, Haskell,
  Clojure or C++ project is scanned, counted and has its tests read — before, it scanned empty and its +tdd tests gate
  could never pass. Coverage percentages of existing projects can drop: SQL migrations, shell scripts and similar files
  now count as code. SQL and notebook fixtures in test folders count as neither code nor tests.
- **Test files are recognised in every language:** Pester `*.Tests.ps1` (also beside the code), Bats, `*_test.sh`,
  GoogleTest `*_test.cc` / `*_unittest.cc`, busted `*_spec.lua`, testthat `test-*.R`, Common Test / EUnit, clojure.test,
  XCTest, Perl `t/*.t`, C / shell / hspec tests in test folders, and SQL tests (pgTAP) a test plan's File column names —
  the file, or the folder that directly holds it (they count for those rows only).
- **The scan reports a PowerShell project** — a module manifest, a Pester suite, or mostly PowerShell code: the stack,
  Pester, the scripts and the module's entry point, and `$env:` names. It also reads CMake / Make, mix, rebar, pubspec,
  sbt, SwiftPM, cabal, deps.edn, R, Julia, Zig, dune, nimble and cpanfile manifests.
- **`done --run` / `finish --run` run PowerShell checks:** `--shell pwsh`, `--shell powershell` or `DEV_SPEC_SHELL=pwsh`
  run the bare script (`_Verify: Invoke-Pester -Path tests -CI_`) with `-NoProfile -NonInteractive -Command` — the
  portable choice. Under the default cmd.exe, `pwsh -NoProfile -Command "Invoke-Pester -Path tests -CI; exit
  $LASTEXITCODE"` now runs instead of being refused as POSIX syntax; under a POSIX shell (bash, sh) a pwsh script holding
  `$` must be single-quoted — a double-quoted one is refused before it runs, because the shell would turn
  `exit $LASTEXITCODE` into `exit 0`.
- **A PowerShell or Pester run that never ran the test is no red proof:** an unknown cmdlet, a missing module, the
  execution policy, a missing `-File` script, a Pester block or test file that failed before its tests, "No test files
  were found", or PowerShell's own parse error is refused with nothing recorded; a test that ran and failed stays red;
  colour codes are stripped from run summaries.
- The plan importer reads `.psm1`, `.psd1` and `.bats` file names as `_Implements:_` paths; a bare `color.r` or
  `args.cmd` needs a folder part.

### Tests
- `node mcp/test.js` 1680 assertions (was 1653), `node cli/test-cli.js` 522 (was 508): a PowerShell project end to
  end on MCP and the CLI (scan, coverage, the +tdd tests gate over a Pester file, guard and scope guard), the test-file
  matrix of every language with its negatives, T-IDs found in each language's test files, SQL fixtures past the read
  cap, `--shell pwsh` / `powershell` runs and the POSIX refusal, the could-not-run vs red readings of real pwsh 7 / 5.1
  and Pester 3–6 output, and a 200 KB linearity sweep over every new pattern.

## [1.21.0] — 2026-09-30

Rigor sized to the change, and a spec that works in a team: a typo no longer carries a feature's ceremony, git merges the
spec state, approvals can be put to the human over MCP, the classifier learns from your Phase 0 corrections, and +data
joins the built-in tracks. 38 MCP tools, 54 commands, eleven built-in tracks (was ten).

### Added — right-sized rigor
- **Feature sizes** — `spec_create {size: xs|s|m|l}` / `create --size` (`spec_classify` suggests one: `suggestedSize`,
  `sizeReason`, `sizeNote`). At **S** a feature scaffolds one story (a WHEN and an IF…THEN criterion plus its tracks'),
  one core task and no classification.md; the core design sections merge into "Decisions, reuse & risks"; a track's
  *extended* sections may be absent or one `n/a — <reason>` line (the table in `references/track-checklists.md`), and
  `spec_clarify` asks no edge-case or NFR questions. **M** /
  **L** keep the full chain. At XS / S next_action offers to approve the whole plan in one call (`approve --through`,
  `fastForward`) — with +tdd or +ai it ends before Phase 4, which needs the failing tests or eval sets first.
- **XS is a change** — `kind: "change"` (or size xs on a plain feature) writes ONE `change.md` holding its criteria and
  tasks: two approvals (the plan and the execution sign-off), at most 3 criteria or tasks (doctor `change-scope`), no
  tracks. Its criteria and its tasks are read apart, so traceability, EARS, the plan gate, the pre-commit and save hooks,
  `spec_impact` (criteria by ID, tasks by number, `--reopen`), `spec_clarify` (only a change's own questions),
  `spec_decide --affects` (a `change.md` section), approvals by role, exports, the matrix and release notes treat it as a
  change. An XS bugfix skips the first two steps and keeps the root-cause gate.
- **Overlapping track sections merge** on a sized feature — `[SaaS] Observability` is covered by +obs's Telemetry and
  Alerting, `[SaaS] Performance Budget` by its SLIs & SLOs; the covered section reads `covered` (with `by`) and its
  duplicate task or checklist item is dropped. Removing the covering track puts the covered sections back in design.md
  (`restoredSections`).
- Measured on 14 features of every size: slots −36%, tasks −29%, approvals −27%, calls −22% (XS 28 → 15 calls, S 85 → 40);
  M and L lose ~10% of their slots. **A feature without a size scaffolds exactly as in 1.20**, and `spec_upgrade` never
  assigns one.

### Added — team collaboration
- **Git merges the spec state** — `dev-spec merge-state --install` (once per clone, and again after each plugin update;
  commit `.gitattributes`) makes git merge `.state.json` / `roadmap.json` by meaning: the approvals, ticks, evidence,
  history, sign-offs, backlog, dependencies and milestones of both branches are united (revocations win by time). A real
  conflict exits 1 and stays valid JSON (`mergeConflicts`); doctor fails `merge-conflicts` until it is resolved.
  ROADMAP.md / SPECS.md keep ours. Role sign-offs completed across two branches are reported as such
  (`signoffsComplete`: one role signs again to record the approval). `merge-state --check` — and one session-start line —
  report a driver that points at an old or missing plugin folder.
- **Human approvals over MCP elicitation** — with `approvalGuard` ask / deny, the MCP server asks the user through
  `elicitation/create` before an agent's `spec_approve` (approve, revoke, fast-forward, force), `spec_feature` remove or a
  `spec_init` that lowers a guard; only an explicit approve is recorded (`confirmed`); a decline, a cancel or no answer
  within `DEV_SPEC_ELICIT_TIMEOUT_MS` (5 min) records nothing. Without elicitation, `deny` is refused (`humanRequired`)
  with the plain command for the user to run. The Claude Code plugin keeps its hook (`SPEC_MCP_APPROVAL_HOOK=on`).

### Added — classifier
- A negation that governs a list reaches every item ("no payments or subscriptions", "sem pagamentos nem subscrições",
  "sin pagos ni suscripciones", "we will not add X or Y"); a list ends at its closing "or" / "nem" / "ni", at "and" / "e" /
  "y", at a contrast ("no X, just Y") and at a new clause. A negation excludes a track only when it certainly governs
  the keyword — "no payments", "we don't use Kafka", "we will not add an LLM", "no need for Kafka", "we should not enable
  feature flags", "não queremos usar LLM nem embeddings", "nunca usaremos Kafka"; anything else keeps the track for you to
  confirm in Phase 0: a modal's or an auxiliary's verb ("the system must not lose payments nor duplicate invoices", "the
  report does not show the LLM cost"), a condition ("if we don't add rate limiting…"), a relative clause, a hazard ("we
  don't want duplicate payments"), "without" after a negated verb ("we won't ship without a canary release"), and an
  access or entitlement rule — a role's, a user group's or a plan's ("guests can't use the checkout", "the free plan does
  not include webhooks", "os editores não podem adicionar feature flags"): only the one designing — we, the system, or
  no subject at all — excludes ("the service must not use Redis", "do not use Kafka"), and so does a part of what is
  being built after a plain negation ("the importer does not need Kafka", "la versión 2 no añadirá suscripciones"),
  while a modal or a plural keeps the track ("the importer can't use Kafka", "suppliers don't use the checkout"); a
  negated verb whose object is data to protect — personal data, PII, a token, a secret, a key, a password, a card number
  — keeps its track whatever the verb and the subject ("the email doesn't include personal data", "the URL does not
  include the session token", "o email não inclui dados pessoais"); "cannot" reads like "can't".
  +ui recognises confirm dialogs, toasts, snackbars,
  field-level errors and mobile-friendly screens; +api reads "our API needs a v2" as contract work; a public API for a
  screen is +api +ui.
- **Project signal overrides** — `spec_create` learns from your Phase 0 corrections (a track you reject or add; an
  override applies after two consistent corrections) into `.specs/classifier.json`; every override is shown (`overrides`,
  `signalOverrides`, `spec_classify {explain}` / `classify --explain`) and managed with `spec_tracks {action: "signals"}` /
  `dev-spec signals list|set|forget`. A project without the file classifies as the built-in tables say.

### Added — +data track and an example +mobile pack
- **+data** `[DATA]` (data pipelines and data quality) — Data Contracts & Schema Evolution · Data Quality · Pipeline
  Idempotency & Backfills · Lineage & Ownership · Retention & Cost (the last two *extended*: optional at size S); criteria
  US-1.AC-32..35; data-quality, re-run / backfill, freshness-SLA and schema-compatibility tests; `steering/data.md`; guide
  `references/data-pipeline-patterns.md`. Doctor `data-sections`, status, finish checks, brief / matrix / Gherkin,
  add_track, import, project templates, spec_tracks; EN / PT / ES / pt-BR. It turns on from data phrases (ETL / ELT
  pipelines, a data warehouse or lakehouse, dbt, Airflow, CDC, lineage of data, freshness SLAs, CSV ingestion into a
  table, a type-2 SCD) — never from everyday
  words (a lakehouse to rent, parquet flooring, the Portuguese BI card, a horse's lineage, a stock warehouse); a table or
  a query never backs an everyday word — "a BI dashboard over the orders table" is +data, "duplicate rows in the users
  table" is not; BI phrases match at a sentence start or in title case ("Relatório de BI", "BI Dashboard").
- **Example track pack +mobile** — `examples/track-packs/mobile/` (offline & sync, platform versions & rollout, device
  permissions, performance & battery, push notifications; EN / PT / ES): copy it to `.specs/tracks/mobile/` to start.

### Changed
- **A track section holding only its template's guidance is not filled** — at every size: removing the `> **TODO**` line
  alone no longer passes (a code block — a JSON schema, an OpenAPI snippet, a Mermaid diagram — is an answer). A new
  approval is refused on it; a design approved before 1.21 only warns until its next approval.
- The eval findings: SKILL.md 7,968 → ~5,000 words (the tool catalog, track checklists, workflows and reference index
  moved to `references/`); every message prints a runnable `node "<clone>/cli/dev-spec.js"` line (committed files keep
  `dev-spec`); `spec_create {kind: "bugfix"}` / `create` take `reproduction`, `rootCause`, `condition`, `behaviour`
  (prefilled bug report; the root-cause gate is unchanged); the merge title is at most 72 characters, cut at a clause
  boundary; the execution sign-off asks for an explicit yes — a green run is evidence, not the sign-off; with no shell the
  agent asks the user, never a subagent.
- Eleven built-in tracks, 33 built-in templates (+ `change.md`, `steering/data.md`).

### Fixed
- A track section's name written under ANOTHER track's section (e.g. "### Data quality" under "## [PRIVACY] …") no
  longer counts as that track's deleted section.
- Merge titles never cut an emoji in half.

### Upgrade note — track packs with a now-reserved name or marker
- Track packs named `data`, `etl`, `elt`, `pipeline`, `pipelines`, `warehouse`, `datawarehouse`, `lakehouse`, `dbt`,
  `dataquality` or `dataeng`, or marked `DATA`, are now reserved (`analytics` and `mobile` stay free). A feature that used
  one keeps it as a missing pack (doctor `track-pack-missing`, spec_upgrade "from before 1.21"); `dev-spec add-track
  <feature> data` adopts the built-in track, or rename the pack and re-add it.

### Tests
- `node mcp/test.js` 1653 assertions (was 1544), `node cli/test-cli.js` 508 (was 480): sizes
  and the change kind end to end (the no-size scaffolds pinned by hash in EN / PT / ES), the merge driver (six 3-way cases,
  sign-offs, a real two-branch git merge, `--check`), elicitation over a fake MCP client (accept / decline / cancel /
  error / timeout, force, batch), coordinated negation and signal overrides (a precision / recall assertion per track),
  +data (133 EN / PT / ES texts, 100% / 100%) and the +mobile example pack, the eval fixes, and one regression per review
  finding.

## [1.20.0] — 2026-09-30

Easier to maintain and faster to start, with no behaviour change: the maintainer notes, the test suites and the track
engine split into smaller files, and the placeholder corpus pre-generated. Same tools, commands, results and files.

### Changed — for maintainers
- `CLAUDE.md` is a short index over topic files in `docs/maintainers/` (architecture, tracks, gates and approvals, tasks
  and evidence, markdown and trace, templates / imports / exports, lifecycle, MCP, languages, Claude Code integration,
  conventions, quality, testing, extending); the rules needed at decision time stay in the index.
- The test suites are split by area — `mcp/tests/NN-<area>.js` and `cli/tests/NN-<area>-<topic>.js`, NN shared by both —
  over one runner, `scripts/test-runner.js`: `--only gates,09` (a name, an area or a number, plus the files it needs),
  `--list`, `--times`, `--jobs`; independent files run in parallel child processes, the longest first; the last line is
  still `N passed, M failed`, and an assertion that fires after its file has finished counts as a failure. The MCP suite on
  Windows 114–126 s → 40–50 s, in Docker (node:24-alpine) 83 s → 32 s. Every moved assertion is byte-identical; the
  timing-bound ones are measured against a baseline taken in the same test.
- `engine/tracks.js` is split into the registries (`tracks.js` — which now holds `SIGNALS` as data: per track its keyword
  tiers, concepts, hazards and cues), the classifier (`classify.js`) and track packs (`packs.js`). Tuning a track's
  signals no longer edits classifier code. 0 differences over 48,272 `classify()` inputs and 2,077,424 cue calls.

### Changed — performance
- The built-in placeholder corpus (~1,165 rendered templates and their pt-BR twins) is pre-generated by `npm run build`
  into `mcp/lib/engine/corpus.generated.json` and read with one `JSON.parse`. It is stamped with the version and a sha1 of
  the sources it renders from; a clone whose sources don't match renders it as before, and a running process trusts it only
  while the sources it loaded are unchanged (a `git pull` or a rebuild under a long-lived MCP server makes that server
  render from the code it runs). SessionStart ~37% faster natively (542 → 344 ms p50).
- An optional one-file engine for a slow file system (a Docker bind mount, a network drive, WSL's `/mnt/c`):
  `node cli/dev-spec.js bundle` (or `npm run build:bundle`) writes `mcp/lib/spec.bundle.js` — git-ignored, never shipped.
  It is used only with `DEV_SPEC_BUNDLE=1`, and only while every module it holds still has the size and modification time
  it was built from (otherwise the modules load, silently); `DEV_SPEC_BUNDLE_PATH` names another absolute `.js` path. On
  a bind mount the engine loads in ~0.2 s instead of ~0.8 s. Rebuild it after every plugin update.
- Maintainers: run `npm run build` after changing i18n, templates, tracks or a module the corpus renders through;
  `npm run build -- --check` and the MCP suite fail on a stale corpus.

### Tests
- `node mcp/test.js` 1544 assertions (was 1529), `node cli/test-cli.js` 480 (was 471): the build (a stale
  corpus fails, the file-backed sets equal the rendered ones, a missing, broken, hand-edited or foreign corpus falls back to
  rendering, a corpus rebuilt under a running process is not trusted by it), the bundle (its guards, namespace and paths),
  the runner (a self-test on a fake suite) and the docs index.

## [1.19.0] — 2026-09-29

Code you don't have to write twice, and three more kinds of rigor: every design names what it reuses and the implementer
searches before writing, and three built-in tracks for API contracts, user interfaces and operability. 38 MCP tools,
54 commands, ten built-in tracks (was seven).

### Added — reuse and clean code
- **Every design names what it reuses** — a scaffolded **Reuse & Integration** section (the existing modules, components and
  helpers reused or extended, with their paths; what is new and why nothing existing fits; where it lives — module
  boundaries). `spec_doctor` warns `design-reuse` while it is missing, empty or still the template — a warning only, never
  a refused approval; a design approved before 1.19 is never flagged (a new `reuse` approval stamp); a brownfield
  feature's filled integration-plan.md → Integration Points counts; `templates check` warns `reuse-missing`.
- **Task briefs gain a Reuse section** — the design's entries that name the task's files, folders or criteria, and the
  existing source files next to its own (bounded; never a path outside the project, a network path or a link out).
- **Search before you write** — a hard step for the implementer (with a Reuse block in its report: reused / extended /
  created and why); the reviewer checks duplication against the existing codebase, not only inside the diff (a helper
  duplicating an existing one is Important); refactor candidates go to the backlog instead of into the task; extending code
  outside the task's files is a NEEDS_CONTEXT or a converge task, never a silent edit. `structure.md` gains Module
  Boundaries and Shared Code; the constitution stub a reuse principle.
- Guide **`references/code-reuse-and-quality.md`** — search before you write, reuse vs extend vs new (the rule of three),
  module boundaries, duplication, the code smells worth acting on and the refactoring that answers each.

### Added — three built-in tracks: +api, +ui, +obs
- **+api** `[API]` — API Contract · Versioning & Compatibility · Error Model (RFC 9457 problem+json) · Pagination,
  Idempotency & Concurrency · Rate Limits & Quotas; criteria US-1.AC-20..23; contract, Idempotency-Key replay, stale ETag
  (412) and breaking-change tests; `steering/api.md`; guide `references/api-design-patterns.md`.
- **+ui** `[UI]` — Design System Usage · UI States · Accessibility (WCAG 2.2 AA) · Responsiveness & i18n · UI Performance
  Budget (Core Web Vitals); criteria US-1.AC-24..27; keyboard + automated accessibility, form errors, visual regression and
  failed-load tests; `steering/ui.md`; guide `references/ui-design-patterns.md`.
- **+obs** `[OBS]` — SLIs & SLOs · Telemetry · Alerting & Runbooks · Rollout & Rollback · Health & Capacity; criteria
  US-1.AC-28..31; telemetry, burn-rate alert, rollback drill and fault-injection tests; `observability.md` gains SLOs,
  rollout and health; guide `references/observability-patterns.md`.
- Each: doctor `<track>-sections` (the design approval refuses it until filled), status, finish checks, brief / matrix /
  Gherkin, add_track / --remove, import, project templates, spec_tracks; EN / PT / ES / pt-BR.
- Classifier: +api fires on designing an API (ours — "expose a REST API", "publish an OpenAPI spec", "API consumers"),
  not on consuming someone else's ("call Stripe's REST API"); +obs on operating a service (SLOs, telemetry, runbooks,
  rollouts), not on business monitoring or support incidents; +ui on user-facing work, not on the backend behind a page.
  No decision of the seven older tracks changes.

### Upgrade note — track packs with a now-reserved name or marker
- Track packs named `api`, `rest`, `openapi`, `graphql`, `ui`, `frontend`, `ux`, `wcag`, `obs`, `observability`,
  `monitoring`, `sre`, `telemetry` (and the other aliases listed in references/project-tracks.md), or marked `API`, `UI`
  or `OBS`, are now reserved (`a11y` stays free). A feature that used one keeps it as a missing pack (doctor
  `track-pack-missing`, spec_upgrade "from before 1.19"); `dev-spec add-track <feature> api|ui|obs` adopts the built-in
  track, or rename the pack and re-add it.

### Changed
- Ten built-in tracks, 31 built-in templates; the placeholder corpus renders ~1,165 texts.
- `spec_backlog add` of a name that already exists appends the new note (`exists: true`, `appended`) instead of keeping
  the old one silently; a backlog note — a new entry's too — is one line of at most 2,000 characters (past it add is
  refused).

### Fixed
- `references/saas-patterns.md` cited RFC 8594 for the `Deprecation` header — it is RFC 9745 (`Sunset` is RFC 8594).

### Tests
- `node mcp/test.js` 1529 assertions (was 1447), `node cli/test-cli.js` 471 (was 455): the three tracks end to end (a
  precision / recall assertion over 88 hard EN / PT / ES texts — consuming vs designing an API, business monitoring vs
  operability, the backend behind a page — every track combination, legacy packs by name and by marker), the Reuse &
  Integration check and its upgrade path, the brief's Reuse section (a network path, a link out, a big folder), backlog
  notes, and one regression per review finding.

## [1.18.0] — 2026-09-29

A pure refactor: the engine as modules. No behaviour change — same tools, commands, results and files.

### Changed
- `mcp/lib/spec.js` (23,469 lines) is now a facade over `mcp/lib/engine/`: 20 modules by concept (text and paths, files and
  locks, state, markdown, tracks and the classifier, templates, scaffolding, tasks, evidence, trace, gates and approvals,
  doctor and next_action, quality, finish and the catalog, the roadmap, decisions, exports, guards, upgrade, the codebase
  scan) plus one importer per source tool in `engine/import/`. The public object is unchanged (same keys, order, types and
  arities; every operation in one read-cache scope; mutators under the feature lock), and the moved code is byte-identical.
- The module rule: a value needed while a module loads comes through an acyclic `require` (marked `// load time`); every
  other cross-module name is bound at call time by `__link` (`engine/index.js` merges the modules' exports — a name
  defined twice throws); per-call state lives on one object, `CTX` (`engine/ctx.js`), mutated in place.
- `mcp/lib/i18n.js` is a facade over `i18n/en.js`, `pt.js`, `es.js`, `common.js` and `pt-br.js`; each language loads on
  first use (pt-BR is still derived lazily). Load time, measured (Windows, Node 24, p50 of 40 interleaved fresh
  processes, 1.17 → 1.18): 36 files instead of 3 cost ~0.65 ms each before any compile, so the facade turns on Node's
  module compile cache (Node ≥ 22.8 — one file per module in `<os.tmpdir()>/node-compile-cache` or `NODE_COMPILE_CACHE`,
  off with `NODE_DISABLE_COMPILE_CACHE=1`; the first process after an update writes it, 45–60 ms once) and `pt-br.js`
  loads only when pt-BR is read — the guard hook 220 → 238 ms (+8%), `dev-spec status` 211 → 224 (+6%), SessionStart
  345 → 364 (+5%), the observe hook 167 → 156, the stop hook on a "done" claim 252 → 231 (its claim scan no longer derives
  pt-BR's messages); without those two the split cost 10–18% (guard 260, status 243, stop 284).
- On a SLOW file system the extra files cost more: a clone on a Docker Desktop bind mount, a network drive or WSL's
  `/mnt/c` loads the engine in ~0.4–1.7 s instead of ~0.2 s. Keep the plugin on a local disk (Claude Code installs
  plugins there). `npm run test:docker` now copies the repo into each container before running the suites (a local
  disk, as installed); `--mounted` runs from the bind mount.
- Proof: a differential harness ran the 1.17.0 engine and the new one side by side — 897,053 comparisons (pure functions
  over 13,996 corpus strings, every i18n table leaf in four locales, lockstep project scenarios in EN / PT / ES / pt-BR,
  every importer, 57 CLI commands, an MCP session, the hooks with 72 malformed payloads) — 0 differences.

### Tests
- `node mcp/test.js` 1447 assertions (was 1442), `node cli/test-cli.js` 455 (unchanged): the source guards scan every
  `mcp/lib` file, and a new guard checks the module list and that `mcp/lib` requires only Node core or relative files;
  the module rule itself is checked from the sources (each module's `let` list = its `__link` destructure, every name
  exported by a module, none shadowing the `__link` parameter; the load-time requires acyclic and marked), and the load
  time (the compile cache on, no pt-BR in an English process, the stop gate's claim scan deriving nothing).

## [1.17.0] — 2026-09-29

Engineering judgement in the spec: a seventh track for distributed systems and data consistency (the dual-write problem,
outbox, idempotency, retries, consistency models, locking), every design weighing its alternatives and risks, /grill
asking about the constraints, the red → green → refactor micro-cycle inside each task, and plans settled with fluidplan
imported as specs. 38 MCP tools, 54 commands, seven built-in tracks (was six).

### Added — the +dist track (distributed systems & data consistency)
- A seventh built-in track **`+dist`**, marker `[DIST]`: five mandatory design sections — **Consistency Model** (what must
  be atomic, ACID and the isolation level, strong vs eventual), **Cross-system Writes** (every dual write with its
  mitigation: transactional outbox, inbox, saga, CDC or an accepted risk), **Delivery & Idempotency** (at-least-once,
  idempotency keys, deduplication, retry policy, DLQ), **Concurrency** (race conditions, optimistic vs pessimistic locking)
  and **Failure Modes** (partial failures, partitions, each dependency down); `[DIST]` criteria (US-1.AC-16..19: the event
  delivered later without loss or duplicates when publishing fails after the commit, a duplicate delivery applied once, no
  lost concurrent update, a dependency down), data-consistency tasks, failure-injection test rows (+tdd), checklist items
  and `steering/distributed.md`; doctor `dist-sections` (the design approval refuses it until filled), `spec_status`
  `distSections`, clarify questions, brief / matrix / export / Gherkin; EN / PT / ES / pt-BR.
- Classifier: EN / PT / ES +dist signals (named brokers and cross-system patterns strong; queue, retry, webhook,
  idempotency, race condition weak; transaction / consistency only as context), gap phrases ("publishes a UserCreated
  event"), retry / retries counted once. "Create an endpoint that writes a user to Postgres and publishes a UserCreated
  event to Kafka" is `core +dist` in the three languages.
- **`references/distributed-data-patterns.md`** — the dual-write problem, transactional outbox (polling relay vs CDC),
  inbox / idempotent consumer, sagas and compensations, retries with backoff and jitter, deduplication and idempotency,
  consistency models, ACID isolation levels and their anomalies, optimistic vs pessimistic locking, CAP / PACELC, monolith
  vs microservices, large data volumes, and a decision checklist.

### Added — every design weighs its choices
- The core design template gains **Alternatives & Trade-offs** (the options per key decision — pros, cons, the cost of
  being wrong, the one chosen and why) and **Risks** (likelihood, impact, mitigation, owner), EN / PT / ES; doctor warns
  `design-tradeoffs` / `design-risks` when they are missing, empty, still the template, or list fewer than two options —
  a warning only, never a refused approval (a bugfix and a spike are exempt); the design-save hook notes them and
  `templates check` warns about a project design template without them.
- **/grill constraints round** — atomicity, ACID and the isolation level, race conditions, the consistency model, delivery
  guarantees and idempotency, each dependency failing, volume and growth, and a business outcome you can measure after
  release. `spec_clarify` asks one question (`nudges: [{code: "consistency-unstated"}]`) when your own text (never the
  templates') names two such concepts — queues, events, webhooks, async work, concurrency, transactions, retries — or one
  strong phrase (a message queue, publishing an event, a background job, concurrent writes, Kafka…), and neither the
  requirements nor the design answer it (eventual / strong consistency, idempotency, at-least-once, isolation level,
  optimistic / pessimistic locking, outbox…).
- **The TDD micro-cycle** inside each task (adapted from obra/superpowers' test-driven-development, MIT): one behaviour at
  a time, watch it fail for the right reason, minimal code, refactor only on green, code written before its new
  behaviour's test is deleted and redone — with the usual rationalizations answered and the red flags (guard tests,
  characterization tests of existing code and a test an earlier task already turned green are exempt); in the +tdd loop,
  the implementer and reviewer agents and /executeTask.

### Added — import
- **`spec_import {tool: "fluidplan"}`** / `dev-spec import fluidplan <path>|-` — a plan settled with the fluidplan skill
  (`.fluidplan/<id>/`: the finalized PLAN.md / DECISIONS.md, else plan.json + answers.json; English or French labels)
  becomes a new feature: pages → stories, acceptance → EARS criteria (else `[NEEDS CLARIFICATION]`), tasks with their
  ticks, `_Implements:_`, `_Verify:_` and `_Depends:_`, the settled decisions → `decisions.md` + the design's Decisions /
  Alternatives & Trade-offs, rejected ones → Out of Scope, open ones flagged. Inline text (a pasted PLAN.md) works too.

### Changed
- Design approvals record `weigh: true`; `design-tradeoffs` / `design-risks` warn on a design not yet approved or approved
  from 1.17 on — a design approved before 1.17 is never flagged (a pass with a note: it is asked from its next approval),
  and the checks never count toward the spec_upgrade audit's attention. Nothing is refused and no artifact is edited.
- Negated classifier keywords are deduplicated like matched ones; "message queue" hints +dist as well as +saas.
- `spec_templates` lists 29 built-in templates (the `distributed.md` steering stub).

### Upgrade note — track packs with a now-reserved name
- Track packs from before 1.17 named `dist`, `kafka`, `distributed`, `microservices`, `consistency` (or their PT / ES
  forms), or marked `DIST`, are now reserved and ignored. A feature that used one keeps it as a missing pack: doctor's
  `track-pack-missing` and `spec_upgrade` (`track-pack-reserved`) say so. A pack named `dist` is never read as the
  built-in +dist. The way out: rename `.specs/tracks/<name>/` (and its marker and headings if the marker is reserved),
  then `dev-spec add-track <feature> <new-name>` and `dev-spec add-track <feature> <old-name> --remove` — or, for `dist`,
  adopt the built-in track with `dev-spec add-track <feature> dist`.

### Fixed
- `spec_import` no longer stalls on long whitespace runs or long plans: markdown headings and ranges are read by scans (a
  3,000-space heading took 10 s), the importers' trailing trims use `trimEnd` (`/\s+$/` was quadratic), a long dependency
  chain is ordered in linear time, and imported requirements.md lines never open an HTML comment that hides the criteria
  below it (every importer — a Kiro `<!-- … -->` line could hide an acceptance criterion).
- The classifier's shadowing check (a weak keyword inside a longer strong one) is linear — 100 KB of repeated keywords
  took seconds.
- A PT / ES request starting with an infinitive ("Publicar eventos no Kafka") is read in its language: "no" there is em+o,
  not a negation.
- The PT / ES glossary stub lost a space in 1.16 ("produto:uma").
- **Linear markdown readers everywhere** — a heading, list item, table row or marker holding a long whitespace / backtick /
  `#` run (or a line break after it) no longer stalls the MCP server, a hook or spec_import (the readers were quadratic,
  Given / When / Then cubic: a 100,000-character run took 18–30 s in status / doctor / trace / imports; now well under 1 s).
- The BMAD importer's story `Status:` line is recognised with spaces around it (`/^\s*status\s*:/i` had lost its
  backslashes in 1.14).
- A Spanish or short English request is no longer read as Portuguese because it starts with a verb both languages share
  ("Alterar el formulario…; no usar LLM" switched +ai on).

### Tests
- `node mcp/test.js` 1442 assertions (was 1362), `node cli/test-cli.js` 455 (was 438): the +dist track end to end
  (the user's example and a precision / recall corpus in EN / PT / ES, every track combination, a 1.16 pack upgrade), the
  design weigh checks and the nudge (every track's pristine scaffold stays quiet), real fluidplan exports (injection,
  cycles, half-settled decisions), linear-time bounds on adversarial markdown, a guard against backslash-stripped regex
  literals, and one regression per review finding.

## [1.16.0] — 2026-09-29

Day-to-day comfort and reach: undo a tick, revoke an approval, say why a gate was forced and until when; a status line,
MCP tool annotations and argument completion, a plan-mode bridge; specs that notice an amended constitution, criteria
that duplicate or contradict another feature's, and a glossary; Gherkin and Jira / Linear exports, and milestones judged
against the forecasts. 38 MCP tools (was 35), 54 commands (was 52).

### Added — usability
- **Undo a tick** — `spec_complete_task {undo: true, reason?}` / `dev-spec undone <feature> <n> [--reason "…"]`: the task
  reopens (CRLF / BOM kept), its evidence turns stale (`staleBy: "undo"` — a re-tick needs a new run), `ticks[n]` is
  dropped and the untick is logged in `.state.json → unticks` `[{n, at, reason?}]`; a finish or execution sign-off older
  than an untick reads stale. Under the feature lock; never gated (the bugfix root-cause gate only refuses ticks).
- **Revoke an approval** — `spec_approve {phase, revoke: true, reason?}` / `approve <feature> <phase> --revoke [--reason]`:
  removes the phase's approval and its waiting role sign-offs, appends a history record `revoked: true` (no snapshot) and
  never cascades — the phase is pending again, so a later phase can't be approved (`phase-order`) until it is re-approved.
  The human approval guard treats a revoke as an approval action.
- **Waivers** — `force` with `reason` and / or `expires` (`YYYY-MM-DD` or `30d`) records why a gate was forced and until
  when (`waiver` on the approval, its history record and role sign-offs); doctor warns `waiver-expired` once it lapses,
  ROADMAP.md shows each waiver and flags the expired ones, `spec_finish` returns `waivers` and its merge summary lists
  "Waived gates". A force without a reason is still accepted.
- **`spec_stop_check`** and **`spec_log`** — MCP tools for clients without a shell: the end-of-turn evidence gate's
  decision for a closing message, and the commits citing each task from `git log` text the client supplies (the server
  still never runs git or any command).

### Added — Claude Code integration
- **Status line** — `dev-spec statusline` reads Claude Code's status-line JSON on stdin and prints one line: the feature
  with work under way, its tasks, unverified ticks and the next step, in the project language (nothing outside a dev-spec
  project; exit 0 always; reads only `.specs/`). `/spec-statusline` installs it; `statusline --print-config` prints the
  `settings.json` entry with this clone's absolute path.
- **Your defaults** — the environment variables `DEV_SPEC_DEFAULT_LANG` (the language a NEW project gets),
  `DEV_SPEC_STOP_CHECK` (the stop gate where a project leaves it unset) and `DEV_SPEC_GUARD_DEFAULT` (off / on / scope):
  fallbacks only, a project's `roadmap.json` always wins. Put them in Claude Code's `settings.json` `env` block — it
  reaches the hooks, the MCP server and the commands Claude runs alike. (No plugin `userConfig`: it would open a dialog on
  every install and reach neither the CLI nor other MCP clients.)
- **MCP tool annotations** (`readOnlyHint` / `destructiveHint` / `idempotentHint`, `openWorldHint: false` everywhere) and
  **`completion/complete`** (feature slugs for prompt arguments that name a feature; the `specs://` template variables).
- **Plan-mode bridge** — `spec_import {tool: "plan" | "execplan", text}` / `dev-spec import plan - | --text "…"` imports
  a plan pasted inline (a Claude Code plan lives in `~/.claude/plans`, outside the project); the PostToolUse hook
  `hooks/plan-hook.js` (ExitPlanMode) adds one line suggesting `/spec-import` of the approved plan in a dev-spec project.

### Added — spec quality
- **Steering amendments** — requirements and design approvals record the steering that governed them (constitution, the
  active tracks' files, `inclusion: always` files, `fileMatch` files matching the feature's `_Implements:_`); doctor warns
  `steering-changed-since-approval`, next_action adds a re-review hint, and `spec_impact {phase: "steering"}` /
  `dev-spec impact [feature] --phase steering` lists every feature approved under an older version (read-only). Approvals
  made before 1.16 are never flagged.
- **Cross-feature criteria** — near-duplicate or likely conflicting acceptance criteria across active features (EN / PT /
  ES; SHALL vs SHALL NOT, different numbers): doctor warns `cross-feature-acs`, `spec_catalog` returns `crossAcs` and
  SPECS.md gets a "Possible duplicates / conflicts" section. Template criteria and declared `_Supersedes:_` pairs are
  ignored; the comparison is bounded.
- **Glossary** — `.specs/steering/glossary.md` (`steering_scaffold glossary.md`) with entries `- **Term** — definition.
  _Avoid: a, b_`: clarify asks about every avoided word the requirements / design use, doctor warns `glossary`, briefs
  quote the matching entries.

### Added — exports and planning
- **Gherkin** — `spec_export {format: "gherkin"}` / `export [feature] --gherkin`: a `.feature` per feature, one Scenario per
  current acceptance criterion (tags: the AC ID, its planned T-IDs, its track marker), the EARS clauses as Given / When /
  Then verbatim (a criterion that can't be split cleanly is one `Then`, listed in `unsplit`); PT / ES in Gherkin's own
  dialects (`# language: pt` / `es`).
- **Tracker CSV** — `format: "jira" | "linear"` / `export [feature] --tracker jira|linear`: the feature, its stories and
  its tasks as a CSV for the tracker's own importer (nothing is sent anywhere), with the matrix CSV's rules (RFC 4180, the
  formula guard, a BOM).
- **Milestones** — `spec_milestone {action: add | rm | list}` / `dev-spec milestone` / `/spec-milestone`: named target
  dates for sets of features (`meta.milestones`), judged against the forecast ETAs — `on-track` · `at-risk` · `late` ·
  `done` — in ROADMAP.md (a table + "Needs attention") and `spec_roadmap`; they follow a feature's rename / archive /
  restore / remove. `spec_changelog {milestone}` / `changelog --milestone` scopes the release notes to a milestone.

### Changed
- `spec_impact`'s `name` is optional in the MCP schema (phase `steering` only — every other phase still needs it).
- `spec_templates` lists 28 templates (the glossary stub).

### Fixed
- **The guard hook never touches a network path an agent names** (`\\host\share\…` in a Write / Edit, or an absolute
  `_Implements:_` path): inside / outside is decided on the text alone (a project that lives on a share stays guarded).
  It used to stat and resolve it — an SMB connection to that host before the permission prompt, and a hang until the
  hook timeout when the host was unreachable. The PostToolUse hook skips a network `.specs/` file outside the session.
- The README labelled the shipped 1.15 section "Unreleased".

### Tests
- `node mcp/test.js` 1362 assertions (was 1256), `node cli/test-cli.js` 438 (was 402): every new tool, flag and
  surface (MCP and CLI parity, EN / PT / ES), a status line ↔ next_action parity table over 27 project states, a seeded
  fuzz of the EARS → Gherkin splitter (no character lost), the cross-feature detector on true and false pairs in three
  languages, relative timings for the cached criteria table, and one regression per review finding of the four packages;
  existing assertions unchanged except the exact tool / command / template counts and two status-line fixtures.

## [1.15.0] — 2026-09-28

Your own tracks: a project defines its domain rigor (+a11y, +mobile, +compliance…) as a local track pack, and it
behaves like a built-in track everywhere. The catalog says what the system does today (a draft's `_Supersedes:_` no
longer strikes the criterion it plans to replace), and `--shell` accepts WSL's bash.exe when you name it.
35 MCP tools (was 34), 52 commands (was 51).

### Added
- **Project-defined tracks (track packs)** — beyond the six built-in tracks, a project defines its own domain rigor
  (+a11y, +mobile, +dbmigration…) as a folder `.specs/tracks/<name>/`: `track.json` (JSON, comments allowed — `name` =
  the folder, a case-sensitive `marker` such as `A11Y`, a localized `title`, classifier `signals` strong / weak / context,
  the mandatory design `sections` with synonyms, loose words and guidance, an optional `steering` file) plus optional
  markdown fragments — `requirements.md` (criteria), `tasks.md` (the task block, `{{ac1}}` / `{{acs}}` / `{{t1}}` /
  `{{tests}}` naming the pack's criteria and tests as the feature numbers them), `test-plan.md` (rows), `checklist.md`,
  `steering.md`; a `<lang>/` subfolder wins (pt-BR → pt → root). A valid pack is a marker track everywhere, through the
  same registries as the built-in ones (now project-aware, scoped to the engine call like the project templates):
  `spec_classify` (new optional `projectDir`) / `spec_create` / `spec_import` score its signals as literal words;
  `spec_create` scaffolds its `#### [MARKER] <title> — Acceptance Criteria (EARS)` criteria after the US-1 ones, its
  `## [MARKER] <section>` design sections with the `> **TODO**` sentinel, its task block, test rows (+tdd), checklist
  items and steering file; `spec_add_track` adds / removes it (non-destructive); doctor fails `<name>-sections` and the
  design approval is refused until every section is filled; trace_check, spec_status (`packSections`), next_action, the
  roadmap, the design-save hook, the task brief, spec_export and project templates follow it; its `[bracketed]` slots
  are template placeholders, its `[MARKER]` never is. A pack is data only (nothing runs; allowlisted file names only,
  lstat + realpath — a symlink / junction out of `.specs/` is ignored; every size and count bounded) and a bad one is
  reported and ignored as a whole. A feature whose saved track names a pack that is gone or invalid keeps it (with its
  marker, `.state.json → packMarkers`) as an INACTIVE track and doctor warns `track-pack-missing`. New MCP tool
  **`spec_tracks`** `{action: list | init | check, name?, lang?}` (35 tools), CLI `dev-spec tracks [list|init <name>|check]`
  (check exits 1 on an error), command **`/spec-tracks`** (52 commands), guide `references/project-tracks.md`. `tracks`
  is a reserved feature slug (a pre-1.15 feature of that name stays a feature); the PostToolUse hook and the pre-commit
  check never lint a pack's fragments as a feature's spec. Pack sections are marker-bound (a heading counts only with the
  pack's marker, or under one — a core `## Architecture` never satisfies a pack's section) and a name's lead (numbering,
  an emoji, a dash) is ignored when matching, as in the heading; a slot holding a variable (`[the {{name}} screens]`)
  still reads as a placeholder; packs and their placeholder corpus are cached across calls by their files' size / mtime
  (an edit is picked up by the next call).

### Changed (heads-up)
- **Only a shipped feature's `_Supersedes:_` retires the older criterion** in the catalog (SPECS.md), the stakeholder
  export and the traceability matrix — shipped = a finish recorded or the execution signed off, the release notes' rule.
  A draft's declaration now reads "to be superseded by … (not shipped yet)" (JSON `supersedePending: true`, catalog
  `totals.pending`, matrix `counts.supersedePending`) and the criterion stays current; a feature archived without ever
  shipping declares nothing, and its own criteria no longer count as current; a shipped feature counts only the
  declarations it shipped with (one a later change request adds waits until it ships again), and a retired criterion
  names only its shipped declarers. The totals read "N current (P to be superseded), S superseded". 1.14 struck the
  criterion as soon as any feature declared it.
- **`--shell <path to WSL's bash.exe>` is used as given** (`done --run` / `finish --run`): running the checks inside a
  Linux distribution is your choice when you name it, with a one-line note; a bare `--shell bash` still never resolves to
  WSL (Git Bash, else `no-git-bash`), and a run WSL's relay fails is still could-not-run, nothing recorded. 1.14 refused
  that path (`couldNotRun: "wsl-bash"`, no longer produced). `wsl.exe` (named or bare) is no shell — it rejects the
  `-c` every run uses — and is refused (`couldNotRun: "wsl-exe"`); a quoted `--shell "C:\…\bash.exe"` loses its quotes.

### Tests
- `node mcp/test.js` 1256 assertions (was 1221), `node cli/test-cli.js` 402 (was 395): a full +a11y pack end to end
  (classification, the scaffold in EN / PT / ES / pt-BR, the gates, trace, add / remove, a deleted and an invalidated pack,
  twelve kinds of invalid pack, a linked pack folder, the reserved slug, init, a project template, the hook), one
  regression per F4 review finding (R1–R10) and the CLI's `tracks` command; every existing assertion unchanged except the
  exact tool / command counts; the catalog / export / matrix tests that exercise `_Supersedes:_` mark the declaring
  feature shipped (plus the draft / shipped / abandoned cases), and the WSL shell tests follow the new rule.

## [1.14.0] — 2026-09-28

Teams, stakeholders and evidence that holds at the end of a turn: two new tracks (`+sec`, `+privacy`), project
templates, a stakeholder export and release notes, a requirements traceability matrix, approvals by role and a
fast-forward, an opt-in human approval guard, roadmap forecasts, task dependencies and execution waves, red → green
evidence and project checks, harness-observed evidence, an end-of-turn evidence gate, a decision log and spikes, import
from plans / ExecPlans / BMAD, a design-first flow, MCP prompts and resources, a guided tour, Brazilian Portuguese and a
local Linux test runner.
34 MCP tools (was 30), 51 commands (was 44), six tracks (was four).

### Added
- **`+sec` and `+privacy` tracks** — composable like the others and wired through the same data-driven registries:
  `[SEC]` / `[PRIVACY]` EARS criteria, mandatory design sections with the `> **TODO**` sentinel (+sec: Threat Model,
  Security Requirements, Authentication & Authorization, Secrets & Key Management, Security Testing; +privacy: Personal
  Data Inventory, Lawful Basis & Purpose, Retention & Deletion, Data Subject Rights, Processors & International
  Transfers, DPIA), task blocks, test rows, checklist items and the steering stubs `security.md` / `privacy.md`
  (EN/PT/ES). Doctor checks `sec-sections` / `privacy-sections`, the design gate refuses them unfilled, `spec_finish`
  lists their fresh checks, and a task proving one of their criteria gets those design sections in its brief. The
  classifier has EN/PT/ES strong and weak signals for both (+sec also a corroborating-only tier). New references: `security-track.md` (STRIDE,
  ASVS, OWASP Top 10, abuse cases, local security testing) and `privacy-track.md` (GDPR, CNPD, Lei 58/2019 — not legal
  advice).
- **MCP prompts and resources.** The server was tools-only; it now also serves one prompt per plugin command
  (`commands/*.md`, read at runtime — `$ARGUMENTS` from the `args` argument, a one-line preamble for agents without the
  skill) and the project's specs as read-only resources: `specs://roadmap` (ROADMAP.md, else rendered from
  roadmap.json), `specs://catalog`, `specs://steering/{file}` and `specs://feature/{slug}/{artifact}` for 14 allowlisted
  artifacts, capped at 500 entries (`_meta.truncated`). URIs are parsed segment by segment, features resolved like every
  tool, no symlink out of `.specs/`; an invalid URI or prompt is `-32602`, a missing resource `-32002`.
  `SPEC_MCP_PROMPTS=off` drops the prompts (the Claude Code plugin sets it — its commands are already slash commands).
  CLI parity: `dev-spec prompts [name] [--args "…"]`.
- **Project templates** (`spec_templates`, `dev-spec templates [list|init|check]`, `/spec-templates`) —
  `.specs/templates/<artifact>.md` (and `<lang>/<artifact>.md`, which wins) replaces the built-in template of any
  chain artifact, the bugfix and spike variants, or a steering stub (`steering/<file>.md`), with `{{name}}` `{{slug}}`
  `{{summary}}` `{{tracks}}` `{{lang}}` `{{date}}` substituted. Active tracks still get their blocks appended unless the
  template carries them; the templates' own slots count as placeholders, so an untouched custom scaffold is still a
  template to doctor, approve and next_action. `init` copies the built-in ones (never overwrites), `check` validates them
  (CLI exit 1 on an error).
- **Stakeholder export** (`spec_export`, `dev-spec export [feature] [--md] [--write]`, `/spec-export`) — one
  self-contained, offline, printable document for people who don't read markdown folders: a feature (stories + EARS ACs,
  design or bug.md, test plan, tasks with their verification, decisions, approvals, open clarifications) or the whole
  project (roadmap, backlog, a page per feature, the catalog). HTML with the roadmap palette, light/dark and print rules,
  every text escaped and no external URL — or markdown. `write` → `.specs/exports/`, never over a hand-written file.
- **Release notes** (`spec_changelog`, `dev-spec changelog [--since <ISO date|last|all>] [--write]`, `/spec-changelog`) —
  Added (features shipped since then + their ACs), Changed (superseded ACs, change requests with the current AC text),
  Fixed (bugfixes + their root cause), from the spec data only. `write` → `.specs/RELEASE-NOTES.md` and stamps
  `meta.changelogAt` (the default `since`); nothing to report writes nothing.
- **Requirements traceability matrix** (`trace_check {matrix: true}`, `dev-spec trace <f> --matrix | --csv`,
  `spec_export {format: "csv"}` / `dev-spec export [f] --csv [--write]`) — one row per requirement ID (the US-n.AC-m
  criteria, then EC / NFR / SC) with its linked tasks (done, verified + the stable reason, the latest evidence), planned
  tests (+ the test files naming them with `--code`), design sections, current decisions, `_Supersedes:_` both ways and
  whether the row changed since the requirements approval. Stable status codes `verified` · `implemented` · `planned` ·
  `untraced` and gap codes `no-task` · `no-test` · `no-coverage`, computed by the same readers as trace_check and the
  evidence gate (no second verdict). The CSV is RFC 4180 and formula-safe (a cell starting with `=` `+` `-` `@` gets an
  apostrophe); the exported file (`.specs/exports/<feature>.rtm.csv`, `project.rtm.csv`) adds a UTF-8 BOM for Excel and
  the AUTO-GENERATED marker as its last record. The HTML / md feature export gains a Traceability matrix section, the
  project export each feature's counts by status. Informational only — trace_check's verdict doesn't change.
- **Approvals by role** — `roadmap.json` `meta.approvalRoles` (`spec_init {approvalRoles}`, `init --roles
  requirements=product,design=tech+security`, `--roles none` clears): a listed phase is approved once every role has
  signed off its current content (`spec_approve {role}`, `approve --role`); until then the sign-offs wait in
  `.state.json` `signoffs` and doctor, next_action, finish, ROADMAP.md and the guard hook see the phase as pending,
  naming the missing roles. Approvals made before the roles stay approved (doctor and finish warn).
- **Fast-forward approval** (`spec_approve {through}`, `approve --through <phase>`, `/spec-ff`) — approves the filled
  phases in order, each through its own gate (snapshot + history, flagged `batch`), and stops at the first refusal;
  next_action suggests it when every planning artifact passes its gate.
- **Human approval guard** (opt-in; `roadmap.json` `meta.approvalGuard` `off | ask | deny` — `spec_init {approvalGuard}`,
  `dev-spec init --approval-guard`; default `off`, nothing changes) — a new PreToolUse hook (`hooks/approval-hook.js`)
  catches an agent's approval: `spec_approve` under any MCP server prefix, `spec_feature` remove with `confirm`,
  `dev-spec approve` / `feature remove --yes` run through the Bash or PowerShell tool (quotes, chains and nested
  `bash -c` / `cmd /c` / `pwsh -Command` scripts, heredocs and each shell's escapes read by a linear lexer), lowering the
  guard itself, and weakening what it protects (evidence observed → reported, approval roles cleared, a project check
  removed or changed, the stop gate or the edit guard off, a shell write of `.specs/roadmap.json`); a `roadmap.json` that
  no longer parses keeps the guard on (fail closed). `ask` shows a
  permission prompt naming the feature, phase, role and — loudly — `--force` (Claude Code's auto / bypass modes may skip
  it); `deny` refuses it in every mode, tells the agent to stop and ask, and shows the user the
  `! node <clone>/cli/dev-spec.js …` command to run themselves. Silent unless on (a shell command not naming dev-spec is
  never read further), never blocks on its own errors; a guardrail on the approve paths, not a sandbox.
- **Roadmap forecasts** — `_Size: XS|S|M|L|XL_` (1/2/3/5/8 points; unsized = the feature's median, else M);
  `spec_complete_task` records when each task is ticked (`.state.json` `ticks`); velocity = points per working day over
  the last 28 days (project-wide, and per feature with 3+ completions); each feature gets an ETA with a ±25% range,
  chained after unfinished dependencies, or a reason (`not-enough-data`, `no-tasks`, `dependency`, `cycle`, `done`).
  ROADMAP.md / .html gain an ETA column and the velocity line; `spec_metrics` carries `velocity`.
- **Cross-feature overlap** — two active features whose open tasks plan the same files (or an active one planning files
  a finished feature's drift baseline holds), unless ordered by a dependency or declared with `_Supersedes:_`: listed
  under ROADMAP.md "Needs attention", doctor warn `cross-feature-overlap`, one SessionStart line.
- **Task dependencies and execution waves** — `_Depends: 3, 5_` on a task (English-stable; `#3` = 3) names tasks of the
  same tasks.md that must be done first. The next task (`spec_next_task`, next_action, the brief's default task,
  `next --batch`, `spec_status`, the roadmap, `spec_complete_task`'s `next`, the spike's steps, the scope guard's hint)
  is now the first open task whose dependencies are all done — with `skipped` / `blocked` `[{number, waitsOn}]`, and
  next_action's step `fix` when no open task can start. `spec_next_task {waves: true}` / `dev-spec next <f> --waves`
  returns the execution waves of every open task (dependencies done or in earlier waves, no two tasks sharing an
  `_Implements:_` file, a task without `_Implements:_` or a prompt task alone; undeclared tasks keep tasks.md order, a
  `[P]` run together) plus `cycles` and `blocked`. Ticking a task early is allowed (`waitsOn` + a note); doctor fails
  `task-deps` (unknown numbers, self-dependency, cycles) and the tasks approval refuses on it; the brief lists the
  task's dependencies; `spec_append_tasks {depends}` / `append-tasks --depends 3,5`. A tasks.md without `_Depends:_`
  behaves exactly as before.
- **Red → green evidence** — `_Expect: fail_` on a task that writes a test before its fix: a failing run
  `{command, exitCode ≠ 0}` is its proof (`expected: "fail"`, `redRecorded`); a passing run is refused and recorded
  (`unexpectedPass`, reason code `unexpected-pass`) unless the red run is already on record; exit 126 / 127 / 9009 is no
  red test. `done --run` honours it; doctor warns `red-green` (+tdd) for T-IDs made green without a recorded red run.
- **Project checks** — `meta.checks` (`spec_init {checks}`, `init --check test="npm test"`, repeatable, `name=`
  removes one): every brief lists them in its definition of done, and `spec_finish` (and the execution gate) block on
  `suite-evidence` until each has a passing recorded run since the feature's last task activity —
  `spec_finish {evidence}` records runs the agent made, `dev-spec finish <f> --run` runs them.
- **Git-linked evidence** — `done --run` / `finish --run` record `{commit, dirty}` (read-only git, skipped without it);
  the merge summary tags runs `@sha`; `dev-spec log <feature>` lists the commits citing each task ("task #N" with the
  feature name, its T-/AC IDs) plus a +tdd red-first check.
- **Pipe warning** — a `_Verify:_` whose command pipes (`npm test | tee log`) exits with the last command's code, so a
  failing check can read as passing: the brief (`verifyPipes`), `done --run` (a hint before running), doctor
  (`verify-pipes`, warn) and `spec_complete_task` (`pipeMasked: true` + a note) say so.
- **End-of-turn evidence gate** — `hooks/stop-hook.js` on Stop and SubagentStop: when the closing message claims the
  work is done or verified (EN/PT/ES; negations, questions, code and quotes claim nothing, an honest "not verified" is
  never sent back) while a feature active in the last 4 hours has ticked tasks without passing evidence — or a complete
  feature lacks a passing project-check run — the turn is sent back once with a localized reason. A
  `spec-implementer`'s DONE needs its task's `_Verify:_` command(s) and an exit code in its report. CLI:
  `dev-spec stop-check [--message "…"|-] [--agent <type>]` (exit 1 = sent back).
- **Harness-observed evidence** — a new hook (`hooks/observe-hook.js`, PostToolUse + PostToolUseFailure on the Bash
  tool) logs each Bash run of a task's `_Verify:_` command or a project check to a git-ignored, size-bounded
  `.execution/observed.jsonl`. Every run `spec_complete_task` / `done` and `spec_finish {evidence}` record is stamped
  `observed: true | false` (the same command, the same exit code, logged in the last 24 h); `done --run` /
  `finish --run` stamp `"cli"`. Opt-in `meta.evidence: "observed"` (`spec_init {evidence}`, `dev-spec init --evidence
  observed`) makes it the rule: a runnable `_Verify:_` is verified only by an observed (or CLI) run — new reason code
  `unobserved`, and project checks likewise (suiteChecks status `unobserved`). The default `reported` keeps the verdict
  unchanged (the stamp is information only). Claude Code only (an MCP-only client has no hook — use `done --run`); not
  a security boundary.
- **Scope guard** — `guard: "scope"` (`init --guard scope`, `/spec-guard scope`): once tasks are approved, a code file
  no open task names in `_Implements:_` (test files excepted) asks, naming the likely task or `/spec-converge`.
- **Decision log** (`spec_decide`, `dev-spec decide`, `/spec-decide`) — `.specs/<feature>/decisions.md`, committed with
  the spec: `D-1`, `D-2`… with `_Kind:_` `_Date:_` `_Affects:_` `_Supersedes:_` and localized Context / Decision /
  Consequences; append-only under the feature lock, `_Affects:_` validated against the feature. Briefs inline the entries
  citing the task, the merge summary and the export show them, the catalog lists them, trace_check reports
  `phantomAffects` and doctor warns `decision-affects` / `decision-affects-approved`.
- **Spike kind** (`spec_create {kind: "spike", question, timebox}`, `dev-spec spike`, `/spec-spike`) — a timeboxed
  investigation that ends in a decision: `spike.md` (Question · Timebox · Options considered · Evidence · Decision with
  `_Outcome: go | no-go | pivot_` · Follow-up) and investigation tasks; core-only, no requirements / design / tasks gates.
  Doctor fails until the decision is written (warns once the timebox is past), next_action goes question → investigate →
  decide → go (spec the real feature) / no-go (archive) / pivot, finish is ready once decided. The roadmap, catalog and
  export show spikes apart; release notes never list one.
- **Import from plans** — `spec_import` / `dev-spec import` take `plan` (a Claude Code plan-mode file copied into the
  project, or a Cursor `.cursor/plans/*.plan.md`), `execplan` (a Codex ExecPlan) and `bmad` (BMAD-METHOD PRD, epics and
  story files, v4 and v6 layouts), with the existing guarantees (a new feature, the source only read and inside the
  project, mapping + warnings).
- **Design-first flow** — `.state.json` `flow: "design-first"` (`spec_create {flow}`, `create --flow design-first`,
  changed later with `spec_feature {action: "flow"}` / `feature flow`): classification → design → requirements → … for
  every reader of the phase order. A bugfix or spike keeps its own order.
- **`/spec-tour`** — a guided 10-minute tour on the user's own repo: scan it, then take one tiny real change through
  every gate (approvals only on the user's yes), and keep, archive or remove it at the end.
- **Brazilian Portuguese** — `pt-BR` joins EN / PT (pt-PT) / ES as a generated language (`lang: "pt-BR"`), a locale
  derived from the pt-PT texts.
- **Linux test runner** — `npm run test:docker` (`scripts/test-docker.js`, zero dependencies) runs both suites in
  `node:18-alpine`, `node:22-bookworm-slim` and `node:24-alpine` on your own Docker: the repo mounted read-only,
  `--network none`, an unprivileged user; only the first run needs network (pull + a cached image with git). Exit 0 all
  passed · 1 a failure · 2 no Docker. Local only.
- **Behavioural plugin evals** — seven `claude plugin eval` cases (tag `behavior`, EN/PT/ES) grade what the agent does
  once the skill fires, against fixture projects and the real MCP server: plan first, bugfix root cause, evidence
  recorded, no bare tick, local merge only, a refused gate never forced, upgrade audit before apply. See
  `evals/README.md`.

### Fixed
- **What Linux exposed** (found by the Docker runner): the MCP server exited on stdin close before its queued replies
  were flushed — a slow reader got 0 of 8 replies; it now flushes first. Both test harnesses called `process.exit()`
  right after writing, and on a Linux pipe the tail (FAIL lines and the total) was dropped; they exit once stdout has
  flushed. A CLI test's `_Verify: node -e process.exit(0)_` was a `/bin/sh` syntax error (cmd.exe accepted it). Node 18
  prints a RegExp syntax error without its flags (the eval-harness assertion accepts both). The case-folding catalog
  check ran only on Windows/macOS; Linux asserts its counterpart.
- **MCP server stdout errors**: a client that closed its read end (`… | head -1`) made the next write fail with EPIPE —
  a stack trace and exit 1. It now exits quietly 0; any other stdout error prints one stderr line and exits 1.
- **Classifier**: "GDPR-compliant", "HIPAA-compliant", "SOC2-certified", "enterprise-grade" were no signal (a rejected
  `-<letter>` compound); `-compliant` / `-compliance` / `-certified` / `-grade` are accepted suffixes now.
- Review of the 1.14 packages before release (each with a regression test): the ES and PT signals match their EN twins
  (`consentimiento`; encryption in transit and security testing strong in all three); `consent` and retention period /
  policy are weak (one generic word no longer turns +privacy on), lower-case `stride` is no signal (upper-case STRIDE is
  matched case-sensitively), `permission` counts only beside another +sec signal, and "brute force" alone is weak (the
  attack phrase is strong); track markers match case-sensitively (`### Timeout [sec]` inferred +sec and hid a section);
  the generic `[PRIVACY]` synonyms (Processors, Retention, Data inventory, Avaliação de impacto…) count only on or under
  a marked heading (`## Processors and queues` satisfied a deleted section); the pipe check runs over a small shell
  lexer (only `set -o pipefail` before the pipe silences it, pipes inside `bash -c` / `sh -c` / `pwsh -Command` /
  `cmd /c` are flagged, a Windows path ending in `\` before the closing quote no longer hides the pipe); the export's
  approvals table flags a change by content only and shows a `## US-n` story once; classify is back to its 1.13 cost
  (a literal precheck before compiling ~300 keyword regexes).
- Final adversarial review (each with a regression test): the **Stop gate** counts only activity the engine recorded
  (a fresh clone's tasks.md date or a future stamp in a committed `.state.json` made it fire on unrelated work) and its
  reason never hands the agent a `--run` command — it names the `_Verify:_` / `meta.checks` to read, run only if safe,
  and record; `spec_decide` refuses a `decisions.md` that is a symlink, and export / changelog / catalog never copy a
  linked artifact out of `.specs/`; the pt-BR transform leaves a text holding its private-use sentinels as it is (a
  planted one grew the string until the heap ran out); the overlap check, the `_Verify:_` lexer and the export's inline
  markdown are bounded (they were quadratic); an exit-127 re-run of an `_Expect: fail_` task keeps its red proof; a
  re-finish keeps `finished.firstAt` (release notes no longer list a shipped feature again) and a zone-less `since` is
  UTC; a blank plan imports nothing; CLI `decide` keeps repeated `--affects` / `--supersedes` and honours `--kind`,
  `spike` passes `--flow`, `approve --through` labels a forced step in the feature's language; pt-BR keeps descriptive
  verbs descriptive ("que faz T-01 passar", "segue") and says "gerado em <data>".

### Fixed — full review before release (seven parallel reviewers, a dogfood run; every fix has a regression test)
- **Evidence that never ran is no evidence.** `done --run` / `finish --run` turned a shell that could not start, a
  signal, output over 64 MB or (new) a `--timeout` into "exit 1" — a bogus red proof for an `_Expect: fail_` task, a
  failed run for any other. They now refuse and record nothing (stable `couldNotRun` code); a check that crashes (SIGSEGV…) is still a
  failed run. On Windows `--shell bash`
  reached the WSL launcher (`System32\bash.exe`) before Git Bash — every command "failed"; a bare `bash` now resolves to
  Git Bash and the WSL launcher is refused. A red run whose output shows the test never ran (missing test file or
  module, nothing collected) is refused on `_Expect: fail_` tasks — a bugfix shipped with no regression test that way.
- **Markers followed by punctuation were invisible.** `(_Verify: npm test_)`, `_Verify: …_.` and `*Verify: …*` yielded no
  marker, so the task was "verified" with nothing run; `_Implements: x_;` was never traced. One marker reader now ends a
  value before closing punctuation and reads `*…*` italics; doctor warns `malformed-markers` for look-alikes.
- **EARS linted only list items.** ACs written as table rows, headings or bold paragraphs were never checked while
  trace_check counted them; the linter now lints every AC-defining unit, and doctor's `ears` fails (the requirements
  approval is refused) when AC IDs exist but no criterion was linted. A `<!--` inside a code span no longer opens a
  comment that hid the criteria after it.
- **T-IDs are scoped per feature in the code scan**: a new feature's Phase 4 gate passed on ANOTHER feature's
  `test('T-01 …')`. A test file another feature's plan names is no longer this feature's.
- **Project checks are tied to the code**: each recorded run carries a hash of the implementing files; after an edit
  the run reads `code-changed` (finish refuses a re-baseline on an old run). A future timestamp no longer blocks finish.
- **next_action never dead-ends**: re-review names the checks a re-approval would fail; execution roles are named
  (`--role qa`, then `--role product`) and doctor lists the pending sign-off; a finished feature with stale project
  checks asks for `finish --run` instead of "nothing left to do"; duplicate task numbers ask for a renumber instead of a
  re-run that can't help; `impact` names the role a re-approval needs.
- **Stop gate**: PT "no" (em+o) and "se" no longer cancel real PT/ES claims; "All tasks done", "All green", "Tasks 1-3
  done", "Feature complete" and ✅ are claims; "I fixed the 2 failing tests" is not an admission; a spike is never held
  to project checks; the spec-implementer's report needs exit 0 on a must-pass task.
- **Guard**: test files are allowed while a feature's approved test plan is being written (Phase 4), prototype edits
  while a spike is active within its timebox (it has no tasks gate to approve; never over an approved plan at `scope`), and an 8.3 short name, junction or symlink of the project
  is inside it.
- **MCP server**: framing splits on `\n` only — `readline` also split on U+2028 / U+2029 (legal inside JSON strings,
  common in pasted text), so the request was never answered; replies escape them. `id: null` / non-scalar ids get
  -32600, an unknown tool -32602.
- **CLI**: unknown `--flags` are refused with a did-you-mean (`done 2 --rnu` ticked the task with no evidence); `--`
  ends the options; `--include-body=false` is honoured.
- **Change management**: a partial role sign-off no longer hides a feature from the release notes; restore re-links a
  dependency on a feature that is archived too; `spec_decide` closes a code fence left open at the end of
  decisions.md (the entry was unreadable and its D-n reused); append never reuses a removed task's tick time; backlog
  names and notes are one line and can't name an existing feature; `backlog remove` = `rm`.
- **Import and classification**: Kiro specs in PT/ES import their stories; classification reads a summary in its own
  language, the project's only as a fallback, the same on every surface (a PT summary read "no checkout" as a negation); a plan's "Approach" section no longer duplicates its steps;
  an ID-less import no longer gets the template's test rows; PT/ES encryption verbs are +sec signals; section headings
  accept pt-BR (LGPD) names, emoji and "Threat Modeling".
- **Quality**: pt-BR wording (tem que, se mantém, RIPD, Operadores…) and pt-BR templates fall back to `templates/pt/`;
  three quadratic regexes made linear; the SessionStart status is capped at 20 features.
- **Docs**: the red-task and red-green guidance matches the 1.14 bugfix scaffold, `--affects "Data Models"`, `guard:
  "on"`, strict-YAML command front matter, the implementer and reviewer subagents declare their tools, and the demo in
  `examples/` is in the 1.14 shape with a red task.
### Changed (heads-up)
- **GDPR / RGPD / HIPAA now point to `+privacy`**, not `+saas` (classifier and classification matrix). Stored tracks
  don't change: add it with `dev-spec add-track <f> privacy` (MCP `spec_add_track`) where a feature processes personal
  data.
- **The Stop hook is on by default.** A closing message that claims done / verified while recent ticks lack passing
  evidence is sent back once. Opt out per project: `spec_init {stopCheck: false}` / `dev-spec init --stop-check off`.
- **`spec_init {guard}` is a string enum `on | off | scope`** (true / false still accepted as on / off); the result
  reports `true | false | "scope"`.
- **`templates` and `exports` are reserved folder names under `.specs/`** — no new feature can take them. A feature of
  that name created before 1.14 (its folder holds a `.state.json`) stays a feature and is never read as templates.
- **`spec_approve`'s `phase` is optional** — give `phase`, or `through` for the fast-forward.
- `spec_complete_task` can answer the new reason code `unexpected-pass`, and the red-phase hint now suggests
  `_Expect: fail_`.
- **The bugfix scaffold's task 3 carries `_Verify: [command that runs T-01]_` + `_Expect: fail_`** (its red run is
  the proof), and guard test T-02 — green before and after the fix — is no longer in task 4's `_Makes green:_`, so
  doctor's `red-green` stops warning about it on every bugfix. Existing bugfixes keep their tasks.md.
- **The evidence rule now reaches agents that never load the skill**: `spec_complete_task`'s description states it
  right after its first sentence, and the MCP server's `initialize` instructions right after the workflow overview —
  no run of a runnable `_Verify:_` → don't call the tool (not bare, not with a note); name the command and ask for its
  output. The behavioural eval caught agents going straight to the tool and ticking with a "no shell, not run"
  note. The skill's description names bug reports (EN/PT/ES triggers) and the +sec / +privacy tracks.
- `spec_status` returns the feature's `kind` (feature · bugfix · spike) and `flow` (requirements-first ·
  design-first; `spec_list` rows name `flow` only when design-first); the task brief's reply line asks the implementer for the report path
  (the SubagentStop gate finds its evidence through it).
- `initialize` advertises `prompts` and `resources` besides `tools`; `spec_import`'s `tool` gains `plan` · `execplan` ·
  `bmad`, `spec_create`'s `kind` gains `spike`, `spec_feature`'s `action` gains `flow`.

- **Unknown CLI `--flags` are refused** (exit 1, with a did-you-mean) — a script with a mistyped flag now fails loudly
  instead of running without it; `evals` still forwards its own flags.
- **Doctor's `ears` check can now fail on criteria it never saw**: ACs written as table rows, headings or bold
  paragraphs are linted (and so reported by the save and pre-commit hooks).
- **MCP: an unknown tool is a JSON-RPC error `-32602`** (it was a result with `isError`), and so is `tools/call`
  without a name.
- New stable codes: `suiteChecks` status `code-changed`; `spec_complete_task` / `done --run` `couldNotRun`; doctor
  warnings `malformed-markers` and `outside-code-artifacts`. `done --run` / `finish --run` take `--timeout <seconds>`;
  `spec_append_tasks` takes `makesGreen`, `expectFail`, `size` and `depends` (CLI `--makes-green`, `--expect-fail`,
  `--size`, `--depends`); `spec_backlog` takes `remove` (= `rm`). The four opt-ins above add: reason code and suiteChecks
  status `unobserved` (only with `meta.evidence: "observed"`), an `observed` field on `spec_complete_task` results and
  suiteChecks items, `evidence` and `approvalGuard` on every `spec_init` result, `skipped` / `blocked` / `waitsOn` on the
  next-task surfaces once a task declares `_Depends:_`, doctor check `task-deps`, and `spec_export`'s `format: "csv"`.
### Tests
- `node mcp/test.js` 1221 assertions (was 766), `node cli/test-cli.js` 395 (was 257); the README tool tables are
  checked against all 34 live tools in EN/PT/ES again, and both suites also run in Linux containers
  (`npm run test:docker`).

## [1.13.0] — 2026-09-26

A full audit of the engine, then gates you can trust and the change-management layer that comes after
a spec is approved: impact analysis, convergence, a living catalog, drift, metrics, import from other
spec tools, an opt-in guard, scoped steering and an upgrade path for projects made by an older version. 30 MCP tools
(was 23), 44 commands (was 35).

### Fixed — audit of 1.12 (every fix has a regression test)
- **Evidence gate.** A task whose `_Verify:_` names a runnable command was "verified" by a text note, and a
  bare `{exitCode: 0}` verified a task on its own. Now only `{command, exitCode: 0}` verifies it; a note
  ticks it but leaves it unverified, an exit code only counts next to its command ("exit 0" without one
  is kept as a note), and `{exitCode}` alone is rejected. A failed run on an OPEN task used to be
  discarded — every run is now recorded (never ticked) with a short history (last 5), and a later note
  can't clear it. Evidence records are stamped with their task's text and `_Verify:_` command, so the
  second of two tasks numbered `3.` never borrows the first one's passing run and an edited command's old
  run no longer counts. `spec_complete_task` returns a stable reason code (`unverifiedReason`:
  `failed-run`, `manual-note-on-runnable-verify`, `duplicate-number`, `stale-evidence`, `no-evidence`);
  doctor, `spec_finish` and the ROADMAP.md / ROADMAP.html "needs attention" line list each unverified task
  with a localized reason (`#1 (latest run failed), #3` — the roadmap used to show only a count), the roadmap's
  in its chrome language. A `.state.json` whose evidence/approvals aren't objects is refused
  before tasks.md is touched. A task with no runnable `_Verify:_` stays outside the run gate: a v1.12 bare
  `{exitCode: 0}` there still verifies (legacy evidence never leaves a task worse off than none) and a later
  note becomes its summary. `verified` is one verdict on every surface (`spec_complete_task`, `spec_status`,
  `spec_impact`, doctor, `spec_finish`, ROADMAP.md): `spec_complete_task` answered `verified: false` with no
  `unverifiedReason` for a task with no runnable `_Verify:_` and nothing recorded while doctor and finish passed
  it — it is now verified with `nothingToVerify: true`, `unverifiedReason` is present whenever `verified` is
  false, `done` prints no "(verified)" for it and `spec_impact` says "nothing to verify" (the `spec_complete_task` tool description no longer says doctor and finish
  keep listing such a task).
- **Placeholder and approve gates.** An untouched scaffold passed `doctor` with `readyToAdvance: true`,
  and `spec_approve` stamped anything. Doctor has a `placeholders` check (fail for the current and earlier
  phases, warn for later ones), the approval runs that phase's checks and refuses while any fails, and
  `next_action` no longer loops recommending an approval the gate refuses (it names what it fails on).
  `next_action` also stopped telling a brand-new feature to fix the checks of phases it hasn't reached.
  `spec_finish` could be "ready" with an artifact edited after its approval, template placeholders left in
  the chain, or a bugfix without a root cause; each now blocks. A bugfix's fix task could be ticked before
  bug.md's Root Cause was written — tasks after the root-cause task are now refused until it is, and the
  template's own "Fix the root cause" task can't open the gate for itself. The requirements.md hook no
  longer says "all clean" while placeholders remain. Placeholder detection is a lookup, not a guess from the
  bracket's shape: a bracket is a template placeholder only when its text (case and spacing ignored) is one a
  scaffold writes — the current templates (every builder, EN/PT/ES, every track combination and kind), the 1.12.1
  templates (kept as a static list, so a spec scaffolded by 1.12 is still read correctly) — or a generic
  TODO / TBD / TBC / FIXME / `…`. Everything else in brackets is your content: real values in a criterion
  (`[free: 60, pro: 600, enterprise: 6000]`, `[admin, billing-manager, read only]`, `[10 MB, 25 MB for pro]`, `[owner, admin]`)
  never refuse an approval, and an approved 1.12 spec with bracketed values stays finishable (a shape heuristic
  flagged those, so upgraded, fully-done features failed doctor, `next_action` said "fill requirements.md" at 5/5
  tasks and finish was blocked). Code is left alone (`[Authorize]`, `[dependencies]`, `[]`) except the templates' own
  `` `[path]` ``, a slot left inside a half-edited template sentence is still found, the ID-list check is
  linear (a long space-separated ID list in one bracket used to freeze the server); and it treats the
  scaffold's verbatim +saas/+ai tasks as real tasks. A core-only feature's Signals line is written as
  `- none beyond core` (PT/ES too) — in brackets, the gate refused every core-only classification (created or
  imported) on the tool's own answer — and a pre-1.13 `[none beyond core]` is not a placeholder either.
  `tests` and `execution` were stamped unchecked (an untouched scaffold with 0 tasks done was "finished 0m" in
  `spec_metrics`): approving `tests` now needs every planned T-ID named by a test file (+tdd, `tests-in-code`) and an
  `evals/golden.json` of the feature's own (+ai, `eval-sets`) — nothing to approve on a core-only feature — and
  `execution` runs `spec_finish`'s blockers; `spec_metrics` also reads `finished` from the finish `spec_finish {write}`
  records. A file date alone no longer blocks `spec_finish`: a 1.12 bugfix design approval (no fingerprint) judged
  bug.md by its mtime, so every clone or copy was "changed since approval" and couldn't finish — bug.md is now
  reported as untracked (a warning to re-approve), a pre-1.11 approval's date check is a finish warning, and
  `spec_impact` says `baseline: "none"` (changed unknown) instead of "only its fingerprint was recorded".
- **Gates next_action follows.** SKILL.md calls Phase 4 (failing tests / eval harness) the hard gate, yet no
  surface ever asked for it: on a +tdd feature `next_action` went from the tasks approval straight to "Implement
  task #1" with `gatesOk: true`. Phase `tests` is now pending on a +tdd / +ai feature once its test or eval plan
  exists — `next_action` asks for it (`/writeTests`, then `/approve <f> tests`) before any task, and `gatesOk` /
  `spec_finish` count it (never for a bugfix: its failing regression test is a task). A bugfix's design gate
  (bug.md — Reproduction + Root Cause) was never pending either, because `pendingGates` looked for a design.md:
  it wasn't asked for, finish didn't need it and a later root-cause edit went unnoticed. It is now due on bug.md,
  like approve, impact and changed-since-approval already read it.
- **Phase by phase.** SKILL.md presents each phase for approval before the next one starts, but `next_action` went
  from "fill requirements.md" straight to "fill design.md" and asked for approvals only once the whole chain was
  written — and `spec_approve` took a bugfix's tasks before its design. `next_action` now walks the active phases in
  order (classification, requirements, design, test/eval plan, tests, tasks) and, for the first one not approved yet,
  says fill it → fix what its gate refuses → approve it; the next phase starts only after that approval (a changed
  artifact's re-review still comes first — for the artifacts that can be re-approved now: one of a phase after the
  first pending gate waits for that gate, since approve would refuse it on `phase-order` and next_action looped;
  implement, verify, drift and finish follow). Approving a phase while an
  earlier one is still unapproved is refused (check `phase-order`, naming the earlier phase — EN/PT/ES) unless forced.
  A finished feature whose `execution` approval exists but predates a later approval or change request (an upgraded
  1.12 feature after its new tests sign-off) was told the final approval was missing; it is now asked to re-confirm
  it, naming what came after (EN/PT/ES).
- **Task scanner.** Tasks inside HTML comments or fenced code were counted and ticked, `complete` ticked
  the first regex match in the file, `01.` wasn't task 1, and a stray unclosed `<!--` or fence hid every
  task below it (the feature could read as complete). One comment- and fence-aware scanner now serves
  status, next, complete, brief and finish; task numbers are numeric; a duplicated number resolves to its
  first OPEN task (doctor warns `duplicate-tasks`), `done --run` runs the `_Verify:_` of the task it
  ticks, and the tick lands on exactly that line (CRLF kept). Markers in a fenced example under a task
  (`_Verify:_`, `_Implements:_`, AC/T IDs) are the example's, never the task's: `done --run` doesn't
  execute them, trace_check doesn't count them as coverage or planned files, and `spec_task_brief` takes no AC / T-ID
  from them (the example's IDs gave the brief a foreign criterion and test, the tdd loop and an "unresolved" warning).
- **Tracks.** A Mermaid node `X[AI]` or prose mentioning `[AI]` switched +ai on (doctor then failed ten
  "missing" AI sections). Tracks are now stored in `.state.json`; older features are detected from real
  headings only. `'tdd,saas'` / `'+saas +ai'` are split, unknown names get a did-you-mean error, and
  `spec_create` on an existing feature with new tracks adds them the way `spec_add_track` does. `add_track`
  now updates the Active Tracks line, the track's steering, its template tasks (once) and the stored set.
  A fresh scaffold starts at phase `requirements` (it could report a later one), dot-folders and non-slug
  folders are no longer listed as features, and a tasks-ready feature with nothing done shows 📋 planned.
- **Sections and the merge title.** `extractSection` matched the H1 title (`# Bug: Fix login crash` was
  the Fix section, and fed the merge summary) and any heading merely containing a synonym (`Fixtures` as
  Fix). A synonym must now start an H2+ heading, word-bounded. `spec_status` distinguishes a section that
  is present from one that is filled.
- **Traceability, EARS, clarify.** An OPEN task's `_Implements:_` file that isn't written yet was a
  gap (it is the plan: `plannedImplFiles`); at a drive root (`subst Q:\`) every `_Implements:_` path read as
  outside the project. `_Implements: src/app.js:12_` / `src/app.js#L12` named the file for coverage and the drift
  baseline but a missing one for trace_check (doctor and `spec_finish` failed "files that don't exist"); every reader
  now drops the anchor — `next --batch` too (`src/pay.js:10`, `src/pay.js#L50` and `./src/pay.js` went to three
  parallel implementers as three files; a folder now also overlaps the files under it) and the brief's design
  sections (the raw spelling found none). EC-/NFR-/SC- IDs got `no-id` warnings, a deeper sub-list split its criterion, and a
  template criterion linted clean (new `placeholder` code). A stray unclosed `<!--` above the criteria hid every AC
  from the EARS linter (0 criteria, verdict pass — so the requirements approval passed a criterion with no modal verb)
  while trace_check counted them all; a marker that never closes is now plain text there and in placeholder
  detection, as it already was for tasks. Every fence-aware reader shares one CommonMark closer rule: a closing
  fence carries no info string and is at least as long as its opener — a `js`-tagged fence line inside an open
  block used to close it, so the rest of requirements.md read inverted and its ACs vanished from EARS and
  trace_check. `clarify` finds IF…THEN per criterion, keeps
  real line numbers after multi-line comments and groups placeholder questions, and never asks a bugfix for
  non-functional requirements — its EN/PT/ES template has no NFR section by design, so a filled bugfix stayed
  `needs-clarification` forever at the step next_action points to. The classifier negates
  across filler words ("sem uso de IA") while PT "no uso do LLM" stays em+o. Every template AC now has a
  task and a test row, so a fresh scaffold traces clean once filled. `spec_create` on an existing feature adding
  +tdd with +saas/+ai planned test rows for US-1.AC-5…AC-9 its requirements never had (`spec_add_track` already
  didn't) — both now share one rule — and `trace_check` reports a test-plan row covering an AC requirements.md
  doesn't define as a gap (`phantomAcsInTests`; doctor and the test-plan approval see it).
- **Robustness.** MCP arguments weren't type-checked: `number: 1.9` (or `1e21`) ticked task 1, `name: {a:1}`
  created `.specs/object-object/`, `cap: "abc"` scanned nothing. Arguments are now validated against each
  tool's `inputSchema` (safe integers, enums, minimum, array items, nested objects) with localized errors.
  Valid JSON of the wrong shape in `roadmap.json` / `.state.json` crashed mutators after their destructive
  step (remove deleted the folder, then threw); it is now refused up front like unparseable JSON.
  Prototype keys (`constructor`, `__proto__`) as feature, steering or rule names are plain keys. `spec_depend`
  accepted dependencies on features that don't exist. `spec_roadmap` reported a refused ROADMAP.md write as
  success. The eval harness now resolves accented and legacy slugs and rejects wrong-shaped sets.
- **CLI ↔ MCP parity.** `finish --include-body`, `classify --name` and `ears --text "…"` / `ears -` match
  their MCP arguments; trace, doctor and the hook list every gap kind with its IDs (they could print
  "gaps-found" with nothing under it); a value flag no longer swallows the next flag; repeated `--add` /
  `--rm` / `--req` are all kept; `--tracks` is merged with positional tracks everywhere; `backlog rm` of an
  unknown name is an error; `ears --text "---"` is a value; approvals default to the same approver on both
  surfaces; `--lang` is checked against `en|pt|es` like the MCP enum (an unknown value such as `fr` became
  `en` and was saved — `init` rewrote the project language). The new MCP enum validation was case-sensitive while
  the CLI (and the 1.12 MCP) took `Design` / `PT` / `Bugfix`: enums the engine folds (phase, lang, kind, action) are
  case-insensitive on both surfaces (`backlog ADD` too); `spec_import`'s tool stays exact.
- **CLI switches, numbers and refusals.** Boolean switches were read by truthiness, so `--x=false` turned them
  ON: `done --run=false` ran the `_Verify:_` commands, `add-track --remove=false` removed the track, `--write=false`
  wrote. `--x=true|false` (1/0, yes/no, on/off) is now honored and any other value is an error. The CLI refuses
  what MCP refuses: a task number like `1.9` / `2abc` (`brief 1.9` briefed task 1 — the engine now refuses it on
  both surfaces), `--cap` / `--max` that aren't integers ≥ 1 (`scan --cap -3` scanned nothing; `spec_next_task`
  `max` gets `minimum: 1` too), an unknown `--kind` (a typo scaffolded a plain feature for good) or backlog action
  (`backlog delete X` just listed), and the hidden CLI-only aliases are gone: `feature delete X --yes` removed a
  folder and `backlog remove X` an item that `spec_feature` / `spec_backlog` refused (exit 1 now, like MCP). With
  `--json`, a refused operation prints the engine result (`{ok: false, error, recorded…}`) on stdout, as MCP
  returns it, and exits 1 — stdout used to be empty.
- **Localization.** CLI human output, SessionStart phase names, argument errors and the eval harness speak
  the feature's (or project's) language — EN/PT/ES; `--json` is unchanged. Leftovers fixed: status section
  labels, `depend` and `add-track` lines, usage prefixes, `unknown command`, EARS severities, doctor's ears
  detail, `spec_add_track`'s `added` entries and the ROADMAP.md / ROADMAP.html phase column were English in
  PT/ES projects (the JSON `phase` stays English-stable).
- **Pre-commit.** Staged paths with accents (`serviços/.specs/…`) were quoted by git and skipped; names are
  now read NUL-separated, and the output names the phantom and uncovered IDs. A requirements.md with EARS
  warnings or template placeholders no longer reads "EARS clean" — a non-blocking ⚠ line names them.
- **`done --run` on Windows.** cmd.exe (the default shell) has no single quotes, so `_Verify: node -e
  'process.exit(1)'_` exited 0 and the task was recorded as verified. A `_Verify:_` in POSIX syntax (single quotes,
  `$VAR`) is now refused before anything runs unless `--shell` picks a shell (`--shell bash`, or `--shell cmd` to
  run it under cmd.exe anyway). The "retry with `--shell bash`" hint is printed only when cmd.exe itself failed (an
  unknown command — exit 9009 —, its own syntax error, a path it can't find; EN/PT/ES Windows wording), never after a
  check that ran and failed (`node tests/x.js` → exit 1), which needs a code fix. A red-phase task (it writes a test
  that must FAIL) carrying a must-pass `_Verify:_` could never be verified — `--run` refused the red run and a note
  left it unverified, with no word on why; its refusal, its note and `next_action`'s verify step now say to move the
  command to the fix task, or drop it and record the red run as a note (`redPhaseVerify: true`, EN/PT/ES), and the
  bugfix template's tasks comment says its failing-test task carries no `_Verify:_`.
- **`spec_impact --phase test-plan` / `eval-plan`.** `next_action` listed test-plan.md (and eval-plan.md) among the
  artifacts changed since their approval but offered only `--phase design`. `spec_impact` (MCP enum and CLI) now takes
  `test-plan` — the T-ID row diff (added / modified / removed planned tests; re-padding a table column is no change) with
  the tasks making each changed test green; `--reopen` unticks a modified test's done tasks and lists a removed test's in
  `retire` (never redone, EN/PT/ES) — and `eval-plan` (a section diff, like design); next_action and doctor name the
  right phase for each changed file.
- **Concurrency, Windows files and foreign `.specs/`.** Two processes completing tasks of one feature at the same
  moment (two editors' MCP servers, or MCP + `dev-spec done`) lost ticks and evidence while both answered ok — the
  feature mutators (complete, approve, append-tasks, add/remove track, `spec_create` re-run on an existing feature,
  impact `--reopen`, finish `--write`, brief `--write`, metrics `--write`) now hold a cross-process lock (`.specs/<feature>/.lock`, reclaimed when its
  process is gone) and a caller that can't get it within `DEV_SPEC_LOCK_WAIT_MS` (default 10 s) gets a localized
  "busy" error with nothing changed (a caller whose feature folder was removed, renamed or archived while it waited
  answers not-found on fresh reads — it recreated a zombie folder from its stale pre-lock check); tasks.md ticks and track additions are written atomically (a concurrent reader no
  longer sees a truncated file). `spec_feature` rename / archive / remove / restore never move or delete a folder
  another process is writing (they moved it away mid-write: a zombie `.specs/<old>/` came back and a feature's ticks
  and its spec split between two folders) — they wait on the same lock, which moves with the folder and is released
  there (left behind, it kept the renamed feature "busy"). `roadmap.json`'s read-modify-writes (depend, backlog, the
  prunes of create / archive / rename / remove / restore, init `--lang` / `--guard`, roadmap `--lang`) hold
  `.specs/.roadmap.lock`: two processes adding backlog items at once kept about half of them, and a dependency could
  vanish (its feature then read as unblocked). The lock itself guarantees one holder at a time: a waiter that found a
  just-released lock gone read it as stale and deleted the NEXT holder's fresh lock (and a holder's release deleted
  whatever lock sat at the path), so under contention two processes ran the read-modify-write at once — 80 parallel
  `dev-spec done` calls all answered ok and kept 49–71 ticks. A lock that can't be stat'ed is never stale, a stale
  lock is removed only under a `<lock>.reclaim` guard while it is still the lock judged stale, and a holder removes
  only the lock carrying its own token. A stale lock that can't be removed (held open without delete sharing by a
  scanner or sync client, a read-only folder, a folder named `.lock`) spun at 100% CPU with no deadline and froze
  the MCP server; it now waits like a held lock and answers `busy` + `stuck` with a localized "delete it by hand"
  error. The lock files and their reclaim guards are git-ignored by a `.specs/.gitignore` that init, create and every
  lock acquisition keep (an existing one only gains the missing lines): a lock left by a killed process showed in
  `git status`, `git add -A` committed it, and on a clone its fresh checkout time kept the feature "busy" for two
  minutes before the reclaim deleted a tracked file. `brief --write` (`spec_task_brief {write}`) resolved the feature,
  and a rename / archive / remove landing before its write recreated a zombie `.specs/<old>/.execution/` that listed
  as a phantom feature and blocked renaming back — it and `metrics --write` now wait on the lock like every writer.
  `feature remove` deleted the folder in place, so its `.lock` went early while the folder still existed: a waiter took a
  fresh lock in the half-deleted folder and wrote into it, and the removed feature came back (`.state.json`,
  `.history/`) after an ok remove (1 run in 12 under stress). The folder is now renamed to a dot tombstone
  (`.specs/.removing-<slug>-…`, the lock inside) before it is deleted — waiters find nothing to lock and answer "not
  found" — and a tombstone a failed delete leaves is swept by the next remove. A process killed between creating a lock
  and writing its note left an EMPTY lock that blocked the feature for two minutes: the note is now written with the lock
  (a temp file hard-linked into place; an O_EXCL fallback where links are unsupported) and a noteless lock older than 5 s
  is stale. Archive / rename / restore / remove answered a raw, untranslated `EPERM` when another program held the folder
  open for more than 60 ms: the rename is retried for ~1.4 s (the lock is held), then a localized "folder in use, try
  again" (EN/PT/ES). A lock taken inside another (a folder move's roadmap lock) could wait a second full
  `DEV_SPEC_LOCK_WAIT_MS`; it now gets what is left of the outer budget. The temp files a killed process leaves
  (`<file>.<pid>.<ts>.tmp`) and leftover tombstones are git-ignored too.
  When a generated file couldn't be replaced
  (read-only or locked on Windows, a folder in its place) every mutator and hook run left a full-size
  `ROADMAP.md.<pid>.<ts>.tmp` in `.specs/` — the temp file is now always removed (and a brief Windows lock is
  retried). A BOM-only re-save ("UTF-8 with BOM", Windows PowerShell 5.1) of an approved artifact counted as
  changed-since-approval and blocked `spec_finish` while `spec_impact` showed nothing changed — a BOM is ignored like
  CRLF, and approvals recorded over a BOM file still match. SessionStart printed a dev-spec status block for a
  `.specs/` that belongs to another tool; it now applies the PostToolUse ownership check. The MCP server refuses a
  network `projectDir` (`\\host\share`, `//host/share`, `\\?\UNC\…`) before touching it — a tool call made the server
  connect out over SMB to any host it named (and hang on an unreachable one); WSL paths and `\\?\C:\…` stay accepted.
- **Docs.** SKILL.md claims match the engine (every execution loop ends in `spec_complete_task
  {evidence}`, the EARS example passes the linter, the constitution check is section presence), the
  description is trigger-accurate and under 1,024 characters, rule files stay true in the copy
  `rules <tool>` prints, PowerShell saves rule files as UTF-8, and the prose guard against PR/CI wording
  covers EN/PT/ES. The worked designs "a complete design.md looks like" (`scale-design-template.md`,
  `mandatory-ai-design-sections.md`) had no Constitution Check, so the 1.13 design gate refused a copy of
  them — both now carry a filled Constitution Check and Complexity Tracking. The improvement-spec example
  used bare `AC-1` headings, which trace to 0 ACs; it uses `US-1.AC-n` criteria. The demo project
  (`examples/demo-project`) passes doctor with verdict PASS again, from a fresh clone too: its approvals carry
  fingerprints, its steering and classification are filled, its edge cases are covered and its Phase 4 tests
  exist; `examples/README.md` shows the real outputs, and `cli/test-cli.js` compares them on every run. README /
  INSTALL / llms-install / CONTRIBUTING no longer hard-code test counts that go stale with every assertion.
  README (EN/PT/ES) and AGENTS.md say the ROADMAP.md "needs attention" line names each unverified task with its
  reason (they still said it showed a count); README, AGENTS.md, tooling-reference and `dev-spec help` say `reopen`
  never unticks a removed criterion's tasks (`retire` lists them); `/approve` and the `spec_approve` description put a
  test-plan row citing an undefined AC under the test-plan gate, where it is checked (they listed it under tasks).
  tooling-reference says `dev-spec drift` also exits 1 on a stale baseline or an unreadable state, as the CLI help,
  AGENTS.md and `/spec-drift` do (it said only on drift).
- **Planning gates and test-plan rows.** At the requirements and design gates `spec_doctor` failed `traceability`
  on the untouched tasks.md / test-plan.md template ("tasks reference unknown ACs (typos?): US-1.AC-3…") for any
  feature whose ACs aren't the template's — while the same report called that file a later phase's template, "not
  blocking yet", and the approve gate passed. The gap kinds that read a later phase's still-template artifact are
  deferred (a warn, "not traced yet"); once it is written they fail as before. `spec_add_track tdd` (and
  `spec_create` +tdd on an existing feature) planned the template's US-1.AC-1…4 / US-2.AC-1 rows for requirements
  that were already written (an import) — a test for a criterion the feature lacks, approvable; the rows now come
  from its own AC IDs (one generic row each). `spec_import` with +tdd still planned the template's rows (it scaffolded
  before writing the imported requirements): trace said "(typos?)" on a fresh import and doctor failed traceability
  once real tasks were imported. It now plans the imported ACs too, and the scaffold tasks.md it keeps when the source
  has none cites only imported ACs and the tests covering them — else a localized placeholder. Its +saas / +ai track
  tasks (and the ones `spec_add_track` appends) cite a criterion only when requirements.md defines it AS that track's
  (under a `[SaaS]` / `[AI]` heading or carrying the marker): kept by number, tenant isolation / load test / the
  prompt task "covered" an import's unrelated US-1.AC-5…8 (a coupon, a checkout) and trace_check passed with those
  criteria implemented by nothing.
- **Bugfix root-cause task.** Ticking the root-cause task while bug.md → Root Cause is still empty stays allowed (it
  is the task that writes it) but returns `rootCausePending: true` with a note, and a later task's refusal no longer
  says "do task 2 first" for a task already ticked — it says the section is still empty (EN/PT/ES). A Reproduction or
  Root Cause that quotes bracketed evidence — `[object Object]`, a regex class `[A-Z]`, a log tag `[WARN]`,
  `[Error: ENOENT …]` — was "not filled" in every language (doctor, the requirements / design approvals, the fix tasks
  and finish refused a documented bug, naming no bracket); in bug.md only the bug report's own slots, or a section
  holding nothing but brackets, count as unfilled — the 1.12 behaviour for evidence.
- **Removed criteria.** `spec_impact --reopen` unticked the tasks of a REMOVED AC with "redo them with fresh
  evidence" — `next` then pointed at re-building a feature the spec no longer has — and doctor called the leftover
  reference a typo. A removed criterion's tasks are never unticked (nor by a design section naming only removed
  criteria): `spec_impact` lists them with their test rows in `retire` `[{id, tasks, tests}]` to delete or repoint,
  and `trace_check`'s informational `removedAcs` `[{id, changeRequest}]` lets doctor, trace and the approve gate say
  "ACs a change request removed … (change request #N)" instead of "(typos?)".
- **Finished features.** After `spec_finish {write}`, `spec_next_action` kept answering "close the feature with
  /spec-finish" — even after the `execution` approval — and never mentioned drift, so following it re-baselined over
  drifted files without a word. It now answers `finished` (asking for the `execution` sign-off while it is missing)
  or `drift` with the changed files and the decision (spec wrong → `spec_impact`, code wrong → fix, harmless →
  re-finish), plus a structured `drift`; a re-finish over a drifted baseline returns `baseline.replaced` and the CLI
  prints the files it accepted. A feature that changed after its finish — a change request or a re-approval newer
  than the baseline (tasks re-approved after `spec_append_tasks`), or an `_Implements:_` file the baseline never
  recorded — read "finished — nothing left to do" again once its tasks were done, drift called it unchanged (a new
  implementing file was never hashed), the catalog called it finished and the old execution sign-off still counted.
  `spec_next_action` now answers `finish` again with `staleBaseline` {finishedAt, since, newFiles}, `spec_drift` lists
  it as `stale` (verdict `stale`, CLI exit 1), the catalog shows it as complete, and an execution sign-off older than
  the change is asked for again. A stale baseline still hashes the files it recorded: adding a file under an
  implemented folder made a changed recorded file vanish from next_action ("finish it again") and `spec_drift`, and
  the re-finish accepted it — now next_action answers `drift` (the decision, then finish again) with `staleBaseline`
  and `drift`, and `spec_drift` lists the feature as drifted (`stale: true`, verdict `drift`), like SessionStart.
  With every task ticked but one unverified (its latest run failed, a note on a runnable `_Verify:_`), next_action
  said "close the feature with /spec-finish" — or "finished, nothing left to do" — while spec_finish and the
  execution sign-off refused, and the catalog showed ✅ finished; it now answers `verify`, naming each task with its
  reason and how to record a passing run (`dev-spec done <f> <n> --run`), and the catalog calls it complete.
  The catalog's `finished` now means exactly what next_action and finish mean: it also reads `complete` when the only
  change is an `_Implements:_` file the baseline never recorded (it checked state only and kept ✅ finished while
  next_action said "finish it again"), and when an approved artifact was edited and not re-approved (it listed the
  unapproved criterion as current behaviour under ✅ finished while finish refused). An ARCHIVED finished feature is
  never walked for new files: a file added later under a folder it once implemented kept `dev-spec drift` at exit 1
  for good with "finish it again (dev-spec finish <f> --write)", a command that answered only "not found"; a stale
  archived feature's line now says to restore it first, then finish and archive it again (EN/PT/ES), and any
  operation on an archived feature's name says it is archived and how to restore it.
- **Eval sets.** The harness's dry run said "sets are valid" for items a live run then paid a model call for and
  failed: an unknown grader type, a missing `id` / `input` / `expect`, a non-object item, a regex that doesn't
  compile, `judge` without a rubric, `contains` / `equals` / `regex` without a value. Every item is validated — the
  dry run exits 1 with one line per bad item, and a live run calls no model while any set is invalid; an
  unparseable `evals/thresholds.json` (or a set threshold outside [0, 1]) is invalid instead of silently ignored.
  A bare, non-numeric, zero or negative `--max-items` graded nothing and scored every set 0/0 = 100% (exit 0, and
  `--set-baseline` wrote a 100% baseline): it must be an integer ≥ 1 (exit 2 otherwise, before any model call), and a
  set with no items is invalid instead of passing. The harness's switches follow the CLI's rule: `--set-baseline=false`
  (as `dev-spec evals` forwards it) overwrote `evals/baseline.json` and `--dry-run=false` dry-ran — `--dry-run`,
  `--set-baseline` and `--require-live` take `=true|false` (1/0, yes/no, on/off), any other value exits 2.
- **Fenced examples in test-plan.md.** A ```fenced``` example row counted as a real one: it covered its AC (trace_check
  and the test-plan approval passed for an AC with no real test row) and planned a T-ID the Phase 4 `tests` gate then
  demanded in the test code. Every reader of test-plan.md's IDs now skips fenced code, like tasks.md and
  requirements.md — and a fence left unclosed inside a list item ends with that item (CommonMark, and the tasks
  scanner's rule): it blanked every row below it, so their T-IDs planned nothing, covered nothing and read as phantoms
  in tasks.md. requirements.md (criteria, EARS), the placeholder check and heading / design-section readers follow the
  same rule.
- **The requirements.md hook in PT/ES** printed each EARS issue's severity in English (`[warn]`) inside an otherwise
  localized message; it now uses the label `dev-spec ears` prints (`[aviso]` / `[erro]` · `[aviso]` / `[error]`).

### Added
- **Upgrading an existing project: `spec_upgrade`** (`dev-spec upgrade [--apply]`, `/spec-upgrade`). After a plugin update,
  a project's `.specs/` from an older version kept working, but nothing said so, nothing reviewed the specs created but not
  implemented yet against the new rules, and approvals made before 1.13 had no history baseline (`spec_impact` answered
  `fingerprint-only`). `roadmap.json → meta.specVersion` now records the dev-spec version that last upgraded or created the
  project — `spec_init` / `spec_create` stamp a brand-new project only (creating one feature in an older project stamps
  nothing); versions are compared numerically. While it is absent or older than the plugin, the SessionStart hook prints one
  line pointing at `/spec-upgrade` (EN/PT/ES). The audit (read-only) groups every active feature — blocked (doctor fails) ·
  needs attention · ok — with its status (not started · planning · executing · complete · finished), the failing and
  warning checks, pending gates, artifacts changed since approval, approvals without a fingerprint or a history baseline,
  unverified tasks with their reason codes, drift, next_action's step and a review recommendation: the read-only
  `spec-critic` agent for specs with no task ticked, the spec-reviewer converge pass for half-done ones, none once complete.
  `apply` runs the safe migrations only — it never edits an artifact, approves, ticks or deletes: inferred tracks saved to
  `.state.json` (when none are), earlier approvals recorded in `approvalHistory`, a `.history/<phase>@<n>.md` baseline for each
  approval whose fingerprint still matches its file (a changed or date-only approval is listed: re-approve to start its
  history), the maintained `.specs/.gitignore`, the stamp (only once every feature migrated — each under its lock) and the
  checklist `.specs/UPGRADE.md` (AUTO-GENERATED, in the project language; a hand-written one is left alone), plus the usual
  refresh of the generated `ROADMAP.md` / `.html` (its progress now follows the 1.13 rules). A second apply
  changes nothing. `/spec-upgrade` shows the audit, asks before applying, then offers the critic / converge reviews and turns
  their findings into a proposed action list that goes through the normal gates. README (EN/PT/ES), INSTALL, INTEGRATIONS and
  AGENTS.md gain an "Updating" step: update the plugin, then upgrade each project.
- **`/spec-superpowers`** and a "Using it alongside superpowers" section (README EN/PT/ES, INTEGRATIONS,
  AGENTS.md, SKILL.md): superpowers' planning / TDD / debugging / execution / verification / review /
  branch-finishing skills overlap this plugin, and its own instructions defer to CLAUDE.md — the command writes
  (after the user confirms) a marked precedence block into the project's or the user's CLAUDE.md, updates it in
  place or removes it (`--remove`), and never disables superpowers. A prose command: no engine code, no hook.
- **`spec_import`** (`dev-spec import`, `/spec-import`): a Kiro, spec-kit or OpenSpec spec becomes a new
  feature — criteria mapped to `US-N.AC-M` (one EARS criterion per scenario, else the text is kept with
  `[NEEDS CLARIFICATION]`), Kiro `_Requirements:_` rewritten, tasks renumbered keeping checkbox state and
  `[P]`/`[USn]` tags, unmapped text carried with a warning. The source must be inside the project and is
  only read; it never imports over an existing feature.
- **`spec_append_tasks`** (`dev-spec append-tasks`, `/spec-converge`): append follow-up tasks under a
  localized `Phase: Convergence` heading, numbered after the last, with `_Requirements:_` / `_Implements:_`
  / `_Verify:_`. All-or-nothing validation (unknown AC IDs refused), existing tasks never change, CRLF/BOM
  kept; an approved task list reports `needsReapproval`.
- **Approval history + `spec_impact`** (`dev-spec impact`, `/spec-impact`): every approval is appended to
  `.state.json → approvalHistory` and snapshots the artifact to `.specs/<f>/.history/<phase>@<n>.md`.
  `spec_impact` diffs the current requirements (by AC and SC/EC/NFR ID), design (by section) or tasks
  against that snapshot and lists the tasks, tests and design sections each change touches; `reopen`
  unticks the affected done tasks, marks their evidence stale and records the change request
  (`.state.json → changes`).
- **`spec_metrics`** (`dev-spec metrics`, `/spec-metrics`): lead time per phase, rework, forced approvals,
  change requests, reopened tasks and evidence pass rate, per feature or for the project (averages and
  medians); `write` creates a pre-filled `retro.md`. Every gated planning phase is measured, Phase 4 (`tests`)
  included (lead time, the CLI line, retro.md's "Lead time → tests" row, the project's `leadTimeHours.tests`); a
  phase never approved is null. `finished` is the earliest of the first execution approval and the finish
  `spec_finish {write}` recorded on a ready feature (the tool description said "execution approved" only).
- **`spec_catalog`** (`dev-spec catalog`, `/spec-catalog`): the living catalog `.specs/SPECS.md`
  (AUTO-GENERATED, never over a hand-written file) — every feature's ACs, with the English-stable marker
  `_Supersedes: <feature>/US-n.AC-m_` marking criteria a later feature replaced.
- **`spec_drift`** (`dev-spec drift`, `/spec-drift`): `spec_finish {write}` on a ready feature records a
  hash of its `_Implements:_` files; drift reports what changed, went missing or appeared since then, and
  SessionStart adds one line per drifted feature.
- **`spec_feature restore`** (`dev-spec feature restore`): archive now records the roadmap entry and the
  dependencies it prunes; restore puts the feature and them back. `rename` now follows every reference to the old
  slug — archived features' archive records (restore used to drop the edge as "no longer exists") and
  `_Supersedes:_` markers in other features' requirements.md, active and archived (the auto-refreshed SPECS.md
  un-struck the replaced ACs); the result lists what it rewrote. Doctor warns (`supersedes`) on a `_Supersedes:_`
  reference that resolves to nothing. Archive names the features whose dependency it pruned (`dependentsPruned`,
  printed by the CLI) and warns (`incompleteDependency`) when the archived feature wasn't complete — the roadmap
  used to turn a blocked feature into a ready one without a word.
- **Guard mode** (`spec_init {guard}`, `dev-spec init --guard on|off`, `/spec-guard`): an opt-in
  PreToolUse hook (`hooks/guard-hook.js`) that asks before a Write/Edit on a code file outside `.specs/`
  while no feature has approved, unfinished tasks — a tasks approval whose tasks.md changed afterwards
  (appended or edited) covers nothing until re-approved. Silent when off; never blocks on its own errors.
  "Code" is a source file in a broad list of languages — not only the scanner's list, so `.mts`, `.cc`/`.hpp`,
  Scala, Dart, Elixir, shell (Windows `.bat`/`.cmd`, `.ksh`, `.fish` too), PowerShell, SQL, Kotlin script,
  CoffeeScript, CUDA, Fortran, Pascal, assembly, HDL, shaders and code-bearing templates (`.erb`, `.jsp`,
  `.razor`, `.astro`) ask too; docs, config, data, markup and styles stay silent.
- **Scoped steering**: Kiro-compatible front matter (`inclusion: always | fileMatch | manual`,
  `fileMatchPattern`), custom steering files via `steering_scaffold` / `dev-spec steering`, per-task
  selection in `spec_task_brief` (matching `fileMatch` bodies quoted), and a doctor warning for steering
  files still holding template placeholders.
- **Deeper traceability**: `trace_check` warns about edge cases, NFRs and success criteria nothing covers
  (never the verdict); `trace --code` finds T-IDs in test names (`test("T-01 …")`, `def test_T01_…`,
  `TestT01…`) and doctor warns when a test made green by a done task isn't in any test file. A plan row whose
  File column names only a non-code artifact (`load-test.md`, `evals/golden.json`, a `.feature`) is a check run
  outside test code — listed in `plannedOutsideCode`, never expected in a test file — so the scaffold's own load
  and eval rows no longer leave a permanent tests-in-code warning (doctor, finish) once their task is done.
- **Test plans** gain a **Kind** column (`example` | `property`) with property-based testing guidance in
  `references/test-patterns.md`.
- **Brownfield depth**: `spec_scan` lists HTTP routes with method, path and `file:line` across the common
  web frameworks, test frameworks and test-file count, entrypoints, environment variable names (never
  values, never `.env`) and migration files; `spec_coverage` measures code files named in any
  `_Implements:_` (active + archived features), per folder; `create --brownfield` scaffolds
  `integration-plan.md` (doctor warns while it is the template).
- **`dev-spec rules <cursor|windsurf|copilot|gemini|agents>`** prints a rule file with this clone's absolute
  paths for your own project.
- **Seven commands**: `/spec-impact`, `/spec-metrics`, `/spec-converge`, `/spec-import`, `/spec-catalog`,
  `/spec-drift`, `/spec-guard`.
- A design.md save check in the PostToolUse hook (the active tracks' mandatory sections, Constitution
  Check, placeholders), `spec_finish` `warnings`, `spec_doctor` `nextGate` / `forcedGates`, and
  `spec_next_action` `step` / `refusedGate` / `impact`.

### Changed (heads-up)
- **`spec_approve` refuses** an artifact that is still a template or fails that phase's checks. Pass
  `force: true` (CLI `--force`) to record it anyway — it is stored as forced, with the failing checks, and
  stays flagged.
- **`spec_feature remove` needs `confirm: true`** (CLI `--yes`); without it nothing is deleted and the
  result lists what would be. Prefer `archive`, now reversible with `restore`.
- **`dev-spec depend <feature>` with no dependencies only shows them** — it used to clear the list. Use
  `--clear` (MCP `dependsOn: []`); `--add` / `--rm` (MCP `add` / `remove`) edit it incrementally.
- **A fresh feature starts at phase `requirements`** (8%) until its artifacts hold real content.
- **Two more pending gates.** A +tdd / +ai feature now has a pending `tests` approval (Phase 4) and a bugfix a
  pending `design` approval (bug.md): in-flight features show them in doctor / next_action and can't finish until
  `approve <f> tests` / `approve <f> design`. Approving `tests` checks that the planned tests exist in test code
  (+tdd) and that the eval set is the feature's own (+ai); approving `execution` needs a ready `spec_finish` — or
  `--force`. On a feature already executing or complete (an upgraded 1.12 feature), `next_action` words Phase 4 as a
  sign-off for the tests that exist — name each planned T-ID in its test's name (`test("T-01 …")`), or record the eval
  baseline — never "write failing tests first, no implementation code until then". `approve <f> tests`' own
  `tests-in-code` refusal uses the same sign-off wording there (EN/PT/ES) — it said "write each failing test" right
  after next_action's sign-off.
- **Windows: `done --run` refuses a POSIX-syntax `_Verify:_`** under the default cmd.exe — add `--shell bash` (or
  `DEV_SPEC_SHELL=bash`), or `--shell cmd` to keep cmd.exe.
- **MCP: an explicit `projectDir` must be a local folder** — a network path (`\\host\share`, `//host/share`) is
  refused. A project on a share can still be the server's working directory or `SPEC_PROJECT_DIR`; the CLI is
  unchanged.
- **Renaming a feature edits other features' requirements.md** when they `_Supersedes:_` its ACs; an approved one
  then shows as changed-since-approval (re-review, re-approve).
- **A note no longer verifies a task with a runnable `_Verify:_`** — record the command and its exit code
  (`dev-spec done <f> <n> --run`).
- **`spec_task_brief {write: true}` returns paths and identifiers only** (the controller's call in subagent
  execution): the task, `loop`, `inlineOnly`, `verify`, markers, `refs` {acs, tests}, `unresolved`, the bugfix gate and
  `paths` — no longer `acceptanceCriteria` / `tests` / `designSections` / `steering` / `bug`, the spec text the brief
  quotes. Pass `includeBrief: true` (CLI `--include-brief`) for the full result.
- **Track input is validated**: an unknown track name is an error with a did-you-mean instead of being
  ignored.
- `spec_coverage` now measures code files named in `_Implements:_` (`coveragePercent`, and
  `documented`/`undocumented` are folders with / without a covered file) instead of the folder-name
  heuristic; `spec_scan`'s `candidateEndpoints` counts routes.
- The EN/PT/ES templates changed on purpose: every template AC is planned and tasked, track ACs sit under
  `[SaaS]` / `[AI]` headings, and the test plan has the Kind column.

### Tests
- `node mcp/test.js` 766 assertions (was 181), `node cli/test-cli.js` 257 (was 53); the tool count is
  asserted exactly again (30), and the README tool tables are checked against the live `tools/list` (a hand-kept
  list of 23 names had gone stale).

## [1.12.1]

### Changed
- **No pull requests, no CI — anywhere in the workflow.** Before, `/spec-finish` offered to "push and open a
  Pull Request" and several references recommended running evals or load tests "in CI" / "on every PR".
  Integration is now **local only**: `/spec-finish` offers *merge locally* or *keep the branch*, and
  the generated text is a **merge summary** for the merge commit message. `spec_finish` returns
  `mergeTitle` / `mergeSummary` / `paths.summary` (`.execution/merge-summary.md`), replacing
  `prTitle` / `prBody` / `paths.pr` from 1.12.0. Eval, load-test and prompt-review guidance now
  describes a local merge gate. A new test fails if any command, skill, agent or reference text steers
  toward PRs or CI.

## [1.12.0]

More ideas from [obra/superpowers](https://github.com/obra/superpowers) (MIT), rebuilt on the spec engine
so they extend the traceability chain rather than sit beside it.

### Added
- **Evidence before claims** (*verification-before-completion*). A new English-stable task marker
  `_Verify: <command>_` names the command that proves a task. `spec_complete_task {…, evidence:
  {command, exitCode, summary}}` records it in `.state.json`, a non-zero exit code **refuses the tick**,
  and a task declaring `_Verify:_` that is ticked without evidence is flagged by the result, by
  `spec_doctor` (new `verification` check), by `ROADMAP.md` ("needs attention") and by `spec_finish`,
  until the evidence is back-filled. CLI: `dev-spec done <feature> <n> --run` runs the task's own
  `_Verify:_` command(s) and records the result (a failure leaves the task open, exit 1), or
  `--evidence "…" --exit N --cmd "…"`. `spec_status` marks each task `verified`. Briefs carry the
  command and require its output in the implementer's report; the reviewer checks it.
- **Bugfix flow** (*systematic-debugging*): `/spec-bugfix`, `spec_create {kind: "bugfix"}`,
  `dev-spec bugfix "<name>"`. It scaffolds `bug.md` (reproduction · expected vs actual · root cause ·
  fix · regression test), a one-story `IF … THEN THE SYSTEM SHALL …` requirement, a regression test plan
  and the fixed order reproduce → root cause → failing regression test → fix → verify, in EN/PT/ES.
  `spec_doctor` **fails until the root cause is written** (no fix before the cause is known); design.md
  isn't required. `references/bugfix.md` covers the four phases, the "three failed fixes → question the
  design" rule and the red flags.
- **`spec_finish` / `/spec-finish` / `dev-spec finish`** (*finishing-a-development-branch*), tool #23.
  It reports the blockers (doctor fails, open tasks, tasks without evidence, pending approvals) and the
  track-gated checks to run fresh, and **generates the PR title and description from the spec chain**:
  summary, root cause/fix, ACs, tasks with their evidence, tests, checks, spec files. `write:true` puts
  it in `.execution/pr-description.md`. Then the user picks: merge locally, open a PR, or keep the
  branch. It never merges or pushes by itself.
- **`/spec-review-feedback`** (*receiving-code-review*, anchored in the spec): every comment is
  verified and classified before any change. AC violation → fix; spec change → back to its phase for
  approval; out of scope / YAGNI → reasoned push-back citing `Out of Scope`; unclear → ask; no
  performative agreement. See `references/review-feedback.md`.
- **`spec-critic` agent + `/spec-doctor --deep`** (*brainstorming's spec reviewer*): a semantic review
  of the artifact at its gate — completeness, contradictions, ambiguity, testability, scope, YAGNI,
  track coverage, and for bug.md an evidence-backed root cause.
- **Global Constraints** (*writing-plans*): a `## Global Constraints` section in every `tasks.md`
  (EN/PT/ES headings), inlined verbatim into each task brief.
- **Bounded mode** (*brainstorming's three paths*): between Vibe and Spec, a contained change to an
  existing flow gets a short design in chat and an explicit yes, with no artifacts. The ratchet is
  one-way: hidden complexity upgrades the mode.
- **Parallel `[P]` tasks** (*using-git-worktrees* + *dispatching-parallel-agents*):
  `spec_next_task {batch: true}` / `dev-spec next --batch` returns the next open task plus the following
  `[P]` tasks of the same section with declared, disjoint `_Implements:_` files. The subagent protocol
  gains a parallel mode (one worktree per implementer, merge one at a time, full suite after each) and
  a **baseline-green** precondition.
- **Red flags & rationalizations** per phase (`references/red-flags.md`), including the TDD iron law.
  **Verification reference**: `references/verification.md`.
- **Plugin evals** (*writing-skills: test the skill under pressure*): `evals/` cases for
  `claude plugin eval` check that the workflow triggers on planning and bug-fix requests in EN/PT/ES and
  stays silent on unrelated ones. They run locally and cost tokens (never CI). Results are git-ignored.
  The case layout matches `claude plugin eval init --bare` (CLI 2.1.282); run with `--ablation none` so the
  `tool_used: Skill` graders are scored rather than shown as indicators. First run: **5/5 cases at 1.0**
  (15 runs, $1.71). `claude plugin validate .` passes, and the eval harness loaded the MCP server through
  `plugin.json → mcp/servers.json`, which confirms the 1.11 move.

### Fixed before release (independent review of 1.12)
- A failed re-check of an already-ticked task is now recorded, and the task counts as **unverified**.
  Before, it was discarded and the old passing evidence stayed. A non-integer `exitCode`, or a command
  given without its exit code, is rejected; summary-only evidence counts as a manual attestation.
- Parallel batches never cross a `**Checkpoint:**` and never include +ai prompt tasks.
- `_Verify:_` values lose wrapping backticks, and a `[placeholder]` is not treated as a command.
  `done "" --run` fails before running anything.
- `add_track saas|ai` on a bugfix creates `design.md` with the track sections. A different explicit
  `kind` on an existing feature is reported (the stored kind wins). `spec_finish` is never ready with zero
  tasks. `next_action` prompts the test-plan / eval-plan gates.
- PR body: evidence collapsed to one line with safe code spans; the title keeps "e.g." inside the
  sentence. ES bugfix tasks are titled "Tareas".

### Changed
- `spec-implementer` must report `_Verify:_` evidence; `spec-reviewer` checks it (missing or
  non-zero evidence is Important).
- `SKILL.md` stays at ~540 lines: Brownfield, Language and a few supporting sections were condensed
  into pointers to their references.

## [1.11.0]

### Added
- **Subagent-driven execution (Phase 6, opt-in).** `/executeTask <feature> --subagents` (and `/dsx`):
  the main session becomes a controller that never writes feature code. Per task it writes a brief,
  dispatches a fresh **`dev-spec-driven:spec-implementer`** agent, sends the diff to a **`dev-spec-driven:spec-reviewer`** agent
  (verdict per AC ID + code quality + track checks), runs a fix loop capped at 5 rounds (rounds 4–5
  on a fresh, more capable implementer), and only then calls `spec_complete_task`, so a ticked task
  means *implemented and reviewed*. It runs on its own within a story, **stops at every
  `**Checkpoint:**`** for human review, and sends any finding that would change an AC, the design or a
  planned test back to that phase. +ai prompt/eval tasks stay inline. There is an append-only ledger
  for resume after compaction, a pre-flight conflict scan, per-role model selection and a track-aware
  final review. Protocol: `references/subagent-execution.md`. Adapted from the
  `subagent-driven-development` skill of [obra/superpowers](https://github.com/obra/superpowers) (MIT).
- **`spec_task_brief` MCP tool + `dev-spec brief <feature> [n] [--write]`** (tool #22). Builds a
  self-contained brief for one task (the next open task by default). It includes the task,
  story/phase/`[P]`/closing checkpoint, the full EARS text of each AC in `_Requirements:_`, the
  test-plan row of each T-ID in `_Makes green:_`, the evals/metrics/files markers, the design sections
  that mention the task, the steering files to read, unresolved (phantom) references, and the
  definition of done for the task's loop. It is generated in the feature's language (EN/PT/ES).
  `write:true` writes `.specs/<feature>/.execution/` (a self-ignoring workspace plus `ledger.md`) and
  returns paths instead of content. It is useful in any tool, subagents or not.
- **Plugin agents** `agents/spec-implementer.md` and `agents/spec-reviewer.md` (task / re-review /
  final modes).

### Changed (heads-up)
- **Renamed the four commands that collided with Claude Code built-ins:** `/init` → `/spec-init`,
  `/status` → `/spec-status`, `/doctor` → `/spec-doctor`, `/commit` → `/spec-commit`. A bare `/doctor`
  ran Claude Code's own doctor, and our messages told users to "run /doctor". `/dss` still points at
  status. If you invoked the old namespaced forms (`/dev-spec-driven:doctor`), use the new names.
- **The MCP server registration moved from a root `.mcp.json` to `mcp/servers.json`** (referenced by
  `plugin.json → mcpServers`). A root `.mcp.json` is also read as a *project* config when the repo is
  opened directly, where `${CLAUDE_PLUGIN_ROOT}` is undefined. That caused the `CONNECTION_CLOSED` error
  in every maintainer session.
- **CLI exit codes:** `dev-spec doctor` (FAIL), `trace` (gaps) and `ears` (errors) now exit 1, so they
  can be used in scripts.
- **`spec_create` tracks are optional in MCP too.** Without tracks a NEW feature is auto-classified
  from name + summary (an existing feature keeps its tracks), the same as the CLI (which gains `--summary`). New `dev-spec steering <file>` subcommand,
  equivalent to `steering_scaffold`. The CLI honours `CLAUDE_PROJECT_DIR` like the server.
- **Everything the engine returns is trilingual:** errors, EARS issue messages (plus a stable `code`),
  classifier notes and reasoning (in the description's language, or `lang`), doctor section names,
  SessionStart lines and pre-commit output. EN text is unchanged.
- The two plugin agents no longer restrict `tools:` (behaviour with unknown tool names is undocumented,
  so a Windows-only `PowerShell` entry could break them elsewhere). Read-only / no-subagents stay as
  rules in the prompts.
- `SKILL.md` is ~530 lines (was ~590): the command table, the annotated `.specs/` tree and the roadmap
  details moved to `references/tooling-reference.md`.

### Fixed — full plugin review (6 parallel reviewers + a final review of this release; every fix has a regression test)
- **Critical: `spec_feature remove` could delete the whole `.specs/`.** A name that slugifies to `""`
  (non-Latin text such as `日本語`, `...`, a missing name) resolved to `.specs/` itself. Every
  name-taking operation now goes through one resolver that rejects empty slugs, `steering` and Windows
  device names (`nul`, `con`, …). The MCP server also validates each tool's required arguments, so a
  missing `name` no longer creates `.specs/undefined/`.
- **Data loss on unreadable JSON.** A `roadmap.json` / `.state.json` with a typo was read as empty and
  then written back, erasing dependencies, backlog, approvals and the project language. Such files are
  now reported and left untouched. A UTF-8 BOM (Windows editors) is accepted. Writes are atomic.
- **The hooks overwrote a hand-written `.specs/ROADMAP.md` in any project.** Only files that carry the
  `AUTO-GENERATED` marker are regenerated, and the hook only acts on dev-spec projects.
- **EARS (PT/ES):** `DEVERÁ`/`DEBERÁ` were never recognised (JS `\b` is ASCII-only), so correct
  criteria hard-failed `doctor`. Numbered prose under Assumptions/Pressupostos ("O utilizador já se
  registou") and template prose ("Cada história deve…") are no longer linted as criteria. ES `SI` was
  added, and `clarify`'s unwanted-behaviour check now looks for IF/SE/SI…THEN (it used CUANDO = WHEN).
- **`doctor` passed a `[SaaS] Observability` section still marked TODO** once an `[AI] Observability
  for AI` heading existed. Sections now prefer the track-marked heading and skip fenced code. An empty
  section counts as unfilled, and zero criteria is a warning, not a pass. AC uniqueness counts
  definitions, not references.
- **`next_action` said "re-review tasks.md" for the whole execution phase.** Approvals now record a
  content fingerprint, and checkbox ticks don't count as edits.
- **Tasks:** a duplicated task number re-ticked the first line forever, and `1.1 sub-step` was parsed
  as task 1. `_Implements: src/user_service.py_` was cut at the underscore. A scaffold whose tasks are all
  still `[bracketed placeholders]` reported phase `tasks-ready`.
- **`spec_depend` with only an order wiped the dependencies.** The CLI now takes `--order 3` /
  `--cap 10` / `--by NAME` (space form) instead of turning `3` into a dependency.
  `roadmap --write --json` prints valid JSON, and the codex TOML path is safe for `'`.
- **`spec_roadmap {lang}` silently changed the project language.** The roadmap chrome now has its own
  `meta.roadmapLang`. `html:true` implies writing.
- **MCP protocol:** a `null` message crashed the server. Malformed JSON gets `-32700`, notifications
  never get a response (and never run tools), and `initialize` negotiates a supported protocol version.
- **The test harness exited 0 when the server died mid-run.** It now fails on early exit and times out
  each request.
- **Hooks:** they now survive a `null` payload or a non-string `file_path`, flush before exit, have a
  10 s timeout, and the stdin safety net can't run the hook twice. The **pre-commit validator** checks
  the **staged** content (`git show :path`), not the working tree, supports nested `.specs/`, and its
  install snippet no longer blocks every commit if the plugin folder moves.
- **Eval harness:** the default model is `claude-sonnet-5` (was the previous generation), with room for
  adaptive thinking (`max_tokens` 4096). A dry run with an invalid set now exits 1, and
  `--require-live` refuses to fall back to a dry run without a key. The references recommended pinning
  `claude-sonnet-4-6-20250929`, which doesn't exist; they now pin exact published IDs.
- **Skill:** the `description` was 2,577 characters, over the Agent Skills 1,024 limit and a likely
  cause of Desktop sync failures. It is now 1,015, and the long trigger lists moved into a "When to use
  this skill" section. `/grill` was added to the command reference, and `steering-templates` now
  lists 9 templates.
- **Wording:** `/tasks` (non-existent) → `/createTask` in `next_action`. PT-PT fixes: *concorrentes →
  simultâneos*, *imposto → garantido*, AO90 forms, and *página → alerta imediato*. ES (Spain): *corre →
  ejecuta*, *ligar → vincular*, *caché*. Slugs now transliterate accents (`Autenticação` →
  `autenticacao`); folders created with the old slug are still found.
- **Caught by the final review before release** (regressions this release had introduced): sections
  filled under `###` sub-headings read as empty (the plugin's own `scale-design-template.md` failed
  `doctor`); `_Affects evals:_` on ordinary code tasks made them inline-only prompt tasks (they now keep
  their tdd/core loop plus an eval check); briefs could show the wrong criterion when one AC mentions
  another; Kiro-style `1.1` sub-tasks became separate briefs; `_Implements:` mid-line; bracket-style
  tasks read as complete after one tick; EARS false errors on open questions, `SI units`, pt-BR
  *Critérios de Aceite*, sub-headings under an AC heading and plural `DEBERÁN`/`DEVERÃO`; `ears_validate`
  missing legacy slugs; an existing `aux` folder that could not be renamed; the hook skipping v1.8-era
  projects.
- **Classifier:** the PT contraction *no* (em+o) no longer negates ("desconto aplicado no checkout" →
  +tdd), while EN "no auth" and ES "no usa LLM" still do. Prose pairs such as `login/signup` and
  `RAG/embeddings` are matched, and paths like `src/rag.ts` still aren't. PT/ES plurals (`migrações`,
  `suscripciones`, `limites de taxa`) are recognised, and new signals were added (*subscrição, sessão,
  sesión, modelo de linguagem/lenguaje, language model, resumir*). `spec_classify` now uses its `name`.
- **EARS reports every vague term** in a criterion, not just the first. The PT/ES vague-word lists now
  include feminine forms and counterparts of *real-time, lightweight, clean, optimal, as needed*.
- `spec_create` on an existing feature keeps the feature's language and says so, instead of mixing
  languages. `spec_coverage` matches whole slug segments ("ui" no longer documents "build-tools") and
  reads only the top-level listing. A JSON-RPC batch gets one array reply. An unexpanded `${VAR}`
  project dir is ignored.
- **Caught by a third review** of the remaining-items round: the language guess read ordinary
  English ("Do the export", "example.com", "USA offices", "Canada") as PT/ES and stopped negating;
  English multi-word keywords got plurals ("tools used" → *tool use*, "loads test" → *load test*); the
  twin keywords `sessão`/`sessao` counted twice; `spec_create` without tracks re-classified an
  existing feature (it now keeps its tracks, and a string `tracks` is accepted again); extensionless
  paths like `routes/login` were split; *leve* ("não leve mais de 5 s") was flagged as vague; the
  pre-commit spoke the project language instead of the feature's; scan/coverage notes were English-only.
- **Docs:** stale `bin/` paths in INSTALL.md, and test/tool/command counts across README, INSTALL,
  CONTRIBUTING, llms-install and CLAUDE.md. The release checklist now includes `marketplace.json`, and
  a test asserts that all three versions agree.

## [1.10.1]

### Fixed
- **Marketplace sync failed on Claude Desktop / claude.ai.** The top-level `bin/` directory is now
  `cli/`. Desktop does not clone the repository — it delegates validation to a remote Anthropic
  service, which rejected the plugin with `status=failed_content`: *"Plugin contains a top-level
  bin/ directory ('bin/dev-spec.js', 'bin/test-cli.js'). claude.ai-hosted plugins may not ship bin/
  executables because they are added to PATH on the CLI but are not shown on the admin approval
  surface. Declare executable entry points via hooks, commands, or mcpServers instead."* The UI
  surfaced this only as **"Marketplace sync failed. Check the repository URL"**, which is misleading
  — the URL was always correct. Installing through the Claude Code CLI was never affected, because
  it uses a local `git clone` and skips this validation, so a passing CLI install is not evidence
  that Desktop will accept the plugin.
- The universal CLI is now `node cli/dev-spec.js` and its smoke test `node cli/test-cli.js` — same
  commands, same assertions. `package.json` (`bin`, `test`, `cli` scripts) and all 16 referencing
  files were updated: `README.md`, `INSTALL.md`, `INTEGRATIONS.md`, `CONTRIBUTING.md`, `CLAUDE.md`,
  `AGENTS.md`, `GEMINI.md`, `llms-install.md`, `examples/`, `integrations/` and the per-tool rule
  files for Cursor, Windsurf and Copilot.

## [1.10.0]

### Added
- **`/grill` — planning-time interrogation of your *understanding*, not just the text.** The sharp,
  decision-tree cousin of `/clarify`: it runs the dev-grill engine (or an inline fallback) over a
  feature's significant decision-branches — business rules, validation → failure paths, in/out of
  scope, the language-agnostic I/O contract, edge cases — one question at a time, then folds the
  resulting shared understanding into `requirements.md` as EARS acceptance criteria and filled-in
  edge-case / out-of-scope / non-functional sections. `/clarify` now points to it for deeper passes.
- **`references/improvement-specs.md` — how to spec internal-improvement work.** Defines the
  *improvement spec*: a feature whose success criterion is a **re-measurable metric delta** (coverage
  floor, size budget, complexity, dead-code, perf/security budgets pulled from the project's guardian
  budgets) rather than new behaviour, with a mandatory behaviour-preserving guard (+tdd
  characterization tests) so "cleaner" never means "broken". Closes the dev-guardian loop: gate
  measures → seeds specs → grill → execute → re-run the gate to prove the delta. `/backlog` now
  routes `guardian-improve` seeds here, and the reference is indexed in the skill's library.

## [1.9.3]

### Fixed
- **Roadmap progress no longer reads ~70% before any code is written.** The completion percentage
  was derived purely from the *phase*, so a fully-planned feature (phase `tasks-ready`, zero tasks
  implemented) reported **70%**, and an `executing` feature reported a flat **85%** regardless of how
  many tasks were actually done — even though implementation is the bulk of the work. Planning now
  tops out at **30%** and the implementation span (`executing` → `complete`) is driven by the *real*
  fraction of tasks completed (`featurePercent`, using the counts `detectPhase` already parsed): a
  planned-but-unimplemented feature reads **30%**, `executing` 2/4 reads **65%**, and only `complete`
  reaches **100%** (in-flight `executing` is capped at 99% so it never masquerades as done). Applies
  to `spec_roadmap`, the generated `ROADMAP.md`/`.html`, and the roadmap-updated message. Regression
  test added.

## [1.9.2]

### Fixed — engine correctness (dogfooding the plugin on its own specs)
- **`ears_validate` was line-based, not criterion-based — it hard-failed any well-written long
  criterion.** EARS phrasing wraps across lines (`WHILE … WHEN … THE SYSTEM SHALL …`), and markdown
  list items continue on the next line. The validator scored each *physical* line: the half carrying
  the ID had no modal verb (**error**), the half carrying the modal verb had no ID (**warn**) — the
  same criterion counted twice. Because `spec_doctor` gates the phase on `errors === 0` (and the
  PostToolUse hook + pre-commit check run the same validator), this **blocked the design gate and
  commits** on any criterion over ~one line. Criteria are now folded into logical blocks first
  (bounded by blank lines, headings, tables, HR and fenced code), then each whole criterion is
  linted. Issues report the criterion's start `line` (plus `endLine` when it spans several).
- **Fenced code counted as acceptance criteria.** A `const shall = 1;` line inside a ` ``` ` block
  matched the modal-verb heuristic. Fence state is now tracked; a fence body is never a criterion.
- **`spec_classify` matched signals as substrings, firing phantom tracks.** `indexOf` fired `claude`
  inside `.claude-plugin/plugin.json` (→ `+ai`), `rag` inside `storage` (→ `+ai`), `sla` inside
  `translate` (→ `+saas`) and `auth` inside `author` (→ `+tdd`). Keywords are now matched at word
  boundaries, keeping inflections (`payments`, `rate-limiting`), plural-only for ≤3-char acronyms
  (so `rag`+`ing` ≠ `raging`), deliberate stems (`idempoten`, `hallucinat`) and `-based`/`-powered`
  adjectives, while rejecting `-<letter>` compounds and dotted/slashed identifiers (`gpt-4` still
  matches). All 260 signal keywords verified to still self-match.
- **A phantom signal silently masked the negation the classifier had computed.** Because the bogus
  strong match turned a track on, the "kept off — negated" note never fired. Negation now annotates
  rather than vetoes: when a track is on *and* has negated keywords, `classify` surfaces the conflict
  (`+ai is ON although 'llm' appeared negated — confirm this is intentional`) for the Phase-0 review.

### Tests
- `mcp/test.js` 66 → 80 assertions (wrapped EN/PT/ES criteria, block boundaries, substring traps,
  inflection/acronym coverage, negation-conflict surfacing).

## [1.9.1]

### Fixed
- **Plugin failed to load hooks: `Duplicate hooks file detected`.** The manifest
  (`.claude-plugin/plugin.json`) declared `"hooks": "./hooks/hooks.json"`, but Claude Code already
  loads the standard `hooks/hooks.json` automatically — the explicit reference loaded the same file a
  second time and errored out. Removed the `hooks` key from the manifest; `hooks/hooks.json` (and its
  PostToolUse/SessionStart `spec-hook.js`) still load via the standard path. `manifest.hooks` is only
  for *additional* hook files.

## [1.9.0]

### Added — trilingual generation (EN / PT / ES): the engine now WRITES, not just reads, three languages
- **Localized scaffolding.** `spec_init` and `spec_create` accept `lang` (`en`/`pt`/`es`); every
  generated artifact (classification / requirements / design / tasks / test-plan / eval-plan /
  load-test / quickstart / checklist), every steering stub, the prompt stub and the evals README come
  out in that language. CLI: `--lang en|pt|es` on `init` / `create`.
- **Single source of truth + per-feature override.** The project language is persisted in
  `.specs/roadmap.json` `meta.lang` (set by `spec_init`, inherited by every new feature); a feature can
  override it, persisted in `.specs/<feature>/.state.json`. Resolution: explicit `lang` > project
  default > `en`.
- **Localized tool messages.** `spec_doctor`, `spec_clarify`, `spec_next_action`, `spec_add_track` and
  the local hooks (EARS / traceability / roadmap-refresh / session start) now respond in the feature's
  language.
- **New module `mcp/lib/i18n.js`** holds all localized content (artifact + steering builders, tool
  messages); `spec.js` keeps the logic and delegates. EN output is byte-identical to 1.8.0.

### Fixed
- `spec_status` scale-section completeness matched English literals only — it now uses the EN/PT/ES
  synonym tables, so a PT/ES design reports section presence correctly.
- `spec_add_track` detected an existing `+tdd` block by the English "Testability Notes" heading only —
  it now matches the localized heading too (no duplicate scaffolding in a PT/ES project).

### Conventions
- Structural tokens stay **English-stable** across all languages (AC/SC/test IDs, `[SaaS]`/`[AI]`,
  `[US1]`/`[shared]`/`[P]`, the `> **TODO**` sentinel, `[NEEDS CLARIFICATION]`, the `_Requirements:_`/
  `_Implements:_` annotation tags, `**Checkpoint:**`, the ` ```mermaid `/` ```typescript ` fences, and
  the eval-harness `## System` heading). EARS keywords and section headings are localized and matched by
  the existing synonym (`SAAS_SECTIONS`/`AI_SECTIONS`) and `RE_*` tables.

### Tests
- `mcp/test.js` 55 → 66 assertions (PT and ES end-to-end scaffolds + per-feature language override);
  `bin/test-cli.js` 34 → 38. Still zero runtime dependencies.

## [1.8.0]

### Added — review-driven UX: real gates, lifecycle, resume
- **Approval gates are now a real gate.** `spec_doctor` adds an `approval-gates` check plus `gatesOk`
  and `pendingGates`: any artifact that exists but whose phase hasn't been approved is surfaced
  (warn-level, so quality fails still dominate the verdict). Progress is sign-off-checked, not just
  quality-checked.
- **`spec_next_action`** (`/next-action`, `dev-spec next-action`) — "you are here → do this next",
  synthesized from phase + doctor verdict + gates, and lists any artifact modified **after** its last
  approval (so a post-approval edit is re-reviewed, not silently shipped).
- **`spec_add_track`** (`/add-track`, `dev-spec add-track`) — escalate an existing feature to
  `+tdd/+saas/+ai`. **Additive only**: scaffolds just the missing artifacts and appends that track's
  mandatory `design.md` sections; never overwrites. Idempotent.
- **`spec_feature`** (`/feature`, `dev-spec feature`) — lifecycle management: **archive** (reversible,
  to `.specs/_archive/`), **rename** (slug + folder + every `roadmap.json` dependency reference), or
  **remove** (destructive). All keep the dependency graph consistent and regenerate the roadmap.

### Fixed
- `spec_roadmap` no longer crashes on a project with no `.specs/` yet (full early-return shape).
- Classifier no longer double-counts overlapping multilingual signals (e.g. `agent`/`agente`).
- `ears_validate`: vague-term detection uses Unicode word boundaries (`clean` no longer matches inside
  `cleanup`); criteria after an inline `<!-- … -->` comment are counted.
- `slugify` no longer leaves a trailing dash when a long name is truncated.
- Roadmap Markdown table escapes `|` in task text (no broken columns).
- Local hook emits exactly one JSON object (idempotent `emit`), and the MCP server reports the real
  package version.

### Security
- MCP tool calls reject a `projectDir` containing `..` path segments (the CLI, user-driven, is not
  restricted). `trace_check` `_Implements:` paths are clamped to the project root. The eval harness
  fetch has a 30s timeout and a `--max-items` cap.

### Packaging / distribution
- **No machine-specific paths committed** — the repo is now portable for `git clone`/download. The
  in-repo MCP dotfiles use workspace-relative references (`.vscode/mcp.json` → `${workspaceFolder}`;
  `.cursor/mcp.json` and `.gemini/settings.json` → `mcp/server.js`), and the `integrations/*` global
  templates carry a `/ABSOLUTE/PATH/TO/dev-spec-driven/…` placeholder. Run
  `node bin/dev-spec.js mcp-config <client>` to print a config with the correct absolute path for your
  machine. (Claude Code's `.mcp.json` already uses `${CLAUDE_PLUGIN_ROOT}`.)

- 21 MCP tools, 31 commands; tests 55 (MCP) + 34 (CLI).

## [1.7.0]

### Added — optional branded HTML roadmap + localized chrome
- **`.specs/ROADMAP.md` stays the default** roadmap output (git/PR-friendly, keeps the Mermaid
  dependency graph).
- **Optional `.specs/ROADMAP.html`** (`--html` / `html:true`) — a **self-contained, zero-dependency,
  offline** page (no CDN/network) styled with the Pro Digital Key brand palette (brand `#11689B`,
  Outfit font), a **light/dark toggle that defaults to the system preference** (`prefers-color-scheme`)
  and remembers your choice. Progress bar, feature table with colored status dots, dependency list,
  needs-attention, and backlog.
- **Localized chrome (EN/PT/ES)** — the roadmap labels are written in the language of the command
  (`--lang` / `lang`), stored in `roadmap.json` `meta.lang` so auto-refresh keeps it. Spec content
  is already in the user's language.
- Auto-refresh updates the MD on every mutation (and the HTML too if it exists). `spec_roadmap`
  gained `html` + `lang`; CLI `dev-spec roadmap --write [--html] [--lang pt]`.

## [1.6.0]

### Added — always-current `.specs/ROADMAP.md`
- **A generated, single-file overview** of every feature: progress bar + overall %, a feature table
  (status ✅🟡⛔⬜, tracks, phase, %, tasks done/total, deps, next task), a **Mermaid dependency
  graph**, a **"needs attention"** section (blocked / open `[NEEDS CLARIFICATION]` / unfilled design),
  and a **backlog** of planned-but-unspecced features.
- **Kept current three ways** (as requested): (1) the engine regenerates it on every mutation
  (`spec_create`, `spec_complete_task`, `spec_approve`, `spec_depend`, `spec_backlog`); (2) the
  PostToolUse hook regenerates it when you hand-edit a spec file; (3) a skill rule + on-demand
  `spec_roadmap write:true` / `dev-spec roadmap --write`.
- **`spec_backlog`** MCP tool + `/backlog` command + `dev-spec backlog [add|rm]` — manage planned
  features (stored in `.specs/roadmap.json`).
- 18 MCP tools, 28 commands; tests 45 (MCP) + 25 (CLI).

## [1.5.0]

### Added — ideas adapted from the official GitHub Spec-Kit (kept EARS-based, local & zero-dep)
- **Prioritized, independently-testable user stories (P1/P2/P3)** + per-story *Independent Test* line,
  and a **Success Criteria** section (measurable, technology-agnostic `SC-001` …) alongside EARS ACs.
- **`[NEEDS CLARIFICATION: …]` inline markers + gate** — `ears_validate` counts them (ignoring
  template comments), `spec_clarify` lists them first, and `spec_doctor` **fails the `clarifications`
  check until they're resolved** (design is gated).
- **Story-organized tasks with story tags + `[P]` parallel markers + `**Checkpoint:**` lines** — the
  tasks template groups by independently-shippable story (Setup → Foundational → Story US-1 (P1) → …
  → Polish). Each task is tagged `[US1]`/`[US2]` or `[shared]` (cross-cutting) so membership is
  obvious even for foundational/setup/polish tasks; `[P]` marks parallelizable work (`[US1][P]`).
  `parseTasks` exposes `story` and `parallel`. The skill documents a fallback to a technical-layer
  layout (keeping the tags) when stories aren't genuinely independent.
- **Worked example** under `examples/demo-project/` — a real, verifiable feature (`api-keys`, core
  +tdd +saas) in the v1.5 shape that passes `doctor` and `trace`, plus a second feature with a
  cross-feature dependency on the roadmap. See `examples/README.md`.
- **Brownfield support** — a read-only `scan` of an existing codebase (no model, no cost), an
  inferred `constitution.md`, and reverse-engineered specs that pass `doctor` + `trace`, via the
  `spec_scan` / `spec_coverage` tools and the `/scan` · `/reverse` · `/coverage` commands.

### Changed
- **Multilingual section headings.** `spec_doctor` and `spec_clarify` now recognize the mandatory
  section headings in EN/PT/ES (the 5 +saas sections, the 10 +ai sections, `Constitution Check`,
  `Success Criteria`, `Independent Test`, `Out of Scope`, edge-cases, NFR). A spec written fully in
  the user's language — headings included — passes the checks. Structural IDs/markers/tags stay
  stable (`US-1.AC-1`, `_Requirements:_`, `[US1]`, `[P]`, `[NEEDS CLARIFICATION:]`). Only code stays English.

### Fixed
- `trace_check` now strips HTML comments before extracting AC/test IDs and `_Implements:_` markers,
  so example markers inside template guidance comments no longer count as real references (matches
  the `[NEEDS CLARIFICATION]` handling).
- **Constitution Check + Complexity Tracking** sections in `design.md`; `spec_doctor` checks the
  Constitution Check section is present.
- **`quickstart.md`** scaffolded per feature — a human-runnable acceptance/smoke scenario.
- **Folded "analyze" checks into `spec_doctor`**: duplicate-AC-ID detection (`ac-uniqueness`),
  success-criteria presence, story prioritization presence.
- Kept EARS as the testable-behavior layer (NOT replaced by spec-kit's FR/Given-When-Then). Did NOT
  adopt the `uv`/Python `specify` CLI, `/speckit.*` naming, or `taskstoissues` (GitHub-coupled).
- Tests now 38 (MCP) + 24 (CLI).

## [1.4.0]

### Added — ideas adapted from GitHub Spec-Kit (SpillwaveSolutions/sdd-skill), kept local & zero-dep
- **Brownfield / reverse-engineering** — `spec_scan` (heuristic codebase inventory: stack, modules,
  endpoints) and `spec_coverage` (% of code modules with specs). New `/scan`, `/reverse`,
  `/coverage` commands + `references/brownfield.md`; a Brownfield mode in the skill.
- **Constitution** — `constitution.md` is now a core steering file (project principles/laws);
  `spec_doctor` checks it's present and the skill/`/prReview` check designs against it.
- **Multi-feature roadmap + dependencies** — `.specs/roadmap.json`, `spec_roadmap` (per-feature
  completion %, blocked status, overall %, cycle detection) and `spec_depend` (declare deps/order,
  **rejects circular dependencies**). New `/roadmap`, `/depend` commands.
- **Clarify phase** — `spec_clarify` surfaces requirement ambiguities/gaps (vague terms,
  placeholders, missing edge-cases/NFR/out-of-scope, missing IF…THEN, track-specific gaps) before
  design. New `/clarify` command, wired into Phase 1.
- **Spec ↔ code traceability** — `trace_check` now parses `_Implements: path_` task markers and
  flags missing files (orphaned specs).
- **Per-feature `checklist.md`** (track-aware) scaffolded with each feature; structured phase-summary
  guidance at every gate.
- Engine grew to **17 MCP tools** and **27 commands**; tests now 35 (MCP) + 23 (CLI).

## [1.3.0]

### Added — cross-tool support (works beyond Claude Code)
- **Universal CLI** `bin/dev-spec.js` (`dev-spec`) — the whole engine from any terminal or tool,
  even without MCP: `classify`, `init`, `create`, `list`, `status`, `doctor`, `trace`, `ears`,
  `next`, `done`, `approve`, `evals`, and `mcp-config` (prints ready configs per client). Added to
  `package.json` `bin`.
- **`AGENTS.md`** — portable, tool-agnostic version of the workflow (read by Codex CLI, Gemini CLI,
  and other agent tools).
- **Per-tool rule files** — `.cursor/rules/dev-spec-driven.mdc`, `.windsurf/rules/dev-spec-driven.md`,
  `.github/copilot-instructions.md` (a static instructions file, NOT a GitHub Action), and `GEMINI.md`.
- **`INTEGRATIONS.md`** — step-by-step setup + exact MCP config for Claude Code, Claude Desktop,
  Claude CoWork, Cursor, Windsurf, GitHub Copilot (VS Code), Gemini CLI, OpenAI Codex CLI, any MCP
  client, and plain CLI.
- **`integrations/`** — ready-made, path-filled config files per client (+ `integrations/README.md`
  mapping each to its destination). Root `.cursor/mcp.json`, `.vscode/mcp.json`, `.gemini/settings.json`
  make this folder MCP-enabled out of the box and double as live examples.
- `bin/test-cli.js` (17 assertions) added to `npm test` alongside `mcp/test.js` (27).
- README compatibility section.

The same local, zero-dependency engine now reaches every MCP/agent tool — still no GitHub Actions,
no cloud, no cost. Claude-specific slash commands/hooks remain Claude-only, but every function they
trigger is available via `dev-spec` and the MCP tools.

## [1.2.0]

### Added / Improved (semantic layer)
- **Multilingual classifier** — `SIGNALS` now covers EN/PT/ES plus technical synonyms across all
  three tracks, so Portuguese/Spanish feature descriptions classify correctly.
- **Weighted signals** — signals are split STRONG (enables a track alone) vs WEAK (needs
  corroboration). A lone weak signal (e.g. "agent", "model") is surfaced as `possible` rather than
  auto-enabling a track, cutting false positives. Confidence is reported per track.
- **Negation after the keyword** — detects "auth is not needed", "auth não é preciso", etc., in
  addition to "no auth" / "sem auth".
- **EARS in PT/ES** — `ears_validate` accepts `DEVE`/`DEVERÁ` (PT) and `DEBE`/`DEBERÁ` (ES) as
  modal verbs alongside `SHALL`, and recognizes EARS keywords QUANDO/ENQUANTO/SE/ONDE and
  CUANDO/MIENTRAS/SI/DONDE.
- **Expanded lexicons** — `VAGUE_WORDS` (EN/PT/ES weasel words) and the eval `REFUSAL` markers
  (EN/PT/ES) are much broader.
- Richer skill `description` triggers: more natural-language intents in EN/PT/ES.

## [1.1.0]

### Added
- **`spec_doctor`** — one health-check per feature (EARS lint + traceability + steering presence
  + design/Mermaid + mandatory +saas/+ai section completeness) returning a `readyToAdvance` verdict.
- **`spec_approve`** + `.specs/<feature>/.state.json` — auditable, resumable phase-approval gates.
- **Bidirectional `trace_check`** — also flags phantom AC/test IDs referenced by tasks (typos).
- **Local hooks** (`hooks/hooks.json`): PostToolUse lints `requirements.md` (EARS) and checks
  `tasks.md` (traceability) on save; SessionStart prints feature status. Optional git
  `pre-commit` validator (`hooks/precommit-check.js`). The free substitute for CI.
- **Local eval harness** (`mcp/evals/run-evals.js`) — runs golden/adversarial/regression sets
  against a model with your own `ANTHROPIC_API_KEY`; `--dry-run` works offline; `--set-baseline`
  records a baseline. Sample `golden.json`/`adversarial.json` scaffolded for +ai features.
- **Smarter classifier** — negation handling ("no auth", "sem LLM"), per-track confidence levels,
  and weak-signal flags.
- New commands: `/doctor`, `/approve`, `/eval`; aliases `/ds`, `/dsx`, `/dss`; PT/ES triggers.
- Project meta: `package.json`, `LICENSE` (MIT), `CLAUDE.md`, a combined-track worked example,
  and dev-guardian / ui-ux-pro-max handoff guidance.

### Fixed
- AC/test ID extraction missed IDs wrapped in markdown italics (`_US-1.AC-1_`) because `_` is a
  word char and defeated `\b`. Now uses a lookbehind guard; trace + EARS detect all IDs.
- Hook stdout could be truncated on Windows pipes (exit raced the flush); now flushes first.

## [1.0.0]

### Added
- Initial unified, track-based plugin merging four predecessor skills into one
  (`core` + optional `+tdd` / `+saas` / `+ai`), with a Phase 0 classifier.
- Local, zero-dependency stdio MCP server `spec-driven` with: `spec_init`, `spec_classify`,
  `spec_create`, `spec_list`, `spec_status`, `spec_next_task`, `spec_complete_task`,
  `ears_validate`, `trace_check`, `steering_scaffold`.
- 15 slash commands, a deep `references/` library, README, INSTALL, and a bundled
  `.claude-plugin/marketplace.json` for local install. No GitHub Actions anywhere.
- The four original skills preserved under `_archive/`.
