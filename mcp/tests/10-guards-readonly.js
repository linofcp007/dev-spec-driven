"use strict";
// Guards and hooks — 1.45: the read-only review (hooks/readonly-hook.js) — a reviewer / verifier that changed the repository is VOID, proven by git's fingerprint at its start and stop; the controller's notes (PostToolUse, the prompt's catch-up); the fail mode.
// In-process (the hook's exported decide / onPrompt) on throwaway repositories with an isolated git config, the OS temp folder of
// each call pointed into this file's tmp (the record lives there). The process counts (git spawns, modules, the argv) are in
// 10-guards-hooks-cost.js; the role property beside the observe matcher's in 09-evidence-agents.js.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = async ({ ok, skip, all, fsCalls, S, tmp, __dirname, require }) => {
  const js = JSON.stringify;
  const HOOKS = path.join(__dirname, "..", "hooks");
  const RO = require(path.join(HOOKS, "readonly-hook.js"));
  const WIN = process.platform === "win32";
  // the record's base: one per user on POSIX (its name carries the uid — a shared /tmp), the fixed name in Windows' per-user temp folder
  const baseName = (uid) => (WIN && uid === undefined ? "dev-spec-readonly" : "dev-spec-readonly-" + (uid === undefined ? process.getuid() : uid));
  const OSTMP = path.join(tmp, "ro-ostmp"), HOME = path.join(tmp, "ro-home"), BASE = path.join(OSTMP, baseName());
  fs.mkdirSync(OSTMP, { recursive: true });
  fs.mkdirSync(HOME, { recursive: true });
  const CFG = path.join(HOME, "none.gitconfig");
  fs.writeFileSync(CFG, "");
  const PATH_KEY = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") || "PATH";
  // the whole environment of each call: no inherited GIT_*, git's global / system config isolated, the OS temp folder in tmp
  const ENV = (() => {
    const e = {};
    for (const [k, v] of Object.entries(process.env)) if (!/^GIT_/i.test(k) && k !== "CLAUDE_PROJECT_DIR" && k !== "SPEC_PROJECT_DIR") e[k] = v;
    return { ...e, GIT_CONFIG_GLOBAL: CFG, GIT_CONFIG_NOSYSTEM: "1", HOME, USERPROFILE: HOME, XDG_CONFIG_HOME: HOME, GIT_TERMINAL_PROMPT: "0",
      TEMP: OSTMP, TMP: OSTMP, TMPDIR: OSTMP, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "dev@example.com" };
  })();
  // the call's environment applied for it and restored (as the harness's hookIn), so os.tmpdir() and git see the test's
  const inCtx = (env, fn) => {
    const before = { ...process.env };
    const apply = (to) => {
      for (const k of Object.keys(process.env)) if (!Object.prototype.hasOwnProperty.call(to, k)) delete process.env[k];
      for (const [k, v] of Object.entries(to)) if (process.env[k] !== v) process.env[k] = v;
    };
    apply(env);
    try { return fn(); } finally { apply(before); }
  };
  const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: ENV });
  if (git(tmp, "--version").status !== 0) { skip("1.45 RO: the read-only review's rows", "git can't run here"); return; }

  // the template repository: a dev-spec project committed with its .specs/, two files, an ignored folder — each row copies it
  const TEMPLATE = path.join(tmp, "ro-template");
  fs.mkdirSync(TEMPLATE, { recursive: true });
  git(TEMPLATE, "init", "-q");
  git(TEMPLATE, "symbolic-ref", "HEAD", "refs/heads/main");
  S.initProject(TEMPLATE, ["core"], "en");
  fs.writeFileSync(path.join(TEMPLATE, "a.js"), "a\n");
  fs.writeFileSync(path.join(TEMPLATE, "b.js"), "b\n");
  fs.writeFileSync(path.join(TEMPLATE, ".gitignore"), "ignored/\nnode_modules/\n");
  git(TEMPLATE, "add", "-A");
  git(TEMPLATE, "commit", "-qm", "init");
  const HEAD7 = git(TEMPLATE, "rev-parse", "--short=7", "HEAD").stdout.trim();
  let n = 0;
  const fresh = (name) => { const d = path.join(tmp, "ro-" + name + "-" + (++n)); fs.cpSync(TEMPLATE, d, { recursive: true }); return d; };
  const put = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  const AGENT = "dev-spec-driven:spec-reviewer";
  const pl = (ev, sid, id, cwd, extra) => js({ session_id: sid, cwd, hook_event_name: ev, agent_id: id, agent_type: AGENT, ...(extra || {}) });
  const decideIn = (raw, opts, env) => inCtx(env || ENV, () => { try { return RO.decide(raw, opts); } catch (e) { return { threw: String(e && e.message) }; } });
  // (1.52) the start's time budget is the clock's: with the machine loaded git alone outlived it, the review read UNCHECKED — as documented —
  // and its row failed. Such a start is made again, over the record it found, unless the row brings a clock or a git of its own.
  const start = (sid, id, cwd, opts, env, extra) => {
    const f = path.join(sessionDir(sid), id + ".json"), old = fs.existsSync(f) ? fs.readFileSync(f) : null;
    for (let tries = 1; ; tries++) {
      const r = decideIn(pl("SubagentStart", sid, id, cwd, extra), opts, env), rec = opts || env ? null : recordOf(sid, id);
      if (tries > 2 || !rec || rec.state !== "unchecked" || !rec.why || rec.why[0] !== "slow") return r;
      if (old) fs.writeFileSync(f, old); else fs.unlinkSync(f);
    }
  };
  const stop = (sid, id, cwd, again, opts, env, extra) => decideIn(pl("SubagentStop", sid, id, cwd, { stop_hook_active: again === true, ...(extra || {}) }), opts, env);
  const post = (sid, id, status, extra) => decideIn(js({ session_id: sid, hook_event_name: "PostToolUse", tool_name: "Agent", tool_input: { subagent_type: "spec-reviewer" },
    tool_response: { status: status || "completed", agentId: id, agentType: AGENT }, ...(extra || {}) }));
  const prompt = (sid, text) => inCtx(ENV, () => { try { return RO.onPrompt({ session_id: sid, hook_event_name: "UserPromptSubmit", prompt: text }); } catch (e) { return { threw: String(e && e.message) }; } });
  const noteOf = (r) => (r && r.hookSpecificOutput && r.hookSpecificOutput.additionalContext) || (r && r.additionalContext) || "";
  const sessionDir = (sid) => path.join(BASE, require("crypto").createHash("sha1").update(sid).digest("hex").slice(0, 16));
  const recordOf = (sid, id) => { try { return JSON.parse(fs.readFileSync(path.join(sessionDir(sid), id + ".json"), "utf8")); } catch { return null; } };
  const fpOf = (sid, id) => { try { return JSON.parse(fs.readFileSync(path.join(sessionDir(sid), id + ".fp.json"), "utf8")); } catch { return null; } };
  const counting = () => { const G = require("../cli/git.js"); const calls = []; return { calls, gitRun: (args, o) => { calls.push(args[0]); return G.gitRun(args, o); } }; };
  // one review: setup before its start, change during it, then its stop and the controller's note (PostToolUse)
  const review = (name, change, o = {}) => {
    const r = o.repo || fresh(name);
    if (o.setup) o.setup(r);
    const sid = "ro-" + name, id = "ag-" + name;
    const s = start(sid, id, o.cwd || r);
    const taken = recordOf(sid, id), takenFp = fpOf(sid, id); // what its start wrote (non-vacuity: a silent hook writes none)
    if (change) change(r);
    const t = stop(sid, id, o.stopCwd || o.cwd || r);
    const note = noteOf(post(sid, id));
    return { repo: r, start: s, taken, takenFp, stop: t, block: !!t && t.decision === "block", reason: (t && t.reason) || "", user: (t && t.systemMessage) || "", note };
  };

  // R4 — every shape git sees voids the review, naming what changed (the change kind of each in its words)
  const shapes = {
    a: review("a", (r) => put(path.join(r, "a.js"), "edited\n")),
    b: review("b", (r) => put(path.join(r, "b.js"), "b again\n"), { setup: (r) => put(path.join(r, "b.js"), "b dirty\n") }),
    c: review("c", (r) => put(path.join(r, "new.txt"), "n")),
    c2: review("c2", (r) => put(path.join(r, "junk", "two.txt"), "2"), { setup: (r) => put(path.join(r, "junk", "one.txt"), "1") }),
    d: review("d", (r) => fs.unlinkSync(path.join(r, "u.txt")), { setup: (r) => put(path.join(r, "u.txt"), "u") }),
    e: review("e", (r) => git(r, "add", "a.js"), { setup: (r) => put(path.join(r, "a.js"), "staged\n") }),
    f: review("f", (r) => { put(path.join(r, "a.js"), "c\n"); git(r, "commit", "-qam", "x"); }),
    g: review("g", (r) => git(r, "switch", "-q", "-c", "other")),
    h: review("h", (r) => git(r, "reset", "-q", "a.js"), { setup: (r) => { put(path.join(r, "a.js"), "s\n"); git(r, "add", "a.js"); } }),
    i: review("i", (r) => fs.unlinkSync(path.join(r, "a.js"))),
    j: review("j", (r) => git(r, "checkout", "--", "a.js"), { setup: (r) => put(path.join(r, "a.js"), "dirty\n") }),
    k: review("k", (r) => git(r, "mv", "a.js", "moved.js")),
    // k2: a staged rename whose ORIGIN changes, the two origins of one content — only the line's origin path differs
    k2: review("k2", (r) => { git(r, "mv", "same.js", "x.js"); git(r, "mv", "y.js", "same.js"); },
      { setup: (r) => { put(path.join(r, "x.js"), "twin\n"); put(path.join(r, "y.js"), "twin\n"); git(r, "add", "-A"); git(r, "commit", "-qm", "twins"); git(r, "mv", "x.js", "same.js"); } }),
    l: review("l", (r) => git(r, "stash", "-q"), { setup: (r) => put(path.join(r, "a.js"), "dirty\n") }),
    m: review("m", (r) => fs.appendFileSync(path.join(r, ".specs", "roadmap.json"), "\n")),
    v: review("v", (r) => put(path.join(r, "a.js"), "a\r\n")),
  };
  const said = (x, word) => x.block && x.reason.includes(word) && x.note.includes(word);
  all("1.45 RO (R4): a change git sees during a review voids it — the stop sends the reviewer back once (VOID, the two-line reply asked) and tells the user; the controller's note names the change and the start's HEAD (got " +
    js(Object.fromEntries(Object.entries(shapes).map(([k, x]) => [k, [x.block, x.reason.slice(70, 150)]]))) + ")", {
    "a. a clean file edited": () => said(shapes.a, "a.js (changed)") && shapes.a.reason.includes("`VOID — the repository changed during this review:") && shapes.a.reason.includes("`Cause:"),
    "a. the user told (systemMessage)": () => shapes.a.user.includes("a.js (changed)") && shapes.a.user.includes("void"),
    "a. the note names the start's HEAD": () => shapes.a.note.includes("HEAD " + HEAD7) && /is VOID/.test(shapes.a.note),
    "b. an already-dirty file edited again": () => said(shapes.b, "b.js (changed again"),
    "c. a new untracked file": () => said(shapes.c, "new.txt (new, untracked)"),
    "c2. a new file in an already-untracked folder (-uall)": () => said(shapes.c2, "junk/two.txt (new, untracked)") && !shapes.c2.reason.includes("junk/one.txt"),
    "d. an untracked file removed": () => said(shapes.d, "u.txt (untracked file gone)"),
    "e. git add": () => said(shapes.e, "a.js (changed)"),
    "f. a commit": () => said(shapes.f, "HEAD " + HEAD7 + " →"),
    "g. a branch switch at the same commit": () => said(shapes.g, "branch main → other"),
    "h. an unstage": () => said(shapes.h, "a.js (changed)"),
    "i. a tracked file deleted": () => said(shapes.i, "a.js (changed)"),
    "j. a dirty file reverted": () => said(shapes.j, "a.js (now as in HEAD)"),
    "k. git mv": () => said(shapes.k, "moved.js (changed)"),
    "k2. a rename's origin": () => said(shapes.k2, "same.js (changed)"),
    "l. git stash": () => said(shapes.l, "a.js (now as in HEAD)"),
    "m. a tracked .specs/ file (.specs/ is never excluded)": () => said(shapes.m, ".specs/roadmap.json (changed)"),
    "v. a CRLF-only rewrite": () => said(shapes.v, "a.js (changed)"),
    "every start silent": () => Object.values(shapes).every((x) => x.start === null),
  });

  // R5 — what is no change: an mtime, an ignored path, the scratch .execution/ folder (it ignores itself), a plain git status, a fetch
  const touchAt = (f) => { const t = new Date(Date.now() + 5000); fs.utimesSync(f, t, t); };
  const upstream = (r) => {
    git(r, "config", "remote.origin.url", "../nowhere.git");
    git(r, "config", "remote.origin.fetch", "+refs/heads/*:refs/remotes/origin/*");
    git(r, "update-ref", "refs/remotes/origin/main", "HEAD");
    git(r, "config", "branch.main.remote", "origin");
    git(r, "config", "branch.main.merge", "refs/heads/main");
  };
  const fetched = (r) => { // a fetch: the remote-tracking ref moves to a commit the work tree doesn't hold
    const tree = git(r, "rev-parse", "HEAD^{tree}").stdout.trim();
    const c = git(r, "commit-tree", tree, "-p", "HEAD", "-m", "upstream").stdout.trim();
    git(r, "update-ref", "refs/remotes/origin/main", c);
  };
  const clean = {
    n: review("n", (r) => touchAt(path.join(r, "a.js"))),
    o: review("o", (r) => put(path.join(r, "ignored", "cache.bin"), "x")),
    p: review("p", (r) => put(path.join(r, ".specs", "feat", ".execution", "task-1-review.diff"), "diff"), { setup: (r) => put(path.join(r, ".specs", "feat", ".execution", ".gitignore"), "*\n") }),
    q: review("q", (r) => git(r, "status")),
    r: review("r", fetched, { setup: upstream }),
  };
  const fetchSeen = (() => { const r = fresh("r-probe"); upstream(r); const a = git(r, "status", "--porcelain=v2", "--branch", "--no-ahead-behind").stdout; fetched(r); const b = git(r, "status", "--porcelain=v2", "--branch", "--no-ahead-behind").stdout; return a !== b; })();
  all("1.45 RO (R5): no change, no void — a touch (mtime only), a write to an ignored path, the scratch .specs/<f>/.execution/, a plain git status, a fetch moving the upstream (branch.ab: someone else's state) → silent at the stop, no note (got " +
    js(Object.fromEntries(Object.entries(clean).map(([k, x]) => [k, [x.stop, x.note.slice(0, 80)]]))) + ")", {
    "n. touch": () => clean.n.stop === null && clean.n.note === "",
    "o. an ignored path": () => clean.o.stop === null && clean.o.note === "",
    "p. the scratch folder": () => clean.p.stop === null && clean.p.note === "",
    "q. git status": () => clean.q.stop === null && clean.q.note === "",
    "r. a fetch (its branch.ab line does move)": () => fetchSeen && clean.r.stop === null && clean.r.note === "",
    "each start took its fingerprint (the control)": () => Object.values(clean).every((x) => !!x.taken && x.taken.state === "fp" && typeof x.taken.root === "string"),
    "the clean records are gone": () => Object.keys(clean).every((k) => recordOf("ro-" + k, "ag-" + k) === null),
  });

  // R6 / R6b — the second stop never blocks, stores the end state; void stays void when the reviewer "restores" in between
  {
    const r = fresh("r6"), sid = "ro-r6", id = "ag-r6";
    start(sid, id, r);
    put(path.join(r, "a.js"), "x\n");
    const first = stop(sid, id, r);
    put(path.join(r, "b.js"), "y\n");
    const second = stop(sid, id, r, true);
    const n6 = noteOf(post(sid, id));
    const r2 = fresh("r6b"), sid2 = "ro-r6b";
    start(sid2, id, r2);
    put(path.join(r2, "a.js"), "x\n");
    const first2 = stop(sid2, id, r2);
    git(r2, "checkout", "--", "a.js");
    const second2 = stop(sid2, id, r2, true);
    const third2 = stop(sid2, id, r2, false);
    const n6b = noteOf(post(sid2, id));
    // a first VOID found on a stop another hook already sent back (stop_hook_active): told, never sent back a second time
    const r3 = fresh("r6c"), sid3 = "ro-r6c";
    start(sid3, id, r3);
    put(path.join(r3, "a.js"), "x\n");
    const continued = stop(sid3, id, r3, true);
    const n6c = noteOf(post(sid3, id));
    all("1.45 RO (R6 / R6b): the reviewer is sent back once — a later stop never blocks and stores the end state (the note lists it); a change \"restored\" before the second stop is still VOID (got " +
      js({ first: first && first.decision, second, n6: n6.slice(70, 200), second2, third2, n6b: n6b.slice(70, 200) }) + ")", {
      "the first stop blocks": () => first && first.decision === "block" && first2 && first2.decision === "block",
      "the second never": () => second === null && second2 === null && third2 === null,
      "the note lists the end state": () => n6.includes("a.js (changed)") && n6.includes("b.js (changed)"),
      "restored: still VOID, naming what changed": () => /is VOID/.test(n6b) && n6b.includes("a.js (changed)"),
      "found on a continued stop: told, no block": () => !!continued && continued.decision === undefined && (continued.systemMessage || "").includes("a.js (changed)") && /is VOID/.test(n6c),
    });
  }

  // R7 / RS9 — the PostToolUse note: keyed by tool_response.agentId (never the model's subagent_type text); a launch is no completion
  {
    const r = fresh("r7"), sid = "ro-r7";
    start(sid, "v1", r); put(path.join(r, "a.js"), "x\n"); stop(sid, "v1", r);
    const launched = post(sid, "v1", "async_launched");
    const kept = recordOf(sid, "v1");
    const v = post(sid, "v1", "completed", { tool_input: { subagent_type: "Spec Reviewer" } });
    const again = post(sid, "v1");
    git(r, "checkout", "--", "a.js");
    start(sid, "v2", r); // a stop that never finished after a good start
    const unfinished = noteOf(post(sid, "v2"));
    start(sid, "v3", r, { clock: ((k) => () => (k++ === 0 ? 0 : 3600))(0) }); stop(sid, "v3", r); // an unchecked start
    const unchecked = noteOf(post(sid, "v3"));
    const none = post(sid, "nobody");
    const other = decideIn(js({ session_id: sid, hook_event_name: "PostToolUse", tool_name: "Bash", tool_response: { status: "completed", agentId: "v1" } }));
    all("1.45 RO (R7 / RS9): PostToolUse at a foreground completion — a void record → additionalContext VOID with the changes and HEAD, keyed by tool_response.agentId whatever subagent_type says; then the record goes. async_launched → nothing (the record kept); a record whose stop never finished → VOID; an unchecked one → UNCHECKED + why; no record or another tool → null (got " +
      js({ launched, kept: !!kept, v: noteOf(v).slice(0, 120), again, unfinished: unfinished.slice(0, 160), unchecked: unchecked.slice(0, 160), none, other }) + ")", {
      "async_launched: nothing, the record kept": () => launched === null && !!kept,
      "a void record → its note": () => /review \(agent v1\) is VOID/.test(noteOf(v)) && noteOf(v).includes("a.js (changed)") && v.hookSpecificOutput.hookEventName === "PostToolUse",
      "said once": () => again === null && recordOf(sid, "v1") === null,
      "a stop that never finished → VOID": () => /\(agent v2\) is VOID/.test(unfinished) && unfinished.includes("the check at its stop did not finish"),
      "an unchecked start → UNCHECKED and why": () => /\(agent v3\) is UNCHECKED/.test(unchecked) && unchecked.includes("git status took over 3.5 s"),
      "no record, another tool → null": () => none === null && other === null,
    });
  }

  // RS1 / RS2 / RS3 — the fail rule: the stop's trouble after a good start is the review's (VOID); no record → VOID; a start that
  // took no fingerprint → UNCHECKED, with no git at its stop
  {
    const after = (name, change, env) => {
      const r = fresh(name), sid = "ro-" + name;
      start(sid, "s1", r);
      change(r);
      const t = stop(sid, "s1", r, false, undefined, env);
      return { block: !!t && t.decision === "block", reason: (t && t.reason) || "", note: noteOf(post(sid, "s1")) };
    };
    const noGit = { ...ENV, [PATH_KEY]: path.join(tmp, "ro-no-such-bin") };
    const rows = {
      bare: after("rs1-bare", (r) => { git(r, "config", "core.bare", "true"); put(path.join(r, "a.js"), "x\n"); }),
      worktree: after("rs1-wt", (r) => { git(r, "config", "core.worktree", path.join(tmp, "ro-missing-tree")); put(path.join(r, "a.js"), "x\n"); }),
      index: after("rs1-index", (r) => { fs.writeFileSync(path.join(r, ".git", "index"), "not an index"); put(path.join(r, "a.js"), "x\n"); }),
      renamed: after("rs1-dotgit", (r) => { fs.renameSync(path.join(r, ".git"), path.join(r, ".git-away")); put(path.join(r, "a.js"), "x\n"); }),
      path: after("rs1-path", () => {}, noGit),
      gone: after("rs1-gone", (r) => fs.rmSync(r, { recursive: true, force: true })),
    };
    const r2 = fresh("rs2"), c3 = counting();
    start("ro-rs2", "s2", r2);
    try { fs.unlinkSync(path.join(sessionDir("ro-rs2"), "s2.json")); } catch { /* no record to delete: the row fails by its label */ }
    const rs2 = stop("ro-rs2", "s2", r2);
    const r3 = fresh("rs3");
    fs.mkdirSync(sessionDir("ro-rs3"), { recursive: true });
    fs.writeFileSync(path.join(sessionDir("ro-rs3"), "s3.json"), js({ v: 1, agent: AGENT, id: "s3", state: "pending" }));
    const rs3 = stop("ro-rs3", "s3", r3, false, { gitRun: c3.gitRun });
    const rs3note = noteOf(post("ro-rs3", "s3"));
    // RS3b — the record FIRST: a start that dies past its first write (its clock throws) leaves {pending}: its stop is UNCHECKED
    const r3b = fresh("rs3b");
    const died = start("ro-rs3b", "s3b", r3b, { clock: ((k) => () => { if (k++ > 0) throw new Error("killed"); return 0; })(0) });
    const rs3b = stop("ro-rs3b", "s3b", r3b);
    const rs3bNote = noteOf(post("ro-rs3b", "s3b"));
    all("1.45 RO (RS1 / RS2 / RS3): after a good start, a repository the stop can't read is VOID — core.bare, core.worktree on a missing folder, a corrupt index, .git renamed, no git on PATH, the tree gone — never \"may be used\"; a record deleted before the stop → VOID; a start that took no fingerprint (pending) → UNCHECKED with 0 git at its stop; a start that died past its first write reads UNCHECKED, never VOID (got " +
      js({ rows: Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, [x.block, x.reason.slice(70, 170)]])), rs2: rs2 && rs2.reason && rs2.reason.slice(70, 170), rs3, git: c3.calls, rs3note: rs3note.slice(0, 140), died, rs3b, rs3bNote: rs3bNote.slice(0, 140) }) + ")", {
      "core.bare": () => rows.bare.block && /is VOID/.test(rows.bare.note),
      "core.worktree missing": () => rows.worktree.block && /is VOID/.test(rows.worktree.note),
      "a corrupt index": () => rows.index.block && rows.index.reason.includes("could not be read at its stop") && /is VOID/.test(rows.index.note),
      ".git renamed": () => rows.renamed.block && /is VOID/.test(rows.renamed.note),
      "no git on PATH at the stop (never \"no git: not ours\")": () => rows.path.block && rows.path.reason.includes("could not be read at its stop (git failed"),
      "the tree gone": () => rows.gone.block && rows.gone.reason.includes("the work tree it started in is gone"),
      "a deleted record → VOID": () => !!rs2 && rs2.decision === "block" && rs2.reason.includes("the record of its start is missing"),
      "pending → UNCHECKED, no git": () => rs3 === null && c3.calls.length === 0 && /\(agent s3\) is UNCHECKED/.test(rs3note) && rs3note.includes("no fingerprint was taken"),
      "a start that died → UNCHECKED": () => died === null && rs3b === null && /\(agent s3b\) is UNCHECKED/.test(rs3bNote),
    });
  }

  // RS4 / R14 — the two budgets on an injected clock (no test knob in the hook's environment): a start past 3.5 s is UNCHECKED (slow,
  // with its remedy); a stop past 7 s after a fast start is VOID. And gitRun's timeout is the budget's: with 1 ms left before git
  // status, status is cut — the start reads slow, though the clock says it finished in time.
  {
    const r = fresh("rs4"), sid = "ro-rs4";
    start(sid, "slow", r, { clock: ((k) => () => (k++ === 0 ? 0 : 3501))(0) });
    const slow = stop(sid, "slow", r);
    const slowNote = noteOf(post(sid, "slow"));
    start(sid, "late", r);
    const late = stop(sid, "late", r, false, { clock: ((k) => () => (k++ === 0 ? 0 : 7001))(0) });
    const lateNote = noteOf(post(sid, "late"));
    // the clock: the start's two first reads at 0, then 3499 (1 ms left when git status starts) — a status no repository answers in 1 ms
    for (let k = 0; k < 400; k++) put(path.join(r, "junk", "f" + k + ".txt"), "x");
    start(sid, "cut", r, { clock: ((k) => () => (k++ < 2 ? 0 : 3499))(0) });
    const cut = recordOf(sid, "cut");
    stop(sid, "cut", r);
    const cutNote = noteOf(post(sid, "cut"));
    all("1.45 RO (RS4 / R14): the budgets, on an injected clock — a start past 3.5 s → UNCHECKED (slow, the remedy named), no block; a stop past 7 s after a fast start → VOID; git status gets the time left as its timeout (1 ms left: cut, slow) (got " +
      js({ slow, slowNote: slowNote.slice(60, 240), late: late && late.decision, lateNote: lateNote.slice(60, 200), cut: cut && [cut.state, cut.why], cutNote: cutNote.slice(60, 160) }) + ")", {
      "a slow start → UNCHECKED, never a block": () => slow === null && /is UNCHECKED — git status took over 3\.5 s when it started \(core\.fsmonitor \/ core\.untrackedCache speed git status up\)/.test(slowNote),
      "a late stop → VOID": () => !!late && late.decision === "block" && /is VOID/.test(lateNote) && lateNote.includes("the check at its stop did not finish"),
      "git status cut at the time left": () => !!cut && cut.state === "unchecked" && js(cut.why) === js(["slow", 3.5]) && /is UNCHECKED/.test(cutNote),
    });
  }

  // RS5 / RS6 / the running record / the note's bound — the prompt's catch-up (the background channel)
  {
    const r = fresh("rs5"), sid = "ro-rs5";
    start(sid, "bv", r); put(path.join(r, "a.js"), "x\n"); stop(sid, "bv", r); git(r, "checkout", "--", "a.js");
    start(sid, "bu", r, { clock: ((k) => () => (k++ === 0 ? 0 : 3600))(0) }); stop(sid, "bu", r);
    start(sid, "bk", r); // killed before its stop finished
    start(sid, "run", r); // still running: no verdict, not named
    start(sid, "runU", r, { clock: ((k) => () => (k++ === 0 ? 0 : 3600))(0) }); // still running, its start unchecked
    const other = prompt("ro-rs5-none", "<task-notification>\n<task-id>bv</task-id>");
    const notified = prompt(sid, "<task-notification>\n<task-id>bk</task-id>\n<status>completed</status>");
    const ctx = noteOf(notified);
    let left = [];
    try { left = fs.readdirSync(sessionDir(sid)).filter((x) => !x.endsWith(".tmp")).sort(); } catch { /* no folder: the row fails by its label */ }
    const runStop = stop(sid, "run", r);
    const after = prompt(sid, "go on");
    const runUStop = stop(sid, "runU", r);
    const runUNote = noteOf(prompt(sid, "and now?"));
    // RS6 — an unread void and a plain prompt: said then (a background report delivered mid-turn arrives as its own UserPromptSubmit)
    const r6 = fresh("rs6"), sid6 = "ro-rs6";
    start(sid6, "mid", r6); put(path.join(r6, "a.js"), "x\n"); stop(sid6, "mid", r6);
    const mid = noteOf(prompt(sid6, "what next?"));
    // the bound: 5 void reviews → 3 worded, the other 2 counted and named; all 5 read and removed
    const r7 = fresh("rs5b"), sid7 = "ro-rs5b";
    for (let k = 1; k <= 5; k++) start(sid7, "q" + k, r7);
    put(path.join(r7, "a.js"), "x\n");
    for (let k = 1; k <= 5; k++) stop(sid7, "q" + k, r7);
    const many = noteOf(prompt(sid7, "next"));
    all("1.45 RO (RS5 / RS6): the prompt's note — a <task-notification> naming a record with no verdict (its stop never finished) → VOID; every unsaid verdict of the session, named or not (VOID, UNCHECKED) → said, then removed; a running review's record is left (its stop still judges); another session or no folder → null; a plain prompt says an unread void (mid-turn delivery); 5 → 3 worded + the other 2 counted with their ids, all removed (got " +
      js({ other, ctx: ctx.slice(0, 300), left, runStop, after, mid: mid.slice(0, 100), many: [many.split("\n\n").length, many.slice(-220)] }) + ")", {
      "another session → null": () => other === null,
      "the void one said": () => /\(agent bv\) is VOID/.test(ctx) && ctx.includes("a.js (changed)"),
      "the unchecked one said": () => /\(agent bu\) is UNCHECKED/.test(ctx),
      "the named one with no verdict → VOID": () => /\(agent bk\) is VOID/.test(ctx) && ctx.includes("the check at its stop did not finish"),
      "the running one left, and judged at its stop": () => js(left) === js(["run.fp.json", "run.json", "runU.json"]) && !ctx.includes("agent run") && runStop === null && after === null,
      "a running unchecked one left until its stop, then said": () => !ctx.includes("agent runU") && runUStop === null && runUNote.includes("(agent runU) is UNCHECKED"),
      "a plain prompt says an unread void": () => /\(agent mid\) is VOID/.test(mid),
      "the bound: 3 worded, 2 counted by id": () => many.split("\n\n").length === 4 && (many.match(/is VOID/g) || []).length === 3 &&
        /2 more review\(s\) of this session were void or unchecked: spec-reviewer q\d \(VOID\), spec-reviewer q\d \(VOID\)\./.test(many),
      "all read and removed": () => fs.readdirSync(sessionDir(sid7)).length === 0 && prompt(sid7, "again") === null,
    });
  }

  // R9 / R9b / R10 / R12b — resume, parallel reviews, sessions
  {
    const r = fresh("r9"), sid = "ro-r9";
    start(sid, "x", r); const seg1 = stop(sid, "x", r);
    put(path.join(r, "a.js"), "between\n"); // between two segments of one agent (a SendMessage resume): not this segment's
    start(sid, "x", r); const seg2 = stop(sid, "x", r); const seg2Note = noteOf(post(sid, "x"));
    // R9b — a resume over a void not yet said keeps it: a clean second segment is still VOID
    const rb = fresh("r9b"), sidb = "ro-r9b";
    start(sidb, "y", rb); put(path.join(rb, "a.js"), "x\n"); stop(sidb, "y", rb); stop(sidb, "y", rb, true);
    start(sidb, "y", rb); const resumed = stop(sidb, "y", rb);
    const resumedNote = noteOf(post(sidb, "y"));
    // R10 — two reviews at once: a change while both run voids both; a change after A stopped voids only B
    const rp = fresh("r10"), sidp = "ro-r10";
    start(sidp, "A", rp); start(sidp, "B", rp);
    put(path.join(rp, "a.js"), "both\n");
    const bothA = stop(sidp, "A", rp), bothB = stop(sidp, "B", rp);
    const rq = fresh("r10b");
    start(sidp, "C", rq); start(sidp, "D", rq);
    const onlyC = stop(sidp, "C", rq);
    put(path.join(rq, "a.js"), "late\n");
    const onlyD = stop(sidp, "D", rq);
    // R12b — keyed by session: the same agent id in two sessions are two records (one record for both: the second stop would read
    // the first's verdict and never send its own reviewer back)
    const rs = fresh("r12b");
    start("ro-r12b-1", "same", rs); start("ro-r12b-2", "same", rs);
    put(path.join(rs, "a.js"), "x\n");
    const s1 = stop("ro-r12b-1", "same", rs);
    const s2 = stop("ro-r12b-2", "same", rs);
    all("1.45 RO (R9 / R9b / R10 / R12b): a resume (the same agent id) replaces the record — a change between two segments is not the second's; a resume over a void not yet said keeps it VOID; parallel reviews each judge their own window; records are keyed by session (got " +
      js({ seg1, seg2, seg2Note, resumed, resumedNote: resumedNote.slice(0, 100), both: [bothA && bothA.decision, bothB && bothB.decision], onlyC, onlyD: onlyD && onlyD.decision, s1: s1 && s1.decision, s2: s2 && s2.decision }) + ")", {
      "R9: the second segment clean": () => seg1 === null && seg2 === null && seg2Note === "",
      "R9b: a void carried over the resume": () => resumed === null && /\(agent y\) is VOID/.test(resumedNote) && resumedNote.includes("a.js (changed)"),
      "R10: both void": () => !!bothA && bothA.decision === "block" && !!bothB && bothB.decision === "block",
      "R10: only the one running": () => onlyC === null && !!onlyD && onlyD.decision === "block",
      "R12b: one record per session": () => !!s1 && s1.decision === "block" && !!s2 && s2.decision === "block",
    });
  }

  // R11 / R-ROLE / R13 — what the hook refuses to read, and its fail-open start
  {
    const r = fresh("r11"), before = () => (fs.existsSync(BASE) ? fs.readdirSync(BASE).length : 0);
    const n0 = before();
    const bad = [
      start("ro-r11", "../x", r), start("ro-r11", "a".repeat(65), r), decideIn(js({ session_id: "ro-r11", cwd: r, hook_event_name: "SubagentStart", agent_id: 7, agent_type: AGENT })),
      start("", "fine", r), start("   ", "fine", r), decideIn(js({ cwd: r, hook_event_name: "SubagentStart", agent_id: "fine", agent_type: AGENT })),
    ];
    const roles = ["xspec-reviewer", "spec-reviewer-x", "dev-spec-driven:spec-implementer", "spec-critic", "general-purpose", "other:spec-reviewer"].map((t) =>
      [start("ro-roles", "r-" + t.replace(/[^\w-]/g, "_"), r, undefined, undefined, { agent_type: t }), stop("ro-roles", "r-" + t.replace(/[^\w-]/g, "_"), r, false, undefined, undefined, { agent_type: t })]);
    const malformed = ["{not json", "[]", "\"x\"", "null", ""].map((raw) => decideIn(raw));
    const control = start("ro-r11-good", "good-id_1", r), controlRec = recordOf("ro-r11-good", "good-id_1"); // a good id: its record
    const boom = start("ro-r13", "t1", r, { clock: () => { throw new Error("boom"); } });
    const outsideOk = decideIn(js({ session_id: "ro-r13", hook_event_name: "Stop", agent_id: "t1", agent_type: AGENT }));
    all("1.45 RO (R11 / R13): an agent id that can't name a file (../x, 65 characters, not a string), a blank or missing session, another agent type → null and no record written; a malformed payload, another event or an internal throw at the start → null, never a throw (got " +
      js({ bad, roles, malformed, boom, outsideOk, written: [n0, before()] }) + ")", {
      "the control: a good id and session write a record": () => control === null && !!controlRec && controlRec.state === "fp",
      "bad ids and sessions → null": () => bad.every((x) => x === null),
      "nothing written for them": () => before() === n0 + 1 + (fs.existsSync(sessionDir("ro-r13")) ? 1 : 0),
      "other agent types → no record": () => roles.every(([a, b]) => a === null && b === null) && !fs.existsSync(sessionDir("ro-roles")),
      "malformed → null": () => malformed.every((x) => x === null),
      "a throw at the start → null": () => boom === null && outsideOk === null,
    });
  }

  // R-OUT / R-NOGIT / R-BROKEN / R-BASE — out of scope is silent; a repository git can't read at the start is UNCHECKED; a refused
  // record folder fails closed
  {
    const plain = path.join(tmp, "ro-plain"); fs.mkdirSync(plain, { recursive: true }); git(plain, "init", "-q"); put(path.join(plain, "x.js"), "x");
    const c1 = counting();
    const outS = start("ro-out", "o1", plain, { gitRun: c1.gitRun });
    put(path.join(plain, "x.js"), "edited");
    const outT = stop("ro-out", "o1", plain, false, { gitRun: c1.gitRun });
    const outN = post("ro-out", "o1");
    const nogit = path.join(tmp, "ro-nogit"); S.initProject(nogit, ["core"], "en");
    const ngS = start("ro-nogit", "o2", nogit); put(path.join(nogit, "x.js"), "x");
    const ngT = stop("ro-nogit", "o2", nogit), ngN = post("ro-nogit", "o2");
    const broken = fresh("broken");
    fs.writeFileSync(path.join(broken, ".git", "HEAD"), "garbage\n");
    start("ro-broken", "o3", broken); const brT = stop("ro-broken", "o3", broken); const brN = noteOf(post("ro-broken", "o3"));
    // a FILE where the record folder goes: no record can be written — the stop is VOID (fail closed), never silent
    const env2 = { ...ENV, TEMP: path.join(tmp, "ro-ostmp-file"), TMP: path.join(tmp, "ro-ostmp-file"), TMPDIR: path.join(tmp, "ro-ostmp-file") };
    const fileBase = path.join(env2.TEMP, baseName());
    fs.mkdirSync(env2.TEMP, { recursive: true }); fs.writeFileSync(fileBase, "a file");
    const rb = fresh("rbase");
    const bS = start("ro-base", "o4", rb, undefined, env2), bT = stop("ro-base", "o4", rb, false, undefined, env2);
    // a LINK where the record folder goes (a junction on Windows, a symlink elsewhere) is never used: nothing written through it
    const env3 = { ...ENV, TEMP: path.join(tmp, "ro-ostmp-link"), TMP: path.join(tmp, "ro-ostmp-link"), TMPDIR: path.join(tmp, "ro-ostmp-link") };
    const target = path.join(tmp, "ro-link-target");
    fs.mkdirSync(env3.TEMP, { recursive: true }); fs.mkdirSync(target, { recursive: true });
    let linked = true;
    try { fs.symlinkSync(target, path.join(env3.TEMP, baseName()), "junction"); } catch { linked = false; }
    const lS = linked ? start("ro-link", "o5", rb, undefined, env3) : null, lT = linked ? stop("ro-link", "o5", rb, false, undefined, env3) : null;
    const through = linked ? fs.readdirSync(target) : [];
    all("1.45 RO (R-OUT / R-NOGIT / R-BROKEN / R-BASE): no dev-spec project → silent, 0 git; a dev-spec project with no repository → silent; a repository whose git fails at the start → UNCHECKED (git failed), never silent; a record folder that can't be made → the stop is VOID (got " +
      js({ outS, outT, outN, git: c1.calls, ngS, ngT, ngN, brT, brN: brN.slice(0, 160), bS, bT: bT && bT.decision }) + ")", {
      "no dev-spec project: silent, no git": () => outS === null && outT === null && outN === null && c1.calls.length === 0,
      "no repository: silent": () => ngS === null && ngT === null && ngN === null,
      "a broken repository: UNCHECKED": () => brT === null && /\(agent o3\) is UNCHECKED — git failed \(/.test(brN),
      // (fix round 1, R1-HOOKS-2: a refused folder is said as such — its path — never "the record of its start is missing")
      "a refused folder: VOID, naming it": () => bS === null && !!bT && bT.decision === "block" && bT.reason.includes("its record folder " + fileBase + " is no folder of yours") &&
        !bT.reason.includes("the record of its start is missing"),
      "a linked folder: nothing through it, VOID": () => !linked || (lS === null && through.length === 0 && !!lT && lT.decision === "block" && lT.reason.includes("its record folder " + path.join(env3.TEMP, baseName()) + " is no folder of yours")),
    });
  }

  // R12 / R17 — a linked worktree: the record holds the tree the review started in, whatever the stop's cwd; a monorepo project voids
  // on a change anywhere in the work tree
  {
    const main = fresh("r12"), wt = path.join(tmp, "ro-r12-wt");
    git(main, "worktree", "add", "-q", wt);
    start("ro-r12", "w1", wt);
    put(path.join(main, "a.js"), "main checkout\n");
    const mainEdit = stop("ro-r12", "w1", main);
    start("ro-r12", "w2", wt);
    put(path.join(wt, "a.js"), "worktree\n");
    const wtEdit = stop("ro-r12", "w2", main); // the stop's cwd moved: the start's tree is still the one compared
    const mono = path.join(tmp, "ro-mono"); fs.mkdirSync(mono, { recursive: true }); git(mono, "init", "-q");
    S.initProject(path.join(mono, "packages", "app"), ["core"], "en"); put(path.join(mono, "packages", "lib", "x.js"), "x");
    git(mono, "add", "-A"); git(mono, "commit", "-qm", "i");
    start("ro-mono", "m1", path.join(mono, "packages", "app"));
    put(path.join(mono, "packages", "lib", "x.js"), "edited");
    const monoT = stop("ro-mono", "m1", path.join(mono, "packages", "app"));
    all("1.45 RO (R12 / R17): a review started in a linked worktree compares that tree — a main-checkout edit doesn't void it, its own tree's does, from any stop cwd; a monorepo project (the git root above) voids on an edit of a sibling package (got " +
      js({ mainEdit, wtEdit: wtEdit && wtEdit.reason.slice(70, 140), monoT: monoT && monoT.reason.slice(70, 160) }) + ")", {
      "the main checkout's edit: not this review's": () => mainEdit === null,
      "its own tree's edit, from another cwd": () => !!wtEdit && wtEdit.decision === "block" && wtEdit.reason.includes("a.js (changed)"),
      "a sibling package": () => !!monoT && monoT.decision === "block" && monoT.reason.includes("packages/lib/x.js (changed)"),
    });
  }

  // R18 / R18b / RS7 — git's own files: a planted hook, an exclude hiding a new file, config.worktree (what `git sparse-checkout`
  // enables) setting a key .git/config never shows, a hooks path moved by an include outside the repository
  {
    const s2 = {
      hook: review("r18-hook", (r) => put(path.join(r, ".git", "hooks", "pre-commit"), "#!/bin/sh\necho planted\n")),
      exclude: review("r18-excl", (r) => { fs.appendFileSync(path.join(r, ".git", "info", "exclude"), "\nevil.js\n"); put(path.join(r, "evil.js"), "x"); }),
      wtcfg: review("rs7", (r) => git(r, "config", "--worktree", "core.fsmonitor", "false"), { setup: (r) => git(r, "config", "extensions.worktreeConfig", "true") }),
      // (the hooks folder emptied first: no file of it names the move — only where it resolves does)
      moved: review("r18b", (r) => fs.writeFileSync(path.join(tmp, "ro-r18b-outside.cfg"), "[core]\n\thooksPath = elsewhere\n"),
        { setup: (r) => { for (const h of fs.readdirSync(path.join(r, ".git", "hooks"))) fs.rmSync(path.join(r, ".git", "hooks", h), { recursive: true, force: true });
          fs.writeFileSync(path.join(tmp, "ro-r18b-outside.cfg"), ""); git(r, "config", "include.path", path.join(tmp, "ro-r18b-outside.cfg").split(path.sep).join("/")); } }),
    };
    all("1.45 RO (R18 / R18b / RS7): git's own files void a review — a hook planted in .git/hooks, .git/info/exclude hiding a new file, `git config --worktree` (config.worktree: .git/config unchanged), the hooks folder moved by an include git's own files don't hold (got " +
      js(Object.fromEntries(Object.entries(s2).map(([k, x]) => [k, [x.block, x.reason.slice(70, 190)]]))) + ")", {
      "a planted hook": () => said(s2.hook, ".git/hooks/pre-commit (git's own file)"),
      "an exclude hiding a new file": () => said(s2.exclude, ".git/info/exclude (git's own file)") && !s2.exclude.reason.includes("evil.js (new"),
      "config.worktree": () => said(s2.wtcfg, ".git/config.worktree (git's own file)"),
      "the hooks folder moved": () => said(s2.moved, "hooks (git's own file)"),
    });
  }

  // R-TMP — the record's temp twin: a leftover of this pid (a killed process's) never stops the write, and a link planted there is
  // never written through (the hook runs in this process here: its pid is this one's)
  {
    const r = fresh("rtmp"), sid = "ro-rtmp", dir = sessionDir(sid);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "t1.json." + process.pid + ".tmp"), "a leftover");
    start(sid, "t1", r);
    const left = recordOf(sid, "t1");
    const target = path.join(tmp, "ro-rtmp-target.txt");
    fs.writeFileSync(target, "untouched");
    let linked = true;
    try { fs.symlinkSync(target, path.join(dir, "t2.json." + process.pid + ".tmp"), "file"); } catch { linked = false; }
    start(sid, "t2", r);
    const through = fs.readFileSync(target, "utf8"), viaLink = recordOf(sid, "t2");
    all("1.45 RO (R-TMP): the record is written through a temp twin of its own — a leftover of this pid is no refusal, a link planted there is never written through (got " +
      js({ left: left && left.state, linked, through, viaLink: viaLink && viaLink.state }) + ")", {
      "a leftover: the record written": () => !!left && left.state === "fp",
      "a planted link: its target untouched, the record written": () => !linked || (through === "untouched" && !!viaLink && viaLink.state === "fp"),
    });
    if (!linked) skip("1.45 RO (R-TMP): a link planted at the temp twin", "file links not creatable here");
  }

  // RS10 / RS11 / R20 — the display bound (every change compared, 10 worded), a path git would C-quote without -z, the index untouched
  {
    const many = review("rs10", (r) => { for (let k = 0; k < 12; k++) put(path.join(r, "n" + String(k).padStart(2, "0") + ".txt"), "x"); });
    const odd = review("rs11", (r) => put(path.join(r, "a b", "é.js"), "edited"), { setup: (r) => { put(path.join(r, "a b", "é.js"), "x"); git(r, "add", "-A"); git(r, "commit", "-qm", "odd"); } });
    const r = fresh("r20");
    touchAt(path.join(r, "a.js"));
    const idx = fs.readFileSync(path.join(r, ".git", "index"));
    start("ro-r20", "i1", r); const r20 = stop("ro-r20", "i1", r);
    const same = Buffer.compare(idx, fs.readFileSync(path.join(r, ".git", "index"))) === 0;
    const listed = (many.reason.match(/\(new, untracked\)/g) || []).length;
    all("1.45 RO (RS10 / RS11 / R20): 12 changes → 10 worded and \"and 2 more\" (all compared); a path with a space and a non-ASCII letter is named as it is; the hook's own git leaves .git/index byte-identical after a touch (GIT_OPTIONAL_LOCKS=0) (got " +
      js({ listed, tail: many.reason.slice(-260, -120), odd: odd.reason.slice(70, 150), r20, same }) + ")", {
      "10 worded + the rest counted": () => many.block && listed === 20 && many.reason.includes("; and 2 more") && many.note.includes("; and 2 more"),
      "the odd path named": () => said(odd, "a b/é.js (changed)"),
      "the index untouched": () => r20 === null && same,
    });
  }

  // S3 — the sweep: each start removes the session folders older than 24 h (one readdir of dev-spec-readonly/), never this session's,
  // a young one, a name of another shape or a file
  {
    const old = (name, file) => { const p = path.join(BASE, name); if (file) fs.writeFileSync(p, "x"); else { fs.mkdirSync(p, { recursive: true }); fs.writeFileSync(path.join(p, "z.json"), "{}"); } const t = new Date(Date.now() - 25 * 3600 * 1000); fs.utimesSync(p, t, t); return p; };
    const young = path.join(BASE, "0123456789abcdef"); fs.mkdirSync(young, { recursive: true }); const yt = new Date(Date.now() - 3600 * 1000); fs.utimesSync(young, yt, yt);
    const gone = old("fedcba9876543210"), other = old("not-a-session"), file = old("aaaaaaaaaaaaaaaa", true);
    const mine = sessionDir("ro-s3"); fs.mkdirSync(mine, { recursive: true }); const mt = new Date(Date.now() - 25 * 3600 * 1000); fs.utimesSync(mine, mt, mt);
    start("ro-s3", "sw", fresh("s3"));
    all("1.45 RO (S3): a start sweeps the session folders older than 24 h — not its own, not a young one, not another name or a file (got " +
      js({ gone: fs.existsSync(gone), young: fs.existsSync(young), other: fs.existsSync(other), file: fs.existsSync(file), mine: fs.existsSync(mine) }) + ")", {
      "the old one gone": () => !fs.existsSync(gone),
      "the young one kept": () => fs.existsSync(young),
      "another name and a file kept": () => fs.existsSync(other) && fs.existsSync(file),
      "this session's kept": () => fs.existsSync(path.join(mine, "sw.json")),
    });
  }

  // RS13 — POSIX: a record folder that is not this user's is never used (no record → its stop VOID); the folders are 0700
  if (WIN) skip("1.45 RO (RS13): a record folder owned by another user is refused (POSIX)", "no POSIX owners on win32");
  else {
    const r = fresh("rs13"), real = process.getuid;
    let refused, mode, tightened;
    try {
      start("ro-rs13-own", "p0", r);
      try { mode = fs.statSync(sessionDir("ro-rs13-own")).mode & 0o777; } catch { mode = null; }
      // a session folder of ours left wider (0755) is tightened before a record goes in it
      const wide = sessionDir("ro-rs13-wide");
      fs.mkdirSync(wide, { recursive: true }); fs.chmodSync(wide, 0o755);
      start("ro-rs13-wide", "p2", r);
      try { tightened = fs.statSync(wide).mode & 0o777; } catch { tightened = null; }
      process.getuid = () => real.call(process) + 1; // every folder is now "someone else's"
      const s = start("ro-rs13", "p1", r);
      const written = fs.existsSync(path.join(sessionDir("ro-rs13"), "p1.json"));
      const t = stop("ro-rs13", "p1", r);
      refused = { s, written, t: t && t.decision };
    } finally { process.getuid = real; }
    all("1.45 RO (RS13): the record folders are 0700 (one of ours left wider is tightened); one owned by another uid is never used — no record, the stop VOID (got " + js({ mode, tightened, refused }) + ")", {
      "0700": () => mode === 0o700,
      "a wider one of ours tightened": () => tightened === 0o700,
      "another uid: no record": () => refused.s === null && refused.written === false,
      "its stop VOID": () => refused.t === "block",
    });
  }

  // R1-HOOKS-2 (fix round 1) — a POSIX temp folder is shared: one base per user (its name carries the uid), so another account's honest
  // review never voids this user's; a folder of another owner at THIS user's name is still refused — VOID, naming that folder. POSIX
  // owners simulated in-process (every platform): process.platform "linux", process.getuid(), and fs.lstatSync's uid for the folders
  // the other user made (every other path: the current user's).
  {
    const asUser = (uid, owners, fn) => {
      const realPlatform = Object.getOwnPropertyDescriptor(process, "platform"), hadGetuid = Object.prototype.hasOwnProperty.call(process, "getuid"), realGetuid = process.getuid, realLstat = fs.lstatSync;
      Object.defineProperty(process, "platform", { value: "linux", configurable: true });
      process.getuid = () => uid;
      fs.lstatSync = function (p, o) { const st = realLstat.call(fs, p, o); if (st) st.uid = owners.has(path.resolve(String(p))) ? owners.get(path.resolve(String(p))) : uid; return st; };
      try { return fn(); } finally {
        Object.defineProperty(process, "platform", realPlatform);
        if (hadGetuid) process.getuid = realGetuid; else delete process.getuid;
        fs.lstatSync = realLstat;
      }
    };
    const simTmp = path.join(tmp, "ro-ostmp-posix");
    fs.mkdirSync(simTmp, { recursive: true });
    const envP = { ...ENV, TEMP: simTmp, TMP: simTmp, TMPDIR: simTmp };
    const foldersUnder = (d) => { const out = []; const walk = (x) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) if (e.isDirectory()) { out.push(path.join(x, e.name)); walk(path.join(x, e.name)); } }; walk(d); return out; };
    const r = fresh("posix-users");
    const owners = new Map();
    // another user (uid 2002) reviews first, writes nothing: clean — its folders stay
    const theirs = asUser(2002, owners, () => [start("ro-px-2002", "a1", r, undefined, envP), stop("ro-px-2002", "a1", r, false, undefined, envP)]);
    for (const d of foldersUnder(simTmp)) owners.set(path.resolve(d), 2002);
    // this user (uid 1001), another session: its review writes nothing either
    const mine = asUser(1001, owners, () => [start("ro-px-1001", "b1", r, undefined, envP), stop("ro-px-1001", "b1", r, false, undefined, envP)]);
    const names = fs.readdirSync(simTmp).sort();
    // a folder of another owner planted at THIS user's name (uid 3003's base): refused — no record, the stop VOID naming the folder
    const planted = path.join(simTmp, baseName(3003));
    fs.mkdirSync(planted, { recursive: true });
    owners.set(path.resolve(planted), 2002);
    const p3 = asUser(3003, owners, () => [start("ro-px-3003", "c1", r, undefined, envP), stop("ro-px-3003", "c1", r, false, undefined, envP)]);
    const p3rec = fs.readdirSync(planted).length;
    // a stop whose session never started (this user's base is there and theirs): "the record of its start is missing", never the folder
    const nostart = asUser(1001, owners, () => stop("ro-px-none", "d1", r, false, undefined, envP));
    const clean = git(r, "status", "--porcelain").stdout === "";
    all("1.45 RO (R1-HOOKS-2): POSIX — the record's base is one per user (dev-spec-readonly-<uid>): another account's review leaves this user's clean; a folder of another owner at this user's name is refused — the stop VOID, its reason and the user's line naming that folder, never \"the record of its start is missing\"; a session that never started still reads that (got " +
      js({ theirs, mine, names, p3: p3.map((x) => x && { decision: x.decision, reason: String(x.reason || "").slice(70, 300) }), p3rec, nostart: nostart && String(nostart.reason || "").slice(70, 200), clean }) + ")", {
      "the other user's review: clean": () => theirs[0] === null && theirs[1] === null,
      "this user's review: clean": () => mine[0] === null && mine[1] === null && clean,
      "one base per user": () => names.includes(baseName(2002)) && names.includes(baseName(1001)),
      "a foreign folder at this user's name: no record": () => p3[0] === null && p3rec === 0,
      "…its stop VOID, naming the folder": () => !!p3[1] && p3[1].decision === "block" && p3[1].reason.includes("its record folder " + planted + " is no folder of yours") &&
        String(p3[1].systemMessage || "").includes(planted) && !p3[1].reason.includes("the record of its start is missing"),
      "no start at all: the record missing": () => !!nostart && nostart.decision === "block" && nostart.reason.includes("the record of its start is missing") && !nostart.reason.includes("no folder of yours"),
    });
  }

  // R2R-4 (fix round 2, N5) — a record folder that is THERE but lstat can't read (EACCES — also ELOOP, ENOTDIR) is refused as such:
  // the stop VOID naming that folder, never "the record of its start is missing" (only a folder that is absent, ENOENT, reads so).
  // lstat stubbed in-process for the base alone (every platform).
  {
    const simTmp = path.join(tmp, "ro-ostmp-eacces");
    fs.mkdirSync(simTmp, { recursive: true });
    const envE = { ...ENV, TEMP: simTmp, TMP: simTmp, TMPDIR: simTmp };
    const base = path.resolve(path.join(simTmp, baseName()));
    const r = fresh("eacces");
    const realLstat = fs.lstatSync;
    let res;
    fs.lstatSync = function (p, o) {
      if (path.resolve(String(p)) === base) { const e = new Error("EACCES: permission denied, lstat '" + p + "'"); e.code = "EACCES"; throw e; }
      return realLstat.call(fs, p, o);
    };
    try { res = [start("ro-eacces", "e1", r, undefined, envE), stop("ro-eacces", "e1", r, false, undefined, envE)]; } finally { fs.lstatSync = realLstat; }
    all("1.45 RO (R2R-4, N5): a record folder lstat cannot read (EACCES) — the start writes no record, the stop is VOID naming that folder, never \"the record of its start is missing\" (got " +
      js(res.map((x) => x && { decision: x.decision, reason: String(x.reason || "").slice(0, 400) })) + ")", {
      "the start: no record": () => res[0] === null,
      "the stop VOID, naming the folder": () => !!res[1] && res[1].decision === "block" && res[1].reason.includes("its record folder " + base + " is no folder of yours") &&
        !res[1].reason.includes("the record of its start is missing"),
    });
  }

  // R1-HOOKS-3 (fix round 1) — an UNMERGED entry (porcelain v2 `u`): a merge left conflicted before the review's start; the reviewer
  // resolves the markers in the work tree (nothing staged) → VOID naming it (changed again); `git add` of the resolution → VOID (changed)
  {
    const conflicted = (r) => {
      git(r, "switch", "-q", "-c", "other"); put(path.join(r, "a.js"), "theirs\n"); git(r, "commit", "-qam", "theirs");
      git(r, "switch", "-q", "main"); put(path.join(r, "a.js"), "ours\n"); git(r, "commit", "-qam", "ours");
      const exit = git(r, "merge", "other").status;
      return { exit, unmerged: /^u [^\n]* a\.js$/m.test(git(r, "status", "--porcelain=v2").stdout) };
    };
    const exits = [];
    const u1 = review("u1", (r) => put(path.join(r, "a.js"), "resolved by the reviewer\n"), { setup: (r) => exits.push(conflicted(r)) });
    const u2 = review("u2", (r) => { put(path.join(r, "a.js"), "resolved\n"); git(r, "add", "a.js"); }, { setup: (r) => exits.push(conflicted(r)) });
    all("1.45 RO (R1-HOOKS-3): an unmerged path — its work tree edited during the review (no git add) voids it, naming it (changed again); git add of the resolution voids it (changed) (got " +
      js({ exits, u1: [u1.block, u1.reason.slice(70, 170)], u2: [u2.block, u2.reason.slice(70, 170)] }) + ")", {
      "the control: each merge left a.js unmerged before the start": () => exits.length === 2 && exits.every((e) => e.exit !== 0 && e.unmerged) && !!u1.taken && u1.taken.state === "fp" && !!u2.taken && u2.taken.state === "fp",
      "the work tree edited: VOID, changed again": () => said(u1, "a.js (changed again"),
      "git add: VOID, changed": () => said(u2, "a.js (changed)") && !u2.reason.includes("a.js (changed again"),
    });
  }

  // R15 — the words follow the project's language (VOID / UNCHECKED / Cause: stay English); EN's order is to run nothing
  {
    const pt = fresh("r15"); S.initProject(pt, ["core"], "pt"); git(pt, "add", "-A"); git(pt, "commit", "-qm", "pt");
    const x = review("r15pt", (r) => put(path.join(r, "a.js"), "x\n"), { repo: pt });
    const M = (l) => require("./lib/i18n.js").msg(l).readOnly;
    const langs = ["en", "pt", "pt-BR", "es"].map((l) => { try { return [l, M(l).blockReason("spec-reviewer", "a.js")]; } catch { return [l, ""]; } });
    all("1.45 RO (R15): the reason, the user's line and the note are in the project's language (PT here); the markers VOID —, UNCHECKED and Cause: are English in every language; EN asks to run nothing (got " +
      js({ reason: x.reason.slice(0, 160), user: x.user.slice(0, 100), note: x.note.slice(0, 120) }) + ")", {
      "PT": () => x.block && x.reason.startsWith("Verificação só de leitura do dev-spec: esta revisão é NULA (VOID)") && x.reason.includes("a.js (alterado)") && x.user.includes("essa revisão é nula") && x.note.includes("NULA (VOID)"),
      "the markers": () => langs.every(([, s]) => s.includes("`VOID — ") && s.includes("`Cause: <")) && ["en", "pt", "pt-BR", "es"].every((l) => M(l).controllerUnchecked("a", "b", "c").includes("UNCHECKED")),
      "EN: run nothing": () => langs[0][1].includes("Run nothing and write nothing more."),
    });
  }

  // R-INT1 (the integration's §5.1) — a background review meets the round's own writers. The autopilot holds while the reviewer runs
  // (no push; its stop's roadmap refresh waits too: no tracked file written), a tick of a task during the review voids it, the
  // notification turn carries the VOID note and the autopilot's carry-over in ONE answer, and the next stop pushes. (Fix round 1,
  // R1-MERGE-03: every chain is merged — the placeholder skip is gone; R1-HOOKS-5: the committed ROADMAP.md is one a refresh rewrites.)
  {
    {
      const PH = require(path.join(HOOKS, "prompt-hook.js")), STOP = require(path.join(HOOKS, "stop-hook.js")), HU = require(path.join(HOOKS, "hook-utils.js"));
      const RUN = 'node -e "process.exit(0)"';
      const p = path.join(tmp, "ro-int1");
      fs.mkdirSync(p, { recursive: true });
      git(p, "init", "-q"); git(p, "symbolic-ref", "HEAD", "refs/heads/main");
      S.initProject(p, ["core"], "en");
      const fdir = S.createFeature(p, "Billing", ["core"], "Invoices", undefined, "en").dir;
      const w = (rel, txt) => fs.writeFileSync(path.join(fdir, rel), txt);
      w("classification.md", "# Classification: Billing\n\n## Mode\nSpec\n\n## Active Tracks\ncore\n\n## Signals\n- none, plain feature\n\n## Blast Radius\nLow; one module.\n\n## Compliance Tags\nnone\n");
      w("requirements.md", "# Feature: Billing\n\n## Summary\nUsers pay their invoices.\n\n## User Stories (prioritized — each independently testable)\n\n### US-1 (P1 — MVP): Pay\n" +
        "**As a** user, **I want** to pay, **so that** my invoice is settled.\n**Why P1:** nothing works without it.\n**Independent Test:** Can be fully tested by paying and delivers a receipt, without the other stories.\n\n" +
        "#### Acceptance Criteria (EARS)\n1. **US-1.AC-1** — WHEN the user submits a valid card THE SYSTEM SHALL charge it\n2. **US-1.AC-2** — IF the card is declined THEN THE SYSTEM SHALL show an error\n\n" +
        "## Success Criteria (measurable, technology-agnostic)\n- **SC-001** — 95% of payments complete in under 2 seconds\n\n## Edge Cases & Error Handling\n- **EC-1** — Expired card: show the expiry message\n\n" +
        "## Non-Functional Requirements\n- **NFR-1** — p95 latency under 300 ms\n\n## Out of Scope\n- Refund disputes\n\n## Assumptions\n- Users already have accounts\n");
      w("design.md", "# Design: Billing\n\n## Overview\nA form posts to /pay; the server charges the card.\n\n## Architecture\nThe web app calls the payment service.\n\n## Data Models\nInvoice { id, amount }\n\n" +
        "## API Contracts\nPOST /pay returns 200 or 402.\n\n## Security Considerations\nCards never touch our servers.\n\n## Error Handling\nA declined card gives 402.\n\n## Testing Strategy\n- Unit tests for the handler.\n\n" +
        "## Constitution Check\n- [x] Simplicity — complies\n\n## Complexity Tracking\nNone.\n");
      w("tasks.md", ["# Tasks: Billing", "", "## Phase 1", "", "- [ ] 1. [US1] Charge the card", "  - _Requirements: US-1.AC-1_", "  - _Verify: " + RUN + "_",
        "- [ ] 2. [US1] Show the decline", "  - _Requirements: US-1.AC-2_", "  - _Verify: " + RUN + "_", "**Checkpoint:** US-1 works.", ""].join("\n"));
      S.approvePhase(p, "billing", null, "t", { through: "tasks" });
      // a committed ROADMAP.md the refresh REWRITES (still generated: its marker heads it) — a refresh at the hold would change its bytes
      const ROADMAP = path.join(p, ".specs", "ROADMAP.md");
      fs.appendFileSync(ROADMAP, "\nA line the next refresh drops.\n");
      git(p, "add", "-A"); git(p, "commit", "-qm", "billing planned");
      const sid = "ro-int1", pid1 = "int1-p1", pid2 = "int1-p2";
      const grantOf = () => { try { return JSON.parse(fs.readFileSync(inCtx(ENV, () => HU.sessionFlagFile("autopilot", sid)), "utf8")); } catch { return null; } };
      const ups = (pid, prompt) => js({ session_id: sid, hook_event_name: "UserPromptSubmit", cwd: p, prompt_id: pid, prompt });
      const inHook = (mod, raw) => inCtx(ENV, () => { try { return mod.decide(raw); } catch (e) { return { threw: String(e && e.message) }; } });
      const stopAt = (pid, bg) => inHook(STOP, js({ session_id: sid, hook_event_name: "Stop", cwd: p, prompt_id: pid, stop_hook_active: false,
        last_assistant_message: "The reviewer is running; its report comes next.", background_tasks: bg }));
      const tracked = () => git(p, "status", "--porcelain=v2", "-uall").stdout;
      // 1. the grant; 2. a background reviewer starts
      const granted = inHook(PH, ups(pid1, "/executeTask billing --autopilot"));
      const grant1 = grantOf();
      start(sid, "rev1", p);
      // 3 + 4. a Stop while it runs, with a save stamp pending: no push, the grant kept, no tracked file written
      S.markRoadmapStale(p);
      const tracksRoadmap = git(p, "ls-files", ".specs/ROADMAP.md").stdout.trim() === ".specs/ROADMAP.md";
      const would = S.staleGeneratedText(p, "ROADMAP.md"); // what a refresh would write now — never the committed bytes
      const rewrites = typeof would === "string" && would !== "" && would !== fs.readFileSync(ROADMAP, "utf8");
      const before = tracked();
      const hold = stopAt(pid1, [{ id: "rev1", type: "subagent", status: "running", description: "review task 1", agent_type: AGENT }]);
      const after = tracked(), held = grantOf();
      // 5. a tick of a task while the review runs (a tracked .state.json changes); 6. the reviewer stops: VOID
      const ticked = S.completeTask(p, "billing", 1, { command: RUN, exitCode: 0, summary: "ok" });
      const voided = stop(sid, "rev1", p);
      // 7. the notification turn: RO's VOID note and the autopilot's carry-over in one answer; 8. the next stop pushes
      const notified = inHook(PH, ups(pid2, "<task-notification>\n<task-id>rev1</task-id>\n<status>completed</status>"));
      const carried = grantOf();
      const push = stopAt(pid2, []);
      all("1.45 RO (R-INT1): under the autopilot, a Stop while a background reviewer runs holds — no push, the grant kept, its roadmap refresh waits (no tracked file written) —; a tick during the review voids it (the block); the notification turn answers RO's VOID note with the autopilot's carry-over; the next stop pushes (got " +
        js({ granted: !!granted, grant1: grant1 && [grant1.feature, grant1.prompt], hold, same: before === after, held: held && [held.prompt, held.bg], ticked: ticked && ticked.ok, voided: voided && [voided.decision, (voided.reason || "").slice(70, 160)],
          notified: notified && noteOf(notified).slice(0, 120), carried: carried && carried.prompt, push: push && Object.keys(push) }) + ")", {
        "the grant": () => !!grant1 && grant1.feature === "billing" && grant1.prompt === pid1,
        "the hold: no push, the grant kept": () => hold === null && !!held && held.prompt === pid1,
        "the control: a refresh now would rewrite the tracked ROADMAP.md": () => tracksRoadmap && rewrites,
        "the hold: no tracked file written": () => before === after,
        "a tick during the review voids it": () => !!ticked && ticked.ok === true && !!voided && voided.decision === "block" && voided.reason.includes(".specs/billing/") && voided.reason.includes("(changed)"),
        "one answer: the VOID note and the carry-over": () => /\(agent rev1\) is VOID/.test(noteOf(notified)) && !!carried && carried.prompt === pid2,
        "the next stop pushes": () => !!push && !!push.hookSpecificOutput && typeof push.hookSpecificOutput.additionalContext === "string" && push.decision === undefined,
      });
    }
  }

  // The integration's grep row (§5.1): each writer this round adds to the controller's flow holds its "no review is running" clause —
  // LG's redo bullet and finish step 2's edge case, FIN's base merge, E2E's pass — read where its own words are, and RO's own rule
  // stays. Every chain is merged (fix round 1, R1-MERGE-03): a missing anchor FAILS, as a missing clause does — never a skip. And the
  // model-facing texts that tell the controller to write a tracked file (R1-HOOKS-4): the evidence gate's "record that run"
  // (spec_complete_task) and its project checks' (spec_finish {evidence}), the away deny's spec_decide — each waits for every review.
  {
    const norm = (f) => { try { return fs.readFileSync(path.join(__dirname, "..", f), "utf8").replace(/\s+/g, " "); } catch { return ""; } };
    const SE = norm("skills/dev-spec-driven/references/subagent-execution.md"), FIN = norm("commands/spec-finish.md");
    const near = (text, anchor, clause) => { const at = text.indexOf(anchor); return at < 0 ? "anchor missing" : text.slice(at, at + 700).includes(clause); };
    // the clause each language's texts carry (en / pt / es; pt-BR is derived from pt)
    const BACK = { en: "after every review is back", pt: "depois de todas as revisões voltarem", "pt-BR": "depois de todas as revisões voltarem", es: "después de que vuelvan todas las revisiones" };
    const texts = (l) => { try { const M = S.msg(l); return { tasks: M.stopGate.todoTasks("f", 1), suite: M.stopGate.todoSuite("f"), away: M.autopilot.awayDeny() }; } catch { return {}; } };
    const writers = {
      "LG's redo bullet": near(SE, "**Round 3 — redo from BASE", "only when no review is running"),
      "LG's edge case (spec-finish step 2)": near(FIN, "its edge case", "after every review is back"),
      "FIN's base merge (spec-finish step 1)": near(FIN, "merge `<base>` into the branch now", "only when no review is running"),
      "E2E's pass": near(SE, "**The e2e pass**", "after every review is back"),
    };
    for (const l of Object.keys(BACK)) {
      const t = texts(l);
      writers["the evidence gate's spec_complete_task (" + l + ")"] = typeof t.tasks === "string" && t.tasks.includes("spec_complete_task") && t.tasks.includes(BACK[l]);
      writers["the evidence gate's spec_finish {evidence} (" + l + ")"] = typeof t.suite === "string" && t.suite.includes("spec_finish {evidence}") && t.suite.includes(BACK[l]);
      writers["the away deny's spec_decide (" + l + ")"] = typeof t.away === "string" && t.away.includes("spec_decide") && t.away.includes(BACK[l]);
    }
    const own = SE.includes("While a reviewer or verifier you dispatched runs, write nothing outside `.specs/<feature>/.execution/`") && SE.includes("in a wave, tick after every running review is back");
    all("1.45 RO (§5.1 grep): every writer of the round holds its \"no review is running\" clause — its anchor missing fails too —, the evidence gate's and the away deny's tracked writes wait for every review (en / pt / pt-BR / es); RO's own rule — write nothing outside .execution/ while one runs, tick after every running review is back — stays (got " +
      js({ writers, own }) + ")", {
      "RO's own rule": () => own,
      "each writer holds its clause": () => Object.values(writers).every((v) => v === true),
    });
  }

  // ---- 1.46 RO: RU (the bytes of the untracked files that existed at the start), F5 (a removed record folder keeps its VOID), the
  // controllerVoid clause (RU8) and this chain's admission table (INTEGRATION §3.9). The files the clocks and the counts key on live
  // in UDIR. The clocks are EVENT-keyed — the hook's clock jumps once it READS a file of UDIR — never a count of its clock calls
  // (that count moves with the hook samples `git init` writes: 14 on Windows / trixie, 13 on bookworm / alpine). The reads are
  // counted with fsCalls under UDIR's REAL path: the hook joins onto git's toplevel, the long spelling (an 8.3 alias counts 0).
  {
    const UDIR = "ru-untracked";
    const uPut = (r, names) => names.forEach((nm) => put(path.join(r, UDIR, nm), "u " + nm + "\n"));
    const readsUnder = (r, fn) => { let out; const c = fsCalls(fs.realpathSync.native(path.join(r, UDIR)) + path.sep, () => { out = fn(); }); return { out, reads: c.readFileSync || 0 }; };
    const jumpAtFirstRead = (jump) => {
      let seen = false;
      return {
        seen: () => seen,
        run: (fn) => {
          const real = fs.readFileSync;
          fs.readFileSync = function (p, ...rest) { if (typeof p === "string" && p.includes(path.sep + UDIR + path.sep)) seen = true; return real.call(this, p, ...rest); };
          try { return fn(() => (seen ? jump : 0)); } finally { fs.readFileSync = real; }
        },
      };
    };
    const hasKey = (fp, k) => !!fp && !!fp.untracked && typeof fp.untracked === "object" && Object.prototype.hasOwnProperty.call(fp.untracked, k);
    const wip = (r, text) => put(path.join(r, "wip.js"), text);
    const W1 = "export const x = 1;\n";
    // RU1 — an untracked file of the start, its bytes changed: other bytes, appended, truncated, other bytes with the mtime put back,
    // a file inside an untracked folder. RU2 — same bytes, a touch: clean. RU6 — an ignored file: clean, never in the map.
    const ru1 = {
      a: review("ru1a", (r) => wip(r, "export const x = 2;\n"), { setup: (r) => wip(r, W1) }),
      b: review("ru1b", (r) => fs.appendFileSync(path.join(r, "wip.js"), "// more\n"), { setup: (r) => wip(r, W1) }),
      c: review("ru1c", (r) => fs.writeFileSync(path.join(r, "wip.js"), ""), { setup: (r) => wip(r, W1) }),
      d: review("ru1d", (r) => { const f = path.join(r, "wip.js"), st = fs.statSync(f); fs.writeFileSync(f, "export const x = 9;\n"); fs.utimesSync(f, st.atime, st.mtime); }, { setup: (r) => wip(r, W1) }),
      e: review("ru1e", (r) => put(path.join(r, "junk", "one.txt"), "edited"), { setup: (r) => put(path.join(r, "junk", "one.txt"), "1") }),
    };
    const pathOf = { a: "wip.js", b: "wip.js", c: "wip.js", d: "wip.js", e: "junk/one.txt" };
    const ru2 = {
      same: review("ru2a", (r) => wip(r, W1), { setup: (r) => wip(r, W1) }),
      touch: review("ru2b", (r) => touchAt(path.join(r, "wip.js")), { setup: (r) => wip(r, W1) }),
    };
    const ru6 = review("ru6", (r) => put(path.join(r, "ignored", "cache.bin"), "y"), { setup: (r) => { put(path.join(r, "ignored", "cache.bin"), "x"); wip(r, W1); } });
    all("1.46 RO (RU1 / RU2 / RU6): an untracked file that existed at the start, its bytes changed during the review — other bytes, appended, truncated, other bytes with the mtime put back, a file in an untracked folder — voids it, naming it (untracked file changed); the same bytes or a touch is no change; an ignored file is never read nor compared (got " +
      js({ ru1: Object.fromEntries(Object.entries(ru1).map(([k, x]) => [k, [x.block, x.reason.slice(70, 150), x.takenFp && Object.keys(x.takenFp.untracked || {})]])),
        ru2: Object.fromEntries(Object.entries(ru2).map(([k, x]) => [k, [x.stop, x.note.slice(0, 60)]])), ru6: [ru6.stop, ru6.takenFp && ru6.takenFp.untracked] }) + ")", {
      "RU1: each edit → VOID naming it, in the reason and the note": () => Object.entries(ru1).every(([k, x]) => x.block && x.reason.includes(pathOf[k] + " (untracked file changed)") &&
        x.note.includes(pathOf[k] + " (untracked file changed)") && /is VOID/.test(x.note)),
      "RU1: the start took the fingerprint with that file's bytes": () => Object.entries(ru1).every(([k, x]) => !!x.taken && x.taken.state === "fp" && hasKey(x.takenFp, pathOf[k])),
      "RU2: the same bytes, a touch → silent, no note, the record gone": () => Object.entries(ru2).every(([k, x]) => x.stop === null && x.note === "" && hasKey(x.takenFp, "wip.js") &&
        recordOf("ro-" + (k === "same" ? "ru2a" : "ru2b"), "ag-" + (k === "same" ? "ru2a" : "ru2b")) === null),
      "RU6: an ignored file edited → silent, and never in the map": () => ru6.stop === null && ru6.note === "" && hasKey(ru6.takenFp, "wip.js") &&
        !Object.keys(ru6.takenFp.untracked).some((k) => k.startsWith("ignored/")),
    });

    // RU3 / RU4c — a start whose budget runs out INSIDE the untracked files (the clock jumps past START_MS at its first untracked read)
    // keeps names only: state fp (never unchecked), no `untracked` key; an edit of one then reads clean (the stated degrade, 1.45's
    // reading), its stop reads none of them; a new file still voids (added)
    const degraded = (name, change) => {
      const r = fresh(name), sid = "ro-" + name, id = "ag-" + name;
      uPut(r, ["a.txt", "b.txt", "c.txt"]);
      const clk = jumpAtFirstRead(RO.START_MS + 1);
      const s = clk.run((clock) => start(sid, id, r, { clock }));
      const taken = recordOf(sid, id), fp = fpOf(sid, id);
      change(r);
      const { out: t, reads } = readsUnder(r, () => stop(sid, id, r));
      return { s, seen: clk.seen(), taken, fp, t, reads, note: noteOf(post(sid, id)) };
    };
    const d1 = degraded("ru3-edit", (r) => put(path.join(r, UDIR, "b.txt"), "edited\n"));
    const d2 = degraded("ru3-new", (r) => put(path.join(r, UDIR, "new.txt"), "n\n"));
    all("1.46 RO (RU3 / RU4c): a start that runs out of budget inside the untracked files keeps their names only — state fp, never UNCHECKED, no `untracked` key —; an edit of one then reads clean (the degrade, as 1.45) and that stop reads none of them; a new untracked file still voids (got " +
      js({ d1: { s: d1.s, seen: d1.seen, state: d1.taken && d1.taken.state, keys: d1.fp && Object.keys(d1.fp), t: d1.t, reads: d1.reads, note: d1.note.slice(0, 80) }, d2: { seen: d2.seen, t: d2.t && d2.t.decision, reason: d2.t && String(d2.t.reason).slice(70, 160) } }) + ")", {
      "the clock jumped inside the untracked files (the start read one)": () => d1.seen && d2.seen,
      "the start: silent, state fp, never unchecked": () => d1.s === null && !!d1.taken && d1.taken.state === "fp" && !!d2.taken && d2.taken.state === "fp",
      "the fingerprint holds no untracked key (names only)": () => !!d1.fp && !!d1.fp.entries && !("untracked" in d1.fp) && !!d2.fp && !("untracked" in d2.fp),
      "an edit of one reads clean (the degrade)": () => d1.t === null && d1.note === "",
      "RU4c: that stop reads none of them": () => d1.reads === 0,
      "a new untracked file still voids": () => !!d2.t && d2.t.decision === "block" && d2.t.reason.includes(UDIR + "/new.txt (new, untracked)"),
    });

    // RU4 — a COUNT, never a time: the start reads each untracked file once; a first stop after 20 new untracked files reads the
    // start's 3, never the 20; the later stop (sent back once) the start's 3 again
    const r4 = fresh("ru4");
    uPut(r4, ["a.txt", "b.txt", "c.txt"]);
    const s4 = readsUnder(r4, () => start("ro-ru4", "c1", r4));
    uPut(r4, Array.from({ length: 20 }, (_, k) => "n" + String(k).padStart(2, "0") + ".txt"));
    const t4 = readsUnder(r4, () => stop("ro-ru4", "c1", r4));
    const t4b = readsUnder(r4, () => stop("ro-ru4", "c1", r4, true));
    post("ro-ru4", "c1");
    all("1.46 RO (RU4): the reads, counted under the untracked folder's real path — the start reads each of its 3 untracked files once; a stop after 20 new untracked files reads the start's 3, never the 20 (they void as added); the later stop reads the same 3 (got " +
      js({ start: s4.reads, stop: t4.reads, later: t4b.reads, first: t4.out && t4.out.decision, laterOut: t4b.out }) + ")", {
      "the start: 3": () => s4.out === null && s4.reads === 3,
      "the first stop: 3, the 20 new ones voiding as added": () => t4.reads === 3 && !!t4.out && t4.out.decision === "block" && t4.out.reason.includes(UDIR + "/n00.txt (new, untracked)"),
      "the later stop: 3, never a block": () => t4b.reads === 3 && t4b.out === null,
    });

    // RU5 — a good start (3 untracked files read), then a stop whose budget runs out INSIDE them (the clock jumps past STOP_MS at its
    // first untracked read): unfinished → VOID, never a clean read
    const r5 = fresh("ru5");
    uPut(r5, ["a.txt", "b.txt", "c.txt"]);
    start("ro-ru5", "t1", r5);
    const fp5 = fpOf("ro-ru5", "t1");
    const clk5 = jumpAtFirstRead(RO.STOP_MS + 1);
    const t5 = clk5.run((clock) => stop("ro-ru5", "t1", r5, false, { clock }));
    const n5 = noteOf(post("ro-ru5", "t1"));
    all("1.46 RO (RU5): a stop that runs out of its 7 s inside the untracked files is unfinished — VOID (the check at its stop did not finish), never clean (got " +
      js({ keys: fp5 && fp5.untracked && Object.keys(fp5.untracked), seen: clk5.seen(), t5: t5 && [t5.decision, String(t5.reason).slice(70, 200)], n5: n5.slice(0, 120) }) + ")", {
      "the start read the 3": () => !!fp5 && !!fp5.untracked && Object.keys(fp5.untracked).length === 3,
      "the clock jumped inside the untracked files (the stop read one)": () => clk5.seen(),
      "VOID, unfinished": () => !!t5 && t5.decision === "block" && t5.reason.includes("the check at its stop did not finish") && /is VOID/.test(n5),
    });

    // RU7 — an untracked link to a folder outside the tree, retargeted to another folder with other bytes behind it → VOID (POSIX:
    // `link:<target>` changes; Windows: git lists the files behind a junction, and their bytes change)
    const A7 = path.join(tmp, "ru7-A"), B7 = path.join(tmp, "ru7-B");
    put(path.join(A7, "x.txt"), "A\n"); put(path.join(B7, "x.txt"), "B\n");
    const link = (target, at) => fs.symlinkSync(target, at, WIN ? "junction" : "dir");
    const unlinkDir = (at) => { try { fs.unlinkSync(at); } catch { fs.rmdirSync(at); } };
    let linkable = true;
    try { const at = path.join(tmp, "ru7-probe"); link(A7, at); unlinkDir(at); } catch { linkable = false; }
    if (!linkable) skip("1.46 RO (RU7): an untracked link retargeted voids the review", "no folder link can be made here");
    else {
      const x = review("ru7", (r) => { unlinkDir(path.join(r, "jn")); link(B7, path.join(r, "jn")); }, { setup: (r) => link(A7, path.join(r, "jn")) });
      const keys = x.takenFp && x.takenFp.untracked ? Object.keys(x.takenFp.untracked) : [];
      all("1.46 RO (RU7): an untracked link to a folder outside the tree, retargeted to one with other bytes behind it, voids the review — POSIX by the link's target, Windows by the files git lists behind the junction (got " +
        js({ keys, block: x.block, reason: x.reason.slice(70, 170) }) + ")", {
        "the start took the link (or what git lists behind it)": () => keys.some((k) => k === "jn" || k.startsWith("jn/")),
        "the retarget → VOID naming it": () => x.block && /jn(\/x\.txt)? \(untracked file changed\)/.test(x.reason) && /is VOID/.test(x.note),
      });
    }

    // RU8 + the round's admission table (INTEGRATION §3.9, lesson 16) — the controllerVoid clause in every language: a path untracked at
    // the start can't be restored from git either ("as at HEAD" would read "delete it"); the new words (change.edited) and the note
    // that carries them admit nothing on the stop gate, and after a done claim with a tick lacking evidence each is still sent back
    const I18N = require("./lib/i18n.js");
    const CLAUSE = { en: "a path that was already modified, or untracked, then can't be restored from git: ask the user",
      pt: "um caminho que já estava modificado, ou não seguido, então não se repõe a partir do git", es: "una ruta que ya estaba modificada, o sin seguimiento, entonces no se restaura desde git" };
    CLAUSE["pt-BR"] = CLAUSE.pt;
    const EDITED = { en: "wip.js (untracked file changed)", pt: "wip.js (ficheiro não seguido alterado)", "pt-BR": "wip.js (arquivo não seguido alterado)", es: "wip.js (fichero sin seguimiento cambiado)" };
    const LANGS = ["en", "pt", "pt-BR", "es"];
    // the argument table: every string this chain adds or changes, with the arguments it takes (completeness: arity = the table's)
    // (a missing key fails its row by its label, never the file by a throw)
    const editedOf = (M) => { try { return M.change.edited("wip.js"); } catch { return "wip.js"; } };
    const ARGS = { "change.edited": () => ["wip.js"], controllerVoid: (M) => ["spec-reviewer", "ag-ru", "abc1234", editedOf(M)] };
    const fnOf = (M, key) => key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), M);
    const pa = path.join(tmp, "ro-admit");
    S.initProject(pa, ["core"], "en");
    const fa = S.createFeature(pa, "Billing", ["core"], "", undefined, "en");
    const RUN = 'node -e "process.exit(0)"';
    fs.writeFileSync(path.join(fa.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: " + RUN + "_\n- [ ] 2. [US1] Refund\n  - _Verify: " + RUN + "_\n**Checkpoint:** US-1 works.\n");
    S.completeTask(pa, "billing", 1, { summary: "by hand" }); // ticked without its run: a done claim is sent back
    S.completeTask(pa, "billing", 2, { summary: "by hand" });
    const claim = "Checkpoint US-1 reached.\n\n- Tasks done: 1 and 2, both reviewed clean (0 fix rounds).\n- All tests pass.";
    const sentBack = (m) => { const r = S.stopCheck(pa, { message: m }); return r.block === true && r.why === "unverified"; };
    const rows = [];
    for (const l of LANGS) {
      // (the arity is read on the written file: pt-BR's functions are pt's, wrapped by the derivation — `(...a)`, arity 0)
      const M = I18N.msg(l).readOnly, written = I18N.msg(l === "pt-BR" ? "pt" : l).readOnly;
      for (const [key, argsOf] of Object.entries(ARGS)) {
        const fn = fnOf(M, key), args = argsOf(M), wfn = fnOf(written, key);
        let line = "";
        try { line = fn(...args); } catch { line = ""; }
        rows.push({ l, key, arity: typeof wfn === "function" ? wfn.length : -1, args: args.length, holds: args.every((a) => line.includes(a)), line,
          admits: S.stopClaims(line).admitted, sent: sentBack(claim + "\n\n" + line) });
      }
    }
    const voidOf = (l) => (rows.find((x) => x.l === l && x.key === "controllerVoid") || {}).line || "";
    all("1.46 RO (RU8 + §3.9): controllerVoid says an untracked path can't be restored from git either (en / pt / pt-BR / es), change.edited words the new kind; every string of this chain's argument table — each language, each argument in place — admits nothing, and after a done claim with a tick lacking evidence each is still sent back (got " +
      js({ bad: rows.filter((x) => x.admits || !x.sent || !x.holds || x.arity !== x.args).map((x) => [x.l, x.key, x.arity, x.admits, x.sent, x.holds]), clauses: LANGS.map((l) => voidOf(l).includes(CLAUSE[l])) }) + ")", {
      "RU8: the clause in every language": () => LANGS.every((l) => voidOf(l).includes(CLAUSE[l])),
      "change.edited's words in every language": () => LANGS.every((l) => (rows.find((x) => x.l === l && x.key === "change.edited") || {}).line === EDITED[l]),
      "the table is complete: every language, every key, its arity and each argument in place": () => rows.length === LANGS.length * Object.keys(ARGS).length && rows.every((x) => x.arity === x.args && x.holds),
      "the control: the claim alone is sent back": () => sentBack(claim),
      "none admits": () => rows.every((x) => x.admits === false),
      "each, after the claim: still sent back": () => rows.every((x) => x.sent),
    });

    // RS2b / RS2c / RS2d (F5) — the record folder removed during a review: the stop re-creates it to leave its VOID, so the
    // controller's note says VOID (1.45 blocked and the note said nothing). A folder replaced by a link is never written through.
    const rb = fresh("rs2b");
    start("ro-rs2b", "f1", rb);
    const tookB = recordOf("ro-rs2b", "f1");
    fs.rmSync(sessionDir("ro-rs2b"), { recursive: true, force: true });
    const rs2b = stop("ro-rs2b", "f1", rb);
    const rs2bNote = noteOf(post("ro-rs2b", "f1"));
    // (the whole base: its own OS temp folder, so the file's other records stay)
    const tmpC = path.join(tmp, "ro-ostmp-rs2c");
    fs.mkdirSync(tmpC, { recursive: true });
    const envC = { ...ENV, TEMP: tmpC, TMP: tmpC, TMPDIR: tmpC };
    const rc = fresh("rs2c");
    start("ro-rs2c", "f2", rc, undefined, envC);
    const baseC = path.join(tmpC, baseName()), tookC = fs.existsSync(baseC);
    fs.rmSync(baseC, { recursive: true, force: true });
    const rs2c = stop("ro-rs2c", "f2", rc, false, undefined, envC);
    const rs2cNote = noteOf(decideIn(js({ session_id: "ro-rs2c", hook_event_name: "PostToolUse", tool_name: "Agent", tool_input: { subagent_type: "spec-reviewer" },
      tool_response: { status: "completed", agentId: "f2", agentType: AGENT } }), undefined, envC));
    // (the session folder replaced by a link to a victim folder)
    const rd = fresh("rs2d"), victim = path.join(tmp, "ro-rs2d-victim");
    fs.mkdirSync(victim, { recursive: true });
    start("ro-rs2d", "f3", rd);
    fs.rmSync(sessionDir("ro-rs2d"), { recursive: true, force: true });
    let linkedD = true;
    try { link(victim, sessionDir("ro-rs2d")); } catch { linkedD = false; }
    const rs2d = linkedD ? stop("ro-rs2d", "f3", rd) : null;
    const inVictim = fs.readdirSync(victim);
    if (linkedD) { try { unlinkDir(sessionDir("ro-rs2d")); } catch { /* the suite's tmp goes anyway */ } }
    const missing = "the record of its start is missing";
    all("1.46 RO (RS2b / RS2c / RS2d, F5): the session folder or the whole base removed during a review — the stop blocks (as 1.45) AND re-creates the folder to leave its VOID, so the controller's note says it; a session folder replaced by a link is refused, nothing written through it (got " +
      js({ rs2b: rs2b && rs2b.decision, rs2bNote: rs2bNote.slice(0, 160), tookC, rs2c: rs2c && rs2c.decision, rs2cNote: rs2cNote.slice(0, 160), linkedD, rs2d: rs2d && [rs2d.decision, String(rs2d.reason).slice(70, 200)], inVictim }) + ")", {
      "the controls: each start wrote its record": () => !!tookB && tookB.state === "fp" && tookC,
      "RS2b: the session folder removed → block, and the note VOID": () => !!rs2b && rs2b.decision === "block" && rs2b.reason.includes(missing) && /is VOID/.test(rs2bNote) && rs2bNote.includes(missing),
      "RS2c: the base removed → block, and the note VOID": () => !!rs2c && rs2c.decision === "block" && rs2c.reason.includes(missing) && /is VOID/.test(rs2cNote) && rs2cNote.includes(missing),
      "RS2d: a linked folder → refused (VOID naming it), the victim untouched": () => !linkedD || (!!rs2d && rs2d.decision === "block" && rs2d.reason.includes("is no folder of yours") && inVictim.length === 0),
    });
    if (!linkedD) skip("1.46 RO (RS2d): a session folder replaced by a link is never written through", "no folder link can be made here");

    // 1.46 fix round 1 (R1-HOOKS-02): the VOID note gives the restore advice — and the HEAD the paths go back to — only when it names
    // what moved. F5's note (the record missing: no HEAD to name, no path) and a stop that could not read the repository (RU5) name
    // nothing to put back: no "(HEAD ?)", no "put those paths back"; a note naming a path (RU1) keeps both. The words in every
    // language, and the short form through the stop gate's admission reader (lesson 16).
    const RESTORE = { en: "put those paths back", pt: "repõe esses caminhos", "pt-BR": "repõe esses caminhos", es: "deja esas rutas" };
    RESTORE["pt-BR"] = (() => { try { return I18N.toPtBr(RESTORE.pt); } catch { return RESTORE.pt; } })();
    const SHORT = { en: "Dispatch a fresh spec-reviewer; the same voiding the next review too → stop and ask the user.",
      pt: "Volta a despachar um spec-reviewer novo; se a revisão seguinte também for anulada, pára e pede ao utilizador que decida.",
      es: "Despacha un spec-reviewer nuevo; si la siguiente revisión también se anula → para y pregunta al usuario." };
    SHORT["pt-BR"] = (() => { try { return I18N.toPtBr(SHORT.pt); } catch { return SHORT.pt; } })();
    const noPath = LANGS.map((l) => {
      const M = I18N.msg(l).readOnly;
      let line = "";
      try { line = M.controllerVoid("spec-reviewer", "ag-f5", null, M.why.noRecord); } catch { line = ""; }
      return { l, line, short: line.endsWith(" " + SHORT[l]), noHead: line.length > 0 && !/HEAD/.test(line), noRestore: !line.includes(RESTORE[l]) && !line.includes(CLAUSE[l]),
        admits: S.stopClaims(line).admitted, sent: sentBack(claim + "\n\n" + line) };
    });
    const ru1Note = ru1.a.note;
    // (fix round 2, R2-REST-05 — RH1) a refused record folder: the record's base a link to a real folder (0700) holding the session's
    // folder — the start refuses (no record), the stop leaves a VOID naming the refused base, the controller's note reads it: a reason
    // nothing was compared, never what moved (its own OS temp folder, as RS2c's)
    const tmpF = path.join(tmp, "ro-ostmp-rh1");
    fs.mkdirSync(tmpF, { recursive: true });
    const envF = { ...ENV, TEMP: tmpF, TMP: tmpF, TMPDIR: tmpF };
    const realF = path.join(tmpF, "real-base"), sidF = "ro-rh1";
    fs.mkdirSync(path.join(realF, require("crypto").createHash("sha1").update(sidF).digest("hex").slice(0, 16)), { recursive: true, mode: 0o700 });
    fs.chmodSync(realF, 0o700);
    let linkedF = true;
    try { link(realF, path.join(tmpF, baseName())); } catch { linkedF = false; }
    const rf = fresh("rh1");
    const startF = linkedF ? start(sidF, "fh1", rf, undefined, envF) : null;
    const stopF = linkedF ? stop(sidF, "fh1", rf, false, undefined, envF) : null;
    const folderNote = linkedF ? noteOf(decideIn(js({ session_id: sidF, hook_event_name: "PostToolUse", tool_name: "Agent", tool_input: { subagent_type: "spec-reviewer" },
      tool_response: { status: "completed", agentId: "fh1", agentType: AGENT } }), undefined, envF)) : "";
    if (linkedF) { try { unlinkDir(path.join(tmpF, baseName())); } catch { /* the suite's tmp goes anyway */ } }
    if (!linkedF) skip("1.46 fix round 2 (R2-REST-05): a refused record folder's VOID note — no HEAD, no restore advice", "no folder link can be made here");
    all("1.46 fix round 1 (R1-HOOKS-02): the VOID note's restore advice and its HEAD only when the note names what moved — F5's (the record missing), a refused record folder's (fix round 2, R2-REST-05) and an unfinished stop's say neither, never \"(HEAD ?)\"; a note naming a path keeps both; the short form in en / pt / pt-BR / es admits nothing, and after a done claim with a tick lacking evidence it is still sent back (got " +
      js({ rs2bNote: rs2bNote.slice(0, 400), n5: n5.slice(0, 400), ru1Note: ru1Note.slice(0, 300), linkedF, startF, stopF: stopF && [stopF.decision, String(stopF.reason || "").slice(0, 160)], folderNote: folderNote.slice(0, 400),
        noPath: noPath.filter((x) => !x.short || !x.noHead || !x.noRestore || x.admits || !x.sent) }) + ")", {
      "a refused record folder (R2-REST-05): the stop blocks naming it, the note VOID, no HEAD, no restore advice, a fresh review": () => !linkedF ||
        (!!stopF && stopF.decision === "block" && String(stopF.reason).includes("is no folder of yours") && folderNote.includes("is no folder of yours") &&
          /is VOID/.test(folderNote) && !/HEAD/.test(folderNote) && !folderNote.includes(RESTORE.en) && !folderNote.includes(CLAUSE.en) && folderNote.endsWith(" " + SHORT.en)),
      "F5 (RS2b / RS2c): VOID, no HEAD, no restore advice, a fresh review": () => [rs2bNote, rs2cNote].every((n) => /is VOID/.test(n) && !/HEAD/.test(n) && !n.includes(RESTORE.en) && n.endsWith(" " + SHORT.en)),
      "an unfinished stop (RU5): VOID, no restore advice": () => /is VOID/.test(n5) && !n5.includes(RESTORE.en) && n5.endsWith(" " + SHORT.en),
      "a note naming a path (RU1): its HEAD and the restore advice": () => /is VOID/.test(ru1Note) && /\(HEAD [0-9a-f]{7}\)/.test(ru1Note) && ru1Note.includes(RESTORE.en) && ru1Note.includes(CLAUSE.en),
      "every language: the short form, no HEAD, no restore advice": () => noPath.length === 4 && noPath.every((x) => x.short && x.noHead && x.noRestore),
      "none admits; each, after the claim, still sent back": () => noPath.every((x) => x.admits === false && x.sent),
    });
  }
};
