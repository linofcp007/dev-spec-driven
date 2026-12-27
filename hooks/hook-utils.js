"use strict";

/**
 * dev-spec-driven — what the hooks share BEFORE the engine loads (zero-dependency: Node core and mcp/lib/probe.js only; it never
 * requires the engine, so a hook's cheap pre-check stays cheap). Not a hook itself: hooks/hooks.json runs the hook scripts, which
 * require this file — and mcp/server.js, for the projectDir parser it shares with the approval hook. Is a folder a dev-spec
 * project, where is it, a file as the engine reads it (UTF-8 or UTF-16), a network path and a Write / Edit target as the file
 * system reads it: mcp/lib/probe.js (ONE rule for the hooks, the status line and the engine), re-exported here under the names
 * this file always had (readJson = probe.readJsonFile) — loaded on first use: the runner alone needs none of it.
 *
 *   - runHook / finish / payloadOf / eventOf — every hook's process: the payload read from stdin and parsed, decide run once, the
 *     safety net, the one flushed exit.
 *   - runByDeadline — a guard's hook as a process: its decision in a worker, an answer by the deadline.
 *   - probe() — mcp/lib/probe.js, required on first use (each hook's pre-filter runs before it).
 *   - editTargets / fsTargetPath — the probe's (the engine's approvalEditTargets / guardTargetPath ARE them).
 *   - parseProjectDir / fileUriToPath / unexpandedVar — ONE reading of an MCP tool's projectDir (a path or a local file:// URI), the
 *     approval hook's and the MCP server's.
 *   - approvalProjects — the projects an approval-shaped tool call may act on, for the approval hook's raw level read.
 *   - sessionFlagFile — a tiny per-session marker in the OS temp folder (the guard hook's forced-approval note, once a session).
 *   - rawLangOf — the language of a fence's deny (the e2e and schedule fences) and of the edit guard's unanswered ask: a session
 *     project's raw meta.lang, else "en".
 *   - claimProse / claimMatch — the stop gate's claim scan as the Stop hook's pre-filter, from the build's
 *     hooks/stop-claims.generated.json.
 * mcp/tests/10-guards-guard-downs.js checks the readings agree with the engine's.
 */

const os = require("os");
const path = require("path");
// (1.54) The engine's write journal names a hook process's writes "hook" (engine/files.js journalWrite — a process setting, kept when a
// surface set its own first: mcp/server.js requires this file too, and says "mcp").
const JOURNAL_WRITER = Symbol.for("dev-spec-driven.journalWriter");
if (typeof globalThis[JOURNAL_WRITER] !== "string") globalThis[JOURNAL_WRITER] = "hook";

// ---- the hooks' runner ------------------------------------------------------------------------------------------------------
// ONE process shape for every hook. A hook is its decision — `decide(raw, opts)` → the ONE object it prints (a permission decision,
// additionalContext, a block) or null — exported for in-process callers (mcp/tests/harness.js hookIn: no process start, ~100× cheaper)
// and run here when the file is the process's main module. decide never exits and never writes stdout; it reads the process's
// environment and working folder as the engine does, so an in-process caller applies its own for the call. Each hook's pre-filter
// still runs first in its decide, before anything heavier loads.
// finish(obj?) is the process's one exit: at most one JSON object on stdout, the process exiting only once it is flushed (Windows and
// Linux pipes truncate otherwise — conventions.md → Flush stdout before exiting); a second call is a no-op. runHook(decide, opts) reads
// the payload from stdin asynchronously (fs.readFileSync(0) is unreliable on Windows pipes) and runs decide(raw, { timedOut }) ONCE —
// at stdin's end, or from the safety net (SAFETY_NET_MS, 2 s: a stdin that never ends; timedOut true — the approval hook asks on a
// partial payload naming dev-spec) — then finishes with its answer. It never crashes: an exception in decide, or a stdin error, is a
// silent exit 0 — never a block (past its pre-check the approval hook catches its own and asks). A terminal stdin runs decide("{}").
// opts.maxInput: past that many characters the rest is drained unread and decide gets "" (the observe and plan hooks ignore an
// oversized payload) — with { tooBig: true } (the approval hook asks then, 1.41.1). A decide may answer with a promise (the approval
// hook's worker, 1.41.1): finish runs with what it resolves to (a rejection: silent).
const SAFETY_NET_MS = 2000;
let finished = false;
function finish(obj) {
  if (finished) return;
  finished = true;
  if (!obj) process.exit(0);
  process.stdout.write(JSON.stringify(obj), () => process.exit(0));
}
function runHook(decide, opts = {}) {
  const max = opts.maxInput > 0 ? opts.maxInput : Infinity;
  let ran = false, input = "", tooBig = false;
  const run = (raw, timedOut) => {
    if (ran) return; // stdin's end and the safety net must not both run it
    ran = true;
    let out = null;
    try { out = decide(raw, { timedOut, tooBig }); } catch { out = null; }
    if (out && typeof out.then === "function") out.then(finish, () => finish(null));
    else finish(out);
  };
  if (process.stdin.isTTY) return run("{}", false);
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (c) => {
    if (tooBig) return;
    input += c;
    if (input.length > max) { tooBig = true; input = ""; }
  });
  process.stdin.on("end", () => run(input, false));
  process.stdin.on("error", () => finish());
  setTimeout(() => run(input, true), SAFETY_NET_MS).unref(); // the safety net
}
// ---- a guard's hook as a process: its decision by a deadline (1.41.1 the approval hook's; 1.52 the edit guard's too) --------------------
// A PreToolUse hook past Claude Code's timeout lets the call through (code.claude.com/docs/en/hooks), so a reader that takes long — a
// super-linear shape, a huge payload, a slow disk — is a way past a guard. The main thread arms the deadline at the process's start
// (DEADLINE_MS from it, process.uptime), reads stdin and runs h.needs alone; EVERYTHING else — h.decide — runs in a worker_threads worker
// with a heap limit (WORKER_LIMITS), the hook's own file again (h.file, its workerData marked h.mark). No answer by the deadline, a worker
// error, its exit without an answer, an out-of-memory, a worker that could not start: h.failed's answer. hooks.json's timeout (10 s)
// minus DEADLINE_MS is the margin for the process's start and the answer's write (measured: claude-code-integration.md → Human approval
// guard). h: { file, mark, needs(raw, { timedOut }) → falsy: silent, no worker · decide(raw, { timedOut, onLevel }) — onLevel(known): what
// the worker tells before its answer · failed(why "timeout" | "error", seconds, known, needed) · maxInput, tooBig() · settled(out, raw, asked)? — decide's opts.onAsked(dirs) }.
// DEV_SPEC_TEST_APPROVAL_DEADLINE_MS lowers the deadline (tests only: the hermetic chains keep DEV_SPEC_TEST_*; it never raises it).
const DEADLINE_MS = 6000;
const STUCK_MS = 500; // past the deadline: how long the worker has to end before the hook answers without it
const WORKER_LIMITS = { maxOldGenerationSizeMb: 512, maxYoungGenerationSizeMb: 64, stackSizeMb: 8 };
function deadlineMs(env = process.env) {
  const v = Number(env.DEV_SPEC_TEST_APPROVAL_DEADLINE_MS);
  return env.DEV_SPEC_TEST_APPROVAL_DEADLINE_MS !== undefined && env.DEV_SPEC_TEST_APPROVAL_DEADLINE_MS !== "" && Number.isFinite(v) && v >= 0 ? Math.min(v, DEADLINE_MS) : DEADLINE_MS;
}
// (main: the hook's file is the process's main module — in the worker it starts, its workerData says so, whatever require.main says there)
function runByDeadline(h, main) {
  const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
  if (!isMainThread) {
    if (workerData && workerData[h.mark] === true) parentPort.postMessage({ out: h.decide(workerData.raw, { timedOut: workerData.timedOut, onLevel: (known) => parentPort.postMessage({ known }),
      onAsked: (dirs) => parentPort.postMessage({ asked: Array.isArray(dirs) ? dirs.filter((d) => typeof d === "string") : [] }) }) });
    return;
  }
  if (!main) return;
  const deadline = deadlineMs();
  let late = false, settle = null, known = null, needed = null, asked = null;
  const failed = (why) => h.failed(why, Math.ceil(deadline / 1000), known, needed);
  // Past the deadline the worker is ended first, then the answer is written. (1.50) One held in a native call does not end (STUCK_MS), and
  // Node joins its workers at exit — past Claude Code's timeout, which lets the call through: this process then ends itself the hard way,
  // the answer already flushed (runHook). Its exit code is not 0; Claude Code reads the answer all the same.
  let worker = null;
  setTimeout(() => {
    late = true;
    if (worker) worker.terminate();
    if (settle) setTimeout(() => { if (settle) settle(failed("timeout")); }, worker ? STUCK_MS : 0);
  }, Math.max(0, deadline - process.uptime() * 1000));
  process.on("exit", () => { if (late && worker) process.kill(process.pid, "SIGKILL"); });
  // (1.54) h.settled(out, raw, asked): the answer as it goes out, seen in the main thread (the approval hook marks an ask for the
  // after-check there) — never changing it; asked: the folders the worker said its ask was about (null: none said)
  const done = (out, raw) => { if (typeof h.settled === "function") try { h.settled(out, raw, asked); } catch { /* the answer stands */ } return out; };
  runHook((raw, opts) => {
    const out = step(raw, opts);
    return out && typeof out.then === "function" ? out.then((o) => done(o, raw)) : done(out, raw);
  }, { maxInput: h.maxInput });
  function step(raw, opts) {
    if (opts.tooBig) return h.tooBig();
    const timedOut = !!opts.timedOut;
    needed = h.needs(raw, { timedOut });
    if (!needed) return null;
    if (late) return failed("timeout");
    return new Promise((resolve) => {
      settle = (out) => { settle = null; resolve(out); };
      let w;
      try {
        w = new Worker(h.file, { workerData: { [h.mark]: true, raw, timedOut }, resourceLimits: WORKER_LIMITS, stdout: true });
      } catch {
        return settle(failed("error"));
      }
      worker = w;
      w.on("message", (m) => {
        if (m && typeof m === "object" && m.known && typeof m.known === "object") known = m.known;
        else if (m && typeof m === "object" && Array.isArray(m.asked)) asked = m.asked;
        else if (m && typeof m === "object" && "out" in m && settle) settle(m.out);
      });
      w.on("error", () => { if (settle) settle(failed("error")); });
      w.on("exit", () => { worker = null; if (settle) settle(failed(late ? "timeout" : "error")); });
    });
  }
}
// The payload a decide reads: its raw text → the object it holds, or null (not JSON, or JSON that is no object — an array, a string…);
// an empty text is {}. eventOf: its event name (hook_event_name, or the camelCase hookEventName), else "".
function payloadOf(raw) {
  let p;
  try { p = JSON.parse(raw || "{}"); } catch { return null; }
  return p && typeof p === "object" && !Array.isArray(p) ? p : null;
}
const eventOf = (p) => p.hook_event_name || p.hookEventName || "";

// The project probe: the rule, the walks, the readers, isNetwork, a target path — Node core only, like this file. Required on first
// use (a hook's runner and pre-filter need none of it).
let PROBE = null;
const probe = () => PROBE || (PROBE = require(path.join(__dirname, "..", "mcp", "lib", "probe.js")));
// The approval hook's pre-check (approval-hook.js `candidate`, defined here so approvalProjects reads the unread tail past 64 KB with
// the SAME predicate — 1.45 review 3, R3G-4) — the engine's approvalCandidate: ONE test, probe.js approvalCommandMayBe on the
// command as it came (linear: the dot-glob regex this hook carried rescanned `=.=.…` from every start — 120 K characters ran it past its 10 s
// timeout, and a timed-out hook lets the call through): its plain text, a backtick beside a git writer, its backslashes as blanks (1.49).
// The WHOLE command: one past the engine's read limit that names dev-spec is refused / asked as unreadable (an
// approval after the first 64 KB went through). A PowerShell -EncodedCommand value — base64 — is decoded by the engine: here any
// encoded-looking pwsh call goes on to it (a superset).
const candidate = (c, win) => {
  const P = probe();
  const t = P.approvalPlain(c);
  return P.approvalCommandMayBe(c, win) || (/powershell|pwsh/i.test(t) && /(?:^|\s)[-/]e[a-z]*\s+[A-Za-z0-9+/]{8,}/i.test(t));
};
// (1.52) …and the test beside it: may the command take a folder whole, with the .specs/ it holds? Never a part of the one above — a command
// this one alone takes is read for that and nothing else. (An encoded script: the engine decodes it, as above)
const wholeCandidate = (c) => probe().wholeCommandMayBe(c) || (/powershell|pwsh/i.test(c) && /(?:^|\s)[-/]e[a-z]*\s+[A-Za-z0-9+/]{8,}/i.test(c));
const isNetwork = (p) => probe().isNetwork(p);
const usable = (v) => probe().usable(v);
const expandHome = (p) => probe().expandHome(p);
const unexpandedVar = (v) => probe().unexpandedVar(v);

// The share a network path lies on (`\\host\share`, lower case, `\\?\UNC\` read as `\\`), or null.
const shareOf = (p) => probe().shareOf(p);

// ONE reading of an MCP tool's projectDir, shared by the approval hook and mcp/server.js (it accepted a
// local file:// URI the hook read as a relative folder: spec_approve {projectDir: "file:///…/projA", force: true} went through at ask).
// The engine's unexpanded-variable rule is the probe's (files.js unexpandedVar — mcp/tests/10-guards-shell-writes.js checks they agree):
// `${…}`, a leading `$NAME`, a `%NAME%`.
const RE_DOTDOT = /(^|[\\/])\.\.([\\/]|$)/;
// A local file:// URI → its absolute path, else null (a host other than localhost, '..', a control character; on Windows a drive path
// only — file:///C:/x, file:///c%3A/x).
function fileUriToPath(uri) {
  const m = /^file:\/\/([^/?#]*)(\/[^?#]*)$/i.exec(String(uri).trim());
  if (!m || (m[1] && m[1].toLowerCase() !== "localhost")) return null;
  let p;
  try { p = decodeURIComponent(m[2]); } catch { return null; }
  if (/[\u0000-\u001f\u007f]/.test(p)) return null;
  if (process.platform === "win32") {
    if (!/^\/[A-Za-z]:(\/|$)/.test(p)) return null;
    p = p.slice(1);
  }
  if (RE_DOTDOT.test(p) || isNetwork(p)) return null;
  return path.resolve(p);
}
// projectDir as a tool argument, read WITHOUT any fs call → { none: true } not given (absent, blank, a variable left unexpanded) · { dir }
// the absolute folder (a local file:// URI is its path; a relative one resolves from `base`) · { code } refused: project-dotdot (a '..'
// segment), project-network (a network / device path, a file:// URI naming a host) or project-uri (a file:// URI that is no local path).
// The MCP server refuses the call on a code; the approval hook can't tell which project such a call acts on — it asks (fails closed).
function parseProjectDir(v, base) {
  if (typeof v !== "string" || !v.trim() || unexpandedVar(v)) return { none: true };
  const s = v.trim();
  if (RE_DOTDOT.test(s)) return { code: "project-dotdot" };
  let p = s;
  if (/^file:/i.test(s)) {
    const host = /^file:\/\/([^/?#]*)/i.exec(s);
    if (host && host[1] && host[1].toLowerCase() !== "localhost") return { code: "project-network" };
    p = fileUriToPath(s);
    if (!p) return { code: "project-uri" };
  } else p = expandHome(p); // "~/zz": the home folder's zz (files.js expandHome)
  if (isNetwork(p)) return { code: "project-network" };
  return { dir: path.resolve(base || process.cwd(), p) };
}

// The folders a `cd` / `chdir` / `pushd` / `Set-Location` / `sl` / `Push-Location` in a command moves to, and the SPEC_PROJECT_DIR /
// CLAUDE_PROJECT_DIR it assigns (`X=…`, `export X=…`, `set X=…`, `$env:X = …`) — read as text (a superset: nothing is evaluated).
// (1.46 fix round 3) cmd's /d is also Git Bash's //d, and either may follow the quote that opens a script (`cmd /c "cd …"`, `bash -c
// 'X=…'`): both only add candidates — a folder more is only a stricter answer.
const RE_CD = /(?:^|[\s;&|(){}"'])(?:cd|chdir|pushd|sl|set-location|push-location)(?:[ \t]+(?:\/\/?d|-(?:literalpath|path|lp):?))?[ \t]+(?:"([^"]*)"|'([^']*)'|([^\s;&|)'"]+))/gi;
const RE_ENV_SET = /(?:^|[\s;&|(){}"'])(?:\$env:)?(?:SPEC_PROJECT_DIR|CLAUDE_PROJECT_DIR)[ \t]*=[ \t]*(?:"([^"]*)"|'([^']*)'|([^\s;&|)'"]+))/gi;
const RE_PROJECT_FLAG = /--project(?:=|\s+)(?:"([^"]*)"|'([^']*)'|([^\s;&|)]+))/g;
// A command's words (quoted or bare — linear: an unclosed quote fails once, at the last one) and the ones that name a .specs/ or
// .guardian/ folder: `cp evil.cjs sub/.specs/guardian.cjs`, `echo x > sub/.guardian/baseline.json` act on sub/'s guarded files — sub/ is
// a project the call may act on (review 9: a nested project's level and checks were never read). An `--opt=` prefix is no path.
const RE_PATH_WORD = /"([^"]*)"|'([^']*)'|([^\s'"<>|;&()]+)/g;
// (FX2, review 2 R2G-7) a folder option whose value is a PowerShell ( … ) expression — `git -C (Join-Path . app) …`: RE_PATH_WORD reads
// no `(`, so its value is unread
const RE_DIR_OPEN = /(?:^|[\s;&|{}])(?:-C|--work-tree|--chdir)[ \t]+\(/;
const RE_GUARDED_SEG = /(?:^|[\\/])\.(?:specs|guardian)(?:[\\/]|$)/i;

// ---- a cd target written through a variable (1.65.1) -------------------------------------------------------------------------------
// `SP="C:/scratch"; cd "$SP/copy" && …`: the folder is written in the command itself, so it is read — a call that only did that was asked
// about with the guard off (4,968 such commands in four days of one project's sessions). Read only where the value is CERTAIN; anything else is
// null, and the target stays `unplaced` (it asks). Certain is:
//   - the command's first statements, as long as each is only assignments (`NAME=word`, `export`; PowerShell `$name = "…"`) or a cd, ended by
//     `;`, a line or `&&` — nothing there is skipped, repeated or run in another shell; what follows `cd … &&` counts only up to that list's end
//     (the cd may fail);
//   - past them, Bash alone, a name the rest of the command writes nowhere but as $NAME / ${NAME} — whatever sets it again has to write it —
//     with no eval / source / . there (their text is not in the command), and not in quoted text another shell may be given.
// Names a shell gives a meaning of its own (bash, zsh, PowerShell: the value read is not the one written, or it changes how cd reads).
const RE_SHELLS_OWN = /^(?:_|BASH\w*|COMP\w*|ZSH\w*|HIST\w*|EPOCH\w*|PS\w*|PWD|OLDPWD|HOME|HOST|(?:CD|F|MAN|MAIL|MODULE_)?PATH|IFS|E?[UG]ID|P?PID|USERNAME|S?RANDOM|SECONDS|LINENO|SHLVL|SHELLOPTS|FUNCNAME|GROUPS|DIRSTACK|PIPESTATUS|OPTARG|OPTIND|REPLY|MAPFILE|COPROC|STATUS|ARGV|ARGS|INPUT|OPTIONS|ERRNO|ERROR|TTY|TRUE|FALSE|NULL|MATCHES|THIS|PROFILE)$/i;
const MAX_VALUE = 4096; // (`A="$A$A"` forty times over)
// One word of a command from i → { end, value (null: a part of it is not known), names (those it reads) }, or null: not a word this reads
// (a substitution, an escape, a brace, a wildcard …).
function shellWord(s, i, ps, vars) {
  let out = "", known = true, j = i;
  const names = [];
  const put = (v) => { if (typeof v !== "string" || out.length + v.length > MAX_VALUE) known = false; else out += v; };
  // $NAME / ${NAME}, and nothing after the bare form a shell could read as part of it (`$X:h`, `$X[1]`, `$x.Parent`)
  const ref = (quoted) => {
    const m = /^\$(?:\{([A-Za-z_]\w*)\}|([A-Za-z_]\w*))/.exec(s.slice(j, j + 128));
    if (!m) return false;
    const next = s[j + m[0].length];
    if (m[2] && next !== undefined && !(ps && !quoted ? /[\\/\s;]/ : /["\\/.$\s;&|)<>-]/).test(next)) return false;
    const name = ps ? (m[1] || m[2]).toLowerCase() : m[1] || m[2];
    const v = vars.get(name);
    names.push(name);
    put(typeof v === "string" && !quoted && !ps && /[\s*?[\]]/.test(v) ? null : v); // (Bash splits a bare one at its blanks, and globs it)
    j += m[0].length;
    return true;
  };
  // refused: a $, a backtick, %X%, a control character, a leading ~ (usable as text only); PowerShell's own: a wildcard (its cd expands one), a smart quote (it reads a quote)
  const done = () => {
    if (known && (/[\u0000-\u001f\u007f`$%]/.test(out) || /^~/.test(out) || !out || (ps && /[*?[\]\u2018-\u201f]/.test(out)))) known = false;
    return j > i ? { end: j, value: known ? out : null, names } : null;
  };
  for (; j < s.length;) {
    const c = s[j];
    if (ps && j > i && (c === "'" || c === '"' || /["']/.test(s[i]))) return /[\s;|&)]/.test(c) ? done() : null; // (PowerShell: a string is a word of its own)
    if (c === "'") {
      const e = s.indexOf("'", j + 1);
      if (e < 0 || (ps && s[e + 1] === "'")) return null;
      put(s.slice(j + 1, e)); // (a $ there is no variable: refused below)
      j = e + 1;
    } else if (c === '"') {
      for (j++; s[j] !== '"';) {
        const d = s[j];
        if (d === undefined || d === "\n" || d === "`") return null;
        if (d === "$") { if (!ref(true)) return null; continue; }
        if (d === "\\" && !ps) {
          const e = s[j + 1];
          if (e === undefined || e === "\n" || e === "$" || e === "`") return null;
          put(e === "\\" || e === '"' ? e : d + e);
          j += 2;
          continue;
        }
        put(d);
        j++;
      }
      j++;
      if (ps && s[j] === '"') return null;
    } else if (c === "$") {
      if (!ref(false)) return null;
    } else if (/[\w./:@+,\u00a1-\ud7ff-]/.test(c) || (c === "=" && j > i) || (c === "~" && j > i && /\w/.test(s[j - 1])) || (c === "\\" && ps)) { // (nor NBSP: a blank to PowerShell)
      put(c);
      j++;
    } else break;
  }
  return done();
}
// A command's text without the bodies of its first 16 here-documents that end in it (what follows one that doesn't is its body).
function endedHereTexts(text) {
  let s = text;
  for (let n = 0; n < 16; n++) {
    const h = /(?<!<)<<(-?)[ \t]*(["']?)(\w+)\2([^\n]*)\n/.exec(s);
    if (!h) break;
    const from = h.index + h[0].length - 1, end = new RegExp("\\n" + (h[1] ? "\\t*" : "") + h[3] + "(?=\\n)").exec(s.slice(from));
    if (!end) break;
    s = s.slice(0, h.index) + h[4] + s.slice(from + end.index + end[0].length);
  }
  return s;
}
// → (start of a cd target's word) → its value, or null (not certain).
function cdValues(command, ps) {
  if (/CDPATH/i.test(command) || (!ps && command.includes("\r"))) return () => null; // (Bash takes a CR into the word)
  const vars = new Map(), at = new Map();
  const listOnly = new Set(), inList = new Set(); // (the names the && list being read sets — after a cd of it, and all)
  const sticky = (re, i) => { re.lastIndex = i; return re.exec(command); };
  const GAP = /(?:[ \t\r\n]|#[^\n]*)*/y, BLANK = /[ \t]*(?:(?<=[ \t])#[^\n]*)?\r?/y, END = /$|\n|;|&&/y;
  const CD = ps ? /(?:cd|chdir|sl|set-location|push-location|pushd)[ \t]+(?:-(?:literalpath|path|lp):?[ \t]+)?/iy : /(?:cd|pushd)[ \t]+/y;
  const SET = ps ? /\$([A-Za-z_]\w*)[ \t]*(=)[ \t]*/y : /([A-Za-z_]\w*)(=?)/y;
  // what may follow a cd's one argument: the statement's end, a redirection, a pipe, a group's close
  const closes = (j) => /^[ \t]*(?:$|[\r\n;&|)<>]|\d+[<>]|(?:[ \t]\}))/.test(command.slice(j, j + 64));
  const listEnds = () => { for (const n of listOnly) vars.delete(n); listOnly.clear(); };
  let i = 0, moved = false;
  for (;;) {
    i += sticky(GAP, i)[0].length;
    let j = i, set = null;
    const cd = sticky(CD, i);
    if (cd) {
      const from = i + cd[0].length, w = shellWord(command, from, ps, vars);
      if (!w || !closes(w.end)) break;
      at.set(from, w.value);
      j = w.end;
    } else {
      const ex = ps ? null : sticky(/export[ \t]+/y, i);
      // left to right, each value seen by the next — but `export A=… B="$A"`: its words are read before it sets any
      set = [];
      if (ex) j += ex[0].length;
      for (let m; (m = sticky(SET, j));) {
        j += m[0].length;
        if (!m[2]) { if (ex) continue; j = m.index; break; } // (`export NAME`: its value stands; else the command's own word)
        const w = shellWord(command, j, ps, vars);
        if (w) j = w.end;
        const name = ps ? m[1].toLowerCase() : m[1];
        // (PowerShell: a string alone — a bare word there is a command)
        const value = w && !(ps && !/["']/.test(command[m.index + m[0].length])) && !RE_SHELLS_OWN.test(name) && !(ex && w.names.some((n) => set.includes(n))) ? w.value : null;
        set.push(name);
        vars.set(name, value);
        const gap = /^[ \t]+(?=[A-Za-z_])/.exec(command.slice(j, j + 64));
        if (ps || !gap) break;
        j += gap[0].length;
      }
      if (!set.length && !(ex && j > i + ex[0].length)) break;
    }
    j += sticky(BLANK, j)[0].length;
    const end = sticky(END, j);
    // (PowerShell: `$x = "…" && …` gives $x the whole chain's output. `NAME=x cmd` sets nothing: NAME is then written in the rest — `kept`)
    if (!end || (ps && set && end[0] === "&&")) break;
    for (const name of set || []) { inList.add(name); if (moved) listOnly.add(name); else listOnly.delete(name); }
    if (cd) moved = true;
    if (end[0] !== "&&") { listEnds(); inList.clear(); moved = false; }
    i = j + end[0].length;
    if (i >= command.length) break;
  }
  listEnds();
  const tail = command.slice(i);
  // a list not read to its end may end in `&`: the whole of it then ran in another shell
  if (/(?<![&<>|])&(?![&>])/.test(tail)) for (const name of inList) vars.delete(name);
  const settles = new Map(); // name → the rest of the command never sets it
  const kept = (name) => {
    if (!settles.has(name)) settles.set(name, !new RegExp("(?<!\\w)" + name + "(?!\\w)").test(tail.replace(new RegExp("\\$(?:" + name + "(?!\\w)|\\{" + name + "\\})", "g"), "")));
    return settles.get(name);
  };
  const elsewhere = /(?<![\w$-])(?:eval|source)(?![\w-])|(?:^|[;&|\n({!]|\b(?:then|do|else|if|while|until|command|builtin)[ \t])[ \t]*\.[ \t]/.test(tail);
  return (start) => {
    if (at.has(start)) return at.get(start);
    if (ps || elsewhere || start < i) return null;
    // what is left of the text before it without the here-documents that ended, whole strings, escapes and comments: a << or a ' still
    // open is text another shell may be given
    const before = endedHereTexts(command.slice(i, start));
    if (before.includes("<<") || before.replace(/\\[\s\S]|"[^"\\]*(?:\\[\s\S][^"\\]*)*"|'[^']*'|(?<![^\s;&|(])#[^\n]*/g, "").includes("'")) return null;
    const w = shellWord(command, start, ps, vars);
    return w && w.value !== null && w.names.length <= 8 && closes(w.end) && w.names.every(kept) ? w.value : null;
  };
}

// The projects an approval-shaped tool call may act on, the session's own first-class: → [folders] (distinct: ≤ max the call names,
// then the session's), for a raw read of each one's .specs/roadmap.json (each one with the guard on judges the call — approval-hook.js).
// opts: { cwd (the payload's), env ({CLAUDE_PROJECT_DIR, SPEC_PROJECT_DIR}), named ([folders the call names: MCP projectDir, the edited
// file's project]), command (a shell command: its --project values, SPEC_PROJECT_DIR= assignments — the folders themselves —, cd
// targets — where the CLI acts from each: the probe's nearestProject, the CLI's own resolver walk — and the folder holding each
// .specs/ / .guardian/ a word names: a nested project's guarded files —, and the folder git's -C / --work-tree or a --chdir names), ps (it is
// PowerShell's), max }.
// The session's folders (the payload cwd — walked up like the CLI —, CLAUDE_PROJECT_DIR, SPEC_PROJECT_DIR) are Claude Code's / the
// user's: read even on a network share. A network path the AGENT names is refused unless it lies on a share the session is on.
function approvalProjects(opts = {}) {
  const P = probe();
  const env = opts.env || {};
  const cwd = usable(opts.cwd);
  const anchors = [env.CLAUDE_PROJECT_DIR, env.SPEC_PROJECT_DIR].map(usable).filter(Boolean);
  const session = [cwd, ...anchors].filter(Boolean);
  const shares = new Set(session.map(shareOf).filter(Boolean));
  const localBase = cwd && !isNetwork(cwd) ? path.resolve(cwd) : null;
  // a folder the agent named → its path, or null (unusable; a network path off the session's shares)
  const named = (v, base) => {
    const t = usable(v);
    if (!t) return null;
    const h = expandHome(t);
    if (isNetwork(h)) return shares.has(shareOf(h)) ? h : null;
    if (base && isNetwork(base)) { // relative to a network folder of the session's: on its share
      if (path.isAbsolute(h) || /^[A-Za-z]:/.test(h)) return path.resolve(h);
      return probe().trimSlashEnd(base) + "\\" + h.replace(/\//g, "\\");
    }
    try { return path.resolve(base || localBase || process.cwd(), h); } catch { return null; }
  };
  // (1.65.1) a word of a Bash command: Git Bash's /c/… is the drive's folder (Node reads it as \c\… on this drive: a folder that isn't
  // there, so the project at deny in it went unread)
  const worded = (v, base) => named(process.platform === "win32" && !opts.ps && typeof v === "string" ? v.trim().replace(/^\/([A-Za-z])(?:\/|$)/, (m, d) => d.toUpperCase() + ":/") : v, base);
  const out = [];
  const add = (d) => { if (d) out.push(d); };
  let truncated = false; // (FX1) a bound below left a folder the call names unread — the hook asks (fail closed)
  for (const d of Array.isArray(opts.named) ? opts.named : []) add(named(d, cwd));
  // (FX2, review 2 R2G-2) past the 64 KB read, a folder the command names is unread too: truncated when the unread tail may matter to
  // the guard — the hook's own pre-check, `candidate` (review 3, R3G-4: approvalMayBe alone missed its backtick writer test), on the
  // tail the engine's too-long rule reads (approval.js approvalGuardDecision: the last 64 characters read, then the rest)
  const full = typeof opts.command === "string" ? opts.command : "";
  const command = full.slice(0, 64 * 1024);
  if (full.length > command.length && candidate(full.slice(64 * 1024 - 64))) truncated = true;
  // (FX2, R2G-7) a folder the reader cannot place — a -C / --work-tree / --chdir / GIT_WORK_TREE value or a cd target holding a variable,
  // a substitution or a PowerShell ( … ) (`D=app; git -C $D checkout <old> -- .` from a monorepo's root): the project there is unread —
  // `unplaced`: the approval hook then lets the ENGINE judge the call (at ask, at least) rather than return before it; the engine reads
  // that folder as uncertain (a git pathspec then covers), and asks only where it finds a guard-down (a `cd "$TMP"` beside a harmless
  // command stays silent)
  let unplaced = false;
  const unreadable = (t) => /[$`%]/.test(t) || t.startsWith("(");
  if (RE_DIR_OPEN.test(command)) unplaced = true;
  if (command) {
    for (const m of command.matchAll(RE_PROJECT_FLAG)) add(worded(m[1] || m[2] || m[3], cwd));
    for (const m of command.matchAll(RE_ENV_SET)) add(worded(m[1] || m[2] || m[3], cwd));
    let base = cwd; // cd's chain: `cd a && cd b` ends in a/b (each also read from cwd)
    let n = 0;
    let values = null; // (1.65.1) cdValues, read once a target needs it
    for (const m of command.matchAll(RE_CD)) {
      if (++n > 16) { truncated = true; break; }
      let t = m[1] || m[2] || m[3];
      if (!t || t === "-") continue;
      if (unreadable(t)) {
        if (!values) values = cdValues(command, opts.ps === true);
        t = values(m.index + m[0].length - t.length - (m[3] ? 0 : 2));
        // (on win32 a POSIX path that is no drive's — /tmp, /opt — is a folder of Git Bash's own: not placed)
        if (!t || (process.platform === "win32" && !opts.ps && /^\/(?![A-Za-z](?:\/|$))/.test(t)) || !worded(t, base)) { unplaced = true; continue; }
      }
      for (const b of new Set([base, cwd])) {
        const d = worded(t, b);
        if (d) add(P.nearestProject(d) || d);
      }
      const next = worded(t, base);
      if (next) base = next;
    }
    // the folders holding a .specs/ / .guardian/ a word names (≤ 16), each from the session's folder and the last cd target; (FX1,
    // review 1 R1G-5) and the folder a word sets for the program after it — git's `-C <dir>` / `--work-tree[=]<dir>`, a GIT_WORK_TREE=
    // assignment, a launcher's `--chdir` (≤ 16, each read as a cd target is: the project there is a candidate — `git -C app checkout
    // <old> -- .` from a monorepo's root acts on app/'s files)
    const parents = new Set();
    let prev = "";
    const dirs = new Set(); // (distinct folder words: `git -C a …` ×20 names one)
    for (const m of command.matchAll(RE_PATH_WORD)) {
      const word = m[1] || m[2] || m[3] || "";
      const set = /^(?:-C|--work-tree|--chdir)$/.test(prev) ? word : (/^(?:--work-tree|--chdir|GIT_WORK_TREE)=([\s\S]+)$/i.exec(word) || [])[1];
      prev = word;
      if (set && unreadable(set)) unplaced = true;
      else if (set && !dirs.has(set) && dirs.size >= 16) truncated = true;
      else if (set && !dirs.has(set)) {
        dirs.add(set);
        for (const b of new Set([base, cwd])) { const d = worded(set, b); if (d) add(P.nearestProject(d) || d); }
      }
      const w = word.replace(/^-[^=\\/]*=/, "");
      // (or, on win32, an 8.3 alias of one: `cp evil sub/SPECS~1/guardian.cjs` acts on sub/ — specsParentOf reads it too)
      if (!RE_GUARDED_SEG.test(w) && !(process.platform === "win32" && P.shortDirAt(w) >= 0)) continue;
      const parent = P.specsParentOf(w);
      if (parent === "." || parents.has(parent)) continue;
      // (FX2, R2G-2) the bound counts spellings: 16 of ONE folder (`src/.specs/x ./src/.specs/x …`) filled it — a new folder past it is
      // unread, never dropped in silence
      if (parents.size >= 16) { truncated = true; continue; }
      parents.add(parent);
      for (const b of new Set([cwd, base])) add(worded(parent, b));
    }
  }
  // the session's own folders always (≤ max of the call's — a command naming many folders never pushes them out), after the call's
  const key = (d) => (process.platform === "win32" || process.platform === "darwin" ? String(d).toLowerCase() : String(d));
  const distinct = (list, seen) => list.filter((d) => d && !seen.has(key(d)) && seen.add(key(d)));
  const all = distinct(out, new Set());
  const called = all.slice(0, opts.max || 12);
  if (all.length > called.length) truncated = true;
  const own = [cwd && (P.nearestProject(cwd) || cwd), ...anchors.map((a) => (isNetwork(a) ? a : path.resolve(a)))];
  // (FX1, review 1 R1G-5's class) `truncated`: past a bound, a folder the call names went unread — a decoy list before `git -C app …`
  // pushed app/ out; the approval hook then asks whatever the read ones say (approval-hook.js decide)
  const list = called.concat(distinct(own, new Set(called.map(key))));
  return Object.defineProperties(list, { truncated: { value: truncated }, unplaced: { value: unplaced } });
}
// (1.52) May a folder the command names hold a project `guarded` says yes to — it is one, or a folder directly in it is (under a wildcard, or
// where the command lists what it takes: one folder further; where it finds it at any depth: two)? In a session with no guarded project the
// approval hook loads the engine only then (a superset of what the engine reads: every word counts, whatever it does, quoted scripts' too, from
// every folder a cd names; NEAR_READS folders looked at, NEAR_CDS cds: past those, yes) — or where the command puts a path together (a name it
// sets, another command's output, a list in braces, texts joined, an encoded script; a blank behind a backslash, quotes in quotes) or robocopy does it (the links in its folder): the engine reads that. The first one
// found ends it.
const NEAR_READS = 4096, NEAR_CDS = 64, RE_LISTS = /(?:^|[\s;&|("'])(?:find|ls|dir|gci|get-childitem|for|foreach)(?=[\s(]|$)|\s-inc[a-z]*[\s:]/i, RE_DEEP = /(?:^|[\s;&|("'])(?:find(?=\s|$)|(?:gci|get-childitem|ls|dir)(?=\s)[^;|\r\n]{0,400}?\s-(?:r(?:ec[a-z]*)?|de[a-z]*)(?=[\s;|)]|$)|for\s[^;|\r\n]{0,400}?\/r\s)|\s-inc[a-z]*[\s:]/i;
const RE_SETS_NAME = /(?:^|[\s;&|({\]"'])(?:\$[\w:]+[ \t]*\+?=(?!=)|[A-Za-z_]\w*\+?=|set[ \t]+"?\w+=)/i, RE_BUILDS = /\bjoin-path\b|\brobocopy\b|\s-f\s|["'\w)][ \t]*\+[ \t]*["'$(]|\{[^{}\s,]*,[^{}\s]*\}|\{\w+\.\.\w+\}|\$\{\w+:?[-=]|\$['(]|`|\\[\s"']/i;
const RE_ENCODED = /(?:^|\s)[-/]e[a-z]*\s+[A-Za-z0-9+/]{8,}/i;
function nearGuarded(cwd, command0, guarded) {
  if ((command0.includes('"') && command0.includes("'")) || (/[$%]/.test(command0) && RE_SETS_NAME.test(command0)) || RE_BUILDS.test(command0) || (/powershell|pwsh/i.test(command0) && RE_ENCODED.test(command0))) return true;
  const P = probe(), fs = require("fs"), home = require("os").homedir(), win = process.platform === "win32", seen = new Set();
  let left = NEAR_READS;
  // (`cd..`, `cd\`: a blank after it; `cd` alone: home)
  const command = command0.replace(/((?:^|[\s;&|({"'@])(?:cd|chdir))(?=[\\/.])/gi, "$1 ").replace(/((?:^|[\s;&|({])cd)[ \t]*(?=$|[;&|)\r\n])/g, "$1 ~ ");
  const put = (t) => t.replace(/^[\\/]{2}[?.][\\/](?=[A-Za-z]:)/, "").replace(/\$(?:\{PWD\}|PWD(?!\w))(?:\.(?:Provider)?Path)?|%CD%/gi, ".").replace(/\$(?:\{HOME\}|HOME(?!\w)|env:USERPROFILE|env:HOME)|%USERPROFILE%/gi, () => home).replace(/^~(?=$|[\\/])/, () => home)
    .replace(win ? /^\/([A-Za-z])(?=\/|$)/ : /^(?!)/, (m, d) => d + ":/");
  const at = (t, b) => { try { const p = path.resolve(b, t); return P.isNetwork(p) ? null : p; } catch { return null; } };
  const bases = new Set([path.resolve(cwd)]), words = new Set(), cds = [...command.matchAll(RE_CD)];
  if (cds.length > NEAR_CDS) return true;
  for (const m of command.matchAll(RE_PATH_WORD)) words.add(m[1] || m[2] || m[3] || "");
  for (const t of [command, command.replace(/["'`^]/g, "")]) for (const w of t.split(/[\s"'`;|&<>()]+/)) words.add(w.replace(/^-[A-Za-z]+:(?=.)/, ""));
  for (const m of cds) { const t = put(m[1] || m[2] || m[3] || ""); for (const b of [...bases].slice(-32)) { const d = /[$`%]/.test(t) ? null : at(t, b); if (d && bases.size < 64) bases.add(d); } }
  // (links: those too — a wildcard before another name, or a separator, goes through them, and a listing of every depth may)
  const inside = (d, links) => { left--; try { return fs.readdirSync(d, { withFileTypes: true }).filter((x) => (x.isDirectory() && !x.isSymbolicLink()) || (links && x.isSymbolicLink())).map((x) => path.join(d, x.name)); } catch { return []; } };
  const holds = (d, down) => {
    if (left < 0) return true;
    const key = d + "\n" + down;
    if (seen.has(key)) return false;
    seen.add(key);
    const is = (x) => fs.existsSync(path.join(x, ".specs")) && guarded(x), subs = inside(d, lists > 1);
    left -= subs.length;
    return is(d) || subs.some(is) || (down > 0 && subs.some((x) => !/[\\/](?:node_modules|\.git)$/.test(x) && holds(x, down - 1)));
  };
  const lists = RE_LISTS.test(command) ? (RE_DEEP.test(command) ? 2 : 1) : 0, from = (t, look) => [...bases].some((b) => { const d = at(t, b); return !!d && look(d); });
  // (names after a wildcard's: in each folder it may take)
  const takes = (d, [n, ...more], ends) => left < 0 || (n === undefined ? holds(d, lists) : !/[*?[]/.test(n) ? takes(path.join(d, n), more, ends) : (!more.length && holds(d, lists || 1)) || ((more.length > 0 || ends) && inside(d, true).some((x) => takes(x, more, ends))));
  for (const w0 of words) for (const w1 of w0.includes("=") ? [w0, w0.slice(w0.indexOf("=") + 1)] : [w0]) for (const w2 of w1.split(",")) {
    const w = put(w2), wild = w.search(/[*?[{$`%]/), t = wild < 0 ? w : w.slice(0, Math.max(w.lastIndexOf("/", wild), w.lastIndexOf("\\", wild)) + 1) || ".";
    const rest = wild < 0 || /[{$`%]/.test(w) ? [] : w.slice(w.startsWith(t) ? t.length : 0).split(/[\\/]+/).filter(Boolean);
    if (t && t[0] !== "-" && from(t, (d) => (rest.length ? takes(d, rest, /[\\/]\.?$/.test(w)) : holds(d, lists || (wild >= 0 ? 1 : 0))))) return true;
  }
  return lists > 0 && from(".", (d) => holds(d, lists));
}

// A per-session marker file in the OS temp folder: dev-spec-<kind>-<sha1(session id), 16 hex>.flag (the session id is Claude Code's;
// hashed, so no path is ever built from it).
const sessionHash = (sessionId) => require("crypto").createHash("sha1").update(String(sessionId)).digest("hex").slice(0, 16);
function sessionFlagFile(kind, sessionId) {
  return path.join(os.tmpdir(), "dev-spec-" + String(kind).replace(/[^a-z0-9-]/gi, "") + "-" + sessionHash(sessionId) + ".flag");
}

// ---- a hook's own store in the OS temp folder (1.45 the read-only check's records; 1.54 the after-check's snapshots) ---------------
// os.tmpdir()/dev-spec-<kind>[-<uid>]/<sha1(session id), 16 hex>/… — one base per user: a POSIX temp folder is shared (/tmp), so another
// account's folder never stands in the way (its name carries the uid); Windows' temp folder is the user's own. Hook-owned raw fs, never
// under .specs/. The folders are 0700 and, on POSIX, this user's: a folder that is not (a link, a file, another user's) is refused.
const posixUser = () => process.platform !== "win32" && typeof process.getuid === "function";
const storeBase = (kind) => path.join(os.tmpdir(), "dev-spec-" + kind + (posixUser() ? "-" + process.getuid() : ""));
const storeSessionDir = (base, sessionId) => path.join(base, sessionHash(sessionId));
// a folder of ours, as it is: a real folder (never a link), on POSIX this user's and 0700 (tightened when it is ours)
function isOwnDir(d) {
  const fs = require("fs");
  let st;
  try { st = fs.lstatSync(d); } catch { return false; }
  if (!st.isDirectory()) return false;
  if (!posixUser()) return true;
  if (st.uid !== process.getuid()) return false;
  if ((st.mode & 0o077) !== 0) { try { fs.chmodSync(d, 0o700); } catch { return false; } }
  return true;
}
function ownDir(d) {
  try { require("fs").mkdirSync(d, { mode: 0o700 }); } catch (e) { if (!e || e.code !== "EEXIST") return false; }
  return isOwnDir(d);
}
// written whole or not at all: an exclusive temp twin (a leftover of this pid removed first, never written through) renamed over it
function writeStoreFile(file, data) {
  const fs = require("fs");
  const tmp = file + "." + process.pid + ".tmp";
  try {
    try { fs.unlinkSync(tmp); } catch { /* none */ }
    fs.writeFileSync(tmp, data, { flag: "wx", mode: 0o600 });
    fs.renameSync(tmp, file);
    return true;
  } catch {
    try { fs.unlinkSync(tmp); } catch { /* never written */ }
    return false;
  }
}
const writeStoreJson = (file, value) => writeStoreFile(file, JSON.stringify(value));
// the session folders last written more than maxMs ago but `keep` — one readdir of the base, never of the temp folder itself
function sweepStore(base, keep, nowMs, maxMs) {
  const fs = require("fs");
  let names;
  try { names = fs.readdirSync(base); } catch { return; }
  for (const n of names) {
    if (n === keep || !/^[0-9a-f]{16}$/.test(n)) continue;
    const d = path.join(base, n);
    try {
      const st = fs.lstatSync(d);
      if (st.isDirectory() && nowMs - st.mtimeMs > maxMs) fs.rmSync(d, { recursive: true, force: true });
    } catch { /* left for the next sweep */ }
  }
}

// ---- the after-check's store (1.54, hooks/after-hook.js) -------------------------------------------------------------------------
// <store>/<session>/<tool_use_id>.pre.json (the snapshot before a call), .asked (the approval guard asked the user about that call — this
// hook writes it, the after-check reads it: an approved call's changes are the user's), blobs/ (the guarded files' bytes before), kept/
// (the agent's version of each undone file). DEV_SPEC_TEST_AFTER_DIR (an absolute folder) stands in for the base in the tests.
const RE_TOOL_ID = /^[\w-]{1,128}$/; // a tool_use_id names a file
// The tools the after-check looks at — hooks.json's after-hook matcher, read the same way: the shells and other MCP servers' tools (dev-spec's
// own MCP tools are the engine: journaled, and the approval-shaped ones guarded on their own).
const AFTER_SHELLS = new Set(["Bash", "PowerShell"]);
const OWN_MCP_PREFIX = "mcp__plugin_dev-spec-driven_spec-driven__";
const afterChecked = (tool) => typeof tool === "string" && (AFTER_SHELLS.has(tool) || (tool.startsWith("mcp__") && !tool.startsWith(OWN_MCP_PREFIX)));
function afterBase(env = process.env) {
  const t = env.DEV_SPEC_TEST_AFTER_DIR;
  return typeof t === "string" && t.trim() && path.isAbsolute(t) ? t : storeBase("after");
}
// The ids a call's payload carries → { session, id } (either null when absent or unusable). A payload past the hook's parse limit is read
// by its JSON text: a key at the top level is the only one whose quote is no escaped one (a string value holds `\"`).
const topKey = (raw, k) => { const m = new RegExp('"' + k + '"\\s*:\\s*"([^"\\\\]{1,4096})"').exec(String(raw || "")); return m ? m[1] : null; };
function callIds(payload, raw) {
  const ok = (s, re) => (typeof s === "string" && s.trim() && s.length <= 4096 && (!re || re.test(s)) ? s : null);
  if (payload && typeof payload === "object") return { session: ok(payload.session_id), id: ok(payload.tool_use_id, RE_TOOL_ID) };
  return { session: ok(topKey(raw, "session_id")), id: ok(topKey(raw, "tool_use_id"), RE_TOOL_ID) };
}
// The approval hook asked the user about this call (its answer `out`: permissionDecision "ask") → the marker the after-check reads:
// { t, dirs (the guarded projects the ask was about), all (no project known: a deadline's or an engine failure's ask — every one), c (a
// tool the after-check looks at — afterChecked: its PostToolUse ends the marker; another tool's never does, so its marker counts for
// nothing for its own agent and, for any other call, only when its ask came during that call), a (the subagent), bg (a Monitor), f (1.55:
// a Write / Edit / NotebookEdit — the one file it writes, as journal keys: the path's readings and, a link, its target — beside another
// call it covers that file alone; its path unread, e.g. from a payload past the parse limit: every file of its projects) }.
// Never throws, never changes the answer.
const FILE_TOOLS = { Write: "file_path", Edit: "file_path", NotebookEdit: "notebook_path" };
function askedFiles(tool, payload, raw) {
  try {
    const k = FILE_TOOLS[tool];
    if (!k) return null;
    const ti = payload && typeof payload === "object" ? payload.tool_input : null;
    const fp = payload && typeof payload === "object" ? (ti && typeof ti === "object" ? ti[k] : null) : topKey(raw, k);
    const cwd = payload && typeof payload === "object" ? payload.cwd : topKey(raw, "cwd");
    if (typeof fp !== "string" || !fp.trim()) return null;
    const fs = require("fs"), P = probe();
    const keys = new Set();
    for (const t of P.editTargets(fp, typeof cwd === "string" ? cwd : undefined)) {
      keys.add(P.fileKey(t));
      try { keys.add(P.fileKey(fs.realpathSync.native(t))); } catch { /* not there yet */ }
    }
    return keys.size ? [...keys] : null;
  } catch { return null; }
}
function markAsked(payload, raw, out, dirs) {
  try {
    const h = out && out.hookSpecificOutput;
    if (!h || h.permissionDecision !== "ask") return;
    const tool = payload && typeof payload === "object" ? (typeof payload.tool_name === "string" ? payload.tool_name : payload.toolName) : topKey(raw, "tool_name");
    const { session, id } = callIds(payload, raw);
    if (!session || !id) return;
    const base = afterBase(), dir = storeSessionDir(base, session);
    if (!ownDir(base) || !ownDir(dir)) return;
    const list = Array.isArray(dirs) ? dirs.filter((d) => typeof d === "string" && d) : [];
    // a: the subagent the call is made in (hook input's agent_id; none on the main thread) · bg: a Monitor, whose command runs on
    const agent = payload && typeof payload === "object" ? payload.agent_id : topKey(raw, "agent_id");
    const files = askedFiles(tool, payload, raw);
    writeStoreJson(path.join(dir, id + ".asked"), { t: Date.now(), dirs: list, all: !list.length, c: afterChecked(tool),
      ...(typeof agent === "string" && agent ? { a: agent } : {}), ...(tool === "Monitor" ? { bg: true } : {}), ...(files ? { f: files } : {}) });
  } catch { /* no marker: the after-check judges the call as unasked */ }
}
// A Write / Edit target that can't be one: its text names no .specs, no 8.3 short name (`SPECS~1`, `ROADMA~1.JSO`) and none of
// the guarded file names (a trailing dot or space too: Win32 drops it) — through a folder linked to .specs/ (`sx/roadmap.json`) only its
// real path names .specs. The approval hook's pre-check (it asks about no other target, so it marks none) and endAsked's.
const RE_EDIT_MAYBE = /\.specs|\.guardian|~\d|(?:^|[\\/])(?:roadmap\.json|\.state\.json|observed\.jsonl|guardian\.cjs|baseline\.json)[\s.]*$/i;
// (1.55) A call's asked marker stamped with its end — at the PostToolUse of a tool the after-check never sees (Write, Edit, NotebookEdit:
// spec-hook.js), so its span [t, end] is known, as the after-hook stamps its own calls'. (review 1 R2-05) Only a target the approval
// hook could have asked about (RE_EDIT_MAYBE: a regex on every edit of every project), then one lstat when there is no marker. Never throws.
function endAsked(payload, now = Date.now()) {
  const fs = require("fs");
  try {
    const ti = payload && typeof payload === "object" && payload.tool_input && typeof payload.tool_input === "object" ? payload.tool_input : {};
    const fp = typeof ti.file_path === "string" ? ti.file_path : typeof ti.notebook_path === "string" ? ti.notebook_path : "";
    if (!RE_EDIT_MAYBE.test(fp)) return;
    const { session, id } = callIds(payload);
    if (!session || !id) return;
    const base = afterBase(), dir = storeSessionDir(base, session), f = path.join(dir, id + ".asked");
    const st = fs.lstatSync(f);
    if (!st.isFile() || !isOwnDir(dir)) return;
    const m = JSON.parse(fs.readFileSync(f, "utf8"));
    if (!m || typeof m !== "object" || Array.isArray(m) || typeof m.t !== "number" || typeof m.end === "number") return;
    writeStoreJson(f, { ...m, end: now });
  } catch { /* none, or not ours: nothing stamped */ }
}

// The language of a fence's deny (hooks/e2e-hook.js, 1.46; hooks/schedule-hook.js, 1.47): the raw meta.lang of the first session
// project at or above an absolute cwd whose roadmap.json (a regular file only) names one, else "en". Read on a deny only, after the
// decision; never throws.
function rawLangOf(cwd) {
  try {
    if (typeof cwd !== "string" || !path.isAbsolute(cwd)) return "en";
    const P = probe();
    for (const proj of P.sessionProjects({ cwd })) {
      const r = P.readRegularJson(path.join(proj, ".specs", "roadmap.json"));
      if (r && r.meta && typeof r.meta.lang === "string") return r.meta.lang;
    }
  } catch { /* the default */ }
  return "en";
}

// the stop gate's claim scan as the Stop hook's pre-filter, BEFORE the engine loads. f: hooks/stop-claims.generated.json
// (scripts/build.js: the engine's own claim patterns, word wrapper and prose regexes — guards.js stopClaimFilter). claimProse is the
// engine's stopProse run with those regexes (the message's tail without fenced code, HTML comments — core.js replaceHtmlCommentSpans'
// scan —, inline code and quoted lines); claimMatch: does any claim pattern, word-bounded as stopPatterns compiles it, match that prose?
// A superset of stopClaims' `claim` — negations and questions stay the engine's to judge. mcp/tests/10-guards-guard-downs.js checks the
// prose is the engine's on every input it tries, and that no message the engine reads as a claim is filtered out.
function claimProse(message, p) {
  const s = String(message == null ? "" : message).replace(/\r\n?/g, "\n");
  const unfenced = s.slice(-p.max).replace(new RegExp(p.fence.source, p.fence.flags), "$1");
  let out = "", at = 0;
  for (let i = unfenced.indexOf("<!--"); i !== -1;) {
    const j = unfenced.indexOf("-->", i + 4);
    if (j === -1) break;
    out += unfenced.slice(at, i) + " ";
    at = j + 3;
    i = unfenced.indexOf("<!--", at);
  }
  const quote = new RegExp(p.quote.source, p.quote.flags);
  return (at ? out + unfenced.slice(at) : unfenced).replace(new RegExp(p.code.source, p.code.flags), " ")
    .split("\n").filter((l) => !quote.test(l)).join("\n");
}
// the engine's stopPlain over that prose: emphasis is no word (the build's regex — a filter without one throws: the engine decides).
function claimPlain(prose, p) {
  return prose.replace(new RegExp(p.emphasis.source, p.emphasis.flags), "");
}
// what the pre-filter's regexes scan, as the engine's stopScan: a prose holding a character past U+00FF → its exact one-byte
// projection, each pattern source rewritten for it (mcp/lib/latin1-scan.js — the regexes' two-byte code cost ~30 ms more here);
// else the prose as a one-byte copy (a wide character inside a code fence left it two-byte). → { text, source(src) → the source to
// compile }. f: the generated filter (its wrapper, claims and triggers make the table).
function claimScan(prose, f) {
  const same = (s) => s;
  if (!/[^\x00-\xff]/.test(prose)) return { text: Buffer.from(prose, "latin1").toString("latin1"), source: same };
  const L1 = require(path.join(__dirname, "..", "mcp", "lib", "latin1-scan.js"));
  const table = L1.latin1Table([f.word.pre + f.word.post, ...f.claims, ...(Array.isArray(f.triggers) ? f.triggers : []).map((t) => t.source)]);
  const pr = table && L1.latin1Text(prose, table);
  return pr ? { text: pr.text, source: (s) => L1.latin1Pattern(s, table) } : { text: prose, source: same };
}
// ONE alternation of every pattern, each inside the word wrapper's group: a match exists at some position for some pattern exactly
// when the alternation matches there (backtracking tries every alternative) — and it compiles once (34 patterns apart: ~19 ms).
// scan: claimScan's (the caller made it for the trigger test already), else made here from the message.
function claimMatch(message, f, scan) {
  if (!f.claims.length) return false;
  const sc = scan || claimScan(claimPlain(claimProse(message, f.prose), f.prose), f);
  return new RegExp(sc.source(f.word.pre + "(?:" + f.claims.join(")|(?:") + ")" + f.word.post), String(f.word.flags).replace("g", "")).test(sc.text);
}

module.exports = { runHook, runByDeadline, deadlineMs, DEADLINE_MS, STUCK_MS, WORKER_LIMITS, finish, payloadOf, eventOf, probe, candidate, wholeCandidate, nearGuarded, isNetwork, shareOf, approvalProjects, sessionFlagFile, sessionHash, storeBase,
  storeSessionDir, isOwnDir, ownDir, writeStoreFile, writeStoreJson, sweepStore, afterBase, afterChecked, callIds, markAsked, endAsked, RE_EDIT_MAYBE, RE_TOOL_ID, rawLangOf, claimProse, claimPlain, claimScan, claimMatch,
  unexpandedVar, RE_DOTDOT, fileUriToPath, parseProjectDir };
// the probe's names, read through on first use — readJson is its readJsonFile
for (const [name, key] of [["utf16OrUtf8"], ["textOf"], ["jsonOf"], ["readText"], ["readJson", "readJsonFile"], ["isUtf16"], ["fsTargetPath"],
  ["editTargets"], ["nearestSpecs"], ["RE_UNEXPANDED_VAR"]]) {
  Object.defineProperty(module.exports, name, { enumerable: true, get: () => probe()[key || name] });
}
