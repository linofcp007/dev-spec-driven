"use strict";

/**
 * dev-spec-driven engine — the autopilot (1.45, the lazy tier): what hooks/autopilot-hook.js asks the engine. Hook-only facade
 * functions (mcp/lib/spec.js), as approvalGuardDecision is: no tool, no CLI command, no write (the hook keeps the session's grant in
 * the OS temp folder, never under .specs/).
 *
 *   - autopilotGrant(projectDir, {feature, away}) — may the user's typed `/executeTask <feature> --autopilot [away]` be granted: the
 *     feature exists, its next step is task work (implement a task, or verify one), and away mode has the approval guard on (ask or
 *     deny, 1.46: at ask the approval hook raises the away turn's asks to deny — hooks/autopilot-hook.js awayRaise). The grant covers
 *     ONE section: the tasks up to the next `**Checkpoint:**` line (tasks.js `section`).
 *   - autopilotStep(projectDir, {feature, tasks, best, stops}) — one stop of a granted turn: push it on while the next step is a covered
 *     task, else end (done · stopped · gone) — and end it too after AUTOPILOT_STALL_STOPS stops in a row with no covered task ticked
 *     past the most ever ticked (`best`: an untick and the same re-tick is no progress).
 *   - autopilotPause(message) — the agent's `Status: BLOCKED` / `Status: NEEDS_CONTEXT` line, or null.
 * The step is the status line's own reading (statusLine {feature}: that feature's row and the task blocks its step was read from) —
 * called, never copied. The pause reads the evidence gates' status token MORE broadly than they do — a union of the regex on the raw
 * tail and on the gates' prose (statusProse: a token only a removed comment joins) — and never through their predicate: a broader
 * reading pauses toward the human here, where it would only make the implementer's gate quieter there.
 */

const path = require("path");
const i18n = require("../i18n.js");
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let existingFeature, featureLang, projectLang, statusLine, approvalGuardLevel, statusProse, STATUS_NOT_DONE_RE, STOP_MESSAGE_MAX;
function __link(E) { ({ existingFeature, featureLang, projectLang, statusLine, approvalGuardLevel, statusProse, STATUS_NOT_DONE_RE, STOP_MESSAGE_MAX } = E); }

const AUTOPILOT_STALL_STOPS = 3; // stops in a row without a covered task ticked → the end (Claude Code's own cap, 8, resets on every tool call)
const PAUSE_LINE_MAX = 300; // characters of the agent's Status line the user is shown
const TASK_LIST_MAX = 8; // task numbers named, then "+N more"

// "#4, #5, #7" — the first TASK_LIST_MAX, then the stop gate's "+N more".
function taskList(lng, numbers) {
  const shown = numbers.slice(0, TASK_LIST_MAX).map((n) => "#" + n).join(", ");
  return numbers.length > TASK_LIST_MAX ? shown + " " + i18n.msg(lng).stopGate.more(numbers.length - TASK_LIST_MAX) : shown;
}
// ONE feature's status-line row → { next, blocks, label }: its step (null when the line couldn't read one), the task blocks it was read
// from, and the step's label in the feature's language.
function rowOf(pdir, slug, lng) {
  const row = statusLine(pdir, { feature: slug });
  const mine = !!row && row.feature === slug;
  const next = mine ? row.next : null;
  const steps = i18n.msg(lng).claudeCode.statusLine.steps;
  return { next, blocks: mine && Array.isArray(row.blocks) ? row.blocks : [], label: next && Object.prototype.hasOwnProperty.call(steps, next.step) ? steps[next.step](next) : "—" };
}
// Task work: implement a task, or verify one (statusNext's verify with a task — never the project checks' verify).
const taskStep = (next) => !!next && (next.step === "implement" || next.step === "verify") && Number.isSafeInteger(next.task);
const refusal = (A, code, why) => ({ ok: false, code, message: A.refused(why, false), context: A.refused(why, true) });

// → { ok: true, feature, tasks: [n…] (the covered section), best (its tasks done now), lang, message (the user's), context (the model's) }
// or { ok: false, code: no-feature | not-tasks | away-guard, message, context }.
function autopilotGrant(projectDir, opts = {}) {
  const pdir = path.resolve(projectDir);
  const f = existingFeature(pdir, opts.feature);
  if (!f.ok) { const A = i18n.msg(projectLang(pdir)).autopilot; return refusal(A, "no-feature", A.noFeature(f.slug || "")); } // a slug, never the raw word
  const lng = featureLang(pdir, f.slug), A = i18n.msg(lng).autopilot;
  const { next, blocks, label } = rowOf(pdir, f.slug, lng);
  const at = taskStep(next) ? blocks.find((b) => b.number === next.task) : null;
  if (!at) return refusal(A, "not-tasks", A.notTasks(f.slug, label));
  // away needs the approval guard on (1.46): refused only at off — at ask the approval hook raises the away turn's asks to deny (an ask
  // can be answered while nobody watches: a PermissionRequest hook, --permission-prompt-tool, an SDK host's callback). The one reader of
  // the level: approvalGuardLevel, the effective one.
  if (opts.away === true && approvalGuardLevel(pdir) === "off") return refusal(A, "away-guard", A.awayGuard());
  const covered = blocks.filter((b) => b.section === at.section);
  const tasks = [...new Set(covered.map((b) => b.number))];
  const openNumbers = [...new Set(covered.filter((b) => !b.done).map((b) => b.number))];
  const open = taskList(lng, openNumbers.length ? openNumbers : [next.task]); // every one ticked: the task to verify
  const away = opts.away === true;
  return { ok: true, feature: f.slug, tasks, best: covered.filter((b) => b.done).length, lang: lng, message: A.on(f.slug, open, away), context: A.onContext(f.slug, open, away) };
}

// → { push: true, code: "push", stops, best, reason } or { push: false, code: done | stopped | stalled | gone, message }.
function autopilotStep(projectDir, opts = {}) {
  const pdir = path.resolve(projectDir);
  const tasks = Array.isArray(opts.tasks) ? opts.tasks : [];
  const f = existingFeature(pdir, opts.feature);
  if (!f.ok) { const A = i18n.msg(projectLang(pdir)).autopilot; return { push: false, code: "gone", message: A.gone(f.slug || "") }; }
  const lng = featureLang(pdir, f.slug), A = i18n.msg(lng).autopilot;
  const { next, blocks, label } = rowOf(pdir, f.slug, lng);
  const covered = blocks.filter((b) => tasks.includes(b.number));
  if (!taskStep(next) || !tasks.includes(next.task)) {
    const allDone = tasks.length > 0 && tasks.every((n) => covered.some((b) => b.number === n && b.done));
    return allDone ? { push: false, code: "done", message: A.done(f.slug, taskList(lng, tasks), label) } : { push: false, code: "stopped", message: A.stopped(f.slug, label) };
  }
  const best = Number.isSafeInteger(opts.best) ? opts.best : 0, done = covered.filter((b) => b.done).length;
  const stops = done > best ? 0 : (Number.isSafeInteger(opts.stops) ? opts.stops : 0) + 1;
  if (stops >= AUTOPILOT_STALL_STOPS) return { push: false, code: "stalled", message: A.stalled(f.slug, AUTOPILOT_STALL_STOPS, label) };
  const open = [...new Set(covered.filter((b) => !b.done).map((b) => b.number))];
  return { push: true, code: "push", stops, best: Math.max(best, done),
    reason: A.push(f.slug, label, open.length ? taskList(lng, open) : "", stops ? A.stallNote(stops, AUTOPILOT_STALL_STOPS) : "") };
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
  return line.length > PAUSE_LINE_MAX ? line.slice(0, PAUSE_LINE_MAX - 1) + "…" : line;
}

module.exports = { autopilotGrant, autopilotStep, autopilotPause, __link };
