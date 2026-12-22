"use strict";

/**
 * dev-spec-driven engine — the autopilot (1.45, the lazy tier): what hooks/autopilot-hook.js asks the engine, and (1.47) the CLI's
 * `dev-spec run plan | report`. Hook-only facade functions (mcp/lib/spec.js), as approvalGuardDecision is, but those two (CLI-only,
 * no tool). The session's grant lives in the OS temp folder (the hook's), never under .specs/; the one write here is the last run's
 * record (autopilotRecord).
 *
 *   - autopilotGrant(projectDir, {feature, away, mode, until, watchdog, cwd}) — may the user's typed `/executeTask <feature> --autopilot
 *     [all|run|until <stop>] [away]` be granted: away mode needs the approval guard on (ask or deny, 1.46: at ask the approval hook raises the
 *     away turn's asks to deny — hooks/autopilot-hook.js awayRaise). Its mode (1.47):
 *       section (no mode word, 1.45) — the feature's next step is task work (implement a task, or verify one); the grant covers ONE
 *         section: the tasks up to the next `**Checkpoint:**` line (tasks.js `section`);
 *       all — the same feature, every task of it, across its checkpoints (each one summarized, never presented);
 *       run — no feature named: the roadmap's runnable features (autopilotPlan), in roadmap order, each one's every task, one at a
 *         time. The queue is fixed now: a boundary only re-checks the next one, never adds one. 1.60: `run until <feature>` — the
 *         queue cut at that roadmap feature (planUntil): the ones at or before it in roadmap order; the run stops after it;
 *       until (1.60, `--autopilot until US-3`) — the feature's tasks up to the story's stop (untilCover: its last task in the file
 *         — storyIndex, a [US3] tag or a heading naming US-3 — and every task before it; refused when a later story's task lies
 *         before it), pushed as all (each checkpoint on the way summarized); once those are ticked it ends for the user.
 *   - autopilotStep(projectDir, {feature, tasks, best, stops, mode, section, run, paused, agent, interrupted, cwd}) — one stop of a granted
 *     turn: push it on while the next step is a covered task, else end (done · stopped · gone) — and end it too after
 *     AUTOPILOT_STALL_STOPS stops in a row with no covered task ticked past the most ever ticked (`best`: an untick and the same
 *     re-tick is no progress). Mode all / run: past a section's checkpoint the push says so (its summary, then on). Mode run: a
 *     feature's end (those codes, `paused` — its Status line — or `prompt` — a message ended the grant) is the run's boundary: the
 *     next queued feature still runnable is taken, else the run ends; RUN_NO_TICK_MAX features in a row with no task ticked end it
 *     (a feature that only re-verifies ticked tasks and ends done does not count; its other ends do), and a pause
 *     while an agent runs ends it (moving on would void that agent's review). The record lines come back with the answer.
 *   - autopilotPause(message) — the agent's `Status: BLOCKED` / `Status: NEEDS_CONTEXT` line, or null.
 *   - autopilotRecord(projectDir, entries, {start}) — .specs/.execution/run.jsonl, the LAST run's record (a report, never evidence):
 *     the start truncates it, the rest append, through the write gate. Its keys are English-stable (RUN_KEYS).
 *   - runPlan(projectDir, {watchdog, cwd, until, feature}) / runReport(projectDir) — what `dev-spec run plan | report` prints; 1.60:
 *     each queued feature's stops (its stories still ahead) and, with until, the stop's plan and its line; 1.61: the plan's estimate
 *     (the open tasks it would take at the recent pace).
 *   - runHistory(projectDir) — `dev-spec run report --history` (1.61): every run recorded here, newest first — .specs/.execution/
 *     runs.jsonl's summaries (one per earlier run, written when the next run starts: keepRun) and the last run's — and the pace.
 * watchdog: CLAUDE_CODE_RETRY_WATCHDOG's value as the caller's environment holds it (watchdogOn reads it, the one reading); cwd: the
 * session's working folder — the branch rule reads ITS checkout (sessionCheckout), never the project folder the hooks mapped it to.
 * The step is the status line's own reading (statusLine {feature}: that feature's row and the task blocks its step was read from) —
 * called, never copied. The pause reads the evidence gates' status token MORE broadly than they do — a union of the regex on the raw
 * tail and on the gates' prose (statusProse: a token only a removed comment joins) — and never through their predicate: a broader
 * reading pauses toward the human here, where it would only make the implementer's gate quieter there.
 */

const path = require("path");
const i18n = require("../i18n.js");
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let existingFeature, featureLang, projectLang, statusLine, approvalGuardLevel, statusProse, STATUS_NOT_DONE_RE, STOP_MESSAGE_MAX,
  roadmap, readState, featureBranchRecord, gitRepoFacts, gitDirsOf, sessionSame, locateFeatures, projectChecks, isGuardianCheck, suiteStatus,
  decisionLog, DECISIONS_FILE, readIfExists, specsRoot, isDirSafe, writeFileAtomic, writeIfAbsent, specWrite, readLogTail, criteriaText, storyContext;
function __link(E) {
  ({ existingFeature, featureLang, projectLang, statusLine, approvalGuardLevel, statusProse, STATUS_NOT_DONE_RE, STOP_MESSAGE_MAX,
    roadmap, readState, featureBranchRecord, gitRepoFacts, gitDirsOf, sessionSame, locateFeatures, projectChecks, isGuardianCheck, suiteStatus,
    decisionLog, DECISIONS_FILE, readIfExists, specsRoot, isDirSafe, writeFileAtomic, writeIfAbsent, specWrite, readLogTail, criteriaText, storyContext } = E);
}

const AUTOPILOT_STALL_STOPS = 3; // stops in a row without a covered task ticked → the end (Claude Code's own cap, 8, resets on every tool call)
const PAUSE_LINE_MAX = 300; // characters of the agent's Status line the user is shown
const TASK_LIST_MAX = 8; // task numbers named, then "+N more"
const MODES = ["section", "all", "run", "until"];
const UNTIL_WORD_MAX = 40; // characters of an `until` word a refusal names back
const RUN_NO_TICK_MAX = 2; // features in a row that end with no task ticked (whatever their end) → the run ends
const RUN_LOG = "run.jsonl";
const RUN_LOG_READ_MAX = 1024 * 1024; // bytes of run.jsonl read, its newest (one run: a start, a line per feature, an end — ~20 KB at 40)
// 1.61 the run history: .specs/.execution/runs.jsonl, one summary line per earlier run — written when the next run starts
const RUN_HISTORY = "runs.jsonl";
const RUN_HISTORY_MAX = 100; // runs kept (the oldest go first): a line is ~0.3–3 KB, the file stays under ~300 KB
const RUN_HISTORY_READ_MAX = 512 * 1024; // bytes of runs.jsonl read, its newest
const HISTORY_FEATURES_MAX = 200; // features a summary line keeps (a run's queue is the roadmap's active features)
const PACE_SAMPLES = 20; // the newest feature ends whose minutes per ticked task make the pace (their median)
const PACE_TASK_MAX_MIN = 24 * 60; // a sample over a day per task is no pace (a run left waiting): dropped
const CHECKPOINT_TEXT_MAX = 200; // characters of a checkpoint's text a push names
// s cut to `max` code points, the last one "…" — never inside a surrogate pair, where a UTF-16 slice left a lone half (U+FFFD in the
// end notice, a lone surrogate in the bell): the pause line, a checkpoint's text a push names, the report's strings (1.47 review 1,
// NOTICE-3 and its class); Node 18 has no toWellFormed. A string of at most `max` UTF-16 units has at most `max` code points.
const cutPoints = (s, max) => {
  if (s.length <= max) return s;
  const points = [...s];
  return points.length > max ? points.slice(0, max - 1).join("") + "…" : s;
};
// The per-launch watchdog line `run plan` prints (never a settings.json edit: every session would wait silently at a limit): a usage
// limit then waits, up to 6 h (the cap's variable: Claude Code 2.1.301 or later — an older one waits for the reset), instead of
// ending the run. Per launch in both shells: the POSIX prefix sets the two for that one process; PowerShell's $env: would stay set
// for the whole window (every later `claude` there would wait silently), so its line removes both in a `finally` — it runs when
// Claude Code exits, Ctrl+C included (1.47 review 1, R1-PROSE-03).
const WATCHDOG_WAIT_MS = 6 * 60 * 60 * 1000;
const WATCHDOG_VARS = ["CLAUDE_CODE_RETRY_WATCHDOG", "CLAUDE_CODE_RETRY_WATCHDOG_MAX_USAGE_LIMIT_WAIT_MS"];
const WATCHDOG_LAUNCH = {
  powershell: `try { $env:${WATCHDOG_VARS[0]}='1'; $env:${WATCHDOG_VARS[1]}='${WATCHDOG_WAIT_MS}'; claude } finally { Remove-Item ${WATCHDOG_VARS.map((v) => "Env:" + v).join(", ")} -ErrorAction SilentlyContinue }`,
  posix: `${WATCHDOG_VARS[0]}=1 ${WATCHDOG_VARS[1]}=${WATCHDOG_WAIT_MS} claude`,
};
// CLAUDE_CODE_RETRY_WATCHDOG as Claude Code reads it — an environment boolean: 1, true, yes or on, trimmed, in any case (1.47 review
// 1, NOTICE-1). THE reading: the UserPromptSubmit hook's grant and `run plan` hand over the variable's value as their environment
// holds it, and only this decides.
const watchdogOn = (v) => typeof v === "string" && /^(?:1|true|yes|on)$/i.test(v.trim());
// The record's lines, each key in this order and no other key (a line is built from these, never passed through).
const RUN_KEYS = {
  start: ["ev", "run", "at", "session", "mode", "away", "lang", "queue", "skipped", "decisions", "until"], // until: 1.60, run until <feature>
  "feature-end": ["ev", "run", "at", "feature", "code", "line", "why", "ticked", "decisions"], // at: 1.61, when it ended (UTC)
  end: ["ev", "run", "at", "code"], // at: 1.61
};

const own = (o, k) => !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
// The first `max` of a list, then the stop gate's "+N more".
function listOf(lng, items, max, sep = ", ") {
  const shown = items.slice(0, max).join(sep);
  return items.length > max ? shown + " " + i18n.msg(lng).stopGate.more(items.length - max) : shown;
}
// "#4, #5, #7" — the first TASK_LIST_MAX, then "+N more".
const taskList = (lng, numbers) => listOf(lng, numbers.map((n) => "#" + n), TASK_LIST_MAX);
const nameList = (lng, names) => listOf(lng, names, TASK_LIST_MAX);
// ONE feature's status-line row → { mine, next, blocks, label }: is it an active feature, its step (null when the line couldn't read
// one), the task blocks it was read from, and the step's label in the language given.
function rowOf(pdir, slug, lng) {
  const row = statusLine(pdir, { feature: slug });
  const mine = !!row && row.feature === slug;
  const next = mine ? row.next : null;
  const steps = i18n.msg(lng).claudeCode.statusLine.steps;
  return { mine, next, blocks: mine && Array.isArray(row.blocks) ? row.blocks : [], label: next && own(steps, next.step) ? steps[next.step](next) : "—" };
}
// Task work: implement a task, or verify one (statusNext's verify with a task — never the project checks' verify).
const taskStep = (next) => !!next && (next.step === "implement" || next.step === "verify") && Number.isSafeInteger(next.task);
const refusal = (A, code, why) => ({ ok: false, code, message: A.refused(why, false), context: A.refused(why, true) });
const uniq = (numbers) => [...new Set(numbers)];
// What a grant of the feature covers in a mode (section: the next task's section; all / run: every task) → { at: the next task's
// block | null (its next step is no task work), label, tasks, best (their ticked blocks now), section, open, was (the ticked numbers) }.
function coverOf(pdir, slug, lng, mode) {
  const { next, blocks, label } = rowOf(pdir, slug, lng);
  const at = taskStep(next) ? blocks.find((b) => b.number === next.task) || null : null;
  if (!at) return { at: null, label };
  return coverFrom(next, at, label, mode === "section" ? blocks.filter((b) => b.section === at.section) : blocks);
}
function coverFrom(next, at, label, covered) {
  const openNumbers = uniq(covered.filter((b) => !b.done).map((b) => b.number));
  return { at, label, tasks: uniq(covered.map((b) => b.number)), best: covered.filter((b) => b.done).length, section: at.section,
    open: openNumbers.length ? openNumbers : [next.task], was: uniq(covered.filter((b) => b.done).map((b) => b.number)) }; // every one ticked: the task to verify
}

// ---------------------------------------------------------------------------
// Until a story (1.60): `--autopilot until US-3`, `run plan`'s stops
// ---------------------------------------------------------------------------

// A story's id as the grant line and `run plan --until` take it — US-3, us-3, US3, us3 (tasks.js's [US3] tag too) → its number (≥ 1),
// or null.
const storyNumber = (w) => {
  const m = /^us-?(\d{1,6})$/i.exec(typeof w === "string" ? w.trim() : "");
  const n = m ? Number(m[1]) : 0;
  return n >= 1 ? n : null;
};
const storyId = (n) => "US-" + n;
// The stories a heading names: each US-n or USn after no letter or digit and before no digit (US-1 never names US-12, nor PLUS-1) → [n…].
const headingStories = (text) => (typeof text === "string" ? [...text.matchAll(/(?:^|[^A-Za-z0-9])US-?(\d{1,6})(?![0-9])/gi)].map((m) => Number(m[1])).filter((n) => n >= 1) : []);
// The ONE reading of "a task of US-n", read once per file (`run plan` asks it of every story): a block tagged [USn] (tasks.js `story`)
// is story n's alone — its tag decides, whatever its heading names (review 3's fuzz: a [US3] task under "Story US-1" was both, so
// US-1's stop took it unrefused); an untagged or [shared] block is the stories its heading names → { of: each block's stories, order:
// every story in the order of its first task in the file, first / last: story → the index of its first / last block, lastOfNumber: a
// task number → the index of its last block (a number written twice — doctor's duplicate-tasks, a warning — is told apart by it) }.
function storyIndex(blocks) {
  const of = blocks.map((b) => { const t = storyNumber(b.story); return t ? [t] : uniq(headingStories(b.phase)); });
  const order = [], first = new Map(), last = new Map(), lastOfNumber = new Map();
  of.forEach((ns, i) => { for (const n of ns) { if (!first.has(n)) { first.set(n, i); order.push(n); } last.set(n, i); } });
  blocks.forEach((b, i) => lastOfNumber.set(b.number, i));
  return { of, order, first, last, lastOfNumber };
}
// The checkpoint right after block i — its text when i is the last block of its section and a `**Checkpoint:**` line closes that
// section (cut to CHECKPOINT_TEXT_MAX code points), else null (the next block shares its section, or no checkpoint follows).
function closingCheckpoint(blocks, i) {
  const b = blocks[i];
  if (!b || (blocks[i + 1] && blocks[i + 1].section === b.section)) return null;
  return typeof b.checkpoint === "string" && b.checkpoint.trim() ? cutPoints(b.checkpoint.trim(), CHECKPOINT_TEXT_MAX) : null;
}
// A story's stop (1.60 review 1): its LAST task in the file — the run covers every task up to it and none after (a section's end
// would take more: the template puts a track's US-1 tasks after US-1's checkpoint, in US-2's section) → { n, id, last (its index),
// checkpoint (closingCheckpoint: null when the stop falls mid-section or after the last checkpoint), title (the first heading naming
// it; null: tags alone), later: the stories with a task of their OWN inside the span — not also this story's — whose first such task
// comes after this story's first (review 3: a story sharing this one's first heading, "Setup (US-1, US-2)", is no earlier for it):
// a heading that only mentions US-1 after US-2's tasks, a US-1 task placed after US-3's — a stop there would take them too; a task
// that is this story's AND another's (a heading naming both) is its own, dup: the task numbers inside the span written again after
// it — the grant keys tasks by number, so it can't tell the two apart (review 3) }, or null.
function storyStop(blocks, n, ix = storyIndex(blocks)) {
  if (!ix.first.has(n)) return null;
  const first = ix.first.get(n), last = ix.last.get(n);
  const foreign = new Map(); // another story → its first task in the span that is not this story's
  for (let i = 0; i <= last; i++) if (!ix.of[i].includes(n)) for (const m of ix.of[i]) if (!foreign.has(m)) foreign.set(m, i);
  const titled = blocks.find((b, i) => ix.of[i].includes(n) && headingStories(b.phase).includes(n));
  return { n, id: storyId(n), last, checkpoint: closingCheckpoint(blocks, last),
    title: titled ? cutPoints(titled.phase.trim(), CHECKPOINT_TEXT_MAX) : null,
    later: ix.order.filter((m) => m !== n && foreign.has(m) && foreign.get(m) > first),
    dup: uniq(blocks.slice(0, last + 1).filter((b) => ix.lastOfNumber.get(b.number) > last).map((b) => b.number)) };
}
// A word a refusal names back: no control character, at most UNTIL_WORD_MAX code points.
const wordBack = (w) => recText(String(w == null ? "" : w), UNTIL_WORD_MAX); // recText: the report's own cleaning
// What `until <word>` covers in a feature: every task up to the story's last one in the file (the earlier ones too: they come first)
// → coverFrom's shape + { until (US-n), checkpoint }, or { at: null, label } (no task work), or { at, label, refused: code, word,
// stories | later | dup } — not-story (the word is no story id), no-story (no task of it), duplicate (a task number of the span
// written again after it: storyStop's `dup`), past (the next task lies past its stop), mixed (a later story's tasks lie before its
// stop: storyStop's `later`).
function untilCover(pdir, slug, lng, word) {
  const { next, blocks, label } = rowOf(pdir, slug, lng);
  const at = taskStep(next) ? blocks.find((b) => b.number === next.task) || null : null;
  if (!at) return { at: null, label };
  const n = storyNumber(word);
  if (!n) return { at, label, refused: "not-story", word: wordBack(word) };
  const ix = storyIndex(blocks);
  const s = storyStop(blocks, n, ix);
  if (!s) return { at, label, refused: "no-story", word: storyId(n), stories: ix.order.map(storyId) };
  if (s.dup.length) return { at, label, refused: "duplicate", word: s.id, dup: s.dup }; // before past: `at` is the number's first block
  if (blocks.indexOf(at) > s.last) return { at, label, refused: "past", word: s.id };
  if (s.later.length) return { at, label, refused: "mixed", word: s.id, later: s.later.map(storyId) };
  return { ...coverFrom(next, at, label, blocks.slice(0, s.last + 1)), until: s.id, checkpoint: s.checkpoint };
}
// A story's name for `run plan` — what a request in words is matched against: requirements.md's `### US-n (P1 — MVP): <name>`, its
// words after the id, a priority in brackets and a colon or dash (tasks.js storyContext, the brief's reading of the heading); else
// the tasks.md heading naming it (storyStop's title — the template's `## Story US-1 (P1 — MVP)` names no more than the id); else null.
function storyName(reqText, s) {
  const ctx = reqText ? storyContext(reqText, s.n) : null;
  const name = ctx ? ctx[0].replace(/^US-\d+\s*(?:\([^)]*\))?\s*[:—–-]?\s*/, "").trim() : "";
  return name ? cutPoints(name, CHECKPOINT_TEXT_MAX) : s.title;
}
// A feature's stories still ahead — whose last task is not behind its next task (task work) — each with its stop: [{ s: storyStop's,
// blocks }] in file order. `grantable`: only the stops a grant takes (no `later` story inside, no `dup` number: untilCover would
// refuse it).
function storiesAhead(pdir, slug, lng, grantable) {
  const { next, blocks } = rowOf(pdir, slug, lng);
  const at = taskStep(next) ? blocks.find((b) => b.number === next.task) || null : null;
  if (!at) return [];
  const ix = storyIndex(blocks), from = blocks.indexOf(at);
  return ix.order.map((n) => storyStop(blocks, n, ix)).filter((s) => s.last >= from && !(grantable && (s.later.length || s.dup.length)))
    .map((s) => ({ s, blocks }));
}
// A queued feature's stops for `run plan`: each story still ahead whose stop a grant takes, in file order → [{ story, title, open (the
// open tasks up to its last one — every one ticked, the one left to verify counts: the grant's count, coverFrom), checkpoint }].
function featureStops(pdir, slug, lng) {
  const ahead = storiesAhead(pdir, slug, lng, true);
  if (!ahead.length) return [];
  const f = existingFeature(pdir, slug);
  const reqText = f.ok ? criteriaText(f.dir) : null;
  return ahead.map(({ s, blocks }) => ({ story: s.id, title: storyName(reqText, s),
    open: uniq(blocks.slice(0, s.last + 1).filter((b) => !b.done).map((b) => b.number)).length || 1, checkpoint: s.checkpoint }));
}
// The run's queue up to a roadmap feature (`run until <feature>`): the plan's queue and skipped, each feature at or before it in roadmap
// order → { queue, skipped, target } — or null: no active feature of the roadmap has that name.
function planUntil(pdir, lng, cwd, word) {
  const names = roadmap(pdir).features.map((f) => f.name);
  const at = typeof word === "string" ? names.indexOf(word) : -1;
  if (at === -1) return null;
  const plan = autopilotPlan(pdir, lng, cwd);
  const upTo = (f) => names.indexOf(f) <= at;
  return { queue: plan.queue.filter(upTo), skipped: plan.skipped.filter((s) => upTo(s.feature)), target: word };
}
// The checkpoints a push went past: moving FORWARD from the grant's section (`prev`) to the next task's, each section on the way
// — `prev` included, the next task's not — whose every task is ticked and a `**Checkpoint:**` closes → its text (≤
// CHECKPOINT_TEXT_MAX code points), in file order; [] when the push stays, goes back or passes none. A turn that ticks the tasks of
// several sections passes several. (Under `_Depends:_` a section passed, then gone back past, is named again the next time.)
function crossed(blocks, prev, at) {
  if (!Number.isSafeInteger(prev) || !at || !(at.section > prev)) return [];
  const bySection = new Map();
  for (const b of blocks) if (b.section >= prev && b.section < at.section) (bySection.get(b.section) || bySection.set(b.section, []).get(b.section)).push(b);
  const out = [];
  for (const [, sec] of [...bySection].sort((x, y) => x[0] - y[0])) {
    const cp = sec.find((b) => typeof b.checkpoint === "string" && b.checkpoint.trim());
    if (!cp || !sec.every((b) => b.done)) continue;
    out.push(cutPoints(cp.checkpoint.trim(), CHECKPOINT_TEXT_MAX));
  }
  return out;
}
// A push's reason with the checkpoints it passed named first (each its own sentence).
const pastCheckpoints = (lng, cps, reason) => (cps.length ? cps.map((t) => i18n.msg(lng).autopilotRun.checkpoint(t)).join(" ") + " " + reason : reason);

// ---------------------------------------------------------------------------
// The run's queue: who may run unattended, in what order (1.47)
// ---------------------------------------------------------------------------

// The checkout the run's commits land in (1.47 review 1, R1-RUN-01): the session's working folder's — a linked worktree reads its
// OWN HEAD (its .git file → its gitdir, gitRepoFacts) — when that folder lies in a checkout of the project's repository (the same
// common git dir, sessionSame: worktreeProject's own test); else the project folder (no cwd given, no repository, another one). The
// hooks map a linked worktree's .specs/ to the main checkout's (guards.js worktreeProject), so the project folder is not where a
// session in a worktree commits; the CLI's project folder need not be the working one either.
function sessionCheckout(pdir, cwd) {
  if (typeof cwd !== "string" || !cwd.trim()) return pdir;
  const here = gitDirsOf(cwd.trim()), there = gitDirsOf(pdir);
  return here && there && sessionSame(here.commonDir, there.commonDir) ? cwd.trim() : pdir;
}
// The facts a run reads once (at the grant, at each boundary): the roadmap's active features in its order (order, then name) and
// their dependencies, the branch HEAD names in the session's checkout (null: detached, a reftable repository, no repository — read
// as on no feature's branch: stated) and every active feature's recorded branch (create --branch).
function runContext(pdir, cwd) {
  const rm = roadmap(pdir);
  const facts = gitRepoFacts(sessionCheckout(pdir, cwd));
  const current = facts && facts.repo && typeof facts.current === "string" && facts.current ? facts.current : null;
  const branches = new Map();
  for (const f of rm.features) { const rec = featureBranchRecord(readState(pdir, f.name)); if (rec) branches.set(f.name, rec.name); }
  return { features: rm.features, deps: new Map(rm.features.map((f) => [f.name, Array.isArray(f.dependsOn) ? f.dependsOn : []])),
    current, branches, owned: new Set(branches.values()), met: new Map() };
}
// A dependency met: that feature is finished — statusNext's `finished`: its finish recorded and not stale, its execution signed off
// — or archived. Stricter than the roadmap's 100 % (its tasks ticked). Its MERGE is not read (the engine runs no git): a dependency
// finished and signed off on a branch never merged is met, and its dependent runs on a tree without its code — stated (1.47 review
// 1, R1-RUN-02). An unknown name is unmet.
function depMet(pdir, dep, ctx) {
  if (ctx.met.has(dep)) return ctx.met.get(dep);
  const row = statusLine(pdir, { feature: dep });
  const met = row && row.feature === dep ? !!row.next && row.next.step === "finished" : locateFeatures(pdir, dep).some((x) => x.archived);
  ctx.met.set(dep, met);
  return met;
}
// May this feature run unattended now? → null (yes), or why not: { code, detail, text } — code (English-stable): gone (no longer an
// active feature), step (its next step is no task work: the human's — fill, fix, approve, re-review, finish…), deps (a dependency
// not finished), other-branch (its commits would land on another feature's branch: a recorded branch that is not checked out, or
// HEAD on another feature's recorded branch); detail: the step code, the dependencies, the branch.
function notRunnable(pdir, slug, lng, ctx) {
  const S = i18n.msg(lng).autopilotRun.skip;
  const row = rowOf(pdir, slug, lng);
  if (!row.mine) return { code: "gone", detail: "", text: S.gone(slug) };
  if (!taskStep(row.next)) return { code: "step", detail: row.next ? String(row.next.step) : "", text: S.step(slug, row.label) };
  const unmet = (ctx.deps.get(slug) || []).filter((d) => !depMet(pdir, d, ctx));
  if (unmet.length) return { code: "deps", detail: unmet.join(", "), text: S.deps(slug, nameList(lng, unmet)) };
  const rec = ctx.branches.get(slug);
  if (rec ? rec !== ctx.current : ctx.current !== null && ctx.owned.has(ctx.current)) {
    return { code: "other-branch", detail: rec || ctx.current, text: rec ? S.branch(slug, rec, ctx.current || "—") : S.branchTaken(slug, ctx.current) };
  }
  return null;
}
// → { queue: [slug] (runnable, roadmap order), skipped: [{ feature, code, detail, text }] }. cwd: sessionCheckout's.
function autopilotPlan(pdir, lng, cwd) {
  const ctx = runContext(pdir, cwd);
  const queue = [], skipped = [];
  for (const f of ctx.features) {
    const why = notRunnable(pdir, f.name, lng, ctx);
    if (why) skipped.push({ feature: f.name, ...why });
    else queue.push(f.name);
  }
  return { queue, skipped };
}
const skipsText = (lng, skipped) => listOf(lng, skipped.map((s) => s.text), TASK_LIST_MAX, "; ");
// The feature's decisions.md entries now (spec_decide's records) → decisionLog's entries ([]: no such feature, no file).
function decisionEntries(pdir, slug) {
  const f = existingFeature(pdir, slug);
  if (!f.ok) return [];
  try { return decisionLog(readIfExists(path.join(f.dir, DECISIONS_FILE)) || ""); } catch { return []; }
}

// ---------------------------------------------------------------------------
// The grant
// ---------------------------------------------------------------------------

// → { ok: true, feature, tasks: [n…] (the covered ones), best (their ticked blocks now), lang, message (the user's), context (the
// model's) } — mode all adds { mode, section }; mode run adds { mode, section, was, queue, skipped: [{feature, code, detail}],
// decisions: {slug: n} } — or { ok: false, code: no-feature | not-tasks | away-guard | no-runnable, message, context }.
function autopilotGrant(projectDir, opts = {}) {
  const pdir = path.resolve(projectDir);
  const mode = MODES.includes(opts.mode) ? opts.mode : "section";
  const away = opts.away === true;
  if (mode === "run") return runGrant(pdir, away, watchdogOn(opts.watchdog), opts.cwd, opts.until);
  const f = existingFeature(pdir, opts.feature);
  if (!f.ok) { const A = i18n.msg(projectLang(pdir)).autopilot; return refusal(A, "no-feature", A.noFeature(f.slug || "")); } // a slug, never the raw word
  const lng = featureLang(pdir, f.slug), A = i18n.msg(lng).autopilot;
  const c = mode === "until" ? untilCover(pdir, f.slug, lng, opts.until) : coverOf(pdir, f.slug, lng, mode);
  if (!c.at) return refusal(A, "not-tasks", A.notTasks(f.slug, c.label));
  if (c.refused) return refusal(A, "until-" + c.refused, untilWhy(lng, f.slug, c));
  // away needs the approval guard on (1.46): refused only at off — at ask the approval hook raises the away turn's asks to deny (an ask
  // can be answered while nobody watches: a PermissionRequest hook, --permission-prompt-tool, an SDK host's callback). The one reader of
  // the level: approvalGuardLevel, the effective one.
  if (away && approvalGuardLevel(pdir) === "off") return refusal(A, "away-guard", A.awayGuard());
  const open = taskList(lng, c.open);
  const base = { ok: true, feature: f.slug, tasks: c.tasks, best: c.best, lang: lng };
  if (mode === "section") return { ...base, message: A.on(f.slug, open, away), context: A.onContext(f.slug, open, away) };
  const R = i18n.msg(lng).autopilotRun;
  if (mode === "until") {
    const count = c.open.length;
    return { ...base, mode, section: c.section, until: c.until, message: R.onUntil(f.slug, c.until, open, count, away),
      context: R.onUntilContext(f.slug, c.until, open, away) };
  }
  return { ...base, mode, section: c.section, message: R.onAll(f.slug, open, away), context: R.onAllContext(f.slug, open, away) };
}
// An `until` the feature can't take → its reason (untilCover's refused codes), in the feature's language.
function untilWhy(lng, slug, c) {
  const R = i18n.msg(lng).autopilotRun;
  if (c.refused === "not-story") return c.word ? R.untilNotStory(c.word) : R.untilBare();
  if (c.refused === "no-story") return R.untilNoStory(slug, c.word, c.stories.length ? nameList(lng, c.stories) : "");
  if (c.refused === "mixed") return R.untilMixed(slug, c.word, nameList(lng, c.later));
  if (c.refused === "duplicate") return R.untilDuplicate(slug, c.word, taskList(lng, c.dup));
  return R.untilPast(slug, c.word, c.label);
}
// The run's grant, in the project's language (a run spans features): the plan, its first feature's cover, the texts. until: a roadmap
// feature's name (1.60) — the run takes the runnable features at or before it in roadmap order, and stops after it.
function runGrant(pdir, away, watchdog, cwd, until) {
  const lng = projectLang(pdir), A = i18n.msg(lng).autopilot, R = i18n.msg(lng).autopilotRun;
  if (away && approvalGuardLevel(pdir) === "off") return refusal(A, "away-guard", A.awayGuard());
  const bounded = until !== undefined && until !== null;
  const plan = bounded ? planUntil(pdir, lng, cwd, until) : autopilotPlan(pdir, lng, cwd);
  if (!plan) return refusal(A, "until-no-feature", until ? R.untilNoFeature(wordBack(until)) : R.untilBare());
  const skipped = skipsText(lng, plan.skipped);
  if (!plan.queue.length) return refusal(A, "no-runnable", R.noRunnable(skipped || R.noFeatures()));
  const first = plan.queue[0];
  const c = coverOf(pdir, first, lng, "all"); // runnable: its next step is task work
  if (!c.at) return refusal(A, "not-tasks", A.notTasks(first, c.label));
  const queue = nameList(lng, plan.queue);
  const checks = projectChecks(pdir).checks.length > 0; // D5: the checks' sentence only when there are checks to run
  return { ok: true, mode: "run", feature: first, tasks: c.tasks, best: c.best, section: c.section, was: c.was, lang: lng, queue: plan.queue,
    skipped: plan.skipped.map(({ feature, code, detail }) => ({ feature, code, detail })),
    decisions: Object.fromEntries(plan.queue.map((s) => [s, decisionEntries(pdir, s).length])), ...(bounded ? { until: plan.target } : {}),
    message: R.onRun(plan.queue.length, queue, skipped, away, watchdog) + (bounded ? R.runUntilPart(plan.target, plan.queue.includes(plan.target)) : ""),
    context: R.onRunContext(queue, first, c.label, away, checks) + (bounded ? R.runUntilContext(plan.target, plan.queue.includes(plan.target)) : "") };
}

// ---------------------------------------------------------------------------
// One stop of a granted turn
// ---------------------------------------------------------------------------

// A run object as the hook's grant keeps it (hooks/autopilot-hook.js validGrant checks the same shape).
const validRun = (r) => !!r && typeof r === "object" && typeof r.id === "string" && r.id !== "" && Array.isArray(r.queue) && r.queue.length > 0 &&
  r.queue.every((s) => typeof s === "string" && s !== "") && isCount(r.i) && r.i < r.queue.length && isCount(r.noTick) &&
  Array.isArray(r.was) && r.was.every(isCount) && Array.isArray(r.ends) && r.ends.every((e) => Array.isArray(e) && e.length === 2 && e.every((s) => typeof s === "string")) &&
  (r.until === undefined || (typeof r.until === "string" && r.until !== "")); // 1.60: the roadmap feature it stops after

// → { push: true, code: "push" | "checkpoint" | "next", stops, best, reason, grant?, records? } or { push: false, code: done | stopped |
// stalled | gone (mode run: the run's end — done | no-progress | paused | prompt), message, records? }. grant: the fields the hook's
// grant takes over (mode all / run); records: the run's record lines to append (mode run).
function autopilotStep(projectDir, opts = {}) {
  const pdir = path.resolve(projectDir);
  if (opts.mode === "run" && validRun(opts.run)) return runStep(pdir, opts);
  const tasks = Array.isArray(opts.tasks) ? opts.tasks : [];
  const f = existingFeature(pdir, opts.feature);
  if (!f.ok) { const A = i18n.msg(projectLang(pdir)).autopilot; return { push: false, code: "gone", message: A.gone(f.slug || "") }; }
  const lng = featureLang(pdir, f.slug), A = i18n.msg(lng).autopilot;
  const { next, blocks, label } = rowOf(pdir, f.slug, lng);
  const covered = blocks.filter((b) => tasks.includes(b.number));
  if (!taskStep(next) || !tasks.includes(next.task)) {
    const allDone = tasks.length > 0 && tasks.every((n) => covered.some((b) => b.number === n && b.done));
    if (!allDone) return { push: false, code: "stopped", message: A.stopped(f.slug, label) };
    if (opts.mode === "until" && typeof opts.until === "string" && opts.until) {
      // 1.60: the story's stop reached — the checkpoint right after the last covered task named (none when the stop falls
      // mid-section: closingCheckpoint), for the user to look at
      const lastAt = blocks.reduce((m, b, i) => (tasks.includes(b.number) ? i : m), -1);
      return { push: false, code: "done", message: i18n.msg(lng).autopilotRun.doneUntil(f.slug, recText(opts.until, UNTIL_WORD_MAX),
        closingCheckpoint(blocks, lastAt) || "", label) };
    }
    return { push: false, code: "done", message: A.done(f.slug, taskList(lng, tasks), label) };
  }
  const best = Number.isSafeInteger(opts.best) ? opts.best : 0, done = covered.filter((b) => b.done).length;
  const stops = done > best ? 0 : (Number.isSafeInteger(opts.stops) ? opts.stops : 0) + 1;
  if (stops >= AUTOPILOT_STALL_STOPS) return { push: false, code: "stalled", message: A.stalled(f.slug, AUTOPILOT_STALL_STOPS, label) };
  const open = uniq(covered.filter((b) => !b.done).map((b) => b.number));
  const pushed = { push: true, code: "push", stops, best: Math.max(best, done),
    reason: A.push(f.slug, label, open.length ? taskList(lng, open) : "", stops ? A.stallNote(stops, AUTOPILOT_STALL_STOPS) : "") };
  if (opts.mode !== "all" && opts.mode !== "until") return pushed; // section (1.45): the grant's shape unchanged; until (1.60) pushes as all
  const at = blocks.find((b) => b.number === next.task);
  const cps = crossed(blocks, opts.section, at);
  return { ...pushed, ...(cps.length ? { code: "checkpoint", reason: pastCheckpoints(lng, cps, pushed.reason) } : {}), grant: { section: at.section } };
}

// A record line: its keys in RUN_KEYS' order, those alone (undefined left out) → the line's object, or null (no such event).
function runEntry(e) {
  const keys = e && typeof e === "object" && own(RUN_KEYS, e.ev) ? RUN_KEYS[e.ev] : null;
  if (!keys) return null;
  const o = {};
  for (const k of keys) if (e[k] !== undefined) o[k] = e[k];
  return o;
}
// The run's end message: why it ended, the features whose tasks are all ticked, those that wait for the user (and how), those not
// reached, and where its report is.
function runEndMessage(lng, why, ends, unreached) {
  const R = i18n.msg(lng).autopilotRun;
  const done = ends.filter((e) => e[1] === "done").map((e) => e[0]);
  const waiting = ends.filter((e) => e[1] !== "done").map((e) => (own(R.endWord, e[1]) ? R.endWord[e[1]](e[0]) : e[0]));
  return why + (done.length ? R.endTicked(nameList(lng, done)) : "") + (waiting.length ? R.endWaiting(nameList(lng, waiting)) : "") +
    (unreached.length ? R.endUnreached(nameList(lng, unreached)) : "") + R.reportHint();
}
// Mode run, one stop: the feature's own push (as mode all), or its end — the run's boundary.
function runStep(pdir, opts) {
  const lng = projectLang(pdir), A = i18n.msg(lng).autopilot, R = i18n.msg(lng).autopilotRun;
  const run = opts.run, slug = run.queue[run.i]; // the queue's, whatever the grant's feature says
  const tasks = Array.isArray(opts.tasks) ? opts.tasks : [];
  const row = rowOf(pdir, slug, lng);
  const covered = row.blocks.filter((b) => tasks.includes(b.number));
  const ticked = uniq(covered.filter((b) => b.done).map((b) => b.number)).filter((n) => !run.was.includes(n)).sort((a, b) => a - b);
  let code, line;
  if (opts.interrupted === true) code = "prompt";
  else if (typeof opts.paused === "string" && opts.paused) { code = "paused"; line = opts.paused; }
  else if (!row.mine) code = "gone";
  else if (!taskStep(row.next) || !tasks.includes(row.next.task)) {
    code = tasks.length > 0 && tasks.every((n) => covered.some((b) => b.number === n && b.done)) ? "done" : "stopped";
  } else {
    const best = Number.isSafeInteger(opts.best) ? opts.best : 0, done = covered.filter((b) => b.done).length;
    const stops = done > best ? 0 : (Number.isSafeInteger(opts.stops) ? opts.stops : 0) + 1;
    if (stops >= AUTOPILOT_STALL_STOPS) code = "stalled";
    else {
      const open = uniq(covered.filter((b) => !b.done).map((b) => b.number));
      const at = row.blocks.find((b) => b.number === row.next.task);
      const cps = crossed(row.blocks, opts.section, at);
      const reason = A.push(slug, row.label, open.length ? taskList(lng, open) : "", stops ? A.stallNote(stops, AUTOPILOT_STALL_STOPS) : "");
      return { push: true, code: cps.length ? "checkpoint" : "push", stops, best: Math.max(best, done), reason: pastCheckpoints(lng, cps, reason),
        grant: { section: at.section }, records: [] };
    }
  }
  // the feature's end — 1.61: each line stamped with when it was written (UTC), the run history's pace (runPace)
  const now = new Date().toISOString();
  const records = [runEntry({ ev: "feature-end", run: run.id, at: now, feature: slug, code, line, ticked, decisions: decisionEntries(pdir, slug).length })];
  const ends = [...run.ends, [slug, code]];
  const rest = run.queue.slice(run.i + 1);
  const end = (why, endCode, unreached) => ({ push: false, code: endCode, message: runEndMessage(lng, why, ends, unreached),
    records: [...records, runEntry({ ev: "end", run: run.id, at: now, code: endCode })] });
  if (code === "prompt") return { ...end("", "prompt", rest), message: R.offRun() };
  // a pause while an agent runs (or the payload can't tell): the run ends — the next feature's edits would void that agent's review
  if (code === "paused" && opts.agent !== false) return end(R.endPaused(slug, line), "paused", rest);
  // A feature whose every covered task was already ticked when the run took it (the grant's `was`: its next step was a verify) can
  // tick none: when its END is `done` (every covered task ticked and its next step no task work — a verify's last run moved it on,
  // or a step of the user's, a re-review) it breaks the row; any other end of it (stalled, stopped, paused, gone) counts like a
  // feature with no tick. Keyed on the grant's own fields and the end's code (1.47 review 1, R1-RUN-08; review 2, R2-RUNFIX-01: a
  // reset on every verify-only end let a queue of stalls never end; review 3, R3-RUN-01: the end, never a count of verified tasks).
  const verifyOnly = tasks.length > 0 && tasks.every((n) => run.was.includes(n));
  const noTick = ticked.length || (verifyOnly && code === "done") ? 0 : run.noTick + 1;
  if (noTick >= RUN_NO_TICK_MAX) return end(R.endNoProgress(noTick), "no-progress", rest);
  // the next feature of the snapshot still runnable — re-checked now, never one the snapshot doesn't hold
  const ctx = runContext(pdir, opts.cwd);
  const checks = code === "done" && projectChecks(pdir).checks.length > 0;
  // the checkpoints the feature went past since the last push — to its end (1.47 review 1, R1-RUN-06): crossed's own reading over
  // the sections THIS run ticked a task in (`ticked`, featureReport's rule) — a section ticked before the run took the feature (a
  // verify only) was passed before it: "summarized — not yet seen by the user" would be false (review 1's follow-up)
  const into = new Set(row.blocks.filter((b) => ticked.includes(b.number)).map((b) => b.section));
  const cps = crossed(row.blocks.filter((b) => into.has(b.section)), opts.section, { section: Infinity });
  for (let i = run.i + 1; i < run.queue.length; i++) {
    const nextSlug = run.queue[i];
    const why = notRunnable(pdir, nextSlug, lng, ctx);
    const c = why ? null : coverOf(pdir, nextSlug, lng, "all");
    if (!c || !c.at) {
      const w = why || { code: "step", detail: "", text: R.skip.step(nextSlug, c ? c.label : "—") };
      records.push(runEntry({ ev: "feature-end", run: run.id, at: now, feature: nextSlug, code: "skipped", why: { code: w.code, detail: w.detail }, ticked: [],
        decisions: decisionEntries(pdir, nextSlug).length }));
      ends.push([nextSlug, "skipped"]);
      continue;
    }
    const reason = R.next(slug, R.how[code], nextSlug) + (checks ? " " + R.checksFor(slug, nextSlug) : "") + " " + A.push(nextSlug, c.label, taskList(lng, c.open), "");
    return { push: true, code: "next", stops: 0, best: c.best, reason: pastCheckpoints(lng, cps, reason), records,
      grant: { feature: nextSlug, tasks: c.tasks, section: c.section, run: { ...run, i, noTick, was: c.was, ends } } };
  }
  // 1.60 review 1: a target the run never took (not runnable at the grant) is said so — never "stops after" it
  return end(run.until ? R.endDoneUntil(recText(run.until, UNTIL_WORD_MAX), run.queue.includes(run.until)) : R.endDone(), "done", []);
}

// The closing message's `Status: BLOCKED | NEEDS_CONTEXT` → the line holding it (≤ PAUSE_LINE_MAX), or null. Read on the raw tail OR
// on the gates' prose of it — a code span, a `>` quote and a comment-split token all pause: wrong only toward the human.
function autopilotPause(message) {
  const tail = String(message == null ? "" : message).slice(-STOP_MESSAGE_MAX);
  let text = tail, m = STATUS_NOT_DONE_RE.exec(tail);
  if (!m) { text = statusProse(tail); m = STATUS_NOT_DONE_RE.exec(text); }
  if (!m) return null;
  const from = text.lastIndexOf("\n", m.index) + 1, to = text.indexOf("\n", m.index);
  const line = text.slice(from, to === -1 ? text.length : to).trim();
  return cutPoints(line, PAUSE_LINE_MAX); // by code points (1.47 review 1, NOTICE-3)
}

// ---------------------------------------------------------------------------
// The last run's record (.specs/.execution/run.jsonl) and `dev-spec run plan | report`
// ---------------------------------------------------------------------------

const runLogFile = (pdir) => path.join(specsRoot(pdir), ".execution", RUN_LOG);
// Write the run's lines: opts.start → the file holds these alone (the last run's start truncates it), else they are appended —
// through the write gate (never through a link), in a folder that ignores itself (.execution/.gitignore). Best effort → true when
// written, false otherwise (no .specs/, a link, a full disk): the record is a report, the run never waits on it.
function autopilotRecord(projectDir, entries, opts = {}) {
  try {
    const pdir = path.resolve(projectDir);
    if (!isDirSafe(specsRoot(pdir))) return false;
    const text = (Array.isArray(entries) ? entries : []).map(runEntry).filter(Boolean).map((e) => JSON.stringify(e) + "\n").join("");
    if (!text) return false;
    const file = runLogFile(pdir);
    writeIfAbsent(path.join(path.dirname(file), ".gitignore"), "*\n");
    if (opts.start === true) { keepRun(pdir, file, entries); writeFileAtomic(file, text); }
    else specWrite(file, text, { append: true });
    return true;
  } catch {
    return false;
  }
}

// 1.61 The run history — .specs/.execution/runs.jsonl (the folder ignores itself): one summary line per earlier run, written when
// the next run starts (keepRun, before the start truncates run.jsonl), the last RUN_HISTORY_MAX kept. A summary is built from a
// record anyone can write, and read back the same way: every value checked (historyEntry), never evidence.
const runHistoryFile = (pdir) => path.join(specsRoot(pdir), ".execution", RUN_HISTORY);
// A UTC instant as the hooks and runStep write it (toISOString) — anything else is no time.
const isInstant = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(s) && !Number.isNaN(Date.parse(s));
// One summary, its keys in this order: { run, at, endAt, mode, away, until?, end, features: [{ feature, end, ticked (a count), at }] }
// — null when it names no run.
function historyEntry(e) {
  if (!e || typeof e !== "object" || typeof e.run !== "string" || !e.run.trim()) return null;
  const features = (Array.isArray(e.features) ? e.features : []).filter((f) => f && typeof f === "object" && typeof f.feature === "string" && f.feature)
    .slice(0, HISTORY_FEATURES_MAX).map((f) => ({ feature: recText(f.feature, 120), end: typeof f.end === "string" ? recText(f.end, 40) || null : null,
      ticked: isCount(f.ticked) ? f.ticked : 0, at: isInstant(f.at) ? f.at : null }));
  return { run: recText(e.run, 64), at: isInstant(e.at) ? e.at : null, endAt: isInstant(e.endAt) ? e.endAt : null, mode: recText(e.mode, 16) || "run",
    away: e.away === true, ...(typeof e.until === "string" && e.until ? { until: recText(e.until, 120) } : {}),
    end: typeof e.end === "string" ? recText(e.end, 40) || null : null, features };
}
// A record's last run (its latest start, and that run's lines) as a summary — runReport's reading of the lines: a feature's FIRST
// end counts (the queue's features end once) — or null (no start).
function runSummary(recs) {
  let s = -1;
  for (let k = recs.length - 1; k >= 0 && s === -1; k--) if (recs[k].ev === "start" && typeof recs[k].run === "string" && recs[k].run) s = k;
  if (s === -1) return null;
  const start = recs[s];
  const mine = recs.slice(s + 1).filter((e) => e.run === start.run);
  const seen = new Set(), features = [];
  for (const e of mine) {
    if (e.ev !== "feature-end" || typeof e.feature !== "string" || !e.feature || seen.has(e.feature)) continue;
    seen.add(e.feature);
    features.push({ feature: e.feature, end: e.code, ticked: Array.isArray(e.ticked) ? uniq(e.ticked.filter(isCount)).length : 0, at: e.at });
  }
  const last = mine.filter((e) => e.ev === "end" && typeof e.code === "string").pop();
  return historyEntry({ run: start.run, at: start.at, endAt: last ? last.at : null, mode: start.mode, away: start.away, until: start.until,
    end: last ? last.code : null, features });
}
// The history's summaries, oldest first (the lines that read as one).
const pastRuns = (pdir) => readLogTail(runHistoryFile(pdir), RUN_HISTORY_READ_MAX).records.map(historyEntry).filter(Boolean);
// At a start: the record's run (if another than the one starting) becomes the history's newest line — the file rewritten whole
// (writeFileAtomic, the write gate), the last RUN_HISTORY_MAX kept, a run already there replaced (one line per run). Best effort.
function keepRun(pdir, file, entries) {
  try {
    const prev = runSummary(readLogTail(file, RUN_LOG_READ_MAX).records);
    const next = (Array.isArray(entries) ? entries : []).find((e) => e && e.ev === "start");
    if (!prev || (next && next.run === prev.run)) return;
    const lines = [...pastRuns(pdir).filter((h) => h.run !== prev.run), prev].slice(-RUN_HISTORY_MAX);
    writeFileAtomic(runHistoryFile(pdir), lines.map((h) => JSON.stringify(h) + "\n").join(""));
  } catch { /* a report: the run never waits on it */ }
}
// Every run recorded here, oldest first: the history's, then the record's own (the last run — `last: true` —, unless the history
// already holds it).
function allRuns(pdir) {
  const past = pastRuns(pdir);
  const cur = runSummary(readLogTail(runLogFile(pdir), RUN_LOG_READ_MAX).records);
  return cur ? [...past.filter((h) => h.run !== cur.run), { ...cur, last: true }] : past;
}
// The recent pace: minutes per ticked task, for each feature end with a time and a tick — the time since the run's boundary
// before it (its start, or the end line before it: features run one after the other) over the tasks it ticked —, the median of the
// newest PACE_SAMPLES → { minutesPerTask (one decimal), samples } | null (none). A line with no time breaks the chain: the next
// one's span would hold two features' work.
function runPace(runs) {
  const samples = [];
  for (const h of runs) {
    let prev = h.at ? Date.parse(h.at) : NaN;
    for (const f of h.features) {
      const t = f.at ? Date.parse(f.at) : NaN;
      if (f.ticked > 0 && Number.isFinite(prev) && Number.isFinite(t) && t > prev) {
        const m = (t - prev) / 60000 / f.ticked;
        if (m <= PACE_TASK_MAX_MIN) samples.push(m);
      }
      prev = t;
    }
  }
  const last = samples.slice(-PACE_SAMPLES).sort((a, b) => a - b);
  if (!last.length) return null;
  const mid = last.length >> 1;
  const median = last.length % 2 ? last[mid] : (last[mid - 1] + last[mid]) / 2;
  return { minutesPerTask: Math.max(0.1, Math.round(median * 10) / 10), samples: last.length };
}
// `dev-spec run report --history` → { ok, lang, runs: [summary…] newest first (the last one `last: true`), pace: runPace's | null }.
function runHistory(projectDir) {
  const pdir = path.resolve(projectDir);
  const runs = allRuns(pdir);
  return { ok: true, lang: projectLang(pdir), runs: runs.slice(-RUN_HISTORY_MAX).reverse(), pace: runPace(runs) };
}
// `dev-spec run plan` → { ok, lang, queue: [{feature, next, stops: featureStops' (1.60)}], skipped: [{feature, code, detail, reason}],
// approvalGuard, checks: [name], guardian (dev-guardian's gate is one of them), line (what to type), watchdog (set in this environment:
// watchdogOn), launch: {powershell, posix} }. opts.cwd: the folder the user would launch Claude Code from (sessionCheckout).
// 1.60 opts.until — what to stop at, the grant's own readings: a story (US-3; of opts.feature, else of the one queued feature that has
// it) → until: { kind: "story", feature, story, open, checkpoint } and the line `/executeTask <feature> --autopilot until US-3`; else a
// roadmap feature → until: { kind: "feature", feature, queue, skipped } (the queue and skipped cut at it) and the line `--autopilot run
// until <feature>` — a feature named makes the word a story. A word it can't take → { ok: false, code, error, lang }: no-feature,
// until-ambiguous (several queued features have the story), until-no-story, until-not-story, until-past, until-no-feature, not-tasks
// (the feature named is no task work now).
function runPlan(projectDir, opts = {}) {
  const pdir = path.resolve(projectDir);
  const lng = projectLang(pdir);
  const R = i18n.msg(lng).autopilotRun;
  const level = approvalGuardLevel(pdir);
  const awayWord = level === "off" ? "" : " away";
  const bounded = opts.until !== undefined && opts.until !== null;
  const named = typeof opts.feature === "string" && opts.feature !== "";
  const fail = (code, error) => ({ ok: false, code, error, lang: lng });
  let plan = autopilotPlan(pdir, lng, opts.cwd), until = null, line = "/executeTask --autopilot run" + awayWord;
  if (bounded) {
    const word = String(opts.until);
    if (!word.trim()) return fail("until-not-story", R.untilBare()); // 1.60 review 1: an empty word names nothing — the hook's reading
    const asStory = named || (storyNumber(word) && !roadmap(pdir).features.some((f) => f.name === word));
    if (asStory) {
      // the feature: the one named, else the queued features that have the story — one of them, or say which
      let slug;
      if (named) {
        const f = existingFeature(pdir, opts.feature);
        if (!f.ok) return fail("no-feature", i18n.msg(lng).autopilot.noFeature(f.slug || ""));
        slug = f.slug;
      } else {
        const n = storyNumber(word);
        // the features where the story is still ahead (featureStops' rule — one whose story is behind it is no candidate)
        const having = plan.queue.filter((s) => storiesAhead(pdir, s, lng, false).some(({ s: st }) => st.n === n));
        if (having.length !== 1) return having.length ? fail("until-ambiguous", R.untilAmbiguous(storyId(n), nameList(lng, having))) : fail("until-no-story", R.untilNoQueued(storyId(n)));
        slug = having[0];
      }
      const c = untilCover(pdir, slug, lng, word); // the plan's texts: the project's language
      if (!c.at) return fail("not-tasks", i18n.msg(lng).autopilot.notTasks(slug, c.label));
      if (c.refused) return fail("until-" + c.refused, untilWhy(lng, slug, c));
      until = { kind: "story", feature: slug, story: c.until, open: c.open.length, checkpoint: c.checkpoint }; // open: the grant's count
      line = `/executeTask ${slug} --autopilot until ${c.until}` + awayWord;
    } else {
      const cut = planUntil(pdir, lng, opts.cwd, word);
      if (!cut) return fail("until-no-feature", R.untilNoFeature(wordBack(word)));
      plan = cut;
      until = { kind: "feature", feature: word, queue: cut.queue, taken: cut.queue.includes(word) };
      line = `/executeTask --autopilot run until ${word}` + awayWord;
    }
  }
  const { checks } = projectChecks(pdir);
  // 1.61 the estimate: the open tasks the run would take (a story's stop: its cover's; else each queued feature's open tasks) at the
  // recent pace (runPace over the history) → { tasks, minutesPerTask, minutes, samples } | null (no pace yet, or nothing to take)
  const pace = runPace(allRuns(pdir));
  const tasks = until && until.kind === "story" ? until.open
    : plan.queue.reduce((n, s) => { const c = coverOf(pdir, s, lng, "all"); return n + (c.at ? c.open.length : 0); }, 0);
  const estimate = pace && tasks > 0 ? { tasks, minutesPerTask: pace.minutesPerTask, minutes: Math.round(tasks * pace.minutesPerTask), samples: pace.samples } : null;
  return { ok: true, lang: lng, queue: plan.queue.map((s) => ({ feature: s, next: rowOf(pdir, s, lng).label, stops: featureStops(pdir, s, lng) })),
    skipped: plan.skipped.map((s) => ({ feature: s.feature, code: s.code, detail: s.detail, reason: s.text })), approvalGuard: level,
    checks: checks.map((c) => c.name), guardian: checks.some((c) => isGuardianCheck(c.name, c.command)), ...(until ? { until } : {}),
    line, estimate, watchdog: watchdogOn(opts.watchdog), launch: { ...WATCHDOG_LAUNCH } };
}
// A string of the record as the report shows it: no control character (a hand-written line never moves the terminal), cut by code
// points (cutPoints).
const recText = (s, max) => cutPoints(typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").trim() : "", max);
// `dev-spec run report` → { ok, found: false, lang } (no start line) | { ok, found: true, lang, run, at, away, queue, skipped, end: its
// code | null (none recorded), features: [{ feature, end: its code | null (not reached), line?, why?, ticked, checkpoints (the texts of
// the sections the run ticked into and that are all ticked now — passed without the user), decisions: [{id, title}] (decisions.md
// entries past the start's count), checks: [{name, status}] (suiteStatus now), next (its step now, null: no longer active) }] }. Every
// value read from the record is checked: the file is a report anyone can write, never evidence.
function runReport(projectDir) {
  const pdir = path.resolve(projectDir);
  const lng = projectLang(pdir);
  const recs = readLogTail(runLogFile(pdir), RUN_LOG_READ_MAX).records;
  let s = -1;
  for (let k = recs.length - 1; k >= 0 && s === -1; k--) if (recs[k].ev === "start" && typeof recs[k].run === "string" && recs[k].run) s = k;
  if (s === -1) return { ok: true, found: false, lang: lng };
  const start = recs[s];
  const mine = recs.slice(s + 1).filter((e) => e.run === start.run);
  const names = (Array.isArray(start.queue) ? start.queue : []).filter((x) => typeof x === "string" && x).map((x) => recText(x, 120));
  const queue = [...new Set(names)];
  const ends = new Map();
  for (const e of mine) if (e.ev === "feature-end" && typeof e.feature === "string" && queue.includes(e.feature) && !ends.has(e.feature)) ends.set(e.feature, e);
  const last = mine.filter((e) => e.ev === "end" && typeof e.code === "string").pop();
  const skipped = (Array.isArray(start.skipped) ? start.skipped : []).filter((x) => x && typeof x === "object" && typeof x.feature === "string")
    .map((x) => ({ feature: recText(x.feature, 120), code: recText(x.code, 40), detail: recText(x.detail, 200) }));
  return { ok: true, found: true, lang: lng, run: recText(start.run, 64), at: recText(start.at, 64), away: start.away === true, queue, skipped,
    ...(typeof start.until === "string" && start.until ? { until: recText(start.until, 120) } : {}), // 1.60: run until <feature>
    end: last ? recText(last.code, 40) : null, features: queue.map((slug) => featureReport(pdir, lng, slug, ends.get(slug) || null, start.decisions)) };
}
function featureReport(pdir, lng, slug, end, startDecisions) {
  const row = rowOf(pdir, slug, lng);
  const ticked = end && Array.isArray(end.ticked) ? uniq(end.ticked.filter(isCount)) : [];
  // the checkpoints passed unseen: a section the run ticked into, every task of it ticked now, closed by a checkpoint
  const checkpoints = [];
  for (const sec of uniq(row.blocks.filter((b) => ticked.includes(b.number)).map((b) => b.section))) {
    const blocks = row.blocks.filter((b) => b.section === sec);
    const cp = blocks.find((b) => typeof b.checkpoint === "string" && b.checkpoint.trim());
    if (cp && blocks.every((b) => b.done)) checkpoints.push(recText(cp.checkpoint, CHECKPOINT_TEXT_MAX));
  }
  const entries = decisionEntries(pdir, slug);
  const from = own(startDecisions, slug) && isCount(startDecisions[slug]) ? startDecisions[slug] : entries.length;
  const f = existingFeature(pdir, slug);
  let checks = [];
  if (f.ok) { try { checks = suiteStatus(pdir, readState(pdir, slug), f.dir).items.map((i) => ({ name: i.name, status: i.status })); } catch { checks = []; } }
  const out = { feature: slug, end: end ? recText(end.code, 40) || null : null };
  if (end && typeof end.line === "string" && end.line) out.line = recText(end.line, PAUSE_LINE_MAX);
  if (end && end.why && typeof end.why === "object") out.why = { code: recText(end.why.code, 40), detail: recText(end.why.detail, 200) };
  return { ...out, ticked, checkpoints, decisions: entries.slice(from).map((e) => ({ id: e.id, title: recText(e.title, 200) })), checks,
    next: row.mine ? row.label : null };
}

module.exports = { autopilotGrant, autopilotStep, autopilotPause, autopilotRecord, runPlan, runReport, runHistory, __link };
