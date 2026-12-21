"use strict";
// Guards and hooks — the approval guard, a path of .specs/ a command carries in a way no reading follows (1.58, shell-carried.js): asked about; and what it no longer asks about: a command whose every step only reads, git or the CLI held in a name.

const fs = require("fs");
const path = require("path");

// fixtures/state-carried.json: each class with its harmless neighbours ("B | …" Bash, "PS | …" PowerShell) and the decision at deny. Each was run for
// real (Bash 5 and PowerShell 7, in a container): the refused and the asked ones change the spec state — but those that need a program the container
// had not, and a call of a name never set —, the silent ones do not.
exports.run = async ({ ok, skip, S, tmp, hookIn, require, __dirname }) => {
  const js = JSON.stringify, AH = path.join(__dirname, "..", "hooks", "approval-hook.js"), E = require("./lib/engine/index.js");
  const p = path.join(tmp, "state-carried", "ws", "proj"), env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  fs.mkdirSync(p, { recursive: true });
  S.initProject(p, ["core"], "en", { approvalGuard: "deny" });
  S.createFeature(p, "alpha", ["core"], "", undefined, "en");
  for (const f of ["src/a.json", "src/b.js", "dist/b.txt", "x.json", "package.json"]) { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), "{}"); }
  const parts = (l) => /^(B|PS) \| ([\s\S]+)$/.exec(l).slice(1), input = (tool, command) => ({ session_id: "s", hook_event_name: "PreToolUse", cwd: p, tool_name: tool === "B" ? "Bash" : "PowerShell", tool_input: { command } });
  const decide = (tool, command, level = "deny") => S.approvalGuardDecision(input(tool, command), level, { meta: {}, lang: "en", project: p });
  const says = (d) => (d.decision === "allow" ? "silent" : d.decision);
  const hook = (tool, command) => { const r = hookIn(AH, { input: js(input(tool, command)), env, cwd: tmp }), m = /"permissionDecision"\s*:\s*"(\w+)"/.exec(r.stdout); return m ? m[1] : r.stdout || r.stderr ? "unparsed" : "silent"; };
  const groups = require(path.join(__dirname, "tests", "fixtures", "state-carried.json"));
  for (const [name, group] of Object.entries(groups)) for (const want of ["deny", "ask", "silent"]) {
    const list = group[want] || [];
    if (!list.length) continue;
    const wrong = list.map((l) => [says(decide(...parts(l))), l]).filter(([got]) => got !== want);
    // (the first of each through the hook itself: the same answer)
    const first = hook(...parts(list[0]));
    ok(!wrong.length && first === want, "1.58 carried — [" + want + "] " + name + " (" + list.length + " commands; wrong: " + js(wrong) + "; the hook: " + first + ")");
  }
  // …at ask, what is refused at deny is asked about, and what is asked about at deny still is
  {
    const rows = Object.values(groups).flatMap((g) => (g.deny || []).concat(g.ask || [])), wrong = rows.filter((l) => says(decide(...parts(l), "ask")) !== "ask");
    ok(!wrong.length, "1.58 carried — at level ask each of them is asked about (wrong: " + js(wrong) + ")");
  }
  // …the reason says what was seen, in the project's language, and gives no command
  {
    const all = ["en", "pt", "pt-BR", "es"].map((lang) => S.approvalGuardDecision(input("B", "xargs rm -rf <<< .specs"), "deny", { meta: {}, lang, project: p }));
    ok(all.every((d) => d.decision === "ask" && (d.actions || []).some((a) => a.why === "carried") && /\.specs/.test(d.reason || "")) && new Set(all.map((d) => d.reason)).size >= 3, "1.58 carried — asked about with a reason of its own in EN / PT / pt-BR / ES (got " + js(all.map((d) => (d.reason || "").slice(0, 90))) + ")");
  }
  // …a path of another project's, or one of no project: nothing is asked
  {
    const other = path.join(tmp, "state-carried", "ws", "other").replace(/\\/g, "/"), got = ["declare -A m=([a]=" + other + "/.specs); rm -rf \"${m[a]}\"", "xargs rm -rf <<< " + other + "/.specs"].map((c) => says(decide("B", c)));
    const own = ["xargs rm -rf <<< " + p.replace(/\\/g, "/") + "/.specs"].map((c) => says(decide("B", c)));
    ok(js(got) === js(["silent", "silent"]) && own[0] !== "silent", "1.58 carried — a path written from its drive: the project's own is asked about, another folder's is not (got " + js([got, own]) + ")");
  }
  // …how much the reading costs: twice the names, about twice the time (the same command on both sides, the best of three)
  {
    const time = (n) => { let best = Infinity; const c = Array.from({ length: n }, (_, i) => "declare -A m" + i + "=([a]=.specs); ").join("") + "ls \"${m1[a]}\""; for (let i = 0; i < 3; i++) { const t = process.hrtime.bigint(); decide("B", c); best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6); } return best; };
    time(50);
    const one = time(150), four = time(600);
    ok(four < one * 12 + 100, "1.58 carried — four times the names cost no more than in proportion (" + one.toFixed(0) + " ms, then " + four.toFixed(0) + " ms)");
    const cost = (tool, c) => { let best = Infinity; for (let i = 0; i < 3; i++) { const t = process.hrtime.bigint(); decide(tool, c); best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6); } return best; };
    const uses = (n) => "G=git; " + Array.from({ length: n }, (_, i) => "$G add .specs/a" + i + ".md; ").join(""), letters = (n) => "shopt -s extglob; mv a b; curl -" + "s".repeat(n) + "1; ls .specs", types = (n) => "[a]".repeat(n) + "x; Get-ChildItem .specs";
    for (const [what, tool, a, b] of [["letters of an option", "B", letters(12500), letters(50000)], ["types before a value", "PS", types(6), types(24)]]) {
      const x = cost(tool, a), y = cost(tool, b);
      ok(y < x * 6 + 100, "1.58 carried — four times the " + what + ": no more than in proportion (" + x.toFixed(0) + " ms, then " + y.toFixed(0) + " ms)");
    }
    // (the name's uses and sets are counted in one pass: a subscript's `]` looked for once, a long word never looked back over from each letter — each try
    // another text, the last one's answer being kept)
    const fresh = (c) => { let best = Infinity; for (let i = 0; i < 3; i++) { const t = process.hrtime.bigint(); decide("B", c + "\n#" + i); best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6); } return best; };
    const subs = (n) => "G=git; $G add .specs/a.md; echo " + "$G[".repeat(n), run = (n) => "a=git; $a add .specs/a.md; echo -" + "a".repeat(n), cli = (n) => "C=cli/dev-spec.js; node $C approve alpha requirements; echo " + "$C[".repeat(n);
    for (const [what, a, b] of [["uses of git held in a name", uses(200), uses(800)], ["subscripts after git held in a name", subs(2500), subs(10000)], ["letters after git held in a name", run(12500), run(50000)], ["subscripts after the CLI held in a name", cli(2500), cli(10000)]]) {
      const x = fresh(a), y = fresh(b);
      ok(y < x * 6 + 100, "1.58 carried — four times the " + what + ": no more than in proportion (" + x.toFixed(0) + " ms, then " + y.toFixed(0) + " ms)");
    }
  }
  // …git or the CLI held in a name: a way for the name to hold something else, or for the CLI to be used unseen, keeps the question
  {
    const held = require(path.join(__dirname, "tests", "fixtures", "held-names.json")), wrong = ["deny", "ask", "silent"].flatMap((w) => held[w].filter((l) => says(decide(...parts(l))) !== w));
    ok(!wrong.length, "1.58 carried — git or the CLI held in a name: asked about where the name may hold something else (" + (held.deny.length + held.ask.length + held.silent.length) + " commands; wrong: " + js(wrong) + ")");
  }
  // …a command's words by the closed list of what only reads (onlyReads): each class of what is none of it
  {
    const { reads, asked, not } = require(path.join(__dirname, "tests", "fixtures", "ps-reads.json")); // (asked: reads too, in a shape the reader leaves)
    const wrong = reads.filter((t) => !E.onlyReads(t, "ps")).concat(not.concat(asked).filter((t) => E.onlyReads(t, "ps")), reads.filter((t) => E.onlyReads(t, "bash")));
    ok(!wrong.length, "1.58 carried — a PowerShell command only reads where each of its steps is on the list (wrong: " + js(wrong) + ")");
    const deep = "(".repeat(30000) + "1" + ")".repeat(30000), long = "gc .specs/a.md; ".repeat(4000), t0 = process.hrtime.bigint(), ends = [E.onlyReads(deep, "ps"), E.onlyReads(long, "ps")], ms = Number(process.hrtime.bigint() - t0) / 1e6;
    ok(js(ends) === "[false,true]" && ms < 2000, "1.58 carried — the reader ends on a text nested without end, and reads 64 KB of steps in a moment (got " + js(ends) + ", " + ms.toFixed(0) + " ms)");
    // …and it splits a text as PowerShell does: its own parser judges what is taken of 150,000 commands put together wrong (scripts/ps-reads-check.js: millions)
    const C = require("../scripts/ps-reads-check.js"), label = "1.58 carried — what it takes for a read, PowerShell's own parser reads alike", texts = C.taken(E.onlyReads, C.seedsOf(), { tries: 150000, seed: 58 }).concat(reads);
    const got = ["pwsh", "powershell"].reduce((r, x) => r || C.judge(texts, tmp, x), null);
    if (got) ok(got.status === 0 && texts.length > 500, label + " (" + texts.length + " texts; " + got.out.trim().slice(0, 600) + ")");
    else skip(label, "no PowerShell is installed here");
  }
};
