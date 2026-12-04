#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — UserPromptSubmit: ONE process for the features that read the user's prompt (zero-dependency).
 *
 * Wired from hooks/hooks.json as UserPromptSubmit (no matcher: every typed prompt and every `<task-notification>`, its own turn or
 * mid-turn — https://code.claude.com/docs/en/hooks). A neutral dispatcher: each feature keeps its code in its own file and exports
 * `onPrompt(payload)` → `{ systemMessage?, additionalContext? }` or null; this file asks each branch in a fixed order —
 * hooks/readonly-hook.js first (a void review's note outranks), then hooks/autopilot-hook.js — and joins what they say into the
 * ONE object the process prints. One process rather than one entry each: the same wall time (Claude Code runs an event's hooks
 * in parallel) at half the process starts, and a payload a `<task-notification>` (its own turn, or mid-turn) can make MB-sized
 * is read once.
 *
 * It NEVER blocks a prompt (a UserPromptSubmit block would refuse the user's own prompt): no branch answers `decision`, and only
 * their notes are read. Each branch is isolated — a branch that throws is silent, the other's answer is kept. Each branch runs its
 * own one-stat pre-filter before anything heavier, so no mcp/lib module loads unless a branch has something to say
 * (mcp/tests/10-guards-hooks-cost.js counts them). A payload past MAX_INPUT is read as "" → silent.
 */

const HU = require("./hook-utils.js");

const MAX_INPUT = 4 * 1024 * 1024; // characters of the payload read; a longer one is drained unread and the prompt gets no note
const BRANCHES = ["./readonly-hook.js", "./autopilot-hook.js"]; // the join order: a void review's note first

// The hook's decision on one payload → { systemMessage?, hookSpecificOutput: { additionalContext } } joined from the branches, or null.
function decide(raw) {
  const p = HU.payloadOf(raw);
  if (!p || HU.eventOf(p) !== "UserPromptSubmit") return null;
  const parts = [];
  for (const f of BRANCHES) {
    try { const a = require(f).onPrompt(p); if (a) parts.push(a); } catch { /* that branch's trouble: its silence */ }
  }
  const sys = parts.map((a) => a.systemMessage).filter(Boolean), ctx = parts.map((a) => a.additionalContext).filter(Boolean);
  if (!sys.length && !ctx.length) return null;
  return { ...(sys.length ? { systemMessage: sys.join("\n\n") } : {}),
    ...(ctx.length ? { hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: ctx.join("\n\n") } } : {}) };
}

module.exports = { decide };
// As a process (hooks/hooks.json): the payload from stdin (past MAX_INPUT: "" — silent), decide run once; any unexpected error is a
// silent no-op (never a block).
if (require.main === module) HU.runHook(decide, { maxInput: MAX_INPUT });
