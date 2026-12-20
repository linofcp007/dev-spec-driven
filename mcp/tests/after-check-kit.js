"use strict";
// What the after-check's test files share (10-guards-after-check.js, 10-guards-after-check-record.js — no test file of its own: the runner
// takes NN-….js alone): throwaway guarded projects, one call through the hook (the snapshot, what the call does, the check), an engine
// write as a given process makes it, the hook's store in the caller's tmp.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

module.exports = ({ S, tmp, hookIn, handRoadmap, __dirname, require }) => {
  const js = JSON.stringify;
  const ROOT = path.join(__dirname, "..");
  const HOOKS = path.join(ROOT, "hooks");
  const AFTER = path.join(HOOKS, "after-hook.js");
  const P = require("./lib/probe.js");
  const E = require("./lib/engine/index.js");
  const WIN = process.platform === "win32";
  const STORE = path.join(tmp, "after-store");
  const SID = "after-session";
  const W = Symbol.for("dev-spec-driven.journalWriter");
  const BASE_ENV = (() => { const e = { ...process.env }; delete e.CLAUDE_PROJECT_DIR; delete e.SPEC_PROJECT_DIR; return e; })();
  const ENV = { ...BASE_ENV, DEV_SPEC_TEST_AFTER_DIR: STORE, CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: "hook-process" };
  const sdir = (sid) => path.join(STORE, crypto.createHash("sha1").update(String(sid)).digest("hex").slice(0, 16));
  const read = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return null; } };
  const put = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };

  // an engine write as a given process makes it: writer (the surface's tag) and session (null: no Claude Code session — a terminal)
  const as = (writer, session, fn) => {
    const prev = globalThis[W], cc = process.env.CLAUDECODE, sid = process.env.CLAUDE_CODE_SESSION_ID;
    globalThis[W] = writer;
    if (session === null) delete process.env.CLAUDECODE; else { process.env.CLAUDECODE = "1"; process.env.CLAUDE_CODE_SESSION_ID = session; }
    try { return fn(); } finally {
      globalThis[W] = prev;
      if (cc === undefined) delete process.env.CLAUDECODE; else process.env.CLAUDECODE = cc;
      if (sid === undefined) delete process.env.CLAUDE_CODE_SESSION_ID; else process.env.CLAUDE_CODE_SESSION_ID = sid;
    }
  };
  let pn = 0;
  const nextN = () => ++pn; // the next throwaway folder's number
  const project = (level = "ask", lang = "en", init = {}) => {
    const d = path.join(tmp, "after-p" + nextN());
    fs.mkdirSync(d, { recursive: true });
    as("mcp", null, () => {
      S.initProject(d, ["core"], lang, { approvalGuard: level, ...init });
      handRoadmap(d);
      S.createFeature(d, "foo", ["core"], "a feature", null, lang);
    });
    return d;
  };
  const stateOf = (d, slug = "foo") => path.join(d, ".specs", slug, ".state.json");
  const journal = (d) => (read(path.join(d, ".specs", ".execution", "writes.jsonl")) || "").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const forgeApproval = (f) => { const j = JSON.parse(read(f)); j.approvals = { ...(j.approvals || {}), requirements: { by: "agent", at: "2026-12-17" } }; fs.writeFileSync(f, JSON.stringify(j, null, 2)); };
  const nap = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); // a pause (the 2 s journal skew)
  const approved = (f, ph = "requirements") => { try { const j = JSON.parse(read(f)); return !!(j.approvals && j.approvals[ph]); } catch { return null; } };
  const asked = (sid, id, m) => { fs.mkdirSync(sdir(sid), { recursive: true }); fs.writeFileSync(path.join(sdir(sid), id + ".asked"), js(m)); };
  // one call: the PreToolUse snapshot, what the call does (fn(id)), then the PostToolUse check → its answer
  let cn = 0;
  const call = (dir, fn, o = {}) => {
    const id = "toolu_" + (o.idPrefix || "") + (++cn), sid = o.session || SID;
    const base = { session_id: sid, cwd: o.cwd || dir, tool_name: o.tool || "Bash", tool_input: o.input || { command: "node tool.js" }, tool_use_id: id, ...(o.agent ? { agent_id: o.agent } : {}) };
    const pre = hookIn(AFTER, { input: js({ ...base, hook_event_name: "PreToolUse" }), env: o.env ? { ...ENV, ...o.env } : ENV, cwd: o.cwd || dir });
    const took = fs.existsSync(path.join(sdir(sid), id + ".pre.json"));
    if (o.asked) asked(sid, id, o.asked);
    if (fn) fn(id);
    const post = hookIn(AFTER, { input: js({ ...base, hook_event_name: o.event || "PostToolUse", tool_response: o.response || {} }), env: o.env ? { ...ENV, ...o.env } : ENV, cwd: o.cwd || dir });
    // (1.55, review 1 R3-02) a hook that threw — before or after — is never a quiet acceptance: its error stands for the answer
    const threw = pre.threw || post.threw;
    const out = threw ? { threw } : post.stdout ? JSON.parse(post.stdout) : null;
    const reason = threw ? "THREW " + threw : (out && (out.reason || (out.hookSpecificOutput && out.hookSpecificOutput.additionalContext))) || "";
    return { id, sid, took, preOut: pre.stdout, out, reason, user: (out && out.systemMessage) || "", left: fs.existsSync(path.join(sdir(sid), id + ".pre.json")) };
  };

  // git on the throwaway repositories: no configuration of the machine's
  const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: { ...BASE_ENV, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: path.join(tmp, "after-none.gitconfig"),
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "dev@example.com" } });
  fs.writeFileSync(path.join(tmp, "after-none.gitconfig"), "");
  return { js, ROOT, HOOKS, AFTER, P, E, WIN, STORE, SID, W, ENV, sdir, read, put, as, project, stateOf, journal, forgeApproval, nap, approved, asked, call, git, nextN, BASE_ENV };
};
