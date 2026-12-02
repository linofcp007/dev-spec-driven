"use strict";
// `done --run` under a POSIX shell (/bin/sh, --shell bash = Git Bash on Windows): the shell's own parse error is no red proof (sh-parse).

const fs = require("fs");
const path = require("path");
const MSG = require(path.join(__dirname, "..", "..", "mcp", "lib", "i18n.js")).msg; // a message checked against its i18n entry (1.30)
const { spawnSync } = require("child_process");

// 1.45 (GLEFT B1): an `_Expect: fail_` task whose _Verify:_ a POSIX shell cannot PARSE — `node <the test file>` (the slot read as a
// redirect: bash's "syntax error near unexpected token `newline'", exit 2), an unclosed quote — was ticked on the shell's parse error
// as its red proof: nothing on the line ran. done --run now asks the same shell (`-n`, noexec, after a control `exit 3` that must
// parse) and refuses it: couldNotRun "sh-parse", nothing recorded. cmd.exe and PowerShell have their twins (09-evidence-done-run-pwsh).
// Fails on 1.44.0: parseRefused and quoteRefused (ticked, "red run recorded"). Parity halves (pass there by construction): realRed,
// realRedirect, mustPassParse (no _Expect: fail_ → a failed run, as shipped), slotThenWords (`node --test <x> --x` parses — a
// run-time redirect failure, the stated namesake -n cannot see: bash records it red, dash's "cannot open" is could-not-run output).
// bashEnvNoVerdict (bash only): a VALID BASH_ENV that parses only once it runs (`shopt -s extglob`, then an extglob function) makes
// EVERY `bash -n -c` fail — the control gives no verdict and the real red is recorded; it fails without the control. Every other
// half's child env drops BASH_ENV / ENV (a maintainer's own extglob BASH_ENV would turn parseRefused into "no verdict → ticked").
// Mutations listed before the fixtures: MB1 the `_Expect: fail_` test dropped (mustPassParse), MB4 the verdict's `status === 0`
// inverted (realRed), MB5 no verdict → refuse (bashEnvNoVerdict), MB6 the refusal falls through and records (parseRefused's bytes),
// MB7 `-n` dropped (parseRefused: the control's `exit 3` → no verdict → ticked), MB8 the control dropped (bashEnvNoVerdict), MB9 the
// control's test inverted (parseRefused), MB10 the shell's name dropped from the message (the message half); MB2 (the `sh.posix`
// guard), MB3 (`sh.wsl`) and the 10 s timeout: equivalent under the control (stated, no row).
exports.run = async ({ all, skip, spawnAsync, tmp, require, __dirname }) => {
  const js = JSON.stringify;
  const S = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const win = process.platform === "win32";
  const posixArgs = win ? ["--shell", "bash"] : []; // the default /bin/sh off Windows
  const bare = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "BASH_ENV" && k !== "ENV"));
  const runJ = async (args, env) => {
    const r = await spawnAsync([...args, "--json"], { env: env || bare });
    let j = null;
    try { j = JSON.parse(r.stdout || ""); } catch { /* not one document */ }
    return { code: r.status, out: (r.stdout || "") + (r.stderr || ""), j };
  };
  const mk = (name, tasks) => {
    const p = path.join(tmp, "g145-posix-" + name);
    S.initProject(p, ["core"], "en");
    const f = S.createFeature(p, "Posix parse", ["core"], "", undefined, "en");
    fs.writeFileSync(path.join(f.dir, "tasks.md"), tasks);
    return { p, f, snap: () => fs.readFileSync(path.join(f.dir, "tasks.md"), "utf8") + fs.readFileSync(path.join(f.dir, ".state.json"), "utf8"),
      ev: () => JSON.parse(fs.readFileSync(path.join(f.dir, ".state.json"), "utf8")).evidence || {},
      done: (n) => /- \[x\] /.test(fs.readFileSync(path.join(f.dir, "tasks.md"), "utf8").split("\n").find((l) => l.includes("] " + n + ". ")) || "") };
  };
  // the message against its i18n entry: the shell's own text (`what`) and the shell's name are per shell and per locale — the
  // template split at two sentinels, the shell's name read back between them
  const msgParts = (cmd) => (typeof MSG("en").redGreen.shParseNotRed === "function" ? MSG("en").redGreen.shParseNotRed(cmd, "\u0001", "\u0002").split(/[\u0001\u0002]/)
    : ["(no shParseNotRed message)", "\u0003", "\u0003"]); // 1.44.0 has none: its halves fail, never throw
  const partsOf = (err, cmd) => {
    const [p0, p1, p2] = msgParts(cmd);
    if (typeof err !== "string" || !err.startsWith(p0) || !err.endsWith(p2) || !err.includes(p1)) return { shell: null, what: null };
    return { shell: err.slice(p0.length, err.indexOf(p1)), what: err.slice(err.indexOf(p1) + p1.length, err.length - p2.length) };
  };
  const RED = "  - _Expect: fail_\n";
  const T = {
    slot: "node <the test file>", quote: "node -e \"process.exit(1)", red: "node -e \"throw new Error('expected 1, got 2')\"",
    redirect: "node -e \"process.exit(1)\" < in.txt", slotWords: "node --test <the test file> --x",
  };
  const x = mk("main", "# Tasks\n\n" +
    "- [ ] 1. [US1] Write T-01 and watch it fail\n  - _Verify: " + T.slot + "_\n" + RED +
    "- [ ] 2. [US1] Write T-02 and watch it fail\n  - _Verify: " + T.quote + "_\n" + RED +
    "- [ ] 3. [US1] Write T-03 and watch it fail\n  - _Verify: " + T.red + "_\n" + RED +
    "- [ ] 4. [US1] Write T-04 and watch it fail\n  - _Verify: " + T.redirect + "_\n" + RED +
    "- [ ] 5. [US1] Must pass\n  - _Verify: " + T.slot + "_\n" +
    "- [ ] 6. [US1] Write T-06 and watch it fail\n  - _Verify: " + T.slotWords + "_\n" + RED);
  fs.writeFileSync(path.join(x.p, "in.txt"), "input\n");
  const s0 = x.snap();
  const r1 = await runJ(["done", x.f.slug, "1", "--run", ...posixArgs, "--project", x.p]);
  if (/no Git Bash was found/.test(r1.out)) {
    skip("1.45 (GLEFT B1): done --run — a POSIX shell's own parse error is no red proof", "no Git Bash on this Windows machine");
    skip("1.45 (GLEFT B1): a BASH_ENV that parses only once it runs gives no verdict", "no Git Bash on this Windows machine");
    return;
  }
  const r2 = await runJ(["done", x.f.slug, "2", "--run", ...posixArgs, "--project", x.p]);
  const s1 = x.snap();
  const r3 = await runJ(["done", x.f.slug, "3", "--run", ...posixArgs, "--project", x.p]);
  const r4 = await runJ(["done", x.f.slug, "4", "--run", ...posixArgs, "--project", x.p]);
  const r5 = await runJ(["done", x.f.slug, "5", "--run", ...posixArgs, "--project", x.p]);
  const r6 = await runJ(["done", x.f.slug, "6", "--run", ...posixArgs, "--project", x.p]);
  const ev = x.ev();
  const m1 = partsOf(r1.j && r1.j.error, T.slot), m2 = partsOf(r2.j && r2.j.error, T.quote);
  const named = (s) => (win ? /bash(?:\.exe)?$/i.test(s || "") : s === "/bin/sh");
  const refused = (r) => r.code === 1 && !!r.j && r.j.ok === false && r.j.expected === "fail" && r.j.couldNotRun === "sh-parse";
  const redRec = (r, n, code) => r.code === 0 && !!r.j && r.j.redRecorded === true && (ev[n] || {}).exitCode === code && (ev[n] || {}).expected === "fail" && x.done(n);
  all("1.45 (GLEFT B1): done --run under a POSIX shell (" + (win ? "--shell bash" : "/bin/sh") + ") — an _Expect: fail_ _Verify:_ the shell cannot parse (`node <the test file>`, an unclosed quote) is no red proof: refused (couldNotRun sh-parse, the shell named, its own line quoted), nothing recorded; a real red, a real redirect and the slot followed by more words keep 1.44's answer; a must-pass task's parse error is a failed run, as shipped (got " +
    js({ r1: [r1.code, r1.j && r1.j.couldNotRun, (r1.j && r1.j.error || r1.out).slice(0, 240)], r2: [r2.code, r2.j && r2.j.couldNotRun], r3: [r3.code, ev["3"] && ev["3"].exitCode], r4: [r4.code, ev["4"] && ev["4"].exitCode],
      r5: [r5.code, r5.j && r5.j.couldNotRun, ev["5"] && ev["5"].exitCode], r6: [r6.code, r6.j && r6.j.couldNotRun, ev["6"] && ev["6"].exitCode] }) + ")", {
    parseRefused: () => refused(r1) && !x.done(1),
    quoteRefused: () => refused(r2) && !x.done(2) && s1 === s0,
    message: () => named(m1.shell) && m1.shell === m2.shell && /\S/.test(m1.what || "") && /\S/.test(m2.what || "") && m1.what.length <= 200,
    realRed: () => redRec(r3, "3", 1),
    realRedirect: () => redRec(r4, "4", 1),
    mustPassParse: () => r5.code === 1 && !!r5.j && r5.j.couldNotRun === undefined && (ev["5"] || {}).exitCode !== 0 && (ev["5"] || {}).exitCode != null && !x.done(5),
    slotThenWords: () => !!r6.j && r6.j.couldNotRun !== "sh-parse" &&
      (((ev["6"] || {}).exitCode > 0 && redRec(r6, "6", ev["6"].exitCode)) || (r6.code === 1 && r6.j.couldNotRun === "output" && !ev["6"])),
  });

  // bashEnvNoVerdict: bash's startup file (BASH_ENV) is parsed under -n — a VALID one that parses only once it runs (`shopt -s
  // extglob`, then an extglob function) does not parse there, so the control's `exit 3` refuses: no verdict, the real red is recorded,
  // never refused quoting the startup file (hostileFixture: the premise, measured on Git Bash 5.3, Debian 12's bash 5.2, Debian 13's).
  // SHLVL is set as a terminal's shell has it: Debian's bash reads NO BASH_ENV when started with a piped stdin and no SHLVL (its
  // remote-shell heuristic — measured on bash 5.2.15: neither the run nor -n sourced it), so the container's bare env tested nothing.
  const bash = win ? S.resolveRunShell("bash", { gitExecPath: String(spawnSync("git", ["--exec-path"], { encoding: "utf8", windowsHide: true }).stdout || "").trim() }) : { shell: "bash" };
  const hasBash = !!bash.shell && !bash.error && spawnSync(String(bash.shell), ["-c", "exit 0"], { windowsHide: true, env: bare }).status === 0;
  if (!hasBash) { skip("1.45 (GLEFT B1): a BASH_ENV that parses only once it runs gives no verdict", "no bash here"); return; }
  const benv = path.join(tmp, "g145-posix-bashenv.sh");
  fs.writeFileSync(benv, "shopt -s extglob\nf() { ls !(x); }\n");
  const withEnv = { ...bare, SHLVL: "1", BASH_ENV: benv.split(path.sep).join("/") };
  const hostile = spawnSync(String(bash.shell), ["-n", "-c", "exit 3"], { windowsHide: true, env: withEnv }).status;
  const y = mk("bashenv", "# Tasks\n\n- [ ] 1. [US1] Write T-01 and watch it fail\n  - _Verify: " + T.red + "_\n" + RED);
  const rb = await runJ(["done", y.f.slug, "1", "--run", "--shell", "bash", "--project", y.p], withEnv);
  const evb = y.ev()["1"] || {};
  all("1.45 (GLEFT B1): a valid BASH_ENV that parses only once it runs (shopt -s extglob, then an extglob function) makes every `bash -n -c` fail — the control `exit 3` gives no verdict, so a real red is recorded, never refused quoting the startup file (got " +
    js([hostile, rb.code, rb.j && rb.j.couldNotRun, (rb.j && rb.j.error || "").slice(0, 160), evb.exitCode]) + ")", {
    hostileFixture: () => hostile !== 0 && hostile != null,
    bashEnvNoVerdict: () => rb.code === 0 && !!rb.j && rb.j.redRecorded === true && evb.exitCode === 1 && y.done(1),
  });
};
