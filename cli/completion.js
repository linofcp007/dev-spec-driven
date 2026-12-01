"use strict";

/**
 * dev-spec shell completion — two jobs, both for cli/dev-spec.js:
 *
 *   complete(args)        `dev-spec __complete features|archived [--project <dir>]` — the hidden call the completion scripts
 *                         make on Tab where a command takes a feature: one slug per line, nothing else, exit 0 always. It runs
 *                         BEFORE the engine loads (cli/dev-spec.js hands it over first thing): Node core and mcp/lib/probe.js only
 *                         (the engine-free project probe — the one dev-spec project rule, the resolver: resolveProjectDir, the
 *                         engine's too), a small mirror of listFeatures (doctor.js / state.js isFeatureFolder) —
 *                         cli/tests/16-conventions-completion.js checks that they agree on several layouts and that no engine
 *                         module is loaded. It costs about Node's own startup (it runs on every Tab).
 *   script(shell, model)  the completion script `dev-spec completion <shell>` prints — the template in cli/completion/ filled
 *                         with the CLI's own tables (the model cli/commands.js builds from COMMAND_OPTIONS, COMMAND_ARGS,
 *                         FLAG_VALUES and the facade's value lists): commands, their flags, flag values, positional values.
 *
 * Specs (a positional or a flag value): words to offer, space-separated, or a source the SCRIPT resolves on Tab — @feature /
 * @archived (this lister), @command (the command list), @file / @dir (the shell's own path completion). Every other @source
 * is resolved here, when the script is generated (the model's `sources`).
 */

const fs = require("fs");
const path = require("path");

const SHELLS = ["powershell", "bash", "zsh", "fish"];
const SHELL_ALIASES = { pwsh: "powershell", ps: "powershell" };
const SCRIPT_SOURCES = new Set(["@feature", "@archived", "@command", "@file", "@dir"]);

// ---- the hidden lister (no engine) ----------------------------------------------------------------------------------------

// The project probe (mcp/lib/probe.js): the one dev-spec project rule (doctor.js isDevSpecDir is the same), the CLI's resolver
// walk (files.js nearestProject), unexpandedVar / expandHome / isNetwork as files.js reads them. Required on first use: `help`,
// `completion <shell>` and the other commands that never look for a project load nothing of mcp/lib for it.
let PROBE = null;
const probe = () => PROBE || (PROBE = require(path.join(__dirname, "..", "mcp", "lib", "probe.js")));
const exists = (p) => { try { fs.statSync(p); return true; } catch { return false; } };
const expandHome = (p) => probe().expandHome(p);
// --project > SPEC_PROJECT_DIR > CLAUDE_PROJECT_DIR > the nearest folder at or above the working one with a dev-spec .specs/ >
// the working folder (an empty value or one holding an unexpanded variable falls through) — the CLI's resolution: the probe's
// resolveProjectDir (files.js resolveProjectDir is it too — one copy since 1.30.1).
function resolveProject(arg, env) {
  // Windows: `--project "C:\dir\"` reaches node as `C:\dir"` — the CLI drops the trailing quote
  const flag = typeof arg === "string" && process.platform === "win32" ? arg.replace(/"+$/, "") : arg;
  return probe().resolveProjectDir(flag, { env: env || process.env });
}
// doctor.js statusLineProject's null rule — the status line's pre-check, before the engine loads: is there a
// folder holding a dev-spec .specs/ at or above one of the candidates (the probe's SESSION_MAX_UP levels — statusLineProject's
// STATUS_MAX_UP; an empty / non-string / whole-${VAR} / over-long / network candidate skipped)? false → the engine would answer null
// (an empty line): nothing to load. true → the engine decides (it also maps a worktree to its checkout, which only ever starts from a
// folder this walk finds).
function statusProbe(candidates) {
  return statusNear(candidates) !== null;
}
// …and the folder it found: the nearest dev-spec folder of the first candidate that has one — the folder statusLineProject finds
// before it maps a worktree (1.30.1: the render cache compares it at each read — a nearer .specs/ made since is a miss), or null.
function statusNear(candidates) {
  const P = probe();
  for (const c of Array.isArray(candidates) ? candidates : []) {
    const u = P.usable(c);
    const near = u && !P.isNetwork(u) ? P.nearestDevSpec(P.expandHome(u), { maxUp: P.SESSION_MAX_UP }) : null;
    if (near) return near;
  }
  return null;
}

// ---- the status line's render cache (no engine) — review 8 (ds-maint finding 5) ------------------------------------------------
// The status line runs after every assistant message (Claude Code: at most every 300 ms), and in a dev-spec project each render
// loaded the engine (~150 ms). A render is kept in the OS temp folder — dev-spec-statusline-<sha1 of its key>.json, the key being
// this CLI and what the line is computed from (the candidate folders, $COLUMNS) — with the signature of the project's .specs/ taken
// BEFORE it rendered: every entry's path, size, mtime and ctime (≤ STATUS_CACHE_ENTRIES, else no cache; links never entered). It is
// reused while that signature still holds and it is under STATUS_CACHE_TTL_MS old: any change under .specs/ shows at the next render.
// What the line reads OUTSIDE .specs/ (1.30.1 — it showed only once the TTL ran out): the files the render reports (statusLine's
// opts.reads — Phase 4's test files, ≤ 20: each one's size, mtime and ctime or its absence, in the same signature — `outside`), the
// folder the candidates find (statusNear, compared at each read: a .specs/ made nearer the cwd is a miss) and, for a worktree mapped
// to its checkout (git's files outside .specs/ decide it), a TTL of STATUS_CACHE_MAPPED_TTL_MS. A reported file changed within
// STATUS_CACHE_RACY_MS of the render (the render may have read it before the change) is not kept.
const STATUS_CACHE_TTL_MS = 10 * 1000;
const STATUS_CACHE_MAPPED_TTL_MS = 2 * 1000;
const STATUS_CACHE_RACY_MS = 2 * 1000;
const STATUS_CACHE_OUTSIDE = 64; // reported paths kept, at most (past them: no cache)
const STATUS_CACHE_ENTRIES = 4000;
const sha1 = (s) => require("crypto").createHash("sha1").update(String(s)).digest("hex");
// <project>/.specs/'s signature (a hex digest), or null: no .specs/, or past the entry bound.
function specsSignature(projectDir) {
  const h = require("crypto").createHash("sha1");
  let n = 0;
  const walk = (dir, rel, depth) => {
    let ents;
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return rel !== ""; } // .specs/ itself must be read
    ents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of ents) {
      if (++n > STATUS_CACHE_ENTRIES || depth > 16) return false;
      const p = path.join(dir, e.name), r = rel + "/" + e.name;
      let st = null;
      try { st = fs.lstatSync(p); } catch { st = null; } // (1.41.1) its own: a link is signed as the link, never stat'ed through
      h.update(r + "\0" + (st ? [st.size, st.mtimeMs, st.ctimeMs, e.isDirectory() ? "d" : e.isSymbolicLink() ? "l" : "f"].join(":") : "?") + "\n");
      if (e.isDirectory() && !walk(p, r, depth + 1)) return false;
    }
    return true;
  };
  return walk(path.join(projectDir, ".specs"), "", 0) ? h.digest("hex") : null;
}
const statusCacheFile = (key) => path.join(require("os").tmpdir(), "dev-spec-statusline-" + sha1(JSON.stringify([__filename, key])).slice(0, 16) + ".json");
// …and the temp twin a render writes before its rename (statusCacheWrite) — the runner's sweep reads both names (16-conventions-runner)
const statusCacheTmpFile = (file) => file + "." + process.pid + ".tmp";
// The paths outside .specs/ a render reported → their signature: each one's size, mtime and ctime, or its absence (a test file not
// written yet is read as one — writing it changes the line).
const statOf = (p) => { try { return fs.statSync(p); } catch { return null; } };
function outsideSignature(paths) {
  const h = require("crypto").createHash("sha1");
  for (const p of paths) { const st = statOf(p); h.update(p + "\0" + (st ? [st.size, st.mtimeMs, st.ctimeMs].join(":") : "-") + "\n"); }
  return h.digest("hex");
}
// The cached render for this key — its result object — while it is fresh, its project's .specs/ signature and its outside paths' hold
// and the candidates still find the folder it was rendered for (`near`: statusNear's — given by the caller), else null.
// statusCacheLookup → { r (that render, or null), project, signed, sig }: `signed` when this read took the project's .specs/ signature
// (the entry well-formed, fresh, for this folder), `sig` that signature as it is NOW (null past STATUS_CACHE_ENTRIES) — a miss of the
// same project reuses it for the render it keeps (1.42 perf-5: a miss walked .specs/ twice, 46–63 ms at 40 features, ~200 at 200),
// never the entry's own `sig` (the stale one). Taken before the render: a change after it is a miss next time.
function statusCacheLookup(key, now = Date.now(), near) {
  const none = { r: null, project: null, signed: false, sig: null };
  let c;
  try {
    // (1.43 B11) the OS temp folder may be shared (a Linux /tmp) and the name is guessable: only a regular file of this account's
    // is read — never a link or a FIFO planted at the name (a FIFO blocked the read: no status line), nor another account's entry
    // (it was served, escape codes included); a sticky /tmp keeps our own file ours between the lstat and the read
    const file = statusCacheFile(key), st = fs.lstatSync(file);
    if (!st.isFile() || (typeof process.getuid === "function" && st.uid !== process.getuid())) return none;
    c = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch { return none; }
  if (!c || typeof c !== "object" || typeof c.at !== "number" || typeof c.project !== "string" || typeof c.sig !== "string") return none;
  const ttl = c.mapped === true ? STATUS_CACHE_MAPPED_TTL_MS : STATUS_CACHE_TTL_MS;
  if (now < c.at || now - c.at > ttl || !c.r || typeof c.r !== "object" || !Array.isArray(c.outside) || typeof c.osig !== "string") return none;
  if (near !== undefined && c.near !== near) return none;
  const sig = specsSignature(c.project);
  return { r: sig === c.sig && outsideSignature(c.outside) === c.osig ? c.r : null, project: c.project, signed: true, sig };
}
const statusCacheRead = (key, now, near) => statusCacheLookup(key, now, near).r;
// Keep a render (best effort: a temp file renamed into place — two status lines at once never read half a file). opts: { at (now),
// started (when the render began — default at), near (statusNear's folder), mapped (the project is a worktree's checkout, not near),
// reads (the outside paths it reported) }.
function statusCacheWrite(key, project, sig, r, opts = {}) {
  if (!sig || !r || !r.found) return;
  const at = typeof opts.at === "number" ? opts.at : Date.now();
  const outside = [...new Set(Array.isArray(opts.reads) ? opts.reads.filter((p) => typeof p === "string") : [])];
  if (outside.length > STATUS_CACHE_OUTSIDE) return;
  const since = (typeof opts.started === "number" ? opts.started : at) - STATUS_CACHE_RACY_MS;
  if (outside.some((p) => { const st = statOf(p); return !!st && Math.max(st.mtimeMs, st.ctimeMs) >= since; })) return; // changed as it rendered
  const file = statusCacheFile(key);
  const tmpFile = statusCacheTmpFile(file);
  try {
    // created, never opened (1.43 B11): a link or a file already at the name refuses ("wx" — a planted link's target was
    // overwritten); this account's alone (0o600). The catch's unlink never follows a link (another account's is EPERM, swallowed).
    fs.writeFileSync(tmpFile, JSON.stringify({ at, project, sig, r, near: typeof opts.near === "string" ? opts.near : null, mapped: opts.mapped === true,
      outside, osig: outsideSignature(outside) }), { flag: "wx", mode: 0o600 });
    fs.renameSync(tmpFile, file);
  } catch {
    try { fs.unlinkSync(tmpFile); } catch { /* gone */ }
  }
}

// the status line command `statusline --print-config` prints (and /spec-statusline writes into settings.json).
// In a plugin's versioned folder (…/dev-spec-driven/<version>/cli/dev-spec.js) the plain `node "<that path>" statusline` broke at the
// first plugin update (Claude Code removes the old folder 14 days later): the command finds the newest installed <version> holding
// cli/dev-spec.js at each run — the completion scripts' rule (numeric parts, a missing part 0) — in a node one-liner that holds no
// shell syntax but its two double-quoted arguments (no ", $, `, %, !, backslash): cmd.exe, PowerShell, sh and bash pass it alike.
// It sets argv[1] to the CLI it found and requires it (dev-spec.js reads argv.slice(2): `statusline`). A plugin folder whose path
// holds one of those characters, or any other CLI (a clone), gets the plain command.
const STATUSLINE_LAUNCHER = "const f=require('fs'),p=require('path'),b=process.argv[1],k=(s)=>s.split('.').map((x)=>parseInt(x,10)||0)," +
  "c=(x,y)=>{const a=k(x),d=k(y);for(let i=0;i<Math.max(a.length,d.length);i++){const e=(a[i]||0)-(d[i]||0);if(e)return e}return 0};" +
  "let v=[];try{v=f.readdirSync(b).filter((d)=>f.existsSync(p.join(b,d,'cli','dev-spec.js'))).sort(c)}catch(e){}" +
  "if(v.length){process.argv[1]=p.join(b,v[v.length-1],'cli','dev-spec.js');require(process.argv[1])}";
function statuslineCommand(cli) {
  const p = String(cli).split(path.sep).join("/").replace(/\\/g, "/");
  const m = /^(.*\/dev-spec-driven)\/[^/]+\/cli\/dev-spec\.js$/.exec(p);
  if (!m || /["$`%!\\]/.test(m[1])) return { command: `node "${p}" statusline`, follows: false };
  return { command: `node -e "${STATUSLINE_LAUNCHER}" "${m[1]}" statusline`, follows: true };
}

// state.js: slugify, RE_WIN_RESERVED-free (a listing shows what is there), RESERVED_SLUGS / reservedSlug, isFeatureFolder.
const RESERVED_SLUGS = new Set(["steering", "exports", "templates", "tracks"]);
function slugify(name) {
  return String(name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").replace(/-+$/, "").slice(0, 64).replace(/-+$/, "");
}
function reservedSlug(name, root) {
  const s = String(name).toLowerCase();
  if (!RESERVED_SLUGS.has(s)) return false;
  return !(s !== "steering" && exists(path.join(root, s, ".state.json"))); // a feature made before the name was reserved stays one
}
function isFeatureFolder(name, root) {
  if (name.startsWith(".") || name.startsWith("_") || reservedSlug(name, root)) return false;
  if (slugify(name) === name) return true;
  if (slugify(name) !== name.toLowerCase()) return false;
  try { return fs.realpathSync.native(path.join(root, name.toLowerCase())) === fs.realpathSync.native(path.join(root, name)); } catch { return false; }
}
// The feature folders of a .specs/ (or of its _archive/) as listFeatures lists them: folders (never a link), addressable names.
function featureFolders(base) {
  let ents;
  try { ents = fs.readdirSync(base, { withFileTypes: true }); } catch { return []; }
  return ents.filter((d) => d.isDirectory() && isFeatureFolder(d.name, base)).map((d) => d.name).sort();
}
const featureNames = (projectDir) => featureFolders(path.join(projectDir, ".specs"));
// (1.41.1) a linked _archive/ lists nothing — the engine reads it as absent (the read gate) and refuses every name behind it
const archivedNames = (projectDir) => { const a = path.join(projectDir, ".specs", "_archive"); try { if (fs.lstatSync(a).isSymbolicLink()) return []; } catch { return []; } return featureFolders(a); };

// `dev-spec __complete <what> [--project <dir>]` → the names on stdout, one per line. Never an error, never a refusal: a Tab
// gets names or nothing (an unknown <what>, a project without .specs/, anything unreadable).
function complete(args) {
  let out = "";
  try {
    const a = Array.isArray(args) ? args.map(String) : [];
    let project;
    const words = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i] === "--project") project = a[++i];
      else if (a[i].startsWith("--project=")) project = a[i].slice("--project=".length);
      else words.push(a[i]);
    }
    const lister = words[0] === "features" ? featureNames : words[0] === "archived" ? archivedNames : null;
    if (lister && words.length === 1) {
      const names = lister(resolveProject(project));
      if (names.length) out = names.join("\n") + "\n";
    }
  } catch { out = ""; }
  if (out) process.stdout.write(out);
}

// ---- the scripts ------------------------------------------------------------------------------------------------------------

const shellName = (s) => {
  const k = String(s == null ? "" : s).trim().toLowerCase();
  return SHELLS.includes(k) ? k : Object.prototype.hasOwnProperty.call(SHELL_ALIASES, k) ? SHELL_ALIASES[k] : null;
};

// The model's specs → the tables every script holds (keys and words only; @feature / @archived / @command / @file / @dir stay
// sources the script resolves on Tab, every other @source becomes its words here). Positional keys: "<cmd>#<n>" (n = 1 is the
// first word after the command), "<cmd>#*" (every later position, from a spec ending in "..."), "<cmd> <word>#<n>" (the first
// word picks the rest — feature restore, milestone add…). Value keys: "<cmd> --<flag>", or "--<flag>" for every command.
function tables(model) {
  const words = (spec) => {
    if (spec == null) return "";
    const out = [];
    for (const t of String(spec).trim().split(/\s+/).filter(Boolean)) {
      if (!t.startsWith("@") || SCRIPT_SOURCES.has(t)) { out.push(t); continue; }
      const src = Object.prototype.hasOwnProperty.call(model.sources, t.slice(1)) ? model.sources[t.slice(1)] : null;
      if (!Array.isArray(src)) throw new Error("completion: unknown source " + t);
      out.push(...src.map(String));
    }
    return [...new Set(out)].join(" ");
  };
  const args = [];
  for (const [key, list] of Object.entries(model.args)) {
    list.forEach((spec, i) => {
      const s = spec == null ? "" : String(spec);
      const repeat = s.endsWith("...");
      if (repeat && i !== list.length - 1) throw new Error("completion: only the last spec repeats (" + key + ")");
      args.push([key + "#" + (repeat ? "*" : i + 1), words(repeat ? s.slice(0, -3) : s)]);
    });
  }
  const values = Object.entries(model.values).map(([key, spec]) => [key, words(spec)]);
  const flags = model.commands.map((c) => [c, (model.flags[c] || model.globalFlags).join(" ")]);
  return { flags, args, values };
}

// Quoting a literal for each shell: one single-quoted word. PowerShell: text beyond printable ASCII is embedded as base64 —
// Windows PowerShell 5.1 decodes a native command's output (`node … completion powershell > file.ps1`) with the console's OEM
// code page, so a path or a message with an accented letter would reach the script garbled.
const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;
const QUOTE = {
  bash: (s) => "'" + String(s).replace(/'/g, "'\\''") + "'",
  zsh: (s) => "'" + String(s).replace(/'/g, "'\\''") + "'",
  fish: (s) => "'" + String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'",
  powershell: (s) => (PRINTABLE_ASCII.test(String(s)) ? "'" + String(s).replace(/'/g, "''") + "'"
    : "[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" + Buffer.from(String(s), "utf8").toString("base64") + "'))"),
};

// One table as the shell's own lookup — bash / zsh: a `case` in a function (bash 3.2 has no associative array) setting
// __dev_spec_r, status 1 for a key it doesn't hold; fish: two parallel lists read with `contains -i` (literal: a `case` pattern
// would read the "*" of "init#*" as a wildcard), the words printed; PowerShell: a hashtable.
function caseTable(shell, fn, rows) {
  const q = QUOTE[shell];
  if (shell === "fish") {
    const keys = fn + "_keys", vals = fn + "_vals";
    return ["set -g " + keys + " " + rows.map((r) => q(r[0])).join(" "), "set -g " + vals + " " + rows.map((r) => q(r[1])).join(" "),
      // (`string join` of ONE word prints it but returns 1 — nothing was joined: the lookup's status is set apart)
      "function " + fn, "    set -l i (contains -i -- $argv[1] $" + keys + "); or return 1", "    string join '' -- $" + vals + "[$i]", "    return 0", "end"].join("\n");
  }
  if (shell === "powershell") return "@{\n" + rows.map(([k, v]) => "        " + q(k) + " = " + q(v)).join("\n") + "\n    }";
  return [fn + "() {", "    case $1 in", ...rows.map(([k, v]) => "        " + q(k) + ") __dev_spec_r=" + q(v) + " ;;"), "        *) return 1 ;;", "    esac", "}"].join("\n");
}

const TEMPLATE_FILE = { bash: "dev-spec.bash", zsh: "dev-spec.zsh", fish: "dev-spec.fish", powershell: "dev-spec.ps1" };

// The script for one shell: its template (cli/completion/dev-spec.<ext>; the lines starting "#@" are notes for maintainers, never
// printed) with each @@NAME@@ filled in one pass. LF line ends whatever the checkout has (bash refuses a CR).
function script(shell, model) {
  const sh = shellName(shell);
  if (!sh) throw new Error("completion: unknown shell " + shell);
  const t = tables(model);
  const q = QUOTE[sh];
  const list = (items) => (sh === "powershell" ? "@(" + items.map(q).join(", ") + ")" : q(items.join(" ")));
  const fill = {
    VERSION: model.version,
    CLI: q(model.cli),
    // the install line in the header comment: the path as it is — in the PowerShell script only while it is plain ASCII (5.1 would
    // read anything else garbled: the line then names the file instead)
    CLI_TEXT: sh !== "powershell" || PRINTABLE_ASCII.test(model.cli) ? model.cli : "<path to cli/dev-spec.js>",
    GONE: q(model.gone),
    COMMANDS: list(model.commands),
    GLOBAL: list(model.rootFlags),
    CMD_GLOBAL: list(model.globalFlags),
    VALUE_FLAGS: sh === "powershell" ? list(model.valueFlags) : model.valueFlags.join(sh === "fish" ? " " : "|"),
    FLAGS: caseTable(sh, "__dev_spec_flags", t.flags),
    ARGS: caseTable(sh, "__dev_spec_arg", t.args),
    VALUES: caseTable(sh, "__dev_spec_val", t.values),
  };
  const raw = fs.readFileSync(path.join(__dirname, "completion", TEMPLATE_FILE[sh]), "utf8").replace(/\r\n?/g, "\n");
  const body = raw.split("\n").filter((l) => !l.startsWith("#@")).join("\n");
  return body.replace(/@@([A-Z_]+)@@/g, (m, k) => (Object.prototype.hasOwnProperty.call(fill, k) ? fill[k] : m));
}

module.exports = { SHELLS, shellName, complete, script, tables, resolveProject, expandHome, statusProbe, statusNear, STATUSLINE_LAUNCHER, statuslineCommand,
  featureNames, archivedNames, STATUS_CACHE_TTL_MS, STATUS_CACHE_MAPPED_TTL_MS, STATUS_CACHE_RACY_MS, specsSignature, outsideSignature, statusCacheFile,
  statusCacheTmpFile, statusCacheRead, statusCacheLookup, statusCacheWrite };
