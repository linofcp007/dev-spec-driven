#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the e2e fence (1.46): what the e2e tester's browser calls may write and where they may go (zero-dependency).
 *
 * Wired from hooks/hooks.json as PreToolUse on exactly the tester's 26 tools (probe.js e2eHookMatcher: the Playwright MCP's 13 page
 * tools under its two server names — agents/spec-e2e-tester.md's `tools:` line). It ENFORCES, and fails CLOSED:
 *   - R-pre: only the tester's own calls — `agent_type` is spec-e2e-tester (the plugin's agent or a user's copy of it). Any other
 *     call (the main session's, another agent's) exits silent before probe.js or i18n loads: those browser calls are not this
 *     rule's. A payload that doesn't parse (cut short by the 2 s stdin safety net, or no JSON object) is denied when its text names
 *     the tester, silent otherwise.
 *   - Past R-pre, everything runs inside ONE try: any exception DENIES (`trouble`). Load-bearing: the runner turns a throw into an
 *     allow (hook-utils.js runHook — every other hook's "never block on its own trouble"), so a row injects one
 *     (mcp/tests/10-guards-e2e-hook.js).
 *   - R-file: a `filename` (the server WRITES that file: 4 of the tester's 13 tools take one) only on browser_take_screenshot, and
 *     only an image name (`<criterion ID>.png`, .jpg / .jpeg) by its ABSOLUTE local path — a drive path on Windows, `/…` elsewhere,
 *     never a network path: refused before any file-system call (probe.js isNetwork — a realpath of `\\host\share\…` opens an SMB
 *     connection from the hook, NTLM included) — straight into a folder that EXISTS and whose real path ends
 *     `.specs/<feature>/.execution/e2e` (the controller makes it, with its .gitignore, before the dispatch: the server would make a
 *     missing one itself, committable), the image itself no link and no hard link. Absolute only: the server resolves a relative
 *     one against its first root or the call's `_meta.cwd`, never the payload's cwd — an absolute path is the same file for every base.
 *   - R-origin: a typed navigation (browser_navigate) only to http(s) on this machine (probe.js isLoopbackUrl: localhost, [::1],
 *     127.x.y.z as WHATWG parses the host) or to an origin the controller wrote into an evidence folder's `origin` file
 *     (`.specs/<feature>/.execution/e2e/origin` of the session's projects — probe.js sessionProjects —, read as a regular file only,
 *     ≤ 4 KB, its whole trimmed text ONE http(s) URL; every feature read, no count bound). A speed bump on typed navigation, never a
 *     boundary: a click, page JavaScript or browser_navigate_back leaves it, and any local port is this machine.
 *   - Nothing else: no list of the tools' other arguments (a closed list broke on the server's normal releases twice in 9 months),
 *     no in-hook deadline (everything is synchronous: a timer cannot preempt it).
 * It denies, never asks and never allows: nothing it lets through is decided here, and the approval guard's answer stands beside it
 * (Claude Code takes the stricter). A hook that cannot start, exits with an error or runs past its 10 s lets the call through (no
 * `onFailure` on its entry: dev-spec's floor, Claude Code 2.1.139, is not proven to accept the key — claude-code-integration.md).
 * The reason is in the project's language (its raw meta.lang, read on a deny only), English when i18n can't load.
 */

const fs = require("fs");
const path = require("path");
const { runHook, payloadOf, eventOf, probe } = require("./hook-utils.js");

// R-pre: probe.js RE_E2E_TESTER, carried here so a call that is not the tester's loads nothing (pinned equal by
// mcp/tests/10-guards-e2e-hook.js); RE_NAMES_TESTER: a payload that doesn't parse is about the tester when its text names it.
const RE_TESTER = /^(?:dev-spec-driven:)?spec-e2e-tester$/;
const RE_NAMES_TESTER = /spec-e2e-tester/;
// An image name the tester saves: no stream (`a.png:s`), no trailing dot, no other extension.
const RE_IMAGE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}\.(?:png|jpe?g)$/i;
const RE_ABSOLUTE = process.platform === "win32" ? /^[A-Za-z]:[\\/]/ : /^\//;
const ORIGIN_MAX = 4096; // an origin file's bytes: one URL
const SHOWN_MAX = 300; // characters of a value the reason quotes back

// The deny's reason when i18n can't load: i18n's English `trouble` (mcp/tests/10-guards-e2e-hook.js pins the two).
const fallbackReason = (why) => `dev-spec's e2e hook could not check this call (${why}) and refused it. Say so in the criterion's row with this reason.`;
const shown = (v) => { const s = String(v); return s.length > SHOWN_MAX ? s.slice(0, SHOWN_MAX) + "…" : s; };

// The project's language for a deny: the raw meta.lang of the first session project's roadmap.json (a regular file only), else "en".
function langOf(cwd) {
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
// The deny itself — never throws: i18n's e2eHook[code](...args), else the English trouble text.
function deny(code, args, cwd) {
  let reason;
  try {
    const H = require(path.join(__dirname, "..", "mcp", "lib", "i18n.js")).msg(langOf(cwd)).e2eHook;
    reason = H[code](...args.map(shown));
  } catch {
    reason = undefined;
  }
  if (typeof reason !== "string") reason = fallbackReason(code);
  return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } };
}

// R-file → null (allowed) or [code, args].
function fileRule(P, tool, filename) {
  if (tool !== "browser_take_screenshot") return ["writeArg", [tool]];
  if (typeof filename !== "string" || /[\0\r\n]/.test(filename) || !RE_ABSOLUTE.test(filename) || P.isNetwork(filename)) return ["fileOutside", [filename]];
  const target = path.resolve(filename);
  const name = path.basename(target);
  if (!RE_IMAGE.test(name)) return ["fileOutside", [filename]];
  let dir;
  try { dir = fs.realpathSync.native(path.dirname(target)); } catch { return ["noFolder", [path.dirname(target)]]; }
  const segs = dir.split(path.sep);
  const n = segs.length;
  if (n < 5 || segs[n - 4] !== ".specs" || !segs[n - 3] || segs[n - 3].startsWith(".") || segs[n - 2] !== ".execution" || segs[n - 1] !== "e2e") return ["fileOutside", [filename]];
  let st = null;
  try { st = fs.lstatSync(path.join(dir, name)); } catch (e) { if (!e || e.code !== "ENOENT") throw e; }
  if (st && !(st.isFile() && st.nlink === 1)) return ["fileLinked", [filename]];
  return null;
}
// The origins the controller wrote: every <project>/.specs/<feature>/.execution/e2e/<E2E_ORIGIN_FILE> of the session's projects
// (a feature folder: no leading dot) — a regular file of ≤ ORIGIN_MAX bytes whose trimmed text is one http(s) URL.
function writtenOrigins(P, cwd) {
  const out = new Set();
  for (const proj of P.sessionProjects({ cwd })) {
    let names = [];
    try { names = fs.readdirSync(path.join(proj, ".specs"), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith(".")).map((d) => d.name); } catch { continue; }
    for (const f of names) {
      const file = path.join(proj, ".specs", f, ".execution", "e2e", P.E2E_ORIGIN_FILE);
      let st;
      try { st = fs.lstatSync(file); } catch { continue; }
      if (!st.isFile() || st.size > ORIGIN_MAX) continue;
      const text = P.readRegularText(file);
      const one = text === null ? "" : text.trim();
      if (!/^\S+$/.test(one)) continue;
      try { const u = new URL(one); if (u.protocol === "http:" || u.protocol === "https:") out.add(u.origin); } catch { /* not a URL */ }
    }
  }
  return out;
}
// R-origin → null (allowed) or [code, args].
function originRule(P, url, cwd) {
  let u;
  try { u = new URL(String(url)); } catch { return ["offOrigin", [String(url)]]; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return ["offOrigin", [String(url)]];
  if (P.isLoopbackUrl(u)) return null;
  if (typeof cwd !== "string" || !path.isAbsolute(cwd)) return ["trouble", ["cwd"]];
  return writtenOrigins(P, cwd).has(u.origin) ? null : ["offOrigin", [String(url)]];
}
// The tester's call, past R-pre → null or [code, args]. Throws on what it can't read (decide denies).
function testerRule(p) {
  const P = probe();
  const name = typeof p.tool_name === "string" ? p.tool_name : "";
  const server = P.E2E_SERVERS.find((s) => name.startsWith("mcp__" + s + "__browser_"));
  const tool = server ? name.slice(("mcp__" + server + "__").length) : "";
  const ti = p.tool_input;
  if (!P.E2E_PAGE_TOOLS.includes(tool.slice("browser_".length)) || !ti || typeof ti !== "object" || Array.isArray(ti)) return ["trouble", ["tool_input"]];
  if (ti.filename !== undefined) {
    const r = fileRule(P, tool, ti.filename);
    if (r) return r;
  }
  if (tool === "browser_navigate") return originRule(P, ti.url, p.cwd);
  return null;
}

// The hook's decision (in-process: mcp/tests/harness.js hookIn) → a deny, or null. Synchronous; never throws past R-pre.
function decide(raw) {
  const p = payloadOf(raw);
  if (!p) return RE_NAMES_TESTER.test(String(raw)) ? deny("trouble", ["payload"]) : null;
  const ev = eventOf(p);
  if ((ev && ev !== "PreToolUse") || typeof p.agent_type !== "string" || !RE_TESTER.test(p.agent_type)) return null;
  try {
    const r = testerRule(p);
    return r ? deny(r[0], r[1], p.cwd) : null;
  } catch (e) {
    let why = "error";
    try { why = String((e && (e.code || e.message)) || e).slice(0, 80); } catch { /* "error" */ }
    return deny("trouble", [why], p.cwd);
  }
}

module.exports = { decide, RE_TESTER, fallbackReason };
if (require.main === module) runHook(decide);
