#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the autopilot (1.45; zero-dependency): "don't stop to ask whether to continue", granted by the user's own typed
 * line `/executeTask <feature> --autopilot [away]` (or /dsx; the dev-spec-driven: prefix too) for ONE session, up to the next
 * `**Checkpoint:**` of that feature's tasks. Claude Code only (code.claude.com/docs/en/hooks); 2.1.163 or later for the push.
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
 * module (mcp/tests/10-guards-hooks-cost.js counts them).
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
const texts = (lang) => require(path.join(__dirname, "..", "mcp", "lib", "i18n.js")).msg(typeof lang === "string" ? lang : "en").autopilot;
const sessionOf = (p) => (typeof p.session_id === "string" && p.session_id.trim() ? p.session_id : null);
const grantFile = (sid) => HU.sessionFlagFile("autopilot", sid);
const grantTmpFile = (file) => file + "." + process.pid + ".tmp";
const idOf = (p) => (typeof p.prompt_id === "string" && p.prompt_id ? p.prompt_id : null);

// The typed line → { feature, away }, or null: the whole word --autopilot among its arguments, `away` right after it, the feature the
// first argument that is no --flag and no number ("" when none: refused).
function grantLine(prompt) {
  const m = RE_GRANT_LINE.exec(typeof prompt === "string" ? prompt : "");
  if (!m) return null;
  const words = m[1].split(/\s+/).filter(Boolean);
  const at = words.indexOf("--autopilot");
  if (at === -1) return null;
  const away = words[at + 1] === "away";
  const feature = words.find((w, i) => !(away && i === at + 1) && !w.startsWith("--") && !/^\d+$/.test(w)) || "";
  return { feature, away };
}

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
function validGrant(g) {
  return !!g && typeof g === "object" && !Array.isArray(g) && g.v === 1 && [g.project, g.feature, g.prompt].every((s) => typeof s === "string" && s !== "") &&
    Array.isArray(g.tasks) && g.tasks.length > 0 && g.tasks.every(isCount) && Array.isArray(g.bg) && g.bg.every((s) => typeof s === "string") &&
    isCount(g.best) && isCount(g.stops) && (g.last === null || g.last === "push" || g.last === "gate") && typeof g.away === "boolean";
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

// Does an agent run in the background? — the property, never a list of types: an entry of type "subagent" or naming an agent_type.
// A background shell (a dev server, a watcher, a monitor) never holds: it may never end. hooks/stop-hook.js asks it too (the refresh
// waits while an agent runs: a tracked ROADMAP.md rewritten under a running review voids it).
function agentRuns(p) {
  return Array.isArray(p.background_tasks) && p.background_tasks.some((e) => !!e && typeof e === "object" &&
    (e.type === "subagent" || (typeof e.agent_type === "string" && e.agent_type.trim() !== "")));
}

// The user's or the model's refusal of a grant line — both see it.
const refusal = (A, why) => ({ systemMessage: A.refused(why, false), additionalContext: A.refused(why, true) });
// A grant line: the old grant ends first, whatever follows; then the project, the turn's prompt_id, the engine's yes, the file.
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
  const prompt = idOf(p);
  if (!prompt) { const A = texts(spec.projectLang(pdir)); return refusal(A, A.noPromptId()); }
  const r = spec.autopilotGrant(pdir, { feature: line.feature, away: line.away });
  if (!r.ok) return { systemMessage: r.message, additionalContext: r.context };
  const g = { v: 1, project: pdir, feature: r.feature, away: line.away, tasks: r.tasks, prompt, bg: [], best: r.best, stops: 0, last: null, lang: r.lang, at: new Date().toISOString() };
  if (!writeGrant(file, g)) { const A = texts(r.lang); return refusal(A, A.noWrite()); }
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
// Stop, the gate silent (hooks/stop-hook.js) → the push { hookSpecificOutput: { additionalContext } }, the end { systemMessage }, or null.
// In order: the pause (whatever runs in the background — the agent's question is never pushed over), what runs (the payload can't
// tell → null; an agent → null, its id recorded for the carry-over), the engine's step, the push written BEFORE it is sent.
function stopAnswer(p, g) {
  const file = grantFile(sessionOf(p));
  if (typeof p.last_assistant_message !== "string") return null; // can't read the closing message: no push
  const spec = engine();
  const line = spec.autopilotPause(p.last_assistant_message);
  if (line) { removeGrant(file); return { systemMessage: texts(g.lang).paused(g.feature, line) }; }
  if (!Array.isArray(p.background_tasks)) return null;
  const bg = p.background_tasks.map((e) => (e && typeof e === "object" && typeof e.id === "string" ? e.id : null)).filter(Boolean);
  if (agentRuns(p)) { writeGrant(file, { ...g, bg }); return null; }
  const r = spec.autopilotStep(g.project, { feature: g.feature, tasks: g.tasks, best: g.best, stops: g.stops });
  if (!r.push) { removeGrant(file); return { systemMessage: r.message }; }
  if (!writeGrant(file, { ...g, bg, stops: r.stops, best: r.best, last: "push" })) return null; // the counter not written: no push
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
