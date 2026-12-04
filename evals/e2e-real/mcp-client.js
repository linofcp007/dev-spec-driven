#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — the e2e real-browser kit (1.46, maintainer-side; README.md beside this file): a direct MCP stdio client for a
 * real @playwright/mcp server — no Claude, no quota. It records what the server is: its tools and their input schemas (the page
 * tools' keys, ready to compare with mcp/tests/10-guards-e2e-hook.js's recorded 0.0.86 schemas), and what a list of calls does:
 * each call's result shape and the files it added or changed under the project folder.
 *
 *   node evals/e2e-real/mcp-client.js <server cli.js> <project folder> <steps.json> <out.json> [--roots] [-- <server args…>]
 *
 * steps.json: [{ "tool": "browser_navigate", "args": { "url": "http://127.0.0.1:3000/" } }, …] ([] records the tools alone).
 * --roots: the client offers the project folder as its one MCP root (the server resolves a relative `filename` against its FIRST
 * root). Server arguments after `--` (a browser, `--headless`, `--output-dir` …) pass through as they are. Node core only; it
 * stops the server it started (stdin closed, then a kill after 5 s) and nothing else.
 */

const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const ROOT = path.join(__dirname, "..", "..");
const PROBE = require(path.join(ROOT, "mcp", "lib", "probe.js"));

const argv = process.argv.slice(2);
const dd = argv.indexOf("--");
const extra = dd >= 0 ? argv.slice(dd + 1) : [];
const main = dd >= 0 ? argv.slice(0, dd) : argv;
const withRoots = main.includes("--roots");
const [cli, projectDir, stepsFile, outFile] = main.filter((a) => a !== "--roots");
if (!cli || !projectDir || !stepsFile || !outFile) {
  process.stderr.write("usage: node mcp-client.js <server cli.js> <project folder> <steps.json> <out.json> [--roots] [-- <server args…>]\n");
  process.exitCode = 2;
  return;
}
const steps = JSON.parse(fs.readFileSync(stepsFile, "utf8"));

// The project's files and their sizes (node_modules and .git skipped) — before and after the calls.
function walk(dir, base, out) {
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const p = path.join(dir, e.name);
    const rel = path.relative(base, p).split(path.sep).join("/");
    if (e.isDirectory()) walk(p, base, out);
    else { let size = -1; try { size = fs.statSync(p).size; } catch { /* gone */ } out[rel] = size; }
  }
  return out;
}

const before = walk(projectDir, projectDir, {});
const srvArgs = [cli, ...extra];
const child = spawn(process.execPath, srvArgs, { cwd: projectDir, stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: "1" } });
let stderr = "";
child.stderr.on("data", (d) => { stderr += d.toString(); });
let buf = "";
const pending = new Map();
let nextId = 1;
const serverRequests = [];
const send = (o) => child.stdin.write(JSON.stringify(o) + "\n");
child.stdout.on("data", (d) => {
  buf += d.toString();
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.id !== undefined && pending.has(msg.id) && (msg.result !== undefined || msg.error !== undefined)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method && msg.id !== undefined) {
      serverRequests.push(msg.method);
      if (msg.method === "roots/list") send({ jsonrpc: "2.0", id: msg.id, result: { roots: withRoots ? [{ uri: pathToFileURL(projectDir).href, name: "project" }] : [] } });
      else send({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "not supported" } });
    } else if (msg.method) serverRequests.push("notify:" + msg.method);
  }
});
function request(method, params, timeoutMs) {
  const id = nextId++;
  return new Promise((resolve) => {
    const t = setTimeout(() => { pending.delete(id); resolve({ timeout: true }); }, timeoutMs || 90000);
    pending.set(id, (m) => { clearTimeout(t); resolve(m); });
    send({ jsonrpc: "2.0", id, method, params });
  });
}
function shape(res) {
  if (!res || res.timeout) return { timeout: true };
  if (res.error) return { rpcError: res.error };
  const r = res.result || {};
  const content = r.content || [];
  const text = content.filter((c) => c.type === "text").map((c) => c.text).join("\n");
  return {
    isError: !!r.isError,
    types: content.map((c) => c.type + (c.mimeType ? ":" + c.mimeType : "")),
    textBytes: Buffer.byteLength(text),
    imageBase64Bytes: content.filter((c) => c.type === "image").reduce((n, c) => n + (c.data || "").length, 0),
    text: text.slice(0, 1500),
  };
}

(async () => {
  const out = { server: srvArgs.slice(1), withRoots, projectDir };
  const init = await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: withRoots ? { roots: { listChanged: false } } : {},
    clientInfo: { name: "dsd-e2e-real", version: "1.0.0" },
  }, 60000);
  out.serverInfo = init.result && init.result.serverInfo;
  send({ jsonrpc: "2.0", method: "notifications/initialized" });
  const tl = await request("tools/list", {}, 60000);
  const tools = (tl.result && tl.result.tools) || [];
  out.toolNames = tools.map((t) => t.name);
  // the tester's 13 page tools (probe.js E2E_PAGE_TOOLS): each one's input keys, sorted — a key not in the test's record is new
  out.pageToolKeys = Object.fromEntries(PROBE.E2E_PAGE_TOOLS.map((t) => "browser_" + t).map((n) => {
    const tool = tools.find((x) => x.name === n);
    return [n, tool ? Object.keys((tool.inputSchema && tool.inputSchema.properties) || {}).sort() : null];
  }));
  out.tools = tools.map((t) => ({ name: t.name, description: (t.description || "").slice(0, 300), input: t.inputSchema, annotations: t.annotations }));
  out.calls = [];
  for (const s of steps) {
    const t0 = Date.now();
    const res = await request("tools/call", { name: s.tool, arguments: s.args || {} }, s.timeoutMs || 90000);
    out.calls.push({ tool: s.tool, args: s.args || {}, ms: Date.now() - t0, ...shape(res) });
  }
  out.serverRequests = serverRequests;
  const after = walk(projectDir, projectDir, {});
  out.filesAdded = Object.keys(after).filter((k) => !(k in before));
  out.filesChanged = Object.keys(after).filter((k) => k in before && before[k] !== after[k]);
  child.stdin.end();
  const killer = setTimeout(() => { try { child.kill(); } catch { /* gone */ } }, 5000);
  child.on("exit", (code, sig) => {
    clearTimeout(killer);
    out.serverExit = { code, sig };
    out.stderr = stderr.slice(0, 4000);
    fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
    process.stdout.write("wrote " + outFile + " — " + out.toolNames.length + " tools, " + out.calls.length + " calls, server exit " + code + "\n");
  });
})();
