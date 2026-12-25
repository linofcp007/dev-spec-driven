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
- `copy.js` — the project is only READ. What git tracks or would add is copied; an ignored file only by `--with`. Packages are links, one
  per package; `removeTree` never follows one — any other recursive removal of a work folder empties the user's node_modules.
- `mark-js.js` (the project's own `typescript` parses) · `mark.php` (the project's own PHP) · `mark-rust.js` (its text) — a line stays a
  line, and a file that can't be read whole is left as it is and counted (`unread`).
- `probe.cjs` · `probe.php` + `probe-phpunit.php` · `probe.rs` — what the marks ask, what is written down, the fence.
- `runners.js` — which suites a project has, each runner's command line, its results. `plan.js` — pure: what is asked next, the verdict.
  `lists.js` — verdicts to lists. `report.js` — the words (i18n `testReview`).

## The rules
- **The fence is the reason it may run at all.** A broken safeguard would do for real what it exists to stop: a test of "refuses to delete
  outside the folder" deletes. While a test runs in a probed run, a write or a removal outside the work folder, a program and another
  machine are refused, and the test is `outside`, never judged. The environment loses its secrets, home and temp are inside the work folder.
  The first, unprobed run is the user's own suite as it is: no fence there. A database on this machine is NOT fenced (stated).
- **silent** needs min(24, all) places tried one at a time, all green, AND everything broken at once, green. One place in four was
  not enough: a test of a refusal misses a function that answers nothing (`fn`) and not one that answers yes (`answer`).
- **repeated** needs four things: the twin noticed all this one did, was compared on up to 6 numbers and comparisons too, runs every place
  this one runs, and goes every way it goes — each yes and no of a condition or an answer, each place run more than once
  (`sameWay`; the codes: id × 4 + 0 ran · 1 yes · 2 no · 3 again). Without the last two, 747 of 2,264 tests of one real suite were
  "the same", among them "not served from the cache" and "is served". Never two rows of one table. Never in Rust (no such marks).
- **merge** = repeated AND `alike`: the two read the same without their names, comments and values. Of 36 repeated pairs of that suite read by
  hand, the 4 alike were real and the other 32 each asked something of its own that no mark sees (the day the clocks change, markup taken
  out by a library, spaces around a word): they are `near`, counted in the report and never listed.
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
- **1.65** — built and tried on three real projects (JavaScript, PHP with WordPress, Rust; about 6,000 tests). What the trials changed, in
  order: the marks of what a screen shows (its tests looked silent); `answer` beside `fn`; `look` instead of "may go"; numbers and
  comparisons, then the ways, before "the same"; the fence, after a test of a removal guard was seen to matter; cheap marks.
