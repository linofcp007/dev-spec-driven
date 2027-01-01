# The button walk — does every control do what it says?

Tests and the e2e pass follow the criteria. A button nobody wrote a criterion for is left out of both — and "it does
nothing when I press it" is the bug a user finds first. The walk presses every button and link of one running screen, each
on a freshly loaded page, and says what each did. It works on any app, with or without `.specs/`, new or years old.

## Run it

```text
node "<clone>/cli/dev-spec.js" buttons http://localhost:3000/orders [--steps walk.json] [--out <folder>]
```

1. **The app is running**, with test data. The address is this machine's; for a test site of the user's that is online,
   `--remote` — never someone else's site.
2. **Playwright, once per machine.** dev-spec installs nothing: when it is missing, the command prints the one line to run.
   Give the user that line and ask before running it. The browser is the Chrome or Edge already there.
3. **A screen behind a login, a menu or a dialog** needs `--steps`: `login` runs once, `before` before every press.

```json
{ "login": [{ "fill": { "label": "E-mail" }, "with": "test@example.com" },
            { "fill": { "label": "Password" }, "withEnv": "TEST_PASSWORD" },
            { "click": { "role": "button", "name": "Sign in" } }],
  "before": [{ "click": { "role": "button", "name": "Filters" } }] }
```

One action per step: `goto` · `click` · `fill` (+ `with`, or `withEnv` — the name of an environment variable, so a password is
never written in a file) · `choose` (+ `with`) · `press` · `hover` · `show` · `expect` · `pause`. A target is what a person sees: `role` +
`name`, `label`, `text`, `placeholder`; `testid` or `css` when nothing else tells it; `nth` when several match.

**Nothing is sent.** Each page reaches the network through a fence on this machine: what a press would send (an order, a
deletion, a message) is recorded and goes no further, whatever sends it. A page that does not go through it is not walked;
`confirm()` is answered no; an address that looks like an action (`/logout`, `?delete=`) or leads to another site is not opened. The page's own
loading and the `login` steps are real. `--allow-writes` lets a press through: only when the user says the data is
disposable.

## Read the answer

The suspects come first: *does nothing* · *undoes itself* · *fails* · *can't be pressed* · *came and went*. Then:

1. **The suspects.** For each, find its code (the control's text, then its handler) and name the cause with its file:line. Read
   the suspects' code only.
2. **The others.** Compare the name with what happened: "Save" that opens a page, "Export" that only closes a menu, "Delete"
   that would send a `GET`. The walk can't judge that; you can, from the list, without opening the code.
3. **Tell the user in plain words**, worst first: which button, what it should do, what it does, why. Then ask what to fix.
   In a feature with `.specs/`, a button that breaks a criterion is a `/spec-bugfix` or a task (its test first, where the project
   runs browser tests: `subagent-execution.md` → The e2e pass, 6); elsewhere, fix one at a time and
   run the walk again.

A suspect is a question, not a verdict: "does nothing" may be right (the tab already open, "Refresh" with nothing new). A link to `#`
only scrolls to the top, so it counts as nothing: usually a link nobody finished. What moves by itself (a clock, a carousel) is watched
for some seconds first and left out: *only what already changes by itself changed* means that such a thing did change too — look there
before calling the button dead.

## Where the cause usually is

| What you see | Look for |
|---|---|
| it undoes itself | two updates in one handler, the second cancelling the first (open the panel, then a "reset" that closes every panel); an effect that puts the old value back when the state changes |
| nothing, no error | a handler never attached or attached to another element; a condition that is never true; a variable read before it was set; a `return` that comes too early |
| it reads from the server and the screen stays | the answer is not stored, or is stored where the screen does not look; an older answer arriving last and winning |
| it works once, or with old data | the handler kept the value of the first render; a list changed in place, so the screen does not notice |
| it fails | an error nobody catches (the message names the line); an address that no longer exists |
| it can't be pressed | an invisible layer over it — a closed dialog's backdrop, a loading mask |

## What it can't see

A change inside a `<canvas>` or an embedded frame, a sound no `<audio>` makes, that something stopped ("Pause the counter"), a
control that only appears after another is pressed (open it with `before`), text fields and lists of choices (they are not
pressed), and whether the server would have done the right thing with what was cut.

A dead button can also look alive: something the page shows once by itself at that very moment (a late pop-up), or a visit counter
that posts on every click. The answer names what it saw (*shows "Join our list"*, *would send POST /collect*): when that is
not what the button is for, treat it as a suspect.

A clean walk says that the controls react — not that the feature is right.
