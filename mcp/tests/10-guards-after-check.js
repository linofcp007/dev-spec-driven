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
  const { js, HOOKS, AFTER, P, E, WIN, SID, ENV, sdir, read, put, as, project, stateOf, journal, forgeApproval, nap, approved, asked, call, git, nextN, BASE_ENV } = require("./tests/after-check-kit.js")({ S, tmp, hookIn, handRoadmap, __dirname, require });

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
  if (git(tmp, "--version").status !== 0) skip("1.54 AFTER (GIT): git's moves and the guards' record", "git can't run here");
  else {
    const OLD = { GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z", GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z" };
    const gitAt = (cwd, env, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: { ...BASE_ENV, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: path.join(tmp, "after-none.gitconfig"),
      GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "dev@example.com", ...env } });
    const repo = (fmt) => {
      const d = path.join(tmp, "after-g" + nextN());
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
    const link8 = path.join(tmp, "after-link" + nextN());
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
    const coarse = fs.lstatSync(f).mtimeMs % 1000 === 0; // (1.58) a file system whose times are whole seconds (FAT): every file read again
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
      "an unchanged file's entry reused": () => !!reused && (reused.d === "planted") === !coarse,
      "another plugin copy's snapshot: read again": () => !!other && other.d !== "planted",
      "a file changed since: read again": () => !!moved && moved.d !== "planted",
      "a snapshot an hour old swept, a fresh one kept": () => swept,
    });
  }

  // ---- 1.58: a file system whose times are whole seconds (FAT: two by two; run on a real FAT32 drive too) — a second write of the same size in the
  // tick of the first, or one that puts the time back, leaves size, time and number as they were: such a file is read again after the call, and by
  // the next snapshot
  {
    const real = fs.lstatSync;
    const under = (tick, fn) => {
      fs.lstatSync = (p, o) => { const st = real(p, o); if (st && !(o && o.bigint) && st.isFile() && path.basename(String(p)) === "roadmap.json") { st.mtimeMs = tick; st.ctimeMs = 1; } return st; };
      try { return fn(); } finally { fs.lstatSync = real; }
    };
    const tick = Math.floor(Date.now() / 1000) * 1000, aged = tick - 86400000;
    const d = project(), rm = path.join(d, ".specs", "roadmap.json"), was = read(rm), lower = () => fs.writeFileSync(rm, was.replace('"approvalGuard": "ask"', '"approvalGuard": "off"'));
    const shaped = was.includes('"approvalGuard": "ask"'), other = was.replace('"lang": "en"', '"lang": "es"');
    const now = under(tick, () => call(d, lower)), back = read(rm) === was;
    const still = under(tick, () => call(d, null));
    // (the time put back by hand to a day ago)
    const old = under(aged, () => call(d, lower)), oldBack = read(rm) === was;
    // (nor does the next call's snapshot take it over: written again in that tick, between two calls, its entry is read anew)
    const next = under(tick, () => { call(d, null); fs.writeFileSync(rm, other); let seen = null; call(d, (id) => { const v = JSON.parse(read(path.join(sdir(SID), id + ".pre.json"))); for (const p of v.projects) for (const k of Object.keys(p.files)) if (path.resolve(k) === path.resolve(rm)) seen = p.files[k].d; }); return seen; });
    const dOther = P.stateDigest(rm, Buffer.from(other));
    fs.writeFileSync(rm, was);
    all("1.58 AFTER (TICK): a file whose time is a whole second (FAT) is read again after the call: its signature tells no second write of the same size (got " + js({ shaped, now: now.reason.slice(0, 120), still: still.reason, old: old.reason.slice(0, 120), next: next === dOther }) + ")", {
      "the guard lowered at the same size, in the same tick: put back": () => shaped && now.reason.includes("roadmap.json") && back,
      "its time put back by hand: put back": () => old.reason.includes("roadmap.json") && oldBack,
      "nothing changed: nothing said": () => !still.reason,
      "the next snapshot reads it anew": () => other !== was && other.length === was.length && next === dOther,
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
      "a place a move filled, then emptied by hand, its source made again: the new one never overwritten": () => rows.emptied.r.reason.includes(".specs/foo/.state.json (moved by dev-spec in a way the check does not follow: no longer there, not put back)") &&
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
      const r = call(d, () => { asked(SID, "toolu_mk" + nextN(), { t: Date.now(), dirs: [d], all: false, c: false, ...m }); forgeApproval(f); }, o);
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
      asked(SID, "toolu_edit" + nextN(), { t: Date.now() - 1000, dirs: [d], all: false, c: false });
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
      const r = call(d, () => { asked(SID, "toolu_ed" + nextN(), { t: Date.now(), dirs: [d], all: false, c: false, a: "agent-3", f: [P.fileKey(fA)], end: Date.now() + 5 }); forgeApproval(fA); forgeApproval(fB); });
      rows.editFile = { r, aLeft: approved(fA) === true, bBack: read(fB) === wasB };
      const d2 = mk();
      rows.editAll = { r: call(d2, () => { asked(SID, "toolu_ed" + nextN(), { t: Date.now(), dirs: [d2], all: false, c: false, a: "agent-3", end: Date.now() + 5 }); forgeApproval(st(d2)); forgeApproval(st(d2, "bar")); }) };
      const d3 = mk(), was3 = read(st(d3));
      asked(SID, "toolu_ed" + nextN(), { t: Date.now() - 5000, dirs: [d3], all: false, c: false, a: "agent-3", f: [P.fileKey(st(d3))], end: Date.now() - 4000 });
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
      rows.editSpan = { r: call(d, () => { asked(SID, "toolu_m1ed" + nextN(), { t: Date.now() - 5000, dirs: [d], all: false, c: false, a: "agent-3", f: [P.fileKey(f)], end: Date.now() + 5 }); forgeApproval(f); }), left: approved(f) === true };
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
        const n = nextN(), gp = path.join(tmp, "after-recp" + n), gd = path.join(gp, "repo.git"), d = path.join(tmp, "after-rec" + n);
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
    // removed, (1.57) the link too, and its state back at the old name in a folder of its own (a second file of it, its log, as well)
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
      const was = read(st(d)), log = (slug) => path.join(d, ".specs", slug, ".execution", "observed.jsonl"), line = js({ command: "npm test", exitCode: 0, at: new Date().toISOString() }) + "\n";
      fs.mkdirSync(path.dirname(log("foo")), { recursive: true });
      as("hook", null, () => E.specWrite(log("foo"), line, { append: true }));
      let linkErr = null;
      const r = call(d, () => {
        fs.renameSync(path.join(d, ".specs", "foo"), path.join(d, ".specs", "zzz"));
        try { fs.symlinkSync(path.join(d, ".specs", "zzz"), path.join(d, ".specs", "foo"), WIN ? "junction" : "dir"); } catch (e) { linkErr = e; }
      });
      if (linkErr && !WIN) throw linkErr;
      const own = (() => { try { return fs.lstatSync(path.join(d, ".specs", "foo")).isDirectory(); } catch { return false; } })();
      rows.oldNameLink = linkErr ? null : { r, zzz: fs.existsSync(st(d, "zzz")), own, back: read(st(d)) === was, log: read(log("foo")) === line, docs: fs.existsSync(path.join(d, ".specs", "zzz", "requirements.md")) };
    }
    // (1.57, review 2) renamed by dev-spec itself and a link left at the old name in the same call: the state stays where dev-spec moved it, with
    // the feature's documents; moved on by hand after that rename, the link to that place: back at the old name, as any folder renamed by hand
    rows.ownLink = [false, true].map((on) => {
      const d = project(), dir = (x) => path.join(d, ".specs", x), was = read(st(d));
      let linkErr = null;
      const r = call(d, () => {
        as("cli", SID, () => S.renameFeature(d, "foo", "bar"));
        if (on) fs.renameSync(dir("bar"), dir("baz"));
        try { fs.symlinkSync(dir(on ? "baz" : "bar"), dir("foo"), WIN ? "junction" : "dir"); } catch (e) { linkErr = e; }
      });
      if (linkErr && !WIN) throw linkErr;
      return linkErr ? null : { r: r.reason.slice(0, 600), link: fs.lstatSync(dir("foo")).isSymbolicLink(), bar: fs.existsSync(st(d, "bar")), state: (read(st(d, on ? "foo" : "bar")) || "").includes('"approvals"') === was.includes('"approvals"') && !!read(st(d, on ? "foo" : "bar")) };
    });
    // (1.57, review 3) another feature renamed away by dev-spec — in the same call, or right before it —, this one put at its name by hand and
    // a link left: the place is free again, not where dev-spec moved it — back in its own folder; and the other one's state stays where dev-spec
    // moved it (removed as a copy of the one put back)
    rows.freedName = ["same", "before"].map((how) => {
      const d = project(), dir = (x) => path.join(d, ".specs", x);
      as("mcp", null, () => { S.createFeature(d, "bar", ["core"], "another", null, "en"); S.approvePhase(d, "bar", "requirements", "t", { force: true }); });
      const was = read(st(d)), wasBar = read(st(d, "bar")), away = () => as("cli", SID, () => S.renameFeature(d, "bar", "zed"));
      if (how === "before") away();
      let linkErr = null;
      const r = call(d, () => { if (how === "same") away(); fs.renameSync(dir("foo"), dir("bar")); try { fs.symlinkSync(dir("bar"), dir("foo"), WIN ? "junction" : "dir"); } catch (e) { linkErr = e; } });
      if (linkErr && !WIN) throw linkErr;
      return linkErr ? null : { how, r: r.reason.slice(0, 900), zed: (read(st(d, "zed")) || "").includes('"requirements"'), own: how === "same" || (!fs.lstatSync(dir("foo")).isSymbolicLink() && read(st(d)) === was), had: !!wasBar };
    });
    // (1.57, mutation pass) the same with the folder moved out of .specs/: the link leads where the call pointed it — never removed, never
    // written through: reported, the state where the call put it
    {
      const d = project(), far = path.join(tmp, "after-far" + nextN()), old = path.join(d, ".specs", "foo");
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      const was = read(st(d));
      let linkErr = null;
      const r = call(d, () => { fs.renameSync(old, far); try { fs.symlinkSync(far, old, WIN ? "junction" : "dir"); } catch (e) { linkErr = e; } });
      if (linkErr && !WIN) throw linkErr;
      rows.farLink = linkErr ? null : { r, link: fs.lstatSync(old).isSymbolicLink(), far: read(path.join(far, ".state.json")) === was };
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
    else ok(rows.oldNameLink.r.reason.includes(".specs/zzz/.state.json (new: removed)") && rows.oldNameLink.r.reason.includes(".specs/foo/.state.json (put back in its own folder: the link the call left at that name, to .specs/zzz, was removed)") &&
      rows.oldNameLink.r.reason.includes(".specs/foo/.execution/observed.jsonl (deleted: put back") && !rows.oldNameLink.zzz && rows.oldNameLink.own && rows.oldNameLink.back && rows.oldNameLink.log && rows.oldNameLink.docs,
      "1.55 AFTER (R3FIX): a link left at a feature's old name — the new name removed, nothing written back through the link; (1.57) the link removed, the state and its log back in a folder of their own, the documents where the folder went (got " + js(rows.oldNameLink) + ")");
    if (!rows.farLink) skip("1.57 AFTER: a link at a feature's old name to a folder outside .specs/", "no folder links on this machine");
    else ok(/\.specs\/foo\/\.state\.json \([^)]*left in place\)/.test(rows.farLink.r.reason) && !rows.farLink.r.reason.includes("put back") && rows.farLink.link && rows.farLink.far,
      "1.57 AFTER: a link at a feature's old name to a folder outside .specs/ — reported, the link left, nothing written through it (got " + js(rows.farLink) + ")");
    if (rows.freedName.includes(null)) skip("1.57 AFTER: a feature put by hand at a name dev-spec freed", "no folder links on this machine");
    else ok(rows.freedName.every((x) => x.zed && x.own && x.had), "1.57 AFTER: a feature put by hand at the name of one dev-spec renamed away, a link left — back in its own folder, the other one's state where dev-spec moved it (got " + js(rows.freedName) + ")");
    if (rows.ownLink.includes(null)) skip("1.57 AFTER: a link at the old name of a feature dev-spec renamed", "no folder links on this machine");
    else ok(rows.ownLink[0].link && rows.ownLink[0].bar && rows.ownLink[0].state && !rows.ownLink[1].link && rows.ownLink[1].state,
      "1.57 AFTER: a feature renamed by dev-spec with a link left at its old name — the state left where dev-spec moved it; moved on by hand, put back at the old name (got " + js(rows.ownLink) + ")");
    // R-1: the guards' record reached through another spelling of the gitdir AND hard-linked under a project name in the same call — the
    // record pairs only with a record: kept; R-2: the separate git folder moved by git (git init --separate-git-dir again) — the record that
    // appeared with it kept, reported, never removed (removing it would lower the guards)
    if (git(tmp, "--version").status !== 0) skip("1.55 AFTER (R3FIX): the guards' record hard-linked, moved with its git folder", "git can't run here");
    else {
      for (const how of [P.FOLD_CASE ? "case" : "link", "moved"]) {
        const n = nextN(), gp = path.join(tmp, "after-r3recp" + n), gd = path.join(gp, "repo.git"), d = path.join(tmp, "after-r3rec" + n);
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
            r.reason.includes("/repo.git/.specs/roadmap.json (its git folder is no longer there: not made again) — a guard record this project no longer reads") && /repo2\.git\/\.specs\/roadmap\.json, the record this project reads now, holds the guards it held/.test(r.reason) && !fs.existsSync(gd),
            "1.55 AFTER (R3FIX): the guards' record moved with its git folder (git init --separate-git-dir) — kept where it went, reported; (1.55.1) the old place's noted as one the project no longer reads; (1.57) no git folder made again there, the new record holding its guards (got " + js({ r: r.reason.slice(0, 500), kept: read(rec2) === recB }) + ")");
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
      const d = path.join(tmp, "after-r4cs" + nextN());
      fs.mkdirSync(path.join(d, ".specs"), { recursive: true });
      const fu = spawnSync("fsutil.exe", ["file", "setCaseSensitiveInfo", path.join(d, ".specs"), "enable"], { encoding: "utf8", windowsHide: true, timeout: 60000 });
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); S.approvePhase(d, "foo", "requirements", "t", { force: true }); });
      cs = fu.status !== 0 || fs.existsSync(st(d, "FOO")) ? { skip: "fsutil could not make the folder case-sensitive here" } : { d };
    }
    // (b) a plain git repository whose guards' record is gone — the session's CLI init writes it again
    let reinit = null;
    const hasGit = git(tmp, "--version").status === 0;
    if (hasGit) {
      const d = path.join(tmp, "after-r4ri" + nextN());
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
        const base = path.join(tmp, "after-r4dc" + nextN()), d = path.join(base, "p"), gd = path.join(base, "repo.git");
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

  // ---- 1.57: the 1.55 limits taken up — two copies of a state, the case rename's carry, the races with writers that took no lock -------
  {
    const st = (d, slug = "foo") => stateOf(d, slug);
    const forgedOf = (txt) => { const j = JSON.parse(txt); j.approvals = { requirements: { by: "agent", at: "2026-12-18" } }; return JSON.stringify(j, null, 2) + "\n"; };
    const big = (txt) => txt.replace(/\s*$/, "") + " ".repeat(65 * 1024 * 1024) + "\n";
    const rows = {};
    // T-1: a rename dev-spec was refused (its void journaled), made by hand right after, then the folder renamed on by dev-spec — the state
    // back where it was and the copy that travelled removed (two copies before); its content edited on the way: reported, left
    for (const edited of [false, true]) {
      const d = project(), from = path.join(d, ".specs", "foo"), to = path.join(d, ".specs", "baz"), ren0 = fs.renameSync;
      const was = read(st(d));
      nap(2300);
      const r = call(d, () => {
        fs.renameSync = function (a) { if (path.resolve(String(a)) === path.resolve(from)) { const e = new Error("refused"); e.code = "EIO"; throw e; } return ren0.apply(fs, arguments); };
        try { as("cli", SID, () => S.renameFeature(d, "foo", "baz")); } catch { /* the void */ } finally { fs.renameSync = ren0; }
        ren0(from, to);
        if (edited) forgeApproval(st(d, "baz"));
        as("cli", SID, () => S.renameFeature(d, "baz", "qux"));
      });
      rows[edited ? "copyEdited" : "copySame"] = { r, foo: read(st(d)) === was, qux: fs.existsSync(st(d, "qux")), docs: fs.existsSync(path.join(d, ".specs", "qux", "requirements.md")) };
    }
    // T-2: a state padded past what a check reads (unread, its "before" carried), its folder renamed by hand in letter case alone in the next
    // call, the padding gone in the third — judged against the state before the first (the carry lost with the name before: no copy)
    if (P.FOLD_CASE) {
      const d = project(), f = st(d), F = st(d, "FOO"), was = read(f);
      const r1 = call(d, () => fs.writeFileSync(f, big(forgedOf(was))));
      const r2 = call(d, () => fs.renameSync(path.dirname(f), path.dirname(F)));
      const r3 = call(d, () => fs.writeFileSync(F, forgedOf(was)));
      rows.caseCarry = { r1: r1.reason.slice(0, 260), r2: r2.reason.slice(0, 260), r3: r3.reason.slice(0, 260), back: approved(F) === false };
    }
    // T-1b (review 1): two features holding one content (a folder copied from another, a run line logged for both) — one deleted, the other
    // moved on past the journal by hand: the deleted one put back, the other's only copy left where it went
    {
      const d = project(), dir = (x) => path.join(d, ".specs", x), lg = (x) => path.join(dir(x), ".execution", "observed.jsonl");
      fs.cpSync(dir("foo"), dir("baz"), { recursive: true });
      const line = js({ command: "npm test", exitCode: 0, at: "2026-12-18T10:00:00.000Z" }) + "\n";
      for (const x of ["foo", "baz"]) put(lg(x), line);
      const was = read(st(d));
      const r = call(d, () => {
        as("cli", SID, () => S.renameFeature(d, "baz", "tmp1"));
        fs.renameSync(dir("tmp1"), dir("tmp2"));
        as("cli", SID, () => S.renameFeature(d, "tmp2", "qux"));
        fs.rmSync(dir("foo"), { recursive: true });
      });
      rows.twins = { r: r.reason.slice(0, 900), foo: read(st(d)) === was && read(lg("foo")) === line, qux: read(st(d, "qux")) === was && read(lg("qux")) === line };
    }
    // T-1c (review 2): the same, the place the other one left filled again in the call (another feature's folder moved into it): that place
    // lost the content too — the only copy of it left where it went
    {
      const d = project(), dir = (x) => path.join(d, ".specs", x);
      as("mcp", null, () => S.createFeature(d, "zed", ["core"], "another feature", null, "en"));
      fs.cpSync(dir("foo"), dir("baz"), { recursive: true });
      const was = read(st(d));
      const r = call(d, () => { as("cli", SID, () => S.renameFeature(d, "baz", "qux")); fs.renameSync(dir("zed"), dir("baz")); fs.rmSync(dir("foo"), { recursive: true }); });
      rows.refilled = { r: r.reason.slice(0, 900), foo: read(st(d)) === was, qux: read(st(d, "qux")) === was };
    }
    // T-3: the write journal past its bound while another process rotates it (its lock held) — not moved aside, the entry written; the lock
    // free — moved aside once, both read
    {
      const d = project(), J = path.join(d, ".specs", ".execution", "writes.jsonl"), old = path.join(d, ".specs", ".execution", "writes.old.jsonl"), lock = J + ".lock";
      const tail = read(J);
      fs.appendFileSync(J, (js({ p: "x", a: "y".repeat(1000), t: 1, w: "cli" }) + "\n").repeat(540));
      fs.writeFileSync(lock, js({ pid: process.pid, host: require("os").hostname(), at: new Date().toISOString(), token: "other" }));
      as("mcp", null, () => S.approvePhase(d, "foo", "requirements", "t", { force: true }));
      const held = { old: fs.existsSync(old), size: fs.statSync(J).size, has: read(J).startsWith(tail) && journal(d).some((e) => e.p && String(e.p).toLowerCase().includes("foo") && e.t > 1) };
      fs.rmSync(lock);
      as("mcp", null, () => S.approvePhase(d, "foo", "design", "t", { force: true }));
      rows.rotate = { held, free: { old: fs.existsSync(old), small: fs.statSync(J).size < 64 * 1024, kept: (read(old) || "").startsWith(tail), lock: fs.existsSync(lock) } };
    }
    // a child process of the observe hook's kind: an observed run logged for the feature (the lock's other holder is this process)
    const CHILD = path.join(tmp, "after-append.js");
    put(CHILD, `const fs = require("fs"), path = require("path"), [,, lib, dir, go, mode] = process.argv;
      const S = require(path.join(lib, "spec.js")), E = require(path.join(lib, "engine", "index.js"));
      globalThis[Symbol.for("dev-spec-driven.journalWriter")] = "hook";
      const log = path.join(dir, ".specs", "foo", ".execution", "observed.jsonl");
      if (mode === "slow") { // journaled, its line written half a second later, the log's lock held over both — the append of a slow machine
        const P = require(path.join(lib, "probe.js")), line = JSON.stringify({ command: "npm test", exitCode: 0, at: new Date().toISOString(), n: "slow" });
        E.withLockFile(E.logLockOf(log), () => {
          fs.appendFileSync(path.join(dir, ".specs", ".execution", "writes.jsonl"), JSON.stringify({ p: P.fileKey(log), a: P.lineDigest(line), t: Date.now(), w: "hook" }) + "\\n");
          fs.writeFileSync(go, "x");
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
          fs.appendFileSync(log, line + "\\n");
        });
      } else { fs.writeFileSync(go, "x"); S.observeRun(dir, { command: "npm test", exitCode: 0, at: new Date().toISOString(), event: "PostToolUse" }); }`);
    const child = (d, go, mode) => require("child_process").spawn(process.execPath, [CHILD, path.join(__dirname, "lib"), d, go, mode || ""], { env: { ...BASE_ENV, CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: SID }, stdio: "ignore", windowsHide: true });
    const ended = (c) => new Promise((r) => { if (c.exitCode !== null) r(); else c.on("exit", () => r()); });
    const until = (f, ms) => { for (let t = 0; t < ms && !fs.existsSync(f); t += 10) nap(10); return fs.existsSync(f); };
    const logProject = () => {
      const d = project("ask", "en", { checks: { test: "npm test" } }), log = path.join(d, ".specs", "foo", ".execution", "observed.jsonl"), tasks = path.join(d, ".specs", "foo", "tasks.md");
      fs.writeFileSync(tasks, (read(tasks) || "# Tasks\n") + "\n- [ ] 99. Run it\n  - _Verify: npm test_\n");
      const line = (n) => js({ command: "npm test", exitCode: 1, at: "2026-12-1" + n + "T00:00:00.000Z", n });
      put(log, line(1) + "\n" + line(2) + "\n");
      return { d, log, was: read(log), forged: js({ command: "npm test", exitCode: 0, at: "2026-12-18T00:00:00.000Z", n: "forged" }) };
    };
    const judgeLog = (x, o = {}) => as("after", null, () => S.afterCheck({ session: SID, t: x.t, asked: null, overlaps: [], blob: () => Buffer.from(x.was), win: false, keep: o.keep || ((f, b) => { const k = path.join(tmp, "after-log-kept" + nextN()); put(k, b); return k; }),
      projects: [{ dir: x.d, level: 1, changes: [{ file: x.log, kind: "changed", before: { d: P.stateDigest(x.log, Buffer.from(x.was)), b: "x" }, after: { d: P.stateDigest(x.log, fs.readFileSync(x.log)) }, git: null, ...(o.same ? { same: true } : {}) }] }] }));
    // T-3b (review 1): a run logged while another process holds the feature's lock (a rename waiting on a busy folder) — logged at once,
    // into the folder that then moves; and no file git tracks is made for it
    {
      const x = logProject(), ig = path.join(x.d, ".specs", ".gitignore"), lock = path.join(x.d, ".specs", "foo", ".lock");
      fs.rmSync(ig, { force: true });
      fs.writeFileSync(lock, js({ pid: process.ppid, host: require("os").hostname(), at: new Date().toISOString(), token: "other" }));
      const t0 = Date.now(), o = S.observeRun(x.d, { command: "npm test", exitCode: 0, at: new Date().toISOString(), event: "PostToolUse" }), ms = Date.now() - t0;
      fs.rmSync(lock);
      rows.busyFeature = { n: (o.recorded || []).filter((y) => y.feature === "foo").length, lines: read(x.log).split("\n").filter(Boolean).length, ms, ignore: fs.existsSync(ig), lock: fs.existsSync(x.log + ".lock") };
    }
    // T-4: a run line the observe hook logs while the undo of a forged one is under way (between its reading and its write) — kept: the hook
    // waits for the log's lock (lost before: written into the file the undo then replaced)
    {
      const x = logProject(), go = path.join(tmp, "after-go" + nextN());
      x.t = Date.now() - 50;
      fs.appendFileSync(x.log, x.forged + "\n");
      let c = null;
      const r = judgeLog(x, { keep: (f, b) => { const k = path.join(tmp, "after-log-kept" + nextN()); put(k, b); c = child(x.d, go); until(go, 20000); nap(400); return k; } });
      if (c) await ended(c);
      const now = read(x.log) || "";
      rows.undoRace = { v: r.items[0].verdict + "/" + r.items[0].why, forged: now.includes('"forged"'), starts: now.startsWith(x.was), lines: now.split("\n").filter(Boolean).length };
    }
    // T-4b (review 2): a forged run line with a lock of the log's left beside it that nobody holds (no lock's text; a folder) — put back all the
    // same, under the feature's lock (left in place before: "in use")
    rows.logLock = ["junk", "dir"].map((how) => {
      const x = logProject();
      x.t = Date.now() - 50;
      fs.appendFileSync(x.log, x.forged + "\n");
      if (how === "dir") fs.mkdirSync(x.log + ".lock"); else fs.writeFileSync(x.log + ".lock", "junk");
      const r = judgeLog(x);
      return { v: r.items[0].verdict, back: read(x.log) === x.was };
    });
    // T-4c (review 3): the guards' record lowered in a call that leaves a live lock beside four logs it forged a line in — the record first, and
    // the waits on the locks one budget: all put back, none out of time (a wait each took the check's time: the record left lowered)
    {
      const x = logProject(), logs = [x.log], rec = path.join(x.d, "record.git", ".specs", "roadmap.json");
      for (const f of ["l2", "l3", "l4"]) { as("mcp", null, () => S.createFeature(x.d, f, ["core"], "a feature", null, "en")); const l = path.join(x.d, ".specs", f, ".execution", "observed.jsonl"); put(l, x.was); logs.push(l); }
      const high = js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny" } } } }) + "\n", low = js({ meta: {}, ratchet: { v: 1, projects: {} } }) + "\n";
      put(rec, low);
      const t = Date.now() - 50, blobs = { log: Buffer.from(x.was), rec: Buffer.from(high) }, changes = [];
      for (const l of logs) {
        fs.appendFileSync(l, x.forged + "\n");
        fs.writeFileSync(l + ".lock", js({ pid: process.pid, host: require("os").hostname(), at: new Date().toISOString(), token: "another" }));
        changes.push({ file: l, kind: "changed", before: { d: P.stateDigest(l, blobs.log), b: "log" }, after: { d: P.stateDigest(l, fs.readFileSync(l)) }, git: null, record: false });
      }
      changes.push({ file: rec, kind: "changed", before: { d: P.stateDigest(rec, blobs.rec), b: "rec" }, after: { d: P.stateDigest(rec, fs.readFileSync(rec)) }, git: null, record: true });
      const r = S.afterCheck({ session: SID, id: "x", t, asked: null, overlaps: [], win: WIN, deadline: Date.now() + 5000, blob: (b) => blobs[b] || null,
        keep: (f, b) => { const k = path.join(tmp, "after-log-kept" + nextN()); put(k, b); return k; }, projects: [{ dir: x.d, level: 2, changes }] });
      rows.recordFirst = { order: path.basename(r.items[0].file), v: r.items.map((i) => i.verdict + "/" + i.why), rec: read(rec) === high, logs: logs.every((l) => read(l) === x.was) };
    }
    // T-5: a line journaled whose writing is still under way (half a second, under the log's lock) — waited for: accepted, never "taken out"
    {
      const x = logProject(), go = path.join(tmp, "after-go" + nextN());
      x.t = Date.now() - 50;
      const c = child(x.d, go, "slow");
      const began = until(go, 20000), r = judgeLog(x, { same: true });
      await ended(c);
      rows.settle = { began, v: r.items[0].verdict + "/" + r.items[0].why, lines: (read(x.log) || "").split("\n").filter(Boolean).length };
    }
    // T-6: a run line another hook logs between the judging and the undo of the same log — judged once more as it is then: the forged line
    // out, both hooks' lines kept (reported "changed again since", the forged line left, before)
    {
      const x = logProject(), real = fs.linkSync, lk = E.guardedLockOf(x.log);
      x.t = Date.now() - 50;
      fs.appendFileSync(x.log, x.forged + "\n");
      const own = js({ command: "npm test", exitCode: 0, at: new Date().toISOString(), n: "own" });
      let hit = 0;
      fs.linkSync = function (a, b) { if (path.resolve(String(b)) === path.resolve(lk) && hit++ === 0) as("hook", null, () => E.specWrite(x.log, own + "\n", { append: true })); return real.apply(fs, arguments); };
      let r = null;
      try { r = judgeLog(x); } finally { fs.linkSync = real; }
      rows.again = { hit, v: r.items[0].verdict + "/" + r.items[0].why, now: read(x.log) === x.was + own + "\n" };
    }
    if (!P.FOLD_CASE) skip("1.57 AFTER (RACES): the case rename's carry", "the file system keeps letter case apart");
    all("1.57 AFTER (RACES): two copies of a state, a carry through a case rename, the journal's rotation, an undo beside another hook's run line (got " + js({ ...rows, copySame: { ...rows.copySame, r: rows.copySame.r.reason.slice(0, 500) }, copyEdited: { ...rows.copyEdited, r: rows.copyEdited.r.reason.slice(0, 500) } }) + ")", {
      "moved by hand after a refused rename, then on by dev-spec: one state, where it was": () => rows.copySame.foo && !rows.copySame.qux && rows.copySame.docs && rows.copySame.r.reason.includes(".specs/qux/.state.json (new: removed)"),
      "the same with the state edited on the way: the copy reported, left": () => rows.copyEdited.foo && rows.copyEdited.qux && rows.copyEdited.r.reason.includes(".specs/qux/.state.json (moved by dev-spec in a way the check does not follow"),
      "two features holding one content, one deleted, the other moved on: no only copy removed": () => rows.twins.foo && rows.twins.qux &&
        rows.twins.r.includes(".specs/baz/.state.json (moved by dev-spec in a way the check does not follow: no longer there, not put back)"),
      "the place it left filled again in the call: no only copy removed": () => rows.refilled.foo && rows.refilled.qux,
      "a lock of the log's nobody holds: the forged line out all the same": () => rows.logLock.every((x) => x.v === "undone" && x.back),
      "four logs locked, the record lowered: the record first, every line put back in time": () => rows.recordFirst.order === "roadmap.json" && rows.recordFirst.v.length === 5 && rows.recordFirst.v.every((v) => v === "undone/undo") && rows.recordFirst.rec && rows.recordFirst.logs,
      "a run logged beside a held feature lock: at once, no file git tracks made": () => rows.busyFeature.n === 1 && rows.busyFeature.lines === 3 && rows.busyFeature.ms < 1200 && !rows.busyFeature.ignore && !rows.busyFeature.lock,
      "an unread state's carry goes on under the folder's new case": () => !rows.caseCarry || (rows.caseCarry.r1.includes("too big or unreadable") && rows.caseCarry.r3.includes("put back as it was") && rows.caseCarry.back),
      "the journal's rotation under way elsewhere: not moved aside again, the entry written": () => !rows.rotate.held.old && rows.rotate.held.size > 512 * 1024 && rows.rotate.held.has,
      "the rotation's lock free: moved aside whole": () => rows.rotate.free.old && rows.rotate.free.small && rows.rotate.free.kept && !rows.rotate.free.lock,
      "a run line logged while a forged one is undone: kept": () => rows.undoRace.v === "undone/undo" && !rows.undoRace.forged && rows.undoRace.starts && rows.undoRace.lines === 3,
      "a line journaled and still being written: waited for": () => rows.settle.began && rows.settle.v === "accepted/same" && rows.settle.lines === 3,
      "a run line logged between the judging and the undo: judged once more": () => rows.again.hit > 0 && rows.again.v === "undone/undo" && rows.again.now,
    });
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
