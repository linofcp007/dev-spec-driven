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
  const approved = (f, ph = "requirements") => { try { const j = JSON.parse(read(f)); return !!(j.approvals && j.approvals[ph]); } catch { return null; } };
  const asked = (sid, id, m) => { fs.mkdirSync(sdir(sid), { recursive: true }); fs.writeFileSync(path.join(sdir(sid), id + ".asked"), js(m)); };
  // one call: the PreToolUse snapshot, what the call does (fn(id)), then the PostToolUse check → its answer
  let cn = 0;
  const call = (dir, fn, o = {}) => {
    const id = "toolu_" + (o.idPrefix || "") + (++cn), sid = o.session || SID;
    const base = { session_id: sid, cwd: o.cwd || dir, tool_name: o.tool || "Bash", tool_input: o.input || { command: "node tool.js" }, tool_use_id: id };
    const pre = hookIn(AFTER, { input: js({ ...base, hook_event_name: "PreToolUse" }), env: ENV, cwd: o.cwd || dir });
    const took = fs.existsSync(path.join(sdir(sid), id + ".pre.json"));
    if (o.asked) asked(sid, id, o.asked);
    if (fn) fn(id);
    const post = hookIn(AFTER, { input: js({ ...base, hook_event_name: o.event || "PostToolUse", tool_response: o.response || {} }), env: ENV, cwd: o.cwd || dir });
    const out = post.stdout ? JSON.parse(post.stdout) : null;
    const reason = (out && (out.reason || (out.hookSpecificOutput && out.hookSpecificOutput.additionalContext))) || "";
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
      "a move: gone at its origin, its content where it went": () => mv.length === 2 && mv[0].p === P.fileKey(from) && mv[0].h === null && mv[1].p === P.fileKey(to) && mv[1].h === P.stateDigest(to, bytes),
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
    const d = project();
    const r = call(d, () => {
      as("cli", SID, () => S.archiveFeature(d, "foo"));
      forgeApproval(path.join(d, ".specs", "_archive", "foo", ".state.json"));
    });
    rows.forged = { r, gone: !fs.existsSync(path.join(d, ".specs", "_archive", "foo", ".state.json")) };
    // …and the same forge written through the engine by a script in this session (journaled): the move adds an approval — removed
    const dj = project(), aj = path.join(dj, ".specs", "_archive", "foo", ".state.json");
    const rj = call(dj, () => {
      as("cli", SID, () => S.archiveFeature(dj, "foo"));
      const j = JSON.parse(read(aj));
      j.approvals = { requirements: { by: "agent", at: "2026-12-17" } };
      as("lib", SID, () => E.writeFileAtomic(aj, JSON.stringify(j, null, 2) + "\n"));
    });
    rows.forgedJournaled = { r: rj, gone: !fs.existsSync(aj) };
    // a state removed while its folder stays (the documents left): the call's — put back, even by the CLI in this session
    const d2 = approvedProject(), f2 = stateOf(d2), was2 = read(f2);
    const r2 = call(d2, () => as("cli", SID, () => E.removeSpecFile(f2)));
    rows.alone = { r: r2, back: read(f2) === was2 };
    // a state file moved alone — its content written to another feature's folder, removed from its own, whose documents stay: no move
    // of a folder — both ends the call's
    const d3 = approvedProject(), f3 = stateOf(d3), was3 = read(f3), to3 = stateOf(d3, "bar");
    const r3 = call(d3, () => as("lib", SID, () => { E.writeFileAtomic(to3, was3); E.removeSpecFile(f3); }));
    rows.fileAlone = { r: r3, back: read(f3) === was3, gone: !fs.existsSync(to3) };
    const silentOk = (x) => x.r.took && !x.r.out && !x.r.left && x.res === true && x.same;
    all("1.54 AFTER (MOVE): a feature folder the engine moves whole in this session — the CLI's archive, restore, rename — is accepted, both ends; a removal is the call's (its state put back, said), and so are a forged approval riding a move and a state removed from a folder that stays (got " +
      js(Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, { took: x.r.took, out: x.r.out ? x.r.reason.slice(0, 200) : null, ...Object.fromEntries(Object.entries(x).filter(([kk]) => kk !== "r")) }]))) + ")", {
      "archive: accepted, nothing put back": () => silentOk(rows.archive),
      "restore: accepted, nothing put back": () => silentOk(rows.restore),
      "rename: accepted, nothing put back": () => silentOk(rows.rename),
      "remove (no end to arrive at): its state put back, said": () => rows.remove.res === true && rows.remove.r.reason.includes(".specs/foo/.state.json (deleted: put back") && rows.remove.state,
      "a forged approval on the moved state: removed": () => rows.forged.r.reason.includes(".specs/_archive/foo/.state.json (new: removed)") && rows.forged.gone,
      "…written through the engine in this session: removed too": () => rows.forgedJournaled.r.reason.includes(".specs/_archive/foo/.state.json (new: removed)") && rows.forgedJournaled.gone,
      "a state removed from a folder that stays: put back": () => rows.alone.r.reason.includes(".specs/foo/.state.json (deleted: put back") && rows.alone.back,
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
    put(log, line.repeat(Math.ceil((70 * 1024) / line.length)));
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
    const repo = () => {
      const d = path.join(tmp, "after-g" + (++pn));
      fs.mkdirSync(d, { recursive: true });
      git(d, "init", "-q");
      git(d, "symbolic-ref", "HEAD", "refs/heads/main");
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
      gitAt(d, OLD, "add", "-A");
      gitAt(d, OLD, "commit", "-qm", "init");
      return d;
    };
    // a branch whose committed state differs: switching to it is git's own (accepted)
    const g1 = repo(), f1 = stateOf(g1);
    gitAt(g1, OLD, "switch", "-q", "-c", "other");
    as("mcp", null, () => S.addTrack(g1, "foo", "+ui"));
    gitAt(g1, OLD, "commit", "-qam", "other");
    gitAt(g1, OLD, "switch", "-q", "main");
    const sw = call(g1, () => gitAt(g1, OLD, "switch", "-q", "other"));
    const onOther = /ui/.test(read(f1));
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
    all("1.54 AFTER (GIT): where git moved, git says whose the change is — a switch to an older commit's state is git's, a state committed in the call is reported (never undone), the merge driver's journaled write is accepted; the guards' record lowered is put back (got " +
      js({ sw: sw.reason.slice(0, 100), onOther, cm: cm.reason.slice(0, 140), md: md.reason.slice(0, 100), rec: !!rec, lowered: lowered && lowered.reason.slice(0, 140) }) + ")", {
      "a switch: accepted": () => sw.took && !sw.out && onOther,
      "a commit in the call: reported": () => cm.reason.includes("(git also moved in this call: left in place)") && approved(f2) === true,
      "the merge driver: accepted": () => md.took && !md.out,
      "the record: put back": () => !!lowered && lowered.reason.includes("roadmap.json (put back as it was)") && read(rec) === recWas,
    });
  }

  // ---- the approval hook marks its asks (a real process: the main thread's settled step) -----------------------------------------
  {
    const d = project(), dd = project("deny");
    const AH = path.join(HOOKS, "approval-hook.js");
    const hook = (dir, id, extra) => spawnSync(process.execPath, [AH], { cwd: dir, encoding: "utf8", env: { ...ENV, ...(extra || {}) },
      input: js({ session_id: "mark-s", cwd: dir, hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: id, tool_input: { command: "dev-spec approve foo requirements" } }) });
    const m = (id) => { try { return JSON.parse(fs.readFileSync(path.join(sdir("mark-s"), id + ".asked"), "utf8")); } catch { return null; } };
    const a = hook(d, "toolu_mark1"), b = hook(dd, "toolu_mark2"), c = hook(d, "toolu_mark3", { DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "0" });
    const ma = m("toolu_mark1"), mb = m("toolu_mark2"), mc = m("toolu_mark3");
    all("1.54 AFTER (ASK): the approval hook marks each ask for the after-check — the projects it judged; a refusal is never marked (the call does not run); a deadline's ask covers every project (got " +
      js({ a: a.stdout.slice(0, 80), ma, b: b.stdout.slice(0, 80), mb, c: c.stdout.slice(0, 80), mc }) + ")", {
      "an ask: marked with its project": () => /"permissionDecision":"ask"/.test(a.stdout) && !!ma && Array.isArray(ma.dirs) && ma.dirs.some((x) => path.resolve(x).toLowerCase() === path.resolve(d).toLowerCase()) && ma.all === false,
      "a deny: no marker": () => /"permissionDecision":"deny"/.test(b.stdout) && mb === null,
      "the deadline's ask: marked, every project": () => /"permissionDecision":"ask"/.test(c.stdout) && !!mc && (mc.all === true || mc.dirs.length > 0),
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
