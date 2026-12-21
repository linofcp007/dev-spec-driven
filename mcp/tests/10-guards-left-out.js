"use strict";
// Guards and hooks — the approval guard, what a command only leaves out (1.58, left-out.js): a `find … -not -path './.specs/*'`, a `| grep -v .specs | xargs`, a Where-Object step — judged by the command without it, which does more; a real shell says that it does.

const fs = require("fs");
const path = require("path");

// fixtures/left-out.json: rows — by class, each with the decision at deny ("B | …" Bash, "PS | …" PowerShell) —, kept — texts the module takes nothing out of.
exports.run = async ({ ok, skip, S, tmp, hookIn, require, __dirname }) => {
  const js = JSON.stringify, AH = path.join(__dirname, "..", "hooks", "approval-hook.js"), C = require("../scripts/left-out-check.js");
  const p = path.join(tmp, "left-out", "ws", "proj"), env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  fs.mkdirSync(p, { recursive: true });
  S.initProject(p, ["core"], "en", { approvalGuard: "deny" });
  S.createFeature(p, "alpha", ["core"], "", undefined, "en");
  for (const f of ["src/a.json", "src/b.js", "dist/b.txt", "x.json", "package.json"]) { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), "{}"); }
  const parts = (l) => /^(B|PS) \| ([\s\S]+)$/.exec(l).slice(1), input = (tool, command) => ({ session_id: "s", hook_event_name: "PreToolUse", cwd: p, tool_name: tool === "B" ? "Bash" : "PowerShell", tool_input: { command } });
  const decide = (tool, command, level = "deny") => { const d = S.approvalGuardDecision(input(tool, command), level, { meta: {}, lang: "en", project: p }); return d.decision === "allow" ? "silent" : d.decision; };
  const hook = (tool, command) => { const r = hookIn(AH, { input: js(input(tool, command)), env, cwd: tmp }), m = /"permissionDecision"\s*:\s*"(\w+)"/.exec(r.stdout); return m ? m[1] : r.stdout || r.stderr ? "unparsed" : "silent"; };
  const { rows, kept } = require(path.join(__dirname, "tests", "fixtures", "left-out.json"));
  for (const [name, group] of Object.entries(rows)) for (const [want, list] of Object.entries(group)) {
    // (the engine's answer, and the hook's own: it judges the command, then the one without)
    const wrong = list.map((l) => [decide(...parts(l)), hook(...parts(l)), l]).filter(([a, b]) => a !== want || b !== want);
    ok(!wrong.length, "1.58 left out — [" + want + "] " + name + " (" + list.length + " commands; wrong: " + js(wrong) + ")");
  }
  const less = (l) => { const [t, c] = parts(l); return S.withoutLeftOut(c, t === "B" ? "bash" : "ps"); };
  {
    const wrong = kept.map((l) => [less(l), l]).filter(([t]) => t !== null);
    ok(!wrong.length, "1.58 left out — a text whose words are not told for sure, a test that does more than leave out, a reader that goes by how many or by place: nothing is taken out (" + kept.length + " commands; wrong: " + js(wrong) + ")");
    const got = ["B | find . -name '*.log' -not -path './.specs/*' -delete", "B | find . -name '*.log' | grep -v .specs | xargs rm", "PS | gci -Filter *.log | ? { $_.Name -ne '.specs' } | ri"].map(less);
    ok(js(got) === js(["find . -name '*.log'   -delete", "find . -name '*.log'  | xargs rm", "gci -Filter *.log  | ri"]) && [["", "cmd"], [" ".repeat(40000), "bash"]].every(([more, mode]) => S.withoutLeftOut("find . -name '*.log' -not -name x -delete" + more, mode) === null), "1.58 left out — the words dropped, and no other (got " + js(got) + ")");
  }
  // …a project elsewhere that guards nothing, and one at ask: the same commands
  {
    const all = Object.values(rows).flatMap((g) => (g.deny || []).concat(g.ask || [])), wrong = all.filter((l) => decide(...parts(l), "ask") !== "ask").concat(Object.values(rows).flatMap((g) => g.silent || []).filter((l) => decide(...parts(l), "ask") !== "silent"));
    ok(!wrong.length, "1.58 left out — at level ask: asked about, or let through, the same (wrong: " + js(wrong) + ")");
  }
  // …it reads a text once: four times as long, no more than in proportion
  {
    const time = (c, m) => { let best = Infinity; for (let i = 0; i < 3; i++) { const t = process.hrtime.bigint(); S.withoutLeftOut(c, m); best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6); } return best; };
    const shapes = { tests: ["bash", (n) => "find . -name '*.log' " + "-not -path './a/*' ".repeat(n) + "-delete"], greps: ["bash", (n) => "find . -name '*.log' " + "| grep -v .specs ".repeat(n) + "| xargs rm"], finds: ["bash", (n) => "find . -name '*.log' -not -name x -delete; ".repeat(n)], prunes: ["bash", (n) => "find . " + "-name x -prune -o ".repeat(n) + "-name '*.log' -print"], groups: ["bash", (n) => "find . " + "\\( ".repeat(n)], letters: ["bash", (n) => "find . -name " + "x*.".repeat(n)],
      steps: ["ps", (n) => "gci -Filter *.log " + "| where { $_.Name -ne '.specs' } ".repeat(n) + "| ri"], lists: ["ps", (n) => "gci -Filter *.log | where { $_.Name -ne '.specs' } | ri; ".repeat(n)], words: ["ps", (n) => "gci " + "-Filter *.log,".repeat(n) + "| where { $_.Name -ne '.specs' } | ri"], names: ["ps", (n) => "gci -Filter " + "*.log,".repeat(n) + "*.log | where { $_.Name -ne '.specs' } | ri"], lasts: ["ps", (n) => "gci -Filter *.log | where { $_.Name -ne '.specs' } | ri" + " -Force".repeat(n) + " x"], execs: ["bash", (n) => "find . -name '*.log' -not -name x " + "-exec rm {} + ".repeat(n)], scripts: ["bash", (n) => "find . -name '*.log' -not -name x -exec sed -i 's/" + "a\\/".repeat(n) + "x' {} +"], strings: ["ps", (n) => "'a' ".repeat(n) + "; gci -Filter *.log | where { $_.Name -ne '.specs' } | ri"], spaces: ["ps", (n) => "|" + " ".repeat(n) + "where"], ands: ["ps", (n) => "gci -Filter *.log | where { " + "$_.Name -ne '.specs' -and ".repeat(n) + "$_.Length } | ri"] };
    for (const [what, [mode, text]] of Object.entries(shapes)) { const a = time(text(100), mode), b = time(text(400), mode); ok(b < a * 10 + 40, "1.58 left out — four times the " + what + ": no more than in proportion (" + a.toFixed(1) + " ms, then " + b.toFixed(1) + " ms)"); }
  }
  // …and the shells say so: commands put together at random, each run beside the one without — no file of the state is among what it is given, and what it does is among what that one does (scripts/left-out-check.js: thousands; a process
  // of Windows' Bash takes a tenth of a second: few there)
  for (const [mode, shells, n] of [["bash", ["bash"], process.platform === "win32" ? 12 : 400], ["ps", ["pwsh", "powershell"], process.platform === "win32" ? 60 : 200]]) {
    const list = C.pairs(mode, n, 58), got = shells.reduce((r, x) => r || C.judge(list, tmp, x), null), label = "1.58 left out — run for real in " + (mode === "bash" ? "Bash" : "PowerShell") + ", a command does no more than the one without what it leaves out";
    if (got) ok(got.ran === n && got.some > n / 3 && !got.wrong.length, label + " (" + js(got).slice(0, 900) + ")");
    else skip(label, shells[0] + " is not installed here");
  }
};
