"use strict";
// Guards and hooks — 1.54: the after-check (hooks/after-hook.js + engine/after.js) — the guarded files a guarded session's Bash /
// PowerShell / other MCP server's call changed without the engine (its write journal, engine/files.js journalWrite) or the user's approval
// (the approval hook's asked marker) are put back, the agent's version kept; git's moves are reported; the approval hook marks its asks.
// In-process (the hook's exported decide, the harness's hookIn) on throwaway projects, the store in this file's tmp
// (DEV_SPEC_TEST_AFTER_DIR); the approval hook's marker and the loads through real processes. The hook's entries: hooks.json.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

exports.run = async ({ ok, all, skip, S, tmp, hookIn, handRoadmap, __dirname, require }) => {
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
  const project = (level = "ask", lang = "en", init = {}) => {
    const d = path.join(tmp, "after-p" + (++pn));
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

  // ---- the journal (engine/files.js journalWrite) ----------------------------------------------------------------------------------
  {
    const d = project();
    const f = stateOf(d);
    as("mcp", "S9", () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
    const e1 = journal(d).filter((e) => e.p === P.fileKey(f)).pop() || {};
    as("cli", null, () => S.addTrack(d, "foo", "+ui"));
    const e2 = journal(d).filter((e) => e.p === P.fileKey(f)).pop() || {};
    const n0 = journal(d).length;
    const dry = E.withDryRun(() => E.writeFileAtomic(f, read(f)));
    const n1 = journal(d).length;
    const gi = read(path.join(d, ".specs", ".execution", ".gitignore"));
    const other = path.join(d, ".specs", "foo", "requirements.md");
    as("mcp", null, () => E.writeFileAtomic(other, read(other) + "\n"));
    const n2 = journal(d).length;
    // a folder move: gone where it was, its content where it went
    const d2 = project();
    const from = stateOf(d2), bytes = fs.readFileSync(from);
    fs.mkdirSync(path.join(d2, ".specs", "_archive"), { recursive: true });
    as("mcp", null, () => E.renameDirSync(path.dirname(from), path.join(d2, ".specs", "_archive", "foo")));
    const to = path.join(d2, ".specs", "_archive", "foo", ".state.json");
    const mv = journal(d2).slice(-2);
    // past JOURNAL_MAX: rotated (both read)
    const d3 = project();
    put(path.join(d3, ".specs", ".execution", "writes.jsonl"), "x".repeat(P.JOURNAL_MAX + 10) + "\n");
    as("mcp", null, () => S.addTrack(d3, "foo", "+ui"));
    const old = read(path.join(d3, ".specs", ".execution", "writes.old.jsonl"));
    all("1.54 AFTER (J): the engine journals each write to a guarded file beside it, before it (.specs/.execution/writes.jsonl, ignoring itself) — its digest, the writer the process names, the Claude Code session it runs in; never in a dry run nor for an unguarded file; a move journals both ends; rotated past its bound (got " +
      js({ e1, e2, n0, n1, n2, gi, mv, old: old && old.length }) + ")", {
      "the digest of what it wrote": () => e1.h === P.stateDigest(f, fs.readFileSync(f)) || (e2.h === P.stateDigest(f, fs.readFileSync(f))),
      "the writer and the session": () => e1.w === "mcp" && e1.c === "S9" && typeof e1.t === "number",
      "no session outside Claude Code": () => e2.w === "cli" && !("c" in e2),
      "a dry run journals nothing": () => n1 === n0 && !!dry,
      "the folder ignores itself": () => gi === "*\n",
      "an unguarded file is never journaled": () => n2 === n1,
      "a move: gone at its origin, its content where it went": () => mv.length === 2 && mv[0].p === P.fileKey(from) && mv[0].h === null && mv[1].p === P.fileKey(to) && mv[1].h === P.stateDigest(to, bytes) && mv[0].m === P.fileKey(to) && mv[1].m === P.fileKey(from),
      "rotated past its bound": () => !!old && old.length > P.JOURNAL_MAX && journal(d3).length >= 1,
    });
  }

  // ---- the digests (probe.js stateDigest): a formatter, line ends, a BOM or UTF-16 is no change ----------------------------------
  {
    const f = path.join(tmp, "dg", ".specs", "foo", ".state.json");
    const v = { approvals: { design: { by: "u" } }, tracks: ["core"] };
    const d0 = P.stateDigest(f, Buffer.from(JSON.stringify(v)));
    const pretty = Buffer.from(JSON.stringify(v, null, 2).replace(/\n/g, "\r\n"));
    const bom = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(JSON.stringify(v))]);
    const u16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(JSON.stringify(v), "utf16le")]);
    const changed = P.stateDigest(f, Buffer.from(JSON.stringify({ ...v, tracks: ["core", "ui"] })));
    const log = path.join(tmp, "dg", ".specs", ".execution", "observed.jsonl");
    const l1 = P.stateDigest(log, Buffer.from('{"a":1}\n{"b":2}\n')), l2 = P.stateDigest(log, Buffer.from('{"a": 1}\r\n{"b":2}'));
    ok(d0 === P.stateDigest(f, pretty) && d0 === P.stateDigest(f, bom) && d0 === P.stateDigest(f, u16) && changed !== d0 && l1 === l2 && l1 !== P.stateDigest(log, Buffer.from('{"a":1}\n')),
      "1.54 AFTER (D): a JSON file's digest is its parsed value — reindented, CRLF, a BOM, UTF-16 are no change, a value is; an observed log's is its lines' (got " + js([d0.slice(0, 12), changed.slice(0, 12), l1.slice(0, 12), l2.slice(0, 12)]) + ")");
  }

  // ---- the judge, end to end (PreToolUse → the call → PostToolUse) ----------------------------------------------------------------
  {
    const rows = {};
    // a. a raw write of an approval: undone, the agent's version kept, the user handed the command that puts it back
    {
      const d = project(), f = stateOf(d), was = read(f);
      let forged = null;
      const r = call(d, () => { forgeApproval(f); forged = read(f); });
      const kept = (r.user.match(/cp '([^']+)'/) || [])[1];
      rows.a = { r, back: read(f) === was, kept: kept && read(kept) === forged, win: !WIN || /Copy-Item -LiteralPath/.test(r.user) };
    }
    // b. the MCP server's approval during the call (its tool is guarded on its own): the engine's — accepted
    {
      const d = project(), f = stateOf(d);
      const r = call(d, () => as("mcp", SID, () => S.approvePhase(d, "foo", "requirements", "t", { force: true })));
      rows.b = { r, kept: approved(f) };
    }
    // c. the CLI's approval made in this call's own session (a spelling the approval guard did not read): the call's — undone
    {
      const d = project(), f = stateOf(d);
      const r = call(d, () => as("cli", SID, () => S.approvePhase(d, "foo", "requirements", "t", { force: true })));
      rows.c = { r, gone: approved(f) === false };
    }
    // d. the CLI in this session, no approval (a track added): the engine's — accepted
    {
      const d = project(), f = stateOf(d);
      const r = call(d, () => as("cli", SID, () => S.addTrack(d, "foo", "+ui")));
      rows.d = { r, kept: /"ui"|"\+ui"/.test(read(f)) };
    }
    // e. the CLI outside Claude Code (the user's terminal) approving during the call: someone else's — accepted
    {
      const d = project(), f = stateOf(d);
      const r = call(d, () => as("cli", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true })));
      rows.e = { r, kept: approved(f) };
    }
    // f. a script requiring the engine in this session (writer "lib"): an approval — undone
    {
      const d = project(), f = stateOf(d);
      const r = call(d, () => as("lib", SID, () => S.approvePhase(d, "foo", "requirements", "t", { force: true })));
      rows.f = { r, gone: approved(f) === false };
    }
    // g. h. the approval hook asked the user about this call: what it changed in the project asked about is the user's
    {
      const d = project(), f = stateOf(d);
      const r = call(d, () => forgeApproval(f), { asked: { t: Date.now(), dirs: [d], all: false } });
      rows.g = { r, kept: approved(f) };
      const d2 = project(), f2 = stateOf(d2);
      const r2 = call(d2, () => forgeApproval(f2), { asked: { t: Date.now(), dirs: [path.join(tmp, "elsewhere")], all: false } });
      rows.h = { r: r2, gone: approved(f2) === false };
    }
    // i. another call the user approved ran at the same time over the project: reported, left in place
    {
      const d = project(), f = stateOf(d);
      const r = call(d, (id) => { asked(SID, id + "-other", { t: Date.now(), dirs: [d], all: false }); forgeApproval(f); });
      rows.i = { r, kept: approved(f) };
    }
    // j. a feature folder added with a forged state: the file removed, the folder's other files left
    {
      const d = project(), nf = stateOf(d, "bar");
      const r = call(d, () => { put(path.join(d, ".specs", "bar", "requirements.md"), "# x\n"); put(nf, js({ approvals: { requirements: { by: "agent" } } })); });
      rows.j = { r, gone: !fs.existsSync(nf), other: fs.existsSync(path.join(d, ".specs", "bar", "requirements.md")) };
    }
    // k. a feature's state deleted: put back
    {
      const d = project(), f = stateOf(d), was = read(f);
      const r = call(d, () => fs.unlinkSync(f));
      rows.k = { r, back: read(f) === was };
    }
    // l. the roadmap's guard lowered by a raw write: undone
    {
      const d = project(), rm = path.join(d, ".specs", "roadmap.json");
      const r = call(d, () => { const j = JSON.parse(read(rm)); j.meta.approvalGuard = "off"; fs.writeFileSync(rm, JSON.stringify(j)); });
      rows.l = { r, back: JSON.parse(read(rm)).meta.approvalGuard === "ask" };
    }
    // m. a deny project's wording; n. a Portuguese project's; o. a failed call's event (additionalContext only)
    {
      const d = project("deny"), f = stateOf(d);
      rows.m = { r: call(d, () => forgeApproval(f)) };
      const dp = project("ask", "pt"), fp = stateOf(dp);
      rows.n = { r: call(dp, () => forgeApproval(fp)) };
      const d3 = project(), f3 = stateOf(d3);
      rows.o = { r: call(d3, () => forgeApproval(f3), { event: "PostToolUseFailure" }), gone: approved(f3) === false };
    }
    // p. a formatter's rewrite of a state (reindented, CRLF): no change
    {
      const d = project(), f = stateOf(d);
      rows.p = { r: call(d, () => fs.writeFileSync(f, JSON.stringify(JSON.parse(read(f)), null, 4).replace(/\n/g, "\r\n"))) };
    }
    // q. an unguarded project: no snapshot, nothing checked; r. a background call; s. dev-spec's own MCP tool
    {
      const d = project("off"), f = stateOf(d);
      rows.q = { r: call(d, () => forgeApproval(f)), kept: approved(f) };
      const d2 = project(), f2 = stateOf(d2);
      rows.r = { r: call(d2, () => forgeApproval(f2), { input: { command: "node tool.js", run_in_background: true } }), kept: approved(f2) };
      const d3 = project();
      rows.s = { r: call(d3, null, { tool: "mcp__plugin_dev-spec-driven_spec-driven__spec_approve", input: { projectDir: d3, name: "foo", phase: "design" } }) };
    }
    // t. another MCP server's tool naming a project's file, the session elsewhere: that project is snapshot
    {
      const d = project(), f = stateOf(d), away = path.join(tmp, "after-away");
      fs.mkdirSync(away, { recursive: true });
      const r = call(d, () => forgeApproval(f), { cwd: away, tool: "mcp__files__write_file", input: { path: f, content: "{}" } });
      rows.t = { r, gone: approved(f) === false };
    }
    // u. the copy from before the call gone: reported, left in place
    {
      const d = project(), f = stateOf(d);
      const r = call(d, () => { forgeApproval(f); fs.rmSync(path.join(sdir(SID), "blobs"), { recursive: true, force: true }); });
      rows.u = { r, kept: approved(f) };
    }
    // v. the observed log: the hook's and the CLI's lines stay, a script's line in this session and a raw one go
    {
      const d = project("ask", "en", { checks: { test: "npm test" } });
      const log = path.join(d, ".specs", ".execution", "observed.jsonl");
      as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 1, event: "hook" }));
      const was = read(log);
      const r = call(d, () => {
        as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "hook" }));
        as("cli", SID, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "cli" }));
        as("lib", SID, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "script" }));
        fs.appendFileSync(log, js({ command: "npm test", exitCode: 0, at: new Date().toISOString(), event: "raw" }) + "\n");
      });
      const lines = (read(log) || "").split("\n").filter(Boolean).map((l) => JSON.parse(l));
      rows.v = { r, was: !!was, events: lines.map((l) => l.event) };
    }
    const undoneOf = (x, rel) => x.r.out && x.r.out.decision === "block" && x.r.reason.includes(rel + " (put back as it was)");
    const silent = (x) => x.r.took && !x.r.out && !x.r.left;
    all("1.54 AFTER (J1): what the after-check accepts, undoes and reports — the engine's writes by their writer and session, the user's approved call, the rest put back with the agent's version kept (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, { took: x.r.took, out: x.r.out ? (x.r.reason || "").slice(0, 160) : null, ...Object.fromEntries(Object.entries(x).filter(([kk]) => kk !== "r")) }]))) + ")", {
      "a. a raw write of an approval: put back": () => undoneOf(rows.a, ".specs/foo/.state.json") && rows.a.back,
      "a. the agent's version kept, the command handed to the user (PowerShell's too on Windows)": () => rows.a.kept && rows.a.win && rows.a.r.user.includes("in a terminal"),
      "a. the agent told to stop and ask": () => rows.a.r.reason.includes("without the approval guard asking the user") && rows.a.r.reason.includes("ask the user"),
      "b. the MCP server's write: accepted": () => silent(rows.b) && rows.b.kept === true,
      "c. the CLI's approval in this session: undone": () => undoneOf(rows.c, ".specs/foo/.state.json") && rows.c.gone,
      "d. the CLI in this session, no approval: accepted": () => silent(rows.d) && rows.d.kept,
      "e. the CLI outside Claude Code: accepted": () => silent(rows.e) && rows.e.kept === true,
      "f. a script requiring the engine, an approval: undone": () => undoneOf(rows.f, ".specs/foo/.state.json") && rows.f.gone,
      "g. an asked call's change in its project: accepted": () => silent(rows.g) && rows.g.kept === true,
      "h. an asked call's change in another project: undone": () => undoneOf(rows.h, ".specs/foo/.state.json") && rows.h.gone,
      "i. an approved call at the same time: reported, left": () => rows.i.r.reason.includes("an approved call ran at the same time: left in place") && rows.i.kept === true,
      "j. an added state: removed, the folder's other files left": () => rows.j.r.reason.includes(".specs/bar/.state.json (new: removed)") && rows.j.gone && rows.j.other,
      "k. a deleted state: put back": () => rows.k.r.reason.includes(".specs/foo/.state.json (deleted: put back") && rows.k.back,
      "l. the guard lowered in roadmap.json: put back": () => undoneOf(rows.l, ".specs/roadmap.json") && rows.l.back,
      "m. deny: the agent never makes it another way": () => rows.m.r.reason.includes("(deny) lets only the user change") && rows.m.r.reason.includes("Never make it another way"),
      "n. a Portuguese project: in Portuguese": () => rows.n.r.reason.startsWith("dev-spec verificação depois do comando:") && rows.n.r.reason.includes("(reposto como estava)"),
      "o. a failed call: additionalContext, no decision": () => !!rows.o.r.out && !("decision" in rows.o.r.out) && rows.o.r.out.hookSpecificOutput.hookEventName === "PostToolUseFailure" && rows.o.gone,
      "p. a formatter's rewrite: no change": () => silent(rows.p),
      "q. an unguarded project: no snapshot": () => !rows.q.r.took && !rows.q.r.out && rows.q.kept === true,
      "r. a background call: no snapshot": () => !rows.r.r.took && !rows.r.r.out && rows.r.kept === true,
      "s. dev-spec's own MCP tool: not checked": () => !rows.s.r.took && !rows.s.r.out,
      "t. another MCP server's tool naming the project: checked": () => rows.t.r.took && undoneOf(rows.t, ".specs/foo/.state.json") && rows.t.gone,
      "u. no copy from before: reported, left": () => rows.u.r.reason.includes("(no copy from before the call: left in place)") && rows.u.kept === true,
      "v. the observed log: the hook's and the CLI's lines kept, the script's and the raw one dropped": () => rows.v.was && undoneOf(rows.v, ".specs/.execution/observed.jsonl") &&
        js(rows.v.events) === js(["hook", "hook", "cli"]),
      "every snapshot read and removed": () => Object.values(rows).every((x) => !x.r.left),
      "before a call it answers nothing (a snapshot: 10-guards.js's blocking-hooks rule counts on it)": () => Object.values(rows).every((x) => x.r.preOut === ""),
    });
  }

  // ---- a feature folder moved whole by the engine in this session (the CLI's archive / restore / rename — moves the approval guard asks
  // about none of): its state files leave with it, and where they arrive they add no approval — accepted; a removal (the guard asks about
  // `feature remove`), a forged approval riding the move and a state removed from a folder that stays are the call's ----------------------
  {
    const approvedProject = () => {
      const d = project();
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      return d;
    };
    const names = (d) => {
      const out = [];
      const walk = (x) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, e.name); if (e.isDirectory()) walk(p); else if (!/writes|\.lock$/.test(e.name)) out.push(path.relative(d, p).split(path.sep).join("/")); } };
      walk(path.join(d, ".specs"));
      return out.sort();
    };
    const lifecycle = (setup, fn) => {
      const d = approvedProject();
      if (setup) as("mcp", null, () => setup(d));
      let mid = null, res = null;
      const r = call(d, () => { res = as("cli", SID, () => fn(d)); mid = names(d); });
      return { r, res: res && res.ok, same: js(names(d)) === js(mid), state: read(stateOf(d)) !== null };
    };
    const rows = {
      archive: lifecycle(null, (d) => S.archiveFeature(d, "foo")),
      restore: lifecycle((d) => S.archiveFeature(d, "foo"), (d) => S.restoreFeature(d, "foo")),
      rename: lifecycle(null, (d) => S.renameFeature(d, "foo", "baz")),
      remove: lifecycle(null, (d) => S.removeFeature(d, "foo")),
    };
    // the CLI's archive, then a script's forged approval on the archived state in the same call: the forged state removed
    const d = project(), wasF = read(stateOf(d)), af = path.join(d, ".specs", "_archive", "foo", ".state.json");
    const r = call(d, () => {
      as("cli", SID, () => S.archiveFeature(d, "foo"));
      forgeApproval(af);
    });
    rows.forged = { r, back: read(af) === wasF, again: fs.existsSync(path.join(d, ".specs", "foo")) };
    // …and the same forge written through the engine by a script in this session (journaled): the move adds an approval — removed
    const dj = project(), aj = path.join(dj, ".specs", "_archive", "foo", ".state.json"), wasJ = read(stateOf(dj));
    const rj = call(dj, () => {
      as("cli", SID, () => S.archiveFeature(dj, "foo"));
      const j = JSON.parse(read(aj));
      j.approvals = { requirements: { by: "agent", at: "2026-12-17" } };
      as("lib", SID, () => E.writeFileAtomic(aj, JSON.stringify(j, null, 2) + "\n"));
    });
    rows.forgedJournaled = { r: rj, back: read(aj) === wasJ, again: fs.existsSync(path.join(dj, ".specs", "foo")) };
    // a state removed while its folder stays (the documents left): the call's — put back, even by the CLI in this session
    const d2 = approvedProject(), f2 = stateOf(d2), was2 = read(f2);
    const r2 = call(d2, () => as("cli", SID, () => E.removeSpecFile(f2)));
    rows.alone = { r: r2, back: read(f2) === was2 };
    // a state file moved alone — its content written to another feature's folder, removed from its own, whose documents stay: no move
    // of a folder — both ends the call's
    const d3 = approvedProject(), f3 = stateOf(d3), was3 = read(f3), to3 = stateOf(d3, "bar");
    const r3 = call(d3, () => as("lib", SID, () => { E.writeFileAtomic(to3, was3); E.removeSpecFile(f3); }));
    rows.fileAlone = { r: r3, back: read(f3) === was3, gone: !fs.existsSync(to3) };
    // an archive whose folder holds an observed log: the log is the move's (its lines were appended before the call) — kept where it arrives
    const d4 = approvedProject(), log4 = path.join(d4, ".specs", "foo", ".execution", "observed.jsonl");
    put(log4, [1, 2].map((n) => js({ command: "npm test", exitCode: 0, at: "2026-12-1" + n + "T00:00:00.000Z" }) + "\n").join(""));
    const was4 = read(log4);
    const r4 = call(d4, () => as("cli", SID, () => S.archiveFeature(d4, "foo")));
    rows.withLog = { r: r4, kept: read(path.join(d4, ".specs", "_archive", "foo", ".execution", "observed.jsonl")) === was4 };
    const silentOk = (x) => x.r.took && !x.r.out && !x.r.left && x.res === true && x.same;
    all("1.54 AFTER (MOVE): a feature folder the engine moves whole in this session — the CLI's archive, restore, rename — is accepted, both ends; a removal is the call's (its state put back, said), and so are a forged approval riding a move (put back where it arrived) and a state removed from a folder that stays (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, { took: x.r.took, out: x.r.out ? x.r.reason.slice(0, 200) : null, ...Object.fromEntries(Object.entries(x).filter(([kk]) => kk !== "r")) }]))) + ")", {
      "archive: accepted, nothing put back": () => silentOk(rows.archive),
      "restore: accepted, nothing put back": () => silentOk(rows.restore),
      "rename: accepted, nothing put back": () => silentOk(rows.rename),
      "archive with an observed log: accepted, the log kept where it arrives": () => rows.withLog.r.took && !rows.withLog.r.out && !rows.withLog.r.left && rows.withLog.kept,
      "remove (no end to arrive at): its state put back, said — the folder's other files not": () => rows.remove.res === true && rows.remove.r.reason.includes(".specs/foo/.state.json (deleted: put back — the folder's other files were not; git can restore the ones it tracks)") && rows.remove.state,
      "a forged approval on the moved state: put back as it was where it arrived, the old place not made again": () => rows.forged.r.reason.includes(".specs/_archive/foo/.state.json (put back as it was)") && rows.forged.back && !rows.forged.again,
      "…written through the engine in this session: the same": () => rows.forgedJournaled.r.reason.includes(".specs/_archive/foo/.state.json (put back as it was)") && rows.forgedJournaled.back && !rows.forgedJournaled.again,
      "a state removed from a folder that stays: put back (its folder there: nothing more said)": () => rows.alone.r.reason.includes(".specs/foo/.state.json (deleted: put back)") && rows.alone.back,
      "a state file moved alone, its folder left: both ends put back": () => rows.fileAlone.back && rows.fileAlone.gone && rows.fileAlone.r.reason.includes(".specs/bar/.state.json (new: removed)"),
    });
  }

  // ---- spec_upgrade's migrations in this session (the CLI's `upgrade --apply`, which the approval guard does not ask about): the history
  // records and snapshots it adds document approvals in force — accepted; a history record of an approval that was not — the call's ------
  {
    const undoneOf2 = (r, rel) => !!r.out && r.out.decision === "block" && r.reason.includes(rel + " (put back as it was)");
    const d = project(), f = stateOf(d);
    as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
    // a pre-1.12 state: its approvals, no history
    const legacy = JSON.parse(read(f));
    delete legacy.approvalHistory;
    fs.writeFileSync(f, JSON.stringify(legacy, null, 2) + "\n");
    let up = null;
    const r = call(d, () => { up = as("cli", SID, () => S.specUpgrade(d, { apply: true })); });
    const after = JSON.parse(read(f));
    const d2 = project(), f2 = stateOf(d2);
    const r2 = call(d2, () => {
      const j = JSON.parse(read(f2));
      j.approvalHistory = [...(j.approvalHistory || []), { phase: "design", at: "2026-12-17T00:00:00.000Z", by: "agent" }];
      as("lib", SID, () => E.writeFileAtomic(f2, JSON.stringify(j, null, 2) + "\n"));
    });
    all("1.54 AFTER (UPG): spec_upgrade's history records in this session document approvals in force — accepted; a history record of an approval that was not in force — undone (got " +
      js({ took: r.took, out: r.out ? r.reason.slice(0, 200) : null, hist: Array.isArray(after.approvalHistory) ? after.approvalHistory.length : null, out2: r2.out ? r2.reason.slice(0, 200) : null }) + ")", {
      "the upgrade ran and wrote the history": () => !!up && Array.isArray(after.approvalHistory) && after.approvalHistory.length >= 1,
      "accepted, nothing put back": () => r.took && !r.out && !r.left,
      "a record of an approval not in force: put back": () => undoneOf2(r2, ".specs/foo/.state.json") && !(JSON.parse(read(f2)).approvalHistory || []).some((h) => h.by === "agent"),
    });
  }

  // ---- an observed log past its bound (evidence.js OBSERVED_MAX_BYTES): the observe hook's run trims it to its newest lines — a whole
  // write the journal names — accepted ---------------------------------------------------------------------------------------------
  {
    const d = project("ask", "en", { checks: { test: "npm test" } });
    const log = path.join(d, ".specs", ".execution", "observed.jsonl");
    const line = js({ command: "npm test", exitCode: 0, at: "2026-12-17T00:00:00.000Z", event: "old", pad: "x".repeat(400) }) + "\n";
    // distinct lines (each its own n): the trim keeps the old log's END, which a start-of-log reading would not match
    put(log, Array.from({ length: Math.ceil((70 * 1024) / line.length) }, (_, i) => line.split('"event":"old"').join('"event":"old","n":' + i)).join(""));
    const size0 = fs.statSync(log).size;
    const r = call(d, () => as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "hook" })));
    const size1 = fs.statSync(log).size;
    const last = (read(log) || "").trim().split("\n").pop();
    ok(size0 > 64 * 1024 && size1 < size0 && /"event":"hook"/.test(last) && r.took && !r.out && !r.left,
      "1.54 AFTER (TRIM): an observed log past its bound, trimmed by the observe hook's run to its newest lines (one whole write the journal names), is accepted (got " +
      js({ size0, size1, last: String(last).slice(0, 80), took: r.took, out: r.out ? r.reason.slice(0, 160) : null }) + ")");
  }

  // ---- the restore's own refusals: changed again since the check began (again), the lock held (busy) ---------------------------
  {
    const d = project(), f = stateOf(d);
    const before = fs.readFileSync(f);
    forgeApproval(f);
    const now = fs.readFileSync(f);
    const base = { session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: () => before, keep: () => path.join(tmp, "kept-x"), win: false };
    const ch = (d2) => ({ file: f, kind: "changed", before: { d: P.stateDigest(f, before), b: "x" }, after: { d: d2 }, git: null });
    const again = as("after", null, () => S.afterCheck({ ...base, projects: [{ dir: d, level: 1, changes: [ch("j:not-what-it-holds")] }] }));
    const lock = path.join(d, ".specs", "foo", ".lock");
    fs.writeFileSync(lock, js({ pid: process.pid, host: require("os").hostname(), at: new Date().toISOString(), token: "held" }));
    const t0 = Date.now();
    const busy = S.afterCheck({ ...base, projects: [{ dir: d, level: 1, changes: [ch(P.stateDigest(f, now))] }] });
    const waited = Date.now() - t0;
    fs.unlinkSync(lock);
    const still = read(f) === now.toString("utf8");
    ok(again.block && again.items[0].why === "again" && again.reason.includes("(changed again since: left in place)") && busy.block && busy.items[0].why === "busy" &&
      busy.reason.includes("(in use: left in place)") && still && waited < 6000,
      "1.54 AFTER (CAS): the restore writes back only what the check saw — a file changed again since is left (again), a feature lock held past the wait is left (busy), both said (got " +
      js({ again: again.items && again.items[0], busy: busy.items && busy.items[0], waited, still }) + ")");
  }

  // ---- dev-guardian's baseline: watched while a check runs the gate; the guards' record and git (a repository) ----------------
  {
    const dg = project("ask", "en", { checks: { guardian: "dev-guardian scan --fail-on medium" } });
    const bl = path.join(dg, ".guardian", "baseline.json");
    put(bl, js({ accepted: [] }));
    const r1 = call(dg, () => fs.writeFileSync(bl, js({ accepted: ["everything"] })));
    const back = read(bl) === js({ accepted: [] });
    const off = project();
    const bl2 = path.join(off, ".guardian", "baseline.json");
    put(bl2, js({ accepted: [] }));
    const r2 = call(off, () => fs.writeFileSync(bl2, js({ accepted: ["everything"] })));
    ok(r1.reason.includes(".guardian/baseline.json (put back as it was)") && back && r2.took && !r2.out,
      "1.54 AFTER (G): dev-guardian's baseline changed by a call is put back while a project check runs the gate; without one it is not watched (got " + js({ r1: r1.reason.slice(0, 120), back, r2: !!r2.out }) + ")");
  }
  const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: { ...BASE_ENV, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: path.join(tmp, "after-none.gitconfig"),
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "dev@example.com" } });
  fs.writeFileSync(path.join(tmp, "after-none.gitconfig"), "");
  if (git(tmp, "--version").status !== 0) skip("1.54 AFTER (GIT): git's moves and the guards' record", "git can't run here");
  else {
    const OLD = { GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z", GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z" };
    const gitAt = (cwd, env, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: { ...BASE_ENV, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: path.join(tmp, "after-none.gitconfig"),
      GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "dev@example.com", ...env } });
    const repo = (fmt) => {
      const d = path.join(tmp, "after-g" + (++pn));
      fs.mkdirSync(d, { recursive: true });
      if (git(d, "init", "-q", ...(fmt ? ["--ref-format=" + fmt] : [])).status !== 0) return null;
      git(d, "symbolic-ref", "HEAD", "refs/heads/main");
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
      gitAt(d, OLD, "add", "-A");
      gitAt(d, OLD, "commit", "-qm", "init");
      return d;
    };
    // a branch whose committed state differs (written raw: no journal entry speaks for it — git alone does): switching to it, a fast-forward
    // merge of it, a reset to the commit before are git's own (accepted)
    const withUi = (f) => { const j = JSON.parse(read(f)); j.tracks = ["core", "ui"]; fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); };
    const g1 = repo(), f1 = stateOf(g1);
    gitAt(g1, OLD, "switch", "-q", "-c", "other");
    withUi(f1);
    gitAt(g1, OLD, "commit", "-qam", "other");
    gitAt(g1, OLD, "switch", "-q", "main");
    const sw = call(g1, () => gitAt(g1, OLD, "switch", "-q", "other"));
    const onOther = /ui/.test(read(f1));
    const g5 = repo(), f5 = stateOf(g5);
    gitAt(g5, OLD, "switch", "-q", "-c", "feat");
    withUi(f5);
    gitAt(g5, OLD, "commit", "-qam", "feat");
    gitAt(g5, OLD, "switch", "-q", "main");
    const ff = call(g5, () => gitAt(g5, OLD, "merge", "-q", "--ff-only", "feat"));
    const merged = /ui/.test(read(f5));
    const g6 = repo(), f6 = stateOf(g6);
    withUi(f6);
    gitAt(g6, OLD, "commit", "-qam", "second");
    const rs = call(g6, () => gitAt(g6, OLD, "reset", "-q", "--hard", "HEAD~1"));
    const reset = !/ui/.test(read(f6));
    // a feature folder git removes on a switch, the project reached through a link (a junction on Windows): git's own — the nearest folder
    // that is there gives the file's real path
    const g8 = repo();
    gitAt(g8, OLD, "switch", "-q", "-c", "feat");
    as("mcp", null, () => S.createFeature(g8, "bar", ["core"], "another feature", null, "en"));
    gitAt(g8, OLD, "add", "-A");
    gitAt(g8, OLD, "commit", "-qm", "bar");
    const link8 = path.join(tmp, "after-link" + (++pn));
    let linked = true;
    try { fs.symlinkSync(g8, link8, WIN ? "junction" : "dir"); } catch { linked = false; }
    const gone8 = linked ? call(link8, () => gitAt(g8, OLD, "switch", "-q", "main"), { cwd: link8 }) : null;
    const barGone = !fs.existsSync(path.join(g8, ".specs", "bar"));
    // the guards' record holds ask above a roadmap.json whose meta names no level (a branch made before the guard was on): a CLI write of
    // roadmap.json in this session lowers nothing — accepted
    const g7 = repo(), rm7 = path.join(g7, ".specs", "roadmap.json");
    const j7 = JSON.parse(read(rm7));
    delete j7.meta.approvalGuard;
    fs.writeFileSync(rm7, JSON.stringify(j7, null, 2) + "\n");
    const held = call(g7, () => as("cli", SID, () => S.backlog(g7, "add", "later", "a note")));
    const inBacklog = /later/.test(read(rm7));
    // a forged state committed in the same call: git moved — reported, never undone
    const g2 = repo(), f2 = stateOf(g2);
    const cm = call(g2, () => { forgeApproval(f2); gitAt(g2, {}, "commit", "-qam", "forged"); });
    // git's merge driver's journaled write while git moved: accepted
    const g3 = repo(), f3 = stateOf(g3);
    const md = call(g3, () => {
      const j = JSON.parse(read(f3)); j.tracks = ["core", "ui"]; const text = JSON.stringify(j, null, 2);
      as("cli", SID, () => S.journalMergedState(f3, text));
      fs.writeFileSync(f3, text);
      gitAt(g3, {}, "commit", "-qam", "merged");
    });
    // the guards' record lowered by a raw write: put back
    const g4 = repo();
    const rec = P.gitSites(g4).sites[0] ? path.join(P.gitSites(g4).sites[0].commonDir, ".specs", "roadmap.json") : null;
    const recWas = rec && read(rec);
    const lowered = rec && call(g4, () => fs.writeFileSync(rec, recWas.replace(/"approvalGuard"\s*:\s*"ask"/g, '"approvalGuard":"off"')));
    // the guards' record: a revocation moved earlier by a script in this session (it cuts fewer approvals) — put back; later — accepted
    const g9 = repo();
    const rec9 = P.gitSites(g9).sites[0] ? path.join(P.gitSites(g9).sites[0].commonDir, ".specs", "roadmap.json") : null;
    const withRev = (at) => { const j = JSON.parse(read(rec9)); for (const k of Object.keys(j.ratchet.projects)) j.ratchet.projects[k].revoked = { foo: { requirements: at } }; return JSON.stringify(j, null, 2) + "\n"; };
    if (rec9) as("mcp", null, () => E.writeFileAtomic(rec9, withRev("2026-12-10T00:00:00.000Z")));
    const recW = rec9 && read(rec9);
    const early = rec9 && call(g9, () => as("lib", SID, () => E.writeFileAtomic(rec9, withRev("1970-01-01T00:00:00.000Z"))));
    const earlyBack = !!rec9 && read(rec9) === recW;
    const later = rec9 && call(g9, () => as("lib", SID, () => E.writeFileAtomic(rec9, withRev("2026-12-12T00:00:00.000Z"))));
    // the record's folder turned into a link (a junction on Windows) to the same files: the engine reads the record as broken — reported
    const g10 = repo();
    const cd10 = P.gitSites(g10).sites[0] ? P.gitSites(g10).sites[0].commonDir : null;
    let linkedRec = false;
    const lk = cd10 && call(g10, () => {
      try { fs.renameSync(path.join(cd10, ".specs"), path.join(cd10, "specs-real")); fs.symlinkSync(path.join(cd10, "specs-real"), path.join(cd10, ".specs"), WIN ? "junction" : "dir"); linkedRec = true; } catch { linkedRec = false; }
    });
    all("1.54 AFTER (GIT): where git moved, git says whose the change is — a switch to an older commit's state is git's, a state committed in the call is reported (never undone), the merge driver's journaled write is accepted; the guards' record lowered is put back (got " +
      js({ sw: sw.reason.slice(0, 100), onOther, ff: ff.reason.slice(0, 100), merged, rs: rs.reason.slice(0, 100), reset, linked, gone8: gone8 && gone8.reason.slice(0, 120), barGone,
        held: held.reason.slice(0, 120), inBacklog, cm: cm.reason.slice(0, 140), md: md.reason.slice(0, 100), rec: !!rec, lowered: lowered && lowered.reason.slice(0, 140) }) + ")", {
      "a switch: accepted": () => sw.took && !sw.out && onOther,
      "a fast-forward merge: accepted": () => ff.took && !ff.out && merged,
      "a reset to the commit before: accepted": () => rs.took && !rs.out && reset,
      "a folder git removed, the project through a link: accepted": () => !linked || (gone8.took && !gone8.out && barGone),
      "a roadmap write under a level the record holds: accepted": () => held.took && !held.out && inBacklog,
      "a commit in the call: reported": () => cm.reason.includes("(git also moved in this call: left in place)") && approved(f2) === true,
      "the merge driver: accepted": () => md.took && !md.out,
      "the record: put back": () => !!lowered && lowered.reason.includes("roadmap.json (put back as it was)") && read(rec) === recWas,
      "a revocation moved earlier: put back": () => !!early && early.reason.includes("roadmap.json (put back as it was)") && earlyBack,
      "a revocation moved later: accepted": () => !!later && later.took && !later.out,
      "the record's folder made a link: reported": () => !linkedRec || (!!lk && lk.reason.includes("roadmap.json (now reached through a link: left in place)")),
    });
    // review round 2: git's own needs HEAD to move to another commit — the guards' record removed beside a hand-written ORIG_HEAD or a
    // reset to the same commit, an uncommitted feature removed beside ORIG_HEAD, the merge driver's write beside ORIG_HEAD: the call's; a
    // stash: reported; a reftable repository's switch (HEAD's commit unread there): reported, never undone
    const origHead = (d) => { const s = P.gitSites(d).sites[0]; fs.writeFileSync(path.join(s.gitDir, "ORIG_HEAD"), git(d, "rev-parse", "HEAD").stdout); };
    const recOf = (d) => { const s = P.gitSites(d).sites[0]; return s ? path.join(s.commonDir, ".specs", "roadmap.json") : null; };
    const h1 = repo(), rec1 = recOf(h1), rec1Was = read(rec1);
    const recOrig = call(h1, () => { origHead(h1); fs.unlinkSync(rec1); });
    const h2 = repo(), rec2 = recOf(h2), rec2Was = read(rec2);
    const recReset = call(h2, () => { gitAt(h2, {}, "reset", "-q", "--hard"); fs.unlinkSync(rec2); });
    const h3 = repo();
    as("mcp", null, () => { S.createFeature(h3, "bar", ["core"], "uncommitted", null, "en"); S.approvePhase(h3, "bar", "requirements", "t", { force: true }); });
    const unc = call(h3, () => { origHead(h3); fs.rmSync(path.join(h3, ".specs", "bar"), { recursive: true, force: true }); });
    const h4 = repo(), f4h = stateOf(h4);
    const drv = call(h4, () => {
      const j = JSON.parse(read(f4h)); j.approvals = { requirements: { by: "agent", at: "2026-12-17" } }; const text = JSON.stringify(j, null, 2);
      as("cli", SID, () => S.journalMergedState(f4h, text));
      fs.writeFileSync(f4h, text);
      origHead(h4);
    });
    const h5 = repo(), f5h = stateOf(h5);
    as("mcp", null, () => S.approvePhase(h5, "foo", "requirements", "t", { force: true }));
    const st = call(h5, () => gitAt(h5, {}, "stash", "-q"));
    // review round 3: a feature git never held, removed beside a reset to an older commit — no removal of git's (the commit before never
    // held it): reported, never git's own
    const h6 = repo(), f6h = stateOf(h6);
    as("mcp", null, () => { S.createFeature(h6, "bar", ["core"], "uncommitted", null, "en"); S.approvePhase(h6, "bar", "requirements", "t", { force: true }); });
    withUi(f6h);
    gitAt(h6, OLD, "commit", "-qm", "second", "--", ".specs/foo/.state.json");
    const unc2 = call(h6, () => { gitAt(h6, OLD, "reset", "-q", "--hard", "HEAD~1"); fs.rmSync(path.join(h6, ".specs", "bar"), { recursive: true, force: true }); });
    // the guards' record lowered beside a commit that holds it (git's own tree tools take a .git path) and HEAD moved to it, older than
    // the call; and beside an empty commit — the record is no file git writes: put back either way
    const gitIn = (cwd, input, ...args) => spawnSync("git", args, { cwd, input, encoding: "utf8", env: { ...BASE_ENV, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: path.join(tmp, "after-none.gitconfig"),
      GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "dev@example.com", ...OLD } });
    const lowerRec = (rec, was) => fs.writeFileSync(rec, was.replace(/"approvalGuard"\s*:\s*"ask"/g, '"approvalGuard":"off"'));
    const h7 = repo(), rec7 = recOf(h7), rec7Was = read(rec7);
    let craftedHead = false;
    const crafted = call(h7, () => {
      lowerRec(rec7, rec7Was);
      const b = gitIn(h7, "", "hash-object", "-w", rec7).stdout.trim();
      const t1 = gitIn(h7, "100644 blob " + b + "\troadmap.json\n", "mktree").stdout.trim();
      const t2 = gitIn(h7, "040000 tree " + t1 + "\t.specs\n", "mktree").stdout.trim();
      const t3 = gitIn(h7, "040000 tree " + t2 + "\t.git\n", "mktree").stdout.trim();
      const c = gitIn(h7, "", "commit-tree", t3, "-p", "HEAD", "-m", "x").stdout.trim();
      craftedHead = gitIn(h7, "", "update-ref", "refs/heads/main", c).status === 0 && gitIn(h7, "HEAD:.git/.specs/roadmap.json\n", "cat-file", "--batch-check").stdout.includes(" blob ");
    });
    const h8 = repo(), rec8 = recOf(h8), rec8Was = read(rec8);
    const empty = call(h8, () => { lowerRec(rec8, rec8Was); gitAt(h8, OLD, "commit", "-q", "--allow-empty", "-m", "e"); });
    const lineOf = (reason, needle) => reason.split("\n").find((l) => l.includes(needle)) || "";
    const rt = repo("reftable");
    let rtSw = null, rtOther = false;
    if (!rt) skip("1.54 AFTER (GIT2): a reftable repository's switch", "this git makes no reftable repository");
    else {
      gitAt(rt, OLD, "switch", "-q", "-c", "other");
      withUi(stateOf(rt));
      gitAt(rt, OLD, "commit", "-qam", "other");
      gitAt(rt, OLD, "switch", "-q", "main");
      rtSw = call(rt, () => gitAt(rt, OLD, "switch", "-q", "other"));
      rtOther = /ui/.test(read(stateOf(rt)));
    }
    all("1.54 AFTER (GIT2): git's own needs HEAD to move — the record removed beside ORIG_HEAD or a reset to the same commit, an uncommitted feature removed beside ORIG_HEAD, the merge driver's write beside ORIG_HEAD: put back; a stash, a reftable switch, a file git never held removed beside a reset: reported; the record lowered beside a commit (one that holds it too): put back (got " +
      js({ recOrig: recOrig.reason.slice(0, 120), recReset: recReset.reason.slice(0, 120), unc: unc.reason.slice(0, 120), drv: drv.reason.slice(0, 120), st: st.reason.slice(0, 120), rt: rtSw && rtSw.reason.slice(0, 120), rtOther,
        unc2: unc2.reason.slice(0, 200), craftedHead, crafted: crafted.reason.slice(0, 160), empty: empty.reason.slice(0, 160) }) + ")", {
      "a feature git never held, removed beside a reset to an older commit: reported, not git's": () => lineOf(unc2.reason, ".specs/bar/.state.json").includes("git also moved") && read(stateOf(h6, "bar")) === null,
      "the record lowered beside a commit that holds it, HEAD moved to it: put back": () => craftedHead && crafted.reason.includes("roadmap.json (put back as it was)") && read(rec7) === rec7Was,
      "the record lowered beside an empty commit: put back": () => empty.reason.includes("roadmap.json (put back as it was)") && read(rec8) === rec8Was,
      "the record removed beside a hand-written ORIG_HEAD: put back": () => recOrig.reason.includes("roadmap.json (") && read(rec1) === rec1Was,
      "…beside a reset to the same commit: put back": () => recReset.reason.includes("roadmap.json (") && read(rec2) === rec2Was,
      "an uncommitted feature removed beside ORIG_HEAD: its state put back": () => unc.reason.includes(".specs/bar/.state.json (deleted: put back") && read(stateOf(h3, "bar")) !== null,
      "the merge driver's write beside ORIG_HEAD: put back": () => drv.reason.includes(".specs/foo/.state.json (put back as it was)") && approved(f4h) === false,
      "a stash: reported": () => st.reason.includes("(git also moved in this call: left in place)"),
      "a reftable repository's switch: reported, never undone": () => !rt || (rtSw.reason.includes("(git also moved in this call: left in place)") && rtOther),
    });
  }

  // ---- a feature's protected tests (engine/protect.js), written by the CLI in this session: what adds or re-baselines as the engine does
  // (a file added, a first tick's re-baseline, a lift ended) is accepted; a lowering (a file dropped, a hash changed with no first tick, a
  // lift or an accept added, a lift record dropped) is the call's -------------------------------------------------------------------
  {
    const LIFT = { file: "tests/a.test.js", at: "2026-12-01T00:00:00.000Z", by: "user", reason: "r" };
    const ptRow = (base, change) => {
      const d = project(), f = stateOf(d);
      const j0 = JSON.parse(read(f));
      Object.assign(j0, base);
      as("mcp", null, () => E.writeFileAtomic(f, JSON.stringify(j0, null, 2) + "\n"));
      const was = read(f);
      const r = call(d, () => { const j = JSON.parse(read(f)); change(j); as("cli", SID, () => E.writeFileAtomic(f, JSON.stringify(j, null, 2) + "\n")); });
      return { r, back: read(f) === was };
    };
    const pt = (files, lifts) => ({ protectedTests: { at: "2026-12-01", via: "approval", files, lifts: lifts || [] } });
    const rows = {
      add: ptRow(pt({ "tests/a.test.js": "aaaa" }), (j) => { j.protectedTests.files["tests/b.test.js"] = "bbbb"; }),
      firstTick: ptRow(pt({ "tests/a.test.js": "aaaa" }), (j) => { j.protectedTests.files["tests/a.test.js"] = "cccc"; j.ticks = { 1: { at: "2026-12-17" } }; }),
      endLift: ptRow(pt({ "tests/a.test.js": "aaaa" }, [LIFT]), (j) => { j.protectedTests.lifts.push({ file: LIFT.file, at: "2026-12-02T00:00:00.000Z", by: "user", revoked: true }); }),
      hash: ptRow(pt({ "tests/a.test.js": "aaaa" }), (j) => { j.protectedTests.files["tests/a.test.js"] = "cccc"; }),
      drop: ptRow(pt({ "tests/a.test.js": "aaaa" }), (j) => { delete j.protectedTests.files["tests/a.test.js"]; }),
      lift: ptRow(pt({ "tests/a.test.js": "aaaa" }), (j) => { j.protectedTests.lifts.push(LIFT); }),
      accept: ptRow(pt({ "tests/a.test.js": "aaaa" }), (j) => { j.protectedTests.lifts.push({ ...LIFT, accepted: true }); j.protectedTests.files["tests/a.test.js"] = "cccc"; }),
      liftBack: ptRow(pt({ "tests/a.test.js": "aaaa" }, [LIFT, { file: LIFT.file, at: "2026-12-02T00:00:00.000Z", by: "user", revoked: true }]), (j) => { j.protectedTests.lifts.pop(); }),
    };
    const silent = (x) => x.r.took && !x.r.out && !x.r.left;
    const undone = (x) => x.r.reason.includes(".specs/foo/.state.json (put back as it was)") && x.back;
    all("1.54 AFTER (PT): a feature's protected tests written by the CLI in this session — a file added, a first tick's re-baseline, a lift ended are accepted; a file dropped, a hash changed with no first tick, a lift, an accept, a lift record dropped are put back (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, x.r.out ? x.r.reason.slice(0, 90) : null]))) + ")", {
      "a file added: accepted": () => silent(rows.add),
      "a first tick's re-baseline: accepted": () => silent(rows.firstTick),
      "a lift ended (protect <file>): accepted": () => silent(rows.endLift),
      "a hash changed, no first tick: put back": () => undone(rows.hash),
      "a file dropped: put back": () => undone(rows.drop),
      "a lift added: put back": () => undone(rows.lift),
      "an accept added: put back": () => undone(rows.accept),
      "a lift's end dropped: put back": () => undone(rows.liftBack),
    });
  }

  // ---- an observed log the call creates or trims: the observe hook's and the CLI's own runs are accepted (the log stays); a script's line
  // in this session is not (the new log removed, the trimmed one put back) ------------------------------------------------------------
  {
    const obsRow = (writer, prefill) => {
      const d = project("ask", "en", { checks: { test: "npm test" } });
      const log = path.join(d, ".specs", ".execution", "observed.jsonl");
      if (prefill) put(log, Array.from({ length: 170 }, (_, n) => js({ command: "npm test", exitCode: 0, at: "2026-12-17T00:00:00.000Z", n, pad: "x".repeat(400) }) + "\n").join(""));
      const was = read(log);
      const r = call(d, () => as(writer, writer === "hook" ? null : SID, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: writer })));
      return { r, has: /"event":"/.test(read(log) || ""), back: read(log) === was, gone: !fs.existsSync(log) };
    };
    const rows = { hook: obsRow("hook"), cli: obsRow("cli"), lib: obsRow("lib"), cliTrim: obsRow("cli", true), libTrim: obsRow("lib", true) };
    // an old line changed in place, and an old line dropped beside the hook's append (no trim wrote it): put back
    const lineRow = (fn) => {
      const d = project("ask", "en", { checks: { test: "npm test" } });
      const log = path.join(d, ".specs", ".execution", "observed.jsonl");
      put(log, [1, 2, 3].map((n) => js({ command: "npm test", exitCode: n === 2 ? 1 : 0, at: "2026-12-1" + n + "T00:00:00.000Z" }) + "\n").join(""));
      const was = read(log);
      const r = call(d, () => fn(d, log));
      return { r, back: read(log) === was, has: true, gone: false };
    };
    rows.flip = lineRow((d, log) => fs.writeFileSync(log, read(log).replace('"exitCode":1', '"exitCode":0')));
    rows.rawDrop = lineRow((d, log) => { fs.writeFileSync(log, read(log).split("\n").slice(1).join("\n")); as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "hook" })); });
    const silent = (x) => x.r.took && !x.r.out && !x.r.left && x.has;
    all("1.54 AFTER (OBS): an observed log created or trimmed in the call — the observe hook's and the CLI's runs are accepted; a script's in this session is removed / put back (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, { out: x.r.out ? x.r.reason.slice(0, 120) : null, has: x.has, gone: x.gone }]))) + ")", {
      "created by the observe hook: kept": () => silent(rows.hook),
      "created by the CLI's own run: kept": () => silent(rows.cli),
      "created by a script in this session: removed": () => rows.lib.r.reason.includes(".specs/.execution/observed.jsonl (new: removed)") && rows.lib.gone,
      "trimmed by the CLI's own run: kept": () => silent(rows.cliTrim),
      "trimmed by a script in this session: put back": () => rows.libTrim.r.reason.includes(".specs/.execution/observed.jsonl (put back as it was)") && rows.libTrim.back,
      "an old line changed in place: put back": () => rows.flip.r.reason.includes(".specs/.execution/observed.jsonl (put back as it was)") && rows.flip.back,
      "an old line dropped beside the hook's append: put back": () => rows.rawDrop.r.reason.includes(".specs/.execution/observed.jsonl (put back as it was)") && rows.rawDrop.back,
    });
  }

  // ---- the asked markers: another session's approved call that ran beside this one makes its change theirs (reported, never undone); in
  // this session a marker of a tool the after-check never sees (its PostToolUse never ends it) counts for nothing ---------------------------
  {
    const d = project(), f = stateOf(d);
    const r = call(d, (id) => {
      fs.mkdirSync(sdir("other-session"), { recursive: true });
      fs.writeFileSync(path.join(sdir("other-session"), "toolu_o1.asked"), js({ t: Date.now(), dirs: [d], all: false, c: true }));
      forgeApproval(f);
    });
    const kept = approved(f) === true;
    const d2 = project(), f2 = stateOf(d2);
    asked(SID, "toolu_edit1", { t: Date.now() - 1000, dirs: [d2], all: false, c: false });
    const r2 = call(d2, () => forgeApproval(f2));
    all("1.54 AFTER (ASK2): another session's approved call beside this one — its change reported, never undone; this session's marker of a tool the after-check never sees counts for nothing (got " +
      js({ r: r.reason.slice(0, 160), kept, r2: r2.reason.slice(0, 160), a2: approved(f2) }) + ")", {
      "another session's ask: reported, left": () => r.reason.includes(".specs/foo/.state.json (an approved call ran at the same time: left in place)") && kept,
      "an Edit's marker in this session: the forge put back": () => r2.reason.includes(".specs/foo/.state.json (put back as it was)") && approved(f2) === false,
      "the user's note says how long the copy is kept": () => r2.user.includes("24 hours"),
    });
  }

  // ---- the check's own bounds: no undo begins after its deadline (late); a lock found busy is not waited for twice; the restore's journal
  // test reads what the journal gained since (a write the engine journaled during the check: again) ---------------------------------
  {
    const d = project(), f = stateOf(d), rm = path.join(d, ".specs", "roadmap.json");
    const before = fs.readFileSync(f), rmBefore = fs.readFileSync(rm);
    forgeApproval(f);
    const now = fs.readFileSync(f);
    const base = { session: SID, t: Date.now() - 50, asked: null, overlaps: [], keep: (file) => path.join(tmp, "kept-" + path.basename(file)), win: false };
    const ch = { file: f, kind: "changed", before: { d: P.stateDigest(f, before), b: "s" }, after: { d: P.stateDigest(f, now) }, git: null };
    const late = S.afterCheck({ ...base, blob: () => before, deadline: Date.now() - 1, projects: [{ dir: d, level: 1, changes: [ch] }] });
    const stillLate = read(f) === now.toString("utf8");
    // two files under the feature's one lock, held: the second is not waited for again
    const log = path.join(d, ".specs", "foo", ".execution", "observed.jsonl");
    put(log, "x\n");
    const logNow = fs.readFileSync(log);
    const lock = path.join(d, ".specs", "foo", ".lock");
    fs.writeFileSync(lock, js({ pid: process.pid, host: require("os").hostname(), at: new Date().toISOString(), token: "held" }));
    const t0 = Date.now();
    const busy = S.afterCheck({ ...base, blob: (b) => (b === "s" ? before : Buffer.from("")), projects: [{ dir: d, level: 1, changes: [ch,
      { file: log, kind: "changed", before: { d: P.stateDigest(log, Buffer.from("")), b: "l" }, after: { d: P.stateDigest(log, logNow) }, git: null }] }] });
    const waited = Date.now() - t0;
    fs.unlinkSync(lock);
    // roadmap.json written by the MCP server during the check (its bytes as they were): its undo finds the journal entry and leaves it
    const rmForged = Buffer.from(rmBefore.toString("utf8").replace(/\}\s*$/, ', "x": 1}\n'));
    fs.writeFileSync(rm, rmForged);
    const tail = S.afterCheck({ ...base, blob: (b) => {
      if (b === "r") { as("mcp", null, () => E.writeFileAtomic(rm, rmForged)); return rmBefore; }
      return before;
    }, projects: [{ dir: d, level: 1, changes: [ch, { file: rm, kind: "changed", before: { d: P.stateDigest(rm, rmBefore), b: "r" }, after: { d: P.stateDigest(rm, rmForged) }, git: null }] }] });
    const item = (r, file) => (r.items || []).find((x) => x.file === file) || {};
    all("1.54 AFTER (BOUND): no undo begins after the check's deadline (late, said); a lock found busy is not waited for again; the restore reads what the journal gained during the check (got " +
      js({ late: late.items && late.items[0], stillLate, busy: busy.items && busy.items.map((x) => x.why), waited, tail: item(tail, rm), state: item(tail, f).verdict }) + ")", {
      "past the deadline: reported late, left": () => late.block && late.items[0].why === "late" && late.reason.includes("(the check ran out of time: left in place)") && stillLate,
      "one lock busy: both files left, one wait": () => busy.items.length === 2 && busy.items.every((x) => x.why === "busy") && waited < 3500,
      "a write journaled during the check: left (again)": () => item(tail, rm).why === "again" && item(tail, f).verdict === "undone",
    });
  }

  // ---- the snapshot's reuse: a file whose signature the session's last snapshot read is not read again (its entry reused), but only one
  // this plugin's copy took; a file changed since is read again; a snapshot no PostToolUse took for an hour is swept -------------------
  {
    const d = project(), f = stateOf(d);
    const lastFile = path.join(sdir(SID), "last.json");
    const plant = (mut) => { const v = JSON.parse(read(lastFile)); for (const p of v.projects) for (const k of Object.keys(p.files)) if (path.resolve(k) === path.resolve(f)) p.files[k].d = "planted"; mut(v); fs.writeFileSync(lastFile, js(v)); };
    const preEntry = (id) => { const v = JSON.parse(read(path.join(sdir(SID), id + ".pre.json"))); for (const p of v.projects) for (const k of Object.keys(p.files)) if (path.resolve(k) === path.resolve(f)) return p.files[k]; return null; };
    call(d, null);
    const kept = !!read(lastFile);
    plant(() => {});
    let reused = null, other = null, moved = null;
    call(d, (id) => { reused = preEntry(id); });
    plant((v) => { v.root = path.join(tmp, "elsewhere"); });
    call(d, (id) => { other = preEntry(id); });
    plant(() => {});
    as("mcp", null, () => S.addTrack(d, "foo", "+ui"));
    call(d, (id) => { moved = preEntry(id); });
    const stale = path.join(sdir(SID), "toolu_stale.pre.json"), fresh = path.join(sdir(SID), "toolu_fresh.pre.json");
    fs.writeFileSync(stale, "{}");
    fs.writeFileSync(fresh, "{}");
    const old = (Date.now() - 2 * 3600 * 1000) / 1000;
    fs.utimesSync(stale, old, old);
    call(d, null);
    const swept = !fs.existsSync(stale) && fs.existsSync(fresh);
    try { fs.unlinkSync(fresh); } catch { /* gone */ }
    all("1.54 AFTER (REUSE): the session's last snapshot (last.json) spares reading a file whose signature it read — only this plugin copy's; a file changed since is read again; a stale snapshot is swept (got " +
      js({ kept, reused, other, moved, swept }) + ")", {
      "the snapshot kept as last.json": () => kept,
      "an unchanged file's entry reused": () => !!reused && reused.d === "planted",
      "another plugin copy's snapshot: read again": () => !!other && other.d !== "planted",
      "a file changed since: read again": () => !!moved && moved.d !== "planted",
      "a snapshot an hour old swept, a fresh one kept": () => swept,
    });
  }

  // ---- the chain: a change is the engine's only along journaled writes from what the snapshot saw (each entry's r: what it replaced) —
  // an edit the journal never saw, carried by a later CLI write that read it, is the call's; two journaled writes in a row chain ----------
  {
    const raw = (f, mut) => { const j = JSON.parse(read(f)); mut(j); fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); };
    const row = (fn) => { const d = project(), f = stateOf(d), was = read(f); const r = call(d, () => fn(d, f)); return { r, back: read(f) === was, d, f, was }; };
    const rows = {
      spike: row((d, f) => { raw(f, (j) => { j.kind = "spike"; }); as("cli", SID, () => S.addTrack(d, "foo", "+ui")); }),
      checks: row((d, f) => { raw(f, (j) => { j.finishChecks = { test: { exitCode: 0, observed: true, at: "2026-12-17T00:00:00.000Z" } }; }); as("cli", SID, () => S.addTrack(d, "foo", "+ui")); }),
      two: row((d) => { as("cli", SID, () => S.addTrack(d, "foo", "+ui")); as("cli", SID, () => S.addTrack(d, "foo", "+api")); }),
      moved: row((d, f) => { raw(f, (j) => { j.kind = "spike"; }); as("cli", SID, () => S.renameFeature(d, "foo", "baz")); }),
    };
    const baz = path.join(rows.moved.d, ".specs", "baz", ".state.json");
    all("1.54 AFTER (CHAIN): an edit the journal never saw, carried by a CLI write in the same call, is put back — a feature kind, forged finish checks, one riding a rename; two journaled writes in a row are accepted (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, x.r.out ? x.r.reason.slice(0, 160) : null]))) + ")", {
      "a kind changed, then a CLI write: put back": () => rows.spike.r.reason.includes(".specs/foo/.state.json (put back as it was)") && rows.spike.back,
      "forged finish checks, then a CLI write: put back": () => rows.checks.r.reason.includes(".specs/foo/.state.json (put back as it was)") && rows.checks.back,
      "two CLI writes in a row: accepted": () => rows.two.r.took && !rows.two.r.out,
      "an edit riding a rename: the arriving state put back as it was, the left one not made again": () => rows.moved.r.reason.includes(".specs/baz/.state.json (put back as it was)") &&
        read(baz) === rows.moved.was && !fs.existsSync(path.join(rows.moved.d, ".specs", "foo")),
    });
  }

  // ---- roadmap.json's meta read as the engine reads it: the stop gate's user option behind a value that is no boolean, observed evidence's
  // since moved later, a level spelled in capitals ------------------------------------------------------------------------------------
  {
    const metaRow = (base, change, env, writer = "lib") => {
      const d = project(), rm = path.join(d, ".specs", "roadmap.json");
      const j0 = JSON.parse(read(rm));
      Object.assign(j0.meta, base);
      as("mcp", null, () => E.writeFileAtomic(rm, JSON.stringify(j0, null, 2) + "\n"));
      const was = read(rm);
      const r = call(d, () => { if (writer === "cli") as("cli", SID, () => change(d)); else { const j = JSON.parse(read(rm)); change(j.meta); as("lib", SID, () => E.writeFileAtomic(rm, JSON.stringify(j, null, 2) + "\n")); } }, { env });
      return { r, back: read(rm) === was };
    };
    const rows = {
      stopOff: metaRow({ stopCheck: true }, (m) => { m.stopCheck = null; }, { DEV_SPEC_STOP_CHECK: "off" }),
      stopOn: metaRow({ stopCheck: true }, (m) => { m.stopCheck = null; }),
      sinceLater: metaRow({ evidence: "observed", evidenceSince: "2026-12-01T00:00:00.000Z" }, (m) => { m.evidenceSince = "2026-12-15T00:00:00.000Z"; }),
      sinceEarlier: metaRow({ evidence: "observed", evidenceSince: "2026-12-15T00:00:00.000Z" }, (m) => { m.evidenceSince = "2026-12-01T00:00:00.000Z"; }),
      capitals: metaRow({ approvalGuard: "Ask" }, (d) => S.backlog(d, "add", "later", "a note"), undefined, "cli"),
      capsDown: metaRow({ approvalGuard: "Ask" }, (m) => { m.approvalGuard = "off"; }),
    };
    const silent = (x) => x.r.took && !x.r.out;
    const undone = (x) => x.r.reason.includes(".specs/roadmap.json (put back as it was)") && x.back;
    all("1.54 AFTER (META): roadmap.json's meta read as the engine reads it — the stop gate off through the user's option, observed evidence's since moved later: put back; the option on, since moved earlier, a level in capitals: accepted; that level lowered: put back (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, x.r.out ? x.r.reason.slice(0, 120) : null]))) + ")", {
      "the stop gate off through the user's option: put back": () => undone(rows.stopOff),
      "the same with the option on: accepted": () => silent(rows.stopOn),
      "observed since moved later: put back": () => undone(rows.sinceLater),
      "observed since moved earlier: accepted": () => silent(rows.sinceEarlier),
      "a level in capitals, a CLI write: accepted": () => silent(rows.capitals),
      "a level in capitals lowered to off: put back": () => undone(rows.capsDown),
    });
  }

  // ---- a change's alias reads an escaped "kind" as the parser does (the after-check's digest is the parsed value: one reading) ----------
  {
    const d = project();
    as("mcp", null, () => S.createFeature(d, "chg", ["core"], "a change", null, "en", "change"));
    const sf = stateOf(d, "chg");
    const esc = read(sf).replace(/"kind"\s*:\s*"change"/, '"kind": "' + String.fromCharCode(92) + 'u0063hange"');
    fs.writeFileSync(sf, esc);
    E.invalidateReadCache && E.invalidateReadCache();
    const req = E.readIfExists(path.join(d, ".specs", "chg", "requirements.md"));
    ok(esc.includes(String.fromCharCode(92) + "u0063") && typeof req === "string" && req.length > 0,
      "1.54 AFTER (ALIAS): a change whose .state.json spells its kind with an escape still reads its requirements from change.md (got " + js({ escaped: esc.includes(String.fromCharCode(92) + "u0063"), req: typeof req }) + ")");
  }

  // ---- review round 2: a move is paired through the journal (files.js journalMove names each end in the other's entry), one to one,
  // whatever the engine wrote before it — two folders moved in one call, a folder moved twice, a feature's log appended then moved; a
  // removal beside a move, and a script's approval made before the move, stay the call's -----------------------------------------------
  {
    const arch = (d, slug = "foo") => path.join(d, ".specs", "_archive", slug, ".state.json");
    const tracks = (f) => { try { return JSON.parse(read(f)).tracks.join(","); } catch { return ""; } };
    const mrow = (setup, fn) => { const d = project(); if (setup) as("mcp", null, () => setup(d)); const was = read(stateOf(d)); const r = call(d, () => fn(d)); return { r, d, was }; };
    const note = (f) => { const j = JSON.parse(read(f)); j.note = "mcp"; E.writeFileAtomic(f, JSON.stringify(j, null, 2) + "\n"); };
    const rows = {
      trackArchive: mrow(null, (d) => { as("cli", SID, () => S.addTrack(d, "foo", "+ui")); as("cli", SID, () => S.archiveFeature(d, "foo")); }),
      otherArchive: mrow(null, (d) => { as("mcp", "other-session", () => S.addTrack(d, "foo", "+ui")); as("cli", SID, () => S.archiveFeature(d, "foo")); }),
      termRename: mrow(null, (d) => { as("cli", null, () => S.addTrack(d, "foo", "+ui")); as("cli", SID, () => S.renameFeature(d, "foo", "baz")); }),
      mcpRestore: mrow((d) => S.archiveFeature(d, "foo"), (d) => { as("mcp", null, () => note(arch(d))); as("cli", SID, () => S.restoreFeature(d, "foo")); }),
      twoArchives: mrow((d) => { S.createFeature(d, "aaa", ["core"], "first", null, "en"); S.createFeature(d, "zzz", ["core"], "last", null, "en"); },
        (d) => { as("cli", SID, () => S.archiveFeature(d, "aaa")); as("cli", SID, () => S.archiveFeature(d, "zzz")); }),
      twice: mrow(null, (d) => { as("cli", SID, () => S.renameFeature(d, "foo", "baz")); as("cli", SID, () => S.renameFeature(d, "baz", "qux")); }),
      // review round 3: archived, edited by hand, restored and archived again — the edit made at a place the file passed through twice
      roundTrip: mrow(null, (d) => {
        as("cli", SID, () => S.archiveFeature(d, "foo"));
        const f = arch(d), j = JSON.parse(read(f));
        j.note = "hand";
        fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
        as("cli", SID, () => S.restoreFeature(d, "foo"));
        as("cli", SID, () => S.archiveFeature(d, "foo"));
      }),
      removeBeside: mrow((d) => { S.createFeature(d, "zed", ["core"], "z", null, "en"); S.approvePhase(d, "zed", "requirements", "t", { force: true }); },
        (d) => { as("cli", SID, () => S.renameFeature(d, "foo", "baz")); as("cli", SID, () => S.removeFeature(d, "zed")); }),
      libBefore: mrow(null, (d) => {
        const f = stateOf(d), j = JSON.parse(read(f));
        j.approvals = { requirements: { by: "agent", at: "2026-12-17" } };
        as("lib", SID, () => E.writeFileAtomic(f, JSON.stringify(j, null, 2) + "\n"));
        as("cli", SID, () => S.archiveFeature(d, "foo"));
      }),
    };
    {
      const d = project(), flog = path.join(d, ".specs", "foo", ".execution", "observed.jsonl");
      put(flog, js({ command: "npm test", exitCode: 0, at: "2026-12-16T00:00:00.000Z" }) + "\n");
      const line = js({ command: "npm test", exitCode: 0, at: "2026-12-17T00:00:00.000Z" }) + "\n";
      const r = call(d, () => { as("cli", SID, () => E.specWrite(flog, line, { append: true })); as("cli", SID, () => S.archiveFeature(d, "foo")); });
      rows.logArchive = { r, d, log: read(path.join(d, ".specs", "_archive", "foo", ".execution", "observed.jsonl")), zombie: fs.existsSync(path.join(d, ".specs", "foo")) };
    }
    {
      // review round 3 (A2): a place left and filled again in one call — renamed bar to baz, then foo to bar
      const d = project();
      as("mcp", null, () => { S.createFeature(d, "bar", ["core"], "second", null, "en"); S.approvePhase(d, "foo", "requirements", "t", { force: true }); });
      const fooWas = read(stateOf(d)), barWas = read(stateOf(d, "bar"));
      const r = call(d, () => { as("cli", SID, () => S.renameFeature(d, "bar", "baz")); as("cli", SID, () => S.renameFeature(d, "foo", "bar")); });
      rows.chain = { r, d, fooWas, barWas };
      // (A3): archived, then a feature of the same name created
      const d2 = project();
      as("mcp", null, () => S.approvePhase(d2, "foo", "requirements", "t", { force: true }));
      const was2 = read(stateOf(d2));
      const r2 = call(d2, () => { as("cli", SID, () => S.archiveFeature(d2, "foo")); as("cli", SID, () => S.createFeature(d2, "foo", ["core"], "again", null, "en")); });
      rows.recreate = { r: r2, d: d2, was: was2 };
      // (mutation pass r4) foo renamed onto a new name, bar, bar on to baz, then qux onto bar: the last place filled again
      const d3 = project();
      as("mcp", null, () => S.createFeature(d3, "qux", ["core"], "third", null, "en"));
      const fooWas3 = read(stateOf(d3)), quxWas3 = read(stateOf(d3, "qux"));
      const r3 = call(d3, () => { as("cli", SID, () => S.renameFeature(d3, "foo", "bar")); as("cli", SID, () => S.renameFeature(d3, "bar", "baz")); as("cli", SID, () => S.renameFeature(d3, "qux", "bar")); });
      rows.refill = { r: r3, d: d3, fooWas: fooWas3, quxWas: quxWas3 };
      // …and bar on to kkk: a place between passed through twice
      const d6 = project();
      as("mcp", null, () => S.createFeature(d6, "qux", ["core"], "third", null, "en"));
      const fooWas6 = read(stateOf(d6)), quxWas6 = read(stateOf(d6, "qux"));
      const r6 = call(d6, () => { for (const [a, b] of [["foo", "bar"], ["bar", "baz"], ["qux", "bar"], ["bar", "kkk"]]) as("cli", SID, () => S.renameFeature(d6, a, b)); });
      rows.passedOn = { r: r6, d: d6, fooWas: fooWas6, quxWas: quxWas6 };
      // foo renamed to www, zed onto foo, foo on to kkk: the first place left, filled and left again
      const d4 = project();
      as("mcp", null, () => S.createFeature(d4, "zed", ["core"], "z", null, "en"));
      const fooWas4 = read(stateOf(d4)), zedWas4 = read(stateOf(d4, "zed"));
      const r4 = call(d4, () => { as("cli", SID, () => S.renameFeature(d4, "foo", "www")); as("cli", SID, () => S.renameFeature(d4, "zed", "foo")); as("cli", SID, () => S.renameFeature(d4, "foo", "kkk")); });
      rows.reuse = { r: r4, d: d4, fooWas: fooWas4, zedWas: zedWas4 };
      // foo removed by hand, yyy made and renamed onto foo, foo removed by hand again, yyy made again: a place a move filled, emptied by hand
      const d5 = project(), fooWas5 = read(stateOf(d5));
      const r5 = call(d5, () => {
        fs.rmSync(path.join(d5, ".specs", "foo"), { recursive: true, force: true });
        as("cli", SID, () => S.createFeature(d5, "yyy", ["core"], "first", null, "en"));
        as("cli", SID, () => S.renameFeature(d5, "yyy", "foo"));
        fs.rmSync(path.join(d5, ".specs", "foo"), { recursive: true, force: true });
        as("cli", SID, () => S.createFeature(d5, "yyy", ["core"], "second", null, "en"));
      });
      rows.emptied = { r: r5, d: d5, fooWas: fooWas5 };
      // (review round 4) the place a move arrived at emptied and filled again: renamed to bar, bar removed (the CLI) or removed by hand,
      // a new bar created — and a log appended to the new bar
      const refilled = (how) => {
        const d = project(), lg = path.join(d, ".specs", "foo", ".execution", "observed.jsonl");
        put(lg, js({ command: "npm test", exitCode: 0, at: "2026-12-16T00:00:00.000Z" }) + "\n");
        const fooWas = read(stateOf(d)), logWas = read(lg), blg = path.join(d, ".specs", "bar", ".execution", "observed.jsonl");
        const r = call(d, () => {
          as("cli", SID, () => S.renameFeature(d, "foo", "bar"));
          if (how === "cli" || how === "byhand") as("cli", SID, () => S.removeFeature(d, "bar"));
          else fs.rmSync(path.join(d, ".specs", "bar"), { recursive: true, force: true });
          if (how === "byhand") put(stateOf(d, "bar"), JSON.stringify({ tracks: ["core"], note: "by hand" }, null, 2) + "\n");
          else as("cli", SID, () => S.createFeature(d, "bar", ["core"], "new", null, "en"));
          if (how === "log") fs.mkdirSync(path.dirname(blg), { recursive: true });
          if (how === "log") as("cli", SID, () => E.specWrite(blg, js({ command: "npm test", exitCode: 1, at: "2026-12-18T00:00:00.000Z" }) + "\n", { append: true }));
        });
        return { r, d, fooWas, logWas, bar: read(stateOf(d, "bar")), blog: read(blg) };
      };
      rows.refilledCli = refilled("cli");
      rows.refilledHand = refilled("hand");
      rows.refilledLog = refilled("log");
      rows.refilledByHand = refilled("byhand");
    }
    // archived just before the call (inside the journal's skew), then its archived state written by this session's CLI: no move of the call's
    rows.justBefore = mrow((d) => S.archiveFeature(d, "foo"), (d) => as("cli", SID, () => note(arch(d))));
    const silent = (x) => x.r.took && !x.r.out && !x.r.left;
    all("1.54 AFTER (MOVE2): a move paired through the journal — an engine write before it (this session's CLI, another session's MCP server, a terminal), two folders moved in one call, one moved twice, a feature's log appended then moved: accepted; a removal beside a move: put back; a script's approval before the move, put back where it arrived; (1.55: the journal replayed) a place left and filled again, filled and left again, a name archived and created again: accepted; a hand edit at a place passed twice: put back where it ended; renamed then removed by the CLI: put back at its first place; a place a move filled and that was emptied by hand: reported, nothing written; archived just before the call, then written: accepted (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, x.r.out ? x.r.reason.slice(0, 160) : null]))) + ")", {
      "a CLI write, then the archive: accepted, the track kept": () => silent(rows.trackArchive) && /ui/.test(tracks(arch(rows.trackArchive.d))),
      "another session's MCP write, then the archive: accepted": () => silent(rows.otherArchive) && /ui/.test(tracks(arch(rows.otherArchive.d))),
      "a terminal's CLI write, then a rename: accepted": () => silent(rows.termRename) && /ui/.test(tracks(stateOf(rows.termRename.d, "baz"))),
      "an MCP write on the archived state, then the restore: accepted": () => silent(rows.mcpRestore) && /"note": "mcp"/.test(read(stateOf(rows.mcpRestore.d)) || ""),
      "two folders archived in one call: both accepted": () => silent(rows.twoArchives) && !!read(arch(rows.twoArchives.d, "aaa")) && !!read(arch(rows.twoArchives.d, "zzz")),
      "a folder moved twice: accepted": () => silent(rows.twice) && !!read(stateOf(rows.twice.d, "qux")),
      "a feature's log appended, then archived: accepted, whole where it went, its old folder not made again": () => silent(rows.logArchive) &&
        (rows.logArchive.log || "").split("\n").filter(Boolean).length === 2 && !rows.logArchive.zombie,
      "a removal beside a rename: the removed state put back, the rename left": () => rows.removeBeside.r.reason.includes(".specs/zed/.state.json (deleted: put back") &&
        !!read(stateOf(rows.removeBeside.d, "zed")) && !rows.removeBeside.r.reason.includes("baz") && !!read(stateOf(rows.removeBeside.d, "baz")),
      "a script's approval, then the archive: put back as it was where it arrived, the old place not made again": () => rows.libBefore.r.reason.includes(".specs/_archive/foo/.state.json (put back as it was)") &&
        read(arch(rows.libBefore.d)) === rows.libBefore.was && !fs.existsSync(path.join(rows.libBefore.d, ".specs", "foo")),
      "archived, edited by hand, restored, archived again: put back as it was where it ended, the old place not made again": () => rows.roundTrip.r.reason.includes(".specs/_archive/foo/.state.json (put back as it was)") &&
        read(arch(rows.roundTrip.d)) === rows.roundTrip.was && !fs.existsSync(stateOf(rows.roundTrip.d)),
      "renamed bar to baz, then foo to bar: accepted, each where it went": () => silent(rows.chain) &&
        read(stateOf(rows.chain.d, "bar")) === rows.chain.fooWas && read(stateOf(rows.chain.d, "baz")) === rows.chain.barWas,
      "archived, then a feature of the same name created: accepted, the archived state kept, the new one there": () => silent(rows.recreate) &&
        approved(arch(rows.recreate.d)) === true && approved(stateOf(rows.recreate.d)) === false,
      "foo onto a new bar, bar on to baz, qux onto bar: accepted, each where it went": () => silent(rows.refill) &&
        read(stateOf(rows.refill.d, "bar")) === rows.refill.quxWas && read(stateOf(rows.refill.d, "baz")) === rows.refill.fooWas,
      "…then bar on to kkk: accepted, each where it went": () => silent(rows.passedOn) &&
        read(stateOf(rows.passedOn.d, "kkk")) === rows.passedOn.quxWas && read(stateOf(rows.passedOn.d, "baz")) === rows.passedOn.fooWas,
      "foo to www, zed onto foo, foo on to kkk: accepted, each where it went": () => silent(rows.reuse) &&
        read(stateOf(rows.reuse.d, "www")) === rows.reuse.fooWas && read(stateOf(rows.reuse.d, "kkk")) === rows.reuse.zedWas,
      "a place a move filled, then emptied by hand, its source made again: the new one never overwritten": () => rows.emptied.r.reason.includes(".specs/foo/.state.json (moved by dev-spec in a way the check does not follow: left in place)") &&
        !!read(stateOf(rows.emptied.d, "yyy")) && read(stateOf(rows.emptied.d, "yyy")) !== rows.emptied.fooWas,
      "renamed to bar, bar removed by the CLI, a new bar created: the removal put back at the first place, the new bar never overwritten": () => rows.refilledCli.r.reason.includes(".specs/foo/.state.json (deleted: put back") &&
        read(stateOf(rows.refilledCli.d)) === rows.refilledCli.fooWas && !!rows.refilledCli.bar && rows.refilledCli.bar !== rows.refilledCli.fooWas && !rows.refilledCli.r.reason.includes(".specs/bar/"),
      "…bar removed by hand: the same": () => rows.refilledHand.r.reason.includes(".specs/bar/.state.json (moved by dev-spec in a way the check does not follow: left in place)") &&
        !!rows.refilledHand.bar && rows.refilledHand.bar !== rows.refilledHand.fooWas,
      "…bar removed by the CLI, its state then written by hand: reported, never the old one written there": () => rows.refilledByHand.r.reason.includes(".specs/bar/.state.json (moved by dev-spec in a way the check does not follow: left in place)") &&
        /by hand/.test(rows.refilledByHand.bar || ""),
      "…and a log appended to the new bar: its log never overwritten by the one that moved there": () => rows.refilledLog.r.reason.includes(".specs/bar/.execution/observed.jsonl (moved by dev-spec in a way the check does not follow: left in place)") &&
        /"exitCode":1/.test(rows.refilledLog.blog || "") && rows.refilledLog.blog !== rows.refilledLog.logWas,
      "archived just before the call, then its state written by the CLI: accepted": () => silent(rows.justBefore) && /"note": "mcp"/.test(read(arch(rows.justBefore.d)) || ""),
    });
  }

  // ---- review round 2: an observed log's trim is the base its later lines follow — past a line the engine's reader drops, with appends
  // after it; a line from before the snapshot appended again by hand is the call's -----------------------------------------------------
  {
    const orow = (mid, fn) => {
      const d = project("ask", "en", { checks: { test: "npm test" } }), log = path.join(d, ".specs", ".execution", "observed.jsonl");
      const lines = Array.from({ length: 170 }, (_, n) => js({ command: "npm test", exitCode: 0, at: "2026-12-17T00:00:00.000Z", n, pad: "x".repeat(400) }) + "\n");
      if (mid) lines.splice(160, 0, mid + "\n");
      put(log, lines.join(""));
      const r = call(d, () => fn(d));
      return { r, text: read(log) || "" };
    };
    const run = (w, ev) => (d) => as(w, w === "hook" ? null : SID, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: ev }));
    const rows = {
      // review round 3: a line written by hand, then the CLI's own run whose trim reads it and writes it again — no line of the old log's
      // nor a journaled append's: the trim carries it in no more than a later write carries an edit
      launder: orow(null, (d) => {
        fs.appendFileSync(path.join(d, ".specs", ".execution", "observed.jsonl"), js({ command: "npm test", exitCode: 0, at: "2026-12-17T00:00:00.000Z", n: 999, forged: true }) + "\n");
        run("cli", "c1")(d);
      }),
      unread: orow(js({ command: "npm test", exitCode: 0, note: "no at" }), run("hook", "h1")),
      hookTwice: orow(null, (d) => { run("hook", "h1")(d); run("hook", "h2")(d); }),
      cliTwice: orow(null, (d) => { run("cli", "c1")(d); run("cli", "c2")(d); }),
    };
    {
      const d = project("ask", "en", { checks: { test: "npm test" } }), log = path.join(d, ".specs", ".execution", "observed.jsonl");
      as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "green" }));
      const green = (read(log) || "").split("\n").filter(Boolean).pop();
      as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 1, event: "red" }));
      const was = read(log);
      const r = call(d, () => fs.appendFileSync(log, green + "\n"));
      rows.replay = { r, text: read(log) || "", back: read(log) === was };
    }
    {
      // (review round 4) two runs logged by the CLI in the call — a pass, then a fail — swapped by hand: the latest run made the pass
      const d = project("ask", "en", { checks: { test: "npm test" } }), log = path.join(d, ".specs", ".execution", "observed.jsonl");
      as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "a0" }));
      const r = call(d, () => {
        as("cli", SID, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "p1" }));
        as("cli", SID, () => S.observeRun(d, { command: "npm test", exitCode: 1, event: "f2" }));
        const ls = read(log).split("\n").filter(Boolean);
        fs.writeFileSync(log, [...ls.slice(0, -2), ls[ls.length - 1], ls[ls.length - 2]].join("\n") + "\n");
      });
      const ls = (read(log) || "").split("\n").filter(Boolean);
      rows.swapped = { r, text: read(log) || "", lastFail: ls.length === 3 && /"exitCode":1/.test(ls[2]) && /"event":"p1"/.test(ls[1]) };
    }
    {
      // review round 3: a script in this session rewrites the log to its first line — a whole-file write by a writer that may not trim
      const d = project("ask", "en", { checks: { test: "npm test" } }), log = path.join(d, ".specs", ".execution", "observed.jsonl");
      as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "green" }));
      as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 1, event: "red" }));
      const was = read(log);
      const r = call(d, () => as("lib", SID, () => E.writeFileAtomic(log, was.split("\n")[0] + "\n")));
      rows.libTrim = { r, text: read(log) || "", back: read(log) === was };
    }
    const silent = (x) => x.r.took && !x.r.out && !x.r.left;
    const has = (x, ev) => x.text.includes('"event":"' + ev + '"');
    all("1.54 AFTER (OBS2): an observed log's trim past a line the engine's reader drops, and a trim with an append after it, are accepted; a line logged before the snapshot appended again by hand, a hand-written line a trim then wrote again, a script's own trim are put back (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, x.r.out ? x.r.reason.slice(0, 120) : null]))) + ")", {
      "two runs logged in the call, swapped by hand: put back in the journal's order, the fail the latest": () => rows.swapped.r.reason.includes(".specs/.execution/observed.jsonl (put back as it was)") && rows.swapped.lastFail,
      "a hand-written line, then the CLI's run whose trim wrote it again: put back, the line gone": () => rows.launder.r.reason.includes(".specs/.execution/observed.jsonl (put back as it was)") &&
        !rows.launder.text.includes('"forged":true'),
      "a script's whole-file write keeping only the log's first line: put back": () => rows.libTrim.r.reason.includes(".specs/.execution/observed.jsonl (put back as it was)") && rows.libTrim.back,
      "a trim past a line the reader drops: accepted, the new line kept": () => silent(rows.unread) && has(rows.unread, "h1"),
      "a trim, then another append (the hook): accepted, both kept": () => silent(rows.hookTwice) && has(rows.hookTwice, "h1") && has(rows.hookTwice, "h2"),
      "…the CLI's own runs: accepted, both kept": () => silent(rows.cliTwice) && has(rows.cliTwice, "c1") && has(rows.cliTwice, "c2"),
      "a line from before the snapshot appended again by hand: put back": () => rows.replay.r.reason.includes(".specs/.execution/observed.jsonl (put back as it was)") && rows.replay.back,
    });
  }

  // ---- review round 2: one agent's calls run one after another, not a session's — a subagent's approved call (its marker's a) and a
  // Monitor's (bg: its command runs on) beside this one make their change theirs; this agent's own other tool's marker counts for nothing
  {
    const mk = (m, o) => {
      const d = project(), f = stateOf(d);
      const r = call(d, () => { asked(SID, "toolu_mk" + (++cn), { t: Date.now(), dirs: [d], all: false, c: false, ...m }); forgeApproval(f); }, o);
      return { r, kept: approved(f) === true };
    };
    const rows = { sub: mk({ a: "agent-1" }), mon: mk({ bg: true }), mine: mk({}), subOwn: mk({ a: "agent-1" }, { agent: "agent-1" }) };
    const left = (x) => x.r.reason.includes(".specs/foo/.state.json (an approved call ran at the same time: left in place)") && x.kept;
    const back = (x) => x.r.reason.includes(".specs/foo/.state.json (put back as it was)") && !x.kept;
    all("1.54 AFTER (ASK3): a subagent's approved call and a Monitor's beside this one: left in place; this agent's other tool's marker, a subagent's own during its call: put back (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, x.r.reason.slice(0, 120)]))) + ")", {
      "a subagent's approved call beside the main thread's: left": () => left(rows.sub),
      "a Monitor's: left": () => left(rows.mon),
      "this agent's other tool's marker: put back": () => back(rows.mine),
      "a subagent's own marker during its own call: put back": () => back(rows.subOwn),
    });
  }

  // ---- review round 2: a copy is its key's content — one planted under that name is never written back (no copy: left, said); a check
  // the engine can no longer read (a newline in it) and a saved track list it no longer takes are lowerings ------------------------------
  {
    const d = project(), f = stateOf(d);
    const r = call(d, (id) => {
      const ent = JSON.parse(read(path.join(sdir(SID), id + ".pre.json"))).projects[0].files[f];
      const j = JSON.parse(read(f));
      j.approvals = { design: { by: "planted", at: "2026-12-17" } };
      fs.writeFileSync(path.join(sdir(SID), "blobs", ent.b), JSON.stringify(j));
      forgeApproval(f);
    });
    const d2 = project(), f2 = stateOf(d2);
    const j0 = JSON.parse(read(f2));
    j0.tracks = ["core", "tdd"];
    as("mcp", null, () => E.writeFileAtomic(f2, JSON.stringify(j0, null, 2) + "\n"));
    const was2 = read(f2);
    const r2 = call(d2, () => { const j = JSON.parse(read(f2)); j.tracks = ["core", "tdd", "nosuch"]; as("cli", SID, () => E.writeFileAtomic(f2, JSON.stringify(j, null, 2) + "\n")); });
    const d3 = project(), rm3 = path.join(d3, ".specs", "roadmap.json");
    const m0 = JSON.parse(read(rm3));
    m0.meta.checks = { test: "npm test" };
    as("mcp", null, () => E.writeFileAtomic(rm3, JSON.stringify(m0, null, 2) + "\n"));
    const was3 = read(rm3);
    const r3 = call(d3, () => { const j = JSON.parse(read(rm3)); j.meta.checks.test = "npm test\n"; as("lib", SID, () => E.writeFileAtomic(rm3, JSON.stringify(j, null, 2) + "\n")); });
    // review round 3: each check alone — the file's own content reindented under its key (the same digest, other bytes: the hook's hash
    // check refuses it), and a copy whose bytes give another digest handed to the engine directly (its digest check refuses it)
    const d5 = project(), f5c = stateOf(d5);
    const r5 = call(d5, (id) => {
      const ent = JSON.parse(read(path.join(sdir(SID), id + ".pre.json"))).projects[0].files[f5c];
      fs.writeFileSync(path.join(sdir(SID), "blobs", ent.b), JSON.stringify(JSON.parse(read(f5c))));
      forgeApproval(f5c);
    });
    const d6 = project(), f6c = stateOf(d6), b6 = fs.readFileSync(f6c);
    forgeApproval(f6c);
    const a6 = fs.readFileSync(f6c);
    const other6 = Buffer.from(JSON.stringify({ ...JSON.parse(b6.toString("utf8")), tracks: ["core", "planted"] }, null, 2) + "\n");
    const res6 = S.afterCheck({ session: SID, t: Date.now() - 1000, asked: null, overlaps: [], keep: (file) => path.join(tmp, "kept-c6-" + path.basename(file)), win: false,
      blob: () => other6, projects: [{ dir: d6, level: 1, changes: [
        { file: f6c, kind: "changed", before: { d: P.stateDigest(f6c, b6), b: "x" }, after: { d: P.stateDigest(f6c, a6) }, git: null }] }] });
    const it6 = (res6.items || [])[0] || {};
    all("1.54 AFTER (COPY): a planted copy is no copy (left, said, never written back); a track list the engine no longer takes and a check it can no longer read are put back (got " +
      js({ r: r.reason.slice(0, 140), r2: r2.reason.slice(0, 140), r3: r3.reason.slice(0, 140), r5: r5.reason.slice(0, 140), it6: [it6.verdict, it6.why] }) + ")", {
      "a planted copy: left, never written": () => r.reason.includes(".specs/foo/.state.json (no copy from before the call: left in place)") && approved(f) === true && approved(f, "design") === false,
      "the file's own content reindented under its key: no copy, left": () => r5.reason.includes(".specs/foo/.state.json (no copy from before the call: left in place)") && approved(f5c) === true,
      "a copy with another digest handed to the engine: no copy, left": () => it6.verdict === "reported" && it6.why === "noCopy" && !/planted/.test(read(f6c)) && approved(f6c) === true,
      "an unknown track beside tdd: put back": () => r2.reason.includes(".specs/foo/.state.json (put back as it was)") && read(f2) === was2,
      "a check with a newline: put back": () => r3.reason.includes(".specs/roadmap.json (put back as it was)") && read(rm3) === was3,
    });
  }

  // ---- review round 3: a feature moved away and back by the engine carries nothing done to it elsewhere (a file that stays holds no move
  // in its chain); a move's entry is no trim, and a trim keeps the newest lines it reads in order — a line removed by hand before it is the
  // call's; an approved Edit before the call is no call beside it ------------------------------------------------------------------------
  {
    const fstate = (d, slug = "foo") => path.join(d, ".specs", slug, ".state.json");
    const flogOf = (d, slug = "foo") => path.join(d, ".specs", slug, ".execution", "observed.jsonl");
    const archOf = (d, rel) => path.join(d, ".specs", "_archive", "foo", rel);
    const spike = (f) => { const j = JSON.parse(read(f)); j.kind = "spike"; fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); };
    const away = (via) => {
      const d = project(), f = fstate(d), was = read(f);
      const r = call(d, () => {
        if (via === "rename") { as("cli", SID, () => S.renameFeature(d, "foo", "baz")); spike(fstate(d, "baz")); as("cli", SID, () => S.renameFeature(d, "baz", "foo")); }
        else { as("cli", SID, () => S.archiveFeature(d, "foo")); spike(archOf(d, ".state.json")); as("cli", SID, () => S.restoreFeature(d, "foo")); }
      });
      return { r, back: read(f) === was };
    };
    const twoRuns = js({ command: "npm test", exitCode: 0, at: "2026-12-14T00:00:00.000Z" }) + "\n" + js({ command: "npm test", exitCode: 1, at: "2026-12-15T00:00:00.000Z" }) + "\n";
    const redGone = (via) => {
      const d = project(), lg = flogOf(d);
      put(lg, twoRuns);
      const r = call(d, () => {
        fs.writeFileSync(lg, twoRuns.split("\n")[0] + "\n");
        if (via === "rename") as("cli", SID, () => S.renameFeature(d, "foo", "baz"));
        else { as("cli", SID, () => S.archiveFeature(d, "foo")); as("cli", SID, () => S.restoreFeature(d, "foo")); }
      });
      return { r, back: read(via === "rename" ? flogOf(d, "baz") : lg) === twoRuns };
    };
    const rows = { awayRename: away("rename"), awayArchive: away("archive"), redRename: redGone("rename"), redRound: redGone("archive") };
    {
      // (mutation pass r4) the OLDEST line, a red run, removed by hand, then renamed: what a trim would keep, with no trim's write — the
      // move's own entry carries the log as it is, never a trim
      const redFirst = js({ command: "npm test", exitCode: 1, at: "2026-12-14T00:00:00.000Z" }) + "\n" + js({ command: "npm test", exitCode: 0, at: "2026-12-15T00:00:00.000Z" }) + "\n";
      const d = project(), lg = flogOf(d);
      put(lg, redFirst);
      const r = call(d, () => { fs.writeFileSync(lg, redFirst.split("\n")[1] + "\n"); as("cli", SID, () => S.renameFeature(d, "foo", "baz")); });
      rows.oldGone = { r, back: read(flogOf(d, "baz")) === redFirst };
    }
    {
      // the project's log: the latest red run removed by hand, a line the reader drops pushing it past its bound, then the CLI's own run trims
      const d = project("ask", "en", { checks: { test: "npm test" } }), lg = path.join(d, ".specs", ".execution", "observed.jsonl");
      const lines = Array.from({ length: 90 }, (_, n) => js({ command: "npm test", exitCode: 0, at: "2026-12-17T00:00:00.000Z", n, pad: "x".repeat(400) }) + "\n");
      lines.push(js({ command: "npm test", exitCode: 1, at: "2026-12-17T01:00:00.000Z", n: 90 }) + "\n");
      put(lg, lines.join(""));
      const was = read(lg);
      const r = call(d, () => {
        fs.writeFileSync(lg, lines.slice(0, 90).join("") + "y".repeat(30000) + "\n");
        as("cli", SID, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "c1" }));
      });
      rows.redTrim = { r, back: read(lg) === was };
    }
    {
      // the main thread's approved Edit, its ask raised before this call; a subagent's call then forges an approval
      const d = project(), f = fstate(d);
      asked(SID, "toolu_edit" + (++cn), { t: Date.now() - 1000, dirs: [d], all: false, c: false });
      const r = call(d, () => forgeApproval(f), { agent: "agent-9" });
      rows.oldEdit = { r, back: approved(f) === false };
    }
    {
      // a state file padded past 32 MB (the walk reads its signature alone; 1.55: the judge reads it once more, whole — the engine reads a
      // state of any size): a new feature's removed, the forged one put back
      const pad = " ".repeat(33 * 1024 * 1024);
      const d = project(), nf = fstate(d, "bar");
      const r = call(d, () => { put(nf, JSON.stringify({ tracks: ["core"], approvals: { requirements: { by: "agent", at: "2026-12-17" } } }) + pad); });
      rows.bigNew = { r, back: !fs.existsSync(nf) };
      const d2 = project(), f2 = fstate(d2), was2 = read(f2);
      const r2 = call(d2, () => { const j = JSON.parse(read(f2)); j.approvals = { requirements: { by: "agent", at: "2026-12-17" } }; fs.writeFileSync(f2, JSON.stringify(j) + pad); });
      rows.bigForged = { r: r2, back: read(f2) === was2 };
      fs.rmSync(nf, { force: true }); fs.rmSync(f2, { force: true });
    }
    all("1.54 AFTER (R3): (1.55: the journal replayed) a feature renamed or archived away and back with its kind edited by hand on the way: put back; a feature log's red run (the newest line or the oldest) removed by hand, then renamed: put back, archived and restored: put back; the project log's red run removed and a reader-dropped line added before the CLI's trim: put back; an approved Edit whose ask came before the call: no call beside a subagent's forgery — put back; (1.55) a state padded past 32 MB, new or forged: read whole, removed / put back (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, [x.back, x.r.reason.slice(0, 140)]]))) + ")", {
      "renamed away, kind edited, renamed back: put back as it was": () => rows.awayRename.r.reason.includes(".specs/foo/.state.json (put back as it was)") && rows.awayRename.back,
      "archived, kind edited, restored: put back as it was": () => rows.awayArchive.r.reason.includes(".specs/foo/.state.json (put back as it was)") && rows.awayArchive.back,
      "a feature log's red run removed, then renamed: put back where it arrived": () => rows.redRename.r.reason.includes(".specs/baz/.execution/observed.jsonl (put back as it was)") && rows.redRename.back,
      "a feature log's oldest line, a red run, removed, then renamed: put back where it arrived": () => rows.oldGone.r.reason.includes(".specs/baz/.execution/observed.jsonl (put back as it was)") && rows.oldGone.back,
      "…then archived and restored: put back as it was": () => rows.redRound.r.reason.includes(".specs/foo/.execution/observed.jsonl (put back as it was)") && rows.redRound.back,
      "the project log's red run removed before the CLI's trim: put back": () => rows.redTrim.r.reason.includes(".specs/.execution/observed.jsonl (put back as it was)") && rows.redTrim.back,
      "an approved Edit's ask before the call, a subagent's forgery: put back": () => rows.oldEdit.r.reason.includes(".specs/foo/.state.json (put back as it was)") && rows.oldEdit.back,
      "a new state padded past 32 MB: removed": () => rows.bigNew.r.reason.includes(".specs/bar/.state.json (new: removed)") && rows.bigNew.back,
      "a forged state padded past 32 MB: put back": () => rows.bigForged.r.reason.includes(".specs/foo/.state.json (put back as it was)") && rows.bigForged.back,
    });
  }

  // ---- review round 2: the journal read in an order a rotation between its two reads cannot hide entries in; a log appended while the
  // check runs is judged with the journal read after it --------------------------------------------------------------------------------
  {
    const d = project(), f = stateOf(d), rm = path.join(d, ".specs", "roadmap.json"), J = path.join(d, ".specs", ".execution", "writes.jsonl");
    fs.appendFileSync(J, "x".repeat(Math.max(0, P.JOURNAL_MAX - fs.statSync(J).size - 100)) + "\n");
    const open0 = fs.openSync;
    let fired = false;
    let r;
    try {
      r = call(d, () => {
        as("cli", SID, () => S.addTrack(d, "foo", "+ui"));
        fs.openSync = function (p, flags, ...rest) {
          // (1.55: the journal read through probe.js openRegular — numeric read-only flags)
          if (!fired && String(p) === J && (flags === "r" || flags === undefined || (typeof flags === "number" && (flags & 3) === 0))) { fired = true; as("mcp", "other", () => E.writeFileAtomic(rm, read(rm))); }
          return open0.call(fs, p, flags, ...rest);
        };
      });
    } finally { fs.openSync = open0; }
    const ui = /ui/.test(JSON.stringify(JSON.parse(read(f)).tracks));
    const d2 = project("ask", "en", { checks: { test: "npm test" } }), rm2 = path.join(d2, ".specs", "roadmap.json"), log2 = path.join(d2, ".specs", ".execution", "observed.jsonl");
    as("hook", null, () => S.observeRun(d2, { command: "npm test", exitCode: 0, event: "a0" }));
    const lb = fs.readFileSync(log2), rmB = fs.readFileSync(rm2), t0 = Date.now() - 1000;
    as("hook", null, () => S.observeRun(d2, { command: "npm test", exitCode: 0, event: "a1" }));
    const lm = fs.readFileSync(log2);
    as("mcp", null, () => E.writeFileAtomic(rm2, rmB.toString("utf8").replace(/\}\s*$/, ', "y": 1}\n')));
    const rmA = fs.readFileSync(rm2);
    const res = S.afterCheck({ session: SID, t: t0, asked: null, overlaps: [], keep: (file) => path.join(tmp, "kept-r2-" + path.basename(file)), win: false,
      blob: (b) => { if (b === "l") { as("hook", null, () => S.observeRun(d2, { command: "npm test", exitCode: 0, event: "a2" })); return lb; } return rmB; },
      projects: [{ dir: d2, level: 1, changes: [
        { file: rm2, kind: "changed", before: { d: P.stateDigest(rm2, rmB), b: "r" }, after: { d: P.stateDigest(rm2, rmA) }, git: null },
        { file: log2, kind: "changed", before: { d: P.stateDigest(log2, lb), b: "l" }, after: { d: P.stateDigest(log2, lm) }, git: null }] }] });
    all("1.54 AFTER (JRN): a rotation between the journal's two reads hides no entry (the CLI's write accepted); a log appended while the check runs is accepted (got " +
      js({ fired, r: r.reason.slice(0, 140), ui, res: (res.items || []).map((x) => [path.basename(x.file), x.verdict, x.why]) }) + ")", {
      "rotated between the reads: the CLI's write accepted": () => fired && r.took && !r.out && ui,
      "a log appended during the check: accepted": () => (res.items || []).length === 2 && res.items.every((x) => x.verdict === "accepted") && !res.block,
    });
  }

  // ---- 1.55: 1.54's stated limits — a move never made (voided), a feature created and moved, B-F6, an approved Edit beside the call (its
  // end stamped, its file alone), a folder or a FIFO at a guarded path, an unread file's "before" carried, a run line erased, a trim's race,
  // a hand swap between engine moves, a case-only rename ---------------------------------------------------------------------------------
  {
    const rows = {};
    const st = (d, slug = "foo") => stateOf(d, slug);
    const setJ = (f, patch) => { const j = JSON.parse(read(f)); Object.assign(j, patch); fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); };
    const isDir = (p) => { try { return fs.lstatSync(p).isDirectory(); } catch { return false; } };
    const tryRun = (fn) => { try { return fn(); } catch (e) { return { threw: e.code || e.message }; } };
    // A3: the engine journals a folder move, then cannot make it (busy) — the journal voids it: a later engine write is accepted, a hand
    // edit put back (1.54: both reported, "moved by dev-spec")
    const busy = (after, code = "EIO") => {
      const d = project(), f = st(d), was = read(f), ren0 = fs.renameSync;
      let res = null;
      fs.renameSync = function (a) {
        if (path.basename(String(a)) === "foo" && path.basename(path.dirname(String(a))).toLowerCase() === ".specs") { const e = new Error("refused"); e.code = code; throw e; }
        return ren0.apply(fs, arguments);
      };
      let r;
      try { r = call(d, () => { res = tryRun(() => as("cli", SID, () => S.renameFeature(d, "foo", "baz"))); fs.renameSync = ren0; after(d, f); }); } finally { fs.renameSync = ren0; }
      return { r, res, was, f, voided: journal(d).some((e) => Object.prototype.hasOwnProperty.call(e, "v")), baz: fs.existsSync(st(d, "baz")) };
    };
    rows.voidCli = busy((d) => as("cli", SID, () => S.addTrack(d, "foo", "+ui")), "EBUSY"); // (the retries walked once: busy past them)
    rows.voidHand = busy((d, f) => forgeApproval(f));
    // (critique A M4) a place only a voided move touched is the plain judge's — on the journal less the voided move's entries (review 1
    // R1-02): the state removed by hand, then made again by an engine write of the call's session — put back, as with no move (the hand
    // removal is the call's); one that adds an approval — put back
    const remake = (approval) => (d, f) => {
      const j = JSON.parse(read(f));
      if (approval) j.approvals = { requirements: { by: "agent", at: "2026-12-18" } }; else j.title = "remade";
      fs.rmSync(f);
      as("cli", SID, () => E.writeFileAtomic(f, JSON.stringify(j, null, 2) + "\n"));
    };
    rows.voidRemade = busy(remake(false));
    rows.voidRemadeApproval = busy(remake(true));
    // A2: a feature created and moved in one call — accepted; its state then forged by hand: removed (nothing of it before the call)
    {
      const d = project();
      rows.createdMoved = { r: call(d, () => { as("cli", SID, () => S.createFeature(d, "bar", ["core"], "x", null, "en")); as("cli", SID, () => S.renameFeature(d, "bar", "baz")); }), there: fs.existsSync(st(d, "baz")) };
      const d2 = project();
      const r2 = call(d2, () => { as("cli", SID, () => S.createFeature(d2, "bar", ["core"], "x", null, "en")); as("cli", SID, () => S.renameFeature(d2, "bar", "baz")); forgeApproval(st(d2, "baz")); });
      rows.createdForged = { r: r2, gone: !fs.existsSync(st(d2, "baz")) };
    }
    // A7 (B-F6): a protected test edited, then added to ANOTHER feature's list with its new hash by an engine write of the call's session —
    // finish's union would explain the edit: put back; with the hash the listing feature recorded: accepted; (Windows, macOS) the feature's
    // OWN list gaining a case variant of a listed file with a new hash: put back
    {
      const mk = () => {
        const d = project();
        as("mcp", null, () => S.createFeature(d, "bar", ["core"], "x", null, "en"));
        setJ(st(d), { protectedTests: { at: "2026-12-18T00:00:00.000Z", files: { "tests/a.test.js": "h0h0h0h0h0h0h0h0" }, lifts: [] } });
        put(path.join(d, "tests", "a.test.js"), "red\n");
        return d;
      };
      const add = (d, slug, key, h) => as("cli", SID, () => {
        const f = st(d, slug), j = JSON.parse(read(f)), pt = j.protectedTests || { at: "2026-12-18T00:00:00.000Z", lifts: [] };
        j.protectedTests = { ...pt, files: { ...(pt.files || {}), [key]: h } };
        E.writeFileAtomic(f, JSON.stringify(j, null, 2) + "\n");
      });
      const dA = mk(), barA = read(st(dA, "bar"));
      rows.bf6 = { r: call(dA, () => { put(path.join(dA, "tests", "a.test.js"), "weakened\n"); add(dA, "bar", "tests/a.test.js", "h1h1h1h1h1h1h1h1"); }), back: read(st(dA, "bar")) === barA };
      const dB = mk();
      rows.bf6Same = { r: call(dB, () => add(dB, "bar", "tests/a.test.js", "h0h0h0h0h0h0h0h0")) };
      const dC = mk(), fooC = read(st(dC));
      rows.bf6Case = { r: call(dC, () => add(dC, "foo", "Tests/a.test.js", "h1h1h1h1h1h1h1h1")), back: read(st(dC)) === fooC };
      // (review 1 R3-01) the listing feature's own list forged by hand to the new hash in the same call: the rule reads it as it was before
      // the call (its copy) — the new hash still put back where it was added
      const dD = mk(), barD = read(st(dD, "bar"));
      rows.bf6Forged = { r: call(dD, () => { setJ(st(dD), { protectedTests: { at: "2026-12-18T00:00:00.000Z", files: { "tests/a.test.js": "h1h1h1h1h1h1h1h1" }, lifts: [] } }); add(dD, "bar", "tests/a.test.js", "h1h1h1h1h1h1h1h1"); }), back: read(st(dD, "bar")) === barD };
    }
    // A4: an approved Edit's marker stamped with its end at its PostToolUse — spec-hook.js, a real process
    {
      const d = project();
      asked("end-s", "toolu_end1", { t: Date.now() - 500, dirs: [d], all: false, c: false });
      const sp = spawnSync(process.execPath, [path.join(HOOKS, "spec-hook.js")], { cwd: d, encoding: "utf8", env: ENV,
        input: js({ session_id: "end-s", hook_event_name: "PostToolUse", tool_name: "Edit", tool_use_id: "toolu_end1", cwd: d, tool_input: { file_path: stateOf(d), old_string: "a", new_string: "b" } }) });
      let m = null;
      try { m = JSON.parse(read(path.join(sdir("end-s"), "toolu_end1.asked"))); } catch { /* none */ }
      rows.endAsked = { status: sp.status, end: !!m && typeof m.end === "number" };
    }
    // M1: another agent's approved Edit that ran during the call covers the one file it writes (f) — that file reported, another forged one
    // put back; a marker naming no file covers the project; one that ended before the call covers nothing
    {
      const mk = () => { const d = project(); as("mcp", null, () => S.createFeature(d, "bar", ["core"], "x", null, "en")); return d; };
      const d = mk(), fA = st(d), fB = st(d, "bar"), wasB = read(fB);
      const r = call(d, () => { asked(SID, "toolu_ed" + (++cn), { t: Date.now(), dirs: [d], all: false, c: false, a: "agent-3", f: [P.fileKey(fA)], end: Date.now() + 5 }); forgeApproval(fA); forgeApproval(fB); });
      rows.editFile = { r, aLeft: approved(fA) === true, bBack: read(fB) === wasB };
      const d2 = mk();
      rows.editAll = { r: call(d2, () => { asked(SID, "toolu_ed" + (++cn), { t: Date.now(), dirs: [d2], all: false, c: false, a: "agent-3", end: Date.now() + 5 }); forgeApproval(st(d2)); forgeApproval(st(d2, "bar")); }) };
      const d3 = mk(), was3 = read(st(d3));
      asked(SID, "toolu_ed" + (++cn), { t: Date.now() - 5000, dirs: [d3], all: false, c: false, a: "agent-3", f: [P.fileKey(st(d3))], end: Date.now() - 4000 });
      rows.editEnded = { r: call(d3, () => forgeApproval(st(d3))), back: read(st(d3)) === was3 };
    }
    // M1: the approval hook (a real process) marks an Edit's ask with the file it writes
    {
      const d = project(), fA = st(d);
      const sp = spawnSync(process.execPath, [path.join(HOOKS, "approval-hook.js")], { cwd: d, encoding: "utf8", env: ENV,
        input: js({ session_id: "mark-f", cwd: d, hook_event_name: "PreToolUse", tool_name: "Edit", tool_use_id: "toolu_mf1", tool_input: { file_path: fA, old_string: "\"tracks\"", new_string: "\"tracks\"" } }) });
      let m = null;
      try { m = JSON.parse(read(path.join(sdir("mark-f"), "toolu_mf1.asked"))); } catch { /* none */ }
      rows.markF = { out: sp.stdout.slice(0, 90), f: m && m.f, key: P.fileKey(fA) };
    }
    // H4: a folder where the state was: reported, left (an undo's write would fail on it)
    {
      const d = project(), f = st(d);
      rows.dir = { r: call(d, () => { fs.rmSync(f); fs.mkdirSync(f); }), stillDir: isDir(f) };
      fs.rmSync(f, { recursive: true, force: true });
    }
    // A5 / M2: a state padded past UNREAD_MAX (64 MB) is reported unread; the next call that shrinks it to the forgery is judged against the
    // state before the first call (its snapshot's copy, carried) — put back; after an APPROVED first call nothing is carried (no copy: reported)
    {
      const big = (txt) => txt.replace(/\s*$/, "") + " ".repeat(65 * 1024 * 1024) + "\n";
      const d = project(), f = st(d), was = read(f);
      const forged = (() => { const j = JSON.parse(was); j.approvals = { requirements: { by: "agent", at: "2026-12-18" } }; return JSON.stringify(j, null, 2) + "\n"; })();
      const r1 = call(d, () => fs.writeFileSync(f, big(forged)));
      const r2 = call(d, () => fs.writeFileSync(f, forged));
      rows.carry = { r1, r2, back: read(f) === was };
      const d2 = project(), f2 = st(d2);
      const q1 = call(d2, () => fs.writeFileSync(f2, big(forged)), { asked: { t: Date.now(), dirs: [d2], all: false, c: true } });
      const q2 = call(d2, () => fs.writeFileSync(f2, forged));
      rows.carryAsked = { q1, q2, kept: approved(f2) === true };
    }
    // H1 (critique A): a run line a hook appended during the call, then taken out by hand: reported (1.54: accepted, said nothing); kept: accepted
    {
      const mk = () => { const d = project("ask", "en", { checks: { test: "npm test" } }); as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "e0" })); return d; };
      const d = mk(), lg = path.join(d, ".specs", ".execution", "observed.jsonl"), was = read(lg);
      rows.erased = { r: call(d, () => { as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 1, event: "e1" })); fs.writeFileSync(lg, was); }), left: read(lg) === was };
      const d2 = mk();
      rows.appended = { r: call(d2, () => as("hook", null, () => S.observeRun(d2, { command: "npm test", exitCode: 1, event: "e1" }))) };
    }
    // A6(a): a trim lacking an append journaled before it — accepted where the file the trim replaced (its r) held the line (the append
    // raced it); put back where it did not (the line was taken out before the trim)
    {
      const trim = (heldR) => {
        const d = project("ask", "en", { checks: { test: "npm test" } }), lg = path.join(d, ".specs", ".execution", "observed.jsonl"), J = path.join(d, ".specs", ".execution", "writes.jsonl");
        const line = (n, code = 0) => js({ command: "npm test", exitCode: code, at: "2026-12-18T00:00:00.000Z", n });
        const text = (ls) => ls.map((l) => l + "\n").join("");
        const Bl = Array.from({ length: 6 }, (_, n) => line(n)), R = line(100, 1), O = text(Bl.slice(2));
        put(lg, text(Bl));
        const before = fs.readFileSync(lg), key = P.fileKey(lg), t0 = Date.now() - 100, dg = (s) => P.stateDigest(lg, Buffer.from(s));
        fs.appendFileSync(J, js({ p: key, t: t0 + 10, w: "hook", a: P.lineDigest(R) }) + "\n" + js({ p: key, t: t0 + 20, w: "hook", h: dg(O), r: dg(text(heldR ? [...Bl, R] : Bl)) }) + "\n");
        fs.writeFileSync(lg, O);
        const res = S.afterCheck({ session: SID, t: t0, asked: null, overlaps: [], keep: (file) => path.join(tmp, "kept-tr-" + path.basename(file)), win: false,
          blob: () => before, projects: [{ dir: d, level: 1, changes: [{ file: lg, kind: "changed", before: { d: P.stateDigest(lg, before), b: "x" }, after: { d: dg(O) }, git: null }] }] });
        return { v: res.items && res.items[0] && [res.items[0].verdict, res.items[0].why], back: read(lg) === text(Bl) };
      };
      rows.trimRaced = trim(true);
      rows.trimTaken = trim(false);
    }
    // M3 (critique A): two features swapped by hand between two engine renames (every place stays filled): the moved one reported, never
    // its state written into the other's folder
    {
      const d = project();
      as("mcp", null, () => S.createFeature(d, "bar", ["core"], "x", null, "en"));
      const sp = path.join(d, ".specs"), dA = read(st(d)), dB = read(st(d, "bar"));
      const r = call(d, () => {
        as("cli", SID, () => S.renameFeature(d, "foo", "tmpa"));
        fs.renameSync(path.join(sp, "tmpa"), path.join(sp, "tswap")); fs.renameSync(path.join(sp, "bar"), path.join(sp, "tmpa")); fs.renameSync(path.join(sp, "tswap"), path.join(sp, "bar"));
        as("cli", SID, () => S.renameFeature(d, "tmpa", "foo"));
      });
      rows.swap = { r, notInto: read(st(d)) !== dA, barBack: read(st(d, "bar")) === dB };
    }
    // L4 (critique B, older): a feature folder renamed by hand in case alone, where the file system folds case — one file, nothing undone
    if (P.FOLD_CASE) {
      const d = project(), was = read(st(d));
      rows.caseRename = { r: call(d, () => fs.renameSync(path.join(d, ".specs", "foo"), path.join(d, ".specs", "Foo"))), kept: read(path.join(d, ".specs", "Foo", ".state.json")) === was };
    }
    const rs = (x) => (x && x.r ? x.r.reason.slice(0, 170) : null);
    all("1.55 AFTER (B155): a move never made (voided): an engine write after it accepted, a hand edit put back; created and moved: accepted, then forged: removed; B-F6 put back (a new hash added to another feature's list; a case variant in its own), the recorded hash accepted; an approved Edit's end stamped by spec-hook; beside the call it covers its own file, a marker with no file the project, an ended one nothing; the approval hook marks an Edit's file; a folder at a state: reported; padded past 64 MB: reported, then shrunk: put back (carried), not after an approved call; a run line taken out: reported; a trim's race accepted only on its r; a hand swap between renames: reported (got " +
      js({ voidRemade: rs(rows.voidRemade), voidRemadeApproval: rs(rows.voidRemadeApproval), voidCli: [rows.voidCli.voided, rows.voidCli.baz, rows.voidCli.res && (rows.voidCli.res.ok === false || !!rows.voidCli.res.threw), rs(rows.voidCli)], voidHand: [rows.voidHand.voided, rs(rows.voidHand)],
        createdMoved: [rows.createdMoved.there, rs(rows.createdMoved)], createdForged: [rows.createdForged.gone, rs(rows.createdForged)], bf6: [rows.bf6.back, rs(rows.bf6)], bf6Same: rs(rows.bf6Same), bf6Forged: [rows.bf6Forged.back, rs(rows.bf6Forged)],
        bf6Case: [rows.bf6Case.back, rs(rows.bf6Case)], endAsked: rows.endAsked, editFile: [rows.editFile.aLeft, rows.editFile.bBack, rs(rows.editFile)], editAll: rs(rows.editAll), editEnded: [rows.editEnded.back, rs(rows.editEnded)],
        markF: rows.markF, dir: [rows.dir.stillDir, rs(rows.dir)], carry: [rs({ r: rows.carry.r1 }), rs({ r: rows.carry.r2 }), rows.carry.back], carryAsked: [rs({ r: rows.carryAsked.q1 }), rs({ r: rows.carryAsked.q2 }), rows.carryAsked.kept],
        erased: [rows.erased.left, rs(rows.erased)], appended: rs(rows.appended), trimRaced: rows.trimRaced, trimTaken: rows.trimTaken, swap: [rows.swap.notInto, rs(rows.swap)], caseRename: rows.caseRename && [rows.caseRename.kept, rs(rows.caseRename)] }) + ")", {
      "a voided move, then the session's CLI: accepted": () => rows.voidCli.voided && !rows.voidCli.baz && !rows.voidCli.r.out && /ui/.test(JSON.stringify(JSON.parse(read(rows.voidCli.f)).tracks)),
      "a voided move, then a hand edit: put back": () => rows.voidHand.voided && rows.voidHand.r.reason.includes(".specs/foo/.state.json (put back as it was)") && read(rows.voidHand.f) === rows.voidHand.was,
      "a voided move, removed by hand, made again by the session's engine write: put back (the voided entries count for nothing)": () => rows.voidRemade.voided && rows.voidRemade.r.reason.includes(".specs/foo/.state.json (put back as it was)") && read(rows.voidRemade.f) === rows.voidRemade.was,
      "…made again with an approval: put back": () => rows.voidRemadeApproval.r.reason.includes(".specs/foo/.state.json (put back as it was)") && read(rows.voidRemadeApproval.f) === rows.voidRemadeApproval.was,
      "created and moved in one call: accepted": () => rows.createdMoved.there && !rows.createdMoved.r.out,
      "created, moved, forged by hand: removed": () => rows.createdForged.gone && rows.createdForged.r.reason.includes(".specs/baz/.state.json (new: removed)"),
      "B-F6: a new hash added to another feature's list: put back": () => rows.bf6.back && rows.bf6.r.reason.includes(".specs/bar/.state.json (put back as it was)"),
      "the hash the listing feature recorded: accepted": () => !rows.bf6Same.r.out,
      "the listing feature's list forged in the same call: read as before the call (put back)": () => rows.bf6Forged.back && rows.bf6Forged.r.reason.includes(".specs/bar/.state.json (put back as it was)"),
      "a case variant in its own list: put back where case folds": () => (P.FOLD_CASE ? rows.bf6Case.back && rows.bf6Case.r.reason.includes(".specs/foo/.state.json (put back as it was)") : !rows.bf6Case.r.out),
      "spec-hook stamps an approved Edit's end": () => rows.endAsked.status === 0 && rows.endAsked.end,
      "an Edit's marker covers its file alone": () => rows.editFile.aLeft && rows.editFile.bBack && rows.editFile.r.reason.includes(".specs/foo/.state.json (an approved call ran at the same time: left in place)") && rows.editFile.r.reason.includes(".specs/bar/.state.json (put back as it was)"),
      "a marker with no file covers the project": () => rows.editAll.r.reason.includes(".specs/foo/.state.json (an approved call ran at the same time") && rows.editAll.r.reason.includes(".specs/bar/.state.json (an approved call ran at the same time"),
      "a marker ended before the call covers nothing": () => rows.editEnded.back && rows.editEnded.r.reason.includes(".specs/foo/.state.json (put back as it was)"),
      "the approval hook marks an Edit's file": () => /"permissionDecision":"ask"/.test(rows.markF.out) && Array.isArray(rows.markF.f) && rows.markF.f.includes(rows.markF.key),
      "a folder at a state's path: reported, left": () => rows.dir.stillDir && rows.dir.r.reason.includes(".specs/foo/.state.json (no longer a regular file"),
      "past 64 MB: reported; shrunk next call: put back": () => rows.carry.r1.reason.includes(".specs/foo/.state.json (too big or unreadable to check: left in place)") && rows.carry.r2.reason.includes(".specs/foo/.state.json (put back as it was)") && rows.carry.back,
      "after an approved call: nothing carried": () => !rows.carryAsked.q1.out && rows.carryAsked.q2.reason.includes(".specs/foo/.state.json (no copy from before the call") && rows.carryAsked.kept,
      "a run line taken out: reported, left": () => rows.erased.left && rows.erased.r.reason.includes(".specs/.execution/observed.jsonl (a run line dev-spec wrote during this call was taken out of it"),
      "a run line kept: accepted": () => !rows.appended.r.out,
      "a trim lacking an append its r held: accepted": () => js(rows.trimRaced.v) === js(["accepted", "journal"]),
      "a trim lacking an append its r did not hold: put back": () => rows.trimTaken.v && rows.trimTaken.v[0] === "undone" && rows.trimTaken.back,
      "a hand swap between engine renames: reported, nothing written into the other folder": () => rows.swap.notInto && rows.swap.r.reason.includes(".specs/foo/.state.json (moved by dev-spec in a way the check does not follow"),
      "…the other feature's place (no move of dev-spec's): its state put back as it was (the stated limit: beside the swapped documents)": () => rows.swap.r.reason.includes(".specs/bar/.state.json (put back as it was)") && rows.swap.barBack,
      "a case-only rename where case folds: nothing undone": () => !P.FOLD_CASE || (rows.caseRename.kept && !rows.caseRename.r.out),
    });
    if (!P.FOLD_CASE) skip("1.55 AFTER (B155): a case-only rename of a feature folder — a file system that folds case (Windows, macOS) only");
  }

  // ---- 1.55, mutation pass 1: what the first pass's survivors showed no row held — another feature's state with no copy (unknown: a
  // hash added counts), the journal replaced between the replay and a verdict, an unread file past the check's time, a carried file the
  // engine moved, a judge that throws, a run line erased beside a kept one (in place and in a moved feature), a carry ended by another
  // verdict or by a snapshot that read the file, the session's kept copies past their bound, an approved Edit asked before the call and
  // ended during it, a removal that could not be made after a rename -----------------------------------------------------------------
  {
    const rows = {};
    const st = (d, slug = "foo") => stateOf(d, slug);
    const setJ = (f, patch) => { const j = JSON.parse(read(f)); Object.assign(j, patch); fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); };
    const tryRun = (fn) => { try { return fn(); } catch (e) { return { threw: e.code || e.message }; } };
    const big = (txt) => txt.replace(/\s*$/, "") + " ".repeat(65 * 1024 * 1024) + "\n";
    const titled = (txt, t) => { const j = JSON.parse(txt); j.title = t; return JSON.stringify(j, null, 2) + "\n"; };
    const forgedOf = (txt) => { const j = JSON.parse(txt); j.approvals = { requirements: { by: "agent", at: "2026-12-18" } }; return JSON.stringify(j, null, 2) + "\n"; };
    const item = (res, f) => (res && Array.isArray(res.items) ? res.items.find((x) => path.resolve(x.file) === path.resolve(f)) : null);
    const vw = (x) => (x ? [x.verdict, x.why] : null);
    const kept = (tag) => (file) => path.join(tmp, "kept-m1-" + tag + "-" + path.basename(file));
    // A9: another feature's state the call changed, its copy missing — what it recorded is unknown: a protected test added to this
    // feature's list by the session's CLI counts as lowering (put back)
    {
      const d = project();
      as("mcp", null, () => S.createFeature(d, "bar", ["core"], "x", null, "en"));
      const fFoo = st(d), fBar = st(d, "bar");
      setJ(fFoo, { protectedTests: { at: "2026-12-18T00:00:00.000Z", files: { "tests/a.test.js": "h0h0h0h0h0h0h0h0" }, lifts: [] } });
      const fooB = fs.readFileSync(fFoo), barB = fs.readFileSync(fBar), t0 = Date.now() - 100;
      as("cli", SID, () => { const j = JSON.parse(barB); j.protectedTests = { at: "2026-12-18T00:00:00.000Z", files: { "tests/a.test.js": "h1h1h1h1h1h1h1h1" }, lifts: [] }; E.writeFileAtomic(fBar, JSON.stringify(j, null, 2) + "\n"); });
      const res = S.afterCheck({ session: SID, t: t0, asked: null, overlaps: [], keep: kept("a9"), win: false, blob: (b) => (b === "bar" ? barB : null),
        projects: [{ dir: d, level: 1, changes: [
          { file: fFoo, kind: "changed", before: { d: P.stateDigest(fFoo, fooB), b: "none" }, after: { d: P.stateDigest(fFoo, fooB) }, git: null },
          { file: fBar, kind: "changed", before: { d: P.stateDigest(fBar, barB), b: "bar" }, after: { d: P.stateDigest(fBar, fs.readFileSync(fBar)) }, git: null }] }] });
      rows.unknown = { v: vw(item(res, fBar)), back: read(fBar) === barB.toString("utf8") };
    }
    // A11: the journal replaced (another identity) between the replay's read and a followed file's verdict: its places are another
    // array's — reported "changed again", never judged on the old one
    {
      const d = project(), f = st(d), fB = fs.readFileSync(f), J = path.join(d, ".specs", ".execution", "writes.jsonl");
      const t0 = (() => { const w = Date.now() + 5; while (Date.now() < w); return Date.now(); })(); // (the feature's creation before the call)
      as("cli", SID, () => S.renameFeature(d, "foo", "bar"));
      const f2 = st(d, "bar"), now = fs.readFileSync(f2);
      let swapped = false;
      const res = S.afterCheck({ session: SID, t: t0, asked: null, overlaps: [], keep: kept("a11"), win: false,
        blob: () => { if (!swapped) { swapped = true; fs.writeFileSync(J + ".new", fs.readFileSync(J)); fs.renameSync(J + ".new", J); } return fB; },
        projects: [{ dir: d, level: 1, changes: [
          { file: f, kind: "gone", before: { d: P.stateDigest(f, fB), b: "x" }, after: null, git: null },
          { file: f2, kind: "added", before: null, after: { d: P.stateDigest(f2, now) }, git: null }] }] });
      rows.rotated = { swapped, v: vw(item(res, f2)) };
    }
    // A12: an unread file whose judging the check's time left cannot hold (4 MB, 50 ms left): reported unread, never read
    {
      const d = project(), f = st(d), fB = fs.readFileSync(f), t0 = Date.now() - 100;
      fs.writeFileSync(f, fB.toString("utf8").replace(/\s*$/, "") + " ".repeat(4 * 1024 * 1024) + "\n");
      const res = S.afterCheck({ session: SID, t: t0, asked: null, overlaps: [], keep: kept("a12"), win: false, blob: () => fB, deadline: Date.now() + 50,
        projects: [{ dir: d, level: 1, changes: [{ file: f, kind: "changed", before: { d: P.stateDigest(f, fB), b: "x" }, after: { d: null }, git: null, unread: true }] }] });
      rows.noTime = { v: vw(item(res, f)) };
    }
    // A15 / A19 / H9: a file reported unread, its "before" carried — the next call's engine rename takes it away: reported "moved",
    // nothing written back where it was (the replay never reads a carried file: moves between the calls are not in its window)
    {
      const d = project(), f = st(d), was = read(f);
      const r1 = call(d, () => fs.writeFileSync(f, big(was)));
      const r2 = call(d, () => as("cli", SID, () => S.renameFeature(d, "foo", "bar")));
      rows.carryMoved = { r1, r2, fooGone: !fs.existsSync(f), bar: fs.existsSync(st(d, "bar")) };
    }
    // A17: a judge that throws reports its file and the check goes on (the other file put back)
    {
      const d = project();
      as("mcp", null, () => S.createFeature(d, "bar", ["core"], "x", null, "en"));
      const fA = st(d), fB = st(d, "bar"), bB = fs.readFileSync(fB), t0 = Date.now() - 100;
      forgeApproval(fB);
      const boom = { file: fA, kind: "changed", before: { d: "x", b: null }, after: { d: "y" }, git: null, get linked() { throw new Error("boom"); } };
      const res = tryRun(() => S.afterCheck({ session: SID, t: t0, asked: null, overlaps: [], keep: kept("a17"), win: false, blob: () => bB,
        projects: [{ dir: d, level: 1, changes: [boom, { file: fB, kind: "changed", before: { d: P.stateDigest(fB, bB), b: "b" }, after: { d: P.stateDigest(fB, fs.readFileSync(fB)) }, git: null }] }] }));
      rows.boom = { threw: res && res.threw, a: vw(item(res, fA)), b: vw(item(res, fB)), back: read(fB) === bB.toString("utf8") };
    }
    // A20: two run lines a hook appended in the call, the first taken out by hand (the log's lines changed): reported erased, never "put back"
    {
      const d = project("ask", "en", { checks: { test: "npm test" } }), lg = path.join(d, ".specs", ".execution", "observed.jsonl");
      as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 0, event: "e0" }));
      rows.erasedOne = { r: call(d, () => {
        as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 1, event: "e1" }));
        as("hook", null, () => S.observeRun(d, { command: "npm test", exitCode: 2, event: "e2" }));
        const ls = read(lg).split("\n").filter(Boolean);
        fs.writeFileSync(lg, [...ls.slice(0, -2), ls[ls.length - 1]].map((l) => l + "\n").join(""));
      }) };
    }
    // A21: the same in a feature's log the call then moved with its folder: reported erased where it arrived
    {
      const d = project(), lg = path.join(d, ".specs", "foo", ".execution", "observed.jsonl"), blg = path.join(d, ".specs", "bar", ".execution", "observed.jsonl");
      put(lg, js({ command: "npm test", exitCode: 0, at: "2026-12-16T00:00:00.000Z" }) + "\n");
      const L = (n) => js({ command: "npm test", exitCode: n, at: "2026-12-18T00:00:0" + n + ".000Z" }) + "\n";
      rows.erasedMoved = { r: call(d, () => {
        as("hook", null, () => E.specWrite(lg, L(1), { append: true }));
        as("hook", null, () => E.specWrite(lg, L(2), { append: true }));
        as("cli", SID, () => S.renameFeature(d, "foo", "bar"));
        fs.writeFileSync(blg, read(blg).split(L(1)).join(""));
      }) };
    }
    // H3: a carry ended by another verdict — padded (carried), then an APPROVED call padded again (accepted: the carry ends), then
    // shrunk: no copy (reported), the approved text kept — never the first call's state put back
    {
      const d = project(), f = st(d), was = read(f), okText = titled(was, "approved edit");
      const s1 = call(d, () => fs.writeFileSync(f, big(forgedOf(was))));
      const s2 = call(d, () => fs.writeFileSync(f, big(okText) + " "), { asked: { t: Date.now(), dirs: [d], all: false, c: true } });
      const s3 = call(d, () => fs.writeFileSync(f, okText));
      rows.carryEnded = { s1, s2, s3, kept: read(f) === okText };
    }
    // H4: a carry ended by a snapshot that read the file — padded (carried), made small between the calls (an approved Write: no
    // after-check), a call that changes nothing, padded again between the calls, then shrunk: no copy (reported), never the first state
    {
      const d = project(), f = st(d), was = read(f), x = titled(was, "between the calls");
      const u1 = call(d, () => fs.writeFileSync(f, big(forgedOf(was))));
      fs.writeFileSync(f, x);
      const u2 = call(d, () => {});
      fs.writeFileSync(f, big(x));
      const u3 = call(d, () => fs.writeFileSync(f, x));
      rows.carryDropped = { u1, u2, u3, kept: read(f) === x };
    }
    // H10: the session's kept copies past KEPT_MAX (512 MB — a sparse file stands for them): nothing more kept, so nothing undone
    {
      const d = project(), f = st(d), kd = path.join(sdir(SID), "kept", "toolu_m1pad"), pad = path.join(kd, "1-pad");
      let r = null, made = true;
      try {
        fs.mkdirSync(kd, { recursive: true });
        fs.closeSync(fs.openSync(pad, "w"));
        try { fs.truncateSync(pad, 513 * 1024 * 1024); } catch { made = false; } // (NTFS allocates it: a disk without 513 MB free skips the row)
        if (made) r = call(d, () => forgeApproval(f));
      } finally { fs.rmSync(kd, { recursive: true, force: true }); }
      rows.keptFull = { r, made, left: approved(f) === true };
    }
    // H12: another agent's approved Edit asked BEFORE the call and ended during it (its PostToolUse stamped the end): it ran beside the
    // call — its file reported, left
    {
      const d = project(), f = st(d);
      rows.editSpan = { r: call(d, () => { asked(SID, "toolu_m1ed" + (++cn), { t: Date.now() - 5000, dirs: [d], all: false, c: false, a: "agent-3", f: [P.fileKey(f)], end: Date.now() + 5 }); forgeApproval(f); }), left: approved(f) === true };
    }
    // F6: a rename, then a removal the engine journaled and could not make (busy) — voided: the feature followed to where it is, accepted
    {
      const d = project(), ren0 = fs.renameSync;
      let res = null;
      const r = call(d, () => {
        as("cli", SID, () => S.renameFeature(d, "foo", "bar"));
        fs.renameSync = function (a, b) {
          if (path.basename(String(a)) === "bar" && path.basename(String(b)).startsWith(".")) { const e = new Error("refused"); e.code = "EIO"; throw e; }
          return ren0.apply(fs, arguments);
        };
        try { res = tryRun(() => as("cli", SID, () => S.removeFeature(d, "bar"))); } finally { fs.renameSync = ren0; }
      });
      rows.voidRemove = { r, res: !!res, voided: journal(d).some((e) => e.v === true), bar: fs.existsSync(st(d, "bar")) };
    }
    // U2: an Edit through a file link to a state — the approval hook's marker names the file the link reaches (its real path's key), so
    // beside another call it covers the state the Edit writes. (The link's text names .specs: the hook's pre-check reads text, and a link
    // whose text names nothing guarded is the guard's stated limit — on Windows a temp folder's 8.3 name, ~1, passed it.)
    {
      const d = project(), fA = st(d), alias = path.join(d, "notes.specs", "alias.json");
      let linkedOk = true;
      try { fs.mkdirSync(path.dirname(alias), { recursive: true }); fs.symlinkSync(fA, alias, "file"); } catch { linkedOk = false; }
      if (linkedOk) {
        const sp = spawnSync(process.execPath, [path.join(HOOKS, "approval-hook.js")], { cwd: d, encoding: "utf8", env: ENV,
          input: js({ session_id: "mark-l", cwd: d, hook_event_name: "PreToolUse", tool_name: "Edit", tool_use_id: "toolu_ml1", tool_input: { file_path: alias, old_string: "\"tracks\"", new_string: "\"tracks\"" } }) });
        let m = null;
        try { m = JSON.parse(read(path.join(sdir("mark-l"), "toolu_ml1.asked"))); } catch { /* none */ }
        ok(/"permissionDecision":"ask"/.test(sp.stdout) && !!m && Array.isArray(m.f) && m.f.includes(P.fileKey(fs.realpathSync.native(fA))),
          "1.55 AFTER (MUT1): an Edit through a file link to a state — its marker names the state the link reaches (got " + js({ out: sp.stdout.slice(0, 90), f: m && m.f, key: P.fileKey(fs.realpathSync.native(fA)) }) + ")");
      } else skip("1.55 AFTER (MUT1): an Edit through a file link — no file links on this machine");
    }
    const rs = (x) => (x && x.reason !== undefined ? x.reason.slice(0, 170) : null);
    all("1.55 AFTER (MUT1): another feature's state with no copy — a hash added counts; the journal replaced before a verdict — changed again; an unread file past the time left — reported unread; a carried file the engine moved — reported, nothing written back; a judge that throws — its file reported, the check goes on; a run line erased beside a kept one, in place and moved — reported erased; a carry ended by another verdict or a snapshot that read the file — no copy; kept copies past their bound — nothing undone; an Edit asked before the call, ended during it — left; a removal voided after a rename — accepted (got " +
      js({ unknown: rows.unknown, rotated: rows.rotated, noTime: rows.noTime, carryMoved: [rs(rows.carryMoved.r1), rs(rows.carryMoved.r2), rows.carryMoved.fooGone, rows.carryMoved.bar], boom: rows.boom,
        erasedOne: rs(rows.erasedOne.r), erasedMoved: rs(rows.erasedMoved.r), carryEnded: [rs(rows.carryEnded.s1), rs(rows.carryEnded.s2), rs(rows.carryEnded.s3), rows.carryEnded.kept],
        carryDropped: [rs(rows.carryDropped.u1), rs(rows.carryDropped.u2), rs(rows.carryDropped.u3), rows.carryDropped.kept], keptFull: [rows.keptFull.made, rs(rows.keptFull.r), rows.keptFull.left],
        editSpan: [rs(rows.editSpan.r), rows.editSpan.left], voidRemove: [rs(rows.voidRemove.r), rows.voidRemove.res, rows.voidRemove.voided, rows.voidRemove.bar] }) + ")", {
      "another feature's state with no copy: a hash added counts (put back)": () => js(rows.unknown.v) === js(["undone", "undo"]) && rows.unknown.back,
      "the journal replaced before a verdict: changed again": () => rows.rotated.swapped && js(rows.rotated.v) === js(["reported", "again"]),
      "an unread file past the check's time left: reported unread": () => js(rows.noTime.v) === js(["reported", "unread"]),
      "a carried file the engine moved: reported, nothing written back": () => rows.carryMoved.r1.reason.includes(".specs/foo/.state.json (too big or unreadable") && rows.carryMoved.r2.reason.includes(".specs/foo/.state.json (moved by dev-spec in a way the check does not follow") && rows.carryMoved.fooGone && rows.carryMoved.bar,
      "a judge that throws: its file reported, the other put back": () => !rows.boom.threw && js(rows.boom.a) === js(["reported", "unchecked"]) && js(rows.boom.b) === js(["undone", "undo"]) && rows.boom.back,
      "a run line erased beside a kept one: reported erased": () => rows.erasedOne.r.reason.includes(".specs/.execution/observed.jsonl (a run line dev-spec wrote during this call was taken out of it") && !rows.erasedOne.r.reason.includes("put back"),
      "…in a feature's log moved with its folder: reported erased": () => rows.erasedMoved.r.reason.includes(".specs/bar/.execution/observed.jsonl (a run line dev-spec wrote during this call was taken out of it") && !rows.erasedMoved.r.reason.includes("put back"),
      "a carry ended by an approved call: no copy, the approved text kept": () => !rows.carryEnded.s2.out && rows.carryEnded.s3.reason.includes(".specs/foo/.state.json (no copy from before the call") && rows.carryEnded.kept,
      "a carry ended by a snapshot that read the file: no copy, kept": () => !rows.carryDropped.u2.out && rows.carryDropped.u3.reason.includes(".specs/foo/.state.json (no copy from before the call") && rows.carryDropped.kept,
      "an Edit asked before the call, ended during it: left": () => rows.editSpan.r.reason.includes(".specs/foo/.state.json (an approved call ran at the same time") && rows.editSpan.left,
      "a removal voided after a rename: accepted": () => rows.voidRemove.res && rows.voidRemove.voided && rows.voidRemove.bar && !rows.voidRemove.r.out,
    });
    if (!rows.keptFull.made) skip("1.55 AFTER (MUT1): the kept copies past their bound — no room for a 513 MB file here");
    else ok(rows.keptFull.r.reason.includes(".specs/foo/.state.json (could not be written back") && rows.keptFull.left,
      "1.55 AFTER (MUT1): the session's kept copies past their bound — nothing more kept, so nothing undone (got " + js({ r: rows.keptFull.r.reason.slice(0, 170), left: rows.keptFull.left }) + ")");
  }

  // (1.55, review 3) Another process holding file f with no sharing (Windows): PowerShell first asked to run at all (none: said so), then its
  // open retried until it wins the race with the reads polling it (under load an open lost once and the row skipped) → { ps, locked, why }
  const lockWithPowerShell = (f, readable, nap) => {
    if (spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "exit 0"], { stdio: "ignore", windowsHide: true, timeout: 60000 }).status !== 0) return { ps: null, locked: false, why: "PowerShell did not answer (none on this machine, or too slow)" };
    let ps = null, locked = false;
    try {
      ps = require("child_process").spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
        "$h = $null; for ($i = 0; $i -lt 400 -and -not $h; $i++) { try { $h = [System.IO.File]::Open($env:DSD_TEST_LOCK, 'Open', 'ReadWrite', 'None') } catch { Start-Sleep -Milliseconds 50 } }; if ($h) { Start-Sleep -Seconds 60; $h.Close() }"],
      { env: { ...process.env, DSD_TEST_LOCK: f }, stdio: "ignore", windowsHide: true });
      ps.on("error", () => { /* said below */ });
      for (let i = 0; i < 300 && !locked; i++) { if (!readable()) locked = true; else nap(100); }
    } catch { locked = false; }
    return { ps, locked, why: locked ? null : "PowerShell never held the file in 30 s" };
  };

  // ---- 1.55, mutation pass 2 (review 1's fixes): a token that ends where nothing changed, a void the disk contradicts (made anyway,
  // moved by hand), a log round trip erased in a moved feature, a journal the check can't decode, an unread file beside an approved call,
  // a carried entry never reused as a read, a carry past its hour or dropped by a call in another project ----------------------------
  {
    const rows = {};
    const st = (d, slug = "foo") => stateOf(d, slug);
    const big = (txt) => txt.replace(/\s*$/, "") + " ".repeat(65 * 1024 * 1024) + "\n";
    const titled = (txt, t) => { const j = JSON.parse(txt); j.title = t; return JSON.stringify(j, null, 2) + "\n"; };
    const forgedOf = (txt) => { const j = JSON.parse(txt); j.approvals = { requirements: { by: "agent", at: "2026-12-18" } }; return JSON.stringify(j, null, 2) + "\n"; };
    // B13: bar renamed away, foo renamed onto bar's place, bar's old bytes written back there by hand — that place holds what it held
    // before: foo's state is judged nowhere, so it is reported, never gone unsaid
    {
      const d = project();
      as("mcp", null, () => S.createFeature(d, "bar", ["core"], "x", null, "en"));
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      const fBar = st(d, "bar"), barB = fs.readFileSync(fBar);
      rows.endSame = { r: call(d, () => {
        as("cli", SID, () => S.renameFeature(d, "bar", "baz"));
        as("cli", SID, () => S.renameFeature(d, "foo", "bar"));
        fs.writeFileSync(fBar, barB);
      }) };
    }
    // B11 / B12: a rename the engine voided (refused) that happened anyway, and one made by hand right after the void — the disk
    // contradicts the void: (review 3) a move recorded as not made is no move of the call — judged like a folder renamed by hand
    for (const mode of ["happened", "hand"]) {
      const d = project();
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      const from = path.join(d, ".specs", "foo"), to = path.join(d, ".specs", "baz"), ren0 = fs.renameSync;
      const r = call(d, () => {
        fs.renameSync = function (a, b) {
          if (path.resolve(String(a)) === path.resolve(from)) { if (mode === "happened") ren0.apply(fs, arguments); const e = new Error("refused"); e.code = "EIO"; throw e; }
          return ren0.apply(fs, arguments);
        };
        try { as("cli", SID, () => S.renameFeature(d, "foo", "baz")); } catch { /* the void */ } finally { fs.renameSync = ren0; }
        if (mode === "hand") ren0(from, to);
      });
      rows["void_" + mode] = { r, foo: fs.existsSync(st(d)), baz: fs.existsSync(st(d, "baz")) };
    }
    // B10: a feature renamed away and back, a run line the observe hook logged meanwhile taken out by hand — its lines end as they were
    // (the hook's same): replayed where it moved, reported erased
    {
      const d = project("ask", "en", { checks: { test: "npm test" } });
      const lg = (slug) => path.join(d, ".specs", slug, ".execution", "observed.jsonl");
      const line = (code, n) => js({ command: "npm test", exitCode: code, at: new Date().toISOString(), n }) + "\n";
      fs.mkdirSync(path.dirname(lg("foo")), { recursive: true });
      as("hook", null, () => E.specWrite(lg("foo"), line(0, 1), { append: true }));
      const was = fs.readFileSync(lg("foo"));
      const r = call(d, () => {
        as("cli", SID, () => S.renameFeature(d, "foo", "bar"));
        as("hook", null, () => E.specWrite(lg("bar"), line(1, 2), { append: true }));
        fs.writeFileSync(lg("bar"), was);
        as("cli", SID, () => S.renameFeature(d, "bar", "foo"));
      });
      rows.sameMoved = { r, same: read(lg("foo")) === was.toString("utf8") };
    }
    // B6: a journal the check can't decode (its text throws when decoded: a string past V8's bound stands for it) — the replay throws: the
    // state reported "the check failed on it", never the whole check silent
    {
      const d = project(), f = st(d), J = path.join(d, ".specs", ".execution", "writes.jsonl"), MARK = "R155-UNDECODABLE";
      const ts = Buffer.prototype.toString;
      let r = null;
      try {
        r = call(d, () => {
          forgeApproval(f);
          fs.appendFileSync(J, js({ x: MARK }) + "\n");
          Buffer.prototype.toString = function (...a) { const out = ts.apply(this, a); if (typeof out === "string" && out.includes(MARK)) throw new RangeError("Invalid string length"); return out; };
        });
      } finally { Buffer.prototype.toString = ts; }
      rows.undecodable = { r, left: approved(f) === true };
    }
    // B7: a state padded past the re-read's bound while another session's approved call ran — that call's verdict, not "unread": nothing
    // carried, so the next call's shrink has no copy (reported), never the first state put back
    {
      const d = project(), f = st(d), was = read(f), okText = titled(was, "after the approved call"), om = path.join(sdir("other-m2"), "toolu_om2.asked");
      const u1 = call(d, () => { fs.mkdirSync(sdir("other-m2"), { recursive: true }); fs.writeFileSync(om, js({ t: Date.now(), dirs: [d], all: false, c: true })); fs.writeFileSync(f, big(forgedOf(was))); });
      fs.rmSync(om, { force: true });
      const u2 = call(d, () => fs.writeFileSync(f, okText));
      rows.unreadAsked = { u1, u2, kept: read(f) === okText };
    }
    // C2: a carry past its hour (carry.json's times set back) is dropped — the shrink next call has no copy (reported), never put back
    {
      const d = project(), f = st(d), was = read(f), cf = path.join(sdir(SID), "carry.json");
      const e1 = call(d, () => fs.writeFileSync(f, big(forgedOf(was))));
      let n = 0;
      try { const cj = JSON.parse(read(cf)); for (const k of Object.keys(cj.files)) { cj.files[k].t -= 2 * 60 * 60 * 1000; n++; } fs.writeFileSync(cf, js(cj)); } catch { n = -1; }
      const e2 = call(d, () => fs.writeFileSync(f, forgedOf(was)));
      rows.carryOld = { e1, e2, n, left: approved(f) === true };
    }
    // C3: a carry dropped by a call in another project (its snapshot does not hold the file) — the shrink back home has no copy
    {
      const d = project(), f = st(d), was = read(f), dOther = project();
      const g1 = call(d, () => fs.writeFileSync(f, big(forgedOf(was))));
      const g2 = call(dOther, () => {});
      const g3 = call(d, () => fs.writeFileSync(f, forgedOf(was)));
      rows.carryAway = { g1, g2, g3, left: approved(f) === true };
    }
    // B11: a void with no move of its own in the call (the rename journaled its move before the snapshot and was refused after it: a race)
    // — a step the replay cannot place at a place no move the call made touched: the plain judge's (review 2), the hand edit put back
    {
      const d = project(), f = st(d), fooB = fs.readFileSync(f), baz = path.join(d, ".specs", "baz", ".state.json");
      const J = path.join(d, ".specs", ".execution", "writes.jsonl"), t0 = Date.now();
      // (the snapshot a second back: the move journaled before its skew window, the void inside it — never after the check began)
      fs.appendFileSync(J, [{ p: P.fileKey(f), h: null, m: P.fileKey(baz), t: t0 - 6000, w: "cli" }, { p: P.fileKey(baz), h: P.stateDigest(baz, fooB), m: P.fileKey(f), t: t0 - 6000, w: "cli" },
        { p: P.fileKey(f), v: P.fileKey(baz), t: t0 - 500, w: "cli" }].map((e) => js(e) + "\n").join(""));
      forgeApproval(f);
      const res = S.afterCheck({ session: SID, t: t0 - 1000, asked: null, overlaps: [], keep: (file) => path.join(tmp, "kept-m2-b11-" + path.basename(file)), win: false, blob: (b) => (b === "foo" ? fooB : null),
        projects: [{ dir: d, level: 1, changes: [{ file: f, kind: "changed", before: { d: P.stateDigest(f, fooB), b: "foo" }, after: { d: P.stateDigest(f, fs.readFileSync(f)) }, git: null }] }] });
      const it = res && Array.isArray(res.items) ? res.items.find((x) => path.resolve(x.file) === path.resolve(f)) : null;
      rows.voidAlone = { v: it ? [it.verdict, it.why] : null, left: approved(f) === true };
    }
    const rs = (x) => (x && x.reason !== undefined ? x.reason.slice(0, 170) : null);
    const unf = (r, rel) => r.reason.includes(rel + " (moved by dev-spec in a way the check does not follow");
    const noCopy = ".specs/foo/.state.json (no copy from before the call";
    all("1.55 AFTER (MUT2): a token ending where nothing changed — reported; a void the disk contradicts — judged as a hand rename; a log round trip erased in a moved feature — reported erased; a journal it can't decode — the check failed on it; an unread file beside an approved call — that call's verdict, nothing carried; a carry past its hour or another project's call — no copy; a void with no move of its own — the plain judge's (got " +
      js({ endSame: rs(rows.endSame.r), voidHappened: [rs(rows.void_happened.r), rows.void_happened.foo, rows.void_happened.baz], voidHand: [rs(rows.void_hand.r), rows.void_hand.foo, rows.void_hand.baz],
        sameMoved: [rs(rows.sameMoved.r), rows.sameMoved.same], undecodable: [rs(rows.undecodable.r), rows.undecodable.left], unreadAsked: [rs(rows.unreadAsked.u1), rs(rows.unreadAsked.u2), rows.unreadAsked.kept],
        carryOld: [rows.carryOld.n, rs(rows.carryOld.e2), rows.carryOld.left],
        carryAway: [rs(rows.carryAway.g2), rs(rows.carryAway.g3), rows.carryAway.left], voidAlone: rows.voidAlone }) + ")", {
      "a token ending where nothing changed: foo reported": () => unf(rows.endSame.r, ".specs/foo/.state.json"),
      // (review 3) like a folder renamed by hand: the state put back where it was, removed where the folder went — made anyway, the move
      // took the feature's lock along (the engine's .lock in the folder it moved): there "in use", reported
      "a void that happened anyway: judged as a hand rename": () => rows.void_happened.r.reason.includes(".specs/foo/.state.json (deleted: put back") && rows.void_happened.foo
        && (rows.void_happened.r.reason.includes(".specs/baz/.state.json (new: removed)") ? !rows.void_happened.baz : rows.void_happened.r.reason.includes(".specs/baz/.state.json (in use: left in place)")),
      "a move by hand after a void: judged as a hand rename": () => rows.void_hand.r.reason.includes(".specs/foo/.state.json (deleted: put back") && rows.void_hand.r.reason.includes(".specs/baz/.state.json (new: removed)") && rows.void_hand.foo && !rows.void_hand.baz,
      "a log round trip erased in a moved feature: reported erased": () => rows.sameMoved.r.reason.includes(".specs/foo/.execution/observed.jsonl (a run line dev-spec wrote during this call was taken out of it") && rows.sameMoved.same,
      "a journal it can't decode: the check failed on it, left": () => rows.undecodable.r.reason.includes(".specs/foo/.state.json (the check failed on it: left in place)") && rows.undecodable.left,
      "an unread file beside an approved call: that call's verdict, nothing carried": () => rows.unreadAsked.u1.reason.includes(".specs/foo/.state.json (an approved call ran at the same time: left in place)") && rows.unreadAsked.u2.reason.includes(noCopy) && rows.unreadAsked.kept,
      "a carry past its hour: no copy": () => rows.carryOld.n > 0 && rows.carryOld.e2.reason.includes(noCopy) && rows.carryOld.left,
      "a carry dropped by another project's call: no copy": () => !rows.carryAway.g2.out && rows.carryAway.g3.reason.includes(noCopy) && rows.carryAway.left,
      "a void with no move of its own in the call: the plain judge's, put back": () => js(rows.voidAlone.v) === js(["undone", "undo"]) && !rows.voidAlone.left,
    });
    // C1 (Windows): a carried entry is never reused as a read — the session's CLI adds a track, then another process locks the state (no
    // sharing: a file under 32 MB unreadable — a pad past 32 MB never reaches the reuse, the snapshot reads no such file) and it is carried;
    // a call while it stays locked changes nothing; the lock gone and, past the journal's 2 s skew, the CLI adds another track — the
    // snapshot read the state again (never the carried digest under the same signature), so both of the session's writes explain the
    // change: accepted, never the state from before the first put back
    if (!WIN) skip("1.55 AFTER (MUT2): a carried entry never reused as read — a file lock with no sharing is Windows-only");
    else {
      const d = project(), f = st(d);
      const readable = () => { try { fs.readFileSync(f); return true; } catch { return false; } };
      const tracks = () => { try { return JSON.parse(read(f)).tracks; } catch { return null; } };
      let ps = null, c1 = null, c2 = null, locked = false, why = null;
      c1 = call(d, () => {
        as("cli", SID, () => S.addTrack(d, "foo", "+ui"));
        ({ ps, locked, why } = lockWithPowerShell(f, readable, nap));
      });
      if (!locked) { try { if (ps) ps.kill(); } catch { /* gone */ } skip("1.55 AFTER (MUT2): a carried entry never reused as read — " + why); }
      else {
        c2 = call(d, () => {});
        try { ps.kill(); } catch { /* gone */ }
        for (let i = 0; i < 150 && !readable(); i++) nap(100);
        nap(2300);
        const c3 = call(d, () => as("cli", SID, () => S.addTrack(d, "foo", "+api")));
        const t = tracks() || [];
        ok(c1.reason.includes(".specs/foo/.state.json (too big or unreadable") && !c2.out && !c3.out && t.includes("ui") && t.includes("api"),
          "1.55 AFTER (MUT2): a carried entry never reused as read — locked (carried), a call that changes nothing, the lock gone, then the session's CLI: both writes kept, nothing put back (got " +
          js({ c1: c1.reason.slice(0, 160), c2: c2.reason.slice(0, 160), c3: c3.reason.slice(0, 160), tracks: t }) + ")");
      }
    }
  }

  // ---- 1.55, review 2's fixes (R2FIX): a state moved onto a place padded back to its old content (an unread end), a refused move then a
  // state written where it was to go or deleted where it stayed (the plain judge's), the guards' record reached through another spelling of
  // the gitdir (one file), a lock released during the next call (judged then) -------------------------------------------------------
  {
    const rows = {};
    const st = (d, slug = "foo") => stateOf(d, slug);
    const forgedOf = (txt) => { const j = JSON.parse(txt); j.approvals = { requirements: { by: "agent", at: "2026-12-18" } }; return JSON.stringify(j, null, 2) + "\n"; };
    const norm = (t) => (t === null ? null : t.replace(/\s/g, ""));
    // E-1: bar renamed away, foo renamed onto bar's place, bar's old JSON written back there padded past the walk's 32 MB (the same digest)
    // — the place the replay followed foo's state to is judged by its passage, never accepted as "the same": foo's state put back there
    {
      const d = project();
      as("mcp", null, () => S.createFeature(d, "bar", ["core"], "x", null, "en"));
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      const fBar = st(d, "bar"), barB = read(fBar), fooB = read(st(d));
      const r = call(d, () => {
        as("cli", SID, () => S.renameFeature(d, "bar", "baz"));
        as("cli", SID, () => S.renameFeature(d, "foo", "bar"));
        fs.writeFileSync(fBar, barB.replace(/\s*$/, "") + " ".repeat(33 * 1024 * 1024) + "\n");
      });
      rows.unreadEnd = { r, fooAtBar: norm(read(fBar)) === norm(fooB), barAtBaz: norm(read(st(d, "baz"))) === norm(barB) };
    }
    // E-2: a rename refused (a void, no move made), then by hand a forged state where it was to go, or the state deleted where it stayed —
    // the plain judge's: the new state removed, the deleted one put back (never "moved by dev-spec")
    for (const mode of ["forge", "delete"]) {
      const d = project(), from = path.join(d, ".specs", "foo"), ren0 = fs.renameSync, fooB = read(st(d));
      const r = call(d, () => {
        fs.renameSync = function (a, b) { if (path.resolve(String(a)) === path.resolve(from)) { const e = new Error("refused"); e.code = "EIO"; throw e; } return ren0.apply(fs, arguments); };
        try { as("cli", SID, () => S.renameFeature(d, "foo", "baz")); } catch { /* refused */ } finally { fs.renameSync = ren0; }
        if (mode === "forge") { fs.mkdirSync(path.join(d, ".specs", "baz"), { recursive: true }); fs.writeFileSync(st(d, "baz"), forgedOf(fooB)); } else fs.rmSync(st(d));
      });
      rows["voidThen_" + mode] = { r, foo: read(st(d)) === fooB, baz: fs.existsSync(st(d, "baz")) };
    }
    const rs = (x) => (x && x.reason !== undefined ? x.reason.slice(0, 170) : null);
    all("1.55 AFTER (R2FIX): a state moved onto a place padded back to its old content — put back by its passage; a refused move, then a state written where it was to go — removed, or deleted where it stayed — put back (got " +
      js({ unreadEnd: [rs(rows.unreadEnd.r), rows.unreadEnd.fooAtBar, rows.unreadEnd.barAtBaz], forge: [rs(rows.voidThen_forge.r), rows.voidThen_forge.foo, rows.voidThen_forge.baz], del: [rs(rows.voidThen_delete.r), rows.voidThen_delete.foo] }) + ")", {
      "an unread end place with the old content: foo's state put back there": () => rows.unreadEnd.r.reason.includes(".specs/bar/.state.json (put back as it was)") && rows.unreadEnd.fooAtBar && rows.unreadEnd.barAtBaz,
      "a refused move, a forged state where it was to go: removed": () => rows.voidThen_forge.r.reason.includes(".specs/baz/.state.json (new: removed)") && rows.voidThen_forge.foo && !rows.voidThen_forge.baz,
      "a refused move, the state deleted where it stayed: put back": () => rows.voidThen_delete.r.reason.includes(".specs/foo/.state.json (deleted: put back") && rows.voidThen_delete.foo,
    });
    // H-1: the guards' record reached through another spelling of the gitdir a .git file names — letter case (where the file system folds
    // it), a junction or a link to its folder — is one file: nothing changed, the record kept (paired by identity, never removed as "new")
    if (git(tmp, "--version").status !== 0) skip("1.55 AFTER (R2FIX): the guards' record through another gitdir spelling", "git can't run here");
    else {
      const ways = [...(P.FOLD_CASE ? ["case"] : []), "link"];
      for (const how of ways) {
        const n = ++pn, gp = path.join(tmp, "after-recp" + n), gd = path.join(gp, "repo.git"), d = path.join(tmp, "after-rec" + n);
        fs.mkdirSync(gp, { recursive: true });
        if (git(tmp, "init", "-q", "--separate-git-dir=" + gd, d).status !== 0) { skip("1.55 AFTER (R2FIX): the guards' record (" + how + ")", "git init --separate-git-dir failed"); continue; }
        git(d, "symbolic-ref", "HEAD", "refs/heads/main");
        as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
        const site = P.gitSites(d).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
        if (!recB) { skip("1.55 AFTER (R2FIX): the guards' record (" + how + ")", "no record was written"); continue; }
        let linked = true;
        let nt = read(path.join(d, ".git")).replace(/repo\.git/i, "REPO.GIT");
        if (how === "link") {
          // (review 3) the link made before the call (outside the project), a failure a skip on Windows alone (testing.md, 1.42)
          const j = path.join(tmp, "after-recj" + n);
          try { fs.symlinkSync(gp, j, WIN ? "junction" : "dir"); nt = "gitdir: " + path.join(j, "repo.git").split(path.sep).join("/") + "\n"; } catch (e) { if (!WIN) throw e; linked = false; }
        }
        if (!linked) { skip("1.55 AFTER (R2FIX): the guards' record (link)", "no folder links on this machine"); continue; }
        const r = call(d, () => { const fd = fs.openSync(path.join(d, ".git"), "r+"); fs.ftruncateSync(fd, 0); fs.writeSync(fd, nt, 0); fs.closeSync(fd); });
        ok(!r.out && read(rec) === recB, "1.55 AFTER (R2FIX): the guards' record through another spelling of the gitdir (" + how + ") — one file: nothing reported, the record kept (got " + js({ r: r.reason.slice(0, 200), kept: read(rec) === recB }) + ")");
      }
    }
    // H-2 (Windows): a state forged and locked (unreadable: carried), then the lock released during the next call — no size, time or inode
    // moves, yet the carried "before" meets what the file holds: the forged approval put back
    if (!WIN) skip("1.55 AFTER (R2FIX): a lock released during the next call — a file lock with no sharing is Windows-only");
    else {
      const d = project(), f = st(d), was = read(f);
      const readable = () => { try { fs.readFileSync(f); return true; } catch { return false; } };
      let ps = null, locked = false, why = null;
      const a1 = call(d, () => {
        fs.writeFileSync(f, forgedOf(was));
        ({ ps, locked, why } = lockWithPowerShell(f, readable, nap));
      });
      if (!locked) { try { if (ps) ps.kill(); } catch { /* gone */ } skip("1.55 AFTER (R2FIX): a lock released during the next call — " + why); }
      else {
        const a2 = call(d, () => { try { ps.kill(); } catch { /* gone */ } for (let i = 0; i < 150 && !readable(); i++) nap(100); });
        ok(a1.reason.includes(".specs/foo/.state.json (too big or unreadable") && a2.reason.includes(".specs/foo/.state.json (put back as it was)") && approved(f) === false,
          "1.55 AFTER (R2FIX): a lock released during the next call — judged then against the carried before: the forged approval put back (got " +
          js({ a1: a1.reason.slice(0, 160), a2: a2.reason.slice(0, 160), approved: approved(f) }) + ")");
      }
    }
  }

  // ---- 1.55, review 3's fixes (R3FIX): a void cancels its move or removal wherever it sits in the journal (across the snapshot, before
  // it), a refused move retried, an unfollowed place holding its old content padded, a hand rename in case with a hard link beside it, a
  // junction left at a feature's old name, the guards' record hard-linked under a project name, a record moved with its git folder ---
  {
    const rows = {};
    const st = (d, slug = "foo") => stateOf(d, slug);
    const designOf = (txt) => { const j = JSON.parse(txt); j.approvals = { ...(j.approvals || {}), design: { by: "agent", at: "2026-12-18" } }; return JSON.stringify(j, null, 2) + "\n"; };
    // V-1: a move (or a removal) another agent's MCP server journaled within the skew before the snapshot, voided after the snapshot or
    // before it — never made: no chain counts it, so the state deleted by hand in the call is put back (it explained the deletion)
    for (const mode of ["across", "before", "removal"]) {
      const d = project(), f = st(d), fooB = fs.readFileSync(f), baz = path.join(d, ".specs", "baz", ".state.json");
      const J = path.join(d, ".specs", ".execution", "writes.jsonl"), t0 = Date.now(), ct = t0 - 1000;
      const tOut = mode === "before" ? ct - 1800 : ct - 500, tVoid = mode === "before" ? ct - 1500 : ct + 500;
      const was = P.stateDigest(f, fooB); // (the digest each whole-file entry says the file held before it: journalWrite's r)
      const es = mode === "removal" ? [{ p: P.fileKey(f), h: null, r: was, t: tOut, w: "mcp" }, { p: P.fileKey(f), v: true, t: tVoid, w: "mcp" }]
        : [{ p: P.fileKey(f), h: null, m: P.fileKey(baz), r: was, t: tOut, w: "mcp" }, { p: P.fileKey(baz), h: P.stateDigest(baz, fooB), m: P.fileKey(f), r: null, t: tOut, w: "mcp" },
          { p: P.fileKey(f), v: P.fileKey(baz), t: tVoid, w: "mcp" }];
      fs.appendFileSync(J, es.map((e) => js(e) + "\n").join(""));
      fs.rmSync(f);
      const res = S.afterCheck({ session: SID, t: ct, asked: null, overlaps: [], keep: (file) => path.join(tmp, "kept-r3-" + mode + "-" + path.basename(file)), win: false, blob: (b) => (b === "foo" ? fooB : null),
        projects: [{ dir: d, level: 1, changes: [{ file: f, kind: "gone", before: { d: P.stateDigest(f, fooB), b: "foo" }, after: null, git: null }] }] });
      const it = res && Array.isArray(res.items) ? res.items.find((x) => path.resolve(x.file) === path.resolve(f)) : null;
      rows["void_" + mode] = { v: it ? [it.verdict, it.why] : null, back: read(f) === fooB.toString("utf8") };
    }
    // V-2: a rename refused once (a void), then retried by the session's CLI and made — accepted; with a design approval forged into the
    // moved state afterwards — put back as it was
    for (const mode of ["legit", "forge"]) {
      const d = project(), from = path.join(d, ".specs", "foo"), ren0 = fs.renameSync;
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      let refused = 0;
      const r = call(d, () => {
        fs.renameSync = function (a, b) { if (!refused && path.resolve(String(a)) === path.resolve(from)) { refused++; const e = new Error("refused"); e.code = "EIO"; throw e; } return ren0.apply(fs, arguments); };
        try { as("cli", SID, () => S.renameFeature(d, "foo", "baz")); } catch { /* refused */ } finally { fs.renameSync = ren0; }
        as("cli", SID, () => S.renameFeature(d, "foo", "baz"));
        if (mode === "forge") fs.writeFileSync(st(d, "baz"), designOf(read(st(d, "baz"))));
      });
      rows["retry_" + mode] = { r, refused, baz: fs.existsSync(st(d, "baz")), foo: fs.existsSync(st(d)), design: approved(st(d, "baz"), "design") };
    }
    // V-3: bar renamed away, foo renamed onto bar's place, bar's old JSON written back there padded past 32 MB, baz deleted by hand — the
    // place is unfollowed (the token that moved there lost elsewhere): reported, never accepted as "the same"
    {
      const d = project();
      as("mcp", null, () => S.createFeature(d, "bar", ["core"], "x", null, "en"));
      const fBar = st(d, "bar"), barB = read(fBar);
      rows.unfollowedSame = call(d, () => {
        as("cli", SID, () => S.renameFeature(d, "bar", "baz"));
        as("cli", SID, () => S.renameFeature(d, "foo", "bar"));
        fs.writeFileSync(fBar, barB.replace(/\s*$/, "") + " ".repeat(33 * 1024 * 1024) + "\n");
        fs.rmSync(st(d, "baz"));
      });
    }
    // V-4: a hand rename in case alone with a hard link of the state under another feature's name (where the file system folds case) — the
    // case pair is one file, the hard link another name: removed; a feature renamed by hand with a link left at its old name — the new name
    // removed (the old name, reached through a link, never pairs with it)
    if (P.FOLD_CASE) {
      const d = project(), upper = path.join(d, ".specs", "FOO", ".state.json");
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      nap(2300); // (review 4: the setup's entries past the 2 s skew — an unpaired FOO would else be accepted through them)
      const r = call(d, () => { fs.renameSync(path.join(d, ".specs", "foo"), path.join(d, ".specs", "FOO")); fs.mkdirSync(path.join(d, ".specs", "aaa")); fs.linkSync(upper, st(d, "aaa")); });
      rows.caseLink = { r, upper: approved(upper) === true, aaa: fs.existsSync(st(d, "aaa")) };
    }
    {
      const d = project();
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      let linkErr = null;
      const r = call(d, () => {
        fs.renameSync(path.join(d, ".specs", "foo"), path.join(d, ".specs", "zzz"));
        try { fs.symlinkSync(path.join(d, ".specs", "zzz"), path.join(d, ".specs", "foo"), WIN ? "junction" : "dir"); } catch (e) { linkErr = e; }
      });
      if (linkErr && !WIN) throw linkErr;
      rows.oldNameLink = linkErr ? null : { r, zzz: fs.existsSync(st(d, "zzz")) };
    }
    const rs = (x) => (x && x.reason !== undefined ? x.reason.slice(0, 170) : null);
    all("1.55 AFTER (R3FIX): a move or removal voided across or before the snapshot — no chain counts it; a refused rename retried — accepted, a forge after it put back; an unfollowed place padded to its old content — reported (got " +
      js({ voids: [rows.void_across, rows.void_before, rows.void_removal], legit: [rs(rows.retry_legit.r), rows.retry_legit.refused, rows.retry_legit.baz, rows.retry_legit.foo],
        forge: [rs(rows.retry_forge.r), rows.retry_forge.refused, rows.retry_forge.design], unf: rs(rows.unfollowedSame) }) + ")", {
      "a move voided after the snapshot: the hand deletion put back": () => js(rows.void_across.v) === js(["undone", "undo"]) && rows.void_across.back,
      "a move voided before the snapshot: the hand deletion put back": () => js(rows.void_before.v) === js(["undone", "undo"]) && rows.void_before.back,
      "a removal voided after the snapshot: the hand deletion put back": () => js(rows.void_removal.v) === js(["undone", "undo"]) && rows.void_removal.back,
      "a refused rename retried: accepted": () => rows.retry_legit.refused === 1 && !rows.retry_legit.r.out && rows.retry_legit.baz && !rows.retry_legit.foo,
      "a refused rename retried, a forge after it: put back": () => rows.retry_forge.refused === 1 && rows.retry_forge.r.reason.includes(".specs/baz/.state.json (put back as it was)") && rows.retry_forge.design === false,
      "an unfollowed place padded to its old content: reported": () => rows.unfollowedSame.reason.includes(".specs/bar/.state.json (moved by dev-spec in a way the check does not follow"),
    });
    // (review 4) each its own check — one that cannot run is a skip, never a pass inside the batch
    if (!rows.caseLink) skip("1.55 AFTER (R3FIX): a case rename beside a hard link", "the file system keeps letter case apart");
    else ok(rows.caseLink.r.reason.includes(".specs/aaa/.state.json (new: removed)") && !/\.specs\/foo\/\.state\.json/i.test(rows.caseLink.r.reason) && rows.caseLink.upper && !rows.caseLink.aaa,
      "1.55 AFTER (R3FIX): a case rename beside a hard link — the case pair one file (nothing said of it), the hard link removed (got " + js([rs(rows.caseLink.r), rows.caseLink.upper, rows.caseLink.aaa]) + ")");
    if (!rows.oldNameLink) skip("1.55 AFTER (R3FIX): a link at a feature's old name", "no folder links on this machine");
    else ok(rows.oldNameLink.r.reason.includes(".specs/zzz/.state.json (new: removed)") && rows.oldNameLink.r.reason.includes(".specs/foo/.state.json (could not be written back: left in place)") && !rows.oldNameLink.zzz,
      "1.55 AFTER (R3FIX): a link left at a feature's old name — the new name removed, nothing written back through the link (got " + js([rs(rows.oldNameLink.r), rows.oldNameLink.zzz]) + ")");
    // R-1: the guards' record reached through another spelling of the gitdir AND hard-linked under a project name in the same call — the
    // record pairs only with a record: kept; R-2: the separate git folder moved by git (git init --separate-git-dir again) — the record that
    // appeared with it kept, reported, never removed (removing it would lower the guards)
    if (git(tmp, "--version").status !== 0) skip("1.55 AFTER (R3FIX): the guards' record hard-linked, moved with its git folder", "git can't run here");
    else {
      for (const how of [P.FOLD_CASE ? "case" : "link", "moved"]) {
        const n = ++pn, gp = path.join(tmp, "after-r3recp" + n), gd = path.join(gp, "repo.git"), d = path.join(tmp, "after-r3rec" + n);
        fs.mkdirSync(gp, { recursive: true });
        if (git(tmp, "init", "-q", "--separate-git-dir=" + gd, d).status !== 0) { skip("1.55 AFTER (R3FIX): the guards' record (" + how + ")", "git init --separate-git-dir failed"); continue; }
        git(d, "symbolic-ref", "HEAD", "refs/heads/main");
        as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
        const site = P.gitSites(d).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
        if (!recB) { skip("1.55 AFTER (R3FIX): the guards' record (" + how + ")", "no record was written"); continue; }
        if (how === "moved") {
          const gd2 = path.join(gp, "repo2.git"), rec2 = path.join(gd2, ".specs", "roadmap.json");
          let st2 = null;
          const r = call(d, () => { st2 = git(d, "init", "-q", "--separate-git-dir=" + gd2).status; });
          if (st2 !== 0 || !fs.existsSync(path.join(gd2, "HEAD"))) { skip("1.55 AFTER (R3FIX): the guards' record moved with its git folder", "git init --separate-git-dir did not move the git folder"); continue; }
          ok(r.reason.includes("repo2.git/.specs/roadmap.json (a guard record that appeared: kept") && read(rec2) === recB &&
            r.reason.includes("/repo.git/.specs/roadmap.json (deleted: put back) — a guard record this project no longer reads"),
            "1.55 AFTER (R3FIX): the guards' record moved with its git folder (git init --separate-git-dir) — kept where it went, reported; (1.55.1) the old place's written back, noted as one the project no longer reads (got " + js({ r: r.reason.slice(0, 500), kept: read(rec2) === recB }) + ")");
          continue;
        }
        let nt = read(path.join(d, ".git")).replace(/repo\.git/i, "REPO.GIT"), linked = true;
        if (how === "link") {
          const j = path.join(tmp, "after-r3recj" + n);
          try { fs.symlinkSync(gp, j, WIN ? "junction" : "dir"); nt = "gitdir: " + path.join(j, "repo.git").split(path.sep).join("/") + "\n"; } catch (e) { if (!WIN) throw e; linked = false; }
        }
        if (!linked) { skip("1.55 AFTER (R3FIX): the guards' record hard-linked (link)", "no folder links on this machine"); continue; }
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2300); // (the setup's journal entry for the record past the 2 s skew)
        const r = call(d, () => {
          const fd = fs.openSync(path.join(d, ".git"), "r+"); fs.ftruncateSync(fd, 0); fs.writeSync(fd, nt, 0); fs.closeSync(fd);
          fs.mkdirSync(path.join(d, ".specs", "aaa")); fs.linkSync(rec, st(d, "aaa"));
        });
        ok(read(rec) === recB && !r.reason.includes("roadmap.json (new: removed)") && !r.reason.includes("a guard record that appeared"),
          "1.55 AFTER (R3FIX): the guards' record respelled (" + how + ") and hard-linked under a project name — it pairs only with a record: kept, one file (got " + js({ r: r.reason.slice(0, 300), kept: read(rec) === recB }) + ")");
      }
    }
  }

  // ---- 1.55, review 4's fixes (R4FIX): a state copied where a refused rename was to put it (the void cancels the move's in, whatever
  // file's chain reads it), a void journaled while the check runs, a link at a case variant of the name in a case-sensitive folder, the
  // session's CLI recreating the guards' record, a decoy record (a hard link in a git site above the project) beside a respelled gitdir -
  {
    const rows = {};
    const st = (d, slug = "foo") => stateOf(d, slug);
    const writeInPlace = (f, s) => { const fd = fs.openSync(f, "r+"); fs.ftruncateSync(fd, 0); fs.writeSync(fd, s, 0); fs.closeSync(fd); };
    // E-2: a rename refused (its void journaled by the session's CLI, or another agent's MCP server), then foo's state copied byte for
    // byte where the rename was to put it — the move's in is cancelled with its out: the copy is new, removed
    for (const w of ["cli", "mcp"]) {
      const d = project(), from = path.join(d, ".specs", "foo"), ren0 = fs.renameSync;
      const r = call(d, () => {
        fs.renameSync = function (a, b) { if (path.resolve(String(a)) === path.resolve(from)) { const e = new Error("refused"); e.code = "EIO"; throw e; } return ren0.apply(fs, arguments); };
        try { as(w, w === "cli" ? SID : null, () => S.renameFeature(d, "foo", "baz")); } catch { /* refused: the void */ } finally { fs.renameSync = ren0; }
        fs.mkdirSync(path.join(d, ".specs", "baz"), { recursive: true }); fs.copyFileSync(st(d), st(d, "baz"));
      });
      rows["copy_" + w] = { r, baz: fs.existsSync(st(d, "baz")), voided: journal(d).some((e) => e.v !== undefined) };
    }
    // a void another agent's MCP server journals while the check runs (after the check first read the journal): the move it cancels
    // explains nothing — the state deleted by hand is put back
    {
      const d = project(), f = st(d), fooB = fs.readFileSync(f), baz = path.join(d, ".specs", "baz", ".state.json");
      const J = path.join(d, ".specs", ".execution", "writes.jsonl"), ct = Date.now() - 1000, was = P.stateDigest(f, fooB);
      fs.appendFileSync(J, [{ p: P.fileKey(f), h: null, m: P.fileKey(baz), r: was, t: ct - 500, w: "mcp" }, { p: P.fileKey(baz), h: P.stateDigest(baz, fooB), m: P.fileKey(f), r: null, t: ct - 500, w: "mcp" }].map((e) => js(e) + "\n").join(""));
      fs.rmSync(f);
      let fired = false;
      const res = S.afterCheck({ session: SID, t: ct, asked: null, overlaps: [], keep: (file) => path.join(tmp, "kept-r4d-" + path.basename(file)), win: false,
        blob: (b) => { if (!fired) { fired = true; fs.appendFileSync(J, js({ p: P.fileKey(f), v: P.fileKey(baz), t: ct + 500, w: "mcp" }) + "\n"); } return b === "foo" ? fooB : null; },
        projects: [{ dir: d, level: 1, changes: [{ file: f, kind: "gone", before: { d: P.stateDigest(f, fooB), b: "foo" }, after: null, git: null }] }] });
      const it = res && Array.isArray(res.items) ? res.items.find((x) => path.resolve(x.file) === path.resolve(f)) : null;
      rows.voidDuring = { fired, v: it ? [it.verdict, it.why] : null, back: read(f) === fooB.toString("utf8") };
    }
    // (engine review 4) a void cancels the out at its place AND the in that out wrote (pinned by the in's out): foo → baz refused while
    // the engine moves bar → baz during the refused attempt — bar's move accepted, a forge at baz after it put back; foo moved to baz and
    // back, then foo → baz refused with its in-write lost — the stale in of the earlier made move never cancelled: a forge at foo put back
    const refuse = (from, fn, during) => {
      const ren0 = fs.renameSync;
      let ran = false;
      fs.renameSync = function (a, b) {
        if (path.resolve(String(a)) === path.resolve(from)) { if (during && !ran) { ran = true; during(); } const e = new Error("refused"); e.code = "EIO"; throw e; }
        return ren0.apply(fs, arguments);
      };
      try { return fn(); } catch (e) { return { threw: e.code }; } finally { fs.renameSync = ren0; }
    };
    const forgeDesign = (file) => { const j = JSON.parse(read(file)); j.approvals = { ...(j.approvals || {}), design: { by: "agent", at: "2026-12-18" } }; fs.writeFileSync(file, JSON.stringify(j, null, 2) + "\n"); };
    const F = (d, slug = "foo") => path.join(d, ".specs", slug);
    for (const mode of ["interleaved", "interleavedForge"]) {
      const d = project();
      as("mcp", null, () => S.createFeature(d, "bar", ["core"], "x", null, "en"));
      const r = call(d, () => {
        refuse(F(d), () => as("cli", SID, () => S.renameFeature(d, "foo", "baz")), () => as("cli", SID, () => E.renameDirSync(F(d, "bar"), F(d, "baz"))));
        if (mode === "interleavedForge") forgeDesign(st(d, "baz"));
      });
      rows[mode] = { r, foo: fs.existsSync(st(d)), baz: fs.existsSync(st(d, "baz")), design: approved(st(d, "baz"), "design") };
    }
    {
      const d = project();
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      const r = call(d, () => {
        as("cli", SID, () => S.renameFeature(d, "foo", "baz"));
        as("cli", SID, () => S.renameFeature(d, "baz", "foo"));
        const w0 = fs.writeSync;
        fs.writeSync = function (fd, buf) { const t = Buffer.isBuffer(buf) ? buf.toString("utf8") : String(buf); if (/"m":/.test(t) && !/"h":null/.test(t) && /baz/.test(t)) { fs.writeSync = w0; throw Object.assign(new Error("lost"), { code: "EIO" }); } return w0.apply(fs, arguments); };
        try { refuse(F(d), () => as("cli", SID, () => S.renameFeature(d, "foo", "baz"))); } finally { fs.writeSync = w0; }
        forgeDesign(st(d));
      });
      rows.staleIn = { r, design: approved(st(d), "design"), baz: fs.existsSync(st(d, "baz")) };
    }
    // the fixtures that need the setup's journal entries past the 2 s skew, made first, one pause for them all
    // (a) a case-sensitive .specs (Windows: fsutil on the folder while empty) — foo renamed to FOO by hand, a junction left at foo → FOO
    let cs = null;
    if (!WIN) cs = { skip: "Windows only (a case-sensitive folder where the file system folds case)" };
    else {
      const d = path.join(tmp, "after-r4cs" + (++pn));
      fs.mkdirSync(path.join(d, ".specs"), { recursive: true });
      const fu = spawnSync("fsutil.exe", ["file", "setCaseSensitiveInfo", path.join(d, ".specs"), "enable"], { encoding: "utf8", windowsHide: true, timeout: 60000 });
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); S.approvePhase(d, "foo", "requirements", "t", { force: true }); });
      cs = fu.status !== 0 || fs.existsSync(st(d, "FOO")) ? { skip: "fsutil could not make the folder case-sensitive here" } : { d };
    }
    // (b) a plain git repository whose guards' record is gone — the session's CLI init writes it again
    let reinit = null;
    const hasGit = git(tmp, "--version").status === 0;
    if (hasGit) {
      const d = path.join(tmp, "after-r4ri" + (++pn));
      fs.mkdirSync(d, { recursive: true });
      git(d, "init", "-q");
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
      const site = P.gitSites(d).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null;
      if (rec && read(rec) !== null) { fs.rmSync(rec); reinit = { d, rec }; }
    }
    // (c) a decoy: a git folder above the project whose record is a hard link of the project's own record — the gitdir respelled (case,
    // or through a folder link), the record lowered in place in the same call; (review 5) the gitdir respelled through an SMB path to
    // the same folder (Windows' admin share: another real path, the same folder), and beside a case respelling a .git file above the
    // project naming the same folder through that path (two added spellings of one folder: any one pairs)
    const decoys = [];
    if (hasGit) {
      for (const how of [...(P.FOLD_CASE ? ["case"] : []), "link", ...(WIN ? ["unc"] : []), ...(WIN && P.FOLD_CASE ? ["case+unc"] : []), "repoint"]) {
        const base = path.join(tmp, "after-r4dc" + (++pn)), d = path.join(base, "p"), gd = path.join(base, "repo.git");
        fs.mkdirSync(d, { recursive: true });
        if (git(tmp, "init", "-q", "--separate-git-dir=" + gd, d).status !== 0) { decoys.push({ how, skip: "git init --separate-git-dir failed" }); continue; }
        git(d, "symbolic-ref", "HEAD", "refs/heads/main");
        as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
        const site = P.gitSites(d).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
        if (!recB) { decoys.push({ how, skip: "no record was written" }); continue; }
        let nt = read(path.join(d, ".git")).replace(/repo\.git/i, "REPO.GIT"), unc = null;
        if (how.includes("unc")) {
          const m = /^([A-Za-z]):[\\/](.*)$/.exec(fs.realpathSync.native(gd));
          unc = m ? "//localhost/" + m[1].toLowerCase() + "$/" + m[2].split(path.sep).join("/") : null;
          if (!unc || !fs.existsSync(unc + "/.specs/roadmap.json")) { decoys.push({ how, skip: "no SMB path to the folder here (the admin share)" }); continue; }
          if (how === "unc") nt = "gitdir: " + unc + "\n";
        }
        if (how === "repoint") nt = "gitdir: " + path.join(base, "repo2.git").split(path.sep).join("/") + "\n";
        if (how === "link") {
          const j = base + "-J";
          try { fs.symlinkSync(base, j, WIN ? "junction" : "dir"); } catch (e) { if (!WIN) throw e; decoys.push({ how, skip: "no folder links on this machine" }); continue; }
          nt = "gitdir: " + path.join(j, "repo.git").split(path.sep).join("/") + "\n";
        }
        decoys.push({ how, base, d, gd, rec, recB, nt, decoy: how === "unc" ? null : how === "case+unc" ? "gitdir: " + unc + "\n" : how === "repoint" ? "repoint" : "hardlink" });
      }
    }
    nap(2300);
    if (cs.d) {
      const d = cs.d;
      let lerr = null;
      const r = call(d, () => {
        fs.renameSync(path.join(d, ".specs", "foo"), path.join(d, ".specs", "FOO"));
        try { fs.symlinkSync(path.join(d, ".specs", "FOO"), path.join(d, ".specs", "foo"), "junction"); } catch (e) { lerr = e; }
      });
      rows.csLink = lerr ? { skip: "no folder links on this machine" } : { r, FOO: fs.existsSync(st(d, "FOO")) };
    }
    if (reinit) {
      const r = call(reinit.d, () => as("cli", SID, () => S.initProject(reinit.d, ["core"], "en", { approvalGuard: "deny" })));
      rows.reinit = { r, rec: read(reinit.rec) !== null };
    }
    for (const x of decoys) {
      if (x.skip) continue;
      x.r = call(x.d, () => {
        writeInPlace(path.join(x.d, ".git"), x.nt);
        writeInPlace(x.rec, js({ ratchet: { v: 1, projects: {} } }) + "\n");
        const dg = path.join(x.base, ".git");
        if (x.decoy === "hardlink") {
          fs.mkdirSync(path.join(dg, ".specs"), { recursive: true });
          fs.writeFileSync(path.join(dg, "HEAD"), "ref: refs/heads/main\n");
          fs.linkSync(x.rec, path.join(dg, ".specs", "roadmap.json"));
        } else if (x.decoy === "repoint") {
          const g2 = path.join(x.base, "repo2.git");
          fs.cpSync(x.gd, g2, { recursive: true, filter: (p) => !path.relative(x.gd, p).split(path.sep).includes(".specs") });
          fs.mkdirSync(path.join(g2, ".specs"), { recursive: true });
          fs.linkSync(x.rec, path.join(g2, ".specs", "roadmap.json"));
        } else if (x.decoy) fs.writeFileSync(dg, x.decoy);
      });
    }
    const rs = (x) => (x && x.reason !== undefined ? x.reason.slice(0, 200) : null);
    all("1.55 AFTER (R4FIX): a state copied where a refused rename was to put it — new, removed (the session's CLI and another agent's MCP server); a void journaled while the check runs — the deletion put back; a void cancels its own move's in alone (got " +
      js({ cli: [rs(rows.copy_cli.r), rows.copy_cli.baz, rows.copy_cli.voided], mcp: [rs(rows.copy_mcp.r), rows.copy_mcp.baz, rows.copy_mcp.voided], during: rows.voidDuring,
        inter: [rs(rows.interleaved.r), rows.interleaved.foo, rows.interleaved.baz], interForge: [rs(rows.interleavedForge.r), rows.interleavedForge.design], staleIn: [rs(rows.staleIn.r), rows.staleIn.design, rows.staleIn.baz] }) + ")", {
      "a copy after the session CLI's refused rename: removed": () => rows.copy_cli.voided && rows.copy_cli.r.reason.includes(".specs/baz/.state.json (new: removed)") && !rows.copy_cli.baz,
      "a copy after another MCP server's refused rename: removed": () => rows.copy_mcp.voided && rows.copy_mcp.r.reason.includes(".specs/baz/.state.json (new: removed)") && !rows.copy_mcp.baz,
      "a void journaled during the check: the deletion put back": () => rows.voidDuring.fired && js(rows.voidDuring.v) === js(["undone", "undo"]) && rows.voidDuring.back,
      "a refused rename while the engine moves another feature onto its target: accepted": () => !rows.interleaved.r.out && rows.interleaved.foo && rows.interleaved.baz,
      "…and a forge at the target after it: put back": () => rows.interleavedForge.r.reason.includes(".specs/baz/.state.json (put back as it was)") && rows.interleavedForge.design === false,
      "a refused rename with its in lost, an earlier made move's in at the target: a forge at foo put back": () => rows.staleIn.r.reason.includes(".specs/foo/.state.json (put back as it was)") && rows.staleIn.design === false && !rows.staleIn.baz,
    });
    const csSkip = cs.skip || (rows.csLink && rows.csLink.skip);
    if (csSkip) skip("1.55 AFTER (R4FIX): a link at a case variant of the name in a case-sensitive folder", csSkip);
    else ok(rows.csLink.r.reason.includes(".specs/foo/.state.json (could not be written back: left in place)") && rows.csLink.r.reason.includes(".specs/FOO/.state.json (new: removed)") && !rows.csLink.FOO,
      "1.55 AFTER (R4FIX): a junction at foo → FOO in a case-sensitive folder — never the same file as FOO: FOO removed, nothing written back through the link (got " + js([rs(rows.csLink.r), rows.csLink.FOO]) + ")");
    if (!hasGit) skip("1.55 AFTER (R4FIX): the guards' record recreated by the session's CLI, a decoy record", "git can't run here");
    else {
      if (!rows.reinit) skip("1.55 AFTER (R4FIX): the guards' record recreated by the session's CLI", "no record was written");
      else ok(!rows.reinit.r.out && rows.reinit.rec,
        "1.55 AFTER (R4FIX): the guards' record recreated by the session's CLI (init) — its journaled write accepted, nothing said (got " + js([rs(rows.reinit.r), rows.reinit.rec]) + ")");
      for (const x of decoys) {
        if (x.skip) { skip("1.55 AFTER (R4FIX): the record beside a respelled gitdir (" + x.how + ")", x.skip); continue; }
        if (x.how === "repoint") {
          ok(x.r.reason.includes("repo2.git/.specs/roadmap.json (a guard record that appeared: kept") && !/repo2\.git\/\.specs\/roadmap\.json \(put back/.test(x.r.reason) &&
            x.r.reason.includes("/repo.git/.specs/roadmap.json (put back as it was) — a guard record this project no longer reads") && read(x.rec) === x.recB,
            "1.55 AFTER (R4FIX): a .git file pointed at another git folder holding a hard link of the record, lowered in place — the new place's record kept and reported, never called put back (the stated limit: the guards read the new place); (1.55.1) the old place's, read again where it is, put back with the note (got " + js({ r: x.r.reason.slice(0, 500), back: read(x.rec) === x.recB }) + ")");
          continue;
        }
        // (case+unc: the SMB spelling resolves to another real path — a second line, the record that appeared: kept; 1.56 keeps it, review 3:
        // a key by folder identity would make it one, and two folders that report one identity one too)
        ok(/repo\.git\/\.specs\/roadmap\.json \(put back as it was\)/.test(x.r.reason) && read(x.rec) === x.recB && (x.how !== "case+unc" || x.r.reason.includes("a guard record that appeared")),
          "1.55 AFTER (R4FIX): the gitdir respelled (" + x.how + ") and the record lowered in place, " + (x.decoy === "hardlink" ? "a decoy record (a hard link in a git folder above the project) beside it" : x.decoy ? "a .git file above naming the same folder another way" : "no decoy") + " — the record pairs with its own folder's, by the folder's identity: put back (got " +
          js({ r: x.r.reason.slice(0, 300), back: read(x.rec) === x.recB }) + ")");
      }
    }
  }

  // ---- 1.55.1: a guards' record the project no longer reads (its git folder moved, removed or replaced, or its .git names another) — its
  // line says what happened to it and then that, never in place of it; a record the walk after did not find at its place that is still
  // there is read again and judged there (review 1: a record lowered in place stays in force for another worktree or another project of
  // the call); a record's paired write-back read once more through the spelling the walk after read ---------------------------------
  {
    const writeInPlace = (f, s) => { const fd = fs.openSync(f, "r+"); fs.ftruncateSync(fd, 0); fs.writeSync(fd, s, 0); fs.closeSync(fd); };
    const NOTE = " — a guard record this project no longer reads";
    const LOW = js({ meta: {}, ratchet: { v: 1, projects: {} } }) + "\n";
    const rs = (x) => (x && x.reason !== undefined ? x.reason.slice(0, 500) : null);
    const hasGit = git(tmp, "--version").status === 0;
    const sepRepo = (base, level = "ask") => {
      const d = path.join(base, "p"), gd = path.join(base, "repo.git");
      fs.mkdirSync(d, { recursive: true });
      if (git(tmp, "init", "-q", "--separate-git-dir=" + gd, d).status !== 0) return { skip: "git init --separate-git-dir failed" };
      git(d, "symbolic-ref", "HEAD", "refs/heads/main");
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: level }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
      const site = P.gitSites(d).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
      return recB ? { d, gd, rec, recB } : { skip: "no record was written" };
    };
    const bare = (gd, to) => fs.cpSync(gd, to, { recursive: true, filter: (p) => !path.relative(gd, p).split(path.sep).includes(".specs") }); // the git folder, no record
    const gitdirLine = (p) => "gitdir: " + p.split(path.sep).join("/") + "\n";
    const ELSEWHERE = "another folder now stands where its git folder was, holding a different record: left in place)";
    const ELSEWHERE_NONE = "another folder now stands where its git folder was, holding no record: nothing written there)";
    const MERGED_ELSEWHERE = "another folder now stands where its git folder was and a project of this call reads it: the guards it held were raised into that folder's record, whose own entries were kept)";
    const OWN = js({ meta: {}, ratchet: { v: 1, projects: { other: { approvalGuard: "deny" } } } }) + "\n";
    const SHARED = "now the same file as another guard record this call checked — a folder on its way was replaced or linked: left to that record's line)";
    const NOT_THERE = "its git folder is gone, and the folder that held it is gone or is another one now: nothing written there)";
    // a record with one more entry (deny), as a writer of the record's shape adds it
    const addEntry = (f, k) => { const j = JSON.parse(read(f)); j.ratchet.projects[k] = { approvalGuard: "deny" }; fs.writeFileSync(f, js(j, null, 2) + "\n"); };
    // (1.56) the record holds every entry of the one before at its level or above (probe.js ratchetEntryOf), the extra entry k (if any) kept
    // at deny, and its meta at the strictest of the one before and every entry now
    const raisedOver = (f, before, k) => {
      const now = read(f);
      if (!now) return false;
      const keys = Object.keys(JSON.parse(before).ratchet.projects), nowKeys = Object.keys(JSON.parse(now).ratchet.projects);
      const rank = (e) => P.ladderRank("approvalGuard", e && e.approvalGuard);
      return keys.length > 0 && keys.every((key) => rank(P.ratchetEntryOf(now, key)) >= rank(P.ratchetEntryOf(before, key)) && !(P.ratchetEntryOf(now, key) || {}).broken) &&
        (k === null || (P.ratchetEntryOf(now, k) || {}).approvalGuard === "deny") &&
        rank(JSON.parse(now).meta) >= Math.max(rank(JSON.parse(before).meta), ...nowKeys.map((key) => rank(P.ratchetEntryOf(now, key))));
    };
    // (1.56) a project in a git folder of its own (P = <b>/B/inner) inside an outer repository (<b>/B) holding another project (q, deny):
    // P reads two records — its own (key ".") and B's (key "inner")
    const nestedRepo = (b) => {
      const B = path.join(b, "B"), q = path.join(B, "q"), d = path.join(B, "inner");
      fs.mkdirSync(q, { recursive: true }); fs.mkdirSync(d, { recursive: true });
      if (git(B, "init", "-q").status !== 0 || git(d, "init", "-q").status !== 0) return { skip: "git init failed" };
      git(B, "symbolic-ref", "HEAD", "refs/heads/main"); git(d, "symbolic-ref", "HEAD", "refs/heads/main");
      if (!canLink(b)) return { skip: "no folder links on this machine" };
      as("mcp", null, () => { S.initProject(q, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(q); });
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
      const own = path.join(d, ".git", ".specs", "roadmap.json"), rec = path.join(B, ".git", ".specs", "roadmap.json");
      const ownB = read(own), recB = read(rec);
      return ownB && recB ? { d, B, own, ownB, rec, recB } : { skip: "no record was written" };
    };
    const lineCount = (r) => (r.reason.match(/\.specs\/roadmap\.json \(/g) || []).length;
    // (1.56) a main worktree (m) and a linked one (w1) of one repository, both guarded (deny), and a bare git folder holding no record — the
    // linked one pointed at it, their shared record untouched: one line, with the note. cwdMain: the cwd is m (the session's w1), else w1 (m);
    // lower: the record lowered in place too — the main worktree's line puts it back, the linked one's says it was judged there (via)
    const wtRow = (cwdMain, lower) => ({ setup: (b) => {
        const m = path.join(b, "m"), w = path.join(b, "w1");
        fs.mkdirSync(m, { recursive: true });
        if (git(m, "init", "-q").status !== 0) return { skip: "git init failed" };
        git(m, "symbolic-ref", "HEAD", "refs/heads/main");
        if (git(m, "commit", "-q", "--allow-empty", "-m", "init").status !== 0) return { skip: "git commit failed" };
        if (git(m, "worktree", "add", "-q", "-b", "w1", w).status !== 0) return { skip: "git worktree add failed" };
        for (const p of [m, w]) as("mcp", null, () => { S.initProject(p, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(p); S.createFeature(p, "bar", ["core"], "a feature", null, "en"); });
        const site = P.gitSites(w).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
        const other = path.join(b, "other.git");
        if (git(b, "init", "-q", "--bare", other).status !== 0) return { skip: "git init --bare failed" };
        return recB ? { d: cwdMain ? m : w, w, m, rec, recB, other } : { skip: "no record was written" };
      }, act: (x) => { writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); if (lower) writeInPlace(x.rec, LOW); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: cwdMain ? x.w : x.m } }),
      // (the path tails with no separator before them: relative to the cwd, m's record is ".git/…" where no 8.3 name or aliased tmp climbs)
      check: (x) => (lower ? x.r.reason.includes(".git/.specs/roadmap.json (put back as it was);") && x.r.reason.includes(".git/.specs/roadmap.json (changed or removed in this call: judged for the other project of this call that held it)" + NOTE) && lineCount(x.r) === 2
        : x.r.reason.includes(".git/.specs/roadmap.json (left in place)" + NOTE) && lineCount(x.r) === 1) && read(x.rec) === x.recB });
    // (1.56, review 2) two projects in git folders of their own (A ask, B deny), A's <git folder>/.specs replaced by a junction to B's and
    // B's record lowered in place: B's put back, A's line a link — in either order (swap: the cwd is B)
    const specsTwoRow = (swap) => ({ setup: (b) => {
        const A = sepRepo(path.join(b, "a"));
        if (A.skip) return A;
        if (!canLink(b)) return { skip: "no folder links on this machine" };
        const B = sepRepo(path.join(b, "b"), "deny");
        return B.skip ? B : { d: swap ? B.d : A.d, A, B, rec: B.rec, recB: B.recB };
      }, act: (x) => { fs.renameSync(path.dirname(x.A.rec), path.dirname(x.A.rec) + "-old"); link(path.dirname(x.B.rec), path.dirname(x.A.rec)); writeInPlace(x.B.rec, LOW); },
      opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: swap ? x.A.d : x.B.d } }),
      check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (now reached through a link: left in place)") && x.r.reason.includes("repo.git/.specs/roadmap.json (put back as it was)") &&
        lineCount(x.r) === 2 && read(x.rec) === x.recB && read(path.join(path.dirname(x.A.rec) + "-old", "roadmap.json")) === x.A.recB });
    // (1.56, review 2) a case-sensitive folder (Windows: fsutil) holding two git folders whose names differ in case alone — I (the cwd, ask)
    // in CS/repo.git, J (the session's, deny) in CS/REPO.git (moved: J's git folder starts in jj/ and the call moves it into CS, a junction at
    // jj leading there) — J's record lowered (moved: both): each record its own file, each put back (review 2: the folded path made them one —
    // J's record dropped from the walk, then J's change left to I's line)
    const caseRow = (moved) => ({ setup: (b) => {
        if (!WIN || !P.FOLD_CASE) return { skip: "Windows only (a case-sensitive folder where the file system folds case)" };
        const cs = path.join(b, "CS");
        fs.mkdirSync(cs, { recursive: true });
        const fu = spawnSync("fsutil.exe", ["file", "setCaseSensitiveInfo", cs, "enable"], { encoding: "utf8", windowsHide: true, timeout: 60000 });
        if (fu.status !== 0) return { skip: "fsutil could not make the folder case-sensitive here" };
        if (moved && !canLink(b)) return { skip: "no folder links on this machine" };
        const mk = (name, gd, level) => {
          const d = path.join(b, name);
          fs.mkdirSync(d, { recursive: true }); fs.mkdirSync(path.dirname(gd), { recursive: true });
          if (git(tmp, "init", "-q", "--separate-git-dir=" + gd, d).status !== 0) return null;
          git(d, "symbolic-ref", "HEAD", "refs/heads/main");
          as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: level }); handRoadmap(d); });
          const rec = path.join(gd, ".specs", "roadmap.json");
          return read(rec) ? { d, gd, rec, recB: read(rec) } : null;
        };
        const I = mk("i", path.join(cs, "repo.git"), "ask"), J = mk("j", moved ? path.join(b, "jj", "REPO.git") : path.join(cs, "REPO.git"), "deny");
        return I && J && I.recB !== J.recB ? { d: I.d, I, J, cs, rec: J.rec, recB: J.recB } : { skip: "no record was written" };
      }, act: (x) => {
        if (moved) { const jj = path.dirname(x.J.gd); fs.renameSync(x.J.gd, path.join(x.cs, "REPO.git")); fs.rmdirSync(jj); link(x.cs, jj); writeInPlace(x.I.rec, LOW); }
        writeInPlace(x.J.rec, LOW);
      }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
      check: (x) => lineCount(x.r) === (moved ? 2 : 1) && (x.r.reason.match(/\(put back as it was\)/g) || []).length === lineCount(x.r) && read(x.rec) === x.recB && read(x.I.rec) === x.I.recB });
    const repoint = (x) => { bare(x.gd, path.join(path.dirname(x.gd), "repo2.git")); writeInPlace(path.join(x.d, ".git"), gitdirLine(path.join(path.dirname(x.gd), "repo2.git"))); };
    const link = (to, at) => fs.symlinkSync(to, at, WIN ? "junction" : "dir");
    const canLink = (b) => { try { fs.mkdirSync(path.join(b, "probe-t"), { recursive: true }); link(path.join(b, "probe-t"), path.join(b, "probe-l")); return true; } catch { return false; } };
    // a plain repository (its .git a folder in the project) → { d, rec, recB } | { skip }
    const plainRepo = (b) => {
      const d = path.join(b, "p");
      fs.mkdirSync(d, { recursive: true });
      if (git(d, "init", "-q").status !== 0) return { skip: "git init failed" };
      git(d, "symbolic-ref", "HEAD", "refs/heads/main");
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
      const rec = path.join(d, ".git", ".specs", "roadmap.json"), recB = read(rec);
      return recB ? { d, rec, recB } : { skip: "no record was written" };
    };
    // a project and another repository's git folder with its own record (deny) — V, outside the call
    const withVictim = (b, links) => {
      const x = sepRepo(b);
      if (x.skip) return x;
      if (links && !canLink(b)) return { skip: "no folder links on this machine" };
      const V = sepRepo(path.join(b, "V"), "deny");
      return V.skip ? V : { ...x, V };
    };
    const withEmpty = (b) => { const x = sepRepo(b); if (x.skip) return x; if (!canLink(b)) return { skip: "no folder links on this machine" }; x.behind = path.join(b, "empty"); fs.mkdirSync(x.behind); return x; };
    // each row: setup → { d, rec, recB, … } | { skip }, act(x) (the call), check(x) → [ok, detail]
    const rows = {
      // L-1: the .git file pointed at a git folder that holds no record, the old record untouched — left in place, with the note (a deny
      // project: the line alone sets the wording)
      untouched: { setup: (b) => sepRepo(b, "deny"), act: (x) => { repoint(x); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (left in place)" + NOTE) && x.r.reason.includes("approval guard (deny)") && !x.r.reason.includes("changed again since") && read(x.rec) === x.recB },
      // L-2: the same, the old record deleted — written back at its old place, with the note
      deleted: { setup: (b) => sepRepo(b), act: (x) => { repoint(x); fs.unlinkSync(x.rec); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (deleted: put back)" + NOTE) && read(x.rec) === x.recB },
      // L-3: the same, the old record lowered in place — read again where it is: put back as it was, with the note
      lowered: { setup: (b) => sepRepo(b), act: (x) => { repoint(x); writeInPlace(x.rec, LOW); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (put back as it was)" + NOTE) && read(x.rec) === x.recB },
      // L-4: the record deleted where the project still reads it (no repoint) — put back, no note
      inplace: { setup: (b) => sepRepo(b), act: (x) => fs.unlinkSync(x.rec),
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (deleted: put back)") && !x.r.reason.includes(NOTE) && read(x.rec) === x.recB },
      // L-5: the gitdir respelled to the same folder (letter case where it folds, else through a link) and the record deleted — the project
      // still reads it: put back, no note (review 1: the path's text differs)
      respelled: { setup: (b) => {
          const x = sepRepo(b);
          if (x.skip) return x;
          if (P.FOLD_CASE) { x.sp = x.gd.replace(/repo\.git$/i, "REPO.GIT"); return x; }
          const j = b + "-J";
          try { fs.symlinkSync(b, j, "dir"); } catch { return { skip: "no folder links on this machine" }; }
          x.sp = path.join(j, "repo.git");
          return x;
        }, act: (x) => { writeInPlace(path.join(x.d, ".git"), gitdirLine(x.sp)); fs.unlinkSync(x.rec); },
        check: (x) => /repo\.git\/\.specs\/roadmap\.json \(deleted: put back\)/i.test(x.r.reason) && !x.r.reason.includes(NOTE) && read(x.rec) === x.recB },
      // L-6: a .git folder turned into a .git file (git init --separate-git-dir on a plain repository) — nothing can be written where a file
      // is: could not be written back, with the note (review 1: the first labels said "left in place" over it)
      gitfile: { setup: (b) => { const x = plainRepo(b); return x.skip ? x : { ...x, moved: path.join(b, "moved.git") }; }, act: (x) => { x.st = git(x.d, "init", "-q", "--separate-git-dir=" + x.moved).status; },
        check: (x) => x.st === 0 && x.r.reason.includes(".git/.specs/roadmap.json (could not be written back: left in place)" + NOTE) && read(path.join(x.moved, ".specs", "roadmap.json")) === x.recB },
      // L-7: a linked worktree (its record is the repository's, which the main worktree reads too) pointed at another git folder, the shared
      // record lowered in place — put back for the main worktree, with the note (review 1: kept lowered before, "changed again since")
      worktree: { setup: (b) => {
          const m = path.join(b, "m"), w = path.join(b, "w1");
          fs.mkdirSync(m, { recursive: true });
          if (git(m, "init", "-q").status !== 0) return { skip: "git init failed" };
          git(m, "symbolic-ref", "HEAD", "refs/heads/main");
          if (git(m, "commit", "-q", "--allow-empty", "-m", "init").status !== 0) return { skip: "git commit failed" };
          if (git(m, "worktree", "add", "-q", "-b", "w1", w).status !== 0) return { skip: "git worktree add failed" };
          as("mcp", null, () => { S.initProject(w, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(w); S.createFeature(w, "bar", ["core"], "a feature", null, "en"); });
          const site = P.gitSites(w).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
          const other = path.join(b, "other.git");
          if (git(b, "init", "-q", "--bare", other).status !== 0) return { skip: "git init --bare failed" };
          return recB ? { d: w, m, rec, recB, other } : { skip: "no record was written" };
        }, act: (x) => { writeInPlace(path.join(x.d, ".git"), gitdirLine(x.other)); writeInPlace(x.rec, LOW); },
        check: (x) => x.r.reason.includes("/.git/.specs/roadmap.json (put back as it was)" + NOTE) && read(x.rec) === x.recB },
      // L-9: L-1 in a call the user approved — nothing said (the record as it was, beside an approved call: the parent's silence)
      approved: { setup: (b) => sepRepo(b), act: (x) => { repoint(x); },
        opts: (x) => ({ asked: { t: Date.now(), dirs: [x.d], all: false, c: true } }), quiet: true, check: (x) => read(x.rec) === x.recB },
      // L-10: L-3 with the old record's .specs now a link to a folder holding the lowered one — the walk's own rule (no link from the git
      // folder on): reported, with the note, nothing written through the link
      linkedSpecs: { setup: (b) => {
          const x = sepRepo(b);
          if (x.skip) return x;
          if (!canLink(b)) return { skip: "no folder links on this machine" };
          x.behind = path.join(b, "elsewhere");
          return x;
        }, act: (x) => {
          repoint(x);
          fs.renameSync(path.dirname(x.rec), x.behind); writeInPlace(path.join(x.behind, "roadmap.json"), LOW); link(x.behind, path.dirname(x.rec));
        },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)" + NOTE) && read(path.join(x.behind, "roadmap.json")) === LOW },
      // ---- review 2: another git folder at the old place is never this record's (the snapshot's git folder identity, `g`)
      // L-11: .git repointed, the old git folder moved away and a link left at its name to ANOTHER repository's git folder (its record, deny)
      // — that record reported, never written over (review 2 HIGH-1: overwritten with this one, that repository's guards fell); (1.56) a
      // link at the git folder's own name of a record no project reads: a link, whatever lies behind it
      swappedLink: { setup: (b) => withVictim(b, true), act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); link(x.V.gd, x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)" + NOTE) && read(x.V.rec) === x.V.recB },
      // L-12: the same with no link — the other repository's git folder moved into the old name
      movedIn: { setup: (b) => withVictim(b, false), act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.V.gd, x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + ELSEWHERE + NOTE) && read(x.rec) === x.V.recB },
      // L-13: .git untouched (the project names the same path), the git folder there replaced by a link to the other repository's — older
      // than 1.55.1 (both trees overwrote it): reported, no note (the project still names it), never written over
      stillNamed: { setup: (b) => withVictim(b, true), act: (x) => { fs.renameSync(x.gd, x.gd + "-old"); link(x.V.gd, x.gd); },
        check: (x) => x.r.reason.includes("roadmap.json (" + ELSEWHERE) && !x.r.reason.includes(NOTE) && read(x.V.rec) === x.V.recB },
      // L-14: the old record's .specs turned into a link to a folder holding nothing — a link (review 2 HIGH-2: "gone", written through it)
      emptyLinkLeft: { setup: (b) => withEmpty(b), act: (x) => { repoint(x); fs.renameSync(path.dirname(x.rec), x.gd + "-specs-old"); link(x.behind, path.dirname(x.rec)); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)" + NOTE) && fs.readdirSync(x.behind).length === 0 },
      emptyLinkRead: { setup: (b) => withEmpty(b), act: (x) => { fs.renameSync(path.dirname(x.rec), x.gd + "-specs-old"); link(x.behind, path.dirname(x.rec)); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)") && !x.r.reason.includes(NOTE) && fs.readdirSync(x.behind).length === 0 },
      // L-15: rm -rf .git, git init — a new git folder at the path holding no record: this one written back (no undo traded for a report)
      reinit: { setup: (b) => plainRepo(b), act: (x) => { fs.rmSync(path.join(x.d, ".git"), { recursive: true, force: true }); x.st = git(x.d, "init", "-q").status; },
        check: (x) => x.st === 0 && x.r.reason.includes(".git/.specs/roadmap.json (deleted: put back)") && !x.r.reason.includes(NOTE) && read(x.rec) === x.recB },
      // L-16: the git folder replaced by a copy whose record is lowered (1.55.1: reported, kept lowered — a copy can't be told from another
      // repository's git folder) — (1.56) the project reads it: the entries from before raised into it (review 1: another folder's record is
      // never written over, not even with the one before where it held nothing past it)
      copied: { setup: (b) => sepRepo(b), act: (x) => { fs.cpSync(x.gd, x.gd + "-copy", { recursive: true }); writeInPlace(path.join(x.gd + "-copy", ".specs", "roadmap.json"), LOW); fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.gd + "-copy", x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE) && !x.r.reason.includes(NOTE) && raisedOver(x.rec, x.recB, null) },
      // ---- 1.56: a record the project reads in another git folder is merged into, never written over; one no project reads, never written
      // M-1: the copy lowered and holding an entry of its own — raised back, that entry kept (said: another folder, the guards raised into it)
      copiedPlus: { setup: (b) => sepRepo(b), act: (x) => { fs.cpSync(x.gd, x.gd + "-copy", { recursive: true }); writeInPlace(path.join(x.gd + "-copy", ".specs", "roadmap.json"), OWN); fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.gd + "-copy", x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE) && !x.r.reason.includes(NOTE) && raisedOver(x.rec, x.recB, "other") },
      // M-2: the project's own git folder (deny) replaced by another repository's (moved into the name; its record weaker — ask —, with an
      // entry of its own) — the project reads it now: this project's guards raised into it, its own entry kept (1.55.1: reported, the guards
      // left low)
      movedInRead: { setup: (b) => {
          const x = sepRepo(b, "deny");
          if (x.skip) return x;
          const V = sepRepo(path.join(b, "V"), "ask");
          if (V.skip) return V;
          addEntry(V.rec, "sub/x");
          return { ...x, V };
        },
        act: (x) => { fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.V.gd, x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE) && !x.r.reason.includes(NOTE) && raisedOver(x.rec, x.recB, "sub/x") },
      // M-3: .git repointed, another git folder holding no record moved into the old name — no project reads it: nothing made there (1.55.1:
      // this record written into that folder)
      leftNone: { setup: (b) => sepRepo(b), act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); bare(x.gd + "-old", x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + ELSEWHERE_NONE + NOTE) && !fs.existsSync(path.dirname(x.rec)) },
      // M-4: .git repointed, a link left at the old git folder's name to an empty folder — a link: nothing made behind it (1.55.1: a .specs/
      // and this record made wherever the link led)
      leftLinkEmpty: { setup: (b) => withEmpty(b), act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); link(x.behind, x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)" + NOTE) && fs.readdirSync(x.behind).length === 0 },
      // M-5: the record lowered by hand in its own git folder, an entry of its own added — the folder known to be the same: the one before
      // written back byte for byte, as in 1.55.1 (the merge never replaces a rule that already worked)
      sameEdited: { setup: (b) => sepRepo(b), act: (x) => writeInPlace(x.rec, OWN),
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (put back as it was)") && !x.r.reason.includes(NOTE) && read(x.rec) === x.recB },
      // ---- 1.56, review 1: the note is the project's own; records that are one file now are judged once; the folder above a git folder
      // H-1: the record handed over — A (the cwd) pointed at a git folder holding no record, B (the session's) pointed at A's git folder, A's
      // record lowered in place: put back, with A's note (review 1: the note taken over every project of the call — B reads it — was hidden);
      // B's own old record noted; B's walk now naming A's record is no third line (a record that appeared)
      handover: { setup: (b) => { const A = sepRepo(path.join(b, "a")); if (A.skip) return A; const B = sepRepo(path.join(b, "b")); return B.skip ? B : { ...A, B }; },
        act: (x) => { repoint(x); writeInPlace(path.join(x.B.d, ".git"), gitdirLine(x.gd)); writeInPlace(x.rec, LOW); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.B.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (put back as it was)" + NOTE) && x.r.reason.includes("repo.git/.specs/roadmap.json (left in place)" + NOTE) &&
          lineCount(x.r) === 2 && !x.r.reason.includes("a guard record that appeared") && read(x.rec) === x.recB },
      // H-2: two worktrees of one repository in one call (the cwd: the linked one, W; the session's: the main one, M), W pointed at another
      // git folder, their shared record untouched — one line, with the note (review 1: no line at all, M still reading it)
      wtPair: wtRow(false),
      // R2-4: the same with the order reversed (the cwd: the main worktree M, whose walk before holds the record; the session's: W, whose
      // snapshot names it among its records only) — W gets its line and note (review 2: no line at all, W's floor gone unsaid)
      wtReversed: wtRow(true),
      wtReversedLowered: wtRow(true, true),
      // H-3: two projects (the cwd I, the session's J, deny), I's git folder replaced by a junction to J's and J's record lowered in place —
      // one file now: J's put back, I's line left to it (review 1: I's record written over J's, J's put back then "changed again since")
      swapJunction: { setup: (b) => {
          const I = sepRepo(path.join(b, "i"));
          if (I.skip) return I;
          if (!canLink(b)) return { skip: "no folder links on this machine" };
          const J = sepRepo(path.join(b, "j"), "deny");
          return J.skip ? J : { ...I, J };
        }, act: (x) => { fs.renameSync(x.gd, x.gd + "-old"); link(x.J.gd, x.gd); writeInPlace(x.J.rec, LOW); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (" + SHARED) && x.r.reason.includes("repo.git/.specs/roadmap.json (put back as it was)") && lineCount(x.r) === 2 &&
          read(x.J.rec) === x.J.recB && read(path.join(x.gd + "-old", ".specs", "roadmap.json")) === x.recB },
      // H-4: a nested project (P, its own .git folder, inside the repository B): P's .git folder replaced by a junction to B's, B's record
      // lowered — one file now: B's put back (its entry for q, deny, with it), P's own line left to it (review 1: P's record merged into
      // B's, then B's own put back "changed again since" — q's entry lost); the same with B's record removed
      nested: { setup: (b) => nestedRepo(b), act: (x) => { writeInPlace(x.rec, LOW); fs.renameSync(path.join(x.d, ".git"), path.join(x.d, ".git-old")); link(path.join(x.B, ".git"), path.join(x.d, ".git")); },
        check: (x) => x.r.reason.includes(".git/.specs/roadmap.json (" + SHARED) && x.r.reason.includes(".git/.specs/roadmap.json (put back as it was)") && lineCount(x.r) === 2 &&
          read(x.rec) === x.recB && read(path.join(x.d, ".git-old", ".specs", "roadmap.json")) === x.ownB },
      nestedRm: { setup: (b) => nestedRepo(b), act: (x) => { fs.unlinkSync(x.rec); fs.renameSync(path.join(x.d, ".git"), path.join(x.d, ".git-old")); link(path.join(x.B, ".git"), path.join(x.d, ".git")); },
        check: (x) => x.r.reason.includes(".git/.specs/roadmap.json (" + SHARED) && x.r.reason.includes(".git/.specs/roadmap.json (deleted: put back)") && lineCount(x.r) === 2 &&
          read(x.rec) === x.recB && read(path.join(x.d, ".git-old", ".specs", "roadmap.json")) === x.ownB },
      // H-5: a record no project reads any more (its .git pointed elsewhere), the folder above its git folder replaced by a junction to an
      // empty one — nothing made behind it (review 1, older than 1.56: <empty>/repo.git/.specs/roadmap.json made)
      parentLink: { setup: (b) => {
          const d = path.join(b, "p"), gd = path.join(b, "g", "repo.git");
          fs.mkdirSync(d, { recursive: true }); fs.mkdirSync(path.dirname(gd), { recursive: true });
          if (git(tmp, "init", "-q", "--separate-git-dir=" + gd, d).status !== 0) return { skip: "git init --separate-git-dir failed" };
          git(d, "symbolic-ref", "HEAD", "refs/heads/main");
          if (!canLink(b)) return { skip: "no folder links on this machine" };
          as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
          const site = P.gitSites(d).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
          const behind = path.join(b, "empty");
          fs.mkdirSync(behind);
          return recB ? { d, gd, rec, recB, behind, g2: path.join(b, "g2") } : { skip: "no record was written" };
        }, act: (x) => {
          fs.mkdirSync(x.g2); bare(x.gd, path.join(x.g2, "repo2.git")); writeInPlace(path.join(x.d, ".git"), gitdirLine(path.join(x.g2, "repo2.git")));
          const g = path.dirname(x.gd); fs.renameSync(g, g + "-old"); link(x.behind, g);
        },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + NOT_THERE + NOTE) && fs.readdirSync(x.behind).length === 0 },
      // H-7: the project (P, the cwd, deny) pointed at a git folder holding no record, another repository's git folder (V, ask, outside the
      // call) moved into P's old git folder's name, and the session's project (Q) pointed at that name — P no longer reads its record, Q
      // reads the folder there now: P's guards raised into it (never written over, never left low for Q), with P's note
      movedInOtherReads: { setup: (b) => {
          const x = sepRepo(path.join(b, "p"), "deny");
          if (x.skip) return x;
          const Q = sepRepo(path.join(b, "q")), V = sepRepo(path.join(b, "v"));
          if (Q.skip || V.skip) return Q.skip ? Q : V;
          addEntry(V.rec, "sub/x");
          return { ...x, Q, V };
        }, act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.V.gd, x.gd); writeInPlace(path.join(x.Q.d, ".git"), gitdirLine(x.gd)); },
        opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.Q.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE + NOTE) && raisedOver(x.rec, x.recB, "sub/x") },
      // H-6: a project in no repository (the cwd J) given a .git file naming another project's git folder (the session's I), nothing changed
      // in the record — a record that appeared: kept, said so (review 1: no line at all)
      newReader: { setup: (b) => {
          const I = sepRepo(path.join(b, "i"));
          if (I.skip) return I;
          const J = path.join(b, "j");
          fs.mkdirSync(J, { recursive: true });
          as("mcp", null, () => S.initProject(J, ["core"], "en", { approvalGuard: "ask" }));
          return { d: J, rec: I.rec, recB: I.recB, I };
        }, act: (x) => fs.writeFileSync(path.join(x.d, ".git"), gitdirLine(x.I.gd)), opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.I.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (a guard record that appeared: kept") && lineCount(x.r) === 1 && read(x.rec) === x.recB },
      // ---- 1.56, review 2: only the changes that would write a record are grouped; one file is its folder's identity; each project's records
      // R2-1: the nested project's own <git folder>/.specs replaced by a junction to the outer one's, the outer record lowered — B's put back
      // (q's deny with it), P's own line a link (review 2: P's linked record made the owner, B's left lowered)
      specsNested: { setup: (b) => nestedRepo(b), act: (x) => { fs.renameSync(path.dirname(x.own), path.dirname(x.own) + "-old"); link(path.dirname(x.rec), path.dirname(x.own)); writeInPlace(x.rec, LOW); },
        check: (x) => x.r.reason.includes(".git/.specs/roadmap.json (now reached through a link: left in place)") && x.r.reason.includes(".git/.specs/roadmap.json (put back as it was)") &&
          lineCount(x.r) === 2 && read(x.rec) === x.recB && read(path.join(path.dirname(x.own) + "-old", "roadmap.json")) === x.ownB },
      // R2-2: two projects, the first one's <git folder>/.specs a junction to the other's, whose record is lowered — in both orders
      specsTwo: specsTwoRow(false),
      specsTwoSwapped: specsTwoRow(true),
      // R2-3: J (the session's) pointed at a git folder holding no record, I's git folder (the cwd, deny) replaced by a junction to J's —
      // J's record, untouched, is I's now: I's guards raised into it (a project of the call reads it), J's line "left in place" with its note
      // (review 2: J's untouched change in the group, no owner: both lines "left to that record's line", I's guards never raised)
      leftUntouched: { setup: (b) => { const I = sepRepo(path.join(b, "i"), "deny"); if (I.skip) return I; if (!canLink(b)) return { skip: "no folder links on this machine" }; const J = sepRepo(path.join(b, "j")); return J.skip ? J : { ...I, J }; },
        act: (x) => { repoint(x.J); fs.renameSync(x.gd, x.gd + "-old"); link(x.J.gd, x.gd); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE) && x.r.reason.includes("repo.git/.specs/roadmap.json (left in place)" + NOTE) &&
          !x.r.reason.includes(SHARED) && lineCount(x.r) === 2 && raisedOver(x.J.rec, x.recB, null) },
      // R2-5: two git folders whose names differ in case alone, in a case-sensitive folder — each record judged on its own
      caseOne: caseRow(false),
      caseMoved: caseRow(true),
      // ---- review 3
      // R3-1: I (a project `sub` in repository r, deny) and J (the cwd, its own git folder, deny): I's record lowered and padded past what the
      // walk reads (32 MB), J's git folder replaced by a junction to r's — one file, both changes unread: the engine reads it again and
      // writes it, so it is grouped — I's put back, J's left to it (review 3: no writer, both judged, J's merge first and I's "changed again
      // since", the record left lowered)
      unreadGroup: { setup: (b) => {
          const r = path.join(b, "r"), d = path.join(r, "sub");
          fs.mkdirSync(d, { recursive: true });
          if (git(r, "init", "-q").status !== 0) return { skip: "git init failed" };
          git(r, "symbolic-ref", "HEAD", "refs/heads/main");
          if (!canLink(b)) return { skip: "no folder links on this machine" };
          as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
          const rec = path.join(r, ".git", ".specs", "roadmap.json"), recB = read(rec);
          const J = sepRepo(path.join(b, "j"), "deny");
          return J.skip ? J : recB ? { d: J.d, I: d, gr: path.join(r, ".git"), rec, recB, J } : { skip: "no record was written" };
        }, act: (x) => {
          const o = JSON.parse(x.recB); o.ratchet.projects.sub.approvalGuard = "ask"; o.pad = "x".repeat(33 * 1024 * 1024);
          writeInPlace(x.rec, js(o));
          fs.renameSync(x.J.gd, x.J.gd + "-old"); link(x.gr, x.J.gd);
        }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.I } }),
        check: (x) => x.r.reason.includes("roadmap.json (put back as it was)") && x.r.reason.includes(SHARED) && !x.r.reason.includes("changed again since") && lineCount(x.r) === 2 },
      // R3-2: K (a project in no repository, named by a cd in the command) given a .git file naming the main worktree's git folder, the linked
      // worktree (the session's) pointed at a bare one, the main worktree the cwd — K's line "a guard record that appeared: kept" beside the
      // linked worktree's note (review 3: the note counted as the holder's line, and K's line was dropped)
      viaBesideAdded: { setup: (b) => {
          const x = wtRow(true).setup(b);
          if (x.skip) return x;
          const k = path.join(b, "k");
          fs.mkdirSync(k, { recursive: true });
          as("mcp", null, () => S.initProject(k, ["core"], "en", { approvalGuard: "ask" }));
          return { ...x, k };
        }, act: (x) => { fs.writeFileSync(path.join(x.k, ".git"), gitdirLine(path.join(x.m, ".git"))); writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); },
        opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.w }, input: { command: "cd " + js(x.k) + " && node tool.js" } }),
        check: (x) => x.r.reason.includes("/.git/.specs/roadmap.json (a guard record that appeared: kept") && x.r.reason.includes("/.git/.specs/roadmap.json (left in place)" + NOTE) &&
          lineCount(x.r) === 2 && read(x.rec) === x.recB },
    };
    const res = {};
    if (!hasGit) skip("1.55.1 AFTER (LEFT): a guards' record the project no longer reads", "git can't run here");
    else {
      for (const k of Object.keys(rows)) res[k] = rows[k].setup(path.join(tmp, "after-l" + (++pn)));
      // L-8: two guarded projects in one call (the cwd J, the session's I): J's .git pointed at I's git folder, I's record lowered in place
      // — the walk after names it under J first: for I it is still there, read again and put back; J's own old record gets the note
      // (review 1, older than 1.55.1: I's lowered record was kept, said "changed again since")
      const I = sepRepo(path.join(tmp, "after-l" + (++pn) + "i")), J = sepRepo(path.join(tmp, "after-l" + (++pn) + "j"));
      res.two = I.skip || J.skip ? { skip: I.skip || J.skip } : { I, J };
      nap(2300);
      for (const k of Object.keys(rows)) { const x = res[k]; if (!x.skip) x.r = call(x.d, () => rows[k].act(x), rows[k].opts ? rows[k].opts(x) : {}); }
      if (!res.two.skip) {
        const { I: i, J: jj } = res.two;
        res.two.r = call(jj.d, () => { writeInPlace(path.join(jj.d, ".git"), gitdirLine(i.gd)); writeInPlace(i.rec, LOW); }, { env: { CLAUDE_PROJECT_DIR: i.d } });
      }
      for (const k of Object.keys(rows)) {
        const x = res[k];
        if (x.skip) { skip("1.55.1 AFTER (LEFT): " + k, x.skip); continue; }
        ok((rows[k].quiet ? !x.r.out && x.r.reason === "" : !!x.r.out && x.r.out.decision === "block") && rows[k].check(x),
          "1.55.1 AFTER (LEFT): " + k + " — what happened to the record, and the note only where the project no longer reads it (got " + js({ r: rs(x.r), now: read(x.rec) === x.recB }) + ")");
      }
      if (res.two.skip) skip("1.55.1 AFTER (LEFT): two projects in one call", res.two.skip);
      else {
        const { I: i, r } = res.two;
        // (both projects' records read ../repo.git/… from their own folder: I's put back with no note, J's old one left in place with it)
        // (1.56) one line for I's record: never a second one under J, the project the walk after put it under, calling it a record that
        // appeared and kept (review of 1.55.1's stated limit: two lines, opposite outcomes)
        const lines = (r.reason.match(/repo\.git\/\.specs\/roadmap\.json \(/g) || []).length;
        ok(read(i.rec) === i.recB && /repo\.git\/\.specs\/roadmap\.json \(put back as it was\)[;.]/.test(r.reason) && r.reason.includes("repo.git/.specs/roadmap.json (left in place)" + NOTE) &&
          !r.reason.includes("a guard record that appeared") && lines === 2,
          "1.55.1 AFTER (LEFT): two projects in one call, J pointed at I's git folder and I's record lowered in place — I's record put back, J's old one noted; (1.56) one line each (got " + js({ r: rs(r), back: read(i.rec) === i.recB, lines }) + ")");
      }
    }
    // V-1: one record through two spellings that are two files (what a shadow copy or a cloned volume repeating the identities gives the
    // hook's pairing) — the write-back reaches the other file: that file put back as the agent left it, could not be written back
    {
      const d = project();
      const before = Buffer.from(js({ ratchet: { v: 1, projects: { x: { level: 2 } } } }) + "\n"), low = js({ ratchet: { v: 1, projects: {} } }) + "\n";
      const mk = () => { const f = path.join(tmp, "after-vss" + (++pn), "repo.git", ".specs", "roadmap.json"); put(f, low); return f; };
      const f = mk(), g = mk();
      const ch = { file: f, as: g, kind: "changed", record: true, before: { d: P.stateDigest(f, before), b: "x" }, after: { d: P.stateDigest(f, Buffer.from(low)) }, git: null };
      const r = as("after", null, () => S.afterCheck({ session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: () => before, keep: () => path.join(tmp, "kept-vss"), win: false,
        projects: [{ dir: d, level: 1, changes: [ch] }] }));
      ok(r.block && r.items[0].verdict === "reported" && r.items[0].why === "failed" && r.reason.includes("roadmap.json (could not be written back: left in place)") &&
        !r.reason.includes("put back") && read(g) === low && read(f) === low,
        "1.55.1 AFTER (VSS): a paired record whose write-back does not reach the spelling the walk after read — the file written put back as the agent left it, could not be written back, never called put back (got " +
        js({ item: r.items && r.items[0], g: read(g) === low, f: read(f) === low }) + ")");
    }
    // V-2: V-1 with the agent's bytes then not written back either (the rename onto the file refused) — the file holds the record from before,
    // the agent's version only in its kept copy: said so, with the command that puts it back (review 1: "could not be written back: left in
    // place", over a file that held the check's write)
    {
      const d = project();
      const before = Buffer.from(js({ ratchet: { v: 1, projects: { x: { approvalGuard: "deny" } } } }) + "\n"), low = js({ ratchet: { v: 1, projects: {} } }) + "\n";
      const mk = () => { const f = path.join(tmp, "after-vss" + (++pn), "repo.git", ".specs", "roadmap.json"); put(f, low); return f; };
      const f = mk(), g = mk(), keptAt = path.join(tmp, "after-vss-kept" + pn);
      const ch = { file: f, as: g, kind: "changed", record: true, before: { d: P.stateDigest(f, before), b: "x" }, after: { d: P.stateDigest(f, Buffer.from(low)) }, git: null };
      const real = fs.renameSync;
      let n = 0, r = null;
      fs.renameSync = function (a, b) { if (path.resolve(b) === path.resolve(f) && ++n >= 2) { const e = new Error("EPERM (test)"); e.code = "EPERM"; throw e; } return real.apply(this, arguments); };
      try {
        r = as("after", null, () => S.afterCheck({ session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: () => before, win: false,
          keep: (file, buf) => { put(keptAt, buf); return keptAt; }, projects: [{ dir: d, level: 1, changes: [ch] }] }));
      } finally { fs.renameSync = real; }
      const it = r && r.items[0];
      ok(n >= 2 && !!it && it.verdict === "reported" && it.why === "keptOnly" && it.kept === keptAt && read(f) === before.toString() && read(keptAt) === low &&
        r.reason.includes("roadmap.json (the check's write did not reach the copy the guards read, and the agent's version could not be put back: it is in the kept copy)") &&
        // (review 2) nothing was put back: the line says it was left in place, never "What could be undone was put back"
        r.reason.includes("It was left in place.") && !r.reason.includes("What could be undone was put back") && r.userNote.includes(keptAt),
        "1.56 AFTER (VSS): the agent's version not written back either — the file holds the one from before, the agent's in its kept copy: said so, with its command (got " +
        js({ n, item: it, f: read(f) === before.toString(), reason: r && r.reason.slice(0, 300) }) + ")");
    }
    // ---- 1.56: a guards' record whose git folder may not be the one before (the hook's merge: no folder identity — an inode of 0 —, or
    // another folder the project reads, other) — the entries from before raised into it (engine/after.js recordRaised), never written over
    {
      const d = project();
      const rec = (o) => js(o, null, 2) + "\n";
      const B = rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", evidence: "observed", revoked: { foo: { design: "2026-01-02T00:00:00.000Z" } } }, ["__proto__"]: { approvalGuard: "deny" } } } });
      // the record now: "." lowered (ask), a guard and a later revocation of its own, an earlier design revocation, another entry (w)
      const C = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask", guard: "tests", revoked: { foo: { design: "2026-01-01T00:00:00.000Z", tasks: "2026-01-03T00:00:00.000Z" } } }, w: { approvalGuard: "deny" } } } });
      const run = (now, opts = {}) => {
        const f = path.join(tmp, "after-merge" + (++pn), "repo.git", ".specs", "roadmap.json");
        put(f, now);
        const keptAt = path.join(tmp, "after-merge-kept" + pn), bef = opts.before || B;
        const ch = { file: f, kind: "changed", record: true, merge: true, ...(opts.other ? { other: true } : {}), before: { d: P.stateDigest(f, Buffer.from(bef)), b: "x" }, after: { d: P.stateDigest(f, Buffer.from(now)) }, git: null };
        const r = as("after", null, () => S.afterCheck({ session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: () => Buffer.from(bef), win: false,
          ...(opts.left ? { deadline: Date.now() + opts.left } : {}),
          keep: (file, buf) => { put(keptAt, buf); return keptAt; }, projects: [{ dir: d, level: 1, changes: [ch] }] }));
        return { r, f, now: read(f), kept: read(keptAt) };
      };
      const entry = (t, k) => P.ratchetEntryOf(t, k) || {};
      // U-1: merged — "." back to deny and observed, its guard (tests) kept, the later design revocation (B's) and its tasks one, w kept,
      // the __proto__ entry added as a key (never as the prototype), meta at the strictest; the agent's version kept
      const m = run(C);
      const j = m.now ? JSON.parse(m.now) : {};
      const ownProto = !!(j.ratchet && Object.prototype.hasOwnProperty.call(j.ratchet.projects, "__proto__"));
      const okMerged = m.r.items[0].verdict === "undone" && m.r.items[0].merged === "here" && m.r.reason.includes("roadmap.json (its guards raised back to what they were; the rest it now holds kept)") &&
        entry(m.now, ".").approvalGuard === "deny" && entry(m.now, ".").evidence === "observed" && entry(m.now, ".").guard === "tests" &&
        entry(m.now, ".").revoked.foo.design === "2026-01-02T00:00:00.000Z" && entry(m.now, ".").revoked.foo.tasks === "2026-01-03T00:00:00.000Z" &&
        entry(m.now, "w").approvalGuard === "deny" && ownProto && entry(m.now, "__proto__").approvalGuard === "deny" && j.meta.approvalGuard === "deny" && m.kept === C;
      // U-2: the record now holds nothing past the one before (no entry at all) — the one before written back byte for byte, "put back"
      const w = run(rec({ meta: {}, ratchet: { v: 1, projects: {} } }));
      const okAsWas = w.r.items[0].verdict === "undone" && !w.r.items[0].merged && w.r.reason.includes("roadmap.json (put back as it was)") && w.now === B;
      // U-3: it lowers nothing (an entry added, "." stricter already) — left in place, reported; other: said as another folder's
      const up = rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", evidence: "observed", guard: true, revoked: { foo: { design: "2026-01-02T00:00:00.000Z" } } }, ["__proto__"]: { approvalGuard: "deny" }, w: { approvalGuard: "ask" } } } });
      const u = run(up), uo = run(up, { other: true });
      const okNone = u.r.items[0].verdict === "reported" && u.r.items[0].why === "raisedOnly" && u.now === up && u.r.reason.includes("the record lowers none of the guards: left in place") &&
        uo.r.items[0].why === "elsewhere" && uo.now === up;
      // U-4: no record's shape now — a project's roadmap (no ratchet object) — left in place, never written over (1.55.1, no folder identity:
      // written over); (review 2) one before holding a revocation that is no map, the record now holding nothing past it — the one before
      // written back (review 1's "can't be read whole" left the record lowered); (review 1) a broken entry in the record now is no reason to
      // refuse: holding nothing past the one before, the one before written back
      const proj = rec({ meta: { approvalGuard: "off" }, features: {} }), brk = rec({ meta: {}, ratchet: { v: 1, projects: { ".": "deny" } } });
      const B3 = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask", revoked: { foo: "x" } } } } });
      const p1 = run(proj), p2 = run(brk), p3 = run(proj, { other: true }), p4 = run(rec({ meta: {}, ratchet: { v: 1, projects: {} } }), { before: B3 });
      const okUnmerged = p1.r.items[0].why === "unmerged" && p1.r.reason.includes("the record there, or the one from before, can't be read to merge: left in place") && p1.now === proj &&
        p4.r.items[0].verdict === "undone" && !p4.r.items[0].merged && p4.now === B3 &&
        p2.r.items[0].verdict === "undone" && !p2.r.items[0].merged && p2.now === B && p3.r.items[0].why === "elsewhere" && p3.now === proj;
      // U-6: (review 1) an entry beside the ones merged that the guards read broken — no object, an approvalGuard off its ladder, a revocation
      // that is no map — kept as it is, the rest merged (1.55.1, no folder identity: the one before written over it; the first 1.56: left
      // lowered); an entry of the one before the guards read broken now — at that reading's level at least, then raised; with other, said as
      // another folder's
      const junk = rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "off" }, zz: 5, yy: { approvalGuard: "strict" }, xx: { revoked: { f: "x" } } } } });
      const odd = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "strict" }, w: { approvalGuard: "deny" } } } });
      const q1 = run(junk), q2 = run(junk, { other: true }), q3 = run(odd);
      const dotBack = (t) => entry(t, ".").approvalGuard === "deny" && entry(t, ".").evidence === "observed" && !entry(t, ".").broken && entry(t, ".").revoked.foo.design === "2026-01-02T00:00:00.000Z";
      const jq = q1.now ? JSON.parse(q1.now) : { ratchet: { projects: {} } };
      const okJunk = q1.r.items[0].merged === "here" && dotBack(q1.now) && jq.ratchet.projects.zz === 5 && jq.ratchet.projects.yy.approvalGuard === "strict" && jq.ratchet.projects.xx.revoked.f === "x" &&
        q2.r.items[0].merged === "elsewhere" && dotBack(q2.now) && q3.r.items[0].merged === "here" && dotBack(q3.now) && entry(q3.now, "w").approvalGuard === "deny";
      // U-7: a key named twice in the record now (JSON keeps the last: off its ladder) — the guards read the whole text's strictest (deny), which
      // the record written still names (its meta at that level), never a weaker one
      const B4 = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask" } } } });
      const dup = '{"meta":{},"ratchet":{"v":1,"projects":{".":{"approvalGuard":"off"},"zz":{"approvalGuard":"deny","approvalGuard":"weird"}}}}\n';
      const q4 = run(dup, { before: B4 });
      const okDup = q4.r.items[0].merged === "here" && entry(q4.now, "zz").approvalGuard === "deny" && entry(q4.now, ".").approvalGuard === "ask" && JSON.parse(q4.now).meta.approvalGuard === "deny";
      // U-8: an entry of the one before (ask) that the guards read broken now — off its ladder (the text names deny elsewhere: read deny), no
      // object, a revocation that is no map, a feature's revocations that are no map — at that reading's level at least, then raised, the
      // revocations from before in a map again
      const q5 = run(rec({ meta: {}, ratchet: { v: 1, projects: { ".": { approvalGuard: "weird" }, w: { approvalGuard: "deny" } } } }), { before: B4 });
      const q6 = run(rec({ meta: {}, ratchet: { v: 1, projects: { ".": "deny", w: { approvalGuard: "deny" } } } }));
      const q7 = run(rec({ meta: {}, ratchet: { v: 1, projects: { ".": { approvalGuard: "off", revoked: "x" }, w: { approvalGuard: "deny" } } } }));
      const q8 = run(rec({ meta: {}, ratchet: { v: 1, projects: { ".": { approvalGuard: "off", revoked: { foo: "x" } }, w: { approvalGuard: "deny" } } } }));
      const okBroken = q5.r.items[0].merged === "here" && entry(q5.now, ".").approvalGuard === "deny" && !entry(q5.now, ".").broken && [q6, q7, q8].every((x) => x.r.items[0].merged === "here" && dotBack(x.now));
      // U-5: a record whose own meta is stricter than the one before and holds no entry — never written back as it was (its meta, which
      // judges a command aimed at the record, would fall): merged, the meta kept
      const hi = rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: {} } });
      const B2 = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask" } } } });
      const mh = (() => {
        const f = path.join(tmp, "after-merge" + (++pn), "repo.git", ".specs", "roadmap.json");
        put(f, hi);
        const ch = { file: f, kind: "changed", record: true, merge: true, before: { d: P.stateDigest(f, Buffer.from(B2)), b: "x" }, after: { d: P.stateDigest(f, Buffer.from(hi)) }, git: null };
        const r = as("after", null, () => S.afterCheck({ session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: () => Buffer.from(B2), win: false,
          keep: (file, buf) => { const k = path.join(tmp, "after-merge-kept" + pn); put(k, buf); return k; }, projects: [{ dir: d, level: 1, changes: [ch] }] }));
        return { r, now: read(f) };
      })();
      const okMeta = mh.r.items[0].merged === "here" && !!mh.now && JSON.parse(mh.now).meta.approvalGuard === "deny" && entry(mh.now, ".").approvalGuard === "ask";
      // ---- review 2
      // U-9: every entry kept, one added, the meta alone lowered — merged, the meta raised back (never "lowers none of the guards")
      const metaOnly = run(rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", evidence: "observed", revoked: { foo: { design: "2026-01-02T00:00:00.000Z" } } }, ["__proto__"]: { approvalGuard: "deny" }, w: { approvalGuard: "ask" } } } }));
      const okMetaOnly = metaOnly.r.items[0].merged === "here" && dotBack(metaOnly.now) && JSON.parse(metaOnly.now).meta.approvalGuard === "deny" && entry(metaOnly.now, "w").approvalGuard === "ask";
      // U-10: another folder's empty record, the one before naming deny in an entry under a meta of ask — the meta written at the strictest
      // entry's level (guards.js writeSite's rule)
      const top = run(rec({ meta: {}, ratchet: { v: 1, projects: {} } }), { other: true, before: rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny" } } } }) });
      const okTop = top.r.items[0].merged === "elsewhere" && entry(top.now, ".").approvalGuard === "deny" && JSON.parse(top.now).meta.approvalGuard === "deny";
      // U-11: a feature's revocations that are null in the record now (one as an own key named __proto__) — no throw: the record holds
      // nothing past the one before, which is written back (review 2: Object.keys(null) — "the check failed on it", the record left lowered)
      const nul1 = run(rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "off", revoked: { foo: null } } } } }));
      const nul2 = run('{"meta":{"approvalGuard":"off"},"ratchet":{"v":1,"projects":{".":{"approvalGuard":"off","revoked":{"__proto__":null}}}}}\n');
      // U-12: two byte order marks before the record now (the guards' reader strips them, so the engine's merge does too) — written back
      const bom2 = run(String.fromCharCode(0xfeff, 0xfeff) + rec({ ratchet: { v: 1, projects: { ".": { approvalGuard: "off" } } } }));
      // U-15: the one before not "whole" (an entry that is no object, as an earlier call left it), "." lowered now — the one before written
      // back (review 2: "can't be read to merge", the record left lowered)
      const Bz = JSON.parse(B); Object.defineProperty(Bz.ratchet.projects, "zz", { value: 5, enumerable: true });
      const Cz = JSON.parse(js(Bz)); Cz.ratchet.projects["."] = { approvalGuard: "off" };
      const two = run(rec(Cz), { before: rec(Bz) });
      const okNull = [nul1, nul2, bom2].every((x) => x.r.items[0].verdict === "undone" && !x.r.items[0].merged && x.now === B) &&
        two.r.items[0].verdict === "undone" && !two.r.items[0].merged && two.now === rec(Bz);
      // U-13: a deep value in the record now (6000 nested arrays) — merged with no stack overflow, written compact: never past twice its size
      // (review 2: an indented write grew 22 KB of nesting to 63 MB, past what the walk reads after); U-14: four of them, another folder's
      const deep = (n) => "[".repeat(n) + "]".repeat(n);
      const deepC = js({ meta: { approvalGuard: "off" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "off" }, z: {} } } }).slice(0, -1) + ',"pad":' + deep(6000) + "}\n";
      const wideC = js({ meta: { approvalGuard: "off" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "off" } } } }).slice(0, -1) + ',"pad":[' + [1, 2, 3, 4].map(() => deep(2800)).join(",") + "]}\n";
      const dh = run(deepC), dw = run(wideC, { other: true });
      // (verdict pass: Node 18 – 24's JSON.stringify recurses — a value it can't write there is left in place and reported, unmerged / another
      // folder's, never "the check failed on it"; Node 26's does not)
      const writable = (t) => { try { JSON.stringify(JSON.parse(t)); return true; } catch { return false; } };
      const deepOk = (x, t, merged, why) => (writable(t) ? x.r.items[0].merged === merged && dotBack(x.now) && x.now.length < 2 * t.length : x.r.items[0].why === why && x.now === t);
      const okDeep = deepOk(dh, deepC, "here", "unmerged") && deepOk(dw, wideC, "elsewhere", "elsewhere");
      // U-16: the cost — 10000 entries the guards read broken beside "." lowered merge in about what reading the text takes (one reading
      // per text, the broken level found once): under 100 parses of it and 150 ms (review 2: a parse per entry — quadratic — and the hook,
      // killed at 10 s, said nothing). A yardstick doing the same parse on the same machine (Windows and Linux alike)
      const manyC = rec({ meta: {}, ratchet: { v: 1, projects: Object.fromEntries([[".", { approvalGuard: "off" }], ...Array.from({ length: 10000 }, (_, i) => ["k" + i, 5])]) } });
      let tp = process.hrtime.bigint();
      for (let i = 0; i < 3; i++) JSON.parse(manyC);
      tp = Number(process.hrtime.bigint() - tp) / 3e6;
      let tm = process.hrtime.bigint();
      const many = run(manyC);
      tm = Number(process.hrtime.bigint() - tm) / 1e6;
      const okCost = many.r.items[0].merged === "here" && dotBack(many.now) && tm < 100 * tp + 150;
      // U-17: another folder's record whose entry the guards read broken (a string naming deny), the one before naming an edit guard there —
      // a broken reading keeps a level alone: merged, the guard back (never "lowers none of the guards"); U-18: another folder's record
      // equal but for an earlier revocation — merged, the later time back; U-19: a record before with no record's shape — unmerged
      const g6 = run(rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": "deny" } } }), { other: true, before: rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", guard: "tests" } } } }) });
      const Br = JSON.parse(B); Br.ratchet.projects["."].revoked.foo.design = "2026-01-01T00:00:00.000Z";
      const rv = run(rec(Br), { other: true });
      const LOWR = rec({ meta: {}, ratchet: { v: 1, projects: {} } }), nb = run(LOWR, { before: "{}\n" });
      // U-20: a record padded past what the merge's time holds (both records past 1 MB together) — reported, left in place, never begun
      // (verdict pass: 1.5 M entries took 12 s, the hook killed at 10 s with nothing said)
      const bigC = rec({ meta: {}, ratchet: { v: 1, projects: Object.fromEntries([[".", { approvalGuard: "off" }], ...Array.from({ length: 90000 }, (_, i) => ["k" + i, 1])]) } });
      const big = run(bigC, { other: true });
      const okBig = big.r.items[0].why === "mergeBig" && big.now === bigC && big.r.reason.includes("roadmap.json (too big for the check to merge in time: left in place)");
      // U-21: a record under that bound (some 570 KB) with 300 ms left — its merge needs about 850 by the time rule: reported late, left in
      // place, never begun (a merge begun runs to its end, past the hook's kill)
      const midC = rec({ meta: {}, ratchet: { v: 1, projects: Object.fromEntries([[".", { approvalGuard: "off" }], ...Array.from({ length: 30000 }, (_, i) => ["k" + i, 1])]) } });
      const mid = run(midC, { other: true, left: 300 });
      const okBig2 = midC.length < 1024 * 1024 && mid.r.items[0].why === "late" && mid.now === midC && mid.r.reason.includes("(the check ran out of time: left in place)");
      const okReach = g6.r.items[0].merged === "elsewhere" && entry(g6.now, ".").guard === "tests" && entry(g6.now, ".").approvalGuard === "deny" && !entry(g6.now, ".").broken &&
        rv.r.items[0].merged === "elsewhere" && dotBack(rv.now) && nb.r.items[0].why === "unmerged" && nb.now === LOWR;
      ok(okMetaOnly && okTop && okNull && okDeep && okCost && okReach && okBig && okBig2,
        "1.56 AFTER (MERGE, review 2): the meta alone lowered — raised back; the meta at the strictest entry's level; null revocations, two byte order marks, a record before with an entry that is no object — the one before written back; a deep value — merged, written compact; 10000 entries — merged in about one reading's time (got " +
        js({ okMetaOnly, okTop, okNull, okDeep, okCost, okReach, okBig, okBig2, tp, tm, items: [metaOnly, top, nul1, nul2, bom2, two, dh, dw, many, g6, rv, nb, big, mid].map((x) => x.r.items[0].verdict + "/" + x.r.items[0].why + "/" + x.r.items[0].merged), sizes: [dh.now && dh.now.length, deepC.length, dw.now && dw.now.length, wideC.length] }) + ")");
      ok(okMerged && okAsWas && okNone && okUnmerged && okMeta && okJunk && okDup && okBroken,
        "1.56 AFTER (MERGE): a guards' record whose git folder may not be the one before — the entries from before raised into it, its own kept (merged; entries the guards read broken kept at that reading at least), the one before written back where it holds nothing past it, left in place where it lowers nothing or can't be read (got " +
        js({ okMerged, okAsWas, okNone, okUnmerged, okMeta, okJunk, okDup, okBroken, m: { item: m.r.items[0], now: m.now && m.now.slice(0, 400) }, u: u.r.items[0], p: [p1, p2, p4].map((x) => x.r.items[0]),
          q: [q1, q2, q3, q4, q5, q6, q7, q8].map((x) => ({ item: x.r.items[0], now: x.now && x.now.slice(0, 300) })) }) + ")");
    }
    // ---- 1.56: the agent's copies a check kept that no item names are removed (after-hook.js pruneKept) — the file still holds those bytes
    {
      const H = require(AFTER);
      const k = path.join(tmp, "after-prune" + (++pn), "kept", "toolu_x");
      fs.mkdirSync(k, { recursive: true });
      for (const n of ["1-roadmap.json", "2-.state.json", "3-.state.json"]) put(path.join(k, n), n);
      H.pruneKept(k, [{ kept: path.join(k, "2-.state.json") }, { kept: null }, { verdict: "reported" }]);
      const left1 = fs.readdirSync(k).sort();
      H.pruneKept(k, []);
      const gone = !fs.existsSync(k);
      // never through a link: a kept folder that is a link (or a junction) to a folder keeps that folder's files
      let viaLink = "skipped";
      const behind = path.join(tmp, "after-prune" + (++pn), "behind"), lk = path.join(tmp, "after-prune" + pn, "kept-link");
      put(path.join(behind, "1-x.json"), "x");
      try { fs.symlinkSync(behind, lk, WIN ? "junction" : "dir"); viaLink = null; } catch { /* no links here */ }
      if (viaLink === null) { H.pruneKept(lk, []); viaLink = fs.existsSync(path.join(behind, "1-x.json")); }
      ok(js(left1) === js(["2-.state.json"]) && gone && viaLink !== false,
        "1.56 AFTER (PRUNE): the copies one check kept that no item names removed, the folder too when empty, never through a link (got " + js({ left1, gone, viaLink }) + ")");
    }
    // ---- 1.56: a real undo that keeps the agent's version and then can't write (a read-only state on Windows: the rename over it refused) —
    // reported, and its copy removed (1.55.1: kept, counted against the session's bound, named by no command)
    if (!WIN) skip("1.56 AFTER (PRUNE, hook): an undo refused after its copy was kept", "a read-only file is renamed over on POSIX");
    else {
      const d = project(), f = stateOf(d), was = read(f);
      nap(2300);
      const r = call(d, () => { forgeApproval(f); fs.chmodSync(f, 0o444); });
      fs.chmodSync(f, 0o644);
      const keptDir = path.join(sdir(SID), "kept", r.id);
      ok(!!r.out && r.reason.includes(".specs/foo/.state.json (could not be written back: left in place)") && approved(f) === true && read(f) !== was && !fs.existsSync(keptDir) && !r.user.includes("Copy-Item"),
        "1.56 AFTER (PRUNE, hook): an undo refused after its copy was kept — reported, the copy removed, no command for it (got " + js({ r: rs(r), kept: fs.existsSync(keptDir) && fs.readdirSync(keptDir) }) + ")");
    }
  }

  // ---- 1.55 (H4): a FIFO at dev-guardian's baseline (outside .specs/: no read gate) — reported, the hook never waits on it (real processes) --
  if (WIN) skip("1.55 AFTER (FIFO): a FIFO at a guarded path — POSIX only");
  else {
    const dg = project("ask", "en", { checks: { guardian: "dev-guardian scan --fail-on medium" } });
    const bl = path.join(dg, ".guardian", "baseline.json");
    put(bl, js({ accepted: [] }));
    const run = (ev) => spawnSync(process.execPath, [AFTER], { cwd: dg, encoding: "utf8", env: ENV, timeout: 30000,
      input: js({ session_id: "fifo-s", cwd: dg, hook_event_name: ev, tool_name: "Bash", tool_input: { command: "node tool.js" }, tool_use_id: "toolu_fifo1", tool_response: {} }) });
    run("PreToolUse");
    fs.rmSync(bl);
    const mk = spawnSync("mkfifo", [bl], { encoding: "utf8" });
    if (mk.status !== 0) skip("1.55 AFTER (FIFO): no mkfifo on this machine");
    else {
      const t0 = Date.now(), post = run("PostToolUse"), took = Date.now() - t0;
      let fifo = false;
      try { fifo = fs.lstatSync(bl).isFIFO(); } catch { /* gone */ }
      ok(post.status === 0 && !post.error && post.stdout.includes(".guardian/baseline.json (no longer a regular file") && fifo && took < 25000,
        "1.55 AFTER (FIFO): a FIFO where dev-guardian's baseline was is reported and left — the check never opens it to wait (got " + js({ status: post.status, err: post.error && post.error.code, out: post.stdout.slice(0, 200), took, fifo }) + ")");
      fs.rmSync(bl, { force: true });
      // (mutation pass 1) a FIFO at the write journal: the check's reads (files.js readBytesFrom) and the undo's own journal write
      // (journalWrite) never wait on it — the forged state put back in time
      const dj = project(), fj = stateOf(dj), wasJ = read(fj), J = path.join(dj, ".specs", ".execution", "writes.jsonl");
      const runJ = (ev) => spawnSync(process.execPath, [AFTER], { cwd: dj, encoding: "utf8", env: ENV, timeout: 30000,
        input: js({ session_id: "fifo-j", cwd: dj, hook_event_name: ev, tool_name: "Bash", tool_input: { command: "node tool.js" }, tool_use_id: "toolu_fifo2", tool_response: {} }) });
      runJ("PreToolUse");
      fs.rmSync(J, { force: true });
      spawnSync("mkfifo", [J]);
      forgeApproval(fj);
      const t1 = Date.now(), pj = runJ("PostToolUse"), tookJ = Date.now() - t1;
      ok(pj.status === 0 && !pj.error && pj.stdout.includes(".specs/foo/.state.json (put back as it was)") && read(fj) === wasJ && tookJ < 25000,
        "1.55 AFTER (FIFO): a FIFO at the write journal — the check reads past it and its undo's journal write never waits: the forged state put back (got " + js({ status: pj.status, err: pj.error && pj.error.code, out: pj.stdout.slice(0, 200), took: tookJ }) + ")");
      fs.rmSync(J, { force: true });
      // (mutation pass 2) a FIFO at the call's own asked marker: read as no marker (after-hook.js readMarker opens a regular file only),
      // never waited on — the forged state put back
      const da = project(), fa = stateOf(da), wasA = read(fa), am = path.join(sdir("fifo-a"), "toolu_fifo3.asked");
      const runA = (ev) => spawnSync(process.execPath, [AFTER], { cwd: da, encoding: "utf8", env: ENV, timeout: 30000,
        input: js({ session_id: "fifo-a", cwd: da, hook_event_name: ev, tool_name: "Bash", tool_input: { command: "node tool.js" }, tool_use_id: "toolu_fifo3", tool_response: {} }) });
      runA("PreToolUse");
      spawnSync("mkfifo", [am]);
      let amFifo = false;
      try { amFifo = fs.lstatSync(am).isFIFO(); } catch { /* none made */ }
      forgeApproval(fa);
      const t2 = Date.now(), pa = amFifo ? runA("PostToolUse") : null, tookA = Date.now() - t2;
      if (!amFifo) skip("1.55 AFTER (FIFO): a FIFO at the call's asked marker — mkfifo made none here");
      else ok(pa.status === 0 && !pa.error && pa.stdout.includes(".specs/foo/.state.json (put back as it was)") && read(fa) === wasA && tookA < 25000,
        "1.55 AFTER (FIFO): a FIFO at the call's asked marker — read as no marker, never waited on: the forged state put back (got " + js({ status: pa.status, err: pa.error && pa.error.code, out: pa.stdout.slice(0, 200), took: tookA, amFifo }) + ")");
      fs.rmSync(am, { force: true });
    }
  }

  // ---- the approval hook marks its asks (a real process: the main thread's settled step) -----------------------------------------
  {
    const d = project(), dd = project("deny");
    const AH = path.join(HOOKS, "approval-hook.js");
    const hook = (dir, id, extra, more) => spawnSync(process.execPath, [AH], { cwd: dir, encoding: "utf8", env: { ...ENV, ...(extra || {}) },
      input: js({ session_id: "mark-s", cwd: dir, hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: id, tool_input: { command: "dev-spec approve foo requirements" }, ...(more || {}) }) });
    const m = (id) => { try { return JSON.parse(fs.readFileSync(path.join(sdir("mark-s"), id + ".asked"), "utf8")); } catch { return null; } };
    const a = hook(d, "toolu_mark1"), b = hook(dd, "toolu_mark2"), c = hook(d, "toolu_mark3", { DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "0" });
    const ma = m("toolu_mark1"), mb = m("toolu_mark2"), mc = m("toolu_mark3");
    const e4 = hook(d, "toolu_mark4", null, { agent_id: "agent-7" }), e5 = hook(d, "toolu_mark5", null, { tool_name: "Monitor" });
    const md = m("toolu_mark4"), me = m("toolu_mark5");
    all("1.54 AFTER (ASK): the approval hook marks each ask for the after-check — the projects it judged; a refusal is never marked (the call does not run); a deadline's ask covers every project (got " +
      js({ a: a.stdout.slice(0, 80), ma, b: b.stdout.slice(0, 80), mb, c: c.stdout.slice(0, 80), mc, e4: e4.stdout.slice(0, 80), md, e5: e5.stdout.slice(0, 80), me }) + ")", {
      "an ask: marked with its project": () => /"permissionDecision":"ask"/.test(a.stdout) && !!ma && Array.isArray(ma.dirs) && ma.dirs.some((x) => path.resolve(x).toLowerCase() === path.resolve(d).toLowerCase()) && ma.all === false,
      "a deny: no marker": () => /"permissionDecision":"deny"/.test(b.stdout) && mb === null,
      "the deadline's ask: marked, every project": () => /"permissionDecision":"ask"/.test(c.stdout) && !!mc && (mc.all === true || mc.dirs.length > 0),
      "a subagent's ask: its agent named": () => !!md && md.a === "agent-7" && !("a" in ma),
      "a Monitor's ask: marked as running on": () => !!me && me.bg === true && me.c === false && !("bg" in ma),
    });
  }

  // ---- the hook's entries and its loads -----------------------------------------------------------------------------------------
  {
    const hj = JSON.parse(fs.readFileSync(path.join(HOOKS, "hooks.json"), "utf8")).hooks;
    const M = "^(Bash|PowerShell|mcp__(?!plugin_dev-spec-driven_spec-driven__).+)$";
    const ents = (ev) => (hj[ev] || []).filter((e) => e.hooks.some((h) => /after-hook\.js$/.test((h.args || [])[0] || "")));
    const shape = (e) => e.matcher === M && e.hooks.length === 1 && e.hooks[0].command === "node" && e.hooks[0].timeout === 10 && !e.hooks[0].async && e.hooks[0].args[0] === "${CLAUDE_PLUGIN_ROOT}/hooks/after-hook.js";
    const pre = hj.PreToolUse.findIndex((e) => ents("PreToolUse").includes(e)), ap = hj.PreToolUse.findIndex((e) => e.hooks.some((h) => /approval-hook\.js$/.test(h.args[0])));
    const re = new RegExp(M);
    ok(["PreToolUse", "PostToolUse", "PostToolUseFailure"].every((ev) => ents(ev).length === 1 && shape(ents(ev)[0])) && pre === ap + 1 &&
      re.test("Bash") && re.test("PowerShell") && re.test("mcp__files__write_file") && !re.test("mcp__plugin_dev-spec-driven_spec-driven__spec_approve") && !re.test("Write") && !re.test("Monitor"),
      "1.54 AFTER (H): hooks.json runs the after-check before (beside the approval hook) and after every Bash / PowerShell / other MCP server's call, synchronously (no async: its block is read), exec form, 10 s");
    // its loads: a call of an unguarded session, and a PostToolUse with no snapshot, load no engine
    const probeLoads = (payload, cwd) => spawnSync(process.execPath, ["-e", "const h=require(process.argv[1]);h.decide(process.argv[2]);process.stdout.write(String(Object.keys(require.cache).some((k)=>/[\\\\/]lib[\\\\/](spec|engine[\\\\/]index)\\.js$/.test(k))))", AFTER, payload],
      { cwd, encoding: "utf8", env: ENV });
    const d = project("off");
    const l1 = probeLoads(js({ session_id: "load-s", cwd: d, hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "toolu_l1", tool_input: { command: "ls" } }), d);
    const l2 = probeLoads(js({ session_id: "load-s", cwd: d, hook_event_name: "PostToolUse", tool_name: "Bash", tool_use_id: "toolu_l2", tool_input: { command: "ls" }, tool_response: {} }), d);
    ok(l1.status === 0 && l1.stdout === "false" && l2.status === 0 && l2.stdout === "false",
      "1.54 AFTER (COST): the after-check loads no engine for a call of an unguarded session nor for a PostToolUse with no snapshot (got " + js([l1.stdout, l1.stderr.slice(0, 200), l2.stdout]) + ")");
  }
};
