#!/usr/bin/env node
"use strict";

/**
 * dev-spec-driven — local hook handler (zero-dependency).
 *
 * Wired from hooks/hooks.json for two events:
 *   - PostToolUse (Write|Edit|NotebookEdit — 1.55: an approved edit's asked marker gets its end, hook-utils endAsked): when a `.specs/.../requirements.md` is saved, lint EARS;
 *     when a `.specs/.../tasks.md` is saved, run a traceability check; when a `.specs/.../design.md`
 *     is saved, run its mandatory checks for the active tracks. Surfaces gaps in the moment, with zero CI and zero
 *     cost. Any spec edit also marks ROADMAP.md / SPECS.md stale (a stamp, .specs/.execution/roadmap-stale —
 *     the refresh itself runs once, at the Stop hook, SessionStart, the next engine mutation or the pre-commit check).
 *   - SessionStart: refresh a stale ROADMAP.md / SPECS.md (a session that ended before its Stop hook), then
 *     print a one-line status of the project's features (at most SESSION_MAX_FEATURES — the most
 *     relevant — then one "+N more" line), plus one line per finished
 *     active feature whose implementing files drifted since finish (bounded; see DRIFT_MAX_FILES), and one
 *     line when .specs/ comes from an older dev-spec (roadmap.json meta.specVersion) — run /spec-upgrade — and one
 *     line when features' open tasks plan the same files (cross-feature overlap; text reads only).
 *
 * It NEVER blocks: any error or irrelevant event exits 0 silently. Output is emitted as
 * `hookSpecificOutput.additionalContext` so Claude sees it as context, not as a user message.
 */

const fs = require("fs");
const path = require("path");
// The hooks' runner (stdin, the safety net, the one flushed exit) and the project probe getter (hooks/hook-utils.js).
const { runHook, payloadOf, eventOf, probe, endAsked } = require("./hook-utils.js");

// The engine is loaded LAZILY: this hook runs on every Write / Edit in EVERY project, and loading the engine cost
// ~100 ms before the `/.specs/` path check could send an unrelated edit away (197 vs 71 ms median per edit). loadSpec() runs
// only for SessionStart and for a spec file that passed the cheap path checks below.
let spec;
function loadSpec() {
  if (spec) return spec;
  try {
    spec = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  } catch {
    return null; // engine not found — stay silent
  }
  return spec;
}

const DRIFT_MAX_FILES = 200; // SessionStart hashes at most this many recorded _Implements:_ files, else skips the drift check
const EXTRAS_BUDGET_MS = 5000; // SessionStart's project-wide extras (drift, overlaps) start only this long after the hook began (its timeout: 20 s)
const SESSION_MAX_FEATURES = 20; // SessionStart lists at most this many features (the most relevant), then "+N more — /spec-status"
// The hook's answer: exactly one JSON object — the context line(s) — the runner prints (hook-utils finish: it exits once the write is
// flushed); no text → null, a silent exit. Callers `return emit(...)`.
const emit = (eventName, text) => (text ? { hookSpecificOutput: { hookEventName: eventName, additionalContext: text } } : null);

// The hooks run in EVERY project. Only touch a .specs/ that dev-spec owns (another tool may use the name) — the project probe's one
// rule (mcp/lib/probe.js isDevSpecProject: roadmap.json, steering/, a ROADMAP.md dev-spec generated — a v1.8-era project —, or a
// feature folder with its .state.json / classification.md), required lazily: an edit outside .specs/ loads nothing.
const isDevSpecProject = (pdir) => probe().isDevSpecProject(pdir);

function findProjectDir(filePath) {
  // Walk up from the file until we find the parent of a `.specs` directory.
  let dir = path.dirname(filePath);
  for (let i = 0; i < 12 && dir; i++) {
    if (path.basename(dir) === ".specs") return path.dirname(dir);
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.env.CLAUDE_PROJECT_DIR || process.env.SPEC_PROJECT_DIR || process.cwd();
}

// SessionStart fires in EVERY session of every project — the plugin is user-wide — at startup, resume, clear and
// compact, and the engine (~70 ms) loaded before anything asked whether a dev-spec project was there at all: 132 vs 49 ms (`node -e
// 0`) a session in a repository without one. The raw probe every hook runs comes first (probe.sessionProjects: the nearest folder at
// or above the payload's cwd whose .specs/ is dev-spec's — ≤ SESSION_MAX_UP levels; a network cwd is itself, never walked —, the
// anchors CLAUDE_PROJECT_DIR / SPEC_PROJECT_DIR) and — with neither a cwd nor an anchor — the process folder: a superset of every
// folder spec.sessionProject and handle()'s fallback can pick (a worktree is mapped only from a dev-spec folder at or above the cwd).
function sessionMayBeDevSpec(payload) {
  const PR = probe();
  const anchors = PR.sessionAnchors();
  const cwd = PR.usable(payload.cwd);
  if (PR.sessionProjects({ cwd, anchors }).length) return true;
  return !cwd && !anchors.length && PR.isDevSpecProject(process.cwd());
}

// The hook's decision on one payload → its additionalContext object, or null (silent).
function decide(raw) {
  const payload = payloadOf(raw);
  if (!payload) return null;
  const event = eventOf(payload);
  // The cheap pre-check, before the engine loads: only SessionStart and a PostToolUse on a `.specs/` file (not its scratch
  // `.execution/` folder, not a folder being removed) go on.
  if (event === "PostToolUse") {
    endAsked(payload); // (1.55) an approved Write / Edit / NotebookEdit ended: the after-check counts it beside another call by its span
    const ti = payload.tool_input || payload.toolInput || {};
    const filePath = typeof ti.file_path === "string" ? ti.file_path : typeof ti.path === "string" ? ti.path : "";
    const fwd = filePath.replace(/\\/g, "/");
    if (!filePath || !fwd.includes("/.specs/") || fwd.includes("/.execution/") || fwd.includes("/.specs/.removing-")) return null;
  } else if (event !== "SessionStart" || !sessionMayBeDevSpec(payload)) return null;
  // One hook event = one engine call: every spec file is read once across the steps below (roadmap, catalog, the
  // check), however many of them ask — the engine's own writes (ROADMAP.md, SPECS.md) keep that cache true.
  const sp = loadSpec();
  return sp ? sp.withReadCache(() => handle(payload, event)) : null;
}

function handle(payload, event) {
  const t0 = Date.now();
  if (event === "SessionStart") {
    try {
      // the session's project (spec.sessionProject — the nearest dev-spec .specs/ at or above the cwd, a
      // worktree mapped to the checkout the MCP server writes in), else the folder Claude Code (or the user) exported, as before.
      const anchors = [process.env.CLAUDE_PROJECT_DIR, process.env.SPEC_PROJECT_DIR];
      // No payload cwd → the anchors decide (as guard-hook): the hook's own process folder never outranks CLAUDE_PROJECT_DIR —
      // it is the last resort below (a .specs/ there is the plugin's own checkout when the hook runs from it).
      const s = spec.sessionProject({ cwd: typeof payload.cwd === "string" && payload.cwd.trim() ? payload.cwd : null, anchors });
      const pdir = s ? s.project : process.env.CLAUDE_PROJECT_DIR || process.env.SPEC_PROJECT_DIR || payload.cwd || process.cwd();
      // Same gate as PostToolUse: another tool's .specs/ gets no dev-spec status block in every session's context.
      if (!isDevSpecProject(pdir)) return null;
      // saves the last session made after its last Stop hook left ROADMAP.md / SPECS.md stale — refreshed once, here.
      try { spec.refreshStaleRoadmap(pdir); } catch { /* best-effort */ }
      // 1.46 the guards' floor: the session's first reading records what this checkout's roadmap.json holds in the repository's record —
      // a restore later in the session can't lower it (best-effort: a failure leaves the guards on the tracked file)
      try { spec.approvalGuardLevel(pdir); } catch { /* best-effort */ }
      const list = spec.listFeatures(pdir);
      if (!list.exists || !list.features.length) return null;
      const m = spec.msg(spec.projectLang(pdir));
      const h = m.hook;
      const phase = (p) => (m.phaseNames && m.phaseNames[p]) || p; // 'executing' → 'em execução' / 'en ejecución'
      // At most SESSION_MAX_FEATURES lines (150 features were ~8 KB of context in every session): the most relevant ones —
      // executing, then tasks-ready, then planning, complete last; ties by the latest spec activity (.state.json /
      // tasks.md mtime — ordering only, never a verdict) — printed in the usual order, then ONE "+N more" line.
      let shown = list.features;
      if (shown.length > SESSION_MAX_FEATURES) {
        const rank = (p) => (p === "executing" ? 0 : p === "tasks-ready" ? 1 : p === "complete" ? 3 : 2);
        const mtime = (f) => Math.max(...[".state.json", "tasks.md"].map((x) => { try { return fs.statSync(path.join(list.specsDir, f.name, x)).mtimeMs; } catch { return 0; } }));
        const keep = new Set(list.features.map((f) => ({ f, r: rank(f.phase), t: mtime(f) }))
          .sort((a, b) => a.r - b.r || b.t - a.t || (a.f.name < b.f.name ? -1 : 1)).slice(0, SESSION_MAX_FEATURES).map((x) => x.f));
        shown = list.features.filter((f) => keep.has(f));
      }
      // (1.63) the features are what the session needs back after a compaction; the two project-wide extras below them (drift, overlaps)
      // are asked for on demand too, so they give way once EXTRAS_BUDGET_MS of the hook's time is gone — a hook past its timeout says
      // nothing at all (a 114-feature project under load: 5 of 479 compactions)
      const extras = () => Date.now() - t0 < EXTRAS_BUDGET_MS;
      const lines = shown.map((f) => h.sessionLine(f.name, f.tracks, phase(f.phase), f.tasksDone, f.tasks));
      if (shown.length < list.features.length && h.sessionMore) lines.push(h.sessionMore(list.features.length - shown.length));
      // Drift since finish (finished features only — a reopened one is not; archived ones are left to `dev-spec drift`,
      // like the feature lines above, so a set-aside feature can't nag every session). Bounded: over DRIFT_MAX_FILES
      // recorded files (or ~8 MB of them) nothing is hashed — `dev-spec drift` still checks on demand. Never blocks or
      // breaks the session line.
      try {
        const d = extras() && spec.drift(pdir, null, { maxFiles: DRIFT_MAX_FILES, maxBytes: 8 * 1024 * 1024, activeOnly: true });
        if (d && d.ok && !d.skipped) d.features.filter((x) => x.drifted).forEach((x) => lines.push(m.drift.hookLine(x.feature, x.changed.length + x.missing.length + x.nowPresent.length)));
      } catch { /* best-effort */ }
      // .specs/ from an older dev-spec (roadmap.json meta.specVersion absent or older than this engine — spec_init /
      // spec_create stamp a brand-new project, spec_upgrade {apply} stamps an upgraded one): ONE line pointing at the
      // upgrade audit. roadmap.json is already read (the project language); never throws.
      try {
        const v = spec.specVersionStatus(pdir);
        if (v && v.behind && m.upgrade) lines.push(m.upgrade.hookLine(v.from));
      } catch { /* best-effort */ }
      // cross-feature file overlap: ONE line when two active features' open tasks plan the same files (or an active
      // feature plans files a finished one recorded in its drift baseline). Text reads only — nothing hashed; never throws.
      try {
        const ov = extras() ? spec.featureOverlaps(pdir) : null;
        if (ov && ov.pairs.length && m.forecast) {
          const names = ov.pairs.slice(0, 3).map((p) => p.a + (p.kind === "finished" ? " → " : " ↔ ") + p.b).join(", ") + (ov.pairs.length > 3 ? ", …" : "");
          lines.push(m.forecast.overlap.hookLine(ov.pairs.length, names));
        }
      } catch { /* best-effort */ }
      // the project's .gitattributes names the dev-spec-state merge driver, and git config's driver runs a script that
      // no longer exists or isn't this plugin's CLI (a plugin update moved the versioned plugin folder): git would keep only ours'
      // side of a .state.json both branches changed. ONE line. Text reads only (.gitattributes, the repository's config) — no git.
      try {
        const md = spec.mergeDriverStatus(pdir, { cli: path.join(__dirname, "..", "cli", "dev-spec.js") });
        if (md && md.named && (md.status === "missing" || md.status === "other") && m.mergeState && m.mergeState.hookLine) {
          lines.push(m.mergeState.hookLine(md.script || md.driver, md.status === "missing"));
        }
      } catch { /* best-effort */ }
      return emit("SessionStart", h.sessionHeader + "\n" + lines.join("\n"));
    } catch {
      return null;
    }
  }

  if (event === "PostToolUse") {
    const ti = payload.tool_input || payload.toolInput || {};
    const filePath = typeof ti.file_path === "string" ? ti.file_path : typeof ti.path === "string" ? ti.path : "";
    const fwd = filePath.replace(/\\/g, "/");
    if (!filePath || !fwd.includes("/.specs/")) return null;
    // Subagent-execution scratch (briefs, reports, ledger) is not spec content: no lint, no roadmap churn.
    if (fwd.includes("/.execution/")) return null;
    // A feature folder being removed (renamed to a `.removing-*` tombstone first) is no spec any more.
    if (fwd.includes("/.specs/.removing-")) return null;
    // A network file path (\\host\share\…, //host/share/…, \\?\UNC\…) names a host the agent chose: nothing below stats it unless
    // it lies — as text — inside the session's own folder on that share (CLAUDE_PROJECT_DIR / SPEC_PROJECT_DIR / the payload's
    // cwd, Claude Code's own), or that folder inside the file's project — a project living on a share keeps its checks
    // (spec.networkPathInside reads no file).
    if (spec.isNetworkPath(filePath)) {
      const own = [process.env.CLAUDE_PROJECT_DIR, process.env.SPEC_PROJECT_DIR, payload.cwd]
        .filter((v) => typeof v === "string" && v.trim() && !/^\$\{[^}]*\}$/.test(v.trim())).map((v) => v.trim());
      const proj = findProjectDir(filePath);
      if (!own.some((d) => spec.networkPathInside(d, filePath) != null || spec.networkPathInside(proj, d) != null)) return null;
    }
    // Project templates (.specs/templates/[<lang>/]requirements.md …) are no feature's spec: never linted as one (a
    // .specs/templates/pt/design.md is not feature 'pt''s design) and no roadmap churn — `dev-spec templates check` checks them.
    // (A FEATURE named templates created before 1.14 — its folder holds a .state.json — is still a feature.)
    const tplAt = fwd.match(/^(.*\/\.specs)\/templates\//i);
    if (tplAt && !fs.existsSync(path.join(tplAt[1], "templates", ".state.json"))) return null;
    // Track packs (.specs/tracks/<name>/requirements.md …) are no feature's spec either — `dev-spec tracks check` checks them.
    // (A FEATURE named tracks created before 1.15 — its folder holds a .state.json — is still a feature.)
    const packAt = fwd.match(/^(.*\/\.specs)\/tracks\//i);
    if (packAt && !fs.existsSync(path.join(packAt[1], "tracks", ".state.json"))) return null;
    const base = path.basename(filePath).toLowerCase();
    const pdir = findProjectDir(filePath);
    if (!isDevSpecProject(pdir)) return null;

    const feature = path.basename(path.dirname(filePath));
    // a tasks.md / change.md saved by hand (a box ticked with the Edit tool) is activity the stop gate must see —
    // stamped in the feature's .state.json (lastEditAt, under its lock), never read from a file date. Best-effort, silent.
    // in a git worktree's copy of .specs/, the stamp goes to the checkout the session's state lives in (the
    // stop gate reads it there — spec.sessionProject from the file's folder); the worktree's own .state.json when that feature
    // isn't there.
    if (base === "tasks.md" || base === "change.md") {
      try {
        const s = spec.sessionProject({ cwd: path.dirname(filePath), anchors: [process.env.CLAUDE_PROJECT_DIR, process.env.SPEC_PROJECT_DIR] });
        const r = s && s.worktree ? spec.recordSpecEdit(s.project, feature) : null;
        if (!r || !r.ok) spec.recordSpecEdit(pdir, feature);
      } catch { /* best-effort */ }
    }
    const h = spec.msg(spec.featureLang(pdir, feature)).hook; // localized in the feature's language

    // A hand-edit of a spec file (not the roadmap files themselves) makes ROADMAP.md / SPECS.md stale. The generated files at the
    // .specs/ root (ROADMAP.md/.html, SPECS.md, UPGRADE.md) are outputs, never a reason to refresh.
    // the refresh used to run HERE, on every save — every feature's row recomputed, ~75 % of this hook (272 / 423 /
    // 725 ms a save at 10 / 50 / 150 features). Now a stamp (.specs/.execution/roadmap-stale, git-ignored): the Stop hook refreshes
    // once at the end of the turn (SessionStart, the next engine mutation and the pre-commit check too). Best-effort, silent.
    const atRoot = path.resolve(path.dirname(filePath)).toLowerCase() === path.resolve(pdir, ".specs").toLowerCase();
    const generated = base === "roadmap.md" || base === "roadmap.html" || (atRoot && (base === "specs.md" || base === "upgrade.md"));
    if (!generated) {
      try { spec.markRoadmapStale(pdir); } catch { /* best-effort */ }
    }

    try {
      // The EARS lines of a criteria file — requirements.md, or a change's change.md (its criteria AND its tasks; the
      // criteria view alone is linted — a task line is no criterion, the engine's own rule) — or null.
      const earsText = (fileName) => {
        if (spec.specsReadBlocked(filePath)) return null; // the read gate (1.41.1): a spec file behind a link is never read — nor linted
        const text = spec.decodeText(fs.readFileSync(filePath)); // a UTF-16 file too (Windows PowerShell 5.1)
        const lang = spec.featureLang(pdir, feature);
        const r = spec.earsValidate(fileName === "change.md" ? spec.changeViews(text).criteria : text, lang); // issue messages in the spec's language
        if (!r.ok) return null;
        const errs = r.issues.filter((i) => i.severity === "error");
        const warns = r.issues.filter((i) => i.severity === "warn");
        // Template placeholders anywhere in the file (Summary, stories, SC/NFR — not only criteria): never "all clean"
        // while any remain. The gates' own view: a removed track's [SaaS]/[AI] criteria are inactive.
        const ph = (spec.featurePlaceholders(pdir, feature, fileName) || { items: [] }).items;
        const G = spec.msg(lang).gates;
        // (named after the file saved — a change's change.md is approved as the plan, it has no design)
        const phLine = ph.length ? G.hookPlaceholders(ph.length, ph.slice(0, 3).map((p) => `L${p.line} ${p.text.length > 40 ? p.text.slice(0, 39) + "…" : p.text}`).join(", ") + (ph.length > 3 ? ", " + G.more(ph.length - 3) : ""), fileName) : null;
        if (!errs.length && !warns.length) return phLine || h.earsClean(r.summary.criteriaDetected);
        // The severity label `dev-spec ears` prints (cliOutput.words: aviso / erro · aviso / error); EN keeps warn / error.
        const words = (spec.msg(lang).cliOutput && spec.msg(lang).cliOutput.words) || {};
        const top = [...errs, ...warns].slice(0, 6).map((i) => `  L${i.line} [${words[i.severity] || i.severity}] ${i.msg}`);
        return h.earsIssues(errs.length, warns.length, top.join("\n"), errs.length > 0, fileName) + (phLine ? "\n" + phLine : "");
      };
      // The trace lines of a feature's tasks — tasks.md, or a change's change.md — or null.
      const traceText = () => {
        const tr = spec.traceCheck(pdir, feature);
        if (!tr.ok) return null;
        // Every gap kind the engine reports, with its IDs (a hand-picked subset used to leave an empty "- ").
        const lang = spec.featureLang(pdir, feature);
        const parts = spec.traceGapLines(tr, lang);
        // Then the warnings (uncovered / phantom EC·NFR·SC) — listed, never blocking. No test-code scan here: hooks stay fast.
        const warns = spec.traceWarningLines(tr, lang);
        const warnText = warns.length ? "\n" + spec.msg(lang).deepTrace.warningsHead + "\n" + warns.map((w) => "  ▲ " + w).join("\n") : "";
        if (tr.verdict === "pass") return [h.traceOk(tr.totalAcs), ...parts.map((p) => "  - " + p)].join("\n") + warnText;
        return h.traceGaps(feature, (parts.length ? parts : [tr.verdict]).join("\n  - ")) + warnText;
      };
      if (base === "requirements.md") {
        const t = earsText("requirements.md");
        if (t == null) return null;
        return emit("PostToolUse", t);
      }

      if (base === "tasks.md") {
        const t = traceText();
        if (t == null) return null;
        return emit("PostToolUse", t);
      }

      if (base === "change.md") { // a change: its one file holds the criteria and the tasks
        const t = [earsText("change.md"), traceText()].filter(Boolean);
        if (t.length) return emit("PostToolUse", t.join("\n"));
      }

      if (base === "design.md") {
        // The design's mandatory checks for the feature's ACTIVE tracks ([SaaS]/[AI] sections, Constitution Check,
        // placeholders) — one file, string checks only, in the feature's language.
        // Not an active feature's design (an archived one, steering/design.md): silent (the roadmap note it fell
        // through to went with the refresh).
        const d = spec.designSaveCheck(pdir, feature);
        if (d.ok) return emit("PostToolUse", d.text);
      }
    } catch {
      return null;
    }
    // Any other spec file (classification.md, a test plan, steering…): nothing to say — its roadmap refresh waits for the Stop hook.
  }

  return null; // nothing emitted: a silent exit
}

module.exports = { decide };
// As a process (hooks/hooks.json): the payload from stdin (the safety net guards against a stdin that never ends), decide run once; any
// unexpected error is a silent no-op.
if (require.main === module) runHook(decide);
