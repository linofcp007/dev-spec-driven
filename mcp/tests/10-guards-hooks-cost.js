"use strict";
// Guards and hooks — what the hooks cost and how they run: the stop gate's work-shaped claims, the hooks' exec form, the observe hook's async run and its placeholder pre-filter, SessionStart's dev-spec probe.
// (10-guards-guard-downs.js holds the other hook pre-filters.)

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = async ({ ok, skip, all, remeasure, fsCalls, S, tmp, hookIn, __dirname, require, handRoadmap }) => {
  const js = JSON.stringify;
  const HOOKS = path.join(__dirname, "..", "hooks");
  // The runner may itself run inside Claude Code: its CLAUDE_PROJECT_DIR / SPEC_PROJECT_DIR never leak into the hooks.
  const hookEnv = (env) => ({ ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "", ...(env || {}) });
  // A hook run that could not start or finish (spawn refused under memory pressure, the 20 s timeout) has no output: its stdout /
  // stderr read "" and `spawnFailure` says why — the assertion fails naming it, never a TypeError that ends the file (r14).
  const hook = (name, pl, env, args, cwd) => {
    const r = spawnSync(process.execPath, [...(args || []), path.join(HOOKS, name + ".js")],
      { input: typeof pl === "string" ? pl : js(pl), encoding: "utf8", env: hookEnv(env), cwd: cwd || tmp, timeout: 20000 });
    const spawnFailure = r.error ? String(r.error.code || r.error.message) : r.status === null ? "killed by " + r.signal : null;
    return { ...r, stdout: String(r.stdout || ""), stderr: String(r.stderr || ""), spawnFailure };
  };
  const spawnFailures = (rs) => rs.filter((r) => r.spawnFailure).map((r) => r.spawnFailure);
  const project = (name, lang) => {
    const p = path.join(tmp, name);
    S.initProject(p, ["core"], lang || "en");
    return p;
  };

  // Finding 1 — the stop gate's claims are about the WORK. A bare verb or participle ("verified", "implemented", "completed", PT
  // "verifiquei" / "concluí" / "implementado", ES "verifiqué" / "terminé" / "implementada", a line-start "Listo," / "Done." before an
  // unrelated summary) sent the turn back while any feature active in the last 4 h had an unverified tick — one more model round-trip a
  // turn. First-person completion claims about the work stay; "Work complete — ready to merge." / "Pronto para merge" / "Listo para el
  // merge" claimed nothing.
  {
    const p = project("r7-claims");
    const f = S.createFeature(p, "Pay", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: npm test_\n- [ ] 2. [US1] Refund\n");
    S.completeTask(p, "pay", 1); // ticked just now, no evidence: a claim is sent back
    const gate = (m) => S.stopCheck(p, { message: m });
    const claimed = (m) => { const r = S.stopClaims(m); return r.claim && !r.admitted; };
    // the review's 17 closing messages (none claims the work done), and more of their kind
    const NOT = ["The pay() function is implemented in src/pay.ts and called from api.ts.", "I verified that the bug is in the parser: line 42 drops the last token.",
      "According to the changelog, the migration was completed in 2023.", "I implemented task 3 but could not run npm test here, so it is not verified.",
      "Should I mark task 4 as done?", "Once the tests pass, I'll mark it done.", "Done. I updated the README wording as you asked.", "Here is the summary of the layout you asked about.",
      "Verifiquei o ficheiro e não encontrei o erro.", "Concluí que o problema está na configuração do proxy.", "O método está implementado em src/pay.ts.",
      "Pronto, aqui está o resumo do ficheiro.", "Acabei de ler o código; segue a análise.",
      "Verifiqué el archivo y el error está en la línea 20.", "Terminé de leer el código; aquí tienes el análisis.", "La función está implementada en src/pay.ts.",
      "Listo, aquí tienes el resumen.",
      "I've verified that the cache key includes the tenant id.", "I've finished reading the code; here is what I found.", "Validation is done in the controller, not in the model.",
      "This is done by the middleware before the handler runs.", "Here is how the retry is implemented: it wraps fetch.", "Implemented in 2019, the parser predates the tokenizer.",
      "Terminei de rever o código: o erro está no parser.", "A migração foi concluída em 2023.", "He verificado que el error está en el parser.", "La migración fue completada en 2023."];
    // first-person completion claims about the work (task / feature / everything / the tests), and the misses
    const YES = ["I've implemented task 3.", "I implemented task 3.", "All tasks are done.", "The feature is complete.", "Everything is done.", "Done.", "✅ Done",
      "Implemented and verified.", "Implemented the retry logic in src/pay.ts.", "Work complete — ready to merge.", "The branch is ready to merge.", "Good to go.",
      "Implementei a tarefa 3.", "Está tudo feito.", "A funcionalidade está concluída.", "Terminei.", "Pronto para merge", "Tarefa concluída.",
      "He terminado la tarea.", "Terminé la tarea 2.", "Se han implementado todos los cambios.", "Listo para el merge", "Trabajo terminado.", "Hecho."];
    const falseBlocks = NOT.filter((m) => claimed(m) || gate(m).block);
    const missed = YES.filter((m) => !claimed(m) || gate(m).block !== true || gate(m).why !== "unverified");
    // the Stop hook: a turn that claims nothing about the work ends silent (the claim pre-filter or the engine), a claim is sent back
    const stopPl = (m) => ({ session_id: "s", cwd: p, hook_event_name: "Stop", stop_hook_active: false, last_assistant_message: m });
    const hNot = ["Done. I updated the README wording as you asked.", "Listo, aquí tienes el resumen.", "I verified that the bug is in the parser."].map((m) => hook("stop-hook", stopPl(m)));
    const hYes = ["Work complete — ready to merge.", "Pronto para merge", "Listo para el merge"].map((m) => hook("stop-hook", stopPl(m)));
    const blockOf = (r) => { try { return JSON.parse(r.stdout).decision === "block"; } catch { return false; } };
    ok(!falseBlocks.length && !missed.length && hNot.every((r) => r.status === 0 && r.stdout === "") && hYes.every((r) => r.status === 0 && blockOf(r)),
      "1.25.1 (r7 finding 1): the stop gate claims the WORK only — no bare verb ('I verified that…', 'was completed in 2023', 'Verifiquei o ficheiro', 'Terminé de leer', 'Listo, aquí tienes…', 'Done. I updated the README') is sent back while a recent tick is unverified; first-person completion claims and 'ready to merge' / 'pronto para merge' / 'listo para el merge' are (false blocks: " +
      js(falseBlocks) + ", missed: " + js(missed) + ", hook: " + js(hNot.map((r) => r.stdout.slice(0, 40)).concat(hYes.map(blockOf))) +
      (spawnFailures(hNot.concat(hYes)).length ? ", hook runs that failed to run: " + js(spawnFailures(hNot.concat(hYes))) : "") + ")");
  }

  // Finding 2 — every hook ran in shell form (`node "${CLAUDE_PLUGIN_ROOT}/hooks/x.js"`): on Windows each spawn went through Git Bash
  // (+~40 ms) or, without it, PowerShell (+~300 ms) — three hooks a Write / Edit. Exec form (Claude Code 2.1.139+): `node` spawned
  // directly, the script its one argument, `${CLAUDE_PLUGIN_ROOT}` substituted as a plain string. Every entry, as Claude Code runs it.
  {
    const root = path.join(__dirname, "..");
    const cfg = JSON.parse(fs.readFileSync(path.join(HOOKS, "hooks.json"), "utf8")).hooks;
    const entries = Object.entries(cfg).flatMap(([ev, list]) => list.flatMap((e) => e.hooks.map((h) => ({ ev, h }))));
    const bad = entries.filter(({ ev, h }) => !(h.type === "command" && h.command === "node" && Array.isArray(h.args) && h.args.length === 1 &&
      /^\$\{CLAUDE_PLUGIN_ROOT\}\/hooks\/[\w-]+\.js$/.test(h.args[0]) && fs.existsSync(path.join(root, h.args[0].slice("${CLAUDE_PLUGIN_ROOT}/".length))) && h.timeout === (h.args[0].endsWith("/spec-hook.js") && ev === "SessionStart" ? 20 : 10)))
      .map(({ ev, h }) => ev + ": " + js(h));
    // spawned as Claude Code does in exec form: `node` + the substituted argument (a clone path with a space, unquoted), an irrelevant payload → exit 0, silent
    const spawned = entries.map(({ ev, h }) => spawnSync("node", h.args.map((a) => a.split("${CLAUDE_PLUGIN_ROOT}").join(root)), { input: js({ hook_event_name: ev, cwd: tmp, session_id: "s" }),
      encoding: "utf8", env: hookEnv(), cwd: tmp, timeout: 20000 }));
    const req = (t) => /Claude Code 2\.1\.139 (?:or later|ou posterior|o posterior)/.test(t);
    const install = fs.readFileSync(path.join(root, "INSTALL.md"), "utf8");
    // 1.26: one README per language, the requirement in its Requirements section (the quick start's first line until then)
    const quick = ["README.md", "README.pt.md", "README.es.md"].map((f) => fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n"))
      .map((t) => { const m = t.match(/\n## (?:Requirements|Requisitos)\n/); return m ? t.slice(m.index, m.index + 400) : ""; });
    ok(entries.length >= 10 && !bad.length && spawned.every((r) => r.status === 0 && r.stdout === "") && req(install.slice(0, 600)) && quick.every(req),
      "1.25.1 (r7 finding 2): every hooks.json entry is exec form — command 'node', args [${CLAUDE_PLUGIN_ROOT}/hooks/<script>] (an existing script), timeout 10 (SessionStart's 20: past it the hook says nothing, 1.63) — and runs as Claude Code spawns it (no shell); INSTALL.md and the Requirements of README.md / .pt.md / .es.md require Claude Code 2.1.139+ (got " +
      js({ n: entries.length, bad, spawned: spawned.map((r) => r.status + ":" + r.stdout.slice(0, 30)), quick: quick.map(req) }) + ")");
  }

  // Finding 3 — the observe hook prints nothing and decides nothing, yet ran synchronously after every Bash / PowerShell call: both of
  // its entries (PostToolUse, PostToolUseFailure — the docs exclude no event from `async`) run in the background now. Every other hook
  // answers something (a decision, context) and stays synchronous. 1.42 (S9-c): its third entry, SubagentStop for the plugin's seven
  // agents (the plugin agents' cost — counts only), is async too.
  {
    const cfg = JSON.parse(fs.readFileSync(path.join(HOOKS, "hooks.json"), "utf8")).hooks;
    const all = Object.entries(cfg).flatMap(([ev, list]) => list.flatMap((e) => e.hooks.map((h) => ({ ev, matcher: e.matcher, script: path.basename((h.args || [""])[0]), async: h.async }))));
    const obs = all.filter((x) => x.script === "observe-hook.js");
    const asyncOthers = all.filter((x) => x.script !== "observe-hook.js" && x.async !== undefined);
    const src = fs.readFileSync(path.join(HOOKS, "observe-hook.js"), "utf8");
    ok(js(obs.map((x) => x.ev + "/" + x.matcher + "/" + x.async)) === js(["PostToolUse/^(Bash|PowerShell)$/true", "PostToolUseFailure/^(Bash|PowerShell)$/true",
      "SubagentStop/^(dev-spec-driven:)?spec-(critic|e2e-tester|implementer|reviewer|simplifier|ui-reviewer|verifier)$/true"]) && !asyncOthers.length &&
      !/process\.stdout\.write/.test(src),
      "1.25.1 (r7 finding 3): every observe-hook entry is async (PostToolUse and PostToolUseFailure, Bash|PowerShell; 1.42 S9-c: SubagentStop, the plugin's agents — seven since 1.45, the e2e tester) — it writes nothing to stdout; no other hook is async (got " +
      js({ obs, asyncOthers }) + ")");
  }

  // A probe preloaded into a hook (`node -r probe <hook>`): on exit it writes whether the engine (mcp/lib/spec.js) was loaded.
  const probe = path.join(tmp, "r7-probe.js"), probeOut = path.join(tmp, "r7-probe.out");
  fs.writeFileSync(probe, "process.on('exit', () => require('fs').writeFileSync(" + js(probeOut) + ", String(Object.keys(require.cache).some((k) => /[\\\\/]mcp[\\\\/]lib[\\\\/]spec\\.js$/.test(k)))));\n");
  const probed = (name, pl, env, cwd) => {
    try { fs.unlinkSync(probeOut); } catch { /* none */ }
    const r = hook(name, pl, env, ["-r", probe], cwd);
    return { status: r.status, stdout: r.stdout, engine: fs.existsSync(probeOut) ? fs.readFileSync(probeOut, "utf8") === "true" : null };
  };

  // Finding 1, its cost — the work-shaped claims are larger patterns (47, ~14 K characters): compiled all together the Stop hook's
  // pre-filter took ~50 ms (was ~14). Each language's trigger words (i18n stopGate.triggers) gate its patterns — in the engine
  // (stopClaims) and in the hook (the build's `triggers` groups): the same answers as running every pattern, on handwritten and
  // generated messages of the three languages; a message holding no trigger ends the hook before any claim pattern compiles.
  {
    const HU = require("../hooks/hook-utils.js");
    const f = JSON.parse(fs.readFileSync(path.join(HOOKS, "stop-claims.generated.json"), "utf8"));
    const gated = (m) => {
      const prose = HU.claimPlain(HU.claimProse(m, f.prose), f.prose), idx = new Set(); // 1.51: mayClaim reads the prose without its emphasis
      for (const t of f.triggers || []) if (new RegExp(f.word.pre + t.source + f.word.post, "iu").test(prose)) t.claims.forEach((i) => idx.add(i));
      return idx.size > 0 && HU.claimMatch(m, { ...f, claims: [...idx].sort((a, b) => a - b).map((i) => f.claims[i]) });
    };
    const hand = ["All tasks done.", "I've implemented task 3.", "Feito. Todos os testes passam.", "La tarea 2 está terminada.", "Tudo funcionando.", "Os testes estão passando.",
      "Isso funciona.", "**Status:** DONE_WITH_CONCERNS", "Status: done", "Good to go.", "Ready for review.", "Pronto para merge", "Listo para el merge", "Todo probado.",
      "Hecho ✅", "✅ Feito", "Implementado e verificado.", "Se han implementado todos los cambios.", "14/14 passing", "Everything works now.", "Fully tested.",
      "Here is the summary of the layout.", "Done. I updated the README wording as you asked.", "I verified that the bug is in the parser."];
    let seed = 11;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const frags = ["All", "tasks", "task 3", "is", "are", "done", "complete", "implemented", "verified", "I", "I've", "we", "the feature", "everything", "works", "tests", "pass",
      "ready to merge", "good to go", "Status:", "DONE", "not", "?", ".", ",", "—", "\n", "✅", "a tarefa 2", "está", "foi", "feito", "concluída", "terminei", "implementei", "tudo",
      "pronto para merge", "os testes", "passam", "a passar", "verdes", "funciona", "la tarea", "están", "terminada", "hecho", "listo", "he", "se ha", "completado", "terminé",
      "las pruebas", "pasan", "en verde", "probado", "que", "de leer", "in src/a.ts", "x"];
    const gen = [];
    for (let i = 0; i < 2500; i++) { let m = ""; const n = 1 + Math.floor(rnd() * 10); for (let k = 0; k < n; k++) m += frags[Math.floor(rnd() * frags.length)] + (rnd() < 0.85 ? " " : ""); gen.push(m); }
    const all = hand.concat(gen);
    const differ = all.filter((m) => js(S.stopClaims(m)) !== js(S.stopClaims(m, { allPatterns: true })));
    const filtered = all.filter((m) => S.stopClaims(m).claim && !gated(m));
    const claims = all.filter((m) => S.stopClaims(m).claim).length;
    // the hook: no trigger → silent, no engine; a trigger but no claim → silent, no engine; a claim → the engine's block
    const p = project("r7-triggers");
    const fe = S.createFeature(p, "Pay", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(fe.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: npm test_\n");
    S.completeTask(p, "pay", 1);
    const stop = (m) => probed("stop-hook", { session_id: "s", cwd: p, hook_event_name: "Stop", stop_hook_active: false, last_assistant_message: m });
    const h = ["Here is the summary of the layout.", "Done. I updated the README wording as you asked.", "Tudo funcionando."].map(stop);
    const blocked = (r) => { try { return JSON.parse(r.stdout).decision === "block"; } catch { return false; } };
    ok(f.triggers && f.triggers.length === 3 && !differ.length && !filtered.length && claims > 300 &&
      h[0].stdout === "" && h[0].engine === false && h[1].stdout === "" && h[1].engine === false && blocked(h[2]) && h[2].engine === true,
      "1.25.1 (r7 finding 1): each language's trigger words gate its claim patterns — stopClaims answers as with every pattern, and the hook's gated pre-filter lets every claim through (" +
      all.length + " messages, " + claims + " claims); no trigger, or a trigger without a claim, ends the Stop hook before the engine loads (got " +
      js({ differ: differ.slice(0, 3), filtered: filtered.slice(0, 3), hook: h.map((r) => [r.engine, r.stdout.slice(0, 30)]) }) + ")");
  }

  // Finding 4 — SessionStart (every session of every project: startup, resume, clear, compact) loaded the engine before asking whether
  // a dev-spec project was there: 132 vs 49 ms (`node -e 0`) in a repository without one. The raw probe runs first — the nearest
  // dev-spec .specs/ at or above the cwd (≤ SESSION_MAX_UP levels), the anchors — and only a hit loads the engine.
  // Finding 6 — the context it prints stays bounded: ≤ 20 feature lines, then one "+N more" line.
  {
    const E = require("./lib/engine/index.js");
    const ss = (cwd) => ({ session_id: "s", cwd, hook_event_name: "SessionStart", source: "startup" });
    const none = path.join(tmp, "r7-ss-none", "a", "b", "c");
    fs.mkdirSync(none, { recursive: true });
    const other = path.join(tmp, "r7-ss-other");
    fs.mkdirSync(path.join(other, ".specs", "notes"), { recursive: true }); // another tool's .specs/
    const dev = project("r7-ss-dev");
    S.createFeature(dev, "Alpha", ["core"]);
    const deep = path.join(dev, "src", "a", "b");
    fs.mkdirSync(deep, { recursive: true });
    const big = handRoadmap(project("r7-ss-big")); // roadmap not under test here: its refresh skipped (harness handRoadmap) — 25 creates
    for (let i = 1; i <= 25; i++) S.createFeature(big, "Feature " + i, ["core"]);
    const r = {
      none: probed("spec-hook", ss(none)), other: probed("spec-hook", ss(other)), noCwd: probed("spec-hook", { session_id: "s", hook_event_name: "SessionStart" }, null, none),
      deep: probed("spec-hook", ss(deep)), anchor: probed("spec-hook", ss(none), { CLAUDE_PROJECT_DIR: dev }), big: probed("spec-hook", ss(big)),
    };
    const ctx = (x) => { try { return JSON.parse(x.stdout).hookSpecificOutput.additionalContext; } catch { return ""; } };
    const bigLines = ctx(r.big).split("\n");
    // 1.27: the walk is the project probe's (mcp/lib/probe.js sessionProjects — the one every hook runs), bounded by its SESSION_MAX_UP
    const bound = /probe\(\)|PR\.sessionProjects\(/.test(fs.readFileSync(path.join(HOOKS, "spec-hook.js"), "utf8")) ? require("./lib/probe.js").SESSION_MAX_UP : null;
    ok([r.none, r.other].every((x) => x.status === 0 && x.stdout === "" && x.engine === false) && r.noCwd.status === 0 && r.noCwd.stdout === "" && r.noCwd.engine === false &&
      [r.deep, r.anchor].every((x) => x.engine === true && /alpha/.test(ctx(x))) && bound === E.SESSION_MAX_UP &&
      bigLines.length <= 22 && bigLines.filter((l) => /^\s*\S.*\[core\]/.test(l)).length <= 20 && /\+5 more feature/.test(ctx(r.big)),
      "1.25.1 (r7 findings 4 + 6): SessionStart in a folder without a dev-spec .specs/ (none, another tool's) exits before the engine loads; a project 3 folders above the cwd or named by CLAUDE_PROJECT_DIR still gets its status; the walk is SESSION_MAX_UP; 25 features print ≤ 20 lines + '+5 more' (got " +
      js({ none: r.none, other: r.other, noCwd: r.noCwd.stdout, deep: [r.deep.engine, ctx(r.deep).slice(0, 60)], anchor: r.anchor.engine, bound, big: bigLines.length }) + ")");
  }

  // Finding 5 — the observe hook's pre-filter read a scaffold's untouched `_Verify: [command that proves it, e.g. npm test -- …]_`:
  // every `npm test` loaded the engine (152 vs 59 ms) to log nothing. A whole bracketed _Verify:_ value is a placeholder — out of the
  // text before the match; a real command (`[ -f a ] && npm test`, `npm test`) still passes it.
  {
    const p = project("r7-obs");
    const f = S.createFeature(p, "Login", ["core", "tdd"]); // the scaffold: _Verify: [command that proves it, e.g. npm test -- path/to/file.test.js]_
    const tasksFile = path.join(f.dir, "tasks.md");
    const scaffold = fs.readFileSync(tasksFile, "utf8");
    const log = path.join(f.dir, ".execution", "observed.jsonl");
    const run = (cmd) => probed("observe-hook", { session_id: "s", cwd: p, hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command: cmd },
      tool_response: { stdout: "ok", stderr: "", exit_code: 0 } });
    const lines = () => { try { return fs.readFileSync(log, "utf8").split("\n").filter(Boolean).length; } catch { return 0; } };
    const placeholder = run("npm test");
    fs.writeFileSync(tasksFile, scaffold + "\n- [ ] 9. [US1] Backticked placeholder\n  - _Verify: `[npm test]`_\n");
    const backticked = run("npm test");
    fs.writeFileSync(tasksFile, scaffold + "\n- [ ] 9. [US1] Shell test\n  - _Verify: [ -f package.json ] && npm test_\n");
    const shellTest = run("npm test");
    fs.writeFileSync(tasksFile, scaffold + "\n- [ ] 9. [US1] Real\n  - _Verify: npm test_\n");
    const before = lines();
    const real = run("npm test");
    ok(!/npm test/.test(scaffold.replace(/_Verify:[ \t]*`*[ \t]*\[[^\n]*?\][ \t]*`*[ \t]*_/gi, " ")) && /_Verify: \[[^\]\n]*npm test/.test(scaffold) &&
      [placeholder, backticked].every((x) => x.status === 0 && x.engine === false) && shellTest.engine === true && real.engine === true && lines() === before + 1,
      "1.25.1 (r7 finding 5): the observe hook's pre-filter skips a placeholder _Verify: [ … npm test … ]_ (bare or backticked) — the engine isn't loaded; `[ -f a ] && npm test` and a real `_Verify: npm test_` still pass it, and the real one is logged (got " +
      js({ placeholder: placeholder.engine, backticked: backticked.engine, shellTest: shellTest.engine, real: real.engine, logged: lines() - before }) + ")");
  }

  // Review 8 (ds-security finding 3) — the guards' pre-filters are LINEAR in the payload's text. A regex whose run class holds its own
  // start delimiter rescans the run from every start: `echo =.=.…` (120 K characters) cost the approval hook 16.7 s against its 10 s
  // timeout, and a timed-out PreToolUse hook doesn't block the call — the guard-down behind it went through. The same shape in the edit
  // guard's path words (`=a=a…`), its `find … -delete` pre-filter (`find find …`), the guarded-file regexes (`.specs/.specs/…` in a
  // Write path) and `[\\/]+$` trims. Timed by SHAPE, never by milliseconds: each reader on a hostile input of n and 4n characters — a
  // linear scan ~4×, the old ones ~16× (2.8 s at 64 K for the dot glob) — bounded at 12× + 20 ms, each size the fastest of up to five runs.
  {
    const E = require("./lib/engine/index.js");
    const PR = require("./lib/probe.js");
    const AH = require("../hooks/approval-hook.js"), GH = require("../hooks/guard-hook.js"), HU = require("../hooks/hook-utils.js");
    const BS = String.fromCharCode(92);
    const rep = (unit, n, tail) => unit.repeat(Math.ceil(n / unit.length)).slice(0, n) + (tail || "");
    const dec = (tool, ti) => E.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: ti }, "deny", { meta: {}, lang: "en" });
    const READERS = [
      ["approvalCandidate (=.=.… then a glob)", (s) => E.approvalCandidate(s), "=.", " {*"],
      ["approvalCandidate ((.(.… then a glob)", (s) => E.approvalCandidate(s), "(.", " {*"],
      ["the approval hook's candidate", (s) => AH.candidate(s), "=.", " {*"],
      ["approvalGuardDecision, Bash", (s) => dec("Bash", { command: s }), "=.", " {; cp a .s*/b"],
      ["approvalGuardDecision, PowerShell", (s) => dec("PowerShell", { command: s }), "(.", " {*"],
      ["the edit guard's mayWrite (find find …)", (s) => GH.mayWrite(s), "find ", ""],
      ["the edit guard's pathWords (=a=a…)", (s) => GH.pathWords(s), "=a", ""],
      ["guardedFileOf (.specs/.specs/…)", (s) => PR.guardedFileOf(s), ".specs/", "x"],
      ["approvalGuardDecision, Write (.specs\\.specs\\…)", (s) => dec("Write", { file_path: s }), BS + ".specs", BS + ".state.json"],
      ["specsParentOf (////…)", (s) => PR.specsParentOf(s), "/", "x/.specs/roadmap.json"],
      ["trimSlashEnd (////…x)", (s) => PR.trimSlashEnd(s), "/", "x"],
      ["dotGlob (=.=.…)", (s) => PR.dotGlob(s), "=.", ""],
      // dev-guardian's rules (1.30 — engine/guardian.js through the hook points): its files, its pre-filter word, its shell reader
      ["guardedFileOf (.guardian/.guardian/…)", (s) => PR.guardedFileOf(s), ".guardian/", "baseline.json"],
      ["specsParentOf (////…/.guardian/)", (s) => PR.specsParentOf(s), "/", "x/.guardian/baseline.json"],
      ["approvalGuardDecision, Write (.guardian\\.guardian\\…)", (s) => dec("Write", { file_path: s }), BS + ".guardian", BS + "baseline.json"],
      ["approvalGuardDecision, Bash (guardian guardian …)", (s) => dec("Bash", { command: s }), "guardian ", " baseline update"],
      ["approvalGuardDecision, Bash (dev-guardian baseline update; …)", (s) => dec("Bash", { command: s }), "dev-guardian baseline update;", ""],
      ["approvalGuardDecision, Bash (DEV_GUARDIAN_CLI=x …)", (s) => dec("Bash", { command: s }), "DEV_GUARDIAN_CLI=x ", "node .specs/guardian.cjs scan"],
      ["the approval hook's decide, Write (.guardian\\.guardian\\…)", (s) => AH.decide(js({ hook_event_name: "PreToolUse", tool_name: "Write", tool_input: { file_path: s } })),
        BS + ".guardian", BS + "baseline.json"],
      // review 9: .guardian/ as a whole (shellPathFacts' guardian segment), an MCP move onto it, the nested projects a command's path
      // words name (hook-utils approvalProjects — quoted words too) and the backticked _Implements:_ slot (placeholderReport)
      ["approvalGuardDecision, Bash (rm -rf .guardian/.guardian/…)", (s) => dec("Bash", { command: "rm -rf " + s }), ".guardian/", ""],
      ["approvalGuardDecision, Bash (cp -r x .guardian/… then .guardian)", (s) => dec("Bash", { command: "cp -r x " + s }), "x/.guardian/", ".guardian"],
      ["approvalGuardDecision, MCP move (.guardian\\.guardian\\…)", (s) => dec("mcp__fs__move_file", { source: "x", destination: s }), BS + ".guardian", ""],
      ["approvalProjects (a/.specs/x a/.specs/x …)", (s) => HU.approvalProjects({ cwd: tmp, command: s }), "a/.specs/x ", ""],
      ["approvalProjects ('\"'\"… then .guardian/)", (s) => HU.approvalProjects({ cwd: tmp, command: s }), "'\"", " sub/.guardian/"],
      ["placeholderReport (_Implements: `[x]`, `[x]`, …)", (s) => E.placeholderReport("- _Implements: " + s + "_"), "`[x]`, ", ""],
      // 1.30.1: Windows' own readings of a path — the 8.3 rule (a word that may be an alias, a path's aliases read, the folder holding
      // one), Win32's trailing dots / spaces, the engine's shell reading of them (its disk calls bounded: SHORT_DISK_PATHS paths, each
      // ≤ SHORT_DISK_UP levels — past them the rule alone) and the edit tools' (≤ EDIT_MAX_UP levels)
      ["mayShortName (SPECS~SPECS~…)", (s) => PR.mayShortName(s), "SPECS~", ""],
      ["mayShortName (SP1A2B SP1A2B …)", (s) => PR.mayShortName(s), "SP1A2B ", ""],
      ["shortNamesRead (SPECS~1/SPECS~1/…)", (s) => PR.shortNamesRead(s), "SPECS~1/", "ROADMA~1.JSO"],
      ["winPathTrim (a./a./…)", (s) => PR.winPathTrim(s), "a./", ". . "],
      ["winPathTrim (. . . … x)", (s) => PR.winPathTrim(s), ". ", "x"],
      ["winPathTrim (a::$I/a::$I/…)", (s) => PR.winPathTrim(s), "a::$I/", "roadmap.json."],
      ["specsParentOf (////…/SPECS~1/)", (s) => PR.specsParentOf(s, true), "/", "x/SPECS~1/guardian.cjs"],
      ["editTargets (SPECS~1\\SPECS~1\\…)", (s) => PR.editTargets(s, tmp, true), BS + "SPECS~1", BS + "STATE~1.JSO."],
      ["approvalGuardDecision, Bash (cp x SPECS~1/SPECS~1/…)", (s) => E.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "cp x " + s },
        cwd: tmp }, "deny", { meta: {}, lang: "en", win: true }), "SPECS~1/", "roadmap.json"],
      ["approvalGuardDecision, Bash (rm SPECS~1/a SPECS~1/a …)", (s) => E.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "rm " + s },
        cwd: tmp }, "deny", { meta: {}, lang: "en", win: true }), "SPECS~1/a ", ""],
      ["approvalGuardDecision, PowerShell (Set-Content a. a. …)", (s) => E.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "PowerShell",
        tool_input: { command: "Set-Content -Path " + s + " -Value x" }, cwd: tmp }, "deny", { meta: {}, lang: "en", win: true }), "a.\\", ".specs\\roadmap.json."],
      ["approvalProjects (a/SPECS~1/x a/SPECS~1/x …)", (s) => HU.approvalProjects({ cwd: tmp, command: s }), "a/SPECS~1/x ", ""],
      ["the approval hook's decide, Bash (echo x > GUARDI~1/… )", (s) => AH.decide(js({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "echo x > " + s } })),
        "GUARDI~1/", "BASELI~1.JSO"],
      // 1.51 review 2 (R2-REST-03): the pre-check's reading of each segment a pipe feeds — its first in-place writer's word then a switch,
      // its first xargs word then a writer — and of a Bash ANSI-C quote (R2-PRE-05): one in-place writer regex retried its lazy scan from
      // each program word of a segment (×16 a size, 8 s at 256 K)
      ["approvalCommandMayBe (x | sed sed …)", (s) => PR.approvalCommandMayBe("x | " + s, true), "sed ", ""],
      ["approvalCommandMayBe (x | perl perl …)", (s) => PR.approvalCommandMayBe("x | " + s, true), "perl ", ""],
      ["approvalCommandMayBe (x | xargs xargs …)", (s) => PR.approvalCommandMayBe("x | " + s, true), "xargs ", ""],
      ["approvalCommandMayBe ($'\\x72' $'\\x72' …)", (s) => PR.approvalCommandMayBe(s, true), "$'" + BS + "x72' ", ""],
      // (review 3, R3-PRE-01) a pipe that ends a line, joined to the next: a comment after each of many pipes, never closed by a line end
      ["approvalCommandMayBe (x |# |# …)", (s) => PR.approvalCommandMayBe("x " + s, true), "|# ", ""],
      ["approvalCommandMayBe (x |⏎|⏎ …)", (s) => PR.approvalCommandMayBe("x " + s, true), "| \n", "xargs sed -i s/a/b/"],
    ];
    // (1.35.4 review 1: ONE run of each size, bounded at max(50 ms, 8×), missed under the pre-push gate's parallel run — 6.1 ms at
    // 16 K, 97.9 ms at 64 K: a spike in the one 64 K run. Each size is now the FASTEST of its runs, the two sizes run in turns, a
    // pair more while the bound misses — five at most: a spike lengthens a run, never the fastest of five, and a loaded machine
    // slows both sizes alike. Linear is ×4, quadratic ×16; the old patterns took seconds at 64 K.)
    // (1.35.4 review 3: 8× + 5 ms still missed with the check and both suites run at once: approvalGuardDecision
    // passed by 0.04 ms, 22.29 → 183.28 ms against 183.32, and failed at 5.2 → 76.5 ms — over a natural ×6 unloaded, 7.2 → 43.8 ms.
    // The bound is 12× + 20 ms: a quadratic reader is ×16 and seconds at 64 K, past it by hundreds of ms.)
    const time = (f, s) => { const t = process.hrtime.bigint(); f(s); return Number(process.hrtime.bigint() - t) / 1e6; };
    const bound = (t1) => 12 * t1 + 20;
    const linear = (x) => x.t4 <= bound(x.t1);
    const shape = {};
    let slowest = null; // the reader nearest its bound: [name, ms at 16 K, ms at 64 K, runs]
    for (const [name, f, unit, tail] of READERS) {
      const small = rep(unit, 16000, tail), big = rep(unit, 64000, tail);
      f(small);
      const best = { t1: Infinity, t4: Infinity };
      const s = remeasure(() => { best.t1 = Math.min(best.t1, time(f, small)); best.t4 = Math.min(best.t4, time(f, big)); return { t1: best.t1, t4: best.t4 }; }, linear, 5);
      shape[name + " — " + s.t1.toFixed(1) + " ms at 16 K, " + s.t4.toFixed(1) + " ms at 64 K (the fastest of " + s.tries + ")"] = linear(s);
      if (!slowest || s.t4 / bound(s.t1) > slowest[2] / bound(slowest[1])) slowest = [name, +s.t1.toFixed(2), +s.t4.toFixed(2), s.tries];
    }
    all("review 8 (ds-security 3): every guard pre-filter scan is linear — 4× the input costs ≤ 12× the time + 20 ms (1.35.4 review 1: each size the fastest of up to five runs, the sizes in turns; 1.35.4 review 3: 12× + 20 ms, was 8× + 5 ms — passed by 0.04 ms under the pre-push shape) on the hostile inputs that ran the approval hook past its timeout (got, nearest its bound: " + js(slowest) + ")", shape);

    // …and each answers as the pattern it replaced (kept here, on short inputs only): the same answer on random texts of the characters
    // that matter — the path words a superset (an extra candidate only adds a check; none of the old ones is lost, at the 8-word cap too).
    {
      let seed = 8;
      const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
      const gen = (alpha, max) => { let s = ""; for (let i = rnd(max + 1); i > 0; i--) s += alpha[rnd(alpha.length)]; return s; };
      const OLD_DOT = /(?:^|[\s/\\'"=,(;&|])\.[^\s/\\'";&|]*[*?[{]/;
      const OLD_ROADMAP = /(?:^|[\\/])\.specs[\\/]+roadmap\.json$/i, OLD_STATE = /(?:^|[\\/])\.specs[\\/]+(?:[^\\/]+[\\/]+)+\.state\.json$/i,
        OLD_OBS = /(?:^|[\\/])\.specs[\\/]+(?:[^\\/]+[\\/]+)*\.execution[\\/]+observed\.jsonl$/i;
      // (and 1.30's dev-guardian files — guardian.js's two regexes before they joined guardedFileOf)
      const OLD_LAUNCHER = /(?:^|\/)\.specs\/+guardian\.cjs$/i, OLD_BASELINE = /(?:^|\/)\.guardian\/+baseline\.json$/i;
      const oldGuarded = (t) => {
        if (OLD_ROADMAP.test(t)) return { setting: "roadmap" };
        const segs = t.split("/");
        if (OLD_OBS.test(t)) { const f = segs[segs.length - 3]; return { setting: "observed", feature: f && f.toLowerCase() !== ".specs" ? f : null }; }
        if (OLD_STATE.test(t)) return { setting: "state", feature: segs[segs.length - 2] || null };
        if (OLD_LAUNCHER.test(t)) return { setting: "guardian-launcher" };
        if (OLD_BASELINE.test(t)) return { setting: "guardian-baseline" };
        return null;
      };
      const OLD_FIND = /(?:^|[^\w.-])(?:find[^|;&\n]*-(?:delete|exec|execdir|ok|okdir|fprint0?|fprintf|fls))(?![\w-])/i;
      const OLD_WORD = /(?:^|[\s'"=<>|;&(])[^\s'"<>|;&()]*[\\/][^\s'"<>|;&()]*/g;
      const oldWords = (s) => (s.match(OLD_WORD) || []).slice(0, 8).map((w) => w.replace(/^[\s'"=<>|;&(]+/, ""));
      const diff = { dotGlob: [], guardedFileOf: [], specsParentOf: [], mayWrite: [], pathWords: [] };
      const SEG = [".specs", ".SPECS", "a", ".execution", "observed.jsonl", ".state.json", "roadmap.json", "x.specs", ".guardian", "guardian.cjs", "baseline.json"];
      for (let i = 0; i < 20000; i++) {
        const d = gen([".", "=", "*", "?", "{", "[", "a", " ", "/", BS, "'", "\"", ",", "(", ";", "&", "|"], 14);
        if (OLD_DOT.test(d) !== PR.dotGlob(d)) diff.dotGlob.push(d);
        const segs = []; for (let k = 1 + rnd(5); k > 0; k--) segs.push(SEG[rnd(SEG.length)]);
        const g = (rnd(3) ? "" : "/") + segs.join("/");
        if (js(oldGuarded(g)) !== js(PR.guardedFileOf(g))) diff.guardedFileOf.push(g);
        const sp = gen(["/", BS, ".specs", ".SPECS", "a", "x.specs", ".guardian", "x.guardian"], 6);
        if (/(?:^|[\\/])\.(?:specs|guardian)(?:[\\/]|$)/i.test(sp) && (sp.replace(/[\\/]*\.(?:specs|guardian)(?:[\\/][\s\S]*)?$/i, "") || ".") !== PR.specsParentOf(sp)) diff.specsParentOf.push(sp);
        // (an alphabet no other writer's name can form: here mayWrite answers by its find branch alone)
        const fw = gen(["find", " ", "-delete", "-exec", "x", "|", ";", "&", "\n", "-", ".", "findstr", "-okdir"], 8);
        if (OLD_FIND.test(fw) !== GH.mayWrite(fw)) diff.mayWrite.push(fw);
        const pw = gen(["a", "/", BS, "=", " ", "'", "<", "|", ";", "(", ")", "b"], i % 2 ? 12 : 60);
        const nw = GH.pathWords(pw);
        if (oldWords(pw).some((w) => !nw.includes(w))) diff.pathWords.push(pw);
      }
      all("review 8 (ds-security 3): the linear readers answer as the patterns they replaced on 20,000 random texts each — dotGlob, guardedFileOf, specsParentOf and mayWrite's find branch the same, pathWords a superset (got " +
        js(Object.fromEntries(Object.entries(diff).map(([k, v]) => [k, v.slice(0, 2)]))) + ")", Object.fromEntries(Object.entries(diff).map(([k, v]) => [k, v.length === 0])));
    }

    // …and the process: the report's own payload at deny — answered (deny: a too-long command whose unread tail may name .specs/), well
    // inside the hook's 10 s (a short command's time × 10, at least 5 s — it took 16.7 s and timed out).
    const pg = path.join(tmp, "r8-redos");
    S.initProject(pg, ["core"], "en", { approvalGuard: "deny" });
    const pre = (command) => ({ session_id: "s", hook_event_name: "PreToolUse", cwd: pg, tool_name: "Bash", tool_input: { command } });
    const evil = "echo " + rep("=.", 120000) + " {; cp /tmp/x.json .s*/roadmap.jso?";
    const run = (command) => { const t = Date.now(); const r = hook("approval-hook", pre(command), { CLAUDE_PROJECT_DIR: pg }); return { r, ms: Date.now() - t }; };
    const decisionOf = (r) => { try { return JSON.parse(r.stdout).hookSpecificOutput.permissionDecision; } catch { return "silent"; } };
    const m = remeasure(() => ({ short: run("cp /tmp/x.json .s*/roadmap.jso?"), long: run(evil) }), (x) => x.long.ms <= Math.max(5000, 10 * x.short.ms));
    all("review 8 (ds-security 3): the approval hook answers the 120 K `=.=.…` payload at deny as the short command — deny, within max(5 s, 10 × the short command's time) (got " +
      m.short.ms + " ms / " + m.long.ms + " ms)", {
      shortDeny: () => decisionOf(m.short.r) === "deny", longDeny: () => decisionOf(m.long.r) === "deny",
      fast: () => m.long.ms <= Math.max(5000, 10 * m.short.ms),
    });
  }

  // 1.41.1 (R1) — the guard's globs were RegExps built from the glob (devSpecGlob: a `*` → `[^/\\]*`; shellGlobRe: `[\s\S]*`): a program
  // word, a path segment or the CLI's subcommand of k stars and a letter, tested against the short fixed names (the CLI's script, the
  // guarded files, the guarded subcommands), backtracked ~C(n + k, k) ways — 18 stars ran the approval hook past its 10 s timeout, and
  // the approve after it went through at deny. One linear matcher now (guards.js globMayName). The hook itself, in a CHILD process with
  // a 12 s timeout (the parent's cost at 40 stars is astronomic: a red run times out, never hangs the suite) — each payload answers as
  // its one-star twin (deny; an unreadable subcommand: ask) within max(5 s, 10 × the twin's time).
  {
    const pj = path.join(tmp, "r1411-glob");
    S.initProject(pj, ["core"], "en", { approvalGuard: "deny" });
    const APPROVE = "node cli/dev-spec.js approve feat requirements";
    const SHAPES = {
      "program word (devSpecGlob)": [(k) => "cli/" + "*".repeat(k) + "x approve; " + APPROVE, "deny"],
      "path segment (shellSegCould)": [(k) => "foo .specs/" + "*".repeat(k) + "q; " + APPROVE, "deny"],
      "CLI subcommand (cliSubcommandGlob)": [(k) => "node cli/dev-spec.js " + "*".repeat(k) + "x feat; A=approve; node cli/dev-spec.js $A feat requirements", "ask"],
    };
    const call = (command) => {
      const t = Date.now();
      const r = spawnSync(process.execPath, [path.join(HOOKS, "approval-hook.js")], { encoding: "utf8", env: hookEnv({ CLAUDE_PROJECT_DIR: pj }), cwd: pj, timeout: 12000,
        input: js({ session_id: "s", hook_event_name: "PreToolUse", cwd: pj, tool_name: "Bash", tool_input: { command } }) });
      let decision;
      try { decision = JSON.parse(r.stdout).hookSpecificOutput.permissionDecision; } catch { decision = r.status === null ? "killed by " + r.signal : "silent"; }
      return { decision, ms: Date.now() - t };
    };
    const within = (x) => x.ms <= Math.max(5000, 10 * x.twin.ms);
    const got = {}, checks = {};
    for (const [name, [make, want]] of Object.entries(SHAPES)) {
      const m = remeasure(() => ({ twin: call(make(1)), ...call(make(40)) }), within);
      got[name] = { twin: m.twin.decision + " " + m.twin.ms + " ms", stars40: m.decision + " " + m.ms + " ms", tries: m.tries };
      checks[name + " — the one-star twin: " + want] = m.twin.decision === want;
      checks[name + " — 40 stars: " + want] = m.decision === want;
      checks[name + " — 40 stars within max(5 s, 10 × the twin's time)"] = within(m);
    }
    all("1.41.1 (R1): the approval hook answers a glob of 40 stars — a program word, a path segment, the CLI's subcommand — at deny as its one-star twin, at once (got " + js(got) + ")", checks);
  }

  // …and the linear matcher matches what the RegExps matched — the parent's two builders, verbatim, as the oracle (short globs only: it
  // backtracks): a table of glob × name (case folded as RegExp folds it — the Kelvin sign is no k —, [!set] / [^set], `[!]` any one
  // character, an unclosed `[` itself, a range out of order null, Bash's leading dot, SHELL_VAR / SHELL_ANY) and 20,000 random globs.
  {
    const E = require("./lib/engine/index.js");
    const SV = "\u0001", SA = "\u0002";
    const DEVSPEC_NAMES = ["dev-spec", "dev-spec.js", "dev-spec.cjs", "dev-spec.mjs", "dev-spec.cmd", "dev-spec.ps1", "dev-spec.exe"];
    function oldDevSpecGlob(word) {
      const w = String(word);
      if (w.length > 200 || !/[*?[]/.test(w)) return false;
      const base = w.replace(/^.*[\\/]/, "");
      let re = "";
      for (let i = 0; i < base.length; i++) {
        const c = base[i];
        if (c === "*") re += "[^/\\\\]*";
        else if (c === "?") re += ".";
        else if (c === "[") {
          const end = base.indexOf("]", i + 2);
          if (end < 0) { re += "\\["; continue; }
          const set = base.slice(i + 1, end).replace(/^[!^]/, "^").replace(/[\\\]]/g, "\\$&");
          re += "[" + set + "]";
          i = end;
        } else re += c.replace(/[.+^${}()|\\]/g, "\\$&");
      }
      try { const r = new RegExp("^(?:" + re + ")$", "i"); return DEVSPEC_NAMES.some((n) => r.test(n)); } catch { return false; }
    }
    function oldShellGlobRe(seg, mode) {
      let re = "";
      for (let i = 0; i < seg.length; i++) {
        const c = seg[i];
        if (c === "*" || c === SV || c === SA) re += "[\\s\\S]*";
        else if (c === "?") re += "[\\s\\S]";
        else if (c === "[") {
          const end = seg.indexOf("]", i + 2);
          if (end < 0) { re += "\\["; continue; }
          re += "[" + seg.slice(i + 1, end).replace(/^[!^]/, "^").replace(/[\\\]]/g, "\\$&") + "]";
          i = end;
        } else re += c.replace(/[.+^${}()|\\]/g, "\\$&");
      }
      const lead = mode === "bash" && /^[*?[]/.test(seg) ? "(?!\\.)" : "";
      try { return new RegExp("^" + lead + re + "$", "i"); } catch { return null; }
    }
    const oldShell = (seg, mode, name) => { const re = oldShellGlobRe(seg, mode); return re ? re.test(name) : null; };
    const newShell = (seg, mode, name) => { const may = E.shellGlob(seg, mode); return may ? may(name) : null; };
    const DEV_ROWS = [["dev-sp?c.js", true], ["*.md", false], ["dev-spec.js", false], ["cli/dev-spe[c].js", true], ["cli/dev-spe[!c].js", false],
      ["cli/dev-spe[^x].js", true], ["DEV-SPEC.*", true], ["dev-spec.[jc]s", true], ["dev[-]spec", true], ["dev?spec", true], ["dev-spec[", false],
      ["dev-spec.[js", false], ["[]]ev-spec", false], ["[!]ev-spec", true], ["[z-a]ev-spec", false], ["*/dev-spec", true], ["cli\\dev-sp*", true],
      ["dev-spec.*" + "s".repeat(3), false], ["x*", false], ["dev-spec.e[x-z]e", true], ["dev-ſpec*", false], ["dev-spe" + SV + "*", false]];
    const SHELL_ROWS = [[".s*", "bash", ".specs", true], ["*", "bash", ".specs", false], ["*", "ps", ".specs", true], ["?specs", "bash", ".specs", false],
      ["?specs", "cmd", ".specs", true], ["[.]specs", "bash", ".specs", false], ["[.]specs", "ps", ".specs", true], [".SPEC[sS]", "bash", ".specs", true],
      ["road*.json", "bash", "roadmap.json", true], ["road*.jso[!n]", "bash", "roadmap.json", false], ["road*.jso[^x]", "bash", "roadmap.json", true],
      ["roadmap.jso[", "bash", "roadmap.json", false], ["x[", "ps", "x[", true], ["[z-a]*", "ps", "roadmap.json", null], [SV, "bash", ".specs", true],
      [SA + ".json", "bash", "observed.jsonl", false], [SA + "l", "bash", "observed.jsonl", true], ["*K", "bash", "add-track", false], ["*K", "bash", "add-track", true],
      ["[!]x", "ps", "ax", true], ["[]]", "ps", "]", true], ["[a-c]pprove", "bash", "approve", true], ["*e", "bash", "merge-state", true],
      ["*x", "bash", "merge-state", false], ["a*b*c", "ps", "a/b\\c", true], ["?", "bash", "\n", true], ["*.state.json", "bash", ".state.json", false]];
    const rows = {};
    for (const [w, want] of DEV_ROWS) rows["devSpecGlob(" + js(w) + ") " + want] = oldDevSpecGlob(w) === want && E.devSpecGlob(w) === want;
    for (const [g, mode, name, want] of SHELL_ROWS) rows["shellGlob(" + js(g) + ", " + mode + ")(" + js(name) + ") " + want] = oldShell(g, mode, name) === want && newShell(g, mode, name) === want;
    // (devSpecGlob's reading where no CLI name reaches it — the names hold no separator and no line terminator: its `*` is the old
    // `[^/\\]*`, never across / or \, its `?` RegExp's `.`, never a line terminator; the shell's cross both)
    const dev = (g, name) => E.globMayName(g, E.DEVSPEC_GLOB)(name), sh = (g, name) => newShell(g, "ps", name);
    Object.assign(rows, { "devSpecGlob's a*c: a/c false": dev("a*c", "a/c") === false, "devSpecGlob's a*c: a\\c false": dev("a*c", "a\\c") === false,
      "devSpecGlob's a*c: abbc true": dev("a*c", "abbc") === true, "devSpecGlob's a?c: a\\nc false": dev("a?c", "a\nc") === false,
      "devSpecGlob's a?c: a\\rc false": dev("a?c", "a\rc") === false, "devSpecGlob's a?c: a.c true": dev("a?c", "a.c") === true,
      "the shell's a*c: a/c true": sh("a*c", "a/c") === true, "the shell's a?c: a\\nc true": sh("a?c", "a\nc") === true });
    all("1.41.1 (R1): the linear glob matcher answers each row as the parent's RegExp builders do (a row false: the oracle or the matcher disagrees with it)", rows);
    // (a set no RegExp reads, where each reader takes it — a path segment then may be no guarded name, the CLI's subcommand is
    // unreadable, a program word is no glob of the CLI's script: the decisions the parent made, never a throw)
    const decide = (tool, command) => {
      try { return E.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command } }, "deny", { meta: {}, lang: "en" }).decision; } catch (e) { return "threw: " + e.message; }
    };
    const INVALID = [["Bash", "cp x .specs/[z-a]*", "allow"], ["PowerShell", "Remove-Item .s[z-a]* -Recurse", "allow"],
      ["Bash", "node cli/dev-spec.js [z-a]pprove feat requirements", "ask"], ["Bash", "node cli/dev-spe[z-a].js approve feat requirements", "allow"]];
    const invalidGot = INVALID.map(([tool, command]) => decide(tool, command));
    all("1.41.1 (R1): a glob holding a range out of order answers as the parent did — a path segment no guarded name, the CLI's subcommand unreadable (ask), no glob of the CLI's script (got " + js(invalidGot) + ")",
      Object.fromEntries(INVALID.map(([tool, command, want], i) => [tool + " " + command + " → " + want, invalidGot[i] === want])));
    let seed = 1411;
    const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
    const ALPHA = ["*", "?", "[", "]", "!", "^", "-", ".", "d", "e", "v", "s", "p", "c", "j", "D", "S", "/", "\\", "a", "z", "x", "\n", SV, SA, "K", "k", "K", "{", "(", "+", "$", "|"];
    const NAMES = [".specs", "roadmap.json", ".state.json", "observed.jsonl", "guardian.cjs", ".execution", ".guardian", "baseline.json", "approve", "merge-state", "add-track", "", ".", "dev-spec", "k", "\n", "a]b", "["];
    const diff = { devSpecGlob: [], shellGlob: [] };
    for (let i = 0; i < 20000; i++) {
      let g = "";
      for (let n = rnd(i % 3 ? 8 : 12); n > 0; n--) g += ALPHA[rnd(ALPHA.length)];
      if (oldDevSpecGlob(g) !== E.devSpecGlob(g)) diff.devSpecGlob.push(g);
      for (const mode of ["bash", "ps", "cmd"]) for (const name of NAMES) if (oldShell(g, mode, name) !== newShell(g, mode, name)) diff.shellGlob.push([g, mode, name]);
    }
    all("1.41.1 (R1): the linear glob matcher answers as the parent's RegExp builders on 20,000 random globs (× 3 modes × " + NAMES.length + " names for the shell's) — got " +
      js({ devSpecGlob: diff.devSpecGlob.slice(0, 3), shellGlob: diff.shellGlob.slice(0, 3) }), { devSpecGlob: diff.devSpecGlob.length === 0, shellGlob: diff.shellGlob.length === 0 });
    // (fix round 1, S1-F1) a set's validity is read by hand now (guards.js globSetValid, no RegExp built to find it out): every body of up to
    // five of the characters a class reading turns on — a range's ends, `-`, the escaped `\` and `]`, a negation, `[`, a code unit past
    // ASCII — answers as the old builder's RegExp did, null or not, and on six names
    const BODY = ["a", "b", "z", "-", "\\", "]", "^", "!", "[", "ÿ"], SET_NAMES = ["a", "]", "-", "b", "ÿ", "z"];
    const setDiff = [];
    let bodies = 0;
    const walk = (body, left) => {
      if (body) {
        bodies++;
        const g = "[" + body + "]";
        if ((oldShellGlobRe(g, "ps") === null) !== (E.shellGlob(g, "ps") === null) || SET_NAMES.some((n) => oldShell(g, "ps", n) !== newShell(g, "ps", n))) setDiff.push(g);
      }
      if (left) for (const c of BODY) walk(body + c, left - 1);
    };
    walk("", 5);
    all("1.41.1 fix round 1 (S1-F1): a set's validity read by hand answers as the old builder's RegExp on every body of up to 5 characters (" + bodies + " sets, 6 names each; got " + js(setDiff.slice(0, 3)) + ")",
      { bodies: bodies === 111110, same: setDiff.length === 0 });
  }

  // 1.41.1 fix round 1 (review 1 of the glob fix: S1-F1 / F2 / F3, Q4) — the approval hook NEVER answers by timing out. As a process its
  // main thread arms the deadline (approval-hook.js DEADLINE_MS) at the process's start, reads stdin with a cap (MAX_INPUT) and runs the
  // pre-check alone; the projects, the roadmap reads, the engine and the decision run in a worker_threads worker with a heap limit. No
  // answer by the deadline, a worker error, an out-of-memory, an exit without an answer, a worker that can't start: ask. A preload (written
  // here, `node -r`) counts the workers the main thread starts — a property, never a time — and makes the worker slow, run out of memory,
  // throw, exit or print. Each hook run is a child process with a 20 s timeout: a hook that hangs fails its row, never the suite.
  {
    const AH = require("../hooks/approval-hook.js");
    const E = require("./lib/engine/index.js");
    const M = require("./lib/i18n.js");
    const pd = path.join(tmp, "r1411h-deadline");
    S.initProject(pd, ["core"], "pt", { approvalGuard: "deny" });
    const PRE = path.join(tmp, "r1411h-preload.js");
    fs.writeFileSync(PRE, [
      "const wt = require('worker_threads'), fs = require('fs');",
      "const spin = (ms) => { const end = Date.now() + ms; while (Date.now() < end); };",
      "if (wt.isMainThread) {",
      "  let n = 0;",
      "  const W = wt.Worker;",
      "  wt.Worker = class extends W { constructor(...a) { n++; if (process.env.R1411H_MAIN === 'ctor-throw') throw new Error('preload: no worker'); super(...a); } };",
      "  if (process.env.R1411H_COUNT) process.on('exit', () => fs.writeFileSync(process.env.R1411H_COUNT, String(n)));",
      "  if (process.env.R1411H_MAIN === 'delay') spin(800);",
      "} else {",
      "  if (process.env.R1411H_LIMITS) fs.writeFileSync(process.env.R1411H_LIMITS, JSON.stringify(wt.resourceLimits));",
      "  const mode = process.env.R1411H_WORKER;",
      "  if (mode === 'busy') spin(20000);",
      "  if (mode === 'native') require('child_process').spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 9000)'], { stdio: 'ignore', cwd: require('path').parse(process.execPath).root });",
      "  if (mode === 'oom') { const a = []; for (;;) a.push(new Array(1e6).fill(Math.random())); }",
      "  if (mode === 'throw') throw new Error('preload: boom');",
      "  if (mode === 'exit') process.exit(0);",
      "  if (mode === 'log') console.log('noise from the worker');",
      "  if (mode === 'afterlevel') { const pp = wt.parentPort, post = pp.postMessage.bind(pp); pp.postMessage = (m) => { post(m); if (m && m.known) spin(20000); }; }",
      "  if (mode === 'slowengine') {",
      "    const Module = require('module'), load = Module._load;",
      "    Module._load = function (request) { if (String(request).split(String.fromCharCode(92)).join('/').endsWith('/mcp/lib/spec.js')) spin(20000); return load.apply(this, arguments); };",
      "  }",
      "}",
    ].join("\n"));
    const COUNT = path.join(tmp, "r1411h-count.txt");
    const APPROVE = "node cli/dev-spec.js approve feat requirements";
    const bash = (command) => js({ session_id: "s", hook_event_name: "PreToolUse", cwd: pd, tool_name: "Bash", tool_input: { command } });
    const run = (input, env, file = "approval-hook.js") => {
      try { fs.unlinkSync(COUNT); } catch { /* none yet */ }
      const t = Date.now();
      const r = spawnSync(process.execPath, ["-r", PRE, path.join(HOOKS, file)], { input, encoding: "utf8", env: hookEnv({ CLAUDE_PROJECT_DIR: pd, R1411H_COUNT: COUNT, ...(env || {}) }),
        cwd: pd, timeout: 20000, maxBuffer: 1 << 26 });
      let o = null;
      try { o = JSON.parse(r.stdout).hookSpecificOutput; } catch { o = null; }
      let workers = null;
      try { workers = Number(fs.readFileSync(COUNT, "utf8")); } catch { workers = null; }
      const d = o ? o.permissionDecision : r.status === null ? "killed by " + r.signal : r.stdout ? "unparsed: " + r.stdout.slice(0, 60) : "silent";
      return { ms: Date.now() - t, d, reason: o ? o.permissionDecisionReason : null, workers, status: r.status };
    };
    const ask = (lang, why, seconds, level) => { const A = M.msg(lang).approvalGuard; return A.ask(A.action({ kind: "unreadable", why, seconds }), false, level); };
    const D = AH.DEADLINE_MS, secs = (ms) => Math.ceil(ms / 1000);
    const hooksJson = JSON.parse(fs.readFileSync(path.join(HOOKS, "hooks.json"), "utf8"));
    const T = hooksJson.hooks.PreToolUse.flatMap((e) => e.hooks).find((h) => (h.args || []).some((a) => /approval-hook\.js$/.test(a))).timeout * 1000;
    const big = (file) => js({ hook_event_name: "PreToolUse", tool_name: "Write", cwd: pd, tool_input: { file_path: path.join(pd, file), content: "x".repeat(AH.MAX_INPUT + 1024 * 1024) } });
    // (fix round 2) an unguarded session beside the guarded one: R2H-F3's Write of the GUARDED project's roadmap.json past MAX_INPUT; R2H-F7's
    // worker held after it said level 0; R2H-F1's candidate folders whose roadmap.json / ROADMAP.md is no regular file — a FOLDER in a
    // project with features (gone: ask), and on POSIX a FIFO (answered, the process ended, well before T; win32 makes none)
    const pu = path.join(tmp, "r1411h-open");
    S.initProject(pu, ["core"], "en");
    const inDir = (dir, tool, ti) => js({ session_id: "s", hook_event_name: "PreToolUse", cwd: dir, tool_name: tool, tool_input: ti });
    const pdir = path.join(tmp, "r1411h-dirmap");
    S.initProject(pdir, ["core"], "en", { approvalGuard: "deny" });
    S.createFeature(pdir, "Feat", ["core"], "", undefined, "en");
    fs.rmSync(path.join(pdir, ".specs", "roadmap.json"));
    fs.mkdirSync(path.join(pdir, ".specs", "roadmap.json"));
    const POSIX = process.platform !== "win32";
    const fifoAt = (dir, name) => { fs.mkdirSync(path.join(dir, ".specs"), { recursive: true }); return spawnSync("mkfifo", [path.join(dir, ".specs", name)]).status === 0; };
    const pf1 = path.join(tmp, "r1411h-fifo-map"), pf2 = path.join(tmp, "r1411h-fifo-md");
    const fifos = POSIX ? [fifoAt(pf1, "roadmap.json"), fifoAt(pf2, "ROADMAP.md")] : [];
    const LIMITS = path.join(tmp, "r1411h-limits.json");
    // (each sentence also read from its locale table: the expected text above is built by the same i18n.js the hook loads)
    const ACT = { en: require("./lib/i18n/en.js").text.approvalActions, pt: require("./lib/i18n/pt.js").text.approvalActions };
    // (1.52: a wall-time bound holds in one of two runs — a load spike took one past it; a hook that stays alive misses both)
    const soon = (ms, f) => remeasure(f, (x) => x.ms < ms), stuck = 1500 + AH.STUCK_MS + 2500;
    const R = {
      approve: run(bash(APPROVE), { R1411H_LIMITS: LIMITS }),
      notCandidate: run(bash("ls -la src")),
      garbage: run("dev-spec approve feat requirements (not JSON)"),
      late: run(bash(APPROVE), { DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "1" }),
      lateNot: run(bash("ls -la src"), { DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "1" }),
      busy: soon(1500 + (T - D), () => run(bash(APPROVE), { R1411H_WORKER: "busy", DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "1500" })),
      native: soon(stuck, () => run(bash(APPROVE), { R1411H_WORKER: "native", DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "1500" })),
      slowEngine: run(bash(APPROVE), { R1411H_WORKER: "slowengine", DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "3000" }),
      raise: run(bash(APPROVE), { R1411H_WORKER: "busy", DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "60000" }),
      oom: run(bash(APPROVE), { R1411H_WORKER: "oom" }),
      thrown: run(bash(APPROVE), { R1411H_WORKER: "throw" }),
      exited: soon(D / 2, () => run(bash(APPROVE), { R1411H_WORKER: "exit" })),
      noWorker: run(bash(APPROVE), { R1411H_MAIN: "ctor-throw" }),
      printed: run(bash(APPROVE), { R1411H_WORKER: "log" }),
      startLate: run(bash(APPROVE), { R1411H_MAIN: "delay", R1411H_WORKER: "busy", DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "500" }),
      bigCandidate: run(big(".specs/roadmap.json")),
      bigNot: run(big("src/a.js")),
      bigOther: run(inDir(pu, "Write", { file_path: path.join(pd, ".specs", "roadmap.json"), content: "x".repeat(AH.MAX_INPUT + 1024 * 1024) }), { CLAUDE_PROJECT_DIR: pu }),
      huge: run(inDir(pu, "Write", { file_path: path.join(pu, "src", "a.js"), content: "x".repeat(AH.MAX_PAYLOAD + 1024) }), { CLAUDE_PROJECT_DIR: pu }),
      afterLevel: soon(1500 + (T - D), () => run(inDir(pu, "Bash", { command: APPROVE }), { CLAUDE_PROJECT_DIR: pu, R1411H_WORKER: "afterlevel", DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "1500" })),
      dirMap: run(inDir(pu, "Bash", { command: "cd " + JSON.stringify(pdir) + " && " + APPROVE }), { CLAUDE_PROJECT_DIR: pu }),
      fifoMap: POSIX ? run(bash("cd " + JSON.stringify(pf1) + "; cd " + JSON.stringify(pd) + "; " + APPROVE)) : null,
      fifoMd: POSIX ? run(bash("cd " + JSON.stringify(pf2) + "; cd " + JSON.stringify(pd) + "; " + APPROVE)) : null,
    };
    const brief = Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v ? v.d + " " + v.ms + " ms, " + v.workers + " worker(s)" : "(win32: no FIFO)"]));
    all("1.41.1 fix round 1 (Q4): the approval hook answers by its deadline (" + D + " ms of hooks.json's " + T + ") — a worker only past the pre-check, ask on a late, failed, " +
      "out-of-memory, exited or absent worker, the deadline never raised by the test variable, a stdin past MAX_INPUT decided whole, past MAX_PAYLOAD asked; silent after a level-0 " +
      "report; a candidate folder's roadmap.json that is no regular file never opened (got " + js(brief) + ")", {
      "the margin: hooks.json's timeout − the deadline − the stuck worker's wait ≥ 3 s (measured past the deadline under 4 suites: ≤ 1.8 s with the process's start)": () => D < T && T - D - AH.STUCK_MS >= 3000,
      // (1.50, review 1: R1-REST-06) the wait a worker held in a native call is given past the deadline, pinned
      "the stuck worker's wait: 0 < STUCK_MS ≤ 1 s": () => AH.STUCK_MS > 0 && AH.STUCK_MS <= 1000,
      "a normal approve at deny: deny, through one worker": () => R.approve.d === "deny" && R.approve.workers === 1 && R.approve.status === 0,
      // (fix round 2, R2H-F6: the numbers themselves — compared with the hook's own export, a 4,096 MB limit passed)
      "…that worker runs under a 512 MB old space, 64 MB young, an 8 MB stack": () => { const l = JSON.parse(fs.readFileSync(LIMITS, "utf8")); return l.maxOldGenerationSizeMb === 512 && l.maxYoungGenerationSizeMb === 64 && l.stackSizeMb === 8; },
      "the deadline's and the failure's sentences, as their locale tables write them (en, pt)": () => R.late.reason.includes(ACT.en.timeout(1)) && R.slowEngine.reason.includes(ACT.pt.timeout(3)) &&
        R.thrown.reason.includes(ACT.en.error) && R.exited.reason.includes(ACT.en.error),
      "a call that can't be an approval: silent, no worker": () => R.notCandidate.d === "silent" && R.notCandidate.workers === 0,
      "a payload that is no JSON (stdin ended): silent, no worker": () => R.garbage.d === "silent" && R.garbage.workers === 0,
      "the deadline past before the pre-check: ask, no worker started": () => R.late.d === "ask" && R.late.workers === 0 && R.late.reason === ask("en", "timeout", 1),
      "…and a non-candidate then: silent": () => R.lateNot.d === "silent" && R.lateNot.workers === 0,
      "a worker past the deadline: ask, the timeout's sentence, before hooks.json's timeout": () => R.busy.d === "ask" && R.busy.workers === 1 && R.busy.reason === ask("en", "timeout", 2) && R.busy.ms < 1500 + (T - D) && R.busy.status === 0,
      // (1.50) …nor one held in a native call, which no terminate() ends: Node joins it at exit (its 9 s here; a network folder's 20) — the
      // process ends itself, its answer written (its exit code is not 0: Claude Code 2.1.335 reads the answer all the same, tried on Windows).
      // (review 2, R2-REST-06) the wait pinned from below too: the deadline counts from the process's start, after this clock's — an answer
      // with no wait for the worker comes at the deadline itself
      "…one held in a native call: the same ask, the process ended STUCK_MS after the deadline": () => R.native.d === "ask" && R.native.reason === ask("en", "timeout", 2) &&
        R.native.ms >= 1500 + AH.STUCK_MS - 50 && R.native.ms < stuck,
      "…past it once it named the project: the project's language and level (pt, deny)": () => R.slowEngine.d === "ask" && R.slowEngine.reason === ask("pt", "timeout", 3, "deny"),
      "the test variable never raises the deadline: ask by the default one": () => R.raise.d === "ask" && R.raise.reason === ask("en", "timeout", secs(D)) && R.raise.ms < T,
      // (node 22+ ends the worker at its heap limit within ~0.4 s — the failure's sentence; node 18 kept it collecting past the deadline
      // in the Linux containers — the deadline's: either way an ask before hooks.json's timeout. The limits row above proves them passed.)
      "an out-of-memory worker: ask — the failure's sentence (its heap limit) or the deadline's — before hooks.json's timeout": () => R.oom.d === "ask" && R.oom.ms < T &&
        (R.oom.reason === ask("en", "error") || R.oom.reason === ask("en", "timeout", secs(D))),
      "a worker that throws: ask": () => R.thrown.d === "ask" && R.thrown.reason === ask("en", "error"),
      "a worker that exits without an answer: ask at once": () => R.exited.d === "ask" && R.exited.reason === ask("en", "error") && R.exited.ms < D / 2,
      "a worker that can't start: ask": () => R.noWorker.d === "ask" && R.noWorker.reason === ask("en", "error"),
      "a worker that prints: the hook's output stays one JSON object (deny)": () => R.printed.d === "deny",
      "the deadline counts from the process's start: a slow start past it starts no worker": () => R.startLate.d === "ask" && R.startLate.workers === 0,
      // (fix round 2, R2H-F3: past MAX_INPUT the main thread parses nothing — the worker decides on the payload whole, as on a small one)
      "a stdin past MAX_INPUT: decided whole in the worker — a Write of roadmap.json at deny is refused": () => R.bigCandidate.d === "deny" && R.bigCandidate.workers === 1,
      "…a Write of src/: silent (one worker read it)": () => R.bigNot.d === "silent" && R.bigNot.workers === 1,
      "…a Write of ANOTHER (guarded) project's roadmap.json from an unguarded session: deny, as ed680c92 (the 16 M head read only the session's)": () =>
        R.bigOther.d === "deny" && R.bigOther.workers === 1,
      "a stdin past MAX_PAYLOAD (not held): ask, the partial payload's sentence, no worker": () => R.huge.d === "ask" && R.huge.workers === 0 && R.huge.reason.includes(ACT.en.partial),
      "a worker held after it said level 0 (no project guarded): silent at the deadline (R2H-F7)": () => R.afterLevel.d === "silent" && R.afterLevel.workers === 1 && R.afterLevel.ms < 1500 + (T - D),
      "a cd target whose roadmap.json is a FOLDER, features in it: ask — no regular file reads as gone (R2H-F1)": () => R.dirMap.d === "ask",
      "(POSIX) a cd target whose roadmap.json / ROADMAP.md is a FIFO: never opened — deny, the process ended well before T": () => !POSIX ||
        (fifos.every(Boolean) && R.fifoMap.d === "deny" && R.fifoMap.ms < T - 3000 && R.fifoMd.d === "deny" && R.fifoMd.ms < T - 3000),
    });
    // 1.52 — the EDIT guard answers by the same deadline (hook-utils.js runByDeadline): it decided on the main thread with none, so an edit
    // whose decision outlived hooks.json's timeout, or failed, went through a guard that was on. With the guard on, no answer ASKS, in the
    // project's language; a project with the guard off, and a call that writes no file, start no worker.
    {
      const GH = require("../hooks/guard-hook.js");
      const pg = path.join(tmp, "r152-edit-guard");
      S.initProject(pg, ["core"], "es", { guard: true });
      S.createFeature(pg, "Pay", ["core"], "", undefined, "es");
      const edit = (dir, rel) => inDir(dir, "Write", { file_path: path.join(dir, rel), content: "x" });
      const sh = (dir, command) => inDir(dir, "Bash", { command });
      const g = (input, env, dir = pg) => run(input, { CLAUDE_PROJECT_DIR: dir, ...(env || {}) }, "guard-hook.js");
      const DL = "DEV_SPEC_TEST_APPROVAL_DEADLINE_MS";
      const G = {
        normal: g(edit(pg, "src/a.js")),
        shell: g(sh(pg, "echo a > src/a.js")),
        doc: g(edit(pg, "README.md")),
        reads: g(sh(pg, "ls -la src"), { R1411H_WORKER: "busy" }),
        off: g(edit(pu, "src/a.js"), { R1411H_WORKER: "busy" }, pu),
        other: g(inDir(pu, "Write", { file_path: path.join(pg, "src", "a.js"), content: "x" }), { R1411H_WORKER: "throw" }, pu),
        late: g(edit(pg, "src/a.js"), { [DL]: "1" }),
        lateOff: g(edit(pu, "src/a.js"), { [DL]: "1" }, pu),
        busy: soon(stuck, () => g(edit(pg, "README.md"), { R1411H_WORKER: "busy", [DL]: "1500" })),
        native: soon(stuck, () => g(sh(pg, "echo a > src/a.js"), { R1411H_WORKER: "native", [DL]: "1500" })),
        slowEngine: soon(stuck, () => g(edit(pg, "src/a.js"), { R1411H_WORKER: "slowengine", [DL]: "1500" })),
        oom: g(edit(pg, "src/a.js"), { R1411H_WORKER: "oom" }),
        thrown: g(edit(pg, "README.md"), { R1411H_WORKER: "throw" }),
        exited: soon(D / 2, () => g(edit(pg, "src/a.js"), { R1411H_WORKER: "exit" })),
        noWorker: g(edit(pg, "src/a.js"), { R1411H_MAIN: "ctor-throw" }),
      };
      const said = (lang, seconds) => M.msg(lang).guardMode.noAnswer(seconds);
      const ES = require("./lib/i18n/es.js").msg.guardMode.noAnswer;
      const GT = hooksJson.hooks.PreToolUse.flatMap((e) => e.hooks).find((h) => (h.args || []).some((a) => /guard-hook\.js$/.test(a))).timeout * 1000;
      const asked = (r, s) => r.d === "ask" && r.reason === said("es", s);
      const held = (r) => asked(r, 2) && r.ms < stuck;
      all("1.52: the edit guard answers by the approval hook's deadline (of hooks.json's " + GT + " ms) — with the guard on, a late, failed, out-of-memory, exited or absent worker ASKS, in the project's language; the guard off, or a call that writes " +
        "no file, starts no worker (got " + js(Object.fromEntries(Object.entries(G).map(([k, v]) => [k, v.d + " " + v.ms + " ms, " + v.workers + " worker(s)"]))) + ")", {
        "the margin: the guard's timeout in hooks.json is the approval hook's": () => GT === T,
        "an edit of code with no approved spec: its own ask, through one worker — not the failure's": () => G.normal.d === "ask" && G.normal.workers === 1 && G.normal.reason.includes("spec_approve") && !ES(null).includes("spec_approve"),
        "…by a shell command: the same": () => G.shell.d === "ask" && G.shell.workers === 1 && G.shell.reason === G.normal.reason,
        "…of a document: silent, one worker": () => G.doc.d === "silent" && G.doc.workers === 1 && G.doc.status === 0,
        "a command that writes no file: silent, no worker": () => G.reads.d === "silent" && G.reads.workers === 0,
        "the guard off: silent, no worker": () => G.off.d === "silent" && G.off.workers === 0,
        "…an edit of a guarded project's file from there: that project's guard, its language": () => asked(G.other, null) && G.other.workers === 1,
        "the deadline past at the start: ask, no worker": () => asked(G.late, 1) && G.late.workers === 0,
        "…and silent with the guard off": () => G.lateOff.d === "silent" && G.lateOff.workers === 0,
        "a worker past the deadline — an edit the guard would have let by too: ask": () => held(G.busy),
        "…held in a native call: the same ask, the process ended": () => held(G.native) && G.native.ms >= 1500 + AH.STUCK_MS - 50,
        "…held while the engine loads: the same ask": () => held(G.slowEngine),
        "an out-of-memory worker: ask, before hooks.json's timeout": () => (asked(G.oom, null) || asked(G.oom, secs(D))) && G.oom.ms < GT,
        "a worker that throws, exits or can't start: ask": () => asked(G.thrown, null) && asked(G.exited, null) && G.exited.ms < D / 2 && asked(G.noWorker, null),
        "the sentences, as the locale table writes them: the seconds in one, none in the other": () => G.busy.reason === ES(2) && ES(2).includes("2 s") && G.thrown.reason === ES(null) && !ES(null).includes("null"),
        "needs, the main thread's share: the guarded project's language, or null": () => js(GH.needs(edit(pg, "src/a.js"))) === js({ lang: "es" }) && GH.needs(edit(pu, "src/a.js")) === null &&
          GH.needs(sh(pg, "ls")) === null && GH.needs("{") === null,
      });
    }
    // in-process: the main thread's share (needsDecision), the deadline's test variable (deadlineMs), decide's onLevel
    const calls = [];
    const out = AH.decide(bash(APPROVE), { onLevel: (s) => calls.push({ level: s.level, lang: s.meta && s.meta.lang }) });
    const env = (v) => ({ DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: v });
    all("1.41.1 fix round 1 (Q4): the hook's main-thread pre-check, its deadline's test variable and decide's onLevel (got " + js({ calls, out: out && out.hookSpecificOutput.permissionDecision }) + ")", {
      "needsDecision: an approve, a Write of roadmap.json, an MCP approval": () => AH.needsDecision(bash(APPROVE)) && AH.needsDecision(js({ tool_name: "Write", tool_input: { file_path: ".specs/roadmap.json" } })) &&
        AH.needsDecision(js({ tool_name: "mcp__x__spec_approve", tool_input: {} })),
      "needsDecision: not ls, not a Write of src/, not another event": () => !AH.needsDecision(bash("ls")) && !AH.needsDecision(js({ tool_name: "Write", tool_input: { file_path: "src/a.ts" } })) &&
        !AH.needsDecision(js({ hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command: APPROVE } })),
      "needsDecision: a payload that doesn't parse only when cut short and naming dev-spec": () => !AH.needsDecision("dev-spec {") && AH.needsDecision("dev-spec {", { timedOut: true }) &&
        !AH.needsDecision("ls {", { timedOut: true }),
      "deadlineMs: the default, a lower test value, never a higher or a malformed one": () => AH.deadlineMs({}) === D && AH.deadlineMs(env("500")) === 500 && AH.deadlineMs(env("0")) === 0 &&
        AH.deadlineMs(env(String(D * 10))) === D && AH.deadlineMs(env("")) === D && AH.deadlineMs(env("x")) === D && AH.deadlineMs(env("-1")) === D,
      "decide tells the strictest level once, before the engine (2, pt)": () => calls.length === 1 && calls[0].level === 2 && calls[0].lang === "pt" && out.hookSpecificOutput.permissionDecision === "deny",
      // (fix round 2, R2H-F1) judged by the fd's own fstat once opened: a device opens (NUL / /dev/null) and is no regular file
      "probe.js openRegular / readRegularText: a device is no regular file (null), a regular file opens": () => {
        const PR = require("./lib/probe.js"), BSL = String.fromCharCode(92);
        const dev = process.platform === "win32" ? BSL + BSL + "." + BSL + "NUL" : "/dev/null";
        const fd = PR.openRegular(path.join(pd, ".specs", "roadmap.json"));
        try { return PR.openRegular(dev) === null && PR.readRegularText(dev) === null && typeof fd === "number"; } finally { if (typeof fd === "number") fs.closeSync(fd); }
      },
    });
    // (fix round 3, review 3 — R3H-F3) an lstat that THROWS is no regular file either: through \\wsl.localhost\ a Linux FIFO's lstat
    // throws EISDIR, and win32 opens with no O_NONBLOCK — the open waited for a writer, the worker sat in that one call and the process
    // outlived hooks.json's timeout. Here fs.lstatSync throws EISDIR for one file (a stub, in-process: win32 makes no FIFO) and fs.openSync
    // counts the opens of it: rawLevel reads a candidate's roadmap.json as gone (its real meta says off — opened, it would read level 0)
    // and the rule's ROADMAP.md head reads "" (its real text carries the generated marker), as through a link to it. A swap between the
    // lstat and the open (a regular file then, a FIFO at the open — on win32, where nothing opens without waiting) stays a documented
    // race (R5: rawLevel's `text === null` branch, reached only by it — the known limits, claude-code-integration.md → Human approval
    // guard); POSIX opens with O_NONBLOCK and judges the fd.
    {
      const PR = require("./lib/probe.js"), BSL = String.fromCharCode(92);
      const pl = path.join(tmp, "r1411h-lstat-throws");
      S.initProject(pl, ["core"], "en");
      S.createFeature(pl, "Feat", ["core"], "", undefined, "en");
      const pm = path.join(tmp, "r1411h-lstat-md");
      fs.mkdirSync(path.join(pm, ".specs"), { recursive: true });
      fs.writeFileSync(path.join(pm, ".specs", "ROADMAP.md"), "<!-- AUTO-GENERATED by dev-spec — do not edit by hand. -->\n# Roadmap\n");
      const ends = (p, tail) => typeof p === "string" && p.split(BSL).join("/").toLowerCase().endsWith(tail);
      const stubbed = (tail, fn) => {
        const lstat0 = fs.lstatSync, open0 = fs.openSync;
        let opens = 0;
        fs.lstatSync = function (p) { if (ends(p, tail)) { const e = new Error("EISDIR: illegal operation on a directory, lstat"); e.code = "EISDIR"; throw e; } return lstat0.apply(fs, arguments); };
        fs.openSync = function (p) { if (ends(p, tail)) opens++; return open0.apply(fs, arguments); };
        try { return fn(() => opens); } finally { fs.lstatSync = lstat0; fs.openSync = open0; }
      };
      const lv = stubbed("/r1411h-lstat-throws/.specs/roadmap.json", (opens) => {
        const seen = [];
        const o = AH.decide(inDir(pu, "Bash", { command: "cd " + JSON.stringify(pl) + " && " + APPROVE }), { onLevel: (s) => seen.push({ level: s.level, opens: opens() }) });
        return { seen, d: o ? o.hookSpecificOutput.permissionDecision : "silent" };
      });
      const lvPlain = (() => { const seen = []; AH.decide(inDir(pu, "Bash", { command: "cd " + JSON.stringify(pl) + " && " + APPROVE }), { onLevel: (s) => seen.push(s.level) }); return seen; })();
      const md = stubbed("/r1411h-lstat-md/.specs/roadmap.md", (opens) => ({ is: PR.isDevSpecProject(pm), opens: opens() }));
      // …and a ROADMAP.md that is a LINK to that file: never followed (where the OS lets the test make one — openRegular alone follows it)
      const pk = path.join(tmp, "r1411h-link-md");
      fs.mkdirSync(path.join(pk, ".specs"), { recursive: true });
      let linked = false;
      try { fs.symlinkSync(path.join(pm, ".specs", "ROADMAP.md"), path.join(pk, ".specs", "ROADMAP.md"), "file"); linked = fs.lstatSync(path.join(pk, ".specs", "ROADMAP.md")).isSymbolicLink(); } catch { linked = false; }
      md.link = linked ? PR.isDevSpecProject(pk) : "(no link privilege)";
      all("1.41.1 fix round 3 (R3H-F3): an lstat that throws (EISDIR, a Linux FIFO through \\\\wsl.localhost\\) never opens the file — rawLevel's roadmap.json reads as gone, the rule's ROADMAP.md head as \"\" (got " +
        js({ lv, lvPlain, md, mdPlain: PR.isDevSpecProject(pm) }) + ")", {
        "rawLevel: gone, features in it — level 1 (ask), the file never opened before the level is told": () => lv.seen.length === 1 && lv.seen[0].level === 1 && lv.seen[0].opens === 0 && lv.d === "ask",
        "…its lstat answering, the same roadmap.json is read: level 0 (its meta: off)": () => js(lvPlain) === js([0]),
        "probe.head: a ROADMAP.md whose lstat throws is never opened — not a dev-spec project by it": () => md.is === false && md.opens === 0,
        "…its lstat answering, the same ROADMAP.md names one (the generated marker)": () => PR.isDevSpecProject(pm) === true,
        "…a ROADMAP.md linked to it names none (a link is no regular file by its lstat)": () => !linked || md.link === false,
      });
    }
    // (fix round 3, review 3 — the owner's ruling) a command BUILT to be slow for the guard's readers may make the hook ask at the
    // deadline instead of deny — never allow, never silent, never past the timeout: the human refuses at the prompt. The tracking bounds
    // are not tuned to turn these into too-long. R3H-F1's brace expansions over a long tracked value (×18 / ×36) and R3H-F2's long cd
    // fold, through the hook process, the three at once: ask (the deadline's sentence) or deny, ended before T − 3 s. The deadline is
    // lowered to 3 s by the test variable, as the busy row: the bound is the deadline (4 s past it), never a ratio — the default
    // deadline's own exit is the raise row's.
    {
      const { spawn } = require("child_process");
      const runAsync = (input, env) => new Promise((resolve) => {
        const t = Date.now();
        let c;
        try { c = spawn(process.execPath, [path.join(HOOKS, "approval-hook.js")], { env: hookEnv({ CLAUDE_PROJECT_DIR: pd, ...(env || {}) }), cwd: pd, stdio: ["pipe", "pipe", "pipe"] }); }
        catch (e) { resolve({ ms: Date.now() - t, d: "no spawn: " + (e.code || e.message), reason: null }); return; }
        let out = "";
        c.stdout.on("data", (d) => { out += d; });
        c.stderr.on("data", () => { /* not read */ });
        c.stdin.on("error", () => { /* the hook ended first */ });
        const safety = setTimeout(() => c.kill(), 20000); // (as spawnSync's timeout above: a hook that hangs fails its row, never the suite)
        c.on("error", (e) => { clearTimeout(safety); resolve({ ms: Date.now() - t, d: "error: " + (e.code || e.message), reason: null }); });
        c.on("close", (code, signal) => {
          clearTimeout(safety);
          let o = null;
          try { o = JSON.parse(out).hookSpecificOutput; } catch { o = null; }
          resolve({ ms: Date.now() - t, d: o ? o.permissionDecision : signal ? "killed by " + signal : out ? "unparsed: " + out.slice(0, 60) : "silent", reason: o ? o.permissionDecisionReason : null });
        });
        c.stdin.end(input);
      });
      const dbl = (name, seed, k) => name + "=" + seed + "; " + (name + "=$" + name + "$" + name + "; ").repeat(k);
      const BRACES = "rm -f $A{a,b}{c,d}{e,f}{g,h}{i,j}; ";
      const SLOW = {
        braces18: "cd x; " + dbl("A", "abcde./", 13) + BRACES.repeat(18) + APPROVE,
        braces36: "cd x; " + dbl("A", "abcde./", 13) + BRACES.repeat(36) + APPROVE,
        fold: dbl("B", "yyyyyyy", 12) + "cd /$B$B; " + "cd x/..; ".repeat(6900) + APPROVE,
      };
      const names = Object.keys(SLOW);
      const res = await Promise.all(names.map((k) => runAsync(bash(SLOW[k]), { DEV_SPEC_TEST_APPROVAL_DEADLINE_MS: "3000" })));
      const SR = Object.fromEntries(names.map((k, i) => [k, res[i]]));
      const answered = (x) => x.ms < T - 3000 && (x.d === "deny" || (x.d === "ask" && !!x.reason && (x.reason.includes(ACT.pt.timeout(3)) || x.reason.includes(ACT.en.timeout(3)))));
      all("1.41.1 fix round 3 (the ruling on R3H-F1 / F2): a command built to be slow for the guard's readers is answered by the deadline — ask or deny, never allow or silent, " +
        "the process ended before T − 3 s (got " + js(Object.fromEntries(names.map((k) => [k, SR[k].d + " " + SR[k].ms + " ms, " + SLOW[k].length + " characters"]))) + ")",
        Object.fromEntries(names.map((k) => [k + " — ask (the deadline's sentence) or deny, before " + (T - 3000) + " ms", () => answered(SR[k])])));
    }
  }

  // …and the readers it turns into a prompt stay fast (the deadline makes a slow reader an ask, not a refusal): review 1's shapes and the
  // sweep's, through the hook process (deny at deny, ≤ 6 × a benign twin of the same length and tool — a ratio, never milliseconds;
  // 12 s child timeout: the parent ran each 7–42 s) and in-process (the decision, the action) — S1-F1 a set-heavy glob under brace
  // expansion (each set's RegExp built per call, per name), S1-F2 a run of `[` with no `]` (a scan from each), S1-F3 `A=$A$A` (a value
  // doubling past the read limit: too long to read), a long cd folder put before every path, a long renamed name and a slash run copied
  // into .specs/ (regexes rescanning from each character: /[^\\/]*$/, /[\\/]+$/).
  {
    const pr = path.join(tmp, "r1411h-shapes");
    S.initProject(pr, ["core"], "en", { approvalGuard: "deny" });
    const APPROVE = "node cli/dev-spec.js approve feat requirements";
    const B5 = "{a,b}{a,b}{a,b}{a,b}{a,b}";
    const distinct = (L) => { let s = ""; for (let i = 0; s.length < L; i++) s += "[" + String.fromCharCode(0x4e00 + (i % 20000)) + "s]"; return s; };
    const SHAPES = {
      "S1-F1 braces × distinct sets (.specs)": ["Bash", "cd x; cp x .specs/" + B5 + "*" + distinct(48000) + "; " + APPROVE],
      "S1-F1 braces × distinct sets (SPECS~1)": ["Bash", "cd x; cp x SPECS~1/" + B5 + "*" + distinct(32000) + "; " + APPROVE],
      "S1-F2 braces × a run of [ (.specs)": ["Bash", "cd x; cp x .specs/" + B5 + "[".repeat(16000) + "; " + APPROVE],
      "S1-F2 braces × a run of [ (SPECS~1)": ["Bash", "cd x; cp x SPECS~1/" + B5 + "[".repeat(16000) + "; " + APPROVE],
      "S1-F3 A=$A$A ×22, cd $A": ["Bash", "A=xxxxxxxx; " + "A=$A$A; ".repeat(22) + "cd $A; " + "cp a b; ".repeat(10) + APPROVE],
      "S1-F3 A=$A$A ×22, paths": ["Bash", "A=xxxxxxxx; " + "A=$A$A; ".repeat(22) + "cp $A/a $A/b; ".repeat(10) + APPROVE],
      "S1-F3 PowerShell $a = \"$a$a\" ×24": ["PowerShell", "$a = 'xxxxxxxx'; " + "$a = \"$a$a\"; ".repeat(24) + "Remove-Item $a\\x; ".repeat(10) + APPROVE],
      "sweep: a 27 K cd folder before 3,000 paths": ["Bash", "cd " + "d".repeat(27000) + "; " + "cp a b; ".repeat(3000) + APPROVE],
      "sweep: Rename-Item of a 60 K name": ["PowerShell", "Rename-Item " + "a".repeat(60000) + "/ -NewName x; " + APPROVE],
      "sweep: a 60 K slash run copied into .specs/": ["Bash", "cp " + "/".repeat(60000) + "x .specs/; " + APPROVE],
      // (fix round 2) R2H-F4 a -c script built from 16,000 positional parameters, the work bound's edge, a cd / cd .. chain ×2,000 folded
      "R2H-F4 sh -c '$1'×16,000 + a 30 K argument": ["Bash", "sh -c '" + "$1".repeat(16000) + " dev-spec' x " + "a".repeat(30000) + "; " + APPROVE],
      "R2H-F2 a 1,000-character value in 2,098 paths": ["Bash", "A=" + "a".repeat(1000) + "; " + "cp $A/x .specs/; ".repeat(2098) + APPROVE],
      "R2H-F2 cd x && rm -f y && cd .. ×2,000": ["Bash", "cd w && " + Array.from({ length: 2000 }, () => "cd x && rm -f y && cd ..").join(" && ") + " && " + APPROVE],
    };
    const twin = (tool, command) => (tool === "PowerShell" ? "Write-Output " : "echo ") + "a".repeat(Math.max(1, command.length - APPROVE.length - 20)) + "; " + APPROVE;
    const call = (tool, command) => {
      const t = Date.now();
      const r = spawnSync(process.execPath, [path.join(HOOKS, "approval-hook.js")], { encoding: "utf8", env: hookEnv({ CLAUDE_PROJECT_DIR: pr }), cwd: pr, timeout: 12000,
        input: js({ session_id: "s", hook_event_name: "PreToolUse", cwd: pr, tool_name: tool, tool_input: { command } }) });
      let d;
      try { d = JSON.parse(r.stdout).hookSpecificOutput.permissionDecision; } catch { d = r.status === null ? "killed by " + r.signal : "silent"; }
      return { d, ms: Date.now() - t };
    };
    const fast = (x) => x.d === "deny" && x.ms <= 6 * x.twin.ms;
    const got = {}, checks = {};
    for (const [name, [tool, command]] of Object.entries(SHAPES)) {
      const m = remeasure(() => ({ twin: call(tool, twin(tool, command)), ...call(tool, command) }), fast);
      got[name] = m.d + " " + m.ms + " ms / twin " + m.twin.d + " " + m.twin.ms + " ms (" + command.length + " characters, " + m.tries + " tries)";
      checks[name + " — deny, ≤ 6 × its twin"] = fast(m);
    }
    all("1.41.1 fix round 1 (S1-F1 / F2 / F3, the sweep): the approval hook answers each hostile shape at deny within 6 × a benign twin of its length (got " + js(got) + ")", checks);

    // in-process: the decision and what it says — the read limit hit by tracking is too-long (deny at deny; its own sentence), a twin under
    // it reads as before; review 1's S1-F4 (a 33 K-literal segment: 3d74db53's RegExp threw — the hook asked — on the approve after it);
    // the folder part and the trailing-slash trim the sweep replaced, on a backslash path (cmd's ren, Rename-Item) and a slash-ended source
    const E = require("./lib/engine/index.js");
    const M = require("./lib/i18n.js");
    const dec = (tool, command) => E.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command } }, "deny", { meta: {}, lang: "en" });
    const acts = (r) => (r.actions || []).map((a) => a.kind + ":" + (a.setting || a.why || a.phase) + (a.expanded ? "+expanded" : ""));
    const A = M.msg("en").approvalGuard;
    const tooLongReason = A.deny(A.action({ kind: "unreadable", why: "too-long", expanded: "value", length: 64 * 1024 }), null);
    const dbl = (k, tail) => "A=xxxxxxxx; " + "A=$A$A; ".repeat(k) + tail;
    const IN = {
      dbl22: dec("Bash", dbl(22, "cat .specs/roadmap.json")),
      dbl5: dec("Bash", dbl(5, "cat .specs/roadmap.json")),
      ps24: dec("PowerShell", "$a = 'xxxxxxxx'; " + "$a = \"$a$a\"; ".repeat(24) + "Get-Content .specs\\roadmap.json"),
      cdLong: dec("Bash", "cd " + "d".repeat(30000) + "; " + "cp a b; ".repeat(3000) + "cat .specs/x"),
      cdShort: dec("Bash", "cd " + "d".repeat(300) + "; " + "cp a b; ".repeat(30) + "cat .specs/x"),
      f4: dec("Bash", "cp x .specs/*" + "a".repeat(33000) + "; " + APPROVE),
      ren: dec("Bash", "cmd /c ren .specs\\notes.md roadmap.json"),
      renamePs: dec("PowerShell", "Rename-Item .specs\\notes.md -NewName roadmap.json"),
      renameFwd: dec("PowerShell", "Rename-Item .specs/notes.md -NewName roadmap.json"),
      slashSrc: dec("Bash", "cp evil/roadmap.json/ .specs/"),
    };
    all("1.41.1 fix round 1 (S1-F3 / F4, the sweep): in-process, each shape's decision and action (got " + js(Object.fromEntries(Object.entries(IN).map(([k, r]) => [k, r.decision + " " + acts(r).join(",")]))) + ")", {
      "A=$A$A ×22 then a reader of .specs/: too long to read — deny, its own sentence": () => IN.dbl22.decision === "deny" && js(acts(IN.dbl22)) === js(["unreadable:too-long+expanded"]) && IN.dbl22.reason === tooLongReason &&
        IN.dbl22.reason.includes(require("./lib/i18n/en.js").text.approvalActions.tooLongExpanded("value", 64 * 1024)),
      "…×5 (under the limit): read as before — allow": () => IN.dbl5.decision === "allow",
      "PowerShell's $a = \"$a$a\" ×24: too long — deny": () => IN.ps24.decision === "deny" && acts(IN.ps24).includes("unreadable:too-long+expanded"),
      "a 30 K cd folder before 3,000 paths: too long — deny; a 300-character one before 30: allow": () => IN.cdLong.decision === "deny" && acts(IN.cdLong).includes("unreadable:too-long+expanded") && IN.cdShort.decision === "allow",
      "S1-F4: a 33 K-literal segment, then an approve: deny (3d74db53 asked)": () => IN.f4.decision === "deny" && acts(IN.f4).includes("approve:requirements"),
      "cmd's ren and Rename-Item onto roadmap.json, a backslash path and a slash one: deny (roadmap)": () => [IN.ren, IN.renamePs, IN.renameFwd].every((r) => r.decision === "deny" && js(acts(r)) === js(["guard-down:roadmap"])),
      "cp evil/roadmap.json/ .specs/: the file's name lands there — roadmap": () => IN.slashSrc.decision === "deny" && js(acts(IN.slashSrc)) === js(["guard-down:roadmap"]),
    });
    // (S1-F1) a set-heavy glob longer than every name it is asked builds no RegExp: the same count of RegExps made as a plain twin of its
    // length — the matcher fails it on the code units it takes, before any token (counted through the global constructor, in-process)
    const countRegExps = (fn) => {
      const R0 = globalThis.RegExp;
      let n = 0;
      globalThis.RegExp = new Proxy(R0, { construct(t, a) { n++; return Reflect.construct(t, a); }, apply(t, self, a) { n++; return Reflect.apply(t, self, a); } });
      try { fn(); } finally { globalThis.RegExp = R0; }
      return n;
    };
    const setsCmd = "cd x; cp x .specs/" + B5 + "*" + distinct(16000) + "; " + APPROVE, plainCmd = "cd x; cp x .specs/" + B5 + "a".repeat(distinct(16000).length + 1) + "; " + APPROVE;
    dec("Bash", setsCmd); dec("Bash", plainCmd); // (each once first: a literal's RegExp is made once per process)
    const nSets = countRegExps(() => dec("Bash", setsCmd)), nPlain = countRegExps(() => dec("Bash", plainCmd));
    // …and its glob is read once per path read, never once per name asked (guards.js shellSegReader; the engine's own counts,
    // globMayName.reads / shellPathFacts.reads — not enumerable): every path here holds that one glob segment
    E.globMayName.reads = 0; E.shellPathFacts.reads = 0;
    dec("Bash", setsCmd);
    const reads = { globs: E.globMayName.reads, paths: E.shellPathFacts.reads };
    all("1.41.1 fix round 1 (S1-F1): a glob of 5,300 distinct sets under 32 brace expansions makes no RegExp more than a plain twin, and is read once per path (got " + js({ nSets, nPlain, reads }) + ")",
      { noRegExp: nSets === nPlain, oncePerPath: reads.paths > 0 && reads.globs === reads.paths });
  }

  // 1.41.1 fix round 2 (review 2: R2H-F2 / F4 / F5) — what tracking BUILDS is bounded at the read limit (a value, a word with its variables
  // put in, the cd folder — `.` / `..` folded —, a `-c` script with its positional parameters), and what the PATHS are read with by a work
  // bound of its own (APPROVAL_TRACK_WORK). Round 1 counted every re-read against the 64 K read limit: monorepo commands of 3–4 K were
  // refused. The LEGIT corpus below answers exactly as ed680c92 (= 3d74db53) did — the four decisions (deny / ask × win32 / POSIX readings)
  // and the edit guard's targets (count + sha1 of the sorted, normalized list: R2H-F5, no target lost) pinned from it; the HOSTILE rows
  // answer too-long (the reason names the bound it passed) and deny at deny; the work bound is pinned from both sides.
  {
    const E = require("./lib/engine/index.js");
    const M = require("./lib/i18n.js");
    const crypto = require("crypto");
    const BS = String.fromCharCode(92);
    const pkg = (i, w = 2) => "pkg-" + String(i).padStart(w, "0");
    const times = (n, f, sep) => Array.from({ length: n }, (_, i) => f(i)).join(sep);
    // [tool, command, the four decisions, targets, their sha1] — ed680c92's answers (the corpus: mcp/tests/guard-commands.js)
    const LEGIT = require("./tests/guard-commands.js").legitMonorepo();
    const decide = (tool, command, level, win) => {
      const r = E.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd: "/work/mono" }, level, { meta: {}, lang: "en", win });
      return { s: r.decision + "|" + (r.actions || []).map((a) => a.kind + ":" + (a.why || a.setting || a.phase || "")).join(","), r };
    };
    const targets = (tool, command) => {
      const l = E.shellWriteTargets(command, tool === "Bash" ? "bash" : "ps", false).map((x) => path.posix.normalize(String(x).split(BS).join("/"))).sort();
      return [l.length, crypto.createHash("sha1").update(l.join("\n")).digest("hex").slice(0, 12)];
    };
    const legitGot = {}, legitRows = {};
    for (const [name, [tool, command, want, n, sha]] of Object.entries(LEGIT)) {
      const ds = [decide(tool, command, "deny", true).s, decide(tool, command, "deny", false).s, decide(tool, command, "ask", true).s, decide(tool, command, "ask", false).s];
      const tg = targets(tool, command);
      legitGot[name] = command.length + " characters: " + ds[0] + " / " + ds[2] + ", " + tg[0] + " target(s)";
      legitRows[name + " — as ed680c92: " + want[0] + " (" + n + " target(s))"] = js(ds) === js(want) && tg[0] === n && tg[1] === sha;
    }
    all("1.41.1 fix round 2 (R2H-F2 / F5): " + Object.keys(LEGIT).length + " legit monorepo / CI / PowerShell commands answer exactly as ed680c92 — the four decisions and the edit guard's targets (got " + js(legitGot) + ")", legitRows);

    const APPROVE = "node cli/dev-spec.js approve feat requirements";
    const A1K = "a".repeat(1000);
    // each $A puts 1,000 characters in a path, and the folder a name lands in (.specs/ and a character, 8) is read again with it (1.48): 2,080 of 1,008
    const work = (n) => "A=" + A1K + "; " + "cp $A/x .specs/; ".repeat(n) + "cat .specs/x";
    const HOSTILE = {
      dbl22: ["Bash", "A=xxxxxxxx; " + "A=$A$A; ".repeat(22) + "cat .specs/roadmap.json", "deny", "value"],
      ps24: ["PowerShell", "$a = 'xxxxxxxx'; " + "$a = \"$a$a\"; ".repeat(24) + "Get-Content .specs" + BS + "roadmap.json", "deny", "value"],
      cd30k: ["Bash", "cd " + "d".repeat(30000) + "; " + "cp a b; ".repeat(3000) + "cat .specs/x", "deny", "total"],
      // (fix round 3, R3H-F4) the cd folder's own bound: two relative cd's of a 40 K value build an 80 K folder — past the read limit
      // (value); without it the folder kept growing and the path under it read as no .specs/ of the project (allow)
      cdPast: ["Bash", "A=" + "d".repeat(40000) + "; cd $A; cd $A; cat .specs/x", "deny", "value"],
      pos1: ["Bash", "sh -c '" + "$1".repeat(16000) + " dev-spec' x " + "a".repeat(30000) + "; " + APPROVE, "deny", "value"],
      posAt: ["Bash", "sh -c '" + "$@".repeat(16000) + " dev-spec' x " + "a ".repeat(15000) + "; " + APPROVE, "deny", "value"],
      over: ["Bash", work(2081), "deny", "total"],
      under: ["Bash", work(2080), "allow", null],
      cdChain: ["Bash", "cd w && " + times(2000, () => "cd x && rm -f y && cd ..", " && ") + " && cat .specs/x", "allow", null],
      psChain: ["PowerShell", "Set-Location w; " + times(1000, () => "Set-Location x" + BS + "y; Remove-Item z; Set-Location .." + BS + "..", "; ") + "; Get-Content .specs" + BS + "x", "allow", null],
    };
    const ACT = require("./lib/i18n/en.js").text.approvalActions;
    const hostileGot = {}, hostileRows = {};
    for (const [name, [tool, command, want, kind]] of Object.entries(HOSTILE)) {
      const t = Date.now();
      const { r } = decide(tool, command, "deny", process.platform === "win32");
      const ms = Date.now() - t;
      const tl = (r.actions || []).find((a) => a.why === "too-long");
      hostileGot[name] = command.length + " characters: " + r.decision + (tl ? " " + tl.expanded + " " + tl.length : "") + ", " + ms + " ms";
      hostileRows[name + " — " + want + (kind ? " (too-long: " + kind + ", the reason naming its bound)" : " (no too-long)")] = r.decision === want &&
        (kind ? !!tl && tl.expanded === kind && tl.length === (kind === "total" ? 2 * 1024 * 1024 : 64 * 1024) && r.reason.includes(ACT.tooLongExpanded(kind, tl.length)) : !tl);
    }
    // (fix round 3, R3H-F4) …and in Portuguese: each bound's reason holds pt.js's sentence for it (value: dbl22; total: cd30k), and that
    // sentence says what it is about — a variable that grows (value), the paths that add up (total): a table whose two sentences are
    // swapped reads the same from both sides, so the words are what pins them (en's too)
    const reasonIn = (lang, name) => E.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: HOSTILE[name][0], tool_input: { command: HOSTILE[name][1] }, cwd: "/work/mono" }, "deny", { meta: {}, lang }).reason || "";
    const SAYS = { pt: { value: "em que uma variável", total: "cujos caminhos" }, en: { value: "in which a variable", total: "whose paths" } };
    const sentenceRows = {};
    for (const lang of ["pt", "en"]) {
      const T8 = require("./lib/i18n/" + lang + ".js").text.approvalActions;
      const r = { value: reasonIn(lang, "dbl22"), total: reasonIn(lang, "cd30k") };
      const own = { value: T8.tooLongExpanded("value", 64 * 1024), total: T8.tooLongExpanded("total", 2 * 1024 * 1024) };
      sentenceRows[lang] = ["value", "total"].every((k) => r[k].includes(own[k]) && own[k].includes(SAYS[lang][k]) && !own[k].includes(SAYS[lang][k === "value" ? "total" : "value"]));
    }
    hostileGot.sentences = sentenceRows;
    hostileRows["the value bound's sentence and the total bound's, each as its table writes it and about its own bound (pt, en)"] = sentenceRows.pt && sentenceRows.en;
    // (R2H-F5) a value built past the read limit stops growing there, the other variables are still read: the edit guard keeps
    // ed680c92's target after a doubling ×14 (`D=tests` — round 1 read every variable after the bound as unknown and lost it)
    const egCmd = "A=xxxxxxxx; " + "A=$A$A; ".repeat(14) + "D=tests; echo hi > $D/protected.test.js; cat .specs/x";
    hostileRows["the edit guard after a doubling ×14: tests/protected.test.js still a target (as ed680c92); the decision too-long (value)"] =
      E.shellWriteTargets(egCmd, "bash", false).includes("tests/protected.test.js") && decide("Bash", egCmd, "deny", false).s === "deny|unreadable:too-long";
    all("1.41.1 fix round 2 (R2H-F2 / F4): the hostile shapes are too long — a value built past 65,536 characters (A=$A$A, PowerShell's \"$a$a\", sh -c '$1' / '$@' ×16,000), the paths' work past 2,097,152 " +
      "(a 30 K cd folder before 3,000 paths, a 1,000-character value put in 2,081 copies' paths — 2,080 still read), a cd / cd .. chain ×2,000 and PowerShell's ×1,000 folded, read (got " + js(hostileGot) + ")", hostileRows);
    // the cd folder folded reads every path as ed680c92 read it (the edit guard's targets, normalized as the path readers normalize):
    // the root, a drive, a leading `..`, `.`, both separators, PowerShell's backslashes
    const facts = (cmd, mode) => E.shellWriteTargets(cmd, mode || "bash", false).map((x) => path.posix.normalize(String(x).split(BS).join("/")));
    const FOLD_WANT = { root: ["b.ts", "/b.ts"], drive: ["b.ts", "b.ts"], lead: ["b.ts", "../../x/y/b.ts"], ps: ["d.ts", "a/c/d.ts"], deep: ["b.ts", "../b.ts"] }; // ed680c92's
    const FOLD = {
      root: ["cd /x/.. && echo a > b.ts", "bash", FOLD_WANT.root],
      drive: ["cd C:/a/../.. && echo a > b.ts", "bash", FOLD_WANT.drive],
      lead: ["cd ../.. && cd x/./y && echo a > b.ts", "bash", FOLD_WANT.lead],
      ps: ["Set-Location a" + BS + "b; Set-Location .." + BS + "c; Set-Content d.ts x", "ps", FOLD_WANT.ps],
      deep: ["cd a/b/c && cd ../../.. && cd .. && echo a > b.ts", "bash", FOLD_WANT.deep],
    };
    const foldGot = Object.fromEntries(Object.entries(FOLD).map(([k, [c, m]]) => [k, facts(c, m)]));
    all("1.41.1 fix round 2 (R2H-F2): the cd folder folded reads every path as ed680c92 did — the root, a drive, a leading `..`, `.`, PowerShell's backslashes (got " + js(foldGot) + ")",
      Object.fromEntries(Object.entries(FOLD).map(([k, [, , want]]) => [k, js(foldGot[k]) === js(want)])));
  }

  // 1.42 B142-13 — the hooks' raw readers open a REGULAR file only (probe.js readRegularJson; observe-hook readTasksText): a roadmap.json,
  // a .state.json or a tasks.md that is a folder, a FIFO or a link is none, as the engine's read gate reads it, and each hook keeps its
  // own "no file" answer — the guard: the user's default; the Stop gate: the user's option; the observe hook: no checks / on to change.md.
  // Folder rows run everywhere; FIFO rows on POSIX only (win32 makes none), each spawn bounded (a regression fails the row, never hangs
  // the suite: a FIFO's open waited for a writer — the observe hook is async, so Claude Code never killed it).
  {
    const plant = (p, rel, kind) => { // replace .specs/<rel> by a folder or a FIFO → planted?
      const at = path.join(p, ".specs", rel);
      fs.rmSync(at, { recursive: true, force: true });
      if (kind === "dir") { fs.mkdirSync(at); return true; }
      return spawnSync("mkfifo", [at]).status === 0;
    };
    const guardPl = (p) => ({ session_id: "s", hook_event_name: "PreToolUse", cwd: p, tool_name: "Write", tool_input: { file_path: path.join(p, "src", "a.js"), content: "x" } });
    const stopPl = (p) => ({ session_id: "s", hook_event_name: "Stop", cwd: p, stop_hook_active: false, last_assistant_message: "All tasks are done." });
    const obsPl = (p, command) => ({ session_id: "s", hook_event_name: "PostToolUse", cwd: p, tool_name: "Bash", tool_input: { command }, tool_response: { exit_code: 0 } });
    const decisionOf = (r) => { try { const o = JSON.parse(r.stdout); return o.hookSpecificOutput ? o.hookSpecificOutput.permissionDecision : o.decision || "printed"; } catch { return r.stdout ? "unparsed" : "silent"; } };
    const logged = (dir) => { try { return fs.readFileSync(path.join(dir, ".execution", "observed.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l).command); } catch { return []; } };
    // a project with an unverified tick of today (the Stop gate's activity) and — unless `noChange` — a change whose change.md names
    // `node b13-<name>.js`; `kinds`: .specs/<rel> → "dir" | "fifo" (tasks.md: the change's)
    const proj = (name, kinds, noChange) => {
      const p = project("b13-" + name);
      const f = S.createFeature(p, "Pay", ["core"], "", undefined, "en");
      fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: npm test_\n- [ ] 2. [US1] Refund\n");
      S.completeTask(p, "pay", 1);
      const ch = noChange ? null : S.createFeature(p, "Tweak", undefined, "", undefined, "en", undefined, { size: "xs" });
      if (ch) fs.writeFileSync(path.join(ch.dir, "change.md"), fs.readFileSync(path.join(ch.dir, "change.md"), "utf8").replace(/_Verify: [^_\n]*_/, "_Verify: node b13-" + name + ".js_"));
      const planted = Object.entries(kinds).every(([rel, kind]) => plant(p, rel === "tasks.md" ? path.join(path.basename(ch.dir), "tasks.md") : rel, kind));
      return { p, ch: ch && ch.dir, planted };
    };
    // folders — everywhere
    const D = proj("dir", { "roadmap.json": "dir", "tasks.md": "dir" });
    const dGuard = hook("guard-hook", guardPl(D.p), { DEV_SPEC_GUARD_DEFAULT: "scope" });
    const dGuardOff = hook("guard-hook", guardPl(D.p));
    const dStopOff = probed("stop-hook", stopPl(D.p), { DEV_SPEC_STOP_CHECK: "off" });
    const dStopOn = probed("stop-hook", stopPl(D.p));
    const dObs = hook("observe-hook", obsPl(D.p, "node b13-dir.js"));
    const saved = process.env.DEV_SPEC_GUARD_DEFAULT;
    process.env.DEV_SPEC_GUARD_DEFAULT = "scope";
    let engineLevel;
    try { engineLevel = S.guardLevel(D.p); } finally { if (saved === undefined) delete process.env.DEV_SPEC_GUARD_DEFAULT; else process.env.DEV_SPEC_GUARD_DEFAULT = saved; }
    all("1.42 B142-13: a roadmap.json that is a FOLDER is none — the guard takes the user's default (DEV_SPEC_GUARD_DEFAULT=scope: ask, as the engine's guardLevel reads it), the Stop gate the user's option (off: silent, the engine never loaded; unset: the claim sent back); a FOLDER tasks.md is none — the observe hook reads the change's change.md, and logs its _Verify:_ run (got " +
      js({ planted: D.planted, guard: decisionOf(dGuard), guardOff: decisionOf(dGuardOff), engineLevel, stopOff: [dStopOff.stdout, dStopOff.engine], stopOn: [decisionOf(dStopOn), dStopOn.engine], obs: logged(D.ch), failed: spawnFailures([dGuard, dGuardOff, dObs]) }) + ")", {
      planted: () => D.planted,
      "guard: the user's default — ask, as the engine reads it": () => decisionOf(dGuard) === "ask" && engineLevel === "scope",
      "guard: no default — silent": () => dGuardOff.status === 0 && dGuardOff.stdout === "",
      "Stop gate off by the user's option — silent, the engine never loaded": () => dStopOff.status === 0 && dStopOff.stdout === "" && dStopOff.engine === false,
      "Stop gate on (no option) — the claim over an unverified tick is sent back": () => decisionOf(dStopOn) === "block" && dStopOn.engine === true,
      "observe: a folder tasks.md is none — the change.md beside it logs the run": () => dObs.status === 0 && js(logged(D.ch)) === js(["node b13-dir.js"]),
    });
    // a .state.json that is a LINK (to a file of today's activity, outside the project): the Stop pre-filter reads no activity through
    // it — silent before the engine loads (it followed the link: the engine then loaded to read the same file as absent). A count, not
    // a time: whether mcp/lib/spec.js was required.
    {
      const L = proj("link", {}, true);
      const outside = path.join(tmp, "b13-outside-state.json");
      fs.writeFileSync(outside, js({ lastTickAt: new Date().toISOString(), ticks: { 1: new Date().toISOString() } }));
      const st = path.join(L.p, ".specs", "pay", ".state.json");
      fs.rmSync(st);
      let linked = false;
      // (a skip on win32 alone — a file symlink without Developer Mode; elsewhere a failure is a broken fixture: rethrown, the file FAILS)
      try { fs.symlinkSync(outside, st, "file"); linked = fs.lstatSync(st).isSymbolicLink(); } catch (e) { if (process.platform !== "win32") throw e; linked = false; }
      if (!linked) skip("1.42 B142-13: a linked .state.json is no Stop activity", "file links not creatable here");
      else {
        const r = probed("stop-hook", stopPl(L.p));
        ok(r.status === 0 && r.stdout === "" && r.engine === false,
          "1.42 B142-13: a .state.json that is a LINK (to a file of today's activity) is no Stop activity — silent, the engine never loaded (the pre-filter followed it: the engine loaded only to read it as absent) (got " + js(r) + ")");
      }
      // …and a roadmap.json that is a LINK (to one whose meta.checks names the run) holds no project check for the observe hook: no
      // engine, nothing logged (its pre-filter read the target's checks: the engine loaded, then read the link as absent)
      const K = proj("link-checks", {}, true);
      const outRm = path.join(tmp, "b13-outside-roadmap.json");
      fs.writeFileSync(outRm, js({ features: {}, meta: { checks: { test: "node b13-check.js" } } }));
      const rmAt = path.join(K.p, ".specs", "roadmap.json");
      fs.rmSync(rmAt);
      let rmLinked = false;
      try { fs.symlinkSync(outRm, rmAt, "file"); rmLinked = fs.lstatSync(rmAt).isSymbolicLink(); } catch (e) { if (process.platform !== "win32") throw e; rmLinked = false; }
      if (!rmLinked) skip("1.42 B142-13: a linked roadmap.json holds no project check for the observe hook", "file links not creatable here");
      else {
        const r = probed("observe-hook", obsPl(K.p, "node b13-check.js"));
        ok(r.status === 0 && r.engine === false && !fs.existsSync(path.join(K.p, ".specs", ".execution", "observed.jsonl")),
          "1.42 B142-13: a roadmap.json that is a LINK holds no project check for the observe hook's pre-filter — the engine never loaded, nothing logged (got " + js(r) + ")");
      }
    }
    // FIFOs — POSIX only; each spawn bounded at 9 s (hooks.json's timeout is 10 s; a FIFO opened for reading waits for a writer)
    if (process.platform === "win32") skip("1.42 B142-13: a FIFO roadmap.json / .state.json / tasks.md is never opened by the guard, Stop and observe hooks", "win32 makes no FIFO");
    else {
      const F = proj("fifo", { "roadmap.json": "fifo", "tasks.md": "fifo" });
      // the only feature (no change: its .state.json would be activity of its own) with its .state.json a FIFO
      const F2 = proj("fifo-state", { [path.join("pay", ".state.json")]: "fifo" }, true);
      const bounded = (name, pl, env) => {
        const t = Date.now();
        const r = spawnSync(process.execPath, [path.join(HOOKS, name + ".js")], { input: js(pl), encoding: "utf8", env: hookEnv(env), cwd: tmp, timeout: 9000 });
        return { status: r.status, stdout: String(r.stdout || ""), ms: Date.now() - t, killed: r.status === null ? "killed by " + r.signal : r.error ? String(r.error.code) : null };
      };
      const R = {
        guardScope: bounded("guard-hook", guardPl(F.p), { DEV_SPEC_GUARD_DEFAULT: "scope" }),
        guardOff: bounded("guard-hook", guardPl(F.p)),
        stopOff: bounded("stop-hook", stopPl(F.p), { DEV_SPEC_STOP_CHECK: "off" }),
        stopOn: bounded("stop-hook", stopPl(F2.p)),
        obs: bounded("observe-hook", obsPl(F.p, "node b13-fifo.js")),
      };
      const ended = (r) => r.killed === null && r.status === 0 && r.ms < 8000;
      all("1.42 B142-13 (POSIX): a FIFO roadmap.json, .state.json or tasks.md is never opened — every hook ends well before its timeout: the guard takes the user's default (scope: ask; none: silent), the Stop gate the user's option (off: silent) and no FIFO .state.json activity (silent), the observe hook reads the change.md beside a FIFO tasks.md and logs its run (got " +
        js({ planted: [F.planted, F2.planted], R: Object.fromEntries(Object.entries(R).map(([k, r]) => [k, [decisionOf(r), r.ms, r.killed]])), obs: logged(F.ch) }) + ")", {
        planted: () => F.planted && F2.planted,
        "guard, scope by default: ask, ended": () => ended(R.guardScope) && decisionOf(R.guardScope) === "ask",
        "guard, no default: silent, ended": () => ended(R.guardOff) && R.guardOff.stdout === "",
        "Stop gate off by the user's option: silent, ended": () => ended(R.stopOff) && R.stopOff.stdout === "",
        "Stop gate on, the only tick's .state.json a FIFO: no activity — silent, ended": () => ended(R.stopOn) && R.stopOn.stdout === "",
        "observe: a FIFO tasks.md is none — the change.md beside it logs the run, ended": () => ended(R.obs) && js(logged(F.ch)) === js(["node b13-fifo.js"]),
      });
    }
  }

  // 1.42 S9-c [INT-12] — the observe hook's SubagentStop reader opens an agent transcript only when it is a REGULAR file: the entry is
  // async, and Claude Code never kills an async hook (its timeout isn't enforced), so a FIFO opened for reading would hold it for the rest
  // of the session. POSIX only (win32 makes no FIFO): (a) a FIFO at agent_transcript_path — the hook ends well before its timeout, the
  // engine never loaded, nothing recorded; (b) a swap after the lstat (the lstat says a file, the path is a FIFO) — openRegular's
  // O_NONBLOCK open and the fd's own fstat read it as none, the reader returns null and the process ends. Each spawn bounded at 9 s.
  if (process.platform === "win32") skip("1.42 S9-c (POSIX): a FIFO agent transcript is never opened by the observe hook's SubagentStop reader", "win32 makes no FIFO");
  else {
    const p = project("s9c-fifo");
    const fifo = path.join(tmp, "s9c-fifo-agent-f00000000000000001.jsonl");
    const made = spawnSync("mkfifo", [fifo]).status === 0;
    const pl = { session_id: "s", hook_event_name: "SubagentStop", cwd: p, stop_hook_active: false, agent_type: "dev-spec-driven:spec-reviewer", agent_transcript_path: fifo, last_assistant_message: "DONE" };
    const t0 = Date.now();
    try { fs.unlinkSync(probeOut); } catch { /* none */ }
    const a = spawnSync(process.execPath, ["-r", probe, path.join(HOOKS, "observe-hook.js")], { input: js(pl), encoding: "utf8", env: hookEnv(), cwd: tmp, timeout: 9000 });
    const aMs = Date.now() - t0, aEngine = fs.existsSync(probeOut) ? fs.readFileSync(probeOut, "utf8") === "true" : null;
    const swap = path.join(tmp, "s9c-fifo-swap.js");
    fs.writeFileSync(swap, [
      "\"use strict\";",
      "const fs = require(\"fs\");",
      "const FIFO = " + js(fifo) + ";",
      "const real = fs.lstatSync;",
      "fs.lstatSync = function (q, ...rest) { return q === FIFO ? { isFile: () => true, isDirectory: () => false, isSymbolicLink: () => false } : real.call(this, q, ...rest); };",
      "const H = require(" + js(path.join(HOOKS, "observe-hook.js")) + ");",
      "process.stdout.write(JSON.stringify({ run: H.agentRunOf(FIFO) }));",
      "",
    ].join("\n"));
    const t1 = Date.now();
    const b = spawnSync(process.execPath, [swap], { encoding: "utf8", cwd: tmp, env: hookEnv(), timeout: 9000 });
    const bMs = Date.now() - t1;
    const ended = (r, ms) => !r.error && r.status === 0 && ms < 8000;
    all("1.42 S9-c (POSIX): a FIFO agent transcript is never opened — the observe hook's SubagentStop ends well before its timeout, the engine never loaded, nothing recorded; a FIFO behind an lstat that says a file (a swap) reads as none (openRegular: O_NONBLOCK, the fd's fstat) (got " +
      js({ made, a: [a.status, a.stdout, aMs, aEngine, a.error && a.error.code], b: [b.status, b.stdout, bMs, b.error && b.error.code] }) + ")", {
      made: () => made,
      "(a) ended, silent, the engine never loaded, nothing recorded": () => ended(a, aMs) && a.stdout === "" && aEngine === false && !fs.existsSync(path.join(p, ".specs", ".execution", "agents.jsonl")),
      "(b) the swap: null, ended": () => ended(b, bMs) && b.stdout === js({ run: null }),
    });
  }

  // 1.42 perf-1 — the guard hook reads each feature's tasks.md / .state.json ONCE per project per event: one read-cache scope per
  // project around its checks (a 16-file `sed -i` on 200 features read 6,400 files, ~7 s). A count, never a time: the fs calls on
  // every feature's tasks.md and .state.json for a `sed -i` of 5 in-scope files equal those for 1 file (1.41.2: 5×), and a Write of
  // README.md (no code: decided before the plan) reads none of them.
  {
    const p = project("perf1-reads");
    S.initProject(p, ["core"], "en", { guard: "scope" });
    handRoadmap(p);
    const files = [];
    for (const name of ["Pay", "Cart", "Search"]) {
      const f = S.createFeature(p, name, ["core"], "", undefined, "en");
      const slug = f.slug;
      fs.writeFileSync(path.join(f.dir, "tasks.md"), "# Tasks\n\n" + [1, 2, 3, 4, 5].map((n) => "- [ ] " + n + ". [US1] Step " + n + " of " + name + "\n  - _Requirements: US-1.AC-1_\n  - _Implements: src/" + slug + "/m" + n + ".js_\n").join(""));
      const sp = path.join(f.dir, ".state.json");
      const st = JSON.parse(fs.readFileSync(sp, "utf8"));
      st.approvals = { ...(st.approvals || {}), tasks: { at: "2026-01-01T00:00:00Z", by: "t" } };
      fs.writeFileSync(sp, JSON.stringify(st, null, 2));
      files.push(path.join(f.dir, "tasks.md"), sp);
    }
    const run = (input) => hookIn(path.join(HOOKS, "guard-hook.js"), { input: js({ hook_event_name: "PreToolUse", cwd: p, ...input }), env: hookEnv(), encoding: "utf8" });
    const reads = (input) => {
      let out;
      const counts = files.map((f) => fsCalls(f, () => { out = run(input); }));
      return { n: counts.reduce((a, c) => a + Object.values(c).reduce((x, y) => x + y, 0), 0), out };
    };
    const sed = (n) => ({ tool_name: "Bash", tool_input: { command: "sed -i 's/a/b/' " + [1, 2, 3, 4, 5].slice(0, n).map((k) => "src/pay/m" + k + ".js").join(" ") } });
    const one = reads(sed(1)), five = reads(sed(5)), readme = reads({ tool_name: "Write", tool_input: { file_path: path.join(p, "README.md"), content: "x" } });
    all("1.42 perf-1: the guard hook reads each feature's tasks.md / .state.json once per project per event — a `sed -i` of 5 in-scope files makes the same fs calls on them as one of 1 file (1.41.2: 5×), a Write of README.md none; both edits allowed (got " +
      js({ one: one.n, five: five.n, readme: readme.n, out: [one.out.stdout, five.out.stdout] }) + ")", {
      counted: () => one.n > 0,
      "5 targets read what 1 does": () => five.n === one.n,
      "README.md reads none": () => readme.n === 0,
      allowed: () => one.out.status === 0 && one.out.stdout === "" && five.out.status === 0 && five.out.stdout === "",
    });
  }

  // 1.45 (D0) — the UserPromptSubmit process (hooks/prompt-hook.js) starts on EVERY prompt of every session, so its fast path is
  // pinned as counts: a prompt in a dev-spec project with nothing to say loads no mcp/lib module (a fresh process, a preload
  // counting require.cache at exit) while asking both branches. And it reads at most 4 MB of payload: past that the prompt gets no
  // note — a preload stubs the read-only branch with one that always answers, so the bound is what silences it.
  {
    const p = project("d0-prompt");
    const pre = path.join(tmp, "d0-prompt-pre.js"), out = path.join(tmp, "d0-prompt-pre.out");
    fs.writeFileSync(pre, [
      "const M = require('module'), fs = require('fs');",
      "if (process.env.D0_STUB_BRANCH) { const f = require.resolve(process.env.D0_STUB_BRANCH); const m = new M(f); m.filename = f; m.loaded = true;",
      "  m.exports = { onPrompt: () => ({ additionalContext: 'stub note' }) }; require.cache[f] = m; }",
      "process.on('exit', () => { const ks = Object.keys(require.cache).map((k) => k.split(require('path').sep).join('/'));",
      "  fs.writeFileSync(" + js(out) + ", JSON.stringify({ lib: ks.filter((k) => k.includes('/mcp/lib/')).length, hooks: ks.filter((k) => /\\/hooks\\/[\\w-]+\\.js$/.test(k)).map((k) => k.split('/').pop()).sort() })); });",
      "",
    ].join("\n"));
    const prompt = (input, env) => {
      try { fs.unlinkSync(out); } catch { /* none */ }
      const r = hook("prompt-hook", input, { CLAUDE_PROJECT_DIR: p, ...(env || {}) }, ["-r", pre], p);
      let seen = null;
      try { seen = JSON.parse(fs.readFileSync(out, "utf8")); } catch { /* the process never reached its exit */ }
      return { status: r.status, stdout: r.stdout, seen, spawnFailure: r.spawnFailure };
    };
    const ups = (text) => ({ session_id: "d0-s", hook_event_name: "UserPromptSubmit", cwd: p, prompt: text, transcript_path: path.join(tmp, "d0-t.jsonl") });
    const fast = prompt(ups("go on with task 3"));
    const stub = { D0_STUB_BRANCH: path.join(HOOKS, "readonly-hook.js") };
    const small = prompt(ups("go on"), stub);
    const big = prompt(js(ups("x".repeat(4 * 1024 * 1024 + 16))), stub);
    const noteOf = (r) => { try { return JSON.parse(r.stdout).hookSpecificOutput.additionalContext; } catch { return null; } };
    all("1.45 (D0): the UserPromptSubmit process's fast path — a prompt in a dev-spec project with nothing to say — loads 0 mcp/lib modules (a count) and asks both branches; past 4 MB of payload the prompt gets no note, even from a branch that always answers (got " +
      js({ fast, small: [small.status, small.stdout], big: [big.status, big.stdout, big.spawnFailure] }) + ")", {
      "the fast path: silent": () => fast.status === 0 && fast.stdout === "",
      "0 mcp/lib modules": () => !!fast.seen && fast.seen.lib === 0,
      "both branches asked": () => !!fast.seen && ["autopilot-hook.js", "readonly-hook.js"].every((f) => fast.seen.hooks.includes(f)) && fast.seen.hooks.includes("prompt-hook.js"),
      "a branch that answers is heard": () => small.status === 0 && noteOf(small) === "stub note",
      "past 4 MB: no note": () => big.status === 0 && big.stdout === "" && !!big.seen,
    });
  }
  // 1.45 GUARD-CHECKOUT — git's pathspecs read as git reads them (guards.js gitPathspecActions) stay linear: on N and 2N pathspec words
  // (magic includes, excludes, globs — a checkout without `--`, read both ways) the paths the shell reading reads grow by the same COUNT
  // (shellPathFacts.reads — each word's magic path read once beside its shell reading; the covering and exclude rules read no path), and
  // the decision is the same. A count, never a time.
  {
    const E = require("./lib/engine/index.js");
    const P = "C:/Users/fixture-user/proj";
    const words = (n) => Array.from({ length: n }, (_, i) => "'" + (i % 3 === 0 ? ":(literal)src/m" + i : i % 3 === 1 ? ":(exclude)lib/x" + i : "src/*.t" + i) + "'").join(" ");
    const run = (n) => {
      E.shellPathFacts.reads = 0;
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "git checkout HEAD~1 . " + words(n) }, cwd: P }, "deny",
        { meta: {}, lang: "en", win: false, project: P });
      return { reads: E.shellPathFacts.reads, decision: d.decision };
    };
    const r0 = run(0), r1 = run(1500), r2 = run(3000);
    all("1.45 GUARD-CHECKOUT: git's pathspecs read as git reads them stay linear — 1,500 and 3,000 more pathspec words add the same count of paths read (got " +
      js({ r0, r1, r2 }) + ")", {
      counted: () => r1.reads > r0.reads,
      linear: () => r2.reads - r1.reads === r1.reads - r0.reads,
      decided: () => r0.decision === "deny" && r1.decision === "deny" && r2.decision === "deny",
    });
  }
  // 1.49 — a decision never fails on the NUMBER of what it found: 2,500 words of 32 spellings each (a brace expansion) under .specs/ give
  // more operations than a call takes arguments, and the decision is taken in this process, on its own stack (the hook's worker has 8 MB).
  // And a destination read again for each reading of each name landing in it counts each of them toward the work bound — not each name once:
  // brace-list names copied into a brace list of folders are too long to read (refused, the reason says why). Counts, never a time.
  {
    const E = require("./lib/engine/index.js");
    const { candidate } = require("../hooks/approval-hook.js");
    const P = "C:/Users/fixture-user/proj";
    const L = "{a,b}{a,b}{a,b}{a,b}{a,b}", N = "{,}{,}{,}{,}{,}";
    const run = (command) => {
      E.shellPathFacts.reads = 0;
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command }, cwd: P }, "deny", { meta: {}, lang: "en", win: false, project: P });
      return { reads: E.shellPathFacts.reads, decision: d.decision, tooLong: (d.actions || []).some((a) => a.why === "too-long" && a.expanded === "total") };
    };
    const many = {}, MANY = { rm: "cd a; rm -r " + (N + "../.specs ").repeat(2500), git: "git -C x checkout HEAD -- " + (":/" + N + ".specs ").repeat(2500) };
    for (const [k, c] of Object.entries(MANY)) try { many[k] = run(c).decision; } catch (e) { many[k] = e.message; }
    const bound = (2 * 1024 * 1024) / 8; // (the shortest folder a file lands in, `.specs/`, and the character between)
    const into = (src, n) => { try { return run("cp -r -t .specs/" + L + " " + src.repeat(n)); } catch (e) { return { decision: e.message }; } };
    const got = { many, braces: into(L + " ", 300), short: into("*a ", 100) };
    all("1.49: the number of operations a command holds never fails its decision, and a copy into a brace list of folders counts each path it reads toward the work bound (got " + js(got) + ")", {
      "2,500 words of 32 spellings: decided": () => many.rm === "deny" && many.git === "deny",
      "brace lists into a brace list: too long, the paths read bounded": () => got.braces.decision === "deny" && got.braces.tooLong && got.braces.reads <= bound,
      "a hundred names: read": () => !got.short.tooLong && got.short.reads > 3200,
      // (the approval hook's pre-check, on its main thread: a text past 1 M characters holding a backslash goes on to the engine unread)
      "past 1 M characters: sent on unread with a backslash or a continued line, read without one": () => candidate("x\\".repeat(1 << 20)) === true && candidate("x^\n".repeat(1 << 20)) === true && candidate("x ".repeat(1 << 20)) === false,
    });
  }
  // 1.51 — a path's facts are kept by shell and text (guards.js SHELL_FACTS): the approval hook reads one command once per candidate project
  // and round (12 projects, up to 3 rounds), and a reading of it for another project makes none of them again — COUNTS: shellPathFacts.reads
  // (asked) and shellPathFactsOf.reads (made). Kept by shell: Bash's leading `*` takes no dot, PowerShell's does. A text past SEG_MAY_LEN
  // is never kept; past SHELL_FACTS_MAX nothing more is kept — a new text is made each time, a kept one is still served, the memo is never
  // emptied (review 1, R1-REST-01: emptied at the bound, a command past it re-read in the same order made every text again). The memo is
  // emptied first and after: what ran before in this process never decides the counts, and the rows after it start as they did; and
  // shellPathFactsOf keeps two parameters — a new input must join the key.
  {
    const E = require("./lib/engine/index.js");
    if (E.SHELL_FACTS) E.SHELL_FACTS.clear();
    const pk = path.join(tmp, "r151-kept");
    S.initProject(pk, ["core"], "en", { approvalGuard: "deny" });
    const cmd = Array.from({ length: 400 }, (_, i) => "Remove-Item r151k" + i + "\\x.txt").join("; ") + "; Remove-Item .specs\\roadmap.json";
    const dec = (tool, command, project) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd: pk }, "deny",
      { meta: {}, lang: "en", project }).decision;
    const made = () => (E.shellPathFactsOf ? E.shellPathFactsOf.reads : NaN);
    const step = (f) => { const a0 = E.shellPathFacts.reads, m0 = made(); const d = f(); return { d, asked: E.shellPathFacts.reads - a0, made: made() - m0 }; };
    const K = { warm0: step(() => dec("PowerShell", cmd, path.join(tmp, "r151-k0"))), warm1: step(() => dec("PowerShell", cmd, path.join(tmp, "r151-k1"))),
      again: step(() => dec("PowerShell", cmd, pk)),
      bashFirst: step(() => dec("Bash", "rm r151s/*/roadmap.json", pk)), psAfter: step(() => dec("PowerShell", "Remove-Item r151s/*/roadmap.json", pk)),
      long: [0, 1].map(() => step(() => E.shellPathFacts("r151l/" + "a".repeat(300), "bash"))) };
    // (the memo holds the readings above: MAX more texts fill it to its bound, and the last of them is past it)
    const MAX = E.SHELL_FACTS_MAX || 0, first = "r151m/0", past = "r151m/" + MAX;
    const over = step(() => { E.shellPathFacts(first, "bash"); for (let i = 1; i <= MAX; i++) E.shellPathFacts("r151m/" + i, "bash"); return E.SHELL_FACTS.size; });
    const firstAgain = step(() => E.shellPathFacts(first, "bash").text), pastAgain = [0, 1].map(() => step(() => E.shellPathFacts(past, "bash").text));
    E.SHELL_FACTS.clear();
    all("1.51: a path's facts are kept by shell and text — a second and third project's reading of one 400-path command asks the same facts and makes none again (the same answer); Bash's and PowerShell's readings of one text stay their own; a 300-character text is made each time; past SHELL_FACTS_MAX a new text is made each time and a kept one is still served, never past the bound; the reading keeps its two parameters (got " +
      js({ ...K, long: K.long.map((x) => x.made), over: { size: over.d, made: over.made, first: firstAgain.made, past: pastAgain.map((x) => x.made) }, MAX }) + ")", {
      "kept across projects": () => K.again.d === "deny" && K.warm0.d === "deny" && K.again.asked === K.warm0.asked && K.again.asked > 400 && K.warm0.made > 0 && K.again.made === 0,
      "by shell": () => K.bashFirst.d === "allow" && K.psAfter.d === "deny",
      "a long text is not kept": () => K.long.every((x) => x.made === 1),
      "bounded": () => MAX >= 4096 && over.d === MAX && over.made === MAX + 1 && firstAgain.made === 0 && firstAgain.d === first && pastAgain.every((x) => x.made === 1 && x.d === past),
      "its key is its parameters": () => typeof E.shellPathFactsOf === "function" && E.shellPathFactsOf.length === 2,
    });
  }
  // 1.51 SHELL — what the readings 1.51 added cost, as COUNTS of paths read (shellPathFacts.reads): a blank only cmd.exe and PowerShell split
  // words at is taken by the approval reading's lexer, in one pass — a long command holding one reads the paths the same command with a
  // space reads, no more; a quoted cmd.exe line with no words after its last quote is read once (the reads of the same line unquoted); one
  // with words after it is read again by its text alone, then the work the first reading left is kept — a deep folder's names before another
  // statement stay read, never too long; a listing's filter on many wildcard folders makes at most PRODUCED_PAIRS names a statement (past
  // them, any name in each folder): 300 names on 300 folders read fewer paths than 10 names on 10 folders read in full.
  {
    const E = require("./lib/engine/index.js");
    const P = "C:/Users/fixture-user/proj";
    const run = (command) => {
      E.shellPathFacts.reads = 0;
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "PowerShell", tool_input: { command: command + "; Get-Content .specs/roadmap.json" }, cwd: P }, "deny", { meta: {}, lang: "en", win: false, project: P });
      return { reads: E.shellPathFacts.reads, decision: d.decision, tooLong: (d.actions || []).some((a) => a.why === "too-long") };
    };
    const names = (n, p) => Array.from({ length: n }, (_, i) => p + i).join(" ");
    const blank = (x) => run("cmd /c \"cd src/" + "d/".repeat(5000) + " & del *.tmp" + x + names(150, "w") + "\"");
    const deep = (x) => run("cmd /c \"cd src/" + "d/".repeat(5000) + " & del /s *.tmp " + names(60, "w") + "\"" + x + "; cmd /c \"del /s " + names(60, "v") + "\"");
    const listing = (n) => run("gci " + names(n, "d").split(" ").map((x) => x + "/*").join(",") + " -Include " + names(n, "n").split(" ").map((x) => x + ".tmp").join(",") + " | ri");
    const got = { blank: [blank(String.fromCharCode(0xa0)), blank(" ")], quoted: [run("cmd /c \"robocopy stage .specs/alpha notes.md " + names(100, "w") + "\""), run("cmd /c robocopy stage .specs/alpha notes.md " + names(100, "w"))],
      deep: [deep(" x"), deep("")], pairs: [listing(300), listing(10)] };
    all("1.51 SHELL: the added readings cost what the parent's do — a Unicode blank read in one pass, a quoted cmd.exe line read once, its words after the quote read again with the first reading's work kept, a filter on many wildcard folders bounded (got " + js(got) + ")", {
      "a blank only the shell splits at: the reads of a space": () => got.blank[0].reads === got.blank[1].reads && got.blank[1].reads > 300 && got.blank.every((x) => !x.tooLong),
      "a quoted line, no words after: read once": () => got.quoted[0].reads === got.quoted[1].reads && got.quoted[1].reads > 100,
      "words after the quote: read again, the first reading's work kept": () => got.deep[0].decision === got.deep[1].decision && got.deep.every((x) => !x.tooLong) && got.deep[0].reads > got.deep[1].reads,
      "300 filter names on 300 wildcard folders: fewer paths than 10 on 10": () => got.pairs[0].reads < got.pairs[1].reads && got.pairs[1].reads >= 10,
    });
  }
  // 1.51 SHELL (review 1, R1-PS-02 / 03 / 04) — COUNTS of paths read, against the same command's own words: cmd.exe's command behind any
  // number of `@`s or if conditions is read once more, whole (R1-PS-02: once per `@`, a run of them took the hook to its deadline) — each
  // extra word costs what the parent reads of it, one path; a listing's -Filter read as Windows' file search makes at most two paths a
  // folder past PRODUCED_PAIRS folder × filter pairs (R1-PS-03: unbounded, 450 × 450 took a refusal to the deadline), any name there,
  // refused; an assignment with a blank before its value reads what its spaced spelling reads, beside its own reading, no more. Then a time
  // ratio for the one cost no path count shows: a run of lone `@`s against the same `@`s glued (measured on Windows: 7 times; one empty
  // word each, 60).
  {
    const E = require("./lib/engine/index.js");
    const P = "C:/Users/fixture-user/proj";
    const run = (command) => {
      E.shellPathFacts.reads = 0;
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "PowerShell", tool_input: { command: command + "; Get-Content .specs/roadmap.json" }, cwd: P }, "deny", { meta: {}, lang: "en", win: false, project: P });
      return { reads: E.shellPathFacts.reads, decision: d.decision, tooLong: (d.actions || []).some((a) => a.why === "too-long") };
    };
    const N = 60, names = Array.from({ length: 50 }, (_, i) => "a" + i).join(" ") + " notes.specs", lead = (x) => run("cmd /c \"" + x + "del /q " + names + "\"").reads;
    const at = { spaced: [lead("@ "), lead("@ ".repeat(N))], glued: [lead("@"), lead("@".repeat(N))], cond: [lead("@if 1==1 "), lead("@if 1==1 ".repeat(N))], exist: [lead("if exist x "), lead("if exist x ".repeat(N))] };
    const list = (n, f) => run("Get-ChildItem " + Array.from({ length: n }, (_, i) => "d" + i).join(" ") + " " + Array.from({ length: n }, (_, i) => f + " f" + i + ".tmp").join(" ") + " | Remove-Item");
    const filt = { over: [list(30, "-Filter"), list(30, "-Include")], under: [list(10, "-Filter"), list(10, "-Include")] };
    const st = (op) => run(Array.from({ length: 100 }, (_, i) => "$x" + op + "Get-Content a" + i + ".txt").join("; ")).reads;
    const asg = { spaced: st(" = "), half: st(" ="), glued: st("=") };
    const counts = {
      "spaced @s: one path a word, the command once more": at.spaced[1] - at.spaced[0] === N - 1 && at.spaced[0] > 51,
      "glued @s: the reads of one": at.glued[1] === at.glued[0] && at.glued[0] > 51,
      "if conditions: one path a word": at.cond[1] - at.cond[0] === 2 * (N - 1) && at.exist[1] - at.exist[0] === 3 * (N - 1),
      "a listing's -Filter past the bound: two paths a folder, refused": filt.over[0].reads - filt.over[1].reads <= 2 * 30 && filt.over[0].decision === "deny" && filt.over[1].decision === "allow",
      "…under it, each pair": filt.under[0].reads - filt.under[1].reads === 2 * 10 * 10 && filt.under[0].decision === "allow",
      "an assignment with a blank before its value: its own reading and its spaced spelling's": asg.half === asg.glued + asg.spaced && asg.glued >= 100,
    };
    all("1.51 SHELL (review 1, R1-PS-02 / 03 / 04): cmd.exe's command behind @s and if conditions read once more whole, a listing's -Filter bounded, an assignment's spaced spelling read once (got " + js({ at, filt, asg }) + ")", counts);
    // (the time, only where the counts hold: a reading that re-reads per `@` grows past any bound here)
    const time = (c) => Math.min(...[0, 1, 2].map(() => { const t = process.hrtime.bigint(); run(c); return Number(process.hrtime.bigint() - t) / 1e6; }));
    const ms = Object.values(counts).every(Boolean) ? [time("cmd /c \"" + "@ ".repeat(8000) + "del /q x.specs\""), time("cmd /c \"" + "@@".repeat(8000) + "del /q x.specs\"")] : [Infinity, 0];
    ok(ms[0] < 8 * ms[1] + 60, "1.51 SHELL (review 1, R1-PS-02): a run of 8,000 lone @s costs a few times the same @s glued (got " + js(ms.map(Math.round)) + " ms)");
  }
  // 1.53 (R3-PS-08) — a chain of PowerShell assignments, COUNTS of paths read at n, 2n and 4n links: each link costs the same, whatever its
  // spelling (before: every word after a link read again at each one — the square of the length —, and behind a type that stands apart or
  // several names the right side read twice a link: 4,544 paths for eight links, 66 now); a link that says what its right side says —
  // glued in one word, or subtracted — costs nothing. The command at the chain's end is found at each length, whatever its links are.
  {
    const E = require("./lib/engine/index.js");
    const P = "C:/Users/fixture-user/proj";
    const run = (link, n, end) => {
      E.shellPathFacts.reads = 0;
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "PowerShell", tool_input: { command: Array.from({ length: n }, (_, i) => link(i)).join("") + end }, cwd: P }, "deny", { meta: {}, lang: "en", win: false, project: P });
      return { reads: E.shellPathFacts.reads, decision: d.decision };
    };
    const each = { // (the link, the links of the shortest chain)
      "typed": [(i) => "[a]$x" + i + " = ", 10], "no type": [(i) => "$x" + i + " = ", 10], "a blank after it": [(i) => "[a]$x" + i + "= ", 10], "a blank before it": [(i) => "$x" + i + " =", 10],
      "a nested type": [(i) => "[a[b[c]]]$x" + i + " = ", 10], "an addition": [(i) => "[a]$x" + i + " += ", 10], "the type apart": [(i) => "[a] $x" + i + " = ", 2], "apart, glued": [(i) => "[a] $x" + i + "= ", 2],
      "two names": [(i) => "$x" + i + ",$y = ", 2], "a nested type apart": [(i) => "[a[b[c]]] $x" + i + " = ", 2],
    };
    const none = { "glued whole": [(i) => "[a]$x" + i + "=", 10], "glued, a nested type": [(i) => "[a[b[c]]]$x" + i + "=", 10], "subtracted": [(i) => "$x" + i + " -= ", 10] };
    const at = (f, n, end) => [1, 2, 4].map((k) => run(f, k * n, end));
    const got = {}, rows = {};
    for (const [k, [f, n]] of Object.entries(each)) {
      const r = at(f, n, "foo a .specs/notes.md").map((x) => x.reads), w = at(f, n, "Set-Content .specs/roadmap.json x");
      got[k] = r;
      rows[k + ": each link the same few paths, the write at its end refused"] = r[2] - r[1] === 2 * (r[1] - r[0]) && r[1] - r[0] <= 10 * n && r[1] > r[0] && w.every((x) => x.decision === "deny");
    }
    for (const [k, [f, n]] of Object.entries(none)) {
      const r = ["foo a .specs/notes.md", "/x/y a .specs/notes.md"].map((end) => at(f, n, end).map((x) => x.reads)), w = at(f, n, "/x/git.exe checkout HEAD~1 -- .specs/roadmap.json");
      got[k] = r;
      rows[k + ": a longer chain reads no path more, the restore at its end refused"] = r.every((x) => x[0] > 0 && x[1] === x[0] && x[2] === x[0]) && w.every((x) => x.decision === "deny");
    }
    all("1.53 (R3-PS-08): a chain of PowerShell assignments costs its length, each link a few paths whatever its spelling (got " + js(got) + ")", rows);
  }
  // …and what the walk of those readings may not change: 1.52's answer (the decision, its actions in their order) and how many files the edit
  // guard's reading finds, one command for each thing a reading must hold — its group, its list's next lines, its words past the first 32,
  // its marks, its variables, the names the command defines — and everyday twins.
  {
    const E = require("./lib/engine/index.js");
    const P = "C:/Users/fixture-user/proj";
    const pins = {
      "a cmdlet's own group": ["[a] $x = Set-Content -Path (Join-Path .specs roadmap.json) -Value x", "deny roadmap", 0],
      "a group behind a program's name": ["$env:ComSpec = @('.specs/roadmap.json', 'dist')", "ask specs-arg", 0],
      "a .NET call behind its operator": ["$y = [a] $x =[IO.File]::Delete('.specs/roadmap.json')", "deny roadmap specs-arg", 0],
      "a list on the next line": ["$x -=Remove-Item a,\n'.specs/roadmap.json'", "deny roadmap", 0],
      "a value that is a path": ["$env:ComSpec = $y = .specs/roadmap.json a", "ask specs-arg", 0],
      "an option behind its operator": ["[ a]$x =-Force .specs/roadmap.json", "ask specs-arg", 0],
      "a program past the first words": ["[a] $x = sudo " + "-n ".repeat(40) + "rm .specs/roadmap.json", "deny roadmap specs-arg", 0],
      "a path past the first words": ["[a] $x = git checkout HEAD -- " + "a ".repeat(40) + ".specs/roadmap.json", "deny roadmap specs-arg", 0],
      "types past the first words": ["$y = " + "[a] ".repeat(40) + "$x = Remove-Item .specs/roadmap.json", "deny roadmap specs-arg", 0],
      "names past the first words": ["$y = " + "$a , ".repeat(40) + "$b = Remove-Item .specs/roadmap.json", "deny roadmap specs-arg", 0],
      "a first word programAt steps over": ["[a] $x = $a=-x/rm .specs/roadmap.json", "deny roadmap specs-arg", 0],
      "a wrapper at a glued path's end": ["$g = 'echo'; git status; [a] $y = $a=/x/sudo $g checkout HEAD -- .specs/roadmap.json", "deny specs-arg roadmap specs", 0],
      "a nested type, the edit guard's too": ["$y = [a[b]]$x=/x/rm .specs/roadmap.json", "deny roadmap specs-arg", 1],
      "a bracket 1.50 split, the edit guard's too": ["[a[b]$x=Set-Content .specs/roadmap.json x", "deny roadmap specs-arg", 1],
      "a variable before the program": ["$g = 'echo'; git status; [a] $y = $x -= $g checkout HEAD -- .specs/roadmap.json", "deny specs-arg roadmap specs", 0],
      "git in a variable": ["$g = 'git checkout'; [a] $x = $g =$y HEAD -- .specs/roadmap.json", "deny specs-arg roadmap specs", 0],
      "git and its folder in a variable": ["$g = 'git -C'; [a] $y = $g =x -c a=b checkout HEAD -- .specs/roadmap.json", "deny specs-arg roadmap specs", 0],
      "a name the command defines": ["Set-Alias '$b=x' git; [a] $y = $a=$b=x checkout HEAD -- .specs/roadmap.json", "deny redefined specs-arg roadmap specs", 0], // (review 4: a Set-Alias in a text naming .specs asks as well — redefined)
      "a reader's name it defines": ["Set-Alias 'get-b]$b=x' git; [q] $y = [a/get-b]$b=x checkout HEAD -- .specs/roadmap.json", "ask redefined specs-arg", 0],
      "an operator it defines": ["function = { y @args }; [a] $y = $x = checkout HEAD -- .specs/roadmap.json", "deny redefined specs-arg roadmap specs", 0], // (review 5: a function's name no reading keeps a body for, `=`, asks as well — redefined)
      "a substitution in git's words": ["[a] $x = git checkout HEAD -- \"src$(Get-Content .specs/x.md)\"", "deny specs", 0],
      "a name cmd.exe writes": ["%x% = Remove-Item .specs/roadmap.json", "deny roadmap specs-arg", 1],
      "an everyday chain": ["$a = $b = 'x'; Get-Content .specs/roadmap.json", "allow", 0],
      "an everyday chain, typed": ["[string]$a = [string]$b = Get-Content src/x.txt; Get-Content .specs/roadmap.json", "allow", 0],
    };
    const got = {}, rows = {};
    for (const [k, [command, answer, files]] of Object.entries(pins)) {
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: "PowerShell", tool_input: { command }, cwd: P }, "deny", { meta: {}, lang: "en", win: false, project: P });
      const x = [[d.decision, ...(d.actions || []).map((a) => a.why || a.setting || a.kind)].join(" "), E.shellWriteTargets(command, "ps", false).length];
      rows[k] = x[0] === answer && x[1] === files;
      if (!rows[k]) got[k] = x;
    }
    all("1.53 (R3-PS-08): [pin] the readings of a PowerShell assignment answer as 1.52's did (otherwise: " + js(got) + ")", rows);
  }
  // 1.51 PRE — the second reading runs only where a child changed what the reading tracks: a child that changes nothing leaves the command
  // read once (a recursive delete's 300 names after cmd.exe's /c: 903 paths, and 301 more since 1.53, whose reading takes each text once), and a child shell or a subshell — one that moves
  // its own folder too — adds no path of the rest of the command read twice. COUNTS of paths read (shellPathFacts.reads), never a time.
  {
    const E = require("./lib/engine/index.js");
    const P = "C:/Users/fixture-user/proj", w = Array.from({ length: 300 }, (_, i) => "w" + i).join(" ");
    const reads = (tool, command) => {
      E.shellPathFacts.reads = 0;
      S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd: P }, "deny", { meta: {}, lang: "en", win: false, project: P });
      return E.shellPathFacts.reads;
    };
    const got = { cmd: reads("PowerShell", "cmd /c del /s *.tmp " + w), shell: reads("Bash", "bash -c 'ls " + w + "'; rm -f *.tmp"), sub: reads("Bash", "(ls " + w + "); rm -f *.tmp"),
      moved: reads("Bash", "bash -c 'cd src; ls " + w + "'; rm -f *.tmp") };
    ok(js(got) === js({ cmd: 1204, shell: 1, sub: 1, moved: 1 }), "1.51 PRE: a child that changes nothing is read once — four paths a name, for 300 names; a child's own folder adds no path read twice (got " + js(got) + ")");
  }

  // 1.48 WIN — the Windows file commands stay linear: 1,500 and 3,000 more words add the same COUNT of paths read (shellPathFacts.reads) —
  // one a file a copier names (and, since 1.53, one more for each of the first 256: what lands in a folder), from Git Bash as from PowerShell, whichever of its two operand readings names it (a switch between the
  // operands makes them differ); four a name a recursive delete takes (its own, the two in .specs/, and 1.53's reading of the state's files). And the folder such a delete runs
  // in, read again for each name, counts toward the work bound: a 10 K folder before 150 names is too long to read (refused, and the reason
  // says why), where a delete that is not recursive is read. (Review 1, R1-WINDOWS-01) The folder a copy lands in, read again for each name
  // it takes, counts toward it too: 300 wildcard names into a 10 K folder are too long — from Git Bash, PowerShell, cp alike —, 20 are read,
  // and 300 into a short one. Counts, never a time.
  {
    const E = require("./lib/engine/index.js");
    const P = "C:/Users/fixture-user/proj";
    const names = (n) => Array.from({ length: n }, (_, i) => "w" + i).join(" ");
    const run = (tool, command) => {
      E.shellPathFacts.reads = 0;
      const d = S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd: P }, "deny", { meta: {}, lang: "en", win: false, project: P });
      return { reads: E.shellPathFacts.reads, decision: d.decision, tooLong: (d.actions || []).some((a) => a.why === "too-long" && a.expanded === "total") };
    };
    const grown = (tool, make) => { const r = [0, 1500, 3000].map((n) => run(tool, make(names(n))).reads); return [r[1] - r[0], r[2] - r[1]]; };
    const got = {
      copier: grown("PowerShell", (w) => "robocopy stage .specs/alpha notes.md " + w),
      switched: grown("PowerShell", (w) => "robocopy stage .specs/alpha notes.md " + w + " /purge"),
      bash: grown("Bash", (w) => "robocopy stage .specs/alpha notes.md " + w),
      under: grown("PowerShell", (w) => "cmd /c del /s *.tmp " + w),
    };
    const long = (sw) => run("PowerShell", "cmd /c \"cd src/" + "d/".repeat(5000) + " & del *.tmp " + sw + names(150) + "\"");
    const into = (tool, head, n, deep = 5000) => run(tool, (tool === "Bash" ? "D=" : "$D = '") + "d/".repeat(deep) + (tool === "Bash" ? "" : "'") + "; " + head + " " + Array.from({ length: n }, (_, i) => "*" + i).join(" "));
    const work = { recursive: long("/s "), plain: long(""), bash: into("Bash", "robocopy -e a .specs/$D", 300), ps: into("PowerShell", "robocopy a .specs/$D", 300), cp: into("Bash", "cp -t .specs/$D", 300),
      few: into("Bash", "robocopy -e a .specs/$D", 20), short: into("Bash", "robocopy a .specs/$D", 300, 5) };
    all("1.48 WIN: a Windows copy and a recursive delete are read in one pass over their words, and the folder a recursive delete runs in or a copy lands in counts toward the work bound (got " + js({ got, work }) + ")", {
      "a copier's files: one path each, one more for each of the first": () => js(got.copier) === js([1755, 1500]),
      "…a switch between the operands: the same": () => js(got.switched) === js([1500, 1500]),
      "…from Git Bash: the same": () => js(got.bash) === js([1755, 1500]),
      "a recursive delete's names: four paths each": () => js(got.under) === js([6000, 6000]),
      "past the bound: too long, refused": () => work.recursive.decision === "deny" && work.recursive.tooLong,
      "a plain delete there: read": () => work.plain.decision === "allow" && !work.plain.tooLong,
      "a copy's names into a long folder: too long, refused": () => [work.bash, work.ps, work.cp].every((w) => w.decision === "deny" && w.tooLong && w.reads < (w === work.bash ? 600 : 300)),
      "…a few of them, or a short folder: read": () => [work.few, work.short].every((w) => !w.tooLong),
    });
  }
  // FX1 (review 1 R1G-4) — Bash's brace expansion past its bound (32 words): the search stops there — the calls grow with the groups
  // (20 → 40 → 60 groups add the same COUNT), where every group's alternatives were built first (2^n calls: 22 groups took 5 s) — and the
  // list says it was cut (.over: each reader then reads the word as uncertain), never silently. A count, never a time.
  {
    const E = require("./lib/engine/index.js");
    const run = (n) => { E.braceExpand.reads = 0; const r = E.braceExpand("{a,b}".repeat(n)); return { calls: E.braceExpand.reads, words: r.length, over: !!r.over }; };
    const b0 = run(20), b1 = run(40), b2 = run(60), small = E.braceExpand("{a,b}{c,d}");
    all("FX1 R1G-4: Bash's brace expansion stops at its bound — 20, 40 and 60 groups cost the same count more each (got " + js({ b0, b1, b2, small: [small.length, !!small.over] }) + ")", {
      linear: () => b0.calls > 20 && b2.calls - b1.calls === b1.calls - b0.calls && b2.calls < 4 * 60,
      over: () => [b0, b1, b2].every((b) => b.words === 32 && b.over),
      small: () => small.length === 4 && !small.over,
    });
  }

  // 1.45 the autopilot — what a session WITHOUT a grant pays, as counts (a fresh process, a preload): on every prompt, every Stop and
  // every AskUserQuestion, the grant's path is touched by exactly ONE lstat and nothing else (1.47: and a prompt unlinks the session's
  // end notice, exactly once — nothing else touches it), and no mcp/lib module loads for it — the
  // prompt and the question none at all, the Stop exactly the modules it loaded before (probe.js: its own pre-check). And the
  // AskUserQuestion process reads at most 4 MB: past that even an away grant of this turn refuses nothing.
  {
    const p = project("ap-cost");
    try { fs.unlinkSync(path.join(p, ".specs", ".execution", "roadmap-stale")); } catch { /* none */ } // the refresh would load the engine
    const pre = path.join(tmp, "ap-cost-pre.js"), out = path.join(tmp, "ap-cost-pre.out");
    fs.writeFileSync(pre, [
      "const fs = require('fs'), path = require('path');",
      "const write = fs.writeFileSync.bind(fs), seen = { lstat: 0, other: [], notice: [] };",
      "for (const m of ['lstatSync', 'statSync', 'readFileSync', 'openSync', 'existsSync', 'accessSync', 'writeFileSync', 'renameSync', 'unlinkSync', 'readdirSync', 'mkdirSync', 'rmSync']) {",
      "  const real = fs[m];",
      "  fs[m] = function (f) { const b = typeof f === 'string' ? path.basename(f) : ''; if (b.startsWith('dev-spec-autopilot-end-')) seen.notice.push(m); else if (b.startsWith('dev-spec-autopilot-')) { if (m === 'lstatSync') seen.lstat++; else seen.other.push(m); } return real.apply(this, arguments); };",
      "}",
      "process.on('exit', () => { const ks = Object.keys(require.cache).map((k) => k.split(path.sep).join('/'));",
      "  write(" + js(out) + ", JSON.stringify({ ...seen, lib: ks.filter((k) => k.includes('/mcp/lib/')).map((k) => k.slice(k.indexOf('/mcp/lib/') + 1)).sort() })); });",
      "",
    ].join("\n"));
    const run = (name, input) => {
      try { fs.unlinkSync(out); } catch { /* none */ }
      const r = hook(name, input, { CLAUDE_PROJECT_DIR: p }, ["-r", pre], p);
      let seen = null;
      try { seen = JSON.parse(fs.readFileSync(out, "utf8")); } catch { /* the process never reached its exit */ }
      return { status: r.status, stdout: r.stdout, seen, spawnFailure: r.spawnFailure };
    };
    const sid = "ap-cost-" + process.pid, pid = "ap-cost-prompt";
    const grantFile = require(path.join(HOOKS, "hook-utils.js")).sessionFlagFile("autopilot", sid);
    try { fs.rmSync(grantFile, { force: true }); } catch { /* none */ }
    const base = { session_id: sid, cwd: p, prompt_id: pid, transcript_path: path.join(tmp, "ap-cost-t.jsonl") };
    const askPl = (extra) => ({ ...base, hook_event_name: "PreToolUse", tool_name: "AskUserQuestion", tool_input: { questions: [{ question: "ISO or locale?" }] }, ...(extra || {}) });
    const R = {
      prompt: run("prompt-hook", { ...base, hook_event_name: "UserPromptSubmit", prompt: "go on with task 3" }),
      stop: run("stop-hook", { ...base, hook_event_name: "Stop", stop_hook_active: false, last_assistant_message: "Shall I continue?", background_tasks: [] }),
      ask: run("autopilot-hook", askPl()),
    };
    // an away grant of this turn, hand-written: a small question is refused (the bound's control), one past 4 MB is not
    fs.writeFileSync(grantFile, js({ v: 1, project: p, feature: "pay", away: true, tasks: [1], prompt: pid, bg: [], best: 0, stops: 0, last: null, lang: "en", at: "2026-12-02T00:00:00.000Z" }));
    R.small = run("autopilot-hook", askPl());
    R.big = run("autopilot-hook", js(askPl({ tool_input: { questions: [{ question: "x".repeat(4 * 1024 * 1024 + 16) }] } })));
    try { fs.rmSync(grantFile, { force: true }); } catch { /* gone */ }
    const quiet = (r) => r.status === 0 && r.stdout === "" && !!r.seen;
    all("1.45 autopilot: without a grant the prompt, the Stop and the AskUserQuestion processes touch the grant's path with exactly ONE lstat and nothing else (1.47: the prompt unlinks the end notice, once; the Stop and the question never touch it), and load no mcp/lib module for it (the prompt and the question none, the Stop only probe.js — its own pre-check); past 4 MB the question is never refused, even under an away grant of this turn (got " +
      js({ R: Object.fromEntries(Object.entries(R).map(([k, r]) => [k, [r.status, r.stdout.slice(0, 80), r.seen, r.spawnFailure]])) }) + ")", {
      "silent": () => ["prompt", "stop", "ask"].every((k) => quiet(R[k])),
      "one lstat each, nothing else": () => ["prompt", "stop", "ask"].every((k) => R[k].seen.lstat === 1 && R[k].seen.other.length === 0),
      "the end notice: one unlink on a prompt, nothing on a Stop or a question": () => JSON.stringify(R.prompt.seen.notice) === JSON.stringify(["unlinkSync"]) && R.stop.seen.notice.length === 0 && R.ask.seen.notice.length === 0,
      "the prompt, the question: 0 mcp/lib modules": () => R.prompt.seen.lib.length === 0 && R.ask.seen.lib.length === 0,
      "the Stop: probe.js only": () => js(R.stop.seen.lib) === js(["mcp/lib/probe.js"]),
      "the control: a small question is refused": () => R.small.status === 0 && /"permissionDecision":"deny"/.test(R.small.stdout),
      "past 4 MB: silent": () => quiet(R.big) && R.big.seen.lstat === 0,
    });
  }

  // 1.47 (D0) a scheduled prompt never grants — what it costs, as COUNTS (a fresh process, a preload bucketing every fs call on the grant's
  // path and on the schedule record's): a Stop as Claude Code sends it now (session_crons: []) adds ONE unlink of the record and nothing
  // else, one listing a task ONE exclusive open, one without the key (an older Claude Code) nothing; a prompt with no grant line never
  // reads the record, a grant line ONE lstat; the Stop still loads only probe.js. The fence: a plain schedule — and one naming a
  // `C:\\users` path, whose JSON holds `\\u` with its backslash escaped — parses nothing and loads neither autopilot-hook.js nor any
  // mcp/lib module; a mention of --autopilot parses and loads autopilot-hook.js, no mcp/lib module.
  {
    const p = project("sched-cost");
    try { fs.unlinkSync(path.join(p, ".specs", ".execution", "roadmap-stale")); } catch { /* none */ } // the refresh would load the engine
    const pre = path.join(tmp, "sched-cost-pre.js"), out = path.join(tmp, "sched-cost-pre.out");
    fs.writeFileSync(pre, [
      "const fs = require('fs'), path = require('path');",
      "const write = fs.writeFileSync.bind(fs), seen = { grant: {}, sched: {} };",
      "for (const m of ['lstatSync', 'statSync', 'readFileSync', 'openSync', 'existsSync', 'accessSync', 'writeFileSync', 'renameSync', 'unlinkSync', 'readdirSync', 'mkdirSync', 'rmSync', 'symlinkSync', 'linkSync', 'copyFileSync']) {",
      "  const real = fs[m];",
      "  fs[m] = function (f) { const b = typeof f === 'string' ? path.basename(f) : '';",
      "    const k = b.startsWith('dev-spec-autopilot-sched-') ? 'sched' : b.startsWith('dev-spec-autopilot-') ? 'grant' : null;",
      "    if (k) seen[k][m] = (seen[k][m] || 0) + 1; return real.apply(this, arguments); };",
      "}",
      "process.on('exit', () => { const ks = Object.keys(require.cache).map((k) => k.split(path.sep).join('/'));",
      "  write(" + js(out) + ", JSON.stringify({ ...seen, lib: ks.filter((k) => k.includes('/mcp/lib/')).map((k) => k.slice(k.indexOf('/mcp/lib/') + 1)).sort(),",
      "    hooks: ks.filter((k) => /\\/hooks\\/[\\w-]+\\.js$/.test(k)).map((k) => k.split('/').pop()).sort() })); });",
      "",
    ].join("\n"));
    const run = (name, input) => {
      try { fs.unlinkSync(out); } catch { /* none */ }
      const r = hook(name, input, { CLAUDE_PROJECT_DIR: p }, ["-r", pre], p);
      let seen = null;
      try { seen = JSON.parse(fs.readFileSync(out, "utf8")); } catch { /* the process never reached its exit */ }
      return { status: r.status, stdout: r.stdout, seen, spawnFailure: r.spawnFailure };
    };
    const HU = require(path.join(HOOKS, "hook-utils.js"));
    const sid = "sched-cost-" + process.pid;
    const files = [HU.sessionFlagFile("autopilot", sid), HU.sessionFlagFile("autopilot-sched", sid)];
    const clean = () => { for (const f of files) { try { fs.rmSync(f, { force: true }); } catch { /* gone */ } } };
    clean();
    const base = { session_id: sid, cwd: p, prompt_id: "sched-cost-prompt", transcript_path: path.join(tmp, "sched-cost-t.jsonl") };
    const stopPl = (crons) => ({ ...base, hook_event_name: "Stop", stop_hook_active: false, last_assistant_message: "Shall I continue?", background_tasks: [], ...(crons === undefined ? {} : { session_crons: crons }) });
    const pre1 = (prompt) => ({ ...base, hook_event_name: "PreToolUse", tool_name: "CronCreate", tool_input: { cron: "19 13 5 12 *", prompt, recurring: false }, tool_use_id: "toolu_01schedcost" });
    const R = {};
    try {
      R.stopEmpty = run("stop-hook", stopPl([]));
      R.stopOne = run("stop-hook", stopPl([{ id: "a3ec03d7", schedule: "19 13 5 12 *", recurring: false, prompt: "check the build" }]));
      R.stopAbsent = run("stop-hook", stopPl(undefined));
      R.prompt = run("prompt-hook", { ...base, hook_event_name: "UserPromptSubmit", prompt: "go on with task 3" });
      R.grantLine = run("prompt-hook", { ...base, hook_event_name: "UserPromptSubmit", prompt_id: "sched-cost-2", prompt: "/executeTask pay --autopilot" });
    } finally { clean(); }
    R.fencePlain = run("schedule-hook", pre1("check the build and report"));
    R.fencePath = run("schedule-hook", pre1("read C:\\users\\demo\\notes.md and report"));
    R.fenceMention = run("schedule-hook", pre1("explain what /executeTask pay --autopilot does"));
    const only = (o, want) => js(o) === js(want);
    const shown = Object.fromEntries(Object.entries(R).map(([k, r]) => [k, [r.status, r.stdout.slice(0, 80), r.seen, r.spawnFailure]]));
    all("1.47 (D0): a scheduled prompt never grants, as counts — a Stop with session_crons [] adds ONE unlink of the record, one listing a task ONE open, one without the key nothing, each beside the grant's ONE lstat and loading probe.js alone; a prompt with no grant line never reads the record, a grant line ONE lstat (and is refused); the fence on a plain schedule and on a `C:\\\\users` path loads neither autopilot-hook.js nor any mcp/lib module, on a mention of --autopilot autopilot-hook.js only (got " +
      js(shown).slice(0, 2000) + ")", {
      "every run reached its exit": () => Object.values(R).every((r) => r.status === 0 && !!r.seen),
      "Stop []: one unlink": () => only(R.stopEmpty.seen.sched, { unlinkSync: 1 }) && only(R.stopEmpty.seen.grant, { lstatSync: 1 }) && R.stopEmpty.stdout === "",
      "Stop [task]: one open": () => only(R.stopOne.seen.sched, { openSync: 1 }) && only(R.stopOne.seen.grant, { lstatSync: 1 }) && R.stopOne.stdout === "",
      "Stop, no key: untouched": () => only(R.stopAbsent.seen.sched, {}) && only(R.stopAbsent.seen.grant, { lstatSync: 1 }),
      "the Stop: probe.js only": () => ["stopEmpty", "stopOne", "stopAbsent"].every((k) => js(R[k].seen.lib) === js(["mcp/lib/probe.js"])),
      "no grant line: the record unread": () => only(R.prompt.seen.sched, {}) && R.prompt.stdout === "",
      "a grant line: one lstat, refused, no grant written": () => only(R.grantLine.seen.sched, { lstatSync: 1 }) && /NOT on/.test(R.grantLine.stdout) &&
        !["writeFileSync", "renameSync", "openSync"].some((m) => R.grantLine.seen.grant[m]),
      "the fence, plain and a \\\\u path: nothing parsed": () => ["fencePlain", "fencePath"].every((k) => R[k].stdout === "" && R[k].seen.lib.length === 0 && !R[k].seen.hooks.includes("autopilot-hook.js") && R[k].seen.hooks.includes("schedule-hook.js")),
      "the fence, a mention: autopilot-hook.js, no mcp/lib": () => R.fenceMention.stdout === "" && R.fenceMention.seen.lib.length === 0 && R.fenceMention.seen.hooks.includes("autopilot-hook.js"),
    });
  }

  // 1.46 AUTO (B1-5) — the approval hook's raise, as COUNTS (a fresh process, a preload in its main thread and in its worker): the grant's
  // path is read only while some candidate project is at ask — ONE lstat without a grant, nothing else — and never at off, at deny alone,
  // or for a call the pre-check drops (no worker at all). The control: an away grant of this session at ask → deny.
  {
    const mk = (name, guard) => { const p = project(name); if (guard) S.initProject(p, ["core"], "en", { approvalGuard: guard }); try { fs.unlinkSync(path.join(p, ".specs", ".execution", "roadmap-stale")); } catch { /* none */ } return p; };
    const P = { ask: mk("b15-ask", "ask"), off: mk("b15-off"), deny: mk("b15-deny", "deny") };
    const pre = path.join(tmp, "b15-pre.js"), out = path.join(tmp, "b15-main.out"), wout = path.join(tmp, "b15-worker.out");
    fs.writeFileSync(pre, [
      "const wt = require('worker_threads'), fs = require('fs'), path = require('path');",
      "const write = fs.writeFileSync.bind(fs), seen = { lstat: 0, other: [] };",
      "for (const m of ['lstatSync', 'statSync', 'readFileSync', 'openSync', 'existsSync', 'accessSync', 'writeFileSync', 'renameSync', 'unlinkSync', 'readdirSync', 'mkdirSync', 'rmSync', 'realpathSync']) {",
      "  const real = fs[m];",
      "  fs[m] = function (f) { if (typeof f === 'string' && path.basename(f).startsWith('dev-spec-autopilot-')) { if (m === 'lstatSync') seen.lstat++; else seen.other.push(m); } return real.apply(this, arguments); };",
      "  if (typeof real.native === 'function') fs[m].native = real.native;",
      "}",
      "if (wt.isMainThread) {",
      "  let n = 0; const W = wt.Worker;",
      "  wt.Worker = class extends W { constructor(...a) { n++; super(...a); } };",
      "  process.on('exit', () => write(" + js(out) + ", JSON.stringify({ ...seen, workers: n })));",
      "} else if (wt.parentPort) {",
      "  const pp = wt.parentPort, post = pp.postMessage.bind(pp);",
      "  pp.postMessage = (m) => { if (m && 'out' in m) write(" + js(wout) + ", JSON.stringify(seen)); return post(m); };",
      "}",
      "",
    ].join("\n"));
    const sid = "b15-" + process.pid;
    const grantFile = require(path.join(HOOKS, "hook-utils.js")).sessionFlagFile("autopilot", sid);
    try { fs.rmSync(grantFile, { force: true }); } catch { /* none */ }
    const CLI = path.join(__dirname, "..", "cli", "dev-spec.js").split(path.sep).join("/");
    const run = (p, command) => {
      for (const f of [out, wout]) try { fs.unlinkSync(f); } catch { /* none */ }
      const r = hook("approval-hook", { session_id: sid, hook_event_name: "PreToolUse", cwd: p, prompt_id: "b15-prompt", tool_name: "Bash", tool_input: { command } }, { CLAUDE_PROJECT_DIR: p }, ["-r", pre], p);
      const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
      let d = "silent";
      try { d = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "silent"; } catch { d = "unparsed"; }
      const m = read(out), w = read(wout);
      // the grant path's calls in both threads — the worker's only when it started
      const calls = m ? { lstat: m.lstat + (w ? w.lstat : 0), other: [...m.other, ...(w ? w.other : [])] } : null;
      return { d, calls, workers: m ? m.workers : null, spawnFailure: r.spawnFailure };
    };
    const APPROVE = `node "${CLI}" approve billing tasks`;
    const R = {
      ask: run(P.ask, APPROVE),
      askRead: run(P.ask, "cat .specs/roadmap.json"),
      off: run(P.off, APPROVE),
      deny: run(P.deny, APPROVE),
      dropped: run(P.ask, "npm test"),
    };
    fs.writeFileSync(grantFile, js({ v: 1, project: P.ask, feature: "billing", away: true, tasks: [1], prompt: "b15-prompt", bg: [], best: 0, stops: 0, last: null, lang: "en", at: "2026-12-04T00:00:00.000Z" }));
    R.away = run(P.ask, APPROVE);
    try { fs.rmSync(grantFile, { force: true }); } catch { /* gone */ }
    const none = (r) => !!r.calls && r.calls.lstat === 0 && r.calls.other.length === 0;
    all("1.46 AUTO (B1-5): the approval hook reads the away grant's path only while a candidate project is at ask — ONE lstat and nothing else without a grant (an approval asks, a .specs read is silent); at off, at deny alone and for a call the pre-check drops (no worker): none; the control, an away grant of this session at ask: deny (got " +
      js(Object.fromEntries(Object.entries(R).map(([k, r]) => [k, [r.d, r.calls, r.workers, r.spawnFailure]]))) + ")", {
      "at ask, no grant: one lstat, nothing else": () => R.ask.d === "ask" && !!R.ask.calls && R.ask.calls.lstat === 1 && R.ask.calls.other.length === 0 &&
        R.askRead.d === "silent" && !!R.askRead.calls && R.askRead.calls.lstat === 1 && R.askRead.calls.other.length === 0,
      "at off, at deny: none": () => R.off.d === "silent" && none(R.off) && R.deny.d === "deny" && none(R.deny),
      "a dropped call: no worker, none": () => R.dropped.d === "silent" && R.dropped.workers === 0 && none(R.dropped),
      "the control: an away grant → deny": () => R.away.d === "deny" && R.away.calls && R.away.calls.lstat >= 1,
    });
  }

  // 1.45 RO — the read-only review's costs, as COUNTS (lesson 6: never a time). A real process with a preload that logs every
  // spawnSync("git") argv and counts require.cache's mcp/lib modules at exit: a reviewer's SubagentStart and SubagentStop spawn
  // exactly 2 git processes each — `rev-parse` with its four --git-path, `status --porcelain=v2 -z -uall --branch --no-ahead-behind`
  // (the argv pinned: --no-ahead-behind is a cost no fixture times) —; another agent, or a reviewer outside a dev-spec project,
  // spawns none; PostToolUse(Agent) of any subagent with no record spawns none and loads no mcp/lib module (every Agent call of every
  // project pays it). In-process (fsCalls under the record folder): the prompt's read-only branch and PostToolUse's pre-filter
  // each make ONE stat there, nothing else.
  {
    const RO = require(path.join(HOOKS, "readonly-hook.js"));
    const ostmp = path.join(tmp, "ro-cost-ostmp"), home = path.join(tmp, "ro-cost-home");
    fs.mkdirSync(ostmp, { recursive: true }); fs.mkdirSync(home, { recursive: true });
    const cfg = path.join(home, "none.gitconfig"); fs.writeFileSync(cfg, "");
    const env = (() => {
      const e = {};
      for (const [k, v] of Object.entries(process.env)) if (!/^GIT_/i.test(k)) e[k] = v;
      return { ...e, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "", GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: "1", HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home,
        TEMP: ostmp, TMP: ostmp, TMPDIR: ostmp, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "dev@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "dev@example.com" };
    })();
    const git = (cwd, ...a) => spawnSync("git", a, { cwd, encoding: "utf8", env });
    if (git(tmp, "--version").status !== 0) skip("1.45 RO: the read-only review's counts", "git can't run here");
    else {
      const repo = path.join(tmp, "ro-cost-repo"), plain = path.join(tmp, "ro-cost-plain");
      fs.mkdirSync(repo, { recursive: true }); fs.mkdirSync(plain, { recursive: true });
      git(repo, "init", "-q"); S.initProject(repo, ["core"], "en"); fs.writeFileSync(path.join(repo, "a.js"), "a\n"); git(repo, "add", "-A"); git(repo, "commit", "-qm", "i");
      git(plain, "init", "-q");
      const pre = path.join(tmp, "ro-cost-pre.js"), out = path.join(tmp, "ro-cost-pre.out");
      fs.writeFileSync(pre, [
        "const cp = require('child_process'), fs = require('fs'), path = require('path'); const real = cp.spawnSync, gits = [];",
        "cp.spawnSync = function (cmd, args, o) { if (cmd === 'git') gits.push(args); return real.apply(this, arguments); };",
        "process.on('exit', () => { const ks = Object.keys(require.cache).map((k) => k.split(path.sep).join('/'));",
        "  fs.writeFileSync(" + js(out) + ", JSON.stringify({ gits, lib: ks.filter((k) => k.includes('/mcp/lib/')).length })); });",
        "",
      ].join("\n"));
      const run = (pl, cwd) => {
        try { fs.unlinkSync(out); } catch { /* none */ }
        const r = spawnSync(process.execPath, ["-r", pre, path.join(HOOKS, "readonly-hook.js")], { input: js(pl), encoding: "utf8", env, cwd: cwd || tmp, timeout: 20000 });
        let seen = null;
        try { seen = JSON.parse(fs.readFileSync(out, "utf8")); } catch { /* never reached its exit */ }
        return { status: r.status, stdout: String(r.stdout || ""), seen, failure: r.error ? String(r.error.code || r.error.message) : null };
      };
      const ev = (e, id, type, cwd, extra) => ({ session_id: "ro-cost", hook_event_name: e, cwd, agent_id: id, agent_type: type, ...(extra || {}) });
      const st = run(ev("SubagentStart", "c1", "spec-verifier", repo), repo);
      const sp = run(ev("SubagentStop", "c1", "spec-verifier", repo, { stop_hook_active: false }), repo);
      const other = run(ev("SubagentStart", "c2", "general-purpose", repo), repo);
      const outside = run(ev("SubagentStart", "c3", "dev-spec-driven:spec-reviewer", plain), plain);
      const post = run({ session_id: "ro-cost", hook_event_name: "PostToolUse", cwd: repo, tool_name: "Agent", tool_input: { subagent_type: "general-purpose" },
        tool_response: { status: "completed", agentId: "c9", agentType: "general-purpose" } }, repo);
      const argv = (r) => (r.seen ? r.seen.gits.map((a) => a.join(" ")) : null);
      // (written out, never read from the hook: a mutated constant must fail here)
      const WANT = ["rev-parse --show-toplevel --git-path config --git-path config.worktree --git-path info --git-path hooks", "status --porcelain=v2 -z -uall --branch --no-ahead-behind"];
      // in-process: the record folder's fs calls of the two fast paths (a session with no folder, an agent with no record)
      const base = path.join(ostmp, process.platform === "win32" ? "dev-spec-readonly" : "dev-spec-readonly-" + process.getuid()); // one per user on POSIX
      const restore = { ...process.env };
      let upsCalls, postCalls, upsOut, postOut;
      try {
        Object.assign(process.env, { TEMP: ostmp, TMP: ostmp, TMPDIR: ostmp });
        upsCalls = fsCalls(base, () => { upsOut = RO.onPrompt({ session_id: "ro-cost-none", hook_event_name: "UserPromptSubmit", prompt: "go on" }); });
        postCalls = fsCalls(base, () => { postOut = RO.decide(js({ session_id: "ro-cost", hook_event_name: "PostToolUse", tool_name: "Agent", tool_response: { status: "completed", agentId: "nobody" } })); });
      } finally { for (const k of ["TEMP", "TMP", "TMPDIR"]) { if (restore[k] === undefined) delete process.env[k]; else process.env[k] = restore[k]; } }
      all("1.45 RO (R19 / RS12): the read-only review's counts — a reviewer's start and stop spawn exactly 2 git processes each, with the pinned argv (rev-parse + its four --git-path; status --porcelain=v2 -z -uall --branch --no-ahead-behind); another agent or outside a dev-spec project: 0; PostToolUse(Agent) of any subagent with no record: 0 git, 0 mcp/lib modules; the prompt's branch and PostToolUse's pre-filter: one stat in the record folder each, nothing else (got " +
        js({ start: argv(st), stop: argv(sp), stopOut: sp.stdout.slice(0, 40), other: argv(other), outside: argv(outside), post: post.seen, upsCalls, postCalls, upsOut, postOut, fail: [st, sp, other, outside, post].map((r) => r.failure) }) + ")", {
        "start: 2 git, the argv": () => js(argv(st)) === js(WANT) && st.status === 0 && st.stdout === "",
        "stop: 2 git, the argv, clean": () => js(argv(sp)) === js(WANT) && sp.status === 0 && sp.stdout === "",
        "another agent: 0": () => js(argv(other)) === "[]",
        "outside a dev-spec project: 0": () => js(argv(outside)) === "[]",
        "PostToolUse: 0 git, 0 mcp/lib modules": () => !!post.seen && post.seen.gits.length === 0 && post.seen.lib === 0 && post.stdout === "",
        "the hook's own constants are the argv": () => js([RO.REVPARSE.join(" "), RO.STATUS.join(" ")]) === js(WANT),
        "the prompt's branch: one stat": () => upsOut === null && js(upsCalls) === js({ statSync: 1 }),
        "PostToolUse's pre-filter: one stat": () => postOut === null && js(postCalls) === js({ statSync: 1 }),
      });
    }
  }

  // 1.46 X-1 — the approval hook now runs on every MCP call of a server other than dev-spec's own (INTEGRATION §2.3): what such a call
  // costs, pinned as COUNTS (never a time). A preload counts the workers the main thread starts and, in the main thread and the worker,
  // the mcp/lib modules loaded: a call naming nothing guarded — 0 workers, probe.js alone; a tool without a file verb naming a path under
  // .specs/ that is no guarded file (an e2e screenshot) — one worker, and no engine module in it (decide's early exit); the control, the
  // same tool on roadmap.json — the engine, and deny.
  {
    const p = path.join(tmp, "x1-cost");
    S.initProject(p, ["core"], "en", { approvalGuard: "deny" });
    S.createFeature(p, "alpha", ["core"]);
    const pre = path.join(tmp, "x1-cost-pre.js"), out = path.join(tmp, "x1-cost-main.out"), wout = path.join(tmp, "x1-cost-worker.out");
    fs.writeFileSync(pre, [
      "const wt = require('worker_threads'), fs = require('fs'), path = require('path');",
      "const lib = () => Object.keys(require.cache).map((k) => k.split(path.sep).join('/')).filter((k) => k.includes('/mcp/lib/')).map((k) => k.slice(k.indexOf('/mcp/lib/') + 1)).sort();",
      "if (wt.isMainThread) {",
      "  let n = 0; const W = wt.Worker;",
      "  wt.Worker = class extends W { constructor(...a) { n++; super(...a); } };",
      "  process.on('exit', () => fs.writeFileSync(" + js(out) + ", JSON.stringify({ workers: n, lib: lib() })));",
      "} else if (wt.parentPort) {",
      "  const pp = wt.parentPort, post = pp.postMessage.bind(pp);",
      "  pp.postMessage = (m) => { if (m && 'out' in m) fs.writeFileSync(" + js(wout) + ", JSON.stringify({ lib: lib() })); return post(m); };",
      "}",
      "",
    ].join("\n"));
    const run = (tool, ti) => {
      for (const f of [out, wout]) try { fs.unlinkSync(f); } catch { /* none */ }
      const r = hook("approval-hook", { session_id: "x1-cost", hook_event_name: "PreToolUse", cwd: p, tool_name: tool, tool_input: ti }, { CLAUDE_PROJECT_DIR: p }, ["-r", pre], p);
      const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
      let d = "silent";
      try { d = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "silent"; } catch { d = "unparsed"; }
      return { d, main: read(out), worker: read(wout), spawnFailure: r.spawnFailure };
    };
    const SHOT = "mcp__playwright__browser_take_screenshot";
    const R = {
      none: run("mcp__linear__get_issue", { id: "X-1", fields: ["title", "state"] }),
      e2e: run(SHOT, { type: "png", filename: ".specs/alpha/.execution/e2e/US-1.AC-1.png" }),
      rm: run(SHOT, { type: "png", filename: ".specs/roadmap.json" }),
      // a dev-spec server registered by hand, its tool's name holding a file verb (append), a string of its input a path under .specs/
      // that is no guarded file: a dev-spec tool is never a file tool (probe.js isMcpFileTool) — the same early exit, no engine
      own: run("mcp__spec-driven__spec_append_tasks", { name: "alpha", tasks: ".specs/alpha/notes.md" }),
      // (FX1-X1) a file: URL naming nothing guarded, by either reader: the pre-check decodes it on the main thread — no worker
      uri: run("mcp__x__fetch_to", { url: "file:///" + (process.platform === "win32" ? "C:/" : "") + "srv/notes/report%20q3.txt?v=2#top" }),
    };
    const engineIn = (w) => !!w && w.lib.some((k) => k === "mcp/lib/spec.js" || k.startsWith("mcp/lib/engine/") || k === "mcp/lib/i18n.js");
    all("1.46 X-1: an MCP call of another server costs counts, not times — naming nothing guarded: silent, 0 workers, only mcp/lib/probe.js loaded; a screenshot into .specs/<F>/.execution/e2e/ (no file verb, no guarded file): silent, 1 worker, no engine module (the early exit) — a hand-registered dev-spec tool named with a file verb too; the same tool on roadmap.json: the engine, deny (got " +
      js(Object.fromEntries(Object.entries(R).map(([k, r]) => [k, [r.d, r.main, r.worker && r.worker.lib.length, r.spawnFailure]]))) + ")", {
      "nothing guarded: silent, 0 workers, probe.js alone": () => R.none.d === "silent" && R.none.main && R.none.main.workers === 0 && js(R.none.main.lib) === js(["mcp/lib/probe.js"]),
      "an e2e screenshot: silent, 1 worker, no engine module": () => R.e2e.d === "silent" && R.e2e.main && R.e2e.main.workers === 1 && !!R.e2e.worker && !engineIn(R.e2e.worker),
      "the control on roadmap.json: deny through the engine": () => R.rm.d === "deny" && R.rm.main && R.rm.main.workers === 1 && engineIn(R.rm.worker),
      "a hand-registered dev-spec tool named with a file verb, naming a spec document: silent, 1 worker, no engine module": () =>
        R.own.d === "silent" && R.own.main && R.own.main.workers === 1 && !!R.own.worker && !engineIn(R.own.worker),
      "(FX1-X1) a file: URL naming nothing guarded: silent, 0 workers, probe.js alone": () => R.uri.d === "silent" && R.uri.main && R.uri.main.workers === 0 && js(R.uri.main.lib) === js(["mcp/lib/probe.js"]),
    });
  }

  // FX1-X1 — the main thread never parses a URL (a fail-OPEN cost: its deadline's timer can't fire while it is busy, and Claude Code's
  // 10 s timeout lets the call through): the pre-check reads a file: URL's names on the JSON text (approval-hook.js fileUrlText — linear,
  // no throw). 2,000 strings `file:a<i>` (Node's reader throws on each on win32: 1,000,000 cost ~12 s) — url.fileURLToPath called 0
  // times, silent; a %-encoded roadmap URL, and one with a tab and a line break inside its names, still go on to the worker. A count.
  {
    const AH = require(path.join(HOOKS, "approval-hook.js"));
    const U = require("url"), orig = U.fileURLToPath;
    let parses = 0;
    const got = {};
    U.fileURLToPath = function (...a) { parses++; return orig.apply(this, a); };
    try {
      const mk = (ti) => js({ hook_event_name: "PreToolUse", cwd: tmp, tool_name: "mcp__x__job", tool_input: ti });
      got.quiet = AH.needsDecision(mk({ v: Array.from({ length: 2000 }, (_, i) => "file:a" + i) }));
      got.enc = AH.needsDecision(mk({ u: "file:///C:/p/.spec%73/roadmap%2Ejson" }));
      got.tnr = AH.needsDecision(mk({ u: "file:///C:/p/.spe\tcs/roadmap.js\non" }));
    } finally { U.fileURLToPath = orig; }
    ok(got.quiet === false && got.enc === true && got.tnr === true && parses === 0,
      "1.46 X-1 (FX1-X1): the approval hook's main thread parses no URL — 2,000 file: strings naming nothing guarded: silent with url.fileURLToPath called 0 times; a %-encoded roadmap URL and one with a tab and a line break inside its names go on to the worker (got " + js(Object.assign({ parses }, got)) + ")");
  }

  // (fix round 2, review 2 R2-GUARD-05) …and its decode costs no JS call per character: at the hostile end of the hook's read limit —
  // one file: URL of %-escapes, and many short ones, each payload just under MAX_INPUT characters — the pre-check's decode runs 0
  // callbacks (one native unescape, never a function per escape: the release's ran one per %-escape, ~5.6 M here) in 2 passes over the
  // input's text — COUNTS, never a time. (R2-GUARD-01) The text decode keeps an escaped backslash whole: `sx\r%6Fadmap.json` goes on to
  // the worker (WHATWG reads `sx/roadmap.json`), `road\map.json` names nothing (no worker for a name the backslash splits).
  {
    const AH = require(path.join(HOOKS, "approval-hook.js"));
    const BS = String.fromCharCode(92);
    const mk = (ti) => js({ hook_event_name: "PreToolUse", cwd: "C:/x", tool_name: "mcp__x__job", tool_input: ti });
    const room = AH.MAX_INPUT - 1024;
    const pct = mk({ u: "file:///C:/p/" + "%41".repeat(Math.floor(room / 3)) });
    const many = mk({ v: Array.from({ length: Math.floor(room / 25) }, () => "file:///C:/a/%41%42%43") });
    const BIG = 1 << 20; // a string this long is the input's text: the decode's passes (the hook's other strings are short)
    const SPR = String.prototype, origReplace = SPR.replace, origUnescape = globalThis.unescape;
    const count = { pct: { callbacks: 0, passes: 0 }, many: { callbacks: 0, passes: 0 } };
    let c = null;
    SPR.replace = function (pattern, rep) {
      if (c && String(this).length >= BIG) {
        c.passes++;
        if (typeof rep === "function") { const f = rep, k = c; rep = function () { k.callbacks++; return f.apply(this, arguments); }; }
      }
      return origReplace.call(this, pattern, rep);
    };
    globalThis.unescape = function (s) { if (c && String(s).length >= BIG) c.passes++; return origUnescape(s); };
    const got = {};
    try {
      c = count.pct; got.pct = AH.needsDecision(pct);
      c = count.many; got.many = AH.needsDecision(many);
      c = null;
      got.bs = AH.needsDecision(mk({ u: "file:///C:/p/sx" + BS + "r%6Fadmap.json" }));
      got.split = AH.needsDecision(mk({ u: "file:///C:/p/road" + BS + "map.json" }));
    } finally { SPR.replace = origReplace; globalThis.unescape = origUnescape; c = null; }
    all("1.46 X-1 (fix round 2, R2-GUARD-05 / -01): the pre-check's file: decode at the hostile end of MAX_INPUT runs 0 callbacks in 2 passes over the input's text — a URL of %-escapes and many short URLs, each just under MAX_INPUT, silent; an escaped backslash kept whole: a backslash before roadmap.json goes on to the worker, a name the backslash splits does not (got " +
      js({ lengths: [pct.length, many.length, AH.MAX_INPUT], count, got }) + ")", {
      "the payloads are just under MAX_INPUT": pct.length < AH.MAX_INPUT && many.length < AH.MAX_INPUT && pct.length > AH.MAX_INPUT - 4096 && many.length > AH.MAX_INPUT - 4096,
      "a URL of %-escapes: silent, 0 callbacks, 2 passes": got.pct === false && count.pct.callbacks === 0 && count.pct.passes === 2,
      "many short URLs: silent, 0 callbacks, 2 passes": got.many === false && count.many.callbacks === 0 && count.many.passes === 2,
      "a backslash before roadmap.json: on to the worker": got.bs === true,
      "a name a backslash splits: no worker": got.split === false,
    });
  }

  // FX1-X1 (review 1 R1-MCPX1-01) — every string of an MCP call is read (no count bound: a bound on a security read is a hole), inside ONE
  // file-system memo for the decision (probe.js withFsMemo): the strings once each, a folder's realpath and listing once, a name in a
  // folder already asked about another composed from the folder's real path. N strings under one folder cost O(N) string work and
  // O(distinct folders) fs calls — COUNTS, in this process (fsCalls), never a time: 10,000 cells cost what 1,000 cost under a plain folder
  // (no project: silent), in a project at deny (its guarded cell refused) and under a folder that isn't there; one path argument lists
  // no folder; a folder of 100 links costs what one of 40 costs (FOLDER_ODD_MAX: past 32 links in a folder its names keep their own call
  // — the parent's read, never a skipped one).
  {
    const q = fs.realpathSync.native(fs.mkdtempSync(path.join(tmp, "x1-memo-cost-")));
    const pj = path.join(q, "proj");
    S.initProject(pj, ["core"], "en", { approvalGuard: "deny" });
    S.createFeature(pj, "alpha", ["core"]);
    const plain = path.join(q, "plain"), elsewhere = path.join(q, "elsewhere");
    fs.mkdirSync(plain);
    fs.mkdirSync(elsewhere);
    fs.mkdirSync(path.join(pj, "src"));
    fs.writeFileSync(path.join(pj, "src", "one.ts"), "export {};\n");
    let links = true;
    try {
      for (const [dir, n] of [["l100", 100], ["l40", 40]]) {
        fs.mkdirSync(path.join(pj, dir));
        for (let i = 0; i < n; i++) fs.symlinkSync(elsewhere, path.join(pj, dir, "j" + String(i).padStart(3, "0")), "junction");
      }
    } catch { links = false; }
    const AHF = path.join(HOOKS, "approval-hook.js");
    const decideIn = (cwd, tool, ti) => {
      const r = hookIn(AHF, { input: js({ hook_event_name: "PreToolUse", cwd, tool_name: tool, tool_input: ti }), env: hookEnv({ CLAUDE_PROJECT_DIR: cwd, DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT: "" }), cwd });
      try { return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "silent"; } catch { return "unparsed"; }
    };
    const cost = (under, cwd, tool, ti) => {
      let d = null;
      const c = fsCalls(under, () => { d = decideIn(cwd, tool, ti); });
      return { d, n: Object.values(c).reduce((a, b) => a + b, 0), c };
    };
    const sheet = (n, pre) => ({ values: Array.from({ length: n }, (_, i) => (pre || "") + "cell value " + i).concat([".specs/roadmap.json"]) });
    const SHEET = "mcp__x__sheet_update";
    const R = {
      plain1k: cost(q, plain, SHEET, sheet(1000)), plain10k: cost(q, plain, SHEET, sheet(10000)),
      deny1k: cost(q, pj, SHEET, sheet(1000)), deny10k: cost(q, pj, SHEET, sheet(10000)),
      missing1k: cost(q, plain, SHEET, sheet(1000, "nx/")), missing10k: cost(q, plain, SHEET, sheet(10000, "nx/")),
      one: cost(path.join(pj, "src"), pj, "mcp__x__job", { a: "src/one.ts", b: ".specs/roadmap.json" }),
    };
    if (links) {
      R.l100 = cost(q, pj, "mcp__x__job", { a: "l100/x1", b: "l100/x2", c: ".specs/roadmap.json" });
      R.l40 = cost(q, pj, "mcp__x__job", { a: "l40/x1", b: "l40/x2", c: ".specs/roadmap.json" });
    }
    const same = (a, b, d) => a.n > 0 && a.n === b.n && a.d === d && b.d === d;
    all("1.46 X-1 (FX1-X1 R1-MCPX1-01): an MCP call's strings cost O(distinct folders) fs calls, not O(strings) — 10,000 cells cost the fs calls 1,000 cost (a plain folder, silent; a project at deny, refused; under a missing folder); one path argument lists no folder; a folder of 100 links costs what one of 40 costs (got " +
      js(Object.fromEntries(Object.entries(R).map(([k, r]) => [k, [r.d, r.n]]))) + ", one: " + js(R.one.c) + ")", {
      "a plain folder: 10,000 cells = 1,000 cells, silent": () => same(R.plain1k, R.plain10k, "silent"),
      "a project at deny: 10,000 cells = 1,000 cells, the guarded cell refused": () => same(R.deny1k, R.deny10k, "deny"),
      "under a folder that isn't there: 10,000 = 1,000, silent": () => same(R.missing1k, R.missing10k, "silent"),
      "one path argument: its own realpath, no listing": () => R.one.d === "deny" && !R.one.c.readdirSync && (R.one.c["realpathSync.native"] || 0) >= 1,
      ...(links ? { "a folder of 100 links costs what one of 40 costs (≤ 32 links read, then the names' own calls)": () => same(R.l100, R.l40, "deny") } : {}),
    });
    if (!links) skip("1.46 X-1 (FX1-X1): a folder of links costs a bounded read", "no junction / directory link can be made here");
  }
};
