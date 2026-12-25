# The test review — `dev-spec test-review`

Maintainer notes, one topic of the map in [CLAUDE.md](../../CLAUDE.md) — the index and the hard constraints.
Read this before changing cli/test-review.js, a file of cli/test-review/ or `evals --without-prompt`. The rules come first; how they
came to be is in History at the end. The reader's side — how a list is read, what is never deleted — is the skill's
`references/test-review.md`.

## The question
"Did it ever catch anything?" can't be answered from a repository. "Does it go red when the code breaks?" can: break one place, run the
test, look. Two facts make it cheap enough for a suite of thousands:
- **Every test has its OWN broken place in one run.** The marked code asks which test is running (`__dsp(id)` → the plan), so one run
  of the suite tries one place per test, not one place.
- **Only places the test runs are asked** — a first run of the marked code writes them down.

## The parts
- cli/test-review.js — the order of things (copy → as they are → marks → which test runs what → rounds → lists), the work folder and its
  `review.json`: what a stopped review goes on from. `FORMAT` changes when that file does.
- `copy.js` — the project is only READ. What git tracks or would add is copied; an ignored file only by `--with`, which names a file
  or a folder of the project. JavaScript's packages are links, one per package (Node's fence knows a write from a read); **for PHPUnit nothing is a link**:
  `vendor` and the WordPress around a plugin (wp-admin, wp-includes, plugins, themes — never its configuration, uploads or node_modules)
  are copied, what a link points to as well, because PHP's `open_basedir` lets a folder be written or not read. `removeTree` never
  follows a link — any other recursive removal of a work folder empties the user's node_modules.
- `mark-js.js` (the project's own `typescript` parses) · `mark.php` (the project's own PHP) · `mark-rust.js` (its text; `rust-ways.js`: what reaches out of
  it) — a line stays a line, and a file that can't be read whole is left as it is and counted (`unread`).
- `results-jest.cjs` (and three lines of the config written for Vitest) — each file's results as it ends: a run stopped at its limit keeps them.
- `probe.cjs` · `probe.php` + `probe-phpunit.php` · `probe.rs` — what the marks ask, what is written down, the fence.
- `runners.js` — which suites a project has, each runner's command line, its results. `plan.js` — pure: what is asked next, the verdict.
  `lists.js` — verdicts to lists. `report.js` — the words (i18n `testReview`).

## The rules
- **The fence is the reason it may run at all.** A broken safeguard would do for real what it exists to stop: a test of "refuses to delete
  outside the folder" deletes. In a probed run, a write or a removal outside the work folder, a program, a worker and another machine are
  refused, and the test is `outside`, never judged. **It shuts with the first place a test asks for and stays shut until the process
  ends**: a test that goes red early leaves its work behind, and that work deletes once the test is over (between two tests the FILE is
  written down, and none of its tests is judged). The environment loses its secrets (by name, or an address or a connection text that
  holds one), home and temp are inside the work folder. The first, unprobed run is the user's own suite as it is: no fence there.
  - PHP: `open_basedir` = the work folder; what connects or starts a program is switched off (`PHP_OFF`; Windows' COM and FFI by their own settings) and defined again to refuse and
    say so (PHP 8 allows it), whoever calls it and by whatever way; every address that is no file of this machine is a stream that refuses.
    `sendmail_path` and `allow_url_fopen` are for `error_log(…, 1, …)` and `stream_wrapper_restore`, which can't be switched off: tests use them. PHPUnit's isolation needs
    `proc_open`: a test it runs in a process of its own is `outside`.
  - Rust: **a closed rule, never a list of what to look for** (rust-ways.js). A call whose name surely is std's goes through the fence's own
    function. Whatever else in a function's body MAY reach out — a name another file re-exports, a macro whose body does, a static, a
    function of another language, tokio's `fs` — makes that function `opens()`: its tests are not judged, and with anything broken it
    panics (on a thread without a test's name too: who it works for can't be told). `worldOf` reads every file first, until no new name is
    found. cli/tests/test-review-rust-shapes.js holds 67 ways to write one: a new one goes there first. A crate that writes by itself is not
    seen, so a cargo suite needs `--trust-crates`.
  - NOT fenced, and said: a database (on this machine or named by the project's settings), a native module, a name lookup (DNS), PHP's SoapClient
    from 8.5 on (no `disable_classes`). Run it only where
    those would do no harm.
  - A change to a probe: replay the ways out — 15-quality-test-review.js's `WAYS`, the kit's `reaches out` rows — and a test that leaves work
    behind (an awaited delete, 30 ms late), in Jest and in Vitest.
- **A refusal is no answer.** In a round too the probe writes down what it refused: that test is `stopped` for that place — green, it would say
  "noticed nothing" of a deletion the fence hid. Red elsewhere, it keeps its verdict; without one it is `outside`.
- **A wait has an end** (`waitsOf`, the probes' `setTimeout`): broken code never answers, and a test that gives itself two minutes takes them. With
  everything broken each gets four times its file's usual test (1.5 s at least: a red too many there costs nothing), with one place twice the whole file (5 s at least). One server's 6,170
  tests took the whole time and gave no result before that.
- **Everything broken at once is asked first**: one run of the suite, and a test still green there is likely to notice nothing. **silent** needs
  that AND min(24, all) places tried one at a time, all green. One place in four was not enough: a test of a refusal misses a function
  that answers nothing (`fn`) and not one that answers yes (`answer`). The tests still green come next, alone (`this.about`): their files run
  in seconds where the suite takes minutes, so a big suite has its answer before the time is over. The time asked for ends a round in the
  middle too (`until`, → `cut`): what it had answered counts. Rust: probe.rs watches each test; one that waits twice its program's time ends the
  program, counts as one that noticed, and the others run again without it.
- **What runs between two tests is no test's**: Jest's `expect` still says the last one's name in an afterAll (its own state tells: `jestName`), Vitest
  says the group's in a beforeAll. A suite whose set-up closes a connection after each file had the LAST test of 60 files listed as useless.
- **The set-up every test shares is no test's subject** (`leaveOutCommon`): what nine in ten tests of five files or more run, and what runs
  before nine in ten files, leaves their reach. One hook in a set-up file gave 480 tests of 3 007 something to break, and nothing to notice.
- **"May go" is what is left when no doubt is.** Out of it goes a silent test whose file sets up what it checks (`setup`), that runs a function
  with no other answer to give (`seen`: an object is handed back as it is), whose suite has a file nobody could read (`unread`), that runs
  only what every test runs, of its file or of all (a hook's own code: `shared`, to read), whose place in the file is not found or is two
  (`unfound`), that runs at the same time as others (`together`), one with no check at all (`bare`, to strengthen: it still sees
  a crash), and one whose file takes more than functions from the project — a table, a constant, a field (`asksValues`: `constant`, to
  read). Seven of these were useful tests in a review of this command, each listed to go.
- **repeated** needs four things: the twin noticed all this one did, was compared on up to 6 numbers and comparisons too, runs every place
  this one runs, and goes every way it goes — each yes and no of a condition or an answer, each place run more than once
  (`sameWay`; the codes: id × 4 + 0 ran · 1 yes · 2 no · 3 again). Without the last two, 747 of 2,264 tests of one real suite were
  "the same", among them "not served from the cache" and "is served". Never two rows of one table. Never in Rust (no such marks).
- **merge** = repeated AND `alike`: the two read the same without their names, comments and values. Of 36 repeated pairs of that suite read by
  hand, the 4 alike were real and the other 32 each asked something of its own that no mark sees (the day the clocks change, markup taken
  out by a library, spaces around a word): they are `near`, counted in the report and never listed. So are two under different hooks
  (`sameSetUp`: a clock at ten, a clock at three).
- **A list is a candidate, never a verdict.** What says money, data, security or an old bug — its name, or the commit that wrote its line
  — never goes to `remove`. A silent test that only asks for an absence, or asks inside a loop, goes to `strengthen`: `pointOf`.
- **A test that runs no function of the project is `look`**, never `remove`: half of them guard what no function does (every text
  translated, what an installer ships).
- **Marks must be cheap.** 0 and 1 are not marked and the probe keeps the running test: a mark in a loop over every pixel is asked
  hundreds of millions of times (~20 ns each).
- `(a, b)` and `?:` keep a value's kind; a mark never changes one that was not asked for. A new mark: every file of a real project must still
  be valid code after it (`php -l`, TypeScript's own transpile, Svelte's compiler), then the run row of 15-quality-test-review-js.js / -native.js.

## Tests
cli/tests/15-quality-test-review.js needs no tool: the planner against an oracle (120 random suites whose truth is known), the fence in a
process of its own, the copy, the lists. `-js` and `-native` run real suites over one small shop (`test-review-kit.js`) and are skipped
without their tools: `npm install --prefix ~/.dev-spec/test-tools jest vitest typescript@5` and PHPUnit 11 there with Composer
(`DEV_SPEC_TEST_TOOLS` names another folder).

## Evals: `--without-prompt`
The same question for an eval item: does it need the instruction it is there for? Each item that passes is asked again with no system
prompt; one that passes again is `idle`. Scores, thresholds, the baseline and the exit code never change with it.

## History
- **1.65, a second review** — it deleted files outside the copy through three ways to write it in Rust, sent mail from PHP, and found two more
  kinds of useful test in "may go". The Rust fence was a list of names: it is a closed rule since.
- **1.65, its review** — the fence was open between two tests of Vitest and for what a test left behind; the WordPress around a plugin was links, so a
  broken guard could have removed the user's other plugins; Rust's `use std::fs::remove_file` went past the marks; PHP's sockets were
  open. Seven kinds of useful test were in "may go". What each became is in the rules above.
- **1.65** — built and tried on three real projects (JavaScript, PHP with WordPress, Rust; about 6,000 tests). What the trials changed, in
  order: the marks of what a screen shows (its tests looked silent); `answer` beside `fn`; `look` instead of "may go"; numbers and
  comparisons, then the ways, before "the same"; the fence, after a test of a removal guard was seen to matter; cheap marks.
