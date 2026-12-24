# For the client — the release report and the demo video

Two things for someone who does not read code: what a version brings, in plain words, and the app doing it, on video. Both
are files on the user's machine; nothing is sent. The user reads them first and sends them.

## The release report

When a version comes out (a tag, a deploy the user calls a release), offer it: `/spec-report release <version>`.

1. **Draft** — `spec_export {format: "release", version, write: true}` (CLI `release <version> --write`) makes
   `.specs/exports/releases/<version>/notes.md` from everything that shipped and no version tells yet: one line per feature, change
   and bugfix, each with a `TODO`. `since` is for the first version only, in a project that already has history: the day after
   the previous release (its git tag's date). Without it, everything that ever shipped is asked for.
2. **Write** each TODO in the client's language, from the result's `facts`:
   - what they can do now, not what was built: "You can pay by card", never "integrated the payment API";
   - one or two sentences, no IDs, no file names, no words from the code;
   - only what is there. What is planned, partial or switched off is not in the report;
   - what the client would not notice (a refactor, a library) goes under *Internal only*, one slug per line;
   - work done outside the specs gets a line of its own, without `_Feature:_` — ask the user, or read the commits since the last tag.
3. **Check with the user**: show the summary and the lines, and fold in their corrections.
4. **Report** — the same call again writes `report.html`. While something is missing it is refused, naming each: a TODO left, a
   shipped feature no line tells, a named feature that has not shipped — in these notes or in an earlier version's, which
   the page tells again. Fix the notes; never drop a line just to pass. A *change delivered after the version that named it*
   is a question to you: tell it here unless that line already did.

One offline page with three views: **this version** · **since the last report** · **since the beginning** (the totals, every version, and what
already existed before the first one told). Commit `notes.md` — it is the only record: the page and the video are git-ignored,
the same command makes them again. `/spec-report changelog` stays the technical notes, for the team.

## The demo video

`node "<clone>/cli/dev-spec.js" demo <steps.json>` opens the running app, does what the file says and records it: a title card, a pointer,
a caption per step. Run it again after a change and the video is up to date.

```json
{ "title": "Paying by card", "intro": "New in version 1.2", "url": "http://localhost:3000/",
  "login": [{ "fill": { "label": "Password" }, "withEnv": "TEST_PASSWORD" }, { "press": "Enter" }],
  "steps": [
    { "say": "Choose the product", "click": { "role": "button", "name": "Buy" } },
    { "say": "Pay by card, in one step", "click": { "role": "button", "name": "Pay by card" } },
    { "say": "The receipt is there at once", "show": { "text": "Receipt" } } ],
  "outro": "Thank you" }
```

The steps are those of `references/button-walk.md`, plus `say`: the caption, at most 200 characters. `login` is not recorded.

- **A story, not a tour**: one thing the client asked for, from start to end, 4 to 8 captions, under a minute. Several stories,
  several files.
- **Captions** say what the client gains ("The invoice is sent by itself"), not what is pressed.
- **Test data that looks real**, and nobody's real data: names, e-mails and amounts are on the screen for good. A password only
  in `login`, with `withEnv`.
- **It really presses the buttons**: on a test copy, never on the live system. A second run meets what the first one left —
  an e-mail already registered, a coupon already used: reset the data first.
- **When a step fails** nothing new is kept: the answer names the step, a picture of that moment (in the system's temporary folder)
  and what the screen does have. Fix the step — or the app, if the walk is right and the app is not.
- **A password seen on the screen** (a "show password" button) throws the recording away. One shown for a blink, or one letter at a
  time, may be missed: use a test account's, never a real one.
- **Where it goes**: a folder named after the steps file, `--out <folder>`, or `--release <version>` — inside that version's report,
  which then shows it (write the report again after recording). `demo.html` is one file to send. It replaces its own last recording
  and nothing else; a video open in a player can't be replaced — close it first.
- Look at the pictures (`demo-01.png`…) before handing it over: a caption over the wrong moment, someone's data on the screen.

It needs Playwright once, like the button walk; with ffmpeg on the machine the video is an MP4, which every phone plays.
