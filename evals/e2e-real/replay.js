#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the e2e real-browser kit (1.46, maintainer-side; README.md beside this file): replays the browser calls a run
 * logged (run.js's `hooks.jsonl`) through the SHIPPED hooks/e2e-hook.js of this checkout — as Claude Code runs it, a process fed
 * the payload on stdin — and prints each call's answer and the totals. Never a copy of the hook's rules: a change to the hook is
 * replayed on the real calls by running this again. Run it on the machine of the run while its project folder is still there:
 * the hook reads the real folders (the evidence folder, the origin files).
 *
 *   node evals/e2e-real/replay.js <hooks.jsonl> [--all]      (--all: every call, the tester's and the others')
 */

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const HOOK = path.join(ROOT, "hooks", "e2e-hook.js");
const PROBE = require(path.join(ROOT, "mcp", "lib", "probe.js"));

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file) {
  process.stderr.write("usage: node replay.js <hooks.jsonl> [--all]\n");
  process.exitCode = 2;
  return;
}
const every = args.includes("--all");
const matcher = new RegExp(PROBE.e2eHookMatcher());
// the replay's own environment: none of the shell's project folders reach the hook (Claude Code sets them per session)
const env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };

const rows = [];
for (const line of fs.readFileSync(file, "utf8").split("\n")) {
  if (!line.trim()) continue;
  let rec;
  try { rec = JSON.parse(line); } catch { continue; }
  const p = rec && rec.payload;
  if (!p || p.hook_event_name !== "PreToolUse" || !matcher.test(String(p.tool_name || ""))) continue;
  const tester = typeof p.agent_type === "string" && PROBE.RE_E2E_TESTER.test(p.agent_type);
  if (!tester && !every) continue;
  const r = spawnSync(process.execPath, [HOOK], { input: JSON.stringify(p), encoding: "utf8", env, timeout: 15000 });
  let reason = null;
  try { reason = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecisionReason : null; } catch { reason = "UNPARSABLE: " + String(r.stdout).slice(0, 200); }
  rows.push({ tester, tool: String(p.tool_name).replace(/^mcp__.*?__(?=browser_)/, ""), input: JSON.stringify(p.tool_input).slice(0, 90),
    answer: r.status !== 0 ? "EXIT " + r.status : reason === null ? "allow" : "deny", reason });
}
for (const [i, x] of rows.entries()) {
  process.stdout.write(String(i + 1).padStart(3) + "  " + (x.tester ? "tester" : "other ") + "  " + x.answer.padEnd(6) + "  " + x.tool.padEnd(26) + "  " + x.input + "\n");
  if (x.reason) process.stdout.write("       " + x.reason.slice(0, 160) + "\n");
}
const count = (f) => rows.filter(f).length;
process.stdout.write("\n" + rows.length + " calls replayed through " + path.relative(ROOT, HOOK).split(path.sep).join("/") + ": " +
  count((x) => x.answer === "allow") + " allowed, " + count((x) => x.answer === "deny") + " denied, " + count((x) => x.answer.startsWith("EXIT")) + " exits ≠ 0" +
  (every ? " (the tester's: " + count((x) => x.tester) + ")" : "") + "\n");
