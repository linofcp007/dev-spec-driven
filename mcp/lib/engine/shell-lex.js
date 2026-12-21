"use strict";

/**
 * dev-spec-driven engine — the approval guard's words and its shell lexer.
 * The tools and programs it knows by name (launchers, shells, writers, removers, readers), the one glob matcher (globMayName), the hook's
 * first check as the engine asks it (approvalCandidate), and a shell command's text cut into its simple commands, in Bash's, PowerShell's
 * and cmd.exe's syntax (shellCommandWords), scripts inside it too.
 * Split out of guards.js in 1.53, line for line (a file Semgrep reads within its time limit).
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const { approvalCommandMayBe, approvalPlain, mayShortIn, approvalMayBe, gitTickWrite, mayShortName } = require("../probe.js"); // load time
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let decodePwshEncoded, RE_CMD_UNI_BLANK, RE_UNI_BLANK; // approval.js
let psPlain; // ps-reads.js
let bashPlain; // bash-plain.js
let approvalProgram; // shell-git.js
let SHELL_VAR; // shell-files.js
let own; // core.js
function __link(E) { ({ bashPlain, decodePwshEncoded, psPlain, RE_CMD_UNI_BLANK, RE_UNI_BLANK, approvalProgram, SHELL_VAR, own } = E); }

// The approve-shaped MCP tools, under any server prefix (Claude Code: mcp__plugin_dev-spec-driven_spec-driven__spec_approve;
// a project server: mcp__spec-driven__spec_approve; any name a user registered the server under) or bare: probe.js RE_APPROVAL_MCP
// (spec_approve, spec_feature, spec_init and — 1.24 review 6 — spec_add_track), the approval hook's and hooks.json's list too.
// The tools that run a shell command (tool_input.command). Monitor — it runs its command in the Bash tool's
// shell (with the Bash permission rules), and `node cli/dev-spec.js approve …` through it went past a deny-level guard.
const APPROVAL_SHELL_TOOLS = new Set(["Bash", "PowerShell", "Monitor"]);
// the file-editing tools — a hand edit of a feature's approvals (.specs/**/.state.json) or of .specs/roadmap.json
// (the guard's own level, the project's gates) is a guard-down action like a shell write of it. MultiEdit: an older tool name.
const APPROVAL_EDIT_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]); // NotebookEdit (notebook_path): 1.25.1
// (1.46 X-1) every other MCP tool — whatever its name says: each string of its arguments (probe.js mcpPathArgs, no key list, no
// bound) is read as an Edit's path, guarded FILES only; another server's file tools by the verb in the tool's name (filesystem's
// write_file / move_file, Desktop Commander's edit_block … — probe.js isMcpFileTool over MCP_FILE_VERBS; dev-spec's own tools — spec_*,
// steering_scaffold, ears_validate, trace_check — never one) also cover .specs/ as a folder (a move / delete of it).
// The `unreadable` reasons that ask at both levels (never refused outright — it may be no approval at all): a form the lexer can't
// follow, a partial payload, a script fed to a shell out of sight, an unknown program run on .specs/ files, the hook's own
// failure past its pre-check, a projectDir the hook can't read. (The hook's deadline — why "timeout", 1.41.1 — is the hook's own ask:
// it never reaches a decision here.) (1.57) "background": what a call the after-check does not see may remove (approvalGuardDecision).
// (1.58) "carried": a path of .specs/ handed on in a way no reading follows (shell-carried.js); "runsHere": Bash 5.3's `${ cmd; }` (bash-plain.js);
// "redefined": a command name given a meaning no reading follows (approval.js redefines).
const APPROVAL_ASK_WHYS = ["unparsed", "partial", "fed", "specs-arg", "pathspec-file", "background", "carried", "runsHere", "redefined", "error", "project"];
// (The guarded files — .specs/roadmap.json, a .state.json below .specs/ and a harness-observed run log: hooks/observe-hook.js appends
// the runs Claude Code SAW to .specs/<f>/.execution/observed.jsonl, .specs/.execution/observed.jsonl for a project check, and an agent
// writing it forges observed evidence — are probe.js guardedFileOf's, read on the path's segments.)
// the tracks that carry a gate of their own — +tdd (test-plan, Phase 4's failing tests), +ai (eval-plan, the eval
// harness): turning one off drops that gate (gates.js phaseActive). No other built-in track or a pack adds a phase.
const APPROVAL_GATED_TRACKS = ["tdd", "ai"];
const APPROVAL_COMMAND_MAX = 64 * 1024; // characters of a shell command read (the hook's payload may be anything)
const APPROVAL_SHELL_DEPTH = 3; // nested scripts (bash -c "cmd /c \"…\"") read at most this deep
const RE_BASH_GROUP_WORD = /^(?:if|then|else|elif|do|while|until|!|time)$/; // (1.51) a Bash ( … ) after one of these is a subshell too
const APPROVAL_LEX_DEPTH = 32; // $( … ) / `…` / heredoc scripts lexed at most this deep (deeper: read as a plain subshell, segs.tooDeep says so)
// Words that may come before the CLI's script in the same simple command (a launcher, an env assignment, an option, a timeout, a
// shell keyword — `! node … approve`, the very line the deny reason suggests, run by the agent itself is still an approval).
const APPROVAL_WRAPPERS = new Set(["node", "nodejs", "bun", "deno", "npx", "bunx", "pnpx", "npm", "pnpm", "yarn", "sudo", "doas", "env", "nohup",
  "time", "exec", "command", "call", "start", "timeout", "nice", "ionice", "setsid", "stdbuf", "wsl", "xargs", "!", "if", "then", "else", "elif",
  "do", "while", "until", "winpty", "flock", // winpty, flock: 1.22 review
  // tracers, output buffers, bash's builtin / coproc, the TypeScript runners, nodemon, GNU parallel
  "strace", "ltrace", "unbuffer", "chronic", "builtin", "coproc", "tsx", "ts-node", "nodemon", "parallel", "valgrind", "caffeinate", "catchsegv"]);
// Wrappers whose first N plain words are theirs, not the program: flock <lockfile> <command>.
const APPROVAL_POSITIONALS = new Map([["flock", 1]]);
// Launchers that run a package's bin through a subcommand only: npm exec / npm x, pnpm dlx / pnpm exec, yarn dlx / yarn exec,
// bun x / bun run, deno run (`yarn dev-spec …` — the CLI named directly — is found as it is). Any other subcommand runs no bin.
const APPROVAL_SUBCOMMANDS = new Map([["npm", ["exec", "x"]], ["pnpm", ["dlx", "exec"]], ["yarn", ["dlx", "exec"]], ["bun", ["x", "run"]], ["deno", ["run"]]]);
// The launchers' options that take the NEXT word as their value (`sudo -u bob`, `exec -a name`, `node -r ./hook.js`); any other
// option is a switch (a value glued with = or attached — `-ubob` — is part of the option word).
const APPROVAL_OPTION_VALUES = new Map(Object.entries({
  sudo: "-u -g -p -C -D -r -t -U -T -R -h --user --group --prompt --close-from --chdir --role --type --other-user --command-timeout --chroot --host",
  doas: "-u -C",
  exec: "-a",
  env: "-u -C --unset --chdir",
  node: "-r --require --import --loader --experimental-loader -C --conditions --title --env-file --input-type --inspect-port --redirect-warnings --openssl-config --icu-data-dir --diagnostic-dir --report-dir",
  bun: "-r --preload --cwd -c --config --env-file --tsconfig-override",
  deno: "-c --config --import-map --location --seed --cert --env-file --lock -L --log-level",
  npx: "-p --package -c --call --cache --userconfig -w --workspace --prefix",
  npm: "-p --package -c --call --cache --userconfig -w --workspace --prefix -C",
  pnpm: "-C --dir --filter -F --package",
  yarn: "--cwd -p --package",
  timeout: "-s -k --signal --kill-after",
  nice: "-n --adjustment",
  ionice: "-c -n -p --class --classdata --pid",
  time: "-f -o --format --output",
  stdbuf: "-i -o -e --input --output --error",
  xargs: "-I -n -P -L -d -E -s -a --max-args --max-procs --delimiter --arg-file --max-lines --max-chars --eof --replace",
  wsl: "-d -u --distribution --user --cd --shell-type",
  flock: "-w --wait --timeout -E --conflict-exit-code -c --command", // -c: its script, read as one (APPROVAL_SHELLS)
  strace: "-o -e -p -s -u -E -P -I -b -S -X -a --output --signal --trace --attach --user --env", // 1.23 review 5
  ltrace: "-o -e -p -s -u -n -a -l --output --library",
  nodemon: "-x --exec -w --watch -e --ext -i --ignore -d --delay --signal --config",
  "ts-node": "-r --require -P --project -C --compiler -O --compiler-options -I --ignore --cwd",
  tsx: "--tsconfig --env-file -r --require --import",
}).map(([p, list]) => [p, new Set(list.split(" "))]));
APPROVAL_OPTION_VALUES.set("nodejs", APPROVAL_OPTION_VALUES.get("node"));
APPROVAL_OPTION_VALUES.set("pnpx", APPROVAL_OPTION_VALUES.get("npx"));
// Programs whose quoted argument is itself a script: bash -c "…", cmd /c "…", pwsh -Command "…", eval "…", Start-Process … "…",
// env -S "…", npx -c "…" — read in that program's syntax (cmd → cmd.exe, the PowerShell ones → PowerShell, the rest → Bash).
const APPROVAL_SHELLS = new Set(["bash", "sh", "zsh", "dash", "ksh", "fish", "cmd", "powershell", "pwsh", "eval", "iex", "invoke-expression",
  "start-process", "wsl", "su", "watch", "env", "npx", "pnpx", "npm", "pnpm", "yarn", "flock", "script", // flock / script -c "…": 1.22 review
  "trap"]); // trap '…' EXIT: 1.23 review 5
const APPROVAL_PS_SHELLS = new Set(["powershell", "pwsh", "iex", "invoke-expression", "start-process"]);
// The shells that run a heredoc / here-string fed to them as their script (`bash <<'EOF' … EOF`, `sh <<< "…"`).
const APPROVAL_STDIN_SHELLS = new Set(["bash", "sh", "zsh", "dash", "ksh", "fish", "cmd", "powershell", "pwsh", "wsl", "su"]);
const approvalShellMode = (prog) => (prog === "cmd" ? "cmd" : APPROVAL_PS_SHELLS.has(prog) ? "ps" : "bash");
const RE_DEVSPEC_WORD = /(?:^|[\\/])dev-spec(?:\.(?:[cm]?js|cmd|ps1|exe))?$/i;
// The guard's ONE glob matcher (devSpecGlob, shellSegReader, cliSubcommandGlob): a glob — * ? [set] [!set] [^set], an unclosed `[`
// itself — → (name) => does it match the WHOLE name?, or null: a set no RegExp reads (a range out of order, `[z-a]`). Never a RegExp
// built from the glob: a `*` per character made a run of `[^/\\]*` / `[\s\S]*` that a name it fails backtracked C(n + k, k) ways
// (1.41.1: `cli/` + 18 stars + `x approve; node … approve` took the approval hook past its 10 s timeout, and a hook past its timeout
// lets the call through). Building it is ONE pass over the glob, with no RegExp: each `[` looks for its `]` only while one is left
// after it (lastIndexOf, once — a run of `[` with none was a scan from each of them, quadratic: review 1 of 1.41.1, S1-F2), and a set's
// validity is read by hand (globSetValid). A name is then matched by a dynamic program over (token, position), linear in the tokens
// it reaches: each `?`, set or literal takes ONE code unit, so a glob that takes more than the name holds fails it at once (`consume`),
// and the program stops when no position is left alive — a name of n code units reads at most 2n + 2 tokens, whatever the glob's
// length; the token list is built on the first name that needs it (a set-heavy 48 K segment against `.specs` builds none: S1-F1). Each
// `?`, set and literal is the one-character RegExp the old builder made of it, made when the program first reaches it (`i`: case folded
// as RegExp folds it), so it matches what it matched. opts: star / any — the one-character RegExp `*` covers and `?` is; wild —
// characters that are a `*` too (SHELL_VAR, SHELL_ANY); noDot — a name starting with `.` never matches (Bash, dotglob off: the old
// `(?!\.)`). Stars in a row are one.
const GLOB_LITERALS = new Map(); // a literal character → its one-character RegExp (≤ one per UTF-16 code unit)
const GLOB_ANY = { any: true }; // globMayName's `?` token
const globOne = (src) => new RegExp("^" + src + "$", "i");
// A set's body glob[from, to) — a leading ! / ^ its negation — as the old builder's class read it: `\` and `]` were escaped, so it holds
// no escape of its own, and the RegExp grammar's ranges are code units: an atom, `-`, an atom (not the last two) is a range, invalid
// when it runs backwards. (10-guards-hooks-cost.js checks this reading against V8's on every body of up to 5 of the characters that
// matter.)
function globSetValid(glob, from, to) {
  let j = from + (glob[from] === "!" || glob[from] === "^" ? 1 : 0);
  while (j < to) {
    if (j + 2 < to && glob.charCodeAt(j + 1) === 45) {
      if (glob.charCodeAt(j) > glob.charCodeAt(j + 2)) return false;
      j += 3;
    } else j++;
  }
  return true;
}
// (globMayName.reads / shellPathFacts.reads — not enumerable, in-process only: the globs read and the paths read, the count
// 10-guards-hooks-cost.js keeps to see each segment's glob read once per path, never once per name asked)
const countReads = (fn) => Object.defineProperty(fn, "reads", { value: 0, writable: true, enumerable: false });
function globMayName(glob, opts) {
  globMayName.reads++;
  const isStar = (c) => c === "*" || (!!opts.wild && opts.wild.includes(c));
  const lastClose = glob.lastIndexOf("]");
  const setEnd = (i) => (glob[i] === "[" && i + 2 <= lastClose ? glob.indexOf("]", i + 2) : -1);
  let consume = 0; // the code units the glob takes at least
  for (let i = 0; i < glob.length; i++) {
    if (isStar(glob[i])) continue;
    const end = setEnd(i);
    if (end >= 0) {
      if (!globSetValid(glob, i + 1, end)) return null;
      i = end;
    }
    consume++;
  }
  let toks = null; // null: a star; "?" the any one; a one-character string a literal; else { set, re } — a set's class source
  const tokens = () => {
    const out = [];
    for (let i = 0; i < glob.length; i++) {
      const c = glob[i];
      if (isStar(c)) { if (out[out.length - 1] !== null) out.push(null); continue; }
      const end = setEnd(i);
      if (end >= 0) { out.push({ set: "[" + glob.slice(i + 1, end).replace(/^[!^]/, "^").replace(/[\\\]]/g, "\\$&") + "]", re: null }); i = end; }
      else out.push(c === "?" ? GLOB_ANY : c);
    }
    return out;
  };
  const test = (t, x) => {
    if (t === GLOB_ANY) return opts.any.test(x);
    if (typeof t === "string") {
      let re = GLOB_LITERALS.get(t);
      if (!re) GLOB_LITERALS.set(t, (re = globOne(t.replace(/[.+^${}()|[\\]/g, "\\$&")))); // (an unclosed `[`: itself)
      return re.test(x);
    }
    return (t.re || (t.re = globOne(t.set))).test(x);
  };
  return (name) => {
    const s = String(name), n = s.length;
    if (consume > n || (opts.noDot && s[0] === ".")) return false;
    if (!toks) toks = tokens();
    let cur = new Uint8Array(n + 1);
    cur[0] = 1;
    for (const t of toks) {
      const nxt = new Uint8Array(n + 1);
      let live = 0;
      for (let j = 0; j <= n; j++) {
        nxt[j] = t === null ? (cur[j] || (j > 0 && nxt[j - 1] && opts.star.test(s[j - 1])) ? 1 : 0) : j > 0 && cur[j - 1] && test(t, s[j - 1]) ? 1 : 0;
        live |= nxt[j];
      }
      if (!live) return false;
      cur = nxt;
    }
    return cur[n] === 1;
  };
}
countReads(globMayName);
// a glob that names the CLI's script (`node cli/dev-sp?c.js approve …` — the shell expands it) — its last
// path segment, read as a glob (* ? [set]), matches one of the script's names. Bounded: a word over 200 characters is no glob here.
const DEVSPEC_NAMES = ["dev-spec", "dev-spec.js", "dev-spec.cjs", "dev-spec.mjs", "dev-spec.cmd", "dev-spec.ps1", "dev-spec.exe"];
const DEVSPEC_GLOB = { star: /^[^/\\]$/, any: /^.$/ }; // `*` never crosses a separator; `?` is RegExp's `.`
function devSpecGlob(word) {
  const w = String(word);
  if (w.length > 200 || !/[*?[]/.test(w)) return false;
  const may = globMayName(w.replace(/^.*[\\/]/, ""), DEVSPEC_GLOB);
  return !!may && DEVSPEC_NAMES.some((n) => may(n));
}
const isDevSpecWord = (w) => RE_DEVSPEC_WORD.test(w) || devSpecGlob(w);
// A word that is only a substitution or a variable ($(which node), `…`, $NODE, ${NODE}, $env:NODE, %NODE%): an unknown launcher.
const RE_APPROVAL_VAR_WORD = /^(?:\$(?:\{[^{}]*\}|[A-Za-z_][\w:]*)|%\w+%)$/;
// …except cmd.exe named through its variable: `& $env:ComSpec /c "…"`, `%ComSpec% /c …`.
const RE_COMSPEC_WORD = /^(?:\$env:comspec|\$\{env:comspec\}|%comspec%)$/i;
// A shell command can run the CLI or write .specs/roadmap.json only if it names dev-spec or .specs — read with quotes, escapes and
// line continuations taken out (`dev\-spec`, `d'e'v-spec`, `dev`-spec`), PowerShell's / JavaScript's string joints too
// (`"cli/dev" + "-spec.js"`). Or a glob together with an approval word: the glob may name the CLI. The
// hook's own pre-check is the same test.
// or the files the guard stands on by name (`find . -name roadmap.json -delete`), or a glob / brace expansion that
// may name .specs (`.s*/road*.json`, `.spec?/…`) or stand beside a writer / remover (PowerShell's `Remove-Item * -Recurse` reaches
// .specs/). ONE test, the approval hook's pre-check too: probe.js approvalCommandMayBe (APPROVAL_CANDIDATE_TESTS, on the plain text) —
// a linear scan: the dot-glob regex it replaced rescanned a run of `=.=.…` from every start, and a hook past its timeout lets the call
// through (review 8). The hook adds any encoded-looking pwsh call (a superset); here the decoded script is read.
// …and a PowerShell -EncodedCommand / -ec / -e value whose decoded script names dev-spec (`powershell -enc <base64>`).
const RE_PWSH_ENCODED = /(?:^|\s)[-/]e[a-z]*\s+([A-Za-z0-9+/]{8,}={0,2})(?=\s|$)/gi;
const approvalCandidate = (text) => approvalCommandMayBe(text) || approvalEncodedMayBe(text, approvalCommandMayBe);
const approvalEncodedMayBe = (text, test) => {
  const t = approvalPlain(text);
  if (!/powershell|pwsh/i.test(t)) return false;
  let n = 0;
  for (const m of t.matchAll(RE_PWSH_ENCODED)) {
    if (++n > 8) break;
    const s = decodePwshEncoded(m[1]);
    if (s && test(s)) return true;
  }
  return false;
};
// …as a decision reads a path on `win` (approvalGuardDecision's opts.win — the platform's by default, where approvalMayBe's own 8.3
// test already holds): an 8.3 alias of a guarded name makes it a candidate there too.
const approvalCandidateOn = (text, win) => approvalCandidate(text) || (win === true && mayShortIn(approvalPlain(text)));
// …and the test before 1.49: a nested script only the wider one takes is read all the same, but leaves nothing behind (shellApprovalActions).
const approvalReadBefore = (text, win) => {
  const t = approvalPlain(text);
  return approvalMayBe(t) || gitTickWrite(text) || (win === true && mayShortName(t)) || approvalEncodedMayBe(text, (s) => approvalMayBe(approvalPlain(s)));
};
// fail closed: the programs whose arguments are only text or files read — a simple command run by one of
// them never runs the CLI (`echo dev-spec approve x`, `git commit -m "…approve…"`, `grep -r "dev-spec.js approve" .`).
const APPROVAL_TEXT_PROGRAMS = new Set(["echo", "printf", "print", "git", "gh", "grep", "egrep", "fgrep", "rg", "ag", "ack", "findstr",
  "select-string", "sls", "cat", "type", "gc", "get-content", "less", "more", "head", "tail", "bat", "write-host", "write-output",
  "write-error", "write-verbose", "write-warning", "out-host", "man", "which", "where", "whereis", "ls", "dir", "gci", "get-childitem",
  "tree", "code", "vim", "vi", "nvim", "nano", "notepad", "emacs", "wc", "diff", "cmp", "jq", "sort", "uniq", "touch", "test", "[",
  "true", "false", ":", "read", "curl", "wget", "stat", "file", "realpath", "readlink", "basename",
  "dirname", "test-path", "resolve-path", "get-item", "gi", "measure-object", "format-list", "fl", "format-table", "ft"]);
// The JavaScript runtimes that read their script from stdin with `-` (`cat cli/dev-spec.js | node - approve …`).
const APPROVAL_STDIN_RUNTIMES = new Set(["node", "nodejs", "bun"]);
// .specs/ itself as a path (a folder a remover / mover / git restore names).
const RE_SPECS_DIR = /(?:^|[\\/])\.specs[\\/]*$/i;
// The programs whose operands are written (each one) — + sponge, dos2unix / unix2dos (in place), the PowerShell
// file cmdlets read by their parameters (shellSegOps).
const APPROVAL_WRITERS_ANY = new Set(["tee", "truncate", "rm", "unlink", "shred", "del", "erase", "remove-item", "ri", "set-content", "sc",
  "add-content", "ac", "out-file", "clear-content", "clc", "new-item", "ni", "mv", "move", "move-item", "mi", "ren", "rename", "rename-item",
  "rni", "dd", "sponge", "dos2unix", "unix2dos", "tee-object", "export-csv", "epcsv", "export-clixml"]);
// Deleting .specs/ or moving it away takes roadmap.json with it (the guard reads a missing file as off).
const APPROVAL_REMOVERS = new Set(["rm", "rmdir", "rd", "del", "erase", "remove-item", "ri", "unlink"]);
const APPROVAL_MOVERS = new Set(["mv", "move", "move-item", "mi", "ren", "rename", "rename-item", "rni"]);
const APPROVAL_WRITERS_TARGET =new Set(["cp", "copy", "copy-item", "cpi", "install", "ln", "rsync", "xcopy", "robocopy", "scp"]); // the LAST path is written
const APPROVAL_WRITERS_INPLACE = new Set(["sed", "perl", "ruby"]); // with -i / --in-place
// the other programs that write the files they name — editors run with their commands (ed, ex, vim -c …), awk -i
// inplace, the downloaders' output files (curl -o, wget -O / -P), the archivers' extraction folders and members (tar -x -C, unzip -d,
// 7z x -o, Expand-Archive), patch, sort -o, uniq's output, iconv -o, xxd's output, zip's archive — and the link makers (ln, mklink,
// New-Item -ItemType SymbolicLink / Junction / HardLink, subst, junction, fsutil hardlink, mount --bind).
const APPROVAL_WRITERS_OTHER = new Set(["ed", "red", "ex", "vi", "vim", "nvim", "view", "awk", "gawk", "mawk", "nawk", "curl", "wget", "tar", "bsdtar",
  "unzip", "7z", "7za", "7zr", "expand-archive", "patch", "sort", "uniq", "iconv", "xxd", "zip", "base64", "mklink", "subst", "junction", "fsutil",
  "mount", "git", "find", "cd", "chdir", "pushd", "popd", "sl", "set-location", "push-location", "pop-location"]);
// fail closed: the programs known to only READ the files they name (beyond the text-only ones) — interpreters (their
// inline scripts are a known limit), JSON / text tools, checksums, PowerShell's readers. Any OTHER program run on .specs/ itself,
// roadmap.json, a .state.json or an observed log — a glob or a variable that may be one — asks (`unreadable`, why "specs-arg").
const APPROVAL_READERS = new Set(["node", "nodejs", "bun", "deno", "python", "python3", "py", "pypy", "pypy3", "php", "lua", "jq", "yq", "gojq", "jless",
  "fx", "cut", "tr", "od", "hexdump", "md5sum", "sha1sum", "sha224sum", "sha256sum", "sha384sum", "sha512sum", "shasum", "cksum", "b2sum", "md5",
  "nl", "column", "fold", "fmt", "strings", "tac", "rev", "paste", "join", "comm", "expand", "unexpand", "pr", "look", "split", "csplit", "du", "df",
  "open", "xdg-open", "explorer", "start", "invoke-item", "ii", "certutil", "npm", "npx", "pnpm", "yarn", "make", "for", "in", "case", "select",
  "do", "done", "esac", "while", "until", "if", "then", "else", "elif", "fi", "function", "return", "exit", "export", "declare", "local", "readonly",
  "typeset", "set", "unset", "shift", "wait", "sleep", "chmod", "chown", "attrib", "icacls", "touch", "mkdir", "md"]);
const RE_PS_READER = /^(?:get|select|where|foreach|measure|format|out-string|out-null|out-host|write|convertfrom|convertto|test|resolve|join|split|compare|sort|group|import|show|find|search|read|wait|trace|start-sleep)(?:-|$)|^[%?]$/;

// $'…' (Bash ANSI-C quoting): the escape after the backslash at s[k] → { text, end } (end: the index after it). Bounded reads.
const ANSI_C_ESCAPES = { a: "\x07", b: "\b", e: "\x1b", E: "\x1b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v", "\\": "\\", "'": "'", '"': '"', "?": "?" };
function ansiCEscape(s, k) {
  const c = s[k];
  if (c === undefined) return { text: "\\", end: k };
  if (own(ANSI_C_ESCAPES, c)) return { text: ANSI_C_ESCAPES[c], end: k + 1 };
  let m;
  if (c === "x" && (m = /^[0-9A-Fa-f]{1,2}/.exec(s.slice(k + 1, k + 3)))) return { text: String.fromCharCode(parseInt(m[0], 16)), end: k + 1 + m[0].length };
  if ((c === "u" || c === "U") && (m = (c === "u" ? /^[0-9A-Fa-f]{1,4}/ : /^[0-9A-Fa-f]{1,8}/).exec(s.slice(k + 1, k + 9)))) {
    const cp = parseInt(m[0], 16);
    return { text: cp <= 0x10ffff ? String.fromCodePoint(cp) : "", end: k + 1 + m[0].length };
  }
  if ((m = /^[0-7]{1,3}/.exec(s.slice(k, k + 3)))) return { text: String.fromCharCode(parseInt(m[0], 8) & 0xff), end: k + m[0].length };
  if (c === "c" && k + 1 < s.length) return { text: String.fromCharCode(s.charCodeAt(k + 1) & 0x1f), end: k + 2 };
  return { text: "\\" + c, end: k + 1 };
}
const PS_ESCAPES = { 0: "\0", a: "\x07", b: "\b", e: "\x1b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v" }; // "`n" in a PowerShell string

// A shell command → its simple commands: each a list of words (quotes and escapes removed) carrying `raw` (the same words with a
// Bash backslash kept — `node C:\x\cli\dev-spec.js` names the CLI in either spelling), `redirs` (the targets of its redirections,
// never words: `>log node cli/dev-spec.js approve …` still runs the CLI) and `herestrings` (`<<< "…"` words). `mode` = the shell
// that reads it (the tool: Bash / PowerShell; a nested script: its program's):
//  bash — '…' literal; "…" escapes \ " $ ` and a newline; $'…' ANSI-C escapes; outside quotes \x is x and \⏎ continues the line;
//         $( … ) and `…` are commands of their own (also inside "…" and an unquoted heredoc); a heredoc body (<<WORD, <<-WORD,
//         <<'WORD', <<"WORD", up to its terminator line) is data — read only for its $( ) / `…` when WORD is unquoted, or as a
//         whole script when the command is a shell (`bash <<'EOF'`); # at the start of a word starts a comment.
//  ps   — PowerShell: '…' literal ('' is a quote); in "…" and outside quotes the backtick escapes (`⏎ continues the line), "" is
//         a quote; $( … ) is a command; @'…'@ / @"…"@ here-strings are data ($( ) read in @"…"@); # and <# … #> are comments.
//  cmd  — cmd.exe: "…" literal, ^ escapes outside quotes (^⏎ continues the line), no ' quoting.
// Separators outside quotes: newline ; & | ( ) { }. One pass: a substitution is read by a nested call that returns where it ended
// (a backtick body at most twice), bounded by APPROVAL_LEX_DEPTH; nothing is evaluated.
function shellCommandWords(cmd, mode, uni) {
  const segs = [];
  segs.uni = uni === true; // (1.51) the approval reading: a blank only PowerShell / cmd.exe split words at is a blank (RE_UNI_BLANK)
  segs.edit = uni === false; // (the edit guard's reading — shellApprovalActions with collect: a heredoc a shell sources read as in 1.50)
  // (1.58) a text that hangs on what this lexer reads otherwise than its shell does: first in plain spelling, as that shell takes it (ps-reads.js psPlain: texts, each the whole
  // of it; bash-plain.js bashPlain: each in the parts Bash runs it in), then as it is — each reading from where the command starts (anew: shellApprovalActions)
  const text = String(cmd), shell = mode === "ps" || mode === "cmd" ? mode : "bash", plain = shell === "ps" ? psPlain(text).map((t) => [t]) : shell === "bash" ? bashPlain(text) : [];
  for (const parts of plain.concat([[text]])) {
    const at = segs.length;
    for (const t of parts) shellLexList(t, 0, shell, segs, false, 0);
    if (at && segs[at]) segs[at].anew = true;
  }
  // (1.50) openList → listNext: the simple command that may be the rest of this one's list (psLists)
  segs.forEach((sg, i) => { if (sg.openList && segs[i + 1]) { sg.listNext = segs[i + 1]; segs[i + 1].listTail = true; segs[i + 1].listPrev = sg; } });
  // (1.50) cmd.exe's `;` → semiNext: the words after it; a ( … ) → the simple commands in it (psGroup: from, the list, its depth), and
  // each of those its innermost one (groupOf)
  segs.forEach((sg, i) => { if (sg.semi && segs[i + 1]) { sg.semiNext = segs[i + 1]; segs[i + 1].semiTail = true; } });
  if (segs.aside) { const at = new Map(); for (const [a, b] of segs.aside) { at.set(a, (at.get(a) || 0) + 1); at.set(b, (at.get(b) || 0) - 1); } let n = 0; segs.forEach((sg, i) => { n += at.get(i) || 0; if (n > 0) sg.aside = true; }); } // (1.57)
  const open = Object.create(null);
  segs.forEach((sg, i) => {
    const st = open[sg.lex] || (open[sg.lex] = []);
    // (1.51) the first simple command after a ( … ) closed, in its opener's statement — not piped, no statement end between (low) — is that
    // command's rest (cont / contOf: a path in parentheses with the parameters after it — the lexer starts a simple command after the `)`)
    // (review 4) a group a statement ended at or below closed too — `x=( … ); ( … )`: the second ( … ) is a subshell, not in x's list
    while (st.length && (!(sg.depth > st[st.length - 1].depth) || sg.low <= st[st.length - 1].depth)) { const o = st.pop(); if (sg.depth === o.depth && !(sg.low <= o.depth) && !sg.pipeFrom) { o.cont = sg; sg.contOf = o; } }
    if (st.length) sg.groupOf = st[st.length - 1];
    if (sg.openParen) { sg.list = segs; sg.from = i + 1; st.push(sg); }
  });
  return segs;
}
// The first word that is the program run (after launchers, their options and values, env assignments, timeouts, shell keywords,
// an unknown substitution / variable) → its index, or -1. A launcher that needs a subcommand (npm exec) returns the word that
// stands where the subcommand should be when it is another one (`npm run …` → "run": no bin run).
function programAt(words, raw) {
  let prog = null, sub = null, positional = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (RE_COMSPEC_WORD.test(w) && !positional && !sub) return i; // cmd.exe through its variable (approvalProgram reads it as cmd)
    if (w === "" || RE_APPROVAL_VAR_WORD.test(w)) continue;
    if (w.startsWith("-")) {
      const vals = prog ? APPROVAL_OPTION_VALUES.get(prog) : null;
      if (vals && vals.has(w)) i++;
      continue;
    }
    if (positional > 0) { positional--; continue; } // flock's lock file
    if (sub) {
      const need = sub;
      sub = null;
      if (need.includes(w.toLowerCase())) continue;
      return i;
    }
    if (/^[A-Za-z_]\w*=/.test(w) || /^\d+(?:\.\d+)?[smhd]?$/.test(w)) continue;
    const p = approvalProgram(w);
    if (APPROVAL_WRAPPERS.has(p) && !isDevSpecWord(w) && !isDevSpecWord((raw && raw[i]) || "")) {
      prog = p;
      sub = APPROVAL_SUBCOMMANDS.get(p) || null;
      positional = APPROVAL_POSITIONALS.get(p) || 0;
      continue;
    }
    return i;
  }
  return -1;
}
// A simple command's shell (the program, when it is one that runs a heredoc / here-string fed to it) → its lexer mode, else null.
function stdinShellMode(words, raw, edit) {
  const k = programAt(words, raw);
  const p = k >= 0 ? approvalProgram(words[k]) : "";
  // (1.51) `source /dev/stdin` / `. /dev/stdin`: the shell itself runs what it is fed (what it sets lasts) — not in the edit guard's
  // reading, which reads it as 1.50 did (review 1, R1-PRE-02: an unquoted heredoc's substitutions, below)
  if (!edit && (p === "source" || p === ".") && /^(?:\/dev\/stdin|\/dev\/fd\/0|\/proc\/self\/fd\/0)$/.test(words[k + 1] || "")) return "bash";
  return APPROVAL_STDIN_SHELLS.has(p) ? approvalShellMode(p) : null;
}
// (1.52, for removedFolders alone) a substitution whose output is the folder the command runs in, or a variable's value — and a word with each
// substitution's output put in its place (outs: position, text, …): SHELL_VAR where it is out of sight
const RE_HERE_COMMAND = /^\s*\(?\s*(?:pwd(?:\s+-[LPW])?|get-location|gl|\$\{?pwd\}?)\s*\)?(?:\.(?:provider)?path)?\s*$/i;
const RE_VAR_ALONE = /^\s*\$[A-Za-z_]\w*(?:\.\w+)?\s*$/;
const RE_RM_DEEP = /^-(?!-)\w*r|^--r/i, RE_RM_VAR = /^[$%][^\/\\]*$/; // (1.52) a recursive rm's switch; a word that is a variable, no path behind it
const outsIn = (w, outs) => { let out = "", at = 0; for (let i = 0; i < outs.length; i += 2) { out += w.slice(at, outs[i]) + outs[i + 1]; at = outs[i]; } return out + w.slice(at); };
// (1.53) The last command of a substitution lexed at segs[at …] (level lex) where it is one pipeline — its output that command's —, else null
function onePipeline(segs, at, lex) {
  const own = segs.slice(at).filter((x) => x.lex === lex);
  let x = own.length ? blockOwner(own[own.length - 1], 0, segs) : null;
  const last = x;
  while (x && x.pipeFrom) x = blockOwner(x.pipeFrom, x.brace || 0, segs);
  return x && x === own[0] ? last : null;
}
// (1.53) The simple command that opened the PowerShell { … } a segment stands in, at the brace level asked (`… | Where-Object { … } | x`: what the
// second pipe takes is Where-Object's); the segment itself where it stands in none
function blockOwner(seg, level, segs) {
  if (!(seg.brace > level)) return seg;
  let j = seg.idx;
  while (j >= 0 && !(segs[j].lex === seg.lex && segs[j].brace === level)) j--;
  return j >= 0 && segs[j].openBrace ? segs[j] : null;
}
const RE_PS_JOB = /^(?:start-(?:thread)?job|sajb|-asj(?:o|ob)?)$/i;
// The lexer (see shellCommandWords): reads s from `start` — to its end, or, inSub, to the `)` closing a `$(` (its index is
// returned) — pushing every simple command it finds (nested ones too) into segs.
function shellLexList(s, start, mode, segs, inSub, depth) {
  const bash = mode === "bash", ps = mode === "ps", cmdm = mode === "cmd";
  let words = [], raws = [], redirs = [], herestrings = [], segDocs = [], writes = [], procs = [], stdinRedir = false, muted = false;
  let cur = "", raw = "", has = false, quoted = false, redir = null, paren = 0, arith = 0, groups = []; // arith: the paren level inside (( … )); groups: (1.51) where each ( … ) began
  // (1.50, review 2; review 3, R3-GUARD-02) the lowest paren level a statement ENDED at since the last simple command (seg.low): a line
  // end, ; & { } — never a `)` alone (`Copy-Item @('x.json') ('.specs\roadmap.json')`: one statement)
  let low = Infinity, shut = false, again = -1; // (1.53) a ( … ) opened right behind one that closed (seg.again: its level) — another argument
  // (FX1) subIn: the word being read holds a command substitution — $( … ), `…`, <( … ) — whose output is out of sight (its text is
  // left out of the word); substAt: the indexes of such words in this simple command (seg.subst — git's pathspec reading); (FX2)
  // quotedAt: the words with a quoted part (seg.quoted — PowerShell: an unquoted value after `$x =` is a command, its output unseen)
  // (1.52) outs: where each stands in the word, and what is known of its output — wholeAt: those words' texts with it (seg.whole)
  // (1.58, review 3's verdict) bareAt: those with one outside double quotes, whose output Bash splits into words (seg.substBare — inDq: in "…" now)
  // (1.53) ranAt: by word, the last command of each substitution in it whose output is not known so — null: more than one statement (seg.outs,
  // shell-values.js printedWord) —; braces: PowerShell's { … } open here (seg.brace, openBrace: one opened behind it)
  let subIn = false, bare = false, inDq = false, bareAt = [], substAt = [], quotedAt = [], outs = [], wholeAt = null, unsaid = [], ranAt = null, writesRan = null, braces = 0, scope = null;
  const jobs = []; // (1.57: of each { … } open, the simple command that runs it as a job; -1: none)
  const ran = (body, at) => {
    const t = body.length > 64 ? SHELL_VAR : RE_HERE_COMMAND.test(body) ? "$PWD" : RE_VAR_ALONE.test(body) ? body.trim() : SHELL_VAR;
    subIn = true; if (!inDq) bare = true; outs.push(cur.length, t);
    if (t !== SHELL_VAR) return;
    unsaid.push(at === undefined ? null : onePipeline(segs, at, depth + 1));
    (unsaid.from || (unsaid.from = [])).push(at === undefined || at >= segs.length ? null : [at, segs.length]); // (1.57: its commands, where they are no one pipeline)
  };
  // the pipeline — the simple command a `|` feeds (pipeIn: the one before it, lastSeg: the last one this list ended)
  let pipeIn = null, lastSeg = null;
  let comma = false; // (1.50) PowerShell: a comma was the last thing read but blanks, line ends and comments — a list goes on in the next line
  // (review 2, R2-PS-01 / 03 / 04) cmd.exe: where the word being read starts (wAt) and the simple command's source, its first word's
  // start to its last word's end (segAt … segEnd, a redirection's target too) — seg.span, seg.src: read again as cmd.exe reads it
  let wAt = 0, segAt = -1, segEnd = -1;
  const heredocs = []; // bash: bodies waiting for the next newline — { delim, strip, quoted, shell, body }
  // (review 2, R2-PRE-03) Bash's compound commands this list opened and has not closed — `{ … }`, if … fi, case … esac, a loop: cmp,
  // { k: kind, at: first segment, own: another process runs it (a pipe feeds it, coproc) }, cmpN its count by kind — and closed: the
  // first segment of the one that just closed, until a command, `;`, `&`, `||` or a line end. A pipe or a single `&` after it makes
  // every command of it another process's, as a pipe feeding it does (ownSegs), not the last one alone. caseEnd: a `)` ended the
  // segment (a case pattern's, where a case is the innermost compound — its words are no command)
  const cmp = [], cmpN = Object.create(null);
  let closed = null, caseEnd = null;
  // (1.57) listAt: where the list of commands it is in begins — what a single `&` behind it leaves running (segs.aside: from … to each)
  let listAt = segs.length;
  const listUp = [], aside = (from) => { if (segs.length > from) (segs.aside || (segs.aside = [])).push([from, segs.length]); };
  const cmpOpen = (k, at, own) => { cmp.push({ k, at, own, list: listAt }); cmpN[k] = (cmpN[k] || 0) + 1; };
  // a closer ends its kind's innermost compound and any left open inside it (each marked where another process runs it)
  const cmpClose = (k) => {
    if (!cmpN[k]) return;
    let r;
    do { r = cmp.pop(); cmpN[r.k]--; if (r.own) ownSegs(segs, r.at, mode); } while (r.k !== k);
    closed = r.at; listAt = r.list;
  };
  // the compounds a simple command opens: its leading reserved words (`if`, `! while`, `then case`, coproc's: another process's), or
  // the one it closes; a command coproc runs is another process's too. A reserved word is a plain one: no quote (seg.quoted, its
  // indices in order — walked once) nor escape in it
  const cmpSeg = (seg) => {
    const pat = caseEnd === ")" && cmp.length && cmp[cmp.length - 1].k === "case";
    caseEnd = null;
    if (pat) seg.pattern = true; // (1.53)
    if (!bash || !seg.length || pat) return;
    closed = null;
    const q = seg.quoted || [];
    let qi = 0;
    const plain = (j) => { while (qi < q.length && q[qi] < j) qi++; return seg.raw[j] === seg[j] && q[qi] !== j; };
    if (/^(?:fi|done|esac)$/.test(seg[0]) && plain(0)) { cmpClose(seg[0] === "fi" ? "if" : seg[0] === "esac" ? "case" : "do"); return; }
    let own = !!seg.pipeFrom, co = false;
    for (let j = 0; j < seg.length; j++) {
      const w = plain(j) ? seg[j] : "";
      if (/^(?:if|while|until)$/.test(w)) cmpOpen(w === "if" ? "if" : "do", seg.idx, own || co);
      else if (/^(?:case|for|select)$/.test(w)) return cmpOpen(w === "case" ? "case" : "do", seg.idx, own || co);
      else if (w === "coproc") co = true;
      else if (!RE_BASH_GROUP_WORD.test(w) && !((w === "-p" || w === "--") && seg[j - 1] === "time")) { if (co) ownSegs(segs, seg.idx, mode); return; }
    }
  };
  // do the words before a `(` / `{` leave it where a command starts — reserved words that start a list, time's -p, coproc and its
  // name (own: a coprocess), function and its name — or null
  const cmdPos = (ws) => {
    let own = false;
    for (let j = 0; j < ws.length; j++) {
      const w = ws[j], last = j === ws.length - 1;
      if (RE_BASH_GROUP_WORD.test(w) || ((w === "-p" || w === "--") && ws[j - 1] === "time") || (w === "function" && !j)) continue;
      if (w === "coproc") { own = true; continue; }
      if (!(last && (ws[j - 1] === "coproc" || (ws[j - 1] === "function" && j === 1)) && /^[\w-]+$/.test(w))) return null;
    }
    return { own };
  };
  const add = (t, r) => { cur += t; raw += r === undefined ? t : r; has = true; };
  const endWord = () => {
    if (has) {
      if (redir === "<<" || redir === "<<-") { const h = { delim: cur, strip: redir === "<<-", quoted, shell: null, body: null }; heredocs.push(h); segDocs.push(h); }
      else if (redir && redir.startsWith("<<<")) herestrings.push(cur);
      else if (redir) {
        redirs.push(cur, raw);
        // an OUTPUT redirection's target (> >> >| &> 2> *> <>) is written; `2>&1` / `>&-` duplicate or close a descriptor
        if (/^[1&*]?>>?$/.test(redir) && (cur === "/dev/null" || (mode === "ps" && /^\$null$/i.test(cur)))) muted = true; // (1.57: what it prints goes nowhere)
        if (redir.includes(">")) { if (!(/&$/.test(redir) && /^(?:\d+|-)?$/.test(cur))) { if (subIn) (writesRan || (writesRan = [])).push([writes.length, outsIn(cur, outs), unsaid.length ? unsaid : null]); writes.push(cur, raw); } }
        else stdinRedir = true; // `< file`: the command reads its stdin from a file
      }
      else { words.push(cur); raws.push(raw); if (subIn) { substAt.push(words.length - 1); if (bare) bareAt.push(words.length - 1); (wholeAt || (wholeAt = new Map())).set(words.length - 1, outsIn(cur, outs)); if (unsaid.length) (ranAt || (ranAt = new Map())).set(words.length - 1, unsaid); } if (quoted) quotedAt.push(words.length - 1); }
      if (cmdm) { if (segAt < 0) segAt = wAt; segEnd = i; }
      redir = null;
    }
    cur = ""; raw = ""; has = false; quoted = false; subIn = false; bare = false;
    if (outs.length) outs = [];
    if (unsaid.length) unsaid = [];
  };
  const endSeg = () => {
    endWord();
    redir = null;
    if (words.length || redirs.length || herestrings.length) {
      const seg = words;
      seg.raw = raws;
      seg.redirs = redirs;
      seg.herestrings = herestrings;
      const sh = segDocs.length || herestrings.length ? stdinShellMode(words, raws, segs.edit) : null;
      // (1.51) `source /dev/stdin <<EOF`: the shell itself runs the body — its own script, never another process's
      const own = !!sh && /^(?:source|\.)$/.test(approvalProgram(words[programAt(words, raws)] || ""));
      for (const h of segDocs) { h.shell = sh; h.own = own; }
      seg.stdinShell = sh;
      // what the reader of writes and of fed scripts needs — the output redirections' targets, the heredocs (their
      // bodies once read), the process substitutions <( … ) / >( … ) among the words, a `< file` stdin, and the command a `|` feeds in
      seg.writes = writes;
      if (muted) seg.muted = true;
      seg.writesRan = writesRan; // (1.53) …and those a substitution names: [place, its text as `whole` has it, its commands as `outs` has them]
      seg.docs = segDocs;
      seg.procs = procs;
      seg.stdinRedir = stdinRedir;
      seg.subst = substAt;
      seg.substBare = bareAt;
      seg.whole = wholeAt;
      seg.outs = ranAt;
      if (ps) seg.brace = braces; else if (bash) seg.scope = scope; // (1.53: the { … } or ( … ) it stands in, by the one outside it)
      seg.quoted = quotedAt;
      seg.pipeFrom = pipeIn;
      seg.depth = paren; // (1.50) how many ( … ) it stands in (psGroup) — counted in its own lexer: lex, the substitution's level
      seg.lex = depth;
      // (1.50, review 2: R2-GUARD-07) and the lowest level a statement ended at since the simple command before it: a ( … ) closed, its
      // statement ended and another ( … ) opened (`… @('dist')⏎(Get-Content .specs\roadmap.json)`) is out of the first one's group
      seg.low = low;
      if (again >= 0) seg.again = again;
      low = Infinity; shut = false; again = -1;
      pipeIn = null;
      lastSeg = seg;
      seg.idx = segs.length;
      if (cmdm && segAt >= 0) { seg.span = [segAt, segEnd]; seg.src = s; }
      segs.push(seg);
      // (review 1, R1-PRE-08) a Bash pipeline's element runs in a subshell: the command a pipe feeds is another process's (ownSegs)
      // (1.53: a compound one — `… | while read d; do …; done` — whole, where it ends: cmpClose; what its head sets, its body has)
      if (bash && seg.pipeFrom && !/^(?:while|until|for|select|if|case)$/.test(seg[0] || "")) ownSegs(segs, seg.idx, mode);
      cmpSeg(seg);
    } else caseEnd = null;
    words = []; raws = []; redirs = []; herestrings = []; segDocs = []; writes = []; procs = []; stdinRedir = false; muted = false; substAt = []; bareAt = []; quotedAt = []; wholeAt = null; ranAt = null; writesRan = null; segAt = segEnd = -1;
    return segs.length ? segs[segs.length - 1] : null;
  };
  // A `$(` whose text starts at `from` → its nested command list; returns the index of its `)` (or the end), -1 past the depth bound.
  const subst = (from) => { if (depth >= APPROVAL_LEX_DEPTH) { segs.tooDeep = true; return -1; } const at = segs.length, end = shellLexList(s, from, mode, segs, true, depth + 1); ownSegs(segs, at, mode); return end; };
  // A Bash `…` substitution opening at s[at] → the index of its closing backtick (or the end); its body is lexed as a script.
  const backtick = (at) => {
    if (depth >= APPROVAL_LEX_DEPTH) { segs.tooDeep = true; return -1; }
    let k = at + 1;
    while (k < s.length && s[k] !== "`") k += s[k] === "\\" ? 2 : 1;
    k = Math.min(k, s.length);
    const from = segs.length; // (review 1, R1-PRE-08) a backtick substitution runs in a subshell, as $( … ) does
    shellLexList(s.slice(at + 1, k), 0, mode, segs, false, depth + 1);
    ownSegs(segs, from, mode);
    return k;
  };
  // After a newline: the pending heredoc bodies, in order → the index where the command text resumes.
  const heredocBodies = (pos) => {
    for (const h of heredocs.splice(0)) {
      let p = pos, end = s.length, next = s.length;
      while (p < s.length) {
        let e = s.indexOf("\n", p);
        if (e < 0) e = s.length;
        let line = s.slice(p, e);
        if (line.endsWith("\r")) line = line.slice(0, -1);
        if ((h.strip ? line.replace(/^\t+/, "") : line) === h.delim) { end = p; next = Math.min(e + 1, s.length); break; }
        p = e + 1;
      }
      h.body = s.slice(pos, end); // kept — `cat <<'EOF' | bash` feeds it to a shell
      if (depth < APPROVAL_LEX_DEPTH && end > pos) {
        const body = h.body;
        // `bash <<'EOF'`: the body IS the script — (1.51) another process's: its segments marked (`fed`, the outermost body's), so what it
        // sets (a cd, a variable) stays in it (shellApprovalActions)
        // (review 1, R1-PRE-02) a heredoc the shell sources: its unquoted body's substitutions run first, as any heredoc's (1.50's
        // reading — the first reading's), then the body as the shell's own script (srcFed — the second reading's)
        if (h.shell && h.own && !h.quoted) shellSubstitutionsIn(body, "bash", segs, depth + 1);
        if (h.shell) { const from = segs.length; shellLexList(body, 0, h.shell, segs, false, depth + 1); if (!h.own) ownSegs(segs, from, "bash"); else { const own = { quoted: h.quoted }; for (let k = from; k < segs.length; k++) segs[k].srcFed = own; } }
        else if (!h.quoted) shellSubstitutionsIn(body, "bash", segs, depth + 1); // unquoted: its $( ) / `…` run
      }
      pos = next;
    }
    return pos;
  };
  let i = start;
  for (; i < s.length; i++) {
    const c = s[i], n = s[i + 1];
    if (cmdm && !has) wAt = i;
    if (comma && !" \t\r\n#".includes(c)) comma = false;
    if (c === "'" && !cmdm) { // single quotes: literal ('' is a quote in PowerShell)
      quoted = true; has = true;
      let j = i + 1;
      for (; j < s.length; j++) {
        if (s[j] === "'") { if (ps && s[j + 1] === "'") { add("'"); j++; continue; } break; }
        add(s[j]);
      }
      i = j;
      continue;
    }
    if (bash && c === "$" && n === "'") { // $'…' ANSI-C
      quoted = true; has = true;
      let j = i + 2;
      while (j < s.length && s[j] !== "'") {
        if (s[j] === "\\") { const e = ansiCEscape(s, j + 1); add(e.text); j = Math.max(e.end, j + 1); }
        else add(s[j++]);
      }
      i = j;
      continue;
    }
    if (c === '"' || (bash && c === "$" && n === '"')) { // double quotes ($"…" is Bash's locale string)
      quoted = true; has = true; inDq = true;
      let j = c === "$" ? i + 2 : i + 1;
      for (; j < s.length; j++) {
        const d = s[j];
        if (d === '"') { if (ps && s[j + 1] === '"') { add('"'); j++; continue; } break; }
        if (bash && d === "\\") {
          if (s[j + 1] === "\n") { j++; continue; }
          if (s[j + 1] === "\r" && s[j + 2] === "\n") { j += 2; continue; }
          if (j + 1 < s.length && "\"\\$`".includes(s[j + 1])) { add(s[++j]); continue; }
        }
        if (ps && d === "`" && j + 1 < s.length) { j++; add(own(PS_ESCAPES, s[j]) ? PS_ESCAPES[s[j]] : s[j]); continue; }
        if (!cmdm && d === "$" && s[j + 1] === "(") { const at = segs.length, e = subst(j + 2); if (e >= 0) { ran(s.slice(j + 2, e), at); j = e; continue; } }
        if (bash && d === "`") { const at = segs.length, e = backtick(j); if (e >= 0) { ran(s.slice(j + 1, e), at); j = e; continue; } }
        add(d);
      }
      inDq = false;
      i = j;
      continue;
    }
    if (bash && c === "\\") { // \x is x (raw keeps the backslash), \⏎ continues the line
      if (n === "\n") { i++; continue; }
      if (n === "\r" && s[i + 2] === "\n") { i += 2; continue; }
      if (n !== undefined) { add(n, "\\" + n); quoted = true; i++; continue; }
      add("\\");
      continue;
    }
    if ((ps && c === "`") || (cmdm && c === "^")) { // PowerShell's / cmd.exe's escape character
      if (n === "\n") { i++; continue; }
      if (n === "\r" && s[i + 2] === "\n") { i += 2; continue; }
      if (n !== undefined) { add(n); i++; }
      continue;
    }
    if (bash && c === "$" && n === "{") { // ${…}: part of the word ({ } are no separators inside it)
      let k = i + 2, lvl = 1;
      for (; k < s.length && lvl; k++) { if (s[k] === "{") lvl++; else if (s[k] === "}") lvl--; }
      const body = s.slice(i, k);
      add(body);
      if (/\$\(|`/.test(body)) shellSubstitutionsIn(body.slice(2), "bash", segs, depth + 1);
      i = k - 1;
      continue;
    }
    if (!cmdm && c === "$" && n === "(") { // $( … ): a command of its own; its output is part of this word
      const at = segs.length, e = subst(i + 2);
      if (e >= 0) { has = true; ran(s.slice(i + 2, e), at); i = e; continue; }
      endSeg(); paren++; groups.push(-1); i++;
      continue;
    }
    if (bash && c === "`") {
      const at = segs.length, e = backtick(i);
      if (e >= 0) { has = true; ran(s.slice(i + 1, e), at); i = e; continue; }
      endSeg();
      continue;
    }
    if (ps && c === "@" && (n === "'" || n === '"')) { // @'…'@ / @"…"@ here-string: data (a @"…"@ runs its $( ))
      const m = /^[ \t]*\r?\n/.exec(s.slice(i + 2, i + 66));
      if (m) {
        const bodyStart = i + 2 + m[0].length;
        const k = s.indexOf("\n" + n + "@", bodyStart - 1);
        const bodyEnd = k < 0 ? s.length : k;
        if (n === '"' && bodyEnd > bodyStart) shellSubstitutionsIn(s.slice(bodyStart, bodyEnd), "ps", segs, depth + 1);
        quoted = true; has = true;
        i = k < 0 ? s.length : k + 2;
        continue;
      }
    }
    if (ps && c === "<" && n === "#") { // <# … #> block comment
      endWord();
      const k = s.indexOf("#>", i + 2);
      i = (k < 0 ? s.length : k + 2) - 1;
      continue;
    }
    if (ps && c === "-" && !has && n === "-" && s[i + 2] === "%" && (i + 3 >= s.length || " \t\r\n|".includes(s[i + 3]))) {
      // PowerShell's stop-parsing token. The rest of the line — to a newline or a `|` outside "…" — goes to the
      // program as it is written: split at blanks, "…" grouping (the quotes dropped); ' ; $ ( ` are plain characters there. The
      // token itself is PowerShell's, never an argument (`node <cli> --% approve …` runs `approve`).
      let j = i + 3, w = "", any = false, inQ = false;
      const flush = () => { if (any) { words.push(w); raws.push(w); } w = ""; any = false; };
      for (; j < s.length; j++) {
        const d = s[j];
        if (d === "\n" || (d === "\r" && s[j + 1] === "\n") || (d === "|" && !inQ)) break;
        if (d === '"') { inQ = !inQ; any = true; continue; }
        if ((d === " " || d === "\t") && !inQ) { flush(); continue; }
        w += d; any = true;
      }
      flush();
      i = j - 1;
      continue;
    }
    if (!cmdm && c === "#" && !has) { // a comment runs to the end of the line
      const k = s.indexOf("\n", i);
      i = (k < 0 ? s.length : k) - 1;
      continue;
    }
    if (c === "\n" || c === "\r") {
      const sg = endSeg();
      closed = null;
      if (comma && sg) sg.openList = true;
      if (paren < low) low = paren;
      if (c === "\n" && heredocs.length) i = heredocBodies(i + 1) - 1;
      if (pipeIn === null) listAt = segs.length;
      continue;
    }
    if (c === " " || c === "\t" || (segs.uni && !bash && (cmdm ? RE_CMD_UNI_BLANK : RE_UNI_BLANK).test(c))) { endWord(); continue; }
    if (bash && c === "&" && n === ">") continue; // &> / &>>: the redirection below
    if (bash && (c === "<" || c === ">") && n === "(") { // <( … ) / >( … ): a process substitution
      // its commands are read as a nested list (they run), and the seg keeps its text — `bash <(echo '…')`,
      // `source <(…)` run that text as a script. It stands as a word ("") or as a redirection's target (`bash < <(…)`).
      const at = redir ? -1 : (endWord(), words.length);
      const e = subst(i + 2);
      if (e < 0) { endWord(); continue; }
      procs.push({ at, text: s.slice(i + 2, e), out: c === ">", stdin: !!redir && !redir.includes(">") });
      has = true; ran(""); i = e;
      continue;
    }
    if (bash && c === "<" && n === "<" && s[i + 2] !== "<" && arith && paren >= arith) { add("<<"); i++; continue; } // (( 1 << 2 )): a shift, no heredoc
    if (c === "<" || c === ">") { // a redirection: its target is no word of the command
      let op = "";
      if (has && !quoted && (ps ? /^(?:\d+|\*)$/ : /^\d+$/).test(cur)) { op = cur; cur = ""; raw = ""; has = false; } else endWord();
      let k;
      if (c === "<" && n === "<" && s[i + 2] === "<") { op += "<<<"; k = i + 3; }
      else if (bash && c === "<" && n === "<") { op = s[i + 2] === "-" ? "<<-" : "<<"; k = i + op.length; }
      else {
        op += c;
        k = i + 1;
        if (c === "<" && s[k] === ">") { op += ">"; k++; } // <> opens the file for reading AND writing
        else if (s[k] === c) { op += c; k++; }
        else if (c === ">" && s[k] === "|") { op += "|"; k++; }
        if (s[k] === "&") { op += "&"; k++; }
      }
      redir = op;
      i = k - 1;
      continue;
    }
    if (c === "(") {
      // a simple command ended by `(` — its next one is a ( … ) argument list (PowerShell: `New-Object X('…')`)
      const had = words.length > 0 || has;
      // (review 1, R1-PRE-08) after a reserved word that starts a command list (if, then, do, …): a subshell too — (review 2, R2-PRE-03)
      // after any run of them, time's -p, coproc and its name
      const kw = bash && had && !!cmdPos(has ? words.concat(cur) : words);
      const into = ps && !!redir && redir.includes(">") && !has;
      const sg = endSeg();
      if (had && sg) { sg.openParen = true; if (into) sg.writesGroup = true; } // (1.53: `> (Join-Path …)`: what it writes)
      if (ps && !had && shut && low === Infinity && pipeIn === null) again = paren + 1;
      groups.push((!had || kw) && n !== "(" ? segs.length : -1); // (a Bash subshell: another process — ownSegs at its `)`)
      paren++; if (n === "(" && !arith) arith = paren + 1;
      listUp.push(listAt); listAt = segs.length;
      if (bash) scope = { k: "(", up: scope, n: scope ? scope.n + 1 : 1 };
      continue;
    }
    if (c === ")") {
      if (inSub && paren === 0) { endSeg(); return i; }
      if (!paren) caseEnd = ")";
      endSeg();
      const at = paren ? groups.pop() : -1;
      shut = paren > 0;
      if (at >= 0) ownSegs(segs, at, mode);
      if (paren) { paren--; if (listUp.length) listAt = listUp.pop(); while (scope && scope.k === "{") scope = scope.up; if (scope) scope = scope.up; }
      if (paren < arith) arith = 0;
      continue;
    }
    // in Bash `{` / `}` are reserved words only standing alone (`{ cmd; }`); inside a word they are brace expansion
    // (`{approve,}`, `{.specs,x}/roadmap.json`, find's `{}`) — the word keeps them (it was cut there: `{approve,} …` read as no CLI call).
    if (bash && (c === "{" || c === "}") && (has || (n !== undefined && !/[\s;&|)]/.test(n)))) { add(c); continue; }
    if (c === "|") { // a pipe feeds the next simple command (`||` is no pipe; `|&` pipes stderr too)
      const sg = endSeg();
      if (n === "|") { if (sg) sg.onFail = true; i++; pipeIn = null; closed = null; continue; } // (onFail, onPass, 1.53: what comes next runs where it fails, where it does not)
      if (bash && n === "&") i++;
      pipeIn = lastSeg;
      // (review 1, R1-PRE-08) the element the pipe takes from: a subshell — (review 2, R2-PRE-03) a compound one whole
      if (bash && lastSeg) ownSegs(segs, closed !== null ? closed : lastSeg.idx, mode);
      closed = null;
      continue;
    }
    if (";&{}".includes(c)) {
      const had = words.length > 0 || has;
      // (review 2, R2-PRE-03) a `{` where a command starts opens a group; a `}` standing first closes one (elsewhere both are words)
      const pos = bash && c === "{" ? (had ? cmdPos(has ? words.concat(cur) : words) : { own: false }) : null;
      const sg = endSeg();
      if (sg && c === "&" && n === "&") sg.onPass = true;
      if (ps && c === "{") { braces++; if (had && sg) sg.openBrace = true; jobs.push(had && sg && sg.some((w) => RE_PS_JOB.test(w)) ? sg.idx : -1); listUp.push(listAt); listAt = segs.length; }
      else if (ps && c === "}" && braces) { braces--; const job = jobs.pop(); if (job >= 0) aside(job); if (listUp.length) listAt = listUp.pop(); }
      if (cmdm && c === ";" && had && sg) sg.semi = true; // (1.50) cmd.exe: a separator of words too, as a blank is (cmdChain)
      if (pos) cmpOpen("{", segs.length, pos.own || (had ? !!(sg && sg.pipeFrom) : pipeIn !== null));
      else if (bash && c === "}" && !had) cmpClose("{");
      if (pos) scope = { k: "{", up: scope, n: scope ? scope.n + 1 : 1 }; else if (bash && c === "}" && !had && scope && scope.k === "{") scope = scope.up;
      // (review 1, R1-PRE-08) Bash: the command a single `&` ends runs in the background — a subshell (`&&` is no such end); (review 2,
      // R2-PRE-03) a compound one whole
      if (bash && c === "&" && n !== "&" && s[i - 1] !== "&" && (closed !== null || (had && sg))) ownSegs(segs, closed !== null ? closed : sg.idx, mode);
      if (!cmdm && c === "&" && n !== "&" && !/[&;]/.test(s[i - 1] || "") && (bash || (had && !/=$/.test(sg[sg.length - 1])))) aside(listAt); // (PowerShell 7's too — not its call operator)
      if (c === ";" || c === "&") { pipeIn = null; closed = null; if (n !== "&" && s[i - 1] !== "&") listAt = segs.length; }
      if (paren < low) low = paren;
      continue;
    }
    if (ps && c === ",") comma = true;
    add(c);
  }
  endSeg();
  return s.length;
}
// The $( … ) / `…` substitutions inside data that a shell still expands (an unquoted heredoc body, a PowerShell @"…"@ here-string,
// a ${…} expansion) → their commands, pushed into segs. Everything else in it is text.
// (1.51) a Bash substitution runs in a subshell: its commands' segments marked as another process's (`fed`, one mark each, an outer
// mark kept) — what they set stays in them (shellApprovalActions); PowerShell's $( … ) runs in the same process. (Review 1, R1-PRE-01)
// A range a call marked keeps its mark and its end on its first segment (ownTop / ownEnd — every segment in it shares that mark's top
// from then on): the next call links that top once and goes past the range, so nested groups cost each segment once, not once a level
// (ownSegs.reads — not enumerable, in-process only: the segments and marks walked, here and in the second reading's walk; a count
// 10-guards-hooks-cost.js keeps linear in the nesting)
function ownSegs(segs, at, mode) {
  if (mode !== "bash" || at >= segs.length) return;
  const own = {}, end = segs.length;
  for (let j = at; j < end;) {
    ownSegs.reads++;
    const sg = segs[j], past = sg.ownEnd > j ? sg.ownEnd : 0;
    let f = past ? sg.ownTop : sg.fed;
    if (!f) { sg.fed = own; j++; continue; }
    while (f.up) { f = f.up; ownSegs.reads++; }
    if (f !== own) f.up = own;
    j = past || j + 1;
  }
  segs[at].ownTop = own; segs[at].ownEnd = end;
}
countReads(ownSegs);
function shellSubstitutionsIn(t, mode, segs, depth) {
  if (depth >= APPROVAL_LEX_DEPTH) { if (mode === "bash" ? /\$\(|`/.test(t) : t.includes("$(")) segs.tooDeep = true; return; }
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if ((mode === "bash" && c === "\\") || (mode === "ps" && c === "`")) { i++; continue; }
    if (c === "$" && t[i + 1] === "(") { const at = segs.length; i = shellLexList(t, i + 2, mode, segs, true, depth + 1); ownSegs(segs, at, mode); continue; }
    if (mode === "bash" && c === "`") {
      let k = i + 1;
      while (k < t.length && t[k] !== "`") k += t[k] === "\\" ? 2 : 1;
      k = Math.min(k, t.length);
      const from = segs.length; // (review 1, R1-PRE-08: a subshell, as $( … ))
      shellLexList(t.slice(i + 1, k), 0, mode, segs, false, depth + 1);
      ownSegs(segs, from, mode);
      i = k;
    }
  }
}

module.exports = { APPROVAL_SHELL_TOOLS, APPROVAL_EDIT_TOOLS, APPROVAL_ASK_WHYS, APPROVAL_GATED_TRACKS, APPROVAL_COMMAND_MAX, APPROVAL_SHELL_DEPTH, RE_BASH_GROUP_WORD,
  APPROVAL_WRAPPERS, APPROVAL_OPTION_VALUES, APPROVAL_SHELLS, APPROVAL_STDIN_SHELLS, approvalShellMode, countReads, globMayName, DEVSPEC_GLOB,
  devSpecGlob, isDevSpecWord, RE_APPROVAL_VAR_WORD, RE_COMSPEC_WORD, approvalCandidate, approvalEncodedMayBe, approvalCandidateOn, approvalReadBefore,
  APPROVAL_TEXT_PROGRAMS, APPROVAL_STDIN_RUNTIMES, RE_SPECS_DIR, APPROVAL_WRITERS_ANY, APPROVAL_REMOVERS, APPROVAL_MOVERS, APPROVAL_WRITERS_TARGET,
  APPROVAL_WRITERS_INPLACE, APPROVAL_WRITERS_OTHER, APPROVAL_READERS, RE_PS_READER, shellCommandWords, programAt, RE_HERE_COMMAND, RE_RM_DEEP, RE_RM_VAR,
  ownSegs, blockOwner, __link };
