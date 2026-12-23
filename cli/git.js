"use strict";

/**
 * git, as the CLI runs it — ONE way: `gitRun(args, {cwd})`. The engine never runs git (MCP reads the repository's files);
 * the CLI reads what git says where a command needs it — the commit a `done --run` / `finish --run` is made on (`gitState`),
 * `log` (the commits citing a task), Git Bash's folder (`--exec-path`), a feature's own branch (`branchFacts`, then `git switch`)
 * — and writes only where the user asked it to: `merge-state --install / --uninstall` (git config), the switch to a feature's
 * branch, `git merge-file` for a hand-written overview. One read writes git objects (1.45, `baseCompare`, finish --run): `merge-tree
 * --write-tree` computes the trial merge with the feature's base in memory and stores its tree and blob objects — no ref, no index,
 * no working-tree file, no hook; unreferenced, so git's own gc prunes them — and it runs the merge drivers the repository's
 * .gitattributes name, as a merge would (dev-spec's own merge-state for `.state.json`).
 *
 * One environment for every call: GIT_OPTIONAL_LOCKS=0 (a read never takes the index lock a concurrent git needs — status
 * refreshes it otherwise; required locks, config / switch, are unaffected), GIT_TERMINAL_PROMPT=0 (never a credential prompt that
 * would hang a hook or a script), 64 MB of output (`log` over a large history), 30 s at most (a caller may ask less), no console
 * window on Windows. The user's locale is kept: no caller parses a translated message (exit codes, hex ids, porcelain, paths, the
 * log's fixed headers), and two show git's own stderr to the user (a failed `git config` / `git switch`), who reads it in their
 * language. The hooks call it too (1.45: hooks/readonly-hook.js, the read-only review's fingerprint).
 */

const { spawnSync } = require("child_process");

const GIT_MAX_BUFFER = 64 * 1024 * 1024;
const GIT_TIMEOUT_MS = 30000;

// (1.62) Windows looks for a bare program name in the folder it is started in BEFORE the PATH: a repository holding its own `git.exe` had it run
// by every git call here, the read-only review's hook among them — a plain clone can carry one. libuv honours this variable of the CALLING
// process, so it is set around the start alone: left in the environment, a `_Verify:_` command would no longer find its own `gradlew`.
const NO_CWD_SEARCH = "NoDefaultCurrentDirectoryInExePath";
function fromPathOnly(start) {
  if (process.platform !== "win32" || process.env[NO_CWD_SEARCH] !== undefined) return start();
  process.env[NO_CWD_SEARCH] = "1";
  try { return start(); } finally { delete process.env[NO_CWD_SEARCH]; }
}

// The environment every git call gets (the CLI's — the process environment unless given).
const gitEnv = (env) => ({ ...(env || process.env), GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" });

// The environment of a read that stays on this machine (1.62; the trial merge's since 1.45). In a repository whose own .git/config names
// a promisor remote (a partial clone, or a folder someone prepared), a missing object is FETCHED on any read, `cat-file` too, by the command
// that remote names (`remote.<n>.uploadpack`, core.sshCommand). GIT_NO_LAZY_FETCH: git 2.44+; GIT_ALLOW_PROTOCOL: no transport at all, any git.
// For the after-check's `cat-file` (after a Bash call, nobody asking for it): a missing object is then missing. spec_metrics asks `mayFetch`
// first and reads nothing there: a state file taken as missing would read as "no revert took a finish away".
const LAZY_OFF = () => ({ ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "none" });

// → { ok, status, stdout, stderr, error } — ok: git ran and exited 0. `error`: git could not run (not installed, ENOENT; the
// timeout, ETIMEDOUT; output past the buffer, ENOBUFS) or spawnSync threw. Never throws. opts.timeout: a shorter limit than the 30 s
// (1.45: the read-only review's hook, inside its own 10 s). opts.input: what git reads on stdin; opts.buffer: stdout as bytes (1.54: the
// after-check's `cat-file --batch`, a file's committed bytes).
function gitRun(args, opts) {
  const o = opts || {}, env = gitEnv(o.env);
  let r;
  try {
    r = fromPathOnly(() => spawnSync("git", args, { cwd: o.cwd, encoding: o.buffer === true ? "buffer" : "utf8", input: o.input, timeout: o.timeout > 0 ? o.timeout : GIT_TIMEOUT_MS, windowsHide: true, maxBuffer: GIT_MAX_BUFFER, env }));
  } catch (e) {
    return { ok: false, status: null, stdout: "", stderr: "", error: e };
  }
  const error = (r && r.error) || null;
  const out = o.buffer === true ? (r && Buffer.isBuffer(r.stdout) ? r.stdout : Buffer.alloc(0)) : String((r && r.stdout) || "");
  return { ok: !error && r.status === 0, status: r ? r.status : null, stdout: out, stderr: String((r && r.stderr) || ""), error };
}
// What git printed when it succeeded, else null (git missing, not a repository, a failed command).
function gitText(args, opts) {
  const r = gitRun(args, opts);
  return r.ok ? r.stdout : null;
}

// {commit, dirty} for evidence — {} without git / a repository / a commit (silently: git is optional). .specs/ (ticks, state) is
// not the code under test.
function gitState(cwd) {
  const commit = String(gitText(["rev-parse", "--short", "HEAD"], { cwd }) || "").trim();
  if (!/^[0-9a-f]{4,40}$/i.test(commit)) return {};
  // (and dev-guardian's report sets, .guardian/reports/ — written by its gate on every run, never code: 1.30)
  const st = gitText(["status", "--porcelain", "--", ".", ":(exclude).specs", ":(exclude).guardian/reports"], { cwd });
  return st == null ? { commit } : { commit, dirty: st.trim() !== "" };
}

// What git says in the project folder before a feature is created on its own branch (create / bugfix / spike --branch) →
// undefined (git can't run here: the engine reads the repository's files instead) · { repo: false } (not inside a work tree) ·
// { repo: true, base, commit, current, exists(name) } — read only (rev-parse, symbolic-ref: no lock, no network).
function branchFacts(cwd) {
  const inside = gitRun(["rev-parse", "--is-inside-work-tree"], { cwd });
  if (inside.error) return undefined;
  if (inside.status !== 0 || inside.stdout.trim() !== "true") return { repo: false };
  const sym = gitRun(["symbolic-ref", "--quiet", "--short", "HEAD"], { cwd }); // the branch HEAD names — an unborn one too; exit 1: detached
  const base = sym.ok ? sym.stdout.trim() || null : null;
  const rev = gitRun(["rev-parse", "--verify", "--quiet", "HEAD^{commit}"], { cwd }); // nothing yet in a repository without a commit
  const sha = rev.ok ? rev.stdout.trim() : "";
  return { repo: true, base, commit: /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(sha) ? sha : null, current: base,
    exists: (name) => { const s = gitRun(["rev-parse", "--verify", "--quiet", "refs/heads/" + name], { cwd }); return s.error ? null : s.status === 0; } };
}

// What finish --run needs to pick dev-guardian's diff base (1.33, engine guardianDiffBase) → null (git can't run here, or no work
// tree) · { head — HEAD's commit —, current — the branch HEAD names (null: detached) —, currentRef — the same as its FULL name
// (`refs/heads/main`: `--short` says `heads/main` when a tag `main` exists, 1.45 review 3 R3R-4) —, defaultBranch / defaultRef — origin/HEAD's
// ("origin/main", refs/remotes/origin/main) when it resolves to a commit (a remote default renamed leaves origin/HEAD dangling), else
// a local main / master (refs/heads/…), else null —, resolve(ref) → its commit id | null, ancestor(a, b) → true (commit a is b or an
// ancestor of it: `merge-base --is-ancestor`) | false | null (git could not tell; ids only) } — read only, no network.
const isId = (s) => /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(s);
// A ref's commit id (`rev-parse --verify --quiet <ref>^{commit}`) → the id | null (no such ref, not a commit, git can't run)
function commitOf(cwd, ref) {
  const r = gitRun(["rev-parse", "--verify", "--quiet", ref + "^{commit}"], { cwd });
  const sha = r.ok ? r.stdout.trim() : "";
  return isId(sha) ? sha : null;
}
function diffBaseFacts(cwd) {
  const inside = gitRun(["rev-parse", "--is-inside-work-tree"], { cwd });
  if (inside.error || inside.status !== 0 || inside.stdout.trim() !== "true") return null;
  const resolve = (ref) => commitOf(cwd, ref);
  const ancestor = (a, b) => {
    if (!isId(a) || !isId(b)) return null;
    const r = gitRun(["merge-base", "--is-ancestor", a, b], { cwd });
    return r.error ? null : r.status === 0 ? true : r.status === 1 ? false : null;
  };
  const sym = gitRun(["symbolic-ref", "--quiet", "--short", "HEAD"], { cwd });
  const full = gitRun(["symbolic-ref", "--quiet", "HEAD"], { cwd });
  const origin = gitRun(["symbolic-ref", "--quiet", "--short", "refs/remotes/origin/HEAD"], { cwd });
  const o = origin.ok ? origin.stdout.trim() : "";
  let def = o && resolve("refs/remotes/" + o) ? { name: o, ref: "refs/remotes/" + o } : null;
  if (!def) { const b = ["main", "master"].find((x) => resolve("refs/heads/" + x)); if (b) def = { name: b, ref: "refs/heads/" + b }; }
  return { head: resolve("HEAD"), current: sym.ok ? sym.stdout.trim() || null : null, currentRef: full.ok ? full.stdout.trim() || null : null,
    defaultBranch: def ? def.name : null, defaultRef: def ? def.ref : null, resolve, ancestor };
}

// finish --run (1.45): how the checked HEAD stands against the branch the feature merges into (engine featureBase's ref), measured
// BEFORE the checks run → null (git can't run, no HEAD commit, the ref doesn't resolve) | { tip, head, behind, conflicts?,
// conflictsMore?, unknown? } — raw facts, the engine judges them. In order: the base's tip (commitOf); behind = `rev-list --count
// <head>..<tip>` (an integer, else null) — 0: the tip is HEAD or an ancestor of it, done; a repository that may fetch lazily (a partial
// clone — `extensions.partialClone`, or a remote marked `promisor` by a later `fetch --filter`: both spellings, one config call) →
// unknown "partial", nothing more (merge-tree would FETCH a missing blob from the network — dev-spec never fetches); else the trial
// merge in memory, `merge-tree --write-tree --name-only -z --no-messages <head> <tip>` with GIT_NO_LAZY_FETCH=1 (git 2.44+: the second
// line of defence): exit 0 clean, exit 1 the conflicting files (after the tree id; the first 20, `conflictsMore` the rest), any other
// exit unknown "git" (a shallow clone, unrelated histories, a git older than 2.38). Commit ids only as arguments; never throws.
// 1.46: two more reads. BASE-U, before the `behind` return (a stale local base reads behind 0): a `refs/heads/` base's upstream
// (`for-each-ref --format=%(upstream)` — a remote-tracking ref, else none: no upstream, a local one) → `upstream: {ref, beyond}`,
// beyond = `rev-list --count <up> --not <head> <tip>` (the upstream's commits neither the checked HEAD nor the base has — what a pull
// would bring that `behind` does not already name; as of the last fetch: dev-spec never fetches); a failure (a gone upstream) → no key.
// BASE-M, AFTER the partial check (a tree read in a treeless clone FETCHES on a git older than 2.44, which ignores GIT_NO_LAZY_FETCH):
// behind > 0 and the base's tip has the checked HEAD's tree (`rev-parse <tip>^{tree} <head>^{tree}` — a merge, a squash or a
// cherry-pick of this branch into an unmoved base) → `sameTree: true`, no trial merge (equal trees merge to themselves). The counts
// read commits only (no fetch in any partial clone); anything that reads a tree or a blob comes after the partial check.
const BASE_CONFLICTS_MAX = 20;
// May a read of this repository fetch (a partial clone, or a config that says so)? One config call; no answer is no reason to trust it.
const mayFetch = (cwd) => gitRun(["config", "--get-regexp", "^(extensions\\.partialclone|remote\\..*\\.promisor)$"], { cwd }).status !== 1;
function baseCompare(cwd, facts, ref) {
  const head = facts && isId(String(facts.head || "")) ? facts.head : null;
  if (!head || typeof ref !== "string" || !ref) return null;
  const tip = commitOf(cwd, ref);
  if (!tip) return null;
  const count = gitRun(["rev-list", "--count", head + ".." + tip], { cwd });
  const n = count.ok && /^\d+$/.test(count.stdout.trim()) ? parseInt(count.stdout.trim(), 10) : null;
  const out = { tip, head, behind: Number.isSafeInteger(n) ? n : null };
  if (ref.startsWith("refs/heads/")) {
    const up = String(gitText(["for-each-ref", "--format=%(upstream)", ref], { cwd }) || "").trim();
    if (/^refs\/remotes\/\S+$/.test(up)) {
      const r = gitRun(["rev-list", "--count", up, "--not", head, tip], { cwd, env: LAZY_OFF() });
      const k = r.ok && /^\d+$/.test(r.stdout.trim()) ? parseInt(r.stdout.trim(), 10) : null;
      if (Number.isSafeInteger(k)) out.upstream = { ref: up, beyond: k };
    }
  }
  if (out.behind === 0) return out;
  if (mayFetch(cwd)) return { ...out, unknown: "partial" };
  if (out.behind > 0) {
    const trees = String(gitText(["rev-parse", tip + "^{tree}", head + "^{tree}"], { cwd, env: LAZY_OFF() }) || "").trim().split(/\r?\n/);
    if (trees.length === 2 && isId(trees[0]) && trees[0] === trees[1]) return { ...out, sameTree: true };
  }
  const mt = gitRun(["merge-tree", "--write-tree", "--name-only", "-z", "--no-messages", head, tip], { cwd, env: LAZY_OFF() });
  if (!mt.error && mt.status === 0) return out;
  if (mt.error || mt.status !== 1) return { ...out, unknown: "git" };
  const files = mt.stdout.split("\0").slice(1).filter(Boolean);
  return { ...out, conflicts: files.slice(0, BASE_CONFLICTS_MAX), ...(files.length > BASE_CONFLICTS_MAX ? { conflictsMore: files.length - BASE_CONFLICTS_MAX } : {}) };
}

// The `git log` arguments THE one git-log reader (the engine's parseGitLog) parses: the default ("medium") format with ISO dates, full
// hashes, no colour / decoration / signature, the paths each commit changed relative to the project folder (unquoted). `log <feature>`
// adds its window, the reverts read its filter.
const LOG_ARGS = Object.freeze(["-c", "core.quotePath=false", "-c", "log.showSignature=false", "log", "--no-color", "--no-decorate", "--no-abbrev-commit",
  "--pretty=medium", "--date=iso-strict", "--name-only", "--relative"]);
// What spec_metrics reads from git about reverts after a finish (1.45, engine metric.js revertsBlock) → null (git can't run here, or
// no work tree) · { partial: true } (a repository whose reads may fetch: nothing read, 1.62) · { log() → the text of HEAD's commits whose message holds git's `This reverts commit ` (a superset: the engine's line
// rule decides) | null — ONE call, memoized —, show(rev, rel) → the file at a commit (`<rev>:./<rel>`, project-relative) | null,
// stateFiles() → the feature state files git tracks at HEAD (a Set of project-relative paths) | null } — read only, no network, and no
// command the repository's config names (1.62: cli/tests/10-guards-hostile-project.js).
function revertFacts(cwd) {
  const inside = gitRun(["rev-parse", "--is-inside-work-tree"], { cwd });
  if (inside.error || inside.status !== 0 || inside.stdout.trim() !== "true") return null;
  if (mayFetch(cwd)) return { partial: true };
  let log;
  return {
    log: () => (log !== undefined ? log : (log = gitText([...LOG_ARGS, "-F", "--grep=This reverts commit ", "HEAD", "--"], { cwd }))),
    show: (rev, rel) => gitText(["cat-file", "blob", rev + ":./" + rel], { cwd }),
    stateFiles: () => {
      // (core.fsmonitor off: `ls-files` runs the command it names, 1.62)
      const t = gitText(["-c", "core.fsmonitor=false", "ls-files", "-z", "--", ":(glob).specs/*/.state.json", ":(glob).specs/_archive/*/.state.json"], { cwd });
      return t == null ? null : new Set(t.split("\0").filter(Boolean));
    },
  };
}

module.exports = { gitRun, gitText, gitEnv, gitState, branchFacts, diffBaseFacts, commitOf, baseCompare, revertFacts, fromPathOnly, LAZY_OFF, LOG_ARGS, GIT_MAX_BUFFER, GIT_TIMEOUT_MS };
