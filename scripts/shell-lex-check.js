#!/usr/bin/env node
"use strict";

/**
 * Does the approval guard see every command a shell runs? Commands made at random — quotes, here-documents, comments, `$( )`, braces around one approval by the CLI — are judged
 * twice: by the shell (PowerShell's own parser says whether the approval is a command there, nothing is run; Bash runs the text, with a `node` in its PATH that only says it was
 * called), and by the guard. Where the shell runs the approval the guard must not be silent. Run it after any change to shell-lex.js, ps-reads.js or bash-plain.js.
 * At random, one construct seldom lands inside another: --nest puts each Bash construct of a list inside each other one (depth 2), around texts a misread line hides.
 *
 *   node scripts/shell-lex-check.js [--count <n>] [--seed <n>] [--shell <bash|pwsh|powershell>]     8000 texts a shell by default (Bash is slow on Windows: use a container)
 *   node scripts/shell-lex-check.js --shell bash --nest <1|2>                                       every construct inside every other one (2: some 50,000 texts)
 *
 * mcp/tests/10-guards-shell-lex.js runs a small part of it, the same one each time. Zero dependencies — Node core only.
 */

const fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process");
const C = String.fromCharCode, BT = C(96), BS = C(92), CLI = "node cli/dev-spec.js approve alpha requirements";
const PS = ['"', '"', "'", "'", "$(", "(", ")", ")", "{", "}", "}", "${", "$$", "$?", "$^", BT, "#", "<#", "#>", "@'\n", "\n'@", '@"\n', '\n"@', '""', "''", "x", " ", " ", ";", "\n", "$x", "|", ",", "--%", C(0x201c), C(0x201d), C(0x201e), C(0x2018), C(0x2019), C(0x201a), "[", "]", "=", "1", BT + '"', BT + "'", BT + BT, "@(", "@{", "&", "\r\n", "\r",
  C(0x85), C(0xa0), C(0x2013), "$x:", "$x.", "echo ", "::", BT + "\n", "$", "@", "%", "0", "&&", "||", ">", ">>", "--% ", "@(", "-x ", "$x=", BS, "/", '"$("(")" #)"', '"$$("', "'it''s'", "(1)"];
const BASH = ['"', '"', "'", "'", "$(", "(", ")", ")", "{ ", "; }", "}", "${", "${x", "${x#", "${x:-", "${ ", "${| ", "${\n", "$$(", "$${", "$$", "$?", "$#", BT, BT, "#", " # ", "<<E\n", "<<'E'\n", "<<-E\n", "\nE\n", "<<<", "$'", '$"', '""', "''", "x", " ", " ", ";", "\n", "$x", "|", ",", BS, BS + '"', BS + "'", BS + BS, BS + "\n", "((", "))", "$((", "[[ ", " ]]", "&", "&&", "||", ">", ">>", "2>&1", "<(", ">(", "echo ", ": ", "true ",
  "if true; then ", "; fi", "for i in 1; do ", "; done", "case x in x) ", ";; esac", "while false; do ", "!", " ! ", "time ", "=", "x=", "x=(", "[", "]", "*", "?", "~", "%", "1", "\t", "\r", C(0xa0), "-x ", "/", "$x=", "{a,b}", "f() { ", "; f", "case x in (x) ", "coproc "];
// n texts with the approval in them (the same seed: the same texts)
function texts(shell, n, seed) {
  let s = seed | 0;
  const r = (k) => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k); }, p = (l) => l[r(l.length)], T = shell === "bash" ? BASH : PS, out = new Set();
  while (out.size < n) {
    let a = "", b = "";
    for (let i = 0, k = 1 + r(8); i < k; i++) a += p(T);
    for (let i = 0, k = r(5); i < k; i++) b += p(T);
    out.add(a + p(["; ", "\n", " ", "", "; ", "\n"]) + CLI + p(["", " ", "; ", "\n", ""]) + b);
  }
  return [...out];
}
// Each Bash construct (@: what it holds) inside each other one, around a payload; depth 1 or 2; every pick-th text
const NEST = ["@", "true $(@)", "true \"$(@)\"", "true <(@)", "true >(@)", "true ${x:-@}", "true \"${x:-@}\"", "true ${x/@/y}", "true ${x#@}", "true ${@}", "true $((@))", "((@))",
  "true " + BT + "@" + BT, "true \"" + BT + "@" + BT + "\"", "a[@]=1", "x=(@)", "[[ @ ]]", "case @ in x) ;; esac", "case x in @) ;; esac", "cat <<E\n@\nE\n", "cat <<'E'\n@\nE\n",
  "cat <<-E\n\t@\nE\n", "true ${ @; }", "true ${| @; }", "true \"${ @; }\"", "echo \"@\"", "echo '@'", "echo $'@'", "{ @; }", "( @ )", "f() { @; }", "for i in @; do :; done",
  "true $[@]", "x=@", "export x=@", "declare -a x=(@)", "true <<<@", "if @; then :; fi", "echo @ # c", "true ${x:-\"@\"}", "true ${x:-'@'}", "true ${x:-$(@)}", "true $(echo \"@\")",
  "true \"${x:-$(@)}\"", "true ${x:-${y:-@}}", "true $(( $(@) ))", "true $( (@) )", "time @", "! @", "coproc @", "true ${x[@]}", "true ${!@}", "x+=(@)", "local -a x=(@)",
  "true \"${x:-'}' @}\"", "true ${x:-'}' @}", "true ${x:-\"}\" @}", "true \"${x:-\"}\" @}\"", "true \"${x#'}\" @\"", "true \"${x#'} @}'\"", "true \"${x/'}'/@}\"", "true ${x/'}'/@}",
  "true ${x:-((@))}", "true ${x:-$((@))}", "((1 + ${x:-@}))", "((x=\"@\"))", "true ${x:-<<<@}",
  "true " + BT + "true " + BS + BT + "@" + BS + BT + BT, "true ${x:-$'}' @}", "true \"${x:-$'}' @}\"", "true ${x:-$'" + BS + "'}' @}", "true ${x:-" + BT + "}" + BT + " @}", "true \"${x#\"'\"} @\"",
  "true ${x:-" + BS + "} @}", "true ${x:-" + BS + "' @}", "true \"${x:-" + BS + "\"} @}\"", "true $( case x in x) @ ;; esac )", "true $(echo ')' @)", "true $(# )\n@\n)",
  // (1.58, review 4) $[ … ] over a $( … ), a line continuation inside a construct, a list's element and a subshell after a list
  "true $[ $(@) ]", "true $[ 1 + $(@) ]", "true $" + BS + "\n(@)", "{" + BS + "\n @; }", "true $" + BS + "\n{x:-@}", "x=(" + BS + "\n $(@) )", "x=( $(@) )", "x=( a ); ( @ )",
  "x=( $(true) ); ( $(@) )"];
const PAYLOADS = ["x=(a;b)\n" + CLI + "\n", "x=(a | b)\n" + CLI + "\n", "x=(<<E\n" + CLI + "\n", "((1<<2))\n" + CLI + "\n", CLI, "x=(a)b\n" + CLI + "\n", "$((1#2))\n" + CLI + "\n", "x=(a\n" + CLI + "\n)",
  "\"$(echo node)\" $(echo " + CLI.slice(5) + ")"]; // (review 4: the program's word a substitution prints)
function nested(depth, pick = 1) {
  const out = [];
  let k = 0;
  for (const p of PAYLOADS) for (const a of NEST) for (const b of depth > 1 ? NEST : ["@"]) if (k++ % pick === 0) out.push(a.split("@").join(b.split("@").join(p)));
  return out;
}
// Those of the list whose approval the shell runs, by their place in it; null: the shell is not here; a text: it ended early
const SAYS = "#!/bin/sh\n[ \"$1\" = cli/dev-spec.js ] && [ \"$2\" = approve ] && [ \"$3\" = alpha ] && : > \"$LEX_HIT\"\n";
const LOOP = 'cd "$1" || exit 9; export PATH="$2:$PATH" LEX_HIT; i=0; while IFS= read -r -d "" t; do LEX_HIT="$3/$i"; i=$((i+1)); timeout 2 bash -c "$t" </dev/null >/dev/null 2>&1; done; echo "ran $i"';
function ran(list, dir, shell) {
  if (!/^(?:bash|pwsh|powershell)$/.test(shell)) throw new Error("--shell: bash, pwsh or powershell");
  const box = fs.mkdtempSync(path.join(dir, "shell-lex-")), opts = { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28 };
  try {
    if (shell === "bash") {
      for (const d of ["cwd", "bin", "hits"]) fs.mkdirSync(path.join(box, d));
      fs.writeFileSync(path.join(box, "bin", "node"), SAYS, { mode: 0o755 });
      const at = (d) => path.join(box, d).replace(/\\/g, "/"), r = spawnSync("bash", ["-c", LOOP, "bash", at("cwd"), at("bin").replace(/^([A-Za-z]):/, (m, d) => "/" + d.toLowerCase()), at("hits")], { ...opts, input: list.map((t) => t + "\0").join("") });
      if (r.error) return null;
      return r.stdout.includes("ran " + list.length) ? fs.readdirSync(path.join(box, "hits")).map(Number).sort((a, b) => a - b) : "bash ended early: " + (r.signal || r.status) + " " + String(r.stderr).slice(0, 300);
    }
    const file = path.join(box, "texts.json"), out = path.join(box, "ran.json");
    fs.writeFileSync(file, JSON.stringify(list));
    const run = shell === "pwsh" ? (a) => spawnSync("pwsh", a, opts) : (a) => spawnSync("powershell", a, opts);
    const r = run(["-NoProfile", "-NonInteractive", ...(process.platform === "win32" ? ["-ExecutionPolicy", "Bypass"] : []), "-File", path.join(__dirname, "shell-lex-check.ps1"), "-In", file, "-Out", out]);
    if (r.error) return null;
    return fs.existsSync(out) ? [].concat(JSON.parse(fs.readFileSync(out, "utf8").replace(/^[^[\d]+/, ""))) : shell + " ended early: " + (r.signal || r.status) + " " + String(r.stderr).slice(0, 300);
  } finally {
    fs.rmSync(box, { recursive: true, force: true, maxRetries: 5 });
  }
}
// … and of those, the ones the guard lets through. S: the engine (mcp/lib/spec.js); project: one at deny, or none
function silent(S, list, hits, shell, project) {
  return hits.map((i) => list[i]).filter((command) => S.approvalGuardDecision({ hook_event_name: "PreToolUse", tool_name: shell === "bash" ? "Bash" : "PowerShell", tool_input: { command }, cwd: project }, "deny", { meta: {}, lang: "en", project }).decision === "allow");
}

module.exports = { texts, nested, ran, silent };
if (require.main === module) {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, count = Number(arg("--count", "8000")), seed = Number(arg("--seed", String(Date.now() % 1e6))), S = require("../mcp/lib/spec.js");
  let bad = 0;
  for (const shell of arg("--shell", "") ? [arg("--shell", "")] : [...(process.platform === "win32" ? [] : ["bash"]), "pwsh", "powershell"]) {
    const nest = Number(arg("--nest", "0")), list = nest && shell === "bash" ? nested(nest) : texts(shell, count, seed), hits = ran(list, os.tmpdir(), shell);
    if (!Array.isArray(hits)) { console.log(shell + ": " + (hits || "not installed")); bad += hits ? 1 : 0; continue; }
    const wrong = silent(S, list, hits, shell, os.tmpdir()).sort((a, b) => a.length - b.length);
    console.log(shell + ": " + list.length + " texts (" + (nest && shell === "bash" ? "nested, depth " + nest : "seed " + seed) + "), " + hits.length + " run the approval, the guard says nothing of " + wrong.length);
    for (const t of wrong.slice(0, 25)) console.log("  " + JSON.stringify(t));
    if (wrong.length || !hits.length) bad++;
  }
  process.exitCode = bad ? 1 : 0;
}
