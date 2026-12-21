"use strict";
// Guards and hooks — the approval guard reads a text as its shell does (1.58): Bash's (bash-plain.js — a list with what no list takes, a sum, `${ … }`, a blank of another
// kind, a name's element; the words a substitution prints where a command starts) and PowerShell's (ps-reads.js psPlain); the shells themselves judge random texts.

const fs = require("fs");
const path = require("path");

// fixtures/shell-lex.json: rows — by class, each with the decision at deny ("B | …" Bash).
exports.run = async ({ ok, skip, S, tmp, hookIn, require, __dirname }) => {
  const js = JSON.stringify, AH = path.join(__dirname, "..", "hooks", "approval-hook.js"), C = require("../scripts/shell-lex-check.js");
  const p = path.join(tmp, "shell-lex", "ws", "proj"), env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  fs.mkdirSync(p, { recursive: true });
  S.initProject(p, ["core"], "en", { approvalGuard: "deny" });
  S.createFeature(p, "alpha", ["core"], "", undefined, "en");
  const parts = (l) => /^(B|PS) \| ([\s\S]+)$/.exec(l).slice(1), input = (tool, command) => ({ session_id: "s", hook_event_name: "PreToolUse", cwd: p, tool_name: tool === "B" ? "Bash" : "PowerShell", tool_input: { command } });
  const decide = (tool, command) => { const d = S.approvalGuardDecision(input(tool, command), "deny", { meta: {}, lang: "en", project: p }); return d.decision === "allow" ? "silent" : d.decision; };
  const hook = (tool, command) => { const r = hookIn(AH, { input: js(input(tool, command)), env, cwd: tmp }), m = /"permissionDecision"\s*:\s*"(\w+)"/.exec(r.stdout); return m ? m[1] : r.stdout || r.stderr ? "unparsed" : "silent"; };
  const rows = require(path.join(__dirname, "tests", "fixtures", "shell-lex.json"));
  for (const [name, group] of Object.entries(rows)) for (const [want, list] of Object.entries(group)) {
    const wrong = list.map((l) => [decide(...parts(l)), hook(...parts(l)), l]).filter(([a, b]) => a !== want || b !== want);
    ok(!wrong.length, "1.58 shell lex — [" + want + "] " + name + " (" + list.length + " commands; wrong: " + js(wrong) + ")");
  }
  // …a reading added, none taken away: a text with nothing Bash takes otherwise has none; one that has gets the parts Bash runs
  {
    const E = require(path.join(__dirname, "..", "mcp", "lib", "engine", "index.js")), B = E.bashPlain || require(path.join(__dirname, "..", "mcp", "lib", "engine", "bash-plain.js")).bashPlain;
    const got = [B("git status && npm test"), B("x=(a b); echo ${x[0]}"), B("x=(a; b)\nrm x"), B("echo ${ rm x; }")];
    ok(js(got) === js([[], [], [["x=(a; b)\n", "rm x"]], [["echo $( rm x; )"]]]), "1.58 shell lex — what Bash runs, in its parts; nothing where it reads as the lexer does (got " + js(got) + ")");
  }
  // …once over a text: four times as long, no more than in proportion
  {
    const B = require(path.join(__dirname, "..", "mcp", "lib", "engine", "bash-plain.js")).bashPlain;
    const time = (t) => { let best = Infinity; for (let i = 0; i < 3; i++) { const t0 = process.hrtime.bigint(); B(t); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6); } return best; };
    const shapes = { lists: (n) => "x=(".repeat(n), sums: (n) => "((".repeat(n) + "1", subs: (n) => "$((".repeat(n), braces: (n) => "${".repeat(n), elements: (n) => "a[".repeat(n), heres: (n) => "cat <<E\n".repeat(n) + "${ x; }\n", runs: (n) => "${ ".repeat(n), blanks: (n) => ("a" + String.fromCharCode(13)).repeat(n) + "x=(" };
    for (const [what, text] of Object.entries(shapes)) { const a = time(text(2000)), b = time(text(8000)); ok(b < a * 10 + 40, "1.58 shell lex — four times the " + what + ": no more than in proportion (" + a.toFixed(1) + " ms, then " + b.toFixed(1) + " ms)"); }
    // (review 3's verdict) a sum in a sum in a sum… around a long text: each place blanked once — no more than one sum as long
    for (const [what, open, shut] of [["$((", "$((", "))"], ["$[", "$[", "]"]]) {
      const deep = open.repeat(190) + "#<".repeat(30000) + shut.repeat(190), flat = open + " ".repeat((open.length + shut.length) * 189) + "#<".repeat(30000) + shut;
      const a = time(flat), b = time(deep);
      ok(b < a * 10 + 40, "1.58 shell lex — " + what + " in " + what + " 190 deep, around 60,000 characters: no more than one sum as long (" + a.toFixed(1) + " ms, then " + b.toFixed(1) + " ms)");
    }
  }
  // …and the shells say so: texts made at random around an approval — where the shell runs it, the guard is not silent (scripts/shell-lex-check.js: tens of
  // thousands; a process of Windows' Bash takes a tenth of a second: few there). Bash elsewhere: each construct inside each other one too (--nest), a part of it
  for (const [shell, n] of [["bash", process.platform === "win32" ? 40 : 3000], ["pwsh", 2000], ["powershell", 2000]]) {
    const list = C.texts(shell, n, 58).concat(shell === "bash" && n > 100 ? C.nested(1).concat(C.nested(2, 50)) : []), hits = C.ran(list, tmp, shell), label = "1.58 shell lex — run by " + shell + ", an approval the guard sees";
    if (hits === null) { skip(label, shell + " is not installed here"); continue; }
    const wrong = Array.isArray(hits) ? C.silent(S, list, hits, shell, p) : [hits];
    ok(Array.isArray(hits) && (hits.length > 0 || n < 100) && !wrong.length, label + " (" + list.length + " texts, " + (Array.isArray(hits) ? hits.length : 0) + " run it; silent: " + js(wrong).slice(0, 900) + ")");
  }
};
