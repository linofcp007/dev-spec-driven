# The test review — which tests would say something?

"Which of these tests are useless?" A test that never failed is not the answer: it may guard code nobody broke yet. The
question is the other one: **if the code breaks, does it go red?** `dev-spec test-review` asks it of every test, in a copy
of the project. It works on any git project, with or without `.specs/`. Read this before you run it or speak of its lists.

## Run it

```text
node "<clone>/cli/dev-spec.js" test-review [--suite <name>] [--minutes N] [--only <test file>] [--args "…"] [--with <file or folder>] [--trust-crates] [--lang pt]
```

It reads Jest, Vitest, PHPUnit 10 or later and `cargo test` (Rust 1.79 or later). Each test runs with ONE thing broken for it alone: a function
that answers nothing, or something else, a condition turned round, a number one higher. Then it says what every test noticed.

- **Say first how long.** The suite runs three times and then in rounds, 20 minutes of them unless `--minutes` says. Out of
  time is no loss: the ones that may be useless come first, and the same command goes on from there. Start with one suite, or a folder of tests (`--only`).
- **Several suites:** it lists their names. Take the fast unit tests first.
- **What git ignores is not in the copy** (a `.env`, a local configuration, what a build made): tests that need it are listed as
  red. `--with <file or folder>` takes it along; a configuration only after the user says that it may be used.
- **A WordPress plugin** is copied with the site around it, without its configuration and uploads: hundreds of megabytes, minutes.
- **A database.** Tests that use one use it for real, also with the code broken. Only a database made for tests, never the
  one of a site someone uses: ask which it is before `--with` names its settings. Those suites run one at a time.
- **The fence.** While the code is broken, no test writes outside the copy, starts a program or leaves this machine. A test
  that tries is listed as not judged. Four things it can't stop: a database, a native module, a name lookup, and in Rust a
  crate that writes or connects by itself. A Rust suite therefore asks for `--trust-crates`: the user's yes, after you say why.

First, in seconds and with nothing run, dev-guardian's `quality_check {categories: ["junk", "weak-test"]}` (when installed)
names tests with no check at all and code nobody uses. It reads; this command proves.

## Read the lists before you show them

The program finds candidates; a person (or you, reading the test) says what they are. Read the whole *May go* and *To read*
lists and a sample of *May be merged*. Past about 60 tests, hand them to ONE fresh read-only reader with this table, never a
crowd of them.

| List | What it means | What to propose |
|---|---|---|
| May go | nothing it runs, broken, made it red, and another test does notice | delete it, once you have read it and it says nothing else |
| May be merged | another test went the same way through the code, noticed the same, and reads the same but for its values | one test with a table of cases; keep both cases and the clearer name |
| To strengthen | green with the code broken, and nobody else notices; or it checks nothing and only sees a crash; or it only asks that something is *not* there; or it asks inside a loop that may be empty; or its name says it protects something | the check that is missing, in one line — never a deletion |
| Code no test would miss | tests run it, all stay green when it does nothing | one check on what it answers |
| To read | no function of the project runs in it, or only the set-up every test runs | see below |

**To read** holds both kinds. *Keep* the ones that guard what no function does: every text translated, a file the installer
needs, a value agreed with someone outside (a protocol, a legal rate). *Propose to delete* the ones that only repeat the
source: "the file contains this word", "the constant is 5", "the old function is gone".

**Never propose to delete** a test that names money, data, security or an old bug: if it notices nothing, it is broken, and
fixing it is the finding. In a feature with `.specs/`, a test with a T-ID belongs to its plan: that goes through
`/spec-review <feature> prune` (`subagent-execution.md` → The pruning pass), and `trace_check {name, matrix: true}` says
whether it is a criterion's last one.

## Tell the user

In their language, plain words, the numbers first: how many tests, how many give a signal, how many may go, may be merged,
need work. Then three to five examples of each with your reason, and what was not judged and why. Say that nothing was
deleted. The full report is the file the command names (outside the project).

## Only on the user's yes

1. A local branch, the suite green.
2. Per group the user named ("those five", "all of that file"): delete each test whole, or merge it, or write the missing
   check. A yes to one list is no yes to the next.
3. A check you wrote: break the code by hand, see it red, put the code back. A test nobody saw red proves nothing.
4. The suite again, one commit per group, then `test-review --only <file>` on the files you changed: what the deleted tests
   ran must still be noticed.

## What it can't say

- *May go* means "for the things it breaks". It does not break texts, SQL, styles or the order of things. A test of a message
  or of a query may be right and still be on a list: read it.
- A Vue template is not broken (its script is). Rust gives no *may be merged*. Code that runs elsewhere (a build, a browser, a
  server the test starts) can't be followed: it says so instead of giving lists.
- A test that is red to begin with, needs another test file to run first, runs at the same time as others or depends on speed
  is not judged. The first two are worth telling the user about on their own.

## Evals, the same question

An eval that passes with and without the instruction it is there for is worth nothing. `/eval <feature> useless` runs each item
that passes once more with no instructions and names the ones that pass again.
