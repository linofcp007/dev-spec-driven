#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the autopilot's hook (zero-dependency). A PLACEHOLDER in this build: every answer is null (silent).
 *
 * Wired from hooks/hooks.json as PreToolUse, matcher ^AskUserQuestion$, as its own process; hooks/prompt-hook.js asks its
 * `onPrompt` on UserPromptSubmit, and hooks/stop-hook.js is the one that will ask `grantOf` / `stopAnswer`. Removes a human
 * question, enforces nothing: it fails OPEN — any trouble is silence, and the question reaches the human.
 */

const HU = require("./hook-utils.js");

const none = () => null;
const decide = none;

module.exports = { onPrompt: none, decide, grantOf: none, stopAnswer: none };
// As a process (hooks/hooks.json): the payload from stdin, decide run once; any unexpected error is a silent no-op (never a block).
if (require.main === module) HU.runHook(decide);
