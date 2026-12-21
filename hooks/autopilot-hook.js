#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the autopilot (1.45; zero-dependency): "don't stop to ask whether to continue", granted by the user's own typed
 * line `/executeTask <feature> --autopilot [away]` (or /dsx; the dev-spec-driven: prefix too) for ONE session, up to the next
 * `**Checkpoint:**` of that feature's tasks. Claude Code only (code.claude.com/docs/en/hooks); 2.1.163 or later for the push.
 * 1.47: `--autopilot all [away]` covers every task of the feature, across its checkpoints (each one summarized, never presented), and
 * `/executeTask --autopilot run [away]` (no feature) the roadmap's runnable features, one at a time, in a queue fixed at the grant —
 * the engine's (spec.autopilotGrant / autopilotStep). 1.60: `--autopilot until US-3` covers the feature's tasks up to that story's
 * checkpoint, and `run until <feature>` the roadmap's runnable features up to that one. A grant line holds only the command's flags,
 * task numbers, ONE feature, `--autopilot` and its mode words right after it (all · run · away · until <word>, each once): any other
 * word refuses the line. A run keeps its
 * last record in .specs/.execution/run.jsonl (spec.autopilotRecord — a report, never evidence). Every end a Stop answers (done,
 * stopped, stalled, paused, gone, a run's end) rings: a terminalSequence (OSC 9 + BEL) and the end notice, the end's text alone
 * (≤ NOTICE_MAX bytes) in hook-utils sessionFlagFile("autopilot-end", session_id) — a file any notifier may read, written BEFORE
 * the grant is removed (during the Stop one of the two is there at every instant: a reader that sees neither knows no end is
 * coming); any prompt of the session removes it first (the user is back: the notice is moot).
 *
 *   - UserPromptSubmit — `onPrompt`, asked by hooks/prompt-hook.js (the one UserPromptSubmit process): a grant line → the engine
 *     (spec.autopilotGrant) → the grant, a session file in the OS temp folder (hook-utils sessionFlagFile("autopilot", session_id) —
 *     never under .specs/, never committed, no other session sees it), tied to the turn's prompt_id; any other prompt ends it — but a
 *     `<task-notification>` of the granted turn itself (1.46: a background agent that finishes mid-turn reports with that turn's
 *     prompt_id) or of an agent the grant saw running, which carries it over to that turn.
 *   - Stop — `grantOf` / `stopAnswer`, asked by hooks/stop-hook.js once its evidence gate is silent and did not throw: the agent's
 *     `Status: BLOCKED | NEEDS_CONTEXT` line pauses it; an agent still running holds it (silent: its report starts the next turn);
 *     else the engine's step (spec.autopilotStep) pushes the turn on (additionalContext) or ends it with a systemMessage.
 *   - PreToolUse ^AskUserQuestion$ — this file as its own process (`decide`): with an away grant, the question is refused (the agent
 *     takes the reversible path and records it with spec_decide); anything else is silent.
 * Removes a human question, enforces nothing: it fails OPEN — any trouble is silence, the question reaches the human, and the push
 * never runs on its own trouble (a grant it can't write → no push). A payload of another prompt (the human moved on: a hook that
 * missed it, an older Claude Code) removes the grant: the end holds twice. Cheap without a grant: one sha1, ONE lstat, no mcp/lib
 * module — a prompt one sha1 and ONE unlink more, the end notice's (mcp/tests/10-guards-hooks-cost.js counts them).
 * Its grant is also read by hooks/approval-hook.js (`awayRaise`, 1.46), only to make the guard stricter: an away grant raises the
 * approval guard's ask to deny — read by the session alone, never removed there.
 */

const fs = require("fs");
const path = require("path");
const HU = require("./hook-utils.js");

const MAX_INPUT = 4 * 1024 * 1024; // characters of the PreToolUse payload read; a longer one is drained unread: silent
const GRANT_MAX = 64 * 1024; // a grant file past this size is none
// The grant line: /executeTask or /dsx STARTING the prompt — bare or dev-spec-driven:-prefixed —, then its first line's arguments.
const RE_GRANT_LINE = /^\s*\/(?:dev-spec-driven:)?(?:executeTask|dsx)(?=\s|$)([^\n]*)/;
const RE_NOTIFICATION = /^\s*<task-notification>/;

const engine = () => require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
const i18nMsg = (lang) => require(path.join(__dirname, "..", "mcp", "lib", "i18n.js")).msg(typeof lang === "string" ? lang : "en");
const texts = (lang) => i18nMsg(lang).autopilot;
const sessionOf = (p) => (typeof p.session_id === "string" && p.session_id.trim() ? p.session_id : null);
const grantFile = (sid) => HU.sessionFlagFile("autopilot", sid);
const grantTmpFile = (file) => file + "." + process.pid + ".tmp";
const idOf = (p) => (typeof p.prompt_id === "string" && p.prompt_id ? p.prompt_id : null);
// 1.47 the end notice (the contract a notifier reads: this name, the end's text alone, ≤ NOTICE_MAX bytes, written whole) and the bell
const noticeFile = (sid) => HU.sessionFlagFile("autopilot-end", sid);
const NOTICE_MAX = 1024; // bytes of the end notice
const BELL_MAX = 200; // characters of the terminal's notification (OSC 9)
const RE_CONTROL = /[\u0000-\u001f\u007f-\u009f]/g; // C0, DEL, C1: never in the bell or the notice
const MODES = ["all", "run", "away", "until"]; // the mode words, right after --autopilot, each once (until with its word: 1.60)
const SHOWN_WORDS = 8, SHOWN_WORD_MAX = 40; // the unread words a refusal names back

// The typed line → { feature, away, mode, all, until, untilBare, unread, twice }, or null: the whole word --autopilot among its arguments,
// the contiguous mode words right after it (all · run · away · until <word> — `run` implies every task; 1.60: `until` takes the NEXT
// word, whatever it is, as what to stop at — a story of the feature, or with run a roadmap feature; the mode: run, until, all, or
// section without any), the feature the first argument that is no --flag, no number and no mode word ("" when none: refused); until —
// the word after `until` (null: none given); untilBare — `until` with no word after it, or a --flag there; unread — every other word (a
// grant line holds nothing else: a question that quotes the flag grants nothing); twice — a mode word given twice, or null. A feature
// named all, run, away or until is typed before the flag.
function grantLine(prompt) {
  const m = RE_GRANT_LINE.exec(typeof prompt === "string" ? prompt : "");
  if (!m) return null;
  const words = m[1].split(/\s+/).filter(Boolean);
  const at = words.indexOf("--autopilot");
  if (at === -1) return null;
  let k = at + 1, until = null, untilBare = false;
  const modes = [], taken = new Set(); // taken: the positions the modes and until's word hold
  while (k < words.length && MODES.includes(words[k])) {
    modes.push(words[k]);
    taken.add(k);
    if (words[k] === "until") {
      const w = words[k + 1];
      if (w === undefined || w.startsWith("--")) untilBare = true;
      else { if (until === null) until = w; taken.add(k + 1); k++; }
    }
    k++;
  }
  const rest = words.filter((w, i) => (i < at || !taken.has(i)) && i !== at && !w.startsWith("--") && !/^\d+$/.test(w));
  return { feature: rest[0] || "", away: modes.includes("away"), mode: modes.includes("run") ? "run" : modes.includes("until") ? "until" : modes.includes("all") ? "all" : "section",
    all: modes.includes("all"), until, untilBare, unread: rest.slice(1), twice: modes.find((w, i) => modes.indexOf(w) !== i) || null };
}

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
const isText = (s) => typeof s === "string" && s !== "";
// A run's state in the grant (1.47): its id (the grant's time), the queue fixed at the grant, the feature it is on (i), the features
// in a row that ended with no task ticked, the tasks of the current one ticked when it was taken (was), and each feature's end so far.
const validRun = (r) => !!r && typeof r === "object" && !Array.isArray(r) && isText(r.id) && Array.isArray(r.queue) && r.queue.length > 0 &&
  r.queue.every(isText) && isCount(r.i) && r.i < r.queue.length && isCount(r.noTick) && Array.isArray(r.was) && r.was.every(isCount) &&
  Array.isArray(r.ends) && r.ends.every((e) => Array.isArray(e) && e.length === 2 && e.every((s) => typeof s === "string")) &&
  (r.until === undefined || isText(r.until)); // 1.60: the roadmap feature a `run until` stops after
function validGrant(g) {
  return !!g && typeof g === "object" && !Array.isArray(g) && g.v === 1 && [g.project, g.feature, g.prompt].every((s) => typeof s === "string" && s !== "") &&
    Array.isArray(g.tasks) && g.tasks.length > 0 && g.tasks.every(isCount) && Array.isArray(g.bg) && g.bg.every((s) => typeof s === "string") &&
    isCount(g.best) && isCount(g.stops) && (g.last === null || g.last === "push" || g.last === "gate") && typeof g.away === "boolean" &&
    // 1.47: no mode = a section (a 1.45 / 1.46 grant reads unchanged); all and run keep the section the last push was in; run, its run;
    // 1.60: until keeps it too, and the story it stops at (US-n)
    (g.mode === undefined || g.mode === "section" || g.mode === "all" || g.mode === "run" || g.mode === "until") && (g.section === undefined || isCount(g.section)) &&
    (g.subagents === undefined || typeof g.subagents === "boolean") && (g.mode === "run" ? validRun(g.run) : g.run === undefined) &&
    (g.mode === "until" ? isText(g.until) : g.until === undefined);
}
// The session's grant as its file holds it → the grant, or null: ONE lstat (no file — the path every prompt takes), then this account's
// (POSIX) no larger than GRANT_MAX, read by the probe's regular-file reader (a link, a folder, a FIFO: none, never opened), of the shape above.
function readGrant(file) {
  let st;
  try { st = fs.lstatSync(file); } catch { return null; }
  if (st.size > GRANT_MAX || (typeof process.getuid === "function" && st.uid !== process.getuid())) return null;
  let g;
  try { g = HU.probe().readRegularJson(file); } catch { return null; }
  return validGrant(g) ? g : null;
}
// Written whole or not at all — an exclusive temp twin renamed over the grant → true, or false (nothing written).
function writeGrant(file, g) {
  const tmp = grantTmpFile(file);
  try {
    fs.writeFileSync(tmp, JSON.stringify(g), { flag: "wx", mode: 0o600 });
    fs.renameSync(tmp, file);
    return true;
  } catch {
    try { fs.unlinkSync(tmp); } catch { /* none, or not ours to remove */ }
    return false;
  }
}
const removeGrant = (file) => { try { fs.unlinkSync(file); } catch { /* gone already, or no file of ours */ } };

// 1.47 (D0) — a scheduled prompt never grants. Claude Code fires a session's scheduled task (CronCreate, ScheduleWakeup, /loop) as a
// UserPromptSubmit with no origin field, its text the tool's (measured) or one the harness composes (a /loop tick, a self-paced
// wakeup) — so the rule keys on the SESSION, never on the text: while a scheduled task is pending, every grant line is refused. The
// record is presence alone, sessionFlagFile("autopilot-sched", session_id), made and removed by the Stop hook from its payload's
// session_crons: a fire waits for the turn's end, and that turn ends with the Stop that lists the task. hooks/schedule-hook.js denies
// a schedule holding a grant line at its creation.
const schedFile = (sid) => HU.sessionFlagFile("autopilot-sched", sid);
const schedTexts = (lang) => require(path.join(__dirname, "..", "mcp", "lib", "i18n.js")).msg(lang).autopilotSchedule;
// Stop (hooks/stop-hook.js, its own try; any project or none): session_crons non-empty → the flag made by an exclusive create with no
// content (anything already at the path — a file, a link, a folder — is presence too, never written through); empty → removed (a link
// itself, never its target; a folder stays: refused until it is removed); not an array (an older Claude Code, the task registry out
// of reach) → left as it was.
function noteSchedules(p) {
  const sid = sessionOf(p);
  if (!sid || !Array.isArray(p.session_crons)) return;
  const file = schedFile(sid);
  if (!p.session_crons.length) return removeGrant(file);
  try { fs.closeSync(fs.openSync(file, "wx", 0o600)); } catch { /* there already (presence), or the temp folder unwritable — no grant can be written there either */ }
}
// A grant line: is a scheduled task pending in this session? ONE lstat — any entry at the path is presence; only ENOENT is none, any
// other error refuses (the safe side).
function scheduledPending(p) {
  try { fs.lstatSync(schedFile(sessionOf(p))); return true; } catch (e) { return !e || e.code !== "ENOENT"; }
}
// The refusal while one is pending, to the user and the model, in the project's raw language (hook-utils rawLangOf: no engine load).
function scheduledRefusal(p) {
  const lang = HU.rawLangOf(typeof p.cwd === "string" ? p.cwd : null);
  return refusal(texts(lang), schedTexts(lang).scheduled());
}
// 1.47 the end's bell: the text without a control character (C0, DEL, C1 — a hand-written feature name never moves the terminal).
const cleanText = (s) => String(s).replace(RE_CONTROL, "").trim();
// The text cut to `max` UTF-8 bytes, at a character's edge ("…" in the last three bytes when cut).
function cutBytes(s, max) {
  if (Buffer.byteLength(s) <= max) return s;
  let out = "", n = 0;
  for (const ch of s) {
    const b = Buffer.byteLength(ch);
    if (n + b > max - 3) break;
    out += ch;
    n += b;
  }
  return out + "…";
}
// The end notice, written whole (an exclusive twin renamed over it), the account's alone; best effort — a notice not written is a
// bell not rung, never an end not made.
function writeNotice(sid, text) {
  const file = noticeFile(sid), tmp = grantTmpFile(file);
  try {
    fs.writeFileSync(tmp, cutBytes(text, NOTICE_MAX), { flag: "wx", mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch {
    try { fs.unlinkSync(tmp); } catch { /* none, or not ours to remove */ }
  }
}
const removeNotice = (sid) => { try { fs.unlinkSync(noticeFile(sid)); } catch { /* none */ } };
// An end the Stop hook answers → { systemMessage, terminalSequence }: the user's message, the terminal's notification (OSC 9 — ESC ]9;
// text BEL — ≤ BELL_MAX characters; the BEL alone where OSC 9 is not read), and the end notice.
function ended(sid, text) {
  const clean = cleanText(text);
  writeNotice(sid, clean);
  const chars = [...clean];
  const bell = chars.length > BELL_MAX ? chars.slice(0, BELL_MAX - 1).join("") + "…" : clean;
  return { systemMessage: text, terminalSequence: String.fromCharCode(27) + "]9;" + bell + String.fromCharCode(7) };
}

// Does an agent run in the background? — the property, never a list of types: an entry of type "subagent" or naming an agent_type.
// A background shell (a dev server, a watcher, a monitor) never holds: it may never end. hooks/stop-hook.js asks it too (the refresh
// waits while an agent runs: a tracked ROADMAP.md rewritten under a running review voids it).
function agentRuns(p) {
  return Array.isArray(p.background_tasks) && p.background_tasks.some((e) => !!e && typeof e === "object" &&
    (e.type === "subagent" || (typeof e.agent_type === "string" && e.agent_type.trim() !== "")));
}

// The user's or the model's refusal of a grant line — both see it.
const refusal = (A, why) => ({ systemMessage: A.refused(why, false), additionalContext: A.refused(why, true) });
// 1.47 the line's own grammar, in the project's language → its refusal, or null: a mode twice, a word the grant does not read (named
// back: the first SHOWN_WORDS, each ≤ SHOWN_WORD_MAX characters, no control character), a feature named with `run`.
function grammarRefusal(spec, pdir, line) {
  const lang = spec.projectLang(pdir), A = texts(lang), R = i18nMsg(lang).autopilotRun;
  if (line.twice) return refusal(A, R.modeTwice(line.twice));
  if (line.unread.length) {
    const shown = line.unread.slice(0, SHOWN_WORDS).map((w) => { const c = [...cleanText(w)]; return c.length > SHOWN_WORD_MAX ? c.slice(0, SHOWN_WORD_MAX - 1).join("") + "…" : c.join(""); });
    return refusal(A, R.unread(shown.join(" ") + (line.unread.length > SHOWN_WORDS ? " …" : "")));
  }
  if (line.mode === "run" && line.feature) return refusal(A, R.runNamed());
  // 1.60: until with no word to stop at, or with all (every task) — one or the other
  if (line.untilBare) return refusal(A, R.untilBare());
  if (line.all && line.until !== null) return refusal(A, R.untilAll());
  return null;
}
// A grant line: the old grant ends first, whatever follows; then the project, the line's grammar, the turn's prompt_id, the engine's
// yes, the file; a run's start record last (best effort: a report).
function grant(p, file, line) {
  removeGrant(file);
  if (scheduledPending(p)) return scheduledRefusal(p); // 1.47 (D0): a session with a scheduled task pending grants nothing
  const cwd = typeof p.cwd === "string" && p.cwd.trim() ? p.cwd : null;
  const anchors = HU.probe().sessionAnchors();
  const projects = HU.probe().sessionProjects({ cwd, anchors }); // the Stop hook's resolution: the raw pre-check, then the engine's pick
  if (!projects.length) return refusal(texts("en"), texts("en").noProject());
  const spec = engine();
  const s = spec.sessionProject({ cwd, anchors });
  const pdir = s ? s.project : projects[0];
  const bad = grammarRefusal(spec, pdir, line);
  if (bad) return bad;
  const prompt = idOf(p);
  if (!prompt) { const A = texts(spec.projectLang(pdir)); return refusal(A, A.noPromptId()); }
  // the watchdog's raw value (the engine's watchdogOn reads it, Claude Code's way) and the session's folder: a run's branch rule reads
  // ITS checkout, never the project folder a linked worktree was mapped to (1.47 review 1, NOTICE-1, R1-RUN-01)
  const r = spec.autopilotGrant(pdir, { feature: line.feature, away: line.away, mode: line.mode, ...(line.until !== null ? { until: line.until } : {}),
    watchdog: process.env.CLAUDE_CODE_RETRY_WATCHDOG, cwd });
  if (!r.ok) return { systemMessage: r.message, additionalContext: r.context };
  const g = { v: 1, project: pdir, feature: r.feature, away: line.away, tasks: r.tasks, prompt, bg: [], best: r.best, stops: 0, last: null, lang: r.lang, at: new Date().toISOString() };
  if (r.mode === "all" || r.mode === "run" || r.mode === "until") Object.assign(g, { mode: r.mode, section: r.section });
  if (r.mode === "until") g.until = r.until; // 1.60: the story it stops at (US-n), the engine's reading of the typed word
  // subagents: the grant's record of the run's mode (the run's context tells Claude to work through subagents) — informational, read by
  // nothing (1.47 review 1, R1-RUN-04)
  if (r.mode === "run") Object.assign(g, { subagents: true, run: { id: g.at, queue: r.queue, i: 0, noTick: 0, was: r.was, ends: [], ...(r.until ? { until: r.until } : {}) } });
  if (!writeGrant(file, g)) { const A = texts(r.lang); return refusal(A, A.noWrite()); }
  if (r.mode === "run") {
    const session = require("crypto").createHash("sha256").update(String(sessionOf(p))).digest("hex").slice(0, 16);
    spec.autopilotRecord(pdir, [{ ev: "start", run: g.at, at: g.at, session, mode: "run", away: line.away, lang: r.lang, queue: r.queue, skipped: r.skipped, decisions: r.decisions,
      ...(r.until ? { until: r.until } : {}) }], { start: true });
  }
  return { systemMessage: r.message, additionalContext: r.context };
}
// A <task-notification> that is a report, not the human: one of the granted turn itself (1.46, measured on Claude Code 2.1.335: a
// background agent that finishes while the turn runs reports MID-TURN through UserPromptSubmit with that turn's own prompt_id), or one
// of an agent the grant recorded running (its FIRST <task-id>), which starts a new turn. Keyed on two inputs: the text's start and the
// prompt_id — a human's message mid-turn carries the same prompt_id but no notification, and still ends it.
function carriedOver(prompt, g, pid) {
  if (!RE_NOTIFICATION.test(prompt)) return false;
  if (pid === g.prompt) return true;
  const a = prompt.indexOf("<task-id>");
  const b = a === -1 ? -1 : prompt.indexOf("</task-id>", a);
  return b !== -1 && g.bg.includes(prompt.slice(a + "<task-id>".length, b).trim());
}
// UserPromptSubmit (hooks/prompt-hook.js) → { systemMessage?, additionalContext? } or null. Never a block.
function onPrompt(p) {
  const sid = sessionOf(p);
  if (!sid) return null;
  // 1.47 any prompt of the session makes its last end notice moot: removed FIRST — one unlink — before anything of this prompt could
  // write a new one (that one stays)
  removeNotice(sid);
  const file = grantFile(sid);
  const prompt = typeof p.prompt === "string" ? p.prompt : "";
  const line = grantLine(prompt);
  if (line) return grant(p, file, line);
  const g = readGrant(file);
  if (!g) return null;
  if (carriedOver(prompt, g, idOf(p))) {
    // a new turn: its prompt_id written (unwritten: the old one, so this turn's Stop ends it); the granted turn's own report writes
    // nothing — the grant already holds that prompt_id
    if (idOf(p) && idOf(p) !== g.prompt) writeGrant(file, { ...g, prompt: idOf(p) });
    return null;
  }
  removeGrant(file);
  const A = texts(g.lang);
  if (g.mode === "run") {
    // 1.47 a run's end at the message: its feature's line and the end (`prompt`), best effort — the grant is gone already
    try { const spec = engine(); spec.autopilotRecord(g.project, spec.autopilotStep(g.project, { ...stepOf(g), interrupted: true }).records); } catch { /* a report */ }
    return { systemMessage: i18nMsg(g.lang).autopilotRun.offRun(), additionalContext: A.offContext() };
  }
  return { systemMessage: A.off(), additionalContext: A.offContext() };
}

// The grant behind a Stop / PreToolUse payload → the grant, or null. Held to the turn it was granted or carried over to: a payload of
// another prompt_id removes it.
function grantOf(p) {
  const sid = sessionOf(p);
  if (!sid) return null;
  const file = grantFile(sid);
  const g = readGrant(file);
  if (!g) return null;
  if (idOf(p) !== g.prompt) { removeGrant(file); return null; }
  return g;
}
// The approval hook's reading (1.46): is an away grant on in this SESSION? → true / false. Not grantOf: the raise only ever makes the
// guard stricter, so it errs toward the grant — no prompt_id compare (a background agent keeps its launch turn's prompt_id after a
// carry-over; a human prompt a hook missed raises one turn more) and it never removes the grant (the enforcing hook writes nothing).
// ONE lstat without a grant.
function awayRaise(p) {
  const sid = sessionOf(p);
  if (!sid) return false;
  const g = readGrant(grantFile(sid));
  return !!g && g.away === true;
}
// The evidence gate sent this stop back under a grant: recorded FIRST (`last: "gate"` — the gate's next stop of this turn is then
// silent, its "never twice in a row"), → true; not recorded → false: the Stop hook keeps the shipped reading (the block stands unless
// the payload's stop_hook_active is true — never quieter than without a grant).
const noteGate = (p, g) => writeGrant(grantFile(sessionOf(p)), { ...g, last: "gate" });
// The engine's step arguments of a grant (mode, section and run: 1.47; until: 1.60; absent in a section grant).
const stepOf = (g) => ({ feature: g.feature, tasks: g.tasks, best: g.best, stops: g.stops, mode: g.mode, section: g.section, run: g.run, until: g.until });
// Stop, the gate silent (hooks/stop-hook.js) → the push { hookSpecificOutput: { additionalContext } }, the end { systemMessage,
// terminalSequence }, or null. In order: the pause (whatever runs in the background — the agent's question is never pushed over; in a
// run (1.47) the engine's: that feature waits and the run goes on, but never while an agent runs or the payload can't tell — that ends
// the run), what runs (the payload can't tell → null; an agent → null, its id recorded for the carry-over), the engine's step, the push
// written BEFORE it is sent, the run's record lines after.
function stopAnswer(p, g) {
  const sid = sessionOf(p), file = grantFile(sid);
  if (typeof p.last_assistant_message !== "string") return null; // can't read the closing message: no push
  const spec = engine();
  const line = spec.autopilotPause(p.last_assistant_message);
  const run = g.mode === "run";
  // every end: the notice written BEFORE the grant is removed — during the Stop one of the two files is there at every instant, so a
  // reader that sees neither knows no end is coming
  if (line && !run) { const out = ended(sid, texts(g.lang).paused(g.feature, line)); removeGrant(file); return out; }
  const known = Array.isArray(p.background_tasks);
  if (!line && !known) return null;
  const bg = known ? p.background_tasks.map((e) => (e && typeof e === "object" && typeof e.id === "string" ? e.id : null)).filter(Boolean) : g.bg;
  if (!line && agentRuns(p)) { writeGrant(file, { ...g, bg }); return null; }
  const r = spec.autopilotStep(g.project, { ...stepOf(g), cwd: p.cwd, ...(line ? { paused: line, agent: !known || agentRuns(p) } : {}) });
  const records = Array.isArray(r.records) ? r.records : [];
  if (!r.push) {
    const out = ended(sid, r.message); // the notice first, then the grant removed (above)
    removeGrant(file);
    if (records.length) spec.autopilotRecord(g.project, records);
    return out;
  }
  const next = { ...g, ...(r.grant || {}), bg, stops: r.stops, best: r.best, last: "push" };
  if (!writeGrant(file, next)) return null; // the counter not written: no push
  if (records.length) spec.autopilotRecord(g.project, records);
  return { hookSpecificOutput: { hookEventName: "Stop", additionalContext: r.reason } };
}

// PreToolUse ^AskUserQuestion$ (this file's process) → the away grant's deny, or null.
function decide(raw) {
  const p = HU.payloadOf(raw);
  if (!p || HU.eventOf(p) !== "PreToolUse" || (p.tool_name || p.toolName) !== "AskUserQuestion") return null;
  const g = grantOf(p);
  if (!g || g.away !== true) return null;
  return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: texts(g.lang).awayDeny() } };
}

module.exports = { onPrompt, decide, grantOf, awayRaise, stopAnswer, noteGate, agentRuns, grantLine, grantTmpFile, noteSchedules };
// As a process (hooks/hooks.json): the payload from stdin (past MAX_INPUT: "" — silent), decide run once; any unexpected error is a
// silent no-op (never a block, never a deny).
if (require.main === module) HU.runHook(decide, { maxInput: MAX_INPUT });
