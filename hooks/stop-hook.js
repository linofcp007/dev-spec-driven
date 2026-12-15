#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — evidence gate at the end of a turn (zero-dependency). "Evidence before claims", enforced where the
 * claim is made: the agent's closing message.
 *
 * Wired from hooks/hooks.json for two events (https://code.claude.com/docs/en/hooks):
 *   - Stop: the main agent finishes its turn. When its last message (`last_assistant_message`) claims the work is done or
 *     verified while a recently active feature has ticked tasks without verification evidence, the hook answers
 *     `{"decision": "block", "reason": …}` — Claude Code keeps the turn going with that reason (localized, project
 *     language): run the task's _Verify:_ (`dev-spec done <f> <n> --run`), record the evidence, or say plainly what is not
 *     verified.
 *   - SubagentStop, matcher ^(dev-spec-driven:)?spec-(implementer|simplifier)$: the implementer never ticks tasks (the
 *     controller does, after review), so its DONE is checked against its report — the task's runnable _Verify:_ commands
 *     and an exit code must be in .specs/<feature>/.execution/task-N-report.md; the simplifier rewrites code already
 *     verified, so its DONE needs .specs/<feature>/.execution/simplify-report.md to end with the passing runs of the
 *     project checks. (Plugin subagents ignore `hooks` in their frontmatter, so the plugin's hooks.json is where this
 *     lives.)
 * The decision is the engine's (spec.stopCheck — `dev-spec stop-check` prints the same one).
 * Stop, 1.45: a session the user granted the autopilot (hooks/autopilot-hook.js — its typed `/executeTask <f> --autopilot`) gets a
 * second branch, run only when the gate is silent and did not throw: the push (additionalContext) while the covered tasks are open,
 * or the autopilot's end (a systemMessage).
 * Then, unless the gate or the push sends the turn back: ROADMAP.md / SPECS.md left stale by the turn's spec saves (the save hook's
 * stamp) are refreshed, once — the save hook no longer refreshes them on every Write / Edit — and (1.45) only while no agent runs in the
 * background. A turn sent back keeps the stamp (1.42): its next stop refreshes, as do SessionStart, the next mutation and the pre-commit check.
 *
 * The gate never sends a stop back twice in a row — `stop_hook_active`, or under a grant its own last answer (after the autopilot's
 * push every stop of the turn carries stop_hook_active; a last answer it can't record leaves stop_hook_active deciding) —, is silent (exit 0, no output) when there is nothing to
 * say, when the project has no dev-spec .specs/ or when roadmap.json meta.stopCheck is false (spec_init {stopCheck: false} /
 * `dev-spec init --stop-check off`; while it is unset, the user's DEV_SPEC_STOP_CHECK=off), and NEVER blocks on its own trouble: a malformed payload, an unreadable file or any
 * internal error exits 0 silently. Bounded: the message's tail, each feature's .state.json / tasks.md, one report file.
 */

const fs = require("fs");
const path = require("path");
// The hooks' runner (stdin, the safety net, the one flushed exit), the claim pre-filter's scan and the project probe
// (mcp/lib/probe.js: the one dev-spec project rule, the session's candidate projects, a JSON file read as the engine reads it — UTF-8,
// or UTF-16 with a BOM), required once the event is a Stop / SubagentStop.
const HU = require("./hook-utils.js");
const { runHook, payloadOf, eventOf, probe } = HU;
const AP = require("./autopilot-hook.js"); // 1.45 the autopilot's Stop branch: its grant and its push (no mcp/lib module without a grant)

const TRANSCRIPT_TAIL = 512 * 1024; // bytes read from the end of a transcript when the payload carries no last message

// The user's default (the environment variable DEV_SPEC_STOP_CHECK, e.g. from Claude Code's settings.json `env`) set to
// off. The engine (spec.stopCheckEnabled) reads the same.
function userStopCheckOff() {
  for (const n of ["DEV_SPEC_STOP_CHECK"]) {
    const v = typeof process.env[n] === "string" ? process.env[n].trim() : "";
    if (v && !/^\$\{[^}]*\}$/.test(v)) return /^(?:false|off|no|0)$/i.test(v);
  }
  return false;
}
// roadmap.json meta.stopCheck === false → off; not a boolean (unset) → the user's option; missing, unreadable or broken → the
// user's option too (spec.stopCheckEnabled's rule — DEV_SPEC_STOP_CHECK=off used to be ignored while the file didn't parse).
// Read raw: the engine is loaded only when the gate may have something to say.
function gateOff(dir) {
  try {
    // a roadmap.json that is no REGULAR file is none — the engine's read gate reads it absent (stopCheckEnabled: the user's option, else
    // on): 1.41.1 a link (its target's stopCheck: false never turns the gate off), 1.42 a FIFO, a folder (probe.js readRegularJson)
    const j = probe().readRegularJson(path.join(dir, ".specs", "roadmap.json"));
    if (j === undefined) return userStopCheckOff();
    const meta = !!j && typeof j === "object" && !!j.meta && typeof j.meta === "object" ? j.meta : {};
    return meta.stopCheck === false || (typeof meta.stopCheck !== "boolean" && userStopCheckOff());
  } catch {
    return userStopCheckOff(); // missing or broken roadmap.json: the user's option, else the engine decides (it never blocks on a file it can't read)
  }
}

// the Stop event's cheap pre-filter, before the engine loads (it cost ~200 ms at the end of EVERY turn in a
// dev-spec project): the gate can only send a turn back when some feature recorded activity within the last
// STOP_RECENT_HOURS (spec.STOP_RECENT_HOURS — mcp/tests/10-guards-stop-gate.js checks they agree), stamped not more than
// 5 minutes in the future (the engine's stopActivity). A superset of what the engine counts: ANY string value of a feature
// folder's .state.json that parses as a date in that window (lastTickAt, lastEditAt, ticks, evidence `at` / `noteAt` /
// history, approvals…). None → silent, the engine's answer too. Bounded: ≤ STOP_PRE_MAX_FEATURES folders, ≤ 1 MB a file;
// past a bound, the engine decides. A .state.json that is no regular file (a link, a FIFO, a folder — 1.42) is skipped unopened:
// the engine's read gate reads it absent too, so the superset holds.
const STOP_RECENT_HOURS = 4;
const STOP_PRE_MAX_FEATURES = 500;
function recentActivity(dir) {
  const root = path.join(dir, ".specs");
  const now = Date.now();
  const since = now - STOP_RECENT_HOURS * 3600 * 1000, horizon = now + 5 * 60 * 1000;
  let dirs;
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !/^[._]/.test(d.name)); } catch { return true; }
  if (dirs.length > STOP_PRE_MAX_FEATURES) return true;
  const recent = (v) => { const t = Date.parse(v); return Number.isFinite(t) && t >= since && t <= horizon; };
  const walk = (v, depth) => {
    if (typeof v === "string") return recent(v);
    if (!v || typeof v !== "object" || depth > 12) return false;
    for (const x of Array.isArray(v) ? v : Object.values(v)) if (walk(x, depth + 1)) return true;
    return false;
  };
  for (const d of dirs) {
    const file = path.join(root, d.name, ".state.json");
    let st;
    try { st = fs.lstatSync(file); } catch { continue; } // no state: no recorded activity
    if (!st.isFile()) continue;
    if (st.size > 1024 * 1024) return true;
    let j;
    try { j = probe().readRegularJson(file); } catch { continue; } // unreadable: the engine skips it too (UTF-16 with a BOM is read)
    if (walk(j, 0)) return true;
  }
  return false;
}

// the end of the turn: a ROADMAP.md / SPECS.md left stale by spec saves (the save hook's stamp, spec.ROADMAP_STALE_FILE
// in .specs/.execution/) is refreshed ONCE here, after the gate and only when it lets the turn end (decide(): a second stop in a
// row and the gate off included) — a turn sent back keeps its stamp, its next stop (stop_hook_active) refreshes. One stat per
// project; the engine loads only for a stamped one.
const ROADMAP_STALE = path.join(".specs", ".execution", "roadmap-stale");
function refreshStale(dirs) {
  const stale = dirs.filter((d) => { try { return fs.statSync(path.join(d, ROADMAP_STALE)).isFile(); } catch { return false; } });
  if (!stale.length) return;
  try {
    const spec = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
    for (const d of stale) try { spec.refreshStaleRoadmap(d); } catch { /* best-effort */ }
  } catch { /* engine not found: nothing refreshed */ }
}

// the claim pre-filter (Stop only): the gate sends a turn back only when the closing message claims the work is done
// or verified (stopCheck → stopClaims). hooks/stop-claims.generated.json (scripts/build.js) holds every language's claim patterns and
// the engine's prose regexes; while every source it names still has the size it was built from (one stat each — no version since
// the filter is a function of those files alone, so a release that changes none of them keeps it), a message whose prose
// matches none of them — the engine's answer too: "no-claim" — ends the hook before the engine loads (~100 ms). Missing, broken,
// stale, or any error → true: the engine decides, as before.
function mayClaim(message) {
  try {
    const f = JSON.parse(fs.readFileSync(path.join(__dirname, "stop-claims.generated.json"), "utf8"));
    if (!f || !f.sources || typeof f.sources !== "object" || !Object.keys(f.sources).length || !Array.isArray(f.claims)) return true;
    for (const [rel, size] of Object.entries(f.sources)) if (fs.statSync(path.join(__dirname, "..", ...rel.split("/"))).size !== size) return true;
    // only the claim patterns of the languages whose trigger words the prose holds (f.triggers — as stopClaims runs them):
    // none → no claim, with nothing but the small trigger regexes compiled (every pattern of every language cost ~35 ms).
    // the claim patterns scan a one-byte text (hook-utils claimScan — a wide character made them ~30 ms slower to compile). The
    // few trigger regexes read the prose as it is (a one-byte copy when it holds nothing past U+00FF): on a wide one they cost less
    // than the projection's table, and most messages trigger nothing.
    const prose = HU.claimPlain(HU.claimProse(message, f.prose), f.prose);
    const wide = /[^\x00-\xff]/.test(prose);
    const text = wide ? prose : Buffer.from(prose, "latin1").toString("latin1");
    if (Array.isArray(f.triggers) && f.triggers.length) {
      const flags = String(f.word.flags).replace(/[gm]/g, "");
      const idx = new Set();
      for (const t of f.triggers) if (new RegExp(f.word.pre + t.source + f.word.post, flags).test(text)) for (const i of t.claims) idx.add(i);
      if (!idx.size) return false;
      return HU.claimMatch(message, { ...f, claims: [...idx].sort((a, b) => a - b).map((i) => f.claims[i]) }, HU.claimScan(text, f));
    }
    return HU.claimMatch(message, f, HU.claimScan(text, f));
  } catch {
    return true;
  }
}

// Older Claude Code versions send no last_assistant_message: the last assistant text of the transcript (JSONL), read from
// its tail only.
function lastAssistantText(file) {
  if (typeof file !== "string" || !file.trim()) return "";
  let fd;
  try {
    fd = fs.openSync(file, "r");
    const size = fs.fstatSync(fd).size;
    const len = Math.min(size, TRANSCRIPT_TAIL);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    const lines = buf.toString("utf8").split(/\r?\n/);
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i].trim();
      if (!l.startsWith("{")) continue;
      let e;
      try { e = JSON.parse(l); } catch { continue; }
      const msg = e && (e.message || e);
      if (!msg || (e.type !== "assistant" && msg.role !== "assistant")) continue;
      const c = msg.content;
      const text = typeof c === "string" ? c : Array.isArray(c) ? c.filter((p) => p && p.type === "text" && typeof p.text === "string").map((p) => p.text).join("\n") : "";
      if (text.trim()) return text;
    }
  } catch {
    /* unreadable: nothing to check */
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* closed */ }
  }
  return "";
}

// The hook's decision on one payload → {decision: "block", reason}, the autopilot's push or end (Stop under a grant), or null (silent).
// The gate decides FIRST; a stale ROADMAP.md / SPECS.md (the save hook's stamp) is refreshed only when the turn ends here — never before
// an answer that sends it back (1.42 perf-3: the refresh, 1.2–2 s at 200 features, delayed the block and could push it past the hook's
// timeout). A turn sent back keeps its stamp: its next stop that ends the turn, SessionStart, the next engine mutation or the pre-commit
// check refreshes it.
function decide(raw) {
  const payload = payloadOf(raw);
  if (!payload) return null;
  const event = eventOf(payload);
  if (event !== "Stop" && event !== "SubagentStop") return null;
  // 1.47 (D0) the session's scheduled tasks (session_crons), recorded for the autopilot's grant before anything else — any project or none
  if (event === "Stop") { try { AP.noteSchedules(payload); } catch { /* not recorded: a scheduled grant line is then read as typed (stated) */ } }

  // The raw pre-check: the projects this stop may be about (probe.sessionProjects — the nearest dev-spec .specs/ at or above the
  // session's cwd: a cd'd subfolder, a worktree; the project dir Claude Code or the user exported) — with the gate on. The engine then
  // picks THE project (spec.sessionProject: a worktree's copy of .specs/ maps to the checkout the MCP server records in).
  const cwd = typeof payload.cwd === "string" && payload.cwd.trim() ? payload.cwd : null;
  const anchors = probe().sessionAnchors();
  const projects = probe().sessionProjects({ cwd, anchors });
  // 1.45 the autopilot's grant (Stop only — hooks/autopilot-hook.js): one sha1 and one lstat without one. After its own push every
  // later stop of the turn carries stop_hook_active, so under a grant the gate's "never twice in a row" reads its OWN last answer:
  // `last` "push" → the gate runs again; a block of the gate's is recorded first (`last: "gate"`), else it stays silent.
  let grant = null;
  try { grant = event === "Stop" ? AP.grantOf(payload) : null; } catch { grant = null; }
  const seen = grant && grant.last === "push" ? { ...payload, stop_hook_active: false } : payload;
  let answer = null, threw = false;
  try { answer = gate(seen, event, cwd, anchors, projects); } catch { answer = null; threw = true; } // a gate in trouble never blocks — and still refreshes
  // its block is recorded first; a record that can't be written leaves the SHIPPED reading — the block stands unless the payload's own
  // stop_hook_active says this turn was already sent back: never quieter than without a grant, never twice in a row (lesson 3)
  const shipped = (a) => (payload.stop_hook_active === true ? null : a);
  try { if (answer && grant && !AP.noteGate(payload, grant)) answer = shipped(answer); } catch { answer = shipped(answer); }
  // the push: only when the gate is silent AND did not throw — never on the hook's own trouble
  if (!answer && grant && !threw) { try { answer = AP.stopAnswer(payload, grant); } catch { answer = null; } }
  // the turn's spec saves → ROADMAP.md / SPECS.md, once: on a stop that ends the turn, and (1.45) with no agent running in the
  // background — a tracked file rewritten under a running review voids it (the next such stop, SessionStart or the pre-commit check refreshes)
  if (!continues(answer) && !AP.agentRuns(payload)) refreshStale(projects);
  return answer;
}
// Does this answer send the turn on — the gate's block, or the autopilot's push?
const continues = (a) => !!a && (a.decision === "block" || !!(a.hookSpecificOutput && a.hookSpecificOutput.additionalContext));
// The gate itself → the block, or null: everything after the projects are known (the pre-filters, the engine, its decision).
function gate(payload, event, cwd, anchors, projects) {
  if (payload.stop_hook_active === true) return null; // already sent back once: never twice in a row
  const cands = projects.filter((d) => !gateOff(d));
  if (!cands.length) return null;

  const sub = event === "SubagentStop";
  // Stop only (a subagent's gate reads its report, not the activity): no feature active lately → nothing the gate could say.
  if (!sub && !cands.some(recentActivity)) return null;
  let message = typeof payload.last_assistant_message === "string" ? payload.last_assistant_message : "";
  if (!message.trim()) message = lastAssistantText(sub ? payload.agent_transcript_path || payload.transcript_path : payload.transcript_path);
  if (!message.trim()) return null;
  // Stop only (a subagent's DONE is read with its report and its status line): no claim pattern in the prose → nothing to say.
  if (!sub && !mayClaim(message)) return null;

  const spec = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const s = spec.sessionProject({ cwd, anchors });
  const pdir = s ? s.project : cands[0];
  if (gateOff(pdir)) return null;
  // hooks.json registers SubagentStop for the spec-implementer and the spec-simplifier: a payload without agent_type (older
  // versions) is read as the implementer — a simplifier's reply names no task report, so that check lets it through.
  const agent = !sub ? "" : typeof payload.agent_type === "string" && payload.agent_type.trim() ? payload.agent_type : "spec-implementer";
  const r = spec.stopCheck(pdir, { message, agent });
  if (r && r.block === true && typeof r.reason === "string" && r.reason) return { decision: "block", reason: r.reason };
  return null;
}

module.exports = { decide, mayClaim };
// As a process (hooks/hooks.json): the payload from stdin, decide run once; any unexpected error is a silent no-op (never a block).
if (require.main === module) runHook(decide);
