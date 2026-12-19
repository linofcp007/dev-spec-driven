"use strict";
// Guards and hooks — 1.46 the guards' floor (RATCHET). A .specs/roadmap.json rolled back by git (a reset, a checkout, a stash, an older
// commit) or restored by hand lowered the approval guard, the edit guard and the evidence mode: each repository now keeps, per project,
// the strictest settings it has seen — and the full revocations made at ask / deny — in a record git never writes, <its common git
// dir>/.specs/roadmap.json (mcp/lib/probe.js gitSites · siteRecordRead · ratchetEntryOf — the hooks' reading and the engine's; engine/
// guards.js guardFloor, raiseFloor, setFloor, recordRevocation; state.js stateData's revocationCut). Only the user's own `init` lowers
// it, per clone. Each row names the mutation of the chain's list it kills (M1–M36; M18 POSIX only); docs/maintainers/
// claude-code-integration.md → The floor. Every repository here is a throwaway one under tmp, git's global / system config isolated.

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

exports.run = async ({ ok, all, skip, rpc, payload, S, tmp, hookIn, fsCalls, approveBefore, handRoadmap, __dirname, require }) => {
  const js = JSON.stringify;
  const P = require("./lib/probe.js");
  const I18N = require("./lib/i18n.js");
  const HOOKS = path.join(__dirname, "..", "hooks");
  const AHOOK = path.join(HOOKS, "approval-hook.js"), GHOOK = path.join(HOOKS, "guard-hook.js"), SHOOK = path.join(HOOKS, "spec-hook.js");
  const WIN = process.platform === "win32";
  const BASE = path.join(tmp, "ratchet");
  const HOME = path.join(BASE, "home"), OSTMP = path.join(BASE, "ostmp");
  fs.mkdirSync(HOME, { recursive: true });
  fs.mkdirSync(OSTMP, { recursive: true });
  const CFG = path.join(HOME, "none.gitconfig");
  fs.writeFileSync(CFG, "");
  // the whole environment of each git call and hook: no inherited GIT_*, git's global / system config isolated, an invented author
  const ENV = (() => {
    const e = {};
    for (const [k, v] of Object.entries(process.env)) if (!/^GIT_/i.test(k) && k !== "CLAUDE_PROJECT_DIR" && k !== "SPEC_PROJECT_DIR") e[k] = v;
    return { ...e, GIT_CONFIG_GLOBAL: CFG, GIT_CONFIG_NOSYSTEM: "1", HOME, USERPROFILE: HOME, XDG_CONFIG_HOME: HOME, GIT_TERMINAL_PROMPT: "0",
      TEMP: OSTMP, TMP: OSTMP, TMPDIR: OSTMP, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "dev@example.com" };
  })();
  const git = (cwd, ...a) => spawnSync("git", a, { cwd, env: ENV, encoding: "utf8", windowsHide: true });
  if (git(BASE, "--version").status !== 0) {
    skip("1.46 RATCHET: the guards' floor (every row needs a git repository)", "no git on this machine");
    return;
  }
  const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
  const slash = (p) => p.split(path.sep).join("/");
  // A repository at BASE/<name> holding a dev-spec project (at its top, or in `sub`), with feature alpha, committed with every guard off.
  const repo = (name, o = {}) => {
    const top = path.join(BASE, name);
    fs.mkdirSync(top, { recursive: true });
    git(top, "init", "-q");
    const p = o.sub ? path.join(top, ...o.sub) : top;
    S.initProject(p, ["core"], "en");
    handRoadmap(p);
    if (o.feature !== false) S.createFeature(p, "alpha", ["core"], "", undefined, "en");
    git(top, "add", "-A");
    git(top, "commit", "-qm", "base");
    return { top, p, roadmap: path.join(p, ".specs", "roadmap.json"), rel: slash(path.relative(top, path.join(p, ".specs", "roadmap.json"))) };
  };
  const UP = { approvalGuard: "deny", guard: "tests", evidence: "observed" };
  const guardUp = (r, o = UP) => S.initProject(r.p, ["core"], "en", o);
  const rollback = (r) => git(r.top, "checkout", "--", r.rel);
  const recFile = (commonDir) => path.join(commonDir, ".specs", "roadmap.json");
  const readRec = (commonDir) => { try { return JSON.parse(fs.readFileSync(recFile(commonDir), "utf8")); } catch { return null; } };
  const entry = (commonDir, key) => { const j = readRec(commonDir); return j && j.ratchet && j.ratchet.projects && Object.prototype.hasOwnProperty.call(j.ratchet.projects, key) ? j.ratchet.projects[key] : null; };
  const trackedMeta = (r) => { try { return JSON.parse(fs.readFileSync(r.roadmap, "utf8")).meta || {}; } catch { return null; } };
  const hookEnv = (p) => ({ ...ENV, CLAUDE_PROJECT_DIR: p || "", SPEC_PROJECT_DIR: "" });
  const bash = (p, command, cwd) => hookIn(AHOOK, { input: js({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command }, cwd: cwd || p }), env: hookEnv(cwd ? "" : p), cwd: cwd || p });
  const decision = (r) => { try { const o = JSON.parse(r.stdout).hookSpecificOutput; return { d: o.permissionDecision, why: o.permissionDecisionReason }; } catch { return { d: null, why: "" }; } };
  const HELD = (level, tracked) => "(meta.approvalGuard: " + level + " — held by this repository's record, .git/.specs/roadmap.json; this checkout's .specs/roadmap.json says " + tracked + ".)";
  const doctorCheck = (p, id) => { const d = S.specDoctor(p, "alpha"); return (d.checks || []).find((c) => c.id === id) || null; };

  // ---- T1 (M1 · M5 · M7 · M3 · M12): init sets the guards up — the record holds them (by "set"), its own meta.approvalGuard the strictest
  // entry —; a rollback of .specs/roadmap.json lowers none of them: the engine's level, the edit guard, the evidence mode, the approval hook
  // (its reason names the record: S1), and an agent's init lowering a guard is still judged a guard-down at deny.
  const r1 = repo("t1");
  const up1 = guardUp(r1);
  const e1 = entry(path.join(r1.top, ".git"), ".");
  const rec1 = readRec(path.join(r1.top, ".git"));
  rollback(r1);
  const m1 = trackedMeta(r1);
  const st1 = S.approvalGuardState(r1.p);
  const f1 = S.guardFloor(r1.p);
  const hk1 = decision(bash(r1.p, "dev-spec approve alpha requirements"));
  const hk1b = decision(bash(r1.p, "dev-spec init --guard off"));
  const hk1c = decision(bash(r1.p, "dev-spec init --evidence reported"));
  all("1.46 RATCHET (T1, M1 M3 M5 M7 M12): init deny / tests / observed writes the repository's record (.git/.specs/roadmap.json — the entry by \"set\", the record's own meta.approvalGuard deny); after `git checkout -- .specs/roadmap.json` the tracked meta says off, yet the engine reads deny (held, the tracked off), the edit guard tests, the evidence observed, and the approval hook refuses an approval and the init lowering a guard with the record's clause (got " +
    js({ up: up1.approvalGuardNote, e1, meta: rec1 && rec1.meta, tracked: m1, st1, f1, hk1: hk1.d, hk1b: hk1b.d, hk1c: hk1c.d, guard: S.guardLevel(r1.p), ev: S.evidenceMode(r1.p) }) + ")", {
    "the init answered deny": () => up1.approvalGuard === "deny" && up1.guard === "tests" && up1.evidence === "observed",
    "the record's entry: deny / tests / observed, by set": () => !!e1 && e1.approvalGuard === "deny" && e1.guard === "tests" && e1.evidence === "observed" && e1.by === "set" && typeof e1.at === "string",
    "the record's own meta.approvalGuard: deny": () => !!rec1 && rec1.meta && rec1.meta.approvalGuard === "deny" && rec1.ratchet && rec1.ratchet.v === 1,
    "the rollback took the tracked guards off": () => !!m1 && m1.approvalGuard === undefined && m1.guard === undefined && m1.evidence === undefined,
    "the engine: deny, held, tracked off": () => st1.level === "deny" && st1.held === true && st1.tracked === "off" && S.approvalGuardLevel(r1.p) === "deny",
    "the floor read": () => !!f1 && f1.approvalGuard === "deny" && f1.guard === "tests" && f1.evidence === "observed" && !f1.broken,
    "the edit guard: tests": () => S.guardLevel(r1.p) === "tests",
    "the evidence mode: observed": () => S.evidenceMode(r1.p) === "observed",
    "the hook refuses the approval, naming the record": () => hk1.d === "deny" && hk1.why.includes(HELD("deny", "off")),
    "the hook refuses init --guard off (a guard-down against the record)": () => hk1b.d === "deny",
    "the hook refuses init --evidence reported": () => hk1c.d === "deny",
  });
  // the control: a repository nobody guarded has no record and its readings write none (a value at the bottom of its ladder is never recorded)
  const r0 = repo("t1-none");
  S.approvalGuardLevel(r0.p); S.guardLevel(r0.p); S.evidenceMode(r0.p);
  const hk0 = bash(r0.p, "dev-spec approve alpha requirements");
  all("1.46 RATCHET (T1 control, M36): a project with every guard off has no record, its readings write none, and the hook stays silent — while its guarded twin (T1) has one (got " +
    js({ rec: fs.existsSync(path.join(r0.top, ".git", ".specs")), lvl: S.approvalGuardLevel(r0.p), floor: S.guardFloor(r0.p), out: hk0.stdout.slice(0, 80) }) + ")", {
    "no .git/.specs": () => !fs.existsSync(path.join(r0.top, ".git", ".specs")),
    "off": () => S.approvalGuardLevel(r0.p) === "off" && S.guardFloor(r0.p) === null,
    "the hook is silent": () => hk0.stdout === "",
    "the guarded twin's record": () => !!e1,
  });

  // ---- U01 (M3): an uncommitted deny, then `git stash` (this throwaway repository's own stash) — the record set by init holds it
  const ru = repo("u01");
  guardUp(ru, { approvalGuard: "deny" });
  const stash = git(ru.top, "stash", "-q");
  all("1.46 RATCHET (U01, M3): init --approval-guard deny left uncommitted, then `git stash` — roadmap.json back to off, the level stays deny (got " +
    js({ stash: stash.status, tracked: trackedMeta(ru), st: S.approvalGuardState(ru.p) }) + ")", {
    "the stash took it": () => stash.status === 0 && (trackedMeta(ru) || {}).approvalGuard === undefined,
    "deny, held": () => S.approvalGuardState(ru.p).level === "deny" && S.approvalGuardState(ru.p).held === true,
  });

  // ---- T3 (M6 · M7): the edit guard as the hook runs it — a code file written after the rollback is still judged (the guard hook's raw
  // pre-check reads the record too); the same write in the unguarded control stays silent
  const gw = (p, file) => hookIn(GHOOK, { input: js({ hook_event_name: "PreToolUse", tool_name: "Write", tool_input: { file_path: path.join(p, file), content: "x\n" }, cwd: p }), env: hookEnv(p), cwd: p });
  const g1 = decision(gw(r1.p, "src/app.js")), g0 = gw(r0.p, "src/app.js");
  all("1.46 RATCHET (T3, M6 M7): after the rollback the guard hook still judges a code edit (the record's guard tests), the unguarded control is silent (got " +
    js({ g1: g1.d, why: g1.why.slice(0, 120), g0: g0.stdout.slice(0, 80) }) + ")", {
    "judged": () => g1.d === "ask" || g1.d === "deny",
    "the control: silent": () => g0.stdout === "",
  });

  // ---- T4 (M4 · S4): the user's own init lowers — after the rollback the tracked value is off already, and the record still lowers
  // (the set compares the RECORD's value, never the tracked one), by "set", and the note says each clone keeps its own
  const r4 = repo("t4");
  guardUp(r4);
  rollback(r4);
  const lo4 = S.initProject(r4.p, ["core"], "en", { approvalGuard: "off", guard: "off", evidence: "reported" });
  const e4 = entry(path.join(r4.top, ".git"), ".");
  const LOWERED = I18N.msg("en").approvalGuard.recordLowered;
  all("1.46 RATCHET (T4, M4): after a rollback the user's init --approval-guard off --guard off --evidence reported lowers the record too (by set, its meta off), each note says so, and every guard reads off (got " +
    js({ lo4: [lo4.approvalGuardNote, lo4.guardNote, lo4.evidenceNote], e4, meta: (readRec(path.join(r4.top, ".git")) || {}).meta, lvl: S.approvalGuardLevel(r4.p), g: S.guardLevel(r4.p), ev: S.evidenceMode(r4.p) }) + ")", {
    "the entry lowered, by set": () => !!e4 && e4.approvalGuard === "off" && e4.guard === false && e4.evidence === "reported" && e4.by === "set",
    "the record's meta: off": () => (readRec(path.join(r4.top, ".git")) || {}).meta.approvalGuard === "off",
    "every note says it was lowered in the record": () => [lo4.approvalGuardNote, lo4.guardNote, lo4.evidenceNote].every((n) => typeof n === "string" && n.endsWith(" " + LOWERED)),
    "off everywhere": () => S.approvalGuardLevel(r4.p) === "off" && S.guardLevel(r4.p) === false && S.evidenceMode(r4.p) === "reported",
  });
  // …and an init that raises (or holds) records it, by set, and says nothing of the record
  const r4b = repo("t4b");
  const up4b = S.initProject(r4b.p, ["core"], "en", { approvalGuard: "ask" });
  const e4b = entry(path.join(r4b.top, ".git"), ".");
  ok(typeof up4b.approvalGuardNote === "string" && !up4b.approvalGuardNote.includes(".git/.specs") && !!e4b && e4b.approvalGuard === "ask" && e4b.by === "set",
    "1.46 RATCHET (T4): an init that raises the level records it (by set) and adds no record note (got " + js({ note: up4b.approvalGuardNote, e4b }) + ")");

  // ---- T5 (M17): the MCP server judges spec_init against the record too — spec_init {guard: off} after the rollback is a guard-down
  // refused at deny (the harness's client offers no elicitation), its reason the record's clause
  const r5 = repo("t5");
  guardUp(r5);
  rollback(r5);
  const t5 = payload(await rpc("tools/call", { name: "spec_init", arguments: { projectDir: r5.p, guard: "off" } }));
  all("1.46 RATCHET (T5, M17): over MCP, spec_init {guard: off} after the rollback is refused at deny with the record's clause, and nothing changed (got " +
    js({ t5: t5 && { ok: t5.ok, refused: t5.refused, error: String(t5.error || "").slice(0, 160) }, g: S.guardLevel(r5.p), e: entry(path.join(r5.top, ".git"), ".") }) + ")", {
    "refused": () => !!t5 && t5.ok === false && t5.refused === true && t5.approvalGuard === "deny",
    "the record's clause": () => String(t5.error || "").includes(HELD("deny", "off")),
    "the record unchanged": () => (entry(path.join(r5.top, ".git"), ".") || {}).guard === "tests" && S.guardLevel(r5.p) === "tests",
  });

  // ---- T6 (M12): the record is itself a .specs/roadmap.json — a command aimed at it, from a session in another folder, is judged at the
  // record's own meta.approvalGuard (the strictest of its entries): `rm -f <abs>/.git/.specs/roadmap.json` refused at deny
  const elsewhere = path.join(BASE, "elsewhere");
  fs.mkdirSync(elsewhere, { recursive: true });
  const t6 = decision(bash(null, "rm -f " + slash(recFile(path.join(r1.top, ".git"))), elsewhere));
  const t6b = decision(bash(null, "rm -f " + slash(recFile(path.join(r0.top, ".git"))), elsewhere));
  all("1.46 RATCHET (T6, M12): `rm -f <abs>/.git/.specs/roadmap.json` from a session elsewhere → refused (the record's meta deny); the same at a repository with no record is not judged at deny (got " +
    js({ t6: t6.d, why: t6.why.slice(0, 100), t6b: t6b.d }) + ")", {
    "refused": () => t6.d === "deny",
    "the control: not refused": () => t6b.d !== "deny",
  });

  // ---- T7 (M9 · S3): a record that can't be read fails closed — garbage naming deny reads deny; a folder in its place, ask; doctor says
  // so (guard-floor: S3, with the init line that rewrites it — at the level the guards act on, deny, never the tracked off: R1-RAT-03)
  const r7 = repo("t7");
  put(recFile(path.join(r7.top, ".git")), '{"meta": {"approvalGuard": "deny"}, oops');
  const lv7a = S.approvalGuardState(r7.p);
  const hk7 = decision(bash(r7.p, "dev-spec approve alpha requirements"));
  const d7 = doctorCheck(r7.p, "guard-floor");
  fs.rmSync(recFile(path.join(r7.top, ".git")));
  fs.mkdirSync(recFile(path.join(r7.top, ".git")));
  const lv7b = S.approvalGuardState(r7.p);
  const f7b = S.guardFloor(r7.p);
  // (M34) a reading never rewrites a record it can't parse — the tracked deny read with it raises nothing there (the user's init does)
  fs.rmdirSync(recFile(path.join(r7.top, ".git")));
  const GARBAGE7 = '{"meta": {"approvalGuard": "ask"}, oops';
  put(recFile(path.join(r7.top, ".git")), GARBAGE7);
  const m7 = JSON.parse(fs.readFileSync(path.join(r7.p, ".specs", "roadmap.json"), "utf8"));
  m7.meta = Object.assign(m7.meta || {}, { approvalGuard: "deny" });
  fs.writeFileSync(path.join(r7.p, ".specs", "roadmap.json"), JSON.stringify(m7, null, 2));
  const lv7c = S.approvalGuardLevel(r7.p);
  const kept7 = fs.readFileSync(recFile(path.join(r7.top, ".git")), "utf8") === GARBAGE7;
  rollback(r7);
  const lv7d = S.approvalGuardLevel(r7.p);
  all("1.46 RATCHET (T7, M9, R1-RAT-03): a record that does not parse but names deny → deny (the hook too); a folder in its place → ask; the floor says broken and doctor's guard-floor warns with the init line that rewrites it at the level the guards act on — deny, never the tracked off (got " +
    js({ lv7a, hk7: hk7.d, lv7b, f7b, d7 }) + ")", {
    "garbage naming deny: deny": () => lv7a.level === "deny" && lv7a.held === true,
    "the hook: deny": () => hk7.d === "deny",
    "a folder: ask": () => lv7b.level === "ask",
    "broken": () => !!f7b && f7b.broken === true && f7b.approvalGuard === "ask",
    "doctor's guard-floor (S3): the effective level, never lower": () => !!d7 && d7.status === "warn" && /can't be read/.test(d7.detail) && d7.detail.endsWith(" init --approval-guard deny") && !d7.detail.includes(" init --approval-guard off"),
  });
  all("1.46 RATCHET (T7, M34): a reading never rewrites a record it can't parse — with roadmap.json at deny the level is deny, the garbage stays as it was (no raise into it), and after the rollback the level is the garbage's ask (got " +
    js({ lv7c, kept7, lv7d }) + ")", {
    "deny while tracked": () => lv7c === "deny",
    "the record untouched": () => kept7,
    "ask after the rollback": () => lv7d === "ask",
  });

  // ---- T8 (M10 · M11 · M13): a linked worktree — its .git is a FILE naming <main>/.git/worktrees/<name>, whose commondir names the main
  // git dir: the record is the main's (the same key "."), so a session in the worktree, on a branch whose roadmap.json says off, reads deny
  const r8 = repo("t8");
  guardUp(r8, { approvalGuard: "deny" });
  git(r8.top, "commit", "-qam", "deny");
  const wt8 = path.join(BASE, "t8-wt");
  const add8 = git(r8.top, "worktree", "add", "-q", "-b", "older", wt8, "HEAD~1");
  const lv8 = S.approvalGuardState(wt8);
  const sites8 = P.gitSites(wt8);
  all("1.46 RATCHET (T8, M10 M11): a linked worktree on the commit before the deny (its roadmap.json says off) reads the main repository's record — deny, held (got " +
    js({ add: add8.status, err: add8.stderr.slice(0, 120), lv8, sites: sites8.sites.map((s) => [slash(path.relative(BASE, s.gitDir)), slash(path.relative(BASE, s.commonDir)), s.key]) }) + ")", {
    "the worktree exists": () => add8.status === 0 && fs.statSync(path.join(wt8, ".git")).isFile(),
    "its tracked meta: off": () => S.approvalGuardState(wt8).tracked === "off",
    "the gitfile's site, the main's common dir": () => sites8.sites.length === 1 && path.resolve(sites8.sites[0].commonDir) === fs.realpathSync.native(path.join(r8.top, ".git")) && sites8.sites[0].key === ".",
    "deny, held": () => lv8.level === "deny" && lv8.held === true,
  });
  // M13: the key is the project's REAL path relative to its top — another spelling of the same folder reads the same entry (win32: the
  // path in upper case; elsewhere: a symlink to it)
  const r8b = repo("t8b", { sub: ["app"] });
  guardUp(r8b, { approvalGuard: "deny" });
  rollback(r8b);
  let alias = null;
  if (WIN) alias = r8b.p.toUpperCase();
  else { try { fs.symlinkSync(r8b.p, path.join(BASE, "t8b-alias"), "dir"); alias = path.join(BASE, "t8b-alias"); } catch { alias = null; } }
  if (alias) {
    all("1.46 RATCHET (T8b, M13): a project in a subfolder (key \"app\") read through another spelling of its path (" + (WIN ? "upper case" : "a symlink") + ") finds the same entry — deny (got " +
      js({ key: (P.gitSites(alias).sites[0] || {}).key, lvl: S.approvalGuardLevel(alias), entry: entry(path.join(r8b.top, ".git"), "app") }) + ")", {
      "the entry under app": () => (entry(path.join(r8b.top, ".git"), "app") || {}).approvalGuard === "deny",
      "the alias's key: app": () => (P.gitSites(alias).sites[0] || {}).key === "app",
      "deny through the alias": () => S.approvalGuardLevel(alias) === "deny",
    });
  } else skip("1.46 RATCHET (T8b, M13): a project read through another spelling of its path", "no symlink could be made here");

  // ---- T9 (M32): ONE parse — the hooks' reading (probe ratchetFloorRaw, then the approval hook's level) and the engine's (guardFloor,
  // approvalGuardLevel) agree over the record's shapes; the approvalGuard value is read as the engine reads it (trimmed, any case)
  const r9 = repo("t9", { feature: false });
  const rec9 = recFile(path.join(r9.top, ".git"));
  const BOM = String.fromCharCode(0xfeff);
  // [label, the record's text, the level it must give, read as broken]
  const SHAPES = [
    ["deny", js({ ratchet: { v: 1, projects: { ".": { approvalGuard: "deny" } } } }), "deny", false],
    ["\"DENY \"", js({ ratchet: { v: 1, projects: { ".": { approvalGuard: "DENY " } } } }), "deny", false],
    ["\" Ask\"", js({ ratchet: { v: 1, projects: { ".": { approvalGuard: " Ask" } } } }), "ask", false],
    ["off", js({ ratchet: { v: 1, projects: { ".": { approvalGuard: "off" } } } }), "off", false],
    ["a BOM", BOM + js({ ratchet: { v: 1, projects: { ".": { approvalGuard: "deny" } } } }), "deny", false],
    ["another project's entry only", js({ ratchet: { v: 1, projects: { other: { approvalGuard: "deny" } } } }), "off", false],
    ["an off-ladder value", js({ ratchet: { v: 1, projects: { ".": { approvalGuard: "maybe" } } } }), "ask", true],
    ["a number", js({ ratchet: { v: 1, projects: { ".": { approvalGuard: 2 } } } }), "ask", true],
    ["an entry that is no object", js({ ratchet: { v: 1, projects: { ".": "deny" } } }), "ask", true],
    ["an entry that is no object, the record naming deny", js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": [] } } }), "deny", true],
    ["projects an array", js({ ratchet: { v: 1, projects: [] } }), "ask", true],
    ["no ratchet", js({ meta: { approvalGuard: "off" } }), "ask", true],
    ["JSON null", "null", "ask", true],
    ["garbage", "{{{", "ask", true],
    ["garbage naming deny", '{"approvalGuard":"deny"', "deny", true],
    ["empty", "", "ask", true],
  ];
  const rows9 = SHAPES.map(([label, text, want, broken]) => {
    put(rec9, text);
    const raw = P.ratchetFloorRaw(r9.p), eng = S.guardFloor(r9.p);
    const hl = decision(bash(r9.p, "dev-spec approve alpha requirements")).d;
    const lvl = S.approvalGuardLevel(r9.p);
    const pick = (f) => (f ? { approvalGuard: f.approvalGuard, guard: f.guard, evidence: f.evidence, broken: !!f.broken } : null);
    return { label, want, lvl, hook: hl, same: js(pick(raw)) === js(pick(eng)), raw: pick(raw), broken, isBroken: !!(raw && raw.broken) };
  });
  const hookOf = (lvl) => (lvl === "deny" ? "deny" : lvl === "ask" ? "ask" : null);
  all("1.46 RATCHET (T9, M32): the record's shapes — the hooks' reading and the engine's agree on each, the level is the one each shape must give (\"DENY \" and \" Ask\" read as the engine reads a level — valid, not broken; a record that can't be read: broken, ask at least, deny where its text names it), and the hook judges an approval at that level (got " +
    js(rows9.filter((x) => !x.same || x.lvl !== x.want || x.hook !== hookOf(x.want) || x.isBroken !== x.broken).map((x) => [x.label, x.want, x.lvl, x.hook, x.same, x.raw])) + ")", {
    "the readings agree": () => rows9.every((x) => x.same),
    "each level": () => rows9.every((x) => x.lvl === x.want),
    "broken exactly where it must be": () => rows9.every((x) => x.isBroken === x.broken),
    "the hook at that level": () => rows9.every((x) => x.hook === hookOf(x.want)),
  });
  fs.rmSync(rec9, { force: true });

  // ---- T10 (M2 · M16): a project guarded before 1.46 (roadmap.json says deny, no record) — a reading records what it sees (by "seen"), so a
  // later rollback is held; SessionStart is such a reading; with no reading in between the rollback lowers it (the stated limit)
  const preGuard = (r) => { const j = JSON.parse(fs.readFileSync(r.roadmap, "utf8")); j.meta = Object.assign(j.meta || {}, { approvalGuard: "deny", guard: "tests" }); fs.writeFileSync(r.roadmap, JSON.stringify(j, null, 2)); };
  const r10 = repo("t10");
  preGuard(r10);
  const before10 = fs.existsSync(path.join(r10.top, ".git", ".specs"));
  S.approvalGuardLevel(r10.p);
  const e10 = entry(path.join(r10.top, ".git"), ".");
  rollback(r10);
  const r10s = repo("t10-session");
  preGuard(r10s);
  const ss = hookIn(SHOOK, { input: js({ hook_event_name: "SessionStart", source: "startup", session_id: "s-ratchet", cwd: r10s.p }), env: hookEnv(r10s.p), cwd: r10s.p });
  const e10s = entry(path.join(r10s.top, ".git"), ".");
  rollback(r10s);
  const r10n = repo("t10-none");
  preGuard(r10n);
  rollback(r10n);
  all("1.46 RATCHET (T10, M2 M16): a project guarded before 1.46 — one engine reading records deny / tests (by seen) and the rollback after it is held; a SessionStart records it the same way; with no reading before the rollback it is lowered (no record: the stated limit) (got " +
    js({ before10, e10, lv10: S.approvalGuardLevel(r10.p), ss: ss.status, e10s, lv10s: S.approvalGuardLevel(r10s.p), lv10n: S.approvalGuardLevel(r10n.p) }) + ")", {
    "no record before the reading": () => before10 === false,
    "the reading recorded it, by seen": () => !!e10 && e10.approvalGuard === "deny" && e10.guard === "tests" && e10.by === "seen",
    "held after the rollback": () => S.approvalGuardLevel(r10.p) === "deny" && S.guardLevel(r10.p) === "tests",
    "SessionStart recorded it": () => !!e10s && e10s.approvalGuard === "deny" && e10s.by === "seen",
    "held after SessionStart and the rollback": () => S.approvalGuardLevel(r10s.p) === "deny",
    "no reading: lowered": () => S.approvalGuardLevel(r10n.p) === "off" && !fs.existsSync(path.join(r10n.top, ".git", ".specs")),
  });

  // ---- T11 (M19): no count bound on the walk — a project 70 folders below its repository's top records and reads its entry there
  const r11top = path.join(BASE, "t11");
  fs.mkdirSync(r11top, { recursive: true });
  git(r11top, "init", "-q");
  const deep = path.join(r11top, ...new Array(70).fill("d"));
  S.initProject(deep, ["core"], "en", { approvalGuard: "deny" });
  const key11 = new Array(70).fill("d").join("/");
  all("1.46 RATCHET (T11, M19): a project 70 folders below its repository's top — init writes its entry at the top's record (key d/d/…, 70 deep) and the reading finds it (got " +
    js({ e: entry(path.join(r11top, ".git"), key11), sites: P.gitSites(deep).sites.length, f: S.guardFloor(deep) }) + ")", {
    "the entry at the top": () => (entry(path.join(r11top, ".git"), key11) || {}).approvalGuard === "deny",
    "the walk reached the top": () => P.gitSites(deep).sites.length === 1,
    "the floor": () => (S.guardFloor(deep) || {}).approvalGuard === "deny",
  });
  // M18: a commondir that is a FIFO is never read (a read of it would block the hook for ever) — POSIX only, in a child with a deadline
  if (WIN) skip("1.46 RATCHET (T11, M18): a worktree's commondir that is a FIFO reads as broken, never blocks", "no FIFO on Windows — the Linux run covers it");
  else {
    const r11f = path.join(BASE, "t11-fifo");
    put(path.join(r11f, "gd", "HEAD"), "ref: refs/heads/main\n");
    put(path.join(r11f, ".git"), "gitdir: ./gd\n");
    const mk = spawnSync("mkfifo", [path.join(r11f, "gd", "commondir")], { encoding: "utf8" });
    if (mk.status !== 0) skip("1.46 RATCHET (T11, M18): a commondir that is a FIFO", "mkfifo failed: " + String(mk.stderr).slice(0, 80));
    else {
      const ch = spawnSync(process.execPath, ["-e", "process.stdout.write(JSON.stringify(require(process.argv[1]).ratchetFloorRaw(process.argv[2])))", path.join(__dirname, "lib", "probe.js"), r11f],
        { encoding: "utf8", timeout: 20000, env: ENV });
      let f11 = null;
      try { f11 = JSON.parse(ch.stdout); } catch { f11 = null; }
      ok(ch.status === 0 && !!f11 && f11.broken === true && f11.approvalGuard === "ask",
        "1.46 RATCHET (T11, M18): a gitdir whose commondir is a FIFO — the walk never reads it (no block: the child answered within its deadline), the floor broken: ask (got " + js({ status: ch.status, signal: ch.signal, out: ch.stdout.slice(0, 120) }) + ")");
    }
  }

  // ---- T12 (M8): the meta a change is judged against — each setting at the stricter of the tracked EFFECTIVE value (the user's
  // DEV_SPEC_GUARD_DEFAULT where meta.guard is unset) and the floor: a floor of scope never replaces a default of tests
  const rm12 = [
    P.ratchetMeta({}, { guard: "scope" }, "tests"),
    P.ratchetMeta({}, { guard: "tests" }, "scope"),
    P.ratchetMeta({ guard: false }, { guard: "scope" }, "tests"),
    P.ratchetMeta({ approvalGuard: "ask" }, { approvalGuard: "deny", evidence: "observed" }, undefined),
    P.ratchetMeta(undefined, { approvalGuard: "deny" }, undefined),
  ];
  all("1.46 RATCHET (T12, M8): ratchetMeta lifts each setting against the EFFECTIVE tracked one — meta.guard unset with a default of tests stays unset (tests ≥ the floor's scope); a default of scope under a floor of tests → tests; an explicit off → the floor's; an unknown meta stays unknown (got " + js(rm12) + ")", {
    "a default of tests is not replaced by scope": () => rm12[0].guard === undefined,
    "a default of scope under tests → tests": () => rm12[1].guard === "tests",
    "an explicit off → scope": () => rm12[2].guard === "scope",
    "approvalGuard and evidence lifted": () => rm12[3].approvalGuard === "deny" && rm12[3].evidence === "observed",
    "unknown stays unknown": () => rm12[4] === undefined,
  });

  // ---- T2 (M14 · M15 · S5): a full revocation at ask is kept by the record — a .state.json restored from before it reads the phase as
  // revoked (the approval cut: pending again, doctor's revoked-restored names it); one made the same millisecond as the revocation stays
  // (ONE predicate with the merge driver: a revocation wins only when it is LATER)
  const r2 = repo("t2");
  guardUp(r2, { approvalGuard: "ask" });
  approveBefore(r2.p, "alpha", "requirements");
  S.approvePhase(r2.p, "alpha", "requirements", "t", { force: true });
  git(r2.top, "add", "-A");
  git(r2.top, "commit", "-qm", "approved");
  const stFile2 = path.join(r2.p, ".specs", "alpha", ".state.json");
  const apAt2 = JSON.parse(fs.readFileSync(stFile2, "utf8")).approvals.requirements.at;
  const rv2 = S.approvePhase(r2.p, "alpha", "requirements", "t", { revoke: true });
  const e2 = entry(path.join(r2.top, ".git"), ".");
  const restore2 = git(r2.top, "checkout", "--", slash(path.relative(r2.top, stFile2)));
  const back2 = JSON.parse(fs.readFileSync(stFile2, "utf8")).approvals.requirements;
  const pend2 = S.specDoctor(r2.p, "alpha").pendingGates || [];
  const d2 = doctorCheck(r2.p, "revoked-restored");
  all("1.46 RATCHET (T2, M14 M15): a requirements approval revoked at ask, then its .state.json restored from the commit before — the record keeps the revocation, the restored approval reads as revoked (pending again) and doctor's revoked-restored names the phase and both times (got " +
    js({ rv: rv2.ok, e2, restore: restore2.status, back: !!back2, pend2, d2 }) + ")", {
    "the revocation recorded": () => rv2.ok === true && !!e2 && e2.revoked && e2.revoked.alpha && typeof e2.revoked.alpha.requirements === "string",
    "the file holds the approval again": () => restore2.status === 0 && !!back2 && back2.at === apAt2,
    "pending again": () => pend2.includes("requirements"),
    "doctor's revoked-restored (S5)": () => !!d2 && d2.status === "warn" && d2.detail.includes("requirements") && d2.detail.includes(apAt2) && d2.detail.includes(e2.revoked.alpha.requirements),
  });
  // the same millisecond: kept (the revocation is not LATER); one millisecond later: cut
  const rec2 = readRec(path.join(r2.top, ".git"));
  const sameMs = (at) => { if (!e2 || !e2.revoked || !e2.revoked.alpha) return null; rec2.ratchet.projects["."].revoked.alpha.requirements = at; fs.writeFileSync(recFile(path.join(r2.top, ".git")), JSON.stringify(rec2)); return (S.specDoctor(r2.p, "alpha").pendingGates || []).includes("requirements"); };
  const atSame = sameMs(apAt2), atLater = sameMs(new Date(Date.parse(apAt2) + 1).toISOString());
  all("1.46 RATCHET (T2, M14): a revocation recorded at the approval's own millisecond keeps the approval; one a millisecond later cuts it (got " + js({ atSame, atLater }) + ")", {
    "same millisecond: approved": () => atSame === false,
    "a millisecond later: pending": () => atLater === true,
  });

  // ---- T24: revocations made before the record existed (approvalHistory only — at off, or before 1.46) are seeded by spec_upgrade {apply}
  // once the approval guard is on: the latest full revocation per phase; then a restored .state.json reads the phase as revoked
  const r24 = repo("t24");
  approveBefore(r24.p, "alpha", "requirements");
  S.approvePhase(r24.p, "alpha", "requirements", "t", { force: true });
  git(r24.top, "add", "-A");
  git(r24.top, "commit", "-qm", "approved");
  S.approvePhase(r24.p, "alpha", "requirements", "t", { revoke: true });
  const st24 = path.join(r24.p, ".specs", "alpha", ".state.json");
  const hist24 = (JSON.parse(fs.readFileSync(st24, "utf8")).approvalHistory || []).filter((h) => h.revoked === true && h.phase === "requirements");
  const none24 = entry(path.join(r24.top, ".git"), ".");
  S.initProject(r24.p, ["core"], "en", { approvalGuard: "ask" });
  const up24 = S.specUpgrade(r24.p, { apply: true });
  const e24 = entry(path.join(r24.top, ".git"), ".");
  git(r24.top, "checkout", "--", slash(path.relative(r24.top, st24)));
  const pend24 = S.specDoctor(r24.p, "alpha").pendingGates || [];
  all("1.46 RATCHET (T24): a revocation made at off (no record) is seeded by spec_upgrade {apply} once the guard is on (migrations.revocationsKept 1, the history's time) — a .state.json restored from before it reads the phase as revoked (got " +
    js({ none24, kept: up24.migrations && up24.migrations.revocationsKept, e24, hist: hist24.map((h) => h.at), pend24 }) + ")", {
    "no record at off": () => none24 === null,
    "seeded, counted": () => !!up24.migrations && up24.migrations.revocationsKept === 1 && hist24.length === 1 && !!e24 && !!e24.revoked && e24.revoked.alpha.requirements === hist24[0].at,
    "the restored approval reads revoked": () => pend24.includes("requirements"),
  });

  // ---- T15 (M21) · T15b (M30): a decoy repository made between a project and its repository's top (`.git` with a HEAD inside app/) only
  // ADDS a site — the walk goes on to the top, whose record holds the project's entry; the user's lowering then lowers every site holding
  // an entry (the outer one too), and starts no record at the decoy for a value at the bottom
  const r15 = repo("t15", { sub: ["app"] });
  guardUp(r15, { approvalGuard: "deny" });
  rollback(r15);
  put(path.join(r15.p, ".git", "HEAD"), "ref: refs/heads/main\n");
  const lv15 = S.approvalGuardLevel(r15.p);
  const lv15b = S.approvalGuardLevel(r15.p);
  const sites15 = P.gitSites(r15.p).sites.map((s) => s.key);
  const lo15 = S.initProject(r15.p, ["core"], "en", { approvalGuard: "off" });
  all("1.46 RATCHET (T15 T15b, M21 M30): a decoy app/.git holding a HEAD — the walk reads both sites (\".\" at the decoy, \"app\" at the top): deny on one call and the next; the user's init off lowers the outer entry, starts no record at the decoy, and reads off (got " +
    js({ lv15, lv15b, sites15, outer: entry(path.join(r15.top, ".git"), "app"), decoy: fs.existsSync(path.join(r15.p, ".git", ".specs", "roadmap.json")), lo: lo15.approvalGuardNote, after: S.approvalGuardLevel(r15.p) }) + ")", {
    "both sites": () => js(sites15) === js([".", "app"]),
    "deny, twice": () => lv15 === "deny" && lv15b === "deny",
    "the outer entry lowered": () => (entry(path.join(r15.top, ".git"), "app") || {}).approvalGuard === "off",
    "no record started at the decoy": () => !fs.existsSync(path.join(r15.p, ".git", ".specs", "roadmap.json")),
    "off": () => S.approvalGuardLevel(r15.p) === "off",
  });

  // ---- T16 (M22): a `.git` file that names no repository (rewritten by an agent: a gitdir that is not there, one without HEAD) is no
  // "no repository" — the floor is broken: ask at least
  const r16 = path.join(BASE, "t16");
  fs.mkdirSync(r16, { recursive: true });
  S.initProject(r16, ["core"], "en");
  put(path.join(r16, ".git"), "gitdir: ./nowhere\n");
  const lv16a = S.approvalGuardLevel(r16);
  fs.mkdirSync(path.join(r16, "headless"), { recursive: true });
  put(path.join(r16, ".git"), "gitdir: ./headless\n");
  const lv16b = S.approvalGuardLevel(r16);
  put(path.join(r16, ".git"), "not a gitfile\n");
  const lv16c = S.approvalGuardLevel(r16);
  all("1.46 RATCHET (T16, M22): a .git file naming a gitdir that is not there, one without HEAD, or no gitdir line → ask (got " + js([lv16a, lv16b, lv16c]) + ")", {
    "nowhere": () => lv16a === "ask",
    "headless": () => lv16b === "ask",
    "no gitdir line": () => lv16c === "ask",
  });

  // ---- T17 (M23 · M31): a .git/.specs planted as a FILE, or as a link to a folder elsewhere — the record is never read or written
  // through it: ask, and the user's init says the setting was not recorded (and why)
  const r17 = repo("t17", { feature: false });
  put(path.join(r17.top, ".git", ".specs"), "planted\n");
  const lv17 = S.approvalGuardLevel(r17.p);
  const up17 = S.initProject(r17.p, ["core"], "en", { approvalGuard: "deny" });
  const AG17 = I18N.msg("en").approvalGuard; // (a missing key fails the row by its label, never the file by a throw)
  const NOT_FOLDER = typeof AG17.recordFailed === "function" && AG17.recordWhy ? AG17.recordFailed(AG17.recordWhy.notFolder) : "(no recordFailed string)";
  const r17l = repo("t17-link", { feature: false });
  const away = path.join(BASE, "t17-away");
  fs.mkdirSync(away, { recursive: true });
  let linked17 = true;
  try { fs.symlinkSync(away, path.join(r17l.top, ".git", ".specs"), WIN ? "junction" : "dir"); } catch { linked17 = false; }
  const lv17l = linked17 ? S.approvalGuardLevel(r17l.p) : null;
  const up17l = linked17 ? S.initProject(r17l.p, ["core"], "en", { approvalGuard: "deny" }) : null;
  all("1.46 RATCHET (T17, M23 M31): .git/.specs planted as a file → ask, and init --approval-guard deny says it was not recorded (no plain folder)" + (linked17 ? "; a link to a folder elsewhere → ask, nothing written through it, the same note" : "") + " (got " +
    js({ lv17, note: up17.approvalGuardNote, lv17l, notel: up17l && up17l.approvalGuardNote, away: fs.readdirSync(away) }) + ")", {
    "a file: ask": () => lv17 === "ask",
    "the note: not recorded": () => typeof up17.approvalGuardNote === "string" && up17.approvalGuardNote.endsWith(" " + NOT_FOLDER),
    "a link: ask": () => !linked17 || lv17l === "ask",
    "nothing written through the link": () => !linked17 || fs.readdirSync(away).length === 0,
    "the link's note": () => !linked17 || up17l.approvalGuardNote.endsWith(" " + NOT_FOLDER),
  });

  // ---- T18 (M24): only an explicit value of a parsed roadmap.json is recorded — a reading that fails closed (roadmap.json deleted: ask;
  // conflicted text naming deny: deny) writes no record, so restoring the file reads what it says
  const r18 = repo("t18");
  fs.rmSync(r18.roadmap);
  const lv18a = S.approvalGuardLevel(r18.p);
  rollback(r18);
  const lv18b = S.approvalGuardLevel(r18.p);
  fs.writeFileSync(r18.roadmap, '<<<<<<< HEAD\n{"meta": {"approvalGuard": "deny"}}\n=======\n{"meta": {}}\n>>>>>>> other\n');
  const lv18c = S.approvalGuardLevel(r18.p);
  rollback(r18);
  const lv18d = S.approvalGuardLevel(r18.p);
  const none18 = !fs.existsSync(path.join(r18.top, ".git", ".specs", "roadmap.json"));
  preGuard(r18); // …while an explicit deny of a roadmap.json that parses is recorded by the same reading
  S.approvalGuardLevel(r18.p);
  const e18 = entry(path.join(r18.top, ".git"), ".");
  all("1.46 RATCHET (T18, M24): roadmap.json deleted (ask) or conflicted naming deny (deny) — read fail-closed, yet no record written: restored, it reads off; an explicit deny then read is recorded (got " +
    js({ lv: [lv18a, lv18b, lv18c, lv18d], none18, e18 }) + ")", {
    "deleted: ask": () => lv18a === "ask",
    "conflicted: deny": () => lv18c === "deny",
    "restored: off, twice": () => lv18b === "off" && lv18d === "off",
    "no record": () => none18,
    "an explicit deny is recorded": () => !!e18 && e18.approvalGuard === "deny" && e18.by === "seen",
  });

  // ---- T19 (M25): every reader of a .state.json sees the cut — the guard hook (a raw read of the state in its check) after a tasks
  // approval revoked at deny and the .state.json restored judges a code edit as with no approved tasks (the same as right after the revoke)
  const r19 = repo("t19");
  guardUp(r19, { approvalGuard: "deny", guard: true });
  approveBefore(r19.p, "alpha", "tasks");
  S.approvePhase(r19.p, "alpha", "tasks", "t", { force: true });
  git(r19.top, "add", "-A");
  git(r19.top, "commit", "-qm", "tasks approved");
  const g19a = decision(gw(r19.p, "src/app.js"));
  S.approvePhase(r19.p, "alpha", "tasks", "t", { revoke: true });
  const g19b = decision(gw(r19.p, "src/app.js"));
  const st19 = path.join(r19.p, ".specs", "alpha", ".state.json");
  git(r19.top, "checkout", "--", slash(path.relative(r19.top, st19)));
  const g19c = decision(gw(r19.p, "src/app.js"));
  all("1.46 RATCHET (T19, M25): the guard hook's reading of a restored .state.json — a tasks approval revoked at deny and restored from git is judged as revoked (the same answer as right after the revoke, not the approved one) (got " +
    js({ a: [g19a.d, g19a.why.slice(0, 80)], b: [g19b.d, g19b.why.slice(0, 80)], c: [g19c.d, g19c.why.slice(0, 80)] }) + ")", {
    "approved and revoked differ": () => js(g19a) !== js(g19b),
    "restored = revoked": () => g19c.d === g19b.d && g19c.why === g19b.why,
  });
  // (…and no source but state.js reads a .state.json raw: the R1 source guard, mcp/tests/16-conventions.js)

  // ---- T20 (M27): a revocation at off is not kept — no record is made
  const r20 = repo("t20");
  approveBefore(r20.p, "alpha", "requirements");
  S.approvePhase(r20.p, "alpha", "requirements", "t", { force: true });
  const rv20 = S.approvePhase(r20.p, "alpha", "requirements", "t", { revoke: true });
  const none20 = !fs.existsSync(path.join(r20.top, ".git", ".specs"));
  S.initProject(r20.p, ["core"], "en", { approvalGuard: "ask" }); // …the same revocation once the guard is on: kept
  S.approvePhase(r20.p, "alpha", "requirements", "t", { force: true });
  S.approvePhase(r20.p, "alpha", "requirements", "t", { revoke: true });
  const e20 = entry(path.join(r20.top, ".git"), ".");
  all("1.46 RATCHET (T20, M27): a revocation with the approval guard off writes no record; the same at ask is kept (got " + js({ ok: rv20.ok, none20, e20 }) + ")", {
    "off: no record": () => rv20.ok === true && none20,
    "ask: kept": () => !!e20 && !!e20.revoked && !!e20.revoked.alpha && typeof e20.revoked.alpha.requirements === "string",
  });

  // ---- T25 (M36): a reading never records a value at the bottom of its ladder — explicit approvalGuard off, guard false, evidence
  // reported in a roadmap.json that parses start no record (a project that never turned a guard on has none: `.git` stays no dev-spec
  // project); raised to ask, the reading records ask alone (the bottom guard / evidence values not written beside it)
  const r25 = repo("t25");
  const meta25 = (m) => { const j = JSON.parse(fs.readFileSync(r25.roadmap, "utf8")); j.meta = Object.assign(j.meta || {}, m); fs.writeFileSync(r25.roadmap, js(j, null, 2) + "\n"); };
  meta25({ approvalGuard: "off", guard: false, evidence: "reported" });
  const lv25a = S.approvalGuardLevel(r25.p);
  const hk25 = decision(bash(r25.p, "dev-spec approve alpha requirements"));
  const none25 = !fs.existsSync(path.join(r25.top, ".git", ".specs"));
  meta25({ approvalGuard: "ask" });
  const lv25b = S.approvalGuardLevel(r25.p);
  const e25 = entry(path.join(r25.top, ".git"), ".");
  all("1.46 RATCHET (T25, M36): explicit bottom values (approvalGuard off, guard false, evidence reported) read by the engine and the approval hook start no record; raised to ask, the reading records ask alone (got " +
    js({ lv25a, hk25: hk25.d, none25, lv25b, e25 }) + ")", {
    "off: read off": () => lv25a === "off" && hk25.d === null,
    "off: no record": () => none25,
    "ask: recorded by seen": () => lv25b === "ask" && !!e25 && e25.approvalGuard === "ask" && e25.by === "seen",
    "ask: no bottom value beside it": () => !!e25 && !Object.prototype.hasOwnProperty.call(e25, "guard") && !Object.prototype.hasOwnProperty.call(e25, "evidence"),
  });

  // ---- M20: a reading never waits for the record's lock — held by another live process, the raise is skipped (busy: the next reading
  // does it). In a child with a long DEV_SPEC_LOCK_WAIT_MS and a deadline: it answers, and writes nothing
  const hostNote = (pid) => JSON.stringify({ pid, host: os.hostname(), at: new Date().toISOString() });
  const r20m = repo("m20", { feature: false });
  preGuard(r20m);
  fs.mkdirSync(path.join(r20m.top, ".git", ".specs"), { recursive: true });
  const lock20 = path.join(r20m.top, ".git", ".specs", ".roadmap.lock");
  fs.writeFileSync(lock20, hostNote(process.pid));
  const ch20 = spawnSync(process.execPath, ["-e", "process.stdout.write(require(process.argv[1]).approvalGuardLevel(process.argv[2]))", path.join(__dirname, "lib", "spec.js"), r20m.p],
    { encoding: "utf8", timeout: 30000, env: { ...ENV, DEV_SPEC_LOCK_WAIT_MS: "600000" } });
  const none20m = !fs.existsSync(recFile(path.join(r20m.top, ".git")));
  fs.rmSync(lock20, { force: true });
  S.approvalGuardLevel(r20m.p); // the lock freed: the next reading records it
  const e20m = entry(path.join(r20m.top, ".git"), ".");
  all("1.46 RATCHET (M20): with the record's lock held by a live process, a reading (a child, DEV_SPEC_LOCK_WAIT_MS 600000, a 30 s deadline) answers deny at once and records nothing; once the lock frees the next reading records it (got " +
    js({ status: ch20.status, signal: ch20.signal, out: ch20.stdout, none20m, e20m }) + ")", {
    "answered": () => ch20.status === 0 && ch20.stdout === "deny",
    "nothing recorded while busy": () => none20m,
    "recorded by the next reading": () => !!e20m && e20m.approvalGuard === "deny" && e20m.by === "seen",
  });

  // ---- T21 (M28): a revocation waits for the record's lock — held by a child for a moment, the revocation is recorded once it frees
  const r21 = repo("t21");
  guardUp(r21, { approvalGuard: "ask" });
  approveBefore(r21.p, "alpha", "requirements");
  S.approvePhase(r21.p, "alpha", "requirements", "t", { force: true });
  const lock21 = path.join(r21.top, ".git", ".specs", ".roadmap.lock");
  const holder = spawn(process.execPath, ["-e",
    "const fs = require('fs'); const os = require('os'); fs.writeFileSync(process.argv[1], JSON.stringify({ pid: process.pid, host: os.hostname(), at: new Date().toISOString() })); process.stdout.write('held'); setTimeout(() => { fs.unlinkSync(process.argv[1]); }, 1500);",
    lock21], { env: ENV, stdio: ["ignore", "pipe", "ignore"] });
  const heldUp = await new Promise((res) => { holder.stdout.once("data", () => res(true)); holder.once("exit", () => res(false)); });
  const rv21 = S.approvePhase(r21.p, "alpha", "requirements", "t", { revoke: true });
  await new Promise((res) => (holder.exitCode !== null ? res() : holder.once("exit", res)));
  const e21 = entry(path.join(r21.top, ".git"), ".");
  all("1.46 RATCHET (T21, M28): a revocation while another process holds the record's lock waits for it — recorded once the lock frees (got " +
    js({ heldUp, rv: rv21.ok, revoked: e21 && e21.revoked }) + ")", {
    "the lock was held": () => heldUp === true,
    "revoked": () => rv21.ok === true,
    "recorded": () => !!e21 && !!e21.revoked && !!e21.revoked.alpha && typeof e21.revoked.alpha.requirements === "string",
  });

  // ---- RN1–RN3 (MR1–MR7, departure 8 overruled): a revocation the record could not keep is SAID — W2's reporter (the note init's
  // settings get), its own text: a .state.json restored later would bring the approval back, and the remedy (upgrade --apply). One rule
  // for both of the record's writes; never silent.
  const AGEN = I18N.msg("en").approvalGuard;
  const NOTKEPT = (why) => " " + AGEN.revocationNotKept(why, I18N.DEV_SPEC + " upgrade --apply");
  const plantSpecsFile = (r) => { const d = path.join(r.top, ".git", ".specs"); fs.rmSync(d, { recursive: true, force: true }); fs.writeFileSync(d, "planted"); };
  // RN1: notFolder — a .git/.specs planted as a file; the control: a revocation kept says nothing more
  const rn1 = repo("rn1");
  guardUp(rn1, { approvalGuard: "deny" });
  approveBefore(rn1.p, "alpha", "requirements");
  S.approvePhase(rn1.p, "alpha", "requirements", "t", { force: true });
  const rvKept = S.approvePhase(rn1.p, "alpha", "requirements", "t", { revoke: true });
  S.approvePhase(rn1.p, "alpha", "requirements", "t", { force: true });
  plantSpecsFile(rn1);
  const rvLost = S.approvePhase(rn1.p, "alpha", "requirements", "t", { revoke: true });
  all("1.46 RATCHET (RN1, MR1 MR2 MR4): a revocation the record could not keep (.git/.specs planted as a file) stands and says so — the revoke's message ends with the note naming why and `upgrade --apply`; one the record kept says nothing more (got " +
    js({ kept: rvKept.message, lost: rvLost.message }) + ")", {
    "kept: no note": () => rvKept.ok === true && typeof rvKept.message === "string" && !rvKept.message.includes(".git/.specs/roadmap.json"),
    "not kept: the revoke stands": () => rvLost.ok === true && rvLost.revokedApproval === true && !!rvLost.approvals && !rvLost.approvals.requirements,
    "not kept: said, with why": () => typeof rvLost.message === "string" && rvLost.message.endsWith(NOTKEPT(AGEN.recordWhy.notFolder)),
  });
  // RN2: busy — the record's lock held by a live process past the wait: the note says the lock stayed busy, never init's remedy
  const rn2 = repo("rn2");
  guardUp(rn2, { approvalGuard: "ask" });
  approveBefore(rn2.p, "alpha", "requirements");
  S.approvePhase(rn2.p, "alpha", "requirements", "t", { force: true });
  const lockRn2 = path.join(rn2.top, ".git", ".specs", ".roadmap.lock");
  const holderRn2 = spawn(process.execPath, ["-e",
    "const fs = require('fs'); const os = require('os'); fs.writeFileSync(process.argv[1], JSON.stringify({ pid: process.pid, host: os.hostname(), at: new Date().toISOString() })); process.stdout.write('held'); setTimeout(() => { fs.unlinkSync(process.argv[1]); }, 4000);",
    lockRn2], { env: ENV, stdio: ["ignore", "pipe", "ignore"] });
  const heldRn2 = await new Promise((res) => { holderRn2.stdout.once("data", () => res(true)); holderRn2.once("exit", () => res(false)); });
  const waitWas = process.env.DEV_SPEC_LOCK_WAIT_MS;
  process.env.DEV_SPEC_LOCK_WAIT_MS = "300";
  let rvBusy;
  try { rvBusy = S.approvePhase(rn2.p, "alpha", "requirements", "t", { revoke: true }); } finally {
    if (waitWas === undefined) delete process.env.DEV_SPEC_LOCK_WAIT_MS; else process.env.DEV_SPEC_LOCK_WAIT_MS = waitWas;
  }
  await new Promise((res) => (holderRn2.exitCode !== null ? res() : holderRn2.once("exit", res)));
  all("1.46 RATCHET (RN2, MR3): a revocation whose record lock stays busy past the wait stands and says so — the lock stayed busy, never init's 'run the same init again' (got " +
    js({ heldRn2, ok: rvBusy && rvBusy.ok, message: rvBusy && rvBusy.message }) + ")", {
    "the lock was held": () => heldRn2 === true,
    "the revoke stands": () => !!rvBusy && rvBusy.ok === true && !!rvBusy.approvals && !rvBusy.approvals.requirements,
    "said: the lock stayed busy": () => !!rvBusy && typeof rvBusy.message === "string" && rvBusy.message.endsWith(NOTKEPT(AGEN.recordWhy.lockBusy)),
    "not init's remedy": () => !!rvBusy && typeof rvBusy.message === "string" && !rvBusy.message.includes(AGEN.recordWhy.busy),
  });
  // RN3: spec_upgrade {apply} seeding a revocation the record can't take — an apply error of its feature, with the same note
  const rn3 = repo("rn3");
  guardUp(rn3, { approvalGuard: "ask" });
  approveBefore(rn3.p, "alpha", "requirements");
  S.approvePhase(rn3.p, "alpha", "requirements", "t", { force: true });
  S.approvePhase(rn3.p, "alpha", "requirements", "t", { revoke: true });
  plantSpecsFile(rn3);
  const up3 = S.specUpgrade(rn3.p, { apply: true });
  const errs3 = up3 && up3.migrations && Array.isArray(up3.migrations.errors) ? up3.migrations.errors : null;
  all("1.46 RATCHET (RN3, MR6 MR7): spec_upgrade {apply} whose revocation seed the record can't take (.git/.specs a file) reports it as an apply error of its feature, with the revocation's note (got " +
    js({ errs3 }) + ")", {
    "one error, its feature's": () => !!errs3 && errs3.filter((e) => e.feature === "alpha").length === 1,
    "the note": () => !!errs3 && errs3.some((e) => e.feature === "alpha" && e.error === NOTKEPT(AGEN.recordWhy.notFolder).trim()),
  });

  // ---- RV (R1-RAT-02, MF1–MF4): a revocation never rewrites a record it can't read whole — text that doesn't parse, another version's
  // shape, another project's entry that is no object: the revoke stands and says "not kept" (why: unparsed), the record is left byte for
  // byte, and after a rollback the level is what the record's text says (garbage: ask at least; another version's naming deny: deny) —
  // never off. The namesake that must stay kept: a record that reads whole with a prototype-named key ("__proto__") beside the project's.
  const UNPARSED = (AGEN.recordWhy && AGEN.recordWhy.unparsed) || "(no recordWhy.unparsed on this tree)";
  const rvRow = (name, text) => {
    const r = repo(name);
    guardUp(r, { approvalGuard: "deny" });
    approveBefore(r.p, "alpha", "requirements");
    S.approvePhase(r.p, "alpha", "requirements", "t", { force: true });
    put(recFile(path.join(r.top, ".git")), text);
    const res = S.approvePhase(r.p, "alpha", "requirements", "t", { revoke: true });
    const after = fs.readFileSync(recFile(path.join(r.top, ".git")), "utf8");
    rollback(r);
    return { stands: res.ok === true && !!res.approvals && !res.approvals.requirements, said: typeof res.message === "string" && res.message.endsWith(NOTKEPT(UNPARSED)),
      left: after === text, after: after.slice(0, 160), lvl: S.approvalGuardLevel(r.p), tail: String(res.message || "").slice(-160) };
  };
  const RV = {
    garbage: rvRow("rv-garbage", "{ not json"),
    otherShape: rvRow("rv-shape", js({ meta: { approvalGuard: "deny" }, ratchet: { v: 2, projects: [] } })),
    otherEntry: rvRow("rv-entry", js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", by: "set" }, web: "deny" } } })),
  };
  const PROTO = js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", by: "set" }, ["__proto__"]: { approvalGuard: "ask", by: "set" } } } });
  const rvp = repo("rv-proto");
  guardUp(rvp, { approvalGuard: "deny" });
  approveBefore(rvp.p, "alpha", "requirements");
  S.approvePhase(rvp.p, "alpha", "requirements", "t", { force: true });
  put(recFile(path.join(rvp.top, ".git")), PROTO);
  const rvProto = S.approvePhase(rvp.p, "alpha", "requirements", "t", { revoke: true });
  const eProto = entry(path.join(rvp.top, ".git"), "."), pProto = P.ratchetEntryOf(fs.readFileSync(recFile(path.join(rvp.top, ".git")), "utf8"), "__proto__");
  all("1.46 RATCHET (RV, R1-RAT-02, MF1–MF4): a revocation over a record it can't read whole (garbage, another version's shape, another project's entry that is no object) stands, says it is not kept (unparsed), leaves the record byte for byte, and a rollback then reads the record's level (ask / deny), never off; a record that reads whole with a \"__proto__\" project beside it is kept as ever (got " +
    js({ RV, proto: { message: String(rvProto.message || "").slice(-120), eProto, pProto } }) + ")", {
    "the revoke stands, each": () => Object.values(RV).every((x) => x.stands),
    "said: not kept, unparsed": () => Object.values(RV).every((x) => x.said),
    "the record left byte for byte": () => Object.values(RV).every((x) => x.left),
    "after the rollback: the record's level, never off": () => RV.garbage.lvl === "ask" && RV.otherShape.lvl === "deny" && RV.otherEntry.lvl === "deny",
    "the namesake: a whole record with a __proto__ project is kept": () => rvProto.ok === true && !String(rvProto.message || "").includes(".git/.specs/roadmap.json") &&
      !!eProto && !!eProto.revoked && !!eProto.revoked.alpha && typeof eProto.revoked.alpha.requirements === "string" && !!pProto && pProto.approvalGuard === "ask" && !pProto.broken,
  });

  // ---- RB (fix round 1, the coordinator's ruling; MG1–MG4 — MG5, a set's meta held up too, is T4's): a RAISE carries every entry it
  // does not own as it is — another project's broken entry (no object: a string, null) stays byte-equal in value and the raise is
  // recorded; the record's meta never goes lower on a raise (a broken entry reads as the strictest level the whole text names, meta
  // included). After B's roadmap.json is rolled back, B reads what THE parse (probe.js ratchetEntryOf) read of the record before A's
  // raise — never none (dropped: broken → none, off). B's own init (the remedy doctor prints, a set) then rewrites its entry clean.
  const setMetaOf = (file, m) => { const j = JSON.parse(fs.readFileSync(file, "utf8")); j.meta = Object.assign(j.meta || {}, m); fs.writeFileSync(file, JSON.stringify(j, null, 2)); };
  const rbRow = (name, webEntry, aMeta) => {
    const r = repo(name, { sub: ["app"], feature: false });
    const web = path.join(r.top, "web");
    S.initProject(web, ["core"], "en");
    handRoadmap(web);
    git(r.top, "add", "-A");
    git(r.top, "commit", "-qm", "web");
    setMetaOf(path.join(web, ".specs", "roadmap.json"), { approvalGuard: "deny" }); // B guarded by hand; its record entry is broken
    const cd = path.join(r.top, ".git");
    const text = js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { app: { approvalGuard: "ask", by: "set" }, web: webEntry } } });
    put(recFile(cd), text);
    const before = P.ratchetEntryOf(text, "web");
    setMetaOf(r.roadmap, aMeta); // A's level raised by hand: its next reading records it
    let threw = null;
    try { S.approvalGuardLevel(r.p); } catch (e) { threw = String((e && e.message) || e).slice(0, 120); }
    const rec = readRec(cd);
    const pj = rec && rec.ratchet && rec.ratchet.projects;
    const keptB = !!pj && Object.prototype.hasOwnProperty.call(pj, "web") && JSON.stringify(pj.web) === JSON.stringify(webEntry);
    git(r.top, "checkout", "--", "web/.specs/roadmap.json");
    const lvlB = S.approvalGuardLevel(web);
    // the remedy doctor prints — B's own init (a set) — rewrites B's entry as a clean object (MG4: never a copy of the broken value)
    S.initProject(web, ["core"], "en", { approvalGuard: "deny" });
    const eB = entry(cd, "web"), pB = P.ratchetEntryOf(fs.readFileSync(recFile(cd), "utf8"), "web");
    const cleanB = !!eB && typeof eB === "object" && !Array.isArray(eB) && Object.keys(eB).every((k) => ["approvalGuard", "at", "by"].includes(k)) && eB.by === "set" && !!pB && !pB.broken && pB.approvalGuard === "deny";
    return { threw, eA: entry(cd, "app"), keptB, meta: rec && rec.meta, before, lvlB, cleanB, eB };
  };
  const RB = {
    raiseAG: rbRow("rb-ag", "deny", { approvalGuard: "deny" }),
    raiseGuard: rbRow("rb-guard", "deny", { approvalGuard: "ask", guard: "tests" }),
    nullEntry: rbRow("rb-null", null, { approvalGuard: "deny" }),
  };
  all("1.46 RATCHET (RB, fix round 1, MG1–MG4): a reading's raise in project A over a record whose project B entry is no object (a string, null) records A's raise and carries B's entry as it is; the record's meta stays deny (A raising only its edit guard); B's roadmap.json rolled back, B reads what the record read before A's raise (deny), never off; B's own init then rewrites its entry clean (got " +
    js(RB) + ")", {
    "A's raise recorded, nothing thrown": () => Object.values(RB).every((x) => x.threw === null && !!x.eA && x.eA.by === "seen") &&
      RB.raiseAG.eA.approvalGuard === "deny" && RB.raiseGuard.eA.guard === "tests" && RB.raiseGuard.eA.approvalGuard === "ask" && RB.nullEntry.eA.approvalGuard === "deny",
    "B's entry carried as it is": () => Object.values(RB).every((x) => x.keptB),
    "the record's meta not lowered by a raise": () => Object.values(RB).every((x) => !!x.meta && x.meta.approvalGuard === "deny"),
    "B after the rollback: the record's reading before the raise": () => Object.values(RB).every((x) => !!x.before && x.before.broken === true && x.before.approvalGuard === "deny" && x.lvlB === "deny"),
    "B's own init (a set) rewrites its entry clean": () => Object.values(RB).every((x) => x.cleanB),
  });

  // ---- RS (fix round 2, R2-GUARD-03 — RB's rule for a SET; M3a–M3d): an init in project A — the user's own, the agent's raise-init and its
  // `init --guard tests` that the hook lets through — carries every entry it does not own as it is (B's broken entry kept byte-equal) and
  // holds the record's meta while the record holds an entry it can't read whole (the agent's init --guard tests wrote it from deny to ask).
  // B's roadmap.json rolled back, B reads deny — never off — and the agent's follow-up `approve --force` in B is refused. The namesake that
  // stays: a record that doesn't parse is rewritten by the set (init's, by design).
  const monoAB = (name) => {
    const r = repo(name, { sub: ["app"], feature: false });
    const web = path.join(r.top, "web");
    S.initProject(web, ["core"], "en");
    handRoadmap(web);
    S.createFeature(web, "alpha", ["core"], "", undefined, "en");
    git(r.top, "add", "-A");
    git(r.top, "commit", "-qm", "web");
    return { r, web, cd: path.join(r.top, ".git") };
  };
  const rsRow = (name, act) => {
    const { r, web, cd } = monoAB(name);
    S.initProject(r.p, ["core"], "en", { approvalGuard: "ask" });
    S.initProject(web, ["core"], "en", { approvalGuard: "deny" });
    const j = readRec(cd);
    j.ratchet.projects.web = "deny"; // B's entry no object (a hand edit, another version)
    put(recFile(cd), js(j, null, 2));
    const hook = act(r);
    const rec = readRec(cd);
    const pj = rec && rec.ratchet && rec.ratchet.projects;
    const keptB = !!pj && Object.prototype.hasOwnProperty.call(pj, "web") && pj.web === "deny";
    git(r.top, "checkout", "--", "web/.specs/roadmap.json");
    const lvlB = S.approvalGuardLevel(web);
    const follow = decision(bash(web, "dev-spec approve alpha design --force")).d;
    return { hook, eA: entry(cd, "app"), keptB, meta: rec && rec.meta && rec.meta.approvalGuard, lvlB, follow };
  };
  const RS = {
    userInit: rsRow("rs-user", (r) => { S.initProject(r.p, ["core"], "en", { approvalGuard: "deny" }); return "user"; }),
    agentRaise: rsRow("rs-raise", (r) => { const h = decision(bash(r.p, "dev-spec init --approval-guard deny")).d; S.initProject(r.p, ["core"], "en", { approvalGuard: "deny" }); return h; }),
    agentGuard: rsRow("rs-guard", (r) => { const h = decision(bash(r.p, "dev-spec init --guard tests")).d; S.initProject(r.p, ["core"], "en", { guard: "tests" }); return h; }),
  };
  const gz = monoAB("rs-garbage");
  const GARBAGE_RS = '{"meta": {"approvalGuard": "ask"}, "ratchet": oops';
  put(recFile(gz.cd), GARBAGE_RS);
  S.initProject(gz.r.p, ["core"], "en", { approvalGuard: "deny" });
  const eGz = entry(gz.cd, "app"), pGz = P.ratchetEntryOf(fs.readFileSync(recFile(gz.cd), "utf8"), "app");
  all("1.46 RATCHET (RS, fix round 2, R2-GUARD-03): an init in project A — the user's, the agent's raise-init and its init --guard tests the hook lets through — carries project B's broken entry as it is and keeps the record's meta at deny; B's roadmap.json rolled back, B reads deny and the follow-up approve --force there is refused; a record that doesn't parse is still rewritten by the set (got " +
    js({ RS, garbage: { eGz, pGz } }) + ")", {
    "the agent's inits pass the hook (the premise)": () => RS.agentRaise.hook === null && RS.agentGuard.hook === null,
    "A's set recorded": () => !!RS.userInit.eA && RS.userInit.eA.approvalGuard === "deny" && !!RS.agentRaise.eA && RS.agentRaise.eA.approvalGuard === "deny" &&
      !!RS.agentGuard.eA && RS.agentGuard.eA.guard === "tests" && RS.agentGuard.eA.approvalGuard === "ask",
    "B's entry carried as it is": () => Object.values(RS).every((x) => x.keptB),
    "the record's meta not lowered": () => Object.values(RS).every((x) => x.meta === "deny"),
    "B after the rollback: deny, never off": () => Object.values(RS).every((x) => x.lvlB === "deny"),
    "the follow-up approve --force in B: refused": () => Object.values(RS).every((x) => x.follow === "deny"),
    "the namesake: a record that doesn't parse is rewritten by the set": () => !!eGz && eGz.approvalGuard === "deny" && eGz.by === "set" && !!pGz && !pGz.broken,
  });

  // ---- RP (fix round 2, R2-GUARD-04): a revocation in project A over a record whose project B entry is no object is not kept (unparsed) —
  // its note points at spec_doctor run in the project whose entry can't be read: doctor in B prints the init line, doctor in A does not.
  const rp = monoAB("rp-other");
  S.initProject(rp.r.p, ["core"], "en", { approvalGuard: "deny" });
  S.initProject(rp.web, ["core"], "en", { approvalGuard: "deny" });
  S.createFeature(rp.r.p, "alpha", ["core"], "", undefined, "en");
  approveBefore(rp.r.p, "alpha", "requirements");
  S.approvePhase(rp.r.p, "alpha", "requirements", "t", { force: true });
  const jRp = readRec(rp.cd);
  jRp.ratchet.projects.web = "deny";
  put(recFile(rp.cd), js(jRp, null, 2));
  const rvRp = S.approvePhase(rp.r.p, "alpha", "requirements", "t", { revoke: true });
  const dRpA = doctorCheck(rp.r.p, "guard-floor"), dRpB = doctorCheck(rp.web, "guard-floor");
  const POINT = { en: "spec_doctor, run in the project whose entry can't be read,", pt: "o spec_doctor, executado no projeto cuja entrada não se consegue ler,", es: "spec_doctor, ejecutado en el proyecto cuya entrada no se puede leer," };
  all("1.46 RATCHET (RP, fix round 2, R2-GUARD-04): a revocation in A over B's broken entry is not kept (unparsed) and its note points at spec_doctor run in the project whose entry can't be read — doctor in B prints the init line, doctor in A does not (got " +
    js({ tail: String(rvRp.message || "").slice(-200), dRpA, dRpB }) + ")", {
    "the revoke stands, said not kept (unparsed)": () => rvRp.ok === true && typeof rvRp.message === "string" && rvRp.message.endsWith(NOTKEPT(UNPARSED)),
    "the note names where doctor shows it (en / pt / es)": () => ["en", "pt", "es"].every((l) => String(I18N.msg(l).approvalGuard.recordWhy.unparsed || "").includes(POINT[l])),
    "doctor in B: the init line": () => !!dRpB && dRpB.status === "warn" && dRpB.detail.endsWith(" init --approval-guard deny"),
    "doctor in A: no init line": () => !dRpA || !String(dRpA.detail || "").includes(" init --approval-guard"),
  });

  // ---- RL (fix round 3, R3-DSD-07 — RS's hold judged on the record AS WRITTEN; C1–C4): the user's own init --approval-guard off over a
  // record whose broken entry is the project's OWN (a string, an off-ladder value) rewrites that entry and lowers the record's meta with it —
  // a command aimed at the record itself is then judged at off (silent), as for a sound entry; a second identical init changes nothing; in a
  // monorepo, web's own init (the remedy doctor prints there) releases the meta app's init held for web's broken entry. What still holds it:
  // a broken entry the set carries — another project's (web's, before its own init), or a ghost one (a key no project answers to).
  const rmRec = (p, cwd) => decision(bash(p, "rm -f .git/.specs/roadmap.json", cwd)).d;
  const metaOf = (cd) => { const j = readRec(cd); return j && j.meta ? j.meta.approvalGuard : null; };
  const rlSingle = (name, broken) => {
    const r = repo(name);
    const cd = path.join(r.top, ".git");
    S.initProject(r.p, ["core"], "en", { approvalGuard: "deny" });
    const j = readRec(cd);
    broken(j.ratchet.projects);
    put(recFile(cd), js(j, null, 2));
    S.initProject(r.p, ["core"], "en", { approvalGuard: "off" });
    const out = { entry: entry(cd, "."), meta: metaOf(cd), level: S.approvalGuardLevel(r.p), rm: rmRec(r.p) };
    S.initProject(r.p, ["core"], "en", { approvalGuard: "off" });
    out.meta2 = metaOf(cd);
    out.rm2 = rmRec(r.p);
    return out;
  };
  const RL = {
    ownString: rlSingle("rl-string", (pj) => { pj["."] = "deny"; }),
    ownOffLadder: rlSingle("rl-ladder", (pj) => { pj["."] = Object.assign({}, pj["."], { approvalGuard: "strict" }); }),
    ghost: rlSingle("rl-ghost", (pj) => { pj["gone-sub"] = "deny"; }),
  };
  const rl5 = monoAB("rl-mono");
  S.initProject(rl5.r.p, ["core"], "en", { approvalGuard: "deny" });
  S.initProject(rl5.web, ["core"], "en", { approvalGuard: "deny" });
  const j5 = readRec(rl5.cd);
  j5.ratchet.projects.web = "deny";
  put(recFile(rl5.cd), js(j5, null, 2));
  S.initProject(rl5.r.p, ["core"], "en", { approvalGuard: "off" });
  const mono = { afterApp: { meta: metaOf(rl5.cd), app: S.approvalGuardLevel(rl5.r.p), rm: rmRec(rl5.r.top, rl5.r.top) } };
  S.initProject(rl5.web, ["core"], "en", { approvalGuard: "off" });
  mono.afterWeb = { meta: metaOf(rl5.cd), web: S.approvalGuardLevel(rl5.web), eWeb: entry(rl5.cd, "web"), rm: rmRec(rl5.r.top, rl5.r.top) };
  const lowered = (x) => !!x.entry && x.entry.approvalGuard === "off" && x.entry.by === "set" && x.meta === "off" && x.level === "off" && x.rm === null;
  all("1.46 RATCHET (RL, fix round 3, R3-DSD-07): the user's own init --approval-guard off rewrites the project's own broken entry (a string, an off-ladder value) and lowers the record's meta with it (a command aimed at the record then silent), and a second init keeps it so; in a monorepo web's own init releases the meta app's init held for web's broken entry; a ghost broken entry still holds the meta at deny (got " +
    js({ RL, mono }) + ")", {
    "the own string entry: rewritten, meta off, the record's rm silent": () => lowered(RL.ownString),
    "the own off-ladder entry: rewritten, meta off, the record's rm silent": () => lowered(RL.ownOffLadder),
    "a second identical init: meta still off": () => RL.ownString.meta2 === "off" && RL.ownString.rm2 === null && RL.ownOffLadder.meta2 === "off",
    "a ghost broken entry: the project lowered, the meta held at deny, the record's rm refused": () => !!RL.ghost.entry && RL.ghost.entry.approvalGuard === "off" && RL.ghost.level === "off" &&
      RL.ghost.meta === "deny" && RL.ghost.rm === "deny" && RL.ghost.meta2 === "deny",
    "monorepo, after app's init: web's broken entry holds the meta at deny": () => mono.afterApp.meta === "deny" && mono.afterApp.app === "off" && mono.afterApp.rm === "deny",
    "monorepo, after web's own init: meta off, the record's rm silent": () => mono.afterWeb.meta === "off" && mono.afterWeb.web === "off" && !!mono.afterWeb.eWeb && mono.afterWeb.eWeb.approvalGuard === "off" && mono.afterWeb.rm === null,
  });

  // ---- LK1 (R1-RAT-04, MF5–MF10): a record lock held past every reading (planted, naming a live pid) keeps a project guarded before 1.46
  // unrecorded — the raise tries the lock once and goes on; doctor's guard-floor says so (W2's reporter: the lock, never init's "run the
  // same init again"). Freed, the same reading records it and doctor is silent.
  const rlk = repo("lk1");
  preGuard(rlk);
  fs.mkdirSync(path.join(rlk.top, ".git", ".specs"), { recursive: true });
  const lockLk = path.join(rlk.top, ".git", ".specs", ".roadmap.lock");
  fs.writeFileSync(lockLk, hostNote(process.pid));
  const dLk = doctorCheck(rlk.p, "guard-floor");
  const noneLk = !fs.existsSync(recFile(path.join(rlk.top, ".git")));
  fs.rmSync(lockLk, { force: true });
  const dLk2 = doctorCheck(rlk.p, "guard-floor");
  const eLk = entry(path.join(rlk.top, ".git"), ".");
  const SEEN = (why) => (typeof AGEN.recordNotSeen === "function" ? AGEN.recordNotSeen(why) : "(no recordNotSeen on this tree)");
  all("1.46 RATCHET (LK1, R1-RAT-04, MF5–MF10): a project guarded before 1.46 whose record lock is held by a live process — doctor's guard-floor warns that the record does not hold it (its lock stayed busy, never init's remedy) and nothing is recorded; the lock freed, the reading records deny and doctor is silent (got " +
    js({ dLk, noneLk, dLk2, eLk }) + ")", {
    "a warn: not in the record, the lock": () => !!dLk && dLk.status === "warn" && dLk.detail === SEEN(AGEN.recordWhy.lockBusy),
    "never init's remedy": () => !!dLk && !dLk.detail.includes(AGEN.recordWhy.busy),
    "nothing recorded while held": () => noneLk,
    "freed: recorded, doctor silent": () => dLk2 === null && !!eLk && eLk.approvalGuard === "deny" && eLk.by === "seen",
  });

  // ---- T22 (M26): the walk and the record are read once per engine call — the fs calls under the repository's git dir for one call that
  // reads every feature's .state.json are the same with 1 feature and with 10
  const r22a = repo("t22a");
  guardUp(r22a, { approvalGuard: "ask" });
  const r22b = repo("t22b");
  for (let i = 2; i <= 10; i++) S.createFeature(r22b.p, "f" + i, ["core"], "", undefined, "en");
  guardUp(r22b, { approvalGuard: "ask" });
  // (under the git dir's REAL path: the walk starts from the project's real path — tmp may be an 8.3 alias on Windows)
  const calls22 = (r) => { const c = fsCalls(fs.realpathSync.native(path.join(r.top, ".git")) + path.sep, () => S.listFeatures(r.p)); return Object.values(c).reduce((a, b) => a + b, 0); };
  const c22a = calls22(r22a), c22b = calls22(r22b);
  all("1.46 RATCHET (T22, M26): one engine call reading 1 vs 10 features' .state.json makes the same number of fs calls under the git dir (the walk and the record, once per call) (got " + js({ c22a, c22b }) + ")", {
    "the record is read": () => c22a > 0,
    "the same with 10 features": () => c22a === c22b,
  });

  // ---- T23 (M29): a broken site never drops a valid one's values — a decoy gitfile naming nothing in app/, the top's record holding the
  // project's guard tests: the edit guard stays on (tests), the approval guard ask at least
  const r23 = repo("t23", { sub: ["app"] });
  guardUp(r23, { guard: "tests" });
  rollback(r23);
  put(path.join(r23.p, ".git"), "gitdir: ./nowhere\n");
  const f23 = S.guardFloor(r23.p);
  all("1.46 RATCHET (T23, M29): a decoy app/.git file naming nothing (broken) beside the top's record holding guard tests — the edit guard stays tests, the approval guard reads ask (got " +
    js({ f23, g: S.guardLevel(r23.p), lvl: S.approvalGuardLevel(r23.p) }) + ")", {
    "the edit guard: tests": () => S.guardLevel(r23.p) === "tests",
    "broken: ask": () => !!f23 && f23.broken === true && S.approvalGuardLevel(r23.p) === "ask",
  });

  // ---- M33: the record's entries are read as OWN keys — a project in a folder named constructor (or __proto__) reads no entry from the
  // prototype; the record's projects may hold such a key and it is written and read as any other
  const r33 = repo("t33", { sub: ["constructor"], feature: false });
  put(recFile(path.join(r33.top, ".git")), js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { other: { approvalGuard: "deny" } } } }));
  const lv33 = S.approvalGuardLevel(r33.p);
  const pr33 = P.ratchetEntryOf('{"ratchet": {"v": 1, "projects": {"__proto__": {"approvalGuard": "deny"}}}}', "__proto__");
  const pr33b = P.ratchetEntryOf('{"ratchet": {"v": 1, "projects": {}}}', "toString");
  all("1.46 RATCHET (M33): a project keyed \"constructor\" with no entry of its own reads off (never the prototype's); a \"__proto__\" key in the record is read as its own entry; \"toString\" as none (got " +
    js({ lv33, pr33, pr33b }) + ")", {
    "constructor: off": () => lv33 === "off",
    "__proto__: its own entry": () => !!pr33 && pr33.approvalGuard === "deny" && !pr33.broken,
    "toString: none": () => pr33b === null,
  });

  // ---- doctor's guard-floor (S2): after the rollback of T1, the settings the record holds above the tracked ones, each with the init line
  // that lowers it (the user's own); a project whose record agrees with its roadmap.json has none
  const d1 = doctorCheck(r1.p, "guard-floor");
  const r1ok = repo("t1-agree");
  guardUp(r1ok);
  const dOk = doctorCheck(r1ok.p, "guard-floor");
  all("1.46 RATCHET (S2): doctor's guard-floor after the rollback names approvalGuard deny / guard tests / evidence observed against roadmap.json's off / off / reported, with the init lines; none where the record agrees (got " +
    js({ d1, dOk }) + ")", {
    "a warn": () => !!d1 && d1.status === "warn",
    "the three rows": () => !!d1 && ["approvalGuard deny (roadmap.json: off)", "guard tests (roadmap.json: off)", "evidence observed (roadmap.json: reported)"].every((s) => d1.detail.includes(s)),
    "the init lines": () => !!d1 && [" init --approval-guard off", " init --guard off", " init --evidence reported"].every((s) => d1.detail.includes(s)),
    "none where the record agrees": () => dOk === null,
  });

  // ---- W4 (1.46.1 — dev-guardian 3.22's baseline scan, guards.js writeSite): a `.git` file (or folder) and its gitdir's `commondir` are
  // files an agent can make anywhere, so the site's common dir may be another project. The record is never written into a .specs/
  // holding a project's content besides its roadmap.json (probe.js specsHoldProject — checked before anything is made there, MW1, and
  // again under the lock, MW2), nor over a roadmap.json that parses with no ratchet object (MW3); a real record's folder holding the
  // engine's own leftovers is still written (MW4: the rule is never the whole project rule — roadmap.json is the record itself).
  const W4 = path.join(BASE, "w4");
  const AGW = I18N.msg("en").approvalGuard;
  // the refusal's note names the folder it found (fix round, R1461-03 / -04): its .specs/ real path
  const FAILED_NR = (specsDir) => (AGW.recordWhy && typeof AGW.recordWhy.notRecord === "function" && typeof AGW.recordFailed === "function"
    ? AGW.recordFailed(AGW.recordWhy.notRecord(fs.realpathSync.native(specsDir))) : "(no recordWhy.notRecord(dir) on this tree)");
  const NOT_RECORDED = typeof AGW.recordFailed === "function" ? AGW.recordFailed("\u0000").split("\u0000")[0] : "(no recordFailed)";
  // a project at <name> whose `.git` (a file, or a folder holding HEAD) leads through a gitdir's commondir to `target`
  const planted = (name, target, asFolder) => {
    const p = path.join(W4, name);
    S.initProject(p, ["core"], "en");
    const gd = asFolder ? path.join(p, ".git") : path.join(p, "gd");
    put(path.join(gd, "HEAD"), "ref: refs/heads/main\n");
    put(path.join(gd, "commondir"), slash(path.relative(gd, target)) + "\n");
    if (!asFolder) put(path.join(p, ".git"), "gitdir: ./gd\n");
    return p;
  };
  const bytesOf = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return null; } };
  // the set: B an initialized project at deny — its steering is a project's (MW1's check); the planted .git a file, then a folder
  const wB = path.join(W4, "B");
  S.initProject(wB, ["core"], "en", { approvalGuard: "deny" });
  const wBrm = path.join(wB, ".specs", "roadmap.json"), wB0 = bytesOf(wBrm);
  const wA = planted("A", wB, false), wAf = planted("Af", wB, true);
  const setA = S.initProject(wA, ["core"], "en", { guard: "tests" });
  const setAf = S.initProject(wAf, ["core"], "en", { guard: "tests" });
  // MW3: a .specs/ holding nothing but a hand-made roadmap.json at deny with no ratchet object
  const wR = path.join(W4, "R"), wRrm = path.join(wR, ".specs", "roadmap.json");
  put(wRrm, JSON.stringify({ meta: { approvalGuard: "deny" } }, null, 2) + "\n");
  const wR0 = bytesOf(wRrm), wAr = planted("Ar", wR, false);
  const setAr = S.initProject(wAr, ["core"], "en", { guard: "tests" });
  // the raise: B2 with a feature and its roadmap.json deleted (ask); A2 at guard tests — any reading of A2 raises into the nearest site
  const wB2 = path.join(W4, "B2");
  S.initProject(wB2, ["core"], "en");
  S.createFeature(wB2, "alpha", ["core"], "", undefined, "en");
  fs.rmSync(path.join(wB2, ".specs", "roadmap.json"));
  const lvB2a = S.approvalGuardLevel(wB2);
  const wA2 = planted("A2", wB2, false);
  S.initProject(wA2, ["core"], "en", { guard: "tests" });
  const st2 = S.approvalGuardState(wA2);
  // MW1: the same raise with B2's own roadmap lock held by a live holder — refused before the lock is tried, never "busy"
  const lockB2 = path.join(wB2, ".specs", ".roadmap.lock");
  fs.writeFileSync(lockB2, hostNote(process.pid));
  const lock0 = bytesOf(lockB2);
  const st2l = S.approvalGuardState(wA2);
  const lockKept = bytesOf(lockB2) === lock0;
  fs.rmSync(lockB2, { force: true });
  const lvB2b = S.approvalGuardLevel(wB2);
  // MW2: the race — B3's .specs/ empty when the set looks; a child holds B3's lock, then gives B3 a steering/ folder while the set waits
  const wB3 = path.join(W4, "B3");
  fs.mkdirSync(path.join(wB3, ".specs"), { recursive: true });
  const wA3 = planted("A3", wB3, false);
  const ready3 = path.join(W4, "b3.ready");
  const child3 = spawn(process.execPath, ["-e", [
    "const fs = require('fs'), os = require('os'), path = require('path');",
    "const [specs, ready] = process.argv.slice(1);",
    "fs.writeFileSync(path.join(specs, '.roadmap.lock'), JSON.stringify({ pid: process.pid, host: os.hostname(), at: new Date().toISOString() }), { flag: 'wx' });",
    "fs.writeFileSync(ready, 'held');",
    "setTimeout(() => { fs.mkdirSync(path.join(specs, 'steering')); fs.rmSync(path.join(specs, '.roadmap.lock'), { force: true }); }, 1500);",
  ].join("\n"), path.join(wB3, ".specs"), ready3], { stdio: "ignore", windowsHide: true });
  const exited3 = new Promise((res) => child3.on("exit", res));
  for (let i = 0; i < 200 && !fs.existsSync(ready3); i++) await new Promise((res) => setTimeout(res, 50));
  const held3 = fs.existsSync(ready3);
  const setA3 = held3 ? S.initProject(wA3, ["core"], "en", { guard: "tests" }) : null; // waits for the child's lock (sync)
  await exited3;
  const b3rm = fs.existsSync(path.join(wB3, ".specs", "roadmap.json"));
  // MW4 (the namesake): a real repository whose record folder holds the engine's own leftovers — a .gitignore, a temp file, a tombstone
  const rw4 = repo("w4-real");
  const cdw4 = path.join(rw4.top, ".git");
  put(path.join(cdw4, ".specs", ".gitignore"), ".roadmap.lock\n");
  put(path.join(cdw4, ".specs", "roadmap.json.1234.5678.tmp"), "{}");
  fs.mkdirSync(path.join(cdw4, ".specs", ".removing-1"), { recursive: true });
  const upw4 = S.initProject(rw4.p, ["core"], "en", { approvalGuard: "deny" });
  const ew4 = entry(cdw4, ".");
  all("1.46.1 RATCHET (W4, MW1–MW4): a planted .git file or folder whose gitdir's commondir names another project never gets the record written there — an initialized project at deny keeps its roadmap.json byte for byte and its level, a hand-made roadmap.json with no ratchet object is left as it was, a project whose roadmap.json was deleted gets none (ask stays ask) even with its own lock held (refused before it, never busy), a .specs/ given a steering folder while the set waited for its lock is refused under it; init and the reading say not recorded (notRecord); a real record's folder holding the engine's leftovers is still written (got " +
    js({ setA: setA.guardNote, setAf: setAf.approvalGuardNote, setAr: setAr.guardNote, st2: st2.raised, st2l: st2l.raised, lv: [lvB2a, lvB2b, S.approvalGuardLevel(wB), S.approvalGuardLevel(wR)], lockKept, held3, setA3: setA3 && setA3.guardNote, b3rm, upw4: upw4.approvalGuardNote, ew4 }) + ")", {
    "a .git file: B's roadmap.json byte for byte, B at deny": () => bytesOf(wBrm) === wB0 && S.approvalGuardLevel(wB) === "deny",
    "init says not recorded (notRecord), naming B's .specs/": () => typeof setA.guardNote === "string" && setA.guardNote.endsWith(" " + FAILED_NR(path.join(wB, ".specs"))),
    "a .git folder with a commondir: the same": () => typeof setAf.guardNote === "string" && setAf.guardNote.endsWith(" " + FAILED_NR(path.join(wB, ".specs"))) && bytesOf(wBrm) === wB0,
    "MW3 a roadmap.json with no ratchet object: left as it was, at deny": () => bytesOf(wRrm) === wR0 && S.approvalGuardLevel(wR) === "deny" && typeof setAr.guardNote === "string" && setAr.guardNote.endsWith(" " + FAILED_NR(path.join(wR, ".specs"))),
    "MW3 refused before anything is made there (no lock, no .gitignore)": () => fs.readdirSync(path.join(wR, ".specs")).join(",") === "roadmap.json",
    "the raise: nothing written into B2, ask stays ask": () => lvB2a === "ask" && lvB2b === "ask" && !fs.existsSync(path.join(wB2, ".specs", "roadmap.json")),
    "the raise says notRecord, its detail B2's .specs/": () => !!st2.raised && st2.raised.ok === false && st2.raised.why === "notRecord" && st2.raised.detail === fs.realpathSync.native(path.join(wB2, ".specs")),
    "MW1 B2's lock held: notRecord, never busy, the lock untouched": () => !!st2l.raised && st2l.raised.why === "notRecord" && lockKept,
    "MW2 the race: the child held the lock": () => held3,
    "MW2 refused under the lock, nothing written into B3": () => !!setA3 && typeof setA3.guardNote === "string" && setA3.guardNote.endsWith(" " + FAILED_NR(path.join(wB3, ".specs"))) && !b3rm,
    "MW4 a real record folder with the engine's leftovers: written": () => !!ew4 && ew4.approvalGuard === "deny" && ew4.by === "set" && !String(upw4.approvalGuardNote || "").includes(NOT_RECORDED),
  });

  // ---- R1461-01 (1.46.1 fix round): the site pinned to its REAL path once (guards.js writeSite). MP1: a junction J in the commondir's
  // path, flipped to B the moment the record's temp file is opened (injected: fs.openSync wrapped — the attacker's race won), no longer
  // sends the write into B — the record lands in the folder J named at the check. MP2: a real folder of the pinned path swapped for a
  // link to B after the checks (injected at the writer's reading of its .specs' real path under the lock) is refused (notFolder), B
  // untouched. Stated: a swap in the instant between that reading and the temp file's open.
  const W5 = path.join(BASE, "w5"), LT = WIN ? "junction" : "dir";
  const wB5 = path.join(W5, "B");
  S.initProject(wB5, ["core"], "en", { approvalGuard: "deny" });
  S.initProject(wB5, ["core"], "en", { guard: "tests" });
  S.createFeature(wB5, "alpha", ["core"], "", undefined, "en");
  const wB5rm = path.join(wB5, ".specs", "roadmap.json"), wB50 = bytesOf(wB5rm);
  const C5 = path.join(W5, "C"), J5 = path.join(W5, "J"), C6 = path.join(W5, "C6");
  fs.mkdirSync(C5, { recursive: true });
  fs.mkdirSync(C6, { recursive: true });
  let linked5 = true;
  try { fs.symlinkSync(C5, J5, LT); } catch { linked5 = false; }
  const unlink5 = (p) => { try { fs.unlinkSync(p); } catch { try { fs.rmdirSync(p); } catch { /* gone */ } } };
  if (!linked5) skip("1.46.1 RATCHET (R1461-01, MP1–MP2): the record's site pinned to its real path", "no junction / symlink could be made here");
  else {
    // the temp file's folder in any spelling the writer may use: C's real path (pinned), J under W5's real path (the walk's long
    // names — an unpinned writer's) or as built here
    const realC5 = fs.realpathSync.native(C5), realJ5 = path.join(fs.realpathSync.native(W5), "J"), wA5 = planted("A5", J5, false);
    const realOpen = fs.openSync;
    let flipped5 = false;
    fs.openSync = function (p, ...rest) {
      if (!flipped5 && typeof p === "string" && p.endsWith(".tmp") && [realC5, realJ5, J5].some((d) => p.startsWith(d + path.sep))) {
        flipped5 = true;
        unlink5(J5);
        fs.symlinkSync(wB5, J5, LT);
      }
      return realOpen.call(this, p, ...rest);
    };
    let set5 = null;
    try { set5 = S.initProject(wA5, ["core"], "en", { guard: "tests" }); } finally { fs.openSync = realOpen; }
    unlink5(J5);
    const e5 = entry(realC5, ".");
    // MP2: C6 real when the set looks; under the lock, at the writer's reading of C6/.specs' real path, C6 is moved aside and a link to B
    // takes its name
    const wA6 = planted("A6", C6, false), realC6specs = path.join(fs.realpathSync.native(C6), ".specs");
    const realRp = fs.realpathSync.native;
    let swapped6 = false;
    fs.realpathSync.native = function (p, ...rest) {
      if (!swapped6 && p === realC6specs && fs.existsSync(path.join(realC6specs, ".roadmap.lock"))) {
        swapped6 = true;
        try { fs.renameSync(C6, C6 + "-aside"); fs.symlinkSync(wB5, C6, LT); } catch { swapped6 = "failed"; }
      }
      return realRp.call(this, p, ...rest);
    };
    let set6 = null;
    try { set6 = S.initProject(wA6, ["core"], "en", { guard: "tests" }); } finally { fs.realpathSync.native = realRp; }
    unlink5(C6);
    const FAILED_NF = typeof AGW.recordFailed === "function" ? AGW.recordFailed(AGW.recordWhy.notFolder) : "(no recordFailed)";
    if (swapped6 === "failed") skip("1.46.1 RATCHET (R1461-01, MP2): a folder of the pinned path swapped after the checks", "the folder could not be moved aside here (a handle held on it)");
    all("1.46.1 RATCHET (R1461-01, MP1–MP2): the record's site is pinned to its real path once — a junction in the commondir's path flipped to an initialized project at deny when the record's temp file opens leaves that project byte for byte (the record lands in the folder the junction named at the check); a real folder of the pinned path swapped for a link to it after the checks is refused (notFolder) (got " +
      js({ flipped5, set5: set5 && set5.guardNote, e5, swapped6, set6: set6 && set6.guardNote, lv: S.approvalGuardLevel(wB5), g: S.guardLevel(wB5) }) + ")", Object.assign({
      "MP1 the flip happened": () => flipped5 === true,
      "MP1 B's roadmap.json byte for byte, at deny, guard tests": () => bytesOf(wB5rm) === wB50 && S.approvalGuardLevel(wB5) === "deny" && S.guardLevel(wB5) === "tests",
      "MP1 the record written where the junction pointed at the check": () => !!e5 && e5.guard === "tests" && e5.by === "set",
    }, swapped6 === "failed" ? {} : {
      "MP2 the swap happened under the lock": () => swapped6 === true,
      "MP2 refused (notFolder), B byte for byte": () => !!set6 && typeof set6.guardNote === "string" && set6.guardNote.endsWith(" " + FAILED_NF) && bytesOf(wB5rm) === wB50,
    }));
  }
  // MP4 (the namesake of the re-read): a real repository whose record folder was made as `.git/.SPECS` — where the file system folds
  // case (Windows, macOS) the real path names it in that case, and the re-read compares folded: the record is written, never refused
  const rp4 = repo("w5-case");
  fs.mkdirSync(path.join(rp4.top, ".git", ".SPECS"), { recursive: true });
  const up4 = S.initProject(rp4.p, ["core"], "en", { approvalGuard: "deny" });
  const e4c = entry(path.join(rp4.top, ".git"), ".");
  all("1.46.1 RATCHET (R1461-01, MP4): a repository whose record folder is `.git/.SPECS` gets its record written (the re-read of the pinned path folds case where the file system does) (got " +
    js({ up4: up4.approvalGuardNote, e4c }) + ")", {
    "the record written at deny": () => !!e4c && e4c.approvalGuard === "deny" && e4c.by === "set",
    "no not-recorded note": () => !String(up4.approvalGuardNote || "").includes(NOT_RECORDED),
  });

  // ---- §3.9 the round's admission table: every string this chain adds (S1 held · S2 guardFloor / guardFloorRow · S3 guardRecordBroken ·
  // S4 recordLowered / recordFailed / recordWhy · S5 revokedRestored · a revocation not kept: revocationNotKept / recordWhy.lockBusy /
  // recordWhy.unparsed · a reading's raise not recorded: recordNotSeen), in
  // every language, each argument in place — admits nothing on the stop gate, and after a done claim with a tick lacking evidence each is
  // still sent back
  const LANGS = ["en", "pt", "pt-BR", "es"];
  const pa = path.join(BASE, "admit");
  S.initProject(pa, ["core"], "en");
  const fa = S.createFeature(pa, "Billing", ["core"], "", undefined, "en");
  const RUN = 'node -e "process.exit(0)"';
  fs.writeFileSync(path.join(fa.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: " + RUN + "_\n- [ ] 2. [US1] Refund\n  - _Verify: " + RUN + "_\n**Checkpoint:** US-1 works.\n");
  S.completeTask(pa, "billing", 1, { summary: "by hand" });
  S.completeTask(pa, "billing", 2, { summary: "by hand" });
  const claim = "Checkpoint US-1 reached.\n\n- Tasks done: 1 and 2, both reviewed clean (0 fix rounds).\n- All tests pass.";
  const sentBack = (m) => { const r = S.stopCheck(pa, { message: m }); return r.block === true && r.why === "unverified"; };
  const fnOf = (M, key) => key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), M);
  const ARGS = {
    "approvalGuard.held": () => ["deny", "off"],
    "approvalGuard.recordLowered": null,
    "approvalGuard.recordFailed": () => ["its-why"],
    "approvalGuard.recordWhy.notFolder": null,
    "approvalGuard.recordWhy.unreadable": null,
    "approvalGuard.recordWhy.busy": null,
    "approvalGuard.recordWhy.error": () => ["EIO-detail"],
    "approvalGuard.recordWhy.lockBusy": null,
    "approvalGuard.recordWhy.unparsed": null, // (fix round 1: R1-RAT-02)
    "approvalGuard.recordWhy.notRecord": () => ["C:/repo/.git/.specs"], // (1.46.1 W4; the fix round names the folder)
    "approvalGuard.revocationNotKept": () => ["its-why", "dev-spec upgrade --apply"],
    "approvalGuard.recordNotSeen": () => ["its-why"], // (fix round 1: R1-RAT-04)
    "doctor.guardFloor": () => ["approvalGuard deny (roadmap.json: off)", "dev-spec init --approval-guard off"],
    "doctor.guardFloorRow": () => ["approvalGuard", "deny", "off"],
    "doctor.guardRecordBroken": () => ["dev-spec init --approval-guard ask"],
    "doctor.revokedRestored": () => ["requirements", "2026-01-01T00:00:00.000Z", "2026-02-01T00:00:00.000Z"],
  };
  const rows = [];
  for (const l of LANGS) {
    const M = I18N.msg(l), written = I18N.msg(l === "pt-BR" ? "pt" : l);
    for (const [key, argsOf] of Object.entries(ARGS)) {
      const v = fnOf(M, key), wv = fnOf(written, key), args = argsOf ? argsOf() : [];
      let line = "";
      try { line = typeof v === "function" ? v(...args) : v; } catch { line = ""; }
      line = typeof line === "string" ? line : "";
      rows.push({ l, key, arity: typeof wv === "function" ? wv.length : wv === undefined ? -1 : 0, args: args.length, holds: line.length > 0 && args.every((a) => line.includes(a)),
        admits: S.stopClaims(line).admitted, sent: sentBack(claim + "\n\n" + line) });
    }
  }
  all("1.46 RATCHET (§3.9): every string of the floor — each language, each argument in place — admits nothing, and after a done claim with a tick lacking evidence each is still sent back (got " +
    js(rows.filter((x) => x.admits || !x.sent || !x.holds || x.arity !== x.args).map((x) => [x.l, x.key, x.arity, x.args, x.admits, x.sent, x.holds])) + ")", {
    "the table is complete": () => rows.length === LANGS.length * Object.keys(ARGS).length && rows.every((x) => x.arity === x.args && x.holds),
    "the control: the claim alone is sent back": () => sentBack(claim),
    "none admits": () => rows.every((x) => x.admits === false),
    "each, after the claim: still sent back": () => rows.every((x) => x.sent),
  });

  // ---- 1.57: the record written compact, whatever its depth -------------------------------------------------------------------------
  // probe.js jsonText: JSON.stringify's own text, and the same one where JSON.stringify refuses a value for its depth (Node 18 – 24)
  {
    const real = JSON.stringify;
    const VALUES = ['{"a":[1,-2.5e-7,null,true,false,"x\\n\\"\\u2028\\ud800"],"":{},"e":[],"__proto__":{"b":[{}]},"10":1,"2":[[],[[]]]}', "[]", "{}", "null", "7", '"s"', "[[1],{\"a\":{\"b\":[]}}]"].map((t) => JSON.parse(t));
    const got = [];
    let other = null;
    try {
      JSON.stringify = function (v) { if (v !== null && typeof v === "object") throw new RangeError("depth"); return real.apply(JSON, arguments); };
      for (const v of VALUES) got.push(P.jsonText(v));
      JSON.stringify = () => { throw new TypeError("another"); };
      try { P.jsonText({}); } catch (e) { other = e; }
    } finally { JSON.stringify = real; }
    const deep = "[".repeat(60000) + "]".repeat(60000);
    // a record whose other project holds a value nested 8000 levels deep: the user's set lowers this one's entry — written, compact, that entry
    // as it was, the meta at the strictest entry left (indented, 16 KB of nesting made it tens of MB; refused on Node 18 – 24)
    const r = repo("deep157");
    guardUp(r);
    const f = recFile(path.join(r.top, ".git")), nest = "[".repeat(8000) + "]".repeat(8000);
    const was = JSON.parse(fs.readFileSync(f, "utf8"));
    fs.writeFileSync(f, real(was).replace('"projects":{', '"projects":{"zz/other":{"approvalGuard":"ask","x":' + nest + "},"));
    const before = fs.statSync(f).size, t0 = process.hrtime.bigint();
    const set = S.initProject(r.p, ["core"], "en", { approvalGuard: "off", guard: "off", evidence: "reported" });
    const ms = Number(process.hrtime.bigint() - t0) / 1e6, text = fs.readFileSync(f, "utf8"), rr = P.ratchetReader(text);
    all("1.57 RATCHET: the guards' record is written compact whatever its depth — jsonText's text is JSON.stringify's, a value nested thousands of levels deep in another project's entry stops no write of it and is kept (got " +
      js({ got, other: other && other.name, size: [before, text.length], ms: Math.round(ms), mine: rr.entry && rr.entry("."), meta: text.slice(0, 60), ok: set.ok }) + ")", {
      "the same text where JSON.stringify refuses": () => got.every((t, i) => t === real(VALUES[i])),
      "another error is the caller's": () => other instanceof TypeError,
      "60000 levels": () => P.jsonText(JSON.parse(deep)) === deep,
      "the set lands: this project's entry lowered": () => { const e = P.ratchetEntryOf(text, "."); return !!e && !e.broken && e.approvalGuard === "off"; },
      "the other entry as it was": () => text.includes('"zz/other":{"approvalGuard":"ask","x":' + nest + "}"),
      "the meta at the strictest entry": () => JSON.parse(text).meta.approvalGuard === "ask",
      "compact: no larger than it was": () => text.length <= before + 200,
    });
  }

  // ---- 1.57, review 1: the record's own meta falls only where the user takes the project's approval guard down ----------------------
  {
    const r = repo("meta157");
    guardUp(r, { approvalGuard: "ask" });
    const f = recFile(path.join(r.top, ".git")), meta = () => JSON.parse(fs.readFileSync(f, "utf8")).meta.approvalGuard;
    const high = JSON.parse(fs.readFileSync(f, "utf8"));
    high.meta.approvalGuard = "deny";
    const metaUp = () => fs.writeFileSync(f, js(high) + "\n");
    metaUp();
    S.approvePhase(r.p, "alpha", "requirements", "t", { force: true });
    const rev = S.approvePhase(r.p, "alpha", "requirements", "t", { revoke: true, reason: "x" });
    const revoked = { meta: meta(), kept: Object.keys((entry(path.join(r.top, ".git"), ".") || {}).revoked || {}) };
    metaUp();
    S.initProject(r.p, ["core"], "en", { guard: "tests" });
    const guard = { meta: meta(), guard: (entry(path.join(r.top, ".git"), ".") || {}).guard };
    S.initProject(r.p, ["core"], "en", { approvalGuard: "off" });
    const off = { meta: meta(), level: (entry(path.join(r.top, ".git"), ".") || {}).approvalGuard };
    all("1.57 RATCHET (review 1): a record whose own meta stands above its entries — a revocation and an edit guard raised keep it, the user's own approval guard taken down releases it (got " + js({ rev: rev && rev.ok, revoked, guard, off }) + ")", {
      "a revocation": () => revoked.meta === "deny" && revoked.kept.includes("alpha"),
      "the edit guard raised": () => guard.meta === "deny" && guard.guard === "tests",
      "the approval guard taken down": () => off.meta === "off" && off.level === "off",
    });
  }
};
