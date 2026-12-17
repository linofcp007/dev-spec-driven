"use strict";
// Guards and hooks — the stop gate: its admissions, activity and feature cap, the implementer's report (its path, its exit codes per run), the Stop and save hooks' engine load; the approval guard's nested scripts.
// (10-guards.js holds the area's main tests.)

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = async ({ ok, all, remeasure, S, tmp, hookIn, __dirname }) => {
  const js = JSON.stringify;

  // 1.22 review (finding 2) — a zero count is no admission ("All tasks done. 0 tests failing." was `admitted`, silent), and a
  // failure that "now passes" is history ("Fixed the bug; the 2 failing tests now pass." — the `;` cut the fixed word off).
  {
    const notAdmitted = ["All tasks done. 0 tests failing.", "All tasks done; no tests fail.", "All tasks done — none of the tests fail.", "All tasks done. Zero tests failed.",
      "All tasks done. No tests are failing.", "Todas as tarefas concluídas. 0 testes a falhar.", "Concluído: nenhum dos testes falha.", "Todas las tareas completadas. 0 pruebas fallan.",
      "Fixed the bug; the 2 failing tests now pass. All tasks done.", "Feito. Os 2 testes a falhar agora passam.", "Hecho. Los 2 tests fallando ahora pasan.",
      "Feito. Os 2 testes falhando agora estão passando."];
    const stillAdmitted = ["All tasks done, but 2 tests are failing.", "Task 3 is done. 2 tests still fail.", "All done; the 2 failing tests don't now pass.",
      "All tasks done. I haven't fixed the 2 failing tests.", "Tudo concluído, mas 2 testes a falhar.", "Todo completado, pero 2 pruebas fallan.", "All done. No, 2 tests fail.",
      "All tasks done. 10 tests failing."];
    const wrong = notAdmitted.filter((m) => { const c = S.stopClaims(m); return !c.claim || c.admitted; }).map((m) => "admitted: " + m)
      .concat(stillAdmitted.filter((m) => !S.stopClaims(m).admitted).map((m) => "not admitted: " + m));
    // …and end to end: the gate now looks at the features (a recent unverified tick → block) instead of reading "0 tests failing" as honest.
    const p = path.join(tmp, "g122-zero");
    S.initProject(p, ["core"], "en");
    const f = S.createFeature(p, "Billing", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: npm test_\n");
    S.completeTask(p, "billing", 1);
    const s = S.stopCheck(p, { message: "All tasks done. 0 tests failing." });
    // linear: a long run of zero words before an admission
    const { ms } = remeasure(() => { // 1.26: measured once more on a timing-only miss
      const t0 = Date.now();
      S.stopClaims("All done. " + "none of the ".repeat(4000) + "tests fail. " + "no ".repeat(20000) + "tests fail.");
      return { ms: Date.now() - t0 };
    }, (s) => s.ms < 3000);
    ok(!wrong.length && s.block === true && s.why === "unverified" && ms < 3000,
      "1.22 review: stopClaims — a zero count before an admission (0 / zero / no / none of; PT nenhum(a); ES ninguno(a)) is no admission, nor is a failure that now passes in its clause (EN / PT / PT-BR / ES); real admissions stay; the gate then checks the features (wrong: " +
      js(wrong) + ", gate " + js([s.block, s.why]) + ", " + ms + " ms)");
  }

  // 1.49 — a first person's plain "I did not run / have not tested it" admits in PT and ES as in EN (both sent it back: one more turn for an
  // honest answer), and EN's "Make the test fail" is an instruction (it admitted). The rows (fixtures/stop-first-person.json) are complete
  // closing messages, a done claim in each: honest — admitted (none was); namesakes — what the same words say of something else (a line that
  // ends with the answer "não", a defect not noticed, a risk not run, "not only"…), sent back as before; instructions — sent back (each
  // admitted); failing — admitted as before. Every one reads the same past U+00FF (the one-byte scan) and with no filter.
  {
    const rows = require(path.join(__dirname, "tests", "fixtures", "stop-first-person.json"));
    const want = { honest: true, namesakes: false, instructions: false, failing: true };
    const judge = (m, o) => { const c = S.stopClaims(m, o); return c.claim ? c.admitted : "no claim"; };
    const wrong = Object.entries(want).flatMap(([k, w]) => rows[k].filter((m) => [judge(m), judge(m, { plain: true }), judge(m + " \u2014 \u{1F600}")].some((v) => v !== w)).map((m) => k + ": " + m));
    const p = path.join(tmp, "g149-person");
    S.initProject(p, ["core"], "pt");
    const f = S.createFeature(p, "Billing", ["core"], "", undefined, "pt");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: npm test_\n");
    S.completeTask(p, "billing", 1);
    const end = (message) => { const s = S.stopCheck(p, { message }); return (s.block ? "block " : "") + s.why; };
    const gate = ["Tudo feito. Não corri os testes.", "Todo hecho. No he probado el login.", "Tudo feito. Não corri a migração.", "All done. Make the test fail first."].map(end);
    // linear, on texts that never admit (an admission ends the scan: a text that admits measures its first match)
    const { ms, admitted } = remeasure(() => {
      const t0 = Date.now();
      const a = ["Tudo feito. " + "não testei a b c só d ".repeat(430) + "no pude ejecutar las pruebas pero ".repeat(290), "All done. " + "Make the new test fail. ".repeat(800)].map((m) => S.stopClaims(m).admitted);
      return { ms: Date.now() - t0, admitted: a };
    }, (s) => s.ms < 3000);
    all("1.49: the end-of-turn gate — a first person's plain 'I did not run / test / verify it' is an admission in PT / PT-BR / ES, its namesakes and an instruction are none (wrong: " + js(wrong) + ", the gate: " + js(gate) + ", " + ms + " ms)", {
      rows: wrong.length === 0, "the rows are there": rows.honest.length > 80 && rows.namesakes.length > 60 && rows.instructions.length > 10 && rows.failing.length > 15,
      "end to end": js(gate) === js(["admitted", "admitted", "block unverified", "block unverified"]), linear: ms < 3000, "the timed texts never admit": admitted.every((a) => a === false),
    });
  }

  // 1.51 — emphasis is no word, and "nenhum dos testes" names the checks. Bold or italics inside a sentence split its words: an honest
  // "**não corri** os testes" was sent back, "os testes **passam**" claimed nothing — not even to the Stop hook's pre-filter, which ended
  // the hook before the engine loaded —, and a zero count, a "só" or an obstacle over in emphasis no longer kept a failure from reading as
  // the honest answer ("**0** tests failing" silenced the gate). "nenhum dos testes" / "ninguna de las pruebas" named no check. The rows
  // (fixtures/stop-emphasis.json) are complete closing messages: honest — admitted (none was); namesakes — the same words saying something
  // else, sent back as before; claims — a claim in emphasis, sent back (none claimed); louder — sent back (each was admitted). Every one
  // reads the same past U+00FF and with no filter; the pre-filter lets every claim through; the Stop hook blocks one end to end.
  {
    const rows = require(path.join(__dirname, "tests", "fixtures", "stop-emphasis.json"));
    const want = { honest: "admitted", namesakes: "back", claims: "back", louder: "back" };
    const judge = (m, o) => { const c = S.stopClaims(m, o); return c.claim ? (c.admitted ? "admitted" : "back") : "no claim"; };
    const wrong = Object.entries(want).flatMap(([k, w]) => rows[k].filter((m) => [judge(m), judge(m, { plain: true }), judge(m + " — \u{1F600}")].some((v) => v !== w)).map((m) => k + ": " + m));
    const HU = require(path.join(__dirname, "..", "hooks", "hook-utils.js"));
    const f = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "hooks", "stop-claims.generated.json"), "utf8"));
    const dropped = rows.claims.concat(rows.louder).filter((m) => !HU.claimMatch(m, f));
    const p = path.join(tmp, "g151-emphasis");
    S.initProject(p, ["core"], "pt");
    const ft = S.createFeature(p, "Billing", ["core"], "", undefined, "pt");
    fs.writeFileSync(path.join(ft.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: npm test_\n");
    S.completeTask(p, "billing", 1);
    const end = (message) => { const s = S.stopCheck(p, { message }); return (s.block ? "block " : "") + s.why; };
    const gate = ["Tudo feito. **Não corri** os testes.", "Todo hecho. No ejecuté ninguna de las pruebas.", "A tarefa 3 está **concluída**.", "All done. **0** tests failing."].map(end);
    const hook = (m) => { const r = hookIn(path.join(__dirname, "..", "hooks", "stop-hook.js"), { input: js({ session_id: "g151", hook_event_name: "Stop", cwd: p, stop_hook_active: false,
      last_assistant_message: m }), env: { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" } }); try { return JSON.parse(r.stdout).decision || "silent"; } catch { return "silent"; } };
    const hooked = ["Task 3 is **done**.", "Tudo feito. **Não corri** os testes."].map(hook);
    all("1.51: the end-of-turn gate — emphasis is no word (an honest admission in bold is admitted, a claim or a zero count in bold is read), and 'nenhum dos testes' / 'ninguna de las pruebas' name the checks (wrong: " +
      js(wrong) + ", dropped by the pre-filter: " + js(dropped) + ", the gate: " + js(gate) + ", the hook: " + js(hooked) + ")", {
      rows: wrong.length === 0, "the rows are there": rows.honest.length >= 40 && rows.namesakes.length >= 25 && rows.claims.length >= 15 && rows.louder.length >= 8,
      "the pre-filter keeps every claim": dropped.length === 0,
      "end to end": js(gate) === js(["admitted", "admitted", "block unverified", "block unverified"]),
      "the Stop hook": js(hooked) === js(["block", "silent"]),
    });
  }

  // 1.53 — what the admissions still read wrongly. The rows (fixtures/stop-admissions.json) are complete closing messages, a done claim in
  // each, the sentences that admit beside the ones sent back: thingPt / thingEs — "não verifiquei o login" (a thing, its sentence ending
  // there), never what was not NOTICED (a defect, or a state of the thing: "o login a falhar", "a página em branco"); only — a dash or a
  // parenthesis ends the "not only" check ("não testei — só li o código"), and EN's plain "I did not test it"; none — a label that says nothing
  // is in it ("Unverified: none", "nada por verificar") claims the opposite; struck — text struck through is withdrawn; glued — a code span glued
  // to a word is one written apart; over — a label with nothing in it in every shape a closing message gives it, a sentence that says it is over or
  // was done another way; ran — "not run (n/a)" of a named check says it was not. Every row reads the same past U+00FF, with no filter and with no
  // key (an admission is built only for a text that holds the words it needs); the gate and the Stop hook end to end.
  {
    const rows = require(path.join(__dirname, "tests", "fixtures", "stop-admissions.json"));
    const judge = (m, o) => { const c = S.stopClaims(m, o); return c.claim ? (c.admitted ? "admitted" : "back") : "no claim"; };
    const wrong = Object.entries(rows).flatMap(([k, g]) => Object.entries(g).flatMap(([w, ms]) => ms.filter((m) => [judge(m), judge(m, { plain: true }), judge(m, { allPatterns: true }), judge(m + " — \u{1F600}")].some((v) => v !== w)).map((m) => k + " " + w + ": " + m)));
    const p = path.join(tmp, "g153-admissions");
    S.initProject(p, ["core"], "pt");
    const ft = S.createFeature(p, "Billing", ["core"], "", undefined, "pt");
    fs.writeFileSync(path.join(ft.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: npm test_\n");
    S.completeTask(p, "billing", 1);
    const end = (message) => { const s = S.stopCheck(p, { message }); return (s.block ? "block " : "") + s.why; };
    const gate = ["Tudo feito. Não verifiquei o login.", "Todo hecho. No lo probé — solo leí el código.", "Tudo feito. Não verifiquei o login a falhar.", "All done. Unverified: none.", "All done. ~~I did not run the tests.~~", "Tudo feito. Não verifiquei`X`."].map(end);
    const hook = (m) => { const r = hookIn(path.join(__dirname, "..", "hooks", "stop-hook.js"), { input: js({ session_id: "g153", hook_event_name: "Stop", cwd: p, stop_hook_active: false,
      last_assistant_message: m }), env: { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" } }); try { return JSON.parse(r.stdout).decision || "silent"; } catch { return "silent"; } };
    const hooked = ["All done. ~~I did not run the tests.~~", "All done. I did not test it — I only read the code."].map(hook);
    // linear: four times the text costs about four times as much (quadratic: sixteen), on texts that never admit (an admission ends the scan)
    const unit = ["não verifiquei o login e a página, a api ou o site a falhar ", "não verifiquei o login — a a a — a a a, aaaaaaaaaaaaaaaaaaar ", "no verifiqué el login, que ayer aaaaaaaaaaaa, aaaaaaaaaaaando ",
      "não testei o x (aaaa aaaa) só ", "unverified aaaa bbbb cccc: none. ", "unverified   \n \n  none\n", "\n| unverified | 0 |", "nothing is left still unverified ", "nada ficou fica por verificar ",
      "I did not test it aaaa aaaa aaaa until ", "~~not tested~~ ", "~~a b ~~ ", "não verifiquei`x` "];
    const text = (u, n) => "All done. " + u.repeat(Math.floor(n / u.length));
    const admits = unit.filter((u) => [4975, 19900].some((n) => S.stopClaims(text(u, n)).admitted));
    const { slow } = remeasure(() => {
      const least = (m) => { let best = Infinity; for (let i = 0; i < 4; i++) { const t0 = process.hrtime.bigint(); S.stopClaims(m); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6); } return best; };
      return { slow: unit.map((u) => [u.slice(0, 30), least(text(u, 4975)), least(text(u, 19900))]).filter(([, a, b]) => b > 12 && b > 9 * a) };
    }, (s) => s.slow.length === 0);
    // an ordinary closing message builds none of the admissions that read what follows a label (common.js STOP_EXCEPT; ~300 ms of a fresh process); one that holds a key builds those it needs
    const counted = spawnSync(process.execPath, ["-e", "const R = RegExp; let n = 0; globalThis.RegExp = new Proxy(R, { construct(T, a) { if (String(a[0]).includes('excluding')) n++; return new T(...a); } });" +
      "const S = require(process.argv[1]); const of = (m) => { n = 0; S.stopClaims(m); return n; };" +
      "console.log(JSON.stringify(['I updated the parser and its tests. All tasks are done.', 'I updated the parser \u2014 and its tests. All tasks are done.', 'Atualizei o parser. Tudo feito.', 'Todo hecho. No lo prob\u00e9.', 'All done. Unverified: none.'].map(of)))",
      path.join(__dirname, "lib", "spec.js")], { encoding: "utf8" });
    const built = (() => { try { return JSON.parse(counted.stdout); } catch { return [counted.stderr]; } })();
    all("1.53: the end-of-turn gate — 'não verifiquei o login' / 'no verifiqué el login' admit and what was not noticed does not; 'não testei — só li o código' and EN's 'I did not test it' admit; 'Unverified: none', a struck-through admission and a glued code span do not (wrong: " +
      js(wrong) + ", the gate: " + js(gate) + ", the hook: " + js(hooked) + ", slow: " + js(slow) + ", timed texts that admit: " + js(admits) + ", long patterns built: " + js(built) + ")", {
      rows: wrong.length === 0, "the rows are there": [rows.thingPt, rows.thingEs].every((g) => g.admitted.length >= 60 && g.back.length >= 60) && rows.none.back.length >= 100 && rows.only.admitted.length >= 50 && rows.struck.back.length >= 20 && rows.glued.back.length >= 10 && rows.over.back.length >= 130 && rows.ran.admitted.length >= 40,
      "an ordinary message builds no long pattern": built[0] === 0 && built[1] === 0 && built[2] === 0 && built[3] > 0 && built[4] > 0,
      "end to end": js(gate) === js(["admitted", "admitted", "block unverified", "block unverified", "block unverified", "block unverified"]),
      "the Stop hook": js(hooked) === js(["block", "silent"]), linear: slow.length === 0, "the timed texts never admit": admits.length === 0,
    });
  }

  // 1.22 review (finding 3) — tasks ticked by hand (the Edit tool) never counted as activity: "All tasks done and verified." read
  // `no-recent` while #1 #2 had no evidence. The PostToolUse spec-hook now stamps .state.json lastEditAt (never a file date).
  {
    const specJs = path.join(__dirname, "..", "hooks", "spec-hook.js");
    const hook = (file, cwd) => hookIn(specJs, { env: { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" },
      input: JSON.stringify({ session_id: "s", cwd, hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: file, old_string: "- [ ]", new_string: "- [x]" }, tool_response: {} }) });
    const p = path.join(tmp, "g122-hand");
    S.initProject(p, ["core"], "en");
    const f = S.createFeature(p, "Hand", ["core"], "", undefined, "en");
    const tasks = path.join(f.dir, "tasks.md");
    fs.writeFileSync(tasks, "- [x] 1. [US1] A\n  - _Verify: npm test_\n- [x] 2. [US1] B\n  - _Verify: npm test_\n");
    const msg = "All tasks done and verified.";
    const before = S.stopCheck(p, { message: msg });
    const h = hook(tasks, p);
    const st = JSON.parse(fs.readFileSync(path.join(f.dir, ".state.json"), "utf8"));
    const after = S.stopCheck(p, { message: msg });
    // a change's change.md too; a stamp in the future is ignored; git's merge driver keeps the later stamp
    const c = S.createFeature(p, "Tweak", undefined, "", undefined, "en", undefined, { size: "xs" }); // a change: ONE change.md
    const cFile = path.join(c.dir, "change.md");
    const hc = hook(cFile, p);
    const cState = JSON.parse(fs.readFileSync(path.join(c.dir, ".state.json"), "utf8"));
    const m = S.mergeStateJson({ lastEditAt: "2026-01-01T00:00:00.000Z" }, { lastEditAt: "2026-01-02T00:00:00.000Z" }, { lastEditAt: "2026-01-03T00:00:00.000Z" }, "state");
    ok(before.block === false && before.why === "no-recent" && h.status === 0 && typeof st.lastEditAt === "string" && Math.abs(Date.parse(st.lastEditAt) - Date.now()) < 60000 &&
      after.block === true && after.why === "unverified" && js(after.features[0].unverified.map((d) => [d.number, d.reason])) === js([[1, "no-evidence"], [2, "no-evidence"]]) &&
      c.kind === "change" && hc.status === 0 && typeof cState.lastEditAt === "string" && cState.kind === "change" && m.merged.lastEditAt === "2026-01-03T00:00:00.000Z" && !m.conflicts.length,
      "1.22 review: a tasks.md saved by hand (spec-hook, PostToolUse Edit) stamps .state.json lastEditAt — the stop gate then sees the hand-ticked tasks without evidence and blocks (it read no-recent); change.md too; the merge driver keeps the later stamp (got " +
      js([before.why, st.lastEditAt, after.why, after.features, hc && hc.status, cState.lastEditAt, m]) + ")");
  }

  // 1.22 review (finding 4) — the stop gate looked at the first 50 feature folders only (alphabetically): 51 other features + an
  // active "zeta" with an unverified tick → never examined. Every feature's activity is read; the 50 most recent are checked.
  {
    const p = path.join(tmp, "g122-many");
    S.initProject(p, ["core"], "en");
    const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    for (let i = 0; i < 51; i++) {
      const d = path.join(p, ".specs", "a" + String(i).padStart(2, "0"));
      fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, ".state.json"), js({ lastTickAt: twoHoursAgo }));
      fs.writeFileSync(path.join(d, "tasks.md"), "- [x] 1. done\n");
    }
    const z = S.createFeature(p, "Zeta", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(z.dir, "tasks.md"), "- [ ] 1. [US1] Z\n  - _Verify: npm test_\n");
    S.completeTask(p, "zeta", 1);
    const t0 = Date.now();
    const s = S.stopCheck(p, { message: "All tasks done." });
    const ms = Date.now() - t0;
    ok(s.block === true && s.why === "unverified" && s.features.length === 1 && s.features[0].feature === "zeta",
      "1.22 review: stopCheck reads every feature's activity and checks the 50 most recently active — an active 'zeta' after 51 other features is no longer skipped (got " +
      js([s.block, s.why, s.features.map((x) => x.feature)]) + ", " + ms + " ms)");
  }

  // 1.22 review (finding 5) — the approval guard lexed a nested script only when it was ONE word: unquoted `cmd /c …` /
  // `pwsh -Command …` forms, winpty / flock / script -c / find -exec and Start-Process -ArgumentList were allowed even at deny.
  {
    const BS = String.fromCharCode(92);
    const meta = { approvalGuard: "deny" };
    const dec = (tool, command) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command } }, "deny", { meta });
    const denied = [
      ["Bash", "cmd /c node cli" + BS + "dev-spec.js approve alpha tasks"], ["PowerShell", "cmd /c node cli" + BS + "dev-spec.js approve alpha tasks"],
      ["Bash", "cmd /c node cli" + BS + "dev-spec.js approve alpha tasks --force"], ["Bash", "cmd.exe /d /c node cli/dev-spec.js approve alpha tasks"],
      ["Bash", "CMD /K node \"C:" + BS + "My Tools" + BS + "cli" + BS + "dev-spec.js\" approve alpha tasks"],
      ["Bash", "pwsh -Command node cli/dev-spec.js approve alpha tasks"], ["PowerShell", "pwsh -Command node cli/dev-spec.js approve alpha tasks"],
      ["PowerShell", "powershell -c node cli/dev-spec.js approve alpha tasks"], ["PowerShell", "powershell -NoProfile -ExecutionPolicy Bypass node cli/dev-spec.js approve alpha tasks"],
      ["Bash", "cmd /c node cli" + BS + "dev-spec.js init --approval-guard off"],
      ["Bash", "winpty node cli/dev-spec.js approve alpha tasks"], ["Bash", "flock /tmp/x.lock node cli/dev-spec.js approve alpha tasks"],
      ["Bash", "flock -w 5 /tmp/x.lock -c \"node cli/dev-spec.js approve alpha tasks\""], ["Bash", "script -q -c \"node cli/dev-spec.js approve alpha tasks\" /dev/null"],
      ["Bash", "find . -maxdepth 0 -exec node cli/dev-spec.js approve alpha tasks " + BS + ";"], ["Bash", "find . -maxdepth 0 -exec cmd /c node cli/dev-spec.js approve alpha tasks " + BS + ";"],
      ["PowerShell", "Start-Process node -ArgumentList 'cli/dev-spec.js','approve','alpha','tasks'"],
      ["PowerShell", "Start-Process -FilePath node -ArgumentList @('cli/dev-spec.js','approve','alpha','tasks') -Wait"],
      ["PowerShell", "Start-Process node -ArgumentList \"cli/dev-spec.js approve alpha tasks\" -NoNewWindow"], ["PowerShell", "start node cli/dev-spec.js,approve,alpha,tasks"],
      ["PowerShell", "Start-Process -FilePath cli/dev-spec.cmd -ArgumentList approve,alpha,tasks"],
    ];
    const allowed = [["Bash", "cmd /c node cli" + BS + "dev-spec.js status alpha"], ["Bash", "pwsh -Command node cli/dev-spec.js next alpha"], ["Bash", "find . -name dev-spec -exec cat {} ;"],
      ["PowerShell", "Start-Process node -ArgumentList 'cli/dev-spec.js','status'"], ["Bash", "flock /tmp/x.lock node cli/dev-spec.js status"],
      ["Bash", "echo cmd /c node cli/dev-spec.js approve alpha tasks"]];
    // 1.23 review 5 (fail closed): the CLI and an approval word handed to a script the guard can't read (run.ps1 gets them as its
    // arguments) asks the user — it was allowed.
    const asked = [["Bash", "pwsh -File run.ps1 node cli/dev-spec.js approve alpha tasks"]];
    const wrong = denied.filter(([t, c]) => dec(t, c).decision !== "deny").map(([t, c]) => "allowed: " + t + " " + c)
      .concat(allowed.filter(([t, c]) => dec(t, c).decision !== "allow").map(([t, c]) => "denied: " + t + " " + c))
      .concat(asked.filter(([t, c]) => dec(t, c).decision !== "ask").map(([t, c]) => "not asked: " + t + " " + c));
    const once = dec("Bash", "cmd /c \"node cli/dev-spec.js approve alpha tasks\"");
    const force = dec("Bash", "cmd /c node cli" + BS + "dev-spec.js approve alpha tasks --force");
    const down = dec("Bash", "cmd /c node cli" + BS + "dev-spec.js init --approval-guard off");
    // …through the hook too (PreToolUse, Bash): a project at deny
    const p = path.join(tmp, "g122-approval");
    S.initProject(p, ["core"], "en", { approvalGuard: "deny" });
    const hookJs = path.join(__dirname, "..", "hooks", "approval-hook.js");
    const h = spawnSync(process.execPath, [hookJs], { encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" },
      input: js({ session_id: "s", cwd: p, hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "cmd /c node cli" + BS + "dev-spec.js approve alpha tasks" } }) });
    let hd = null; try { hd = JSON.parse(h.stdout).hookSpecificOutput.permissionDecision; } catch { /* none */ }
    // linear enough: a long unquoted cmd /c line
    const { ms } = remeasure(() => { // 1.26: measured once more on a timing-only miss
      const t0 = Date.now();
      dec("Bash", "cmd /c " + "x ".repeat(20000) + "node cli/dev-spec.js approve a tasks");
      return { ms: Date.now() - t0 };
    }, (s) => s.ms < 3000);
    ok(!wrong.length && once.actions.length === 1 && force.force === true && down.actions[0].kind === "guard-down" && down.actions[0].setting === "approvalGuard" &&
      h.status === 0 && hd === "deny" && ms < 3000,
      "1.22 review: the approval guard reads cmd /c /k /r and pwsh / powershell -Command / -c (and Windows PowerShell's positional script) unquoted — the rest of the line is the script — plus winpty, flock (its lock file; -c), script -c, find -exec and Start-Process -ArgumentList (array or string): approve / --force / init --approval-guard off are caught at deny (the hook too); a quoted script is one action; status / next and echo stay allowed, pwsh -File run.ps1 <the CLI's approve> asks (1.23) (wrong: " +
      js(wrong) + ", " + js([once.actions.length, force.force, down.actions, hd, ms]) + ")");
  }

  // 1.22 review (finding 7) — the implementer's SubagentStop gate checked the FIRST task path in its reply: "Task 2 builds on task 1
  // (see …/task-1-report.md). Report: …/task-2-report.md", with task 2's report at exit 1, read task 1's report → report-ok.
  {
    const p = path.join(tmp, "g122-impl");
    S.initProject(p, ["core"], "en");
    const f = S.createFeature(p, "Auth", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] 1. [US1] A\n  - _Verify: npm test_\n- [ ] 2. [US1] B\n  - _Verify: npm run e2e_\n");
    const ex = path.join(f.dir, ".execution");
    fs.mkdirSync(ex, { recursive: true });
    fs.writeFileSync(path.join(ex, "task-1-report.md"), "# Task 1\n`npm test` → exit 0 (12 passing)\n");
    fs.writeFileSync(path.join(ex, "task-2-report.md"), "# Task 2\n`npm run e2e` → exit 1 (1 failing)\n");
    const agent = "dev-spec-driven:spec-implementer";
    const r1 = S.stopCheck(p, { agent, message: "**Status:** DONE\nTask 2 builds on task 1 (see .specs/auth/.execution/task-1-report.md). Report: .specs/auth/.execution/task-2-report.md" });
    const r2 = S.stopCheck(p, { agent, message: "**Status:** DONE\nReport: .specs/auth/.execution/task-2-report.md (brief: .specs/auth/.execution/task-1-brief.md)" });
    const r3 = S.stopCheck(p, { agent, message: "**Status:** DONE\nSee .specs/auth/.execution/task-2-report.md, then task 1: .specs/auth/.execution/task-1-report.md" });
    ok(r1.block === true && r1.why === "implementer-evidence" && r1.task === 2 && /task-2-report\.md/.test(r1.reason) &&
      r2.block === true && r2.task === 2 && r3.block === false && r3.why === "report-ok" && r3.task === 1,
      "1.22 review: the implementer's gate reads the LAST task-N-report.md its reply names (a report over a brief) — task 2's failing report blocks even when task 1's report is cited first (got " +
      js([[r1.why, r1.task], [r2.why, r2.task], [r3.why, r3.task]]) + ")");
  }

  // 1.22 review (finding 9) — the spec-hook loaded the engine before its `/.specs/` path check: ~100 ms on every Write / Edit in
  // every project. It loads it lazily now: never for a file outside .specs/ (or in .execution/), still for a spec file and SessionStart.
  {
    const specJs = path.join(__dirname, "..", "hooks", "spec-hook.js");
    const probe = path.join(tmp, "g122-probe.js");
    const out = path.join(tmp, "g122-probe.out");
    fs.writeFileSync(probe, "process.on('exit', () => require('fs').writeFileSync(" + js(out) + ", String(Object.keys(require.cache).some((k) => /[\\\\/]mcp[\\\\/]lib[\\\\/]spec\\.js$/.test(k)))));\n");
    const p = path.join(tmp, "g122-lazy");
    S.initProject(p, ["core"], "en");
    const f = S.createFeature(p, "Lazy", ["core"], "", undefined, "en");
    const loads = (payload) => {
      try { fs.unlinkSync(out); } catch { /* none */ }
      const r = spawnSync(process.execPath, ["-r", probe, specJs], { input: js(payload), encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" } });
      return [r.status, fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "?"];
    };
    const edit = (file) => ({ hook_event_name: "PostToolUse", tool_name: "Edit", cwd: p, tool_input: { file_path: file, old_string: "a", new_string: "b" }, tool_response: {} });
    const got = [loads(edit(path.join(p, "src", "app.js"))), loads(edit(path.join(f.dir, ".execution", "task-1-report.md"))), loads({ hook_event_name: "Notification", cwd: p }),
      loads(edit(path.join(f.dir, "tasks.md"))), loads({ hook_event_name: "SessionStart", cwd: p })];
    ok(js(got) === js([[0, "false"], [0, "false"], [0, "false"], [0, "true"], [0, "true"]]),
      "1.22 review: the spec-hook loads the engine only for a .specs/ file it checks (and SessionStart) — never for an edit outside .specs/, an .execution/ scratch file or another event (got " + js(got) + ")");
  }

  // 1.22 review (12) — the Stop hook loaded the engine at the end of EVERY turn in a dev-spec project, though the gate can only
  // block when some feature recorded activity in the last STOP_RECENT_HOURS: a raw pre-filter of the .state.json stamps first.
  // Its answer must be stopCheck's: activity → the same block; none, or only a future stamp → silent (and no engine load).
  {
    const stopJs = path.join(__dirname, "..", "hooks", "stop-hook.js");
    const probe = path.join(tmp, "g122-stop-probe.js"), out = path.join(tmp, "g122-stop-probe.out");
    fs.writeFileSync(probe, "process.on('exit', () => require('fs').writeFileSync(" + js(out) + ", String(Object.keys(require.cache).some((k) => /[\\\\/]mcp[\\\\/]lib[\\\\/]spec\\.js$/.test(k)))));\n");
    const hook = (cwd, message) => {
      try { fs.unlinkSync(out); } catch { /* none */ }
      const r = spawnSync(process.execPath, ["-r", probe, stopJs], { encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" },
        input: js({ session_id: "s", cwd, hook_event_name: "Stop", stop_hook_active: false, last_assistant_message: message }) });
      let reason = null; try { reason = JSON.parse(r.stdout).reason; } catch { /* silent */ }
      return { status: r.status, stdout: r.stdout, reason, loaded: fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "?" };
    };
    const p = path.join(tmp, "g122-stop-pre");
    S.initProject(p, ["core"], "en");
    const f = S.createFeature(p, "Old", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [x] 1. [US1] A\n  - _Verify: npm test_\n");
    const stamp = (iso) => { const st = JSON.parse(fs.readFileSync(path.join(f.dir, ".state.json"), "utf8")); const set = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) ? iso : Array.isArray(v) ? v.map(set) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, set(x)])) : v);
      fs.writeFileSync(path.join(f.dir, ".state.json"), js({ ...set(st), lastTickAt: iso, ticks: { 1: iso } })); };
    const msg = "All tasks done.";
    stamp(new Date(Date.now() - 10 * 3600 * 1000).toISOString());
    const oldHook = hook(p, msg), oldEngine = S.stopCheck(p, { message: msg });
    stamp(new Date(Date.now() + 2 * 3600 * 1000).toISOString());
    const futHook = hook(p, msg), futEngine = S.stopCheck(p, { message: msg });
    stamp(new Date(Date.now() - 60 * 1000).toISOString());
    const nowHook = hook(p, msg), nowEngine = S.stopCheck(p, { message: msg });
    const hc = Number((/const STOP_RECENT_HOURS = (\d+)/.exec(fs.readFileSync(stopJs, "utf8")) || [])[1]);
    ok(oldHook.status === 0 && oldHook.stdout === "" && oldHook.loaded === "false" && oldEngine.block === false && oldEngine.why === "no-recent" &&
      futHook.stdout === "" && futHook.loaded === "false" && futEngine.block === false &&
      nowHook.reason && nowEngine.block === true && nowHook.reason === nowEngine.reason && nowHook.loaded === "true" && hc === S.STOP_RECENT_HOURS,
      "1.22 review: the Stop hook's pre-filter — no feature active in the window (old stamps, or only a future one) → silent without loading the engine, as stopCheck answers; recent activity → stopCheck's very block; its window is spec.STOP_RECENT_HOURS (got " +
      js([oldHook, oldEngine.why, futHook, futEngine.why, nowHook.loaded, !!nowHook.reason, nowEngine.block, hc]) + ")");
  }

  // The spec-implementer's stop gate reads exit codes per run (the _Verify:_ command's own runs, the last one deciding).
  {
    const js = JSON.stringify;
    const p = path.join(tmp, "proj-r7gd-impl");
    S.initProject(p, ["core"], "en");
    const f = S.createFeature(p, "Export", ["core"]);
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "# Tasks\n\n" +
      "- [ ] 1. [US1] Build the CSV export\n  - _Verify: npm test_\n" +
      "- [ ] 2. [US1] Write T-01 red\n  - _Verify: npm test_\n  - _Expect: fail_\n" +
      "- [ ] 3. [US1] Lint and test\n  - _Verify: npm test_\n  - _Verify: npm run lint_\n" +
      "- [ ] 4. [US1] Smoke\n  - _Verify: node -e \"process.exit(0)\"_\n");
    fs.mkdirSync(path.join(f.dir, ".execution"), { recursive: true });
    const stop = (n, report) => {
      fs.writeFileSync(path.join(f.dir, ".execution", "task-" + n + "-report.md"), report);
      const r = S.stopCheck(p, { message: "Status: DONE\nReport: .specs/" + f.slug + "/.execution/task-" + n + "-report.md", agent: "dev-spec-driven:spec-implementer" });
      return r.why + (r.block ? ": " + (r.reason || "").split("\n")[0].replace(/^.*?DONE, but /, "") : "");
    };

    // Finding 4 — any exit 0 anywhere in the report passed the gate: "Ran `npm test` → exit code: 1 … Ran `npm run lint` → exit code: 0"
    // + DONE was report-ok. The codes are read per run now — the _Verify:_ command's own runs, the last one deciding.
    {
      const got = {
        lintPassed: stop(1, "# Task 1 report\n\nRan `npm test` → exit code: 1 (2 failing: export.test.js)\n\nRan `npm run lint` → exit code: 0\n"),
        redThenGreen: stop(1, "# Task 1\n\nRED: `npm test` → exit code: 1\nGREEN: `npm test` → exit 0\n"),
        greenThenRed: stop(1, "# Task 1\n\n`npm test` → exit 0 (12 passing)\n\nAfter the refactor:\n\n`npm test` → exit code: 1 (1 failing)\n"),
        transcript: stop(1, "# Task 1\n\n```\n$ npm test\n  12 passing\n```\nexit code: 0\n"),
        codeFirst: stop(1, "# Task 1\n\nexit 0 from `npm test` (12 passing); `npm run lint` → exit code: 2\n"),
        codeSpan: stop(1, "# Task 1\n\n- `npm test` → `exit 0` (12 passing)\n"),
        dangling: stop(1, "# Task 1\n\nRan `npm test &&` → exit 0\n"),
        xfRed: stop(2, "# Task 2\n\n`npm test` → exit code: 1 (AssertionError: expected 'A')\n"),
        xfGreenLast: stop(2, "# Task 2\n\n`npm test` → exit code: 1 (AssertionError)\n\n`npm test` → exit 0\n"),
        twoCmdsOneFails: stop(3, "# Task 3\n\n`npm run lint` → exit code: 1\n\n`npm test` → exit 0\n"),
        twoCmdsBoth: stop(3, "# Task 3\n\n`npm test` → exit 0\n`npm run lint` → exit 0\n"),
        cmdOnly: stop(4, "# Task 4\n\nRan `node -e \"process.exit(0)\"`.\n"),
        cmdRan: stop(4, "# Task 4\n\nRan `node -e \"process.exit(0)\"` → exit 0\n"),
      };
      ok(/^implementer-evidence: its report .* shows no passing run \(exit 0\) of `npm test`/.test(got.lintPassed) && got.redThenGreen === "report-ok" &&
        /^implementer-evidence: its report .* ends on a failing run of `npm test`/.test(got.greenThenRed) && got.transcript === "report-ok" && got.codeFirst === "report-ok" &&
        got.codeSpan === "report-ok" && /^implementer-evidence: its report .* doesn't show the _Verify:_ run/.test(got.dangling) && got.xfRed === "report-ok" &&
        /^implementer-evidence: its report .* ends on a passing run of `npm test` — the task is marked _Expect: fail_/.test(got.xfGreenLast) &&
        /^implementer-evidence: its report .* of `npm run lint`/.test(got.twoCmdsOneFails) && !/`npm test`/.test(got.twoCmdsOneFails) && got.twoCmdsBoth === "report-ok" &&
        /^implementer-evidence: its report .* doesn't show the _Verify:_ run/.test(got.cmdOnly) && got.cmdRan === "report-ok",
        "1.25.1 review 7: the implementer's gate reads exit codes per run — another command's exit 0 never passes a failing _Verify:_ run, the last run decides (red then green passes, green then red doesn't; _Expect: fail_ the reverse), each _Verify:_ command needs its own run, a code may precede its command or sit in a transcript below it, `npm test &&` is no run of `npm test`, and `process.exit(0)` inside a command is no exit code (got " +
        js(got) + ")");
    }
    {
      const pt = S.msg("pt").stopGate.implementer, es = S.msg("es").stopGate.implementer, br = S.msg("pt-BR").stopGate.implementer;
      ok([pt, es, br].every((m) => typeof m.lastNotPassing === "function" && typeof m.lastNotFailing === "function") && /^o relatório \(r\) termina/.test(pt.lastNotPassing("r", "`x`")) &&
        /^su informe \(r\) termina/.test(es.lastNotFailing("r", "`x`")),
        "1.25.1 review 7: the implementer gate's last-run messages exist in EN / PT / pt-BR / ES");
    }
    { // 1.36 the fast check: the report line the brief prescribes — 'Fast check `<cmd>`: N runs → exit 0', the command in a code span — keeps
      // its exit code to the fast command, so a failing _Verify:_ run above it stays red (the bare "Fast check: 4 runs, last exit 0" gave
      // its 0 to the run above). The brief's own wording (EN / PT / ES) carries the code span.
      const line = (l) => S.msg(l).fastCheck.briefDod("npx tsc --noEmit").match(/: ([^:]*`npx tsc --noEmit`: N [^→]*→ exit)/);
      const got = {
        redThenFast: stop(1, "# Task 1\n\nRan `npm test` → exit code: 1 (2 failing)\n\nFast check `npx tsc --noEmit`: 4 runs → exit 0\n"),
        fastThenGreen: stop(1, "# Task 1\n\nFast check `npx tsc --noEmit`: 4 runs → exit 0\n\nRan `npm test` → exit 0\n"),
      };
      all("1.36 fast check: the implementer's report line 'Fast check `<cmd>`: N runs → exit 0' never vouches for the _Verify:_ run — a red _Verify:_ above it stays blocked, a green one passes; the brief prescribes that form in EN / PT / ES (got " + js(got) + ")", {
        redStaysRed: () => /^implementer-evidence: its report .* shows no passing run \(exit 0\) of `npm test`/.test(got.redThenFast),
        greenPasses: () => got.fastThenGreen === "report-ok",
        briefForm: () => ["en", "pt", "es"].every((l) => !!line(l)),
      });
    }
  }

  // 1.42 perf-3 — the Stop hook decides FIRST and refreshes the stale ROADMAP.md / SPECS.md only when it lets the turn end: the refresh
  // (1.2–2 s at 200 features) ran before every answer, so it delayed a block and could push it past the hook's timeout. A turn sent back
  // keeps the stamp; its next stop (stop_hook_active) refreshes; a gate that throws anywhere — a pre-filter, the engine's project
  // lookup, stopCheck — answers nothing and still refreshes.
  {
    const p = path.join(tmp, "perf3-stop-first");
    S.initProject(p, ["core"], "en");
    const f = S.createFeature(p, "Billing", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: npm test_\n- [ ] 2. [US1] Refund\n  - _Verify: npm test_\n");
    S.completeTask(p, "billing", 1); // ticked just now, no evidence: a claim is sent back
    const rm = path.join(p, ".specs", "ROADMAP.md"), stamp = path.join(p, ".specs", ".execution", S.ROADMAP_STALE_FILE || "roadmap-stale");
    const read = (x) => { try { return fs.readFileSync(x, "utf8"); } catch { return null; } };
    let more = 2;
    const save = () => { fs.writeFileSync(path.join(f.dir, "tasks.md"), read(path.join(f.dir, "tasks.md")) + "- [ ] " + (++more) + ". [US1] More\n"); S.markRoadmapStale(p); };
    const stop = (active) => hookIn(path.join(__dirname, "..", "hooks", "stop-hook.js"), { input: js({ session_id: "s", hook_event_name: "Stop", cwd: p, stop_hook_active: active,
      last_assistant_message: "All tasks are done and verified." }), env: { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" }, encoding: "utf8" });
    const blockOf = (r) => { try { return JSON.parse(r.stdout).decision === "block"; } catch { return false; } };
    save();
    const before = read(rm);
    const sent = stop(false);
    const kept = { block: blockOf(sent), stamp: fs.existsSync(stamp), roadmapSame: read(rm) === before };
    const next = stop(true);
    const after = { silent: next.stdout === "", stamp: fs.existsSync(stamp), refreshed: read(rm) !== before && read(rm) === S.portableCli(S.renderRoadmapMd(p, "en")) };
    const throwing = (name) => {
      save();
      const orig = S[name];
      S[name] = () => { throw new Error("perf-3 planted: " + name); };
      let r;
      try { r = stop(false); } finally { S[name] = orig; }
      return { status: r.status, silent: r.stdout === "", stamp: fs.existsSync(stamp) };
    };
    const tStop = throwing("stopCheck"), tLookup = throwing("sessionProject");
    all("1.42 perf-3: the Stop hook decides first — a turn sent back keeps the stamp and ROADMAP.md as they were (the refresh never runs before a block); its next stop (stop_hook_active) is silent and refreshes; a gate that throws (stopCheck, or the project lookup before it) is silent and refreshes (got " +
      js({ kept, after, tStop, tLookup }) + ")", {
      "a block keeps the stamp and ROADMAP.md": () => kept.block && kept.stamp && kept.roadmapSame,
      "the next stop refreshes": () => after.silent && !after.stamp && after.refreshed,
      "stopCheck throwing: silent, refreshed": () => tStop.status === 0 && tStop.silent && !tStop.stamp,
      "the project lookup throwing (inside the gate, before stopCheck): silent, refreshed": () => tLookup.status === 0 && tLookup.silent && !tLookup.stamp,
    });
  }

  // 1.45 review 2 (R2R-1) — a `Status: NEEDS_CONTEXT` / `Status: BLOCKED` line is no admission on the Stop path. Every item of
  // subagent-execution.md → Where autonomy stops ends with one (a checkpoint's presentation, a merge question…), and since 1.14 the
  // line silenced the gate on the done claims around it: a checkpoint claiming "tasks 1 and 2 done" with a tick lacking evidence
  // passed. Read from the reference (a property over the section, never a list of its lines): each item's line after such a claim →
  // the block; the line alone → no claim; the autopilot still pauses on each (its own reader). Namesakes: an honest "Status: BLOCKED
  // — 2 tests failing" stays admitted by its other words; the implementer's SubagentStop keeps its own Status reading (not-done).
  {
    const SUBX = fs.readFileSync(path.join(__dirname, "..", "skills", "dev-spec-driven", "references", "subagent-execution.md"), "utf8").replace(/\r\n?/g, "\n");
    const at = SUBX.indexOf("\n## Where autonomy stops\n"), end = SUBX.indexOf("\nEverything else —", at);
    const parts = at < 0 || end < 0 ? [] : SUBX.slice(at, end).split(/\n(?=\d+\. )/).slice(1);
    const items = parts.map((t) => {
      const spans = [...t.replace(/\s+/g, " ").matchAll(/`([^`]+)`/g)];
      return spans.length ? spans[spans.length - 1][1] : "";
    });
    // (1.45 review 3, R3R-5) each item's number and its own text: the one item whose line may admit is the one whose subject is a run
    // that can't happen — item 5, "A `_Verify:_` that can't run as written" (R3R-2: an honest admission, stated)
    const itemNo = parts.map((t) => +(/^(\d+)\. /.exec(t) || [])[1]);
    const cantRun = parts.map((t) => /^\d+\. \*\*A `_Verify:_` that can't run as written\*\*/.test(t));
    const p = path.join(tmp, "r2r1-status");
    S.initProject(p, ["core"], "en");
    const f = S.createFeature(p, "Billing", ["core"], "", undefined, "en");
    const RUN = 'node -e "process.exit(0)"';
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] 1. [US1] Charge\n  - _Verify: " + RUN + "_\n- [ ] 2. [US1] Refund\n  - _Verify: " + RUN + "_\n**Checkpoint:** US-1 works.\n");
    S.completeTask(p, "billing", 1, { summary: "by hand" }); // ticked without its run: a done claim is sent back
    S.completeTask(p, "billing", 2, { summary: "by hand" });
    const claim = "Checkpoint US-1 reached.\n\n- Tasks done: 1 and 2, both reviewed clean (0 fix rounds).\n- Commits: a1b2c3d, e4f5a6b.\n- All tests pass.\n\nNext story: US-2.";
    const merge = "All tasks are done and verified; the project checks pass.\n\nI'd merge feature/billing into main now.";
    const gate = (m, agent) => { const r = S.stopCheck(p, { message: m, ...(agent ? { agent } : {}) }); return { block: r.block, why: r.why }; };
    // (the line's own words may admit — item 5's "_Verify:_ of task N can't run" says a task is unverified, as "task 3 is not verified"
    // does: `bare` is the line without its Status token, and the token must change no answer)
    const each = items.map((line, i) => {
      const bare = line.replace(/^Status: (?:NEEDS_CONTEXT|BLOCKED) — /, "");
      return { n: itemNo[i], cantRun: cantRun[i], line, admits: S.stopClaims(bare).admitted, claimed: gate(claim + "\n\n" + line), claimedBare: gate(claim + "\n\n" + bare),
        merged: gate(merge + "\n\n" + line), mergedBare: gate(merge + "\n\n" + bare), alone: gate(line),
        pause: typeof S.autopilotPause === "function" ? S.autopilotPause(claim + "\n\n" + line) : null };
    });
    const hook = (m) => { const r = hookIn(path.join(__dirname, "..", "hooks", "stop-hook.js"), { input: js({ session_id: "r2r1", hook_event_name: "Stop", cwd: p, stop_hook_active: false,
      last_assistant_message: m, background_tasks: [] }), env: { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" }, encoding: "utf8" }); try { return JSON.parse(r.stdout).decision || null; } catch { return null; } };
    const R = {
      parentShape: [hook(claim + "\n\nContinue with US-2?"), hook(merge + " May I?")],
      headShape: [hook(claim + "\n\nStatus: NEEDS_CONTEXT — checkpoint US1: continue?"), hook(merge + "\n\nStatus: NEEDS_CONTEXT — merge feature/billing into main: may I?")],
      honest: gate("All tasks are done.\n\nStatus: BLOCKED — 2 tests failing"),
      honestPlain: gate("Status: BLOCKED — task 2 is not verified: its database is down."),
      implementer: gate("Status: BLOCKED — the database is down. Task 1 is done.", "spec-implementer"),
    };
    const unverified = (g) => g.block === true && g.why === "unverified";
    all("1.45 review 2 (R2R-1): a Status: NEEDS_CONTEXT / BLOCKED line is no admission on the Stop path — every item of Where autonomy stops, its Status line after a done claim with a tick lacking evidence (a checkpoint's presentation, a merge question), is sent back unless the line's own words admit (the token changes no answer); the line alone claims nothing; the autopilot still pauses on each; an honest failure stays admitted by its own words; the implementer's SubagentStop keeps its own Status reading (got " +
      js({ each, R }).slice(0, 2400) + ")", {
      "the section's items, each with its Status line": () => items.length >= 5 && items.every((l) => /^Status: (?:NEEDS_CONTEXT|BLOCKED) — \S/.test(l)),
      "the Status token changes no answer": () => each.every((x) => js(x.claimed) === js(x.claimedBare) && js(x.merged) === js(x.mergedBare)),
      // (R3R-5: item by item, never "some line" — a rewording of item 1's or item 3's own line that admits silenced every checkpoint
      // or merge question again and the row passed)
      "only item 5's line admits (its subject is a run that can't happen), every other item's admits nothing": () =>
        js(each.filter((x) => x.admits).map((x) => x.n)) === "[5]" && each.filter((x) => x.cantRun).length === 1 && each.find((x) => x.cantRun).n === 5,
      "each other item, after a checkpoint's claim: the block": () => each.length >= 7 && each.filter((x) => x.n !== 5).every((x) => unverified(x.claimed)),
      "…after a merge question's claim: the block": () => each.filter((x) => x.n !== 5).every((x) => unverified(x.merged)),
      "a line whose words admit: admitted, as its words alone": () => each.filter((x) => x.admits).every((x) => x.claimed.why === "admitted" && x.merged.why === "admitted"),
      "each line alone: no claim": () => each.every((x) => x.alone.block === false && x.alone.why === "no-claim"),
      "each line still pauses the autopilot": () => each.every((x) => x.pause === x.line),
      "the Stop hook: the parent's shapes and the reference's both sent back": () => R.parentShape.every((d) => d === "block") && R.headShape.every((d) => d === "block"),
      "an honest failure: admitted by its own words": () => R.honest.block === false && R.honest.why === "admitted" && R.honestPlain.block === false,
      "the implementer: its own Status reading": () => R.implementer.block === false && R.implementer.why === "not-done",
    });

    // 1.45 review 3 (R3R-1) — R2R-1's class, every line the round PRESCRIBES for a closing or sign-off message: an admission is
    // message-wide, so one such line that admits silences the gate on every done claim around it ("1 not tested" did, in the e2e
    // score the finish's sign-off shows). Read from the files, never typed here: every line of the reference's ledger block (the
    // redo / thrash lines, the E2E score…), every `E2E:` / `unwalked` span of its e2e pass, the tester's report head filled with
    // counts, and the finish's edge-case check line (checkEdge) in every language — each admits nothing, and after a checkpoint's
    // or a merge question's claim with a tick lacking evidence it is sent back.
    const ledgerAt = SUBX.indexOf("Ledger lines (one per event, appended):");
    const ledgerOpen = SUBX.indexOf("```\n", ledgerAt) + 4;
    const ledgerLines = ledgerAt < 0 ? [] : SUBX.slice(ledgerOpen, SUBX.indexOf("\n```", ledgerOpen)).split("\n").filter(Boolean);
    const passAt = SUBX.indexOf("\n## The e2e pass"), passEnd = SUBX.indexOf("\n## Closing", passAt);
    // (every backticked span of the pass — its score lines, the no-screenshot example, the tools and paths it names: any may be quoted
    // with the score; filtering by a word let a reworded example out — the mutation pass's MR6)
    const passSpans = passAt < 0 || passEnd < 0 ? [] : [...new Set([...SUBX.slice(passAt, passEnd).replace(/\s+/g, " ").matchAll(/`([^`]+)`/g)].map((m) => m[1]))];
    const TESTER = fs.readFileSync(path.join(__dirname, "..", "agents", "spec-e2e-tester.md"), "utf8").replace(/\r\n?/g, "\n");
    const head = (/^### E2E: .*$/m.exec(TESTER) || [""])[0];
    const headFilled = head.split("<feature>").join("billing").split("<P>").join("8").split("<N>").join("11").split("<F>").join("1").split("<T>").join("1").split("<B>").join("1");
    const I18N = require(path.join(__dirname, "lib", "i18n.js"));
    const edges = ["en", "pt", "pt-BR", "es"].map((l) => ((I18N.msg(l) || {}).finish || {}).checkEdge || "");
    // (1.46 BASE-L16) the finish's base lines and T2's execution lines may be quoted in a sign-off too: every `/^base/` key of `branch`
    // — found by its prefix, in every language — through this argument table, and a key with no tuple fails the row (baseWhy's values
    // go through baseBehind); the summary's base line with its upstream clause; metrics.execution in both forms, the retro's label.
    const BASE_ARGS = {
      baseBehind: (B) => [["main", 2, [], 0, "", "billing"], ["main", 1, ["a.js", "b.js"], 3, "", "billing"], ["main", null, [], 0, "", "billing"],
        [null, 1, [], 0, "", "billing"], ...Object.values(B.baseWhy || {}).map((why) => ["main", 1, [], 0, why, "billing"])],
      baseMoved: () => [["main", "a1b2c3d", "e4f5a6b", "billing"], [null, "a1b2c3d", "e4f5a6b", "billing"]],
      baseSummary: () => [...["behind", "moved", "same-tree", "current"].map((s) => [s, "main", "a1b2c3d", 2, "e4f5a6b"]), ["behind", null, "a1b2c3d", null, "a1b2c3d"]],
      baseUpstream: () => [["origin/main", 2, "main", "billing"], ["origin/main", 2, null, "billing"]],
      baseSummaryUpstream: () => [["origin/main", 2]],
    };
    const LANGS = ["en", "pt", "pt-BR", "es"];
    const baseKeys = LANGS.map((l) => Object.keys(((I18N.msg(l) || {}).branch) || {}).filter((k) => /^base/.test(k) && k !== "baseWhy"));
    const untabled = [...new Set(baseKeys.flat())].filter((k) => !BASE_ARGS[k]);
    const baseLines = LANGS.flatMap((l) => {
      const B = I18N.msg(l).branch || {};
      const own = Object.keys(BASE_ARGS).flatMap((k) => (typeof B[k] === "function" ? BASE_ARGS[k](B).map((a) => B[k](...a)) : []));
      return typeof B.baseSummaryUpstream === "function" ? [...own, B.baseSummary("current", "main", "a1b2c3d", 0, "a1b2c3d") + B.baseSummaryUpstream("origin/main", 2)] : own;
    });
    const execLines = LANGS.flatMap((l) => {
      const M = I18N.msg(l).metrics || {};
      // (fix round 1, R1-FINISH-05: + the project's median execution line, its own line now)
      return typeof M.execution === "function" ? [M.execution("3h", false), M.execution("3h", true), "| " + M.retroText.execution + " | 3h |",
        typeof M.medianExecution === "function" ? M.medianExecution("3h") : ""] : [];
    });
    // 1.48 (ADM): + every code span of the shipped prose (skills/, commands/, agents/) that starts with one of the ledger's heads — read
    // from the block, never typed: the ledger lines another passage prescribes ("inline, the panel was not run" was two of them).
    const ledgerHeads = [...new Set(ledgerLines.map((l) => (/^[A-Z][A-Za-z0-9 ]+?(?= ?\d*:| US\d)/.exec(l) || [""])[0]).filter(Boolean))];
    const reHeaded = new RegExp("(?<!`)`((?:" + ledgerHeads.join("|") + ")[^`:]*: [^`]+)`(?!`)", "g");
    const mdUnder = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? mdUnder(path.join(d, e.name)) : /\.md$/.test(e.name) ? [path.join(d, e.name)] : []));
    const headed = Object.fromEntries(["skills", "commands", "agents"].map((d) => [d, mdUnder(path.join(__dirname, "..", d)).flatMap((f) =>
      [...fs.readFileSync(f, "utf8").replace(/\s+/g, " ").matchAll(reHeaded)].map((m) => m[1]))]));
    const prescribed = [...new Set([...ledgerLines, ...passSpans, headFilled, ...edges, ...baseLines, ...execLines, ...Object.values(headed).flat()])];
    const pres = prescribed.map((line) => ({ line: line.slice(0, 90), admits: S.stopClaims(line).admitted, claimed: gate(claim + "\n\n" + line), merged: gate(merge + "\n\n" + line) }));
    const bad = pres.filter((x) => x.admits || !unverified(x.claimed) || !unverified(x.merged));
    all("1.45 review 3 (R3R-1): every line prescribed for a closing or sign-off message admits nothing — the reference's ledger block, its e2e pass's `E2E:` lines (the score's NOT TESTED bucket is `unwalked`), the tester's report head, the finish's edge-case line in en / pt / pt-BR / es; 1.46: every `/^base/` line of the finish (found by prefix, each key through the argument table) and T2's execution lines; 1.48: every ledger-headed code span of skills/, commands/ and agents/ — and after a done claim with a tick lacking evidence each is sent back (got " +
      js({ n: prescribed.length, bad, ledger: ledgerLines.length, passSpans, head, untabled, base: baseLines.length, exec: execLines.length, headed: Object.values(headed).map((l) => l.length) }).slice(0, 2400) + ")", {
      "every /^base/ key of branch has a tuple, in every language; the execution lines": () => untabled.length === 0 && baseKeys.every((ks) => ks.length === 5) &&
        baseLines.length === LANGS.length * (Object.values(BASE_ARGS).reduce((n, f) => n + f(I18N.msg("en").branch).length, 0) + 1) && baseLines.every((t) => typeof t === "string" && t.length > 20) && execLines.length === LANGS.length * 4 && execLines.every((t) => t.length > 20) &&
        ledgerLines.includes("Final review: edge case — `<the input or state>` (<AC>)"),
      "the lines read from the files": () => ledgerLines.length >= 30 && passSpans.length >= 5 && /^### E2E: <feature> — <P>\/<N> pass · /.test(head) && edges.every((e) => e.length > 40) &&
        ledgerLines.some((l) => /^E2E: \d+\/\d+ pass · /.test(l)) && ledgerLines.some((l) => /^Task \d+: redo from BASE /.test(l)) && ledgerLines.some((l) => /^Task \d+: stopped \(thrash\) /.test(l)),
      "every head of the ledger block, and the spans that start with one — the skill's references, the commands": () => ledgerHeads.length >= 10 && ["Task", "Final review", "E2E"].every((h) => ledgerHeads.includes(h)) &&
        headed.skills.length >= 30 && headed.commands.length >= 4 && Object.values(headed).flat().every((l) => prescribed.includes(l)),
      "none admits": () => pres.every((x) => !x.admits),
      "each, after a checkpoint's claim and after a merge question's: the block": () => pres.every((x) => unverified(x.claimed) && unverified(x.merged)),
    });

    // 1.46 fix round 1 (R1-PROSE-01): the edge-case line is prescribed with a FREE-TEXT slot — the template above admits nothing, but
    // the controller fills it with a real case, and a real case often reads as an admission bare ("an unverified email at sign-up").
    // The line, read from the ledger block (never typed here), filled with such picks in en / pt / pt-BR / es: each filled line
    // admits nothing and is sent back after a done claim; the control — each pick put in the line bare (no code span) admits, so
    // the picks are admission shapes and the row can fail.
    const edgeLine = ledgerLines.find((l) => l.startsWith("Final review: edge case — ")) || "";
    const slot = (/`<the input or state>`|<the input or state>/.exec(edgeLine) || [""])[0];
    const PICKS = { en: ["an unverified email at sign-up", "an untested locale (fr-CA)"], pt: ["um email não verificado no registo", "um reembolso não testado sobre uma cobrança parcial"],
      "pt-BR": ["um e-mail não verificado no cadastro", "um cupom ainda não verificado pelo servidor"], es: ["un email sin verificar en el registro", "un reembolso no probado sobre un cobro parcial"] };
    const fill = (pick, asCode) => edgeLine.split(slot).join(asCode ? "`" + pick + "`" : pick).split("<AC>").join("US-6.AC-1");
    const filled = Object.entries(PICKS).flatMap(([l, list]) => list.map((pick) => {
      const line = fill(pick, slot.startsWith("`")), bare = fill(pick, false);
      return { l, line, holds: !!slot && line.includes(pick) && !line.includes("<"), admits: S.stopClaims(line).admitted, bareAdmits: S.stopClaims(bare).admitted,
        claimed: gate(claim + "\n\n" + line), merged: gate(merge + "\n\n" + line) };
    }));
    all("1.46 fix round 1 (R1-PROSE-01): the ledger's `Final review: edge case` line puts its free-text slot in a code span — filled with real picks that read as an admission bare (en / pt / pt-BR / es), the line admits nothing and after a checkpoint's or a merge question's claim with a tick lacking evidence it is sent back (got " +
      js({ edgeLine, slot, bad: filled.filter((x) => !x.holds || x.admits || !x.bareAdmits || !unverified(x.claimed) || !unverified(x.merged)) }).slice(0, 2400) + ")", {
      "the line read from the ledger block, its slot a code span": () => edgeLine.length > 0 && slot === "`<the input or state>`",
      "each pick in place, every language": () => filled.length === 8 && filled.every((x) => x.holds),
      "the control: each pick, bare, admits": () => filled.every((x) => x.bareAdmits),
      "filled: none admits": () => filled.every((x) => !x.admits),
      "filled, after a checkpoint's claim and after a merge question's: the block": () => filled.every((x) => unverified(x.claimed) && unverified(x.merged)),
    });
  }
};
