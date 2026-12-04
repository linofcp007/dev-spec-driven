#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the e2e real-browser kit (1.46, maintainer-side; README.md beside this file): one `claude -p` run of the e2e
 * pass against a real Playwright MCP, with THIS checkout as the plugin under test and a logging plugin beside it that records
 * every browser call's hook payload. Everything it writes goes into a run folder outside the repository (default: a new
 * `dsd-e2e-real-*` folder in the OS temp folder): the MCP config, the settings, the logging plugin (written there, never shipped),
 * an empty git config, the session's stream and the payload log `hooks.jsonl` — the input of replay.js.
 *
 *   node evals/e2e-real/run.js --project <app folder> --playwright <@playwright/mcp cli.js> --prompt-file <file>
 *        [--claude <claude executable>] [--out <run folder>] [--model sonnet] [--budget 8] [--settings <file>]
 *        [--dry-run] [-- <Playwright server args…>]
 *
 * --project: the app's folder, a dev-spec project whose feature the prompt names (`/dev-spec-driven:spec-review <feature> e2e`).
 * --dry-run: writes the run folder and prints the command, runs nothing. Node core only; no package is installed.
 */

const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const PROBE = require(path.join(ROOT, "mcp", "lib", "probe.js"));

function parse(argv) {
  const o = { model: "sonnet", budget: "8", claude: "claude", server: [] };
  const dd = argv.indexOf("--");
  if (dd >= 0) { o.server = argv.slice(dd + 1); argv = argv.slice(0, dd); }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") o.dryRun = true;
    else if (/^--(project|playwright|prompt-file|claude|out|model|budget|settings)$/.test(a) && i + 1 < argv.length) o[a.slice(2)] = argv[++i];
    else { o.bad = a; break; }
  }
  return o;
}
const o = parse(process.argv.slice(2));
if (o.bad || !o.project || !o.playwright || !o["prompt-file"]) {
  process.stderr.write((o.bad ? "unknown argument: " + o.bad + "\n" : "") +
    "usage: node run.js --project <app folder> --playwright <cli.js> --prompt-file <file> [--claude <exe>] [--out <dir>] [--model sonnet] [--budget 8] [--settings <file>] [--dry-run] [-- <server args…>]\n");
  process.exitCode = 2;
  return;
}
const project = path.resolve(o.project);
const out = o.out ? path.resolve(o.out) : fs.mkdtempSync(path.join(os.tmpdir(), "dsd-e2e-real-"));
fs.mkdirSync(out, { recursive: true });
const w = (rel, text) => { const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };

// The plugin under test: this checkout, its MCP server named as the run's own (--strict-mcp-config loads only these two).
const pluginName = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin", "plugin.json"), "utf8")).name;
const market = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin", "marketplace.json"), "utf8")).name;
const mcpConfig = w("mcp.json", JSON.stringify({ mcpServers: {
  playwright: { command: "node", args: [path.resolve(o.playwright), ...o.server] },
  "spec-driven": { command: "node", args: [path.join(ROOT, "mcp", "server.js")], env: { SPEC_PROJECT_DIR: project, SPEC_MCP_PROMPTS: "off" } },
} }, null, 1));
// The tester's 13 page tools allowed (no permission prompt in -p), the engine's tools, and the read-only git the pass runs; the
// installed copy of this plugin off for the run (the checkout is the one under test).
const pageTools = PROBE.E2E_PAGE_TOOLS.map((t) => "mcp__playwright__browser_" + t);
const settings = o.settings ? path.resolve(o.settings) : w("settings.json", JSON.stringify({
  enabledPlugins: { [pluginName + "@" + market]: false },
  permissions: { allow: [...pageTools, "mcp__spec-driven", "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(mkdir:*)", "Bash(ls:*)"] },
}, null, 1));
// The logging plugin: records each hook payload (a browser call's whole PreToolUse payload — replay.js feeds it to the shipped
// hook), never decides. Written into the run folder: no plugin manifest or hooks.json ever ships under evals/.
const LOG_HOOK = [
  "#!/usr/bin/env node",
  "\"use strict\";",
  "// the e2e real-browser kit's logger (written by evals/e2e-real/run.js): one JSON line per hook event, never a decision",
  "const fs = require(\"fs\");",
  "let raw = \"\";",
  "process.stdin.on(\"data\", (d) => { raw += d; });",
  "process.stdin.on(\"end\", () => {",
  "  let p;",
  "  try { p = JSON.parse(raw); } catch { p = { unparsed: raw.slice(0, 2000) }; }",
  "  if (p && p.tool_response !== undefined) { const s = JSON.stringify(p.tool_response); if (s.length > 2000) p.tool_response = s.slice(0, 2000) + \"…\"; }",
  "  try { fs.appendFileSync(process.env.DSD_E2E_LOG, JSON.stringify({ t: new Date().toISOString(), payload: p }) + \"\\n\"); } catch { /* never block */ }",
  "  process.exitCode = 0;",
  "});",
  "",
].join("\n");
const logHook = (matcher) => Object.assign(matcher ? { matcher } : {}, { hooks: [{ type: "command", command: "node", args: ["${CLAUDE_PLUGIN_ROOT}/hooks/log.js"], timeout: 10 }] });
const BROWSER = "^mcp__(" + PROBE.E2E_SERVERS.join("|") + ")__browser_";
w(path.join("logplugin", ".claude-plugin", "plugin.json"), JSON.stringify({ name: "dsd-e2e-real-log", version: "1.0.0", description: "the e2e real-browser kit's logger: hook payloads into DSD_E2E_LOG" }, null, 1));
w(path.join("logplugin", "hooks", "log.js"), LOG_HOOK);
w(path.join("logplugin", "hooks", "hooks.json"), JSON.stringify({ hooks: {
  PreToolUse: [logHook(BROWSER)], PostToolUse: [logHook(BROWSER)], PostToolUseFailure: [logHook(BROWSER)],
  SubagentStart: [logHook()], SubagentStop: [logHook()],
} }, null, 1));
const gitconfig = w("empty.gitconfig", "");

const prompt = fs.readFileSync(path.resolve(o["prompt-file"]), "utf8");
const args = ["-p", prompt, "--model", o.model, "--plugin-dir", ROOT, "--plugin-dir", path.join(out, "logplugin"), "--add-dir", ROOT,
  "--mcp-config", mcpConfig, "--strict-mcp-config", "--settings", settings, "--setting-sources", "project,local",
  "--permission-mode", "acceptEdits", "--output-format", "stream-json", "--verbose", "--max-budget-usd", o.budget];
// The shell's nested-session markers and git variables stay out; git reads an empty global config.
const env = {};
for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|GIT_)/.test(k)) env[k] = v;
Object.assign(env, { DSD_E2E_LOG: path.join(out, "hooks.jsonl"), GIT_CONFIG_GLOBAL: gitconfig, GIT_CONFIG_NOSYSTEM: "1" });

process.stdout.write("run folder: " + out + "\n");
if (o.dryRun) {
  process.stdout.write("would run (in " + project + "): " + o.claude + " " + args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(" ") + "\n");
  return;
}
const so = fs.openSync(path.join(out, "run.jsonl"), "w"), se = fs.openSync(path.join(out, "run.err"), "w");
const t0 = Date.now();
const r = spawnSync(o.claude, args, { cwd: project, env, stdio: ["ignore", so, se] });
fs.closeSync(so); fs.closeSync(se);
w("run.exit", JSON.stringify({ status: r.status, signal: r.signal, error: r.error ? String(r.error.message) : null, ms: Date.now() - t0 }) + "\n");
process.stdout.write("claude exited " + (r.error ? "with " + r.error.message : r.status) + " — next: node " + path.join("evals", "e2e-real", "replay.js") + " " + path.join(out, "hooks.jsonl") + "\n");
