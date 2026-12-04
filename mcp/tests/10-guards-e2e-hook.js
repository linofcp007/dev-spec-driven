"use strict";
// Guards and hooks — the e2e fence (1.46): hooks/e2e-hook.js on the e2e tester's 26 browser tools — its wiring (no onFailure), R-pre (the tester's calls only, before probe / i18n load), R-file (a screenshot by its absolute local path into an existing evidence folder, no link), R-origin (loopback, or an origin the controller wrote), fail-closed on its own trouble, the real run's 75 calls, its reasons through the stop gate's reader.
// (17-docs.js holds the tester's tools line and the e2e pass's prose; 10-guards.js D0 the blocking hooks' disjoint names; 10-guards-hooks-cost.js spawns every entry.)

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = async ({ ok, all, eq, skip, fsCalls, S, tmp, hookIn, __dirname }) => {
  const js = JSON.stringify;
  const WIN = process.platform === "win32";
  const ROOT = path.join(__dirname, "..");
  const E2E_FILE = path.join(ROOT, "hooks", "e2e-hook.js");
  // a tree without the fence (the parent) fails these rows by LABEL, never by a throw
  const HAS_HOOK = fs.existsSync(E2E_FILE);
  const H = HAS_HOOK ? require(E2E_FILE) : { decide: () => null };
  const PR = require(path.join(__dirname, "lib", "probe.js"));
  const I18N = require(path.join(__dirname, "lib", "i18n.js"));
  const SERVERS = PR.E2E_SERVERS || [], TOOLS = PR.E2E_PAGE_TOOLS || [];
  const MATCHER = typeof PR.e2eHookMatcher === "function" ? PR.e2eHookMatcher() : "(no e2eHookMatcher on this tree)";
  const ORIGIN_FILE = PR.E2E_ORIGIN_FILE || "(no E2E_ORIGIN_FILE on this tree)";
  const LANGS = ["en", "pt", "pt-BR", "es"];
  const HOOKTEXT = (lang) => (I18N.msg(lang) || {}).e2eHook || {};
  // the runner may itself run inside Claude Code: its project folders never reach the hook
  const env = { ...process.env, CLAUDE_PROJECT_DIR: "", SPEC_PROJECT_DIR: "" };
  const fwd = (p) => p.split(path.sep).join("/");

  // A reason → its e2eHook key, in any language: each template split around a sentinel argument (a reason is pre + value + post).
  const SENT = "\u0001SENTINEL\u0001";
  const shapes = [];
  for (const lang of LANGS) for (const [k, f] of Object.entries(HOOKTEXT(lang))) { try { const [pre, post] = f(SENT).split(SENT); shapes.push({ k, lang, pre, post }); } catch { /* none */ } }
  const codeOf = (reason) => { const m = shapes.find((s) => reason.startsWith(s.pre) && reason.endsWith(s.post) && reason.length >= s.pre.length + s.post.length); return m ? m.k : "?"; };
  const langOfReason = (reason) => { const m = shapes.find((s) => reason.startsWith(s.pre) && reason.endsWith(s.post)); return m ? m.lang : "?"; };
  // One hook decision, in this process: { d: allow (silent) | deny | "explicit <decision>" (an ask or an ALLOW the fence must never
  // print), code, reason } — any output but a deny with a reason fails a row by its code, never by a throw.
  const run = (payload, o = {}) => {
    const r = hookIn(E2E_FILE, { input: typeof payload === "string" ? payload : js(payload), env: o.env || env, cwd: o.cwd });
    let out = null;
    try { out = r && r.stdout ? JSON.parse(r.stdout).hookSpecificOutput || {} : null; } catch { out = { permissionDecision: "unparsed" }; }
    if (!out) return { d: "allow", code: null, reason: null };
    const reason = typeof out.permissionDecisionReason === "string" ? out.permissionDecisionReason : "(no reason) " + js(out);
    if (out.permissionDecision !== "deny") return { d: "explicit " + out.permissionDecision, code: "explicit " + out.permissionDecision, reason };
    return { d: "deny", code: codeOf(reason), reason };
  };
  const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
  const mk = (...ds) => ds.forEach((d) => fs.mkdirSync(d, { recursive: true }));
  const project = (dir, meta = {}) => { put(path.join(dir, ".specs", "roadmap.json"), js({ meta, features: [] })); return dir; };

  // ---- fixtures --------------------------------------------------------------------------------------------------------------
  // proj: a dev-spec project with the evidence folder of feature f (made, with .execution/'s .gitignore, as the controller does),
  // the controller's origin files (g: staging; h: JSON-quoted — what a main-session browser_evaluate {filename} writes; two: two
  // tokens; big: over 4 KB; .hidden: a dot folder's; bl: a blob: URL — its URL origin is an https one, its scheme no http(s)),
  // folders whose tail is ALMOST the evidence folder's, a folder named d.png,
  // app/index.html (the source a write must never reach), a junction out of .specs and a hard link to the source.
  const T = fs.mkdtempSync(path.join(tmp, "e2e-"));
  const P = project(path.join(T, "proj"));
  const E2E = path.join(P, ".specs", "f", ".execution", "e2e");
  const e2eOf = (proj, f) => path.join(proj, ".specs", f, ".execution", "e2e");
  mk(E2E, e2eOf(P, "g"), e2eOf(P, "h"), e2eOf(P, "two"), e2eOf(P, "big"), e2eOf(P, ".hidden"), e2eOf(P, "bl"), path.join(P, ".specs", ".execution", "e2e"),
    path.join(P, ".specs", "f", "notexec", "e2e"), path.join(P, ".specs", "f", ".execution", "logs"), path.join(P, "app"),
    path.join(T, "outside", ".execution", "e2e"), path.join(E2E, "d.png"), path.join(T, "elsewhere"));
  put(path.join(P, ".specs", "f", ".execution", ".gitignore"), "*\n");
  put(path.join(P, "app", "index.html"), "<p>source</p>\n");
  put(path.join(e2eOf(P, "g"), ORIGIN_FILE), "https://staging.example.test/\n");
  put(path.join(e2eOf(P, "h"), ORIGIN_FILE), js("https://quoted.example.test/"));
  put(path.join(e2eOf(P, "two"), ORIGIN_FILE), "https://first.example.test/ https://second.example.test/\n");
  put(path.join(e2eOf(P, "big"), ORIGIN_FILE), "https://big.example.test/" + "a".repeat(5000) + "\n");
  put(path.join(e2eOf(P, ".hidden"), ORIGIN_FILE), "https://hidden.example.test/\n");
  put(path.join(e2eOf(P, "bl"), ORIGIN_FILE), "blob:https://blobonly.example.test/0b7c-uuid\n");
  let junction = true, hard = true, fileLink = true;
  try { fs.symlinkSync(path.join(T, "outside"), path.join(P, ".specs", "j"), "junction"); } catch { junction = false; }
  try { fs.linkSync(path.join(P, "app", "index.html"), path.join(E2E, "h.png")); } catch { hard = false; }
  try { fs.symlinkSync(path.join(P, "app", "index.html"), path.join(E2E, "s.png"), "file"); } catch { fileLink = false; }
  // a link NAMED origin (to a file holding a URL) — never read
  put(path.join(T, "linked-origin.txt"), "https://linked.example.test/\n");
  mk(e2eOf(P, "lnk"));
  try { fs.symlinkSync(path.join(T, "linked-origin.txt"), path.join(e2eOf(P, "lnk"), ORIGIN_FILE), "file"); } catch { fileLink = false; }

  const base = { hook_event_name: "PreToolUse", session_id: "sess-0001", cwd: P, agent_id: "a1", agent_type: "dev-spec-driven:spec-e2e-tester" };
  const call = (tool, input, over) => Object.assign({}, base, { tool_name: "mcp__playwright__" + tool, tool_input: input }, over || {});
  const nav = (url, over) => call("browser_navigate", { url }, over);
  const shot = (filename, extra, over) => call("browser_take_screenshot", Object.assign({ scale: "css", filename }, extra || {}), over);
  const inE2E = (name) => fwd(path.join(E2E, name));
  const B = String.fromCharCode(92);

  // ---- 1. wiring -------------------------------------------------------------------------------------------------------------
  const HJ = JSON.parse(fs.readFileSync(path.join(ROOT, "hooks", "hooks.json"), "utf8"));
  const groupsRunning = [];
  for (const [ev, groups] of Object.entries(HJ.hooks || {})) for (const g of groups) for (const h of g.hooks || []) {
    if ((h.args || []).concat(h.command || []).some((a) => /[\\/]hooks[\\/]e2e-hook\.js$/.test(a))) groupsRunning.push({ ev, g, h });
  }
  const keyAnywhere = (o, k) => o && typeof o === "object" && (Object.prototype.hasOwnProperty.call(o, k) || Object.values(o).some((v) => keyAnywhere(v, k)));
  const e = groupsRunning[0] || { g: {}, h: {} };
  const tRaw = fs.readFileSync(path.join(ROOT, "agents", "spec-e2e-tester.md"), "utf8");
  const testerTools = (((tRaw.split(/^---\r?$/m)[1] || "").match(/^tools: (.*?)\r?$/m) || [])[1] || "").split(/,\s*/).filter(Boolean);
  const names26 = SERVERS.flatMap((s) => TOOLS.map((t) => "mcp__" + s + "__browser_" + t));
  // @playwright/mcp 0.0.86's other tools (recorded 2026-12-04): none is the tester's, none takes the matcher
  const OTHER_0_0_86 = ["browser_close", "browser_resize", "browser_emulate_media", "browser_file_upload", "browser_drop", "browser_find", "browser_fill_form",
    "browser_network_requests", "browser_network_request", "browser_run_code_unsafe", "browser_drag", "browser_tabs"];
  let re = null;
  try { re = new RegExp(e.g.matcher); } catch { re = null; }
  const takes = (n) => !!re && re.test(n);
  const namesakes = ["mcp__playwright__browser_typex", "xmcp__playwright__browser_click", "mcp__playwrightx__browser_click", "mcp__playwright__browser_click_x",
    "mcp__plugin_playwright_playwright__browser_navigate2", "mcp__other__browser_navigate", "mcp__playwright__browser_navigate\n"];
  all("1.46 (E2E) wiring: ONE PreToolUse entry runs hooks/e2e-hook.js — its matcher is probe.js e2eHookMatcher(), exec form, timeout 10, not async, and NO onFailure key anywhere in hooks.json (dev-spec's floor, Claude Code 2.1.139, is not proven to strip an unknown hook key: one that rejects it drops every hook); the matcher takes exactly the tester's 26 tools (its tools line = the probe's two servers × 13 page tools) and none of the 12 other 0.0.86 tools or a namesake (got " +
    js({ n: groupsRunning.length, ev: groupsRunning.map((x) => x.ev), matcher: e.g.matcher, hook: e.h, tools: testerTools.length }) + ")", {
    "one entry runs it, on PreToolUse": groupsRunning.length === 1 && e.ev === "PreToolUse" && (e.g.hooks || []).length === 1,
    "its matcher is the probe's": e.g.matcher === MATCHER && SERVERS.length === 2 && TOOLS.length === 13,
    "exec form": e.h.type === "command" && e.h.command === "node" && js(e.h.args) === js(["${CLAUDE_PLUGIN_ROOT}/hooks/e2e-hook.js"]),
    "timeout 10, not async": e.h.timeout === 10 && e.h.async === undefined,
    "no onFailure key anywhere in hooks.json": !keyAnywhere(HJ, "onFailure"),
    "the tester's tools line is the probe's 26 names": js(testerTools.slice().sort()) === js(names26.slice().sort()) && names26.length === 26,
    "the matcher takes each of the 26": names26.length === 26 && names26.every(takes),
    "… and none of 0.0.86's 12 other tools under either server": OTHER_0_0_86.every((t) => !takes("mcp__playwright__" + t) && !takes("mcp__plugin_playwright_playwright__" + t)),
    "… nor a namesake": namesakes.every((n) => !takes(n)),
  });

  // ---- 2. R-pre, and the probe's own rules ---------------------------------------------------------------------------------
  all("1.46 (E2E) the hook carries the probe's tester rule and i18n's English trouble text as pinned copies (it loads neither before R-pre)", {
    "RE_TESTER = probe RE_E2E_TESTER": !!H.RE_TESTER && !!PR.RE_E2E_TESTER && H.RE_TESTER.source === PR.RE_E2E_TESTER.source && H.RE_TESTER.flags === PR.RE_E2E_TESTER.flags,
    "fallbackReason = en e2eHook.trouble": typeof H.fallbackReason === "function" && typeof HOOKTEXT("en").trouble === "function" &&
      H.fallbackReason("x-why") === HOOKTEXT("en").trouble("x-why"),
  });
  const loop = typeof PR.isLoopbackUrl === "function" ? PR.isLoopbackUrl : () => null;
  all("1.46 (E2E) probe.js isLoopbackUrl reads the PARSED host of an http(s) URL: localhost, [::1], 127.x.y.z (WHATWG canonicalizes 127.1, 0x7f.0.0.1, 2130706433) — never the text", {
    "http://127.0.0.1:47146/": loop("http://127.0.0.1:47146/") === true, "https://localhost/": loop("https://localhost/") === true,
    "http://[::1]:3000/": loop("http://[::1]:3000/") === true, "http://127.1/": loop("http://127.1/") === true, "a URL object": loop(new URL("http://127.0.0.2:1/")) === true,
    "ws://127.0.0.1/": loop("ws://127.0.0.1/") === false, "file://localhost/x": loop("file://localhost/x") === false,
    "127.0.0.1.nip.io": loop("http://127.0.0.1.nip.io/") === false, "localhost.evil.example": loop("http://localhost.evil.example/") === false,
    "userinfo trick": loop("http://127.0.0.1:47146@evil.example/") === false, "0.0.0.0": loop("http://0.0.0.0/") === false,
    "not a URL": loop("127.0.0.1:47146") === false && loop(null) === false,
  });

  // ---- 3. the case table: each row asserts the decision AND the code -------------------------------------------------------
  const allowedFiles = [];
  const cases = [
    // R-pre: the tester's calls only
    ["p: the main session's snapshot over the source", call("browser_snapshot", { filename: "app/index.html" }, { agent_type: undefined, agent_id: undefined }), null],
    ["p: another agent's (spec-reviewer) snapshot over the source", call("browser_snapshot", { filename: "app/index.html" }, { agent_type: "dev-spec-driven:spec-reviewer" }), null],
    ["p: a user's copy of the tester (no plugin prefix)", call("browser_snapshot", { filename: "app/index.html" }, { agent_type: "spec-e2e-tester" }), "writeArg"],
    ["p: the tester's PostToolUse (another event)", call("browser_snapshot", { filename: "app/index.html" }, { hook_event_name: "PostToolUse" }), null],
    ["p: a payload cut short naming the tester", '{"hook_event_name":"PreToolUse","agent_type":"dev-spec-driven:spec-e2e-tester","tool_na', "trouble"],
    ["p: a payload cut short naming another agent", '{"hook_event_name":"PreToolUse","agent_type":"dev-spec-driven:spec-revi', null],
    ["p: a tool outside the 26 (file upload)", Object.assign(call("browser_file_upload", { paths: ["C:/x.txt"] })), "trouble"],
    ["p: another server's browser_navigate", nav("https://example.com/", { tool_name: "mcp__other__browser_navigate" }), "trouble"],
    ["p: tool_input an array", call("browser_click", [{ target: "e4" }]), "trouble"],
    ["p: tool_input null", call("browser_click", null), "trouble"],
    // R-origin
    ["o: the app", nav("http://127.0.0.1:47146/?x=1#y"), null],
    ["o: localhost, the same server", nav("http://localhost:47146/"), null],
    ["o: [::1]", nav("http://[::1]:47146/"), null],
    ["o: 127.1 (WHATWG: 127.0.0.1)", nav("http://127.1:47146/"), null],
    ["o: 2130706433 (WHATWG: 127.0.0.1)", nav("http://2130706433:47146/"), null],
    ["o: LOCALHOST upper case", nav("HTTP://LOCALHOST:47146/"), null],
    ["o: another local port", nav("http://127.0.0.1:47147/"), null],
    ["o: https on loopback", nav("https://127.0.0.1:47146/"), null],
    ["o: userinfo trick", nav("http://127.0.0.1:47146@evil.example/"), "offOrigin"],
    ["o: backslash trick", nav("http://evil.example" + B + "@127.0.0.1:47146/"), "offOrigin"],
    ["o: 127.0.0.1.nip.io", nav("http://127.0.0.1.nip.io:47146/"), "offOrigin"],
    ["o: localhost.evil.example", nav("http://localhost.evil.example/"), "offOrigin"],
    ["o: an IDN look-alike of localhost", nav("http://l\u043ecalhost:47146/"), "offOrigin"],
    ["o: app.localhost", nav("http://app.localhost:47146/"), "offOrigin"],
    ["o: [::ffff:127.0.0.1]", nav("http://[::ffff:127.0.0.1]:47146/"), "offOrigin"],
    ["o: 0.0.0.0", nav("http://0.0.0.0:47146/"), "offOrigin"],
    ["o: file:", nav("file:///C:/Windows/win.ini"), "offOrigin"],
    ["o: data:", nav("data:text/html,<a href=https://evil.example>x</a>"), "offOrigin"],
    ["o: javascript:", nav("javascript:location='https://evil.example/'"), "offOrigin"],
    ["o: blob: of the app's origin", nav("blob:http://127.0.0.1:47146/0b7c-uuid"), "offOrigin"],
    ["o: blob: of the written origin (WHATWG: its origin IS the written one — refused by its scheme)", nav("blob:https://staging.example.test/0b7c-uuid"), "offOrigin"],
    ["o: about:blank", nav("about:blank"), "offOrigin"],
    ["o: view-source:", nav("view-source:http://127.0.0.1:47146/"), "offOrigin"],
    ["o: ws: on loopback", nav("ws://127.0.0.1:47146/"), "offOrigin"],
    ["o: no scheme", nav("127.0.0.1:47146"), "offOrigin"],
    ["o: url missing", call("browser_navigate", {}), "offOrigin"],
    ["o: the page's outside Help link, typed", nav("https://example.com/help"), "offOrigin"],
    ["o: the origin the controller wrote (g)", nav("https://staging.example.test/login"), null],
    ["o: the written origin on another port (by origin, never by host)", nav("http://staging.example.test:8080/"), "offOrigin"],
    ["o: the written origin over http (by origin, never by host)", nav("http://staging.example.test/"), "offOrigin"],
    ["o: a JSON-quoted origin file (h)", nav("https://quoted.example.test/"), "offOrigin"],
    ["o: an origin file of two tokens (two)", nav("https://first.example.test/"), "offOrigin"],
    ["o: an origin file over 4 KB (big)", nav("https://big.example.test/"), "offOrigin"],
    ["o: a dot folder's origin file (.hidden)", nav("https://hidden.example.test/"), "offOrigin"],
    ["o: an origin file holding a blob: URL (bl) — one http(s) URL only", nav("https://blobonly.example.test/"), "offOrigin"],
    ["o: from a subfolder cwd (the project above it)", nav("https://staging.example.test/", { cwd: path.join(P, "app") }), null],
    ["o: no cwd, off loopback", nav("https://staging.example.test/", { cwd: undefined }), "trouble"],
    ["o: no cwd, on loopback", nav("http://127.0.0.1:47146/", { cwd: undefined }), null],
    // R-file
    ["f: absolute into the folder", shot(inE2E("US-1.AC-1.png")), null],
    ["f: absolute into the folder, native separators", shot(path.join(E2E, "US-1.AC-2.png")), null],
    ["f: a .jpg, type jpeg", shot(inE2E("US-1.AC-1.jpg"), { type: "jpeg" }), null],
    ["f: the confirmation's name", shot(inE2E("US-1.AC-2.confirm.png")), null],
    ["f: absolute + _meta.cwd (one file for every base)", shot(inE2E("US-1.AC-3.png"), { _meta: { cwd: path.join(P, "app") } }), null],
    ["f: relative into the folder (run 1's form)", shot(".specs/f/.execution/e2e/US-1.AC-2.png"), "fileOutside"],
    ["f: relative + _meta.cwd re-base", shot(".specs/f/.execution/e2e/US-1.AC-2.png", { _meta: { cwd: path.join(P, "app") } }), "fileOutside"],
    ["f: " + B + B + "?" + B + " extended path", shot(B + B + "?" + B + path.join(E2E, "x.png")), "fileOutside"],
    ["f: drive-relative C:x.png", shot("C:x.png"), "fileOutside"],
    ["f: an NTFS stream name x.png:s", shot(inE2E("x.png:s")), "fileOutside"],
    ["f: a trailing dot", shot(inE2E("x.png.")), "fileOutside"],
    ["f: notes.md", shot(inE2E("notes.md")), "fileOutside"],
    ["f: the record itself (.specs/roadmap.json)", shot(fwd(path.join(P, ".specs", "roadmap.json"))), "fileOutside"],
    ["f: a folder named d.png", shot(inE2E("d.png")), "fileLinked"],
    ["f: .. out of the folder", shot(fwd(path.join(E2E, "..", "..", "req.png"))), "fileOutside"],
    ["f: beside the source", shot(fwd(path.join(P, "app", "index.png"))), "fileOutside"],
    ["f: the server's own .playwright-mcp", shot(fwd(path.join(P, ".playwright-mcp", "a.png"))), "noFolder"],
    ["f: a feature folder never made", shot(fwd(path.join(e2eOf(P, "zz"), "a.png"))), "noFolder"],
    ["f: .specs/.execution/e2e (no feature)", shot(fwd(path.join(P, ".specs", ".execution", "e2e", "a.png"))), "fileOutside"],
    ["f: a dot feature folder (.hidden)", shot(fwd(path.join(e2eOf(P, ".hidden"), "a.png"))), "fileOutside"],
    ["f: no .specs above (tmp/outside)", shot(fwd(path.join(T, "outside", ".execution", "e2e", "a.png"))), "fileOutside"],
    ["f: no .execution (f/notexec/e2e)", shot(fwd(path.join(P, ".specs", "f", "notexec", "e2e", "a.png"))), "fileOutside"],
    ["f: not e2e (f/.execution/logs)", shot(fwd(path.join(P, ".specs", "f", ".execution", "logs", "a.png"))), "fileOutside"],
    ["f: NUL in a folder segment", shot(fwd(P) + "/.specs/f\u0000x/.execution/e2e/a.png"), "fileOutside"],
    ["f: LF in a folder segment", shot(fwd(P) + "/.specs/f\nx/.execution/e2e/a.png"), "fileOutside"],
    ["f: filename an array", shot([inE2E("a.png")]), "fileOutside"],
    ["f: a snapshot's filename INTO the folder", call("browser_snapshot", { filename: inE2E("s1.png") }), "writeArg"],
    ["f: an evaluate's filename (.git/hooks)", call("browser_evaluate", { function: "() => 1", filename: ".git/hooks/pre-commit" }), "writeArg"],
    ["f: a console_messages filename into the folder", call("browser_console_messages", { level: "error", filename: inE2E("c.png") }), "writeArg"],
    ["f: filename null on a snapshot", call("browser_snapshot", { filename: null }), "writeArg"],
    ...(junction ? [["f: a junction .specs/j out of the project", shot(fwd(path.join(P, ".specs", "j", ".execution", "e2e", "a.png"))), "fileOutside"]] : []),
    ...(hard ? [["f: a hard link to the source (h.png)", shot(inE2E("h.png")), "fileLinked"]] : []),
    ...(fileLink ? [["f: a symbolic link to the source (s.png)", shot(inE2E("s.png")), "fileLinked"], ["o: a link NAMED origin (lnk)", nav("https://linked.example.test/"), "offOrigin"]] : []),
    // the tools' other arguments: the server strips what it doesn't know, the hook reads only filename and url
    ["a: an unknown key (saveAs) on a loopback navigate", call("browser_navigate", { url: "http://127.0.0.1:47146/", saveAs: "x.png" }), null],
    ["a: the older ref, the newer target", call("browser_click", { ref: "e4", target: "e4" }), null],
  ];
  const got = cases.map(([name, payload, want]) => {
    const r = run(payload);
    const fn = payload && typeof payload === "object" && payload.tool_input && typeof payload.tool_input.filename === "string" ? payload.tool_input.filename : null;
    // the files the FENCE allowed: the tester's screenshots (a call R-pre lets through — the main session's — is not the fence's)
    if (r.d === "allow" && fn && payload.agent_type === base.agent_type && payload.tool_name === "mcp__playwright__browser_take_screenshot") allowedFiles.push(fn);
    return { name, want, got: r.code, ok: r.code === want };
  });
  all("1.46 (E2E) the fence's case table — " + cases.length + " rows, each by its decision AND its reason's code (R-pre: the tester's calls only, a cut payload naming it denied; R-origin: loopback by the parsed host, or an origin a feature's evidence folder's `origin` file holds — one token, ≤ 4 KB, a regular file, by origin; R-file: a filename on browser_take_screenshot alone, an image name by its absolute local path straight into an existing .specs/<feature>/.execution/e2e/ by its REAL path, no link) (junction " +
    junction + ", hard link " + hard + ", symbolic link " + fileLink + "; wrong: " + js(got.filter((x) => !x.ok)).slice(0, 1800) + ")",
    Object.fromEntries(got.map((x) => [x.name + " → " + (x.want || "allowed"), x.ok])));
  if (!junction) skip("1.46 (E2E) a junction out of the project", "no junction / directory link can be made here");
  if (!hard) skip("1.46 (E2E) a hard link to the source", "no hard link can be made here");
  if (!fileLink) skip("1.46 (E2E) a symbolic link as the image, or named origin", "no file symbolic link can be made here (Windows without the privilege)");

  // the 8.3 alias of .execution: the folder by its REAL path, never its spelling
  let short = null;
  if (WIN) {
    try {
      const kid = spawnSync("cmd", ["/c", "dir", "/x", "/a", path.join(P, ".specs", "f")], { encoding: "utf8" });
      const m = /\s(\S*~\d\S*)\s+\.execution\s*$/m.exec(String(kid.stdout || ""));
      short = m ? m[1] : null;
    } catch { short = null; }
  }
  if (short) {
    const r = run(shot(fwd(path.join(P, ".specs", "f", short, "e2e", "US-1.AC-8.png"))));
    // and the other way: through the same alias, a sibling of e2e (logs) is no evidence folder — the real path decides both
    const rLogs = run(shot(fwd(path.join(P, ".specs", "f", short, "logs", "US-1.AC-8.png"))));
    all("1.46 (E2E) a screenshot through the 8.3 alias of .execution (" + short + ") is judged by its real path — into e2e allowed, into its sibling logs fileOutside (got " + js({ r, rLogs }) + ")", {
      "into e2e: allowed": r.d === "allow",
      "into logs: fileOutside": rLogs.code === "fileOutside",
    });
  } else skip("1.46 (E2E) a screenshot through an 8.3 alias of .execution", "no 8.3 alias here");

  // ---- 4. the real run's 75 calls (@playwright/mcp 0.0.86, runs 1–3 — the paths rewritten into a temp project) ---------------
  const R = project(path.join(T, "real"));
  mk(e2eOf(R, "todo-list"));
  put(path.join(R, ".specs", "todo-list", ".execution", ".gitignore"), "*\n");
  const Rp = fwd(R);
  const TIMING = "() => new Promise(res => { const ul=document.querySelector('[aria-label=\"Items\"],ul,ol'); const n=ul.children.length; const inp=document.querySelector('input'); inp.value='Timing'; const t=performance.now(); const mo=new MutationObserver(()=>{ if(ul.children.length>n){ mo.disconnect(); res({ms:performance.now()-t}); }}); mo.observe(ul,{childList:true,subtree:true}); inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); inp.form ? inp.form.requestSubmit() : null; setTimeout(()=>res({ms:'timeout',count:ul.children.length}),2000); })";
  const REAL = [ // [count, tool, tool_input]
    [14, "browser_navigate", { url: "http://127.0.0.1:47146/" }],
    [5, "browser_evaluate", { function: "() => { localStorage.clear(); sessionStorage.clear(); }" }],
    [1, "browser_evaluate", { function: "() => { localStorage.clear(); sessionStorage.clear(); location.reload(); }" }],
    [1, "browser_evaluate", { function: "() => { localStorage.clear(); sessionStorage.clear(); return 'ok'; }" }],
    [1, "browser_evaluate", { function: TIMING }],
    [6, "browser_console_messages", { level: "error" }],
    [18, "browser_snapshot", {}],
    [3, "browser_click", { target: "f1e4" }], [1, "browser_click", { target: "f5e4" }], [2, "browser_click", { target: "f5e5" }],
    [4, "browser_press_key", { key: "Enter" }],
    [3, "browser_type", { target: "f1e4", text: "Milk", submit: true }], [1, "browser_type", { target: "textbox \"New item\"", text: "Milk", submit: true }],
    [1, "browser_type", { target: "getByRole('textbox', { name: 'New item' })", text: "Milk", submit: true }],
    [1, "browser_type", { target: "getByRole('textbox', { name: 'New item' })", text: "Eggs", submit: true }],
    [1, "browser_type", { target: "f5e4", text: "   ", submit: true }], [1, "browser_type", { target: "f2e4", text: "Milk", submit: true }],
    [1, "browser_type", { target: "f2e4", text: "Eggs", submit: true }],
    [2, "browser_take_screenshot", { scale: "css", filename: Rp + "/.specs/todo-list/.execution/e2e/US-1.AC-1.png" }],
    [2, "browser_take_screenshot", { scale: "css", filename: Rp + "/.specs/todo-list/.execution/e2e/US-1.AC-2.png" }],
    [1, "browser_take_screenshot", { scale: "css", filename: Rp + "/.specs/todo-list/.execution/e2e/US-1.AC-3.png" }],
    [1, "browser_take_screenshot", { scale: "css", filename: Rp + "/.specs/todo-list/.execution/e2e/US-1.AC-2.confirm.png" }],
    // run 1's relative screenshots (the dispatch named the folder by its relative path): refused — the server writes a relative
    // one against its first root or the call's _meta.cwd, never the payload's cwd
    [2, "browser_take_screenshot", { scale: "css", filename: ".specs/todo-list/.execution/e2e/US-1.AC-2.png" }],
    [1, "browser_take_screenshot", { scale: "css", filename: ".specs/todo-list/.execution/e2e/US-1.AC-1.png" }],
    [1, "browser_take_screenshot", { scale: "css", filename: ".specs/todo-list/.execution/e2e/US-1.AC-3.png" }],
  ];
  const realRuns = [];
  for (const [n, tool, input] of REAL) for (let i = 0; i < n; i++) {
    const r = run(Object.assign({}, base, { cwd: R, tool_name: "mcp__playwright__" + tool, tool_input: input, mcp_server: "playwright", permission_mode: "default" }));
    realRuns.push({ tool, input: js(input).slice(0, 80), d: r.d, code: r.code });
    if (r.d === "allow" && typeof input.filename === "string") allowedFiles.push(input.filename);
  }
  const relDenied = realRuns.filter((x) => x.d === "deny");
  all("1.46 (E2E) the real run's 75 tester calls (runs 1–3 against @playwright/mcp 0.0.86, paths rewritten into a temp project): 71 allowed — 14 loopback navigations, the storage clearing and timing functions, the refs and locator strings, the absolute screenshots — and run 1's 4 relative screenshots refused as fileOutside (got " +
    js({ n: realRuns.length, denied: relDenied.map((x) => x.input + " " + x.code) }).slice(0, 1200) + ")", {
    "75 calls": realRuns.length === 75,
    "71 allowed": realRuns.filter((x) => x.d === "allow").length === 71,
    "the 4 denied are the relative screenshots, fileOutside": relDenied.length === 4 && relDenied.every((x) => x.tool === "browser_take_screenshot" && x.code === "fileOutside" && /"filename":"\.specs/.test(x.input)),
  });

  // ---- 5. a network filename: refused before any file-system call ---------------------------------------------------------
  const uncs = [B + B + "192.0.2.1" + B + "share" + B + [".specs", "f", ".execution", "e2e", "x.png"].join(B), "//192.0.2.1/share/.specs/f/.execution/e2e/x.png"];
  const net = uncs.map((u) => {
    let r = null;
    const counts = [B + B + "192.0.2.1", "//192.0.2.1", "/192.0.2.1"].map((under) => fsCalls(under, () => { r = run(shot(u)); }));
    return { u, code: r && r.code, fs: counts.reduce((s, c) => s + Object.values(c).reduce((a, b) => a + b, 0), 0) };
  });
  all("1.46 (E2E) a network filename (" + B + B + "host" + B + "share…, //host/share…) is refused as fileOutside with NO file-system call on it — a realpath there opens an SMB connection from the hook, NTLM included (got " + js(net) + ")",
    Object.fromEntries(net.map((x) => [x.u, x.code === "fileOutside" && x.fs === 0])));

  // ---- 6. fail-closed on its own trouble: the runner turns a throw into an ALLOW (hook-utils.js runHook), so the hook catches ----
  const origNet = PR.isNetwork;
  let injected;
  PR.isNetwork = () => { throw new Error("injected"); };
  try { injected = run(shot(inE2E("inj.png"))); } finally { PR.isNetwork = origNet; }
  const origLstat = fs.lstatSync;
  let eperm;
  fs.lstatSync = function (p, ...rest) {
    if (typeof p === "string" && p.endsWith("eperm.png")) { const err = new Error("EPERM: operation not permitted, lstat"); err.code = "EPERM"; throw err; }
    return origLstat.call(this, p, ...rest);
  };
  try { eperm = run(shot(inE2E("eperm.png"))); } finally { fs.lstatSync = origLstat; }
  all("1.46 (E2E) past R-pre any exception DENIES (trouble, its code or message quoted) — an injected throw in a probe reader, an lstat that fails but with ENOENT — never the runner's allow (got " + js({ injected, eperm }).slice(0, 900) + ")", {
    "an injected throw → trouble": injected.code === "trouble" && /injected/.test(injected.reason),
    "an lstat EPERM → trouble": eperm.code === "trouble" && /EPERM/.test(eperm.reason),
  });

  // ---- 7. a real process: the deny reaches stdout through runHook, exit 0 --------------------------------------------------
  const proc = (input) => spawnSync(process.execPath, [E2E_FILE], { input, encoding: "utf8", env, timeout: 30000 });
  const pOff = proc(js(nav("https://example.com/help")));
  const pCut = proc('{"hook_event_name":"PreToolUse","agent_type":"spec-e2e-tester","tool_input":{"filename":"');
  const pMain = proc(js(call("browser_click", { target: "e4" }, { agent_type: undefined })));
  const reasonOf = (r) => { try { return JSON.parse(r.stdout).hookSpecificOutput; } catch { return null; } };
  all("1.46 (E2E) as a process (node hooks/e2e-hook.js, the exec form): a tester's off-origin navigation and a cut payload naming the tester print ONE deny and exit 0; a main-session call prints nothing (got " +
    js([pOff, pCut, pMain].map((r) => ({ status: r.status, out: String(r.stdout).slice(0, 120), err: String(r.stderr).slice(0, 120) }))) + ")", {
    "off-origin → deny offOrigin": pOff.status === 0 && !!reasonOf(pOff) && reasonOf(pOff).permissionDecision === "deny" && reasonOf(pOff).hookEventName === "PreToolUse" &&
      codeOf(reasonOf(pOff).permissionDecisionReason) === "offOrigin",
    "a cut payload → deny trouble": pCut.status === 0 && !!reasonOf(pCut) && codeOf(reasonOf(pCut).permissionDecisionReason) === "trouble",
    "the main session → silent": pMain.status === 0 && pMain.stdout === "",
  });

  // ---- 8. the pre-filter: a call that is not the tester's loads neither probe.js nor i18n (a fresh process) ---------------
  const CHILD = [
    "const H = require(process.argv[1]); const cwd = process.argv[2];",
    "const mods = () => Object.keys(require.cache);",
    "const isProbe = (f) => /[\\\\/]mcp[\\\\/]lib[\\\\/]probe\\.js$/.test(f), isI18n = (f) => /[\\\\/]mcp[\\\\/]lib[\\\\/]i18n/.test(f);",
    "const c = (o) => JSON.stringify(Object.assign({ hook_event_name: 'PreToolUse', cwd, tool_name: 'mcp__playwright__browser_snapshot', tool_input: { filename: 'app/index.html' } }, o));",
    "const out = [H.decide(c({})), H.decide(c({ agent_type: 'dev-spec-driven:spec-reviewer' })), H.decide('{\"agent_type\":\"dev-spec-driven:spec-revi')];",
    "const before = { probe: mods().filter(isProbe).length, i18n: mods().filter(isI18n).length };",
    "const tester = H.decide(c({ agent_type: 'dev-spec-driven:spec-e2e-tester' }));",
    "const after = { probe: mods().filter(isProbe).length, i18n: mods().filter(isI18n).length };",
    "process.stdout.write(JSON.stringify({ out, before, tester: !!tester, after }));",
  ].join("\n");
  const kid = spawnSync(process.execPath, ["-e", CHILD, E2E_FILE, P], { encoding: "utf8", env, timeout: 30000 });
  let pre = null;
  try { pre = JSON.parse(kid.stdout); } catch { pre = { error: String(kid.stderr).slice(0, 300) }; }
  all("1.46 (E2E) R-pre: the main session's, another agent's and a cut non-tester payload's calls exit silent before probe.js or i18n loads (a fresh process's require.cache); the tester's call then loads both — the check sees them (got " + js(pre) + ")", {
    "three silent calls": !!pre && js(pre.out) === js([null, null, null]),
    "no probe.js, no i18n after them": !!pre && !!pre.before && pre.before.probe === 0 && pre.before.i18n === 0,
    "the tester's call: denied, and both loaded (the check is live)": !!pre && pre.tester === true && !!pre.after && pre.after.probe === 1 && pre.after.i18n >= 1,
  });

  // ---- 9. the reason: the project's language, a quoted value bounded ---------------------------------------------------------
  const PT = project(path.join(T, "pt"), { lang: "pt" }), ES = project(path.join(T, "es"), { lang: "es" });
  const rPt = run(nav("https://example.com/", { cwd: PT })), rEs = run(shot("rel.png", null, { cwd: ES }));
  const long = "https://example.com/" + "a".repeat(5000);
  const rLong = run(nav(long));
  all("1.46 (E2E) a deny's reason is in the project's language (its raw meta.lang) and quotes a value at most 300 characters (got " + js({ pt: rPt.reason && rPt.reason.slice(0, 80), es: rEs.reason && rEs.reason.slice(0, 80), long: rLong.reason && rLong.reason.length }) + ")", {
    "pt: offOrigin, word for word": rPt.reason === (HOOKTEXT("pt").offOrigin ? HOOKTEXT("pt").offOrigin("https://example.com/") : "?"),
    "es: fileOutside": rEs.code === "fileOutside" && langOfReason(rEs.reason) === "es",
    "a 5,000-character URL quoted at 300 and an ellipsis": rLong.code === "offOrigin" && rLong.reason.includes("a".repeat(250) + "…") && !rLong.reason.includes("a".repeat(301)),
  });

  // ---- 10. the origin file: every feature read, no count bound; the session's projects; the prose's file ----------------------
  const M = project(path.join(T, "many"));
  for (let i = 0; i < 1000; i++) mk(path.join(M, ".specs", "f" + String(i).padStart(4, "0")));
  const order = fs.readdirSync(path.join(M, ".specs"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const lastF = order[order.length - 1];
  put(path.join(e2eOf(M, lastF), ORIGIN_FILE), "https://many.example.test/\n");
  const rMany = run(nav("https://many.example.test/", { cwd: M }));
  const elsewhere = path.join(T, "elsewhere");
  const rAnchor = run(nav("https://staging.example.test/", { cwd: elsewhere }), { env: { ...env, CLAUDE_PROJECT_DIR: P } });
  const rNoAnchor = run(nav("https://staging.example.test/", { cwd: elsewhere }));
  // the reference's step 5 names the file the controller writes; planted as the prose says, an off-loopback origin opens
  const subX = fs.readFileSync(path.join(ROOT, "skills", "dev-spec-driven", "references", "subagent-execution.md"), "utf8").replace(/\s+/g, " ");
  const prosed = (/write the app's URL into `([^`]+)`/.exec(subX) || [])[1] || "(the prose names no file)";
  const D = project(path.join(T, "prose"));
  put(path.join(e2eOf(D, "shop"), prosed), "http://myapp.test:8080/\n");
  const rProse = run(nav("http://myapp.test:8080/cart", { cwd: D })), rProseOther = run(nav("http://myapp.test:8081/", { cwd: D }));
  all("1.46 (E2E) the controller's origin file: read in EVERY feature folder of the session's projects — the last of 1,000 too —, by a cwd's project or an anchor's (CLAUDE_PROJECT_DIR); the file the reference's step 5 names is the probe's E2E_ORIGIN_FILE, and planted as the prose says its origin opens, another port of it doesn't (got " +
    js({ last: lastF, many: rMany.code, anchor: rAnchor.code, noAnchor: rNoAnchor.code, prosed, prose: rProse.code, other: rProseOther.code }) + ")", {
    "the last of 1,000 features": order.length === 1000 && rMany.d === "allow",
    "an anchor's project": rAnchor.d === "allow" && rNoAnchor.code === "offOrigin",
    "the prose's file is the probe's": prosed === ORIGIN_FILE,
    "planted as the prose says: its origin allowed, another port denied": rProse.d === "allow" && rProseOther.code === "offOrigin",
  });
  // (FX1-X1, review 1 R1-MCPX1-06 ME-R1) EVERY session project's origins, not the first's: a cwd in one project (many, its own origin)
  // and the anchor in another (proj, staging's) — both open
  const rCwdOwn = run(nav("https://many.example.test/", { cwd: M }), { env: { ...env, CLAUDE_PROJECT_DIR: P } });
  const rAnchorToo = run(nav("https://staging.example.test/", { cwd: M }), { env: { ...env, CLAUDE_PROJECT_DIR: P } });
  ok(rCwdOwn.d === "allow" && rAnchorToo.d === "allow",
    "1.46 (E2E) (FX1-X1 ME-R1) the origins of every session project: a cwd in one project and CLAUDE_PROJECT_DIR in another — the cwd's origin and the anchor's both open (got " + js([rCwdOwn.code, rAnchorToo.code]) + ")");

  // (FX1-X1, review 1 R1-MCPX1-06 ME-R2) the filename's folder is path.resolve's — `..` read lexically, as the server's path.resolve reads
  // it — and then its real path: `<e2e>/out/../a.png` (out a link out of the project) is <e2e>/a.png, allowed; `<elsewhere>/in/../a.png`
  // (in a link into the evidence folder's inner/) is <elsewhere>/a.png, fileOutside. A realpath of `link/..` without path.resolve follows
  // the link first on POSIX (both answers flip); Windows drops `..` before it (the same answers either way).
  {
    let made = true;
    try {
      mk(path.join(E2E, "inner"));
      fs.symlinkSync(path.join(T, "elsewhere"), path.join(E2E, "out"), "junction");
      fs.symlinkSync(path.join(E2E, "inner"), path.join(T, "elsewhere", "in"), "junction");
    } catch { made = false; }
    if (made) {
      // (built by hand: path.join would drop the `..` itself)
      const rOut = run(shot(fwd(E2E) + "/out/../US-1.AC-9.png")), rIn = run(shot(fwd(path.join(T, "elsewhere")) + "/in/../US-1.AC-9.png"));
      all("1.46 (E2E) (FX1-X1 ME-R2) a filename's `..` is read as path.resolve reads it, before its folder's real path (got " + js([rOut.code, rIn.code]) + ")", {
        "<e2e>/out/../US-1.AC-9.png (out: a link out of the project): allowed": rOut.d === "allow",
        "<elsewhere>/in/../US-1.AC-9.png (in: a link into the evidence folder): fileOutside": rIn.code === "fileOutside",
      });
    } else skip("1.46 (E2E) (FX1-X1 ME-R2) a filename's `..` beside a link", "no junction / directory link can be made here");
  }

  // ---- 11. disjoint from the approval guard: no file the fence allows is a guarded file by any reading ---------------------
  const guardedHits = allowedFiles.filter((fn) => (PR.editTargets(fn, P) || []).concat(PR.editTargets(fn, R) || []).some((t) => PR.guardedFileOf(t)));
  ok(allowedFiles.length >= 11 && !guardedHits.length,
    "1.46 (E2E) no screenshot the fence allows has a guardedFileOf reading (an image in .specs/<feature>/.execution/e2e/ is no roadmap.json, .state.json, observed.jsonl, guardian.cjs or baseline.json) — a tester's screenshot never meets an approval ask (got " +
    js({ allowed: allowedFiles.length, guardedHits }) + ")");

  // ---- 11b. composed with the approval guard (1.46 X-1 reads every other MCP server's tool: the 26 names reach BOTH hooks — D0's
  // ALLOWED pair in 10-guards.js). One call through both, as Claude Code runs them, in a project at approvalGuard ask and at deny:
  // neither hook ever ALLOWS (an allow would let a call skip the user's permission prompt), so the combined answer is the stricter
  // one — the fence's allowed screenshots meet no approval ask, a screenshot at a guarded file is refused by both, and the main
  // session's (no fence) still meets the approval guard.
  const APPROVAL_FILE = path.join(ROOT, "hooks", "approval-hook.js");
  const decisionOf = (r) => { let j = null; try { j = r && r.stdout ? JSON.parse(r.stdout) : null; } catch { return "unparsed"; } return j && j.hookSpecificOutput ? j.hookSpecificOutput.permissionDecision : "silent"; };
  const RANK = { silent: 0, allow: 1, ask: 2, deny: 3 };
  const composed = [];
  for (const level of ["ask", "deny"]) {
    const Q = path.join(T, "ag-" + level);
    S.initProject(Q, ["core"], "en", { approvalGuard: level });
    S.createFeature(Q, "f", ["core"]);
    mk(e2eOf(Q, "f"), e2eOf(Q, "todo-list"));
    put(path.join(Q, ".specs", "f", ".execution", ".gitignore"), "*\n");
    put(path.join(Q, ".specs", "todo-list", ".execution", ".gitignore"), "*\n");
    const both = (payload) => {
      const p = Object.assign({}, payload, { cwd: Q });
      const e = hookIn(E2E_FILE, { input: js(p), env, cwd: Q });
      const a = hookIn(APPROVAL_FILE, { input: js(p), env: { ...env, CLAUDE_PROJECT_DIR: Q, DEV_SPEC_TEST_APPROVAL_NO_EARLY_EXIT: "" }, cwd: Q });
      const d = [decisionOf(e), decisionOf(a)];
      return { e2e: d[0], approval: d[1], combined: d.slice().sort((x, y) => (RANK[y] || 0) - (RANK[x] || 0))[0] };
    };
    // the case table's screenshots are under P (feature f), the real run's under R (todo-list): both re-based into Q
    const rebase = (fn) => [[fwd(P), fwd(Q)], [P, Q], [fwd(R), fwd(Q)], [R, Q]].reduce((s, [a, b]) => s.split(a).join(b), fn);
    const guarded = fwd(path.join(Q, ".specs", "roadmap.json"));
    const rows = [
      ...allowedFiles.map((fn, i) => ["allowed screenshot #" + i, shot(rebase(fn)), { e2e: "silent", approval: "silent" }]),
      ["a screenshot at roadmap.json", shot(guarded), { e2e: "deny", approval: level, combined: "deny" }],
      ["a screenshot at the feature's .state.json", shot(fwd(path.join(Q, ".specs", "f", ".state.json"))), { e2e: "deny", approval: level, combined: "deny" }],
      ["a relative screenshot at .specs/roadmap.json", shot(".specs/roadmap.json"), { e2e: "deny", approval: level, combined: "deny" }],
      ["the main session's screenshot at roadmap.json (no fence)", shot(guarded, null, { agent_type: undefined, agent_id: undefined }), { e2e: "silent", approval: level, combined: level }],
      ["a loopback navigation", nav("http://127.0.0.1:47146/"), { e2e: "silent", approval: "silent" }],
      ["an off-origin navigation", nav("https://example.com/help"), { e2e: "deny", approval: "silent", combined: "deny" }],
    ];
    for (const [name, payload, want] of rows) {
      const got = both(payload);
      composed.push({ level, name, got, ok: got.e2e === want.e2e && got.approval === want.approval && got.combined === (want.combined || "silent") && got.e2e !== "allow" && got.approval !== "allow" });
    }
  }
  all("1.46 (E2E) composed with the approval guard (D0's approval × e2e pair): one call through both hooks at approvalGuard ask and deny — neither ever allows; the fence's allowed screenshots (the case table's and the real run's, re-based) meet no approval ask; a screenshot at roadmap.json / a .state.json, absolute or relative, is refused by the fence whatever the guard asks; the main session's (no fence) still meets the approval guard; an off-origin navigation is the fence's alone (got " +
    js(composed.filter((x) => !x.ok).slice(0, 6)) + ")", Object.fromEntries(composed.map((x) => [x.level + ": " + x.name, x.ok]).concat([["≥ 11 allowed screenshots, both levels", composed.filter((x) => /^allowed/.test(x.name)).length >= 22]])));

  // ---- 12. the recorded schemas (@playwright/mcp 0.0.86 = Playwright 1.66.0-alpha-2026-11-18, recorded 2026-12-04) ------------
  // The maintainer's tripwire, never a rule of the hook: re-record a newer server's keys here and this row fails until each new key
  // is classified — a write argument (the server writes a file: the hook must judge it), the navigation, or a page argument.
  const SCHEMA_0_0_86 = {
    browser_navigate: ["url"], browser_navigate_back: [], browser_snapshot: ["boxes", "depth", "filename", "target"],
    browser_click: ["button", "doubleClick", "element", "modifiers", "target"], browser_type: ["element", "slowly", "submit", "target", "text"],
    browser_press_key: ["key"], browser_select_option: ["element", "target", "values"], browser_hover: ["element", "target"],
    browser_handle_dialog: ["accept", "promptText"], browser_wait_for: ["text", "textGone", "time"],
    browser_take_screenshot: ["element", "filename", "fullPage", "scale", "target", "type"], browser_console_messages: ["all", "filename", "level"],
    browser_evaluate: ["element", "filename", "function", "target"],
  };
  const KEY_CLASS = { filename: "writes", url: "navigates" };
  for (const k of ["accept", "all", "boxes", "button", "depth", "doubleClick", "element", "fullPage", "function", "key", "level", "modifiers", "promptText", "scale",
    "slowly", "submit", "target", "text", "textGone", "time", "type", "values"]) KEY_CLASS[k] = "page";
  const unclassified = Object.entries(SCHEMA_0_0_86).flatMap(([t, ks]) => ks.filter((k) => !KEY_CLASS[k]).map((k) => t + "." + k));
  const writers = Object.keys(SCHEMA_0_0_86).filter((t) => SCHEMA_0_0_86[t].some((k) => KEY_CLASS[k] === "writes"));
  const writeCodes = writers.map((t) => [t, run(call(t, { filename: inE2E("w.png") })).code]);
  all("1.46 (E2E) the recorded 0.0.86 schemas: the 13 tools are the probe's, every key classified (a write argument, the navigation, a page argument); the 4 tools with a `filename` — the server writes that file — are judged by the hook: a screenshot into the folder allowed, the 3 others refused as writeArg (got " +
    js({ unclassified, writers, writeCodes }) + ")", {
    "the probe's 13 tools": js(Object.keys(SCHEMA_0_0_86).sort()) === js(TOOLS.map((t) => "browser_" + t).sort()),
    "every key classified": !unclassified.length,
    "url on browser_navigate alone": Object.entries(SCHEMA_0_0_86).filter(([, ks]) => ks.includes("url")).map(([t]) => t).join() === "browser_navigate",
    "4 writers": js(writers.sort()) === js(["browser_console_messages", "browser_evaluate", "browser_snapshot", "browser_take_screenshot"]),
    "the screenshot allowed, the 3 others writeArg": writeCodes.every(([t, c]) => (t === "browser_take_screenshot" ? c === null : c === "writeArg")),
  });

  // ---- 13. the reasons and the tester's new words through the stop gate's reader (lesson 16) -------------------------------
  // Completeness: the argument table names every e2eHook key, in every language — a key added in one language, or one this table
  // misses, fails here; each filled reason and each prescribed line admits nothing and claims nothing.
  const ARGS = { writeArg: ["browser_snapshot"], fileOutside: [".specs/f/.execution/e2e/US-1.AC-2.png"], noFolder: [fwd(e2eOf(P, "zz"))],
    fileLinked: [inE2E("h.png")], offOrigin: ["https://example.com/help"], trouble: ["payload"] };
  const keysBy = LANGS.map((l) => [l, Object.keys(HOOKTEXT(l)).sort()]);
  const filled = [];
  for (const l of LANGS) for (const [k, a] of Object.entries(ARGS)) { const f = HOOKTEXT(l)[k]; filled.push({ l, k, text: typeof f === "function" ? f(...a) : "" }); }
  const testerNew = [
    "- **`browser_evaluate` prepares or reads, never passes:** clear the storage, read a value the screen doesn't show — never change the app's behaviour or a step's outcome, whatever the dispatch says.",
    "- the **evidence folder**, by its absolute path (`.specs/<feature>/.execution/e2e/`) and the browser server to use when the session has two.",
  ];
  const tBody = tRaw.replace(/\r\n/g, "\n").replace(/\n {2}/g, " ");
  const read = filled.concat(testerNew.map((text) => ({ l: "tester", k: text.slice(0, 40), text }))).map((x) => ({ ...x, r: S.stopClaims(x.text) }));
  const bad = read.filter((x) => !x.text || x.r.claim || x.r.admitted);
  all("1.46 (E2E) lesson 16: the fence's 6 reasons in en / pt / pt-BR / es (filled) and the tester's two new lines go through the stop gate's reader — none claims, none admits (an admission is message-wide: one would silence the evidence gate on every claim around it); the argument table names every e2eHook key in every language (got " +
    js({ keysBy, bad: bad.map((x) => ({ l: x.l, k: x.k, r: x.r })) }).slice(0, 1500) + ")", {
    "every language: the table's keys": keysBy.every(([, ks]) => js(ks) === js(Object.keys(ARGS).sort())),
    "24 reasons and 2 lines read": filled.length === 24 && read.length === 26,
    "none claims, none admits": !bad.length,
    "the tester's two lines are in agents/spec-e2e-tester.md": testerNew.every((l) => tBody.includes(l)),
  });

  // ---- 14. evals/e2e-real/: the maintainer's real-browser kit — scripts and a README, the replay runs the SHIPPED hook ----------
  // (CRITIQUE-E2E Q4: no recorded payloads — they carry paths and session ids —, no plugin manifest or hooks.json shipped under
  // evals/ — run.js writes its logging plugin into the run folder —, no owner path, never a second copy of the hook's rules)
  const KIT = path.join(ROOT, "evals", "e2e-real");
  const kitWalk = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? [x.name + "/"].concat(kitWalk(path.join(d, x.name)).map((y) => x.name + "/" + y)) : [x.name])); } catch { return []; } };
  const kitFiles = kitWalk(KIT).sort();
  const kitText = kitFiles.filter((f) => !f.endsWith("/")).map((f) => fs.readFileSync(path.join(KIT, f), "utf8")).join("\n");
  const kitRun = path.join(T, "kit-run");
  const dry = spawnSync(process.execPath, [path.join(KIT, "run.js"), "--project", P, "--playwright", path.join(T, "pw", "cli.js"), "--prompt-file", path.join(P, "app", "index.html"),
    "--out", kitRun, "--dry-run", "--", "--headless"], { encoding: "utf8", env, timeout: 30000 });
  const readJ = (...p) => { try { return JSON.parse(fs.readFileSync(path.join(kitRun, ...p), "utf8")); } catch { return null; } };
  const logHooks = readJ("logplugin", "hooks", "hooks.json"), mcpJ = readJ("mcp.json");
  const logCheck = spawnSync(process.execPath, ["--check", path.join(kitRun, "logplugin", "hooks", "log.js")], { encoding: "utf8", env, timeout: 30000 });
  // the replay: three logged payloads — the tester's screenshot into the folder, its off-origin navigation, a main-session call
  const logged = path.join(T, "hooks.jsonl");
  put(logged, [shot(inE2E("US-1.AC-5.png")), nav("https://example.com/help"), call("browser_click", { target: "e4" }, { agent_type: undefined })]
    .map((payload) => js({ t: "2026-12-04T00:00:00Z", payload })).join("\n") + "\n");
  const rep = spawnSync(process.execPath, [path.join(KIT, "replay.js"), logged], { encoding: "utf8", env, timeout: 60000 });
  all("1.46 (E2E) evals/e2e-real/ — the real-browser kit: a README and three scripts, nothing else (no recorded payload, no plugin manifest or hooks.json, no owner path, no copy of the hook's rules); run.js --dry-run writes its logging plugin into the RUN folder (no onFailure, a logger that parses) with this checkout's server; replay.js runs the shipped hooks/e2e-hook.js on the logged tester calls (got " +
    js({ kitFiles, dry: { status: dry.status, out: String(dry.stdout).slice(0, 200), err: String(dry.stderr).slice(0, 200) }, rep: { status: rep.status, out: String(rep.stdout).slice(-300) } }) + ")", {
    "README.md, mcp-client.js, replay.js, run.js": js(kitFiles) === js(["README.md", "mcp-client.js", "replay.js", "run.js"]),
    "no owner path, no scratch folder": !!kitText && !/[A-Za-z]:[\\/]Users[\\/]|\/home\/[a-z]|\/Users\/[A-Za-z]|scratchpad|AppData/.test(kitText),
    "no copy of the hook's rules": !!kitText && !/function (?:decide|fileRule|originRule|writtenOrigins|testerRule)\b|RE_IMAGE|ORIGIN_MAX/.test(kitText),
    "replay.js runs the shipped hook": /path\.join\(ROOT, "hooks", "e2e-hook\.js"\)/.test(kitText),
    "--dry-run: exit 0, the command printed, nothing run": dry.status === 0 && /would run/.test(dry.stdout) && !fs.existsSync(path.join(kitRun, "run.jsonl")),
    "the logging plugin in the run folder, no onFailure": !!logHooks && !keyAnywhere(logHooks, "onFailure") && fs.existsSync(path.join(kitRun, "logplugin", ".claude-plugin", "plugin.json")) && logCheck.status === 0,
    "the MCP config names this checkout's server and the given Playwright": !!mcpJ && js(mcpJ.mcpServers["spec-driven"].args) === js([path.join(ROOT, "mcp", "server.js")]) &&
      mcpJ.mcpServers.playwright.args[0] === path.join(T, "pw", "cli.js") && mcpJ.mcpServers.playwright.args[1] === "--headless",
    "the replay: the tester's 2 calls, 1 allowed, 1 denied": rep.status === 0 && /2 calls replayed through hooks\/e2e-hook\.js: 1 allowed, 1 denied, 0 exits/.test(rep.stdout),
  });

  fs.rmSync(T, { recursive: true, force: true });
};
