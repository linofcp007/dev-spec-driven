#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the read-only review's hook (zero-dependency). A PLACEHOLDER in this build: every answer is null (silent).
 *
 * Wired from hooks/hooks.json as SubagentStart and SubagentStop (matcher ^(dev-spec-driven:)?spec-(reviewer|verifier)$) and as
 * PostToolUse (matcher ^(Agent|Task)$), as its own process; hooks/prompt-hook.js asks its `onPrompt` on UserPromptSubmit
 * (first: a void review's note outranks the autopilot's).
 */

const HU = require("./hook-utils.js");

const none = () => null;
const decide = none;

module.exports = { onPrompt: none, decide, grantOf: none, stopAnswer: none };
// As a process (hooks/hooks.json): the payload from stdin, decide run once; any unexpected error is a silent no-op (never a block).
if (require.main === module) HU.runHook(decide);
