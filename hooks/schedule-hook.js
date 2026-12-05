#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the schedule fence (1.47, D0; zero-dependency): a schedule never carries the autopilot's grant line.
 *
 * Wired from hooks/hooks.json as PreToolUse on exactly ^(CronCreate|ScheduleWakeup)$. The autopilot starts only from a line the user
 * types (hooks/autopilot-hook.js), but Claude Code fires a scheduled prompt as a UserPromptSubmit with no origin field, the tool's text
 * verbatim (measured on 2.1.335) — so a schedule holding `/executeTask <feature> --autopilot` is refused when it is made, and the model
 * (and the user, before they leave) learns it then, not at 3 a.m. The grant's own rule — a session with a scheduled task pending refuses
 * every grant line (autopilot-hook.js, from the Stop hook's session_crons) — holds whatever text a fire carries; this is the early word.
 * It ENFORCES, and fails CLOSED past its pre-filter (the e2e fence's pattern):
 *   - The pre-filter: a raw payload holding neither `--autopilot` nor a JSON `\u` escape is silent, nothing parsed, nothing else
 *     loaded — Claude Code serializes the input with JSON.stringify, so a grant line's `--autopilot` appears literally; JSON can spell
 *     it otherwise only with `\u` escapes, so a payload holding one goes on to the parse.
 *   - A payload past MAX_INPUT (drained unread) or cut short by the runner's 2 s safety net → deny: it can't be read whole.
 *   - Past the pre-filter, ONE try: the payload parsed (a failure denies), every string of it walked — values and keys, at any depth,
 *     under any name (a field Claude Code adds or renames is read too) —, each string and each of its lines through autopilot-hook.js
 *     grantLine (the grant's own reading, never a copy): any grant line → deny. A throw denies (the runner turns one into an allow).
 *   - No project probe: a grant line has no business in any schedule, and a schedule made before `dev-spec init` fires after it.
 * It denies, never asks and never allows. A hook that cannot start, exits with an error or runs past its 10 s lets the call through
 * (no `onFailure` on its entry: dev-spec's floor, Claude Code 2.1.139, is not proven to accept the key — claude-code-integration.md);
 * the grant's own rule still holds then. The reason is in the project's language (hook-utils rawLangOf, read on a deny only), English
 * when i18n can't load.
 */

const path = require("path");
const { runHook, rawLangOf } = require("./hook-utils.js");

const MAX_INPUT = 4 * 1024 * 1024; // characters of the payload read; past it the rest is drained unread and the call denied
// Every line terminator: a string's lines are read both by "\n" alone (grantLine's own line) and by any of them.
const RE_ANY_EOL = /\r\n|[\n\r\u2028\u2029]/;
// A JSON \u escape in the raw text — a backslash run of odd length before the `u` (an escaped backslash before a `u`, as in a
// `C:\\users` path, is none). JSON can spell `--autopilot` only literally or with \u escapes; linear (each run read from its one start).
const RE_JSON_U_ESCAPE = /(?:^|[^\\])(?:\\\\)*\\u/;

// The deny's reason when i18n can't load: i18n's English autopilotSchedule.scheduleDeny (mcp/tests/10-guards-schedule.js pins the two).
const FALLBACK_REASON = "dev-spec refused this schedule: it holds an /executeTask … --autopilot line, and the autopilot starts only from a line the user types. Schedule the work without that line, or ask the user to type it when they want it.";

// The deny itself — never throws: the reason in the payload cwd's project language, else English.
function deny(cwd) {
  let reason;
  try { reason = require(path.join(__dirname, "..", "mcp", "lib", "i18n.js")).msg(rawLangOf(cwd)).autopilotSchedule.scheduleDeny(); } catch { reason = undefined; }
  return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: typeof reason === "string" ? reason : FALLBACK_REASON } };
}

// Does any string of a parsed payload — a value or a key, at any depth — hold a line the grant reads as a grant line? Walked with a
// stack (no recursion), each string read whole and line by line (by "\n", and by every terminator): linear in the payload.
function holdsGrantLine(value) {
  const { grantLine } = require("./autopilot-hook.js");
  const grants = (s) => s.split("\n").some((l) => !!grantLine(l)) || s.split(RE_ANY_EOL).some((l) => !!grantLine(l));
  const stack = [value];
  while (stack.length) {
    const v = stack.pop();
    if (typeof v === "string") { if (grants(v)) return true; continue; }
    if (!v || typeof v !== "object") continue;
    for (const k of Object.keys(v)) { stack.push(k); stack.push(v[k]); }
  }
  return false;
}

// The hook's decision (in-process: mcp/tests/harness.js hookIn) → a deny, or null.
function decide(raw, opts) {
  const o = opts || {};
  if (o.tooBig === true || o.timedOut === true) return deny(null);
  const text = typeof raw === "string" ? raw : "";
  if (!text.includes("--autopilot") && !RE_JSON_U_ESCAPE.test(text)) return null;
  let cwd = null;
  try {
    const p = JSON.parse(text);
    if (p && typeof p === "object" && typeof p.cwd === "string") cwd = p.cwd;
    return holdsGrantLine(p) ? deny(cwd) : null;
  } catch {
    return deny(cwd);
  }
}

module.exports = { decide, MAX_INPUT, FALLBACK_REASON };
// As a process (hooks/hooks.json): the payload from stdin — past MAX_INPUT drained unread, decide then denies (tooBig) —, decide once.
if (require.main === module) runHook(decide, { maxInput: MAX_INPUT });
